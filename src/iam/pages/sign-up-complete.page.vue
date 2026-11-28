<script>
/**
 * @component SignUpCompletePage
 * @description Paid registration, step 2: the return page after paying. Reads `?session_id=`, asks for the password
 * (it never survives the redirect, so it is chosen here), calls complete-registration once and shows the result.
 * Double clicks and refreshes can't create twice: one in-flight run per session, one Idempotency-Key per session,
 * and a "done" marker so a refresh after success shows success again instead of calling the backend.
 */
import RegistrationFields from '../components/registration-fields.component.vue';
import authService from '../services/auth.service.js';
import { useAuthStore } from '../store/auth.store.js';
import { readSessionId } from '../services/registration.mapper.js';
import { validateAccount, validatePassword, passwordStrength, loadDraft, clearDraft, draftIsComplete, completionKey, saveDone, loadDone, createOnce } from '../services/registration.flow.js';
import { problemMessage, handledGlobally } from '../../shared/api-contract.js';

const once = createOnce();
const storage = () => { try { return window.sessionStorage; } catch { return null; } };
const RELAXED = { plan: false, terms: false }; // paid already: plan and terms were settled before leaving

export default {
  name: 'SignUpCompletePage',
  components: { RegistrationFields },

  setup() { return { authStore: useAuthStore() }; },

  data() {
    const sessionId = readSessionId(this.$route.query.session_id);
    const done = sessionId ? loadDone(storage(), sessionId) : null;
    const draft = loadDraft(storage());
    return {
      sessionId,
      // 'password' | 'processing' | 'success' | 'failure' | 'invalid'
      phase: !sessionId ? 'invalid' : done ? 'success' : 'password',
      draft,
      // paid, but the form is gone (another tab, cleared storage): ask for it again instead of losing the payment
      detailsForm: { accountType: draft?.accountType || 'Owner', firstName: '', lastName: '', email: '', companyName: '', taxId: '', street: '', number: '', city: '', postalCode: '', country: '', ...(draft || {}) },
      password: '',
      confirm: '',
      attempted: false,
      touched: {},
      failure: '',
      result: done ? { kind: 'created', username: done.username, userType: done.userType, temporaryPassword: '' } : null,
      signedIn: false,
      copied: false
    };
  },

  computed: {
    needsDetails() { return !draftIsComplete(this.draft); },
    account() { return this.needsDetails ? this.detailsForm : this.draft; },
    provider() { return this.account.accountType === 'Provider' || this.result?.userType === 'Provider'; },
    strength() { return passwordStrength(this.password); },
    passwordErrors() { return validatePassword(this.password, this.confirm); },
    detailErrors() { return this.needsDetails ? validateAccount(this.detailsForm, RELAXED) : {}; },
    visiblePassword() { return this.attempted ? this.passwordErrors : {}; },
    visibleDetails() { return Object.fromEntries(Object.entries(this.detailErrors).filter(([k]) => this.attempted || this.touched[k])); },
    detailMessages() {
      return Object.fromEntries(Object.entries(this.visibleDetails).map(([field, code]) => [field, this.$t(`signUp.errors.${code}`, { field: this.$t(`signUp.fields.${field}`) })]));
    },
    ositoState() { return { processing: 'think', success: 'celebrate', failure: 'lost', invalid: 'lost' }[this.phase] || 'idle'; },
    meterSteps() { return Math.min(4, this.strength.score); }
  },

  watch: {
    // move the caret to the new state's heading so keyboard and screen-reader users land on it
    phase() { this.$nextTick(() => this.$refs.heading?.focus?.()); }
  },

  mounted() { this.$nextTick(() => this.$refs.heading?.focus?.()); },

  methods: {
    touch(field) { this.touched = { ...this.touched, [field]: true }; },

    focusFirstError() {
      this.$nextTick(() => {
        const detail = Object.keys(this.detailErrors)[0];
        const target = this.passwordErrors.password ? 'cp-password' : this.passwordErrors.confirm ? 'cp-confirm' : detail ? `cp-${detail}` : null;
        document.getElementById(target)?.focus();
      });
    },

    async submit() {
      if (this.phase === 'processing') return;
      this.attempted = true;
      if (Object.keys(this.passwordErrors).length || Object.keys(this.detailErrors).length) { this.focusFirstError(); return; }
      await this.run();
    },

    async run() {
      this.phase = 'processing';
      this.failure = '';
      const sessionId = this.sessionId;
      try {
        const outcome = await once(sessionId, () => authService.completeRegistration(
          { sessionId, account: this.account, password: this.password }, completionKey(storage(), sessionId)));
        if (outcome.kind === 'invalid') throw new Error('unrecognised complete-registration answer');
        if (outcome.kind === 'session') {
          this.authStore.setAuth(outcome.session);
          this.signedIn = true;
          this.result = { kind: 'session', username: outcome.session.username, userType: outcome.session.userType, temporaryPassword: '' };
        } else {
          this.result = outcome;
        }
        saveDone(storage(), sessionId, this.result);
        clearDraft(storage());
        this.password = ''; this.confirm = '';
        this.phase = 'success';
      } catch (error) {
        if (error.response && handledGlobally(error)) { this.phase = 'failure'; this.failure = this.$t('signUp.complete.failureMessage'); return; }
        this.failure = error.response ? problemMessage(error, this.$t) : this.$t('signUp.complete.failureMessage');
        this.phase = 'failure';
      }
    },

    goSignIn() { this.$router.push({ name: 'sign-in', query: { registered: '1', username: this.result?.username || '' } }); },
    goProfile() { this.$router.push({ name: 'profile' }); },
    goDashboard() { this.$router.push({ name: 'dashboard' }); },

    async copyTemporary() {
      try { await navigator.clipboard.writeText(this.result.temporaryPassword); this.copied = true; setTimeout(() => { this.copied = false; }, 2500); } catch { /* the password is on screen to copy by hand */ }
    },
  }
};
</script>

<template>
  <div class="complete-page">
    <section class="cp-card op-clay" :aria-labelledby="'cp-heading'">
      <op-osito-mascot class="cp-osito" :state="ositoState" :size="120" :label="$t('signIn.ositoLabel')" />

      <div aria-live="polite" aria-atomic="false">
        <!-- no session id: this page only makes sense when coming back from the payment -->
        <div v-if="phase === 'invalid'" class="cp-body">
          <h1 id="cp-heading" ref="heading" tabindex="-1">{{ $t('signUp.complete.invalid.title') }}</h1>
          <p class="cp-lead">{{ $t('signUp.complete.invalid.message') }}</p>
          <pv-button :label="$t('signUp.complete.invalid.back')" icon="pi pi-arrow-left" @click="$router.push({ name: 'sign-up' })" />
        </div>

        <!-- password (+ account data if it was lost) -->
        <form v-else-if="phase === 'password'" class="cp-body" novalidate @submit.prevent="submit">
          <h1 id="cp-heading" ref="heading" tabindex="-1">{{ $t('signUp.complete.title') }}</h1>
          <p class="cp-lead">{{ $t('signUp.complete.lead') }}</p>

          <template v-if="needsDetails">
            <op-inline-alert severity="warning" :message="$t('signUp.complete.detailsLost')" />
            <fieldset class="cp-type">
              <legend class="cp-label">{{ $t('signUp.type.legend') }}</legend>
              <div class="cp-types">
                <label v-for="type in ['Owner', 'Provider']" :key="type" class="cp-type__opt">
                  <input v-model="detailsForm.accountType" type="radio" name="cp-type" :value="type" /> {{ $t(`signUp.type.${type.toLowerCase()}.label`) }}
                </label>
              </div>
            </fieldset>
            <registration-fields :form="detailsForm" :errors="detailMessages" :provider="detailsForm.accountType === 'Provider'" id-prefix="cp" @touch="touch" />
          </template>

          <div class="cp-field">
            <label for="cp-password" class="cp-label">{{ $t('signUp.complete.password') }}</label>
            <pv-password v-model="password" input-id="cp-password" fluid toggle-mask :feedback="false" autocomplete="new-password"
                         :invalid="!!visiblePassword.password" :aria-describedby="'cp-strength cp-password-hint' + (visiblePassword.password ? ' cp-password-error' : '')" />
            <div id="cp-strength" class="cp-strength" :data-level="strength.level">
              <span class="cp-meter" aria-hidden="true"><i v-for="n in 4" :key="n" :class="{ on: n <= meterSteps && strength.level !== 'empty' }"></i></span>
              <span class="cp-strength__text">{{ $t(`signUp.strength.${strength.level}`) }}</span>
            </div>
            <p id="cp-password-hint" class="cp-hint">{{ $t('signUp.complete.passwordHint') }}</p>
            <p v-if="visiblePassword.password" id="cp-password-error" class="cp-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ $t(`signUp.complete.errors.${visiblePassword.password}`) }}</p>
          </div>

          <div class="cp-field">
            <label for="cp-confirm" class="cp-label">{{ $t('signUp.complete.confirm') }}</label>
            <pv-password v-model="confirm" input-id="cp-confirm" fluid toggle-mask :feedback="false" autocomplete="new-password"
                         :invalid="!!visiblePassword.confirm" :aria-describedby="visiblePassword.confirm ? 'cp-confirm-error' : undefined" />
            <p v-if="visiblePassword.confirm" id="cp-confirm-error" class="cp-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ $t(`signUp.complete.errors.${visiblePassword.confirm}`) }}</p>
          </div>

          <pv-button type="submit" size="large" class="cp-primary" icon="pi pi-check" :label="$t('signUp.complete.submit')" />
        </form>

        <!-- creating the account -->
        <div v-else-if="phase === 'processing'" class="cp-body" role="status">
          <h1 id="cp-heading" ref="heading" tabindex="-1">{{ $t('signUp.complete.processing.title') }}</h1>
          <p class="cp-lead">{{ $t('signUp.complete.processing.hint') }}</p>
          <pv-progress-spinner class="cp-spinner" stroke-width="5" aria-hidden="true" />
        </div>

        <!-- done -->
        <div v-else-if="phase === 'success'" class="cp-body">
          <h1 id="cp-heading" ref="heading" tabindex="-1">{{ $t('signUp.complete.success.title') }}</h1>
          <p class="cp-lead">{{ $t(provider ? 'signUp.complete.success.leadProvider' : 'signUp.complete.success.leadOwner') }}</p>
          <p v-if="result?.username" class="cp-who">{{ $t('signUp.complete.success.username') }} <strong>{{ result.username }}</strong></p>

          <op-inline-alert v-if="result?.temporaryPassword" severity="warning" :title="$t('signUp.complete.success.tempTitle')">
            <span>{{ $t('signUp.complete.success.tempMessage') }}</span>
            <span class="cp-temp"><code>{{ result.temporaryPassword }}</code>
              <pv-button type="button" size="small" severity="secondary" :icon="copied ? 'pi pi-check' : 'pi pi-copy'" :label="copied ? $t('signUp.complete.success.copied') : $t('signUp.complete.success.copy')" @click="copyTemporary" />
            </span>
          </op-inline-alert>

          <p class="cp-hint">{{ $t('signUp.complete.success.twoFactorNote') }}</p>

          <div v-if="signedIn" class="cp-actions">
            <pv-button class="cp-primary" icon="pi pi-shield" :label="$t('signUp.complete.success.setupTwoFactor')" @click="goProfile" />
            <pv-button severity="secondary" icon="pi pi-chart-line" :label="$t('signUp.complete.success.toDashboard')" @click="goDashboard" />
          </div>
          <div v-else class="cp-actions">
            <pv-button class="cp-primary" icon="pi pi-sign-in" :label="$t('signUp.complete.success.signIn')" @click="goSignIn" />
          </div>
        </div>

        <!-- failed -->
        <div v-else class="cp-body">
          <h1 id="cp-heading" ref="heading" tabindex="-1">{{ $t('signUp.complete.failureTitle') }}</h1>
          <op-inline-alert severity="danger" :title="$t('signUp.complete.failureAlert')" :message="failure" />
          <p class="cp-lead">{{ $t('signUp.complete.failureReassure') }}</p>
          <div class="cp-actions">
            <pv-button class="cp-primary" icon="pi pi-refresh" :label="$t('signUp.complete.retry')" @click="run" />
            <pv-button severity="secondary" icon="pi pi-envelope" :label="$t('signUp.complete.contact')" @click="$router.push({ name: 'contact' })" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.complete-page { max-width: 640px; margin: 0 auto; padding: var(--op-space-4) var(--op-space-4) var(--op-space-10); }
.cp-card { display: grid; justify-items: center; gap: var(--op-space-2); padding: var(--op-space-6) var(--op-space-6) var(--op-space-8); border-radius: var(--op-radius-xl); animation: cp-in var(--op-dur-slow) var(--op-ease-out) both; }
@keyframes cp-in { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) { .cp-card { animation: none; } }
.cp-card > div { width: 100%; }
.cp-body { display: grid; gap: var(--op-space-4); width: 100%; }
.cp-body h1 { margin: 0; text-align: center; text-wrap: balance; }
.cp-body h1:focus { outline: none; }
.cp-body h1:focus-visible { outline: 2px solid var(--op-focus-ring); outline-offset: 4px; border-radius: var(--op-radius-sm); }
.cp-lead { margin: 0; text-align: center; color: var(--op-text-muted); text-wrap: pretty; }
.cp-who { margin: 0; text-align: center; }
.cp-label { display: block; margin-bottom: var(--op-space-2); font-weight: 700; font-size: var(--op-text-sm); color: var(--op-text); padding: 0; }
.cp-field { min-width: 0; }
.cp-hint { margin: var(--op-space-2) 0 0; color: var(--op-text-muted); font-size: var(--op-text-sm); text-wrap: pretty; }
.cp-error { display: flex; gap: var(--op-space-2); margin: var(--op-space-2) 0 0; color: var(--op-danger-text); font-weight: 600; font-size: var(--op-text-sm); }
.cp-error .pi { margin-top: 2px; }
.cp-type { border: 0; padding: 0; margin: 0; }
.cp-types { display: flex; gap: var(--op-space-4); flex-wrap: wrap; }
.cp-type__opt { display: inline-flex; gap: var(--op-space-2); align-items: center; min-height: 44px; cursor: pointer; }

.cp-strength { display: flex; align-items: center; gap: var(--op-space-3); margin-top: var(--op-space-2); }
.cp-meter { display: inline-flex; gap: 4px; }
.cp-meter i { width: 34px; height: 6px; border-radius: var(--op-radius-pill); background: var(--op-border); transition: background var(--op-dur-base) var(--op-ease-out); }
.cp-strength[data-level='weak'] .cp-meter i.on { background: var(--op-danger); }
.cp-strength[data-level='fair'] .cp-meter i.on { background: var(--op-warn); }
.cp-strength[data-level='good'] .cp-meter i.on, .cp-strength[data-level='strong'] .cp-meter i.on { background: var(--op-success); }
.cp-strength__text { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text); }

.cp-primary { min-height: 48px; }
.cp-actions { display: flex; flex-wrap: wrap; gap: var(--op-space-3); justify-content: center; }
.cp-spinner { justify-self: center; width: 40px; height: 40px; }
.cp-temp { display: flex; flex-wrap: wrap; align-items: center; gap: var(--op-space-3); margin-top: var(--op-space-2); }
.cp-temp code { padding: var(--op-space-2) var(--op-space-3); border-radius: var(--op-radius-sm); background: var(--op-field); border: 1px solid var(--op-border-strong); font-weight: 700; user-select: all; }
:deep(.p-inputtext) { padding: 0.75rem 1rem; min-height: 48px; border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md); background: var(--op-field); }
:deep(.p-inputtext:focus) { border-color: var(--op-brand); box-shadow: var(--op-focus-halo); }
@media (max-width: 560px) { .cp-card { padding: var(--op-space-4); } .cp-actions > * { width: 100%; } }
</style>

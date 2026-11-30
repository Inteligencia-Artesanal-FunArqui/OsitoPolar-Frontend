<script>
/**
 * @component SignUpPage
 * @description Public paid registration, step 1: account type, plan and account data. "Continuar al pago" asks the
 * backend for a Stripe checkout and redirects there; the account is created on /sign-up/complete after paying.
 * The form is kept in sessionStorage (never the password) so a cancelled payment restores it.
 */
import RegistrationFields from '../components/registration-fields.component.vue';
import authService from '../services/auth.service.js';
import { subscriptionService } from '../../subscriptions/services/subscription.service.js';
import { validateAccount, saveDraft, loadDraft } from '../services/registration.flow.js';
import { problemMessage, handledGlobally, createLatest } from '../../shared/api-contract.js';
import { formatPlanPrice } from '../../shared/format.js';

const storage = () => { try { return window.sessionStorage; } catch { return null; } };
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const blankForm = () => ({ accountType: 'Owner', planId: null, firstName: '', lastName: '', email: '', companyName: '', taxId: '', street: '', number: '', city: '', postalCode: '', country: '', terms: false });
// error summary + first-error focus follow the on-screen order
const ORDER = ['accountType', 'planId', 'companyName', 'taxId', 'firstName', 'lastName', 'email', 'street', 'number', 'city', 'postalCode', 'country', 'terms'];

export default {
  name: 'SignUpPage',
  components: { RegistrationFields },

  data() {
    return {
      form: blankForm(),
      plans: [],
      plansState: 'loading', // loading | ready | error
      attempted: false,
      touched: {},
      submitting: false,
      checkoutError: '',
      canceled: this.$route.query.canceled === '1',
      isDemo: import.meta.env.VITE_DEMO_MODE === 'true',
      ositoState: reduced() ? 'idle' : 'wave',
      timers: []
    };
  },

  computed: {
    provider() { return this.form.accountType === 'Provider'; },
    allErrors() { return validateAccount(this.form); },
    // an error shows once the user tried to submit or left that field
    visible() {
      return Object.fromEntries(Object.entries(this.allErrors).filter(([k]) => this.attempted || this.touched[k]));
    },
    messages() {
      const out = {};
      for (const [field, code] of Object.entries(this.visible)) {
        const label = this.$te(`signUp.fields.${field}`) ? this.$t(`signUp.fields.${field}`) : field;
        out[field] = this.$t(`signUp.errors.${code}`, { field: label });
      }
      return out;
    },
    errorCount() { return Object.keys(this.visible).length; },
    selectedPlan() { return this.plans.find(p => String(p.id) === String(this.form.planId)) || null; }
  },

  watch: {
    'form.accountType'() { this.form.planId = null; this.loadPlans(); }
  },

  created() {
    this.latestPlans = createLatest(); // not reactive on purpose: a plain guard against slow stale answers
    // coming back from a cancelled payment: the form is restored (the draft never has a password)
    if (this.canceled) {
      const draft = loadDraft(storage());
      if (draft) this.form = { ...blankForm(), ...draft };
    }
    this.loadPlans();
  },

  mounted() {
    if (!reduced()) this.timers.push(setTimeout(() => { this.ositoState = 'idle'; }, 2800));
    this.$nextTick(() => { if (this.canceled) this.$refs.canceledAlert?.$el?.scrollIntoView?.({ block: 'nearest' }); });
  },

  beforeUnmount() { this.timers.forEach(clearTimeout); },

  methods: {
    async loadPlans() {
      const request = this.latestPlans.next();
      const wanted = this.form.planId;
      this.plansState = 'loading';
      try {
        const plans = await subscriptionService.getPlans(this.provider ? 'provider' : 'user');
        if (!request.isCurrent()) return;
        this.plans = plans;
        this.plansState = 'ready';
        // a restored draft keeps its plan if that plan still exists
        if (wanted !== null && plans.some(p => String(p.id) === String(wanted))) this.form.planId = wanted;
      } catch {
        if (!request.isCurrent()) return;
        this.plans = [];
        this.plansState = 'error';
      }
    },

    touch(field) { this.touched = { ...this.touched, [field]: true }; },

    price(plan) {
      return formatPlanPrice(plan.price, this.$i18n.locale);
    },
    limit(plan) {
      if (this.provider) return plan.maxClients ? this.$t('signUp.plan.limitClients', { n: plan.maxClients }) : this.$t('signUp.plan.unlimitedClients');
      return this.$t('signUp.plan.limitEquipment', { n: plan.maxEquipment });
    },

    focusFirstError() {
      const first = ORDER.find(f => this.allErrors[f]);
      if (!first) return;
      this.$nextTick(() => {
        const target = first === 'accountType' ? document.querySelector('input[name="su-type"]')
          : first === 'planId' ? (document.querySelector('input[name="su-plan"]') || document.getElementById('su-plans'))
          : document.getElementById(`su-${first}`);
        target?.focus?.();
      });
    },

    async submit() {
      if (this.submitting) return;
      this.attempted = true;
      this.checkoutError = '';
      if (Object.keys(this.allErrors).length) { this.focusFirstError(); return; }

      this.submitting = true;
      saveDraft(storage(), this.form); // whitelist: the password never exists on this page
      try {
        const outcome = await authService.createRegistrationCheckout({ planId: this.form.planId, userType: this.form.accountType });
        if (outcome.kind !== 'checkout') throw new Error('invalid checkout answer');
        window.location.assign(outcome.url); // Stripe (or, in demo, straight back to /sign-up/complete)
        // keep the busy state: the browser is leaving this page
      } catch (error) {
        this.submitting = false;
        if (error.response && handledGlobally(error)) return; // 429: the shell already explained the wait
        this.checkoutError = error.response ? problemMessage(error, this.$t) : this.$t('signUp.checkoutFailedMessage');
        this.$nextTick(() => this.$refs.checkoutAlert?.$el?.scrollIntoView?.({ block: 'nearest' }));
      }
    }
  }
};
</script>

<template>
  <div class="sign-up-page">
    <header class="su-head">
      <op-osito-mascot :state="ositoState" :size="104" :label="$t('signIn.ositoLabel')" />
      <div>
        <h1>{{ $t('signUp.title') }}</h1>
        <p class="su-lead">{{ $t('signUp.lead') }}</p>
      </div>
    </header>

    <form class="su-card op-clay" novalidate @submit.prevent="submit">
      <op-inline-alert v-if="canceled" ref="canceledAlert" severity="info" :title="$t('signUp.canceled.title')" :message="$t('signUp.canceled.message')" dismissible />
      <op-inline-alert v-if="isDemo" severity="info" :message="$t('signUp.demoNote')" />

      <fieldset class="su-group">
        <legend class="su-legend">{{ $t('signUp.type.legend') }}</legend>
        <div class="su-types" role="radiogroup" :aria-label="$t('signUp.type.legend')">
          <label v-for="type in ['Owner', 'Provider']" :key="type" :class="['su-choice', { 'is-on': form.accountType === type }]">
            <input v-model="form.accountType" type="radio" name="su-type" :value="type" class="su-radio" />
            <span class="su-choice__body">
              <span class="su-choice__title">{{ $t(`signUp.type.${type.toLowerCase()}.label`) }}</span>
              <span class="su-choice__hint">{{ $t(`signUp.type.${type.toLowerCase()}.hint`) }}</span>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset class="su-group" aria-describedby="su-plan-note">
        <legend class="su-legend">{{ $t('signUp.plan.legend') }}</legend>
        <p id="su-plan-note" class="su-note">{{ $t('signUp.plan.paidNote') }}</p>

        <p v-if="plansState === 'loading'" class="su-note" role="status">{{ $t('signUp.plan.loading') }}</p>
        <op-inline-alert v-else-if="plansState === 'error'" severity="danger" :title="$t('signUp.plan.loadError')" :message="$t('signUp.plan.loadErrorHint')">
          <template #action>
            <pv-button type="button" size="small" severity="secondary" :label="$t('signUp.plan.retry')" icon="pi pi-refresh" @click="loadPlans" />
          </template>
        </op-inline-alert>
        <div v-else id="su-plans" class="su-plans" role="radiogroup" tabindex="-1" :aria-label="$t('signUp.plan.legend')" :aria-describedby="messages.planId ? 'su-plans-error' : undefined">
          <label v-for="plan in plans" :key="plan.id" :class="['su-plan', { 'is-on': String(form.planId) === String(plan.id) }]">
            <input v-model="form.planId" type="radio" name="su-plan" :value="plan.id" class="su-radio" @change="touch('planId')" />
            <span class="su-plan__main">
              <span class="su-plan__name">{{ plan.name }}</span>
              <span class="su-plan__limit">{{ limit(plan) }}</span>
            </span>
            <span class="su-plan__price"><strong>{{ price(plan) }}</strong> <span>{{ $t('signUp.plan.perMonth') }}</span></span>
          </label>
        </div>
        <p v-if="messages.planId" id="su-plans-error" class="su-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ messages.planId }}</p>
      </fieldset>

      <registration-fields :form="form" :errors="messages" :provider="provider" @touch="touch" />

      <div class="su-terms">
        <label class="su-check">
          <input id="su-terms" v-model="form.terms" type="checkbox" class="su-checkbox" :aria-invalid="messages.terms ? 'true' : undefined" :aria-describedby="messages.terms ? 'su-terms-error' : undefined" @change="touch('terms')" />
          <span>{{ $t('signUp.terms') }}</span>
        </label>
        <p v-if="messages.terms" id="su-terms-error" class="su-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ messages.terms }}</p>
      </div>

      <div aria-live="polite">
        <op-inline-alert v-if="attempted && errorCount" severity="danger" :message="$t(errorCount === 1 ? 'signUp.summaryErrorOne' : 'signUp.summaryErrorMany', { count: errorCount })" />
      </div>
      <op-inline-alert v-if="checkoutError" ref="checkoutAlert" severity="danger" :title="$t('signUp.checkoutFailedTitle')" :message="checkoutError" />

      <div class="su-foot">
        <p v-if="selectedPlan" class="su-total">{{ $t('signUp.summary', { price: price(selectedPlan), plan: selectedPlan.name }) }}</p>
        <p class="su-note">{{ $t('signUp.passwordLater') }}</p>
        <pv-button type="submit" size="large" class="su-submit" icon="pi pi-lock" :label="submitting ? $t('signUp.submitting') : $t('signUp.submit')" :loading="submitting" :disabled="submitting" />
        <p class="su-have">
          {{ $t('signUp.haveAccount') }}
          <router-link :to="{ name: 'sign-in' }" class="su-link">{{ $t('signUp.signInLink') }}</router-link>
        </p>
      </div>
    </form>
  </div>
</template>

<style scoped>
.sign-up-page { max-width: 760px; margin: 0 auto; padding: var(--op-space-4) var(--op-space-4) var(--op-space-10); }
.su-head { display: flex; align-items: center; gap: var(--op-space-4); margin-bottom: var(--op-space-4); }
.su-head h1 { margin: 0; text-wrap: balance; }
.su-lead { margin: var(--op-space-2) 0 0; color: var(--op-text-muted); max-width: 52ch; text-wrap: pretty; }
.su-card { display: grid; gap: var(--op-space-6); padding: var(--op-space-6); border-radius: var(--op-radius-xl); animation: su-in var(--op-dur-slow) var(--op-ease-out) both; }
@keyframes su-in { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) { .su-card { animation: none; } }

.su-group { border: 0; padding: 0; margin: 0; min-width: 0; }
.su-legend { padding: 0; margin-bottom: var(--op-space-2); font-weight: 800; color: var(--op-text-strong); font-size: var(--op-text-lg); }
.su-note { margin: 0 0 var(--op-space-3); color: var(--op-text-muted); font-size: var(--op-text-sm); text-wrap: pretty; }

/* native radios stay in the DOM (keyboard + screen readers), the label is the big target */
.su-radio { position: absolute; opacity: 0; width: 1px; height: 1px; }
.su-types { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-3); }
.su-choice, .su-plan {
  position: relative; display: flex; gap: var(--op-space-3); align-items: center; min-height: 56px;
  padding: var(--op-space-3) var(--op-space-4); border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md);
  background: var(--op-field); cursor: pointer;
  transition: background var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}
.su-choice:hover, .su-plan:hover { background: var(--op-brand-soft); }
.su-choice.is-on, .su-plan.is-on { border-color: var(--op-brand); background: var(--op-brand-soft); box-shadow: inset 0 0 0 1px var(--op-brand); }
.su-choice:has(.su-radio:focus-visible), .su-plan:has(.su-radio:focus-visible) { outline: 3px solid var(--op-focus-ring); outline-offset: 2px; }
.su-choice__body, .su-plan__main { display: grid; gap: 2px; min-width: 0; }
.su-choice__title, .su-plan__name { font-weight: 800; color: var(--op-text-strong); }
.su-choice__hint, .su-plan__limit { color: var(--op-text-muted); font-size: var(--op-text-sm); }
.su-plans { display: grid; gap: var(--op-space-2); }
.su-plan { justify-content: space-between; }
.su-plan__price { text-align: right; white-space: nowrap; color: var(--op-text-muted); font-size: var(--op-text-sm); font-variant-numeric: tabular-nums; }
.su-plan__price strong { color: var(--op-text-strong); font-size: var(--op-text-lg); }

.su-check { display: flex; gap: var(--op-space-3); align-items: flex-start; cursor: pointer; line-height: 1.45; }
.su-checkbox { flex: none; width: 22px; height: 22px; margin-top: 1px; accent-color: var(--op-brand); }
.su-error { display: flex; gap: var(--op-space-2); margin: var(--op-space-2) 0 0; color: var(--op-danger-text); font-weight: 600; font-size: var(--op-text-sm); }
.su-error .pi { margin-top: 2px; }

.su-foot { display: grid; gap: var(--op-space-3); justify-items: start; padding-top: var(--op-space-2); border-top: 1px solid var(--op-border); }
.su-foot .su-note { margin: 0; }
.su-total { margin: var(--op-space-3) 0 0; font-weight: 800; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.su-submit { min-height: 52px; }
.su-have { margin: 0; color: var(--op-text-muted); }
.su-link { display: inline-block; padding: var(--op-space-2) var(--op-space-1); color: var(--op-brand-strong); font-weight: 800; text-underline-offset: 3px; }

@media (max-width: 560px) {
  .su-head { flex-direction: column; text-align: center; }
  .su-card { padding: var(--op-space-4); border-radius: var(--op-radius-lg); }
  .su-types { grid-template-columns: minmax(0, 1fr); }
  .su-submit { width: 100%; }
}
</style>

<script>
/**
 * @component TwoFactorSecurity
 * @description Profile > Seguridad. Shows the 2FA status, lets the user enable it (pair authenticator, confirm with a
 * code) and disable it (dialog with named verbs and a current code). All calls act on the authenticated caller.
 */
import TwoFactorCodeField from './two-factor-code-field.component.vue';
import TwoFactorSecret from './two-factor-secret.component.vue';
import authService from '../services/auth.service.js';
import { failureKind } from '../services/two-factor.flow.js';

export default {
  name: 'TwoFactorSecurity',
  components: { TwoFactorCodeField, TwoFactorSecret },
  props: { username: { type: String, required: true } },
  data() {
    return {
      // loading | error | off | enabling | on
      phase: 'loading',
      setup: null,
      busy: false,
      codeError: null,
      lockedUntil: 0,
      setupError: '',
      disableOpen: false,
      disableCode: '',
      disableValid: false
    };
  },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.phase = 'loading';
      try {
        const status = await authService.getTwoFactorStatus();
        this.phase = status.enabled ? 'on' : 'off';
      } catch {
        this.phase = 'error';
      }
    },
    async startEnable() {
      this.busy = true; this.setupError = ''; this.codeError = null;
      try {
        this.setup = await authService.initiateTwoFactor(this.username);
        this.phase = 'enabling';
        this.$nextTick(() => this.$refs.setupTitle?.focus());
      } catch {
        this.setupError = this.$t('twoFactor.errors.setupFailed');
      } finally {
        this.busy = false;
      }
    },
    cancelEnable() {
      this.phase = 'off'; this.setup = null; this.codeError = null;
      this.$nextTick(() => this.$refs.enableButton?.$el?.focus());
    },
    failure(error) {
      const f = failureKind({ status: error.response?.status ?? 0, retryAfter: error.problem?.retryAfter });
      if (f.kind === 'locked') this.lockedUntil = Date.now() + f.retryAfter * 1000;
      this.codeError = f.kind === 'expired' ? 'other' : f.kind;
    },
    async confirmEnable(code) {
      if (this.busy) return;
      this.busy = true; this.codeError = null;
      try {
        await authService.enableTwoFactor(this.username, code);
        this.setup = null;
        this.phase = 'on';
        this.$toast.add({ severity: 'success', summary: this.$t('twoFactor.enabledToast'), life: 4000 });
        this.$nextTick(() => this.$refs.disableButton?.$el?.focus());
      } catch (error) {
        this.failure(error);
      } finally {
        this.busy = false;
      }
    },
    openDisable() { this.disableOpen = true; this.codeError = null; this.disableCode = ''; },
    closeDisable() { this.disableOpen = false; this.codeError = null; },
    async confirmDisable(code) {
      if (this.busy) return;
      this.busy = true; this.codeError = null;
      try {
        await authService.disableTwoFactor(this.username, code);
        this.disableOpen = false;
        this.phase = 'off';
        this.$toast.add({ severity: 'success', summary: this.$t('twoFactor.disabledToast'), life: 4000 });
      } catch (error) {
        this.failure(error);
      } finally {
        this.busy = false;
      }
    }
  }
};
</script>

<template>
  <section class="op-card tfa-security" aria-labelledby="tfa-security-title">
    <header class="tfa-security__head">
      <h2 id="tfa-security-title" class="tfa-security__title"><i class="pi pi-shield" aria-hidden="true"></i> {{ $t('twoFactor.securityTitle') }}</h2>
      <pv-tag v-if="phase === 'on'" severity="success" icon="pi pi-check" :value="$t('twoFactor.statusOn')" />
      <pv-tag v-else-if="phase === 'off' || phase === 'enabling'" severity="warn" icon="pi pi-exclamation-triangle" :value="$t('twoFactor.statusOff')" />
    </header>

    <p v-if="phase === 'loading'" class="tfa-security__note" aria-busy="true">{{ $t('twoFactor.loading') }}</p>

    <template v-else-if="phase === 'error'">
      <op-inline-alert severity="warning" :message="$t('twoFactor.errors.statusFailed')" />
      <pv-button class="tfa-security__action" type="button" severity="secondary" outlined icon="pi pi-refresh" :label="$t('twoFactor.retry')" @click="load" />
    </template>

    <template v-else-if="phase === 'off'">
      <p class="tfa-security__note">{{ $t('twoFactor.offExplain') }}</p>
      <op-inline-alert v-if="setupError" severity="danger" :message="setupError" />
      <pv-button ref="enableButton" class="tfa-security__action" type="button" icon="pi pi-lock" :label="$t('twoFactor.enableAction')" :loading="busy" @click="startEnable" />
    </template>

    <div v-else-if="phase === 'enabling'" class="tfa-security__setup">
      <h3 id="tfa-setup-title" ref="setupTitle" tabindex="-1" class="tfa-security__subtitle">{{ $t('twoFactor.setupTitle') }}</h3>
      <ol class="tfa-security__steps">
        <li>{{ $t('twoFactor.setupStep1') }}</li>
        <li>{{ $t('twoFactor.setupStep2') }}</li>
      </ol>
      <two-factor-secret v-if="setup" v-bind="setup" :username="username" />
      <two-factor-code-field
          :label="$t('twoFactor.confirmLabel')"
          :hint="$t('twoFactor.confirmHint')"
          :busy="busy"
          :error="codeError"
          :locked-until="lockedUntil"
          :submit-label="$t('twoFactor.enableConfirmAction')"
          @submit="confirmEnable" />
      <pv-button type="button" severity="secondary" text icon="pi pi-times" :label="$t('twoFactor.cancelSetup')" :disabled="busy" @click="cancelEnable" />
    </div>

    <template v-else-if="phase === 'on'">
      <p class="tfa-security__note">{{ $t('twoFactor.onExplain') }}</p>
      <pv-button ref="disableButton" class="tfa-security__action" type="button" severity="danger" outlined icon="pi pi-lock-open" :label="$t('twoFactor.disableAction')" @click="openDisable" />
    </template>

    <pv-dialog
        v-model:visible="disableOpen"
        modal
        :closable="!busy"
        :header="$t('twoFactor.disableTitle')"
        :style="{ width: 'min(28rem, 92vw)' }"
        @hide="codeError = null">
      <div class="tfa-security__dialog">
        <p>{{ $t('twoFactor.disableBody') }}</p>
        <two-factor-code-field
            :label="$t('twoFactor.codeLabel')"
            :busy="busy"
            :error="codeError"
            :locked-until="lockedUntil"
            :auto-submit="false"
            autofocus
            :submit-label="$t('twoFactor.disableConfirmAction')"
            submit-icon="pi pi-lock-open"
            submit-severity="danger"
            @submit="confirmDisable" />
        <pv-button type="button" class="w-full" severity="secondary" :label="$t('twoFactor.disableKeep')" :disabled="busy" @click="closeDisable" />
      </div>
    </pv-dialog>
  </section>
</template>

<style scoped>
.tfa-security { display: grid; gap: var(--op-space-4); }
.tfa-security__head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--op-space-3); }
.tfa-security__title { display: flex; align-items: center; gap: var(--op-space-2); margin: 0; font-size: 1rem; color: var(--op-text-strong); }
.tfa-security__title .pi { color: var(--op-primary); }
.tfa-security__note { margin: 0; color: var(--op-text); max-width: 65ch; }
.tfa-security__action { justify-self: start; min-height: 44px; }
.tfa-security__setup { display: grid; gap: var(--op-space-4); max-width: 28rem; }
.tfa-security__subtitle { margin: 0; font-size: 1.1rem; color: var(--op-text-strong); outline: none; }
.tfa-security__steps { margin: 0; padding-left: 1.25rem; display: grid; gap: var(--op-space-2); }
.tfa-security__dialog { display: grid; gap: var(--op-space-4); }
.tfa-security__dialog p { margin: 0; color: var(--op-text); }
.w-full { width: 100%; }
</style>

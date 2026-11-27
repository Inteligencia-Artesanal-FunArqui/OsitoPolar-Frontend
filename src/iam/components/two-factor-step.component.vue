<script>
/**
 * @component TwoFactorStep
 * @description Sign-in step 2. mode "verify": enter the code from the authenticator. mode "setup" (first sign-in,
 * backend answered requiresTwoFactorSetup): pair the authenticator, then confirm with the first code.
 * Focus lands on the code field (verify) or on the heading (setup, so the instructions are read first).
 */
import TwoFactorCodeField from './two-factor-code-field.component.vue';
import TwoFactorSecret from './two-factor-secret.component.vue';
import { DEMO_CODE } from '../../demo/routes/two-factor.mjs';

export default {
  name: 'TwoFactorStep',
  components: { TwoFactorCodeField, TwoFactorSecret },
  props: {
    mode: { type: String, default: 'verify', validator: v => ['verify', 'setup'].includes(v) },
    username: { type: String, default: '' },
    setup: { type: Object, default: null },
    busy: { type: Boolean, default: false },
    error: { type: String, default: null },
    lockedUntil: { type: Number, default: 0 },
    demo: { type: Boolean, default: false }
  },
  emits: ['submit', 'back', 'code-focus'],
  data() { return { demoCode: DEMO_CODE }; },
  mounted() {
    if (this.mode === 'setup') this.$nextTick(() => this.$refs.title?.focus());
  }
};
</script>

<template>
  <section class="tfa-step" :aria-labelledby="'tfa-step-title'">
    <header class="tfa-step__header">
      <h1 id="tfa-step-title" ref="title" tabindex="-1">{{ mode === 'setup' ? $t('twoFactor.setupTitle') : $t('twoFactor.verifyTitle') }}</h1>
      <p class="tfa-step__sub">{{ mode === 'setup' ? $t('twoFactor.setupSubtitle') : $t('twoFactor.verifySubtitle', { name: username }) }}</p>
    </header>

    <ol v-if="mode === 'setup'" class="tfa-step__steps">
      <li>{{ $t('twoFactor.setupStep1') }}</li>
      <li>{{ $t('twoFactor.setupStep2') }}</li>
    </ol>
    <two-factor-secret v-if="mode === 'setup' && setup" v-bind="setup" :username="username" />

    <op-inline-alert v-if="demo" severity="info" :message="$t('twoFactor.demoHint', { code: demoCode })" />

    <two-factor-code-field
        :label="mode === 'setup' ? $t('twoFactor.confirmLabel') : $t('twoFactor.codeLabel')"
        :hint="mode === 'setup' ? $t('twoFactor.confirmHint') : $t('twoFactor.codeHint')"
        :busy="busy"
        :error="error"
        :locked-until="lockedUntil"
        :autofocus="mode === 'verify'"
        :submit-label="mode === 'setup' ? $t('twoFactor.confirmAction') : $t('twoFactor.verifyAction')"
        @submit="$emit('submit', $event)"
        @focus-change="$emit('code-focus', $event)" />

    <pv-button type="button" class="w-full" severity="secondary" text icon="pi pi-arrow-left" :label="$t('twoFactor.back')" :disabled="busy" @click="$emit('back')" />
  </section>
</template>

<style scoped>
.tfa-step { display: grid; gap: var(--op-space-4); padding: var(--op-space-4); }
.tfa-step__header { text-align: center; }
.tfa-step__header h1 { outline: none; }
.tfa-step__sub { margin: var(--op-space-1) 0 0; color: var(--op-text-muted); }
.tfa-step__steps { margin: 0; padding-left: 1.25rem; display: grid; gap: var(--op-space-2); color: var(--op-text); max-width: 60ch; }
.w-full { width: 100%; }
</style>

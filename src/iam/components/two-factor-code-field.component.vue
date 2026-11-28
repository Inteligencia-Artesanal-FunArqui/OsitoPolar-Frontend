<script>
/**
 * @component TwoFactorCodeField
 * @description One 6-digit field for authenticator codes: numeric keyboard, one-time-code autofill, paste-friendly
 * (spaces and dashes are dropped), optional auto-submit on the sixth digit, inline error and a lock-out countdown.
 * The input keeps focus semantics: errors clear the field and put the caret back so the next attempt is one keystroke away.
 */
import { normalizeCode, remainingSeconds, formatWait, canSubmit } from '../services/two-factor.flow.js';

let seq = 0;

export default {
  name: 'TwoFactorCodeField',
  props: {
    label: { type: String, required: true },
    hint: { type: String, default: '' },
    busy: { type: Boolean, default: false },
    /** null | invalid | locked | network | server | other */
    error: { type: String, default: null },
    /** epoch ms until which attempts are refused (429 Retry-After) */
    lockedUntil: { type: Number, default: 0 },
    autoSubmit: { type: Boolean, default: true },
    autofocus: { type: Boolean, default: false },
    submitLabel: { type: String, default: '' },
    submitIcon: { type: String, default: 'pi pi-check' },
    submitSeverity: { type: String, default: undefined }
  },
  emits: ['submit', 'focus-change', 'update:valid'],
  data() {
    seq += 1;
    return { uid: `tfa-${seq}`, code: '', now: Date.now(), timer: null, wasLocked: false, unlockedNote: false };
  },
  computed: {
    wait() { return remainingSeconds(this.lockedUntil, this.now); },
    locked() { return this.wait > 0; },
    // the one submit gate (tested in two-factor.flow.js): complete code, not busy, not locked
    canSend() { return canSubmit({ lockedUntil: this.lockedUntil }, this.code, this.now, this.busy); },
    errorText() { return this.error && this.error !== 'locked' ? this.$t(`twoFactor.errors.${this.error}`) : ''; },
    describedBy() { return [this.hint ? `${this.uid}-hint` : '', this.error ? `${this.uid}-err` : ''].filter(Boolean).join(' ') || undefined; }
  },
  watch: {
    lockedUntil: { immediate: true, handler() { this.syncTimer(); } },
    error(next) {
      if (next) { this.code = ''; this.$nextTick(() => this.focus()); }
    },
    canSend(ok) { this.$emit('update:valid', ok); }
  },
  mounted() { if (this.autofocus) this.$nextTick(() => this.focus()); },
  beforeUnmount() { clearInterval(this.timer); },
  methods: {
    focus() { this.$refs.input?.focus(); },
    clear() { this.code = ''; },
    onInput(event) {
      this.code = normalizeCode(event.target.value);
      event.target.value = this.code; // pasted "123 456" shows as 123456 right away
      if (this.autoSubmit && this.canSend) this.send();
    },
    send() {
      if (!this.canSend) return;
      this.$emit('submit', this.code);
    },
    syncTimer() {
      clearInterval(this.timer);
      this.now = Date.now();
      if (this.lockedUntil > this.now) {
        this.wasLocked = true;
        this.unlockedNote = false;
        this.timer = setInterval(() => {
          this.now = Date.now();
          if (!this.locked) { clearInterval(this.timer); this.unlockedNote = this.wasLocked; this.$nextTick(() => this.focus()); }
        }, 1000);
      }
    },
    formatWait
  }
};
</script>

<template>
  <form class="tfa-field" novalidate @submit.prevent="send">
    <label :for="`${uid}-input`" class="tfa-field__label">{{ label }}</label>
    <p v-if="hint" :id="`${uid}-hint`" class="tfa-field__hint">{{ hint }}</p>

    <input
        :id="`${uid}-input`"
        ref="input"
        class="p-inputtext p-component tfa-field__input"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        autocomplete="one-time-code"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="done"
        placeholder="000000"
        :value="code"
        :readonly="busy"
        :disabled="locked"
        :aria-invalid="error && error !== 'locked' ? 'true' : undefined"
        :aria-describedby="describedBy"
        :aria-busy="busy ? 'true' : undefined"
        @input="onInput"
        @focus="$emit('focus-change', true)"
        @blur="$emit('focus-change', false)" />

    <div :id="`${uid}-err`" class="tfa-field__feedback" aria-live="polite" aria-atomic="true">
      <op-inline-alert v-if="locked" severity="warning" :title="$t('twoFactor.errors.lockedTitle')" :message="$t('twoFactor.errors.locked')" />
      <op-inline-alert v-else-if="errorText" severity="danger" :message="errorText" />
      <p v-else-if="unlockedNote" class="tfa-field__ready"><i class="pi pi-check-circle" aria-hidden="true"></i> {{ $t('twoFactor.errors.unlocked') }}</p>
    </div>
    <p v-if="locked" class="tfa-field__timer" role="timer" aria-live="off">
      {{ $t('twoFactor.errors.retryIn') }} <strong class="tfa-field__time">{{ formatWait(wait) }}</strong>
    </p>

    <pv-button
        v-if="submitLabel"
        type="submit"
        class="w-full tfa-field__submit"
        :label="submitLabel"
        :icon="submitIcon"
        :severity="submitSeverity"
        :loading="busy"
        :disabled="!canSend" />
  </form>
</template>

<style scoped>
.tfa-field { display: grid; gap: var(--op-space-3); }
.tfa-field__label { font-weight: 600; color: var(--op-text-strong); }
.tfa-field__hint { margin: calc(var(--op-space-1) * -1) 0 0; color: var(--op-text-muted); max-width: 60ch; }
.tfa-field__input {
  width: 100%;
  min-height: 56px;
  padding: 0.5rem 1rem;
  text-align: center;
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: 0.4em;
  text-indent: 0.4em; /* balances the trailing letter-space so digits sit centred */
  font-variant-numeric: tabular-nums;
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-md);
  transition: border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}
.tfa-field__input::placeholder { color: var(--op-text-muted); opacity: 0.55; font-weight: 400; }
.tfa-field__input:focus { border-color: var(--op-brand); box-shadow: var(--op-focus-halo); outline: none; }
.tfa-field__input[aria-invalid='true'] { border-color: var(--op-danger); }
.tfa-field__input:disabled { opacity: 0.6; cursor: not-allowed; }
.tfa-field__feedback:empty { display: none; }
.tfa-field__timer { margin: 0; color: var(--op-text); }
.tfa-field__time { font-variant-numeric: tabular-nums; }
.tfa-field__ready { margin: 0; color: var(--op-success-text, var(--op-text)); display: flex; align-items: center; gap: var(--op-space-2); }
.w-full { width: 100%; }
.tfa-field__submit { min-height: 48px; }
@media (prefers-reduced-motion: reduce) { .tfa-field__input { transition: none; } }
</style>

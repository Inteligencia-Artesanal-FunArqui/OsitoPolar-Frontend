<script>
/**
 * @component TwoFactorSecret
 * @description What the user needs to pair an authenticator: the QR the backend rendered (inline PNG only), the manual
 * key in groups of four with a copy button, and a one-tap otpauth link for people setting up on the same phone.
 * No QR library: the backend ships the image, and without it the key + link still complete the setup.
 */
import { otpauthUri } from '../services/two-factor.flow.js';

export default {
  name: 'TwoFactorSecret',
  props: {
    qrCodeDataUrl: { type: String, default: '' },
    manualKey: { type: String, default: '' },
    rawKey: { type: String, default: '' },
    username: { type: String, default: '' }
  },
  data() { return { copied: false, copyFailed: false, timer: null }; },
  computed: {
    uri() { return otpauthUri(this.username, this.rawKey); }
  },
  beforeUnmount() { clearTimeout(this.timer); },
  methods: {
    async copy() {
      this.copyFailed = false;
      try {
        await navigator.clipboard.writeText(this.rawKey);
        this.copied = true;
      } catch {
        // clipboard blocked (plain http, permissions): select the key so Ctrl+C works
        this.copyFailed = true;
        const el = this.$refs.key;
        if (el && window.getSelection) { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
      }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { this.copied = false; this.copyFailed = false; }, 2500);
    }
  }
};
</script>

<template>
  <div class="tfa-secret">
    <img v-if="qrCodeDataUrl" class="tfa-secret__qr" :src="qrCodeDataUrl" width="200" height="200" :alt="$t('twoFactor.qrAlt')" />
    <div class="tfa-secret__manual">
      <p class="tfa-secret__caption">{{ qrCodeDataUrl ? $t('twoFactor.manualKeyIfNoScan') : $t('twoFactor.manualKeyOnly') }}</p>
      <p ref="key" class="tfa-secret__key" data-testid="manual-key">{{ manualKey }}</p>
      <div class="tfa-secret__actions">
        <pv-button type="button" size="small" severity="secondary" outlined icon="pi pi-copy" :label="$t('twoFactor.copyKey')" @click="copy" />
        <a v-if="uri" class="tfa-secret__link" :href="uri">{{ $t('twoFactor.openInApp') }}</a>
      </div>
      <p class="tfa-secret__status" role="status" aria-live="polite">
        <template v-if="copied">{{ $t('twoFactor.copied') }}</template>
        <template v-else-if="copyFailed">{{ $t('twoFactor.copyFailed') }}</template>
      </p>
    </div>
  </div>
</template>

<style scoped>
.tfa-secret { display: grid; gap: var(--op-space-4); justify-items: center; }
.tfa-secret__qr {
  display: block;
  width: 200px;
  height: 200px;
  image-rendering: pixelated;
  background: #fff; /* QR needs a light quiet zone in every theme */
  padding: var(--op-space-2);
  border-radius: var(--op-radius-md);
  border: 1px solid var(--op-border-strong);
}
.tfa-secret__manual { display: grid; gap: var(--op-space-2); justify-items: center; text-align: center; width: 100%; }
.tfa-secret__caption { margin: 0; color: var(--op-text-muted); max-width: 48ch; }
.tfa-secret__key {
  margin: 0;
  padding: var(--op-space-2) var(--op-space-4);
  background: var(--op-clay-tint);
  border-radius: var(--op-radius-md);
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--op-text-strong);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
  user-select: all;
}
.tfa-secret__actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--op-space-3); }
.tfa-secret__link { color: var(--op-brand-strong); font-weight: 600; text-underline-offset: 3px; }
.tfa-secret__status { margin: 0; min-height: 1.4em; color: var(--op-text-muted); }
</style>

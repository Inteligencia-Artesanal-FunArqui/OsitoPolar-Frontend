<script>
/**
 * @component OpInlineAlert
 * @description Persistent inline alert (info | success | warning | danger). Icon + visible severity
 * label + text, never colour alone. Danger is never dismissible. Optional 40px alarm Osito for critical cases.
 */
const ICONS = { info: 'pi pi-info-circle', success: 'pi pi-check-circle', warning: 'pi pi-exclamation-triangle', danger: 'pi pi-exclamation-circle' };

export default {
  name: 'OpInlineAlert',
  props: {
    severity: { type: String, default: 'info', validator: (v) => Object.keys(ICONS).includes(v) },
    title: { type: String, default: '' },
    message: { type: String, default: '' },
    actionLabel: { type: String, default: '' },
    dismissible: { type: Boolean, default: false },
    mascot: { type: Boolean, default: false }
  },
  emits: ['action', 'dismiss'],
  data() { return { open: true }; },
  computed: {
    // unknown severity falls back to info so the label, icon and colours stay consistent
    sev() { return ICONS[this.severity] ? this.severity : 'info'; },
    icon() { return ICONS[this.sev]; },
    role() { return this.sev === 'danger' || this.sev === 'warning' ? 'alert' : 'status'; },
    canDismiss() { return this.dismissible && this.sev !== 'danger'; }
  },
  watch: {
    // new content deserves a fresh look: bring a dismissed alert back
    title() { this.open = true; },
    message() { this.open = true; },
    severity() { this.open = true; }
  },
  methods: {
    dismiss() { this.open = false; this.$emit('dismiss'); }
  }
};
</script>

<template>
  <transition name="op-alert" appear>
    <div v-if="open" :class="['op-alert', `op-alert--${sev}`]" :role="role">
      <op-osito-mascot v-if="mascot" state="alarm" :size="40" />
      <i v-else :class="['op-alert__icon', icon]" aria-hidden="true"></i>
      <div class="op-alert__body">
        <p class="op-alert__title">
          <span class="op-alert__sev">{{ $t(`alert.${sev}`) }}</span>
          <template v-if="title"> · {{ title }}</template>
        </p>
        <p v-if="message || $slots.default" class="op-alert__text"><slot>{{ message }}</slot></p>
      </div>
      <div v-if="actionLabel || $slots.action" class="op-alert__action">
        <slot name="action">
          <pv-button :label="actionLabel" size="small" severity="secondary" @click="$emit('action')" />
        </slot>
      </div>
      <button v-if="canDismiss" type="button" class="op-alert__close" :aria-label="$t('common.dismiss')" @click="dismiss">
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </div>
  </transition>
</template>

<style scoped>
.op-alert {
  --alert-bg: var(--op-info-soft); --alert-border: var(--op-info-border); --alert-text: var(--op-info-text);
  display: flex; align-items: flex-start; gap: var(--op-space-3); flex-wrap: wrap;
  padding: var(--op-space-3) var(--op-space-4); border-radius: var(--op-radius-md);
  background: var(--alert-bg); border: 1px solid var(--alert-border); color: var(--alert-text);
}
.op-alert--success { --alert-bg: var(--op-success-soft); --alert-border: var(--op-success-border); --alert-text: var(--op-success-text); }
.op-alert--warning { --alert-bg: var(--op-warn-soft); --alert-border: var(--op-warn-border); --alert-text: var(--op-warn-text); }
.op-alert--danger { --alert-bg: var(--op-danger-soft); --alert-border: var(--op-danger-border); --alert-text: var(--op-danger-text); }
.op-alert__icon { font-size: 1.25rem; margin-top: 2px; }
.op-alert__body { flex: 1 1 14rem; min-width: 0; }
.op-alert__title { font-weight: 800; }
.op-alert__sev { text-transform: uppercase; letter-spacing: 0.04em; font-size: var(--op-text-xs); }
.op-alert__text { margin-top: 2px; font-weight: 600; text-wrap: pretty; }
.op-alert__action { align-self: center; }
.op-alert__close {
  display: inline-grid; place-items: center; width: 44px; height: 44px; margin: -8px -10px -8px 0;
  background: transparent; border: 0; border-radius: var(--op-radius-md); color: inherit; cursor: pointer;
}
.op-alert__close:hover { background: rgba(15, 42, 61, 0.08); }

.op-alert-enter-active { transition: transform var(--op-dur-base) var(--op-ease-out), opacity var(--op-dur-base) var(--op-ease-out); }
.op-alert-leave-active { transition: transform var(--op-dur-fast) var(--op-ease-in), opacity var(--op-dur-fast) var(--op-ease-in); }
.op-alert-enter-from { transform: translateY(-10px); opacity: 0; }
.op-alert-leave-to { transform: translateY(-6px); opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .op-alert-enter-active, .op-alert-leave-active { transition: opacity 0.01s; transform: none; }
  .op-alert-enter-from, .op-alert-leave-to { transform: none; }
}
</style>

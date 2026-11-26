<script>
/**
 * @component equipment-power-toggle
 * @description One clay power button. On = sunk (pressed) and green-tinted with the word ON, so the
 * state reads from shape, icon and label rather than colour alone.
 */
export default {
  name: "equipment-power-toggle",
  props: {
    isPoweredOn: { type: Boolean, required: true }
  },
  emits: ['toggle'],
  methods: {
    togglePower() {
      this.$emit('toggle', !this.isPoweredOn);
    }
  }
}
</script>

<template>
  <div class="power">
    <button
        type="button"
        class="power__btn"
        :class="{ 'is-on': isPoweredOn }"
        :aria-pressed="isPoweredOn"
        :aria-label="$t('equipment.control.power')"
        @click="togglePower">
      <i class="pi pi-power-off" aria-hidden="true"></i>
    </button>
    <div class="power__text">
      <span class="power__state" :class="{ 'is-on': isPoweredOn }">{{ isPoweredOn ? $t('equipment.control.on') : $t('equipment.control.off') }}</span>
      <span class="power__hint">{{ isPoweredOn ? $t('equipment.control.tapToOff') : $t('equipment.control.tapToOn') }}</span>
    </div>
  </div>
</template>

<style scoped>
.power { display: flex; align-items: center; gap: var(--op-space-4); }
.power__btn {
  width: 64px; height: 64px; border-radius: 50%; border: 1px solid var(--op-border-strong);
  background: var(--op-surface); color: var(--op-text-muted); font-size: 1.5rem; cursor: pointer;
  display: grid; place-items: center; box-shadow: var(--op-clay-2);
  transition: box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out);
}
.power__btn:hover { background: var(--op-clay-tint); }
.power__btn:active { transform: translateY(1px); }
.power__btn.is-on { box-shadow: var(--op-clay-pressed); background: var(--op-success-soft); color: var(--op-success-text); border-color: var(--op-success); }
.power__text { display: grid; gap: 2px; }
.power__state { font-size: var(--op-text-lg); font-weight: 800; letter-spacing: 0.04em; color: var(--op-text-muted); }
.power__state.is-on { color: var(--op-success-text); }
.power__hint { font-size: var(--op-text-sm); color: var(--op-text-muted); }
@media (prefers-reduced-motion: reduce) { .power__btn { transition: none; } .power__btn:active { transform: none; } }
</style>

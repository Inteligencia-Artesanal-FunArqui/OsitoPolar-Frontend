<script>
/** @component OpErrorState - error panel with Osito and a clear Retry action. */
export default {
  name: 'OpErrorState',
  props: {
    title: { type: String, default: '' },
    message: { type: String, default: '' },
    retryable: { type: Boolean, default: true },
    // alarm = something broke, lost = we could not find it
    mascot: { type: String, default: 'alarm' }
  },
  emits: ['retry']
};
</script>

<template>
  <div class="op-state op-state--error" role="alert">
    <op-osito-mascot :state="mascot" :size="132" />
    <h2 class="op-state__title">{{ title || $t('state.errorTitle') }}</h2>
    <p class="op-state__text">{{ message || $t('state.errorGeneric') }}</p>
    <pv-button v-if="retryable" :label="$t('state.retry')" icon="pi pi-refresh" @click="$emit('retry')" />
  </div>
</template>

<style scoped>
.op-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: var(--op-space-3); padding: var(--op-space-8) var(--op-space-4); text-align: center;
  background: var(--op-surface); border-radius: var(--op-radius-lg); box-shadow: var(--op-clay-2);
}
.op-state__title { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-xl); color: var(--op-text-strong); text-wrap: balance; }
.op-state__text { color: var(--op-text-muted); max-width: 44ch; text-wrap: pretty; }
@media (prefers-contrast: more) { .op-state { box-shadow: none; border: 1px solid var(--op-border-strong); } }
</style>

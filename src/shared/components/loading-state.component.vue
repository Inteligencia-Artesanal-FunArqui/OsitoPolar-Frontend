<script>
/** @component OpLoadingState - page-level "thinking" Osito, or a small inline spinner for buttons/rows. */
export default {
  name: 'OpLoadingState',
  props: {
    label: { type: String, default: '' },
    // compact spinner + label on one line
    inline: { type: Boolean, default: false }
  }
};
</script>

<template>
  <div v-if="inline" class="op-state op-state--inline" role="status" aria-live="polite">
    <pv-progress-spinner style="width: 1.25rem; height: 1.25rem" strokeWidth="5" aria-hidden="true" />
    <span class="op-state__text">{{ label || $t('state.loading') }}</span>
  </div>
  <div v-else class="op-state op-state--loading" role="status" aria-live="polite">
    <op-osito-mascot state="think" :size="120" />
    <p class="op-state__text">{{ label || $t('state.loading') }}</p>
  </div>
</template>

<style scoped>
.op-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: var(--op-space-3); padding: var(--op-space-8) var(--op-space-4); text-align: center;
}
.op-state--inline { flex-direction: row; gap: var(--op-space-2); padding: var(--op-space-2) 0; }
.op-state__text { color: var(--op-text-muted); font-weight: 600; }
</style>

<script>
/** @component OpEmptyState - friendly "nothing here" panel with Osito; put a call to action in the default slot. */
export default {
  name: 'OpEmptyState',
  props: {
    // kept for backward compatibility with existing call sites; the mascot now carries the visual
    icon: { type: String, default: 'pi pi-inbox' },
    title: { type: String, default: '' },
    message: { type: String, default: '' },
    // sleep = nothing to show yet, search = no results for the current filter
    mascot: { type: String, default: 'sleep' },
    // a not-found page has no other heading, so it can promote the title to h1
    headingTag: { type: String, default: 'h2' }
  }
};
</script>

<template>
  <div class="op-state op-state--empty">
    <op-osito-mascot :state="mascot" :size="132" />
    <component :is="headingTag" class="op-state__title">{{ title || $t('state.emptyTitle') }}</component>
    <p v-if="message" class="op-state__text">{{ message }}</p>
    <div v-if="$slots.default" class="op-state__action"><slot /></div>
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
.op-state__action { margin-top: var(--op-space-2); }
@media (prefers-contrast: more) { .op-state { box-shadow: none; border: 1px solid var(--op-border-strong); } }
</style>

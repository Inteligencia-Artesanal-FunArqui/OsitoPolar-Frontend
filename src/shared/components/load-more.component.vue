<script>
/**
 * @component OpLoadMore
 * @description "Showing X of Y" + "Cargar más" for paged lists (X-Total-Count). Renders nothing when everything is loaded.
 */
export default {
  name: 'OpLoadMore',
  props: {
    shown: { type: Number, required: true },
    total: { type: Number, required: true },
    loading: { type: Boolean, default: false }
  },
  emits: ['more'],
  computed: { hasMore() { return this.shown < this.total; } }
};
</script>

<template>
  <div v-if="hasMore" class="op-load-more">
    <span class="op-load-more__count" role="status">{{ $t('common.showingOf', { shown, total }) }}</span>
    <pv-button :label="$t('common.loadMore')" icon="pi pi-angle-down" severity="secondary" outlined :loading="loading" :disabled="loading" @click="$emit('more')" />
  </div>
</template>

<style scoped>
.op-load-more { display: flex; flex-direction: column; align-items: center; gap: var(--op-space-2); padding: var(--op-space-4) 0; }
.op-load-more__count { color: var(--op-text-muted); font-size: var(--op-text-sm); }
</style>

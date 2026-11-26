<script>
import service from '../services/technician-portal.service.js';
import { filterByQuery } from '../order-view.js';

/** @component TechnicianInventoryPage - synthetic field stock: tools and parts, with low-stock flags. */
export default {
  name: 'TechnicianInventoryPage',
  data() { return { items: [], loading: true, failed: false, query: '' }; },
  computed: {
    shown() { return filterByQuery(this.items, this.query, ['name', 'sku']); },
    groups() {
      return [
        { kind: 'tool', title: 'technician.inventory.tools', icon: 'pi pi-wrench', rows: this.shown.filter(i => i.kind === 'tool') },
        { kind: 'part', title: 'technician.inventory.parts', icon: 'pi pi-cog', rows: this.shown.filter(i => i.kind === 'part') }
      ].filter(g => g.rows.length);
    }
  },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.loading = true; this.failed = false;
      try { this.items = await service.getInventory(); } catch { this.failed = true; } finally { this.loading = false; }
    }
  }
};
</script>

<template>
  <div>
    <div class="tp-page-head"><h1>{{ $t('technician.inventory.title') }}</h1><p>{{ $t('technician.inventory.subtitle') }}</p></div>
    <op-loading-state v-if="loading" :label="$t('technician.common.loading')" />
    <op-error-state v-else-if="failed" :title="$t('technician.common.errorTitle')" :message="$t('technician.common.errorMessage')" @retry="load" />
    <op-empty-state v-else-if="!items.length" mascot="sleep" :title="$t('technician.inventory.emptyTitle')" :message="$t('technician.inventory.emptyMessage')" />
    <template v-else>
      <div class="op-field tp-search">
        <label for="tp-inv-search">{{ $t('technician.search.label') }}</label>
        <input id="tp-inv-search" v-model="query" type="search" :placeholder="$t('technician.inventory.searchPlaceholder')" autocomplete="off" />
      </div>
      <op-empty-state v-if="!groups.length" mascot="search" :title="$t('technician.search.noneTitle')" :message="$t('technician.search.noneMessage')" />
      <section v-for="g in groups" :key="g.kind">
        <h2 class="tp-section-title"><i :class="g.icon" aria-hidden="true"></i> {{ $t(g.title) }}</h2>
        <div class="tp-card tp-card--flush">
          <ul class="tp-list">
            <li v-for="i in g.rows" :key="i.id" class="item">
              <div class="what"><strong>{{ i.name }}</strong><small>{{ i.sku }}</small></div>
              <div class="qty">
                <span class="n">{{ i.quantity }} {{ i.unit }}</span>
                <small>{{ $t('technician.inventory.minimum') }}: {{ i.minQuantity }}</small>
                <span v-if="i.lowStock" class="flag"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i> {{ $t('technician.inventory.lowStock') }}</span>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.tp-card--flush { padding: 0; overflow: hidden; }
.item { display: flex; justify-content: space-between; align-items: center; gap: var(--op-space-3); padding: var(--op-space-3) var(--op-space-4); min-height: 64px; }
.what, .qty { display: flex; flex-direction: column; }
.qty { align-items: flex-end; white-space: nowrap; flex: 0 0 auto; }
small { color: var(--op-text-muted); font-size: var(--op-text-sm); }
.n { font-weight: 800; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.flag { margin-top: 2px; display: inline-flex; gap: 4px; align-items: center; font-size: var(--op-text-xs); font-weight: 700; color: var(--op-warn-text); background: var(--op-warn-soft); border: 1px solid var(--op-warn-border); border-radius: var(--op-radius-pill); padding: 0 8px; }
</style>

<script>
import service from '../services/technician-portal.service.js';
import { equipmentTypeKey } from '../../shared/badge-tokens.js';
import { formatDate } from '../../shared/format.js';
import { filterByQuery } from '../order-view.js';

/** @component TechnicianEquipmentPage - units that appear in the technician's work orders. */
export default {
  name: 'TechnicianEquipmentPage',
  data() { return { items: [], loading: true, failed: false, query: '' }; },
  computed: { shown() { return filterByQuery(this.items, this.query, ['name', 'model', 'manufacturer', 'serialNumber', 'locationName']); } },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.loading = true; this.failed = false;
      try { this.items = await service.getEquipment(); } catch { this.failed = true; } finally { this.loading = false; }
    },
    typeLabel(type) { const key = equipmentTypeKey(type); return this.$te(key) ? this.$t(key) : type; },
    last(date) { return date ? formatDate(date, this.$i18n.locale) : this.$t('technician.equipment.never'); }
  }
};
</script>

<template>
  <div>
    <div class="tp-page-head"><h1>{{ $t('technician.equipment.title') }}</h1><p>{{ $t('technician.equipment.subtitle') }}</p></div>
    <op-loading-state v-if="loading" :label="$t('technician.common.loading')" />
    <op-error-state v-else-if="failed" :title="$t('technician.common.errorTitle')" :message="$t('technician.common.errorMessage')" @retry="load" />
    <op-empty-state v-else-if="!items.length" mascot="sleep" :title="$t('technician.equipment.emptyTitle')" :message="$t('technician.equipment.emptyMessage')" />
    <template v-else>
      <div class="op-field tp-search">
        <label for="tp-eq-search">{{ $t('technician.search.label') }}</label>
        <input id="tp-eq-search" v-model="query" type="search" :placeholder="$t('technician.equipment.searchPlaceholder')" autocomplete="off" />
      </div>
      <op-empty-state v-if="!shown.length" mascot="search" :title="$t('technician.search.noneTitle')" :message="$t('technician.search.noneMessage')" />
      <div v-else class="tp-grid">
        <article v-for="e in shown" :key="e.id" class="tp-card unit">
          <div class="tp-row"><h3>{{ e.name }}</h3><op-status-badge kind="temperature" :value="e.temperatureStatus" /></div>
          <p class="sub">{{ typeLabel(e.type) }} · {{ e.manufacturer }} {{ e.model }}</p>
          <p class="temp">{{ e.currentTemperature }} °C</p>
          <dl class="tp-list">
            <div><dt>{{ $t('technician.equipment.setpoint') }}</dt><dd>{{ e.setTemperature }} °C</dd></div>
            <div><dt>{{ $t('technician.equipment.range') }}</dt><dd>{{ e.optimalTemperatureMin }} / {{ e.optimalTemperatureMax }} °C</dd></div>
            <div><dt>{{ $t('technician.equipment.serial') }}</dt><dd>{{ e.serialNumber }}</dd></div>
            <div><dt>{{ $t('technician.equipment.openOrders') }}</dt><dd>{{ e.openOrders }}</dd></div>
            <div><dt>{{ $t('technician.equipment.lastService') }}</dt><dd>{{ last(e.lastServiceDate) }}</dd></div>
          </dl>
          <p class="tp-meta"><span><i class="pi pi-map-marker" aria-hidden="true"></i>{{ e.locationName }} · {{ e.locationAddress }}</span></p>
        </article>
      </div>
    </template>
  </div>
</template>

<style scoped>
.unit { display: flex; flex-direction: column; gap: var(--op-space-2); }
.unit h3 { font-size: var(--op-text-lg); color: var(--op-text-strong); }
.sub { color: var(--op-text-muted); font-size: var(--op-text-sm); }
.temp { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-3xl); color: var(--op-brand-strong); line-height: 1.1; font-variant-numeric: tabular-nums; }
dl { border-top: 1px solid var(--op-border); }
dl div { display: flex; justify-content: space-between; gap: var(--op-space-3); font-size: var(--op-text-sm); padding: var(--op-space-2) 0; min-height: 40px; align-items: center; }
dt { color: var(--op-text-muted); }
dd { font-weight: 700; color: var(--op-text-strong); text-align: right; font-variant-numeric: tabular-nums; }
</style>

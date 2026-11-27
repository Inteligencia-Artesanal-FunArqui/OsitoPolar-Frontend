<script>
import FleetAttention from "../components/fleet-attention.component.vue";
import FleetKpis from "../components/fleet-kpis.component.vue";
import UnitTelemetry from "../components/unit-telemetry.component.vue";
import LocationGroups from "../components/location-groups.component.vue";
import RiskCard from "../components/risk-card.component.vue";
import AnomalyList from "../components/anomaly-list.component.vue";

import { AnalyticsService } from "../services/analytics.service.js";
import { EquipmentService } from "../../equipment/services/equipment.service.js";
import { ServiceRequestService } from "../../service/services/service-request.service.js";
import { attentionList, fleetCounts, unitState } from "../../equipment/fleet-status.js";
import { normalizeToken } from "../../shared/badge-tokens.js";

const OPEN_REQUEST = ['pending', 'accepted', 'in_progress'];

/**
 * @component dashboard
 * @description Fleet-first monitoring panel: who needs attention, fleet numbers, then the
 * charts of one chosen unit (default: the most critical) and the fleet grouped by location.
 */
export default {
  name: "dashboard",
  components: { FleetAttention, FleetKpis, UnitTelemetry, LocationGroups, RiskCard, AnomalyList },
  data() {
    return {
      allEquipment: [],
      // null = the request list failed, KPI shows a dash instead of a made-up zero
      openRequests: null,
      selectedEquipmentId: null,
      temperatureReadings: [],
      dailyAverages: [],
      // ML for the selected unit (each part null when it failed) and the fleet overview summary (null = unavailable)
      ml: { forecast: null, anomalies: null, risk: null },
      overview: null,
      loading: true,
      unitLoading: true, // the first unit load starts right after the fleet; until then the ML cards read 'loading', not 'error'
      now: Date.now(), // one clock for the anomaly timestamps, refreshed with every unit load
      hasError: false,
      analyticsService: new AnalyticsService(),
      equipmentService: new EquipmentService(),
      requestService: new ServiceRequestService(),
      loadToken: 0
    };
  },
  computed: {
    equipment() {
      return this.allEquipment.find((e) => String(e.id) === String(this.selectedEquipmentId)) || null;
    },
    counts() {
      return fleetCounts(this.allEquipment);
    },
    subtitle() {
      return this.allEquipment.length
        ? this.$t('dashboard.summary', { ok: this.counts.inRange, total: this.counts.total })
        : this.$t('dashboard.subtitle');
    },
    unitOptions() {
      return this.allEquipment.map((e) => ({
        id: e.id,
        label: `${e.name} - ${this.$t(`dashboard.state.${unitState(e)}`)}`
      }));
    }
  },
  methods: {
    async loadData() {
      this.loading = true;
      this.hasError = false;
      try {
        this.allEquipment = await this.equipmentService.getAllEquipments();
      } catch (error) {
        console.error('Error loading equipment:', error);
        this.loading = false;
        this.hasError = true;
        return;
      }
      this.loadRequests();
      this.loadOverview();
      if (!this.allEquipment.length) {
        this.loading = false;
        return;
      }
      if (!this.equipment) {
        // an out-of-service unit has no live data worth charting, so prefer the worst unit that is reporting
      const worst = attentionList(this.allEquipment);
      this.selectedEquipmentId = (worst.find((x) => x.issue.reason !== 'offline') ?? worst[0])?.eq.id ?? this.allEquipment[0].id;
      }
      this.loading = false;
      await this.loadUnitData(this.selectedEquipmentId);
    },

    async loadRequests() {
      try {
        const res = await this.requestService.getAll({ pageSize: 200 });
        this.openRequests = (res.data || []).filter((r) => OPEN_REQUEST.includes(normalizeToken(r.status))).length;
      } catch (error) {
        console.warn('Could not load service requests for the KPI:', error.message);
        this.openRequests = null;
      }
    },

    async loadOverview() {
      try {
        this.overview = (await this.analyticsService.getFleetOverview()).summary;
      } catch (error) {
        console.warn('Could not load the fleet overview:', error.message);
        this.overview = null;
      }
    },

    async loadUnitData(id) {
      const token = ++this.loadToken;
      this.unitLoading = true;
      let readings = [];
      let averages = [];
      try {
        const res = await this.analyticsService.getEquipmentReadings(id, 'temperature', 24, 50);
        readings = (res.data?.data || []).map((r) => ({
          id: r.id, equipmentId: r.equipmentId, temperature: r.value || r.temperature, timestamp: r.timestamp, status: r.status || 'normal'
        }));
      } catch (error) {
        console.warn('Could not load readings:', error.message);
      }
      try {
        const res = await this.analyticsService.getEquipmentSummaries(id, 'daily-averages', 7);
        averages = (res.data?.data || []).map((s) => ({
          id: s.id, equipmentId: s.equipmentId, date: s.date, averageTemperature: s.averageTemperature,
          minTemperature: s.minTemperature, maxTemperature: s.maxTemperature
        }));
      } catch (error) {
        console.warn('Could not load daily averages:', error.message);
      }
      const ml = await this.analyticsService.loadUnitMl(id);
      if (token !== this.loadToken) return; // a newer selection won the race
      this.ml = ml;
      this.now = Date.now();
      this.temperatureReadings = readings;
      this.dailyAverages = averages;
      this.unitLoading = false;
    },

    onSelectUnit(event) {
      this.selectedEquipmentId = event.target.value;
      this.loadUnitData(this.selectedEquipmentId);
    }
  },
  created() {
    this.loadData();
  }
};
</script>

<template>
  <div class="dashboard">
    <op-page-header :title="$t('dashboard.title')" :subtitle="subtitle">
      <pv-button
          v-if="allEquipment.length"
          :label="$t('dashboard.allEquipment')"
          icon="pi pi-list"
          severity="secondary"
          outlined
          @click="$router.push({ name: 'equipment-list' })" />
    </op-page-header>

    <op-loading-state v-if="loading" :label="$t('dashboard.loading')" />
    <op-error-state v-else-if="hasError" :message="$t('dashboard.errorLoading')" @retry="loadData" />
    <op-empty-state
        v-else-if="allEquipment.length === 0"
        icon="pi pi-chart-line"
        :title="$t('dashboard.emptyTitle')"
        :message="$t('dashboard.emptyMessage')">
      <pv-button :label="$t('equipment.addButton')" icon="pi pi-plus" @click="$router.push('/equipment/new')" />
    </op-empty-state>

    <div v-else class="dashboard__body">
      <fleet-attention :equipment="allEquipment" />
      <fleet-kpis :equipment="allEquipment" :open-requests="openRequests" :overview="overview" />

      <section class="dashboard__detail" aria-labelledby="detail-title">
        <div class="dashboard__detail-head">
          <h2 id="detail-title" class="dashboard__h2">{{ $t('dashboard.detailTitle') }}</h2>
          <div class="dashboard__picker">
            <label for="unit-select">{{ $t('dashboard.pickUnit') }}</label>
            <select id="unit-select" class="dashboard__select" :value="selectedEquipmentId" @change="onSelectUnit">
              <option v-for="o in unitOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
          </div>
          <pv-button
              v-if="equipment"
              :label="$t('dashboard.fullAnalytics')"
              icon="pi pi-chart-line"
              severity="secondary"
              outlined
              @click="$router.push({ name: 'equipment-analytics', params: { id: equipment.id } })" />
        </div>
        <div v-if="equipment" class="dashboard__charts" :class="{ 'is-busy': unitLoading }" :aria-busy="unitLoading">
          <unit-telemetry :equipment="equipment" :readings="temperatureReadings" :daily-averages="dailyAverages" :ml="ml">
            <div class="dashboard__ml">
              <risk-card :risk="ml.risk" :loading="unitLoading" />
              <anomaly-list :anomalies="ml.anomalies" :loading="unitLoading" :now="now" />
            </div>
          </unit-telemetry>
        </div>
      </section>

      <section class="op-card dashboard__locations" aria-labelledby="loc-title">
        <h2 id="loc-title" class="dashboard__h2">{{ $t('dashboard.byLocation') }}</h2>
        <location-groups :equipment="allEquipment" :selected-id="selectedEquipmentId" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard__body { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--op-space-8); }
.dashboard__h2 { font-size: var(--op-text-xl); font-weight: 700; color: var(--op-text-strong); }
.dashboard__detail-head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--op-space-4); margin-bottom: var(--op-space-4); }
.dashboard__detail-head .dashboard__h2 { margin-right: auto; }
.dashboard__picker { display: grid; gap: var(--op-space-1); min-width: min(100%, 18rem); max-width: 100%; }
.dashboard__select { width: 100%; min-width: 0; text-overflow: ellipsis; }
.dashboard__picker label { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-strong); }
.dashboard__select {
  min-height: 44px; padding: 0 2.25rem 0 var(--op-space-3); border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md);
  background-color: var(--op-field); color: var(--op-text); font: inherit; font-weight: 600; appearance: none; cursor: pointer;
  background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2346606F' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e");
  background-position: right 0.6rem center; background-repeat: no-repeat; background-size: 1.4em;
}
.dashboard__charts { transition: opacity var(--op-dur-base) var(--op-ease-out); }
.dashboard__charts.is-busy { opacity: 0.55; }
.dashboard__ml { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-5); align-items: start; }
@media (max-width: 900px) { .dashboard__ml { grid-template-columns: minmax(0, 1fr); } }
.dashboard__locations { padding: var(--op-space-5); }
.dashboard__locations .dashboard__h2 { margin-bottom: var(--op-space-4); }
@media (min-width: 1100px) {
  .dashboard__locations :deep(.locs) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-5) var(--op-space-6); align-items: start; }
}
@media (prefers-reduced-motion: reduce) { .dashboard__charts { transition: none; } }
</style>

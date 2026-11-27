<script>
/**
 * @component equipment-analytics
 * @description Page component for displaying detailed equipment analytics
 * Similar to dashboard but focused on a specific equipment
 */
import UnitTelemetry from "../components/unit-telemetry.component.vue";
import LocationGroups from "../components/location-groups.component.vue";
import UnitAlert from "../../equipment/components/unit-alert.component.vue";
import RiskCard from "../components/risk-card.component.vue";
import AnomalyList from "../components/anomaly-list.component.vue";
import { formatTemp, formatTempRange } from "../../shared/format.js";
import { AnalyticsService} from "../services/analytics.service.js";
import { EquipmentService} from "../../equipment/services/equipment.service.js";
import httpInstance from "../../shared/http.instance.js";
import { Equipment } from "../../equipment/models/equipment.entity.js";
import { createLatest } from "../../shared/api-contract.js";

export default {
  name: 'equipment-analytics',
  components: { UnitTelemetry, LocationGroups, UnitAlert, RiskCard, AnomalyList },
  data() {
    return {
      // Equipment details
      equipment: null,

      // Analytics data
      readings: [],
      energyReadings: [],
      dailyAverages: [],
      summariesAvailable: true,

      // ML (forecast / anomalies / risk); each part is null when it failed to load
      ml: { forecast: null, anomalies: null, risk: null },
      mlLoading: true,
      now: Date.now(),

      // for the map
      allEquipment: [],

      // State
      loading: true,
      hasError: false,
      errorMessage: '',

      // Services
      analyticsService: null,
      equipmentService: null
    };
  },
  computed: {
    /**
     * Gets the equipment ID from the route params
     * @returns {string} Equipment ID
     */
    equipmentId() {
      return this.$route.params.id;
    },

    /**
     * Gets the optimal temperature range
     * @returns {Object} Min and max optimal temperatures
     */
    optimalRange() {
      return this.equipment ? {
        min: this.equipment.optimalTemperatureMin,
        max: this.equipment.optimalTemperatureMax
      } : { min: 0, max: 40 };
    }
  },
  methods: {
    formatTemp,
    formatTempRange,
    /**
     * Loads all required data for the analytics view
     */
    /**
     * Loads all required data for the analytics view
     */
    /**
     * Loads all required data for the analytics view
     * IMPROVED: Each section loads independently, failures don't break the whole page
     */
    async loadAll() {
      this.ml = { forecast: null, anomalies: null, risk: null };
      this.mlLoading = true;

      this.loading = true;
      this.hasError = false;

      // Initialize arrays to avoid undefined errors
      this.readings = [];
      this.dailyAverages = [];
      this.allEquipment = [];

      try {
        // 1) Load all equipment for the map (independent)
        try {
          const allEquipmentResponse = await httpInstance.get('/equipments', { params: { page: 1, pageSize: 200 } });
          this.allEquipment = allEquipmentResponse.data.map(item => new Equipment(item));
        } catch (error) {
          console.warn('⚠️ Could not load equipment list for map:', error.message);
          this.allEquipment = [];
        }

        // 2) Load specific equipment details (critical)
        try {
          this.equipment = await this.equipmentService.getEquipmentById(this.equipmentId);
        } catch (error) {
          console.error(' Could not load equipment details:', error.message);
          this.hasError = true;
          this.errorMessage = this.$t('analytics.notFound', { id: this.equipmentId });
          this.loading = false;
          return; // Exit early if equipment doesn't exist
        }

        // 3) Load temperature readings (independent)
        try {
          const readingsResponse = await this.analyticsService.getEquipmentReadings(
              this.equipmentId,
              'temperature',
              24,
              100
          );

          if (readingsResponse.data?.data) {
            this.readings = readingsResponse.data.data.map(reading => ({
              id: reading.id,
              equipmentId: reading.equipmentId,
              temperature: reading.value || reading.temperature,
              timestamp: reading.timestamp,
              status: reading.status || 'normal'
            }));
          } else {
            this.readings = [];
          }
        } catch (error) {
          console.warn(' Could not load temperature readings:', error.message);
          this.readings = [];
        }

        // 4) Load energy readings (independent) - NUEVO
        try {
          const energyResponse = await this.analyticsService.getEquipmentReadings(
              this.equipmentId,
              'energy',
              24,
              100
          );

          if (energyResponse.data?.data) {
            this.energyReadings = energyResponse.data.data.map(reading => ({
              id: reading.id,
              equipmentId: reading.equipmentId,
              consumption: reading.value || reading.consumption,
              timestamp: reading.timestamp,
              status: reading.status || 'normal'
            }));
          } else {
            this.energyReadings = [];
          }
        } catch (error) {
          console.warn('Could not load energy readings:', error.message);
          this.energyReadings = [];
        }

        try {
          const summariesResponse = await this.analyticsService.getEquipmentSummaries(
              this.equipmentId,
              'daily-averages',
              7
          );

          if (summariesResponse.data?.data) {
            this.dailyAverages = summariesResponse.data.data.map(summary => ({
              id: summary.id,
              equipmentId: summary.equipmentId,
              date: summary.date,
              averageTemperature: summary.averageTemperature,
              minTemperature: summary.minTemperature,
              maxTemperature: summary.maxTemperature
            }));
            this.summariesAvailable = true;
          } else {
            this.dailyAverages = [];
            this.summariesAvailable = false;
          }
        } catch (error) {
          console.warn(' Daily summaries not available:', error.message);
          this.dailyAverages = [];
          this.summariesAvailable = false;

        }

        this.loading = false; // readings first; the ML parts arrive on their own with their loading states
        this.loadMl();

        // Show success message based on what we got
        const loadedFeatures = [];
        if (this.readings.length > 0) loadedFeatures.push('temperature');
        if (this.energyReadings?.length > 0) loadedFeatures.push('energy');
        if (this.dailyAverages.length > 0) loadedFeatures.push('summaries');


      } catch (error) {
        console.error(' Unexpected error loading analytics:', error);
        this.loading = false;
        this.hasError = true;
        this.errorMessage = this.$t('analytics.unexpectedError');
        // loadMl never ran, so drop the spinner and let the cards show their load-error state
        this.mlLoading = false;
      }
    },
    /** Not awaited by loadAll: a slow or failing ML service never holds the readings back. */
    async loadMl() {
      const request = this.latestMl.next();
      this.mlLoading = true;
      const ml = await this.analyticsService.loadUnitMl(this.equipmentId); // never rejects: each part is null on failure
      if (!request.isCurrent()) return;
      this.ml = ml;
      this.now = Date.now();
      this.mlLoading = false;
    }
  },
  created() {
    this.latestMl = createLatest();
    this.analyticsService = new AnalyticsService();
    this.equipmentService = new EquipmentService();
    this.loadAll();
  }
};
</script>

<template>
  <div class="analytics-page">
    <op-page-header
        :title="$t('analytics.title', { name: equipment ? equipment.name : $t('equipment.equipment') })"
        :subtitle="$t('analytics.subtitle')"
        :back-to="{ name: 'equipment-detail', params: { id: equipmentId } }"
        :back-label="$t('analytics.back')" />

    <op-loading-state v-if="loading" :label="$t('analytics.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadAll" />

    <div v-else class="analytics-content">
      <unit-alert :equipment="equipment" />

      <div class="summary-section" role="list">
        <article class="summary-card op-clay summary-card--lead" role="listitem">
          <p class="summary-label">{{ $t('analytics.currentTemperature') }}</p>
          <p class="summary-value">{{ formatTemp(equipment.currentTemperature, $i18n.locale) }}<small>°C</small></p>
          <op-status-badge kind="temperature" :value="equipment.getTemperatureStatus()" />
        </article>

        <article class="summary-card op-clay" role="listitem">
          <p class="summary-label">{{ $t('analytics.setTemperature') }}</p>
          <p class="summary-value summary-value--sm">{{ formatTemp(equipment.setTemperature, $i18n.locale) }}<small>°C</small></p>
          <p class="summary-info">{{ $t('equipment.control.optimalRange') }}: {{ formatTempRange(optimalRange.min, optimalRange.max, $i18n.locale, $t('dashboard.attention.to')) }}</p>
        </article>

        <article class="summary-card op-clay" role="listitem">
          <p class="summary-label">{{ $t('analytics.powerStatus') }}</p>
          <p class="summary-value summary-value--sm power-status" :class="{ on: equipment.isPoweredOn }">
            <i class="pi pi-power-off" aria-hidden="true"></i>{{ equipment.isPoweredOn ? $t('equipment.control.on') : $t('equipment.control.off') }}
          </p>
          <p class="summary-info">{{ equipment.energyConsumption.current }} {{ equipment.energyConsumption.unit }}</p>
        </article>
      </div>

      <unit-telemetry :equipment="equipment" :readings="readings" :daily-averages="dailyAverages" :ml="mlLoading ? null : ml">
        <div class="analytics-ml">
          <risk-card :risk="ml.risk" :loading="mlLoading" />
          <anomaly-list :anomalies="ml.anomalies" :loading="mlLoading" :now="now" />
        </div>
      </unit-telemetry>

      <section class="op-card analytics-locations">
        <h2 class="card-title">{{ $t('analytics.location') }}</h2>
        <location-groups :equipment="allEquipment" :selected-id="equipmentId" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.analytics-content { display: grid; gap: var(--op-space-6); }

.summary-section { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: var(--op-space-4); }
.summary-card { padding: var(--op-space-4) var(--op-space-5); display: grid; gap: var(--op-space-2); align-content: start; min-width: 0; }
.summary-label { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); }
.summary-value { font-size: var(--op-text-3xl); font-weight: 800; line-height: 1; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.summary-value small { font-size: var(--op-text-lg); font-weight: 700; margin-left: 2px; }
.summary-value--sm { font-size: var(--op-text-2xl); }
.summary-card--lead .summary-value { font-size: var(--op-text-4xl); }
.summary-card--lead .op-badge { justify-self: start; }
.power-status { display: flex; align-items: center; gap: var(--op-space-2); color: var(--op-text-muted); }
.power-status.on { color: var(--op-success-text); }
.summary-info { font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }

.analytics-ml { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-5); align-items: start; }
.card-title { font-size: var(--op-text-xl); color: var(--op-text-strong); margin-bottom: var(--op-space-4); }

@media (max-width: 900px) { .analytics-ml { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 900px) { .summary-section { grid-template-columns: 1fr 1fr; } .summary-card--lead { grid-column: 1 / -1; } }
@media (max-width: 480px) { .summary-section { grid-template-columns: 1fr; } .summary-card--lead .summary-value { font-size: var(--op-text-3xl); } }
</style>

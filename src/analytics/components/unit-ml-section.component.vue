<script>
import ForecastChart from './forecast-chart.component.vue';
import RiskCard from './risk-card.component.vue';
import AnomalyList from './anomaly-list.component.vue';
import { AnalyticsService } from '../services/analytics.service.js';

/**
 * @component unit-ml-section
 * @description Container for the equipment detail page: loads the 24 h series plus forecast / anomalies / risk
 * of one unit and renders the forecast chart, the risk card and the anomaly list. Each part degrades on its own.
 */
export default {
  name: 'UnitMlSection',
  components: { ForecastChart, RiskCard, AnomalyList },
  props: { equipment: { type: Object, required: true } },
  data() {
    return { readings: [], forecast: null, anomalies: null, risk: null, loading: true, now: Date.now(), service: new AnalyticsService(), token: 0 };
  },
  watch: { 'equipment.id': 'load' },
  created() { this.load(); },
  methods: {
    async load() {
      const token = ++this.token;
      this.loading = true;
      const [readings, ml] = await Promise.all([
        this.service.getEquipmentReadings(this.equipment.id, 'temperature', 24, 100).then((r) => (r.data?.data || []).map((x) => ({ timestamp: x.timestamp, temperature: x.value ?? x.temperature }))).catch(() => []),
        this.service.loadUnitMl(this.equipment.id)
      ]);
      if (token !== this.token) return;
      this.readings = readings;
      this.forecast = ml.forecast; this.anomalies = ml.anomalies; this.risk = ml.risk;
      this.now = Date.now();
      this.loading = false;
    }
  }
};
</script>

<template>
  <div class="mlsec">
    <section class="op-card mlsec__chart" aria-labelledby="mlsec-chart-title" :aria-busy="loading">
      <h3 id="mlsec-chart-title" class="mlsec__title">{{ $t('ml.chart.title') }}</h3>
      <op-loading-state v-if="loading" :label="$t('ml.chart.loading')" />
      <forecast-chart v-else :readings="readings" :forecast="forecast" :anomalies="anomalies || []" :now="now"
          :min="equipment.optimalTemperatureMin" :max="equipment.optimalTemperatureMax" />
    </section>
    <risk-card :risk="risk" :loading="loading" />
    <anomaly-list v-if="!loading" :anomalies="anomalies" :now="now" />
  </div>
</template>

<style scoped>
.mlsec { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-5); align-items: start; }
.mlsec__chart { grid-column: 1 / -1; padding: var(--op-space-5); min-width: 0; }
.mlsec__title { font-size: var(--op-text-lg); font-weight: 700; color: var(--op-text-strong); margin-bottom: var(--op-space-4); }
@media (max-width: 900px) { .mlsec { grid-template-columns: minmax(0, 1fr); } }
</style>

<script>
import TemperatureGauge from "./temperature-gauge.component.vue";
import TemperatureChart from "./temperature-chart.component.vue";
import TemperatureHistory from "./temperature-history.component.vue";
import ForecastChart from "./forecast-chart.component.vue";

/**
 * @component unit-telemetry
 * @description The three charts for one unit (gauge, last 24 h line, 7-day bars), all fed
 * with the unit's own optimal range so thresholds look the same on dashboard and analytics.
 */
export default {
  name: "unit-telemetry",
  components: { TemperatureGauge, TemperatureChart, TemperatureHistory, ForecastChart },
  props: {
    equipment: { type: Object, required: true },
    readings: { type: Array, default: () => [] },
    dailyAverages: { type: Array, default: () => [] },
    summariesAvailable: { type: Boolean, default: true },
    // { forecast, anomalies } from the ML endpoints: when given, the line chart also shows the forecast band and anomaly markers
    ml: { type: Object, default: null }
  }
};
</script>

<template>
  <div class="telemetry">
    <section class="op-card telemetry__gauge" :aria-label="$t('dashboard.currentTemperature')">
      <h3 class="telemetry__title">{{ $t('dashboard.currentTemperature') }}</h3>
      <temperature-gauge
          :value="equipment.currentTemperature"
          :optimal-min="equipment.optimalTemperatureMin"
          :optimal-max="equipment.optimalTemperatureMax"
          :target="equipment.setTemperature" />
    </section>

    <section class="op-card telemetry__line">
      <h3 class="telemetry__title">{{ $t('dashboard.temperatureOverTime') }}</h3>
      <forecast-chart
          v-if="ml && readings.length"
          :readings="readings"
          :forecast="ml.forecast"
          :anomalies="ml.anomalies || []"
          :min="equipment.optimalTemperatureMin"
          :max="equipment.optimalTemperatureMax" />
      <temperature-chart
          v-else-if="readings.length"
          :readings="readings"
          :min="equipment.optimalTemperatureMin"
          :max="equipment.optimalTemperatureMax" />
      <p v-else class="telemetry__empty">{{ $t('dashboard.noReadings') }}</p>
    </section>

    <section class="op-card telemetry__bars">
      <h3 class="telemetry__title">{{ $t('dashboard.temperatureHistory') }}</h3>
      <temperature-history
          v-if="dailyAverages.length"
          :daily-averages="dailyAverages"
          :min="equipment.optimalTemperatureMin"
          :max="equipment.optimalTemperatureMax" />
      <p v-else class="telemetry__empty">{{ $t('dashboard.noHistory') }}</p>
    </section>

    <div v-if="$slots.default" class="telemetry__extra"><slot /></div>
  </div>
</template>

<style scoped>
.telemetry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: var(--op-space-5);
  align-items: stretch;
}
.telemetry__bars { grid-column: 1 / -1; }
.telemetry__extra { grid-column: 1 / -1; }
.telemetry__title { font-size: var(--op-text-lg); font-weight: 700; color: var(--op-text-strong); margin-bottom: var(--op-space-4); }
.telemetry__empty { color: var(--op-text-muted); padding: var(--op-space-6) 0; }
@media (max-width: 900px) {
  .telemetry { grid-template-columns: minmax(0, 1fr); }
}
</style>

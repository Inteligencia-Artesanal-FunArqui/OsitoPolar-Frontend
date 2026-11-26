<script>
import { chartColors } from '../../shared/theme/palette.js';
import { formatTemp } from '../../shared/format.js';
import { bandPlugin, baseOptions } from '../chart-band.js';
import { TemperatureFormattingService } from "../services/temperature-formatting.service.js";

/**
 * @component temperature-chart
 * @description Temperature over time (line). With min/max it shades the in-range band and marks
 * out-of-range readings with a square point, so the excursion shows without relying on colour.
 */
export default {
  name: "temperature-chart",
  props: {
    readings: { type: Array, required: true },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    height: { type: String, default: '240px' }
  },
  methods: { formatTemp },
  computed: {
    sorted() {
      return [...this.readings].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    },
    hasBand() {
      return this.min != null && this.max != null;
    },
    outCount() {
      return this.hasBand ? this.sorted.filter((r) => r.temperature < this.min || r.temperature > this.max).length : 0;
    },
    summary() {
      if (!this.sorted.length) return this.$t('dashboard.noReadings');
      const temps = this.sorted.map((r) => r.temperature);
      return this.$t('dashboard.chartSummary', {
        count: temps.length,
        min: formatTemp(Math.min(...temps), this.$i18n.locale),
        max: formatTemp(Math.max(...temps), this.$i18n.locale),
        out: this.outCount
      });
    },
    chartData() {
      const c = chartColors();
      const out = (r) => this.hasBand && (r.temperature < this.min || r.temperature > this.max);
      return {
        labels: this.sorted.map((r) => TemperatureFormattingService.formatTime(r.timestamp)),
        datasets: [{
          label: this.$t('dashboard.temperature'),
          data: this.sorted.map((r) => r.temperature),
          borderColor: c.primary,
          backgroundColor: c.primaryFill,
          tension: 0.3,
          borderWidth: 2,
          pointRadius: this.sorted.map((r) => (out(r) ? 5 : 2)),
          pointStyle: this.sorted.map((r) => (out(r) ? 'rectRot' : 'circle')),
          pointBackgroundColor: this.sorted.map((r) => (out(r) ? c.danger : c.primary)),
          pointBorderColor: this.sorted.map((r) => (out(r) ? c.danger : c.primary))
        }]
      };
    },
    chartOptions() {
      const base = baseOptions({ yTitle: '°C', yMin: this.hasBand ? this.min - 1 : undefined, yMax: this.hasBand ? this.max + 1 : undefined });
      return {
        ...base,
        plugins: {
          legend: { display: false },
          opBand: this.hasBand ? { min: this.min, max: this.max } : {},
          tooltip: { callbacks: { label: (ctx) => `${formatTemp(ctx.parsed.y, this.$i18n.locale)} °C` } }
        }
      };
    },
    plugins() {
      return [bandPlugin];
    }
  }
}
</script>

<template>
  <figure class="tchart">
    <div class="tchart__canvas" :style="{ height }" role="img" :aria-label="summary">
      <pv-chart type="line" :data="chartData" :options="chartOptions" :plugins="plugins" />
    </div>
    <figcaption v-if="hasBand" class="tchart__legend">
      <span><i class="pi pi-minus" aria-hidden="true"></i>{{ $t('dashboard.legendRange', { min: formatTemp(min, $i18n.locale), max: formatTemp(max, $i18n.locale) }) }}</span>
      <span v-if="outCount"><i class="pi pi-stop" aria-hidden="true"></i>{{ $t('dashboard.legendOut', { n: outCount }) }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.tchart { margin: 0; display: flex; flex-direction: column; gap: var(--op-space-2); min-width: 0; }
.tchart__canvas { width: 100%; position: relative; }
.tchart__canvas :deep(> div) { height: 100%; width: 100%; }
.tchart__legend { display: flex; flex-wrap: wrap; gap: var(--op-space-4); font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.tchart__legend span { display: inline-flex; align-items: center; gap: var(--op-space-2); }
.tchart__legend i { font-size: 0.75rem; color: var(--op-success); }
.tchart__legend span:nth-child(2) i { color: var(--op-danger); }
</style>

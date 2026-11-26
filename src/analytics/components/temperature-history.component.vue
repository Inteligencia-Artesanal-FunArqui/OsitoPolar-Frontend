<script>
import { chartColors } from '../../shared/theme/palette.js';
import { formatTemp } from '../../shared/format.js';
import { bandPlugin, baseOptions } from '../chart-band.js';
import { TemperatureFormattingService } from "../services/temperature-formatting.service.js";

/**
 * @component temperature-history
 * @description Daily average temperature (bars). With min/max, bars inside the range are teal and the
 * ones outside are red, and the legend names both so colour is never the only cue.
 */
export default {
  name: "temperature-history",
  props: {
    dailyAverages: { type: Array, required: true },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    height: { type: String, default: '240px' }
  },
  methods: { formatTemp },
  computed: {
    sorted() {
      return [...this.dailyAverages].sort((a, b) => new Date(a.date) - new Date(b.date));
    },
    hasBand() {
      return this.min != null && this.max != null;
    },
    isOut() {
      return (avg) => this.hasBand && (avg.averageTemperature < this.min || avg.averageTemperature > this.max);
    },
    outCount() {
      return this.sorted.filter((a) => this.isOut(a)).length;
    },
    summary() {
      if (!this.sorted.length) return this.$t('dashboard.noHistory');
      return this.$t('dashboard.historySummary', { count: this.sorted.length, out: this.outCount });
    },
    chartData() {
      const c = chartColors();
      return {
        labels: this.sorted.map((a) => TemperatureFormattingService.getDayName(a.date, this.$i18n.locale)),
        datasets: [{
          label: this.$t('dashboard.averageTemperature'),
          data: this.sorted.map((a) => a.averageTemperature),
          backgroundColor: this.sorted.map((a) => (this.isOut(a) ? c.danger : (this.hasBand ? c.secondary : c.primary))),
          borderRadius: 6,
          maxBarThickness: 36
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
  <figure class="hchart">
    <div class="hchart__canvas" :style="{ height }" role="img" :aria-label="summary">
      <pv-chart type="bar" :data="chartData" :options="chartOptions" :plugins="plugins" />
    </div>
    <figcaption v-if="hasBand" class="hchart__legend">
      <span class="in"><i class="pi pi-check-circle" aria-hidden="true"></i>{{ $t('dashboard.legendBarIn') }}</span>
      <span class="out"><i class="pi pi-times-circle" aria-hidden="true"></i>{{ $t('dashboard.legendBarOut', { n: outCount }) }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.hchart { margin: 0; display: flex; flex-direction: column; gap: var(--op-space-2); min-width: 0; }
.hchart__canvas { width: 100%; position: relative; }
.hchart__canvas :deep(> div) { height: 100%; width: 100%; }
.hchart__legend { display: flex; flex-wrap: wrap; gap: var(--op-space-4); font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.hchart__legend span { display: inline-flex; align-items: center; gap: var(--op-space-2); }
.hchart__legend .in i { color: var(--op-series-2); }
.hchart__legend .out i { color: var(--op-danger); }
</style>

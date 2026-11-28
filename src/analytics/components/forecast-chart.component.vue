<script>
import { chartColors, cssVar } from '../../shared/theme/palette.js';
import { formatTemp } from '../../shared/format.js';
import { bandPlugin, baseOptions } from '../chart-band.js';
import { forecastSeries, anomalyMarker, mlReasonKey } from '../services/ml.mapper.js';
import AnomalyGlyph from './anomaly-glyph.component.vue';

const KINDS = ['spike', 'change_point', 'drift', 'door_open'];

/** Chart.js plugin: dashed vertical "now" line with a label, drawn behind the datasets. */
const nowPlugin = {
  id: 'opNow',
  beforeDatasetsDraw(chart, _args, opts) {
    if (opts?.x == null) return;
    const { ctx, chartArea, scales } = chart;
    const px = scales.x?.getPixelForValue(opts.x);
    if (!chartArea || px < chartArea.left || px > chartArea.right) return;
    ctx.save();
    ctx.strokeStyle = cssVar('--op-text-muted');
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(px, chartArea.top); ctx.lineTo(px, chartArea.bottom); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = cssVar('--op-text-muted');
    ctx.font = `600 11px ${cssVar('--op-font-ui') || 'sans-serif'}`;
    ctx.textAlign = px > chartArea.right - 40 ? 'right' : 'left';
    ctx.fillText(opts.label, px + (ctx.textAlign === 'left' ? 5 : -5), chartArea.top + 11);
    ctx.restore();
  }
};

/**
 * @component forecast-chart
 * @description Last readings (solid) + ML forecast (dashed, after a "now" marker) with a shaded confidence band,
 * anomaly markers on the series (shape = kind, colour = severity) and the optimal range band.
 * forecast null = not loaded (history only); forecast.insufficientData = band hidden and the reason shown inline.
 */
export default {
  name: 'ForecastChart',
  components: { AnomalyGlyph },
  props: {
    readings: { type: Array, default: () => [] }, // { timestamp, temperature }
    forecast: { type: Object, default: null },
    anomalies: { type: Array, default: () => [] },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    confidence: { type: Number, default: 0.9 },
    height: { type: String, default: '300px' },
    now: { type: Number, default: () => Date.now() }
  },
  methods: { formatTemp, reasonText(r) { const k = mlReasonKey(r); return k ? this.$t(k) : this.$t(r ? 'ml.reason.generic' : 'ml.chart.insufficientFallback'); } },
  computed: {
    loc() { return this.$i18n.locale; },
    hasBand() { return this.min != null && this.max != null; },
    series() { return forecastSeries({ history: this.readings, forecast: this.forecast, anomalies: this.anomalies, now: this.now }); },
    insufficient() { return !!this.forecast && this.forecast.insufficientData; },
    kindsPresent() { return KINDS.filter((k) => this.series.anomalies.some((m) => m.anomaly.kind === k)); },
    hoursAhead() {
      const last = this.series.forecast[this.series.forecast.length - 1];
      return last ? Math.max(1, Math.round((last.x - this.now) / 3600000)) : 0;
    },
    summary() {
      const base = { count: this.series.history.length, anomalies: this.series.anomalies.length, hours: this.hoursAhead };
      return this.series.hasBand ? this.$t('ml.chart.summary', base) : this.$t('ml.chart.summaryNoForecast', base);
    },
    chartData() {
      const c = chartColors();
      const s = this.series;
      const sev = (m) => cssVar(anomalyMarker(m.anomaly.kind, m.anomaly.severity).token);
      const marks = s.anomalies;
      return {
        datasets: [
          { label: this.$t('ml.chart.history'), data: s.history, borderColor: c.primary, backgroundColor: c.primary, borderWidth: 2, tension: 0.3, pointRadius: 0, pointHoverRadius: 4, order: 3 },
          { label: '_lower', data: s.lower, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: false, order: 5 },
          { label: '_upper', data: s.upper, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: '-1', backgroundColor: c.primaryFill, order: 5 },
          { label: this.$t('ml.chart.forecast'), data: s.forecast, borderColor: c.primary, backgroundColor: c.primary, borderWidth: 2, borderDash: [7, 5], tension: 0.3, pointRadius: 0, pointHoverRadius: 4, order: 3 },
          {
            label: this.$t('ml.anomaly.title'), data: marks, showLine: false, order: 1,
            pointStyle: marks.map((m) => anomalyMarker(m.anomaly.kind, m.anomaly.severity).pointStyle),
            pointRadius: 8, pointHoverRadius: 10, borderWidth: 2,
            pointBackgroundColor: marks.map(sev), pointBorderColor: cssVar('--op-surface') || '#fff'
          }
        ]
      };
    },
    chartOptions() {
      const base = baseOptions({ yTitle: '°C', yMin: this.hasBand ? this.min - 1 : undefined, yMax: this.hasBand ? this.max + 1 : undefined });
      const s = this.series;
      const first = s.history[0]?.x ?? this.now - 86400000;
      const lastF = s.forecast.length ? s.forecast[s.forecast.length - 1].x : this.now;
      const day = (t) => new Date(t).toDateString();
      const fmtTime = (t, withDay) => {
        const d = new Date(t);
        const time = d.toLocaleTimeString(this.loc === 'en' ? 'en-US' : 'es-PE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        return withDay && day(t) !== day(this.now) ? `${d.toLocaleDateString(this.loc === 'en' ? 'en-US' : 'es-PE', { weekday: 'short' })} ${time}` : time;
      };
      const pct = Math.round(this.confidence * 100);
      return {
        ...base,
        parsing: false,
        interaction: { mode: 'nearest', intersect: false, axis: 'x' },
        scales: {
          ...base.scales,
          x: { type: 'linear', min: first, max: lastF, grid: { display: false }, ticks: { ...base.scales.x.ticks, maxTicksLimit: 7, callback: (v) => fmtTime(v, true) } }
        },
        plugins: {
          legend: { display: false },
          opBand: this.hasBand ? { min: this.min, max: this.max } : {},
          opNow: { x: this.now, label: this.$t('ml.chart.now') },
          tooltip: {
            filter: (item) => item.dataset.label !== '_lower' && item.dataset.label !== '_upper',
            callbacks: {
              title: (items) => (items.length ? fmtTime(items[0].parsed.x, true) : ''),
              label: (ctx) => {
                if (ctx.datasetIndex === 4) {
                  const a = ctx.raw.anomaly;
                  return this.$t('ml.anomaly.tooltip', { kind: this.$t(`ml.anomaly.kind.${KINDS.includes(a.kind) ? a.kind : 'other'}`), severity: this.$t(`ml.anomaly.severity.${a.severity}`), score: a.score.toFixed(2), time: fmtTime(a.ts, true) });
                }
                if (ctx.datasetIndex === 3) {
                  const i = ctx.dataIndex;
                  return this.$t('ml.chart.forecastTip', { value: formatTemp(ctx.parsed.y, this.loc), lower: formatTemp(this.series.lower[i].y, this.loc), upper: formatTemp(this.series.upper[i].y, this.loc) }) + ` · ${pct}%`;
                }
                return this.$t('ml.chart.valueTip', { value: formatTemp(ctx.parsed.y, this.loc) });
              }
            }
          }
        }
      };
    },
    plugins() { return [bandPlugin, nowPlugin]; }
  }
};
</script>

<template>
  <figure class="fchart">
    <op-inline-alert
        v-if="insufficient"
        severity="info"
        :title="$t('ml.chart.insufficientTitle')"
        :message="reasonText(forecast.reason)" />
    <div class="fchart__canvas" :style="{ height }" role="img" :aria-label="summary">
      <pv-chart type="line" :data="chartData" :options="chartOptions" :plugins="plugins" />
    </div>
    <figcaption class="fchart__legend" :aria-label="$t('ml.chart.legend')">
      <span class="lg"><i class="lg__line" aria-hidden="true"></i>{{ $t('ml.chart.history') }}</span>
      <template v-if="series.hasBand">
        <span class="lg"><i class="lg__line lg__line--dash" aria-hidden="true"></i>{{ $t('ml.chart.forecast') }}</span>
        <span class="lg"><i class="lg__band" aria-hidden="true"></i>{{ $t('ml.chart.band', { pct: Math.round(confidence * 100) }) }}</span>
      </template>
      <span v-if="hasBand" class="lg"><i class="lg__range" aria-hidden="true"></i>{{ $t('ml.chart.optimal', { min: formatTemp(min, loc), max: formatTemp(max, loc) }) }}</span>
      <span v-for="k in kindsPresent" :key="k" class="lg">
        <anomaly-glyph :kind="k" :severity="series.anomalies.find((m) => m.anomaly.kind === k).anomaly.severity" :size="14" />{{ $t(`ml.anomaly.kindShort.${k}`) }}
      </span>
    </figcaption>
  </figure>
</template>

<style scoped>
.fchart { margin: 0; display: flex; flex-direction: column; gap: var(--op-space-3); min-width: 0; }
.fchart__canvas { width: 100%; position: relative; }
.fchart__canvas :deep(> div) { height: 100%; width: 100%; }
.fchart__legend { display: flex; flex-wrap: wrap; gap: var(--op-space-2) var(--op-space-4); font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.lg { display: inline-flex; align-items: center; gap: var(--op-space-2); }
.lg__line { display: inline-block; width: 20px; border-top: 2px solid var(--op-series-1); }
.lg__line--dash { border-top-style: dashed; }
.lg__band { display: inline-block; width: 20px; height: 10px; border-radius: 3px; background: var(--op-series-1-fill); border: 1px solid var(--op-series-1); }
.lg__range { display: inline-block; width: 20px; height: 10px; border-radius: 3px; background: var(--op-success-soft); border: 1px dashed var(--op-success); }
</style>

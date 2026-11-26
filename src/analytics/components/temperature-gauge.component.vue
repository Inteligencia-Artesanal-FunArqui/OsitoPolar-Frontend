<script>
import { formatTemp } from '../../shared/format.js';
import { temperatureLevel } from '../../equipment/fleet-status.js';
import { animateNumber } from '../../shared/animate-number.js';

const CX = 110, CY = 104, R = 82;

/** point on the dial: pct 0 = far left, 1 = far right, over the top */
function pt(pct, r = R) {
  const a = Math.PI * (1 - pct);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}
function arc(from, to, r = R) {
  const [x1, y1] = pt(from, r);
  const [x2, y2] = pt(to, r);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * @component temperature-gauge
 * @description Half-dial: scale min / max at the ends, green band for the optimal range,
 * tick for the target (set) temperature, needle for the current value, number + state label below.
 */
export default {
  name: "temperature-gauge",
  props: {
    value: { type: Number, required: true },
    // null = derive the dial from the optimal band (freezers sit around -20, not 0..40)
    minValue: { type: Number, default: null },
    maxValue: { type: Number, default: null },
    optimalMin: { type: Number, default: 18 },
    optimalMax: { type: Number, default: 25 },
    target: { type: Number, default: null }
  },
  data() {
    return { shown: this.value, stop: null, CX, CY, R };
  },
  watch: {
    value(next) {
      this.stop?.();
      this.stop = animateNumber(this.shown, next, (v) => { this.shown = v; });
    }
  },
  beforeUnmount() {
    this.stop?.();
  },
  methods: { formatTemp },
  computed: {
    pad() {
      return Math.max(3, (this.optimalMax - this.optimalMin) * 0.6);
    },
    dialMin() {
      return this.minValue ?? Math.floor(Math.min(this.optimalMin - this.pad, this.value - 1, this.target ?? Infinity));
    },
    dialMax() {
      return this.maxValue ?? Math.ceil(Math.max(this.optimalMax + this.pad, this.value + 1, this.target ?? -Infinity));
    },
    span() {
      return this.dialMax - this.dialMin || 1;
    },
    pctOf() {
      return (v) => Math.min(1, Math.max(0, (v - this.dialMin) / this.span));
    },
    level() {
      return temperatureLevel(this.value, this.optimalMin, this.optimalMax);
    },
    levelColor() {
      return { normal: 'var(--op-success)', warning: 'var(--op-warn)', critical: 'var(--op-danger)' }[this.level];
    },
    needleDeg() {
      return -90 + this.pctOf(this.shown) * 180;
    },
    trackPath() { return arc(0, 1); },
    bandPath() { return arc(this.pctOf(this.optimalMin), this.pctOf(this.optimalMax)); },
    targetTick() {
      if (this.target == null) return null;
      const p = this.pctOf(this.target);
      const [x1, y1] = pt(p, R - 14);
      const [x2, y2] = pt(p, R + 9);
      return { x1, y1, x2, y2 };
    },
    labels() {
      const loc = this.$i18n.locale;
      const at = (v, dy = 0) => {
        const [x, y] = pt(this.pctOf(v), R + 17);
        return { x, y: y + dy, text: formatTemp(v, loc, 0) };
      };
      return [
        { ...at(this.dialMin, 3), anchor: 'middle', cls: 'end' },
        { ...at(this.dialMax, 3), anchor: 'middle', cls: 'end' },
        { ...at(this.optimalMin, -2), anchor: 'middle', cls: 'opt' },
        { ...at(this.optimalMax, -2), anchor: 'middle', cls: 'opt' }
      ];
    },
    ariaLabel() {
      return this.$t('dashboard.gaugeLabel', {
        value: formatTemp(this.value, this.$i18n.locale),
        min: formatTemp(this.optimalMin, this.$i18n.locale),
        max: formatTemp(this.optimalMax, this.$i18n.locale)
      });
    }
  }
}
</script>

<template>
  <div class="gauge">
    <svg class="gauge__dial" viewBox="0 0 220 124" role="img" :aria-label="ariaLabel">
      <path :d="trackPath" class="gauge__track" />
      <path :d="bandPath" class="gauge__band" />
      <line v-if="targetTick" :x1="targetTick.x1" :y1="targetTick.y1" :x2="targetTick.x2" :y2="targetTick.y2" class="gauge__target" />
      <g class="gauge__needle" :style="{ transform: `rotate(${needleDeg}deg)` }">
        <line :x1="CX" :y1="CY" :x2="CX" :y2="CY - R + 12" :stroke="levelColor" stroke-width="3.5" stroke-linecap="round" />
      </g>
      <circle :cx="CX" :cy="CY" r="6" class="gauge__hub" />
      <text v-for="l in labels" :key="l.cls + l.text + l.x" :x="l.x" :y="l.y" :text-anchor="l.anchor" :class="['gauge__label', `gauge__label--${l.cls}`]">{{ l.text }}</text>
    </svg>
    <p class="gauge__value" :style="{ color: levelColor }">{{ formatTemp(shown, $i18n.locale) }}<span>°C</span></p>
    <op-status-badge kind="temperature" :value="level" />
    <p class="gauge__meta">
      <span v-if="target != null">{{ $t('dashboard.target') }} {{ formatTemp(target, $i18n.locale) }} °C</span>
      <span>{{ $t('dashboard.optimalRange') }} {{ formatTemp(optimalMin, $i18n.locale) }} / {{ formatTemp(optimalMax, $i18n.locale) }} °C</span>
    </p>
  </div>
</template>

<style scoped>
.gauge { display: flex; flex-direction: column; align-items: center; gap: var(--op-space-2); }
.gauge__dial { width: 100%; max-width: 300px; height: auto; overflow: visible; }
.gauge__track { fill: none; stroke: var(--op-clay-tint); stroke-width: 16; stroke-linecap: butt; }
.gauge__band { fill: none; stroke: var(--op-success); stroke-width: 16; opacity: 0.85; }
.gauge__target { stroke: var(--op-text-strong); stroke-width: 2.5; stroke-dasharray: 3 2; }
.gauge__needle { transform-origin: 110px 104px; transition: transform var(--op-dur-slow) var(--op-ease-out); }
.gauge__hub { fill: var(--op-text-strong); }
.gauge__label { font-size: 10.5px; font-weight: 700; fill: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.gauge__label--opt { fill: var(--op-success-text); }
.gauge__value { font-size: var(--op-text-3xl); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; margin-top: var(--op-space-1); }
.gauge__value span { font-size: var(--op-text-lg); font-weight: 700; margin-left: 2px; }
.gauge__meta { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--op-space-1) var(--op-space-4); font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; text-align: center; }
@media (prefers-reduced-motion: reduce) { .gauge__needle { transition: none; } }
</style>

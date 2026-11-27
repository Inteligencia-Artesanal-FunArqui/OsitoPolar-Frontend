<script>
import { fleetCounts } from '../../equipment/fleet-status.js';
import { animateNumber } from '../../shared/animate-number.js';

// the count-up plays once per page load, not on every return to the dashboard
let played = false;

/**
 * @component fleet-kpis
 * @description Four fleet numbers, computed from the loaded equipment list and the service request list.
 * Tiles differ on purpose: the first one is the answer, the rest are supporting counts.
 */
export default {
  name: "fleet-kpis",
  props: {
    equipment: { type: Array, required: true },
    // null = requests failed to load, shown as an en dash instead of an invented zero
    openRequests: { type: Number, default: null },
    // overview summary { avgTimeInRangePct, unknownCount }; null = overview unavailable
    overview: { type: Object, default: null }
  },
  data() {
    const animate = !played;
    return { animate, t: animate ? 0 : 1, stop: null };
  },
  computed: {
    counts() {
      return fleetCounts(this.equipment);
    },
    attention() {
      return this.counts.critical + this.counts.offline;
    },
    tir() {
      return this.overview?.avgTimeInRangePct ?? null;
    },
    unknown() {
      return this.overview?.unknownCount ?? 0;
    }
  },
  mounted() {
    if (!this.animate) return;
    played = true;
    this.stop = animateNumber(0, 1, (v) => { this.t = v; }, 900);
  },
  beforeUnmount() {
    this.stop?.();
  },
  methods: {
    n(value) {
      return Math.round(value * this.t);
    }
  }
};
</script>

<template>
  <div class="kpis" role="list">
    <article class="kpi kpi--lead op-clay" role="listitem">
      <p class="kpi__label">{{ $t('dashboard.kpi.inRange') }}</p>
      <p class="kpi__big"><span class="kpi__num">{{ n(counts.inRange) }}</span><span class="kpi__of"> / {{ counts.total }}</span></p>
      <p class="kpi__hint"><i class="pi pi-check-circle" aria-hidden="true"></i>{{ $t('dashboard.kpi.inRangeHint', { n: counts.total }) }}</p>
    </article>

    <article class="kpi kpi--risk op-clay" :class="{ 'is-hot': attention > 0 }" role="listitem">
      <p class="kpi__label"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>{{ $t('dashboard.kpi.attention') }}</p>
      <p class="kpi__num kpi__num--md">{{ n(attention) }}</p>
      <p class="kpi__hint">{{ $t('dashboard.kpi.attentionHint', { critical: counts.critical, offline: counts.offline, warning: counts.warning }) }}</p>
    </article>

    <article class="kpi kpi--tir op-clay" role="listitem">
      <p class="kpi__label"><i class="pi pi-stopwatch" aria-hidden="true"></i>{{ $t('dashboard.kpi.timeInRange') }}</p>
      <p v-if="tir !== null" class="kpi__num kpi__num--md">{{ n(tir) }}<span class="kpi__unit">%</span></p>
      <p v-else class="kpi__num kpi__num--md"><span aria-hidden="true">&ndash;</span><span class="op-sr-only">{{ $t('dashboard.kpi.timeInRangeNone') }}</span></p>
      <p class="kpi__hint">
        <template v-if="tir !== null">{{ $t('dashboard.kpi.timeInRangeHint') }}</template>
        <template v-else>{{ $t('dashboard.kpi.timeInRangeNone') }}</template>
      </p>
      <p v-if="unknown > 0" class="kpi__nodata"><span class="op-badge-neutral"><i class="pi pi-minus-circle" aria-hidden="true"></i>{{ $t('badge.temperature.unknown') }}</span>{{ $t('dashboard.kpi.unknownUnits', { n: unknown }, unknown) }}</p>
    </article>

    <router-link class="kpi kpi--row op-clay" :to="{ name: 'equipment-list' }" role="listitem">
      <i class="pi pi-wrench kpi__icon" aria-hidden="true"></i>
      <span class="kpi__num kpi__num--sm">{{ n(counts.maintenance) }}</span>
      <span class="kpi__label">{{ $t('dashboard.kpi.maintenance') }}</span>
    </router-link>

    <router-link class="kpi kpi--row op-clay" :to="{ name: 'service-requests' }" role="listitem">
      <i class="pi pi-inbox kpi__icon" aria-hidden="true"></i>
      <span class="kpi__num kpi__num--sm">
        <template v-if="openRequests === null"><span aria-hidden="true">&ndash;</span><span class="op-sr-only">{{ $t('common.notAvailable') }}</span></template>
        <template v-else>{{ n(openRequests) }}</template>
      </span>
      <span class="kpi__label">{{ $t('dashboard.kpi.openRequests') }}</span>
    </router-link>
  </div>
</template>

<style scoped>
.kpis { display: grid; grid-template-columns: 1.4fr 1fr 1.1fr 1fr 1fr; gap: var(--op-space-4); align-items: stretch; }
.kpi { padding: var(--op-space-4) var(--op-space-5); color: var(--op-text); text-decoration: none; font-variant-numeric: tabular-nums; }
.kpi__label { font-weight: 700; color: var(--op-text-muted); font-size: var(--op-text-sm); display: flex; align-items: center; gap: var(--op-space-2); }
.kpi__num { font-family: var(--op-font-display); font-weight: 600; color: var(--op-text-strong); line-height: 1; }
.kpi__num--md { display: block; font-size: var(--op-text-3xl); margin: var(--op-space-2) 0; }
.kpi__num--sm { font-size: var(--op-text-2xl); }
.kpi__hint { font-size: var(--op-text-sm); color: var(--op-text-muted); display: flex; gap: var(--op-space-2); align-items: center; flex-wrap: wrap; }

.kpi__unit { font-size: var(--op-text-xl); font-weight: 700; color: var(--op-text-muted); margin-left: 2px; }
.kpi__nodata { display: flex; flex-wrap: wrap; align-items: center; gap: var(--op-space-2); font-size: var(--op-text-sm); color: var(--op-text-muted); margin-top: var(--op-space-2); }
.op-badge-neutral { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.2rem 0.65rem; border-radius: var(--op-radius-pill); font-size: 0.78rem; font-weight: 600; background: var(--op-surface-muted); color: var(--op-text-muted); border: 1px solid var(--op-border); }
.kpi--lead .kpi__big { margin: var(--op-space-2) 0; line-height: 1; }
.kpi--lead .kpi__num { font-size: var(--op-text-4xl); color: var(--op-brand-strong); }
.kpi--lead .kpi__of { font-size: var(--op-text-xl); font-weight: 700; color: var(--op-text-muted); }
.kpi--lead .kpi__hint i { color: var(--op-success); }

.kpi--risk.is-hot { background: var(--op-danger-soft); border-color: var(--op-danger); }
.kpi--risk.is-hot .kpi__num, .kpi--risk.is-hot .kpi__label, .kpi--risk.is-hot .kpi__hint { color: var(--op-danger-text); }

.kpi--row { display: grid; grid-template-columns: auto auto 1fr; align-items: center; gap: var(--op-space-3); box-shadow: var(--op-clay-1); transition: transform var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out); }
@media (hover: hover) { .kpi--row:hover { transform: translateY(-2px); box-shadow: var(--op-clay-2); } }
.kpi--row:active { transform: translateY(1px); box-shadow: var(--op-clay-pressed); }
.kpi__icon { color: var(--op-brand); font-size: 1.25rem; }
.kpi--row .kpi__label { line-height: 1.25; }

@media (max-width: 1100px) { .kpis { grid-template-columns: 1fr 1fr; } .kpi--lead { grid-column: 1 / -1; } }
@media (max-width: 480px) { .kpis { grid-template-columns: 1fr; } .kpi--lead .kpi__num { font-size: var(--op-text-3xl); } }
@media (prefers-reduced-motion: reduce) { .kpi--row { transition: none; } .kpi--row:hover { transform: none; } }
</style>

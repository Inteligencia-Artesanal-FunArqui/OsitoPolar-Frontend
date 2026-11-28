<script>
import AnomalyGlyph from './anomaly-glyph.component.vue';
import { formatRelative, formatDateTime } from '../../shared/format.js';

const SEVERITY_BADGE = { critical: 'danger', warning: 'warn', info: 'info' };
const SEVERITY_ICON = { critical: 'pi pi-times-circle', warning: 'pi pi-exclamation-triangle', info: 'pi pi-info-circle' };
const KINDS = ['spike', 'change_point', 'drift', 'door_open'];

/**
 * @component anomaly-list
 * @description Detected anomalies, newest first: kind shape + label, severity chip, relative time.
 * `anomalies` null = could not be loaded; [] = a quiet week (Osito sleeps).
 */
export default {
  name: 'AnomalyList',
  components: { AnomalyGlyph },
  props: {
    anomalies: { type: Array, default: null },
    loading: { type: Boolean, default: false },
    days: { type: Number, default: 7 },
    limit: { type: Number, default: 8 },
    now: { type: Number, default: () => Date.now() }
  },
  computed: {
    shown() { return (this.anomalies || []).slice(0, this.limit); },
    extra() { return (this.anomalies || []).length - this.shown.length; }
  },
  methods: {
    kindKey(kind) { return KINDS.includes(kind) ? kind : 'other'; },
    badge(sev) { return SEVERITY_BADGE[sev] || 'info'; },
    icon(sev) { return SEVERITY_ICON[sev] || SEVERITY_ICON.info; },
    rel(ts) { return formatRelative(ts, this.$i18n.locale, new Date(this.now)); },
    full(ts) { return formatDateTime(new Date(ts), this.$i18n.locale); }
  }
};
</script>

<template>
  <section class="op-card anomalies" aria-labelledby="anomalies-title">
    <header class="anomalies__head">
      <h3 id="anomalies-title" class="anomalies__title">{{ $t('ml.anomaly.title') }}</h3>
      <p class="anomalies__sub">{{ $t('ml.anomaly.subtitle', { days }) }}</p>
    </header>

    <op-loading-state v-if="loading && anomalies === null" inline :label="$t('ml.anomaly.loading')" />
    <p v-else-if="anomalies === null" class="anomalies__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ $t('ml.anomaly.loadError') }}</p>
    <op-empty-state v-else-if="!anomalies.length" mascot="sleep" :title="$t('ml.anomaly.emptyTitle', { days })" :message="$t('ml.anomaly.emptyMessage')" />
    <template v-else>
      <ul class="anomalies__list">
        <li v-for="a in shown" :key="a.id" class="row">
          <anomaly-glyph :kind="a.kind" :severity="a.severity" :size="18" />
          <div class="row__main">
            <p class="row__kind">{{ $t(`ml.anomaly.kind.${kindKey(a.kind)}`) }}</p>
            <p class="row__meta">
              <time :datetime="new Date(a.ts).toISOString()" :title="full(a.ts)">{{ rel(a.ts) }}</time>
              <span aria-hidden="true">·</span>
              <span>{{ $t('ml.anomaly.score', { score: a.score.toFixed(2) }) }}</span>
              <template v-if="a.acknowledged"><span aria-hidden="true">·</span><span>{{ $t('ml.anomaly.acknowledged') }}</span></template>
            </p>
          </div>
          <span :class="['chip', `chip--${badge(a.severity)}`]"><i :class="icon(a.severity)" aria-hidden="true"></i>{{ $t(`ml.anomaly.severity.${a.severity}`) }}</span>
        </li>
      </ul>
      <p v-if="extra > 0" class="anomalies__more">+{{ extra }}</p>
    </template>
  </section>
</template>

<style scoped>
.anomalies { padding: var(--op-space-5); min-width: 0; }
.anomalies :deep(.op-state) { box-shadow: none; border: 0; background: transparent; }
.anomalies__head { margin-bottom: var(--op-space-3); }
.anomalies__title { font-size: var(--op-text-lg); font-weight: 700; color: var(--op-text-strong); }
.anomalies__sub { font-size: var(--op-text-sm); color: var(--op-text-muted); }
.anomalies__error { display: flex; gap: var(--op-space-2); align-items: center; color: var(--op-text-muted); padding: var(--op-space-4) 0; }
.anomalies__list { list-style: none; margin: 0; padding: 0; display: grid; }
.row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--op-space-3); align-items: center; padding: var(--op-space-3) 0; border-top: 1px solid var(--op-border); }
.row:first-child { border-top: 0; }
.row__kind { font-weight: 700; color: var(--op-text-strong); }
.row__meta { display: flex; flex-wrap: wrap; gap: var(--op-space-1) var(--op-space-2); font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.anomalies__more { font-size: var(--op-text-sm); color: var(--op-text-muted); padding-top: var(--op-space-2); }
.chip { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; padding: 0.2rem 0.65rem; border-radius: var(--op-radius-pill); font-size: 0.78rem; font-weight: 600; border: 1px solid transparent; }
.chip i { font-size: 0.8em; }
.chip--info { background: var(--op-info-soft); color: var(--op-info-text); border-color: var(--op-info-border); }
.chip--warn { background: var(--op-warn-soft); color: var(--op-warn-text); border-color: var(--op-warn-border); }
.chip--danger { background: var(--op-danger-soft); color: var(--op-danger-text); border-color: var(--op-danger-border); }
@media (max-width: 420px) { .row { grid-template-columns: auto minmax(0, 1fr); } .row .chip { grid-column: 2; justify-self: start; } }
</style>

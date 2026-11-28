<script>
import { formatDate } from '../../shared/format.js';
import { mlReasonKey } from '../services/ml.mapper.js';

const LEVEL = {
  low: { chip: 'success', icon: 'pi pi-check-circle', color: 'var(--op-success)' },
  moderate: { chip: 'info', icon: 'pi pi-info-circle', color: 'var(--op-info)' },
  high: { chip: 'warn', icon: 'pi pi-exclamation-triangle', color: 'var(--op-warn)' },
  critical: { chip: 'danger', icon: 'pi pi-times-circle', color: 'var(--op-danger)' }
};

/**
 * @component risk-card
 * @description Maintenance risk of one unit: meter (role=meter), level chip, recommended action, top 3 factors,
 * model badge with tooltip and an honest note that the labels are synthetic. `risk` null = failed to load.
 */
export default {
  name: 'RiskCard',
  props: {
    risk: { type: Object, default: null },
    loading: { type: Boolean, default: false }
  },
  computed: {
    ready() { return !!this.risk && !this.risk.insufficientData; },
    meta() { return LEVEL[this.risk?.level] || LEVEL.low; },
    reasonText() {
      const k = mlReasonKey(this.risk?.reason);
      return k ? this.$t(k) : this.$t(this.risk?.reason ? 'ml.reason.generic' : 'ml.risk.insufficientMessage');
    },
    pct() { return Math.round((this.risk?.riskScore ?? 0) * 100); },
    modelIsMl() { return this.risk?.model?.kind === 'ml'; },
    modelTip() {
      const m = this.risk?.model;
      if (!m) return '';
      if (!this.modelIsMl) return this.$t('ml.risk.modelTipRules', { version: m.version ?? '-' });
      return m.trainedAt
        ? this.$t('ml.risk.modelTip', { version: m.version ?? '-', date: formatDate(m.trainedAt, this.$i18n.locale) })
        : this.$t('ml.risk.modelTipNoDate', { version: m.version ?? '-' });
    }
  }
};
</script>

<template>
  <section class="op-clay risk" aria-labelledby="risk-title" :aria-busy="loading">
    <header class="risk__head">
      <h3 id="risk-title" class="risk__title">{{ $t('ml.risk.title') }}</h3>
      <span v-if="ready && risk.model" class="mbadge" :class="{ 'is-ml': modelIsMl }" tabindex="0" aria-describedby="risk-model-tip">
        <i :class="modelIsMl ? 'pi pi-sparkles' : 'pi pi-list-check'" aria-hidden="true"></i>{{ modelIsMl ? $t('ml.risk.modelMl') : $t('ml.risk.modelRules') }}
        <span id="risk-model-tip" role="tooltip" class="mbadge__tip">{{ modelTip }}</span>
      </span>
    </header>

    <op-loading-state v-if="loading && !risk" :label="$t('ml.risk.loading')" />
    <p v-else-if="risk === null" class="risk__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ $t('ml.risk.loadError') }}</p>

    <div v-else-if="!ready" class="risk__empty">
      <op-osito-mascot state="think" :size="88" />
      <div>
        <p class="risk__empty-title">{{ $t('ml.risk.insufficientTitle') }}</p>
        <p class="risk__empty-text">{{ reasonText }}</p>
      </div>
    </div>

    <template v-else>
      <div class="risk__gauge">
        <div class="meter" role="meter" :aria-label="$t('ml.risk.meter')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="pct" :aria-valuetext="`${pct}%, ${$t(`ml.risk.level.${risk.level}`)}`">
          <div class="meter__fill" :style="{ transform: `scaleX(${pct / 100})`, background: meta.color }"></div>
          <span class="meter__t meter__t--1" aria-hidden="true"></span><span class="meter__t meter__t--2" aria-hidden="true"></span><span class="meter__t meter__t--3" aria-hidden="true"></span>
        </div>
        <p class="risk__score"><span class="risk__num">{{ pct }}</span><span class="risk__pct">%</span>
          <span :class="['chip', `chip--${meta.chip}`]"><i :class="meta.icon" aria-hidden="true"></i>{{ $t(`ml.risk.level.${risk.level}`) }}</span>
        </p>
      </div>

      <p v-if="risk.recommendedAction" class="risk__action">{{ risk.recommendedAction }}</p>
      <p v-if="risk.predictedWindowDays !== null" class="risk__window"><i class="pi pi-calendar" aria-hidden="true"></i>{{ $t('ml.risk.window', { n: risk.predictedWindowDays }) }}</p>

      <div v-if="risk.topFactors.length" class="risk__factors">
        <h4 class="risk__sub">{{ $t('ml.risk.factors') }}</h4>
        <ul>
          <li v-for="f in risk.topFactors" :key="f.name + f.description">{{ f.description || f.name }}</li>
        </ul>
      </div>
    </template>

    <p class="risk__note"><i class="pi pi-info-circle" aria-hidden="true"></i>{{ $t('ml.risk.synthetic') }}</p>
  </section>
</template>

<style scoped>
.risk { padding: var(--op-space-5); display: grid; gap: var(--op-space-4); align-content: start; min-width: 0; }
.risk__head { display: flex; flex-wrap: wrap; gap: var(--op-space-2) var(--op-space-3); align-items: center; justify-content: space-between; }
.risk__title { font-size: var(--op-text-lg); font-weight: 700; color: var(--op-text-strong); }
.risk__error { display: flex; gap: var(--op-space-2); align-items: center; color: var(--op-text-muted); }
.meter { position: relative; height: 14px; border-radius: var(--op-radius-pill); background: var(--op-surface-muted); border: 1px solid var(--op-border-strong); box-shadow: var(--op-clay-pressed); overflow: hidden; }
.meter__fill { height: 100%; width: 100%; transform-origin: left center; transition: transform 500ms var(--op-ease-out); }
.meter__t { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--op-surface); opacity: 0.9; }
.meter__t--1 { left: 25%; } .meter__t--2 { left: 50%; } .meter__t--3 { left: 75%; }
.risk__score { display: flex; align-items: baseline; gap: var(--op-space-1); margin-top: var(--op-space-3); flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.risk__num { font-family: var(--op-font-display); font-size: var(--op-text-4xl); font-weight: 600; line-height: 1; color: var(--op-text-strong); }
.risk__pct { font-size: var(--op-text-xl); font-weight: 700; color: var(--op-text-muted); margin-right: var(--op-space-2); }
.risk__action { font-size: var(--op-text-lg); font-weight: 700; color: var(--op-text-strong); line-height: 1.3; }
.risk__window { display: flex; gap: var(--op-space-2); align-items: center; font-size: var(--op-text-sm); color: var(--op-text-muted); }
.risk__sub { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); margin-bottom: var(--op-space-1); }
.risk__factors ul { margin: 0; padding-left: 1.1rem; display: grid; gap: var(--op-space-1); color: var(--op-text); font-size: var(--op-text-sm); }
.risk__empty { display: flex; gap: var(--op-space-4); align-items: center; }
.risk__empty-title { font-weight: 700; color: var(--op-text-strong); }
.risk__empty-text { font-size: var(--op-text-sm); color: var(--op-text-muted); }
.risk__note { display: flex; gap: var(--op-space-2); align-items: flex-start; font-size: var(--op-text-sm); color: var(--op-text-muted); border-top: 1px solid var(--op-border); padding-top: var(--op-space-3); }
.risk__note i { margin-top: 0.15rem; }

.chip { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; padding: 0.2rem 0.7rem; border-radius: var(--op-radius-pill); font-size: 0.85rem; font-weight: 700; border: 1px solid transparent; font-family: var(--op-font-ui); }
.chip--success { background: var(--op-success-soft); color: var(--op-success-text); border-color: var(--op-success-border); }
.chip--info { background: var(--op-info-soft); color: var(--op-info-text); border-color: var(--op-info-border); }
.chip--warn { background: var(--op-warn-soft); color: var(--op-warn-text); border-color: var(--op-warn-border); }
.chip--danger { background: var(--op-danger-soft); color: var(--op-danger-text); border-color: var(--op-danger-border); }

.mbadge { position: relative; display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.2rem 0.65rem; border-radius: var(--op-radius-pill); font-size: 0.78rem; font-weight: 600; cursor: help; background: var(--op-surface-muted); color: var(--op-text-muted); border: 1px solid var(--op-border); }
.mbadge.is-ml { background: var(--op-info-soft); color: var(--op-info-text); border-color: var(--op-info-border); }
.mbadge:focus-visible { outline: 2px solid var(--op-brand); outline-offset: 2px; }
.mbadge__tip { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; width: max-content; max-width: min(16rem, 70vw); padding: var(--op-space-2) var(--op-space-3); border-radius: var(--op-radius-sm); background: var(--op-text-strong); color: var(--op-surface); font-size: var(--op-text-sm); font-weight: 500; opacity: 0; visibility: hidden; transition: opacity var(--op-dur-fast) var(--op-ease-out); pointer-events: none; }
.mbadge:hover .mbadge__tip, .mbadge:focus .mbadge__tip { opacity: 1; visibility: visible; }
@media (prefers-reduced-motion: reduce) { .meter__fill, .mbadge__tip { transition: none; } }
</style>

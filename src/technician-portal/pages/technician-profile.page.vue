<script>
import service from '../services/technician-portal.service.js';
import authService from '../../iam/services/auth.service.js';
import { formatDate } from '../../shared/format.js';

/** @component TechnicianProfilePage - technician details plus the closed-work history. */
export default {
  name: 'TechnicianProfilePage',
  data() { return { profile: null, history: [], loading: true, failed: false, user: authService.getCurrentUser() }; },
  computed: {
    tech() { return this.profile?.technicianProfile || null; },
    rows() {
      const t = this.tech; if (!t) return [];
      return [
        ['technician.profile.name', t.name], ['technician.profile.specialization', t.specialization], ['technician.profile.phone', t.phone],
        ['technician.profile.email', this.profile.email], ['technician.profile.company', t.companyName],
        ['technician.profile.member', formatDate(this.profile.memberSince, this.$i18n.locale)]
      ];
    }
  },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.loading = true; this.failed = false;
      try { [this.profile, this.history] = await Promise.all([service.getProfile(), service.getHistory()]); } catch { this.failed = true; } finally { this.loading = false; }
    },
    day(date) { return date ? formatDate(date, this.$i18n.locale) : ''; }
  }
};
</script>

<template>
  <div>
    <div class="tp-page-head"><h1>{{ $t('technician.profile.title') }}</h1><p>{{ $t('technician.profile.subtitle') }}</p></div>
    <op-loading-state v-if="loading" :label="$t('technician.common.loading')" />
    <op-error-state v-else-if="failed || !tech" :title="$t('technician.common.errorTitle')" :message="$t('technician.common.errorMessage')" @retry="load" />
    <template v-else>
      <div class="tp-card who">
        <op-osito-mascot state="idle" :size="72" />
        <div>
          <h2>{{ tech.name }}</h2>
          <div class="tp-meta"><op-status-badge kind="availability" :value="tech.availability" /><span><i class="pi pi-star-fill" aria-hidden="true"></i>{{ tech.averageRating.toFixed(1) }}</span></div>
        </div>
      </div>
      <div class="two">
        <div class="tp-card stat"><strong>{{ tech.activeOrders }}</strong><span>{{ $t('technician.profile.active') }}</span></div>
        <div class="tp-card stat"><strong>{{ tech.completedOrders }}</strong><span>{{ $t('technician.profile.done') }}</span></div>
      </div>
      <div class="tp-card tp-card--flush">
        <dl class="data tp-list">
          <div v-for="[label, value] in rows" :key="label"><dt>{{ $t(label) }}</dt><dd>{{ value }}</dd></div>
        </dl>
      </div>

      <h2 class="tp-section-title">{{ $t('technician.profile.history') }}</h2>
      <op-empty-state v-if="!history.length" mascot="sleep" :title="$t('technician.profile.historyEmpty')" />
      <div v-else class="tp-card tp-card--flush"><ul class="tp-list history">
        <li v-for="w in history" :key="w.id">
          <router-link :to="{ name: 'technician-order-detail', params: { id: w.id } }">
            <span class="tp-row"><strong>{{ w.title }}</strong><op-status-badge kind="workOrderStatus" :value="w.status" /></span>
            <small>{{ w.workOrderNumber }} · {{ w.equipment?.name }} · {{ day(w.actualCompletionDate || w.scheduledDate) }}<template v-if="w.cost"> · {{ $t('technician.profile.cost') }} USD {{ w.cost }}</template></small>
          </router-link>
        </li>
      </ul></div>
    </template>
  </div>
</template>

<style scoped>
.who { display: flex; align-items: center; gap: var(--op-space-4); }
.who h2 { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-xl); color: var(--op-text-strong); }
.who i { color: var(--op-warn); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--op-space-3); margin: var(--op-space-3) 0; }
.stat { display: flex; flex-direction: column; align-items: center; }
.stat strong { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-3xl); color: var(--op-brand-strong); font-variant-numeric: tabular-nums; }
.stat span { font-size: var(--op-text-sm); color: var(--op-text-muted); font-weight: 700; text-align: center; }
.tp-card--flush { padding: 0; overflow: hidden; }
.data div { display: flex; justify-content: space-between; gap: var(--op-space-3); padding: var(--op-space-3) var(--op-space-4); min-height: 48px; align-items: center; }
dt { color: var(--op-text-muted); }
dd { font-weight: 700; color: var(--op-text-strong); text-align: right; overflow-wrap: anywhere; }
.history a { display: flex; flex-direction: column; gap: 2px; padding: var(--op-space-3) var(--op-space-4); text-decoration: none; color: inherit; min-height: 60px; transition: background-color var(--op-dur-fast) var(--op-ease-out); }
.history a:hover { background: var(--op-clay-tint); }
.history small { color: var(--op-text-muted); font-size: var(--op-text-sm); }
@media (prefers-reduced-motion: reduce) { .history a { transition: none; } }
</style>

<script>
import { problemMessage } from '../../shared/api-contract.js';
import TechnicianOrderCard from '../components/technician-order-card.component.vue';
import service from '../services/technician-portal.service.js';
import { pickNextOrder } from '../order-view.js';
import { formatWhen } from '../../shared/format.js';

/** @component TechnicianTodayPage - "Mi jornada": counters, the one order to do next, the rest of today. */
export default {
  name: 'TechnicianTodayPage',
  components: { TechnicianOrderCard },
  data() { return { data: null, loading: true, refreshing: false, failed: false, starting: false, statuses: ['assigned', 'in_progress', 'on_hold', 'completed', 'cancelled'] }; },
  computed: {
    next() { return pickNextOrder(this.data); },
    // today's list without the order already promoted to the big card
    rest() { return (this.data?.today || []).filter(o => o.id !== this.next?.order.id); },
    nextWhen() {
      const d = this.next?.order.scheduledDate;
      return d ? formatWhen(d, this.$i18n.locale) : this.$t('technician.common.noDate');
    },
    actionLabel() { return this.$t(`technician.today.action.${this.next?.action}`); }
  },
  mounted() { this.load(); },
  methods: {
    async load({ quiet = false } = {}) {
      if (quiet) this.refreshing = true; else this.loading = true;
      this.failed = false;
      try { this.data = await service.getDashboard(); } catch { this.failed = true; } finally { this.loading = false; this.refreshing = false; }
    },
    async act() {
      const { order, action } = this.next;
      if (action === 'start' || action === 'resume') {
        if (this.starting) return;
        this.starting = true;
        try { await service.updateWorkOrder(order.id, { status: 'in_progress' }); } catch (error) {
          this.$toast.add({ severity: 'error', summary: this.$t('technician.detail.updateFailed'), detail: problemMessage(error, this.$t), life: 5000 });
          this.starting = false;
          return;
        }
        this.starting = false;
      }
      this.$router.push({ name: 'technician-order-detail', params: { id: order.id } });
    }
  }
};
</script>

<template>
  <div>
    <op-loading-state v-if="loading" :label="$t('technician.common.loading')" />
    <op-error-state v-else-if="failed" :title="$t('technician.common.errorTitle')" :message="$t('technician.common.errorMessage')" @retry="load" />
    <template v-else-if="data">
      <div class="tp-page-head tp-row">
        <div>
          <h1>{{ $t('technician.today.title') }}</h1>
          <p>{{ $t('technician.today.subtitle') }}</p>
        </div>
        <pv-button :label="$t('technician.today.refresh')" icon="pi pi-refresh" severity="secondary" size="small" :loading="refreshing" @click="load({ quiet: true })" />
      </div>

      <div class="tiles">
        <div class="tp-card tile"><span class="tile__value">{{ data.today.length }}</span><span class="tile__label">{{ $t('technician.today.tileToday') }}</span></div>
        <div class="tp-card tile"><span class="tile__value">{{ data.counts.in_progress }}</span><span class="tile__label">{{ $t('technician.today.tileProgress') }}</span></div>
        <div class="tp-card tile"><span class="tile__value">{{ data.completedThisMonth }}</span><span class="tile__label">{{ $t('technician.today.tileDone') }}</span></div>
      </div>

      <section v-if="next" class="next" :aria-label="$t('technician.today.nextTitle')">
        <h2 class="tp-section-title">{{ $t('technician.today.nextTitle') }}</h2>
        <div class="tp-card next__card">
          <div class="tp-row"><span class="next__num">{{ next.order.workOrderNumber }}</span><op-status-badge kind="workOrderStatus" :value="next.order.status" /></div>
          <h3 class="next__title">{{ next.order.title }}</h3>
          <div class="tp-meta">
            <span><i class="pi pi-box" aria-hidden="true"></i>{{ next.order.equipment?.name }}</span>
            <span v-if="next.order.serviceAddress"><i class="pi pi-map-marker" aria-hidden="true"></i>{{ next.order.serviceAddress }}</span>
            <span><i class="pi pi-calendar" aria-hidden="true"></i>{{ nextWhen }}</span>
            <span v-if="next.order.timeSlot"><i class="pi pi-clock" aria-hidden="true"></i>{{ next.order.timeSlot }}</span>
          </div>
          <div class="tp-row"><op-status-badge kind="priority" :value="next.order.priority" /></div>
          <pv-button :label="actionLabel" :icon="next.action === 'view' ? 'pi pi-arrow-right' : 'pi pi-play'" class="tp-btn-block" :loading="starting" @click="act" />
        </div>
      </section>

      <op-empty-state v-else mascot="sleep" :title="$t('technician.today.emptyDay')" :message="$t('technician.today.emptyDayMessage')" />

      <template v-if="rest.length">
        <h2 class="tp-section-title">{{ $t('technician.today.moreToday') }}</h2>
        <div class="tp-grid"><technician-order-card v-for="o in rest" :key="o.id" :order="o" /></div>
      </template>

      <template v-if="data.nextVisit && data.nextVisit.id !== next?.order.id && !rest.some(o => o.id === data.nextVisit.id)">
        <h2 class="tp-section-title">{{ $t('technician.today.nextVisit') }}</h2>
        <technician-order-card :order="data.nextVisit" />
      </template>

      <h2 class="tp-section-title">{{ $t('technician.today.byStatus') }}</h2>
      <div class="op-seg chips">
        <router-link v-for="s in statuses" :key="s" :to="{ name: 'technician-orders', query: { status: s } }" class="chip">
          <strong>{{ data.counts[s] }}</strong> <op-status-badge kind="workOrderStatus" :value="s" />
        </router-link>
      </div>
    </template>
  </div>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--op-space-3); }
.tile { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2px; padding: var(--op-space-3) var(--op-space-2); }
.tile__value { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-3xl); color: var(--op-brand-strong); line-height: 1.1; font-variant-numeric: tabular-nums; }
.tile__label { font-size: var(--op-text-sm); color: var(--op-text-muted); font-weight: 700; text-wrap: balance; }
.next__card { display: flex; flex-direction: column; gap: var(--op-space-3); box-shadow: var(--op-clay-3); padding: var(--op-space-5); }
.next__num { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.next__title { font-size: var(--op-text-xl); color: var(--op-text-strong); line-height: 1.25; font-family: var(--op-font-display); font-weight: 600; }
.chips { margin-bottom: 0; }
.chip { display: inline-flex; align-items: center; gap: var(--op-space-2); min-height: 44px; padding: 0 var(--op-space-3); border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-pill); background: var(--op-surface); text-decoration: none; color: var(--op-text-strong); font-variant-numeric: tabular-nums; transition: background-color var(--op-dur-fast) var(--op-ease-out); }
.chip:hover { background: var(--op-clay-tint); }
@media (prefers-reduced-motion: reduce) { .chip { transition: none; } }
</style>

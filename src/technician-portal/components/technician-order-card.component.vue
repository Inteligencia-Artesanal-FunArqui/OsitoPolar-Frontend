<script>
import { formatWhen } from '../../shared/format.js';
import { checklistProgress } from '../order-view.js';

/** @component TechnicianOrderCard - clay order card used by "Mi jornada" and "Mis órdenes". */
export default {
  name: 'TechnicianOrderCard',
  props: { order: { type: Object, required: true } },
  computed: {
    when() { return this.order.scheduledDate ? formatWhen(this.order.scheduledDate, this.$i18n.locale) : this.$t('technician.common.noDate'); },
    progress() { return checklistProgress(this.order.checklist); },
    address() { return this.order.serviceAddress || this.order.equipment?.locationAddress || ''; }
  }
};
</script>

<template>
  <router-link :to="{ name: 'technician-order-detail', params: { id: order.id } }" class="tp-order tp-card">
    <div class="tp-row">
      <span class="tp-order__number">{{ order.workOrderNumber }}</span>
      <op-status-badge kind="workOrderStatus" :value="order.status" />
    </div>
    <h3 class="tp-order__title">{{ order.title }}</h3>
    <div class="tp-meta">
      <span><i class="pi pi-box" aria-hidden="true"></i>{{ order.equipment?.name }}</span>
      <span v-if="address"><i class="pi pi-map-marker" aria-hidden="true"></i>{{ address }}</span>
      <span><i class="pi pi-calendar" aria-hidden="true"></i>{{ when }}</span>
      <span v-if="order.timeSlot"><i class="pi pi-clock" aria-hidden="true"></i>{{ order.timeSlot }}</span>
    </div>
    <div class="tp-row">
      <op-status-badge kind="priority" :value="order.priority" />
      <span v-if="progress.total" class="tp-order__progress" :aria-label="$t('technician.detail.checklistProgress', progress)">
        <span class="tp-order__bar" aria-hidden="true"><i :style="{ transform: `scaleX(${progress.percent / 100})` }"></i></span>
        {{ progress.done }}/{{ progress.total }}
      </span>
    </div>
  </router-link>
</template>

<style scoped>
.tp-order { display: flex; flex-direction: column; gap: var(--op-space-2); text-decoration: none; color: inherit; transition: transform var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out); }
@media (hover: hover) { .tp-order:hover { transform: translateY(-2px); box-shadow: var(--op-clay-3); } }
.tp-order:active { transform: translateY(1px); box-shadow: var(--op-clay-pressed); }
.tp-order__number { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
.tp-order__title { font-size: var(--op-text-lg); color: var(--op-text-strong); line-height: 1.3; }
.tp-order__progress { display: inline-flex; align-items: center; gap: var(--op-space-2); font-size: var(--op-text-sm); color: var(--op-text); font-weight: 700; font-variant-numeric: tabular-nums; }
.tp-order__bar { width: 56px; height: 8px; border-radius: 99px; background: var(--op-clay-tint); border: 1px solid var(--op-border-strong); overflow: hidden; }
.tp-order__bar i { display: block; height: 100%; background: var(--op-brand); transform-origin: left; transition: transform var(--op-dur-base) var(--op-ease-out); }
@media (prefers-reduced-motion: reduce) { .tp-order, .tp-order__bar i { transition: none; } .tp-order:hover { transform: none; } }
</style>

<script>
import { problemMessage, handledGlobally } from '../../shared/api-contract.js';
import { rollbackChecklistItem } from '../checklist.js';
import service from '../services/technician-portal.service.js';
import { canTransition } from '../../shared/status-transitions.js';
import { formatWhen } from '../../shared/format.js';
import { workOrderSteps } from '../../field-operations/work-order-steps.js';
import { checklistProgress, criticalEquipment } from '../order-view.js';

const CLOSED = ['completed', 'resolved', 'cancelled'];

/** @component TechnicianOrderDetailPage - one work order: timeline, checklist, notes and the start / hold / finish buttons. */
export default {
  name: 'TechnicianOrderDetailPage',
  data() { return { order: null, units: [], notes: '', resolution: '', loading: true, failed: false, saving: false, popId: null, celebrate: false }; },
  computed: {
    closed() { return CLOSED.includes(this.order?.status); },
    active() { return this.order?.status === 'in_progress'; },
    // the transition table is the authority; start / resume only differ by where the order comes from
    canStart() { return canTransition('workOrder', this.order?.status, 'in_progress') && this.order?.status === 'assigned'; },
    canResume() { return canTransition('workOrder', this.order?.status, 'in_progress') && this.order?.status === 'on_hold'; },
    canHold() { return this.active && canTransition('workOrder', this.order?.status, 'on_hold'); },
    canFinish() { return this.active && canTransition('workOrder', this.order?.status, 'completed'); },
    progress() { return checklistProgress(this.order?.checklist); },
    pending() { return this.progress.total - this.progress.done; },
    timeline() { return workOrderSteps(this.order?.status); },
    critical() { return criticalEquipment(this.order, this.units); },
    when() { return this.order?.scheduledDate ? formatWhen(this.order.scheduledDate, this.$i18n.locale) : this.$t('technician.common.noDate'); },
    completedOn() { return this.order?.actualCompletionDate ? formatWhen(this.order.actualCompletionDate, this.$i18n.locale) : ''; }
  },
  mounted() { this.load(); },
  methods: {
    async load() {
      this.loading = true; this.failed = false;
      try {
        [this.order, this.units] = await Promise.all([
          service.getWorkOrder(this.$route.params.id),
          service.getEquipment().catch(() => []) // the alert is a bonus; never block the order on it
        ]);
        this.notes = this.order?.technicianNotes || '';
        this.resolution = this.order?.resolutionDetails || '';
      } catch { this.failed = true; } finally { this.loading = false; }
    },
    /** One place for every PATCH so errors and toasts behave the same. Returns true on success. */
    async update(payload, doneKey, rollback) {
      if (this.saving) return false;
      this.saving = true;
      try {
        this.order = await service.updateWorkOrder(this.order.id, payload);
        if (doneKey) this.$toast.add({ severity: 'success', summary: this.$t(doneKey), life: 2500 });
        return true;
      } catch (error) {
        rollback?.(); // undo the optimistic change locally first; the reload below only re-syncs
        if (!handledGlobally(error)) this.$toast.add({ severity: 'warn', summary: this.$t('technician.detail.updateFailed'), detail: problemMessage(error, this.$t) });
        await this.load(); // re-sync with the server version so the screen never lies
        return false;
      } finally { this.saving = false; }
    },
    async toggle(item) {
      const before = item.done;
      const done = !before;
      item.done = done; // optimistic: the check lands instantly; a failed PATCH rolls it back below
      if (done) { this.popId = item.id; setTimeout(() => { if (this.popId === item.id) this.popId = null; }, 420); }
      return this.update({ checklist: [{ id: item.id, done }] }, null, () => rollbackChecklistItem(item, before));
    },
    saveNotes() { return this.update({ technicianNotes: this.notes }, 'technician.detail.notesSaved'); },
    start() { return this.update({ status: 'in_progress' }, 'technician.detail.started'); },
    resume() { return this.update({ status: 'in_progress' }, 'technician.detail.resumed'); },
    hold() { return this.update({ technicianNotes: this.notes, status: 'on_hold' }, 'technician.detail.onHold'); },
    confirmFinish() {
      this.$confirm.require({
        header: this.$t('technician.detail.confirmHeader'),
        message: this.$t('technician.detail.confirmMessage', { number: this.order.workOrderNumber }),
        icon: 'pi pi-check-circle',
        acceptLabel: this.$t('technician.detail.finish'),
        rejectLabel: this.$t('technician.detail.keepWorking'),
        accept: () => this.finish()
      });
    },
    async finish() {
      const ok = await this.update({ technicianNotes: this.notes, resolutionDetails: this.resolution, status: 'completed' }, 'technician.detail.finished');
      if (ok) { this.celebrate = true; window.scrollTo?.({ top: 0 }); }
    }
  }
};
</script>

<template>
  <div>
    <router-link :to="{ name: 'technician-orders' }" class="tp-back"><i class="pi pi-arrow-left" aria-hidden="true"></i>{{ $t('technician.nav.orders') }}</router-link>

    <op-loading-state v-if="loading && !order" :label="$t('technician.common.loading')" />
    <op-error-state v-else-if="failed" :title="$t('technician.common.errorTitle')" :message="$t('technician.common.errorMessage')" @retry="load" />
    <op-empty-state v-else-if="!order" heading-tag="h1" mascot="search" :title="$t('technician.detail.title')" :message="$t('technician.detail.notFound')" />

    <template v-else>
      <section v-if="celebrate" class="tp-card finished" aria-live="polite">
        <op-osito-mascot state="celebrate" :size="120" />
        <h2>{{ $t('technician.detail.doneTitle') }}</h2>
        <p>{{ $t('technician.detail.doneMessage') }}</p>
        <pv-button :label="$t('technician.detail.backToday')" icon="pi pi-arrow-left" class="tp-btn-block" @click="$router.push({ name: 'technician-today' })" />
      </section>

      <op-inline-alert
        v-if="critical && !closed"
        class="crit"
        severity="danger"
        mascot
        :title="$t('technician.detail.criticalTitle')"
        :message="$t('technician.detail.criticalMessage', { name: critical.name, temp: critical.currentTemperature })" />

      <div class="tp-card head">
        <div class="tp-row"><span class="num">{{ order.workOrderNumber }}</span><op-status-badge kind="workOrderStatus" :value="order.status" /></div>
        <h1>{{ order.title }}</h1>

        <div class="track" :class="{ 'is-cancelled': timeline.flag === 'cancelled' }">
          <p v-if="timeline.flag" class="flag" role="status">
            <i :class="timeline.flag === 'cancelled' ? 'pi pi-ban' : 'pi pi-pause-circle'" aria-hidden="true"></i>
            {{ $t(`workOrders.flag.${timeline.flag}`) }}
          </p>
          <ol class="timeline" :aria-label="$t('workOrders.statusLabel')">
            <li v-for="st in timeline.steps" :key="st.key" :class="{ 'is-done': st.done, 'is-current': st.current }" :aria-current="st.current ? 'step' : undefined">
              <span class="timeline__dot"><i v-if="st.done" class="pi pi-check" aria-hidden="true"></i></span>
              <span class="timeline__label">{{ $t(`badge.workOrderStatus.${st.key}`) }}</span>
            </li>
          </ol>
        </div>

        <div class="tp-meta">
          <span><i class="pi pi-box" aria-hidden="true"></i>{{ order.equipment?.name }}</span>
          <span><i class="pi pi-map-marker" aria-hidden="true"></i>{{ order.serviceAddress }}</span>
          <span><i class="pi pi-calendar" aria-hidden="true"></i>{{ when }}</span>
          <span v-if="order.timeSlot"><i class="pi pi-clock" aria-hidden="true"></i>{{ order.timeSlot }}</span>
        </div>
        <div class="tp-row chips"><op-status-badge kind="priority" :value="order.priority" /><op-status-badge kind="serviceType" :value="order.serviceType" /></div>
      </div>

      <h2 class="tp-section-title">{{ $t('technician.detail.issue') }}</h2>
      <div class="tp-card text">{{ order.issueDetails }}</div>
      <h2 class="tp-section-title">{{ $t('technician.detail.description') }}</h2>
      <div class="tp-card text">{{ order.description }}</div>

      <h2 class="tp-section-title">
        {{ $t('technician.detail.checklist') }}
        <span class="meter" :aria-label="$t('technician.detail.checklistProgress', progress)">
          <span class="meter__bar" aria-hidden="true"><i :style="{ transform: `scaleX(${progress.percent / 100})` }"></i></span>
          <span class="meter__n">{{ progress.done }}/{{ progress.total }}</span>
        </span>
      </h2>
      <ul class="tp-card tp-list checklist">
        <li v-for="item in order.checklist" :key="item.id">
          <label :class="{ done: item.done, locked: closed }">
            <input type="checkbox" :checked="item.done" :disabled="closed || saving" @change="toggle(item)" />
            <span class="box" :class="{ pop: popId === item.id }" aria-hidden="true"><i class="pi pi-check"></i></span>
            <span class="label">{{ item.label }}</span>
          </label>
        </li>
      </ul>

      <h2 class="tp-section-title">{{ $t('technician.detail.notes') }}</h2>
      <div class="tp-card tp-stack">
        <div class="op-field">
          <textarea v-model="notes" rows="4" :disabled="closed" :placeholder="$t('technician.detail.notesPlaceholder')" :aria-label="$t('technician.detail.notes')"></textarea>
        </div>
        <pv-button v-if="!closed" :label="$t('technician.detail.saveNotes')" icon="pi pi-save" severity="secondary" class="tp-btn-block" :disabled="saving" @click="saveNotes" />
      </div>

      <template v-if="active && (canFinish || canHold)">
        <h2 class="tp-section-title">{{ $t('technician.detail.resolution') }}</h2>
        <div class="tp-card op-field">
          <textarea v-model="resolution" rows="3" :placeholder="$t('technician.detail.resolutionPlaceholder')" :aria-label="$t('technician.detail.resolution')"></textarea>
        </div>
      </template>
      <div v-else-if="closed && order.resolutionDetails">
        <h2 class="tp-section-title">{{ $t('technician.detail.resolution') }}</h2>
        <div class="tp-card text">{{ order.resolutionDetails }}</div>
      </div>

      <div class="actions">
        <pv-button v-if="canStart" :label="$t('technician.detail.start')" icon="pi pi-play" class="tp-btn-block" :loading="saving" @click="start" />
        <pv-button v-if="canResume" :label="$t('technician.detail.resume')" icon="pi pi-play" class="tp-btn-block" :loading="saving" @click="resume" />
        <template v-if="active">
          <p v-if="pending" class="hint" role="status"><i class="pi pi-info-circle" aria-hidden="true"></i> {{ $t('technician.detail.pendingHint', { n: pending }, pending) }}</p>
          <pv-button :label="$t('technician.detail.finish')" icon="pi pi-check" severity="success" class="tp-btn-block" :loading="saving" :disabled="pending > 0" @click="confirmFinish" />
          <pv-button :label="$t('technician.detail.hold')" icon="pi pi-pause" severity="secondary" class="tp-btn-block" :disabled="saving" @click="hold" />
        </template>
        <p v-if="closed && !celebrate" class="closed"><i class="pi pi-lock" aria-hidden="true"></i> {{ $t('technician.detail.closedInfo') }} <span v-if="completedOn">{{ $t('technician.detail.completedOn') }} {{ completedOn }}.</span></p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.finished { display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--op-space-2); margin-bottom: var(--op-space-4); box-shadow: var(--op-clay-3); }
.finished h2 { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-xl); color: var(--op-text-strong); }
.finished p { color: var(--op-text-muted); max-width: 40ch; }
.crit { margin-bottom: var(--op-space-4); }
.head { display: flex; flex-direction: column; gap: var(--op-space-3); }
.head h1 { font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-xl); color: var(--op-text-strong); line-height: 1.25; }
.num { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.chips { justify-content: flex-start; }
.text { white-space: pre-line; color: var(--op-text); }

/* timeline (same grammar as the company work-order detail) */
.timeline { list-style: none; display: flex; margin: 0; padding: 0; }
.timeline li { flex: 1; display: grid; justify-items: center; gap: var(--op-space-1); position: relative; text-align: center; }
.timeline li:not(:last-child)::after { content: ''; position: absolute; top: 13px; left: calc(50% + 16px); width: calc(100% - 32px); height: 3px; background: var(--op-border-strong); transform-origin: left; border-radius: 2px; }
.timeline li.is-done:not(:last-child)::after { background: var(--op-primary); animation: tl-fill var(--op-dur-slow) var(--op-ease-out) both; }
.timeline__dot { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-size: 0.75rem; border: 2px solid var(--op-border-strong); background: var(--op-surface); color: var(--op-on-primary); }
.timeline li.is-done .timeline__dot { background: var(--op-primary); border-color: var(--op-primary); }
.timeline li.is-current .timeline__dot { border-color: var(--op-primary); box-shadow: 0 0 0 3px var(--op-primary-200); }
.timeline__label { font-size: var(--op-text-xs); color: var(--op-text-muted); }
.timeline li.is-done .timeline__label, .timeline li.is-current .timeline__label { color: var(--op-text-strong); font-weight: 700; }
.flag { display: inline-flex; align-items: center; gap: var(--op-space-2); margin: 0 0 var(--op-space-3); padding: 0.2rem 0.7rem; border-radius: 999px; font-weight: 700; font-size: var(--op-text-sm); background: var(--op-warn-soft); color: var(--op-warn-text); border: 1px solid var(--op-warn-border); }
.track.is-cancelled .timeline { filter: grayscale(1); opacity: 0.55; }
.track.is-cancelled .flag { background: var(--op-danger-soft); color: var(--op-danger-text); border-color: var(--op-danger-border); }
@keyframes tl-fill { from { transform: scaleX(0); } }

/* checklist: big targets, check pops with a small spring */
.meter { margin-left: auto; display: inline-flex; align-items: center; gap: var(--op-space-2); font-size: var(--op-text-base); font-variant-numeric: tabular-nums; }
.meter__bar { width: 72px; height: 10px; border-radius: 99px; background: var(--op-clay-tint); border: 1px solid var(--op-border-strong); overflow: hidden; }
.meter__bar i { display: block; height: 100%; background: var(--op-success); transform-origin: left; transition: transform var(--op-dur-base) var(--op-ease-out); }
.meter__n { color: var(--op-success-text); font-weight: 800; }
.checklist { padding: 0; }
.checklist label { display: flex; align-items: center; gap: var(--op-space-3); min-height: 64px; padding: var(--op-space-2) var(--op-space-4); cursor: pointer; position: relative; }
.checklist label.locked { cursor: default; }
.checklist input { position: absolute; opacity: 0; width: 100%; height: 100%; left: 0; top: 0; margin: 0; cursor: inherit; }
.checklist .box { flex: 0 0 auto; width: 36px; height: 36px; border-radius: var(--op-radius-md); border: 2px solid var(--op-border-strong); background: var(--op-field); display: grid; place-items: center; color: transparent; transition: background-color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out); }
.checklist label.done .box { background: var(--op-success); border-color: var(--op-success); color: var(--op-on-primary); box-shadow: var(--op-clay-1); }
.checklist .box.pop { animation: tp-pop var(--op-dur-slow) var(--op-ease-out); }
.checklist input:focus-visible + .box { outline: 3px solid var(--op-focus-ring); outline-offset: 2px; }
.checklist .label { font-size: var(--op-text-base); color: var(--op-text-strong); font-weight: 600; }
.checklist label.done .label { color: var(--op-text-muted); text-decoration: line-through; }
@keyframes tp-pop { 0% { transform: scale(0.8); } 55% { transform: scale(1.14); } 100% { transform: scale(1); } }

.actions { display: flex; flex-direction: column; gap: var(--op-space-3); margin-top: var(--op-space-5); }
.hint { color: var(--op-text-muted); font-size: var(--op-text-sm); display: flex; gap: var(--op-space-2); align-items: center; }
.closed { color: var(--op-text-muted); text-align: center; }
@media (prefers-reduced-motion: reduce) {
  .timeline li.is-done:not(:last-child)::after, .checklist .box.pop { animation: none; }
  .checklist .box, .meter__bar i { transition: none; }
}
</style>

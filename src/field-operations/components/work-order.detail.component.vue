<script>
/**
 * @component WorkOrderDetailModal
 * @description Modal component that displays detailed information about a work order.
 */
import { formatDateTime } from "../../shared/format.js";
import { workOrderSteps } from "../work-order-steps.js";

export default {
  name: "WorkOrderDetailModal",

  /**
   * @props
   * @property {Boolean} visible - Controls the visibility of the dialog.
   * @property {Object} workOrder - The work order object containing all detail fields.
   * @property {String} equipmentDisplay - Readable name or description of the related equipment.
   * @property {String} locationDisplay - Readable name or description of the location.
   * @property {String} technicianDisplay - Readable name or description of the assigned technician.
   * @property {String} serviceRequestOrderNumber - The order number of the associated service request.
   */
  props: {
    visible: Boolean,
    workOrder: Object,
    equipmentDisplay: String,
    locationDisplay: String,
    technicianDisplay: String,
    serviceRequestOrderNumber: String
  },

  /**
   * @emits update:visible - Emitted when the visibility of the dialog changes.
   */
  emits: ["update:visible"],

  computed: {
    timeline() {
      return workOrderSteps(this.workOrder?.status);
    },
    steps() {
      return this.timeline.steps;
    }
  },
  methods: {
    /**
     * @method formatDate
     * @description Converts a date to a human-readable localized string. Returns "Not defined" if date is invalid.
     * @param {String|Date} date - The date to format.
     * @returns {String}
     */
    formatDate(date) {
      return formatDateTime(date, this.$i18n.locale) || this.$t('workOrders.notScheduled');
    },
    /**
     * @method formatCurrency
     * @description Formats a number to a currency string.
     * @param {Number|null} value - The numerical value to format.
     * @returns {String}
     */
    formatCurrency(value) {
      if (value === null || value === undefined) return this.$t('workOrders.notRecorded');
      return new Intl.NumberFormat(this.$i18n.locale === 'es' ? 'es-PE' : 'en-US', { style: 'currency', currency: 'USD' }).format(value);
    }
  }
};
</script>

<template>
  <pv-dialog
      :header="$t('workOrders.workOrderDetails')"
      :visible="visible"
      :modal="true"
      :closable="true"
      :style="{ width: '800px' }"
      class="work-order-detail-dialog"
      @update:visible="$emit('update:visible', $event)"
  >
    <div v-if="workOrder" class="wo-track" :class="{ 'is-cancelled': timeline.flag === 'cancelled' }">
    <p v-if="timeline.flag" class="wo-flag" :class="`wo-flag--${timeline.flag}`" role="status">
      <i :class="timeline.flag === 'cancelled' ? 'pi pi-ban' : 'pi pi-pause-circle'" aria-hidden="true"></i>
      {{ $t(`workOrders.flag.${timeline.flag}`) }}
    </p>
    <ol class="wo-timeline" :aria-label="$t('workOrders.statusLabel')">
      <li v-for="st in steps" :key="st.key" :class="{ 'is-done': st.done, 'is-current': st.current }" :aria-current="st.current ? 'step' : undefined">
        <span class="wo-timeline__dot"><i v-if="st.done" class="pi pi-check" aria-hidden="true"></i></span>
        <span class="wo-timeline__label">{{ $t(`badge.workOrderStatus.${st.key}`) }}</span>
      </li>
    </ol>
    </div>
    <div v-if="workOrder" class="dialog-content">
      <div class="field"><strong>{{ $t('workOrders.workOrderNumber') }}</strong><span>{{ workOrder.workOrderNumber }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.statusLabel') }}</strong><op-status-badge kind="workOrderStatus" :value="workOrder.status" /></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.titleLabel') }}</strong><span>{{ workOrder.title }}</span></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.description') }}</strong><span>{{ workOrder.description }}</span></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.issueDetails') }}</strong><span>{{ workOrder.issueDetails }}</span></div>
      <div class="field"><strong>{{ $t('service.serviceRequest') }}</strong><span>{{ serviceRequestOrderNumber }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.equipment') }}</strong><span>{{ equipmentDisplay }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.location') }}</strong><span>{{ locationDisplay }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.assignedTechnician') }}</strong><span>{{ technicianDisplay }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.serviceType') }}</strong><op-status-badge kind="serviceType" :value="workOrder.serviceType" /></div>
      <div class="field"><strong>{{ $t('workOrders.priority') }}</strong><op-status-badge kind="priority" :value="workOrder.priority" /></div>
      <div class="field"><strong>{{ $t('workOrders.creationTime') }}</strong><span>{{ formatDate(workOrder.creationTime) }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.scheduledFor') }}</strong><span>{{ formatDate(workOrder.scheduledDate) }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.timeSlot') }}</strong><span>{{ workOrder.timeSlot || '-' }}</span></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.address') }}</strong><span>{{ workOrder.serviceAddress || $t('workOrders.notSpecified') }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.desiredCompletion') }}</strong><span>{{ formatDate(workOrder.desiredCompletionDate) }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.actualCompletion') }}</strong><span>{{ formatDate(workOrder.actualCompletionDate) }}</span></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.resolutionDetails') }}</strong><span>{{ workOrder.resolutionDetails || $t('workOrders.notRecorded') }}</span></div>
      <div class="field field--wide"><strong>{{ $t('workOrders.technicianNotes') }}</strong><span>{{ workOrder.technicianNotes || $t('workOrders.notRecorded') }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.cost') }}</strong><span>{{ formatCurrency(workOrder.cost) }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.customerRating') }}</strong><span>{{ workOrder.customerFeedbackRating ? `${workOrder.customerFeedbackRating} / 5` : $t('workOrders.notProvided') }}</span></div>
      <div class="field"><strong>{{ $t('workOrders.feedbackDate') }}</strong><span>{{ formatDate(workOrder.feedbackSubmissionDate) }}</span></div>
    </div>
  </pv-dialog>
</template>

<style>
.work-order-detail-dialog .dialog-content {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--op-space-3);
}

.work-order-detail-dialog .field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--op-space-1);
  background: var(--op-surface-muted);
  border: 1px solid var(--op-border);
  padding: 0.65rem 0.9rem;
  border-radius: var(--op-radius-md);
}

.work-order-detail-dialog .field > strong {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--op-text-muted);
}

.work-order-detail-dialog .field--wide { grid-column: 1 / -1; }

.wo-timeline { list-style: none; display: flex; margin-bottom: var(--op-space-5); }
.wo-timeline li { flex: 1; display: grid; justify-items: center; gap: var(--op-space-1); position: relative; text-align: center; }
.wo-timeline li:not(:last-child)::after {
  content: ''; position: absolute; top: 13px; left: calc(50% + 16px); width: calc(100% - 32px); height: 3px;
  background: var(--op-border-strong); transform-origin: left; border-radius: 2px;
}
.wo-timeline li.is-done:not(:last-child)::after { background: var(--op-primary); animation: wo-fill var(--op-dur-slow) var(--op-ease-out) both; }
.wo-timeline__dot {
  width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-size: 0.75rem;
  border: 2px solid var(--op-border-strong); background: var(--op-surface); color: var(--op-on-primary);
}
.wo-timeline li.is-done .wo-timeline__dot { background: var(--op-primary); border-color: var(--op-primary); }
.wo-timeline li.is-current .wo-timeline__dot { border-color: var(--op-primary); box-shadow: 0 0 0 3px var(--op-primary-200); }
.wo-timeline__label { font-size: var(--op-text-sm); color: var(--op-text-muted); }
.wo-timeline li.is-done .wo-timeline__label, .wo-timeline li.is-current .wo-timeline__label { color: var(--op-text-strong); font-weight: 700; }
.wo-flag {
  display: inline-flex; align-items: center; gap: var(--op-space-2); margin: 0 0 var(--op-space-3);
  padding: 0.2rem 0.7rem; border-radius: 999px; font-weight: 700; font-size: var(--op-text-sm);
  background: var(--op-clay-tint); color: var(--op-text-strong); border: 1px solid var(--op-border-strong);
}
.wo-track.is-cancelled .wo-timeline { filter: grayscale(1); opacity: 0.55; }
@keyframes wo-fill { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .wo-timeline li.is-done:not(:last-child)::after { animation: none; } }
</style>

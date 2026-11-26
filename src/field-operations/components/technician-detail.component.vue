<script>
/**
 * @component TechnicianDetailModal
 * @description Modal component that displays detailed information about a technician.
 */
export default {
  name: "TechnicianDetailModal",

  /**
   * @props
   * @property {Boolean} visible - Controls the visibility of the dialog.
   * @property {Object} technician - The technician object containing all detail fields.
   */
  props: {
    visible: Boolean,
    technician: Object,
  },

  /**
   * @emits update:visible - Emitted when the visibility of the dialog changes.
   */
  emits: ["update:visible"],
};
</script>

<template>
  <pv-dialog
      :header="$t('technicians.technicianDetails')" :visible="visible"
      :modal="true"
      :closable="true"
      :style="{ width: '500px' }"
      class="technician-detail-dialog"
      @update:visible="$emit('update:visible', $event)"
  >
    <div v-if="technician" class="dialog-content">
      <div class="field"><i class="pi pi-user field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.name') }}:</strong> <span class="field-value">{{ technician.name }}</span></div>
      <div class="field"><i class="pi pi-tag field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.specialization') }}:</strong> <span class="field-value">{{ technician.specialization }}</span></div>
      <div class="field"><i class="pi pi-phone field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.phone') }}:</strong> <span class="field-value">{{ technician.phone }}</span></div>
      <div class="field"><i class="pi pi-at field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.email') }}:</strong> <span class="field-value">{{ technician.email }}</span></div>
      <div class="field"><i class="pi pi-star field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.averageRating') }}:</strong> <span class="field-value">{{ technician.getAverageRating() }}</span></div>
      <div class="field"><i class="pi pi-building field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.company') }}:</strong> <span class="field-value">{{ technician.companyId }}</span></div>
      <div class="field"><i class="pi pi-globe field-icon" aria-hidden="true"></i><strong>{{ $t('technicians.availability') }}:</strong>
        <op-status-badge kind="availability" :value="technician.availability" />
      </div>
    </div>
  </pv-dialog>
</template>

<style scoped>

.dialog-content {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.field {
  background: var(--op-surface-muted);
  padding: 0.9rem 1.2rem;
  border-radius: 10px;
  box-shadow: var(--op-clay-1);
  display: flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.05rem;
  color: var(--op-text);
}

.field strong {
  color: var(--op-brand-strong);
  font-weight: 600;
  flex-shrink: 0;
}

.field-icon {
  font-size: 1.25rem;
  color: var(--op-brand);
  margin-right: 0.2rem;
}

.field-value {
  flex-grow: 1;
}




</style>
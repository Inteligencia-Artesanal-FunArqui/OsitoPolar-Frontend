<script>
import { ServiceRequestService } from '../../services/service-request.service';
import { formatDateTime, formatWhen } from "../../../shared/format.js";
import { handledGlobally } from "../../../shared/api-contract.js";
import { canTransition } from "../../../shared/status-transitions.js";
import { capabilities } from "../../../shared/capabilities.js";

export default {
  name: 'CompanyServiceRequestCard',
  props: {
    request: {
      type: Object,
      required: true
    },
    equipmentDisplay: String,
    locationDisplay: String,
    allTechnicians: {
      type: Array,
      default: () => []
    }
  },
  emits: ['request-updated', 'view-detail'],
  data() {
    return {
      serviceRequestService: new ServiceRequestService(),
            selectedTechnicianId: null,
      showAssignDialog: false
    };
  },
  computed: {
    // only what the backend transition table allows (pending -> accepted | rejected; accepted/in_progress -> resolved)
    canAccept() { return canTransition('serviceRequest', this.request.status, 'accepted'); },
    canReject() { return canTransition('serviceRequest', this.request.status, 'rejected'); },
    canResolve() { return canTransition('serviceRequest', this.request.status, 'resolved') && capabilities().resolveServiceRequest; },
    // real backend has no endpoint to resolve a request from this screen yet (PUT /status only takes rejected | cancelled)
    resolveComingSoon() { return canTransition('serviceRequest', this.request.status, 'resolved') && !capabilities().resolveServiceRequest; },
    availableTechnicians() {
      return this.allTechnicians.filter(t => String(t.availability || '').toLowerCase() !== 'on leave');
    }
  },
  methods: {
    when(date) { return formatWhen(date, this.$i18n.locale); },
    formatDate(date) {
      return formatDateTime(date, this.$i18n.locale) || this.$t('service.notScheduled');
    },
    async acceptRequest() {
      this.showAssignDialog = true;
    },
    async rejectRequest() {
      this.$confirm.require({
        message: this.$t('company.serviceRequests.confirmReject'),
        header: this.$t('company.serviceRequests.rejectRequest'),
        icon: 'pi pi-times-circle',
        acceptLabel: this.$t('company.serviceRequests.rejectAction'),
        rejectLabel: this.$t('company.serviceRequests.keepRequest'),
        acceptProps: { severity: 'danger' },
        accept: async () => {
          try {
            await this.serviceRequestService.rejectRequest(this.request.id);

            this.$toast.add({
              severity: 'success',
              summary: this.$t('common.success'),
              detail: this.$t('company.serviceRequests.rejectSuccess'),
              life: 3000
            });
            this.$emit('request-updated');
          } catch (error) {
            console.error('Error rejecting request:', error);
            if (handledGlobally(error)) return; // the shell already toasted and refreshed the page
            this.$toast.add({
              severity: 'error',
              summary: this.$t('common.error'),
              detail: this.$t('company.serviceRequests.rejectError'),
              life: 3000
            });
          }
        }
      });
    },
    async assignTechnician() {
      if (!this.selectedTechnicianId) {
        this.$toast.add({
          severity: 'warn',
          summary: this.$t('common.warning'),
          detail: this.$t('company.serviceRequests.selectTechnicianPrompt'),
          life: 3000
        });
        return;
      }
      try {
        await this.serviceRequestService.assignTechnician(
            this.request.id,
            this.selectedTechnicianId
        );

        this.$toast.add({
          severity: 'success',
          summary: this.$t('common.success'),
          detail: this.$t('company.serviceRequests.acceptSuccess'),
          life: 3000
        });
        this.$emit('request-updated');
        this.showAssignDialog = false;
        this.selectedTechnicianId = null;
      } catch (error) {
        console.error('Error assigning technician:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('company.serviceRequests.assignError'),
          life: 3000
        });
      }
    },
    async markAsResolved() {
      this.$confirm.require({
        message: this.$t('company.serviceRequests.confirmResolve'),
        header: this.$t('company.serviceRequests.resolveRequest'),
        icon: 'pi pi-check-circle',
        acceptLabel: this.$t('company.serviceRequests.resolveAction'),
        rejectLabel: this.$t('company.serviceRequests.keepRequest'),
        accept: async () => {
          try {
            await this.serviceRequestService.updateStatus(this.request.id, 'resolved');
            this.$toast.add({
              severity: 'success',
              summary: this.$t('common.success'),
              detail: this.$t('company.serviceRequests.resolveSuccess'),
              life: 3000
            });
            this.$emit('request-updated');
          } catch (error) {
            console.error('Error resolving request:', error);
            if (handledGlobally(error)) return;
            this.$toast.add({
              severity: 'error',
              summary: this.$t('common.error'),
              detail: this.$t('company.serviceRequests.resolveError'),
              life: 3000
            });
          }
        }
      });
    },
    viewDetail() {
      this.$emit('view-detail', this.request);
    },
    getTechnicianName(id) {
      const technician = this.allTechnicians.find(tech => String(tech.id) === String(id));
      return technician ? technician.name : this.$t('service.notAssigned');
    }
  },
};
</script>

<template>
  <li class="op-row">
    <div class="op-row__main">
      <span class="op-row__title">{{ request.title || equipmentDisplay }}</span>
      <span class="op-row__sub">
        <i class="pi pi-box" aria-hidden="true"></i> {{ equipmentDisplay }} · {{ locationDisplay || $t('service.notSpecified') }}
      </span>
      <span v-if="request.assignedTechnicianId" class="op-row__sub">
        <i class="pi pi-user" aria-hidden="true"></i> {{ getTechnicianName(request.assignedTechnicianId) }}
      </span>
      <div class="op-row__chips">
        <op-status-badge kind="requestStatus" :value="request.status" />
        <op-status-badge kind="priority" :value="request.priority" />
        <op-status-badge v-if="request.urgency && request.urgency !== 'normal'" kind="urgency" :value="request.urgency" />
      </div>
    </div>
    <div class="op-row__side">
      <time class="op-row__when" :datetime="request.requestTime" :title="formatDate(request.requestTime)">{{ when(request.requestTime) }}</time>
      <pv-button :label="$t('common.viewDetails')" size="small" severity="secondary" outlined @click="viewDetail" />
      <template v-if="request.status === 'pending'">
        <pv-button v-if="canAccept" :label="$t('company.serviceRequests.accept')" icon="pi pi-check" size="small" @click="acceptRequest" />
        <pv-button v-if="canReject" :label="$t('company.serviceRequests.reject')" size="small" severity="danger" text @click="rejectRequest" />
      </template>
      <op-inline-alert v-else-if="resolveComingSoon" severity="info" :message="$t('common.comingSoon')" />
      <pv-button v-else-if="canResolve"
          :label="$t('company.serviceRequests.markResolved')" icon="pi pi-check-double" size="small" @click="markAsResolved" />
      <span v-else-if="request.status === 'resolved'" class="op-row__when">{{ $t('company.serviceRequests.waitingForRating') }}</span>
      <span v-else-if="request.status === 'completed'" class="op-row__when">{{ $t('company.serviceRequests.rated') }}</span>
    </div>
  </li>

  <pv-dialog
      :header="$t('company.serviceRequests.assignTechnician')"
      v-model:visible="showAssignDialog"
      :modal="true"
      :style="{ width: '400px' }"
      @hide="selectedTechnicianId = null"
  >
    <div class="p-fluid">
      <label for="technician-select" class="dialog-label">{{ $t('company.serviceRequests.selectTechnician') }}</label>
      <pv-dropdown
          id="technician-select"
          v-model="selectedTechnicianId"
          :options="availableTechnicians"
          optionLabel="name"
          optionValue="id"
          :placeholder="$t('company.serviceRequests.selectTechnicianPlaceholder')"
          :emptyMessage="$t('technicians.noTechnicians')"
      />
    </div>
    <template #footer>
      <pv-button :label="$t('common.cancel')" icon="pi pi-times" class="p-button-text" @click="showAssignDialog = false" />
      <pv-button :label="$t('company.serviceRequests.assign')" icon="pi pi-user-plus" class="p-button-primary" @click="assignTechnician" />
    </template>
  </pv-dialog>

</template>

<style scoped>
.dialog-label { font-weight: 700; margin-bottom: var(--op-space-2); display: block; color: var(--op-text-strong); }
</style>

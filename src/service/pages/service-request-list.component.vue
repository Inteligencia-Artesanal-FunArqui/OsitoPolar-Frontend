<script>
import { ServiceRequestService } from "../services/service-request.service.js";
import { EquipmentService } from "../../equipment/services/equipment.service.js";
import ServiceRequestDetailComponent from "../components/service-request/service-request-detail.component.vue";
import RatingDialog from "../components/rating/rating-dialog.component.vue";
import { formatDateTime, formatWhen } from "../../shared/format.js";
import { totalCount, mergeById, handledGlobally } from "../../shared/api-contract.js";

const GROUPS = {
  all: null,
  pending: ['pending'],
  active: ['accepted', 'in_progress'],
  done: ['resolved', 'completed'],
  closed: ['rejected', 'cancelled']
};

export default {
  name: "service-request-list",
  components: {
    ServiceRequestDetailModal: ServiceRequestDetailComponent,
    RatingDialog
  },
  data() {
    return {
      serviceRequests: [],
      total: 0,
      page: 1,
      loadingMore: false,
      equipmentList: [],
      serviceRequestService: null,
      equipmentService: null,
      loading: true,
      hasError: false,
      errorMessage: "",
      showDetailModal: false,
      showRatingDialog: false,
      selectedEquipmentDisplay: '',
      selectedLocationDisplay: '',
      selectedRequest: null,
      ratingValue: 0,
      filter: 'all'
    };
  },
  computed: {
    groupKeys() { return Object.keys(GROUPS); },
    counts() {
      const c = {};
      for (const k of this.groupKeys) c[k] = GROUPS[k] ? this.serviceRequests.filter(r => GROUPS[k].includes(r.status)).length : this.serviceRequests.length;
      return c;
    },
    visible() {
      const g = GROUPS[this.filter];
      return g ? this.serviceRequests.filter(r => g.includes(r.status)) : this.serviceRequests;
    }
  },
  methods: {
    when(date) { return formatWhen(date, this.$i18n.locale); },
    full(date) { return formatDateTime(date, this.$i18n.locale); },
    async loadRequests() {
      this.loading = true;
      this.hasError = false;

      try {
        const [requestsResponse, equipmentResponse] = await Promise.all([
          this.serviceRequestService.getAll({ page: 1, pageSize: 50 }),
          this.equipmentService.getAllEquipments()
        ]);
        this.page = 1;
        this.total = totalCount(requestsResponse.headers, (requestsResponse.data || []).length);

        // newest first: the API returns insertion order
        this.serviceRequests = this.serviceRequestService.mapServiceRequests(requestsResponse.data || [])
            .sort((a, b) => String(b.requestTime).localeCompare(String(a.requestTime)));
        this.equipmentList = equipmentResponse || [];
        this.loading = false;
      } catch (error) {
        console.error("Error loading data:", error);
        this.hasError = true;
        this.errorMessage = this.$t('service.error');
        this.loading = false;
      }
    },

    async loadMore() {
      if (this.loadingMore) return;
      this.loadingMore = true;
      try {
        const response = await this.serviceRequestService.getAll({ page: this.page + 1, pageSize: 50 });
        this.page += 1;
        this.total = totalCount(response.headers, this.total);
        this.serviceRequests = mergeById(this.serviceRequests, this.serviceRequestService.mapServiceRequests(response.data || []))
            .sort((a, b) => String(b.requestTime).localeCompare(String(a.requestTime)));
      } catch (error) {
        console.warn('Error loading more requests:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('service.error'), life: 4000 });
      } finally {
        this.loadingMore = false;
      }
    },

    getEquipmentDisplay(equipmentId) {
      const match = this.equipmentList.find(eq => String(eq.id) === String(equipmentId));
      return match ? `${match.name} (${match.code || this.$t('common.noCode')})` : `${this.$t('equipment.equipmentId')}: ${equipmentId}`;
    },

    getLocationDisplay(equipmentId) {
      if (!this.equipmentList || this.equipmentList.length === 0) {
        return this.$t('service.notSpecified');
      }
      const equipment = this.equipmentList.find(e => String(e.id) === String(equipmentId));
      return equipment?.location?.name || this.$t('service.notSpecified');
    },

    formatDate(date) {
      return formatDateTime(date, this.$i18n.locale) || this.$t('service.notScheduled');
    },

    viewRequestDetail(request) {
      this.selectedRequest = request;
      const equipment = this.equipmentList.find(e => String(e.id) === String(request.equipmentId));
      this.selectedEquipmentDisplay = this.getEquipmentDisplay(request.equipmentId);
      this.selectedLocationDisplay = this.getLocationDisplay(request.equipmentId);
      this.showDetailModal = true;
    },

    openNewRequestForm() {
      this.$router.push({ name: 'new-service-request' });
    },

    openRatingForm(request) {
      this.selectedRequest = request;
      this.ratingValue = request.customerFeedbackRating || 0;
      this.showRatingDialog = true;
    },

    cancelRequest(request) {
      this.$confirm.require({
        header: this.$t('service.cancelConfirmHeader'),
        message: this.$t('service.cancelConfirmMessage', { title: request.title }),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.$t('service.cancelConfirmAction'),
        rejectLabel: this.$t('service.cancelConfirmKeep'),
        acceptProps: { severity: 'danger' },
        accept: () => this.doCancel(request)
      });
    },

    async doCancel(request) {
      try {
        await this.serviceRequestService.cancelRequest(request.id);
        this.$toast.add({
          severity: 'success',
          summary: this.$t('common.success'),
          detail: this.$t('service.cancelSuccess'),
          life: 3000
        });
        this.loadRequests();
      } catch (error) {
        console.error('Error cancelling request:', error);
        if (handledGlobally(error)) return; // the shell already toasted and refreshed the page
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('service.cancelError'),
          life: 3000
        });
      }
    },

    async submitRating(rating) {
      try {
        await this.serviceRequestService.addFeedback(this.selectedRequest.id, rating);

        this.$toast.add({
          severity: 'success',
          summary: this.$t('client.rating.success'),
          detail: this.$t('client.rating.successMessage'),
          life: 3000
        });
        this.showRatingDialog = false;
        this.loadRequests();
      } catch (error) {
        console.error('Error submitting rating:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('client.rating.error'),
          detail: this.$t('client.rating.errorMessage'),
          life: 3000
        });
      }
    }
  },
  created() {
    this.serviceRequestService = new ServiceRequestService();
    this.equipmentService = new EquipmentService();
    this.loadRequests();
  }
};
</script>

<template>
  <div class="service-request-list">
    <op-page-header :title="$t('service.title')" :subtitle="$t('service.subtitle')">
      <pv-button :label="$t('service.newRequest')" icon="pi pi-plus" @click="openNewRequestForm" />
    </op-page-header>

    <op-loading-state v-if="loading" :label="$t('service.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadRequests" />
    <op-empty-state
        v-else-if="serviceRequests.length === 0"
        mascot="sleep"
        icon="pi pi-wrench"
        :title="$t('service.emptyTitle')"
        :message="$t('service.emptyMessage')">
      <pv-button :label="$t('service.newRequest')" icon="pi pi-plus" @click="openNewRequestForm" />
    </op-empty-state>

    <template v-else>
      <div class="op-seg" role="group" :aria-label="$t('service.filters.label')">
        <button v-for="k in groupKeys" :key="k" type="button" :aria-pressed="filter === k" @click="filter = k">
          {{ $t(`service.filters.${k}`) }} <span class="op-seg__n">{{ counts[k] }}</span>
        </button>
      </div>

      <op-empty-state
          v-if="visible.length === 0"
          mascot="search"
          icon="pi pi-search"
          :title="$t('service.filters.noneTitle')"
          :message="$t('service.filters.noneText')">
        <pv-button :label="$t('service.filters.showAll')" icon="pi pi-filter-slash" severity="secondary" outlined @click="filter = 'all'" />
      </op-empty-state>

      <transition-group v-else name="op-row" tag="ul" class="op-rows">
        <li v-for="req in visible" :key="req.id" class="op-row">
          <div class="op-row__main">
            <span class="op-row__title">{{ req.title }}</span>
            <span class="op-row__sub"><i class="pi pi-box" aria-hidden="true"></i> {{ getEquipmentDisplay(req.equipmentId) }}</span>
            <div class="op-row__chips">
              <op-status-badge kind="requestStatus" :value="req.status" />
              <op-status-badge kind="priority" :value="req.priority" />
              <span v-if="req.customerFeedbackRating" class="op-row__when"><i class="pi pi-star-fill" aria-hidden="true"></i> {{ req.customerFeedbackRating }} / 5</span>
            </div>
          </div>
          <div class="op-row__side">
            <time class="op-row__when" :datetime="req.requestTime" :title="full(req.requestTime)">{{ when(req.requestTime) }}</time>
            <pv-button
                v-if="req.status === 'resolved' && !req.customerFeedbackRating"
                :label="$t('client.rating.rateService')" icon="pi pi-star" size="small" @click="openRatingForm(req)" />
            <pv-button :label="$t('common.viewDetails')" size="small" severity="secondary" outlined @click="viewRequestDetail(req)" />
            <pv-button
                v-if="req.status === 'pending' || req.status === 'accepted'"
                :label="$t('service.cancel')" size="small" severity="danger" text @click="cancelRequest(req)" />
          </div>
        </li>
      </transition-group>
      <op-load-more :shown="serviceRequests.length" :total="total" :loading="loadingMore" @more="loadMore" />
    </template>

    <ServiceRequestDetailModal
        :visible="showDetailModal"
        :request="selectedRequest"
        :equipmentDisplay="selectedEquipmentDisplay"
        :locationDisplay="selectedLocationDisplay"
        @update:visible="showDetailModal = $event"
    />

    <RatingDialog
        :visible="showRatingDialog"
        :currentRating="ratingValue"
        @update:visible="showRatingDialog = $event"
        @rating-submitted="submitRating"
    />
  </div>
</template>

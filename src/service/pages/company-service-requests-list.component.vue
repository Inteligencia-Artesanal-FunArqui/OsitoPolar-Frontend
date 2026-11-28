<script>
import { totalCount } from "../../shared/api-contract.js";
import { ServiceRequestService } from '../services/service-request.service';
import { EquipmentService } from '../../equipment/services/equipment.service';
import { TechnicianService } from '../../field-operations/services/technician.service';
import CompanyServiceRequestCardComponent from '../components/service-request/company-service-request-card.component.vue';
import ServiceRequestDetailModal from '../../service/components/service-request/service-request-detail.component.vue';

const GROUPS = {
  all: null,
  pending: ['pending'],
  active: ['accepted', 'in_progress'],
  done: ['resolved', 'completed'],
  closed: ['rejected', 'cancelled']
};

export default {
  name: 'CompanyServiceRequestsList',
  components: {
    CompanyServiceRequestCard: CompanyServiceRequestCardComponent,
    ServiceRequestDetailModal
  },
  data() {
    return {
      serviceRequests: [],
      total: 0,
      page: 1,
      loadingMore: false,
      equipmentList: [],
      technicians: [],
      serviceRequestService: null,
      equipmentService: null,
      technicianService: null,
      loading: true,
      hasError: false,
      errorMessage: "",
      showDetailModal: false,
      selectedEquipmentDisplay: '',
      selectedLocationDisplay: '',
      selectedRequest: null,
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
    async loadRequestsAndTechnicians() {
      this.loading = true;
      this.hasError = false;
      try {
        const [requestsResponse, equipmentResponse, techniciansResponse] = await Promise.all([
          this.serviceRequestService.getAll({ page: 1, pageSize: 50 }),
          this.equipmentService.getAllEquipments(),
          this.technicianService.getAll({ pageSize: 200 })
        ]);
        this.page = 1;
        this.total = totalCount(requestsResponse.headers, requestsResponse.data.length);

        this.serviceRequests = this.serviceRequestService.mapServiceRequests(requestsResponse.data)
            .sort((a, b) => String(b.requestTime).localeCompare(String(a.requestTime))); // newest first
        this.equipmentList = equipmentResponse; // already Equipment[] (no axios wrapper)
        this.technicians = this.technicianService.mapTechnicians(techniciansResponse.data);

        this.loading = false;
      } catch (error) {
        console.error("Error loading data:", error);
        this.hasError = true;
        this.errorMessage = this.$t('service.loadError');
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
        this.serviceRequests = [...this.serviceRequests, ...this.serviceRequestService.mapServiceRequests(response.data)]
            .sort((a, b) => String(b.requestTime).localeCompare(String(a.requestTime)));
      } catch (error) {
        console.warn('Error loading more requests:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('service.loadError'), life: 4000 });
      } finally {
        this.loadingMore = false;
      }
    },
    getEquipmentDisplay(equipmentId) {
      const match = this.equipmentList.find(eq => String(eq.id) === String(equipmentId));
      return match ? `${match.name} (${match.code || this.$t('common.noCode')})` : `${this.$t('equipment.equipmentId')}: ${equipmentId}`;
    },
    viewRequestDetail(request) {
      this.selectedRequest = request;
      const equipment = this.equipmentList.find(e => String(e.id) === String(request.equipmentId));
      this.selectedEquipmentDisplay = this.getEquipmentDisplay(request.equipmentId);
      this.selectedLocationDisplay = equipment?.location?.name || this.$t('common.notSpecified');
      this.showDetailModal = true;
    }
  },
  created() {
    this.serviceRequestService = new ServiceRequestService();
    this.equipmentService = new EquipmentService();
    this.technicianService = new TechnicianService();
    this.loadRequestsAndTechnicians();
  }
};
</script>

<template>
  <div class="company-service-request-list">
    <op-page-header :title="$t('service.title')" :subtitle="$t('company.serviceRequests.subtitle')" />

    <op-loading-state v-if="loading" :label="$t('service.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadRequestsAndTechnicians" />
    <op-empty-state
        v-else-if="serviceRequests.length === 0"
        mascot="sleep"
        icon="pi pi-inbox"
        :title="$t('serviceRequests.noRequests')"
        :message="$t('company.serviceRequests.emptyMessage')" />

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
      <ul v-else class="op-rows">
        <CompanyServiceRequestCard
            v-for="req in visible"
            :key="req.id"
            :request="req"
            :equipmentDisplay="getEquipmentDisplay(req.equipmentId)"
            :locationDisplay="equipmentList.find(e => String(e.id) === String(req.equipmentId))?.location?.name || $t('common.notSpecified')"
            :allTechnicians="technicians"
            @request-updated="loadRequestsAndTechnicians"
            @view-detail="viewRequestDetail"
        />
      </ul>
      <op-load-more :shown="serviceRequests.length" :total="total" :loading="loadingMore" @more="loadMore" />
    </template>

    <ServiceRequestDetailModal
        :visible="showDetailModal"
        :request="selectedRequest"
        :equipmentDisplay="selectedEquipmentDisplay"
        :locationDisplay="selectedLocationDisplay"
        @update:visible="showDetailModal = $event"
    />
  </div>
</template>

<script>
import { formatDateTime, formatWhen } from "../../shared/format.js";
import { totalCount, mergeById } from "../../shared/api-contract.js";
import { WorkOrderService } from "../services/work-order.service.js";
import { EquipmentService } from "../../equipment/services/equipment.service.js";
import { TechnicianService} from "../services/technician.service.js";
import WorkOrderDetailComponent from "../components/work-order.detail.component.vue";
import { ServiceRequestService } from "../../service/services/service-request.service.js";

export default {
  name: "work-order-list",
  components: {
    WorkOrderDetailModal: WorkOrderDetailComponent,
  },
  data() {
    return {
      workOrders: [],
      total: 0,
      page: 1,
      loadingMore: false,
      equipmentList: [],
      technicianList: [],
      serviceRequestList: [],
      workOrderService: null,
      equipmentService: null,
      technicianService: null,
      serviceRequestService: null,
      loading: true,
      hasError: false,
      errorMessage: "",
      showDetailModal: false,
      selectedWorkOrder: null,
      selectedEquipmentDisplay: '',
      selectedLocationDisplay: '',
      selectedTechnicianDisplay: '',
      selectedServiceRequestOrderNumber: ''
    };
  },
  methods: {
    async loadMore() {
      if (this.loadingMore) return;
      this.loadingMore = true;
      try {
        const response = await this.workOrderService.getAll({ page: this.page + 1, pageSize: 50 });
        this.page += 1;
        this.total = totalCount(response.headers, this.total);
        this.workOrders = mergeById(this.workOrders, this.workOrderService.mapWorkOrders(response.data))
          .sort((a, b) => String(b.creationTime).localeCompare(String(a.creationTime)));
      } catch (error) {
        console.warn('Error loading more work orders:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('workOrders.errorLoadingData'), life: 4000 });
      } finally {
        this.loadingMore = false;
      }
    },
    async loadWorkOrders() {
      this.loading = true;
      this.hasError = false;

      try {
        const [workOrdersResponse, equipmentResponse, technicianResponse, serviceRequestResponse] = await Promise.all([
          this.workOrderService.getAll({ page: 1, pageSize: 50 }),
          this.equipmentService.getAllEquipments(),
          this.technicianService.getAll({ pageSize: 200 }),
          this.serviceRequestService.getAll({ pageSize: 200 })
        ]);
        this.page = 1;
        this.total = totalCount(workOrdersResponse.headers, workOrdersResponse.data.length);

        this.workOrders = this.workOrderService.mapWorkOrders(workOrdersResponse.data)
          .sort((a, b) => String(b.creationTime).localeCompare(String(a.creationTime))); // newest first
        this.equipmentList = equipmentResponse; // already Equipment[]
        this.technicianList = this.technicianService.mapTechnicians(technicianResponse.data);
        this.serviceRequestList = this.serviceRequestService.mapServiceRequests(serviceRequestResponse.data);

        this.loading = false;
      } catch (error) {
        console.error("Error loading data:", error);
        this.hasError = true;
        this.errorMessage = this.$t('workOrders.errorLoadingData');
        this.loading = false;
      }
    },

    getEquipmentDisplay(equipmentId) {
      const match = this.equipmentList.find(eq => String(eq.id) === String(equipmentId));
      return match ? `${match.name} (${match.code || this.$t('workOrders.noCode')})` : `${this.$t('equipment.equipmentId')}: ${equipmentId}`;
    },

    getTechnicianDisplay(technicianId) {
      if (!technicianId) return this.$t('technicians.notAssigned');
      const match = this.technicianList.find(tech => String(tech.id) === String(technicianId));
      return match ? match.name : `${this.$t('technicians.technicianId')}: ${technicianId}`;
    },

    getLocationDisplay(equipmentId) {
      const match = this.equipmentList.find(eq => String(eq.id) === String(equipmentId));
      return match?.location?.name || this.$t('workOrders.notSpecified');
    },

    getServiceRequestOrderNumber(serviceRequestId) {
      if (!serviceRequestId) return this.$t('workOrders.notFromServiceRequest');
      const match = this.serviceRequestList.find(sr => String(sr.id) === String(serviceRequestId));
      return match ? `#${match.orderNumber}` : `${this.$t('service.requestId')}: ${serviceRequestId}`;
    },

    when(date) { return formatWhen(date, this.$i18n.locale); },
    formatDate(date) {
      return formatDateTime(date, this.$i18n.locale) || this.$t('workOrders.notScheduled');
    },

    viewWorkOrderDetail(workOrder) {
      this.selectedWorkOrder = workOrder;
      this.selectedEquipmentDisplay = this.getEquipmentDisplay(workOrder.equipmentId);
      this.selectedLocationDisplay = this.getLocationDisplay(workOrder.equipmentId);
      this.selectedTechnicianDisplay = this.getTechnicianDisplay(workOrder.assignedTechnicianId);
      this.selectedServiceRequestOrderNumber = this.getServiceRequestOrderNumber(workOrder.serviceRequestId);
      this.showDetailModal = true;
    },

    openNewWorkOrderForm() {
      this.$router.push({ name: 'new-work-order' });
    },
  },
  created() {
    this.workOrderService = new WorkOrderService();
    this.equipmentService = new EquipmentService();
    this.technicianService = new TechnicianService();
    this.serviceRequestService = new ServiceRequestService();
    this.loadWorkOrders();
  }
};
</script>

<template>
  <div class="work-order-list">
    <op-page-header :title="$t('workOrders.title')" :subtitle="$t('workOrders.subtitle')">
      <pv-button :label="$t('workOrders.newWorkOrder')" icon="pi pi-plus" @click="openNewWorkOrderForm" />
    </op-page-header>

    <op-loading-state v-if="loading" :label="$t('workOrders.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadWorkOrders" />
    <op-empty-state
        v-else-if="workOrders.length === 0"
        mascot="sleep"
        icon="pi pi-clipboard"
        :title="$t('workOrders.emptyTitle')"
        :message="$t('workOrders.emptyMessage')">
      <pv-button :label="$t('workOrders.newWorkOrder')" icon="pi pi-plus" @click="openNewWorkOrderForm" />
    </op-empty-state>

    <transition-group v-else name="op-row" tag="ul" class="op-rows">
      <li v-for="wo in workOrders" :key="wo.id" class="op-row">
        <div class="op-row__main">
          <span class="op-row__title">{{ wo.title || wo.workOrderNumber }}</span>
          <span class="op-row__sub">{{ wo.workOrderNumber }} · {{ getEquipmentDisplay(wo.equipmentId) }}</span>
          <span class="op-row__sub"><i class="pi pi-user" aria-hidden="true"></i> {{ getTechnicianDisplay(wo.assignedTechnicianId) }}</span>
          <div class="op-row__chips">
            <op-status-badge kind="workOrderStatus" :value="wo.status" />
            <op-status-badge kind="priority" :value="wo.priority" />
          </div>
        </div>
        <div class="op-row__side">
          <time class="op-row__when" :datetime="wo.scheduledDate || wo.creationTime" :title="formatDate(wo.scheduledDate || wo.creationTime)">
            <i class="pi pi-calendar" aria-hidden="true"></i> {{ when(wo.scheduledDate || wo.creationTime) }}
          </time>
          <pv-button :label="$t('common.viewDetails')" size="small" severity="secondary" outlined @click="viewWorkOrderDetail(wo)" />
        </div>
      </li>
    </transition-group>
    <op-load-more v-if="!loading && !hasError" :shown="workOrders.length" :total="total" :loading="loadingMore" @more="loadMore" />

    <WorkOrderDetailModal
        :visible="showDetailModal"
        :workOrder="selectedWorkOrder"
        :equipmentDisplay="selectedEquipmentDisplay"
        :locationDisplay="selectedLocationDisplay"
        :technicianDisplay="selectedTechnicianDisplay"
        :serviceRequestOrderNumber="selectedServiceRequestOrderNumber"
        @update:visible="showDetailModal = $event"
    />
  </div>
</template>

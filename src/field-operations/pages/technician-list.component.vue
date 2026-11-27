<script>
import { problemMessage, totalCount, mergeById } from '../../shared/api-contract.js';
import { TechnicianService } from "../services/technician.service.js";
import TechnicianDetailComponent from "../components/technician-detail.component.vue";
import TechnicianFormDialog from "../components/technician-form-dialog.component.vue";
import { Technician } from '../models/technician.entity.js';

export default {
  name: "technician-list",
  components: {
    TechnicianDetailModal: TechnicianDetailComponent,
    TechnicianFormDialog,
  },
  data() {
    return {
      technicians: [],
      total: 0,
      page: 1,
      loadingMore: false,
      technicianService: null,
      loading: true,
      hasError: false,
      errorMessage: "",
      showDetailModal: false,
      selectedTechnician: null,
      showFormDialog: false,
      editingTechnician: null,
    };
  },
  methods: {
    async loadTechnicians() {
      this.loading = true;
      this.hasError = false;

      try {
        const response = await this.technicianService.getAll({ page: 1, pageSize: 50 });
        this.technicians = response.data.map(item => new Technician(item));
        this.page = 1;
        this.total = totalCount(response.headers, this.technicians.length);
        this.loading = false;
      } catch (error) {
        console.error("Error loading technicians:", error);
        this.hasError = true;
        this.errorMessage = this.$t('common.errorLoadingData');
        this.loading = false;
      }
    },

    async loadMore() {
      if (this.loadingMore) return;
      this.loadingMore = true;
      try {
        const response = await this.technicianService.getAll({ page: this.page + 1, pageSize: 50 });
        this.page += 1;
        this.total = totalCount(response.headers, this.total);
        this.technicians = mergeById(this.technicians, response.data.map(item => new Technician(item)));
      } catch (error) {
        console.warn('Error loading more technicians:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('common.errorLoadingData'), life: 4000 });
      } finally {
        this.loadingMore = false;
      }
    },

    openCreate() {
      this.editingTechnician = null;
      this.showFormDialog = true;
    },

    openEdit(technician) {
      this.editingTechnician = technician;
      this.showFormDialog = true;
    },

    confirmDelete(technician) {
      this.$confirm.require({
        message: this.$t('technicians.confirmDelete', { name: technician.name }),
        header: this.$t('technicians.confirmDeleteHeader'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.$t('technicians.deleteAction'),
        rejectLabel: this.$t('technicians.keep'),
        acceptProps: { severity: 'danger' },
        accept: async () => {
          try {
            await this.technicianService.deleteTechnician(technician.id);
            this.technicians = this.technicians.filter(t => t.id !== technician.id);
            this.$toast.add({ severity: 'success', summary: this.$t('technicians.deletedTitle'), detail: this.$t('technicians.deletedDetail', { name: technician.name }), life: 3500 });
          } catch (error) {
            this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: problemMessage(error, this.$t), life: 5000 });
          }
        }
      });
    },

    onSaved() {
      // reload so ids / defaults assigned by the API are what the cards show
      this.loadTechnicians();
    },

    viewTechnicianDetail(technician) {
      this.selectedTechnician = technician;
      this.showDetailModal = true;
    }
  },
  created() {
    this.technicianService = new TechnicianService();
    this.loadTechnicians();
  }
};
</script>

<template>
  <div class="technician-list-container">
    <op-page-header :title="$t('technicians.title')" :subtitle="$t('technicians.subtitle')">
      <pv-button :label="$t('technicians.newTechnician')" icon="pi pi-plus" @click="openCreate" />
    </op-page-header>

    <op-loading-state v-if="loading" :label="$t('technicians.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadTechnicians" />
    <op-empty-state
        v-else-if="technicians.length === 0"
        mascot="sleep"
        icon="pi pi-users"
        :title="$t('technicians.noTechnicians')"
        :message="$t('technicians.emptyMessage')">
      <pv-button :label="$t('technicians.newTechnician')" icon="pi pi-plus" @click="openCreate" />
    </op-empty-state>

    <transition-group v-else name="op-row" tag="ul" class="op-rows">
      <li v-for="tech in technicians" :key="tech.id" class="op-row">
        <div class="op-row__main">
          <span class="op-row__title">{{ tech.name }}</span>
          <span class="op-row__sub">{{ tech.specialization }}</span>
          <span class="op-row__sub tech-contact">
            <span><i class="pi pi-phone" aria-hidden="true"></i> {{ tech.phone }}</span>
            <span class="tech-email"><i class="pi pi-at" aria-hidden="true"></i> {{ tech.email }}</span>
          </span>
          <div class="op-row__chips">
            <op-status-badge kind="availability" :value="tech.availability" />
            <span class="op-row__when"><i class="pi pi-star-fill" aria-hidden="true"></i> {{ tech.getAverageRating() }}</span>
          </div>
        </div>
        <div class="op-row__side">
          <pv-button :label="$t('technicians.detailsAction')" size="small" severity="secondary" outlined @click="viewTechnicianDetail(tech)" />
          <pv-button icon="pi pi-pencil" :label="$t('technicians.edit')" size="small" severity="secondary" text @click="openEdit(tech)" />
          <pv-button icon="pi pi-trash" :label="$t('technicians.delete')" size="small" severity="danger" text @click="confirmDelete(tech)" />
        </div>
      </li>
    </transition-group>
    <op-load-more v-if="!loading && !hasError" :shown="technicians.length" :total="total" :loading="loadingMore" @more="loadMore" />

    <TechnicianFormDialog
        v-model:visible="showFormDialog"
        :technician="editingTechnician"
        @saved="onSaved"
    />

    <TechnicianDetailModal
        :visible="showDetailModal"
        :technician="selectedTechnician"
        @update:visible="showDetailModal = $event"
    />
  </div>
</template>

<style scoped>
.tech-contact { display: flex; flex-wrap: wrap; gap: var(--op-space-1) var(--op-space-4); }
.tech-email { overflow-wrap: anywhere; }
</style>

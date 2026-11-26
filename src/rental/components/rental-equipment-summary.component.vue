<script>
import { RentalCatalogService } from '../services/rental-catalog.service.js';

export default {
  name: 'rental-equipment-summary',
  props: {
    equipmentId: {
      type: String,
      required: true
    },
    equipmentData: {
      type: Object,
      default: null
    }
  },
  data() {
    return {
      equipment: null,
      loading: true,
      catalogService: null
    };
  },
  created() {
    this.catalogService = new RentalCatalogService();


    if (this.equipmentData) {
      this.equipment = this.equipmentData;
      this.loading = false;
      this.$emit('equipment-loaded', this.equipment);
    } else {

      this.loadEquipment();
    }
  },
  methods: {
    async loadEquipment() {
      try {
        this.loading = true;
        const response = await this.catalogService.getRentalEquipmentById(this.equipmentId);
        this.equipment = response.data;
        this.$emit('equipment-loaded', this.equipment);
      } catch (error) {
        console.error('Error loading equipment:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('rental.loadEquipmentError'),
          life: 3000
        });
      } finally {
        this.loading = false;
      }
    }
  }
}
</script>

<template>
  <div class="equipment-card">
    <h2 class="card-title">{{ $t('rental.summary.selectedEquipment') }}</h2>

    <op-loading-state v-if="loading" inline :label="$t('rental.summary.loading')" />

    <div v-else-if="equipment" class="equipment-details">
      <div class="equipment-image">
        <img v-if="equipment.imageUrl" :src="equipment.imageUrl" :alt="equipment.name" />
        <i v-else class="pi pi-box equipment-ph" aria-hidden="true"></i>
      </div>
      <div class="equipment-info">
        <h3>{{ equipment.name }}</h3>
        <p class="model">{{ equipment.model }}</p>
        <div class="price-badge">
          <span class="price">${{ equipment.monthlyPrice }}</span>
          <span class="period">/ {{ $t('rental.perMonth') }}</span>
        </div>
        <div class="availability">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <span>{{ $t('rental.unitsAvailable', { count: equipment.stock }, equipment.stock) }}</span>
        </div>
        <p class="description">{{ equipment.description }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.equipment-card {
  background: var(--op-surface);
  border-radius: var(--op-radius-lg);
  box-shadow: var(--op-clay-2);
  border: 1px solid var(--op-border-strong);
  padding: var(--op-space-6);
}
.card-title { margin: 0 0 var(--op-space-4); font-size: 1.15rem; color: var(--op-text-strong); }
.equipment-details { display: flex; gap: var(--op-space-5); align-items: center; }
.equipment-image { flex-shrink: 0; width: 140px; height: 120px; display: grid; place-items: center; background: var(--op-clay-tint); border-radius: var(--op-radius-md); }
.equipment-image img { width: 100%; height: 100%; object-fit: contain; padding: var(--op-space-2); }
.equipment-ph { font-size: 2.5rem; color: var(--op-brand); opacity: 0.4; }
.equipment-info h3 { margin: 0 0 0.25rem; color: var(--op-text-strong); font-size: 1.3rem; }
.model { color: var(--op-text-muted); margin: 0 0 var(--op-space-3); font-size: 0.95rem; }
.price-badge { display: inline-flex; align-items: baseline; gap: 0.25rem; margin-bottom: var(--op-space-2); font-variant-numeric: tabular-nums; color: var(--op-text-strong); }
.price { font-size: 1.4rem; font-weight: 800; }
.period { font-size: 0.9rem; color: var(--op-text-muted); font-weight: 600; }
.availability { display: flex; align-items: center; gap: var(--op-space-2); color: var(--op-success-text); font-size: 0.9rem; font-weight: 700; margin-bottom: var(--op-space-2); }
.description { color: var(--op-text-muted); font-size: 0.9rem; line-height: 1.5; margin: 0; max-width: 65ch; }
@media (max-width: 768px) {
  .equipment-card { padding: var(--op-space-4); }
  .equipment-details { flex-direction: column; text-align: center; }
}
</style>

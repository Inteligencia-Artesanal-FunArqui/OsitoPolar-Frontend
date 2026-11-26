<script>
import { isInStock } from '../stock.js';

export default {
  name: 'rental-equipment-card',
  props: {
    equipment: {
      type: Object,
      required: true
    }
  },
  computed: {
    equipmentImage() {
      return this.equipment.imageUrl || '';
    },
    inStock() {
      return isInStock(this.equipment.stock);
    }
  },
  emits: ['request-rental'],
  methods: {
    handleRequestRental() {
      // the catalog page owns navigation to the checkout
      this.$emit('request-rental', this.equipment);
    }
  }
}
</script>

<template>
  <article class="rental-card">
    <div class="rental-card-image">
      <img v-if="equipmentImage" :src="equipmentImage" :alt="equipment.name" />
      <i v-else class="pi pi-box rental-card-placeholder" aria-hidden="true"></i>
      <span class="availability-chip" :class="inStock ? 'is-in' : 'is-out'">
        <i :class="inStock ? 'pi pi-check-circle' : 'pi pi-minus-circle'" aria-hidden="true"></i>
        {{ inStock ? $t('rental.catalog.available') : $t('rental.catalog.unavailable') }}
      </span>
    </div>

    <div class="rental-card-content">
      <h3 class="equipment-name">{{ equipment.name }}</h3>
      <p class="equipment-model">{{ equipment.model }}</p>

      <p class="price-section">
        <span class="price-label">{{ $t('rental.catalog.from') }}</span>
        <span class="price-value">
          <span class="price-amount">{{ equipment.currency }}{{ equipment.monthlyPrice }}</span>
          <span class="price-unit">/ {{ $t('rental.perMonth') }}</span>
        </span>
      </p>

      <pv-button
          :label="$t('rental.catalog.request')"
          @click="handleRequestRental"
          class="request-button"
          :disabled="!inStock"
      />
    </div>
  </article>
</template>

<style scoped>
.rental-card {
  background: var(--op-surface);
  border-radius: var(--op-radius-lg);
  overflow: hidden;
  box-shadow: var(--op-clay-1);
  border: 1px solid var(--op-border-strong);
  transition: transform var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}
@media (hover: hover) {
  .rental-card:hover { transform: translateY(-2px); box-shadow: var(--op-clay-2); }
}

/* one neutral clay tint behind every illustration: no per-item colour */
.rental-card-image {
  position: relative;
  height: 180px;
  background: var(--op-clay-tint);
  display: grid;
  place-items: center;
}
.rental-card-image img { width: 100%; height: 100%; object-fit: contain; padding: var(--op-space-3); }

.availability-chip {
  position: absolute; top: var(--op-space-3); right: var(--op-space-3);
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.2rem 0.65rem; border-radius: var(--op-radius-pill);
  font-size: 0.78rem; font-weight: 700;
}
.availability-chip.is-in { background: var(--op-success-soft); color: var(--op-success-text); border: 1px solid var(--op-success-border); }
.availability-chip.is-out { background: var(--op-surface); color: var(--op-text); border: 1px solid var(--op-border-strong); }

.rental-card-content { padding: var(--op-space-5); }
.equipment-name { font-size: 1.1rem; font-weight: 700; color: var(--op-text-strong); margin: 0 0 0.25rem; }
.equipment-model { font-size: 0.9rem; color: var(--op-text-muted); margin: 0 0 var(--op-space-4); }

.price-section { display: flex; align-items: baseline; gap: var(--op-space-2); margin: 0 0 var(--op-space-4); flex-wrap: wrap; }
.price-label { font-size: 0.8rem; color: var(--op-text-muted); }
.price-value { display: inline-flex; align-items: baseline; gap: 0.3rem; font-variant-numeric: tabular-nums; }
.price-amount { font-size: 1.5rem; font-weight: 800; color: var(--op-text-strong); }
.price-unit { font-size: 0.85rem; color: var(--op-text-muted); font-weight: 600; }

.request-button { width: 100%; }
.rental-card-placeholder { font-size: 3rem; color: var(--op-brand); opacity: 0.4; }
</style>

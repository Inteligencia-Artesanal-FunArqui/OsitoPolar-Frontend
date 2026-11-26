<script>
import { RentalPricingService } from '../services/rental-pricing.service.js';

export default {
  name: 'rental-configuration-form',
  props: {
    equipment: {
      type: Object,
      default: null
    }
  },
  data() {
    return {
      rentalMonths: 1,
      quantity: 1,
      deliveryAddress: '',
      preferredDate: null,
      notes: '',
      discounts: [] // tiers of this item (GET /rentalPricing), shown next to each period
    };
  },
  computed: {
    monthOptions() {
      if (!this.equipment) return [];
      const maxMonths = Math.max(24, this.equipment.minimumRentalPeriod || 1);
      const min = this.equipment.minimumRentalPeriod || 1; // shorter periods are rejected by the request validation
      return Array.from({ length: maxMonths }, (_, i) => i + 1).filter(months => months >= min).map(months => ({
        value: months,
        label: `${months} ${this.$t('rental.configuration.month', months)}` + (this.discountFor(months) ? ` (-${this.discountFor(months)}%)` : '')
      }));
    },

    quantityOptions() {
      if (!this.equipment) return [];
      const maxQty = Math.min(this.equipment.stock || 10, 10);
      return Array.from({ length: maxQty }, (_, i) => {
        const quantity = i + 1;
        return {
          value: quantity,
          label: `${quantity} ${this.$t('rental.configuration.unit', quantity)}`
        };
      });
    },
    minDate() {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow;
    },
    minDateIso() {
      return this.toIsoDay(this.minDate);
    },
    preferredDateIso() {
      return this.preferredDate ? this.toIsoDay(this.preferredDate) : '';
    }
  },
  watch: {
    rentalMonths() {
      this.emitConfiguration();
    },
    quantity() {
      this.emitConfiguration();
    },
    deliveryAddress() {
      this.emitConfiguration();
    },
    preferredDate() {
      this.emitConfiguration();
    },
    notes() {
      this.emitConfiguration();
    }
  },
  methods: {
    discountFor(months) {
      return new RentalPricingService().getApplicableDiscount(months, this.discounts);
    },

    async loadDiscounts() {
      try {
        const response = await new RentalPricingService().getRentalPricing(this.equipment.id);
        this.discounts = response.data[0]?.discounts || [];
      } catch (error) {
        console.error('Error loading discount tiers:', error);
      }
    },

    toIsoDay(date) {
      const pad = n => String(n).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    },

    onDateInput(event) {
      const value = event.target.value; // yyyy-mm-dd, local midnight to avoid a UTC day shift
      this.preferredDate = value ? new Date(`${value}T00:00:00`) : null;
    },

    emitConfiguration() {
      this.$emit('configuration-change', {
        rentalMonths: this.rentalMonths,
        quantity: this.quantity,
        deliveryAddress: this.deliveryAddress,
        preferredDate: this.preferredDate,
        notes: this.notes
      });
    }
  },
  mounted() {
    // start at the minimum rental period and publish the initial configuration so pricing is computed right away
    this.rentalMonths = this.equipment?.minimumRentalPeriod || 1;
    this.emitConfiguration();
    if (this.equipment) this.loadDiscounts();
  }
}
</script>

<template>
  <section class="config-card" aria-labelledby="config-heading">
    <h2 id="config-heading" class="config-title">{{ $t('rental.configuration.title') }}</h2>

    <div class="form-grid">
      <div class="op-field">
        <label for="rental-months">{{ $t('rental.configuration.period') }}</label>
        <select id="rental-months" v-model.number="rentalMonths">
          <option v-for="option in monthOptions.slice(0, 12)" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </div>

      <div class="op-field">
        <label for="rental-qty">{{ $t('rental.configuration.quantity') }}</label>
        <select id="rental-qty" v-model.number="quantity">
          <option v-for="option in quantityOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </div>

      <div class="op-field full-width">
        <label for="rental-start-date">{{ $t('rental.configuration.startDate') }}</label>
        <input id="rental-start-date" type="date" :min="minDateIso" :value="preferredDateIso" @input="onDateInput" />
      </div>

      <div class="op-field full-width">
        <label for="rental-address">{{ $t('rental.configuration.deliveryAddress') }}</label>
        <textarea id="rental-address" v-model="deliveryAddress" rows="3" required
                  :placeholder="$t('rental.configuration.addressPlaceholder')"></textarea>
      </div>

      <div class="op-field full-width">
        <label for="rental-notes">{{ $t('rental.configuration.notes') }}</label>
        <textarea id="rental-notes" v-model="notes" rows="2" :placeholder="$t('rental.configuration.notesPlaceholder')"></textarea>
      </div>
    </div>
  </section>
</template>

<style scoped>
.config-card {
  background: var(--op-surface);
  border-radius: var(--op-radius-lg);
  box-shadow: var(--op-clay-2);
  border: 1px solid var(--op-border-strong);
  padding: var(--op-space-6);
}
.config-title { margin: 0 0 var(--op-space-5); font-size: 1.15rem; color: var(--op-text-strong); }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--op-space-5); }
.full-width { grid-column: span 2; }
@media (max-width: 768px) {
  .config-card { padding: var(--op-space-4); }
  .form-grid { grid-template-columns: 1fr; gap: var(--op-space-4); }
  .full-width { grid-column: span 1; }
}
</style>

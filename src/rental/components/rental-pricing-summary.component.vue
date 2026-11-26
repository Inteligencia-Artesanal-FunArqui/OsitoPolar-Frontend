<script>
import { RentalPricingService } from '../services/rental-pricing.service.js';
import { RentalRequestService } from '../services/rental-request.service.js';
import { RentalPaymentService } from '../services/rental-payment.service.js';
import { useAuthStore } from '../../iam/store/auth.store.js';

export default {
  name: 'rental-pricing-summary',
  props: {
    equipment: {
      type: Object,
      default: null
    },
    configuration: {
      type: Object,
      default: null
    }
  },
  data() {
    return {
      pricing: null,
      monthlyTotal: 0,
      setupTotal: 0,
      firstPayment: 0,
      isSubmitting: false,

      // created here (not in created()): the immediate `equipment` watcher runs before created()
      pricingService: new RentalPricingService(),
      requestService: new RentalRequestService(),
      paymentService: new RentalPaymentService()
    };
  },
  computed: {
    // demo builds store the request locally; nothing is charged
    isDemo() {
      return import.meta.env.VITE_DEMO_MODE === 'true';
    },

    discountPercentage() {
      if (!this.pricing?.discounts || !this.configuration?.rentalMonths || this.configuration.rentalMonths < 3) return 0;
      return this.pricingService.getApplicableDiscount(this.configuration.rentalMonths, this.pricing.discounts);
    },

    originalMonthlyPrice() {
      if (!this.pricing || !this.configuration) return 0;
      return this.pricing.baseMonthlyPrice * this.configuration.quantity;
    },

    canSubmit() {
      return this.configuration?.deliveryAddress?.trim() &&
          this.configuration?.preferredDate &&
          !this.isSubmitting;
    }
  },
  watch: {
    equipment: {
      immediate: true,
      handler() {
        if (this.equipment) {
          this.loadPricing();
        }
      }
    },
    configuration: {
      deep: true,
      handler() {
        if (this.configuration && this.pricing) {
          this.calculateTotals();
        }
      }
    }
  },
  methods: {
    async loadPricing() {
      try {
        const response = await this.pricingService.getRentalPricing(this.equipment.id);
        this.pricing = response.data[0];
        if (this.configuration) {
          this.calculateTotals();
        }
      } catch (error) {
        console.error('Error loading pricing:', error);
      }
    },

    calculateTotals() {
      if (!this.pricing || !this.configuration) return;

      const discount = this.pricingService.getApplicableDiscount(
          this.configuration.rentalMonths,
          this.pricing.discounts || []
      );

      const baseMonthly = this.pricing.baseMonthlyPrice * this.configuration.quantity;
      this.monthlyTotal = this.pricingService.calculateDiscountedPrice(baseMonthly, discount);

      this.setupTotal = (this.pricing.setupFee + this.pricing.deliveryFee) * this.configuration.quantity;
      this.firstPayment = this.monthlyTotal + this.setupTotal;

      this.$emit('pricing-update', {
        monthlyTotal: this.monthlyTotal,
        setupTotal: this.setupTotal,
        firstPayment: this.firstPayment,
        discountPercentage: this.discountPercentage
      });
    },

    async submitCheckout() {
      if (!this.canSubmit) {
        this.showValidationErrors();
        return;
      }

      try {
        this.isSubmitting = true;

        const requestData = {
          userId: useAuthStore().user?.id ?? 1, // pinia store (there is no Vuex $store here)
          rentalEquipmentId: this.equipment.id,
          quantity: this.configuration.quantity,
          rentalPeriodMonths: this.configuration.rentalMonths,
          deliveryAddress: this.configuration.deliveryAddress,
          preferredStartDate: this.configuration.preferredDate.toISOString(),
          notes: this.configuration.notes || '',
          totalMonthlyPrice: this.monthlyTotal,
          totalSetupCost: this.setupTotal,
          status: 'draft'
        };

        // 1. Create rental request
        const response = await this.requestService.createRentalRequest(requestData);

        if (response.data.id) {
          // 2. Submit request for approval
          await this.requestService.submitRentalRequest(response.data.id);

          // 3. Get Stripe checkout URL from C# backend
          const checkoutResponse = await this.paymentService.getCheckoutUrl(response.data.id);

          // 4. Redirect to Stripe hosted checkout
          if (checkoutResponse.data.checkoutUrl && checkoutResponse.data.checkoutUrl !== '#payment-simulation') {
            window.location.href = checkoutResponse.data.checkoutUrl;
          } else {
            // For demo purposes, show success message
            this.$toast.add({
              severity: 'success',
              summary: this.$t('rental.summary.sentTitle'),
              detail: this.$t('rental.summary.sentDetail'),
              life: 5000
            });

            this.$emit('checkout-submit', response.data);
          }
        }
      } catch (error) {
        console.error('Error submitting rental request:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('rental.summary.submitError'),
          life: 3000
        });
      } finally {
        this.isSubmitting = false;
      }
    },

    showValidationErrors() {
      if (!this.configuration?.deliveryAddress?.trim()) {
        this.$toast.add({
          severity: 'warn',
          summary: this.$t('rental.summary.requiredTitle'),
          detail: this.$t('rental.summary.requiredAddress'),
          life: 3000
        });
        return;
      }

      if (!this.configuration?.preferredDate) {
        this.$toast.add({
          severity: 'warn',
          summary: this.$t('rental.summary.requiredTitle'),
          detail: this.$t('rental.summary.requiredDate'),
          life: 3000
        });
        return;
      }
    }
  }
}
</script>

<template>
  <div class="summary-card">
    <div class="card-header">
      <h2>{{ $t('rental.summary.costSummary') }}</h2>
    </div>

    <div class="price-breakdown">
      <div class="price-item">
        <span>{{ $t('rental.summary.monthlyRent') }}</span>
        <div class="price-value">
              <span v-if="discountPercentage > 0" class="original-price">
             ${{ originalMonthlyPrice.toFixed(2) }}
          </span>
          <span class="current-price">${{ monthlyTotal.toFixed(2) }}</span>
        </div>
      </div>

      <div class="price-item">
        <span>{{ $t('rental.summary.setupAndDelivery') }}</span>
        <span class="price-value current-price">${{ setupTotal.toFixed(2) }}</span>
      </div>

      <div v-if="discountPercentage > 0" class="discount-applied">
        <i class="pi pi-tag" aria-hidden="true"></i>
        <span>{{ $t('rental.summary.discount') }} {{ discountPercentage }}%</span>
      </div>

      <div class="price-divider"></div>

      <div class="price-item total">
        <span>{{ $t('rental.summary.firstMonthTotal') }}</span>
        <span class="price-value total-price">${{ firstPayment.toFixed(2) }}</span>
      </div>
    </div>

    <div class="payment-info">
      <div class="info-badge">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>{{ $t('rental.summary.monthlyCharge', { amount: monthlyTotal.toFixed(2) }) }}</span>
      </div>
    </div>

    <button
        @click="submitCheckout"
        :disabled="!canSubmit"
        class="proceed-button"
    >
      <span v-if="isSubmitting">{{ $t('rental.summary.processing') }}</span>
      <span v-else>{{ $t('rental.summary.proceedToPayment') }}</span>
      <i v-if="!isSubmitting" class="pi pi-arrow-right" aria-hidden="true"></i>
      <div v-else class="button-spinner"></div>
    </button>
  </div>
</template>

<style scoped>
.demo-note { margin-top: 0.75rem; font-size: 0.85rem; color: var(--op-text-muted); display: flex; gap: 0.5rem; align-items: flex-start; }
.summary-card {
  background: var(--op-surface);
  border-radius: 16px;
  box-shadow: var(--op-clay-2);
  border: 1px solid var(--op-border-strong);
  overflow: hidden;
}

.card-header {
  background: var(--op-brand);
  color: var(--op-on-primary);
  padding: 1.5rem 2rem;
}

.card-header h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}

.price-breakdown {
  padding: 2rem;
}

.price-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;
  border-bottom: 1px solid var(--op-border);
}

.price-item:last-child {
  border-bottom: none;
}

.price-value {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}

.original-price {
  font-size: 0.85rem;
  color: var(--op-text-muted);
  text-decoration: line-through;
}

.current-price {
  font-weight: 600;
  color: var(--op-text);
}

.discount-applied {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--op-success);
  font-size: 0.9rem;
  font-weight: 500;
  padding: 0.75rem 0;
}

.price-divider {
  border-top: 2px solid var(--op-border);
  margin: 1rem 0;
}

.price-item.total {
  font-size: 1.1rem;
  font-weight: 600;
  padding-top: 1rem;
}

.total-price {
  font-size: 1.5rem;
  color: var(--op-brand);
  font-weight: 700;
}

.payment-info {
  padding: 0 2rem 2rem;
}

.info-badge {
  background: var(--op-clay-tint);
  border: 1px solid var(--op-info-border);
  border-radius: 12px;
  padding: 1rem;
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
}

.info-badge i {
  color: var(--op-brand);
  margin-top: 0.125rem;
  flex-shrink: 0;
}

.info-badge span {
  font-size: 0.9rem;
  color: var(--op-text);
  line-height: 1.4;
}

.proceed-button {
  width: 100%;
  background: var(--op-success);
  color: var(--op-on-primary);
  border: none;
  padding: 1rem 2rem;
  border-radius: 12px;
  font-size: 1.1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin: 0 2rem 2rem;
  box-shadow: var(--op-clay-primary);
}

.proceed-button:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: var(--op-clay-2);
}

.proceed-button:active {
  transform: translateY(0);
}

.proceed-button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
  transform: none;
  background: var(--op-border-strong);
}

.button-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid var(--op-surface);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .button-spinner { animation: none; }
}
</style>
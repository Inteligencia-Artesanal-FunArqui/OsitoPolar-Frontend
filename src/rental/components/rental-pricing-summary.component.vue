<script>
import { RentalPricingService } from '../services/rental-pricing.service.js';
import { RentalRequestService } from '../services/rental-request.service.js';
import { createSubmission, problemMessage } from '../../shared/api-contract.js';
import { useAuthStore } from '../../iam/store/auth.store.js';
import { requireUserId } from '../../shared/user-id.js';
import { animateNumber } from '../../shared/animate-number.js';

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
      // tweened copies of the totals so a tier/duration change glides instead of jumping
      shown: { monthly: 0, setup: 0, first: 0 },
      cancels: {},

      // created here (not in created()): the immediate `equipment` watcher runs before created()
      pricingService: new RentalPricingService(),
      requestService: new RentalRequestService(),
      // one Idempotency-Key per submission attempt: a retry or double click never creates two rental checkouts
      submission: createSubmission()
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
  beforeUnmount() {
    Object.values(this.cancels).forEach((c) => c?.());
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
      this.tween('monthly', this.monthlyTotal);
      this.tween('setup', this.setupTotal);
      this.tween('first', this.firstPayment);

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

      // pinia store (there is no Vuex $store here); never submit as another account
      const { ok, userId } = requireUserId(useAuthStore().user);
      if (!ok) {
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('rental.checkout.signInRequired'), life: 5000 });
        return;
      }

      try {
        this.isSubmitting = true;

        // pay first: the backend creates the Stripe checkout and computes the totals; there is no persisted draft
        const origin = window.location.origin;
        const result = await this.requestService.requestRental(
          {
            equipmentId: this.equipment.id,
            months: this.configuration.rentalMonths,
            successUrl: `${origin}/rental?payment=success`,
            cancelUrl: `${origin}/rental?payment=cancelled`
          },
          {
            idempotencyKey: this.submission.key({ equipmentId: this.equipment.id, months: this.configuration.rentalMonths }),
            // the demo adapter stores these locally; the real endpoint ignores them
            demoExtras: this.isDemo ? {
              quantity: this.configuration.quantity,
              deliveryAddress: this.configuration.deliveryAddress,
              preferredStartDate: this.configuration.preferredDate.toISOString(),
              notes: this.configuration.notes || ''
            } : undefined
          }
        );

        if (result.redirect) {
          // Stripe hosted checkout
          window.location.href = result.redirect;
        } else if (result.simulated) {
          this.submission.done();
          // the checkout page swaps in its inline success screen, so no toast on top of it
          this.$emit('checkout-submit', result.data);
        } else {
          throw new Error('Checkout URL missing');
        }
      } catch (error) {
        console.warn('Error submitting rental request:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: error.response ? problemMessage(error, this.$t) : this.$t('rental.summary.submitError'),
          life: 3000
        });
      } finally {
        this.isSubmitting = false;
      }
    },

    tween(key, to) {
      this.cancels[key]?.();
      this.cancels[key] = animateNumber(this.shown[key], to, (v) => { this.shown[key] = v; }, 450);
    },

    money(n) {
      return `$${Number(n).toFixed(2)}`;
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
  <section class="summary-card" :aria-labelledby="'cost-heading'">
    <h2 id="cost-heading" class="summary-title">{{ $t('rental.summary.costSummary') }}</h2>

    <dl class="price-breakdown">
      <div class="price-item">
        <dt>{{ $t('rental.summary.monthlyRent') }}</dt>
        <dd class="price-value">
          <span v-if="discountPercentage > 0" class="original-price">{{ money(originalMonthlyPrice) }}</span>
          <span class="current-price">{{ money(shown.monthly) }}</span>
        </dd>
      </div>

      <div class="price-item">
        <dt>{{ $t('rental.summary.setupAndDelivery') }}</dt>
        <dd class="price-value current-price">{{ money(shown.setup) }}</dd>
      </div>

      <div v-if="discountPercentage > 0" class="discount-applied">
        <i class="pi pi-tag" aria-hidden="true"></i>
        <span>{{ $t('rental.summary.discount') }} {{ discountPercentage }}%</span>
      </div>

      <div class="price-item total">
        <dt>{{ $t('rental.summary.firstMonthTotal') }}</dt>
        <dd class="price-value total-price" aria-live="polite">{{ money(shown.first) }}</dd>
      </div>
    </dl>

    <p v-if="!isDemo" class="monthly-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>{{ $t('rental.summary.monthlyCharge', { amount: monthlyTotal.toFixed(2) }) }}</span>
    </p>

    <op-inline-alert v-if="isDemo" severity="info" :message="$t('rental.checkout.simulated')" class="demo-alert" />

    <pv-button
        class="proceed-button"
        :disabled="!canSubmit"
        :loading="isSubmitting"
        :label="isSubmitting ? $t('rental.summary.processing') : (isDemo ? $t('rental.summary.proceedDemo') : $t('rental.summary.proceedToPayment'))"
        icon="pi pi-arrow-right"
        iconPos="right"
        @click="submitCheckout"
    />
    <p v-if="!canSubmit && !isSubmitting" class="hint">{{ $t('rental.summary.fillToContinue') }}</p>
  </section>
</template>

<style scoped>
.summary-card {
  background: var(--op-surface);
  border-radius: var(--op-radius-lg);
  box-shadow: var(--op-clay-2);
  border: 1px solid var(--op-border-strong);
  padding: var(--op-space-6);
  display: grid;
  gap: var(--op-space-4);
}
.summary-title { margin: 0; font-size: 1.15rem; color: var(--op-text-strong); }

.price-breakdown { margin: 0; display: grid; }
.price-item { display: flex; justify-content: space-between; align-items: baseline; gap: var(--op-space-3); padding: var(--op-space-3) 0; border-bottom: 1px solid var(--op-border); }
.price-item dt { color: var(--op-text); }
.price-item dd { margin: 0; }
.price-value { display: flex; flex-direction: column; align-items: flex-end; gap: 0.2rem; font-variant-numeric: tabular-nums; }
.original-price { font-size: 0.85rem; color: var(--op-text-muted); text-decoration: line-through; }
.current-price { font-weight: 700; color: var(--op-text-strong); }
.discount-applied { display: flex; align-items: center; gap: var(--op-space-2); color: var(--op-success-text); font-size: 0.9rem; font-weight: 700; padding: var(--op-space-3) 0 0; }
.price-item.total { border-bottom: 0; border-top: 2px solid var(--op-border-strong); margin-top: var(--op-space-3); padding-top: var(--op-space-4); font-weight: 700; }
.total-price { font-size: 1.6rem; color: var(--op-text-strong); font-weight: 800; }

.monthly-note { margin: 0; display: flex; gap: var(--op-space-2); align-items: flex-start; font-size: 0.9rem; color: var(--op-text-muted); }
.monthly-note i { margin-top: 0.15rem; color: var(--op-primary); }
.proceed-button { width: 100%; min-height: 48px; }
.hint { margin: 0; font-size: var(--op-text-sm); color: var(--op-text-muted); text-align: center; }
</style>

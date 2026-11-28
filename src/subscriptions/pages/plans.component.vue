<script>
import { subscriptionService } from '../services/subscription.service.js';
import PlanCard from '../components/plan-card.component.vue';
import authService from '../../iam/services/auth.service.js';
import { requireUserId } from '../../shared/user-id.js';
import { newIdempotencyKey, problemMessage } from '../../shared/api-contract.js';

export default {
  name: 'Plans',
  components: {
    PlanCard
  },
  data() {
    return {
      plans: [],
      // plan the signed-in account is on (sign-in payload carries planId on the real backend)
      currentPlanId: authService.getCurrentUser()?.planId ?? null,
      userType: 'user',
      loading: false,
      upgrading: false,
      selectedPlanId: null,
      error: null,
      blockedPlanId: null,
      // one Idempotency-Key per plan checkout attempt: a retry or double click reuses it
      checkoutKeys: {}
    };
  },
  computed: {
    currentPlan() {
      return this.plans.find(plan => String(plan.id) === String(this.currentPlanId));
    }
  },
  async created() {
    await this.fetchPlans();
    this.checkPaymentResult();
  },
  methods: {
    async fetchPlans() {
      this.loading = true;
      this.error = null;

      try {
        this.plans = await subscriptionService.getPlans(this.userType);
      } catch (error) {
        console.error('Error loading plans:', error);
        this.error = this.$t('plans.loadError');
      } finally {
        this.loading = false;
      }
    },

    async switchUserType(userType) {
      if (this.userType !== userType) {
        this.blockedPlanId = null;
        this.userType = userType;
        await this.fetchPlans();
      }
    },

    async handleUpgrade(plan) {
      const { ok, userId } = requireUserId(authService.getCurrentUser());
      if (!ok) {
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('plans.signInRequired'), life: 5000 });
        return;
      }
      this.selectedPlanId = plan.id;
      this.upgrading = true;
      this.error = null;
      this.blockedPlanId = null;

      try {
        // Create Stripe checkout session
        const baseUrl = window.location.origin;
        const successUrl = `${baseUrl}/plans?payment=success`;
        const cancelUrl = `${baseUrl}/plans?payment=cancelled`;

        this.checkoutKeys[plan.id] ??= newIdempotencyKey();
        const outcome = await subscriptionService.changePlan(userId, plan.id, successUrl, cancelUrl, this.checkoutKeys[plan.id]);

        if (outcome.kind === 'applied') {
          // free plan applied in place
          delete this.checkoutKeys[plan.id];
          this.currentPlanId = plan.id;
          this.$toast.add({ severity: 'success', summary: this.$t('plans.paymentSuccess'), life: 4000 });
        }
        // 'checkout': the browser is already navigating to Stripe; nothing else to do.
      } catch (error) {
        console.warn('Error upgrading plan:', error);
        this.error = null;

        // demo refuses payments with 403: explain in place, no error toast
        if (error.response?.status === 403) {
          this.blockedPlanId = plan.id;
          return;
        }

        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: error.response ? problemMessage(error, this.$t) : this.$t('plans.paymentError'),
          life: 5000
        });
      } finally {
        this.upgrading = false;
        this.selectedPlanId = null;
      }
    },

    checkPaymentResult() {
      const urlParams = new URLSearchParams(window.location.search);
      const paymentStatus = urlParams.get('payment');
      const sessionId = urlParams.get('session_id');

      if (paymentStatus === 'success' && sessionId) {
        this.handlePaymentSuccess(sessionId);
      } else if (paymentStatus === 'cancelled') {
        this.handlePaymentCancellation();
      }
    },

    async handlePaymentSuccess(sessionId) {
      try {
        this.$toast.add({
          severity: 'success',
          summary: this.$t('plans.paymentSuccess'),
          detail: this.$t('plans.paymentSuccessDetail'),
          life: 5000
        });

        // Reload plans to show updated state
        await this.fetchPlans();
      } catch (error) {
        console.error('Error processing payment success:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('plans.paymentConfirmError'),
          life: 5000
        });
      }

      // Clean up URL
      this.cleanupUrl();
    },

    async handlePaymentCancellation() {
      this.$toast.add({
        severity: 'warn',
        summary: this.$t('plans.paymentCancelled'),
        detail: this.$t('plans.paymentCancelledDetail'),
        life: 5000
      });

      // Clean up URL
      this.cleanupUrl();
    },

    cleanupUrl() {
      const url = new URL(window.location);
      url.searchParams.delete('payment');
      url.searchParams.delete('session_id');
      url.searchParams.delete('plan_id');
      window.history.replaceState({}, document.title, url.pathname);
    }
  }
};
</script>

<template>
  <div class="plans-container">
    <op-page-header :title="$t('plans.heading')" :subtitle="$t('plans.subtitle')" />

    <div class="plans-seg" role="tablist" :aria-label="$t('plans.audience')" :data-index="userType === 'user' ? 0 : 1">
      <span class="plans-seg__pill" aria-hidden="true"></span>
      <button type="button" role="tab" :aria-selected="userType === 'user'" @click="switchUserType('user')">
        <i class="pi pi-user" aria-hidden="true"></i>{{ $t('plans.forUsers') }}
      </button>
      <button type="button" role="tab" :aria-selected="userType === 'provider'" @click="switchUserType('provider')">
        <i class="pi pi-building" aria-hidden="true"></i>{{ $t('plans.forProviders') }}
      </button>
    </div>

    <op-loading-state v-if="loading" :label="$t('plans.loading')" />
    <op-error-state v-else-if="error" :message="error" @retry="fetchPlans" />

    <div v-else-if="plans.length > 0" class="plans-grid">
      <plan-card
          v-for="plan in plans"
          :key="plan.id"
          :plan="plan"
          :current-plan-id="currentPlanId"
          :upgrading="upgrading && selectedPlanId === plan.id"
          :selected-plan-id="selectedPlanId"
          :on-upgrade="handleUpgrade"
          :current-plan="currentPlan || null"
          :blocked-plan-id="blockedPlanId"
      />
    </div>

    <op-empty-state v-else icon="pi pi-credit-card" :title="$t('plans.noPlans')" />
  </div>
</template>

<style scoped>
.plans-seg {
  position: relative; display: grid; grid-template-columns: 1fr 1fr; width: min(100%, 420px);
  margin: 0 auto var(--op-space-6); padding: 4px; border-radius: var(--op-radius-pill);
  background: var(--op-surface); border: 1px solid var(--op-border-strong);
}
.plans-seg button {
  position: relative; z-index: 1; min-height: 44px; border: 0; background: transparent; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; gap: var(--op-space-2);
  font: inherit; font-weight: 700; font-size: var(--op-text-sm); color: var(--op-text);
  border-radius: var(--op-radius-pill); transition: color var(--op-dur-fast) var(--op-ease-out);
}
.plans-seg button[aria-selected="true"] { color: var(--op-on-primary); }
.plans-seg__pill {
  position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px);
  border-radius: var(--op-radius-pill); background: var(--op-primary); box-shadow: var(--op-clay-primary);
  transition: transform var(--op-dur-base) var(--op-ease-out);
}
.plans-seg[data-index="1"] .plans-seg__pill { transform: translateX(100%); }
@media (prefers-reduced-motion: reduce) { .plans-seg__pill, .plans-seg button { transition: none; } }

.plans-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--op-space-5);
  align-items: stretch;
}
</style>

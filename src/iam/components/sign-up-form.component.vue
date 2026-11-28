<script>
import { subscriptionService } from '../../subscriptions/services/subscription.service.js';
import { createLatest } from '../../shared/api-contract.js';

export default {
  name: 'SignUpForm',

  props: {
    loading: {
      type: Boolean,
      default: false
    }
  },

  data() {
    return {
      newUser: {
        username: '',
        password: '',
        confirmPassword: ''
      },
      // registration is paid: the account type + plan start the Stripe checkout
      userType: 'Owner',
      plans: [],
      planId: null,
      plansFailed: false
    };
  },
  created() { this.latestPlans = createLatest(); this.loadPlans(); }, // not reactive on purpose: a plain guard

  computed: {
    isFormValid() {
      return this.newUser.username?.trim() &&
          this.newUser.password?.trim() &&
          this.newUser.confirmPassword?.trim() &&
          this.planId !== null;
    }
  },

  methods: {
    async loadPlans() {
      const request = this.latestPlans.next(); // toggling the account type fast must not let a slow earlier answer win
      this.plansFailed = false;
      this.planId = null;
      try {
        const plans = await subscriptionService.getPlans(this.userType === 'Provider' ? 'provider' : 'user');
        if (!request.isCurrent()) return;
        this.plans = plans;
        this.planId = plans[0]?.id ?? null;
      } catch {
        if (!request.isCurrent()) return;
        this.plans = [];
        this.plansFailed = true;
      }
    },
    setType(type) {
      if (this.userType === type) return;
      this.userType = type;
      this.loadPlans();
    },
    handleSubmit() {
      if (this.loading) {
        return;
      }

      if (this.newUser.password !== this.newUser.confirmPassword) {
        this.$emit('error', this.$t('auth.passwordMismatch'));
        return;
      }

      if (!this.isFormValid) {
        this.$emit('error', this.$t('auth.fillAll'));
        return;
      }

      this.$emit('submit', {
        username: this.newUser.username.trim(),
        password: this.newUser.password,
        userType: this.userType,
        planId: this.planId
      });

      this.$nextTick(() => {
        this.newUser = {
          username: '',
          password: '',
          confirmPassword: ''
        };
      });
    },

    handleBack() {
      this.$emit('back');
    }
  }
};
</script>

<template>
  <form @submit.prevent="handleSubmit" class="sign-up-form">
    <div class="text-center mb-3">
      <i class="pi pi-user-plus" style="font-size: 3rem; color: var(--op-brand);" aria-hidden="true"></i>
      <h3>{{ $t('auth.createTitle') }}</h3>
    </div>

    <div class="field">
      <pv-float-label>
        <pv-input-text
            id="newUsername"
            v-model="newUser.username"
            class="w-full" />
        <label for="newUsername">{{ $t('auth.username') }}</label>
      </pv-float-label>
    </div>

    <div class="field">
      <pv-float-label>
        <pv-input-text
            id="newPassword"
            v-model="newUser.password"
            type="password"
            class="w-full" />
        <label for="newPassword">{{ $t('auth.password') }}</label>
      </pv-float-label>
    </div>

    <div class="field">
      <pv-float-label>
        <pv-input-text
            id="confirmPassword"
            v-model="newUser.confirmPassword"
            type="password"
            class="w-full" />
        <label for="confirmPassword">{{ $t('auth.confirmPassword') }}</label>
      </pv-float-label>
    </div>

    <div class="field">
      <span class="field-label" id="signUpTypeLabel">{{ $t('auth.accountType') }}</span>
      <div class="type-toggle" role="group" aria-labelledby="signUpTypeLabel">
        <pv-button v-for="type in ['Owner', 'Provider']" :key="type" type="button" :label="$t(`auth.type${type}`)" size="small"
                   :severity="userType === type ? 'primary' : 'secondary'" :outlined="userType !== type" :aria-pressed="userType === type" @click="setType(type)" />
      </div>
    </div>

    <div class="field">
      <label class="field-label" for="signUpPlan">{{ $t('auth.plan') }}</label>
      <pv-dropdown id="signUpPlan" v-model="planId" :options="plans" option-label="name" option-value="id" class="w-full"
                   :placeholder="plansFailed ? $t('auth.plansError') : $t('auth.plan')" :disabled="!plans.length" />
    </div>

    <pv-button
        type="submit"
        :label="$t('auth.createButton')"
        icon="pi pi-user-plus"
        :loading="loading"
        :disabled="loading || !isFormValid"
        class="w-full mb-2" />

    <pv-button
        type="button"
        :label="$t('auth.backToSignIn')"
        icon="pi pi-arrow-left"
        class="p-button-text w-full"
        @click="handleBack" />
  </form>
</template>

<style scoped>
.type-toggle { display: flex; gap: var(--op-space-2); }

.field-label {
  display: block;
  margin-bottom: 0.5rem;
  color: var(--op-text);
  font-weight: 500;
  font-size: 0.875rem;
}

:deep(.p-inputtext),
:deep(.p-password-input) {
  padding: 0.75rem 1rem;
  font-size: 1rem;
  border: 1px solid var(--op-border-strong);
  border-radius: 6px;
}

:deep(.p-button) {
  padding: 0.75rem 1rem;
  font-size: 1rem;
  border-radius: 6px;
}
</style>
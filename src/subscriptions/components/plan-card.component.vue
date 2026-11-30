<script>
import { parsePlanName, planDirection } from '../plan-tier.js';
import { formatPlanPrice } from '../../shared/format.js';

/**
 * @component plan-card
 * @description Displays a subscription plan card with limits, features and upgrade action.
 */
export default {
  name: 'plan-card',
  props: {
    plan: {
      type: Object,
      required: true,
    },
    currentPlanId: {
      type: [String, Number, null],
      required: true,
    },
    upgrading: {
      type: Boolean,
      required: true,
    },
    selectedPlanId: {
      type: [String, Number, null],
      required: true,
    },
    onUpgrade: {
      type: Function,
      required: true,
    },
    // plan the account is on (same plan type), used to pick Mejorar / Cambiar
    currentPlan: { type: Object, default: null },
    // plan id whose change was refused by the demo
    blockedPlanId: { type: [String, Number, null], default: null },
  },
  computed: {
    // plan features come from the backend in English: show the translated text when we have one, and drop the
    // leading "Up to N units / clients" line (the card already shows the limit in its own row)
    featureList() {
      const limitLine = /^(up to \d+ (units|clients)|manage up to \d+ clients|unlimited clients)$/i;
      return (this.plan.features || []).filter(f => !limitLine.test(f)).map(text => {
        const key = `plans.featureNames.${String(text).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
        return { text, label: this.$te(key) ? this.$t(key) : text };
      });
    },
    nameParts() { return parsePlanName(this.plan.name); },
    direction() { return planDirection(this.plan, this.currentPlan); },
    actionLabel() { return this.direction === 'up' ? this.$t('plans.upgradeTo') : this.$t('plans.switchTo'); },
    isBlocked() { return this.blockedPlanId !== null && String(this.blockedPlanId) === String(this.plan.id); },
    isCurrent() {
      return this.currentPlanId !== null && String(this.plan.id) === String(this.currentPlanId);
    },
    // provider plans carry maxClients (null = unlimited); owner plans carry maxEquipment
    isProviderPlan() {
      // the real backend sends maxClients: null on owner plans too, so key off maxEquipment instead
      return !this.plan.maxEquipment;
    },
    limitText() {
      if (this.isProviderPlan) {
        return this.plan.maxClients ? this.$t('plans.maxClients', { count: this.plan.maxClients }) : this.$t('plans.unlimitedClients');
      }
      return this.plan.maxEquipment ? this.$t('plans.maxUnits', { count: this.plan.maxEquipment }) : this.$t('plans.unlimitedUnits');
    }
  },
  methods: {
    formatPlanPrice,
    handleUpgrade() {
      this.onUpgrade(this.plan);
    },
  },
};
</script>

<template>
  <article class="plan-card op-card" :class="{ 'is-current op-clay-pressed': isCurrent }" :aria-current="isCurrent ? 'true' : undefined">
    <header class="plan-head">
      <div class="plan-head__text">
        <h3 class="plan-title">{{ nameParts.tier }}</h3>
        <p v-if="nameParts.subtitle" class="plan-sub">{{ nameParts.subtitle }}</p>
      </div>
      <span v-if="isCurrent" class="current-ribbon"><i class="pi pi-check" aria-hidden="true"></i>{{ $t('plans.currentPlan') }}</span>
    </header>
    <div class="card-content">
      <p class="plan-price">
        <span class="amount">{{ formatPlanPrice(plan.price, $i18n.locale) }}</span>
        <span class="period">USD / {{ $t('plans.perMonth') }}</span>
      </p>
      <p class="plan-limit">{{ limitText }}</p>
      <ul class="feature-list">
        <li v-for="feature in featureList" :key="feature.text" class="feature-item">
          <i class="pi pi-check checkmark" aria-hidden="true"></i> {{ feature.label }}
        </li>
      </ul>
    </div>
    <div class="card-footer">
      <p v-if="isCurrent" class="plan-here"><i class="pi pi-check-circle" aria-hidden="true"></i>{{ $t('plans.current') }}</p>
      <pv-button
          v-else
          @click="handleUpgrade"
          :disabled="upgrading"
          :label="actionLabel"
          :loading="upgrading && selectedPlanId === plan.id"
          :severity="direction === 'down' ? 'secondary' : undefined"
          :outlined="direction === 'down'"
          class="w-full"
      />
      <p v-if="upgrading && selectedPlanId === plan.id" class="upgrading-message">
        {{ $t('plans.processingPayment') }}
      </p>
      <op-inline-alert v-if="isBlocked" severity="info" :message="$t('plans.demoBlocked')" class="plan-blocked" />
    </div>
  </article>
</template>

<style scoped>
.plan-card {
  display: flex;
  flex-direction: column;
  padding: 0;
  transition: transform var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}
@media (hover: hover) {
  .plan-card:not(.is-current):hover { transform: translateY(-2px); }
}
.plan-card.is-current { border: 1px solid var(--op-primary); }

/* header row: tier name left, "current" chip right; never overlaps because it is a flex sibling */
.plan-head {
  display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap;
  gap: var(--op-space-2) var(--op-space-3); padding: var(--op-space-5) var(--op-space-6) 0;
}
.plan-head__text { min-width: 0; }
.plan-title { font-size: 1.35rem; color: var(--op-text-strong); margin: 0; overflow-wrap: anywhere; }
.plan-sub { margin: 0.1rem 0 0; color: var(--op-text-muted); font-size: var(--op-text-sm); font-weight: 600; }
.current-ribbon {
  display: inline-flex; align-items: center; gap: 0.35rem; flex: none;
  background: var(--op-primary); color: var(--op-on-primary);
  font-size: 0.78rem; font-weight: 700; padding: 0.25rem 0.7rem; border-radius: var(--op-radius-pill);
}
.current-ribbon .pi { font-size: 0.7rem; }

.card-content { padding: var(--op-space-4) var(--op-space-6) var(--op-space-5); flex: 1; }
.plan-price { margin: 0 0 var(--op-space-2); }
.plan-price .amount { font-size: 2.2rem; font-weight: 800; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.plan-price .period { display: block; font-size: 0.85rem; color: var(--op-text-muted); }
.plan-limit { font-weight: 700; color: var(--op-primary); margin: 0 0 var(--op-space-4); }

.feature-list { list-style: none; padding: 0; margin: 0; text-align: left; display: grid; gap: var(--op-space-2); }
.feature-item { color: var(--op-text); font-size: 0.93rem; display: flex; gap: var(--op-space-2); align-items: flex-start; }
.checkmark { color: var(--op-success-text, var(--op-success)); margin-top: 0.2rem; font-size: 0.8rem; }

.card-footer { padding: 0 var(--op-space-6) var(--op-space-6); display: grid; gap: var(--op-space-3); }
.plan-here {
  margin: 0; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: var(--op-space-2);
  border: 1px dashed var(--op-border-strong); border-radius: var(--op-radius-md);
  color: var(--op-text-muted); font-weight: 700;
}
.upgrading-message { color: var(--op-success-text); font-style: italic; margin: 0; }
.plan-blocked { text-align: left; }
</style>

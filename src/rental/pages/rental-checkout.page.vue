<script>
import RentalPageHeader from '../components/rental-page-header.component.vue';
import RentalEquipmentSummary from '../components/rental-equipment-summary.component.vue';
import RentalConfigurationForm from '../components/rental-configuration-form.component.vue';
import RentalPricingSummary from '../components/rental-pricing-summary.component.vue';
import { freshCheckoutState } from '../checkout-state.js';
import { RentalCatalogService } from '../services/rental-catalog.service.js';

export default {
  name: 'rental-checkout-page',
  components: {
    RentalPageHeader,
    RentalEquipmentSummary,
    RentalConfigurationForm,
    RentalPricingSummary
  },
  data() {
    return {
      ...freshCheckoutState(),
      loading: false,
      rentalCatalogService: new RentalCatalogService()
    };
  },
  computed: {
    equipmentId() {
      return this.$route.params.equipmentId;
    },
    // derived progress: Configurar until address + date exist, Revisar until sent, Confirmar once the request is in
    stepIndex() {
      if (this.submitted) return 2;
      const c = this.configurationData;
      return c?.deliveryAddress?.trim() && c?.preferredDate ? 1 : 0;
    },
    steps() {
      return ['configure', 'review', 'confirm'].map((key, i) => ({
        key,
        done: i < this.stepIndex || (this.submitted && i === 2),
        current: i === this.stepIndex && !this.submitted
      }));
    },
    // 0 / 50 / 100 along the track
    progress() {
      return this.submitted ? 100 : this.stepIndex * 50;
    },
    firstPayment() {
      return this.pricingData?.firstPayment ?? 0;
    }
  },
  watch: {
    // Watch for route changes to reload data
    equipmentId: {
      immediate: true,
      handler(newId) {
        if (newId) {
          // a different unit starts a clean checkout (no stale success screen or step state)
          Object.assign(this, freshCheckoutState());
          this.loadEquipmentData();
        }
      }
    }
  },
  methods: {
    async loadEquipmentData() {
      if (!this.equipmentId) return;

      this.loading = true;
      this.error = null;

      try {
        const response = await this.rentalCatalogService.getRentalEquipmentById(this.equipmentId);
        const equipment = this.rentalCatalogService.mapRentalEquipment([response.data])[0] || response.data;
        this.equipmentData = equipment;
      } catch (err) {
        console.error('Error loading equipment data:', err);
        this.error = this.$t('rental.checkout.loadError');
      } finally {
        this.loading = false;
      }
    },

    handleEquipmentLoaded(equipment) {
      if (equipment && !this.equipmentData) {
        this.equipmentData = equipment;
      }
    },

    handleConfigurationChange(config) {
      this.configurationData = config;
    },

    handlePricingUpdate(pricing) {
      this.pricingData = pricing;
    },

    handleCheckoutSubmit() {
      // keep a snapshot for the success screen, then swap the form for it
      this.submitted = {
        name: this.equipmentData?.name,
        model: this.equipmentData?.model,
        months: this.configurationData?.rentalMonths,
        quantity: this.configurationData?.quantity,
        address: this.configurationData?.deliveryAddress,
        total: this.pricingData?.firstPayment ?? 0,
        monthly: this.pricingData?.monthlyTotal ?? 0
      };
      window.scrollTo?.({ top: 0 });
    },

    handleNavigateBack() {
      // Force router navigation
      this.$router.push({ name: 'rental-catalog' });
    },

    retryLoading() {
      this.loadEquipmentData();
    }
  }
}
</script>
<template>
  <div class="checkout-page">
    <rental-page-header
        :title="submitted ? $t('rental.success.title') : $t('rental.checkout.title')"
        :show-back-button="true"
        :back-text="$t('rental.header.backToCatalog')"
        @navigate-back="handleNavigateBack"
    />

    <div v-if="equipmentId" class="checkout-content">
      <op-loading-state v-if="loading" :label="$t('rental.summary.loading')" />

      <op-error-state v-else-if="error" mascot="lost" :message="error" @retry="retryLoading" />

      <section v-else-if="submitted" class="success" aria-live="polite">
        <!-- confetti lives inside the mascot box so it never crosses the text below -->
        <div class="success__hero">
          <op-osito-mascot state="celebrate" :size="160" />
          <div class="confetti" aria-hidden="true">
            <i v-for="n in 6" :key="n" :class="`confetti__piece confetti__piece--${n}`"></i>
          </div>
        </div>
        <h2 class="success__title">{{ $t('rental.success.heading') }}</h2>
        <p class="success__lead">{{ $t('rental.success.lead') }}</p>
        <dl class="success__summary">
          <div><dt>{{ $t('rental.success.equipment') }}</dt><dd>{{ submitted.name }} <span class="muted">{{ submitted.model }}</span></dd></div>
          <div><dt>{{ $t('rental.success.period') }}</dt><dd>{{ submitted.months }} {{ $t('rental.configuration.month', submitted.months) }} · {{ submitted.quantity }} {{ $t('rental.configuration.unit', submitted.quantity) }}</dd></div>
          <div><dt>{{ $t('rental.success.address') }}</dt><dd>{{ submitted.address }}</dd></div>
          <div><dt>{{ $t('rental.summary.firstMonthTotal') }}</dt><dd class="num">${{ Number(submitted.total).toFixed(2) }}</dd></div>
        </dl>
        <div class="success__actions">
          <pv-button :label="$t('rental.header.backToCatalog')" icon="pi pi-th-large" @click="handleNavigateBack" />
          <pv-button :label="$t('rental.success.goDashboard')" icon="pi pi-home" severity="secondary" outlined @click="$router.push({ name: 'dashboard' })" />
        </div>
      </section>

      <template v-else-if="equipmentData">
        <ol class="stepper" :style="{ '--p': progress / 100 }" :aria-label="$t('rental.steps.label')">
          <li v-for="(st, i) in steps" :key="st.key" :class="{ 'is-done': st.done, 'is-current': st.current }" :aria-current="st.current ? 'step' : undefined">
            <span class="stepper__dot"><i v-if="st.done" class="pi pi-check" aria-hidden="true"></i><span v-else>{{ i + 1 }}</span></span>
            <span class="stepper__label">{{ $t(`rental.steps.${st.key}`) }}</span>
          </li>
        </ol>

        <rental-equipment-summary
            :key="equipmentId"
            :equipment-id="equipmentId"
            :equipment-data="equipmentData"
            class="equipment-section"
            @equipment-loaded="handleEquipmentLoaded"
        />

        <div class="checkout-container">
          <rental-configuration-form
              :equipment="equipmentData"
              class="configuration-section"
              @configuration-change="handleConfigurationChange"
          />

          <rental-pricing-summary
              :equipment="equipmentData"
              :configuration="configurationData"
              class="pricing-section"
              @pricing-update="handlePricingUpdate"
              @checkout-submit="handleCheckoutSubmit"
          />
        </div>
      </template>
    </div>

    <op-empty-state v-else mascot="lost" :title="$t('rental.checkout.notFound')">
      <pv-button :label="$t('rental.header.backToCatalog')" icon="pi pi-arrow-left" @click="handleNavigateBack" />
    </op-empty-state>
  </div>
</template>

<style scoped>
.checkout-page { min-height: 100vh; }
.checkout-content { padding: var(--op-space-5) 0 var(--op-space-8); max-width: 1200px; margin: 0 auto; }
.checkout-container { display: grid; grid-template-columns: 1fr 1fr; gap: var(--op-space-6); align-items: start; margin-top: var(--op-space-6); }
.pricing-section { position: sticky; top: var(--op-space-6); }

/* 3-step indicator: track fills with --progress */
.stepper { list-style: none; margin: 0 auto var(--op-space-6); padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); position: relative; max-width: 640px; }
.stepper::before, .stepper::after {
  content: ''; position: absolute; top: 17px; left: 16.66%; right: 16.66%; height: 4px; border-radius: 2px;
}
.stepper::before { background: var(--op-border-strong); }
.stepper::after { background: var(--op-primary); transform-origin: left; transform: scaleX(var(--p, 0)); transition: transform var(--op-dur-slow) var(--op-ease-out); }
.stepper li { position: relative; z-index: 1; display: grid; justify-items: center; gap: var(--op-space-2); text-align: center; }
.stepper__dot {
  width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 0.9rem;
  background: var(--op-surface); border: 2px solid var(--op-border-strong); color: var(--op-text-muted);
  transition: background-color var(--op-dur-base) var(--op-ease-out), border-color var(--op-dur-base) var(--op-ease-out), color var(--op-dur-base) var(--op-ease-out);
}
.stepper li.is-done .stepper__dot { background: var(--op-primary); border-color: var(--op-primary); color: var(--op-on-primary); }
.stepper li.is-current .stepper__dot { border-color: var(--op-primary); color: var(--op-primary); box-shadow: var(--op-clay-1); }
.stepper__label { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); }
.stepper li.is-done .stepper__label, .stepper li.is-current .stepper__label { color: var(--op-text-strong); }

/* success */
.success {
  position: relative; overflow: hidden; display: grid; justify-items: center; gap: var(--op-space-3); text-align: center;
  background: var(--op-surface); border-radius: var(--op-radius-xl); box-shadow: var(--op-clay-3);
  padding: var(--op-space-8) var(--op-space-5); max-width: 640px; margin: 0 auto;
}
.success__title { margin: 0; font-family: var(--op-font-display); font-size: 1.8rem; color: var(--op-text-strong); }
.success__lead { margin: 0; color: var(--op-text-muted); max-width: 46ch; }
.success__summary { width: 100%; margin: var(--op-space-3) 0; display: grid; text-align: left; border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md); }
.success__summary > div { display: flex; justify-content: space-between; gap: var(--op-space-4); padding: var(--op-space-3) var(--op-space-4); flex-wrap: wrap; }
.success__summary > div + div { border-top: 1px solid var(--op-border); }
.success__summary dt { color: var(--op-text-muted); }
.success__summary dd { margin: 0; font-weight: 700; color: var(--op-text-strong); overflow-wrap: anywhere; }
.success__summary .muted { color: var(--op-text-muted); font-weight: 600; }
.success__summary .num { font-variant-numeric: tabular-nums; }
.success__actions { display: flex; gap: var(--op-space-3); flex-wrap: wrap; justify-content: center; }

/* confetti-lite: 6 shapes, once, transform + opacity only */
.success__hero { position: relative; width: 160px; height: 160px; }
.confetti { position: absolute; inset: 0; pointer-events: none; }
.confetti__piece {
  position: absolute; top: 30%; left: 50%; width: 8px; height: 8px; opacity: 0;
  animation: confetti-pop 1.3s var(--op-ease-out) var(--op-dur-fast) 1 both;
}
.confetti__piece--1 { background: var(--op-primary); --x: -88px; --y: -40px; --r: 140deg; }
.confetti__piece--2 { background: var(--op-accent); --x: 84px; --y: -56px; --r: -120deg; border-radius: 50%; }
.confetti__piece--3 { background: var(--op-warning); --x: -70px; --y: 6px; --r: 200deg; }
.confetti__piece--4 { background: var(--op-primary-200, var(--op-clay-tint)); --x: 74px; --y: 0px; --r: -160deg; border-radius: 50%; }
.confetti__piece--5 { background: var(--op-accent); --x: -32px; --y: -70px; --r: 90deg; }
.confetti__piece--6 { background: var(--op-primary); --x: 40px; --y: -64px; --r: -70deg; border-radius: 50%; }
@keyframes confetti-pop {
  0% { opacity: 1; transform: translate(0, 0) rotate(0); }
  70% { opacity: 1; }
  100% { opacity: 0; transform: translate(var(--x), calc(var(--y) + 36px)) rotate(var(--r)); }
}
@media (prefers-reduced-motion: reduce) {
  .confetti { display: none; }
  .stepper::after, .stepper__dot { transition: none; }
}

@media (max-width: 1200px) {
  .pricing-section { position: static; }
}
@media (max-width: 900px) {
  .checkout-container { grid-template-columns: 1fr; gap: var(--op-space-4); }
  .checkout-content { padding: var(--op-space-4) 0 var(--op-space-6); }
}
</style>

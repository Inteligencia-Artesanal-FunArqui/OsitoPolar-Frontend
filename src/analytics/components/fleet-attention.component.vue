<script>
import { attentionList } from '../../equipment/fleet-status.js';
import { formatTemp, formatTempRange } from '../../shared/format.js';

const COLLAPSED = 3;

/**
 * @component fleet-attention
 * @description "Needs attention" region: one persistent alert per unit that is out of range or out of
 * service, worst first. Calm Osito state when the whole fleet is fine.
 */
export default {
  name: "fleet-attention",
  props: {
    equipment: { type: Array, required: true }
  },
  data() {
    return { expanded: false };
  },
  computed: {
    items() {
      return attentionList(this.equipment);
    },
    visible() {
      return this.expanded ? this.items : this.items.slice(0, COLLAPSED);
    },
    hidden() {
      return this.items.length - this.visible.length;
    },
    firstDangerId() {
      return this.items.find((x) => x.issue.severity === 'danger')?.eq.id;
    }
  },
  methods: {
    message({ eq, issue }) {
      const loc = this.$i18n.locale;
      if (issue.reason === 'offline') return this.$t('dashboard.attention.offline', { place: eq.locationName || this.$t('common.notSpecified') });
      return this.$t(`dashboard.attention.${issue.reason}`, {
        value: formatTemp(eq.currentTemperature, loc),
        range: formatTempRange(eq.optimalTemperatureMin, eq.optimalTemperatureMax, loc, this.$t('dashboard.attention.to'))
      });
    },
    createOrder(eq) {
      // the owner raises a service request; the equipment id rides along as a query for the form to pick up
      this.$router.push({ name: 'new-service-request', query: { equipmentId: String(eq.id) } });
    },
    open(eq) {
      this.$router.push({ name: 'equipment-detail', params: { id: eq.id } });
    }
  }
};
</script>

<template>
  <section class="attention" aria-labelledby="attention-title">
    <h2 id="attention-title" class="attention__title">
      {{ $t('dashboard.attention.title') }}
      <span v-if="items.length" class="attention__count">{{ items.length }}</span>
    </h2>

    <div v-if="items.length" class="attention__list">
      <transition-group name="att" tag="div" class="attention__stack">
        <op-inline-alert
            v-for="x in visible"
            :key="x.eq.id"
            :severity="x.issue.severity"
            :title="x.eq.name"
            :message="message(x)"
            :mascot="x.eq.id === firstDangerId">
          <template #action>
            <div class="attention__actions">
              <pv-button :label="$t('dashboard.attention.createOrder')" size="small" severity="secondary" @click="createOrder(x.eq)" />
              <pv-button :label="$t('dashboard.attention.view')" size="small" severity="secondary" text @click="open(x.eq)" />
            </div>
          </template>
        </op-inline-alert>
      </transition-group>
      <pv-button
          v-if="items.length > 3"
          class="attention__more"
          severity="secondary"
          text
          size="small"
          :icon="expanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
          :label="expanded ? $t('dashboard.attention.less') : $t('dashboard.attention.more', { n: hidden })"
          :aria-expanded="expanded"
          @click="expanded = !expanded" />
    </div>

    <div v-else class="attention__calm op-clay">
      <op-osito-mascot state="idle" :size="72" />
      <div>
        <p class="attention__calm-title">{{ $t('dashboard.attention.allGood') }}</p>
        <p class="attention__calm-text">{{ $t('dashboard.attention.allGoodText') }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.attention__title { display: flex; align-items: center; gap: var(--op-space-3); font-size: var(--op-text-xl); font-weight: 700; color: var(--op-text-strong); margin-bottom: var(--op-space-3); }
.attention__count {
  display: inline-grid; place-items: center; min-width: 1.75rem; height: 1.75rem; padding: 0 0.5rem;
  border-radius: var(--op-radius-pill); background: var(--op-danger); color: var(--op-on-primary);
  font-size: var(--op-text-sm); font-weight: 800; font-variant-numeric: tabular-nums;
}
.attention__stack { display: grid; gap: var(--op-space-3); position: relative; }
.attention__actions { display: flex; flex-wrap: wrap; gap: var(--op-space-2); }
.attention__more { margin-top: var(--op-space-2); }
.attention__calm { display: flex; align-items: center; gap: var(--op-space-4); padding: var(--op-space-4) var(--op-space-5); }
.attention__calm-title { font-family: var(--op-font-display); font-size: var(--op-text-xl); font-weight: 600; color: var(--op-success-text); }
.attention__calm-text { color: var(--op-text-muted); }

/* list stagger lives on the enter only: 30ms per row */
.att-enter-active { transition: transform var(--op-dur-base) var(--op-ease-out), opacity var(--op-dur-base) var(--op-ease-out); }
.att-leave-active { transition: opacity var(--op-dur-fast) var(--op-ease-in); position: absolute; width: 100%; }
.att-enter-from { opacity: 0; transform: translateY(-8px); }
.att-leave-to { opacity: 0; }
.att-move { transition: transform var(--op-dur-base) var(--op-ease-out); }
@media (prefers-reduced-motion: reduce) {
  .att-enter-active, .att-leave-active, .att-move { transition: opacity 0.01s; }
  .att-enter-from { transform: none; }
}
</style>

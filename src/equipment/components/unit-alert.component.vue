<script>
import { unitIssue } from '../fleet-status.js';
import { formatTemp, formatTempRange } from '../../shared/format.js';

/**
 * @component unit-alert
 * @description Persistent alert for a single unit that is out of range or out of service
 * (role=alert comes from op-inline-alert). Renders nothing when the unit is fine.
 */
export default {
  name: "unit-alert",
  props: {
    equipment: { type: Object, required: true },
    // dashboard-style alert with the alarm Osito; detail pages keep the small icon
    mascot: { type: Boolean, default: false }
  },
  computed: {
    issue() {
      return unitIssue(this.equipment);
    },
    title() {
      return this.$t(`equipment.alert.${this.issue.reason === 'offline' ? 'offline' : 'drift'}`);
    },
    message() {
      const eq = this.equipment;
      const loc = this.$i18n.locale;
      if (this.issue.reason === 'offline') return this.$t('dashboard.attention.offline', { place: eq.locationName || this.$t('common.notSpecified') });
      return this.$t(`dashboard.attention.${this.issue.reason}`, {
        value: formatTemp(eq.currentTemperature, loc),
        range: formatTempRange(eq.optimalTemperatureMin, eq.optimalTemperatureMax, loc, this.$t('dashboard.attention.to'))
      });
    }
  },
  methods: {
    createOrder() {
      this.$router.push({ name: 'new-service-request', query: { equipmentId: String(this.equipment.id) } });
    }
  }
};
</script>

<template>
  <op-inline-alert v-if="issue" :severity="issue.severity" :title="title" :message="message" :mascot="mascot && issue.severity === 'danger'">
    <template #action>
      <pv-button :label="$t('dashboard.attention.createOrder')" size="small" severity="secondary" @click="createOrder" />
    </template>
  </op-inline-alert>
</template>

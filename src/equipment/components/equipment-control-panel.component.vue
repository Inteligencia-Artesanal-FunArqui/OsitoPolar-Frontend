<script>
/**
 * @component equipment-control-panel
 * @description Main control panel for managing equipment settings,
 *              now with a mini analytics preview (gauge + line chart).
 */
import EquipmentTemperatureControl from './equipment-temperature-control.component.vue';
import EquipmentPowerToggle from './equipment-power-toggle.component.vue';
import TemperatureChartComponent from "../../analytics/components/temperature-chart.component.vue";
import { AnalyticsService } from '../../analytics/services/analytics.service.js';

export default {
  name: "equipment-control-panel",
  components: {
    EquipmentTemperatureControl,
    EquipmentPowerToggle,
    TemperatureChartComponent
  },
  props: {
    /**
     * @type {Object}
     * @description Equipment object to control (instance of Equipment class)
     */
    equipment: {
      type: Object,
      required: true
    }
  },
  emits: ['update-temperature', 'toggle-power'],
  data() {
    return {
      // micro‐analytics data
      readings: [],
      loadingAnalytics: true,
      analyticsService: null
    };
  },
  computed: {
    /**
     * Get the temperature status text from equipment entity
     */
    temperatureStatus() {
      return this.equipment.getTemperatureStatus();
    }
  },
  methods: {
    /**
     * Emit up to parent to update set-temperature
     */
    onUpdateTemperature(newTemp) {
      this.$emit('update-temperature', newTemp);
    },

    /**
     * Emit up to parent to toggle power
     */
    onTogglePower(newState) {
      this.$emit('toggle-power', newState);
    },

    /**
     * Fetch the last 9 readings for the mini-chart
     */
    async loadPreviewData() {
      try {
        this.loadingAnalytics = true;

        const response = await this.analyticsService.getEquipmentReadings(
            this.equipment.id,
            'temperature',
            24,
            9
        );

        if (response.data?.data && response.data.data.length > 0) {
          this.readings = response.data.data.map(reading => ({
            temperature: reading.value || reading.temperature,
            timestamp: reading.timestamp,
            status: reading.status || 'normal',
            getFormattedTime() {
              return new Date(this.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              });
            }
          }));

        } else {
          this.readings = [];
        }

      } catch (error) {
        console.error('Error loading temperature data:', error);
        this.readings = [];
      } finally {
        this.loadingAnalytics = false;
      }
    },

    /**
     * Format temperature for display
     */
    formatTemperature(temp) {
      return temp.toFixed(1);
    }
  },
  created() {
    this.analyticsService = new AnalyticsService();
    this.loadPreviewData();
  },
  watch: {
    'equipment.id': function(newId, oldId) {
      if (newId !== oldId) {
        this.loadPreviewData();
      }
    }
  }
};
</script>

<template>
  <section class="control-panel op-card">
    <h2 class="control-panel-title">{{ $t('equipment.control.title') }}</h2>

    <div class="control-block">
      <h3 class="section-title">{{ $t('equipment.control.powerControl') }}</h3>
      <equipment-power-toggle :is-powered-on="equipment.isPoweredOn" @toggle="onTogglePower" />
    </div>

    <div class="control-block" :class="{ 'is-off': !equipment.isPoweredOn }">
      <h3 class="section-title">{{ $t('equipment.control.temperatureSetting') }}</h3>
      <equipment-temperature-control
          :current-temperature="equipment.currentTemperature"
          :set-temperature="equipment.setTemperature"
          :optimal-min="equipment.optimalTemperatureMin"
          :optimal-max="equipment.optimalTemperatureMax"
          :disabled="!equipment.isPoweredOn"
          @update-temperature="onUpdateTemperature" />
      <p v-if="!equipment.isPoweredOn" class="off-note"><i class="pi pi-info-circle" aria-hidden="true"></i>{{ $t('equipment.control.offNote') }}</p>
    </div>

    <div class="status-line">
      <span class="status-line__label">{{ $t('equipment.statusLabel') }}</span>
      <op-status-badge kind="temperature" :value="temperatureStatus" />
    </div>

    <div class="control-block control-block--chart">
      <h3 class="section-title">{{ $t('equipment.control.temperatureOverTime') }}</h3>
      <div v-if="loadingAnalytics" class="analytics-loading">
        <pv-progress-spinner style="width:32px; height:32px" aria-hidden="true" />
        <span>{{ $t('equipment.control.loadingAnalytics') }}</span>
      </div>
      <temperature-chart-component
          v-else-if="readings.length"
          :readings="readings"
          :min="equipment.optimalTemperatureMin"
          :max="equipment.optimalTemperatureMax"
          height="180px" />
      <p v-else class="off-note">{{ $t('dashboard.noReadings') }}</p>

      <router-link :to="{ name: 'equipment-analytics', params: { id: equipment.id } }" class="view-analytics">
        <i class="pi pi-chart-line" aria-hidden="true"></i>
        {{ $t('equipment.control.viewFullAnalytics') }}
      </router-link>
    </div>
  </section>
</template>

<style scoped>
.control-panel-title { font-size: var(--op-text-xl); color: var(--op-text-strong); margin-bottom: var(--op-space-4); }
.section-title { font-size: var(--op-text-base); font-weight: 700; color: var(--op-text-muted); margin-bottom: var(--op-space-3); }

/* sub-blocks inside the clay panel stay flat: hairline separators only */
.control-block { padding: var(--op-space-4) 0; border-top: 1px solid var(--op-border); }
.control-block:first-of-type { border-top: 0; padding-top: 0; }
.control-block.is-off .section-title { opacity: 0.8; }
.off-note { display: flex; gap: var(--op-space-2); align-items: center; margin-top: var(--op-space-3); font-size: var(--op-text-sm); color: var(--op-text-muted); }

.status-line { display: flex; align-items: center; gap: var(--op-space-3); padding: var(--op-space-3) 0; border-top: 1px solid var(--op-border); }
.status-line__label { font-weight: 700; color: var(--op-text-muted); font-size: var(--op-text-sm); }

.analytics-loading { display: flex; align-items: center; gap: var(--op-space-3); color: var(--op-text-muted); padding: var(--op-space-4) 0; }
.view-analytics {
  display: inline-flex; align-items: center; gap: var(--op-space-2); margin-top: var(--op-space-3); min-height: 44px;
  color: var(--op-brand); font-weight: 700; text-decoration: none;
}
.view-analytics:hover { text-decoration: underline; }
</style>

<script>
import { formatTemp } from '../../shared/format.js';

export default {
  name: 'equipment-temperature-sensor-dialog',
  props: {
    visible: { type: Boolean, default: false },
    equipment: { type: Object, default: null }
  },
  emits: ['update:visible'],
  computed: {
    currentTemperature() {
      return Number(this.equipment?.currentTemperature ?? 0);
    },
    range() {
      const optimalMin = Number(this.equipment?.optimalTemperatureMin ?? this.currentTemperature);
      const optimalMax = Number(this.equipment?.optimalTemperatureMax ?? this.currentTemperature);
      const min = Math.floor(Math.min(optimalMin, this.currentTemperature) - 5);
      const max = Math.ceil(Math.max(optimalMax, this.currentTemperature) + 5);
      return { min, max: max > min ? max : min + 1 };
    },
    fillPercentage() {
      const percentage = ((this.currentTemperature - this.range.min) / (this.range.max - this.range.min)) * 100;
      return Math.min(100, Math.max(0, percentage));
    }
  },
  methods: {
    formatTemp,
    close() {
      this.$emit('update:visible', false);
    }
  }
};
</script>

<template>
  <pv-dialog
      :visible="visible"
      modal
      :header="$t('equipment.sensor.title')"
      :style="{ width: 'min(92vw, 520px)' }"
      @update:visible="$emit('update:visible', $event)"
  >
    <div v-if="equipment" class="sensor">
      <div class="sensor__device" aria-hidden="true"><i class="pi pi-wifi"></i></div>
      <div>
        <p class="sensor__eyebrow">{{ $t('equipment.sensor.device') }}</p>
        <p class="sensor__equipment">{{ equipment.name }}</p>
      </div>

      <section class="sensor__reading" :aria-label="$t('equipment.sensor.currentTemperature')">
        <div class="sensor__heading">
          <span>{{ $t('equipment.sensor.currentTemperature') }}</span>
          <strong>{{ formatTemp(currentTemperature, $i18n.locale) }}<small>°C</small></strong>
        </div>
        <div
            class="sensor__bar"
            role="progressbar"
            :aria-label="$t('equipment.sensor.currentTemperature')"
            :aria-valuemin="range.min"
            :aria-valuemax="range.max"
            :aria-valuenow="currentTemperature"
        >
          <span class="sensor__fill" :style="{ width: `${fillPercentage}%` }"></span>
          <span class="sensor__marker" :style="{ left: `${fillPercentage}%` }"></span>
        </div>
        <div class="sensor__scale" aria-hidden="true">
          <span>{{ formatTemp(range.min, $i18n.locale) }}°C</span>
          <span>{{ formatTemp(range.max, $i18n.locale) }}°C</span>
        </div>
      </section>
    </div>

    <template #footer>
      <pv-button :label="$t('common.close')" severity="secondary" @click="close" />
    </template>
  </pv-dialog>
</template>

<style scoped>
.sensor { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--op-space-3); align-items: center; }
.sensor__device {
  display: grid; place-items: center; width: 48px; height: 48px;
  border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md);
  background: var(--op-clay-tint); color: var(--op-brand-strong); font-size: var(--op-text-xl);
}
.sensor__eyebrow { color: var(--op-text-muted); font-size: var(--op-text-sm); font-weight: 700; }
.sensor__equipment { color: var(--op-text-strong); font-weight: 800; overflow-wrap: anywhere; }
.sensor__reading {
  grid-column: 1 / -1; display: grid; gap: var(--op-space-3); margin-top: var(--op-space-2);
  padding: var(--op-space-4); border: 1px solid var(--op-border); border-radius: var(--op-radius-lg); background: var(--op-field);
}
.sensor__heading { display: flex; align-items: end; justify-content: space-between; gap: var(--op-space-3); color: var(--op-text-muted); font-weight: 700; }
.sensor__heading strong { color: var(--op-text-strong); font-size: var(--op-text-3xl); line-height: 1; font-variant-numeric: tabular-nums; }
.sensor__heading small { margin-left: 2px; font-size: var(--op-text-lg); }
.sensor__bar {
  position: relative; height: 16px; overflow: visible; border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-pill); background: var(--op-surface);
}
.sensor__fill { display: block; height: 100%; border-radius: inherit; background: var(--op-primary); }
.sensor__marker {
  position: absolute; top: 50%; width: 4px; height: 24px; border-radius: var(--op-radius-pill);
  background: var(--op-brand-strong); transform: translate(-50%, -50%);
}
.sensor__scale { display: flex; justify-content: space-between; color: var(--op-text-muted); font-size: var(--op-text-xs); font-variant-numeric: tabular-nums; }
@media (max-width: 420px) { .sensor__heading { align-items: flex-start; flex-direction: column; } }
</style>

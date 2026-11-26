<script>
import { cssVar } from '../../shared/theme/palette.js';
import { formatTemp } from '../../shared/format.js';
import { animateNumber } from '../../shared/animate-number.js';
/**
 * @component equipment-temperature-control
 * @description Control for adjusting equipment temperature
 */
export default {
  name: "equipment-temperature-control",
  props: {
    /**
     * @type {Number}
     * @description Current temperature of the equipment
     */
    currentTemperature: {
      type: Number,
      required: true
    },

    /**
     * @type {Number}
     * @description Set/target temperature of the equipment
     */
    setTemperature: {
      type: Number,
      required: true
    },

    /**
     * @type {Number}
     * @description Minimum optimal temperature
     */
    optimalMin: {
      type: Number,
      required: true
    },

    /**
     * @type {Number}
     * @description Maximum optimal temperature
     */
    optimalMax: {
      type: Number,
      required: true
    },

    /**
     * @type {Boolean}
     * @description Whether control is disabled
     */
    disabled: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      /**
       * @type {Number}
       * @description Temperature value for the slider
       */
      temperatureValue: this.setTemperature,
      // displayed values ease toward the real ones when a reading changes
      shownCurrent: this.currentTemperature,
      stopCurrent: null
    };
  },
  watch: {
    setTemperature(newValue) {
      this.temperatureValue = newValue;
    },
    currentTemperature(next) {
      this.stopCurrent?.();
      this.stopCurrent = animateNumber(this.shownCurrent, next, (v) => { this.shownCurrent = v; });
    }
  },
  beforeUnmount() {
    this.stopCurrent?.();
  },
  computed: {
    /**
     * Determines color based on temperature value
     * @returns {string} CSS color value
     */
    temperatureColor() {
      if (this.temperatureValue < this.optimalMin) {
        return cssVar('--op-info'); // Cold - blue
      } else if (this.temperatureValue > this.optimalMax) {
        return cssVar('--op-danger'); // Hot - red
      }
      return cssVar('--op-success'); // Optimal - green
    },

    /**
     * Gets the slider min/max values
     * @returns {Object} Min and max values
     */
    sliderRange() {
      // Set range to extend beyond optimal range
      const rangeExtension = 5;
      return {
        min: Math.floor(this.optimalMin - rangeExtension),
        max: Math.ceil(this.optimalMax + rangeExtension)
      };
    }
  },
  methods: {
    formatTemp,
    /**
     * Applies temperature change
     * @emits update-temperature
     */
    applyTemperatureChange() {
      this.$emit('update-temperature', this.temperatureValue);
    },

    /**
     * Increases temperature by 0.5 degree
     */
    increaseTemperature() {
      if (this.temperatureValue < this.sliderRange.max) {
        this.temperatureValue += 0.5;
        this.applyTemperatureChange();
      }
    },

    /**
     * Decreases temperature by 0.5 degree
     */
    decreaseTemperature() {
      if (this.temperatureValue > this.sliderRange.min) {
        this.temperatureValue -= 0.5;
        this.applyTemperatureChange();
      }
    }
  }
}
</script>

<template>
  <div class="tc" :class="{ 'is-disabled': disabled }">
    <div class="tc__readouts">
      <div class="tc__read">
        <span class="tc__label">{{ $t('equipment.control.current') }}</span>
        <span class="tc__value">{{ formatTemp(shownCurrent, $i18n.locale) }}<small>°C</small></span>
      </div>
      <div class="tc__read tc__read--set">
        <span class="tc__label">{{ $t('equipment.control.set') }}</span>
        <span class="tc__value" :style="{ color: temperatureColor }">{{ formatTemp(temperatureValue, $i18n.locale) }}<small>°C</small></span>
      </div>
    </div>

    <div class="tc__row">
      <button type="button" class="tc__step" :aria-label="$t('equipment.control.decrease')" :disabled="disabled || temperatureValue <= sliderRange.min" @click="decreaseTemperature">
        <i class="pi pi-minus" aria-hidden="true"></i>
      </button>
      <pv-slider
          v-model="temperatureValue"
          :min="sliderRange.min"
          :max="sliderRange.max"
          :step="0.5"
          class="tc__slider"
          :disabled="disabled"
          :aria-label="$t('equipment.control.temperatureSetting')"
          @slide-end="applyTemperatureChange" />
      <button type="button" class="tc__step" :aria-label="$t('equipment.control.increase')" :disabled="disabled || temperatureValue >= sliderRange.max" @click="increaseTemperature">
        <i class="pi pi-plus" aria-hidden="true"></i>
      </button>
    </div>

    <p class="tc__range">{{ $t('equipment.control.optimalRange') }}: {{ formatTemp(optimalMin, $i18n.locale) }} / {{ formatTemp(optimalMax, $i18n.locale) }} °C</p>
  </div>
</template>

<style scoped>
.tc { display: flex; flex-direction: column; gap: var(--op-space-4); }
.tc__readouts { display: flex; justify-content: space-between; gap: var(--op-space-4); }
.tc__read { display: grid; gap: 2px; }
.tc__read--set { text-align: right; }
.tc__label { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); }
.tc__value { font-size: var(--op-text-3xl); font-weight: 800; line-height: 1.05; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.tc__value small { font-size: var(--op-text-lg); font-weight: 700; margin-left: 2px; }

.tc__row { display: flex; align-items: center; gap: var(--op-space-4); }
.tc__slider { flex: 1; }
/* clay stepper buttons: raised at rest, sunk while pressed */
.tc__step {
  flex-shrink: 0; width: 44px; height: 44px; border-radius: var(--op-radius-md); border: 1px solid var(--op-border-strong);
  background: var(--op-surface); color: var(--op-brand-strong); cursor: pointer; display: grid; place-items: center;
  box-shadow: var(--op-clay-1); transition: box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), background-color var(--op-dur-fast) var(--op-ease-out);
}
.tc__step:hover:not(:disabled) { background: var(--op-clay-tint); }
.tc__step:active:not(:disabled) { box-shadow: var(--op-clay-pressed); transform: translateY(1px); }
.tc__step:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }
.tc__range { font-size: var(--op-text-sm); color: var(--op-text-muted); text-align: center; font-variant-numeric: tabular-nums; }
.is-disabled { opacity: 0.7; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .tc__step { transition: none; } .tc__step:active:not(:disabled) { transform: none; } }
</style>

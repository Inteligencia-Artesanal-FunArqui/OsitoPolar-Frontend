<script>
import ToggleSwitch from 'primevue/toggleswitch';

export default {
  name: "equipment-power-toggle",
  components: {
    ToggleSwitch
  },
  props: {
    /**
     * @type {Boolean}
     * @description Current power state
     */
    isPoweredOn: {
      type: Boolean,
      required: true
    }
  },
  emits: ['toggle'],
  methods: {
    /**
     * Toggles the power state
     * @emits toggle
     */
    togglePower() {
      this.$emit('toggle', !this.isPoweredOn);
    }
  }
}
</script>

<template>
  <div class="power-toggle">
    <div class="toggle-container">
          <toggle-switch
              :modelValue="isPoweredOn"
              @update:modelValue="togglePower"
              class="power-switch"
            />
      <span
          class="power-label"
          :style="{ color: isPoweredOn ? 'var(--op-success)' : 'var(--op-text-muted)' }"
      >
        {{ isPoweredOn ? $t('equipment.control.on') : $t('equipment.control.off') }}
      </span>
    </div>

    <div class="power-button">
      <button
          class="round-button"
          :class="{ 'active': isPoweredOn }"
          :aria-label="$t('equipment.control.power')"
          :aria-pressed="isPoweredOn"
          @click="togglePower"
      >
        <i class="pi pi-power-off" aria-hidden="true"></i>
      </button>
      <span class="button-label">{{ $t('equipment.control.power') }}</span>
    </div>
  </div>
</template>

<style scoped>
.power-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3rem;
}

.toggle-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.power-label {
  font-weight: bold;
  font-size: 1.2rem;
}

.power-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.round-button {
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  border: none;
  background-color: var(--op-surface-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--op-clay-1);
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
}

.round-button i {
  font-size: 1.5rem;
  color: var(--op-text-muted);
  transition: color 0.3s ease;
}

.round-button.active {
  background-color: var(--op-success);
}

.round-button.active i {
  color: var(--op-on-primary);
}

.button-label {
  font-size: 0.9rem;
  color: var(--op-text-muted);
}
</style>

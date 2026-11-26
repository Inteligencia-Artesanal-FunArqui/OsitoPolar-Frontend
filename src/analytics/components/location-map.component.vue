<script>
import { LocationService } from '../services/location.service.js';

/**
 * @component location-map
 * @description Clean map component using iframe with external location service
 */
export default {
  name: "location-map",
  props: {
    equipment: {
      type: Array,
      required: true,
      default: () => []
    },
    selectedId: {
      type: [Number, String],
      default: null
    },
    height: {
      type: String,
      default: '350px'
    },
    showControls: {
      type: Boolean,
      default: true
    }
  },
  emits: ['select-equipment', 'location-detected', 'location-clicked', 'location-error'],
  data() {
    return {
      demoMode: import.meta.env.VITE_DEMO_MODE === 'true',
      locationService: null,
      currentLocation: null,
      locationError: null,
      isLoadingLocation: false,
      mapCenter: { lat: -12.046374, lng: -77.042793 }, // Lima, Peru
      zoom: 13,
      retryCount: 0,
      maxRetries: 3
    }
  },
  computed: {
    /**
     * Generate clean Google Maps iframe URL
     */
    mapUrl() {
      if (this.equipment.length === 0) {
        // Simple map if no equipment
        return this.locationService?.generateMapsUrl(this.mapCenter, this.zoom) ||
            `https://maps.google.com/maps?q=${this.mapCenter.lat},${this.mapCenter.lng}&z=${this.zoom}&output=embed`;
      }

      // Map with equipment markers
      return this.locationService?.generateMapsUrlWithMarkers(
          this.equipment,
          this.mapCenter,
          this.zoom
      ) || `https://maps.google.com/maps?q=${this.mapCenter.lat},${this.mapCenter.lng}&z=${this.zoom}&output=embed`;
    },

    /**
     * Selected equipment data
     */
    selectedEquipment() {
      return this.equipment.find(eq => eq.id == this.selectedId);
    },

    /**
     * Equipment count for display
     */
    equipmentCount() {
      return this.equipment.length;
    },

    /**
     * Location status message
     */
    locationStatusMessage() {
      if (this.demoMode) return this.$t('map.demoLocation'); // geolocation is disabled offline, don't wait forever
      if (this.locationError) return this.locationError.userMessage || this.$t('map.locationError');
      if (this.currentLocation) return this.$t('map.locationDetected');
      return this.$t('map.gettingLocation');
    },

    /**
     * Check if we should show retry button
     */
    shouldShowRetry() {
      return this.locationError && this.retryCount < this.maxRetries;
    }
  },
  methods: {
    /**
     * Initialize location service
     */
    initLocationService() {
      this.locationService = new LocationService();

      // Add event listener for location service events
      this.locationService.addEventListener(this.handleLocationEvent);
    },

    /**
     * Handle location service events
     * @param {string} event - Event type
     * @param {*} data - Event data
     */
    handleLocationEvent(event, data) {
      switch (event) {
        case 'location-detected':
          this.currentLocation = data;
          this.isLoadingLocation = false;
          this.locationError = null;
          this.retryCount = 0;
          this.$emit('location-detected', data);
          this.showToast('success', this.$t('map.locationDetectedOk'));
          this.findNearestEquipment();
          break;

        case 'location-updated':
          this.currentLocation = data;
          this.$emit('location-detected', data);
          break;

        case 'location-error':
          this.locationError = data;
          this.isLoadingLocation = false;
          this.$emit('location-error', data);
          this.showToast('error', data.userMessage);
          break;
      }
    },

    /**
     * Get current location
     */
    async getCurrentLocation() {
      if (this.demoMode) return;
      if (!this.locationService) {
        this.initLocationService();
      }

      this.isLoadingLocation = true;
      this.locationError = null;

      try {
        await this.locationService.getCurrentPosition();
        // Success is handled by event listener
      } catch (error) {
        // Error is handled by event listener
        this.retryCount++;
      }
    },

    /**
     * Retry getting location
     */
    retryLocation() {
      if (this.retryCount < this.maxRetries) {
        this.getCurrentLocation();
      }
    },

    /**
     * Find nearest equipment to user location
     */
    findNearestEquipment() {
      if (!this.currentLocation || this.equipment.length === 0) return;

      const nearest = this.locationService.findNearest(this.currentLocation, this.equipment);

      if (nearest) {
        const distanceKm = (nearest.distance / 1000).toFixed(2);
        this.showToast('info', `Nearest: ${nearest.name} (${distanceKm} km away)`);
      }
    },

    /**
     * Center map on current location
     */
    centerOnCurrentLocation() {
      if (this.currentLocation) {
        this.mapCenter = {
          lat: this.currentLocation.lat,
          lng: this.currentLocation.lng
        };
        this.zoom = 16;
        this.showToast('info', this.$t('map.centeredOnYou'));
      }
    },

    /**
     * Center map on selected equipment
     */
    centerOnEquipment() {
      if (this.selectedEquipment?.location?.coordinates) {
        this.mapCenter = {
          lat: this.selectedEquipment.location.coordinates.lat,
          lng: this.selectedEquipment.location.coordinates.lng
        };
        this.zoom = 16;
        this.showToast('info', this.$t('map.centeredOn', { name: this.selectedEquipment.name }));
      }
    },

    /**
     * Open in Google Maps app
     */
    openInGoogleMaps() {
      if (this.demoMode) return;
      const center = `${this.mapCenter.lat},${this.mapCenter.lng}`;
      const url = `https://www.google.com/maps?q=${center}&z=${this.zoom}`;
      window.open(url, '_blank');
    },

    /**
     * Handle equipment selection from list
     */
    selectEquipment(equipment) {
      this.$emit('select-equipment', equipment.id);
      this.centerOnEquipment();
    },

    /**
     * Show toast notification
     */
    showToast(severity, message) {
      if (this.$toast) {
        this.$toast.add({
          severity,
          summary: severity === 'success' ? this.$t('map.location') :
              severity === 'error' ? this.$t('common.error') : this.$t('common.info'),
          detail: message,
          life: 3000
        });
      }
    },

    /**
     * Get temperature status class
     */
    // status is carried by icon + hidden label, not by colour alone
    statusIcon(status) {
      return { critical: 'pi pi-times-circle', warning: 'pi pi-exclamation-triangle' }[status] || 'pi pi-check-circle';
    },
    getTemperatureStatus(equipment) {
      const temp = equipment.currentTemperature;
      const min = equipment.optimalTemperatureMin;
      const max = equipment.optimalTemperatureMax;

      if (temp < min - 2 || temp > max + 2) return 'critical';
      if (temp < min || temp > max) return 'warning';
      return 'normal';
    }
  },
  watch: {
    selectedId() {
      // Auto-center when equipment is selected externally
      if (this.selectedEquipment) {
        this.centerOnEquipment();
      }
    }
  },
  mounted() {
    if (!this.demoMode) {
      this.initLocationService();
      this.getCurrentLocation();
    }
  },
  beforeUnmount() {
    if (this.locationService) {
      this.locationService.removeEventListener(this.handleLocationEvent);
      this.locationService.destroy();
    }
  }
}
</script>

<template>
  <div class="map-wrapper" :style="{ height }">
    <!-- Header -->
    <div class="map-header">
      <div class="map-title">
        <h3>{{ $t('map.title') }}</h3>
        <span class="equipment-count" v-if="equipmentCount > 0">
          {{ $t('map.devices', { count: equipmentCount }, equipmentCount) }}
        </span>
      </div>

      <!-- Controls (NO superpuestos) -->
      <div class="map-actions" v-if="showControls">
        <button
            class="action-btn location-btn"
            :class="{ 'loading': isLoadingLocation }"
            @click="getCurrentLocation"
            :disabled="isLoadingLocation"
            :title="$t('map.getLocation')"
            :aria-label="$t('map.getLocation')"
        >
          <i class="pi pi-map-marker" aria-hidden="true" v-if="!isLoadingLocation"></i>
          <i class="pi pi-spin pi-spinner" aria-hidden="true" v-else></i>
        </button>

        <button
            v-if="currentLocation"
            class="action-btn center-btn"
            @click="centerOnCurrentLocation"
            :title="$t('map.centerOnMe')"
            :aria-label="$t('map.centerOnMe')"
        >
          <i class="pi pi-crosshairs" aria-hidden="true"></i>
        </button>

        <button
            v-if="selectedEquipment"
            class="action-btn equipment-btn"
            @click="centerOnEquipment"
            :title="$t('map.centerOnEquipment')"
            :aria-label="$t('map.centerOnEquipment')"
        >
          <i class="pi pi-building" aria-hidden="true"></i>
        </button>

        <button
            class="action-btn external-btn"
            @click="openInGoogleMaps"
            :title="$t('map.openInMaps')"
            :aria-label="$t('map.openInMaps')"
        >
          <i class="pi pi-external-link" aria-hidden="true"></i>
        </button>
      </div>
    </div>

    <!-- Status Bar -->
    <div class="status-bar">
      <div class="location-status"
           :class="{
             'success': currentLocation,
             'error': locationError,
             'loading': isLoadingLocation
           }">
        <i class="pi" :class="{
          'pi-check': currentLocation,
          'pi-exclamation-triangle': locationError,
          'pi-spin pi-spinner': isLoadingLocation
        }"></i>
        <span>{{ locationStatusMessage }}</span>

        <button
            v-if="shouldShowRetry"
            class="retry-btn"
            @click="retryLocation"
            :title="$t('map.retryLocation')"
            :aria-label="$t('map.retryLocation')"
        >
          <i class="pi pi-refresh" aria-hidden="true"></i>
        </button>
      </div>

      <div class="selected-info" v-if="selectedEquipment">
        <i class="pi pi-building" aria-hidden="true"></i>
        <span>{{ selectedEquipment.name }}</span>
        <span class="temp" :class="`temp-${getTemperatureStatus(selectedEquipment)}`">
          <i :class="statusIcon(getTemperatureStatus(selectedEquipment))" aria-hidden="true"></i>
          {{ selectedEquipment.currentTemperature.toFixed(1) }}°C
          <span class="op-sr-only">{{ $t(`badge.temperature.${getTemperatureStatus(selectedEquipment)}`) }}</span>
        </span>
      </div>
    </div>

    <!-- Map Container -->
    <div class="map-container">
      <p v-if="demoMode" class="demo-map-note">{{ $t('map.demoNote') }}</p>
      <iframe v-else
          :src="mapUrl"
          class="map-iframe"
          frameborder="0"
          style="border:0;"
          allowfullscreen=""
          loading="lazy"
          :title="$t('map.iframeTitle', { count: equipmentCount })"
      ></iframe>
    </div>

    <!-- Equipment List (Bottom) -->
    <div class="equipment-list" v-if="equipment.length > 0">
      <div
          v-for="equip in equipment"
          :key="equip.id"
          class="equipment-item"
          :class="{
          'active': equip.id == selectedId,
          [`status-${getTemperatureStatus(equip)}`]: true
        }"
          @click="selectEquipment(equip)"
          :title="`${equip.name} - ${equip.currentTemperature.toFixed(1)}°C`"
      >
        <div class="item-info">
          <div class="item-name">{{ equip.name }}</div>
          <div class="item-location">{{ equip.location?.name || equip.locationName || $t('common.notSpecified') }}</div>
        </div>
        <div class="item-temp">
          <i :class="statusIcon(getTemperatureStatus(equip))" class="item-status-icon" aria-hidden="true"></i>
          {{ equip.currentTemperature.toFixed(1) }}°C
          <span class="op-sr-only">{{ $t(`badge.temperature.${getTemperatureStatus(equip)}`) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-wrapper {
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-lg);
  box-shadow: var(--op-clay-2);
  background: var(--op-surface);
}

.map-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: var(--op-surface-muted);
  border-bottom: 1px solid var(--op-border);
}

.map-title h3 {
  margin: 0;
  font-size: 1.1rem;
  color: var(--op-text);
  font-weight: 600;
}

.equipment-count {
  font-size: 0.85rem;
  color: var(--op-text-muted);
  background: var(--op-clay-tint);
  padding: 4px 8px;
  border-radius: 12px;
  margin-left: 8px;
}

.map-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 8px;
  background: var(--op-brand);
  color: var(--op-on-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
  font-size: 0.9rem;
}

@media (hover: hover) { .action-btn:hover {
  background: var(--op-brand-hover);
  transform: translateY(-1px);
  box-shadow: var(--op-clay-2);
} }

.action-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.action-btn.loading {
  animation: pulse 1.5s infinite;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  background: var(--op-surface-muted);
  border-bottom: 1px solid var(--op-border);
  min-height: 48px;
}

.location-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  font-weight: 500;
}

.location-status.success {
  color: var(--op-success);
}

.location-status.error {
  color: var(--op-danger);
}

.location-status.loading {
  color: var(--op-text-muted);
}

.retry-btn {
  background: none;
  border: none;
  color: inherit;
  cursor: pointer;
  padding: 4px;
  min-width: 44px;
  min-height: 44px;
  border-radius: 4px;
  transition: background-color var(--op-dur-base) var(--op-ease-out);
}

.retry-btn:hover {
  background: var(--op-clay-tint);
}

.selected-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--op-text);
}

.temp {
  position: relative;
  font-weight: bold;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.8rem;
}

.temp-normal { color: var(--op-success-text); background: var(--op-success-soft); }
.temp-warning { color: var(--op-warn-text); background: var(--op-warn-soft); }
.temp-critical { color: var(--op-danger-text); background: var(--op-danger-soft); }

.map-container {
  flex: 1;
  position: relative;
  min-height: 250px;
}

.map-iframe {
  width: 100%;
  height: 100%;
  border: none;
  filter: hue-rotate(220deg) saturate(1.2) brightness(0.9);
}

.equipment-list {
  display: flex;
  gap: 8px;
  padding: 16px 20px;
  background: var(--op-surface);
  overflow-x: auto;
  border-top: 1px solid var(--op-border);
}

.equipment-item {
  min-width: 140px;
  padding: 12px;
  border-radius: 8px;
  background: var(--op-surface-muted);
  border: 2px solid transparent;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

@media (hover: hover) { .equipment-item:hover {
  transform: translateY(-2px);
  box-shadow: var(--op-clay-2);
} }

.equipment-item.active {
  background: var(--op-clay-tint);
  border-color: var(--op-brand);
}

/* status = icon + label inside the item (see .item-status-icon), tinted fill for warning/critical */
.equipment-item.status-warning { background: var(--op-warn-soft); }
.equipment-item.status-critical { background: var(--op-danger-soft); }
.item-status-icon { font-size: 0.85rem; margin-right: 2px; }
.status-warning .item-status-icon { color: var(--op-warn-text); }
.status-critical .item-status-icon { color: var(--op-danger-text); }
.status-normal .item-status-icon { color: var(--op-success); }

.item-info {
  flex: 1;
}

.item-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--op-text);
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 80px;
}

.item-location {
  font-size: 0.75rem;
  color: var(--op-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 80px;
}

.item-temp {
  position: relative; /* keeps the sr-only label inside the scrolling strip */
  font-size: 0.9rem;
  font-weight: bold;
  color: var(--op-brand);
}

/* Animations */
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}

/* Responsive design */
@media (max-width: 768px) {
  .map-header {
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }

  .map-actions {
    justify-content: center;
  }

  .status-bar {
    flex-direction: column;
    gap: 8px;
    align-items: stretch;
  }

  .equipment-list {
    padding: 12px 16px;
  }

  .equipment-item {
    min-width: 120px;
    padding: 10px;
  }
}

.demo-map-note { padding: 2rem; color: var(--op-brand-strong); }

@media (prefers-reduced-motion: reduce) {
  .action-btn.loading { animation: none; opacity: 0.6; }
}
</style>
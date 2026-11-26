<script>
import { EquipmentService } from '../../equipment/services/equipment.service.js';
import { RentalCatalogService } from '../../rental/services/rental-catalog.service.js';
import { equipmentTypeKey } from '../../shared/badge-tokens.js';

export default {
  name: 'home-dashboard-summary',
  data() {
    return {
      userEquipment: [],
      rentalEquipment: [],
      loadingUserEquipment: true,
      loadingRentalEquipment: true,
      equipmentService: null,
      rentalService: null
    };
  },
  computed: {
    featuredUserEquipment() {
      return this.userEquipment.slice(0, 2);
    },
    featuredRentalEquipment() {
      return this.rentalEquipment.slice(0, 2);
    }
  },
  methods: {
    async loadUserEquipment() {
      try {
        this.loadingUserEquipment = true;
        this.userEquipment = await this.equipmentService.getAllEquipments();
      } catch (error) {
        console.error('Error loading user equipment:', error);
      } finally {
        this.loadingUserEquipment = false;
      }
    },

    async loadRentalEquipment() {
      try {
        this.loadingRentalEquipment = true;
        const response = await this.rentalService.getAllRentalEquipment();
        this.rentalEquipment = this.rentalService.mapRentalEquipment(response.data);
      } catch (error) {
        console.error('Error loading rental equipment:', error);
      } finally {
        this.loadingRentalEquipment = false;
      }
    },

    goToMyEquipment() {
      this.$router.push('/equipment');
    },

    goToRentalCatalog() {
      this.$router.push('/rental');
    },

    getEquipmentImage(equipment) {
      return equipment.imageUrl || '';
    },

    getEquipmentTypeLabel(type) {
      const key = equipmentTypeKey(type);
      return this.$te(key) ? this.$t(key) : (type || '');
    }
  },
  created() {
    this.equipmentService = new EquipmentService();
    this.rentalService = new RentalCatalogService();
    this.loadUserEquipment();
    this.loadRentalEquipment();
  }
};
</script>

<template>
  <div class="home-dashboard-summary">
    <!-- My Equipment Section -->
    <div class="equipment-section">
      <div class="section-header" role="link" tabindex="0" @click="goToMyEquipment" @keydown.enter="goToMyEquipment">
        <h2 class="section-title">{{ $t('home.dashboard.myEquipment') }}</h2>
        <i class="pi pi-arrow-right" aria-hidden="true"></i>
      </div>

      <div class="equipment-grid">
        <div v-if="loadingUserEquipment" class="loading-placeholder">
          <div class="skeleton-card" v-for="n in 2" :key="n"></div>
        </div>

        <div v-else-if="featuredUserEquipment.length === 0" class="empty-state">
          <i class="pi pi-inbox" aria-hidden="true"></i>
          <p>{{ $t('home.dashboard.noEquipment') }}</p>
          <button @click="$router.push('/equipment/new')" class="add-equipment-btn">
            {{ $t('home.dashboard.addEquipment') }}
          </button>
        </div>

        <div v-else class="equipment-cards">
          <div
              v-for="equipment in featuredUserEquipment"
              :key="equipment.id"
              class="equipment-card"
              @click="$router.push(`/equipment/${equipment.id}`)"
          >
            <div class="card-image">
              <img
                  v-if="getEquipmentImage(equipment)"
                  :src="getEquipmentImage(equipment)"
                  :alt="equipment.name"
              />
              <i v-else class="pi pi-box card-image__placeholder" aria-hidden="true"></i>
              <op-status-badge class="status-indicator" kind="temperature" :value="equipment.getTemperatureStatus()" />
            </div>
            <div class="card-content">
              <h3 class="equipment-name">{{ equipment.name }}</h3>
              <p class="equipment-type">{{ getEquipmentTypeLabel(equipment.type) }}</p>
              <div class="temperature-info">
                <span class="current-temp">{{ equipment.currentTemperature.toFixed(1) }}°C</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Rental Equipment Section -->
    <div class="equipment-section">
      <div class="section-header" role="link" tabindex="0" @click="goToRentalCatalog" @keydown.enter="goToRentalCatalog">
        <h2 class="section-title">{{ $t('home.dashboard.rentEquipment') }}</h2>
        <i class="pi pi-arrow-right" aria-hidden="true"></i>
      </div>

      <div class="equipment-grid">
        <div v-if="loadingRentalEquipment" class="loading-placeholder">
          <div class="skeleton-card" v-for="n in 2" :key="n"></div>
        </div>

        <div v-else-if="featuredRentalEquipment.length === 0" class="empty-state">
          <i class="pi pi-inbox" aria-hidden="true"></i>
          <p>{{ $t('home.dashboard.noRentalEquipment') }}</p>
        </div>

        <div v-else class="equipment-cards">
          <div
              v-for="equipment in featuredRentalEquipment"
              :key="equipment.id"
              class="equipment-card rental-card"
              @click="$router.push(`/rental/checkout/${equipment.id}`)"
          >
            <div class="card-image">
              <img
                  v-if="getEquipmentImage(equipment)"
                  :src="getEquipmentImage(equipment)"
                  :alt="equipment.name"
              />
              <i v-else class="pi pi-box card-image__placeholder" aria-hidden="true"></i>
              <div class="availability-badge" v-if="equipment.isAvailable">
                {{ $t('home.dashboard.available') }}
              </div>
            </div>
            <div class="card-content">
              <h3 class="equipment-name">{{ equipment.name }}</h3>
              <p class="equipment-model">{{ equipment.model }}</p>
              <div class="price-info">
                <span class="price">{{ equipment.currency }} {{ equipment.monthlyPrice }}</span>
                <span class="period">/ {{ $t('rental.perMonth') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-dashboard-summary {
  display: flex;
  gap: 3rem;
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.equipment-section {
  flex: 1;
  min-width: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
  border-bottom: 2px solid transparent;
}

.section-header:hover {
  border-bottom-color: var(--op-brand);
}

.section-header:hover .section-title {
  color: var(--op-brand);
}

@media (hover: hover) { .section-header:hover i { color: var(--op-brand); } }

.section-title {
  color: var(--op-brand);
  font-size: 2rem;
  font-weight: 600;
  margin: 0;
  transition: color var(--op-dur-base) var(--op-ease-out);
}

.section-header i {
  font-size: 1.5rem;
  color: var(--op-text-muted);
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
}

.equipment-grid {
  margin-top: 1rem;
}

.equipment-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}

.equipment-card {
  background: var(--op-surface);
  border-radius: 16px;
  box-shadow: var(--op-clay-2);
  overflow: hidden;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
  border: 2px solid transparent;
}

@media (hover: hover) { .equipment-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--op-clay-3);
  border-color: var(--op-brand);
} }

.card-image {
  position: relative;
  height: 200px;
  background: var(--op-surface-muted);
  overflow: hidden;
}

.card-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 1rem;
}

/* icon + label chip instead of a colour-only dot */
.status-indicator {
  position: absolute;
  top: 12px;
  right: 12px;
}

.availability-badge {
  position: absolute;
  top: 12px;
  right: 12px;
  background: var(--op-success-soft);
  color: var(--op-success-text);
  border: 1px solid var(--op-success-border);
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 500;
  box-shadow: var(--op-clay-1);
}

.card-content {
  padding: 1.5rem;
}

.equipment-name {
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--op-text);
  margin: 0 0 0.5rem 0;
  line-height: 1.3;
}

.equipment-type,
.equipment-model {
  font-size: 0.9rem;
  color: var(--op-text-muted);
  margin: 0 0 1rem 0;
}

.temperature-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.current-temp {
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--op-brand);
}

.price-info {
  display: flex;
  align-items: baseline;
  gap: 0.25rem;
}

.price {
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--op-brand-strong);
}

.period {
  font-size: 1rem;
  color: var(--op-text-muted);
}

.loading-placeholder {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}

.skeleton-card {
  background: var(--op-surface-muted);
  border-radius: 16px;
  height: 320px;
  animation: skeleton-loading 1.5s ease-in-out infinite alternate;
}

@keyframes skeleton-loading {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0.6;
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 1rem;
  text-align: center;
  color: var(--op-text-muted);
}

.empty-state i {
  font-size: 3rem;
  margin-bottom: 1rem;
  color: var(--op-border-strong);
}

.empty-state p {
  font-size: 1.1rem;
  margin-bottom: 1.5rem;
}

.add-equipment-btn {
  background: var(--op-brand);
  color: var(--op-on-primary);
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
}

@media (hover: hover) { .add-equipment-btn:hover {
  background: var(--op-brand-hover);
  transform: translateY(-2px);
} }

/* Responsive */
@media (max-width: 768px) {
  .home-dashboard-summary {
    flex-direction: column;
    gap: 2rem;
    padding: 1rem;
  }

  .section-title {
    font-size: 1.5rem;
  }

  .equipment-cards {
    grid-template-columns: 1fr;
  }

}

@media (max-width: 480px) {
  .card-content {
    padding: 1rem;
  }

  .equipment-name {
    font-size: 1.1rem;
  }

  .current-temp,
  .price {
    font-size: 1.5rem;
  }
}

.card-image__placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 2.5rem;
  color: var(--op-brand);
  opacity: 0.45;
}

@media (prefers-reduced-motion: reduce) {
  .skeleton-card { animation: none; }
}
</style>
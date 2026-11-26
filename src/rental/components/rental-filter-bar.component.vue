<script>
export default {
  name: 'rental-filter-bar',
  data() {
    return {
      selectedType: 'all',
      priceRange: [0, 1000],
      sortBy: 'price_asc',
      showMobileFilters: false
    };
  },
  computed: {
    equipmentTypes() {
      return [
        { value: 'all', label: this.$t('rental.filter.allEquipment') },
        { value: 'freezer', label: this.$t('rental.filter.freezer') },
        { value: 'cold_room', label: this.$t('rental.filter.coldRoom') },
        { value: 'refrigerator', label: this.$t('rental.filter.refrigerator') }
      ];
    },
    sortOptions() {
      return [
        { value: 'price_asc', label: this.$t('rental.filter.sortOptions.lowToHigh') },
        { value: 'price_desc', label: this.$t('rental.filter.sortOptions.highToLow') },
        { value: 'name_asc', label: this.$t('rental.filter.sortOptions.nameAZ') }
      ];
    },
    selectedTypeLabel() {
      return this.equipmentTypes.find(type => type.value === this.selectedType)?.label || this.$t('rental.filter.allEquipment');
    },
    selectedSortLabel() {
      return this.sortOptions.find(option => option.value === this.sortBy)?.label || this.$t('rental.filter.sortOptions.lowToHigh');
    }
  },
  methods: {
    applyFilters() {
      this.$emit('filter-change', {
        type: this.selectedType,
        minPrice: this.priceRange[0],
        maxPrice: this.priceRange[1],
        sortBy: this.sortBy
      });
    },

    selectEquipmentType(type) {
      this.selectedType = type;
      this.applyFilters();
    },

    selectSortOption(option) {
      this.sortBy = option;
      this.applyFilters();
    },

    updatePriceRange(event) {
      this.priceRange = [event.target.value, this.priceRange[1]];
      this.applyFilters();
    },

    updateMaxPrice(event) {
      this.priceRange = [this.priceRange[0], event.target.value];
      this.applyFilters();
    },

    clearFilters() {
      this.selectedType = 'all';
      this.priceRange = [0, 1000];
      this.sortBy = 'price_asc';
      this.applyFilters();
    },

    toggleMobileFilters() {
      this.showMobileFilters = !this.showMobileFilters;
    }
  },
  watch: {
    selectedType() {
      this.applyFilters();
    },
    sortBy() {
      this.applyFilters();
    }
  }
}
</script>

<template>
  <div class="filter-bar">
    <!-- Mobile Filter Toggle -->
    <div class="mobile-filter-toggle">
      <button @click="toggleMobileFilters" class="filter-toggle-btn">
        <i class="pi pi-filter" aria-hidden="true"></i>
        {{ $t('rental.filter.title') }}
        <i :class="['pi', showMobileFilters ? 'pi-chevron-up' : 'pi-chevron-down']"></i>
      </button>
    </div>

    <!-- Filter Content -->
    <div :class="['filter-content', { 'mobile-visible': showMobileFilters }]">
      <!-- Equipment Type Filter -->
      <div class="filter-section">
        <label class="filter-label">{{ $t('rental.filter.equipmentType') }}</label>
        <div class="custom-dropdown">
          <div class="dropdown-selected" @click="$refs.typeDropdown.classList.toggle('open')">
            <span>{{ selectedTypeLabel }}</span>
            <i class="pi pi-chevron-down" aria-hidden="true"></i>
          </div>
          <div ref="typeDropdown" class="dropdown-options">
            <div
                v-for="type in equipmentTypes"
                :key="type.value"
                @click="selectEquipmentType(type.value); $refs.typeDropdown.classList.remove('open')"
                :class="['dropdown-option', { active: selectedType === type.value }]"
            >
              {{ type.label }}
            </div>
          </div>
        </div>
      </div>

      <!-- Price Range Filter -->
      <div class="filter-section">
        <label class="filter-label">{{ $t('rental.filter.priceRange') }}</label>
        <div class="price-range-container">
          <div class="price-inputs">
            <div class="price-input-group">
              <span class="currency">$</span>
              <input
                  type="number"
                  :value="priceRange[0]"
                  @input="updatePriceRange"
                  min="0"
                  max="1000"
                  class="price-input"
                  :placeholder="$t('rental.filter.minPrice')"
              >
            </div>
            <span class="range-separator">-</span>
            <div class="price-input-group">
              <span class="currency">$</span>
              <input
                  type="number"
                  :value="priceRange[1]"
                  @input="updateMaxPrice"
                  min="0"
                  max="1000"
                  class="price-input"
                  :placeholder="$t('rental.filter.maxPrice')"
              >
            </div>
          </div>

          <!-- Custom Range Slider -->
          <div class="range-slider-container">
            <input
                type="range"
                :value="priceRange[0]"
                @input="updatePriceRange"
                min="0"
                max="1000"
                step="50"
                class="range-slider range-min"
            >
            <input
                type="range"
                :value="priceRange[1]"
                @input="updateMaxPrice"
                min="0"
                max="1000"
                step="50"
                class="range-slider range-max"
            >
          </div>
        </div>
      </div>

      <!-- Sort Options -->
      <div class="filter-section">
        <label class="filter-label">{{ $t('rental.filter.sortBy') }}</label>
        <div class="custom-dropdown">
          <div class="dropdown-selected" @click="$refs.sortDropdown.classList.toggle('open')">
            <span>{{ selectedSortLabel }}</span>
            <i class="pi pi-chevron-down" aria-hidden="true"></i>
          </div>
          <div ref="sortDropdown" class="dropdown-options">
            <div
                v-for="option in sortOptions"
                :key="option.value"
                @click="selectSortOption(option.value); $refs.sortDropdown.classList.remove('open')"
                :class="['dropdown-option', { active: sortBy === option.value }]"
            >
              {{ option.label }}
            </div>
          </div>
        </div>
      </div>

      <!-- Clear Filters -->
      <div class="filter-section filter-actions">
        <button @click="clearFilters" class="clear-filters-btn">
          <i class="pi pi-refresh" aria-hidden="true"></i>
          {{ $t('rental.filter.clean') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  background: var(--op-surface);
  border-radius: 12px;
  padding: 1.5rem;
  margin-bottom: 2rem;
  box-shadow: var(--op-clay-1);
  border: 1px solid var(--op-border-strong);
}

.mobile-filter-toggle {
  display: none;
  margin-bottom: 1rem;
}

.filter-toggle-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--op-brand);
  color: var(--op-on-primary);
  border: none;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  width: 100%;
  justify-content: center;
}

.filter-toggle-btn:hover {
  background: var(--op-brand-hover);
  transform: translateY(-1px);
}

.filter-content {
  display: flex;
  gap: 2rem;
  align-items: flex-end;
  flex-wrap: wrap;
}

.filter-section {
  flex: 1;
  min-width: 200px;
  position: relative;
}

.filter-actions {
  min-width: auto;
  flex: 0;
}

.filter-label {
  display: block;
  font-size: 0.9rem;
  color: var(--op-text);
  margin-bottom: 0.5rem;
  font-weight: 600;
}

/* Custom Dropdown Styles */
.custom-dropdown {
  position: relative;
}

.dropdown-selected {
  background: var(--op-surface-muted);
  border: 2px solid var(--op-border);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  font-size: 0.9rem;
}

.dropdown-selected:hover {
  border-color: var(--op-brand);
  background: var(--op-clay-tint);
}

.dropdown-selected:focus-within {
  border-color: var(--op-brand);
  box-shadow: var(--op-focus-halo);
}

.dropdown-options {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: var(--op-surface);
  border: 2px solid var(--op-border);
  border-radius: 8px;
  margin-top: 4px;
  z-index: 1000;
  max-height: 300px;
  overflow: auto;
  /* closed: hidden + nudged up; visibility flips after the fade so it is also out of the tab order */
  opacity: 0;
  visibility: hidden;
  transform: translateY(-4px);
  transition: opacity 0.18s ease-out, transform 0.18s ease-out, visibility 0s linear 0.18s;
  box-shadow: var(--op-clay-2);
}

.dropdown-options.open {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
  transition-delay: 0s;
  border-color: var(--op-brand);
}

@media (prefers-reduced-motion: reduce) {
  .dropdown-options { transform: none; transition: none; }
}

.dropdown-option {
  padding: 0.75rem 1rem;
  cursor: pointer;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  font-size: 0.9rem;
  border-bottom: 1px solid var(--op-border);
}

.dropdown-option:last-child {
  border-bottom: none;
}

.dropdown-option:hover {
  background: var(--op-clay-tint);
  color: var(--op-brand);
}

.dropdown-option.active {
  background: var(--op-brand);
  color: var(--op-on-primary);
  font-weight: 500;
}

/* Price Range Styles */
.price-range-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.price-inputs {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.price-input-group {
  display: flex;
  align-items: center;
  background: var(--op-surface-muted);
  border: 2px solid var(--op-border);
  border-radius: 8px;
  padding: 0 0.75rem;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  flex: 1;
}

.price-input-group:focus-within {
  border-color: var(--op-brand);
  box-shadow: var(--op-focus-halo);
}

.currency {
  color: var(--op-text-muted);
  font-weight: 500;
  margin-right: 0.25rem;
}

.price-input {
  border: none;
  background: transparent;
  padding: 0.75rem 0;
  font-size: 0.9rem;
  width: 100%;
}

.range-separator {
  color: var(--op-text-muted);
  font-weight: 500;
}

.range-slider-container {
  position: relative;
  height: 6px;
  background: var(--op-border);
  border-radius: 3px;
  margin: 0.5rem 0;
}

.range-slider {
  position: absolute;
  top: 0;
  width: 100%;
  height: 6px;
  background: transparent;
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
}

.range-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  background: var(--op-brand);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: var(--op-clay-1);
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
}

.range-slider::-webkit-slider-thumb:hover {
  transform: scale(1.1);
  box-shadow: var(--op-clay-1);
}

.range-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  background: var(--op-brand);
  border-radius: 50%;
  cursor: pointer;
  border: none;
  box-shadow: var(--op-clay-1);
}

/* Clear Filters Button */
.clear-filters-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  color: var(--op-text-muted);
  border: 2px solid var(--op-border);
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
  cursor: pointer;
  transition: background-color 0.18s ease-out, color 0.18s ease-out, border-color 0.18s ease-out, box-shadow 0.18s ease-out, transform 0.18s ease-out, opacity 0.18s ease-out;
  white-space: nowrap;
}

.clear-filters-btn:hover {
  background: var(--op-surface-muted);
  border-color: var(--op-brand);
  color: var(--op-brand);
  transform: translateY(-1px);
}

/* Responsive Design */
@media (max-width: 968px) {
  .filter-content {
    gap: 1.5rem;
  }

  .filter-section {
    min-width: 180px;
  }
}

@media (max-width: 768px) {
  .mobile-filter-toggle {
    display: block;
  }

  .filter-content {
    display: none;
    flex-direction: column;
    gap: 1.5rem;
    margin-top: 1rem;
  }

  .filter-content.mobile-visible {
    display: flex;
  }

  .filter-section {
    width: 100%;
    min-width: unset;
  }

  .price-inputs {
    flex-direction: column;
    gap: 0.5rem;
  }

  .range-separator {
    display: none;
  }

  .filter-bar {
    padding: 1rem;
  }
}

@media (max-width: 480px) {
  .filter-bar {
    padding: 0.75rem;
    margin-bottom: 1rem;
  }

  .dropdown-selected {
    padding: 0.625rem 0.75rem;
    font-size: 0.85rem;
  }

  .price-input-group {
    padding: 0 0.5rem;
  }

  .price-input {
    padding: 0.625rem 0;
    font-size: 0.85rem;
  }
}</style>
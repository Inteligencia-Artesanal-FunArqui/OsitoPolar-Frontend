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
    <div class="mobile-filter-toggle">
      <button type="button" @click="toggleMobileFilters" class="filter-toggle-btn" :aria-expanded="showMobileFilters">
        <i class="pi pi-filter" aria-hidden="true"></i>
        {{ $t('rental.filter.title') }}
        <i :class="['pi', showMobileFilters ? 'pi-chevron-up' : 'pi-chevron-down']" aria-hidden="true"></i>
      </button>
    </div>

    <div :class="['filter-content', { 'mobile-visible': showMobileFilters }]">
      <div class="op-field filter-section">
        <label for="rental-type">{{ $t('rental.filter.equipmentType') }}</label>
        <select id="rental-type" v-model="selectedType">
          <option v-for="type in equipmentTypes" :key="type.value" :value="type.value">{{ type.label }}</option>
        </select>
      </div>

      <fieldset class="op-field filter-section price-field">
        <legend>{{ $t('rental.filter.priceRange') }}</legend>
        <div class="price-inputs">
          <label class="op-sr-only" for="rental-min">{{ $t('rental.filter.minPrice') }}</label>
          <input id="rental-min" type="number" inputmode="numeric" min="0" max="1000" :value="priceRange[0]"
                 :placeholder="$t('rental.filter.minPrice')" @input="updatePriceRange">
          <span class="range-separator" aria-hidden="true">-</span>
          <label class="op-sr-only" for="rental-max">{{ $t('rental.filter.maxPrice') }}</label>
          <input id="rental-max" type="number" inputmode="numeric" min="0" max="1000" :value="priceRange[1]"
                 :placeholder="$t('rental.filter.maxPrice')" @input="updateMaxPrice">
        </div>
      </fieldset>

      <div class="op-field filter-section">
        <label for="rental-sort">{{ $t('rental.filter.sortBy') }}</label>
        <select id="rental-sort" v-model="sortBy">
          <option v-for="option in sortOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </div>

      <div class="filter-section filter-actions">
        <pv-button type="button" icon="pi pi-refresh" :label="$t('rental.filter.clean')" severity="secondary" outlined @click="clearFilters" />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* flat filter bar: 1px border, no clay (Operate surface) */
.filter-bar {
  background: var(--op-surface); border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-lg); padding: var(--op-space-5); margin-bottom: var(--op-space-6);
}
.mobile-filter-toggle { display: none; }
.filter-toggle-btn {
  display: flex; align-items: center; justify-content: center; gap: var(--op-space-2); width: 100%; min-height: 44px;
  background: var(--op-surface); color: var(--op-text-strong); border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-md); font: inherit; font-weight: 700; cursor: pointer;
}
.filter-content { display: flex; gap: var(--op-space-5); align-items: flex-end; flex-wrap: wrap; }
.filter-section { flex: 1; min-width: 200px; margin: 0; padding: 0; border: 0; }
.filter-actions { min-width: auto; flex: 0 0 auto; }
.filter-actions :deep(.p-button) { white-space: nowrap; }
.price-field legend { padding: 0; margin-bottom: var(--op-space-1); }
.price-inputs { display: flex; align-items: center; gap: var(--op-space-2); }
.price-inputs input { font-variant-numeric: tabular-nums; }
.range-separator { color: var(--op-text-muted); font-weight: 600; }

@media (max-width: 768px) {
  .mobile-filter-toggle { display: block; margin-bottom: var(--op-space-3); }
  .filter-content { display: none; flex-direction: column; align-items: stretch; gap: var(--op-space-4); }
  .filter-content.mobile-visible { display: flex; }
  .filter-section { width: 100%; min-width: 0; flex: none; }
  .filter-actions :deep(.p-button) { width: 100%; }
  .filter-bar { padding: var(--op-space-4); }
}
</style>

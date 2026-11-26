<script>
import RentalEquipmentCard from './rental-equipment-card.component.vue';

export default {
  name: 'rental-equipment-grid',
  components: {
    RentalEquipmentCard
  },
  props: {
    equipment: {
      type: Array,
      default: () => []
    },
    loading: {
      type: Boolean,
      default: false
    }
  },
  methods: {
    handleRequestRental(equipment) {
      this.$emit('request-rental', equipment);
    }
  }
}
</script>

<template>
  <div class="equipment-grid-container">
    <op-loading-state v-if="loading" :label="$t('rental.catalog.loading')" />

    <op-empty-state
        v-else-if="equipment.length === 0"
        mascot="search"
        icon="pi pi-inbox"
        :title="$t('rental.catalog.noEquipment')"
        :message="$t('rental.catalog.noEquipmentHint')" />

    <TransitionGroup v-else name="rental-card" tag="div" class="equipment-grid">
      <rental-equipment-card
          v-for="item in equipment"
          :key="item.id"
          :equipment="item"
          @request-rental="handleRequestRental"
      />
    </TransitionGroup>
  </div>
</template>

<style scoped>
.equipment-grid-container {
  position: relative;
  min-height: 400px;
}

.equipment-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--op-space-5);
  padding: 0 0 var(--op-space-6);
}

@media (max-width: 768px) {
  .equipment-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
    padding: 1rem 0;
  }
}
.rental-card-enter-active { transition: opacity var(--op-dur-base) var(--op-ease-out), transform var(--op-dur-base) var(--op-ease-out); }
.rental-card-leave-active { transition: opacity var(--op-dur-fast) var(--op-ease-in), transform var(--op-dur-fast) var(--op-ease-in); }
.rental-card-enter-from, .rental-card-leave-to { opacity: 0; transform: translateY(8px); }
.rental-card-leave-active { position: absolute; }
.rental-card-move { transition: transform var(--op-dur-base) var(--op-ease-out); }
@media (prefers-reduced-motion: reduce) {
  .rental-card-enter-active, .rental-card-leave-active, .rental-card-move { transition: none; }
}
</style>
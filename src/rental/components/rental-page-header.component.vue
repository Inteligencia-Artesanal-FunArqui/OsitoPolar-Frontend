<script>
export default {
  name: 'rental-page-header',
  props: {
    title: {
      type: String,
      required: true
    },
    showBackButton: {
      type: Boolean,
      default: false
    },
    backText: {
      type: String,
      default: ''
    }
  },
  methods: {
    handleBack() {
      this.$emit('navigate-back');
    }
  }
};
</script>

<template>
  <div class="page-header">
    <div class="header-content">
      <button
          v-if="showBackButton"
          @click="handleBack"
          class="back-link"
      >
        <i class="pi pi-arrow-left" aria-hidden="true"></i>
        <span>{{ backText || $t('rental.header.backToCatalog') }}</span>
      </button>
      <h1>{{ title }}</h1>
    </div>
  </div>
</template>

<style scoped>
.page-header {
  background: var(--op-surface);
  border-bottom: 1px solid var(--op-border);
  padding: 1.5rem 2rem;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.back-link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--op-text-muted);
  background: none;
  border: 1px solid var(--op-border);
  padding: 0.5rem 1rem;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), transform var(--op-dur-fast) var(--op-ease-out), opacity var(--op-dur-fast) var(--op-ease-out);
  text-decoration: none;
}

.back-link:hover {
  background: var(--op-clay-tint);
  color: var(--op-brand);
  border-color: var(--op-brand);
}

h1 {
  color: var(--op-brand);
  margin: 0;
  font-size: 1.75rem;
  font-weight: 600;
}

@media (max-width: 768px) {
  .page-header {
    padding: 1rem;
  }
  .header-content {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }
  h1 {
    font-size: 1.5rem;
  }
}
</style>

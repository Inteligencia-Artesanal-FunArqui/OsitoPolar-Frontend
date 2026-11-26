<script>
export default {
  name: 'rental-hero-section'
}
</script>

<template>
  <div class="hero-section">
    <h1>{{ $t('rental.catalog.title') }}</h1>
    <p>{{ $t('rental.catalog.subtitle') }}</p>
  </div>
</template>

<style scoped>
.hero-section {
  text-align: center;
  padding: 3rem 0;
  background: var(--op-hero-surface);
  border-radius: 12px;
  margin-bottom: 2rem;
}

.hero-title {
  font-size: 2.5rem;
  color: var(--op-brand);
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.hero-subtitle {
  font-size: 1.1rem;
  color: var(--op-text-muted);
  max-width: 600px;
  margin: 0 auto;
}

@media (max-width: 768px) {
  .hero-section {
    padding: 2rem 1rem;
  }

  .hero-title {
    font-size: 2rem;
  }

  .hero-subtitle {
    font-size: 1rem;
  }
}
</style>
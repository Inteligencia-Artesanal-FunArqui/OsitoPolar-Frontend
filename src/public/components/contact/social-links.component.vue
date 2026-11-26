<template>
  <div class="social-links">
    <h2>{{ $t('contact.followUs') }}</h2>

    <div class="social-grid">
      <a href="https://facebook.com/coolfreeze" target="_blank" rel="noopener noreferrer" class="social-item facebook">
        <i class="pi pi-facebook" aria-hidden="true"></i>
        <span>Facebook</span>
      </a>

      <a href="https://twitter.com/coolfreeze" target="_blank" rel="noopener noreferrer" class="social-item twitter">
        <i class="pi pi-twitter" aria-hidden="true"></i>
        <span>Twitter</span>
      </a>

      <a href="https://linkedin.com/company/coolfreeze" target="_blank" rel="noopener noreferrer" class="social-item linkedin">
        <i class="pi pi-linkedin" aria-hidden="true"></i>
        <span>LinkedIn</span>
      </a>

      <a href="https://instagram.com/coolfreeze" target="_blank" rel="noopener noreferrer" class="social-item instagram">
        <i class="pi pi-instagram" aria-hidden="true"></i>
        <span>Instagram</span>
      </a>
    </div>

  </div>
</template>

<script>
export default {
  name: 'social-links'
}
</script>

<style scoped>
.social-links { min-width: 0; }

h2 {
  margin: 0 0 var(--op-space-3);
  color: var(--op-text-strong);
  font-family: var(--op-font-ui);
  font-size: var(--op-text-base);
  font-weight: 800;
}

.social-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--op-space-3);
}

/* flat outlined links: the icon and the label tell the networks apart */
.social-item {
  display: flex;
  align-items: center;
  gap: var(--op-space-3);
  min-height: 48px;
  padding: 0 var(--op-space-4);
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-md);
  background: var(--op-field);
  color: var(--op-brand-strong);
  font-weight: 700;
  text-decoration: none;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out);
}

.social-item:hover { background: var(--op-clay-tint); border-color: var(--op-brand); }
.social-item i { font-size: 1.2rem; }

@media (max-width: 500px) {
  .social-grid { grid-template-columns: 1fr; }
}
</style>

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
.social-links {
  flex: 1;
  min-width: 0;
  background: var(--op-surface-muted);
  padding: 2rem;
  border-radius: 12px;
  box-shadow: var(--op-clay-1);
}

h2 {
  margin-top: 0;
  margin-bottom: 1.5rem;
  color: var(--op-text);
  font-size: 1.5rem;
  text-align: center;
}

.social-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 2rem;
}

.social-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem;
  border-radius: 8px;
  color: var(--op-on-primary);
  text-decoration: none;
  transition: transform 0.2s, box-shadow 0.2s;
}

.social-item:hover {
  transform: translateY(-3px);
  box-shadow: var(--op-clay-2);
}

/* one flat glacier fill for every network; the icon and the label tell them apart */
.facebook,
.twitter,
.linkedin,
.instagram {
  background: var(--op-brand);
}

.social-item:hover { background: var(--op-brand-hover); }

.social-item i {
  font-size: 1.5rem;
}

.qr-code {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 2rem;
  text-align: center;
}

.qr-code img {
  width: 150px;
  height: 150px;
  border: 1px solid var(--op-border);
  border-radius: 8px;
  padding: 0.5rem;
  background: var(--op-surface);
  margin-bottom: 1rem;
}

.qr-code p {
  color: var(--op-text-muted);
  margin: 0;
}

@media (max-width: 500px) {
  .social-grid {
    grid-template-columns: 1fr;
  }
}
</style>
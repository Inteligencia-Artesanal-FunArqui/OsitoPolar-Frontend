<template>
  <div class="social-links">
    <h2>{{ $t('contact.followUs') }}</h2>

    <div class="social-grid">
      <a v-for="link in links" :key="link.url" :href="link.url" target="_blank" rel="noopener noreferrer" class="social-item" :class="link.key">
        <i :class="`pi ${link.icon}`" aria-hidden="true"></i>
        <span>{{ link.name }}</span>
      </a>
    </div>

  </div>
</template>

<script>
const KNOWN = ['facebook', 'twitter', 'linkedin', 'instagram'];
const DEFAULTS = [
  { name: 'Facebook', url: 'https://facebook.com/coolfreeze' }, { name: 'Twitter', url: 'https://twitter.com/coolfreeze' },
  { name: 'LinkedIn', url: 'https://linkedin.com/company/coolfreeze' }, { name: 'Instagram', url: 'https://instagram.com/coolfreeze' }
];

export default {
  name: 'social-links',
  // GET /contact social[] ({name, url}); the static defaults stay when the call fails or the list is empty
  props: { social: { type: Array, default: null } },
  computed: {
    links() {
      const list = this.social?.length ? this.social : DEFAULTS;
      return list.map(({ name, url }) => {
        const key = String(name).toLowerCase();
        return { name, url, key: KNOWN.includes(key) ? key : 'other', icon: KNOWN.includes(key) ? `pi-${key}` : 'pi-link' };
      });
    }
  }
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

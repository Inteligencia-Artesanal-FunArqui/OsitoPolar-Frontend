<script>
/**
 * @component footer
 * @description Footer with brand, quick public links and copyright.
 */
export default {
  name: "footer-component",
  data() {
    return {
      currentYear: new Date().getFullYear()
    }
  },
  computed: {
    links() {
      return [
        { label: this.$t('nav.about'), to: '/about' },
        { label: this.$t('nav.contact'), to: '/contact' }
      ]
    }
  }
}
</script>

<template>
  <footer class="footer-container">
    <div class="footer-content">
      <div class="footer-copyright">
        <span class="footer-brand">OsitoPolar</span>
        &copy; {{ currentYear }} {{ $t('footer.company') }}. {{ $t('footer.rights') }}.
      </div>
      <nav class="footer-links">
        <router-link v-for="link in links" :key="link.to" :to="link.to" class="footer-link">
          {{ link.label }}
        </router-link>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
.footer-container {
  background-color: var(--op-surface);
  border-top: 1px solid var(--op-border);
  padding: var(--op-space-6) 0;
}

.footer-content {
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--op-space-4);
  padding: 0 var(--op-space-6);
}

.footer-copyright {
  color: var(--op-text-muted);
  font-size: 0.9rem;
}

.footer-links {
  display: flex;
  gap: var(--op-space-2);
}

.footer-brand { display: block; font-family: var(--op-font-display); font-weight: 600; font-size: var(--op-text-lg); color: var(--op-brand-strong); }

.footer-link {
  color: var(--op-brand-strong);
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--op-space-4);
  border-radius: var(--op-radius-pill);
  transition: background-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}

.footer-link:hover { background: var(--op-clay-tint); }
.footer-link.router-link-active { background: var(--op-clay-tint); box-shadow: var(--op-clay-pressed); }

@media (max-width: 640px) {
  .footer-content {
    flex-direction: column;
    text-align: center;
    padding: 0 var(--op-space-4);
  }
}
</style>

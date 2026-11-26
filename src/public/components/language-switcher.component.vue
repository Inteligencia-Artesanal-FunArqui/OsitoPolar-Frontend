<script>
const languageStorageKey = import.meta.env.VITE_DEMO_MODE === 'true'
    ? 'ositopolar-vue-demo-language'
    : 'user-language';
export default {
  name: "language-switcher",
  computed: {
    currentLanguageCode() {
      return this.$i18n.locale;
    },
    isEnglish() {
      return this.currentLanguageCode === 'en';
    }
  },
  methods: {
    toggleLanguage() {
      const newLang = this.currentLanguageCode === 'en' ? 'es' : 'en';
      this.$i18n.locale = newLang;
      localStorage.setItem(languageStorageKey, newLang);
    }
  },
  mounted() {
    const savedLang = localStorage.getItem(languageStorageKey);
    if (savedLang && ['en', 'es'].includes(savedLang)) {
      this.$i18n.locale = savedLang;
    } else if (!this.$i18n.locale) {
      this.$i18n.locale = 'es';
    }
  }
}
</script>

<template>
  <button
      type="button"
      @click="toggleLanguage"
      class="language-toggle"
      :aria-label="$t('language.change')"
      :title="$t('language.change')"
  >
    <i class="pi pi-globe" aria-hidden="true"></i>
    <span class="language-code">{{ currentLanguageCode.toUpperCase() }}</span>
  </button>
</template>

<style scoped>
/* Always-visible labelled toggle: brand-strong on white is ~7.9:1 */
.language-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 64px;
  min-height: 44px;
  padding: 0 14px;
  background: var(--op-surface);
  color: var(--op-brand-strong);
  border: 2px solid var(--op-brand-strong);
  border-radius: var(--op-radius-md);
  cursor: pointer;
  font-family: inherit;
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.5px;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out);
}

.language-toggle:hover {
  background: var(--op-brand-strong);
  color: var(--op-on-primary);
}

.mobile-menu-dialog .language-toggle {
  width: 100%;
}
</style>

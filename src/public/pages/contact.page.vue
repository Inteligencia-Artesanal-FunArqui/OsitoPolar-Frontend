<script>
import ContactInfo from '../components/contact/contact-info.component.vue';
import SocialLinks from '../components/contact/social-links.component.vue';
import ContactForm from '../components/contact/contact-form.component.vue';
import { fetchContact } from '../services/contact.service.js';

export default {
  name: 'contact-page',
  components: { ContactInfo, SocialLinks, ContactForm },
  data() { return { contact: null }; },
  async created() {
    // static copy stays on screen if the backend is unreachable
    try { this.contact = await fetchContact(); } catch { this.contact = null; }
  }
}
</script>
<template>
  <div class="contact-page">
    <op-page-header :title="$t('contact.title')" :subtitle="$t('contact.subtitle')" />

    <div class="contact-container">
      <contact-form />
      <aside class="contact-side">
        <contact-info :contact="contact" />
        <social-links :social="contact?.social" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.contact-page { max-width: 1100px; margin: 0 auto; }

.contact-container {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: var(--op-space-8);
  align-items: start;
}
.contact-side { display: grid; gap: var(--op-space-8); }

@media (max-width: 860px) {
  .contact-container { grid-template-columns: 1fr; }
}
</style>

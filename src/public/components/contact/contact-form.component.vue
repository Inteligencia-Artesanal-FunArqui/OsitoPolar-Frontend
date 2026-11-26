<script>
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TO = 'contacto@coolfreeze.com';

/**
 * @component contact-form
 * @description Contact form. There is no backend endpoint for contact, so submitting validates the
 * fields and opens the visitor's email client with the message prefilled (mailto).
 */
export default {
  name: 'contact-form',
  data() {
    return {
      form: { name: '', email: '', message: '' },
      touched: { name: false, email: false, message: false },
      submitted: false,
      sent: false
    };
  },
  computed: {
    errors() {
      const f = this.form;
      return {
        name: f.name.trim() ? '' : this.$t('contactForm.required'),
        email: !f.email.trim() ? this.$t('contactForm.required') : (EMAIL_RE.test(f.email.trim()) ? '' : this.$t('contactForm.emailInvalid')),
        message: f.message.trim() ? '' : this.$t('contactForm.required')
      };
    },
    errorCount() { return Object.values(this.errors).filter(Boolean).length; }
  },
  methods: {
    show(field) { return (this.touched[field] || this.submitted) && this.errors[field]; },
    submit() {
      this.submitted = true;
      if (this.errorCount) {
        this.$nextTick(() => this.$refs.summary?.focus());
        return;
      }
      const body = `${this.form.message.trim()}\n\n${this.form.name.trim()} <${this.form.email.trim()}>`;
      window.location.href = `mailto:${TO}?subject=${encodeURIComponent(this.$t('contactForm.subject'))}&body=${encodeURIComponent(body)}`;
      this.sent = true;
    },
    reset() {
      this.form = { name: '', email: '', message: '' };
      this.touched = { name: false, email: false, message: false };
      this.submitted = false;
      this.sent = false;
    }
  }
};
</script>

<template>
  <section class="contact-form op-clay" aria-labelledby="cf-title">
    <transition name="cf" mode="out-in">
      <div v-if="sent" key="done" class="cf-done" role="status">
        <op-osito-mascot state="celebrate" :size="130" />
        <h2>{{ $t('contactForm.successTitle') }}</h2>
        <p>{{ $t('contactForm.successText') }}</p>
        <pv-button type="button" :label="$t('contactForm.edit')" severity="secondary" @click="sent = false" />
        <pv-button type="button" :label="$t('contactForm.again')" text @click="reset" />
      </div>

      <form v-else key="form" novalidate @submit.prevent="submit">
        <h2 id="cf-title">{{ $t('contactForm.title') }}</h2>
        <p class="cf-intro">{{ $t('contactForm.intro') }}</p>

        <div v-if="submitted && errorCount" ref="summary" tabindex="-1" class="cf-summary">
          <op-inline-alert severity="danger" :message="$t('contactForm.summary', { count: errorCount })" />
        </div>

        <div class="cf-field">
          <label for="cf-name">{{ $t('contactForm.name') }}</label>
          <pv-input-text id="cf-name" v-model="form.name" autocomplete="name" fluid
                         :invalid="!!show('name')" :aria-describedby="show('name') ? 'cf-name-e' : undefined"
                         @blur="touched.name = true" />
          <p v-if="show('name')" id="cf-name-e" class="cf-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.name }}</p>
        </div>

        <div class="cf-field">
          <label for="cf-email">{{ $t('contactForm.email') }}</label>
          <pv-input-text id="cf-email" v-model="form.email" type="email" autocomplete="email" fluid
                         :invalid="!!show('email')" :aria-describedby="show('email') ? 'cf-email-e' : undefined"
                         @blur="touched.email = true" />
          <p v-if="show('email')" id="cf-email-e" class="cf-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.email }}</p>
        </div>

        <div class="cf-field">
          <label for="cf-message">{{ $t('contactForm.message') }}</label>
          <pv-textarea id="cf-message" v-model="form.message" rows="5" auto-resize fluid
                       :invalid="!!show('message')" :aria-describedby="show('message') ? 'cf-message-e' : undefined"
                       @blur="touched.message = true" />
          <p v-if="show('message')" id="cf-message-e" class="cf-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.message }}</p>
        </div>

        <pv-button type="submit" :label="$t('contactForm.send')" icon="pi pi-send" />
      </form>
    </transition>
  </section>
</template>

<style scoped>
.contact-form { padding: var(--op-space-8); border-radius: var(--op-radius-xl); }
h2 { color: var(--op-brand-strong); }
.cf-intro { margin: var(--op-space-2) 0 var(--op-space-5); color: var(--op-text-muted); max-width: 48ch; }
.cf-summary { margin-bottom: var(--op-space-4); outline: none; }
.cf-field { margin-bottom: var(--op-space-4); }
.cf-field label { display: block; margin-bottom: var(--op-space-1); font-weight: 700; color: var(--op-text-strong); }
.cf-error { margin-top: var(--op-space-1); color: var(--op-danger-text); font-size: var(--op-text-sm); font-weight: 700; display: flex; gap: 6px; align-items: center; }
.cf-done { display: grid; justify-items: center; gap: var(--op-space-3); text-align: center; padding: var(--op-space-4) 0; }
.cf-done p { color: var(--op-text-muted); max-width: 42ch; }

.cf-enter-active { transition: opacity var(--op-dur-base) var(--op-ease-out), transform var(--op-dur-base) var(--op-ease-out); }
.cf-leave-active { transition: opacity var(--op-dur-fast) var(--op-ease-in); }
.cf-enter-from { opacity: 0; transform: scale(0.98); }
.cf-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .cf-enter-active, .cf-leave-active { transition: opacity 0.01s; } .cf-enter-from { transform: none; } }
@media (max-width: 640px) { .contact-form { padding: var(--op-space-5); } }
</style>

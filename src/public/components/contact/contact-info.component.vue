<script>
export default {
  name: 'contact-info',
  // GET /contact data; every field falls back to the static copy when the call fails or a field is empty
  props: { contact: { type: Object, default: null } },
  computed: {
    phone() { return this.contact?.phone || '+51 987 654 321'; },
    phoneHref() { return `tel:${this.phone.replace(/[^+\d]/g, '')}`; },
    email() { return this.contact?.email || 'contacto@coolfreeze.com'; }
  }
}
</script>
<template>
  <div class="contact-info">
    <div class="info-item">
      <div class="icon">
        <i class="pi pi-map-marker" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.address') }}</h3>
        <p>{{ contact?.address || $t('contact.addressValue') }}</p>
      </div>
    </div>

    <div class="info-item">
      <div class="icon">
        <i class="pi pi-phone" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.phone') }}</h3>
        <p>
          <a :href="phoneHref" class="contact-link">{{ phone }}</a>
        </p>
      </div>
    </div>

    <div class="info-item">
      <div class="icon">
        <i class="pi pi-envelope" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.email') }}</h3>
        <p>
          <a :href="`mailto:${email}`" class="contact-link">{{ email }}</a>
        </p>
      </div>
    </div>

    <div class="info-item">
      <div class="icon">
        <i class="pi pi-clock" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.businessHours') }}</h3>
        <p v-if="contact?.hours">{{ contact.hours }}</p>
        <template v-else>
          <p>{{ $t('contact.mondayToFriday') }}: 9:00 - 18:00</p>
          <p>{{ $t('contact.saturday') }}: 9:00 - 13:00</p>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.contact-info {
  display: grid;
  gap: var(--op-space-5);
  min-width: 0;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: var(--op-space-3);
}

/* flat tinted tile, no filled circle */
.icon {
  background: var(--op-clay-tint);
  color: var(--op-brand-strong);
  width: 44px;
  height: 44px;
  border-radius: var(--op-radius-md);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.icon i { font-size: 1.15rem; }

.content h3 {
  margin: 0 0 2px;
  color: var(--op-text-strong);
  font-size: var(--op-text-base);
  font-weight: 800;
}

.content p {
  margin: 0;
  color: var(--op-text);
  line-height: 1.5;
}

.contact-link {
  display: inline-flex; align-items: center; min-height: 44px;
  color: var(--op-brand);
  font-weight: 700;
  text-underline-offset: 3px;
}

.contact-link:hover { color: var(--op-brand-strong); }
</style>

<script>
export default {
  name: 'contact-info'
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
        <p>{{ $t('contact.addressValue') }}</p>
      </div>
    </div>

    <div class="info-item">
      <div class="icon">
        <i class="pi pi-phone" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.phone') }}</h3>
        <p>
          <a href="tel:+51987654321" class="contact-link">+51 987 654 321</a>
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
          <a href="mailto:contacto@coolfreeze.com" class="contact-link">contacto@coolfreeze.com</a>
        </p>
      </div>
    </div>

    <div class="info-item">
      <div class="icon">
        <i class="pi pi-clock" aria-hidden="true"></i>
      </div>
      <div class="content">
        <h3>{{ $t('contact.businessHours') }}</h3>
        <p>{{ $t('contact.mondayToFriday') }}: 9:00 - 18:00</p>
        <p>{{ $t('contact.saturday') }}: 9:00 - 13:00</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.contact-info {
  display: flex;
  flex-direction: column;
  gap: 2rem;
  flex: 1;
  min-width: 0;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
}

.icon {
  background: var(--op-brand);
  color: var(--op-on-primary);
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon i {
  font-size: 1.5rem;
}

.content h3 {
  margin: 0 0 0.5rem;
  color: var(--op-text);
  font-size: 1.2rem;
  font-weight: 600;
}

.content p {
  margin: 0;
  color: var(--op-text-muted);
  line-height: 1.5;
}

.contact-link {
  color: var(--op-brand);
  text-decoration: none;
  transition: color 0.2s;
}

.contact-link:hover {
  color: var(--op-brand-hover);
  text-decoration: underline;
}

@media (max-width: 768px) {
  .contact-info {
    width: 100%;
  }
}
</style>
<script>
import authService from '../../iam/services/auth.service.js';

/**
 * @component page-not-found
 * @description 404 page: Osito is lost, with a way back to a valid route.
 */
export default {
  name: "page-not-found",
  data() {
    return { unavailableRoute: this.$route.path };
  },
  computed: {
    isAuthenticated() { return authService.isAuthenticated(); },
    isTechnician() { return authService.getCurrentUser()?.userType === 'Technician'; },
    primaryTarget() { return this.isTechnician ? '/technician' : '/dashboard'; },
    primaryLabel() { return this.$t(this.isTechnician ? 'notFound.goTechnician' : 'notFound.goDashboard'); }
  }
}
</script>

<template>
  <section class="not-found op-clay">
    <op-osito-mascot state="lost" :size="170" :label="$t('notFound.ositoLabel')" />
    <h1>{{ $t('notFound.title') }}</h1>
    <p class="not-found__text">{{ $t('notFound.message', { path: unavailableRoute }) }}</p>
    <div class="not-found__actions">
      <pv-button v-if="isAuthenticated" :label="primaryLabel" icon="pi pi-chart-line" @click="$router.push(primaryTarget)" />
      <pv-button :label="$t('notFound.goHome')" icon="pi pi-home" :severity="isAuthenticated ? 'secondary' : undefined" @click="$router.push('/home')" />
    </div>
  </section>
</template>

<style scoped>
.not-found { display: grid; justify-items: center; gap: var(--op-space-3); text-align: center; max-width: 560px; margin: var(--op-space-8) auto; padding: var(--op-space-8) var(--op-space-6); border-radius: var(--op-radius-xl); }
.not-found h1 { color: var(--op-brand-strong); }
.not-found__text { color: var(--op-text-muted); max-width: 42ch; overflow-wrap: anywhere; }
.not-found__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--op-space-3); margin-top: var(--op-space-3); }
</style>

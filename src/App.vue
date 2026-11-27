<script>
/**
 * @component App
 * @description Application shell: navbar, routed content, footer and the single global toast / confirm dialog.
 */
import Navbar from "./public/components/navbar.component.vue";
import FooterComponent from "./public/components/footer-content.component.vue";
import { dismissToast, toastIdFromClose, toastHistory } from "./shared/toast-gate.js";
import { problemMessage } from "./shared/api-contract.js";
import { useAuthStore } from "./iam/store/auth.store.js";

export default {
  name: 'App',
  components: { Navbar, FooterComponent },
  // the technician portal and the signed-out goodbye ship their own shell, so the owner/provider chrome stays out of its way
  data() { return { hasViewTransitions: typeof document.startViewTransition === 'function', refreshKey: 0 }; },
  mounted() { window.addEventListener('api-problem', this.onApiProblem); },
  beforeUnmount() { window.removeEventListener('api-problem', this.onApiProblem); },
  computed: { ownShell() { return this.$route.meta?.role === 'technician' || this.$route.meta?.bare === true; } },
  methods: {
    // cross-cutting reactions to failed requests (interceptor in shared/http.instance.js)
    onApiProblem({ detail: { action, error } }) {
      if (action === 'sign-out') {
        const redirect = this.$route.fullPath;
        useAuthStore().signOut();
        this.$toast.add({ severity: 'warn', summary: this.$t('errors.sessionExpired'), life: 6000 });
        if (this.$route.name !== 'sign-in') this.$router.push({ path: '/sign-in', query: redirect && redirect !== '/' ? { redirect } : {} });
      } else if (action === 'refetch') {
        this.$toast.add({ severity: 'warn', summary: this.$t('common.warning'), detail: problemMessage(error, this.$t) || this.$t('errors.conflictRefreshed'), life: 6000 });
        this.refreshKey++; // remount the routed page so it reloads the fresh state
      } else if (action === 'retry-after') {
        this.$toast.add({ severity: 'warn', summary: this.$t('common.warning'), detail: problemMessage(error, this.$t), life: 6000 });
      }
    },
    // frees a sticky-toast slot when the user closes one
    onToastClose(event) { const id = toastIdFromClose(event); if (id !== null) toastHistory.list = dismissToast(toastHistory.list, id); }
  }
}
</script>

<template>
  <router-view v-if="ownShell" v-slot="{ Component }">
    <transition name="op-route" :css="!hasViewTransitions"><component :is="Component" :key="refreshKey" /></transition>
  </router-view>

  <template v-else>
  <Navbar />

  <main id="main-content" tabindex="-1">
    <div class="container">
      <!-- remount when only a param changes (e.g. /equipment/6/analytics -> /equipment/9/analytics) -->
      <router-view v-slot="{ Component }">
        <transition name="op-route" :css="!hasViewTransitions"><component :is="Component" :key="`${$route.path}:${refreshKey}`" /></transition>
      </router-view>
    </div>
  </main>

  <FooterComponent />
  </template>

  <!-- one shared instance: pages just call this.$toast / this.$confirm -->
  <!-- top-right on desktop; style.css moves it to bottom-centre on phones. Messages default to a 5s life (main.js) -->
  <pv-toast position="top-right" @close="onToastClose" />
  <!-- Cancel renders first as a secondary button, the confirming action second -->
  <pv-confirm-dialog :pt="{ pcRejectButton: { root: { class: 'p-button-secondary' } } }" />
</template>

<style>
body {
  margin: 0;
  padding: 0;
  background-color: var(--op-bg);
  overflow-x: hidden;
}

main {
  flex: 1 0 auto;
  min-height: 60vh;
  background-color: var(--op-bg);
  padding: var(--op-space-6) 0 var(--op-space-8);
  outline: none;
}

.container {
  width: 100%;
  max-width: var(--op-page-max);
  margin: 0 auto;
  padding: 0 var(--op-space-4);
}

.page-title {
  color: var(--op-brand);
  text-align: center;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.4rem);
  margin-bottom: var(--op-space-6);
}

@media (min-width: 1024px) {
  .container { padding: 0 var(--op-space-6); }
}
</style>

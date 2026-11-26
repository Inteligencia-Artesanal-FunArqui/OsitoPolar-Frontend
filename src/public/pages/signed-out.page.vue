<script>
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * @component signed-out
 * @description Short goodbye after signing out (public route). Redirects home after ~1.2s,
 * immediately when the user prefers reduced motion.
 */
export default {
  name: 'signed-out',
  data() {
    return { name: history.state?.name || '', timer: null };
  },
  mounted() {
    if (reduced()) return this.goHome();
    this.timer = setTimeout(this.goHome, 1200);
  },
  beforeUnmount() { clearTimeout(this.timer); },
  methods: {
    goHome() { this.$router.replace({ name: 'home' }); }
  }
};
</script>

<template>
  <main class="bye" id="main-content" tabindex="-1">
    <div class="bye__card op-clay">
      <op-osito-mascot state="wave" :size="150" :label="$t('signedOut.ositoLabel')" />
      <h1>{{ name ? $t('signedOut.title', { name }) : $t('signedOut.titleAnon') }}</h1>
      <p role="status">{{ $t('signedOut.text') }}</p>
      <pv-button :label="$t('signedOut.skip')" icon="pi pi-home" severity="secondary" @click="goHome" />
    </div>
  </main>
</template>

<style scoped>
.bye { min-height: 100vh; display: grid; place-items: center; padding: var(--op-space-4); background: var(--op-bg); }
.bye__card { display: grid; justify-items: center; gap: var(--op-space-3); text-align: center; padding: var(--op-space-8) var(--op-space-10); border-radius: var(--op-radius-xl); max-width: 440px; width: 100%; animation: bye-in var(--op-dur-base) var(--op-ease-out) both; }
.bye h1 { color: var(--op-brand-strong); }
.bye p { color: var(--op-text-muted); }
@keyframes bye-in { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .bye__card { animation: none; } }
</style>

<script>
import HomeDashboardSummary from '../components/home-dashboard-summary.component.vue';
import authService from '../../iam/services/auth.service.js';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * @component home
 * @description Landing page. Logged out: product story (hero + illustrative fleet card, how it works,
 * who it is for). Logged in: short welcome + the live equipment summary.
 */
export default {
  name: "home",
  components: { HomeDashboardSummary },
  data() {
    return {
      isDemo: import.meta.env.VITE_DEMO_MODE === 'true',
      ositoState: reduced() ? 'idle' : 'wave',
      // illustrative units only: static values, no network
      units: [
        { key: 'frozen', value: -18.4, base: -18.4, max: -15, drift: 0.2 },
        { key: 'dairy', value: 3.4, base: 3.4, max: 5, drift: 0.2 },
        { key: 'meat', value: 6.8, base: 6.8, max: 4, drift: 0.15 }
      ],
      timers: [],
      observer: null
    };
  },
  computed: {
    // the summary calls protected endpoints, so anonymous visitors get the product story instead
    isAuthenticated() {
      return authService.isAuthenticated();
    },
    steps() {
      return [
        { key: 'register', state: 'search' },
        { key: 'alert', state: 'alarm' },
        { key: 'service', state: 'celebrate' }
      ];
    }
  },
  mounted() {
    if (!reduced()) this.timers.push(setTimeout(() => { this.ositoState = 'idle'; }, 2800));
    if (this.isAuthenticated) return;
    this.timers.push(setInterval(this.tick, 2600));
    this.setupReveal();
  },
  beforeUnmount() {
    this.timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    this.observer?.disconnect();
    cancelAnimationFrame(this.raf);
  },
  methods: {
    isWarm(u) { return u.value > u.max; },
    fmt(v) { return v.toFixed(1); },
    // small random walk around the base value, tweened so the digits glide instead of jumping
    tick() {
      const from = this.units.map((u) => u.value);
      const to = this.units.map((u) => +(u.base + (Math.random() * 2 - 1) * u.drift).toFixed(2));
      if (reduced()) { this.units.forEach((u, i) => { u.value = to[i]; }); return; }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 700);
        const e = 1 - Math.pow(1 - k, 3);
        this.units.forEach((u, i) => { u.value = from[i] + (to[i] - from[i]) * e; });
        if (k < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    },
    // reveal once on scroll; without IntersectionObserver or with reduced motion everything stays visible
    setupReveal() {
      const root = this.$refs.page;
      if (!root || reduced() || !('IntersectionObserver' in window)) return;
      root.classList.add('can-reveal');
      this.observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('is-in'); this.observer.unobserve(e.target); }
        });
      }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
      root.querySelectorAll('[data-reveal]').forEach((el) => this.observer.observe(el));
    }
  }
}
</script>

<template>
  <div class="home-page" ref="page">
    <!-- Logged in: short welcome + live summary -->
    <template v-if="isAuthenticated">
      <section class="welcome op-clay">
        <op-osito-mascot :state="ositoState" :size="120" />
        <div class="welcome__text">
          <h1>{{ $t('home.welcome') }}</h1>
          <p>{{ $t('home.subtitle') }}</p>
          <div class="cta-row">
            <pv-button :label="$t('nav.dashboard')" icon="pi pi-chart-line" @click="$router.push('/dashboard')" />
            <pv-button :label="$t('nav.equipment')" icon="pi pi-box" severity="secondary" @click="$router.push('/equipment')" />
          </div>
        </div>
      </section>
      <section class="summary-section">
        <home-dashboard-summary />
      </section>
    </template>

    <!-- Logged out: landing -->
    <template v-else>
      <section class="hero">
        <div class="hero__copy">
          <h1>{{ $t('home.hero.title') }}</h1>
          <p class="hero__lead">{{ $t('home.hero.lead') }}</p>
          <div class="cta-row">
            <pv-button :label="$t('signUp.createLink')" icon="pi pi-user-plus" size="large" @click="$router.push('/sign-up')" />
            <pv-button :label="$t('nav.signIn')" icon="pi pi-sign-in" size="large" severity="secondary" @click="$router.push('/sign-in')" />
            <pv-button :label="$t('home.hero.sales')" icon="pi pi-envelope" size="large" severity="secondary" text @click="$router.push('/contact')" />
          </div>
          <p v-if="isDemo" class="hero__demo">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            {{ $t('home.hero.demoNote') }}
            <router-link to="/sign-in" class="hero__demo-link">{{ $t('auth.useDemo') }}</router-link>
          </p>
        </div>

        <div class="hero__visual">
          <op-osito-mascot class="hero__osito" :state="ositoState" :size="150" :label="$t('home.hero.ositoLabel')" />
          <div class="fleet op-clay" role="group" :aria-label="$t('home.fleet.title')">
            <header class="fleet__head">
              <h2>{{ $t('home.fleet.title') }}</h2>
              <span class="fleet__sample">{{ $t('home.fleet.sample') }}</span>
            </header>
            <ul class="fleet__list">
              <li v-for="u in units" :key="u.key" class="unit" :class="{ 'is-warm': isWarm(u) }">
                <span class="unit__name">{{ $t(`home.fleet.units.${u.key}`) }}</span>
                <span class="unit__temp op-num">{{ fmt(u.value) }}<small> °C</small></span>
                <span class="unit__state">
                  <i :class="isWarm(u) ? 'pi pi-exclamation-triangle' : 'pi pi-check-circle'" aria-hidden="true"></i>
                  {{ isWarm(u) ? $t('home.fleet.warm') : $t('home.fleet.ok') }}
                </span>
              </li>
            </ul>
            <op-inline-alert severity="warning" :title="$t('home.fleet.alertTitle')" :message="$t('home.fleet.alertText')" />
          </div>
        </div>
      </section>

      <section class="how" data-reveal>
        <h2>{{ $t('home.how.title') }}</h2>
        <ol class="how__steps">
          <li v-for="(s, i) in steps" :key="s.key" class="how__step" data-reveal :style="{ '--i': i }">
            <div class="how__pic"><op-osito-mascot :state="s.state" :size="84" /></div>
            <span class="how__n op-num" aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ $t(`home.how.${s.key}.title`) }}</h3>
            <p>{{ $t(`home.how.${s.key}.text`) }}</p>
          </li>
        </ol>
      </section>

      <section class="roles" data-reveal>
        <h2>{{ $t('home.roles.title') }}</h2>
        <div class="roles__grid">
          <article class="role role--main op-clay" data-reveal :style="{ '--i': 0 }">
            <h3>{{ $t('home.roles.owner.title') }}</h3>
            <p>{{ $t('home.roles.owner.text') }}</p>
            <ul>
              <li>{{ $t('home.roles.owner.p1') }}</li>
              <li>{{ $t('home.roles.owner.p2') }}</li>
              <li>{{ $t('home.roles.owner.p3') }}</li>
            </ul>
          </article>
          <article class="role" data-reveal :style="{ '--i': 1 }">
            <h3>{{ $t('home.roles.provider.title') }}</h3>
            <p>{{ $t('home.roles.provider.text') }}</p>
          </article>
          <article class="role" data-reveal :style="{ '--i': 2 }">
            <h3>{{ $t('home.roles.technician.title') }}</h3>
            <p>{{ $t('home.roles.technician.text') }}</p>
          </article>
        </div>
      </section>

      <section class="closing op-clay" data-reveal>
        <div>
          <h2>{{ $t('home.closing.title') }}</h2>
          <p>{{ $t('home.closing.text') }}</p>
        </div>
        <div class="cta-row">
          <pv-button :label="$t('signUp.createLink')" icon="pi pi-user-plus" @click="$router.push('/sign-up')" />
          <pv-button :label="$t('nav.signIn')" icon="pi pi-sign-in" severity="secondary" @click="$router.push('/sign-in')" />
          <pv-button :label="$t('home.hero.sales')" severity="secondary" text @click="$router.push('/contact')" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.home-page { display: grid; gap: clamp(3rem, 7vw, 5.5rem); }
.cta-row { display: flex; flex-wrap: wrap; gap: var(--op-space-3); margin-top: var(--op-space-6); }

/* ---- logged in ---- */
.welcome { display: flex; align-items: center; gap: var(--op-space-6); padding: var(--op-space-6) var(--op-space-8); border-radius: var(--op-radius-xl); }
.welcome h1 { color: var(--op-brand-strong); }
.welcome p { color: var(--op-text-muted); margin-top: var(--op-space-2); }
.welcome .cta-row { margin-top: var(--op-space-4); }
.summary-section { margin-top: calc(-1 * var(--op-space-4)); }

/* ---- hero ---- */
.hero { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: clamp(2rem, 5vw, 4rem); align-items: center; padding-top: var(--op-space-4); }
.hero h1 { font-size: clamp(2rem, 1.2rem + 3.2vw, 3.4rem); line-height: 1.1; color: var(--op-brand-strong); max-width: 18ch; }
.hero__lead { margin-top: var(--op-space-4); font-size: var(--op-text-lg); color: var(--op-text); max-width: 52ch; line-height: 1.6; }
.hero__demo { margin-top: var(--op-space-4); font-size: var(--op-text-sm); color: var(--op-text-muted); }
.hero__demo-link { display: inline-flex; align-items: center; min-height: 44px; color: var(--op-brand); font-weight: 700; text-underline-offset: 3px; }

.hero__visual { position: relative; padding-top: 96px; }
.hero__osito { position: absolute; top: 0; right: 8%; z-index: 0; }
/* the card sits in front, so Osito peeks over its top edge */
.fleet { position: relative; z-index: 1; padding: var(--op-space-6); border-radius: var(--op-radius-xl); display: grid; gap: var(--op-space-4); }
.fleet__head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--op-space-3); }
.fleet__head h2 { font-size: var(--op-text-xl); color: var(--op-brand-strong); }
.fleet__sample { font-size: var(--op-text-xs); font-weight: 700; color: var(--op-text-muted); }
.fleet__list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md); background: var(--op-field); }
.unit { display: grid; grid-template-columns: 1fr auto; gap: 2px var(--op-space-3); align-items: center; padding: var(--op-space-3) var(--op-space-4); }
.unit + .unit { border-top: 1px solid var(--op-border); }
.unit__name { font-weight: 700; color: var(--op-text-strong); }
.unit__temp { grid-row: span 2; font-size: var(--op-text-2xl); font-weight: 800; color: var(--op-text-strong); text-align: right; min-width: 5.5ch; }
.unit__temp small { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-muted); }
.unit__state { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-success-text); display: inline-flex; align-items: center; gap: 6px; }
.unit.is-warm .unit__state { color: var(--op-warn-text); }
.unit.is-warm { background: var(--op-warn-soft); }
.unit.is-warm:first-child { border-radius: var(--op-radius-md) var(--op-radius-md) 0 0; }
.unit.is-warm:last-child { border-radius: 0 0 var(--op-radius-md) var(--op-radius-md); }

/* ---- how it works ---- */
.how h2, .roles h2 { color: var(--op-brand-strong); max-width: 22ch; }
.how__steps { list-style: none; margin: var(--op-space-6) 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--op-space-6); position: relative; }
.how__step { position: relative; display: grid; gap: var(--op-space-2); align-content: start; }
.how__step:nth-child(2) { margin-top: var(--op-space-6); }
.how__step:nth-child(3) { margin-top: var(--op-space-10); }
.how__pic { width: 104px; height: 104px; display: grid; place-items: center; border-radius: var(--op-radius-lg); background: var(--op-clay-tint); box-shadow: var(--op-clay-pressed); }
.how__n { position: absolute; top: 0; left: 88px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: var(--op-radius-pill); background: var(--op-brand); color: var(--op-on-primary); font-weight: 800; box-shadow: var(--op-clay-primary); }
.how__step h3 { margin-top: var(--op-space-3); color: var(--op-text-strong); }
.how__step p { color: var(--op-text-muted); max-width: 34ch; line-height: 1.55; }

/* ---- roles: one wide clay panel + two flat notes ---- */
.roles__grid { margin-top: var(--op-space-6); display: grid; grid-template-columns: 1.4fr 1fr; grid-template-rows: auto auto; gap: var(--op-space-5); }
.role { padding: var(--op-space-2) 0 var(--op-space-2) var(--op-space-5); border-left: 1px solid var(--op-border-strong); align-self: start; }
.role h3 { color: var(--op-text-strong); }
.role p { margin-top: var(--op-space-2); color: var(--op-text-muted); line-height: 1.55; max-width: 44ch; }
.role--main { grid-row: span 2; padding: var(--op-space-8); border-left: 0; border-radius: var(--op-radius-xl); align-self: stretch; }
.role--main h3 { font-family: var(--op-font-display); font-size: var(--op-text-2xl); font-weight: 600; color: var(--op-brand-strong); }
.role--main ul { margin: var(--op-space-4) 0 0; padding: 0; list-style: none; display: grid; gap: var(--op-space-3); }
.role--main li { padding-left: 1.6rem; position: relative; color: var(--op-text); line-height: 1.5; }
.role--main li::before { content: ''; position: absolute; left: 0; top: 0.55em; width: 0.7rem; height: 0.7rem; border-radius: var(--op-radius-pill); background: var(--op-accent); box-shadow: var(--op-clay-1); }

/* ---- closing ---- */
.closing { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--op-space-5); padding: var(--op-space-8); border-radius: var(--op-radius-xl); }
.closing h2 { color: var(--op-brand-strong); }
.closing p { margin-top: var(--op-space-2); color: var(--op-text-muted); max-width: 48ch; }
.closing .cta-row { margin-top: 0; }

/* ---- reveal on scroll: transform/opacity only, once, staggered ---- */
.can-reveal [data-reveal] { opacity: 0; transform: translateY(18px); transition: opacity var(--op-dur-slow) var(--op-ease-out), transform var(--op-dur-slow) var(--op-ease-out); transition-delay: calc(var(--i, 0) * var(--op-dur-fast)); }
.can-reveal [data-reveal].is-in { opacity: 1; transform: none; }

@media (max-width: 900px) {
  .hero { grid-template-columns: 1fr; }
  .hero__osito { right: 50%; transform: translateX(50%); }
  .how__steps { grid-template-columns: 1fr; gap: var(--op-space-6); }
  .how__step { grid-template-columns: 104px 1fr; column-gap: var(--op-space-4); }
  .how__pic { grid-row: span 3; }
  .how__n { left: 76px; }
  .how__step:nth-child(n) { margin-top: 0; }
  .how__step h3 { margin-top: 0; }
  .roles__grid { grid-template-columns: 1fr; }
  .role--main { grid-row: auto; padding: var(--op-space-6); }
  .welcome { flex-direction: column; text-align: center; padding: var(--op-space-6); }
  .welcome .cta-row { justify-content: center; }
  .closing { padding: var(--op-space-6); }
}
@media (max-width: 480px) {
  .cta-row :deep(.p-button) { width: 100%; }
}
</style>

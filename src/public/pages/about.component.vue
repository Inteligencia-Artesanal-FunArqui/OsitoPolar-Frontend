<script>
/**
 * @component about
 * @description About page: what OsitoPolar is, its mission and vision (all copy through i18n).
 */
export default {
  name: "about"
}
</script>

<template>
  <div class="about-page">
    <header class="about-intro">
      <div>
        <h1>{{ $t('about.title') }}</h1>
        <p class="about-lead">{{ $t('about.intro') }}</p>
      </div>
      <op-osito-mascot state="idle" :size="140" />
    </header>

    <div class="about-grid">
      <section class="about-mission op-clay">
        <h2>{{ $t('about.missionTitle') }}</h2>
        <p>{{ $t('about.mission') }}</p>
      </section>

      <section class="about-vision">
        <h2>{{ $t('about.visionTitle') }}</h2>
        <p>{{ $t('about.vision') }}</p>
      </section>
    </div>

    <section class="about-what">
      <div>
        <h2>{{ $t('about2.who') }}</h2>
        <p>{{ $t('about2.whoText') }}</p>
      </div>
      <pv-button :label="$t('about2.cta')" icon="pi pi-envelope" @click="$router.push('/contact')" />
    </section>
  </div>
</template>

<style scoped>
.about-page { max-width: 1000px; margin: 0 auto; display: grid; gap: var(--op-space-8); }
.about-intro { display: flex; align-items: center; justify-content: space-between; gap: var(--op-space-6); }
.about-intro h1 { color: var(--op-brand-strong); }
.about-lead { margin-top: var(--op-space-3); max-width: 56ch; font-size: var(--op-text-lg); line-height: 1.6; }
.about-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: var(--op-space-8); align-items: start; }
.about-mission { padding: var(--op-space-8); border-radius: var(--op-radius-xl); }
.about-mission h2, .about-vision h2, .about-what h2 { color: var(--op-brand-strong); margin-bottom: var(--op-space-2); }
.about-mission p, .about-vision p, .about-what p { line-height: 1.7; max-width: 62ch; }
.about-vision { padding: var(--op-space-2) 0 var(--op-space-2) var(--op-space-6); border-left: 1px solid var(--op-border-strong); margin-top: var(--op-space-6); }
.about-what { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--op-space-5); padding-top: var(--op-space-6); border-top: 1px solid var(--op-border); }
@media (max-width: 800px) {
  .about-grid { grid-template-columns: 1fr; gap: var(--op-space-6); }
  .about-vision { margin-top: 0; }
  .about-intro { flex-direction: column-reverse; align-items: flex-start; }
  .about-mission { padding: var(--op-space-6); }
}
</style>

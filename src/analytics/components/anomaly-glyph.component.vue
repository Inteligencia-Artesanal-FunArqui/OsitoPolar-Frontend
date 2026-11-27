<script>
/**
 * @component anomaly-glyph
 * @description Marker shape per anomaly kind (same shapes the chart draws), coloured by severity.
 * Shape carries the kind and colour the severity, so neither relies on colour alone.
 */
export default {
  name: 'AnomalyGlyph',
  props: {
    kind: { type: String, default: 'spike' },
    severity: { type: String, default: 'info' },
    size: { type: Number, default: 16 }
  },
  computed: {
    shape() { return ['spike', 'change_point', 'drift', 'door_open'].includes(this.kind) ? this.kind : 'other'; },
    color() { return this.severity === 'critical' ? 'var(--op-danger)' : this.severity === 'warning' ? 'var(--op-warn)' : 'var(--op-info)'; }
  }
};
</script>

<template>
  <svg class="glyph" :width="size" :height="size" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <polygon v-if="shape === 'spike'" points="8,2 14.5,13.5 1.5,13.5" :fill="color" />
    <polygon v-else-if="shape === 'change_point'" points="8,1.5 14.5,8 8,14.5 1.5,8" :fill="color" />
    <circle v-else-if="shape === 'drift'" cx="8" cy="8" r="6" :fill="color" />
    <rect v-else-if="shape === 'door_open'" x="2.5" y="2.5" width="11" height="11" rx="1" :fill="color" />
    <rect v-else x="3" y="3" width="10" height="10" rx="4" :fill="color" />
  </svg>
</template>

<style scoped>
.glyph { flex: none; display: inline-block; vertical-align: middle; }
</style>

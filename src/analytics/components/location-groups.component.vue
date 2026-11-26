<script>
import { formatTemp } from '../../shared/format.js';
import { STATE_WEIGHT, unitState } from '../../equipment/fleet-status.js';

/**
 * @component location-groups
 * @description Fleet grouped by location: location heading, then one flat row per unit with
 * status chip (icon + label), temperature and a link to the unit. Worst locations come first.
 */
export default {
  name: "location-groups",
  props: {
    equipment: { type: Array, required: true },
    selectedId: { type: [Number, String], default: null }
  },
  methods: {
    formatTemp,
    chipKind(eq) {
      const s = unitState(eq);
      return s === 'offline' ? { kind: 'equipmentStatus', value: 'out_of_service' }
        : s === 'maintenance' ? { kind: 'equipmentStatus', value: 'maintenance' }
        : { kind: 'temperature', value: s };
    }
  },
  computed: {
    groups() {
      const map = new Map();
      for (const eq of this.equipment) {
        const key = eq.locationName || this.$t('common.notSpecified');
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(eq);
      }
      const worst = (list) => Math.min(...list.map((e) => STATE_WEIGHT[unitState(e)]));
      return [...map.entries()]
        .map(([name, units]) => ({
          name,
          units: [...units].sort((a, b) => STATE_WEIGHT[unitState(a)] - STATE_WEIGHT[unitState(b)] || a.name.localeCompare(b.name)),
          worst: worst(units)
        }))
        .sort((a, b) => a.worst - b.worst || a.name.localeCompare(b.name));
    }
  }
};
</script>

<template>
  <div class="locs">
    <section v-for="g in groups" :key="g.name" class="locs__group">
      <h3 class="locs__name">
        <i class="pi pi-map-marker" aria-hidden="true"></i>{{ g.name }}
        <span class="locs__count">{{ $t('map.devices', { count: g.units.length }, g.units.length) }}</span>
      </h3>
      <ul class="locs__list">
        <li v-for="eq in g.units" :key="eq.id">
          <router-link
              :to="{ name: 'equipment-detail', params: { id: eq.id } }"
              class="locs__row"
              :class="{ 'is-selected': String(eq.id) === String(selectedId) }"
              :aria-current="String(eq.id) === String(selectedId) ? 'true' : undefined">
            <span class="locs__unit">{{ eq.name }}</span>
            <op-status-badge v-bind="chipKind(eq)" />
            <span class="locs__temp">{{ formatTemp(eq.currentTemperature, $i18n.locale) }}°C</span>
          </router-link>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.locs { display: grid; gap: var(--op-space-5); }
.locs__name { display: flex; align-items: center; flex-wrap: wrap; gap: var(--op-space-2); font-size: var(--op-text-base); font-weight: 700; color: var(--op-text-strong); margin-bottom: var(--op-space-2); }
.locs__name i { color: var(--op-text-muted); }
.locs__count { font-weight: 600; font-size: var(--op-text-sm); color: var(--op-text-muted); }
.locs__list { list-style: none; border: 1px solid var(--op-border); border-radius: var(--op-radius-md); background: var(--op-field); overflow: hidden; }
.locs__list li + li { border-top: 1px solid var(--op-border); }
.locs__row {
  display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--op-space-3);
  min-height: 48px; padding: var(--op-space-2) var(--op-space-3);
  color: var(--op-text); text-decoration: none;
  transition: background-color var(--op-dur-fast) var(--op-ease-out);
}
.locs__row:hover { background: var(--op-clay-tint); }
.locs__row.is-selected { background: var(--op-brand-soft); }
.locs__unit { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.locs__temp { font-weight: 800; font-variant-numeric: tabular-nums; min-width: 4.5rem; text-align: right; }
@media (max-width: 480px) {
  .locs__row { grid-template-columns: minmax(0, 1fr) auto; }
  .locs__row .op-badge { grid-column: 1; justify-self: start; grid-row: 2; }
  .locs__temp { grid-row: 1 / span 2; grid-column: 2; }
}
</style>

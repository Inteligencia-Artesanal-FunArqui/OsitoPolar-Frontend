<script>
/**
 * @component equipment-info-card
 * @description Display card with equipment information
 */
import { equipmentTypeKey } from "../../shared/badge-tokens.js";
import { formatDate } from "../../shared/format.js";

export default {
  name: "equipment-info-card",
  props: {
    /**
     * @type {Object}
     * @description Equipment object to display
     */
    equipment: {
      type: Object,
      required: true
    }
  },
  computed: {
    typeLabel() {
      const key = equipmentTypeKey(this.equipment.type);
      return this.$te(key) ? this.$t(key) : (this.equipment.type || '-');
    },
    installationDate() {
      return formatDate(this.equipment.installationDate, this.$i18n.locale) || '-';
    },
    rows() {
      const e = this.equipment;
      const dash = (v) => (v === undefined || v === null || v === '' ? '-' : v);
      return [
        ['name', e.name],
        ['type', this.typeLabel],
        ['model', dash(e.model)],
        ['manufacturer', dash(e.manufacturer)],
        ['serialNumber', dash(e.serialNumber)],
        ['code', dash(e.code)],
        ['installationDate', this.installationDate],
        ['energy', `${e.energyConsumptionCurrent} ${e.energyConsumptionUnit}`],
        ['location', dash(e.locationName)],
        ['address', dash(e.locationAddress)]
      ];
    }
  }
}
</script>

<template>
  <section class="info-card op-card">
    <h2 class="card-title">{{ $t('equipment.info.title') }}</h2>

    <dl class="info-list">
      <div v-for="[key, value] in rows" :key="key" class="info-row">
        <dt>{{ $t(`equipment.info.${key}`) }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>

    <div class="info-notes" v-if="equipment.notes">
      <h3 class="notes-title">{{ $t('equipment.info.notes') }}</h3>
      <p class="notes-content">{{ equipment.notes }}</p>
    </div>
  </section>
</template>

<style scoped>
.card-title { font-size: var(--op-text-xl); color: var(--op-text-strong); margin-bottom: var(--op-space-4); }

/* flat definition list inside the clay section: label left, value right, hairlines between */
.info-list { border: 1px solid var(--op-border); border-radius: var(--op-radius-md); background: var(--op-field); overflow: hidden; }
.info-row { display: grid; grid-template-columns: minmax(7rem, 11rem) minmax(0, 1fr); gap: var(--op-space-3); padding: var(--op-space-3) var(--op-space-4); }
.info-row + .info-row { border-top: 1px solid var(--op-border); }
.info-row dt { color: var(--op-text-muted); font-size: var(--op-text-sm); font-weight: 600; }
.info-row dd { color: var(--op-text-strong); font-weight: 600; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }

.info-notes { margin-top: var(--op-space-5); }
.notes-title { font-size: var(--op-text-base); color: var(--op-text-strong); margin-bottom: var(--op-space-2); }
.notes-content { color: var(--op-text-muted); line-height: 1.55; max-width: 65ch; }

@media (max-width: 480px) {
  .info-row { grid-template-columns: 1fr; gap: 2px; }
}
</style>

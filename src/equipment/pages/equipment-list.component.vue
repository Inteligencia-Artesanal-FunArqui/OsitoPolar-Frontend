<script>
import { EquipmentService } from "../services/equipment.service.js";
import { equipmentTypeKey } from "../../shared/badge-tokens.js";
import { formatTemp, formatTempRange } from "../../shared/format.js";
import { mergeById, MAX_PAGE_SIZE } from "../../shared/api-contract.js";
import { STATE_WEIGHT, unitState } from "../fleet-status.js";

// filter buckets map to unitState(): "attention" = critical + warning + offline (idle is not an alert)
const FILTERS = {
  all: () => true,
  attention: (s) => s === 'critical' || s === 'warning' || s === 'offline',
  ok: (s) => s === 'normal',
  maintenance: (s) => s === 'maintenance',
  offline: (s) => s === 'offline'
};

/**
 * @component equipment-list
 * @description Fleet list: flat search / filter / sort bar over clay cards, problems first.
 */
export default {
  name: "equipment-list",
  data() {
    return {
      equipment: [],
      total: 0,
      page: 1,
      loadingMore: false,
      equipmentService: null,
      loading: true,
      hasError: false,
      errorMessage: '',
      deletingEquipment: null,
      showDeleteDialog: false,
      query: '',
      filter: 'all',
      sort: 'attention'
    };
  },
  computed: {
    filterKeys() {
      return Object.keys(FILTERS);
    },
    visible() {
      const q = this.query.trim().toLowerCase();
      const list = this.equipment.filter((e) => {
        if (!FILTERS[this.filter](unitState(e))) return false;
        if (!q) return true;
        return [e.name, e.model, e.locationName, e.code].some((v) => String(v || '').toLowerCase().includes(q));
      });
      const by = {
        attention: (a, b) => STATE_WEIGHT[unitState(a)] - STATE_WEIGHT[unitState(b)] || a.name.localeCompare(b.name),
        name: (a, b) => a.name.localeCompare(b.name),
        temp: (a, b) => b.currentTemperature - a.currentTemperature,
        location: (a, b) => String(a.locationName).localeCompare(String(b.locationName)) || a.name.localeCompare(b.name)
      }[this.sort];
      return [...list].sort(by);
    },
    isFiltered() {
      return this.filter !== 'all' || this.query.trim() !== '';
    }
  },
  methods: {
    formatTemp,
    state: unitState,
    loadEquipment() {
      this.loading = true;
      this.hasError = false;
      // the local search / sort needs the whole fleet, so ask for the biggest page; "load more" covers anything beyond it
      this.equipmentService.getEquipmentsPage({ page: 1, pageSize: MAX_PAGE_SIZE })
          .then(({ items, total }) => {
            this.equipment = items;
            this.total = total;
            this.page = 1;
            this.loading = false;
          })
          .catch(error => {
            console.error('Error loading equipment:', error);
            this.loading = false;
            this.hasError = true;
            this.errorMessage = this.$t('equipment.errorMessage');
          });
    },
    async loadMore() {
      if (this.loadingMore) return;
      this.loadingMore = true;
      try {
        const { items, total } = await this.equipmentService.getEquipmentsPage({ page: this.page + 1, pageSize: MAX_PAGE_SIZE });
        this.page += 1;
        this.total = total;
        this.equipment = mergeById(this.equipment, items);
      } catch (error) {
        console.warn('Error loading more equipment:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('equipment.errorMessage'), life: 4000 });
      } finally {
        this.loadingMore = false;
      }
    },
    addEquipment() {
      this.$router.push('/equipment/new');
    },
    typeLabel(type) {
      const key = equipmentTypeKey(type);
      return this.$te(key) ? this.$t(key) : (type || '-');
    },
    rangeLabel(e) {
      return formatTempRange(e.optimalTemperatureMin, e.optimalTemperatureMax, this.$i18n.locale, this.$t('dashboard.attention.to'));
    },
    // temperature state first; maintenance / out of service replace it because they explain the reading
    chip(e) {
      const s = unitState(e);
      if (s === 'offline') return { kind: 'equipmentStatus', value: 'out_of_service' };
      if (s === 'maintenance') return { kind: 'equipmentStatus', value: 'maintenance' };
      return { kind: 'temperature', value: s };
    },
    clearFilters() {
      this.query = '';
      this.filter = 'all';
    },
    editEquipment(equipment) {
      this.$router.push({ name: 'equipment-detail', params: { id: equipment.id }, query: { edit: '1' } });
    },
    openDeleteDialog(equipment) {
      this.deletingEquipment = equipment;
      this.showDeleteDialog = true;
    },
    confirmDelete() {
      if (!this.deletingEquipment) return;
      const name = this.deletingEquipment.name;
      this.equipmentService.deleteEquipment(this.deletingEquipment.id)
          .then(() => {
            this.$toast.add({ severity: 'success', summary: this.$t('common.success'), detail: this.$t('equipment.deleteSuccess', { name }), life: 3000 });
            this.loadEquipment();
            this.showDeleteDialog = false;
            this.deletingEquipment = null;
          })
          .catch(error => {
            console.error('Error deleting equipment:', error);
            this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('equipment.deleteError'), life: 5000 });
          });
    }
  },
  created() {
    this.equipmentService = new EquipmentService();
    this.loadEquipment();
  }
}
</script>

<template>
  <div class="equipment-list">
    <op-page-header :title="$t('equipment.title')" :subtitle="$t('equipment.subtitle')">
      <pv-button :label="$t('equipment.addButton')" icon="pi pi-plus" @click="addEquipment" />
    </op-page-header>

    <op-loading-state v-if="loading" :label="$t('equipment.loading')" />
    <op-error-state v-else-if="hasError" :message="errorMessage" @retry="loadEquipment" />
    <op-empty-state
        v-else-if="equipment.length === 0"
        icon="pi pi-box"
        :title="$t('equipment.emptyTitle')"
        :message="$t('equipment.emptyMessage')">
      <pv-button :label="$t('equipment.addButton')" icon="pi pi-plus" @click="addEquipment" />
    </op-empty-state>

    <template v-else>
      <form class="eq-bar" role="search" @submit.prevent>
        <div class="eq-bar__field eq-bar__field--grow">
          <label for="eq-q">{{ $t('equipment.list.searchLabel') }}</label>
          <div class="eq-bar__search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <input id="eq-q" v-model="query" type="search" class="eq-bar__input" :placeholder="$t('equipment.list.searchPlaceholder')" autocomplete="off" />
          </div>
        </div>
        <div class="eq-bar__field">
          <label for="eq-f">{{ $t('equipment.list.filterLabel') }}</label>
          <select id="eq-f" v-model="filter" class="eq-bar__input eq-bar__select">
            <option v-for="k in filterKeys" :key="k" :value="k">{{ $t(`equipment.list.filter.${k}`) }}</option>
          </select>
        </div>
        <div class="eq-bar__field">
          <label for="eq-s">{{ $t('equipment.list.sortLabel') }}</label>
          <select id="eq-s" v-model="sort" class="eq-bar__input eq-bar__select">
            <option v-for="k in ['attention', 'name', 'temp', 'location']" :key="k" :value="k">{{ $t(`equipment.list.sort.${k}`) }}</option>
          </select>
        </div>
      </form>
      <p class="eq-count" aria-live="polite">{{ $t('equipment.list.results', { n: visible.length, total: equipment.length }) }}</p>

      <op-empty-state
          v-if="visible.length === 0"
          mascot="search"
          icon="pi pi-search"
          :title="$t('equipment.list.noResultsTitle')"
          :message="$t('equipment.list.noResultsText')">
        <pv-button :label="$t('equipment.list.clearFilters')" icon="pi pi-filter-slash" severity="secondary" outlined @click="clearFilters" />
      </op-empty-state>

      <transition-group v-else name="eq" tag="div" class="op-grid eq-grid">
        <article
            v-for="item in visible"
            :key="item.id"
            class="op-card eq-card"
            :class="`is-${state(item)}`">
          <header class="eq-card__head">
            <div class="eq-card__titles">
              <h2>
                <router-link :to="{ name: 'equipment-detail', params: { id: item.id } }" class="eq-card__link">{{ item.name }}</router-link>
              </h2>
              <p>{{ typeLabel(item.type) }} · {{ item.model }}</p>
            </div>
            <span class="eq-card__power" :class="{ on: item.isPoweredOn }">
              <i class="pi pi-power-off" aria-hidden="true"></i>{{ item.isPoweredOn ? $t('equipment.control.on') : $t('equipment.control.off') }}
            </span>
          </header>

          <div class="eq-card__temp">
            <span class="eq-card__value">{{ formatTemp(item.currentTemperature, $i18n.locale) }}<small>°C</small></span>
            <op-status-badge v-bind="chip(item)" />
          </div>
          <p class="eq-card__range">{{ $t('equipment.list.range', { range: rangeLabel(item) }) }}</p>

          <p class="eq-card__location">
            <i class="pi pi-map-marker" aria-hidden="true"></i>
            <span>{{ item.locationName || $t('common.notSpecified') }}</span>
          </p>

          <footer class="eq-card__actions">
            <span class="eq-card__hint">{{ $t('equipment.controlLabel') }} <i class="pi pi-arrow-right" aria-hidden="true"></i></span>
            <span class="management-actions">
              <pv-button
                  icon="pi pi-pencil"
                  severity="secondary"
                  text
                  rounded
                  :aria-label="$t('equipment.edit') + ' ' + item.name"
                  :title="$t('equipment.edit')"
                  @click="editEquipment(item)" />
              <pv-button
                  icon="pi pi-trash"
                  severity="danger"
                  text
                  rounded
                  :aria-label="$t('equipment.delete') + ' ' + item.name"
                  :title="$t('equipment.delete')"
                  @click="openDeleteDialog(item)" />
            </span>
          </footer>
        </article>
      </transition-group>
      <op-load-more :shown="equipment.length" :total="total" :loading="loadingMore" @more="loadMore" />
    </template>

    <pv-dialog
        v-model:visible="showDeleteDialog"
        :modal="true"
        :header="$t('equipment.confirmDelete')"
        :style="{ width: '450px' }"
    >
      <div class="confirmation-content">
        <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
        <span v-if="deletingEquipment" v-html="$t('equipment.deleteConfirmation', { name: deletingEquipment.name })"></span>
      </div>
      <template #footer>
        <pv-button :label="$t('equipment.keep')" severity="secondary" @click="showDeleteDialog = false" />
        <pv-button :label="$t('equipment.deleteAction')" icon="pi pi-trash" severity="danger" @click="confirmDelete" />
      </template>
    </pv-dialog>
  </div>
</template>

<style scoped>
/* flat toolbar: 1px borders, solid surface, no clay */
.eq-bar {
  display: flex; flex-wrap: wrap; gap: var(--op-space-3); align-items: flex-end;
  padding: var(--op-space-3) var(--op-space-4); margin-bottom: var(--op-space-3);
  background: var(--op-surface); border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md);
}
.eq-bar__field { display: grid; gap: var(--op-space-1); flex: 1 1 11rem; min-width: 0; }
.eq-bar__field--grow { flex: 1 1 16rem; }
.eq-bar__field label { font-size: var(--op-text-sm); font-weight: 700; color: var(--op-text-strong); }
.eq-bar__search { position: relative; }
.eq-bar__search i { position: absolute; left: 0.8rem; top: 50%; transform: translateY(-50%); color: var(--op-text-muted); pointer-events: none; }
.eq-bar__input {
  width: 100%; min-height: 44px; padding: 0 var(--op-space-3); border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md);
  background-color: var(--op-field); color: var(--op-text); font: inherit;
}
.eq-bar__search .eq-bar__input { padding-left: 2.4rem; }
.eq-bar__select {
  appearance: none; cursor: pointer; padding-right: 2.25rem; font-weight: 600;
  background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2346606F' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e");
  background-position: right 0.6rem center; background-repeat: no-repeat; background-size: 1.4em;
}
.eq-count { margin: 0 0 var(--op-space-4); color: var(--op-text-muted); font-size: var(--op-text-sm); font-variant-numeric: tabular-nums; }

.eq-grid { position: relative; }
.eq-card {
  position: relative; display: flex; flex-direction: column; gap: var(--op-space-2);
  box-shadow: var(--op-clay-1);
  transition: transform var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out), background-color var(--op-dur-fast) var(--op-ease-out);
}
@media (hover: hover) { .eq-card:hover { transform: translateY(-2px); box-shadow: var(--op-clay-2); } }
.eq-card:has(.eq-card__link:focus-visible) { outline: 3px solid var(--op-focus-ring); outline-offset: 2px; }
.eq-card__link:focus-visible { outline: none; }
/* the title link stretches over the card so the whole card is one target, no nested interactive roles */
.eq-card__link { color: inherit; text-decoration: none; }
.eq-card__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
/* out of range / out of service: subtle tint, the chip carries the meaning (no side stripes) */
.eq-card.is-warning { background: var(--op-warn-soft); }
.eq-card.is-critical, .eq-card.is-offline { background: var(--op-danger-soft); }
.eq-card.is-maintenance, .eq-card.is-idle { background: var(--op-surface-muted); }

.eq-card__head { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--op-space-3); }
.eq-card__titles { min-width: 0; }
.eq-card__titles h2 { font-size: var(--op-text-lg); color: var(--op-text-strong); overflow-wrap: anywhere; }
.eq-card__titles p { color: var(--op-text-muted); font-size: var(--op-text-sm); }
.eq-card__power { flex-shrink: 0; display: inline-flex; align-items: center; gap: 0.35rem; font-size: var(--op-text-xs); font-weight: 800; letter-spacing: 0.03em; color: var(--op-text-muted); }
.eq-card__power.on { color: var(--op-success-text); }

.eq-card__temp { display: flex; align-items: center; justify-content: space-between; gap: var(--op-space-3); margin-top: var(--op-space-2); }
.eq-card__value { font-size: var(--op-text-3xl); font-weight: 800; line-height: 1; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.eq-card__value small { font-size: var(--op-text-lg); font-weight: 700; margin-left: 2px; }
.eq-card__range { font-size: var(--op-text-sm); color: var(--op-text-muted); font-variant-numeric: tabular-nums; }
.eq-card__location { display: flex; gap: var(--op-space-2); align-items: center; color: var(--op-text-muted); font-size: var(--op-text-sm); }

.eq-card__actions {
  margin-top: auto; padding-top: var(--op-space-2); border-top: 1px solid var(--op-border);
  display: flex; justify-content: space-between; align-items: center;
}
.eq-card__hint { font-weight: 700; color: var(--op-brand); font-size: var(--op-text-sm); }
.eq-card__hint i { font-size: 0.8em; margin-left: 2px; }
/* edit / delete sit above the stretched link and stay 44px apart */
.management-actions { position: relative; z-index: 1; display: inline-flex; gap: var(--op-space-3); }
.management-actions :deep(.p-button) { min-width: 44px; min-height: 44px; }

.eq-enter-active { transition: opacity var(--op-dur-base) var(--op-ease-out), transform var(--op-dur-base) var(--op-ease-out); }
.eq-leave-active { transition: opacity var(--op-dur-fast) var(--op-ease-in), transform var(--op-dur-fast) var(--op-ease-in); }
.eq-enter-from, .eq-leave-to { opacity: 0; transform: translateY(8px) scale(0.98); }
.eq-move { transition: transform var(--op-dur-base) var(--op-ease-out); }
@media (prefers-reduced-motion: reduce) {
  .eq-card, .eq-enter-active, .eq-leave-active, .eq-move { transition: none; }
  .eq-card:hover { transform: none; }
  .eq-enter-from, .eq-leave-to { transform: none; }
}

.confirmation-content { display: flex; align-items: center; gap: var(--op-space-4); margin: var(--op-space-2) 0; }
.confirmation-content .pi { font-size: 2rem; color: var(--op-warn); }
</style>

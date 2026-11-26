<script>
export default {
  name: 'RatingDialog',
  props: {
    visible: {
      type: Boolean,
      required: true
    },
    currentRating: {
      type: Number,
      default: 0
    }
  },
  emits: ['update:visible', 'rating-submitted'],
  data() {
    return {
      selectedRating: this.currentRating
    };
  },
  watch: {
    currentRating(newVal) {
      this.selectedRating = newVal;
    },
    visible(newVal) {
      if (newVal) {
        this.selectedRating = this.currentRating;
      }
    }
  },
  methods: {
    // radio-group keyboard model: arrows move + select, Home/End jump
    onKey(event) {
      const keys = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
      let next = null;
      if (event.key in keys) next = Math.min(5, Math.max(1, (this.selectedRating || (keys[event.key] > 0 ? 0 : 6)) + keys[event.key]));
      else if (event.key === 'Home') next = 1;
      else if (event.key === 'End') next = 5;
      if (next === null) return;
      event.preventDefault();
      this.selectedRating = next;
      this.$nextTick(() => this.$refs.stars?.[next - 1]?.focus());
    },
    submit() {
      if (this.selectedRating > 0) {
        this.$emit('rating-submitted', this.selectedRating);
        this.$emit('update:visible', false);
      } else {
        this.$toast.add({
          severity: 'warn',
          summary: this.$t('client.rating.warning'),
          detail: this.$t('client.rating.selectRatingPrompt'),
          life: 3000
        });
      }
    }
  }
};
</script>

<template>
  <pv-dialog
      :header="$t('client.rating.rateService')"
      :visible="visible"
      :modal="true"
      :style="{ width: '380px', 'max-width': '90vw' }"
      @update:visible="$emit('update:visible', $event)"
      class="rating-dialog-custom"
  >
    <div class="dialog-content">
      <p id="rating-prompt" class="rating-prompt">{{ $t('client.rating.howWasService') }}</p>
      <div class="stars" role="radiogroup" aria-labelledby="rating-prompt" @keydown="onKey">
        <button
            v-for="n in 5" :key="n" ref="stars" type="button" role="radio"
            class="star" :class="{ on: n <= selectedRating }"
            :aria-checked="selectedRating === n"
            :aria-label="$t('client.rating.starsLabel', { n }, n)"
            :tabindex="selectedRating === n || (!selectedRating && n === 1) ? 0 : -1"
            @click="selectedRating = n">
          <i :class="n <= selectedRating ? 'pi pi-star-fill' : 'pi pi-star'" aria-hidden="true"></i>
        </button>
      </div>
      <p class="rating-value" aria-live="polite">{{ selectedRating ? `${selectedRating} / 5` : '' }}</p>
      <small v-if="selectedRating === 0" class="rating-error-message">{{ $t('client.rating.required') }}</small>
    </div>
    <template #footer>
      <pv-button :label="$t('common.cancel')" icon="pi pi-times" severity="secondary" text @click="$emit('update:visible', false)" />
      <pv-button :label="$t('client.rating.submitRating')" icon="pi pi-check" @click="submit" />
    </template>
  </pv-dialog>
</template>

<style scoped>
.dialog-content { display: grid; gap: var(--op-space-3); justify-items: center; text-align: center; }
.rating-prompt { color: var(--op-text-strong); font-weight: 700; }
.stars { display: flex; gap: var(--op-space-1); }
.star {
  width: 48px; height: 48px; border-radius: var(--op-radius-md); border: 1px solid transparent; background: transparent;
  display: grid; place-items: center; cursor: pointer; font-size: 1.7rem; color: var(--op-text-muted);
  transition: transform var(--op-dur-fast) var(--op-ease-out), background-color var(--op-dur-fast) var(--op-ease-out);
}
.star:hover { background: var(--op-clay-tint); }
.star:active { transform: translateY(1px) scale(0.96); }
.star.on { color: var(--op-warn-text); }
.rating-value { min-height: 1.4em; font-weight: 800; color: var(--op-text-strong); font-variant-numeric: tabular-nums; }
.rating-error-message { color: var(--op-danger-text); font-size: var(--op-text-sm); }
@media (prefers-reduced-motion: reduce) { .star { transition: none; } }
</style>

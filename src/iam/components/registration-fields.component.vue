<script>
/**
 * @component RegistrationFields
 * @description Account data inputs shared by /sign-up and the paid-but-draft-lost recovery on /sign-up/complete.
 * Labels are real <label for>, every error is tied to its input with aria-describedby + aria-invalid.
 * The parent owns `form` (mutated in place on purpose: one reactive object, no per-field v-model plumbing)
 * and decides which errors are visible; `touch` fires on blur so it can reveal a field's error early.
 */
export default {
  name: 'RegistrationFields',
  props: {
    form: { type: Object, required: true },
    // field -> already translated message, only for fields whose error should show
    errors: { type: Object, default: () => ({}) },
    provider: { type: Boolean, default: false },
    idPrefix: { type: String, default: 'su' }
  },
  emits: ['touch'],
  computed: {
    groups() {
      const person = [
        { key: 'firstName', autocomplete: 'given-name' },
        { key: 'lastName', autocomplete: 'family-name' },
        { key: 'email', autocomplete: 'email', type: 'email', wide: true }
      ];
      const company = this.provider ? [
        { key: 'companyName', autocomplete: 'organization', wide: true },
        { key: 'taxId', autocomplete: 'off', wide: true, inputmode: 'text' }
      ] : [];
      return [
        { id: 'details', legend: 'signUp.details', fields: [...company, ...person] },
        { id: 'address', legend: 'signUp.address', fields: [
          { key: 'street', autocomplete: 'address-line1', wide: true },
          { key: 'number', autocomplete: 'address-line2' },
          { key: 'city', autocomplete: 'address-level2' },
          { key: 'postalCode', autocomplete: 'postal-code', inputmode: 'numeric' },
          { key: 'country', autocomplete: 'country-name' }
        ] }
      ];
    }
  },
  methods: { fid(key) { return `${this.idPrefix}-${key}`; } }
};
</script>

<template>
  <div class="reg-fields">
    <fieldset v-for="group in groups" :key="group.id" class="reg-group">
      <legend class="reg-legend">{{ $t(group.legend) }}</legend>
      <div class="reg-grid">
        <div v-for="f in group.fields" :key="f.key" :class="['reg-field', { 'reg-field--wide': f.wide }]">
          <label :for="fid(f.key)" class="reg-label">{{ $t(`signUp.fields.${f.key}`) }}</label>
          <pv-input-text
              :id="fid(f.key)"
              v-model="form[f.key]"
              :type="f.type || 'text'"
              :inputmode="f.inputmode"
              :autocomplete="f.autocomplete"
              :invalid="!!errors[f.key]"
              :aria-invalid="errors[f.key] ? 'true' : undefined"
              :aria-describedby="errors[f.key] ? `${fid(f.key)}-error` : undefined"
              class="w-full"
              @blur="$emit('touch', f.key)" />
          <p v-if="errors[f.key]" :id="`${fid(f.key)}-error`" class="reg-error">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ errors[f.key] }}
          </p>
        </div>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.reg-fields { display: grid; gap: var(--op-space-6); }
.reg-group { border: 0; padding: 0; margin: 0; min-width: 0; }
.reg-legend { padding: 0; margin-bottom: var(--op-space-3); font-weight: 800; color: var(--op-text-strong); font-size: var(--op-text-lg, 1.125rem); }
.reg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--op-space-4); }
.reg-field { min-width: 0; }
.reg-field--wide { grid-column: 1 / -1; }
.reg-label { display: block; margin-bottom: var(--op-space-2); font-weight: 700; font-size: 0.875rem; color: var(--op-text); }
.reg-error { display: flex; gap: var(--op-space-2); align-items: flex-start; margin: var(--op-space-2) 0 0; color: var(--op-danger-text); font-weight: 600; font-size: 0.875rem; }
.reg-error .pi { margin-top: 2px; }
.w-full { width: 100%; }
:deep(.p-inputtext) { padding: 0.75rem 1rem; font-size: 1rem; min-height: 48px; border: 1px solid var(--op-border-strong); border-radius: var(--op-radius-md); background: var(--op-field); }
:deep(.p-inputtext:focus) { border-color: var(--op-brand); box-shadow: var(--op-focus-halo); }
@media (max-width: 560px) { .reg-grid { grid-template-columns: minmax(0, 1fr); } }
</style>

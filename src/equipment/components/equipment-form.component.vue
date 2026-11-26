
<script>
import { EquipmentService } from "../services/equipment.service.js";
import authService from "../../iam/services/auth.service.js";
import { resolveUserId, requireUserId } from "../../shared/user-id.js";
import { normalizeToken } from "../../shared/badge-tokens.js";

/**
 * @component equipment-form
 * @description Form for adding/editing equipment with C# API compatibility
 */
export default {
  name: "equipment-form",
  props: {
    equipment: {
      type: Object,
      default: null
    },
    isEditMode: {
      type: Boolean,
      default: false
    },
    loading: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      serialServerError: null,

      formData: {
        name: '',
        type: '',
        model: '',
        manufacturer: '',
        serialNumber: '',
        code: '',
        cost: 0,
        technicalDetails: '',
        currentTemperature: 22,
        setTemperature: 22,
        optimalTemperatureMin: 18,
        optimalTemperatureMax: 25,
        //Ubication
        locationName: '',
        locationAddress: '',
        locationLatitude: -12.046374,
        locationLongitude: -77.042793,
        //Energy
        energyConsumptionCurrent: 0,
        energyConsumptionUnit: 'watts',
        energyConsumptionAverage: 0,
        ownerId: 1,
        ownerType: 'Owner',
        ownershipType: 'Owned',
        notes: ''
      },
      submitting: false,
      errors: {},
      equipmentService: null
    };
  },
  computed: {
    // summary at the top of the form, one link per problem; order follows the page
    errorList() {
      const order = [['name', 'name'], ['type', 'type'], ['model', 'model'], ['manufacturer', 'manufacturer'], ['serialNumber', 'serialNumber'], ['code', 'code'],
        ['optimalTemperature', 'optimalMin'], ['locationName', 'locationName'], ['locationAddress', 'locationAddress']];
      return order.filter(([k]) => this.errors[k]).map(([k, field]) => ({ key: k, field, message: this.errors[k] }));
    },
    pageTitle() {
      return this.isEditMode ? this.$t('equipment.form.editTitle') : this.$t('equipment.form.addTitle');
    }
  },
  watch: {
    equipment: {
      immediate: true,
      handler(equipment) {
        if (equipment) {
          this.populateFormData(equipment);
        }
      }
    }
  },
  methods: {
    resetForm() {
      const generateUniqueSerial = () => {
        const fullTimestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8).toUpperCase();
        return `EQ${fullTimestamp}-${random}`;
      };


      const generateUniqueCode = () => {
        const fullTimestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 6).toUpperCase();
        return `CODE${fullTimestamp}${random}`;
      };

      this.formData = {
        name: '',
        type: '',
        model: '',
        manufacturer: '',
        serialNumber: generateUniqueSerial(),
        code: generateUniqueCode(),
        cost: 0,
        technicalDetails: '',
        currentTemperature: 22,
        setTemperature: 22,
        optimalTemperatureMin: 18,
        optimalTemperatureMax: 25,
        locationName: '',
        locationAddress: '',
        locationLatitude: -12.046374,
        locationLongitude: -77.042793,
        energyConsumptionCurrent: 0,
        energyConsumptionUnit: 'watts',
        energyConsumptionAverage: 0,
        ownerId: 1,
        ownerType: 'Owner',
        ownershipType: 'Owned',
        notes: ''
      };

      if (this.equipment) {
        this.populateFormData(this.equipment);
      }

      this.errors = {};
    },

    populateFormData(equipment) {
      if (!equipment) {
        this.resetForm();
        return;
      }
      this.formData = {
        name: equipment.name || '',
        // backend sends PascalCase (ColdRoom); older data used snake_case (cold_room)
        type: ({ freezer: 'Freezer', cold_room: 'ColdRoom', refrigerator: 'Refrigerator' })[normalizeToken(equipment.type)] || equipment.type || '',
        model: equipment.model || '',
        manufacturer: equipment.manufacturer || '',
        serialNumber: equipment.serialNumber || '',
        code: equipment.code || '',
        cost: equipment.cost || 0,
        technicalDetails: equipment.technicalDetails || '',
        currentTemperature: equipment.currentTemperature || 22,
        setTemperature: equipment.setTemperature || 22,
        optimalTemperatureMin: equipment.optimalTemperatureMin || 18,
        optimalTemperatureMax: equipment.optimalTemperatureMax || 25,

        locationName: equipment.locationName || '',
        locationAddress: equipment.locationAddress || '',
        locationLatitude: equipment.locationLatitude || -12.046374,
        locationLongitude: equipment.locationLongitude || -77.042793,

        energyConsumptionCurrent: equipment.energyConsumptionCurrent || 0,
        energyConsumptionUnit: equipment.energyConsumptionUnit || 'watts',
        energyConsumptionAverage: equipment.energyConsumptionAverage || 0,
        ownerId: equipment.ownerId || resolveUserId(authService.getCurrentUser()),
        ownerType: equipment.ownerType || 'Owner',
        ownershipType: equipment.ownershipType || 'Owned',
        notes: equipment.notes || ''
      };
    },

    // sync, per-field rule used on blur; the submit path adds the async serial-number check
    fieldError(key) {
      const f = this.formData;
      const t = (k) => this.$t(`equipment.form.errors.${k}`);
      if (key === 'type') return f.type ? '' : t('type');
      if (key === 'optimalTemperature') return f.optimalTemperatureMin >= f.optimalTemperatureMax ? t('optimalRange') : '';
      return String(f[key] ?? '').trim() ? '' : t(key);
    },

    validateField(key) {
      const message = this.fieldError(key);
      // keep the async duplicate/check error while the serial value is the one it was set for
      if (key === 'serialNumber' && this.serialServerError && this.serialServerError.value === this.formData.serialNumber) {
        this.errors = { ...this.errors, serialNumber: this.serialServerError.message };
        return;
      }
      if (message) {
        this.errors = { ...this.errors, [key]: message };
      } else {
        const { [key]: _gone, ...rest } = this.errors;
        this.errors = rest;
      }
    },

    focusField(id) {
      const el = document.getElementById(id);
      el?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
      (el?.matches?.('input, select, textarea') ? el : el?.querySelector?.('input'))?.focus();
    },

    async validateForm() {
      this.errors = {};
      this.serialServerError = null;

      if (!this.formData.name?.trim()) {
        this.errors.name = this.$t('equipment.form.errors.name');
      }

      if (!this.formData.type) {
        this.errors.type = this.$t('equipment.form.errors.type');
      }

      if (this.formData.serialNumber?.trim()) {
        try {
          const existingEquipment = await this.equipmentService.getBySerialNumber(this.formData.serialNumber);
          if (existingEquipment && (!this.isEditMode || existingEquipment.id !== this.equipment?.id)) {
            this.errors.serialNumber = this.$t('equipment.form.errors.serialExists');
            this.serialServerError = { value: this.formData.serialNumber, message: this.errors.serialNumber };
          }
        } catch (error) {
          console.error('Error checking serial number:', error);
          this.errors.serialNumber = this.$t('equipment.form.errors.serialCheck');
          this.serialServerError = { value: this.formData.serialNumber, message: this.errors.serialNumber };
        }
      }

      if (!this.formData.code?.trim()) {
        this.errors.code = this.$t('equipment.form.errors.code');
      }

      if (!this.formData.model?.trim()) {
        this.errors.model = this.$t('equipment.form.errors.model');
      }

      if (!this.formData.manufacturer?.trim()) {
        this.errors.manufacturer = this.$t('equipment.form.errors.manufacturer');
      }

      if (!this.formData.locationName?.trim()) {
        this.errors.locationName = this.$t('equipment.form.errors.locationName');
      }

      if (!this.formData.locationAddress?.trim()) {
        this.errors.locationAddress = this.$t('equipment.form.errors.locationAddress');
      }

      if (this.formData.optimalTemperatureMin >= this.formData.optimalTemperatureMax) {
        this.errors.optimalTemperature = this.$t('equipment.form.errors.optimalRange');
      }

      return Object.keys(this.errors).length === 0;
    },

    async submitForm() {
      if (this.submitting) {
        return;
      }

      // never save a unit as "another" account: block and say why
      if (!requireUserId(authService.getCurrentUser()).ok) {
        this.$toast.add({ severity: 'warn', summary: this.$t('common.error'), detail: this.$t('equipment.form.signInRequired') });
        return;
      }

      const isValid = await this.validateForm();
      if (!isValid) {
        // the summary at the top of the form is the feedback; jump to the first problem
        await this.$nextTick();
        if (this.errorList[0]) this.focusField(this.errorList[0].field);
        return;
      }

      this.submitting = true;

      try {
        const equipmentData = {
          ...this.formData,
          // editing must not silently reset the unit's current status / power / install date
          status: this.isEditMode ? (this.equipment?.status || 'Active') : 'Active',
          isPoweredOn: this.isEditMode ? (this.equipment?.isPoweredOn ?? true) : true,
          installationDate: this.isEditMode && this.equipment?.installationDate ? this.equipment.installationDate : new Date().toISOString()
        };

        this.$emit('save', equipmentData);

      } catch (error) {
        console.error('Error preparing equipment data:', error);
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.error'),
          detail: this.$t('equipment.form.prepareError'),
          life: 5000
        });
      } finally {
        setTimeout(() => {
          this.submitting = false;
        }, 1000);
      }
    },

    cancel() {
      this.$emit('cancel');
    }
  },
  created() {
    this.equipmentService = new EquipmentService();
    this.resetForm();
  }
};
</script>

<template>
  <div class="equipment-form p-fluid">
    <op-inline-alert v-if="errorList.length" severity="warning" :title="$t('equipment.form.fixErrors')" class="form-summary">
      <ul class="form-summary__list">
        <li v-for="e in errorList" :key="e.key"><a :href="`#${e.field}`" @click.prevent="focusField(e.field)">{{ e.message }}</a></li>
      </ul>
    </op-inline-alert>

    <div class="form-grid">
      <!-- Basic Information -->
      <pv-fieldset :legend="$t('equipment.form.sections.basic')">
        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="name">{{ $t('equipment.form.labels.name') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="name"
                  aria-required="true" :aria-invalid="!!errors.name" aria-describedby="err-name" @blur="validateField('name')"
                  v-model="formData.name"
                  :class="{'p-invalid': errors.name}"
                  :placeholder="$t('equipment.form.placeholders.name')"
              />
              <small v-if="errors.name" id="err-name" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.name }}</small>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="type">{{ $t('equipment.form.labels.type') }}<span class="req" aria-hidden="true"> *</span></label>
              <select
                  id="type"
                  aria-required="true" :aria-invalid="!!errors.type" aria-describedby="err-type" @blur="validateField('type')"
                  v-model="formData.type"
                  :class="['custom-select', {'is-invalid': errors.type}]"
                  required
              >
                <option value="">{{ $t('equipment.form.selectType') }}</option>
                <option value="Freezer">{{ $t('equipment.types.freezer') }}</option>
                <option value="ColdRoom">{{ $t('equipment.types.cold_room') }}</option>
                <option value="Refrigerator">{{ $t('equipment.types.refrigerator') }}</option>
              </select>
              <small v-if="errors.type" id="err-type" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.type }}</small>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="model">{{ $t('equipment.form.labels.model') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="model"
                  aria-required="true" :aria-invalid="!!errors.model" aria-describedby="err-model" @blur="validateField('model')"
                  v-model="formData.model"
                  :class="{'p-invalid': errors.model}"
                  :placeholder="$t('equipment.form.placeholders.model')"
              />
              <small v-if="errors.model" id="err-model" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.model }}</small>
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="manufacturer">{{ $t('equipment.form.labels.manufacturer') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="manufacturer"
                  aria-required="true" :aria-invalid="!!errors.manufacturer" aria-describedby="err-manufacturer" @blur="validateField('manufacturer')"
                  v-model="formData.manufacturer"
                  :class="{'p-invalid': errors.manufacturer}"
                  :placeholder="$t('equipment.form.placeholders.manufacturer')"
              />
              <small v-if="errors.manufacturer" id="err-manufacturer" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.manufacturer }}</small>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="serialNumber">{{ $t('equipment.form.labels.serialNumber') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="serialNumber"
                  aria-required="true" :aria-invalid="!!errors.serialNumber" aria-describedby="err-serialNumber" @blur="validateField('serialNumber')"
                  v-model="formData.serialNumber"
                  :class="{'p-invalid': errors.serialNumber}"
                  :placeholder="$t('equipment.form.placeholders.serialNumber')"
              />
              <small v-if="errors.serialNumber" id="err-serialNumber" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.serialNumber }}</small>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="code">{{ $t('equipment.form.labels.code') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="code"
                  aria-required="true" :aria-invalid="!!errors.code" aria-describedby="err-code" @blur="validateField('code')"
                  v-model="formData.code"
                  :class="{'p-invalid': errors.code}"
                  :placeholder="$t('equipment.form.placeholders.code')"
              />
              <small v-if="errors.code" id="err-code" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.code }}</small>
            </div>
          </div>
        </div>
      </pv-fieldset>

      <!-- Temperature Settings -->
      <pv-fieldset :legend="$t('equipment.form.sections.temperature')">
        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="currentTemperature">{{ $t('equipment.form.labels.currentTemperature') }}</label>
              <pv-input-number
                  id="currentTemperature"
                  v-model="formData.currentTemperature"
                  :min-fraction-digits="1"
                  :max-fraction-digits="1"
                  placeholder="22.0"
              />
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="setTemperature">{{ $t('equipment.form.labels.setTemperature') }}</label>
              <pv-input-number
                  id="setTemperature"
                  v-model="formData.setTemperature"
                  :min-fraction-digits="1"
                  :max-fraction-digits="1"
                  placeholder="22.0"
              />
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="optimalMin">{{ $t('equipment.form.labels.optimalMin') }}</label>
              <pv-input-number
                  id="optimalMin"
                  :aria-invalid="!!errors.optimalTemperature" aria-describedby="err-optimalTemperature" @blur="validateField('optimalTemperature')"
                  v-model="formData.optimalTemperatureMin"
                  :min-fraction-digits="1"
                  :max-fraction-digits="1"
                  :class="{'p-invalid': errors.optimalTemperature}"
                  placeholder="18.0"
              />
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="optimalMax">{{ $t('equipment.form.labels.optimalMax') }}</label>
              <pv-input-number
                  id="optimalMax"
                  :aria-invalid="!!errors.optimalTemperature" aria-describedby="err-optimalTemperature" @blur="validateField('optimalTemperature')"
                  v-model="formData.optimalTemperatureMax"
                  :min-fraction-digits="1"
                  :max-fraction-digits="1"
                  :class="{'p-invalid': errors.optimalTemperature}"
                  placeholder="25.0"
              />
              <small v-if="errors.optimalTemperature" id="err-optimalTemperature" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.optimalTemperature }}</small>
            </div>
          </div>
        </div>
      </pv-fieldset>

      <!-- Location Information -->
      <pv-fieldset :legend="$t('equipment.form.sections.location')">
        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="locationName">{{ $t('equipment.form.labels.locationName') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="locationName"
                  aria-required="true" :aria-invalid="!!errors.locationName" aria-describedby="err-locationName" @blur="validateField('locationName')"
                  v-model="formData.locationName"
                  :class="{'p-invalid': errors.locationName}"
                  :placeholder="$t('equipment.form.placeholders.locationName')"
              />
              <small v-if="errors.locationName" id="err-locationName" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.locationName }}</small>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="locationAddress">{{ $t('equipment.form.labels.locationAddress') }}<span class="req" aria-hidden="true"> *</span></label>
              <pv-input-text
                  id="locationAddress"
                  aria-required="true" :aria-invalid="!!errors.locationAddress" aria-describedby="err-locationAddress" @blur="validateField('locationAddress')"
                  v-model="formData.locationAddress"
                  :class="{'p-invalid': errors.locationAddress}"
                  :placeholder="$t('equipment.form.placeholders.locationAddress')"
              />
              <small v-if="errors.locationAddress" id="err-locationAddress" class="p-error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.locationAddress }}</small>
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="locationLatitude">{{ $t('equipment.form.labels.latitude') }}</label>
              <pv-input-number
                  id="locationLatitude"
                  v-model="formData.locationLatitude"
                  :min-fraction-digits="6"
                  :max-fraction-digits="6"
                  placeholder="-12.046374"
              />
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="locationLongitude">{{ $t('equipment.form.labels.longitude') }}</label>
              <pv-input-number
                  id="locationLongitude"
                  v-model="formData.locationLongitude"
                  :min-fraction-digits="6"
                  :max-fraction-digits="6"
                  placeholder="-77.042793"
              />
            </div>
          </div>
        </div>
      </pv-fieldset>

      <!-- Energy Information -->
      <pv-fieldset :legend="$t('equipment.form.sections.energy')">
        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="energyCurrent">{{ $t('equipment.form.labels.energyCurrent') }}</label>
              <pv-input-number
                  id="energyCurrent"
                  v-model="formData.energyConsumptionCurrent"
                  placeholder="0"
              />
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="energyUnit">{{ $t('equipment.form.labels.energyUnit') }}</label>
              <select
                  id="energyUnit"
                  v-model="formData.energyConsumptionUnit"
                  class="custom-select"
              >
                <option value="watts">W</option>
                <option value="kw">kW</option>
                <option value="kwh">kWh</option>
              </select>
            </div>
          </div>

          <div class="form-col">
            <div class="p-field">
              <label for="energyAverage">{{ $t('equipment.form.labels.energyAverage') }}</label>
              <pv-input-number
                  id="energyAverage"
                  v-model="formData.energyConsumptionAverage"
                  placeholder="0"
              />
            </div>
          </div>
        </div>
      </pv-fieldset>

      <!-- Additional Information -->
      <pv-fieldset :legend="$t('equipment.form.sections.additional')">
        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="technicalDetails">{{ $t('equipment.form.labels.technicalDetails') }}</label>
              <pv-textarea
                  id="technicalDetails"
                  v-model="formData.technicalDetails"
                  rows="3"
                  auto-resize
                  :placeholder="$t('equipment.form.placeholders.technicalDetails')"
              />
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-col">
            <div class="p-field">
              <label for="notes">{{ $t('equipment.form.labels.notes') }}</label>
              <pv-textarea
                  id="notes"
                  v-model="formData.notes"
                  rows="3"
                  auto-resize
                  :placeholder="$t('equipment.form.placeholders.notes')"
              />
            </div>
          </div>
        </div>
      </pv-fieldset>
    </div>

    <div class="form-footer">
      <pv-button
          :label="$t('common.cancel')"
          icon="pi pi-times"
          class="p-button-text"
          @click="cancel"
          :disabled="submitting"
      />
      <pv-button
          :label="submitting ? $t('equipment.form.saving') : (isEditMode ? $t('equipment.form.update') : $t('equipment.form.create'))"
          icon="pi pi-check"
                    @click="submitForm"
          :loading="submitting"
          :disabled="submitting"
      />
    </div>
  </div>
</template>

<style scoped>
.equipment-form {
  padding: 1.5rem;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  max-width: 1200px;
  margin: 0 auto;
}

.form-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 0.5rem;
}

.form-col {
  flex: 1;
  min-width: 280px;
}

/* footer stays flat: it is a toolbar, not a clay container */
.form-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 2rem;
  padding: 1rem 1.5rem;
  border: 1px solid var(--op-border-strong);
  background-color: var(--op-surface);
  border-radius: var(--op-radius-md);
}

.p-field {
  margin-bottom: 1.25rem;
}

.p-field label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: var(--op-text-strong);
  font-size: var(--op-text-sm);
}

.p-field small {
  margin-top: 0.25rem;
  display: block;
  color: var(--op-danger-text);
  font-size: var(--op-text-sm);
}

/* native select that matches the PrimeVue inputs (flat, 1px control border) */
.custom-select {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-sm);
  background-color: var(--op-field);
  font-size: var(--op-text-sm);
  color: var(--op-text);
  appearance: none;
  background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2346606F' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e");
  background-position: right 0.75rem center;
  background-repeat: no-repeat;
  background-size: 1.5em 1.5em;
  padding-right: 2.5rem;
  cursor: pointer;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), border-color var(--op-dur-fast) var(--op-ease-out);
}

.custom-select:hover {
  border-color: var(--op-text-muted);
}

.custom-select:focus {
  border-color: var(--op-brand);
}

.custom-select.is-invalid {
  border-color: var(--op-danger);
}

.custom-select option {
  padding: 0.5rem;
  background-color: var(--op-field);
  color: var(--op-text);
}

/* Fieldset: flat panel, the preset handles colours and radius */
:deep(.p-fieldset) {
  margin-bottom: 1.5rem;
}

:deep(.p-fieldset-legend) {
  font-weight: 600;
  color: var(--op-brand);
}

/* inputs fill their column; border/focus colours come from the preset */
:deep(.p-inputtext),
:deep(textarea),
:deep(.p-inputnumber-input),
:deep(.p-inputtextarea) {
  width: 100%;
}

:deep(.p-inputnumber) {
  width: 100%;
}

.req { color: var(--op-danger-text); font-weight: 800; }
.form-summary { margin-bottom: var(--op-space-5); }
.form-summary__list { margin: var(--op-space-1) 0 0; padding-left: 1.1rem; }
.form-summary__list a { color: inherit; text-decoration: underline; text-underline-offset: 2px; font-weight: 700; }
.p-field small.p-error i { font-size: 0.85em; }

:deep(.p-button:disabled) {
  cursor: not-allowed;
}

/* Responsive design */
@media (max-width: 768px) {
  .equipment-form {
    padding: 1rem;
  }

  .form-row {
    flex-direction: column;
  }

  .form-col {
    width: 100%;
    min-width: unset;
  }

  /* action bar stays reachable while a long form scrolls */
  .form-footer {
    position: sticky;
    bottom: 0;
    z-index: 5;
    flex-direction: column-reverse;
    gap: 0.5rem;
    margin: 1.5rem -1rem -1rem;
    border-radius: 0;
    border-width: 1px 0 0;
    padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  }

  :deep(.p-button) {
    width: 100%;
    justify-content: center;
  }
}
</style>

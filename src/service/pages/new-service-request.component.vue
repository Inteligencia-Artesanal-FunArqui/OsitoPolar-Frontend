<script>
import { EquipmentService } from '../../equipment/services/equipment.service';
import { ServiceRequestService } from '../services/service-request.service';
import { createSubmission, problemMessage } from '../../shared/api-contract.js';

export default {
  name: 'new-service-request',
  data() {
    return {
      currentStep: 1,
      formData: {
        equipmentId: '',
        serviceType: '',
        description: '',
        priority: 'medium',
        urgency: 'normal',
        date: null,
        timeSlot: '',
        asap: false,
        serviceAddress: ''
      },
      equipments: [],
      errors: {},
      prefilled: false,
      done: false,
      equipmentService: new EquipmentService(),
      serviceRequestService: new ServiceRequestService(),
      // one Idempotency-Key per submission attempt: a retry after a timeout or a double click never creates two requests
      submission: createSubmission()
    };
  },
  computed: {
    serviceTypeLabel() {
      return this.$t(`badge.serviceType.${{ preventive: 'preventive_maintenance', corrective: 'corrective_maintenance' }[this.formData.serviceType] || this.formData.serviceType}`);
    },
    timeSlots() {
      return [
        { id: 1, time: '08:00 - 10:00', available: true },
        { id: 2, time: '10:00 - 12:00', available: true },
        { id: 3, time: '12:00 - 14:00', available: false },
        { id: 4, time: '14:00 - 16:00', available: true },
        { id: 5, time: '16:00 - 18:00', available: true }
      ];
    }
  },
  methods: {
    typeLabel(type) {
      const key = `equipment.types.${String(type || '').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}`;
      return this.$te(key) ? this.$t(key) : (type || '-');
    },
    // Convert frontend values to C# enum string names
    getServiceTypeString(serviceType) {
      const mapping = {
        'preventive': 'PreventiveMaintenance',
        'corrective': 'CorrectiveMaintenance',
        'installation': 'Installation',
        'diagnostic': 'Diagnostic'
      };
      return mapping[serviceType] || 'Diagnostic';
    },
    getUrgencyString(urgency) {
      const mapping = {
        'normal': 'Normal',
        'urgent': 'Urgent',
        'emergency': 'Emergency'
      };
      return mapping[urgency] || 'Normal';
    },
    getPriorityString(priority) {
      const mapping = {
        'low': 'Low',
        'medium': 'Medium',
        'high': 'High',
        'critical': 'Critical'
      };
      return mapping[priority] || 'Medium';
    },
    // inline validation: sets errors for the current step, returns true when clean
    validateStep() {
      const f = this.formData, t = (k) => this.$t(`service.form.${k}`);
      const e = {};
      if (this.currentStep === 1) {
        if (!f.equipmentId) e.equipmentId = t('equipmentRequired');
        if (!f.serviceType) e.serviceType = t('typeRequired');
        if (!f.description.trim()) e.description = t('descriptionRequired');
      } else if (this.currentStep === 2 && !f.asap) {
        if (!f.date) e.date = t('dateRequired');
        if (!f.timeSlot) e.timeSlot = t('slotRequired');
      }
      this.errors = e;
      if (Object.keys(e).length) {
        this.$nextTick(() => document.querySelector('.op-wizard [aria-invalid="true"]')?.focus());
      }
      return !Object.keys(e).length;
    },
    clearError(key) {
      if (this.errors[key]) { const { [key]: _x, ...rest } = this.errors; this.errors = rest; }
    },
    handleNext() {
      if (!this.validateStep()) return;
      if (this.currentStep < 3) {
        this.currentStep++;
        window.scrollTo(0, 0);
      }
    },
    handleBack() {
      if (this.currentStep > 1) {
        this.currentStep--;
        window.scrollTo(0, 0);
      }
    },
    async handleSubmit() {
      this.$confirm.require({
        message: this.$t('service.form.confirmMessage'),
        header: this.$t('service.form.confirmSubmission'),
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: this.$t('service.form.confirmSend'),
        rejectLabel: this.$t('service.form.keepEditing'),
        accept: async () => {
          try {

            const payload = {
              title: `${this.serviceTypeLabel} - ${this.formData.description.substring(0, 40)}`,
              description: this.formData.description,
              issueDetails: this.formData.description,
              companyId: 1,
              equipmentId: parseInt(this.formData.equipmentId),
              serviceType: this.getServiceTypeString(this.formData.serviceType),
              priority: this.getPriorityString(this.formData.priority),
              urgency: this.getUrgencyString(this.formData.urgency),
              isEmergency: this.formData.asap,
              scheduledDate: this.formData.date ? new Date(this.formData.date).toISOString() : null,
              timeSlot: this.formData.timeSlot || '',
              serviceAddress: this.formData.serviceAddress || ''
            };

            const response = await this.serviceRequestService.createRequest(payload, { idempotencyKey: this.submission.key() });
            this.submission.done();

            this.$toast.add({
              severity: 'success',
              summary: this.$t('service.form.success'),
              life: 4000
            });
            this.done = true;
            window.scrollTo(0, 0);
          } catch (error) {
            console.error('Error submitting:', error);

            if (error.response) {
                            
              if (error.response.data?.errors) {
                console.error('🔍 Validation Errors:', JSON.stringify(error.response.data.errors, null, 2));

                // Display specific validation errors to user
                const errors = error.response.data.errors;
                let errorMessage = this.$t('service.form.validationErrors');

                Object.keys(errors).forEach(field => {
                  errors[field].forEach(message => {
                    errorMessage += `\n• ${message}`;
                  });
                });

                this.$toast.add({
                  severity: 'error',
                  summary: this.$t('service.form.validationTitle'),
                  detail: errorMessage,
                  life: 5000
                });
              } else {
                this.$toast.add({
                  severity: 'error',
                  summary: this.$t('common.submissionFailed'),
                  detail: problemMessage(error, this.$t) || this.$t('service.form.errorMessage'),
                  life: 3000
                });
              }

                          } else {
              // Network or other error
              this.$toast.add({
                severity: 'error',
                summary: this.$t('common.networkError'),
                detail: this.$t('common.networkErrorDetail'),
                life: 3000
              });
            }
          }
        },
        reject: () => {
          this.$toast.add({
            severity: 'info',
            summary: this.$t('service.form.cancelled'),
            detail: this.$t('service.form.cancelledMessage'),
            life: 2000
          });
        }
      });
    }
  },
  created() {
    this.equipmentService.getAllEquipments()
        .then(equipments => {
          this.equipments = equipments;
          // alerts link here with ?equipmentId=; only accept ids we actually own
          const wanted = String(this.$route?.query?.equipmentId ?? '');
          if (wanted && equipments.some(e => String(e.id) === wanted)) {
            this.formData.equipmentId = wanted;
            this.prefilled = true;
          }
        })
        .catch(error => {
          console.error('Error loading equipment:', error);
          this.$toast.add({
            severity: 'error',
            summary: this.$t('service.error'),
            detail: this.$t('service.form.errorMessage'),
            life: 3000
          });
        });
  }
}
</script>



<template>
  <div class="op-wizard">
    <op-page-header
        :title="$t('service.newServiceRequest')"
        :subtitle="$t('service.form.subtitle')"
        back-to="/service-requests"
        :back-label="$t('service.backToRequests')" />
    <div v-if="done" class="card done-card" role="status">
      <op-osito-mascot state="celebrate" :size="140" />
      <h2>{{ $t('service.form.doneTitle') }}</h2>
      <p>{{ $t('service.form.doneText') }}</p>
      <div class="actions done-actions">
        <button class="btn-outline" @click="$router.go(0)">{{ $t('service.form.another') }}</button>
        <button class="btn" @click="$router.push('/service-requests')">{{ $t('service.form.viewRequests') }}</button>
      </div>
    </div>
    <div v-if="!done" class="step-indicator mb-8">
      <div
          v-for="(step, index) in [$t('service.steps.equipment'), $t('service.steps.scheduling'), $t('service.steps.confirmation')]"
          :key="index"
          class="step"
          :class="{
            active: currentStep === index + 1,
            completed: currentStep > index + 1,
          }"
      >
        <div class="circle">{{ index + 1 }}</div>
        <div class="label">{{ step }}</div>
      </div>
    </div>

    <!-- STEP 1: equipment and service details -->
    <div v-if="!done && currentStep === 1" class="card" novalidate>
      <div v-if="Object.keys(errors).length" class="op-field__error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ $t('service.form.errorSummary') }}
      </div>
      <div class="op-field">
        <label for="sr-equipment">{{ $t('service.form.selectEquipment') }}</label>
        <select id="sr-equipment" v-model="formData.equipmentId" class="input" :class="{ 'is-invalid': errors.equipmentId }"
            :aria-invalid="!!errors.equipmentId" aria-describedby="sr-equipment-err" @change="clearError('equipmentId'); prefilled = false">
          <option disabled value="">{{ $t('service.form.selectEquipmentPlaceholder') }}</option>
          <option v-for="e in equipments" :key="e.id" :value="String(e.id)">
            {{ e.name }} - {{ e.location?.name || $t('service.notSpecified') }}
          </option>
        </select>
        <small v-if="prefilled" class="sr-hint"><i class="pi pi-info-circle" aria-hidden="true"></i> {{ $t('service.prefillNotice') }}</small>
        <small v-if="errors.equipmentId" id="sr-equipment-err" class="op-field__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.equipmentId }}</small>
      </div>

      <!-- Equipment Info Box (solo si hay equipo seleccionado) -->
      <div v-if="formData.equipmentId" class="info-box">
        <div
            v-for="e in equipments.filter(e => String(e.id) === String(formData.equipmentId))"
            :key="e.id"
            class="info-grid"
        >
          <div><strong>{{ $t('equipment.name') }}:</strong> {{ e.name }}</div>
          <div><strong>{{ $t('service.location') }}:</strong> {{ e.location?.name || $t('service.notSpecified') }}</div>
          <div><strong>{{ $t('equipment.type') }}:</strong> {{ typeLabel(e.type) }}</div>
          <div><strong>{{ $t('equipment.statusLabel') }}:</strong> <op-status-badge kind="temperature" :value="e.getTemperatureStatus()" /></div>
        </div>
      </div>

      <div class="op-field">
        <label for="sr-type">{{ $t('service.form.serviceType') }}</label>
        <select id="sr-type" v-model="formData.serviceType" class="input" :class="{ 'is-invalid': errors.serviceType }"
            :aria-invalid="!!errors.serviceType" aria-describedby="sr-type-err" @change="clearError('serviceType')">
          <option disabled value="">{{ $t('service.form.selectServiceType') }}</option>
          <option value="preventive">{{ $t('service.form.preventive') }}</option>
          <option value="corrective">{{ $t('service.form.corrective') }}</option>
          <option value="installation">{{ $t('service.form.installation') }}</option>
          <option value="diagnostic">{{ $t('service.form.diagnostic') }}</option>
        </select>
        <small v-if="errors.serviceType" id="sr-type-err" class="op-field__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.serviceType }}</small>
      </div>

      <!-- Description -->
      <div class="op-field">
        <label for="sr-desc">{{ $t('service.form.description') }}</label>
        <textarea id="sr-desc" v-model="formData.description" class="input" rows="3" :class="{ 'is-invalid': errors.description }"
            :aria-invalid="!!errors.description" aria-describedby="sr-desc-err" @input="clearError('description')"></textarea>
        <small v-if="errors.description" id="sr-desc-err" class="op-field__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.description }}</small>
      </div>

      <!-- Priority (EPriority) -->
      <fieldset class="op-field">
        <legend>{{ $t('service.form.priority') }}</legend>
        <div class="radio-group">
          <label><input type="radio" value="low" v-model="formData.priority" /> {{ $t('service.form.low') }}</label>
          <label><input type="radio" value="medium" v-model="formData.priority" /> {{ $t('service.form.medium') }}</label>
          <label><input type="radio" value="high" v-model="formData.priority" /> {{ $t('service.form.high') }}</label>
          <label><input type="radio" value="critical" v-model="formData.priority" /> {{ $t('service.form.critical') }}</label>
        </div>
      </fieldset>

      <!-- Urgency (EUrgency) -->
      <fieldset class="op-field">
        <legend>{{ $t('service.form.urgency') }}</legend>
        <div class="radio-group">
          <label><input type="radio" value="normal" v-model="formData.urgency" /> {{ $t('service.form.normal') }}</label>
          <label><input type="radio" value="urgent" v-model="formData.urgency" /> {{ $t('service.form.urgent') }}</label>
          <label><input type="radio" value="emergency" v-model="formData.urgency" /> {{ $t('service.form.emergency') }}</label>
        </div>
      </fieldset>

      <div class="flex justify-end">
        <button class="btn" @click="handleNext">
          {{ $t('service.form.continue') }}
        </button>
      </div>
    </div>

    <div v-if="!done && currentStep === 2" class="card">
      <div>
        <label>{{ $t('service.form.asapQuestion') }}</label>
        <label class="checkbox">
          <input type="checkbox" v-model="formData.asap" />
          {{ $t('service.form.asapYes') }}
        </label>
      </div>

      <div v-if="!formData.asap">
        <div class="op-field">
        <label for="sr-date">{{ $t('service.form.desiredDate') }}</label>
        <input id="sr-date" type="date" v-model="formData.date" class="input" :class="{ 'is-invalid': errors.date }"
            :aria-invalid="!!errors.date" aria-describedby="sr-date-err" @change="clearError('date')" />
        <small v-if="errors.date" id="sr-date-err" class="op-field__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.date }}</small>
        </div>

        <div class="op-field">
        <label for="sr-slot">{{ $t('service.form.availableTimeSlot') }}</label>
        <select id="sr-slot" v-model="formData.timeSlot" class="input" :class="{ 'is-invalid': errors.timeSlot }"
            :aria-invalid="!!errors.timeSlot" aria-describedby="sr-slot-err" @change="clearError('timeSlot')">
          <option disabled value="">{{ $t('service.form.selectTimeSlot') }}</option>
          <option v-for="slot in timeSlots.filter(s => s.available)" :key="slot.id" :value="slot.time">
            {{ slot.time }}
          </option>
        </select>
        <small v-if="errors.timeSlot" id="sr-slot-err" class="op-field__error"><i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.timeSlot }}</small>
        </div>
      </div>

      <div class="actions">
        <button class="btn-outline" @click="handleBack">{{ $t('service.form.back') }}</button>
        <button
            class="btn"
            @click="handleNext"
        >
          {{ $t('service.form.continue') }}
        </button>
      </div>
    </div>

    <!-- STEP 3: confirmation -->
    <div v-if="!done && currentStep === 3" class="card">
      <label for="sr-address">{{ $t('service.form.serviceAddress') }}</label>
      <textarea
          id="sr-address"
          v-model="formData.serviceAddress"
          class="input"
          rows="3"
          :placeholder="$t('service.form.serviceAddressPlaceholder')"
      ></textarea>

      <div class="info-box">
        <h2 class="text-primary font-semibold mb-2">{{ $t('service.form.requestSummary') }}</h2>
        <ul class="space-y-1 text-gray-700 text-sm">
          <li><strong>{{ $t('service.equipment') }}:</strong> {{ equipments.find(e => String(e.id) === String(formData.equipmentId))?.name || '-' }}</li>
          <li><strong>{{ $t('service.serviceType') }}:</strong> {{ serviceTypeLabel }}</li>
          <li><strong>{{ $t('service.urgency') }}:</strong> {{ $t(`badge.urgency.${formData.urgency}`) }}</li>
          <li><strong>{{ $t('service.description') }}:</strong> {{ formData.description }}</li>
          <li><strong>{{ $t('service.form.immediateAttention') }}</strong> {{ formData.asap ? $t('service.yes') : $t('service.no') }}</li>
          <li v-if="!formData.asap"><strong>{{ $t('service.form.scheduledFor') }}</strong> {{ formData.date }}<br /><strong>{{ $t('service.timeSlot') }}:</strong> {{ formData.timeSlot }}</li>
          <li v-if="formData.serviceAddress"><strong>{{ $t('service.address') }}:</strong> {{ formData.serviceAddress }}</li>
        </ul>
      </div>

      <div class="actions">
        <button class="btn-outline" @click="handleBack">{{ $t('service.form.back') }}</button>
        <button class="btn" @click="handleSubmit">{{ $t('service.form.sendRequest') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.op-wizard fieldset { border: 0; padding: 0; min-width: 0; }
.op-wizard legend { padding: 0; }
.sr-hint { color: var(--op-text-muted); font-size: var(--op-text-sm); display: flex; gap: var(--op-space-1); align-items: center; }
.done-card { align-items: center; text-align: center; animation: done-in var(--op-dur-slow) var(--op-ease-out); }
.done-card p { color: var(--op-text-muted); max-width: 44ch; }
.done-actions { justify-content: center; flex-wrap: wrap; }
@keyframes done-in { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) { .done-card { animation: none; } }
</style>

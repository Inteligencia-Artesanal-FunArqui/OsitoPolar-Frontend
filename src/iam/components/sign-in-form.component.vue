<script>
/**
 * @component SignInForm
 * @description Form component for user sign in
 */
export default {
  name: 'SignInForm',

  props: {
    loading: {
      type: Boolean,
      default: false
    },
    // inline login failure message (empty = none)
    error: {
      type: String,
      default: ''
    },
    // the account was just created on the sign-up return page
    registered: { type: Boolean, default: false },
    initialUsername: { type: String, default: '' },
    // caret on the username when we come back from the 2FA step
    autofocus: {
      type: Boolean,
      default: false
    }
  },
  emits: ['submit', 'password-focus'],

  data() {
    return {
      isDemo: import.meta.env.VITE_DEMO_MODE === 'true',
      credentials: {
        username: this.initialUsername,
        password: ''
      },
      submitted: false
    };
  },

  watch: {
    loading(newVal) {
      if (!newVal) {
        this.submitted = false;
      }
    }
  },

  mounted() {
    // a freshly registered user only needs the password: caret there
    if (this.autofocus) this.$nextTick(() => document.getElementById('username')?.focus());
    else if (this.registered && this.initialUsername) this.$nextTick(() => document.querySelector('#password input, input#password')?.focus());
  },

  methods: {
    handleSubmit() {
      if (this.submitted || this.loading) {
        return;
      }
      
      if (!this.credentials.username?.trim() || !this.credentials.password?.trim()) {
        return;
      }
      
      this.submitted = true;
      this.$emit('submit', { 
        username: this.credentials.username.trim(), 
        password: this.credentials.password 
      });
    },

    // demo mode only: one click fills the only account the mock accepts
    fillDemoCredentials() {
      this.credentials.username = 'pedro@demo.local';
      this.credentials.password = 'Demo123!';
    }
  }
};
</script>

<template>
  <form @submit.prevent="handleSubmit" class="sign-in-form">
    <div class="form-header">
      <h1>{{ $t('auth.signInTitle') }}</h1>
      <p class="form-subtitle">{{ $t('auth.signInSubtitle') }}</p>
    </div>

    <op-inline-alert v-if="isDemo" class="demo-hint" severity="info" :message="$t('auth.demoHint')">
      <template #action>
        <pv-button type="button" :label="$t('auth.useDemo')" size="small" severity="secondary" @click="fillDemoCredentials" />
      </template>
    </op-inline-alert>

    <op-inline-alert v-if="registered && !error" class="login-error" severity="success" :title="$t('signUp.signInBanner.title')" :message="$t('signUp.signInBanner.message')" />

    <op-inline-alert v-if="error" class="login-error" severity="danger" :title="$t('auth.loginFailed')" :message="error" />

    <div class="field">
      <label for="username" class="field-label">{{ $t('auth.username') }}</label>
      <pv-input-text
          id="username"
          v-model="credentials.username"
          :placeholder="$t('auth.usernamePlaceholder')"
          autocomplete="username"
          :invalid="!!error"
          class="w-full input-field" />
    </div>

    <div class="field" @focusin="$emit('password-focus', true)" @focusout="$emit('password-focus', false)">
      <label for="password" class="field-label">{{ $t('auth.password') }}</label>
      <pv-password
          input-id="password"
          v-model="credentials.password"
          :placeholder="$t('auth.passwordPlaceholder')"
          class="w-full input-field"
          input-class="w-full"
          autocomplete="current-password"
          fluid
          :feedback="false"
          :invalid="!!error"
          toggleMask />
    </div>

    <pv-button
        type="submit"
        :label="$t('auth.signInButton')"
        icon="pi pi-sign-in"
        :loading="loading"
        :disabled="loading || submitted"
        class="w-full sign-in-button" />

    <p class="create-account">
      {{ $t('signUp.noAccount') }}
      <router-link :to="{ name: 'sign-up' }" class="create-account__link">{{ $t('signUp.createLink') }}</router-link>
    </p>
  </form>
</template>

<style scoped>
.sign-in-form {
  padding: 1rem;
}

.form-header {
  text-align: center;
  margin-bottom: 2rem;
}

.logo-container {
  margin-bottom: 1rem;
}

.form-header h2 {
  color: var(--op-brand-strong);
  font-size: 1.75rem;
  margin: 0;
}

.field {
  margin-bottom: 1.5rem;
}

.field-label {
  display: block;
  margin-bottom: 0.5rem;
  color: var(--op-text);
  font-weight: 500;
  font-size: 0.875rem;
}

.w-full {
  width: 100%;
}

:deep(.p-inputtext),
:deep(.p-password-input) {
  padding: 0.75rem 1rem;
  font-size: 1rem;
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-md);
  transition: border-color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}

:deep(.p-inputtext:hover),
:deep(.p-password-input:hover) {
  border-color: var(--op-border-strong);
}

:deep(.p-inputtext:focus),
:deep(.p-password-input:focus) {
  border-color: var(--op-brand);
  box-shadow: var(--op-focus-halo);
}

.sign-in-button {
  min-height: 48px;
  font-size: 1rem;
  margin-bottom: 1rem;
}

.create-account { margin-top: var(--op-space-4); text-align: center; color: var(--op-text-muted); }
.create-account__link {
  display: inline-block; padding: var(--op-space-2) var(--op-space-1); margin: calc(var(--op-space-2) * -1) 0;
  color: var(--op-brand-strong); font-weight: 800; text-underline-offset: 3px;
}
.create-account__link:hover { color: var(--op-brand-hover); }
.create-account__link:focus-visible { outline: 2px solid var(--op-focus-ring); outline-offset: 2px; border-radius: var(--op-radius-sm); }

:deep(.p-password) {
  width: 100%;
}

:deep(.p-password-toggle-icon) {
  color: var(--op-text-muted);
}

.form-subtitle { margin-top: var(--op-space-1); color: var(--op-text-muted); }
.demo-hint, .login-error { margin-bottom: var(--op-space-4); }
.demo-hint__body { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--op-space-3); }
</style>

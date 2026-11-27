<script>
import { problemMessage } from '../../shared/api-contract.js';
/**
 * @component SignInPage
 * @description Page component for user authentication with store integration
 */
import SignInForm from '../components/sign-in-form.component.vue';
import AdminKeyForm from '../components/admin-key-form.component.vue';
import SignUpForm from '../components/sign-up-form.component.vue';
import authService from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import { resolvePostLoginTarget } from '../../shared/safe-redirect.js';

export default {
  name: 'SignInPage',

  components: {
    SignInForm,
    AdminKeyForm,
    SignUpForm
  },

  setup() {
    const authStore = useAuthStore();
    return { authStore };
  },

  data() {
    return {
      currentView: 'sign-in', // 'sign-in', 'admin-key', 'sign-up'
      loading: false,
      // Osito: wave on load, peek while the password is focused, alarm briefly on a failed login
      baseState: 'wave',
      passwordFocused: false,
      alarmOn: false,
      loginError: '',
      timers: []
    };
  },

  computed: {
    ositoState() {
      if (this.alarmOn) return 'alarm';
      if (this.passwordFocused && this.currentView === 'sign-in') return 'peek';
      return this.baseState;
    }
  },

  mounted() {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (calm) this.baseState = 'idle';
    else this.timers.push(setTimeout(() => { this.baseState = 'idle'; }, 2800));
  },

  beforeUnmount() {
    this.timers.forEach(clearTimeout);
  },

  methods: {
    // one shake per failed login, no remount (re-keying wiped the typed credentials)
    shake() {
      const el = this.$refs.card?.$el;
      if (!el?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      el.animate([
        { transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }
      ], { duration: 360, easing: 'ease-in-out' });
    },
    async handleSignIn(credentials) {
      if (this.loading) return;

      this.loading = true;
      this.loginError = '';

      try {
        const response = await authService.signIn(
            credentials.username,
            credentials.password
        );

        // Update the auth store immediately
        this.authStore.setAuth(response);

        this.$toast.add({
          severity: 'success',
          summary: this.$t('auth.welcome'),
          detail: this.$t('auth.welcomeDetail', { name: response.username }),
          life: 3000
        });

        // Delay navigation to show toast
        setTimeout(() => {
          this.$router.push(response.userType === 'Technician' ? { name: 'technician-today' } : resolvePostLoginTarget(this.$route.query.redirect));
        }, 1000);
      } catch (error) {
        // inline message next to the form (a toast would vanish before the user finds the field)
        this.loginError = error.response?.status === 401 ? this.$t('signIn.failedInline') : (error.response ? problemMessage(error, this.$t) : this.$t('signIn.failedInline'));
        this.shake();
        this.alarmOn = true;
        this.timers.push(setTimeout(() => { this.alarmOn = false; }, 1800));
      } finally {
        this.loading = false;
      }
    },

    handleAdminMode() {
      this.currentView = 'admin-key';
    },

    validateAdminKey(key) {
      const ADMIN_KEY = import.meta.env.VITE_ADMIN_KEY;

      if (key === ADMIN_KEY) {
        this.currentView = 'sign-up';
        this.$toast.add({
          severity: 'success',
          summary: this.$t('auth.accessGranted'),
          detail: this.$t('auth.accessGrantedDetail'),
          life: 3000
        });
      } else {
        this.$toast.add({
          severity: 'error',
          summary: this.$t('auth.accessDenied'),
          detail: this.$t('auth.invalidAdminKey'),
          life: 3000
        });
      }
    },

    async handleSignUp(userData) {
      if (this.loading) return;

      if (!userData?.username?.trim() || !userData?.password?.trim()) {
        this.$toast.add({
          severity: 'error',
          summary: this.$t('common.validationError'),
          detail: this.$t('auth.fillAll'),
          life: 3000
        });
        return;
      }

      this.loading = true;

      try {
        const origin = window.location.origin;
        const outcome = await authService.signUp({
          ...userData,
          successUrl: `${origin}/sign-in?registration=success`,
          cancelUrl: `${origin}/sign-in?registration=cancelled`
        });

        // paid registration: Stripe collects the payment, the account is completed on return
        if (outcome.kind === 'checkout') {
          window.location.href = outcome.url;
          return;
        }

        // Show success toast
        this.$toast.add({
          severity: 'success',
          summary: this.$t('auth.userCreated'),
          detail: this.$t('auth.userCreatedDetail', { name: userData.username }),
          life: 4000
        });

        // Delay navigation to show toast, then redirect to home
        setTimeout(() => {
          this.$router.push('/home');
        }, 2000);

      } catch (error) {
        const errorMessage = error.response ? problemMessage(error, this.$t) : this.$t('auth.createFailedDetail');

        this.$toast.add({
          severity: 'error',
          summary: this.$t('auth.createFailed'),
          detail: errorMessage,
          life: 5000
        });
      } finally {
        this.loading = false;
      }
    },

    handleError(message) {
      this.$toast.add({
        severity: 'error',
        summary: this.$t('common.error'),
        detail: message,
        life: 3000
      });
    },

    handleBack() {
      this.currentView = 'sign-in';
    }
  }
};
</script>

<template>
  <div class="sign-in-page">
    <div class="sign-in-container">
      <op-osito-mascot class="sign-in-osito" :state="ositoState" :size="132" :label="$t('signIn.ositoLabel')" />
      <pv-card ref="card" class="sign-in-card">
        <template #content>
          <transition name="fade" mode="out-in">
            <sign-in-form
                v-if="currentView === 'sign-in'"
                :loading="loading"
                :error="loginError"
                @submit="handleSignIn"
                @password-focus="passwordFocused = $event"
                @admin-mode="handleAdminMode" />

            <admin-key-form
                v-else-if="currentView === 'admin-key'"
                :loading="loading"
                @submit="validateAdminKey"
                @back="handleBack" />

            <sign-up-form
                v-else-if="currentView === 'sign-up'"
                :loading="loading"
                @submit="handleSignUp"
                @error="handleError"
                @back="handleBack" />
          </transition>
        </template>
      </pv-card>
    </div>
  </div>
</template>

<style scoped>
.sign-in-page {
  min-height: calc(100vh - 200px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--op-space-4) 0 var(--op-space-8);
}

.sign-in-container {
  width: 100%;
  max-width: 460px;
  padding: 1rem;
  display: grid;
  justify-items: center;
}

/* Osito sits on the card edge, a bit overlapping so he feels part of it */
.sign-in-osito { position: relative; z-index: 1; margin-bottom: -28px; }

.sign-in-card {
  width: 100%;
  box-shadow: var(--op-clay-3);
  border-radius: var(--op-radius-xl);
  animation: card-in var(--op-dur-base) var(--op-ease-out) both;
}
/* shake runs via WAAPI in shake() so the form keeps what the user typed */

@keyframes card-in { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .sign-in-card { animation: none; }
}

.fade-enter-active { transition: opacity var(--op-dur-base) var(--op-ease-out); }
.fade-leave-active { transition: opacity var(--op-dur-fast) var(--op-ease-in); }

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>

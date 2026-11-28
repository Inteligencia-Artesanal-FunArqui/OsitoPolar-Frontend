<script>
import { problemMessage } from '../../shared/api-contract.js';
/**
 * @component SignInPage
 * @description Page component for user authentication with store integration
 */
import SignInForm from '../components/sign-in-form.component.vue';
import TwoFactorStep from '../components/two-factor-step.component.vue';
import { initialFlow, reduceFlow, failureFromError } from '../services/two-factor.flow.js';
import authService from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import { resolvePostLoginTarget } from '../../shared/safe-redirect.js';

export default {
  name: 'SignInPage',

  components: {
    SignInForm,
    TwoFactorStep
  },

  setup() {
    const authStore = useAuthStore();
    return { authStore };
  },

  data() {
    return {
      loading: false,
      // Osito: wave on load, peek while the password is focused, alarm briefly on a failed login
      baseState: 'wave',
      passwordFocused: false,
      alarmOn: false,
      loginError: '',
      // 2FA: credentials -> verify | setup -> done (pure reducer in two-factor.flow.js)
      flow: initialFlow(),
      codeFocused: false,
      refocusUsername: false,
      isDemo: import.meta.env.VITE_DEMO_MODE === 'true',
      // arriving from the sign-up return page: say so and start with the new username filled in
      justRegistered: this.$route.query.registered === '1',
      registeredUsername: this.$route.query.registered === '1' && typeof this.$route.query.username === 'string' ? this.$route.query.username.slice(0, 120) : '',
      timers: []
    };
  },

  computed: {
    ositoState() {
      if (this.alarmOn) return 'alarm';
      // peek while a secret is on screen: the password, the pairing key, or a code being typed
      if ((this.passwordFocused || this.flow.step === 'setup' || (this.flow.step === 'verify' && this.codeFocused))) return 'peek';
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
    // shared tail of every successful path (plain sign-in, code step, first-time setup)
    finishSession(response) {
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
    },

    async handleSignIn(credentials) {
      if (this.loading) return;

      this.loading = true;
      this.loginError = '';
      this.refocusUsername = false;

      try {
        const outcome = await authService.signInStep(credentials.username, credentials.password);
        if (outcome.kind === 'session') {
          this.finishSession(outcome.session);
        } else if (outcome.kind === 'verify' || outcome.kind === 'setup') {
          this.flow = reduceFlow(this.flow, { type: 'signin', outcome });
        } else {
          this.loginError = this.$t('signIn.failedInline');
        }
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

    async handleCode(code) {
      if (this.loading) return;
      this.loading = true;
      this.flow = reduceFlow(this.flow, { type: 'attempt' }); // same wrong code twice must still clear + refocus the field
      try {
        const response = await authService.verifyTwoFactor({ username: this.flow.username, code, challengeToken: this.flow.challengeToken });
        this.flow = reduceFlow(this.flow, { type: 'ok' });
        this.finishSession(response);
      } catch (error) {
        const failure = failureFromError(error);
        this.flow = reduceFlow(this.flow, { type: 'fail', failure, now: Date.now() });
        if (failure.kind === 'expired') {
          // the challenge lives 5 minutes: back to step 1 with the reason, caret on the username
          this.loginError = this.$t('twoFactor.errors.expired');
          this.refocusUsername = true;
        } else if (failure.kind === 'invalid') {
          this.shake();
          this.alarmOn = true;
          this.timers.push(setTimeout(() => { this.alarmOn = false; }, 1800));
        }
      } finally {
        this.loading = false;
      }
    },

    backToCredentials() {
      this.flow = reduceFlow(this.flow, { type: 'back' });
      this.codeFocused = false;
      this.loginError = '';
      this.refocusUsername = true;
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
            <two-factor-step
                v-if="flow.step !== 'credentials'"
                :key="flow.step === 'setup' ? 'setup' : 'verify'"
                :mode="flow.step === 'setup' ? 'setup' : 'verify'"
                :username="flow.username"
                :setup="flow.setup"
                :busy="loading"
                :error="flow.error"
                :locked-until="flow.lockedUntil"
                :demo="isDemo"
                @submit="handleCode"
                @back="backToCredentials"
                @code-focus="codeFocused = $event" />

            <sign-in-form
                v-else
                :loading="loading"
                :autofocus="refocusUsername"
                :error="loginError"
                :registered="justRegistered"
                :initial-username="registeredUsername"
                @submit="handleSignIn"
                @password-focus="passwordFocused = $event" />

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
@media (prefers-reduced-motion: reduce) { .fade-enter-active, .fade-leave-active { transition: none; } }

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>

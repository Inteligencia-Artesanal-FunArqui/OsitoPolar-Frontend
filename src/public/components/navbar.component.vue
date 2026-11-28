<script>
/**
 * @component navbar
 * @description Main navigation: desktop bar + slide-in drawer on small screens.
 * Exposes every real route (public, owner pages and the "Operations" group for
 * company requests / work orders / technicians) with active-route highlighting.
 */
import LanguageSwitcher from "./language-switcher.component.vue";
import authService from "../../iam/services/auth.service.js";
import { NotificationService } from "../../notifications/services/notification.service.js";
import { unread, refreshUnread } from "../../notifications/unread.js";

export default {
  name: "navbar",
  components: {
    LanguageSwitcher
  },
  data() {
    return {
      // `match` = path prefixes that should light the item up (some routes are singular/plural mismatched)
      primaryItems: [
        { label: 'nav.home', to: '/home', icon: 'pi pi-home', match: ['/home'], auth: false },
        { label: 'nav.dashboard', to: '/dashboard', icon: 'pi pi-chart-line', match: ['/dashboard'], auth: true },
        { label: 'nav.equipment', to: '/equipment', icon: 'pi pi-box', match: ['/equipment'], auth: true },
        { label: 'nav.serviceRequests', to: '/service-requests', icon: 'pi pi-wrench', match: ['/service-requests', '/service-request/'], auth: true },
        { label: 'nav.rental', to: '/rental', icon: 'pi pi-shopping-cart', match: ['/rental'], auth: true },
        { label: 'nav.plans', to: '/plans', icon: 'pi pi-credit-card', match: ['/plans'], auth: true }
      ],
      operationsItems: [
        { label: 'nav.companyRequests', to: '/company/service-requests', icon: 'pi pi-inbox', match: ['/company/service-requests'] },
        { label: 'nav.workOrders', to: '/work-orders', icon: 'pi pi-clipboard', match: ['/work-orders'] },
        { label: 'nav.technicians', to: '/technicians', icon: 'pi pi-users', match: ['/technicians'] }
      ],
      publicTail: [
        { label: 'nav.about', to: '/about', icon: 'pi pi-info-circle', match: ['/about'], auth: false },
        { label: 'nav.contact', to: '/contact', icon: 'pi pi-envelope', match: ['/contact'], auth: false }
      ],
      mobileMenuOpen: false,
      isAuthenticated: false,
      currentUser: null,
      wiggle: false,
      notificationService: null
    }
  },
  computed: {
    unreadCount() { return unread.count; },
    visiblePrimary() {
      return this.primaryItems.filter(item => !item.auth || this.isAuthenticated);
    },
    operationsActive() {
      return this.operationsItems.some(item => this.isActive(item));
    },
    operationsMenuModel() {
      return this.operationsItems.map(item => ({
        label: this.$t(item.label),
        icon: item.icon,
        class: this.isActive(item) ? 'is-active' : '',
        command: () => this.$router.push(item.to)
      }));
    },
    userMenuItems() {
      return [
        { label: this.$t('nav.profile'), icon: 'pi pi-user', command: () => this.$router.push('/profile') },
        { separator: true },
        { label: this.$t('nav.signOut'), icon: 'pi pi-sign-out', command: () => this.handleSignOut() }
      ];
    }
  },
  watch: {
    // bell wiggles once when the count goes up (CSS drops the animation under reduced motion)
    unreadCount(now, before) {
      if (now > before && before !== undefined) {
        this.wiggle = false;
        this.$nextTick(() => { this.wiggle = true; });
      }
    },
    // close the drawer whenever navigation happens (links, back button, programmatic pushes)
    '$route.fullPath'() {
      this.mobileMenuOpen = false;
      this.checkAuth();
    },
    mobileMenuOpen(open) {
      document.body.classList.toggle('mobile-menu-open', open);
      if (open) {
        this.$nextTick(() => this.focusables()[0]?.focus());
      } else {
        // hand focus back to the button that opened the sheet
        this.$refs.hamburger?.$el?.focus();
      }
    }
  },
  mounted() {
    this.checkAuth();
    window.addEventListener('auth-changed', this.checkAuth);
    window.addEventListener('keydown', this.onKeydown);
  },
  beforeUnmount() {
    window.removeEventListener('auth-changed', this.checkAuth);
    window.removeEventListener('keydown', this.onKeydown);
    document.body.classList.remove('mobile-menu-open');
  },
  methods: {
    checkAuth() {
      this.isAuthenticated = authService.isAuthenticated();
      this.currentUser = authService.getCurrentUser();
      if (this.isAuthenticated) {
        this.notificationService ??= new NotificationService();
        refreshUnread(this.notificationService, this.currentUser?.id);
      }
    },

    isActive(item) {
      const path = this.$route.path;
      return item.match.some(prefix => path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));
    },

    focusables() {
      const sheet = this.$refs.sheet;
      return sheet ? [...sheet.querySelectorAll('a[href], button:not([disabled])')] : [];
    },

    onKeydown(event) {
      if (!this.mobileMenuOpen) return;
      if (event.key === 'Escape') { this.mobileMenuOpen = false; return; }
      // keep Tab inside the sheet while it is open
      if (event.key === 'Tab') {
        const items = this.focusables();
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        else if (!this.$refs.sheet.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      }
    },

    toggleMobileMenu() {
      this.mobileMenuOpen = !this.mobileMenuOpen;
    },

    closeMobileMenu() {
      this.mobileMenuOpen = false;
    },

    goNotifications() {
      this.$router.push({ name: 'notifications' });
    },

    goToSignIn() {
      this.$router.push({ name: 'sign-in' });
    },

    goToSignUp() {
      this.mobileMenuOpen = false;
      this.$router.push({ name: 'sign-up' });
    },

    handleSignOut() {
      this.mobileMenuOpen = false;
      this.$confirm.require({
        header: this.$t('nav2.confirmHeader'),
        message: this.$t('nav2.confirmMessage'),
        icon: 'pi pi-sign-out',
        acceptLabel: this.$t('profile.signOutAction'),
        rejectLabel: this.$t('profile.staySignedIn'),
        acceptProps: { severity: 'danger' },
        accept: () => {
          const name = this.currentUser?.username;
          authService.signOut();
          this.checkAuth();
          this.$router.push({ name: 'signed-out', state: { name } });
        }
      });
    },

    toggleUserMenu(event) {
      this.$refs.userMenu.toggle(event);
    },

    toggleOperationsMenu(event) {
      this.$refs.operationsMenu.toggle(event);
    }
  }
}
</script>

<template>
  <header class="navbar-container">
    <a href="#main-content" class="skip-link">{{ $t('nav.skipToContent') }}</a>
    <div class="navbar">
      <router-link to="/home" class="navbar-brand" :aria-label="'OsitoPolar - ' + $t('nav.home')">
        <svg class="logo-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="38" height="38" aria-hidden="true" focusable="false">
          <circle cx="9" cy="10" r="6" fill="#F6FAFD" stroke="#1F5F8B" stroke-width="2" /><circle cx="9" cy="10" r="2.6" fill="#A3C8DF" />
          <circle cx="31" cy="10" r="6" fill="#F6FAFD" stroke="#1F5F8B" stroke-width="2" /><circle cx="31" cy="10" r="2.6" fill="#A3C8DF" />
          <ellipse cx="20" cy="22" rx="16" ry="14.5" fill="#F6FAFD" stroke="#1F5F8B" stroke-width="2" />
          <ellipse cx="20" cy="27" rx="7" ry="5" fill="#fff" stroke="#1F5F8B" stroke-width="1.6" />
          <ellipse cx="20" cy="25" rx="2.6" ry="1.9" fill="#12303F" />
          <circle cx="13.5" cy="19" r="2" fill="#12303F" /><circle cx="26.5" cy="19" r="2" fill="#12303F" />
          <path d="M14 33 Q20 37 26 33 L25 36 Q20 39 15 36 Z" fill="#3F83AE" />
        </svg>
        <span class="logo-text">
          <span class="company-name">OsitoPolar</span>
          <span class="company-slogan">{{ $t('nav.tagline') }}</span>
        </span>
      </router-link>

      <pv-button
          ref="hamburger"
          icon="pi pi-bars"
          class="p-button-text hamburger-button"
          @click="toggleMobileMenu"
          :aria-label="$t('nav.openMenu')"
          :aria-expanded="mobileMenuOpen"
      />

      <div class="desktop-menu-container">
        <nav class="navbar-menu" :aria-label="$t('nav.mainNavigation')">
          <router-link
              v-for="item in visiblePrimary"
              :key="item.to"
              :to="item.to"
              class="menu-item"
              :class="{ 'is-active': isActive(item) }"
              :aria-current="isActive(item) ? 'page' : undefined">
            {{ $t(item.label) }}
          </router-link>

          <template v-if="isAuthenticated">
            <button
                type="button"
                class="menu-item menu-item--button"
                :class="{ 'is-active': operationsActive }"
                aria-haspopup="true"
                @click="toggleOperationsMenu">
              {{ $t('nav.operations') }}
              <i class="pi pi-angle-down" aria-hidden="true"></i>
            </button>
            <pv-menu ref="operationsMenu" :model="operationsMenuModel" :popup="true" class="user-dropdown-menu" />
          </template>

          <router-link
              v-for="item in publicTail"
              :key="item.to"
              :to="item.to"
              class="menu-item"
              :class="{ 'is-active': isActive(item) }"
              :aria-current="isActive(item) ? 'page' : undefined">
            {{ $t(item.label) }}
          </router-link>
        </nav>

        <div class="navbar-actions">
          <LanguageSwitcher />

          <template v-if="!isAuthenticated">
            <pv-button
                :label="$t('signUp.createLink')"
                icon="pi pi-user-plus"
                severity="secondary"
                size="small"
                @click="goToSignUp" />
            <pv-button
                :label="$t('nav.signIn')"
                icon="pi pi-sign-in"
                class="sign-in-button"
                size="small"
                @click="goToSignIn" />
          </template>

          <template v-else>
            <span class="bell" :class="{ wiggle }" @animationend="wiggle = false">
              <pv-button
                  icon="pi pi-bell"
                  class="p-button-text p-button-rounded notification-button"
                  :aria-label="unreadCount ? $t('notifications.bell', { count: unreadCount }) : $t('nav.notifications')"
                  @click="goNotifications" />
              <span v-if="unreadCount" class="bell__badge" aria-hidden="true">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
            </span>

            <pv-button
                :label="currentUser?.username || $t('nav.user')"
                icon="pi pi-user"
                class="p-button-text user-button"
                aria-haspopup="true"
                @click="toggleUserMenu" />

            <pv-menu
                ref="userMenu"
                :model="userMenuItems"
                :popup="true"
                class="user-dropdown-menu" />
          </template>
        </div>
      </div>
    </div>

    <transition name="slide">
      <div v-if="mobileMenuOpen" class="mobile-menu-backdrop" @click="closeMobileMenu">
        <div class="mobile-menu-drawer" ref="sheet" role="dialog" aria-modal="true" :aria-label="$t('mobile.menu')" @click.stop>
          <div class="mobile-menu-header">
            <h3>{{ $t('mobile.menu') }}</h3>
            <pv-button icon="pi pi-times"
                       class="p-button-text p-button-rounded close-button"
                       @click="closeMobileMenu"
                       :aria-label="$t('nav.closeMenu')" />
          </div>

          <nav class="mobile-nav" :aria-label="$t('nav.mainNavigation')">
            <router-link
                v-for="item in visiblePrimary"
                :key="item.to"
                :to="item.to"
                class="mobile-menu-item"
                :class="{ 'is-active': isActive(item) }">
              <i :class="[item.icon, 'menu-icon']" aria-hidden="true"></i>
              {{ $t(item.label) }}
            </router-link>

            <template v-if="isAuthenticated">
              <h4 class="mobile-group-title">{{ $t('nav.operations') }}</h4>
              <router-link
                  v-for="item in operationsItems"
                  :key="item.to"
                  :to="item.to"
                  class="mobile-menu-item"
                  :class="{ 'is-active': isActive(item) }">
                <i :class="[item.icon, 'menu-icon']" aria-hidden="true"></i>
                {{ $t(item.label) }}
              </router-link>
            </template>

            <div class="menu-divider"></div>
            <router-link
                v-for="item in publicTail"
                :key="item.to"
                :to="item.to"
                class="mobile-menu-item"
                :class="{ 'is-active': isActive(item) }">
              <i :class="[item.icon, 'menu-icon']" aria-hidden="true"></i>
              {{ $t(item.label) }}
            </router-link>
          </nav>

          <div class="menu-divider"></div>

          <div class="mobile-section">
            <h4>{{ $t('nav.language') }}</h4>
            <LanguageSwitcher />
          </div>

          <div class="mobile-section">
            <template v-if="!isAuthenticated">
              <pv-button
                  icon="pi pi-user-plus"
                  :label="$t('signUp.createLink')"
                  severity="secondary"
                  class="mobile-action-button"
                  @click="goToSignUp" />
              <pv-button
                  icon="pi pi-sign-in"
                  :label="$t('nav.signIn')"
                  class="mobile-action-button"
                  @click="goToSignIn" />
            </template>

            <template v-else>
              <pv-button
                  icon="pi pi-bell"
                  :label="$t('mobile.notifications') + (unreadCount ? ` (${unreadCount})` : '')"
                  class="p-button-text p-button-plain mobile-action-button"
                  @click="goNotifications" />
              <pv-button
                  icon="pi pi-user"
                  :label="currentUser?.username || $t('nav.myAccount')"
                  class="p-button-text p-button-plain mobile-action-button"
                  @click="$router.push('/profile')" />
              <pv-button
                  icon="pi pi-sign-out"
                  :label="$t('nav.signOut')"
                  class="p-button-text p-button-plain mobile-action-button"
                  @click="handleSignOut" />
            </template>
          </div>
        </div>
      </div>
    </transition>
  </header>
</template>

<style scoped>
.navbar-container {
  background-color: var(--op-surface);
  border-bottom: 1px solid var(--op-border);
  box-shadow: var(--op-clay-1);
  position: sticky;
  top: 0;
  z-index: 100;
}

.skip-link {
  position: absolute;
  left: -999px;
  top: 0;
  background: var(--op-brand);
  color: var(--op-on-primary);
  padding: 0.75rem 1rem;
  min-height: 44px;
  z-index: 2000;
}
.skip-link:focus { left: 0; }

.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--op-space-4);
  padding: 0.75rem 1.5rem;
  max-width: 1400px;
  margin: 0 auto;
}

.navbar-brand {
  display: flex;
  align-items: center;
  gap: var(--op-space-2);
  text-decoration: none;
  flex-shrink: 0;
  min-height: 44px;
}

.logo-text { display: flex; flex-direction: column; }
.company-name { font-family: var(--op-font-display); font-size: 1.35rem; font-weight: 600; color: var(--op-brand-strong); line-height: 1.1; }
.company-slogan { font-size: 0.68rem; color: var(--op-text-muted); }

.desktop-menu-container {
  display: flex;
  align-items: center;
  gap: var(--op-space-3);
  min-width: 0;
}

.navbar-menu {
  display: flex;
  align-items: center;
  gap: 0;
}

.menu-item {
  position: relative;
  color: var(--op-text);
  text-decoration: none;
  font-weight: 500;
  font-size: 0.92rem;
  padding: 0.4rem 0.8rem;
  border-radius: var(--op-radius-pill);
  white-space: nowrap;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: background-color var(--op-dur-fast) var(--op-ease-out), color var(--op-dur-fast) var(--op-ease-out), box-shadow var(--op-dur-fast) var(--op-ease-out);
}
.menu-item--button {
  background: none;
  border: none;
  cursor: pointer;
  font-family: inherit;
}
.menu-item:hover { color: var(--op-brand); background: var(--op-brand-soft); }
.menu-item.is-active { color: var(--op-brand-strong); background: var(--op-clay-tint); box-shadow: var(--op-clay-pressed); font-weight: 700; }

.navbar-actions {
  display: flex;
  align-items: center;
  gap: var(--op-space-2);
  padding-left: var(--op-space-2);
  border-left: 1px solid var(--op-border);
  flex-shrink: 0;
}

:deep(.notification-button), :deep(.user-button) {
  color: var(--op-text-muted);
}
:deep(.notification-button:hover), :deep(.user-button:hover) {
  color: var(--op-brand);
  background-color: var(--op-brand-soft);
}

:deep(.p-menu-item.is-active .p-menu-item-link) { color: var(--op-brand); font-weight: 600; }

.hamburger-button { display: none; }

/* Mobile drawer */
.mobile-menu-backdrop {
  position: fixed;
  inset: 0;
  background-color: var(--op-scrim);
  z-index: 999;
}

.mobile-menu-drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: 320px;
  max-width: 88vw;
  height: 100dvh;
  background-color: var(--op-surface);
  box-shadow: var(--op-clay-3);
  overflow-y: auto;
  z-index: 1000;
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-xl) 0 0 var(--op-radius-xl);
}

.mobile-menu-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--op-border);
}
.mobile-menu-header h3 { margin: 0; font-family: var(--op-font-display); color: var(--op-brand-strong); font-size: 1.15rem; }

.mobile-nav { padding: 0.5rem 0; }

.mobile-group-title {
  margin: 0.75rem 0 0.25rem;
  padding: 0 1.5rem;
  color: var(--op-text-muted);
  font-size: 0.75rem;
}

.mobile-menu-item {
  display: flex;
  align-items: center;
  gap: var(--op-space-3);
  padding: 0.8rem 1.5rem;
  min-height: 48px;
  color: var(--op-text);
  text-decoration: none;
  font-size: 1rem;
  transition: background-color var(--op-dur-fast) var(--op-ease-out);
}
.mobile-menu-item:hover { background-color: var(--op-surface-muted); color: var(--op-brand); }
.mobile-menu-item.is-active {
  background-color: var(--op-clay-tint);
  color: var(--op-brand-strong);
  font-weight: 700;
  box-shadow: var(--op-clay-pressed);
  border-radius: var(--op-radius-pill);
  margin: 0 var(--op-space-3);
  padding-left: var(--op-space-4);
}
.menu-icon { font-size: 1rem; width: 1.25rem; text-align: center; }

.menu-divider { height: 1px; background-color: var(--op-border); margin: 0.75rem 0; }

.mobile-section { padding: 0.75rem 1.5rem; }
.mobile-section h4 {
  margin: 0 0 0.75rem 0;
  color: var(--op-text-muted);
  font-size: 0.75rem;
}

.mobile-action-button {
  width: 100%;
  justify-content: flex-start;
  margin: 0.2rem 0;
}

.slide-enter-active .mobile-menu-drawer { transition: transform var(--op-dur-slow) var(--op-ease-out); }
.slide-leave-active .mobile-menu-drawer { transition: transform var(--op-dur-base) var(--op-ease-in); }
.slide-enter-from .mobile-menu-drawer,
.slide-leave-to .mobile-menu-drawer { transform: translateX(100%); }
.slide-enter-active.mobile-menu-backdrop { transition: opacity var(--op-dur-slow) var(--op-ease-out); }
.slide-leave-active.mobile-menu-backdrop { transition: opacity var(--op-dur-base) var(--op-ease-in); }
.slide-enter-from.mobile-menu-backdrop,
.slide-leave-to.mobile-menu-backdrop { opacity: 0; }

/* The authenticated bar has 9 entries, so switch to the drawer a bit earlier than a typical 768px */
@media (max-width: 1400px) {
  .company-slogan { display: none; }
  .menu-item { font-size: 0.88rem; }
  /* keep the username out of the bar on mid-width screens; the icon still opens the user menu */
  :deep(.user-button .p-button-label) { display: none; }
}

@media (max-width: 1100px) {
  .desktop-menu-container { display: none; }
  .hamburger-button { display: inline-flex; color: var(--op-brand); }
  .navbar { padding: 0.6rem 1rem; }
}
</style>

<style>
/* body lock must be global (scoped styles can't reach <body>) */
body.mobile-menu-open { overflow: hidden; }

.bell { position: relative; display: inline-flex; transform-origin: 50% 20%; }
.bell__badge {
  position: absolute; top: 2px; right: 0; min-width: 1.15rem; height: 1.15rem; padding: 0 0.3rem;
  border-radius: 999px; background: var(--op-danger); color: var(--op-on-primary);
  font-size: 0.7rem; font-weight: 800; line-height: 1.15rem; text-align: center; font-variant-numeric: tabular-nums;
  pointer-events: none; border: 2px solid var(--op-surface); box-sizing: content-box;
}
.bell.wiggle { animation: bell-wiggle var(--op-dur-slow) var(--op-ease-in-out) 1; }
@keyframes bell-wiggle { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(14deg); } 40% { transform: rotate(-12deg); } 60% { transform: rotate(8deg); } 80% { transform: rotate(-4deg); } }
@media (prefers-reduced-motion: reduce) { .bell.wiggle { animation: none; } }
</style>

<script>
/**
 * @component TechnicianLayout
 * @description Own shell for the technician portal: light header with Osito + greeting, clay bottom bar on phones
 * (sliding active pill), side rail on desktop. App.vue skips the owner/provider navbar and footer for routes with meta.role === 'technician'.
 */
import authService from '../../iam/services/auth.service.js';
import { firstName } from '../order-view.js';
import '../technician-portal.css';

export default {
  name: 'TechnicianLayout',
  data() {
    return {
      user: authService.getCurrentUser(),
      items: [
        { to: '/technician', name: 'technician-today', icon: 'pi pi-sun', label: 'technician.nav.today', exact: true },
        { to: '/technician/orders', name: 'technician-orders', icon: 'pi pi-clipboard', label: 'technician.nav.orders', prefix: '/technician/orders' },
        { to: '/technician/equipment', name: 'technician-equipment', icon: 'pi pi-box', label: 'technician.nav.equipment', prefix: '/technician/equipment' },
        { to: '/technician/inventory', name: 'technician-inventory', icon: 'pi pi-wrench', label: 'technician.nav.inventory', prefix: '/technician/inventory' },
        { to: '/technician/profile', name: 'technician-profile', icon: 'pi pi-user', label: 'technician.nav.profile', prefix: '/technician/profile' }
      ]
    };
  },
  computed: {
    activeIndex() { return this.items.findIndex(i => this.isActive(i)); },
    hello() { return firstName(this.user?.username); }
  },
  methods: {
    isActive(item) {
      const path = this.$route.path;
      return item.exact ? path === item.to : path === item.prefix || path.startsWith(item.prefix + '/');
    },
    // same confirm -> goodbye flow as the owner navbar
    signOut() {
      this.$confirm.require({
        header: this.$t('nav2.confirmHeader'),
        message: this.$t('nav2.confirmMessage'),
        icon: 'pi pi-sign-out',
        acceptLabel: this.$t('profile.signOutAction'),
        rejectLabel: this.$t('profile.staySignedIn'),
        acceptProps: { severity: 'danger' },
        accept: () => {
          const name = this.user?.username;
          authService.signOut();
          this.$router.push({ name: 'signed-out', state: { name } });
        }
      });
    }
  }
};
</script>

<template>
  <div class="tp-shell">
    <header class="tp-topbar">
      <router-link to="/technician" class="tp-brand">
        <op-osito-mascot state="idle" :size="44" />
        <span>
          <strong>{{ hello ? $t('technician.header.hello', { name: hello }) : $t('technician.brand') }}</strong>
          <small>{{ user?.companyName || $t('technician.company') }}</small>
        </span>
      </router-link>
      <button type="button" class="tp-signout" :aria-label="$t('technician.nav.signOut')" @click="signOut">
        <i class="pi pi-sign-out" aria-hidden="true"></i>
        <span>{{ $t('technician.nav.signOut') }}</span>
      </button>
    </header>

    <nav class="tp-nav" :aria-label="$t('technician.nav.label')" :style="{ '--i': Math.max(activeIndex, 0) }">
      <div class="tp-nav__track">
        <span class="tp-nav__pill" :class="{ 'is-off': activeIndex < 0 }" aria-hidden="true"></span>
        <router-link v-for="item in items" :key="item.name" :to="item.to" class="tp-nav__item" :class="{ 'is-active': isActive(item) }" :aria-current="isActive(item) ? 'page' : undefined">
          <i :class="item.icon" aria-hidden="true"></i>
          <span>{{ $t(item.label) }}</span>
        </router-link>
      </div>
    </nav>

    <main id="main-content" class="tp-main" tabindex="-1">
      <router-view :key="$route.fullPath" />
    </main>
  </div>
</template>

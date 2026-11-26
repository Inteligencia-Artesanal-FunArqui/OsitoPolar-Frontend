<script>
import { NotificationService } from '../services/notification.service.js';
import NotificationList from '../components/notification-list.component.vue';
import { setUnread, refreshUnread } from '../unread.js';
import authService from '../../iam/services/auth.service.js';
import { resolveUserId } from '../../shared/user-id.js';
import { markAllFeedback } from '../inbox.js';

/**
 * @component notifications-page
 * @description Page for viewing and managing user notifications.
 */
export default {
  name: 'notifications',
  components: { NotificationList },
  data() {
    return {
      notifications: [],
      // no id means no inbox: never query another account
      userId: resolveUserId(authService.getCurrentUser()),
      service: null,
      loading: false,
      hasError: false,
      markingAll: false,
      partialFail: false
    };
  },
  computed: {
    unreadCount() {
      return this.notifications.filter(n => n.isUnread()).length;
    }
  },
  methods: {
    async loadNotifications() {
      if (this.userId === null) {
        this.notifications = [];
        setUnread(0);
        return;
      }
      this.loading = true;
      this.hasError = false;
      try {
        this.notifications = await this.service.getAllForUser(this.userId);
        setUnread(this.unreadCount);
      } catch (error) {
        console.error('Error loading notifications:', error);
        this.hasError = true;
      } finally {
        this.loading = false;
      }
    },
    async markAllRead() {
      if (this.markingAll) return;
      const ids = this.notifications.filter(n => n.isUnread()).map(n => n.id);
      if (!ids.length) return;
      this.markingAll = true;
      this.partialFail = false;
      let failed = ids.length;
      try {
        ({ failed } = await this.service.markAllAsRead(ids));
      } catch (error) {
        console.error('Error marking all as read:', error);
      }
      // reload either way so the list and the bell tell the truth after a partial failure
      try {
        this.notifications = await this.service.getAllForUser(this.userId);
        setUnread(this.unreadCount);
      } catch (error) {
        console.error('Error reloading notifications:', error);
        refreshUnread(this.service, this.userId);
      }
      const fb = markAllFeedback(failed);
      this.partialFail = fb.partial;
      this.$toast.add({ severity: fb.severity, summary: fb.partial ? this.$t(fb.key, { count: fb.count }, fb.count) : this.$t(fb.key), life: fb.partial ? 6000 : 3000 });
      this.markingAll = false;
    },
    async markRead(id) {
      try {
        const updated = await this.service.markAsRead(id);
        this.notifications = this.notifications.map(n => (n.id === id ? updated : n));
        setUnread(this.unreadCount);
      } catch (error) {
        console.error('Error marking notification as read:', error);
        this.$toast.add({ severity: 'error', summary: this.$t('common.error'), detail: this.$t('notifications.markError'), life: 4000 });
      }
    }
  },
  created() {
    this.service = new NotificationService();
    this.loadNotifications();
  }
};
</script>

<template>
  <div class="notifications-page">
    <op-page-header
        :title="$t('notifications.title')"
        :subtitle="unreadCount ? $t('notifications.unread', { count: unreadCount }, unreadCount) : $t('notifications.allRead')">
      <pv-button v-if="unreadCount" :label="$t('notifications.markAll')" icon="pi pi-check-circle" severity="secondary" outlined :loading="markingAll" :disabled="markingAll" @click="markAllRead" />
    </op-page-header>
    <op-inline-alert
        v-if="partialFail"
        severity="warning"
        :message="$t('notifications.markPartialInline')"
        dismissible
        @dismiss="partialFail = false" />

    <op-loading-state v-if="loading" :label="$t('notifications.loading')" />
    <op-error-state v-else-if="hasError" :message="$t('notifications.errorLoading')" @retry="loadNotifications" />
    <op-empty-state
        v-else-if="notifications.length === 0"
        mascot="sleep"
        icon="pi pi-bell"
        :title="$t('notifications.emptyTitle')"
        :message="$t('notifications.emptyMessage')" />
    <NotificationList
        v-else
        :notifications="notifications"
        @read="markRead"
    />
  </div>
</template>

<style scoped>
.notifications-page { max-width: 820px; margin: 0 auto; }
</style>

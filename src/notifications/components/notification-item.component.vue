<script>
import { formatDateTime, formatWhen } from '../../shared/format.js';

/**
 * @component notification-item
 * @description Renders a single notification: icon by type, title, text, time and a "Mark as read" action (unread only).
 */
export default {
  name: 'notification-item',
  props: {
    notification: {
      type: Object,
      required: true
    }
  },
  emits: ['read'],
  computed: {
    icon() {
      const type = String(this.notification.type || '').toLowerCase();
      if (type.includes('alert') || type === 'equipment_alert') return 'pi pi-exclamation-triangle';
      if (type.includes('warning')) return 'pi pi-exclamation-circle';
      if (type.includes('service')) return 'pi pi-wrench';
      if (type.includes('payment')) return 'pi pi-credit-card';
      return 'pi pi-info-circle';
    },
    when() {
      return formatWhen(this.notification.timestamp, this.$i18n.locale);
    },
    full() {
      return formatDateTime(this.notification.timestamp, this.$i18n.locale);
    },
    // alert = critical, warning = warning; never colour alone: icon + label
    severity() {
      const type = String(this.notification.type || '').toLowerCase();
      if (type.includes('alert')) return 'critical';
      if (type.includes('warning')) return 'warning';
      return null;
    },
    equipmentLink() {
      const id = this.notification.equipmentId;
      return id ? { name: 'equipment-detail', params: { id } } : null;
    }
  },
  methods: {
    onMarkAsRead() {
      this.$emit('read', this.notification.id);
    }
  }
};
</script>

<template>
  <article class="notification-item" :class="{ unread: notification.isUnread() }">
    <span class="dot" :class="{ on: notification.isUnread() }" aria-hidden="true"></span>
    <i :class="[icon, 'notification-icon', severity && `sev-${severity}`]" aria-hidden="true"></i>
    <div class="content">
      <h2 v-if="notification.title" class="title">
        <span v-if="notification.isUnread()" class="op-sr-only">{{ $t('notifications.unreadLabel') }}: </span>{{ notification.title }}
      </h2>
      <p class="message">{{ notification.description }}</p>
      <div class="meta">
        <span v-if="severity" class="sev" :class="`sev-${severity}`">{{ $t(`notifications.severity.${severity}`) }}</span>
        <time v-if="when" class="time" :datetime="notification.timestamp" :title="full">{{ when }}</time>
        <router-link v-if="equipmentLink" :to="equipmentLink" class="unit-link">
          {{ $t('notifications.viewUnit') }} <i class="pi pi-arrow-right" aria-hidden="true"></i>
        </router-link>
      </div>
    </div>
    <pv-button
        v-if="notification.isUnread()"
        :label="$t('notifications.markRead')"
        icon="pi pi-check"
        size="small"
        severity="secondary"
        text
        @click="onMarkAsRead" />
  </article>
</template>

<style scoped>
.notification-item {
  display: flex; align-items: flex-start; gap: var(--op-space-3);
  padding: var(--op-space-4) var(--op-space-5);
  background: var(--op-surface);
}
.notification-item.unread { background: var(--op-clay-tint); }
.notification-item.unread .title { font-weight: 800; }
.dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 0.55rem; flex-shrink: 0; background: transparent; transform: scale(0); }
.dot.on { background: var(--op-primary); transform: scale(1); animation: dot-in var(--op-dur-base) var(--op-ease-out); }
@keyframes dot-in { from { transform: scale(0); } }
.notification-icon { font-size: 1.15rem; color: var(--op-text-muted); margin-top: 0.3rem; }
.notification-icon.sev-critical { color: var(--op-danger-text); }
.notification-icon.sev-warning { color: var(--op-warn-text); }
.content { flex: 1; min-width: 0; }
.title { font-family: var(--op-font-ui); font-size: 1rem; font-weight: 600; color: var(--op-text-strong); line-height: 1.35; }
.message { margin: 0; font-size: 0.93rem; color: var(--op-text); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--op-space-1) var(--op-space-3); margin-top: var(--op-space-1); font-size: var(--op-text-sm); }
.time { color: var(--op-text-muted); }
.sev { font-weight: 700; }
.sev.sev-critical { color: var(--op-danger-text); }
.sev.sev-warning { color: var(--op-warn-text); }
.unit-link { display: inline-flex; align-items: center; color: var(--op-primary); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; min-height: 44px; }
@media (prefers-reduced-motion: reduce) { .dot.on { animation: none; } }
@media (max-width: 520px) {
  .notification-item { flex-wrap: wrap; padding: var(--op-space-4); }
  .content { flex: 1 1 calc(100% - 3.5rem); }
  .notification-item > :last-child:not(.content) { margin-left: 1.9rem; }
}
</style>

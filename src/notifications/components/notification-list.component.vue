<script>
import NotificationItem from './notification-item.component.vue';
import { dayBucket } from '../../shared/format.js';

const ORDER = ['today', 'week', 'older'];

/**
 * @component notification-list
 * @description Notifications grouped Today / This week / Earlier; marking one read collapses its tint smoothly.
 */
export default {
  name: 'notification-list',
  components: { NotificationItem },
  props: {
    notifications: { type: Array, required: true }
  },
  emits: ['read'],
  computed: {
    groups() {
      return ORDER
        .map((key) => ({ key, items: this.notifications.filter((n) => dayBucket(n.timestamp) === key) }))
        .filter((g) => g.items.length);
    }
  }
};
</script>

<template>
  <div class="notification-list">
    <section v-for="g in groups" :key="g.key" class="group" :aria-labelledby="`ng-${g.key}`">
      <h2 :id="`ng-${g.key}`" class="group__title">{{ $t(`notifications.groups.${g.key}`) }}</h2>
      <transition-group name="nrow" tag="div" class="op-rows group__rows">
        <NotificationItem v-for="n in g.items" :key="n.id" :notification="n" class="nrow-item" @read="$emit('read', $event)" />
      </transition-group>
    </section>
  </div>
</template>

<style scoped>
.notification-list { display: grid; gap: var(--op-space-6); }
.group__title { font-family: var(--op-font-ui); font-size: var(--op-text-sm); font-weight: 800; color: var(--op-text-muted); margin-bottom: var(--op-space-2); }
.nrow-item + .nrow-item { border-top: 1px solid var(--op-border); }
.nrow-item { transition: background-color var(--op-dur-slow) var(--op-ease-out); }
@media (prefers-reduced-motion: reduce) { .nrow-item { transition: none; } }
</style>

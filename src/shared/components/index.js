import OpPageHeader from './page-header.component.vue';
import OpLoadingState from './loading-state.component.vue';
import OpErrorState from './error-state.component.vue';
import OpEmptyState from './empty-state.component.vue';
import OpStatusBadge from './status-badge.component.vue';
import OpOsitoMascot from './osito-mascot.component.vue';
import OpInlineAlert from './inline-alert.component.vue';
import OpLoadMore from './load-more.component.vue';

/** Vue plugin: registers the shared presentation components globally as <op-*>. */
export default {
  install(app) {
    app.component('op-page-header', OpPageHeader)
      .component('op-loading-state', OpLoadingState)
      .component('op-error-state', OpErrorState)
      .component('op-empty-state', OpEmptyState)
      .component('op-status-badge', OpStatusBadge)
      .component('op-osito-mascot', OpOsitoMascot)
      .component('op-inline-alert', OpInlineAlert)
      .component('op-load-more', OpLoadMore);
  }
};

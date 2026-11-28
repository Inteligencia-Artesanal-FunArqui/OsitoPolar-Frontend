/**
 * @fileoverview Router configuration for the OsitoPolar application
 * Defines all routes and navigation behavior for the application
 */

import { createRouter, createWebHistory } from "vue-router";
import { nextTick } from "vue";
import authService from "../iam/services/auth.service.js";
import i18n from "../i18n.js";
import { roleRedirect, anonymousOnlyRedirect } from "./role-guard.js";

/**
 * @description Lazy-loaded component imports for route configuration
 * Using dynamic imports to enable code splitting and improve initial load performance
 */
const HomeComponent            = () => import('../public/pages/home.component.vue');
const AboutComponent           = () => import('../public/pages/about.component.vue');
const DashboardComponent       = () => import('../analytics/pages/dashboard.component.vue');
const EquipmentListComponent   = () => import('../equipment/pages/equipment-list.component.vue');
const SignInPage              = () => import('../iam/pages/sign-in.page.vue');
const SignUpPage              = () => import('../iam/pages/sign-up.page.vue');
const SignUpCompletePage      = () => import('../iam/pages/sign-up-complete.page.vue');
const ProfilePage             = () => import('../iam/pages/profile.page.vue');
const EquipmentDetailComponent = () => import('../equipment/pages/equipment-detail.component.vue');
const EquipmentFormComponent   = () => import('../equipment/pages/equipment-form.page.vue');
const EquipmentAnalyticsComponent = () => import('../analytics/pages/equipment-analytics.component.vue');
const NewServiceRequestComponent = () => import('../service/pages/new-service-request.component.vue');
const ServiceRequestListComponent = () => import('../service/pages/service-request-list.component.vue');
const NotificationsComponent   = () => import('../notifications/pages/notifications.component.vue');
const SignedOutPage            = () => import('../public/pages/signed-out.page.vue');
const PageNotFoundComponent    = () => import('../public/pages/page-not-found.component.vue');
const RentalCatalogComponent   = () => import('../rental/pages/rental-catalog.page.vue');
const RentalCheckoutComponent  = () => import('../rental/pages/rental-checkout.page.vue');
const ContactComponent        = () => import('../public/pages/contact.page.vue');
const PlansComponent          = () => import('../subscriptions/pages/plans.component.vue');
const WorkOrderListComponent = () => import('../field-operations/pages/work-order-list.component.vue');
const NewWorkOrderComponent = () => import('../field-operations/pages/new-work-order.component.vue');
const TechnicianListComponent = () => import('../field-operations/pages/technician-list.component.vue');
const TechnicianLayout = () => import('../technician-portal/components/technician-layout.component.vue');
const TechnicianTodayPage = () => import('../technician-portal/pages/technician-today.page.vue');
const TechnicianOrdersPage = () => import('../technician-portal/pages/technician-orders.page.vue');
const TechnicianOrderDetailPage = () => import('../technician-portal/pages/technician-order-detail.page.vue');
const TechnicianEquipmentPage = () => import('../technician-portal/pages/technician-equipment.page.vue');
const TechnicianInventoryPage = () => import('../technician-portal/pages/technician-inventory.page.vue');
const TechnicianProfilePage = () => import('../technician-portal/pages/technician-profile.page.vue');
const CompanyServiceRequestsListComponent = () => import('../service/pages/company-service-requests-list.component.vue');

/**
 * @type {import('vue-router').RouteRecordRaw[]}
 * @description Application route definitions.
 * Each route object contains:
 * - path: URL path for the route
 * - name: Unique identifier for the route
 * - component: Vue component to render
 * - meta: Additional metadata including page title and auth requirements
 */
const routes = [
    // Public routes (no authentication required)
    {
        path: '/home',
        name: 'home',
        component: HomeComponent,
        meta: { title: 'Home', requiresAuth: false }
    },
    {
        path: '/about',
        name: 'about',
        component: AboutComponent,
        meta: { title: 'About us', requiresAuth: false }
    },
    {
        path: '/sign-in',
        name: 'sign-in',
        component: SignInPage,
        meta: { title: 'Sign In', requiresAuth: false }
    },
    {
        // paid self-service registration: pick account + plan, pay on Stripe, come back to /sign-up/complete
        path: '/sign-up',
        name: 'sign-up',
        component: SignUpPage,
        meta: { title: 'Create account', requiresAuth: false }
    },
    {
        path: '/sign-up/complete',
        name: 'sign-up-complete',
        component: SignUpCompletePage,
        meta: { title: 'Finish registration', requiresAuth: false }
    },
    {
        // goodbye screen after signing out (public, bare shell)
        path: '/signed-out',
        name: 'signed-out',
        component: SignedOutPage,
        meta: { title: 'Signed out', requiresAuth: false, bare: true }
    },
    {
        path: '/contact',
        name: 'contact',
        component: ContactComponent,
        meta: { title: 'Contact Us', requiresAuth: false }
    },

    // Protected routes (authentication required)
    {
        path: '/profile',
        name: 'profile',
        component: ProfilePage,
        meta: { title: 'Profile', requiresAuth: true }
    },
    {
        path: '/notifications',
        name: 'notifications',
        component: NotificationsComponent,
        meta: { title: 'Notifications', requiresAuth: true }
    },
    {
        path: '/dashboard',
        name: 'dashboard',
        component: DashboardComponent,
        meta: { title: 'Dashboard', requiresAuth: true }
    },

    // Equipment routes (all protected)
    {
        path: '/equipment/:id/analytics',
        name: 'equipment-analytics',
        component: EquipmentAnalyticsComponent,
        meta: { title: 'Equipment Analytics', requiresAuth: true }
    },
    {
        path: '/equipment',
        name: 'equipment-list',
        component: EquipmentListComponent,
        meta: { title: 'My Equipment', requiresAuth: true }
    },
    {
        path: '/equipment/new',
        name: 'equipment-new',
        component: EquipmentFormComponent,
        meta: { title: 'New Equipment', requiresAuth: true }
    },
    {
        path: '/equipment/:id',
        name: 'equipment-detail',
        component: EquipmentDetailComponent,
        meta: { title: 'Equipment Details', requiresAuth: true }
    },

    // Service Request routes (all protected)
    {
        path: '/service-requests',
        name: 'service-requests',
        component: ServiceRequestListComponent,
        meta: { title: 'Service Requests', requiresAuth: true }
    },
    {
        path: '/service-request/new',
        name: 'new-service-request',
        component: NewServiceRequestComponent,
        meta: { title: 'New Service Request', requiresAuth: true }
    },
    {
        path: '/company/service-requests',
        name: 'company-service-requests',
        component: CompanyServiceRequestsListComponent,
        meta: { title: 'Company Service Requests', requiresAuth: true }
    },

    // Rental routes (all protected)
    {
        path: '/rental',
        name: 'rental-catalog',
        component: RentalCatalogComponent,
        meta: { title: 'Rent Equipment', requiresAuth: true }
    },
    {
        path: '/rental/checkout/:equipmentId',
        name: 'rental-checkout',
        component: RentalCheckoutComponent,
        meta: { title: 'Rental Checkout', requiresAuth: true }
    },

    // Plans (protected)
    {
        path: '/plans',
        name: 'plans',
        component: PlansComponent,
        meta: { title: 'Subscription Plans', requiresAuth: true }
    },

    // Work Order routes (all protected)
    {
        path: '/work-orders',
        name: 'work-orders-list',
        component: WorkOrderListComponent,
        meta: { title: 'Work Orders', requiresAuth: true }
    },
    {
        path: '/work-orders/new',
        name: 'new-work-order',
        component: NewWorkOrderComponent,
        meta: { title: 'New Work Order', requiresAuth: true }
    },

    // Technician routes (protected)
    {
        path: '/technicians',
        name: 'technician-list',
        component: TechnicianListComponent,
        meta: { title: 'Technicians', requiresAuth: true }
    },

    // Technician portal: own shell (layout renders its own topbar + nav), only for Technician accounts
    {
        path: '/technician',
        component: TechnicianLayout,
        meta: { requiresAuth: true, role: 'technician' },
        children: [
            { path: '', name: 'technician-today', component: TechnicianTodayPage, meta: { title: 'My day', requiresAuth: true, role: 'technician' } },
            { path: 'orders', name: 'technician-orders', component: TechnicianOrdersPage, meta: { title: 'My orders', requiresAuth: true, role: 'technician' } },
            { path: 'orders/:id', name: 'technician-order-detail', component: TechnicianOrderDetailPage, meta: { title: 'Work order', requiresAuth: true, role: 'technician' } },
            { path: 'equipment', name: 'technician-equipment', component: TechnicianEquipmentPage, meta: { title: 'Assigned equipment', requiresAuth: true, role: 'technician' } },
            { path: 'inventory', name: 'technician-inventory', component: TechnicianInventoryPage, meta: { title: 'Tools and parts', requiresAuth: true, role: 'technician' } },
            { path: 'profile', name: 'technician-profile', component: TechnicianProfilePage, meta: { title: 'My profile', requiresAuth: true, role: 'technician' } }
        ]
    },

    // Default route
    {
        path: '/',
        name: 'default',
        redirect: { name: 'home' }
    },

    // Not found route (public)
    {
        path: '/:pathMatch(.*)*',
        name: 'not-found',
        component: PageNotFoundComponent,
        meta: { title: 'Page not found', requiresAuth: false }
    }
];

/**
 * @type {import('vue-router').Router}
 * @description Vue Router instance configured with HTML5 history mode
 */
const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes
});

/**
 * @description Global navigation guard that runs before each route change
 * Handles:
 * - Authentication checking
 * - Navigation logging
 * - Dynamic page title updates based on route metadata
 * - Redirect management
 */
/** Browser tab title from the translated `routeTitle.<routeName>` key (falls back to the English meta title). */
export function updateDocumentTitle(route = router.currentRoute.value) {
    const key = `routeTitle.${String(route.name)}`;
    const label = i18n.global.te(key) ? i18n.global.t(key) : (route.meta?.title || '');
    document.title = label ? `OsitoPolar | ${label}` : 'OsitoPolar';
}

router.beforeEach((to, from, next) => {
    updateDocumentTitle(to);

    // Check authentication
    const isAuthenticated = authService.isAuthenticated();
    const requiresAuth = to.meta.requiresAuth === true;

    // goodbye screen and paid sign-up are for anonymous visitors only; a signed-in user goes straight home
    const visitorOnly = anonymousOnlyRedirect(to.name, isAuthenticated, authService.getCurrentUser()?.userType);
    if (visitorOnly) {
        next(visitorOnly);
    }
    // If route requires auth and user is not authenticated
    else if (requiresAuth && !isAuthenticated) {
        next({
            name: 'sign-in',
            query: { redirect: to.fullPath } // Save intended destination
        });
    }
    // Role rules: technicians stay in /technician, everyone else stays out of it
    else if (isAuthenticated && roleRedirect(authService.getCurrentUser()?.userType, to)) {
        next(roleRedirect(authService.getCurrentUser()?.userType, to));
    }
    // If user is authenticated and trying to access sign-in page
    else if (to.name === 'sign-in' && isAuthenticated) {
        next({ name: 'dashboard' });
    }
    // Otherwise, proceed normally
    else {
        next();
    }
});

// Route transition: View Transitions API (fade + 6px rise on the page body). The callback resolves right after
// the old frame is captured, so navigation itself is never delayed. Skipped for reduced motion / unsupported browsers.
let finishTransition = null;
const canTransition = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function'
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

router.beforeResolve((to, from) => {
    if (!from.name || to.path === from.path || !canTransition()) return;
    return new Promise((resolve) => {
        document.documentElement.classList.add('op-vt');
        const transition = document.startViewTransition(() => {
            resolve();
            return new Promise((done) => { finishTransition = done; setTimeout(done, 400); }); // safety net
        });
        transition.finished.finally(() => document.documentElement.classList.remove('op-vt'));
    });
});

router.afterEach(() => {
    if (!finishTransition) return;
    const done = finishTransition;
    finishTransition = null;
    nextTick(() => requestAnimationFrame(() => done()));
});

export default router;
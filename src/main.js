import { createApp, watch } from 'vue'
import {useAuthStore} from "./iam/store/auth.store.js";
import '@fontsource-variable/nunito/wght.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import './style.css'
import i18n from "./i18n.js";
import { PrimeVue } from "@primevue/core";
import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import sharedComponents from './shared/components/index.js';
import 'primeflex/primeflex.css';
import 'primeicons/primeicons.css';
import {
    Button,
    Card,
    Column,
    ConfirmationService,
    ConfirmDialog,
    Calendar,
    Checkbox,
    DataTable,
    ToggleSwitch,
    Slider,
    Dropdown,
    Dialog,
    DialogService,
    Drawer,
    FloatLabel,
    IconField,
    InputIcon,
    InputNumber,
    InputText,
    Menu,
    ProgressSpinner,
    Rating,
    RadioButton,
    SelectButton,
    Tag,
    Textarea,
    Toast,
    ToastService,
    Toolbar,
    Message,
    Fieldset,
    Password

} from "primevue";

import Chart from 'primevue/chart';

import pinia from "./pinia.js";
import { shouldShowToast, clearToastHistory, toastHistory } from "./shared/toast-gate.js";
import router, { updateDocumentTitle } from "./router/index.js";
import App from "./App.vue";

// Aura preset mapped to the clay + flat "polar" palette. Values are CSS vars from style.css
// (single source of truth), so changing a token there re-skins every PrimeVue component.
const scale = (name) => Object.fromEntries(
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [n, `var(--op-${name}-${n})`])
);
const solid = (bg, hover, active) => ({
    background: bg, hoverBackground: hover, activeBackground: active,
    borderColor: bg, hoverBorderColor: hover, activeBorderColor: active,
    color: 'var(--op-on-primary)', hoverColor: 'var(--op-on-primary)', activeColor: 'var(--op-on-primary)',
    focusRing: { color: bg, shadow: 'none' }
});
const soft = (bg, text) => ({ background: bg, color: text });

const OsitoPreset = definePreset(Aura, {
    primitive: {
        // 12 controls / 24 cards (xl) ; dialogs get 32 in the component block below
        borderRadius: { none: '0', xs: '6px', sm: '8px', md: '12px', lg: '16px', xl: '24px' }
    },
    semantic: {
        primary: scale('primary'),
        focusRing: { width: '3px', style: 'solid', color: 'var(--op-focus-ring)', offset: '2px', shadow: 'none' },
        formField: { borderRadius: '{border.radius.md}' },
        overlay: {
            select: { shadow: 'var(--op-shadow-pop)' },
            popover: { shadow: 'var(--op-shadow-pop)' },
            modal: { borderRadius: '32px', shadow: 'var(--op-clay-3)' },
            navigation: { shadow: 'var(--op-shadow-pop)' }
        },
        colorScheme: {
            light: {
                surface: { 0: 'var(--op-surface-0)', ...scale('surface') },
                primary: {
                    color: '{primary.500}', contrastColor: 'var(--op-on-primary)',
                    hoverColor: '{primary.600}', activeColor: '{primary.700}'
                },
                highlight: { background: '{primary.100}', focusBackground: '{primary.200}', color: '{primary.800}', focusColor: '{primary.900}' },
                mask: { background: 'var(--op-scrim)', color: '{surface.200}' },
                text: { color: 'var(--op-text)', hoverColor: 'var(--op-text-strong)', mutedColor: 'var(--op-text-muted)', hoverMutedColor: 'var(--op-text)' },
                content: { background: '{surface.0}', hoverBackground: '{surface.100}', borderColor: 'var(--op-border)', color: 'var(--op-text)', hoverColor: 'var(--op-text-strong)' },
                formField: {
                    background: 'var(--op-field)', filledBackground: 'var(--op-field)', filledHoverBackground: 'var(--op-field)', filledFocusBackground: 'var(--op-field)',
                    // 3:1 control boundary, no shadow-only edges
                    borderColor: 'var(--op-border-strong)', hoverBorderColor: 'var(--op-text-muted)', focusBorderColor: '{primary.color}',
                    invalidBorderColor: 'var(--op-danger)', color: 'var(--op-text)', placeholderColor: 'var(--op-text-subtle)',
                    invalidPlaceholderColor: 'var(--op-danger-text)', floatLabelColor: 'var(--op-text-subtle)',
                    floatLabelFocusColor: '{primary.600}', floatLabelActiveColor: 'var(--op-text-subtle)',
                    iconColor: 'var(--op-text-muted)', shadow: 'none'
                }
            }
        }
    },
    components: {
        card: { root: { borderRadius: '{border.radius.xl}', shadow: 'var(--op-clay-2)' } },
        dialog: { root: { borderRadius: '32px', shadow: 'var(--op-clay-3)' } },
        datatable: { colorScheme: { light: { root: { borderColor: 'var(--op-border)' } } } },
        button: {
            colorScheme: {
                light: {
                    root: {
                        secondary: {
                            background: 'var(--op-clay-tint)', hoverBackground: 'var(--op-surface-200)', activeBackground: 'var(--op-surface-200)',
                            borderColor: 'var(--op-border-strong)', hoverBorderColor: 'var(--op-border-strong)', activeBorderColor: 'var(--op-border-strong)',
                            color: 'var(--op-text)', hoverColor: 'var(--op-text-strong)', activeColor: 'var(--op-text-strong)',
                            focusRing: { color: 'var(--op-brand)', shadow: 'none' }
                        },
                        success: solid('var(--op-success)', 'var(--op-success-text)', 'var(--op-success-text)'),
                        danger: solid('var(--op-danger)', 'var(--op-danger-text)', 'var(--op-danger-text)'),
                        warn: solid('var(--op-warn-strong)', 'var(--op-warn-text)', 'var(--op-warn-text)'),
                        info: solid('var(--op-brand)', 'var(--op-brand-hover)', 'var(--op-brand-strong)')
                    }
                }
            }
        },
        tag: {
            colorScheme: {
                light: {
                    root: {
                        primary: soft('var(--op-clay-tint)', 'var(--op-brand-strong)'),
                        secondary: soft('var(--op-clay-tint)', 'var(--op-text)'),
                        info: soft('var(--op-info-soft)', 'var(--op-info-text)'),
                        success: soft('var(--op-success-soft)', 'var(--op-success-text)'),
                        warn: soft('var(--op-warn-soft)', 'var(--op-warn-text)'),
                        danger: soft('var(--op-danger-soft)', 'var(--op-danger-text)')
                    }
                }
            }
        }
    }
});

if (import.meta.env.VITE_DEMO_MODE === 'true') i18n.global.locale = 'es';

// keep <html lang> and the tab title in sync with the active locale
watch(() => i18n.global.locale, (locale) => {
    document.documentElement.lang = locale;
    updateDocumentTitle();
}, { immediate: true });

const app = createApp(App);
app.use(i18n)
    .use(pinia)
    .use(PrimeVue, {
        ripple: false, // decorative; press feedback comes from the clay :active state
        theme: {
            preset: OsitoPreset,
            // light-only app: this class is never applied, so dark mode stays off
            options: { darkModeSelector: '.op-dark-never', cssLayer: false }
        }
    })
    .use(sharedComponents)
    .use(ConfirmationService)
    .use(DialogService)
    .use(ToastService)
    .component('pv-button',         Button)
    .component('pv-card',           Card)
    .component('pv-chart',          Chart)
    .component('pv-input-switch',   ToggleSwitch)
    .component('pv-slider',         Slider)
    .component('pv-column',         Column)
    .component('pv-confirm-dialog', ConfirmDialog)
    .component('pv-data-table',     DataTable)
    .component('pv-dialog',         Dialog)
    .component('pv-select-button',  SelectButton)
    .component('pv-float-label',    FloatLabel)
    .component('pv-icon-field',     IconField)
    .component('pv-input-icon',     InputIcon)
    .component('pv-input-text',     InputText)
    .component('pv-dropdown',       Dropdown)
    .component('pv-input-number',   InputNumber)
    .component('pv-menu',           Menu)
    .component('pv-progress-spinner', ProgressSpinner)
    .component('pv-radio-button',   RadioButton)
    .component('pv-rating',         Rating)
    .component('pv-drawer',         Drawer)
    .component('pv-checkbox',       Checkbox)
    .component('pv-tag',            Tag)
    .component('pv-calendar',       Calendar)
    .component('pv-textarea',       Textarea)
    .component('pv-toolbar',        Toolbar)
    .component('pv-toast',          Toast)
    .component('pv-message',        Message)
    .component('pv-fieldset',       Fieldset)
    .component('pv-password',       Password)
    .use(router)
    .mount('#app');

// toasts: success/info default to a 5s life; error/warn stay until dismissed so they are never missed.
// shouldShowToast dedupes identical toasts (10s) and caps visible sticky ones so they never pile up.
const toastApi = app.config.globalProperties.$toast;
const addToast = toastApi.add.bind(toastApi);
toastApi.add = (message) => {
    if (!message || typeof message !== 'object') return;
    const verdict = shouldShowToast(toastHistory.list, message);
    toastHistory.list = verdict.history;
    if (!verdict.show) return;
    const data = { ...message.data, tid: verdict.id };
    if (message.severity === 'error' || message.severity === 'warn') return addToast({ ...message, data, life: undefined, sticky: true });
    return addToast(message.sticky ? { ...message, data } : { ...message, data, life: message.life ?? 5000 });
};
// removing toasts by group / all fires no close event: forget their sticky slots too
for (const name of ['removeGroup', 'removeAllGroups']) {
    const original = toastApi[name]?.bind(toastApi);
    if (original) toastApi[name] = (...args) => { toastHistory.list = clearToastHistory(); return original(...args); };
}
const authStore = useAuthStore();
authStore.initializeAuth();
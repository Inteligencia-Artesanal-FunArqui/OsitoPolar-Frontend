# Feature: ui-ux-deslop — Claymorphism redesign + UX fixes

Locator: `odd/tasks/ui-ux-deslop.md` · Engram mirror: `odd/ui-ux-deslop/tasks` (project `emergentes`)
Branch: `feat/ui-ux-deslop` (local repo, baseline `35e872b`) · Status: DONE (local branch, not pushed)

## Objective
Replace the generic "AI slop" PrimeVue skin with a coherent clay + flat hybrid identity for OsitoPolar,
fix the audited UX/a11y defects, and add purposeful motion plus an animated polar-bear mascot across
every surface (landing, 404, sign-in, sign-out, dashboard, equipment, requests, work orders, rental,
checkout, plans, notifications, technician portal).

## Why
Audit (impeccable `audit`, 2026-11-26): 12/20 "Acceptable". Sameness (white card + blue + system font +
gradient hero + icon-in-circle grid), side-stripe borders, 215 hard-coded hex in 34 files, no focus ring,
no reduced-motion, touch targets < 44px, dashboard shows 1 of 10 units, plan badge overlap.
Screenshots: scratchpad `audit/` (d-*/m-* 24 files).

## Constraints
- Preserve product truth, routes, i18n (es/en), demo adapter, role shells, business behavior.
- Clay only on containers, KPI panels, primary/secondary buttons, hero, dialogs, mascot. Tables, lists,
  forms, filter bars stay FLAT (1px border, solid surface). Never clay on table rows.
- WCAG 2.2 AA: text 4.5:1, control boundaries 3:1 (no shadow-only edges), 3px focus ring + 2px offset,
  status never by color alone. `prefers-reduced-motion` and `prefers-contrast: more` (flat variant).
- Motion only transform/opacity; max 3 shadow layers; no `transition: all`.
- No new heavy deps: Vue `<Transition>/<TransitionGroup>` + CSS first; `motion-v` only if a layout/shared
  element animation truly needs it. Mascot = inline SVG + CSS states (Rive needs an artist-made .riv; out of reach).
- Fonts: Nunito (UI + data, tabular nums) + Fredoka (display only), self-hosted via @fontsource
  (verify OFL at install).
- Testing: node:test exists for src/demo/*.test.mjs (`node --test src/demo/*.test.mjs`); no runner in package.json (`scripts`: dev/build/preview). TDD mode = enabled by config but
  NO RUNNER → disclosed gap. Checks per task: `npm run build`, impeccable `detect`, Playwright screenshot
  pass desktop 1440 + mobile 390 (scratchpad script `audit/shots.mjs`).

## Design system (clay + flat hybrid, "polar")
| Token | Value (verify contrast in T2) | Use |
|---|---|---|
| `--op-bg` | `#EAF4FB` ice | page background |
| `--op-clay-surface` | `#F6FAFD` | clay panels |
| `--op-clay-tint` | `#DCEBF6` | secondary clay, chips bg |
| `--op-primary` | `#1F5F8B` glacier (white text) | primary actions |
| `--op-accent` | `#7FD6C8` mint | decoration only, never text |
| `--op-warning` / `--op-danger` / `--op-success` | `#B26A00` / `#B3261E` / `#1E7A4C` | status (with icon + label) |
| `--op-text` | `#0F2A3D` | body text |
| `--op-clay-1..3` | outer drop + light inset TL + dark inset BR | elevation levels |
| radii | 12 (controls) / 24 (cards) / 32 (hero, dialogs) | |

## Feedback placement rules
| Situation | Pattern | Where |
|---|---|---|
| Temperature drift / compressor fault | Persistent inline alert, `role="alert"`, action "Crear orden de trabajo" | Top of equipment detail + dashboard "Necesita atención" + notifications centre |
| Saved / created / status changed | Toast, auto-dismiss 5s, max 2 lines, with Undo when reversible | Top-right desktop, bottom (above bottom nav) mobile |
| Form validation | Inline under field + summary at top on submit | In form |
| Delete equipment, cancel request, cancel plan, sign out | Confirm dialog, labelled buttons ("Eliminar equipo" / "Conservar"), restate consequence | Centered clay dialog |
| Demo-blocked action (payments, sign-up) | Inline notice in place of the action, not an error toast | In context |
| Load failure | Error state with mascot + Retry | In the failed region |

## Mascot "Osito" — states and placements
Inline SVG component `<osito-mascot :state>`; reduced-motion → static pose, no loop.
| State | Motion | Placement |
|---|---|---|
| `wave` | arm wave once + blink | Landing hero, sign-in panel, sign-out goodbye |
| `idle` | slow breathing (scale 1→1.02, 4s) + random blink | Landing hero after wave, profile |
| `search` | head tilt, magnifier sweep | Empty search/filter results, 404 |
| `sleep` | Zzz float, closed eyes | Empty states (no requests, no notifications, no orders) |
| `alarm` | shiver + ear twitch (short, 2 cycles, then still) | Critical alert banner icon, dashboard "Necesita atención" |
| `celebrate` | hop + sparkle | Checkout success, work order completed, request created |
| `think` | dots bubble | Loading states (replaces spinner on page-level loads) |
| `lost` | looks around, holds map | 404 page |

## Motion map (durations: hover/press 120-180ms, enter/exit 200-280ms, ease-out in / ease-in out)
| Surface | Motion |
|---|---|
| Global | Route fade+8px rise (View Transitions where supported, `<Transition>` fallback); clay press = translateY(1px)+inner shadow deepen; focus ring snap |
| Landing | Hero mascot wave, staggered section reveal on scroll (once), live mini "fleet" demo card with ticking temperature |
| Sign-in | Card enter scale .98→1; mascot covers eyes when password field focused; error shake 1x (reduced: none) |
| Sign-out | Confirm dialog → goodbye screen with wave 1.2s → redirect to landing |
| 404 | Mascot `lost` + "Volver al panel" / "Ir al inicio" |
| Dashboard | KPI count-up on first load only; critical card pulse ring 2 cycles; chart draw-in; list stagger 30ms |
| Equipment list/detail | Card hover lift 2px; filter results TransitionGroup; temperature value tween on update; alert banner slide-down |
| Requests / work orders | Status chip crossfade on change; timeline step fill; drawer slide for detail on desktop |
| Notifications | Unread dot scale-in; mark-read collapse; bell wiggle once on new item |
| Rental / checkout | Step indicator progress; price tween on tier change; success = mascot celebrate + confetti-lite (6 shapes, reduced: none) |
| Plans | Current plan clay "pressed" state; tier toggle slide |
| Technician portal | Bottom nav active pill slide; checklist item check spring; pull-to-refresh mascot |

## Tasks
- [x] **T1 Foundations fixes (P0/P1 a11y)** — global `:focus-visible` ring, reduced-motion block, replace all `transition: all`, 44px targets (equipment edit/delete separated + labelled), language switcher visibility, remove width/height ripple. Skill: impeccable `harden`/`adapt`. Route: delegated writer (many files).
- [x] **T2 Clay token system** — fonts, tokens above, clay shadow levels, OsitoPreset mapping, `prefers-contrast` flat variant, migrate 215 hex → tokens, remove side-stripe/top-stripe borders, kill 85 `!important` where possible. Skill: iredesign-existing-projects + impeccable `colorize`/`typeset`. Route: delegated writer.
- [x] **T3 Osito mascot + feedback kit** — `<osito-mascot>` SVG with 8 states; rebuild shared empty/loading/error states; toast position config; confirm-dialog clay style with labelled buttons; inline alert component. Route: delegated writer.
- [x] **T4 Public surfaces** — landing rewrite (no icon-circle grid, real product story + live fleet card), about, contact, sign-in, sign-out flow, new 404 page. Skill: impeccable new-work (Persuade). Route: delegated writer.
- [x] **T5 Owner core** — dashboard fleet-first ("Necesita atención", KPIs, thresholds on charts, real map placeholder or remove), equipment list/detail/form/analytics. Skill: impeccable `layout`/`distill` (Operate). Route: delegated writer.
- [x] **T6 Requests, work orders, technicians, notifications** — compact scannable cards/table, date formatting, status crossfade. Route: delegated writer.
- [x] **T7 Rental, checkout, plans** — fix plan badge overlap + current-plan action, price colour (not red), checkout steps + success. Route: delegated writer.
- [x] **T8 Technician portal** — keep structure, apply clay, bottom-nav padding fix, checklist motion. Route: delegated writer.
- [x] **T9 Motion polish** — iemil-design-eng pass over all interactions (timing, easing, press states, reduced-motion verification). Route: delegated writer.
- [x] **T10 Re-audit + polish** — impeccable `audit` re-run (target ≥ 17/20), `detect` clean, screenshot pass, impeccable `polish`. Route: delegated verifier.

## Acceptance criteria
- `npm run build` passes; impeccable `detect` shows 0 slop findings on `src`.
- Re-audit ≥ 17/20; no P0/P1 left; all 24 screenshots retaken and reviewed.
- Every surface listed has its motion + mascot placement or an explicit reason why not.

## Delivery
Forecast > 400 authored lines (likely 3-5k). Strategy: `ask-on-risk` → local work-unit commits per task; no remote configured, no PRs.
RDD/native review: assess per commit when available; record outcome per task.

## Progress / evidence
- 2026-11-26: audit + research done; plan approved by user (review consents: user pre-answered "granted").
- T1 done (delegated writer; trigger: 18 files). Evidence: `npm run build` OK (parent re-ran); detect 6 left (side-tab/border-accent → T2); `transition: all` 0; outline:none 2 kept on tabindex=-1 <main>. Open: ~55 decorative `pi` icons not aria-hidden (→ T3), broad reduced-motion hover selectors (→ visual check T2).
- T2 done (delegated writer; 50 files). Evidence: build OK (parent re-ran); detect `[]` (was 6); .vue hex 225→0; !important 85→9 (toast width + reduced-motion); all text pairs ≥4.5:1, UI borders ≥3:1 (scratchpad contrast.mjs); fonts OFL-1.1; screenshots scratchpad t2/. Leftovers: rental filter underline + plan badge (T7), dashboard status dots color-only (T5), Tag/Message/Fieldset full sweep (T10).
- Review T1+T2 (base 35e872b..d8ef65b, medium, granted, lens reliability): APPROVED + acknowledged (authority burned). Reviewed boundary = d8ef65b. Advisory: badge i18n keys (verified present es/en line 706 → false positive); rental dropdown max-height transition snaps (→ fix in T3); palette.js untested (no runner).
- T3 done (delegated writer; 31 files). Evidence: build OK (parent re-ran); detect []; mascot 9 states, 13.3KB, reduced-motion static verified; 7 confirm dialogs relabelled; 49 icons aria-hidden; rental dropdown reveal fixed; screenshots scratchpad t3/ (gallery reviewed by parent). Leftover: inline-alert not yet used in pages; page empty states don't pass mascot=search yet (→ T4-T8).
- Review T3 (base d8ef65b..f92f1bc, medium, granted, reliability): APPROVED + acknowledged. Boundary = f92f1bc. Advisory → fix in T4: error/warn toasts must not clamp nor auto-dismiss (sticky or expandable), guard $toast.add wrapper for missing message; inline-alert label fallback for invalid severity + reset dismissed on content change.
- T4 done (delegated writer; 21 files). Evidence: build OK (parent re-ran); detect []; landing/sign-in/signed-out/404/about/contact/navbar redesigned; real sign-out flow verified login→confirm→/signed-out→/home; no overflow; reduced-motion reveal OK; T3 review advisories fixed. Contact page had no form: added mailto-based form (no backend). Screenshots scratchpad t4/ (parent reviewed landing, sign-in peek, 404).
- Review T4 (base f92f1bc..7f7c271, medium, granted): APPROVED + acknowledged. Boundary = 7f7c271. Fixed inline by parent: sign-in shake re-keyed card and wiped typed credentials → WAAPI shake on ref; contact mailto success now hedged + 'Editar mensaje' keeps text. Deferred: sticky warn toast pile-up cap (T9), /signed-out direct visit while authed (T9).
- T5 done (delegated writer; 28 files). Evidence: build OK + `node --test src/demo/*.test.mjs` 45/45 (parent re-ran; a node:test runner exists for demo/helpers, correcting the 'no runner' note); detect []; fleet-first dashboard (attention alerts, KPIs from EquipmentService/ServiceRequestService, unit selector, banded charts, grouped locations); detail mini chart verified rendered after 4s (parent). Fixed bug: getTemperatureStatus measured both bounds → nearest bound (DR-220 critical→warning). Leftovers: /service-request/new?equipmentId prefill (T6); location-map.component.vue unused (delete in T10 with user OK).
- Review T5 (base 11c690f..c123fc9, medium, granted): APPROVED + acknowledged. Boundary = c123fc9. Advisory → fix first in T6 with node:test RED→GREEN: (1) KPI critical/offline vs unitIssue disagree for powered-off/inactive units; (2) temperatureLevel returns warning on missing/NaN inputs (should be normal/unknown); (3) equipment form blur clears async duplicate-serial error; (4) formatTemp es decimal separator test vs doc mismatch.
- T6 done (delegated writer; 25 files). Evidence: RED 5 pass/2 fail → GREEN; final `node --test` 49/49 + build OK (parent re-ran); detect []; T5 advisories fixed (idle state, NaN→normal, serialServerError, formatTemp doc); requests/provider/create(prefill ?equipmentId)/work orders/technicians/notifications/bell/rating redesigned; screenshots t6/. Parent noted for T9: work-order wizard has large gap under stepper and pale disabled 'Continuar'; demo notification titles in English (seed data).
- Review T6 (base 7df8ad4..be7e689, medium, granted): APPROVED + acknowledged. Boundary = be7e689. Advisory → fix first in T7 (TDD): navbar unread `currentUser?.id || 1` fallback queries another account; markAllAsRead partial failure leaves list stale + no double-click guard; WO timeline maps cancelled/on_hold to step 0 with no flag; formatWhen hour12→hourCycle h23; split OR assertion in fleet-status test; unit tests for unread store.
- T7 done (delegated writer; 28 files). Evidence: RED 53/2 + module-not-found → GREEN 59/59 + build OK (parent re-ran); detect []; T6 advisories fixed; plans (no overlap, current plan pressed, direction-aware CTAs, demo-blocked inline), catalog (flat native selects, neutral clay images), checkout 3 steps + celebrate success, profile meters; screenshots t7/ (parent reviewed plans + success). Parent notes for T9: success page shows redundant toast over navbar (drop toast when inline success shown); confetti overlaps body text; no 'my rentals' route exists; rental-loading-state + location-map unused files (delete with user OK).
- Review T7 (base 15f4dd9..2a45cc4, medium, granted): APPROVED + acknowledged. Boundary = 2a45cc4. Advisory → fix first in T8 (TDD): plans 403 early return may leave buttons disabled (use finally); rental inStock `stock > 0` blocks items with missing stock; checkout `submitted` not reset on equipmentId change; markAllAsRead failed-count untested; notifications page still uses `getCurrentUser()?.id || 1`.
- T8 done (delegated writer; ~26 files). Evidence: RED (module-not-found) → GREEN 69/69 + build OK (parent re-ran); detect []; T7 advisories fixed (isInStock, freshCheckoutState, settleMarkAll, resolveUserId replaced 4 user-id fallbacks; plans finally was already correct, verified in browser); technician portal clay (sliding nav pill, next-order card, checklist 64px + pop, finalize confirm + celebrate). Parent note T9: technician cards still show '25/11/2026, 10:06 p. m.' (use formatWhen); fixed header appears mid-page only in full-page captures (artifact).
- Review T8 (base f84b3fe..302ace0, medium, granted): APPROVED + acknowledged. Boundary = 302ace0. Advisory → T9: equipment-form must guard null ownerId (sign-in toast, no submit) + test; tests for sign-in guards skip submission; checklist optimistic rollback when reload fails.
- T9 done (delegated writer, iemil-driven; 52 files). Evidence: RED 69/1 → GREEN 77/77 + build OK (parent re-ran); detect []; motion tokens (18 durations→3, 8 easings→2), hover-only lifts, press scale .98, View Transitions route fade + fallback, dialog .96→1; reduced-motion getAnimations() = 0 on landing/dashboard/technician; prefers-contrast:more flat; toast gate (dedupe 10s, max 3 sticky); requireUserId guard; checklist rollback; /signed-out redirect when authed; WO wizard gap + disabled hint; checkout toast dropped; dates 24h via formatWhen. Parent reviewed WO wizard shot.
- Review T9 (base caa3d42..e8b972c, medium, granted): APPROVED + acknowledged. Boundary = e8b972c. Parent fixed inline: corrupted bell easing `var(--op-var(--op-ease-in)-out)`. Verified navbar signs out before routing to /signed-out (redirect-order advisory moot there; check technician layout + profile in T10). Advisory → T10: toast-gate sticky slot leak on programmatic removal (add TTL/expiry); WO step-2 priority missing from hint; dismissToast wiring + component guard tests.
- T10 done (delegated auditor+polisher; 15 files). Evidence: RED (module not found) → GREEN 85/85 + build OK + detect [] (parent re-ran). Re-audit (impeccable rubric, separate agent from writers): 12/20 → 19/20 (A11y 4, Perf 3 [chunk warning, detail mini chart renders ~2s], Responsive 4, Theming 4, Integrity 4). Touch targets <44: dashboard 20/9 → 0/0; equipment 47/36 → 10/10 (stretched-link false positives). Console errors 0 on all routes. Remaining P3: English seed notification titles, unused files, signed-out capture mid-transition, landing role list uses thin left rules (parent noted). Screenshots: capturas-rediseno/final.

## Next step
User decides: delete unused location-map.component.vue + rental-loading-state.component.vue; connect to the real GitHub repo (add remote, rebase onto its main, open PR). Optional: chunk splitting for the build-size warning.

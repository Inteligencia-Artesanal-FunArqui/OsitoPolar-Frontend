# OsitoPolar — Backend ↔ Frontend Integration Guide

Owner of the Azure rollout: @stephanoescu
Audience: the person (or coding agent) who operates the Azure subscription and must take the
hardened backend + redesigned frontend to production.

> TL;DR — configure secrets, apply SQL, set env vars, merge deploy branches in order, verify.
> Every step below is required; skipping secrets or SQL makes services crash at startup.

---

## 1. What changed (context)

| Area | Change | Where |
|---|---|---|
| Security | 401 by default, identity from JWT, roles (owner/provider/technician/admin/service), 2FA hardened, internal routes removed from gateway | all `BC-*`, gateway |
| Money/state | Idempotent payments (unique Stripe session ids), `Idempotency-Key` header, state machines (409), optimistic concurrency, consumer inbox dedupe | Subscriptions, ServiceRequest, WorkOrders, Profiles, Notifications |
| Contracts | snake_case enums, paging (`X-Total-Count`), ProblemDetails, `/technician/me/*`, aliases the frontend uses | all services, gateway, frontend |
| Telemetry | Real ingestion (`telemetry_readings`, hourly rollups), readings event, live overview | Analytics, Equipment, Shared.Events |
| ML | ML.NET SSA forecast with confidence band, anomaly detection, FastTree maintenance risk (synthetic labels until real work-order history exists) | Analytics (needs `libiomp5`) |
| Resilience | Polly (retry only idempotent), health `/health/live` `/health/ready`, Ocelot QoS, EF migrations behind a flag | all |
| Frontend | Clay redesign, real-API mode, 2FA flow, forecast/risk/anomaly UI | OsitoPolar-Frontend |

Source of truth docs (repo `OsitoPolar-Infrastructure`, folder `deploy/`):
- `ENVIRONMENT.md` — every env var / secret name per service (names only).
- `SCHEMA-CHANGES.md` — SQL to apply per database, plus the EF migrations baseline procedure.
- `CONTRACTS.md` — frontend call → gateway → service endpoint matrix.

## 2. Repositories and deploy branches

The GitHub Action `OsitoPolar-Infrastructure/.github/workflows/deploy-azure.yml` (cron every ~15 min)
deploys the branch listed in `deploy/services.csv`. **Pushing a deploy branch = production deploy.**

| App | Repo | Deploy branch |
|---|---|---|
| iam-service | BC-IAM | `main` |
| subscriptions-service | BC-Subscriptions | `main` |
| analytics-service | BC-Analytics (`Analytics.API/Analytics.API`) | `main` (base image `aspnet-ml`) |
| profiles / equipment / workorders / servicerequests / notifications | BC-* | `dev` |
| api-gateway | OsitoPolar-Api-Gateway | `dev` (Azure uses `Infrastructure/deploy/ocelot.azure.json`) |
| frontend | OsitoPolar-Frontend | `dev` (Azure Static Web Apps) |
| shared lib | OsitoPolar.Shared.Events | default branch is cloned at HEAD by CI |

All work lives on branch `feat/b8-fixes` (backend repos) and `feat/b8-review-fixes` (frontend),
which contain every earlier feature branch (b0…b8). `main` of every repo already includes it,
**except** the three repos whose `main` is a deploy branch (IAM, Subscriptions, Analytics):
those are merged only in step 5, after Azure is ready.

## 3. Azure prerequisites (do these first)

1. **Rotate leaked secrets.** The repos are public and old `appsettings.json` values remain in git
   history: Stripe keys + webhook secret, JWT secret, MySQL passwords, RabbitMQ password, SMTP password.
2. **Create Container Apps secrets and env vars** exactly as listed in `deploy/ENVIRONMENT.md`.
   Minimum per service:
   - `ConnectionStrings__DefaultConnection` (all 8)
   - `RabbitMQ__Host`, `RabbitMQ__Username`, `RabbitMQ__Password` (all 8)
   - `TokenSettings__Secret` — **same value in all 8**; optional `TokenSettings__Issuer/Audience`
   - IAM: `TokenSettings__AdminUsernames`, `ServiceUrls__*` (incl. `WorkOrdersService`), `Contact__*`,
     `TwoFactor__RequireChallenge=true`
   - Subscriptions: `Stripe__SecretKey`, `Stripe__PublishableKey`, `Stripe__WebhookSecret`,
     `Payments__AllowedRedirectOrigins=https://<frontend-domain>`
   - Equipment: `Payments__AllowedRedirectOrigins`, `ServiceUrls__AnalyticsService`
   - Notifications: `MailerSend__SmtpUsername`, `MailerSend__SmtpPassword`
   - Analytics: `ML__*` (defaults are fine), set `ML__TrainingEnabled=false` on all but one replica
3. **Apply database changes** from `deploy/SCHEMA-CHANGES.md` (run the duplicate-check queries before
   creating unique indexes). Services use `EnsureCreated`, which never alters existing databases.
   Optional: follow the "B6 baseline" section and then set `Database__UseMigrations=true`.
4. **Health probes**: liveness `/health/live`, readiness `/health/ready` on every container app.
5. **Verify RabbitMQ** is reachable from every container app (events credit balances, resolve
   service requests and send notifications).

## 4. Rollout order

1. `OsitoPolar.Shared.Events` → default branch (already merged).
2. `OsitoPolar-Infrastructure` → `main` (already merged: workflow with test gate + `aspnet-ml` base image,
   `ocelot.azure.json`, docs).
3. Dev-deployed services + gateway: merge `main` → `dev` in each (or merge `feat/b8-fixes` → `dev`).
4. IAM, Subscriptions, Analytics: merge `feat/b8-fixes` → `main` (this deploys them).
5. Frontend: merge `main` → `dev` (deploys the SPA built with `VITE_API_BASE_URL` = gateway).
6. Force a full deploy once: Actions → "Deploy to Azure" → Run workflow → services `all`.

Deploy all backend services in the same window: new service-to-service calls carry short-lived
`role=service` tokens that only the new middleware understands.

## 5. Verification checklist

- [ ] Every app: `GET /health/ready` → 200.
- [ ] Sign-in through the frontend; new accounts are forced through 2FA setup (QR) then code step.
- [ ] Owner: dashboard KPIs, forecast band, risk card, anomalies render (needs telemetry; see §6).
- [ ] Create a service request twice with the same `Idempotency-Key` → one row.
- [ ] Provider accepts; work order auto-created; technician completes via `/technician/me/*`;
      service request becomes `resolved`; owner gets a notification (RabbitMQ path).
- [ ] Equipment power toggle persists after reload (`PATCH /equipments/{id}/operations {powerState}`).
- [ ] Unauthenticated call → 401; another user's resource → 403; illegal status change → 409.
- [ ] Stripe checkout redirect works only for `Payments__AllowedRedirectOrigins`.

## 6. Telemetry and ML data

Forecast/risk need recent readings (last ~24 h). Real devices post to
`POST /api/v1/analytics/readings:batch` (idempotent on equipment+metric+timestamp, max 1000 items).
For demos, the simulator `BC-Analytics/tools/TelemetrySimulator` can backfill
(`--mode post --url <gateway>/api/v1` with `TELEMETRY_SERVICE_TOKEN`). Then call
`POST /api/v1/analytics/models/retrain` as admin. The risk model is trained on synthetic labels:
treat it as a signal until real corrective work orders accumulate.

## 7. Local full-stack run (optional, for agents)

Requires podman. Scripts are not in git (they live on the author's machine); the equivalent is:
MySQL 8 + RabbitMQ 3 + each service via `dotnet publish` on `mcr.microsoft.com/dotnet/aspnet:9.0`
(Analytics on `deploy/base-images/aspnet-ml.Dockerfile`), env vars from `ENVIRONMENT.md`, gateway with
`ocelot.azure.json` hosts replaced by `localhost:<port>`, frontend `VITE_API_BASE_URL=http://127.0.0.1:<gateway>/api/v1 npm run dev`.

## 8. Known open items

- Risk-card recommended action and factor names are English strings from the backend (needs i18n codes).
- Equipment optimal range / setpoint cannot be edited via the API (only via DB today).
- Rental drafts/contracts/payments have no backend (UI shows "Disponible próximamente" in real mode).
- MassTransit EF outbox not adopted (publish-after-save + consumer dedupe instead).

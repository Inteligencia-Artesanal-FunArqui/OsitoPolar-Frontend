# OsitoPolar frontend (Vue 3 + Vite + PrimeVue)

## Environment

Vite reads `VITE_*` variables at build time (they end up in the public bundle, so never put secrets here). Copy `.env.example` to `.env.local`.

| Variable | Purpose | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Gateway base URL including the version prefix. Every service calls `/<resource>` relative to it. | `https://api.example.com/api/v1` (dev default `http://localhost:8080/api/v1`) |
| `VITE_DEMO_MODE` | `true` swaps the HTTP layer for the local mock adapter (see [DEMO.md](DEMO.md)); anything else talks to the real gateway. Never enable it in a real deployment. | `true` / unset |
| `VITE_ADMIN_KEY` | UI-only gate in front of the sign-up form. It is shipped in the bundle, so it is not a secret. | any string |

```sh
npm ci --ignore-scripts
npm run dev                         # real gateway at VITE_API_BASE_URL
VITE_DEMO_MODE=true npm run dev     # demo data, no backend
node --test src/demo/*.test.mjs     # contract mappers + demo adapter
npm run build
```

## API contract

The backend contract lives in the infrastructure repo (`deploy/CONTRACTS.md`). The frontend follows it in real mode and the demo adapter serves the same canonical paths and shapes, so both modes share one contract:

- Statuses are snake_case (`in_progress`, `on_hold`); transitions the backend forbids are not offered (`src/shared/status-transitions.js`).
- Lists send `?page=&pageSize=` (max 200) and read the total from `X-Total-Count`; long lists show "Cargar más".
- Errors are `application/problem+json`: `src/shared/http.instance.js` parses them once (`error.problem`), 401 signs out and redirects to `/sign-in?redirect=`, 409 on writes warns and refetches, 429 shows `Retry-After`.
- Creating or charging calls (service request, rental checkout, checkout sessions) send an `Idempotency-Key` that is reused when the same submission is retried.
- Not in the backend yet (rental drafts, contracts, rental payments, resolving a service request from the provider screen): hidden or disabled in real mode with a "Disponible próximamente" notice, still simulated in demo mode (`src/shared/capabilities.js`).

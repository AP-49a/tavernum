# External & Internal Integrations

**Analysis date:** 2026-12-15
**Repository:** `tavernum`

This document describes all active data stores, authentication and security boundaries, development/test mocking infrastructure, cross-app navigation contracts, environment configuration, and planned external services.

---

## 1. PostgreSQL & Prisma Integration

- **Database Engine:** PostgreSQL 17 (`postgres:17-alpine` in [compose.yaml](compose.yaml)), bound to `127.0.0.1:5432` by default.
- **Connection Layer ([backend/src/database/database.ts](backend/src/database/database.ts)):**
  - Global NestJS `DatabaseModule` exports `Database`, extending the generated `PrismaClient` (`backend/src/generated/prisma/client`).
  - Uses `@prisma/adapter-pg` (`new PrismaPg({ connectionString: config().DATABASE_URL })`).
  - Connects on module initialization (`onModuleInit`) and disconnects cleanly on shutdown (`onModuleDestroy` with `app.enableShutdownHooks()` in [backend/src/main.ts](backend/src/main.ts)).
- **Health Check ([backend/src/app.module.ts](backend/src/app.module.ts)):**
  - `GET /api/v1/health` executes `SELECT 1` via `$queryRaw` and returns `{ status: "ok" }` or `503 ServiceUnavailableException("Database unavailable.")`.
- **Error Mapping ([backend/src/database/database-errors.ts](backend/src/database/database-errors.ts)):**
  - Global `DatabaseErrors` exception filter catches `Prisma.PrismaClientKnownRequestError`:
    - `P2002` (unique violation) → `409 ConflictException`
    - `P2025` (missing record) → `404 NotFoundException`
    - `P2003` (foreign key violation) → `422 UnprocessableEntityException`
- **Multi-Tenant Isolation:**
  - `Membership` enforces `[userId, organizationId]` primary key and composite foreign keys referencing `[organizationId, id]` on `Employee` and `Department` ([backend/prisma/schema.prisma](backend/prisma/schema.prisma)).
  - Server resolves `userId` from the session cookie and checks organization membership on every workspace/employee call; manager reads are scoped to their `departmentId`.

---

## 2. Authentication, Sessions & HTTP Security

### Backend Session & Auth Flow ([backend/src/auth/sessions.ts](backend/src/auth/sessions.ts), [backend/src/auth/auth.service.ts](backend/src/auth/auth.service.ts), [backend/src/auth/auth.module.ts](backend/src/auth/auth.module.ts))
- **Password Hashing:** Argon2id via `@node-rs/argon2` (`memoryCost: 19_456`, `timeCost: 2`, `parallelism: 1`). Unknown email logins verify against a precomputed `dummyHash` to reduce timing side channels.
- **Server-Side Session Store:**
  - `randomBytes(32).toString("base64url")` (43-character token validated by `/^[A-Za-z0-9_-]{43}$/`).
  - Stored in PostgreSQL `Session` table as a SHA-256 hex `tokenHash`, with a 7-day TTL (`7 * 24 * 60 * 60 * 1000`).
  - `Sessions.issue()` rotates sessions by deleting any existing cookie token before creating a new session row inside the transaction.
  - `Sessions.revoke()` deletes the DB session row and clears the cookie on `POST /api/v1/auth/logout`.
- **Session Cookie:**
  - Name: `tavernum_session`
  - Attributes: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure: config().secureCookie` (`COOKIE_SECURE`, required `true` when `NODE_ENV=production`).
- **CSRF Protection:**
  - Derived token: `HMAC-SHA256(key=sessionToken, data="tavernum:csrf:v1")` encoded as `base64url`.
  - Issued in the `X-CSRF-Token` response header on `register`, `login`, and `GET /auth/session`.
  - Verified with `crypto.timingSafeEqual` inside `SessionGuard` on all non-`GET`/`HEAD`/`OPTIONS` requests.
- **HTTP Hardening ([backend/src/main.ts](backend/src/main.ts), [backend/src/app.module.ts](backend/src/app.module.ts)):**
  - Global prefix `/api/v1`.
  - `helmet()` security headers and `Cache-Control: no-store` on all responses.
  - Strict mutating-request `Origin` header allowlist check (`403` if an `Origin` header is present on non-GET/HEAD/OPTIONS and not in `FRONTEND_ORIGINS`).
  - Credentialed CORS (`origin: env.origins`, `credentials: true`, `exposedHeaders: ["X-CSRF-Token"]`).
  - JSON body parser limited to `32kb`.
  - In-memory rate limiting via `@nestjs/throttler`: global `300` req/60s, `POST /auth/register` `8` req/60s, `POST /auth/login` `12` req/60s.
  - Proxy support via `TRUST_PROXY_HOPS` (`app.set("trust proxy", ...)`).
- **OpenAPI Documentation ([backend/src/main.ts](backend/src/main.ts)):**
  - Enabled when `NODE_ENV !== "production"` via `SwaggerModule.setup("docs", ...)` (`/docs` and `/docs-json`), using `zod.toJSONSchema` in `@BodySchema` ([backend/src/validation.ts](backend/src/validation.ts)) and cookie auth scheme `tavernum_session`.

### Frontend API Client ([frontend/src/services/api-client.ts](frontend/src/services/api-client.ts), [frontend/src/services/queries.ts](frontend/src/services/queries.ts))
- Base URL: `import.meta.env.VITE_API_URL` normalized without trailing slashes, defaulting to `/api/v1`.
- Sends `credentials: 'include'`, `Accept: application/json`, and `AbortSignal`.
- Captures `X-CSRF-Token` from responses in a module-scoped variable (`csrfToken`) and attaches it on `POST`/`PATCH` calls; cleared on sign-out (`clearCsrfToken()`). Never stores tokens or employee/payroll records in `localStorage`.
- TanStack Query ([frontend/src/app/query-client.ts](frontend/src/app/query-client.ts)) resets `['session']` to `null` globally on `401` errors from non-session queries and namespaces tenant cache keys under `['tenant', organizationId, ...]`.

---

## 3. Connected API vs. MSW Mock Service Worker

### Live Backend Endpoints (Implemented)
| Area | Endpoints under `/api/v1` | Source |
| --- | --- | --- |
| Health | `GET /health` | [backend/src/app.module.ts](backend/src/app.module.ts) |
| Sessions | `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout` | [backend/src/auth/auth.module.ts](backend/src/auth/auth.module.ts) |
| Workspace | `GET /organizations/:organizationId`, `POST /organizations/:organizationId/onboarding`, `GET /organizations/:organizationId/summary`, `GET` & `POST /organizations/:organizationId/departments` | [backend/src/workspace/workspace.module.ts](backend/src/workspace/workspace.module.ts) |
| Employees | `GET` & `POST /organizations/:organizationId/employees`, `GET` & `PATCH /organizations/:organizationId/employees/:employeeId` | [backend/src/employees/employee.module.ts](backend/src/employees/employee.module.ts) |

### MSW Mock Infrastructure (`frontend/src/mocks/`)
- **Activation Gate ([frontend/src/services/mode.ts](frontend/src/services/mode.ts), [frontend/src/main.tsx](frontend/src/main.tsx)):**
  - `demoEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true'`.
  - Production builds never start MSW or fall back to mock data.
  - When `demoEnabled` is `true`, `frontend/src/main.tsx` dynamically imports `./mocks/browser` (`setupWorker(...handlers)`) and starts it with `onUnhandledRequest: 'bypass'` and `serviceWorker: { url: '/mockServiceWorker.js' }`.
- **Dev Worker Serving ([frontend/vite.config.ts](frontend/vite.config.ts)):**
  - Custom Vite plugin `tavernum-demo-worker` (`apply: 'serve'`) intercepts `/mockServiceWorker.js` and streams [frontend/src/mocks/mockServiceWorker.js](frontend/src/mocks/mockServiceWorker.js).
- **Route Gating ([frontend/src/app/App.tsx](frontend/src/app/App.tsx)):**
  - Connected mode exposes `/workspace/:organizationId/dashboard`, `employees/*`, and `departments/*`.
  - Routes for `attendance/*`, `shifts/*`, `leave/*`, `payroll/*`, `reports/*`, `notifications`, `settings/*`, and `help` are conditionally mounted only when `demoEnabled` is `true`.
- **Simulated Endpoints ([frontend/src/mocks/handlers.ts](frontend/src/mocks/handlers.ts)):**
  - Mirrors all live endpoints plus in-memory simulation for `/auth/profile`, `/auth/:action` (`forgot-password`, `reset-password`, `verify-email`, `invite` with `demo-token`), `GET /admin/overview`, `PATCH /organizations/:org`, `POST /organizations/:org/attendance/check`, and generic `GET`/`POST`/`PATCH` over `attendance`, `corrections`, `shifts`, `templates`, `leave`, `balances`, `holidays`, `payroll`, `payslips`, and `notifications`.
  - Demo fixtures ([frontend/src/mocks/fixtures.ts](frontend/src/mocks/fixtures.ts)) seed two tenants (`juniper`, `saffron`) and four demo accounts (`owner@tavernum.test`, `manager@tavernum.test`, `employee@tavernum.test`, `admin@tavernum.test`, password `Demo12345!`).
- **Automated Testing Usage:**
  - Vitest integration suite ([frontend/tests/integration/mock-api.test.ts](frontend/tests/integration/mock-api.test.ts)) uses `msw/node` (`setupServer(...handlers)`) with `onUnhandledRequest: 'error'` and `VITE_API_URL: 'http://tavernum.test/api/v1'` ([frontend/vitest.config.ts](frontend/vitest.config.ts)).
  - Playwright E2E ([frontend/playwright.config.ts](frontend/playwright.config.ts)) starts Vite in `--mode e2e` on port `5184` with `VITE_ENABLE_MOCKS=true`.
  - Playwright live E2E ([frontend/playwright.live.config.ts](frontend/playwright.live.config.ts)) starts Vite in `--mode live-test` on port `5185` with `VITE_ENABLE_MOCKS=false` and `BACKEND_PROXY_TARGET` pointing to `TAVERNUM_TEST_API_ORIGIN || 'http://127.0.0.1:3000'`.

---

## 4. Ports, URLs, Proxy & Docker Compose Topology

| Service | Default Local Port | Test Port | Configuration / Notes |
| --- | --- | --- | --- |
| Landing page (`@tavernum/landing-page`) | `5173` (`strictPort: true`) | — | [landing-page/vite.config.ts](landing-page/vite.config.ts) |
| Frontend (`@tavernum/frontend`) | `5174` (`strictPort: true`) | `5184` (MSW E2E), `5185` (live E2E) | [frontend/vite.config.ts](frontend/vite.config.ts), Playwright configs |
| Backend API (`@tavernum/backend`) | `3000` (`127.0.0.1`) | `3100` (isolated test DB run) | [backend/src/config.ts](backend/src/config.ts), [backend/README.md](backend/README.md) |
| PostgreSQL (`db` in Compose) | `5432` (`127.0.0.1`) | `55432` (`tavernum-test` project) | [compose.yaml](compose.yaml), [backend/README.md](backend/README.md) |

### Vite Same-Origin API Proxy ([frontend/vite.config.ts](frontend/vite.config.ts))
- Both `server` and `preview` configure:
  ```ts
  { '/api/v1': env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:3000' }
  ```
- Keeps frontend API requests same-origin (`http://localhost:5174/api/v1/...`) during local development so `SameSite=Lax` cookies work without cross-origin cookie complications.

### Docker Compose ([compose.yaml](compose.yaml))
- `db` runs by default (`docker compose up -d --wait db`).
- `api` is gated under `profiles: [api]` (`docker compose --profile api up -d api`), binds `HOST=0.0.0.0`, `PORT=3000`, waits on `db` `service_healthy`, and connects via `TAVERNUM_CONTAINER_DATABASE_URL` (default `postgresql://tavernum:tavernum_local@db:5432/tavernum`).

---

## 5. Environment Variables

### Root / Docker Compose ([.env.example](.env.example), [compose.yaml](compose.yaml))
| Variable | Default | Purpose |
| --- | --- | --- |
| `POSTGRES_USER` | `tavernum` | Compose PostgreSQL user |
| `POSTGRES_PASSWORD` | `tavernum_local` | Compose PostgreSQL password |
| `POSTGRES_DB` | `tavernum` | Compose PostgreSQL database name |
| `POSTGRES_PORT` | `5432` | Host port mapped to container `5432` |
| `TAVERNUM_CONTAINER_DATABASE_URL` | `postgresql://tavernum:tavernum_local@db:5432/tavernum` | Override DB URL for Compose `api` service |

### Backend ([backend/.env.example](backend/.env.example), validated in [backend/src/config.ts](backend/src/config.ts))
| Variable | Default / Validation | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Required `postgres://` or `postgresql://` URL | PostgreSQL connection string for Prisma & `@prisma/adapter-pg` |
| `HOST` | `127.0.0.1` | NestJS bind address |
| `PORT` | `3000` (`1`–`65535`) | NestJS HTTP port |
| `FRONTEND_ORIGINS` | `http://localhost:5174,http://127.0.0.1:5174` | Comma-separated exact HTTP/HTTPS origins for CORS & Origin checks |
| `COOKIE_SECURE` | `NODE_ENV === "production"` (boolean) | Sets `Secure` flag on `tavernum_session`; must be `true` in production |
| `TRUST_PROXY_HOPS` | `0` (`0`–`10`) | Express `trust proxy` hop count behind reverse proxies |
| `NODE_ENV` | `development` (`development \| test \| production`) | Controls Swagger exposure and `COOKIE_SECURE` enforcement |

### Frontend ([frontend/.env.example](frontend/.env.example))
| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_MARKETING_URL` | `http://localhost:5173` | Public landing page origin for cross-app links |
| `VITE_API_URL` | `/api/v1` | Versioned API base path or origin |
| `BACKEND_PROXY_TARGET` | `http://127.0.0.1:3000` | Vite dev/preview proxy target for `/api/v1` (server-side only, not prefixed with `VITE_`) |
| `VITE_ENABLE_MOCKS` | `false` | Enables MSW in development builds (`import.meta.env.DEV` only) |

*(Note: `frontend/.env.local` exists locally and is gitignored via [.gitignore](.gitignore).)*

### Landing Page ([landing-page/.env.example](landing-page/.env.example))
| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_APP_URL` | `http://localhost:5174` | Target origin for login, registration, and legacy account redirects |

### Test Runners ([backend/test/api.test.cjs](backend/test/api.test.cjs), [frontend/playwright.config.ts](frontend/playwright.config.ts), [frontend/playwright.live.config.ts](frontend/playwright.live.config.ts))
- `TAVERNUM_TEST_API_URL`: Required `/api/v1` URL for `backend/test/api.test.cjs`.
- `TAVERNUM_TEST_API_ORIGIN`: API origin forwarded to `BACKEND_PROXY_TARGET` during `test:live`.
- `TAVERNUM_BROWSER_CHANNEL`: Optional Playwright browser channel override (e.g. `msedge`).

---

## 6. Cross-App Navigation Contracts

- **Landing Page → Frontend ([landing-page/src/account-links.ts](landing-page/src/account-links.ts)):**
  - `accountUrl(path)` resolves `new URL(path, import.meta.env.VITE_APP_URL || 'http://localhost:5174').href`.
  - Used by `AccountCta` ([landing-page/src/components/AccountCta.tsx](landing-page/src/components/AccountCta.tsx)) to link `/register` (carrying `?plan=...` from pricing cards), top-bar `Log in` links (`/login`), and legacy path redirects (`/login`, `/register`, `/forgot-password`, `/onboarding`) via `window.location.replace()` in [landing-page/src/App.tsx](landing-page/src/App.tsx).
- **Frontend → Landing Page ([frontend/src/marketing-links.ts](frontend/src/marketing-links.ts)):**
  - `marketingUrl(path)` resolves `new URL(path, import.meta.env.VITE_MARKETING_URL || 'http://localhost:5173').href`.
  - Used in [frontend/src/layouts/AuthLayout.tsx](frontend/src/layouts/AuthLayout.tsx) for the brand logo link and `"Back to Tavernum"` navigation link.

---

## 7. External & Third-Party Integrations (Current vs. Planned)

- **Current state:** No third-party cloud APIs, email providers, payment gateways, object storage, or external auth providers are wired in runtime code. Email recovery, email verification, employee invitations, and payroll runs are either stubbed in MSW (`demo-token`) or stored as pending DB records without outbound delivery ([backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md)).
- **Planned integrations documented in [docs/Tavernum_Tech_Stack.md](docs/Tavernum_Tech_Stack.md):**
  - **Hosting & DB:** Cloudflare Pages (separate projects for `landing-page` and `frontend`), Render (Dockerized `backend`), Neon (managed PostgreSQL).
  - **Optional future services:** Upstash Redis + BullMQ (background jobs/sessions), Cloudflare R2 (private document storage via short-lived signed URLs), Resend (transactional email), Razorpay (subscription billing), Sentry (error monitoring), Socket.IO (real-time notifications).

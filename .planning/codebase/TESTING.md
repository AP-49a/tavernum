# Testing Architecture & Coverage

## Test Frameworks

| Package | Layer | Runner / Libraries | Config / Entry |
| --- | --- | --- | --- |
| `backend` | API integration | Node.js built-in test runner (`node --test`), `node:assert/strict`, native `fetch` | `backend/test/api.test.cjs` |
| `frontend` | Unit & component/API integration | Vitest (`^5.1.2`), `@testing-library/react` (`^16.3.3`), `@testing-library/user-event` (`^14.6.15`), `@testing-library/jest-dom` (`^8.0.0`), `jsdom` (`^31.3.0`), `msw/node` (`^2.10.0`) | `frontend/vitest.config.ts` |
| `frontend` | Mocked E2E | Playwright (`@playwright/test` `^1.66.0`) + MSW browser worker | `frontend/playwright.config.ts` |
| `frontend` | Live E2E (PostgreSQL) | Playwright (`@playwright/test` `^1.66.0`) against real NestJS API | `frontend/playwright.live.config.ts` |
| `landing-page` | — | None configured | — |
| `packages/ui` | — | None configured | — |

## Test Configurations

- **Vitest (`frontend/vitest.config.ts`)**:
  - Uses `@vitejs/plugin-react`.
  - Includes `tests/unit/**/*.{test,spec}.ts` and `tests/integration/**/*.{test,spec}.{ts,tsx}`.
  - Sets `env: { VITE_API_URL: 'http://tavernum.test/api/v1' }`.
  - There is no global Vitest setup file; DOM tests declare `/** @vitest-environment jsdom */` and import `@testing-library/jest-dom/vitest` directly (`frontend/tests/integration/editor.test.tsx`).
- **Playwright Mock E2E (`frontend/playwright.config.ts`)**:
  - `testDir: 'tests/e2e'`, `timeout: 30_000`, `fullyParallel: true`, Desktop Chrome with `reducedMotion: 'reduce'`, optional `TAVERNUM_BROWSER_CHANNEL` (e.g., `msedge`).
  - Launches `webServer`: `pnpm dev --mode e2e --port 5184 --bypass-lock` on `http://localhost:5184` with `VITE_ENABLE_MOCKS: 'true'` and `VITE_API_URL: '/api/v1'`.
- **Playwright Live E2E (`frontend/playwright.live.config.ts`)**:
  - `testDir: 'tests/live'`, `timeout: 45_000`, Desktop Chrome with `reducedMotion: 'reduce'`, optional `TAVERNUM_BROWSER_CHANNEL`.
  - Launches `webServer`: `pnpm dev --mode live-test --port 5185 --bypass-lock` on `http://localhost:5185` with `VITE_ENABLE_MOCKS: 'false'`, `VITE_API_URL: '/api/v1'`, and `BACKEND_PROXY_TARGET: process.env.TAVERNUM_TEST_API_ORIGIN || 'http://127.0.0.1:3000'`.
- **Vite Test-Mode Isolation (`frontend/vite.config.ts`)**:
  - Sets isolated `cacheDir` (`node_modules/.vite-e2e` / `node_modules/.vite-live-test`) for `e2e` and `live-test` modes, serves `src/mocks/mockServiceWorker.js` at `/mockServiceWorker.js` during `vite` serve, and proxies `/api/v1` to `BACKEND_PROXY_TARGET`.

## Mock vs. Live Test Modes

- **Mock Mode (`VITE_ENABLE_MOCKS=true` in `DEV`)**:
  - Controlled by `demoEnabled` in `frontend/src/services/mode.ts` (`import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true'`).
  - Vitest (`frontend/tests/integration/mock-api.test.ts`) uses `setupServer(...handlers)` from `msw/node` with `onUnhandledRequest: 'error'`.
  - Playwright E2E (`frontend/tests/e2e/workflows.spec.ts`) boots the MSW browser worker (`frontend/src/mocks/browser.ts`) in `frontend/src/main.tsx`. Handlers (`frontend/src/mocks/handlers.ts`) and sample records (`frontend/src/mocks/fixtures.ts`) simulate the full product surface (including attendance, shifts, leave, payroll, employee portal, and platform admin) in memory.
- **Live Mode (`VITE_ENABLE_MOCKS=false`)**:
  - Used by `backend/test/api.test.cjs` and `frontend/tests/live/workspace.spec.ts` against a running NestJS API and PostgreSQL database (isolated via `compose.yaml` with `POSTGRES_PORT=55432` and `POSTGRES_DB=tavernum_test`).
  - Only backed API areas (sessions, onboarding, organization summary, departments, employees) are active in live mode; demo-only routes are omitted from `AppRouter` when `demoEnabled` is `false`.
  - Tests generate UUID-tagged organizations/emails so they can run against a persistent test database without resetting state between runs.

## Existing Test Files

- **`backend/test/api.test.cjs` (210 lines)**:
  - Defines a `Browser` fetch wrapper that tracks `HttpOnly; SameSite=Lax` session cookies and `X-CSRF-Token` headers.
  - Tests `/health`, unauthenticated `GET /auth/session` (`401`), owner registration (`201`), pre-onboarding access block (`409`), missing `X-CSRF-Token` (`403`), untrusted `Origin` (`403`), idempotent onboarding (`201`), department creation, duplicate registration (`409`), invalid login (`401`), invalid employee date (`400`), employee CRUD/duplicate (`409`)/search/pagination/summary count, cross-tenant `403`/`404`/`422` isolation against a second registered owner, employee archival/filtering, logout token revocation (`204` then `401`), and persistence across re-login.
- **`frontend/tests/unit/domain.test.ts` (69 lines)**:
  - Verifies date/time/currency utilities in `frontend/src/utils/format.ts` (`addDays`, `formatDate`, `localTimestamp`, `localClock`, `workingTime`, `money` with Indian rupee grouping), capability/routing helpers in `frontend/src/utils/permissions.ts` (`can`, `membershipHome`), and `authSchema('register')` in `frontend/src/features/auth/schema.ts`.
- **`frontend/tests/integration/editor.test.tsx` (20 lines)**:
  - Tests `Editor` (`frontend/src/components/Editor.tsx`) in `jsdom`: blocks empty submission with visible error (`'Enter or select work email.'`), then validates and passes trimmed values to `submit`.
- **`frontend/tests/integration/mock-api.test.ts` (73 lines)**:
  - Tests `api-client.ts` against `mocks/handlers.ts` via MSW Node server: manager department scoping (`ops`) & `403` on payroll/unowned tenant, owner multi-workspace isolation (`JUN-` vs `SAF-`) & `422` on unreviewed payroll approval, employee duplicate check-in (`409`), single-employee payslip scoping, logout `401` expiry, and leave approval side-effects on leave balances and notifications.
- **`frontend/tests/e2e/workflows.spec.ts` (161 lines)**:
  - 8 Playwright E2E scenarios in MSW demo mode: owner registration + 5-step onboarding; employee creation + shift creation/publishing + leave approval; payroll attendance/totals review + exception note + approval + payslip generation; mobile (`360x800`) employee check-in/out + role guard block; manager payroll/tenant denial + sign-out; expired invite link alert; attendance department filtering & modal edit; and platform admin directory access + workspace denial.
- **`frontend/tests/live/workspace.spec.ts` (65 lines)**:
  - End-to-end PostgreSQL verification: registers a unique owner, completes onboarding, reloads the page to confirm cookie session survival, creates/edits/archives an employee, signs out, verifies redirect to `/login` on protected profile URL, signs back in, and verifies persisted employee edits under the `Archived` filter.

## Running Tests

### Root & Frontend Commands

```sh
# Root workspace test script (runs Vitest in @tavernum/frontend; backend uses test:integration)
pnpm test

# Frontend unit & integration tests (Vitest)
pnpm --filter @tavernum/frontend test

# Frontend mocked Playwright E2E (starts Vite on port 5184 with MSW)
pnpm --filter @tavernum/frontend exec playwright install chromium
pnpm --filter @tavernum/frontend test:e2e

# Quality gates
pnpm lint
pnpm typecheck
pnpm build
```

### Backend & Live E2E against Isolated PostgreSQL

Start an isolated PostgreSQL container and API instance (from `backend/README.md`, PowerShell):

```powershell
$env:POSTGRES_PORT = '55432'
$env:POSTGRES_DB = 'tavernum_test'
docker compose -p tavernum-test up -d --wait db
$env:DATABASE_URL = 'postgresql://tavernum:tavernum_local@127.0.0.1:55432/tavernum_test'
$env:PORT = '3100'
$env:NODE_ENV = 'test'
$env:FRONTEND_ORIGINS = 'http://localhost:5185'
pnpm --filter @tavernum/backend db:deploy
pnpm --filter @tavernum/backend build
pnpm --filter @tavernum/backend start
```

Run backend API integration tests and frontend live Playwright suite:

```powershell
$env:TAVERNUM_TEST_API_URL = 'http://127.0.0.1:3100/api/v1'
$env:TAVERNUM_TEST_API_ORIGIN = 'http://127.0.0.1:3100'
pnpm --filter @tavernum/backend test:integration
pnpm --filter @tavernum/frontend test:live
```

Set `TAVERNUM_BROWSER_CHANNEL=msedge` to run Playwright against an installed Microsoft Edge binary.

## Coverage & Gaps

- **No coverage instrumentation**: Neither Vitest nor Node's test runner has coverage reporting (`v8`/`c8`) or thresholds configured.
- **Root `pnpm test` blind spot**: Root `pnpm test` (`pnpm --recursive run test`) only executes `@tavernum/frontend`'s `vitest run`; `@tavernum/backend` uses `test:integration` (which requires a running DB/API) and is skipped by `pnpm test`.
- **No backend unit tests**: `backend/src/` modules (`auth.service.ts`, `sessions.ts`, `workspace.service.ts`, `employee.service.ts`, `validation.ts`, `config.ts`, `database-errors.ts`) have no isolated unit tests; all backend verification lives in `backend/test/api.test.cjs`.
- **Untested backend RBAC roles & edge paths**: `backend/test/api.test.cjs` tests owner registration, onboarding, and cross-tenant owner isolation, but does not yet test manager-role department scoping (`member.role === "manager"` in `employee.service.ts` / `workspace.service.ts`), `POST /organizations/:organizationId/departments`, or rate-limiting (`@Throttle`).
- **Limited frontend component integration tests**: `frontend/tests/integration/` covers only `Editor.tsx` and `api-client.ts` + MSW. Feature views (`Auth.tsx`, `Onboarding.tsx`, `Employees.tsx`, `Payroll.tsx`, `Shifts.tsx`, `Shell.tsx`, `guards.tsx`, `Modal` focus management) rely on Playwright E2E tests.
- **Unverified packages & missing CI**: `landing-page/` and `packages/ui/` have no automated tests (and `landing-page/` has no ESLint script). No `.github/workflows/` CI pipeline is present in the repository yet.

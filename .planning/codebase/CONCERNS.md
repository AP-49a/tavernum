# Codebase Concerns and Technical Debt

**Mapped:** 2026-12-15  
**Scope:** Full monorepo analysis across `backend/`, `frontend/`, `landing-page/`, `packages/ui/`, `docs/`, and root operational files.

---

## 1. Mock-Only vs. Live Backend Feature Parity

The frontend currently operates in two distinct modes controlled by `demoEnabled` in `frontend/src/services/mode.ts` (`import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true'`). Only a narrow vertical slice is backed by PostgreSQL and NestJS; most workforce modules exist only in MSW handlers (`frontend/src/mocks/handlers.ts`).

### Implemented Live Backend Endpoints (`backend/src/`)
- **Health:** `GET /api/v1/health` (`HealthController.health` in `backend/src/app.module.ts`)
- **Auth/Sessions (`AuthController` in `backend/src/auth/auth.module.ts`):** `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout`
- **Workspace (`WorkspaceController` in `backend/src/workspace/workspace.module.ts`):** `GET /organizations/:organizationId`, `POST /organizations/:organizationId/onboarding`, `GET /organizations/:organizationId/summary`, `GET /organizations/:organizationId/departments`, `POST /organizations/:organizationId/departments`
- **Employees (`EmployeeController` in `backend/src/employees/employee.module.ts`):** `GET /organizations/:organizationId/employees`, `GET /organizations/:organizationId/employees/:employeeId`, `POST /organizations/:organizationId/employees`, `PATCH /organizations/:organizationId/employees/:employeeId`

### Mock-Only Endpoints (`frontend/src/mocks/handlers.ts`) Missing from `backend/`
- **Auth & Invitations:** `POST /auth/profile`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/invite`. When `!demoEnabled`, `frontend/src/features/auth/Auth.tsx` replaces these flows with a static notice (`"Email recovery and invitations are available in the development demo"`).
- **Organization Settings Update:** `PATCH /organizations/:org` (used by `Settings` in `frontend/src/features/workspace/WorkspaceTools.tsx`) has no live controller handler.
- **Platform Admin:** `GET /admin/overview` (used by `PlatformAdmin` in `frontend/src/features/platform-admin/PlatformAdmin.tsx`) has no backend implementation; `AuthService.sessionFor` (`backend/src/auth/auth.service.ts`) hardcodes `platformAdmin: false`.
- **Employee Check-in/out:** `POST /organizations/:org/attendance/check` (used by `PersonalAttendance` in `frontend/src/features/employee-portal/EmployeePortal.tsx`).
- **Generic Resource CRUD (`frontend/src/services/queries.ts` `useResource` / `useResourceWrite`):** `attendance`, `corrections`, `shifts`, `templates`, `leave`, `balances`, `holidays` (aside from onboarding insert), `payroll`, `payslips`, and `notifications` exist only in `handlers.ts` and `frontend/src/mocks/fixtures.ts`.

### Feature & Route Mismatches in `frontend/`
- **Gated Workspace Routes (`frontend/src/app/App.tsx`, `frontend/src/layouts/Shell.tsx`):** `attendance/*`, `shifts/*`, `leave/*`, `payroll/*`, `reports/*`, `notifications`, `settings/*`, and `help` are conditionally mounted only when `demoEnabled` is `true`. In `Shell.tsx`, `workspaceNav.slice(0, 2)` hides Operations, Finance & insights, and Administration, and `TenantNotifications` is hidden when `!demoEnabled`.
- **Stubbed Live Dashboard (`backend/src/workspace/workspace.service.ts` vs `frontend/src/features/workspace/DashboardPage.tsx`):** `WorkspaceService.summary` returns hardcoded zeros/empty arrays for `current` (`present: 0, absent: 0, leave: 0`), `week: []`, `shifts: []`, `approvals: 0`, and `activity: []`. `DashboardPage.tsx` branches on `!demoEnabled` to render a 3-panel fallback (`People`, `Departments`, `Upcoming holidays`) instead of metrics and charts.
- **Ungated Routes Without Live Backend Support (`frontend/src/app/App.tsx`):** `/employee/*` (`EmployeePortal`) and `/admin/*` (`PlatformAdmin`) remain mounted even when `!demoEnabled`, despite having no live backend endpoints or user/membership provisioning flows for `employee` or `admin` accounts.
- **Department Updates & Employee Invites:** `WorkspaceController` has no `PATCH` or `DELETE` for departments, and `WorkspaceService.onboard` creates an `Invited` employee row (`code: 'INV-...'`) with no email delivery or token-based account linking to create a `User` + `Membership`.
- **Client-Side Department Headcounts (`frontend/src/features/employees/Departments.tsx`):** Counts active employees by fetching `useResource(member.organizationId, 'employees')` and filtering in the browser instead of reading server-aggregated counts.

---

## 2. Architecture & Documentation Divergences

Comparison against `docs/Tavernum_Tech_Stack.md` and `docs/Tavernum_Frontend_Architecture.md`:

- **Missing Workspace Packages (`packages/`):** Docs specify `packages/ui`, `packages/types`, `packages/validation`, and `packages/config`. Only `packages/ui` exists. Zod schemas (`backend/src/auth/auth-input.ts`, `backend/src/employees/employee-input.ts`, `backend/src/workspace/workspace-input.ts` vs. `frontend/src/features/auth/schema.ts`, `frontend/src/components/Editor.tsx`) and API contracts (`frontend/src/services/contracts.ts`) are duplicated across `frontend/` and `backend/`, creating schema drift risk.
- **Missing Infrastructure & CI Directories:** Docs specify `infrastructure/` and `.github/workflows/`; neither directory exists in the repository.
- **Backend Module Layout:** `docs/Tavernum_Tech_Stack.md` specifies `backend/src/modules/{auth,organizations,employees,departments,attendance,shifts,leave,payroll,reports,audit}` plus `common/` and `config/`. Actual `backend/src/` uses a flat structure (`auth/`, `database/`, `employees/`, `workspace/`, `config.ts`, `validation.ts`).
- **Frontend Feature Layout:** `docs/Tavernum_Frontend_Architecture.md` specifies separate folders for `dashboard`, `organizations`, `departments`, `locations`, `tasks`, `reports`, `notifications`, `announcements`, `documents`, `subscriptions`, `settings`, plus `hooks/`, `stores/`, `guards/`, `types/`, `schemas/`, `constants/`, `config/`, and `pages/{NotFound,Unauthorized,ServerError}.tsx`. Actual code combines dashboard/reports/settings/help under `workspace/`, departments under `employees/`, notifications under `employee-portal/`, guards under `app/guards.tsx`, and Zustand state under `layouts/layout-store.ts`. `locations`, `tasks`, `announcements`, `documents`, and `subscriptions` do not exist.
- **Data Model & PostgreSQL RLS:** `docs/Tavernum_Tech_Stack.md` lists `Location`, `AttendanceRecord`, `Shift`, `ShiftAssignment`, `LeaveRequest`, `LeavePolicy`, `PayrollRun`, `PayrollItem`, and PostgreSQL Row-Level Security (RLS). `backend/prisma/schema.prisma` contains only `User`, `Session`, `Organization`, `Membership`, `Department`, `Employee`, `Holiday`, and `AuditEvent`, with no RLS policies.
- **Onboarding & Timezone Constraints:** `backend/src/workspace/workspace-input.ts` hardcodes `timezone` to `z.enum(["Asia/Kolkata", "Asia/Dubai", "UTC"])`, and `frontend/src/features/onboarding/Onboarding.tsx` restricts `workingDays` selection to three preset strings (`Mon–Fri`, `Mon–Sat`, `Every day`) instead of per-day selection.
- **OpenAPI Mount Path:** `backend/src/main.ts` mounts Swagger at `"docs"` (`/docs`, `/docs-json`), outside the `/api/v1` global prefix.
- **Outdated Landing Page Legal Copy:** `landing-page/src/App.tsx` (`/privacy` route) still states `"Forms do not send entries to a Tavernum server"`, which contradicts the live PostgreSQL-backed registration/login flows in `frontend/`.

---

## 3. Security, Auth, and Session Considerations

- **In-Memory CSRF Token Lifecycle (`backend/src/auth/sessions.ts`, `frontend/src/services/api-client.ts`):**
  - `Sessions.setCsrf` derives `X-CSRF-Token` via `HMAC-SHA256(token, "tavernum:csrf:v1")` and exposes it via response headers (`exposedHeaders: ["X-CSRF-Token"]` in `main.ts`).
  - `api-client.ts` stores `csrfToken` in a module-level variable (`let csrfToken: string | null = null`). On hard reload, `csrfToken` is `null` until `GET /auth/session` completes; any write triggered before `useSession` resolves omits `X-CSRF-Token` and receives `403`. Additionally, signing in from another tab rotates the cookie and invalidates the first tab's in-memory CSRF token until refresh.
- **Cross-Site Cookie Compatibility (`backend/src/auth/sessions.ts`, `backend/src/config.ts`):**
  - Session cookies use `sameSite: "lax"`. While compatible with a same-origin reverse proxy (`/api/v1`), configuring a cross-site `VITE_API_URL` across distinct domains/eTLD+1s will prevent browsers from sending `tavernum_session` on credentialed `POST`/`PATCH` (and cross-site `GET`) requests.
- **Origin Middleware & Unauthenticated Endpoints (`backend/src/main.ts`):**
  - The custom origin check rejects mutating requests only when an `Origin` header is present and not in `env.origins`. Requests omitting `Origin` bypass this check; `POST /auth/login` and `POST /auth/register` have no CSRF token requirement, relying on `Origin` when present.
- **Session Hygiene & Idle Timeout (`backend/src/auth/sessions.ts`):**
  - Sessions last a fixed 7 days (`sessionDuration = 7 * 24 * 60 * 60 * 1000`) with no sliding idle timeout or active session listing/revocation-all UI.
  - Expired `Session` rows are never pruned (deletion occurs only on `logout` or when `issue()` sees an old cookie).
- **In-Memory Rate Limiting (`backend/src/app.module.ts`, `backend/src/auth/auth.module.ts`):**
  - `ThrottlerModule` (`limit: 300`, `register`: `8/min`, `login`: `12/min`) uses default in-memory storage; running multiple backend instances breaks rate-limit enforcement.
- **Authentication & Account Lifecycle Gaps (`backend/src/auth/auth.service.ts`, `auth-input.ts`):**
  - Password validation only checks length (`min(8).max(128)`), with no breach/complexity checks, email verification, password reset, MFA (explicitly required before commercial rollout by `docs/Tavernum_Tech_Stack.md`), or account lockout.
  - `AuthService` initializes `private readonly dummyHash = hash(...)` as an un-awaited `Promise<string>` field on the singleton service rather than an `OnModuleInit` hook.
- **Unreachable RBAC Roles in Live Backend (`backend/src/workspace/workspace.service.ts`, `backend/src/employees/employee.service.ts`):**
  - Only `owner` accounts can be created via `/auth/register`. No endpoints exist to invite/provision `manager` or `employee` users or assign `Membership.departmentId` / `Membership.employeeId`.
  - `WorkspaceService.member` blocks managers lacking `departmentId`, and `EmployeeService.create`/`update` enforce `ownerOnly = true`, leaving manager-scoped mutations unimplemented.
- **Client vs. Server Validation Mismatch:**
  - `frontend/src/components/Editor.tsx` (`maxLength={180}` on inputs) and `frontend/src/features/auth/Auth.tsx` (`maxLength={254}`) allow longer strings than backend Zod limits (`text(100)`, `text(40)`, `text(160)` in `validation.ts`, `auth-input.ts`, `employee-input.ts`), causing avoidable 400 errors on submission.
  - `DatabaseErrors` (`backend/src/database/database-errors.ts`) maps all `P2002` unique constraint errors (e.g., duplicate employee `email` vs. duplicate `code`) to the same generic 409 message.

---

## 4. Fragile Areas & Technical Debt

- **Prisma Generated Client Coupling (`backend/src/database/database.ts`, `backend/prisma/schema.prisma`):**
  - `schema.prisma` generates into `../src/generated/prisma` (gitignored). Six backend source files (`database.ts`, `database-errors.ts`, `sessions.ts`, `auth.service.ts`, `employee.service.ts`, `workspace.service.ts`) import directly from `../generated/prisma/client`.
  - Any fresh checkout or `tsc` invocation before `pnpm --filter @tavernum/backend db:generate` fails compilation. During `pnpm --filter @tavernum/backend dev`, `tsc --watch` does not re-run `prisma generate` if `schema.prisma` changes.
- **Pervasive Dual `demoEnabled` Branches (`frontend/`):**
  - `demoEnabled` alters startup (`main.tsx`), router tree (`App.tsx`), navigation (`Shell.tsx`), profile tabs (`Employees.tsx`), dashboard layout (`DashboardPage.tsx`), auth screens (`Auth.tsx`), onboarding text (`Onboarding.tsx`), and even **clock behavior** (`currentWorkDate` in `frontend/src/utils/format.ts` returns frozen `'2026-12-14'` in demo mode vs. live system date otherwise).
  - Because `demoEnabled` requires `import.meta.env.DEV`, production builds (`vite build` / `vite preview`) permanently strip the mock routes even if `VITE_ENABLE_MOCKS=true`.
- **Local `.env.local` Override (`frontend/.env.local`):**
  - `frontend/.env.local` currently contains `VITE_ENABLE_MOCKS=true` (ignored via `*.local` in `.gitignore`). Developers following `README.md` without overriding or removing `.env.local` can silently boot into MSW mock mode instead of the live API.
- **Imperative Wildcard Sub-Routing (`useParams()['*']`):**
  - `Employees.tsx`, `Departments.tsx`, `AttendancePage.tsx`, `Shifts.tsx`, `LeavePage.tsx`, `Payroll.tsx`, `EmployeePortal.tsx`, `PlatformAdmin.tsx`, and `WorkspaceTools.tsx` manually split `useParams()['*']` instead of using nested React Router `<Route>` declarations. In `Employees.tsx`, any unknown slug other than `new`, `archived`, or `invitations` is treated as an `employeeId` and triggers `GET /employees/:id`.
- **Stale Root `dist/` Artifact:**
  - `c:\codes\tavernum\dist\` contains an obsolete Vite landing-page build (`index.html`, `assets/`) from prior to the workspace split, alongside current per-app outputs in `landing-page/dist/`, `frontend/dist/`, and `backend/dist/`.

---

## 5. Scaling & Performance Risks

- **Silent 100-Record Truncation on Unpaginated Employee Queries:**
  - `EmployeeService.list` (`backend/src/employees/employee.service.ts`) and `handlers.ts` default `pageSize` to `100` (capped at `100` in `employee-input.ts`).
  - `Departments.tsx`, `AttendancePage.tsx`, `Shifts.tsx`, `LeavePage.tsx`, and `WorkspaceTools.tsx` (`Reports`) call `useResource(orgId, 'employees')` without pagination. Organizations exceeding 100 employees will silently suffer truncated department headcounts, missing dropdown options, and incomplete employee name maps.
- **Unbounded `Session` and `AuditEvent` Tables (`backend/prisma/schema.prisma`):**
  - No TTL purge or archival mechanism exists for expired `Session` rows or growing `AuditEvent` logs, nor is there any pagination/query endpoint for audit logs.
- **Default PostgreSQL Pool Settings (`backend/src/database/database.ts`):**
  - `new PrismaPg({ connectionString: config().DATABASE_URL })` relies on default `pg.Pool` sizing and timeouts with no explicit pool limits or statement/connection timeouts.
- **Non-Atomic Batch Writes (`frontend/src/features/shifts/Shifts.tsx`):**
  - `publishDrafts()` publishes shifts sequentially via `for (const item of drafts) await write.mutateAsync(...)`; a failure mid-loop leaves the schedule partially published.
- **Auth Bundle Weight (`frontend/src/layouts/AuthLayout.tsx`):**
  - Importing `Dashboard` from `@tavernum/ui/dashboard` pulls `recharts` onto the `/login` and `/register` routes.

---

## 6. Missing Tooling, Linting, and Test Coverage

- **Root `lint` and `test` Scripts Fail Workspace-Wide Expectations (`package.json`):**
  - Root `package.json` runs `pnpm --recursive run lint` and `pnpm --recursive run test`.
  - `@tavernum/backend` (`backend/package.json`) has **no `lint` script**, **no ESLint/Prettier config**, and **no `test` script** (only `test:integration`, which requires an externally started PostgreSQL DB and API via `TAVERNUM_TEST_API_URL`).
  - `@tavernum/landing-page` (`landing-page/package.json`) has **no `lint` script**, **no `test` script**, and declares `"typescript": "^7.0.2"` while `frontend` and `backend` declare `"typescript": "^6.0.3"`.
  - `@tavernum/ui` (`packages/ui/package.json`) has **no `typecheck`, `lint`, `build`, or `test` scripts**.
- **Backend Test Coverage Gaps (`backend/test/api.test.cjs`):**
  - Zero unit tests exist for `AuthService`, `WorkspaceService`, `EmployeeService`, `Sessions`, `config.ts`, or `validation.ts`.
  - The single integration file (`api.test.cjs`) only exercises owner registration/onboarding/employees/CSRF/tenant-isolation; it does not test `manager` department scoping, `employee` denial, `GET /organizations/:id`, `POST /departments`, or `Holiday` creation.
- **Frontend & UI Coverage Gaps:**
  - `landing-page/` and `packages/ui/` have zero automated tests.
  - `frontend/tests/live/workspace.spec.ts` covers only a single owner workflow against PostgreSQL and requires manual container/server orchestration.

---

## 7. Operational & Deployment Gaps

- **No CI/CD or Infrastructure Manifests:**
  - `.github/workflows/` and `infrastructure/` are absent; there is no automated PR verification for `lint`, `typecheck`, `test`, `build`, or migrations.
- **Container & Compose Configuration Gaps (`compose.yaml`, `backend/Dockerfile`):**
  - `backend/Dockerfile` runs `COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./` and `COPY backend/package.json backend/package.json` without copying `landing-page/package.json`, `frontend/package.json`, or `packages/ui/package.json`, and does not set `NODE_ENV=production` (leaving Swagger `/docs` enabled unless overridden at runtime).
  - `backend/Dockerfile` has no `HEALTHCHECK` instruction and no entrypoint running `prisma migrate deploy` before starting `dist/main.js`.
  - `compose.yaml` hardcodes `COOKIE_SECURE: 'false'` on the `api` service (which causes `config.ts` to throw `"Production requires COOKIE_SECURE=true."` if `NODE_ENV=production` is set), defines no `healthcheck` on `api`, and provides no reverse proxy / frontend / landing-page service definitions for the same-origin topology recommended in `docs/Tavernum_Tech_Stack.md`.
- **Missing Database Seed Script:**
  - Despite `docs/Tavernum_Tech_Stack.md` requiring documented seed commands with fictional data, `backend/prisma/` and `backend/package.json` have no seed script.
- **Observability & Production Routing:**
  - `backend/src/main.ts` logs only bootstrap errors via `console.error`; there is no structured request logging, correlation ID, or error tracking.
  - No static host configuration (e.g., `_redirects`, Nginx/Caddyfile) exists in the repo for SPA history fallback or `/api/v1` proxying.

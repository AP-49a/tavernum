# Tavernum Architecture

## 1. System Overview

Tavernum is a multi-tenant workforce management SaaS targeted at small and medium-sized businesses (initially Indian SMBs with roughly 5–100 employees). The system is structured as a strict TypeScript **pnpm workspace monorepo** separating the public marketing website, the authenticated workforce application, the REST API backend, and a browser-safe shared UI package.

At its current stage of implementation, the codebase operates in two complementary modes:
- **Connected live mode (`VITE_ENABLE_MOCKS=false`)**: The React frontend communicates with the NestJS + PostgreSQL + Prisma backend over `/api/v1` for registration, sign-in, session management, workspace onboarding, organization summary, departments, and employee directory/CRUD.
- **Development demo mode (`VITE_ENABLE_MOCKS=true`, dev-only)**: Mock Service Worker (MSW) intercepts `/api/v1/*` requests in the browser with stateful in-memory tenant fixtures covering the connected workflows plus attendance, shifts, leave, illustrative payroll, workforce reports, notifications, settings, the employee portal, and platform administration.

---

## 2. Monorepo & Application Boundaries

Defined in `pnpm-workspace.yaml` (`landing-page`, `frontend`, `backend`, `packages/*`) and orchestrated via root `package.json` scripts (`dev`, `dev:web`, `build`, `preview`, `typecheck`, `lint`, `test`):

| Workspace Package | Package Name | Port (Local) | Responsibility & Boundaries |
| --- | --- | --- | --- |
| `landing-page/` | `@tavernum/landing-page` | `5173` | Public marketing site, product feature bento, interactive workspace tour, industry solutions, illustrative pricing, FAQ, and static info pages (`/contact`, `/privacy`, `/terms`). Redirects legacy account paths (`/login`, `/register`, `/forgot-password`, `/onboarding`) to `VITE_APP_URL`. Contains no private employee data or backend credentials. |
| `frontend/` | `@tavernum/frontend` | `5174` | Authenticated SPA for business owners, managers, employees, and (in demo) platform admins. Enforces UX route guards, manages server state with TanStack Query, proxies `/api/v1` to the backend in Vite dev/preview (`frontend/vite.config.ts`), and links back to `VITE_MARKETING_URL`. |
| `backend/` | `@tavernum/backend` | `3000` | Authoritative NestJS modular monolith (Express adapter) exposing `/api/v1` REST endpoints, OpenAPI/Swagger docs, Argon2id password hashing, PostgreSQL-backed sessions, CSRF validation, tenant/role authorization, and Prisma ORM persistence. Contains no presentation code. |
| `packages/ui/` | `@tavernum/ui` | — | Browser-safe shared design tokens (`src/theme.css`), UI components (`Brand`, `Cta`, `Reveal`, `Eyebrow` in `Shared.tsx`), interactive preview dashboard (`Dashboard.tsx`, `AttendanceChartGraphic.tsx`), and illustrative demo/plan constants (`demo.ts`, `plans.ts`). Consumed by both `landing-page` and `frontend`. |

Cross-app navigation relies solely on build-time public origin variables:
- `landing-page/src/account-links.ts` (`accountUrl`) builds links to `VITE_APP_URL` (default `http://localhost:5174`), used by `landing-page/src/components/AccountCta.tsx` to carry `?plan=<name>` into `/register` and by `AccountRedirect` in `landing-page/src/App.tsx`.
- `frontend/src/marketing-links.ts` (`marketingUrl`) builds links to `VITE_MARKETING_URL` (default `http://localhost:5173`), used in `frontend/src/layouts/AuthLayout.tsx`.

---

## 3. Entry Points & Bootstrap

- **Backend API (`backend/src/main.ts`, `backend/src/app.module.ts`)**:
  - `bootstrap()` validates environment config via `config()` (`backend/src/config.ts`), creates `NestExpressApplication` with `bodyParser: false`, sets global prefix `api/v1`, enables shutdown hooks, configures `trust proxy` when `TRUST_PROXY_HOPS > 0`, attaches `helmet()`, origin-checking + `Cache-Control: no-store` middleware, credentialed CORS (`exposedHeaders: ["X-CSRF-Token"]`), `cookieParser()`, `32kb` JSON body parser, and the global `DatabaseErrors` filter.
  - In `NODE_ENV !== "production"`, mounts Swagger UI at `/docs` (and `/docs-json`) via `SwaggerModule`.
  - `AppModule` imports `DatabaseModule`, `AuthModule`, `WorkspaceModule`, `EmployeeModule`, and `ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }])`, registers global `ThrottlerGuard`, and exposes `HealthController` (`GET /api/v1/health`).
- **Frontend App (`frontend/src/main.tsx`, `frontend/src/app/App.tsx`)**:
  - `start()` imports global fonts (`@fontsource-variable/inter`, `@fontsource-variable/manrope`), `theme.css`, and `styles/workspace.css`. When `import.meta.env.DEV && demoEnabled` (`VITE_ENABLE_MOCKS === 'true'`), dynamically imports `frontend/src/mocks/browser.ts` and starts MSW before rendering `<App />`.
  - `App` wraps the tree in `AppBoundary` (error boundary), `QueryClientProvider` (`frontend/src/app/query-client.ts`), `BrowserRouter`, `MotionConfig` (`reducedMotion="user"`), and `AppRouter` with `Suspense` + `React.lazy` code-splitting per feature.
- **Landing Page (`landing-page/src/main.tsx`, `landing-page/src/App.tsx`)**:
  - Mounts `<App />` (`BrowserRouter`, `MotionConfig reducedMotion="user"`, `AppRoutes`) with `Navigation`, `Home`, `Information`, `AccountRedirect`, and `Footer`.

---

## 4. Backend Architectural Patterns (`backend/`)

### 4.1 Configuration & Environment Validation (`backend/src/config.ts`)
`config()` parses `process.env` with Zod (`configSchema`):
- `DATABASE_URL` (required `postgres://` or `postgresql://` URL)
- `HOST` (default `127.0.0.1`), `PORT` (default `3000`)
- `FRONTEND_ORIGINS` (comma-separated exact HTTP/HTTPS origins; default `http://localhost:5174,http://127.0.0.1:5174`)
- `COOKIE_SECURE` (boolean; defaults to `NODE_ENV === "production"` and throws if `false` in production)
- `TRUST_PROXY_HOPS` (`0`–`10`, default `0`)
- `NODE_ENV` (`development` | `test` | `production`)

### 4.2 Modular Monolith & Dependency Injection
Modules follow thin-controller / rich-service separation:
- **`DatabaseModule` (`backend/src/database/database.ts`)**: Marked `@Global()`. `Database` extends the generated `PrismaClient` (`backend/src/generated/prisma/client`) configured with `@prisma/adapter-pg` (`PrismaPg`) and implements `OnModuleInit` (`$connect`) and `OnModuleDestroy` (`$disconnect`).
- **`DatabaseErrors` (`backend/src/database/database-errors.ts`)**: Extends `BaseExceptionFilter`, catches `Prisma.PrismaClientKnownRequestError`:
  - `P2002` (unique violation) → `409 ConflictException`
  - `P2025` (record not found) → `404 NotFoundException`
  - `P2003` (foreign key violation) → `422 UnprocessableEntityException`
- **`AuthModule` (`backend/src/auth/`)**: `AuthController`, `AuthService`, `Sessions`, `SessionGuard`. Exports `AuthService`, `Sessions`, and `SessionGuard` for use by tenant modules.
- **`WorkspaceModule` (`backend/src/workspace/`)**: `WorkspaceController`, `WorkspaceService`. Exports `WorkspaceService` so downstream domain modules (`EmployeeModule`) can reuse `WorkspaceService.ready()` and date helpers (`businessDate`, `dateOnly`).
- **`EmployeeModule` (`backend/src/employees/`)**: `EmployeeController`, `EmployeeService`. Imports `AuthModule` and `WorkspaceModule`.

### 4.3 Input Validation & OpenAPI Generation (`backend/src/validation.ts`)
Instead of NestJS DTO classes and `class-validator`, endpoints accept `@Body() body: unknown` or `@Query() query: unknown` and validate synchronously inside controller handlers using Zod schemas:
- `read(schema, value)` runs `schema.safeParse(value)` and throws `BadRequestException` formatted with the failing field path on error.
- `BodySchema(schema)` wraps `@ApiBody({ schema: z.toJSONSchema(schema, { io: "input" }) })` so Swagger documentation stays synchronized with the exact Zod `z.strictObject(...)` contracts in `auth-input.ts`, `workspace-input.ts`, and `employee-input.ts`.
- Shared primitives: `text(limit)`, `email` (lowercased), `opaqueId` (`/^[a-zA-Z0-9_-]+$/`).

### 4.4 Transactions & Audit Trail
Multi-step mutations execute inside `this.db.$transaction(async (db) => ...)` (`AuthService.register`, `AuthService.login`, `WorkspaceService.onboard`, `WorkspaceService.addDepartment`, `EmployeeService.create`, `EmployeeService.update`) and atomically append rows to `AuditEvent` (`workspace.registered`, `session.signed_in`, `workspace.onboarded`, `department.created`, `employee.created`, `employee.updated`, `employee.archived`). `EmployeeService.list` executes `findMany` + `count` inside `$transaction(..., { isolationLevel: "RepeatableRead" })` for consistent pagination totals.

---

## 5. Authentication, Session, CSRF & Authorization Flow

### 5.1 Password Hashing & Timing Safety (`backend/src/auth/auth.service.ts`)
- Passwords are hashed with `@node-rs/argon2` using `Algorithm.Argon2id` (`memoryCost: 19_456`, `timeCost: 2`, `parallelism: 1`).
- `AuthService` precomputes a random `dummyHash` at startup and runs `verify()` against it when an email is not found in `login()` to mitigate user enumeration via response timing.

### 5.2 Server-Side Sessions & Cookies (`backend/src/auth/sessions.ts`)
1. `Sessions.issue(db, userId, request)` checks for an existing `tavernum_session` cookie (`43`-char `base64url` token regex `/^[A-Za-z0-9_-]{43}$/`), deletes any matching prior `Session` row (rotation on authentication), generates 32 random bytes (`base64url`), hashes with SHA-256 (`digest()`), and persists `{ tokenHash, userId, expiresAt }` with a 7-day duration.
2. `Sessions.setCookie(response, session)` sets the `tavernum_session` cookie (`httpOnly: true`, `secure: config().secureCookie`, `sameSite: "lax"`, `path: "/"`, `expires`) and emits the `X-CSRF-Token` response header.
3. `Sessions.revoke(request, response)` deletes the `Session` row by `tokenHash` and clears the cookie.

### 5.3 CSRF & Origin Protection (`backend/src/main.ts`, `backend/src/auth/sessions.ts`, `frontend/src/services/api-client.ts`)
- **Origin Middleware**: In `main.ts`, any non-`GET`/`HEAD`/`OPTIONS` request carrying an `Origin` header not in `env.origins` is immediately rejected with `403`.
- **HMAC-Bound CSRF Token**: `csrfFor(token)` computes `HMAC-SHA256(key = sessionToken, data = "tavernum:csrf:v1")` encoded as `base64url`. `X-CSRF-Token` is returned on `POST /auth/register`, `POST /auth/login`, and `GET /auth/session`.
- **`SessionGuard`**: Reads and validates the `tavernum_session` cookie against `Session` (`expiresAt > now`). For non-`GET`/`HEAD`/`OPTIONS` requests, calls `verifyCsrf()`, comparing the `X-CSRF-Token` request header against `csrfFor(request.auth.token)` with `timingSafeEqual`.
- **Frontend Client**: `frontend/src/services/api-client.ts` holds `csrfToken` in module memory (never in `localStorage`), sends `credentials: 'include'`, captures `X-CSRF-Token` from every response, attaches it on `POST`/`PATCH`, and clears it via `clearCsrfToken()` on sign-out.

```text
Browser (frontend)                       Vite Proxy / Origin              NestJS API (backend)
   |                                            |                               |
   |-- POST /api/v1/auth/login ---------------->|------------------------------>|
   |   (Origin checked, Rate limit 12/min)      |                               |-- Argon2id verify + Session.create
   |<-- 200 { session } + Set-Cookie + X-CSRF --|<------------------------------|   (deletes old session if present)
   |                                            |                               |
   |-- POST /api/v1/organizations/:id/employees |------------------------------>|
   |   Cookie: tavernum_session                 |                               |-- SessionGuard:
   |   X-CSRF-Token: <hmac>                     |                               |   1. Validate Session in PostgreSQL
   |                                            |                               |   2. timingSafeEqual(X-CSRF-Token)
   |                                            |                               |-- WorkspaceService.ready(ownerOnly=true)
   |                                            |                               |-- EmployeeService.create() ($transaction)
   |<-- 201 { ...employee } --------------------|<------------------------------|
```

### 5.4 Multi-Tenant Membership & Role Enforcement (`backend/src/workspace/workspace.service.ts`)
- Tenant access is never trusted from client-supplied headers or URLs alone; every organization endpoint resolves `Membership` via `@@id([userId, organizationId])` (`workspace.member()`).
- **`owner`**: Full access to organization onboarding, settings, departments, and employee reads/writes (`ownerOnly = true` enforced for `onboard`, `addDepartment`, `employees.create`, `employees.update`).
- **`manager`**: Must have a non-null `departmentId` on `Membership`. Allowed read access (`organization`, `summary`, `departments`, `employees.list`, `employees.detail`), strictly scoped to `departmentId = member.departmentId`. Rejected with `403 ForbiddenException` on owner-only mutations.
- **`employee`**: Rejected with `403` on workspace management endpoints (`WorkspaceService.member`).
- **Onboarding Gate (`WorkspaceService.ready()`)**: Operational endpoints (`summary`, `departments`, `addDepartment`, `employees/*`) require `organization.onboardedAt !== null`, returning `409 ConflictException` otherwise.

---

## 6. REST API Endpoints & OpenAPI

All backend routes are prefixed with `/api/v1` (`app.setGlobalPrefix("api/v1")`). OpenAPI Swagger documentation is mounted at `/docs` (JSON at `/docs-json`) when `NODE_ENV !== "production"`.

### 6.1 Connected NestJS Endpoints

| Area | Method & Path (`/api/v1/...`) | Auth / Guards / Throttle | Request Schema / Query | Behavior |
| --- | --- | --- | --- | --- |
| Health | `GET /health` | Public | — | Executes `SELECT 1` via Prisma; returns `{ status: "ok" }` or `503`. |
| Sessions | `POST /auth/register` | Public, `@Throttle(8/min)` | `registerInput` (`name`, `business`, `email`, `password`, `size`, `industry`) | Creates `User`, `Organization`, `owner` `Membership`, `AuditEvent`, `Session`; sets cookie + `X-CSRF-Token`. |
| Sessions | `POST /auth/login` | Public, `@Throttle(12/min)` | `loginInput` (`email`, `password`) | Verifies Argon2id password, rotates `Session`, logs `session.signed_in`; sets cookie + `X-CSRF-Token`. |
| Sessions | `GET /auth/session` | `SessionGuard` | — | Refreshes `X-CSRF-Token` header; returns `Session` (`name`, `email`, `platformAdmin`, `memberships[]`). |
| Sessions | `POST /auth/logout` | `SessionGuard` + CSRF | — | Revokes DB session and clears cookie (`204`). |
| Workspace | `GET /organizations/:organizationId` | `SessionGuard` | `opaqueId` | Returns organization profile fields for `owner`/`manager` members. |
| Workspace | `POST /organizations/:organizationId/onboarding` | `SessionGuard` + CSRF | `onboardingInput` (`name`, `industry`, `city`, `timezone`, `workingDays`, `start`, `end`, `holiday?`, `department`, `inviteEmail?`) | Owner-only idempotent onboarding (`where: { id, onboardedAt: null }`): updates org, creates first department, optional holiday, optional `Invited` employee, audit event; returns `{ session }`. |
| Workspace | `GET /organizations/:organizationId/summary` | `SessionGuard` | `opaqueId` | Requires `onboardedAt`. Returns `date` (in org timezone), `people` count, active counts by `departments`, upcoming `holidays` (up to 5). Scoped for `manager`. |
| Departments | `GET /organizations/:organizationId/departments` | `SessionGuard` | `opaqueId` | Lists departments (`{ items, total }`), scoped to `member.departmentId` for managers. |
| Departments | `POST /organizations/:organizationId/departments` | `SessionGuard` + CSRF | `departmentInput` (`name`, `manager?`, `description?`) | Owner-only; creates department + `department.created` audit event. |
| Employees | `GET /organizations/:organizationId/employees` | `SessionGuard` | `employeeFilters` (`q`, `status`, `department`, `page`, `pageSize`, `sort`) | Paginated, filtered, sorted directory (`{ items, total }`); manager-scoped to `member.departmentId`. |
| Employees | `GET /organizations/:organizationId/employees/:employeeId` | `SessionGuard` | `opaqueId` | Fetches single employee (`404` if missing or outside manager's department). |
| Employees | `POST /organizations/:organizationId/employees` | `SessionGuard` + CSRF | `employeeInput` (`name`, `email`, `code`, `designation`, `departmentId`, `joined`, `status`) | Owner-only; verifies department belongs to org, creates employee (uppercasing `code`), logs `employee.created`. |
| Employees | `PATCH /organizations/:organizationId/employees/:employeeId` | `SessionGuard` + CSRF | `employeePatch` (partial `employeeInput`, non-empty) | Owner-only; updates employee inside org, logs `employee.archived` or `employee.updated`. |

### 6.2 MSW Demo-Only Endpoints (`frontend/src/mocks/handlers.ts`)
When `VITE_ENABLE_MOCKS=true` in dev, MSW additionally handles:
- `POST /auth/profile`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/invite`
- `GET /admin/overview` (for `platformAdmin: true` demo account)
- `PATCH /organizations/:org` (organization & policy updates)
- `POST /organizations/:org/attendance/check` (`action: 'in' | 'out'` for `employee` role)
- Generic `GET/POST/PATCH /organizations/:org/:resource/:id?` across `attendance`, `corrections`, `shifts`, `templates`, `leave`, `balances`, `holidays`, `payroll`, `payslips`, `notifications` (with role/department scoping, overlap validation, leave balance deduction, notification generation, and pro-rata payslip generation).

---

## 7. Prisma Schema & Data Model (`backend/prisma/schema.prisma`)

- **Prisma Configuration (`backend/prisma.config.ts`)**: Points to `prisma/schema.prisma` and `prisma/migrations`, outputting the generated client to `backend/src/generated/prisma` (`moduleFormat = "cjs"`).
- **Enums**: `Role` (`owner`, `manager`, `employee`), `EmployeeStatus` (`Active`, `Archived`, `Invited`).
- **Models & Tenant Integrity**:
  - `User` (`id`, `name`, `email` `@unique`, `passwordHash`, `createdAt`)
  - `Session` (`tokenHash` `@id`, `userId`, `expiresAt`, `createdAt`, indexed on `userId` and `expiresAt`, `onDelete: Cascade`)
  - `Organization` (`id`, `name`, `industry`, `size`, `city`, `timezone` default `"Asia/Kolkata"`, `workingDays` `String[]`, `start`/`end` `"09:00"`/`"17:30"`, `leavePolicy`, `attendancePolicy`, `onboardedAt`, `createdAt`)
  - `Membership` (`@@id([userId, organizationId])`, `role`, optional `employeeId`, optional `departmentId`) — uses **composite foreign keys** `[organizationId, employeeId] -> Employee[organizationId, id]` and `[organizationId, departmentId] -> Department[organizationId, id]` (`onDelete: Restrict`) so memberships cannot reference records from another tenant.
  - `Department` (`id`, `organizationId`, `name`, `manager`, `description`, `@@unique([organizationId, id])`, `@@unique([organizationId, name])`)
  - `Employee` (`id`, `organizationId`, `departmentId`, `code`, `name`, `email`, `designation`, `status`, `joined` `@db.Date`, composite FK to `Department` `[organizationId, departmentId]`, `@@unique([organizationId, code])`, `@@unique([organizationId, email])`, indexed on `[organizationId, departmentId, status]` and `[organizationId, name, id]`)
  - `Holiday` (`id`, `organizationId`, `title`, `date` `@db.Date`, `@@unique([organizationId, date])`)
  - `AuditEvent` (`id`, `actorId?`, `organizationId?`, `action`, `subjectId?`, `createdAt`, `onDelete: SetNull` to preserve audit history, indexed on `[organizationId, createdAt]` and `[actorId, createdAt]`)

---

## 8. Frontend Architectural Patterns (`frontend/`)

### 8.1 Mode Switching (`frontend/src/services/mode.ts`)
`demoEnabled` is defined as:
```ts
export const demoEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true'
```
- Because `import.meta.env.DEV` is statically `false` in production builds (`vite build`), Vite tree-shakes the dynamic `import('./mocks/browser')` in `main.tsx` and the demo-only routes (`App.tsx`) and navigation groups (`Shell.tsx`) out of production bundles.
- In dev (`vite` / `vite preview`), `frontend/vite.config.ts` registers a custom `tavernum-demo-worker` dev middleware to serve `src/mocks/mockServiceWorker.js` at `/mockServiceWorker.js`, and proxies `/api/v1` to `BACKEND_PROXY_TARGET` (default `http://127.0.0.1:3000`).

### 8.2 State Management & Caching
- **TanStack Query (`frontend/src/app/query-client.ts`, `frontend/src/services/queries.ts`)**:
  - `staleTime: 20_000`, retries once on non-4xx errors; `QueryCache.onError` clears `['session']` if any non-session query returns `401`.
  - Query keys are strictly tenant-scoped: `tenantKey(id)` = `['tenant', id]`, e.g. `['tenant', orgId, resource, filters]`, `['tenant', orgId, 'employee', employeeId]`, `['tenant', orgId, 'organization']`, `['tenant', orgId, 'summary']`.
  - `useAccountAction` cancels and removes `['tenant']` queries on auth changes; `useSignOut` clears the CSRF token, cancels all queries, clears the entire query cache, and sets `['session']` to `null`.
  - `Shell.tsx` cancels and removes `tenantKey(organizationId)` in a `useEffect` cleanup whenever the active `organizationId` unmounts or switches.
- **Zustand (`frontend/src/layouts/layout-store.ts`)**: Used solely for `useLayoutStore` (`collapsed: boolean`, `toggle()`). No sensitive records or auth tokens are persisted to `localStorage`.
- **Forms (`frontend/src/components/Editor.tsx`, `frontend/src/features/auth/schema.ts`)**: React Hook Form (`useForm`) paired with `@hookform/resolvers/zod`. `Editor` builds dynamic Zod `superRefine` validators from declarative `Field[]` definitions and renders accessible inputs with `aria-invalid` and `aria-describedby`.

### 8.3 Routing, Guards & RBAC (`frontend/src/app/App.tsx`, `frontend/src/app/guards.tsx`, `frontend/src/utils/permissions.ts`)
- **Guards**:
  - `GuestGuard`: Redirects authenticated users away from `/login` and `/register` to `sessionHome(session)`.
  - `AuthGuard`: Queries `useSession()`; renders `Loading`, retryable error UI, or `<Navigate to="/login" />` on unauthenticated `null`.
  - `MembershipGuard({ portal })`: Supports `'onboarding' | 'workspace' | 'employee'`. Resolves `organizationId` from URL params (or `?organization=` for employee portal, defaulting to single membership if unambiguous), verifies membership exists, enforces onboarding completion (`!member.onboarded` redirects to `/onboarding/:id` for owners or shows unavailable), and enforces portal/role match (`portal === 'employee'` iff `member.role === 'employee'`).
  - `PayrollGate`: Checks `can(member.role, 'payroll')` (true only for `owner`).
- **Role Capability Matrix (`frontend/src/utils/permissions.ts`)**:
  - `owner`: `workspace`, `operations`, `reports`, `employees:read`, `employees:write`, `organization:write`, `payroll`, `subscription`
  - `manager`: `workspace`, `operations`, `reports`, `employees:read`
  - `employee`: `employee`
  - `admin`: `admin`
- **Layouts (`frontend/src/layouts/`)**: `AuthLayout` (split auth + `@tavernum/ui/dashboard` preview), `WorkspaceLayout`, `EmployeeLayout` (adds mobile bottom nav bar), and `AdminLayout` all compose `Shell` with collapsible desktop sidebar, Radix Dialog mobile drawer, breadcrumb, quick search, unread notification badge (demo), and account menu.

### 8.4 Timezone, Date & Money Conventions (`frontend/src/utils/format.ts`)
- Date-only fields (`YYYY-MM-DD`) are manipulated in UTC (`addDays`, `formatDate`, `startOfWorkWeek`) to avoid local-browser day-shift bugs.
- Attendance timestamps are exchanged as ISO 8601 UTC strings and converted to/from the organization's `timezone` (default `Asia/Kolkata`) via `localClock()` and `localTimestamp()` using `Intl.DateTimeFormat`.
- Monetary values (payroll, payslips) are represented exclusively as **integer paise** (`grossPaise`, `deductionPaise`, `netPaise`) and formatted via `money()` with `en-IN` INR currency formatting.

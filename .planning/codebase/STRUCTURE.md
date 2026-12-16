# Tavernum Repository Structure

## 1. Root Layout

```text
tavernum/
├── .dockerignore                  # Docker build context exclusions (backend-only image context)
├── .env.example                   # PostgreSQL Compose variable defaults
├── .gitignore                     # Ignores node_modules, dist, .env*, *.local, generated Prisma client, test artifacts
├── AGENTS.md                      # Repository development defaults pointing to docs/Tavernum_Tech_Stack.md
├── compose.yaml                   # PostgreSQL 17 service (`db`) + optional `api` profile container
├── package.json                   # Root workspace scripts (dev, dev:web, build, preview, typecheck, lint, test)
├── pnpm-lock.yaml                 # Pinned workspace dependency lockfile
├── pnpm-workspace.yaml            # Workspace globs: landing-page, frontend, backend, packages/*
├── README.md                      # Project overview, preview routes, local setup, and roadmap
├── backend/                       # @tavernum/backend — NestJS REST API + Prisma/PostgreSQL
├── docs/                          # Architecture specification documents
├── frontend/                      # @tavernum/frontend — Authenticated React + Vite workforce SPA
├── landing-page/                  # @tavernum/landing-page — Public React + Vite marketing website
└── packages/
    └── ui/                        # @tavernum/ui — Shared browser-safe design tokens, UI primitives, and demo data
```

*(Excluded generated/runtime directories not tracked in source structure: `node_modules/`, `dist/`, `.git/`, `backend/src/generated/`, `playwright-report/`, `test-results/`.)*

---

## 2. `docs/`

| File | Purpose |
| --- | --- |
| `docs/Tavernum_Tech_Stack.md` | Authoritative technical architecture specification (monorepo boundaries, stack, security, multi-tenancy, deployment, phased roadmap). |
| `docs/Tavernum_Frontend_Architecture.md` | Frontend architecture specification (feature-based layout, design tokens, route map, RBAC matrix, API/MSW rules, testing criteria). |

---

## 3. `backend/` (`@tavernum/backend`)

```text
backend/
├── .env.example                   # DATABASE_URL, PORT, HOST, FRONTEND_ORIGINS, COOKIE_SECURE, TRUST_PROXY_HOPS
├── Dockerfile                     # Multi-workspace Node 22 slim image building and running @tavernum/backend
├── package.json                   # NestJS 11, Prisma 7, @prisma/adapter-pg, Argon2, Helmet, Zod, Swagger, Throttler
├── prisma.config.ts               # Prisma CLI config (schema path, migrations path, DATABASE_URL)
├── README.md                      # Backend setup, endpoints, security notes, and isolated test DB workflow
├── tsconfig.json                  # Strict TS (Node16 module resolution, emitDecoratorMetadata, outDir: dist)
├── prisma/
│   ├── schema.prisma              # PostgreSQL schema (User, Session, Organization, Membership, Department, Employee, Holiday, AuditEvent)
│   └── migrations/
│       ├── migration_lock.toml    # PostgreSQL provider lock
│       └── 202612150001_initial_workspace/
│           └── migration.sql      # Initial DDL, composite FKs, unique constraints, and indexes
├── src/
│   ├── main.ts                    # Express/Nest bootstrap, /api/v1 prefix, helmet, origin check, CORS, cookies, Swagger (/docs)
│   ├── app.module.ts              # Root module wiring Database, Auth, Workspace, Employee, ThrottlerGuard, HealthController
│   ├── config.ts                  # Startup Zod environment validation (`config()`)
│   ├── validation.ts              # Zod helpers (`read`, `BodySchema`, `text`, `email`, `opaqueId`)
│   ├── auth/
│   │   ├── auth-input.ts          # Zod strict schemas (`registerInput`, `loginInput`)
│   │   ├── auth.module.ts         # `AuthController` (/auth/register, /login, /session, /logout) + `AuthModule`
│   │   ├── auth.service.ts        # `AuthService` (Argon2id hashing, registration tx, timing-safe login, session projection)
│   │   └── sessions.ts            # `Sessions` service (SHA-256 session tokens, HttpOnly cookie, HMAC CSRF) + `SessionGuard`
│   ├── database/
│   │   ├── database.ts            # `@Global()` `DatabaseModule` and `Database` (PrismaClient + PrismaPg adapter)
│   │   └── database-errors.ts     # `DatabaseErrors` exception filter mapping Prisma P2002/P2025/P2003 to HTTP 409/404/422
│   ├── employees/
│   │   ├── employee-input.ts      # Zod schemas (`employeeInput`, `employeePatch`, `employeeFilters`)
│   │   ├── employee.module.ts     # `EmployeeController` (/organizations/:organizationId/employees) + `EmployeeModule`
│   │   └── employee.service.ts    # `EmployeeService` (paginated list, detail, create, update, department check, audit events)
│   └── workspace/
│       ├── workspace-input.ts     # Zod schemas (`onboardingInput`, `departmentInput`)
│       ├── workspace.module.ts    # `WorkspaceController` (/organizations/:organizationId/*) + `WorkspaceModule`
│       └── workspace.service.ts   # `WorkspaceService` (`member`, `ready`, `onboard`, `organization`, `summary`, `departments`, `addDepartment`)
└── test/
    └── api.test.cjs               # Node `node:test` integration suite testing cookies, CSRF, tenant isolation, and CRUD against live DB
```

*(Prisma Client is generated into `backend/src/generated/prisma/` during `pnpm db:generate` / `pnpm build` and is gitignored.)*

---

## 4. `frontend/` (`@tavernum/frontend`)

```text
frontend/
├── .env.example                   # VITE_MARKETING_URL, VITE_API_URL, BACKEND_PROXY_TARGET, VITE_ENABLE_MOCKS
├── .env.local                     # Local dev override (currently sets VITE_ENABLE_MOCKS=true)
├── .prettierignore                # Prettier exclusions
├── .prettierrc.json               # Prettier formatting configuration
├── eslint.config.mjs              # ESLint 10 + typescript-eslint + react-hooks rules
├── index.html                     # HTML entry document
├── package.json                   # React 19, Vite 8, React Router 7, TanStack Query/Table, RHF, Zod, Zustand, Radix, Recharts, MSW, Vitest, Playwright
├── playwright.config.ts           # E2E test config (port 5184, VITE_ENABLE_MOCKS=true, tests/e2e)
├── playwright.live.config.ts      # Live API E2E config (port 5185, VITE_ENABLE_MOCKS=false, tests/live)
├── README.md                      # Frontend setup, demo accounts, route checklist, API notes, verification commands
├── tsconfig.json                  # Strict TS (Bundler resolution, react-jsx)
├── vite.config.ts                 # Vite dev/preview on port 5174, /api/v1 proxy, /mockServiceWorker.js dev middleware
├── vitest.config.ts               # Vitest config matching tests/unit and tests/integration
├── public/
│   └── favicon.png
├── src/
│   ├── main.tsx                   # App entry; starts MSW only in dev when `demoEnabled` is true
│   ├── theme.css                  # Imports `@tavernum/ui/theme.css` + auth/onboarding layout & form styles
│   ├── marketing-links.ts         # `marketingUrl()` helper reading `VITE_MARKETING_URL`
│   ├── app/
│   │   ├── App.tsx                # `AppBoundary`, providers, lazy route tree, `PayrollGate`, `WorkspaceIndex`
│   │   ├── guards.tsx             # `GuestGuard`, `AuthGuard`, `MembershipGuard`, `sessionHome`, `PageMessage`
│   │   └── query-client.ts        # `queryClient` with 20s staleTime and 401 session-cache reset
│   ├── components/
│   │   ├── ui.tsx                 # Shared app primitives: `PageHeading`, `Panel`, `Status`, `Person`, `Feedback`, `Loading`, `Empty`, `QueryState`, `Tabs`, `Table`, `ActionLink`, `Modal`, `Pager`
│   │   ├── Editor.tsx             # Declarative React Hook Form + Zod dynamic form builder (`Editor`)
│   │   └── DecisionTable.tsx      # Shared approve/reject table + reason modal for leave & attendance corrections
│   ├── features/
│   │   ├── auth/
│   │   │   ├── Auth.tsx           # Unified auth view (`login`, `register`, `forgot-password`, `reset-password`, `verify-email`, `invite`) + demo role shortcuts
│   │   │   └── schema.ts          # `authSchema(mode)` Zod validation
│   │   ├── onboarding/
│   │   │   └── Onboarding.tsx     # `WorkspacePicker` (`/select-workspace`) + 5-step `Onboarding` wizard
│   │   ├── workspace/
│   │   │   ├── DashboardPage.tsx  # `DashboardPage` (live summary vs demo metrics/charts) + `AttendanceTrend` Recharts component
│   │   │   └── WorkspaceTools.tsx # `Reports`, `Settings`, and `Help` views (demo-gated)
│   │   ├── employees/
│   │   │   ├── Employees.tsx      # Directory (TanStack Table + CSV export), employee profile tabs, create/edit/archive flows
│   │   │   └── Departments.tsx    # Department list, detail view, and creation form
│   │   ├── attendance/
│   │   │   └── AttendancePage.tsx # Daily log, monthly calendar, corrections (`DecisionTable`), policies, reports (demo)
│   │   ├── shifts/
│   │   │   └── Shifts.tsx         # Weekly shift schedule grid, draft publishing, templates, availability (demo)
│   │   ├── leave/
│   │   │   └── LeavePage.tsx      # Leave requests (`DecisionTable`), team calendar, balances, policies, holidays (demo)
│   │   ├── payroll/
│   │   │   └── Payroll.tsx        # Illustrative payroll runs, review checklist, approval, payslips, CSV export (demo, owner-only)
│   │   ├── employee-portal/
│   │   │   └── EmployeePortal.tsx # Employee self-service dashboard, check-in/out, shifts, leave, payslips, profile, `Notifications` (demo)
│   │   └── platform-admin/
│   │       └── PlatformAdmin.tsx  # Platform admin overview, organizations, accounts, and simulated system health (demo)
│   ├── layouts/
│   │   ├── AuthLayout.tsx         # Split-screen layout pairing auth forms with `@tavernum/ui/dashboard` preview
│   │   ├── Shell.tsx              # `WorkspaceLayout`, `EmployeeLayout`, `AdminLayout`, nav groups, search, drawer, tenant cache cleanup
│   │   └── layout-store.ts        # Zustand store (`useLayoutStore`) for sidebar collapse toggle
│   ├── mocks/
│   │   ├── browser.ts             # MSW `setupWorker(...handlers)`
│   │   ├── fixtures.ts            # Deterministic Indian SMB fixtures (`juniper`, `saffron`, `accounts`, `makeTenant`)
│   │   ├── handlers.ts            # Stateful in-memory MSW REST handlers mirroring & extending `/api/v1`
│   │   └── mockServiceWorker.js   # MSW service worker script served by Vite dev middleware
│   ├── services/
│   │   ├── api-client.ts          # `api()` fetch wrapper, `ApiError`, `messageFor`, in-memory `X-CSRF-Token` handling
│   │   ├── contracts.ts           # TypeScript domain & API contract types (`Session`, `Membership`, `Employee`, `Summary`, etc.)
│   │   ├── mode.ts                # `demoEnabled` flag (`DEV && VITE_ENABLE_MOCKS === 'true'`)
│   │   └── queries.ts             # TanStack Query hooks (`useSession`, `useAccountAction`, `useSignOut`, `useResource`, `useEmployee`, `useResourceWrite`, `useOrganization`, `useSummary`)
│   ├── styles/
│   │   └── workspace.css          # Application shell, tables, filters, forms, cards, and responsive layout styles
│   └── utils/
│       ├── export.ts              # `downloadCsv()` with formula-injection neutralization
│       ├── format.ts              # UTC/timezone date helpers (`localClock`, `localTimestamp`), `workingTime`, `money()` (INR paise)
│       └── permissions.ts         # `can(role, capability)` RBAC helper and `membershipHome()` route resolver
└── tests/
    ├── unit/domain.test.ts        # Unit tests for formatting, timezone math, paise formatting, RBAC, auth schema
    ├── integration/
    │   ├── editor.test.tsx        # React Testing Library test for `Editor` validation and submission
    │   └── mock-api.test.ts       # Vitest + MSW node server tests for tenant/role isolation & business rules
    ├── e2e/workflows.spec.ts      # Playwright E2E suite in MSW demo mode (port 5184)
    └── live/workspace.spec.ts     # Playwright E2E suite against live NestJS + PostgreSQL API (port 5185)
```

---

## 5. `landing-page/` (`@tavernum/landing-page`)

```text
landing-page/
├── .env.example                   # VITE_APP_URL=http://localhost:5174
├── index.html                     # Public HTML entry
├── package.json                   # React 19, Vite 8, React Router 7, Framer Motion, Lucide, Tailwind CSS, @tavernum/ui
├── tsconfig.json                  # Strict TS config
├── vite.config.ts                 # Vite dev/preview on port 5173
├── public/
│   └── favicon.png
└── src/
    ├── main.tsx                   # Mounts React root with Inter/Manrope fonts and `theme.css`
    ├── App.tsx                    # `Navigation`, `Footer`, `Information` (/contact, /privacy, /terms), `AccountRedirect`
    ├── account-links.ts           # `accountUrl()` targeting `VITE_APP_URL`
    ├── theme.css                  # Imports `@tavernum/ui/theme.css` + marketing page sections & responsive styles
    ├── components/
    │   └── AccountCta.tsx         # CTA linking to `<VITE_APP_URL>/register` with optional `?plan=` query param
    ├── data/
    │   └── marketing.ts           # `faq` copy tuples
    └── pages/
        └── Home.tsx               # `Hero`, `Problem`, `Features`, `ProductExperience` (interactive `@tavernum/ui/dashboard`), `HowItWorks`, `Solutions`, `Pricing`, `Faq`
```

---

## 6. `packages/ui/` (`@tavernum/ui`)

```text
packages/ui/
├── package.json                   # Exports `./components`, `./dashboard`, `./demo-plans`, `./theme.css`
└── src/
    ├── theme.css                  # Tailwind v4 `@import "tailwindcss"`, `@theme` brand tokens (`--color-forest`, `--color-ivory`, etc.), shared widget styles
    ├── components/
    │   ├── Shared.tsx             # `Brand`, `Cta`, `Reveal`, `Eyebrow`
    │   ├── Dashboard.tsx          # Interactive product preview (`Dashboard`, `Directory`, `Schedule`, `Payroll`, `Leave`, `ApprovedNotice`)
    │   └── AttendanceChartGraphic.tsx # Lazy-loaded Recharts chart graphic for marketing & auth previews
    └── data/
        ├── demo.ts                # Static sample arrays (`people`, `attendance`, `payroll`, `schedule`, `metrics`)
        └── plans.ts               # Illustrative pricing plans (`Starter`, `Growth`, `Business`)
```

---

## 7. Naming & Organization Conventions

- **Package naming**: Scoped workspace names `@tavernum/landing-page`, `@tavernum/frontend`, `@tavernum/backend`, and `@tavernum/ui`.
- **Backend modules**: Feature folders under `backend/src/<domain>/` group `<domain>.module.ts` (containing controller + `@Module`), `<domain>.service.ts`, and `<domain>-input.ts` (Zod schemas + inferred TS types). Note that `backend/src/` currently places domain folders directly at `src/<domain>/` (rather than `src/modules/<domain>/` sketched in `docs/Tavernum_Tech_Stack.md`).
- **Frontend modules**: Feature folders under `frontend/src/features/<domain>/` group self-contained lazy-loaded feature views (`PascalCase.tsx`, e.g., `Employees.tsx`, `AttendancePage.tsx`, `DashboardPage.tsx`) alongside feature-local schemas (`schema.ts`) when needed. Cross-feature infrastructure lives in `app/`, `components/`, `layouts/`, `services/`, `mocks/`, `styles/`, and `utils/`.
- **Styling**: Both `landing-page` and `frontend` import `@tavernum/ui/theme.css` as their base Tailwind CSS v4 + `@theme` token layer, adding app-specific stylesheets (`landing-page/src/theme.css`, `frontend/src/theme.css`, `frontend/src/styles/workspace.css`) with semantic `app-*` and `shell-*` CSS classes.

---

## 8. Where New Code Belongs

| Change Type | Target Location & Guidance |
| --- | --- |
| **New backend domain module** (e.g., attendance, shifts, leave, payroll) | Create `backend/src/<domain>/` with `<domain>-input.ts` (Zod schemas), `<domain>.service.ts` (injecting `Database` and `WorkspaceService`), and `<domain>.module.ts` (controller guarded by `@UseGuards(SessionGuard)`). Import the module in `backend/src/app.module.ts`. |
| **Database schema changes** | Edit `backend/prisma/schema.prisma` (maintain `organizationId` composite FKs `[organizationId, id]` for tenant isolation), generate a tracked SQL migration via `pnpm --filter @tavernum/backend db:migrate`, and regenerate the client. |
| **New API contracts & query hooks** | Add/update TypeScript types in `frontend/src/services/contracts.ts`, add TanStack Query hooks (with `tenantKey(orgId)`) in `frontend/src/services/queries.ts`, and update MSW handlers in `frontend/src/mocks/handlers.ts` if demo mode should mirror the endpoint. |
| **Connecting an existing demo feature to live API** | Ensure the backend endpoints exist under `/api/v1/organizations/:organizationId/...`, move the route and nav item outside `demoEnabled` checks in `frontend/src/app/App.tsx` and `frontend/src/layouts/Shell.tsx`, and add live Playwright tests in `frontend/tests/live/`. |
| **New frontend workspace feature** | Add a feature module under `frontend/src/features/<feature>/`, lazy-load it in `frontend/src/app/App.tsx`, register navigation in `frontend/src/layouts/Shell.tsx` (with `capability` if role-restricted), and keep generic UI primitives in `frontend/src/components/`. |
| **Shared brand tokens or marketing/auth preview UI** | Place in `packages/ui/src/` and expose via `packages/ui/package.json` `exports`. Keep `packages/ui/` strictly browser-safe and free of backend/Prisma types or business logic. |
| **Landing page content or marketing sections** | Place in `landing-page/src/` (`pages/`, `components/`, `data/`). Do not add authenticated workspace views or API clients to `landing-page/`. |
| **Tests** | Pure formatting/permission/schema tests → `frontend/tests/unit/`; RTL component & MSW node tests → `frontend/tests/integration/`; Playwright demo flows → `frontend/tests/e2e/`; live API + PostgreSQL integration tests → `backend/test/` and `frontend/tests/live/`. |

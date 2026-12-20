# Tavernum — Technical Architecture and Codex Instructions

> Where work comes together.

## 1. Objective

Build Tavernum as a sustainable, affordable, secure multi-tenant workforce management SaaS for small and medium-sized businesses. Prioritize maintainability, predictable costs, accessibility and incremental delivery over premature infrastructure complexity.

Read `docs/Tavernum_Product_Description.md` and `docs/Tavernum_Codex_Prompt.md` if present. This document governs technical architecture and folder organization; preserve the existing visual direction and working functionality.

## 2. Repository structure

Use a pnpm workspace monorepo with three independently runnable and deployable applications at the repository root. The public landing page must NOT be inside the authenticated frontend application.

```text
Tavernum/
├── landing-page/              # Public marketing website
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── sections/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── frontend/                  # Authenticated business and employee app
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── onboarding/
│   │   │   ├── dashboard/
│   │   │   ├── employees/
│   │   │   ├── departments/
│   │   │   ├── attendance/
│   │   │   ├── shifts/
│   │   │   ├── leave/
│   │   │   ├── payroll/
│   │   │   ├── employee-portal/
│   │   │   └── settings/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── styles/
│   │   └── main.tsx
│   ├── tests/
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── backend/                   # NestJS REST API
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── organizations/
│   │   │   ├── employees/
│   │   │   ├── departments/
│   │   │   ├── attendance/
│   │   │   ├── shifts/
│   │   │   ├── leave/
│   │   │   ├── payroll/
│   │   │   ├── reports/
│   │   │   └── audit/
│   │   ├── common/
│   │   ├── config/
│   │   ├── database/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── test/
│   ├── Dockerfile
│   └── package.json
├── packages/
│   ├── ui/                    # Shared UI and brand tokens
│   ├── types/                 # Shared public API contracts
│   ├── validation/            # Shared Zod schemas
│   └── config/                # Shared tooling configuration
├── docs/
│   ├── Tavernum_Product_Description.md
│   ├── Tavernum_Codex_Prompt.md
│   └── Tavernum_Tech_Stack.md
├── infrastructure/
├── .github/workflows/
├── compose.yaml
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

Treat the tree as a target architecture, not a requirement to generate empty folders. Inspect existing files first and migrate incrementally without deleting working code or overwriting user changes.

## 3. Technology stack

| Layer | Technology |
|---|---|
| Language | TypeScript, strict mode |
| Landing page and frontend | React, Vite, React Router |
| Styling and UI | Tailwind CSS, shadcn/ui, Lucide React |
| Animation | Motion (Framer Motion), reduced-motion support |
| Charts | Recharts |
| Server state | TanStack Query |
| Local global state | Zustand only where needed |
| Forms and validation | React Hook Form, Zod |
| Backend | Node.js LTS, NestJS with Express adapter |
| API | Versioned REST, OpenAPI documentation |
| Database | PostgreSQL hosted on Supabase |
| ORM | Prisma and tracked migrations |
| Authentication | Server-side sessions, secure cookies, Argon2id |
| Testing | Vitest for web/shared code, NestJS-compatible unit/integration tests, Playwright E2E |
| Tooling | pnpm workspaces, ESLint, Prettier |
| Infrastructure | Docker, Docker Compose, GitHub Actions |
| Later additions | Redis, BullMQ, Socket.IO, Cloudflare R2, Resend, Razorpay, Sentry |

Use supported stable versions, pin the package manager and commit the lockfile. Do not install deferred dependencies until needed. Keep shared packages browser-safe; never expose Prisma or server secrets to browser bundles.

## 4. Application boundaries

- `landing-page`: marketing, features, solutions, pricing, about, FAQ and product previews. Use mock data only for demos. Login and registration CTAs link to the frontend using a configured application URL. No private employee data or backend credentials. Ensure public pages have useful metadata and crawlable content; consider prerendering static routes.
- `frontend`: authentication, onboarding, business dashboard, manager workflows and employee portal. Use role-aware navigation and protected routes; backend authorization remains mandatory. Admin functionality can be added as a separately protected feature later.
- `backend`: authoritative authentication, authorization, business logic, database access, reports and integrations. No presentation code.
- `packages`: shared UI primitives, brand tokens, validation and API contracts. Do not share private database entities as public response types.

Suggested local ports are 5173 for the landing page, 5174 for the frontend, and 3000 for the API. NestJS connects to Supabase using its Session pooler. Suggested production topology: `tavernum.example` for marketing, `app.tavernum.example` for the application, and `/api` proxied to the backend on the app origin. A same-origin API proxy simplifies cookie security; if using a separate API origin, configure explicit credentialed CORS and CSRF protections.

## 5. Backend architecture and data integrity

Start with a modular monolith. Each module owns its controllers, services, validation and domain logic. Keep controllers thin. Use dependency injection and transactions for multi-record operations. Expose `/api/v1` endpoints, consistent error responses, pagination and a health endpoint. Generate OpenAPI documentation without exposing sensitive production internals.

Use a shared PostgreSQL database with tenant-scoped records. Core entities: User, Session, Organization, Membership, Location, Department, Employee, AttendanceRecord, Shift, ShiftAssignment, LeaveRequest, LeavePolicy, PayrollRun, PayrollItem and AuditLog. Add tasks, notifications and subscriptions when their phases begin.

Derive organization membership from authenticated server-side context; never trust a client-supplied organization ID without verifying membership. Enforce tenant-scoped queries and composite constraints/foreign keys where appropriate. Consider PostgreSQL row-level security as defense in depth, with explicit connection/transaction handling and tests. Test cross-tenant access denial for reads, writes, exports and document access. Use database transactions, unique constraints and indexes for integrity and performance.

Store timestamps consistently in UTC and retain the organization's timezone for business-day calculations. Use fixed-precision decimals or integer paise for money. Do not use floating-point payroll arithmetic. Preserve payroll calculation inputs and approval history. Basic payroll is not statutory compliance; do not claim PF, ESI, TDS or other legal compliance without separate implementation and review.

## 6. Security and privacy

- Hash passwords with Argon2id; never store plaintext passwords.
- Store revocable server-side sessions in PostgreSQL initially; Redis is optional later. Rotate sessions on authentication and privilege changes. Set appropriate expiry and secure, HttpOnly, SameSite cookies.
- Enforce RBAC for business owners, managers, employees and future platform administrators. Scope manager access to authorized teams.
- Validate all inputs on the server. Apply rate limiting, Helmet, HTTPS, CSRF protection and origin checks.
- Keep secrets server-side; commit only `.env.example` with placeholders. Never expose secrets through Vite environment variables.
- Use private document storage and short-lived signed URLs when documents are introduced. Do not cache sensitive employee or payroll responses in a PWA service worker.
- Record security-relevant audit events without logging passwords, session tokens or unnecessary personal data.
- Add administrator MFA before commercial rollout. Define retention, deletion, backup and restore procedures and review applicable privacy obligations.

## 7. Deployment and sustainability

| Component | Proposed provider |
|---|---|
| Landing page | Cloudflare Pages |
| Frontend | Cloudflare Pages, separate project |
| Backend | Render, Docker deployment |
| PostgreSQL | Supabase |
| Optional Redis | Upstash, verify BullMQ compatibility before use |
| Optional file storage | Cloudflare R2 |
| Optional transactional email | Resend |
| Optional subscription billing | Razorpay |
| Optional monitoring | Sentry |

Provider choices and prices are not verified or binding. Use free tiers only for prototypes where appropriate. For paying customers, select reliable uptime, adequate backups and tested recovery. Prefer standard PostgreSQL, portable Docker builds and provider-independent application code. Avoid Kubernetes and microservices until measured demand justifies them.

## 8. Developer workflow

Configure root scripts for `dev`, `build`, `lint`, `typecheck` and `test`, plus individual application scripts. Provide commands to start each app independently. Connected development uses a dedicated Supabase project. The frontend sample-data demo can run offline. Document database setup, migration and seed commands. Seed only fictional employee and organization data. Use `.env.example` files where needed and validate configuration at startup.

CI must install from the lockfile, lint, typecheck, test and build all affected applications. Run backend integration tests against an isolated test database. Include end-to-end coverage for onboarding, attendance, leave approval and tenant isolation. Never run destructive migrations against production automatically without an appropriate release procedure.

## 9. Implementation phases

1. Inspect repository and existing UI; establish workspace and shared brand tokens. Keep landing page, frontend and backend separate.
2. Build or migrate the public landing page using the existing design prompt. Configure links to the frontend.
3. Build the authenticated frontend with mock data behind a replaceable API service layer. Include loading, empty, error and responsive states.
4. Establish NestJS, PostgreSQL, Prisma, configuration, health checks, authentication and tenant authorization.
5. Implement employee and department management, attendance, scheduling, leave and basic payroll incrementally. Integrate frontend with real API endpoints as each module is ready.
6. Add reports, audit logs, automated tests and deployment configuration; verify security and tenant isolation before pilot use.
7. Add subscriptions, storage, email, background jobs, real-time features and PWA support only as justified. Native apps, advanced payroll and microservices remain future scope.

## 10. Codex execution rules

Inspect the current repository before editing. Report existing architecture and proposed changes. Preserve existing designs and user work. Do not rewrite working applications unnecessarily. Implement only the phase requested by the user; if no phase is specified, begin with workspace setup and landing-page separation. Do not claim mock authentication or payroll is production-ready. Avoid fabricated business metrics and testimonials. Run relevant builds, lint, type checks and tests; report failures and blockers accurately. Update the README with exact commands and document any architectural deviations.

## 11. Acceptance criteria

- Three distinct root folders: `landing-page/`, `frontend/`, `backend/`.
- Each application has its own package manifest and independent build/dev commands.
- Shared workspace dependencies resolve from a committed lockfile.
- Public website and authenticated application are independently deployable.
- Marketing CTAs route to the configured frontend URL.
- Backend secrets never enter public bundles.
- Existing working functionality and visual identity are preserved.
- Implemented phases build and pass relevant tests, or outstanding failures are explicitly reported.

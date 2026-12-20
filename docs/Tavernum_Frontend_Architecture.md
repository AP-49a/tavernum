# Tavernum — Frontend Architecture and Codex Implementation Prompt

## 1. Objective and scope

Act as a senior frontend engineer. Build Tavernum, a multi-tenant workforce management SaaS for small and medium-sized Indian businesses. Tagline: **Where work comes together.** Build a maintainable, responsive application for business owners, managers, employees and platform administrators.

Before editing, inspect the repository and read `docs/Tavernum_Product_Description.md`, `docs/Tavernum_Codex_Prompt.md` and `docs/Tavernum_Tech_Stack.md` if present. This document governs the application frontend; the earlier marketing prompt governs the landing page. Preserve existing working functionality, branding and designs. Do not overwrite unrelated files or rebuild the landing page. Report conflicts and missing documentation.

## 2. Repository boundaries

```text
Tavernum/
├── landing-page/           # Independent public marketing site
├── frontend/               # Authentication and workforce application
├── backend/                # NestJS API and PostgreSQL/Prisma
├── packages/
│   ├── ui/
│   ├── types/
│   ├── validation/
│   └── config/
├── docs/
├── infrastructure/
├── .github/workflows/
├── pnpm-workspace.yaml
├── package.json
└── compose.yaml
```

Use pnpm workspaces. Keep each application independently buildable and deployable. Local ports are 5173 for the landing page, 5174 for the frontend, and 3000 for the backend. The backend connects to a hosted Supabase database. Configure URLs via environment variables; marketing CTAs link to frontend authentication. Do not implement backend services in this phase.

## 3. Technology stack

- React, TypeScript (strict), Vite, React Router.
- Tailwind CSS, shadcn/ui, Lucide React, Motion for restrained animations.
- TanStack Query for server state; Zustand for non-sensitive UI state.
- React Hook Form and Zod for forms and validation.
- Recharts for analytics; TanStack Table where complex tables warrant it.
- Mock Service Worker (MSW) for development/test API simulation.
- Vitest, React Testing Library, Playwright, ESLint and consistent formatting.
- Integrate with NestJS REST API and secure cookie-based sessions when available.
- Reuse compatible installed versions; avoid duplicate libraries and unnecessary dependencies. Commit the lockfile.

## 4. Feature-based folder architecture

```text
frontend/
├── public/
│   ├── favicon.svg
│   └── logos/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx
│   │   ├── providers.tsx
│   │   └── query-client.ts
│   ├── assets/{fonts,images,logos}/
│   ├── components/{ui,common,charts,tables,forms,feedback,navigation}/
│   ├── layouts/
│   │   ├── AuthLayout.tsx
│   │   ├── OnboardingLayout.tsx
│   │   ├── WorkspaceLayout.tsx
│   │   ├── EmployeeLayout.tsx
│   │   └── AdminLayout.tsx
│   ├── features/
│   │   ├── auth/
│   │   ├── onboarding/
│   │   ├── dashboard/
│   │   ├── organizations/
│   │   ├── employees/
│   │   ├── departments/
│   │   ├── locations/
│   │   ├── attendance/
│   │   ├── shifts/
│   │   ├── leave/
│   │   ├── payroll/
│   │   ├── tasks/
│   │   ├── reports/
│   │   ├── notifications/
│   │   ├── announcements/
│   │   ├── documents/
│   │   ├── subscriptions/
│   │   ├── settings/
│   │   ├── employee-portal/
│   │   └── platform-admin/
│   ├── hooks/
│   ├── services/{api-client.ts,endpoints.ts,error-handler.ts}
│   ├── stores/
│   ├── guards/
│   ├── types/
│   ├── schemas/
│   ├── constants/
│   ├── config/
│   ├── utils/
│   ├── mocks/{handlers,fixtures}/
│   ├── styles/{globals.css,theme.css,tokens.css}
│   ├── pages/{NotFound.tsx,Unauthorized.tsx,ServerError.tsx}
│   └── main.tsx
├── tests/{unit,integration,e2e}/
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

Braces denote multiple entries, not literal directory names. Create directories only when needed. Each substantial feature owns its pages, components, hooks, API service, schemas, types and tests. Export a small public interface through `index.ts`. Keep domain-specific components within features and generic primitives in shared components. Avoid circular imports and giant page components.

Example: `features/employees/{pages,components,hooks,services,schemas,types}` with EmployeesPage, EmployeeDetailsPage, EmployeeForm, EmployeeTable, EmployeeFilters, useEmployees, employees.api.ts and employee.schema.ts.

## 5. Design system

Light-first, professional and information-dense without clutter. Preserve Tavernum's visual identity; do not copy the marketing site hero aesthetic into the application.

| Token | Value |
|---|---|
| Primary | #163D35 |
| Background | #F7F6F0 |
| Surface | #FFFFFF |
| Sage accent | #A8BFA3 |
| Primary text | #192321 |
| Secondary text | #68736E |
| Border | #E2E5DF |
| Gold accent | #C6A66B |
| Success | #15803D |
| Warning | #B45309 |
| Error | #DC2626 |
| Information | #2563EB |

Use Manrope headings and Inter body text. Page headings 28px, section headings 20px, cards 16px, body 14px, labels 12px, metrics 28–32px. Use an approximately 4/8px spacing scale, restrained shadows and 8–12px corner radii. Check contrast rather than assuming every palette combination is accessible. Avoid glassmorphism, glowing effects, gratuitous gradients and repetitive oversized cards. Use subtle transitions and respect reduced motion.

Shared components: buttons, inputs, selects, date pickers, dialogs, drawers, dropdowns, tooltips, badges, avatars, tables, pagination, filters, breadcrumbs, tabs, charts, calendar, skeletons, empty states, error states, alerts, toasts and confirmation dialogs. Use consistent status labels and icons, never color alone.

## 6. Authentication and onboarding

Routes: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite/:token`, `/select-workspace`, `/onboarding/*`.

Registration collects owner name, work email, password and business information. Onboarding steps: business profile; location and timezone; working days/hours and holidays; departments; optional employee invitations; completion. Support back navigation, validation and skipping optional steps. Redirect authenticated users according to workspace membership, onboarding state and role. Handle expired invitations, invalid links, session expiry and unauthorized access. Mock authentication must be explicitly development-only; never imply real authentication exists.

## 7. Workspace application shell

Base route: `/workspace/:organizationId`. All relative workspace routes below are nested under this prefix. Desktop: collapsible sidebar, top bar, workspace switcher, global search, notifications, profile menu, breadcrumbs and contextual actions. Tablet/mobile: responsive drawer navigation and readable tables or alternative list layouts. Preserve navigation state without storing sensitive data.

Navigation groups: Overview (Dashboard); Workforce (Employees, Departments, Locations); Operations (Attendance, Shifts, Leave, Tasks); Finance (Payroll); Insights (Reports); Communication (Announcements); Administration (Settings, Subscription, Help). Show only authorized and enabled modules. Do not show dead links for deferred features.

## 8. Workspace screens and workflows

### Dashboard — `/dashboard`
Display active employee count, present/absent/on-leave counts, weekly attendance trend, today's shifts, pending approvals, recent activity, department distribution, upcoming holidays and quick actions. Payroll summary only for authorized users. Define metric meanings consistently and distinguish not-yet-recorded attendance from confirmed absence.

### Tavernum People — `/employees`
Routes: `/employees`, `/employees/new`, `/employees/:employeeId`, `/employees/:employeeId/edit`, `/employees/invitations`, `/employees/archived`.
Employee directory: name/avatar, employee ID, department, designation, employment status, actions; search, filters, sorting, pagination, selection and authorized export. Add/edit employee form with validation and confirmation. Profile tabs: overview, personal, employment, attendance, shifts, leave, payroll, documents and activity. Hide restricted tabs. Support invitation status and archive confirmation; avoid destructive deletion by default.

### Departments and locations
Routes: `/departments`, `/departments/new`, `/departments/:departmentId`, `/locations`, `/locations/:locationId`.
Department list and details with managers, employee counts and assigned members. Location management is post-MVP; design extension points for branch-specific working policies.

### Tavernum Time — `/attendance`
Routes: `/attendance`, `/attendance/daily`, `/attendance/monthly`, `/attendance/corrections`, `/attendance/policies`, `/attendance/reports`.
Daily table: employee, check-in, check-out, working hours, status and actions. Filters for date, department and status. Monthly calendar, attendance correction request/review, policy settings and authorized exports. Statuses: Present, Absent, Late, On Leave, Half Day, Holiday, Not Recorded. Display breaks and timezone correctly; authoritative calculations come from backend. QR and location attendance are future features.

### Tavernum Shifts — `/shifts`
Routes: `/shifts`, `/shifts/templates`, `/shifts/new`, `/shifts/availability`, `/shifts/requests`.
Weekly schedule grid with employees as rows and days as columns; mobile agenda view. Create/edit shift, assign employees, reusable shift templates, conflict warnings, publish schedule and review exchange requests. Provide keyboard-accessible alternatives to drag-and-drop. Advanced recurring shifts and drag-and-drop can follow MVP.

### Tavernum Leave — `/leave`
Routes: `/leave`, `/leave/requests`, `/leave/calendar`, `/leave/balances`, `/leave/policies`, `/leave/holidays`.
Show pending requests, balances and team availability. Approve/reject with reason and confirmation. Support casual, sick, earned, unpaid and custom leave types. Clearly distinguish pending, approved, rejected and cancelled requests. Backend determines balances and eligibility.

### Tavernum Pay — `/payroll`
Routes: `/payroll`, `/payroll/runs`, `/payroll/runs/new`, `/payroll/runs/:runId`, `/payroll/structures`, `/payroll/salaries`, `/payroll/payslips`, `/payroll/history`.
Workflow: select period → review attendance → preview earnings/deductions → review exceptions → approve → generate payslips. Display gross pay, deductions, net pay and status. Use INR and Indian number formatting. Backend is authoritative; represent money as decimal strings or integer paise, not floating-point calculations. Mock payroll must be clearly illustrative. No bank transfers or claims of statutory compliance in MVP.

### Tavernum Tasks — `/tasks` (post-MVP)
Routes: `/tasks`, `/tasks/mine`, `/tasks/board`, `/tasks/new`, `/tasks/:taskId`. Lightweight task list and Kanban with To Do, In Progress, In Review and Completed; assignee, priority, due date and details. Avoid building a full project management suite.

### Tavernum Insights — `/reports`
Routes: `/reports`, `/reports/attendance`, `/reports/hours`, `/reports/payroll`, `/reports/leave`, `/reports/workforce`, `/reports/overtime`, `/reports/tasks`.
Basic attendance/workforce reports in MVP; advanced reports later. Use line/bar/area/donut charts only when useful, with accessible text or table alternatives. Date-range and department filters; authorized CSV exports. Never invent real metrics.

### Communication
Routes: `/notifications`, `/announcements`. Notification centre with read/unread state, schedule updates, leave decisions, attendance corrections and payslip availability. Initial API polling or refresh is sufficient; defer Socket.IO. Announcements can follow MVP.

### Settings
Routes: `/settings`, `/settings/profile`, `/settings/security`, `/settings/organization`, `/settings/work-policies`, `/settings/attendance`, `/settings/leave`, `/settings/payroll`, `/settings/permissions`, `/settings/notifications`, `/settings/appearance`, `/settings/billing`, `/settings/audit`, `/subscription`, `/help`.
Implement essential profile, organization and work-policy settings first. Advanced permissions, billing, MFA management and audit interfaces depend on backend capabilities. Never present unimplemented security controls as active.

## 9. Employee portal

Base route `/employee`; resolve the employee's authorized organization context and support workspace selection if multiple memberships exist. Mobile-first layout with bottom navigation: Home, Attendance, Shifts, Leave, More. Desktop may use a compact sidebar.

| Route | Screen |
|---|---|
| `/employee/dashboard` | Greeting, current shift, check-in action, working hours, leave balance, upcoming shifts, notifications |
| `/employee/attendance` | Check-in/out, current status, recorded time, pending/error feedback |
| `/employee/attendance/history` | Personal attendance and correction requests |
| `/employee/shifts` | Personal schedule |
| `/employee/leave` | Balances and request history |
| `/employee/leave/apply` | Validated leave application |
| `/employee/salary` | Personal salary summary |
| `/employee/payslips` | Authorized payslip access |
| `/employee/tasks` | Assigned tasks (later) |
| `/employee/announcements` | Organization updates (later) |
| `/employee/notifications` | Personal notifications |
| `/employee/profile` | Personal information |
| `/employee/settings` | Account preferences |

Prevent duplicate check-in/out submissions, handle slow networks and show server-confirmed results. Do not simulate successful attendance recording in production. PWA installation can follow MVP; do not cache sensitive API responses or payslips in service workers.

## 10. Platform administration

Base route `/admin`. Separate layout and authorization from organization owners. Routes: `/admin/dashboard`, `/admin/organizations`, `/admin/users`, `/admin/subscriptions`, `/admin/revenue`, `/admin/support`, `/admin/system-health`, `/admin/audit`, `/admin/feature-flags`, `/admin/settings`.

Before pilot, implement minimal organization/account management and platform status interfaces supported by the API. Advanced commercial and operational screens are later. Platform administrators must not automatically gain access to private employee or payroll data. Exceptional support access requires backend authorization and audit logging.

## 11. Roles and permissions

| Capability | Owner | Manager | Employee |
|---|---|---|---|
| Workspace dashboard | Yes | Scoped | No |
| Employee/department management | Yes | Scoped | No |
| Attendance and shifts | Organization | Assigned team | Own |
| Leave approval | Yes | Assigned team | No |
| Leave application | Own | Own | Own |
| Payroll | Authorized | Explicit permission | Own payslips |
| Tasks | Organization | Assigned team | Assigned tasks |
| Reports | Authorized | Scoped | No |
| Organization settings | Yes | Explicit permission | No |
| Subscription | Yes | No | No |

Implement AuthGuard, GuestGuard, RoleGuard, PermissionGuard and OnboardingGuard as appropriate. Derive permissions from authenticated membership, not a client-selected role. Frontend guards are UX controls only; the backend must enforce every operation and tenant boundary. Handle 401, 403 and 404 without leaking data. Include organization ID in tenant-scoped query keys; cancel and clear relevant cached queries on workspace changes/logout. Never trust a URL organization ID as proof of membership.

## 12. Data and API architecture

Central API client with configurable base URL, credentials included for session cookies, typed request/response contracts, normalized errors, abort signals and CSRF integration as required by backend. Coordinate CORS and cookie settings with backend; never use wildcard credentialed CORS. Use TanStack Query for fetching, caching, pagination, mutation invalidation and carefully chosen optimistic updates. Do not duplicate server state in Zustand. Use React Hook Form + Zod for forms; backend validation remains mandatory.

Keep fixtures and MSW handlers separate from production services. Mock realistic Indian names, departments, dates and INR amounts, multiple organizations, role variations, loading/empty/error states and validation failures. Provide deterministic fixtures for tests. Enable mocks only via explicit development/test configuration; production must not silently fall back to mock data. Do not invent backend contracts as finalized: document proposed endpoints and reconcile with existing API before integration.

Use organization timezone for attendance and scheduling; preserve date-only values where appropriate and exchange timestamps in ISO 8601. Support server-side filtering/pagination for large datasets. Avoid downloading all employee data unnecessarily.

## 13. Security, accessibility and performance

- Never store passwords, session tokens, payroll or employee records in localStorage. Only non-sensitive UI preferences may persist there.
- Use secure session cookies, server-enforced authorization, CSRF protection and private document access through backend contracts. Do not log sensitive data or put secrets in Vite environment variables.
- Avoid unsafe HTML injection. Require confirmation for destructive or high-impact actions. Show meaningful errors without exposing internal details.
- Target WCAG 2.2 AA: semantic HTML, labels, focus visibility, keyboard navigation, accessible dialogs, contrast, reduced motion and live feedback.
- Test mobile, tablet and desktop layouts; prevent page-level horizontal overflow. Allow intentional scrolling inside complex tables/calendars with mobile alternatives.
- Lazy-load route groups and heavy modules; avoid unnecessary rerenders and oversized assets. Use skeletons, error boundaries and route-level fallback states.

## 14. Implementation roadmap

1. Inspect repository, document existing architecture and conflicts, establish frontend package and scripts.
2. Implement design tokens, shared UI primitives, application providers, routing and responsive layouts.
3. Implement authentication/onboarding interfaces, mock sessions, membership-aware guards and mock API infrastructure.
4. Build workspace dashboard, employee directory/profile/forms and department management.
5. Build attendance and shift scheduling workflows.
6. Build leave requests, approvals, balances and calendar.
7. Build basic payroll review and payslip interfaces with clearly labeled mock data.
8. Build mobile-first employee portal, notifications, essential reports and settings.
9. Integrate real backend when available; verify tenant isolation, permissions, errors and session handling.
10. Add minimal platform administration before pilot; perform accessibility, responsiveness and regression testing.
11. Defer tasks, advanced analytics, multiple locations, commercial billing, recruitment, PWA and advanced real-time features until needed.

Start with phases 1–2, then proceed in testable increments. Do not generate empty placeholder modules merely to match the future tree. Keep unfinished features hidden or explicitly marked unavailable. Do not alter the landing page or backend without a separate requirement.

## 15. Testing and acceptance criteria

- Unit tests: formatting, validation, permission helpers, date/time and money display.
- Component/integration tests: forms, filters, loading/error/empty states, navigation and mock API mutations.
- Playwright: owner onboarding, employee management, attendance, shift assignment, leave approval, payroll preview, employee portal and unauthorized route access.
- Test cross-organization cache isolation, logout, expired sessions, duplicate submissions and restricted salary visibility. Real backend authorization tests are mandatory before production.
- Verify layouts at approximately 360, 768, 1024 and 1440px; keyboard navigation and reduced-motion settings.
- Run repository-appropriate lint, typecheck, tests and production build. Do not claim checks passed unless actually run. Record failures and blockers.
- Ensure independent frontend startup/build, no broken navigation, no unintended changes to landing-page or backend, no production mock fallback, and no secrets committed.

## 16. Deliverables and reporting

Deliver working code in `frontend/`, reusable components, documented routes, mock fixtures, tests, `.env.example` and a frontend README with setup commands, environment variables, demo roles and integration notes. Maintain a concise implementation checklist showing completed and deferred modules. At the end of each phase, report changed files, architectural decisions, commands executed, test results, known limitations and next steps. Do not claim deployment, real authentication, payroll compliance or production readiness without verification.

The route map, module priorities and UI details are proposed architecture. Preserve established requirements, flag contradictions and document any necessary deviations. The objective is a sustainable application, not a one-shot collection of static screens.

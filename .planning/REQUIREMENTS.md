# Requirements: Tavernum `v1.0` Live MVP

**Defined:** 2026-12-15  
**Core Value:** Business owners, managers, and employees run daily workforce operations against a single, tenant-isolated PostgreSQL source of truth with strict server-enforced authorization.

## v1.0 Requirements

### Multi-Role RBAC, Invitations & Security Hardening (Phase 1)

- [ ] **RBAC-01**: Organization owners can invite managers and employees via email/role/department/employee-link, generating time-limited single-use invitation tokens persisted in PostgreSQL.
- [ ] **RBAC-02**: Invited users can accept an invitation token to register or sign in and receive a `Membership` linked to their `Organization`, `Role` (`manager` or `employee`), and `Department`/`Employee` record.
- [ ] **RBAC-03**: Owners can update or revoke member roles/department assignments (`Membership`) and organization settings (`PATCH /api/v1/organizations/:organizationId`), with audit events recorded.
- [ ] **RBAC-04**: Backend enforces role and department-scoped authorization (`owner`, `manager` scoped to `departmentId`, `employee` restricted to self-service) across all existing and new endpoints with cross-tenant and cross-role denial tests.
- [ ] **SEC-01**: CSRF token lifecycle survives page reloads and multi-tab authentication without 403 races on early writes (`frontend/src/services/api-client.ts` + `backend/src/auth/sessions.ts`).
- [ ] **SEC-02**: Expired `Session` rows are cleaned up reliably, `AuthService.dummyHash` initialization is deterministic (`OnModuleInit`), and client/server field length validation aligns cleanly.
- [ ] **QUAL-01**: Workspace `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` scripts work cleanly across `backend/`, `frontend/`, `landing-page/`, and `packages/ui/` (including backend unit tests and CI workflow).

### Live Attendance (Phase 2)

- [ ] **TIME-01**: Prisma schema and migrations define `AttendanceRecord` and `AttendanceCorrection` (or unified correction workflow) scoped by `organizationId` and `employeeId` with UTC timestamps and organization-timezone business dates.
- [ ] **TIME-02**: Owners and scoped managers can list, filter (by date, department, status), record, and update daily attendance via `/api/v1/organizations/:organizationId/attendance`.
- [ ] **TIME-03**: Employees can check in and check out via `/api/v1/organizations/:organizationId/attendance/check` with duplicate-submission protection and server-computed status/working hours.
- [ ] **TIME-04**: Employees can submit attendance correction requests and owners/managers can approve or reject them with audit logging.
- [ ] **TIME-05**: Frontend `AttendancePage` and employee attendance views connect to live API endpoints when `VITE_ENABLE_MOCKS=false` (with loading, empty, error, and pagination states).

### Live Shift Scheduling (Phase 3)

- [ ] **SHFT-01**: Prisma schema and migrations define `ShiftTemplate` and `Shift` / `ShiftAssignment` scoped by `organizationId` and `employeeId`.
- [ ] **SHFT-02**: Owners and scoped managers can manage shift templates and create, update, publish, or remove shifts with server-side conflict detection.
- [ ] **SHFT-03**: Batch shift publishing executes atomically (single transaction / batch endpoint) so partial schedule publishes cannot occur.
- [ ] **SHFT-04**: Frontend `Shifts` schedule grid and employee personal shift view connect to live API endpoints.

### Live Leave Management & Holidays (Phase 4)

- [ ] **LEAV-01**: Prisma schema and migrations define `LeavePolicy`, `LeaveBalance`, and `LeaveRequest` scoped by `organizationId` and `employeeId`.
- [ ] **LEAV-02**: Organization holiday management supports listing, adding, and removing holidays (`Holiday`) beyond initial onboarding.
- [ ] **LEAV-03**: Employees can apply for leave (`casual`, `sick`, `earned`, `unpaid`, or policy-defined types) and cancel pending requests; backend enforces balances and overlap checks inside transactions.
- [ ] **LEAV-04**: Owners and scoped managers can approve or reject leave requests with reasons, atomically updating balances and recording audit events.
- [ ] **LEAV-05**: Frontend `LeavePage` and employee leave views connect to live API endpoints.

### Live Basic Payroll & Workspace Insights (Phase 5)

- [ ] **PAY-01**: Prisma schema and migrations define `PayrollRun` and `PayrollItem` (plus salary configuration on `Employee` or compensation structure) using integer paise (`Int` / `BigInt`) or fixed-precision `Decimal` — never floating point.
- [ ] **PAY-02**: Owners (and explicitly authorized managers if permitted) can create, review, and approve payroll runs derived from live attendance and leave data, generating immutable `PayrollItem` payslip snapshots.
- [ ] **PAY-03**: Non-statutory disclaimer is preserved and backend enforces strict owner/payroll-authorized access (employees can view only their own approved payslips).
- [ ] **PAY-04**: `WorkspaceService.summary` computes real live dashboard counts (present/absent/on-leave/not-recorded, weekly attendance trend, today's shifts, pending approvals, recent audit activity) and `Departments` uses server-aggregated headcounts without 100-record truncation.

### Employee Portal Live Wiring & MVP Verification (Phase 6)

- [ ] **PORTAL-01**: `/employee/*` routes resolve the authenticated employee's organization membership cleanly, gate against unauthorized owner/non-employee access as appropriate, and connect all self-service screens (dashboard, attendance, shifts, leave, payslips, profile) to live APIs.
- [ ] **PORTAL-02**: Production builds (`!demoEnabled`) expose all live MVP modules in navigation/routes without MSW fallback or dead demo links, while `/admin/*` stays explicitly gated until implemented.
- [ ] **PORTAL-03**: Live Playwright E2E suite and backend integration tests verify multi-role (`owner`, `manager`, `employee`) workflows, tenant isolation, session/CSRF behavior, and UI responsiveness/accessibility.

## Future Milestone Scope (Deferred Beyond `v1.0`)

- **Platform Admin Backend (`/admin/*`)** — Real cross-tenant organization/user management, support access audit, and system health metrics.
- **Reports Export & Notifications** — Server-generated CSV exports, persistent notification center, announcements, and optional Socket.IO/email delivery (Resend).
- **Shared Workspace Packages & Infra Hardening** — Extracting `packages/types`, `packages/validation`, `packages/config`, PostgreSQL RLS policies, Redis rate-limiting/queues, and reverse-proxy production compose topology.
- **Post-MVP Product Modules** — Locations/multi-branch policies, Tavernum Tasks (Kanban), document storage (Cloudflare R2), Razorpay subscriptions, MFA, recruitment (`Tavernum Hire`), PWA offline support, and statutory payroll compliance (PF/ESI/TDS).

## Traceability

| Requirement | Phase | Status |
| --- | --- | --- |
| RBAC-01, RBAC-02, RBAC-03, RBAC-04, SEC-01, SEC-02, QUAL-01 | Phase 1 | Pending |
| TIME-01, TIME-02, TIME-03, TIME-04, TIME-05 | Phase 2 | Pending |
| SHFT-01, SHFT-02, SHFT-03, SHFT-04 | Phase 3 | Pending |
| LEAV-01, LEAV-02, LEAV-03, LEAV-04, LEAV-05 | Phase 4 | Pending |
| PAY-01, PAY-02, PAY-03, PAY-04 | Phase 5 | Pending |
| PORTAL-01, PORTAL-02, PORTAL-03 | Phase 6 | Pending |

---
*Last updated: 2026-12-15 after brownfield onboarding (`/gsd-onboard`)*

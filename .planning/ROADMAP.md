# Roadmap: Tavernum `v1.0` Live MVP

## Overview

Tavernum already has a working pnpm monorepo with a separate `landing-page/`, a React/Vite `frontend/` (supporting both MSW demo mode and live mode), a NestJS/Prisma/PostgreSQL `backend/` covering owner auth, onboarding, departments, and employees, and shared brand primitives in `packages/ui/`. This roadmap transitions the remaining core workforce workflows from MSW mocks to live, tenant-isolated PostgreSQL endpoints and multi-role verification.

## Phases

- [ ] **Phase 1: Multi-Role RBAC, Invitations & Security/CI Hardening** — Enable manager/employee account provisioning, complete organization settings & role enforcement, fix CSRF/session reliability, and close workspace lint/test gaps.
- [ ] **Phase 2: Live Attendance & Employee Check-In/Out** — Persist daily attendance and correction requests in PostgreSQL with timezone-accurate calculations and live frontend wiring.
- [ ] **Phase 3: Live Shift Scheduling & Templates** — Persist shift templates and rosters with conflict checking, atomic publishing, and live schedule UI integration.
- [ ] **Phase 4: Live Leave Management & Holiday Calendars** — Persist leave policies, balances, requests, approvals, and full holiday management with transactional balance integrity.
- [ ] **Phase 5: Live Basic Payroll, Payslips & Dashboard Summary** — Implement integer-paise/decimal payroll runs and payslip snapshots alongside live server-aggregated dashboard and department metrics.
- [ ] **Phase 6: Employee Portal Live Wiring & MVP Verification** — Wire all self-service employee portal screens to live APIs, remove demo gates on completed MVP routes, and verify end-to-end multi-role isolation.

## Phase Details

### Phase 1: Multi-Role RBAC, Invitations & Security/CI Hardening
**Goal:** Business owners can invite and provision managers and employees into real PostgreSQL-backed accounts with enforced role/department scoping, reliable CSRF/session handling, and working workspace-wide lint/test/CI scripts.
**Depends on:** Existing brownfield baseline (`auth/`, `workspace/`, `employees/` in `backend/` and `frontend/`)
**Requirements:** `RBAC-01`, `RBAC-02`, `RBAC-03`, `RBAC-04`, `SEC-01`, `SEC-02`, `QUAL-01`
**Success Criteria** (what must be TRUE):
  1. An owner can invite a manager (scoped to a department) or employee (linked to an employee record), and the invitee can accept the token at `/invite/:token` to register/sign in and land in the authorized role view.
  2. Owners can update organization settings (`PATCH /api/v1/organizations/:organizationId`) and manage member roles/department assignments; managers and employees are strictly blocked (`403`) from unauthorized mutations and cross-department/cross-tenant reads.
  3. Hard page reloads and multi-tab auth flows never fail authenticated `POST`/`PATCH` requests due to missing in-memory CSRF tokens, expired sessions are pruned, and client/server input length limits match.
  4. `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` succeed across the workspace, backed by backend unit + integration tests covering multi-role authorization.
**Plans:** TBD (run `/gsd-plan-phase 1`)

### Phase 2: Live Attendance & Employee Check-In/Out
**Goal:** Attendance tracking, daily registers, self-service check-in/out, and attendance corrections run live against PostgreSQL with organization-timezone business-day logic.
**Depends on:** Phase 1
**Requirements:** `TIME-01`, `TIME-02`, `TIME-03`, `TIME-04`, `TIME-05`
**Success Criteria** (what must be TRUE):
  1. Employees can check in and out once per active shift/day without duplicate submissions, and backend computes status and working hours in the organization's timezone.
  2. Owners and scoped managers can view, filter, paginate, and record daily attendance and approve/reject attendance correction requests.
  3. Frontend `AttendancePage` operates against `/api/v1` when `VITE_ENABLE_MOCKS=false` without relying on `useResource` mock fallbacks.
**Plans:** TBD

### Phase 3: Live Shift Scheduling & Templates
**Goal:** Weekly shift planning, reusable templates, employee shift assignments, and atomic schedule publishing run live against PostgreSQL.
**Depends on:** Phase 1, Phase 2
**Requirements:** `SHFT-01`, `SHFT-02`, `SHFT-03`, `SHFT-04`
**Success Criteria** (what must be TRUE):
  1. Owners and scoped managers can create/manage shift templates and assign shifts with server-side overlap/conflict validation.
  2. Publishing draft shifts executes atomically in a single backend transaction so partial publishes cannot occur.
  3. Frontend `Shifts` schedule grid and employee shift list render live PostgreSQL schedules.
**Plans:** TBD

### Phase 4: Live Leave Management & Holiday Calendars
**Goal:** Leave policies, employee leave balances, leave applications, manager/owner approvals, and holiday CRUD run transactionally against PostgreSQL.
**Depends on:** Phase 1, Phase 2
**Requirements:** `LEAV-01`, `LEAV-02`, `LEAV-03`, `LEAV-04`, `LEAV-05`
**Success Criteria** (what must be TRUE):
  1. Organizations can configure leave policies/balances and add/list/delete holidays after onboarding.
  2. Employees can submit and cancel leave requests with transactional balance and date-overlap validation.
  3. Owners and scoped managers can approve or reject requests with reasons, atomically adjusting balances and creating `AuditEvent` records.
**Plans:** TBD

### Phase 5: Live Basic Payroll, Payslips & Dashboard Summary
**Goal:** Owners can run basic attendance-backed payroll using exact integer-paise/decimal math, generate immutable payslips, and view real server-aggregated dashboard and department metrics.
**Depends on:** Phase 2, Phase 4
**Requirements:** `PAY-01`, `PAY-02`, `PAY-03`, `PAY-04`
**Success Criteria** (what must be TRUE):
  1. Payroll runs compute gross, deductions, and net pay in paise/fixed-precision decimals with zero floating-point arithmetic, preserving snapshots on approval and displaying clear non-statutory disclaimers.
  2. Only authorized owners/payroll roles can manage payroll runs; employees can access only their own approved payslips.
  3. `WorkspaceService.summary` and department headcounts return real PostgreSQL aggregations (eliminating hardcoded zeros and the 100-employee truncation bug).
**Plans:** TBD

### Phase 6: Employee Portal Live Wiring & MVP Verification
**Goal:** Every core MVP screen across the workspace app and employee portal works end-to-end in live mode (`VITE_ENABLE_MOCKS=false`), unimplemented routes remain cleanly gated, and multi-role E2E tests pass against PostgreSQL.
**Depends on:** Phase 2, Phase 3, Phase 4, Phase 5
**Requirements:** `PORTAL-01`, `PORTAL-02`, `PORTAL-03`
**Success Criteria** (what must be TRUE):
  1. Authenticated employees land in `/employee/dashboard` and can complete daily check-in/out, shift checks, leave applications, and payslip viewing against PostgreSQL.
  2. Production builds mount all completed MVP workspace modules without MSW fallbacks while keeping unbuilt modules (`/admin/*`, deferred features) safely gated.
  3. Live Playwright E2E and backend integration tests verify owner, manager, and employee journeys, tenant isolation, and responsive/accessible layouts.
**Plans:** TBD

## Progress

| Phase | Plans Complete | Status | Completed |
| --- | --- | --- | --- |
| 1. Multi-Role RBAC, Invitations & Security/CI Hardening | 0/TBD | Not started | - |
| 2. Live Attendance & Employee Check-In/Out | 0/TBD | Not started | - |
| 3. Live Shift Scheduling & Templates | 0/TBD | Not started | - |
| 4. Live Leave Management & Holiday Calendars | 0/TBD | Not started | - |
| 5. Live Basic Payroll, Payslips & Dashboard Summary | 0/TBD | Not started | - |
| 6. Employee Portal Live Wiring & MVP Verification | 0/TBD | Not started | - |

---
*Last updated: 2026-12-15 after brownfield onboarding (`/gsd-onboard`)*

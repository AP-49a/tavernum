# Brownfield Onboarding Summary

**Date:** 2026-12-15  
**Repository:** `c:\codes\tavernum` (`tavernum`)

## What Was Learned

1. **Codebase Map (`.planning/codebase/`):**
   - `landing-page/` (`5173`), `frontend/` (`5174`), `backend/` (`3000`), and `packages/ui/` form a pnpm TypeScript monorepo.
   - Live NestJS + Prisma + PostgreSQL endpoints currently cover health, owner registration/login/session/logout, organization onboarding/summary/departments, and employee directory CRUD.
   - Attendance, shifts, leave, payroll, employee portal, notifications, reports, settings updates, and platform admin currently run only via MSW mocks (`VITE_ENABLE_MOCKS=true`, dev-only).
   - Key technical risks documented in `CONCERNS.md`: missing invitation/account provisioning for `manager` and `employee` roles, in-memory CSRF token race on reload/multi-tab, missing `lint`/`test` scripts in `backend/`, `landing-page/`, and `packages/ui/`, hardcoded `0`s in `WorkspaceService.summary`, and 100-record silent truncation in unpaginated employee lookups.

2. **Ingested Documentation:**
   - [`AGENTS.md`](../../AGENTS.md) — Monorepo boundaries, strict TypeScript, React/Vite/Tailwind + NestJS/Express/OpenAPI/PostgreSQL/Prisma defaults.
   - [`docs/Tavernum_Tech_Stack.md`](../../docs/Tavernum_Tech_Stack.md) — Authoritative tech stack, security/privacy, data integrity (UTC timestamps, org timezone, paise/decimal payroll, non-statutory disclaimer), and deployment guidelines.
   - [`docs/Tavernum_Frontend_Architecture.md`](../../docs/Tavernum_Frontend_Architecture.md) — Role capability matrix, TanStack Query + Zustand + Zod rules, design tokens, and target route/screen specifications.
   - [`README.md`](../../README.md) — Current preview routes, local setup commands, and planned product modules.

3. **Scoping Decisions Confirmed:**
   - **Milestone (`v1.0`):** Live MVP workforce workflows (Attendance, Shifts, Leave, basic Payroll, Employee Portal, RBAC).
   - **Phase 1:** Multi-Role RBAC, Invitations & Security/CI Hardening.
   - **GSD Workflow:** Standard interactive (`research`, `plan_check`, `verifier` enabled).

## Created Artifacts

- [`.planning/config.json`](../config.json)
- [`.planning/PROJECT.md`](../PROJECT.md)
- [`.planning/REQUIREMENTS.md`](../REQUIREMENTS.md)
- [`.planning/ROADMAP.md`](../ROADMAP.md)
- [`.planning/STATE.md`](../STATE.md)
- [`.planning/onboarding/SUMMARY.md`](SUMMARY.md)

## Next Command

Run `/gsd-plan-phase 1` (or `/gsd-discuss-phase 1` first if you want to lock down invitation token UX, RBAC permissions, or CI/lint tool choices before planning).

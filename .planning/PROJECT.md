# Tavernum

## What This Is

Tavernum (*"Where work comes together."*) is a multi-tenant workforce management SaaS built for small and medium-sized Indian businesses (~5–100 employees such as retailers, restaurants, coaching centres, gyms, creative agencies, and service businesses). It replaces paper registers and disconnected spreadsheets with one workspace for employee records, attendance, shifts, leave, basic payroll, and an employee self-service portal.

## Core Value

Business owners, managers, and employees can run daily workforce operations—records, attendance, shifts, leave, and basic salary calculations—against a single, tenant-isolated PostgreSQL source of truth with strict server-enforced authorization.

## Current State (Brownfield Baseline)

Mapped in [`.planning/codebase/`](codebase/ARCHITECTURE.md) on 2026-12-15:

- **Workspace layout (`pnpm-workspace.yaml`):** `landing-page/` (`@tavernum/landing-page`), `frontend/` (`@tavernum/frontend`), `backend/` (`@tavernum/backend`), and `packages/ui/` (`@tavernum/ui`).
- **Live on PostgreSQL + NestJS (`/api/v1`):** Health check, owner registration/login/session/logout (Argon2id + SHA-256 `tavernum_session` cookies + HMAC `X-CSRF-Token`), organization onboarding + holidays, departments (list/create), and employees (list/detail/create/update/archive).
- **MSW mock-only (`VITE_ENABLE_MOCKS=true`, dev-only):** Attendance & corrections, shifts & templates, leave requests/balances/holidays management, illustrative payroll & payslips, live dashboard metrics, reports, notifications, organization settings updates, employee portal, password recovery/email verification/invitations, and platform admin overview.
- **Known gaps to resolve:** Unreachable `manager`/`employee` live accounts (no invitation acceptance/provisioning flow), in-memory CSRF token reload race, workspace-wide `pnpm lint` / `pnpm test` gaps in `backend/`, `landing-page/`, and `packages/ui/`, schema duplication between `frontend/` and `backend/`, and Docker/CI gaps. See [`CONCERNS.md`](codebase/CONCERNS.md).

## Target Milestone: `v1.0` Live MVP Workforce Workflows

Move Tavernum from a single-owner people-directory preview + MSW demo into a complete live multi-role MVP backed by NestJS, Prisma, and PostgreSQL:
1. Multi-role RBAC (`owner`, `manager`, `employee`), member invitations/account provisioning, and security/CI/lint/test hardening.
2. Live Attendance tracking, corrections, and check-in/out.
3. Live Shift scheduling, templates, and assignments.
4. Live Leave policies, balances, requests, and approvals.
5. Live Basic Payroll runs, INR paise/decimal calculations, payslips, and live Dashboard summary metrics.
6. End-to-end Employee Portal wiring, live multi-role Playwright/integration verification, and removal of stale mock fallbacks on live MVP routes.

## Constraints & Architecture Rules

- **Source of truth:** [`AGENTS.md`](../AGENTS.md) and [`docs/Tavernum_Tech_Stack.md`](../docs/Tavernum_Tech_Stack.md) govern technology choices, application boundaries, and tooling.
- **App separation:** Keep `landing-page/`, `frontend/`, and `backend/` independently runnable and deployable; never put private employee data or secrets in `landing-page/` or browser bundles.
- **Tech stack:** Strict TypeScript + pnpm workspaces; React 19, Vite 8, React Router 7, Tailwind CSS 4, TanStack Query, Zustand (non-sensitive UI state only), React Hook Form + Zod; NestJS 11 (Express adapter), Zod validation + OpenAPI (`/docs`), PostgreSQL 17, Prisma 7 (`@prisma/adapter-pg`), Argon2id + server-side sessions + HMAC CSRF.
- **Data integrity:** Store timestamps in UTC and calculate business days in the organization's timezone (`Asia/Kolkata` etc.); represent money as integer paise or fixed-precision decimals (never floating point); enforce tenant membership and RBAC on the server for every read/write.
- **Honesty & scope:** Basic payroll is non-statutory (no PF/ESI/TDS claims); preserve existing visual design and working functionality during incremental migrations.

## Key Decisions

| Decision | Rationale | Outcome |
| --- | --- | --- |
| Target `v1.0` Live MVP Workforce Workflows | Core product value requires real Attendance, Shifts, Leave, Payroll, and Employee Portal backed by PostgreSQL | Active |
| Start Phase 1 with RBAC, Invitations & Security/CI Hardening | Unlocks real `manager` and `employee` logins + fixes CSRF/lint/test gaps before building operational modules | Active |
| Interactive GSD workflow (`research`, `plan_check`, `verifier`) | Keep architectural alignment with `docs/Tavernum_Tech_Stack.md` and verify each phase thoroughly | Active |

---
*Last updated: 2026-12-15 after brownfield onboarding (`/gsd-onboard`)*

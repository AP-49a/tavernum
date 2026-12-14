# Tavernum

*Where work comes together.*

Tavernum is a proposed workforce management platform for small and medium-sized businesses. It brings employee records, attendance, shifts, leave, payroll, tasks, and workforce reporting into one workspace. The initial audience is Indian businesses with roughly 5–100 employees, including retailers, restaurants, coaching centres, gyms, creative agencies, and service businesses.

The goal is to make everyday people operations easier for teams that currently rely on paper registers, spreadsheets, and separate tools.

## Current preview

This repository contains a public marketing site, a workforce frontend, and a NestJS API. The connected app covers owner registration, sign-in, workspace onboarding, departments, and employee records backed by PostgreSQL.

The development demo also covers attendance, scheduling, leave, illustrative payroll, the employee portal, and platform administration. These workflows use sample records.

## Default technical architecture

The [technical architecture document](docs/Tavernum_Tech_Stack.md) defines the stack for ongoing development. The target is a strict TypeScript pnpm workspace with separate `landing-page/`, `frontend/`, and `backend/` applications. The web apps use React, Vite, React Router, and Tailwind CSS. The backend uses NestJS with the Express adapter, a versioned REST API with OpenAPI documentation, PostgreSQL, and Prisma.

`landing-page/` hosts the public site and product tour. `frontend/` hosts the account flows and workforce app. Both apps use shared brand styles, product previews, and illustrative plans from `packages/ui/`. The [frontend README](frontend/README.md) documents the demo roles, route coverage, and API integration.

## Preview routes

| App | Route | What to explore |
| --- | --- | --- |
| Landing page | `/` | Marketing site, industry examples, pricing, and FAQs |
| Landing page | `/#platform` | Interactive business dashboard preview |
| Landing page | `/contact`, `/privacy`, `/terms` | Public information pages for the preview |
| Frontend | `/login` | Sign in |
| Frontend | `/register` | Create a business account |
| Frontend | `/forgot-password` | Demo password reset request |
| Frontend | `/onboarding/:organizationId` | Workspace setup |
| Frontend | `/workspace/:organizationId/dashboard` | Owner and manager workspace |
| Frontend | `/employee/dashboard` | Employee portal demo |
| Frontend | `/admin/dashboard` | Platform administration demo |

Existing account URLs on the landing page redirect to the corresponding frontend routes. Pricing links carry the selected plan into registration.

## Run locally

Use Node.js 22.13 or newer, pnpm 11.25.0, and Docker with Compose. With Docker running, start the connected app from PowerShell.

```powershell
pnpm install --frozen-lockfile
docker compose up -d --wait db
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
pnpm --filter @tavernum/backend db:deploy
$env:VITE_ENABLE_MOCKS = 'false'
pnpm dev
```

`pnpm dev` starts the [landing page](http://localhost:5173/), [workforce app](http://localhost:5174/register), and [API](http://127.0.0.1:3000/api/v1/health). See the [backend README](backend/README.md) for independent startup, container options, and live tests.

To run the sample-data demo, set `$env:VITE_ENABLE_MOCKS = 'true'` and run `pnpm dev:web`. The two web apps run without PostgreSQL in this mode.

Type-check and build all applications. Stop the web dev servers before running the production web preview, which uses the same ports.

```sh
pnpm typecheck
pnpm build
pnpm preview
```

The apps build into their own `dist/` directories. To build one app, run `pnpm --filter @tavernum/landing-page build`, `pnpm --filter @tavernum/frontend build`, or `pnpm --filter @tavernum/backend build`.

### Deploy the two apps

Set these public origin variables at build time when using hosts other than the local defaults.

| App | Variable | Local default |
| --- | --- | --- |
| `landing-page` | `VITE_APP_URL` | `http://localhost:5174` |
| `frontend` | `VITE_MARKETING_URL` | `http://localhost:5173` |
| `frontend` | `VITE_API_URL` | `/api/v1` |

The app directories each include an `.env.example`. Publish each app’s `dist/` directory to its own origin and configure its host to serve `index.html` for client-side routes such as `/contact` and `/register`.

## Codebase

The frontend uses React, TypeScript, Vite, Tailwind CSS, React Router, Framer Motion, Lucide React, and Recharts.

| Location | Contents |
| --- | --- |
| [`pnpm-workspace.yaml`](pnpm-workspace.yaml) | Workspace package locations |
| [`landing-page/src/App.tsx`](landing-page/src/App.tsx) | Routes, navigation, footer, and public information pages |
| [`landing-page/src/pages/`](landing-page/src/pages/) | Public marketing page and interactive product tour |
| [`frontend/src/features/auth/`](frontend/src/features/auth/) | Sign-in, registration, and demo email recovery |
| [`backend/src/`](backend/src/) | NestJS modules for sessions, workspaces, and employee management |
| [`packages/ui/src/`](packages/ui/src/) | Shared brand styles, components, and illustrative workforce and plan data |

## Planned product

| Module | Intended capabilities |
| --- | --- |
| Tavernum People | Employee profiles, onboarding and offboarding, roles, departments, and employment records |
| Tavernum Time | Check-ins, check-outs, working hours, absences, overtime, and corrections |
| Tavernum Shifts | Shift calendars, employee availability, allocation, and recurring templates |
| Tavernum Leave | Time-off requests, manager approvals, balances, and holiday calendars |
| Tavernum Pay | Attendance-based salary calculations, adjustments, payroll reviews, and payslips |
| Tavernum Tasks | Task assignment, priorities, deadlines, and completion tracking |
| Tavernum Insights | Reports on attendance, leave, labour costs, and team activity |
| Tavernum Hire | Recruitment workflows and digital onboarding checklists in a later phase |

The proposed product has four roles. Business owners configure their workspace and oversee operations. Managers coordinate assigned teams. Employees use a portal for their own attendance, shifts, leave, tasks, and payslips. Platform administrators oversee business accounts and support.

## Roadmap

1. **Core product.** Add the API to the pnpm workspace and connect the frontend to authenticated workspaces with organization-level data isolation and role-based permissions.
2. **MVP workflows.** Connect the business dashboard and employee portal to employee records, attendance, scheduling, leave, basic salary calculations, notifications, and reports.
3. **Pilot.** Test the workflows with local businesses and validate demand, usability, pricing, and employee limits before launching subscriptions.
4. **Expansion.** Evaluate advanced payroll, recruitment, multi-location operations, integrations, and native mobile apps after the core workflows are established.

Subscription plans and employee limits are preliminary. Security implementation and statutory payroll requirements still need validation before a commercial launch.

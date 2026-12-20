# Tavernum

*Where work comes together.*

Tavernum is a proposed workforce management platform for small and medium-sized businesses. It brings employee records, attendance, shifts, leave, payroll, tasks, and workforce reporting into one workspace. The initial audience is Indian businesses with roughly 5–100 employees, including retailers, restaurants, coaching centres, gyms, creative agencies, and service businesses.

The goal is to make everyday people operations easier for teams that currently rely on paper registers, spreadsheets, and separate tools.

## Current preview

This repository contains a public marketing site, a workforce frontend, and a NestJS API. The connected app covers registration, sign-in, onboarding, departments, employee records, invitations, attendance, and shift scheduling backed by Supabase PostgreSQL.

The development demo uses sample records for leave, illustrative payroll, platform administration, and attendance editing and corrections.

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
| Frontend | `/employee/dashboard` | Signed-in employee’s attendance, upcoming shifts and employment details |
| Frontend | `/admin/dashboard` | Platform administration demo |

Existing account URLs on the landing page redirect to the corresponding frontend routes. Pricing links carry the selected plan into registration.

## Run locally

Use Node.js 22.13 or newer, pnpm 11.25.0, and a [Supabase project](backend/README.md#supabase-database). Copy `backend/.env.example` to `backend/.env` if needed, then set `DATABASE_URL` to the Supabase **Session pooler** URI. From the repository root in PowerShell, run:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @tavernum/backend db:deploy
$env:VITE_ENABLE_MOCKS = 'false'
pnpm dev
```

`pnpm dev` starts the [landing page](http://localhost:5173/), [workforce app](http://localhost:5174/register), and [API](http://127.0.0.1:3000/api/v1/health). See the [backend README](backend/README.md) for independent startup, container options, and live tests.

If you already had a local database, switching the URL connects Tavernum to the new project. Back up and transfer the existing records separately if you want them in Supabase.

New employees get an ID such as `EMP-001` when saved. To give an employee access, open their profile and choose **Send invitation**. The onboarding wizard can also invite the first employee. Local development supports copying the invitation link. Set up [Resend delivery](backend/README.md#employee-invitations) to email it from Tavernum.

Employees use **Check in** and **Check out** from their home page or **Attendance**. Owners see the records in **Attendance → Daily log** and **Monthly calendar**. The daily log also supports CSV export. Apply the database migration and run with `VITE_ENABLE_MOCKS=false` to use real records.

Owners use **Shifts → Create shift** to assign a draft. They can reuse hours from **Templates**, review the week, and choose **Publish schedule**. Employees see their own published assignments on their home page or under **Shifts**. Publishing applies to the displayed week, and editing an assignment puts it back into draft until it is published again.

To run the sample-data demo, set `$env:VITE_ENABLE_MOCKS = 'true'` and run `pnpm dev:web`. The two web apps run without PostgreSQL in this mode.

Type-check and build all applications. Stop the web dev servers before running the production web preview, which uses the same ports.

```sh
pnpm typecheck
pnpm build
pnpm preview
```

The apps build into their own `dist/` directories. To build one app, run `pnpm --filter @tavernum/landing-page build`, `pnpm --filter @tavernum/frontend build`, or `pnpm --filter @tavernum/backend build`.

### Deploy Tavernum

Create two Vercel projects from this repository. Set their root directories to `landing-page` and `frontend`, respectively. Use the Vite preset and allow access to source files outside the root directory so both projects can build with `packages/ui`. Set the production variables below using the stable HTTPS URLs from each Vercel project.

Deploy [render.yaml](render.yaml) as a Render Blueprint. It builds only the NestJS API and applies Prisma migrations at startup. Enter the Supabase Session pooler URI as `DATABASE_URL` and the frontend's Vercel origin as `FRONTEND_ORIGINS` without a trailing slash. Invitations use that origin by default. Render's free service sleeps after inactivity.

| Vercel project | Variable | Production value |
| --- | --- | --- |
| `landing-page` | `VITE_APP_URL` | Frontend's Vercel origin |
| `landing-page` | `VITE_SITE_ORIGIN` | Landing page's Vercel origin for link previews |
| `frontend` | `VITE_MARKETING_URL` | Landing page's Vercel origin |
| `frontend` | `VITE_API_URL` | `/api/v1` |
| `frontend` | `VITE_ENABLE_MOCKS` | `false` |

In [frontend/vercel.json](frontend/vercel.json), replace `replace-with-your-render-host.invalid` with the hostname Render assigns to your API service, then redeploy the frontend. The rewrite forwards `/api/v1` requests through the frontend origin so the browser can use Tavernum's session cookie. Both Vercel projects serve `index.html` for client-side routes.

Check `/api/v1/health` on the frontend's Vercel domain for `{"status":"ok"}`. Then follow the landing page's sign-in link, sign in, and refresh the workspace to verify the session.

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

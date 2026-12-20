# Tavernum frontend

Tavernum’s business workspace, employee portal, platform administration, and account flows run as an independent Vite app at [http://localhost:5174](http://localhost:5174/). The public site has its own workspace package. See the [frontend architecture](../docs/Tavernum_Frontend_Architecture.md) for scope and priorities.

## Run locally

Use Node.js 22.13+ and the pnpm version pinned at the repository root.

1. Run `pnpm install --frozen-lockfile` from the root.
2. Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_ENABLE_MOCKS=true` for the local demo.
3. Run `pnpm --filter @tavernum/frontend dev`, or run `pnpm dev:web` from the root to start both web apps.

For persisted registration, sign-in, onboarding, departments, and employees, start the API using the [backend setup guide](../backend/README.md) and set `VITE_ENABLE_MOCKS=false` before starting Vite. The Vite proxy forwards the default `/api/v1` path to the local API.

| Variable               | Default                 | Purpose                         |
| ---------------------- | ----------------------- | ------------------------------- |
| `VITE_MARKETING_URL`   | `http://localhost:5173` | Public site links               |
| `VITE_API_URL`         | `/api/v1`               | Versioned API base              |
| `BACKEND_PROXY_TARGET` | `http://127.0.0.1:3000` | Local Vite proxy destination    |
| `VITE_ENABLE_MOCKS`    | `false`                 | Enables MSW only in development |

With mocks enabled, use the demo role buttons on `/login` or sign in with the following accounts. The shared demo password is `Demo12345!`.

| Demo account             | Access                                                           |
| ------------------------ | ---------------------------------------------------------------- |
| `owner@tavernum.test`    | Juniper Studio and Saffron Works, including illustrative payroll |
| `manager@tavernum.test`  | Juniper Studio’s Operations team                                 |
| `employee@tavernum.test` | Personal Juniper Studio records                                  |
| `admin@tavernum.test`    | Platform account and organization metadata                       |

The demo uses fictional, in-memory records. Reloading or opening a new tab starts a fresh session and resets edits. Registration opens a new sample organization. Use sample input for signup and forms.

## Routes and implementation checklist

| Area                | Implemented preview                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account             | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite`, `/select-workspace`, `/onboarding/:organizationId` |
| Workspace           | `/workspace/:organizationId/dashboard`, employee search and profiles, add/edit/archive, invitation status, department creation and assigned team views  |
| Operations          | Attendance log and calendar, correction review, weekly shifts and draft publishing, templates and overlap feedback, leave review, balances and holidays |
| Finance and reports | Role-gated sample payroll runs, attendance and exception review, illustrative payslips, and basic attendance, working-hours and workforce reports       |
| Employee portal     | `/employee/dashboard`, check-in/out, personal attendance and corrections, published shifts, leave application, statements, notifications and profile    |
| Administration      | `/admin/dashboard`, organization/account directories, and simulated system status                                                                       |
| Settings            | Profile display name, organization details, working hours, attendance and leave policies, plus read and unread notification states                      |

Deferred capabilities include multi-location management, tasks, announcements and documents, shift exchanges, advanced reporting, subscription billing, recruitment, and PWA. Payroll structures, salary configuration, statutory workflows, platform account mutations, and security settings depend on the backend. The demo invitation and verification links use `demo-token` to demonstrate link handling.

## API integration

The [client and query modules](src/services/) use credentialed requests and accept a CSRF token from an `X-CSRF-Token` response header for subsequent mutations. The connected mode exposes workspace and employee screens supported by the [NestJS API](../backend/README.md). Other workforce modules use the sample-data demo. The handlers in [src/mocks](src/mocks/) run only in mock-enabled development.

In connected mode, owners can send real invitations and employees can sign in and see their own employment details. See [delivery settings](../backend/README.md#employee-invitations) to send email or share an invitation link.

Connected attendance reuses the employee workday card, personal history, and owner’s daily log and monthly calendar. The daily log refreshes while open and supports CSV export. Manual attendance editing and correction requests are available in the sample-data demo.

Connected shift scheduling uses the weekly grid, assignment form, templates, and availability view. Owners save drafts and publish the selected week. Employees see their own published assignments on Home and **Shifts**.

The signed-in demo uses resource-specific query keys containing the organization ID. Global UI state is limited to the sidebar preference. Employee, payroll and authentication data stay out of localStorage. The interface displays times in the organization timezone and exchanges money as integer paise. Production hosts should serve `index.html` for frontend routes and route `/api/v1` to the API or set `VITE_API_URL` at build time.

## Verify

Run these from the repository root.

```sh
pnpm --filter @tavernum/frontend lint
pnpm --filter @tavernum/frontend typecheck
pnpm --filter @tavernum/frontend test
pnpm --filter @tavernum/frontend exec playwright install chromium
pnpm --filter @tavernum/frontend test:e2e
pnpm --filter @tavernum/frontend build
```

The demo Playwright suite starts an isolated frontend on port 5184. The `test:live` suite uses port 5185, an isolated API, and a separate hosted Supabase project. See the [backend test setup](../backend/README.md#verify-against-an-isolated-database). Set `TAVERNUM_BROWSER_CHANNEL=msedge` to use a locally installed Edge browser. The production build writes to `frontend/dist/`.

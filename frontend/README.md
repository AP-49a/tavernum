# Tavernum frontend

Tavernum’s business workspace, employee portal, platform administration, and account flows run as an independent Vite app at [http://localhost:5174](http://localhost:5174/). The public site has its own workspace package. See the [frontend architecture](../docs/Tavernum_Frontend_Architecture.md) for scope and priorities.

## Run locally

Use Node.js 22.13+ and the pnpm version pinned at the repository root.

1. Run `pnpm install --frozen-lockfile` from the root.
2. Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_ENABLE_MOCKS=true` for the local demo.
3. Run `pnpm --filter @tavernum/frontend dev`. The root `pnpm dev` starts both web apps.

| Variable             | Default                 | Purpose                         |
| -------------------- | ----------------------- | ------------------------------- |
| `VITE_MARKETING_URL` | `http://localhost:5173` | Public site links               |
| `VITE_API_URL`       | `/api/v1`               | Versioned API base              |
| `VITE_ENABLE_MOCKS`  | `false`                 | Enables MSW only in development |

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
| Account             | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite/:token`, `/select-workspace`, `/onboarding/:organizationId`     |
| Workspace           | `/workspace/:organizationId/dashboard`, employee search and profiles, add/edit/archive, invitation status, department creation and assigned team views  |
| Operations          | Attendance log and calendar, correction review, weekly shifts and draft publishing, templates and overlap feedback, leave review, balances and holidays |
| Finance and reports | Role-gated sample payroll runs, attendance and exception review, illustrative payslips, and basic attendance, working-hours and workforce reports       |
| Employee portal     | `/employee/dashboard`, check-in/out, personal attendance and corrections, published shifts, leave application, statements, notifications and profile    |
| Administration      | `/admin/dashboard`, organization/account directories, and simulated system status                                                                       |
| Settings            | Profile display name, organization details, working hours, attendance and leave policies, plus read and unread notification states                      |

Deferred capabilities include multi-location management, tasks, announcements and documents, shift exchanges, advanced reporting, subscription billing, recruitment, and PWA. Payroll structures, salary configuration, statutory workflows, platform account mutations, security settings, and email delivery depend on the backend. The demo invitation and verification links use `demo-token` to demonstrate link handling.

## API integration

The proposed API paths live in [the client and query modules](src/services/). The API client uses credentialed requests and accepts a CSRF token from an `X-CSRF-Token` response header for subsequent mutations. Error states distinguish session expiry, denied access and unavailable records. The mock handlers sit in [src/mocks](src/mocks/) and are never started by a production build. Align the proposed routes, contracts, cookie lifetime, CSRF handling, permissions, date/time semantics, and exports with NestJS before integration. Backend enforcement is required even where the UI hides a route or action.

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

The Playwright suite starts an isolated demo server on port 5184. Set `TAVERNUM_BROWSER_CHANNEL=msedge` to use a locally installed Edge browser. The production build writes to `frontend/dist/`.

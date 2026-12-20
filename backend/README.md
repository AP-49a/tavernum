# Tavernum API

NestJS with Express serves the connected workspace workflows under `/api/v1`. Supabase hosts the PostgreSQL database used by Prisma. The NestJS API handles sign-in, sessions, and scoped access to employee records. Prisma migrations live in [prisma/migrations](prisma/migrations/).

## Supabase database

1. Create a dedicated Supabase project. Choose the Free plan for the preview.
2. In the project's Data API integration settings, turn off **Enable Data API**. Tavernum uses NestJS to read and write its tables. The database migrations also enable row-level security on Tavernum tables. [Supabase Data API security](https://supabase.com/docs/guides/api/securing-your-api)
3. In **Connect → Session pooler**, copy the database URI on port **5432** and substitute the URL-encoded database password. Tavernum enables TLS by default. Both the API and Prisma require a hosted Supabase URI. The direct Supabase URI also works on IPv6-capable networks. [Supabase Prisma setup](https://supabase.com/docs/guides/database/prisma)
4. Put the URI in `backend/.env` as `DATABASE_URL` for local development, or set the secret in Render for the online preview. Keep it server-side.

## Local development

Set `DATABASE_URL` as described above, then run these commands from the repository root in PowerShell.

```powershell
pnpm install --frozen-lockfile
pnpm --filter @tavernum/backend db:deploy
$env:VITE_ENABLE_MOCKS = 'false'
pnpm dev
```

The [frontend](http://localhost:5174/register) connects through Vite’s same-origin proxy to the API on port 3000. Use `pnpm --filter @tavernum/backend dev` to start the API by itself. The [health endpoint](http://127.0.0.1:3000/api/v1/health) checks the database. The [OpenAPI schema](http://127.0.0.1:3000/docs-json) is available in development and test.

The optional Compose `api` profile builds and runs the API in Docker against Supabase. Put `DATABASE_URL` in the repository-root `.env` or set it in the shell. Stop the host API before using the container so port 3000 is available.

```powershell
docker compose --profile api build api
docker compose --profile api run --rm api pnpm --filter @tavernum/backend db:deploy
docker compose --profile api up -d api
```

## Endpoints

| Area        | Endpoints under `/api/v1`                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Sessions    | `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout`                                                  |
| Invitations | `POST /auth/invite/preview`, `POST /auth/invite`, `POST /organizations/:organizationId/employees/:employeeId/invite` |
| Workspace   | `GET /organizations/:organizationId`, `POST /organizations/:organizationId/onboarding`, `GET /organizations/:organizationId/summary` |
| Departments | `GET` and `POST /organizations/:organizationId/departments`                                                                          |
| Employees   | `GET` and `POST /organizations/:organizationId/employees`, `GET` and `PATCH /organizations/:organizationId/employees/:employeeId`    |

Registration creates the owner, workspace and session. Onboarding saves the organization settings and first department and can invite the first employee. Creation assigns a workspace-specific ID when the request omits `code`. Existing records and explicit codes keep their values. Employee listing supports search, status and department filters, sorting, and pagination. Archive and restore use status changes.

The API uses an HttpOnly, SameSite session cookie. Sign-in and registration establish a fresh session, and logout revokes it. Authenticated writes require the `X-CSRF-Token` response header from registration, login, or session lookup to be sent as a request header. The API enforces membership and scopes manager reads to their department. The database foreign keys keep employee assignments within the organization.

Deploy the app and API under the same HTTPS origin where possible. Set `FRONTEND_ORIGINS` to the app origin, use `COOKIE_SECURE=true`, and configure `TRUST_PROXY_HOPS` only for the known reverse proxy topology. The included request limits use in-memory storage for a single API process.

Employees can sign in, view their own employment details and published shifts, and record attendance. Run `pnpm dev:web` with `VITE_ENABLE_MOCKS=true` to explore sample attendance editing and corrections, leave, and payroll.

## Attendance

Under `/api/v1/organizations/:organizationId/attendance`, `GET /today` returns the employee’s open check-in or current workday, and `POST /check` records a punch for the signed-in employee. Send `{ "action": "in" }` to check in or `{ "action": "out", "attendanceId": "…" }` to close that check-in. Existing sessions and CSRF protection apply to punches.

`GET /attendance` lists records within the caller’s scope. Owners can query a `date` or `month` and filter by `department`. Managers see their assigned department and employees see their own history. PostgreSQL stores one check-in and check-out per employee per workday. The API stamps both in UTC, assigns the date using the workspace timezone, and leaves an overnight checkout on the original check-in day.

## Shift scheduling

Under `/api/v1/organizations/:organizationId`, `GET /shifts` returns the owner’s weekly schedule or an employee’s own upcoming published shifts. Managers can read schedules for their assigned department. Owners create drafts with `POST /shifts`, edit them with `PATCH /shifts/:shiftId`, and publish the selected week with `POST /shifts/publish`. The edit revision and publication version prevent stale changes from overwriting a shift or publishing unreviewed drafts. `GET /templates` and `POST /templates` support reusable shift hours.

Assignments use a local work date and same-day start and end times in the workspace timezone. Overlaps for the same employee are rejected. Saving an edit returns the assignment to draft.

## Employee invitations

Apply the migration and restart the API. Owners can invite employees from onboarding or the employee profile. Links expire after seven days, work once, and are replaced when the owner sends a new invitation. Archiving an employee revokes their pending link and access to that workspace. A recipient with an existing Tavernum account uses their current password to join.

By default Tavernum offers a private share link. To send invitation email, set `RESEND_API_KEY` and `INVITE_FROM_EMAIL` in `backend/.env`, or in the root `.env` for the Compose API profile. Use a sender on a domain verified in Resend. Set `INVITE_FRONTEND_ORIGIN` to the publicly reachable frontend origin for external recipients, and include it in `FRONTEND_ORIGINS`. It defaults to the first frontend origin. Tavernum offers a copyable link if the email provider rejects the send request. [Resend send-email documentation](https://resend.com/docs/api-reference/emails/send-email)

## Verify against an isolated database

Use a separate hosted Supabase project for integration tests. The tests create accounts and workforce records. Set the test database connection in the shell before running these commands.

```powershell
$env:DATABASE_URL = '<test database connection string>'
$env:PORT = '3100'
$env:NODE_ENV = 'test'
$env:FRONTEND_ORIGINS = 'http://localhost:5185'
pnpm --filter @tavernum/backend db:deploy
pnpm --filter @tavernum/backend build
pnpm --filter @tavernum/backend start
```

In another terminal, run the API and browser tests. They create uniquely named records and leave the test database intact.

```powershell
$env:TAVERNUM_TEST_API_URL = 'http://127.0.0.1:3100/api/v1'
$env:TAVERNUM_TEST_API_ORIGIN = 'http://127.0.0.1:3100'
pnpm --filter @tavernum/backend test:integration
pnpm --filter @tavernum/frontend exec playwright install chromium
pnpm --filter @tavernum/frontend test:live
```

Set `TAVERNUM_BROWSER_CHANNEL=msedge` to use an installed Microsoft Edge browser. The live browser test checks that the cookie survives a reload and that employee edits survive signing out and back in.

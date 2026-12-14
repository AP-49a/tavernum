# Tavernum API

NestJS with Express serves the first connected workspace workflows under `/api/v1`. PostgreSQL stores organizations, memberships, departments, employees, sessions, holidays, and audit events. Prisma migrations live in [prisma/migrations](prisma/migrations/).

## Local development

Start Docker Desktop, then run these commands from the repository root in PowerShell.

```powershell
pnpm install --frozen-lockfile
docker compose up -d --wait db
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
pnpm --filter @tavernum/backend db:deploy
$env:VITE_ENABLE_MOCKS = 'false'
pnpm dev
```

The [frontend](http://localhost:5174/register) connects through Vite’s same-origin proxy to the API on port 3000. Use `pnpm --filter @tavernum/backend dev` to start the API by itself. The [health endpoint](http://127.0.0.1:3000/api/v1/health) checks the database. The [OpenAPI schema](http://127.0.0.1:3000/docs-json) is available in development and test.

The database credentials in the examples are for local development. If the root database settings change, update `backend/.env` accordingly. The optional Compose `api` profile builds and runs the API in Docker. Stop the host API before using the container so port 3000 is available.

```powershell
docker compose --profile api build api
docker compose --profile api run --rm api pnpm --filter @tavernum/backend db:deploy
docker compose --profile api up -d api
```

Set `TAVERNUM_CONTAINER_DATABASE_URL` if the container uses database settings other than the Compose defaults.

## Endpoints

| Area        | Endpoints under `/api/v1`                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Sessions    | `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout`                                                  |
| Workspace   | `GET /organizations/:organizationId`, `POST /organizations/:organizationId/onboarding`, `GET /organizations/:organizationId/summary` |
| Departments | `GET` and `POST /organizations/:organizationId/departments`                                                                          |
| Employees   | `GET` and `POST /organizations/:organizationId/employees`, `GET` and `PATCH /organizations/:organizationId/employees/:employeeId`    |

Registration creates the owner, workspace and session. Onboarding saves the organization settings and first department. An optional pending employee record stores the email without sending an invitation. Employee listing supports search, status and department filters, sorting, and pagination. Archive and restore use status changes.

The API uses an HttpOnly, SameSite session cookie. Sign-in and registration establish a fresh session, and logout revokes it. Authenticated writes require the `X-CSRF-Token` response header from registration, login, or session lookup to be sent as a request header. The API enforces membership and scopes manager reads to their department. The database foreign keys keep employee assignments within the organization.

Deploy the app and API under the same HTTPS origin where possible. Set `FRONTEND_ORIGINS` to the app origin, use `COOKIE_SECURE=true`, and configure `TRUST_PROXY_HOPS` only for the known reverse proxy topology. The included request limits use in-memory storage for a single API process.

Email delivery, employee sign-in, attendance, shifts, leave, and payroll belong to later integration phases. Run `pnpm dev:web` with `VITE_ENABLE_MOCKS=true` to explore those existing demo screens.

## Verify against an isolated database

In one terminal, start a separate PostgreSQL instance through Compose and point the test API at it.

```powershell
$env:POSTGRES_PORT = '55432'
$env:POSTGRES_DB = 'tavernum_test'
docker compose -p tavernum-test up -d --wait db
$env:DATABASE_URL = 'postgresql://tavernum:tavernum_local@127.0.0.1:55432/tavernum_test'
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

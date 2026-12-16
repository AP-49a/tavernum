# Technology Stack

**Analysis date:** 2026-12-15
**Repository:** `tavernum` (monorepo root)

Tavernum is a strict-TypeScript `pnpm` workspace monorepo containing three independently runnable and deployable applications (`landing-page/`, `frontend/`, `backend/`) and one shared UI package (`packages/ui/`). The normative architecture specification lives in [docs/Tavernum_Tech_Stack.md](docs/Tavernum_Tech_Stack.md) and [docs/Tavernum_Frontend_Architecture.md](docs/Tavernum_Frontend_Architecture.md).

---

## 1. Runtimes, Languages & Package Management

| Component | Version / Specification | Source |
| --- | --- | --- |
| Node.js runtime | `>=22.13.0` (`node:22-bookworm-slim` in Docker) | [package.json](package.json), [backend/Dockerfile](backend/Dockerfile) |
| Package manager | `pnpm@11.25.0` (pinned via `packageManager`) | [package.json](package.json), [pnpm-lock.yaml](pnpm-lock.yaml) |
| Workspace config | `landing-page`, `frontend`, `backend`, `packages/*` | [pnpm-workspace.yaml](pnpm-workspace.yaml) |
| TypeScript (backend & frontend) | `^6.0.3` (`strict: true`) | [backend/package.json](backend/package.json), [frontend/package.json](frontend/package.json) |
| TypeScript (landing page) | `^7.0.2` (`strict: true`) | [landing-page/package.json](landing-page/package.json) |

### pnpm Workspace Policies ([pnpm-workspace.yaml](pnpm-workspace.yaml))
- `minimumReleaseAgeExclude`: `vite@8.4.3`
- `allowBuilds`: `@prisma/engines: true`, `@scarf/scarf: false`, `msw: false`, `prisma: false` (the MSW service worker script is committed at [frontend/src/mocks/mockServiceWorker.js](frontend/src/mocks/mockServiceWorker.js)).

### Root Scripts ([package.json](package.json))
- `pnpm dev`: `pnpm --recursive --parallel run dev` (starts `landing-page`, `frontend`, and `backend`)
- `pnpm dev:web`: `pnpm --filter @tavernum/landing-page --filter @tavernum/frontend --parallel run dev`
- `pnpm build`: `pnpm --recursive run build`
- `pnpm preview`: `pnpm --recursive --parallel run preview`
- `pnpm typecheck`: `pnpm --recursive run typecheck`
- `pnpm lint`: `pnpm --recursive run lint` (executes in packages that define `lint`, currently `@tavernum/frontend`)
- `pnpm test`: `pnpm --recursive run test` (executes in packages that define `test`, currently `@tavernum/frontend`)

---

## 2. TypeScript & Compiler Configurations

| Package | Config File | Target / Module | Resolution / JSX / Emit | Types |
| --- | --- | --- | --- | --- |
| `@tavernum/backend` | [backend/tsconfig.json](backend/tsconfig.json) | `ES2022` / `Node16` | `Node16`, `experimentalDecorators: true`, `emitDecoratorMetadata: true`, `outDir: "dist"`, `rootDir: "src"`, `sourceMap: true` | `["node"]` |
| `@tavernum/frontend` | [frontend/tsconfig.json](frontend/tsconfig.json) | `ES2022` / `ESNext` | `Bundler`, `allowImportingTsExtensions: true`, `jsx: "react-jsx"`, `noEmit: true` | `["vite/client", "node"]` |
| `@tavernum/landing-page` | [landing-page/tsconfig.json](landing-page/tsconfig.json) | `ES2022` / `ESNext` | `Bundler`, `allowImportingTsExtensions: true`, `jsx: "react-jsx"`, `noEmit: true` | `["vite/client"]` |

All three applications enforce `"strict": true` and `"skipLibCheck": true`.

---

## 3. Backend Stack (`backend/` — `@tavernum/backend`)

Implemented as a NestJS modular monolith on the Express adapter, compiled to CommonJS in `backend/dist/`.

### Runtime Dependencies ([backend/package.json](backend/package.json))
| Package | Version | Purpose |
| --- | --- | --- |
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` | `^11.2.12` | HTTP server (Express adapter), DI, guards, filters |
| `@nestjs/swagger` | `^11.4.8` | OpenAPI spec generation (`DocumentBuilder`, `SwaggerModule`, `ApiBody`, `ApiTags`) |
| `@nestjs/throttler` | `^6.8.0` | In-memory rate limiting (`APP_GUARD` `ThrottlerGuard`, route-level `@Throttle`) |
| `@node-rs/argon2` | `^2.2.2` | Argon2id password hashing and verification |
| `@prisma/client` | `^7.10.1` | Generated database client (`backend/src/generated/prisma`) |
| `@prisma/adapter-pg` | `^7.10.1` | Prisma 7 PostgreSQL driver adapter |
| `pg` | `^8.23.1` | Underlying PostgreSQL driver for `@prisma/adapter-pg` |
| `cookie-parser` | `^1.4.7` | Signed/raw HTTP cookie parsing (`tavernum_session`) |
| `helmet` | `^9.0.0` | Security HTTP headers middleware |
| `dotenv` | `^18.0.10` | Environment loading for Prisma CLI (`backend/prisma.config.ts`) |
| `zod` | `^4.6.7` | Startup env validation ([backend/src/config.ts](backend/src/config.ts)), request validation & JSON Schema generation for Swagger ([backend/src/validation.ts](backend/src/validation.ts)) |
| `reflect-metadata` | `^0.2.2` | NestJS decorator metadata reflection |
| `rxjs` | `^7.8.2` | NestJS core reactive dependency |

### Backend DevDependencies & Tooling ([backend/package.json](backend/package.json))
- `prisma` (`^7.10.1`), `typescript` (`^6.0.3`), `concurrently` (`^10.1.0`), `@types/cookie-parser` (`^1.4.10`), `@types/express` (`^5.0.6`), `@types/node` (`^26.6.12`).
- **Dev server:** `pnpm build && concurrently --kill-others-on-fail "tsc --watch --preserveWatchOutput" "node --env-file-if-exists=.env --watch --watch-preserve-output dist/main.js"`.
- **Integration test runner:** Node.js built-in test runner (`node --test test/api.test.cjs` via `pnpm --filter @tavernum/backend test:integration`).

---

## 4. Database & ORM (`backend/prisma/`)

- **Database engine:** PostgreSQL 17 (`postgres:17-alpine` in [compose.yaml](compose.yaml)).
- **ORM:** Prisma 7 (`prisma.config.ts` configures `schema: "prisma/schema.prisma"`, `migrations: { path: "prisma/migrations" }`, `datasource: { url: process.env.DATABASE_URL }`).
- **Client generation:** `prisma-client` generator in [backend/prisma/schema.prisma](backend/prisma/schema.prisma) outputs CommonJS modules to `backend/src/generated/prisma` (excluded from git and Docker build context).
- **Schema models ([backend/prisma/schema.prisma](backend/prisma/schema.prisma)):**
  - Enums: `Role` (`owner`, `manager`, `employee`), `EmployeeStatus` (`Active`, `Archived`, `Invited`).
  - Tables: `User`, `Session`, `Organization`, `Membership` (composite PK `[userId, organizationId]`, composite tenant FKs to `Employee` and `Department`), `Department`, `Employee`, `Holiday`, `AuditEvent`.
  - Migrations: `backend/prisma/migrations/202612150001_initial_workspace/migration.sql` (`migration_lock.toml` pins `provider = "postgresql"`).

---

## 5. Frontend Stack (`frontend/` — `@tavernum/frontend`)

ESM React + Vite SPA (`"type": "module"`) providing auth, onboarding, business workspace, employee portal, and platform admin routes.

### Runtime Dependencies ([frontend/package.json](frontend/package.json))
| Package | Version | Purpose |
| --- | --- | --- |
| `react`, `react-dom` | `^19.3.1` | UI rendering (`StrictMode`, `createRoot`, `React.lazy`) |
| `react-router-dom` | `^7.18.7` | Client-side routing (`BrowserRouter`, `Routes`, nested layouts) |
| `@tanstack/react-query` | `^5.108.7` | Server state fetching, caching, query invalidation ([frontend/src/app/query-client.ts](frontend/src/app/query-client.ts)) |
| `@tanstack/react-table` | `^8.21.3` | Employee directory table ([frontend/src/features/employees/Employees.tsx](frontend/src/features/employees/Employees.tsx)) |
| `zustand` | `^5.1.0` | Non-sensitive UI state (sidebar collapse in [frontend/src/layouts/layout-store.ts](frontend/src/layouts/layout-store.ts)) |
| `react-hook-form` | `^7.93.0` | Form state management ([frontend/src/components/Editor.tsx](frontend/src/components/Editor.tsx), [frontend/src/features/auth/Auth.tsx](frontend/src/features/auth/Auth.tsx)) |
| `@hookform/resolvers` | `^7.0.16` | Zod resolver bridge (`zodResolver`) |
| `zod` | `^4.6.7` | Form and input schema validation |
| `@radix-ui/react-dialog` | `^1.3.4` | Accessible modals and mobile navigation drawers ([frontend/src/components/ui.tsx](frontend/src/components/ui.tsx), [frontend/src/layouts/Shell.tsx](frontend/src/layouts/Shell.tsx)) |
| `tailwindcss`, `@tailwindcss/vite` | `^4.3.5` | Tailwind CSS v4 Vite integration |
| `framer-motion` | `^15.0.2` | UI motion with `<MotionConfig reducedMotion="user">` ([frontend/src/app/App.tsx](frontend/src/app/App.tsx)) |
| `lucide-react` | `^1.91.0` | Icon library |
| `recharts` | `^3.11.3` | Analytics charts (`AreaChart`, `ResponsiveContainer` in [frontend/src/features/workspace/DashboardPage.tsx](frontend/src/features/workspace/DashboardPage.tsx)) |
| `@fontsource-variable/inter`, `@fontsource-variable/manrope` | `^5.3.2` | Self-hosted variable fonts |
| `@tavernum/ui` | `workspace:*` | Shared brand components, preview dashboard, plans, and CSS theme |

### Frontend Build, Lint, Format & Testing ([frontend/package.json](frontend/package.json))
- **Bundler:** `vite` (`^8.4.3`) with `@vitejs/plugin-react` (`^6.3.1`) and `@tailwindcss/vite` (`^4.3.5`).
- **Unit & integration tests:** `vitest` (`^5.1.2`), `jsdom` (`^31.3.0`), `@testing-library/react` (`^16.3.3`), `@testing-library/jest-dom` (`^8.0.0`), `@testing-library/user-event` (`^14.6.15`), `msw` (`^2.10.0`). Configured in [frontend/vitest.config.ts](frontend/vitest.config.ts) covering `tests/unit/**/*.{test,spec}.ts` and `tests/integration/**/*.{test,spec}.{ts,tsx}`.
- **E2E tests:** `@playwright/test` (`^1.66.0`) with two configs:
  - [frontend/playwright.config.ts](frontend/playwright.config.ts): runs `tests/e2e` against mocked Vite dev server on port `5184`.
  - [frontend/playwright.live.config.ts](frontend/playwright.live.config.ts): runs `tests/live` against non-mocked Vite dev server on port `5185` proxied to a live API.
- **Linting:** `eslint` (`^10.17.0`), `@eslint/js` (`^10.0.1`), `typescript-eslint` (`^8.75.0`), `eslint-plugin-react-hooks` (`^7.1.1`), `globals` (`^17.15.0`) configured in [frontend/eslint.config.mjs](frontend/eslint.config.mjs).
- **Formatting:** `prettier` (`3.6.2`) configured in [frontend/.prettierrc.json](frontend/.prettierrc.json) (`printWidth: 105`, `singleQuote: true`, `semi: false`, `trailingComma: "all"`).

---

## 6. Landing Page Stack (`landing-page/` — `@tavernum/landing-page`)

Standalone public marketing site (`"type": "module"`) built with Vite on port `5173`.

### Dependencies ([landing-page/package.json](landing-page/package.json))
- **Runtime:** `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `react-router-dom` (`^7.18.7`), `tailwindcss` (`^4.3.5`), `@tailwindcss/vite` (`^4.3.5`), `framer-motion` (`^15.0.2`), `lucide-react` (`^1.91.0`), `@fontsource-variable/inter` (`^5.3.2`), `@fontsource-variable/manrope` (`^5.3.2`), `@tavernum/ui` (`workspace:*`).
- **DevDependencies:** `vite` (`^8.4.3`), `@vitejs/plugin-react` (`^6.3.1`), `typescript` (`^7.0.2`), `@types/node` (`^26.6.12`), `@types/react` (`^19.3.3`), `@types/react-dom` (`^19.3.0`).
- **Scripts:** `dev`, `build` (`pnpm run typecheck && vite build`), `preview`, `typecheck`. (No `lint` or `test` scripts defined.)

---

## 7. Shared UI Package (`packages/ui/` — `@tavernum/ui`)

Browser-safe shared design system, brand components, interactive dashboard preview, and illustrative plan data.

- **Subpath exports ([packages/ui/package.json](packages/ui/package.json)):**
  - `./components` → `./src/components/Shared.tsx` (`Brand`, `Cta`, `Reveal`, `Eyebrow`)
  - `./dashboard` → `./src/components/Dashboard.tsx` (interactive preview dashboard)
  - `./demo-plans` → `./src/data/plans.ts` (illustrative pricing plans)
  - `./theme.css` → `./src/theme.css`
- **Dependencies:** `lucide-react` (`^1.91.0`), `recharts` (`^3.11.3`), `tailwindcss` (`^4.3.5`); peer dependencies on `framer-motion`, `react`, `react-dom`, `react-router-dom`.

### Styling & Design Tokens ([packages/ui/src/theme.css](packages/ui/src/theme.css))
- Uses Tailwind CSS v4 `@import "tailwindcss";` and `@theme` block defining brand tokens:
  - Colors: `--color-forest: #163d35`, `--color-ivory: #f7f6f0`, `--color-sage: #a8bfa3`, `--color-charcoal: #192321`, `--color-gold: #c6a66b`, `--color-edge: #e2e5df`.
  - Fonts: `--font-sans: "Inter Variable", Inter, sans-serif`, `--font-display: "Manrope Variable", Manrope, sans-serif`.
- Both [frontend/src/theme.css](frontend/src/theme.css) and [landing-page/src/theme.css](landing-page/src/theme.css) import `@tavernum/ui/theme.css`. The authenticated workspace adds semantic tokens and shell rules in [frontend/src/styles/workspace.css](frontend/src/styles/workspace.css).
- Accessibility: `@media (prefers-reduced-motion: reduce)` in `theme.css` plus Framer Motion `<MotionConfig reducedMotion="user">` and `useReducedMotion()`.

---

## 8. Containerization & Infrastructure

- **Docker Compose ([compose.yaml](compose.yaml)):**
  - `db` service: `postgres:17-alpine`, persistent named volume `tavernum_db`, `pg_isready` healthcheck, bound to `127.0.0.1:${POSTGRES_PORT:-5432}:5432`.
  - `api` service (`profiles: [api]`): builds from repo root using [backend/Dockerfile](backend/Dockerfile), depends on healthy `db`, bound to `127.0.0.1:3000:3000`.
- **Backend Dockerfile ([backend/Dockerfile](backend/Dockerfile)):**
  - Base image `node:22-bookworm-slim`, installs `ca-certificates`, `openssl`, and global `pnpm@11.25.0`.
  - Copies root workspace manifests (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`) and `backend/package.json`, runs `pnpm --filter @tavernum/backend... install --frozen-lockfile`, copies `backend/`, runs `pnpm --filter @tavernum/backend build` (`prisma generate && tsc`), runs as non-root `USER node`, exposes port `3000`.
- **Build context exclusions ([.dockerignore](.dockerignore)):** denies everything by default (`**`) and allows only root workspace manifests and `backend/**`, excluding `backend/node_modules/`, `backend/dist/`, `backend/src/generated/`, and `backend/.env*`.

---

## 9. Planned Architecture vs. Current Implementation

Per [docs/Tavernum_Tech_Stack.md](docs/Tavernum_Tech_Stack.md) and [docs/Tavernum_Frontend_Architecture.md](docs/Tavernum_Frontend_Architecture.md):
- **Not yet present in repository:** `packages/types/`, `packages/validation/`, `packages/config/`, `infrastructure/`, `.github/workflows/`.
- **Deferred stack additions (explicitly excluded until later phases):** Redis, BullMQ, Socket.IO, Cloudflare R2, Resend, Razorpay, Sentry, and PWA support.
- **Note on shadcn/ui:** Listed in [docs/Tavernum_Tech_Stack.md](docs/Tavernum_Tech_Stack.md); currently the frontend uses `@radix-ui/react-dialog` directly alongside custom styled primitives in [frontend/src/components/ui.tsx](frontend/src/components/ui.tsx) rather than a generated `components/ui/` shadcn registry.

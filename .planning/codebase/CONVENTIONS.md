# Codebase Conventions

## Workspace & Architecture Rules

Repository conventions follow [AGENTS.md](../../AGENTS.md) and [docs/Tavernum_Tech_Stack.md](../../docs/Tavernum_Tech_Stack.md):

- **Package manager & workspaces**: `pnpm@11.25.0` on Node.js `>=22.13.0` (configured in root `package.json` and `pnpm-workspace.yaml`). Workspace packages are `landing-page`, `frontend`, `backend`, and `packages/*` (`packages/ui`).
- **Application isolation**: `landing-page/`, `frontend/`, and `backend/` are independently runnable and deployable with separate `package.json` manifests, `tsconfig.json` files, `.env.example` files, and `dist/` outputs.
- **Tech boundaries**:
  - `landing-page/` and `frontend/` use React (`^19.3.1`), Vite (`^8.4.3`), React Router (`^7.18.7`), Tailwind CSS (`^4.3.5` via `@tailwindcss/vite`), Framer Motion (`^15.0.2`), Lucide React (`^1.91.0`), and Recharts (`^3.11.3`).
  - `frontend/` additionally uses TanStack Query (`^5.108.7`), TanStack Table (`^8.21.3`), React Hook Form (`^7.93.0`), Zod (`^4.6.7`), Radix Dialog (`^1.3.4`), and Zustand (`^5.1.0`).
  - `backend/` uses NestJS (`^11.2.12`) with the Express adapter, `@nestjs/swagger` (`^11.4.8`), `@nestjs/throttler` (`^6.8.0`), Prisma (`^7.10.1`) with PostgreSQL (`@prisma/adapter-pg`), Argon2 (`@node-rs/argon2`), `helmet`, `cookie-parser`, and Zod (`^4.6.7`).
  - `packages/ui/` shares browser-safe UI primitives (`@tavernum/ui/components`), dashboard preview (`@tavernum/ui/dashboard`), illustrative plans (`@tavernum/ui/demo-plans`), and theme tokens (`@tavernum/ui/theme.css`).

## TypeScript Strictness

All applications enable `"strict": true` and `"skipLibCheck": true`, targeting `ES2022`.

| Package | Config | Target / Module | Resolution / JSX | TypeScript | Notes |
| --- | --- | --- | --- | --- | --- |
| `backend` | `backend/tsconfig.json` | `ES2022` / `Node16` | `Node16` | `^6.0.3` | `experimentalDecorators`, `emitDecoratorMetadata`, `esModuleInterop`, `rootDir: "src"`, `outDir: "dist"`, `types: ["node"]` |
| `frontend` | `frontend/tsconfig.json` | `ES2022` / `ESNext` | `Bundler` / `react-jsx` | `^6.0.3` | `allowImportingTsExtensions`, `noEmit: true`, `types: ["vite/client", "node"]` |
| `landing-page` | `landing-page/tsconfig.json` | `ES2022` / `ESNext` | `Bundler` / `react-jsx` | `^7.0.2` | `allowImportingTsExtensions`, `noEmit: true`, `types: ["vite/client"]` |
| `packages/ui` | — | — | — | — | No standalone `tsconfig.json`; type-checked via `frontend/` and `landing-page/` builds |

Root `pnpm typecheck` runs `pnpm --recursive run typecheck`. Note that `backend`'s `typecheck` script runs `pnpm db:generate && tsc --noEmit` to ensure `backend/src/generated/` Prisma types exist first.

## Linting & Formatting

ESLint and Prettier are configured only inside `frontend/`:

- **ESLint (`frontend/eslint.config.mjs`)**:
  - Flat config combining `@eslint/js` (`js.configs.recommended`), `typescript-eslint` (`...tseslint.configs.recommended`), and `eslint-plugin-react-hooks`.
  - Enforces `'react-hooks/rules-of-hooks': 'error'` and `'react-hooks/exhaustive-deps': 'error'` on `**/*.{ts,tsx}` with `globals.browser` and `globals.node`.
  - Ignores `dist/**`, `src/mocks/mockServiceWorker.js`, `test-results/**`, and `playwright-report/**`.
  - Run via `pnpm --filter @tavernum/frontend lint` (or root `pnpm lint`, though `backend/`, `landing-page/`, and `packages/ui/` define no `lint` script).
- **Prettier (`frontend/.prettierrc.json`, `frontend/.prettierignore`)**:
  - `"printWidth": 105`, `"singleQuote": true`, `"semi": false`, `"trailingComma": "all"`.
  - Ignores `dist/`, `playwright-report/`, `test-results/`, and `src/mocks/mockServiceWorker.js`.
  - Note: No `format` script is defined in `package.json`, and `backend/` does not share `frontend`'s Prettier config (`backend/src/**/*.ts` uses double quotes and semicolons).

## Naming & Data Conventions

- **File naming**:
  - React page/layout/complex component files use `PascalCase` (`frontend/src/components/DecisionTable.tsx`, `frontend/src/components/Editor.tsx`, `frontend/src/features/auth/Auth.tsx`, `frontend/src/layouts/Shell.tsx`, `frontend/src/layouts/AuthLayout.tsx`, `packages/ui/src/components/Shared.tsx`). Simple shared UI primitives live in `frontend/src/components/ui.tsx`.
  - Non-component modules, utilities, hooks/stores, and backend files use `kebab-case` (`api-client.ts`, `query-client.ts`, `layout-store.ts`, `marketing-links.ts`, `database-errors.ts`, `auth-input.ts`, `employee-input.ts`, `workspace-input.ts`).
  - NestJS files use dot-suffixes: `*.module.ts` (containing both the controller and `@Module()` export, e.g., `backend/src/auth/auth.module.ts`, `backend/src/employees/employee.module.ts`, `backend/src/workspace/workspace.module.ts`) and `*.service.ts`.
- **Symbol naming**:
  - `PascalCase` for React components, NestJS classes/guards/filters (`AuthService`, `SessionGuard`, `DatabaseErrors`), custom error classes (`ApiError`), and exported TypeScript types (`Membership`, `Session`, `EmployeeInput`).
  - `camelCase` for functions, hooks (`useSession`, `useResource`, `useLayoutStore`), Zod schemas (`registerInput`, `employeeInput`, `authSchema`), and constants (`cookieName`, `demoEnabled`).
- **Domain value conventions**:
  - Money is represented as integer paise (`grossPaise`, `deductionPaise`, `netPaise`) and formatted via `money()` in `frontend/src/utils/format.ts` (`en-IN` INR currency).
  - Dates are stored/exchanged as ISO `YYYY-MM-DD` date strings (`dateOnly()`, `businessDate()` in `backend/src/workspace/workspace.service.ts`), timestamps in UTC ISO strings, and shift/workday times as 24-hour `HH:mm` strings.

## Import Patterns

- **Backend (`Node16`)**:
  - Relative imports omit file extensions (`from "../validation"`, `from "./auth.service"`).
  - Node built-ins use the `node:` specifier (`import { randomBytes } from "node:crypto"`).
  - `import "reflect-metadata"` is the first import in `backend/src/main.ts`.
  - Type-only imports use `import type` (e.g., `import type { Request, Response } from "express"`, `import type { Prisma } from "../generated/prisma/client"`).
- **Frontend & Landing Page (`Bundler`)**:
  - No `@/` path aliases; imports use relative paths within `src/` and omit extensions.
  - Shared UI package is imported via explicit package exports: `@tavernum/ui/components`, `@tavernum/ui/dashboard`, `@tavernum/ui/demo-plans`, `@tavernum/ui/theme.css`.
  - Type-only imports use `import type` (e.g., `import type { ReactNode } from 'react'`, `import type { UseQueryResult } from '@tanstack/react-query'`).
  - Route feature modules in `frontend/src/app/App.tsx` are code-split with `React.lazy()` and `<Suspense>`.

## Validation Patterns

- **Backend (`backend/src/validation.ts` + Zod `^4.6.7`)**:
  - Controllers accept `@Body() body: unknown`, `@Query() query: unknown`, and `@Param(...) id: string`, then parse explicitly via `read(schema, value)` instead of NestJS `ValidationPipe`.
  - `read()` runs `schema.safeParse(value)` and throws `BadRequestException` with the first issue formatted as `field: message` (or `message`).
  - `BodySchema(schema)` attaches OpenAPI request body documentation using `z.toJSONSchema(schema, { io: "input" })`.
  - Reusable validators in `backend/src/validation.ts`: `text(limit = 100)` (trimmed non-empty string), `email` (`z.email().max(254)` lowercased), and `opaqueId` (`/^[a-zA-Z0-9_-]+$/`).
  - Input schemas (`backend/src/auth/auth-input.ts`, `backend/src/employees/employee-input.ts`, `backend/src/workspace/workspace-input.ts`) use `z.strictObject(...)` to reject unexpected keys, paired with `.refine(...)` and `.transform(...)` (e.g., uppercasing employee `code`, validating `end > start`).
  - Startup environment variables are validated with `configSchema.safeParse(process.env)` in `backend/src/config.ts`.
- **Frontend (`frontend/src/features/auth/schema.ts`, `frontend/src/components/Editor.tsx`)**:
  - Forms use `react-hook-form` with `zodResolver` from `@hookform/resolvers/zod`.
  - Both `authSchema(mode)` and `Editor`'s `schemaFor(fields, validate)` validate string record maps via `z.record(z.string(), z.string()).superRefine(...)`, emitting field-level issues (`path: [field]`) and form-level issues (`path: ['form']`).
  - `Editor` trims all string values before invoking its `submit` callback and disables native HTML5 validation (`noValidate`) so custom accessible error states render consistently.

## Error Handling

- **Backend**:
  - `DatabaseErrors` (`backend/src/database/database-errors.ts`) is registered globally in `backend/src/main.ts` (`app.useGlobalFilters(...)`) and extends `BaseExceptionFilter` to catch `Prisma.PrismaClientKnownRequestError`:
    - `P2002` (unique constraint) → `ConflictException` (`409`)
    - `P2025` (record not found) → `NotFoundException` (`404`)
    - `P2003` (foreign key constraint) → `UnprocessableEntityException` (`422`)
  - Services throw explicit NestJS HTTP exceptions (`UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `UnprocessableEntityException`, `ServiceUnavailableException`) with user-facing messages.
  - `backend/src/main.ts` enforces CORS/Origin checks (returning `403` JSON for disallowed non-GET/HEAD/OPTIONS origins) and catches bootstrap failures by logging `error.message` and setting `process.exitCode = 1`.
- **Frontend (`frontend/src/services/api-client.ts`)**:
  - `ApiError` stores `(status: number, message: string)`.
  - `api<T>()` sends `credentials: 'include'`, attaches `X-CSRF-Token` on non-GET requests (updating it from any `X-CSRF-Token` response header), rethrows `AbortSignal` cancellations, maps network errors to `ApiError(0, ...)`, treats `204` as empty, rejects non-JSON responses with `ApiError(503, ...)`, and uses server `message` for `4xx` responses (falling back to status-specific defaults for `401`, `403`, `404`, and `5xx`).
  - `messageFor(error)` returns `error.message` for `ApiError` instances or `'Something went wrong. Try again.'`.
  - UI error display uses `<Feedback error>` (`role="alert"`), `<QueryState>` (with a Retry button), `<AuthGuard>` / `<PageMessage>` in `frontend/src/app/guards.tsx`, and root `<AppBoundary>` class error boundary in `frontend/src/app/App.tsx`.

## UI, State & Component Conventions

- **Shared component primitives**: `frontend/src/components/ui.tsx` exports standard layout and feedback building blocks (`PageHeading`, `Panel`, `Status`, `Person`, `Feedback`, `Loading`, `Empty`, `QueryState`, `Tabs`, `Table`, `ActionLink`, `Modal`, `Pager`).
- **Accessibility & motion**:
  - `AppRouter` renders a `.skip-link` to `#main-content` and wraps routes in `<MotionConfig reducedMotion="user">`; `Reveal` in `packages/ui/src/components/Shared.tsx` respects `useReducedMotion()`.
  - `Editor.tsx` wires `aria-invalid` and `aria-describedby` to field-level `<small className="app-field-error">`.
  - `Modal` uses `@radix-ui/react-dialog` and explicitly restores focus to the triggering element on close (`onOpenAutoFocus` / `onCloseAutoFocus`).
- **State & authorization**:
  - Server state lives in TanStack Query (`frontend/src/services/queries.ts`) with tenant-scoped query keys (`tenantKey(orgId)` → `['tenant', id]`).
  - Global client state is restricted to sidebar collapse preference in Zustand (`useLayoutStore` in `frontend/src/layouts/layout-store.ts`). Auth, employee, and payroll records are kept out of `localStorage`.
  - Route access is enforced by `GuestGuard`, `AuthGuard`, and `MembershipGuard` (`frontend/src/app/guards.tsx`) plus `can(role, capability)` (`frontend/src/utils/permissions.ts`).
  - Demo-only feature routes and the MSW service worker are gated behind `demoEnabled` (`import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true'` in `frontend/src/services/mode.ts`).

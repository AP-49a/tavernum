# Phase 1 Research: Multi-Role RBAC, Invitations & Security/CI Hardening

**Phase:** 01 — `01-rbac-invitations-security-ci`  
**Researched:** 2026-12-15  
**Requirements Covered:** `RBAC-01`, `RBAC-02`, `RBAC-03`, `RBAC-04`, `SEC-01`, `SEC-02`, `QUAL-01`  
**Architectural Constraints:** [`AGENTS.md`](../../../AGENTS.md), [`docs/Tavernum_Tech_Stack.md`](../../../docs/Tavernum_Tech_Stack.md)

---

## 1. Current State & Exact Gaps

### 1.1 `RBAC-01` — Owner-Issued Invitations (PostgreSQL Tokens)
- **Current state:**
  - [`backend/prisma/schema.prisma`](../../../backend/prisma/schema.prisma) defines `User`, `Session`, `Organization`, `Membership`, `Department`, `Employee`, `Holiday`, and `AuditEvent` — there is **no `Invitation` model**.
  - [`WorkspaceService.onboard`](../../../backend/src/workspace/workspace.service.ts#L99-L112) optionally creates an `Employee` row with `status: "Invited"` and `code: "INV-" + randomBytes(5).toString("hex").toUpperCase()`, without generating an invitation token, `User`, or `Membership`.
  - [`EmployeeService.create`](../../../backend/src/employees/employee.service.ts#L100-L117) can create an `Employee` with `status: "Invited"`, also without an invitation token.
  - [`frontend/src/features/employees/Employees.tsx`](../../../frontend/src/features/employees/Employees.tsx#L204) renders an `Invitations` tab that only queries `GET /employees?status=Invited`. There is no UI to issue, copy, or revoke an invitation.
  - [`frontend/src/mocks/handlers.ts`](../../../frontend/src/mocks/handlers.ts#L397-L406) only stubs `POST /auth/invite` returning `{ message: 'This demo link was verified.' }` when `token === 'demo-token'`.
- **Gaps:**
  - Missing `Invitation` table with hashed single-use token (`tokenHash`), expiry (`expiresAt`), consumption/revocation timestamps (`acceptedAt`, `revokedAt`), role (`manager` | `employee`), and tenant-safe composite foreign keys to `Department` and `Employee`.
  - Missing owner-only endpoints (`GET/POST/DELETE /api/v1/organizations/:organizationId/invitations`) and frontend invite-issuance / copy-link UI.
  - *Constraint note:* Transactional email (Resend) is deferred per [`docs/Tavernum_Tech_Stack.md`](../../../docs/Tavernum_Tech_Stack.md#L122) and [`REQUIREMENTS.md`](../../REQUIREMENTS.md#L57); Phase 1 returns the one-time plaintext token / `/invite/:token` path directly to the issuing owner in the API response and UI.

### 1.2 `RBAC-02` — Invitation Acceptance & Provisioning (`User` + `Membership` + `Employee`)
- **Current state:**
  - [`frontend/src/app/App.tsx`](../../../frontend/src/app/App.tsx#L102) already mounts `<Route path="/invite/:token" element={<Auth key="invite" mode="invite" />} />` outside `GuestGuard`.
  - [`frontend/src/features/auth/Auth.tsx`](../../../frontend/src/features/auth/Auth.tsx#L153-L157) blocks all non-`login`/non-`register` modes when `!demoEnabled` with `"Email recovery and invitations are available in the development demo."`.
  - [`AuthService.sessionFor`](../../../backend/src/auth/auth.service.ts#L87-L106) already returns `memberships` with `organizationId`, `organization`, `role`, `employeeId`, `departmentId`, and `onboarded`.
  - [`frontend/src/utils/permissions.ts`](../../../frontend/src/utils/permissions.ts#L28-L33) (`membershipHome`) already routes `employee` memberships to `/employee/dashboard?organization=...` and `owner`/`manager` memberships to `/workspace/:organizationId/dashboard`.
- **Gaps:**
  - No `GET /api/v1/invitations/:token` preview endpoint or `POST /api/v1/invitations/:token/accept` endpoint in `backend/src/`.
  - No transactional flow creating/authenticating the `User`, creating the `Membership`, transitioning linked `Employee.status` from `Invited` to `Active`, marking `Invitation.acceptedAt`, recording `AuditEvent`, and issuing a `Session`.
  - `Membership` currently has `@@index([organizationId, employeeId])` instead of `@@unique([organizationId, employeeId])`, allowing two users to accidentally link to the same `Employee` record.

### 1.3 `RBAC-03` — Member Management & Organization Settings Updates
- **Current state:**
  - [`WorkspaceController`](../../../backend/src/workspace/workspace.module.ts#L22-L73) implements `GET /organizations/:organizationId`, `POST /organizations/:organizationId/onboarding`, `GET /summary`, `GET /departments`, `POST /departments`.
  - [`frontend/src/features/workspace/WorkspaceTools.tsx`](../../../frontend/src/features/workspace/WorkspaceTools.tsx#L198-L315) (`Settings`) already calls `PATCH /organizations/:org` (`api<Organization>(tenantPath(member.organizationId), { method: 'PATCH', body })`) and `POST /auth/profile` (`useAccountAction('/auth/profile')`).
  - [`frontend/src/app/App.tsx`](../../../frontend/src/app/App.tsx#L146) gates `settings/*` behind `demoEnabled`, and [`frontend/src/layouts/Shell.tsx`](../../../frontend/src/layouts/Shell.tsx#L175-L179) slices `workspaceNav.slice(0, 2)` when `!demoEnabled`, hiding `Settings` in live mode.
- **Gaps:**
  - `PATCH /api/v1/organizations/:organizationId` does not exist on `WorkspaceController`.
  - `POST /api/v1/auth/profile` (used by the default `Settings` `profile` tab) does not exist on `AuthController`.
  - No `GET/PATCH/DELETE /api/v1/organizations/:organizationId/members` endpoints or owner UI to view members, change roles/departments/employee links, or revoke access (with last-owner protection and `AuditEvent` logging).
  - `Settings` route and nav entry are hidden when `!demoEnabled`.

### 1.4 `RBAC-04` — Role & Department-Scoped Authorization + Cross-Role/Tenant Tests
- **Current state:**
  - [`WorkspaceService.member`](../../../backend/src/workspace/workspace.service.ts#L43-L64) checks `member.role === "employee"`, `(ownerOnly && member.role !== "owner")`, and `(member.role === "manager" && !member.departmentId)` — throwing `403 ForbiddenException`.
  - **Live Portal Bug Found:** [`WorkspaceService.organization`](../../../backend/src/workspace/workspace.service.ts#L125-L151) (`GET /organizations/:organizationId`) calls `this.member(this.db, userId, organizationId)` without allowing `employee`. However, [`PersonalAttendance`](../../../frontend/src/features/employee-portal/EmployeePortal.tsx#L77) and `AttendanceHistory` in `EmployeePortal.tsx` call `useOrganization(id)` (`GET /organizations/:organizationId`) to read `timezone`. In live mode, `employee` users would receive `403` on their portal home/attendance views.
  - [`backend/test/api.test.cjs`](../../../backend/test/api.test.cjs) tests only `owner` registration, onboarding, employees, and cross-tenant owner isolation — **zero** live tests exist for `manager` department scoping, `employee` denial/self-service boundaries, organization updates, member updates/revocations, or invitations.

### 1.5 `SEC-01` — CSRF Token Lifecycle Across Reloads & Multi-Tab Auth
- **Current state:**
  - [`backend/src/auth/sessions.ts`](../../../backend/src/auth/sessions.ts#L30-L100) derives `X-CSRF-Token` as `HMAC-SHA256(sessionToken, "tavernum:csrf:v1")` (`base64url`, 43 chars) and returns it on `POST /auth/register`, `POST /auth/login`, and `GET /auth/session`. `SessionGuard` rejects non-`GET`/`HEAD`/`OPTIONS` requests lacking a matching `X-CSRF-Token` with `403 ForbiddenException("Refresh the page and try this action again.")`.
  - [`frontend/src/services/api-client.ts`](../../../frontend/src/services/api-client.ts#L22-L48) keeps `let csrfToken: string | null = null` in module memory and omits `'DELETE'` from `ApiOptions['method']`.
- **Gaps (Two Distinct 403 Races):**
  1. **Hard-reload race:** After reload, `csrfToken` is `null` until `GET /auth/session` resolves. Any write (`POST`/`PATCH`/`DELETE`) fired before `useSession()` settles (e.g., immediate sign-out, quick form submit, or invite acceptance while authenticated) omits `X-CSRF-Token` and fails with `403`.
  2. **Multi-tab rotation race:** Signing in on Tab B calls `Sessions.issue()`, deleting old session `T1` and setting cookie `tavernum_session=T2`. Tab A still holds `HMAC(T1)` in memory while the browser automatically sends `Cookie: T2` -> Tab A's next write fails with `403` because `api-client.ts` cannot distinguish a CSRF mismatch from an RBAC `403` and never refreshes/retries.

### 1.6 `SEC-02` — Session Cleanup, `AuthService.dummyHash`, Field Lengths & `P2002` Specificity
- **Current state:**
  - [`backend/src/auth/sessions.ts`](../../../backend/src/auth/sessions.ts#L47-L107): Expired `Session` rows (`expiresAt <= now`) are never pruned (except when `logout` or `issue()` with a prior cookie deletes a specific `tokenHash`).
  - [`backend/src/auth/auth.service.ts`](../../../backend/src/auth/auth.service.ts#L27): `private readonly dummyHash = hash(...)` stores an un-awaited `Promise<string>` initialized at construction time rather than deterministically in `OnModuleInit`.
  - **Field length mismatches:**
    - [`frontend/src/features/auth/Auth.tsx`](../../../frontend/src/features/auth/Auth.tsx#L204) caps all non-password inputs (`name`, `business`, `email`) at `maxLength={254}` and [`frontend/src/features/auth/schema.ts`](../../../frontend/src/features/auth/schema.ts) has **no `.max()` validation** — while [`backend/src/auth/auth-input.ts`](../../../backend/src/auth/auth-input.ts#L6-L13) enforces `name: text(100)`, `business: text(160)`, `size: text(80)`, `industry: text(100)`, `email: max(254)`, `password: min(8).max(128)`.
    - [`frontend/src/components/Editor.tsx`](../../../frontend/src/components/Editor.tsx#L95-L97) hardcodes `maxLength={180}` on all `<input>` fields and `600` on `<textarea>` with no `maxLength` prop on `Field` and no length validation in `schemaFor()` — whereas backend enforces `code: text(40)`, `name`/`designation`/`city`/`industry`/`department`: `text(100)`, `organization.name`: `text(160)`, `email`: `max(254)` (`> 180`!).
  - [`backend/src/database/database-errors.ts`](../../../backend/src/database/database-errors.ts#L14-L18): All Prisma `P2002` unique violations return the generic `"A record with those details already exists."`.

### 1.7 `QUAL-01` — Workspace Tooling, TypeScript Alignment, Backend Unit Tests & CI
- **Observed baseline behavior (`pnpm lint` & `pnpm test`):**
  - Root [`package.json`](../../../package.json#L11-L15) runs `pnpm --recursive run <script>`. Because `pnpm --recursive` silently skips packages lacking a script:
    - `pnpm lint` runs **only** `@tavernum/frontend` (`Scope: 4 of 5 workspace projects`, only frontend runs `eslint .`).
    - `pnpm test` runs **only** `@tavernum/frontend` (`vitest run`, 3 files / 9 tests).
    - `pnpm typecheck` and `pnpm build` skip `packages/ui` (no `tsconfig.json` or scripts).
  - [`backend/package.json`](../../../backend/package.json): Has `test:integration` (`node --test test/api.test.cjs`, requires running DB+API), no `lint` script, no ESLint config, and no `test` script (zero unit tests).
  - [`landing-page/package.json`](../../../landing-page/package.json): Has no `lint` or `test` script, and declares `"typescript": "^7.0.2"` while `frontend/` and `backend/` declare `"typescript": "^6.0.3"`.
  - [`packages/ui/package.json`](../../../packages/ui/package.json): Has no `typecheck`, `lint`, `build`, or `test` scripts.
  - `.github/workflows/` does not exist.
  - [`backend/Dockerfile`](../../../backend/Dockerfile#L8-L10) copies only root manifests and `backend/package.json` before `pnpm --filter @tavernum/backend... install --frozen-lockfile`, omits `NODE_ENV=production` / `HEALTHCHECK`, and [`compose.yaml`](../../../compose.yaml#L27) hardcodes `COOKIE_SECURE: 'false'` on `api`.

---

## 2. Proposed Prisma Schema Additions & Migration Considerations (One-Way Door)

### 2.1 Schema Changes (`backend/prisma/schema.prisma`)

1. **Add `Invitation` model:**
```prisma
model Invitation {
  id             String       @id @default(cuid())
  organizationId String
  email          String
  role           Role
  departmentId   String?
  employeeId     String?
  tokenHash      String       @unique
  invitedById    String?
  expiresAt      DateTime     @db.Timestamptz(3)
  acceptedAt     DateTime?    @db.Timestamptz(3)
  revokedAt      DateTime?    @db.Timestamptz(3)
  createdAt      DateTime     @default(now()) @db.Timestamptz(3)
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  department     Department?  @relation(fields: [organizationId, departmentId], references: [organizationId, id], onDelete: Restrict)
  employee       Employee?    @relation(fields: [organizationId, employeeId], references: [organizationId, id], onDelete: Restrict)
  invitedBy      User?        @relation(fields: [invitedById], references: [id], onDelete: SetNull)

  @@index([organizationId, email])
  @@index([organizationId, createdAt])
  @@index([organizationId, employeeId])
  @@index([expiresAt])
}
```
Add reverse relation fields on `Organization` (`invitations Invitation[]`), `Department` (`invitations Invitation[]`), `Employee` (`invitations Invitation[]`), and `User` (`sentInvitations Invitation[]`).

2. **Harden `Membership` uniqueness:**
   - Replace `@@index([organizationId, employeeId])` on `Membership` with `@@unique([organizationId, employeeId])`.
   - PostgreSQL `UNIQUE` constraints treat `NULL` values as distinct, so multiple `owner`/`manager` rows with `employeeId = NULL` continue to work while preventing two `User` accounts from claiming the same `Employee`.

3. **Optional partial unique index in migration SQL (recommended defense-in-depth):**
   - In the generated migration SQL, add:
     ```sql
     CREATE UNIQUE INDEX "Invitation_active_org_email_key"
     ON "Invitation"("organizationId", "email")
     WHERE "acceptedAt" IS NULL AND "revokedAt" IS NULL;
     ```
   - This prevents concurrent double-invites for the same email in an organization while allowing re-invites after an invitation is accepted or revoked (and app logic can revoke an expired pending row before issuing a replacement).

### 2.2 `Employee.status` Lifecycle (`Invited` -> `Active`)
- When an owner creates an `employee` invitation:
  - **Linked to an existing `Employee` (`employeeId` provided):** Verify `employee.organizationId === organizationId`, `employee.status !== "Archived"`, and no existing `Membership` already links that `employeeId`. Set invitation `departmentId = employee.departmentId` and `email = employee.email` (or validate email match).
  - **Without `employeeId` (`role === "employee"`):** Require `departmentId` (plus `name` and `designation`, defaulting cleanly if omitted in onboarding) and create the `Employee` row with `status: "Invited"` inside the same transaction so the `Employees -> Invitations` tab immediately tracks pending invites alongside `WorkspaceService.onboard` (`inviteEmail`).
  - **On acceptance (`POST /invitations/:token/accept`):** If `invitation.employeeId` is set, verify the employee is not `Archived` and update `Employee.status` from `"Invited"` to `"Active"` inside the acceptance transaction.
- When an owner invites a `manager`:
  - Require `departmentId` (enforced by `WorkspaceService.member`). `employeeId` is optional (can link to an existing `Employee` in the same org/department, or remain `null`).

### 2.3 One-Way-Door Migration Notes
- Adding `Invitation` + `@@unique([organizationId, employeeId])` generates a new migration under `backend/prisma/migrations/` (never modify `202612150001_initial_workspace`).
- Deploy via `pnpm --filter @tavernum/backend db:deploy` (`prisma migrate deploy`), followed by `pnpm --filter @tavernum/backend db:generate`.
- Pre-check for `@@unique([organizationId, employeeId])`: safe on existing baseline because live code only created `owner` memberships (`employeeId: null`).

---

## 3. REST API & Zod Contract Design

All routes sit under `/api/v1`, validate inputs via `read(schema, value)` (`z.strictObject`), attach OpenAPI metadata via `BodySchema(...)`, mutate inside `this.db.$transaction(...)`, and append `AuditEvent` rows.

### 3.1 Invitation Endpoints

1. **`GET /api/v1/organizations/:organizationId/invitations`** (`SessionGuard`, owner-only via `workspace.ready(..., true)`)
   - Returns `{ items: InvitationRecord[], total: number }` ordered by `createdAt desc`.
   - Derived `status`: `'Accepted'` (`acceptedAt != null`), `'Revoked'` (`revokedAt != null`), `'Expired'` (`expiresAt <= now`), else `'Pending'`.
   - Includes `id`, `email`, `role`, `departmentId`, `departmentName`, `employeeId`, `employeeName`, `status`, `expiresAt`, `acceptedAt`, `revokedAt`, `createdAt`. Never exposes `tokenHash`.

2. **`POST /api/v1/organizations/:organizationId/invitations`** (`SessionGuard`, owner-only, `@Throttle(20/min)`)
   - Zod `invitationCreateInput`:
     ```ts
     z.strictObject({
       email: z.string().trim().pipe(email).optional(),
       role: z.enum(["manager", "employee"]),
       departmentId: opaqueId.optional(),
       employeeId: opaqueId.optional(),
       name: text(100).optional(),
       designation: text(100).optional(),
     })
     ```
   - Rules enforced in service transaction:
     - If `employeeId` is provided: verify employee belongs to `organizationId`, `status !== "Archived"`, and is not already linked to a `Membership`; derive `departmentId = employee.departmentId` and `email = input.email ?? employee.email` (reject if `input.email` conflicts with another employee or differs unexpectedly, or keep `employee.email` authoritative).
     - If `role === "manager"` and `!employeeId`: `departmentId` is required (`400`/`422`).
     - If `role === "employee"` and `!employeeId`: `email` and `departmentId` are required; verify `Department` belongs to `organizationId`; create `Employee` with `status: "Invited"`, `code: "INV-" + randomBytes(5).toString("hex").toUpperCase()`, `name: input.name ?? emailLocalPart`, `designation: input.designation ?? "Team member"`, `joined: dateOnly(businessDate(org.timezone))`.
     - Check no existing `User` with `email` already holds a `Membership` in `organizationId` (`409 ConflictException`).
     - Auto-revoke any *expired* unaccepted/unrevoked invitations for `(organizationId, email)`; if an active unexpired pending invitation exists, throw `409 ConflictException`.
     - Generate `token = randomBytes(32).toString("base64url")` (43 chars), store `tokenHash = sha256(token)`, `expiresAt = now + 7d`.
     - Log `AuditEvent` (`action: "invitation.created"`, `subjectId: invitation.id`).
     - Return `201`: `{ invitation, token, invitePath: "/invite/" + token }`.

3. **`DELETE /api/v1/organizations/:organizationId/invitations/:invitationId`** (`SessionGuard`, owner-only)
   - Updates pending invitation (`acceptedAt: null, revokedAt: null`) setting `revokedAt = new Date()` (`404` if not found, `409` if already accepted/revoked).
   - Logs `AuditEvent` (`action: "invitation.revoked"`, `subjectId: invitationId`). Returns `204`.

4. **`GET /api/v1/invitations/:token`** (Public, `@Throttle(30/min)`)
   - Validates token format (`/^[A-Za-z0-9_-]{43}$/`).
   - Looks up `tokenHash = sha256(token)`. If missing, `acceptedAt != null`, `revokedAt != null`, or `expiresAt <= now`, throws `410 GoneException("This invitation link is invalid or has expired.")` (aligns with `workflows.spec.ts:126` & `handlers.ts:404`).
   - Checks `existingUser = await db.user.findUnique({ where: { email: invitation.email }, select: { id: true } })`.
   - Returns `{ email: invitation.email, role: invitation.role, organizationId, organizationName, departmentName, employeeName, expiresAt, hasAccount: Boolean(existingUser) }`.

5. **`POST /api/v1/invitations/:token/accept`** (Public OR authenticated via `tavernum_session`, `@Throttle(12/min)`)
   - Input `acceptInvitationInput`:
     ```ts
     z.strictObject({
       name: text(100).optional(),
       password: z.string().min(1).max(128).optional(),
     })
     ```
   - **Security & Auth Handling (before consuming token):**
     - Check optional session cookie via `sessions.token(request)`:
       - If a valid session exists: **enforce `sessions.verifyCsrf(request)`** (so an attacker cannot CSRF an authenticated user into joining a rogue org!), and verify `authenticatedUser.email === invitation.email` (throw `403` if signed in as a different user).
       - If unauthenticated and `existingUser` exists: require `input.password`, verify Argon2id against `existingUser.passwordHash` (`401` on mismatch — *before* marking invitation accepted so failed password attempts don't burn the token).
       - If unauthenticated and `!existingUser`: require `name` (`text(100)`) and `password` (`min(8).max(128)`); compute Argon2id `passwordHash` **before** opening `$transaction` (matching `AuthService.register`).
   - **Inside `$transaction`:**
     - Atomically consume invitation: `updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { acceptedAt: now } })`; if `count !== 1`, throw `410 GoneException`.
     - Create `User` if `!existingUser`; check `Membership` does not exist (`409` if already member).
     - If `invitation.employeeId`: verify employee is not `Archived` and update `status: "Active"` if currently `"Invited"`.
     - Create `Membership` (`userId`, `organizationId`, `role`, `departmentId`, `employeeId`).
     - Log `AuditEvent` (`action: "invitation.accepted"`, `actorId: user.id`, `organizationId`, `subjectId: invitation.id`).
     - Issue rotated session (`sessions.issue(db, user.id, request)`), set cookie + `X-CSRF-Token`, return `200` `{ session }`.

### 3.2 Member Management & Organization Settings Endpoints

1. **`GET /api/v1/organizations/:organizationId/members`** (`SessionGuard`, owner-only)
   - Lists `Membership` rows for `organizationId` joined with `user` (`id, name, email`), `department` (`id, name`), `employee` (`id, name, code, status`).
   - Returns `{ items, total }`.

2. **`PATCH /api/v1/organizations/:organizationId/members/:userId`** (`SessionGuard`, owner-only)
   - Input `memberPatchInput`:
     ```ts
     z.strictObject({
       role: z.enum(["owner", "manager", "employee"]).optional(),
       departmentId: opaqueId.nullable().optional(),
       employeeId: opaqueId.nullable().optional(),
     }).refine((body) => Object.keys(body).length > 0, "Send at least one change.")
     ```
   - Inside `$transaction`:
     - Verify target `Membership` exists (`404`).
     - **Last-owner invariant:** If `existing.role === "owner"` and `nextRole !== "owner"`, count `owner` memberships in `organizationId`; if `<= 1`, throw `409 ConflictException("An organization must have at least one owner.")`.
     - **Role/relation invariants:**
       - `nextRole === "manager"`: `nextDepartmentId` must be non-null and belong to `organizationId` (`422` otherwise).
       - `nextRole === "employee"`: `nextEmployeeId` must be non-null (or validated to belong to `organizationId` and not be `Archived` / linked to another user); if `nextEmployeeId` is set, also keep/verify `departmentId` consistency.
       - If `nextEmployeeId` is provided, verify it belongs to `organizationId`.
     - Update `Membership`, log `AuditEvent` (`action: "member.updated"`, `subjectId: userId`), return updated member.

3. **`DELETE /api/v1/organizations/:organizationId/members/:userId`** (`SessionGuard`, owner-only)
   - Inside `$transaction`:
     - Verify target `Membership` exists (`404`).
     - **Last-owner invariant:** If `existing.role === "owner"` and owner count `<= 1`, throw `409 ConflictException("Cannot remove the last owner from this workspace.")`.
     - Delete `Membership` (`where: { userId_organizationId: { userId, organizationId } }`).
     - Log `AuditEvent` (`action: "member.revoked"`, `subjectId: userId`).
     - Return `204`.

4. **`PATCH /api/v1/organizations/:organizationId`** (`SessionGuard`, owner-only via `workspace.ready(..., true)`)
   - Input `organizationPatch` (`z.strictObject` `.partial()` + non-empty refine):
     - `name: text(160)`, `industry: text(100)`, `city: z.string().trim().max(100)`, `timezone: z.enum(["Asia/Kolkata", "Asia/Dubai", "UTC"])`, `workingDays: z.array(z.enum(days)).min(1).max(7)` (unique check), `start: time`, `end: time`, `leavePolicy: z.string().trim().max(600)`, `attendancePolicy: z.string().trim().max(600)`.
   - Inside `$transaction`:
     - **Merged cross-field check:** Load current `organization.start` / `organization.end` and verify `(input.end ?? current.end) > (input.start ?? current.start)` (`400 BadRequestException` if invalid, catching partial updates that only send `start` or `end`).
     - Update `Organization`, log `AuditEvent` (`action: "organization.updated"`, `subjectId: organizationId`), return the same public org shape as `GET /organizations/:organizationId`.

5. **`POST /api/v1/auth/profile`** (`SessionGuard`, harmonized with `WorkspaceTools.tsx:204` and `handlers.ts:390`)
   - Input `profileInput = z.strictObject({ name: text(100) })`.
   - Updates `User.name`, logs `AuditEvent` (`action: "user.profile_updated"`), returns `{ session: await auth.sessionFor(userId) }`.

### 3.3 Endpoint Authorization Matrix (`RBAC-04`)

| Endpoint | Unauth | `employee` | `manager` (has `departmentId`) | `owner` | Cross-Tenant |
| --- | --- | --- | --- | --- | --- |
| `GET /organizations/:id` | `401` | `200` (read org profile/tz) | `200` | `200` | `403` |
| `PATCH /organizations/:id` | `401` | `403` | `403` | `200` | `403` |
| `POST /organizations/:id/onboarding` | `401` | `403` | `403` | `201` | `403` |
| `GET /organizations/:id/summary` | `401` | `403` | `200` (dept-scoped) | `200` | `403` |
| `GET /organizations/:id/departments` | `401` | `403` | `200` (own dept only) | `200` | `403` |
| `POST /organizations/:id/departments` | `401` | `403` | `403` | `201` | `403` |
| `GET /organizations/:id/employees` | `401` | `403` | `200` (dept-scoped) | `200` | `403` |
| `GET /organizations/:id/employees/:empId` | `401` | `403` | `200` (own dept) / `404` (other dept) | `200` | `403` |
| `POST /organizations/:id/employees` | `401` | `403` | `403` | `201` | `403` |
| `PATCH /organizations/:id/employees/:empId` | `401` | `403` | `403` | `200` | `403` |
| `GET/POST/DELETE .../invitations` | `401` | `403` | `403` | `200`/`201`/`204` | `403` |
| `GET/PATCH/DELETE .../members` | `401` | `403` | `403` | `200`/`204` | `403` |

*Note:* `WorkspaceService.member()` requires an explicit option (e.g., `access: 'owner' | 'operator' | 'member'`, replacing `ownerOnly = false`) so `GET /organizations/:id` uses `'member'` (allowing `employee` to load timezone/schedule for `EmployeePortal.tsx`), operational endpoints use `'operator'` (blocking `employee` + managers lacking `departmentId`), and mutations/members/invitations use `'owner'`.

### 3.4 Frontend Harmonization (`frontend/`)
- [`frontend/src/services/contracts.ts`](../../../frontend/src/services/contracts.ts): Add `Invitation`, `InvitationPreview`, `OrganizationMember`, `InvitationStatus`, `InvitationCreateInput`.
- [`frontend/src/features/auth/Auth.tsx`](../../../frontend/src/features/auth/Auth.tsx):
  - Remove `invite` from the `!demoEnabled` static notice at lines 153–157 (keep notice only for `forgot-password`, `reset-password`, `verify-email`).
  - When `mode === 'invite'` and `!demoEnabled`: query `GET /invitations/:token`, handle `410` error state, render either "Accept invitation" (when signed in with matching email), "Sign out to switch account" (when signed in with mismatched email), password-only sign-in form (`hasAccount === true`), or name+password registration form (`hasAccount === false`), then `POST /invitations/:token/accept` and navigate via `sessionHome(result.session)`.
  - Preserve existing `POST /auth/invite` behavior when `demoEnabled` so [`frontend/tests/e2e/workflows.spec.ts`](../../../frontend/tests/e2e/workflows.spec.ts#L123-L127) passes unchanged.
- [`frontend/src/app/App.tsx`](../../../frontend/src/app/App.tsx#L138-L149) & [`frontend/src/layouts/Shell.tsx`](../../../frontend/src/layouts/Shell.tsx#L175-L179):
  - Move `<Route path="settings/*" element={<Settings />} />` outside `{demoEnabled && ...}` and include `Administration -> Settings` in live `Shell` navigation (keeping `attendance`, `shifts`, `leave`, `payroll`, `reports`, `notifications`, `help` gated behind `demoEnabled` for Phases 2–6).
- [`frontend/src/features/workspace/WorkspaceTools.tsx`](../../../frontend/src/features/workspace/WorkspaceTools.tsx) & [`frontend/src/features/employees/Employees.tsx`](../../../frontend/src/features/employees/Employees.tsx):
  - Add an owner `Team & access` (Members + Invitations) view in `Settings` (and an `Invite team member` / `Send invite link` modal/action in `Employees -> Invitations` and `EmployeeProfile` when `status === 'Invited'`) that calls `POST /organizations/:id/invitations`, displays the copyable `/invite/:token` URL, lists/revokes pending invitations, and updates/revokes `Membership` roles & departments.
- [`frontend/src/mocks/handlers.ts`](../../../frontend/src/mocks/handlers.ts): Add MSW handlers for `GET /invitations/:token`, `POST /invitations/:token/accept`, `GET/POST/DELETE /organizations/:org/invitations`, and `GET/PATCH/DELETE /organizations/:org/members` so demo mode stays consistent with the new UI.

---

## 4. Security Design (`SEC-01`, `SEC-02`)

### 4.1 Fixing the CSRF Reload & Multi-Tab Race (`SEC-01`)
Keep `csrfToken` strictly in module memory (never `localStorage`) and combine two complementary mechanisms:
1. **Machine-distinguishable CSRF failure in [`backend/src/auth/sessions.ts`](../../../backend/src/auth/sessions.ts#L74-L88):**
   - `Sessions.verifyCsrf` throws `new ForbiddenException({ statusCode: 403, error: "Forbidden", code: "CSRF_INVALID", message: "Refresh the page and try this action again." })`.
   - This unambiguously separates a missing/stale CSRF token (`code === "CSRF_INVALID"`) from an RBAC denial or untrusted-`Origin` rejection.
2. **Pre-flight bootstrap + single retry in [`frontend/src/services/api-client.ts`](../../../frontend/src/services/api-client.ts):**
   - Add `'DELETE'` to `ApiOptions['method']`.
   - Maintain a deduplicated `let csrfRefresh: Promise<string | null> | null = null` helper calling `GET /auth/session` (updates `csrfToken` from `X-CSRF-Token` response header on `200`, returns `null` on `401` without throwing).
   - Before any mutating request (`method !== 'GET'`) except credential-only public endpoints (`/auth/login`, `/auth/register`): if `csrfToken === null`, await `ensureCsrfToken()`.
   - If the mutating request returns `403` with `result?.code === 'CSRF_INVALID'` and `!retried`: await `refreshCsrfToken()` (forcing a fresh `GET /auth/session` with the browser's current rotated `tavernum_session` cookie) and **retry the request once** if a token was obtained.
   - Optional secret-free cross-tab sync: `BroadcastChannel('tavernum:auth')` (when supported) broadcasts `'auth-changed'` on login/logout so inactive tabs clear `csrfToken` and invalidate `['session']`.

### 4.2 Session Pruning & Deterministic `dummyHash` (`SEC-02`)
- **Expired `Session` pruning (`backend/src/auth/sessions.ts`):**
  - Implement `pruneExpired()` executing `await this.db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } })`.
  - In `Sessions.authenticate()`, when an expired row is fetched (`session.expiresAt <= new Date()`), delete that row (`deleteMany({ where: { tokenHash: session.tokenHash } })`) before throwing `UnauthorizedException("Your session has expired.")`.
  - Implement `OnModuleInit` + `OnModuleDestroy` on `Sessions`: run an initial prune (or interval `setInterval(() => void this.pruneExpired().catch(() => undefined), 60 * 60 * 1000).unref()`) and `clearInterval` on `onModuleDestroy()` so NestJS test shutdown hooks never hang on open timers.
- **Deterministic `AuthService.dummyHash` (`backend/src/auth/auth.service.ts`):**
  - Replace the un-awaited class field `private readonly dummyHash = hash(...)` with `OnModuleInit`:
    ```ts
    private dummyHash: string | null = null;
    async onModuleInit() {
      this.dummyHash = await hash(randomBytes(32).toString("hex"), hashing);
    }
    ```
  - In `login()`, use `this.dummyHash ??= await hash(...)` so both NestJS lifecycle startup and direct unit-test instantiation behave deterministically.

### 4.3 Client/Server Field Length Alignment & `P2002` Error Specificity (`SEC-02`)
- **Exact Zod limit alignment table:**
  - `Auth.tsx` + `auth/schema.ts`: `name` (`100`), `business` (`160`), `email` (`254`), `password` (`8..128` register/accept, `1..128` login), `size` (`80`), `industry` (`100`).
  - `Editor.tsx` `Field` type: add `maxLength?: number`, `minLength?: number`, enforce in both DOM (`maxLength={field.maxLength ?? ...}`) and `schemaFor()` Zod `superRefine`!
  - Wire explicit `maxLength` on all existing `Editor` callers:
    - `Employees.tsx`: `name` (`100`), `email` (`254`), `code` (`40`), `designation` (`100`).
    - `Departments.tsx`: `name` (`100`), `manager` (`100`), `description` (`600`).
    - `Onboarding.tsx` & `WorkspaceTools.tsx` (`Settings`): `name` (`160`), `industry` (`100`), `city` (`100`), `department` (`100`), `inviteEmail` (`254`), `leavePolicy` (`600`), `attendancePolicy` (`600`), `Settings` `profile` `name` (`100`).
- **Specific `P2002` Messages (`backend/src/database/database-errors.ts`):**
  - Verified directly in `@prisma/adapter-pg@7.10.1`: on Postgres `23505`, `@prisma/adapter-pg` emits `constraint: { index: error.constraint }` (`meta.driverAdapterError.cause.constraint.index`) or `meta.target`.
  - Inspect both `meta.target` and `meta.driverAdapterError?.cause?.constraint` to map known unique indexes (`User_email_key`, `Employee_organizationId_email_key`, `Employee_organizationId_code_key`, `Department_organizationId_name_key`, `Holiday_organizationId_date_key`, `Invitation_active_org_email_key`) to specific 409 messages instead of a single generic string.

---

## 5. Workspace Tooling & CI Design (`QUAL-01`)

### 5.1 TypeScript & Package Script Alignment
| Package | Current Gap | Target Configuration |
| --- | --- | --- |
| `landing-page` | `"typescript": "^7.0.2"`, no `lint` or `test` | Align `"typescript": "^6.0.3"`; add `eslint.config.mjs` (matching `frontend/eslint.config.mjs` + `ignores: ['dist/**']`), `"lint": "eslint ."`, `"test": "vitest run"` + smoke tests (`App.tsx` / `account-links.ts`). |
| `backend` | No `lint` or `test` script; only `test:integration` | Add `eslint.config.mjs` (`js.configs.recommended`, `tseslint.configs.recommended`, `globals.node`, `ignores: ['dist/**', 'dist-test/**', 'src/generated/**']`, CommonJS override for `test/**/*.cjs`), `"lint": "eslint ."`; add `tsconfig.test.json` (`extends: ./tsconfig.json`, `rootDir: "."`, `outDir: "dist-test"`, `include: ["src/**/*.ts", "test/**/*.ts"]`) + `"test": "pnpm db:generate && tsc -p tsconfig.test.json && node --test dist-test/test/unit/*.test.js"`. |
| `packages/ui` | No `typecheck`, `lint`, `build`, `test` | Add `tsconfig.json` (`strict: true`, `noEmit: true`, `jsx: "react-jsx"`, `moduleResolution: "Bundler"`), `eslint.config.mjs`, `"typecheck": "tsc --noEmit"`, `"lint": "eslint ."`, `"build": "pnpm run typecheck"`, `"test": "vitest run"` + UI primitive tests. |
| `frontend` | Working `lint`, `typecheck`, `test`, `build` | Add unit/integration tests for CSRF reload/multi-tab retry, `Editor` `maxLength`, `authSchema` `maxLength`, and invite acceptance flow; expand `tests/live/` for multi-role RBAC. |

*Note on `backend` TypeScript unit testing:* Because NestJS services rely on `emitDecoratorMetadata` and constructor parameter properties (`private readonly db`), Node 22 `--experimental-strip-types` cannot execute NestJS TypeScript source directly. Compiling via `tsc -p tsconfig.test.json` into `dist-test/` and executing with `node --test` requires **zero new runtime/test dependencies** and uses the exact same `tsc` toolchain as `backend` production builds.

*Note on Prettier:* [`frontend/.prettierrc.json`](../../../frontend/.prettierrc.json) uses single quotes and no semicolons (`printWidth: 105`), whereas `backend/src/` uses double quotes and semicolons. Keep formatting configuration scoped per package (do not force-reformat `backend/`).

### 5.2 GitHub Actions CI (`.github/workflows/ci.yml`) & Container Notes
- **Job 1 (`quality`):** `actions/checkout@v4` -> `pnpm/action-setup@v4` -> `actions/setup-node@v4` (`22`, `cache: 'pnpm'`) -> `pnpm install --frozen-lockfile` -> `pnpm lint` -> `pnpm typecheck` -> `pnpm test` -> `pnpm build`.
- **Job 2 (`integration`, with `postgres:17-alpine` service container):**
  - `pnpm install --frozen-lockfile`
  - `pnpm --filter @tavernum/backend db:deploy`
  - `pnpm --filter @tavernum/backend build`
  - Start backend (`PORT=3100`, `NODE_ENV=test`, `FRONTEND_ORIGINS=http://localhost:5185`, `COOKIE_SECURE=false`), poll `/api/v1/health`
  - Run `pnpm --filter @tavernum/backend test:integration`
  - Run `pnpm --filter @tavernum/frontend test:e2e` and `pnpm --filter @tavernum/frontend test:live` (with Playwright Chromium installed).
- **Docker note:** Update [`backend/Dockerfile`](../../../backend/Dockerfile#L8-L10) to copy `landing-page/package.json`, `frontend/package.json`, and `packages/ui/package.json` alongside root manifests so `pnpm install --frozen-lockfile` inside Docker matches the full workspace lockfile reliably.

---

## 6. Recommended Plan Decomposition (Tracer-First + Parallelizable Waves)

| Wave | Plan | Focus | Key Dependencies |
| --- | --- | --- | --- |
| **Wave 1** | **01-01: Schema, Security Hardening & Org/Profile Endpoints** | `Invitation` Prisma model + `Membership` `@@unique` migration, `AuthService` `OnModuleInit` `dummyHash`, `Sessions` pruning + `CSRF_INVALID`, `DatabaseErrors` `P2002`, `WorkspaceService.member` access levels (`employee` allowed on `GET /organizations/:id`), `PATCH /organizations/:id`, `POST /auth/profile`. | None (one-way migration first) |
| **Wave 1** | **01-02: Workspace Tooling, Lint, TS Alignment & CI** | Align `landing-page` TS `^6.0.3`, add `eslint.config.mjs` + `lint`/`test`/`typecheck`/`build` scripts across `backend/`, `landing-page/`, `packages/ui/`, `tsconfig.test.json`, baseline unit tests for `landing-page` & `packages/ui`, `.github/workflows/ci.yml`, `backend/Dockerfile` workspace package copies. | Independent of 01-01 (touching package/config files; update `pnpm-lock.yaml` once) |
| **Wave 2** | **01-03: Invitations, Member RBAC Backend & Backend Tests** | `InvitationModule` (`GET/POST/DELETE .../invitations`, `GET/POST /invitations/:token(/accept)`), `Members` endpoints (`GET/PATCH/DELETE .../members` with last-owner & department/employee invariants + `AuditEvent`), backend unit test suite (`node --test`), expanded `backend/test/api.test.cjs` covering `owner`, `manager` (dept-scoped), `employee`, cross-tenant, and invite flows. | Depends on 01-01 (Prisma client + `WorkspaceService.member` + `CSRF_INVALID`) and 01-02 (`tsconfig.test.json` / `test` script) |
| **Wave 3** | **01-04: Frontend CSRF, Validation Alignment & Multi-Role UI + Live E2E** | `api-client.ts` (`DELETE`, CSRF bootstrap & `CSRF_INVALID` retry), `Editor`/`Auth` `maxLength` alignment, `/invite/:token` live acceptance UI in `Auth.tsx`, un-gate `Settings` in `App.tsx`/`Shell.tsx` + `Team & Access` (Members & Invitations) UI, MSW handler parity, Vitest CSRF/validation tests, and multi-role Playwright live E2E tests. | Depends on 01-03 |

---

## 7. Exact Verification Commands

```powershell
# Quality gates across all 4 workspace packages
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build

# Isolated PostgreSQL + Backend integration + Live Playwright E2E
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

# In a second terminal:
$env:TAVERNUM_TEST_API_URL = 'http://127.0.0.1:3100/api/v1'
$env:TAVERNUM_TEST_API_ORIGIN = 'http://127.0.0.1:3100'
pnpm --filter @tavernum/backend test:integration
pnpm --filter @tavernum/frontend test:e2e
pnpm --filter @tavernum/frontend test:live
```

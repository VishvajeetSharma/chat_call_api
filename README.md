# User & Admin API (NestJS + PostgreSQL + Prisma)

Implements the following flow end-to-end:

1. Admin registration
2. Admin login
3. User registration (multipart/form-data, optional profile picture upload)
4. User verifies mobile number (flips `is_mobile_verified`; OTP itself is checked on the frontend)
5. Admin lists users
6. Admin verifies a user (approves them so they can log in)
7. User login
8. User (or admin) fetches their own profile via token

Swagger/OpenAPI docs included.

## Stack
- NestJS 10, PostgreSQL, Prisma ORM 5
- JWT auth (Passport)
- `multer` (via `@nestjs/platform-express`) for file uploads, served from `/uploads`
- class-validator / class-transformer
- Swagger (`@nestjs/swagger`)

---

## 1. Setup

### Prerequisites
- Node.js 18+
- A running PostgreSQL instance

### Install
```bash
npm install
```

### Configure environment
```bash
cp .env.example .env
```
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/nest_user_admin_db?schema=public"
PORT=3000
JWT_SECRET="change-this-to-a-long-random-secret"
JWT_EXPIRES_IN="1d"
REFRESH_TOKEN_SECRET="change-this-to-a-different-long-random-secret"
REFRESH_TOKEN_EXPIRES_IN="30d"
```

### Generate Prisma client & run migrations
```bash
npx prisma generate
npx prisma migrate dev --name init
```

> **Sandbox note:** this project was authored in an environment whose network allowlist did not
> include `binaries.prisma.sh` (where Prisma's query/schema engine binaries are hosted), so
> `npx prisma generate` could not be run there and the full project could not be compiled
> end-to-end in that sandbox. Every file was instead reviewed manually, and a standalone `tsc`
> pass (using a stub Prisma client) confirmed the **entire codebase compiles cleanly** except for
> two lines that reference `Prisma.UserWhereInput` — a type that only exists after `prisma
> generate` runs against this project's actual schema. Run `npx prisma generate` on your own
> machine (normal step, needs normal internet access) and this resolves itself.

### Run
```bash
npm run start:dev
```
- API: `http://localhost:3000`
- Swagger docs: `http://localhost:3000/docs`
- Uploaded files served at: `http://localhost:3000/uploads/...`

---

## 2. Data model
Same four Prisma models as before (`User`, `LoggedInUser`, `Admin`, `LoggedInAdmin`) — see
`prisma/schema.prisma`. No schema changes were needed for this flow; `profile_picture` already
existed as an optional string and now stores the uploaded file's URL path.

---

## 3. Endpoints

### `POST /admins` — Admin registration
JSON body. Validates every field, rejects duplicate `mobile_number` / `email` (`409`).

```json
{
  "full_name": "Jane Doe",
  "mobile_number": "+919876543210",
  "email": "jane@example.com",
  "password": "StrongP@ss123",
  "role": "admin"
}
```

> **Assumption:** there is no separate "verify the admin" step anywhere in the requested flow
> (registration is immediately followed by login), so a newly registered admin is created with
> `is_mobile_verified = is_verified = is_active = true` right away — otherwise login would always
> fail against the schema's `false` defaults with no way to flip them. If you actually want a
> manual admin-approval step too, this is a one-line change in `src/admin/admin.service.ts`.

### `POST /auth/admin/login` — Admin login
```json
{ "email": "jane@example.com", "password": "StrongP@ss123", "device_id": "optional" }
```
Checks `is_active` / `is_verified`, returns a JWT, and logs a row in `logged_in_admins`.

### `GET /users/check-username` — Check username availability
Public. Query: `?user_name=john_doe`. Response: `{ "exists": false }` or
`{ "exists": true }`. Intended for live frontend validation before submitting registration.

### `GET /users/check-mobile` — Check mobile number availability
Public. Query: `?mobile_number=+919876543211`. Response: `{ "exists": false }` or
`{ "exists": true, "reason": "mobile_number already exists" }` (or `"...belongs to a deleted
account"` if the existing record is soft-deleted) — mirrors the exact rule `POST /users` uses,
so the frontend can show the same message pre-submit.

### `POST /users` — User registration (multipart/form-data)
Because of the file-upload requirement, this is `multipart/form-data`, not JSON:

| Field | Type | Required |
|---|---|---|
| `user_name` | text | yes |
| `full_name` | text | yes |
| `mobile_number` | text | yes |
| `gender` | text (`male`\|`female`\|`other`) | yes |
| `password` | text | yes |
| `profile_picture` | file (jpeg/png/webp/gif, ≤5MB) | no |

Rejects duplicate `user_name`. For `mobile_number`: if a record with that number exists and
`is_deleted = true`, returns a specific "belongs to a deleted account" message; otherwise a
generic duplicate message — matching the exact business rule requested previously.

New user is created with `is_mobile_verified = is_verified = is_active = false`.

**curl example:**
```bash
curl -X POST http://localhost:3000/users \
  -F "user_name=john_doe" \
  -F "full_name=John Doe" \
  -F "mobile_number=+919876543211" \
  -F "gender=male" \
  -F "password=StrongP@ss123" \
  -F "profile_picture=@/path/to/photo.jpg"
```

### `PATCH /users/verify-mobile` — Verify mobile number
Public endpoint (no token — the user isn't verified/active yet, so can't log in to get one).
Body: `{ "mobile_number": "+919876543211" }`. Sets `is_mobile_verified = true` only.

> **Production hardening note:** as requested, OTP verification itself happens on the frontend
> and this endpoint just records the outcome, so it currently trusts any caller who knows the
> mobile number. Before going to production, consider protecting it with a short-lived
> signed/one-time token issued alongside the OTP step, or requiring the OTP code here too.

### `GET /users` — List users (admin or user token)
JWT required. Query params: `page`, `limit`, `search`, `sortBy`, `sortOrder`, `gender`,
`is_active`, `is_verified`, `is_blocked`, `is_deleted`.

Visibility and filtering depend on the token's `role`:

- **admin** → sees everyone. `is_verified` / `is_active` / `is_deleted` / `is_blocked` are
  optional filters the admin can use for moderation (e.g. list only blocked users).
- **user** → never sees their own gender bucket:
  - `M-` prefix (or `gender=male`) → sees female + other users
  - `F-` prefix (or `gender=female`) → sees male + other users
  - `O-` prefix (or `gender=other`) → sees female + male users

  and **always** only sees users where `is_verified=true`, `is_active=true`,
  `is_deleted=false`, `is_blocked=false` — this is enforced server-side and cannot be
  overridden by query params (any `is_verified`/`is_active`/`is_deleted`/`is_blocked` values a
  user-role caller sends are ignored).

### `PATCH /users/:id/verify` — Admin verifies a user
JWT required, admin role only. Sets `is_verified = true` **and** `is_active = true` — this is the
single "approve" action, since a user needs both flags true to log in anyway.

### `POST /auth/user/login` — User login
```json
{ "identifier": "john_doe", "password": "StrongP@ss123", "device_id": "optional" }
```
`identifier` is `user_name` or `mobile_number`. Checks, in order: not deleted → not blocked →
`is_mobile_verified` → `is_verified` & `is_active` (admin-approved). Returns a JWT and logs a row
in `logged_in_users`.

### `GET /auth/profile` — Get own profile via token
JWT required (works for **either** an admin token or a user token — the response shape adapts
automatically). Always re-reads from the DB rather than trusting token claims, so it reflects the
latest state (e.g. if an admin later blocks the user).

---

## 4. JWT token contents

Per your spec, the token payload structure differs by actor, using `role` as the actor-type
field (kept distinct from `Admin.role`, the admin's own privilege level, to avoid confusion):

**Admin token:**
```json
{
  "sub": "…admin_id…",
  "role": "admin",
  "email": "jane@example.com",
  "admin_id": "…",
  "admin_id_with_prefix": "A-01",
  "adminRole": "admin"
}
```

**User token:**
```json
{
  "sub": "…user_id…",
  "role": "user",
  "user_id": "…",
  "user_id_with_prefix": "M-01",
  "gender": "male",
  "mobile_number": "+919876543211"
}
```

`@ActorTypes(ActorType.ADMIN)` / `@ActorTypes(ActorType.USER)` + `ActorTypesGuard` read the
`role` claim to restrict endpoints. `JwtStrategy` re-checks the actor's current DB state (not
just the token) on every request, so a user blocked or deactivated after login is denied
immediately without needing token revocation/blacklisting.

---

## 5. File uploads
- `src/common/config/multer.config.ts` — reusable, scalable multer config: pass a subfolder
  name (`imageUploadOptions('profile-pictures')`) and it handles disk storage, random
  collision-free filenames, MIME-type filtering (jpeg/png/webp/gif), and a 5MB size limit.
  Adding a new upload field elsewhere (e.g. admin avatars, document attachments) is a matter of
  calling this helper with a different subfolder — no copy-pasted multer boilerplate.
- Files are written to `./uploads/<subfolder>/<uuid>.<ext>` and served statically at
  `/uploads/<subfolder>/<uuid>.<ext>` (wired up in `main.ts` via `useStaticAssets`).
- `.gitignore` keeps the folder structure (`.gitkeep` files) but ignores actual uploaded content.

---

## 6. Project structure
```
src/
  admin/            # Admin registration, DTOs, service
  auth/             # Admin login, User login, GET /auth/profile, JWT strategy/guard, RBAC guard
  common/
    config/          # multer.config.ts (file upload)
    dto/             # shared pagination query DTO
    filters/         # global exception filter
    utils/           # id-prefix generator
    enums.ts
  prisma/           # PrismaService/PrismaModule (global)
  user/             # Register, check-username/check-mobile, verify-mobile, list, admin-verify
  app.module.ts
  main.ts           # Bootstrap, static /uploads serving, Swagger, global pipes/filters
prisma/
  schema.prisma
uploads/            # File upload root (gitignored contents, tracked structure)
```

## 7. Testing via Swagger
1. (Optional) `GET /users/check-username` / `GET /users/check-mobile` to pre-validate before
   registering.
2. `POST /admins` → admin is immediately active/verified.
3. `POST /auth/admin/login` → copy `access_token`, click "Authorize" in Swagger, paste it.
4. `POST /users` (multipart form — use the Swagger "Try it out" file picker for
   `profile_picture`).
5. `PATCH /users/verify-mobile` with that user's `mobile_number`.
6. As the admin: `GET /users` to find the new user's `user_id`, then
   `PATCH /users/{id}/verify` to approve them.
7. `POST /auth/user/login` with that user's `user_name`/`mobile_number` + password.
8. `GET /auth/profile` with either token to confirm it returns the right shape.
9. As that user: `GET /users` to confirm the gender-bucket exclusion and the forced
   verified/active/not-deleted/not-blocked filtering.

---

## Extension: Subscriptions, Master Config, Plans, and Blocking

Building on the base flow above, this codebase now also implements:

### Admin auth hardening
- Failed-login lockout: 5 wrong passwords locks the account for 15 minutes (applies to both admin and user login).
- `POST /auth/admin/refresh` — exchanges a refresh token for a new access/refresh pair (rotation; the old refresh token is invalidated).
- `POST /auth/admin/logout` — revokes the stored refresh token.
- `PATCH /admins/profile` (multipart, optional picture) and `PATCH /admins/change-password`.

### Master Usage Config — `/master-usage-config` (admin only)
Full CRUD controlling how many tokens a unit of `voice_call` / `video_call` / `chat_message` usage costs. One config per `feature_name` + `usage_unit` pair (enforced).

### Master Plans — `/master-plans`
- Admin: full CRUD + a dedicated `PATCH :id/status` endpoint. Deleting a plan is a **soft delete** (`status → deleted`), since subscriptions reference it.
- Public: `GET /master-plans/active` and `GET /master-plans/active/:id` only ever return `status = active` plans.

### Subscriptions — `/subscriptions`
- Admin: create (grants a plan to a user, snapshots plan/tokens/price), list/filter by status (+ `include_deleted`), get details, update (status/payment_status/remaining_tokens/expiry/auto_renew), soft delete.
- User (own data only): `GET /subscriptions/me/active`, `GET /subscriptions/me/history`, `GET /subscriptions/me/token-balance`.
- Note: the source table only defines 4 statuses (`active/expired/cancelled/suspended`). "Deleted" is tracked as a separate `is_deleted` flag rather than a 5th status value, to avoid conflicting with that schema.

### User module additions — `/users`
- `PATCH /users/profile` — self-service profile update (`full_name`, `bio`, optional picture). Identity fields (`user_name`, `mobile_number`) are intentionally not editable here.
- Admin: `GET /users/:id`, `PATCH /users/:id`, `PATCH /users/:id/block`, `PATCH /users/:id/unblock`, `PATCH /users/:id/restore`, `DELETE /users/:id` (soft delete).
- The existing gender-based discovery rule in `GET /users` now also excludes the caller themselves and anyone in an active blocking relationship with them (either direction).

### Block — `/blocks` (user only)
- `POST /blocks` — block another user (`400` if blocking yourself, `409` if already blocked).
- `GET /blocks` — the caller's own blocked-users list.
- `DELETE /blocks/:blockedUserId` — unblock.
- Re-blocking after an unblock reactivates the same row (unique `blocked_by_user_id` + `blocked_user_id` pair) rather than creating a duplicate.

All list endpoints above support `page`, `limit`, `search`, `sortBy`, `sortOrder` via the shared `PaginationQueryDto`.

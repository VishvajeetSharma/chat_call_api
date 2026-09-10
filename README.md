# Connecto API

NestJS 10 + Prisma 5 + PostgreSQL backend for subscription-based voice/video calling and chat:
user & admin auth, token-based usage metering, subscription plans, and user-to-user blocking.

## Stack

- **NestJS 10**, **Prisma ORM 5** (PostgreSQL), **JWT auth** via Passport, **multer** for file
  uploads, **Swagger** for docs, `class-validator` / `class-transformer` for DTOs.
- Every list endpoint supports `page`, `limit`, `search`, `sortBy`, `sortOrder` via the shared
  `PaginationQueryDto`.
- Every response follows `{ success, message, data }` (list endpoints spread `meta` alongside `data`).

## Database schema

The schema in `prisma/schema.prisma` maps directly to 8 tables, exactly as specified:

| Table | Prisma model | Notes |
|---|---|---|
| `master_token_config` | `MasterTokenConfig` | tokens consumed per unit of usage per feature |
| `master_plans` | `MasterPlan` | purchasable plans |
| `subscriptions` | `Subscription` | purchased subscriptions (plan snapshot + token balance) |
| `users` | `User` | profile only — no auth data |
| `user_login` | `UserLogin` | auth/security data, split from `users` |
| `user_activity` | `UserActivity` | online status / last-seen tracking |
| `blacklist` | `Blacklist` | user-to-user blocking |
| `admin` | `Admin` | admin accounts |

**Every primary/foreign key is `BIGINT`** (Prisma `BigInt`, auto-increment). Since JSON/JWT can't
carry a raw `bigint`, the rule followed everywhere in this codebase is:
- Route params and DTO id fields are always `string` and parsed via `parseId()`
  (`src/common/utils/parse-id.util.ts`), which 400s on anything non-numeric.
- Every response DTO exposes id fields as `string` (`@Transform(({value}) => value?.toString())`),
  never the raw `bigint`.

`id_with_prefix` (e.g. `M-000042`) is generated from the row's own DB-assigned id (via
`buildPrefixCode()`) **after** insert, not from a "count of existing rows" — this guarantees
uniqueness even after deletions, unlike a naive counter.

### Status model

- `users.status`: `pending_verification | verified | blocked | deleted`. Mutually exclusive —
  state changes only happen through dedicated endpoints (verify / block / unblock / delete /
  restore), never via a generic "update user" call, so every transition is explicit and auditable.
- `user_login.status` / `admin.status`: `active | inactive | locked` — a separate login-level gate.
  A user can be `verified` (profile-approved) but still login-`locked` (too many failed attempts).
- `admin.locked_until`: a **temporary**, auto-expiring lock from failed login attempts (15 min
  after 5 failures), independent of `admin.status`.
- `user_login` has **no** `locked_until` column in the schema, so a user's failed-attempt lockout
  is a **hard lock** (`status -> locked`) that currently requires direct DB/admin intervention to
  clear — there's no self-service unlock flow in this pass. Worth adding a
  `PATCH /users/:id/reset-login-lock` admin endpoint if that's needed.

### One schema-literal business rule worth double-checking

The `users.status` column description says *"Default: Male → verified, Female →
pending_verification"*. This is implemented literally: on registration, `gender = male` sets
`status = verified` immediately (no admin approval needed once mobile is verified); `female` and
`other` start at `pending_verification` and need `PATCH /users/:id/verify`. This is unusual
(most systems verify everyone identically) — flag it if it wasn't actually intended.

## Setup

```bash
npm install
cp .env.example .env   # fill in real values
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```

Swagger UI is served at `/api` (see `main.ts`) once the app is running.

### Environment variables

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/connecto_db?schema=public"
PORT=3000
JWT_SECRET="change-this-to-a-long-random-secret"
JWT_EXPIRES_IN="1d"
REFRESH_TOKEN_SECRET="change-this-to-a-different-long-random-secret"
REFRESH_TOKEN_EXPIRES_IN="30d"
```

`REFRESH_TOKEN_SECRET` is optional (falls back to a value derived from `JWT_SECRET`), but set a
real one in production.

## Modules & endpoints

### Auth (`/auth`)
- `POST /auth/admin/login`, `POST /auth/user/login`
- `POST /auth/admin/refresh` — rotates a refresh token for a new access/refresh pair
- `POST /auth/admin/logout` — revokes the stored refresh token
- `GET /auth/profile` — works for either actor type, always re-reads from the DB

Failed-login lockout: 5 wrong passwords → 15 min lock (admin, via `locked_until`) or a hard lock
(user, via `user_login.status = locked`).

### Admin (`/admins`)
- `POST /admins` — create (no separate admin-approval step; auto `is_email_verified = true`)
- `PATCH /admins/profile` (multipart, optional picture), `PATCH /admins/change-password`

### Master Token Config (`/master-token-config`, admin only)
Full CRUD. One config per `feature_name` + `usage_unit` pair (enforced).

### Master Plans (`/master-plans`)
- Admin: full CRUD + `PATCH :id/status`. Deleting is a soft delete (`status -> deleted`).
- Admin list: `GET /master-plans` supports `page`, `limit`, `search` (plan name/description),
  `status`, `is_popular`, `is_recommended`, `min_price`, `max_price`, `sortBy`, and `sortOrder`.
  Supported sort fields are `created_at`, `updated_at`, `price`, `tokens`, `validity_days`,
  `discount_percentage`, `display_order`, `plan_name`, `is_popular`, and `is_recommended`.
- Public: `GET /master-plans/active` supports `page`, `limit`, `search`, `is_popular`,
  `is_recommended`, `min_price`, `max_price`, `sortBy`, and `sortOrder`; it only ever returns
  `status=active`. `GET /master-plans/active/:id` also only resolves active plans.

### Subscriptions (`/subscriptions`)
- Admin: create (grants a plan to a user, snapshots plan/tokens/price), list/filter by status,
  get details, update (status/payment_status/remaining_tokens/expiry/auto_renew), delete.
  "Delete" cancels the subscription (`status -> cancelled`) since the schema's status enum
  (`active/expired/cancelled/suspended`) has no `deleted` value — subscriptions are purchase
  records and are never hard-deleted.
- User (own data only): `GET /subscriptions/me/active`, `.../me/history`, `.../me/token-balance`.

### User (`/users`)
- Public: `GET /users/check-username`, `GET /users/check-mobile`, `POST /users` (multipart
  registration), `PATCH /users/verify-mobile`.
- Self-service: `PATCH /users/profile` (`full_name`, `bio`, optional picture — identity fields
  `username`/`mobile` are not editable here).
- Listing `GET /users`: admin sees everyone (optional `status` filter); a regular user only ever
  sees `status=verified` users outside their own gender bucket, excluding themselves and anyone
  in an active blocking relationship with them (either direction) — enforced server-side.
- Admin moderation: `GET /users/:id`, `PATCH /users/:id` (profile fields only),
  `PATCH /users/:id/verify`, `PATCH /users/:id/block`, `PATCH /users/:id/unblock`,
  `PATCH /users/:id/restore`, `DELETE /users/:id`.
  Restoring a deleted user returns them to `pending_verification` (not their prior status,
  since the schema doesn't track what that was) — requires a fresh admin approval.

### Block (`/blocks`, user only)
- `POST /blocks` (400 if blocking yourself, 409 if already blocked), `GET /blocks` (own list),
  `DELETE /blocks/:blockedUserId`.
- Re-blocking after an unblock reactivates the same row (unique `blocked_by_user_id` +
  `blocked_user_id` pair) rather than creating a duplicate.

## Known limitation

`npx prisma generate` cannot be run in the environment this was authored in (no network access
to Prisma's binary host), so `Prisma.<Model>WhereInput` types used in dynamic `where` clauses are
unverified against the real generated client — run `npx prisma generate && npm run build`
yourself before trusting it compiles end-to-end. Everything else was type-checked against a stub
client with `tsc --noEmit`, and the only errors that surfaced were exactly those `WhereInput`
references — nothing else.

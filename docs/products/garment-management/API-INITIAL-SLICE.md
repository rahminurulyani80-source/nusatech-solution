## Delivery mode decision — repository only

Owner instruction (30 November 2026): keep all application development and deliverables in this GitHub repository for now. Do not connect Cloudflare D1, provision remote infrastructure, configure production bindings, or deploy the application until the owner explicitly authorizes a later phase. Prepare migrations, seeders, local test fixtures, environment templates, and installation instructions so the project can be installed later.

# Garment API — initial backend slice

This document describes the first API slice committed on 30 November 2026. It is implementation in progress, not a production-ready release.

## Authentication routes

- `POST /api/v1/auth/login` — verifies PBKDF2 password and creates a short-lived access token plus opaque refresh session.
- `POST /api/v1/auth/refresh` — atomically rotates a single-use refresh token.
- `POST /api/v1/auth/logout` — revokes the supplied refresh token.

Password hashes use PBKDF2-HMAC-SHA-256 with 310,000 iterations. Access tokens expire after 15 minutes. Refresh-token digests are stored in D1 with a 30-day expiry. Protected requests reload active user/organization state and current permissions from D1. Five failed attempts per email/IP key trigger a 15-minute lockout. The first administrator must be securely bootstrapped using `docs/garment-setup-auth-deployment.md`; no default password exists.

## Routes

- `GET /api/v1/health` — public process health only; it does not prove database connectivity.
- `GET|POST /api/v1/garment/buyers`
- `PATCH /api/v1/garment/buyers/{id}` — tenant-scoped buyer update with before/after audit.
- `GET|POST /api/v1/garment/styles`
- `PATCH /api/v1/garment/styles/{id}` — tenant-scoped style update with before/after audit.
- `GET|POST /api/v1/garment/orders`
- `GET /api/v1/garment/orders/{id}` — tenant-scoped order detail with lines and size breakdown.
- `PATCH /api/v1/garment/orders/{id}/status` — guarded order state transition with atomic audit insertion.

Protected routes require a signed HS256 JWT in the Authorization Bearer header. The token includes:
- `sub`: existing user ID in the same organization
- `organization_id`: tenant ID
- `iat` and `exp`: issued-at and expiration timestamps
- optional `branch_id`: branch context

Permissions are deliberately not trusted from token claims; current permissions are reloaded from D1 on every protected request.

Permission examples:
- `garment:buyers:read`, `garment:buyers:write`
- `garment:styles:read`, `garment:styles:write`
- `garment:orders:read`, `garment:orders:write`, `garment:orders:status`

The HMAC key is supplied at runtime as Worker secret `AUTH_SECRET`; never commit it. Password reset, invitations, user/role administration UI, and independent security review remain outstanding. Do not expose the API to real users until real D1 integration and release gates pass.

## Database binding

The Worker expects a Cloudflare D1 binding named `DB`. The existing Worker configuration currently only defines static assets; no D1 database is provisioned or bound by this commit. Before deploying this API:
1. Create a separate D1 database under the approved Cloudflare account.
2. Bind it to the Worker as `DB`.
3. Add `AUTH_SECRET` as a Worker secret.
4. Apply migrations `0001_initial.sql` and `0002_auth_sessions.sql`, then `seeders/0001_permissions.sql`.
5. Bootstrap the first administrator securely using `docs/garment-setup-auth-deployment.md`.
6. Verify the migration and API using a non-production test tenant first.

No production database was created or modified by this work.

## Test evidence

Run locally with Node.js 22:
```sh
npm run test:garment
```

GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46313267922

The API/auth suite now includes 24 passing tests, including buyer/style update validation, tenant isolation, and atomic before/after audit behavior. These API/auth tests use a mocked D1 interface; schema smoke tests use ephemeral SQLite. They do not constitute a real D1 integration or browser end-to-end test.

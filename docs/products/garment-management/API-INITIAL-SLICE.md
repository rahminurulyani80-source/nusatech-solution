# Garment API — initial backend slice

This document describes the first API slice committed on 30 November 2026. It is implementation in progress, not a production-ready release.

## Routes

- `GET /api/v1/health` — public process health only; it does not prove database connectivity.
- `GET|POST /api/v1/garment/buyers`
- `GET|POST /api/v1/garment/styles`
- `GET|POST /api/v1/garment/orders`

Protected routes require a signed HS256 JWT in the Authorization Bearer header. The token must include:
- `sub`: existing user ID in the same organization
- `organization_id`: tenant ID
- `exp`: expiration timestamp
- `permissions`: route-specific permission strings
- optional `branch_id`: branch ID belonging to the organization

Permission examples:
- `garment:buyers:read`, `garment:buyers:write`
- `garment:styles:read`, `garment:styles:write`
- `garment:orders:read`, `garment:orders:write`

The HMAC key is supplied at runtime as Worker secret `AUTH_SECRET`; never commit it. This repository slice does not yet include a login/token-issuance or password-reset flow. Do not expose the API to real users until identity provisioning, token issuance/rotation/revocation, rate limiting, and security review are implemented.

## Database binding

The Worker expects a Cloudflare D1 binding named `DB`. The existing Worker configuration currently only defines static assets; no D1 database is provisioned or bound by this commit. Before deploying this API:
1. Create a separate D1 database under the approved Cloudflare account.
2. Bind it to the Worker as `DB`.
3. Add `AUTH_SECRET` as a Worker secret.
4. Apply `apps/garment-management/migrations/0001_initial.sql` to that database.
5. Verify the migration and API using a non-production test tenant first.

No production database was created or modified by this work.

## Test evidence

Run locally with Node.js 22:
```sh
node --test tests/garment/api.test.mjs
```

GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46313267922

The seven passing tests cover health routing, missing/insufficient authorization, tenant-scoped buyer listing, buyer input validation/persistence invocation, and unknown routes. They use a mocked D1 interface; they do not constitute a real D1 integration or end-to-end test.

# Garment Management — local setup and authentication

## Current owner instruction

Garment Management must run locally/on-premises first. Do not create Cloudflare D1, deploy a Worker, provision hosted databases, or use cloud services for this application unless the owner explicitly changes this instruction.

The authoritative installation instructions are [Garment self-hosted installation](SELF-HOSTED-INSTALLATION.md). Follow that guide for Node.js requirements, local SQLite startup, persistent data location, first-administrator creation, and test commands.

## Local runtime configuration

- Runtime: Node.js 22.13+ with built-in `node:sqlite` (currently experimental; see acceptance limitations).
- Server: `apps/garment-management/src/local-server.js`.
- Frontend: `apps/garment-management/public/garment/`, served at `/garment/`.
- Database: on-disk SQLite at `var/garment/garment.sqlite` by default.
- Secret: `AUTH_SECRET`, at least 32 characters. Keep the same strong secret across restarts and store it outside Git in a password manager or protected environment configuration.
- Database migrations: `apps/garment-management/migrations/0001_initial.sql` through `0009_auth_token_version.sql`.
- Permission catalog: `apps/garment-management/seeders/0001_permissions.sql`.
- First administrator: `apps/garment-management/scripts/bootstrap-garment-admin.mjs`; password is read from stdin and stored only as a PBKDF2-HMAC-SHA-256 hash.

## Authentication behavior

- Password verification uses PBKDF2-HMAC-SHA-256 with 310,000 iterations.
- Access JWT lifetime: 15 minutes.
- Refresh token: opaque random token; only its SHA-256 digest is stored.
- Refresh rotates the session token; replay of the old token is rejected.
- Logout revokes the refresh session.
- Administrator password reset generates a one-time random temporary password, revokes the user's refresh sessions, and requires a password change at next login.
- Password reset and password change increment a per-user token version. Previously issued access tokens are rejected immediately, in addition to revoking refresh sessions.
- While a password change is required, protected business APIs are blocked. The user must verify the temporary/current password and set a different password of at least 12 characters; prior refresh sessions are revoked.
- User/organization active state and permissions are reloaded for protected API requests.
- Five failed login attempts for an email/IP key trigger a 15-minute lockout.
- No hardcoded default user or password is created.

## Required acceptance checks

Before any live company data is entered:
1. Pass `npm run test:garment`, `npm run test:garment:schema`, and `npm run test:garment:local`.
2. Complete browser E2E across all master and operational workflows.
3. Verify role-based least privilege and tenant isolation using separate organizations/users.
4. Complete independent security and accessibility review.
5. Verify fresh-clone installation on the actual target machine.
6. Complete and record backup/restore drill.
7. Replace or explicitly accept the experimental Node SQLite runtime only after technical review.

The project remains PROSES until all acceptance checks pass. Do not treat mocked D1 API tests, ephemeral schema tests, or a local Buyer smoke test as proof of complete operational readiness.

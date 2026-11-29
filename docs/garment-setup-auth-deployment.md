# Garment Management — setup, authentication, and deployment

## Status and security boundary
This application is under development. Do not use real customer data or expose it to production users until the deployment checklist and independent security review pass. The Worker API and frontend are committed, but a live D1 database has not been provisioned or bound. No Cloudflare resources or production data were changed by this implementation.

## Required Worker configuration
- D1 binding name: `DB`
- Worker secret: `AUTH_SECRET` — at least 32 random characters; generate with a password manager or `openssl rand -base64 48`.
- Static assets directory: `public`; app path: `/garment/`.
The current `wrangler.toml` has no D1 database ID. After creating an approved D1 database, add this binding to `wrangler.toml` with the actual ID returned by Cloudflare (do not use the placeholder):

```toml
[[d1_databases]]
binding = "DB"
database_name = "nusatech-garment-dev"
database_id = "<CLOUDFLARE_D1_DATABASE_ID>"
migrations_dir = "apps/garment-management/migrations"
```

Never commit credentials or secret values. The database ID is an identifier, not a password, but it must point to the correct approved account/database.

## Database initialization
Run migrations in order against a disposable D1 database first:
```sh
npx wrangler d1 migrations apply nusatech-garment-dev --remote
npx wrangler d1 execute nusatech-garment-dev --remote --file=apps/garment-management/seeders/0001_permissions.sql
```
Verify with `PRAGMA foreign_key_check;` and inspect required tables. These commands have not yet been run against a live database.

## One-time first administrator bootstrap
1. Run the following in a trusted Linux/macOS terminal. The shell hides the password prompt and pipes the password to the script through stdin. Use a unique password of at least 12 characters. Never paste the password or hash into chat or commit it:

   ```sh
   read -s -p "Admin password: " GARMENT_ADMIN_PASSWORD; echo
   printf '%s' "$GARMENT_ADMIN_PASSWORD" | node scripts/hash-garment-password.mjs
   unset GARMENT_ADMIN_PASSWORD
   ```
2. Generate unique UUIDs for organization, user, and role.
3. Insert organization, user, role, role_permissions, and user_roles records through an authorized D1 administrative session. Store the generated PBKDF2 hash in `users.password_hash`; never store plaintext.
4. Grant only needed permissions from `seeders/0001_permissions.sql`.
5. Confirm the user and organization are active, then sign in at `/garment/`.
6. Remove temporary provisioning material from shell history and secure workstation files.

SQL template (replace every placeholder; execute only after migration and permission seeder):
```sql
INSERT INTO organizations (id, name, code) VALUES ('<ORG_UUID>', '<ORGANIZATION_NAME>', '<UNIQUE_ORG_CODE>');
INSERT INTO users (id, organization_id, email, full_name, password_hash)
VALUES ('<USER_UUID>', '<ORG_UUID>', '<ADMIN_EMAIL>', '<ADMIN_NAME>', '<PBKDF2_HASH>');
INSERT INTO roles (id, organization_id, code, name, is_system)
VALUES ('<ROLE_UUID>', '<ORG_UUID>', 'ORG_ADMIN', 'Organization Administrator', 1);
INSERT INTO user_roles (organization_id, user_id, role_id)
VALUES ('<ORG_UUID>', '<USER_UUID>', '<ROLE_UUID>');
INSERT INTO role_permissions (organization_id, role_id, permission_code)
SELECT '<ORG_UUID>', '<ROLE_UUID>', code FROM permissions WHERE code IN (
  'garment:buyers:read', 'garment:buyers:write',
  'garment:styles:read', 'garment:styles:write',
  'garment:orders:read', 'garment:orders:write', 'garment:orders:status'
);
```

The bootstrap administrator needs `garment:orders:status` to perform the order status workflow in the current UI. The permission is included explicitly above; without it, order detail/status actions return 403.

No hardcoded default account or password is created.

## Authentication behavior
- Password verification uses PBKDF2-HMAC-SHA-256 (310,000 iterations).
- Access JWT lifetime: 15 minutes.
- Refresh token: 256-bit opaque random value; only its SHA-256 digest is stored.
- Refresh endpoint rotates session token; logout revokes the supplied refresh token.
- User/organization active state and permissions are reloaded from D1 for every protected API request.
- Five failed login attempts from the same email/IP key trigger a 15-minute lockout.
- Access JWTs are stateless: logout revokes refresh capability, while an already-issued access JWT can remain usable until its short expiry. Disable the user to revoke access immediately.
- Frontend holds refresh token in sessionStorage. This does not protect against same-origin XSS; production needs reviewed CSP and preferably HttpOnly/Secure/SameSite cookie sessions.

## Frontend
Open `/garment/` after assets are deployed. Current slice supports login, buyer/style lists and creation, and basic customer order creation. Editing/archive, order detail/status workflows, richer production planning, and full accessibility review remain outstanding.

## Validation and outstanding work
API unit tests use a mocked D1 interface; schema smoke tests use ephemeral SQLite. Still required: real D1 integration tests, live disposable migration verification, concurrent refresh rotation tests, rate-limit behavior tests, XSS/CSRF/CSP review, accessibility tests, fresh-install E2E, backup/restore drill, and independent QA sign-off.

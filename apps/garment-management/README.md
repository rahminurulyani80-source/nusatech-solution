# Garment Management

**Application:** Garment Management  
**Repository folder:** `apps/garment-management/`  
**Delivery mode:** local / self-hosted first; no Cloudflare or cloud runtime.

## Application layout

- `src/` — API, authentication, application entry point, local HTTP + SQLite server.
- `public/garment/` — browser UI, styles and frontend JavaScript.
- `migrations/` — ordered SQLite schema migrations.
- `seeders/` — permission catalog seed.
- `scripts/` — administrator bootstrap, password utility, database backup and restore.
- `tests/garment/` — API/auth tests, local SQLite integration, schema and frontend smoke checks.

## Run from repository root

Requires Node.js 22.13+.

```sh
export AUTH_SECRET="$(openssl rand -base64 48)"
npm run start:garment
```

Open `http://127.0.0.1:8787/garment/`. Persistent SQLite data defaults to `var/garment/garment.sqlite` outside the source folder. Keep secrets, database files and backups out of Git.

## Verification

```sh
npm run test:garment
npm run test:garment:schema
npm run test:garment:local
```

See `docs/SELF-HOSTED-INSTALLATION.md`, `docs/SETUP-AUTHENTICATION.md`, `docs/OPERATIONAL-WORKFLOWS.md`, and `docs/REQUIREMENTS.md`. The application remains **PROSES** until browser E2E and verification of user/role/password administration, independent security/accessibility review, clean-machine installation, backup/restore drill, and SQLite runtime review are complete.

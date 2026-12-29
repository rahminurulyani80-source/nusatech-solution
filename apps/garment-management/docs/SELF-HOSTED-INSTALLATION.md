# Garment Management — self-hosted installation (no cloud)

## Operating model

Garment Management can be run on a local workstation or an owner-managed Linux server. This mode does not use Cloudflare, D1, a hosted database, or any external runtime service. The application API runs in Node.js and stores persistent data in a local SQLite database at `var/garment/garment.sqlite` (override with `GARMENT_DATA_DIR`).

The SQLite database is a real on-disk database with foreign keys and WAL enabled. The local server applies migrations 0001–0009 once, records applied migration names, and seeds the permission catalog idempotently at startup.

## Requirements

- Node.js 22.13 or newer (the local runtime uses Node's built-in `node:sqlite` module. Official documentation classifies SQLite as Stability 1.1 (Active development) on Node 22 and Stability 1.2 (Release candidate) on Node 24/26; neither is Stability 2 Stable. The declared minimum still permits Node 22. Production use requires an explicit runtime/driver decision and supported-version testing).
- Python 3 only if running the existing schema smoke test.
- A Linux, macOS, or Windows terminal.
- No Cloudflare account, API token, cloud database, or paid service is needed.

## Install and run

From a fresh clone:

```sh
git clone https://github.com/rahminurulyani80-source/nusatech-solution.git
cd nusatech-solution
node --version
npm run start:garment
```

On first run, the server stops if `AUTH_SECRET` is missing or shorter than 32 characters. Generate a strong secret locally and export it before starting:

Linux/macOS:
```sh
export AUTH_SECRET="$(openssl rand -base64 48)"
npm run start:garment
```

PowerShell:
```powershell
$env:AUTH_SECRET = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
npm run start:garment
```

Open `http://127.0.0.1:8787/garment/`. After an administrator resets a user's password, the temporary password is shown once to the administrator and must be delivered to the user through a secure channel. The user is forced to set a new password at the next login before accessing business modules. The server binds to loopback by default. To allow other computers on a trusted LAN to connect, explicitly set `HOST=0.0.0.0`, set a strong secret, and restrict access with the host firewall/VPN. Do not expose the development server directly to the public internet.

Persistent data is stored under `var/garment/`. Back up the database only after stopping the server, or use SQLite's online backup mechanism. Never commit the database, passwords, auth secret, or customer data to GitHub.

## Create the first organization administrator

Start the server once so that the database, migrations, and permission catalog are initialized. Stop the server. Then securely pipe the administrator password to the bootstrap script; the password is read from stdin and is never written to the repository or printed:

Linux/macOS:
```sh
read -s -p "New administrator password: " GARMENT_ADMIN_PASSWORD; echo
printf '%s' "$GARMENT_ADMIN_PASSWORD" | npm run bootstrap:garment-admin -- CLEANVY "Organization Name" admin@example.com "Administrator Name"
unset GARMENT_ADMIN_PASSWORD
```

PowerShell:
```powershell
$secure = Read-Host "New administrator password" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $plain | npm run bootstrap:garment-admin -- CLEANVY "Organization Name" admin@example.com "Administrator Name"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Variable plain, secure
}
```

Use a unique password of at least 12 characters. The bootstrap creates one organization, one administrator user, an organization-admin role, and grants the current Garment permission catalog. It refuses duplicate organization codes/emails through database constraints. Restart the server and sign in at `/garment/`.

## Database backup and restore

Create a verified SQLite snapshot:

```sh
npm run backup:garment-db
```

By default the backup is written to `backups/garment/`. To restore to a new data directory (recommended for a drill), stop the application and run:

```sh
npm run restore:garment-db -- ./backups/garment/garment-YYYY-MM-DDTHH-MM-SS-sssZ.sqlite ./var/garment-restore
```

Start a test instance with `GARMENT_DATA_DIR=./var/garment-restore` and the same protected `AUTH_SECRET`, then verify login and the restored records. The restore utility refuses to overwrite an existing database unless `--replace` is explicitly supplied; stop the server before any replacement. Keep backup files outside Git and protect them as confidential company data.

## Local verification

```sh
npm run test:garment
npm run test:garment:schema
npm run test:garment:local
```

The local integration test starts the actual local HTTP server against a temporary on-disk SQLite database, checks the health endpoint and served frontend, verifies all nine migrations and permission seeds, and runs a foreign-key check. The temporary test database is removed afterward.

## Important acceptance boundary

This local runtime is a newly added deployment path and must pass GitHub Actions before it is considered verified. The existing mocked API tests and schema smoke tests alone do not prove that the whole company workflow is ready for production. Before real operations, complete browser E2E for login, master data, purchase orders and receiving, BOM, customer orders, production, stock, QC, packing and shipment; test user/role administration, backups and restore; and complete independent security review. Use a backup and a non-production test organization first. Do not enter real production data until those checks pass.

## Architecture

- UI: `apps/garment-management/public/garment/`
- API entry: `src/index.js`, `src/garment-api.js`, `src/garment-auth.js`
- Local HTTP + SQLite D1-compatible adapter: `apps/garment-management/src/local-server.js`
- Local DB: `var/garment/garment.sqlite`
- Schema: `apps/garment-management/migrations/0001_initial.sql` through `0009_auth_token_version.sql`
- Permissions: `apps/garment-management/seeders/0001_permissions.sql`
- First administrator: `apps/garment-management/scripts/bootstrap-garment-admin.mjs`

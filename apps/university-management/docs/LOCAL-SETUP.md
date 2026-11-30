# University Management — local setup (foundation stage)

## Requirements
- Node.js 22.13 or later.
- No cloud account or external database is required.
- Keep the data directory on a protected local disk with restricted OS permissions.

## Start the current foundation
From the repository root:

```sh
npm run start:university
```

The current local runtime creates the dedicated SQLite file at `var/university/university.sqlite`, applies migration 0001 and seeds the permission catalog. It listens on `127.0.0.1:8788` by default. Open `http://127.0.0.1:8788/`; check `http://127.0.0.1:8788/api/health` for migration status.

To use a separate local data directory or port:

```sh
UMS_DATA_DIR=/secure/local/path PORT=8788 npm run start:university
```

Do not set HOST to a public interface. A campus-LAN deployment needs an institution-approved firewall/VPN and security review first.

## Current limitations
This is a foundation build only. Authentication, first-admin provisioning, business APIs, student-facing workflows, document handling, backup/restore scripts and operational hardening are not implemented yet. The current health endpoint is not an authentication endpoint. Do not enter real student, employee, financial or confidential data. The schema smoke test is configured in CI but must be observed passing before the schema is considered verified.

## Test
```sh
npm run test:university
```

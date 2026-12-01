# Local installation — University Management

## Requirements
- Node.js 22.13 or later (the current runtime uses Node's built-in `node:sqlite` API).
- A local filesystem directory with restricted access for the SQLite database.
- No Cloudflare account, cloud database, paid service, or external runtime is required.

## 1. Get the source

From the repository root:

```sh
git clone https://github.com/rahminurulyani80-source/nusatech-solution.git
cd nusatech-solution
node --version
```

## 2. Initialize the local database

Start the server once. It creates `var/university/university.sqlite`, applies ordered SQL migrations, and seeds permission definitions.

```sh
npm run start:university
```

The default listener is `127.0.0.1:8788`. Check `http://127.0.0.1:8788/api/health`, then stop the server with Ctrl+C. The default database path is `var/university/university.sqlite` under the repository root.

To use another local data directory, set `UMS_DATA_DIR` consistently for both the server and bootstrap command.

## 3. Create the first university administrator

Set these environment variables in a private terminal. Do not put the password in shell history, scripts, or source control.

```sh
export UMS_ADMIN_INSTITUTION_CODE="UNIV01"
export UMS_ADMIN_INSTITUTION_NAME="Nama Universitas"
export UMS_ADMIN_EMAIL="admin@example.ac.id"
export UMS_ADMIN_NAME="Administrator Universitas"
read -s -p "Password administrator: " UMS_ADMIN_PASSWORD
export UMS_ADMIN_PASSWORD
printf '\n'
npm run bootstrap:university-admin
unset UMS_ADMIN_PASSWORD
```

The password must be at least 14 characters. The bootstrap refuses to overwrite an existing institution. It creates the institution, administrator account, university-admin role, and grants the current seeded permissions.

## 4. Run the application

```sh
npm run start:university
```

Open `http://127.0.0.1:8788/`. Sign in using the institution code, administrator email, and password. Users with `ums:users:manage` can list users, create accounts with existing roles and campus scopes, and disable accounts (which revokes active sessions). Users with `ums:students:read` or `ums:students:write` can view student profiles and guardians; write permission enables profile edits, guardian maintenance and audited status changes. Users with offering-management and user-management permissions can assign active attendance-capable accounts as lecturers; the server validates campus access and timetable conflicts. Users with `ums:reports:read` can view permitted operational summary metrics; finance figures additionally require `ums:finance:read`. Users with `ums:audit:read` can view recent audit activity within their granted campus scope. CSV student exports require report-read plus student-read/write permissions; invoice exports require report-read and finance-read. Both exports enforce campus scope and neutralize spreadsheet formula cells. The login session uses an HttpOnly, SameSite=Strict cookie; logout requires a CSRF token.

## 5. Run automated tests

```sh
npm run test:university
```

The automated suite uses temporary on-disk SQLite databases and covers institution-scoped authentication/session/CSRF, role and user permissions, campus/tenant boundaries, admissions and applicant-to-student conversion, private applicant documents, student profiles and guardians, course prerequisites and registration, lecturer assignment and timetable conflicts, class attendance, assessments and grade approval/locking, finance invoices/payments/reversals, transcript and graduation eligibility, first-admin bootstrap, schema migrations, and backup/restore integrity. On the verified commit `b055ffb50ae20bb511fd79be762eb5ca7a6807ce`, GitHub Actions reported 4 test groups passed and 0 failed. This is automated integration coverage, not browser E2E or production acceptance.

## Operational safety

- Keep the listener on loopback. Do not expose port 8788 directly to the public internet.
- Use institution-managed VPN/firewall and HTTPS reverse proxy only after a separate deployment/security review.
- Restrict filesystem permissions on `var/university`; back up the database only when the application is stopped or using a verified SQLite backup procedure.
- No owner-machine backup/restore drill, password recovery delivery, complete role/campus authorization review, admission-to-graduation browser E2E, or independent production security review is claimed complete yet.
- Do not enter real student, employee, financial, or confidential data until all acceptance gates in [REQUIREMENTS.md](REQUIREMENTS.md) have passed.

## 6. Local database backup and restore

**Stop the University Management server before running either command.** This ensures the SQLite database is closed and no concurrent writes occur.

Create a verified backup:

```sh
npm run backup:university-db
```

An optional absolute destination path can be supplied:

```sh
npm run backup:university-db -- /path/to/secure-backups/university.sqlite
```

Restore from a verified backup:

```sh
npm run restore:university-db -- /path/to/secure-backups/university.sqlite
```

Restore validates SQLite integrity and foreign keys before replacing the database. If a current database exists, a pre-restore safety copy is retained beside it. Store backups encrypted and access-controlled according to the institution's retention policy. A successful script run is not a substitute for a scheduled restore drill on the institution's actual hardware.

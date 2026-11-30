# University Management

University Management is the active next product in the Nusatech portfolio. Development is local/on-premises first; source, schema, tests and documentation stay in this repository. No cloud deployment or production data is in scope.

## Product scope
A multi-campus university information system covering admissions, student records, academic structure, course catalog, semester planning, course registration, class schedules, attendance, assessment/grades, tuition invoices/payments, academic transcripts, graduation clearance and operational reporting. Library, dormitory, research/thesis and alumni workflows are later extensions.

## Current status
**PROSES — core API foundation and initial administration UI. NOT production-ready.**

Implemented in the repository:
- Institution-scoped relational schema with composite foreign keys for cross-institution integrity.
- Academic structure, admissions, students, courses, semesters, offerings, enrollment, attendance, grades, invoices, payments and audit-log base tables.
- Ordered schema migrations and deterministic permission seeding.
- Local SQLite server, health endpoint, responsive sign-in screen, scrypt password verification, HttpOnly session cookie, CSRF-protected logout, and first-administrator bootstrap.
- Automated schema and authentication lifecycle tests plus GitHub Actions workflow.

Still required before operational use:
- Independent authorization and tenant/campus-scope verification for every business API.
- Complete CRUD and transaction-safe business workflows for all MVP modules.
- Password recovery delivery, full role/session administration, MFA policy and independent security review.
- Browser E2E across admissions through graduation and finance reconciliation.
- Verified clean-machine installation and database backup/restore drill.
- Accessibility, privacy/retention, performance and operational acceptance.

## Runtime
- Node.js 22.13+ with built-in `node:sqlite`.
- SQLite database stored locally at `var/university/university.sqlite` by default.
- Default listener is loopback `127.0.0.1:8788`.
- Secrets supplied through environment variables; never commit secrets or real student data.
- Never expose the local server publicly or use real records before all acceptance gates pass.

## Start and test

See [Local installation](docs/LOCAL-INSTALLATION.md) for administrator bootstrap and database backup/restore.

```sh
npm run start:university
npm run test:university
npm run backup:university-db
npm run restore:university-db -- /path/to/backup.sqlite
```

See [Requirements and acceptance criteria](docs/REQUIREMENTS.md) and [Implementation status](docs/IMPLEMENTATION-STATUS.md). University Management remains **PROSES** until every required workflow, security boundary, automated test, clean installation and backup/restore check is evidenced.

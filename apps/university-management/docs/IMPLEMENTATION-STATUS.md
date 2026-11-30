# University Management — implementation status

Updated: 2026-11-30

## Verified repository implementation

- [x] Local-first application layout under `apps/university-management/`.
- [x] Initial relational schema with institution-scoped composite foreign keys for core academic and financial entities.
- [x] Ordered migrations: core schema, authentication sessions/campus grants, and admission document metadata.
- [x] Deterministic permission seeder.
- [x] Local Node.js + SQLite server and health endpoint.
- [x] Scrypt password verification and first university administrator bootstrap.
- [x] HttpOnly/SameSite session cookie, session replacement on new login, CSRF-protected logout, and basic in-memory login throttling.
- [x] Permission-checked campus and academic structure APIs for campuses, faculties, departments, and study programs.
- [x] Admission application submission, scoped listing, acceptance/rejection decision, and accepted-applicant conversion to student.
- [x] Academic year/semester creation and validation, course catalog, and prerequisite relationship APIs.
- [x] Course offering creation/listing and class-session scheduling with initial room/lecturer overlap checks.
- [x] Scoped class attendance listing, recording and correction; active enrollment, campus scope and cancelled-session checks; audit entries for record/correction.
- [x] Student listing and course registration/add-drop APIs with prerequisite, registration-window, capacity and timetable validation.
- [x] Audit entries for campus/academic structure and admission mutations.
- [x] Responsive local sign-in and initial administration/admissions UI.
- [x] Automated test source for schema, auth/session lifecycle, tenant boundary, admissions, student conversion/listing, prerequisite-gated registration, attendance record/correction, and backup/restore.
- [x] Local database backup and restore scripts with integrity checks and pre-restore safety copy.
- [x] Local installation and operating guide; local database paths excluded from Git.

## Latest automated verification — 2026-11-30

- Commit: `d9407d1288a0bb02fb91bf92fd41043997856b54`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46430325133 — completed / success.
- Job: `schema-and-runtime`; command: `npm run test:university`.
- Runner: GitHub-hosted Ubuntu 26.04, Node.js 22.23.5.
- Test result: 3 passed, 0 failed. Coverage includes institution-scoped auth/session/CSRF, admissions decision and applicant-to-student conversion, student listing, prerequisite enforcement and registration, attendance listing/recording/correction, backup/restore integrity, and core schema migration.
- Fixes included a synchronous SQLite transaction helper using `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`, correction of the student-list name projection, and correction of prerequisite-test fixture ordering.
- This is a green baseline test run, not completion of the full MVP or independent acceptance.

## Not yet verified

- [x] GitHub Actions workflow passed on current main commit; evidence recorded below.
- [x] Automated test suite passed on a clean GitHub runner with Node.js 22.23.5. Owner-machine installation is still pending.
- [ ] Perform a real backup/restore drill on the owner's machine.
- [ ] Complete independent security review, accessibility review, and privacy/retention policy.

## Remaining MVP development

- [ ] Complete user, role, permission, campus-grant administration and enforce scopes on every business endpoint.
- [ ] Applicant document upload, private file storage, checklist review and decision history.
- [ ] Student profile maintenance, guardian records, status transitions and student portal.
- [ ] Curriculum management, lecturer/staff records, prerequisite completion enforcement and cycle prevention.
- [ ] Full timetable management, lecturer assignment UI, and comprehensive capacity/schedule conflict tests.
- [ ] Student self-service registration, approval policies, waitlists, and broader concurrency/edge-case tests for registration.
- [x] Initial class-session scheduling and scoped attendance recording/correction. Full lecturer attendance workflow, attendance policies and browser E2E remain pending.
- [ ] Assessment, grade submission, approval/locking, correction history and transcript calculation.
- [ ] Fee structures, invoice lines, payment allocation, outstanding balance, refund/reversal and reconciliation.
- [ ] Graduation eligibility and clearance.
- [ ] Dashboards, scoped CSV/PDF exports, operational logs and backup retention automation.
- [ ] Password recovery workflow, stronger persistent rate limiting, session revocation controls and further hardening.

## Release decision

**PROSES — NOT PRODUCTION READY.** The current implementation is an early functional foundation, not a complete University Management System. Do not import real student or financial records, expose the local server publicly, or mark the application DONE until every acceptance item in [REQUIREMENTS.md](REQUIREMENTS.md) is tested and evidenced.

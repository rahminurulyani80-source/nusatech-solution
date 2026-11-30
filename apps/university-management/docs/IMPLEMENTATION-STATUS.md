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
- [x] Student listing and course registration/add-drop APIs with prerequisite, registration-window, capacity and timetable validation.
- [x] Audit entries for campus/academic structure and admission mutations.
- [x] Responsive local sign-in and initial administration/admissions UI.
- [x] Automated test source for schema, auth/session lifecycle, tenant boundary, admissions, and backup/restore.
- [x] Local database backup and restore scripts with integrity checks and pre-restore safety copy.
- [x] Local installation and operating guide; local database paths excluded from Git.

## Not yet verified

- [ ] Execute the full GitHub Actions workflow and record a green result for the current main branch.
- [ ] Run tests on a clean local Node.js 22.13+ installation.
- [ ] Perform a real backup/restore drill on the owner's machine.
- [ ] Complete independent security review, accessibility review, and privacy/retention policy.

## Remaining MVP development

- [ ] Complete user, role, permission, campus-grant administration and enforce scopes on every business endpoint.
- [ ] Applicant document upload, private file storage, checklist review and decision history.
- [ ] Student profile maintenance, guardian records, status transitions and student portal.
- [ ] Curriculum management, lecturer/staff records, prerequisite completion enforcement and cycle prevention.
- [ ] Full timetable management, lecturer assignment UI, and comprehensive capacity/schedule conflict tests.
- [ ] Student self-service registration, approval policies, waitlists, and broader concurrency/edge-case tests for registration.
- [ ] Class sessions and attendance recording/correction.
- [ ] Assessment, grade submission, approval/locking, correction history and transcript calculation.
- [ ] Fee structures, invoice lines, payment allocation, outstanding balance, refund/reversal and reconciliation.
- [ ] Graduation eligibility and clearance.
- [ ] Dashboards, scoped CSV/PDF exports, operational logs and backup retention automation.
- [ ] Password recovery workflow, stronger persistent rate limiting, session revocation controls and further hardening.

## Release decision

**PROSES — NOT PRODUCTION READY.** The current implementation is an early functional foundation, not a complete University Management System. Do not import real student or financial records, expose the local server publicly, or mark the application DONE until every acceptance item in [REQUIREMENTS.md](REQUIREMENTS.md) is tested and evidenced.

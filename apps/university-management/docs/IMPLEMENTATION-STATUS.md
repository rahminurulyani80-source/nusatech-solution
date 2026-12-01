# University Management — implementation status

## Latest verification update — 2026-12-01

- Current verified source commit: `b055ffb50ae20bb511fd79be762eb5ca7a6807ce`.
- Fixed the lecturer-assignment integration fixture: after asserting role permission replacement, the test restores `ums:attendance:read` before creating the lecturer account. The server's rejection of an account without lecturer attendance permission remains unchanged.
- University Management workflow: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46585914555 — completed / success. Result: 4 tests passed, 0 failed.
- Schema/runtime workflow: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46585914599 — completed / success. JavaScript syntax checks and schema/permission/migration smoke tests passed.
- This verifies the current automated suite and schema/runtime checks only. It does not satisfy browser E2E, clean-machine owner installation, independent security/accessibility review, privacy/retention policy, or the complete MVP acceptance criteria. Release remains **PROSES — NOT PRODUCTION READY**.


Updated: 2026-12-01

## Verified repository implementation

- [x] Local-first application layout under `apps/university-management/`.
- [x] Initial relational schema with institution-scoped composite foreign keys for core academic and financial entities.
- [x] Ordered migrations: core schema, authentication sessions/campus grants, admission document metadata, student profiles/guardians, and persistent login throttling.
- [x] Deterministic permission seeder.
- [x] Local Node.js + SQLite server and health endpoint.
- [x] Scrypt password verification and first university administrator bootstrap.
- [x] Institution-scoped user/role APIs: role creation and permission assignment with escalation checks, user creation with role/campus grants, status changes and session revocation.
- [x] Student profile maintenance, guardian contact records, primary guardian handling and audited student status transitions.
- [x] HttpOnly/SameSite session cookie, session replacement on new login, CSRF-protected logout, and database-backed persistent login throttling (15-minute lock after five failures).
- [x] Permission-checked campus and academic structure APIs for campuses, faculties, departments, and study programs.
- [x] Admission application submission, scoped listing, acceptance/rejection decision, and accepted-applicant conversion to student.
- [x] Private applicant document upload with MIME/signature/size validation, generated storage keys outside public web root, scoped metadata/download, review status and audit.
- [x] Academic year/semester creation and validation, course catalog, and prerequisite relationship APIs.
- [x] Course offering creation/listing, scoped lecturer assignment and class-session scheduling with room/lecturer overlap checks.
- [x] Course prerequisite completion enforcement and recursive cycle prevention.
- [x] Scoped class attendance listing, recording and correction; active enrollment, campus scope and cancelled-session checks; audit entries for record/correction.
- [x] Assessment creation with transactional 100% weight cap; grade entry, submission, approval and locking with campus checks and audit history.
- [x] Fee structures, invoice lines with server-calculated totals, posted payment allocations, invoice balance/status recalculation, payment reversal with reason and audit.
- [x] Weighted transcript calculation from approved/locked grades; graduation clearance tracking, credit/balance/clearance eligibility checks and audited graduation approval.
- [x] Student listing and course registration/add-drop APIs with prerequisite, registration-window, capacity and timetable validation.
- [x] Audit entries for campus/academic structure and admission mutations.
- [x] Permission-checked dashboard summary and audit-log read APIs with institution/campus scoping.
- [x] Campus-scoped student and invoice CSV exports with permission gates, quoted cells and spreadsheet-formula neutralization.
- [x] Responsive local sign-in and initial administration/admissions UI, including scoped user listing, account creation with role/campus assignment, account disable/session revocation, student profile editing, guardian management, audited student status changes, lecturer assignment, operational dashboard, recent audit activity and permission-gated CSV exports.
- [x] Automated test source for schema, auth/session lifecycle, tenant boundary, admissions, student conversion/listing, prerequisite-gated registration, attendance record/correction, assessment weight limits, grade approval/locking, fee structures, invoice/payment allocation, reversal and balance recalculation, weighted transcript, graduation clearance/eligibility/approval, fresh first-admin bootstrap, and backup/restore.
- [x] Local database backup and restore scripts with integrity checks and pre-restore safety copy.
- [x] Local installation and operating guide; local database paths excluded from Git.

## Latest automated verification — 2026-12-01

- Commit: `8a43dce5252bb4010e356954cee44d227dd7a3f0`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46503752079 — completed / success.
- Added tests proving administrators can read dashboard/audit data and export student/invoice CSV, while a lower-privilege campus viewer receives HTTP 403 for these endpoints.
- CSV exports are limited by institution and campus scope; finance export requires `ums:finance:read`, student export requires student-read/write, and cells beginning with spreadsheet formula characters are neutralized.

- Commit: `4180c5e308c78244316563b6d09629eaa7e28e63`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46503392991 — completed / success.
- Added integration assertions for dashboard metrics, audit-log retrieval and HTTP 403 enforcement for users without report/audit permissions.
- Dashboard finance figures are returned only to users with `ums:finance:read`; audit records are limited to the institution and granted campus scope.

- Commit: `f59d63913ed473e4cd81d1cf1f8b02e614d028a7`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46503034866 — completed / success.
- Added lecturer assignment UI for offering managers with user-management permission. Candidate accounts are filtered by active status and attendance-capable role permissions; server still validates lecturer permission, campus access and schedule conflicts.

- Commit: `1af9923631a883bdc4f05a1000e05dc22c6373ca`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46502847000 — completed / success.
- Added student profile, guardian and student-status administration UI. Access is gated by `ums:students:read` / `ums:students:write`; server-side tenant and campus scope checks remain authoritative.
- Fixed permission restoration when an existing login session is resumed after page reload, so authorized administration panels remain visible only to users with their server-issued permissions.

- Commit: `4fa8034c8f2faf3870ff316f140ab3a79939eca0`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46501069648 — completed / success.
- CI now runs `node --check` on both the local server and browser application JavaScript before the University integration suite.
- Initial user administration UI added: role/campus-scoped user list, account creation, and disable action. API authorization remains server-side.

## Previous automated verification — 2026-12-01

- Commit: `3a4c790caa0b431d272902c486b5bb77cc12efe5`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46500784845 — completed / success.
- Added persistent database-backed login throttling and an automated test proving five failed attempts trigger HTTP 429 with a 15-minute retry window.

## Previous automated verification — 2026-11-30

- Commit: `938b5c08cccdd0dff4e8efba3d636a47a4eb905b`.
- GitHub Actions run: https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46433347551 — completed / success.
- Job: `schema-and-runtime`; command: `npm run test:university`.
- Runner: GitHub-hosted Ubuntu 26.04, Node.js 22.23.5.
- Test result: 4 passed, 0 failed. Coverage includes institution-scoped auth/session/CSRF, admissions decision and applicant-to-student conversion, student listing, prerequisite enforcement and registration, attendance listing/recording/correction, assessment weight-cap enforcement, grade submission/approval/locking, fee structures, invoice/payment allocation, reversal and balance recalculation, weighted transcript, graduation clearance/eligibility/approval, fresh first-administrator bootstrap, scoped user/role creation, permission boundary, disabled-user session revocation, private applicant document upload/download/review, student profile/guardian/status workflows, prerequisite cycle prevention, lecturer assignment/timetable conflict, backup/restore integrity, and core schema migration.
- Fixes included a synchronous SQLite transaction helper using `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`, correction of the student-list name projection, and correction of prerequisite-test fixture ordering.
- This is a green baseline test run, not completion of the full MVP or independent acceptance.

## Not yet verified

- [x] GitHub Actions workflow passed on current main commit; evidence recorded below.
- [x] Automated test suite passed on a clean GitHub runner with Node.js 22.23.5. Owner-machine installation is still pending.
- [ ] Perform a real backup/restore drill on the owner's machine.
- [ ] Complete independent security review, accessibility review, and privacy/retention policy.

## Remaining MVP development

- [x] Initial institution-scoped user/role/permission/campus-grant administration APIs, permission-escalation checks and session revocation.
- [ ] Complete administration UI (role lifecycle, session administration) and independent proof of campus/tenant enforcement across every business endpoint.
- [x] Initial user administration UI for listing, creation with role/campus assignment, and account disable/session revocation.
- [x] Private applicant document upload/download with generated storage keys, MIME/signature/size validation, scoped access and audit-backed review status.
- [ ] Configurable document checklist rules and complete admission decision history UI.
- [x] Initial student profile editing, guardian creation/activation and audited student status-change UI. Student self-service portal and consent/privacy controls remain pending.
- [x] Prerequisite completion enforcement and recursive cycle prevention.
- [ ] Full curriculum management and lecturer/staff records/assignment UI.
- [x] Scoped lecturer assignment API and lecturer/room timetable conflict checks with integration coverage.
- [x] Initial lecturer assignment UI with active attendance-capable account filtering and server-side campus/conflict validation. Comprehensive capacity/schedule concurrency tests remain pending.
- [ ] Student self-service registration, approval policies, waitlists, and broader concurrency/edge-case tests for registration.
- [x] Initial class-session scheduling and scoped attendance recording/correction. Full lecturer attendance workflow, attendance policies and browser E2E remain pending.
- [x] Initial assessment creation, grade entry/submission/approval/locking, transactional weight cap and audit history. Post-lock correction workflow and transcript calculation remain pending.
- [x] Fee structures, invoice lines, payment allocation, outstanding balance and audited payment reversal. Refund workflow and bank/payment reconciliation remain pending.
- [x] Initial graduation clearance tracking, eligibility checks (completed credits, final grades, outstanding balance and clearances) and audited graduation approval. Configurable graduation policies and browser E2E remain pending.
- [x] Initial scoped dashboard and recent audit-log panel/API; finance metrics are permission-gated and audit reads are campus-scoped. Scoped CSV/PDF exports, fuller operational logs and backup retention automation remain pending.
- [ ] Password recovery workflow, administrator session management UI, session revocation controls and further hardening.
- [x] Persistent database-backed login rate limiting; five failed attempts trigger a 15-minute lock and return HTTP 429.

## Release decision

**PROSES — NOT PRODUCTION READY.** The current implementation is an early functional foundation, not a complete University Management System. Do not import real student or financial records, expose the local server publicly, or mark the application DONE until every acceptance item in [REQUIREMENTS.md](REQUIREMENTS.md) is tested and evidenced.

## Changes added after the last recorded verification — 2026-12-01

- Added migration `0003_session_auth_version.sql` and bound each login session to the account's authentication version. Changing that version invalidates sessions created under the previous version.
- Added `POST /api/auth/change-password`: verifies the current password, enforces a 14–256 character new password, stores a fresh scrypt hash, clears the forced-change flag, increments the authentication version, revokes all sessions, and records an audit event.
- Added integration-test assertions for incorrect current password, short new password, successful password change, old-password rejection, new-password login, and session revocation.
- Added an account-panel password-change form and connected it to the API.
- Added a dedicated GitHub Actions workflow at `.github/workflows/university-ci.yml` to run `npm run test:university` for University changes.
- **Verification status:** source commits are present, but the new workflow/test result has not yet been confirmed. Do not treat these changes as test-passed until a run is observed.

- Added scoped administrator session listing and revocation API at `/api/users/:id/sessions`; it returns session metadata only (never tokens), enforces campus scope, blocks self-revocation through this endpoint, increments the target account authentication version, and writes an audit event.
- Added a “Cabut sesi” action to the user administration panel and integration assertions for listing sessions, blocking self-revocation, revoking another user's session, and verifying the revoked cookie is rejected.
- These latest session-management changes are committed but still await an observed CI execution; production readiness remains unchanged.


## Administration UI extension — 2026-12-01

- Added role administration controls to the local workspace: list existing roles, create institution-scoped roles, inspect the available permission catalog, and replace a role's permission set.
- The UI labels each permission with its server-provided description; server-side permission checks and escalation protection remain authoritative.
- The protected `UNIVERSITY_ADMIN` role cannot have its permissions changed through the existing API. New roles cannot receive permissions the acting administrator does not possess.
- Added integration assertions that permission replacement persists and is reflected by the roles API.
- Browser interaction and full CI execution for these latest commits remain pending observation; do not mark this extension test-passed until CI evidence is available.

- Extended the user administration list with a session-inspection action. It displays session creation, last activity and expiry metadata only; session tokens are never exposed. Revocation refreshes the user list after success.
- Latest UI changes are committed; automated CI for the push commits and browser-level verification have not yet been observed.

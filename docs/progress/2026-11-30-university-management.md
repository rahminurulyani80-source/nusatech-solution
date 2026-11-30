# University Management — progress log (30 November 2026)

## Owner priority
On 30 November 2026 the owner explicitly changed execution priority to University Management first. Garment Management is paused at PROSES; its existing work is retained and must not be called DONE. University Management is now the active application. Keep all source, database schema, migrations, tests and docs in GitHub; no Cloudflare/cloud deployment or production data.

## Initial repository delivery
- Product requirements and MVP acceptance criteria: admissions, student lifecycle, academic structure, course offerings and registration, attendance, grades/transcripts, invoices/payments, graduation clearance, dashboards and exports.
- Architecture baseline: dedicated local SQLite database, institution/campus isolation, API-side authorization, append-only audit and transactionally safe registration/finance workflows.
- Migration 0001 establishes institutions, campuses, faculties, departments, programs, academic years/semesters, users/roles/permissions, applicants/students, courses/prerequisites/offerings, enrollments, class sessions/attendance, assessments/grades, invoices/payments/allocations and audit logs. Composite institution-scoped foreign keys are used for cross-entity references.
- Permission catalog seeded for core university administration, admissions, student, academic, attendance, grades, finance and reporting capabilities.
- Local Node.js runtime shell creates a dedicated SQLite database, applies migration 0001 and seeds permissions; exposes a health endpoint and serves the initial responsive product shell. Non-health API routes intentionally return 501 until implemented.
- Schema smoke test source and GitHub Actions workflow are added. Local setup guide documents loopback-only startup and current limitations.

## Key commits
- Requirements: 08c50fe102ff8bcc9c99e54dc6dc2a0bd267e199
- MVP requirements: a66c38789ac9c408b96c5458a40fd2a9ac7bf411
- Architecture: 6903d91d5ae9e7409e92b4089a15f927729a3a2d
- Core schema: 77161bbc9c73fe1beb5cb45c980befb591fc4bc0
- Permission seed: fd8b4512aa86d55565c2b9dbeb55c4c795e4683a
- Runtime: f2320488ba43d11d46b968d7dac3b240c2e20306
- UI foundation: f18bffd033bc8abcc9f91ca930b58b2ab19fb775, c1204070cbeb3c812074968910a6d3e7318837c0, fa6fe5b1329fee1e7320b134e8e1509b25d0a30a
- Schema test: 6e853868b4452e551728f883ba1bf99d462e29d6
- Package scripts: 08dac25038b1724e110840b9c2a8971eadef04db
- CI workflow: effa43ce0a5a60f6b1ceff2da9b2888d11aa7fe1
- Local setup guide: 4eb83eb3707cebb0b934882dd70d632b348666ca
- Portfolio activation: 742a8a76c3957991c7f312288edfbe2ddfa9236d

## Verification boundary
- Latest repository commit at time of this note: 4eb83eb3707cebb0b934882dd70d632b348666ca.
- Combined commit status lookup returned no checks. The new workflow is configured but no passing run has been verified yet.
- The schema test exists but has not yet been executed in this session. No claim is made that SQL migration, local server or browser tests pass.
- This is a foundation scaffold, not a usable student information system. Authentication, first-admin bootstrap, role enforcement, CRUD APIs, admission conversion, transactional course registration, attendance, grading, finance workflows, graduation clearance, backup/restore, full E2E and security review remain incomplete.

## Next execution order
1. Verify schema migration and runtime in GitHub Actions; correct any migration/test failures.
2. Implement secure authentication, first-institution/first-admin bootstrap, password/session lifecycle, institution/campus authorization and permission enforcement.
3. Implement institution/campus/academic-year/faculty/department/program/course CRUD.
4. Implement applicant admissions and approved applicant-to-student conversion with unique student number.
5. Implement course offerings and transactional registration checks (period, prerequisites, capacity and timetable).
6. Implement sessions/attendance, assessment/grade submission/approval/locking and transcript calculations.
7. Implement invoice issuance, payment allocation, reversals and reconciliation; then graduation clearance and reports.
8. Add API/local SQLite/browser E2E, clean install, backup/restore and security/accessibility review.
9. Do not start another application until University Management has met the full DONE gates unless the owner explicitly changes priority again.

**Status: University Management PROSES. Garment Management PROSES (paused). No app is promoted to DONE.**

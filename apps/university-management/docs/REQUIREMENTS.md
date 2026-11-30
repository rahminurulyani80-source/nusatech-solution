# University Management — requirements and acceptance criteria

## Product boundary
A self-hosted, multi-campus University Management System for one or more universities on a shared installation with strict institution isolation. Campus and academic unit scope must be enforced server-side. A UI filter is never an authorization boundary.

## Core roles
- System operator: installation, institution provisioning and platform-level operations only.
- University administrator: institution settings, campuses, academic years, faculties, departments, programs and delegated administrators.
- Registrar/admissions officer: applicant pipeline, admission decisions, student master records and enrollment administration.
- Academic affairs: courses, curriculum, offerings, lecturer assignment, class schedules, attendance policy and academic calendar.
- Lecturer: assigned offerings, class sessions, attendance, assessment and grade submission.
- Finance officer: fee structures, student invoices, receipts, payment allocation, refunds and finance reports.
- Student: own profile, registration, schedule, attendance summary, grades, invoices and payment history.
- Auditor: read-only, explicitly scoped audit and reports.

## Required MVP modules
1. Institution, campus and academic organization setup.
2. User accounts, roles, permissions, secure login/logout, password recovery and audit trail.
3. Applicant admission pipeline with application number, document checklist, review decision and conversion to student.
4. Student master data with immutable student number, program/cohort/status and campus scope.
5. Faculty, department, program, curriculum and course catalog with prerequisites and credit units.
6. Academic year/semester, course offerings, lecturer assignment, capacity and timetable conflict checks.
7. Course registration/add-drop with prerequisite, capacity, schedule clash and registration-window validation.
8. Class sessions and attendance by lecturer; corrections must be audited.
9. Assessments, grade submission, approval/locking, grade history and transcript calculation.
10. Tuition/fee invoices, payment receipts, allocations, outstanding balances and reversal/refund audit.
11. Graduation eligibility/clearance and transcript/academic report exports.
12. Dashboards and bounded CSV/PDF exports with institution/campus/role scoping.

## Data and security requirements
- Every institution-owned row carries institution_id; campus-specific rows also carry campus_id where applicable.
- Composite foreign keys or equivalent guarded queries prevent cross-institution references.
- Enforce uniqueness for institution code, student number, applicant application number, course code per institution, semester code per academic year, and registration per student/offering.
- Use prepared statements, server-side authorization, password hashing, session rotation/revocation, rate limiting, CSRF protection for cookie-authenticated flows, input validation and output encoding.
- Never expose passwords, password hashes, session secrets or private documents in API responses or audit payloads.
- Grade changes, attendance corrections, payment/refund actions, admission decisions and user/permission changes are auditable with actor, timestamp, entity and before/after metadata.
- Do not hard-delete posted academic or financial records; use status transitions and reversals.
- Define retention, consent, access and backup policy for personal/student records before production use.

## Workflow invariants
- An applicant becomes a student only after an authorized admission decision and receives one unique student number.
- A student may register only within the active registration period and only for offerings available to the student's program/cohort/campus; prerequisites, capacity and timetable conflicts are checked transactionally.
- Lecturer access is restricted to assigned offerings. Students can see only their own records.
- Grades are editable only before approval/locking by authorized roles. Corrections after lock require a reason, approval and audit history.
- Invoice balances are derived from posted charges, allocations and reversals; client-submitted totals are never trusted.
- A payment cannot be allocated beyond the remaining invoice balance unless an explicit overpayment/credit policy is implemented.
- Graduation clearance is based on approved academic completion and required administrative/finance clearance, not a manually typed status alone.

## Delivery and tests
- Ordered SQL migrations, deterministic permission seeders and reproducible first-admin bootstrap.
- Unit/API tests for validation, authorization, tenant isolation, workflow transitions and concurrency.
- Real local SQLite integration tests using a temporary on-disk database.
- Browser E2E across admissions → student → course registration → attendance → grades → invoice/payment → graduation clearance.
- Fresh-clone installation on a clean machine and verified backup/restore.
- Security, accessibility, migration forward/rollback, data export and operational documentation.

## Explicit exclusions until separately approved
No cloud database, Cloudflare provisioning, paid services, production deployment or import of real student data. Library, dormitory, research/thesis and alumni are later modules, not part of the initial MVP acceptance claim.

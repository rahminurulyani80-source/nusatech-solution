# LPK Management — scope and acceptance

## Functional scope
- LPK profile, branches, programs, competency units, instructors, assessors and schedules.
- Applicant registration, document checklist, selection, enrollment, cohort assignment and participant lifecycle.
- Attendance for every training session, participant and instructor; corrections are audited.
- Learning materials, assignments, practical assessments and progress.
- Exam question bank, MCQ/essay, timed attempts, auto/manual grading, remedial attempts and result publication.
- Competency assessment, certificate numbering/QR verification, expiry/revocation and graduate tracking.
- Finance: fees, invoices, receipts, scholarships and reconciliation.
- Reports: attendance, completion, exam pass rate, instructor workload and graduate outcomes.
- Roles: super admin, LPK admin, instructor, participant, assessor, finance officer.
- Audit, consent, retention, backup/restore and operations.

## Mandatory acceptance gates
- Persistent SQLite migrations, integrity and documented rollback.
- Role/object/LPK-boundary authorization tests for every business endpoint.
- Registration-to-graduation browser E2E with synthetic data.
- Exam timer, attempt ownership, duplicate/replay protection and scoring tested.
- Attendance uniqueness, correction audit and report reconciliation tested.
- Certificate uniqueness, verification and revocation tested.
- Security review: password hashing, CSRF, session expiry/revocation, rate limiting, validation, secure headers, uploads and least privilege.
- Accessibility, privacy/retention, performance.
- Fresh clone install and backup/restore drill.
- All source, migrations, tests, docs and evidence committed.
- Keep PROSES until every gate is evidenced; no partial implementation may be called DONE.

## Current boundary
Initial backend/UI foundation only. Use synthetic data and loopback access; not production-ready.
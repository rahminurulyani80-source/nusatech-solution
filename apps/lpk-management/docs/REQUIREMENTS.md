# LPK Management — scope and acceptance

## Functional scope

- Institution profile and branches, programs, competency units, instructors, assessors and schedules.
- Applicant registration, OTP verification, document checklist, selection, enrollment, cohort assignment and participant lifecycle.
- Attendance for training sessions, participants and instructors; audited corrections.
- Learning materials, assignments, submissions, grading and progress.
- MCQ/essay exam authoring, question-bank publication controls, timed attempts, auto/manual grading, remedial attempts and result publication.
- Competency assessment, assessor assignment, weighted rubrics, private evidence, certificate numbering/QR verification, expiry/revocation and graduate tracking.
- Finance: fees, invoices, partial/full payments, receipts, scholarships/discounts and reconciliation.
- Reports: attendance, completion, exam pass rate, instructor workload and graduate outcomes.
- Roles: super admin, LPK admin, instructor, participant, assessor and least-privilege finance officer.
- Audit, consent, privacy notice, retention, backup/restore and operations.
- Institution settings for public HTTPS URL and later-approved institution identity/logo/signature assets.

## Implemented baseline

The branch includes the functional modules above, private file storage and fail-closed malware-scan states, authentication/session controls, password recovery, OTP integration adapters, SQLite migrations, install/bootstrap and backup/restore scripts. The automated CI suite has passed, but this is evidence of automated checks only—not production acceptance.

## Mandatory release acceptance gates — open until evidenced

1. Configure real email and SMS/WhatsApp providers; verify delivery, provider outages, retries, expiry, cooldowns and rate limits in the deployment environment.
2. Install ClamAV on the target host, update signatures and verify clean/infected/indeterminate outcomes using EICAR.
3. Approve private-document preview rules, retention/deletion schedule, privacy contact and data-protection review.
4. Complete question-bank import/edit/versioning lifecycle, browser timer behavior, replay/race-condition tests and formal essay moderation acceptance.
5. Complete assessor calibration, evidence retention policy and real assessor workflow acceptance.
6. Complete the role × object × action authorization matrix across every endpoint, including finance least privilege, plus security/privacy/accessibility review.
7. Run browser E2E using synthetic data from applicant registration through admission, learning, attendance, exam, practical assessment, payment and certificate verification/revocation.
8. Verify clean-clone installation, migration rollback, backup integrity and an independent restore drill.
9. Configure production HTTPS/reverse proxy, secrets, monitoring, logging, backup schedule and operational runbook.
10. Obtain formal institution approval for institution name/address, canonical public HTTPS URL, logo, authorized signatory/signature/seal and certificate wording.

## Environment and release boundary

- Use synthetic data only until acceptance is complete.
- Keep the service bound to loopback; do not expose the development listener directly to the internet.
- CI success does not imply deployment readiness or institutional acceptance.
- Keep PR #6 Draft and unmerged until every mandatory gate has reproducible evidence and institutional acceptance.
- Keep official institution identity, logo, signature and seal blank/pending until formally approved.
- Do not mark the application DONE while any mandatory gate remains open.

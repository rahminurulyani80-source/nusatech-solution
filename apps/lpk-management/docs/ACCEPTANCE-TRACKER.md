# LPK Management — Acceptance Tracker

**Release status: IN PROGRESS — NOT production-ready.**  
**Branch:** `feature/lpk-management-mvp`  
**Pull request:** #6 (keep open and Draft until all gates below are evidenced).

This tracker separates implemented capabilities from release acceptance. A green CI run is necessary but does not establish production readiness.

## Verified baseline at 2026-12-03

- [x] Node.js 22 + SQLite application foundation and administrator bootstrap.
- [x] Session authentication, scrypt password hashing, CSRF validation and login throttling.
- [x] Program, participant, cohort, enrollment, instructor, training-session and attendance workflows.
- [x] MCQ and essay exams, timed attempts, automatic MCQ scoring and controlled manual essay grading.
- [x] Learning materials, assignments, submissions and grading.
- [x] Competency units, weighted rubrics, assessor assignment and outcomes.
- [x] Certificates, expiry-aware public verification, printing and revocation.
- [x] Invoices, partial/full payments, receipts and finance reconciliation.
- [x] Public application form, consent capture, admission decisions and private document storage/download controls.
- [x] Applicant email + SMS/WhatsApp OTP and application-status lookup implementation; live provider acceptance remains outstanding.
- [x] Password recovery implementation; live email-provider acceptance remains outstanding.
- [x] ClamAV adapter, fail-closed document quarantine and EICAR stub-based test coverage; real host scanner acceptance remains outstanding.
- [x] Finance Officer least-privilege implementation and scholarship/discount ledger rules with mandatory reason.
- [x] Institutional identity settings support HTTPS public URL, logo and signature uploads; official identity remains pending and must not be fabricated.
- [x] Latest verified LPK CI run #490 (GitHub Actions run ID 46995824906): SUCCESS. The job completed Node syntax checks for `src/server.js` and `scripts/bootstrap-admin.mjs`, then `npm run test:lpk` successfully. The preceding acceptance baseline reported 14 tests passed / 0 failed; retain the actual run logs as evidence for any expanded test-count claim.

## Outstanding release gates

| Gate | Required evidence | Status |
|---|---|---|
| Applicant verification | Real email + phone OTP delivery, expiry, attempts, resend cooldown, provider outage/failure and production secret configuration | IMPLEMENTED — PROVIDER ACCEPTANCE PENDING |
| Application tracking | Browser E2E for lookup using application number + matching email + phone, mismatch privacy and IP throttling | IMPLEMENTED — E2E ACCEPTANCE PENDING |
| Malware scanning | Install ClamAV on target host, update signatures, run clean and EICAR files through the real scanner; prove fail-closed behavior | IMPLEMENTED — HOST ACCEPTANCE PENDING |
| Private documents | Preview/download authorization matrix, MIME sniffing defenses, size limits, retention/deletion policy and audit verification | PARTIAL |
| Exams | Question-bank lifecycle, timer/replay boundary tests, essay moderation and remedial/retake acceptance | PARTIAL |
| Practical assessment | Evidence attachment upload/storage/review lifecycle, assessor calibration and rubric boundary/consistency tests | PARTIAL — EVIDENCE ATTACHMENTS NOT ACCEPTED |
| Finance | Broader finance audit, refund/void/adjustment boundaries and role isolation acceptance | PARTIAL |
| Authorization/security | Full role × object × action matrix, IDOR tests, rate limits, security headers, privacy and accessibility review | NOT DONE |
| Browser E2E | Registration → admission → learning → attendance → exams → practical assessment → payment → certificate journey | NOT DONE |
| Operations | Clean-clone installation, migration rollback, backup integrity, restore drill and documented recovery evidence | NOT DONE |
| Production | HTTPS/reverse-proxy configuration, secrets, monitoring and operational runbook | NOT DONE |
| Official identity | Approved institution name/address, public HTTPS URL, logo, authorized signatory/seal and certificate wording | WAITING FOR OFFICIAL APPROVAL |

## Mandatory safety and release rules

1. Do not use real participant data in development or acceptance fixtures; use synthetic data.
2. Never expose private document bytes or applicant personal data through public routes.
3. Malware scanning must be explicitly reported as unavailable until an actual scanner has run successfully; manual review is not a malware scan.
4. Do not render an institutional logo, signature, seal or official certificate wording before the institution supplies and approves them. Keep these fields/assets empty and identity status pending.
5. Do not enable public production registration until OTP, privacy-contact details, retention policy, malware scanning and security review have passed.
6. Keep PR #6 unmerged and in Draft until all applicable gates have test evidence and an authorized institution representative accepts the release.

## Next implementation order

1. Implement practical-assessment evidence attachments end-to-end (private storage, validation, authorization, audit trail, assessor review) and add integration tests.
2. Complete question-bank lifecycle and exam timer/replay boundary acceptance.
3. Complete the role × object × action authorization matrix and IDOR/security tests.
4. Finish private-document preview/retention/privacy controls and broader finance audit.
5. Add browser E2E for the complete applicant-to-certificate journey.
6. Run real email/SMS provider acceptance and real ClamAV host acceptance when deployment credentials and target host are available.
7. Complete clean-clone installation, migration rollback, backup/restore drills, production hardening and institutional acceptance.

Update this tracker only when code and reproducible evidence exist. Do not mark a gate complete based only on a plan, UI presence or a passing unrelated test.

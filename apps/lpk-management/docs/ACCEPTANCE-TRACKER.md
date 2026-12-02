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
- [x] Institutional identity settings exist; official identity remains pending and must not be fabricated.
- [x] CI for branch head reported successful: server syntax checks and 10 LPK tests.

## Outstanding release gates

| Gate | Required evidence | Status |
|---|---|---|
| Applicant verification | Email and phone OTP issue, expiry, attempt limits, replay prevention, resend cooldown and verified-state tests | NOT DONE |
| Application tracking | Applicant-safe status lookup with non-enumerating responses and authorization tests | NOT DONE |
| Malware scanning | Real scanner integration, fail-closed behavior, quarantine, timeout/error handling and EICAR/infected-file test evidence | NOT DONE |
| Private documents | Preview/download authorization matrix, MIME sniffing defenses, size limits, retention/deletion policy and audit verification | PARTIAL |
| Exams | Question-bank lifecycle, retake/remedial policy, timer boundary, duplicate/replay and essay moderation acceptance tests | NOT DONE |
| Practical assessment | Evidence attachment lifecycle, assessor calibration and rubric boundary/consistency tests | NOT DONE |
| Finance | Finance-officer role, least-privilege access, scholarships/discounts and ledger/reconciliation tests | NOT DONE |
| Account recovery | Secure password recovery tokens, expiry, single-use enforcement, session revocation and audit tests | NOT DONE |
| Authorization/security | Full role × object × action matrix, IDOR tests, rate limits, security headers, privacy and accessibility review | NOT DONE |
| Browser E2E | Registration → admission → learning → attendance → exams → assessment → payment → certificate journey | NOT DONE |
| Operations | Clean-clone installation, migration rollback, backup integrity, restore drill and documented recovery evidence | NOT DONE |
| Production | HTTPS/reverse-proxy configuration, secrets, monitoring, operational runbook and institution acceptance | NOT DONE |
| Official identity | Approved institution name/address, HTTPS public URL, logo, authorized signatory/seal and certificate wording | WAITING FOR OFFICIAL APPROVAL |

## Mandatory safety and release rules

1. Do not use real participant data in development or acceptance fixtures; use synthetic data.
2. Never expose private document bytes or applicant personal data through public routes.
3. Malware scanning must be explicitly reported as unavailable until an actual scanner has run successfully; manual review is not a malware scan.
4. Do not render an institutional logo, signature, seal or official certificate wording before the institution supplies and approves them. Keep these fields/assets empty and identity status pending.
5. Do not enable public production registration until OTP, privacy-contact details, retention policy, malware scanning and security review have passed.
6. Keep PR #6 unmerged and in Draft until all applicable gates have test evidence and an authorized institution representative accepts the release.

## Next implementation order

1. Add a scanner adapter with fail-closed upload quarantine and automated malware-test coverage.
2. Implement OTP provider abstraction and verified applicant status, with safe local test transport only in test mode.
3. Implement applicant status tracking without reference-number enumeration.
4. Add finance-officer role and scholarship/discount ledger rules.
5. Add exam retake policy, question bank and practical-assessment evidence.
6. Complete password recovery and authorization matrix tests.
7. Add browser E2E and clean-clone/rollback/restore drills.
8. Complete production hardening and obtain institution acceptance.

Update this tracker only when code and reproducible evidence exist. Do not mark a gate complete based only on a plan, UI presence or a passing unrelated test.

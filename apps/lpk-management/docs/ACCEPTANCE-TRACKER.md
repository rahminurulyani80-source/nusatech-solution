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
- [x] Latest verified LPK CI run #482 successful: server syntax checks and 14 LPK tests passed (including OTP, status privacy, ClamAV clean/EICAR, finance officer, scholarship discount ledger, password recovery, exam retake limits/delay, and UI parsing).

## Outstanding release gates

| Gate | Required evidence | Status |
|---|---|---|
| Applicant verification | Email + phone OTP flow, 10-minute expiry, hashed codes, 5 attempts, resend cooldown, provider failure closed; real provider delivery and production secret configuration still required | IMPLEMENTED — PROVIDER ACCEPTANCE PENDING |
| Application tracking | Applicant status lookup requires application number + matching email + phone; generic mismatch response and IP throttling | IMPLEMENTED — E2E ACCEPTANCE PENDING |
| Malware scanning | ClamAV adapter, fail-closed quarantine, blocked download/verification, rescan endpoint; EICAR rejection tested with scanner stub; production ClamAV/signature verification still required | IMPLEMENTED — HOST ACCEPTANCE PENDING |
| Private documents | Preview/download authorization matrix, MIME sniffing defenses, size limits, retention/deletion policy and audit verification | PARTIAL |
| Exams | MCQ/essay, timer, manual grading, configurable 1–10 attempt limit and remedial delay are implemented/tested; broader question-bank lifecycle, moderation and replay-boundary acceptance remain | PARTIAL |
| Practical assessment | Evidence attachment lifecycle, assessor calibration and rubric boundary/consistency tests | NOT DONE |
| Finance | Least-privilege finance-officer account, invoice creation, partial payment recording, scholarship discounts with mandatory audit reason, and reconciliation-report access tested; broader finance audit remains | PARTIAL |
| Account recovery | Email recovery code, 10-minute expiry, 5-attempt limit, single-use consumption, password update, session revocation and audit; live email-provider delivery still pending | IMPLEMENTED — PROVIDER ACCEPTANCE PENDING |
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

1. Configure real email and SMS/WhatsApp provider webhooks and run delivery/failure/replay/expiry acceptance tests.
2. Install ClamAV on the target host, update signatures and run EICAR acceptance on the host.
3. Add finance-officer role and scholarship/discount ledger rules.
4. Add scholarship/discount ledger rules, question-bank lifecycle, and practical-assessment evidence.
5. Complete password recovery and authorization matrix tests.
6. Add browser E2E and clean-clone/rollback/restore drills.
7. Complete production hardening and obtain institution acceptance.

Update this tracker only when code and reproducible evidence exist. Do not mark a gate complete based only on a plan, UI presence or a passing unrelated test.

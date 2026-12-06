# LPK Management — Release Acceptance Plan

**Status: OPEN — not production-ready.** This plan records the remaining evidence required before release. A passing automated test suite is necessary but is not institutional or production acceptance.

## 1. Environment and safety

- [ ] Create a clean clone from the reviewed release commit.
- [ ] Confirm Node.js 22.13+ and dependency installation from the lockfile.
- [ ] Confirm the service binds to loopback behind a separately reviewed HTTPS reverse proxy.
- [ ] Confirm secrets are injected from the deployment secret store and are absent from Git, logs and backups.
- [ ] Confirm production database, private documents, private assets and backups are outside the repository and have restrictive filesystem permissions.
- [ ] Confirm only synthetic data is used until institution approval and privacy review.

## 2. Registration and applicant verification

- [ ] Submit a new applicant with required fields and consent.
- [ ] Verify email OTP delivery through the real provider; test invalid, expired, replayed and rate-limited codes.
- [ ] Verify SMS/WhatsApp OTP delivery through the real provider; test invalid, expired, replayed and rate-limited codes.
- [ ] Simulate provider timeout, rejection and outage; verify fail-closed behavior and safe retry.
- [ ] Verify status lookup requires the matching application reference and contact details.
- [ ] Verify applicant document uploads reject oversized, malformed, mismatched MIME/signature and malicious files.
- [ ] Verify quarantined or unscanned documents cannot be previewed, downloaded or used for admission decisions.

## 3. Administration and role authorization

- [ ] Exercise each role against every protected object and action (read, create, update, delete, approve, export, download).
- [ ] Verify finance-only users can access billing functions but cannot administer programs or read unnecessary participant personal data.
- [ ] Verify instructors, assessors, participants and applicants cannot access administrator-only endpoints.
- [ ] Verify CSRF, session expiry, logout revocation, password recovery expiry/replay protection and login throttling.
- [ ] Verify audit records are generated for sensitive changes and do not contain passwords, OTPs, session tokens or document contents.

## 4. Training lifecycle

- [ ] Create program, cohort, schedule, instructor and participant.
- [ ] Enroll, transfer, withdraw and reinstate a participant; verify capacity and duplicate-enrollment rules.
- [ ] Record attendance, correct an attendance entry with audit evidence and reconcile class attendance reports.
- [ ] Publish learning material; verify participant visibility and access restrictions.
- [ ] Create assignment, accept submission, grade and verify participant feedback.

## 5. Exams and assessment

- [ ] Import a representative question bank and verify row-level validation, duplicate detection and error reporting.
- [ ] Create, edit, preview, publish and version an exam; verify published versions cannot be silently changed.
- [ ] Test timer display, server-side deadline enforcement, refresh/reconnect, duplicate submission and concurrent requests in supported browsers.
- [ ] Test MCQ scoring, unanswered questions, invalid answers, essay submission and manual grading boundaries.
- [ ] Test attempt limits, retake waiting period, remedial eligibility and immutable final results.
- [ ] Complete practical competency assessment using assigned assessors, weighted rubrics and evidence files.
- [ ] Verify assessor authorization, calibration records, moderation and evidence retention requirements.

## 6. Finance and certificates

- [ ] Create invoice, apply approved scholarship/discount with mandatory reason, accept partial and full payments, issue receipt and reconcile balances.
- [ ] Verify finance role restrictions and audit trail for adjustments/refunds.
- [ ] Issue certificate only to an eligible participant with accepted completion evidence.
- [ ] Verify QR/public verification, expiry, revocation and print layout.
- [ ] Verify public certificate output contains no unapproved institutional identity or fabricated signatory details.

## 7. Privacy, security and operations

- [ ] Install ClamAV on the actual target host, update signatures and verify clean, infected (EICAR) and scanner-unavailable outcomes.
- [ ] Approve document preview policy, retention/deletion schedule, privacy contact and data-subject request process.
- [ ] Complete security, privacy, accessibility and finance audit reviews.
- [ ] Verify HTTPS, secure cookies, reverse-proxy headers, request size limits, rate limits and monitoring/alerting.
- [ ] Verify logs and error responses do not disclose secrets or sensitive personal data.

## 8. Backup, restore and release

- [ ] Run backup using the documented command and verify the resulting artifact and checksum.
- [ ] Restore into an isolated clean environment and verify records, relationships, private assets and document references.
- [ ] Test interrupted backup/restore, disk-full and permission-denied handling.
- [ ] Verify migration rollback/recovery procedure on a disposable copy.
- [ ] Run end-to-end browser workflow from application through admission, learning, attendance, exam, competency, payment and certificate.
- [ ] Record test environment, commit SHA, browser/OS, evidence links, tester and date for every acceptance item.
- [ ] Obtain formal institution sign-off before production use.

## 9. Institution identity — intentionally blank

Do not invent, prefill or approve any official identity. Keep institution name, address, logo, authorized signatory, signature/seal and certificate wording blank or pending until formally approved. Configure and verify the public HTTPS URL only when the institution authorizes the domain and deployment.

## Exit criteria

Release may be considered only when every applicable item above has reproducible evidence, all critical/high findings are resolved or formally accepted, backup restoration is demonstrated, and the institution signs off. Until then, keep PR #6 Draft and unmerged; label the application **IN PROGRESS — NOT PRODUCTION-READY**.


## Automated verification evidence

| Date (UTC) | Commit | Evidence | Result |
|---|---|---|---|
| 2026-12-04 | `14b52bc604e7697c04734aff15c01426e587fcf3` | GitHub Actions LPK Management CI, run [#47355854694](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47355854694) | SUCCESS |
| 2026-12-04 | same commit | Node syntax checks for `src/server.js` and `scripts/bootstrap-admin.mjs` | SUCCESS |
| 2026-12-04 | same commit | `npm run test:lpk`: 15 tests passed, 0 failed; includes backup/restore, API integration, role restrictions, public application, finance, and frontend JavaScript/essay workflow smoke checks | SUCCESS |

| 2026-12-04 | `a08ca4d1f1106060dc63e72439bb56a814dab36f` | GitHub Actions LPK Management CI, push run [#47356496234](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47356496234) and Pull Request run [#47356506196](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47356506196) | SUCCESS |
| 2026-12-04 | same commit | Node syntax checks for server and bootstrap script; `npm run test:lpk`: 17 tests passed, 0 failed. Added role-scoped dashboard/navigation checks and bulk question import UI smoke coverage. | SUCCESS |

This evidence applies only to the exact commit shown. Documentation-only commits after it do not change the code tested by that run. These automated checks do **not** close the manual, provider, deployment, privacy, security, accessibility, browser end-to-end, or institution sign-off gates listed above. Keep the application **IN PROGRESS — NOT PRODUCTION-READY** until each gate has its own reproducible evidence.


| 2026-12-06 | `a8ff4a765e95765346bf0d94ceb33d960c1a909b` | GitHub Actions LPK Management CI push run [#47610272225](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47610272225) | SUCCESS |
| 2026-12-06 | same commit | Node syntax checks and `npm run test:lpk`: 19 tests passed, 0 failed, 0 skipped. Added transactional single-use applicant email+phone verification consumption and a replay-rejection regression. | SUCCESS |

This closes the automated single-use verification replay check only. Real provider delivery/outage acceptance, browser E2E, full role/object/action authorization, host antivirus, privacy/retention, production operations and institution approval remain open.

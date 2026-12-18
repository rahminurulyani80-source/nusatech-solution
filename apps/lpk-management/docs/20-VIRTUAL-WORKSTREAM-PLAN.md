# LPK Management — 20 Virtual Workstream Delivery Plan

**Project owner:** Nusatech Solution Project Management  
**Branch:** `feature/lpk-management-mvp`  
**Baseline:** existing LPK MVP; PR #6 remains Draft and unmerged.  
**Operating mode:** 20 coordinated virtual workstreams managed by one integration owner. These are planning and execution lanes, not a claim that 20 independent human workers or background agents are running.

## Project controls

1. Every code change must be committed to the LPK feature branch and pass the LPK CI workflow.
2. Workstreams must avoid conflicting edits to the same files; database/API changes require integration review.
3. Use synthetic data only. Never put real participant data, credentials, OTP values, or secrets in Git.
4. Do not deploy to Cloudflare or another cloud host as part of this project.
5. Keep the service loopback-only until a separate deployment/security approval.
6. Institution name, official address, logo, signatory name/title, signature/seal and official certificate identity remain blank/pending until the institution formally approves them.
7. A module is not DONE merely because its UI exists or CI is green. It needs functional, authorization, negative-path, operational and documented acceptance evidence.
8. Do not merge PR #6 or declare production-ready while any mandatory acceptance gate is open.

## Workstream roster and exit evidence

| Team | Workstream | Required exit evidence |
|---|---|---|
| 01 | Project management & integration | Dependency map, weekly/phase status, blocker register, reviewed PR and release checklist |
| 02 | Architecture & application shell | Route/module map, configuration validation, startup/shutdown and error handling tests |
| 03 | Database & migrations | Fresh install, upgrade path, constraints, indexes, rollback/recovery evidence |
| 04 | Authentication & sessions | Login/logout, password recovery, session expiry/revocation, rate-limit and CSRF tests |
| 05 | Authorization & IDOR | Role × object × action matrix with positive and negative tests on every API family |
| 06 | Admissions & applicant portal | Consent, OTP provider delivery, application status, document intake and staff review E2E |
| 07 | Participant & alumni lifecycle | Enrollment, cohort movement, inactive/graduate lifecycle, ownership and export tests |
| 08 | Programs & curriculum | Program, competency unit, prerequisites and versioning workflow tests |
| 09 | Cohorts, schedules & instructors | Cohort assignment, calendar/session conflicts, instructor scoping and schedule E2E |
| 10 | Attendance | Session-bound attendance, correction audit, duplicate/date validation and cross-cohort denial |
| 11 | Learning materials | Publish/unpublish, attachment safety, cohort visibility and participant read tests |
| 12 | Assignments & grading | Submission lifecycle, deadlines, rubric/feedback, resubmission and instructor scope tests |
| 13 | Exams & question bank | MCQ/essay authoring, import validation, version lock, timing and question exposure tests |
| 14 | Essay grading & remedial | Manual moderation, score bounds, attempts/delay, result publication and replay/race tests |
| 15 | Competency assessment | Assessor assignment, weighted rubric, evidence lifecycle, calibration and outcome audit |
| 16 | Certificates & QR verification | Eligibility, identity-pending blank output, expiry, revoke, QR and public verification tests |
| 17 | Finance & payments | Fees, discounts/scholarships, partial payments, receipts, reconciliation and finance-only isolation |
| 18 | Reports & dashboards | Date filters, role/tenant scope, CSV formula-injection protection and report reconciliation |
| 19 | Security, backup & recovery | Threat review, ClamAV host validation, privacy/retention, backup/restore drills and runbook |
| 20 | User manual, client PPT & acceptance | Role-based manual, client presentation, accessibility/browser E2E and signed acceptance evidence |

## Execution sequence

### Wave A — release blockers and foundations
Teams 01–05 and 19: baseline inventory, architecture/configuration review, migration/install tests, authentication hardening, full authorization/IDOR matrix, privacy and operational threat model.

### Wave B — complete business journeys
Teams 06–18: execute the end-to-end applicant → admission → cohort → learning → attendance → exam → practical assessment → payment → certificate journey. Each module must supply positive and denied-path evidence.

### Wave C — independent acceptance
Teams 19–20 with integration owner: clean-clone installation, real OTP provider test, ClamAV/EICAR host test, restore into a separate empty environment, browser E2E, accessibility/security review, reports reconciliation and client documentation review.

## Blockers requiring an authorized institution or deployment operator

These cannot be truthfully completed using repository-only CI:
- Institution-approved legal identity, address, logo, signatory, signature/seal and certificate wording.
- Institution-controlled public HTTPS domain and deployment approval.
- Real email/SMS/WhatsApp OTP provider credentials and delivery tests.
- Target-host ClamAV installation/signature update and EICAR validation.
- Host secrets, HTTPS reverse proxy, monitoring, backup storage policy and restore drill.
- Privacy contact, retention/deletion schedule and institutional data-protection approval.

Until those inputs and evidence exist, keep related controls blank/pending and do not fabricate values.

## Definition of DONE

DONE requires all mandatory items in `docs/REQUIREMENTS.md` and `docs/ACCEPTANCE-TRACKER.md` to have reproducible evidence, all CI checks green on the final branch head, browser E2E from applicant through certificate, complete role/IDOR acceptance, clean installation and independent restore drill, operational/security/privacy sign-off, and institution approval. PR #6 stays Draft until then.

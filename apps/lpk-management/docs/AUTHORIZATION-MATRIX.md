# LPK Authorization Matrix — Security Acceptance

**Status: AUDIT BASELINE — NOT A SECURITY CERTIFICATION**  
**Branch:** `feature/lpk-management-mvp`  
**Last reviewed:** 2026-12-03

This document records the role boundaries visible in the current API implementation and defines the minimum negative/positive tests required before release. It is not proof that every route has passed the matrix. Any route not explicitly covered below remains subject to code review and automated authorization tests.

## Roles

- **Super Admin / LPK Admin:** administrative roles; `admin(u)` helper excludes finance-only accounts.
- **Finance Officer:** finance-only account; intended to access invoices, payments, finance reconciliation and minimal billing participant references only.
- **Instructor:** assigned-cohort teaching workflows.
- **Assessor:** assigned-cohort practical assessment workflows.
- **Participant:** own learning, attendance, exam, assessment outcome, invoice and certificate records only.

## Current API boundary observations

**Finance Officer enforcement update (CI verified 2026-12-03):** a server-side default-deny route allowlist now restricts finance-only sessions to `/api/me`, minimal `/api/finance/participants`, invoice list/create, payment list/record/refund, zero-net invoice void, and finance reconciliation endpoints. `/api/me` also reports the normalized `finance_officer` role after page reload. Regression assertions cover denied academic, participant, settings, dashboard, and exam routes plus allowed finance workflows (CI run `47080376118`, commit `6ce86ef8dee973d3db43d2d8735183361927ec84`, 14/14 tests). This closes the finance-only API isolation checks covered by those assertions; it does not complete the full authorization matrix.


| Resource / action | Super Admin / LPK Admin | Finance Officer | Instructor | Assessor | Participant |
|---|---|---|---|---|---|
| Programs / participants / users administration | Admin-only | Deny | Deny | Deny | Deny |
| Invoice list / create / payment / refund / zero-net void / finance report | Allow | Allow | Deny | Deny | Own invoice list only |
| Finance participant reference list | Deny unless finance-only | Allow minimal fields | Deny | Deny | Deny |
| Cohort assessor assignment | Allow | Deny | Deny | Deny | Deny |
| Competency unit list | Allow | Deny | Active program units | Assigned cohort units | Own cohort program units |
| Rubric read | Allow | Deny | Deny | Allow when assigned to at least one cohort in the competency unit's program; rubric is program-level and shared across that program's cohorts | Deny |
| Rubric create | Allow | Deny | Deny | Deny | Deny |
| Practical assessment schedule | Allow | Deny | Deny | Deny | Deny |
| Practical assessment list | All | Deny | Deny | Assigned assessor's assessments | Own assessments |
| Practical assessment evaluate | Allow | Deny | Deny | Own assigned assessment and active cohort assignment only | Deny |
| Practical evidence upload | Allow | Deny | Deny | Deny | Own scheduled assessment only |
| Practical evidence list / download | Allow | Deny | Deny | Only evidence for own actively assigned cohort assessment | Own evidence only |
| Attendance list | Allow | Deny | Assigned sessions | Deny | Own attendance |
| Attendance record | Admin; assigned instructor session | Deny | Assigned session only | Deny | Deny |
| Attendance correction history | Allow | Deny | Deny | Deny | Deny |
| Exam bank list/read | Allow | Deny | Deny | Deny | Published exams for own program only |
| Exam author / publish | Allow | Deny | Deny | Deny | Deny |
| Exam attempt | Admin-assisted or own participant | Deny | Deny | Deny | Own participant identity |
| Exam manual grading | Allow | Deny | Current implementation admin-only | Deny | Deny |
| Certificate list | Admin/finance helper | Allow | Deny | Deny | Own certificates |
| Certificate issue / revoke | Allow | Deny | Deny | Deny | Deny |
| Audit log / operational reports | Admin-only | Finance report only | Deny | Deny | Deny |

**Exam-bank read isolation update (CI verified 2026-12-04):** the exam-bank listing endpoint now uses default-deny access for non-admin, non-participant roles. Instructors and assessors receive HTTP 403; participants see only published exams for their own program; admins retain full exam administration visibility. Regression assertions cover both instructor and assessor denials. LPK CI run #600, commit `395620ed2804db639d7881ceb1396d1445875579`: SUCCESS, 14/14 tests, 0 failures. This closes only the exam-bank listing checks for those roles; the full authorization matrix remains incomplete.

## Explicit unresolved security checks

1. **Assessor rubric scope:** rubric criteria are attached to competency units within a program and intentionally shared across cohorts of that program. The GET endpoint requires at least one active cohort assignment in that program; cross-program denial regression is present. Assessment records and evidence require the exact cohort assignment.
2. **Practical evidence lifecycle:** private UUID storage, file signature/extension validation, size limits, fail-closed malware scanning, assigned-assessor access, participant ownership checks and upload/download audit events are implemented and covered by CI integration tests. Remaining: assessor calibration, production ClamAV validation, retention/deletion policy and browser E2E.
3. **Instructor cohort scoping:** targeted CI now proves an instructor assigned to cohort 1 cannot read cohort 2 learning materials or create materials in cohort 2 (LPK CI #666, 14/14). Remaining: repeat the negative/positive scope checks for every instructor read/write endpoint, including assignments, submissions, sessions and attendance.
4. **Participant IDOR:** targeted CI now proves a participant cannot submit attendance records for themselves or a second participant (LPK CI #666, 14/14). Remaining: systematically vary participant, cohort, attempt, assessment, assignment, invoice, certificate and document IDs in every path and request body, including ownership checks and non-disclosing responses.
5. **Finance isolation:** test direct access to participant, attendance, exam, learning, assessment, certificate issuance, user administration and audit endpoints; deny by default.
6. **Role lifecycle:** test inactive accounts, revoked sessions, role changes during an active session, and finance-only flag changes.
7. **HTTP controls:** CSRF, HTTPS session-cookie flags, and JSON/API plus public HTML security headers have targeted CI regression coverage (LPK CI run #658, 14/14). Remaining: exhaustively map CSRF on every mutating endpoint, verify proxy/HSTS behavior on the real host, CSP compatibility in supported browsers, request-size-limit coverage and browser E2E.
8. **Private files:** test guessed UUIDs, traversal strings, wrong owner, wrong assessor, revoked/inactive account, MIME mismatch, infected file and scanner unavailable.
9. **Exports and reports:** test CSV formula injection, date-range validation, tenant/object scoping and audit events.
10. **Production deployment:** HTTPS proxy trust, secure cookies, secrets rotation, backups, restore and monitoring require host-level evidence.

## Required acceptance tests

- For each row above, create one allowed-path test and at least one denied-path test for every role that must be denied.
- For object-scoped roles, create two cohorts and two participants; prove cross-cohort and cross-participant reads/writes return non-disclosing 403/404 responses.
- Assert that denied requests do not mutate database state and do not create misleading success audit events.
- Verify transaction rollback for failed multi-row assessment, grading, payment and file operations.
- Store only synthetic fixtures in CI and acceptance environments.
- Attach reproducible CI run links and host/browser evidence to the acceptance tracker. Do not mark the matrix complete from this document alone.

## Release rule

The application remains **NOT DONE / NOT production-ready** until all unresolved checks have implementation, automated tests and documented acceptance evidence. Keep PR #6 Draft and unmerged.


**Instructor attendance cohort isolation regression — 2026-12-05:** added a two-cohort/two-instructor integration scenario. The second instructor can record attendance for their assigned session; the first instructor cannot read that participant's attendance or submit attendance against the second instructor's session. This is a targeted attendance scope check only; other instructor endpoints remain subject to the unresolved matrix above.


**Account lifecycle regression (CI verified 2026-12-05):** an authenticated instructor session was tested while its account role changed to LPK Admin and back to instructor. The same session immediately gained then lost admin permissions, demonstrating that authorization is derived from the current active user record rather than a stale role snapshot. Deactivating the account caused the existing session cookie to receive HTTP 401. LPK CI push #887 and PR #888 passed on commit `2a8a6b9be8f973ae8d82205a47a8437698dbf3cc`. This closes only the tested role-change and deactivation paths; finance-only transitions, user deletion/reassignment and the full endpoint matrix remain open.


**Assessor action-boundary regression — 2026-12-06 (CI verified):** integration tests now assert that an assessor cannot upload evidence on behalf of a participant even for an assessment in the assessor's assigned cohort, a second assigned assessor cannot upload evidence for their participant, and an assessor cannot schedule/create practical assessments. LPK Management CI run [#47613711978](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47613711978), commit `9cc9be1cc6f9e1d36a04c5dcfa786a543d2cc27f`: SUCCESS; syntax checks and `npm run test:lpk` passed, **19 tests / 19 passed / 0 failed / 0 skipped**. This closes only these three assessor action-denial checks; it does not complete assessor lifecycle, rubric moderation, full object/action matrix or production acceptance.

**Finance refund/void boundary update (CI verified 2026-12-06):** Finance Officer and admins may record partial/full refunds against an existing payment and void an invoice only after its net received balance reaches zero. Refunds require a reason, are stored in a separate immutable-style ledger table (no deletion route), are capped at the remaining refundable amount, and are included in net reconciliation by refund date. Void reasons are stored in the audit log. The Finance Officer default-deny allowlist includes only these two new POST paths. Targeted integration and UI smoke tests passed in LPK CI run [#47626080963](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626080963), commit `33ae0bdd54fb124f5b62895c58451356cd82ce4d`: **20/20 tests**. This does not close the full finance role × object × action matrix.


**Attendance correction history implementation — 2026-12-07:** create/update events are stored transactionally with before/after status and note, actor and timestamp. The history endpoint is administrator-only. Consolidated acceptance still needs to prove denied roles cannot read the history and failed writes leave both attendance and history unchanged.

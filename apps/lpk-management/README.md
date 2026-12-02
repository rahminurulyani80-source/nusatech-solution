# LPK Management System

**Status: PROSES — initial functional foundation, not production-ready.**

Local-first application for Lembaga Pelatihan Kerja. The first slice provides administrator login/session protection, programs, participants, cohorts and enrollment, instructor-assigned training sessions, session attendance, exam definitions and multiple-choice question/attempt/scoring, results, certificate issue/revoke/public verification, dashboard counters and audit logging.

## Run
Requires Node.js 22.13+. See [local installation](docs/LOCAL-INSTALLATION.md), [requirements and acceptance](docs/REQUIREMENTS.md), and [20 virtual team plan](docs/TEAM-PLAN.md). From repository root:
```sh
npm run start:lpk
```
Create first administrator in a private terminal:
```sh
export LPK_ADMIN_EMAIL="admin@example.test"
export LPK_ADMIN_NAME="Administrator LPK"
read -s -p "Password (minimum 14 characters): " LPK_ADMIN_PASSWORD
export LPK_ADMIN_PASSWORD
npm run bootstrap:lpk-admin
unset LPK_ADMIN_PASSWORD
```
Open http://127.0.0.1:8789/. Health: `/api/health`. Database: `var/lpk/lpk.sqlite`; override with `LPK_DATA_DIR`. Stop the server before running `npm run backup:lpk-db` or `npm run restore:lpk-db -- /path/to/backup.sqlite`.

## API
Login/logout/me; CRUD initial program and participant creation/listing; attendance create/list; exam create/list, question authoring and publish; attempt start/submit with automatic scoring; results; invoices, partial/full payment receipts and payment ledger; dashboard; admin audit list. Mutating authenticated requests require CSRF token. Session cookie is HttpOnly and SameSite=Strict.

## Finance UI\n- Admin dashboard includes participant invoice creation, invoice balances, payment capture, and a payment ledger.
- Administrators can print an invoice showing the billed amount, received amount, outstanding balance and due date, plus a payment receipt showing the payer, invoice, payment amount/date, reference and receiving staff. Printing uses the browser print dialog; allow pop-ups for the print window.\n- Participants can view only invoices associated with their authenticated account; finance write controls are hidden from participant accounts.\n\n## Finance API\n- `GET /api/invoices`: administrators see all invoices; participants see only their own.\n- `POST /api/invoices`: administrators create a rupiah-denominated invoice (`participantId`, `invoiceNo`, `description`, integer `amount`, `dueDate`).\n- `POST /api/invoices/:id/payments`: administrators record a payment (`amount`, `paymentDate`, optional `reference`); overpayment is rejected and invoice status is recalculated transactionally.\n- `GET /api/payments`: administrator payment ledger.\n\n## Remaining before acceptance
Question editor and participant exam-taking UI; instructor/cohort/schedule management; participant identity/self-service; robust server-enforced timer and one-attempt policy; certificate issuance and verification; reports/export; password reset and user lifecycle; rate limiting; complete tenant/role authorization review; comprehensive API/browser E2E; security/accessibility review; migration rollback; clean-machine install and backup/restore drill.

Use synthetic data only. Keep listener on loopback and never expose it directly to the public internet. Do not mark DONE until all gates pass.

## Finance reconciliation and export
- Admin-only `GET /api/reports/finance?from=YYYY-MM-DD&to=YYYY-MM-DD` returns invoices created in the selected date range, their total settled amount, receipts posted within the selected period, outstanding balances, and period-wide receipt totals.
- Admin-only `GET /api/reports/finance.csv?from=YYYY-MM-DD&to=YYYY-MM-DD` exports the invoice reconciliation rows as UTF-8 CSV for spreadsheet review.
- The dashboard's finance panel provides date filters, summary totals, detailed invoice rows and a CSV download link. Participants and instructors cannot access these endpoints.
- The overdue figures are based on unpaid balances among invoices created in the selected range whose due date is earlier than the report end date. This is an operational reconciliation aid, not a replacement for formal accounting review.


## Learning materials and assignments
- Admins and instructors assigned to a cohort can publish learning materials with written content and an optional HTTP/HTTPS resource link.
- Admins and assigned instructors can create cohort assignments with instructions, due date and maximum score.
- Participants see materials and assignments only for cohorts in which their authenticated participant record is enrolled.
- Participants submit written responses; an ungraded submission can be updated, but a graded submission is locked against resubmission.
- Admins and instructors assigned to the cohort can review submissions, enter a score within the assignment's maximum and save feedback.
- `GET /api/materials`, `POST /api/materials`, `GET /api/assignments`, `POST /api/assignments`, `POST /api/assignments/:id/submissions`, `GET /api/submissions`, and `POST /api/submissions/:id/grade` implement the workflow with role/cohort checks.
- Uploaded files, rich-content authoring, rubrics, late-submission policy and assessor competency workflows remain out of scope for this iteration.

 
## Practical competency assessment
- Admins define competency units per training program, including descriptions and assessment criteria.
- Admins assign active assessor accounts to cohorts, then schedule a competency assessment for an enrolled participant, a unit belonging to that cohort's program, and an assigned assessor.
- Assigned assessors receive only their scheduled assessment queue and can record a score (0–100), a result (competent / not yet competent), and feedback. A completed assessment cannot be silently overwritten.
- Participants can view only their own assessment outcomes.
- API: `POST /api/competency-units`, `GET /api/competency-units`, `POST /api/cohorts/:id/assessors`, `GET /api/cohort-assessors` (admin only), `POST /api/practical-assessments`, `GET /api/practical-assessments`, and `POST /api/practical-assessments/:id/evaluate`.
- The API enforces program, cohort enrollment, active assessor, assessor assignment, score range, and role boundaries. A dedicated dashboard interface and broader assessor workflow remain in progress.

 
## Graduate and alumni follow-up
- Admins can record follow-up contacts for participants whose training status is completed, with follow-up date, employment status, employer, job title, industry, optional next follow-up date and notes.
- Alumni follow-up status values are employed, self-employed, unemployed, continuing study and unknown. Duplicate records for the same graduate/date are prevented.
- Graduates can view only their own follow-up history; admins can view all records.
- Admin-only `GET /api/reports/alumni?from=YYYY-MM-DD&to=YYYY-MM-DD` summarizes follow-up counts and employment rate for the selected date range.
- API: `GET /api/alumni` and `POST /api/alumni/followups`.
- The employment rate is a follow-up-record ratio (employed + self-employed / all follow-ups in the date range), not a unique-graduate or national placement statistic.

## Participant self-service navigation
- Participant accounts can navigate between their own exam room and results, personal invoices, enrolled-cohort learning materials and assignments, practical competency outcomes, and alumni follow-up history.
- Administrative forms, finance collection controls, assessor scheduling, and administrator-only reports remain hidden from participant navigation; API authorization remains enforced server-side.


## Applicant intake and admission workflow
- Administrators can register an applicant against an active training program with a unique application number and contact/education details.
- Admin-only `GET /api/applications` lists applications with their program and linked participant registration number; instructors and participants are denied.
- Admin-only `POST /api/applications` creates a pending application. Email format and active program are validated.
- Admin-only `POST /api/applications/:id/decision` moves a pending application to `under_review`, or records a final `accepted` / `rejected` decision. Acceptance requires a unique participant registration number and creates the participant record in the same SQLite transaction; rejection/acceptance is immutable afterward.
- This first admission slice is staff-entered; a public applicant portal, document uploads/checklists, branch management and configurable selection stages remain outstanding.


## Admission document checklist and review
- Admins define active document requirements per training program through `POST /api/application-document-requirements`; list them with `GET /api/application-document-requirements?programId=...`.
- Admins record submitted document metadata per application using `POST /api/applications/:id/documents`; the document requirement must belong to the application's program.
- Admins review document metadata with `PATCH /api/application-documents/:id/status`, using `received`, `verified`, or `rejected`. Review note, reviewer and timestamp are retained.
- An application cannot be accepted while any active required document is not verified; the API returns HTTP 422 and the missing document titles.
- This slice stores file name and private storage reference only; it does not upload, scan, preview, or serve file bytes. A production document storage adapter, malware scanning, retention/privacy controls and public applicant portal are still required.


## Administrative session control
- Super administrators can list unexpired sessions with `GET /api/admin/sessions`; the response exposes only the SHA-256 session identifier, user identity/role and expiry, never the raw session cookie.
- Super administrators can revoke another session using `DELETE /api/admin/sessions/:sessionId`. The current session is protected from self-revocation; the affected account is immediately denied on its next API request.
- Other roles cannot enumerate or revoke sessions. Session administration actions are written to the audit log.

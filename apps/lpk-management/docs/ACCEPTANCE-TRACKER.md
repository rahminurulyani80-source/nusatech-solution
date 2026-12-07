## Attendance write guard for closed cohorts — implementation update (2026-12-07)

- [x] Attendance recording now loads the session together with its cohort lifecycle state.
- [x] Attendance writes are rejected when the session is cancelled or its cohort is completed/cancelled; historical attendance remains readable.
- [ ] Consolidated acceptance must verify admin and assigned-instructor writes for open cohorts, denial for closed cohorts and cancelled sessions, participant membership validation, and no attendance/history/audit mutation on denial. **No tests run in this implementation pass, per instruction to finish implementation first.**

## Learning-material publication follows cohort lifecycle — implementation update (2026-12-07)

- [x] New learning materials are rejected for cohorts marked `completed` or `cancelled`.
- [x] Instructors can publish materials only when they have a non-cancelled session assigned in that cohort; administrators retain cohort-wide management.
- [ ] Consolidated acceptance must cover admin/instructor positive paths, closed-cohort rejection, cancelled-only instructor assignment, and verify rejected requests do not create material or audit rows. **No tests run in this implementation pass, per instruction to finish implementation first.**

## Assignment workflow follows cohort lifecycle — implementation update (2026-12-07)

- [x] New assignments are rejected for cohorts marked `completed` or `cancelled`.
- [x] Instructors can create assignments only when they have a non-cancelled training session assigned in that cohort; historical assignment visibility and grading are not removed.
- [x] Participant submissions and resubmissions are rejected after the cohort is completed or cancelled; existing submissions and grades remain available as history.
- [ ] Consolidated acceptance must cover admin/instructor creation boundaries, cancelled-only instructor session assignments, participant submission/resubmission in open vs closed cohorts, and verify denied operations do not create submissions or audit events. **No tests run in this implementation pass, per instruction to finish implementation first.**

## Finance transaction revalidation — CI confirmation — 2026-12-07

- [x] CI on commit `925a1974eae123cfed00415830e5746799e350ab`: dependency installation and both Node syntax checks succeeded.
- [x] Consolidated automated suite: **23 passed, 0 failed, 0 skipped** (LPK CI run [#47719881439](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47719881439)).
- [ ] CI confirms the current consolidated suite only; it does not replace the specifically listed concurrency/race-condition cases, full browser E2E or host/institution acceptance.

## Finance transaction state revalidation — implementation update (2026-12-07)

- [x] Payment recording now uses the invoice amount re-read after acquiring `BEGIN IMMEDIATE` for overpayment validation, status calculation and response balances; it no longer relies on a pre-transaction invoice snapshot.
- [x] Refund recording now re-reads the payment and invoice after acquiring the write lock, rejects a missing payment or cancelled invoice inside the transaction, and calculates refundable/net balances from the locked current state.
- [ ] Consolidated acceptance must cover concurrent refund/void, refund against a concurrently cancelled invoice, concurrent payments/refunds on one invoice, and ensure rejected operations leave payment/refund/audit rows unchanged. No targeted test was run during this implementation step.

## CI confirmation for core master-data and learning-material workflows — 2026-12-07

- [x] CI on commit `cb5d85f5ed830230ce56c6a8ad1ea1b69ebd88bb`: dependency installation and server/admin script syntax checks succeeded.
- [x] Consolidated automated suite: **23 passed, 0 failed**.
- [x] Core edits and learning-material ownership/scope regressions are included in the suite.
- [ ] This does not close browser E2E, live email/SMS provider delivery, real ClamAV host acceptance, full role/object/action authorization review, independent operational restore drill, or institution sign-off.

## Penyempurnaan materi pembelajaran — 2026-12-07

- [x] Added PATCH/DELETE APIs for learning materials, with admin access and instructor ownership plus assigned-cohort checks.
- [x] Added UI edit/cancel/delete controls; instructor cannot edit or delete administrator-created or other instructors' materials.
- [x] Added integration coverage for instructor-owned edit/delete and denied cross-owner edit.
- [ ] Await latest CI confirmation; final acceptance still requires the complete consolidated suite and operational gates.

## Penyempurnaan Modul Utama — pengelolaan data master — 2026-12-07

- [x] Added administrator-only PATCH APIs for programs, participant registration/contact data, and cohorts.
- [x] Added uniqueness and field validation with conflict responses; participant program changes are blocked while enrolled; cohort program changes are blocked when current members do not belong to the target program.
- [x] Added edit/cancel workflows to the program, participant, and cohort forms; session editing remains available.
- [x] Added integration assertions for successful edits and finance-officer denial.
- [ ] Await CI on the latest commit; final module acceptance remains open until the complete consolidated test and operational acceptance gates pass.

## Assessor cohort fixture alignment — 2026-12-07

- [x] Corrected cohort-name expectations in the first-cohort access-isolation assertions. The fixture creates **Batch Web 1**, not **Kelas Pertama**; server-side access remains scoped by cohort assignment IDs.
- [ ] Await CI confirmation; no module behavior is claimed verified from this assertion correction alone.

## Integration fixture correction — 2026-12-07

- [x] Reused the existing second-participant account in the rubric ownership assertion instead of creating a duplicate account for the same participant. The schema intentionally enforces one participant account per participant.
- [ ] Verify in the next CI run; previous run reached 22 passed / 1 failed due to duplicate test-fixture creation.

## Latest LPK implementation corrections — 2026-12-07

- [x] Moved assessor cohort-read assertions to after the test fixtures create the first cohort's learning material, assignment, and submission. The prior assertion ran before its own fixtures existed.
- [x] Moved live private-directory symlink validation ahead of the restore mutation/rollback block. A rejected dangling symlink is now detected before restore cleanup can touch it.
- [x] Corrected restore script newline output escapes.
- [ ] Re-run the consolidated CI suite after these implementation corrections. Prior run had 21 passed / 2 failed; both failures were traced to test-fixture ordering and rejected-restore cleanup behavior.

## CI failure root-cause corrections — implementation update (2026-12-07)

- [x] Corrected JavaScript regex escaping in participant email validation; ordinary valid email addresses are no longer rejected because the whitespace escape was interpreted as a literal backslash sequence.
- [x] Corrected CSV formula-prefix detection so whitespace and ASCII control-character escapes are interpreted by the regex, restoring the intended neutralization behavior.
- [x] Repaired the literal newline separator between `pathExists` and `assertSafeLiveTree` in `scripts/restore-private-files.mjs`, which previously caused a JavaScript syntax error during private-file restore.
- [ ] Execute these fixes in the single consolidated acceptance/CI pass after implementation is complete. No test was run in this implementation step.

## CI failure corrections — implementation update (2026-12-07)

- [x] Repaired accidental literal newline escape sequences in `scripts/backup-private-files.mjs` that prevented Node.js from parsing the private-file backup utility.
- [x] Corrected invalid institution image handling: unsupported, malformed, oversized, or content-mismatched logo/signature uploads now roll back the settings transaction and return HTTP 400 instead of an internal HTTP 500.
- [ ] Verify both corrections in the next consolidated CI pass; no manual test rerun was performed during this implementation step.

## Unified CSV formula-injection hardening — 2026-12-07

- [x] Centralized CSV cell escaping in `csvCell` and applied it to certificate, attendance, alumni and operational exports.
- [x] All four exports now neutralize spreadsheet formula prefixes after leading whitespace and ASCII control characters, including NUL and tabs, while retaining quote escaping.
- [ ] Consolidated acceptance must exercise each exporter with whitespace/control-prefix formula payloads, ordinary text, quotes, commas and Unicode, and verify role/date boundaries. No tests run during implementation.

## Private backup/restore correctness fixes — 2026-12-07

- [x] Validate the original private source trees for symlinks and unsupported filesystem entries before copying; staged-tree validation remains in place to detect changes during backup preparation.
- [x] Corrected backup manifest generation so each staged file is recorded exactly once. Previously, files were added during both per-directory and full-tree walks, which could produce duplicate manifest paths that the restore utility correctly rejected.
- [x] Restore now detects live-root paths with `lstat`, including dangling symlinks, instead of relying on `existsSync` (which follows symlinks and reports a dangling link as absent).
- [x] Added automated regression cases for populated/empty-root round-trip, duplicate-free manifest paths, original-source symlink rejection, and dangling live-root symlink rejection in `tests/private-files.test.mjs` (not executed yet, per implementation-first instruction).\n- [ ] Final acceptance must execute those cases and add interrupted swap/rollback, corrupt/missing manifest, traversal, special-entry, and matched database-plus-private-files recovery drills.

## Audit log pagination — implementation update (2026-12-07)

- [x] Replaced the fixed latest-200 audit response with server-side pagination (50 records per page), total count, page metadata and previous/next flags.
- [x] Added validation for invalid page numbers and kept the endpoint administrator-only.
- [x] Added previous/next controls, current-page/total activity summary and refresh-to-first-page behavior in the Audit Log workspace.
- [ ] Include pagination boundaries, empty log, invalid page input, role denial and stable ordering under new audit inserts in the final consolidated acceptance pass. No tests were run, as requested; testing remains deferred until all implementation is complete.

## Assessor learning access coverage — 2026-12-07

- [x] Added integration assertions that assessors can read learning materials, assignments, and submissions for their assigned cohort.
- [x] Added isolation assertions that assessors cannot read those records from another cohort.
- [ ] Run the updated integration suite in the next consolidated CI pass; assertions are added but not yet verified by a fresh run.

## CI regression fixes — 2026-12-07

- [x] Corrected the question-bank import frontend smoke assertion to match the implemented JSON parser variable (parsed).
- [x] Renamed a duplicate second-participant login fixture in the integration suite to remove a JavaScript module parse error.
- [ ] Await a fresh LPK CI run on the updated branch head; the preceding CI run failed with these two test-suite issues. No new test result is claimed yet.

## Assessor learning and assignment access — implementation update (2026-12-07)

- [x] Assessors can read learning materials only for cohorts assigned through `cohort_assessors`.
- [x] Assessors can view assignments and submissions only for their assigned cohorts.
- [x] Assessors can grade submitted assignments only when assigned to the submission's cohort; unrelated cohorts remain forbidden.
- [ ] Consolidated acceptance: assigned assessor allowed; unassigned assessor denied for materials, assignments, submissions, and grading; instructor/admin/participant behavior unchanged. No tests were run during this implementation pass.

## Invoice payment concurrency guard — implementation update (2026-12-07)

- [x] Re-read invoice existence and cancellation status after acquiring SQLite `BEGIN IMMEDIATE` before accepting a payment. This prevents a payment request that began before a concurrent invoice cancellation from committing against a now-cancelled invoice.
- [ ] Consolidated acceptance should exercise concurrent invoice void/payment requests and confirm that a cancelled invoice never receives a new payment. No tests were run in this implementation pass.

## Additional payment after refund — implementation update (2026-12-07)

- [x] Payment acceptance now uses net payments (gross receipts minus recorded refunds), so a participant can pay the remaining balance after a partial refund instead of being incorrectly blocked by the original gross receipt total.
- [x] Invoice status and outstanding balance are recalculated from net paid amount when the next payment is received.
- [ ] Consolidated acceptance should cover full payment then partial refund then additional payment; repeated refunds; payment exceeding net outstanding; full refund followed by a new payment; and invoice status transitions. No tests were run during this implementation pass.

## Finance report reconciliation boundary — implementation update (2026-12-07)

- [x] Corrected overdue classification so an unpaid balance is overdue when its due date is on or before the report end date, including invoices due exactly on the final day.
- [x] Documented the report's date bases: invoice creation date for invoice rows, payment date for receipts, refund date for cash reductions, and net paid amount for outstanding balances.
- [ ] Consolidated acceptance should verify due date before/on/after period end, partial payment, full payment, partial/full refund, cancelled invoices, invoices created outside the selected period, and API/CSV summary consistency. No tests were run in this implementation pass.

## Alumni follow-up due queue — implementation update (2026-12-07)

- [x] Added administrator-only `GET /api/alumni/followups/due`, selecting the latest follow-up record per graduate and returning entries whose next follow-up date is due today or overdue.
- [x] Added dashboard counts for overdue and due-today follow-ups and a contact/action list in the alumni workspace.
- [x] Kept the queue hidden from participants; participants retain access only to their own alumni history.
- [x] Documented the queue, latest-record rule and role boundary in the Indonesian user manual.
- [ ] Consolidated acceptance must cover no follow-up date, future date, due today, overdue, multiple history entries per graduate (latest record only), participant/admin authorization, local-date boundary and CSV/report consistency. No tests were run during this implementation pass.

## Private evidence and institution-asset backup coverage — implementation update (2026-12-07)

- [x] Added a separate private-file backup utility for `private-assets` and `private-documents`, covering institution logo/signature assets, admission documents and practical-assessment evidence.
- [x] Added a SHA-256/size manifest, staged publication, destination overwrite protection and symbolic-link rejection.
- [x] Added a restore utility that validates the full manifest before replacing live directories and preserves a local safety copy for rollback.
- [x] Exposed `backup:lpk-private-files` and `restore:lpk-private-files` npm commands and documented coordinated database/private-file recovery.
- [ ] Consolidated acceptance must exercise empty and populated directories, nested files, corrupt/missing manifest entries, path traversal, symlink rejection, overwrite protection, interrupted restore recovery, and a matched database-plus-private-files restore. No test suite was run during this implementation pass, per the implementation-first instruction.

## Practical assessment rubric result review — implementation update (2026-12-07)

- [x] Added `GET /api/practical-assessments/:id/rubric-results` with record-level access checks for administrators, the participant who owns the assessment, and the assessor assigned to that cohort.
- [x] Scheduled assessments cannot expose an unevaluated rubric result; the endpoint returns a conflict response until evaluation is complete.
- [x] Result details include criterion title/description, maximum points, awarded points, assessor note, assessment timestamp and assessor name.
- [x] Assessor, participant and administrator workspaces now render criterion-level score breakdowns after assessment.
- [x] Added integration assertions for administrator, assigned assessor and owning participant access; unrelated participant and unassigned assessor denial; criterion points, maximum points and assessor note; and missing assessment IDs.
- [ ] Consolidated acceptance still needs to execute the newly added assertions and cover legacy score-only assessments. No previously successful test suite was rerun during this implementation pass.

## Attendance correction history — implementation update (2026-12-07)

- [x] Added additive migration `005_attendance_change_history.sql` for immutable-style attendance change records linked to the attendance row, recording create/update type, old/new status, old/new note, actor and timestamp.
- [x] Attendance create/update now runs in a serialized SQLite transaction; the attendance row, history row and audit event commit or roll back together.
- [x] Added administrator-only `GET /api/attendance/:id/history`; non-administrators are denied and unknown attendance IDs return 404.
- [x] Added an administrator workspace action to inspect the full correction history for each attendance row.
- [x] Updated README and Indonesian user manual.
- [ ] Include initial create, repeated corrections, unchanged-value resubmission, instructor session scope, admin-only history, denied access and transaction rollback in the single consolidated acceptance pass. No repeated successful tests were run during this implementation pass.

## Operational report JSON completeness — 2026-12-06

- [x] Added program-level participant outcomes to the JSON operational report, including programs with zero participants.
- [x] Added practical-assessment counts, average score, competent/not-yet-competent totals and competency rate to the JSON operational report.
- [x] Kept JSON metrics aligned with the existing operational CSV report.
- [ ] Verify JSON/CSV parity and empty-program/empty-assessment cases in the single consolidated acceptance pass. No repeated tests run during implementation.

## Finance report refund-period allocation — 2026-12-06

- [x] Corrected per-invoice period receipts: payments are included by payment date, while refunds are deducted independently by refund date, including refunds for payments received before the selected report period.
- [x] JSON report and CSV export share the same corrected query, so the per-invoice period receipt value is consistent in both views.
- [x] Updated the Indonesian manual to explain the cash-flow period rule.
- [ ] Include a case where the original payment predates the report period but its refund falls inside the period; reconcile per-invoice rows, period summary and CSV in the single consolidated acceptance pass. No separate tests were run, per the implementation-first instruction.

## Reusable question-bank export/import workflow — 2026-12-06

- [x] Updated the administrator import form to accept both a plain JSON question array and the application's own `nusatech-lpk-question-bank-v1` export object.
- [x] The UI extracts the `questions` array from a recognized export, validates the 1–200 item limit before submission, and retains server-side validation and admin-only draft restrictions.
- [x] Updated the Indonesian user manual to explain direct reuse of an exported bank in another unpublished exam.
- [ ] Consolidated acceptance must verify export → import round trip, malformed/unknown format rejection, 0 and 201 question rejection, invalid MCQ/essay fields, published-exam denial, participant/finance denial, atomic rollback, and answer-key confidentiality. No separate tests were run per the owner's instruction to defer testing until implementation is complete.

## Client presentation alignment — practical evidence controls — 2026-12-06

- [x] Updated slide 6 and the demonstration script to accurately state the PDF/PNG/JPEG 512 KiB limit, private storage, fail-closed antivirus scanning, role-scoped evidence access, download audit, and post-assessment lock.
- [ ] During client demonstration, use synthetic evidence only. Demonstrate scanner-unavailable rejection only in a controlled acceptance environment; do not disable malware scanning on a live system.
- [ ] The slide deck remains Markdown source. A distributable PPTX has not yet been generated; do not describe the presentation as a finished PowerPoint file.

## Practical-assessment evidence operating instructions — 2026-12-06

- [x] Expanded the Indonesian user manual with the implemented evidence rules: PDF/PNG/JPEG, 512 KiB maximum, private storage, antivirus-clean requirement, owner/assigned-assessor/admin access, download audit, and locked evidence/results after assessment.
- [ ] Consolidated acceptance must verify actual file upload/download, unauthorized participant and unassigned-assessor denial, antivirus unavailable/infected cases, size/type validation, and post-assessment immutability on the target host. Documentation does not substitute for those technical checks.

## CSV formula-injection whitespace handling — 2026-12-06

- [x] Corrected the certificate and operational CSV cell sanitizers to recognize actual whitespace/control characters before spreadsheet formula prefixes. The previous over-escaped regular expressions did not express the intended whitespace classes.
- [ ] Consolidated acceptance must include leading spaces, tabs/control characters followed by =, +, - or @, ordinary text, quotes, commas and Unicode; verify both CSV exporters and all role boundaries. No separate test run was started for this code change, per the owner's instruction to defer testing until implementation is complete.

## CSV report date-validation correction — 2026-12-06

- [x] Corrected the calendar-date regular expression in the administrator certificate-register CSV, alumni CSV, and operational-report CSV endpoints. The previous escaped pattern could reject valid YYYY-MM-DD inputs.
- [ ] Include all three export endpoints in the consolidated acceptance pass: valid date range, invalid/impossible dates, reversed ranges, authorization, and CSV content/header checks. No tests were run for this correction, per the owner's instruction to defer testing until implementation is complete.

## Admission decision history and reason validation — 2026-12-06
- [x] Expanded consolidated regression coverage for admission status transitions, schedule overlap/edit/cancel protection, and question-bank editing/revision isolation. Latest LPK CI [#47636688012](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47636688012): **SUCCESS**, 20 tests passed, 0 failed, 0 skipped.

- [x] Added additive migration `004_application_status_history.sql` with immutable, indexed application status events and staff/applicant actor attribution.
- [x] Public and administrator-created applications record their initial `pending` status.
- [x] Admission acceptance, review and rejection transitions record the previous/new status, actor and decision note; transition writes are transactional.
- [x] Rejection now requires a non-empty reason (maximum 1,000 characters); the administrator workspace displays the complete status timeline.
- [x] Added integration coverage for pending/accepted/review/rejected history, unauthenticated history access and mandatory rejection reasons.
- [x] Extended backup/restore fixtures to retain admission history records.
- [x] GitHub Actions LPK Management CI run [#47636334894](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47636334894) on commit `5bec303adf715e7db3d707a517ce88f491ce6053`: **SUCCESS**; server syntax checks passed and `npm run test:lpk` passed (20 tests, 0 failures, 0 skipped).

## Session rescheduling and cancellation — 2026-12-06

- [x] Added administrator-only session update endpoint with the same strict date-time and active-instructor validation as session creation.
- [x] Rescheduling checks cohort and instructor overlap inside a serialized SQLite transaction, excluding the session being edited.
- [x] Added administrator UI controls to load and update a session's cohort, title, date/time, instructor and location.
- [x] Added guarded session cancellation; deletion is rejected when attendance records already reference the session, preserving the attendance audit trail.
- [x] Successful updates and cancellations are written to the audit log.
- [x] LPK Management CI run [#47636688012](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47636688012): **SUCCESS**; schedule conflict, back-to-back boundary, reschedule, cancellation and attendance-history deletion guard assertions passed within the 20-test suite.

## Cohort and instructor schedule conflict protection — 2026-12-06

- [x] Session creation now rejects overlapping time ranges for the same cohort and for the same assigned instructor.
- [x] Conflict detection and session insertion run inside SQLite `BEGIN IMMEDIATE`, preventing two simultaneous requests from bypassing the overlap check.
- [x] The API returns HTTP 409 with a distinct class/instructor conflict message and does not insert a conflicting session.
- [x] LPK Management CI run [#47636688012](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47636688012) passed; cohort/instructor overlap and adjacent non-overlap behavior are covered. Concurrent multi-process deployment load remains a separate operational gate.

## Question-bank editing workflow — 2026-12-06

- [x] Added administrator-only `PATCH /api/exams/:examId/questions/:questionId` for editing an existing question before publication.
- [x] The handler validates prompt/type/points/position and MCQ options, verifies that the question belongs to the requested exam, and rejects published exams.
- [x] Edits are serialized in a SQLite `BEGIN IMMEDIATE` transaction and rejected once any exam attempt exists, preserving the integrity of prior attempt records.
- [x] Successful edits create an `UPDATE` audit event.
- [x] Added an administrator editor in the exam workspace: select an unpublished exam, load its questions from the protected JSON export, edit prompt/type/options/answer key/points/order, and save through the guarded PATCH endpoint. Question IDs are included in the export payload for stable selection.
- [x] Added an administrator-only exam revision workflow: clone an existing exam and its question bank into a new unpublished draft, leaving the source exam and historical attempts unchanged; the new draft can be edited before publication.
- [x] Added additive migration `003_exam_revisions.sql` to persist source-to-revision lineage; backup/restore fixture now includes a revision relationship assertion (test code updated but not executed).
- [x] LPK Management CI run [#47636688012](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47636688012) passed; draft question editing, published-bank lock, revision cloning, copied question content and cross-exam question-ID isolation are covered. Attempt-history lock remains included in the final authorization/academic acceptance matrix.

## Ongoing implementation — certificate register export (2026-12-06)

- [x] Added administrator-only `GET /api/reports/certificates.csv` with strict issue-date range validation.\n- [x] Export includes certificate number, participant registration/name, program, issue/expiry dates, issuance status and current verification status.\n- [x] Added CSV quoting and formula-injection mitigation, UTF-8 BOM, no-store/nosniff headers, attachment filename and audit event.\n- [x] Added date-filtered download form to the Certificates workspace and documented personal-data handling in the Indonesian manual and README.\n- [ ] No tests run for this change, per the owner's instruction to defer testing until all development is complete. Include admin authorization, date validation, formula-injection, data accuracy and privacy review in consolidated acceptance.\n\n## Ongoing implementation — question-bank export (2026-12-06)\n\n- [x] Added administrator-only `GET /api/exams/:id/questions/export` returning the exam configuration and complete question bank in a version-labelled JSON format, including MCQ answer keys and essay question metadata.\n- [x] Added per-exam export controls to the administrator exam workspace; export is audited and sent as a no-store attachment.\n- [x] Updated README and Indonesian user manual with explicit handling warning because exported JSON contains answer keys.\n- [ ] No tests run for this feature, per the owner's instruction to finish implementation before the consolidated test phase. Include authorization, download headers, content integrity and secret-answer exposure checks in the single final test pass.\n\n# LPK Management — Acceptance Tracker

## Ongoing implementation — administrator audit log viewer (2026-12-06)

- [x] Added an Audit Log workspace visible only to Super Admin and Admin LPK, backed by the existing server-authorized `/api/audit` endpoint.
- [x] Added latest-200 activity listing with timestamp, actor, action, entity, entity ID and detail, plus a refresh control.
- [x] Updated Indonesian user manual and README.
- [ ] No tests were run for this UI implementation, per the owner's instruction to defer testing until all development is complete. Include role visibility, sensitive-detail minimization and audit pagination/retention in consolidated acceptance.

## Ongoing implementation — alumni reporting export (2026-12-06)

- [x] Added administrator-only `/api/reports/alumni.csv` export with date-range validation, aggregate status counts and employment-rate metric.
- [x] CSV excludes participant names, registration numbers, contact details and follow-up notes; includes UTF-8 BOM, quoted cells, formula-injection prefix protection, no-store response headers and an audit event.
- [x] Added an Alumni report download link and updated the user manual/README.
- [ ] No tests were run for this implementation change, per the owner's instruction to defer testing until all development is complete. Include it in the consolidated test phase.

## Ongoing implementation — privacy and retention documentation (2026-12-06)

- [x] Added `docs/PRIVACY-RETENTION.md` with proposed data categories, draft retention periods, data-subject request workflow, controlled deletion, legal hold and institutional approval fields.
- [x] Linked the draft policy from the README and Indonesian user manual.
- [ ] Retention values remain proposals only; no automated deletion job or production retention policy is activated. Institutional/legal review and approval remain required.
- [ ] No tests were run for this documentation-only change, consistent with the owner's instruction to defer testing until implementation is complete.

## Ongoing implementation — operational reporting (2026-12-06)

- [x] Added an administrator-only operational report workspace with date-range selection and summaries for participant status, attendance, completed exam attempts, average score, pass count/rate, instructor session workload and certificate status.
- [x] Added a CSV export endpoint with the same date validation and administrator authorization, UTF-8 BOM for spreadsheet compatibility, quoted cells, formula-injection prefix protection, no-store response headers and an audit event.
- [x] Added the report workflow and data-scope explanation to the Indonesian user manual.
- [ ] Per the owner's instruction, implementation is continuing before the consolidated test phase. No manual or acceptance test was run for this change in this work session; it must be included in the final consolidated test pass.



**Release status: IN PROGRESS — NOT production-ready.**  
**Branch:** `feature/lpk-management-mvp`  
**Pull request:** #6 (keep open and Draft until all gates below are evidenced).

This tracker separates implemented capabilities from release acceptance. A green CI run is necessary but does not establish production readiness.

- [x] Admission decision history migration, transition recording, mandatory rejection reason, administrator timeline and backup/restore fixture coverage are implemented; LPK CI passed on commit `5bec303adf715e7db3d707a517ce88f491ce6053`.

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
- [x] Finance Officer exam isolation regression: exam-bank listing, attempt creation and attempt submission now reject finance-only accounts even though their internal database role is `lpk_admin`; verified by LPK CI run #47079341619 on commit `ffd2adfb56901224e92366aceaed950461629aef` (14 tests passed / 0 failed). This closes the specific exam-route role-bypass finding; the broader authorization matrix remains NOT DONE.
- [x] Institutional identity settings support HTTPS public URL, logo and signature uploads; official identity remains pending and must not be fabricated.
- [x] Role authorization audit baseline documented in [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md); documentation is not proof that the matrix has passed.
- [x] Assessor rubric route syntax corrected; CI #502 passed on commit `4797fd240cd4ac81f084cb65691380a9b5e181e1`.
- [x] Practical-assessment evidence storage/API and participant upload UI added; PDF/PNG/JPEG signature and extension validation, 512 KiB limit, private UUID storage, 0600 permissions, SHA-256 metadata, fail-closed ClamAV scanning, assignment-scoped assessor download, participant ownership and audit events covered by integration tests. LPK CI run #47047822525 passed on commit `a2f8327b58db077ff8b7fc4438dd132dac501c80`. Participant upload/list/download controls and assessor evidence links are present in the UI.
- [x] Assessor cross-program rubric IDOR regression: the integration test creates a second program and competency unit, then verifies an assessor assigned only to the first program receives HTTP 403 when reading the second program's rubric. The test is present in `tests/lpk.integration.test.mjs` and ran in LPK CI run #759 (push) and #760 (pull request) on commit `d18d73d3313a712a2ebe8ac32779974599d8c1b2`; both workflows completed successfully. This closes only the cross-program rubric-read regression, not same-program cohort isolation or the full authorization matrix.
- [x] Latest verified LPK CI run #490 (GitHub Actions run ID 46995824906): SUCCESS. The job completed Node syntax checks for `src/server.js` and `scripts/bootstrap-admin.mjs`, then `npm run test:lpk` successfully. The preceding acceptance baseline reported 14 tests passed / 0 failed; retain actual run logs as evidence for any expanded test-count claim.
- [x] Latest verified LPK CI run #47079341619 on commit `ffd2adfb56901224e92366aceaed950461629aef`: SUCCESS. Node syntax checks and `npm run test:lpk` passed; **14 tests passed / 0 failed**, including Finance Officer exam-bank and attempt-route denial tests.
- [x] Finance Officer API isolation strengthened: server-side default-deny allowlist now permits only session identity, minimal billing participant references, invoices, payments and finance reconciliation; `/api/me` returns the normalized `finance_officer` role after session reload. CI run #47080376118 on commit `6ce86ef8dee973d3db43d2d8735183361927ec84`: SUCCESS, **14 tests passed / 0 failed**. Regression assertions deny dashboard, programs, cohorts, sessions, attendance read/write, materials, assignments, submissions, results, participants, settings and exam endpoints while preserving finance workflows.
- [x] Exam attempt creation and retake quota checks now run under SQLite `BEGIN IMMEDIATE` to serialize concurrent starts, expire stale active attempts atomically, and prevent simultaneous requests from exceeding the active-attempt/max-attempt rules. Concurrent-start regression returns exactly one 201 and one 409. CI run #47080743267 on commit `f0a117bb1dacd391922add64d85f79b77378bcaf`: SUCCESS, **14 tests passed / 0 failed**.
- [x] Unapproved institutional identity regression: a clean database must return blank institution name/address/signatory fields, no logo/signature assets, and `officialIdentityStatus='pending'`. CI run #47080863057 on commit `1a141420f29fffe06cb0551145da621188a99b30`: SUCCESS, **14 tests passed / 0 failed**.

- [x] Concurrent exam submission protection: submission checks the attempt state again inside a SQLite `BEGIN IMMEDIATE` transaction; repeat submissions return HTTP 409 and exactly one concurrent answer set can commit. Regression also confirms expired attempts cannot be replayed. LPK CI run #595 (GitHub Actions run ID `47330744271`) on commit `0c7b2c91ac6f73cd7659429a5f115417a4655f0b`: SUCCESS, **14 tests passed / 0 failed**; syntax checks and `npm run test:lpk` passed.

- [x] Assessor cross-cohort assessment isolation: a second assessor assigned to a separate cohort and participant cannot expose assessment evidence or submit an evaluation against the first assessor's cohort. The first assessor sees only their own scheduled assessment. LPK CI run #47334716665 on commit `3e5ef343077df32bbcecc9fe87b1fd3ded8a2a1b`: SUCCESS, **14 tests passed / 0 failed**.

- [x] Instructor competency-unit list is scoped to programs/classes with an assigned training session; unrelated program units are not returned. Regression included in LPK CI run #47335202835 on commit `c8b61f9dfa87615c50b4c661f29ac257aef72060`: SUCCESS, **14 tests passed / 0 failed**.

- [x] Instructor and assessor program lists are scoped to programs represented by their assigned training sessions/cohorts; regression confirms neither role receives unrelated program records. Instructor competency-unit list is likewise scoped to assigned teaching cohorts. LPK CI run #47335382158 on commit `0b6dec689509e40d575db61f6ea542166867d561`: SUCCESS, **14 tests passed / 0 failed**.

- [x] Instructor assignment-list isolation: an instructor assigned to the first cohort cannot see an assignment belonging to the second cohort. LPK CI run #672 (run ID `47345891322`) on commit `49f7789f01d22e0a9228fb994f9f4eb9d7b4143a`: SUCCESS, **14 tests passed / 0 failed**. This is a targeted check; assignment submission and grading isolation still require full cross-cohort coverage.
- [x] Role/object isolation regression expanded: a first-cohort instructor cannot read or write materials belonging to a second cohort; a participant cannot forge attendance for themselves or another participant through the attendance API. LPK CI run #666 (run ID `47345351967`) on commit `f848fe3f8be0b65d39415e516bdd1d88176e1004`: SUCCESS, **14 tests passed / 0 failed**. This adds targeted regression coverage, not a complete role × object × action authorization audit; participant IDOR across all resources and full browser E2E remain open.
- [x] Browser/API security response headers: API JSON responses and the public dashboard, registration, and privacy HTML routes now send `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` disabling camera/microphone/geolocation, and `X-Content-Type-Options: nosniff`; configured HTTPS URLs also receive HSTS (`max-age=31536000`). Regression tests assert these headers on API and public registration responses. LPK CI run #658 (run ID `47344963685`) on commit `186a658f2f7a6ca382bc886dd5a0c07e5d03f1cd`: SUCCESS, **14 tests passed / 0 failed**. This is application-level header evidence only; production reverse-proxy behavior, CSP compatibility review and browser E2E remain outstanding.
- [x] HTTPS session-cookie hardening: login and logout now add the `Secure` cookie attribute whenever the configured public URL is HTTPS, while retaining `HttpOnly` and `SameSite=Strict`. Integration regression changes the configured public URL to HTTPS, checks the issued and clearing cookie attributes, logs out, and proves the session is revoked. LPK CI run #651 (GitHub Actions run ID `47343962455`) on commit `eccd54ba88394d49d7f4274573fe4742510a896c`: SUCCESS, **14 tests passed / 0 failed**. Host/reverse-proxy HTTPS acceptance and full security-header review remain outstanding.

- [x] SQLite backup snapshot hardening: backup now uses `VACUUM INTO` to capture a consistent database image including committed WAL pages, refuses to overwrite an existing backup or target the live database, applies owner-only file permissions, and verifies integrity plus foreign keys. Regression keeps a WAL-mode connection open during backup, confirms the committed record is present in the snapshot, checks file permissions and overwrite refusal, then restores and verifies the original record while retaining a pre-restore safety copy. LPK CI run #639 (GitHub Actions run ID `47340193119`) on commit `0eacd6f089655d783a7ad1be45c289a30f913b1d`: SUCCESS, **14 tests passed / 0 failed**. This verifies the backup/restore script behavior in CI; a production-host restore drill remains outstanding.

## Outstanding release gates

| Gate | Required evidence | Status |
|---|---|---|
| Applicant verification | Real email + phone OTP delivery, expiry, attempts, resend cooldown, provider outage/failure and production secret configuration | IMPLEMENTED — PROVIDER ACCEPTANCE PENDING |
| Application tracking | Browser E2E for lookup using application number + matching email + phone, mismatch privacy and IP throttling | IMPLEMENTED — E2E ACCEPTANCE PENDING |
| Malware scanning | Install ClamAV on target host, update signatures, run clean and EICAR files through the real scanner; prove fail-closed behavior | IMPLEMENTED — HOST ACCEPTANCE PENDING |
| Private documents | Preview/download authorization matrix, MIME sniffing defenses, size limits, retention/deletion policy and audit verification | PARTIAL |
| Exams | Question-bank lifecycle, timer/replay boundary tests, essay moderation and remedial/retake acceptance | PARTIAL |
| Practical assessment | Evidence attachment upload/storage/review lifecycle, assessor calibration and rubric boundary/consistency tests | IMPLEMENTED — CI VERIFIED; CALIBRATION & OPERATIONAL ACCEPTANCE PENDING |
| Finance | Broader finance audit, refund/void/adjustment boundaries and role isolation acceptance | PARTIAL |
| Authorization/security | Full role × object × action matrix, IDOR tests, rate limits, security headers, privacy and accessibility review | NOT DONE — AUDIT BASELINE ONLY |
| Browser E2E | Registration → admission → learning → attendance → exams → practical assessment → payment → certificate journey | NOT DONE |
| Operations | Clean-clone installation, migration rollback, backup integrity, restore drill and documented recovery evidence | NOT DONE |
| Production | HTTPS/reverse-proxy configuration, secrets, monitoring and operational runbook | NOT DONE |
| Official identity | Approved institution name/address, public HTTPS URL, logo, authorized signatory/seal and certificate wording | WAITING FOR OFFICIAL APPROVAL |

## Security findings to close

1. The assessor rubric-read route now requires an assessor assignment in a cohort for the competency unit's program. A cross-program denial regression test has been added; CI evidence is pending. Same-program cohort scoping and broader object-level tests still require review.
2. Practical-assessment evidence attachments are implemented with private storage, file signature/extension validation, 512 KiB limit, fail-closed scan, owner/assigned-assessor authorization and audit events. Remaining work: assessor calibration, real ClamAV host acceptance, retention policy and browser E2E.
3. Apply the complete allow/deny and cross-object tests in [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md). Do not mark the matrix complete based on documentation alone.

## Mandatory safety and release rules

1. Do not use real participant data in development or acceptance fixtures; use synthetic data.
2. Never expose private document bytes or applicant personal data through public routes.
3. Malware scanning must be explicitly reported as unavailable until an actual scanner has run successfully; manual review is not a malware scan.
4. Do not render an institutional logo, signature, seal or official certificate wording before the institution supplies and approves them. Keep these fields/assets empty and identity status pending.
5. Do not enable public production registration until OTP, privacy-contact details, retention policy, malware scanning and security review have passed.
6. Keep PR #6 unmerged and in Draft until all applicable gates have test evidence and an authorized institution representative accepts the release.

## Next implementation order

1. Complete practical-assessment evidence acceptance: assessor calibration, real ClamAV host verification, retention policy and browser E2E.
2. Extend assessor authorization coverage to same-program cohort/object boundaries and complete the full role × object × action matrix.
3. Complete question-bank lifecycle and exam timer/replay boundary acceptance.
4. Finish private-document preview/retention/privacy controls and broader finance audit.
5. Add browser E2E for the complete applicant-to-certificate journey.
6. Run real email/SMS provider acceptance and real ClamAV host acceptance when deployment credentials and target host are available.
7. Complete clean-clone installation, migration rollback, backup/restore drills, production hardening and institutional acceptance.

Update this tracker only when code and reproducible evidence exist. Do not mark a gate complete based only on a plan, UI presence or a passing unrelated test.

- [x] Finance Officer certificate-list isolation: `GET /api/certificates` now permits only administrators and participants (scoped to their own records); Finance Officer receives 403. Regression is included in LPK CI run #47334066508 on commit `3131082b92b1a04dfc08d7cecb55f79352ea63df`: SUCCESS, **14 tests passed / 0 failed**.
- [x] Exam-bank listing now follows default-deny role policy: instructors and assessors receive 403; participants see published exams only for their own program; administrators retain access. Regression tests for instructor and assessor denial passed in LPK CI run #600 on commit `395620ed2804db639d7881ceb1396d1445875579` (**14 passed / 0 failed**). The full role/object/action matrix remains NOT DONE.


## Latest repository verification — 2026-12-04

- [x] README documentation formatting corrected and committed as `337d7eea74132c9b1000bbd4e8acd29f4f94b311`.
- [x] GitHub Actions LPK Management CI run [#47388846871](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47388846871) completed with **SUCCESS** on that exact commit.
- [x] CI completed dependency installation, syntax checks for `src/server.js` and `scripts/bootstrap-admin.mjs`, and `npm run test:lpk` successfully.
- [ ] This CI result does not close browser E2E, provider delivery, real ClamAV, full authorization/IDOR, production deployment, privacy/accessibility, or institutional sign-off gates. Those remain open until separate evidence is attached.

Do not infer a test count from the workflow summary; retain the run logs as the authoritative evidence for the exact test output.


- [x] Repository package metadata corrected: root package is now named `nusatech-solution` rather than the legacy `nusatech-garment-management`, with a monorepo description. LPK CI run #760 (GitHub Actions run ID `47389937539`) on commit `d18d73d3313a712a2ebe8ac32779974599d8c1b2`: SUCCESS. Dependency installation, Node syntax checks for the LPK server and admin bootstrap, and `npm run test:lpk` all completed successfully. This verifies the metadata change did not break the LPK CI path; it does not close any outstanding release-acceptance gates.


## Follow-up verification — 2026-12-05

- [x] The assessor cross-program rubric-read regression described above is confirmed in the current integration test suite and included in both LPK CI workflows for commit `d18d73d3313a712a2ebe8ac32779974599d8c1b2`: push run [#47389929426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47389929426) and pull-request run [#47389937539](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47389937539), both SUCCESS. The jobs completed `npm run test:lpk`; no expanded test count is asserted here.
- [ ] Remaining same-program cohort/object isolation, complete authorization matrix, browser E2E, provider/host acceptance, operational drills and institutional sign-off remain open.


## Follow-up verification — 2026-12-05 (continued)

- [x] Invoice due-date and payment-date validation now rejects impossible calendar dates (for example, 2026-02-30); regression tests are included in the LPK suite. LPK CI run #769 (GitHub Actions run ID `47405173614`) on commit `1f45c81411cdc0bf52bbf596b7ef2b7952981993`: SUCCESS.
- [x] Assignment grading is immutable after the first accepted grade. The grade endpoint serializes writes in a SQLite transaction, accepts only submissions still in `submitted` state, and returns HTTP 409 for a second or concurrent grade. Regression test is included. LPK CI run #773 (push, run ID `47405799273`) and run #774 (pull request, run ID `47405809989`) on commit `71ab2dfb9c0b66422a25c0a4f11189a5dc8c5a62`: SUCCESS.
- [x] Certificate issuance now binds the certificate's program to the participant's enrolled program. Supplying another program ID is rejected with HTTP 400; regression test uses a second unrelated program. LPK CI run #776 (push, run ID `47406175846`) and run #777 (pull request, run ID `47406187051`): SUCCESS. The run completed Node syntax checks and `npm run test:lpk`.
- [ ] These targeted CI checks do not close browser E2E, real email/SMS provider delivery, real ClamAV host acceptance, full authorization/IDOR matrix, clean-host operational drills, production hardening or official institution sign-off.


## Exam timeout hardening — 2026-12-05

- [x] Expired attempt closure now uses `BEGIN IMMEDIATE` and an update constrained to `submitted_at IS NULL`. This prevents a stale timeout request from overwriting an already-submitted result and ensures the timeout audit event is committed with the state transition.
- [x] Regression test confirms a timed-out attempt is closed with score 0, stores no late answers, and rejects a second submission with HTTP 409.
- [x] LPK CI push run [#47406627824](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47406627824) and pull-request run [#47406638985](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47406638985) on commit `a367fea110d508ff8e5a8cf380750360739fbeb6`: SUCCESS. Both completed Node syntax checks and `npm run test:lpk`.
- [ ] This targeted test does not replace full browser exam lifecycle E2E or real-world load/concurrency acceptance.


## Admission document transaction hardening — 2026-12-05

- [x] Admission acceptance now begins a SQLite `BEGIN IMMEDIATE` transaction before reloading the application and checking required documents. Required documents must still be `verified`, have a stored private file, and have `scan_status='clean'` before participant creation. Missing or non-clean requirements roll back the transaction and return HTTP 422.
- [x] Regression test deliberately changes an otherwise verified document to `scan_status='not_scanned'` and confirms admission is rejected with HTTP 422; after restoring `clean`, the existing acceptance flow succeeds.
- [x] LPK Management CI push run [#47407216196](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47407216196) and pull-request run [#47407226232](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47407226232) on commit `bc123ea82131f6c75e5f5d57ec69d9026ce1d32b`: SUCCESS. Both completed Node syntax checks and `npm run test:lpk`.
- [ ] This targeted CI evidence does not close browser admission E2E, live OTP-provider delivery, real ClamAV host acceptance, private-document retention/privacy review, or the full authorization matrix.


## Applicant OTP confirmation hardening — 2026-12-05

- [x] OTP confirmation now serializes the read/check/update sequence with SQLite `BEGIN IMMEDIATE`, so concurrent requests cannot pass a stale attempt-count check and exceed the five-attempt limit. The verification channel's already-confirmed state is checked before the shared retry limit, making successful confirmation idempotent without reopening an unverified channel.
- [x] Regression test confirms a previously verified email channel continues to return success idempotently after the shared attempt limit is reached, while the still-unverified phone channel returns HTTP 429.
- [x] LPK Management CI push run [#47407499552](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47407499552) and pull-request run [#47407510415](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47407510415) on commit `969dc8b7cfbab762c83ddd78169f0fac35e7118e`: SUCCESS. Both completed Node syntax checks and `npm run test:lpk`.
- [ ] Real email/SMS provider delivery, production secret handling, resend/rate-limit behavior under multi-process load, and browser registration E2E remain pending external acceptance.


## Password-reset replay and concurrency hardening — 2026-12-05

- [x] Password-reset confirmation now runs the lookup, attempt-limit check, OTP validation, password update, session revocation, and one-time token deletion in a single SQLite `BEGIN IMMEDIATE` transaction.
- [x] Concurrent confirmations using the same valid reset code are covered by an integration test; exactly one request succeeds and the other receives HTTP 400. The existing test also confirms old sessions are revoked and the previous password no longer works.
- [x] Correct email-format validation is retained in the confirmation endpoint.
- [x] LPK Management CI push run [#47408181517](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47408181517) and pull-request run [#47408193938](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47408193938) on commit `764effcd33351782c27c393e3d5fa3bd120ee634`: SUCCESS. Both completed Node syntax checks and `npm run test:lpk`.
- [ ] Live email delivery, multi-process production load, user-facing browser recovery E2E, and production deployment acceptance remain pending.


## Exam publication and question-bank locking — 2026-12-05

- [x] Individual question creation now uses `BEGIN IMMEDIATE` and reloads the exam publication state inside the transaction before inserting. A question cannot be added after publication, including when an edit request races with publication.
- [x] Exam publication now uses `BEGIN IMMEDIATE`, rechecks the exam and question count while holding the write lock, and performs a conditional `published=0` update before audit/commit.
- [x] Added a concurrent integration test that races question creation against publication. The publication must succeed; the question edit may only succeed if it commits first, otherwise it must receive HTTP 409. The final exam remains published.
- [x] After correcting the learner exam-list fixture to include the newly published exam, CI push run [#47408772831](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47408772831) and pull-request run [#47408780358](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47408780358) on commit `b2ac748594c4fad6dd376c5edb626a99b40c8b6c`: SUCCESS. Node syntax checks and `npm run test:lpk` passed.
- [ ] Browser-based exam authoring and concurrent multi-process acceptance remain open.


## Follow-up verification — 2026-12-05

- [x] Exam publication/question-edit concurrency passed CI push #811 and PR #812 on commit `b2ac748594c4fad6dd376c5edb626a99b40c8b6c` (see workflow evidence linked in repository Actions).
- [x] Attendance follow-up: a proposed cross-session overwrite test assumed a single row per participant/date. The test showed the application accepts separate session entries on the same date, so the proposed guard and that invalid test were reverted; no attendance behavior change remains from that experiment.
- [x] Final branch validation after the revert: push #820 and PR #821 passed Node syntax checks and `npm run test:lpk`.


## Practical assessment evidence final-state protection — 2026-12-05

- [x] After antivirus scanning completes, evidence upload now opens `BEGIN IMMEDIATE` and reloads the practical assessment status before inserting the evidence record. If the assessment is no longer `scheduled`, the transaction is rolled back, the temporary private file is removed, and the API returns HTTP 409.
- [x] Added integration coverage confirming evidence upload is rejected after an assessment has been graded.
- [x] LPK CI push run #828 and pull-request run #829 passed Node syntax checks and `npm run test:lpk`.
- [ ] Real ClamAV host acceptance, scanner timeout behavior on the target host, and multi-process filesystem/database failure drills remain pending.


## Certificate issuance current-status protection — 2026-12-05

- [x] Certificate creation now starts `BEGIN IMMEDIATE` and reloads the participant status and enrolled program inside the transaction before inserting. A participant who is no longer `completed` cannot receive a certificate based on a stale pre-transaction read.
- [x] Integration test changes a participant from `completed` to `active`, confirms certificate issuance is rejected with HTTP 400, then restores the completed state for the remaining certificate checks.
- [x] LPK CI push run #834 and pull-request run #835 passed Node syntax checks and `npm run test:lpk`.

## Practical evidence and certificate CI evidence — 2026-12-05

- [x] Practical evidence upload rechecks assessment status inside a write transaction after scanning; uploads after grading are rejected with HTTP 409 and the temporary file is removed. Integration test verifies the post-grading rejection.
- [x] LPK CI push run #828 and pull-request run #829 passed Node syntax checks and `npm run test:lpk`.
- [ ] Real ClamAV host acceptance, scanner timeout behavior on the target host, multi-process filesystem/database failure drills, and production certificate workflow acceptance remain pending.


## Additional report correctness hardening — 2026-12-05

- [x] Alumni report now separates total follow-up events from unique graduates. Employment status distribution and employment rate use each graduate's latest follow-up record within the selected date range (date, then record ID as deterministic tie-breaker), preventing repeated follow-ups from inflating the graduate denominator or employment count.
- [x] Regression coverage adds two follow-up events for the same graduate with different statuses; the report must return two events, one unique graduate, and the latest status only.
- [x] CI verification passed: push run [#47410647187](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47410647187) completed dependency installation, Node syntax checks and `npm run test:lpk`; pull-request checks [#47410656771](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47410656771), [#47410656822](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47410656822) and [#47410656774](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47410656774) all completed successfully for the tested source commit.


## Report authorization and database restore hardening — 2026-12-05

- [x] Added role-boundary integration checks for finance reconciliation, global operational reports, alumni reports, and audit-log access. Finance Officer access to finance reconciliation is intentionally allowed; Finance Officer, instructor, assessor, and participant roles are denied global operational/alumni reports and the global audit log. Instructor, assessor, and participant roles are denied finance reconciliation.
- [x] Added finance CSV formula-injection regression coverage for descriptions beginning with spreadsheet formula characters.
- [x] Restore now rejects the live database as its own source, validates the backup read-only, stages and verifies the replacement before atomically renaming it into place, retains a pre-restore safety copy, and verifies the restored database. The service must still be stopped before restore.
- [x] Added tests rejecting a live-database self-restore and a corrupt backup while retaining the existing verified backup/restore round-trip test.
- [x] An initial role-boundary test incorrectly expected Finance Officer to be denied the finance report; CI exposed the mismatch. The test was corrected to match the intended least-privilege finance role, not to weaken the application authorization.
- [x] LPK CI push run [#47411888667](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47411888667) on commit `8c51ad9f7feb6a38cd3dfd9f35de54e7039051d5`: SUCCESS. Node syntax checks and `npm run test:lpk` passed.
- [ ] Clean-clone installation, migration rollback, independent restore drill on the target host, and production backup scheduling/retention remain open.


## Learning-material URL safety regression — 2026-12-05

- [x] Added integration coverage proving learning-material creation rejects `javascript:`, `data:`, `file:` and protocol-relative URLs with HTTP 400, while allowing an omitted optional URL. The existing server-side validation accepts only absolute HTTP/HTTPS URLs.
- [x] The first CI attempt exposed an outdated fixture count after adding the extra optional-link material; the expected learner material count was corrected from 2 to 3. The application behavior was unchanged.
- [x] Corrected regression suite passed LPK Management CI push run [#47415595709](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47415595709) on exact commit `821966b75a3461e3bc06f147065f2687595890fa`; dependency installation, both Node syntax checks and `npm run test:lpk` succeeded.
- [ ] This targeted regression does not replace broader browser E2E and authorization acceptance gates.


## Instructor attendance isolation regression — 2026-12-05

- [x] Added a two-cohort/two-instructor integration scenario: the second instructor can record attendance for their assigned session; the first instructor cannot read that participant's attendance or submit attendance against the second instructor's session.
- [x] Initial CI run [#47415961150](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47415961150) caught a stale operations-report fixture count after adding the second attendance record. The expected aggregate was corrected from 1 to 2; no application code was changed.
- [x] Corrected regression suite passed LPK Management CI push run [#47416050777](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47416050777) on test commit `ef11d5e7e1b22380f5fe86e50924fcef06d0b48d`; dependency installation, both Node syntax checks and `npm run test:lpk` succeeded.
- [ ] This targeted attendance test does not complete the broader instructor authorization matrix.


## Current branch-head verification — 2026-12-05

- [x] GitHub Actions LPK Management CI run [#47416117711](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47416117711), workflow run #883, verified exact branch-head commit `6e4f40634097ed82ce9e5743eb84e0f82e7ce7f0`: SUCCESS. Dependency installation, Node syntax checks for `src/server.js` and `scripts/bootstrap-admin.mjs`, and `npm run test:lpk` all completed successfully.
- [ ] This is automated CI evidence only. It does not close the outstanding browser E2E, clean-clone installation, live email/SMS/WhatsApp, production antivirus, host-level backup/restore, security review or institution sign-off gates. PR #6 remains Draft and unmerged.


## Account lifecycle authorization regression — 2026-12-05

- [x] Added an integration scenario proving an already-authenticated instructor session immediately receives updated permissions after promotion to LPK Admin, loses those permissions immediately after role downgrade, and receives HTTP 401 after account deactivation even when the old session cookie is still presented.
- [x] LPK Management CI push run [#47416999239](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47416999239) and PR run [#47417008014](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47417008014) both SUCCESS on exact commit `2a8a6b9be8f973ae8d82205a47a8437698dbf3cc`; dependency installation, server/bootstrap syntax checks and `npm run test:lpk` passed. Related schema/runtime and repository-wide University test checks [#47417007909](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47417007909) and [#47417008106](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47417008106) also passed.
- [ ] Finance-only flag transitions, user deletion/reassignment, complete per-endpoint role matrix, and host/browser acceptance remain open. This test is not evidence that all account lifecycle cases are complete.
- [x] Cross-participant exam-attempt ownership regression: a second authenticated participant receives HTTP 403 when attempting to submit another participant's active exam attempt; the authenticated owner can still submit afterward. The test is placed after operational-report fixture assertions so it does not contaminate report counts. LPK CI run `47445973929` on commit `62476e9321498bc249291aecb93eeb971745dcdd`: SUCCESS, **18 tests passed / 0 failed**; Node syntax checks and `npm run test:lpk` passed. This is a targeted exam-attempt ownership check, not completion of the full authorization matrix.

## Cross-participant exam-attempt ownership regression — 2026-12-05 (continued)

- [x] Added a second authenticated participant scenario: the non-owner receives HTTP 403 when submitting another participant's active exam attempt; the authenticated owner can still submit after the denied request.
- [x] The first test placement changed operational-report fixture totals. The scenario was moved after report assertions; no application behavior was changed by this correction.
- [x] Corrected integration suite passed LPK Management CI push run [#47445973929](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47445973929) and pull-request run [#47445983810](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47445983810) on exact commit `62476e9321498bc249291aecb93eeb971745dcdd`: SUCCESS. Tracker evidence records 18 tests passed / 0 failed; Node syntax checks and `npm run test:lpk` passed.
- [ ] This closes only the cross-participant exam-attempt submission case. Systematic participant IDOR coverage across every resource, full role × object × action authorization, browser E2E and production-host acceptance remain open.

## Participant cross-cohort assignment visibility — 2026-12-05

- [x] Added a second-cohort participant regression asserting the participant can see the assignment in their enrolled cohort and cannot see an assignment belonging to another cohort. This is a targeted assignment-list IDOR check; it does not complete participant IDOR coverage for other resources.
- [x] Initial test commit `bc9bd7138fe580435d2cecd8a486ebca73e669e4` failed CI because an `await` expression was placed inside a non-async array callback. The failure was isolated to test syntax; server and bootstrap syntax checks passed.
- [ ] Corrected test expression in commit `5f5359f9adf74ba3c560f911b135a08afbedf593`; await fresh LPK CI verification. Broader role × object × action, browser E2E and host acceptance remain open.


## Cross-cohort assignment visibility test fixture correction — 2026-12-05

- [x] CI run `47483770382` on commit `5f5359f9adf74ba3c560f911b135a08afbedf593` completed syntax checks but exposed a test-fixture ordering defect: the new assertion referenced `assignmentData` before its declaration. The failure was in the regression test, not evidence of a production endpoint failure.
- [x] Corrected the assertion to compare the known first-cohort assignment title (`Praktik HTML`) instead of a later-declared variable. Correction committed as `262385a3189d2dffa4dd3cd4d89c36f60245419a`.
- [ ] Await CI verification for the corrected test. The assignment visibility scenario and broader authorization/IDOR, browser E2E, and host acceptance remain open until verified.

- [x] Corrected test passed LPK CI push run [#47483885624](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47483885624) and pull-request run [#47483891308](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47483891308) on commit `262385a3189d2dffa4dd3cd4d89c36f60245419a`: SUCCESS. Both completed dependency installation, Node syntax checks and `npm run test:lpk`; test result **18 passed / 0 failed**.


## Participant ownership regression verification — 2026-12-05

- [x] Commit `78668789350a51af8c7462d136e08e706a6e41ba` passed LPK CI run [#47484033290](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47484033290): dependency installation, both Node syntax checks, and `npm run test:lpk`; **18 tests passed, 0 failed**.
- [x] Added participant ownership assertions for participant directory, attendance, cohort materials, and submissions. CI evidence above validates this commit.
- [ ] Added instructor cohort isolation assertions in commit `03c4bd479cfaf02857aba4f3c0532f7e6cf145aa`: instructor participant list, attendance, materials, and submissions must be restricted to assigned cohort. Await CI run and inspect failures before marking verified.
- [ ] Broader endpoint-by-endpoint IDOR review, browser E2E, clean installation, backup/restore, and production-host acceptance remain open.


## Instructor participant-directory isolation — 2026-12-05

- [x] Added a cross-cohort regression: an instructor assigned to cohort 1 cannot see a participant enrolled only in cohort 2 in the participant directory; the instructor assigned to cohort 2 can see that participant. This complements the existing cohort-scoped attendance, materials, assignments and submission checks.
- [x] Verified on exact commit `030d2059373dd9269cabdaa6f2b3df21d35fbf19`: GitHub Actions LPK Management CI push run [#47520379153](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47520379153) — SUCCESS; dependency installation, server/bootstrap syntax checks and `npm run test:lpk` passed, **18 tests passed / 0 failed**.
- [ ] This is a targeted instructor directory isolation regression, not completion of the full role × object × action matrix. Browser E2E, clean-clone installation, live OTP provider acceptance, production ClamAV, host restore drill, security/privacy/accessibility review and institutional sign-off remain open. PR #6 remains Draft and unmerged.

## Follow-up verification — 2026-12-06

- [x] Certificate identity safety tightened: when official identity is not approved, generated certificate institution name is now blank rather than using a generic institution label. Logo and authorized-signature assets remain omitted unless identity approval is verified.
- [x] Added a regression test asserting the pending-identity certificate path does not inject a fabricated institution name and does not render unapproved logo/signature assets.
- [x] LPK Management CI push run [#47593735732](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47593735732) on commit `aa8f2f216d140e1d81ecc7fced23de3bf35c8aba`: **SUCCESS**. Dependency installation, Node syntax checks and `npm run test:lpk` all completed successfully. No test count is asserted without the job log output.
- [ ] This targeted certificate regression and green CI do not close official identity approval, certificate wording acceptance, browser E2E, complete authorization/IDOR, provider delivery, real ClamAV host acceptance, clean-install/restore drills or production hardening.


## Current branch-head CI verification — 2026-12-06

- [x] GitHub Actions LPK Management CI run [#47594023122](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47594023122) verified exact branch-head commit `b968510e9a632c7f4e260419ed3b45c463001a15`: **SUCCESS**.
- [x] The successful job completed dependency installation, `node --check apps/lpk-management/src/server.js`, `node --check apps/lpk-management/scripts/bootstrap-admin.mjs`, and `npm run test:lpk`.
- [x] The captured test output reports **19 tests passed, 0 failed, 0 skipped**.
- [x] The browser smoke checks include guarded session-revocation UI, essay-exam authoring/completion/manual grading, role-specific refresh and page scoping, atomic question-bank import UI, blank unapproved institution identity on generated certificates, and HTML escaping of hostile participant/applicant text.
- [ ] This run is automated CI evidence only. Browser E2E across the complete applicant-to-certificate journey, the full authorization/IDOR matrix, real OTP provider delivery, real ClamAV host verification, retention/privacy review, clean-host installation/restore drills, production hardening, and institutional approval remain outstanding. PR #6 must remain Draft and unmerged.


## Atomic database backup hardening — 2026-12-06

- [x] Backup snapshots are now written to a unique staging file in the destination directory, integrity/foreign-key checked, then atomically renamed into place.
- [x] A destination lock prevents concurrent backup processes from writing to the same target. Existing backup files remain protected from overwrite.
- [x] Failure cleanup removes only the current process's staging file and lock; a lock owned by another process is left untouched.
- [x] Added regression assertions for staging/lock cleanup after success, refusal to overwrite an existing backup, and safe failure when a destination lock already exists.
- [x] LPK Management CI push run [#47608782142](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47608782142) on commit `a98f95ff34a61dbe5a32844fe1e4852ffdc24e79`: **SUCCESS**. Dependency installation, Node syntax checks and `npm run test:lpk` passed; captured test output reports **19 passed, 0 failed, 0 skipped**.
- [ ] This verifies automated backup/restore behavior on the CI runner only. A clean-host restore drill, interrupted-process/disk-full simulation, backup storage access controls, and operational runbook sign-off remain open.


## Project management — 20 virtual workstreams — 2026-12-06

- [x] Created `docs/20-VIRTUAL-WORKSTREAM-PLAN.md` defining 20 coordinated delivery lanes, dependencies, acceptance evidence, release controls and institution/deployment blockers.
- [x] Work is organized into three waves: release foundations/security; end-to-end business modules; independent operational and institutional acceptance.
- [x] Explicit controls retained: no cloud deployment, synthetic data only, loopback-only development service, PR #6 Draft/unmerged, and official institution identity/logo/signature/seal remain blank until formally approved.
- [ ] Workstream assignments describe the managed execution plan; they are not a claim that 20 independent human workers or autonomous agents are executing in parallel.
- [ ] The plan does not close any technical or institutional acceptance gate by itself. Each team exit criterion requires reproducible evidence recorded here before DONE.


## CSV spreadsheet-formula hardening — 2026-12-06

- [x] Finance CSV export now neutralizes formula-leading text even when whitespace or control characters precede `=`, `+`, `-` or `@`. This also protects legacy/imported values that may bypass current input trimming.
- [x] Regression coverage exercises direct formula prefixes, leading spaces and a leading tab in stored report text.
- [x] LPK Management CI run [#47609478014](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47609478014) on exact commit `631ae3933fa3419dfea3407faaf66bf5cdc143c8`: **SUCCESS**; dependency installation, server/bootstrap syntax checks and `npm run test:lpk` passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] This closes the targeted CSV formula-injection regression only. Full report authorization/date-range review, broader security matrix and all other release acceptance gates remain open.


## Finance CSV export authorization regression — 2026-12-06

- [x] Added role-boundary tests for the finance CSV endpoint: Finance Officer and administrator can export; instructor, assessor and participant accounts receive HTTP 403.
- [x] Added invalid calendar date rejection coverage for CSV exports.
- [x] LPK Management CI run [#47609605369](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47609605369) on exact code commit `677fb1ae2704589f5420d35eecd5631701f67341`: **SUCCESS**; dependency installation, server/bootstrap syntax checks and `npm run test:lpk` passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] This verifies the tested finance CSV role boundaries and date validation only; the complete authorization matrix and other release gates remain open.


## Pull-request head verification — 2026-12-06

- [x] GitHub Actions LPK Management CI pull-request run [#47609650779](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47609650779) completed successfully on the exact current PR head `bff2b19a0b161dc270992cf074c2a86f7137caac`.
- [x] The job completed dependency installation, Node syntax checks for the application server and administrator bootstrap script, and `npm run test:lpk`.
- [x] Captured test output confirms **19 tests passed, 0 failed, 0 skipped**.
- [ ] This is repeatable CI verification, not browser E2E or production acceptance. All previously listed external, operational, privacy, security-matrix and institutional release gates remain open; PR #6 stays Draft and unmerged.


## Applicant verification single-use transaction — 2026-12-06

- [x] Public application creation now consumes the completed email + phone verification record inside a SQLite `BEGIN IMMEDIATE` transaction. The application insert and verification-token deletion commit together; failed or replayed verification cannot leave a second application behind.
- [x] Added integration regression: after a successful public application, replaying the same verification ID is rejected with HTTP 403.
- [x] CI run [#47610272225](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47610272225) completed successfully on code commit `a8ff4a765e95765346bf0d94ceb33d960c1a909b`: dependency install and both Node syntax checks passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] This closes only single-use verification consumption. Real OTP provider delivery/retry/outage acceptance remains a deployment gate; broader browser E2E and full authorization/IDOR matrix remain open.


## Follow-up verification — 2026-12-06 (concurrent applicant token use)

- [x] Public applicant submission now has a concurrency regression: two simultaneous requests using the same verified email-and-phone token must produce exactly one HTTP 201 and one HTTP 403; a subsequent replay is also denied. This validates the SQLite `BEGIN IMMEDIATE` single-use token transaction under competing requests.
- [x] LPK Management CI run [#47612539401](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47612539401) on commit `c6f3a5f265b9ecf93ea8df96da5475186dd40edd`: SUCCESS. Dependency installation, server/admin-bootstrap syntax checks, and `npm run test:lpk` passed; **19 tests passed / 0 failed / 0 skipped**.
- [ ] This targeted test does not close real OTP provider delivery, public portal browser E2E, privacy/retention acceptance or the full authorization matrix. All existing release gates remain open until independently evidenced.


## Finance-only privilege flag lifecycle — 2026-12-06

- [x] Added a regression using an already-authenticated Finance Officer session: removing `finance_only` immediately grants the underlying admin role's dashboard permission; restoring `finance_only` immediately removes that permission while preserving access to invoices.
- [x] LPK Management CI push run [#47615753285](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47615753285) on exact test commit `04981cf3e473e9bf9f8ec3f2c3f518fc117556e3`: **SUCCESS**. Dependency installation, server/bootstrap syntax checks and `npm run test:lpk` passed; captured output confirms **19 tests passed, 0 failed, 0 skipped**.
- [ ] This closes only the Finance Officer flag-transition regression. Full role × object × action authorization, browser E2E, real OTP/ClamAV host acceptance, privacy/retention, clean-host restore and institution approval remain open.


## Public certificate data minimization — 2026-12-06

- [x] Public certificate print no longer queries or displays the participant's internal registration number. Public print retains the certificate number and the fields needed for certificate presentation/verification.
- [x] Regression asserts that the public printable certificate does not contain the synthetic participant registration number.
- [x] LPK Management CI push run [#47617241585](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47617241585) on exact commit `b264f7954b00556bc1ff5ccdb129901c7f4aefcb`: **SUCCESS**; server and bootstrap syntax checks passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] Public certificate verification still discloses certificate number, participant name and program name by design. Institution/privacy owner must approve this disclosure model and certificate number entropy/rate-limiting before public release. This targeted minimization does not close the broader privacy review or browser E2E gate.


## Applicant OTP abuse throttling — 2026-12-06

- [x] Public email + phone verification-code requests are now throttled by source IP: five requests are permitted per 15-minute window; the sixth request is rejected with HTTP 429 and a 15-minute lock. The existing per-email/phone cooldown remains in place.
- [x] Integration regression confirms the first five requests from one test IP succeed and the sixth is rejected.
- [x] LPK Management CI push run [#47617373529](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47617373529) on exact commit `0f2d9537fca3a17ac599f8650099dd1fce9b585d`: **SUCCESS**; syntax checks passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] This is application-level IP throttling. Production reverse-proxy/client-IP configuration, distributed rate limiting across multiple application instances and provider-side spend limits still require deployment acceptance.


## Certificate print image policy regression — 2026-12-06

- [x] Fixed the printable certificate Content Security Policy: the document now explicitly allows same-origin QR images and approved embedded institution logo/signature data URLs while retaining a deny-by-default policy for other resource types.
- [x] Added an integration assertion for the exact certificate print response header, alongside existing checks for QR generation and approved identity assets.
- [x] LPK Management CI pull-request run [#47624565258](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47624565258) on commit `8b6cf53fb645c8b72df16afaaba7e1289c9a26a2`: SUCCESS; dependency install, syntax checks and `npm run test:lpk` completed; **19 tests passed, 0 failed**.
- [ ] This is a targeted certificate rendering/security-header regression only. It does not close browser E2E, full authorization/IDOR, provider/host, privacy, operational or institutional acceptance gates.

## Finance refunds and controlled invoice voiding — 2026-12-06

- [x] Added a persistent refund ledger linked to each payment, including refund amount/date, mandatory reason, reference and actor; the ledger is created additively at application startup for existing databases.
- [x] Added Finance Officer / administrator API and UI actions to issue partial or full refunds. Refunds are transaction-protected and cannot exceed the unrefunded amount of the original payment.
- [x] Invoice balances and finance reconciliation now use net receipts; period reconciliation subtracts refunds by refund date, and cancelled invoices are excluded from invoice and outstanding totals.
- [x] Invoice voiding is available only when net payments are zero; a non-zero payment balance blocks voiding. The required void reason is stored in the audit log.
- [x] Added integration coverage for partial refund, over-refund rejection, blocked void before refund, full refund, and successful void after net balance reaches zero.
- [x] LPK Management CI push run [#47625967609](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47625967609) and pull-request run [#47625971863](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47625971863) on exact application commit `3c6daff84fe3c9183f8667a1cfe26b92d940117f`: **SUCCESS**; Node syntax checks and `npm run test:lpk` passed; **19 tests passed, 0 failed, 0 skipped**.
- [ ] This closes the targeted refund/void workflow only. Finance role × object × action authorization, complete browser E2E, external provider acceptance, production reverse-proxy/HTTPS/secrets/monitoring, backup restore on a clean host and institution approval remain open release gates. PR #6 remains Draft/unmerged; no cloud deployment has been performed.

## Finance refund / invoice void browser controls — 2026-12-06

- [x] Finance screens now expose refund actions against the remaining refundable payment balance and invoice cancellation only when the net amount paid is zero; actions require a reason and refresh the ledger after completion.
- [x] Added frontend smoke coverage for the refund and void controls, their API bindings, persistent refund ledger, audit events and server-side void guard.
- [x] LPK Management CI push run [#47626080963](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626080963) on exact commit `33ae0bdd54fb124f5b62895c58451356cd82ce4d`: **SUCCESS**; Node syntax checks and `npm run test:lpk` passed; **20 tests passed, 0 failed, 0 skipped**.
- [ ] The verified scope is the finance refund/void workflow and its targeted controls, not full LPK release acceptance. External OTP/email provider, real ClamAV host, full authorization/IDOR matrix, applicant-to-certificate browser E2E, clean-host restore drill, production infrastructure and formal institution identity approval remain outstanding.

## Versioned refund schema and finance operating instructions — 2026-12-06

- [x] Moved the refund ledger schema into additive migration `migrations/002_payment_refunds.sql`; existing installations apply it idempotently at server startup after the base schema.
- [x] Added regression assertions for the migration table, payment foreign key, positive-amount constraint and server migration loading.
- [x] Updated the administrator user manual with refund entry, mandatory reason/date, refundable-balance limit, zero-net invoice void rule and net reconciliation behavior.
- [x] LPK Management CI push run [#47626292235](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626292235) on exact code/test commit `21bb8d166c5a5f69774bf7c552c880b3eb8dc6a0`: **SUCCESS**; server/bootstrap syntax checks and `npm run test:lpk` passed; **20 tests passed, 0 failed, 0 skipped**.
- [ ] This verifies the additive migration and finance workflow only. All other release gates in this tracker remain in force.

## Finance action authorization regression — 2026-12-06

- [x] Added negative API assertions proving a participant session receives HTTP 403 when attempting either a payment refund or invoice void, even with valid CSRF token and resource IDs.
- [x] LPK Management CI push run [#47626396551](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626396551) on exact test commit `491e5121991247a8f02696f3ed24e836a9f9507b`: **SUCCESS**; syntax checks and `npm run test:lpk` passed; **20 tests passed, 0 failed, 0 skipped**.
- [ ] This closes only the participant-denial checks for the two new finance actions. The complete role × object × action matrix remains open.

## Finance refund history visibility — 2026-12-06

- [x] Finance Officer and administrator workspaces now show the refund ledger with invoice, participant, amount, refund date, reason, reference and acting user; original payment receipts remain visible separately.
- [x] Added frontend smoke assertions for the refund-history panel and both role-specific render paths.
- [x] LPK Management CI push run [#47626490182](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626490182) on commit `5f98df279f2d7ba569f03b4f61c82131947fa49d`: **SUCCESS**; syntax checks and `npm run test:lpk` passed; **20 tests passed, 0 failed, 0 skipped**.
- [ ] This closes refund history visibility only; it does not complete all finance reports, full role/object authorization, browser E2E or production acceptance.

## Refund ledger backup and restore coverage — 2026-12-06

- [x] Backup/restore integration fixture now applies both base and refund-ledger migrations, creates a payment plus refund, and verifies that backup, restore and pre-restore safety copy all preserve the refund ledger record.
- [x] LPK Management CI push run [#47626626705](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47626626705) on commit `9f4d9e7059fca4cd8e8ad6d16dc2328fb4325f51`: **SUCCESS**; syntax checks and `npm run test:lpk` passed; **20 tests passed, 0 failed, 0 skipped**.
- [ ] This verifies CI backup/restore preservation for the new refund ledger. A separate clean-host restore, interrupted-process/disk-full simulation, backup storage access-control review and production backup schedule remain outstanding.


## Question-bank import integrity guard — 2026-12-06

- [x] Updated the import transaction to reject question-bank imports when the target exam already has any recorded attempt, matching the existing edit-lock rule.
- [x] The attempt check runs inside `BEGIN IMMEDIATE`; rejected imports roll back before any question rows are inserted.
- [ ] Include this guard in the single consolidated acceptance pass: import into a no-attempt draft succeeds; import after an attempt returns HTTP 409; question count and existing attempt answers remain unchanged. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.


## Exam configuration validation — 2026-12-06

- [x] Corrected exam creation defaults so a legitimate passing score of `0` is preserved rather than silently replaced with `70`; an explicitly supplied zero duration is rejected instead of silently changed to 60 minutes.
- [x] Validate the optional program reference before insert, trim and bound exam titles, and retain the existing duration, passing-score, attempts and retake-delay limits.
- [ ] Consolidated acceptance should cover omitted defaults, passing score 0 and 100, invalid duration 0/601, invalid or nonexistent program IDs, and title whitespace/length. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.


## Program master-data validation — 2026-12-06

- [x] Program creation now trims and validates code/name, bounds description length, and requires duration hours to be a safe integer from 0 through 100,000 before database insertion.
- [x] Invalid values return HTTP 400 rather than reaching SQLite with malformed numeric values; the existing schema uniqueness constraint remains authoritative for duplicate program codes.
- [ ] Consolidated acceptance should cover whitespace-only and overlong fields, duplicate codes, omitted duration, negative/fractional/oversized duration, and valid zero-hour programs. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.


## Participant registration validation — 2026-12-06

- [x] Participant creation trims registration number/name/contact values and enforces field-length limits.
- [x] Optional email is format-checked; participant status is restricted to the schema's supported lifecycle values; optional program IDs must reference an existing program.
- [x] Invalid participant payloads return HTTP 400 before insertion; duplicate registration numbers remain protected by the database unique constraint.
- [ ] Consolidated acceptance should cover valid no-program registration, valid program assignment, invalid email/status/program, overlong fields, and duplicate registration number. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.


## Assignment creation validation — 2026-12-06

- [x] Assignment max score now defaults to 100 only when omitted; an explicitly submitted zero is rejected rather than silently replaced.
- [x] Assignment title and instructions now have explicit length limits before insert, alongside the existing cohort, deadline and positive score checks.
- [ ] Consolidated acceptance should cover omitted/default score, explicit zero/negative/over-limit score, long title/instructions and invalid cohort/date. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.

## Practical assessment duplicate-conflict handling — 2026-12-06

- [x] Assessor assignment now returns HTTP 409 with a clear conflict message when the same assessor is assigned to the same cohort again, instead of exposing a database uniqueness error as an internal server failure.
- [x] Practical assessment scheduling now returns HTTP 409 when the same cohort/participant/competency-unit/date combination already exists; the database uniqueness rule remains the final concurrency guard.
- [ ] Consolidated acceptance should verify first assignment/schedule succeeds, duplicate requests return 409, and no duplicate rows or audit entries are created. No separate test run was started, per the owner's instruction to complete implementation before consolidated testing.

## Admissions validation and cohort enrollment conflict handling — 2026-12-06

- [x] Admission document requirements now validate program IDs and bounded document codes/titles; duplicate codes within a program return HTTP 409 instead of an unhandled database error.
- [x] Application registration now trims and bounds application number, applicant name, email, phone, education, address and notes; validates email and active program; duplicate application numbers return HTTP 409.
- [x] Cohort enrollment now translates duplicate participant/class membership into HTTP 409 while preserving the unique database constraint.
- [ ] Consolidated acceptance should cover valid and invalid admission requirements, duplicate requirement codes/application numbers, field-length boundaries, and duplicate cohort enrollment with no duplicate audit rows. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.

## Practical competency metrics in operational reporting — 2026-12-06

- [x] Operational report API now includes completed practical-assessment count, average score, competent/not-yet-competent totals and competency rate for the selected assessment-date range.
- [x] Operational CSV export includes the same practical-assessment metrics, keeping JSON and export reporting aligned.
- [x] LPK report screen now displays the practical competency metrics alongside attendance, exam, instructor and certificate indicators.
- [ ] Consolidated acceptance should compare practical-assessment API totals, screen values and CSV rows for an identical date range, including an empty range and mixed outcomes. No separate test run was started, per the owner's instruction to finish implementation before consolidated testing.

## Program-level academic outcomes in operational reporting — 2026-12-06

- [x] Operational report API now returns a per-program participant breakdown: total registered, active, completed and withdrawn participants, including programs with zero participants.
- [x] Operational CSV export includes the same program-level counts.
- [x] LPK report screen displays each program's participant outcomes.
- [x] User manual updated to describe program-level and practical-competency reporting.
- [ ] Consolidated acceptance should reconcile program totals against participant records, include programs with no participants, and compare API/screen/CSV for the same report period. No separate test run was started; implementation-first instruction remains in effect.

## Certificate revocation workflow in administration UI — 2026-12-06

- [x] Certificate list now exposes a revoke action only to LPK administrators and only for certificates currently marked valid.
- [x] Revocation requires an explicit confirmation, calls the existing server-side protected endpoint, and refreshes the list after success.
- [x] Participants retain read-only certificate viewing/printing; no revoke control is rendered for them.
- [x] User manual documents the revocation workflow and clarifies that revoked certificates cannot be reactivated through this screen.
- [ ] Consolidated acceptance should verify admin authorization, participant read-only behavior, successful revocation, public verification status after revocation, and rejection of repeated revocation. No separate test run was started, per the implementation-first instruction.

## Expiry-aware certificate register — 2026-12-06

- [x] Certificate API exposes an effective verification status that distinguishes valid, expired, and revoked certificates without overwriting the original issuance status.
- [x] Certificate list displays issue date, expiry date, and the effective verification status to administrators and the certificate owner.
- [x] Administrator revocation remains available for records whose issuance status is valid, including records that have passed their expiry date.
- [x] User manual explains expiry-aware status display.
- [ ] Consolidated acceptance should compare API, UI, print/QR verification and CSV status for unexpired, expired, and revoked certificates, including timezone/date-boundary cases.


## Editable client PowerPoint generator — 2026-12-06

- [x] Added `scripts/build-client-presentation.py`, a reproducible builder that converts the approved 12-slide Markdown source into an editable 16:9 PPTX.
- [x] Documented the command, dependency and output path in the LPK README.
- [x] The generator preserves the release-status disclaimer and keeps institution identity, official logo, signatory and public HTTPS identity unfilled.
- [ ] Generate and visually review the PPTX in the build environment; confirm text fit and slide order before client delivery. The binary deck has not yet been generated or visually accepted.
- [ ] Keep all feature claims aligned with the current implementation and acceptance status; this presentation does not imply production readiness.


## Pending institution identity configuration — 2026-12-06

- [x] Made the public HTTPS URL optional while institution identity status is pending, so an LPK can save settings without inventing an unapproved URL.
- [x] Kept strict HTTPS validation whenever a public URL is supplied; credentials, query strings and fragments are rejected.
- [x] Made the official HTTPS URL mandatory when changing identity status to verified, alongside institution name/address, signatory name/title, approved logo and signature.
- [x] Removed browser-level required validation from the pending-state URL field and clarified the workflow in the Indonesian user manual.
- [ ] Consolidated acceptance should cover saving all identity fields blank in pending state, valid/invalid optional URLs, and rejection of verified status when any official identity item is missing. No repeated tests run during implementation.

## Pending institution URL runtime fallback — 2026-12-06

- [x] Server URL resolution now falls back to the local internal origin when the approved public URL is intentionally blank, so pending identity settings do not make response/security-header generation fail.
- [ ] Consolidated acceptance should save pending identity with a blank public URL, then confirm settings reads, health response, login/session responses and other API responses remain available; verified identity must still require a valid HTTPS URL.

## Attendance reporting export — 2026-12-06

- [x] Added administrator-only attendance CSV export with required inclusive date range and strict calendar-date validation.
- [x] Export includes attendance date, participant registration/name, program, cohort/session, localized status, note and recording user; empty optional joins remain supported.
- [x] CSV cells are quoted and formula-injection prefixes (including leading whitespace/control characters) are neutralized; response is no-store and audited.
- [x] Added date-range download controls to the attendance module; role boundary and invalid-range acceptance remain part of consolidated acceptance.
- [ ] Acceptance pending: admin export contents/date boundaries, invalid/reversed dates, non-admin denial, formula-injection samples and audit event.


## Administrator practical-evidence review UI — 2026-12-06

- [x] Administrator practical-assessment list now loads the private evidence metadata and renders the protected download link, file size and antivirus scan status for each scheduled/completed assessment.
- [x] Evidence upload controls remain participant-only and are shown only while that participant's assessment is still scheduled; assessor review remains in its dedicated assigned-assessment workflow.
- [ ] Consolidated acceptance should verify administrator, assigned assessor and participant can download only authorized evidence; non-assigned roles remain denied; assessed records do not accept new uploads. No repeated tests were run during this implementation pass.


## Cohort-scoped practical-assessment participant selection — 2026-12-06

- [x] Added administrator-only `GET /api/cohorts/:id/participants` roster endpoint; it returns only participants enrolled in the selected cohort and returns 404 for an unknown cohort.
- [x] Practical-assessment scheduling now disables the participant selector until a cohort is chosen, loads only that cohort's roster, handles empty rosters and stale responses, and resets the selector after successful scheduling.
- [x] Existing schedule endpoint still independently validates cohort membership, matching program/unit and assigned assessor; UI filtering does not replace server-side authorization/validation.
- [ ] Consolidated acceptance must verify admin-only roster access, empty cohort, unknown cohort, participant membership isolation, rapid cohort switching and rejection of mismatched IDs. No repeated successful tests were rerun during this implementation pass.


## Client presentation generator completeness — implementation update (2026-12-07)

- [x] Corrected the Markdown-to-PowerPoint parser so ordinary prose paragraphs and all list items are retained instead of silently dropping non-list text.
- [x] Removed the hard limit of eight visible items per slide; the generator now renders every parsed content item and reduces font/spacing on dense slides.
- [x] Added validation that the source contains exactly 12 slides and that no slide is empty, plus presentation metadata.
- [ ] Generate the PPTX in the repository environment and visually inspect all 12 slides for text overflow, clipping, and readability. This implementation change has not been executed or visually tested yet; the Markdown remains the source of truth and no distributable PPTX is claimed.


## Audit activity search — 2026-12-07

- [x] Added an administrator-only, paginated audit search across action, entity, detail and actor name; query is parameterized and limited to 100 characters.
- [x] Added search controls to the audit panel; pagination, refresh and result count retain the current search term.
- [x] Documented the audit search workflow in the Indonesian user manual.
- [ ] Final acceptance must cover special SQL/LIKE characters, empty and no-match searches, page boundaries, 100/101-character input and non-admin denial. No tests run during implementation, per instruction to defer testing until all development is complete.

- [x] Search matching uses literal case-insensitive substring matching (`instr`) rather than SQL `LIKE` patterns, so `%`, `_`, and backslashes are treated as ordinary search characters; all values remain bound parameters.

## Audit log documentation consistency — 2026-12-07

- [x] Reconciled the older user-manual instructions with the current audit workspace: 50 records per page, searchable action/entity/detail/actor fields, previous/next navigation, and refresh behavior. Removed the obsolete reference to a fixed 200-record view.
- [ ] Final consolidated acceptance still covers audit search/pagination boundaries, administrator-only access, and sensitive-detail review. No tests were run during this documentation correction.

## Private-file restore hardening — 2026-12-07

- [x] Restore now rejects a symlink backup root, symlink asset/document directories, symlink manifest, symlink path components, non-regular file entries, duplicate manifest paths, unsafe path components, malformed SHA-256 metadata, and mismatched file size/hash before replacing live directories.
- [x] Restore refuses pre-existing staging/safety-copy destinations and rejects symlink/non-directory live asset/document roots before copying them.
- [ ] Final acceptance still must exercise valid restore, tampered manifest/content, symlinked entries, duplicate paths, interrupted restore recovery, and safety-copy retention. No tests run during implementation.

## Private-file backup hardening — 2026-12-07

- [x] Backup rejects symlinked/non-directory source roots, refuses destination/staging collisions including dangling symlinks, and prevents backup destinations from being placed inside or above private source directories.
- [x] Backup validates copied directory trees for symlinks and unsupported filesystem entries before publishing the staged archive.
- [ ] Final acceptance still must cover empty directories, missing one source directory, symlink roots/children, destination collision, interrupted publication, and manifest/content integrity. No tests run during implementation.

## Private backup/restore exact-tree validation — 2026-12-07

- [x] Backup archives now always contain both private root directories, including an empty directory when the corresponding live source is absent, so restore receives a consistent archive layout.
- [x] Restore enumerates the complete archived trees and rejects symbolic links, unsupported filesystem entries, unmanifested files, missing manifest files, duplicate paths, unsafe paths, and size/SHA-256 mismatches.
- [x] Restore copies only the verified archive tree into staging; it no longer copies arbitrary extra files that are absent from the manifest.
- [x] Restore validates the existing live private trees recursively before creating the safety copy, rejecting symlinks and special filesystem entries.
- [ ] Final acceptance must exercise valid/empty/one-root-missing backups, extra unmanifested files, missing manifest files, nested symlinks, special entries, hash/size tampering, rollback and interrupted swaps. No tests run during implementation.

- [x] Restore manifest path validation explicitly rejects Windows backslash separators as well as POSIX absolute paths and traversal components.


## Enrollment lifecycle guard — implementation update (2026-12-07)

- [x] Cohort enrollment now rejects cohorts already completed or cancelled.
- [x] Cohort enrollment now rejects participants whose lifecycle status is withdrawn or completed; existing program matching and duplicate-membership constraints remain enforced.
- [x] Added an integration regression assertion for withdrawn-participant enrollment denial.
- [ ] Confirm the automatic CI run on the branch head. Broader enrollment lifecycle acceptance, including cohort cancellation transitions and historical-record retention, remains part of the final consolidated acceptance pass.


## Closed-cohort schedule guard — implementation update (2026-12-07)

- [x] New training sessions are rejected for cohorts marked completed or cancelled.
- [x] Existing sessions cannot be moved into completed or cancelled cohorts.
- [x] Added an integration regression assertion for session creation against a cancelled cohort.
- [ ] Confirm automatic CI on the latest branch head; final acceptance still covers the full cohort/session lifecycle and browser workflow.


## Session cancellation preserves training history — implementation update (2026-12-07)

- [x] The administrator's cancel-session action now changes the session status to `cancelled` instead of deleting the session row.
- [x] Existing attendance and session references remain intact when a session is cancelled.
- [x] Schedule UI displays session status and hides edit/cancel actions for already-cancelled sessions.
- [x] Added integration assertions for cancellation, retained schedule history, and rejection of duplicate cancellation.
- [ ] Confirm automatic CI on the current branch head; final acceptance must also confirm attendance history remains queryable after cancellation and cancelled sessions cannot receive new attendance.

- [x] Cancelled sessions are rejected by the attendance API and cannot be edited through the session update API.
- [x] Added an integration regression assertion that attendance submission against a cancelled session returns HTTP 409.


## Session cancellation regression alignment — 2026-12-07

- [x] Updated the existing integration scenario: a session with attendance is now cancelled rather than expected to be deleted/rejected.
- [x] The scenario asserts that the session remains in the schedule with `cancelled` status and that its existing attendance row remains available.
- [ ] Await CI for this corrected assertion and the full integration suite.


## Learning material history lock after cohort closure — implementation update (2026-12-07)

- [x] Material edit and delete endpoints now reject changes when the associated cohort is completed or cancelled, preserving the learning record after closure.
- [x] Instructor edit/delete authorization now requires the instructor's own material and a non-cancelled training session assigned to that instructor in the cohort.
- [ ] Consolidated acceptance must cover administrator/instructor authorization, closed and active cohort behavior, cancelled-session assignment, and unchanged material records after denied requests. No tests were run during implementation, per the instruction to finish implementation before final testing.


## Terminal cohort lifecycle — implementation update (2026-12-07)

- [x] Cohorts already marked `completed` or `cancelled` can no longer be reopened or switched to another lifecycle state through the cohort update endpoint. This prevents closed cohorts from bypassing the write guards on sessions, materials, assignments, and attendance; create a new cohort for a new delivery cycle.
- [ ] Final acceptance must cover every permitted/denied cohort transition and confirm denied transitions leave the cohort and related records unchanged. No tests were run during implementation, per instruction to finish implementation before final testing.


## Training session history protection — implementation update (2026-12-07)

- [x] Session schedule, cohort, and instructor changes are rejected once attendance records reference the session, preventing historical attendance from being silently reassigned to a different date, class, or instructor.
- [x] Existing cancellation remains the controlled way to stop a session; administrators can create a replacement session without rewriting recorded attendance history.
- [ ] Final acceptance must verify locked edits after attendance exists and permitted edits before attendance exists, including no mutation on rejection. No tests were run during implementation, per instruction to complete implementation before final testing.


## Attendance transactional revalidation — implementation update (2026-12-07)

- [x] Session-backed attendance now rechecks session status, cohort status, session date, instructor assignment, and participant cohort membership inside the write transaction immediately before insert/update. This closes the gap where a session or cohort could be closed or reassigned between initial validation and persistence.
- [ ] Final acceptance must include concurrent lifecycle changes and confirm rejected writes leave attendance and its change history untouched. No tests were run during implementation, per instruction to complete implementation before final testing.


## Practical-assessment closed-cohort protection — implementation update (2026-12-07)

- [x] New assessor assignments are rejected for cohorts already completed or cancelled; the cohort status is rechecked under an immediate write transaction before insertion.
- [x] New practical assessments are rejected for completed/cancelled cohorts; cohort status, participant membership, active assessor assignment and active program competency unit are revalidated inside the write transaction before scheduling.
- [ ] Final acceptance must verify active-cohort scheduling/assignment, closed-cohort denial, concurrent closure, duplicate conflict behavior, and no mutation/audit event on rejected writes. No tests were run, per the instruction to finish implementation before final testing.


## Exam eligibility lifecycle guard — implementation update (2026-12-07)

- [x] Participants marked completed or withdrawn cannot start a new exam attempt; administrator-led attempts retain the existing administrative workflow.
- [x] Participant status and program assignment are re-read inside the immediate write transaction before creating an attempt, preventing a concurrent lifecycle/program change from bypassing eligibility.
- [ ] Final acceptance must cover registered/active participant eligibility, completed/withdrawn denial, administrator override behavior, concurrent status changes, and confirmation that denied attempts create no attempt/audit rows. No tests were run, per the implementation-first instruction.

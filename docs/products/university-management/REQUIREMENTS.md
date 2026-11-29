# University Management System — Product Requirements v0.1

**Product:** Nusatech University Management System (UMS)  
**Stage:** Specified (initial draft; not implemented)  
**Portfolio order:** After Garment Management, Retail Management, and Super App  
**Date:** 29 November 2026

## 1. Product goal
A ready-to-install university operations platform covering the student lifecycle from admissions to graduation, academic administration, teaching, finance, campus services, and institutional reporting. The system must support multi-faculty, multi-program, multi-campus structures and configurable academic calendars.

## 2. User roles
- Super Admin / University IT: institution setup, campuses, security, integrations, audit.
- Rectorate / Leadership: institution-wide dashboards and approved reports.
- Academic Bureau / Registrar: academic calendar, curriculum, course catalog, class scheduling, KRS/KHS, transcripts, graduation.
- Faculty and Program Administrators: program curriculum, cohorts, class capacity, academic approvals.
- Lecturer: teaching assignments, attendance, learning materials, assignments, grades, advising.
- Student: profile, admissions status, course registration, timetable, attendance, grades, tuition status, academic requests.
- Finance / Treasury: tuition billing, payment reconciliation, scholarships, receivables, refunds.
- Admissions: applicant intake, selection stages, document verification, offer and registration.
- Library: catalog, loans, returns, fines (MVP-lite integration or module).
- Student Affairs: activities, organizations, counseling referrals, complaints and service requests.
- HR / Lecturer Affairs: lecturer and staff master data, qualifications, workload (not full payroll in MVP).
- Auditor / Quality Assurance: read-only evidence, accreditation datasets, audit trails.

All permissions are server-enforced and scoped by institution, campus, faculty, program, and role. Student access is limited to their own records.

## 3. MVP modules
1. Institution, campus, faculty, department, study program, cohort, rooms.
2. User accounts, role-based access, scoped permissions, student and staff profiles.
3. Admissions: applicant registration, required documents, selection status, admission decision, conversion to student.
4. Academic calendar, terms/semesters, holidays, academic status.
5. Curriculum, course catalog, credits (SKS), prerequisites, course offerings.
6. Class scheduling, lecturer assignment, room allocation, capacity and timetable conflict validation.
7. Course registration (KRS), advisor approval, add/drop rules.
8. Class attendance and meeting records.
9. Grade entry, validation, approval, KHS, GPA/IPK calculation and transcript.
10. Tuition billing, payment status, scholarship/discount records, receivables (no direct payment gateway in MVP).
11. Academic requests: leave of absence, active-status letter, transcript request, course withdrawal, graduation application.
12. Dashboards and exports: admissions funnel, active students, class capacity, attendance, grade completion, tuition receivables, graduation progress.
13. Audit log, notification inbox, file metadata and secure document access.
14. PWA-ready responsive interface with install manifest, icons, offline-safe app shell where supported, and documented Add to Home Screen / desktop install shortcuts. Sensitive student data must not be cached for offline use by default.

## 4. Explicit exclusions from MVP
- National government/education data integrations until APIs and legal requirements are verified.
- Full LMS video conferencing or content hosting; integrate later with approved platforms.
- Full accounting/general ledger and payroll.
- Native iOS/Android apps.
- Biometric attendance hardware and payment gateway until separately scoped.
- AI admissions decisions or automated student risk decisions.

## 5. Core workflows
### Admissions to enrollment
Applicant submits profile and documents → admissions verifies → selection stages recorded → authorized decision → accepted applicant completes registration → student account and student number created.

### Semester academic cycle
Registrar publishes calendar and course offerings → lecturer and room schedules assigned → conflict/capacity validation → student submits KRS → advisor approves → class roster is fixed.

### Teaching and assessment
Lecturer records meetings and attendance → enters assessment components and grades → authorized review/approval → student views KHS and cumulative GPA → transcript updated with audit history.

### Finance
Finance generates tuition obligations per student/term → scholarships and approved adjustments applied → payment recorded/reconciled → outstanding balance and financial clearance reflected in student services.

### Graduation
Student submits application → academic and finance requirements checked → authorized approval → graduation record and final transcript issued.

## 6. Logical data model
institutions, campuses, faculties, departments, study_programs, cohorts, rooms, users, roles, permissions, user_role_scopes, students, lecturers, staff, applicants, applicant_documents, admissions_events, academic_years, semesters, academic_calendar_events, curricula, curriculum_courses, courses, course_prerequisites, course_offerings, class_sections, class_meetings, lecturer_assignments, student_course_registrations, attendance_records, assessments, grades, grade_approvals, transcripts, tuition_charges, scholarships, payment_records, academic_requests, graduation_applications, notifications, files, audit_logs.

Every institutional record must carry institution_id; campus/faculty/program scope is applied where relevant. Use foreign keys, unique keys scoped by institution, decimal-safe monetary fields, immutable payment/grade approval history, and indexes for student number, term, course, program, and status.

## 7. Acceptance criteria
- Clean installation can securely create the first institution and Super Admin.
- Institution A users cannot access Institution B data by changing a URL, record ID, or API payload.
- Role and scope permissions are checked server-side on every protected action.
- Admissions acceptance creates exactly one student record and account through an idempotent transaction.
- KRS prevents duplicate course registration, unmet prerequisites, timetable conflicts, and capacity overflow according to configurable policy.
- GPA/IPK calculations are deterministic, documented, and covered by test cases for repeat/transfer/grade replacement rules selected by the institution.
- Grade changes after approval require authorized reopening and an audit trail.
- Tuition balances reconcile with charges, scholarships, payments, and approved adjustments.
- A student can only view their own academic and financial information.
- Graduation eligibility is based on configurable curriculum and clearance rules, with a human approval step.
- Reports reconcile to source records and exports enforce permissions.
- Backup can be restored into a clean test database and critical records verified.
- A fresh clone can be installed by following the guide, with migrations, seed data, and tests.
- PWA install prompt/shortcut works on supported browsers; unsupported browsers still provide a usable responsive web app.

## 8. Non-functional requirements
- Indonesian-first UI, configurable language, timezone, academic calendar, grading scale, SKS rules and currency.
- Responsive desktop/tablet/mobile; accessible navigation and keyboard support.
- Secure password hashing, MFA-ready design, CSRF protection, rate limits, session security, file access control, audit logging.
- Tenant/institution isolation enforced in backend service/query layers.
- Transactions for enrollment, grade approvals, and payment posting; idempotency for retried requests.
- Data minimization, retention policy, consent/privacy notices, and access logging for sensitive student records.
- Backup/restore, monitoring, error handling, and documented incident response.
- PWA shell may cache static assets only by default; do not cache private student, grade, or payment records.

## 9. Architecture status
Not selected. Use a free-first, self-hostable backend and relational database after validating runtime compatibility and deployment constraints. GitHub stores code and migrations; it is not the production database or application host. Do not reuse HRIS infrastructure or credentials without explicit approval.

## 10. Discovery decisions
- University type and scale (single/multi-campus, student counts, faculties/programs).
- Academic regulations: semester/quarter, grading scale, SKS, repeat courses, transfer credits, prerequisites.
- Approval chains and separation of duties.
- Tuition schedules, scholarship rules, payment reconciliation and finance integration.
- Required accreditation and statutory reports; confirm current official formats before implementation.
- Student identity, lecturer workload, library and LMS integration requirements.

These decisions must be confirmed with a pilot university before production release. This document is an initial scope, not proof of implementation or regulatory compliance.


## 11. Complete student finance and payment requirements
The finance module is a core requirement, not an optional add-on. The initial release must support the full receivable-to-reconciliation lifecycle even if external payment-gateway integrations are delivered later.

### 11.1 Fee setup and billing
- Configurable admission/registration fees, development/building fees, tuition (UKT/SPP), per-credit (SKS) fees, laboratory/practicum fees, examination fees, graduation fees, dormitory, library fines, and other institution-defined charges.
- Fee rules by intake year, academic year/semester, faculty, program, student cohort, student category, and payment plan.
- One-time, recurring, installment, and per-credit billing; configurable due dates, grace periods, late-fee rules, and waivers.
- Student account ledger with opening balance, charges, credits, scholarships, discounts, penalties, payments, refunds, and closing balance.
- Draft, approved, issued, adjusted, voided, overdue, partially paid, paid, and written-off invoice states with authorized transitions.
- Bulk invoice generation with preview, validation, duplicate prevention, and downloadable statements.

### 11.2 Scholarship, discount, sponsorship and aid
- Scholarship/aid master data, eligibility, application, supporting documents, review, approval, award period, amount/percentage, quota, and renewal.
- Discounts and waivers with reason, evidence, effective dates, approval chain, and audit trail.
- Sponsor/company/government payer accounts and third-party billing where applicable.
- Prevent overlapping awards from exceeding the charge unless an authorized exception is recorded.

### 11.3 Payment collection and recording
- Support cash, bank transfer, virtual account, payment reference, card/e-wallet/QRIS through an approved provider when configured, and manual bank-statement reconciliation.
- Record payment date/time, amount, currency, channel, payer, reference number, receiving account, cashier/operator, receipt number, evidence attachment, and status.
- Full/partial payments, split tender, payment allocation across invoices, overpayment credit, deposit/prepayment, and unapplied receipts.
- Printable/downloadable receipts with unique sequential numbering per institution and configurable format.
- Reversal, cancellation, refund, and chargeback workflows must be permission-controlled and create compensating ledger entries; never silently delete posted financial records.
- Idempotent gateway callbacks/webhooks, signature verification, duplicate transaction detection, replay protection, and reconciliation reports.
- Do not store raw card numbers, CVV, banking passwords, or payment-provider secrets in application records or GitHub.

### 11.4 Reconciliation and finance controls
- Daily cashier closing, cash/bank settlement, unmatched transaction queue, duplicate detection, and discrepancy reporting.
- Bank statement import with mapping and matching rules; manual review for uncertain matches.
- Reconciliation by date, bank account, payment channel, cashier, faculty/program, cohort, and invoice.
- Segregation of duties: billing, payment posting, refund approval, write-off, and reconciliation permissions separated and configurable.
- Audit trail for every change to charges, discounts, payment allocation, receipt, refund, and reconciliation.
- Exportable finance reports: billing register, student aging/arrears, collection by period/channel/program, scholarship utilization, cashier closing, refunds, outstanding deposits, and reconciliation exceptions.
- Finance dashboard with billed, collected, outstanding, overdue, scholarship, and refund totals; figures must reconcile to ledger records.

### 11.5 Student and guardian payment experience
- Student portal displays current bills, itemized charges, due dates, payment history, receipts, outstanding balance, scholarship/discount status, and payment instructions.
- Optional guardian/payer access must be explicitly linked and authorized; it must not expose academic records by default.
- Payment reminders through in-app notifications and configurable email/SMS/WhatsApp integrations only after providers are connected and approved.
- Self-service payment proof upload for bank transfers, with finance verification and clear pending/accepted/rejected status.
- Financial clearance status can be used by configurable workflows (e.g., KRS, exam, transcript, graduation), but every restriction and exception must be institution-configurable and legally reviewed.

### 11.6 Payment integrations and rollout
- MVP must work without a paid gateway: authorized finance staff can record cash/bank transfer and reconcile imported bank statements.
- Gateway integration is a separately configurable adapter. Provider, fees, supported payment methods, settlement process, legal requirements, and credentials must be approved by the university before activation.
- Never claim a payment was received solely because a browser redirect occurred; only verified provider notification or reconciled finance confirmation can mark it paid.
- Sandbox/test mode must be separate from production and visibly labelled.
- Payment gateway is not a blocker to the manual payment MVP; however, complete finance ledger, receipts, partial payments, refunds, reconciliation and audit are required.

### 11.7 Finance data model additions
Add finance_accounts, fee_catalog, fee_rule_sets, student_fee_assignments, invoices, invoice_lines, student_ledger_entries, payment_methods, payment_transactions, payment_allocations, payment_receipts, bank_accounts, bank_statement_imports, bank_statement_lines, reconciliation_batches, reconciliation_matches, scholarships, scholarship_applications, scholarship_awards, discounts, waivers, sponsor_accounts, refunds, refund_approvals, cashier_sessions, cashier_closings, finance_adjustments, and payment_webhook_events.

Use fixed-precision decimal values and explicit currency codes; enforce institution-scoped unique invoice/receipt/reference identifiers; use immutable posted ledger entries with reversals rather than destructive edits; protect payment evidence; and keep provider secrets only in server-side environment/secret storage.

### 11.8 Finance acceptance tests
- Generate invoices from each configured fee rule without duplicate billing on retry.
- Correctly calculate full, partial, installment, overpayment, deposit, scholarship, discount, penalty, refund, and reversal balances.
- A posted payment updates allocations and student balance exactly once.
- Invalid, unsigned, duplicate, or replayed gateway notifications cannot mark an invoice paid.
- Receipt identifiers are unique and receipts can be reprinted without duplicating the payment.
- Cashier closing and bank reconciliation identify matched, unmatched, duplicate, and discrepant items.
- Unauthorized users cannot alter posted charges, payments, receipts, refunds, or reconciliation results.
- Refund and write-off require configured approval and preserve original financial history.
- Finance dashboard and exports reconcile exactly to ledger totals for the same filters.
- Students and linked guardians can only see the payment information they are authorized to access.

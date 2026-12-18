## Additional reporting capability\n\n- Administrator-only certificate register CSV export with issue-date filtering, audit logging, no-store download headers and spreadsheet formula-injection protection. Export includes personal data; store it securely.\n\n# LPK Management System

**Status: PROSES — functional application under acceptance; NOT production-ready and NOT DONE.**

A local-first LPK management system built with Node.js 22.13+ and SQLite. Use synthetic data only and keep the application bound to loopback until all release gates pass.

## Implemented modules

- Authentication, scrypt password hashing, CSRF protection, HttpOnly/SameSite sessions, login throttling, password recovery and session revocation.
- Programs, participants, cohorts, enrollment, instructors, training sessions and attendance, including administrator edit workflows for programs, participant contact/registration data, and cohort schedules, with transactional attendance correction history (old/new status and notes, actor and timestamp) and an administrator-only history viewer.
- MCQ and essay exams, single-question creation/editing, draft revision cloning for published exams, and atomic JSON bank import/export (up to 200 questions per import), published/attempted question-bank locking, server-enforced timers, automatic scoring, an admin-only browser grading queue for essay answers with per-question feedback, configurable attempts and remedial waiting periods.
- Learning materials with scoped instructor editing/removal, assignments, submissions and grading.
- Competency units, assessor assignment, weighted rubrics, practical assessment outcomes and private practical-evidence uploads/downloads.
- Certificates, expiry-aware public QR verification, printing and revocation.
- Invoices, partial/full payments, receipts, reconciliation, scholarship/discount amounts and mandatory discount reasons.
- Least-privilege Finance Officer workspace with restricted participant and program access.
- Public applicant portal with email and SMS/WhatsApp OTP integration, consent evidence, protected application-status lookup and immutable admission decision history.
- Private PDF/PNG/JPEG document storage, signature/MIME validation, ClamAV integration, quarantine and fail-closed download/verification controls.
- Institution settings for HTTPS public URL, institution identity, logo and authorized-signature assets. Identity remains pending until formally approved.
- Privacy notice, administrator audit-log viewer, alumni follow-up, operational reports and aggregate CSV exports, draft retention/deletion policy, installation and SQLite backup/restore scripts.

## User documentation

- [Panduan Pengguna LPK (Bahasa Indonesia)](./docs/USER-MANUAL.md)
- [Materi presentasi calon klien (12 slide)](./docs/CLIENT-PRESENTATION.md)
- Generator PowerPoint editable: install the optional dependency with `python -m pip install -r apps/lpk-management/requirements-presentation.txt`, then run `python apps/lpk-management/scripts/build-client-presentation.py` (output: `apps/lpk-management/dist/LPK-Management-Client-Presentation.pptx`).
- [Draf kebijakan privasi, retensi, dan penghapusan data](./docs/PRIVACY-RETENTION.md) — menunggu persetujuan institusi.
- [Rencana penerimaan dan kriteria rilis](./docs/RELEASE-ACCEPTANCE-PLAN.md)
- [Matriks hak akses](./docs/AUTHORIZATION-MATRIX.md)
- [Acceptance tracker](./docs/ACCEPTANCE-TRACKER.md)

## Run locally

Requires Node.js 22.13 or later. From the repository root:

```sh
npm run start:lpk
```

The service listens on `http://127.0.0.1:8789/`. Health check: `/api/health`. Default database path: `var/lpk/lpk.sqlite`; set `LPK_DATA_DIR` to use another private data directory.

Create the first administrator in a private terminal:

```sh
export LPK_ADMIN_EMAIL="admin@example.test"
export LPK_ADMIN_NAME="Administrator LPK"
read -s -p "Password (minimum 14 characters): " LPK_ADMIN_PASSWORD
export LPK_ADMIN_PASSWORD
npm run bootstrap:lpk-admin
unset LPK_ADMIN_PASSWORD
```

## Tests and database operations

```sh
npm run test:lpk
npm run backup:lpk-db
npm run restore:lpk-db -- /secure/backups/lpk.sqlite
npm run backup:lpk-private-files
npm run restore:lpk-private-files -- /secure/backups/lpk/private-files-backup
```

Stop the service before backup or restore. SQLite and uploaded private files are backed up separately: the private-file backup includes institution assets, admission documents and practical evidence with SHA-256 verification. Keep matching database and file backups from the same maintenance window together, outside Git and access-controlled. The two restores are separate operations, not one atomic transaction. A clean-clone installation and independent operational restore drill remain release gates.

## Remaining production acceptance gates — NOT DONE

1. Configure real email and SMS/WhatsApp providers; verify delivery, outage handling, retries, expiry and rate limits in the deployment environment.
2. Install ClamAV on the target host, update signatures and run EICAR verification against the real scanner.
3. Approve document preview policy, retention/deletion schedule, privacy contact and data-protection review.
4. Complete question-bank import/edit/version lifecycle, browser timer behavior, replay/race-condition testing and formal essay moderation acceptance.
5. Complete assessor calibration, evidence retention policy and real assessor workflow acceptance.
6. Complete the role × object × action authorization matrix, security/privacy/accessibility review and finance audit.
7. Run browser E2E from registration through admission, learning, attendance, exam, assessment, payment and certificate.
8. Verify clean-clone installation, migration rollback, backup integrity and a real restore drill.
9. Configure production HTTPS/reverse proxy, secrets, monitoring and operational runbook.
10. Obtain approved institution name/address, public HTTPS URL, official logo, authorized signatory/seal, certificate wording and formal institution acceptance.

## Institution identity safeguards

Official institution name/address, logo, authorized signatory and signature/seal remain blank or pending until formally approved. The settings module supports later configuration and private asset upload; do not fabricate or prefill official identity. The public HTTPS URL used for QR verification must be configured and verified before public certificate distribution.

## Release controls

- Do not mark this application DONE or production-ready from CI success alone.
- Keep PR #6 Draft and unmerged until all mandatory gates above have reproducible evidence and institutional acceptance.
- Use synthetic data only; do not expose the loopback service directly to the public internet.

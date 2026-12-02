# LPK Management System

**Status: PROSES — functional MVP, NOT production-ready and NOT DONE.**

A local-first management system for Lembaga Pelatihan Kerja (LPK), built with Node.js 22 and SQLite. This application is developed and tested with synthetic data only. Keep the server bound to loopback; do not expose it to the public internet.

## Current implementation

- Authentication, password hashing, CSRF protection, HttpOnly/SameSite sessions, login throttling and super-admin session revocation.
- Programs, participants and participant accounts, cohorts, enrollment, instructors, session scheduling and session-based attendance.
- MCQ exam authoring and publishing, timed attempts, server-side expiry, scoring, results and participant/program eligibility checks.
- Learning materials, cohort assignments, participant submissions, instructor/admin grading and feedback.
- Competency units, cohort assessor assignment, configurable competency rubric criteria, weighted rubric-based practical scoring, assessor feedback and participant-scoped outcomes.
- Certificate issue, public verification and revocation.
- Invoices, partial/full payment capture, overpayment protection, printable invoices/receipts, finance reconciliation and CSV export.
- Alumni follow-up, operational reports and audit logging.
- Public applicant registration portal at `/apply`, active-program discovery, server-side validation, explicit data-processing consent with timestamp/version evidence, privacy notice at `/privacy`, honeypot field, per-IP submission throttling and unique application reference; staff review retains immutable accept/reject decisions, transactional participant creation, program-specific document requirements, private PDF/PNG/JPEG file upload (512 KiB limit), administrator-only attachment download, document review and mandatory-file verification before acceptance.
- Local install instructions, administrator bootstrap, SQLite backup/restore scripts and automated backup/restore test.

See [requirements and acceptance gates](docs/REQUIREMENTS.md), [local installation](docs/LOCAL-INSTALLATION.md), and [virtual team plan](docs/TEAM-PLAN.md).

## Run locally

Requires Node.js 22.13 or later. From the repository root:

```sh
npm run start:lpk
```

The application listens on `http://127.0.0.1:8789/`. Health check: `/api/health`. The default database path is `var/lpk/lpk.sqlite`; set `LPK_DATA_DIR` to use another private data directory.

Create the first administrator from a private terminal:

```sh
export LPK_ADMIN_EMAIL="admin@example.test"
export LPK_ADMIN_NAME="Administrator LPK"
read -s -p "Password (minimum 14 characters): " LPK_ADMIN_PASSWORD
export LPK_ADMIN_PASSWORD
npm run bootstrap:lpk-admin
unset LPK_ADMIN_PASSWORD
```

## Tests

Run the LPK test suite from the repository root:

```sh
npm run test:lpk
```

The suite includes API integration coverage, frontend JavaScript/UI smoke checks, and SQLite backup/restore verification. GitHub Actions runs syntax checks and `npm run test:lpk` for the LPK branch.

## Backup and restore

Stop the application before running backup or restore. Keep backups outside Git and restrict filesystem access.

```sh
npm run backup:lpk-db
npm run restore:lpk-db -- /secure/backups/lpk.sqlite
```

The restore script validates SQLite integrity and foreign-key integrity and retains a pre-restore safety copy when replacing an existing database. Follow the installation guide for full operational details.

## Known limitations — acceptance work remains

- Applicant identity verification (email/phone OTP or equivalent) and public application status tracking. The privacy notice is a technical baseline; LPK must still approve its retention schedule and publish official privacy contact details before public launch.
- Malware scanning (uploaded documents are explicitly marked `not_scanned`; manual document review is not an antivirus scan), private document preview, retention/privacy controls and branch management.
- Additional exam types including essay/manual grading, question-bank controls, remedial/retake policy and expanded anti-replay/timer testing.
- Formal competency rubric templates, evidence/file attachments, assessor calibration and certificate expiry/QR workflow.
- Finance officer role, scholarships and discounts.
- Full role/object authorization matrix and security/privacy/accessibility review, including password recovery and user lifecycle.
- Browser E2E covering registration through graduation; clean-clone installation, migration rollback and operational restore drill.
- Production deployment, HTTPS/reverse-proxy hardening, institution acceptance and evidence.

Admission documents are stored outside the webroot in `LPK_DATA_DIR/private-documents`, with random UUID filenames and mode `0600`; directories are created with mode `0700`. Only administrators can download files, downloads are forced as attachments with `no-store` and `nosniff`, and upload/download actions are audited. PDF, PNG and JPEG uploads are limited to 512 KiB and checked against file signatures as well as extensions. Legacy metadata-only records must receive a real upload before they can be verified; replacement upload is supported for these records. No antivirus scanner is configured: each file remains marked `not_scanned`, so human review must not be interpreted as malware clearance. Add an antivirus scanning integration before production use. Practical assessments are implemented, but formal rubric/evidence workflows remain outstanding. Certificate expiry, a printable certificate template and locally generated SVG QR verification are implemented. Official LPK identity and authorized signature/seal remain outstanding.

## Release controls

- **Do not mark DONE** until every mandatory acceptance gate in `docs/REQUIREMENTS.md` has passed and evidence is committed.
- Keep PR #6 Draft until acceptance is complete. Do not merge or deploy based only on passing CI.
- Use synthetic data only and loopback access until a separate security and production-readiness review is completed.


### Public certificate verification URL

Set `LPK_PUBLIC_URL` to the externally reachable canonical origin (for example `https://lpk.example.org`) before exposing the service publicly. Certificate QR codes encode the absolute verification URL built from this setting. The default loopback URL is for local development only; never use it for certificates distributed outside the host.


### Pengaturan identitas institusi
Admin LPK/Super Admin dapat mengatur nama dan alamat institusi, alamat publik HTTPS, nama/jabatan pejabat, serta mengunggah logo dan tanda tangan PNG/JPEG/WebP (maksimum 500 KiB per gambar). File disimpan di direktori privat `LPK_DATA_DIR/private-assets` (bukan di webroot), menggunakan nama acak dan izin file privat; endpoint pratinjau memerlukan sesi admin. Alamat publik untuk QR sertifikat disimpan di pengaturan dan wajib HTTPS. Status identitas tetap `pending` sampai pengesahan; status `verified` ditolak bila data pejabat atau kedua aset belum tersedia. Logo/tanda tangan yang belum resmi tidak boleh digunakan sebagai identitas resmi.

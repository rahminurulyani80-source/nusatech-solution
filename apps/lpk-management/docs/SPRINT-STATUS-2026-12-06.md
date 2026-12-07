# LPK Management — Sprint Status (6 December 2026)

**Release status: IN PROGRESS — NOT DONE / NOT production-ready.**  
**Branch:** `feature/lpk-management-mvp`  
**Primary PR:** #6 — keep OPEN, Draft and unmerged.  
**Deployment:** no cloud deployment; use synthetic data and loopback-only development.

## Admission workflow and question/schedule controls

- [x] Admission status history, mandatory rejection reasons and administrator timeline are implemented; database history is preserved by backup/restore.
- [x] Training session conflict prevention, audited rescheduling and attendance-safe cancellation are implemented.
- [x] Exam question editing is restricted to unpublished, unattempted drafts; published exam revisions are cloned into independent drafts with persistent source lineage.
- [ ] Final consolidated browser E2E and external deployment acceptance remain open.

## Session rescheduling and cancellation implementation

- [x] Added administrator-only session update and delete endpoints.
- [x] Session updates validate date/time and active instructors, reject cohort/instructor overlap atomically, and write audit events.
- [x] Added schedule editor controls in the class/schedule workspace.
- [x] Cancellation is blocked when attendance records exist, protecting attendance history.
- [ ] Awaiting the GitHub CI run for this implementation; no manual testing performed in this development slice.

## Implementation continued — question-bank editing and version revisions

- [x] Added guarded administrator question editing for unpublished exams. The API validates content, checks exam/question ownership, serializes edits, records audit events and rejects edits after publication or once exam attempts exist.
- [x] Added an exam workspace editor to select and update question text, type, MCQ options/answer key, points and order.
- [x] Added the additive exam-revision lineage migration and extended backup/restore test fixtures to retain source/revision relationships; tests remain deferred and have not been executed.
- [x] Added a published-exam revision workflow: clone the source exam and question bank into a new draft, preserving the original exam and participant attempt history.
- [x] Updated README, Indonesian user manual and acceptance tracker.
- [x] Added atomic schedule conflict prevention: a session cannot overlap another session for the same cohort or assigned instructor; conflict detection and insert are serialized in SQLite.
- [ ] No manual tests were run during this implementation slice, per project-owner direction to finish development before consolidated testing. Include edit/clone positive and negative paths in the final acceptance pass.

## Latest verified engineering evidence

- Finance CSV export neutralizes formula-leading values even when leading whitespace/control characters precede `=`, `+`, `-` or `@`. Regression coverage includes direct prefixes, spaces and a leading tab. CI run [#47609478014](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47609478014) passed with 19 passed / 0 failed / 0 skipped.
- Finance CSV authorization tests verify administrator and Finance Officer access while instructor, assessor and participant roles receive HTTP 403; invalid calendar dates are rejected. CI run [#47609605369](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47609605369) passed with 19 passed / 0 failed / 0 skipped.
- Public applicant verification is consumed transactionally with application creation. A concurrent replay test verifies exactly one of two submissions using the same verified email + phone token succeeds (201) and the other is denied (403); subsequent replay is denied. CI run [#47612539401](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47612539401) passed with 19 passed / 0 failed / 0 skipped.
- Assessor boundaries are covered by targeted regression checks: assessors cannot upload participant evidence (including for assigned assessments), upload on behalf of participants in another assessor's cohort, or schedule/create practical assessments. Exact code commit: `9cc9be1cc6f9e1d36a04c5dcfa786a543d2cc27f`. CI run [#47613711978](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47613711978) completed SUCCESS with 19 passed / 0 failed / 0 skipped.

These checks close only the specific regressions named above. They do not establish full authorization or production readiness.

## Remaining mandatory acceptance

1. Complete the role × object × action authorization matrix and systematic IDOR tests across all API families.
2. Run browser E2E from public application and admission through cohort learning, attendance, exam, practical assessment, payment and certificate.
3. Complete question-bank import/edit/version lifecycle, timer reconnect/replay/race testing and formal essay moderation acceptance.
4. Complete assessor calibration, evidence retention and competency workflow acceptance.
5. Configure and test real email plus SMS/WhatsApp OTP delivery, expiry, retry, outage and rate-limit behavior in the target environment.
6. Install real ClamAV on the target host, update signatures and perform EICAR validation; stub CI tests are not host acceptance.
7. Complete privacy, retention/deletion, access-control, accessibility and finance reconciliation reviews.
8. Verify clean-clone installation, migration rollback, backup integrity and an independent restore drill on a separate empty environment.
9. Complete production HTTPS/reverse-proxy, secrets, monitoring and operational runbook acceptance before any deployment.
10. Obtain formal institutional approval for legal identity, address, certificate wording and signatory assets.

## Institution identity and release controls

Keep official institution name/address, logo, authorized signatory name/title, signature/seal and official certificate identity blank or pending until formally approved. Do not invent placeholder institutional identity. Keep PR #6 Draft and unmerged; do not mark DONE or production-ready until every mandatory gate has reproducible evidence and institutional acceptance.

## 20 virtual workstreams

The 20 workstreams in `20-VIRTUAL-WORKSTREAM-PLAN.md` are coordinated delivery lanes under one integration owner, not 20 independent human workers or autonomous agents. Each lane must attach reproducible evidence before its exit criterion is marked complete.

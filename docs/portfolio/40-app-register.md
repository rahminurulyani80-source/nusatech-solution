# Nusatech Solution — Fixed Portfolio Register (40 Apps)

**Owner decision:** 29 November 2026  
**Scope:** Exactly 40 applications. Do not add, remove, substitute, or expand without explicit owner approval.  
**Repository:** `rahminurulyani80-source/nusatech-solution`

## Meaning of status

- **BELUM MULAI** — no verified implementation work started for this product.
- **PROSES** — implementation work has started; product is not yet complete.
- **TESTING** — implementation is undergoing documented functional, database, security, and installation testing.
- **DONE** — all completion gates below have passed with evidence. Never use DONE for a prototype, plan, partial code, or tests that have not actually run.

## Mandatory DONE gates

1. Complete frontend, backend, and API source code committed to GitHub.
2. App-specific database schema, migrations, seeders, indexes, constraints, and reproducible setup.
3. Secure authentication, authorization, and tenant/institution isolation where applicable.
4. Persistent database-backed core workflows, validation, error handling, and audit trail.
5. Automated and documented manual functional tests pass.
6. Fresh clone + fresh database installation and end-to-end smoke test pass.
7. Backup and restore instructions are provided; restore is verified where environment access permits.
8. Installation, configuration, operations, and user documentation are complete.
9. Evidence is recorded: commit/file links, test command and actual result, date, and known limitations.

A committed source file or a passing syntax check alone does not satisfy DONE. If database provisioning or a real test environment is unavailable, report the blocker and keep the app out of DONE.

## Fixed application register

| # | Application | Status | Evidence / commit | Completion evidence |
|---:|---|---|---|---|
| 1 | Garment Management | PROSES | [Application folder](../../apps/garment-management/) · [Local runtime](../../apps/garment-management/src/local-server.js) · [API](../../apps/garment-management/src/garment-api.js) · [Frontend](../../apps/garment-management/public/garment/index.html) · [Local integration test](../../apps/garment-management/tests/garment/local-server.test.mjs) · [Browser E2E](../../apps/garment-management/tests/garment/browser-e2e.browser.mjs) · [Draft test-fix PR #4](https://github.com/rahminurulyani80-source/nusatech-solution/pull/4) | Local/on-prem Node + on-disk SQLite runtime, migrations, permission seeding, secure first-admin bootstrap and API-level procurement-to-shipment integration exist. Latest PR-branch verification (2 Dec 2026; head 7705920766078479d3bbe7a30bcfac9491a0c695, not merged): [API/auth + local SQLite + browser smoke 46784882294](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46784882294) passed 96/96 API/auth, 2/2 local SQLite and 1/1 browser smoke; [schema/frontend 46784882285](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46784882285) passed 32-table/migration/tenant checks and frontend syntax/structural wiring. PR #4 is OPEN/DRAFT and changes only test fixtures/assertions; main does not yet contain those test corrections. Source review confirms user create/profile/role assignment/password reset/status actions exist, but role-definition API is GET-only and the roles UI is read-only: role create/edit and permission assignment to role definitions remain missing. Earlier run 46551008656 failed 3/96 user-admin tests; PR #4 fixes those test-only issues and its branch CI is green. Remaining: role catalog create/edit API/UI with least-privilege and last-admin safeguards, browser E2E for user/role administration and full operational flows, independent security/accessibility/operational QA, clean install and backup/restore on owner hardware, and stable SQLite runtime review. No Cloudflare or production deployment. |
| 2 | Textile Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 3 | Manufacturing ERP | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 4 | Warehouse Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 5 | Procurement Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 6 | Quality Control System | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 7 | Inventory Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 8 | Maintenance Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 9 | Retail Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 10 | POS System | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 11 | Wholesale Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 12 | Marketplace | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 13 | Super App | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 14 | E-Commerce Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 15 | Accounting Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 16 | CRM Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 17 | Cooperative Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 18 | University Management | PROSES | [Application folder](../../apps/university-management/) · [Requirements](../../apps/university-management/docs/REQUIREMENTS.md) · [Architecture](../../apps/university-management/docs/ARCHITECTURE.md) · [Core migration](../../apps/university-management/migrations/0001_core.sql) · [Local runtime](../../apps/university-management/src/local-server.js) · [Schema test](../../apps/university-management/tests/schema.test.mjs) | Existing source, schema, local runtime, UI and commits are already present, including recent CSV export access-control changes. **PAUSED per owner sequencing direction**: no further University work until Garment Management passes every DONE gate. No University changes were made in the 1 Dec run; issue #3 remains open and parked. Not DONE. |
| 19 | School Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 20 | Pesantren Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 21 | Madrasah Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 22 | TPQ Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 23 | Learning Management System | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 24 | Course Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 25 | Student Admission System | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 26 | Laundry Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 27 | Car Wash Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 28 | Motorcycle Wash Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 29 | Automotive Workshop | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 30 | Salon & Barber Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 31 | Cleaning Service Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 32 | Hotel Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 33 | Restaurant Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 34 | Catering Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 35 | HR Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 36 | Payroll Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 37 | Clinic Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 38 | Property Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 39 | Fleet Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |
| 40 | Project Management | BELUM MULAI | — | Belum ada bukti kelulusan seluruh gate DONE |

## Priority order

1. Garment Management
2. University Management
3. Remaining products in the fixed list, sequenced by dependency and capacity without weakening DONE gates.

## Reporting

Every progress report must identify actual work performed, files changed, commit SHA, tests actually executed and results, defects/blockers, and next steps. The 20 specialist titles are coordinated virtual work roles, not 20 independent agents or human employees. Daily automation is not continuous 24/7 execution.

**Current verified state (30 November 2026):** Garment Management remains PROSES and is not approved for live company data. The owner has explicitly directed local/on-premises delivery only: no Cloudflare, hosted database, or cloud deployment. A local Node.js HTTP server with on-disk SQLite, seven startup migrations, permission seeding, first organization-admin bootstrap, and full API-level operational integration have been added. Latest API/auth + local integration CI [46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426) passed **76/76 tests**; its local integration test passed **1/1**, covering supplier PO and receiving, BOM, customer order, production, material issue, QC, packing, shipment/delivery, plus SQLite backup/restore verification. Schema/frontend CI [46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429) passed. This is API-level integration, not full browser E2E or production-machine validation. Remaining gates: all-module browser E2E, complete user/role administration, independent security/accessibility QA, fresh-clone installation on owner hardware, operational backup/restore drill on owner hardware, and review/replacement of the experimental Node SQLite API before production. University Management remains BELUM MULAI. Portfolio status remains **0/40 DONE**.

### Latest incremental verification — 30 November 2026
A regression test now verifies that an ex-factory date earlier than the order date is rejected with HTTP 422 before any customer-order read or write batch. Test commit: `482d49f3001d3f784da13d75a4414dbd13bb0770`. API/auth CI passed: [run 46320899189](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46320899189); schema/frontend CI passed: [run 46320899179](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46320899179). An initial overly broad test assertion failed because auth legitimately reads the database; the assertion was narrowed to order reads and write batches, and the corrected run passed. These remain mocked-D1 and structural/ephemeral checks, not live D1 integration or browser E2E.

Latest Garment increment (30 Nov 2026): Added tenant-scoped soft archive for buyers with atomic audit, duplicate-archive conflict handling, and dedicated permission enforcement. Implementation: `b8dd97760e6b20dc621a4971f6884c98f9f80d18`; corrected route matcher: `b823c65c0b8c3fec6e9533c929e7384f9e295f4b`; corrected regression assertion: `d02403cad5cc01bf6f66464cbcf3b36324ff23b5`. Four tests cover successful archive/audit, cross-tenant isolation, repeated archive, and permission denial. Final API CI [46321173110](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46321173110) completed with **41 passed, 0 failed**; schema/frontend CI [46321173097](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46321173097) also passed. Job steps and API test summary were inspected. Real D1 and browser E2E remain outstanding.

Latest Garment increment (30 Nov 2026): Style archive API added with tenant isolation, permission check, soft archive, and atomic audit log. Implementation: `82f1deb337e4207517924469dc76590424906acf`; tests: `8778c7936871a86d7749f41f20d3606fe9aba412`. API/auth CI [46321333298](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46321333298) passed **45/45**; schema/frontend CI [46321333239](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46321333239) passed. UI wiring, live D1 integration, and browser E2E remain outstanding.


### Latest verified CI update — 30 November 2026
- Repository head inspected: `cc6b451411cafc09b8174c9b4d0861a29225c63e`.
- API/auth CI [46325281494](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46325281494): **75/75 passed**, including production/BOM, inventory, QC, finished-goods and packing workflow tests.
- Schema/frontend CI [46325281456](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46325281456): **32 required tables** and tenant/schema checks passed; frontend syntax and structural wiring passed.
- Logs and job steps were inspected. API tests remain mocked-D1 tests; schema checks use ephemeral SQLite; frontend checks are not browser E2E. No live D1 or production readiness claim.
- The daily automation remains enabled, but its execution history was still null at this inspection; next scheduled run is 1 Dec 2026 08:00 WIB. Manual execution in chat is not continuous background work.


### UI archive-action guard — 30 November 2026
The generic master-data table previously showed archive buttons for supplier/material/warehouse rows even though the backend archive routes only support Buyer and Style. The frontend now limits archive actions to active Buyer/Style rows. Regression assertion committed in `c7c00783f3b727b62cdcaf21a1756ad6f26f57be`; UI fix in `6992096f2dd5d074d0896a6ffe37447b3d55bb21`. Final API CI [46326121530](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46326121530) passed **75/75**; schema/frontend CI [46326121522](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46326121522) passed including the new frontend smoke assertion. This does not satisfy live D1 or browser E2E gates.


Latest local-first Garment increment (30 Nov 2026): Added self-hosted SQLite runtime, secure first-admin bootstrap, full API-level procurement-to-shipment workflow test, and verified database backup/restore utilities. Runtime files: `src/local-server.js`, `scripts/bootstrap-garment-admin.mjs`, `scripts/backup-garment-db.mjs`, `scripts/restore-garment-db.mjs`, `tests/garment/local-server.test.mjs`; documentation: `docs/garment-self-hosted.md`. CI API/local run [46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426) passed 76/76 and local integration 1/1; schema/frontend run [46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429) passed. Browser E2E and owner-machine verification remain outstanding. Cloud deployment is not authorized.


### Latest local security regression — 30 November 2026
A new test in `tests/garment/local-server.test.mjs` verifies the local server refuses to start without a sufficiently long `AUTH_SECRET`, exits with status 1, prints the configuration requirement, and does not create a database file. Test source commit: `dc7a012b6abf33801dd75d92340d726c45f01d72`. This is committed but not yet executed in CI; prior successful workflow runs predate this commit. Garment remains PROSES and 0/40 apps are DONE.


### Sequencing reconciliation — 1 December 2026

The repository already contains University Management source, migrations, runtime and recent commits, so it cannot accurately be described as having no implementation work. Its register status remains PROSES, but it is **paused** and must not receive further development until Garment Management is DONE. This run made no University changes. The approved portfolio remains exactly 40 applications and 0/40 DONE.


## Scope enforcement note — 3 December 2026

The fixed portfolio remains exactly the 40 numbered entries above. A separate LPK Management issue (#5) and WIP/DRAFT PR #6 are present in the repository, but LPK Management is **not** one of the 40 approved portfolio entries. Per the fixed-portfolio owner requirement, issue #5 and PR #6 are paused / out of portfolio pending explicit owner approval to change the portfolio. Preserve existing LPK artifacts; do not continue implementation, tests, documentation or release work, and do not count LPK among the 40. Evidence: [issue #5](https://github.com/rahminurulyani80-source/nusatech-solution/issues/5), [PR #6](https://github.com/rahminurulyani80-source/nusatech-solution/pull/6).

Garment remains the sole active application. Its latest verified green CI is on PR #4 head 7705920766078479d3bbe7a30bcfac9491a0c695, not main. PR #4 remains OPEN/DRAFT and unmerged. Role-definition create/edit API and UI are still missing; assigning existing roles to users does not satisfy role-catalog administration. See [3 December progress report](../progress/2026-12-03.md).


## Project Manager run — 4 December 2026

The fixed register remains exactly 40 applications. Garment is the sole active product (PROSES); University remains PROSES / PAUSED; the other 38 are BELUM MULAI; 0/40 DONE. No application status was advanced in this run.

- Main branch head inspected: `4697c729f257165ca343a49eb25e7b51d0944c87`.
- Garment issue #2 and install/schema issue #1 remain OPEN. Role-definition create/edit API and UI remain a known blocker. No Garment production code or test was changed in this run.
- PR #4 remains OPEN/DRAFT at head `7705920766078479d3bbe7a30bcfac9491a0c695`; its 2 Dec green results remain PR-only evidence, not main evidence.
- LPK issue #5 and PR #6 remain outside the approved portfolio and paused. Existing files and branch are preserved.
- Unexpected workflow activity was detected on the LPK feature branch `df8d24d66e3346712ac0d23086638d79a1002881`: LPK CI run [47132582343](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47132582343) passed syntax and `npm run test:lpk`; University CI run [47132582360](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/47132582360) also ran and passed on that same LPK branch. This is workflow-trigger behavior, not authorized University work and not evidence of University release readiness. The owner runbook forbids further University tests while paused; the workflow path-filter configuration needs correction before unrelated branches trigger University tests.
- Issue #2, issue #3, issue #5 and PR #6 received explicit runbook comments preserving the local-only Garment target, University pause and LPK scope freeze.

No local shell command, application test, deployment, owner-machine install, backup/restore drill, cloud action, or production DB change was performed in this run. No source commit was created.

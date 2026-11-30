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
| 1 | Garment Management | PROSES | [Application folder](../../apps/garment-management/) · [Local runtime](../../apps/garment-management/src/local-server.js) · [Admin bootstrap](../../apps/garment-management/scripts/bootstrap-garment-admin.mjs) · [Self-hosted guide](../../apps/garment-management/docs/SELF-HOSTED-INSTALLATION.md) · [API](../../apps/garment-management/src/garment-api.js) · [Frontend](../../apps/garment-management/public/garment/index.html) · [Local integration test](../../apps/garment-management/tests/garment/local-server.test.mjs) · [Browser E2E](../../apps/garment-management/tests/garment/browser-e2e.browser.mjs) | Added local/on-prem Node + on-disk SQLite runtime, automatic migrations 0001–0007, permission seeding, secure first-admin bootstrap, and local health/frontend/login/Buyer create-list integration. CI: **76/76 API/auth + local tests passed**, local integration 1/1; API-level local workflow now covers procurement-to-shipment and verified backup/restore ([API run 46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426), [schema run 46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429)). Latest source commit `dfd2469f4e8b577a6046baaa6bcbf79b3e7e9b1c` adds local HTTP integration assertions for anonymous and malformed-token rejection (HTTP 401); this new test change is pending CI and is not yet counted as passed. Follow-up commit `381ec240be52dd0606cdfb7673cb2213917b0b99` adds wrong-password HTTP 401/`invalid_credentials` coverage; commit `dc7a012b6abf33801dd75d92340d726c45f01d72` adds a process-level fail-closed startup test when `AUTH_SECRET` is missing and asserts no SQLite database is created. Latest auth regression tests have passed in CI run 46331653661 (77/77 API/auth and 2/2 local SQLite integration). Chromium browser E2E smoke passed in CI [run 46332179368](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46332179368): login, navigation through 14 principal module views, Buyer create/display, logout, and protected API 401. API/auth 77/77 and local SQLite integration 2/2 passed in the same run; schema/frontend CI [46332179387](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46332179387) passed. Initial CI test-discovery issue was fixed in commit `1687d0b89456dc7c0794d107a016b8b072b857db`. This is a browser smoke test, not comprehensive E2E of all workflows. Follow-up commits `2ee1645d098a202f11e2dd3c20af18e5d868b200`, `d3d4f6c4c9191260093809e37f761737af94156d`, and `0f2b86969dea58a6fc74ac1c7d3319fc19dfc4bb` add tenant-scoped user creation API, PBKDF2 password hashing, role privilege-subset enforcement, audit insertion, API tests, and admin UI create-user form; newest CI is pending and these tests are not yet counted as passed. Follow-up commits `9847fc3a2a5cf581d1d6cf7a9368dedcc5df370b`, `dd1a4aed0fd304246c3a90183c8d6dde62fe081f`, `bcba451aa229064d69c66066bee62b902800fbda`, and `97932fed180d4da13a8e951b6784ca1cb3e6bea7` add tenant-scoped activate/deactivate endpoint, guarded last-active-admin and self-disable protections, conditional audit log, API tests, and user table controls; newest CI run was not returned and tests remain unverified. Commit `0ae6243d0d04f8f8014c23373c49c1ee55b168d0` refines the last-admin guard so a non-admin can still be deactivated when only one active administrator remains; commit `24a5304f4b536f5185dd32f487c12477a6e9c734` adds its regression test. A focused SQLite SQL check passed, but full Node tests and GitHub Actions for the newest commits remain unverified (repository clone was blocked by unavailable network resolution). Still requires user profile/role editing, safe password reset/force-change, full user-management browser E2E, independent QA/security/accessibility review, clean-machine install, operational backup/restore drill on owner hardware, and review of experimental Node SQLite API. Cloudflare is explicitly out of scope until owner changes direction. |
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
| 18 | University Management | PROSES | [Application folder](../../apps/university-management/) · [Requirements](../../apps/university-management/docs/REQUIREMENTS.md) · [Architecture](../../apps/university-management/docs/ARCHITECTURE.md) · [Core migration](../../apps/university-management/migrations/0001_core.sql) · [Local runtime](../../apps/university-management/src/local-server.js) · [Schema test](../../apps/university-management/tests/schema.test.mjs) | Initial requirements, institution-scoped academic/finance schema, permission catalog, local SQLite runtime shell, responsive app foundation and schema smoke test source committed. Test execution and authentication/business APIs remain pending. Garment Management is paused at PROSES by owner priority change. |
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

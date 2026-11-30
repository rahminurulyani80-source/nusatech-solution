# Garment Management — local-first delivery progress (30 November 2026)

## Owner direction
The owner explicitly instructed that Garment Management must not use Cloudflare or other cloud services at this stage. All source, schema, seeders, installation material, and test evidence must remain in GitHub. This delivery path is local/on-premises first.

## Implemented in GitHub
- `src/local-server.js`: local Node HTTP runtime, static UI serving, on-disk SQLite database, D1-compatible prepared-statement adapter, transactional batch operations, startup migrations 0001–0007, and idempotent permission seeding.
- `scripts/bootstrap-garment-admin.mjs`: first-organization administrator bootstrap; password is accepted through stdin and hashed with PBKDF2-HMAC-SHA-256 (310,000 iterations); no default password is committed.
- `tests/garment/local-server.test.mjs`: launches the actual local server using a temporary on-disk DB; checks health endpoint, frontend delivery, 7 migrations, 29 permissions, foreign-key integrity, first admin creation, login, authenticated Buyer create and list.
- `package.json`: `start:garment`, `bootstrap:garment-admin`, and `test:garment:local` commands; Node.js minimum 22.13.
- `docs/garment-self-hosted.md`: no-cloud installation, local database, admin bootstrap, and security/acceptance boundary.
- `README.md`: corrected Garment priority to self-hosted/local first; Cloudflare is explicitly not part of the Garment setup.

## CI evidence
Latest local workflow + backup/restore test commit: `91ab898776d496d05e8c783ea09e8dbbbbe4271c`. Latest complete CI run: `46327933426` (API/local) and `46327933429` (schema/frontend).
- GitHub Actions API/auth + local integration workflow run `46327933426`: SUCCESS ([run](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426)).
  - 76 tests passed, 0 failed.
  - Local integration test passed against a temporary on-disk SQLite DB: server startup, all migrations/permissions, admin bootstrap, login, Buyer/Style/Supplier/Material/Warehouse setup, supplier PO approval and receiving, BOM activation, customer order submission/approval, production, BOM-constrained material issue, QC PASS, packing/carton, shipment dispatch and delivery.
  - The same integration test ran verified SQLite backup and restore, then checked restored order/shipment states and foreign keys.
  - Dedicated `test:garment:local`: 1 passed, 0 failed.
- Schema/frontend workflow `46327933429`: SUCCESS ([run](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429)).
- Schema/frontend workflow run `46327320115`: SUCCESS.
  - Migration/tenant smoke, JS syntax, and frontend structural/API wiring checks passed.
- Earlier local integration test attempts failed due test harness issues (password newline and consumed response body); those runs remain in Actions history. The corrected run above passed. Do not erase or conceal failed attempts.
- Schema smoke still runs on ephemeral SQLite; API/auth tests include mock D1 tests. The new local integration test uses a real temporary on-disk SQLite database but is not a browser E2E or independent production security review.

## Remaining blockers — not ready for live business data
1. Browser E2E across all modules and complete end-to-end business flow still required.
2. Full user/role administration UI and role-specific least-privilege verification.
3. Independent security, accessibility, and operational QA.
4. Fresh-clone installation on a clean target machine and verified operator instructions.
5. Backup and restore drill, retention and access controls.
6. Node's built-in `node:sqlite` currently emits an experimental API warning in CI; evaluate/pin a stable SQLite driver/runtime before production use.
7. Complete functional coverage of all operational UI flows; existing smoke tests do not prove every screen/action works with realistic data.

## Next work
- Expand local integration tests from Buyer CRUD into Supplier, Material, Warehouse, Purchase Order, Receiving, BOM, Customer Order, Production, QC, Packing, Finished Goods, and Shipment APIs.
- Add browser-driven E2E and role-based tests.
- Verify backups/restores and fresh-install on a clean machine.
- Keep all work in GitHub. No Cloudflare, hosted database, or production deployment unless the owner explicitly changes the instruction.

## Status
Garment Management: **PROSES — local runtime integration slice verified, not yet DONE or approved for live operational data**.
University Management remains blocked until Garment passes the full acceptance gate.


Latest full local workflow verification (30 Nov 2026): Local integration test now completes authenticated procurement → receipt → BOM → customer order → production → material issue → QC PASS → finished goods → packing/carton → shipment/delivery against the local SQLite runtime. It also creates a verified SQLite backup, restores it into a new data directory, and verifies CLOSED/DELIVERED state plus foreign-key integrity. API/local CI [46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426) passed 76/76 and local integration 1/1; schema/frontend CI [46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429) passed. This is API-level local integration, not browser-driven E2E or production-machine validation.


## Virtual role accountability for this run
Roles below are responsibility labels, not independent employees or parallel agents.

| Role | Status | Evidence / blocker |
|---|---|---|
| Project Manager | WORKED | Inspected repository and Actions; updated issues #1/#2, portfolio register, progress report, and daily automation instruction |
| Product Owner | WAITING | Owner has set local-first/no-cloud constraint; no further product-policy change needed |
| Business Analyst | WORKED | Mapped and asserted supplier-to-shipment workflow sequence in local integration test |
| Garment domain analyst | WORKED | Validated PO/receiving, BOM, production, QC, packing and shipment API sequence |
| Retail domain analyst | NOT ASSIGNED | Not part of active Garment scope |
| Super App analyst | NOT ASSIGNED | Not part of active Garment scope |
| UX Researcher | WAITING | Browser usability review not yet executed |
| UI/UX Designer | WAITING | Full browser E2E and workflow usability review outstanding |
| Frontend Architect/Developer | WAITING | Existing UI is served locally; actual browser E2E still outstanding |
| Backend Architect/Developer | WORKED | Added self-hosted HTTP runtime and local API integration path |
| Database Engineer | WORKED | Added local SQLite adapter, migration tracking, backup/restore utilities and integrity checks |
| API/Integration Engineer | WORKED | Tested authenticated API sequence through shipment delivery |
| Security Engineer | WORKED | Added stdin-only PBKDF2 admin bootstrap and Git ignore rules for local DB/backups; independent review still pending |
| QA Lead | WORKED | Reviewed actual CI job logs and acceptance boundaries |
| Functional Tester | WORKED | Local API integration assertions cover procurement-to-shipment and restored records |
| Automation Tester | WORKED | CI 76/76; local integration 1/1; schema/frontend workflow passed |
| DevOps/Release Engineer | WORKED | Added local startup, setup, bootstrap and backup/restore commands; owner-machine install still pending |
| Technical Writer | WORKED | Updated self-hosted install, setup/auth, workflow, README and progress documentation |
| Product/Architecture Reviewer | WAITING | Independent architecture/security sign-off not yet performed |
| Release & Support Engineer | WAITING | Owner target-machine acceptance and operating runbook drill outstanding |

## Updated next executable work
1. Browser-driven E2E covering actual UI interactions and role-based access.
2. Add user/role administration and reports UI, or document verified backend boundaries if UI not implemented.
3. Install on the owner's target machine and verify service restart, persistent database, and same AUTH_SECRET persistence.
4. Perform a real backup/restore drill on the target machine and record evidence.
5. Replace/review the experimental Node SQLite API before any production use.


## Follow-up verification — 30 November 2026 (latest code change)
- Added regression assertions to `tests/garment/local-server.test.mjs` requiring the real local HTTP API to reject anonymous requests and malformed Bearer tokens with HTTP 401 before exposing buyer records.
- Source commit: `dfd2469f4e8b577a6046baaa6bcbf79b3e7e9b1c`.
- This is a test addition only. Its new assertions are **pending a fresh GitHub Actions run**; do not count them as passed until CI logs show the updated commit succeeded.
- Prior verified baseline remains API/auth 76/76 and local workflow 1/1 in run [46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426); schema/frontend run [46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429) succeeded. The prior logs include the experimental `node:sqlite` warning.
- No browser E2E or owner-machine installation was executed in this run. Garment remains PROSES.


## Follow-up execution — 30 November 2026 (local authentication negative paths)
- Added a second real-local-HTTP authentication regression: a wrong administrator password must return HTTP 401 with `invalid_credentials` before the valid login flow proceeds.
- Source commit: `381ec240be52dd0606cdfb7673cb2213917b0b99`.
- The previous local-server test commit `dfd2469f4e8b577a6046baaa6bcbf79b3e7e9b1c` also asserts anonymous and malformed Bearer requests are rejected with HTTP 401.
- These two latest local HTTP test changes have been committed but have **not yet been verified by a fresh CI run**. Do not add them to the passed-test count until Actions executes the updated source.
- No browser E2E, owner-machine install, or live operational acceptance was performed in this execution. The last verified baseline remains run 46327933426 (76/76 API/auth + local integration 1/1) and schema/frontend run 46327933429.
- Garment remains PROSES. University remains BELUM MULAI. No cloud or Cloudflare was used.


## Follow-up execution — 30 November 2026 (fail-closed startup guard)
- Inspected the latest local server and regression test before changing code.
- Added a process-level test proving the self-hosted server exits with status 1 when `AUTH_SECRET` is missing, prints the minimum-length requirement, and does not create a SQLite database file. This protects against accidentally starting the app with an insecure/empty signing secret.
- Test source commit: `dc7a012b6abf33801dd75d92340d726c45f01d72`.
- Test execution status: **PENDING CI**. The GitHub contents API committed the test but did not execute Node locally; the repository checkout/network is unavailable in this execution environment. Do not count this assertion as passed until a fresh Actions job runs on this commit.
- Existing verified baseline remains API/local run [46327933426](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933426) (76/76 plus local integration 1/1) and schema/frontend run [46327933429](https://github.com/rahminurulyani80-source/nusatech-solution/actions/runs/46327933429). Their job steps were inspected and all completed successfully. Those runs predate the latest local-auth regression commits.
- Latest commit history was inspected; open Garment issues #1 and #2 remain open. No fresh workflow run for the newest test commit was available at the time of this report.
- Role evidence for this increment: Security Engineer and Automation Tester contributed the fail-closed test artifact; Project Manager inspected commits/issues/CI and recorded the pending verification. Other roles did not perform a new artifact-backed task in this increment.
- Blockers remain: browser E2E, full user/role administration UI and least-privilege verification, independent QA/security/accessibility review, clean install and backup/restore drill on the owner's hardware, and stable SQLite driver review. Garment remains **PROSES**; University remains **BELUM MULAI**. No cloud/Cloudflare was used.


## Follow-up implementation — organization user provisioning (30 Nov 2026)
- Commit `2ee1645d098a202f11e2dd3c20af18e5d868b200`: added tenant-scoped POST `/api/v1/garment/users`.
- Commit `d3d4f6c4c9191260093809e37f761737af94156d`: added API tests for password hashing, role assignment, audit creation, and role privilege-escalation rejection.
- Commit `0f2b86969dea58a6fc74ac1c7d3319fc19dfc4bb`: added admin UI form for creating users.
- Passwords are PBKDF2-HMAC-SHA-256 hashed with 310,000 iterations and are never returned by the API. User, role link, and audit entry are submitted in one database batch. Requested role permissions must be a subset of the acting administrator's effective permissions.
- Verification boundary: commits were confirmed in GitHub. GitHub Actions result for these newest commits has not yet been confirmed; do not treat the new tests as passed until Actions evidence is available.
- Remaining: edit/disable users, safe password reset, stronger last-administrator safeguards, UI-level E2E for user provisioning, independent security review.


## Follow-up implementation — user activation and safeguards (30 Nov 2026)
- Commit `9847fc3a2a5cf581d1d6cf7a9368dedcc5df370b`: added PATCH `/api/v1/garment/users/:id/status`, tenant-scoped and permission-gated.
- Commit `dd1a4aed0fd304246c3a90183c8d6dde62fe081f`: added tests for user deactivation, last-active-administrator protection, and self-deactivation rejection.
- Commit `bcba451aa229064d69c66066bee62b902800fbda`: added Activate/Deactivate action to the user administration table.
- Commit `97932fed180d4da13a8e951b6784ca1cb3e6bea7`: renders human-readable Active/Inactive state.
- The local server's SQLite batch implementation wraps statements in BEGIN IMMEDIATE/COMMIT, and its statement results expose meta.changes. The status update uses a guarded SQL update and conditional audit insertion via SQLite changes() in the same atomic batch.
- GitHub confirms the source commits. The workflow lookup for the latest UI commit returned no workflow runs; therefore this feature's tests remain pending and are not counted as passing.
- Remaining user administration: edit profile/role assignment, safe password reset/force-change, comprehensive browser E2E and additional concurrency/security testing.


## Safeguard refinement — non-admin deactivation (30 Nov 2026)
- Commit `0ae6243d0d04f8f8014c23373c49c1ee55b168d0` refines the guarded status update: deactivating a non-admin remains allowed even when the organization has only one active administrator; deactivating an administrator still requires another active administrator.
- Commit `24a5304f4b536f5185dd32f487c12477a6e9c734` adds a regression test for this distinction.
- The exact guarded UPDATE plus conditional `changes() > 0` audit insertion was exercised against a temporary in-memory SQLite database during review. This is a focused SQL check, not the full project test suite.
- The full Node test suite could not be run in this session because the execution environment could not resolve github.com to clone the repository. The latest changes remain pending GitHub Actions verification.

## Follow-up execution — 30 November 2026 (organization user profile management)
- Added tenant-scoped `PATCH /api/v1/garment/users/:id` for updating a user's full name, email, and optional branch assignment.
- Validates email format, rejects duplicate email within the same organization, verifies any assigned branch belongs to the same organization and is active, and preserves the existing branch when the field is omitted.
- Writes the profile change and `USER_PROFILE_UPDATED` before/after audit record as one database batch; the API requires `garment:users:manage`.
- Added API regression tests for tenant-scoped update/audit, duplicate-email rejection, and branch preservation.
- Added an **Edit Profil** control to the organization user table.
- Commits: API `dd45c095bf3afe0cc0e73d828212225081c883cb`, API branch-preservation fix `ce0806b7b9511d3cee6f764fa23825eaeaf824f1`, tests `f25bdcdde2109bcd328295483b76659f31691842` and `0756383c5ebec3edb7c3ca5c9c8f6855db1e869e`, UI `860b8ea1cbe66841e7df06af86651d916bf80822`.
- Verification: GitHub confirmed these commits are present. No CI status or workflow run was returned for these commits, so the new code and tests are **PENDING EXECUTION/CI** and must not be counted as passed. No local Node test run was possible in this environment.
- Role editing, password reset/forced password change, browser E2E, clean-machine install, and independent security/accessibility review remain open. Garment remains **PROSES**, not DONE.
- Follow-up correction commit `f1965e16d9913ce90e8aefa109960f3804e0b899` restores the original optional-branch behavior for new-user creation and applies branch preservation only to profile edits.
- Static JavaScript parse checks were run against the current API, API test file, and browser frontend; all three parsed successfully. This is syntax-only evidence, not execution of the tests or proof of runtime behavior.

## Follow-up implementation — organization user role assignment (30 Nov 2026)
- Added `PATCH /api/v1/garment/users/:id/roles` to replace a user's role set within the current organization. The endpoint validates 1–20 unique role IDs, confirms every role belongs to the tenant, and rejects any requested permission not already held by the acting administrator.
- Added an active-administrator safeguard. A role change cannot remove the last active `garment:users:manage` holder. The DELETE statement rechecks the condition in the database operation itself; role inserts and audit insertion are conditional on that guarded deletion succeeding, preventing a concurrent update from silently removing the last administrator.
- Role replacement and before/after `USER_ROLES_UPDATED` audit record run in one DB batch. User listing now exposes tenant-scoped role IDs for UI selection.
- Added **Edit Peran** to the user administration table. The administrator selects one or more role codes from the roles already loaded for that organization; the UI resolves them to IDs and sends the validated role set.
- Commits: API `05668b31e8109df6cc3a4264a33f79144d9ea6f3`; atomic last-admin guard `2a86a6695167e2b6580f5d82d614643e6b03aad2`; API regression tests `5133c81cf1270825b8f513fe7f7b635512c0bc93`; user-list role IDs `5e1e75c94a7c6299b3ba2b6c415b7bb6d6a6b932`; admin UI `2b6550100fe7cd413d0668387dbc1e8f2fe471f8`.
- Verification performed: current API, test file, and browser UI passed static JavaScript parse checks. The exact SQLite last-administrator guard was exercised against in-memory SQLite: removing one of two active administrators succeeded and wrote one audit row; attempting to remove the only active administrator left the role intact and wrote no audit row.
- GitHub combined status and the available commit workflow lookup returned no CI status/workflow run for these commits. Full Node tests and browser E2E are therefore **not yet verified**. Do not count the newly added regression tests as passed.
- Garment remains **PROSES**. Outstanding: execute full API/local and browser E2E suites against these latest commits, password reset/forced-change workflow, independent security/accessibility review, clean-machine install, owner-machine backup/restore drill, and stable SQLite driver review.

## Follow-up implementation — secure password recovery (30 Nov 2026)
- Added migration `0008_password_change_required.sql` and registered it in the local SQLite startup migration sequence. The local integration test now expects eight migrations and checks that the new user column exists.
- Added admin-only `POST /api/v1/garment/users/:id/password-reset`: generates a 192-bit random temporary password, stores only a PBKDF2-HMAC-SHA-256 hash (310,000 iterations), marks `password_change_required=1`, revokes all refresh sessions for the target user, and writes a password-reset audit event without storing the temporary password in the audit record. The temporary password is returned once in the API response.
- Added `POST /api/v1/auth/password/change`: verifies the temporary/current password, requires a different new password of at least 12 characters, updates the PBKDF2 hash, clears the forced-change flag, revokes prior sessions, and issues a fresh session.
- Authentication now blocks normal business API access while `password_change_required=1`. Login/refresh responses expose the flag so the browser client can require a password change before loading business modules.
- Added UI controls to reset a user's password. The temporary password is shown once in a confirmation alert; the user is prompted to change it at the next login. Passwords are not written to audit records.
- Commits: migration `3ad88030522cf197f653d6512053292c48e1b3eb`; local migration registration `c4f7ddd95a4dff6cb6db3c49a01c83617a6c4599`; migration integration assertion `9aee5705af9c1ef9e14486728f8ebd4dcd24af47` and `8e7679c015a7a38042e4cad72c2179ac9bdd3a2b`; auth enforcement/change endpoint `3d59cb6720a03ed39fa1113100d25d9b835e0f70`; API route `82c65f4ad1e3b995601930932bf8cd967c38f821`; admin reset API `bf41f668cb5cab1550a477c76243d253113bac2c`; UI `13704217d1d580bb79f4e2d9623fa65888625322`; reset test `cc0090b550c8ebf188003df5118110de310bb894`; forced-change access test `4932ea8a987d142064865435423f0a58e7472e5f`; password-change/session-rotation test `d9c868ddf94c12821710089b0f8027bf6b0cabae`.
- Static JavaScript parse checks passed for auth, API, browser UI, and both API/local integration test files. These are syntax checks only; full Node tests and browser E2E remain pending CI execution on the newest commits.
- Security review still required: validate the full reset/login/change flow against a real migrated SQLite DB and browser, review temporary-password display/handling, and test revoked refresh tokens and concurrent resets. Garment remains **PROSES**, not DONE.

## Security refinement — immediate access-token revocation (30 Nov 2026)
- Added migration `0009_auth_token_version.sql`; local startup now applies migrations 0001–0009 and the local integration test asserts both `password_change_required` and `auth_token_version` columns.
- Access JWTs now carry the user's token version. Protected API authentication compares it with the current database value. Administrator password reset and successful password change increment the version, invalidating previously issued access tokens immediately as well as revoking refresh sessions.
- The password-change endpoint also checks token version directly before accepting the current/temporary password, so stale tokens cannot bypass the normal middleware.
- Commits: migration `4606f0567b96bb1bdeac1acecc8d80307ffa5f00`; migration registration `7a5f8449b98f4e7777595bfa77e487ae1a0593ae`; schema assertion `d0d5ec310cab126c60e389e722b05858f8b65677`; auth token versioning `c8bb5e0ec1b86ca7972f8972388bff43529644e3`, login/refresh issuance `6c9c5ebc2da5ea0b2e0efab77e867cbb72d32ecb`, password-change version check `d0859ca78611cbfbc497bd9b40126a75223ba498`; password-reset version increment `84a9260426ed1fb2ee9254edeca6047860459eb8`; regression test `5e8c2b58b8fe18c7f1e2660b1917b0cb31fc29c8`; setup docs `f629de2c34620b66c5c1586bd52f2d4824c4b75e`; install docs `50e4d60449cffac6d159218f734b849743dc22d4`.
- A local in-memory SQLite check exercised reset state, refresh-session revocation, audit creation, and clearing the forced-change flag. JavaScript parse checks are static only; full Node test execution and browser E2E still need to run in GitHub Actions or a clean local checkout.
- Additional hardening: successful password changes now create a `USER_PASSWORD_CHANGED` audit event containing only the before/after forced-change flags (never either password or its hash). Auth implementation commit `8ff33056d723cc89906ad824527c61cc2c2983d8`; regression assertion `3f4fc575752690959b238691bfd8c20252d50640`.
- Final documentation refresh: self-hosted/authentication guides now document migrations 0001–0009, forced password-change behavior, and immediate token-version invalidation; the Garment README reflects that the user/role/password features are implemented but still awaiting verification. Commits: auth guide `f629de2c34620b66c5c1586bd52f2d4824c4b75e`, install guide `50e4d60449cffac6d159218f734b849743dc22d4`, README `4abfd62e9c1b67440a32f49c4e18346cd3aab54a`.
- Latest repository commit was confirmed as `4abfd62e9c1b67440a32f49c4e18346cd3aab54a`. Combined CI status and the available commit-workflow lookup returned no checks/runs for that commit. The GitHub clone attempt from the execution container still fails DNS resolution for `github.com`; therefore no claim is made that the complete Node suites ran or passed.


## Project manager continuation — current repository audit (30 November 2026)

### Verified source state
- Repository default branch latest commit before this note: `fc322d0dd6b0f24a3eb9fa282aa1f0de167caa0e`.
- Current local runtime and integration test sequence now register/assert **9 migrations**, including `password_change_required` and `auth_token_version`. Earlier sections in this report that mention 7 or 8 migrations describe historical snapshots and are superseded by this state.
- User administration source includes tenant-scoped profile update (`PATCH /api/v1/garment/users/:id`), role replacement (`PATCH /roles`), password reset (`POST /password-reset`), and active-status changes (`PATCH /status`). The UI renders Edit Profil, Edit Peran, Reset Password, and Aktifkan/Nonaktifkan actions.
- API regression tests are present for profile update/audit, duplicate email rejection, branch preservation/validation, role permission escalation, last-active-admin protection, password reset, forced password change, and token/session invalidation. Presence of tests is not proof that they have executed successfully.
- Browser E2E source currently logs in, visits the available module screens, creates a Buyer, checks logout, and verifies protected API rejection. It does **not** yet exercise the complete procurement-to-shipment workflow in the browser or all user administration actions.

### Latest verification boundary
- Checked combined commit status and the connector's commit-associated workflow lookup for `fc322d0dd6b0f24a3eb9fa282aa1f0de167caa0e`: no status entries or workflow runs were returned. This lookup is not proof that GitHub Actions never ran; it means no current run evidence was available through this check.
- Static JS parsing and focused in-memory SQLite checks described above remain the available recent verification. Full Node API/auth suite, real local SQLite integration suite, and browser E2E against the latest user-management commits remain **PENDING**.
- Do not count test files as passed tests. Do not declare Garment DONE until fresh CI logs and clean-install/restore evidence are reviewed.

### Next execution order
1. Obtain fresh CI execution evidence for API/auth, local SQLite integration, schema/frontend, and browser E2E. If Actions is unavailable from this session, record that limitation and do not claim a pass.
2. Extend browser E2E to create/edit/deactivate a user, replace roles, reset a password, force password change, and verify stale-token rejection.
3. Review remaining Garment requirements against actual UI/API behavior: branch/organization setup, production operation/shift/output records, QC defect/rework traceability, finishing, packing list, shipment documents, invoice/payment status, dashboards/CSV exports, pagination/search, audit coverage, and branch-scoped access. Implement and test missing MVP scope rather than marking unsupported items complete.
4. Review authentication/session, CSRF, rate limiting, tenant/branch isolation, concurrency/idempotency, inventory ledger reconciliation, accessibility, and stable SQLite driver/runtime choice.
5. Complete clean-clone install plus backup/restore drill on a clean target machine; record evidence without using cloud services.

**Status remains Garment Management: PROSES. University Management: BELUM MULAI. No cloud/Cloudflare or production data was used.**


## MVP gap audit — operational modules (30 November 2026)
Inspection of the current API route/function inventory and browser UI configuration found these scope gaps. These are not accepted as complete merely because adjacent modules exist:

| Requirement area | Current evidence | Remaining work |
|---|---|---|
| Production output by operation/line/shift | Production job create/status and a single produced quantity on completion | Add output transactions, operation/line/shift references, good/reject/rework quantities, downtime events/reasons, reconciliation and audit |
| Finishing | No finishing endpoint or UI tab found | Add finishing batches/status and traceable quantities before packing |
| Invoice/payment status | No invoice or payment endpoint/UI found | Add order-linked invoice and payment status tracking; explicitly not a general ledger |
| Dashboards and CSV exports | Current UI config is operational lists; no dashboard/report/export endpoint found in API route inventory | Add order-progress, shortage, production, QC and shipment dashboards plus bounded CSV export |
| Organization/branch administration | User profile can validate/preserve a branch ID; no branch management route/tab found | Add organization/branch setup, branch-scoped authorization, and user branch assignment UI |
| Browser acceptance | Browser E2E visits existing module screens and creates a Buyer | Extend browser workflow across procurement, production outputs, QC/rework, finishing, packing, shipment, user management and reports |

The current implementation has a working API-level procurement-to-shipment slice, but the above missing MVP functions prevent an overall acceptance pass. The next development increment must address these domain gaps with schema migrations, permission seeding, API, UI, regression tests, local SQLite integration and browser E2E together. Avoid adding a UI-only placeholder or marking any of these rows complete without executable evidence.

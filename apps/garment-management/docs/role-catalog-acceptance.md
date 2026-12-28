# Garment Role Catalog — Acceptance & Security Test Matrix

Date: 2026-12-14
Scope: documentation-only verification artifact for issue #9. This is not an implementation and does not change runtime behavior.

## Verified baseline on `main`

The following source files were fetched directly from GitHub on 2026-12-14:

| Artifact | Blob SHA | Finding |
|---|---|---|
| `apps/garment-management/src/garment-api.js` | `2c95d00f455bff02e6c23b8dae60e3e779c3ff2b` | `GET /api/v1/garment/roles` is the only role-definition route in the route map. |
| `apps/garment-management/public/garment/app.js` | `6c6f69dff2a45b997f1f2e3e4f35612e3a94926c` | Roles configuration is read-only; the add button is hidden for the roles tab. Existing role selection is for assigning roles to users, not editing role definitions. |
| `apps/garment-management/migrations/0001_initial.sql` | `4166b0b9868530983671ce2c45c2afefdf72aa88` | Roles carry `is_system`; role-permission and user-role relations use organization-scoped composite foreign keys. |
| `apps/garment-management/seeders/0001_permissions.sql` | `ca8ac29d03107ef0ad12b54f34fe23cf7042e70d` | Permission catalog includes `garment:users:manage`. |
| `apps/garment-management/tests/garment/api.test.mjs` | `b834dd7899fbcfcb429ab60e6701ece15d6e0d9b` | Existing tests cover role listing and user-role assignment/delegation/last-admin checks; no role-definition create/edit cases were found in the inspected test source. |

Route-map evidence in `garment-api.js`: `/api/v1/garment/roles` maps only `GET` to `listOrganizationRoles`. The UI explicitly hides the add button when `state.tab === "roles"`.

## Required behavior before issue #9 can be accepted

1. Create role definitions with normalized, validated code/name and tenant-scoped uniqueness.
2. Edit permitted role metadata and role-permission assignments.
3. Reject unknown permission codes; never accept arbitrary permission strings.
4. Enforce a permission delegation ceiling: an actor cannot grant permissions the actor does not effectively hold and is authorized to delegate.
5. Prevent self-escalation and cross-organization reads/writes.
6. Protect system roles from prohibited edits/deletion; define explicitly which metadata, if any, is editable.
7. Preserve at least one active effective administrator after every role-permission mutation, including changes to a shared role assigned to multiple users.
8. Write role, permission relation changes, and audit event atomically. Failed validation or failed writes must leave no partial state.
9. Audit actor, organization, branch where applicable, entity, and before/after state. Never log credentials or secrets.
10. Return stable validation/conflict/authorization errors without leaking cross-tenant data.

## Minimum API test matrix

| Case | Expected result | Must assert no write on rejection |
|---|---|---|
| Create valid tenant role with allowed permissions | 201 | No |
| Missing/invalid role code or name | 422 | Yes |
| Duplicate code within same organization | 409 | Yes |
| Same code in another organization | Tenant isolation; no collision leak | N/A |
| Unknown permission code | 422 | Yes |
| Actor attempts to grant permission not held/delegable | 403 | Yes |
| Actor attempts self-escalation | 403 | Yes |
| Read/write role from another organization | 404 or consistent non-disclosing denial | Yes |
| Edit protected system role | 403 or documented immutable-role conflict | Yes |
| Remove permission that would eliminate all active effective administrators | 409 | Yes |
| Edit shared role while retaining another active administrator | 200 | No |
| Audit insert fails after role mutation | Transaction rollback | Verify role and permissions unchanged |
| Permission relation write fails | Transaction rollback | Verify role and audit unchanged |
| Concurrent conflicting edits | One consistent outcome; no partial state | Verify persisted state |

## Minimum browser acceptance

- A permitted administrator can open the role catalog, create a role, select only delegable permissions, save, refresh, and see persisted data.
- The same administrator can edit an allowed role and see persisted changes after reload.
- System-role restrictions and validation errors are visible and actionable.
- A user without `garment:users:manage` cannot access the page or mutate role definitions.
- User-role assignment remains a separate workflow and must not be presented as role-definition editing.

## Completion evidence still required

- Implemented API and UI on a dedicated Garment branch/PR.
- Automated positive and negative API tests against the real local SQLite runtime, not only mock call assertions.
- Browser E2E for role create/edit, delegation denial, system-role protection, and last-admin protection.
- Fresh clone + fresh database evidence and review of SQLite runtime maturity before production.
- Independent review of authorization, tenant isolation, audit atomicity, and accessibility.

## Run record

- Repository: `rahminurulyani80-source/nusatech-solution`
- Base ref inspected: `main`, commit `cc6cad45231f09baa2edef901375bc83eb38db85`
- Work performed: fetched and inspected the five source artifacts listed above; created this acceptance/test matrix on a documentation-only branch.
- No application source, schema, seeder, tests, workflow, repository settings, production database, or infrastructure was changed.
- No tests or CI workflows were run.
- Issue #9 remains OPEN; Garment remains PROSES.

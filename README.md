# Nusatech Solution

Responsive company website and workspace UI preview.

## Live target
- Cloudflare Worker: https://quiet-glitter-fddd.rahmi-nurulyani80.workers.dev/
- GitHub: https://github.com/rahminurulyani80-source/nusatech-solution
- Worker name in `wrangler.toml`: `quiet-glitter-fddd`

## Project files
- `public/index.html` — company landing page.
- `public/app.html` — original workspace preview.\n- `public/operations.html` — functional browser-local prototype for Retail POS, restaurant orders, garment production, inventory, and CSV export.
- `src/index.js` — Cloudflare Worker API/static asset router.
- `src/garment-api.js` and `src/garment-auth.js` — initial Garment API and authentication implementation.
- `public/garment/` — initial responsive Garment login, buyer/style/order UI.
- `wrangler.toml` — Worker and static asset configuration.
- `index.html` — root-level preview retained for repository browsing.

## Business Suite prototype
Open `/operations.html` from the deployed site. The current browser-local prototype supports product and stock entry, retail sales with stock deduction, restaurant order tracking, and CSV export. It is separate from the new Garment API implementation.

## Garment Management — implementation in progress
- Frontend source: `public/garment/` (login, buyer/style master data, order entry, order detail and status controls).
- API: buyer/style/order routes, password login, access/refresh sessions, tenant/permission checks, and order status transitions.
- Database: D1 migrations and permission seeder under `apps/garment-management/`.
- Latest CI evidence: 17 API/auth tests passed; schema and frontend structural smoke tests passed. See [progress report](docs/progress/2026-11-30.md) and [setup/auth guide](docs/garment-setup-auth-deployment.md).
- **Not production-ready:** no D1 database is provisioned or bound, API tests use a mocked D1 interface, and complete garment workflows/browser E2E/independent QA remain outstanding. `/garment/` is not confirmed live until an approved D1 binding and deployment are completed.

## Deployment
The repository is prepared for Cloudflare Workers Builds. In Cloudflare, connect this repository under the existing Worker’s **Settings → Builds**, select branch `main`, and use the root `wrangler.toml`. The Worker name must remain `quiet-glitter-fddd`.

A GitHub commit does not itself confirm a Cloudflare deployment. Verify a successful Cloudflare build and then open the live URL.

## Demo data and security
The Business Suite prototype stores entries in the current browser's localStorage. It has no server database, authentication, multi-user sync, backup, or production security yet. The Garment application is a separate implementation in progress; its current tests do not connect to a provisioned D1 database. Do not enter real customer, employee, financial, or confidential data in either unfinished system.

## Free-first delivery
Keep the initial hosting on Cloudflare's free allowance. Add paid services only after explicit business approval.

## Product policy and 1,000-app catalog
- [Product policy and quality gates](docs/PRODUCT_POLICY_1000_APPS.md)
- [Global catalog draft — 1,000 entries](catalog/apps-1000.json)

The catalog is a structured product backlog across 20 industry/community domains. Entries are concepts, not claims of completed applications. Status must be advanced only after evidence of specification, prototype, MVP, or production readiness.

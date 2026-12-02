# Nusatech Solution

Responsive company website and workspace UI preview.

## Runtime policy
The active LPK Management and Garment Management applications are being prepared for local/on-premises operation. **Do not deploy these applications to Cloudflare or any other cloud service.** GitHub is the source-code repository, not the application runtime. The legacy Worker configuration is retained as repository history and is not part of the active application delivery.

- GitHub source: https://github.com/rahminurulyani80-source/nusatech-solution

## Project files
- `public/index.html` — company landing page.
- `public/app.html` — original workspace preview.\n- `public/operations.html` — functional browser-local prototype for Retail POS, restaurant orders, garment production, inventory, and CSV export.
- `apps/garment-management/src/index.js` — Cloudflare Worker API/static asset router.
- `apps/garment-management/src/garment-api.js` and `apps/garment-management/src/garment-auth.js` — initial Garment API and authentication implementation.
- `apps/garment-management/public/garment/` — initial responsive Garment login, buyer/style/order UI.
- `wrangler.toml` — Worker and static asset configuration.
- `index.html` — root-level preview retained for repository browsing.

## Business Suite prototype
Open `/operations.html` from the deployed site. The current browser-local prototype supports product and stock entry, retail sales with stock deduction, restaurant order tracking, and CSV export. It is separate from the new Garment API implementation.

## LPK Management — local-first

LPK Management is the current new project priority. University Management is paused. LPK source is under `apps/lpk-management/`, uses Node.js 22.13+ and local SQLite, and is not deployed to cloud services.

- [LPK application guide](apps/lpk-management/README.md)
- [LPK requirements and acceptance gates](apps/lpk-management/docs/REQUIREMENTS.md)
- Run: `npm run start:lpk`
- Bootstrap first administrator: `npm run bootstrap:lpk-admin`
- Integration tests: `npm run test:lpk`
- Local database: `var/lpk/lpk.sqlite` (ignored by Git).

Current status: PROSES. The first implementation slice includes admin login/session/CSRF, programs, participants, attendance, exam authoring/scoring API foundations, results and dashboard. Full participant exam UI, cohorts/instructors, certificates, reporting, security review, browser E2E and backup/restore acceptance remain outstanding. Use synthetic data only.

## University Management — paused

University Management is paused while LPK is the current active priority. It uses a local SQLite database and a loopback Node.js runtime; it is not production-ready until all workflows and acceptance checks pass.

- Source: `apps/university-management/`
- Schema and migrations: `apps/university-management/migrations/`
- Local server and authentication: `apps/university-management/src/local-server.js`
- First administrator: `apps/university-management/scripts/bootstrap-admin.mjs`
- Installation and backup/restore: [Local installation guide](apps/university-management/docs/LOCAL-INSTALLATION.md)
- Acceptance criteria: [University requirements](apps/university-management/docs/REQUIREMENTS.md)

Run from the repository root with Node.js 22.13+:

```sh
npm run start:university
npm run test:university
```

The application currently has login, campus and academic-structure setup, admissions-to-student conversion, academic calendar, course catalog/prerequisites, course offerings and initial timetable APIs. Student course registration/add-drop with prerequisite, registration-window, capacity and timetable validation is now included. Attendance, grading, finance and graduation workflows remain incomplete. Do not enter real student data.

## Garment Management — self-hosted first

Garment Management is being developed for local/on-premises operation first, per owner instruction. **Do not provision Cloudflare D1, deploy to Cloudflare, or use another cloud service for this application.** Source code, schema, seeders, install scripts, documentation, and test evidence are maintained in this GitHub repository.

- Frontend: `apps/garment-management/public/garment/` — Buyer, Style, Supplier, Material, Warehouse, Procurement, BOM, Inventory, Orders, Production, QC, Packing, and Shipment screens.
- Backend: tenant-scoped APIs, role/permission checks, audit records, procurement/receiving, BOM, production, QC, finished-goods, packing, and shipment workflow.
- Local runtime: `apps/garment-management/src/local-server.js` — Node.js HTTP server with an on-disk SQLite database; no Cloudflare dependency.
- Schema: seven ordered migrations and permission seeder under `apps/garment-management/`.
- First administrator: `apps/garment-management/scripts/bootstrap-garment-admin.mjs`.
- Local installation: [Self-hosted setup guide](apps/garment-management/docs/SELF-HOSTED-INSTALLATION.md).
- Operational process: [Garment workflow guide](apps/garment-management/docs/OPERATIONAL-WORKFLOWS.md).

### Run locally

Requires Node.js 22.13+.

```sh
export AUTH_SECRET="$(openssl rand -base64 48)"
npm run start:garment
```

Open `http://127.0.0.1:8787/garment/`. The first run creates the SQLite database, applies migrations 0001–0007, and seeds permissions. Follow the self-hosted guide to create the first organization administrator securely.

### Current acceptance boundary

The self-hosted server, schema initialization, frontend serving, first-admin bootstrap, login, and authenticated Buyer create/list path have been added to automated integration coverage. Latest CI evidence must be checked before each release. This is **not yet declared ready for live company operations**: complete browser E2E across every workflow, full user/role administration, independent security/accessibility review, fresh-install verification on the owner's clean machine, and an operational backup/restore drill on the owner's hardware remain mandatory. The built-in Node SQLite API currently emits an experimental warning and must be reviewed/replaced with a stable driver before production use. Do not enter real business data until those gates pass.

## Deployment

Garment Management is not to be deployed to Cloudflare or any other cloud until the owner explicitly changes this instruction. For current use, follow the self-hosted installation guide. The existing Cloudflare Worker configuration relates to the separate website target and is not a prerequisite for local Garment Management.

## Demo data and security
The Business Suite prototype stores entries in the current browser's localStorage. It has no server database, authentication, multi-user sync, backup, or production security yet. The Garment application is a separate implementation in progress; its current tests do not connect to a provisioned D1 database. Do not enter real customer, employee, financial, or confidential data in either unfinished system.

## Free-first delivery
Keep the initial hosting on Cloudflare's free allowance. Add paid services only after explicit business approval.

## Product policy and 1,000-app catalog
- [Product policy and quality gates](docs/PRODUCT_POLICY_1000_APPS.md)
- [Global catalog draft — 1,000 entries](catalog/apps-1000.json)

The catalog is a structured product backlog across 20 industry/community domains. Entries are concepts, not claims of completed applications. Status must be advanced only after evidence of specification, prototype, MVP, or production readiness.

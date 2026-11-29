# Nusatech Solution

Responsive company website and workspace UI preview.

## Live target
- Cloudflare Worker: https://quiet-glitter-fddd.rahmi-nurulyani80.workers.dev/
- GitHub: https://github.com/rahminurulyani80-source/nusatech-solution
- Worker name in `wrangler.toml`: `quiet-glitter-fddd`

## Project files
- `public/index.html` — company landing page.
- `public/app.html` — original workspace preview.\n- `public/operations.html` — functional browser-local prototype for Retail POS, restaurant orders, garment production, inventory, and CSV export.
- `src/index.js` — Cloudflare Worker static asset handler.
- `wrangler.toml` — Worker and static asset configuration.
- `index.html` — root-level preview retained for repository browsing.

## Business Suite prototype\nOpen `/operations.html` from the deployed site. The current prototype supports product and stock entry, retail sales with stock deduction, restaurant order tracking, garment production progress, and CSV export.\n\n## Deployment
The repository is prepared for Cloudflare Workers Builds. In Cloudflare, connect this repository under the existing Worker’s **Settings → Builds**, select branch `main`, and use the root `wrangler.toml`. The Worker name must remain `quiet-glitter-fddd`.

A GitHub commit does not itself confirm a Cloudflare deployment. Verify a successful Cloudflare build and then open the live URL.

## Demo data and security
The Business Suite prototype stores entries in the current browser's localStorage. It has no server database, authentication, multi-user sync, backup, or production security yet. Do not enter real customer, employee, financial, or confidential data. Browser-local data is not shared across devices.

## Free-first delivery
Keep the initial hosting on Cloudflare's free allowance. Add paid services only after explicit business approval.

## Product policy and 1,000-app catalog
- [Product policy and quality gates](docs/PRODUCT_POLICY_1000_APPS.md)
- [Global catalog draft — 1,000 entries](catalog/apps-1000.json)

The catalog is a structured product backlog across 20 industry/community domains. Entries are concepts, not claims of completed applications. Status must be advanced only after evidence of specification, prototype, MVP, or production readiness.

# Nusatech Solution

Responsive company website and workspace UI preview.

## Live target
- Cloudflare Worker: https://quiet-glitter-fddd.rahmi-nurulyani80.workers.dev/
- GitHub: https://github.com/rahminurulyani80-source/nusatech-solution
- Worker name in `wrangler.toml`: `quiet-glitter-fddd`

## Project files
- `public/index.html` — company landing page.
- `public/app.html` — responsive interactive workspace demo.
- `src/index.js` — Cloudflare Worker static asset handler.
- `wrangler.toml` — Worker and static asset configuration.
- `index.html` — root-level preview retained for repository browsing.

## Deployment
The repository is prepared for Cloudflare Workers Builds. In Cloudflare, connect this repository under the existing Worker’s **Settings → Builds**, select branch `main`, and use the root `wrangler.toml`. The Worker name must remain `quiet-glitter-fddd`.

A GitHub commit does not itself confirm a Cloudflare deployment. Verify a successful Cloudflare build and then open the live URL.

## Demo data and security
The workspace page uses illustrative sample metrics only. It has no production database, authentication, customer records, or live task synchronization. Never commit credentials, API keys, or personal data.

## Free-first delivery
Keep the initial hosting on Cloudflare's free allowance. Add paid services only after explicit business approval.

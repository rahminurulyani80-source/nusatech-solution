# LPK Management — decision log

## 2026-12-03 — institutional identity remains intentionally blank

**Decision:** Do not enter placeholder or invented institutional identity data. Keep the official logo, authorized official's signature/seal, institution-approved name/address, and certificate wording blank/pending until the institution's identity and authorization are formally approved.

**Implementation rule:**
- The identity-settings module may remain available to authorized LPK administrators.
- An empty logo/signature is an intentional valid pre-launch state, not a setup failure.
- Certificates must not display an unofficial logo, signature, seal, official name, or title.
- Identity status must remain `pending`; do not mark it `verified` until all required official fields and assets are supplied and authorized.
- Keep the public certificate origin configurable. Use the real institution-controlled HTTPS hostname only after it exists and its TLS/reverse-proxy configuration is verified. Do not invent a public URL. Loopback HTTP is for local development only.
- Re-test certificate rendering and QR verification after approved identity and HTTPS settings are entered.

**Reason:** Prevents an unapproved or fabricated institutional identity from appearing on certificates or public verification pages.

**Acceptance evidence required later:** authorized institution name/address, approved certificate wording, official logo asset, authorized signatory name/title and signature/seal, real HTTPS origin, and successful certificate print/QR verification tests.

## Release status

LPK remains **PROSES — NOT DONE / NOT PRODUCTION READY**. Passing CI is necessary but does not replace security review, full browser E2E, clean-clone installation, migration/restore drills, malware-scanning integration, privacy/retention approval, and institution acceptance.

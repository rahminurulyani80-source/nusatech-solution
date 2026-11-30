# University Management

University Management is the active next product in the fixed Nusatech 40-application portfolio. Development is local/on-premises first; source, schema, tests and documentation stay in this repository. No cloud deployment or production data is in scope.

## Product scope
A multi-campus university information system covering admissions, student records, academic structure, course catalog, semester planning, course registration, class schedules, attendance, assessment/grades, tuition invoices/payments, academic transcripts, graduation clearance and operational reporting. Library, dormitory, research/thesis and alumni workflows are planned extensions, not implemented claims.

## Current status
**PROSES — foundation implementation.** The initial relational schema and product requirements are established. This is not yet a usable or production-ready application.

## Runtime target
- Node.js 22.13+ for the local self-hosted runtime.
- Dedicated SQLite database stored on the institution's own server/workstation.
- Secrets supplied through environment variables; never commit secrets or real student data.
- Default bind should be loopback; LAN exposure requires institution-managed firewall/VPN.

Runtime, authentication, API, responsive UI, migration runner, seeders, automated tests, backup/restore and installation guide remain delivery work. Do not use the Garment database or mix application schemas.

## Acceptance gates
See docs/REQUIREMENTS.md. University Management remains PROSES until every required workflow, security boundary, migration, automated test, clean installation and backup/restore check is evidenced.

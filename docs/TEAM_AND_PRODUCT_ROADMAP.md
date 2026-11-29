# Nusatech Solution — Team & Product Roadmap
**Version:** 1.0  
**Date:** 29 November 2026  
**Status:** Operating plan — proposed staffing, not a record of hired employees or completed deployments.

## Mission
Build a broad portfolio of useful software for organizations, businesses, public services, and everyday life worldwide. The ambition is to cover the major software markets, not to claim ownership of every existing application or copy competitors. Products must solve real workflows, respect local laws, protect data, and be tested before production release.

## Staffing plan
The following is the proposed allocation for a 30-person delivery organization. It does not mean these people have been recruited or are currently working.

### 20 developers
| Squad | Headcount | Ownership |
|---|---:|---|
| Core platform & architecture | 4 | Tenant isolation, identity, roles, shared API, database conventions |
| Web & mobile foundations | 3 | Reusable UI, responsive/mobile experience, accessibility |
| Education | 3 | School, pesantren, madrasah, TPQ, courses, campus |
| Commerce & hospitality | 3 | Retail, POS, restaurant, catering, marketplace |
| Local services | 3 | Laundry, car wash, cleaning, salon/barber, repair, pet care |
| Industry & logistics | 2 | Garment, manufacturing, warehouse, fleet, delivery |
| Public services & specialist products | 2 | HR, finance, healthcare, agriculture, village, nonprofit |
| **Total** | **20** | |

### 10 deployment, QA & operations staff
| Role | Headcount | Ownership |
|---|---:|---|
| Release / CI-CD engineers | 2 | Build pipelines, staging, release automation, rollback |
| QA automation engineers | 3 | Test plans, automated regression, acceptance tests |
| Infrastructure / reliability | 2 | Environments, monitoring, backups, incident response |
| Security & privacy | 1 | Dependency checks, access reviews, threat modeling |
| Product operations & documentation | 2 | Release notes, runbooks, catalog quality, support handover |
| **Total** | **10** | |

## Product portfolio — first waves
1. **Shared platform:** identity, organization/tenant management, permissions, audit trail, notifications, files, reporting, integrations, billing hooks.
2. **Education:** school management, pesantren and madrasah management, TPQ, student information, admissions, attendance, timetable, grades, fees, library, parent communication, learning management.
3. **Commerce & hospitality:** retail POS, inventory, purchasing, restaurant, cafe, catering, online ordering, reservations, multi-branch operations.
4. **Local services:** laundry and dry-cleaning, pickup/delivery laundry, self-service laundromat, car wash, detailing, motorcycle wash, vehicle workshop, tire service, salon, barber, spa, cleaning/janitorial, pest control, pool maintenance, pet grooming and boarding, tailoring, shoe repair, electronics repair, home maintenance.
5. **Industry & supply chain:** garment production, manufacturing, quality management, warehouse, procurement, distribution, courier, fleet, route planning, asset maintenance.
6. **Organization & public services:** HR/payroll, accounting, cooperative, foundation/nonprofit, village administration, clinic and appointment operations, agriculture/farm, construction, property, hotel/tourism, event, legal practice, membership and association management.

## Delivery sequence
- **Wave 0 — Foundation:** architecture decision, data model, authentication/RBAC, tenant boundaries, audit, CI/CD, staging, automated tests, backup/restore procedure.
- **Wave 1 — Prove the platform:** deliver a usable school/pesantren workflow and a usable local-service workflow (laundry or car wash) on the shared foundation.
- **Wave 2 — Reusable business modules:** customer, service catalog, order/job ticket, scheduling, staff assignment, inventory/consumables, payments, receipts, reports, branch support.
- **Wave 3 — Expand by vertical:** deliver additional products from the catalog using shared modules and validated customer requirements.
- **Wave 4 — Production hardening:** security review, load testing, monitoring, incident runbooks, restore drills, privacy and legal review per deployment country.

## Release gates
Every public production release must have: a named product owner; documented user roles and workflows; tenant/data isolation tests where multi-tenant; automated tests for critical flows; security and dependency checks; backup and restore verification; monitoring and rollback plan; privacy notice and terms appropriate to the market; and explicit production sign-off.

## Deployment policy
- GitHub is source control, not a production database or hosting environment.
- A successful commit is not a deployment. A release is called deployed only after the target environment reports success and a smoke test passes.
- Use free tiers only for development/demo where their limits and terms fit. Do not put sensitive or real customer data into localStorage demos or unapproved infrastructure.
- No paid service, domain purchase, credit-card commitment, or production migration without owner approval.
- Keep credentials, API keys, personal data, and customer exports out of Git.

## Portfolio measurement
Track each catalog item as Idea → Discovery → Specified → Prototype → MVP → Production. Report counts by stage. The 1,000-item catalog is a planning backlog, not 1,000 finished products. Prioritize customer value, reuse, security, and sustainable support over raw app count.

## Research basis
This portfolio structure is informed by public software-market taxonomies and category maps, including IDC's 2026 worldwide software taxonomy, Gartner's enterprise software market categories, and public application catalogues. These are references for coverage, not permission to copy proprietary products or content.

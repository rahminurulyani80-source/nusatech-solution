# Nusatech Virtual Team Operating & Monitoring System

**Owner:** Pak Bos  
**Portfolio:** Fixed 40 apps only  
**Project manager:** ChatGPT Project Manager  
**Operating rule:** Evidence over status claims.

## 1. What "20 virtual roles" means
The 20 roles are specialist responsibilities coordinated by the Project Manager in available automation/chat execution runs. They are not 20 independent background agents, human staff, or continuously running processes. No role may claim work without a linked artifact, commit, test output, review, or recorded blocker.

## 2. Role accountability

| # | Virtual role | Accountable output | Acceptance evidence |
|---:|---|---|---|
| 1 | Project Manager | Priority, dependencies, sprint board, risk escalation, owner report | Updated issue board, register, dated report |
| 2 | Product Owner | Product scope and acceptance criteria | Approved scope and acceptance checklist |
| 3 | Business Analyst | Business workflows and rules | Workflow map and testable requirements |
| 4 | Garment Domain Analyst | Garment order, style, BOM/material, production, QC and shipment rules | Domain review and scenario cases |
| 5 | Retail Domain Analyst | Store, POS, pricing, returns and stock rules | Domain review (only when Retail starts) |
| 6 | Super App Analyst | Modules, identity, tenant and integration boundaries | Architecture/scope review (only when started) |
| 7 | UX Researcher | User roles, journeys and usability risks | User journeys and research assumptions |
| 8 | UI/UX Designer | Responsive screens and interaction states | Screen specs/prototypes plus review; prototype is not DONE |
| 9 | Frontend Architect/Developer | Accessible responsive frontend | Committed source and UI tests |
| 10 | Backend Architect/Developer | APIs and business services | Committed source, API tests and authorization checks |
| 11 | Database Engineer | Schema, migrations, indexes, constraints, seeders | Reproducible migration plus DB test output |
| 12 | API/Integration Engineer | API contracts and integration adapters | Contract tests and integration documentation |
| 13 | Security Engineer | Threat model, auth, authorization, tenant isolation, secrets handling | Security checklist and negative tests |
| 14 | QA Lead | Test strategy, traceability and release gate | Test plan and signed evidence summary |
| 15 | Functional Tester | Business workflow verification | Reproducible scenarios and results |
| 16 | Automation Tester | Automated regression and CI | Workflow run URL, logs and passing results |
| 17 | DevOps/Release Engineer | Reproducible build, deployment and rollback | Build/deploy logs, config template and rollback guide |
| 18 | Technical Writer | Installation, operations, user and backup/restore docs | Reviewed documentation |
| 19 | Product/Architecture Reviewer | Independent design/code review | Review findings and resolution links |
| 20 | Release & Support Engineer | Release checklist, known issues and support readiness | Release evidence and support runbook |

A role can hold more than one responsibility during a run, but the report must identify actual work performed. Parallel work is not claimed unless separate artifacts show it.

## 3. Work-item lifecycle
Every work item must have: unique issue, product, accountable role, exact deliverable, acceptance criteria, dependency, priority, status, target date/estimate, evidence links, test command/result, reviewer, and blocker.

Statuses:
- BACKLOG: not started.
- READY: acceptance criteria and dependencies are clear.
- IN PROGRESS: implementation artifact is being produced.
- REVIEW: code/documentation is ready for independent review.
- TESTING: tests are actually running or being verified.
- BLOCKED: explicit blocker and owner action needed.
- DONE: acceptance criteria met and evidence linked.

A commit alone does not mean DONE. A test file alone does not mean tests passed. A CI workflow file alone does not mean CI ran.

## 4. Monitoring cadence
- Every automation run: inspect open work, recent commits, workflow runs, failed jobs and blockers; do one measurable implementation task; update issue/register/report.
- Daily: report completed artifacts, in-progress item, blocked item, actual tests and next actions.
- At each review gate: security, database integrity, functional workflows, fresh install and backup/restore evidence.
- If an automation run has no execution environment or cannot reach a required system, record BLOCKED; do not fabricate activity.

## 5. Project Manager controls
1. Keep the 40-app portfolio frozen and follow approved priority order.
2. Limit active product development to the current priority app unless a shared dependency is demonstrably needed.
3. Break work into small, reviewable vertical slices; integrate frequently.
4. Require tests and review before moving work to DONE.
5. Escalate cost, account, infrastructure, production database and public deployment decisions to the owner before action.
6. Never use HRIS production assets or credentials for Nusatech.
7. No WhatsApp notifications; Pak Bos will request reports in chat.

## 6. Current Garment work queue
1. Verify migration by executing SQLite smoke test in CI and inspect actual logs.
2. Resolve schema issues found by tests; add migration rollback/upgrade strategy.
3. Add Worker/D1 runtime configuration and reproducible local setup (do not provision production DB without approval).
4. Implement secure authentication/session lifecycle and tenant-scoped authorization.
5. Implement customer/buyer/style/order/size APIs with validation and audit.
6. Implement material, warehouse, inventory receipt/issue ledger.
7. Implement production planning, work orders, operation tracking, QC, packing and shipment.
8. Add frontend workflows and end-to-end tests.
9. Complete backup/restore, install guide, threat review and fresh-install acceptance.

## 7. Current infrastructure truth
The daily automation is scheduled, but the automation inspection returned no attached execution environment. GitHub Actions workflow has been committed, but at the time of the last check GitHub Actions has executed successful API/auth and schema/frontend runs (latest verified prior run IDs 46316768025 and 46316768024; a new run for the permission regression test is queued as 46319096846/46319096818). No D1 database instance is provisioned. These are explicit blockers to continuous background development and verified database testing. The Project Manager must not describe the virtual roles as actively working outside actual execution runs.

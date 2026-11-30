# University Management — architecture baseline

## Deployment model
A standalone Node.js local/on-premises service backed by a dedicated SQLite database file. The app must not share the Garment database, migrations, auth sessions, or tenant identifiers. Default listener is loopback; remote access is through a controlled campus network/VPN and firewall.

## Logical layers
- Browser UI: responsive role-aware screens; all permissions rechecked by API.
- HTTP/API: validation, authentication, institution and campus scope, workflow transitions.
- Domain services: admissions, student lifecycle, curriculum, registration, attendance, grading, finance and graduation.
- Persistence: ordered SQLite migrations, transaction boundaries, indexes, foreign keys and append-only audit history.
- Operations: secure first-admin bootstrap, health check, backup/restore, structured logs and installation docs.

## Isolation model
Every institution-owned entity carries institution_id; references use composite foreign keys including the institution key. Every campus-bound record carries campus_id and is checked against the user's authorized campus scope. Cross-institution identifiers must fail closed even when guessed by a client.

## Initial schema
Migration 0001_core.sql establishes institution/campus/academic structure, users and role permissions, admissions and students, course catalog and offerings, registrations, class sessions/attendance, assessments/grades, invoices/payments/allocations and audit records. Additional migrations add workflow constraints and indexes without editing already-applied migrations.

## Important design decisions
- Currency is stored as integer minor units (for IDR, whole rupiah); never use floating point for money.
- Grades use numeric score plus explicit workflow state and audit history; final grade scale/GPA rules must be institution-configurable before transcript release.
- Course registration must use one transaction for prerequisites, capacity and timetable checks to avoid race conditions.
- Payment allocation and invoice balance must be transactionally reconciled from posted records.
- Student document uploads require a separate storage/retention/security decision; no public file paths or secrets in this baseline.

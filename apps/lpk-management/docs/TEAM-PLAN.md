# LPK Management — 20 virtual team work plan

All roles below are coordinated virtual responsibilities, not 20 independent human workers or always-on agents. Work is evidenced by repository changes, CI runs and acceptance checks.

| No. | Virtual team role | Current responsibility | Evidence / acceptance |
|---:|---|---|---|
| 1 | Project Manager / Product Owner | Scope, priority, risk, dependencies, acceptance and GitHub reporting | Issue #5, PR #6, decision log |
| 2 | LPK Operations Analyst | Registration, cohort and graduate workflows | Requirements and workflow tests |
| 3 | Curriculum Analyst | Programs, competency units, materials and training hours | Curriculum model and validations |
| 4 | Registration Analyst | Applicant/participant records, document checklist and enrollment | Participant lifecycle tests |
| 5 | Examination Analyst | Question bank, exam rules, scoring and remedial policy | Exam test cases and scoring tests |
| 6 | Attendance & Scheduling Analyst | Instructor assignments, session calendar and attendance | Session/attendance integration tests |
| 7 | UX Researcher | Admin, instructor and participant journeys | User-flow review |
| 8 | UI Designer | Responsive dashboard, forms, accessibility patterns | Responsive and accessibility review |
| 9 | Frontend Engineer | Dashboard, user/cohort/session/attendance/exam/certificate UI | Inline JS smoke and browser E2E |
| 10 | Backend Engineer | Authenticated APIs and transactional business rules | API integration tests |
| 11 | Database Engineer | SQLite schema, constraints, migrations, backup and restore | Integrity, FK and restore tests |
| 12 | API / Integration Engineer | API contracts and module integration | Contract and integration tests |
| 13 | Security Engineer | Sessions, CSRF, authorization, privacy, rate limits and threat review | Negative tests and independent security checklist |
| 14 | QA Functional | Validate LPK operational workflows | Acceptance test matrix |
| 15 | QA API / Database | Validate API, persistence, constraints and edge cases | SQLite integration and negative tests |
| 16 | QA Browser E2E | Verify complete journeys in a real browser | Browser E2E evidence |
| 17 | DevOps / CI | GitHub Actions, local installation, backup/restore operations | Green CI and install/restore evidence |
| 18 | Technical Writer | Installation, user guide, admin and operations manuals | Versioned documentation |
| 19 | Independent Reviewer | Cross-review code, security and acceptance evidence | Review notes and defect closure |
| 20 | Support / Coordinator | Track blockers, feedback, test data and release readiness | Blocker log and release checklist |

## Delivery sequence
1. Core identity, program and participant records.
2. Cohorts, instructors, schedules and session attendance.
3. Exam authoring, timed participant exams, scoring and results.
4. Certificates, verification and revocation.
5. Learning materials, assignments, practical competency assessment and graduate tracking.
6. Finance, invoices, payments and reconciliation.
7. Reports, exports, audit, access controls and operations.
8. Full API/browser E2E, security/privacy/accessibility review, clean install and restore drill.

## Governance
- One accountable role per task; reviewers are separate from implementers.
- Every task must link to files/commits, acceptance criteria and test evidence.
- No DONE status for a feature based on UI-only or documentation-only work.
- No application DONE until all mandatory release gates pass.
- Keep all runtime and personal data local; GitHub is source control only.

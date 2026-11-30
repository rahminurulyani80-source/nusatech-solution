# Garment Management — Product Requirements v0.1

**Product:** Nusatech Garment Management  
**Stage:** Implementation in progress; acceptance and production readiness not yet verified  
**Owner priority:** First product to build  
**Date:** 29–30 November 2026

## 1. Product goal
A multi-user garment/factory operations system that manages orders from buyer inquiry and sample approval through production, quality control, packing, shipment, and invoice status. It must preserve traceability by buyer, style, order, color, size, production batch, and work operation.

## 2. Users and permissions
- **Owner / Super Admin:** organization settings, all branches, users, roles, reports, audit.
- **Merchandiser / Sales:** buyers, inquiries, styles, purchase orders, order changes, delivery commitments.
- **PPC / Planner:** capacity, production plans, line allocation, material readiness, daily targets.
- **Purchasing:** suppliers, purchase requests, purchase orders, expected receipts.
- **Warehouse:** receiving, lot/batch records, stock movements, issue/return to production.
- **Production Supervisor:** line assignment, operation progress, output, rejects, downtime.
- **Quality Control:** inline/end-line/final inspection, defects, rework, pass/fail.
- **Finishing & Packing:** finishing status, carton packing, packing list.
- **Shipping:** shipment booking, dispatch, delivery evidence.
- **Finance:** cost summaries, invoice/payment status (not a full accounting ledger in MVP).
- **Viewer / Buyer portal (later):** read-only approved order milestones; excluded from first MVP.

Permissions must be enforced server-side. Users may only access their organization and authorized branches. No role may approve its own restricted action if a separation-of-duties rule is configured.

## 3. MVP scope
1. Organization, branch, user, role, and permission setup.
2. Buyer/customer and supplier master data.
3. Style master: style code, description, season, product type, measurement/spec attachment metadata.
4. Purchase/customer order: PO number, buyer, style, quantity, currency, unit price, order date, ex-factory date, status.
5. Order lines by color and size with planned quantities.
6. Bill of materials (BOM) and material requirements by order/style/color; fabric, trims, packaging.
7. Purchase requests/orders and goods receipt; warehouse stock ledger by item, lot, unit, and location.
8. Material issue and return to production with transaction history.
9. Production planning by order, line, operation, target date, and target quantity.
10. Daily production output by line/operation/shift; reject, rework, downtime reason.
11. QC inspections with sampling reference, defect code, quantity checked, pass/fail, corrective action.
12. Finishing, packing, carton details, packing list.
13. Shipment record and order milestone tracking.
14. Basic order costing summary and invoice/payment status.
15. Dashboards and CSV exports for order progress, material shortages, production output, QC defects, shipment readiness.
16. Audit trail for critical changes and a documented backup/restore process.

## 4. Explicit exclusions from MVP
- Payroll, attendance, biometric device integration.
- Full general ledger/accounting, tax filing, banking integration.
- E-commerce storefront and buyer self-service portal.
- Automatic carrier integrations and live GPS tracking.
- AI demand forecasting and machine/IoT integrations.
- Native mobile apps; responsive web first.

## 5. Core workflow
1. Merchandiser registers buyer, style, and buyer PO.
2. Order is reviewed and approved; quantity is split by color/size.
3. PPC creates production plan and line/operation targets.
4. Purchasing raises material requests; warehouse records receipts and lot details.
5. Warehouse issues materials to the planned order; returns and wastage are recorded.
6. Production supervisor records output by operation/line/shift.
7. QC records inspection, defects, rework, and release decisions.
8. Finishing and packing record completed quantities and carton composition.
9. Shipping records dispatch, documents, and delivery status.
10. Finance updates invoice/payment status; management reviews margin and performance.

## 6. Core data model (logical entities)
- organizations, branches, users, roles, permissions, user_roles, role_permissions
- buyers, suppliers, styles, style_attachments
- customer_orders, customer_order_lines, order_size_quantities, order_status_history
- materials, units_of_measure, warehouses, warehouse_locations, inventory_lots, stock_movements
- bills_of_materials, bom_lines, purchase_requests, purchase_orders, purchase_order_lines, goods_receipts
- production_plans, production_lines, operations, production_targets, production_outputs, downtime_events
- qc_inspections, qc_defects, rework_records
- finishing_batches, packing_cartons, packing_carton_lines, packing_lists
- shipments, shipment_documents, invoices, payment_records
- audit_logs, file_metadata, notifications

All transactional tables must carry organization_id and, where relevant, branch_id. Use foreign keys, unique business keys scoped by organization, decimal quantities/currency, UTC timestamps stored consistently, and immutable stock movement records. Avoid deleting posted financial/inventory transactions; use reversals/corrections with audit history.

## 7. Acceptance criteria for MVP
- A fresh installation can create the first organization and initial Super Admin through a documented secure process.
- A user without permission cannot read or mutate a restricted module through either UI or API.
- Organization A cannot access Organization B records by changing IDs or API parameters.
- An approved order can be split by color/size and traced through material, production, QC, packing, and shipment.
- Stock on hand is derived from posted receipts/issues/returns/adjustments; concurrent postings cannot create negative or duplicated stock.
- Production totals reconcile to recorded good output, reject, and rework quantities.
- QC fail status prevents a batch from being marked shipment-ready until disposition is recorded.
- Order dashboard totals match underlying order and transaction records.
- Critical edits and postings record actor, timestamp, action, and before/after values.
- Automated tests cover permissions, tenant isolation, order lifecycle, stock ledger, production posting, QC hold, and shipment readiness.
- Backup can be restored into a clean test database and core records verified.
- Setup guide succeeds from a clean clone without undocumented manual steps.

## 8. Non-functional requirements
- Responsive web UI for desktop/tablet/mobile.
- Secure password hashing, CSRF protection, input validation, rate limiting, session security, least-privilege roles.
- Tenant isolation enforced in service/query layer, not only UI.
- Audit logs for approvals, order quantity/date changes, stock postings, production output, QC disposition, shipment and finance updates.
- Database transactions for stock and production postings; idempotency for retryable API operations.
- Search, pagination, export limits, and indexes for common filters.
- Configurable locale, timezone, currency, and units; initial UI language Bahasa Indonesia.
- No secrets or real factory/customer data committed to GitHub.

## 9. Architecture decision status
Not yet selected. Before implementation, compare a self-hostable backend and relational database against the owner's free-first constraints, deployment realities, and long-term support. GitHub is source control only; it is not the runtime or production database. Do not reuse HRIS hosting/database without separate owner approval.

## 10. Open decisions / validation
- Factory type and workflow variations (CMT, FOB, knitting/dyeing, printing, subcontractors).
- Whether costing is order-level only or includes operation-level labor/overhead.
- Multi-company/multi-branch needs and who can approve PO/order changes.
- Units of measure, stock valuation method, and inventory adjustment approval.
- Local statutory/accounting requirements for invoices and tax.
- Whether first pilot customer needs barcode/QR labels and offline operation.

These are discovery items. Do not block the initial domain model on speculative integrations; record decisions before implementing affected modules.

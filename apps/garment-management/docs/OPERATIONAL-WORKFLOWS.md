# Garment Management — operational workflow

This document describes the current implementation path from supplier procurement to customer shipment. The owner has directed local/on-premises delivery first; no Cloudflare or hosted database is to be used in this phase. The application remains under development pending full acceptance.

## Required initialization

Run the self-hosted application from the repository root with Node.js 22.13+ and a strong persistent `AUTH_SECRET`:

```sh
export AUTH_SECRET="$(openssl rand -base64 48)"
npm run start:garment
```

On first startup, `apps/garment-management/src/local-server.js` creates the on-disk SQLite database, applies migrations 0001–0007 in order, records each applied migration, and seeds `0001_permissions.sql`. The default database path is `var/garment/garment.sqlite`; set `GARMENT_DATA_DIR` to use another protected local directory. See [self-hosted installation](SELF-HOSTED-INSTALLATION.md) for secure first-administrator bootstrap and persistence instructions.

No D1 database, Cloudflare account, or cloud binding is required or authorized for the current delivery phase.

## Business sequence

### 1. Master data
Create buyer, supplier, style, material, and warehouse records. Archiving is soft and preserves historical references. Archived buyers/styles/suppliers/materials/warehouses cannot be used for new workflows where an active record is required.

### 2. Supplier procurement and receiving
- Create a supplier purchase order with supplier, receiving warehouse, PO number, date, and one or more material lines.
- Approve the draft PO.
- Receive each PO line through inventory receipt using its `purchase_order_line_id`. The API checks supplier, warehouse, material, remaining ordered quantity, and active PO state.
- Receipts create/reuse a lot and append an immutable positive stock movement with an idempotency key. PO line received quantities and PO status are advanced.

### 3. Style BOM
Create a BOM version for a style with material components, quantity per finished unit, and wastage percentage. Activate the BOM; only one active BOM version per style is retained (the prior active version becomes obsolete).

### 4. Customer order and production
- Create the customer order and lines.
- Submit and approve the order through the permitted status transitions.
- Create production jobs against an order line. An active style BOM is required; planned quantities cannot exceed the remaining order quantity.
- Start the production job.
- Issue material by lot with `reference_type=PRODUCTION` and `reference_id=<production job id>`. Stock cannot go negative. If the job has a BOM, only BOM materials can be issued and cumulative issue quantity is limited by planned output × BOM usage × wastage.
- Complete the job with an actual produced quantity not greater than its plan. Completion creates a finished-goods lot and a positive finished-goods inventory movement in the selected output warehouse.

### 5. Quality Control
Record QC inspections only against completed production jobs. Inspected quantity must reconcile exactly to accepted plus rejected quantity and cannot exceed production output. PASS quantities count toward packing; HOLD/FAIL put the customer order on QC hold. After rework, an authorized QC user can resolve that inspection to PASS; the before/after result is audited. When PASS inspections cover the entire ordered quantity, the order can return to the production-ready state.

### 6. Packing and finished goods
Create a packing batch only after QC PASS accepted quantities cover all order lines. Add cartons and carton items; carton quantities cannot exceed QC-accepted quantities or the available QC-released finished-goods lot balance. Packing posts negative finished-goods movements against the consumed lots. A batch can be marked PACKED only after its packed quantity covers the entire customer order quantity.

### 7. Shipment and delivery
Create a shipment only from a PACKED batch. Dispatch requires carrier and tracking number. Delivery confirmation moves the shipment to DELIVERED and closes the customer order. Manual order status changes cannot bypass the packing/shipment status gates.

## API route index

All routes are under `/api/v1/garment` and require authenticated, permission-checked access unless noted.

| Area | Routes |
|---|---|
| Masters | `GET/POST /buyers`, `PATCH /buyers/:id`, `POST /buyers/:id/archive`; same pattern for `/suppliers`, `/styles`, `/materials`, `/warehouses` |
| Orders | `GET/POST /orders`, `GET /orders/:id`, `PATCH /orders/:id`, `PATCH /orders/:id/status` |
| Procurement | `GET/POST /procurement/purchase-orders`, `PATCH /procurement/purchase-orders/:id/status` |
| BOM | `GET/POST /boms`, `POST /boms/:id/activate` |
| Inventory | `GET /inventory/balances`, `GET /inventory/finished-goods`, `GET /inventory/movements`, `POST /inventory/receipts`, `POST /inventory/issues` |
| Production | `GET/POST /production/orders`, `PATCH /production/orders/:id/status` |
| QC | `GET/POST /qc/inspections` |
| Packing | `GET /packing/batches`, `POST /packing/batches`, `GET/POST /packing/batches/:id/cartons`, `PATCH /packing/batches/:id/status` |
| Shipment | `GET/POST /shipments`, `PATCH /shipments/:id/status` |

Writes create audit records. Tenant scope is taken from the authenticated token and applied to data queries and writes. Inventory movements use unique organization-scoped idempotency keys.

## Current validation and limitations

- API/auth tests run with a mocked D1 interface; they are not a live Cloudflare D1 integration test.
- Schema smoke tests execute all seven migrations and a full supplier-receipt → BOM → production → QC → packing → shipment relational path against ephemeral SQLite, including foreign-key checks.
- CI runs JavaScript syntax validation and frontend structure/API-wiring checks.
- The frontend supports the major modules, but some entry forms currently create one PO/BOM line at a time and carton entry is a simple prompt-based interaction.
- Browser E2E, multi-line form UX, independent security/accessibility review, fresh-install test, and backup/restore drill are still required. The local runtime's built-in Node SQLite API currently emits an experimental warning and requires technical review before production use.
- No production deployment or real business data should be used until those gates pass and deployment is explicitly authorized.

from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = [
    ROOT / "apps/garment-management/migrations/0001_initial.sql",
    ROOT / "apps/garment-management/migrations/0002_auth_sessions.sql",
    ROOT / "apps/garment-management/migrations/0003_style_archive.sql",
    ROOT / "apps/garment-management/migrations/0004_warehouse_lifecycle.sql",
    ROOT / "apps/garment-management/migrations/0005_production_qc_packing_shipment.sql",
    ROOT / "apps/garment-management/migrations/0006_procurement_bom.sql",
    ROOT / "apps/garment-management/migrations/0007_finished_goods_inventory.sql",
]
SEEDER = ROOT / "apps/garment-management/seeders/0001_permissions.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for migration in MIGRATIONS:
    db.executescript(migration.read_text(encoding="utf-8"))
db.executescript(SEEDER.read_text(encoding="utf-8"))

tables = {
    row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    )
}
required = {
    "organizations", "branches", "users", "roles", "permissions",
    "role_permissions", "user_roles", "buyers", "suppliers", "styles",
    "customer_orders", "customer_order_lines", "order_size_quantities",
    "materials", "warehouses", "inventory_lots", "stock_movements", "audit_logs",
    "auth_sessions", "auth_login_attempts", "production_orders", "qc_inspections", "packing_batches", "packing_cartons", "packing_carton_items", "shipments", "supplier_purchase_orders", "supplier_purchase_order_lines", "style_boms", "style_bom_materials", "finished_goods_lots", "finished_goods_movements",
}
missing = required - tables
assert not missing, f"Missing tables: {sorted(missing)}"

db.execute("INSERT INTO organizations(id,name,code) VALUES ('org-a','Org A','A')")
db.execute("INSERT INTO organizations(id,name,code) VALUES ('org-b','Org B','B')")
db.execute("INSERT INTO branches(id,organization_id,code,name) VALUES ('branch-a','org-a','HQ','Head Office')")
db.execute(
    "INSERT INTO users(id,organization_id,branch_id,email,full_name,password_hash) "
    "VALUES ('user-a','org-a','branch-a','admin@example.test','Admin','test-hash')"
)
db.execute("INSERT INTO buyers(id,organization_id,code,name) VALUES ('buyer-a','org-a','BUY-1','Buyer A')")
assert db.execute("SELECT COUNT(*) FROM permissions").fetchone()[0] == 29, "Permission seeder did not insert all permissions"
assert "is_active" in {row[1] for row in db.execute("PRAGMA table_info(styles)")}, "Style archive column missing"
db.execute("INSERT INTO styles(id,organization_id,style_code,name) VALUES ('style-a','org-a','ST-1','Style A')")
assert db.execute("SELECT is_active FROM styles WHERE id='style-a'").fetchone()[0] == 1
db.execute(
    "INSERT INTO customer_orders(id,organization_id,branch_id,buyer_id,po_number,order_date,created_by) "
    "VALUES ('order-a','org-a','branch-a','buyer-a','PO-1','2026-11-29','user-a')"
)
db.execute(
    "INSERT INTO customer_order_lines(id,organization_id,order_id,style_id,line_number,color_code,color_name,quantity) "
    "VALUES ('line-a','org-a','order-a','style-a',1,'BLK','Black',100)"
)
db.execute(
    "INSERT INTO order_size_quantities(id,organization_id,order_line_id,size_code,quantity) "
    "VALUES ('size-a','org-a','line-a','M',40)"
)

try:
    db.execute(
        "INSERT INTO customer_orders(id,organization_id,branch_id,buyer_id,po_number,order_date,created_by) "
        "VALUES ('cross-tenant','org-b','branch-a','buyer-a','PO-X','2026-11-29','user-a')"
    )
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("Cross-tenant references were unexpectedly accepted")

db.execute(
    "UPDATE customer_orders SET status='SUBMITTED' WHERE organization_id='org-a' AND id='order-a' AND status='DRAFT'"
)
db.execute(
    "INSERT INTO audit_logs (id, organization_id, branch_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, request_id) "
    "SELECT 'audit-status-1', 'org-a', 'branch-a', 'user-a', 'STATUS_CHANGE', 'customer_order', 'order-a', "
    "'DRAFT', 'SUBMITTED', 'req-1' WHERE changes() = 1"
)
assert db.execute("SELECT status FROM customer_orders WHERE id='order-a'").fetchone()[0] == "SUBMITTED"
assert db.execute("SELECT COUNT(*) FROM audit_logs WHERE id='audit-status-1'").fetchone()[0] == 1


# Exercise a complete supplier-to-shipment relational path against real SQLite.
db.execute("INSERT INTO suppliers(id,organization_id,code,name) VALUES ('sup-a','org-a','SUP-1','Fabric Supplier')")
db.execute("INSERT INTO warehouses(id,organization_id,branch_id,code,name) VALUES ('wh-a','org-a','branch-a','WH-1','Main Warehouse')")
db.execute("INSERT INTO materials(id,organization_id,code,name,category,unit_code) VALUES ('mat-a','org-a','FAB-1','Cotton Fabric','FABRIC','MTR')")
db.execute(
    "INSERT INTO supplier_purchase_orders(id,organization_id,supplier_id,warehouse_id,po_number,order_date,status,created_by) "
    "VALUES ('spo-a','org-a','sup-a','wh-a','SUP-PO-1','2026-11-29','APPROVED','user-a')"
)
db.execute(
    "INSERT INTO supplier_purchase_order_lines(id,organization_id,purchase_order_id,material_id,line_number,ordered_quantity,received_quantity,unit_cost_minor) "
    "VALUES ('spol-a','org-a','spo-a','mat-a',1,100,100,1200)"
)
db.execute(
    "INSERT INTO inventory_lots(id,organization_id,warehouse_id,material_id,lot_number,received_at,supplier_id) "
    "VALUES ('lot-a','org-a','wh-a','mat-a','LOT-001','2026-11-29','sup-a')"
)
db.execute(
    "INSERT INTO stock_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) "
    "VALUES ('move-a','org-a','lot-a','RECEIPT',100,'RECEIPT','spol-a','receipt-key-a','user-a')"
)
db.execute(
    "INSERT INTO style_boms(id,organization_id,style_id,version,status,created_by) "
    "VALUES ('bom-a','org-a','style-a','V1','ACTIVE','user-a')"
)
db.execute(
    "INSERT INTO style_bom_materials(id,organization_id,bom_id,material_id,quantity_per_unit,wastage_percent) "
    "VALUES ('bommat-a','org-a','bom-a','mat-a',0.8,5)"
)
db.execute("UPDATE customer_orders SET status='APPROVED' WHERE id='order-a'")
db.execute(
    "INSERT INTO production_orders(id,organization_id,branch_id,customer_order_id,order_line_id,job_number,planned_quantity,produced_quantity,status,created_by,bom_id) "
    "VALUES ('prod-a','org-a','branch-a','order-a','line-a','JOB-001',100,100,'COMPLETED','user-a','bom-a')"
)
db.execute(
    "INSERT INTO finished_goods_lots(id,organization_id,warehouse_id,style_id,order_line_id,production_order_id,lot_number,received_at,created_by) "
    "VALUES ('fg-lot-a','org-a','wh-a','style-a','line-a','prod-a','FG-JOB-001','2026-11-30','user-a')"
)
db.execute(
    "INSERT INTO finished_goods_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) "
    "VALUES ('fg-move-in-a','org-a','fg-lot-a','PRODUCTION_RECEIPT',100,'PRODUCTION','prod-a','fg-receipt-a','user-a')"
)
db.execute(
    "INSERT INTO qc_inspections(id,organization_id,production_order_id,inspection_number,inspected_quantity,accepted_quantity,rejected_quantity,result,inspected_by) "
    "VALUES ('qc-a','org-a','prod-a','QC-001',100,100,0,'PASS','user-a')"
)
db.execute("UPDATE customer_orders SET status='PACKING' WHERE id='order-a'")
db.execute(
    "INSERT INTO packing_batches(id,organization_id,customer_order_id,batch_number,status,carton_count,packed_quantity,created_by) "
    "VALUES ('pack-a','org-a','order-a','PACK-001','PACKED',1,100,'user-a')"
)
db.execute(
    "INSERT INTO packing_cartons(id,organization_id,packing_batch_id,carton_number,gross_weight_grams,net_weight_grams) "
    "VALUES ('carton-a','org-a','pack-a','CTN-001',12000,11000)"
)
db.execute(
    "INSERT INTO finished_goods_movements(id,organization_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,idempotency_key,posted_by) "
    "VALUES ('fg-move-out-a','org-a','fg-lot-a','PACKING_ISSUE',-100,'PACKING','pack-a:carton-a','fg-pack-a','user-a')"
)
db.execute(
    "INSERT INTO packing_carton_items(id,organization_id,carton_id,order_line_id,quantity) "
    "VALUES ('cartonitem-a','org-a','carton-a','line-a',100)"
)
db.execute(
    "INSERT INTO shipments(id,organization_id,customer_order_id,packing_batch_id,shipment_number,status,carrier,tracking_number,shipped_at,delivered_at,created_by) "
    "VALUES ('ship-a','org-a','order-a','pack-a','SHP-001','DELIVERED','Carrier','TRACK-001','2026-11-30T08:00:00Z','2026-11-30T12:00:00Z','user-a')"
)
db.execute("UPDATE customer_orders SET status='CLOSED' WHERE id='order-a'")
assert db.execute("SELECT SUM(quantity_delta) FROM stock_movements WHERE lot_id='lot-a'").fetchone()[0] == 100
assert db.execute("SELECT SUM(quantity_delta) FROM finished_goods_movements WHERE lot_id='fg-lot-a'").fetchone()[0] == 0
assert db.execute("SELECT status FROM supplier_purchase_orders WHERE id='spo-a'").fetchone()[0] == "APPROVED"
assert db.execute("SELECT status FROM customer_orders WHERE id='order-a'").fetchone()[0] == "CLOSED"
assert db.execute("SELECT COUNT(*) FROM packing_carton_items WHERE carton_id='carton-a'").fetchone()[0] == 1

violations = list(db.execute("PRAGMA foreign_key_check"))
assert not violations, f"Foreign key violations: {violations}"
print(f"PASS: {len(required)} required tables created; auth migration, permission catalog, supplier receipt, BOM, production, QC, packing, shipment, and tenant FK integration checks passed.")

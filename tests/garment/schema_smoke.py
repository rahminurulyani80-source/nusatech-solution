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
    "auth_sessions", "auth_login_attempts", "production_orders", "qc_inspections", "packing_batches", "packing_cartons", "packing_carton_items", "shipments", "supplier_purchase_orders", "supplier_purchase_order_lines", "style_boms", "style_bom_materials",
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

violations = list(db.execute("PRAGMA foreign_key_check"))
assert not violations, f"Foreign key violations: {violations}"
print(f"PASS: {len(required)} required tables created; auth migration, 9 permissions, core order flow and tenant FK isolation checks passed.")

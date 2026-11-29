-- Migration 0006: supplier procurement and style bill-of-materials.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS supplier_purchase_orders (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  po_number TEXT NOT NULL,
  order_date TEXT NOT NULL,
  expected_date TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED')),
  notes TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, po_number),
  FOREIGN KEY (organization_id, supplier_id) REFERENCES suppliers(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, warehouse_id) REFERENCES warehouses(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS supplier_purchase_order_lines (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  purchase_order_id TEXT NOT NULL,
  material_id TEXT NOT NULL,
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  ordered_quantity REAL NOT NULL CHECK (ordered_quantity > 0),
  received_quantity REAL NOT NULL DEFAULT 0 CHECK (received_quantity >= 0 AND received_quantity <= ordered_quantity),
  unit_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_minor >= 0),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, purchase_order_id, line_number),
  FOREIGN KEY (organization_id, purchase_order_id) REFERENCES supplier_purchase_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, material_id) REFERENCES materials(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS style_boms (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  style_id TEXT NOT NULL,
  version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','ACTIVE','OBSOLETE')),
  effective_from TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, style_id, version),
  FOREIGN KEY (organization_id, style_id) REFERENCES styles(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS style_bom_materials (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  bom_id TEXT NOT NULL,
  material_id TEXT NOT NULL,
  quantity_per_unit REAL NOT NULL CHECK (quantity_per_unit > 0),
  wastage_percent REAL NOT NULL DEFAULT 0 CHECK (wastage_percent >= 0 AND wastage_percent <= 100),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, bom_id, material_id),
  FOREIGN KEY (organization_id, bom_id) REFERENCES style_boms(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, material_id) REFERENCES materials(organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE production_orders ADD COLUMN bom_id TEXT;
CREATE INDEX IF NOT EXISTS idx_supplier_po_org_status ON supplier_purchase_orders(organization_id, status, order_date);
CREATE INDEX IF NOT EXISTS idx_supplier_po_lines_order ON supplier_purchase_order_lines(organization_id, purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_style_bom_active ON style_boms(organization_id, style_id, status);

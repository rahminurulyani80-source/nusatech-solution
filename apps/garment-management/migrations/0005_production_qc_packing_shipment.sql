-- Migration 0005: production, quality, packing, and outbound shipment foundation.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS production_orders (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  branch_id TEXT,
  customer_order_id TEXT NOT NULL,
  order_line_id TEXT NOT NULL,
  job_number TEXT NOT NULL,
  planned_quantity INTEGER NOT NULL CHECK (planned_quantity > 0),
  produced_quantity INTEGER NOT NULL DEFAULT 0 CHECK (produced_quantity >= 0 AND produced_quantity <= planned_quantity),
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','IN_PROGRESS','COMPLETED','CANCELLED')),
  planned_start_date TEXT,
  planned_end_date TEXT,
  started_at TEXT,
  completed_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, job_number),
  FOREIGN KEY (organization_id, customer_order_id) REFERENCES customer_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, order_line_id) REFERENCES customer_order_lines(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, branch_id) REFERENCES branches(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS qc_inspections (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  production_order_id TEXT NOT NULL,
  inspection_number TEXT NOT NULL,
  inspected_quantity INTEGER NOT NULL CHECK (inspected_quantity > 0),
  accepted_quantity INTEGER NOT NULL CHECK (accepted_quantity >= 0),
  rejected_quantity INTEGER NOT NULL CHECK (rejected_quantity >= 0),
  result TEXT NOT NULL CHECK (result IN ('PASS','FAIL','HOLD')),
  notes TEXT,
  inspected_by TEXT NOT NULL,
  inspected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, inspection_number),
  CHECK (accepted_quantity + rejected_quantity = inspected_quantity),
  FOREIGN KEY (organization_id, production_order_id) REFERENCES production_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, inspected_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS packing_batches (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  customer_order_id TEXT NOT NULL,
  batch_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','PACKED','SHIPPED')),
  carton_count INTEGER NOT NULL DEFAULT 0 CHECK (carton_count >= 0),
  packed_quantity INTEGER NOT NULL DEFAULT 0 CHECK (packed_quantity >= 0),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, batch_number),
  FOREIGN KEY (organization_id, customer_order_id) REFERENCES customer_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS packing_cartons (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  packing_batch_id TEXT NOT NULL,
  carton_number TEXT NOT NULL,
  gross_weight_grams INTEGER CHECK (gross_weight_grams IS NULL OR gross_weight_grams > 0),
  net_weight_grams INTEGER CHECK (net_weight_grams IS NULL OR net_weight_grams > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, packing_batch_id, carton_number),
  FOREIGN KEY (organization_id, packing_batch_id) REFERENCES packing_batches(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS packing_carton_items (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  carton_id TEXT NOT NULL,
  order_line_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, carton_id) REFERENCES packing_cartons(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, order_line_id) REFERENCES customer_order_lines(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS shipments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  customer_order_id TEXT NOT NULL,
  packing_batch_id TEXT NOT NULL,
  shipment_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'READY' CHECK (status IN ('READY','SHIPPED','DELIVERED','CANCELLED')),
  carrier TEXT,
  tracking_number TEXT,
  shipped_at TEXT,
  delivered_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, shipment_number),
  FOREIGN KEY (organization_id, customer_order_id) REFERENCES customer_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, packing_batch_id) REFERENCES packing_batches(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_production_org_status ON production_orders(organization_id, status, planned_start_date);
CREATE INDEX IF NOT EXISTS idx_qc_production_time ON qc_inspections(organization_id, production_order_id, inspected_at);
CREATE INDEX IF NOT EXISTS idx_packing_order_status ON packing_batches(organization_id, customer_order_id, status);
CREATE INDEX IF NOT EXISTS idx_shipments_order_status ON shipments(organization_id, customer_order_id, status);

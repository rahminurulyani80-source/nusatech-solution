-- Migration 0007: finished-goods lots and stock ledger.
PRAGMA foreign_keys = ON;

ALTER TABLE production_orders ADD COLUMN output_warehouse_id TEXT;

CREATE TABLE IF NOT EXISTS finished_goods_lots (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  style_id TEXT NOT NULL,
  order_line_id TEXT NOT NULL,
  production_order_id TEXT NOT NULL,
  lot_number TEXT NOT NULL,
  received_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, production_order_id),
  UNIQUE (organization_id, warehouse_id, style_id, lot_number),
  FOREIGN KEY (organization_id, warehouse_id) REFERENCES warehouses(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, style_id) REFERENCES styles(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, order_line_id) REFERENCES customer_order_lines(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, production_order_id) REFERENCES production_orders(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, created_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS finished_goods_movements (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  lot_id TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('PRODUCTION_RECEIPT','PACKING_ISSUE','RETURN','ADJUSTMENT','REVERSAL')),
  quantity_delta REAL NOT NULL CHECK (quantity_delta <> 0),
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  posted_by TEXT NOT NULL,
  posted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (organization_id, lot_id) REFERENCES finished_goods_lots(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, posted_by) REFERENCES users(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_fg_lots_org_line ON finished_goods_lots(organization_id, order_line_id, received_at);
CREATE INDEX IF NOT EXISTS idx_fg_movements_lot_posted ON finished_goods_movements(organization_id, lot_id, posted_at);

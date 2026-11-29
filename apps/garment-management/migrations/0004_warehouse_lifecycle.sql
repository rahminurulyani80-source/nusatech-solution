-- Migration 0004: warehouse master lifecycle support.
ALTER TABLE warehouses ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1));
CREATE INDEX IF NOT EXISTS idx_materials_org_active_code ON materials(organization_id, is_active, code);
CREATE INDEX IF NOT EXISTS idx_warehouses_org_active_code ON warehouses(organization_id, is_active, code);

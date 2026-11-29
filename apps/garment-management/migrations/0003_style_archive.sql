-- Migration 0003: enable non-destructive style archiving.
-- Existing styles remain active; no historical rows are deleted.
ALTER TABLE styles ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1));
CREATE INDEX IF NOT EXISTS idx_styles_org_active_code ON styles(organization_id, is_active, style_code);
CREATE INDEX IF NOT EXISTS idx_suppliers_org_active_name ON suppliers(organization_id, is_active, name);

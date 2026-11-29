-- Permission catalog for Garment Management.
INSERT OR IGNORE INTO permissions (code, description) VALUES
('garment:buyers:read', 'View buyers'),
('garment:buyers:write', 'Create and update buyers'),
('garment:suppliers:read', 'View suppliers'),
('garment:suppliers:write', 'Create, update and archive suppliers'),
('garment:materials:read', 'View materials'),
('garment:materials:write', 'Create, update and archive materials'),
('garment:warehouses:read', 'View warehouses'),
('garment:warehouses:write', 'Create, update and archive warehouses'),
('garment:inventory:read', 'View inventory balances and movements'),
('garment:inventory:write', 'Receive and issue inventory'),
('garment:production:read', 'View production jobs'),
('garment:production:write', 'Create and update production jobs'),
('garment:qc:read', 'View quality inspections'),
('garment:qc:write', 'Record quality inspections'),
('garment:packing:read', 'View packing batches and cartons'),
('garment:packing:write', 'Create and update packing batches and cartons'),
('garment:shipments:read', 'View shipments'),
('garment:shipments:write', 'Create and update outbound shipments'),
('garment:procurement:read', 'View supplier purchase orders'),
('garment:procurement:write', 'Create and approve supplier purchase orders'),
('garment:bom:read', 'View style bills of materials'),
('garment:bom:write', 'Create and activate style bills of materials'),
('garment:styles:read', 'View styles'),
('garment:styles:write', 'Create and update styles'),
('garment:orders:read', 'View customer orders'),
('garment:orders:write', 'Create and update customer orders'),
('garment:orders:status', 'Change customer order status through approved workflow'),
('garment:users:manage', 'Manage organization users and roles'),
('garment:reports:read', 'View operational reports');

-- No default user or password is created. Provision the first administrator
-- through the documented one-time secure bootstrap process.

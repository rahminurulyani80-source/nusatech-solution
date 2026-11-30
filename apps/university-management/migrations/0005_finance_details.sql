PRAGMA foreign_keys = ON;

CREATE TABLE fee_structures (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  program_id TEXT,
  semester_id TEXT,
  amount INTEGER NOT NULL CHECK(amount > 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  UNIQUE(institution_id,code),
  FOREIGN KEY(institution_id) REFERENCES institutions(id),
  FOREIGN KEY(institution_id,program_id) REFERENCES programs(institution_id,id),
  FOREIGN KEY(institution_id,semester_id) REFERENCES semesters(institution_id,id)
);

CREATE TABLE invoice_lines (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  invoice_id TEXT NOT NULL,
  fee_structure_id TEXT,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_amount INTEGER NOT NULL CHECK(unit_amount >= 0),
  line_total INTEGER NOT NULL CHECK(line_total = quantity * unit_amount),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  FOREIGN KEY(institution_id,invoice_id) REFERENCES invoices(institution_id,id),
  FOREIGN KEY(institution_id,fee_structure_id) REFERENCES fee_structures(institution_id,id)
);

CREATE INDEX idx_fee_structures_program_semester ON fee_structures(institution_id,program_id,semester_id,is_active);
CREATE INDEX idx_invoice_lines_invoice ON invoice_lines(institution_id,invoice_id);

PRAGMA foreign_keys = ON;

CREATE TABLE graduation_clearances (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  clearance_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','CLEARED','WAIVED')),
  note TEXT,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  UNIQUE(institution_id,student_id,clearance_type),
  FOREIGN KEY(institution_id,student_id) REFERENCES students(institution_id,id),
  FOREIGN KEY(institution_id,updated_by) REFERENCES users(institution_id,id)
);

CREATE INDEX idx_graduation_clearances_student ON graduation_clearances(institution_id,student_id,status);

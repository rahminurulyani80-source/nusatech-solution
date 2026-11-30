PRAGMA foreign_keys = ON;

CREATE TABLE student_profiles (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  preferred_name TEXT,
  birth_date TEXT,
  phone TEXT,
  personal_email TEXT,
  address TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  UNIQUE(institution_id,student_id),
  FOREIGN KEY(institution_id,student_id) REFERENCES students(institution_id,id),
  FOREIGN KEY(institution_id,updated_by) REFERENCES users(institution_id,id)
);

CREATE TABLE student_guardians (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  FOREIGN KEY(institution_id,student_id) REFERENCES students(institution_id,id),
  FOREIGN KEY(institution_id,created_by) REFERENCES users(institution_id,id),
  FOREIGN KEY(institution_id,updated_by) REFERENCES users(institution_id,id)
);

CREATE INDEX idx_student_guardians_student ON student_guardians(institution_id,student_id,is_active);

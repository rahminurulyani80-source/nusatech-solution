PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS applicant_documents (
  id TEXT PRIMARY KEY,
  applicant_id TEXT NOT NULL REFERENCES applicants(id),
  document_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','accepted','rejected')),
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  UNIQUE(applicant_id, document_type)
);
CREATE TABLE IF NOT EXISTS admission_decisions (
  id TEXT PRIMARY KEY,
  applicant_id TEXT NOT NULL REFERENCES applicants(id),
  decision TEXT NOT NULL CHECK(decision IN ('accepted','rejected','waitlisted')),
  decided_by TEXT NOT NULL REFERENCES users(id),
  reason TEXT,
  decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS course_prerequisites (
  course_id TEXT NOT NULL REFERENCES courses(id),
  prerequisite_course_id TEXT NOT NULL REFERENCES courses(id),
  PRIMARY KEY(course_id, prerequisite_course_id),
  CHECK(course_id <> prerequisite_course_id)
);
CREATE TABLE IF NOT EXISTS registration_windows (
  id TEXT PRIMARY KEY,
  semester_id TEXT NOT NULL REFERENCES semesters(id),
  opens_at TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','open','closed'))
);
CREATE TABLE IF NOT EXISTS class_sessions (
  id TEXT PRIMARY KEY,
  class_section_id TEXT NOT NULL REFERENCES class_sections(id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  room TEXT,
  CHECK(ends_at > starts_at)
);
CREATE TABLE IF NOT EXISTS grade_approvals (
  id TEXT PRIMARY KEY,
  class_section_id TEXT NOT NULL REFERENCES class_sections(id),
  approved_by TEXT NOT NULL REFERENCES users(id),
  approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL CHECK(status IN ('approved','locked','reopened'))
);
CREATE TABLE IF NOT EXISTS grade_history (
  id TEXT PRIMARY KEY,
  grade_id TEXT NOT NULL REFERENCES grades(id),
  changed_by TEXT NOT NULL REFERENCES users(id),
  old_score REAL,
  new_score REAL NOT NULL,
  reason TEXT NOT NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS fee_items (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'IDR',
  UNIQUE(institution_id, code)
);
CREATE TABLE IF NOT EXISTS invoice_lines (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  fee_item_id TEXT NOT NULL REFERENCES fee_items(id),
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0)
);
CREATE TABLE IF NOT EXISTS payment_allocations (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments(id),
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  UNIQUE(payment_id, invoice_id)
);
CREATE TABLE IF NOT EXISTS financial_reversals (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  reason TEXT NOT NULL,
  reversed_by TEXT NOT NULL REFERENCES users(id),
  reversed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS graduation_clearances (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  academic_approved INTEGER NOT NULL DEFAULT 0 CHECK(academic_approved IN (0,1)),
  finance_approved INTEGER NOT NULL DEFAULT 0 CHECK(finance_approved IN (0,1)),
  administration_approved INTEGER NOT NULL DEFAULT 0 CHECK(administration_approved IN (0,1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','eligible','rejected')),
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  UNIQUE(student_id)
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS revoked_sessions (
  session_id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revoked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_applicant_docs_applicant ON applicant_documents(applicant_id);
CREATE INDEX IF NOT EXISTS idx_admission_decisions_applicant ON admission_decisions(applicant_id, decided_at);
CREATE INDEX IF NOT EXISTS idx_sessions_section_time ON class_sessions(class_section_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_grade_history_grade_time ON grade_history(grade_id, changed_at);
CREATE INDEX IF NOT EXISTS idx_allocations_invoice ON payment_allocations(invoice_id);
CREATE INDEX IF NOT EXISTS idx_reset_tokens_user_expiry ON password_reset_tokens(user_id, expires_at);

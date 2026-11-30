PRAGMA foreign_keys = ON;

CREATE TABLE applicant_documents (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL,
  document_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 10485760),
  sha256 TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(review_status IN ('PENDING','ACCEPTED','REJECTED')),
  uploaded_by TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id,id),
  FOREIGN KEY(institution_id,applicant_id) REFERENCES applicants(institution_id,id),
  FOREIGN KEY(institution_id,uploaded_by) REFERENCES users(institution_id,id),
  FOREIGN KEY(institution_id,reviewed_by) REFERENCES users(institution_id,id)
);
CREATE INDEX idx_applicant_documents_status ON applicant_documents(institution_id,applicant_id,review_status);
CREATE INDEX idx_applicant_documents_type ON applicant_documents(institution_id,applicant_id,document_type);

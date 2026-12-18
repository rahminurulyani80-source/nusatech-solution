-- Additive, idempotent lineage for cloned exam revisions.
CREATE TABLE IF NOT EXISTS exam_revisions (
  id INTEGER PRIMARY KEY,
  source_exam_id INTEGER NOT NULL REFERENCES exams(id),
  revision_exam_id INTEGER NOT NULL UNIQUE REFERENCES exams(id),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (source_exam_id <> revision_exam_id)
);

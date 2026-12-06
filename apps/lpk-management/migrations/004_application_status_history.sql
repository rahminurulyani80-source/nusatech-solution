-- Immutable admission status history; safe for existing and fresh installations.
CREATE TABLE IF NOT EXISTS application_status_history (
  id INTEGER PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE RESTRICT,
  from_status TEXT NOT NULL DEFAULT '',
  to_status TEXT NOT NULL CHECK(to_status IN ('pending','under_review','accepted','rejected')),
  note TEXT NOT NULL DEFAULT '',
  actor_user_id INTEGER REFERENCES users(id),
  actor_type TEXT NOT NULL DEFAULT 'staff' CHECK(actor_type IN ('staff','applicant','system')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_application_status_history_app
  ON application_status_history(application_id, created_at, id);

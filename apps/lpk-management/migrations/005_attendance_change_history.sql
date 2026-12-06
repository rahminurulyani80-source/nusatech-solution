-- Immutable audit trail for attendance creation and corrections.
CREATE TABLE IF NOT EXISTS attendance_change_history (
  id INTEGER PRIMARY KEY,
  attendance_id INTEGER NOT NULL REFERENCES attendance(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK(change_type IN ('created','updated')),
  old_status TEXT CHECK(old_status IS NULL OR old_status IN ('present','late','sick','permission','absent')),
  new_status TEXT NOT NULL CHECK(new_status IN ('present','late','sick','permission','absent')),
  old_note TEXT,
  new_note TEXT NOT NULL DEFAULT '',
  changed_by INTEGER REFERENCES users(id),
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_attendance_history_record ON attendance_change_history(attendance_id,changed_at,id);
CREATE INDEX IF NOT EXISTS idx_attendance_history_actor ON attendance_change_history(changed_by,changed_at);

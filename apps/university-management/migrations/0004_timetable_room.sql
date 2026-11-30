ALTER TABLE class_sessions ADD COLUMN room TEXT;
CREATE INDEX idx_class_sessions_room_time ON class_sessions(institution_id,room,starts_at,ends_at);

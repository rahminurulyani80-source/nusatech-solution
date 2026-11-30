PRAGMA foreign_keys = ON;

CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(institution_id,user_id) REFERENCES users(institution_id,id) ON DELETE CASCADE
);
CREATE INDEX idx_auth_sessions_user ON auth_sessions(institution_id,user_id,expires_at);
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);

CREATE TABLE user_campus_scopes (
  institution_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  campus_id TEXT NOT NULL,
  PRIMARY KEY(institution_id,user_id,campus_id),
  FOREIGN KEY(institution_id,user_id) REFERENCES users(institution_id,id) ON DELETE CASCADE,
  FOREIGN KEY(institution_id,campus_id) REFERENCES campuses(institution_id,id) ON DELETE CASCADE
);

CREATE TABLE password_reset_requests (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(institution_id,user_id) REFERENCES users(institution_id,id) ON DELETE CASCADE
);
CREATE INDEX idx_password_reset_expiry ON password_reset_requests(expires_at);

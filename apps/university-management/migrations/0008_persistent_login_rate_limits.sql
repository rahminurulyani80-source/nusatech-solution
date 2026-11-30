PRAGMA foreign_keys = ON;

-- Persistent login throttling survives process restarts. The opaque key hash
-- includes client address, institution code and normalized email.
CREATE TABLE login_rate_limits (
  key_hash TEXT PRIMARY KEY,
  failure_count INTEGER NOT NULL DEFAULT 0 CHECK (failure_count >= 0 AND failure_count < 5),
  locked_until TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_login_rate_limits_updated ON login_rate_limits(updated_at);

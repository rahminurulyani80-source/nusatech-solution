-- Additive finance refund ledger. Safe for existing installations; the server applies this migration at startup.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS payment_refunds (
 id INTEGER PRIMARY KEY,
 payment_id INTEGER NOT NULL REFERENCES payments(id),
 amount INTEGER NOT NULL CHECK(amount>0),
 refund_date TEXT NOT NULL,
 reason TEXT NOT NULL,
 reference TEXT NOT NULL DEFAULT '',
 refunded_by INTEGER REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_payment ON payment_refunds(payment_id);

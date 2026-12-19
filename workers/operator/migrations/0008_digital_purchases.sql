-- Additive. The old proposal ledger and its receipt outbox remain intact.
CREATE TABLE IF NOT EXISTS digital_purchases (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  product TEXT NOT NULL,
  configuration TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 50),
  tax INTEGER NOT NULL CHECK (tax >= 0),
  calculation TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL CHECK (provider IN ('stripe','paypal')),
  state TEXT NOT NULL CHECK (state IN ('prepared','reserved','checkout_pending','paid','refunded','disputed','cancelled')),
  checkout_ref TEXT UNIQUE,
  payment_ref TEXT UNIQUE,
  checkout_url TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT
);
CREATE INDEX IF NOT EXISTS digital_owner_history ON digital_purchases(owner_hash, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS digital_one_open_purchase ON digital_purchases(owner_hash,product)
  WHERE state IN ('reserved','checkout_pending','paid','disputed');
CREATE TABLE IF NOT EXISTS digital_receipts (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  purchase_id TEXT NOT NULL REFERENCES digital_purchases(id),
  state TEXT NOT NULL,
  received_at TEXT NOT NULL,
  PRIMARY KEY(provider,event_id)
);

ALTER TABLE commerce_checkout_releases ADD COLUMN installment TEXT NOT NULL DEFAULT 'full' CHECK (installment IN ('full','deposit','balance'));
ALTER TABLE commerce_checkout_releases ADD COLUMN total_minor INTEGER;
UPDATE commerce_checkout_releases SET total_minor=amount_minor WHERE total_minor IS NULL;

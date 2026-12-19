-- BITRACK: skema database D1
CREATE TABLE IF NOT EXISTS wallets (
  chain       TEXT NOT NULL,
  address     TEXT NOT NULL,
  label       TEXT,
  source      TEXT NOT NULL DEFAULT 'auto',   -- auto | holder | trader | manual
  watch       INTEGER NOT NULL DEFAULT 0,      -- 1 = dipantau khusus (alert lebih sensitif)
  first_seen  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  max_usd     REAL NOT NULL DEFAULT 0,
  total_usd   REAL NOT NULL DEFAULT 0,
  tx_count    INTEGER NOT NULL DEFAULT 0,
  cursor      TEXT,                            -- posisi terakhir yang sudah dicek (Solana / HyperCore)
  checked_at  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (chain, address)
);
CREATE INDEX IF NOT EXISTS idx_wallets_max ON wallets (max_usd DESC);
CREATE INDEX IF NOT EXISTS idx_wallets_checked ON wallets (chain, checked_at);

CREATE TABLE IF NOT EXISTS transfers (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  chain     TEXT NOT NULL,
  tx_hash   TEXT NOT NULL,
  block     INTEGER,
  ts        INTEGER NOT NULL,
  kind      TEXT NOT NULL DEFAULT 'transfer',  -- transfer | trade | deposit | withdraw
  from_addr TEXT,
  to_addr   TEXT,
  asset     TEXT NOT NULL,
  amount    REAL NOT NULL,
  usd       REAL NOT NULL,
  alerted   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (chain, tx_hash, from_addr, to_addr, asset)
);
CREATE INDEX IF NOT EXISTS idx_transfers_ts ON transfers (ts DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_from ON transfers (chain, from_addr);
CREATE INDEX IF NOT EXISTS idx_transfers_to ON transfers (chain, to_addr);

CREATE TABLE IF NOT EXISTS state (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS chats (
  chat_id  TEXT PRIMARY KEY,
  name     TEXT,
  created  INTEGER NOT NULL
);

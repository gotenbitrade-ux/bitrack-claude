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

-- Pelacak trader perp Hyperliquid
CREATE TABLE IF NOT EXISTS perp_traders (
  user          TEXT PRIMARY KEY,
  first_seen    INTEGER NOT NULL,
  checked_at    INTEGER NOT NULL DEFAULT 0,
  priority      INTEGER NOT NULL DEFAULT 0,
  has_open      INTEGER NOT NULL DEFAULT 0,
  account_value REAL
);
CREATE INDEX IF NOT EXISTS idx_perp_traders_pick ON perp_traders (priority DESC, has_open DESC, checked_at);

CREATE TABLE IF NOT EXISTS perp_positions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user         TEXT NOT NULL,
  coin         TEXT NOT NULL,
  side         TEXT NOT NULL,
  size         REAL NOT NULL,
  entry_px     REAL NOT NULL,
  notional     REAL NOT NULL,
  mark_px      REAL,
  leverage     REAL,
  liq_px       REAL,
  margin       REAL,
  upnl         REAL NOT NULL DEFAULT 0,
  max_notional REAL NOT NULL DEFAULT 0,
  opened_at    INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  closed_at    INTEGER,
  status       TEXT NOT NULL DEFAULT 'open'
);
CREATE INDEX IF NOT EXISTS idx_perp_pos_status ON perp_positions (status, notional DESC);
CREATE INDEX IF NOT EXISTS idx_perp_pos_user ON perp_positions (user, status);

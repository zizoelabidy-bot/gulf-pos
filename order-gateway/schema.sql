CREATE TABLE IF NOT EXISTS stores (
  store_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id TEXT NOT NULL,
  source TEXT NOT NULL,
  headers TEXT,
  body TEXT NOT NULL,
  received_at TEXT NOT NULL,
  acked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS inbox_pending ON inbox (store_id, acked, id);
CREATE TABLE IF NOT EXISTS menus (
  store_id TEXT PRIMARY KEY,
  menu TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_status (
  store_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (store_id, ref)
);

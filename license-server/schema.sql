CREATE TABLE IF NOT EXISTS devices (
  lic_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  app_version TEXT,
  PRIMARY KEY (lic_id, fingerprint)
);
CREATE TABLE IF NOT EXISTS license_overrides (
  lic_id TEXT PRIMARY KEY,
  max_devices INTEGER,
  revoked INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

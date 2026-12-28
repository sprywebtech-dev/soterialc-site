-- site_state: one JSON value per key.
--   feeds    the current videos, written by the scheduled job (worker/videos.js)
--   manual   the Live page link saved on /admin/ (absent = automatic)
--   refresh  when the last YouTube check ran and whether it worked
CREATE TABLE IF NOT EXISTS site_state (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL               -- Unix timestamp (seconds)
);
-- Wrong passwords on /admin/, for the per-IP limit.
CREATE TABLE IF NOT EXISTS admin_failures (
  ip         TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_failures ON admin_failures (ip, created_at);

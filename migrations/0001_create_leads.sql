-- Every form submission is saved here (D1 database "soterialc-leads").
-- Apply with: npm run db:migrate   (never paste into the dashboard console: that leaves the migration unrecorded)
CREATE TABLE IF NOT EXISTS leads (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at     INTEGER NOT NULL,          -- Unix timestamp (seconds)
  form_name      TEXT,
  name           TEXT,
  email          TEXT NOT NULL,
  address        TEXT,                      -- Salvation Form
  city_state_zip TEXT,                      -- Salvation Form
  message        TEXT,
  page_url       TEXT,
  ip             TEXT,
  email_sent     INTEGER NOT NULL DEFAULT 0 -- 1 = Brevo accepted the email
);
CREATE INDEX IF NOT EXISTS idx_leads_ip_created ON leads (ip, created_at);

-- Private feedback submitter contact details & signed-in account attribution for /admin console.
-- Public GitHub feedback issues NEVER include personal details; those stay strictly in D1 behind admin auth.

CREATE TABLE IF NOT EXISTS feedback_contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  account_email TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  public_issue_number INTEGER,
  public_issue_url TEXT NOT NULL DEFAULT '',
  source_id TEXT NOT NULL DEFAULT '',
  era TEXT NOT NULL DEFAULT '',
  page_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_feedback_contacts_status_created
  ON feedback_contacts(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_contacts_email
  ON feedback_contacts(email);

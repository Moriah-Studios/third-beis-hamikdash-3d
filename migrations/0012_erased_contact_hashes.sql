-- SHA-256 of the email addresses of deleted accounts, so that "Sync GitHub" does not bring their contact details back.
-- all: the address was verified. account_only: it was not, so only reports that name it as their account are left out.
CREATE TABLE IF NOT EXISTS erased_contact_hashes (
  email_hash TEXT PRIMARY KEY,
  scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'account_only')),
  erased_at TEXT NOT NULL DEFAULT (datetime('now'))
);

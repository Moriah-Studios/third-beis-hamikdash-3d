-- SHA-256 of the email addresses of deleted accounts, so that "Sync GitHub" does not bring their contact details back.
CREATE TABLE IF NOT EXISTS erased_contact_hashes (
  email_hash TEXT PRIMARY KEY,
  erased_at TEXT NOT NULL DEFAULT (datetime('now'))
);

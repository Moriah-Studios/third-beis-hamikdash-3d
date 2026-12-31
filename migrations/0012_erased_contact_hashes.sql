-- Deleted accounts, so that "Sync GitHub" does not bring their contact details back: "uid:" and users.id for each account,
-- and SHA-256 of the email address if it was verified.
CREATE TABLE IF NOT EXISTS erased_contact_hashes (
  email_hash TEXT PRIMARY KEY,
  erased_at TEXT NOT NULL DEFAULT (datetime('now'))
);

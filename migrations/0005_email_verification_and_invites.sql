-- Migration 0005: Email verification flag on users and one-time reviewer invite tokens.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1));

-- Backfill already-verified Google accounts and trusted existing admins / admin-provisioned temp passwords.
UPDATE users
SET email_verified = 1
WHERE provider = 'google' OR role = 'admin' OR must_change_password = 1;

CREATE TABLE IF NOT EXISTS reviewer_invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE,
  token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL COLLATE NOCASE,
  expires_at TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_reviewer_invites_email ON reviewer_invites (email, created_at DESC);

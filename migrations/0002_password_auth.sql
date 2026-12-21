-- Migration 0002: Add email/password credentials and unique email index to users.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN password_updated_at TEXT NOT NULL DEFAULT '';

DROP INDEX IF EXISTS idx_users_email;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (email);

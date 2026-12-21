-- Migration 0003: Session revocation version and global D1 brute-force lockout tracking.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_attempt_at TEXT NOT NULL,
  locked_until TEXT NOT NULL DEFAULT ''
);

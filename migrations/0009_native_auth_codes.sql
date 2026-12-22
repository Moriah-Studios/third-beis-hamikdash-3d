-- Migration 0009: One-time sign-in codes and signed-out sessions of the Android, iOS and desktop apps.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote
-- Apply it before the Worker that needs it is deployed. Until then, app sign-in answers 503. The website is not affected.

-- After Google sign-in the browser hands the app a code that works once, for two minutes. Only its SHA-256 is stored.
-- Times are Unix seconds.
CREATE TABLE IF NOT EXISTS native_auth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

-- Sessions are signed tokens and are not stored. Signing out in the app must still end the token,
-- so its id is kept here until the token would have expired by itself.
CREATE TABLE IF NOT EXISTS native_revoked_sessions (
  session_id TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER NOT NULL
);

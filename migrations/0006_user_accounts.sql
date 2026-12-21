-- Migration 0006: Optional site user accounts, email consent, auth tokens, custom tours, bookmarks, Shittah presets, and synced state.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

ALTER TABLE users ADD COLUMN marketing_emails_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (marketing_emails_opt_in IN (0, 1));
ALTER TABLE users ADD COLUMN email_consent_at TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS auth_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose ON auth_tokens (user_id, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_email_purpose ON auth_tokens (email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS user_tours (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_he TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  description_he TEXT NOT NULL DEFAULT '',
  play_mode TEXT NOT NULL DEFAULT 'shiur' CHECK (play_mode IN ('shiur', 'guided')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'unlisted')),
  share_token TEXT UNIQUE,
  schema_version INTEGER NOT NULL DEFAULT 2,
  stop_count INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_tours_user_updated ON user_tours (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_tours_share_token ON user_tours (share_token) WHERE share_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_bookmarks (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('view', 'source')),
  title TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  era_id TEXT NOT NULL DEFAULT '',
  source_id TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_bookmarks_user_kind ON user_bookmarks (user_id, kind, updated_at DESC);

CREATE TABLE IF NOT EXISTS user_shittah_presets (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  options_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_shittah_presets_user ON user_shittah_presets (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS user_state (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  passport_json TEXT NOT NULL DEFAULT '{}',
  passport_updated_at TEXT NOT NULL DEFAULT '',
  prefs_json TEXT NOT NULL DEFAULT '{}',
  prefs_updated_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

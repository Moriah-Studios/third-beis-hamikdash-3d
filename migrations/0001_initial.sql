-- Initial Cloudflare D1 schema for site accounts and the /translate Language Review Workbench.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL DEFAULT 'google',
  provider_sub TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (provider, provider_sub)
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

CREATE TABLE IF NOT EXISTS reviewer_languages (
  email TEXT NOT NULL COLLATE NOCASE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'he', 'fr', 'ru', 'es')),
  assigned_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (email, lang)
);

CREATE INDEX IF NOT EXISTS idx_reviewer_languages_lang ON reviewer_languages (lang);

CREATE TABLE IF NOT EXISTS translation_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'he', 'fr', 'ru', 'es')),
  summary TEXT NOT NULL DEFAULT '',
  reviewer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewer_email TEXT NOT NULL COLLATE NOCASE,
  reviewer_name TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'partial', 'rejected')),
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'closed')),
  decided_by TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL DEFAULT '',
  decision_comment TEXT NOT NULL DEFAULT '',
  pr_dispatched INTEGER NOT NULL DEFAULT 0 CHECK (pr_dispatched IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_batches_lang_status_updated ON translation_batches (lang, approval_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_batches_updated ON translation_batches (updated_at DESC);

CREATE TABLE IF NOT EXISTS translation_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL REFERENCES translation_batches(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  section TEXT NOT NULL,
  item_key TEXT NOT NULL,
  current_text TEXT NOT NULL DEFAULT '',
  suggested_text TEXT NOT NULL,
  english_text TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  item_status TEXT NOT NULL DEFAULT 'pending' CHECK (item_status IN ('pending', 'approved', 'rejected')),
  UNIQUE (batch_id, section, item_key)
);

CREATE INDEX IF NOT EXISTS idx_items_batch_pos ON translation_items (batch_id, position ASC, id ASC);
CREATE INDEX IF NOT EXISTS idx_items_section_key ON translation_items (section, item_key);

CREATE TABLE IF NOT EXISTS review_audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email TEXT NOT NULL COLLATE NOCASE,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_target ON review_audit_log (target_type, target_id, created_at DESC);

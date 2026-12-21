-- Migration 0004: Add must_change_password flag on users and allow Yiddish ('yi') in lang CHECK constraints.
-- Apply locally:  npx wrangler d1 migrations apply mikdash-db --local
-- Apply remotely: npx wrangler d1 migrations apply mikdash-db --remote

ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1));

-- Rebuild reviewer_languages with 'yi' allowed.
CREATE TABLE reviewer_languages_new (
  email TEXT NOT NULL COLLATE NOCASE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'he', 'yi', 'fr', 'ru', 'es')),
  assigned_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (email, lang)
);

INSERT INTO reviewer_languages_new (email, lang, assigned_by, created_at)
SELECT email, lang, assigned_by, created_at FROM reviewer_languages;

DROP TABLE reviewer_languages;
ALTER TABLE reviewer_languages_new RENAME TO reviewer_languages;
CREATE INDEX IF NOT EXISTS idx_reviewer_languages_lang ON reviewer_languages (lang);

-- Foreign-key-safe rebuild of translation_batches (and dependent translation_items) with 'yi' allowed.
CREATE TABLE translation_items_backup (
  id INTEGER,
  batch_id INTEGER,
  position INTEGER,
  section TEXT,
  item_key TEXT,
  current_text TEXT,
  suggested_text TEXT,
  english_text TEXT,
  note TEXT,
  item_status TEXT
);

INSERT INTO translation_items_backup (id, batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status)
SELECT id, batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status FROM translation_items;

DROP TABLE translation_items;

CREATE TABLE translation_batches_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'he', 'yi', 'fr', 'ru', 'es')),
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

INSERT INTO translation_batches_new (
  id, lang, summary, reviewer_user_id, reviewer_email, reviewer_name,
  approval_status, state, decided_by, decided_at, decision_comment,
  pr_dispatched, created_at, updated_at
)
SELECT
  id, lang, summary, reviewer_user_id, reviewer_email, reviewer_name,
  approval_status, state, decided_by, decided_at, decision_comment,
  pr_dispatched, created_at, updated_at
FROM translation_batches;

DROP TABLE translation_batches;
ALTER TABLE translation_batches_new RENAME TO translation_batches;
CREATE INDEX IF NOT EXISTS idx_batches_lang_status_updated ON translation_batches (lang, approval_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_batches_updated ON translation_batches (updated_at DESC);

CREATE TABLE translation_items (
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

INSERT INTO translation_items (
  id, batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status
)
SELECT
  id, batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status
FROM translation_items_backup;

DROP TABLE translation_items_backup;
CREATE INDEX IF NOT EXISTS idx_items_batch_pos ON translation_items (batch_id, position ASC, id ASC);
CREATE INDEX IF NOT EXISTS idx_items_section_key ON translation_items (section, item_key);

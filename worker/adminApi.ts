import { analyticsReport, analyticsRows } from './visitorAnalytics';
import { matchesScreenshot, MAX_SCREENSHOT_BYTES } from '../src/engine/feedbackImage';
import type { EmailSendResult } from './emailService';
import {
  ERASED_CONTACTS_DDL,
  GitHubReadError,
  importStatements,
  readGitHubFeedback,
  type FeedbackGitHubConfig,
  type GitHubFeedback,
  urlStatement,
} from './feedbackGithub';
import type { D1Database, D1Result, ReviewerIdentity } from './index';

export const ADMIN_PATH = '/admin';
export const ADMIN_SLASH_PATH = '/admin/';
export const ADMIN_HTML_PATH = '/admin.html';
export const ADMIN_API_PREFIX = '/api/admin/';
export const ADMIN_USERS_PATH = '/api/admin/users';
export const ADMIN_USERS_CSV_PATH = '/api/admin/users/export.csv';
export const ADMIN_FEEDBACK_PATH = '/api/admin/feedback';
export const ADMIN_FEEDBACK_CSV_PATH = '/api/admin/feedback/export.csv';
export const ADMIN_FEEDBACK_SYNC_PATH = '/api/admin/feedback/sync-github';
/** Room for an 8,000-character reply in any language, plus the subject and JSON escapes. */
export const REPLY_MAX_BODY_BYTES = 32_768;

export function isAdminPagePath(pathname: string): boolean {
  return pathname === ADMIN_PATH || pathname === ADMIN_SLASH_PATH || pathname === ADMIN_HTML_PATH;
}

export function isAdminApiPath(pathname: string): boolean {
  return pathname === '/api/admin' || pathname.startsWith(ADMIN_API_PREFIX);
}

export interface AdminApiDeps {
  authenticateAdmin(request: Request, url: URL): Promise<ReviewerIdentity | null>;
  withinNamedRateLimit(
    scope: string,
    rawKey: string,
    limits: { max: number; maxDegraded: number; windowSeconds: number },
  ): Promise<boolean>;
  allowedOrigins: ReadonlySet<string>;
  readBody(request: Request, maxBytes?: number): Promise<string>;
  sendFeedbackReply(opts: {
    to: string;
    name: string;
    subject: string;
    replyText: string;
    originalTitle: string;
    publicIssueUrl?: string;
    replyTo?: string;
  }): Promise<EmailSendResult>;
  isEmailConfigured(): boolean;
  feedbackGitHub: FeedbackGitHubConfig;
  json(data: unknown, status?: number, extra?: Record<string, string>): Response;
}

export interface FeedbackContactInsert {
  userId?: number | null;
  name: string;
  email: string;
  accountEmail: string;
  /** Instead of `userId`, when the session cookie is genuine but D1 did not answer whether the session still counts. */
  unconfirmed?: { email: string; sessionVersion: number | null };
  category: string;
  title: string;
  excerpt: string;
  publicIssueNumber?: number | null;
  publicIssueUrl: string;
  sourceId: string;
  era: string;
  pageUrl: string;
  screenshotMime: string | null;
  screenshotData: Uint8Array<ArrayBuffer> | null;
  consoleLogs: string;
}

interface RawUserRow {
  id: number;
  email: string;
  display_name: string;
  provider: string;
  role: string;
  email_verified: number;
  marketing_emails_opt_in?: number;
  email_consent_at?: string;
  tour_count?: number;
  bookmark_count?: number;
  preset_count?: number;
  created_at: string;
  last_login_at: string;
}

interface RawFeedbackRow {
  id: number;
  user_id: number | null;
  name: string;
  email: string;
  account_email: string;
  category: string;
  title: string;
  excerpt: string;
  public_issue_number: number | null;
  public_issue_url: string;
  source_id: string;
  era: string;
  page_url: string;
  status: string;
  created_at: string;
  last_replied_at?: string;
  last_reply_subject?: string;
  last_reply_body?: string;
  replied_by?: string;
  screenshot_mime: string | null;
  has_screenshot: number;
  console_logs?: string;
  console_log_lines: number;
}

const VALID_FILTERS = new Set(['all', 'opted_in', 'verified', 'unverified', 'google', 'password', 'admins']);
const VALID_FEEDBACK_STATUSES = new Set(['open', 'replied', 'archived']);
const VALID_FEEDBACK_FILTERS = new Set(['all', 'open', 'replied', 'archived', 'with_email', 'signed_in']);
const FEEDBACK_ITEM_RE = /^\/api\/admin\/feedback\/(\d+)$/;
const FEEDBACK_REPLY_RE = /^\/api\/admin\/feedback\/(\d+)\/reply$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FEEDBACK_SCREENSHOTS_INDEX = `CREATE INDEX IF NOT EXISTS idx_feedback_screenshots ON feedback_contacts(created_at DESC, id DESC)
  WHERE screenshot_mime IS NOT NULL AND screenshot_mime <> ''`;

const FEEDBACK_CONTACTS_DDL = [
  `CREATE TABLE IF NOT EXISTS feedback_contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    account_email TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    public_issue_number INTEGER,
    public_issue_url TEXT NOT NULL DEFAULT '',
    source_id TEXT NOT NULL DEFAULT '',
    era TEXT NOT NULL DEFAULT '',
    page_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_replied_at TEXT NOT NULL DEFAULT '',
    last_reply_subject TEXT NOT NULL DEFAULT '',
    last_reply_body TEXT NOT NULL DEFAULT '',
    replied_by TEXT NOT NULL DEFAULT '',
    screenshot_mime TEXT,
    screenshot_size INTEGER,
    console_logs TEXT NOT NULL DEFAULT '',
    screenshot_data BLOB
  )`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_contacts_status_created ON feedback_contacts(status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_contacts_email ON feedback_contacts(email)`,
  FEEDBACK_SCREENSHOTS_INDEX,
] as const;

const FEEDBACK_REPLY_ALTER_DDL = [
  "ALTER TABLE feedback_contacts ADD COLUMN last_replied_at TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE feedback_contacts ADD COLUMN last_reply_subject TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE feedback_contacts ADD COLUMN last_reply_body TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE feedback_contacts ADD COLUMN replied_by TEXT NOT NULL DEFAULT ''",
] as const;

const FEEDBACK_ATTACHMENT_ALTER_DDL = [
  'ALTER TABLE feedback_contacts ADD COLUMN screenshot_mime TEXT',
  'ALTER TABLE feedback_contacts ADD COLUMN screenshot_size INTEGER',
  "ALTER TABLE feedback_contacts ADD COLUMN console_logs TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE feedback_contacts ADD COLUMN screenshot_data BLOB',
  FEEDBACK_SCREENSHOTS_INDEX,
] as const;

const FEEDBACK_ISSUE_ALTER_DDL = [
  'ALTER TABLE feedback_contacts ADD COLUMN public_issue_number INTEGER',
  "ALTER TABLE feedback_contacts ADD COLUMN public_issue_url TEXT NOT NULL DEFAULT ''",
] as const;

function isMissingAttachmentColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /screenshot_mime|screenshot_data|screenshot_size|console_logs/i.test(msg)
    && /no such column|has no column/i.test(msg);
}

function isMissingMigration0006Error(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /marketing_emails_opt_in|email_consent_at|user_tours|user_bookmarks|user_shittah_presets/i.test(msg)
    && /no such (?:column|table)|has no column/i.test(msg);
}

function isMissingFeedbackTableError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /feedback_contacts/i.test(msg) && /no such table/i.test(msg);
}

function isMissingReplyColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /last_replied_at|last_reply_subject|last_reply_body|replied_by/i.test(msg)
    && /no such column|has no column/i.test(msg);
}

/** Ensure `feedback_contacts` exists so feedback delivery works immediately even before migrations 0007/0008/0010 are applied manually. */
export async function ensureFeedbackContactsTable(db: D1Database): Promise<void> {
  for (const sql of FEEDBACK_CONTACTS_DDL) {
    await db.prepare(sql).run();
  }
}

async function ensureFeedbackColumns(db: D1Database, columns: readonly string[]): Promise<void> {
  for (const sql of columns) {
    try {
      await db.prepare(sql).run();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!/duplicate column/i.test(msg)) throw error;
    }
  }
}

/** Creates `erased_contact_hashes`, or adds the column that its first version did not have. */
export async function ensureErasedContacts(db: D1Database): Promise<void> {
  await db.prepare(ERASED_CONTACTS_DDL).run();
  const { results } = await db.prepare('PRAGMA table_info(erased_contact_hashes)').all<{ name: string }>();
  if (results.some(({ name }) => name === 'scope')) return;
  await ensureFeedbackColumns(db, ["ALTER TABLE erased_contact_hashes ADD COLUMN scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'account_only'))"]);
}

function isMissingIssueColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /public_issue_number|public_issue_url/i.test(msg) && /no such column|has no column/i.test(msg);
}

/** Runs one write. If the table or a later column does not exist yet, creates it and tries once more. */
async function withFeedbackSchema<T>(db: D1Database, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isMissingFeedbackTableError(error)) await ensureFeedbackContactsTable(db);
    else if (isMissingAttachmentColumnError(error)) await ensureFeedbackColumns(db, FEEDBACK_ATTACHMENT_ALTER_DDL);
    else if (isMissingIssueColumnError(error)) await ensureFeedbackColumns(db, FEEDBACK_ISSUE_ALTER_DDL);
    else throw error;
    return write();
  }
}

/**
 * Persist feedback submission (and optional personal info / signed-in account email) for the `/admin` console.
 * `id` is the new record, for `updateFeedbackPublicIssue`.
 */
export async function recordFeedbackContact(
  db: D1Database,
  entry: FeedbackContactInsert,
): Promise<{ saved: boolean; id: number | null }> {
  const idOf = (result: D1Result<{ id?: number }> | undefined): number | null => {
    const id = result?.results?.[0]?.id ?? result?.meta?.last_row_id;
    return typeof id === 'number' && id > 0 ? id : null;
  };
  const { unconfirmed } = entry;
  const insert = async (): Promise<number | null> => {
    // No user has the id 0, so D1 refuses the record of an account that is gone or of a session that ended.
    const user = unconfirmed ? 'COALESCE((SELECT id FROM users WHERE email = ? AND session_version = ?), 0)' : '?';
    const write = db.prepare(
      `INSERT INTO feedback_contacts (
         user_id, name, email, account_email, category, title, excerpt,
         public_issue_number, public_issue_url, source_id, era, page_url, status,
         screenshot_mime, screenshot_size, screenshot_data, console_logs
       ) VALUES (${user}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)
       RETURNING id`,
    ).bind(
      ...(unconfirmed ? [unconfirmed.email, unconfirmed.sessionVersion] : [entry.userId ?? null]),
      entry.name,
      entry.email,
      entry.accountEmail,
      entry.category,
      entry.title,
      entry.excerpt,
      entry.publicIssueNumber ?? null,
      entry.publicIssueUrl,
      entry.sourceId,
      entry.era,
      entry.pageUrl,
      entry.screenshotMime,
      entry.screenshotData?.byteLength ?? null,
      entry.screenshotData,
      entry.consoleLogs,
    );
    if (!entry.screenshotData) return idOf(await write.all<{ id?: number }>());
    // D1 batches are atomic. Store raw bytes (no base64 overhead) and keep only
    // the newest 100 screenshots within 30 days, preserving the reports and logs.
    const prune = db.prepare(`UPDATE feedback_contacts
      SET screenshot_data = NULL, screenshot_mime = NULL, screenshot_size = NULL
      WHERE screenshot_mime IS NOT NULL AND screenshot_mime <> ''
        AND (created_at < datetime('now', '-30 days') OR id IN (
          SELECT id FROM feedback_contacts
          WHERE screenshot_mime IS NOT NULL AND screenshot_mime <> ''
          ORDER BY created_at DESC, id DESC LIMIT -1 OFFSET 100
        ))`);
    const [written] = await db.batch<{ id?: number }>([write, prune]);
    return idOf(written);
  };

  try {
    return { saved: true, id: await withFeedbackSchema(db, insert) };
  } catch (error) {
    console.error('feedback: failed to store feedback record in D1', error);
    return { saved: false, id: null };
  }
}

/** Adds the public issue to a record that was saved before the issue existed. A failure is logged; "Sync GitHub" repairs it. */
export async function updateFeedbackPublicIssue(
  db: D1Database,
  id: number,
  publicIssueNumber: number,
  publicIssueUrl: string,
): Promise<boolean> {
  try {
    const result = await withFeedbackSchema(db, () => db.prepare(
      'UPDATE feedback_contacts SET public_issue_number = ?, public_issue_url = ? WHERE id = ?',
    ).bind(publicIssueNumber, publicIssueUrl, id).run());
    return Boolean(result.meta?.changes);
  } catch (error) {
    console.error('feedback: failed to link the public issue in D1', error);
    return false;
  }
}

/** Statements in one D1 batch. */
const SYNC_BATCH = 50;

/**
 * Adds the reports that `/admin` does not have, with the contact details from the private repository. A record that exists only gets
 * its issue number or address, never a name or an email address: those may have been erased when somebody deleted their account.
 * New records get no contact details of such a person either (`erased_contact_hashes`).
 */
async function storeGitHubFeedback(
  db: D1Database,
  { reports, contacts, warnings }: GitHubFeedback,
): Promise<{ imported: number; updated: number; skipped: number; total: number; privateMatched: number; warnings: string[] }> {
  await ensureErasedContacts(db);
  // Descending, so that the oldest record of a number wins, as in `urlStatement`.
  const linked = async (): Promise<Map<number | null, string>> => new Map((await withFeedbackSchema(db, () => db.prepare(
    `SELECT public_issue_number, public_issue_url FROM feedback_contacts
     WHERE public_issue_number IS NOT NULL ORDER BY id DESC`,
  ).all<Pick<RawFeedbackRow, 'public_issue_number' | 'public_issue_url'>>()))
    .results.map((row) => [row.public_issue_number, row.public_issue_url]));
  const known = await linked();

  // Only what may change something is sent, to keep the number of queries low.
  const writes = [
    ...importStatements(reports.filter(({ number }) => !known.has(number)), contacts),
    ...reports.filter(({ number }) => known.get(number) === '').map((report) => ({ ...urlStatement(report), counts: 'updated' as const })),
  ];
  const counts = { imported: 0, updated: 0 };
  for (let i = 0; i < writes.length; i += SYNC_BATCH) {
    const part = writes.slice(i, i + SYNC_BATCH);
    const results = await db.batch(part.map(({ sql, args }) => db.prepare(sql).bind(...args)));
    results.forEach((result, n) => { counts[part[n]!.counts] += result.results.length; });
  }
  const now = writes.length ? await linked() : known;
  const unclear = reports.filter(({ number }) => !now.has(number)).map(({ number }) => `#${number}`);
  return {
    ...counts,
    skipped: reports.length - counts.imported - counts.updated,
    total: reports.length,
    privateMatched: reports.filter(({ number }) => contacts.has(number)).length,
    warnings: unclear.length
      ? [...warnings, `Not linked: ${unclear.join(', ')}. A saved report from the same minutes looks like this, but it is not clear which report belongs to which issue. Nothing was changed for these. To import the issues instead, delete those saved reports, with their attachments, and sync again.`]
      : warnings,
  };
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const s = raw == null ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function adminNoStoreHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'no-store, private',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  };
}

function buildFilterClause(filter: string, q: string, has0006: boolean): { whereSql: string; bindings: unknown[] } {
  const conds: string[] = [];
  const bindings: unknown[] = [];

  if (filter === 'opted_in' && has0006) conds.push('u.marketing_emails_opt_in = 1');
  else if (filter === 'verified') conds.push('u.email_verified = 1');
  else if (filter === 'unverified') conds.push('u.email_verified = 0');
  else if (filter === 'google') conds.push("u.provider = 'google'");
  else if (filter === 'password') conds.push("u.provider = 'password'");
  else if (filter === 'admins') conds.push("u.role = 'admin'");

  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`).toLowerCase()}%`;
    conds.push("(LOWER(u.email) LIKE ? ESCAPE '\\' OR LOWER(u.display_name) LIKE ? ESCAPE '\\')");
    bindings.push(like, like);
  }

  return {
    whereSql: conds.length ? `WHERE ${conds.join(' AND ')}` : '',
    bindings,
  };
}

function buildFeedbackFilterClause(filter: string, q: string): { whereSql: string; bindings: unknown[] } {
  const conds: string[] = [];
  const bindings: unknown[] = [];

  if (VALID_FEEDBACK_STATUSES.has(filter)) {
    conds.push('f.status = ?');
    bindings.push(filter);
  } else if (filter === 'with_email') {
    conds.push("(f.email <> '' OR f.account_email <> '')");
  } else if (filter === 'signed_in') {
    conds.push("f.account_email <> ''");
  }

  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`).toLowerCase()}%`;
    const numMatch = /^#?(\d+)$/.exec(q.trim());
    if (numMatch) {
      conds.push(
        "(f.public_issue_number = ? OR LOWER(f.email) LIKE ? ESCAPE '\\' OR LOWER(f.account_email) LIKE ? ESCAPE '\\' OR LOWER(f.name) LIKE ? ESCAPE '\\' OR LOWER(f.title) LIKE ? ESCAPE '\\')",
      );
      bindings.push(Number(numMatch[1]), like, like, like, like);
    } else {
      conds.push(
        "(LOWER(f.email) LIKE ? ESCAPE '\\' OR LOWER(f.account_email) LIKE ? ESCAPE '\\' OR LOWER(f.name) LIKE ? ESCAPE '\\' OR LOWER(f.title) LIKE ? ESCAPE '\\' OR LOWER(f.excerpt) LIKE ? ESCAPE '\\')",
      );
      bindings.push(like, like, like, like, like);
    }
  }

  return {
    whereSql: conds.length ? `WHERE ${conds.join(' AND ')}` : '',
    bindings,
  };
}

async function queryUsersWithStats(
  db: D1Database,
  filter: string,
  q: string,
  limit: number,
  offset: number,
): Promise<{
  migration0006Applied: boolean;
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    optedInUsers: number;
    googleUsers: number;
    totalTours: number;
    totalBookmarks: number;
    totalPresets: number;
  };
  totalMatching: number;
  users: RawUserRow[];
}> {
  try {
    const { whereSql, bindings } = buildFilterClause(filter, q, true);
    const [statsRow, toursRow, bookmarksRow, presetsRow, countRow, listRes] = await Promise.all([
      db.prepare(
        `SELECT COUNT(*) AS total_users,
                SUM(CASE WHEN email_verified = 1 THEN 1 ELSE 0 END) AS verified_users,
                SUM(CASE WHEN marketing_emails_opt_in = 1 THEN 1 ELSE 0 END) AS opted_in_users,
                SUM(CASE WHEN provider = 'google' THEN 1 ELSE 0 END) AS google_users
         FROM users`,
      ).first<{ total_users: number; verified_users: number | null; opted_in_users: number | null; google_users: number | null }>(),
      db.prepare('SELECT COUNT(*) AS c FROM user_tours').first<{ c: number }>(),
      db.prepare('SELECT COUNT(*) AS c FROM user_bookmarks').first<{ c: number }>(),
      db.prepare('SELECT COUNT(*) AS c FROM user_shittah_presets').first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM users u ${whereSql}`).bind(...bindings).first<{ c: number }>(),
      db.prepare(
        `SELECT u.id, u.email, u.display_name, u.provider, u.role,
                u.email_verified, u.marketing_emails_opt_in, u.email_consent_at,
                u.created_at, u.last_login_at,
                (SELECT COUNT(*) FROM user_tours t WHERE t.user_id = u.id) AS tour_count,
                (SELECT COUNT(*) FROM user_bookmarks b WHERE b.user_id = u.id) AS bookmark_count,
                (SELECT COUNT(*) FROM user_shittah_presets p WHERE p.user_id = u.id) AS preset_count
         FROM users u
         ${whereSql}
         ORDER BY u.created_at DESC, u.id DESC
         LIMIT ? OFFSET ?`,
      ).bind(...bindings, limit, offset).all<RawUserRow>(),
    ]);
    return {
      migration0006Applied: true,
      stats: {
        totalUsers: Number(statsRow?.total_users ?? 0),
        verifiedUsers: Number(statsRow?.verified_users ?? 0),
        optedInUsers: Number(statsRow?.opted_in_users ?? 0),
        googleUsers: Number(statsRow?.google_users ?? 0),
        totalTours: Number(toursRow?.c ?? 0),
        totalBookmarks: Number(bookmarksRow?.c ?? 0),
        totalPresets: Number(presetsRow?.c ?? 0),
      },
      totalMatching: Number(countRow?.c ?? 0),
      users: listRes.results ?? [],
    };
  } catch (error) {
    if (!isMissingMigration0006Error(error)) throw error;
    const { whereSql, bindings } = buildFilterClause(filter, q, false);
    const [statsRow, countRow, listRes] = await Promise.all([
      db.prepare(
        `SELECT COUNT(*) AS total_users,
                SUM(CASE WHEN email_verified = 1 THEN 1 ELSE 0 END) AS verified_users,
                SUM(CASE WHEN provider = 'google' THEN 1 ELSE 0 END) AS google_users
         FROM users`,
      ).first<{ total_users: number; verified_users: number | null; google_users: number | null }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM users u ${whereSql}`).bind(...bindings).first<{ c: number }>(),
      db.prepare(
        `SELECT u.id, u.email, u.display_name, u.provider, u.role,
                u.email_verified, u.created_at, u.last_login_at
         FROM users u
         ${whereSql}
         ORDER BY u.created_at DESC, u.id DESC
         LIMIT ? OFFSET ?`,
      ).bind(...bindings, limit, offset).all<RawUserRow>(),
    ]);
    return {
      migration0006Applied: false,
      stats: {
        totalUsers: Number(statsRow?.total_users ?? 0),
        verifiedUsers: Number(statsRow?.verified_users ?? 0),
        optedInUsers: 0,
        googleUsers: Number(statsRow?.google_users ?? 0),
        totalTours: 0,
        totalBookmarks: 0,
        totalPresets: 0,
      },
      totalMatching: Number(countRow?.c ?? 0),
      users: listRes.results ?? [],
    };
  }
}

async function queryFeedbackWithStats(
  db: D1Database,
  filter: string,
  q: string,
  limit: number,
  offset: number,
  includeLogs = true,
): Promise<{
  stats: { total: number; open: number; replied: number; archived: number; withEmail: number; signedIn: number };
  totalMatching: number;
  items: RawFeedbackRow[];
}> {
  const runQueries = async (includeReplyCols: boolean) => {
    const { whereSql, bindings } = buildFeedbackFilterClause(filter, q);
    const replyCols = includeReplyCols
      ? ', f.last_replied_at, f.last_reply_subject, f.last_reply_body, f.replied_by'
      : '';
    const [statsRow, countRow, listRes] = await Promise.all([
      db.prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_cnt,
                SUM(CASE WHEN status = 'replied' THEN 1 ELSE 0 END) AS replied_cnt,
                SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived_cnt,
                SUM(CASE WHEN email <> '' OR account_email <> '' THEN 1 ELSE 0 END) AS with_email_cnt,
                SUM(CASE WHEN account_email <> '' THEN 1 ELSE 0 END) AS signed_in_cnt
         FROM feedback_contacts`,
      ).first<{
        total: number;
        open_cnt: number | null;
        replied_cnt: number | null;
        archived_cnt: number | null;
        with_email_cnt: number | null;
        signed_in_cnt: number | null;
      }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM feedback_contacts f ${whereSql}`).bind(...bindings).first<{ c: number }>(),
      db.prepare(
        `SELECT f.id, f.user_id, f.name, f.email, f.account_email, f.category, f.title, f.excerpt,
                f.public_issue_number, f.public_issue_url, f.source_id, f.era, f.page_url, f.status, f.created_at${replyCols},
                f.screenshot_mime, f.screenshot_mime IS NOT NULL AND f.screenshot_mime <> '' AS has_screenshot,
                CASE WHEN f.console_logs = '' THEN 0 ELSE
                  1 + length(f.console_logs) - length(replace(f.console_logs, char(10), ''))
                END AS console_log_lines${includeLogs ? ', f.console_logs' : ''}
         FROM feedback_contacts f
         ${whereSql}
         ORDER BY f.created_at DESC, f.id DESC
         LIMIT ? OFFSET ?`,
      ).bind(...bindings, limit, offset).all<RawFeedbackRow>(),
    ]);
    return {
      stats: {
        total: Number(statsRow?.total ?? 0),
        open: Number(statsRow?.open_cnt ?? 0),
        replied: Number(statsRow?.replied_cnt ?? 0),
        archived: Number(statsRow?.archived_cnt ?? 0),
        withEmail: Number(statsRow?.with_email_cnt ?? 0),
        signedIn: Number(statsRow?.signed_in_cnt ?? 0),
      },
      totalMatching: Number(countRow?.c ?? 0),
      items: listRes.results ?? [],
    };
  };

  // A pre-0008 database can be missing both column groups.
  const query = async (replies: boolean) => {
    try {
      return await runQueries(replies);
    } catch (error) {
      if (!isMissingAttachmentColumnError(error)) throw error;
      await ensureFeedbackColumns(db, FEEDBACK_ATTACHMENT_ALTER_DDL);
      return runQueries(replies);
    }
  };
  try {
    return await query(true);
  } catch (error) {
    if (isMissingFeedbackTableError(error)) {
      await ensureFeedbackContactsTable(db);
      return {
        stats: { total: 0, open: 0, replied: 0, archived: 0, withEmail: 0, signedIn: 0 },
        totalMatching: 0,
        items: [],
      };
    }
    if (isMissingReplyColumnError(error)) {
      try {
        await ensureFeedbackColumns(db, FEEDBACK_REPLY_ALTER_DDL);
        return await query(true);
      } catch {
        return await query(false);
      }
    }
    throw error;
  }
}

export async function handleAdminUsersApi(
  request: Request,
  db: D1Database | undefined,
  url: URL,
  deps: AdminApiDeps,
): Promise<Response> {
  const headers = adminNoStoreHeaders();
  const isMutation = request.method === 'POST' || request.method === 'PATCH' || request.method === 'DELETE';
  if (request.method !== 'GET' && !isMutation) {
    return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, POST, PATCH, DELETE' });
  }
  if (isMutation) {
    const origin = request.headers.get('Origin');
    if (!origin || (origin !== url.origin && !deps.allowedOrigins.has(origin))) {
      return deps.json({ ok: false, error: 'origin_not_allowed' }, 403, headers);
    }
  }
  const reviewer = await deps.authenticateAdmin(request, url);
  if (!reviewer) {
    return deps.json({ ok: false, error: 'unauthenticated' }, 401, headers);
  }
  if (!reviewer.isAdmin) {
    return deps.json({ ok: false, error: 'admin_required' }, 403, headers);
  }
  const ip = request.headers.get('CF-Connecting-IP') ?? reviewer.email;
  if (!(await deps.withinNamedRateLimit('admin-users', ip, { max: 60, maxDegraded: 20, windowSeconds: 60 }))) {
    return deps.json({ ok: false, error: 'rate_limited' }, 429, headers);
  }
  if (!db) {
    return deps.json({ ok: false, error: 'db_not_configured' }, 503, headers);
  }

  if (request.method === 'GET' && (url.pathname === '/api/admin/analytics' || url.pathname === '/api/admin/analytics/export.csv')) {
    const range = url.searchParams.get('days') ?? '30';
    if (!['1', '7', '30', '90'].includes(range)) return deps.json({ ok: false, error: 'invalid_days' }, 400, headers);
    try {
      const data = await analyticsRows(db, Number(range));
      if (!url.pathname.endsWith('.csv')) return deps.json({ ok: true, ...analyticsReport(data) }, 200, headers);
      const lines = data.rows.map(({ day, kind, key, count, sumMs }) =>
        [day, kind, key, count, sumMs].map(escapeCsvCell).join(','));
      return new Response(['day,kind,key,count,sum_ms', ...lines, ''].join('\r\n'), {
        headers: {
          ...headers,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="mikdash-analytics-${range}d.csv"`,
        },
      });
    } catch {
      return deps.json({ ok: false, error: 'analytics_unavailable' }, 503, headers);
    }
  }

  if (request.method === 'GET' && url.pathname === ADMIN_USERS_PATH) {
    const rawFilter = (url.searchParams.get('filter') ?? 'all').trim().toLowerCase();
    const filter = VALID_FILTERS.has(rawFilter) ? rawFilter : 'all';
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
    const rawLimit = Number(url.searchParams.get('limit') ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, Math.trunc(rawLimit))) : 50;
    const rawOffset = Number(url.searchParams.get('offset') ?? 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;

    const result = await queryUsersWithStats(db, filter, q, limit, offset);
    return deps.json({
      ok: true,
      adminEmail: reviewer.email,
      migration0006Applied: result.migration0006Applied,
      stats: result.stats,
      totalMatching: result.totalMatching,
      limit,
      offset,
      users: result.users.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.display_name || '',
        provider: u.provider || 'password',
        role: u.role || 'user',
        emailVerified: Number(u.email_verified ?? 0) === 1,
        marketingEmailsOptIn: Number(u.marketing_emails_opt_in ?? 0) === 1,
        emailConsentAt: u.email_consent_at || '',
        tourCount: Number(u.tour_count ?? 0),
        bookmarkCount: Number(u.bookmark_count ?? 0),
        presetCount: Number(u.preset_count ?? 0),
        createdAt: u.created_at || '',
        lastLoginAt: u.last_login_at || '',
      })),
    }, 200, headers);
  }

  if (request.method === 'GET' && url.pathname === ADMIN_USERS_CSV_PATH) {
    const optedInOnly = url.searchParams.get('opted_in') !== '0';
    const result = await queryUsersWithStats(db, optedInOnly ? 'opted_in' : 'all', '', 10_000, 0);
    const lines = [
      ['email', 'display_name', 'provider', 'role', 'email_verified', 'marketing_emails_opt_in', 'email_consent_at', 'tours', 'bookmarks', 'presets', 'created_at', 'last_login_at'].join(','),
      ...result.users.map((u) => [
        escapeCsvCell(u.email),
        escapeCsvCell(u.display_name || ''),
        escapeCsvCell(u.provider || 'password'),
        escapeCsvCell(u.role || 'user'),
        escapeCsvCell(Number(u.email_verified ?? 0) === 1 ? 'yes' : 'no'),
        escapeCsvCell(Number(u.marketing_emails_opt_in ?? 0) === 1 ? 'yes' : 'no'),
        escapeCsvCell(u.email_consent_at || ''),
        escapeCsvCell(Number(u.tour_count ?? 0)),
        escapeCsvCell(Number(u.bookmark_count ?? 0)),
        escapeCsvCell(Number(u.preset_count ?? 0)),
        escapeCsvCell(u.created_at || ''),
        escapeCsvCell(u.last_login_at || ''),
      ].join(',')),
    ];
    const filename = optedInOnly ? 'mikdash-subscribers.csv' : 'mikdash-users.csv';
    return new Response(`${lines.join('\r\n')}\r\n`, {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  }

  const screenshot = /^\/api\/admin\/feedback\/(\d+)\/screenshot$/.exec(url.pathname);
  if (request.method === 'GET' && screenshot) {
    const missing = () => deps.json({ ok: false, error: 'not_found' }, 404, headers);
    const id = Number(screenshot[1]);
    if (!Number.isSafeInteger(id) || id < 1) return missing();
    const get = () => db.prepare(
      'SELECT screenshot_mime, screenshot_data FROM feedback_contacts WHERE id = ? LIMIT 1',
    ).bind(id).first<{ screenshot_mime: string | null; screenshot_data: number[] | Uint8Array | null }>();
    let row;
    try {
      row = await get();
    } catch (error) {
      if (isMissingFeedbackTableError(error)) return missing();
      if (!isMissingAttachmentColumnError(error)) throw error;
      await ensureFeedbackColumns(db, FEEDBACK_ATTACHMENT_ALTER_DDL);
      row = await get();
    }
    if (!row?.screenshot_mime || !row.screenshot_data || row.screenshot_data.length > MAX_SCREENSHOT_BYTES) return missing();
    // D1 returns BLOBs as byte arrays. Verify the stored MIME against the bytes again.
    const bytes = new Uint8Array(row.screenshot_data);
    if (!matchesScreenshot(row.screenshot_mime, bytes)) return missing();
    return new Response(bytes, { headers: {
      ...headers,
      'Content-Type': row.screenshot_mime,
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
    } });
  }

  if (request.method === 'GET' && url.pathname === ADMIN_FEEDBACK_PATH) {
    const rawFilter = (url.searchParams.get('filter') ?? 'all').trim().toLowerCase();
    const filter = VALID_FEEDBACK_FILTERS.has(rawFilter) ? rawFilter : 'all';
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
    const rawLimit = Number(url.searchParams.get('limit') ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, Math.trunc(rawLimit))) : 50;
    const rawOffset = Number(url.searchParams.get('offset') ?? 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;

    const result = await queryFeedbackWithStats(db, filter, q, limit, offset);
    return deps.json({
      ok: true,
      adminEmail: reviewer.email,
      emailSendingConfigured: deps.isEmailConfigured(),
      stats: result.stats,
      totalMatching: result.totalMatching,
      limit,
      offset,
      items: result.items.map((f) => ({
        id: f.id,
        userId: f.user_id,
        name: f.name || '',
        email: f.email || '',
        accountEmail: f.account_email || '',
        category: f.category || '',
        title: f.title || '',
        excerpt: f.excerpt || '',
        publicIssueNumber: f.public_issue_number,
        publicIssueUrl: f.public_issue_url || '',
        sourceId: f.source_id || '',
        era: f.era || '',
        pageUrl: f.page_url || '',
        status: f.status || 'open',
        createdAt: f.created_at || '',
        lastRepliedAt: f.last_replied_at || '',
        lastReplySubject: f.last_reply_subject || '',
        lastReplyBody: f.last_reply_body || '',
        repliedBy: f.replied_by || '',
        hasScreenshot: Boolean(f.has_screenshot),
        screenshotMime: f.screenshot_mime || '',
        consoleLogs: f.console_logs || '',
        consoleLogCount: Number(f.console_log_lines),
      })),
    }, 200, headers);
  }

  if (request.method === 'GET' && url.pathname === ADMIN_FEEDBACK_CSV_PATH) {
    const rawFilter = (url.searchParams.get('filter') ?? 'all').trim().toLowerCase();
    const filter = VALID_FEEDBACK_FILTERS.has(rawFilter) ? rawFilter : 'all';
    const result = await queryFeedbackWithStats(db, filter, '', 10_000, 0, false);
    const lines = [
      ['id', 'created_at', 'status', 'name', 'email', 'account_email', 'category', 'title', 'public_issue_number', 'public_issue_url', 'era', 'source_id', 'details', 'last_replied_at', 'replied_by', 'has_screenshot', 'console_log_lines'].join(','),
      ...result.items.map((f) => [
        escapeCsvCell(f.id),
        escapeCsvCell(f.created_at || ''),
        escapeCsvCell(f.status || 'open'),
        escapeCsvCell(f.name || ''),
        escapeCsvCell(f.email || ''),
        escapeCsvCell(f.account_email || ''),
        escapeCsvCell(f.category || ''),
        escapeCsvCell(f.title || ''),
        escapeCsvCell(f.public_issue_number ?? ''),
        escapeCsvCell(f.public_issue_url || ''),
        escapeCsvCell(f.era || ''),
        escapeCsvCell(f.source_id || ''),
        escapeCsvCell(f.excerpt || ''),
        escapeCsvCell(f.last_replied_at || ''),
        escapeCsvCell(f.replied_by || ''),
        escapeCsvCell(Boolean(f.has_screenshot)),
        escapeCsvCell(f.console_log_lines),
      ].join(',')),
    ];
    return new Response(`${lines.join('\r\n')}\r\n`, {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="mikdash-feedback.csv"',
      },
    });
  }

  if (request.method === 'POST' && url.pathname === ADMIN_FEEDBACK_SYNC_PATH) {
    let found: GitHubFeedback;
    try {
      found = await readGitHubFeedback(deps.feedbackGitHub);
    } catch (error) {
      if (!(error instanceof GitHubReadError)) throw error;
      return deps.json({ ok: false, error: error.code, githubStatus: error.status }, 502, headers);
    }
    try {
      return deps.json({ ok: true, ...await storeGitHubFeedback(db, found) }, 200, headers);
    } catch (error) {
      console.error('feedback sync: could not write to D1', error);
      return deps.json({ ok: false, error: 'sync_failed' }, 500, headers);
    }
  }

  const replyMatch = FEEDBACK_REPLY_RE.exec(url.pathname);
  if (replyMatch && request.method === 'POST') {
    const id = Number(replyMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return deps.json({ ok: false, error: 'invalid_id' }, 400, headers);
    }
    // A Hebrew or Russian letter is 2 UTF-8 bytes and a line break is 2 more once escaped, so 8,000 characters need well over 16 KB.
    const raw = await deps.readBody(request, REPLY_MAX_BODY_BYTES);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return deps.json({ ok: false, error: 'invalid_json' }, 400, headers);
    }
    const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const subject = typeof obj.subject === 'string'
      ? obj.subject.replace(/[\r\n\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 180)
      : '';
    const message = typeof obj.message === 'string'
      ? obj.message.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 8000)
      : '';
    if (!message) {
      return deps.json({ ok: false, error: 'empty_message' }, 400, headers);
    }

    let row: RawFeedbackRow | null = null;
    try {
      row = await db.prepare(
        `SELECT id, name, email, account_email, title, public_issue_url
         FROM feedback_contacts WHERE id = ? LIMIT 1`,
      ).bind(id).first<RawFeedbackRow>();
    } catch (error) {
      if (isMissingFeedbackTableError(error)) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
      throw error;
    }
    if (!row) {
      return deps.json({ ok: false, error: 'not_found' }, 404, headers);
    }

    const to = (row.email || row.account_email || '').trim().toLowerCase();
    if (!to || !EMAIL_RE.test(to)) {
      return deps.json({ ok: false, error: 'no_recipient_email' }, 400, headers);
    }

    const finalSubject = subject || `Re: ${row.title || 'Your feedback'} · The Third Beis HaMikdash`;
    const ALLOWED_REPLY_TO = new Set(['info@mikdash.app', 'feedback@mikdash.app']);
    const requestedReplyTo = typeof obj.replyTo === 'string' ? obj.replyTo.trim().toLowerCase() : '';
    const replyTo = ALLOWED_REPLY_TO.has(requestedReplyTo) ? requestedReplyTo : 'info@mikdash.app';
    const sent = await deps.sendFeedbackReply({
      to,
      name: row.name || '',
      subject: finalSubject,
      replyText: message,
      originalTitle: row.title || '',
      publicIssueUrl: row.public_issue_url || '',
      replyTo,
    });
    if (!sent.sent) {
      const status = sent.reason === 'email_not_configured' ? 503 : 502;
      return deps.json({ ok: false, error: sent.reason ?? 'email_delivery_failed' }, status, headers);
    }

    const repliedAt = new Date().toISOString();
    const saveReply = async (): Promise<void> => {
      await db.prepare(
        `UPDATE feedback_contacts
         SET status = 'replied',
             last_replied_at = ?,
             last_reply_subject = ?,
             last_reply_body = ?,
             replied_by = ?
         WHERE id = ?`,
      ).bind(repliedAt, finalSubject, message, reviewer.email, id).run();
    };
    try {
      await saveReply();
    } catch (error) {
      if (isMissingReplyColumnError(error)) {
        try {
          await ensureFeedbackColumns(db, FEEDBACK_REPLY_ALTER_DDL);
          await saveReply();
        } catch {
          await db.prepare("UPDATE feedback_contacts SET status = 'replied' WHERE id = ?").bind(id).run();
        }
      } else {
        throw error;
      }
    }

    return deps.json({
      ok: true,
      id,
      to,
      replyTo,
      subject: finalSubject,
      status: 'replied',
      repliedAt,
      repliedBy: reviewer.email,
    }, 200, headers);
  }

  const itemMatch = FEEDBACK_ITEM_RE.exec(url.pathname);
  if (itemMatch) {
    const id = Number(itemMatch[1]);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return deps.json({ ok: false, error: 'invalid_id' }, 400, headers);
    }
    if (request.method === 'PATCH') {
      const raw = await deps.readBody(request, 4096);
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return deps.json({ ok: false, error: 'invalid_json' }, 400, headers);
      }
      const nextStatus = typeof body === 'object' && body !== null && typeof (body as { status?: unknown }).status === 'string'
        ? (body as { status: string }).status.trim().toLowerCase()
        : '';
      if (!VALID_FEEDBACK_STATUSES.has(nextStatus)) {
        return deps.json({ ok: false, error: 'invalid_status' }, 400, headers);
      }
      try {
        const res = await db.prepare('UPDATE feedback_contacts SET status = ? WHERE id = ?').bind(nextStatus, id).run();
        if (!res.meta?.changes) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
        return deps.json({ ok: true, id, status: nextStatus }, 200, headers);
      } catch (error) {
        if (isMissingFeedbackTableError(error)) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
        throw error;
      }
    }
    if (request.method === 'DELETE') {
      try {
        const res = await db.prepare('DELETE FROM feedback_contacts WHERE id = ?').bind(id).run();
        if (!res.meta?.changes) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
        return deps.json({ ok: true, deleted: id }, 200, headers);
      } catch (error) {
        if (isMissingFeedbackTableError(error)) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
        throw error;
      }
    }
  }

  return deps.json({ ok: false, error: 'not_found' }, 404, headers);
}

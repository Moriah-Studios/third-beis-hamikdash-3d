import type { D1Database, ReviewerIdentity } from './index';

export const ADMIN_PATH = '/admin';
export const ADMIN_SLASH_PATH = '/admin/';
export const ADMIN_HTML_PATH = '/admin.html';
export const ADMIN_API_PREFIX = '/api/admin/';
export const ADMIN_USERS_PATH = '/api/admin/users';
export const ADMIN_USERS_CSV_PATH = '/api/admin/users/export.csv';
export const ADMIN_FEEDBACK_PATH = '/api/admin/feedback';
export const ADMIN_FEEDBACK_CSV_PATH = '/api/admin/feedback/export.csv';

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
  json(data: unknown, status?: number, extra?: Record<string, string>): Response;
}

export interface FeedbackContactInsert {
  userId?: number | null;
  name: string;
  email: string;
  accountEmail: string;
  category: string;
  title: string;
  excerpt: string;
  publicIssueNumber?: number | null;
  publicIssueUrl: string;
  sourceId: string;
  era: string;
  pageUrl: string;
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
}

const VALID_FILTERS = new Set(['all', 'opted_in', 'verified', 'unverified', 'google', 'password', 'admins']);
const VALID_FEEDBACK_STATUSES = new Set(['open', 'replied', 'archived']);
const VALID_FEEDBACK_FILTERS = new Set(['all', 'open', 'replied', 'archived', 'signed_in']);
const FEEDBACK_ITEM_RE = /^\/api\/admin\/feedback\/(\d+)$/;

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
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_contacts_status_created ON feedback_contacts(status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_feedback_contacts_email ON feedback_contacts(email)`,
] as const;

function isMissingMigration0006Error(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /marketing_emails_opt_in|email_consent_at|user_tours|user_bookmarks|user_shittah_presets/i.test(msg)
    && /no such (?:column|table)|has no column/i.test(msg);
}

function isMissingFeedbackTableError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /feedback_contacts/i.test(msg) && /no such table/i.test(msg);
}

/** Ensure `feedback_contacts` exists so personal feedback delivery works immediately even before migration 0007 is applied manually. */
export async function ensureFeedbackContactsTable(db: D1Database): Promise<void> {
  for (const sql of FEEDBACK_CONTACTS_DDL) {
    await db.prepare(sql).run();
  }
}

/** Persist private feedback submitter details & signed-in account email for the `/admin` console. */
export async function recordFeedbackContact(db: D1Database, entry: FeedbackContactInsert): Promise<boolean> {
  const insert = async (): Promise<void> => {
    await db.prepare(
      `INSERT INTO feedback_contacts (
         user_id, name, email, account_email, category, title, excerpt,
         public_issue_number, public_issue_url, source_id, era, page_url, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    ).bind(
      entry.userId ?? null,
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
    ).run();
  };

  try {
    await insert();
    return true;
  } catch (error) {
    if (!isMissingFeedbackTableError(error)) {
      console.error('feedback: failed to store private contact in D1', error);
      return false;
    }
    try {
      await ensureFeedbackContactsTable(db);
      await insert();
      return true;
    } catch (retryErr) {
      console.error('feedback: failed to create/store feedback_contacts in D1', retryErr);
      return false;
    }
  }
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const s = raw == null ? '' : String(raw);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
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
): Promise<{
  stats: { total: number; open: number; replied: number; archived: number; signedIn: number };
  totalMatching: number;
  items: RawFeedbackRow[];
}> {
  const runQueries = async () => {
    const { whereSql, bindings } = buildFeedbackFilterClause(filter, q);
    const [statsRow, countRow, listRes] = await Promise.all([
      db.prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_cnt,
                SUM(CASE WHEN status = 'replied' THEN 1 ELSE 0 END) AS replied_cnt,
                SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived_cnt,
                SUM(CASE WHEN account_email <> '' THEN 1 ELSE 0 END) AS signed_in_cnt
         FROM feedback_contacts`,
      ).first<{
        total: number;
        open_cnt: number | null;
        replied_cnt: number | null;
        archived_cnt: number | null;
        signed_in_cnt: number | null;
      }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM feedback_contacts f ${whereSql}`).bind(...bindings).first<{ c: number }>(),
      db.prepare(
        `SELECT f.id, f.user_id, f.name, f.email, f.account_email, f.category, f.title, f.excerpt,
                f.public_issue_number, f.public_issue_url, f.source_id, f.era, f.page_url, f.status, f.created_at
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
        signedIn: Number(statsRow?.signed_in_cnt ?? 0),
      },
      totalMatching: Number(countRow?.c ?? 0),
      items: listRes.results ?? [],
    };
  };

  try {
    return await runQueries();
  } catch (error) {
    if (!isMissingFeedbackTableError(error)) throw error;
    await ensureFeedbackContactsTable(db);
    return {
      stats: { total: 0, open: 0, replied: 0, archived: 0, signedIn: 0 },
      totalMatching: 0,
      items: [],
    };
  }
}

export async function handleAdminUsersApi(
  request: Request,
  db: D1Database | undefined,
  url: URL,
  deps: AdminApiDeps,
): Promise<Response> {
  const headers = adminNoStoreHeaders();
  const isMutation = request.method === 'PATCH' || request.method === 'DELETE';
  if (request.method !== 'GET' && !isMutation) {
    return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, PATCH, DELETE' });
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
      })),
    }, 200, headers);
  }

  if (request.method === 'GET' && url.pathname === ADMIN_FEEDBACK_CSV_PATH) {
    const rawFilter = (url.searchParams.get('filter') ?? 'all').trim().toLowerCase();
    const filter = VALID_FEEDBACK_FILTERS.has(rawFilter) ? rawFilter : 'all';
    const result = await queryFeedbackWithStats(db, filter, '', 10_000, 0);
    const lines = [
      ['id', 'created_at', 'status', 'name', 'email', 'account_email', 'category', 'title', 'public_issue_number', 'public_issue_url', 'era', 'source_id', 'excerpt'].join(','),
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
      ].join(',')),
    ];
    return new Response(`${lines.join('\r\n')}\r\n`, {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="mikdash-feedback-contacts.csv"',
      },
    });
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

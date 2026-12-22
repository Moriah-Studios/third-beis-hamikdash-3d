import type { D1Database, ReviewerIdentity } from './index';

export const ADMIN_PATH = '/admin';
export const ADMIN_SLASH_PATH = '/admin/';
export const ADMIN_HTML_PATH = '/admin.html';
export const ADMIN_API_PREFIX = '/api/admin/';
export const ADMIN_USERS_PATH = '/api/admin/users';
export const ADMIN_USERS_CSV_PATH = '/api/admin/users/export.csv';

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
  json(data: unknown, status?: number, extra?: Record<string, string>): Response;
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

const VALID_FILTERS = new Set(['all', 'opted_in', 'verified', 'unverified', 'google', 'password', 'admins']);

function isMissingMigration0006Error(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /marketing_emails_opt_in|email_consent_at|user_tours|user_bookmarks|user_shittah_presets/i.test(msg)
    && /no such (?:column|table)|has no column/i.test(msg);
}

function escapeCsvCell(raw: string | number | boolean): string {
  let s = String(raw ?? '');
  // Neutralize spreadsheet formula injection when opened in Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function adminNoStoreHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
  };
}

function buildFilterClause(
  filter: string,
  q: string,
  hasMigration0006: boolean,
): { whereSql: string; bindings: unknown[] } {
  const clauses: string[] = [];
  const bindings: unknown[] = [];

  if (q) {
    clauses.push('(u.email LIKE ? OR u.display_name LIKE ?)');
    const like = `%${q}%`;
    bindings.push(like, like);
  }

  switch (filter) {
    case 'opted_in':
      clauses.push(hasMigration0006 ? 'u.marketing_emails_opt_in = 1' : '1 = 0');
      break;
    case 'verified':
      clauses.push('u.email_verified = 1');
      break;
    case 'unverified':
      clauses.push('u.email_verified = 0');
      break;
    case 'google':
      clauses.push("u.provider = 'google'");
      break;
    case 'password':
      clauses.push("u.provider != 'google'");
      break;
    case 'admins':
      clauses.push("u.role = 'admin'");
      break;
    default:
      break;
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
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

export async function handleAdminUsersApi(
  request: Request,
  db: D1Database | undefined,
  url: URL,
  deps: AdminApiDeps,
): Promise<Response> {
  const headers = adminNoStoreHeaders();
  if (request.method !== 'GET') {
    return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET' });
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

  if (url.pathname === ADMIN_USERS_PATH) {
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

  if (url.pathname === ADMIN_USERS_CSV_PATH) {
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

  return deps.json({ ok: false, error: 'not_found' }, 404, headers);
}

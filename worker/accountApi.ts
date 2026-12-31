/**
 * Account management, custom tours/Shiurim, saved views/source bookmarks,
 * custom Shittah presets, and Learning Passport/preference sync endpoints.
 *
 * Mounted under `/api/account*`, `/api/tours*`, `/api/bookmarks*`, and `/api/shittah-presets*`.
 * Zero external dependencies so Worker tests import cleanly in Node / Vite SSR.
 */
import type { BaseIdentity, D1Database } from './index';
import { isEmailConfigured, type EmailEnv } from './emailService';
import { ensureErasedContacts } from './adminApi';
import { canonicalEmail, emailHash, emailKey, eraseStatement } from './feedbackGithub';

export interface AccountEnv extends EmailEnv {
  DB?: D1Database;
  ALLOWED_ORIGIN?: string;
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  REVIEW_DEV_EMAIL?: string;
  REVIEW_DEV_ADMIN?: string;
}

export interface AccountApiDeps {
  resolveRequestIdentity(request: Request, env: AccountEnv, url: URL): Promise<BaseIdentity | null>;
  allowedOrigins(env: AccountEnv): ReadonlySet<string>;
  withinNamedRateLimit(
    scope: string,
    rawKey: string,
    limits: { max: number; maxDegraded: number; windowSeconds: number },
  ): Promise<boolean>;
  readBody(request: Request, maxBytes: number): Promise<string>;
  json(body: unknown, status: number, headers: Record<string, string>): Response;
  verifyPassword(password: string, storedHash: string): Promise<boolean>;
  signCookiePayload(payload: Record<string, unknown>, secret: string): Promise<string>;
  cookieNames(url: URL): { session: string; oauth: string; secure: boolean };
  buildCookieHeader(name: string, value: string, maxAge: number, secure: boolean): string;
  getSessionSecret(env: AccountEnv): string | null;
  sessionTtlSeconds: number;
  forbiddenPatterns: readonly RegExp[];
  nonReverentEnRe: RegExp;
  nonReverentHeRe: RegExp;
}

const VALID_ERAS: ReadonlySet<string> = new Set([
  'mishkan',
  'shiloh',
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
]);
const VALID_LIGHTING: ReadonlySet<string> = new Set([
  'dawn',
  'morning',
  'noon',
  'afternoon',
  'sunset',
  'night',
]);
const VALID_LANGS: ReadonlySet<string> = new Set(['en', 'he', 'yi', 'fr', 'ru', 'es']);
const VALID_AMAH: ReadonlySet<string> = new Set(['rav_chaim_naeh', 'chazon_ish']);
const VALID_REALISM: ReadonlySet<string> = new Set(['classroom', 'realistic']);

const MAX_TOURS_PER_USER = 50;
const MAX_TOUR_STOPS = 24;
/** 24 stops that each store every Shittah option (about 5 KB per stop) plus bilingual notes. */
const MAX_TOUR_PAYLOAD_BYTES = 256 * 1024;
const MAX_VIEW_BOOKMARKS = 100;
const MAX_SOURCE_BOOKMARKS = 200;
const MAX_BOOKMARK_PAYLOAD_BYTES = 16 * 1024;
const MAX_SHITTAH_PRESETS = 30;
const MAX_SHITTAH_PAYLOAD_BYTES = 8 * 1024;
/** Must stay above the number of `SHITTAH_CONTROLS` (139 today). */
export const MAX_SHITTAH_KEYS = 256;
const MAX_STATE_BODY_BYTES = 256 * 1024;
const MAX_SHIURIM = 50;
const MAX_ARRAY_ITEMS = 500;
const MAX_BADGES = 200;
const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{12,64}$/;
const SLUG_RE = /^[a-z0-9_-]{1,80}$/;
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const WRITE_RATE_LIMIT = { max: 60, maxDegraded: 30, windowSeconds: 600 };

class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export function isAccountOrDataPath(pathname: string): boolean {
  return (
    pathname === '/api/account' ||
    pathname.startsWith('/api/account/') ||
    pathname === '/api/tours' ||
    pathname.startsWith('/api/tours/') ||
    pathname === '/api/bookmarks' ||
    pathname.startsWith('/api/bookmarks/') ||
    pathname === '/api/shittah-presets' ||
    pathname.startsWith('/api/shittah-presets/')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max: number, multiline = false): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(/\r\n?/g, '\n').replace(UNSAFE_CHARS_RE, '');
  if (!multiline) text = text.replace(/[\t\n]+/g, ' ');
  text = text.trim();
  if (text.length > max) {
    text = text.slice(0, max);
    const last = text.charCodeAt(text.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) text = text.slice(0, -1);
    text = text.trimEnd();
  }
  return text;
}

function randomId(byteLength = 9): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function cleanVec3(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const out: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isFinite(item)) return null;
    out.push(round(Math.min(5000, Math.max(-5000, item))));
  }
  return out as [number, number, number];
}

function cleanCamera(value: unknown): { pos: [number, number, number]; target: [number, number, number]; fov?: number } | undefined {
  if (!isRecord(value)) return undefined;
  const pos = cleanVec3(value.pos);
  const target = cleanVec3(value.target);
  if (!pos || !target) return undefined;
  const fov = typeof value.fov === 'number' && Number.isFinite(value.fov)
    ? round(Math.min(110, Math.max(15, value.fov)))
    : undefined;
  return fov !== undefined ? { pos, target, fov } : { pos, target };
}

/**
 * Reason a Shittah selection cannot be stored in full, or null. The API rejects such a selection
 * with 400 and never stores part of it. The dev mock in `vite.config.ts` can share this check.
 */
export function shittahOptionsError(value: unknown): 'too_many_options' | 'invalid_options' | null {
  if (value === undefined || value === null) return null;
  if (!isRecord(value)) return 'invalid_options';
  const entries = Object.entries(value);
  if (entries.length > MAX_SHITTAH_KEYS) return 'too_many_options';
  for (const [k, v] of entries) {
    if (!/^[a-zA-Z0-9_]{1,48}$/.test(k)) return 'invalid_options';
    if (typeof v !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(v)) return 'invalid_options';
  }
  return null;
}

function cleanShittahOptions(value: unknown): Record<string, string> | undefined {
  const problem = shittahOptionsError(value);
  if (problem) throw new ApiError(400, problem);
  if (!isRecord(value) || Object.keys(value).length === 0) return undefined;
  return { ...(value as Record<string, string>) };
}

function checkTextContentRules(
  text: { en: string; he?: string },
  deps: AccountApiDeps,
  forSharing: boolean,
): void {
  if (text.he && /[A-Za-z]/.test(text.he)) {
    throw new ApiError(400, 'hebrew_contains_latin');
  }
  if (!forSharing) return;
  const checkBoth = [text.en, text.he ?? ''];
  for (const str of checkBoth) {
    if (!str) continue;
    if (deps.forbiddenPatterns.some((re) => re.test(str))) {
      throw new ApiError(400, 'forbidden_reference');
    }
  }
  if (deps.nonReverentEnRe.test(text.en)) {
    throw new ApiError(400, 'non_reverent_divine_name');
  }
  if (text.he && deps.nonReverentHeRe.test(text.he)) {
    throw new ApiError(400, 'non_reverent_divine_name');
  }
}

function cleanBiText(
  raw: unknown,
  max: number,
  multiline: boolean,
  deps: AccountApiDeps,
  forSharing: boolean,
): { en: string; he?: string } | null {
  if (!isRecord(raw) && typeof raw !== 'string') return null;
  const en = cleanText(typeof raw === 'string' ? raw : raw.en, max, multiline);
  const he = isRecord(raw) ? cleanText(raw.he, max, multiline) : '';
  if (!en) return null;
  const out = he ? { en, he } : { en };
  checkTextContentRules(out, deps, forSharing);
  return out;
}

interface ValidatedTour {
  title: { en: string; he?: string };
  description?: { en: string; he?: string };
  author?: string;
  playMode: 'shiur' | 'guided';
  stops: Array<Record<string, unknown>>;
  payloadJson: string;
}

export function validateTourPayload(
  input: unknown,
  deps: AccountApiDeps,
  opts: { forSharing: boolean },
): ValidatedTour {
  if (!isRecord(input)) throw new ApiError(400, 'invalid_body');
  const title = cleanBiText(input.title, 120, false, deps, opts.forSharing);
  if (!title) throw new ApiError(400, 'invalid_title');

  const description = input.description !== undefined
    ? cleanBiText(input.description, 400, true, deps, opts.forSharing) ?? undefined
    : undefined;

  const authorRaw = cleanText(input.author, 60, false);
  const author = authorRaw || undefined;
  if (author && opts.forSharing && deps.forbiddenPatterns.some((re) => re.test(author))) {
    throw new ApiError(400, 'forbidden_reference');
  }

  const playMode: 'shiur' | 'guided' = input.playMode === 'guided' ? 'guided' : 'shiur';

  if (!Array.isArray(input.stops) || input.stops.length < 1 || input.stops.length > MAX_TOUR_STOPS) {
    throw new ApiError(400, 'invalid_stops');
  }

  const stops: Array<Record<string, unknown>> = [];
  for (const rawStop of input.stops) {
    if (!isRecord(rawStop)) throw new ApiError(400, 'invalid_stop');
    const stopTitle = cleanBiText(rawStop.title, 120, false, deps, opts.forSharing);
    const stopNote = cleanBiText(rawStop.note, 800, true, deps, opts.forSharing);
    if (!stopTitle || !stopNote) throw new ApiError(400, 'invalid_stop');
    if (typeof rawStop.era !== 'string' || !VALID_ERAS.has(rawStop.era)) {
      throw new ApiError(400, 'invalid_era');
    }
    const stop: Record<string, unknown> = {
      title: stopTitle,
      note: stopNote,
      era: rawStop.era,
    };
    const cam = cleanCamera(rawStop.cameraAmos);
    if (cam) stop.cameraAmos = cam;
    if (typeof rawStop.lighting === 'string' && VALID_LIGHTING.has(rawStop.lighting)) {
      stop.lighting = rawStop.lighting;
    }
    if (typeof rawStop.solarHour === 'number' && Number.isFinite(rawStop.solarHour)) {
      stop.solarHour = round(Math.min(24, Math.max(0, rawStop.solarHour)));
    }
    if (typeof rawStop.keilimId === 'string' && /^[a-z0-9_-]{1,64}$/.test(rawStop.keilimId)) {
      stop.keilimId = rawStop.keilimId;
    }
    if (rawStop.kedushahOverlay === true) {
      stop.kedushahOverlay = true;
    }
    const shittah = cleanShittahOptions(rawStop.shittah);
    if (shittah) stop.shittah = shittah;
    if (typeof rawStop.sourceId === 'string' && SLUG_RE.test(rawStop.sourceId)) {
      stop.sourceId = rawStop.sourceId;
    }
    if (isRecord(rawStop.challenge)) {
      const ch = rawStop.challenge;
      const prompt = cleanBiText(ch.prompt, 360, false, deps, opts.forSharing);
      const explanation = cleanBiText(ch.explanation, 600, true, deps, opts.forSharing);
      if (prompt && explanation) {
        if (ch.kind === 'mc' && Array.isArray(ch.choices)) {
          const choices: Array<{ en: string; he?: string }> = [];
          for (const rawChoice of ch.choices.slice(0, 5)) {
            const c = cleanBiText(rawChoice, 160, false, deps, opts.forSharing);
            if (c) choices.push(c);
          }
          const idx = ch.correctIndex;
          if (choices.length >= 2 && typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < choices.length) {
            const challenge: Record<string, unknown> = {
              kind: 'mc',
              prompt,
              choices,
              correctIndex: idx,
              explanation,
            };
            if (typeof ch.sourceId === 'string' && SLUG_RE.test(ch.sourceId)) {
              challenge.sourceId = ch.sourceId;
            }
            stop.challenge = challenge;
          }
        } else if (ch.kind === 'find3d' && Array.isArray(ch.targetSourceIds)) {
          const targets: string[] = [];
          for (const rawTarget of ch.targetSourceIds) {
            if (typeof rawTarget === 'string' && SLUG_RE.test(rawTarget) && !targets.includes(rawTarget)) {
              targets.push(rawTarget);
            }
            if (targets.length >= 6) break;
          }
          if (targets.length >= 1) {
            const hint = ch.hint !== undefined
              ? cleanBiText(ch.hint, 240, false, deps, opts.forSharing) ?? undefined
              : undefined;
            stop.challenge = {
              kind: 'find3d',
              prompt,
              targetSourceIds: targets,
              ...(hint ? { hint } : {}),
              explanation,
            };
          }
        }
      }
    }
    stops.push(stop);
  }

  const payloadObj: Record<string, unknown> = {
    v: 1,
    title,
    ...(description ? { description } : {}),
    ...(author ? { author } : {}),
    playMode,
    stops,
  };
  const payloadJson = JSON.stringify(payloadObj);
  if (new TextEncoder().encode(payloadJson).byteLength > MAX_TOUR_PAYLOAD_BYTES) {
    throw new ApiError(413, 'payload_too_large');
  }
  return { title, description, author, playMode, stops, payloadJson };
}

interface ShiurEntry {
  id: string;
  title: string;
  titleEn?: string;
  titleHe?: string;
  score: number;
  total: number;
  dateIso: string;
}

interface SanitizedPassport {
  version: 1;
  updatedAtIso: string | null;
  erasVisited: string[];
  keilimInspected: string[];
  playthroughsCompleted: string[];
  mitzvahBadges: string[];
  storiesWatched: string[];
  shittosExplored: string[];
  sourcesRead: string[];
  shiurimCompleted: ShiurEntry[];
}

function cleanStringArray(raw: unknown, maxLen: number, maxCount: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= maxCount) break;
    const val = cleanText(item, maxLen, false);
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out;
}

function cleanShiurim(raw: unknown): ShiurEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ShiurEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = cleanText(item.id, 64, false);
    const title = cleanText(item.title, 120, false);
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    const titleEn = cleanText(item.titleEn, 120, false);
    const titleHe = cleanText(item.titleHe, 120, false);
    const total = typeof item.total === 'number' && Number.isFinite(item.total) ? Math.max(0, Math.round(item.total)) : 0;
    const score = typeof item.score === 'number' && Number.isFinite(item.score) ? Math.max(0, Math.round(item.score)) : 0;
    const rawDate = cleanText(item.dateIso, 40, false);
    const dateIso = rawDate && Number.isFinite(Date.parse(rawDate)) ? rawDate : new Date().toISOString();
    out.push({
      id,
      title,
      ...(titleEn ? { titleEn } : {}),
      ...(titleHe ? { titleHe } : {}),
      score: total > 0 ? Math.min(score, total) : score,
      total,
      dateIso,
    });
  }
  while (out.length > MAX_SHIURIM) {
    const idx = out.findIndex((e) => e.id.startsWith('link:'));
    out.splice(Math.max(0, idx), 1);
  }
  return out;
}

function sanitizePassport(raw: unknown): SanitizedPassport {
  const rec = isRecord(raw) ? raw : {};
  return {
    version: 1,
    updatedAtIso: typeof rec.updatedAtIso === 'string' && Number.isFinite(Date.parse(rec.updatedAtIso))
      ? rec.updatedAtIso
      : null,
    erasVisited: cleanStringArray(rec.erasVisited, 48, 20),
    keilimInspected: cleanStringArray(rec.keilimInspected, 64, 200),
    playthroughsCompleted: cleanStringArray(rec.playthroughsCompleted, 64, 100),
    mitzvahBadges: cleanStringArray(rec.mitzvahBadges, 120, MAX_BADGES),
    storiesWatched: cleanStringArray(rec.storiesWatched, 80, MAX_ARRAY_ITEMS),
    shittosExplored: cleanStringArray(rec.shittosExplored, 64, 200),
    sourcesRead: cleanStringArray(rec.sourcesRead, 80, MAX_ARRAY_ITEMS),
    shiurimCompleted: cleanShiurim(rec.shiurimCompleted),
  };
}

function unionStrings(a: readonly string[], b: readonly string[], maxCount: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const list of [a, b]) {
    for (const item of list) {
      if (out.length >= maxCount) return out;
      if (seen.has(item)) continue;
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function mergePassports(existing: SanitizedPassport, incoming: SanitizedPassport): SanitizedPassport {
  const shiurMap = new Map<string, ShiurEntry>();
  for (const entry of existing.shiurimCompleted) shiurMap.set(entry.id, { ...entry });
  for (const entry of incoming.shiurimCompleted) {
    const prev = shiurMap.get(entry.id);
    if (!prev) {
      shiurMap.set(entry.id, { ...entry });
    } else {
      const bestTotal = Math.max(prev.total, entry.total);
      const bestScore = Math.max(prev.score, entry.score);
      shiurMap.set(entry.id, {
        id: prev.id,
        title: entry.title || prev.title,
        ...(entry.titleEn || prev.titleEn ? { titleEn: entry.titleEn || prev.titleEn } : {}),
        ...(entry.titleHe || prev.titleHe ? { titleHe: entry.titleHe || prev.titleHe } : {}),
        score: bestTotal > 0 ? Math.min(bestScore, bestTotal) : bestScore,
        total: bestTotal,
        dateIso: Date.parse(entry.dateIso) >= Date.parse(prev.dateIso) ? entry.dateIso : prev.dateIso,
      });
    }
  }
  const mergedShiurim = [...shiurMap.values()];
  while (mergedShiurim.length > MAX_SHIURIM) {
    const idx = mergedShiurim.findIndex((e) => e.id.startsWith('link:'));
    mergedShiurim.splice(Math.max(0, idx), 1);
  }
  return {
    version: 1,
    updatedAtIso: new Date().toISOString(),
    erasVisited: unionStrings(existing.erasVisited, incoming.erasVisited, 20),
    keilimInspected: unionStrings(existing.keilimInspected, incoming.keilimInspected, 200),
    playthroughsCompleted: unionStrings(existing.playthroughsCompleted, incoming.playthroughsCompleted, 100),
    mitzvahBadges: unionStrings(existing.mitzvahBadges, incoming.mitzvahBadges, MAX_BADGES),
    storiesWatched: unionStrings(existing.storiesWatched, incoming.storiesWatched, MAX_ARRAY_ITEMS),
    shittosExplored: unionStrings(existing.shittosExplored, incoming.shittosExplored, 200),
    sourcesRead: unionStrings(existing.sourcesRead, incoming.sourcesRead, MAX_ARRAY_ITEMS),
    shiurimCompleted: mergedShiurim,
  };
}

interface SanitizedPrefs {
  lang?: string;
  amahStandard?: string;
  shittahQuery?: string;
  realismMode?: string;
  overheardVoices?: boolean;
}

function sanitizePrefs(raw: unknown): SanitizedPrefs {
  const rec = isRecord(raw) ? raw : {};
  const out: SanitizedPrefs = {};
  if (typeof rec.lang === 'string' && VALID_LANGS.has(rec.lang)) out.lang = rec.lang;
  if (typeof rec.amahStandard === 'string' && VALID_AMAH.has(rec.amahStandard)) out.amahStandard = rec.amahStandard;
  if (typeof rec.shittahQuery === 'string') {
    const q = cleanText(rec.shittahQuery, 1500, false);
    if (/^[a-zA-Z0-9_:,.-]*$/.test(q)) out.shittahQuery = q;
  }
  if (typeof rec.realismMode === 'string' && VALID_REALISM.has(rec.realismMode)) out.realismMode = rec.realismMode;
  if (typeof rec.overheardVoices === 'boolean') out.overheardVoices = rec.overheardVoices;
  return out;
}

function safeParseJson(raw: string | undefined | null): unknown {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function secHeaders(origin: string | null): Record<string, string> {
  return {
    ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function hasGoogle(user: { provider: string; provider_sub: string } | null): boolean {
  return user?.provider === 'google' && Boolean(user.provider_sub);
}

type AccountRow = { id: number; display_name: string; password_hash: string; provider: string; provider_sub: string; email_verified: number; marketing_emails_opt_in?: number; email_consent_at?: string; created_at: string };

async function resolveDbUserId(db: D1Database, identity: BaseIdentity): Promise<AccountRow | null> {
  const email = identity.email.trim().toLowerCase();
  let row: AccountRow | null = null;
  try {
    row = await db.prepare(
      'SELECT id, display_name, password_hash, provider, provider_sub, email_verified, marketing_emails_opt_in, email_consent_at, created_at FROM users WHERE email = ? LIMIT 1',
    ).bind(email).first<AccountRow>();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error ?? '');
    if (!/marketing_emails_opt_in|email_consent_at/i.test(msg)) throw error;
    row = await db.prepare(
      'SELECT id, display_name, password_hash, provider, provider_sub, email_verified, created_at FROM users WHERE email = ? LIMIT 1',
    ).bind(email).first<AccountRow>();
  }
  if (!row && identity.authProvider === 'local_dev') {
    const nowIso = new Date().toISOString();
    row = await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, session_version, email_verified, marketing_emails_opt_in, email_consent_at, updated_at, last_login_at)
       VALUES ('local_dev', 'local-dev', ?, ?, '', 'user', 1, 1, 1, ?, ?, ?)
       ON CONFLICT(provider, provider_sub) DO UPDATE SET email = excluded.email, updated_at = excluded.updated_at
       RETURNING id, display_name, password_hash, provider, provider_sub, email_verified, marketing_emails_opt_in, email_consent_at, created_at`,
    ).bind(email, identity.name || 'Local Dev', nowIso, nowIso, nowIso)
      .first<AccountRow>();
  }
  return row;
}

/** What a private feedback row says about its sender, and the value that clears each column. The public title and excerpt stay. */
const FEEDBACK_PERSONAL_COLUMNS: Readonly<Record<string, "''" | 'NULL'>> = {
  user_id: 'NULL',
  name: "''",
  email: "''",
  account_email: "''",
  console_logs: "''",
  last_reply_subject: "''",
  last_reply_body: "''",
  screenshot_data: 'NULL',
  screenshot_mime: 'NULL',
  screenshot_size: 'NULL',
};

/**
 * Clears the sender from the private feedback rows of an account that is being deleted. It has to run before the user row goes,
 * because that sets `user_id` to NULL. The private notes on GitHub keep the address, so its hash goes into `erased_contact_hashes`,
 * and "Sync GitHub" cannot bring those details back.
 *
 * Anybody can sign up with the address of another person, or type it into a report. So an account that has not verified its address
 * clears only the reports that were sent with it, and never a report because of the address that the sender typed. When another
 * account has the same address, written in another way, only `user_id` tells whose report it is.
 *
 * Databases without the table or its later columns (migrations 0007, 0008 and 0010) clear what they have.
 */
async function feedbackPurge(db: D1Database, user: AccountRow, email: string): Promise<ReturnType<D1Database['prepare']>[]> {
  const info = await db.prepare('PRAGMA table_info(feedback_contacts)').all<{ name: string }>();
  const columns = new Set((info.results ?? []).map(({ name }) => name));
  const set = Object.entries(FEEDBACK_PERSONAL_COLUMNS).filter(([name]) => columns.has(name)).map(([name, empty]) => `${name} = ${empty}`);
  const verified = Number(user.email_verified ?? 0) === 1;
  const key = emailKey(email);
  const isMine = (address: string): boolean => emailKey(address) === key;

  let known = Boolean(key);
  if (known && !verified) {
    // SQLite cannot make a key. An address of plain ASCII differs from its key only by a backtick, and few addresses are not plain.
    const others = await db.prepare("SELECT email FROM users WHERE id <> ? AND (replace(email, char(96), char(39)) = ? OR email GLOB '*[^ -~]*')")
      .bind(user.id, key).all<{ email: string }>();
    known = !others.results.some((other) => isMine(other.email));
  }

  const statements: ReturnType<D1Database['prepare']>[] = [];
  if (known) {
    await ensureErasedContacts(db);
    const { sql, args } = eraseStatement(await emailHash(email), verified ? 'all' : 'account_only');
    statements.push(db.prepare(sql).bind(...args));
  }
  if (set.length) {
    // Older records have an address as it was typed, which only `emailKey` can compare. A record that is saved after this look has
    // the canonical one, so the update finds it by itself.
    const rows = known
      ? (await db.prepare("SELECT id, user_id, email, account_email FROM feedback_contacts WHERE email <> '' OR account_email <> ''")
        .all<{ id: number; user_id: number | null; email: string; account_email: string }>()).results
      : [];
    const ids = rows.filter((row) => (isMine(row.account_email) && (verified || row.user_id === null)) || (verified && isMine(row.email)))
      .map(({ id }) => id);
    statements.push(db.prepare(`UPDATE feedback_contacts SET ${set.join(', ')}
      WHERE user_id = ?1 OR id IN (SELECT value FROM json_each(?2))
        OR (account_email = ?3 AND (?4 OR user_id IS NULL)) OR (?4 AND email = ?3)`)
      .bind(user.id, JSON.stringify(ids), known ? canonicalEmail(email) : null, Number(verified)));
  }
  return statements;
}

async function parseJsonRequest(request: Request, deps: AccountApiDeps, maxBytes: number): Promise<unknown> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new ApiError(415, 'unsupported_media_type');
  const raw = await deps.readBody(request, maxBytes);
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'invalid_json');
  }
}

interface TourRow {
  id: string;
  user_id: number;
  title_en: string;
  title_he: string;
  description_en: string;
  description_he: string;
  play_mode: 'shiur' | 'guided';
  visibility: 'private' | 'unlisted';
  share_token: string | null;
  schema_version: number;
  stop_count: number;
  payload_json: string;
  created_at: string;
  updated_at: string;
}

function tourSummaryOf(row: TourRow, origin: string) {
  return {
    id: row.id,
    title: row.title_he ? { en: row.title_en, he: row.title_he } : { en: row.title_en },
    ...(row.description_en ? { description: row.description_he ? { en: row.description_en, he: row.description_he } : { en: row.description_en } } : {}),
    playMode: row.play_mode,
    visibility: row.visibility,
    shareToken: row.visibility === 'unlisted' ? row.share_token : null,
    shareUrl: row.visibility === 'unlisted' && row.share_token ? `${origin}/?tour=${encodeURIComponent(row.share_token)}` : null,
    stopCount: row.stop_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function tourRecordOf(row: TourRow, origin: string) {
  const parsed = safeParseJson(row.payload_json);
  const payload = isRecord(parsed) ? parsed : {};
  return {
    ...tourSummaryOf(row, origin),
    lesson: {
      v: 1,
      id: row.id,
      title: payload.title ?? (row.title_he ? { en: row.title_en, he: row.title_he } : { en: row.title_en }),
      ...(payload.description ? { description: payload.description } : {}),
      ...(payload.author ? { author: payload.author } : {}),
      playMode: row.play_mode,
      stops: Array.isArray(payload.stops) ? payload.stops : [],
    },
  };
}

export async function handleAccountAndDataApi(
  request: Request,
  env: AccountEnv,
  url: URL,
  deps: AccountApiDeps,
): Promise<Response> {
  const origins = deps.allowedOrigins(env);
  const origin = request.headers.get('Origin');
  const crossSite = request.headers.get('Sec-Fetch-Site') === 'cross-site';
  const originAllowed = !crossSite && (origin === null || origin === url.origin || origins.has(origin));
  const mutateOriginOk = !crossSite && (origin === url.origin || (origin !== null && origins.has(origin)));
  const headers = secHeaders(origin && originAllowed ? origin : null);
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: mutateOriginOk ? 204 : 403,
      headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  if (isMutating && !mutateOriginOk) {
    return deps.json({ ok: false, error: 'origin_not_allowed' }, 403, headers);
  }
  if (!isMutating && origin !== null && !originAllowed) {
    return deps.json({ ok: false, error: 'origin_not_allowed' }, 403, headers);
  }

  // Public read-only shared tour route (never exposes owner email or user_id).
  const sharedMatch = /^\/api\/tours\/shared\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
  if (sharedMatch) {
    if (method !== 'GET') {
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, OPTIONS' });
    }
    const token = sharedMatch[1]!;
    if (!TOKEN_RE.test(token)) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
    if (!env.DB) return deps.json({ ok: false, error: 'db_not_configured' }, 503, headers);
    try {
      const row = await env.DB.prepare(
        `SELECT t.id, t.user_id, t.title_en, t.title_he, t.description_en, t.description_he,
                t.play_mode, t.visibility, t.share_token, t.schema_version, t.stop_count,
                t.payload_json, t.created_at, t.updated_at, u.display_name AS owner_name
         FROM user_tours t
         JOIN users u ON u.id = t.user_id
         WHERE t.share_token = ? AND t.visibility = 'unlisted'
         LIMIT 1`,
      ).bind(token).first<TourRow & { owner_name: string }>();
      if (!row) return deps.json({ ok: false, error: 'not_found' }, 404, headers);
      const parsed = safeParseJson(row.payload_json);
      const payload = isRecord(parsed) ? parsed : {};
      return deps.json({
        ok: true,
        tour: {
          id: row.id,
          title: payload.title ?? (row.title_he ? { en: row.title_en, he: row.title_he } : { en: row.title_en }),
          ...(payload.description ? { description: payload.description } : {}),
          author: cleanText(payload.author || row.owner_name, 60, false) || undefined,
          playMode: row.play_mode,
          stopCount: row.stop_count,
          updatedAt: row.updated_at,
          lesson: {
            v: 1,
            id: row.id,
            title: payload.title ?? (row.title_he ? { en: row.title_en, he: row.title_he } : { en: row.title_en }),
            ...(payload.description ? { description: payload.description } : {}),
            ...(payload.author || row.owner_name ? { author: cleanText(payload.author || row.owner_name, 60, false) } : {}),
            playMode: row.play_mode,
            stops: Array.isArray(payload.stops) ? payload.stops : [],
          },
        },
      }, 200, headers);
    } catch (error) {
      console.error('tours: shared fetch failed', error);
      return deps.json({ ok: false, error: 'server_error' }, 500, headers);
    }
  }

  // All remaining routes require an authenticated session and D1.
  let identity: BaseIdentity | null;
  try {
    identity = await deps.resolveRequestIdentity(request, env, url);
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: number }).status) : 503;
    const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: string }).code) : 'auth_not_configured';
    return deps.json({ ok: false, error: code }, status, headers);
  }
  if (!identity) return deps.json({ ok: false, error: 'unauthenticated' }, 401, headers);
  if (identity.mustChangePassword) return deps.json({ ok: false, error: 'password_change_required' }, 403, headers);
  if (!env.DB) return deps.json({ ok: false, error: 'db_not_configured' }, 503, headers);
  const db = env.DB;

  try {
    const dbUser = await resolveDbUserId(db, identity);
    if (!dbUser) return deps.json({ ok: false, error: 'unauthenticated' }, 401, headers);
    const userId = dbUser.id;

    if (isMutating && !(await deps.withinNamedRateLimit('acct_write', `${userId}`, WRITE_RATE_LIMIT))) {
      throw new ApiError(429, 'rate_limited');
    }

    // ---------------------------------------------------------------------
    // Account Profile, Export & Delete
    // ---------------------------------------------------------------------
    if (url.pathname === '/api/account/profile') {
      if (method !== 'PATCH') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'PATCH, OPTIONS' });
      const body = await parseJsonRequest(request, deps, 4096);
      if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
      const hasName = body.name !== undefined;
      const hasOptIn = body.marketingEmailsOptIn !== undefined;
      if (!hasName && !hasOptIn) throw new ApiError(400, 'invalid_body');
      let nextName = dbUser.display_name || identity.name;
      if (hasName) {
        const cleaned = cleanText(body.name, 120, false);
        if (!cleaned) throw new ApiError(400, 'invalid_name');
        nextName = cleaned;
      }
      const prevOptIn = Number(dbUser.marketing_emails_opt_in ?? 0) === 1;
      const nextOptIn = hasOptIn ? Boolean(body.marketingEmailsOptIn) : prevOptIn;
      if (hasOptIn && typeof body.marketingEmailsOptIn !== 'boolean') {
        throw new ApiError(400, 'invalid_preference');
      }
      const nowIso = new Date().toISOString();
      const nextConsentAt = hasOptIn && nextOptIn && !prevOptIn
        ? nowIso
        : (dbUser.email_consent_at ?? '');
      if (hasOptIn) {
        await db.prepare(
          'UPDATE users SET display_name = ?, marketing_emails_opt_in = ?, email_consent_at = ?, updated_at = ? WHERE id = ?',
        ).bind(nextName, nextOptIn ? 1 : 0, nextConsentAt, nowIso, userId).run();
      } else {
        await db.prepare('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?')
          .bind(nextName, nowIso, userId).run();
      }
      const resp = deps.json({
        ok: true,
        user: {
          id: userId,
          email: identity.email,
          name: nextName,
          hasGoogle: hasGoogle(dbUser),
          marketingEmailsOptIn: nextOptIn,
          emailConsentAt: nextConsentAt,
        },
      }, 200, headers);
      const secret = deps.getSessionSecret(env);
      if (hasName && secret && identity.authProvider !== 'local_dev') {
        const svRow = await db.prepare('SELECT session_version FROM users WHERE id = ? LIMIT 1').bind(userId).first<{ session_version: number }>();
        const nowSec = Math.floor(Date.now() / 1000);
        const cookieVal = await deps.signCookiePayload({
          v: 1,
          sub: identity.sub,
          email: identity.email,
          name: nextName,
          authProvider: identity.authProvider,
          sv: Number(svRow?.session_version ?? 1),
          iat: nowSec,
          exp: nowSec + deps.sessionTtlSeconds,
        }, secret);
        const names = deps.cookieNames(url);
        resp.headers.append('Set-Cookie', deps.buildCookieHeader(names.session, cookieVal, deps.sessionTtlSeconds, names.secure));
      }
      return resp;
    }

    if (url.pathname === '/api/account/export') {
      if (method !== 'GET') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, OPTIONS' });
      const [toursRes, bmRes, presetsRes, stateRow] = await Promise.all([
        db.prepare(
          `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                  share_token, schema_version, stop_count, payload_json, created_at, updated_at
           FROM user_tours WHERE user_id = ? ORDER BY updated_at DESC`,
        ).bind(userId).all<TourRow>(),
        db.prepare(
          `SELECT id, kind, title, note, era_id, source_id, payload_json, created_at, updated_at
           FROM user_bookmarks WHERE user_id = ? ORDER BY updated_at DESC`,
        ).bind(userId).all<{ id: string; kind: string; title: string; note: string; era_id: string; source_id: string; payload_json: string; created_at: string; updated_at: string }>(),
        db.prepare(
          `SELECT id, name, note, options_json, created_at, updated_at
           FROM user_shittah_presets WHERE user_id = ? ORDER BY updated_at DESC`,
        ).bind(userId).all<{ id: string; name: string; note: string; options_json: string; created_at: string; updated_at: string }>(),
        db.prepare(
          'SELECT passport_json, passport_updated_at, prefs_json, prefs_updated_at FROM user_state WHERE user_id = ? LIMIT 1',
        ).bind(userId).first<{ passport_json: string; passport_updated_at: string; prefs_json: string; prefs_updated_at: string }>(),
      ]);
      return deps.json({
        ok: true,
        schema: 'mikdash-account-export-v1',
        exportedAt: new Date().toISOString(),
        profile: {
          email: identity.email,
          name: dbUser.display_name || identity.name,
          provider: dbUser.provider,
          emailVerified: Number(dbUser.email_verified ?? 0) === 1,
          marketingEmailsOptIn: Number(dbUser.marketing_emails_opt_in ?? 0) === 1,
          emailConsentAt: dbUser.email_consent_at ?? '',
          createdAt: dbUser.created_at,
        },
        tours: (toursRes.results ?? []).map((r) => tourRecordOf(r, url.origin)),
        bookmarks: (bmRes.results ?? []).map((b) => ({
          id: b.id,
          kind: b.kind,
          title: b.title,
          note: b.note,
          eraId: b.era_id,
          sourceId: b.source_id,
          payload: safeParseJson(b.payload_json),
          createdAt: b.created_at,
          updatedAt: b.updated_at,
        })),
        shittahPresets: (presetsRes.results ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          note: p.note,
          options: safeParseJson(p.options_json),
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        })),
        passport: sanitizePassport(safeParseJson(stateRow?.passport_json)),
        prefs: sanitizePrefs(safeParseJson(stateRow?.prefs_json)),
      }, 200, {
        ...headers,
        'Content-Disposition': 'attachment; filename="mikdash-account-export.json"',
      });
    }

    if (url.pathname === '/api/account') {
      if (method !== 'DELETE') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'DELETE, OPTIONS' });
      const body = await parseJsonRequest(request, deps, 4096);
      if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
      if (dbUser.password_hash) {
        const password = typeof body.password === 'string' ? body.password : '';
        if (!password || !(await deps.verifyPassword(password, dbUser.password_hash))) {
          throw new ApiError(401, 'invalid_credentials');
        }
      } else if (body.confirm !== 'DELETE') {
        throw new ApiError(400, 'confirm_required');
      }
      await db.batch([
        ...await feedbackPurge(db, dbUser, identity.email),
        db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').bind(userId),
        db.prepare('DELETE FROM user_tours WHERE user_id = ?').bind(userId),
        db.prepare('DELETE FROM user_bookmarks WHERE user_id = ?').bind(userId),
        db.prepare('DELETE FROM user_shittah_presets WHERE user_id = ?').bind(userId),
        db.prepare('DELETE FROM user_state WHERE user_id = ?').bind(userId),
        db.prepare('DELETE FROM users WHERE id = ?').bind(userId),
      ]);
      const names = deps.cookieNames(url);
      const resp = deps.json({ ok: true, deleted: true }, 200, headers);
      resp.headers.append('Set-Cookie', deps.buildCookieHeader(names.session, '', 0, names.secure));
      return resp;
    }

    // ---------------------------------------------------------------------
    // Passport & Preferences Sync (`/api/account/state`)
    // ---------------------------------------------------------------------
    if (url.pathname === '/api/account/state') {
      if (method === 'GET') {
        const row = await db.prepare(
          'SELECT passport_json, passport_updated_at, prefs_json, prefs_updated_at FROM user_state WHERE user_id = ? LIMIT 1',
        ).bind(userId).first<{ passport_json: string; passport_updated_at: string; prefs_json: string; prefs_updated_at: string }>();
        return deps.json({
          ok: true,
          passport: sanitizePassport(safeParseJson(row?.passport_json)),
          passportUpdatedAt: row?.passport_updated_at ?? '',
          prefs: sanitizePrefs(safeParseJson(row?.prefs_json)),
          prefsUpdatedAt: row?.prefs_updated_at ?? '',
        }, 200, headers);
      }
      if (method === 'PUT') {
        const body = await parseJsonRequest(request, deps, MAX_STATE_BODY_BYTES);
        if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
        const existingRow = await db.prepare(
          'SELECT passport_json, passport_updated_at, prefs_json, prefs_updated_at FROM user_state WHERE user_id = ? LIMIT 1',
        ).bind(userId).first<{ passport_json: string; passport_updated_at: string; prefs_json: string; prefs_updated_at: string }>();
        const nowIso = new Date().toISOString();
        let nextPassport = sanitizePassport(safeParseJson(existingRow?.passport_json));
        let nextPassportAt = existingRow?.passport_updated_at ?? '';
        let nextPrefs = sanitizePrefs(safeParseJson(existingRow?.prefs_json));
        let nextPrefsAt = existingRow?.prefs_updated_at ?? '';
        if (body.passport !== undefined) {
          nextPassport = mergePassports(nextPassport, sanitizePassport(body.passport));
          nextPassportAt = nowIso;
        }
        if (body.prefs !== undefined) {
          nextPrefs = sanitizePrefs(body.prefs);
          nextPrefsAt = nowIso;
        }
        await db.prepare(
          `INSERT INTO user_state (user_id, passport_json, passport_updated_at, prefs_json, prefs_updated_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             passport_json = excluded.passport_json,
             passport_updated_at = excluded.passport_updated_at,
             prefs_json = excluded.prefs_json,
             prefs_updated_at = excluded.prefs_updated_at,
             updated_at = excluded.updated_at`,
        ).bind(
          userId,
          JSON.stringify(nextPassport),
          nextPassportAt,
          JSON.stringify(nextPrefs),
          nextPrefsAt,
          nowIso,
        ).run();
        return deps.json({
          ok: true,
          passport: nextPassport,
          passportUpdatedAt: nextPassportAt,
          prefs: nextPrefs,
          prefsUpdatedAt: nextPrefsAt,
        }, 200, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, PUT, OPTIONS' });
    }

    // ---------------------------------------------------------------------
    // Custom Tours & Shiurim (`/api/tours`, `/api/tours/:id`, `/share`)
    // ---------------------------------------------------------------------
    if (url.pathname === '/api/tours') {
      if (method === 'GET') {
        const res = await db.prepare(
          `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                  share_token, schema_version, stop_count, payload_json, created_at, updated_at
           FROM user_tours WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?`,
        ).bind(userId, MAX_TOURS_PER_USER).all<TourRow>();
        return deps.json({
          ok: true,
          tours: (res.results ?? []).map((row) => tourSummaryOf(row, url.origin)),
        }, 200, headers);
      }
      if (method === 'POST') {
        const countRow = await db.prepare('SELECT COUNT(*) AS cnt FROM user_tours WHERE user_id = ?')
          .bind(userId).first<{ cnt: number }>();
        if (Number(countRow?.cnt ?? 0) >= MAX_TOURS_PER_USER) {
          throw new ApiError(409, 'tour_limit_reached');
        }
        const body = await parseJsonRequest(request, deps, MAX_TOUR_PAYLOAD_BYTES + 4096);
        const tour = validateTourPayload(body, deps, { forSharing: false });
        const id = randomId(9);
        const nowIso = new Date().toISOString();
        await db.prepare(
          `INSERT INTO user_tours
             (id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility, share_token, schema_version, stop_count, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'private', NULL, 2, ?, ?, ?, ?)`,
        ).bind(
          id,
          userId,
          tour.title.en,
          tour.title.he ?? '',
          tour.description?.en ?? '',
          tour.description?.he ?? '',
          tour.playMode,
          tour.stops.length,
          tour.payloadJson,
          nowIso,
          nowIso,
        ).run();
        const saved = await db.prepare(
          `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                  share_token, schema_version, stop_count, payload_json, created_at, updated_at
           FROM user_tours WHERE id = ? AND user_id = ? LIMIT 1`,
        ).bind(id, userId).first<TourRow>();
        return deps.json({ ok: true, tour: saved ? tourRecordOf(saved, url.origin) : null }, 201, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, POST, OPTIONS' });
    }

    const shareMatch = /^\/api\/tours\/([A-Za-z0-9_-]+)\/share$/.exec(url.pathname);
    if (shareMatch) {
      if (method !== 'POST') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'POST, OPTIONS' });
      const tourId = shareMatch[1]!;
      if (!ID_RE.test(tourId)) throw new ApiError(404, 'not_found');
      const body = await parseJsonRequest(request, deps, 2048);
      if (!isRecord(body) || (body.visibility !== 'private' && body.visibility !== 'unlisted')) {
        throw new ApiError(400, 'invalid_visibility');
      }
      const existing = await db.prepare(
        `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                share_token, schema_version, stop_count, payload_json, created_at, updated_at
         FROM user_tours WHERE id = ? AND user_id = ? LIMIT 1`,
      ).bind(tourId, userId).first<TourRow>();
      if (!existing) throw new ApiError(404, 'not_found');
      const nowIso = new Date().toISOString();
      if (body.visibility === 'private') {
        await db.prepare(
          "UPDATE user_tours SET visibility = 'private', share_token = NULL, updated_at = ? WHERE id = ? AND user_id = ?",
        ).bind(nowIso, tourId, userId).run();
        return deps.json({ ok: true, id: tourId, visibility: 'private', shareToken: null, shareUrl: null }, 200, headers);
      }
      if (isEmailConfigured(env) && !identity.emailVerified) {
        throw new ApiError(403, 'email_verification_required');
      }
      // Enforce Constitutional / reverence / forbidden-reference checks before exposing a share link.
      validateTourPayload(safeParseJson(existing.payload_json), deps, { forSharing: true });
      const shareToken = !body.rotateToken && existing.share_token && TOKEN_RE.test(existing.share_token)
        ? existing.share_token
        : randomId(12);
      await db.prepare(
        "UPDATE user_tours SET visibility = 'unlisted', share_token = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      ).bind(shareToken, nowIso, tourId, userId).run();
      return deps.json({
        ok: true,
        id: tourId,
        visibility: 'unlisted',
        shareToken,
        shareUrl: `${url.origin}/?tour=${encodeURIComponent(shareToken)}`,
      }, 200, headers);
    }

    const tourMatch = /^\/api\/tours\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if (tourMatch) {
      const tourId = tourMatch[1]!;
      if (!ID_RE.test(tourId)) throw new ApiError(404, 'not_found');
      if (method === 'GET') {
        const row = await db.prepare(
          `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                  share_token, schema_version, stop_count, payload_json, created_at, updated_at
           FROM user_tours WHERE id = ? AND user_id = ? LIMIT 1`,
        ).bind(tourId, userId).first<TourRow>();
        if (!row) throw new ApiError(404, 'not_found');
        return deps.json({ ok: true, tour: tourRecordOf(row, url.origin) }, 200, headers);
      }
      if (method === 'PUT') {
        const existing = await db.prepare(
          'SELECT id, visibility FROM user_tours WHERE id = ? AND user_id = ? LIMIT 1',
        ).bind(tourId, userId).first<{ id: string; visibility: 'private' | 'unlisted' }>();
        if (!existing) throw new ApiError(404, 'not_found');
        const body = await parseJsonRequest(request, deps, MAX_TOUR_PAYLOAD_BYTES + 4096);
        const tour = validateTourPayload(body, deps, { forSharing: existing.visibility === 'unlisted' });
        const nowIso = new Date().toISOString();
        await db.prepare(
          `UPDATE user_tours
           SET title_en = ?, title_he = ?, description_en = ?, description_he = ?,
               play_mode = ?, stop_count = ?, payload_json = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
        ).bind(
          tour.title.en,
          tour.title.he ?? '',
          tour.description?.en ?? '',
          tour.description?.he ?? '',
          tour.playMode,
          tour.stops.length,
          tour.payloadJson,
          nowIso,
          tourId,
          userId,
        ).run();
        const updated = await db.prepare(
          `SELECT id, user_id, title_en, title_he, description_en, description_he, play_mode, visibility,
                  share_token, schema_version, stop_count, payload_json, created_at, updated_at
           FROM user_tours WHERE id = ? AND user_id = ? LIMIT 1`,
        ).bind(tourId, userId).first<TourRow>();
        return deps.json({ ok: true, tour: updated ? tourRecordOf(updated, url.origin) : null }, 200, headers);
      }
      if (method === 'DELETE') {
        const deleted = await db.prepare(
          'DELETE FROM user_tours WHERE id = ? AND user_id = ? RETURNING id',
        ).bind(tourId, userId).first<{ id: string }>();
        if (!deleted) throw new ApiError(404, 'not_found');
        return deps.json({ ok: true, id: tourId }, 200, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, PUT, DELETE, OPTIONS' });
    }

    // ---------------------------------------------------------------------
    // Saved Views & Source Bookmarks (`/api/bookmarks`, `/api/bookmarks/:id`)
    // ---------------------------------------------------------------------
    if (url.pathname === '/api/bookmarks') {
      if (method === 'GET') {
        const kindParam = url.searchParams.get('kind');
        if (kindParam !== null && kindParam !== '' && kindParam !== 'view' && kindParam !== 'source') {
          throw new ApiError(400, 'invalid_kind');
        }
        const res = kindParam
          ? await db.prepare(
              `SELECT id, kind, title, note, era_id, source_id, payload_json, created_at, updated_at
               FROM user_bookmarks WHERE user_id = ? AND kind = ? ORDER BY updated_at DESC LIMIT 300`,
            ).bind(userId, kindParam).all<{ id: string; kind: string; title: string; note: string; era_id: string; source_id: string; payload_json: string; created_at: string; updated_at: string }>()
          : await db.prepare(
              `SELECT id, kind, title, note, era_id, source_id, payload_json, created_at, updated_at
               FROM user_bookmarks WHERE user_id = ? ORDER BY updated_at DESC LIMIT 300`,
            ).bind(userId).all<{ id: string; kind: string; title: string; note: string; era_id: string; source_id: string; payload_json: string; created_at: string; updated_at: string }>();
        return deps.json({
          ok: true,
          bookmarks: (res.results ?? []).map((b) => ({
            id: b.id,
            kind: b.kind,
            title: b.title,
            note: b.note,
            eraId: b.era_id,
            sourceId: b.source_id,
            payload: safeParseJson(b.payload_json),
            createdAt: b.created_at,
            updatedAt: b.updated_at,
          })),
        }, 200, headers);
      }
      if (method === 'POST') {
        const body = await parseJsonRequest(request, deps, MAX_BOOKMARK_PAYLOAD_BYTES + 4096);
        if (!isRecord(body) || (body.kind !== 'view' && body.kind !== 'source')) {
          throw new ApiError(400, 'invalid_kind');
        }
        const kind = body.kind;
        const title = cleanText(body.title, kind === 'source' ? 160 : 120, false);
        const note = cleanText(body.note, kind === 'source' ? 2000 : 600, true);
        if (!title) throw new ApiError(400, 'invalid_title');
        const eraId = typeof body.eraId === 'string' && VALID_ERAS.has(body.eraId) ? body.eraId : '';
        const sourceId = typeof body.sourceId === 'string' && SLUG_RE.test(body.sourceId) ? body.sourceId : '';
        const nowIso = new Date().toISOString();
        let payloadJson = '{}';

        if (kind === 'source') {
          if (!sourceId) throw new ApiError(400, 'invalid_source_id');
          const existing = await db.prepare(
            "SELECT id FROM user_bookmarks WHERE user_id = ? AND kind = 'source' AND source_id = ? LIMIT 1",
          ).bind(userId, sourceId).first<{ id: string }>();
          if (existing) {
            await db.prepare(
              'UPDATE user_bookmarks SET title = ?, note = ?, era_id = ?, updated_at = ? WHERE id = ? AND user_id = ?',
            ).bind(title, note, eraId, nowIso, existing.id, userId).run();
            return deps.json({
              ok: true,
              bookmark: { id: existing.id, kind, title, note, eraId, sourceId, payload: {}, updatedAt: nowIso },
            }, 200, headers);
          }
          const cnt = await db.prepare(
            "SELECT COUNT(*) AS cnt FROM user_bookmarks WHERE user_id = ? AND kind = 'source'",
          ).bind(userId).first<{ cnt: number }>();
          if (Number(cnt?.cnt ?? 0) >= MAX_SOURCE_BOOKMARKS) throw new ApiError(409, 'bookmark_limit_reached');
        } else {
          if (!eraId) throw new ApiError(400, 'invalid_era');
          const rawPayload = isRecord(body.payload) ? body.payload : {};
          const cam = cleanCamera(rawPayload.cameraAmos);
          if (!cam) throw new ApiError(400, 'invalid_camera');
          const viewPayload: Record<string, unknown> = { cameraAmos: cam };
          if (typeof rawPayload.solarHour === 'number' && Number.isFinite(rawPayload.solarHour)) {
            viewPayload.solarHour = round(Math.min(24, Math.max(0, rawPayload.solarHour)));
          }
          const sh = cleanShittahOptions(rawPayload.shittah);
          if (sh) viewPayload.shittah = sh;
          if (isRecord(rawPayload.overlays)) {
            const ov: Record<string, boolean> = {};
            for (const key of ['kedushah', 'sanctuaryCutaway', 'matmoniyos', 'existingPlatform']) {
              if (rawPayload.overlays[key] === true) ov[key] = true;
            }
            if (Object.keys(ov).length > 0) viewPayload.overlays = ov;
          }
          if (rawPayload.today === 'overlay' || rawPayload.today === 'present_only' || rawPayload.today === 'off') {
            viewPayload.today = rawPayload.today;
          }
          payloadJson = JSON.stringify(viewPayload);
          if (new TextEncoder().encode(payloadJson).byteLength > MAX_BOOKMARK_PAYLOAD_BYTES) {
            throw new ApiError(413, 'payload_too_large');
          }
          const cnt = await db.prepare(
            "SELECT COUNT(*) AS cnt FROM user_bookmarks WHERE user_id = ? AND kind = 'view'",
          ).bind(userId).first<{ cnt: number }>();
          if (Number(cnt?.cnt ?? 0) >= MAX_VIEW_BOOKMARKS) throw new ApiError(409, 'bookmark_limit_reached');
        }

        const id = randomId(9);
        await db.prepare(
          `INSERT INTO user_bookmarks (id, user_id, kind, title, note, era_id, source_id, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(id, userId, kind, title, note, eraId, sourceId, payloadJson, nowIso, nowIso).run();
        return deps.json({
          ok: true,
          bookmark: {
            id,
            kind,
            title,
            note,
            eraId,
            sourceId,
            payload: safeParseJson(payloadJson),
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        }, 201, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, POST, OPTIONS' });
    }

    const bookmarkMatch = /^\/api\/bookmarks\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if (bookmarkMatch) {
      const bmId = bookmarkMatch[1]!;
      if (!ID_RE.test(bmId)) throw new ApiError(404, 'not_found');
      if (method === 'PUT') {
        const existing = await db.prepare(
          'SELECT id, kind, title, note, era_id, source_id, payload_json FROM user_bookmarks WHERE id = ? AND user_id = ? LIMIT 1',
        ).bind(bmId, userId).first<{ id: string; kind: 'view' | 'source'; title: string; note: string; era_id: string; source_id: string; payload_json: string }>();
        if (!existing) throw new ApiError(404, 'not_found');
        const body = await parseJsonRequest(request, deps, 8192);
        if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
        const title = body.title !== undefined
          ? cleanText(body.title, existing.kind === 'source' ? 160 : 120, false) || existing.title
          : existing.title;
        const note = body.note !== undefined
          ? cleanText(body.note, existing.kind === 'source' ? 2000 : 600, true)
          : existing.note;
        const nowIso = new Date().toISOString();
        await db.prepare(
          'UPDATE user_bookmarks SET title = ?, note = ?, updated_at = ? WHERE id = ? AND user_id = ?',
        ).bind(title, note, nowIso, bmId, userId).run();
        return deps.json({
          ok: true,
          bookmark: {
            id: bmId,
            kind: existing.kind,
            title,
            note,
            eraId: existing.era_id,
            sourceId: existing.source_id,
            payload: safeParseJson(existing.payload_json),
            updatedAt: nowIso,
          },
        }, 200, headers);
      }
      if (method === 'DELETE') {
        const deleted = await db.prepare(
          'DELETE FROM user_bookmarks WHERE id = ? AND user_id = ? RETURNING id',
        ).bind(bmId, userId).first<{ id: string }>();
        if (!deleted) throw new ApiError(404, 'not_found');
        return deps.json({ ok: true, id: bmId }, 200, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'PUT, DELETE, OPTIONS' });
    }

    // ---------------------------------------------------------------------
    // Custom Shittah Presets (`/api/shittah-presets`, `/:id`)
    // ---------------------------------------------------------------------
    if (url.pathname === '/api/shittah-presets') {
      if (method === 'GET') {
        const res = await db.prepare(
          `SELECT id, name, note, options_json, created_at, updated_at
           FROM user_shittah_presets WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?`,
        ).bind(userId, MAX_SHITTAH_PRESETS).all<{ id: string; name: string; note: string; options_json: string; created_at: string; updated_at: string }>();
        return deps.json({
          ok: true,
          presets: (res.results ?? []).map((p) => ({
            id: p.id,
            name: p.name,
            note: p.note,
            options: safeParseJson(p.options_json),
            createdAt: p.created_at,
            updatedAt: p.updated_at,
          })),
        }, 200, headers);
      }
      if (method === 'POST') {
        const cnt = await db.prepare('SELECT COUNT(*) AS cnt FROM user_shittah_presets WHERE user_id = ?')
          .bind(userId).first<{ cnt: number }>();
        if (Number(cnt?.cnt ?? 0) >= MAX_SHITTAH_PRESETS) throw new ApiError(409, 'preset_limit_reached');
        const body = await parseJsonRequest(request, deps, MAX_SHITTAH_PAYLOAD_BYTES + 2048);
        if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
        const name = cleanText(body.name, 80, false);
        if (!name) throw new ApiError(400, 'invalid_name');
        const note = cleanText(body.note, 300, true);
        const options = cleanShittahOptions(body.options);
        if (!options) throw new ApiError(400, 'invalid_options');
        const optionsJson = JSON.stringify(options);
        if (new TextEncoder().encode(optionsJson).byteLength > MAX_SHITTAH_PAYLOAD_BYTES) {
          throw new ApiError(413, 'payload_too_large');
        }
        const id = randomId(9);
        const nowIso = new Date().toISOString();
        await db.prepare(
          `INSERT INTO user_shittah_presets (id, user_id, name, note, options_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).bind(id, userId, name, note, optionsJson, nowIso, nowIso).run();
        return deps.json({
          ok: true,
          preset: { id, name, note, options, createdAt: nowIso, updatedAt: nowIso },
        }, 201, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, POST, OPTIONS' });
    }

    const presetMatch = /^\/api\/shittah-presets\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if (presetMatch) {
      const presetId = presetMatch[1]!;
      if (!ID_RE.test(presetId)) throw new ApiError(404, 'not_found');
      if (method === 'PUT') {
        const existing = await db.prepare(
          'SELECT id, name, note, options_json FROM user_shittah_presets WHERE id = ? AND user_id = ? LIMIT 1',
        ).bind(presetId, userId).first<{ id: string; name: string; note: string; options_json: string }>();
        if (!existing) throw new ApiError(404, 'not_found');
        const body = await parseJsonRequest(request, deps, MAX_SHITTAH_PAYLOAD_BYTES + 2048);
        if (!isRecord(body)) throw new ApiError(400, 'invalid_body');
        const name = body.name !== undefined ? cleanText(body.name, 80, false) || existing.name : existing.name;
        const note = body.note !== undefined ? cleanText(body.note, 300, true) : existing.note;
        const nextOptions = body.options !== undefined ? cleanShittahOptions(body.options) : undefined;
        const optionsJson = nextOptions ? JSON.stringify(nextOptions) : existing.options_json;
        if (new TextEncoder().encode(optionsJson).byteLength > MAX_SHITTAH_PAYLOAD_BYTES) {
          throw new ApiError(413, 'payload_too_large');
        }
        const nowIso = new Date().toISOString();
        await db.prepare(
          'UPDATE user_shittah_presets SET name = ?, note = ?, options_json = ?, updated_at = ? WHERE id = ? AND user_id = ?',
        ).bind(name, note, optionsJson, nowIso, presetId, userId).run();
        return deps.json({
          ok: true,
          preset: { id: presetId, name, note, options: safeParseJson(optionsJson), updatedAt: nowIso },
        }, 200, headers);
      }
      if (method === 'DELETE') {
        const deleted = await db.prepare(
          'DELETE FROM user_shittah_presets WHERE id = ? AND user_id = ? RETURNING id',
        ).bind(presetId, userId).first<{ id: string }>();
        if (!deleted) throw new ApiError(404, 'not_found');
        return deps.json({ ok: true, id: presetId }, 200, headers);
      }
      return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'PUT, DELETE, OPTIONS' });
    }

    return deps.json({ ok: false, error: 'not_found' }, 404, headers);
  } catch (error) {
    if (error instanceof ApiError) return deps.json({ ok: false, error: error.code }, error.status, headers);
    const maybeRejected = error as { status?: number; code?: string } | null;
    if (maybeRejected && typeof maybeRejected.status === 'number' && typeof maybeRejected.code === 'string') {
      return deps.json({ ok: false, error: maybeRejected.code }, maybeRejected.status, headers);
    }
    console.error('account-api: unexpected error', error);
    return deps.json({ ok: false, error: 'server_error' }, 500, headers);
  }
}

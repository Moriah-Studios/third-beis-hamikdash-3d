/**
 * Cloudflare Worker: serves the static site and takes feedback silently.
 *
 * `POST /api/feedback` saves every report in D1 first, for `/admin`. It then files the public part
 * (title, details, Torah source, 3D context) as an issue in the public repository, using a
 * server-side token. A report that D1 has is safe, so trouble at GitHub is only logged. The request
 * fails when neither of the two has it. The visitor only ever learns that it worked. The address of
 * the issue is never sent back.
 *
 * Optional `name` and `email` fields are NEVER included in the public issue. They stay in D1, in the
 * notification email, and in `PRIVATE_GITHUB_REPO` when that is set (linked to the public issue number
 * and URL) using `PRIVATE_GITHUB_TOKEN` (falling back to `GITHUB_TOKEN` when scoped to both).
 *
 * Secrets (never in the repository): npx wrangler secret put GITHUB_TOKEN
 *                                    npx wrangler secret put PRIVATE_GITHUB_TOKEN (optional if GITHUB_TOKEN covers both repos)
 *                                    npx wrangler secret put REVIEW_ADMIN_EMAILS (these people also get an email per report)
 * Variables (wrangler.jsonc):        GITHUB_REPO, PRIVATE_GITHUB_REPO, optional ALLOWED_ORIGIN, FEEDBACK_NOTIFY_EMAIL
 *
 * ALLOWED_ORIGIN lists the sites that may send feedback, separated by commas. It replaces the
 * defaults (https://mikdash.app and the transitional host), so a preview host or local
 * development must be listed here together with the main site. `*` is not accepted.
 *
 * No dependencies. The few Cloudflare types that are used are declared here, so
 * that the file type-checks without extra packages.
 */

import { decodeScreenshot, parseConsoleLogs } from './feedbackAttachments';
import { accountErrorText } from '../src/ui/accountShared';
import { handleAccountAndDataApi, hasGoogle, isAccountOrDataPath } from './accountApi';
import { handleVisitorAnalytics } from './visitorAnalytics';
import { withNativeClients } from './nativeAuth';
import { seoResponse } from './seoPages';
import {
  ADMIN_HTML_PATH,
  ADMIN_PATH,
  ADMIN_SLASH_PATH,
  handleAdminUsersApi,
  isAdminApiPath,
  isAdminPagePath,
  recordFeedbackContact,
  updateFeedbackPublicIssue,
} from './adminApi';
import {
  canonicalEmail,
  contactRepo,
  FEEDBACK_CATEGORIES as CATEGORIES,
  feedbackExcerpt,
  FORM_HEADINGS,
  GITHUB_USER_AGENT,
  repoName,
  type FeedbackCategory as Category,
  type FeedbackGitHubConfig,
} from './feedbackGithub';
import {
  isEmailConfigured,
  sendAdminFeedbackReplyEmail,
  sendFeedbackNotificationEmail,
  sendGoogleLinkNotification,
  sendPasswordResetEmail,
  sendVerificationEmail,
  type SendEmailBinding,
} from './emailService';

export interface D1ResultMeta {
  duration?: number;
  size_after?: number;
  rows_read?: number;
  rows_written?: number;
  last_row_id?: number;
  changes?: number;
  changed_db?: boolean;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1ResultMeta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName: string): Promise<T | null>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

/** Keeps the Worker running for work that outlasts the response. */
export interface Background {
  waitUntil(task: Promise<void>): void;
}

export interface Env {
  ANALYTICS?: { writeDataPoint(point: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void };
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB?: D1Database;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  PRIVATE_GITHUB_TOKEN?: string;
  PRIVATE_GITHUB_REPO?: string;
  ALLOWED_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  REVIEW_ADMIN_EMAILS?: string;
  REVIEW_ADMIN_PASSWORD?: string;
  REVIEW_LANG_ASSIGNMENTS?: string;
  REVIEW_PR_TOKEN?: string;
  REVIEW_DEV_EMAIL?: string;
  REVIEW_DEV_ADMIN?: string;
  REVIEW_DEV_LANGS?: string;
  EMAIL?: SendEmailBinding;
  EMAIL_FROM?: string;
  EMAIL_FROM_NAME?: string;
  FEEDBACK_NOTIFY_EMAIL?: string;
  ENVIRONMENT?: string;
}

export const REVIEW_LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'] as const;
const ORDERED_REVIEW_LANGS: readonly ReviewLang[] = ['he', 'yi', 'fr', 'ru', 'es', 'en'];
export type ReviewLang = (typeof REVIEW_LANGS)[number];

const REVIEW_LANG_NAMES: Readonly<Record<ReviewLang, string>> = {
  en: 'English',
  he: 'Hebrew',
  yi: 'Yiddish',
  fr: 'French',
  ru: 'Russian',
  es: 'Spanish',
};

export const REVIEW_SECTIONS = [
  'messages',
  'sourceCategories',
  'eras',
  'shittahZones',
  'shittahPresets',
  'shittahControls',
  'stories',
  'festivals',
  'guidedTours',
  'playthroughs',
  'korbanos',
  'pois',
  'chapters',
  'sources',
  'inApp',
] as const;
export type ReviewSection = (typeof REVIEW_SECTIONS)[number];

export type AuthProvider = 'password' | 'google_oidc' | 'local_dev';

export interface BaseIdentity {
  sub: string;
  email: string;
  name: string;
  authProvider: AuthProvider;
  mustChangePassword: boolean;
  emailVerified: boolean;
}

export interface ReviewerIdentity extends BaseIdentity {
  isAdmin: boolean;
  allowedLangs: ReviewLang[];
}

export type ApprovalStatus = 'pending' | 'approved' | 'partial' | 'rejected';

export interface ReviewDecision {
  status: Exclude<ApprovalStatus, 'pending'>;
  decidedBy: string;
  decidedAt: string;
  comment: string;
  itemDecisions: Record<string, 'approved' | 'rejected'>;
}

export interface ReviewSuggestionItem {
  section: ReviewSection;
  key: string;
  currentText: string;
  suggestedText: string;
  englishText: string;
  note: string;
}

export interface ReviewSubmission {
  lang: ReviewLang;
  summary: string;
  items: ReviewSuggestionItem[];
}

export interface StoredReviewBatch {
  id: number;
  state: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  lang: ReviewLang;
  summary: string;
  reviewer: string;
  approvalStatus: ApprovalStatus;
  decision?: ReviewDecision;
  items: ReviewSuggestionItem[];
}

export interface ManagedReviewerEntry {
  email: string;
  langs: ReviewLang[];
  managedLangs: ReviewLang[];
  envLangs: ReviewLang[];
}

export interface ReviewValidationIssue {
  code:
    | 'empty'
    | 'too_long'
    | 'unchanged'
    | 'placeholder_mismatch'
    | 'hebrew_contains_latin'
    | 'non_reverent_divine_name'
    | 'forbidden_reference';
  message: string;
}

interface Context {
  shareUrl?: string;
  era?: string;
  eraId?: string;
  location?: string;
  cameraAmos?: string;
  cameraMeters?: string;
  navigationMode?: string;
  activeActivity?: string;
  lighting?: string;
  amahStandard?: string;
  shittahSummary?: string;
  shittahParam?: string;
  sequenceSummary?: string;
  overlays?: string;
  quality?: string;
  lang?: string;
  sourceId?: string;
  sourceTitle?: string;
  appVersion?: string;
  device?: string;
  renderer?: string;
  browser?: string;
  userAgent?: string;
  screen?: string;
  viewport?: string;
  pageUrl?: string;
  timestamp?: string;
}

interface Report {
  title: string;
  details: string;
  category: Category;
  torahSource: string;
  /** Optional submitter details — routed ONLY to PRIVATE_GITHUB_REPO, never to the public issue. */
  name: string;
  email: string;
  context: Context;
}

const DEFAULT_REPO = 'Moriah-Studios/third-beis-hamikdash-3d';
const FEEDBACK_PATH = '/api/feedback';
const DEFAULT_FEEDBACK_NOTIFY_EMAIL = 'info@mikdash.app';
const DEFAULT_ORIGIN = 'https://mikdash.app';
const LEGACY_ORIGIN = 'https://mikdash.farbreng.org';

const LIMITS = { title: 200, minTitle: 3, details: 4000, torahSource: 400, name: 120, email: 254, field: 400, link: 1500 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** `maxDegraded` applies when the edge cache fails and only the memory of this instance can count. */
const RATE_LIMIT = { max: 6, maxDegraded: 2, windowSeconds: 600 };
const MAX_BODY_BYTES = 32 * 1024;
/**
 * After D1 come the public issue, its link in D1, and then the private note together with the emails. The form gives up after 15
 * seconds (`SEND_TIMEOUT_MS` in `feedbackModal.ts`) and the visitor would send a saved report again, so these waits add up to 8.
 */
const GITHUB_TIMEOUT_MS = 3_500;
const LINK_TIMEOUT_MS = 1_000;
const EMAIL_TIMEOUT_MS = 3_500;

const AUTH_PREFIX = '/auth/';
const AUTH_LOGIN_PATH = '/auth/login';
const AUTH_REGISTER_PATH = '/auth/register';
const AUTH_INVITE_ACCEPT_PATH = '/auth/invite/accept';
const AUTH_PASSWORD_PATH = '/auth/password';
const AUTH_VERIFY_EMAIL_PATH = '/auth/verify-email';
const AUTH_VERIFY_EMAIL_RESEND_PATH = '/auth/verify-email/resend';
const AUTH_FORGOT_PASSWORD_PATH = '/auth/forgot-password';
const AUTH_RESET_PASSWORD_PATH = '/auth/reset-password';
const AUTH_UNSUBSCRIBE_PATH = '/auth/unsubscribe';
const AUTH_GOOGLE_LOGIN_PATH = '/auth/google/login';
const AUTH_GOOGLE_CALLBACK_PATH = '/auth/google/callback';
const AUTH_LOGOUT_PATH = '/auth/logout';
const AUTH_ME_PATH = '/auth/me';
const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_PASSWORD_TTL_MS = 30 * 60 * 1000;
const EMAIL_SEND_IP_RATE_LIMIT = { max: 10, maxDegraded: 5, windowSeconds: 900 };
const EMAIL_SEND_ADDR_RATE_LIMIT = { max: 3, maxDegraded: 2, windowSeconds: 900 };
const VERIFY_RESEND_RATE_LIMIT = { max: 3, maxDegraded: 2, windowSeconds: 3600 };
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_CERTS_TTL_MS = 10 * 60 * 1000;
const OAUTH_TX_TTL_SECONDS = 600;
const SESSION_TTL_SECONDS = 7 * 24 * 3600;
/** How much later than a session its account may seem to begin: the clocks of the Worker and of D1 differ a little. */
const SESSION_BEFORE_ACCOUNT_SECONDS = 2;
const MIN_SESSION_SECRET_LEN = 32;
const PBKDF2_ITERATIONS = 100_000;
const MIN_PASSWORD_LEN = 10;
const MAX_PASSWORD_LEN = 128;
const MAX_AUTH_BODY_BYTES = 8 * 1024;
const DUMMY_PASSWORD_HASH = `pbkdf2_sha256$${PBKDF2_ITERATIONS}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;
const LOGIN_IP_RATE_LIMIT = { max: 30, maxDegraded: 15, windowSeconds: 900 };
const LOGIN_PAIR_RATE_LIMIT = { max: 10, maxDegraded: 5, windowSeconds: 900 };
const REGISTER_RATE_LIMIT = { max: 5, maxDegraded: 3, windowSeconds: 3600 };
const ACCOUNT_LOCKOUT_THRESHOLD = 5;
const ACCOUNT_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const AUTO_APPLICABLE_SECTIONS: ReadonlySet<ReviewSection> = new Set([
  'messages', 'sourceCategories', 'stories', 'festivals', 'guidedTours', 'korbanos',
  'eras', 'shittahZones', 'shittahPresets', 'playthroughs', 'shittahControls',
]);
type PrDispatchStatus = 'not_applicable' | 'dispatched' | 'manual_required' | 'too_large' | 'not_configured' | 'failed';
const COMMON_WEAK_PASSWORDS: ReadonlySet<string> = new Set([
  '1234567890', '0123456789', 'password123', 'password1234', 'qwerty12345',
  'qwertyuiop', 'letmein123', 'welcome123', 'admin12345', 'changeme123',
  'iloveyou12', 'passw0rd123', 'mikdash123', 'thirdtemple', 'beishamikdash',
  'jerusalem123', '123456789a', 'abcdefghij',
]);

const TRANSLATE_PATH = '/translate';
const TRANSLATE_SLASH_PATH = '/translate/';
const TRANSLATE_HTML_PATH = '/translate.html';
const TRANSLATE_API_PREFIX = '/translate/api/';
const TRANSLATE_ME_PATH = '/translate/api/me';
const TRANSLATE_SUGGESTIONS_PATH = '/translate/api/suggestions';
const TRANSLATE_DECISION_RE = /^\/translate\/api\/suggestions\/(\d+)\/decision$/;
const TRANSLATE_REVIEWERS_PATH = '/translate/api/reviewers';
const TRANSLATE_REVIEWERS_INVITE_PATH = '/translate/api/reviewers/invite';
const REVIEW_KEY_RE = /^[A-Za-z0-9_.:-]{1,160}$/;
const MAX_REVIEW_BODY_BYTES = 128 * 1024;
const MAX_REVIEW_ITEMS = 50;
const MAX_REVIEW_TEXT = 4000;
const MAX_REVIEW_SUMMARY = 400;
const MAX_REVIEW_NOTE = 600;
const MAX_DECISION_COMMENT = 600;
const MAX_WORKFLOW_B64_CHARS = 40_000;
const REVIEW_RATE_LIMIT = { max: 30, maxDegraded: 10, windowSeconds: 600 };
const CLOCK_SKEW_SECONDS = 60;
const D1_ID_CHUNK_SIZE = 80;
const MAX_SUGGESTION_BATCHES = 200;
const MAX_AVATAR_URL_LEN = 500;

const fromCodes = (...codes: number[]): string => String.fromCharCode(...codes);
const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  new RegExp(fromCodes(115, 101, 102, 97, 114, 105, 97), 'i'),
  new RegExp(fromCodes(115, 101, 112, 116, 117, 97, 103, 105, 110, 116), 'i'),
  new RegExp(`(?:10|ten)[\\s-]+steps?[^.!?]{0,24}\\bulam\\b`, 'i'),
  new RegExp(fromCodes(117, 108, 97, 109, 95, 115, 116, 101, 112, 115, 95, 49, 48), 'i'),
  new RegExp(fromCodes(109, 105, 107, 100, 97, 115, 104, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 111, 114, 103), 'i'),
  new RegExp(fromCodes(111, 114, 103, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 109, 105, 107, 100, 97, 115, 104), 'i'),
  /\u05d4\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05d9\u05d5\u05d5\u05e0\u05d9|\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05e9\u05d1\u05e2\u05d9\u05dd/,
  /(?:\u05e2\u05e9\u05e8|\u05e2\u05e9\u05e8\u05ea)\s+(?:\u05de\u05e2\u05dc\u05d5\u05ea|\u05de\u05d3\u05e8\u05d2\u05d5\u05ea)\s+(?:\u05d4?\u05d0\u05d5\u05dc\u05dd|\u05e9\u05dc\s+\u05d4\u05d0\u05d5\u05dc\u05dd)/,
];
const NON_REVERENT_HE_RE = /\u05de\u05d9\u05d4\u05d5\u05d4|\u05d0\u05dc\u05d5\u05d4|\u05d0\u05dc\u05d4\u05d9\u05dd|\u05dc\u05d0\u05d3\u05e0\u05d9\u05e0\u05d5|\u05d0\u05dc\u05e7(?!\u05e0\u05d4)/;
const NON_REVERENT_YI_RE = new RegExp(
  `${NON_REVERENT_HE_RE.source}|(?<![\\u05d0-\\u05ea])\\u05d2\\u05d0\\u05b8?\\u05d8\\u05e1?(?![\\u05d0-\\u05ea])`,
);
const NON_REVERENT_EN_RE = /\bGod\b/;
const NON_REVERENT_FR_RE = /\bDieu\b/i;
const NON_REVERENT_ES_RE = /\bDios\b/i;
const NON_REVERENT_RU_RE = /(?<![А-Яа-яЁё])Бог(?:а|у|ом|е)?(?![А-Яа-яЁё])/iu;
const PLACEHOLDER_RE = /\{\d+\}/g;

class Rejected extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const site = {
  async fetch(request: Request, env: Env, ctx?: Background): Promise<Response> {
    const url = new URL(request.url);
    // Existing registrations still need a same-origin script update.
    if (
      url.hostname.toLowerCase() === 'mikdash.farbreng.org' &&
      (request.method === 'GET' || request.method === 'HEAD') &&
      !(request.method === 'GET' && url.pathname === '/sw.js')
    ) {
      // Assign the pathname directly so a leading "//" cannot change the hostname.
      const target = new URL('https://mikdash.app');
      target.pathname = url.pathname;
      target.search = url.search;
      return new Response(null, {
        status: 301,
        statusText: 'Moved Permanently',
        headers: {
          Location: target.toString(),
          'Cache-Control': 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    const landingPage = seoResponse(request, url);
    if (landingPage) return landingPage;
    if (url.pathname.startsWith(AUTH_PREFIX)) {
      return handleAuthRoute(request, env, url);
    }
    if (url.pathname === TRANSLATE_PATH || url.pathname === TRANSLATE_SLASH_PATH || url.pathname === TRANSLATE_HTML_PATH) {
      return handleTranslatePage(request, env, url);
    }
    if (url.pathname.startsWith(TRANSLATE_API_PREFIX)) {
      return handleTranslateApi(request, env, url);
    }
    if (isAdminPagePath(url.pathname)) {
      return handleAdminPage(request, env, url);
    }
    if (isAdminApiPath(url.pathname)) {
      return handleAdminUsersApi(request, env.DB, url, {
        authenticateAdmin: (req, u) => authenticateReviewer(req, env, u),
        withinNamedRateLimit,
        allowedOrigins: allowedOrigins(env),
        readBody,
        sendFeedbackReply: (opts) => sendAdminFeedbackReplyEmail(env, opts),
        isEmailConfigured: () => isEmailConfigured(env),
        feedbackGitHub: feedbackGitHub(env, url),
        json,
      });
    }
    if (isAccountOrDataPath(url.pathname)) {
      return handleAccountAndDataApi(request, env, url, {
        resolveRequestIdentity,
        allowedOrigins,
        withinNamedRateLimit,
        readBody,
        json,
        verifyPassword,
        signCookiePayload,
        cookieNames,
        buildCookieHeader,
        getSessionSecret,
        sessionTtlSeconds: SESSION_TTL_SECONDS,
        forbiddenPatterns: FORBIDDEN_PATTERNS,
        nonReverentEnRe: NON_REVERENT_EN_RE,
        nonReverentHeRe: NON_REVERENT_HE_RE,
      });
    }
    if (url.pathname !== FEEDBACK_PATH) return env.ASSETS.fetch(request);

    const origins = allowedOrigins(env);
    const origin = request.headers.get('Origin');
    // Browsers send Origin with every POST, also from the same site.
    const originOk = origin !== null && origins.has(origin);
    const cors = corsHeaders(originOk ? origin : null);
    if (request.method === 'OPTIONS') return new Response(null, { status: originOk ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, { ...cors, Allow: 'POST, OPTIONS' });

    if (!originOk) return json({ ok: false, error: 'origin_not_allowed' }, 403, cors);

    try {
      return json(await handleFeedback(request, env, url, origins, ctx), 200, cors);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, cors);
      console.error('feedback: unexpected error', error);
      return json({ ok: false, error: 'server_error' }, 500, cors);
    }
  },
};

/** True when served on the staging Worker, staging.mikdash.app, or a *.workers.dev preview host. */
function isStagingOrPreviewHost(url: URL, env: Env): boolean {
  if ((env.ENVIRONMENT ?? '').trim().toLowerCase() === 'staging') return true;
  const host = url.hostname.toLowerCase();
  return host === 'staging.mikdash.app' || host.endsWith('.workers.dev');
}

function withStagingNoIndex(response: Response): Response {
  if (response.headers.has('X-Robots-Tag')) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** Requests of the Android, iOS and desktop apps go through `nativeAuth.ts` first. */
export default {
  async fetch(request: Request, env: Env, ctx?: Background): Promise<Response> {
    const url = new URL(request.url);
    const stagingHost = isStagingOrPreviewHost(url, env);
    if (stagingHost && url.pathname === '/robots.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(request.method === 'HEAD' ? null : 'User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    // Anonymous counters bypass all account, native auth and feedback handling.
    if (url.pathname === '/api/t') return handleVisitorAnalytics(request, env, readBody, ctx);
    const res = await withNativeClients(request, env, (inner) => site.fetch(inner, env, ctx), {
      json,
      readBody,
      getSessionSecret,
      signCookiePayload,
      verifyCookiePayload,
      cookieNames,
      readCookie,
      buildCookieHeader,
      randomBase64Url,
      sha256Base64Url,
      constantTimeEqual,
      withinNamedRateLimit,
      sessionTtlSeconds: SESSION_TTL_SECONDS,
    });
    return stagingHost ? withStagingNoIndex(res) : res;
  },
};

async function handleFeedback(
  request: Request,
  env: Env,
  url: URL,
  origins: ReadonlySet<string>,
  ctx: Background | undefined,
): Promise<{ ok: true; contactDelivered?: boolean; attachmentsDelivered?: boolean }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  // Count malformed attempts too, before parsing potentially large, encoded images.
  if (!(await withinRateLimit(request))) throw new Rejected(429, 'rate_limited');
  const raw = await readBody(request, 600 * 1024);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  if (!isRecord(input)) throw new Rejected(400, 'invalid_body');

  // Honeypot: people never see this field. A bot that fills it is told that all went well.
  if (typeof input.website === 'string' && input.website.trim() !== '') return { ok: true };

  const report = parseReport(input, origins);
  // Keep attachments out of Report entirely, including the private contact mirror and notifications.
  const consoleLogs = parseConsoleLogs(input.consoleLogs);
  if (consoleLogs === null) throw new Rejected(400, 'invalid_console_logs');
  let screenshotMime: string | null = null;
  let screenshotData: Uint8Array<ArrayBuffer> | null = null;
  if (input.screenshot !== undefined) {
    const shot = input.screenshot;
    if (!isRecord(shot) || typeof shot.mime !== 'string' || typeof shot.data !== 'string') {
      throw new Rejected(400, 'invalid_screenshot');
    }
    const decoded = decodeScreenshot(shot.mime, shot.data);
    if (typeof decoded === 'string') throw new Rejected(decoded === 'screenshot_too_large' ? 413 : 400, decoded);
    screenshotMime = shot.mime;
    screenshotData = decoded;
  }

  if (!env.DB && !env.GITHUB_TOKEN) throw new Rejected(503, 'not_configured');

  // Resolve signed-in session (if any) so logged-in users' account emails are recorded privately for /admin.
  let signedInIdentity: Awaited<ReturnType<typeof resolveRequestIdentity>> = null;
  let unconfirmed: { userId: number; email: string; name: string; sessionVersion: number | null } | null = null;
  try {
    // Without D1, a cookie from before `uid` names only an address, which a deleted account and a later one can share. A sync could
    // not tell whose details to leave out, so such a report has only what the sender typed. The same goes for the cookie below.
    const identity = await resolveRequestIdentity(request, env, url);
    if (identity?.userId || identity?.authProvider === 'local_dev') signedInIdentity = identity;
  } catch {
    // D1 did not answer. The cookie is signed, so it still tells whose report this is. The private note must name the account: only
    // then does a later sync leave the details out if that account is deleted. A session that D1 refuses does not get here.
    const session = await readSessionCookie(request, env, url);
    if (session?.userId) unconfirmed = { ...session, userId: session.userId };
  }

  // Record ALL feedback submissions (with or without email, anonymous or signed-in) into D1 for the /admin console,
  // before GitHub is asked, so that no trouble there can lose a report.
  // Personal info (name, email, signed-in account email) is NEVER included in the public GitHub issue.
  const contactRequested = Boolean(report.name || report.email);
  const sender = signedInIdentity ?? unconfirmed;
  const account = { id: sender?.userId ?? null, email: canonicalEmail(sender?.email ?? '') };
  const effectiveName = report.name || sender?.name || '';
  const effectiveEmail = report.email || account.email;
  let saved: { saved: boolean; id: number | null } = { saved: false, id: null };
  if (env.DB) {
    saved = await recordFeedbackContact(env.DB, {
      // From the session check. If the account is deleted before this write, D1 refuses the record, so that no contact details of an
      // erased person are saved. GitHub then has the report, and the private note names the account, so a sync leaves them out too.
      userId: signedInIdentity?.userId ?? null,
      ...(unconfirmed ? { unconfirmed } : {}),
      screenshotMime, screenshotData, consoleLogs,
      name: effectiveName,
      email: effectiveEmail,
      accountEmail: account.email,
      category: report.category,
      title: report.title,
      excerpt: feedbackExcerpt(report.details, report.torahSource),
      publicIssueNumber: null,
      publicIssueUrl: '',
      sourceId: report.context.sourceId || '',
      era: report.context.era || report.context.eraId || '',
      pageUrl: report.context.pageUrl || report.context.shareUrl || '',
    });
  }
  const attachmentsDelivered = saved.saved;
  let contactDelivered: boolean | undefined = contactRequested ? saved.saved : undefined;

  // The report can no longer get lost, so the visitor does not have to wait for GitHub and the emails. Without `ctx` (in tests) the
  // rest is awaited, with the same limits. Without a record in D1, the visitor may see success only when GitHub has the report.
  const delivery = deliverFeedback(env, url, ctx, saved, { ...report, name: effectiveName, email: effectiveEmail }, account);
  if (saved.saved && ctx) {
    ctx.waitUntil(delivery.then(() => undefined, (error) => console.error('feedback: delivery failed', error)));
  } else {
    const { filed, contact } = await delivery;
    if (!saved.saved && !filed) throw new Rejected(502, 'upstream_failed');
    contactDelivered ||= contact;
  }

  return {
    ok: true,
    ...(contactRequested ? { contactDelivered } : {}),
    ...(screenshotData || consoleLogs ? { attachmentsDelivered } : {}),
  };
}

/** What `work` gives, or `late` after `ms`. Work that takes longer goes on in the background where the platform allows that. */
async function within<T>(ms: number, work: Promise<T>, late: T, ctx: Background | undefined): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<T>((done) => {
    timer = setTimeout(() => {
      console.error(`feedback: a step took longer than ${ms} ms`);
      ctx?.waitUntil(work.then(() => undefined, () => undefined));
      done(late);
    }, ms);
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Files the public issue, then the private note and the emails, which name that issue, at the same time. No step here can take
 * longer than its limit, so all of it ends well before the form gives up.
 *
 * `report` has the contact details of the sender. The public issue must not: `markdown()` leaves them out.
 */
async function deliverFeedback(
  env: Env,
  url: URL,
  ctx: Background | undefined,
  saved: { saved: boolean; id: number | null },
  report: Report,
  account: ReportAccount,
): Promise<{ filed: boolean; contact: boolean }> {
  const meta = CATEGORIES[report.category];
  const github = feedbackGitHub(env, url);
  const issue = env.GITHUB_TOKEN ? await filePublicIssue(github.repo, env.GITHUB_TOKEN, report) : null;
  if (!saved.saved && !issue) return { filed: false, contact: false };
  const publicNumber = issue?.number;
  const publicUrl = issue?.url ?? '';
  if (env.DB && saved.id !== null && publicNumber !== undefined) {
    await within(LINK_TIMEOUT_MS, updateFeedbackPublicIssue(env.DB, saved.id, publicNumber, publicUrl), false, ctx);
  }

  const notes = [
    ...(env.GITHUB_TOKEN && !issue
      ? [`GitHub did not take the public issue for this report, so it is only in the Admin Console. Check that GITHUB_TOKEN may write issues in ${github.repo}.`]
      : []),
    ...(env.DB && !saved.saved
      ? ['This report could not be saved in the database, so the Admin Console does not show it yet. "Sync GitHub" there adds its public part.']
      : []),
  ];
  // One email each, so that nobody sees the address of another, and one that fails does not stop the rest.
  const emails = feedbackRecipients(env).map((to) => within(EMAIL_TIMEOUT_MS, sendFeedbackNotificationEmail(env, {
    to,
    categoryBadge: meta.badge,
    categoryPrefix: meta.prefix,
    title: report.title,
    details: report.details,
    torahSource: report.torahSource,
    senderName: report.name,
    senderEmail: report.email,
    accountEmail: account.email,
    publicIssueNumber: publicNumber,
    publicIssueUrl: publicUrl,
    era: report.context.era || report.context.eraId || '',
    location: report.context.location || '',
    sourceId: report.context.sourceId || '',
    sourceTitle: report.context.sourceTitle || '',
    pageUrl: report.context.pageUrl || '',
    shareUrl: report.context.shareUrl || '',
    adminUrl: `${url.origin}${ADMIN_PATH}?tab=feedback`,
    notes,
  }).then(({ sent }) => sent), false, ctx));
  const results = await Promise.allSettled([
    filePrivateNote(contactRepo(github), report, account, { number: publicNumber, url: publicUrl }),
    ...emails,
  ]);
  return { filed: issue !== null, contact: results.some((result) => result.status === 'fulfilled' && result.value) };
}

/** Sends the contact details, if there are any, to the private repository. False when they did not get there. */
async function filePrivateNote(
  to: ReturnType<typeof contactRepo>,
  report: Report,
  account: ReportAccount,
  publicIssue: { number?: number; url: string },
): Promise<boolean> {
  if (!report.name && !report.email) return false;
  if (to.repo === undefined) {
    if (to.problem) console.error('feedback: no private note.', to.problem);
    return false;
  }
  try {
    const answer = await postIssue(to.repo, to.token, {
      title: `[Contact] ${publicIssue.number ? `#${publicIssue.number}: ` : ''}${report.title}`,
      body: privateMarkdown(report, account, publicIssue),
      labels: ['private-contact', CATEGORIES[report.category].label],
    });
    if (answer.status === 201) return true;
    console.error('feedback: private contact delivery answered', answer.status, (await answer.text().catch(() => '')).slice(0, 500));
  } catch (error) {
    console.error('feedback: private contact delivery failed', error);
  }
  return false;
}

/**
 * Everybody who gets an email about new feedback, each address once: those in FEEDBACK_NOTIFY_EMAIL (separated by commas or
 * semicolons) and those in REVIEW_ADMIN_EMAILS. `off` stops all of them.
 *
 * These emails contain the sender's name and address, so they go only to people who may open `/admin`, which REVIEW_ADMIN_EMAILS
 * decides. `users.role` in D1 is a copy that a former administrator can still have, so it must not be used here.
 */
function feedbackRecipients(env: Env): string[] {
  const listed = (env.FEEDBACK_NOTIFY_EMAIL ?? DEFAULT_FEEDBACK_NOTIFY_EMAIL).trim();
  if (/^(off|none|false|disabled)$/i.test(listed)) return [];
  return [...new Set([...parseAdminEmails(listed.replace(/;/g, ',')), ...parseAdminEmails(env.REVIEW_ADMIN_EMAILS)])];
}

/** Where feedback goes on GitHub, and where `/admin` reads it back from. The private repository goes through `contactRepo`. */
function feedbackGitHub(env: Env, url: URL): FeedbackGitHubConfig {
  return {
    repo: repoName(env.GITHUB_REPO) ?? DEFAULT_REPO,
    token: env.GITHUB_TOKEN,
    privateRepo: env.PRIVATE_GITHUB_REPO,
    privateToken: env.PRIVATE_GITHUB_TOKEN?.trim() || env.GITHUB_TOKEN,
    isStaging: isStagingOrPreviewHost(url, env),
    siteOrigins: new Set([DEFAULT_ORIGIN, LEGACY_ORIGIN, ...allowedOrigins(env)]),
  };
}

function postIssue(repo: string, token: string, issue: { title: string; body: string; labels: string[] }): Promise<Response> {
  return fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': GITHUB_USER_AGENT,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(issue),
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  });
}

/** The public issue for a report, or null (with the reason in the log) when GitHub did not take it. */
async function filePublicIssue(repo: string, token: string, report: Report): Promise<{ number?: number; url: string } | null> {
  const meta = CATEGORIES[report.category];
  let upstream: Response;
  try {
    upstream = await postIssue(repo, token, { title: `[${meta.prefix}] ${report.title}`, body: markdown(report), labels: [meta.label] });
  } catch (error) {
    console.error('feedback: upstream request failed', error);
    return null;
  }
  if (upstream.status !== 201) {
    console.error('feedback: upstream answered', upstream.status, (await upstream.text().catch(() => '')).slice(0, 500));
    return null;
  }
  // The issue exists even if this answer cannot be read.
  const created = (await upstream.json().catch(() => null)) as { number?: unknown; html_url?: unknown } | null;
  return {
    ...(typeof created?.number === 'number' ? { number: created.number } : {}),
    url: typeof created?.html_url === 'string' ? created.html_url : '',
  };
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/** The body as text. A declared or real size over the limit is refused without reading the rest. */
async function readBody(request: Request, maxBytes: number = MAX_BODY_BYTES): Promise<string> {
  if (Number(request.headers.get('Content-Length') ?? 0) > maxBytes) throw new Rejected(413, 'too_large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Rejected(413, 'too_large');
    }
    text += decoder.decode(value, { stream: true });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Text without control characters and with plain line ends. */
function clean(value: unknown): string {
  return typeof value === 'string'
    ? value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
    : '';
}

function oneLine(value: unknown, max: number): string {
  return clean(value).replace(/\s+/g, ' ').slice(0, max);
}

function parseReport(input: Record<string, unknown>, origins: ReadonlySet<string>): Report {
  const title = oneLine(input.title, LIMITS.title + 1);
  if (title.length < LIMITS.minTitle || title.length > LIMITS.title) throw new Rejected(400, 'invalid_title');

  const details = clean(input.details);
  if (details.length > LIMITS.details) throw new Rejected(400, 'invalid_details');

  const category = input.category;
  if (typeof category !== 'string' || !Object.hasOwn(CATEGORIES, category)) throw new Rejected(400, 'invalid_category');

  const torahSource = oneLine(input.torahSource, LIMITS.torahSource + 1);
  if (torahSource.length > LIMITS.torahSource) throw new Rejected(400, 'invalid_source');

  const name = oneLine(input.name, LIMITS.name + 1);
  if (name.length > LIMITS.name) throw new Rejected(400, 'invalid_name');

  const email = canonicalEmail(oneLine(input.email, Infinity));
  if (email && (email.length > LIMITS.email || !EMAIL_RE.test(email))) throw new Rejected(400, 'invalid_email');

  const c = isRecord(input.context) ? input.context : {};
  const context: Context = {
    shareUrl: siteLink(c.shareUrl, origins),
    era: oneLine(c.era, LIMITS.field),
    eraId: oneLine(c.eraId, 64),
    location: oneLine(c.location, LIMITS.field),
    cameraAmos: oneLine(c.cameraAmos, LIMITS.field),
    cameraMeters: oneLine(c.cameraMeters, LIMITS.field),
    navigationMode: oneLine(c.navigationMode, 120),
    activeActivity: oneLine(c.activeActivity, LIMITS.field),
    lighting: oneLine(c.lighting, 160),
    amahStandard: oneLine(c.amahStandard, 80),
    shittahSummary: oneLine(c.shittahSummary, LIMITS.field),
    shittahParam: oneLine(c.shittahParam, LIMITS.field),
    sequenceSummary: oneLine(c.sequenceSummary, LIMITS.field),
    overlays: oneLine(c.overlays, LIMITS.field),
    quality: oneLine(c.quality, LIMITS.field),
    lang: isReviewLang(c.lang) ? c.lang : '',
    sourceId: oneLine(c.sourceId, 120),
    sourceTitle: oneLine(c.sourceTitle, LIMITS.field),
    appVersion: oneLine(c.appVersion, 64),
    device: oneLine(c.device, LIMITS.field),
    renderer: oneLine(c.renderer, LIMITS.field),
    browser: oneLine(c.browser, 120),
    userAgent: oneLine(c.userAgent, 260),
    screen: oneLine(c.screen, 48),
    viewport: oneLine(c.viewport, 40),
    pageUrl: siteLink(c.pageUrl, origins),
    timestamp: oneLine(c.timestamp, 40),
  };
  return { title, details, category: category as Category, torahSource, name, email, context };
}

/** Only a link to this site is kept, so that the issue never sends a reader to another host. */
function siteLink(value: unknown, origins: ReadonlySet<string>): string {
  try {
    const url = new URL(oneLine(value, LIMITS.link));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (url.origin !== DEFAULT_ORIGIN && !origins.has(url.origin)) return '';
    url.username = '';
    url.password = '';
    // As the issue shows it, so that the record and the issue have the same address.
    return linkTarget(url.href);
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Issue text
// ---------------------------------------------------------------------------

/** A link address without the characters that could end the Markdown link early. */
const linkTarget = (url: string): string =>
  url.replace(/[()[\]<>`\\\s]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);

/** Inline code that shows the text exactly and cannot be broken out of: the marks around it are longer than any row of backticks in it. */
const code = (text: string): string => {
  const marks = '`'.repeat(1 + Math.max(0, ...(text.match(/`+/g) ?? []).map((row) => row.length)));
  return /^`|`$/.test(text) ? `${marks} ${text} ${marks}` : `${marks}${text}${marks}`;
};

/**
 * Visitor text that keeps its words but cannot act on GitHub: no raw HTML and no notifications.
 * An entity such as `&#64;` is escaped too, because GitHub would turn `&#64;name` into a mention.
 * Any other `&` stays, so that the links that a visitor pastes keep working.
 */
const plain = (text: string): string =>
  text.replace(/&(?=#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/@/g, '@\u200B');

/** Longer text: the visitor's own Markdown stays, without embedded images and without the headings that the form itself writes. */
const inert = (text: string): string => plain(text).replace(/!\[/g, '!\\[')
  .replace(/^### .*$/gm, (line) => (FORM_HEADINGS.includes(line.trimEnd()) ? `\\${line}` : line));

/** One line inside our own Markdown: a backtick, bracket or backslash may not undo what is around it, and it is never a heading. */
const inertLine = (text: string): string => plain(text.replace(/[\\[\]`]|^#/g, '\\$&'));

/** `parseFeedbackIssue` and `parsePrivateContact` in `feedbackGithub.ts` read these two layouts back. */
function markdown(report: Report): string {
  const { context: c } = report;
  const lines: string[] = [
    `**${CATEGORIES[report.category].badge}**`,
    '',
    '### Description',
    inert(report.details) || '_No description was written._',
  ];
  if (report.torahSource) lines.push('', '### Torah Source (Mareh Makom)', inertLine(report.torahSource));

  const rows: [string, string | undefined][] = [
    ['Era', c.era ? `${inertLine(c.era)}${c.eraId ? ` (${code(c.eraId)})` : ''}` : (c.eraId ? code(c.eraId) : '')],
    ['Location', inertLine(c.location ?? '')],
    ['Camera (amos)', c.cameraAmos ? code(c.cameraAmos) : ''],
    ['Camera (meters)', c.cameraMeters ? code(c.cameraMeters) : ''],
    ['Navigation mode', inertLine(c.navigationMode ?? '')],
    ['Active experience', inertLine(c.activeActivity ?? '')],
    ['Time & lighting', inertLine(c.lighting ?? '')],
    ['Amah standard', inertLine(c.amahStandard ?? '')],
    ['Shittah', inertLine(c.shittahSummary ?? '')],
    ['Shittah query', c.shittahParam ? code(c.shittahParam) : ''],
    ['Sequence', inertLine(c.sequenceSummary ?? '')],
    ['Active overlays', c.overlays ? code(c.overlays) : ''],
    ['Quality', inertLine(c.quality ?? '')],
    ['Language', isReviewLang(c.lang) ? REVIEW_LANG_NAMES[c.lang] : ''],
    ['Selected detail', c.sourceId ? `${c.sourceTitle ? `${inertLine(c.sourceTitle)} ` : ''}(${code(c.sourceId)})` : ''],
    ['Page URL', c.pageUrl ? `[${inertLine(c.pageUrl)}](${linkTarget(c.pageUrl)})` : ''],
    ['Timestamp (UTC)', c.timestamp ? code(c.timestamp) : ''],
  ];
  const known = rows.filter(([, value]) => value);
  if (c.shareUrl || known.length) {
    lines.push('', '### 3D Context & Reproducibility');
    if (c.shareUrl) lines.push(`[Open this exact 3D view](${linkTarget(c.shareUrl)})`);
    for (const [label, value] of known) lines.push(`- **${label}:** ${value}`);
  }
  const envRows: [string, string | undefined][] = [
    ['App version', c.appVersion ? code(c.appVersion) : ''],
    ['Device', c.device ? code(c.device) : ''],
    ['Renderer', c.renderer ? code(c.renderer) : ''],
    ['Screen', c.screen ? code(c.screen) : ''],
    ['Viewport', c.viewport ? code(c.viewport) : ''],
    ['Browser', c.browser ? code(c.browser) : ''],
    ['User-Agent', c.userAgent ? code(c.userAgent) : ''],
  ];
  const knownEnv = envRows.filter(([, value]) => value);
  if (knownEnv.length) {
    lines.push('', '### Device & Version');
    for (const [label, value] of knownEnv) lines.push(`- **${label}:** ${value}`);
  }
  lines.push('', '---', '_Sent from the in-app feedback form._');
  return lines.join('\n');
}

/** The account that a report was sent with. The id is null for a sender who is not signed in, and for a cookie without one. */
interface ReportAccount {
  id: number | null;
  email: string;
}

/** Private owner-only note linking optional submitter contact details to the public issue. */
function privateMarkdown(report: Report, account: ReportAccount, publicIssue: { number?: number; url: string }): string {
  const lines: string[] = [
    `**${CATEGORIES[report.category].badge}**`,
    '',
    '### Private Submitter Details',
  ];
  if (report.name) lines.push(`- **Name:** ${inertLine(report.name)}`);
  if (report.email) lines.push(`- **Email:** ${code(report.email)}`);
  // The reply address can be another one. The id is what `erased_contact_hashes` knows after somebody deletes the account.
  if (account.email) lines.push(`- **Account:** ${code(account.email)}`);
  if (account.id !== null) lines.push(`- **Account ID:** ${code(String(account.id))}`);
  lines.push('', '### Linked Public Report');
  if (publicIssue.url) {
    lines.push(`- **Public issue:** [${publicIssue.number ? `#${publicIssue.number} — ` : ''}${inertLine(report.title)}](${publicIssue.url})`);
  } else {
    lines.push(`- **Title:** ${inertLine(report.title)}`);
  }
  if (report.details) {
    const excerpt = report.details.length > 600 ? `${report.details.slice(0, 600)}…` : report.details;
    lines.push('', '### Excerpt', inert(excerpt));
  }
  lines.push('', '---', '_Private contact record — never posted to the public repository._');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Rate limit: per client address. The edge cache is the store. The memory of this instance counts
// as well, so that a cache that fails, or that stores nothing, does not remove the limit.
// ---------------------------------------------------------------------------

const MEMORY_ENTRIES = 2000;
const memory = new Map<string, { count: number; until: number }>();

/** How many reports this instance has seen from the address in the current window, with this one. */
function countInMemory(ip: string): number {
  const now = Date.now();
  const entry = memory.get(ip);
  if (entry && entry.until > now) return ++entry.count;
  if (memory.size >= MEMORY_ENTRIES) {
    for (const [key, { until }] of memory) if (until <= now) memory.delete(key);
    const oldest = memory.keys().next().value;
    if (memory.size >= MEMORY_ENTRIES && oldest !== undefined) memory.delete(oldest);
  }
  memory.delete(ip);
  memory.set(ip, { count: 1, until: now + RATE_LIMIT.windowSeconds * 1000 });
  return 1;
}

async function withinRateLimit(request: Request): Promise<boolean> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const seen = countInMemory(ip);
  if (seen > RATE_LIMIT.max) return false;
  try {
    const cache = (caches as unknown as { default: Cache }).default;
    const key = new Request(`https://rate-limit.invalid/feedback/${encodeURIComponent(ip)}`);
    const hit = await cache.match(key);
    const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= RATE_LIMIT.max) return false;
    await cache.put(key, new Response(String(count + 1), {
      headers: { 'Cache-Control': `max-age=${RATE_LIMIT.windowSeconds}` },
    }));
    return true;
  } catch (error) {
    console.error('feedback: rate limit cache failed', error);
    return seen <= RATE_LIMIT.maxDegraded;
  }
}

// ---------------------------------------------------------------------------
// Origins and responses
// ---------------------------------------------------------------------------

/** The origins of ALLOWED_ORIGIN. Entries that are not a web origin (such as `*`) are ignored. */
function allowedOrigins(env: Env): ReadonlySet<string> {
  const origins = new Set<string>();
  for (const entry of (env.ALLOWED_ORIGIN ?? '').split(',')) {
    try {
      const url = new URL(entry.trim());
      if (url.protocol === 'https:' || url.protocol === 'http:') origins.add(url.origin);
    } catch {
      // Not an address.
    }
  }
  return origins.size ? origins : new Set([DEFAULT_ORIGIN, LEGACY_ORIGIN]);
}

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    // `public/_headers` covers the static files only, not the answers of this Worker.
    headers: {
      ...headers,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// ---------------------------------------------------------------------------
// Native Google OIDC Auth (`/auth/*`) & Language Review Workbench (`/translate`)
// ---------------------------------------------------------------------------

interface GoogleCertCacheEntry {
  keys: JsonWebKey[];
  fetchedAt: number;
}

let googleCertCache: GoogleCertCacheEntry | null = null;
const reviewRateMemory = new Map<string, { count: number; until: number }>();

export function clearGoogleCertCacheForTests(): void {
  googleCertCache = null;
}

function orderLangs(langs: Iterable<ReviewLang>): ReviewLang[] {
  const seen = new Set<ReviewLang>();
  for (const lang of langs) {
    if (isReviewLang(lang)) seen.add(lang);
  }
  return ORDERED_REVIEW_LANGS.filter((lang) => seen.has(lang));
}

export function parseAdminEmails(raw: string | undefined): Set<string> {
  const out = new Set<string>();
  for (const part of (raw ?? '').split(',')) {
    const email = part.trim().toLowerCase();
    if (email && EMAIL_RE.test(email)) out.add(email);
  }
  return out;
}

export function isAdminEmail(email: string, env: Env): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return parseAdminEmails(env.REVIEW_ADMIN_EMAILS).has(normalized);
}

export function parseStaticLangAssignments(raw: string | undefined): Map<string, Set<ReviewLang>> {
  const map = new Map<string, Set<ReviewLang>>();
  const add = (emailKey: string, lang: string): void => {
    const key = emailKey.trim().toLowerCase();
    const l = lang.trim().toLowerCase();
    if (!key || !isReviewLang(l)) return;
    if (key !== '*' && !EMAIL_RE.test(key)) return;
    const set = map.get(key) ?? new Set<ReviewLang>();
    set.add(l);
    map.set(key, set);
  };

  const trimmed = (raw ?? '').trim();
  if (!trimmed) return map;

  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isRecord(parsed)) {
        for (const [emailKey, langsVal] of Object.entries(parsed)) {
          if (Array.isArray(langsVal)) {
            for (const item of langsVal) {
              if (typeof item === 'string') add(emailKey, item);
            }
          }
        }
      }
      return map;
    } catch {
      return map;
    }
  }

  for (const clause of trimmed.split(/[;\n]+/)) {
    const entry = clause.trim();
    if (!entry) continue;
    const eqIdx = entry.indexOf('=');
    if (eqIdx !== -1) {
      const emailKey = entry.slice(0, eqIdx).trim();
      const langsPart = entry.slice(eqIdx + 1);
      for (const l of langsPart.split(',')) add(emailKey, l);
      continue;
    }
    const colonIdx = entry.indexOf(':');
    if (colonIdx !== -1) {
      const langKey = entry.slice(0, colonIdx).trim();
      const emailsPart = entry.slice(colonIdx + 1);
      for (const em of emailsPart.split(',')) add(em, langKey);
    }
  }
  return map;
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64Url(input: string): Uint8Array<ArrayBuffer> {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) {
    throw new Error('invalid_base64url');
  }
  const padLen = (4 - (input.length % 4)) % 4;
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const binary = atob(b64);
  const buf = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return encodeBase64Url(bytes);
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export function sanitizeReturnPath(raw: string | null | undefined, fallback = TRANSLATE_PATH): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return fallback;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  if (trimmed.includes('\\') || /[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;
  return trimmed;
}

function parseJsonObject(bytes: Uint8Array): Record<string, unknown> {
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!isRecord(parsed)) throw new Error('invalid_jwt_json');
  return parsed;
}

const GOOGLE_ATTEMPT = /^[a-zA-Z0-9_-]{20,64}$/;
const GOOGLE_PROOF_TTL = 300;

function cookieNames(url: URL, state = url.searchParams.get('state') ?? ''): { session: string; oauth: string; secure: boolean } {
  const secure = url.protocol === 'https:';
  // Only use the public prefix to find the cookie. Verify the full state against its signed value.
  const attempt = state.split('.')[0]!;
  const suffix = GOOGLE_ATTEMPT.test(attempt) ? `_${attempt}` : '';
  return {
    session: secure ? '__Host-mikdash_session' : 'mikdash_session',
    oauth: (secure ? '__Host-mikdash_oauth' : 'mikdash_oauth') + suffix,
    secure,
  };
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      const value = part.slice(eq + 1).trim();
      return value || null;
    }
  }
  return null;
}

function buildCookieHeader(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

export async function signCookiePayload(payload: Record<string, unknown>, secret: string): Promise<string> {
  if (secret.length < MIN_SESSION_SECRET_LEN) throw new Error('session_secret_too_short');
  const dataBytes = new TextEncoder().encode(JSON.stringify(payload));
  const dataB64 = encodeBase64Url(dataBytes);
  const key = await importHmacKey(secret, 'sign');
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(dataB64));
  return `${dataB64}.${encodeBase64Url(new Uint8Array(sigBuf))}`;
}

export async function verifyCookiePayload(
  cookieValue: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<Record<string, unknown> | null> {
  if (!cookieValue || secret.length < MIN_SESSION_SECRET_LEN) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sigB64] = parts as [string, string];
  try {
    const sigBytes = decodeBase64Url(sigB64);
    const key = await importHmacKey(secret, 'verify');
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(dataB64));
    if (!valid) return null;
    const payload = parseJsonObject(decodeBase64Url(dataB64));
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return encodeBase64Url(new Uint8Array(digest));
}

function getSessionSecret(env: Env): string | null {
  const sessionSecret = env.SESSION_SECRET ?? '';
  return sessionSecret.length >= MIN_SESSION_SECRET_LEN ? sessionSecret : null;
}

function getGoogleAuthConfig(env: Env): { clientId: string; clientSecret: string; sessionSecret: string } | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? '';
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
  const sessionSecret = getSessionSecret(env);
  if (!clientId || !clientSecret || !sessionSecret) return null;
  return { clientId, clientSecret, sessionSecret };
}

function isPasswordAuthConfigured(env: Env): boolean {
  return Boolean(env.DB && getSessionSecret(env));
}

export function validateNewPassword(
  password: string,
  email: string,
): 'password_too_short' | 'password_too_long' | 'password_too_weak' | null {
  const norm = password.normalize('NFKC');
  if (norm.length < MIN_PASSWORD_LEN) return 'password_too_short';
  if (norm.length > MAX_PASSWORD_LEN) return 'password_too_long';
  if (!norm.trim()) return 'password_too_weak';
  if (new Set([...norm]).size < 3) return 'password_too_weak';
  const lower = norm.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) return 'password_too_weak';
  const normEmail = email.trim().toLowerCase();
  if (normEmail && lower.includes(normEmail)) return 'password_too_weak';
  const localPart = normEmail.split('@')[0] ?? '';
  if (localPart.length >= 4 && lower.includes(localPart)) return 'password_too_weak';
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const normalized = password.normalize('NFKC');
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(normalized),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${encodeBase64Url(salt)}$${encodeBase64Url(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;
  const normalized = password.normalize('NFKC');
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > PBKDF2_ITERATIONS) return false;
  try {
    const salt = decodeBase64Url(parts[2]!);
    const expectedHash = parts[3]!;
    if (salt.byteLength < 8 || !expectedHash) return false;
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(normalized),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    return constantTimeEqual(encodeBase64Url(new Uint8Array(bits)), expectedHash);
  } catch {
    return false;
  }
}

async function fetchGoogleCerts(bypassCache: boolean): Promise<JsonWebKey[]> {
  const now = Date.now();
  if (!bypassCache && googleCertCache && now - googleCertCache.fetchedAt < GOOGLE_CERTS_TTL_MS) {
    return googleCertCache.keys;
  }
  const resp = await fetch(GOOGLE_CERTS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) throw new Error(`google_certs_status_${resp.status}`);
  const data: unknown = await resp.json();
  if (!isRecord(data) || !Array.isArray(data.keys)) throw new Error('invalid_google_certs');
  const keys = data.keys.filter((k): k is JsonWebKey => isRecord(k));
  googleCertCache = { keys, fetchedAt: now };
  return keys;
}

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_URL_LEN) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    parsed.username = '';
    parsed.password = '';
    return parsed.href;
  } catch {
    return '';
  }
}

export async function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
  expectedNonce: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<{ sub: string; email: string; name: string; avatarUrl: string }> {
  if (!idToken || !clientId || !expectedNonce) throw new Error('missing_id_token_params');
  const segments = idToken.split('.');
  if (segments.length !== 3) throw new Error('invalid_jwt_segments');
  const [headerB64, payloadB64, sigB64] = segments as [string, string, string];

  const header = parseJsonObject(decodeBase64Url(headerB64));
  if (header.alg !== 'RS256') throw new Error('invalid_jwt_alg');
  if (typeof header.kid !== 'string' || !header.kid.trim()) throw new Error('missing_jwt_kid');
  const kid = header.kid;

  const payload = parseJsonObject(decodeBase64Url(payloadB64));
  if (payload.iss !== 'https://accounts.google.com' && payload.iss !== 'accounts.google.com') {
    throw new Error('invalid_jwt_iss');
  }

  const audMatch = payload.aud === clientId
    || (Array.isArray(payload.aud) && payload.aud.includes(clientId) && payload.azp === clientId);
  if (!audMatch) throw new Error('invalid_jwt_aud');

  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    throw new Error('expired_jwt');
  }
  if (payload.iat !== undefined && (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + CLOCK_SKEW_SECONDS)) {
    throw new Error('jwt_iat_future');
  }
  if (typeof payload.nonce !== 'string' || !constantTimeEqual(payload.nonce, expectedNonce)) {
    throw new Error('invalid_jwt_nonce');
  }
  if (payload.email_verified !== true) throw new Error('email_not_verified');

  let keys = await fetchGoogleCerts(false);
  let jwk = keys.find((k) => (k as Record<string, unknown>).kid === kid && (!k.kty || k.kty === 'RSA'));
  if (!jwk) {
    keys = await fetchGoogleCerts(true);
    jwk = keys.find((k) => (k as Record<string, unknown>).kid === kid && (!k.kty || k.kty === 'RSA'));
  }
  if (!jwk) throw new Error('unknown_jwt_kid');

  const sigBytes = decodeBase64Url(sigB64);
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    sigBytes,
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  if (!valid) throw new Error('invalid_jwt_signature');

  const sub = typeof payload.sub === 'string' && payload.sub.trim() ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!sub || !email || !EMAIL_RE.test(email)) throw new Error('missing_jwt_identity');

  const name = typeof payload.name === 'string' && payload.name.trim()
    ? payload.name.trim().slice(0, 120)
    : email.split('@')[0]!;
  const avatarUrl = sanitizeAvatarUrl(payload.picture);

  return { sub, email, name, avatarUrl };
}

interface UserRow {
  id: number;
  provider: string;
  provider_sub: string;
  email: string;
  display_name: string;
  avatar_url: string;
  role: 'user' | 'admin';
  password_hash: string;
  session_version: number;
  must_change_password?: number;
  email_verified?: number;
  marketing_emails_opt_in?: number;
  email_consent_at?: string;
  created_at: string;
}

function isMissingEmailVerifiedColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /email_verified/i.test(msg) && /no such column|has no column/i.test(msg);
}

function isMissingEmailConsentColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /marketing_emails_opt_in|email_consent_at/i.test(msg) && /no such column|has no column/i.test(msg);
}

export async function createUnsubscribeToken(userId: number, email: string, secret: string): Promise<string> {
  return signCookiePayload(
    { v: 1, purpose: 'unsubscribe_updates', uid: userId, email: email.trim().toLowerCase() },
    secret,
  );
}

export async function verifyUnsubscribeToken(
  token: string,
  secret: string,
): Promise<{ uid: number; email: string } | null> {
  if (!token || secret.length < MIN_SESSION_SECRET_LEN) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sigB64] = parts as [string, string];
  try {
    const sigBytes = decodeBase64Url(sigB64);
    const key = await importHmacKey(secret, 'verify');
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(dataB64));
    if (!valid) return null;
    const payload = parseJsonObject(decodeBase64Url(dataB64));
    if (payload.v !== 1 || payload.purpose !== 'unsubscribe_updates') return null;
    if (typeof payload.uid !== 'number' || !Number.isSafeInteger(payload.uid) || payload.uid < 1) return null;
    if (typeof payload.email !== 'string' || !EMAIL_RE.test(payload.email)) return null;
    return { uid: payload.uid, email: payload.email.trim().toLowerCase() };
  } catch {
    return null;
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function wipeUserOwnedData(db: D1Database, userId: number): Promise<void> {
  const tables = ['auth_tokens', 'user_tours', 'user_bookmarks', 'user_shittah_presets', 'user_state'] as const;
  for (const table of tables) {
    try {
      await db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(userId).run();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error ?? '');
      if (!/no such table/i.test(msg)) {
        console.error(`auth: failed to clear ${table} on account reclaim`, error);
      }
    }
  }
}

async function createAuthToken(
  db: D1Database,
  userId: number,
  email: string,
  purpose: 'verify_email' | 'reset_password',
  ttlMs: number,
): Promise<string> {
  const rawToken = randomBase64Url(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const expiresAt = new Date(now + ttlMs).toISOString();
  await db.prepare(
    'INSERT INTO auth_tokens (user_id, email, purpose, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(userId, email.trim().toLowerCase(), purpose, tokenHash, expiresAt, nowIso).run();
  return rawToken;
}

interface GoogleUserRow {
  id: number;
  email: string;
  role: 'user' | 'admin';
  session_version: number;
  display_name: string;
  newly_linked?: number;
}

async function upsertGoogleUser(
  db: D1Database,
  user: { sub: string; email: string; name: string; avatarUrl: string },
  isAdmin: boolean,
  emailConsent = false,
): Promise<GoogleUserRow | null> {
  const nowIso = new Date().toISOString();
  const email = user.email.toLowerCase();
  const role: 'user' | 'admin' = isAdmin ? 'admin' : 'user';
  // Registration without a name stores the part of the address before the @. The Google name may replace that, never a chosen name.
  const defaultName = email.split('@')[0]!;

  // A linked Google identity can have a different address. Always sign in as the
  // stored account. A Google address cannot change its primary email or confer a role.
  let existingBySub: GoogleUserRow | null;
  try {
    existingBySub = await db.prepare(
      `UPDATE users
       SET display_name = CASE WHEN TRIM(display_name) != '' THEN display_name ELSE ? END,
           avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
           role = CASE WHEN email = ? THEN ? ELSE role END,
           email_verified = CASE WHEN email = ? THEN 1 ELSE email_verified END,
           updated_at = ?, last_login_at = ?
       WHERE provider = 'google' AND provider_sub = ? AND email_verified = 1
       RETURNING id, email, role, session_version, display_name`,
    ).bind(user.name, user.avatarUrl, user.avatarUrl, email, role, email, nowIso, nowIso, user.sub).first<GoogleUserRow>();
  } catch (error) {
    if (!isMissingEmailVerifiedColumnError(error)) throw error;
    existingBySub = await db.prepare(
      `UPDATE users
       SET display_name = CASE WHEN TRIM(display_name) != '' THEN display_name ELSE ? END,
           avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
           role = CASE WHEN email = ? THEN ? ELSE role END,
           updated_at = ?, last_login_at = ?
       WHERE provider = 'google' AND provider_sub = ?
       RETURNING id, email, role, session_version, display_name`,
    ).bind(user.name, user.avatarUrl, user.avatarUrl, email, role, nowIso, nowIso, user.sub).first<GoogleUserRow>();
  }
  if (existingBySub) return existingBySub;

  // 2. Otherwise check for an existing row with the same email (e.g., an unverified password squat).
  let existingByEmail: { id: number; provider?: string; email_verified?: number; password_hash?: string } | null = null;
  try {
    existingByEmail = await db.prepare(
      'SELECT id, provider, email_verified, password_hash FROM users WHERE email = ? LIMIT 1',
    ).bind(email).first<{ id: number; provider?: string; email_verified?: number; password_hash?: string }>();
  } catch (error) {
    if (!isMissingEmailVerifiedColumnError(error)) throw error;
    existingByEmail = await db.prepare(
      'SELECT id, provider, password_hash FROM users WHERE email = ? LIMIT 1',
    ).bind(email).first<{ id: number; provider?: string; password_hash?: string }>();
  }
  if (existingByEmail && Number.isSafeInteger(existingByEmail.id)) {
    // A verified owner can reclaim even a legacy unverified squat with a foreign link.
    const wasVerified = Number(existingByEmail.email_verified) === 1;
    if (existingByEmail.provider === 'google' && existingByEmail.email_verified !== 0) return null;
    if (!wasVerified) {
      // Clear any unverified registrant's password and bump session_version to revoke their cookies.
      let updated: GoogleUserRow | null = null;
      try {
        updated = await db.prepare(
          `UPDATE users
           SET provider = 'google',
               provider_sub = ?,
               display_name = CASE WHEN ? != '' THEN ? ELSE display_name END,
               avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
               role = ?,
               email_verified = 1,
               marketing_emails_opt_in = ?,
               email_consent_at = ?,
               password_hash = '',
               password_updated_at = '',
               must_change_password = 0,
               session_version = session_version + 1,
               updated_at = ?,
               last_login_at = ?
           WHERE id = ? AND email_verified = 0
           RETURNING id, email, role, session_version, display_name, 1 AS newly_linked`,
        )
          .bind(user.sub, user.name, user.name, user.avatarUrl, user.avatarUrl, role, emailConsent ? 1 : 0, emailConsent ? nowIso : '', nowIso, nowIso, existingByEmail.id)
          .first<GoogleUserRow>();
      } catch (error) {
        if (!isMissingEmailVerifiedColumnError(error) && !isMissingEmailConsentColumnError(error)) throw error;
        updated = await db.prepare(
          `UPDATE users
           SET provider = 'google',
               provider_sub = ?,
               display_name = CASE WHEN ? != '' THEN ? ELSE display_name END,
               avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
               role = ?,
               password_hash = '',
               password_updated_at = '',
               session_version = session_version + 1,
               updated_at = ?,
               last_login_at = ?
           WHERE id = ? AND provider != 'google'
           RETURNING id, email, role, session_version, display_name, 1 AS newly_linked`,
        )
          .bind(user.sub, user.name, user.name, user.avatarUrl, user.avatarUrl, role, nowIso, nowIso, existingByEmail.id)
          .first<GoogleUserRow>();
      }
      if (updated) {
        // Never let a verified Google owner inherit tours, bookmarks, presets, state, or tokens from an unverified squatter.
        await wipeUserOwnedData(db, existingByEmail.id);
        try {
          await db.prepare(
            `INSERT INTO review_audit_log (actor_email, action, target_type, target_id, details_json, created_at)
             VALUES (?, 'google_claimed_unverified_account', 'user', ?, ?, ?)`,
          ).bind(
            email,
            String(existingByEmail.id),
            JSON.stringify({ clearedPassword: Boolean(existingByEmail.password_hash) }),
            nowIso,
          ).run();
        } catch (auditErr) {
          console.error('auth: audit log failed on google claim', auditErr);
        }
      }
      return updated;
    }
    try {
      return await db.prepare(
        `UPDATE users
         SET provider = 'google',
             provider_sub = ?,
             display_name = CASE WHEN ? != '' AND (TRIM(display_name) = '' OR display_name = ?) THEN ? ELSE display_name END,
             avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
             role = ?,
             email_verified = 1,
             updated_at = ?,
             last_login_at = ?
         WHERE id = ? AND provider != 'google'
         RETURNING id, email, role, session_version, display_name, 1 AS newly_linked`,
      )
        .bind(user.sub, user.name, defaultName, user.name, user.avatarUrl, user.avatarUrl, role, nowIso, nowIso, existingByEmail.id)
        .first<GoogleUserRow>();
    } catch (error) {
      if (!isMissingEmailVerifiedColumnError(error)) throw error;
      return await db.prepare(
        `UPDATE users
         SET provider = 'google',
             provider_sub = ?,
             display_name = CASE WHEN ? != '' AND (TRIM(display_name) = '' OR display_name = ?) THEN ? ELSE display_name END,
             avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
             role = ?,
             updated_at = ?,
             last_login_at = ?
         WHERE id = ? AND provider != 'google'
         RETURNING id, email, role, session_version, display_name, 1 AS newly_linked`,
      )
        .bind(user.sub, user.name, defaultName, user.name, user.avatarUrl, user.avatarUrl, role, nowIso, nowIso, existingByEmail.id)
        .first<GoogleUserRow>();
    }
  }

  // 3. New verified Google account (returning verified Google accounts already exited above so opt-out is never overwritten).
  try {
    return await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, email_verified, marketing_emails_opt_in, email_consent_at, updated_at, last_login_at)
       VALUES ('google', ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING
       RETURNING id, email, role, session_version, display_name`,
    )
      .bind(user.sub, email, user.name, user.avatarUrl, role, emailConsent ? 1 : 0, emailConsent ? nowIso : '', nowIso, nowIso)
      .first<GoogleUserRow>();
  } catch (error) {
    if (!isMissingEmailVerifiedColumnError(error) && !isMissingEmailConsentColumnError(error)) throw error;
    return await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, updated_at, last_login_at)
       VALUES ('google', ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING
       RETURNING id, email, role, session_version, display_name`,
    )
      .bind(user.sub, email, user.name, user.avatarUrl, role, nowIso, nowIso)
      .first<GoogleUserRow>();
  }
}

function isMissingMustChangeColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /must_change_password/i.test(msg) && /no such column|has no column/i.test(msg);
}

function isYiddishCheckConstraintError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /CHECK constraint failed/i.test(msg) && /\blang\b/i.test(msg);
}

async function upsertPasswordUser(
  db: D1Database,
  user: { email: string; name?: string; passwordHash: string; isAdmin: boolean; mustChangePassword?: boolean; emailVerified?: boolean },
): Promise<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number } | null> {
  const nowIso = new Date().toISOString();
  const email = user.email.trim().toLowerCase();
  const fallbackName = (user.name ?? '').trim().slice(0, 120) || email.split('@')[0]!;
  const role: 'user' | 'admin' = user.isAdmin ? 'admin' : 'user';
  const mustChange = user.mustChangePassword ? 1 : 0;
  const emailVerified = user.emailVerified ? 1 : 0;
  const trimmedName = (user.name ?? '').trim();
  const existing = await db.prepare(
    'SELECT id, display_name FROM users WHERE email = ? LIMIT 1',
  ).bind(email).first<{ id: number; display_name: string }>();
  if (existing && Number.isSafeInteger(existing.id)) {
    try {
      return await db.prepare(
        `UPDATE users
         SET password_hash = ?,
             password_updated_at = ?,
             session_version = session_version + 1,
             must_change_password = ?,
             provider = CASE WHEN ? = 1 AND email_verified = 0 THEN 'password' ELSE provider END,
             provider_sub = CASE WHEN ? = 1 AND email_verified = 0 THEN email ELSE provider_sub END,
             email_verified = CASE WHEN ? = 1 THEN 1 ELSE email_verified END,
             display_name = CASE WHEN ? != '' THEN ? ELSE display_name END,
             role = ?,
             updated_at = ?
         WHERE id = ?
         RETURNING id, display_name, role, session_version, must_change_password`,
      )
        .bind(user.passwordHash, nowIso, mustChange, emailVerified, emailVerified, emailVerified, trimmedName, trimmedName, role, nowIso, existing.id)
        .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number }>();
    } catch (error) {
      if (!isMissingMustChangeColumnError(error) && !isMissingEmailVerifiedColumnError(error)) throw error;
      console.warn('auth: users migration 0004/0005 column missing; using fallback UPDATE');
      const row = await db.prepare(
        `UPDATE users
         SET password_hash = ?,
             password_updated_at = ?,
             session_version = session_version + 1,
             display_name = CASE WHEN ? != '' THEN ? ELSE display_name END,
             role = ?,
             updated_at = ?
         WHERE id = ?
         RETURNING id, display_name, role, session_version`,
      )
        .bind(user.passwordHash, nowIso, trimmedName, trimmedName, role, nowIso, existing.id)
        .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
      return row ? { ...row, must_change_password: 0 } : null;
    }
  }
  try {
    return await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, password_hash, password_updated_at, session_version, must_change_password, email_verified, updated_at, last_login_at)
       VALUES ('password', ?, ?, ?, '', ?, ?, ?, 1, ?, ?, ?, ?)
       RETURNING id, display_name, role, session_version, must_change_password`,
    )
      .bind(email, email, fallbackName, role, user.passwordHash, nowIso, mustChange, emailVerified, nowIso, nowIso)
      .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number }>();
  } catch (error) {
    if (!isMissingMustChangeColumnError(error) && !isMissingEmailVerifiedColumnError(error)) throw error;
    console.warn('auth: users migration 0004/0005 column missing; using fallback INSERT');
    const row = await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, password_hash, password_updated_at, session_version, updated_at, last_login_at)
       VALUES ('password', ?, ?, ?, '', ?, ?, ?, 1, ?, ?)
       RETURNING id, display_name, role, session_version`,
    )
      .bind(email, email, fallbackName, role, user.passwordHash, nowIso, nowIso, nowIso)
      .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
    return row ? { ...row, must_change_password: 0 } : null;
  }
}

async function upsertBootstrapAdminUser(
  db: D1Database,
  email: string,
): Promise<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number } | null> {
  const nowIso = new Date().toISOString();
  const normalized = email.trim().toLowerCase();
  const existing = await db.prepare(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
  ).bind(normalized).first<{ id: number }>();
  if (existing && Number.isSafeInteger(existing.id)) {
    try {
      return await db.prepare(
        `UPDATE users
         SET role = 'admin',
             email_verified = 1,
             must_change_password = CASE WHEN password_hash = '' THEN 1 ELSE must_change_password END,
             updated_at = ?,
             last_login_at = ?
         WHERE id = ?
         RETURNING id, display_name, role, session_version, must_change_password`,
      ).bind(nowIso, nowIso, existing.id).first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number }>();
    } catch (error) {
      if (!isMissingMustChangeColumnError(error) && !isMissingEmailVerifiedColumnError(error)) throw error;
      console.warn('auth: users migration 0004/0005 column missing; using fallback admin UPDATE');
      const row = await db.prepare(
        `UPDATE users
         SET role = 'admin',
             updated_at = ?,
             last_login_at = ?
         WHERE id = ?
         RETURNING id, display_name, role, session_version`,
      ).bind(nowIso, nowIso, existing.id).first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
      return row ? { ...row, must_change_password: 0 } : null;
    }
  }
  try {
    return await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, session_version, must_change_password, email_verified, updated_at, last_login_at)
       VALUES ('password', ?, ?, ?, '', 'admin', 1, 1, 1, ?, ?)
       RETURNING id, display_name, role, session_version, must_change_password`,
    )
      .bind(normalized, normalized, normalized.split('@')[0]!, nowIso, nowIso)
      .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; must_change_password: number }>();
  } catch (error) {
    if (!isMissingMustChangeColumnError(error) && !isMissingEmailVerifiedColumnError(error)) throw error;
    console.warn('auth: users migration 0004/0005 column missing; using fallback admin INSERT');
    const row = await db.prepare(
      `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, session_version, updated_at, last_login_at)
       VALUES ('password', ?, ?, ?, '', 'admin', 1, ?, ?)
       RETURNING id, display_name, role, session_version`,
    )
      .bind(normalized, normalized, normalized.split('@')[0]!, nowIso, nowIso)
      .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
    return row ? { ...row, must_change_password: 0 } : null;
  }
}

async function incrementSessionVersion(db: D1Database, email: string): Promise<void> {
  await db.prepare(
    'UPDATE users SET session_version = session_version + 1, updated_at = ? WHERE email = ?',
  ).bind(new Date().toISOString(), email.trim().toLowerCase()).run();
}

function lockoutKey(ip: string, email: string): string {
  return `pair:${ip.trim().toLowerCase() || 'unknown'}:${email.trim().toLowerCase()}`;
}

async function checkAccountLockout(db: D1Database, ip: string, email: string): Promise<number> {
  try {
    const key = lockoutKey(ip, email);
    const row = await db.prepare(
      'SELECT locked_until FROM auth_login_attempts WHERE key = ? LIMIT 1',
    ).bind(key).first<{ locked_until: string }>();
    if (!row || !row.locked_until) return 0;
    const lockedMs = Date.parse(row.locked_until);
    if (!Number.isFinite(lockedMs)) return 0;
    const remainingMs = lockedMs - Date.now();
    return remainingMs > 0 ? Math.max(1, Math.ceil(remainingMs / 1000)) : 0;
  } catch (error) {
    console.error('auth: lockout check failed', error);
    return 0;
  }
}

async function recordAccountFailure(db: D1Database, ip: string, email: string): Promise<void> {
  try {
    const key = lockoutKey(ip, email);
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const windowStartIso = new Date(now - ACCOUNT_LOCKOUT_WINDOW_MS).toISOString();
    const lockAt = (seconds: number): string => new Date(now + seconds * 1000).toISOString();
    // Single atomic SQL statement prevents concurrent under-counting and keys by (IP, email)
    // so attackers cannot globally lock an admin out from legitimate IPs.
    await db.prepare(
      `INSERT INTO auth_login_attempts (key, attempts, first_attempt_at, locked_until)
       VALUES (?, 1, ?, '')
       ON CONFLICT(key) DO UPDATE SET
         attempts = CASE WHEN first_attempt_at < ? THEN 1 ELSE attempts + 1 END,
         first_attempt_at = CASE WHEN first_attempt_at < ? THEN excluded.first_attempt_at ELSE first_attempt_at END,
         locked_until = CASE
           WHEN first_attempt_at < ? THEN ''
           WHEN attempts + 1 >= ${ACCOUNT_LOCKOUT_THRESHOLD + 5} THEN ?
           WHEN attempts + 1 = ${ACCOUNT_LOCKOUT_THRESHOLD + 4} THEN ?
           WHEN attempts + 1 = ${ACCOUNT_LOCKOUT_THRESHOLD + 3} THEN ?
           WHEN attempts + 1 = ${ACCOUNT_LOCKOUT_THRESHOLD + 2} THEN ?
           WHEN attempts + 1 = ${ACCOUNT_LOCKOUT_THRESHOLD + 1} THEN ?
           WHEN attempts + 1 = ${ACCOUNT_LOCKOUT_THRESHOLD} THEN ?
           ELSE ''
         END`,
    ).bind(
      key,
      nowIso,
      windowStartIso,
      windowStartIso,
      windowStartIso,
      lockAt(900),
      lockAt(600),
      lockAt(300),
      lockAt(120),
      lockAt(60),
      lockAt(30),
    ).run();
  } catch (error) {
    console.error('auth: lockout record failed', error);
  }
}

async function clearAccountLockout(db: D1Database, ip: string, email: string): Promise<void> {
  try {
    await db.prepare('DELETE FROM auth_login_attempts WHERE key = ?')
      .bind(lockoutKey(ip, email)).run();
  } catch (error) {
    console.error('auth: lockout clear failed', error);
  }
}

async function loadReviewerLangsForEmail(db: D1Database | undefined, email: string): Promise<ReviewLang[]> {
  if (!db) return [];
  try {
    const res = await db.prepare(
      'SELECT lang FROM reviewer_languages WHERE email = ?',
    )
      .bind(email.trim().toLowerCase())
      .all<{ lang: string }>();
    const langs: ReviewLang[] = [];
    for (const row of res.results ?? []) {
      if (isReviewLang(row.lang)) langs.push(row.lang);
    }
    return orderLangs(langs);
  } catch (error) {
    console.error('translate: failed to load reviewer langs', error);
    return [];
  }
}

function parseDevLangs(raw: string | undefined): ReviewLang[] {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return [...ORDERED_REVIEW_LANGS];
  const langs: ReviewLang[] = [];
  for (const part of trimmed.split(',')) {
    const code = part.trim().toLowerCase();
    if (isReviewLang(code)) langs.push(code);
  }
  return orderLangs(langs);
}

async function resolveAllowedLangs(
  email: string,
  isAdmin: boolean,
  env: Env,
  isLocalDev: boolean,
): Promise<ReviewLang[]> {
  if (isAdmin) return [...ORDERED_REVIEW_LANGS];
  if (isLocalDev) return parseDevLangs(env.REVIEW_DEV_LANGS);

  const combined = new Set<ReviewLang>();
  const lower = email.trim().toLowerCase();
  const staticMap = parseStaticLangAssignments(env.REVIEW_LANG_ASSIGNMENTS);
  for (const l of staticMap.get(lower) ?? []) combined.add(l);
  for (const l of staticMap.get('*') ?? []) combined.add(l);

  const dbLangs = await loadReviewerLangsForEmail(env.DB, lower);
  for (const l of dbLangs) combined.add(l);
  return orderLangs(combined);
}

/**
 * What the session cookie says, or null when this site did not sign it or it is too old. Only D1 knows whether the account still
 * exists and the session still counts, so this alone must never let anybody in.
 */
async function readSessionCookie(
  request: Request,
  env: Env,
  url: URL,
): Promise<{ userId: number | null; issuedAt: number; sub: string; email: string; name: string; authProvider: AuthProvider; sessionVersion: number | null } | null> {
  const token = readCookie(request, cookieNames(url).session);
  const sessionSecret = getSessionSecret(env);
  if (!token || !sessionSecret) return null;
  const payload = await verifyCookiePayload(token, sessionSecret);
  if (!payload || payload.v !== 1) return null;
  const sub = typeof payload.sub === 'string' && payload.sub.trim() ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!sub || !email || !EMAIL_RE.test(email)) return null;
  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : email.split('@')[0]!;
  const authProvider: AuthProvider = payload.authProvider === 'password' ? 'password' : 'google_oidc';
  // Cookies that were signed before `uid` existed do not have it. The last of them ends after `SESSION_TTL_SECONDS`.
  const userId = Number.isSafeInteger(payload.uid) && Number(payload.uid) > 0 ? Number(payload.uid) : null;
  const issuedAt = typeof payload.iat === 'number' ? payload.iat : NaN;
  return { userId, issuedAt, sub, email, name, authProvider, sessionVersion: typeof payload.sv === 'number' ? payload.sv : null };
}

/**
 * Single pluggable identity seam for the entire site (`/auth/*` & `/translate*`).
 * Returns `null` when auth is configured and no valid session exists; throws `503`
 * when neither password auth, Google OIDC, nor localhost dev mode is configured.
 */
export async function resolveRequestIdentity(
  request: Request,
  env: Env,
  url: URL,
): Promise<(BaseIdentity & { userId?: number; sessionVersion?: number }) | null> {
  const sessionSecret = getSessionSecret(env);
  if (sessionSecret && (isPasswordAuthConfigured(env) || getGoogleAuthConfig(env))) {
    const session = await readSessionCookie(request, env, url);
    if (!session) return null;
    const { sub, email, name, authProvider, sessionVersion } = session;
    let mustChangePassword = false;
    let emailVerified = authProvider === 'google_oidc';
    if (env.DB) {
      let row: { id: number; session_version: number; created_at: string; must_change_password?: number; email_verified?: number; provider?: string; role?: string } | null = null;
      try {
        row = await env.DB.prepare(
          'SELECT session_version, id, created_at, must_change_password, email_verified, provider, role FROM users WHERE email = ? LIMIT 1',
        ).bind(email).first<{ id: number; session_version: number; created_at: string; must_change_password?: number; email_verified?: number; provider?: string; role?: string }>();
      } catch (error) {
        if (isMissingEmailVerifiedColumnError(error) || isMissingMustChangeColumnError(error)) {
          try {
            row = await env.DB.prepare(
              'SELECT session_version, id, created_at, provider, role FROM users WHERE email = ? LIMIT 1',
            ).bind(email).first<{ id: number; session_version: number; created_at: string; provider?: string; role?: string }>();
          } catch (fallbackErr) {
            console.error('auth: session_version fallback lookup failed', fallbackErr);
            throw new Rejected(503, 'auth_lookup_failed');
          }
        } else {
          console.error('auth: session_version lookup failed', error);
          throw new Rejected(503, 'auth_lookup_failed');
        }
      }
      // Fail closed: deleted users cannot keep using an old cookie, also not when somebody signed up with the same address since. A
      // cookie from before `uid` shows that only by its time: it is older than the account. A time that cannot be read is refused.
      if (!row) return null;
      const sameAccount = session.userId === null
        ? session.issuedAt >= Date.parse(row.created_at) / 1000 - SESSION_BEFORE_ACCOUNT_SECONDS
        : session.userId === row.id;
      if (!sameAccount) return null;
      if (sessionVersion === null || sessionVersion !== Number(row.session_version)) {
        return null;
      }
      mustChangePassword = Number(row.must_change_password ?? 0) === 1;
      emailVerified = row.email_verified !== undefined
        ? Number(row.email_verified) === 1
        : (row.provider === 'google' || row.role === 'admin');
      return { sub, email, name, authProvider, mustChangePassword, emailVerified, userId: row.id, sessionVersion };
    }
    return { sub, email, name, authProvider, mustChangePassword, emailVerified, ...(session.userId ? { userId: session.userId } : {}) };
  }

  const devEmail = env.REVIEW_DEV_EMAIL?.trim().toLowerCase();
  if (devEmail && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) {
    const devAdminRaw = (env.REVIEW_DEV_ADMIN ?? '').trim().toLowerCase();
    const isAdmin = devAdminRaw === '1' || devAdminRaw === 'true';
    return { sub: 'local-dev', email: devEmail, name: isAdmin ? 'Local Approver' : 'Local Reviewer', authProvider: 'local_dev', mustChangePassword: false, emailVerified: true };
  }

  throw new Rejected(503, 'auth_not_configured');
}

export async function authenticateReviewer(request: Request, env: Env, url: URL): Promise<ReviewerIdentity | null> {
  const identity = await resolveRequestIdentity(request, env, url);
  if (!identity) return null;
  const isLocalDev = identity.authProvider === 'local_dev';
  const devAdminRaw = (env.REVIEW_DEV_ADMIN ?? '').trim().toLowerCase();
  const isAdmin = isLocalDev ? (devAdminRaw === '1' || devAdminRaw === 'true') : (identity.emailVerified && isAdminEmail(identity.email, env));
  const allowedLangs = (isLocalDev || identity.emailVerified)
    ? await resolveAllowedLangs(identity.email, isAdmin, env, isLocalDev)
    : [];
  return { ...identity, isAdmin, allowedLangs };
}

function isReviewLang(value: unknown): value is ReviewLang {
  return typeof value === 'string' && (REVIEW_LANGS as readonly string[]).includes(value);
}

function isReviewSection(value: unknown): value is ReviewSection {
  return typeof value === 'string' && (REVIEW_SECTIONS as readonly string[]).includes(value);
}

function extractPlaceholders(text: string): string[] {
  return (text.match(PLACEHOLDER_RE) ?? []).slice().sort();
}

export function validateReviewSuggestionText(
  lang: ReviewLang,
  currentText: string,
  suggestedText: string,
  englishText: string = '',
): ReviewValidationIssue[] {
  const issues: ReviewValidationIssue[] = [];
  const trimmedSuggested = clean(suggestedText);
  const trimmedCurrent = clean(currentText);

  if (!trimmedSuggested) {
    issues.push({ code: 'empty', message: 'Suggested translation cannot be empty.' });
    return issues;
  }
  if (trimmedSuggested.length > MAX_REVIEW_TEXT) {
    issues.push({ code: 'too_long', message: `Suggested translation must be ${MAX_REVIEW_TEXT} characters or fewer.` });
  }
  if (trimmedSuggested === trimmedCurrent) {
    issues.push({ code: 'unchanged', message: 'Suggested translation matches the current text.' });
  }

  const ref = clean(englishText) || trimmedCurrent;
  const expected = extractPlaceholders(ref);
  const actual = extractPlaceholders(trimmedSuggested);
  if (expected.length !== actual.length || expected.some((tok, idx) => tok !== actual[idx])) {
    issues.push({
      code: 'placeholder_mismatch',
      message: `Placeholder mismatch: expected [${expected.join(', ') || 'none'}], got [${actual.join(', ') || 'none'}].`,
    });
  }

  if ((lang === 'he' || lang === 'yi') && /[A-Za-z]/.test(trimmedSuggested)) {
    issues.push({
      code: 'hebrew_contains_latin',
      message: lang === 'yi'
        ? 'Yiddish translations must not contain Latin letters.'
        : 'Hebrew translations must not contain Latin letters.',
    });
  }

  const divineRe = lang === 'he'
    ? NON_REVERENT_HE_RE
    : lang === 'yi'
      ? NON_REVERENT_YI_RE
      : lang === 'fr'
        ? NON_REVERENT_FR_RE
        : lang === 'es'
          ? NON_REVERENT_ES_RE
          : lang === 'ru'
            ? NON_REVERENT_RU_RE
            : NON_REVERENT_EN_RE;
  if (divineRe.test(trimmedSuggested)) {
    issues.push({ code: 'non_reverent_divine_name', message: 'Use the reverent Divine name form for this language.' });
  }

  if (FORBIDDEN_PATTERNS.some((re) => re.test(trimmedSuggested))) {
    issues.push({ code: 'forbidden_reference', message: 'Translation contains a disallowed reference.' });
  }

  return issues;
}

export function parseReviewSubmission(input: unknown): ReviewSubmission {
  if (!isRecord(input)) throw new Rejected(400, 'invalid_body');
  if (!isReviewLang(input.lang)) throw new Rejected(400, 'invalid_lang');
  const lang = input.lang;

  const summary = oneLine(input.summary, MAX_REVIEW_SUMMARY + 1);
  if (summary.length > MAX_REVIEW_SUMMARY) throw new Rejected(400, 'invalid_summary');

  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_REVIEW_ITEMS) {
    throw new Rejected(400, 'invalid_items');
  }

  const items: ReviewSuggestionItem[] = [];
  const seenKeys = new Set<string>();
  for (const rawItem of input.items) {
    if (!isRecord(rawItem)) throw new Rejected(400, 'invalid_item');
    if (!isReviewSection(rawItem.section)) throw new Rejected(400, 'invalid_section');
    const key = typeof rawItem.key === 'string' ? rawItem.key.trim() : '';
    if (!REVIEW_KEY_RE.test(key)) throw new Rejected(400, 'invalid_key');
    const itemId = `${rawItem.section}:${key}`;
    if (seenKeys.has(itemId)) throw new Rejected(400, 'duplicate_item');
    seenKeys.add(itemId);

    const currentText = clean(rawItem.currentText);
    if (currentText.length > MAX_REVIEW_TEXT) throw new Rejected(400, 'invalid_current_text');

    const suggestedText = clean(rawItem.suggestedText);
    const englishText = clean(rawItem.englishText).slice(0, MAX_REVIEW_TEXT);
    const note = clean(rawItem.note);
    if (note.length > MAX_REVIEW_NOTE) throw new Rejected(400, 'invalid_note');

    const issues = validateReviewSuggestionText(lang, currentText, suggestedText, englishText);
    if (issues.length > 0) {
      throw new Rejected(400, `validation_failed:${issues[0]!.code}`);
    }

    items.push({
      section: rawItem.section,
      key,
      currentText,
      suggestedText,
      englishText,
      note,
    });
  }

  return { lang, summary, items };
}

function resolvePublicRepo(env: Env): string {
  return /^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPO ?? '') ? env.GITHUB_REPO! : DEFAULT_REPO;
}

async function loadAllManagedReviewers(db: D1Database | undefined): Promise<Record<string, ReviewLang[]>> {
  const out: Record<string, ReviewLang[]> = {};
  if (!db) return out;
  const res = await db.prepare(
    'SELECT email, lang FROM reviewer_languages ORDER BY email ASC, lang ASC',
  ).all<{ email: string; lang: string }>();
  for (const row of res.results ?? []) {
    const email = row.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email) || !isReviewLang(row.lang)) continue;
    const list = out[email] ?? [];
    list.push(row.lang);
    out[email] = list;
  }
  for (const [email, langs] of Object.entries(out)) {
    out[email] = orderLangs(langs);
  }
  return out;
}

async function saveReviewerLangs(
  db: D1Database,
  email: string,
  langs: readonly ReviewLang[],
  actorEmail: string,
  passwordSet = false,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const ordered = orderLangs(langs);
  const nowIso = new Date().toISOString();
  const action = ordered.length === 0 ? 'reviewer_removed' : 'reviewer_updated';
  const details = passwordSet ? { langs: ordered, passwordSet: true } : { langs: ordered };
  const statements: D1PreparedStatement[] = [
    db.prepare('DELETE FROM reviewer_languages WHERE email = ?').bind(normalized),
    ...ordered.map((lang) =>
      db.prepare(
        'INSERT INTO reviewer_languages (email, lang, assigned_by, created_at) VALUES (?, ?, ?, ?)',
      ).bind(normalized, lang, actorEmail.toLowerCase(), nowIso),
    ),
    db.prepare(
      `INSERT INTO review_audit_log (actor_email, action, target_type, target_id, details_json, created_at)
       VALUES (?, ?, 'reviewer', ?, ?, ?)`,
    ).bind(
      actorEmail.toLowerCase(),
      action,
      normalized,
      JSON.stringify(details),
      nowIso,
    ),
  ];
  try {
    await db.batch(statements);
  } catch (error) {
    if (ordered.includes('yi') && isYiddishCheckConstraintError(error)) {
      throw new Rejected(409, 'yiddish_migration_required');
    }
    throw error;
  }
}

function buildManagedReviewerEntries(
  env: Env,
  dynamicReviewers: Record<string, ReviewLang[]>,
): ManagedReviewerEntry[] {
  const staticMap = parseStaticLangAssignments(env.REVIEW_LANG_ASSIGNMENTS);
  const emails = new Set<string>([...Object.keys(dynamicReviewers), ...staticMap.keys()]);
  const out: ManagedReviewerEntry[] = [];
  for (const email of [...emails].sort()) {
    const managedLangs = orderLangs(dynamicReviewers[email] ?? []);
    const envLangs = orderLangs(staticMap.get(email) ?? []);
    const langs = orderLangs([...managedLangs, ...envLangs]);
    if (langs.length === 0) continue;
    out.push({ email, langs, managedLangs, envLangs });
  }
  return out;
}

function countNamedInMemory(key: string, windowSeconds: number): number {
  const now = Date.now();
  const entry = reviewRateMemory.get(key);
  if (entry && entry.until > now) return ++entry.count;
  if (reviewRateMemory.size >= MEMORY_ENTRIES) {
    for (const [k, { until }] of reviewRateMemory) if (until <= now) reviewRateMemory.delete(k);
    const oldest = reviewRateMemory.keys().next().value;
    if (reviewRateMemory.size >= MEMORY_ENTRIES && oldest !== undefined) reviewRateMemory.delete(oldest);
  }
  reviewRateMemory.delete(key);
  reviewRateMemory.set(key, { count: 1, until: now + windowSeconds * 1000 });
  return 1;
}

async function withinNamedRateLimit(
  scope: string,
  rawKey: string,
  limits: { max: number; maxDegraded: number; windowSeconds: number },
): Promise<boolean> {
  const id = `${scope}:${rawKey.toLowerCase()}`;
  const seen = countNamedInMemory(id, limits.windowSeconds);
  if (seen > limits.max) return false;
  try {
    const cache = (caches as unknown as { default: Cache }).default;
    const key = new Request(`https://rate-limit.invalid/${encodeURIComponent(scope)}/${encodeURIComponent(rawKey.toLowerCase())}`);
    const hit = await cache.match(key);
    const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= limits.max) return false;
    await cache.put(key, new Response(String(count + 1), {
      headers: { 'Cache-Control': `max-age=${limits.windowSeconds}` },
    }));
    return true;
  } catch (error) {
    console.error('review: rate limit cache failed', error);
    return seen <= limits.maxDegraded;
  }
}

async function withinReviewRateLimit(reviewerEmail: string): Promise<boolean> {
  return withinNamedRateLimit('review', reviewerEmail, REVIEW_RATE_LIMIT);
}

function signInGateHtml(nextPath: string, opts: { passwordEnabled: boolean; googleEnabled: boolean }): Response {
  const safeNext = sanitizeReturnPath(nextPath, TRANSLATE_PATH);
  const safeNextJson = JSON.stringify(safeNext).replace(/</g, '\\u003c');
  const cspNonce = randomBase64Url(16);
  const loginHref = `${AUTH_GOOGLE_LOGIN_PATH}?next=${encodeURIComponent(safeNext)}&email_consent=1`;
  const nextPathname = safeNext.split(/[?#]/)[0] ?? '';
  const forAdmin = nextPathname === ADMIN_PATH || nextPathname === ADMIN_SLASH_PATH;
  const gate = forAdmin
    ? {
        page: 'Admin Console',
        heading: 'Admin Console',
        sub: 'Sign in with an administrator account to manage users and feedback.',
        resetNext: ADMIN_PATH,
      }
    : {
        page: 'Translation Review',
        heading: 'Language Review Workbench',
        sub: 'Sign in to review translations and suggest edits for your assigned languages.',
        resetNext: TRANSLATE_PATH,
      };
  const passwordFormHtml = opts.passwordEnabled
    ? `<div class="tabs" role="group" aria-label="Sign in options">
        <button type="button" class="tab" id="mode-login" aria-pressed="true">Sign in</button>
        <button type="button" class="tab" id="mode-register" aria-pressed="false">Create account</button>
      </div>
      <form id="auth-form" class="form" novalidate>
        <div class="field" id="name-field" hidden>
          <label for="auth-name">Name (optional)</label>
          <input id="auth-name" name="name" type="text" maxlength="120" autocomplete="name" placeholder="Your display name" />
        </div>
        <div class="field">
          <label for="auth-email">Email</label>
          <input id="auth-email" name="email" type="email" maxlength="254" autocomplete="email" required placeholder="you@example.org" />
        </div>
        <div class="field">
          <label for="auth-password">Password</label>
          <div class="pw-wrap">
            <input id="auth-password" name="password" type="password" maxlength="128" autocomplete="current-password" required placeholder="Enter your password" />
            <button type="button" class="pw-toggle" id="pw-toggle" aria-pressed="false" aria-label="Show password">Show</button>
          </div>
          <small class="hint" id="pw-hint" hidden>At least ${MIN_PASSWORD_LEN} characters; avoid common words or your email.</small>
        </div>
        <div class="field" id="confirm-field" hidden>
          <label for="auth-confirm">Confirm password</label>
          <input id="auth-confirm" name="confirmPassword" type="password" maxlength="128" autocomplete="new-password" placeholder="Re-enter your password" />
        </div>
        <label class="consent-row" id="consent-field" hidden>
          <input id="auth-email-consent" name="emailConsent" type="checkbox" />
          <span>I agree to receive account and occasional project update emails from mikdash.app (you can unsubscribe anytime).</span>
        </label>
        <div class="err" id="auth-err" role="alert" hidden></div>
        <button type="submit" class="btn" id="auth-submit">Sign in</button>
        <button type="button" class="link-btn" id="forgot-link">Forgot password?</button>
      </form>
      <form id="forgot-form" class="form" novalidate hidden>
        <p class="sub" style="margin:0;text-align:left">Enter your email address and we will send you a password reset link.</p>
        <div class="field">
          <label for="forgot-email">Email</label>
          <input id="forgot-email" name="email" type="email" maxlength="254" autocomplete="email" required placeholder="you@example.org" />
        </div>
        <div class="err" id="forgot-msg" role="status" hidden></div>
        <button type="submit" class="btn" id="forgot-submit">Send reset link</button>
        <button type="button" class="link-btn" id="forgot-back">Back to sign in</button>
      </form>
      <form id="reset-form" class="form" novalidate hidden>
        <p class="sub" style="margin:0;text-align:left">Choose a new password for your account.</p>
        <div class="field">
          <label for="reset-pw-new">New password</label>
          <input id="reset-pw-new" name="newPassword" type="password" maxlength="128" autocomplete="new-password" required placeholder="Create a new password" />
        </div>
        <div class="field">
          <label for="reset-pw-confirm">Confirm new password</label>
          <input id="reset-pw-confirm" name="confirmNewPassword" type="password" maxlength="128" autocomplete="new-password" required placeholder="Re-enter your new password" />
        </div>
        <div class="err" id="reset-err" role="alert" hidden></div>
        <button type="submit" class="btn" id="reset-submit">Reset password</button>
      </form>
      <form id="force-pw-form" class="form" novalidate hidden>
        <p class="sub" style="margin:0;text-align:left">For your security, please choose a new password before continuing.</p>
        <div class="field">
          <label for="force-pw-new">New password</label>
          <div class="pw-wrap">
            <input id="force-pw-new" name="newPassword" type="password" maxlength="128" autocomplete="new-password" required placeholder="Create a new password" />
            <button type="button" class="pw-toggle" id="force-pw-toggle" aria-pressed="false" aria-label="Show password">Show</button>
          </div>
          <small class="hint">At least ${MIN_PASSWORD_LEN} characters; avoid common words, your email, or your temporary password.</small>
        </div>
        <div class="field">
          <label for="force-pw-confirm">Confirm new password</label>
          <input id="force-pw-confirm" name="confirmNewPassword" type="password" maxlength="128" autocomplete="new-password" required placeholder="Re-enter your new password" />
        </div>
        <div class="err" id="force-pw-err" role="alert" hidden></div>
        <button type="submit" class="btn" id="force-pw-submit">Update password &amp; continue</button>
      </form>`
    : '';
  const dividerHtml = opts.passwordEnabled && opts.googleEnabled
    ? '<div class="divider" id="auth-divider"><span>or</span></div>'
    : '';
  const googleHtml = opts.googleEnabled
    ? `<a class="btn${opts.passwordEnabled ? ' btn-alt' : ''}" id="google-btn" href="${loginHref}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.35 11.1H12v3.2h5.35c-.25 1.4-1.55 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.56-2.46C16.68 3.96 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.2 0 8.64-3.65 8.64-8.8 0-.59-.06-1.04-.14-1.1z"/></svg>
        <span>Sign in with Google</span>
      </a>
      <p class="hint" style="margin:6px 0 0;text-align:center">By creating an account with Google, you agree to receive account and occasional project update emails from mikdash.app (opt out anytime in My Account).</p>`
    : '';
  const scriptHtml = opts.passwordEnabled
    ? `<script nonce="${cspNonce}">
    (() => {
      const nextUrl = ${safeNextJson};
      const form = document.getElementById('auth-form');
      const modeLogin = document.getElementById('mode-login');
      const modeRegister = document.getElementById('mode-register');
      const nameField = document.getElementById('name-field');
      const nameInput = document.getElementById('auth-name');
      const emailInput = document.getElementById('auth-email');
      const pwInput = document.getElementById('auth-password');
      const pwToggle = document.getElementById('pw-toggle');
      const confirmField = document.getElementById('confirm-field');
      const confirmInput = document.getElementById('auth-confirm');
      const consentField = document.getElementById('consent-field');
      const consentInput = document.getElementById('auth-email-consent');
      const pwHint = document.getElementById('pw-hint');
      const errBox = document.getElementById('auth-err');
      const submitBtn = document.getElementById('auth-submit');
      const tabsEl = document.querySelector('.tabs');
      const dividerEl = document.getElementById('auth-divider');
      const googleBtn = document.getElementById('google-btn');
      const forceForm = document.getElementById('force-pw-form');
      const forceNewInput = document.getElementById('force-pw-new');
      const forceConfirmInput = document.getElementById('force-pw-confirm');
      const forceToggle = document.getElementById('force-pw-toggle');
      const forceErrBox = document.getElementById('force-pw-err');
      const forceSubmit = document.getElementById('force-pw-submit');
      let pendingCurrentPassword = '';
      let mode = 'login';
      const urlParams = new URLSearchParams(window.location.search);
      const inviteToken = (urlParams.get('invite') || '').trim();
      const inviteEmail = (urlParams.get('email') || '').trim();
      const resetToken = (urlParams.get('reset_password') || '').trim();
      const forgotLink = document.getElementById('forgot-link');
      const forgotForm = document.getElementById('forgot-form');
      const forgotEmail = document.getElementById('forgot-email');
      const forgotMsg = document.getElementById('forgot-msg');
      const forgotSubmit = document.getElementById('forgot-submit');
      const forgotBack = document.getElementById('forgot-back');
      const resetForm = document.getElementById('reset-form');
      const resetNew = document.getElementById('reset-pw-new');
      const resetConfirm = document.getElementById('reset-pw-confirm');
      const resetErr = document.getElementById('reset-err');
      const resetSubmit = document.getElementById('reset-submit');
      const messages = {
        invalid_credentials: 'Incorrect email or password.',
        account_unavailable: 'Unable to create an account with this email. If you already have an account, please sign in.',
        invalid_invite: 'This invite link is invalid, expired, or has already been used.',
        email_consent_required: 'Please agree to receive emails from mikdash.app to create an account.',
        invalid_token: 'This reset link is invalid, expired, or has already been used.',
        email_not_configured: 'Password reset emails are not configured on this server yet.',
        password_too_short: 'Password must be at least ${MIN_PASSWORD_LEN} characters.',
        password_too_long: 'Password must be ${MAX_PASSWORD_LEN} characters or fewer.',
        password_too_weak: 'Please choose a stronger password that is not common or based on your email.',
        password_unchanged: 'Your new password must be different from your temporary password.',
        invalid_current_password: 'Your session expired. Please sign in again.',
        invalid_email: 'Please enter a valid email address.',
        rate_limited: 'Too many attempts. Please wait a few minutes and try again.',
        auth_not_configured: 'Sign-in is not yet configured for this environment.',
      };
      const setErr = (msg) => {
        if (!msg) { errBox.hidden = true; errBox.textContent = ''; return; }
        errBox.hidden = false;
        errBox.textContent = msg;
      };
      const setForceErr = (msg) => {
        if (!msg) { forceErrBox.hidden = true; forceErrBox.textContent = ''; return; }
        forceErrBox.hidden = false;
        forceErrBox.textContent = msg;
      };
      forceToggle.addEventListener('click', () => {
        const show = forceNewInput.type === 'password';
        forceNewInput.type = show ? 'text' : 'password';
        forceConfirmInput.type = show ? 'text' : 'password';
        forceToggle.setAttribute('aria-pressed', String(show));
        forceToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        forceToggle.textContent = show ? 'Hide' : 'Show';
      });
      forceForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        setForceErr('');
        const nextPw = forceNewInput.value;
        if (nextPw.length < ${MIN_PASSWORD_LEN}) { setForceErr(messages.password_too_short); return; }
        if (forceConfirmInput.value !== nextPw) { setForceErr('Passwords do not match.'); return; }
        if (nextPw === pendingCurrentPassword) { setForceErr(messages.password_unchanged); return; }
        forceSubmit.disabled = true;
        forceSubmit.textContent = 'Updating password…';
        try {
          const resp = await fetch('${AUTH_PASSWORD_PATH}', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ currentPassword: pendingCurrentPassword, newPassword: nextPw }),
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            setForceErr(messages[data.error] || 'Could not update password. Please try again.');
            return;
          }
          pendingCurrentPassword = '';
          window.location.assign(nextUrl);
        } catch {
          setForceErr('Network error. Please try again.');
        } finally {
          forceSubmit.disabled = false;
          forceSubmit.textContent = 'Update password & continue';
        }
      });
      pwToggle.addEventListener('click', () => {
        const show = pwInput.type === 'password';
        pwInput.type = show ? 'text' : 'password';
        confirmInput.type = show ? 'text' : 'password';
        pwToggle.setAttribute('aria-pressed', String(show));
        pwToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        pwToggle.textContent = show ? 'Hide' : 'Show';
      });
      const setMode = (next) => {
        mode = next;
        const reg = next === 'register';
        modeLogin.setAttribute('aria-pressed', String(!reg));
        modeRegister.setAttribute('aria-pressed', String(reg));
        nameField.hidden = !reg;
        confirmField.hidden = !reg;
        if (consentField) consentField.hidden = !reg;
        pwHint.hidden = !reg;
        pwInput.setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
        pwInput.setAttribute('placeholder', reg ? 'Create a password' : 'Enter your password');
        if (!reg) confirmInput.value = '';
        submitBtn.textContent = reg ? 'Create account' : 'Sign in';
        setErr('');
      };
      modeLogin.addEventListener('click', () => setMode('login'));
      modeRegister.addEventListener('click', () => setMode('register'));
      if (forgotLink && forgotForm && forgotBack) {
        forgotLink.addEventListener('click', () => {
          form.hidden = true;
          if (tabsEl) tabsEl.hidden = true;
          forgotForm.hidden = false;
          forgotEmail.value = emailInput.value.trim();
          forgotEmail.focus();
        });
        forgotBack.addEventListener('click', () => {
          forgotForm.hidden = true;
          form.hidden = false;
          if (tabsEl) tabsEl.hidden = false;
          forgotMsg.hidden = true;
        });
        forgotForm.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          forgotMsg.hidden = true;
          const email = forgotEmail.value.trim();
          if (!email) { forgotMsg.hidden = false; forgotMsg.textContent = 'Please enter your email address.'; return; }
          forgotSubmit.disabled = true;
          try {
            const resp = await fetch('${AUTH_FORGOT_PASSWORD_PATH}', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ email, next: '${gate.resetNext}' }),
            });
            const data = await resp.json().catch(() => ({}));
            forgotMsg.hidden = false;
            forgotMsg.textContent = resp.ok && data.ok
              ? 'If an account matches that email, a reset link is on its way.'
              : (messages[data.error] || 'Could not send reset email. Please try again.');
          } catch {
            forgotMsg.hidden = false;
            forgotMsg.textContent = 'Network error. Please try again.';
          } finally {
            forgotSubmit.disabled = false;
          }
        });
      }
      if (resetToken && resetForm) {
        form.hidden = true;
        if (tabsEl) tabsEl.hidden = true;
        if (dividerEl) dividerEl.hidden = true;
        if (googleBtn) googleBtn.hidden = true;
        resetForm.hidden = false;
        resetForm.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          resetErr.hidden = true;
          const nextPw = resetNew.value;
          if (nextPw.length < ${MIN_PASSWORD_LEN}) { resetErr.hidden = false; resetErr.textContent = messages.password_too_short; return; }
          if (resetConfirm.value !== nextPw) { resetErr.hidden = false; resetErr.textContent = 'Passwords do not match.'; return; }
          resetSubmit.disabled = true;
          try {
            const resp = await fetch('${AUTH_RESET_PASSWORD_PATH}', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ token: resetToken, newPassword: nextPw }),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data.ok) {
              resetErr.hidden = false;
              resetErr.textContent = messages[data.error] || 'Could not reset password. Please try again.';
              return;
            }
            window.location.assign(nextUrl.split('?')[0] || '${gate.resetNext}');
          } catch {
            resetErr.hidden = false;
            resetErr.textContent = 'Network error. Please try again.';
          } finally {
            resetSubmit.disabled = false;
          }
        });
      }
      if (inviteToken) {
        if (inviteEmail) emailInput.value = inviteEmail;
        setMode('register');
        submitBtn.textContent = 'Accept invite & create account';
      }
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        setErr('');
        const email = emailInput.value.trim();
        const password = pwInput.value;
        if (!email || !password) { setErr('Please enter your email and password.'); return; }
        if (mode === 'register') {
          if (password.length < ${MIN_PASSWORD_LEN}) { setErr(messages.password_too_short); return; }
          if (confirmInput.value !== password) { setErr('Passwords do not match.'); return; }
          if (consentInput && !consentInput.checked) { setErr(messages.email_consent_required); return; }
        }
        submitBtn.disabled = true;
        submitBtn.textContent = mode === 'register' ? 'Creating account…' : 'Signing in…';
        try {
          const endpoint = mode === 'register' ? '${AUTH_REGISTER_PATH}' : '${AUTH_LOGIN_PATH}';
          const payload = mode === 'register'
            ? { email, password, name: nameInput.value.trim(), emailConsent: Boolean(consentInput && consentInput.checked), ...(inviteToken ? { inviteToken } : {}) }
            : { email, password };
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload),
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            setErr(messages[data.error] || 'Could not sign in. Please try again.');
            return;
          }
          if (data.mustChangePassword) {
            pendingCurrentPassword = password;
            form.hidden = true;
            if (tabsEl) tabsEl.hidden = true;
            if (dividerEl) dividerEl.hidden = true;
            if (googleBtn) googleBtn.hidden = true;
            forceForm.hidden = false;
            forceNewInput.focus();
            return;
          }
          window.location.assign(nextUrl);
        } catch {
          setErr('Network error. Please try again.');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'register' ? 'Create account' : 'Sign in';
        }
      });
    })();
  </script>`
    : '';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Sign In · ${gate.page} · Third Beis HaMikdash</title>
  <style>
    *,*::before,*::after{box-sizing:border-box}
    [hidden]{display:none!important}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0a0d;color:#f3ead6;font-family:system-ui,-apple-system,sans-serif;padding:20px}
    main{width:min(440px,100%);padding:28px;border:1px solid rgba(226,182,90,.36);border-radius:12px;background:#15120f;text-align:center}
    .kicker{margin:0 0 6px;font-size:.76rem;letter-spacing:.12em;text-transform:uppercase;color:#e2b65a}
    h1{margin:0 0 8px;font-size:1.5rem;font-family:Georgia,serif;font-weight:600;color:#f3ead6}
    .sub{margin:0 0 20px;line-height:1.5;color:#c9bfa9;font-size:.93rem}
    .tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:9px;background:#0e0c0a;border:1px solid rgba(226,182,90,.2);margin-bottom:16px}
    .tab{min-height:44px;border:0;border-radius:7px;background:transparent;color:#c9bfa9;font:600 .92rem/1 system-ui,-apple-system,sans-serif;cursor:pointer}
    .tab[aria-pressed="true"]{background:rgba(226,182,90,.18);color:#f3ead6}
    .form{display:grid;gap:12px;text-align:left}
    .field{display:grid;gap:6px}
    label{font-size:.86rem;font-weight:600;color:#d6ccb6}
    input{width:100%;min-height:44px;padding:10px 12px;border-radius:8px;border:1px solid rgba(226,182,90,.28);background:#0c0a0d;color:#f3ead6;font-size:16px;font-family:inherit}
    input:focus{outline:2px solid #e2b65a;outline-offset:1px;border-color:#e2b65a}
    .pw-wrap{display:flex;gap:8px;align-items:stretch}
    .pw-wrap input{flex:1;min-width:0}
    .pw-toggle{min-width:56px;min-height:44px;padding:0 12px;border-radius:8px;border:1px solid rgba(226,182,90,.28);background:#0c0a0d;color:#d6ccb6;font:600 .84rem/1 system-ui,-apple-system,sans-serif;cursor:pointer}
    .pw-toggle:hover{border-color:#e2b65a;color:#e2b65a}
    .hint{font-size:.8rem;color:#b8ad96}
    .consent-row{display:flex;align-items:flex-start;gap:10px;font-size:.84rem;line-height:1.45;color:#d6ccb6;cursor:pointer;min-height:44px;padding:4px 0}
    .consent-row input{width:18px;height:18px;min-height:18px;margin-top:2px;flex:none;accent-color:#e2b65a}
    .err{padding:10px 12px;border-radius:8px;border:1px solid rgba(224,108,108,.45);background:rgba(180,52,52,.18);color:#f8c7c7;font-size:.88rem;line-height:1.4}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:46px;padding:10px 18px;border:0;border-radius:8px;background:#e2b65a;color:#161108;font-weight:600;font-size:.96rem;text-decoration:none;cursor:pointer;font-family:inherit;margin-top:4px}
    .btn:hover:not(:disabled){background:#efc973}
    .btn:disabled{opacity:.6;cursor:wait}
    .btn-alt{background:transparent;border:1px solid rgba(226,182,90,.38);color:#f3ead6}
    .btn-alt:hover{background:rgba(226,182,90,.12)}
    .divider{display:flex;align-items:center;gap:10px;margin:16px 0 12px;color:#9e9480;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em}
    .divider::before,.divider::after{content:"";flex:1;height:1px;background:rgba(226,182,90,.2)}
    .back{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 12px;margin-top:12px;color:#c9bfa9;font-size:.88rem;text-decoration:none}
    .back:hover{color:#e2b65a;text-decoration:underline}
    .link-btn{background:none;border:0;color:#e2b65a;font:500 .88rem/1 system-ui,-apple-system,sans-serif;cursor:pointer;min-height:36px;padding:4px 8px;text-decoration:underline;justify-self:center}
    @media (max-height:450px){body{padding:12px}main{padding:18px 22px}.sub{margin-bottom:12px}}
    @media (max-height:450px) and (pointer:fine){.tab,input,.pw-toggle,.back{min-height:36px}.btn{min-height:40px}}
    @media (pointer:coarse){.link-btn{min-height:44px}}
  </style>
</head>
<body>
  <main>
    <p class="kicker">Third Beis HaMikdash</p>
    <h1>${gate.heading}</h1>
    <p class="sub">${gate.sub}</p>
    ${passwordFormHtml}
    ${dividerHtml}
    ${googleHtml}
    <a class="back" href="/">Return to The Third Beis HaMikdash</a>
  </main>
  ${scriptHtml}
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${cspNonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

const GOOGLE_PAGE = {
  en: ['Signed in', 'Google account linked', 'you can close this window', 'Return to Mikdash'],
  he: ['נכנסתם לחשבון', 'חשבון גוגל קושר בהצלחה', 'אפשר לסגור את החלון', 'חזרה לבית המקדש'],
  yi: ['איר זענט אַריין אין קאָנטע', 'די גוגל־קאָנטע איז איצט פאַרבונדן', 'איר קענט פאַרמאַכן דאָס פענצטער', 'צוריק צום בית המקדש'],
  fr: ['Connexion réussie', 'Compte Google associé', 'vous pouvez fermer cette fenêtre', 'Retour à Mikdash'],
  es: ['Sesión iniciada', 'Cuenta de Google vinculada', 'puede cerrar esta ventana', 'Volver a Mikdash'],
  ru: ['Вход выполнен', 'Аккаунт Google привязан', 'можно закрыть это окно', 'Вернуться в Микдаш'],
} as const;
function googleLang(value: unknown): keyof typeof GOOGLE_PAGE {
  return typeof value === 'string' && Object.hasOwn(GOOGLE_PAGE, value) ? value as keyof typeof GOOGLE_PAGE : 'en';
}

/** No app shell or credentials in the popup. Only fixed result codes reach the opener. */
function googleResultHtml(
  tx: { popup?: unknown; mode?: unknown; attemptId?: unknown; lang?: unknown; next?: unknown; emailConsent?: unknown } | null,
  status: number, error?: string,
): Response {
  const mode = tx?.mode === 'link' ? 'link' : 'login';
  const lang = googleLang(tx?.lang);
  if (error && !tx?.popup && lang === 'en' && mode === 'login' && error !== 'google_link_exists') {
    const response = reviewErrorHtml(status, error, tx);
    response.headers.set('X-Auth-Error', error);
    return response;
  }
  const [signed, linked, close, back] = GOOGLE_PAGE[lang];
  const nonce = randomBase64Url(18);
  const message = JSON.stringify({ type: 'mikdash-auth-complete', ok: !error, mode, attemptId: tx?.attemptId, error }).replaceAll('<', '\\u003c');
  const text = error ? accountErrorText(error, lang) : mode === 'link' ? linked : signed;
  const script = tx?.popup ? `<script nonce="${nonce}">
  const result = ${message};
  try {
    const channel = new BroadcastChannel('mikdash-auth');
    channel.postMessage(result);
    channel.close();
  } catch {}
  try { window.opener?.postMessage(result, window.location.origin); } catch {}
  window.close();
</script>` : '';
  return new Response(`<!doctype html>
<html lang="${lang}" dir="${lang === 'he' || lang === 'yi' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text}</title>
<style>body{display:grid;min-height:90vh;place-items:center;background:#15120f;color:#f3ead6;font:1.1rem/1.5 system-ui;text-align:center}main{max-width:32em;padding:1em}a{display:inline-flex;align-items:center;min-height:44px;color:#e0be5a}</style>
<main><p>${text}${tx?.popup ? ' — ' + close + '.' : ''}</p><a href="/">${back}</a></main>
${script}</html>`, {
    status,
    headers: {
      ...(error ? { 'X-Auth-Error': error } : {}),
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

function reviewErrorHtml(
  status: number,
  code: string,
  retryTx: { readonly next?: unknown; readonly emailConsent?: unknown; readonly mode?: unknown } | null = null,
): Response {
  const messages: Record<string, [string, string]> = {
    auth_not_configured: ['Sign-in unavailable', 'Sign-in is not yet configured for this environment.'],
    not_authenticated: ['Sign in again', 'Your session has ended or changed. Sign in again before linking Google.'],
    oauth_cancelled: ['Sign-in cancelled', 'You did not finish signing in with Google. Nothing was changed, and the whole site works without an account.'],
    oauth_failed: ['Sign-in failed', 'We could not complete Google sign-in. Please try again.'],
    oauth_state_invalid: ['Sign-in expired', 'Your sign-in session expired or did not match. Please try again.'],
    id_token_invalid: ['Sign-in denied', 'Your Google account could not be verified. Please make sure your email is verified and try again.'],
    unsubscribe_unavailable: ['Unsubscribe unavailable', 'We cannot change email preferences right now. Please try the link again later.'],
    unsubscribe_link_invalid: ['This unsubscribe link does not work', 'The link is incomplete or out of date. Open the link from the most recent email, or sign in and turn off update emails in My Account.'],
    unsubscribe_failed: ['We could not unsubscribe you', 'Something went wrong on our side and your email preferences did not change. Please try the link again.'],
    server_error: ['Something went wrong', 'The page could not be loaded. Please try again.'],
    auth_lookup_failed: ['Something went wrong', 'We could not check your account. Please try again.'],
    admin_required: ['Administrator access required', 'The account you are signed in with is not an administrator. To open the Admin Console, sign out and sign in with an administrator account.'],
  };
  const [title, body] = messages[code] ?? ['Access denied', 'This page requires authorized access.'];
  // Return people to the page they started from; without a valid sign-in cookie that is the home page, never /translate.
  const retryNext = sanitizeReturnPath(typeof retryTx?.next === 'string' ? retryTx.next : null, '/');
  const retryConsent = retryTx?.emailConsent === true ? '&amp;email_consent=1' : '';
  const retry = code === 'oauth_cancelled' || code === 'oauth_failed' || code === 'oauth_state_invalid' || code === 'id_token_invalid'
    ? `<p><a href="${AUTH_GOOGLE_LOGIN_PATH}?next=${encodeURIComponent(retryNext)}${retryConsent}">Try again</a></p>`
    : '';
  // Signing out needs a same-origin POST, so this page alone carries one nonce-guarded script.
  const canSignOut = code === 'admin_required';
  const cspNonce = canSignOut ? randomBase64Url(16) : '';
  const signOut = canSignOut
    ? `<p><button type="button" id="sign-out">Sign out</button></p>
    <p id="sign-out-status" role="status"></p>
    <script nonce="${cspNonce}">
      (() => {
        const button = document.getElementById('sign-out');
        const status = document.getElementById('sign-out-status');
        button.addEventListener('click', async () => {
          if (button.getAttribute('aria-disabled') === 'true') return;
          button.setAttribute('aria-disabled', 'true');
          status.textContent = 'Signing out…';
          try {
            const resp = await fetch('${AUTH_LOGOUT_PATH}', { method: 'POST', credentials: 'same-origin' });
            if (!resp.ok) throw new Error('sign_out_failed');
            window.location.assign('${ADMIN_PATH}');
          } catch {
            button.removeAttribute('aria-disabled');
            status.textContent = 'Could not sign out. Please try again.';
          }
        });
      })();
    </script>`
    : '';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${title} · Third Beis HaMikdash</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0a0d;color:#f3ead6;font-family:system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box}
    main{max-width:460px;padding:28px;border:1px solid rgba(226,182,90,.35);border-radius:10px;background:#15120f}
    h1{margin:0 0 10px;font-size:1.35rem;color:#e2b65a}
    p{margin:0 0 16px;line-height:1.55;color:#d6ccb6}
    a,button{color:#e2b65a;display:inline-flex;align-items:center;min-height:44px}
    button{padding:0 18px;border:1px solid rgba(226,182,90,.45);border-radius:8px;background:transparent;font:inherit;cursor:pointer}
    button:hover{background:rgba(226,182,90,.12)}
    :focus-visible{outline:2px solid #e2b65a;outline-offset:2px}
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${body}</p>
    ${retry}
    ${signOut}
    <p><a href="/">Return to The Third Beis HaMikdash</a></p>
  </main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      ...(canSignOut
        ? { 'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${cspNonce}'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` }
        : {}),
    },
  });
}

/** `bodyHtml` is built only from fixed copy and URL-encoded values. */
function unsubscribePageHtml(title: string, bodyHtml: string): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${title} · Third Beis HaMikdash</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0a0d;color:#f3ead6;font-family:system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box}
    main{max-width:460px;padding:28px;border:1px solid rgba(226,182,90,.35);border-radius:10px;background:#15120f}
    h1{margin:0 0 10px;font-size:1.35rem;color:#e2b65a}
    p{margin:0 0 14px;line-height:1.55;color:#d6ccb6}
    a{color:#e2b65a;display:inline-flex;align-items:center;min-height:44px}
    button{min-height:44px;margin:0 0 10px;padding:10px 20px;border:0;border-radius:6px;background:#e2b65a;color:#1a1208;font:600 1rem system-ui,-apple-system,sans-serif;cursor:pointer}
    :is(a,button):focus-visible{outline:3px solid #fff;outline-offset:2px}
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    ${bodyHtml}
  </main>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

function proofCookie(url: URL, attempt: string): string {
  return `${cookieNames(url).session}_google_link_${attempt}`;
}

/** Bound to this transaction and the exact session that proved the password, even across two tabs. */
async function validLinkProof(request: Request, url: URL, attempt: string, secret: string): Promise<boolean> {
  const raw = readCookie(request, proofCookie(url, attempt));
  const session = readCookie(request, cookieNames(url).session);
  if (!raw || !session || !GOOGLE_ATTEMPT.test(attempt)) return false;
  const proof = await verifyCookiePayload(raw, secret);
  return proof?.purpose === 'google_link' && proof.attempt === attempt && proof.session === await sha256Base64Url(session);
}

async function changeGoogleAccess(request: Request, env: Env, url: URL, headers: Record<string, string>): Promise<Response> {
  const fail = (status: number, error: string) => json({ ok: false, error }, status, headers);
  const secret = getSessionSecret(env);
  if (!env.DB || !secret) return fail(503, 'auth_not_configured');
  if (request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return fail(415, 'unsupported_media_type');
  try {
    const identity = await resolveRequestIdentity(request, env, url);
    if (!identity?.userId || identity.mustChangePassword) return fail(401, 'not_authenticated');
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!await withinNamedRateLimit('google_access', `${ip}:${identity.email}`, LOGIN_PAIR_RATE_LIMIT)) return fail(429, 'rate_limited');
    const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return fail(400, 'invalid_json'); }
    if (!isRecord(input) || typeof input.currentPassword !== 'string') return fail(400, 'invalid_body');
    const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ? AND session_version = ?')
      .bind(identity.userId, identity.sessionVersion).first<{ password_hash: string }>();
    if (!row?.password_hash || !await verifyPassword(input.currentPassword, row.password_hash)) return fail(401, 'invalid_current_password');
    const names = cookieNames(url);
    const now = Math.floor(Date.now() / 1000);
    const response = json({ ok: true }, 200, headers);
    if (url.pathname === '/auth/google/link-auth') {
      const attempt = input.attemptId;
      const session = readCookie(request, names.session);
      if (!session || typeof attempt !== 'string' || !GOOGLE_ATTEMPT.test(attempt)) return fail(400, 'invalid_body');
      const proof = await signCookiePayload({
        purpose: 'google_link', attempt, session: await sha256Base64Url(session), exp: now + GOOGLE_PROOF_TTL,
      }, secret);
      response.headers.append('Set-Cookie', buildCookieHeader(proofCookie(url, attempt), proof, GOOGLE_PROOF_TTL, names.secure));
    } else {
      // Revoke old Google sessions too. Never remove the only credential.
      const saved = await env.DB.prepare(
        `UPDATE users SET provider = 'password', provider_sub = email, updated_at = ?, session_version = session_version + 1
         WHERE id = ? AND session_version = ? AND provider = 'google' AND password_hash != ''
         RETURNING session_version`,
      ).bind(new Date().toISOString(), identity.userId, identity.sessionVersion).first<{ session_version: number }>();
      if (!saved) return fail(401, 'not_authenticated');
      const session = await signCookiePayload({
        v: 1, uid: identity.userId, sub: identity.email, email: identity.email, name: identity.name, authProvider: 'password',
        sv: saved.session_version, iat: now, exp: now + SESSION_TTL_SECONDS,
      }, secret);
      response.headers.append('Set-Cookie', buildCookieHeader(names.session, session, SESSION_TTL_SECONDS, names.secure));
      await sendGoogleLinkNotification(env, identity.email, false);
    }
    return response;
  } catch (error) {
    if (error instanceof Rejected) return fail(error.status, error.code);
    console.error('auth: Google access change failed', error);
    return fail(500, 'server_error');
  }
}

async function handleAuthRoute(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname === AUTH_GOOGLE_LOGIN_PATH) {
    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
    }
    const mode = url.searchParams.get('mode') === 'link' ? 'link' : 'login';
    const popup = url.searchParams.get('popup') === '1';
    const requested = url.searchParams.get('attemptId') ?? '';
    const attemptId = GOOGLE_ATTEMPT.test(requested) ? requested : randomBase64Url(18);
    const lang = googleLang(url.searchParams.get('lang'));
    const fail = (status: number, error: string) => googleResultHtml({ mode, popup, attemptId, lang }, status, error);
    const google = getGoogleAuthConfig(env);
    if (!google) return fail(503, 'auth_not_configured');
    let linkUserId: number | undefined;
    if (mode === 'link') {
      try {
        const session = await resolveRequestIdentity(request, env, url);
        if (!session?.userId || session.mustChangePassword) return fail(401, 'not_authenticated');
        if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return fail(403, 'origin_not_allowed');
        if (!await validLinkProof(request, url, attemptId, google.sessionSecret)) return fail(403, 'google_reauth_required');
        linkUserId = session.userId;
      } catch {
        return fail(503, 'auth_lookup_failed');
      }
    }
    const state = `${attemptId}.${randomBase64Url(24)}`;
    const nonce = randomBase64Url(24);
    const codeVerifier = randomBase64Url(32);
    const codeChallenge = await sha256Base64Url(codeVerifier);
    const next = sanitizeReturnPath(url.searchParams.get('next'), mode === 'link' ? '/' : TRANSLATE_PATH);
    const emailConsent = mode === 'login' && url.searchParams.get('email_consent') === '1';
    const nowSec = Math.floor(Date.now() / 1000);
    const txCookie = await signCookiePayload(
      { v: 1, state, nonce, codeVerifier, next, emailConsent, popup, mode, linkUserId, attemptId, lang, exp: nowSec + OAUTH_TX_TTL_SECONDS },
      google.sessionSecret,
    );
    const names = cookieNames(url, state);
    const authUrl = new URL(GOOGLE_AUTH_URL);
    authUrl.searchParams.set('client_id', google.clientId);
    authUrl.searchParams.set('redirect_uri', `${url.origin}${AUTH_GOOGLE_CALLBACK_PATH}`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('nonce', nonce);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');
    return new Response(null, {
      status: 302,
      headers: {
        Location: authUrl.toString(),
        'Set-Cookie': buildCookieHeader(names.oauth, txCookie, OAUTH_TX_TTL_SECONDS, names.secure),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (url.pathname === AUTH_GOOGLE_CALLBACK_PATH) {
    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
    }
    const google = getGoogleAuthConfig(env);
    const names = cookieNames(url);
    const clearOauth = buildCookieHeader(names.oauth, '', 0, names.secure);
    const txRaw = readCookie(request, names.oauth);
    const secret = getSessionSecret(env);
    const tx = txRaw && secret ? await verifyCookiePayload(txRaw, secret) : null;
    // Never take the presentation, link target or mode from callback query parameters.
    const mode = tx?.mode === 'link' ? 'link' : 'login';
    const attempt = typeof tx?.attemptId === 'string' ? tx.attemptId : '';
    const clearTransaction = (resp: Response) => {
      resp.headers.append('Set-Cookie', clearOauth);
      if (mode === 'link' && GOOGLE_ATTEMPT.test(attempt)) {
        resp.headers.append('Set-Cookie', buildCookieHeader(proofCookie(url, attempt), '', 0, names.secure));
      }
    };
    const fail = (status: number, error: string): Response => {
      const resp = googleResultHtml(tx, status, error);
      clearTransaction(resp);
      return resp;
    };
    if (!google) return fail(503, 'auth_not_configured');
    const oauthError = url.searchParams.get('error');
    const code = url.searchParams.get('code')?.trim() ?? '';
    const queryState = url.searchParams.get('state')?.trim() ?? '';
    if (
      !queryState
      || !tx
      || tx.v !== 1
      || typeof tx.state !== 'string'
      || typeof tx.nonce !== 'string'
      || typeof tx.codeVerifier !== 'string'
      || !constantTimeEqual(queryState, tx.state)
    ) return fail(400, 'oauth_state_invalid');
    if (oauthError) return fail(400, oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed');
    if (!code) return fail(400, 'oauth_state_invalid');

    let linkSession: Awaited<ReturnType<typeof resolveRequestIdentity>> = null;
    if (mode === 'link') {
      try {
        linkSession = await resolveRequestIdentity(request, env, url);
      } catch {
        return fail(503, 'auth_lookup_failed');
      }
      if (!linkSession?.userId || linkSession.mustChangePassword || linkSession.userId !== tx.linkUserId) {
        return fail(401, 'not_authenticated');
      }
      if (!await validLinkProof(request, url, attempt, google.sessionSecret)) return fail(403, 'google_reauth_required');
    }

    let tokenResp: Response;
    try {
      tokenResp = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({
          code,
          client_id: google.clientId,
          client_secret: google.clientSecret,
          redirect_uri: `${url.origin}${AUTH_GOOGLE_CALLBACK_PATH}`,
          grant_type: 'authorization_code',
          code_verifier: tx.codeVerifier,
        }).toString(),
      });
    } catch (error) {
      console.error('auth: token exchange failed', error);
      return fail(502, 'oauth_failed');
    }
    if (!tokenResp.ok) {
      console.error('auth: token exchange answered', tokenResp.status);
      return fail(400, 'oauth_failed');
    }
    let tokenJson: unknown;
    try {
      tokenJson = await tokenResp.json();
    } catch {
      return fail(502, 'oauth_failed');
    }
    const idToken = isRecord(tokenJson) && typeof tokenJson.id_token === 'string' ? tokenJson.id_token : '';
    let user: { sub: string; email: string; name: string; avatarUrl: string };
    try {
      user = await verifyGoogleIdToken(idToken, google.clientId, tx.nonce);
    } catch (error) {
      console.error('auth: id_token verification failed', error);
      return fail(403, 'id_token_invalid');
    }

    let sessionUserId: number | undefined;
    let sessionVersion = 1;
    let sessionName = user.name;
    let sessionEmail = user.email;
    try {
      if (linkSession) {
        if (!env.DB || !linkSession.userId || linkSession.sessionVersion === undefined) return fail(401, 'not_authenticated');
        // One atomic write. The guard prevents replacement on this account and
        // UNIQUE(provider, provider_sub) prevents claiming another account's Google ID.
        const linked = await env.DB.prepare(
          `UPDATE OR IGNORE users
           SET provider = 'google', provider_sub = ?, updated_at = ?,
               email_verified = CASE WHEN email = ? COLLATE NOCASE THEN 1 ELSE email_verified END
           WHERE id = ? AND email = ? AND session_version = ?
             AND (email_verified = 1 OR email = ? COLLATE NOCASE)
             AND provider != 'google'
           RETURNING id, email, display_name, session_version`,
        ).bind(user.sub, new Date().toISOString(), user.email, linkSession.userId,
          linkSession.email, linkSession.sessionVersion, user.email).first<GoogleUserRow>();
        if (!linked) {
          const current = await env.DB.prepare(
            'SELECT provider, provider_sub, email_verified FROM users WHERE id = ? AND session_version = ?',
          ).bind(linkSession.userId, linkSession.sessionVersion).first<UserRow>();
          if (!current) return fail(401, 'not_authenticated');
          if (!current.email_verified && linkSession.email !== user.email.toLowerCase()) return fail(403, 'email_verify_required');
          if (!hasGoogle(current)) return fail(409, 'google_already_linked');
          if (current.provider_sub !== user.sub) return fail(409, 'google_link_exists');
          // Repeating the same link changes nothing and sends no duplicate notice.
        } else {
          await sendGoogleLinkNotification(env, linked.email, true);
        }
        sessionUserId = linkSession.userId;
        sessionVersion = linkSession.sessionVersion;
        sessionName = linked?.display_name || linkSession.name;
        sessionEmail = linkSession.email;
      } else if (env.DB) {
        const saved = await upsertGoogleUser(env.DB, user, isAdminEmail(user.email, env), tx.emailConsent === true);
        if (!saved) return fail(409, 'google_link_exists');
        if (saved.newly_linked) await sendGoogleLinkNotification(env, saved.email, true);
        sessionUserId = saved.id;
        sessionVersion = saved.session_version;
        sessionName = saved.display_name || user.name;
        sessionEmail = saved.email;
      }
    } catch (error) {
      console.error('auth: Google account update failed', error);
      return fail(503, 'server_error');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const sessionValue = await signCookiePayload(
      { v: 1, uid: sessionUserId, sub: linkSession?.sub ?? user.sub, email: sessionEmail, name: sessionName,
        authProvider: linkSession?.authProvider ?? 'google_oidc', sv: sessionVersion, iat: nowSec, exp: nowSec + SESSION_TTL_SECONDS },
      google.sessionSecret,
    );
    const nextPath = sanitizeReturnPath(typeof tx.next === 'string' ? tx.next : null, TRANSLATE_PATH);
    const redirect = new URL(nextPath, url.origin);
    if (mode === 'link') redirect.searchParams.set('google_linked', attempt);
    const resp = tx.popup === true ? googleResultHtml(tx, 200) : new Response(null, {
      status: 302,
      headers: {
        Location: redirect.toString(),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
      },
    });
    clearTransaction(resp);
    resp.headers.append('Set-Cookie', buildCookieHeader(names.session, sessionValue, SESSION_TTL_SECONDS, names.secure));
    return resp;
  }

  const origins = allowedOrigins(env);
  const origin = request.headers.get('Origin');
  const crossSite = request.headers.get('Sec-Fetch-Site') === 'cross-site';
  const originAllowed = !crossSite && (origin === url.origin || (origin !== null && origins.has(origin)));
  const secHeaders = reviewSecurityHeaders(originAllowed ? origin : null);

  if (url.pathname === '/auth/google/link-auth' || url.pathname === '/auth/google/unlink') {
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST' });
    if (crossSite || origin !== url.origin) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    return changeGoogleAccess(request, env, url, secHeaders);
  }

  if (url.pathname === AUTH_REGISTER_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    const sessionSecret = getSessionSecret(env);
    if (!env.DB || !sessionSecret) return json({ ok: false, error: 'auth_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);

    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('register', ip, REGISTER_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);

      const email = oneLine(input.email, LIMITS.email + 1).toLowerCase();
      if (!email || email.length > LIMITS.email || !EMAIL_RE.test(email)) {
        return json({ ok: false, error: 'invalid_email' }, 400, secHeaders);
      }
      if (typeof input.password !== 'string') {
        return json({ ok: false, error: 'password_too_short' }, 400, secHeaders);
      }
      const pwError = validateNewPassword(input.password, email);
      if (pwError) {
        return json({ ok: false, error: pwError }, 400, secHeaders);
      }
      if (input.emailConsent !== true) {
        return json({ ok: false, error: 'email_consent_required' }, 400, secHeaders);
      }
      if (isAdminEmail(email, env)) {
        await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
        return json({ ok: false, error: 'account_unavailable' }, 409, secHeaders);
      }
      const displayName = oneLine(input.name, LIMITS.name) || email.split('@')[0]!;
      const inviteToken = typeof input.inviteToken === 'string' ? input.inviteToken.trim() : '';
      let created: { id: number; display_name: string; role: 'user' | 'admin'; session_version: number } | null = null;
      let emailVerified = false;
      let googleLinked = false;
      const passwordHash = await hashPassword(input.password);
      const nowIso = new Date().toISOString();

      if (inviteToken) {
        const redeemed = await redeemReviewerInvite(env.DB, inviteToken, email, passwordHash, displayName, isAdminEmail(email, env));
        created = redeemed;
        googleLinked = redeemed.hasGoogle;
        emailVerified = true;
        try {
          await env.DB.prepare(
            'UPDATE users SET marketing_emails_opt_in = 1, email_consent_at = ? WHERE id = ?',
          ).bind(nowIso, redeemed.id).run();
        } catch (err) {
          if (!isMissingEmailConsentColumnError(err)) console.error('auth: invite consent update failed', err);
        }
      } else {
        const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
          .bind(email).first<{ id: number }>();
        if (existing) {
          await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
          return json({ ok: false, error: 'account_unavailable' }, 409, secHeaders);
        }
        try {
          created = await env.DB.prepare(
            `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, password_hash, password_updated_at, session_version, email_verified, marketing_emails_opt_in, email_consent_at, updated_at, last_login_at)
             VALUES ('password', ?, ?, ?, '', 'user', ?, ?, 1, 0, 1, ?, ?, ?)
             RETURNING id, display_name, role, session_version`,
          )
            .bind(email, email, displayName, passwordHash, nowIso, nowIso, nowIso, nowIso)
            .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
        } catch (error) {
          if (isMissingEmailVerifiedColumnError(error) || isMissingEmailConsentColumnError(error)) {
            created = await env.DB.prepare(
              `INSERT INTO users (provider, provider_sub, email, display_name, avatar_url, role, password_hash, password_updated_at, session_version, updated_at, last_login_at)
               VALUES ('password', ?, ?, ?, '', 'user', ?, ?, 1, ?, ?)
               RETURNING id, display_name, role, session_version`,
            )
              .bind(email, email, displayName, passwordHash, nowIso, nowIso, nowIso)
              .first<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number }>();
          } else {
            const msg = error instanceof Error ? error.message : String(error);
            if (/UNIQUE/i.test(msg)) return json({ ok: false, error: 'account_unavailable' }, 409, secHeaders);
            throw error;
          }
        }
      }
      if (!created) return json({ ok: false, error: 'server_error' }, 500, secHeaders);

      const nowSec = Math.floor(Date.now() / 1000);
      let verificationEmailSent = false;
      if (!emailVerified && isEmailConfigured(env)) {
        try {
          const verifyToken = await createAuthToken(env.DB, created.id, email, 'verify_email', VERIFY_EMAIL_TTL_MS);
          const verifyUrl = `${url.origin}/?verify_email=${encodeURIComponent(verifyToken)}`;
          const sent = await sendVerificationEmail(env, { to: email, name: created.display_name, verifyUrl });
          verificationEmailSent = sent.sent;
        } catch (emailErr) {
          console.error('auth: verification email failed on register', emailErr);
        }
      }
      const sessionValue = await signCookiePayload(
        { v: 1, uid: created.id, sub: email, email, name: created.display_name, authProvider: 'password', sv: Number(created.session_version ?? 1), iat: nowSec, exp: nowSec + SESSION_TTL_SECONDS },
        sessionSecret,
      );
      const names = cookieNames(url);
      const resp = json({
        ok: true,
        user: { id: created.id, email, name: created.display_name, role: created.role, hasGoogle: googleLinked },
        authProvider: 'password',
        emailVerified,
        verificationEmailSent,
      }, 201, secHeaders);
      resp.headers.append('Set-Cookie', buildCookieHeader(names.session, sessionValue, SESSION_TTL_SECONDS, names.secure));
      return resp;
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: register failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_INVITE_ACCEPT_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    const sessionSecret = getSessionSecret(env);
    if (!env.DB || !sessionSecret) return json({ ok: false, error: 'auth_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);

    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('register', ip, REGISTER_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);
      const token = typeof input.token === 'string' ? input.token.trim() : '';
      if (!token) return json({ ok: false, error: 'invalid_invite' }, 400, secHeaders);
      const requestedEmail = typeof input.email === 'string' ? oneLine(input.email, LIMITS.email + 1).toLowerCase() : '';
      if (requestedEmail && (requestedEmail.length > LIMITS.email || !EMAIL_RE.test(requestedEmail))) {
        return json({ ok: false, error: 'invalid_email' }, 400, secHeaders);
      }
      if (typeof input.password !== 'string') {
        return json({ ok: false, error: 'password_too_short' }, 400, secHeaders);
      }
      const inviteHash = await sha256Hex(token);
      const inviteRow = await env.DB.prepare(
        "SELECT id, email, expires_at FROM reviewer_invites WHERE token_hash = ? AND used_at = '' LIMIT 1",
      ).bind(inviteHash).first<{ id: number; email: string; expires_at: string }>();
      if (!inviteRow || Date.parse(inviteRow.expires_at) <= Date.now()) {
        return json({ ok: false, error: 'invalid_invite' }, 400, secHeaders);
      }
      const targetEmail = inviteRow.email.trim().toLowerCase();
      if (requestedEmail && requestedEmail !== targetEmail) {
        return json({ ok: false, error: 'invalid_invite' }, 400, secHeaders);
      }
      const pwError = validateNewPassword(input.password, targetEmail);
      if (pwError) return json({ ok: false, error: pwError }, 400, secHeaders);
      const displayName = oneLine(input.name, LIMITS.name) || targetEmail.split('@')[0]!;
      const passwordHash = await hashPassword(input.password);
      const redeemed = await redeemReviewerInvite(env.DB, token, targetEmail, passwordHash, displayName, isAdminEmail(targetEmail, env));
      const nowSec = Math.floor(Date.now() / 1000);
      const sessionValue = await signCookiePayload(
        { v: 1, uid: redeemed.id, sub: targetEmail, email: targetEmail, name: redeemed.display_name, authProvider: 'password', sv: Number(redeemed.session_version ?? 1), iat: nowSec, exp: nowSec + SESSION_TTL_SECONDS },
        sessionSecret,
      );
      const names = cookieNames(url);
      const resp = json({
        ok: true,
        user: { id: redeemed.id, email: targetEmail, name: redeemed.display_name, role: redeemed.role, hasGoogle: redeemed.hasGoogle },
        authProvider: 'password',
        emailVerified: true,
      }, 200, secHeaders);
      resp.headers.append('Set-Cookie', buildCookieHeader(names.session, sessionValue, SESSION_TTL_SECONDS, names.secure));
      return resp;
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: invite accept failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_LOGIN_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    const sessionSecret = getSessionSecret(env);
    if (!env.DB || !sessionSecret) return json({ ok: false, error: 'auth_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);

    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('login_ip', ip, LOGIN_IP_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);

      const email = oneLine(input.email, LIMITS.email + 1).toLowerCase();
      const password = typeof input.password === 'string' ? input.password : '';
      if (!email || email.length > LIMITS.email || !EMAIL_RE.test(email) || !password || password.length > MAX_PASSWORD_LEN) {
        return json({ ok: false, error: 'invalid_credentials' }, 400, secHeaders);
      }
      const retryAfterSec = await checkAccountLockout(env.DB, ip, email);
      if (retryAfterSec > 0) {
        return json({ ok: false, error: 'rate_limited' }, 429, { ...secHeaders, 'Retry-After': String(retryAfterSec) });
      }
      if (!(await withinNamedRateLimit('login_pair', `${ip}:${email}`, LOGIN_PAIR_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }

      let dbUser: UserRow | null;
      try {
        dbUser = await env.DB.prepare(
          `SELECT id, provider, provider_sub, email, display_name, avatar_url, role, password_hash, session_version, must_change_password, created_at
           FROM users WHERE email = ? LIMIT 1`,
        ).bind(email).first<UserRow>();
      } catch (error) {
        if (!isMissingMustChangeColumnError(error)) throw error;
        console.warn('auth: users.must_change_password missing (apply migration 0004); using fallback login SELECT');
        dbUser = await env.DB.prepare(
          `SELECT id, provider, provider_sub, email, display_name, avatar_url, role, password_hash, session_version, created_at
           FROM users WHERE email = ? LIMIT 1`,
        ).bind(email).first<UserRow>();
      }

      const isAdmin = isAdminEmail(email, env);
      let authenticated: { id: number; name: string; role: 'user' | 'admin'; sub: string; sv: number; mustChangePassword: boolean } | null = null;
      if (dbUser && dbUser.password_hash) {
        const ok = await verifyPassword(password, dbUser.password_hash);
        if (ok) {
          const nowIso = new Date().toISOString();
          const role: 'user' | 'admin' = isAdmin ? 'admin' : 'user';
          await env.DB.prepare(
            'UPDATE users SET role = ?, updated_at = ?, last_login_at = ? WHERE id = ?',
          ).bind(role, nowIso, nowIso, dbUser.id).run();
          authenticated = {
            id: dbUser.id,
            name: dbUser.display_name || email.split('@')[0]!,
            role,
            sub: dbUser.provider_sub || email,
            sv: Number(dbUser.session_version ?? 1),
            mustChangePassword: Number(dbUser.must_change_password ?? 0) === 1,
          };
        }
      } else if (isAdmin && env.REVIEW_ADMIN_PASSWORD && env.REVIEW_ADMIN_PASSWORD.length >= MIN_PASSWORD_LEN) {
        const adminSecret = env.REVIEW_ADMIN_PASSWORD;
        const ok = adminSecret.startsWith('pbkdf2_sha256$')
          ? await verifyPassword(password, adminSecret)
          : (await verifyPassword(password, DUMMY_PASSWORD_HASH), constantTimeEqual(password.normalize('NFKC'), adminSecret.normalize('NFKC')));
        if (ok) {
          const upserted = await upsertBootstrapAdminUser(env.DB, email);
          if (upserted) {
            authenticated = {
              id: upserted.id,
              name: upserted.display_name || email.split('@')[0]!,
              role: 'admin',
              sub: email,
              sv: Number(upserted.session_version ?? 1),
              mustChangePassword: true,
            };
          }
        }
      } else {
        await verifyPassword(password, DUMMY_PASSWORD_HASH);
      }

      if (!authenticated) {
        await recordAccountFailure(env.DB, ip, email);
        return json({ ok: false, error: 'invalid_credentials' }, 401, secHeaders);
      }

      await clearAccountLockout(env.DB, ip, email);
      const nowSec = Math.floor(Date.now() / 1000);
      const sessionValue = await signCookiePayload(
        { v: 1, uid: authenticated.id, sub: authenticated.sub, email, name: authenticated.name, authProvider: 'password', sv: authenticated.sv, iat: nowSec, exp: nowSec + SESSION_TTL_SECONDS },
        sessionSecret,
      );
      const names = cookieNames(url);
      const resp = json({
        ok: true,
        user: { id: authenticated.id, email, name: authenticated.name, role: authenticated.role, hasGoogle: hasGoogle(dbUser) },
        authProvider: 'password',
        mustChangePassword: authenticated.mustChangePassword,
      }, 200, secHeaders);
      resp.headers.append('Set-Cookie', buildCookieHeader(names.session, sessionValue, SESSION_TTL_SECONDS, names.secure));
      return resp;
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: login failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_PASSWORD_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    const sessionSecret = getSessionSecret(env);
    if (!env.DB) return json({ ok: false, error: 'db_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);

    let identity: BaseIdentity | null;
    try {
      identity = await resolveRequestIdentity(request, env, url);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
    if (!identity) return json({ ok: false, error: 'unauthenticated' }, 401, secHeaders);

    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('pw_change', `${ip}:${identity.email}`, LOGIN_PAIR_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);

      const newPassword = typeof input.newPassword === 'string' ? input.newPassword : '';
      const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : '';
      const pwError = validateNewPassword(newPassword, identity.email);
      if (pwError) return json({ ok: false, error: pwError }, 400, secHeaders);

      const dbUser = await env.DB.prepare(
        `SELECT id, provider, provider_sub, email, display_name, avatar_url, role, password_hash, session_version, created_at
         FROM users WHERE email = ? LIMIT 1`,
      ).bind(identity.email).first<UserRow>();

      const isAdmin = isAdminEmail(identity.email, env);
      let authorized = false;
      if (dbUser && dbUser.password_hash) {
        authorized = await verifyPassword(currentPassword, dbUser.password_hash);
      } else if (isAdmin && env.REVIEW_ADMIN_PASSWORD && env.REVIEW_ADMIN_PASSWORD.length >= MIN_PASSWORD_LEN) {
        const adminSecret = env.REVIEW_ADMIN_PASSWORD;
        authorized = adminSecret.startsWith('pbkdf2_sha256$')
          ? await verifyPassword(currentPassword, adminSecret)
          : (await verifyPassword(currentPassword, DUMMY_PASSWORD_HASH), constantTimeEqual(currentPassword.normalize('NFKC'), adminSecret.normalize('NFKC')));
      } else if (identity.authProvider === 'google_oidc') {
        authorized = true;
      }
      if (!authorized) return json({ ok: false, error: 'invalid_current_password' }, 401, secHeaders);
      if (currentPassword && constantTimeEqual(newPassword.normalize('NFKC'), currentPassword.normalize('NFKC'))) {
        return json({ ok: false, error: 'password_unchanged' }, 400, secHeaders);
      }

      const passwordHash = await hashPassword(newPassword);
      const saved = await upsertPasswordUser(env.DB, {
        email: identity.email,
        name: dbUser?.display_name || identity.name,
        passwordHash,
        isAdmin,
        mustChangePassword: false,
      });
      await clearAccountLockout(env.DB, ip, identity.email);
      const resp = json({ ok: true, mustChangePassword: false }, 200, secHeaders);
      if (sessionSecret && saved) {
        const nowSec = Math.floor(Date.now() / 1000);
        const refreshed = await signCookiePayload(
          {
            v: 1,
            uid: saved.id,
            sub: identity.sub,
            email: identity.email,
            name: saved.display_name || identity.name,
            authProvider: identity.authProvider,
            sv: Number(saved.session_version ?? 1),
            iat: nowSec,
            exp: nowSec + SESSION_TTL_SECONDS,
          },
          sessionSecret,
        );
        const names = cookieNames(url);
        resp.headers.append('Set-Cookie', buildCookieHeader(names.session, refreshed, SESSION_TTL_SECONDS, names.secure));
      }
      return resp;
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: password change failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_LOGOUT_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    let revokeAll = url.searchParams.get('all') === '1';
    if (!revokeAll) {
      const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
      if (mediaType === 'application/json') {
        try {
          const raw = await readBody(request, 1024);
          const parsed: unknown = raw ? JSON.parse(raw) : null;
          if (isRecord(parsed) && parsed.allSessions === true) revokeAll = true;
        } catch {
          // Ignore optional body parse errors on logout.
        }
      }
    }
    if (revokeAll && env.DB) {
      try {
        const identity = await resolveRequestIdentity(request, env, url);
        if (identity && identity.authProvider !== 'local_dev') {
          await incrementSessionVersion(env.DB, identity.email);
        }
      } catch (error) {
        // The other sessions are still open. Keep this one too, so the user is told and can try again.
        console.error('auth: sign-out of all sessions failed', error);
        return json({ ok: false, error: 'logout_all_failed' }, 503, secHeaders);
      }
    }
    const names = cookieNames(url);
    const resp = json({ ok: true, revokedAll: revokeAll }, 200, secHeaders);
    resp.headers.append('Set-Cookie', buildCookieHeader(names.session, '', 0, names.secure));
    return resp;
  }

  if (url.pathname === AUTH_VERIFY_EMAIL_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    if (!env.DB) return json({ ok: false, error: 'db_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);
    try {
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);
      const token = typeof input.token === 'string' ? input.token.trim() : '';
      if (!token) return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      const tokenHash = await sha256Hex(token);
      const row = await env.DB.prepare(
        "SELECT id, user_id, email, expires_at FROM auth_tokens WHERE token_hash = ? AND purpose = 'verify_email' AND used_at = '' LIMIT 1",
      ).bind(tokenHash).first<{ id: number; user_id: number; email: string; expires_at: string }>();
      if (!row || Date.parse(row.expires_at) <= Date.now()) {
        return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      }
      const nowIso = new Date().toISOString();
      const consumed = await env.DB.prepare(
        "UPDATE auth_tokens SET used_at = ? WHERE id = ? AND used_at = '' RETURNING id",
      ).bind(nowIso, row.id).first<{ id: number }>();
      if (!consumed) return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      const [prior] = await env.DB.batch([
        env.DB.prepare("SELECT id FROM users WHERE id = ? AND email_verified = 0 AND provider = 'google'").bind(row.user_id),
        env.DB.prepare("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND purpose = 'verify_email' AND used_at = ''")
          .bind(nowIso, row.user_id),
        // Legacy unverified accounts could have a foreign Google identity. Do not promote it.
        env.DB.prepare(`UPDATE users SET email_verified = 1, updated_at = ?,
          provider = CASE WHEN email_verified = 0 THEN 'password' ELSE provider END,
          provider_sub = CASE WHEN email_verified = 0 THEN email ELSE provider_sub END,
          session_version = session_version + CASE WHEN email_verified = 0 AND provider = 'google' THEN 1 ELSE 0 END
          WHERE id = ?`)
          .bind(nowIso, row.user_id),
      ]);
      if (prior?.results?.length) await sendGoogleLinkNotification(env, row.email, false);
      return json({ ok: true, email: row.email, emailVerified: true }, 200, secHeaders);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: verify-email failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_VERIFY_EMAIL_RESEND_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    if (!env.DB) return json({ ok: false, error: 'db_not_configured' }, 503, secHeaders);
    if (!isEmailConfigured(env)) return json({ ok: false, error: 'email_not_configured' }, 503, secHeaders);
    let identity: BaseIdentity | null;
    try {
      identity = await resolveRequestIdentity(request, env, url);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
    if (!identity) return json({ ok: false, error: 'unauthenticated' }, 401, secHeaders);
    if (identity.emailVerified) return json({ ok: true, alreadyVerified: true }, 200, secHeaders);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (
      !(await withinNamedRateLimit('verify_resend_email', identity.email, VERIFY_RESEND_RATE_LIMIT)) ||
      !(await withinNamedRateLimit('verify_resend_ip', ip, VERIFY_RESEND_RATE_LIMIT))
    ) {
      return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
    }
    try {
      const dbUser = await env.DB.prepare('SELECT id, display_name FROM users WHERE email = ? LIMIT 1')
        .bind(identity.email).first<{ id: number; display_name: string }>();
      if (!dbUser) return json({ ok: false, error: 'unauthenticated' }, 401, secHeaders);
      const token = await createAuthToken(env.DB, dbUser.id, identity.email, 'verify_email', VERIFY_EMAIL_TTL_MS);
      const verifyUrl = `${url.origin}/?verify_email=${encodeURIComponent(token)}`;
      const sent = await sendVerificationEmail(env, { to: identity.email, name: dbUser.display_name || identity.name, verifyUrl });
      if (!sent.sent) return json({ ok: false, error: sent.reason ?? 'email_delivery_failed' }, 502, secHeaders);
      return json({ ok: true, sent: true }, 200, secHeaders);
    } catch (error) {
      console.error('auth: verify-email resend failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_FORGOT_PASSWORD_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    if (!env.DB) return json({ ok: false, error: 'db_not_configured' }, 503, secHeaders);
    if (!isEmailConfigured(env)) return json({ ok: false, error: 'email_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);
    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('forgot_ip', ip, EMAIL_SEND_IP_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);
      const email = oneLine(input.email, LIMITS.email + 1).toLowerCase();
      if (!email || email.length > LIMITS.email || !EMAIL_RE.test(email)) {
        return json({ ok: false, error: 'invalid_email' }, 400, secHeaders);
      }
      if (!(await withinNamedRateLimit('forgot_email', email, EMAIL_SEND_ADDR_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const nextRaw = input.next === ADMIN_PATH ? ADMIN_PATH : (typeof input.next === 'string' && input.next.startsWith('/translate') ? '/translate' : '/');
      const dbUser = await env.DB.prepare('SELECT id, display_name FROM users WHERE email = ? LIMIT 1')
        .bind(email).first<{ id: number; display_name: string }>();
      // Always respond 200 ok:true regardless of whether email exists (anti-enumeration).
      if (dbUser) {
        const token = await createAuthToken(env.DB, dbUser.id, email, 'reset_password', RESET_PASSWORD_TTL_MS);
        const resetUrl = `${url.origin}${nextRaw}?reset_password=${encodeURIComponent(token)}`;
        await sendPasswordResetEmail(env, { to: email, name: dbUser.display_name || email.split('@')[0]!, resetUrl });
      }
      return json({ ok: true }, 200, secHeaders);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: forgot-password failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_RESET_PASSWORD_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: originAllowed ? 204 : 403,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'POST, OPTIONS' });
    }
    if (!originAllowed) return json({ ok: false, error: 'origin_not_allowed' }, 403, secHeaders);
    const sessionSecret = getSessionSecret(env);
    if (!env.DB || !sessionSecret) return json({ ok: false, error: 'auth_not_configured' }, 503, secHeaders);
    const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (mediaType !== 'application/json') return json({ ok: false, error: 'unsupported_media_type' }, 415, secHeaders);
    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await withinNamedRateLimit('reset_ip', ip, LOGIN_IP_RATE_LIMIT))) {
        return json({ ok: false, error: 'rate_limited' }, 429, secHeaders);
      }
      const raw = await readBody(request, MAX_AUTH_BODY_BYTES);
      let input: unknown;
      try { input = JSON.parse(raw); } catch { return json({ ok: false, error: 'invalid_json' }, 400, secHeaders); }
      if (!isRecord(input)) return json({ ok: false, error: 'invalid_body' }, 400, secHeaders);
      const token = typeof input.token === 'string' ? input.token.trim() : '';
      const newPassword = typeof input.newPassword === 'string' ? input.newPassword : '';
      if (!token) return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      const tokenHash = await sha256Hex(token);
      const row = await env.DB.prepare(
        "SELECT id, user_id, email, expires_at FROM auth_tokens WHERE token_hash = ? AND purpose = 'reset_password' AND used_at = '' LIMIT 1",
      ).bind(tokenHash).first<{ id: number; user_id: number; email: string; expires_at: string }>();
      if (!row || Date.parse(row.expires_at) <= Date.now()) {
        return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      }
      const pwError = validateNewPassword(newPassword, row.email);
      if (pwError) return json({ ok: false, error: pwError }, 400, secHeaders);
      const nowIso = new Date().toISOString();
      const consumed = await env.DB.prepare(
        "UPDATE auth_tokens SET used_at = ? WHERE id = ? AND used_at = '' RETURNING id",
      ).bind(nowIso, row.id).first<{ id: number }>();
      if (!consumed) return json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
      const passwordHash = await hashPassword(newPassword);
      const [previous] = await env.DB.batch([
        env.DB.prepare('SELECT provider FROM users WHERE id = ?').bind(row.user_id),
        env.DB.prepare("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND purpose = 'reset_password' AND used_at = ''")
          .bind(nowIso, row.user_id),
        env.DB.prepare(
          `UPDATE users
           SET password_hash = ?,
               password_updated_at = ?,
               must_change_password = 0,
               provider = 'password',
               provider_sub = email,
               email_verified = 1,
               session_version = session_version + 1,
               updated_at = ?
           WHERE id = ?`,
        ).bind(passwordHash, nowIso, nowIso, row.user_id),
      ]);
      if (previous?.results?.[0]?.provider === 'google') await sendGoogleLinkNotification(env, row.email, false);
      await clearAccountLockout(env.DB, ip, row.email);
      const updated = await env.DB.prepare(
        'SELECT id, provider, provider_sub, email, display_name, role, session_version FROM users WHERE id = ? LIMIT 1',
      ).bind(row.user_id).first<UserRow>();
      if (!updated) return json({ ok: false, error: 'server_error' }, 500, secHeaders);
      const nowSec = Math.floor(Date.now() / 1000);
      const sessionValue = await signCookiePayload({
        v: 1,
        uid: updated.id,
        sub: updated.provider_sub || updated.email,
        email: updated.email,
        name: updated.display_name || updated.email.split('@')[0]!,
        authProvider: 'password',
        sv: Number(updated.session_version ?? 1),
        iat: nowSec,
        exp: nowSec + SESSION_TTL_SECONDS,
      }, sessionSecret);
      const names = cookieNames(url);
      const resp = json({
        ok: true,
        user: { id: updated.id, email: updated.email, name: updated.display_name || updated.email.split('@')[0]!, role: updated.role, hasGoogle: hasGoogle(updated) },
        emailVerified: true,
      }, 200, secHeaders);
      resp.headers.append('Set-Cookie', buildCookieHeader(names.session, sessionValue, SESSION_TTL_SECONDS, names.secure));
      return resp;
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, secHeaders);
      console.error('auth: reset-password failed', error);
      return json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
  }

  if (url.pathname === AUTH_UNSUBSCRIBE_PATH) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...secHeaders, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }
    // The confirmation form is a browser POST and gets a page back. RFC 8058 mail clients do not ask for HTML and get JSON.
    const wantsHtml = request.method === 'GET' || /\btext\/html\b/i.test(request.headers.get('Accept') ?? '');
    const secret = getSessionSecret(env);
    if (!env.DB || !secret) {
      return wantsHtml
        ? reviewErrorHtml(503, 'unsubscribe_unavailable')
        : json({ ok: false, error: 'auth_not_configured' }, 503, secHeaders);
    }
    let token = url.searchParams.get('token')?.trim() ?? '';
    if (!token && request.method === 'POST') {
      const ct = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
      if (ct === 'application/json') {
        try {
          const parsed: unknown = JSON.parse(await readBody(request, 2048));
          if (isRecord(parsed) && typeof parsed.token === 'string') token = parsed.token.trim();
        } catch { /* ignore */ }
      }
    }
    if (request.method !== 'GET' && request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'GET, POST, OPTIONS' });
    }
    const verified = await verifyUnsubscribeToken(token, secret);
    if (!verified) {
      return wantsHtml
        ? reviewErrorHtml(400, 'unsubscribe_link_invalid')
        : json({ ok: false, error: 'invalid_token' }, 400, secHeaders);
    }
    if (request.method === 'GET') {
      // Mail scanners open every link in a message, so opening the link must never change the preference by itself.
      return unsubscribePageHtml(
        'Unsubscribe from project updates?',
        `<p>Press the button to stop project update emails from mikdash.app. You will still receive security emails about password resets and changes to Google sign-in.</p>
    <form method="post" action="${AUTH_UNSUBSCRIBE_PATH}?token=${encodeURIComponent(token)}">
      <button type="submit">Unsubscribe</button>
    </form>
    <p><a href="/">Keep my emails and return to the site</a></p>`,
      );
    }
    try {
      await env.DB.prepare(
        'UPDATE users SET marketing_emails_opt_in = 0, updated_at = ? WHERE id = ? AND email = ?',
      ).bind(new Date().toISOString(), verified.uid, verified.email).run();
    } catch (error) {
      console.error('auth: unsubscribe failed', error);
      return wantsHtml
        ? reviewErrorHtml(500, 'unsubscribe_failed')
        : json({ ok: false, error: 'server_error' }, 500, secHeaders);
    }
    if (!wantsHtml) {
      return json({ ok: true, marketingEmailsOptIn: false }, 200, secHeaders);
    }
    return unsubscribePageHtml(
      'Unsubscribed',
      `<p>You have been unsubscribed from mikdash.app project update emails. You will still receive security emails about password resets and changes to Google sign-in. You can change your preference anytime in My Account.</p>
    <p><a href="/">Return to The Third Beis HaMikdash</a></p>`,
    );
  }

  if (url.pathname === AUTH_ME_PATH) {
    if (request.method !== 'GET') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...secHeaders, Allow: 'GET' });
    }
    const passwordEnabled = isPasswordAuthConfigured(env);
    const googleEnabled = Boolean(getGoogleAuthConfig(env));
    const localDevEnabled = Boolean(env.REVIEW_DEV_EMAIL?.trim() && (url.hostname === 'localhost' || url.hostname === '127.0.0.1'));
    const authConfigured = passwordEnabled || googleEnabled || localDevEnabled;
    const emailConfigured = isEmailConfigured(env);
    const providers = { password: passwordEnabled, google: googleEnabled };
    try {
      const identity = await resolveRequestIdentity(request, env, url);
      if (!identity) {
        return json({ ok: true, signedIn: false, user: null, authConfigured, emailConfigured, providers }, 200, secHeaders);
      }
      let dbUser: UserRow | null = null;
      if (env.DB && identity.authProvider !== 'local_dev') {
        try {
          dbUser = await env.DB.prepare(
            `SELECT id, provider, provider_sub, email, display_name, avatar_url, role, password_hash, marketing_emails_opt_in, email_consent_at, created_at
             FROM users
             WHERE email = ?
             LIMIT 1`,
          )
            .bind(identity.email)
            .first<UserRow>();
        } catch (error) {
          if (isMissingEmailConsentColumnError(error)) {
            dbUser = await env.DB.prepare(
              `SELECT id, provider, provider_sub, email, display_name, avatar_url, role, password_hash, created_at
               FROM users
               WHERE email = ?
               LIMIT 1`,
            )
              .bind(identity.email)
              .first<UserRow>();
          } else {
            console.error('auth: user lookup failed', error);
          }
        }
      }
      return json({
        ok: true,
        signedIn: true,
        user: dbUser
          ? {
            id: dbUser.id,
            sub: identity.sub,
            email: identity.email,
            name: dbUser.display_name || identity.name,
            avatarUrl: dbUser.avatar_url,
            role: dbUser.role,
            createdAt: dbUser.created_at,
            hasGoogle: hasGoogle(dbUser),
          }
          : { sub: identity.sub, email: identity.email, name: identity.name, hasGoogle: identity.authProvider === 'google_oidc' },
        authProvider: identity.authProvider,
        // The sign-in method can change (a password account that later uses Google keeps its password), so report the password itself.
        hasPassword: Boolean(dbUser?.password_hash),
        mustChangePassword: identity.mustChangePassword,
        emailVerified: identity.emailVerified,
        marketingEmailsOptIn: dbUser ? Number(dbUser.marketing_emails_opt_in ?? 0) === 1 : true,
        emailConsentAt: dbUser?.email_consent_at ?? '',
        authConfigured,
        emailConfigured,
        providers,
      }, 200, secHeaders);
    } catch (error) {
      if (error instanceof Rejected && error.status === 503 && error.code === 'auth_lookup_failed') {
        return json({ ok: false, error: error.code }, 503, secHeaders);
      }
      return json({ ok: true, signedIn: false, user: null, authConfigured: false, emailConfigured, providers }, 200, secHeaders);
    }
  }

  return json({ ok: false, error: 'not_found' }, 404, secHeaders);
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

async function handleTranslatePage(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }
  let identity: BaseIdentity | null;
  try {
    identity = await resolveRequestIdentity(request, env, url);
  } catch (error) {
    if (error instanceof Rejected) return reviewErrorHtml(error.status, error.code);
    return reviewErrorHtml(500, 'server_error');
  }
  if (!identity) {
    return signInGateHtml(`${TRANSLATE_PATH}${url.search}`, {
      passwordEnabled: isPasswordAuthConfigured(env),
      googleEnabled: Boolean(getGoogleAuthConfig(env)),
    });
  }
  if (url.pathname === TRANSLATE_SLASH_PATH) {
    const dest = new URL(TRANSLATE_PATH, url.origin);
    dest.search = url.search;
    return new Response(null, {
      status: 302,
      headers: {
        Location: dest.toString(),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }
  const assetResp = await env.ASSETS.fetch(new Request(new URL(TRANSLATE_HTML_PATH, url.origin), { method: request.method }));
  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
  return new Response(request.method === 'HEAD' ? null : assetResp.body, {
    status: assetResp.status,
    statusText: assetResp.statusText,
    headers,
  });
}

async function handleAdminPage(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }
  let reviewer: ReviewerIdentity | null;
  try {
    reviewer = await authenticateReviewer(request, env, url);
  } catch (error) {
    if (error instanceof Rejected) return reviewErrorHtml(error.status, error.code);
    return reviewErrorHtml(500, 'server_error');
  }
  if (!reviewer) {
    return signInGateHtml(`${ADMIN_PATH}${url.search}`, {
      passwordEnabled: isPasswordAuthConfigured(env),
      googleEnabled: Boolean(getGoogleAuthConfig(env)),
    });
  }
  if (!reviewer.isAdmin) {
    return reviewErrorHtml(403, 'admin_required');
  }
  if (url.pathname === ADMIN_SLASH_PATH) {
    const dest = new URL(ADMIN_PATH, url.origin);
    dest.search = url.search;
    return new Response(null, {
      status: 302,
      headers: {
        Location: dest.toString(),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }
  const assetResp = await env.ASSETS.fetch(new Request(new URL(ADMIN_HTML_PATH, url.origin), { method: request.method }));
  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
  return new Response(request.method === 'HEAD' ? null : assetResp.body, {
    status: assetResp.status,
    statusText: assetResp.statusText,
    headers,
  });
}

function reviewSecurityHeaders(origin: string | null): Record<string, string> {
  return {
    ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

async function handleTranslateApi(request: Request, env: Env, url: URL): Promise<Response> {
  const origins = allowedOrigins(env);
  const origin = request.headers.get('Origin');
  const crossSite = request.headers.get('Sec-Fetch-Site') === 'cross-site';
  const originAllowed = !crossSite && (origin === url.origin || (origin !== null && origins.has(origin)));
  const headers = reviewSecurityHeaders(originAllowed ? origin : null);

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: originAllowed ? 204 : 403,
      headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  if ((request.method === 'POST' || request.method === 'PUT') && !originAllowed) {
    return json({ ok: false, error: 'origin_not_allowed' }, 403, headers);
  }
  if (request.method === 'GET' && origin !== null && !originAllowed) {
    return json({ ok: false, error: 'origin_not_allowed' }, 403, headers);
  }

  let reviewer: ReviewerIdentity | null;
  try {
    reviewer = await authenticateReviewer(request, env, url);
  } catch (error) {
    if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, headers);
    return json({ ok: false, error: 'server_error' }, 500, headers);
  }
  if (!reviewer) {
    return json({ ok: false, error: 'unauthenticated' }, 401, headers);
  }

  const db = env.DB;
  const dbConfigured = Boolean(db);
  const autoPrConfigured = Boolean(env.REVIEW_PR_TOKEN?.trim());

  try {
    if (url.pathname === TRANSLATE_ME_PATH) {
      if (request.method !== 'GET') {
        return json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, OPTIONS' });
      }
      return json({
        ok: true,
        reviewer: {
          email: reviewer.email,
          name: reviewer.name,
          isAdmin: reviewer.isAdmin,
          allowedLangs: reviewer.allowedLangs,
        },
        authProvider: reviewer.authProvider,
        mustChangePassword: reviewer.mustChangePassword,
        emailVerified: reviewer.emailVerified,
        dbConfigured,
        canManageReviewers: dbConfigured,
        autoPrConfigured,
      }, 200, headers);
    }

    if (reviewer.mustChangePassword) {
      return json({ ok: false, error: 'password_change_required' }, 403, headers);
    }

    if (url.pathname === TRANSLATE_SUGGESTIONS_PATH) {
      if (request.method === 'GET') {
        return json(await handleGetSuggestions(url, reviewer, db, autoPrConfigured), 200, headers);
      }
      if (request.method === 'POST') {
        return json(await handlePostSuggestions(request, reviewer, db), 200, headers);
      }
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, POST, OPTIONS' });
    }

    const decisionMatch = TRANSLATE_DECISION_RE.exec(url.pathname);
    if (decisionMatch) {
      if (request.method !== 'POST') {
        return json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'POST, OPTIONS' });
      }
      if (!reviewer.isAdmin) {
        return json({ ok: false, error: 'admin_required' }, 403, headers);
      }
      const batchId = Number(decisionMatch[1]);
      if (!Number.isSafeInteger(batchId) || batchId < 1) {
        return json({ ok: false, error: 'invalid_issue_id' }, 400, headers);
      }
      return json(await handlePostDecision(request, batchId, reviewer, db, env), 200, headers);
    }

    if (url.pathname === TRANSLATE_REVIEWERS_INVITE_PATH) {
      if (request.method !== 'POST') {
        return json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'POST, OPTIONS' });
      }
      if (!reviewer.isAdmin) {
        return json({ ok: false, error: 'admin_required' }, 403, headers);
      }
      return json(await handleCreateReviewerInvite(request, reviewer, db, url), 201, headers);
    }

    if (url.pathname === TRANSLATE_REVIEWERS_PATH) {
      if (!reviewer.isAdmin) {
        return json({ ok: false, error: 'admin_required' }, 403, headers);
      }
      if (request.method === 'GET') {
        const managed = await loadAllManagedReviewers(db);
        return json({
          ok: true,
          canManage: dbConfigured,
          admins: [...parseAdminEmails(env.REVIEW_ADMIN_EMAILS)].sort(),
          reviewers: buildManagedReviewerEntries(env, managed),
        }, 200, headers);
      }
      if (request.method === 'PUT') {
        return json(await handlePutReviewer(request, reviewer, db, env), 200, headers);
      }
      return json({ ok: false, error: 'method_not_allowed' }, 405, { ...headers, Allow: 'GET, PUT, OPTIONS' });
    }

    return json({ ok: false, error: 'not_found' }, 404, headers);
  } catch (error) {
    if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, headers);
    console.error('translate: unexpected error', error);
    return json({ ok: false, error: 'server_error' }, 500, headers);
  }
}

interface BatchRow {
  id: number;
  lang: string;
  summary: string;
  reviewer_email: string;
  reviewer_name: string;
  approval_status: ApprovalStatus;
  state: 'open' | 'closed';
  decided_by: string;
  decided_at: string;
  decision_comment: string;
  pr_dispatched: number;
  created_at: string;
  updated_at: string;
}

interface ItemRow {
  batch_id: number;
  position: number;
  section: string;
  item_key: string;
  current_text: string;
  suggested_text: string;
  english_text: string;
  note: string;
  item_status: 'pending' | 'approved' | 'rejected';
}

async function handleGetSuggestions(
  url: URL,
  reviewer: ReviewerIdentity,
  db: D1Database | undefined,
  autoPrConfigured: boolean,
): Promise<{
  ok: true;
  reviewer: { email: string; name: string; isAdmin: boolean; allowedLangs: ReviewLang[] };
  dbConfigured: boolean;
  autoPrConfigured: boolean;
  batches: StoredReviewBatch[];
}> {
  const allowedSet = new Set(reviewer.allowedLangs);
  const langParam = url.searchParams.get('lang');
  if (langParam !== null && langParam !== '') {
    if (!isReviewLang(langParam)) throw new Rejected(400, 'invalid_lang');
    if (!reviewer.isAdmin && !allowedSet.has(langParam)) throw new Rejected(403, 'language_not_allowed');
  }
  const stateParam = url.searchParams.get('state') ?? 'all';
  if (stateParam !== 'open' && stateParam !== 'closed' && stateParam !== 'all') {
    throw new Rejected(400, 'invalid_state');
  }
  const approvalParam = url.searchParams.get('approval') ?? 'all';
  if (approvalParam !== 'pending' && approvalParam !== 'approved' && approvalParam !== 'rejected' && approvalParam !== 'all') {
    throw new Rejected(400, 'invalid_approval');
  }

  const publicReviewer = {
    email: reviewer.email,
    name: reviewer.name,
    isAdmin: reviewer.isAdmin,
    allowedLangs: reviewer.allowedLangs,
  };

  if (!db) {
    return { ok: true, reviewer: publicReviewer, dbConfigured: false, autoPrConfigured, batches: [] };
  }
  if (!reviewer.isAdmin && reviewer.allowedLangs.length === 0) {
    return { ok: true, reviewer: publicReviewer, dbConfigured: true, autoPrConfigured, batches: [] };
  }

  const where: string[] = [];
  const params: unknown[] = [];

  if (langParam) {
    where.push('lang = ?');
    params.push(langParam);
  } else if (!reviewer.isAdmin) {
    const placeholders = reviewer.allowedLangs.map(() => '?').join(', ');
    where.push(`lang IN (${placeholders})`);
    params.push(...reviewer.allowedLangs);
  }
  if (stateParam !== 'all') {
    where.push('state = ?');
    params.push(stateParam);
  }
  if (approvalParam === 'pending') {
    where.push("approval_status = 'pending'");
  } else if (approvalParam === 'approved') {
    where.push("approval_status IN ('approved', 'partial')");
  } else if (approvalParam === 'rejected') {
    where.push("approval_status = 'rejected'");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const batchRes = await db.prepare(
    `SELECT id, lang, summary, reviewer_email, reviewer_name, approval_status, state,
            decided_by, decided_at, decision_comment, pr_dispatched, created_at, updated_at
     FROM translation_batches
     ${whereSql}
     ORDER BY updated_at DESC, id DESC
     LIMIT ?`,
  )
    .bind(...params, MAX_SUGGESTION_BATCHES)
    .all<BatchRow>();

  const rows = batchRes.results ?? [];
  if (rows.length === 0) {
    return { ok: true, reviewer: publicReviewer, dbConfigured: true, autoPrConfigured, batches: [] };
  }

  const itemsByBatch = new Map<number, ItemRow[]>();
  const ids = rows.map((r) => r.id);
  for (let i = 0; i < ids.length; i += D1_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + D1_ID_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const itemsRes = await db.prepare(
      `SELECT batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status
       FROM translation_items
       WHERE batch_id IN (${placeholders})
       ORDER BY batch_id ASC, position ASC, id ASC`,
    )
      .bind(...chunk)
      .all<ItemRow>();
    for (const item of itemsRes.results ?? []) {
      const list = itemsByBatch.get(item.batch_id) ?? [];
      list.push(item);
      itemsByBatch.set(item.batch_id, list);
    }
  }

  const batches: StoredReviewBatch[] = [];
  for (const row of rows) {
    if (!isReviewLang(row.lang)) continue;
    const rawItems = itemsByBatch.get(row.id) ?? [];
    const items: ReviewSuggestionItem[] = [];
    const itemDecisions: Record<string, 'approved' | 'rejected'> = {};
    for (const item of rawItems) {
      if (!isReviewSection(item.section)) continue;
      items.push({
        section: item.section,
        key: item.item_key,
        currentText: item.current_text,
        suggestedText: item.suggested_text,
        englishText: item.english_text,
        note: item.note,
      });
      if (item.item_status === 'approved' || item.item_status === 'rejected') {
        itemDecisions[`${item.section}:${item.item_key}`] = item.item_status;
      }
    }
    const approvalStatus: ApprovalStatus = row.approval_status === 'approved'
      || row.approval_status === 'partial'
      || row.approval_status === 'rejected'
      ? row.approval_status
      : 'pending';
    const decision: ReviewDecision | undefined = approvalStatus !== 'pending'
      ? {
        status: approvalStatus,
        decidedBy: row.decided_by,
        decidedAt: row.decided_at,
        comment: row.decision_comment,
        itemDecisions,
      }
      : undefined;

    batches.push({
      id: row.id,
      state: row.state === 'closed' ? 'closed' : 'open',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lang: row.lang,
      summary: row.summary,
      reviewer: row.reviewer_email,
      approvalStatus,
      ...(decision ? { decision } : {}),
      items,
    });
  }

  return {
    ok: true,
    reviewer: publicReviewer,
    dbConfigured: true,
    autoPrConfigured,
    batches,
  };
}

async function handlePostSuggestions(
  request: Request,
  reviewer: ReviewerIdentity,
  db: D1Database | undefined,
): Promise<{ ok: true; id: number; createdAt: string; count: number; lang: ReviewLang; approvalStatus: 'pending' }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  const raw = await readBody(request, MAX_REVIEW_BODY_BYTES);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  const submission = parseReviewSubmission(input);
  if (!reviewer.isAdmin && !reviewer.allowedLangs.includes(submission.lang)) {
    throw new Rejected(403, 'language_not_allowed');
  }
  if (!db) throw new Rejected(503, 'db_not_configured');
  if (!(await withinReviewRateLimit(reviewer.email))) throw new Rejected(429, 'rate_limited');

  let reviewerUserId: number | null = null;
  if (reviewer.authProvider !== 'local_dev') {
    try {
      const userRow = await db.prepare(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
      )
        .bind(reviewer.email.toLowerCase())
        .first<{ id: number }>();
      if (userRow && Number.isSafeInteger(userRow.id)) reviewerUserId = userRow.id;
    } catch (error) {
      console.error('translate: reviewer user lookup failed', error);
    }
  }

  const nowIso = new Date().toISOString();
  let created: { id: number; created_at: string } | null;
  try {
    created = await db.prepare(
      `INSERT INTO translation_batches
         (lang, summary, reviewer_user_id, reviewer_email, reviewer_name, approval_status, state, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 'open', ?, ?)
       RETURNING id, created_at`,
    )
      .bind(
        submission.lang,
        submission.summary,
        reviewerUserId,
        reviewer.email.toLowerCase(),
        reviewer.name,
        nowIso,
        nowIso,
      )
      .first<{ id: number; created_at: string }>();
  } catch (error) {
    if (submission.lang === 'yi' && isYiddishCheckConstraintError(error)) {
      throw new Rejected(409, 'yiddish_migration_required');
    }
    throw error;
  }
  if (!created || !Number.isSafeInteger(created.id)) {
    throw new Rejected(500, 'server_error');
  }

  try {
    const itemStatements = submission.items.map((item, position) =>
      db.prepare(
        `INSERT INTO translation_items
           (batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      ).bind(
        created.id,
        position,
        item.section,
        item.key,
        item.currentText,
        item.suggestedText,
        item.englishText,
        item.note,
      ),
    );
    await db.batch(itemStatements);
  } catch (error) {
    await db.prepare('DELETE FROM translation_batches WHERE id = ?').bind(created.id).run().catch(() => undefined);
    throw error;
  }

  return {
    ok: true,
    id: created.id,
    createdAt: created.created_at,
    count: submission.items.length,
    lang: submission.lang,
    approvalStatus: 'pending',
  };
}

async function handlePostDecision(
  request: Request,
  batchId: number,
  reviewer: ReviewerIdentity,
  db: D1Database | undefined,
  env: Env,
): Promise<{ ok: true; id: number; approvalStatus: Exclude<ApprovalStatus, 'pending'>; decision: ReviewDecision; prDispatched: boolean; prDispatchStatus: PrDispatchStatus }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  const raw = await readBody(request, MAX_BODY_BYTES);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  if (!isRecord(input) || (input.decision !== 'approved' && input.decision !== 'rejected')) {
    throw new Rejected(400, 'invalid_decision');
  }
  const comment = clean(input.comment);
  if (comment.length > MAX_DECISION_COMMENT) throw new Rejected(400, 'invalid_comment');
  const hasSubset = input.approvedKeys !== undefined;
  if (hasSubset && (!Array.isArray(input.approvedKeys) || input.approvedKeys.some((k) => typeof k !== 'string'))) {
    throw new Rejected(400, 'invalid_approved_keys');
  }
  if (!db) throw new Rejected(503, 'db_not_configured');

  const batchRow = await db.prepare(
    'SELECT id, lang, summary, approval_status FROM translation_batches WHERE id = ? LIMIT 1',
  )
    .bind(batchId)
    .first<{ id: number; lang: string; summary: string; approval_status: ApprovalStatus }>();
  if (!batchRow || !isReviewLang(batchRow.lang)) throw new Rejected(404, 'not_found');
  if (batchRow.approval_status !== 'pending') throw new Rejected(409, 'already_decided');

  const itemsRes = await db.prepare(
    `SELECT batch_id, position, section, item_key, current_text, suggested_text, english_text, note, item_status
     FROM translation_items
     WHERE batch_id = ?
     ORDER BY position ASC, id ASC`,
  )
    .bind(batchId)
    .all<ItemRow>();
  const rawItems = itemsRes.results ?? [];
  if (rawItems.length === 0) throw new Rejected(404, 'not_found');

  const items: ReviewSuggestionItem[] = [];
  for (const row of rawItems) {
    if (!isReviewSection(row.section)) continue;
    items.push({
      section: row.section,
      key: row.item_key,
      currentText: row.current_text,
      suggestedText: row.suggested_text,
      englishText: row.english_text,
      note: row.note,
    });
  }
  if (items.length === 0) throw new Rejected(404, 'not_found');

  const itemDecisions: Record<string, 'approved' | 'rejected'> = {};
  let approvalStatus: Exclude<ApprovalStatus, 'pending'>;
  const approvedItems: ReviewSuggestionItem[] = [];

  if (input.decision === 'rejected') {
    approvalStatus = 'rejected';
    for (const item of items) itemDecisions[`${item.section}:${item.key}`] = 'rejected';
  } else {
    const requestedSet = hasSubset ? new Set((input.approvedKeys as string[]).map((k) => k.trim())) : null;
    let approvedCount = 0;
    for (const item of items) {
      const idKey = `${item.section}:${item.key}`;
      const ok = requestedSet === null || requestedSet.has(idKey);
      itemDecisions[idKey] = ok ? 'approved' : 'rejected';
      if (ok) {
        approvedCount++;
        approvedItems.push(item);
      }
    }
    if (approvedCount === 0) throw new Rejected(400, 'invalid_approved_keys');
    approvalStatus = approvedCount === items.length ? 'approved' : 'partial';
  }

  const decidedBy = reviewer.email.toLowerCase();
  const decidedAt = new Date().toISOString();
  const nextState = approvalStatus === 'rejected' ? 'closed' : 'open';
  const decision: ReviewDecision = {
    status: approvalStatus,
    decidedBy,
    decidedAt,
    comment,
    itemDecisions,
  };

  // Atomically claim the pending batch before updating items or dispatching workflows.
  const claimed = await db.prepare(
    `UPDATE translation_batches
     SET approval_status = ?, state = ?, decided_by = ?, decided_at = ?, decision_comment = ?, pr_dispatched = 0, updated_at = ?
     WHERE id = ? AND approval_status = 'pending'
     RETURNING id`,
  ).bind(approvalStatus, nextState, decidedBy, decidedAt, comment, decidedAt, batchId).first<{ id: number }>();
  if (!claimed) throw new Rejected(409, 'already_decided');

  const statements: D1PreparedStatement[] = [
    ...items.map((item) => {
      const idKey = `${item.section}:${item.key}`;
      return db.prepare(
        'UPDATE translation_items SET item_status = ? WHERE batch_id = ? AND section = ? AND item_key = ?',
      ).bind(itemDecisions[idKey] ?? 'rejected', batchId, item.section, item.key);
    }),
    db.prepare(
      `INSERT INTO review_audit_log (actor_email, action, target_type, target_id, details_json, created_at)
       VALUES (?, ?, 'batch', ?, ?, ?)`,
    ).bind(
      decidedBy,
      `batch_${approvalStatus}`,
      String(batchId),
      JSON.stringify({
        lang: batchRow.lang,
        approvedCount: approvedItems.length,
        totalCount: items.length,
        comment,
      }),
      decidedAt,
    ),
  ];
  await db.batch(statements);

  let prDispatched = false;
  let prDispatchStatus: PrDispatchStatus = 'not_applicable';
  const prToken = env.REVIEW_PR_TOKEN?.trim();
  const hasAutoApplicable = batchRow.lang !== 'en'
    && batchRow.lang !== 'he'
    && approvedItems.some((item) => AUTO_APPLICABLE_SECTIONS.has(item.section));
  if (approvalStatus === 'approved' || approvalStatus === 'partial') {
    if (!hasAutoApplicable) {
      prDispatchStatus = 'manual_required';
    } else if (!prToken) {
      prDispatchStatus = 'not_configured';
    } else {
      try {
        const payloadB64 = utf8ToBase64(JSON.stringify({
          batchId,
          lang: batchRow.lang,
          summary: batchRow.summary,
          decidedBy,
          items: approvedItems,
        }));
        if (payloadB64.length > MAX_WORKFLOW_B64_CHARS) {
          console.warn('translate: approved batch payload exceeds workflow dispatch limit', {
            batchId,
            lang: batchRow.lang,
            length: payloadB64.length,
            limit: MAX_WORKFLOW_B64_CHARS,
          });
          prDispatchStatus = 'too_large';
        } else {
          const dispatchResp = await fetch(
            `https://api.github.com/repos/${resolvePublicRepo(env)}/actions/workflows/apply-translations.yml/dispatches`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${prToken}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'third-beis-hamikdash-review-worker',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ref: 'main',
                inputs: {
                  batch_id: String(batchId),
                  lang: batchRow.lang,
                  approved_json_b64: payloadB64,
                },
              }),
            },
          );
          if (dispatchResp.ok || dispatchResp.status === 204) {
            prDispatched = true;
            prDispatchStatus = 'dispatched';
            await db.prepare(
              'UPDATE translation_batches SET pr_dispatched = 1, updated_at = ? WHERE id = ?',
            ).bind(new Date().toISOString(), batchId).run();
          } else {
            prDispatchStatus = 'failed';
            console.error('translate: workflow dispatch answered', dispatchResp.status, (await dispatchResp.text().catch(() => '')).slice(0, 500));
          }
        }
      } catch (error) {
        prDispatchStatus = 'failed';
        console.error('translate: workflow dispatch failed', error);
      }
    }
  }

  return { ok: true, id: batchId, approvalStatus, decision, prDispatched, prDispatchStatus };
}

async function redeemReviewerInvite(
  db: D1Database,
  rawToken: string,
  expectedEmail: string,
  passwordHash: string,
  displayName: string,
  isAdmin: boolean,
): Promise<{ id: number; display_name: string; role: 'user' | 'admin'; session_version: number; hasGoogle: boolean }> {
  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const invite = await db.prepare(
    "SELECT id, email, expires_at FROM reviewer_invites WHERE token_hash = ? AND used_at = '' LIMIT 1",
  ).bind(tokenHash).first<{ id: number; email: string; expires_at: string }>();
  if (!invite) throw new Rejected(400, 'invalid_invite');
  if (Date.parse(invite.expires_at) <= Date.now()) throw new Rejected(400, 'invalid_invite');
  const inviteEmail = invite.email.trim().toLowerCase();
  if (expectedEmail.trim().toLowerCase() !== inviteEmail) throw new Rejected(400, 'invalid_invite');

  const consumed = await db.prepare(
    "UPDATE reviewer_invites SET used_at = ? WHERE id = ? AND used_at = '' RETURNING id",
  ).bind(nowIso, invite.id).first<{ id: number }>();
  if (!consumed) throw new Rejected(409, 'invalid_invite');

  const saved = await upsertPasswordUser(db, {
    email: inviteEmail,
    name: displayName,
    passwordHash,
    isAdmin,
    mustChangePassword: false,
    emailVerified: true,
  });
  if (!saved) throw new Rejected(500, 'server_error');

  await db.prepare(
    `INSERT INTO review_audit_log (actor_email, action, target_type, target_id, details_json, created_at)
     VALUES (?, 'reviewer_invite_accepted', 'reviewer', ?, ?, ?)`,
  ).bind(inviteEmail, inviteEmail, JSON.stringify({ inviteId: invite.id }), nowIso).run();
  const user = await db.prepare('SELECT provider, provider_sub FROM users WHERE id = ?')
    .bind(saved.id).first<Pick<UserRow, 'provider' | 'provider_sub'>>();
  return { ...saved, hasGoogle: hasGoogle(user) };
}

async function handleCreateReviewerInvite(
  request: Request,
  reviewer: ReviewerIdentity,
  db: D1Database | undefined,
  url: URL,
): Promise<{ ok: true; email: string; inviteUrl: string; expiresAt: string }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  const raw = await readBody(request, MAX_BODY_BYTES);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  if (!isRecord(input) || typeof input.email !== 'string') throw new Rejected(400, 'invalid_email');
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > LIMITS.email) throw new Rejected(400, 'invalid_email');
  if (!db) throw new Rejected(503, 'db_not_configured');

  const token = randomBase64Url(32);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const expiresAt = new Date(now + INVITE_TTL_MS).toISOString();

  await db.batch([
    db.prepare(
      'INSERT INTO reviewer_invites (email, token_hash, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(email, tokenHash, reviewer.email.toLowerCase(), expiresAt, nowIso),
    db.prepare(
      `INSERT INTO review_audit_log (actor_email, action, target_type, target_id, details_json, created_at)
       VALUES (?, 'reviewer_invite_created', 'reviewer', ?, ?, ?)`,
    ).bind(reviewer.email.toLowerCase(), email, JSON.stringify({ expiresAt }), nowIso),
  ]);

  const inviteUrl = `${url.origin}${TRANSLATE_PATH}?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  return { ok: true, email, inviteUrl, expiresAt };
}

async function handlePutReviewer(
  request: Request,
  reviewer: ReviewerIdentity,
  db: D1Database | undefined,
  env: Env,
): Promise<{ ok: true; canManage: boolean; admins: string[]; reviewers: ManagedReviewerEntry[] }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  const raw = await readBody(request, MAX_BODY_BYTES);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  if (!isRecord(input) || typeof input.email !== 'string' || !Array.isArray(input.langs)) {
    throw new Rejected(400, 'invalid_reviewer');
  }
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > LIMITS.email) throw new Rejected(400, 'invalid_email');
  if (input.langs.some((l) => typeof l !== 'string' || !isReviewLang(l))) {
    throw new Rejected(400, 'invalid_lang');
  }
  if (input.password !== undefined && typeof input.password !== 'string') {
    throw new Rejected(400, 'invalid_password');
  }
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length > 0) {
    const pwError = validateNewPassword(password, email);
    if (pwError) throw new Rejected(400, pwError);
  }
  if (!db) throw new Rejected(503, 'db_not_configured');
  const langs = orderLangs(input.langs as ReviewLang[]);

  let passwordSet = false;
  if (password.length > 0) {
    const passwordHash = await hashPassword(password);
    await upsertPasswordUser(db, {
      email,
      passwordHash,
      isAdmin: isAdminEmail(email, env),
      mustChangePassword: true,
      emailVerified: true,
    });
    passwordSet = true;
  }

  await saveReviewerLangs(db, email, langs, reviewer.email, passwordSet);
  const managed = await loadAllManagedReviewers(db);
  return {
    ok: true,
    canManage: true,
    admins: [...parseAdminEmails(env.REVIEW_ADMIN_EMAILS)].sort(),
    reviewers: buildManagedReviewerEntries(env, managed),
  };
}

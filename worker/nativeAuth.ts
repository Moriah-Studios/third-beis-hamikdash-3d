/**
 * Accounts in the Android, iOS and desktop apps.
 *
 * The app runs on its own origin and cannot use the sign-in cookie of the website. It holds a Bearer token instead.
 * `withNativeClients()` stands in front of the rest of the Worker:
 *
 *  - A request from an app origin with `X-Mikdash-Native: 1` is checked here. A valid Bearer token becomes a short-lived
 *    session cookie on an internal request, so every account route works for the app without a second code path.
 *  - A new session cookie in the answer (sign-in, new password, new name) becomes a new Bearer token in the JSON body.
 *  - Google sign-in runs in the browser with the same Google client and callback as the website. The app gets a code that
 *    works once, for two minutes, and only together with the PKCE verifier that the app never sent through the browser.
 *
 * Everything else reaches the website code unchanged.
 */
import { isAccountOrDataPath } from './accountApi';
import type { D1Database } from './index';

/** The exact origins of the apps: Capacitor on Android, Capacitor on iOS, and Electron. Never a pattern. */
export const NATIVE_ORIGINS: ReadonlySet<string> = new Set(['https://localhost', 'capacitor://localhost', 'app://mikdash']);
export const NATIVE_REDIRECT_URIS: ReadonlySet<string> = new Set(['https://mikdash.app/auth/native/done', 'app.mikdash:/auth/callback']);
export const NATIVE_CODE_TTL_SECONDS = 120;

const START_PATH = '/auth/native/start';
const DONE_PATH = '/auth/native/done';
const TOKEN_PATH = '/auth/native/token';
const GOOGLE_LOGIN_PATH = '/auth/google/login';
const GOOGLE_CALLBACK_PATH = '/auth/google/callback';
const LOGOUT_PATH = '/auth/logout';
const APP_CALLBACK = 'app.mikdash:/auth/callback';

/** Routes that work before sign-in. Every other route needs a valid Bearer token. */
const PUBLIC_ROUTES: ReadonlySet<string> = new Set([
  'GET /auth/me', 'POST /auth/login', 'POST /auth/register', 'POST /auth/logout', 'POST /auth/verify-email',
  'POST /auth/forgot-password', 'POST /auth/reset-password', 'POST /api/feedback',
]);
const PRIVATE_ROUTES: ReadonlySet<string> = new Set([
  'POST /auth/password', 'POST /auth/google/unlink', 'POST /auth/verify-email/resend', 'GET /translate/api/me', 'GET /translate/api/suggestions', 'POST /translate/api/suggestions',
]);

const TOKEN_VERSION = 'native1';
const MAX_BODY_BYTES = 4 * 1024;
const TOKEN_RATE_LIMIT = { max: 30, maxDegraded: 15, windowSeconds: 900 };
/** The session cookie of an internal request is used at once. */
const INTERNAL_SESSION_SECONDS = 60;

const STATE_RE = /^[A-Za-z0-9_-]{16,256}$/;
const S256_RE = /^[A-Za-z0-9_-]{43}$/;
const VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;
const ERROR_RE = /^[a-z_]{1,40}$/;

export interface NativeAuthEnv {
  DB?: D1Database;
  SESSION_SECRET?: string;
}

export interface NativeAuthDeps {
  json(body: unknown, status: number, headers: Record<string, string>): Response;
  readBody(request: Request, maxBytes: number): Promise<string>;
  getSessionSecret(env: NativeAuthEnv): string | null;
  signCookiePayload(payload: Record<string, unknown>, secret: string): Promise<string>;
  verifyCookiePayload(value: string, secret: string): Promise<Record<string, unknown> | null>;
  cookieNames(url: URL): { session: string; oauth: string; secure: boolean };
  readCookie(request: Request, name: string): string | null;
  buildCookieHeader(name: string, value: string, maxAge: number, secure: boolean): string;
  randomBase64Url(byteLength: number): string;
  sha256Base64Url(input: string): Promise<string>;
  constantTimeEqual(a: string, b: string): boolean;
  withinNamedRateLimit(scope: string, key: string, limits: { max: number; maxDegraded: number; windowSeconds: number }): Promise<boolean>;
  sessionTtlSeconds: number;
}

/** What a session says about its user. The website keeps it in a cookie, the app in a token. */
interface SessionClaims {
  /** `users.id`. Sessions that began before this field existed do not have it. */
  readonly uid?: number;
  readonly sub: string;
  readonly email: string;
  readonly name: string;
  readonly authProvider: string;
  readonly sv: number;
  /** When the user signed in or the session was last renewed. Without `uid`, only this shows that the account is a newer one. */
  readonly iat: number;
  readonly exp: number;
}

interface NativeSession extends SessionClaims {
  /** Names the sign-in on this device. A new password keeps it, signing out ends it. */
  readonly nid: string;
}

const nowSeconds = (): number => Math.floor(Date.now() / 1000);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

function claimsOf(payload: Record<string, unknown> | null): SessionClaims | null {
  if (!payload) return null;
  const { uid, sub, email, name, authProvider, sv, iat, exp } = payload;
  if (!text(sub) || !text(email) || typeof sv !== 'number' || typeof iat !== 'number' || typeof exp !== 'number') return null;
  return { ...(typeof uid === 'number' ? { uid } : {}), sub: text(sub), email: text(email), name: text(name), authProvider: text(authProvider), sv, iat, exp };
}

export async function withNativeClients(
  request: Request,
  env: NativeAuthEnv,
  site: (request: Request) => Promise<Response>,
  deps: NativeAuthDeps,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === START_PATH) return startGoogle(request, env, url, site, deps);
  if (url.pathname === GOOGLE_CALLBACK_PATH) return finishGoogle(request, env, url, site, deps);
  if (url.pathname === DONE_PATH) return donePage(request, url, deps);

  const origin = request.headers.get('Origin');
  if (origin === null || !NATIVE_ORIGINS.has(origin)) {
    return url.pathname === TOKEN_PATH ? deps.json({ ok: false, error: 'origin_not_allowed' }, 403, {}) : site(request);
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: isAppPath(url.pathname) ? 204 : 403, headers: corsHeaders(origin) });
  // Another program on https://localhost has the same origin. Without the header it is treated like any other site.
  if (request.headers.get('X-Mikdash-Native') !== '1') {
    return url.pathname === TOKEN_PATH ? deps.json({ ok: false, error: 'origin_not_allowed' }, 403, {}) : site(request);
  }
  const answer = await answerApp(request, env, url, site, deps);
  const headers = new Headers(answer.headers);
  for (const [name, value] of Object.entries(corsHeaders(origin))) headers.set(name, value);
  headers.delete('Access-Control-Allow-Credentials');
  headers.delete('Set-Cookie');
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Mikdash-Native',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function isAppPath(pathname: string): boolean {
  if (pathname === TOKEN_PATH || isAccountOrDataPath(pathname)) return true;
  return [...PUBLIC_ROUTES, ...PRIVATE_ROUTES].some((route) => route.endsWith(` ${pathname}`));
}

async function answerApp(
  request: Request,
  env: NativeAuthEnv,
  url: URL,
  site: (request: Request) => Promise<Response>,
  deps: NativeAuthDeps,
): Promise<Response> {
  const fail = (status: number, error: string): Response => deps.json({ ok: false, error }, status, {});
  // The cross-site check is replaced by the token. That is safe only when the browser added nothing of its own.
  if (request.headers.has('Cookie')) return fail(403, 'origin_not_allowed');
  if (!isAppPath(url.pathname)) return fail(404, 'not_found');
  const secret = deps.getSessionSecret(env);
  if (url.pathname === TOKEN_PATH) return redeemCode(request, env, secret, deps);

  let session: NativeSession | null = null;
  try {
    session = secret ? await readBearer(request, env, secret, deps) : null;
  } catch (error) {
    console.error('native: session lookup failed', error);
    return fail(503, 'auth_lookup_failed');
  }
  const route = `${request.method} ${url.pathname}`;
  const open = PUBLIC_ROUTES.has(route) || (request.method === 'GET' && url.pathname.startsWith('/api/tours/shared/'));
  if (!session && !open) return fail(401, 'unauthenticated');

  const names = deps.cookieNames(url);
  const headers = new Headers(request.headers);
  for (const name of ['Authorization', 'X-Mikdash-Native', 'Sec-Fetch-Site', 'Sec-Fetch-Mode', 'Sec-Fetch-Dest', 'Referer']) headers.delete(name);
  headers.set('Origin', url.origin);
  if (session && secret) {
    const { uid, sub, email, name, authProvider, sv, iat, exp } = session;
    const cookie = await deps.signCookiePayload(
      { v: 1, uid, sub, email, name, authProvider, sv, iat, exp: Math.min(exp, nowSeconds() + INTERNAL_SESSION_SECONDS) }, secret,
    );
    headers.set('Cookie', `${names.session}=${cookie}`);
  }
  const answer = await site(new Request(request, { headers }));

  if (url.pathname === LOGOUT_PATH && answer.ok && session) {
    try {
      await revoke(env, session, deps.sessionTtlSeconds);
    } catch (error) {
      // The token still works, so the app must not say that the user is signed out.
      console.error('native: sign-out failed', error);
      return fail(503, 'server_error');
    }
    return answer;
  }
  const renewed = secret && answer.ok ? await newSessionOf(answer, names.session, secret, deps) : null;
  if (!renewed || !secret) return answer;
  const nid = session && session.email === renewed.email ? session.nid : deps.randomBase64Url(16);
  const body = (await answer.json()) as Record<string, unknown>;
  return deps.json({ ...body, ...(await tokenOf({ ...renewed, nid }, secret, deps)) }, answer.status, {});
}

/** The session in the cookie that an answer sets, or null. Signing out sets an empty cookie. */
async function newSessionOf(answer: Response, cookieName: string, secret: string, deps: NativeAuthDeps): Promise<SessionClaims | null> {
  for (const cookie of answer.headers.getSetCookie()) {
    const pair = cookie.split(';')[0]!;
    if (!pair.startsWith(`${cookieName}=`)) continue;
    const value = pair.slice(cookieName.length + 1);
    return value ? claimsOf(await deps.verifyCookiePayload(value, secret)) : null;
  }
  return null;
}

async function tokenOf(session: NativeSession, secret: string, deps: NativeAuthDeps): Promise<{ token: string; expiresAt: string }> {
  const { nid, uid, sub, email, name, authProvider, sv, iat, exp } = session;
  return {
    // A different version than a cookie, so neither can take the place of the other.
    token: await deps.signCookiePayload({ v: TOKEN_VERSION, nid, uid, sub, email, name, authProvider, sv, iat, exp }, secret),
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

async function readBearer(request: Request, env: NativeAuthEnv, secret: string, deps: NativeAuthDeps): Promise<NativeSession | null> {
  const token = /^Bearer ([\w-]{1,3000}\.[\w-]{1,100})$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) return null;
  const payload = await deps.verifyCookiePayload(token, secret);
  const claims = payload?.v === TOKEN_VERSION ? claimsOf(payload) : null;
  const nid = text(payload?.nid);
  if (!claims || !nid) return null;
  if (!env.DB) throw new Error('no database');
  const revoked = await env.DB.prepare('SELECT session_id FROM native_revoked_sessions WHERE session_id = ? LIMIT 1').bind(nid).first();
  return revoked ? null : { ...claims, nid };
}

async function revoke(env: NativeAuthEnv, session: NativeSession, ttlSeconds: number): Promise<void> {
  if (!env.DB) throw new Error('no database');
  const now = nowSeconds();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO native_revoked_sessions (session_id, expires_at, revoked_at) VALUES (?, ?, ?) ON CONFLICT(session_id) DO NOTHING')
      // A new name or password renews the token under the same id. A renewed token can end a whole session length from now,
      // later than the one that signs out. The day on top covers a renewal at this very moment.
      .bind(session.nid, Math.max(session.exp, now + ttlSeconds) + 24 * 3600, now),
    env.DB.prepare('DELETE FROM native_revoked_sessions WHERE expires_at < ?').bind(now),
  ]);
}

// ---------------------------------------------------------------------------
// Google sign-in in the browser
// ---------------------------------------------------------------------------

function appRedirect(redirectUri: string, params: Record<string, string>, cookies: readonly string[] = []): Response {
  const headers = new Headers({
    Location: `${redirectUri}?${new URLSearchParams(params).toString()}`,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
}

/** Starts the Google sign-in of the website, and adds what the app sent to the signed cookie of that sign-in. */
async function startGoogle(
  request: Request,
  env: NativeAuthEnv,
  url: URL,
  site: (request: Request) => Promise<Response>,
  deps: NativeAuthDeps,
): Promise<Response> {
  if (request.method !== 'GET') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'GET' });
  const state = url.searchParams.get('state') ?? '';
  const codeChallenge = url.searchParams.get('code_challenge') ?? '';
  const redirectUri = url.searchParams.get('redirect_uri') ?? '';
  if (!NATIVE_REDIRECT_URIS.has(redirectUri)) return deps.json({ ok: false, error: 'redirect_uri_not_allowed' }, 400, {});
  if (!STATE_RE.test(state) || !S256_RE.test(codeChallenge) || url.searchParams.get('code_challenge_method') !== 'S256') {
    return deps.json({ ok: false, error: 'invalid_request' }, 400, {});
  }
  const secret = deps.getSessionSecret(env);
  if (!secret || !env.DB) return appRedirect(redirectUri, { error: 'auth_not_configured', state });

  const login = new URL(GOOGLE_LOGIN_PATH, url.origin);
  login.searchParams.set('next', '/');
  if (url.searchParams.get('email_consent') === '1') login.searchParams.set('email_consent', '1');
  const answer = await site(new Request(login, { headers: request.headers }));
  const names = deps.cookieNames(new URL(answer.headers.get('Location') ?? '/', url));
  const cookie = answer.headers.getSetCookie().find((value) => value.startsWith(`${names.oauth}=`));
  const tx = cookie ? await deps.verifyCookiePayload(cookie.slice(names.oauth.length + 1).split(';')[0]!, secret) : null;
  if (answer.status !== 302 || !tx || typeof tx.exp !== 'number') return appRedirect(redirectUri, { error: 'auth_not_configured', state });
  const signed = await deps.signCookiePayload({ ...tx, native: { state, codeChallenge, redirectUri } }, secret);
  const headers = new Headers(answer.headers);
  headers.set('Set-Cookie', deps.buildCookieHeader(names.oauth, signed, Math.max(1, tx.exp - nowSeconds()), names.secure));
  return new Response(null, { status: 302, headers });
}

interface NativeTx { readonly state: string; readonly codeChallenge: string; readonly redirectUri: string }

function nativeTxOf(tx: Record<string, unknown> | null): NativeTx | null {
  const native = tx?.native as Partial<Record<keyof NativeTx, unknown>> | undefined;
  if (typeof native !== 'object' || native === null) return null;
  const state = text(native.state);
  const codeChallenge = text(native.codeChallenge);
  const redirectUri = text(native.redirectUri);
  return STATE_RE.test(state) && S256_RE.test(codeChallenge) && NATIVE_REDIRECT_URIS.has(redirectUri) ? { state, codeChallenge, redirectUri } : null;
}

/** Lets the website finish the Google sign-in. If the app started it, the browser gets a code for the app and no session. */
async function finishGoogle(
  request: Request,
  env: NativeAuthEnv,
  url: URL,
  site: (request: Request) => Promise<Response>,
  deps: NativeAuthDeps,
): Promise<Response> {
  const names = deps.cookieNames(url);
  const secret = deps.getSessionSecret(env);
  const raw = secret ? deps.readCookie(request, names.oauth) : null;
  const native = raw && secret ? nativeTxOf(await deps.verifyCookiePayload(raw, secret)) : null;
  if (!native || !secret) return site(request);

  const answer = await site(request);
  const clear = [deps.buildCookieHeader(names.oauth, '', 0, names.secure)];
  const { state, codeChallenge, redirectUri } = native;
  const session = answer.status === 302 ? await newSessionOf(answer, names.session, secret, deps) : null;
  if (!session) {
    const error = answer.headers.get('X-Auth-Error') ?? 'oauth_failed';
    return appRedirect(redirectUri, { error, state }, clear);
  }
  try {
    if (!env.DB) throw new Error('no database');
    const user = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1').bind(session.email.toLowerCase()).first<{ id: number }>();
    if (!user) throw new Error('the user was not stored');
    const code = deps.randomBase64Url(32);
    const now = nowSeconds();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM native_auth_codes WHERE expires_at < ?').bind(now),
      env.DB.prepare('INSERT INTO native_auth_codes (code_hash, user_id, code_challenge, redirect_uri, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(await deps.sha256Base64Url(code), String(user.id), codeChallenge, redirectUri, now + NATIVE_CODE_TTL_SECONDS, now),
    ]);
    return appRedirect(redirectUri, { code, state }, clear);
  } catch (error) {
    console.error('native: sign-in code failed', error);
    return appRedirect(redirectUri, { error: 'server_error', state }, clear);
  }
}

interface NativeUserRow {
  readonly id: number;
  readonly email: string;
  readonly display_name: string;
  readonly provider: string;
  readonly provider_sub: string;
  readonly role: 'user' | 'admin';
  readonly session_version: number;
}

/** `POST /auth/native/token`: one code and its PKCE verifier for one session. */
async function redeemCode(request: Request, env: NativeAuthEnv, secret: string | null, deps: NativeAuthDeps): Promise<Response> {
  const fail = (status: number, error: string): Response => deps.json({ ok: false, error }, status, {});
  if (request.method !== 'POST') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST, OPTIONS' });
  if (!secret || !env.DB) return fail(503, 'auth_not_configured');
  if (!(await deps.withinNamedRateLimit('native-token', request.headers.get('CF-Connecting-IP') ?? 'unknown', TOKEN_RATE_LIMIT))) return fail(429, 'rate_limited');
  let input: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(await deps.readBody(request, MAX_BODY_BYTES));
    if (typeof parsed !== 'object' || parsed === null) return fail(400, 'invalid_body');
    input = parsed as Record<string, unknown>;
  } catch {
    return fail(400, 'invalid_json');
  }
  const code = text(input.code);
  const verifier = text(input.code_verifier);
  const redirectUri = text(input.redirect_uri);
  if (!S256_RE.test(code) || !VERIFIER_RE.test(verifier) || !redirectUri) return fail(400, 'invalid_grant');
  try {
    const now = nowSeconds();
    // One statement marks the code as used, so two requests at the same moment cannot both get it. A wrong verifier uses it up too.
    const grant = await env.DB.prepare(
      `UPDATE native_auth_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?
       RETURNING user_id, code_challenge, redirect_uri`,
    ).bind(now, await deps.sha256Base64Url(code), now).first<{ user_id: string; code_challenge: string; redirect_uri: string }>();
    if (!grant) return fail(400, 'invalid_grant');
    if (!deps.constantTimeEqual(await deps.sha256Base64Url(verifier), grant.code_challenge) || grant.redirect_uri !== redirectUri) return fail(400, 'invalid_grant');
    const user = await env.DB.prepare('SELECT id, email, display_name, provider, provider_sub, role, session_version FROM users WHERE id = ? LIMIT 1')
      .bind(Number(grant.user_id)).first<NativeUserRow>();
    if (!user) return fail(400, 'invalid_grant');
    const email = user.email.toLowerCase();
    const name = user.display_name || email.split('@')[0]!;
    const sub = user.provider === 'google' && user.provider_sub ? user.provider_sub : email;
    const session: NativeSession = {
      nid: deps.randomBase64Url(16), uid: user.id, sub, email, name, authProvider: 'google_oidc', sv: Number(user.session_version), iat: now, exp: now + deps.sessionTtlSeconds,
    };
    return deps.json({ ok: true, ...(await tokenOf(session, secret, deps)), user: { id: user.id, sub, email, name, role: user.role } }, 200, {});
  } catch (error) {
    console.error('native: code exchange failed', error);
    return fail(503, 'server_error');
  }
}

/** Android opens this address in the app. This page is for a phone that opens it in the browser instead. */
async function donePage(request: Request, url: URL, deps: NativeAuthDeps): Promise<Response> {
  if (request.method !== 'GET') return deps.json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'GET' });
  const params = new URLSearchParams();
  for (const [name, rule] of [['code', S256_RE], ['state', STATE_RE], ['error', ERROR_RE]] as const) {
    const value = url.searchParams.get(name) ?? '';
    if (rule.test(value)) params.set(name, value);
  }
  const codeParam = params.get('code') ?? '';
  const query = params.toString().replaceAll('&', '&amp;');
  const nonce = deps.randomBase64Url(16);
  const codeBlock = codeParam
    ? `<section class="code-box"><p class="hint">On desktop (Unreal / Linux / Windows), copy this sign-in code or the page address into the app:</p><p class="hint" lang="he" dir="rtl">במחשב שולחני יש להעתיק את קוד ההתחברות אל היישום:</p><code class="code">${codeParam}</code></section>`
    : '';
  return new Response(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Return to the app</title>
<style nonce="${nonce}">
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#0b0a0d;color:#f3ead6;font:18px/1.6 system-ui,sans-serif}
main{max-width:28rem;padding:1.5rem;text-align:center}
h1{font-size:1.5rem;margin:0 0 .5rem}
p{margin:.5rem 0}
a{display:inline-block;margin:1.25rem 0;padding:.8rem 1.6rem;min-height:44px;box-sizing:border-box;border-radius:.6rem;background:#d9b45b;color:#17130a;font-weight:600;text-decoration:none}
a:focus-visible{outline:3px solid #fff;outline-offset:3px}
.code-box{margin-top:1.25rem;padding:1rem;border-radius:.6rem;border:1px solid rgba(217,180,91,.35);background:rgba(255,255,255,.04)}
.hint{font-size:.88rem;color:#cdc2ac}
.code{display:block;margin-top:.6rem;padding:.55rem .75rem;border-radius:.45rem;background:#17130d;color:#f6d878;font:600 .9rem/1.4 ui-monospace,monospace;word-break:break-all;user-select:all}
</style>
</head>
<body>
<main>
<h1>Return to the app</h1>
<p>Tap the button to go back to Beis HaMikdash 3D.</p>
<p lang="he" dir="rtl">לחצו על הכפתור כדי לחזור ליישום בית המקדש.</p>
<a href="${APP_CALLBACK}${query ? `?${query}` : ''}">Open the app · <span lang="he" dir="rtl">פתיחת היישום</span></a>
${codeBlock}
</main>
</body>
</html>`, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

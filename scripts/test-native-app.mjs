/**
 * Tests of the app sign-in and platform layer (`worker/nativeAuth.ts` and `src/platform/`). `scripts/test.mjs` runs them.
 * Native Android/Capacitor project tests live in `Moriah-Studios/mikdash-native`.
 */
import assert from 'node:assert/strict';
import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const SITE = 'https://mikdash.app';
const APP = 'https://localhost';
const APP_CALLBACK = 'app.mikdash:/auth/callback';
const SESSION_COOKIE = '__Host-mikdash_session';
/** The Worker counts requests in the cache of Cloudflare. */
const caches = { default: { match: async () => undefined, put: async () => {} } };
const sha256 = (value) => createHash('sha256').update(value).digest('base64url');

/** Runs `fn` with other global values, and puts the former ones back. */
export async function withGlobals(values, fn) {
  const before = Object.keys(values).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries(values)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  try {
    return await fn();
  } finally {
    for (const [name, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
}

function memoryD1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const file of fs.readdirSync(path.join(ROOT, 'migrations')).filter((name) => name.endsWith('.sql')).sort()) db.exec(read(`migrations/${file}`));
  const prepare = (sql) => {
    let args = [];
    const now = () => {
      const statement = db.prepare(sql);
      if (/^\s*(SELECT|WITH)|RETURNING/i.test(sql)) return { results: statement.all(...args), success: true, meta: {} };
      const { changes, lastInsertRowid } = statement.run(...args);
      return { results: [], success: true, meta: { changes: Number(changes), last_row_id: Number(lastInsertRowid) } };
    };
    const bound = {
      bind(...values) { args = values; return bound; },
      async first() { return now().results[0] ?? null; },
      async all() { return now(); },
      async run() { return now(); },
      now,
    };
    return bound;
  };
  return {
    db,
    prepare,
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const out = statements.map((statement) => statement.now());
        db.exec('COMMIT');
        return out;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async exec(sql) { db.exec(sql); return { count: 1, duration: 0 }; },
  };
}

/** The Worker with its database, a stand-in for Google, and an app that talks to them. */
async function startWorker(vite) {
  const mod = await vite.ssrLoadModule('/worker/index.ts');
  mod.clearGoogleCertCacheForTests();
  const d1 = memoryD1();
  const env = {
    ASSETS: { fetch: async () => new Response('page', { status: 200 }) },
    DB: d1,
    SESSION_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
    EMAIL: { send: async () => ({ messageId: '1' }) },
    EMAIL_FROM: 'noreply@mikdash.app',
    GOOGLE_CLIENT_ID: 'test-client',
    GOOGLE_CLIENT_SECRET: 'test-secret',
  };
  let ip = 0;
  /** Each request has an address of its own, so that the rate limits stay out of the way. */
  const send = (pathname, { method = 'GET', headers = {}, body } = {}) => mod.default.fetch(new Request(new URL(pathname, SITE), {
    method, headers: { 'CF-Connecting-IP': `198.51.100.${++ip % 250}`, ...headers }, body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  /** As the app sends it: its own origin, the header, no cookie. */
  const app = (pathname, { method, token, origin = APP, headers = {}, body } = {}) => send(pathname, {
    method,
    body,
    headers: {
      Origin: origin, 'X-Mikdash-Native': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers,
    },
  });

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'key-1', alg: 'RS256', use: 'sig' };
  const google = { email: 'chaya@example.org', sub: 'google-7', nonce: '' };
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const idToken = () => {
    const now = Math.floor(Date.now() / 1000);
    const input = `${part({ alg: 'RS256', typ: 'JWT', kid: 'key-1' })}.${part({
      iss: 'https://accounts.google.com', aud: env.GOOGLE_CLIENT_ID, sub: google.sub, email: google.email, email_verified: true, name: 'Chaya', nonce: google.nonce, iat: now, exp: now + 600,
    })}`;
    return `${input}.${createSign('RSA-SHA256').update(input).sign(privateKey).toString('base64url')}`;
  };
  const googleFetch = async (input) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] });
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ id_token: idToken() });
    throw new Error(`Unexpected request in the test: ${url}`);
  };

  /** What the browser of the phone does between the start address and the link back to the app. */
  const browserSignIn = async (startPath, answer = 'code=google-code') => {
    const start = await send(startPath);
    assert.equal(start.status, 302);
    const toGoogle = new URL(start.headers.get('Location'));
    assert.equal(toGoogle.origin, 'https://accounts.google.com');
    assert.equal(toGoogle.searchParams.get('redirect_uri'), `${SITE}/auth/google/callback`, 'the app uses the Google callback of the website');
    google.nonce = toGoogle.searchParams.get('nonce');
    const [cookie] = start.headers.getSetCookie();
    assert.match(cookie, /HttpOnly/i);
    const back = await send(`/auth/google/callback?${answer}&state=${encodeURIComponent(toGoogle.searchParams.get('state'))}`, { headers: { Cookie: cookie.split(';')[0] } });
    assert.equal(back.status, 302);
    assert.ok(!back.headers.getSetCookie().some((value) => value.startsWith(`${SESSION_COOKIE}=`)), 'the browser is not signed in to the website on the way');
    return new URL(back.headers.get('Location'));
  };
  return { mod, env, db: d1.db, send, app, google, googleFetch, browserSignIn };
}

/** What an app keeps to itself, and the address it opens. */
function pkce({ redirectUri = APP_CALLBACK } = {}) {
  const verifier = randomBytes(32).toString('base64url');
  const state = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({ state, code_challenge: sha256(verifier), code_challenge_method: 'S256', redirect_uri: redirectUri, email_consent: '1' });
  return { verifier, state, redirectUri, start: `/auth/native/start?${query}` };
}

export async function checkNativeAuth(vite) {
  console.log('\nAndroid app: sign-in (worker/nativeAuth.ts)');
  const worker = await startWorker(vite);
  const { db, send, app, google, browserSignIn, env, mod } = worker;
  const errorOf = async (response) => [response.status, (await response.json()).error];
  const redeem = (flow, code, change = {}) => app('/auth/native/token', { method: 'POST', body: { code, code_verifier: flow.verifier, redirect_uri: flow.redirectUri, ...change } });

  await withGlobals({ fetch: worker.googleFetch, caches }, async () => {
    // Google sign-in from start to finish.
    const flow = pkce();
    const link = await browserSignIn(flow.start);
    assert.equal(`${link.protocol}${link.pathname}`, APP_CALLBACK);
    assert.equal(link.searchParams.get('state'), flow.state, 'the app gets its own state back');
    const code = link.searchParams.get('code');
    const [stored] = db.prepare('SELECT * FROM native_auth_codes').all();
    assert.equal(stored.code_hash, sha256(code));
    assert.ok(!Object.values(stored).includes(code), 'the database never holds the code itself');
    assert.equal(stored.expires_at - stored.created_at, 120);

    const answer = await redeem(flow, code);
    assert.equal(answer.status, 200);
    assert.equal(answer.headers.get('Access-Control-Allow-Origin'), APP);
    assert.equal(answer.headers.get('Access-Control-Allow-Credentials'), null);
    assert.deepEqual(answer.headers.getSetCookie(), []);
    const { token, user, expiresAt } = await answer.json();
    const uidOf = (value) => JSON.parse(Buffer.from(value.split('.')[0], 'base64url')).uid;
    assert.ok(user.id > 0 && uidOf(token) === user.id, 'the token names the account by its id');
    assert.equal(user.email, 'chaya@example.org');
    assert.ok(Date.parse(expiresAt) > Date.now());
    assert.equal(db.prepare('SELECT code_hash FROM native_auth_codes WHERE used_at IS NULL').all().length, 0);

    // The code works once, also when two requests come at the same moment.
    assert.deepEqual(await errorOf(await redeem(flow, code)), [400, 'invalid_grant'], 'a replayed code is refused');
    const twice = pkce();
    const twiceCode = (await browserSignIn(twice.start)).searchParams.get('code');
    const both = await Promise.all([redeem(twice, twiceCode), redeem(twice, twiceCode)]);
    assert.deepEqual(both.map(({ status }) => status).sort(), [200, 400]);

    // A wrong verifier is refused, and it uses the code up.
    const guessed = pkce();
    const guessedCode = (await browserSignIn(guessed.start)).searchParams.get('code');
    assert.deepEqual(await errorOf(await redeem(guessed, guessedCode, { code_verifier: pkce().verifier })), [400, 'invalid_grant']);
    assert.deepEqual(await errorOf(await redeem(guessed, guessedCode)), [400, 'invalid_grant'], 'nobody can try verifiers one by one');

    // An expired code, and a code for another way back.
    const late = pkce();
    const lateCode = (await browserSignIn(late.start)).searchParams.get('code');
    db.prepare('UPDATE native_auth_codes SET expires_at = ? WHERE code_hash = ?').run(Math.floor(Date.now() / 1000) - 1, sha256(lateCode));
    assert.deepEqual(await errorOf(await redeem(late, lateCode)), [400, 'invalid_grant'], 'an expired code is refused');
    const other = pkce();
    const otherCode = (await browserSignIn(other.start)).searchParams.get('code');
    assert.deepEqual(await errorOf(await redeem(other, otherCode, { redirect_uri: `${SITE}/auth/native/done` })), [400, 'invalid_grant']);

    // The App Link is the other allowed way back. Its page keeps only values of the right form.
    const page = pkce({ redirectUri: `${SITE}/auth/native/done` });
    const done = await browserSignIn(page.start);
    assert.equal(`${done.origin}${done.pathname}`, page.redirectUri);
    const donePage = await send(`${done.pathname}${done.search}&error=%22%3E%3Cscript%3E`);
    const html = await donePage.text();
    assert.ok(html.includes(`${APP_CALLBACK}?code=${done.searchParams.get('code')}&amp;state=${page.state}`));
    assert.ok(!html.includes('<script'));
    assert.match(donePage.headers.get('Content-Security-Policy'), /default-src 'none'/);
    for (const [, words] of html.matchAll(/lang="he" dir="rtl">([^<]*)</g)) assert.ok(words.length > 3 && !/[A-Za-z]/.test(words), `Latin letters in Hebrew: ${words}`);

    // The user can say no to Google.
    const refused = pkce();
    const refusal = await browserSignIn(refused.start, 'error=access_denied');
    assert.deepEqual(Object.fromEntries(refusal.searchParams), { error: 'oauth_cancelled', state: refused.state });

    // The start address accepts S256 and the two listed ways back only.
    for (const [change, error] of [
      [{ redirect_uri: 'https://example.org/auth/callback' }, 'redirect_uri_not_allowed'],
      [{ redirect_uri: `${APP_CALLBACK}/extra` }, 'redirect_uri_not_allowed'],
      [{ redirect_uri: '' }, 'redirect_uri_not_allowed'],
      [{ code_challenge_method: 'plain' }, 'invalid_request'],
      [{ code_challenge: 'short' }, 'invalid_request'],
      [{ state: 'short' }, 'invalid_request'],
    ]) {
      const query = new URLSearchParams(pkce().start.split('?')[1]);
      for (const [name, value] of Object.entries(change)) query.set(name, value);
      assert.deepEqual(await errorOf(await send(`/auth/native/start?${query}`)), [400, error], JSON.stringify(change));
    }

    // The website keeps its cookie sign-in, and its answer never holds a token.
    const web = await send('/auth/google/login?email_consent=1');
    const toGoogle = new URL(web.headers.get('Location'));
    google.nonce = toGoogle.searchParams.get('nonce');
    const webBack = await send(`/auth/google/callback?code=x&state=${encodeURIComponent(toGoogle.searchParams.get('state'))}`, { headers: { Cookie: web.headers.getSetCookie()[0].split(';')[0] } });
    assert.ok(webBack.headers.getSetCookie().some((value) => value.startsWith(`${SESSION_COOKIE}=`)));
    assert.equal(new URL(webBack.headers.get('Location'), SITE).origin, SITE, 'a sign-in of the website stays on the website');

    // Who may ask: exactly three origins, with the header, and without a cookie.
    assert.deepEqual([...(await vite.ssrLoadModule('/worker/nativeAuth.ts')).NATIVE_ORIGINS].sort(), ['app://mikdash', 'capacitor://localhost', 'https://localhost']);
    for (const origin of ['https://example.org', 'http://localhost', 'https://localhost:8443', 'https://localhost.example.org', 'null']) {
      const denied = await app('/auth/native/token', { method: 'POST', origin, body: { code, code_verifier: flow.verifier, redirect_uri: flow.redirectUri } });
      assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null, origin);
      assert.deepEqual(await errorOf(denied), [403, 'origin_not_allowed'], origin);
      const tours = await app('/api/tours', { origin, token });
      assert.ok(tours.status === 401 || tours.status === 403, `a token does not work from ${origin}`);
      assert.equal(tours.headers.get('Access-Control-Allow-Origin'), null, origin);
    }
    const preflight = await send('/api/tours', { method: 'OPTIONS', headers: { Origin: APP, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,x-mikdash-native' } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), APP);
    assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Authorization.*X-Mikdash-Native/);
    assert.equal(preflight.headers.get('Access-Control-Allow-Credentials'), null);
    assert.equal((await send('/admin/api/users', { method: 'OPTIONS', headers: { Origin: APP } })).status, 403, 'the admin pages are closed to the app');

    // The cross-site check gives way to a valid token, and only when no cookie came along.
    const note = { title: 'Azarah', payload: {} };
    const cookie = `${SESSION_COOKIE}=${await mod.signCookiePayload({ v: 1, sub: user.sub, email: user.email, name: 'Chaya', authProvider: 'google_oidc', sv: 1, iat: Math.floor(Date.now() / 1000), exp: 4102444800 }, env.SESSION_SECRET)}`;
    assert.deepEqual(await errorOf(await app('/api/tours', { method: 'POST', token, headers: { Cookie: cookie }, body: note })), [403, 'origin_not_allowed'], 'token and cookie together are refused');
    assert.deepEqual(await errorOf(await app('/api/tours', { method: 'POST', headers: { Cookie: cookie }, body: note })), [403, 'origin_not_allowed'], 'a cookie from the app origin is refused');
    const noHeader = await send('/api/tours', { method: 'POST', headers: { Origin: APP, Cookie: cookie, 'Content-Type': 'application/json' }, body: note });
    assert.equal(noHeader.status, 403, 'https://localhost without the header is a foreign site');
    assert.deepEqual(await errorOf(await app('/api/tours', { method: 'POST', body: note })), [401, 'unauthenticated']);
    for (const bad of [`${token}x`, token.replace(/^./, (c) => (c === 'e' ? 'f' : 'e')), cookie.split('=')[1]]) {
      assert.deepEqual(await errorOf(await app('/api/tours', { token: bad })), [401, 'unauthenticated'], 'a changed token, or a cookie value in the place of a token');
    }
    const asCookie = await send('/api/tours', { headers: { Cookie: `${SESSION_COOKIE}=${token}` } });
    assert.equal(asCookie.status, 401, 'a token does not work as a cookie');

    // With the token, the account routes work as on the website.
    const tour = {
      v: 1, title: { en: 'My tour' }, playMode: 'guided',
      stops: [{ title: { en: 'Stop' }, note: { en: 'Text' }, era: 'bayis_shlishi', lighting: 'morning', cameraAmos: { pos: [50, 20, 40], target: [0, 8, 0], fov: 50 } }],
    };
    const created = await app('/api/tours', { method: 'POST', token, body: tour });
    assert.equal(created.status, 201);
    assert.equal(created.headers.get('Access-Control-Allow-Origin'), APP);
    const tourId = (await created.json()).tour.id;
    assert.equal((await (await app('/api/tours', { token })).json()).tours.length, 1);
    const me = await (await app('/auth/me', { token })).json();
    assert.equal(me.signedIn, true);
    assert.equal(me.user.email, 'chaya@example.org');
    assert.equal((await app(`/api/tours/${tourId}`, { method: 'DELETE', token })).status, 200);

    // Signing out ends this token, and no other one.
    const second = pkce();
    const { token: secondToken } = await (await redeem(second, (await browserSignIn(second.start)).searchParams.get('code'))).json();
    const signedOut = await app('/auth/logout', { method: 'POST', token, body: {} });
    assert.equal(signedOut.status, 200);
    assert.deepEqual(signedOut.headers.getSetCookie(), [], 'the app never gets a cookie');
    assert.deepEqual(await errorOf(await app('/api/tours', { token })), [401, 'unauthenticated'], 'the token ends with the sign-out');
    assert.equal((await (await app('/auth/me', { token })).json()).signedIn, false);
    assert.equal((await app('/api/tours', { token: secondToken })).status, 200, 'the other device stays signed in');

    // A new name renews the token under the same id. Signing out with the older token ends the renewed one too, and for
    // as long as that one would have lasted, also after other sign-outs have cleaned up the table.
    const DAY = 24 * 3600 * 1000;
    const start = Date.now();
    const realNow = Date.now;
    const at = async (days, run) => {
      Date.now = () => start + days * DAY + 1000;
      try { return await run(); } finally { Date.now = realNow; }
    };
    const signIn = async (email) => (await (await app('/auth/register', { method: 'POST', body: { email, password: 'Mikdash#Pass!2026', name: 'Dov', emailConsent: true } })).json()).token;
    const older = await signIn('dov@example.org');
    const sessionIdOf = (value) => JSON.parse(Buffer.from(value.split('.')[0], 'base64url')).nid;
    await at(6.5, async () => {
      const renamed = await app('/api/account/profile', { method: 'PATCH', token: older, body: { name: 'Dov Ber' } });
      assert.equal(renamed.status, 200);
      const { token: newer } = await renamed.json();
      assert.equal(sessionIdOf(newer), sessionIdOf(older), 'a renewed token keeps its id');
      assert.ok(uidOf(older) > 0 && uidOf(newer) === uidOf(older));
      assert.equal((await app('/api/tours', { token: newer })).status, 200);
      assert.equal((await app('/auth/logout', { method: 'POST', token: older, body: {} })).status, 200);
      const row = db.prepare('SELECT expires_at, revoked_at FROM native_revoked_sessions WHERE session_id = ?').get(sessionIdOf(older));
      assert.ok(row.expires_at - row.revoked_at >= 8 * 24 * 3600, 'kept for a whole session and one day');
      for (const days of [6.5, 8.1, 10, 13.4]) {
        await at(days, async () => {
          const passerBy = await signIn(`day-${days}@example.org`);
          assert.equal((await app('/auth/logout', { method: 'POST', token: passerBy, body: {} })).status, 200);
          assert.deepEqual(await errorOf(await app('/api/tours', { token: newer })), [401, 'unauthenticated'], `the renewed token is still ended on day ${days}`);
        });
      }
    });

    // Email and password. The token is in the body, and only for the app.
    const account = { email: 'levi@example.org', password: 'Mikdash#Pass!2026', name: 'Levi', emailConsent: true };
    const registered = await app('/auth/register', { method: 'POST', body: account });
    assert.equal(registered.status, 201);
    assert.deepEqual(registered.headers.getSetCookie(), []);
    const first = await registered.json();
    assert.equal((await app('/api/tours', { token: first.token })).status, 200);
    const login = await (await app('/auth/login', { method: 'POST', body: { email: account.email, password: account.password } })).json();
    assert.equal(login.user.email, account.email);
    assert.ok(login.expiresAt);
    const webLogin = await send('/auth/login', { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: { email: account.email, password: account.password } });
    assert.equal(webLogin.status, 200);
    assert.ok(!('token' in await webLogin.json()));
    assert.ok(webLogin.headers.getSetCookie().some((value) => value.startsWith(`${SESSION_COOKIE}=`)));
    const wrong = await app('/auth/login', { method: 'POST', body: { email: account.email, password: 'Wrong#Pass!2026' } });
    assert.equal(wrong.status, 401);
    assert.ok(!('token' in await wrong.json()));

    // A new password ends the tokens of the other devices. This device gets a new one.
    const changed = await app('/auth/password', { method: 'POST', token: login.token, body: { currentPassword: account.password, newPassword: 'Another#Pass!2027' } });
    const renewed = await changed.json();
    assert.equal(changed.status, 200, JSON.stringify(renewed));
    assert.equal((await app('/api/tours', { token: renewed.token })).status, 200);
    assert.equal((await app('/api/tours', { token: first.token })).status, 401);
    assert.deepEqual([first.token, login.token, renewed.token].map(uidOf), Array(3).fill(login.user.id));

    // The token of a deleted account is not a session of the next account with the same address.
    const leaving = { ...account, email: 'leaving@example.org' };
    const { token: left } = await (await app('/auth/register', { method: 'POST', body: leaving })).json();
    assert.equal((await app('/api/account', { method: 'DELETE', token: left, body: { password: leaving.password } })).status, 200);
    const { token: next } = await (await app('/auth/register', { method: 'POST', body: leaving })).json();
    assert.deepEqual([(await app('/api/tours', { token: left })).status, (await app('/api/tours', { token: next })).status], [401, 200]);

    // A token from before it had the id: it works for the account that it was made for, and gets the id when it is renewed. An
    // account that began later refuses it, although the address and the session version are the same.
    const began = (iso) => db.prepare('UPDATE users SET created_at = ? WHERE email = ?').run(iso, leaving.email);
    const issued = Math.floor(Date.now() / 1000) - 3600;
    const { uid, ...withoutId } = JSON.parse(Buffer.from(next.split('.')[0], 'base64url'));
    const early = await mod.signCookiePayload({ ...withoutId, iat: issued }, env.SESSION_SECRET);
    began(new Date((issued - 60) * 1000).toISOString());
    assert.equal((await app('/api/tours', { token: early })).status, 200, 'the account was there first');
    const renamed = await (await app('/api/account/profile', { method: 'PATCH', token: early, body: { name: 'Chaya' } })).json();
    assert.equal(uidOf(renamed.token), uid);
    for (const route of ['/api/tours', '/api/account/export']) {
      for (const [later, status] of [[2, 200], [3, 401], [600, 401]]) {
        began(new Date((issued + later) * 1000).toISOString());
        assert.equal((await app(route, { token: early })).status, status, `${route}: the account began ${later} s after the token`);
      }
    }
    assert.equal((await app('/api/account', { method: 'DELETE', token: early, body: { password: leaving.password } })).status, 401);
    assert.equal((await app('/api/tours', { token: renamed.token })).status, 200, 'the id decides when there is one');

    // Without the tables of migration 0009, the app is told so. The website goes on working.
    db.exec('DROP TABLE native_revoked_sessions');
    const silent = { ...console, error: () => {} };
    await withGlobals({ console: silent }, async () => {
      assert.deepEqual(await errorOf(await app('/api/tours', { token: renewed.token })), [503, 'auth_lookup_failed']);
    });
    assert.equal((await send('/auth/me', { headers: { Cookie: cookie } })).status, 200);
  });
  console.log('  PASS  PKCE sign-in, replayed, expired and guessed codes, app origins, cookies, Bearer tokens, sign-out and email sign-in');
}

/** Stands in for the app around the page. `calls` lists what the page asked of it. */
export function fakeAndroid(overrides = {}) {
  const calls = [];
  const listeners = {};
  const store = {};
  const answers = {
    'MikdashNative.isAvailable': () => ({ available: true, languages: ['en', 'he', 'fr'] }),
    'MikdashNative.speak': () => ({ outcome: 'done' }),
    'MikdashNative.getSecureItem': ({ key }) => ({ value: store[key] ?? null }),
    'MikdashNative.setSecureItem': ({ key, value }) => { store[key] = value; },
    'MikdashNative.removeSecureItem': ({ key }) => { delete store[key]; },
    ...overrides,
  };
  const plugin = (name) => new Proxy({
    addListener: (event, fn) => { listeners[event] = fn; },
  }, {
    get: (target, method) => target[method] ?? (async (options) => {
      calls.push([`${name}.${method}`, options]);
      return answers[`${name}.${method}`]?.(options);
    }),
  });
  return {
    calls,
    listeners,
    store,
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: Object.fromEntries(['MikdashNative', 'App', 'Browser', 'Haptics', 'Share'].map((name) => [name, plugin(name)])),
    },
  };
}

export async function checkPlatformLayer(vite) {
  console.log('\nAndroid app: platform layer (src/platform)');
  const platform = await vite.ssrLoadModule('/src/platform/index.ts');
  const account = await vite.ssrLoadModule('/src/data/accountClient.ts');
  const { createNarrator } = await vite.ssrLoadModule('/src/engine/narrator.ts');
  const settle = () => new Promise((done) => { setTimeout(done, 20); });
  const requests = [];
  const recordFetch = async (url, init) => {
    requests.push({ url: String(url), credentials: init?.credentials, headers: new Headers(init?.headers) });
    return Response.json({ ok: true });
  };
  const windowAt = (href, extra = {}) => ({
    location: new URL(href), setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, addEventListener() {}, removeEventListener() {}, ...extra,
  });
  const localStorage = { getItem: () => null, setItem: (key) => { throw new Error(`localStorage was written: ${key}`); }, removeItem() {} };

  // On the website nothing changes: relative addresses, the cookie, and the address of the page itself.
  await withGlobals({ window: windowAt('https://preview.example.org/?era=mishkan#a'), fetch: recordFetch }, async () => {
    assert.equal(platform.isNativeApp(), false);
    assert.equal(platform.getPlatform(), 'web');
    assert.equal(platform.getApiBaseUrl(), '');
    assert.equal(platform.getPublicOrigin(), 'https://preview.example.org');
    assert.equal(platform.getPublicHref(), 'https://preview.example.org/?era=mishkan#a');
    assert.equal(platform.hasNativeSpeech(), false);
    assert.equal(platform.canSpeakNative('en'), false);
    assert.equal(await platform.getAuthToken(), null);
    platform.triggerHaptic('light');
    platform.registerBackButtonHandler(() => { throw new Error('there is no Back button'); });
    await platform.apiFetch('/auth/me');
    assert.deepEqual([requests[0].url, requests[0].credentials, [...requests[0].headers]], ['/auth/me', 'same-origin', []]);
    assert.equal(await account.startNativeGoogleSignIn(), false);
    assert.equal(await account.completeNativeAuthCallback(`${APP_CALLBACK}?code=x&state=y`), null);
  });
  requests.length = 0;

  // In the app.
  const android = fakeAndroid();
  await withGlobals({ window: windowAt(`${APP}/?era=mishkan`, { Capacitor: android.Capacitor }), fetch: recordFetch, localStorage }, async () => {
    const called = (name) => android.calls.filter(([method]) => method === name).map(([, options]) => options);
    assert.equal(platform.isNativeApp(), true);
    assert.equal(platform.getPlatform(), 'android');
    assert.equal(platform.getApiBaseUrl(), SITE);
    assert.equal(platform.getPublicOrigin(), SITE);
    assert.equal(platform.getPublicHref(), `${SITE}/?era=mishkan`, 'a shared link never says localhost');

    // The token lives in the secure store, and goes to mikdash.app only.
    await platform.apiFetch('/auth/me');
    assert.equal(requests[0].headers.get('Authorization'), null);
    await platform.setAuthToken('secret-token');
    assert.equal(android.store.session, 'secret-token');
    await platform.apiFetch('/api/tours', { headers: { Accept: 'application/json' } });
    assert.equal(requests[1].url, `${SITE}/api/tours`);
    assert.equal(requests[1].credentials, 'omit');
    assert.equal(requests[1].headers.get('Authorization'), 'Bearer secret-token');
    assert.equal(requests[1].headers.get('X-Mikdash-Native'), '1');
    assert.equal(requests[1].headers.get('Accept'), 'application/json');
    for (const foreign of ['https://example.org/api', '//example.org/api']) {
      await platform.apiFetch(foreign);
      assert.equal(requests.at(-1).headers.get('Authorization'), null, foreign);
    }
    await platform.clearAuthToken();
    assert.equal(await platform.getAuthToken(), null);
    assert.ok(!('session' in android.store));

    // Sharing, files and haptics go to the phone.
    assert.equal(await platform.shareContent({ title: 'View', url: `${SITE}/?at=1` }), 'shared');
    assert.equal(called('Share.share')[0].url, `${SITE}/?at=1`);
    const bytes = randomBytes(800_001);
    assert.equal(await platform.saveOrShareFile(new Blob([bytes]), 'passport.json', 'application/json'), true);
    const pieces = called('MikdashNative.writeFile');
    assert.deepEqual(pieces.map(({ append }) => append), [false, true]);
    assert.ok(Buffer.concat(pieces.map(({ data }) => Buffer.from(data, 'base64'))).equals(bytes), 'the pieces make the same file');
    assert.deepEqual(called('MikdashNative.saveOrShareFile'), [{ name: 'passport.json', mimeType: 'application/json' }]);
    platform.triggerHaptic('success');
    assert.deepEqual(called('Haptics.notification'), [{ type: 'SUCCESS' }]);

    // Back closes one layer. With nothing open the app goes to the background.
    let open = 1;
    platform.registerBackButtonHandler(() => open-- > 0);
    android.listeners.backButton({ canGoBack: true });
    assert.equal(called('App.minimizeApp').length, 0);
    android.listeners.backButton({ canGoBack: true });
    assert.equal(called('App.minimizeApp').length, 1);
    const links = [];
    platform.registerAppUrlOpenHandler((link) => links.push(link));
    android.listeners.appUrlOpen({ url: `${SITE}/?story=1` });
    assert.deepEqual(links, [`${SITE}/?story=1`]);

    // Reading aloud without speechSynthesis: the voices of the device, and captions for the languages it lacks.
    assert.equal(platform.hasNativeSpeech(), true);
    let voicesKnown = 0;
    const narrator = createNarrator({ onVoicesChange: () => { voicesKnown++; } });
    await settle();
    assert.ok(voicesKnown > 0);
    assert.deepEqual(['en', 'he', 'yi', 'fr', 'ru', 'es'].filter((lang) => narrator.canSpeak(lang)), ['en', 'he', 'fr']);
    await new Promise((done) => { narrator.speak('The Kohen lights the Menorah. It has seven lamps.', 'en', done); });
    assert.ok(called('MikdashNative.speak').length >= 1);
    assert.ok(called('MikdashNative.speak').every(({ lang, text }) => lang === 'en' && text.length > 0));
    narrator.dispose();
  });

  // The window around the legal pages has the words of the links that open it, in six languages.
  const { LEGAL_WORDS } = await vite.ssrLoadModule('/src/platform/legalPage.ts');
  const { t } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const { SUPPORTED_LANGS, ensureLocalePack } = await vite.ssrLoadModule('/src/data/i18n.ts');
  assert.deepEqual(Object.keys(LEGAL_WORDS).sort(), [...SUPPORTED_LANGS].sort());
  for (const lang of SUPPORTED_LANGS) {
    await ensureLocalePack(lang);
    const shown = { privacy: t(lang, 'privacyPolicy'), terms: t(lang, 'termsOfService'), license: t(lang, 'gplLicenseShort'), close: t(lang, 'close') };
    assert.deepEqual(LEGAL_WORDS[lang], shown, lang);
    if (lang === 'he' || lang === 'yi') assert.ok(!Object.values(LEGAL_WORDS[lang]).some((word) => /[A-Za-z]/.test(word)), `Latin letters in ${lang}`);
  }

  // Google sign-in: the real client and the real Worker, with the browser of the phone in between.
  const worker = await startWorker(vite);
  const phone = fakeAndroid();
  const viaWorker = async (input, init) => {
    const url = String(input);
    if (!url.startsWith(`${SITE}/`)) return worker.googleFetch(input);
    assert.equal(init.credentials, 'omit');
    const headers = new Headers(init.headers);
    headers.set('Origin', APP);
    return worker.mod.default.fetch(new Request(url, { ...init, headers }), worker.env);
  };
  await withGlobals({ window: windowAt(`${APP}/`, { Capacitor: phone.Capacitor }), fetch: viaWorker, caches, localStorage: { ...localStorage, setItem() {} } }, async () => {
    assert.equal(await account.startNativeGoogleSignIn(), true);
    const [, { url }] = phone.calls.find(([method]) => method === 'Browser.open');
    assert.ok(url.startsWith(`${SITE}/auth/native/start?`));
    const { verifier } = JSON.parse(phone.store['google-sign-in']);
    assert.ok(!url.includes(verifier), 'the verifier never goes through the browser');
    const link = await worker.browserSignIn(url.slice(SITE.length));

    const foreign = new URL(link);
    foreign.searchParams.set('state', randomBytes(32).toString('base64url'));
    assert.equal(await account.completeNativeAuthCallback(foreign.href), null, 'a link that this device did not ask for is ignored');
    assert.equal(await account.completeNativeAuthCallback(`${SITE}/?story=1`), null);
    assert.equal(phone.store.session, undefined);

    assert.deepEqual(await account.completeNativeAuthCallback(link.href), { ok: true });
    assert.equal(account.getAccountSnapshot().status, 'signed_in');
    assert.equal(account.getAccountSnapshot().user.email, 'chaya@example.org');
    const { session } = phone.store;
    assert.ok(session.length > 100);
    assert.equal(await account.completeNativeAuthCallback(link.href), null, 'the same link again does nothing');

    assert.equal((await account.logoutAccount()).ok, true);
    assert.equal(phone.store.session, undefined, 'signing out empties the secure store');
    assert.equal((await worker.app('/api/tours', { token: session })).status, 401, 'and ends the token on the server');
  });
  console.log('  PASS  website unchanged; in the app: API address, token store, files, haptics, Back, links, voices and Google sign-in');
}


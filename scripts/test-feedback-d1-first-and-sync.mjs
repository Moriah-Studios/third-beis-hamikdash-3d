/**
 * Feedback that no trouble at GitHub can lose, the emails about it, and the sync that brings older GitHub issues into `/admin`.
 *
 * It runs the real Worker on an in-memory SQLite database with the real migrations. GitHub is a stand-in that keeps issues, so
 * that a test can also send a report through the form and read the same issue back. All names and addresses are invented.
 *
 * Run: node scripts/test-feedback-d1-first-and-sync.mjs
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { feedbackSql, feedbackSummary, writePrivateFile } from './backfill-github-feedback.mjs';
import { createMiniDom, MiniElement } from './lib/miniDom.mjs';
import { withGlobals } from './test-native-app.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = 'Moriah-Studios/third-beis-hamikdash-3d';
/** The name of the same repository before it was transferred. GitHub sends requests for it on to the current one. */
const FORMER = 'shliachtx/third-beis-hamikdash-3d';
const PRIVATE = 'example-owner/feedback-private';
const SITE = 'https://mikdash.app';
const PASSWORD = 'Mikdash#Pass!2026';

const vite = await createServer({
  configFile: false, root: ROOT, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
});
const { default: worker } = await vite.ssrLoadModule('/worker/index.ts');
const { canonicalEmail, emailHash, parseFeedbackIssue, parsePrivateContact, readGitHubFeedback } = await vite.ssrLoadModule('/worker/feedbackGithub.ts');

// ---- Stand-ins ----

let databases = 0;
/** D1 over SQLite. `fail(sql)` returning true makes that query fail, as an outage does. */
function memoryD1(migrations = () => true) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const file of fs.readdirSync(path.join(ROOT, 'migrations')).filter((name) => name.endsWith('.sql')).sort()) {
    if (migrations(file)) db.exec(fs.readFileSync(path.join(ROOT, 'migrations', file), 'utf8'));
  }
  // The Worker limits requests per user id, and its memory outlives a database of this test.
  db.prepare("INSERT INTO sqlite_sequence (name, seq) VALUES ('users', ?)").run(++databases * 1000);
  const D1 = {
    db,
    fail: () => false,
    prepare(sql) {
      let args = [];
      const now = () => {
        if (D1.fail(sql)) throw new Error('D1_ERROR: storage is unavailable');
        const before = db.prepare('SELECT total_changes() AS n').get().n;
        const results = db.prepare(sql).all(...args);
        const { n, id } = db.prepare('SELECT total_changes() AS n, last_insert_rowid() AS id').get();
        return { results, success: true, meta: { changes: n - before, last_row_id: id } };
      };
      const bound = { bind(...values) { args = values; return bound; }, first: async () => now().results[0] ?? null, all: async () => now(), run: async () => now(), now };
      return bound;
    },
    async batch(statements) {
      db.exec('BEGIN');
      try { const out = statements.map((s) => s.now()); db.exec('COMMIT'); return out; } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
  return D1;
}

/** GitHub with a list of issues per repository, whose names ignore case. `answer(request)` may return a Response, or throw, to replace the normal answer. */
function fakeGitHub() {
  const hub = { repos: { [PUBLIC]: [], [PRIVATE]: [] }, calls: [], answer: () => null };
  hub.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    assert.equal(url.host, 'api.github.com', `Unexpected request to ${url}`);
    const asked = /^\/repos\/([^/]+\/[^/]+)\/issues$/.exec(url.pathname)[1];
    const repo = Object.keys(hub.repos).find((name) => name.toLowerCase() === asked.toLowerCase());
    assert.ok(repo, `Unexpected repository ${asked}`);
    const method = init.method ?? 'GET';
    const call = { repo, method, auth: init.headers.Authorization ?? '', page: Number(url.searchParams.get('page')), signal: init.signal, raw: init.body ?? '', body: init.body ? JSON.parse(init.body) : null };
    assert.ok(init.headers['User-Agent'], 'GitHub refuses requests without a User-Agent');
    hub.calls.push(call);
    const special = await hub.answer(call);
    if (special) return special;
    if (method === 'GET') {
      assert.equal(url.searchParams.get('state'), 'all');
      const size = Number(url.searchParams.get('per_page'));
      const newest = [...hub.repos[repo]].sort((a, b) => b.number - a.number);
      return Response.json(newest.slice((call.page - 1) * size, call.page * size));
    }
    const number = 1 + Math.max(0, ...hub.repos[repo].map((i) => i.number));
    const at = new Date().toISOString();
    const issue = { ...call.body, number, state: 'open', html_url: `https://github.com/${repo}/issues/${number}`, created_at: at, updated_at: at, labels: call.body.labels.map((name) => ({ name })) };
    hub.repos[repo].push(issue);
    return Response.json(issue, { status: 201 });
  };
  return hub;
}

/** The GitHub of the site that a test uses now. It is set for the whole run, so that no request can reach the real network. */
let hubInUse = null;
let logInUse = [];
const noNetwork = async (...request) => {
  assert.ok(hubInUse, 'A request before any test');
  return hubInUse.fetch(...request);
};

let address = 0;
const nextIp = () => `198.51.${100 + (address >> 8)}.${address++ & 255}`;

function makeSite(DB, more = {}) {
  const github = fakeGitHub();
  const emails = [];
  const env = {
    ASSETS: { fetch: async () => new Response('ok') }, DB, SESSION_SECRET: '0123456789abcdef'.repeat(3),
    GITHUB_TOKEN: 'public-token', GITHUB_REPO: PUBLIC, EMAIL: { send: async (message) => { emails.push(message); return { messageId: 'm' }; } }, EMAIL_FROM: 'noreply@mikdash.app', ...more,
  };
  const errors = [];
  const send = (route, { method = 'GET', body, cookie = '', host = SITE, origin = host, ctx } = {}) => {
    hubInUse = github;
    logInUse = errors;
    return worker.fetch(new Request(host + route, {
      method,
      headers: { ...(origin ? { Origin: origin } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), 'CF-Connecting-IP': nextIp(), Cookie: cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env, ctx);
  };
  const rows = () => DB.db.prepare('SELECT * FROM feedback_contacts ORDER BY id').all().map((row) => ({ ...row }));
  return { env, github, emails, errors, send, rows, feedback: (body, more) => send('/api/feedback', { method: 'POST', body, ...more }) };
}

const REPORT = {
  category: 'torah', title: 'Menorah lamp direction', details: 'Which way do the lamps face?', torahSource: 'Menachos 98b',
  name: 'Invented Sender', email: 'sender@example.org', consoleLogs: 'browser-log-line',
  screenshot: { mime: 'image/jpeg', data: '/9j/' },
  context: { era: 'Bayis Shlishi', eraId: 'bayis_shlishi', sourceId: 'menorah', sourceTitle: 'Menorah', shareUrl: `${SITE}/?era=bayis_shlishi`, pageUrl: `${SITE}/` },
};
const PERSONAL = /Invented Sender|sender@example\.org|browser-log-line|\/9j\/|consoleLogs|screenshot/;

/** A session of an administrator and one of an ordinary user. */
async function sessions(site) {
  const { DB } = site.env;
  const cookies = {};
  for (const [who, email] of [['admin', 'owner@example.com'], ['user', 'visitor@example.com']]) {
    const body = { email, password: PASSWORD, name: who, emailConsent: true };
    delete site.env.REVIEW_ADMIN_EMAILS;
    assert.equal((await site.send('/auth/register', { method: 'POST', body })).status, 201);
    site.env.REVIEW_ADMIN_EMAILS = 'owner@example.com';
    if (who === 'admin') DB.db.prepare("UPDATE users SET email_verified = 1, role = 'admin' WHERE email = ?").run(email);
    const login = await site.send('/auth/login', { method: 'POST', body });
    assert.equal(login.status, 200);
    cookies[who] = login.headers.getSetCookie().find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
  }
  site.emails.length = 0;
  return cookies;
}

/** Saves reports whose link to their issue gets lost, as when D1 fails just then. */
async function loseLinks(site, send) {
  site.env.DB.fail = (sql) => /SET public_issue_number = \?,/.test(sql);
  await send();
  site.env.DB.fail = () => false;
}

// ---- 1. GitHub has trouble ----

async function checkGitHubDown() {
  for (const [what, answer] of [
    ['403', () => new Response('Resource not accessible by personal access token', { status: 403 })],
    ['502', () => new Response('x'.repeat(5000), { status: 502 })],
    ['network error', () => { throw new TypeError('fetch failed'); }],
  ]) {
    const site = makeSite(memoryD1());
    let atGitHub = null;
    site.github.answer = () => { atGitHub = site.rows(); return answer(); };
    const res = await site.feedback(REPORT);
    assert.equal(res.status, 200, what);
    assert.deepEqual(await res.json(), { ok: true, contactDelivered: true, attachmentsDelivered: true }, what);
    assert.equal(atGitHub?.length, 1, `${what}: the report must be in D1 before GitHub is asked`);
    const [row] = site.rows();
    assert.deepEqual([row.title, row.category, row.name, row.email, row.source_id, row.era, row.page_url, row.status, row.console_logs, row.screenshot_size],
      ['Menorah lamp direction', 'torah', 'Invented Sender', 'sender@example.org', 'menorah', 'Bayis Shlishi', `${SITE}/`, 'open', 'browser-log-line', 3]);
    assert.equal(row.excerpt, 'Which way do the lamps face?\n\nTorah source: Menachos 98b', 'The source must not depend on the GitHub issue');
    assert.deepEqual([row.public_issue_number, row.public_issue_url], [null, '']);
    assert.equal(site.emails.length, 1, `${what}: the notification must still go out`);
    assert.equal(site.emails[0].to, 'info@mikdash.app');
    assert.doesNotMatch(site.emails[0].subject, /#/);
    for (const part of [site.emails[0].text, site.emails[0].html]) {
      assert.match(part, /Note: GitHub did not take the public issue[^\n]*GITHUB_TOKEN/, `${what}: the reader must know that the issue is missing`);
      assert.ok(part.includes(`${SITE}/admin?tab=feedback`), 'The button must open the Feedback tab');
    }
    assert.match(site.emails[0].html, /<a href="https:\/\/mikdash\.app\/admin\?tab=feedback" style="display:inline-block[^>]*>Open Admin Console<\/a>/);
    const logged = site.errors.find((line) => line.startsWith('feedback: upstream'));
    assert.ok(logged && logged.length < 700, `${what}: the log needs the reason, cut short`);
    if (what !== 'network error') assert.ok(logged.includes(what));
    assert.doesNotMatch(site.github.calls.map((c) => c.raw).join(), PERSONAL);
  }

  // The private note is separate from the public issue, and one can work without the other.
  const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
  site.github.answer = ({ repo }) => (repo === PUBLIC ? new Response('', { status: 403 }) : null);
  assert.equal((await site.feedback(REPORT)).status, 200);
  assert.equal(site.github.repos[PRIVATE].length, 1);
  assert.equal(site.github.repos[PRIVATE][0].title, '[Contact] Menorah lamp direction');

  // No token at all: D1 alone is enough.
  const noToken = makeSite(memoryD1(), { GITHUB_TOKEN: undefined });
  assert.equal((await noToken.feedback(REPORT)).status, 200);
  assert.deepEqual([noToken.rows().length, noToken.github.calls.length, noToken.emails.length], [1, 0, 1]);
  assert.doesNotMatch(noToken.emails[0].text, /Note:/, 'Nothing failed: this site does not use GitHub');
  console.log('  PASS  GitHub answers 403 or 502, or not at all: the report is in D1 first, the email goes out, the visitor sees success');
}

/** GitHub that never answers, a mail service that takes 5.5 seconds, and D1 that hangs on the link. Real clock, all at once. */
async function checkSlow() {
  const form = Number(/const SEND_TIMEOUT_MS = ([\d_]+)/.exec(fs.readFileSync(path.join(ROOT, 'src/ui/feedbackModal.ts'), 'utf8'))[1].replaceAll('_', '')) / 1000;
  const github = fakeGitHub();
  github.answer = ({ signal, raw }) => (raw.includes('GitHub works') ? null
    : new Promise((_, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); }));
  const slow = (DB, more) => {
    const site = makeSite(DB, { PRIVATE_GITHUB_REPO: PRIVATE, REVIEW_ADMIN_EMAILS: 'owner@example.com', ...more });
    site.github.fetch = github.fetch;
    site.env.EMAIL.send = async (message) => { await new Promise((done) => setTimeout(done, 5500)); site.emails.push(message); };
    return site;
  };
  const background = () => { const tasks = []; return { tasks, waitUntil: (task) => { tasks.push(task); } }; };
  const timed = async (site, title, ctx) => {
    const start = performance.now();
    const res = await site.feedback({ ...REPORT, title }, { ctx });
    return { site, ctx, title, status: res.status, body: await res.json(), seconds: (performance.now() - start) / 1000, sent: site.emails.length };
  };
  const broken = () => { const DB = memoryD1(); DB.fail = (sql) => /INTO feedback_contacts/.test(sql); return DB; };
  const noLink = memoryD1();
  const { prepare } = noLink;
  noLink.prepare = (sql) => (/SET public_issue_number = \?,/.test(sql) ? { bind: () => ({ run: () => new Promise(() => {}) }) } : prepare(sql));

  const awake = setInterval(() => {}, 1000); // `AbortSignal.timeout` does not keep Node running.
  const [plain, worker, link, lost, onlyGitHub] = await Promise.all([
    timed(slow(memoryD1()), 'Nothing answers'),
    timed(slow(memoryD1()), 'Nothing answers', background()),
    timed(slow(noLink), 'GitHub works'),
    timed(slow(broken()), 'Nothing answers', background()),
    timed(slow(broken()), 'GitHub works', background()),
  ]);
  const saved = { ok: true, contactDelivered: true, attachmentsDelivered: true };
  for (const { site, status, body, seconds } of [plain, worker, link]) {
    assert.deepEqual([status, body, site.rows().length], [200, saved, 1]);
    assert.ok(seconds < 8.5 && seconds < form - 6, `${seconds} s, and the form gives up after ${form} s`);
  }
  assert.ok(worker.seconds < 1 && worker.sent === 0, `A saved report must not wait for GitHub or the emails (${worker.seconds} s)`);
  // Without a record in D1, GitHub decides what the visitor sees, so that answer is awaited.
  assert.deepEqual([lost.status, lost.body], [502, { ok: false, error: 'upstream_failed' }]);
  assert.deepEqual([onlyGitHub.status, onlyGitHub.body], [200, { ok: true, contactDelivered: true, attachmentsDelivered: false }]);
  assert.ok(lost.seconds < 5 && onlyGitHub.seconds < 5);

  // What was late goes on in the background, and every email still arrives.
  for (const { site, ctx, title } of [worker, onlyGitHub]) {
    for (let done = 0; done < ctx.tasks.length; done++) await ctx.tasks[done];
    assert.deepEqual(site.emails.map((m) => m.to).sort(), ['info@mikdash.app', 'owner@example.com'], title);
  }
  clearInterval(awake);
  console.log(`  PASS  GitHub never answers and emails take 5.5 s: the visitor sees success after ${worker.seconds.toFixed(1)} s in a Worker, and ${plain.seconds.toFixed(1)} s without a background`);
}

// ---- 2. GitHub works ----

async function checkLinked() {
  // Also on a database without the table, and with the screenshot path, which writes in a batch.
  for (const [what, keep] of [['all migrations', () => true], ['no feedback table yet', (file) => !/feedback/.test(file)], ['no attachment columns', (file) => !/0010/.test(file)]]) {
    for (const { screenshot, ...rest } of [REPORT, { ...REPORT, screenshot: undefined }]) {
      const site = makeSite(memoryD1(keep), { PRIVATE_GITHUB_REPO: PRIVATE });
      site.github.repos[PUBLIC].push({ number: 40, title: 'Older', body: '', labels: [], state: 'open' });
      const during = [];
      site.github.answer = ({ repo }) => { during.push([repo, site.rows()[0]?.public_issue_number]); return null; };
      const res = await site.feedback({ ...rest, ...(screenshot ? { screenshot } : {}) });
      assert.equal(res.status, 200, what);
      assert.equal((await res.json()).contactDelivered, true);
      assert.deepEqual(during, [[PUBLIC, null], [PRIVATE, 41]], `${what}: saved, then filed, then linked, then noted privately`);
      const [row, ...others] = site.rows();
      assert.equal(others.length, 0);
      assert.deepEqual([row.public_issue_number, row.public_issue_url], [41, `https://github.com/${PUBLIC}/issues/41`], what);
      const [publicCall] = site.github.calls;
      assert.equal(publicCall.repo, PUBLIC);
      assert.doesNotMatch(publicCall.raw, PERSONAL, 'A public issue must not contain personal details');
      assert.match(publicCall.raw, /Which way do the lamps face\?/);
      assert.match(site.emails[0].subject, /#41/);
      assert.doesNotMatch(site.emails[0].text + site.emails[0].html, /Note:/);
    }
  }

  // The account of a signed-in sender stays private too.
  const site = makeSite(memoryD1());
  const { user } = await sessions(site);
  assert.equal((await site.send('/api/feedback', { method: 'POST', cookie: user, body: { ...REPORT, name: '', email: '' } })).status, 200);
  assert.doesNotMatch(site.github.calls[0].raw, /visitor@example\.com/);
  const row = site.rows()[0];
  assert.equal(row.account_email, 'visitor@example.com');
  assert.ok(row.user_id > 0);

  // Bots get "ok", and nothing is stored or sent.
  const bot = await site.feedback({ ...REPORT, website: 'https://spam.example' });
  assert.deepEqual([(await bot.json()).ok, site.rows().length, site.github.calls.length, site.emails.length], [true, 1, 1, 2]);
  console.log('  PASS  GitHub answers 201: saved, filed, then linked by number and address, with no personal details in the public issue');
}

// ---- 3. D1 has trouble ----

async function checkD1Down() {
  const outage = (sql) => /INTO feedback_contacts/.test(sql);
  for (const [what, more, answer] of [
    ['D1 and GitHub fail', {}, () => new Response('', { status: 403 })],
    ['D1 fails, GitHub cannot be reached', {}, () => { throw new TypeError('fetch failed'); }],
    ['D1 fails, no token', { GITHUB_TOKEN: undefined }, () => null],
    ['no D1, GitHub fails', { DB: undefined }, () => new Response('', { status: 500 })],
  ]) {
    const DB = memoryD1();
    DB.fail = outage;
    const site = makeSite(DB, more);
    site.github.answer = answer;
    const res = await site.feedback(REPORT);
    assert.equal(res.status, 502, what);
    assert.deepEqual(await res.json(), { ok: false, error: 'upstream_failed' }, what);
    assert.equal(site.emails.length, 0, `${what}: the sender will try again`);
  }
  const nothing = makeSite(memoryD1(), { DB: undefined, GITHUB_TOKEN: undefined });
  assert.equal((await nothing.feedback(REPORT)).status, 503);

  // GitHub alone also keeps the report, but not the attachments.
  const DB = memoryD1();
  DB.fail = outage;
  const site = makeSite(DB, { FEEDBACK_NOTIFY_EMAIL: 'off' });
  assert.deepEqual(await (await site.feedback(REPORT)).json(), { ok: true, contactDelivered: false, attachmentsDelivered: false }, 'Nobody got the contact details');
  site.env.FEEDBACK_NOTIFY_EMAIL = 'info@mikdash.app';
  assert.deepEqual(await (await site.feedback(REPORT)).json(), { ok: true, contactDelivered: true, attachmentsDelivered: false }, 'The email has them');
  assert.match(site.emails[0].text, /Note: This report could not be saved in the database/);
  console.log('  PASS  the visitor sees an error exactly when neither D1 nor GitHub has the report, and the delivery flags are true');
}

// ---- 4. Who gets an email ----

async function checkRecipients() {
  const accounts = (DB, ...list) => list.forEach(([email, role, provider = 'password'], i) => DB.db
    .prepare('INSERT INTO users (provider, provider_sub, email, display_name, role) VALUES (?, ?, ?, ?, ?)').run(provider, `s${i}`, email, 'Account', role));
  const to = (site) => site.emails.map((m) => m.to).sort();

  // From both settings, each address once whatever its letters. `former@` was an administrator: D1 still has the role, but the
  // setting that opens `/admin` does not name that address, so the sender's details must not go there.
  const DB = memoryD1();
  accounts(DB, ['Second@Example.com', 'admin'], ['former@example.com', 'admin', 'google'], ['reader@example.com', 'user']);
  const site = makeSite(DB, {
    FEEDBACK_NOTIFY_EMAIL: ' info@mikdash.app, Team@example.org ;info@MIKDASH.app; not-an-address,,', REVIEW_ADMIN_EMAILS: 'owner@example.com, second@example.com,TEAM@example.org',
  });
  assert.equal((await site.feedback(REPORT)).status, 200);
  assert.deepEqual(to(site), ['info@mikdash.app', 'owner@example.com', 'second@example.com', 'team@example.org']);
  for (const message of site.emails) {
    assert.equal(typeof message.to, 'string', 'One address per email');
    assert.equal(message.replyTo.email, 'sender@example.org', 'A reply must reach the sender');
    assert.ok(!('cc' in message) && !('bcc' in message));
    const others = to(site).filter((address) => address !== message.to);
    assert.ok(others.every((address) => !JSON.stringify({ ...message, to: '' }).includes(address)), 'Nobody may see the other addresses');
  }
  site.emails.length = 0;
  await site.feedback({ ...REPORT, name: '', email: '' });
  assert.equal(site.emails.length, 4);
  assert.ok(site.emails.every((m) => m.replyTo === undefined), 'An anonymous sender has no address to reply to');

  // One address that fails, for any reason, does not stop the others.
  for (const broken of ['info@mikdash.app', 'owner@example.com']) {
    site.emails.length = 0;
    const send = site.env.EMAIL.send;
    site.env.EMAIL.send = async (message) => { if (message.to === broken) throw new Error('destination address is not verified'); return send(message); };
    const res = await site.feedback(REPORT);
    assert.deepEqual(await res.json(), { ok: true, contactDelivered: true, attachmentsDelivered: true });
    assert.deepEqual([site.emails.length, site.emails.some((m) => m.to === broken)], [3, false], broken);
    site.env.EMAIL.send = send;
  }

  // The flag follows the emails when nothing else has the contact details: one that arrives is enough.
  const noD1 = makeSite(memoryD1(), { DB: undefined, REVIEW_ADMIN_EMAILS: 'owner@example.com' });
  const arrives = (address) => { noD1.env.EMAIL.send = async ({ to: at }) => { if (at !== address) throw new Error('refused'); }; };
  arrives('owner@example.com');
  assert.equal((await (await noD1.feedback(REPORT)).json()).contactDelivered, true);
  arrives('nobody');
  assert.equal((await (await noD1.feedback(REPORT)).json()).contactDelivered, false);

  // The default address when FEEDBACK_NOTIFY_EMAIL is not set, and without administrators nobody else.
  for (const [admins, expected] of [['owner@example.com', ['info@mikdash.app', 'owner@example.com']], [undefined, ['info@mikdash.app']]]) {
    const plain = makeSite(memoryD1(), { REVIEW_ADMIN_EMAILS: admins });
    accounts(plain.env.DB, ['former@example.com', 'admin']);
    assert.equal((await plain.feedback(REPORT)).status, 200);
    assert.deepEqual(to(plain), expected);
  }

  // "off" is for everybody, and the report still arrives.
  for (const off of ['off', 'None', ' FALSE ', 'disabled']) {
    site.emails.length = 0;
    const before = site.rows().length;
    site.env.FEEDBACK_NOTIFY_EMAIL = off;
    assert.equal((await site.feedback(REPORT)).status, 200);
    assert.deepEqual([site.emails.length, site.rows().length], [0, before + 1], off);
  }

  // GitHub refuses, and every address is told so.
  site.env.FEEDBACK_NOTIFY_EMAIL = 'info@mikdash.app';
  for (const status of [403, 502]) {
    site.emails.length = 0;
    site.github.answer = () => new Response('', { status });
    assert.equal((await site.feedback(REPORT)).status, 200);
    assert.deepEqual(to(site), ['info@mikdash.app', 'owner@example.com', 'second@example.com', 'team@example.org']);
    assert.ok(site.emails.every((m) => /Note: GitHub did not take/.test(m.text) && m.text.includes(`${SITE}/admin?tab=feedback`)));
  }

  // This repository is public. Settings and code may only name addresses of the site itself and invented ones.
  const files = ['wrangler.jsonc', 'README.md', 'package.json', 'index.html', 'admin.html', 'translate.html',
    ...['worker', 'src', 'scripts', 'docs', 'migrations'].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((file) => path.join(dir, file))),
    ...fs.readdirSync(path.join(ROOT, 'public')).map((file) => path.join('public', file))]
    .filter((file) => /\.(?:[cm]?[jt]s|jsonc?|html|md|sql|css|txt|py)$/.test(file));
  assert.ok(files.length > 200 && files.includes('worker/index.ts'));
  const allowed = /@(?:mikdash\.app|(?:[\w-]+\.)*example\.(?:com|org|net)|[\w-]+\.(?:test|invalid|example))$/i;
  for (const file of files) {
    const found = fs.readFileSync(path.join(ROOT, file), 'utf8').match(/[\w.%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi) ?? [];
    assert.deepEqual(found.filter((address) => !allowed.test(address)).length, 0, `${file} contains an email address of a person`);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8'), /REVIEW_ADMIN_EMAILS/, 'The addresses of administrators are a secret');
  console.log('  PASS  every address in the two settings gets one email, alone; a former administrator gets none; one failure stops nobody; "off" stops all; no personal address in the code');
}

// ---- 5. Sync ----

const FOOTER = '\n\n---\n_Sent from the in-app feedback form._';
const issue = (number, title, body, more = {}) => ({
  number, title, body, state: 'closed', labels: [], created_at: `2026-12-16T12:41:${String(number).padStart(2, '0')}Z`,
  html_url: `https://github.com/${PUBLIC}/issues/${number}`, ...more,
});
/** The layouts of December 2026, and issues that are not feedback. */
const HISTORY = [
  issue(1, '[Torah accuracy] Test', `**📜 Torah / Halachic Accuracy**\n\n### Description\nTesting feedback${FOOTER}`),
  issue(2, '[Torah accuracy] ממבט מלמטה', `**📜 Torah / Halachic Accuracy**\n\n### Description\n_No description was written._\n\n### 3D Context\n[Open this exact 3D view](https://mikdash.farbreng.org/?lang=he&seq=tamid)\n- **Era:** בית שלישי\n- **Language:** Hebrew${FOOTER}`),
  issue(3, 'Engine pack', 'A pull request', { pull_request: { url: 'https://api.github.com/x' } }),
  issue(4, '[Bug] Looks like feedback', `A pull request${FOOTER}`, { pull_request: {} }),
  issue(5, 'Upgrade the build', 'A developer wrote this on GitHub.', { labels: [{ name: 'bug' }] }),
  issue(6, '[Bug] Crash when the era changes', '### Description\nA developer wrote this with a title like the form.\n\n### Steps\n1. Open', { labels: [{ name: 'bug' }] }),
  issue(7, '[Torah accuracy] The altar', '## Detail or structure\nThe altar\n\n## 3D deep link\nhttps://mikdash.app/', { labels: [{ name: 'torah-accuracy' }] }),
  issue(8, '[Suggestion] Chidon', `### Description\nA mode for children${FOOTER}`, { state: 'open' }),
  issue(9, 'Renamed on GitHub', `**📜**\n\n### Description\nLine one\n\nLine two\n\n### 3D Context\n[Open this exact 3D view](https://mikdash.app/?lang=en&at=-3.03,3.57)\n- **Era:** Bayis Shlishi\n- **Selected detail:** Azarah · inner court (\`azarah\`)\n- **Viewport:** \`1536×791\`${FOOTER}`, { labels: [{ name: 'torah-accuracy' }] }),
  issue(10, '[Visual] Hostile link', `### Description\n### 3D Context\n- **Era:** typed by the sender\n\n### 3D Context & Reproducibility\n[Open this exact 3D view](https://evil.example/?x)\n- **Era:** Mishkan (\`mishkan\`)${FOOTER}`),
  issue(11, '[Torah accuracy] The entrance', `### Description\nThe screen${FOOTER}`),
];
/** Reports in HISTORY, and how many of them have a private note. */
const REPORTS = 6;
const NOTED = 4;
const note = (number, title, contact, linked, excerpt = 'Words') => ({
  number, title, state: 'open', labels: [{ name: 'private-contact' }], created_at: '2026-12-20T22:04:31Z',
  body: `**📜**\n\n### Private Submitter Details\n${contact}\n\n### Linked Public Report\n${linked}\n\n### Excerpt\n${excerpt}\n\n---\n_Private contact record — never posted to the public repository._`,
});
const linkTo = (n, repo = FORMER, label = `#${n} — Title`) => `- **Public issue:** [${label}](https://github.com/${repo}/issues/${n})`;
const NOTES = [
  note(1, '[Contact] #9: Renamed', '- **Name:** Invented \\[Nine\\]\n- **Email:** nine@example.org', linkTo(9), linkTo(1)),
  note(2, '[Contact] #8: Chidon', '- **Email:** `eight@example.org`', linkTo(8)),
  note(4, '[Contact] #10: Hostile link', '- **Name:** Invented Ten\n- **Email:** `ten@example.org`', linkTo(10, PUBLIC.toUpperCase())),
  note(5, '[Contact] #11: The entrance', '- **Email:** `eleven@example.org`', linkTo(11)),
  // The form could not file this one, so "#2:" in the title is what the sender typed.
  note(3, '[Contact] #2: not mine', '- **Name:** Impostor\n- **Email:** `impostor@example.org`', '- **Title:** #2: not mine'),
  note(6, '[Contact] #2: no link', '- **Email:** `impostor@example.org`', ''),
  // Another repository, also one with the same name, and one where only the text of the link names a report of this site.
  note(7, '[Contact] #1: Test', '- **Email:** `impostor@example.org`', linkTo(1, 'someone-else/third-beis-hamikdash-3d')),
  note(8, '[Contact] #1: Test', '- **Email:** `impostor@example.org`', linkTo(1, `${FORMER}-old`)),
  note(9, '[Contact] #2: Title', '- **Email:** `impostor@example.org`', linkTo(3, PUBLIC, '#2 — Title')),
];

async function checkSync() {
  const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE, PRIVATE_GITHUB_TOKEN: 'private-token' });
  const { admin, user } = await sessions(site);
  site.github.repos[PUBLIC] = HISTORY;
  site.github.repos[PRIVATE] = NOTES;
  const sync = (options) => site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin, ...options });

  // Who may do this.
  for (const [status, error, options] of [
    [401, 'unauthenticated', { cookie: '' }], [403, 'admin_required', { cookie: user }],
    [403, 'origin_not_allowed', { origin: 'https://evil.example' }], [403, 'origin_not_allowed', { origin: '' }],
  ]) {
    const res = await sync(options);
    assert.deepEqual([res.status, (await res.json()).error], [status, error]);
    assert.match(res.headers.get('Cache-Control'), /no-store/);
  }
  assert.deepEqual([site.github.calls.length, site.rows().length], [0, 0], 'A refused request reaches neither GitHub nor D1');

  const first = await sync();
  assert.equal(first.status, 200);
  assert.match(first.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual(await first.json(), { ok: true, imported: REPORTS, updated: 0, skipped: 0, total: REPORTS, privateMatched: NOTED, warnings: [] });
  const seen = site.rows().map((r) => [r.public_issue_number, r.category, r.title, r.excerpt, r.era, r.source_id, r.page_url, r.status, r.created_at, r.name, r.email]);
  assert.deepEqual(seen, [
    [1, 'torah', 'Test', 'Testing feedback', '', '', '', 'archived', '2026-12-16 12:41:01', '', ''],
    [2, 'torah', 'ממבט מלמטה', '', 'בית שלישי', '', 'https://mikdash.farbreng.org/?lang=he&seq=tamid', 'archived', '2026-12-16 12:41:02', '', ''],
    [8, 'suggestion', 'Chidon', 'A mode for children', '', '', '', 'open', '2026-12-16 12:41:08', '', 'eight@example.org'],
    [9, 'torah', 'Renamed on GitHub', 'Line one\n\nLine two', 'Bayis Shlishi', 'azarah', 'https://mikdash.app/?lang=en&at=-3.03,3.57', 'archived', '2026-12-16 12:41:09', 'Invented [Nine]', 'nine@example.org'],
    [10, 'visual', 'Hostile link', '### 3D Context\n- **Era:** typed by the sender', 'Mishkan', '', '', 'archived', '2026-12-16 12:41:10', 'Invented Ten', 'ten@example.org'],
    [11, 'torah', 'The entrance', 'The screen', '', '', '', 'archived', '2026-12-16 12:41:11', '', 'eleven@example.org'],
  ]);
  assert.ok(site.rows().every((r) => r.public_issue_url === `https://github.com/${PUBLIC}/issues/${r.public_issue_number}`), 'The address of the current repository, not of the former one');
  assert.equal(site.github.calls.find((c) => c.repo === PUBLIC).auth, 'Bearer public-token');
  assert.equal(site.github.calls.find((c) => c.repo === PRIVATE).auth, 'Bearer private-token');

  // A second run, after an administrator has worked on the records and an issue was closed and edited.
  const { DB } = site.env;
  DB.db.exec(`UPDATE feedback_contacts SET status = 'replied', excerpt = 'Edited', last_reply_body = 'Shalom', last_replied_at = '2026-12-30', replied_by = 'owner@example.com' WHERE public_issue_number = 8;
    UPDATE feedback_contacts SET status = 'open', name = 'Corrected' WHERE public_issue_number = 9;`);
  site.github.repos[PUBLIC] = HISTORY.map((i) => (i.number === 8 ? { ...i, state: 'closed', body: 'changed' + FOOTER } : i));
  const worked = site.rows();
  assert.deepEqual(await (await sync()).json(), { ok: true, imported: 0, updated: 0, skipped: REPORTS, total: REPORTS, privateMatched: NOTED, warnings: [] });
  assert.deepEqual(site.rows(), worked, 'A second run changes nothing');

  // A record that exists gets the address of its issue if it has none, and never a name or an email address.
  DB.db.exec(`UPDATE feedback_contacts SET name = '', email = '', public_issue_url = '' WHERE public_issue_number = 9;
    UPDATE feedback_contacts SET name = '', email = '' WHERE public_issue_number = 10;
    UPDATE feedback_contacts SET email = '' WHERE public_issue_number = 11;`);
  const blank = site.rows();
  assert.deepEqual(await (await sync()).json(), { ok: true, imported: 0, updated: 1, skipped: REPORTS - 1, total: REPORTS, privateMatched: NOTED, warnings: [] });
  assert.deepEqual(site.rows(), blank.map((r) => (r.public_issue_number === 9 ? { ...r, public_issue_url: `https://github.com/${PUBLIC}/issues/9` } : r)));

  // Two administrators at once.
  DB.db.exec('DELETE FROM feedback_contacts');
  const both = await Promise.all([sync(), sync()].map(async (r) => (await r).json()));
  assert.equal(both[0].imported + both[1].imported, REPORTS);
  assert.equal(site.rows().length, REPORTS);
  console.log('  PASS  sync: 401 and 403, pull requests and developer issues left out, private contacts merged, a second run changes nothing');
  return { site, sync };
}

async function checkSyncTrouble({ site, sync }) {
  const { github, env: { DB } } = site;
  const empty = () => { DB.db.exec('DELETE FROM feedback_contacts'); github.calls.length = 0; };
  github.repos[PUBLIC] = HISTORY;

  // The token is refused, which is what happened when the repository moved. The public issues need none.
  for (const status of [401, 403, 404]) {
    empty();
    github.answer = ({ auth }) => (auth === 'Bearer public-token' ? new Response('', { status }) : null);
    const body = await (await sync()).json();
    assert.deepEqual([body.ok, body.imported, body.privateMatched, body.warnings.length], [true, REPORTS, NOTED, 1]);
    assert.match(body.warnings[0], new RegExp(`GITHUB_TOKEN \\(HTTP ${status}\\)`));
  }
  empty();
  delete site.env.GITHUB_TOKEN;
  github.answer = () => null;
  assert.deepEqual((await (await sync()).json()).warnings, []);
  assert.deepEqual(github.calls.map((c) => c.auth), ['', 'Bearer private-token']);

  // Private notes that cannot be read do not stop the rest, and are never asked for without a token.
  empty();
  github.answer = ({ repo }) => (repo === PRIVATE ? new Response('', { status: 404 }) : null);
  const partial = await (await sync()).json();
  assert.deepEqual([partial.imported, partial.privateMatched, partial.warnings.length], [REPORTS, 0, 1]);
  assert.match(partial.warnings[0], /Private contact details could not be read \(HTTP 404\).*delete its record and sync again/);
  assert.ok(github.calls.filter((c) => c.repo === PRIVATE).every((c) => c.auth));
  assert.ok(site.rows().every((r) => !r.email));
  // Later they stay as they are, until an administrator does what the warning says.
  github.answer = () => null;
  assert.deepEqual(await (await sync()).json(), { ok: true, imported: 0, updated: 0, skipped: REPORTS, total: REPORTS, privateMatched: NOTED, warnings: [] });
  assert.ok(site.rows().every((r) => !r.name && !r.email));
  DB.db.exec('DELETE FROM feedback_contacts WHERE public_issue_number = 11');
  assert.equal((await (await sync()).json()).imported, 1);
  assert.deepEqual(site.rows().filter((r) => r.email).map((r) => [r.public_issue_number, r.email]), [[11, 'eleven@example.org']]);
  site.env.GITHUB_TOKEN = 'public-token';

  // GitHub is away: an error, and nothing changes. A broken D1 is an error as well.
  const before = site.rows();
  for (const [answer, githubStatus] of [[() => new Response('', { status: 503 }), 503], [() => { throw new TypeError('fetch failed'); }, 0]]) {
    github.answer = answer;
    const res = await sync();
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { ok: false, error: 'github_unavailable', githubStatus });
  }
  assert.deepEqual(site.rows(), before);
  github.answer = () => null;
  empty();
  DB.fail = (sql) => /INTO feedback_contacts/.test(sql);
  assert.deepEqual([(await sync()).status, site.rows().length], [500, 0]);
  DB.fail = () => false;

  // More than one page, mostly pull requests, up to the limit of five.
  const many = (count) => [...HISTORY, ...Array.from({ length: count - HISTORY.length }, (_, i) => issue(100 + i, 'Work', '', { pull_request: {} }))];
  empty();
  github.repos[PUBLIC] = many(250);
  assert.equal((await (await sync()).json()).imported, REPORTS, 'The oldest issues are on the last page');
  assert.deepEqual(github.calls.filter((c) => c.repo === PUBLIC).map((c) => c.page), [1, 2, 3]);
  empty();
  github.repos[PUBLIC] = many(600);
  const capped = await (await sync()).json();
  assert.equal(github.calls.filter((c) => c.repo === PUBLIC).length, 5);
  assert.match(capped.warnings[0], /newest 500/, 'The reader must know that the list was cut');
  github.repos[PUBLIC] = HISTORY;

  // A database that has no feedback table yet.
  DB.db.exec('DROP TABLE feedback_contacts');
  assert.equal((await (await sync()).json()).imported, REPORTS);
  console.log('  PASS  sync: a refused token, private notes out of reach, GitHub or D1 away, several pages and a missing table');
}

/** The privacy page promises that deleting an account erases the sender from the feedback. No later sync may undo that. */
async function checkErasure() {
  const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE, PRIVATE_GITHUB_TOKEN: 'private-token' });
  const { DB } = site.env;
  const { admin } = await sessions(site);
  site.github.repos[PUBLIC] = [...HISTORY];
  site.github.repos[PRIVATE] = [...NOTES];
  const sync = async () => (await site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin })).json();
  assert.equal((await sync()).imported, REPORTS);

  // The sender of #9 has an account, and sends two more reports: one that is linked, and one whose link was lost.
  const account = { email: 'nine@example.org', password: PASSWORD, name: 'Invented Nine', emailConsent: true };
  const joined = await site.send('/auth/register', { method: 'POST', body: account });
  assert.equal(joined.status, 201);
  DB.db.exec("UPDATE users SET email_verified = 1 WHERE email = 'nine@example.org'");
  const cookie = joined.headers.getSetCookie().find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
  const report = (title) => site.send('/api/feedback', { method: 'POST', cookie, body: { ...REPORT, title, name: 'Invented Nine', email: 'nine@example.org' } });
  assert.equal((await report('Linked')).status, 200);
  DB.fail = (sql) => /SET public_issue_number = \?,/.test(sql);
  assert.equal((await report('Link lost')).status, 200);
  DB.fail = () => false;
  const mine = () => site.rows().filter((r) => r.public_issue_number === 9 || ['Linked', 'Link lost'].includes(r.title));
  assert.deepEqual(mine().map((r) => [r.email, r.public_issue_number]), [['nine@example.org', 9], ['nine@example.org', 12], ['nine@example.org', null]]);
  assert.equal(site.github.repos[PRIVATE].filter((n) => n.body.includes('nine@example.org')).length, 3, 'The private repository still knows the sender');

  assert.equal((await site.send('/api/account', { method: 'DELETE', cookie, body: { password: PASSWORD } })).status, 200);
  assert.deepEqual([mine().length, personal(mine())], [3, []]);
  for (const updated of [1, 0]) {
    const result = await sync();
    assert.deepEqual([result.imported, result.updated], [0, updated], 'The lost link is repaired once');
    assert.deepEqual(mine().map((r) => r.public_issue_number), [9, 12, 13]);
    assert.deepEqual(personal(mine()), [], 'A sync must not bring back an erased sender');
  }
  hubInUse = site.github;
  DB.db.exec(feedbackSql(await readGitHubFeedback({ repo: PUBLIC, privateRepo: PRIVATE, privateToken: 'private-token', siteOrigins: new Set([SITE]) })));
  assert.deepEqual([mine().length, personal(mine())], [3, []], 'Nor may the script');
  assert.equal(site.rows().find((r) => r.public_issue_number === 10).email, 'ten@example.org', 'Other senders keep their details');
  console.log('  PASS  after an account is deleted, neither the sync nor the script brings back the sender of its reports');
}

/** Changes an issue on GitHub, which also moves its `updated_at`. */
const editIssue = (issue, change) => Object.assign(issue, change, { updated_at: new Date(Date.parse(issue.created_at) + 60_000).toISOString() });
const sha = (value) => createHash('sha256').update(value).digest('hex');
const erased = (DB) => DB.db.prepare('SELECT email_hash FROM erased_contact_hashes').all().map((r) => r.email_hash).sort();
/** What a deleted account leaves in that list: its id, and the hash of its address only when that was verified. */
const traceOf = (account, verifiedEmail) => [...(verifiedEmail ? [sha(verifiedEmail)] : []), `uid:${account.id}`].sort();
const claimsIn = (cookie) => JSON.parse(Buffer.from(cookie.split('=')[1].split('.')[0], 'base64url'));
/** Sends a report while D1 does not answer at all. */
async function duringOutage(site, body, cookie) {
  site.env.DB.fail = () => true;
  assert.equal((await site.feedback(body, { cookie })).status, 200);
  site.env.DB.fail = () => false;
}
const personal = (rows) => rows.flatMap((r) => [r.user_id, r.name, r.email, r.account_email]).filter(Boolean);

/** A new account, and what its owner can do with it. */
async function join(site, email, verified = true) {
  const joined = await site.send('/auth/register', { method: 'POST', body: { email, password: PASSWORD, name: 'Invented Sender', emailConsent: true } });
  assert.equal(joined.status, 201, email);
  site.env.DB.db.prepare('UPDATE users SET email_verified = ? WHERE email = ?').run(Number(verified), email);
  const cookie = joined.headers.getSetCookie().find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
  const { id } = site.env.DB.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  assert.equal(claimsIn(cookie).uid, id, 'Without D1, only the cookie knows the id');
  return { id, cookie, leave: async () => assert.equal((await site.send('/api/account', { method: 'DELETE', cookie, body: { password: PASSWORD } })).status, 200) };
}

/** The two ways to sync. Each returns the records afterwards. */
async function syncWays(site, admin) {
  return {
    button: async () => { const result = await (await site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin })).json(); assert.equal(result.ok, true); return site.rows(); },
    script: async () => {
      hubInUse = site.github;
      site.env.DB.db.exec(feedbackSql(await readGitHubFeedback({ repo: PUBLIC, privateRepo: PRIVATE, privateToken: 'private-token', siteOrigins: new Set([SITE]) })));
      return site.rows();
    },
  };
}

/**
 * Codex: an erased address came back with a renamed issue, and with a report whose reply address was not that of the account. Then
 * also when D1 did not answer at all, because the note did not name the account, and for an account that was never verified.
 */
async function checkErasedForever() {
  const scene = async (migrations, verified = true) => {
    const site = makeSite(memoryD1(migrations), { PRIVATE_GITHUB_REPO: PRIVATE });
    const { admin } = await sessions(site);
    return { site, DB: site.env.DB, ways: await syncWays(site, admin), account: await join(site, 'sender@example.org', verified) };
  };
  /** Signed in, with another address for the reply. */
  const other = { ...REPORT, screenshot: undefined, email: 'reply@example.org' };
  const outage = (sql) => /INTO feedback_contacts/.test(sql);
  const clear = ({ DB }) => DB.db.exec('DELETE FROM feedback_contacts');

  for (const [way, verified] of [['button', true], ['script', true], ['button', false], ['script', false]]) {
    for (const [what, act, records] of [
      ['D1 did not answer at all, then the account was deleted', async ({ site, account }) => {
        await duringOutage(site, other, account.cookie);
        assert.equal(site.rows().length, 0);
        await account.leave();
      }, 1],
      ['D1 did not answer at all, and the account was deleted after a sync', async ({ site, ways, account }) => {
        await duringOutage(site, other, account.cookie);
        const [row] = await ways[way]();
        assert.deepEqual([row.user_id, row.account_email], [account.id, 'sender@example.org']);
        await account.leave();
      }, 1],
      ['D1 failed, then the account was deleted', async ({ site, DB, account }) => {
        DB.fail = outage;
        assert.equal((await site.feedback(other, { cookie: account.cookie })).status, 200);
        DB.fail = () => false;
        assert.equal(site.rows().length, 0);
        await account.leave();
      }, 1],
      ['the account was deleted while the report was on its way', async ({ site, DB, account }) => {
        // Right after the session check, before whatever the form asks D1 next.
        const { prepare } = DB;
        DB.prepare = (sql) => {
          if (/^SELECT session_version/.test(sql)) return prepare(sql);
          DB.prepare = prepare;
          const late = (values, method) => async () => { await account.leave(); return prepare(sql).bind(...values)[method](); };
          return { bind: (...values) => ({ all: late(values, 'all'), first: late(values, 'first'), run: late(values, 'run') }) };
        };
        assert.equal((await site.feedback(other, { cookie: account.cookie })).status, 200);
        assert.deepEqual(site.rows(), [], 'D1 must not save the contact details of an account that is gone');
      }, 1],
      ['the account was deleted after a sync', async ({ site, DB, ways, account }) => {
        DB.fail = outage;
        await site.feedback(other, { cookie: account.cookie });
        DB.fail = () => false;
        const [row] = await ways[way]();
        assert.deepEqual([row.name, row.email, row.account_email], ['Invented Sender', 'reply@example.org', 'sender@example.org'], 'Before that, an administrator can answer');
        await account.leave();
      }, 1],
      ['the issue was renamed and its link was lost', async ({ site, account }) => {
        await loseLinks(site, () => site.feedback(other, { cookie: account.cookie }));
        await account.leave();
        editIssue(site.github.repos[PUBLIC][0], { title: 'Another name' });
      }, 1],
      ['the issue got other words and its link was lost', async ({ site, account }) => {
        await loseLinks(site, () => site.feedback(other, { cookie: account.cookie }));
        await account.leave();
        const [issue] = site.github.repos[PUBLIC];
        editIssue(issue, { body: issue.body.replace('Which way', 'In which direction') });
      }, 2],
      ['the record was deleted', async (it) => { await it.site.feedback(other, { cookie: it.account.cookie }); await it.account.leave(); clear(it); }, 1],
    ]) {
      const it = await scene(undefined, verified);
      await act(it);
      assert.deepEqual(erased(it.DB), traceOf(it.account, verified && 'sender@example.org'));
      assert.ok(it.site.github.repos[PRIVATE][0].body.includes(`\n- **Email:** \`reply@example.org\`\n- **Account:** \`sender@example.org\`\n- **Account ID:** \`${it.account.id}\`\n`), 'The private repository still knows the sender');
      assert.doesNotMatch(it.site.github.calls.filter((c) => c.repo === PUBLIC).map((c) => c.raw).join(), /example\.org|Invented Sender|Account/, 'and the public one never did');
      const rows = await it.ways[way]();
      assert.deepEqual([rows.length, rows.at(-1).public_issue_number, personal(rows)], [records, 1, []], `${what}, ${way}, ${verified ? '' : 'not '}verified: an erased sender came back`);
    }
  }

  // The id or either address is enough, whatever its letters. The note of somebody else, or one with only a name, keeps its details.
  const it = await scene((file) => !/0012/.test(file));
  await it.site.feedback(other, { cookie: it.account.cookie });
  await it.account.leave();
  assert.deepEqual(erased(it.DB), traceOf(it.account, 'sender@example.org'), 'Also in a database without the table');
  it.site.github.repos[PUBLIC] = [...HISTORY];
  it.site.github.repos[PRIVATE] = [
    note(1, 'x', '- **Name:** Invented Sender\n- **Email:** `SENDER@Example.org`', linkTo(1)), note(2, 'x', '- **Name:** Invented Sender\n- **Email:** `b@example.org`\n- **Account:** `Sender@example.org`', linkTo(2)),
    note(3, 'x', '- **Email:** `reply@example.org`', linkTo(8)), note(4, 'x', '- **Name:** Invented Nine', linkTo(9)), note(5, 'x', `- **Email:** \`xsender@example.org\`\n- **Account:** \`ten@example.org\`\n- **Account ID:** \`${it.account.id}0\``, linkTo(10)),
    note(6, 'x', `- **Name:** Invented Sender\n- **Email:** \`c@example.org\`\n- **Account:** \`changed@example.org\`\n- **Account ID:** \`${it.account.id}\``, linkTo(11)),
  ];
  clear(it);
  assert.deepEqual((await it.ways.button()).filter((r) => r.name || r.email || r.account_email).map((r) => [r.public_issue_number, r.name, r.email, r.account_email]),
    [[8, '', 'reply@example.org', ''], [9, 'Invented Nine', '', ''], [10, '', 'xsender@example.org', 'ten@example.org']]);

  // The account is deleted after the sync has read GitHub, and before it writes.
  const race = await scene();
  await race.site.feedback(other, { cookie: race.account.cookie });
  clear(race);
  const { batch } = race.DB;
  race.DB.batch = async (statements) => { race.DB.batch = batch; await race.account.leave(); return batch(statements); };
  assert.deepEqual([(await race.ways.button()).length, personal(race.site.rows())], [1, []]);

  // A deletion that fails leaves nothing behind.
  const kept = await scene();
  await kept.site.feedback(other, { cookie: kept.account.cookie });
  kept.DB.db.exec("CREATE TRIGGER keep_users BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT, 'kept'); END");
  assert.ok((await kept.site.send('/api/account', { method: 'DELETE', cookie: kept.account.cookie, body: { password: PASSWORD } })).status >= 500);
  assert.deepEqual([erased(kept.DB), kept.site.rows()[0].email], [[], 'reply@example.org']);

  // A sync that runs between the look at the records and the deletion adds the report just then.
  for (const verified of [true, false]) {
    const between = await scene(undefined, verified);
    between.DB.fail = outage;
    await between.site.feedback(other, { cookie: between.account.cookie });
    // Without signing in, so only the address tells whose it is, and only when the account has verified it.
    await between.site.feedback({ ...other, details: 'Not signed in', email: 'Sender@example.org' });
    between.DB.fail = () => false;
    const { batch: write } = between.DB;
    between.DB.batch = async (statements) => { between.DB.batch = write; assert.equal(personal(await between.ways.button()).length, 6); return write(statements); };
    await between.account.leave();
    assert.deepEqual([between.site.rows().length, personal(between.site.rows())], [2, verified ? [] : ['Invented Sender', 'sender@example.org']]);
  }

  console.log('  PASS  an erased sender never comes back, verified or not, by the button or the script: D1 failed or was away, deletion during a report or a sync, another reply address, changed issues, an older database');
}

/** Codex: while D1 was away, the private note did not name the account of the sender. The signed cookie does. */
async function checkSessionWithoutD1() {
  const lookup = (sql) => /^SELECT session_version/.test(sql);
  const scene = async () => {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
    const { admin } = await sessions(site);
    const account = await join(site, 'sender@example.org');
    return { site, DB: site.env.DB, ways: await syncWays(site, admin), account, noteOf: () => site.github.repos[PRIVATE].at(-1)?.body ?? '' };
  };
  const other = { ...REPORT, screenshot: undefined, name: '', email: 'reply@example.org' };
  const names = (it) => assert.ok(it.noteOf().includes(`\n- **Account:** \`sender@example.org\`\n- **Account ID:** \`${it.account.id}\`\n`), it.noteOf());

  // D1 is away. A sender who typed nothing can still get an answer, as on any other day.
  const away = await scene();
  away.DB.fail = () => true;
  for (const [body, email] of [[other, 'reply@example.org'], [{ ...other, email: '' }, 'sender@example.org']]) {
    assert.equal((await away.site.feedback(body, { cookie: away.account.cookie })).status, 200);
    names(away);
    assert.ok(away.noteOf().includes(`- **Name:** Invented Sender\n- **Email:** \`${email}\`\n`), away.noteOf());
    assert.ok(away.site.emails.at(-1).text.includes('sender@example.org'), 'The email names the account too');
  }
  assert.doesNotMatch(away.site.github.calls.filter((c) => c.repo === PUBLIC).map((c) => c.raw).join(), /example\.org|Invented Sender/);
  // Only a cookie that this site signed, and that is not too old.
  const [name, value] = away.account.cookie.split(/=(.*)/s);
  const [payload, signature] = value.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  const forged = Buffer.from(JSON.stringify({ ...claims, email: 'victim@example.org' })).toString('base64url');
  const { signCookiePayload } = await vite.ssrLoadModule('/worker/index.ts');
  const expired = await signCookiePayload({ ...claims, exp: 1 }, away.site.env.SESSION_SECRET);
  const native = await signCookiePayload({ ...claims, v: 2 }, away.site.env.SESSION_SECRET);
  const { uid, ...before } = claims;
  assert.equal(uid, away.account.id);
  for (const [what, cookie] of [['none', ''], ['another address', `${name}=${forged}.${signature}`], ['no signature', `${name}=${payload}`], ['expired', `${name}=${expired}`], ['a token of an app', `${name}=${native}`]]) {
    assert.equal((await away.site.feedback(other, { cookie })).status, 200, what);
    assert.match(away.noteOf(), /- \*\*Email:\*\* `reply@example\.org`/, what);
    assert.doesNotMatch(away.noteOf(), /Account|sender@|victim@/, what);
  }
  // A cookie from before the id was in it goes on working, but not while D1 is away. An id that is none does not count.
  for (const change of [{}, { uid: 0 }, { uid: -1 }, { uid: '7' }, { uid: 1.5 }]) {
    const older = `${name}=${await signCookiePayload({ ...before, ...change }, away.site.env.SESSION_SECRET)}`;
    await duringOutage(away.site, other, older);
    assert.match(away.noteOf(), /- \*\*Email:\*\* `reply@example\.org`/);
    assert.doesNotMatch(away.noteOf(), /Account|sender@|Invented Sender/);
    const who = await (await away.site.send('/auth/me', { cookie: older })).json();
    assert.deepEqual([who.signedIn, who.user.id], [true, uid]);
    assert.equal((await away.site.feedback(other, { cookie: older })).status, 200);
    names(away);
  }

  // Only the lookup fails. The record gets its account all the same.
  const partly = await scene();
  partly.DB.fail = lookup;
  assert.equal((await partly.site.feedback({ ...other, screenshot: REPORT.screenshot }, { cookie: partly.account.cookie })).status, 200);
  const [row] = partly.site.rows();
  assert.deepEqual([row.user_id, row.email, row.account_email, row.screenshot_size], [partly.account.id, 'reply@example.org', 'sender@example.org', 3]);

  for (const [what, end] of [
    ['deleted', (it) => it.account.leave()],
    ['signed out everywhere', (it) => it.DB.db.exec("UPDATE users SET session_version = session_version + 1 WHERE email = 'sender@example.org'")],
  ]) {
    // D1 says that the session has ended, so the cookie does not count.
    const it = await scene();
    await end(it);
    await it.site.feedback(other, { cookie: it.account.cookie });
    assert.deepEqual([it.site.rows()[0].user_id, it.site.rows()[0].account_email], [null, ''], what);
    assert.doesNotMatch(it.noteOf(), /Account|sender@/, what);
    // D1 could not say so, but it does not save the record either.
    it.DB.fail = lookup;
    it.DB.db.exec('DELETE FROM feedback_contacts');
    assert.equal((await it.site.feedback(other, { cookie: it.account.cookie })).status, 200, what);
    assert.deepEqual(it.site.rows(), [], what);
    names(it);
    it.DB.fail = () => false;
    const last = (await it.ways.button()).at(-1);
    assert.deepEqual([last.email, last.account_email], what === 'deleted' ? ['', ''] : ['reply@example.org', 'sender@example.org'], what);
  }

  // Every other way to get a cookie here: signing in, a new name, a new password, and a link from an email.
  const it = await scene();
  const cookieIn = async (res) => { assert.equal(res.status, 200); return res.headers.getSetCookie().find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0]; };
  const { account } = it;
  account.cookie = await cookieIn(await it.site.send('/auth/login', { method: 'POST', body: { email: 'sender@example.org', password: PASSWORD } }));
  assert.equal(claimsIn(account.cookie).uid, account.id);
  account.cookie = await cookieIn(await it.site.send('/api/account/profile', { method: 'PATCH', cookie: account.cookie, body: { name: 'New Name' } }));
  assert.deepEqual([claimsIn(account.cookie).uid, claimsIn(account.cookie).name], [account.id, 'New Name']);
  account.cookie = await cookieIn(await it.site.send('/auth/password', { method: 'POST', cookie: account.cookie, body: { currentPassword: PASSWORD, newPassword: `${PASSWORD}x` } }));
  assert.equal(claimsIn(account.cookie).uid, account.id);
  assert.equal((await it.site.send('/auth/forgot-password', { method: 'POST', body: { email: 'sender@example.org' } })).status, 200);
  const token = /reset_password=([^\s&"]+)/.exec(it.site.emails.at(-1).text)[1];
  const reset = await cookieIn(await it.site.send('/auth/reset-password', { method: 'POST', body: { token: decodeURIComponent(token), newPassword: PASSWORD } }));
  assert.equal(claimsIn(reset).uid, account.id);
  console.log('  PASS  while D1 is away, the signed cookie names the account in the private note; a forged, expired or ended session never does when D1 can tell');
}

/** Codex: anybody could sign up with the address of another person, or type it, delete the account, and so hide that person's details. */
async function checkNoSuppression() {
  const attacks = {
    'an account that was never verified': async (site) => {
      const it = await join(site, 'victim@example.org', false);
      await site.feedback({ ...REPORT, name: 'Attacker', email: '' }, { cookie: it.cookie });
      await it.leave();
      return traceOf(it);
    },
    'a verified account that typed the address': async (site) => {
      const it = await join(site, 'attacker@example.org');
      await site.feedback({ ...REPORT, name: 'Attacker', email: 'victim@example.org' }, { cookie: it.cookie });
      await it.leave();
      return traceOf(it, 'attacker@example.org');
    },
  };
  const fromVictim = { ...REPORT, details: 'From the victim', name: 'Invented Victim', email: 'victim@example.org' };
  const split = (rows) => [rows.filter((r) => r.excerpt.startsWith('From the victim')), rows.filter((r) => !r.excerpt.startsWith('From the victim'))];

  for (const way of ['button', 'script']) {
    for (const [what, attack] of Object.entries(attacks)) {
      // The victim's report, without an account, is only on GitHub, or was imported before. It can be older or newer than the attack.
      for (const when of ['before', 'imported before', 'after']) {
        const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
        const { admin } = await sessions(site);
        const ways = await syncWays(site, admin);
        const { DB } = site.env;
        if (when !== 'after') await site.feedback(fromVictim);
        if (when === 'imported before') { DB.db.exec('DELETE FROM feedback_contacts'); await ways[way](); }
        const trace = await attack(site);
        assert.deepEqual(erased(DB), trace, what);
        assert.deepEqual(personal(split(site.rows())[1]), [], `${what}: its own record is cleared`);
        if (when === 'after') await site.feedback(fromVictim);
        if (when !== 'imported before') DB.db.exec('DELETE FROM feedback_contacts');
        const [[victim], own] = split(await ways[way]());
        assert.deepEqual([victim.name, victim.email], ['Invented Victim', 'victim@example.org'], `${what}, ${when}, ${way}: it hid the contact details of somebody else`);
        assert.deepEqual([own.length, personal(own)], [1, []], `${what}, ${when}, ${way}: its own report stays erased`);
      }
    }
  }
  console.log('  PASS  no account can hide the contact details of another person with an address that it never verified or only typed');
}

/**
 * Codex: an address cannot tell two accounts apart. One can look like the other, and a new one can have the address of a deleted one.
 * Only the id of the account can, also for an old cookie while D1 does not answer.
 */
async function checkAccountIds() {
  const start = async () => {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
    const { admin } = await sessions(site);
    return { site, DB: site.env.DB, ways: await syncWays(site, admin) };
  };
  /** Nothing typed, so all contact details come from the session. */
  const from = (who, more) => ({ ...REPORT, screenshot: undefined, details: `From ${who}`, name: '', email: '', ...more });
  const of = (rows, who) => rows.filter((r) => r.excerpt.startsWith(`From ${who}`)).map((r) => [r.user_id, r.name, r.email, r.account_email]);
  const erasedRow = [null, '', '', ''];

  for (const way of ['button', 'script']) {
    // 1. A and B have different accounts whose addresses are the same without what nobody can see. A leaves.
    for (const [a, b] of [
      ['same@example.org', 'sa\u200Bme@example.org'], ['jos\u00E9@example.org', 'jose\u0301@example.org'], ["o'neil@example.org", 'o`neil@example.org'],
    ].flatMap(([x, y]) => [[x, y], [y, x]])) {
      for (const imported of [false, true]) {
        const what = `${JSON.stringify([a, b])}, ${way}, ${imported ? 'after' : 'before'} an import`;
        const { site, DB, ways } = await start();
        const [A, B] = [await join(site, a, false), await join(site, b, false)];
        await duringOutage(site, from('A'), A.cookie);
        await duringOutage(site, from('B'), B.cookie);
        const ofB = [B.id, 'Invented Sender', canonicalEmail(b), canonicalEmail(b)];
        if (imported) {
          const rows = await ways[way]();
          assert.deepEqual([of(rows, 'A'), of(rows, 'B')], [[[A.id, 'Invented Sender', canonicalEmail(a), canonicalEmail(a)]], [ofB]], what);
        }
        await A.leave();
        assert.deepEqual(erased(DB), traceOf(A), what);
        for (const again of [false, true]) {
          if (again) DB.db.exec('DELETE FROM feedback_contacts');
          const rows = await ways[way]();
          assert.deepEqual([of(rows, 'A'), of(rows, 'B')], [[erasedRow], [ofB]], what);
        }
      }
    }

    // 2. The old cookie of a deleted account on another device, ten minutes later, while D1 does not answer.
    for (const verified of [false, true]) {
      const { site, ways } = await start();
      const A = await join(site, 'sender@example.org', verified);
      await A.leave();
      await duringOutage(site, from('A'), A.cookie);
      const [note] = site.github.repos[PRIVATE];
      assert.ok(note.body.includes(`- **Account ID:** \`${A.id}\``));
      const [issue] = site.github.repos[PUBLIC];
      issue.created_at = issue.updated_at = note.created_at = new Date(Date.now() + 600_000).toISOString();
      assert.deepEqual(of(await ways[way](), 'A'), [erasedRow], `${way}: a deleted account came back with its old cookie`);
    }

    // 3. A leaves, and somebody signs up with the same address right after, or a little later.
    for (const seconds of [1, 60, 120, 600]) {
      const { site, DB, ways } = await start();
      const A = await join(site, 'sender@example.org', false);
      await site.feedback(from('A'), { cookie: A.cookie });
      await A.leave();
      const B = await join(site, 'sender@example.org', false);
      assert.notEqual(B.id, A.id, 'An id is never used again');
      await duringOutage(site, from('B, during the outage'), B.cookie);
      await site.feedback(from('B', { name: 'Invented Next', email: 'reply@example.org' }), { cookie: B.cookie });
      for (const issue of site.github.repos[PUBLIC].slice(1)) issue.created_at = issue.updated_at = new Date(Date.now() + seconds * 1000).toISOString();
      DB.db.exec('DELETE FROM feedback_contacts');
      const rows = await ways[way]();
      assert.deepEqual([of(rows, 'A'), of(rows, 'B')], [[erasedRow], [[B.id, 'Invented Sender', 'sender@example.org', 'sender@example.org'], [B.id, 'Invented Next', 'reply@example.org', 'sender@example.org']]], `${way}, ${seconds} s`);
      await B.leave();
      assert.deepEqual(personal(site.rows()), [], 'B can erase its own reports as well');
    }
  }

  // The old cookie of A is not a session of B, although the address and the session version are the same.
  const { site, DB, ways } = await start();
  const A = await join(site, 'sender@example.org', false);
  await A.leave();
  const B = await join(site, 'sender@example.org', false);
  const signedIn = async (cookie) => (await (await site.send('/auth/me', { cookie })).json()).signedIn;
  assert.deepEqual([await signedIn(A.cookie), await signedIn(B.cookie)], [false, true]);
  assert.equal((await site.send('/api/account', { method: 'DELETE', cookie: A.cookie, body: { password: PASSWORD } })).status, 401);
  await site.feedback(from('A', { email: 'typed@example.org' }), { cookie: A.cookie });
  assert.deepEqual(of(site.rows(), 'A'), [[null, '', 'typed@example.org', '']]);
  assert.doesNotMatch(site.github.repos[PRIVATE].at(-1).body, /Account|sender@/);
  // D1 could not tell, but it does not give the report to B.
  DB.db.exec('DELETE FROM feedback_contacts');
  site.github.repos[PUBLIC] = [];
  site.github.repos[PRIVATE] = [];
  DB.fail = (sql) => /^SELECT session_version/.test(sql);
  await site.feedback(from('A'), { cookie: A.cookie });
  DB.fail = () => false;
  assert.deepEqual(site.rows(), []);
  assert.deepEqual(of(await ways.button(), 'A'), [erasedRow]);

  // B typed the verified address of a deleted account. Nothing in the record points to a person, not even the account.
  const C = await join(site, 'gone@example.org');
  await C.leave();
  await site.feedback(from('B', { name: 'Invented Gone', email: 'gone@example.org' }), { cookie: B.cookie });
  DB.db.exec('DELETE FROM feedback_contacts');
  assert.deepEqual(of(await ways.button(), 'B'), [erasedRow]);

  // Only a number that can be an id counts, and only one that this database still has goes into the record.
  const read = async (id) => (await parsePrivateContact(note(1, 'x', `- **Email:** \`a@example.org\`\n- **Account ID:** ${id}`, linkTo(1)), PUBLIC)).accountId;
  assert.deepEqual(await Promise.all(['`12`', '12', '`0`', '`-1`', '`1.5`', '`1e3`', '`0x10`', '`12 OR 1=1`', '``', '`99999999999999999`', '`uid:12`'].map(read)), [12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  site.github.repos[PUBLIC] = [HISTORY[0]];
  site.github.repos[PRIVATE] = [note(1, 'x', '- **Email:** `a@example.org`\n- **Account ID:** `987654321`', linkTo(1))];
  DB.db.exec('DELETE FROM feedback_contacts');
  assert.deepEqual((await ways.button()).map((r) => [r.user_id, r.email]), [[null, 'a@example.org']]);
  console.log('  PASS  the id of the account decides: a lookalike, an old cookie during an outage and a new account with the same address are never mixed up, by the button or the script');
}

/**
 * Codex: cookies from before they had the id of the account. Such a cookie counts only when D1 can tell that its account is not a
 * newer one with the same address. Without D1, it names nobody.
 */
async function checkOlderCookies() {
  const { signCookiePayload } = await vite.ssrLoadModule('/worker/index.ts');
  const start = async (more) => {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE, ...more });
    const { admin } = await sessions(site);
    return { site, DB: site.env.DB, ways: await syncWays(site, admin) };
  };
  const now = Math.floor(Date.now() / 1000);
  /** The same cookie as before there was an id. `more` can change when it was made. */
  const older = async (site, { cookie }, more) => {
    const { uid, ...claims } = claimsIn(cookie);
    assert.ok(uid > 0);
    return `${cookie.split('=')[0]}=${await signCookiePayload({ ...claims, ...more }, site.env.SESSION_SECRET)}`;
  };
  const from = (who, more) => ({ ...REPORT, screenshot: undefined, details: `From ${who}`, name: '', email: '', ...more });
  const of = (rows, who) => rows.filter((r) => r.excerpt.startsWith(`From ${who}`)).map((r) => [r.user_id, r.name, r.email, r.account_email]);
  const nobody = [null, '', '', ''];
  const typed = { name: 'Invented Typed', email: 'typed@example.org' };
  const asTyped = [null, 'Invented Typed', 'typed@example.org', ''];

  // 1. It is a session of the account that it was made for, and never one of a later account with the same address.
  {
    const { site, DB } = await start();
    const began = ({ id }, seconds) => DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(new Date(seconds * 1000).toISOString(), id);
    const state = async (cookie) => [(await (await site.send('/auth/me', { cookie })).json()).signedIn, (await site.send('/api/account/export', { cookie })).status];
    /** The same session in the app, which sends a token and no cookie. */
    const inApp = async (cookie) => {
      const token = await signCookiePayload({ ...claimsIn(cookie), v: 'native1', nid: `device-${nextIp()}` }, site.env.SESSION_SECRET);
      const headers = { Origin: 'https://localhost', 'X-Mikdash-Native': '1', Authorization: `Bearer ${token}`, 'CF-Connecting-IP': nextIp() };
      return (await worker.fetch(new Request(`${SITE}/api/account/export`, { headers }), site.env)).status;
    };
    const A = await join(site, 'sender@example.org', false);
    began(A, now - 3600);
    const old = await older(site, A, { iat: now - 3000 });
    assert.deepEqual([...await state(old), await inApp(old)], [true, 200, 200], 'Nobody is signed out by the change');
    await site.feedback(from('A'), { cookie: old });
    assert.deepEqual(of(site.rows(), 'A'), [[A.id, 'Invented Sender', 'sender@example.org', 'sender@example.org']]);
    await A.leave();
    assert.deepEqual([...await state(old), await inApp(old)], [false, 401, 401]);
    const B = await join(site, 'sender@example.org', false);
    assert.deepEqual([await state(old), await state(B.cookie), await state(await older(site, B))], [[false, 401], [true, 200], [true, 200]]);
    assert.deepEqual([await inApp(old), await inApp(B.cookie), await inApp(await older(site, B)), await inApp(A.cookie)], [401, 200, 200, 401], 'The app: old A, B, old B, A');
    assert.equal((await site.send('/api/account', { method: 'DELETE', cookie: old, body: { password: PASSWORD } })).status, 401);
    DB.db.exec('DELETE FROM feedback_contacts');
    await site.feedback(from('A', typed), { cookie: old });
    assert.deepEqual(of(site.rows(), 'A'), [asTyped]);
    // The clocks of the Worker and of D1 can differ by two seconds. A time that is missing or cannot be read proves nothing.
    for (const [after, signedIn] of [[-60, true], [0, true], [2, true], [3, false], [60, false]]) {
      began(B, now + after);
      assert.equal((await state(await older(site, B, { iat: now })))[0], signedIn, `the account began ${after} s after the cookie`);
      assert.equal((await state(B.cookie))[0], true, 'The id decides when there is one');
    }
    began(B, now - 60);
    assert.equal((await state(await older(site, B, { iat: undefined })))[0], false);
    DB.db.prepare("UPDATE users SET created_at = '' WHERE id = ?").run(B.id);
    assert.equal((await state(await older(site, B)))[0], false);
  }

  // 2. While D1 is away, it names nobody: neither the owner of a lookalike address, nor a deleted account ten minutes later.
  for (const way of ['button', 'script']) {
    for (const [a, b] of [
      ['same@example.org', 'sa\u200Bme@example.org'], ['jos\u00E9@example.org', 'jose\u0301@example.org'], ["o'neil@example.org", 'o`neil@example.org'], ['same@example.org', 'same@example.org'],
    ].flatMap(([x, y]) => (x === y ? [[x, y]] : [[x, y], [y, x]]))) {
      const what = `${JSON.stringify([a, b])}, ${way}`;
      const { site, DB, ways } = await start();
      const A = await join(site, a, false);
      const ofA = await older(site, A);
      if (a === b) await A.leave();
      const B = await join(site, b, false);
      site.emails.length = 0;
      await duringOutage(site, from('A'), ofA);
      await duringOutage(site, from('B'), await older(site, B));
      const sent = [...site.github.calls.map((c) => c.raw), ...site.emails.map((m) => JSON.stringify(m))].join();
      assert.doesNotMatch(sent, /Invented Sender|Account ID/, what);
      for (const email of new Set([a, b, canonicalEmail(a), canonicalEmail(b)])) assert.ok(!sent.includes(email), what);
      await duringOutage(site, from('B, typed', typed), await older(site, B));
      if (a !== b) await A.leave();
      for (const issue of site.github.repos[PUBLIC]) issue.created_at = issue.updated_at = new Date(Date.now() + 600_000).toISOString();
      for (const again of [false, true]) {
        if (again) DB.db.exec('DELETE FROM feedback_contacts');
        const rows = await ways[way]();
        assert.deepEqual([of(rows, 'A'), of(rows, 'B')], [[nobody], [nobody, asTyped]], what);
      }
    }
  }
  {
    // Only the lookup fails. The report is saved as from anybody else.
    const { site, DB } = await start();
    const A = await join(site, 'sender@example.org');
    DB.fail = (sql) => /^SELECT session_version/.test(sql);
    await site.feedback(from('A', typed), { cookie: await older(site, A) });
    assert.deepEqual(of(site.rows(), 'A'), [asTyped]);
  }

  // 3. A site without a database, where Google can sign people in: the id in the cookie still reaches the note.
  for (const way of ['button', 'script']) {
    const { site, DB, ways } = await start({ GOOGLE_CLIENT_ID: 'test-client-id', GOOGLE_CLIENT_SECRET: 'test-client-secret' });
    const [A, B] = [await join(site, 'sender@example.org', false), await join(site, 'other@example.org', false)];
    delete site.env.DB;
    for (const [who, cookie] of [['A', A.cookie], ['B', B.cookie], ['C', await older(site, A)]]) {
      assert.equal((await site.feedback(from(who), { cookie })).status, 200);
    }
    const notes = site.github.repos[PRIVATE].map((n) => n.body);
    for (const [n, { id }, email] of [[0, A, 'sender@example.org'], [1, B, 'other@example.org']]) assert.ok(notes[n].includes(`- **Account:** \`${email}\`\n- **Account ID:** \`${id}\`\n`), notes[n]);
    assert.doesNotMatch(notes.slice(2).join(), /Account|sender@|Invented Sender/);
    site.env.DB = DB;
    await A.leave();
    const rows = await ways[way]();
    assert.deepEqual([of(rows, 'A'), of(rows, 'B'), of(rows, 'C')], [[nobody], [[B.id, 'Invented Sender', 'other@example.org', 'other@example.org']], [nobody]], way);
  }
  {
    // The developer on this computer has no cookie at all, and stays the sender.
    const { site } = await start();
    Object.assign(site.env, { SESSION_SECRET: undefined, REVIEW_DEV_EMAIL: 'dev@example.org', ALLOWED_ORIGIN: 'http://localhost:8787' });
    assert.equal((await site.feedback(from('A'), { host: 'http://localhost:8787' })).status, 200);
    assert.equal(site.rows()[0].account_email, 'dev@example.org');
  }
  console.log('  PASS  a cookie from before the id opens only the account that it was made for, and names nobody without D1; the id in a new one reaches the note without a database');
}

/** Codex: a draft of migration 0012 listed addresses that were never verified, and those hid the details of later senders. */
async function checkDraftOfErasedList() {
  for (const way of ['button', 'script']) {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
    const { admin } = await sessions(site);
    const ways = await syncWays(site, admin);
    const { DB } = site.env;
    DB.db.exec(`DROP TABLE erased_contact_hashes;
      CREATE TABLE erased_contact_hashes (
        email_hash TEXT PRIMARY KEY,
        scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'account_only')),
        erased_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`);
    const list = DB.db.prepare('INSERT INTO erased_contact_hashes (email_hash, scope) VALUES (?, ?)');
    list.run(sha('sender@example.org'), 'account_only');
    list.run(sha('gone@example.org'), 'all');
    const again = async () => { DB.db.exec('DELETE FROM feedback_contacts'); return (await ways[way]()).map((r) => [r.excerpt.split('\n')[0], r.user_id, r.name, r.email, r.account_email]); };

    const B = await join(site, 'sender@example.org', false);
    await duringOutage(site, { ...REPORT, details: 'From B', name: '', email: '' }, B.cookie);
    await site.feedback({ ...REPORT, details: 'From a visitor' });
    await site.feedback({ ...REPORT, details: 'From a verified one', email: 'gone@example.org' });
    const others = [['From a visitor', null, 'Invented Sender', 'sender@example.org', ''], ['From a verified one', null, '', '', '']];
    assert.deepEqual(await again(), [['From B', B.id, 'Invented Sender', 'sender@example.org', 'sender@example.org'], ...others], `${way}: the draft hid the details of a later sender`);
    await B.leave();
    assert.deepEqual(await again(), [['From B', null, '', '', ''], ...others], way);

    // The owner of the address verifies it and leaves. From then on it counts, although the draft has a row for it.
    await (await join(site, 'sender@example.org')).leave();
    assert.deepEqual((await again()).map((row) => row.slice(1)), Array(3).fill([null, '', '', '']), `${way}: the row of the draft stood in the way of a verified address`);
  }
  console.log('  PASS  the list of a draft of migration 0012 hides no later sender, and still keeps every verified address and every id');
}

/** Codex: an address with `&amp;` or an invisible character read back differently, so its hash was missed. */
async function checkAddresses() {
  const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
  const { admin } = await sessions(site);
  const ways = await syncWays(site, admin);
  for (const [account, typed = [account]] of [
    ['nine@example.org', ['nine@\u200Bexample.org', '\u200Bni\u200Dne@example.org\uFEFF', 'ni\u00ADne@exam\u2060ple.org', '\u202Bnine@example.org\u202C', '\u200Enine@example.org\u200F', 'NINE@Example.ORG', ' nine@example.org ', 'nine@example.o\u034Frg', 'ni\uFE0Fne@example.org', `${'\u200B'.repeat(600)}nine@example.org`]],
    // An accent apart from its letter, and capitals that SQLite does not know.
    ['caf\u00E9@example.org', ['cafe\u0301@example.org', 'cafe\u200B\u0301@example.org', 'cafe\u034F\u0301@example.org', 'CAF\u00C9@example.org', 'CAFE\u200B\u0301@Example.org']], ['\u0438\u0432\u0430\u043D@example.org', ['\u0418\u0412\u0410\u041D@example.org']],
    ['a&b@example.org'], ['a&amp;b@example.org'], ['a&amp;amp;b@example.org'], ['a&lt;b@example.org'], ['a<b@example.org'], ['a&#64;b@example.org'], ['o`neil@example.org'], ['`x`@example.org'], ['``x@example.org'], ['a\\b@example.org'], ['a[b]c@example.org'],
    ["o'neil@example.org"], ['*x*_y_@example.org'], ['jos\u00E9@example.org', ['jos\u00E9@example.org', 'jose\u0301@example.org']], ['x@example.org`'], ['שלום@example.org'],
  ]) {
    const owner = await join(site, account);
    for (const email of typed) {
      // Not signed in, so nothing but the typed address can match.
      site.github.repos[PRIVATE] = [];
      assert.equal((await site.feedback({ ...REPORT, name: 'Invented', email })).status, 200, JSON.stringify(email));
      const { email: saved } = site.rows().at(-1);
      const contact = await parsePrivateContact(site.github.repos[PRIVATE][0], PUBLIC);
      assert.equal(contact.email, saved, `${JSON.stringify(email)} must come back as D1 has it, or a reply goes to another address`);
      assert.equal(saved, account, JSON.stringify(email));
      assert.equal(contact.emailHash, await emailHash(account), JSON.stringify(email));
    }
    await owner.leave();
    assert.deepEqual(site.rows().filter((r) => r.name || r.email), [], `${account}: the records are cleared`);
    site.env.DB.db.exec('DELETE FROM feedback_contacts');
    site.github.repos[PUBLIC] = site.github.repos[PUBLIC].slice(-1);
    for (const way of ['button', 'script']) {
      const rows = await ways[way]();
      assert.deepEqual([rows.length, personal(rows)], [1, []], `${account}, ${way}`);
      site.env.DB.db.exec('DELETE FROM feedback_contacts');
    }
    site.github.repos[PUBLIC] = [];
  }
  // An account from sign-up, which keeps such a character, and the same address in a report without signing in.
  const hidden = await join(site, 'hid\u200Bden@example.org');
  await site.feedback({ ...REPORT, email: 'hid\u200Bden@example.org' });
  await site.feedback({ ...REPORT, details: 'Signed in', email: '' }, { cookie: hidden.cookie });
  await hidden.leave();
  assert.deepEqual(personal(site.rows()), []);
  site.env.DB.db.exec('DELETE FROM feedback_contacts');
  assert.deepEqual([(await ways.button()).length, personal(site.rows())], [2, []]);
  // Records from before, with an address as it was typed. The update of the database alone would miss them.
  const { DB } = site.env;
  const old = (user, email, account) => DB.db.prepare("INSERT INTO feedback_contacts (user_id, name, email, account_email, category, title, excerpt) VALUES (?, 'Old', ?, ?, 'bug', 'Old', '')").run(user, email, account);
  for (const verified of [true, false]) {
    DB.db.exec('DELETE FROM feedback_contacts');
    const kept = !verified;
    const cafe = await join(site, 'caf\u00E9@example.org', verified);
    const [first, second] = DB.db.prepare('SELECT id FROM users ORDER BY id LIMIT 2').all().map((r) => r.id);
    old(null, 'reply@example.org', 'CAF\u00C9@example.org');
    old(null, 'reply@example.org', 'cafe\u200B\u0301@example.org');
    old(null, 'CAF\u00C9@Example.org', '');
    old(first, 'cafe\u0301@example.org', '');
    old(second, 'reply@example.org', 'CAF\u00C9@example.org');
    old(null, 'cafe@example.org', '');
    old(second, 'reply@example.org', 'caf\u00E9@example.org');
    old(null, 'caf\u00E9@example.org', '');
    for (let i = 0; i < 150; i++) old(null, '', 'CAF\u00C9@example.org');
    old(cafe.id, 'reply@example.org', 'before@example.org');
    await cafe.leave();
    // Without a verified address, only the id of the account counts.
    assert.deepEqual(site.rows().map((r) => Boolean(r.name)), [kept, kept, kept, kept, kept, true, kept, kept, ...Array(150).fill(kept), false], `${verified}`);
  }
  // Writing it again changes nothing, whatever the letters.
  for (let code = 1; code < 0x30000; code++) {
    if (code >= 0xD800 && code < 0xE000) continue;
    const once = canonicalEmail(`a${String.fromCodePoint(code)}\u200B\u0301@example.org`);
    if (once !== canonicalEmail(once)) assert.fail(`U+${code.toString(16)} is not stable`);
  }
  // Only invisible characters, or nothing that is an address without them.
  for (const email of ['a\u200B@\u200B.', '\u200B@example.org']) assert.equal((await site.feedback({ ...REPORT, email })).status, 400, JSON.stringify(email));
  assert.equal(await emailHash(' \u200B'), '', 'No address has no hash');

  // The notes before this change: no code around the address, or an apostrophe for a backtick.
  const read = async (line) => (await parsePrivateContact(note(1, 'x', line, linkTo(1)), PUBLIC));
  assert.equal((await read('- **Email:** nine@\u200Bexample.org')).email, 'nine@example.org');
  assert.equal((await read('- **Email:** a&amp;b@example.org')).email, 'a&b@example.org');
  assert.equal((await read("- **Email:** `o'neil@example.org`")).emailHash, await emailHash('o`neil@example.org'));
  assert.deepEqual((({ name, email, accountEmail, emailHash: hash }) => [name, email, accountEmail, hash])(await read('- **Name:** Invented\n- **Email:** `not an address`')), ['Invented', '', '', await emailHash('not an address')]);
  console.log('  PASS  an address reads back from a note exactly as the form saved it, and every way to write it has one hash');
}

/** Codex: a record was matched by its title, so reports with one title could get each other's issue. */
async function checkMatching() {
  const start = async () => {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
    const { admin } = await sessions(site);
    const sync = async () => (await site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin })).json();
    const report = (details, more) => site.feedback({ ...REPORT, torahSource: '', details, email: `${details.toLowerCase().replace(/\W/g, '') || 'empty'}@example.org`, ...more });
    const pairs = () => site.rows().map((r) => [r.public_issue_number, r.excerpt, r.email]);
    return { site, sync, report, pairs, issues: site.github.repos[PUBLIC], DB: site.env.DB };
  };
  const counts = ({ imported, updated, skipped, warnings }) => [imported, updated, skipped, warnings.length];

  // Same title, category and minute, but other words, in any order.
  for (const order of [['First', 'Second'], ['Second', 'First']]) {
    const it = await start();
    await loseLinks(it.site, async () => { await it.report(order[0]); await it.report(order[1]); });
    it.DB.db.exec("UPDATE feedback_contacts SET created_at = datetime(created_at, '-' || id || ' seconds')");
    assert.deepEqual(counts(await it.sync()), [0, 2, 0, 0]);
    assert.deepEqual(it.pairs(), [[1, order[0], `${order[0].toLowerCase()}@example.org`], [2, order[1], `${order[1].toLowerCase()}@example.org`]]);
  }

  // GitHub refused one, and D1 does not have the other: they must not become one report.
  const apart = await start();
  apart.site.github.answer = () => new Response('', { status: 403 });
  await apart.report('Refused');
  apart.site.github.answer = () => null;
  await apart.report('Unsaved');
  apart.DB.db.exec("DELETE FROM feedback_contacts WHERE excerpt = 'Unsaved'");
  assert.deepEqual(counts(await apart.sync()), [1, 0, 0, 0]);
  assert.deepEqual(apart.pairs(), [[null, 'Refused', 'refused@example.org'], [1, 'Unsaved', 'unsaved@example.org']]);

  // The same words twice. No guess and no third record, but the administrator is told, and the script does the same.
  for (const [what, prepare] of [
    ['two records, two issues', () => {}],
    ['two records, one issue', (it) => it.issues.splice(0, 1)],
    ['one record, two issues', (it) => it.DB.db.exec('DELETE FROM feedback_contacts WHERE id = 1')],
  ]) {
    const it = await start();
    await loseLinks(it.site, async () => { await it.report('Same', { email: 'one@example.org' }); await it.report('Same', { email: 'two@example.org' }); });
    prepare(it);
    const before = it.site.rows();
    const result = await it.sync();
    assert.deepEqual(counts(result), [0, 0, it.issues.length, 1], what);
    assert.ok(result.warnings[0].startsWith(`Not linked: ${it.issues.map((i) => `#${i.number}`).join(', ')}.`), what);
    hubInUse = it.site.github;
    it.DB.db.exec(feedbackSql(await readGitHubFeedback({ repo: PUBLIC, siteOrigins: new Set([SITE]) })));
    assert.deepEqual(it.site.rows(), before, what);
    // What the warning says to do.
    it.DB.db.exec('DELETE FROM feedback_contacts');
    assert.deepEqual(counts(await it.sync()), [it.issues.length, 0, 0, 0], what);
  }

  // The visitor sent it twice and only the second link was lost: only one record and one issue are left, so this is clear.
  const again = await start();
  await again.report('Same', { email: 'one@example.org' });
  await loseLinks(again.site, () => again.report('Same', { email: 'two@example.org' }));
  assert.deepEqual(counts(await again.sync()), [0, 1, 1, 0]);
  assert.deepEqual(again.pairs(), [[1, 'Same', 'one@example.org'], [2, 'Same', 'two@example.org']]);

  // Nothing but a title, and the issue got another one. The era and the page have to agree, and only one record may fit.
  const titleOnly = (it, title, context = REPORT.context, more = {}) => it.report('', { title, context, ...more });
  const elsewhere = { ...REPORT.context, era: 'Mishkan', eraId: 'mishkan' };
  const otherPage = { ...REPORT.context, pageUrl: `${SITE}/?seq=tamid` };
  for (const [what, scene, expected, linked] of [
    ['another prefix', async (it) => { await loseLinks(it.site, () => titleOnly(it, 'Broken')); editIssue(it.issues[0], { title: '[Bug] Broken' }); }, [0, 1, 0, 0], [[1, 'Broken']]],
    ['another prefix and other labels, with words', async (it) => { await loseLinks(it.site, () => it.report('Words')); editIssue(it.issues[0], { title: '[Bug] Menorah lamp direction', labels: [{ name: 'bug' }] }); }, [0, 1, 0, 0], [[1, 'Menorah lamp direction']]],
    ['another prefix and another name', async (it) => { await loseLinks(it.site, () => titleOnly(it, 'Broken')); editIssue(it.issues[0], { title: '[Bug] The gate is broken' }); }, [0, 1, 0, 0], [[1, 'Broken']]],
    ['an unknown prefix, with words', async (it) => { await loseLinks(it.site, () => it.report('Words')); editIssue(it.issues[0], { title: '[Halacha] Menorah lamp direction' }); }, [0, 1, 0, 0], [[1, 'Menorah lamp direction']]],
    ['two categories, and one got the prefix of the other', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Broken', undefined, { category: 'bug' }); }); editIssue(it.issues[0], { title: '[Bug] Broken' }); }, [0, 2, 0, 0], [[1, 'Broken'], [2, 'Broken']]],
    ['renamed, and no other text', async (it) => { await loseLinks(it.site, () => titleOnly(it, 'Broken')); editIssue(it.issues[0], { title: 'The gate is broken' }); }, [0, 1, 0, 0], [[1, 'Broken']]],
    ['one renamed, one not', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark'); }); editIssue(it.issues[0], { title: 'The gate is broken' }); }, [0, 2, 0, 0], [[1, 'Broken'], [2, 'Dark']]],
    ['the later one renamed', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark'); }); editIssue(it.issues[1], { title: 'Too dark' }); }, [0, 2, 0, 0], [[1, 'Broken'], [2, 'Dark']]],
    ['both renamed, in different eras', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark', elsewhere); }); it.issues.forEach((i) => editIssue(i, { title: `New ${i.number}` })); }, [0, 2, 0, 0], [[1, 'Broken'], [2, 'Dark']]],
    ['both renamed, on different pages', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark', otherPage); }); it.issues.forEach((i) => editIssue(i, { title: `New ${i.number}` })); }, [0, 2, 0, 0], [[1, 'Broken'], [2, 'Dark']]],
    ['both renamed, one record', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark'); }); it.DB.db.exec("DELETE FROM feedback_contacts WHERE title = 'Dark'"); it.issues.forEach((i) => editIssue(i, { title: `New ${i.number}` })); }, [0, 0, 2, 1], [[null, 'Broken']]],
    ['one renamed, one unsaved', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark'); }); it.DB.db.exec("DELETE FROM feedback_contacts WHERE title = 'Dark'"); editIssue(it.issues[0], { title: 'The gate is broken' }); }, [1, 1, 0, 0], [[1, 'Broken'], [2, 'Dark']]],
    ['both renamed, alike', async (it) => { await loseLinks(it.site, async () => { await titleOnly(it, 'Broken'); await titleOnly(it, 'Dark'); }); it.issues.forEach((i) => editIssue(i, { title: `New ${i.number}` })); }, [0, 0, 2, 1], [[null, 'Broken'], [null, 'Dark']]],
    ['renamed, and nothing else is known', async (it) => { await loseLinks(it.site, () => titleOnly(it, 'Broken', {})); editIssue(it.issues[0], { title: 'The gate is broken' }); }, [0, 0, 1, 1], [[null, 'Broken']]],
    // Never changed on GitHub, or from another era: it cannot be that record, so it must not get lost as a copy of it.
    ['one refused, one unsaved', async (it) => { it.site.github.answer = () => new Response('', { status: 403 }); await titleOnly(it, 'Refused'); it.site.github.answer = () => null; await titleOnly(it, 'Unsaved'); it.DB.db.exec("DELETE FROM feedback_contacts WHERE title = 'Unsaved'"); }, [1, 0, 0, 0], [[null, 'Refused'], [1, 'Unsaved']]],
    ['one refused, one unsaved, another era', async (it) => { it.site.github.answer = () => new Response('', { status: 403 }); await titleOnly(it, 'Refused'); it.site.github.answer = () => null; await titleOnly(it, 'Unsaved', elsewhere); it.DB.db.exec("DELETE FROM feedback_contacts WHERE title = 'Unsaved'"); editIssue(it.issues[0], { state: 'closed' }); }, [1, 0, 0, 0], [[null, 'Refused'], [1, 'Unsaved']]],
  ]) {
    for (const by of ['button', 'script']) {
      const it = await start();
      await scene(it);
      if (by === 'button') {
        const result = await it.sync();
        assert.deepEqual(counts(result), expected, what);
        if (expected[3]) assert.match(result.warnings[0], /^Not linked: #1.*Nothing was changed for these/, what);
      } else {
        hubInUse = it.site.github;
        it.DB.db.exec(feedbackSql(await readGitHubFeedback({ repo: PUBLIC, siteOrigins: new Set([SITE]) })));
      }
      const after = it.site.rows();
      assert.deepEqual(after.map((r) => [r.public_issue_number, r.title]), linked, `${what}, ${by}`);
      await it.sync();
      assert.deepEqual(it.site.rows(), after, `${what}, ${by}: a second sync changes nothing`);
    }
  }

  // Without words, the title decides. White space does not. Another category or another hour is another report.
  const it = await start();
  await loseLinks(it.site, async () => {
    await it.report('', { title: 'Empty A' });
    await it.report('', { title: 'Empty B' });
    await it.report('One  line\n\nand another', { title: 'Spaces' });
    await it.report('Category', { category: 'bug' });
    await it.report('Later');
  });
  editIssue(it.issues[2], { body: it.issues[2].body.replace('One  line\n\nand', 'One line \r\nand') });
  // Another category in the form, and the same one now in the title.
  editIssue(it.issues[3], { title: '[Visual] Menorah lamp direction', body: it.issues[3].body.replace('**🐞 Bug / Performance**', '**🎨 3D Visual / Realism**') });
  it.DB.db.exec("UPDATE feedback_contacts SET created_at = datetime(created_at, '-1 hour') WHERE excerpt = 'Later'");
  it.issues.reverse();
  assert.deepEqual(counts(await it.sync()), [2, 3, 0, 0]);
  assert.deepEqual(it.site.rows().map((r) => [r.public_issue_number, r.title]), [
    [1, 'Empty A'], [2, 'Empty B'], [3, 'Spaces'], [null, 'Menorah lamp direction'], [null, 'Menorah lamp direction'], [4, 'Menorah lamp direction'], [5, 'Menorah lamp direction'],
  ]);
  console.log('  PASS  a saved report is linked by its words, category and time: same titles are never swapped, and a tie is reported instead of guessed');
}

/** Codex: any "[Bug]" issue was imported, and a private note could name an issue of any repository. */
async function checkParsing() {
  const github = fakeGitHub();
  hubInUse = github;
  const read = async (repo, issues, notes) => {
    github.repos = { [repo]: issues, [PRIVATE]: notes };
    const { reports, contacts } = await readGitHubFeedback({ repo, privateRepo: PRIVATE, privateToken: 't', siteOrigins: new Set([SITE]) });
    return [reports.map((r) => r.number), [...contacts.keys()]];
  };
  const layout = '### Description\nWords\n\n### 3D Context\n- **Era:** Mishkan';
  const issues = [
    issue(1, '[Bug] Only a title', 'Plain words'), issue(2, '[Bug] Only a label', '', { labels: [{ name: 'bug' }] }), issue(3, 'Signed', `Words${FOOTER}`),
    issue(4, '[Bug] Both sections', layout), issue(5, '[Bug] New sections', layout.replace('Context', 'Context & Reproducibility')), issue(6, '[Bug] Wrong order', '### 3D Context\nx\n\n### Description\ny'),
    issue(7, '[Bug] Quoted in a line', 'The form ends with "_Sent from the in-app feedback form._" as we know'), issue(8, '[Bug] No body', null),
  ];
  assert.deepEqual((await read(PUBLIC, issues, []))[0], [3, 4, 5]);

  const from = (n, repo) => note(n, '[Contact] x', '- **Email:** `a@example.org`', linkTo(n, repo));
  const notes = [from(1, PUBLIC), from(2, PUBLIC.toLowerCase()), from(3, FORMER.toUpperCase()), from(4, 'Moriah-Studios/other'), from(5, 'shliachtx/other'), from(6, 'evil/third-beis-hamikdash-3d')];
  assert.deepEqual((await read(PUBLIC, issues, notes))[1].sort(), [1, 2, 3]);
  assert.deepEqual((await read(PUBLIC.toLowerCase(), issues, notes))[1].sort(), [1, 2, 3]);
  assert.deepEqual((await read('fork/third-beis-hamikdash-3d', issues, [...notes, from(7, 'Fork/third-beis-hamikdash-3d')]))[1], [7], 'The former name belongs to one repository only');
  for (const link of [`[#1 — x](https://evil.example/${PUBLIC}/issues/1)`, `[#1 — x](https://github.com/${PUBLIC}/pull/1)`, `[#1 — x](https://github.com/${PUBLIC}/issues/1/../../../../evil/x/issues/1)`, `#1`, `[#1 — x](https://github.com/${PUBLIC}/issues/1) and more`]) {
    assert.deepEqual((await read(PUBLIC, issues, [note(1, '[Contact] #1: x', '- **Email:** `a@example.org`', `- **Public issue:** ${link}`)]))[1], [], link);
  }
  // The category is the one that the sender chose, not what the title says now, and not what the sender wrote in the text.
  const parsed = (title, body, labels = []) => { const report = parseFeedbackIssue(issue(1, title, body, { labels: labels.map((name) => ({ name })) }), PUBLIC, new Set([SITE])); return [report.category, report.title]; };
  const torah = '**📜 Torah / Halachic Accuracy**\r\n\r\n';
  const words = `### Description\r\n**🐞 Bug / Performance**${FOOTER}`;
  assert.deepEqual(parsed('[Bug] Gate', torah + words, ['bug']), ['torah', 'Gate']);
  assert.deepEqual(parsed('[Visual] Gate', `Moved from #3.\n\n${torah}${words}`), ['torah', 'Gate']);
  assert.deepEqual(parsed('[Visual] Gate', words, ['torah-accuracy']), ['visual', 'Gate'], 'Without a badge, the title decides');
  assert.deepEqual(parsed('Gate', `**📜**\n\n${words}`, ['torah-accuracy']), ['torah', 'Gate'], 'and then the label');
  assert.deepEqual(parsed('Gate', words), ['suggestion', 'Gate']);
  console.log('  PASS  only issues that the form wrote are imported, and only private notes about an issue of this repository count');
}

/** Codex: staging read the private repository, and a setting that differed only in case sent contact details to the public one. */
async function checkPrivateRepo() {
  const attempt = async (more, host = SITE) => {
    const site = makeSite(memoryD1(), { PRIVATE_GITHUB_TOKEN: 'private-token', ALLOWED_ORIGIN: host, ...more });
    const { admin } = await sessions(site);
    site.github.repos[PRIVATE] = [...NOTES];
    const res = await site.feedback(REPORT, { host });
    assert.deepEqual([res.status, (await res.json()).ok, site.rows().length], [200, true, 1]);
    site.github.repos[PUBLIC].push(...HISTORY.filter((i) => i.number === 8 || i.number === 9));
    const result = await (await site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin, host })).json();
    assert.equal(result.ok, true);
    return { site, result, posts: site.github.calls.filter((c) => c.method === 'POST'), notes: site.github.calls.filter((c) => c.repo === PRIVATE) };
  };
  const good = await attempt({ PRIVATE_GITHUB_REPO: ` ${PRIVATE} ` });
  assert.deepEqual([good.posts.length, good.notes.length, good.result.privateMatched, good.result.warnings], [2, 2, 3, []], 'Production uses the private repository');

  for (const [host, more] of [['https://staging.mikdash.app', { ENVIRONMENT: 'staging' }], ['https://staging.mikdash.app', {}], ['https://abc-site.example.workers.dev', {}], [SITE, { ENVIRONMENT: ' Staging ' }]]) {
    for (const PRIVATE_GITHUB_REPO of [PRIVATE, undefined]) {
      const { site, result, posts, notes } = await attempt({ PRIVATE_GITHUB_REPO, ...more }, host);
      assert.deepEqual([posts.map((c) => c.repo), notes.length], [[PUBLIC], 0], `${host}: the private repository must not be used`);
      assert.equal(result.privateMatched, 0);
      assert.deepEqual(site.rows().filter((r) => [8, 9].includes(r.public_issue_number)).map((r) => r.name + r.email), ['', '']);
      assert.match(result.warnings.join(), /turned off on staging and preview sites/);
    }
  }

  for (const [GITHUB_REPO, PRIVATE_GITHUB_REPO] of [
    [PUBLIC.toLowerCase(), PUBLIC], [PUBLIC, PUBLIC.toLowerCase()], [PUBLIC, PUBLIC], [` ${PUBLIC}`, `${PUBLIC.toUpperCase()} `], [undefined, PUBLIC.toLowerCase()], ['not a repository', PUBLIC],
    [PUBLIC, `${PUBLIC}.git`], [PUBLIC, FORMER], [PUBLIC, FORMER.toUpperCase()],
  ]) {
    const { site, result, posts } = await attempt({ GITHUB_REPO, PRIVATE_GITHUB_REPO });
    const what = `${GITHUB_REPO} and ${PRIVATE_GITHUB_REPO}`;
    assert.equal(posts.length, 1, `${what}: only the public issue`);
    assert.doesNotMatch(site.github.calls.map((c) => c.raw).join(), PERSONAL, `${what}: personal details went to the public repository`);
    assert.ok(site.github.calls.every((c) => c.auth !== 'Bearer private-token'), what);
    assert.match(result.warnings.join(), /names the public repository/, what);
    assert.ok(site.errors.some((line) => line.includes('names the public repository')), `${what}: the log must say why there is no note`);
  }
  console.log('  PASS  contact details neither come from nor go to GitHub on staging, on previews, or when the "private" repository is the public one');
}

/** Codex: with a private list that broke off, reports were stored without their contact details for good. */
async function checkPrivatePages() {
  const site = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
  const { admin } = await sessions(site);
  const sync = () => site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin });
  site.github.repos[PUBLIC] = HISTORY;
  // Newest first, so the notes of the oldest reports are on the last page.
  const many = (count) => [...NOTES, ...Array.from({ length: count - NOTES.length }, (_, i) => note(100 + i, 'x', '- **Email:** `x@example.org`', linkTo(1000 + i)))];
  site.github.repos[PRIVATE] = many(250);
  const limited = (headers) => () => new Response('', { status: 403, headers });
  for (const [page, what, answer, githubStatus] of [
    [2, 'HTTP 503', () => new Response('', { status: 503 }), 503], [3, 'HTTP 503', () => new Response('', { status: 503 }), 503], [2, 'HTTP 404', () => new Response('', { status: 404 }), 404],
    [2, 'timeout', () => { throw new DOMException('timeout', 'TimeoutError'); }, 0], [2, 'broken answer', () => new Response('<html>'), 200],
    // The same loss when the first page fails for a moment.
    [1, 'HTTP 502', () => new Response('', { status: 502 }), 502], [1, 'HTTP 429', () => new Response('', { status: 429 }), 429], [1, 'timeout', () => { throw new DOMException('timeout', 'TimeoutError'); }, 0],
    [1, 'rate limit', limited({ 'X-RateLimit-Remaining': '0' }), 403], [1, 'second rate limit', limited({ 'Retry-After': '60' }), 403],
  ]) {
    site.github.answer = (call) => (call.repo === PRIVATE && call.page === page ? answer() : null);
    const res = await sync();
    assert.deepEqual([res.status, await res.json()], [502, { ok: false, error: 'private_sync_incomplete', githubStatus }], `page ${page}: ${what}`);
    assert.deepEqual(site.rows(), [], `page ${page}: ${what}: no report without its sender`);
  }
  // The script stops too.
  hubInUse = site.github;
  await assert.rejects(readGitHubFeedback({ repo: PUBLIC, privateRepo: PRIVATE, privateToken: 't', siteOrigins: new Set() }), /private contact notes could not all be read/);

  site.github.answer = () => null;
  const again = await (await sync()).json();
  assert.deepEqual([again.ok, again.imported, again.privateMatched], [true, REPORTS, NOTED]);
  assert.equal(site.rows().filter((r) => r.email).length, NOTED, 'The next sync has every sender');

  // A list that never ends is not complete either.
  site.env.DB.db.exec('DELETE FROM feedback_contacts');
  site.github.repos[PRIVATE] = many(2100);
  assert.equal((await (await sync()).json()).error, 'private_sync_incomplete');
  assert.deepEqual(site.rows(), []);
  console.log('  PASS  a private list that breaks off changes nothing, and the next sync imports every report with its sender');
}

async function checkRoundTrip() {
  // The issue that the form writes must read back as the record that the form saved.
  const site = makeSite(memoryD1());
  const { admin } = await sessions(site);
  const sync = async () => (await site.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: admin })).json();
  const { name, email, consoleLogs, screenshot, ...plain } = REPORT;
  const reports = [
    { ...plain, details: 'a < b & c, &lt; and &amp;lt; stay\n\n![x](y) @someone\n---\n### Device & Version\nmine', torahSource: 'Rashi [see] \\ there' },
    { ...plain, category: 'bug', title: '[Bug] in brackets', details: '', torahSource: '', context: { ...REPORT.context, era: '', shareUrl: `${SITE}/?a=(1)&b=[2]` } },
    { ...plain, category: 'suggestion', title: 'No context', torahSource: '', context: {} },
  ];
  for (const report of reports) assert.equal((await site.feedback(report)).status, 200);
  const saved = site.rows();
  assert.deepEqual((({ imported, updated, skipped }) => [imported, updated, skipped])(await sync()), [0, 0, 3], 'Reports from the form are already in the portal');
  site.env.DB.db.exec('DELETE FROM feedback_contacts');
  assert.equal((await sync()).imported, 3);
  const words = (rows) => rows.map((r) => [r.public_issue_number, r.public_issue_url, r.category, r.title, r.excerpt, r.era, r.source_id, r.status]);
  assert.deepEqual(words(site.rows()), words(saved));

  // The same with many odd texts, built from the characters and lines that mean something in Markdown or in the layout itself.
  const parts = ['`', '``', '\\', '[', ']', '![', '!\\[', '@', '@\u200B', '&', '&amp;', '&lt;', '&#64;', '<b>', '#', '### 3D Context', '\n### 3D Context\n', '\n### Torah Source (Mareh Makom)\n', '\n### Device & Version \n', '\n---\n', '\n_Sent from the in-app feedback form._\n',
    '\n\n', '\u00A0\n', '\u3000', "'", '"', '(', ')', '](', '%28', '*', '_', ' ', '\t', 'word', 'שלום', '🕎', '- **Era:** ', 'Torah source: '];
  let seed = 7;
  const pick = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  const odd = (id) => `${Array.from({ length: pick(9) }, () => parts[pick(parts.length)]).join('')}${id ?? ''}${Array.from({ length: pick(4) }, () => parts[pick(parts.length)]).join('')}`;
  const long = 'x[@<`&amp;'.repeat(40);
  const fuzz = makeSite(memoryD1());
  const { admin: owner } = await sessions(fuzz);
  const sent = [
    { ...REPORT, details: 'Source with `code`', torahSource: 'Rambam `Beis HaBechirah` 1:5' }, { ...REPORT, details: 'Long source', torahSource: long }, { ...REPORT, details: '', torahSource: '### 3D Context', context: {} },
    ...Array.from({ length: 300 }, (_, i) => ({
      ...plain, category: ['torah', 'visual', 'bug', 'suggestion'][i % 4], title: `Title ${i} ${odd()}`, details: odd(`report ${i}`), torahSource: i % 3 ? odd() : '',
      context: i % 5 ? { era: i % 2 ? odd() : '', eraId: i % 7 ? [...odd()].slice(0, 30).join('') : '', sourceTitle: odd(), sourceId: 'menorah', shareUrl: `${SITE}/?at=${odd()}`, pageUrl: i % 3 ? `${SITE}/?q=${odd()}#${odd()}` : '' } : {},
    })),
  ].map((report) => ({ ...report, screenshot: undefined }));
  await loseLinks(fuzz, async () => { for (const report of sent) assert.equal((await fuzz.feedback(report)).status, 200, JSON.stringify(report)); });
  const before = fuzz.rows();
  const issues = fuzz.github.repos[PUBLIC];
  // Every issue belongs to the record that was saved with it, and says the same.
  const plainText = (value) => !/@\u200B|!\\\[|\\###/.test(value);
  issues.forEach((filed, i) => {
    const back = parseFeedbackIssue(filed, PUBLIC, new Set([SITE]));
    assert.deepEqual([back.title, back.category, back.era, back.sourceId, back.pageUrl, back.edited], [before[i].title, before[i].category, before[i].era, before[i].source_id, before[i].page_url, false], JSON.stringify(sent[i]));
    if (plainText(before[i].excerpt)) assert.equal(back.excerpt, before[i].excerpt, JSON.stringify(sent[i]));
  });
  assert.ok(before.filter((r) => plainText(r.excerpt)).length > 150);
  const relinked = await (await fuzz.send('/api/admin/feedback/sync-github', { method: 'POST', cookie: owner })).json();
  assert.deepEqual([relinked.imported, relinked.updated, relinked.warnings], [0, sent.length, []], 'Every lost link is found again, and nothing is added');
  assert.deepEqual(fuzz.rows().map((r) => r.public_issue_number), issues.map((i) => i.number));

  // GitHub took the issue, but the answer or the link was lost. The sync links the record and does not add another.
  for (const [what, answer, fail] of [
    ['answer lost', async (call) => { if (call.method === 'POST') { site.github.answer = () => null; await site.github.fetch(`https://api.github.com/repos/${call.repo}/issues`, { method: 'POST', headers: { 'User-Agent': 'x' }, body: call.raw }); throw new TypeError('connection reset'); } return null; }, () => false],
    ['link not written', () => null, (sql) => /SET public_issue_number = \?,/.test(sql)],
  ]) {
    site.github.answer = answer;
    site.env.DB.fail = fail;
    const count = site.rows().length;
    assert.equal((await site.feedback({ ...REPORT, title: `Lost: ${what}` })).status, 200, what);
    site.env.DB.fail = () => false;
    site.github.answer = () => null;
    assert.equal(site.rows().at(-1).public_issue_number, null, what);
    const result = await sync();
    assert.deepEqual([result.imported, result.updated], [0, 1], what);
    const row = site.rows().at(-1);
    assert.equal(site.rows().length, count + 1, what);
    assert.deepEqual([row.title, row.email, row.public_issue_number], [`Lost: ${what}`, 'sender@example.org', site.github.repos[PUBLIC].at(-1).number], what);
  }
  console.log('  PASS  an issue from the form reads back as the same record, and a lost link is repaired without a second record');
}

// ---- 6. The script ----

async function checkScript({ site, sync }) {
  hubInUse = site.github;
  const found = await readGitHubFeedback({
    repo: PUBLIC, token: 'public-token', privateRepo: PRIVATE, privateToken: 'private-token', siteOrigins: new Set([SITE, 'https://mikdash.farbreng.org']),
  });
  const quoted = { ...found, reports: found.reports.map((r) => (r.number === 1 ? { ...r, title: "It's ?1; DROP TABLE users; --" } : r)) };
  const DB = memoryD1();
  const rows = () => DB.db.prepare('SELECT * FROM feedback_contacts ORDER BY id').all().map((row) => ({ ...row }));
  DB.db.exec(feedbackSql(quoted));
  const once = rows();
  assert.equal(once[0].title, "It's ?1; DROP TABLE users; --");
  DB.db.exec("UPDATE feedback_contacts SET status = 'replied'");
  DB.db.exec(feedbackSql(quoted));
  assert.deepEqual(rows(), once.map((row) => ({ ...row, status: 'replied' })), 'The SQL can run again');
  site.env.DB.db.exec('DELETE FROM feedback_contacts; DELETE FROM sqlite_sequence');
  await sync();
  assert.deepEqual(once.slice(1), site.rows().slice(1), 'The script and the button must agree');
  const summary = feedbackSummary(found);
  assert.match(summary, /6 feedback issues, 4 with contact details/);
  assert.doesNotMatch(summary, /@|Invented/, 'The summary shows no contact details');

  // The file can hold names and addresses, so nobody else may read it, also when it was there before. The mode comes before the content.
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-sql-'));
  const mode = (file) => (fs.statSync(file).mode & 0o777).toString(8);
  const { writeFileSync } = fs;
  const umask = process.umask(0);
  try {
    const [old, fresh] = ['old.sql', 'fresh.sql'].map((name) => path.join(folder, name));
    writeFileSync(old, 'x'.repeat(100));
    fs.chmodSync(old, 0o644);
    assert.equal(mode(old), '644');
    for (const file of [old, fresh]) {
      const atWrite = [];
      fs.writeFileSync = (...args) => { atWrite.push(mode(file), fs.statSync(file).size); return writeFileSync(...args); };
      writePrivateFile(file, 'SELECT 1;\n');
      fs.writeFileSync = writeFileSync;
      assert.deepEqual([atWrite, mode(file), fs.readFileSync(file, 'utf8')], [['600', 0], '600', 'SELECT 1;\n'], file);
    }
  } finally {
    fs.writeFileSync = writeFileSync;
    process.umask(umask);
    fs.rmSync(folder, { recursive: true });
  }
  console.log('  PASS  the script writes SQL that can run twice, gives the same records as the button, and only its owner can read the file');
}

// ---- 7. The button ----

async function checkButton() {
  const { syncErrorText } = await vite.ssrLoadModule('/src/admin/format.ts');
  assert.match(syncErrorText({ ok: false, error: 'github_unavailable', githubStatus: 503 }, 502), /from GitHub \(HTTP 503\)\. Nothing was changed/);
  assert.match(syncErrorText({ ok: false, error: 'private_sync_incomplete', githubStatus: 0 }, 502), /private contact details.*\(no answer\)\. Nothing was changed.*Try again later/);
  assert.match(syncErrorText(null, 500), /\(HTTP 500\)/);

  // Members of the DOM that the small stand-in does not have.
  const { get } = Object.getOwnPropertyDescriptor(MiniElement.prototype, 'tabIndex');
  Object.defineProperty(MiniElement.prototype, 'tabIndex', { configurable: true, get, set(value) { this.setAttribute('tabindex', value); } });
  const shown = [];
  MiniElement.prototype.scrollIntoView = function scrollIntoView(options) { shown.push([this.textContent, options]); };
  const dom = createMiniDom({ url: `${SITE}/admin?tab=feedback` });
  const { document } = dom;
  const root = document.createElement('div');
  root.setAttribute('id', 'admin-root');
  document.body.append(root);
  document.getElementById = (id) => (id === 'admin-root' ? root : null);
  document.createTextNode = (words) => words;
  let answers = [];
  const calls = [];
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((done) => setImmediate(done)); };
  const fetchPage = async (url, init = {}) => {
    calls.push(`${init.method ?? 'GET'} ${url.split('?')[0]}`);
    if (url.endsWith('/sync-github')) return answers.shift()();
    return Response.json({ ok: true, adminEmail: 'owner@example.com', stats: { total: 5, open: 1, replied: 0, archived: 4, withEmail: 2, signedIn: 0 }, totalMatching: 0, items: [], users: [] });
  };
  await withGlobals({ ...dom.globals, fetch: fetchPage }, async () => {
    await vite.ssrLoadModule('/src/admin/main.ts?button');
    await settle();
    const all = root.querySelectorAll('.adm-actions button');
    const button = all.find((b) => b.textContent === 'Sync GitHub');
    assert.ok(button, 'The Feedback toolbar needs the button');
    const banner = () => root.querySelector('#adm-panel-feedback .adm-banner');
    const press = async (answer) => { answers = [answer]; calls.length = 0; shown.length = 0; button.click(); await settle(); };
    const inView = () => assert.deepEqual(shown, [[banner().textContent, { block: 'nearest' }]], 'The final message must be scrolled into view, once');

    let release;
    await press(() => new Promise((done) => { release = done; }));
    assert.deepEqual([button.getAttribute('aria-disabled'), button.textContent], ['true', 'Syncing…']);
    button.click();
    await settle();
    assert.deepEqual(calls, ['POST /api/admin/feedback/sync-github'], 'One sync at a time');
    release(Response.json({ ok: true, imported: 7, updated: 1, skipped: 2, total: 10, privateMatched: 3, warnings: [] }));
    await settle();
    assert.equal(button.hasAttribute('aria-disabled'), false);
    assert.equal(button.textContent, 'Sync GitHub');
    assert.equal(banner().textContent, 'Synced GitHub feedback: 7 imported, 1 updated, 2 already in portal.');
    assert.ok(banner().classList.contains('is-ok'));
    inView();
    assert.equal(calls.at(-1), 'GET /api/admin/feedback', 'The list and its counts are loaded again');

    await press(() => Response.json({ ok: true, imported: 0, updated: 0, skipped: 10, warnings: ['GitHub refused GITHUB_TOKEN (HTTP 403).'] }));
    assert.match(banner().textContent, /0 imported, 0 updated, 10 already in portal\. GitHub refused/);
    assert.equal(banner().classList.contains('is-ok'), false, 'A warning must not look like plain success');
    inView();

    for (const [answer, words] of [
      [() => Response.json({ ok: false, error: 'github_unavailable', githubStatus: 0 }, { status: 502 }), /no answer/],
      [() => { throw new TypeError('offline'); }, /network error/],
    ]) {
      await press(answer);
      assert.match(banner().textContent, words);
      assert.equal(banner().getAttribute('role'), 'alert');
      inView();
      assert.equal(button.hasAttribute('aria-disabled'), false, 'The button works again after an error');
    }
  });
  console.log('  PASS  the Sync GitHub button: one request at a time, the counts, warnings and errors in words, and a fresh list');
}

console.log('Feedback: D1 first, and the GitHub sync');
try {
  // The Worker counts its requests in the cache of the edge.
  await withGlobals({
    caches: { default: { match: async () => undefined, put: async () => {} } },
    fetch: noNetwork,
    console: { ...console, error: (...parts) => logInUse.push(parts.map(String).join(' ')) },
  }, async () => {
    await checkGitHubDown();
    await checkSlow();
    await checkLinked();
    await checkD1Down();
    await checkRecipients();
    const synced = await checkSync();
    await checkSyncTrouble(synced);
    await checkErasure();
    await checkErasedForever();
    await checkSessionWithoutD1();
    await checkNoSuppression();
    await checkAccountIds();
    await checkOlderCookies();
    await checkDraftOfErasedList();
    await checkAddresses();
    await checkMatching();
    await checkParsing();
    await checkPrivateRepo();
    await checkPrivatePages();
    await checkRoundTrip();
    await checkScript(synced);
  });
  await checkButton();
  console.log('ALL PASS');
} finally {
  await vite.close();
}

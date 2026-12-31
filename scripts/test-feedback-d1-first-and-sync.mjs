/**
 * Feedback that no trouble at GitHub can lose, the emails about it, and the sync that brings older GitHub issues into `/admin`.
 *
 * It runs the real Worker on an in-memory SQLite database with the real migrations. GitHub is a stand-in that keeps issues, so
 * that a test can also send a report through the form and read the same issue back. All names and addresses are invented.
 *
 * Run: node scripts/test-feedback-d1-first-and-sync.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { feedbackSql, feedbackSummary } from './backfill-github-feedback.mjs';
import { createMiniDom, MiniElement } from './lib/miniDom.mjs';
import { withGlobals } from './test-native-app.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = 'Moriah-Studios/third-beis-hamikdash-3d';
const PRIVATE = 'example-owner/feedback-private';
const SITE = 'https://mikdash.app';
const PASSWORD = 'Mikdash#Pass!2026';

const vite = await createServer({
  configFile: false, root: ROOT, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
});
const { default: worker } = await vite.ssrLoadModule('/worker/index.ts');
const { readGitHubFeedback } = await vite.ssrLoadModule('/worker/feedbackGithub.ts');

// ---- Stand-ins ----

/** D1 over SQLite. `fail(sql)` returning true makes that query fail, as an outage does. */
function memoryD1(migrations = () => true) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const file of fs.readdirSync(path.join(ROOT, 'migrations')).filter((name) => name.endsWith('.sql')).sort()) {
    if (migrations(file)) db.exec(fs.readFileSync(path.join(ROOT, 'migrations', file), 'utf8'));
  }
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

/** GitHub with a list of issues per repository. `answer(request)` may return a Response, or throw, to replace the normal answer. */
function fakeGitHub() {
  const hub = { repos: { [PUBLIC]: [], [PRIVATE]: [] }, calls: [], answer: () => null };
  hub.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    assert.equal(url.host, 'api.github.com', `Unexpected request to ${url}`);
    const repo = /^\/repos\/([^/]+\/[^/]+)\/issues$/.exec(url.pathname)[1];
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
    const issue = { ...call.body, number, state: 'open', html_url: `https://github.com/${repo}/issues/${number}`, created_at: new Date().toISOString(), labels: call.body.labels.map((name) => ({ name })) };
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
  const send = (route, { method = 'GET', body, cookie = '', origin = SITE } = {}) => {
    hubInUse = github;
    logInUse = errors;
    return worker.fetch(new Request(SITE + route, {
      method,
      headers: { ...(origin ? { Origin: origin } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), 'CF-Connecting-IP': nextIp(), Cookie: cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env);
  };
  const rows = () => DB.db.prepare('SELECT * FROM feedback_contacts ORDER BY id').all().map((row) => ({ ...row }));
  return { env, github, emails, errors, send, rows, feedback: (body) => send('/api/feedback', { method: 'POST', body }) };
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

  // GitHub that never answers: the Worker must reply before the form gives up, or the visitor sends a saved report again.
  const seconds = (file, name) => Number(new RegExp(`const ${name} = ([\\d_]+)`).exec(fs.readFileSync(path.join(ROOT, file), 'utf8'))[1].replaceAll('_', '')) / 1000;
  const [perIssue, form] = [seconds('worker/index.ts', 'GITHUB_TIMEOUT_MS'), seconds('src/ui/feedbackModal.ts', 'SEND_TIMEOUT_MS')];
  assert.ok(2 * perIssue + 3 <= form, `${perIssue} s for each of two issues, and ${form} s in the form`);
  const hanging = makeSite(memoryD1(), { PRIVATE_GITHUB_REPO: PRIVATE });
  const waits = [];
  hanging.github.answer = ({ signal }) => { throw signal.reason; };
  const expired = AbortSignal.abort(new Error('timeout'));
  await withGlobals({ AbortSignal: { timeout: (ms) => { waits.push(ms); return expired; } } }, async () => {
    assert.equal((await hanging.feedback(REPORT)).status, 200);
  });
  assert.deepEqual(waits, [perIssue * 1000, perIssue * 1000], 'Both requests need the limit');
  assert.deepEqual([hanging.rows().length, hanging.emails.length], [1, 1]);

  // No token at all: D1 alone is enough.
  const noToken = makeSite(memoryD1(), { GITHUB_TOKEN: undefined });
  assert.equal((await noToken.feedback(REPORT)).status, 200);
  assert.deepEqual([noToken.rows().length, noToken.github.calls.length, noToken.emails.length], [1, 0, 1]);
  assert.doesNotMatch(noToken.emails[0].text, /Note:/, 'Nothing failed: this site does not use GitHub');
  console.log('  PASS  GitHub answers 403 or 502, or not at all: the report is in D1 first, the email goes out, the visitor sees success');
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
const linkTo = (n) => `- **Public issue:** [#${n} — Title](https://github.com/former-owner/third-beis-hamikdash-3d/issues/${n})`;
const NOTES = [
  note(1, '[Contact] #9: Renamed', '- **Name:** Invented \\[Nine\\]\n- **Email:** nine@example.org', linkTo(9), linkTo(1)),
  note(2, '[Contact] #8: Chidon', '- **Email:** `eight@example.org`', linkTo(8)),
  note(4, '[Contact] #10: Hostile link', '- **Name:** Invented Ten\n- **Email:** `ten@example.org`', linkTo(10)),
  note(5, '[Contact] #11: The entrance', '- **Email:** `eleven@example.org`', linkTo(11)),
  // The form could not file this one, so "#2:" in the title is what the sender typed.
  note(3, '[Contact] #2: not mine', '- **Name:** Impostor\n- **Email:** `impostor@example.org`', '- **Title:** #2: not mine'),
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
  const personal = (rows) => rows.flatMap((r) => [r.user_id, r.name, r.email, r.account_email]).filter(Boolean);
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
  console.log('  PASS  the script writes SQL that can run twice and gives the same records as the button');
}

// ---- 7. The button ----

async function checkButton() {
  const { syncErrorText } = await vite.ssrLoadModule('/src/admin/format.ts');
  assert.match(syncErrorText({ ok: false, error: 'github_unavailable', githubStatus: 503 }, 502), /from GitHub \(HTTP 503\)\. Nothing was changed/);
  assert.match(syncErrorText(null, 500), /\(HTTP 500\)/);

  // Members of the DOM that the small stand-in does not have.
  const { get } = Object.getOwnPropertyDescriptor(MiniElement.prototype, 'tabIndex');
  Object.defineProperty(MiniElement.prototype, 'tabIndex', { configurable: true, get, set(value) { this.setAttribute('tabindex', value); } });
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
    const press = async (answer) => { answers = [answer]; calls.length = 0; button.click(); await settle(); };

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
    assert.equal(calls.at(-1), 'GET /api/admin/feedback', 'The list and its counts are loaded again');

    await press(() => Response.json({ ok: true, imported: 0, updated: 0, skipped: 10, warnings: ['GitHub refused GITHUB_TOKEN (HTTP 403).'] }));
    assert.match(banner().textContent, /0 imported, 0 updated, 10 already in portal\. GitHub refused/);
    assert.equal(banner().classList.contains('is-ok'), false, 'A warning must not look like plain success');

    for (const [answer, words] of [
      [() => Response.json({ ok: false, error: 'github_unavailable', githubStatus: 0 }, { status: 502 }), /no answer/],
      [() => { throw new TypeError('offline'); }, /network error/],
    ]) {
      await press(answer);
      assert.match(banner().textContent, words);
      assert.equal(banner().getAttribute('role'), 'alert');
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
    await checkLinked();
    await checkD1Down();
    await checkRecipients();
    const synced = await checkSync();
    await checkSyncTrouble(synced);
    await checkErasure();
    await checkRoundTrip();
    await checkScript(synced);
  });
  await checkButton();
  console.log('ALL PASS');
} finally {
  await vite.close();
}

/** Run with node scripts/test-visitor-analytics.mjs. Add --playwright after building dist to exercise real chunk filtering. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'vite';
import { withGlobals } from './test-native-app.mjs';

const site = 'https://mikdash.app';
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const db = new DatabaseSync(':memory:');
const migration = fs.readFileSync('migrations/0011_visitor_analytics.sql', 'utf8');
const day = n => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);

function d1() {
  return {
    prepare(sql) {
      let args = [];
      const statement = () => db.prepare(sql);
      return {
        bind(...values) { args = values; return this; },
        async first() { return statement().get(...args) ?? null; },
        all() { return { results: statement().all(...args), success: true, meta: {} }; },
        async run() { const meta = statement().run(...args); return { results: [], success: true, meta }; },
      };
    },
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const result = statements.map(s => s.all());
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async exec(sql) { db.exec(sql); },
  };
}

async function testWorker() {
  const { default: worker } = await vite.ssrLoadModule('/worker/index.ts');
  const { metricKey, analyticsRows } = await vite.ssrLoadModule('/worker/visitorAnalytics.ts');
  const { PASSPORT_KEILIM_IDS } = await vite.ssrLoadModule('/src/data/progressStore.ts');
  const { FESTIVAL_IDS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { SEQUENCE_IDS } = await vite.ssrLoadModule('/src/data/sequencesMeta.ts');
  const { SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  for (const [kind, keys] of Object.entries({
    vessel: PASSPORT_KEILIM_IDS, avodah: [...SEQUENCE_IDS, ...FESTIVAL_IDS], shittah_preset: SHITTAH_PRESETS.map(p => p.id),
  })) for (const key of keys) assert.equal(metricKey(kind, key), key, kind + ' ' + key);
  for (const host of ['123school.org', '3d.example.edu', 'xn--bcher-kva.de', 'museum.xn--p1ai']) {
    assert.equal(metricKey('referrer', host), host.split('.').slice(-2).join('.'));
  }
  for (const host of ['school.local', 'school.internal', 'a.b.localhost', 'school.lan', 'home.arpa', 'school.home.arpa.',
    'staff.school.corp', 'school.home', 'SCHOOL.LOCALDOMAIN.', 'school.intranet', 'school.test', 'school.onion',
    'localhost', '127.0.0.1', '[::1]', 'bad--token.example', '192.168.99.1', 'www.mikdash.app']) {
    assert.equal(metricKey('referrer', host), '', host);
  }

  for (const file of fs.readdirSync('migrations').filter(name => name.endsWith('.sql') && name < '0011').sort()) {
    db.exec(fs.readFileSync('migrations/' + file, 'utf8'));
  }
  const env = { DB: d1(), SESSION_SECRET: 'a'.repeat(48), REVIEW_ADMIN_EMAILS: '' };
  const request = (path, init) => worker.fetch(new Request(site + path, init), env);
  const headers = { 'Content-Type': 'application/json', Origin: site };
  async function post(data, extra = {}, country = 'IL', context) {
    const req = new Request(site + '/api/t', {
      method: 'POST', headers: { ...headers, ...extra, 'CF-Connecting-IP': '192.0.2.7', 'User-Agent': 'private-browser' },
      body: typeof data === 'string' ? data : JSON.stringify(data),
    });
    Object.defineProperty(req, 'cf', { value: { country } });
    const response = await worker.fetch(req, env, context);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(await response.text(), '');
  }
  const visit = { kind: 'visit' };
  await post([visit], { Origin: 'https://untrusted.example' });
  await post([visit], { 'Sec-Fetch-Site': 'cross-site' });
  await post([visit], { 'Sec-Fetch-Site': 'same-site' });
  await post([visit], { Origin: 'null' });
  const noOrigin = () => new Request(site + '/api/t', { method: 'POST', body: JSON.stringify([visit]) });
  assert.equal((await worker.fetch(noOrigin(), env)).status, 204);
  await post([visit], { DNT: '1' });
  await post([visit], { 'Content-Type': 'text/html' });
  await post(Array(26).fill(visit));
  await post(JSON.stringify({ events: [visit], padding: 'א'.repeat(2050) }));
  await post('not JSON');
  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='analytics_daily'").get(), undefined);
  // Sec-GPC ("do not sell/share personal data", sent by Brave by default) must be counted on our cookieless aggregate endpoint.
  await post([{ kind: 'landing' }], { 'Sec-GPC': '1' });
  assert.equal(db.prepare("SELECT count FROM analytics_daily WHERE kind='landing' AND key='all'").get()?.count, 1);

  const points = [];
  env.ANALYTICS = { writeDataPoint: point => points.push(point) };
  const pending = [];
  await post({ events: [
    visit, { kind: 'landing' }, { kind: 'enter' }, { kind: 'session' }, { kind: 'lang', key: ' HE ' }, { kind: 'country', key: 'us' },
    { kind: 'hour', key: '99' },
    { kind: 'boot_ms', ms: -5 }, { kind: 'boot_ms', ms: 1100 }, { kind: 'boot_ms', ms: 1300 },
    { kind: 'boot_bucket', key: 'lt_2s' }, { kind: 'boot_bucket', key: '20s_plus' },
    { kind: 'stay', key: '1_5m' }, { kind: 'stay', key: '5m_plus' },
    { kind: 'boot_err', key: 'sensitive error' }, { kind: 'webgl_lost' }, { kind: 'era', key: 'mishkan' },
    { kind: 'story_start', key: 'mishkan_betzalel' }, { kind: 'playthrough_step', key: 'oleh_regel_pesach:2' },
    { kind: 'referrer', key: ' WWW.Example.org ' }, { kind: 'utm', key: 'newsletter/email/winter' },
    { kind: 'search_zero', key: ' Temple  Ark ' }, { kind: 'foo', key: 'bar' }, { kind: 'constructor', key: 'attack' },
    { kind: 'search_zero', key: 'private@example.com' },
  ], context: { device: 'phone', tier: 'medium', renderer: 'webgpu', lang: 'alice@example.org' } },
  { 'Content-Type': 'text/plain;charset=UTF-8', 'Sec-Fetch-Site': 'same-origin' }, 'IL', { waitUntil: p => pending.push(p) });
  await post({ events: [
    { kind: 'search_zero', key: '123 Fake St' },
    { kind: 'utm', key: 'Bearer eyJ0eXAiOiJKV1QiLCJ' }, { kind: 'referrer', key: '192.0.2.1' },
    { kind: 'referrer', key: 'a'.repeat(64) + '.com' }, { kind: 'source', key: 'alice' },
    { kind: 'search_zero', key: 'salt\u0000token' }, { kind: 'mode', key: 'mailto:user@example.org' },
  ] }, { 'Content-Type': 'text/plain;charset=UTF-8', 'Sec-Fetch-Site': 'same-origin' }, 'IL');
  assert.equal(pending.length, 1);
  await Promise.all(pending);
  assert.deepEqual(points.find(p => p.indexes[0] === 'boot_ms'), {
    indexes: ['boot_ms'], blobs: ['boot_ms', 'all'], doubles: [1, 1100],
  });
  assert.ok(points.every(p => p.blobs.length === 2 && p.doubles.length === 2 && p.indexes.length === 1));
  // Verify wrangler.jsonc wires production and isolated preview Workers Analytics Engine datasets.
  const wranglerCfg = JSON.parse(fs.readFileSync('wrangler.jsonc', 'utf8'));
  const prodAe = wranglerCfg.analytics_engine_datasets?.find(d => d.binding === 'ANALYTICS');
  const prevAe = wranglerCfg.previews?.analytics_engine_datasets?.find(d => d.binding === 'ANALYTICS');
  assert.equal(prodAe?.dataset, 'mikdash_analytics', 'wrangler.jsonc production ANALYTICS dataset');
  assert.equal(prevAe?.dataset, 'mikdash_analytics_preview', 'wrangler.jsonc preview ANALYTICS dataset');
  assert.notEqual(prodAe.dataset, prevAe.dataset, 'preview Analytics Engine dataset must be isolated from production');
  delete env.ANALYTICS;
  const rows = () => db.prepare('SELECT * FROM analytics_daily ORDER BY kind,key').all();
  assert.doesNotMatch(JSON.stringify([rows(), points]), /@|192\.0|private|token|salt|Bearer|eyJ|alice|Fake|attack|foo|sensitive/i);
  assert.ok(rows().every(row => row.key.length <= 64));
  assert.deepEqual(rows().filter(r => r.kind === 'country').map(r => r.key), ['il']);
  assert.ok(rows().some(r => r.key === 'example.org'));
  assert.ok(rows().some(r => r.key === 'temple ark'));
  db.exec(migration);
  db.exec(migration);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name='idx_analytics_daily_day_kind'").get());
  const raw = JSON.stringify([visit, visit, { kind: 'session' }, { kind: 'session' }, { kind: 'boot_ms', ms: 600 },
    { kind: 'shittah_toggle', key: 'keveshDirection' }, { kind: 'shittah_toggle', key: 'keveshDirection' }]);
  const sameOrigin = noOrigin();
  sameOrigin.headers.set('Sec-Fetch-Site', 'same-origin');
  await worker.fetch(sameOrigin, env);
  await post(raw.padEnd(4096), {}, 'XK');
  await post(raw.padEnd(4097));

  const terms = ['ark','temple','menorah','gold','altar','templemount','red','heifer','temples','incense','walk','map','steps','tunnel','priest','priests'];
  for (const [kind, key] of Object.entries({
    referrer: i => 'school' + i + '.org',
    utm: i => 'google/email/' + (2000 + Math.floor(i / 10)) + '-' + (2000 + i % 10),
    search_zero: i => terms[Math.floor(i / 16)] + ' ' + terms[i % 16],
  })) {
    const batch = Array.from({ length: 225 }, (_, i) => ({ kind, key: key(i) }));
    for (let i = 0; i < batch.length; i += 25) await post(batch.slice(i, i + 25));
    const items = rows().filter(item => item.kind === kind);
    assert.equal(items.length, 200, kind);
    assert.ok(items.some(r => r.key === 'other' && r.count > 1));
    const first = items.find(r => r.key !== 'other');
    await post([{ kind, key: first.key }]);
    assert.equal(rows().find(r => r.kind === kind && r.key === first.key).count, first.count + 1);
  }

  const admin = (suffix, cookie) => request('/api/admin/analytics' + suffix, { headers: cookie ? { Cookie: cookie } : {} });
  const signIn = async (route, email) => {
    const res = await request('/auth/' + route, { method: 'POST', headers, body: JSON.stringify({
      email, name: 'Example', password: 'Test-Password#188', emailConsent: true,
    }) });
    assert.ok(res.ok, 'test sign-in ' + res.status);
    return res.headers.getSetCookie().find(c => c.startsWith('__Host-mikdash_session=')).split(';')[0];
  };
  const guest = await signIn('register', 'guest@example.org');
  for (const path of ['', '/export.csv']) {
    assert.equal((await admin(path)).status, 401);
    assert.equal((await admin(path, guest)).status, 403);
  }
  await signIn('register', 'owner@example.org');
  db.exec("UPDATE users SET email_verified=1, role='admin' WHERE email='owner@example.org'");
  env.REVIEW_ADMIN_EMAILS = 'owner@example.org';
  const owner = await signIn('login', 'owner@example.org');
  const insert = db.prepare('INSERT INTO analytics_daily VALUES (?,?,?,?,?)');
  insert.run(day(1), 'boot_ms', 'all', 1, 2000);
  insert.run(day(7), 'visit', 'all', 200, 0);
  insert.run(day(0), 'search_zero', '=1+2', 1, 0);
  const res = await admin('?days=7', owner);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Cache-Control'), /no-store/);
  const json = await res.json();
  assert.equal(json.daily.length, 7);
  assert.deepEqual(json.daily.at(-1), {
    day: day(0), landings: 2, visits: 3, enters: 1, sessions: 2, bootSamples: 2, bootMsAvg: 850, bootErrors: 1, webglLost: 1,
  });
  assert.equal(json.hourly.length, 24);
  assert.equal(json.hourly.reduce((n, h) => n + h.count, 0), 3, 'server-derived UTC hourly visits match total visits');
  assert.deepEqual(json.bootBuckets, [{ key: 'lt_2s', count: 1 }]);
  assert.deepEqual(json.stayBuckets, [{ key: '1_5m', count: 1 }]);
  assert.equal(json.bootMsAvg, 1233, 'load time is weighted by samples, not days');
  assert.deepEqual(json.countries, [{ key: 'il', count: 1 }, { key: 'xk', count: 1 }]);
  assert.deepEqual(json.shittahToggles, [{ key: 'keveshDirection', count: 2 }]);
  assert.deepEqual(json.eras, [{ key: 'mishkan', count: 1 }]);
  assert.deepEqual(json.languages, [{ key: 'he', count: 1 }]);
  assert.deepEqual(json.storiesStarted, [{ key: 'mishkan_betzalel', count: 1 }]);
  assert.equal(json.referrers[0].key, 'other');
  assert.equal((await admin('?days=999', owner)).status, 400);
  assert.equal((await (await admin('?days=1', owner)).json()).daily.length, 1);
  assert.equal((await (await admin('?days=90', owner)).json()).daily.length, 90);
  const csv = await admin('/export.csv?days=30', owner);
  assert.match(csv.headers.get('Cache-Control'), /no-store/);
  assert.match(csv.headers.get('Content-Disposition'), /attachment;.*30d.csv/);
  const text = await csv.text();
  assert.match(text, /search_zero,'=1\+2,1,0/);
  assert.match(text, /boot_ms,all,2,1700/);

  // Simulate a fresh isolate at the start of the next UTC day.
  db.prepare('UPDATE analytics_daily SET day=? WHERE day=?').run(day(2), day(0));
  insert.run(day(366), 'visit', 'all', 100, 0);
  env.DB = d1();
  await post([visit], {}, 'ZZ');
  assert.ok(!rows().some(row => row.key === 'zz'));
  assert.ok(!rows().some(row => row.day === day(366)));
  const original = Date.now;
  const fixed = original();
  try {
    Date.now = () => fixed;
    for (let i = 0; i < 140; i++) await post([visit]);
    assert.ok(rows().find(r => r.day === day(0) && r.kind === 'visit').count <= 121, 'per-isolate burst bound');
  } finally { Date.now = original; }

  // Model a full year with all summary counters, device/renderer splits, old
  // aggregates, and a burst of 64-character keys. Count both indexes as well.
  db.exec('DELETE FROM analytics_daily');
  const size = () => db.prepare('SELECT page_size * (page_count - freelist_count) AS bytes FROM pragma_page_size(), pragma_page_count(), pragma_freelist_count()').get().bytes;
  const baseline = size();
  const structured = {
    country: 'il', lang: 'en', tier: 'high', era: 'mishkan', story_start: 'mishkan_betzalel', story_done: 'mishkan_betzalel',
    playthrough_start: 'oleh_regel_pesach', playthrough_step: 'oleh_regel_pesach:1', playthrough_done: 'oleh_regel_pesach',
    avodah: 'tamid', vessel: 'menorah', shittah_preset: 'rashi_middos', shittah_toggle: 'keveshdirection', source: 'aron', mode: 'walk',
  };
  db.exec('BEGIN');
  for (let i = 364; i > 0; i--) {
    const date = day(i);
    for (const kind of ['visit', 'session', 'boot_err', 'webgl_lost', 'boot_ms']) insert.run(date, kind, 'all', 100, 0);
    for (const [kind, key] of Object.entries(structured)) insert.run(date, kind, key, 100, 0);
    for (const kind of ['referrer', 'utm', 'search_zero']) insert.run(date, kind, 'other', 100, 0);
    for (const key of ['phone', 'tablet', 'desktop']) insert.run(date, 'device', key, 100, 0);
    for (const key of ['webgl2', 'webgpu', 'blood']) insert.run(date, 'renderer', key, 100, 0);
    if (i <= 50) for (let k = 0; k < 199; k++) insert.run(date, 'utm', String(k).padStart(64, 'x'), 1, 0);
  }
  db.exec('COMMIT');
  const year = await analyticsRows(d1(), 90);
  assert.equal(year.rows.find(r => r.day === day(50) && r.kind === 'utm').count, 299, 'old details compacted without losing totals');
  assert.equal(year.rows.find(r => r.day === day(50) && r.kind === 'device' && r.key === 'phone').count, 100);
  for (const [kind, key] of Object.entries(structured)) {
    assert.equal(year.rows.filter(r => r.kind === kind && r.key === key).length, 89, 'preserve ' + kind);
  }
  assert.ok(size() - baseline < 5_000_000);
  console.log('PASS burst limit and simulated annual SQLite footprint:', size() - baseline, 'bytes');
  console.log('PASS Worker ingestion, Analytics Engine, caps, auth, daily rollups, CSV, retention and schema');
}

async function testCollector() {
  const { startVisitorAnalytics, reportBootError } = await vite.ssrLoadModule('/src/engine/visitorAnalytics.ts');
  const storage = new Map(), sent = [], timers = new Set();
  const frame = { lang: 'en', renderer: 'webgl2', tier: 'high', era: 'shiloh', bootMs: 543.2 };
  const win = Object.assign(new EventTarget(), {
    innerWidth: 390, innerHeight: 844,
    setInterval(fn, ms) { assert.equal(ms, 10_000); timers.add(fn); return fn; },
    clearInterval(id) { timers.delete(id); }, clearTimeout() {},
  });
  const doc = Object.assign(new EventTarget(), { referrer: 'https://school.org/path?secret=token', querySelector: () => null });
  let beacons = 0;
  const nav = { sendBeacon() { beacons++; return true; } };
  const requests = [];
  const location = new URL(site);
  await withGlobals({
    navigator: nav, location, document: doc, window: win,
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    MutationObserver: class { disconnect() {} },
    fetch: async (url, opts) => {
      requests.push({ url, opts });
      sent.push(opts.body);
      throw Error('offline');
    },
  }, async () => {
    const hide = () => win.dispatchEvent(new Event('pagehide'));
    for (const [key, value] of [['doNotTrack', '1'], ['webdriver', true]]) {
      nav[key] = value;
      assert.equal(startVisitorAnalytics(frame), undefined);
      reportBootError();
      delete nav[key];
    }
    for (const flag of ['deterministic', 'test', 'capture']) {
      location.search = '?' + flag + '=1';
      assert.equal(startVisitorAnalytics(frame, true), undefined);
      reportBootError();
    }
    assert.equal(storage.size + sent.length + timers.size, 0);
    location.search = '?utm_source=school&utm_medium=email&utm_campaign=student%40example.com&token=secret';
    // Brave sets globalPrivacyControl=true; cookieless aggregate analytics still runs while respecting DNT.
    nav.globalPrivacyControl = true;
    nav.webdriver = true;
    const track = startVisitorAnalytics(frame, true);
    // Startup visit/session/boot batch flushes immediately so mobile exits before 10s are captured.
    assert.equal(sent.length, 1);
    assert.deepEqual([...storage], [['mikdash_s', '1']]);
    const startupBody = await sent[0].text();
    assert.doesNotMatch(startupBody, /jane|doe|secret|example.com|token|path|@/i);
    const startupEvents = JSON.parse(startupBody).events;
    assert.equal(startupEvents.filter(event => event.kind === 'session').length, 1);
    assert.equal(startupEvents.find(e => e.kind === 'device').key, 'phone');
    assert.equal(startupEvents.find(e => e.kind === 'referrer').key, 'school.org');
    assert.equal(startupEvents.find(e => e.kind === 'boot_ms').ms, 543);
    assert.equal(startupEvents.find(e => e.kind === 'boot_bucket').key, 'lt_2s');
    // Subsequent activity batches on timer / threshold / visibility / pagehide; 'enter' flushes once immediately.
    track('search_zero', 'Jane Doe');
    track('playthrough_start', 'oleh_regel_pesach');
    track('playthrough_step', 'oleh_regel_pesach:1');
    track('playthrough_step', 'oleh_regel_pesach:1');
    assert.equal(sent.length, 1);
    timers.forEach(fn => fn());
    timers.forEach(fn => fn());
    assert.equal(sent.length, 2);
    const body = await sent[1].text();
    assert.doesNotMatch(body, /jane|doe|secret|example.com|token|path|@/i);
    const events = JSON.parse(body).events;
    assert.equal(events.filter(event => event.kind === 'playthrough_step').length, 1);
    track('enter');
    track('enter');
    assert.equal(sent.length, 3);
    assert.match(await sent[2].text(), /"kind":"enter"/);
    for (let i = 0; i < 26; i++) track('vessel', 'menorah');
    assert.equal(sent.length, 4);
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(sent.length, 5);
    hide();
    assert.equal(sent.length, 6);
    assert.match(await sent[5].text(), /"kind":"stay","key":"lt_15s"/);
    assert.equal(timers.size, 0);
    // Backgrounded tab boot skips boot_ms (so idle/backgrounded mobile tabs don't skew average) and tags bg_tab.
    nav.webdriver = false;
    startVisitorAnalytics({ ...frame, bootMs: 95_000, backgroundBoot: true });
    assert.equal(sent.length, 7);
    const bgStartup = await sent[6].text();
    assert.doesNotMatch(bgStartup, /session|boot_ms/);
    assert.match(bgStartup, /"kind":"boot_bucket","key":"bg_tab"/);
    hide();
    assert.equal(sent.length, 8);
    reportBootError();
    assert.match(await sent[8].text(), /boot_err/);
    delete nav.globalPrivacyControl;
    assert.equal(beacons, 0, 'never send sign-in cookies via beacon');
    for (const { url, opts } of requests) {
      assert.equal(url, '/api/t');
      assert.equal(opts.method, 'POST');
      assert.equal(opts.keepalive, true);
      assert.equal(opts.credentials, 'omit');
      assert.equal(opts.mode, 'same-origin');
    }
    for (const blob of sent) {
      assert.ok(blob.size <= 4096);
      const payload = JSON.parse(await blob.text());
      assert.deepEqual(Object.keys(payload), ['events']);
      assert.ok(payload.events.length <= 25);
    }
  });
  console.log('PASS privacy signals, session marker, batching, pagehide, visibility, network failure and boot errors');
}

async function testBlockedChunk() {
  const installed = join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs');
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || (fs.existsSync(installed) ? installed : 'playwright'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    for (const scenario of ['blocked', 'dnt', 'online']) {
      const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 640, height: 400 } });
      page.setDefaultTimeout(180_000);
      let loads = 0, documents = 0, imports = 0;
      const errors = [], eras = [];
      page.on('load', () => loads++);
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(dnt => {
        Object.defineProperty(navigator, 'webdriver', { value: false });
        Object.defineProperty(navigator, 'doNotTrack', { value: dnt ? '1' : null });
        window.preloadFailures = [];
        window.addEventListener('vite:preloadError', event => {
          window.preloadFailures.push(event.payload.message);
          if (event.payload.message.includes('visitorAnalytics')) {
            // Dispatch WebKit's filename-free variant while Vite is still handling the failed import.
            const generic = new Event('vite:preloadError', { cancelable: true });
            generic.payload = new TypeError('Importing a module script failed.');
            window.dispatchEvent(generic);
            window.genericPrevented = generic.defaultPrevented;
          }
        });
      }, scenario === 'dnt');
      // Fulfil every request locally, including the document. No external host or live Worker is contacted.
      await page.route('**/*', route => {
        const request = route.request();
        const { origin, pathname } = new URL(request.url());
        if (origin !== site) return route.abort();
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents++;
        if (/\/visitorAnalytics[^/]*\.js$/.test(pathname)) {
          imports++;
          if (scenario === 'blocked') return route.abort('blockedbyclient');
        }
        if (pathname === '/api/t') {
          for (const event of request.postDataJSON().events) if (event.kind === 'era') eras.push(event.key);
          return route.fulfill({ status: 204 });
        }
        if (pathname === '/auth/me') return route.fulfill({ json: { ok: true, signedIn: false, user: null } });
        const path = join('dist', pathname === '/' ? 'index.html' : pathname);
        return fs.existsSync(path) && fs.statSync(path).isFile() ? route.fulfill({ path }) : route.fulfill({ status: 404 });
      });
      await page.goto(site + '/?q=ultra_low&era=mishkan&live=0&renderer=webgl2');
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      await page.evaluate(() => window.__TEMPLE_APP__.ready);
      if (scenario === 'blocked') await page.waitForFunction(() => window.preloadFailures.length > 0);
      if (scenario === 'online') {
        await page.waitForFunction(() => sessionStorage.getItem('mikdash_s') === '1');
        await page.evaluate(async () => {
          await window.__TEMPLE_APP__.setEra('shiloh');
          await window.__TEMPLE_APP__.setEra('mishkan');
          window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
        });
      }
      await page.waitForTimeout(1000);
      const failures = await page.evaluate(() => window.preloadFailures);
      assert.equal(documents, 1, 'no reload navigation');
      assert.equal(loads, 1, 'exactly one page load');
      assert.equal(imports, scenario === 'dnt' ? 0 : 1, 'DNT must prevent the import itself');
      if (scenario === 'blocked') {
        assert.match(failures[0], /visitorAnalytics-[\w-]+\.js/);
        assert.equal(failures[1], 'Importing a module script failed.');
        assert.equal(await page.evaluate(() => window.genericPrevented), true);
        assert.equal(await page.evaluate(() => sessionStorage.getItem('mikdash-preload-reload-ts')), null);
      } else assert.deepEqual(failures, []);
      assert.deepEqual(eras, scenario === 'online' ? ['mishkan', 'shiloh', 'mishkan'] : []);
      assert.deepEqual(errors, []);
      assert.ok(await page.evaluate(() => window.__TEMPLE_APP__.getStats().triangles > 0));
      console.log('PASS Playwright', scenario, { loads, documents, imports, failures, eras });
      await page.close();
    }
  } finally { await browser.close(); }
}

try {
  await withGlobals({ caches: { default: { match: async () => undefined, put: async () => {} } } }, testWorker);
  await testCollector();
} finally {
  await vite.close();
  db.close();
}
if (process.argv.includes('--playwright')) await testBlockedChunk();

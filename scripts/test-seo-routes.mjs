#!/usr/bin/env node
/**
 * The pages that search engines read: index.html, robots.txt, sitemap.xml and the landing pages of `worker/seoPages.ts`.
 *
 * 1. Asks the real Worker for every address, on the live site, on staging and on a preview host.
 * 2. Opens the pages in Chromium: four landing pages and the homepage without JavaScript on a desktop and on a phone in both
 *    directions, the questions of every page, and the first button of each language page, which must lead into the model.
 *
 *   node scripts/test-seo-routes.mjs                 both parts (run `npm run build` first: part 2 opens the built homepage)
 *   node scripts/test-seo-routes.mjs --routes-only   part 1
 *   node scripts/test-seo-routes.mjs --proof <dir>   also saves a screenshot of every page that part 2 opens
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const args = process.argv.slice(2);
const proof = args.includes('--proof') ? args[args.indexOf('--proof') + 1] : null;
if (args.includes('--proof')) assert.ok(proof, '--proof needs a folder');

const SITE = 'https://mikdash.app';
const TOPICS = ['third-temple', 'second-temple', 'ezras-temple', 'first-temple', 'mishkan', 'shiloh', 'givon', 'vessels', 'avodah'].map((name) => `/${name}`);
const HOME = { en: '/', he: '/he', yi: '/yi', fr: '/fr', ru: '/ru', es: '/es' };
const LANGUAGE_HOMES = Object.values(HOME).filter((path) => path !== '/');
const ROUTES = [...TOPICS, ...LANGUAGE_HOMES];

/* ---------- Reading a page ---------- */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
const decode = (text) => text.replace(/&(#39|\w+);/g, (whole, name) => ENTITIES[name] ?? whole);
/** The attributes of every `<name …>` tag of a page. */
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\s([^>]*)>`, 'g'))]
  .map(([, source]) => Object.fromEntries([...source.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, decode(value)])));
/** The words of the body, without scripts and styles. `hidden` adds tags that are left out with their content. */
const visibleText = (html, hidden = '') => decode(html.slice(html.indexOf('<body')).replace(new RegExp(`<(script|style${hidden})[\\s\\S]*?<\\/\\1>`, 'g'), ' ').replace(/<[^>]+>/g, ' ')).replace(/[ \n]+/g, ' ');

function readPage(html) {
  const metas = tags(html, 'meta');
  const only = (list, what) => { assert.equal(list.length, 1, `${what}: ${list.length} found, 1 expected`); return list[0]; };
  const meta = (key) => only(metas.filter((tag) => tag.name === key || tag.property === key), key).content;
  const links = tags(html, 'link');
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  return {
    html,
    text: visibleText(html),
    // Search engines run JavaScript, and a browser that does shows nothing of <noscript>.
    textWithScripts: visibleText(html, '|noscript'),
    title: decode(only([...html.matchAll(/<title>([^<]*)<\/title>/g)], 'title')[1]),
    meta,
    metas,
    canonical: only(links.filter(({ rel }) => rel === 'canonical'), 'canonical').href,
    alternates: Object.fromEntries(links.filter(({ hreflang }) => hreflang).map(({ hreflang, href }) => [hreflang, href])),
    graph: JSON.parse(only(scripts.filter(([, attributes]) => attributes.includes('application/ld+json')), 'JSON-LD')[2])['@graph'],
    scripts: scripts.filter(([, attributes]) => !attributes.includes('application/ld+json')),
    links: tags(html, 'a').map(({ href }) => href),
  };
}

/** Every string of the structured data that people read. Types, addresses and codes are left out. */
function spokenStrings(node, key = '') {
  if (typeof node === 'string') return key.startsWith('@') || ['inLanguage', 'priceCurrency', 'applicationCategory'].includes(key) || /^https:\/\//.test(node) ? [] : [node];
  if (Array.isArray(node)) return node.flatMap((item) => spokenStrings(item, key));
  return node && typeof node === 'object' ? Object.entries(node).flatMap(([name, value]) => spokenStrings(value, name)) : [];
}

/** Width and height of a JPEG, from its frame header. */
function jpegSize(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, 'a JPEG starts with FF D8');
  assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9, 'a whole JPEG ends with FF D9');
  for (let at = 2; at < bytes.length;) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  throw new Error('no frame header in the JPEG');
}

/* ---------- The files that the Worker serves ---------- */

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
/** The headers that `public/_headers` gives to every file. */
const sharedHeaders = Object.fromEntries([.../^\/\*\n((?: {2}.+\n)+)/m.exec(read('public/_headers'))[1].matchAll(/^ {2}([\w-]+): (.+)$/gm)].map(([, name, value]) => [name, value]));
assert.ok(Object.keys(sharedHeaders).length >= 5);

/** Stands in for the asset binding: the built site when `built` is set, or else the files of the repository. */
const assetBinding = (built) => ({
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const name = pathname === '/' ? '/index.html' : ['/privacy', '/terms'].includes(pathname) ? `${pathname}.html` : pathname;
    const path = (built ? [`dist${name}`] : [`public${name}`, name.slice(1)]).map((file) => join(root, file)).find((file) => existsSync(file) && statSync(file).isFile());
    if (!path) return new Response('Not found', { status: 404, headers: sharedHeaders });
    return new Response(request.method === 'HEAD' ? null : readFileSync(path), { headers: { ...sharedHeaders, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' } });
  },
});

/* ---------- Part 1: every address ---------- */

async function checkRoutes(vite, worker) {
  const ASSETS = assetBinding(false);
  const ask = (path, { host = 'mikdash.app', method = 'GET', env = {} } = {}) =>
    worker.fetch(new Request(`https://${host}${path}`, { method, redirect: 'manual' }), { ASSETS, ...env });
  const load = (path) => vite.ssrLoadModule(path);

  const workerSource = read('worker/index.ts');
  const literal = (name) => { const [, source, flags] = new RegExp(`const ${name} = /(.+)/([a-z]*);`).exec(workerSource); return new RegExp(source, flags); };
  const hebrewName = literal('NON_REVERENT_HE_RE');
  // Yiddish has a word of its own as well, as in scripts/apply-translation-suggestions.mjs.
  const yiddishName = new RegExp(`${hebrewName.source}|(?<![\\u05d0-\\u05ea])\\u05d2\\u05d0\\u05b8?\\u05d8\\u05e1?(?![\\u05d0-\\u05ea])`);
  assert.match('\u05d2\u05d0\u05b8\u05d8', yiddishName);
  const irreverent = { en: literal('NON_REVERENT_EN_RE'), he: hebrewName, yi: yiddishName, fr: literal('NON_REVERENT_FR_RE'), es: literal('NON_REVERENT_ES_RE'), ru: literal('NON_REVERENT_RU_RE') };
  const forbidden = /sefaria|septuagint|ספריא|תרגום השבעים|(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b|mikdash\.farbreng/i;

  const pages = new Map([['/', readPage(await (await ask('/')).text())]]);
  for (const path of ROUTES) {
    const response = await ask(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8', path);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=3600, stale-while-revalidate=86400', path);
    for (const [name, value] of Object.entries(sharedHeaders)) assert.equal(response.headers.get(name), value, `${path}: ${name} differs from public/_headers`);
    assert.equal(response.headers.get('X-Robots-Tag'), null, `${path} must be open to search engines on the live site`);
    pages.set(path, readPage(await response.text()));

    const head = await ask(path, { method: 'HEAD' });
    assert.equal(head.status, 200, `HEAD ${path}`);
    assert.equal(await head.text(), '', `HEAD ${path} has no body`);
    assert.equal(head.headers.get('Content-Type'), 'text/html; charset=utf-8');
    const post = await ask(path, { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('Allow'), 'GET, HEAD');

    for (const query of ['', '?utm=a%0d%0ab&next=//evil.example']) {
      const moved = await ask(`${path}/${query}`);
      assert.equal(moved.status, 301, `${path}/`);
      assert.equal(moved.headers.get('Location'), path + query, 'the redirect keeps the query and stays on this host');
    }
  }
  for (const path of ['//he/', '/he//', '/he/x', '/HE', '/third-temple/evil.example', '/%2Fhe/']) {
    assert.equal((await ask(path)).status, 404, `${path} is not a landing page`);
  }
  console.log(`  PASS  ${ROUTES.length} landing pages answer GET, HEAD and POST, with the headers of public/_headers, and redirect a slash at the end`);

  for (const [path, page] of pages) {
    const lang = Object.keys(HOME).find((code) => HOME[code] === path) ?? 'en';
    const rtl = lang === 'he' || lang === 'yi';
    const described = [page.title, page.meta('description'), page.meta('og:title'), page.meta('og:description'), page.meta('og:site_name'), page.meta('og:image:alt'), page.meta('twitter:title'), page.meta('twitter:description'), page.meta('twitter:image:alt')];
    const words = [page.text, ...described, ...spokenStrings(page.graph), ...tags(page.html, 'img').map(({ alt }) => alt), ...tags(page.html, 'nav').map((nav) => nav['aria-label'] ?? '')];
    assert.ok(described.every((text) => text.length > 3), path);
    assert.equal(page.canonical, SITE + path);
    assert.equal(page.meta('og:url'), SITE + path);
    assert.equal(page.meta('og:title'), page.title);
    assert.equal(page.meta('og:image'), `${SITE}/og-preview.jpg`);
    assert.deepEqual([page.meta('og:image:width'), page.meta('og:image:height'), page.meta('og:image:type')], ['1200', '630', 'image/jpeg']);
    assert.equal(page.meta('twitter:card'), 'summary_large_image');
    assert.equal(page.meta('twitter:image'), `${SITE}/og-preview.jpg`);
    for (const text of words) {
      assert.doesNotMatch(text, forbidden, path);
      assert.doesNotMatch(text, irreverent[lang], path);
      assert.doesNotMatch(text, /undefined|\[object|\$\{/, path);
      if (rtl) assert.doesNotMatch(text, /[A-Za-z]/, `${path} must hold no Latin letter: ${text.match(/.{0,30}[A-Za-z].{0,30}/)?.[0]}`);
    }

    const questions = page.graph.filter((node) => [node['@type']].flat().includes('FAQPage')).flatMap(({ mainEntity }) => mainEntity);
    assert.ok(path === '/' || questions.length >= 3, `${path} has ${questions.length} questions in its structured data`);
    for (const { name, acceptedAnswer } of questions) {
      assert.ok(page.textWithScripts.includes(name) && page.textWithScripts.includes(acceptedAnswer.text), `${path}: the question "${name}" must stand on the page, also with JavaScript, as it does in the structured data`);
    }
    if (path === '/') continue;
    assert.ok(page.html.startsWith(`<!doctype html>\n<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}">`), path);
    assert.equal(page.scripts.length, 0, `${path} must run no script`);
    assert.doesNotMatch(page.html, /\son\w+="/, `${path} must have no inline handler`);
    assert.ok(page.title.length <= 65 && page.meta('description').length <= 175, `${path}: the title (${page.title.length}) or description (${page.meta('description').length}) is too long for a search result`);
    for (const type of ['WebPage', 'BreadcrumbList', 'LearningResource']) assert.ok(page.graph.some((node) => node['@type'] === type), `${path}: no ${type}`);
    const count = page.text.split(' ').length;
    assert.ok(count >= 280 && count <= 900, `${path} has ${count} words`);
  }
  for (const part of ['title', 'description']) {
    const all = [...pages.values()].map((page) => (part === 'title' ? page.title : page.meta('description')));
    assert.equal(new Set(all).size, all.length, `every page needs a ${part} of its own`);
  }

  const cluster = Object.fromEntries([...Object.entries(HOME), ['x-default', '/']].map(([lang, path]) => [lang, SITE + path]));
  for (const path of Object.values(HOME)) assert.deepEqual(pages.get(path).alternates, cluster, `${path} must name all six languages and the default`);
  for (const path of TOPICS) assert.deepEqual(pages.get(path).alternates, { en: SITE + path, 'x-default': SITE + path }, `${path} has no translation`);
  const app = pages.get('/').graph.find((node) => [node['@type']].flat().includes('WebApplication'));
  assert.deepEqual([app.isAccessibleForFree, app.offers.price, app.applicationCategory, app.inLanguage.length], [true, '0', 'EducationalApplication', 6]);
  console.log(`  PASS  ${pages.size} pages have their own title and description, a canonical address, matching languages, a preview image and valid structured data`);

  // Every link opens something: a page, or a place in the model that src/main.ts knows.
  const [eras, progress, sequences, i18n, grandeur, tours, sourceIds] = await Promise.all(['eraLayout', 'progressStore', 'sequencesMeta', 'i18n', 'grandeur', 'guidedTours', 'sourceIds'].map((name) => load(`/src/data/${name}.ts`)));
  const mainSource = read('src/main.ts');
  const known = {
    era: new Set(eras.TEMPLE_ERA_IDS), inspect: new Set(progress.PASSPORT_KEILIM_IDS), seq: new Set(sequences.SEQUENCE_IDS), event: new Set(i18n.FESTIVAL_IDS),
    // `tour` is missing on purpose: ?tour= takes the token of a tour that a user shared, not the name of a built-in one.
    story: new Set(grandeur.STORY_MENU.map(({ id }) => id)), source: sourceIds.SOURCE_IDS, lang: new Set(Object.keys(HOME)),
    tab: new Set([...new RegExp('const DRAWER_TABS = new Set<DrawerTabId>\\(\\[(.+?)\\]').exec(mainSource)[1].matchAll(/'(\w+)'/g)].map(([, id]) => id)),
    walk: new Set(['1']), live: new Set(['1']),
  };
  let opened = 0;
  for (const [path, page] of pages) {
    const files = new Set(['/privacy', '/terms', '/LICENSE', '#text', '#ui', '#content']);
    for (const href of page.links) {
      if (files.has(href) || pages.has(href)) continue;
      const url = new URL(href, SITE);
      assert.ok(href.startsWith('/?') && url.pathname === '/' && url.searchParams.size > 0, `${path}: unknown link ${href}`);
      for (const [name, value] of url.searchParams) {
        assert.ok(known[name]?.has(value), `${path}: nothing opens for ${name}=${value}`);
        assert.ok(new RegExp(`params\\.(?:get|has)\\('${name}'\\)`).test(mainSource), `src/main.ts does not read ?${name}=`);
      }
      if (LANGUAGE_HOMES.includes(path)) assert.equal(url.searchParams.get('lang'), path.slice(1), `${path}: ${href} must keep the language`);
      opened++;
    }
    if (LANGUAGE_HOMES.includes(path)) for (const era of known.era) assert.ok(page.links.includes(`/?era=${era}&lang=${path.slice(1)}`), `${path} needs a link to ${era}`);
    if (TOPICS.includes(path)) for (const other of [...TOPICS, ...Object.values(HOME)]) assert.ok(other === path || page.links.includes(other), `${path} needs a link to ${other}`);
  }
  for (const path of [...ROUTES, '/']) assert.ok(pages.get('/').links.includes(path), `the homepage without JavaScript needs a link to ${path}`);
  console.log(`  PASS  ${opened} links into the model use parameters and names that src/main.ts knows`);

  // The numbers on the pages are those of the catalog.
  const [{ CATALOG_COUNTS: counts }, shittos, sources, stories] = await Promise.all([load('/worker/seoTopics.ts'), load('/src/data/shittos.ts'), load('/src/data/sourcesIndex.ts'), load('/src/data/stories.ts')]);
  const live = {
    sources: sources.SOURCE_INDEX.length, opinions: shittos.SHITTAH_CONTROLS.length, vessels: progress.PASSPORT_KEILIM_IDS.length, tours: tours.GUIDED_TOURS.length,
  };
  const storyCount = Object.keys(stories.TANACH_STORIES).length;
  assert.deepEqual({ ...counts }, live, 'CATALOG_COUNTS in worker/seoTopics.ts is out of date');
  const home = pages.get('/');
  const homeWords = [home.text, ...spokenStrings(home.graph)].join(' ');
  for (const [pattern, count] of [[/(\d+) (?:Torah, Chazal|sources)/g, live.sources], [/(\d+) halachic opinions/g, live.opinions], [/(\d+) animated stories/g, storyCount], [/(\d+) (?:sacred vessels|items)/g, live.vessels]]) {
    const found = [...homeWords.matchAll(pattern)].map(([, number]) => Number(number));
    assert.ok(found.length > 0 && found.every((number) => number === count), `index.html says ${found} for ${pattern}, the catalog has ${count}`);
  }
  console.log(`  PASS  The numbers on the pages are those of the catalog (${live.sources} sources, ${live.opinions} opinions, ${storyCount} stories, ${live.vessels} items)`);

  // robots.txt, sitemap.xml and the preview image.
  const robots = await (await ask('/robots.txt')).text();
  assert.deepEqual(robots.trim().split(/\n+/), ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /translate', 'Disallow: /api/', 'Disallow: /auth/', `Sitemap: ${SITE}/sitemap.xml`]);
  const sitemap = await (await ask('/sitemap.xml')).text();
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, body]) => ({
    path: /<loc>https:\/\/mikdash\.app(\/[^<]*)<\/loc>/.exec(body)[1],
    alternates: Object.fromEntries([...body.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href])),
  }));
  assert.deepEqual(entries.map(({ path }) => path).sort(), ['/', ...ROUTES, '/privacy', '/terms'].sort());
  for (const { path, alternates } of entries) {
    const response = await ask(path);
    assert.equal(response.status, 200, `sitemap.xml lists ${path}`);
    assert.deepEqual(tags(await response.text(), 'link').filter(({ rel }) => rel === 'canonical').map(({ href }) => href), [SITE + path], `${path} must name itself as its canonical address`);
    assert.deepEqual(alternates, Object.values(HOME).includes(path) ? cluster : {}, `sitemap.xml, languages of ${path}`);
  }
  const image = readFileSync(join(root, 'public/og-preview.jpg'));
  assert.deepEqual(jpegSize(image), [1200, 630]);
  assert.ok(image.length <= 160 * 1024, `og-preview.jpg has ${image.length} bytes`);
  const workerFirst = new Set(JSON.parse(read('wrangler.jsonc')).assets.run_worker_first);
  for (const path of ['/', '/robots.txt', '/sitemap.xml', '/og-preview.jpg', ...ROUTES.flatMap((route) => [route, `${route}/`])]) assert.ok(workerFirst.has(path), `run_worker_first in wrangler.jsonc needs ${path}`);
  assert.ok(workerFirst.size <= 100, 'Cloudflare allows 100 rules');
  const config = read('vite.config.ts');
  const webOnly = new RegExp(/const WEB_ONLY = \/(.+)\/;/.exec(config)[1]);
  for (const file of ['robots.txt', 'sitemap.xml', 'og-preview.jpg']) assert.ok(webOnly.test(file), `${file} must stay out of the apps`);
  const fonts = new Set(ROUTES.flatMap((path) => [...pages.get(path).html.matchAll(/\/fonts\/([\w-]+)\.woff2/g)].map(([, name]) => name)));
  for (const name of fonts) assert.ok(config.includes(`'${name}'`), `LANDING_FONTS in vite.config.ts needs ${name}`);
  console.log(`  PASS  robots.txt, ${entries.length} addresses in sitemap.xml that name themselves as canonical, og-preview.jpg (1200 × 630, ${image.length} bytes), wrangler.jsonc and vite.config.ts`);

  // Staging and previews stay out of search engines on every address.
  for (const [host, env] of [['staging.mikdash.app', { ENVIRONMENT: 'staging' }], ['staging.mikdash.app', {}], ['preview-site.example.workers.dev', {}]]) {
    for (const path of ['/', '/robots.txt', '/sitemap.xml', '/og-preview.jpg', '/privacy', ...ROUTES, ...ROUTES.map((route) => `${route}/`)]) {
      for (const method of ['GET', 'HEAD']) {
        const response = await ask(path, { host, env, method });
        assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow', `${method} ${host}${path}`);
        if (path === '/robots.txt' && method === 'GET') assert.equal(await response.text(), 'User-agent: *\nDisallow: /\n');
      }
    }
  }
  console.log('  PASS  Staging and preview hosts answer every address with noindex, and robots.txt with "Disallow: /"');

  // Text cannot become markup, whatever a later edit or translation puts in it.
  const { TOPIC_PAGES: [victim] } = await load('/worker/seoTopics.ts');
  const before = { ...victim };
  const hostile = `</script><img src="x" onerror='alert(1)'>&amp;`;
  Object.assign(victim, { title: hostile, description: hostile, heading: hostile, lede: hostile, name: hostile, action: { href: `/?era="${hostile}`, label: hostile }, questions: [{ question: hostile, answer: hostile }], sections: [{ kind: 'links', heading: hostile, links: [{ href: `/?x="${hostile}`, label: hostile, note: hostile }] }, { kind: 'facts', heading: hostile, facts: [{ label: hostile, value: hostile, source: hostile }] }, { kind: 'list', heading: hostile, intro: hostile, items: [hostile] }, { kind: 'text', heading: hostile, paragraphs: [hostile] }] });
  const attacked = await (await ask(victim.path)).text();
  Object.assign(victim, before);
  assert.equal(attacked.match(/<img /g).length, 1, 'only the preview image may be an image');
  assert.equal(attacked.match(/<\/script>/g).length, 1, 'the structured data must not end early');
  assert.equal(readPage(attacked).title, hostile, 'the text must still read as it was written');
  assert.equal(readPage(attacked).graph[0].name, hostile);
  console.log('  PASS  Hostile text stays text, in the page and in its structured data');
  return pages;
}

/* ---------- Part 2: in Chromium ---------- */

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    const path = [process.env.PLAYWRIGHT_MODULE, join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')].find((file) => file && existsSync(file));
    if (!path) throw new Error('Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium', { cause: error });
    return import(pathToFileURL(path).href);
  }
}

/** Runs in the page: what a visitor would trip over. */
function inspectPage() {
  const channels = (color) => color.match(/[\d.]+/g).map(Number);
  const luminance = (color) => channels(color).slice(0, 3).map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const ground = (element) => { for (let at = element; at; at = at.parentElement) { const color = getComputedStyle(at).backgroundColor; if ((channels(color)[3] ?? 1) === 1) return color; } return 'rgb(255, 255, 255)'; };
  const shown = [...document.body.querySelectorAll('*')].filter((element) => element.checkVisibility({ visibilityProperty: true }) && !element.closest('.skip, .skip-link, script, style'));
  const withText = shown.filter((element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.data.trim()));
  const named = (element, value) => `${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 40)}": ${value}`;
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    spill: shown.filter((element) => { const { left, right, width } = element.getBoundingClientRect(); return width > 0 && (left < -1 || right > innerWidth + 1); }).map((element) => named(element, 'outside the screen')),
    small: shown.filter((element) => element.matches('a, button, select')).map((element) => [element, element.getBoundingClientRect()])
      .filter(([, { width, height }]) => width < 43.99 || height < 43.99).map(([element, { width, height }]) => named(element, `${width.toFixed(1)} × ${height.toFixed(1)}`)),
    tiny: withText.filter((element) => parseFloat(getComputedStyle(element).fontSize) < 15).map((element) => named(element, getComputedStyle(element).fontSize)),
    faint: withText.map((element) => { const [a, b] = [luminance(getComputedStyle(element).color), luminance(ground(element))]; return [element, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)]; })
      .filter(([, ratio]) => ratio < 4.5).map(([element, ratio]) => named(element, ratio.toFixed(2))),
    direction: getComputedStyle(document.body).direction,
    fonts: [...document.fonts].map(({ family, status }) => `${family}: ${status}`),
    images: [...document.images].map(({ naturalWidth, naturalHeight }) => [naturalWidth, naturalHeight]),
  };
}

async function checkInBrowser(worker, pages) {
  assert.ok(existsSync(join(root, 'dist/index.html')), 'dist/index.html is missing. Run "npm run build" first, or use --routes-only.');
  const { chromium } = await loadPlaywright();
  const ASSETS = assetBinding(true);
  const server = createHttpServer(async (incoming, outgoing) => {
    const response = await worker.fetch(new Request(`${SITE}${incoming.url}`, { method: incoming.method }), { ASSETS });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const browser = await launch();
  if (proof) mkdirSync(proof, { recursive: true });
  const open = async (path, [width, height], options = {}, from = browser) => {
    const context = await from.newContext({ viewport: { width, height }, ...options });
    const page = await context.newPage();
    const problems = [];
    page.on('console', (message) => { if (message.type() === 'error' || /Content Security Policy/i.test(message.text())) problems.push(message.text()); });
    page.on('pageerror', (error) => problems.push(error.message));
    // A browser without JavaScript drops the scripts that index.html preloads.
    page.on('requestfailed', (request) => { if (options.javaScriptEnabled !== false || !request.url().endsWith('.js')) problems.push(`${request.url()} failed`); });
    page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.url()} ${response.status()}`); });
    await page.goto(origin + path, { waitUntil: ROUTES.includes(path) || options.javaScriptEnabled === false ? 'load' : 'domcontentloaded' });
    return { page, problems, close: () => context.close() };
  };
  const SCREENS = { desktop: [1280, 800], phone: [390, 844], landscape: [844, 390] };

  try {
    const jobs = ['/third-temple', '/he', '/fr', '/vessels'].flatMap((path) => Object.entries(SCREENS).map(([screen, size]) => ({ path, screen, size })));
    for (const [screen, size] of Object.entries(SCREENS)) jobs.push({ path: '/', screen, size, options: { javaScriptEnabled: false } });
    await Promise.all(jobs.map(async ({ path, screen, size, options }) => {
      const label = `${path === '/' ? 'homepage without JavaScript' : path} on ${screen}`;
      const { page, problems, close } = await open(path, size, options);
      const state = await page.evaluate(inspectPage);
      assert.deepEqual(problems, [], label);
      assert.ok(state.overflow <= 0, `${label} scrolls sideways by ${state.overflow}px`);
      for (const list of ['spill', 'small', 'tiny', 'faint']) assert.deepEqual(state[list], [], `${label}: ${list}`);
      if (path !== '/') {
        assert.equal(state.direction, path === '/he' ? 'rtl' : 'ltr', label);
        assert.ok(state.fonts.some((font) => font.endsWith(': loaded')) && !state.fonts.some((font) => font.endsWith(': error')), `${label}: ${state.fonts}`);
        assert.deepEqual(state.images, [[1200, 630]], label);
      }
      if (proof) {
        const name = `${path === '/' ? 'homepage-no-js' : path.slice(1)}-${size.join('x')}`;
        await page.screenshot({ path: join(proof, `${name}.png`) });
        await page.screenshot({ path: join(proof, `${name}-full.png`), fullPage: true });
      }
      if (path === '/') {
        const landmarks = await page.evaluate(() => [...document.querySelectorAll('main, [role="main"]')].filter((element) => element.checkVisibility()).map((element) => ({ text: element.innerText, label: element.getAttribute('aria-label') })));
        assert.equal(landmarks.length, 1, `${label} needs one main landmark`);
        assert.ok(landmarks[0].text.length > 1000 && landmarks[0].text.includes('The Third Beis HaMikdash') && landmarks[0].label === null, `${label}: the text must stand in the main landmark, which is not a 3D view here`);
        assert.ok(await page.evaluate(() => { scrollTo(0, 1e6); return scrollY > 0; }), `${label} must scroll`);
        await page.evaluate(() => scrollTo(0, 0));
      }
      // With the keyboard: the skip link comes first and goes to the text, and every stop shows where it is (including mobile landscape).
      await page.keyboard.press('Tab');
      const skip = await page.evaluate(() => { const { width, height, top } = document.activeElement.getBoundingClientRect(); return { name: document.activeElement.className, width, height, top }; });
      assert.ok(skip.name === (path === '/' ? 'skip-link' : 'skip') && skip.width >= 44 && skip.height >= 44 && skip.top >= 0, `${label}: ${JSON.stringify(skip)}`);
      await page.keyboard.press('Enter');
      assert.deepEqual(await page.evaluate(() => [document.activeElement.id, Boolean(document.activeElement.closest('main'))]), [path === '/' ? 'content' : 'text', true], label);
      for (let stop = 0; stop < 3; stop++) {
        await page.keyboard.press('Tab');
        const ring = await page.evaluate(() => { const style = getComputedStyle(document.activeElement); return { name: document.activeElement.textContent, style: style.outlineStyle, width: parseFloat(style.outlineWidth) }; });
        assert.ok(ring.style === 'solid' && ring.width >= 2, `${label}: no focus ring on "${ring.name}"`);
      }
      await close();
    }));
    console.log(`  PASS  4 landing pages on 3 screens and the homepage without JavaScript: no error, no sideways scroll, targets of 44 px, text of 15 px and contrast of 4.5 or more`);

    // Structured data may only hold questions that a visitor can read. This asks the page itself, with JavaScript.
    const questionsOf = async (page) => page.evaluate(() => {
      const plain = (text) => text.replace(/\s+/g, ' ');
      const shown = plain(document.body.innerText);
      const all = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => JSON.parse(script.textContent)['@graph'])
        .filter((node) => [node['@type']].flat().includes('FAQPage')).flatMap(({ mainEntity }) => mainEntity);
      return { count: all.length, hidden: all.filter(({ name, acceptedAnswer }) => !shown.includes(plain(name)) || !shown.includes(plain(acceptedAnswer.text))).map(({ name }) => name) };
    });
    // These three do not depend on each other.
    await Promise.all([async () => {
      const asked = await Promise.all(ROUTES.map(async (path) => {
        const { page, close } = await open(path, SCREENS.phone);
        const { count, hidden } = await questionsOf(page);
        assert.ok(count >= 3, path);
        assert.deepEqual(hidden, [], `${path}: questions of the structured data that a visitor cannot see`);
        await close();
        return count;
      }));
      console.log(`  PASS  A visitor can read all ${asked.reduce((sum, count) => sum + count, 0)} questions of the structured data on ${ROUTES.length} landing pages`);
    }, async () => {
      // The first button of a language page leads into the model with one click. The opening picker waits for a second one.
      // Each start has a browser of its own: in one browser they would wait for each other to draw.
      await Promise.all(LANGUAGE_HOMES.map(async (path) => {
        const own = await launch();
        try {
          const { page, problems } = await open(path, SCREENS.desktop, {}, own);
          await page.click('main a.open');
          await page.waitForFunction(() => document.body.classList.contains('is-ready') || document.querySelector('[data-loader-enter]')?.checkVisibility(), null, { timeout: 120_000 });
          await page.waitForFunction(() => !document.body.classList.contains('is-ready') || getComputedStyle(document.getElementById('loader')).visibility === 'hidden', null, { timeout: 30_000 });
          const state = await page.evaluate(() => ({
            lang: document.documentElement.lang,
            era: document.querySelector('[data-era-pick][aria-checked="true"]')?.getAttribute('data-era-pick'),
            queryEra: new URLSearchParams(location.search).get('era'),
            ready: document.body.classList.contains('is-ready'),
            loader: getComputedStyle(document.getElementById('loader')).visibility,
            canvas: document.querySelector('#app canvas')?.width > 0,
          }));
          assert.deepEqual(state, { lang: path.slice(1), era: 'bayis_shlishi', queryEra: 'bayis_shlishi', ready: true, loader: 'hidden', canvas: true }, `the button of ${path} must open the Third Beis HaMikdash itself`);
          assert.deepEqual(problems.filter((text) => /Content Security Policy/i.test(text)), [], path);
        } finally {
          await own.close();
        }
      }));
      console.log(`  PASS  One click on the button of ${LANGUAGE_HOMES.join(', ')} opens the model, past the opening picker and in the same language`);
    }, async () => {
      // The app keeps the title and description that search engines read, and translates them for a visitor in another language.
      const served = pages.get('/');
      await Promise.all([['/', served.title, served.meta('description')], ['/?lang=fr', null, null]].map(async ([path, title, description]) => {
        const { page, problems, close } = await open(path, SCREENS.desktop);
        await page.waitForFunction((lang) => document.documentElement.lang === lang && document.querySelector('#loader-options')?.childElementCount > 0, path === '/' ? 'en' : 'fr', { timeout: 90_000 });
        const now = await page.evaluate(() => [document.title, document.querySelector('meta[name="description"]').content]);
        if (title) assert.deepEqual(now, [title, description], 'the app must not replace the title and description of index.html');
        if (title) assert.deepEqual((await questionsOf(page)).hidden, [], 'the homepage has questions in its structured data that a visitor cannot see');
        else assert.ok(now[0] !== served.title && now[1] !== served.meta('description'), `in French the page is still called "${now[0]}"`);
        assert.deepEqual(problems.filter((text) => /Content Security Policy/i.test(text)), []);
        await close();
      }));
      console.log('  PASS  The app keeps the title and description of index.html in English, and translates them in French');
    }].map((part) => part()));
    if (proof) console.log(`  Screenshots: ${proof}`);
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}

const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const { default: worker } = await vite.ssrLoadModule('/worker/index.ts');
  const pages = await checkRoutes(vite, worker);
  if (!args.includes('--routes-only')) await checkInBrowser(worker, pages);
  console.log('SEO ROUTE CHECKS PASSED');
} finally {
  await vite.close();
}

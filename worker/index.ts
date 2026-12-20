/**
 * Cloudflare Worker: serves the static site and takes feedback silently.
 *
 * `POST /api/feedback` files the public report (title, details, Torah source, 3D context)
 * as an issue in the public repository, using a server-side token. The visitor only ever
 * learns that it worked. The address of the issue is never sent back.
 *
 * Optional `name` and `email` fields are NEVER included in the public issue. When provided,
 * they are delivered separately to `PRIVATE_GITHUB_REPO` (linked to the public issue number
 * and URL) using `PRIVATE_GITHUB_TOKEN` (falling back to `GITHUB_TOKEN` when scoped to both).
 *
 * Secrets (never in the repository): npx wrangler secret put GITHUB_TOKEN
 *                                    npx wrangler secret put PRIVATE_GITHUB_TOKEN (optional if GITHUB_TOKEN covers both repos)
 * Variables (wrangler.jsonc):        GITHUB_REPO, PRIVATE_GITHUB_REPO, optional ALLOWED_ORIGIN
 *
 * ALLOWED_ORIGIN lists the sites that may send feedback, separated by commas. It replaces the
 * defaults (https://mikdash.app and the transitional host), so a preview host or local
 * development must be listed here together with the main site. `*` is not accepted.
 *
 * No dependencies. The few Cloudflare types that are used are declared here, so
 * that the file type-checks without extra packages.
 */

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  PRIVATE_GITHUB_TOKEN?: string;
  PRIVATE_GITHUB_REPO?: string;
  ALLOWED_ORIGIN?: string;
}

type Category = 'torah' | 'visual' | 'bug' | 'suggestion';

interface Context {
  shareUrl?: string;
  era?: string;
  shittahSummary?: string;
  sequenceSummary?: string;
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

const DEFAULT_REPO = 'shliachtx/third-beis-hamikdash-3d';
const DEFAULT_PRIVATE_REPO = 'shliachtx/third-beis-hamikdash-feedback-private';
const FEEDBACK_PATH = '/api/feedback';
const DEFAULT_ORIGIN = 'https://mikdash.app';
const LEGACY_ORIGIN = 'https://mikdash.farbreng.org';

const CATEGORIES: Readonly<Record<Category, { prefix: string; label: string; badge: string }>> = {
  torah: { prefix: 'Torah accuracy', label: 'torah-accuracy', badge: '📜 Torah / Halachic Accuracy' },
  visual: { prefix: 'Visual', label: 'visual-realism', badge: '🎨 3D Visual / Realism' },
  bug: { prefix: 'Bug', label: 'bug', badge: '🐞 Bug / Performance' },
  suggestion: { prefix: 'Suggestion', label: 'enhancement', badge: '💡 Feature Suggestion' },
};

const LIMITS = { title: 200, minTitle: 3, details: 4000, torahSource: 400, name: 120, email: 254, field: 400, link: 1500 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** `maxDegraded` applies when the edge cache fails and only the memory of this instance can count. */
const RATE_LIMIT = { max: 6, maxDegraded: 2, windowSeconds: 600 };
const MAX_BODY_BYTES = 32 * 1024;

class Rejected extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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
      return json(await handleFeedback(request, env, origins), 200, cors);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, cors);
      console.error('feedback: unexpected error', error);
      return json({ ok: false, error: 'server_error' }, 500, cors);
    }
  },
};

async function handleFeedback(request: Request, env: Env, origins: ReadonlySet<string>): Promise<{ ok: true }> {
  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') throw new Rejected(415, 'unsupported_media_type');
  const raw = await readBody(request);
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

  if (!env.GITHUB_TOKEN) throw new Rejected(503, 'not_configured');
  if (!(await withinRateLimit(request))) throw new Rejected(429, 'rate_limited');

  const repo = /^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPO ?? '') ? env.GITHUB_REPO! : DEFAULT_REPO;
  const meta = CATEGORIES[report.category];
  let upstream: Response;
  try {
    upstream = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'third-beis-hamikdash-feedback-worker',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: `[${meta.prefix}] ${report.title}`, body: markdown(report), labels: [meta.label] }),
    });
  } catch (error) {
    console.error('feedback: upstream request failed', error);
    throw new Rejected(502, 'upstream_failed');
  }
  if (upstream.status !== 201) {
    console.error('feedback: upstream answered', upstream.status, (await upstream.text().catch(() => '')).slice(0, 500));
    throw new Rejected(502, 'upstream_failed');
  }

  // Deliver optional name/email privately ONLY to the owner's private repository.
  if (report.name || report.email) {
    let publicNumber: number | undefined;
    let publicUrl = '';
    try {
      const created = (await upstream.json()) as { number?: unknown; html_url?: unknown };
      if (typeof created.number === 'number') publicNumber = created.number;
      if (typeof created.html_url === 'string') publicUrl = created.html_url;
    } catch {
      // Proceed even if response JSON could not be parsed.
    }
    const privateRepo = /^[\w.-]+\/[\w.-]+$/.test(env.PRIVATE_GITHUB_REPO ?? '')
      ? env.PRIVATE_GITHUB_REPO!
      : DEFAULT_PRIVATE_REPO;
    const privateToken = env.PRIVATE_GITHUB_TOKEN?.trim() || env.GITHUB_TOKEN;
    if (privateRepo !== repo && privateToken) {
      const refPrefix = publicNumber ? `#${publicNumber}: ` : '';
      try {
        const priv = await fetch(`https://api.github.com/repos/${privateRepo}/issues`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${privateToken}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'third-beis-hamikdash-feedback-worker',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: `[Contact] ${refPrefix}${report.title}`,
            body: privateMarkdown(report, { number: publicNumber, url: publicUrl }),
            labels: ['private-contact', meta.label],
          }),
        });
        if (priv.status !== 201) {
          console.error('feedback: private contact delivery answered', priv.status, (await priv.text().catch(() => '')).slice(0, 500));
        }
      } catch (error) {
        console.error('feedback: private contact delivery failed', error);
      }
    }
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/** The body as text. A declared or real size over the limit is refused without reading the rest. */
async function readBody(request: Request): Promise<string> {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) throw new Rejected(413, 'too_large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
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

  const email = oneLine(input.email, LIMITS.email + 1);
  if (email && (email.length > LIMITS.email || !EMAIL_RE.test(email))) throw new Rejected(400, 'invalid_email');

  const c = isRecord(input.context) ? input.context : {};
  const context: Context = {
    shareUrl: siteLink(c.shareUrl, origins),
    era: oneLine(c.era, LIMITS.field),
    shittahSummary: oneLine(c.shittahSummary, LIMITS.field),
    sequenceSummary: oneLine(c.sequenceSummary, LIMITS.field),
    quality: oneLine(c.quality, LIMITS.field),
    lang: c.lang === 'he' ? 'he' : c.lang === 'en' ? 'en' : '',
    sourceId: oneLine(c.sourceId, 120),
    sourceTitle: oneLine(c.sourceTitle, LIMITS.field),
    appVersion: oneLine(c.appVersion, 64),
    device: oneLine(c.device, LIMITS.field),
    renderer: oneLine(c.renderer, LIMITS.field),
    browser: oneLine(c.browser, 120),
    userAgent: oneLine(c.userAgent, 260),
    screen: oneLine(c.screen, 48),
    viewport: oneLine(c.viewport, 40),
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
    return url.href;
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

/** Inline code that cannot be broken out of. */
const code = (text: string): string => `\`${text.replace(/`/g, "'")}\``;

/**
 * Visitor text that keeps its words but cannot act on GitHub: no raw HTML and no notifications.
 * An entity such as `&#64;` is escaped too, because GitHub would turn `&#64;name` into a mention.
 * Any other `&` stays, so that the links that a visitor pastes keep working.
 */
const plain = (text: string): string =>
  text.replace(/&(?=#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/@/g, '@\u200B');

/** Longer text: the visitor's own Markdown stays, without embedded images. */
const inert = (text: string): string => plain(text).replace(/!\[/g, '!\\[');

/** One line inside our own Markdown: a backtick, bracket or backslash may not undo what is around it. */
const inertLine = (text: string): string => plain(text.replace(/`/g, "'").replace(/[\\[\]]/g, '\\$&'));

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
    ['Era', inertLine(c.era ?? '')],
    ['Shittah', inertLine(c.shittahSummary ?? '')],
    ['Sequence', inertLine(c.sequenceSummary ?? '')],
    ['Quality', inertLine(c.quality ?? '')],
    ['Language', c.lang === 'he' ? 'Hebrew' : c.lang === 'en' ? 'English' : ''],
    ['Selected detail', c.sourceId ? `${c.sourceTitle ? `${inertLine(c.sourceTitle)} ` : ''}(${code(c.sourceId)})` : ''],
  ];
  const known = rows.filter(([, value]) => value);
  if (c.shareUrl || known.length) {
    lines.push('', '### 3D Context');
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

/** Private owner-only note linking optional submitter contact details to the public issue. */
function privateMarkdown(report: Report, publicIssue: { number?: number; url: string }): string {
  const lines: string[] = [
    `**${CATEGORIES[report.category].badge}**`,
    '',
    '### Private Submitter Details',
  ];
  if (report.name) lines.push(`- **Name:** ${inertLine(report.name)}`);
  if (report.email) lines.push(`- **Email:** ${code(report.email)}`);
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

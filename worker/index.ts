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

const CATEGORIES: Readonly<Record<Category, { prefix: string; label: string; badge: string }>> = {
  torah: { prefix: 'Torah accuracy', label: 'torah-accuracy', badge: '📜 Torah / Halachic Accuracy' },
  visual: { prefix: 'Visual', label: 'visual-realism', badge: '🎨 3D Visual / Realism' },
  bug: { prefix: 'Bug', label: 'bug', badge: '🐞 Bug / Performance' },
  suggestion: { prefix: 'Suggestion', label: 'enhancement', badge: '💡 Feature Suggestion' },
};

const LIMITS = { title: 200, minTitle: 3, details: 4000, torahSource: 400, name: 120, email: 254, field: 400, link: 1500 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT = { max: 6, windowSeconds: 600 };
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
    if (url.pathname !== FEEDBACK_PATH) return env.ASSETS.fetch(request);

    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, { ...cors, Allow: 'POST, OPTIONS' });

    try {
      return json(await handleFeedback(request, env), 200, cors);
    } catch (error) {
      if (error instanceof Rejected) return json({ ok: false, error: error.code }, error.status, cors);
      console.error('feedback: unexpected error', error);
      return json({ ok: false, error: 'server_error' }, 500, cors);
    }
  },
};

async function handleFeedback(request: Request, env: Env): Promise<{ ok: true }> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new Rejected(413, 'too_large');
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejected(400, 'invalid_json');
  }
  if (!isRecord(input)) throw new Rejected(400, 'invalid_body');

  // Honeypot: people never see this field. A bot that fills it is told that all went well.
  if (typeof input.website === 'string' && input.website.trim() !== '') return { ok: true };

  const report = parseReport(input);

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

function parseReport(input: Record<string, unknown>): Report {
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
    shareUrl: safeLink(c.shareUrl),
    era: oneLine(c.era, LIMITS.field),
    shittahSummary: oneLine(c.shittahSummary, LIMITS.field),
    sequenceSummary: oneLine(c.sequenceSummary, LIMITS.field),
    quality: oneLine(c.quality, LIMITS.field),
    lang: c.lang === 'he' ? 'he' : c.lang === 'en' ? 'en' : '',
    sourceId: oneLine(c.sourceId, 120),
    sourceTitle: oneLine(c.sourceTitle, LIMITS.field),
    viewport: oneLine(c.viewport, 40),
  };
  return { title, details, category: category as Category, torahSource, name, email, context };
}

/** Only web links are kept, so that the issue never holds a script or file link. */
function safeLink(value: unknown): string {
  const text = oneLine(value, LIMITS.link);
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Issue text
// ---------------------------------------------------------------------------

/** Inline code that cannot be broken out of. */
const code = (text: string): string => `\`${text.replace(/`/g, "'")}\``;

function markdown(report: Report): string {
  const { context: c } = report;
  const lines: string[] = [
    `**${CATEGORIES[report.category].badge}**`,
    '',
    '### Description',
    report.details || '_No description was written._',
  ];
  if (report.torahSource) lines.push('', '### Torah Source (Mareh Makom)', report.torahSource);

  const rows: [string, string | undefined][] = [
    ['Era', c.era],
    ['Shittah', c.shittahSummary],
    ['Sequence', c.sequenceSummary],
    ['Quality', c.quality],
    ['Language', c.lang === 'he' ? 'Hebrew' : c.lang === 'en' ? 'English' : ''],
    ['Selected detail', c.sourceId ? `${c.sourceTitle ? `${c.sourceTitle} ` : ''}(${code(c.sourceId)})` : ''],
    ['Viewport', c.viewport ? code(c.viewport) : ''],
  ];
  const known = rows.filter(([, value]) => value);
  if (c.shareUrl || known.length) {
    lines.push('', '### 3D Context');
    if (c.shareUrl) lines.push(`[Open this exact 3D view](${c.shareUrl.replace(/[()\s]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`);
    for (const [label, value] of known) lines.push(`- **${label}:** ${value}`);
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
  if (report.name) lines.push(`- **Name:** ${report.name}`);
  if (report.email) lines.push(`- **Email:** ${report.email}`);
  lines.push('', '### Linked Public Report');
  if (publicIssue.url) {
    lines.push(`- **Public issue:** [${publicIssue.number ? `#${publicIssue.number} — ` : ''}${report.title}](${publicIssue.url})`);
  } else {
    lines.push(`- **Title:** ${report.title}`);
  }
  if (report.details) {
    const excerpt = report.details.length > 600 ? `${report.details.slice(0, 600)}…` : report.details;
    lines.push('', '### Excerpt', excerpt);
  }
  lines.push('', '---', '_Private contact record — never posted to the public repository._');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Rate limit: best effort, per client address, with the edge cache as the store
// ---------------------------------------------------------------------------

async function withinRateLimit(request: Request): Promise<boolean> {
  try {
    const cache = (caches as unknown as { default: Cache }).default;
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const key = new Request(`https://rate-limit.invalid/feedback/${encodeURIComponent(ip)}`);
    const hit = await cache.match(key);
    const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= RATE_LIMIT.max) return false;
    await cache.put(key, new Response(String(count + 1), {
      headers: { 'Cache-Control': `max-age=${RATE_LIMIT.windowSeconds}` },
    }));
    return true;
  } catch {
    // The cache is not available (for example in local development). Do not block the visitor.
    return true;
  }
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGIN?.trim();
  const origin = request.headers.get('Origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (!allowed || allowed === '*') headers['Access-Control-Allow-Origin'] = '*';
  else if (origin && allowed.split(',').map((o) => o.trim()).includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

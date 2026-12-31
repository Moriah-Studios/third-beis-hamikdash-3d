/**
 * Reads in-app feedback back out of GitHub issues, for `POST /api/admin/feedback/sync-github` and for
 * `scripts/backfill-github-feedback.mjs`.
 *
 * `markdown()` and `privateMarkdown()` in `index.ts` write these issues, so a change there needs a matching change here. The first
 * reports (December 2026) used a shorter layout, which is read as well.
 *
 * This file imports nothing, so that Node can load it directly for the script.
 */

export type FeedbackCategory = 'torah' | 'visual' | 'bug' | 'suggestion';

export const FEEDBACK_CATEGORIES: Readonly<Record<FeedbackCategory, { prefix: string; label: string; badge: string }>> = {
  torah: { prefix: 'Torah accuracy', label: 'torah-accuracy', badge: '📜 Torah / Halachic Accuracy' },
  visual: { prefix: 'Visual', label: 'visual-realism', badge: '🎨 3D Visual / Realism' },
  bug: { prefix: 'Bug', label: 'bug', badge: '🐞 Bug / Performance' },
  suggestion: { prefix: 'Suggestion', label: 'enhancement', badge: '💡 Feature Suggestion' },
};

export const GITHUB_USER_AGENT = 'third-beis-hamikdash-feedback-worker';
const REPO_RE = /^[\w.-]+\/[\w.-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const FETCH_TIMEOUT_MS = 15_000;
const LIMITS = { title: 200, excerpt: 4500, field: 400, name: 120, email: 254, link: 1500 };

export interface FeedbackGitHubConfig {
  repo: string;
  token?: string;
  /** Holds one note per report whose sender left contact details. Never read without a token. */
  privateRepo?: string;
  privateToken?: string;
  /** Only links to these sites are kept. Anyone can write an issue in a public repository. */
  siteOrigins: ReadonlySet<string>;
}

export interface GitHubFeedbackReport {
  number: number;
  url: string;
  category: FeedbackCategory;
  title: string;
  excerpt: string;
  era: string;
  sourceId: string;
  pageUrl: string;
  status: 'open' | 'archived';
  /** UTC, as D1 writes `datetime('now')`. */
  createdAt: string;
}

export interface GitHubFeedbackContact {
  number: number;
  name: string;
  email: string;
}

export interface GitHubFeedback {
  reports: GitHubFeedbackReport[];
  contacts: Map<number, GitHubFeedbackContact>;
  warnings: string[];
}

export class GitHubReadError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(status ? `GitHub answered ${status}` : 'GitHub could not be reached');
    this.status = status;
  }
}

/** A database record has no field for the Torah source, so it goes below the details. */
export function feedbackExcerpt(details: string, torahSource: string): string {
  return [details, torahSource && `Torah source: ${torahSource}`].filter(Boolean).join('\n\n');
}

export function isRepoName(value: string | undefined): value is string {
  return REPO_RE.test(value ?? '');
}

// ---------------------------------------------------------------------------
// Issue text
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === 'string'
  ? value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  : '');
const oneLine = (value: string, max: number): string => value.replace(/\s+/g, ' ').trim().slice(0, max);

/** Undoes `plain()` of index.ts. `&amp;` comes last, because it protects the entities that the sender typed. */
const unplain = (value: string): string => value.replace(/@\u200B/g, '@').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const uninert = (value: string): string => unplain(value.replace(/!\\\[/g, '!['));
const uninertLine = (value: string): string => unplain(value.replace(/\\([\\[\]])/g, '$1'));

/** `Name (`id`)` or `` `id` ``, as the issue shows an era or a selected detail. */
function nameAndId(value: string): { name: string; id: string } {
  const match = /^(.*?)\s*\(?`([^`]*)`\)?$/.exec(value);
  return match ? { name: uninertLine(match[1]!), id: match[2]! } : { name: uninertLine(value), id: '' };
}

/** The value of `- **Label:** value`. */
function row(lines: readonly string[], label: string): string {
  const start = `- **${label}:** `;
  return lines.find((line) => line.startsWith(start))?.slice(start.length).trim() ?? '';
}

function siteLink(value: string, origins: ReadonlySet<string>): string {
  try {
    const url = new URL(value.slice(0, LIMITS.link));
    if (!origins.has(url.origin)) return '';
    url.username = '';
    url.password = '';
    return url.href;
  } catch {
    return '';
  }
}

function sqliteUtc(iso: unknown): string {
  const date = new Date(typeof iso === 'string' ? iso : NaN);
  return (Number.isNaN(date.getTime()) ? new Date() : date).toISOString().slice(0, 19).replace('T', ' ');
}

const FOOTER = '_Sent from the in-app feedback form._';
const TORAH_HEADING = '### Torah Source (Mareh Makom)';
const CONTEXT_HEADINGS = ['### 3D Context & Reproducibility', '### 3D Context'];
const DEVICE_HEADING = '### Device & Version';

/** One public issue, or null for a pull request and for an issue that did not come from the feedback form. */
export function parseFeedbackIssue(issue: Json, repo: string, siteOrigins: ReadonlySet<string>): GitHubFeedbackReport | null {
  const number = issue.number;
  if ('pull_request' in issue || typeof number !== 'number' || !Number.isSafeInteger(number)) return null;

  const rawTitle = oneLine(text(issue.title), 1000);
  const prefix = /^\[([^\]]+)\]\s*/.exec(rawTitle);
  const categories = Object.keys(FEEDBACK_CATEGORIES) as FeedbackCategory[];
  const named = prefix && categories.find((id) => FEEDBACK_CATEGORIES[id].prefix.toLowerCase() === prefix[1]!.trim().toLowerCase());
  const lines = text(issue.body).split('\n').map((line) => line.trimEnd());
  const footer = lines.lastIndexOf(FOOTER);
  // Labels name the category only. `bug` and `enhancement` are also on ordinary developer issues.
  if (!named && footer < 0) return null;
  const labels = (Array.isArray(issue.labels) ? issue.labels : [])
    .map((label: unknown) => (typeof label === 'string' ? label : String((label as Json | null)?.name ?? '')));
  const category = named || categories.find((id) => labels.includes(FEEDBACK_CATEGORIES[id].label)) || 'suggestion';

  // The form writes its own sections after the sender's words, so the last heading of each kind is the real one.
  const rule = footer < 0 ? -1 : lines.lastIndexOf('---', footer);
  const body = lines.slice(lines.indexOf('### Description') + 1, rule >= 0 ? rule : footer >= 0 ? footer : undefined);
  const contextAt = [Math.max(...CONTEXT_HEADINGS.map((heading) => body.lastIndexOf(heading))), body.lastIndexOf(DEVICE_HEADING)]
    .find((at) => at >= 0) ?? body.length;
  const context = body.slice(contextAt);
  const torahAt = body.slice(0, contextAt).lastIndexOf(TORAH_HEADING);
  const details = body.slice(0, torahAt >= 0 ? torahAt : contextAt).join('\n').trim();
  const torahSource = torahAt >= 0 ? uninertLine(oneLine(body.slice(torahAt + 1, contextAt).join(' '), LIMITS.field)) : '';

  const era = nameAndId(row(context, 'Era'));
  const view = context.map((line) => /^\[Open this exact 3D view\]\((\S+)\)$/.exec(line)?.[1]).find(Boolean);
  const page = /\]\((\S+)\)$/.exec(row(context, 'Page URL'))?.[1];
  const url = typeof issue.html_url === 'string' && issue.html_url.startsWith('https://github.com/')
    ? issue.html_url
    : `https://github.com/${repo}/issues/${number}`;
  return {
    number,
    url,
    category,
    title: (named ? rawTitle.slice(prefix![0].length) : rawTitle).slice(0, LIMITS.title) || `Issue #${number}`,
    excerpt: feedbackExcerpt(details === '_No description was written._' ? '' : uninert(details), torahSource).slice(0, LIMITS.excerpt),
    era: oneLine(era.name || era.id, LIMITS.field),
    sourceId: oneLine(nameAndId(row(context, 'Selected detail')).id, 120),
    pageUrl: siteLink(view ?? '', siteOrigins) || siteLink(page ?? '', siteOrigins),
    status: issue.state === 'closed' ? 'archived' : 'open',
    createdAt: sqliteUtc(issue.created_at),
  };
}

/** The contact details in one private note, or null when it names no public issue or no sender. */
export function parsePrivateContact(issue: Json): GitHubFeedbackContact | null {
  if ('pull_request' in issue) return null;
  let lines = text(issue.body).split('\n').map((line) => line.trim());
  // Below "Excerpt" are the sender's own words, which could name somebody else's report.
  const excerpt = lines.indexOf('### Excerpt');
  if (excerpt >= 0) lines = lines.slice(0, excerpt);

  let linked = lines.map((line) => /^(?:- )?(?:\*\*)?Public issue:(?:\*\*)?\s*\[?#(\d+)/.exec(line)?.[1]).find(Boolean);
  // A note without a public issue has a "Title" row instead. The number in its title is then the sender's own text.
  if (!linked && !row(lines, 'Title')) linked = /^\[Contact\]\s*#(\d+):/.exec(text(issue.title))?.[1];
  const number = Number(linked);
  if (!linked || !Number.isSafeInteger(number)) return null;

  const name = oneLine(uninertLine(row(lines, 'Name')), LIMITS.name);
  const email = unplain(row(lines, 'Email')).replace(/^`|`$/g, '').trim();
  const contact = { number, name, email: email.length <= LIMITS.email && EMAIL_RE.test(email) ? email : '' };
  return contact.name || contact.email ? contact : null;
}

// ---------------------------------------------------------------------------
// GitHub
// ---------------------------------------------------------------------------

async function readIssues(
  repo: string,
  token: string | undefined,
  { anonymousToo, warnings }: { anonymousToo: boolean; warnings: string[] },
): Promise<Json[]> {
  const issues: Json[] = [];
  let auth = token;
  for (let page = 1; page <= MAX_PAGES; page++) {
    let status = 0;
    let batch: unknown = null;
    try {
      const get = (): Promise<Response> => fetch(`https://api.github.com/repos/${repo}/issues?state=all&per_page=${PAGE_SIZE}&page=${page}`, {
        headers: {
          ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
          Accept: 'application/vnd.github+json',
          'User-Agent': GITHUB_USER_AGENT,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      let response = await get();
      if (auth && anonymousToo && [401, 403, 404, 429].includes(response.status)) {
        console.error('feedback sync: GitHub refused the token', response.status, (await response.text().catch(() => '')).slice(0, 300));
        warnings.push(`GitHub refused GITHUB_TOKEN (HTTP ${response.status}), so the public issues were read without it. Check the token: new reports may not reach GitHub either.`);
        auth = undefined;
        response = await get();
      }
      status = response.status;
      if (response.ok) batch = await response.json();
      else console.error('feedback sync: GitHub answered', status, (await response.text().catch(() => '')).slice(0, 300));
    } catch (error) {
      console.error('feedback sync: GitHub request failed', error);
    }
    if (!Array.isArray(batch)) {
      if (page === 1) throw new GitHubReadError(status);
      warnings.push(`GitHub stopped answering after ${issues.length} issues. Run the sync again to get the rest.`);
      return issues;
    }
    issues.push(...batch.filter((item): item is Json => typeof item === 'object' && item !== null));
    if (batch.length < PAGE_SIZE) return issues;
  }
  warnings.push(`Only the newest ${MAX_PAGES * PAGE_SIZE} issues and pull requests of ${repo} were read.`);
  return issues;
}

/** A later sync does not add them to a record that exists, so the reader must know what to do. */
const CONTACTS_ONCE = 'Contact details are added only when a report is imported. For a report imported without them, delete its record and sync again.';

/**
 * Every report in the public repository, oldest first, with the contact details from the private one. Without the public
 * issues there is nothing to do, so that error is thrown. Trouble with the private repository is only a warning.
 */
export async function readGitHubFeedback(config: FeedbackGitHubConfig): Promise<GitHubFeedback> {
  const warnings: string[] = [];
  const reports = (await readIssues(config.repo, config.token, { anonymousToo: true, warnings }))
    .map((issue) => parseFeedbackIssue(issue, config.repo, config.siteOrigins))
    .filter((report) => report !== null)
    .sort((a, b) => a.number - b.number);

  const contacts = new Map<number, GitHubFeedbackContact>();
  if (config.privateRepo && config.privateRepo !== config.repo) {
    if (!config.privateToken) {
      warnings.push(`Private contact details were not read, because no token is set for the private repository. ${CONTACTS_ONCE}`);
    } else {
      try {
        for (const issue of await readIssues(config.privateRepo, config.privateToken, { anonymousToo: false, warnings })) {
          const contact = parsePrivateContact(issue);
          if (contact) contacts.set(contact.number, contact);
        }
      } catch (error) {
        const status = error instanceof GitHubReadError ? error.status : 0;
        warnings.push(`Private contact details could not be read (${status ? `HTTP ${status}` : 'no answer'}). The public reports were still synced. ${CONTACTS_ONCE}`);
      }
    }
  }
  return { reports, contacts, warnings };
}

// ---------------------------------------------------------------------------
// Database. Each statement checks its own conditions, so running one twice, or two syncs at once, changes nothing more.
// ---------------------------------------------------------------------------

export interface SqlStatement {
  sql: string;
  args: Array<string | number>;
}

/**
 * Links a record that the form saved while GitHub's answer got lost. Without this the issue would be imported as a second record.
 * The form saves the record just before it files the issue.
 */
export function linkStatement(report: GitHubFeedbackReport): SqlStatement {
  return {
    sql: `UPDATE feedback_contacts SET public_issue_number = ?1, public_issue_url = ?2
WHERE id = (
  SELECT id FROM feedback_contacts
  WHERE public_issue_number IS NULL AND title = ?3 AND category = ?4
    AND created_at BETWEEN datetime(?5, '-2 minutes') AND datetime(?5, '+1 minute')
  ORDER BY created_at DESC, id DESC LIMIT 1
) AND NOT EXISTS (SELECT 1 FROM feedback_contacts WHERE public_issue_number = ?1)
RETURNING id`,
    args: [report.number, report.url, report.title, report.category, report.createdAt],
  };
}

export function insertStatement(report: GitHubFeedbackReport, contact?: GitHubFeedbackContact): SqlStatement {
  return {
    sql: `INSERT INTO feedback_contacts (
  public_issue_number, public_issue_url, name, email, category, title, excerpt, source_id, era, page_url, status, created_at
) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
WHERE NOT EXISTS (SELECT 1 FROM feedback_contacts WHERE public_issue_number = ?1)
RETURNING id`,
    args: [
      report.number, report.url, contact?.name ?? '', contact?.email ?? '', report.category, report.title, report.excerpt,
      report.sourceId, report.era, report.pageUrl, report.status, report.createdAt,
    ],
  };
}

/**
 * Adds the address of the issue to a record that has none. It must never add a name or an email address: a record without them
 * may belong to somebody who deleted their account, and then they were erased on purpose. Only `insertStatement` takes them.
 */
export function urlStatement(report: GitHubFeedbackReport): SqlStatement {
  return {
    sql: `UPDATE feedback_contacts SET public_issue_url = ?2
WHERE id = (SELECT MIN(id) FROM feedback_contacts WHERE public_issue_number = ?1) AND public_issue_url = ''
RETURNING id`,
    args: [report.number, report.url],
  };
}

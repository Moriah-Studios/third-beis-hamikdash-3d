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
/** The public list also has every pull request. A private list that is not read to its end is an error, so it may be longer. */
const MAX_PAGES = { public: 5, private: 20 };
const FETCH_TIMEOUT_MS = 15_000;
/** Percent-encoding makes a link longer than the form allows, so this limit is higher. */
const LIMITS = { title: 200, excerpt: 4500, field: 400, name: 120, email: 254, link: 15_000 };

export interface FeedbackGitHubConfig {
  repo: string;
  token?: string;
  /** Holds one note per report whose sender left contact details. Use it only through `contactRepo`. */
  privateRepo?: string;
  privateToken?: string;
  /** Staging and preview sites must not hold the contact details of real senders. */
  isStaging?: boolean;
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
  /** Something about the issue changed on GitHub after the form filed it. Only then can its title be a new one. */
  edited: boolean;
}

export interface GitHubFeedbackContact {
  number: number;
  name: string;
  email: string;
  /** The account that the sender was signed in with. Its `users.id` is 0 when there is none, or when the note does not say. */
  accountEmail: string;
  accountId: number;
  /** `emailHash` of both addresses, or '' for one that is missing. */
  emailHash: string;
  accountHash: string;
}

export interface GitHubFeedback {
  reports: GitHubFeedbackReport[];
  contacts: Map<number, GitHubFeedbackContact>;
  warnings: string[];
}

/** Nothing may be stored after this error. The same sync can succeed later. */
export class GitHubReadError extends Error {
  readonly status: number;
  readonly code: 'github_unavailable' | 'private_sync_incomplete';
  constructor(status: number, code: GitHubReadError['code'] = 'github_unavailable') {
    super(`${code === 'github_unavailable' ? 'The feedback issues' : 'The private contact notes'} could not all be read (${status ? `HTTP ${status}` : 'no answer'}).`);
    this.status = status;
    this.code = code;
  }
}

/** A database record has no field for the Torah source, so it goes below the details. */
export function feedbackExcerpt(details: string, torahSource: string): string {
  return [details, torahSource && `Torah source: ${torahSource}`].filter(Boolean).join('\n\n');
}

/** `owner/name` without the spaces around it, or undefined when it is not that. */
export function repoName(value: string | undefined): string | undefined {
  const name = (value ?? '').trim();
  return REPO_RE.test(name) ? name : undefined;
}

/** The repository moved to an organization. GitHub sends requests and links for the former name on to the current one. */
const FORMER_REPOS: Readonly<Record<string, string>> = {
  'shliachtx/third-beis-hamikdash-3d': 'moriah-studios/third-beis-hamikdash-3d',
};
/** GitHub ignores case and a `.git` at the end. */
const repoKey = (name: string): string => name.trim().toLowerCase().replace(/\.git$/, '');
const currentRepoKey = (name: string): string => FORMER_REPOS[repoKey(name)] ?? repoKey(name);

/** A later sync does not add them to a record that exists, so the reader must know what to do. */
const CONTACTS_ONCE = 'Contact details are added only when a report is imported. For a report imported without them, delete its record and sync again.';

/**
 * Where contact details may be read and written, or why nowhere. Every use of the private repository has to ask here: with a
 * wrong setting, names and email addresses would appear in the public one.
 */
export function contactRepo(config: FeedbackGitHubConfig): { repo: string; token: string } | { repo?: undefined; problem: string } {
  if (config.isStaging) return { problem: 'Private contact details are turned off on staging and preview sites, so reports have no names or email addresses from GitHub here.' };
  const repo = repoName(config.privateRepo);
  if (!repo) return { problem: '' };
  if (currentRepoKey(repo) === currentRepoKey(config.repo)) {
    return { problem: `PRIVATE_GITHUB_REPO names the public repository, so contact details are neither read from it nor sent to it. Set it to a private repository. ${CONTACTS_ONCE}` };
  }
  const token = config.privateToken?.trim();
  if (!token) return { problem: `Private contact details were not read, because no token is set for the private repository. ${CONTACTS_ONCE}` };
  return { repo, token };
}

/** Characters that nobody can see, such as a zero-width space that came along with a copied address. */
const INVISIBLE_RE = /[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;

/**
 * The one way to write an address: for the form, for a private note, for a record and for `emailKey`. Small letters are made here,
 * because SQLite knows only those of ASCII. Invisible characters go first: one between a letter and its accent keeps them apart.
 */
export function canonicalEmail(email: string): string {
  return email.replace(INVISIBLE_RE, '').trim().toLowerCase().normalize('NFC');
}

/** Two addresses are the same when their keys are. Notes from before `code()` kept backticks have an apostrophe instead. */
export function emailKey(email: string): string {
  return canonicalEmail(email).replace(/`/g, "'");
}

/** SHA-256 of an email address, for `erased_contact_hashes`, or '' for an empty one. */
export async function emailHash(email: string): Promise<string> {
  const key = emailKey(email);
  if (!key) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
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
const uninert = (value: string): string => unplain(value.replace(/!\\\[/g, '![').replace(/^\\(?=### )/gm, ''));
const uninertLine = (value: string): string => unplain(value.replace(/\\([\\[\]`#])/g, '$1'));

const CODE = '(`+)((?:[^`]|[^`].*[^`]))';
/** The text inside inline code, exactly as `code()` got it, or undefined when `value` is something else. */
function uncode(value: string): string | undefined {
  return new RegExp(`^${CODE}\\1$`).exec(value)?.[2]!.trim();
}

/** `` Name (`id`) ``, `` (`id`) `` or `` `id` ``, as the issue shows an era or a selected detail. */
function nameAndId(value: string): { name: string; id: string } {
  const match = new RegExp(`^(?:(.*) )?\\(${CODE}\\2\\)$`).exec(value);
  if (match) return { name: uninertLine(match[1] ?? ''), id: match[3]!.trim() };
  const id = uncode(value);
  return id === undefined ? { name: uninertLine(value), id: '' } : { name: '', id };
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
/** Headings of the form itself. When a sender types one, `inert()` of index.ts puts a backslash before it. */
export const FORM_HEADINGS: readonly string[] = [TORAH_HEADING, ...CONTEXT_HEADINGS, DEVICE_HEADING];

/**
 * One public issue, or null for a pull request and for an issue that did not come from the feedback form. The form signs its issues
 * and has sections of its own. A title like "[Bug] …" proves nothing: developers and the issue templates write that too.
 */
export function parseFeedbackIssue(issue: Json, repo: string, siteOrigins: ReadonlySet<string>): GitHubFeedbackReport | null {
  const number = issue.number;
  if ('pull_request' in issue || typeof number !== 'number' || !Number.isSafeInteger(number)) return null;

  const rawTitle = oneLine(text(issue.title), 1000);
  const prefix = /^\[([^\]]+)\]\s*/.exec(rawTitle);
  const categories = Object.keys(FEEDBACK_CATEGORIES) as FeedbackCategory[];
  const named = prefix && categories.find((id) => FEEDBACK_CATEGORIES[id].prefix.toLowerCase() === prefix[1]!.trim().toLowerCase());
  const written = text(issue.body).split('\n');
  const lines = written.map((line) => line.trimEnd());
  const footer = lines.lastIndexOf(FOOTER);
  const description = lines.indexOf('### Description');
  if (footer < 0 && (description < 0 || !CONTEXT_HEADINGS.some((heading) => lines.lastIndexOf(heading) > description))) return null;
  const labels = (Array.isArray(issue.labels) ? issue.labels : [])
    .map((label: unknown) => (typeof label === 'string' ? label : String((label as Json | null)?.name ?? '')));
  // The badge above the description is what the sender chose. The title and the labels are easily changed on GitHub.
  const top = lines.slice(0, Math.max(description, 1));
  const category = categories.find((id) => top.includes(`**${FEEDBACK_CATEGORIES[id].badge}**`))
    || named || categories.find((id) => labels.includes(FEEDBACK_CATEGORIES[id].label)) || 'suggestion';

  // The form writes its own sections after the sender's words, so the last heading of each kind is the real one.
  const rule = footer < 0 ? -1 : lines.lastIndexOf('---', footer);
  const body = lines.slice(description + 1, rule >= 0 ? rule : footer >= 0 ? footer : undefined);
  const contextAt = [Math.max(...CONTEXT_HEADINGS.map((heading) => body.lastIndexOf(heading))), body.lastIndexOf(DEVICE_HEADING)]
    .find((at) => at >= 0) ?? body.length;
  const context = body.slice(contextAt);
  const torahAt = body.slice(0, contextAt).lastIndexOf(TORAH_HEADING);
  const details = written.slice(description + 1).slice(0, torahAt >= 0 ? torahAt : contextAt).join('\n').trim();
  const torahSource = torahAt >= 0 ? uninertLine(oneLine(body.slice(torahAt + 1, contextAt).join(' '), LIMITS.excerpt)).slice(0, LIMITS.field) : '';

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
    pageUrl: siteLink(page ?? '', siteOrigins) || siteLink(view ?? '', siteOrigins),
    status: issue.state === 'closed' ? 'archived' : 'open',
    createdAt: sqliteUtc(issue.created_at),
    edited: issue.updated_at !== issue.created_at,
  };
}

const ISSUE_URL_RE = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)$/;

/**
 * The contact details in one private note, or null when it has none or is not about an issue in `repo`. Only the address of the
 * issue counts, because the text of that link and the title of the note contain the sender's own words.
 */
export async function parsePrivateContact(issue: Json, repo: string): Promise<GitHubFeedbackContact | null> {
  if ('pull_request' in issue) return null;
  let lines = text(issue.body).split('\n').map((line) => line.trim());
  // Below "Excerpt" are the sender's own words, which could name somebody else's report.
  const excerpt = lines.indexOf('### Excerpt');
  if (excerpt >= 0) lines = lines.slice(0, excerpt);

  const link = lines.map((line) => /^(?:- )?(?:\*\*)?Public issue:.*\]\(([^()\s]+)\)$/.exec(line)?.[1]).find(Boolean);
  const [, linkedRepo = '', digits = ''] = ISSUE_URL_RE.exec(link ?? '') ?? [];
  const number = Number(digits);
  const linked = repoKey(linkedRepo);
  if (!digits || !Number.isSafeInteger(number) || (linked !== repoKey(repo) && FORMER_REPOS[linked] !== repoKey(repo))) return null;

  const name = oneLine(uninertLine(row(lines, 'Name')), LIMITS.name);
  // Text inside code is exactly what the sender typed. The first notes had no code around the address.
  const address = (label: string): string => {
    const value = row(lines, label);
    return canonicalEmail(uncode(value) ?? unplain(value));
  };
  const valid = (email: string): string => (email.length <= LIMITS.email && EMAIL_RE.test(email) ? email : '');
  const [email, accountEmail] = [address('Email'), address('Account')];
  const accountId = Number(/^[1-9]\d{0,14}$/.exec(uncode(row(lines, 'Account ID')) ?? '')?.[0] ?? 0);
  if (!name && !email && !accountEmail) return null;
  return {
    number, name, email: valid(email), accountEmail: valid(accountEmail), accountId, emailHash: await emailHash(email), accountHash: await emailHash(accountEmail),
  };
}

// ---------------------------------------------------------------------------
// GitHub
// ---------------------------------------------------------------------------

/** True when the same request can succeed later. A refused token or a missing repository needs an administrator instead. */
function isTemporary(status: number, headers: Headers | null): boolean {
  return status < 400 || status === 408 || status === 429 || status >= 500
    || (status === 403 && (headers?.get('X-RateLimit-Remaining') === '0' || Boolean(headers?.get('Retry-After'))));
}

/**
 * The issues of the public repository, or the notes of the private one. A public list that breaks off is still useful, and the rest
 * comes with the next sync. A private one is not: reports would be stored without their contact details, and no later sync adds those.
 */
async function readIssues(kind: 'public' | 'private', repo: string, token: string | undefined, warnings: string[]): Promise<Json[]> {
  const issues: Json[] = [];
  let auth = token;
  for (let page = 1; page <= MAX_PAGES[kind]; page++) {
    let status = 0;
    let headers: Headers | null = null;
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
      if (auth && kind === 'public' && [401, 403, 404, 429].includes(response.status)) {
        console.error('feedback sync: GitHub refused the token', response.status, (await response.text().catch(() => '')).slice(0, 300));
        warnings.push(`GitHub refused GITHUB_TOKEN (HTTP ${response.status}), so the public issues were read without it. Check the token: new reports may not reach GitHub either.`);
        auth = undefined;
        response = await get();
      }
      ({ status, headers } = response);
      if (response.ok) batch = await response.json();
      else console.error('feedback sync: GitHub answered', status, (await response.text().catch(() => '')).slice(0, 300));
    } catch (error) {
      console.error('feedback sync: GitHub request failed', error);
    }
    if (!Array.isArray(batch)) {
      if (kind === 'private' && (page > 1 || isTemporary(status, headers))) throw new GitHubReadError(status, 'private_sync_incomplete');
      if (page === 1) throw new GitHubReadError(status);
      warnings.push(`GitHub stopped answering after ${issues.length} issues. Run the sync again to get the rest.`);
      return issues;
    }
    issues.push(...batch.filter((item): item is Json => typeof item === 'object' && item !== null));
    if (batch.length < PAGE_SIZE) return issues;
  }
  if (kind === 'private') {
    console.error(`feedback sync: more than ${issues.length} private notes. Raise MAX_PAGES.private.`);
    throw new GitHubReadError(200, 'private_sync_incomplete');
  }
  warnings.push(`Only the newest ${issues.length} issues and pull requests of ${repo} were read.`);
  return issues;
}

/**
 * Every report in the public repository, oldest first, with the contact details from the private one. It throws when the public
 * issues cannot be read, and when the private notes can be read only in part. A private repository that refuses is only a warning.
 */
export async function readGitHubFeedback(config: FeedbackGitHubConfig): Promise<GitHubFeedback> {
  const warnings: string[] = [];
  const reports = (await readIssues('public', config.repo, config.token, warnings))
    .map((issue) => parseFeedbackIssue(issue, config.repo, config.siteOrigins))
    .filter((report) => report !== null)
    .sort((a, b) => a.number - b.number);

  const contacts = new Map<number, GitHubFeedbackContact>();
  const from = contactRepo(config);
  if (from.repo === undefined) {
    if (from.problem) warnings.push(from.problem);
    return { reports, contacts, warnings };
  }
  try {
    for (const issue of await readIssues('private', from.repo, from.token, warnings)) {
      const contact = await parsePrivateContact(issue, config.repo);
      if (contact) contacts.set(contact.number, contact);
    }
  } catch (error) {
    if (!(error instanceof GitHubReadError) || error.code === 'private_sync_incomplete') throw error;
    warnings.push(`Private contact details could not be read (HTTP ${error.status}). The public reports were still synced. ${CONTACTS_ONCE}`);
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
 * Deleted accounts: `accountKey` for each, and `emailHash` for a verified address. The private notes on GitHub still have the details
 * of these people, so without this list a sync would bring them back with any report that has no record. Migration 0012 is the same.
 */
export const ERASED_CONTACTS_DDL = `CREATE TABLE IF NOT EXISTS erased_contact_hashes (
  email_hash TEXT PRIMARY KEY,
  erased_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

/** `users.id` is AUTOINCREMENT, so no later account gets the id of a deleted one. '' for a sender without an account. */
export const accountKey = (userId: number): string => (userId ? `uid:${userId}` : '');

/** It replaces, because a row with the address of an account that was never verified (see `insertStatement`) must not stand in its way. */
export function eraseStatement(key: string): SqlStatement {
  return { sql: 'INSERT OR REPLACE INTO erased_contact_hashes (email_hash) VALUES (?1)', args: [key] };
}

/** The form saves a record and then files its issue, so the record is the older one. This allows for clocks that differ. */
const SAVED_BEFORE_S = 120;
const SAVED_AFTER_S = 60;

/**
 * A text without the characters that can change on the way through GitHub: white space, and those that `inert()` and `plain()` of
 * index.ts add or that older versions replaced (backslash, backtick, apostrophe, zero-width space). `squeezed` is the same in SQL.
 */
const squeeze = (value: string): string => value.replace(/[\t\n\r '\\`\u200B]/g, '');
const squeezed = (column: string): string => [9, 10, 13, 32, 39, 92, 96, 0x200B].reduce((sql, code) => `replace(${sql}, char(${code}), '')`, column);

/** A saved record without an issue that has the category of this report and comes from the same minutes. */
const saved = (category: string, createdAt: string): string => `public_issue_number IS NULL AND category = ${category}
    AND created_at BETWEEN datetime(${createdAt}, '-${SAVED_BEFORE_S} seconds') AND datetime(${createdAt}, '+${SAVED_AFTER_S} seconds')`;

/**
 * It also has the same words, so it is this report. The title does not count, because it can be changed on GitHub and different
 * reports can share one. It decides only when nothing else was written.
 */
const sameWords = (words: string, title: string): string => `${squeezed('excerpt')} = ${words} AND (${words} <> '' OR title = ${title})`;

/** Nothing but a title was written, and that is another one now. This can be the report unless the era or the page is different. */
const maybeRenamed = (era: string, page: string): string => `${squeezed('excerpt')} = ''
    AND (era = ${era} OR era = '' OR ${era} = '') AND (page_url = ${page} OR page_url = '' OR ${page} = '')`;
const canBeRenamed = (report: GitHubFeedbackReport): boolean => report.edited && squeeze(report.excerpt) === '';

const fits = (a: string, b: string): boolean => a === b || !a || !b;

/** The other reports from the same minutes and of the same category that `alike` finds. A record could belong to any of them. */
function twins(report: GitHubFeedbackReport, reports: readonly GitHubFeedbackReport[], alike: (other: GitHubFeedbackReport) => boolean): number[] {
  const at = ({ createdAt }: GitHubFeedbackReport): number => Date.parse(`${createdAt.replace(' ', 'T')}Z`) / 1000;
  return reports.filter((other) => other.number !== report.number && other.category === report.category
    && Math.abs(at(other) - at(report)) <= SAVED_BEFORE_S + SAVED_AFTER_S && alike(other)).map(({ number }) => number);
}

/** Links the record that `where` finds, if it is the only one and `sure` is true for it, and if none of `others` still waits for one. */
function linkStatement(report: GitHubFeedbackReport, where: string, args: [string, string], others: number[], sure = '1'): SqlStatement {
  return {
    sql: `UPDATE feedback_contacts SET public_issue_number = ?1, public_issue_url = ?2
WHERE id = (
  SELECT CASE WHEN COUNT(*) = 1 AND MIN(${sure}) THEN MIN(id) END FROM feedback_contacts
  WHERE ${saved('?3', '?4')}
    AND ${where}
) AND NOT EXISTS (SELECT 1 FROM feedback_contacts WHERE public_issue_number = ?1)${others.length ? `
AND (SELECT COUNT(DISTINCT public_issue_number) FROM feedback_contacts WHERE public_issue_number IN (${others.join(', ')})) = ${others.length}` : ''}
RETURNING id`,
    args: [report.number, report.url, report.category, report.createdAt, ...args],
  };
}

/**
 * Adds a report that no record can be. The contact details stay out when `erased_contact_hashes` has the account or an address of
 * the sender. The id of an account that exists is kept, so that deleting it later also clears this record.
 *
 * A draft of migration 0012 had a column `scope`. Its rows with 'account_only' are addresses that the deleted account had not
 * verified, so they say nothing about a later sender. In the lookup, `scope` is that column where the table has it, and otherwise
 * the one of `no_scope`, because SQLite looks for a name in the inner query first.
 */
function insertStatement(report: GitHubFeedbackReport, contact?: GitHubFeedbackContact): SqlStatement {
  const unlessErased = (value: string, empty = "''"): string => `CASE WHEN EXISTS (SELECT 1 FROM erased_contact_hashes WHERE email_hash IN (?14, ?15, ?16) AND scope <> 'account_only') THEN ${empty} ELSE ${value} END`;
  return {
    sql: `INSERT INTO feedback_contacts (
  public_issue_number, public_issue_url, name, email, account_email, user_id, category, title, excerpt, source_id, era, page_url, status, created_at
) SELECT ?1, ?2, ${['?3', '?4', '?5'].map((value) => unlessErased(value)).join(',\n  ')},
  ${unlessErased('(SELECT id FROM users WHERE id = ?17)', 'NULL')}, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13
FROM (SELECT 'all' AS scope) AS no_scope
WHERE NOT EXISTS (SELECT 1 FROM feedback_contacts WHERE public_issue_number = ?1)
  AND NOT EXISTS (SELECT 1 FROM feedback_contacts WHERE ${saved('?6', '?13')}
    AND (${sameWords('?18', '?7')}${canBeRenamed(report) ? ` OR ${maybeRenamed('?10', '?11')}` : ''}))
RETURNING id`,
    args: [
      report.number, report.url, contact?.name ?? '', contact?.email ?? '', contact?.accountEmail ?? '', report.category, report.title, report.excerpt,
      report.sourceId, report.era, report.pageUrl, report.status, report.createdAt,
      contact?.emailHash ?? '', contact?.accountHash ?? '', accountKey(contact?.accountId ?? 0), contact?.accountId ?? 0, squeeze(report.excerpt),
    ],
  };
}

/**
 * Brings in issues that no record has. First it links the records that the form saved while GitHub's answer got lost, and only then
 * adds the rest. It links only when one record and one issue fit each other. With more of either, a guess could give a report to the
 * wrong sender or lose one, so nothing is linked or added.
 */
export function importStatements(
  reports: readonly GitHubFeedbackReport[],
  contacts: ReadonlyMap<number, GitHubFeedbackContact>,
): Array<SqlStatement & { counts: 'imported' | 'updated' }> {
  const words = ({ excerpt, title }: GitHubFeedbackReport): string => squeeze(excerpt) || `title ${title}`;
  return [
    ...reports.map((report) => ({
      ...linkStatement(report, sameWords('?5', '?6'), [squeeze(report.excerpt), report.title], twins(report, reports, (other) => words(other) === words(report))),
      counts: 'updated' as const,
    })),
    // After the exact titles, so that a record whose own issue is known no longer counts. The era or the page has to agree.
    ...reports.filter(canBeRenamed).map((report) => ({
      ...linkStatement(
        report,
        maybeRenamed('?5', '?6'),
        [report.era, report.pageUrl],
        twins(report, reports, (other) => canBeRenamed(other) && fits(other.era, report.era) && fits(other.pageUrl, report.pageUrl)),
        "(era = ?5 AND era <> '') OR (page_url = ?6 AND page_url <> '')",
      ),
      counts: 'updated' as const,
    })),
    ...reports.map((report) => ({ ...insertStatement(report, contacts.get(report.number)), counts: 'imported' as const })),
  ];
}

/**
 * Adds the address of the issue to a record that has none. It must never add a name or an email address: a record without them
 * may belong to somebody who deleted their account, and then they were erased on purpose. Only `importStatements` takes them.
 */
export function urlStatement(report: GitHubFeedbackReport): SqlStatement {
  return {
    sql: `UPDATE feedback_contacts SET public_issue_url = ?2
WHERE id = (SELECT MIN(id) FROM feedback_contacts WHERE public_issue_number = ?1) AND public_issue_url = ''
RETURNING id`,
    args: [report.number, report.url],
  };
}

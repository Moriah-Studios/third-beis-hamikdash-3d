#!/usr/bin/env node
/**
 * Copies the in-app feedback issues on GitHub into `feedback_contacts` by hand, for when the "Sync GitHub" button of `/admin`
 * cannot be used. It reads issues with the same code as that button (`worker/feedbackGithub.ts`), and only reads: without
 * `--sql` it prints a summary, and with `--sql` it writes a file for you to run.
 *
 * Usage:
 *   node scripts/backfill-github-feedback.mjs                              # summary, nothing is written
 *   node scripts/backfill-github-feedback.mjs --sql feedback.sql           # SQL file, public details only
 *   node scripts/backfill-github-feedback.mjs --with-private --sql feedback.sql
 *   npx wrangler d1 execute mikdash-db --remote --file feedback.sql
 *
 * The SQL can run more than once. It adds nothing twice and never changes a status, a text or a reply.
 *
 * `--with-private` adds the names and email addresses from PRIVATE_GITHUB_REPO, but only to records that the SQL creates. A record
 * that exists never gets them, because they may have been erased when somebody deleted their account. A new record gets them only
 * when their address is not in `erased_contact_hashes` of the database. If the private notes cannot all be read, no file is written.
 * Keep that SQL file out of the repository, and delete it afterwards. Only you can read it.
 *
 * Reports with the same words from the same minutes may be left out, because it is not clear which saved record belongs to which
 * issue. The button names them.
 *
 * Tokens: GITHUB_TOKEN and PRIVATE_GITHUB_TOKEN, or else the login of the `gh` command.
 */
import { spawnSync } from 'node:child_process';
import fs, { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { ERASED_CONTACTS_DDL, GitHubReadError, insertStatement, linkStatement, readGitHubFeedback, urlStatement } from '../worker/feedbackGithub.ts';

const SITES = ['https://mikdash.app', 'https://mikdash.farbreng.org'];

/** A statement with its values written out, for a file that cannot bind them. */
function inline({ sql, args }) {
  const literal = (value) => (typeof value === 'number' ? String(value) : `'${value.replace(/'/g, "''")}'`);
  return `${sql.replace(/\nRETURNING id$/, '').replace(/\?(\d+)/g, (_, n) => literal(args[n - 1]))};`;
}

export function feedbackSql({ reports, contacts }) {
  return [`${ERASED_CONTACTS_DDL};`, ...reports.flatMap((report) => [
    `-- #${report.number}`,
    ...[linkStatement(report), insertStatement(report, contacts.get(report.number)), urlStatement(report)].map(inline),
  ])].join('\n') + '\n';
}

/** The mode in `open` counts only for a new file, so an existing one gets it before it has any content. */
export function writePrivateFile(file, content) {
  const fd = fs.openSync(file, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC, 0o600);
  try {
    fs.fchmodSync(fd, 0o600);
    fs.writeFileSync(fd, content);
  } finally {
    fs.closeSync(fd);
  }
}

/** Says only whether there are contact details, so that the summary can be shared. */
export function feedbackSummary({ reports, contacts, warnings }) {
  return [
    ...reports.map((r) => `#${r.number}  ${r.createdAt}  ${r.status.padEnd(8)}  ${r.category.padEnd(10)}  ${contacts.has(r.number) ? 'contact   ' : 'no contact'}  ${r.title}`),
    `${reports.length} feedback issues, ${reports.filter((r) => contacts.has(r.number)).length} with contact details`,
    ...warnings.map((warning) => `Warning: ${warning}`),
  ].join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { sql: { type: 'string' }, 'with-private': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (values.help) {
    console.log(readFileSync(import.meta.filename, 'utf8').match(/\/\*\*\n([\s\S]*?)\n \*\//)[1].replace(/^ \* ?/gm, ''));
    return;
  }
  const { vars } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'wrangler.jsonc'), 'utf8'));
  const token = process.env.GITHUB_TOKEN || spawnSync('gh', ['auth', 'token'], { encoding: 'utf8' }).stdout?.trim() || undefined;
  const found = await readGitHubFeedback({
    repo: vars.GITHUB_REPO,
    token,
    ...(values['with-private'] ? { privateRepo: vars.PRIVATE_GITHUB_REPO, privateToken: process.env.PRIVATE_GITHUB_TOKEN || token } : {}),
    siteOrigins: new Set(SITES),
  });
  console.log(feedbackSummary(found));
  if (values.sql) {
    writePrivateFile(values.sql, feedbackSql(found));
    console.log(`Wrote ${resolve(values.sql)}`);
  } else {
    console.log('Nothing was written. Use --sql <file> for the SQL.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main();
  } catch (error) {
    if (!(error instanceof GitHubReadError)) throw error;
    console.error(`${error.message} Nothing was written. Try again later.`);
    process.exitCode = 1;
  }
}

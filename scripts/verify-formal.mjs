#!/usr/bin/env node
/**
 * Exact-rational formal verifier for the blueprints and the Shittos.
 *
 * Loads src/specs/formalVerifier.ts through Vite SSR (as scripts/test.mjs does), runs `runFormalVerification()`,
 * prints a proof table, and exits 0 when every theorem holds, else 1 with each counterexample.
 *
 * Usage: node scripts/verify-formal.mjs [--json]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const asJson = process.argv.includes('--json');

const vite = await createServer({
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  logLevel: 'silent',
});

let report;
const started = performance.now();
try {
  const { runFormalVerification } = await vite.ssrLoadModule('/src/specs/formalVerifier.ts');
  report = runFormalVerification();
  if (report.theoremCount !== 15 || ![14, 15].every((id) => report.theorems.some((t) => t.id === id && t.checks > 0))) {
    throw new Error('The proof suite must include the preset and pairwise architecture checks (T14, T15).');
  }
} catch (error) {
  console.error('verify-formal: the verifier could not run:', error);
  await vite.close();
  process.exit(1);
}
await vite.close();
const ms = Math.round(performance.now() - started);

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.passed ? 0 : 1);
}

const rows = report.theorems.map((t) => [`T${t.id}`, t.name, String(t.checks), t.passed ? 'PROVED' : 'FAILED']);
const head = ['#', 'theorem', 'checks', 'status'];
const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
const line = (cells) => cells.map((c, i) => (i === 2 ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join(' | ');

console.log('Exact-rational formal verification (BigInt)\n');
console.log(line(head));
console.log(widths.map((w) => '-'.repeat(w)).join('-+-'));
for (const r of rows) console.log(line(r));
console.log('');
for (const t of report.theorems) console.log(`T${t.id}  ${t.source}\n     ${t.detail}`);
const totalChecks = report.theorems.reduce((n, t) => n + t.checks, 0);
console.log('');
console.log(`theorems: ${report.theorems.filter((t) => t.passed).length}/${report.theoremCount} proved · exact checks: ${totalChecks}`);
console.log(`covering array: ${report.coveringConfigsTested} configurations · presets: ${report.presetsTested} · ${ms} ms`);

if (!report.passed) {
  console.error(`\nFAILED: ${report.failures.length} counterexample(s)`);
  for (const f of report.failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('\nAll theorems proved.');
process.exit(0);

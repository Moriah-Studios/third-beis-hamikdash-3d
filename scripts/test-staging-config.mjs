#!/usr/bin/env node
/**
 * Verifies staging environment configuration (`wrangler.jsonc`) and Worker SEO isolation
 * (`worker/index.ts`) so staging never writes to production D1/Analytics and is never indexed.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const root = process.cwd();
const wrangler = JSON.parse(readFileSync(resolve(root, 'wrangler.jsonc'), 'utf8'));

assert.ok(wrangler.assets.run_worker_first.includes('/robots.txt'), 'wrangler.jsonc must route /robots.txt through Worker');
assert.ok(wrangler.env?.staging, 'wrangler.jsonc missing env.staging');
const stg = wrangler.env.staging;
assert.equal(stg.name, 'third-beis-hamikdash-3d-staging');
assert.equal(stg.vars.ENVIRONMENT, 'staging');
assert.equal(stg.vars.ALLOWED_ORIGIN, 'https://staging.mikdash.app');
assert.notEqual(stg.d1_databases[0].database_id, wrangler.d1_databases[0].database_id, 'staging D1 must be isolated from prod D1');
assert.equal(stg.d1_databases[0].database_name, 'mikdash-db-preview');
assert.notEqual(stg.analytics_engine_datasets[0].dataset, wrangler.analytics_engine_datasets[0].dataset, 'staging analytics must be isolated from prod');
assert.equal(stg.routes?.[0]?.pattern, 'staging.mikdash.app');
assert.equal(stg.routes?.[0]?.custom_domain, true);
// Only production may hold the contact details of real senders.
assert.ok(wrangler.vars.PRIVATE_GITHUB_REPO);
assert.ok(!('PRIVATE_GITHUB_REPO' in stg.vars) && !('PRIVATE_GITHUB_REPO' in wrangler.previews.vars), 'staging and previews must not know the private feedback repository');

const vite = await createServer({
  root,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});

try {
  const mod = await vite.ssrLoadModule('/worker/index.ts');
  const worker = mod.default;
  const mockAssets = {
    async fetch(req) {
      const p = new URL(req.url).pathname;
      if (p === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { status: 200, headers: { 'Content-Type': 'text/plain' } });
      return new Response('<html>ok</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    },
  };

  // 1. Production mikdash.app keeps Allow robots.txt and no X-Robots-Tag
  const prodRobots = await worker.fetch(new Request('https://mikdash.app/robots.txt'), { ASSETS: mockAssets });
  assert.match(await prodRobots.text(), /Allow: \//);
  assert.equal(prodRobots.headers.get('X-Robots-Tag'), null);

  const prodHome = await worker.fetch(new Request('https://mikdash.app/'), { ASSETS: mockAssets });
  assert.equal(prodHome.headers.get('X-Robots-Tag'), null);

  // 2. Staging host returns Disallow: / and X-Robots-Tag: noindex, nofollow
  const stgRobots = await worker.fetch(new Request('https://staging.mikdash.app/robots.txt'), { ASSETS: mockAssets, ENVIRONMENT: 'staging' });
  assert.equal(stgRobots.status, 200);
  assert.equal(await stgRobots.text(), 'User-agent: *\nDisallow: /\n');
  assert.equal(stgRobots.headers.get('X-Robots-Tag'), 'noindex, nofollow');

  const stgHome = await worker.fetch(new Request('https://staging.mikdash.app/'), { ASSETS: mockAssets, ENVIRONMENT: 'staging' });
  assert.equal(stgHome.headers.get('X-Robots-Tag'), 'noindex, nofollow');

  // 3. Preview *.workers.dev host also blocks indexing automatically even without ENVIRONMENT var
  const previewRobots = await worker.fetch(new Request('https://staging-third-beis-hamikdash-3d.example.workers.dev/robots.txt'), { ASSETS: mockAssets });
  assert.equal(await previewRobots.text(), 'User-agent: *\nDisallow: /\n');
  assert.equal(previewRobots.headers.get('X-Robots-Tag'), 'noindex, nofollow');

  console.log('STAGING CONFIG & WORKER NOINDEX CHECKS PASSED');
} finally {
  await vite.close();
}

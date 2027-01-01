#!/usr/bin/env node
/**
 * Unified regression guard runner (`npm run test:guards`).
 *
 * Executes every standalone Node/Vite-SSR regression suite serially so fixes
 * across archaeology, halacha, Kedushah zones, walkability, coplanar geometry,
 * Keilim Studio craft, Blood WASM, UI hardening, and visitor analytics never
 * silently regress on future commits.
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const GUARDS = [
  ['scripts/test-archaeology-city-fixes.mjs'],
  ['scripts/test-archaeology-studio-fixes.mjs'],
  ['scripts/test-blood-shittos.mjs'],
  ['scripts/test-chambers-step0.mjs'],
  ['scripts/test-css-blur-mobile-hud.mjs'],
  ['scripts/test-daily-learning.mjs'],
  ['scripts/test-daily-learning-ui.mjs'],
  ['scripts/test-early-eras-paroches-fixes.mjs'],
  ['scripts/test-esrog-story.mjs'],
  ['scripts/test-feedback-d1-first-and-sync.mjs'],
  ['scripts/test-givon-tunnel-and-large-amah.mjs'],
  ['scripts/test-halacha-audit-fixes.mjs'],
  ['scripts/test-cycle12-stoa-microlife-movie.mjs'],
  ['scripts/test-cycle15a-fixes-tevilah-biomech.mjs'],
  ['scripts/test-cycle15b-reef-strata-lod-impostors.mjs'],
  ['scripts/test-cycle16a-blood-ribbon-rigged-wiring.mjs'],
  ['scripts/test-cycle16b-solid-cutaway-shader-palms.mjs'],
  ['scripts/test-cycle17a-shlishi-rigged-humans.mjs'],
  ['scripts/test-cycle17b-guards-polish.mjs'],
  ['scripts/test-cycle18a-biblical-rigged-humans.mjs'],
  ['scripts/test-cycle18b-forge-finale-rocks-ornaments.mjs'],
  ['scripts/test-cycle19a-forge-v2-kohanim.mjs'],
  ['scripts/test-cycle19b-forge-v2-levi.mjs'],
  ['scripts/test-cycle20a-forge-v2-pilgrims-shlishiman.mjs'],
  ['scripts/test-cycle20b-forge-v2-shlishiwoman-biblical.mjs'],
  ['scripts/test-cycle21a-forge-v2-bull-lamb-ram.mjs'],
  ['scripts/test-cycle21b-forge-v2-goat-dove-rooster.mjs'],
  ['scripts/test-cycle22-mantaflow-blood-fluid.mjs', '--skip-browser'],
  ['scripts/test-cycle23-boot-zero-freeze.mjs'],
  ['scripts/test-mobile-crowd-avodah-guards.mjs'],
  ['scripts/test-foreground-lod-guard.mjs'],
  ['scripts/test-forge-phase1-animals.mjs'],
  ['scripts/test-forge-phase2-humans.mjs'],
  ['scripts/test-forge-phase3-botanicals-props.mjs'],
  ['scripts/test-photoreal-jerusalem-c14a.mjs'],
  ['scripts/test-herodian-shader-kiyor-and-p6-ui.mjs'],
  ['scripts/test-ir-david-gihon-sculpt.mjs'],
  ['scripts/test-kedushah-korbanos-fixes.mjs'],
  ['scripts/test-keilim-craft.mjs'],
  ['scripts/test-loader-interactive.mjs'],
  ['scripts/test-maaseh-choshev-shittah.mjs'],
  ['scripts/test-modern-jerusalem-full.mjs'],
  ['scripts/test-render-polish-traa.mjs', '--math'],
  ['scripts/test-sacred-vessels-halacha.mjs'],
  ['scripts/test-sheni-azarah-chamber-interiors.mjs'],
  ['scripts/test-shlishi-coplanar.mjs'],
  ['scripts/test-mount-elevations-huldah-xray.mjs'],
  ['scripts/test-p1-p7-world-halacha-grounding.mjs'],
  ['scripts/test-shlishi-parapets-lintels-nashim.mjs'],
  ['scripts/test-seo-routes.mjs'],
  ['scripts/test-settings-people-toggles.mjs'],
  ['scripts/test-staging-config.mjs'],
  ['scripts/test-ten-gezeiros-and-city-grounding.mjs'],
  ['scripts/test-todays-platform-masonry-kotel-grounding.mjs'],
  ['scripts/test-ui-polish-hardening.mjs'],
  ['scripts/test-visitor-analytics.mjs'],
  ['scripts/test-walkability-gedalyah-fixes.mjs'],
  ['scripts/test-webgpu-shadow-godray.mjs'],
  ['scripts/test-yechezkel-arch-fixes.mjs'],
];

const started = Date.now();
for (let i = 0; i < GUARDS.length; i++) {
  const [script, ...args] = GUARDS[i];
  const label = `[${i + 1}/${GUARDS.length}] ${[script, ...args].join(' ')}`;
  const t0 = Date.now();
  process.stdout.write(`\n=== ${label} ===\n`);
  const res = spawnSync(process.execPath, [resolve(script), ...args], {
    stdio: 'inherit',
    env: process.env,
  });
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  if (res.status !== 0) {
    process.stderr.write(`\nFAIL ${label} (exit ${res.status ?? res.signal}, ${sec}s)\n`);
    process.exit(res.status ?? 1);
  }
  process.stdout.write(`OK ${label} (${sec}s)\n`);
}

const totalSec = ((Date.now() - started) / 1000).toFixed(1);
process.stdout.write(`\nALL ${GUARDS.length} REGRESSION GUARDS PASSED (${totalSec}s)\n`);

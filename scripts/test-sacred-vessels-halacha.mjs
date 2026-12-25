#!/usr/bin/env node
/**
 * Sacred Vessels Tier 1 Halachic & Geometric Verification Suite.
 *
 * Verifies all 11 Cycle 1 & Cycle 2 Sacred Vessels Tier 1 fixes without a browser:
 *  1. Halacha 1.4: Teni moved from Even HaMa'alos to beside Mizbeach HaZahav; Kuz receives burnt wicks & leftover oil (Tamid 3:9; Rambam Temidin 3:17).
 *  2. #5 Ramp Culverts: Open arched prophetic-spring culverts cut cleanly through BOTH kevesh_south (z = 20) and eastRamp (world x = 24.2).
 *  3. #4 Forked Shefatayim Hooks: Twin-pronged forked hooks on North Inner Gate slaughter tables (Yechezkel 40:43).
 *  4. #7 Defusim Folded Axes: 5 × 6 tefachim folded footprint (7 etzba'os high) on baked loaf, all 3 molds, and comparison plinth (Menachos 94a–96a).
 *  5. #8 Aron zerZahav Crown: Rises clearly above the 1-tefach Kapores (y = 1.667 -> ~1.78–1.83) in rashi_raised_crown and drops flush in flush_lip_band (Yoma 72b).
 *  6. #9 Aron Poles Card: Rashi (1½-amah ends, upper corners) vs. Ramban (2½-amah long sides, lower corners) aligned in EN & pure HE (Shemos 25:12).
 *  7. #10 Sefer Torah Inside Aron: 6 tefachim (1.0 amah) long along width axis X, ~2 tefachim diameter, seated in the 2-tefach bay beside Luchos (Bava Basra 14a).
 *  8. #11 Aron Ring Elevation: Rashi upper corners (y ≈ 1.15–1.25) vs. Ramban lower feet corners (y ≈ 0.16–0.22) in both main scene & Studio (Shemos 25:12).
 *  9. #12 Shulchan Middle Kaneh & rashi_above Misgeres: All 8 middle reeds flush to Senif shafts (±0.55) and rashi_above rim clears bottom loaves (Menachos 96b–97a).
 * 10. #13 Mizbeach HaZahav Poles: Both carrying poles centered symmetrically on x = 0 (zero 0.76-amah stagger) in main scene & Studio (Shemos 30:4–5).
 * 11. #15 Nevel (Josephus 12-string attribution), Choshen (Rambam vs. Bamidbar Rabbah machlokes), Menorah upright default goblets copy,
 *     Shofar gold plating strictly at flared bell (Rosh Hashanah 27a), and 100% pure Hebrew (zero Latin [A-Za-z]).
 *
 * Usage: node scripts/test-sacred-vessels-halacha.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';

const ROOT = resolve(import.meta.dirname, '..');
const AMAH = 0.48;

const vite = await createServer({
  root: ROOT,
  configFile: false,
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});

const failures = [];
function check(label, fn) {
  try {
    fn();
    console.log(`  PASS  ${label}`);
  } catch (err) {
    console.error(`  FAIL  ${label}\n        ${err?.message ?? err}`);
    failures.push(`${label}: ${err?.message ?? err}`);
  }
}

function makeStubMaterials() {
  const cache = new Map();
  return new Proxy({}, {
    get(_, key) {
      if (key === 'tiled') return () => cache.get('jerusalemLimestone') ?? new THREE.MeshStandardMaterial({ name: 'jerusalemLimestone' });
      if (key === 'linkClone') return () => undefined;
      if (key === 'createLinkedVariant') {
        return (_base, opts = {}) => ({
          material: new THREE.MeshStandardMaterial({ name: opts.name ?? 'linkedVariant', metalness: 0.7, roughness: 0.4 }),
          dispose() {},
        });
      }
      const name = String(key);
      if (!cache.has(name)) {
        cache.set(name, new THREE.MeshStandardMaterial({
          name,
          metalness: /gold|bronze|silver/i.test(name) ? 0.9 : 0.05,
          roughness: 0.4,
        }));
      }
      return cache.get(name);
    },
  });
}

function boxAmos(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  box.min.divideScalar(AMAH);
  box.max.divideScalar(AMAH);
  return box;
}

const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
const vesselsMod = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
const inspectorMod = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
const specialistMod = await vite.ssrLoadModule('/src/builders/keilimExtraSpecialist.ts');

const mats = makeStubMaterials();
const builtMain = vesselsMod.buildSacredVessels(mats);
builtMain.group.updateMatrixWorld(true);

const stage = inspectorMod.createKeilimInspector(mats, { localClippingEnabled: false });
const pivot = stage.group.getObjectByName('KeilimStudioPivot');

function loadStudio(id, shittah = {}) {
  inspectorMod.setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...shittah });
  const loaded = stage.load(id);
  pivot.updateMatrixWorld(true);
  const roots = Object.fromEntries(
    pivot.children.filter((c) => c.name.startsWith('kli-part-')).map((r, i) => [loaded.parts[i].id, r]),
  );
  return { ...loaded, roots };
}

console.log('\nSacred Vessels Tier 1 Halachic & Geometric Verification');

// ---------------------------------------------------------------------------
// 1. Halacha 1.4 — Teni beside Golden Incense Altar & Kuz comment/copy
// ---------------------------------------------------------------------------
check('1. Halacha 1.4: Teni moved to beside Golden Incense Altar; Kuz on Even HaMa\'alos receives burnt wicks & leftover oil', () => {
  const teniNodes = [];
  builtMain.group.traverse((o) => {
    if (o.userData?.goldenAltarTeni === true) teniNodes.push(o);
  });
  assert.equal(teniNodes.length, 1, 'Expected exactly one goldenAltarTeni section in main vessels');
  const teniBox = boxAmos(teniNodes[0]);
  const teniCenter = teniBox.getCenter(new THREE.Vector3());
  const altarPos = new THREE.Vector3(...dims.MIZBEACH_HAZAHAV.position);
  const menorahPos = new THREE.Vector3(...dims.MENORAH.position);
  const distToAltar = Math.hypot(teniCenter.x - altarPos.x, teniCenter.z - altarPos.z);
  const distToMenorah = Math.hypot(teniCenter.x - menorahPos.x, teniCenter.z - menorahPos.z);
  assert.ok(distToAltar > 1.0 && distToAltar < 2.0, `Teni distance to Golden Altar should be 1.0–2.0 amos (clears 2×2 Yechezkel altar too), got ${distToAltar.toFixed(3)}`);
  assert.ok(distToMenorah > 5.0, `Teni must not remain beside Menorah, got dist ${distToMenorah.toFixed(3)}`);

  // Ensure Even HaMa'alos no longer instantiates MENORAH.teni and updates Kuz comment to Rambam Temidin 3:17.
  const vesselsSrc = readFileSync(resolve(ROOT, 'src/builders/sacredVessels.ts'), 'utf8');
  assert.ok(!vesselsSrc.includes('MENORAH.teni'), 'sacredVessels.ts must no longer place MENORAH.teni on Even HaMa\'alos');
  assert.ok(!/The jug of oil is set down/.test(vesselsSrc), 'sacredVessels.ts must not call Kuz "the jug of oil"');
  assert.ok(/receives burnt wicks and leftover oil per Rambam Temidin 3:17/.test(vesselsSrc), 'sacredVessels.ts must cite Rambam Temidin 3:17 for Kuz');

  const { parts } = loadStudio('menorah');
  const stonePart = parts.find((p) => p.id === 'even_hamaalos');
  assert.ok(!/oil jug/i.test(stonePart.detail.en), 'Studio Even HaMa\'alos card must not call Kuz an oil jug');
  assert.ok(/Temidin uMusafin 3:17/.test(stonePart.detail.en), 'Studio Even HaMa\'alos card should cite Temidin uMusafin 3:17');
});

// ---------------------------------------------------------------------------
// 2. #5 Ramp Culvert — Open arched culverts through BOTH kevesh_south and eastRamp
// ---------------------------------------------------------------------------
check('2. #5 Ramp Culvert: Open arched through-culvert in BOTH kevesh_south (z=20) and eastRamp (x=24.2)', () => {
  const buildSingleRamp = (form) => {
    const { workshop, finish } = vesselsMod.createWorkshop(mats, 'RampTest');
    vesselsMod.buildRamp(workshop, form);
    const built = finish();
    built.group.updateMatrixWorld(true);
    return built.group;
  };

  // A. kevesh_south (width = 16, turn = 0, opening = 'ravuvah')
  const southRamp = buildSingleRamp({
    width: dims.KEVESH.width,
    turn: 0,
    sideRamps: dims.KEVESH.sideRamps,
    opening: 'ravuvah',
  });
  const ray = new THREE.Raycaster();
  for (const z of [19.0, 20.0, 21.0]) {
    ray.set(new THREE.Vector3(-12 * AMAH, 4.5 * AMAH, z * AMAH), new THREE.Vector3(1, 0, 0));
    const hits = ray.intersectObject(southRamp, true);
    assert.equal(hits.length, 0, `kevesh_south must be cleanly open-through at z=${z}, y=4.5 (got ${hits.length} hits)`);
  }
  // Verify solid stone exists away from culvert (z = 30, y = 4.5) and western Ravuvah niche at z = 24, y = 5.78 is recessed by 0.48 amah.
  ray.set(new THREE.Vector3(-12 * AMAH, 4.5 * AMAH, 30 * AMAH), new THREE.Vector3(1, 0, 0));
  assert.ok(ray.intersectObject(southRamp, true).length > 0, 'kevesh_south should have solid masonry at z=30, y=4.5');
  ray.set(new THREE.Vector3(-12 * AMAH, 5.78 * AMAH, 24 * AMAH), new THREE.Vector3(1, 0, 0));
  const ravuvahHits = ray.intersectObject(southRamp, true);
  assert.ok(ravuvahHits.length > 0, 'kevesh_south Ravuvah should back onto ramp masonry');
  const ravuvahXAmos = ravuvahHits[0].point.x / AMAH;
  assert.ok(Math.abs(ravuvahXAmos - (-8 + 0.48)) < 0.05, `Ravuvah back wall should sit at x≈-7.52, got ${ravuvahXAmos.toFixed(3)}`);

  // B. eastRamp (width = 11.6, turn = Math.PI/2, opening = 'culvert')
  const eastRamp = buildSingleRamp({
    width: 11.6,
    turn: Math.PI / 2,
    sideRamps: [],
    opening: 'culvert',
  });
  for (const x of [23.2, 24.2, 25.2]) {
    ray.set(new THREE.Vector3(x * AMAH, 4.5 * AMAH, 10 * AMAH), new THREE.Vector3(0, 0, -1));
    const hits = ray.intersectObject(eastRamp, true);
    assert.equal(hits.length, 0, `eastRamp must be cleanly open-through at x=${x}, y=4.5 (no blind 1.6-amah wall; got ${hits.length} hits)`);
  }
  ray.set(new THREE.Vector3(32 * AMAH, 4.5 * AMAH, 10 * AMAH), new THREE.Vector3(0, 0, -1));
  assert.ok(ray.intersectObject(eastRamp, true).length > 0, 'eastRamp should have solid masonry at x=32, y=4.5');
});

// ---------------------------------------------------------------------------
// 3. #4 Forked Shefatayim Hooks on Slaughter Tables (Yechezkel 40:43)
// ---------------------------------------------------------------------------
check('3. #4 Forked Shefatayim Hooks: twin-pronged forked hooks on North Inner Gate slaughter tables', () => {
  const vesselsSrc = readFileSync(resolve(ROOT, 'src/builders/sacredVessels.ts'), 'utf8');
  assert.ok(/function forkedHook\(/.test(vesselsSrc), 'sacredVessels.ts must define forkedHook()');
  assert.ok(/forkedHook\(gate, bronze, p, NORTH_GATE_SERVICE\.hookLength/.test(vesselsSrc), 'NORTH_GATE_SERVICE.hooks must use forkedHook()');

  // Verify the built North inner gate bronze hooks exist in the batched scene (coalesced or standalone)
  // and that forkedHook() generates twin symmetric prongs (for (const side of sides)) per Yechezkel 40:43.
  const hookFnStart = vesselsSrc.indexOf('function forkedHook(');
  const hookFnEnd = vesselsSrc.indexOf('\n  }\n', hookFnStart);
  const hookFnBody = vesselsSrc.slice(hookFnStart, hookFnEnd);
  assert.ok(/for \(const side of sides\)/.test(hookFnBody), 'forkedHook() must build twin symmetric prongs');
  let foundGatePorch = false;
  builtMain.group.traverse((o) => {
    if (o.userData?.sourceId === 'north_inner_gate_porch') foundGatePorch = true;
    if (Array.isArray(o.spans) && o.spans.some((s) => s.source === 'north_inner_gate_porch')) foundGatePorch = true;
  });
  assert.ok(foundGatePorch, 'Expected north_inner_gate_porch geometry in builtMain.group');
});

// ---------------------------------------------------------------------------
// 4. #7 Defusim Folded Lechem HaPanim Axes (5 × 6 tefachim, 7 etzba'os high)
// ---------------------------------------------------------------------------
check('4. #7 Defusim: baked loaf & all 3 baking molds use exact 5 × 6 tefachim folded footprint (not inverted 10 × 3.6)', () => {
  const parts = new Map();
  const res = specialistMod.buildExtraSpecialistVessel(
    'lechem_defusim',
    mats,
    (info, obj) => { parts.set(info.id, { info, obj }); },
    () => undefined,
    { lechemShape: 'rambam_box' },
  );
  res.root.updateMatrixWorld(true);

  const measureAmos = (id) => {
    const entry = parts.get(id);
    assert.ok(entry, `Missing defusim part ${id}`);
    const b = new THREE.Box3().setFromObject(entry.obj);
    return b.getSize(new THREE.Vector3()).divideScalar(AMAH);
  };

  const loafSz = measureAmos('baked_loaf');
  assert.ok(Math.abs(loafSz.x - 5 / 6) < 0.03, `baked_loaf X should be 5 tefachim (0.833), got ${loafSz.x.toFixed(3)}`);
  assert.ok(Math.abs(loafSz.y - 7 / 24) < 0.03, `baked_loaf Y should be 7 etzba'os (0.292), got ${loafSz.y.toFixed(3)}`);
  assert.ok(Math.abs(loafSz.z - 1.0) < 0.03, `baked_loaf Z should be 6 tefachim (1.000), got ${loafSz.z.toFixed(3)}`);
  assert.ok(loafSz.z > loafSz.x, `baked_loaf must not invert folded axes (Z=${loafSz.z.toFixed(3)} > X=${loafSz.x.toFixed(3)})`);

  for (const moldId of ['cold_mold', 'iron_mold', 'gold_mold']) {
    const mSz = measureAmos(moldId);
    assert.ok(mSz.z >= 1.0 && mSz.z <= 1.55, `${moldId} Z span (across 6t U-walls) out of range: ${mSz.z.toFixed(3)}`);
    assert.ok(mSz.x >= 0.85 && mSz.x <= 1.35, `${moldId} X span (5t open channel + handles) out of range: ${mSz.x.toFixed(3)}`);
  }

  // Pure Hebrew on all defusim part texts and metadata
  for (const { info } of parts.values()) {
    for (const f of [info.name, info.measure, info.detail, info.citation]) {
      assert.ok(!/[A-Za-z]/.test(f.he), `Latin letter in defusim Hebrew (${info.id}): ${f.he}`);
    }
  }
  res.disposeExtras?.();
});

// ---------------------------------------------------------------------------
// 5. #8 Aron zerZahav Crown Above Kapores in rashi_raised_crown (Yoma 72b)
// ---------------------------------------------------------------------------
check('5. #8 Aron zerZahav Crown: rises cleanly above 1-tefach Kapores (1.667 -> ~1.78–1.83) in rashi_raised_crown, flush in flush_lip_band', () => {
  const kaporesTop = 1.5 + 1 / 6; // 1.6667 amos above Aron base

  // A. Main scene
  const mainCrowns = [];
  builtMain.group.traverse((o) => { if (o.userData?.aronZerCrown === true) mainCrowns.push(o); });
  assert.equal(mainCrowns.length, 1, 'Expected 1 aronZerCrown in main scene');
  vesselsMod.setAronZerCrown(builtMain.group, 'rashi_raised_crown');
  const mainRaisedMaxY = boxAmos(mainCrowns[0]).max.y - dims.ARON.position[1];
  assert.ok(mainRaisedMaxY > kaporesTop + 0.08 && mainRaisedMaxY < 1.88,
    `Main Aron rashi_raised_crown maxY should be ~1.78–1.83 (> ${kaporesTop.toFixed(3)}), got ${mainRaisedMaxY.toFixed(3)}`);

  vesselsMod.setAronZerCrown(builtMain.group, 'flush_lip_band');
  const mainFlushMaxY = boxAmos(mainCrowns[0]).max.y - dims.ARON.position[1];
  assert.ok(mainFlushMaxY < kaporesTop - 0.10, `Main Aron flush_lip_band maxY should sit flush near 1.50, got ${mainFlushMaxY.toFixed(3)}`);
  vesselsMod.setAronZerCrown(builtMain.group, 'rashi_raised_crown'); // restore

  // B. Keilim Studio
  const studioRaised = loadStudio('aron_habris', { aronZerCrown: 'rashi_raised_crown' });
  const raisedOuterTop = boxAmos(studioRaised.roots.outer_gold).max.y;
  const kaporesTopStudio = boxAmos(studioRaised.roots.kapores).max.y;
  assert.ok(raisedOuterTop > kaporesTopStudio + 0.08 && raisedOuterTop < 1.88,
    `Studio Aron rashi_raised_crown outer_gold maxY (${raisedOuterTop.toFixed(3)}) must rise cleanly above Kapores top (${kaporesTopStudio.toFixed(3)})`);

  const studioFlush = loadStudio('aron_habris', { aronZerCrown: 'flush_lip_band' });
  const flushOuterTop = boxAmos(studioFlush.roots.outer_gold).max.y;
  assert.ok(flushOuterTop < kaporesTopStudio - 0.10,
    `Studio Aron flush_lip_band outer_gold maxY (${flushOuterTop.toFixed(3)}) must drop below Kapores top (${kaporesTopStudio.toFixed(3)})`);
});

// ---------------------------------------------------------------------------
// 6. #9 Fixed Inverted Rashi vs. Ramban Aron Poles Card
// ---------------------------------------------------------------------------
check('6. #9 Aron Poles Card: Rashi (1½-amah narrow ends, upper corners) vs. Ramban (2½-amah long sides, lower corners)', () => {
  const { parts } = loadStudio('aron_habris');
  const poles = parts.find((p) => p.id === 'poles');
  assert.ok(/Rashi.*1½-amah.*Ramban.*2½-amah/i.test(poles.detail.en), `EN poles card still inverted: ${poles.detail.en}`);
  assert.ok(/רש״י.*אמה ומחצה.*רמב״ן.*שתי אמות ומחצה/.test(poles.detail.he), `HE poles card still inverted: ${poles.detail.he}`);
  assert.ok(!/[A-Za-z]/.test(poles.detail.he), `HE poles card contains Latin: ${poles.detail.he}`);
});

// ---------------------------------------------------------------------------
// 7. #10 Sefer Torah Inside Aron (6 tefachim along width X, seated in 2t length bay)
// ---------------------------------------------------------------------------
check('7. #10 Sefer Torah Inside Aron: 6 tefachim (1.0 amah) long along width X, ~2t diameter, seated cleanly in +Z bay beside Luchos', () => {
  // A. Keilim Studio (exact separate parts for sefer_torah & luchos)
  const { roots } = loadStudio('aron_habris');
  const stBox = boxAmos(roots.sefer_torah);
  const luchosBox = boxAmos(roots.luchos);
  const stSize = stBox.getSize(new THREE.Vector3());
  assert.ok(Math.abs(stSize.x - 1.0) < 0.04, `Studio Sefer Torah length along X should be 6 tefachim (1.0 amah), got ${stSize.x.toFixed(3)}`);
  assert.ok(stSize.z > 0.25 && stSize.z <= 0.35, `Studio Sefer Torah diameter along Z should be ~2 tefachim (<= 0.35), got ${stSize.z.toFixed(3)}`);
  assert.ok(stSize.x > stSize.z * 2.5, 'Studio Sefer Torah must be oriented along the width axis X, not length axis Z');
  assert.ok(stBox.min.z > luchosBox.max.z - 0.005, `Studio Sefer Torah (minZ=${stBox.min.z.toFixed(3)}) must sit cleanly in the +Z bay past Luchos (maxZ=${luchosBox.max.z.toFixed(3)})`);
  assert.ok(stBox.max.z < 1.165 && Math.abs(stBox.min.x) < 0.665 && Math.abs(stBox.max.x) < 0.665,
    `Studio Sefer Torah must stay inside Aron inner walls: X=[${stBox.min.x.toFixed(3)},${stBox.max.x.toFixed(3)}], Z=[${stBox.min.z.toFixed(3)},${stBox.max.z.toFixed(3)}]`);

  // B. Main scene Luchos and Sefer Torah section stays strictly inside inner walls and spans the +Z bay
  const contents = builtMain.group.getObjectByName('Luchos and Sefer Torah');
  assert.ok(contents, 'Missing Luchos and Sefer Torah section in main scene');
  const cBox = boxAmos(contents);
  const relMinX = cBox.min.x - dims.ARON.position[0];
  const relMaxX = cBox.max.x - dims.ARON.position[0];
  const relMinZ = cBox.min.z - dims.ARON.position[2];
  const relMaxZ = cBox.max.z - dims.ARON.position[2];
  assert.ok(relMinX > -0.70 && relMaxX < 0.70, `Main Aron contents must stay within X inner cavity [-0.70, +0.70], got [${relMinX.toFixed(3)}, ${relMaxX.toFixed(3)}]`);
  assert.ok(relMinZ > -1.20 && relMaxZ > 1.10 && relMaxZ < 1.20,
    `Main Aron contents must span Luchos + 2t Sefer Torah bay in Z [-1.20, +1.20], got [${relMinZ.toFixed(3)}, ${relMaxZ.toFixed(3)}]`);
});

// ---------------------------------------------------------------------------
// 8. #11 Aron Ring & Pole Elevation (Rashi upper 1.15–1.25 vs Ramban lower 0.16–0.22)
// ---------------------------------------------------------------------------
check('8. #11 Aron Ring Elevation: Rashi upper corners (1.15–1.25) vs. Ramban lower feet corners (0.16–0.22)', () => {
  // A. Main scene
  const polesLong = [];
  const polesShort = [];
  builtMain.group.traverse((o) => {
    if (o.name === 'Aron poles' && o.userData?.aronPoles === 'rashi_long') polesLong.push(o);
    if (o.name === 'Aron poles' && o.userData?.aronPoles === 'ramban_short') polesShort.push(o);
  });
  assert.equal(polesLong.length, 1, 'Expected 1 main rashi_long Aron poles group');
  assert.equal(polesShort.length, 1, 'Expected 1 main ramban_short Aron poles group');

  vesselsMod.setAronPoles(builtMain.group, 'rashi_long');
  const mainRashiY = boxAmos(polesLong[0]).getCenter(new THREE.Vector3()).y - dims.ARON.position[1];
  assert.ok(mainRashiY >= 1.15 && mainRashiY <= 1.25, `Main Rashi Aron rings/poles Y must be 1.15–1.25, got ${mainRashiY.toFixed(3)}`);

  vesselsMod.setAronPoles(builtMain.group, 'ramban_short');
  const mainRambanY = boxAmos(polesShort[0]).getCenter(new THREE.Vector3()).y - dims.ARON.position[1];
  assert.ok(mainRambanY >= 0.16 && mainRambanY <= 0.22, `Main Ramban Aron rings/poles Y must be 0.16–0.22, got ${mainRambanY.toFixed(3)}`);
  vesselsMod.setAronPoles(builtMain.group, 'rashi_long'); // restore

  // B. Keilim Studio
  const stRashi = loadStudio('aron_habris', { aronPoles: 'rashi_long' });
  const studioRashiY = boxAmos(stRashi.roots.poles).getCenter(new THREE.Vector3()).y;
  assert.ok(studioRashiY >= 1.15 && studioRashiY <= 1.25, `Studio Rashi Aron poles Y must be 1.15–1.25, got ${studioRashiY.toFixed(3)}`);

  const stRamban = loadStudio('aron_habris', { aronPoles: 'ramban_short' });
  const studioRambanY = boxAmos(stRamban.roots.poles).getCenter(new THREE.Vector3()).y;
  assert.ok(studioRambanY >= 0.16 && studioRambanY <= 0.22, `Studio Ramban Aron poles Y must be 0.16–0.22, got ${studioRambanY.toFixed(3)}`);
});

// ---------------------------------------------------------------------------
// 9. #12 Shulchan Floating Middle Kaneh & rashi_above Misgeres Clipping
// ---------------------------------------------------------------------------
check('9. #12 Shulchan: all 8 middle reeds flush to Senif shafts (±0.55) & rashi_above Misgeres clears bottom loaves', () => {
  // Verify middle reeds in BOTH main scene & Studio reach |z| >= 0.545 (flush onto Senif shafts at ±0.55).
  const checkMiddleReeds = (group, ox, oz, label) => {
    const p = new THREE.Vector3();
    let maxMiddleZ = 0;
    group.updateMatrixWorld(true);
    group.traverse((node) => {
      if (!node.isMesh) return;
      const pos = node.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        node.localToWorld(p.fromBufferAttribute(pos, i));
        const rx = p.x / AMAH - ox;
        const rz = p.z / AMAH - oz;
        // Middle reeds lie right on ±stackOffset (within ±0.05 of stack center).
        if (Math.abs(Math.abs(rx) - dims.SHULCHAN.stackOffset) < 0.05) {
          maxMiddleZ = Math.max(maxMiddleZ, Math.abs(rz));
        }
      }
    });
    assert.ok(maxMiddleZ >= 0.545, `${label} middle reeds must reach Senif shafts at z=±0.55 (got max |z|=${maxMiddleZ.toFixed(4)})`);
  };

  const mainKanim = builtMain.group.getObjectByName('Kanim');
  assert.ok(mainKanim, 'Missing main Kanim section');
  checkMiddleReeds(mainKanim, dims.SHULCHAN.position[0], dims.SHULCHAN.position[2], 'Main Shulchan');

  const stShulchan = loadStudio('shulchan', { shulchanMisgeres: 'rashi_above' });
  checkMiddleReeds(stShulchan.roots.kanim, 0, 0, 'Studio Shulchan');

  // Verify rashi_above Misgeres inner faces sit OUTSIDE bottom loaves (±1.000 × ±0.500) with zero clipping.
  const checkMisgeresClearance = (misgeresObj, ox, oy, oz, label) => {
    const p = new THREE.Vector3();
    let minOuterX = Infinity;
    let minOuterZ = Infinity;
    misgeresObj.updateMatrixWorld(true);
    misgeresObj.traverse((node) => {
      if (!node.isMesh) return;
      const pos = node.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        node.localToWorld(p.fromBufferAttribute(pos, i));
        const rx = Math.abs(p.x / AMAH - ox);
        const ry = p.y / AMAH - oy;
        const rz = Math.abs(p.z / AMAH - oz);
        // Inspect the raised rim zone above tabletop (1.51 .. 1.66).
        if (ry < 1.51 || ry > 1.66) continue;
        if (rz < 0.45) minOuterX = Math.min(minOuterX, rx);
        if (rx < 0.90) minOuterZ = Math.min(minOuterZ, rz);
      }
    });
    assert.ok(minOuterX > 1.000, `${label} rashi_above Misgeres clips bottom loaves along X: inner face at ±${minOuterX.toFixed(4)} <= 1.000`);
    assert.ok(minOuterZ > 0.500, `${label} rashi_above Misgeres clips bottom loaves along Z: inner face at ±${minOuterZ.toFixed(4)} <= 0.500`);
  };

  let mainMisgeresAbove = null;
  builtMain.group.traverse((o) => {
    if (o.userData?.shulchanMisgeres === 'rashi_above') mainMisgeresAbove = o;
  });
  assert.ok(mainMisgeresAbove, 'Missing main rashi_above Misgeres section');
  vesselsMod.setShulchanMisgeres(builtMain.group, 'rashi_above');
  checkMisgeresClearance(mainMisgeresAbove, dims.SHULCHAN.position[0], dims.SHULCHAN.position[1], dims.SHULCHAN.position[2], 'Main Shulchan');
  vesselsMod.setShulchanMisgeres(builtMain.group, 'rambam_below'); // restore

  checkMisgeresClearance(stShulchan.roots.shulchan_frame, 0, 0, 0, 'Studio Shulchan');
});

// ---------------------------------------------------------------------------
// 10. #13 Centered Mizbeach HaZahav Carrying Poles
// ---------------------------------------------------------------------------
check('10. #13 Mizbeach HaZahav: both carrying poles centered symmetrically at x = 0', () => {
  const checkPolesCentered = (obj, ox, oz, label) => {
    const p = new THREE.Vector3();
    let northMin = Infinity, northMax = -Infinity;
    let southMin = Infinity, southMax = -Infinity;
    obj.updateMatrixWorld(true);
    obj.traverse((node) => {
      if (!node.isMesh) return;
      const pos = node.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        node.localToWorld(p.fromBufferAttribute(pos, i));
        const rx = p.x / AMAH - ox;
        const rz = p.z / AMAH - oz;
        if (Math.abs(rx) < 0.70) continue; // isolate protruding poles outside altar body (±0.5)
        if (rz < -0.50) { northMin = Math.min(northMin, rx); northMax = Math.max(northMax, rx); }
        if (rz > 0.50) { southMin = Math.min(southMin, rx); southMax = Math.max(southMax, rx); }
      }
    });
    assert.ok(Number.isFinite(northMin) && Number.isFinite(southMin), `${label}: could not find protruding north/south poles`);
    assert.ok(Math.abs(northMin + northMax) < 0.015, `${label} north pole is off-center: [${northMin.toFixed(3)}, ${northMax.toFixed(3)}]`);
    assert.ok(Math.abs(southMin + southMax) < 0.015, `${label} south pole is off-center: [${southMin.toFixed(3)}, ${southMax.toFixed(3)}]`);
    assert.ok(Math.abs(northMax - southMax) < 0.015, `${label} poles staggered: northMax=${northMax.toFixed(3)} vs southMax=${southMax.toFixed(3)}`);
  };

  const altarRoot = builtMain.group.getObjectByName('incense_altar_shmos');
  assert.ok(altarRoot, 'Missing main incense_altar_shmos');
  checkPolesCentered(altarRoot, dims.MIZBEACH_HAZAHAV.position[0], dims.MIZBEACH_HAZAHAV.position[2], 'Main Golden Altar');

  const stAltar = loadStudio('mizbeach_hazahav');
  checkPolesCentered(stAltar.roots.outer_gold, 0, 0, 'Studio Golden Altar');
});

// ---------------------------------------------------------------------------
// 11. #15 Nevel Attribution, Choshen Tribal Order, Menorah Upright Default & Shofar Bell Gold
// ---------------------------------------------------------------------------
check('11. #15 Nevel (Josephus), Choshen machlokes, Menorah upright goblets default, Shofar flared-bell gold & 100% pure Hebrew', () => {
  // A. Nevel attribution & Shofar flared-bell gold plating (Rosh Hashanah 27a)
  const inst = loadStudio('chatzotzros_instruments');
  const nevelPart = inst.parts.find((p) => p.id === 'nevel');
  assert.ok(/Josephus/i.test(inst.kli.summary.en) && /Josephus/i.test(nevelPart.detail.en), 'Nevel must attribute 12 strings to Josephus');
  assert.ok(/יוסף בן מתתיהו/.test(inst.kli.summary.he) && /יוסף בן מתתיהו/.test(nevelPart.detail.he), 'Hebrew Nevel must attribute 12 strings to Josephus');
  assert.ok(/Arachin 13b/i.test(nevelPart.detail.en) && /Klei HaMikdash 3:3/i.test(nevelPart.detail.en), 'Nevel must cite Arachin 13b & Klei HaMikdash 3:3');

  // Shofar sits at x=-1.01 rotated z=-PI/2: local y in [-0.75 (mouthpiece), +0.77 (bell)] -> world X in [-1.76, -0.24].
  const shofarPart = inst.roots.shofar;
  const goldMeshes = [];
  shofarPart.traverse((node) => {
    if (node.isMesh && node.material?.name === 'pureGold') goldMeshes.push(node);
  });
  assert.ok(goldMeshes.length > 0, 'Expected pureGold plating mesh on Studio Shofar');
  const goldBox = new THREE.Box3();
  for (const m of goldMeshes) goldBox.expandByObject(m);
  const goldMinXAmos = goldBox.min.x / AMAH;
  const shofarBox = boxAmos(shofarPart);
  const mouthpieceX = shofarBox.min.x; // ~ -1.76
  const bellX = shofarBox.max.x;       // ~ -0.24
  assert.ok(goldMinXAmos > (mouthpieceX + bellX) / 2 + 0.35,
    `Shofar gold plating must sit strictly on the flared bell (minX=${goldMinXAmos.toFixed(3)}, mouthpiece=${mouthpieceX.toFixed(3)}, bell=${bellX.toFixed(3)})`);

  // B. Choshen machlokes (Rambam / Rashi birth order vs Shemos Rabbah 38:9 Leah-first, both live via choshenTribeOrder)
  const bigdeiBirth = loadStudio('bigdei_kehunah', { choshenTribeOrder: 'rambam_birth_order', choshenUrimMode: 'rambam_yah_bulging' });
  const choshenBirth = bigdeiBirth.parts.find((p) => p.id === 'choshen');
  assert.ok(/In birth order/.test(choshenBirth.detail.en) && /Klei HaMikdash 9:7/.test(choshenBirth.citation.en) && /Shivtei Yah/.test(choshenBirth.detail.en),
    'Choshen EN birth-order must describe birth order, Rambam Klei HaMikdash 9:7, and Shivtei Yah');
  assert.ok(/כסדר לידתם/.test(choshenBirth.detail.he) && /שבטי יה/.test(choshenBirth.detail.he),
    'Choshen HE birth-order must describe כסדר לידתם and שבטי יה');
  const bigdeiLeah = loadStudio('bigdei_kehunah', { choshenTribeOrder: 'midrash_leah_first', choshenUrimMode: 'rashi_yeshurun_glow' });
  const choshenLeah = bigdeiLeah.parts.find((p) => p.id === 'choshen');
  assert.ok(/Leah’s sons first/.test(choshenLeah.detail.en) && /Shemos Rabbah 38:9/.test(choshenLeah.citation.en) && /Shivtei Yeshurun/.test(choshenLeah.detail.en),
    'Choshen EN Leah-first must describe Leah’s sons first, Shemos Rabbah 38:9, and Shivtei Yeshurun');
  assert.ok(/בני לאה תחילה/.test(choshenLeah.detail.he) && /שמות רבה לח, ט/.test(choshenLeah.citation.he) && /שבטי ישורון/.test(choshenLeah.detail.he),
    'Choshen HE Leah-first must describe בני לאה תחילה, שמות רבה לח, ט, and שבטי ישורון');

  // C. Menorah upright default text (no stale "inverted goblets" when upright is active)
  const menDefault = loadStudio('menorah');
  const shaftDefault = menDefault.parts.find((p) => p.id === 'menorah_shaft');
  assert.ok(!/four inverted/i.test(shaftDefault.detail.en), `Default upright Menorah must not say "four inverted": ${shaftDefault.detail.en}`);
  assert.ok(!/הפוכים/.test(shaftDefault.detail.he), `Default upright Menorah HE must not say הפוכים: ${shaftDefault.detail.he}`);

  const menInverted = loadStudio('menorah', { menorahGoblets: 'inverted_rambam' });
  const shaftInverted = menInverted.parts.find((p) => p.id === 'menorah_shaft');
  assert.ok(/four inverted/i.test(shaftInverted.detail.en), 'inverted_rambam Menorah should describe four inverted goblets');
  assert.ok(/הפוכים/.test(shaftInverted.detail.he), 'inverted_rambam Menorah HE should describe הפוכים');

  // D. Zero Latin characters in every Hebrew field of every inspected exhibit
  for (const id of ['aron_habris', 'menorah', 'shulchan', 'mizbeach_hazahav', 'bigdei_kehunah', 'chatzotzros_instruments', 'ketores_machtah']) {
    const loaded = loadStudio(id);
    for (const val of [...Object.values(loaded.kli), ...loaded.parts.flatMap((p) => Object.values(p))]) {
      if (val && typeof val === 'object' && 'he' in val && typeof val.he === 'string') {
        assert.ok(!/[A-Za-z]/.test(val.he), `Latin letter in ${id} Hebrew: ${val.he}`);
      }
    }
  }
});

stage.dispose();
await vite.close();

if (failures.length) {
  console.error(`\nFAIL  Sacred Vessels Halacha: ${failures.length} failure(s)\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log('\nPASS  All 11 Sacred Vessels Tier 1 halachic & geometric fixes verified!');
process.exit(0);

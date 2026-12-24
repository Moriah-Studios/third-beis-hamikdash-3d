#!/usr/bin/env node
/**
 * Bake real Cycles multi-bounce Sanctuary L2 Spherical Harmonics radiosity probes
 * (Ulam, Heichal, Devir) across all 6 canonical Temple eras using Baku (headless Blender 5.3, CPU Cycles).
 *
 * Maps Three.js Y-up (+X East, +Y Up, +Z South) to Blender Z-up via (bx, by, bz) = (tx, -tz, ty),
 * renders 128x64 linear float equirectangular HDR probes with 4 diffuse/glossy bounces inside each
 * canonical era shell matching `HOUSES` in `src/engine/visibility.ts` and `src/builders/templeEras.ts`,
 * integrates L2 SH via `THREE.SphericalHarmonics3.getBasisAt`, calibrates linear irradiance budgets,
 * and writes `src/data/sanctuaryRadiosity.ts`.
 *
 * Usage:
 *   node scripts/baku/bake-sanctuary-radiosity.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_TS = path.join(ROOT, 'src/data/sanctuaryRadiosity.ts');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const SESSION = 'bake-radiosity';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const W = 128;
const H = 64;
const AMAH = 0.48;

const ERA_ORDER = [
  'bayis_shlishi',
  'bayis_rishon',
  'bayis_sheni',
  'bayis_sheni_ezra',
  'mishkan',
  'shiloh',
];

const ZONES = ['ulam', 'heichal', 'devir'];

/** Target DC Lambertian irradiance (c0 * 0.886227) luminance per era/zone so bounce feels rich without clipping. */
const ERA_DC_TARGETS = {
  bayis_shlishi: { ulam: 0.56, heichal: 0.68, devir: 0.54 },
  bayis_rishon: { ulam: 0.54, heichal: 0.72, devir: 0.56 },
  bayis_sheni: { ulam: 0.58, heichal: 0.64, devir: 0.42 },
  bayis_sheni_ezra: { ulam: 0.54, heichal: 0.62, devir: 0.40 },
  mishkan: { ulam: 0.52, heichal: 0.62, devir: 0.50 },
  shiloh: { ulam: 0.52, heichal: 0.58, devir: 0.48 },
};

function runBa(args) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return out.trim() ? JSON.parse(out) : {};
}

function buildBlenderScript() {
  return /* js */ `
const scene = C.scene;
scene.render.engine = 'CYCLES';
scene.cycles.device = 'CPU';
scene.cycles.samples = 32;
scene.cycles.max_bounces = 6;
scene.cycles.diffuse_bounces = 4;
scene.cycles.glossy_bounces = 4;
scene.cycles.use_denoising = false;
scene.view_settings.view_transform = 'Raw';
scene.view_settings.look = 'None';
scene.display_settings.display_device = 'sRGB';
scene.render.resolution_x = ${W};
scene.render.resolution_y = ${H};
scene.render.resolution_percentage = 100;
scene.render.image_settings.file_format = 'OPEN_EXR';
scene.render.image_settings.color_depth = '32';
scene.render.image_settings.color_mode = 'RGBA';

const AMAH = ${AMAH};

function clearSceneObjects() {
  for (const obj of Array.from(scene.collection.objects)) {
    scene.collection.objects.unlink(obj);
    D.objects.remove(obj, { do_unlink: true });
  }
  for (const m of Array.from(D.meshes)) {
    D.meshes.remove(m, { do_unlink: true });
  }
}

// Three.js Y-up (tx, ty, tz) -> Blender Z-up (tx, -tz, ty).
function addBox(name, x0, x1, y0, y1, z0, z1, mat) {
  const cx = ((x0 + x1) * 0.5) * AMAH;
  const cy = (-(z0 + z1) * 0.5) * AMAH;
  const cz = ((y0 + y1) * 0.5) * AMAH;
  const sx = Math.abs(x1 - x0) * AMAH;
  const sy = Math.abs(z1 - z0) * AMAH;
  const sz = Math.abs(y1 - y0) * AMAH;
  const mesh = D.meshes.new(name);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  mesh.from_pydata([
    [-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],
    [-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz],
  ], [], [[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[0,4,7,3],[1,2,6,5]]);
  mesh.update();
  mesh.materials.append(mat);
  const obj = D.objects.new(name, mesh);
  obj.location = [cx, cy, cz];
  scene.collection.objects.link(obj);
  return obj;
}

function makeMat(name, color, metallic, roughness, emission = null, emissionStr = 0) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = [color[0], color[1], color[2], 1.0];
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  if (emission && emissionStr > 0) {
    bsdf.inputs.get('Emission Color').default_value = [emission[0], emission[1], emission[2], 1.0];
    bsdf.inputs.get('Emission Strength').default_value = emissionStr;
  }
  return mat;
}

// Materials matching physical reflectance across eras
const matGoldWall = makeMat('GoldWall', [0.83, 0.63, 0.28], 0.85, 0.38);
const matGoldFloor = makeMat('GoldFloor', [0.89, 0.69, 0.31], 0.92, 0.32);
const matLimestone = makeMat('Limestone', [0.78, 0.72, 0.60], 0.0, 0.78);
const matMarble = makeMat('Marble', [0.84, 0.80, 0.73], 0.0, 0.36);
const matSand = makeMat('DesertSand', [0.74, 0.62, 0.44], 0.0, 0.90);
const matCedar = makeMat('Cedar', [0.36, 0.21, 0.11], 0.0, 0.62);
const matParoches = makeMat('Paroches', [0.28, 0.22, 0.38], 0.0, 0.90);
const matYerios = makeMat('Yerios', [0.34, 0.28, 0.42], 0.0, 0.92);
const matLamp = makeMat('MenorahFlame', [1.0, 0.78, 0.38], 0.0, 0.2, [1.0, 0.70, 0.28], 38.0);
const matWarmBounce = makeMat('SanctuaryBounce', [1.0, 0.74, 0.34], 0.0, 1.0, [1.0, 0.70, 0.30], 4.2);
const matEmptyDevirBounceSheni = makeMat('EmptyDevirBounceSheni', [1.0, 0.72, 0.32], 0.0, 1.0, [1.0, 0.68, 0.28], 1.6);
const matEmptyDevirBounceEzra = makeMat('EmptyDevirBounceEzra', [1.0, 0.72, 0.32], 0.0, 1.0, [1.0, 0.68, 0.28], 1.5);

function addMenorahCluster(prefix, cx, yBase, cz) {
  for (let i = -3; i <= 3; i++) {
    addBox(prefix + 'L' + (i + 3), cx + i * 0.45 - 0.15, cx + i * 0.45 + 0.15, yBase, yBase + 0.6, cz - 0.3, cz + 0.3, matLamp);
  }
}

function addEnvironmentAndCamera() {
  if (!D.worlds.get('SanctuaryWorld')) {
    const world = D.worlds.new('SanctuaryWorld');
    world.use_nodes = true;
    const bg = world.node_tree.nodes.get('Background');
    bg.inputs.get('Color').default_value = [0.68, 0.74, 0.88, 1.0];
    bg.inputs.get('Strength').default_value = 1.6;
    scene.world = world;
  }
  const sunData = D.lights.new('MorningSun', { type: 'SUN' });
  sunData.energy = 6.5;
  sunData.color = [1.0, 0.86, 0.68];
  sunData.angle = 0.03;
  const sunObj = D.objects.new('MorningSun', sunData);
  sunObj.rotation_euler = [0.18, 1.25, 0.0];
  scene.collection.objects.link(sunObj);

  const camData = D.cameras.new('ProbeCam');
  camData.type = 'PANO';
  camData.panorama_type = 'EQUIRECTANGULAR';
  camData.clip_start = 0.1;
  camData.clip_end = 200;
  const camObj = D.objects.new('ProbeCam', camData);
  camObj.rotation_euler = [Math.PI / 2, 0, 0];
  scene.collection.objects.link(camObj);
  scene.camera = camObj;
  return camObj;
}

function buildBayisShlishi() {
  // --- Ulam (tx in [-66, -55], ty in [10, 50], tz in [-10, 10]) ---
  addBox('UlamFloor', -66, -55, 9.2, 10.0, -10, 10, matMarble);
  addBox('UlamCeil', -66, -55, 50.0, 51.0, -10, 10, matCedar);
  addBox('UlamNorth', -66, -55, 10, 50, -11, -10, matLimestone);
  addBox('UlamSouth', -66, -55, 10, 50, 10, 11, matLimestone);
  // East portal: open tz in [-7, 7], ty in [10, 50]
  addBox('UlamEastN', -55, -54, 10, 50, -10, -7, matLimestone);
  addBox('UlamEastS', -55, -54, 10, 50, 7, 10, matLimestone);

  // Wall between Ulam and Heichal (tx in [-72, -66]), doorway open tz in [-5, 5], ty in [10, 30]
  addBox('HeichalEastN', -72, -66, 10, 50, -11, -5, matGoldWall);
  addBox('HeichalEastS', -72, -66, 10, 50, 5, 11, matGoldWall);
  addBox('HeichalEastTop', -72, -66, 30, 50, -5, 5, matGoldWall);

  // --- Heichal (tx in [-112, -72], ty in [10, 50], tz in [-10, 10]) ---
  addBox('HeichalFloor', -112, -72, 9.2, 10.0, -10, 10, matGoldFloor);
  addBox('HeichalCeil', -112, -72, 50.0, 51.0, -10, 10, matGoldWall);
  // Side walls with 5 clerestory openings on each side (ty in [38, 43])
  addBox('HeichalNorthLow', -112, -72, 10, 38, -11, -10, matGoldWall);
  addBox('HeichalNorthTop', -112, -72, 43, 50, -11, -10, matGoldWall);
  addBox('HeichalSouthLow', -112, -72, 10, 38, 10, 11, matGoldWall);
  addBox('HeichalSouthTop', -112, -72, 43, 50, 10, 11, matGoldWall);
  for (let i = 0; i < 6; i++) {
    const x0 = -112 + i * 7.4;
    addBox('HPierN' + i, x0, x0 + 3.0, 38, 43, -11, -10, matGoldWall);
    addBox('HPierS' + i, x0, x0 + 3.0, 38, 43, 10, 11, matGoldWall);
  }
  // Paroches curtain at tx = -113 (parted center opening tz in [-2.2, 2.2], ty in [10, 24])
  addBox('ParochesN', -113.5, -112.5, 10, 30, -10, -2.2, matParoches);
  addBox('ParochesS', -113.5, -112.5, 10, 30, 2.2, 10, matParoches);
  addBox('ParochesTop', -113.5, -112.5, 24, 50, -10, 10, matParoches);

  // --- Devir / Kodesh HaKodashim (tx in [-134, -114], ty in [10, 30], tz in [-10, 10]) ---
  addBox('DevirFloor', -134, -114, 9.2, 10.0, -10, 10, matGoldFloor);
  addBox('DevirCeil', -134, -114, 30.0, 31.0, -10, 10, matGoldWall);
  addBox('DevirWest', -135, -134, 10, 30, -11, 11, matGoldWall);
  addBox('DevirNorth', -134, -114, 10, 30, -11, -10, matGoldWall);
  addBox('DevirSouth', -134, -114, 10, 30, 10, 11, matGoldWall);
  // Golden Aron & Cheruvim bounce volume centered in Devir
  addBox('AronMass', -124.8, -123.2, 10, 12.2, -1.6, 1.6, matGoldFloor);
  addBox('CheruvMass', -125.0, -123.0, 12.2, 20.0, -5.0, 5.0, matGoldWall);

  // Menorah lamp cluster on the south side of the Heichal + warm Sanctuary diffuse bounce emitters
  addMenorahCluster('BS3', -98.5, 12.7, 7.5);
  addBox('HeichalBounce', -92, -88, 29, 29.6, -2, 2, matWarmBounce);
  addBox('DevirBounce', -122, -120, 22, 22.5, -2, 2, matWarmBounce);

  return [
    { name: 'ulam',    tx: -60.5, ty: 16.5, tz: 0 },
    { name: 'heichal', tx: -92.0, ty: 16.5, tz: 0 },
    { name: 'devir',   tx: -120.5, ty: 15.5, tz: 0 },
  ];
}

function buildBayisRishon() {
  // Floor 0, Ulam x in [-68,-58], y in [0,30], z in [-10,10], east opening z in [-7,7]
  addBox('UlamFloor', -68, -58, -0.8, 0.0, -10, 10, matMarble);
  addBox('UlamCeil', -68, -58, 30.0, 31.0, -10, 10, matCedar);
  addBox('UlamNorth', -68, -58, 0, 30, -11, -10, matLimestone);
  addBox('UlamSouth', -68, -58, 0, 30, 10, 11, matLimestone);
  addBox('UlamEastN', -58, -57, 0, 30, -10, -7, matLimestone);
  addBox('UlamEastS', -58, -57, 0, 30, 7, 10, matLimestone);

  // Wall between Ulam and Heichal (x in [-74,-68]), doorway x in [-74,-68], y in [0,20], z in [-5,5]
  addBox('HeichalEastN', -74, -68, 0, 30, -11, -5, matGoldWall);
  addBox('HeichalEastS', -74, -68, 0, 30, 5, 11, matGoldWall);
  addBox('HeichalEastTop', -74, -68, 20, 30, -5, 5, matGoldWall);

  // Heichal (x in [-113.5,-74], y in [0,30], z in [-10,10]) with 5 Shkufim Atumim clerestory windows/side y in [20,26]
  addBox('HeichalFloor', -113.5, -74, -0.8, 0.0, -10, 10, matGoldFloor);
  addBox('HeichalCeil', -113.5, -74, 30.0, 31.0, -10, 10, matGoldWall);
  addBox('HeichalNorthLow', -113.5, -74, 0, 20, -11, -10, matGoldWall);
  addBox('HeichalNorthTop', -113.5, -74, 26, 30, -11, -10, matGoldWall);
  addBox('HeichalSouthLow', -113.5, -74, 0, 20, 10, 11, matGoldWall);
  addBox('HeichalSouthTop', -113.5, -74, 26, 30, 10, 11, matGoldWall);
  for (let i = 0; i < 6; i++) {
    const x0 = -113.5 + i * 7.2;
    addBox('BR1PierN' + i, x0, x0 + 2.5, 20, 26, -11, -10, matGoldWall);
    addBox('BR1PierS' + i, x0, x0 + 2.5, 20, 26, 10, 11, matGoldWall);
  }

  // Gilded olivewood folding doors + Paroches opening z in [-2.2,2.2], y in [0,10.4]
  addBox('ParochesN', -114.0, -113.5, 0, 30, -10, -2.2, matGoldWall);
  addBox('ParochesS', -114.0, -113.5, 0, 30, 2.2, 10, matGoldWall);
  addBox('ParochesTop', -114.0, -113.5, 10.4, 30, -2.2, 2.2, matParoches);

  // Devir (x in [-134,-114], y in [0,20], z in [-10,10]) with Aron + 10-amah olivewood-gold Solomon Cheruvim
  addBox('DevirFloor', -134, -114, -0.8, 0.0, -10, 10, matGoldFloor);
  addBox('DevirCeil', -134, -114, 20.0, 21.0, -10, 10, matGoldWall);
  addBox('DevirWest', -135, -134, 0, 20, -11, 11, matGoldWall);
  addBox('DevirNorth', -134, -114, 0, 20, -11, -10, matGoldWall);
  addBox('DevirSouth', -134, -114, 0, 20, 10, 11, matGoldWall);
  addBox('AronMass', -124.8, -123.2, 0, 2.2, -1.6, 1.6, matGoldFloor);
  addBox('SolomonCheruvMass', -125.0, -123.0, 2.2, 10.0, -9.5, 9.5, matGoldWall);

  // 11 golden Menoros: 5 along south (z=7.4), 5 along north (z=-7.4), plus Moshe's on south
  for (let i = 0; i < 5; i++) {
    const mx = -108 + i * 6.5;
    addMenorahCluster('BR1S' + i, mx, 2.7, 7.4);
    addMenorahCluster('BR1N' + i, mx, 2.7, -7.4);
  }
  addMenorahCluster('BR1M', -95.0, 2.7, 5.2);
  addBox('HeichalBounce', -95, -91, 20, 20.6, -2, 2, matWarmBounce);
  addBox('DevirBounce', -122, -120, 14, 14.5, -2, 2, matWarmBounce);

  return [
    { name: 'ulam',    tx: -63.0, ty: 6.5, tz: 0 },
    { name: 'heichal', tx: -94.0, ty: 6.5, tz: 0 },
    { name: 'devir',   tx: -121.5, ty: 6.0, tz: 0 },
  ];
}

function buildBayisSheni() {
  // Herod: floor 22, ceiling 62 (40 amos), NO side windows, opposite-folded double Amah Traksin Parochos, EMPTY Devir
  addBox('UlamFloor', -67, -51, 21.2, 22.0, -20, 20, matMarble);
  addBox('UlamCeil', -67, -51, 62.0, 63.0, -20, 20, matMarble);
  addBox('UlamNorth', -67, -51, 22, 62, -21, -20, matMarble);
  addBox('UlamSouth', -67, -51, 22, 62, 20, 21, matMarble);
  // East opening z in [-10,10], y in [22,62]
  addBox('UlamEastN', -51, -50, 22, 62, -20, -10, matMarble);
  addBox('UlamEastS', -51, -50, 22, 62, 10, 20, matMarble);

  // Wall between Ulam and Heichal (x in [-73,-67]), doorway y in [22,42], z in [-5,5]
  addBox('HeichalEastN', -73, -67, 22, 62, -11, -5, matGoldWall);
  addBox('HeichalEastS', -73, -67, 22, 62, 5, 11, matGoldWall);
  addBox('HeichalEastTop', -73, -67, 42, 62, -5, 5, matGoldWall);

  // Heichal (x in [-113,-73], y in [22,62], z in [-10,10]) — closed gold walls, NO side windows
  addBox('HeichalFloor', -113, -73, 21.2, 22.0, -10, 10, matGoldFloor);
  addBox('HeichalCeil', -113, -73, 62.0, 63.0, -10, 10, matGoldWall);
  addBox('HeichalNorth', -113, -73, 22, 62, -11, -10, matGoldWall);
  addBox('HeichalSouth', -113, -73, 22, 62, 10, 11, matGoldWall);

  // Opposite-folded double Amah Traksin Parochos (x in [-114,-113]):
  // Outer curtain open south (z in [7,10]); inner curtain open north (z in [-10,-7]).
  addBox('ParochesOuter', -113.2, -113.0, 22, 62, -10, 7, matParoches);
  addBox('ParochesInner', -114.0, -113.8, 22, 62, -7, 10, matParoches);

  // Empty Devir (x in [-134,-114], y in [22,62], z in [-10,10]) with Even HaShtiyah only (3/24 amah)
  addBox('DevirFloor', -134, -114, 21.2, 22.0, -10, 10, matGoldFloor);
  addBox('DevirCeil', -134, -114, 62.0, 63.0, -10, 10, matGoldWall);
  addBox('DevirWest', -135, -134, 22, 62, -11, 11, matGoldWall);
  addBox('DevirNorth', -134, -114, 22, 62, -11, -10, matGoldWall);
  addBox('DevirSouth', -134, -114, 22, 62, 10, 11, matGoldWall);
  addBox('EvenHaShtiyah', -125, -123, 22.0, 22.125, -1, 1, matLimestone);

  // Single Menorah on south side + muted bounce for empty Devir
  addMenorahCluster('BS2', -98.5, 24.7, 7.5);
  addBox('HeichalBounce', -95, -91, 41, 41.6, -2, 2, matWarmBounce);
  addBox('DevirBounce', -123, -121, 36, 36.5, -2, 2, matEmptyDevirBounceSheni);

  return [
    { name: 'ulam',    tx: -59.0, ty: 28.5, tz: 0 },
    { name: 'heichal', tx: -93.0, ty: 28.5, tz: 0 },
    { name: 'devir',   tx: -121.5, ty: 28.0, tz: 0 },
  ];
}

function buildBayisSheniEzra() {
  // Ezra: floor 22, ceiling 52 (30 amos), limestone Ulam z in [-10,10], double Amah Traksin Parochos, EMPTY Devir
  addBox('UlamFloor', -67, -51, 21.2, 22.0, -10, 10, matMarble);
  addBox('UlamCeil', -67, -51, 52.0, 53.0, -10, 10, matCedar);
  addBox('UlamNorth', -67, -51, 22, 52, -11, -10, matLimestone);
  addBox('UlamSouth', -67, -51, 22, 52, 10, 11, matLimestone);
  // East opening z in [-7,7], y in [22,46.6]
  addBox('UlamEastN', -51, -50, 22, 52, -10, -7, matLimestone);
  addBox('UlamEastS', -51, -50, 22, 52, 7, 10, matLimestone);
  addBox('UlamEastTop', -51, -50, 46.6, 52, -7, 7, matLimestone);

  // Wall between Ulam and Heichal (x in [-73,-67]), doorway y in [22,42], z in [-5,5]
  addBox('HeichalEastN', -73, -67, 22, 52, -11, -5, matGoldWall);
  addBox('HeichalEastS', -73, -67, 22, 52, 5, 11, matGoldWall);
  addBox('HeichalEastTop', -73, -67, 42, 52, -5, 5, matGoldWall);

  // Heichal (x in [-113,-73], y in [22,52], z in [-10,10]) — closed gold walls, NO side windows
  addBox('HeichalFloor', -113, -73, 21.2, 22.0, -10, 10, matGoldFloor);
  addBox('HeichalCeil', -113, -73, 52.0, 53.0, -10, 10, matGoldWall);
  addBox('HeichalNorth', -113, -73, 22, 52, -11, -10, matGoldWall);
  addBox('HeichalSouth', -113, -73, 22, 52, 10, 11, matGoldWall);

  // Opposite-folded double Amah Traksin Parochos (x in [-114,-113])
  addBox('ParochesOuter', -113.2, -113.0, 22, 52, -10, 7, matParoches);
  addBox('ParochesInner', -114.0, -113.8, 22, 52, -7, 10, matParoches);

  // Empty Devir (x in [-134,-114], y in [22,52], z in [-10,10]) with Even HaShtiyah only
  addBox('DevirFloor', -134, -114, 21.2, 22.0, -10, 10, matGoldFloor);
  addBox('DevirCeil', -134, -114, 52.0, 53.0, -10, 10, matGoldWall);
  addBox('DevirWest', -135, -134, 22, 52, -11, 11, matGoldWall);
  addBox('DevirNorth', -134, -114, 22, 52, -11, -10, matGoldWall);
  addBox('DevirSouth', -134, -114, 22, 52, 10, 11, matGoldWall);
  addBox('EvenHaShtiyah', -125, -123, 22.0, 22.125, -1, 1, matLimestone);

  // Single Menorah on south side + muted bounce for empty Devir
  addMenorahCluster('EZ', -98.5, 24.7, 7.5);
  addBox('HeichalBounce', -95, -91, 38, 38.6, -2, 2, matWarmBounce);
  addBox('DevirBounce', -123, -121, 34, 34.5, -2, 2, matEmptyDevirBounceEzra);

  return [
    { name: 'ulam',    tx: -59.0, ty: 28.5, tz: 0 },
    { name: 'heichal', tx: -93.0, ty: 28.5, tz: 0 },
    { name: 'devir',   tx: -121.5, ty: 28.0, tz: 0 },
  ];
}

function buildMishkan() {
  // Floor 0 desert sand, ceiling 10 Yerios tapestry, width z in [-5,5], gilded kerashim walls
  addBox('ThresholdFloor', -99, -93, -0.6, 0.0, -5, 5, matSand);
  addBox('HeichalFloor', -118.6, -99, -0.6, 0.0, -5, 5, matSand);
  addBox('DevirFloor', -129, -119, -0.6, 0.0, -5, 5, matSand);
  addBox('CeilYerios', -129, -99, 10.0, 10.6, -5, 5, matYerios);
  // Gilded acacia kerashim north, south, west walls
  addBox('SideNorth', -129, -99, 0, 10, -5.8, -5.0, matGoldWall);
  addBox('SideSouth', -129, -99, 0, 10, 5.0, 5.8, matGoldWall);
  addBox('WestWall', -129.8, -129.0, 0, 10, -5.8, 5.8, matGoldWall);
  // East Masach curtain at x in [-99,-98], open z in [-2.6,2.6], y in [0,10]
  addBox('MasachN', -99, -98, 0, 10, -5, -2.6, matParoches);
  addBox('MasachS', -99, -98, 0, 10, 2.6, 5, matParoches);
  // Parted Paroches at x in [-119,-118.6], open z in [-1.85,1.85]
  addBox('ParochesN', -119.0, -118.6, 0, 10, -5, -1.85, matParoches);
  addBox('ParochesS', -119.0, -118.6, 0, 10, 1.85, 5, matParoches);
  // Golden Aron + 10-tefach Kapores Keruvim
  addBox('AronMass', -125.0, -123.5, 0, 1.5, -1.25, 1.25, matGoldFloor);
  addBox('KaporesKeruvMass', -124.9, -123.6, 1.5, 3.2, -1.25, 1.25, matGoldWall);
  // Menorah on south side + warm bounce emitters
  addMenorahCluster('MS', -111.0, 2.2, 3.2);
  addBox('HeichalBounce', -110.5, -108.5, 7.6, 8.0, -1.2, 1.2, matWarmBounce);
  addBox('DevirBounce', -123.5, -121.8, 7.4, 7.8, -1.2, 1.2, matWarmBounce);

  return [
    { name: 'ulam',    tx: -97.5, ty: 4.2, tz: 0 },
    { name: 'heichal', tx: -109.0, ty: 4.5, tz: 0 },
    { name: 'devir',   tx: -122.5, ty: 4.5, tz: 0 },
  ];
}

function buildShiloh() {
  // Same 30x10x10 footprint: Judean limestone walls + woven Yerios canopy ceiling (Zevachim 118b)
  addBox('ThresholdFloor', -97, -93, -0.6, 0.0, -5, 5, matMarble);
  addBox('HeichalFloor', -118.6, -99, -0.6, 0.0, -5, 5, matMarble);
  addBox('DevirFloor', -129, -119, -0.6, 0.0, -5, 5, matMarble);
  addBox('CeilYerios', -129, -99, 10.0, 10.6, -5, 5, matYerios);
  // Stone walls
  addBox('SideNorth', -129, -99, 0, 10, -6.0, -5.0, matLimestone);
  addBox('SideSouth', -129, -99, 0, 10, 5.0, 6.0, matLimestone);
  addBox('WestWall', -130.0, -129.0, 0, 10, -6.0, 6.0, matLimestone);
  // Stone east wall x in [-99,-97], portal z in [-2.7,2.7], y in [0,7.5]
  addBox('EastN', -99, -97, 0, 10, -5, -2.7, matLimestone);
  addBox('EastS', -99, -97, 0, 10, 2.7, 5, matLimestone);
  addBox('EastTop', -99, -97, 7.5, 10, -2.7, 2.7, matLimestone);
  // Parted Paroches at x in [-119,-118.6], open z in [-1.85,1.85]
  addBox('ParochesN', -119.0, -118.6, 0, 10, -5, -1.85, matParoches);
  addBox('ParochesS', -119.0, -118.6, 0, 10, 1.85, 5, matParoches);
  // Golden Aron + Kapores Keruvim
  addBox('AronMass', -125.0, -123.5, 0, 1.5, -1.25, 1.25, matGoldFloor);
  addBox('KaporesKeruvMass', -124.9, -123.6, 1.5, 3.2, -1.25, 1.25, matGoldWall);
  // Menorah on south side + warm bounce emitters
  addMenorahCluster('SH', -111.0, 2.2, 3.2);
  addBox('HeichalBounce', -110.5, -108.5, 7.6, 8.0, -1.2, 1.2, matWarmBounce);
  addBox('DevirBounce', -123.5, -121.8, 7.4, 7.8, -1.2, 1.2, matWarmBounce);

  return [
    { name: 'ulam',    tx: -96.5, ty: 4.2, tz: 0 },
    { name: 'heichal', tx: -109.0, ty: 4.5, tz: 0 },
    { name: 'devir',   tx: -122.5, ty: 4.5, tz: 0 },
  ];
}

const builders = {
  bayis_shlishi: buildBayisShlishi,
  bayis_rishon: buildBayisRishon,
  bayis_sheni: buildBayisSheni,
  bayis_sheni_ezra: buildBayisSheniEzra,
  mishkan: buildMishkan,
  shiloh: buildShiloh,
};

const rendered = [];
for (const [eraId, build] of Object.entries(builders)) {
  clearSceneObjects();
  const probes = build();
  const camObj = addEnvironmentAndCamera();
  for (const p of probes) {
    camObj.location = [p.tx * AMAH, -p.tz * AMAH, p.ty * AMAH];
    const stem = eraId + '_' + p.name;
    const exrPath = '${TMP_DIR}/' + stem + '.exr';
    scene.render.filepath = exrPath;
    bpy.ops.render.render({ write_still: true });
    const img = D.images.load(exrPath, { check_existing: false });
    img.colorspace_settings.name = 'Non-Color';
    const f32 = new Float32Array(img.pixels);
    fs.write_bytes(stem + '.f32', f32);
    rendered.push({ era: eraId, name: p.name, width: img.size[0], height: img.size[1], floats: f32.length });
    D.images.remove(img);
  }
}
return { rendered };
`;
}

function integrateSH(floats, w, h, dcTarget) {
  const sh = new THREE.SphericalHarmonics3();
  const basis = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const dir = new THREE.Vector3();
  const hemi = { px: 0, nx: 0, py: 0, ny: 0, pz: 0, nz: 0 };
  const hemiW = { px: 0, nx: 0, py: 0, ny: 0, pz: 0, nz: 0 };
  let totalWeight = 0;

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const theta = (1 - v) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const phi = (u - 0.5) * 2 * Math.PI;
      const bx = Math.sin(phi) * sinTheta;
      const by = Math.cos(phi) * sinTheta;
      const bz = cosTheta;
      // Blender Z-up -> Three.js Y-up: (bx, bz, -by)
      const tx = bx;
      const ty = bz;
      const tz = -by;
      const wt = Math.max(1e-5, sinTheta);
      totalWeight += wt;

      const o = (y * w + x) * 4;
      const r = Math.min(24, Math.max(0, Number.isFinite(floats[o]) ? floats[o] : 0));
      const g = Math.min(24, Math.max(0, Number.isFinite(floats[o + 1]) ? floats[o + 1] : 0));
      const b = Math.min(24, Math.max(0, Number.isFinite(floats[o + 2]) ? floats[o + 2] : 0));
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (tx > 0) { hemi.px += luma * wt; hemiW.px += wt; } else { hemi.nx += luma * wt; hemiW.nx += wt; }
      if (ty > 0) { hemi.py += luma * wt; hemiW.py += wt; } else { hemi.ny += luma * wt; hemiW.ny += wt; }
      if (tz > 0) { hemi.pz += luma * wt; hemiW.pz += wt; } else { hemi.nz += luma * wt; hemiW.nz += wt; }

      dir.set(tx, ty, tz);
      THREE.SphericalHarmonics3.getBasisAt(dir, basis);
      for (let j = 0; j < 9; j++) {
        sh.coefficients[j].x += basis[j] * r * wt;
        sh.coefficients[j].y += basis[j] * g * wt;
        sh.coefficients[j].z += basis[j] * b * wt;
      }
    }
  }
  const norm = (4 * Math.PI) / totalWeight;
  for (let j = 0; j < 9; j++) sh.coefficients[j].multiplyScalar(norm);

  // Calibrate linear irradiance scale preserving exact Cycles directional/chromatic ratios.
  const c0 = sh.coefficients[0];
  const dcLuma = (0.2126 * c0.x + 0.7152 * c0.y + 0.0722 * c0.z) * 0.886227;
  const scale = dcLuma > 1e-4 ? dcTarget / dcLuma : 1;
  const tuples = sh.coefficients.map((c) => {
    const r = +(c.x * scale).toFixed(5);
    const g = +(c.y * scale).toFixed(5);
    const b = +(c.z * scale).toFixed(5);
    return [r, g, b];
  });
  return {
    tuples,
    rawDcLuma: +dcLuma.toFixed(4),
    scale: +scale.toFixed(4),
    hemi: {
      east: +(hemi.px / Math.max(1e-5, hemiW.px)).toFixed(3),
      west: +(hemi.nx / Math.max(1e-5, hemiW.nx)).toFixed(3),
      up: +(hemi.py / Math.max(1e-5, hemiW.py)).toFixed(3),
      down: +(hemi.ny / Math.max(1e-5, hemiW.ny)).toFixed(3),
      south: +(hemi.pz / Math.max(1e-5, hemiW.pz)).toFixed(3),
      north: +(hemi.nz / Math.max(1e-5, hemiW.nz)).toFixed(3),
    },
  };
}

async function main() {
  const scriptPath = path.join(TMP_DIR, 'bake-radiosity.js');
  await fs.writeFile(scriptPath, buildBlenderScript());

  try {
    runBa(['session.reset']);
    const res = runBa(['script.run', '--root', TMP_DIR, '--path', scriptPath, '--timeout_ms', '480000']);
    console.log(`Rendered ${res.result?.rendered?.length ?? 0} probes across ${ERA_ORDER.length} eras.`);

    const bakedByEra = {};
    for (const eraId of ERA_ORDER) {
      bakedByEra[eraId] = {};
      console.log(`\nEra: ${eraId}`);
      for (const zone of ZONES) {
        const buf = await fs.readFile(path.join(TMP_DIR, `${eraId}_${zone}.f32`));
        const floats = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
        const out = integrateSH(floats, W, H, ERA_DC_TARGETS[eraId][zone]);
        bakedByEra[eraId][zone] = out.tuples;
        console.log(`  ${zone}: rawDcLuma=${out.rawDcLuma} scale=${out.scale} hemi=`, out.hemi);
        console.log(`    c0=${JSON.stringify(out.tuples[0])}`);
      }
    }

    const fmt = (arr) => arr.map((t) => `      [${t.join(', ')}],`).join('\n');
    const eraBlocks = ERA_ORDER.map((eraId) => {
      const z = bakedByEra[eraId];
      return `  ${eraId}: {\n    ulam: [\n${fmt(z.ulam)}\n    ],\n    heichal: [\n${fmt(z.heichal)}\n    ],\n    devir: [\n${fmt(z.devir)}\n    ],\n  },`;
    }).join('\n');

    const ts = `/**
 * Cycles-baked L2 Spherical Harmonics Sanctuary multi-bounce radiosity probes for all 6 eras.
 * Generated by \`node scripts/baku/bake-sanctuary-radiosity.mjs\` (CPU Cycles, 4 bounces, undenoised).
 * Linear irradiance coefficients ordered identically to \`THREE.SphericalHarmonics3.coefficients\` (9 × RGB).
 */
import type { TempleEraId } from './eras';

export type SanctuaryRadiosityZone = 'ulam' | 'heichal' | 'devir';
export type SanctuaryRadiositySet = Readonly<Record<SanctuaryRadiosityZone, readonly (readonly [number, number, number])[]>>;

export const ERA_SANCTUARY_RADIOSITY_SH: Readonly<Record<TempleEraId, SanctuaryRadiositySet>> = {
  // The same boards, dimensions and coverings enclose both portable sanctuaries.
  get givon(): SanctuaryRadiositySet { return this.mishkan; },
${eraBlocks}
};

export const SANCTUARY_RADIOSITY_SH: SanctuaryRadiositySet = ERA_SANCTUARY_RADIOSITY_SH.bayis_shlishi;
`;
    await fs.writeFile(OUT_TS, ts, 'utf8');
    console.log(`\nWrote ${path.relative(ROOT, OUT_TS)}`);
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // ignore if already stopped
    }
  }
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
  try {
    await main();
  } finally {
    fsSync.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

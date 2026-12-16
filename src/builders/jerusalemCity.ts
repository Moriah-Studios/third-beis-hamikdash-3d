/**
 * Era-accurate surrounding Jerusalem cityscape, excavated Ir David & Ophel landmarks,
 * Modern-Day Jerusalem skyline & neighborhoods for Bayis Shlishi, pilgrim processions,
 * and GPU-animated circling doves.
 *
 * Designed for high visual authenticity and minimal GPU overhead:
 *  - Every building carries a deep foundation skirt seated cleanly into `terrainHeightAt(x, z)`
 *  - Static landmark meshes are box-UV mapped and merged per material into minimal draw calls
 *  - Distant buildings/cityscapes are batched in InstancedMesh with tight frustum bounds
 *  - `castShadow = false` on all distant city meshes so zero triangles enter the shadow map
 *  - Era gating ensures:
 *      · mishkan / shiloh -> wilderness (quarters hidden; doves soar overhead)
 *      · bayis_rishon     -> Har HaBayis + Solomonic Ophel wall/four-chambered gate/palace +
 *                            Ir David (Stepped Stone Structure, Gihon Tower, ridge houses, rock Shiloach)
 *      · bayis_sheni_ezra -> Nehemiah's eastern crest wall/tower + Ir David ridge houses + rock Shiloach
 *      · bayis_sheni      -> Full Herodian Jerusalem (Upper City villas, Bezetha, First/Second walls,
 *                            Ir David, stepped Shiloach Pool, Stepped Pilgrimage Road & Ophel Mikva'os)
 *      · bayis_shlishi    -> Modern-Day Jerusalem (Jerusalem-stone blocks, western skyline towers,
 *                            Ottoman Old City walls, Hurva dome, Mt Scopus tower, Chords Bridge,
 *                            Har HaZeisim terraces, perimeter ring roads, modern-frum pilgrims) +
 *                            the excavated City of David Archaeological Park (Millo, Gihon, Pilgrimage Road,
 *                            Ophel Mikva'os & stepped Shiloach Pool)
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TempleEraId } from '../data/eras';
import { HERODIAN_WORLD_METERS, pointDist } from '../data/herodianMount';
import { MOUNT_APPROACHES, terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { seededRandom } from '../materials/shaders';
import { TILE_METERS, applyBoxUV, type MaterialLibrary } from '../materials/textures';

export interface JerusalemCityController {
  readonly group: THREE.Group;
  /** Frustum-culled city & landmark subtree (registered with VisibilitySet). */
  readonly quarters: THREE.Group;
  /** Lightweight source-tagged Ir David & Shiloach archaeological landmarks for raycast picking. */
  readonly pickable: THREE.Group;
  setEra(era: TempleEraId): void;
  setExistingPlatform(on: boolean): void;
  setPresentOnly(presentOnly: boolean): void;
  update(elapsed: number): void;
  dispose(): void;
}

const isJerusalemEra = (era: TempleEraId): boolean =>
  era !== 'mishkan' && era !== 'shiloh';

// ---------------------------------------------------------------------------
// Clearance & geometry helpers
// ---------------------------------------------------------------------------

function nearSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number, pad: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz || 1;
  const t = THREE.MathUtils.clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz)) < pad;
}

const OPHEL_RIDGE_PATH: readonly [number, number][] = [
  [-14, 598],
  [-10, 420],
  [0, 310],
  [0, 236],
  [0, 214],
];

const PILGRIMAGE_PATH: readonly [number, number][] = [
  [-22, 602],
  [-36, 576],
  [-54, 530],
  [-72, 480],
  [-90, 432],
  [-110, 388],
  [-130, 348],
  [-148, 312],
  [-164, 276],
];

const OPHEL_SPUR_PATH: readonly [number, number][] = [
  [-128, 344],
  [-94, 316],
  [-58, 296],
];

function nearArchaeologicalLandmark(x: number, z: number): boolean {
  // Stepped Stone Structure (HaMillo) & Gihon Spring Tower along Kidron crest
  if (x > 74 && x < 152 && z > 258 && z < 358) return true;
  if (x > 110 && x < 156 && z > 388 && z < 436) return true;
  // Solomonic Ophel Palace / Wall zone directly south of the Mount
  if (x > -58 && x < 98 && z > 175 && z < 274) return true;
  // Ophel Public Mikva'os Plaza
  if (x > -72 && x < 48 && z > 272 && z < 320) return true;
  // Monumental Stepped Shiloach Pool
  if (x > -48 && x < 24 && z > 594 && z < 668) return true;
  // Stepped Pilgrimage Road & eastern Ophel spur
  for (let i = 1; i < PILGRIMAGE_PATH.length; i++) {
    const a = PILGRIMAGE_PATH[i - 1]!;
    const b = PILGRIMAGE_PATH[i]!;
    if (nearSegment(x, z, a[0], a[1], b[0], b[1], 12)) return true;
  }
  for (let i = 1; i < OPHEL_SPUR_PATH.length; i++) {
    const a = OPHEL_SPUR_PATH[i - 1]!;
    const b = OPHEL_SPUR_PATH[i]!;
    if (nearSegment(x, z, a[0], a[1], b[0], b[1], 11)) return true;
  }
  return false;
}

/** Shared Mount, Approach & Valley clearance used for ancient city placement. */
function isAncientCityClear(x: number, z: number): boolean {
  if (x > 142) return false;
  if (x > -205 && x < 168 && z > -296 && z < 294) return false;
  if (x > -235 && x < -145 && z > 192 && z < 292) return false;
  if (x > -445 && x < -150 && z > 84 && z < 124) return false;
  if (x > -425 && x < -125 && Math.abs(z) < 22) return false;
  if (nearArchaeologicalLandmark(x, z)) return false;
  for (const spec of MOUNT_APPROACHES) {
    const along = spec.axis === 'x' ? x : z;
    const across = spec.axis === 'x' ? z : x;
    const lo = Math.min(spec.from, spec.to) - 18;
    const hi = Math.max(spec.from, spec.to) + 18;
    if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 16) return false;
  }
  return true;
}

/** Clearance for Modern-Day Jerusalem blocks/towers around Bayis Shlishi. */
function isModernCityClear(x: number, z: number): boolean {
  // Herodian enclosure + Kotel Plaza + buffer around Temple Mount
  if (x > -255 && x < 168 && z > -298 && z < 285) return false;
  // Western Viaducts (both sacred-center and Wilson's Bridge corridor)
  if (x > -465 && x < -145 && (Math.abs(z) < 24 || (z > 80 && z < 128))) return false;
  // Kidron floor + Parah Adumah sightline corridor eastward toward Har HaZeisim
  if (x > 135 && x < 640 && Math.abs(z) < 95) return false;
  if (x >= 135 && x < 345 && Math.abs(z) < 240) return false;
  // City of David Archaeological Park (preserved open & excavated south of the Mount)
  if (x > -92 && x < 152 && z > 220 && z < 675) return false;
  if (nearArchaeologicalLandmark(x, z)) return false;
  // Hurva Synagogue plaza, Tower of David plaza, Har HaZeisim cemetery slopes
  if (Math.hypot(x - -345, z - 195) < 36) return false;
  if (Math.hypot(x - -615, z - 25) < 42) return false;
  if (x > 345 && x < 585 && z > 88 && z < 342) return false;
  // Chords Bridge crest & Mt Scopus Landmark
  if (Math.hypot(x - -1420, z - -560) < 75) return false;
  if (Math.hypot(x - 620, z - -760) < 55) return false;
  for (const spec of MOUNT_APPROACHES) {
    const along = spec.axis === 'x' ? x : z;
    const across = spec.axis === 'x' ? z : x;
    const lo = Math.min(spec.from, spec.to) - 22;
    const hi = Math.max(spec.from, spec.to) + 22;
    if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 20) return false;
  }
  return true;
}

function addBoxMeshPart(
  target: THREE.BufferGeometry[],
  x0: number, x1: number,
  y0: number, y1: number,
  z0: number, z1: number,
  tile: readonly [number, number],
  ry = 0,
): void {
  const sx = Math.abs(x1 - x0);
  const sy = Math.abs(y1 - y0);
  const sz = Math.abs(z1 - z0);
  if (sx < 0.02 || sy < 0.02 || sz < 0.02) return;
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (ry !== 0) g.rotateY(ry);
  g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  target.push(applyBoxUV(g.toNonIndexed(), tile));
}

/** Add a terrain-seated stone wall segment with periodic projecting square watchtowers. */
function addWallSegment(
  target: THREE.BufferGeometry[],
  ax: number, az: number,
  bx: number, bz: number,
  thickness: number,
  height: number,
  tile: readonly [number, number],
  towerSpacing = 85,
  footDepth = 16,
  stepLenTarget = 26,
): void {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / stepLenTarget));
  const yaw = Math.atan2(az - bz, bx - ax);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const mx = ax + (bx - ax) * t;
    const mz = az + (bz - az) * t;
    const segLen = dist / steps + 0.7;
    const gH = terrainHeightAt(mx, mz);
    const topY = gH + height;
    const botY = gH - footDepth;
    const wall = new THREE.BoxGeometry(segLen, topY - botY, thickness)
      .rotateY(yaw)
      .translate(mx, (topY + botY) * 0.5, mz)
      .toNonIndexed();
    target.push(applyBoxUV(wall, tile));
  }
  if (towerSpacing > 0) {
    const towers = Math.max(1, Math.floor(dist / towerSpacing));
    for (let i = 0; i <= towers; i++) {
      const t = i / towers;
      const tx = ax + (bx - ax) * t;
      const tz = az + (bz - az) * t;
      const gH = terrainHeightAt(tx, tz);
      const topY = gH + height + 4.5;
      const botY = gH - footDepth;
      const tw = new THREE.BoxGeometry(thickness * 2.5, topY - botY, thickness * 2.5)
        .rotateY(yaw)
        .translate(tx, (topY + botY) * 0.5, tz)
        .toNonIndexed();
      target.push(applyBoxUV(tw, tile));
    }
  }
}

function makeMergedMesh(
  name: string,
  parts: THREE.BufferGeometry[],
  material: THREE.Material,
  sourceId?: string,
  receiveShadow = false,
): THREE.Mesh | null {
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadow;
  if (sourceId) tagSource(mesh, sourceId);
  return mesh;
}

// ---------------------------------------------------------------------------
// Facade textures & unit building geometries
// ---------------------------------------------------------------------------

/** Procedural Judean limestone & arched-window facade texture (512×512) for ancient houses. */
function createCityFacadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRandom(901);

  ctx.fillStyle = '#d9ccb0';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 24) {
    const shade = 205 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 32})`;
    ctx.fillRect(0, y, 512, 23);
    ctx.fillStyle = 'rgba(72, 58, 38, 0.22)';
    ctx.fillRect(0, y + 23, 512, 1);
    const offset = (y / 24) % 2 ? 28 : 0;
    for (let x = offset; x < 512; x += 56) ctx.fillRect(x, y, 1, 24);
  }

  const drawWindow = (cx: number, cy: number, rw: number, rh: number): void => {
    ctx.fillStyle = '#efe5cf';
    ctx.fillRect(cx - rw - 4, cy - rh - 4, (rw + 4) * 2, rh * 2 + 8);
    ctx.fillStyle = '#261e16';
    ctx.beginPath();
    ctx.arc(cx, cy - rh * 0.25, rw, Math.PI, 0, false);
    ctx.lineTo(cx + rw, cy + rh);
    ctx.lineTo(cx - rw, cy + rh);
    ctx.closePath();
    ctx.fill();
  };
  for (const rowY of [58, 128]) {
    for (const colX of [64, 192, 320, 448]) drawWindow(colX, rowY, 16, 20);
  }
  ctx.fillStyle = '#efe6d0';
  ctx.fillRect(0, 92, 512, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Procedural modern Jerusalem stone facade texture (512×512) with modern recessed glass windows & stone spandrels. */
function createModernFacadeTexture(tower = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRandom(tower ? 4412 : 3307);

  // Pale cream-gold Jerusalem limestone cladding base
  ctx.fillStyle = tower ? '#e7decb' : '#ebe3d0';
  ctx.fillRect(0, 0, 512, 512);

  // Tight modern dressed stone courses
  for (let y = 0; y < 512; y += 16) {
    const shade = (tower ? 222 : 226) + Math.floor(rand() * 18);
    ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 22})`;
    ctx.fillRect(0, y, 512, 15);
    ctx.fillStyle = 'rgba(95, 82, 62, 0.16)';
    ctx.fillRect(0, y + 15, 512, 1);
    const offset = (y / 16) % 2 ? 24 : 0;
    for (let x = offset; x < 512; x += 48) ctx.fillRect(x, y, 1, 16);
  }

  // Upper half (v = 0.56..0.98 -> canvas y = 10..225) carries rows of modern rectangular dark glass windows & balconies
  const rows = tower ? 4 : 3;
  const rowStart = 18;
  const rowStep = tower ? 52 : 66;
  const winH = tower ? 30 : 32;
  const winCols = tower ? 5 : 4;
  const colStep = 512 / winCols;
  for (let r = 0; r < rows; r++) {
    const wy = rowStart + r * rowStep;
    // Pale dressed stone sill/balcony ledge below each floor
    ctx.fillStyle = '#f4eee0';
    ctx.fillRect(0, wy + winH + 4, 512, 6);
    for (let k = 0; k < winCols; k++) {
      const wx = k * colStep + (tower ? 10 : 18);
      const ww = colStep - (tower ? 20 : 36);
      // Warm architectural frame
      ctx.fillStyle = '#cfc4ad';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, winH + 4);
      // Dark tinted sky-reflecting modern glass pane
      ctx.fillStyle = tower ? '#263848' : '#2f3c46';
      ctx.fillRect(wx, wy, ww, winH);
      // Subtle mullion strip
      ctx.fillStyle = '#6f7d86';
      ctx.fillRect(wx + ww * 0.48, wy, 3, winH);
      if (!tower && r === 1) {
        // Glass balcony rail hint on middle residential stories
        ctx.fillStyle = 'rgba(205, 222, 232, 0.35)';
        ctx.fillRect(wx - 6, wy + winH - 11, ww + 12, 11);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Unit box with windowed upper story (y = 0..1) and plain limestone foundation skirt (y = -skirt..0). */
function windowedStoryBox(uRepeat = 1, skirtDepth = 8, skirtTiles = 1): THREE.BufferGeometry {
  const story = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const pos = story.getAttribute('position');
  const norm = story.getAttribute('normal');
  const uv = story.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(norm.getY(i)) > 0.5) {
      uv.setXY(i, pos.getX(i) * 0.5 + 0.5, 0.14);
    } else {
      const y = pos.getY(i);
      const u = (Math.abs(norm.getX(i)) > 0.5 ? pos.getZ(i) + 0.5 : pos.getX(i) + 0.5) * uRepeat;
      uv.setXY(i, u, 0.56 + y * 0.42);
    }
  }
  const skirt = new THREE.BoxGeometry(1, skirtDepth, 1).translate(0, -skirtDepth * 0.5, 0).toNonIndexed();
  const sPos = skirt.getAttribute('position');
  const sNorm = skirt.getAttribute('normal');
  const sUv = skirt.getAttribute('uv');
  for (let i = 0; i < sPos.count; i++) {
    const u = (Math.abs(sNorm.getX(i)) > 0.5 ? sPos.getZ(i) + 0.5 : sPos.getX(i) + 0.5) * uRepeat;
    const v = 0.02 + (((sPos.getY(i) + skirtDepth) / skirtDepth) * 0.42 * skirtTiles) % 0.42;
    sUv.setXY(i, u, v);
  }
  return mergeGeometries([story, skirt], false)!;
}

function flatHouseGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1, 8);
  const t = 0.08, h = 0.15;
  const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const ni = g.toNonIndexed();
    const u = ni.getAttribute('uv');
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.15);
    return ni;
  };
  const pN = plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, -0.5 + t / 2));
  const pS = plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, 0.5 - t / 2));
  const pE = plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(0.5 - t / 2, 1 + h / 2, 0));
  const pW = plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(-0.5 + t / 2, 1 + h / 2, 0));
  const merged = mergeGeometries([body, pN, pS, pE, pW], false)!;
  merged.computeVertexNormals();
  return merged;
}

/** Modern Jerusalem apartment block: stepped parapet + clean mechanical/solar roof penthouse + 16 m slope skirt. */
function modernBlockGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1.5, 16);
  const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const ni = g.toNonIndexed();
    const u = ni.getAttribute('uv');
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.18);
    return ni;
  };
  const t = 0.06, h = 0.09;
  const parts = [
    body,
    plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, -0.5 + t / 2)),
    plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, 0.5 - t / 2)),
    plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(0.5 - t / 2, 1 + h / 2, 0)),
    plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(-0.5 + t / 2, 1 + h / 2, 0)),
    plain(new THREE.BoxGeometry(0.46, 0.12, 0.46).translate(0.08, 1.06, -0.06)),
  ];
  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  return merged;
}

/** Modern Jerusalem high-rise podium + clean vertical limestone-and-glass shaft. */
function modernTowerGeometry(): THREE.BufferGeometry {
  const tier = (w: number, d: number, y0: number, y1: number, repU: number, repV: number): THREE.BufferGeometry => {
    const box = new THREE.BoxGeometry(w, y1 - y0, d).translate(0, (y0 + y1) * 0.5, 0).toNonIndexed();
    const pos = box.getAttribute('position');
    const norm = box.getAttribute('normal');
    const uv = box.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(norm.getY(i)) > 0.5) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, 0.12);
      else {
        const ty = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1);
        const u = (Math.abs(norm.getX(i)) > 0.5 ? pos.getZ(i) / d + 0.5 : pos.getX(i) / w + 0.5) * repU;
        const vSeg = (ty * repV) % 1;
        uv.setXY(i, u, 0.56 + vSeg * 0.42);
      }
    }
    return box;
  };
  const skirt = new THREE.BoxGeometry(1, 20, 1).translate(0, -10, 0).toNonIndexed();
  const sUv = skirt.getAttribute('uv');
  for (let i = 0; i < sUv.count; i++) sUv.setXY(i, sUv.getX(i), 0.16);
  const parapet = new THREE.BoxGeometry(0.92, 0.035, 0.92).translate(0, 1.015, 0).toNonIndexed();
  const pUv = parapet.getAttribute('uv');
  for (let i = 0; i < pUv.count; i++) pUv.setXY(i, pUv.getX(i), 0.16);
  const core = new THREE.BoxGeometry(0.42, 0.06, 0.42).translate(0.08, 1.03, -0.06).toNonIndexed();
  const cUv = core.getAttribute('uv');
  for (let i = 0; i < cUv.count; i++) cUv.setXY(i, cUv.getX(i), 0.16);

  const merged = mergeGeometries([
    skirt,
    tier(1, 1, 0, 0.24, 2, 1),
    tier(0.88, 0.88, 0.24, 1.0, 2, 2),
    parapet,
    core,
  ], false)!;
  merged.computeVertexNormals();
  return merged;
}

/** Tall sleek rectangular Jerusalem commercial/residential slab high-rise (zero ziggurat taper). */
function modernSlabTowerGeometry(): THREE.BufferGeometry {
  const shaft = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const pos = shaft.getAttribute('position');
  const norm = shaft.getAttribute('normal');
  const uv = shaft.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(norm.getY(i)) > 0.5) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, 0.14);
    else {
      const y = pos.getY(i);
      const u = (Math.abs(norm.getX(i)) > 0.5 ? pos.getZ(i) + 0.5 : pos.getX(i) + 0.5) * 2;
      const vSeg = (y * 2.5) % 1;
      uv.setXY(i, u, 0.56 + vSeg * 0.42);
    }
  }
  const skirt = new THREE.BoxGeometry(1, 20, 1).translate(0, -10, 0).toNonIndexed();
  const sUv = skirt.getAttribute('uv');
  for (let i = 0; i < sUv.count; i++) sUv.setXY(i, sUv.getX(i), 0.16);
  const cornice = new THREE.BoxGeometry(1.03, 0.03, 1.03).translate(0, 1.015, 0).toNonIndexed();
  const cUv = cornice.getAttribute('uv');
  for (let i = 0; i < cUv.count; i++) cUv.setXY(i, cUv.getX(i), 0.16);

  const merged = mergeGeometries([skirt, shaft, cornice], false)!;
  merged.computeVertexNormals();
  return merged;
}

function villaBodyGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1.5, 8);
  body.computeVertexNormals();
  return body;
}

function hipRoofGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.32, 0.78, 0.18, 4).rotateY(Math.PI / 4).translate(0, 1.09, 0).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

function roofDomeGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.26, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1, 0).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

function ancientOuterWallGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tile = TILE_METERS.jerusalemLimestone;
  // First Wall crest wrapping the Upper City (Har Tzion) on the west
  addWallSegment(parts, -210, 520, -490, 440, 2.8, 8.5, tile);
  addWallSegment(parts, -490, 440, -680, 140, 2.8, 9, tile);
  addWallSegment(parts, -680, 140, -620, -210, 2.8, 9, tile);
  // Second Wall closing the northern Bezetha ridge
  addWallSegment(parts, -620, -210, -340, -430, 2.6, 8, tile);
  addWallSegment(parts, -340, -430, 115, -490, 2.6, 8, tile);
  // Herodian eastern/southern Ir David ridge fortification linking up to Herod's SE corner
  addWallSegment(parts, 134, 245, 138, 305, 2.8, 8, tile);
  addWallSegment(parts, 138, 305, 126, 480, 2.8, 8, tile);
  addWallSegment(parts, 126, 480, 82, 680, 2.8, 8, tile);
  addWallSegment(parts, 82, 680, -88, 725, 2.6, 7.5, tile);
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  return merged;
}

// ---------------------------------------------------------------------------
// Circling Jerusalem Doves (GPU vertex shader, 1 InstancedMesh draw call)
// ---------------------------------------------------------------------------

function buildCirclingDoves(): {
  mesh: THREE.InstancedMesh;
  timeUniform: { value: number };
  dispose: () => void;
} {
  const wingPos = new Float32Array([
    0, 0, 0.24, -0.78, 0.06, -0.08, 0, 0, -0.22,
    0, 0, 0.24, 0, 0, -0.22, 0.78, 0.06, -0.08,
    0, 0, -0.18, -0.18, 0.02, -0.44, 0.18, 0.02, -0.44,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(wingPos, 3));
  geo.computeVertexNormals();

  const count = 112;
  const orbitAttr = new Float32Array(count * 4);
  const motionAttr = new Float32Array(count * 4);
  const rand = seededRandom(4815);

  const placeFlock = (
    start: number, n: number,
    cx: number, cy: number, cz: number,
    radMin: number, radMax: number,
    spreadXZ: number, spreadY: number,
    speedMin: number, speedMax: number,
    scaleMin: number, scaleMax: number,
  ): void => {
    for (let k = 0; k < n; k++) {
      const i = start + k;
      const o = i * 4;
      orbitAttr[o] = cx + (rand() - 0.5) * spreadXZ;
      orbitAttr[o + 1] = cy + (rand() - 0.5) * spreadY;
      orbitAttr[o + 2] = cz + (rand() - 0.5) * spreadXZ;
      orbitAttr[o + 3] = radMin + rand() * (radMax - radMin);

      const dir = rand() < 0.5 ? 1 : -1;
      motionAttr[o] = dir * (speedMin + rand() * (speedMax - speedMin));
      motionAttr[o + 1] = rand() * Math.PI * 2;
      motionAttr[o + 2] = 6.5 + rand() * 3.5;
      motionAttr[o + 3] = scaleMin + rand() * (scaleMax - scaleMin);
    }
  };

  placeFlock(0, 36, -32, 74, 0, 26, 72, 40, 22, 0.14, 0.24, 0.9, 1.35);
  placeFlock(36, 44, 215, 34, 15, 42, 115, 95, 36, 0.09, 0.18, 1.0, 1.5);
  placeFlock(80, 32, -55, 22, 290, 30, 88, 90, 26, 0.11, 0.21, 0.85, 1.3);

  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitAttr, 4));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motionAttr, 4));

  const timeUniform = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({ color: 0xf4eee0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBirdTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aOrbit;
attribute vec4 aMotion;
uniform float uBirdTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float bAngle = aMotion.y + uBirdTime * aMotion.x;
        float bFlap = sin(uBirdTime * aMotion.z + aMotion.y * 7.0) * 0.45 * abs(position.x);
        vec3 bLocal = vec3(position.x, position.y + bFlap, position.z) * aMotion.w;
        float bBank = sign(aMotion.x) * 0.26;
        float cb = cos(bBank), sb = sin(bBank);
        bLocal.xy = vec2(bLocal.x * cb - bLocal.y * sb, bLocal.x * sb + bLocal.y * cb);
        float bRx = aOrbit.w;
        float bRz = aOrbit.w * 0.78;
        vec2 bVel = vec2(-sin(bAngle) * bRx, cos(bAngle) * bRz) * sign(aMotion.x);
        vec2 bFwd = normalize(bVel);
        vec2 bRight = vec2(-bFwd.y, bFwd.x);
        vec3 bWorld = vec3(
          aOrbit.x + cos(bAngle) * bRx + bRight.x * bLocal.x + bFwd.x * bLocal.z,
          aOrbit.y + sin(bAngle * 2.0 + aMotion.y) * 2.6 + bLocal.y,
          aOrbit.z + sin(bAngle) * bRz + bRight.y * bLocal.x + bFwd.y * bLocal.z
        );
        transformed = bWorld;`);
  };
  mat.customProgramCacheKey = () => 'jerusalem-doves';

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'jerusalem-circling-doves';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const identity = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, identity);
    const shade = 0.84 + rand() * 0.16;
    color.setRGB(shade, shade * 0.98, shade * 0.93);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return {
    mesh,
    timeUniform,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Ir David & Archaeological Landmarks
// ---------------------------------------------------------------------------

interface LandmarkGroups {
  core: THREE.Group;
  rishonOphel: THREE.Group;
  ezraOphel: THREE.Group;
  shiloachFirst: THREE.Group;
  shiloachHerodian: THREE.Group;
  dispose: () => void;
}

function addRoadStrip(
  parts: THREE.BufferGeometry[],
  curbParts: THREE.BufferGeometry[],
  pts: readonly [number, number][],
  width: number,
  tile: readonly [number, number],
  curbTile: readonly [number, number],
  stepMeters = 6.5,
  yOffset = 0.38,
  curbHeight = 0.72,
  skirtDepth = 8,
): void {
  const half = width * 0.5;
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s]!;
    const [bx, bz] = pts[s + 1]!;
    const dist = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(dist / stepMeters));
    const yaw = Math.atan2(az - bz, bx - ax);
    const len = dist / n + 0.55;
    for (let i = 0; i < n; i++) {
      const mx = ax + ((bx - ax) * (i + 0.5)) / n;
      const mz = az + ((bz - az) * (i + 0.5)) / n;
      const gy = terrainHeightAt(mx, mz) + yOffset;
      const bed = new THREE.BoxGeometry(len, skirtDepth, width)
        .rotateY(yaw)
        .translate(mx, gy - skirtDepth * 0.5, mz)
        .toNonIndexed();
      parts.push(applyBoxUV(bed, tile));
      if (curbHeight > 0) {
        const nx = Math.sin(yaw);
        const nz = Math.cos(yaw);
        for (const side of [-1, 1] as const) {
          const cx = mx + nx * side * (half + 0.45);
          const cz = mz + nz * side * (half + 0.45);
          const curb = new THREE.BoxGeometry(len, curbHeight + 2.5, 0.9)
            .rotateY(yaw)
            .translate(cx, gy + curbHeight * 0.5 - 1.25, cz)
            .toNonIndexed();
          curbParts.push(applyBoxUV(curb, curbTile));
        }
      }
    }
  }
}

/** Smoothly drape a contoured road ribbon across hillside slope with terrain-hugging shoulders (zero jagged overlap). */
function addDrapedRoadRibbon(
  parts: THREE.BufferGeometry[],
  pts: readonly [number, number][],
  width: number,
  tile: readonly [number, number],
  stepMeters = 10,
  yOffset = 0.48,
): void {
  const half = width * 0.5;
  const shoulder = half + 0.9;
  const spine: [number, number][] = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s]!;
    const [bx, bz] = pts[s + 1]!;
    const dist = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(dist / stepMeters));
    for (let i = 0; i < n; i++) {
      const f = i / n;
      spine.push([ax + (bx - ax) * f, az + (bz - az) * f]);
    }
  }
  spine.push(pts[pts.length - 1]!);
  if (spine.length < 2) return;

  type Ring = readonly [[number, number, number], [number, number, number], [number, number, number], [number, number, number], [number, number, number]];
  const rings: Ring[] = [];
  for (let k = 0; k < spine.length; k++) {
    const [x, z] = spine[k]!;
    const prev = spine[Math.max(0, k - 1)]!;
    const next = spine[Math.min(spine.length - 1, k + 1)]!;
    const tx = next[0] - prev[0];
    const tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    // Right perpendicular in XZ: (+X tangent -> +Z right)
    const rx = -tz / len;
    const rz = tx / len;

    const olx = x - rx * shoulder, olz = z - rz * shoulder;
    const lx = x - rx * half, lz = z - rz * half;
    const rxp = x + rx * half, rzp = z + rz * half;
    const orx = x + rx * shoulder, orz = z + rz * shoulder;

    const ly = terrainHeightAt(lx, lz) + yOffset;
    const ry = terrainHeightAt(rxp, rzp) + yOffset;
    const cy = Math.max(terrainHeightAt(x, z) + yOffset + 0.08, (ly + ry) * 0.5 + 0.06);
    const oly = terrainHeightAt(olx, olz) - 1.1;
    const ory = terrainHeightAt(orx, orz) - 1.1;
    rings.push([
      [olx, oly, olz],
      [lx, ly, lz],
      [x, cy, z],
      [rxp, ry, rzp],
      [orx, ory, orz],
    ]);
  }

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number]) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(a[0] / tile[0], a[2] / tile[1], b[0] / tile[0], b[2] / tile[1], c[0] / tile[0], c[2] / tile[1]);
  };
  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k]!;
    const r1 = rings[k + 1]!;
    for (let s = 0; s < 4; s++) {
      // Winding L0 -> R0 -> R1 -> L1 guarantees +Y upward normal for horizontal tangent!
      pushTri(r0[s]!, r0[s + 1]!, r1[s + 1]!);
      pushTri(r0[s]!, r1[s + 1]!, r1[s]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  parts.push(g);
}

function buildArchaeologicalLandmarks(
  pickable: THREE.Group,
  materials: MaterialLibrary,
  waterMat: THREE.Material,
): LandmarkGroups {
  const ownedGeos: THREE.BufferGeometry[] = [];
  const register = (group: THREE.Group, mesh: THREE.Mesh | null): void => {
    if (!mesh) return;
    ownedGeos.push(mesh.geometry);
    group.add(mesh);
  };

  const stoneTile = TILE_METERS.jerusalemLimestone;
  const paveTile = TILE_METERS.courtyardPavement;
  const shishTile = TILE_METERS.avneiShish;
  const cedarTile = TILE_METERS.lebanonCedar;

  // 1. Core Ir David Monuments (visible in all Jerusalem eras + Bayis Shlishi Archaeological Park)
  const core = new THREE.Group();
  core.name = 'ir-david-core';
  {
    const stone: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];

    // Stepped Stone Structure (HaMillo): 12 cascading dressed limestone tiers on the upper eastern Kidron slope
    const tiers = 12;
    for (let i = 0; i < tiers; i++) {
      const frac = i / (tiers - 1);
      const x0 = 76 + frac * 52;
      const x1 = x0 + 9.5;
      const zMid = 308;
      const halfZ = 34 + frac * 8;
      const topY = -28 - frac * 28.5;
      const botY = terrainHeightAt(x1, zMid) - 16;
      addBoxMeshPart(stone, x0, x1, Math.min(botY, topY - 12), topY, zMid - halfZ, zMid + halfZ, stoneTile);
      addBoxMeshPart(shish, x0 - 0.15, x1 + 0.15, topY - 0.25, topY + 0.15, zMid - halfZ, zMid + halfZ, shishTile);
    }
    // Mantle crest retaining bastion crowning HaMillo
    addBoxMeshPart(stone, 68, 82, -52, -26.5, 272, 344, stoneTile);

    // Gihon Spring Fortified Tower ("Spring Tower") guarding the lower Kidron spring (Melachim I 1:33-38)
    const gx0 = 118, gx1 = 144, gz0 = 396, gz1 = 426;
    const gBaseY = terrainHeightAt(140, 411);
    const gTopY = gBaseY + 13.5;
    addBoxMeshPart(stone, gx0, gx1, gBaseY - 16, gTopY, gz0, gz1, stoneTile);
    addBoxMeshPart(stone, gx0 - 2, gx1 + 1, gBaseY - 16, gBaseY + 8, gz0 - 2, gz0 + 3, stoneTile);
    addBoxMeshPart(stone, gx0 - 2, gx1 + 1, gBaseY - 16, gBaseY + 8, gz1 - 3, gz1 + 2, stoneTile);
    addBoxMeshPart(shish, gx0 - 0.4, gx1 + 0.4, gTopY, gTopY + 0.85, gz0 - 0.4, gz1 + 0.4, shishTile);
    // Spring outlet pool & stone water channel feeding southward down the Kidron floor
    addBoxMeshPart(stone, 138, 152, gBaseY - 12, gBaseY + 0.9, 400, 422, stoneTile);
    addBoxMeshPart(water, 141, 150, gBaseY + 0.4, gBaseY + 0.98, 402, 420, paveTile);

    register(core, makeMergedMesh('ir-david-millo-gihon-stone', stone, materials.jerusalemLimestone, 'ir_david'));
    register(core, makeMergedMesh('ir-david-millo-gihon-trim', shish, materials.avneiShish, 'ir_david'));
    register(core, makeMergedMesh('ir-david-gihon-water', water, waterMat, 'ir_david'));
  }

  // 2. Solomonic Ophel Wall, Four-Chambered Gatehouse & Royal Ophel Palace (Bayis Rishon ONLY)
  const rishonOphel = new THREE.Group();
  rishonOphel.name = 'ir-david-rishon-ophel';
  {
    const stone: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];
    const cedar: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];

    // Four-chambered Solomonic Ophel Gatehouse aligned directly with the South Staircase landing (z = 216, y = -34.8 m)
    const gateY = -34.6;
    const gFoot = gateY - 18;
    addBoxMeshPart(pave, -12, 12, gFoot, gateY, 214, 244, paveTile);
    for (const s of [-1, 1] as const) {
      // Twin monumental flanking gate towers + projecting gateway jambs creating four internal chambers
      const tx0 = s < 0 ? -19 : 6.2;
      const tx1 = s < 0 ? -6.2 : 19;
      addBoxMeshPart(stone, tx0, tx1, gFoot, gateY + 14.2, 216, 238, stoneTile);
      addBoxMeshPart(shish, tx0 - 0.3, tx1 + 0.3, gateY + 14.2, gateY + 15.0, 215.7, 238.3, shishTile);
      for (const pz of [217, 224, 231, 237]) {
        const px0 = s < 0 ? -6.2 : 4.6;
        const px1 = s < 0 ? -4.6 : 6.2;
        addBoxMeshPart(stone, px0, px1, gFoot, gateY + 10.5, pz - 1.1, pz + 1.1, stoneTile);
      }
    }
    // Lintel architrave & Cedar upper gallery spanning across the central passage
    addBoxMeshPart(cedar, -6.5, 6.5, gateY + 10.4, gateY + 11.4, 216.5, 237.5, cedarTile);
    addBoxMeshPart(stone, -6.5, 6.5, gateY + 11.4, gateY + 14.2, 216.5, 237.5, stoneTile);
    addBoxMeshPart(shish, -6.8, 6.8, gateY + 14.2, gateY + 15.0, 216.2, 237.8, shishTile);

    // Solomonic Ophel Fortification Wall flanking west & east of gate and enclosing Ir David ridge (without western/northern quarters!)
    addWallSegment(stone, -54, 222, -19, 222, 3.4, 11.5, stoneTile, 35);
    addWallSegment(stone, 19, 222, 92, 222, 3.4, 11.5, stoneTile, 35);
    addWallSegment(stone, -54, 136, -54, 222, 3.2, 10.5, stoneTile, 50);
    addWallSegment(stone, 92, 136, 92, 222, 3.2, 10.5, stoneTile, 50);
    addWallSegment(stone, 92, 222, 122, 310, 3.0, 9.5, stoneTile, 65);
    addWallSegment(stone, 122, 310, 120, 480, 3.0, 9.0, stoneTile, 80);
    addWallSegment(stone, 120, 480, 78, 650, 2.8, 8.5, stoneTile, 80);
    addWallSegment(stone, 78, 650, -48, 680, 2.8, 8.0, stoneTile, 75);
    addWallSegment(stone, -48, 680, -64, 480, 2.8, 8.5, stoneTile, 80);
    addWallSegment(stone, -64, 480, -54, 222, 3.0, 9.5, stoneTile, 80);

    // Shlomo's Royal Ophel Quarter / Large Stone Structure (Beis HaMelech south-east of the Mount, above the Millo)
    const palY = -25.5;
    addBoxMeshPart(stone, 22, 82, -56, palY, 178, 218, stoneTile);
    addBoxMeshPart(pave, 23, 81, palY - 0.3, palY + 0.2, 179, 217, paveTile);
    addBoxMeshPart(stone, 26, 78, palY, palY + 12.2, 226, 266, stoneTile);
    // Courtyards & cedar-crowned House of the Forest of Lebanon wing
    addBoxMeshPart(cedar, 25, 79, palY + 12.2, palY + 13.0, 225, 267, cedarTile);
    addBoxMeshPart(shish, 24.5, 79.5, palY + 13.0, palY + 13.8, 224.5, 267.5, shishTile);
    for (let cx = 30; cx <= 74; cx += 8.8) {
      addBoxMeshPart(shish, cx - 0.7, cx + 0.7, palY, palY + 11.2, 179, 180.6, shishTile);
    }
    addBoxMeshPart(cedar, 24, 80, palY + 11.2, palY + 12.2, 178.4, 217.5, cedarTile);
    addBoxMeshPart(shish, 23.6, 80.4, palY + 12.2, palY + 12.9, 178.0, 218.0, shishTile);

    // Broad First-Temple Ophel promenade connecting the South Staircase through the Four-Chambered Gate into Ir David
    addRoadStrip(pave, stone, [[0, 244], [0, 310], [-10, 420], [-14, 598]], 7.5, paveTile, stoneTile, 7, 0.35, 0.55);

    register(rishonOphel, makeMergedMesh('ir-david-rishon-stone', stone, materials.jerusalemLimestone, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-shish', shish, materials.avneiShish, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-cedar', cedar, materials.lebanonCedar, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-pave', pave, materials.courtyardPavement, 'ir_david'));
  }

  // 3. Nehemiah's Reduced Eastern-Crest Wall & Northern Tower (Bayis Sheni Ezra/Nechemyah ONLY)
  const ezraOphel = new THREE.Group();
  ezraOphel.name = 'ir-david-ezra-ophel';
  {
    const stone: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    // Hugs the narrow upper eastern crest down to the Fountain/Water Gate (Nechemyah 3:15-27)
    addWallSegment(stone, -44, 148, -44, 222, 2.5, 7.5, stoneTile, 65);
    addWallSegment(stone, -44, 222, -8, 222, 2.5, 7.5, stoneTile, 0);
    addWallSegment(stone, 8, 222, 86, 222, 2.5, 7.5, stoneTile, 40);
    addWallSegment(stone, 82, 148, 86, 222, 2.5, 7.5, stoneTile, 65);
    addWallSegment(stone, 86, 222, 102, 310, 2.4, 7.5, stoneTile, 55);
    addWallSegment(stone, 102, 310, 104, 470, 2.4, 7.2, stoneTile, 65);
    addWallSegment(stone, 104, 470, 72, 610, 2.4, 7.0, stoneTile, 65);
    addWallSegment(stone, 72, 610, -28, 638, 2.4, 7.0, stoneTile, 55);
    addWallSegment(stone, -28, 638, -46, 460, 2.4, 7.2, stoneTile, 75);
    addWallSegment(stone, -46, 460, -44, 222, 2.4, 7.5, stoneTile, 75);
    // Projecting Northern Ophel Tower (E. Mazar excavation)
    const tGround = terrainHeightAt(82, 232);
    addBoxMeshPart(stone, 75, 92, tGround - 16, tGround + 12.5, 224, 240, stoneTile);
    addRoadStrip(pave, stone, [[0, 218], [0, 310], [-10, 420], [-14, 598]], 6.0, paveTile, stoneTile, 7, 0.35, 0.45);

    register(ezraOphel, makeMergedMesh('ir-david-ezra-stone', stone, materials.jerusalemLimestone, 'ir_david'));
    register(ezraOphel, makeMergedMesh('ir-david-ezra-pave', pave, materials.courtyardPavement, 'ir_david'));
  }

  // 4. First-Temple / Ezra Rock-Cut Shiloach Reservoir (bayis_rishon & bayis_sheni_ezra)
  const shiloachFirst = new THREE.Group();
  shiloachFirst.name = 'ir-david-shiloach-first';
  {
    const stone: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];
    const x0 = -28, x1 = 2, z0 = 610, z1 = 642;
    const rimY = -61.2, botY = -76;
    addBoxMeshPart(stone, x0, x1, botY, rimY - 1.2, z0, z1, stoneTile);
    for (const s of [-1, 1] as const) {
      addBoxMeshPart(stone, x0 - 2.4, x1 + 2.4, rimY - 1.4, rimY, s < 0 ? z0 - 2.4 : z1, s < 0 ? z0 : z1 + 2.4, stoneTile);
      addBoxMeshPart(stone, s < 0 ? x0 - 2.4 : x1, s < 0 ? x0 : x1 + 2.4, rimY - 1.4, rimY, z0, z1, stoneTile);
    }
    addBoxMeshPart(water, x0 + 0.1, x1 - 0.1, rimY - 1.15, rimY - 0.65, z0 + 0.1, z1 - 0.1, paveTile);
    register(shiloachFirst, makeMergedMesh('ir-david-shiloach-first-stone', stone, materials.jerusalemLimestone, 'ir_david'));
    register(shiloachFirst, makeMergedMesh('ir-david-shiloach-first-water', water, waterMat, 'ir_david'));
  }

  // 5. Second-Temple / Modern Archaeological Monumental Stepped Shiloach Pool, Stepped Pilgrimage Road & Ophel Mikva'os
  const shiloachHerodian = new THREE.Group();
  shiloachHerodian.name = 'ir-david-shiloach-herodian';
  {
    const stone: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];

    // Monumental Stepped Shiloach Pool (~52 × 56 m at south tip of Ir David; rim = -60.5 m, water = -62.4 m, bedrock skirt = -76 m)
    const px0 = -38, px1 = 14, pz0 = 602, pz1 = 658;
    const rimY = -60.5, waterY = -62.4, skirtY = -76;
    // Solid water-tight retaining terrace base
    addBoxMeshPart(stone, px0 - 3, px1 + 3, skirtY, waterY - 0.3, pz0 - 3, pz1 + 3, stoneTile);
    // Surrounding ashlar esplanade coping walls on all 4 sides
    addBoxMeshPart(pave, px0 - 3, px1 + 3, waterY - 0.3, rimY, pz0 - 3, pz0 + 1.5, paveTile);
    addBoxMeshPart(pave, px0 - 3, px1 + 3, waterY - 0.3, rimY, pz1 - 1.5, pz1 + 3, paveTile);
    addBoxMeshPart(pave, px0 - 3, px0 + 1.5, waterY - 0.3, rimY, pz0 + 1.5, pz1 - 1.5, paveTile);
    addBoxMeshPart(pave, px1 - 1.5, px1 + 3, waterY - 0.3, rimY, pz0 + 1.5, pz1 - 1.5, paveTile);
    // Four concentric Flights of 6 broad descending steps ringing the pool (Reich & Shukron 2004 excavation)
    const flights = 6;
    for (let f = 0; f < flights; f++) {
      const inset = 1.5 + f * 1.45;
      const sy = rimY - ((f + 1) / flights) * 1.9;
      addBoxMeshPart(shish, px0 + inset, px1 - inset, waterY - 0.25, sy, pz0 + inset, pz0 + inset + 1.55, shishTile);
      addBoxMeshPart(shish, px0 + inset, px1 - inset, waterY - 0.25, sy, pz1 - inset - 1.55, pz1 - inset, shishTile);
      addBoxMeshPart(shish, px0 + inset, px0 + inset + 1.55, waterY - 0.25, sy, pz0 + inset + 1.5, pz1 - inset - 1.5, shishTile);
      addBoxMeshPart(shish, px1 - inset - 1.55, px1 - inset, waterY - 0.25, sy, pz0 + inset + 1.5, pz1 - inset - 1.5, shishTile);
    }
    const innerIn = 1.5 + flights * 1.45;
    addBoxMeshPart(water, px0 + innerIn - 0.4, px1 - innerIn + 0.4, waterY - 0.2, waterY + 0.05, pz0 + innerIn - 0.4, pz1 - innerIn + 0.4, paveTile);
    // Northern arrival landing connecting Pilgrimage Road up to the pool's rim (-70.4 m -> -60.5 m)
    for (let st = 0; st < 8; st++) {
      const frac = st / 7;
      const sz1 = pz0 - 2 - st * 1.8;
      const sz0 = sz1 - 2.1;
      const sy = THREE.MathUtils.lerp(rimY, -70.0, frac);
      addBoxMeshPart(stone, -29, -14, skirtY, sy, sz0, sz1, stoneTile);
      addBoxMeshPart(pave, -28.4, -14.6, sy - 0.2, sy + 0.05, sz0, sz1, paveTile);
    }

    // Stepped Pilgrimage Road climbing from Shiloach north landing up the western slope to Tyropoeon Street & Ophel Spur
    addRoadStrip(pave, stone, PILGRIMAGE_PATH, 8.6, paveTile, shishTile, 5.2, 0.42, 0.78, 8);
    addRoadStrip(pave, stone, OPHEL_SPUR_PATH, 7.2, paveTile, shishTile, 5.2, 0.42, 0.72, 8);

    // Ophel Public Mikva'os Complex right below the Southern Huldah Steps (z = 279..313, x = -64..+40)
    const ophelY = -46.2;
    const ophelBase = -58.5;
    addBoxMeshPart(stone, -64, 40, ophelBase, ophelY - 0.25, 279, 313, stoneTile);
    addBoxMeshPart(pave, -63.5, 39.5, ophelY - 0.25, ophelY, 279.5, 312.5, paveTile);
    // Six rock-cut white-plastered stepped Mikveh basins with twin central tamei/tahor divider ridge
    const mikvehCenters = [-50, -33, -16, 4, 20, 32];
    for (const mx of mikvehCenters) {
      const mw = 9.2, md = 12.0;
      const cz = 296;
      const rim = ophelY + 0.55;
      // Perimeter dressed shish coping rim framing each recessed basin
      addBoxMeshPart(shish, mx - mw * 0.5, mx + mw * 0.5, ophelY - 0.1, rim, cz - md * 0.5, cz - md * 0.5 + 0.9, shishTile);
      addBoxMeshPart(shish, mx - mw * 0.5, mx + mw * 0.5, ophelY - 0.1, rim, cz + md * 0.5 - 0.9, cz + md * 0.5, shishTile);
      addBoxMeshPart(shish, mx - mw * 0.5, mx - mw * 0.5 + 0.9, ophelY - 0.1, rim, cz - md * 0.5 + 0.9, cz + md * 0.5 - 0.9, shishTile);
      addBoxMeshPart(shish, mx + mw * 0.5 - 0.9, mx + mw * 0.5, ophelY - 0.1, rim, cz - md * 0.5 + 0.9, cz + md * 0.5 - 0.9, shishTile);
      // Central low dividing ridge splitting down into & out of the pool (Mishnah Shekalim 8:2)
      addBoxMeshPart(shish, mx - 0.28, mx + 0.28, ophelY - 0.25, rim - 0.05, cz - md * 0.42, cz + 1.8, shishTile);
      // Four descending plaster/stone steps on north entry end
      for (let st = 0; st < 4; st++) {
        addBoxMeshPart(
          shish,
          mx - mw * 0.4,
          mx + mw * 0.4,
          ophelY - 0.55,
          rim - 0.28 - st * 0.2,
          cz - md * 0.42 + st * 1.15,
          cz - md * 0.42 + (st + 1) * 1.25,
          shishTile,
        );
      }
      // Clear turquoise mikveh water surface inside basin
      addBoxMeshPart(water, mx - mw * 0.41, mx + mw * 0.41, ophelY - 0.35, ophelY - 0.12, cz - md * 0.1, cz + md * 0.42, paveTile);
    }

    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-stone', stone, materials.jerusalemLimestone, 'shiloach_pilgrimage'));
    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-pave', pave, materials.courtyardPavement, 'shiloach_pilgrimage', true));
    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-shish', shish, materials.avneiShish, 'shiloach_pilgrimage'));
    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-water', water, waterMat, 'shiloach_pilgrimage'));
  }

  pickable.add(core, rishonOphel, ezraOphel, shiloachFirst, shiloachHerodian);

  return {
    core,
    rishonOphel,
    ezraOphel,
    shiloachFirst,
    shiloachHerodian,
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Modern-Day Jerusalem Landmarks for Bayis Shlishi
// ---------------------------------------------------------------------------

function buildModernJerusalemLandmarks(
  parent: THREE.Group,
  materials: MaterialLibrary,
  asphaltMat: THREE.Material,
  domeMat: THREE.Material,
  steelWhiteMat: THREE.Material,
): () => void {
  const stone: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const white: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const roads: THREE.BufferGeometry[] = [];

  const stoneTile = TILE_METERS.jerusalemLimestone;
  const paveTile = TILE_METERS.courtyardPavement;
  const shishTile = TILE_METERS.avneiShish;

  // 1. Old City Ottoman Ramparts (wrapping Jewish Quarter, Christian/Armenian/Muslim quarters; gaps clear the Western & North viaducts!)
  addWallSegment(stone, -168, 290, -250, 296, 2.8, 10.5, stoneTile, 95);
  addWallSegment(stone, -250, 296, -595, 295, 2.8, 11.0, stoneTile, 95);
  addWallSegment(stone, -595, 295, -625, 145, 2.8, 11.5, stoneTile, 85); // Clears Wilson's Bridge z=84..124
  addWallSegment(stone, -625, 65, -625, 26, 2.8, 11.5, stoneTile, 0);     // Clears center viaduct z=±22
  addWallSegment(stone, -625, -24, -620, -240, 2.8, 11.5, stoneTile, 95);
  addWallSegment(stone, -620, -240, -490, -445, 2.8, 11.0, stoneTile, 85);
  addWallSegment(stone, -490, -445, -26, -468, 2.8, 10.5, stoneTile, 95); // Clears North Viaduct x=±18
  addWallSegment(stone, 26, -468, 142, -455, 2.8, 10.5, stoneTile, 85);
  addWallSegment(stone, 142, -455, 154, -225, 2.8, 10.5, stoneTile, 85);

  // Tower of David Citadel massifs near Jaffa Gate (-615, 25)
  {
    const gy = terrainHeightAt(-615, 25);
    addBoxMeshPart(stone, -634, -596, gy - 18, gy + 21, 14, 46, stoneTile);
    addBoxMeshPart(stone, -622, -604, gy + 21, gy + 32, 20, 38, stoneTile);
    addBoxMeshPart(trim, -634.5, -595.5, gy + 21, gy + 22, 13.5, 46.5, shishTile);
  }

  // 2. Hurva Synagogue (rebuilt dressed-stone sanctuary & iconic white dome overlooking the Jewish Quarter & Kotel, [-345, 195])
  {
    const hx = -345, hz = 195;
    const hy = terrainHeightAt(hx, hz);
    addBoxMeshPart(stone, hx - 14.5, hx + 14.5, hy - 18, hy + 22, hz - 14.5, hz + 14.5, shishTile);
    // Four corner limestone pilasters + intermediate facade piers
    for (const px of [-14.2, 0, 14.2]) {
      for (const pz of [-14.2, 0, 14.2]) {
        if (px === 0 && pz === 0) continue;
        const w = px === 0 || pz === 0 ? 1.8 : 2.6;
        addBoxMeshPart(trim, hx + px - w * 0.5, hx + px + w * 0.5, hy - 4, hy + 22.4, hz + pz - w * 0.5, hz + pz + w * 0.5, shishTile);
      }
    }
    // Recessed dark arched window apertures across north/south/east/west facades
    for (const side of [-1, 1]) {
      for (const offset of [-6.8, 6.8]) {
        addBoxMeshPart(roads, hx + offset - 2.3, hx + offset + 2.3, hy + 8.5, hy + 18.2, hz + side * 14.65 - 0.15, hz + side * 14.65 + 0.15, paveTile);
        addBoxMeshPart(roads, hx + side * 14.65 - 0.15, hx + side * 14.65 + 0.15, hy + 8.5, hy + 18.2, hz + offset - 2.3, hz + offset + 2.3, paveTile);
      }
    }
    addBoxMeshPart(trim, hx - 15.2, hx + 15.2, hy + 21.8, hy + 23.2, hz - 15.2, hz + 15.2, shishTile);
    const drum = new THREE.CylinderGeometry(8.6, 8.9, 6.4, 24).translate(hx, hy + 26.0, hz).toNonIndexed();
    trim.push(applyBoxUV(drum, shishTile));
    const drumBand = new THREE.CylinderGeometry(9.05, 9.05, 0.9, 24).translate(hx, hy + 28.8, hz).toNonIndexed();
    trim.push(applyBoxUV(drumBand, shishTile));
    const dome = new THREE.SphereGeometry(8.5, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(hx, hy + 29.0, hz).toNonIndexed();
    white.push(applyBoxUV(dome, shishTile));
  }

  // 3. Mount Scopus / Augusta Victoria Skyline Tower & Campus Ridge on NE crest ([620, -760])
  {
    const sx = 620, sz = -760;
    const sy = terrainHeightAt(sx, sz);
    addBoxMeshPart(stone, sx - 26, sx + 26, sy - 20, sy + 20, sz - 18, sz + 18, stoneTile);
    addBoxMeshPart(stone, sx - 5.5, sx + 5.5, sy + 20, sy + 56, sz - 5.5, sz + 5.5, shishTile);
    addBoxMeshPart(trim, sx - 6.2, sx + 6.2, sy + 56, sy + 57.5, sz - 6.2, sz + 6.2, shishTile);
    const spire = new THREE.CylinderGeometry(0.6, 4.4, 14, 8).translate(sx, sy + 64, sz).toNonIndexed();
    trim.push(applyBoxUV(spire, shishTile));
  }

  // 4. Chords Bridge (Gesher HaMeitarim) signature white canted harp pylon + fanned cables on NW City Entrance crest
  {
    const cx = -1420, cz = -560;
    const cy = terrainHeightAt(cx, cz);
    // Raised light-rail deck crossing crest + pier footings
    addBoxMeshPart(stone, cx - 105, cx + 105, cy - 18, cy + 8, cz - 7, cz + 7, stoneTile, -0.35);
    addBoxMeshPart(steel, cx - 108, cx + 108, cy + 8, cy + 12, cz - 8.5, cz + 8.5, paveTile, -0.35);
    // Canted 112 m harp mast leaning southeast
    const topP: [number, number, number] = [cx + 26, cy + 118, cz + 10];
    const botP: [number, number, number] = [cx - 12, cy + 4, cz - 4];
    const dir = new THREE.Vector3(topP[0] - botP[0], topP[1] - botP[1], topP[2] - botP[2]);
    const len = dir.length();
    const mast = new THREE.CylinderGeometry(1.1, 2.8, len, 8);
    mast.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    const mGeo = mast.translate((topP[0] + botP[0]) * 0.5, (topP[1] + botP[1]) * 0.5, (topP[2] + botP[2]) * 0.5).toNonIndexed();
    steel.push(applyBoxUV(mGeo, shishTile));
    // Fanned white tension stay cables descending cleanly to the deck span
    const cableCount = 12;
    const upVec = new THREE.Vector3(0, 1, 0);
    const rotQ = new THREE.Quaternion();
    for (let i = 0; i < cableCount; i++) {
      const u = -88 + (i / (cableCount - 1)) * 176;
      const ay = cy + 10.5;
      const dx = Math.cos(-0.35) * u, dz = -Math.sin(-0.35) * u;
      const mx = cx + dx, mz = cz + dz;
      const anchorTopY = cy + 48 + (i / (cableCount - 1)) * 68;
      const tx = THREE.MathUtils.lerp(botP[0], topP[0], (anchorTopY - botP[1]) / (topP[1] - botP[1]));
      const tz = THREE.MathUtils.lerp(botP[2], topP[2], (anchorTopY - botP[1]) / (topP[1] - botP[1]));
      const cv = new THREE.Vector3(mx - tx, ay - anchorTopY, mz - tz);
      const cLen = cv.length();
      const cable = new THREE.CylinderGeometry(0.18, 0.18, cLen, 4);
      cable.applyQuaternion(rotQ.setFromUnitVectors(upVec, cv.clone().normalize()));
      cable.translate((tx + mx) * 0.5, (anchorTopY + ay) * 0.5, (tz + mz) * 0.5);
      steel.push(applyBoxUV(cable.toNonIndexed(), shishTile));
    }
  }

  // 5. Har HaZeisim (Mount of Olives) historic pale limestone grave terraces on the lower western slope south of z = +95
  for (let row = 0; row < 8; row++) {
    const x0 = 360 + row * 24;
    const x1 = x0 + 21;
    for (let seg = 0; seg < 6; seg++) {
      const z0 = 98 + seg * 38;
      const z1 = z0 + 34;
      const midY = terrainHeightAt((x0 + x1) * 0.5, (z0 + z1) * 0.5);
      addBoxMeshPart(trim, x0, x1, midY - 7, midY + 0.9, z0, z1, shishTile);
    }
  }

  // 6. Modern Asphalt Perimeter Ring Roads (smooth terrain-draped contoured ribbons along Derech HaOfel, Sultan Suleiman & Mamilla)
  addDrapedRoadRibbon(roads, [
    [-645, 326], [-410, 328], [-220, 326], [-60, 365], [60, 376], [160, 376], [166, 250], [164, 480], [140, 685],
  ], 10.5, paveTile, 12, 0.45);
  addDrapedRoadRibbon(roads, [
    [-660, 290], [-655, 145], [-655, 25], [-650, -250], [-515, -475], [-210, -492], [165, -482],
  ], 11.0, paveTile, 14, 0.45);
  addDrapedRoadRibbon(roads, [
    [-665, -180], [-890, -85], [-1150, -180], [-1410, -480],
  ], 12.0, paveTile, 16, 0.45);

  const built = [
    makeMergedMesh('modern-jerusalem-stone-landmarks', stone, materials.jerusalemLimestone),
    makeMergedMesh('modern-jerusalem-trim-landmarks', trim, materials.avneiShish),
    makeMergedMesh('modern-jerusalem-white-landmarks', white, domeMat),
    makeMergedMesh('modern-jerusalem-chords-steel', steel, steelWhiteMat),
    makeMergedMesh('modern-jerusalem-ring-roads', roads, asphaltMat),
  ];
  for (const m of built) if (m) parent.add(m);

  // Chords bridge & Hurva already sit inside `white` — keep clean single batch and return disposal
  return () => {
    for (const m of built) m?.geometry.dispose();
  };
}

// ---------------------------------------------------------------------------
// Main City Controller Builder
// ---------------------------------------------------------------------------

export function buildJerusalemCity(materials: MaterialLibrary): JerusalemCityController {
  const group = new THREE.Group();
  group.name = 'jerusalem-city';

  const quarters = new THREE.Group();
  quarters.name = 'jerusalem-quarters';
  group.add(quarters);

  const pickable = new THREE.Group();
  pickable.name = 'ir-david-landmarks';
  quarters.add(pickable);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const noPtLights = (mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  };

  // Facade & City Materials (point-light free for fast fragment shader)
  const ancientFacadeTex = own(createCityFacadeTexture());
  const modernFacadeTex = own(createModernFacadeTexture(false));
  const modernTowerTex = own(createModernFacadeTexture(true));

  const ancientStoneMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-ancient-limestone', map: ancientFacadeTex, color: 0xffffff, roughness: 0.92, metalness: 0,
  })));
  const modernStoneMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-limestone', map: modernFacadeTex, color: 0xffffff, roughness: 0.84, metalness: 0.04,
  })));
  const modernTowerMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-tower', map: modernTowerTex, color: 0xffffff, roughness: 0.72, metalness: 0.14,
  })));
  const domeMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-plaster-dome', color: 0xf4efe4, roughness: 0.88, metalness: 0,
  })));
  const roofMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-terracotta', color: 0xffffff, roughness: 0.85, metalness: 0,
  })));
  const asphaltMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-asphalt',
    color: 0x62666d,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })));
  const waterMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-spring-water', color: 0x2a7686, roughness: 0.12, metalness: 0.18,
  })));
  const steelWhiteMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-steel', color: 0xf4f1ea, roughness: 0.45, metalness: 0.25,
  })));

  // Reference anchor to ensure HERODIAN_WORLD_METERS stays cleanly synchronized
  void HERODIAN_WORLD_METERS;
  void pointDist;

  // Build Archaeological Ir David Landmark Groups (registered in `pickable` under `quarters`)
  const landmarks = buildArchaeologicalLandmarks(pickable, materials, waterMat);

  // Batch Builder Helpers
  const dummy = new THREE.Object3D();
  const makeBatch = (
    parent: THREE.Group,
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: readonly THREE.Matrix4[],
    colors: readonly THREE.Color[],
  ): THREE.InstancedMesh | null => {
    if (!matrices.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]!);
      mesh.setColorAt(i, colors[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  };

  const rand = seededRandom(2026);
  const flatGeo = own(flatHouseGeometry());
  const domeGeo = own(roofDomeGeometry());
  const villaGeo = own(villaBodyGeometry());
  const hipRoofGeo = own(hipRoofGeometry());
  const modernBlockGeo = own(modernBlockGeometry());
  const modernTowerGeo = own(modernTowerGeometry());
  const modernSlabGeo = own(modernSlabTowerGeometry());

  // -------------------------------------------------------------------------
  // Ancient Jerusalem Groups (Bayis Rishon, Ezra, and Herodian Bayis Sheni)
  // -------------------------------------------------------------------------
  const irDavidRidgeGroup = new THREE.Group();
  irDavidRidgeGroup.name = 'ir-david-ridge-houses';
  const herodianCityGroup = new THREE.Group();
  herodianCityGroup.name = 'herodian-outer-city';
  quarters.add(irDavidRidgeGroup, herodianCityGroup);

  const ridgeMatrices: THREE.Matrix4[] = [];
  const ridgeColors: THREE.Color[] = [];
  const ridgeDomeMats: THREE.Matrix4[] = [];
  const ridgeDomeCols: THREE.Color[] = [];

  const lowerMatrices: THREE.Matrix4[] = [];
  const lowerColors: THREE.Color[] = [];
  const lowerDomeMats: THREE.Matrix4[] = [];
  const lowerDomeCols: THREE.Color[] = [];

  const northMatrices: THREE.Matrix4[] = [];
  const northColors: THREE.Color[] = [];
  const northDomeMats: THREE.Matrix4[] = [];
  const northDomeCols: THREE.Color[] = [];

  const villaMatrices: THREE.Matrix4[] = [];
  const villaColors: THREE.Color[] = [];
  const roofMatrices: THREE.Matrix4[] = [];
  const roofColors: THREE.Color[] = [];

  const ancientPlaced: Array<[number, number, number]> = [];
  const tryPlaceAncient = (
    x: number, z: number, w: number, h: number, d: number, yaw: number,
    kind: 'ridge' | 'lower' | 'north' | 'villa',
  ): boolean => {
    if (!isAncientCityClear(x, z)) return false;
    const rad = Math.hypot(w, d) * 0.52 + 1.8;
    for (let i = 0; i < ancientPlaced.length; i++) {
      const p = ancientPlaced[i]!;
      const dx = x - p[0], dz = z - p[1];
      const minD = rad + p[2];
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    const groundY = terrainHeightAt(x, z);
    if (groundY < -76) return false;
    ancientPlaced.push([x, z, rad]);

    dummy.position.set(x, groundY + 0.2, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();

    const tone = 0.78 + rand() * 0.22;
    const warm = rand() * 0.06;
    const c = new THREE.Color().setRGB((0.84 + warm) * tone, (0.76 + warm * 0.6) * tone, (0.62 - warm * 0.3) * tone);

    if (kind === 'ridge') {
      ridgeMatrices.push(mat);
      ridgeColors.push(c);
      if (rand() < 0.22) {
        ridgeDomeMats.push(mat);
        ridgeDomeCols.push(new THREE.Color().setRGB(0.88 * tone, 0.83 * tone, 0.72 * tone));
      }
    } else if (kind === 'lower') {
      lowerMatrices.push(mat);
      lowerColors.push(c);
      if (rand() < 0.28) {
        lowerDomeMats.push(mat);
        lowerDomeCols.push(new THREE.Color().setRGB(0.88 * tone, 0.83 * tone, 0.72 * tone));
      }
    } else if (kind === 'north') {
      northMatrices.push(mat);
      northColors.push(c);
      if (rand() < 0.28) {
        northDomeMats.push(mat);
        northDomeCols.push(new THREE.Color().setRGB(0.88 * tone, 0.83 * tone, 0.72 * tone));
      }
    } else {
      villaMatrices.push(mat);
      villaColors.push(c);
      roofMatrices.push(mat);
      const rt = 0.78 + rand() * 0.24;
      roofColors.push(new THREE.Color().setRGB(0.68 * rt, 0.34 * rt, 0.21 * rt));
    }
    return true;
  };

  // A. Historic Ir David Eastern Spur houses (z = 275..605, narrow ridge -52..+96)
  for (let tries = 0; tries < 1400 && ridgeMatrices.length < 130; tries++) {
    const z = 278 + Math.pow(rand(), 0.9) * 320;
    const westEdge = -52 + (z - 278) * 0.04;
    const eastEdge = 94 - Math.max(0, (z - 360) * 0.14);
    const x = westEdge + rand() * (eastEdge - westEdge);
    const w = 6.2 + rand() * 5.6;
    const d = 6.0 + rand() * 5.6;
    const h = 4.4 + rand() * 4.4;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.22;
    tryPlaceAncient(x, z, w, h, d, yaw, 'ridge');
  }

  // B. Broader Herodian Lower City houses outside the narrow Solomonic spur
  for (let tries = 0; tries < 1500 && lowerMatrices.length < 160; tries++) {
    const x = -145 + rand() * 275;
    const z = 305 + Math.pow(rand(), 0.85) * 420;
    if (z > 520 && x > 115 - (z - 520) * 0.18) continue;
    const w = 6.5 + rand() * 6.5;
    const d = 6.5 + rand() * 6.5;
    const h = 4.5 + rand() * 5.2;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.22;
    tryPlaceAncient(x, z, w, h, d, yaw, 'lower');
  }

  // C. Upper City / Har Tzion Herodian Villas
  for (let tries = 0; tries < 2400 && villaMatrices.length < 220; tries++) {
    const x = -218 - Math.pow(rand(), 0.82) * 440;
    const z = -190 + rand() * 610;
    const w = 10 + rand() * 11;
    const d = 9 + rand() * 10;
    const h = 6.2 + rand() * 6.8;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.14;
    tryPlaceAncient(x, z, w, h, d, yaw, 'villa');
  }

  // D. Bezetha Northern Quarter
  for (let tries = 0; tries < 1400 && northMatrices.length < 180; tries++) {
    const x = -330 + rand() * 455;
    const z = -298 - Math.pow(rand(), 0.85) * 280;
    const w = 7 + rand() * 7;
    const d = 6.5 + rand() * 6.5;
    const h = 4.6 + rand() * 4.8;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.25;
    tryPlaceAncient(x, z, w, h, d, yaw, 'north');
  }

  makeBatch(irDavidRidgeGroup, 'ir-david-houses', flatGeo, ancientStoneMat, ridgeMatrices, ridgeColors);
  makeBatch(irDavidRidgeGroup, 'ir-david-domes', domeGeo, domeMat, ridgeDomeMats, ridgeDomeCols);

  makeBatch(herodianCityGroup, 'city-herodian-lower', flatGeo, ancientStoneMat, lowerMatrices, lowerColors);
  makeBatch(herodianCityGroup, 'city-herodian-lower-domes', domeGeo, domeMat, lowerDomeMats, lowerDomeCols);
  makeBatch(herodianCityGroup, 'city-north-houses', flatGeo, ancientStoneMat, northMatrices, northColors);
  makeBatch(herodianCityGroup, 'city-north-domes', domeGeo, domeMat, northDomeMats, northDomeCols);
  makeBatch(herodianCityGroup, 'city-upper-villas', villaGeo, ancientStoneMat, villaMatrices, villaColors);
  makeBatch(herodianCityGroup, 'city-villa-roofs', hipRoofGeo, roofMat, roofMatrices, roofColors);

  const wallGeo = own(ancientOuterWallGeometry());
  const cityWalls = new THREE.Mesh(wallGeo, materials.jerusalemLimestone);
  cityWalls.name = 'herodian-outer-walls';
  cityWalls.castShadow = false;
  cityWalls.receiveShadow = false;
  herodianCityGroup.add(cityWalls);

  // -------------------------------------------------------------------------
  // Modern-Day Jerusalem Groups (Bayis Shlishi ONLY)
  // -------------------------------------------------------------------------
  const modernGroup = new THREE.Group();
  modernGroup.name = 'modern-day-jerusalem';
  quarters.add(modernGroup);

  const modBlockMatrices: THREE.Matrix4[] = [];
  const modBlockColors: THREE.Color[] = [];
  const modTowerMatrices: THREE.Matrix4[] = [];
  const modTowerColors: THREE.Color[] = [];
  const modSlabMatrices: THREE.Matrix4[] = [];
  const modSlabColors: THREE.Color[] = [];
  const modernPlaced: Array<[number, number, number]> = [];

  const tryPlaceModern = (
    x: number, z: number, w: number, h: number, d: number, yaw: number, variant: 'block' | 'tower' | 'slab',
  ): boolean => {
    if (!isModernCityClear(x, z)) return false;
    const isHigh = variant !== 'block';
    const rad = Math.hypot(w, d) * 0.56 + (isHigh ? 9 : 2.5);
    for (let i = 0; i < modernPlaced.length; i++) {
      const p = modernPlaced[i]!;
      const dx = x - p[0], dz = z - p[1];
      const minD = rad + p[2];
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    const gy = terrainHeightAt(x, z);
    if (gy < -76) return false;
    modernPlaced.push([x, z, rad]);

    dummy.position.set(x, gy + 0.2, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();

    const tone = 0.85 + rand() * 0.15;
    const warm = rand() * 0.04;
    const col = new THREE.Color().setRGB((0.93 + warm) * tone, (0.90 + warm * 0.5) * tone, (0.83 - warm * 0.2) * tone);
    if (variant === 'tower') {
      modTowerMatrices.push(mat);
      modTowerColors.push(col);
    } else if (variant === 'slab') {
      modSlabMatrices.push(mat);
      modSlabColors.push(col);
    } else {
      modBlockMatrices.push(mat);
      modBlockColors.push(col);
    }
    return true;
  };

  // 1. Jewish & Old City modern Jerusalem-stone quarters (3-5 stories)
  for (let tries = 0; tries < 1600 && modBlockMatrices.length < 150; tries++) {
    const x = -605 + rand() * 355;
    const z = -260 + rand() * 590;
    const w = 12 + rand() * 11;
    const d = 11 + rand() * 10;
    const h = 10 + rand() * 8;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.12;
    tryPlaceModern(x, z, w, h, d, yaw, 'block');
  }
  // 2. Mamilla, Rehavia, Talbiya & King David St (5-9 story modern Jerusalem stone apartment blocks)
  for (let tries = 0; tries < 2400 && modBlockMatrices.length < 320; tries++) {
    const x = -655 - rand() * 560;
    const z = -640 + rand() * 1240;
    const w = 17 + rand() * 16;
    const d = 14 + rand() * 14;
    const h = 18 + rand() * 15;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.22;
    tryPlaceModern(x, z, w, h, d, yaw, 'block');
  }
  // 3. North Jerusalem, French Hill & Mount Scopus slope (4-8 stories)
  for (let tries = 0; tries < 1600 && modBlockMatrices.length < 430; tries++) {
    const x = -520 + rand() * 1220;
    const z = -495 - rand() * 680;
    const w = 16 + rand() * 16;
    const d = 14 + rand() * 14;
    const h = 16 + rand() * 14;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.2;
    tryPlaceModern(x, z, w, h, d, yaw, 'block');
  }
  // 4. Modern East/South Silwan, Abu Tor & Armon HaNatziv ridge terraces + Mount of Olives crest (At-Tur / Ras al-Amud)
  for (let tries = 0; tries < 1800 && modBlockMatrices.length < 530; tries++) {
    const eastSlope = rand() < 0.55;
    const x = eastSlope ? 185 + rand() * 340 : -520 + rand() * 900;
    const z = eastSlope ? 310 + rand() * 480 : 685 + rand() * 560;
    const w = 14 + rand() * 12;
    const d = 12 + rand() * 10;
    const h = 11 + rand() * 10;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.28;
    tryPlaceModern(x, z, w, h, d, yaw, 'block');
  }
  // 5. Realistic Clustered Modern Western Jerusalem High-Rises (City Center/Jaffa St, City Entrance/Chords Bridge, Holyland Ridge)
  const clusters: readonly { x0: number; x1: number; z0: number; z1: number; target: number; hMin: number; hMax: number }[] = [
    { x0: -1240, x1: -960, z0: -420, z1: 80, target: 16, hMin: 36, hMax: 76 },
    { x0: -1580, x1: -1260, z0: -720, z1: -300, target: 30, hMin: 48, hMax: 92 },
    { x0: -1380, x1: -1040, z0: 260, z1: 620, target: 38, hMin: 34, hMax: 62 },
  ];
  for (const cl of clusters) {
    for (let tries = 0; tries < 700 && modTowerMatrices.length + modSlabMatrices.length < cl.target; tries++) {
      const x = cl.x0 + rand() * (cl.x1 - cl.x0);
      const z = cl.z0 + rand() * (cl.z1 - cl.z0);
      const w = 18 + rand() * 16;
      const d = 14 + rand() * 10;
      const h = cl.hMin + rand() * (cl.hMax - cl.hMin);
      const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.25;
      tryPlaceModern(x, z, w, h, d, yaw, rand() < 0.55 ? 'slab' : 'tower');
    }
  }

  makeBatch(modernGroup, 'modern-jerusalem-blocks', modernBlockGeo, modernStoneMat, modBlockMatrices, modBlockColors);
  makeBatch(modernGroup, 'modern-jerusalem-towers', modernTowerGeo, modernTowerMat, modTowerMatrices, modTowerColors);
  makeBatch(modernGroup, 'modern-jerusalem-slab-towers', modernSlabGeo, modernTowerMat, modSlabMatrices, modSlabColors);
  const disposeModernLandmarks = buildModernJerusalemLandmarks(modernGroup, materials, asphaltMat, domeMat, steelWhiteMat);

  // -------------------------------------------------------------------------
  // Approaching Pilgrim Procession Streams (Ancient Robes vs Modern-Frum Dress)
  // -------------------------------------------------------------------------
  const pilgrimGeo = own((() => {
    const profile: [number, number][] = [
      [0.24, 0.0], [0.22, 0.45], [0.18, 0.92], [0.21, 1.24], [0.24, 1.38],
      [0.14, 1.47], [0.065, 1.50], [0.065, 1.56], [0.095, 1.62], [0.108, 1.71],
      [0.096, 1.78], [0.045, 1.83], [0.0, 1.84],
    ];
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12);
    g.scale(1.06, 1, 0.78);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(x, z);
      const fold = 0.88 + 0.12 * Math.cos(ang * 5);
      let r = fold, gr = fold, b = fold;
      if (y > 0.90 && y < 1.04) { r *= 0.62; gr *= 0.56; b *= 0.52; }
      else if (y > 1.49 && y < 1.67) { r = 0.84; gr = 0.67; b = 0.54; }
      else if (y >= 1.67) { r = 0.95; gr = 0.92; b = 0.85; }
      col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })());
  const modernPilgrimGeo = own((() => {
    // Sculpted modern-frum profile: coat/suit hem, dark hat brim & crown
    const profile: [number, number][] = [
      [0.21, 0.0], [0.19, 0.45], [0.17, 0.92], [0.20, 1.24], [0.23, 1.38],
      [0.14, 1.47], [0.065, 1.50], [0.065, 1.56], [0.095, 1.62], [0.105, 1.69],
      [0.18, 1.71], [0.10, 1.74], [0.09, 1.84], [0.0, 1.85],
    ];
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12);
    g.scale(1.04, 1, 0.78);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let r = 1, gr = 1, b = 1;
      if (y > 1.24 && y < 1.49) { r = 0.96; gr = 0.96; b = 0.96; } // crisp white shirt collar/chest hint
      else if (y >= 1.49 && y < 1.69) { r = 0.84; gr = 0.67; b = 0.54; }
      else if (y >= 1.69) { r = 0.14; gr = 0.14; b = 0.17; } // black hat/kapel
      col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })());
  const pilgrimMat = own(noPtLights(new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0,
  })));

  const buildPilgrims = (
    name: string,
    geo: THREE.BufferGeometry,
    palette: readonly number[],
    path: readonly [number, number][],
  ): THREE.InstancedMesh => {
    const count = 140;
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    for (let i = 0; i < count; i++) {
      const u = (i / count) * (path.length - 1);
      const seg = Math.min(path.length - 2, Math.floor(u));
      const frac = u - seg;
      const a = path[seg]!;
      const b = path[seg + 1]!;
      const px = THREE.MathUtils.lerp(a[0], b[0], frac) + (rand() - 0.5) * 4.2;
      const pz = THREE.MathUtils.lerp(a[1], b[1], frac) + (rand() - 0.5) * 4.2;
      const py = terrainHeightAt(px, pz) + 0.42;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.88 + rand() * 0.22;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      cols.push(new THREE.Color().setHex(palette[i % palette.length]!));
    }
    return makeBatch(quarters, name, geo, pilgrimMat, mats, cols)!;
  };

  const ridgePilgrims = buildPilgrims('city-pilgrim-stream-ridge', pilgrimGeo, [0xd8ccb2, 0xc7a77b, 0x8a5a44, 0x5c6f7e, 0xa86b4c, 0xe2d9c5], OPHEL_RIDGE_PATH);
  const ancientPilgrims = buildPilgrims('city-pilgrim-stream-ancient', pilgrimGeo, [0xd8ccb2, 0xc7a77b, 0x8a5a44, 0x5c6f7e, 0xa86b4c, 0xe2d9c5], PILGRIMAGE_PATH);
  const modernPilgrims = buildPilgrims('city-pilgrim-stream-modern', modernPilgrimGeo, [0x1c1e24, 0x262933, 0x1a2234, 0x33353c, 0x3a2a32, 0x21242b], PILGRIMAGE_PATH);

  // Circling Jerusalem Doves
  const doves = buildCirclingDoves();
  group.add(doves.mesh);

  let era: TempleEraId = 'bayis_shlishi';
  let existingPlatformOn = false;
  let presentOnly = false;

  const syncVisibility = (): void => {
    const show = isJerusalemEra(era) && !presentOnly;
    quarters.visible = show;
    const isRishon = era === 'bayis_rishon';
    const isEzra = era === 'bayis_sheni_ezra';
    const isSheni = era === 'bayis_sheni';
    const isShlishi = era === 'bayis_shlishi';

    // Ancient quarters & Ir David eras
    landmarks.core.visible = show;
    landmarks.rishonOphel.visible = show && isRishon;
    landmarks.ezraOphel.visible = show && isEzra;
    landmarks.shiloachFirst.visible = show && (isRishon || isEzra);
    landmarks.shiloachHerodian.visible = show && (isSheni || isShlishi);

    irDavidRidgeGroup.visible = show && !isShlishi;
    herodianCityGroup.visible = show && isSheni;
    ridgePilgrims.visible = show && (isRishon || isEzra);
    ancientPilgrims.visible = show && isSheni;

    // Modern-Day Jerusalem in Bayis Shlishi
    modernGroup.visible = show && isShlishi;
    modernPilgrims.visible = show && isShlishi;
    void existingPlatformOn;

    doves.mesh.visible = !presentOnly;
  };
  syncVisibility();

  return {
    group,
    quarters,
    pickable,
    setEra(next: TempleEraId) {
      era = next;
      syncVisibility();
    },
    setExistingPlatform(on: boolean) {
      existingPlatformOn = on;
      syncVisibility();
    },
    setPresentOnly(on: boolean) {
      presentOnly = on;
      syncVisibility();
    },
    update(elapsed: number) {
      if (doves.mesh.visible) doves.timeUniform.value = elapsed;
    },
    dispose() {
      doves.dispose();
      landmarks.dispose();
      disposeModernLandmarks();
      for (const item of owned) item.dispose();
      group.removeFromParent();
    },
  };
}

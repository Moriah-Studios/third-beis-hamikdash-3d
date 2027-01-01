import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { POOLSIDE, SHILOACH_POOL } from '../data/chizkiyahuTunnel';
import { AMAH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { AMAH_STANDARDS, SCALE_PIVOT_METERS, templeAmosToWorldMeters } from '../data/units';
import { streetSolids, type StreetSolid } from '../cinematic/flythrough';
import { drawnTerrainHeightAt, gradedTerrainHeightAt, MODERN_ROAD, modernPerimeter, onTerrainGradeChange, terrainHeightAt } from '../engine/scene';
import { ophelWay } from '../engine/ophelGate';
import { pilgrimageTreads, ROAD_FOOT_Z } from '../engine/steppedRoad';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS, type Point2 } from '../data/herodianMount';
import type { HeroAssetScope, HeroAssetTier } from '../engine/assetLibrary';
import type { MarketBay } from './secondTempleArchaeology';
import { textureQuality, type MaterialLibrary } from '../materials/textures';
import { treadAt } from './kohanim';
import type { HeroHumanManager, HeroHumanPose, HeroHumanTarget } from './sculptedHumanLoader';

// Gate-relative reference point, then the actual offsets in amos at 48,
// 54 and 57.6 cm. Keep the north foundations beyond the exposed treads and
// the western terraces between the fixed spur road and Lower City houses.
const OPHEL_SITES = [
  [HERODIAN_AMOS.doubleGate, -38, 48, [-38, 51.5], [-101, 102], [-101, 68]],
  [HERODIAN_AMOS.doubleGate, -10, 49, [-10, 52.5], [-73, 84], [-73, 47.5]],
  [HERODIAN_AMOS.doubleGate,  18, 48, [18, 51.5], [76, 61], [76, 61]],
  [HERODIAN_AMOS.tripleGate, -16, 48, [-16, 48], [-36, 58], [-36, 58]],
  [HERODIAN_AMOS.tripleGate,  15, 49, [15, 49], [36, 49], [36, 49]],
] as const;

/** Shared stone, pilgrim and audio placement in Temple amos. The fixed pool,
 * vaulted bath and Western Wall baths use the base grade at every scale. */
export function mikvehSite(anchor: Point2, u: number, d: number, width: number, length: number,
  meters?: number, yaw = HERODIAN_WALLS_AMOS.southYaw, terrain = terrainHeightAt) {
  if (meters) {
    const site = OPHEL_SITES.find(([gate, along, out]) => gate === anchor && along === u && out === d);
    if (!site) throw new Error(`Unknown Ophel bath at (${u}, ${d})`);
    const [, , , naeh, moshe, chazonIsh] = site;
    [u, d] = meters === AMAH ? naeh : meters === AMAH_STANDARDS.rav_moshe_54.meters ? moshe : chazonIsh;
  }
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = anchor[0] + u * c + d * s, z = anchor[1] - u * s + d * c;
  const grade = (du: number, dd: number, sample = meters ? gradedTerrainHeightAt : terrain) => {
    const [wx, , wz] = templeAmosToWorldMeters(x + du * c + dd * s, 0, z - du * s + dd * c, (meters ?? AMAH) / AMAH);
    return sample(wx, wz) / (meters ?? AMAH);
  };
  let high = -Infinity;
  for (let row = 0; row <= 12; row++) for (let col = 0; col <= 10; col++) {
    high = Math.max(high, grade((col / 5 - 1) * (width / 2 + 1.75), (row / 6 - 1) * (length / 2 + 1.75)));
  }
  return { x, z, d, high, grade };
}

/** Exact top and mitred ends of one addRoadStrip paving course, in metres. */
export interface PilgrimTread {
  mx: number; mz: number; yaw: number; len: number; y: number; start: number; end: number;
  /** Half the paved width, to the face of the kerb. The Pilgrimage Road has it. */
  half?: number;
}

const STREET_PROPS = 'street_pilgrimage_props_sculpt';
/**
 * The three groups of that model, each on its own piece of ground: half its length, half its depth and its height in metres. These
 * numbers seat the group, and they also stop a walker.
 */
const PROPS = [
  { node: 'street_trough', long: 0.83, deep: 0.32, high: 0.55 },
  { node: 'street_jars_baskets', long: 0.75, deep: 0.39, high: 0.86 },
  { node: 'street_bench', long: 0.85, deep: 0.23, high: 0.47 },
] as const;
/** A walker whose feet are this far below a prop passes under it, in metres. */
const HEADROOM = 2;
/** Resting places on the road (z in metres): one group on each of three courses, against the eastern kerb. The people walk on the
 * western half. There is no stall, stand, side street or booth on this side here, and each course is longer than a group. */
const ROAD_RESTS = [443, 555, 641] as const;
/** The resting place on the ground south of the Mount: metres east and south of the Double Gate at 48, 54 and 57.6 cm. The stairs
 * grow with the amah and the ground does not, so it lies beside the booths at first, and then past the foot of the stairs. */
const PLAZA_REST = [[33, 37], [43, 57], [22, 62.5]] as const;
/** Beyond this distance in metres the props are not drawn. */
const PROPS_REACH = 180;

const TAU = Math.PI * 2;
const linen = 0xf6eed9, cedar = 0x815032, stone = 0xdcc9ab, brass = 0xe5b350;
const ink = 0x242330, wool = 0xfff7e4, reed = 0xc28a44;

const SKIN_PALETTE = [0xdcb08e, 0xcfa07b, 0xc48f6b, 0xb87e59, 0xaa6f4c, 0xc9966f, 0xd4a580, 0x9b6444] as const;
const HAIR_PALETTE = [0x1b1410, 0x2c1d14, 0x4b311e, 0x664328, 0x7a4726, 0x8d867e] as const;
const ANCIENT_COATS = [0x847158, 0x4d6b80, 0xa86042, 0x947948, 0xc5b48f, 0x6e3e4b, 0x5c7252, 0xdad0b8] as const;
const MODERN_SUITS = [0x181b22, 0x1c2840, 0x28303e, 0x2e2420, 0x14151a, 0x333944, 0x1f2b42, 0x2a2422] as const;
const MODERN_WOMEN = [0x1c2b48, 0x66273c, 0x234c3d, 0x4c284e, 0xd8ceb8, 0x344d68] as const;
const YERUSHALMI_GOLD = 0xcda149;

type RGB = readonly [number, number, number];
const rgbOf = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const shadeRgb = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Lightweight loft helper producing smooth vertex-colored anatomical silhouettes for Pilgrimage Road crowds. */
class MiniLoft {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  readonly dyes: number[] = [];
  readonly idx: number[] = [];

  loft(
    rings: readonly { y: number; rx: number; rz?: number; z?: number; x?: number; c: RGB; wave?: number; dye?: number }[],
    sides: number,
    opts: { top?: number; topZ?: number; base?: boolean; topColor?: RGB; dye?: number } = {},
  ): this {
    const start = this.pos.length / 3;
    for (let r = 0; r < rings.length; r++) {
      const { y, rx, rz = rx, z = 0, x = 0, c, wave = 0, dye = opts.dye ?? 0 } = rings[r]!;
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * TAU;
        const m = 1 + (wave ? wave * Math.cos(a * 6 + r * 0.35) : 0);
        const foldK = s % 2 ? 0.94 : 1.0;
        this.pos.push(x + Math.sin(a) * rx * m, y, z + Math.cos(a) * rz * m);
        this.col.push(c[0] * foldK, c[1] * foldK, c[2] * foldK);
        this.dyes.push(dye);
      }
    }
    const at = (r: number, s: number) => start + r * sides + (s % sides);
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let s = 0; s < sides; s++) {
        this.idx.push(at(r, s), at(r, s + 1), at(r + 1, s + 1), at(r, s), at(r + 1, s + 1), at(r + 1, s));
      }
    }
    if (opts.top !== undefined) {
      const apex = this.pos.length / 3;
      const last = rings[rings.length - 1]!;
      const tc = opts.topColor ?? last.c;
      this.pos.push(last.x ?? 0, opts.top, opts.topZ ?? last.z ?? 0);
      this.col.push(tc[0], tc[1], tc[2]);
      this.dyes.push(last.dye ?? opts.dye ?? 0);
      for (let s = 0; s < sides; s++) {
        this.idx.push(at(rings.length - 1, s), at(rings.length - 1, s + 1), apex);
      }
    }
    if (opts.base) {
      for (let s = 1; s + 1 < sides; s++) {
        this.idx.push(at(0, 0), at(0, s + 1), at(0, s));
      }
    }
    return this;
  }

  /** Tapered draped shoulder mantle / tallit panel wrapping across chest, shoulders & upper back. */
  drape(coat: RGB, shawl: RGB, stripe: RGB): this {
    const start = this.pos.length / 3;
    const cols = 10;
    const rows = [
      { y: 1.44, rx: 0.145, rz: 0.105, c: shawl },
      { y: 1.32, rx: 0.228, rz: 0.148, c: shawl },
      { y: 1.12, rx: 0.214, rz: 0.156, c: shawl },
      { y: 0.96, rx: 0.205, rz: 0.160, c: stripe },
    ];
    for (let r = 0; r < rows.length; r++) {
      const { y, rx, rz, c } = rows[r]!;
      for (let j = 0; j <= cols; j++) {
        const u = j / cols;
        const a = 0.42 + u * (TAU - 0.84);
        const foldK = 0.92 + 0.08 * Math.cos(u * Math.PI * 4);
        const drop = r === rows.length - 1 ? 0.06 * Math.sin(u * Math.PI) : 0;
        const col = r === 0 ? shadeRgb(coat, 0.95) : shadeRgb(c, foldK);
        this.pos.push(Math.sin(a) * rx, y - drop, Math.cos(a) * rz);
        this.col.push(col[0], col[1], col[2]);
        this.dyes.push(0);
      }
    }
    const w = cols + 1;
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let j = 0; j < cols; j++) {
        const a = start + r * w + j;
        this.idx.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
      }
    }
    return this;
  }

  /** The cloth of a woman under her cap: around her neck up to her chin, and from the cap over her nape and the sides of her face to her shoulders. */
  veil(cloth: RGB, neck: number): this {
    this.loft([
      { y: neck - 0.01, rx: 0.106, rz: 0.090, c: shadeRgb(cloth, 0.84) },
      { y: neck + 0.05, rx: 0.084, rz: 0.088, z: 0.006, c: shadeRgb(cloth, 0.90) },
      { y: neck + 0.118, rx: 0.084, rz: 0.096, z: 0.013, c: shadeRgb(cloth, 0.94) },
      { y: neck + 0.124, rx: 0.074, rz: 0.084, z: 0.012, c: shadeRgb(cloth, 0.80) },
    ], 10);
    const start = this.pos.length / 3;
    const cols = 10;
    // The front edges lie in the head, in the neck cloth and in the dress, so that nothing is seen behind them.
    const rows = [
      { y: neck + 0.268, rx: 0.098, rz: 0.106, z: -0.004, edge: 0.088 },
      { y: neck + 0.12, rx: 0.108, rz: 0.116, z: -0.006, edge: 0.078 },
      { y: neck + 0.04, rx: 0.128, rz: 0.118, z: -0.008, edge: 0.080 },
      { y: neck - 0.045, rx: 0.186, rz: 0.142, z: -0.008, edge: 0.150 },
      // Its underside goes in to the dress, so that nobody looks up into it either.
      { y: neck - 0.035, rx: 0.145, rz: 0.106, z: 0, edge: 0.130 },
    ];
    for (const { y, rx, rz, z, edge } of rows) {
      for (let j = 0; j <= cols; j++) {
        const a = 1.05 + (j / cols) * (TAU - 2.1);
        const hem = j === 0 || j === cols;
        const col = shadeRgb(cloth, hem ? 0.82 : j % 2 ? 0.90 : 0.98);
        this.pos.push(Math.sin(a) * (hem ? edge : rx), y, z + Math.cos(a) * (hem ? edge : rz));
        this.col.push(col[0], col[1], col[2]);
        this.dyes.push(0);
      }
    }
    const w = cols + 1;
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let j = 0; j < cols; j++) {
        const a = start + r * w + j;
        this.idx.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aDye', new THREE.Float32BufferAttribute(this.dyes, 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/** Build a sculpted anatomical torso + head + draped garment geometry in local metres (origin at feet y = 0). */
function buildSculptedTorsoHead(
  coatHex: number,
  skinHex: number,
  hairHex: number,
  opts: { modern: boolean; dress: boolean; seated: boolean; child: boolean; hatKind: number; tzitzis?: boolean; walks?: boolean; mantle?: boolean },
): THREE.BufferGeometry {
  const loft = new MiniLoft();
  const coat = rgbOf(coatHex);
  const skin = rgbOf(skinHex);
  const hair = rgbOf(hairHex);
  const linenC = rgbOf(linen);
  const inkC = rgbOf(ink);
  const stripeC = rgbOf(0x1f497d);
  const sashC = opts.modern ? rgbOf(0x14151a) : rgbOf(0x7c412b);
  const waist = opts.seated ? 0.50 : 0.88;

  // Contoured torso + shoulders (loose floor-sweeping skirt when wearing modest dress/robe)
  const coatDye = opts.tzitzis === undefined ? 0 : 1;
  if (!opts.seated && (!opts.modern || opts.dress)) {
    const hemY = opts.dress ? HEM.gown : HEM.robe;
    // Who walks has room for the step in the skirt, as every loose robe has.
    const [wide, deep] = opts.walks ? [0.03, opts.dress ? 0.1 : 0.12] : [0, 0];
    const hemRx = (opts.dress ? 0.245 : 0.23) + wide;
    const hemRz = (opts.dress ? 0.21 : 0.19) + deep;
    const waistRx = opts.dress ? 0.205 : 0.175;
    const waistRz = opts.dress ? 0.175 : 0.14;
    loft.loft([
      { y: hemY, rx: hemRx, rz: hemRz, c: shadeRgb(coat, 0.78), wave: 0.045 },
      { y: 0.50, rx: (opts.dress ? 0.225 : 0.20) + wide, rz: (opts.dress ? 0.19 : 0.165) + deep * 0.6, c: shadeRgb(coat, 0.88), wave: 0.03 },
      { y: waist, rx: waistRx, rz: waistRz, c: shadeRgb(coat, 0.92) },
    ], 10, { dye: coatDye });
  }
  if (opts.modern && !opts.dress) {
    // Waist belt + tailored suit jacket / kapote / shirt silhouette
    const isLong = opts.hatKind === 2 || opts.hatKind === 3;
    if (isLong && !opts.seated) {
      loft.loft([
        { y: 0.44, rx: 0.21, rz: 0.17, c: shadeRgb(coat, 0.82), wave: 0.03 },
        { y: waist, rx: 0.175, rz: 0.14, c: shadeRgb(coat, 0.94) },
      ], 10, { dye: coatDye });
    }
    loft.loft([
      { y: waist - 0.03, rx: 0.178, rz: 0.142, c: sashC },
      { y: waist + 0.04, rx: 0.178, rz: 0.142, c: sashC },
    ], 10);
    loft.loft([
      { y: waist + 0.03, rx: 0.174, rz: 0.136, c: shadeRgb(coat, 0.92) },
      { y: waist + 0.34, rx: 0.205, rz: 0.148, c: shadeRgb(coat, 0.98) },
      { y: waist + 0.50, rx: 0.216, rz: 0.132, c: coat },
      { y: waist + 0.58, rx: 0.118, rz: 0.095, c: shadeRgb(coat, 0.95) },
    ], 10, { top: waist + 0.62, topColor: linenC, dye: coatDye });
    // Crisp white shirt front V / collar
    loft.loft([
      { y: waist + 0.36, rx: 0.056, rz: 0.025, z: 0.128, c: rgbOf(wool) },
      { y: waist + 0.56, rx: 0.068, rz: 0.030, z: 0.105, c: rgbOf(wool) },
    ], 6);
  } else if (opts.dress) {
    // Loose modest floor-length dress/overcoat with zero pinched waist or form definition
    loft.loft([
      { y: waist - 0.02, rx: 0.206, rz: 0.176, c: shadeRgb(coat, 0.90) },
      { y: waist + 0.34, rx: 0.208, rz: 0.166, c: shadeRgb(coat, 0.96) },
      { y: waist + 0.50, rx: 0.212, rz: 0.142, c: coat },
      { y: waist + 0.58, rx: 0.120, rz: 0.098, c: shadeRgb(coat, 0.95) },
    ], 10, { top: waist + 0.62, topColor: shadeRgb(coat, 0.9), dye: coatDye });
    // A dark cloth closes the skirt at the waist: nobody who looks up under the hem sees through the gown to her neck and her head.
    if (opts.walks) loft.loft([{ y: waist - 0.01, rx: 0.2, rz: 0.17, c: rgbOf(0x1b1b20) }], 10, { base: true });
  } else {
    // Ancient Judean tunic + woven sash + tapered tallit shoulder drape. In the First House he goes in his tunic, like the sculpt.
    loft.loft([
      { y: waist - 0.03, rx: 0.178, rz: 0.145, c: shadeRgb(sashC, 0.9) },
      { y: waist + 0.04, rx: 0.180, rz: 0.146, c: sashC },
    ], 10);
    loft.loft([
      { y: waist + 0.03, rx: 0.175, rz: 0.136, c: shadeRgb(coat, 0.92) },
      { y: waist + 0.34, rx: 0.202, rz: 0.146, c: shadeRgb(coat, 0.98) },
      { y: waist + 0.50, rx: 0.212, rz: 0.130, c: coat },
      { y: waist + 0.58, rx: 0.118, rz: 0.094, c: shadeRgb(coat, 0.95) },
    ], 10, { top: waist + 0.62, topColor: shadeRgb(coat, 0.9), dye: coatDye });
    if (!opts.modern && opts.mantle !== false) {
      loft.drape(coat, linenC, stripeC);
    }
  }

  // Sculpted neck + contoured anatomical head (jaw, cheek, brow, nose bridge, hair/beard & era headwear)
  const headBase = waist + 0.58;
  loft.loft([
    { y: headBase, rx: 0.068, rz: 0.068, c: shadeRgb(skin, 0.85) },
    { y: headBase + 0.08, rx: 0.064, rz: 0.064, c: shadeRgb(skin, 0.92) },
  ], 8);
  const hy = headBase + 0.11;
  loft.loft([
    { y: hy - 0.02, rx: 0.072, rz: 0.084, z: 0.012, c: shadeRgb(skin, 0.92) },
    { y: hy + 0.06, rx: 0.088, rz: 0.096, z: 0.014, c: skin },
    { y: hy + 0.14, rx: 0.092, rz: 0.098, z: 0.010, c: shadeRgb(skin, 0.96) },
    { y: hy + 0.21, rx: 0.078, rz: 0.084, z: -0.004, c: hair },
  ], 10, { top: hy + 0.25, topZ: -0.008, topColor: hair });
  // Sculpted nose silhouette on +Z
  loft.loft([
    { y: hy + 0.06, rx: 0.018, rz: 0.022, z: 0.104, c: shadeRgb(skin, 1.04) },
    { y: hy + 0.12, rx: 0.013, rz: 0.015, z: 0.096, c: shadeRgb(skin, 1.02) },
  ], 5, { top: hy + 0.13 });
  // Beard for adult men
  if (!opts.dress && !opts.child) {
    loft.loft([
      { y: hy - 0.055, rx: 0.056, rz: 0.052, z: 0.058, c: shadeRgb(hair, 0.92) },
      { y: hy + 0.015, rx: 0.082, rz: 0.072, z: 0.044, c: hair },
      { y: hy + 0.05, rx: 0.086, rz: 0.052, z: 0.038, c: hair },
    ], 8, { base: true });
  }

  // Period-appropriate headwear
  if (!opts.modern) {
    if (opts.dress) {
      loft.loft([
        { y: hy + 0.14, rx: 0.104, rz: 0.112, z: -0.004, c: linenC },
        { y: hy + 0.22, rx: 0.100, rz: 0.106, z: -0.012, c: shadeRgb(linenC, 0.96) },
      ], 10, { top: hy + 0.26, topZ: -0.014, topColor: linenC });
      loft.veil(linenC, headBase);
    } else {
      loft.loft([
        { y: hy + 0.135, rx: 0.114, rz: 0.120, z: 0.002, c: shadeRgb(linenC, 0.90) },
        { y: hy + 0.195, rx: 0.122, rz: 0.128, z: -0.004, c: linenC },
        { y: hy + 0.245, rx: 0.094, rz: 0.100, z: -0.008, c: shadeRgb(linenC, 0.94) },
      ], 10, { top: hy + 0.275, topZ: -0.01, topColor: linenC });
    }
  } else if (opts.dress) {
    const hatCol = rgbOf(MODERN_WOMEN[(opts.hatKind + 2) % MODERN_WOMEN.length]!);
    loft.loft([
      { y: hy + 0.15, rx: 0.100, rz: 0.106, z: -0.008, c: hatCol },
      { y: hy + 0.22, rx: 0.092, rz: 0.098, z: -0.018, c: shadeRgb(hatCol, 1.06) },
    ], 10, { top: hy + 0.25, topZ: -0.02, topColor: hatCol });
  } else if (opts.hatKind === 2) {
    // Fur shtreimel
    const fur = rgbOf(0x3a2315);
    loft.loft([
      { y: hy + 0.13, rx: 0.140, rz: 0.146, z: 0, c: shadeRgb(fur, 0.85) },
      { y: hy + 0.20, rx: 0.154, rz: 0.158, z: -0.004, c: fur },
      { y: hy + 0.25, rx: 0.120, rz: 0.124, z: -0.006, c: inkC },
    ], 10, { base: true, top: hy + 0.265, topColor: inkC });
  } else if (opts.hatKind === 0 || opts.hatKind === 3) {
    // Pinched Borsalino fedora / Homburg flat hat
    loft.loft([
      { y: hy + 0.14, rx: 0.148, rz: 0.168, z: 0.008, c: shadeRgb(inkC, 0.9) },
      { y: hy + 0.155, rx: 0.100, rz: 0.114, z: 0, c: inkC },
      { y: hy + 0.245, rx: 0.088, rz: 0.102, z: -0.004, c: shadeRgb(inkC, 1.08) },
    ], 10, { base: true, top: hy + 0.255, topColor: inkC });
  } else {
    // Kippah / kippah serugah
    const kCol = opts.hatKind === 1 ? rgbOf(0x284e8a) : inkC;
    loft.loft([
      { y: hy + 0.185, rx: 0.078, rz: 0.084, z: -0.015, c: kCol },
      { y: hy + 0.228, rx: 0.052, rz: 0.058, z: -0.016, c: shadeRgb(kCol, 1.1) },
    ], 10, { top: hy + 0.248, topZ: -0.015, topColor: kCol });
  }

  return loft.build();
}

/** Build a sculpted tapered arm (shoulder origin at y = 0, hanging down to wrist/hand at y = -0.58). */
function buildSculptedArm(sleeveHex: number, skinHex: number, dyeSleeve = false): THREE.BufferGeometry {
  const sleeve = rgbOf(sleeveHex);
  const skin = rgbOf(skinHex);
  return new MiniLoft()
    .loft([
      { y: -0.49, rx: 0.052, rz: 0.056, c: shadeRgb(sleeve, 0.88) },
      { y: -0.26, rx: 0.058, rz: 0.062, c: shadeRgb(sleeve, 0.96) },
      { y: 0.01, rx: 0.066, rz: 0.070, c: sleeve },
    ], 8, { top: 0.035, base: true, dye: dyeSleeve ? 1 : 0 })
    .loft([
      { y: -0.60, rx: 0.036, rz: 0.044, z: 0.01, c: shadeRgb(skin, 0.96) },
      { y: -0.48, rx: 0.040, rz: 0.042, z: 0.005, c: skin },
    ], 6, { base: true, dye: 0 })
    .build();
}

/** Build a sculpted articulated leg + ankle + foot (hip pivot at y = 0, sole at y = -0.88). */
function buildSculptedLeg(legHex: number, footHex: number, dyeLeg = false): THREE.BufferGeometry {
  const leg = rgbOf(legHex);
  const foot = rgbOf(footHex);
  return new MiniLoft()
    .loft([
      { y: -0.82, rx: 0.058, rz: 0.064, c: shadeRgb(leg, 0.84) },
      { y: -0.42, rx: 0.072, rz: 0.078, c: shadeRgb(leg, 0.92) },
      { y: 0.02, rx: 0.088, rz: 0.094, c: leg },
    ], 8, { top: 0.04, base: true, dye: dyeLeg ? 1 : 0 })
    .loft([
      { y: -0.88, rx: 0.056, rz: 0.118, z: 0.042, c: shadeRgb(foot, 0.90) },
      { y: -0.81, rx: 0.052, rz: 0.096, z: 0.032, c: foot },
    ], 8, { base: true, top: -0.78, dye: 0 })
    .build();
}

/**
 * What is seen of the leg of one who walks in a robe: a closed shoe, and above it cloth of the robe as far as the inside of the hem. So no skin and no
 * other colour is seen, and nothing higher up can come through the robe. The hip and the sole are those of `buildSculptedLeg`. It ends `upTo` below the hip.
 */
function buildRobedLeg(footHex: number, upTo = -0.61): THREE.BufferGeometry {
  const cloth = rgbOf(0xffffff);
  const foot = rgbOf(footHex);
  return new MiniLoft()
    .loft([
      { y: -0.815, rx: 0.052, rz: 0.066, c: shadeRgb(cloth, 0.76) },
      { y: upTo, rx: 0.046, rz: 0.048, c: shadeRgb(cloth, 0.84) },
    ], 8, { top: upTo + 0.01, base: true, dye: 1 })
    .loft([
      { y: -0.88, rx: 0.054, rz: 0.122, z: 0.042, c: shadeRgb(foot, 0.86) },
      { y: -0.84, rx: 0.056, rz: 0.118, z: 0.040, c: foot },
      { y: -0.80, rx: 0.050, rz: 0.076, z: 0.012, c: shadeRgb(foot, 1.08) },
      { y: -0.755, rx: 0.049, rz: 0.056, c: shadeRgb(foot, 1.02) },
    ], 8, { base: true, top: -0.75, dye: 0 })
    .build();
}

/** `carried`: it belongs to a person who stands still, and goes with him. */
type Part = { frame: THREE.Matrix4; local: THREE.Matrix4; color: number; carried: boolean };
type Batch = { mesh: THREE.InstancedMesh; parts: Part[] };

function place(x: number, y: number, z: number, yaw = 0) {
  return new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}

/** Reproduce templeEras' Face transform, converting its local amos only once. */
function face(anchor: readonly number[], yaw: number, u: number, y: number, d: number) {
  return place(anchor[0] * AMAH, 0, anchor[1] * AMAH, yaw)
    .multiply(place(u * AMAH, y * AMAH, d * AMAH));
}

/** How a walker swings: half the angle of a leg, in radians, the height of the hip, how far each leg is from his middle, and half the width of a sole. */
const LEG = { swing: 0.44, hip: 0.88, side: 0.095, wide: 0.056 };
/** Where the sole of `buildRobedLeg`, and that of `buildSculptedLeg`, begins and ends. */
const SHOE_ENDS = [-0.08, 0.164] as const;
const SHOE_HIGH = 0.13;
/** Height of the hem of a simple walker, in metres. */
const HEM = { gown: 0.05, robe: 0.14 } as const;
/** How far a leg of a simple walker slides up into his coat, and down until its upper end would be seen: below a short jacket, and below a long coat or a dress. */
const SLIDES = { up: 0.22, jacket: 0.05, long: 0.25 } as const;
/** How far a foot that is higher than the hem of a simple walker may be before him and behind him, in metres: it stays in the robe. And how far any other. */
const IN_ROBE = [0.06, -0.14] as const;
const UNDER_ROBE = 0.23;
/**
 * On the stairs of the road: how long a step is, how far a shoe reaches behind the ankle and before it, and how far it stays from the edges, in metres.
 * Over a riser higher than `high` nobody is sculpted. In the First House that is one higher than `ofOld`: there the knee would draw the tunic out of shape.
 */
const STEP = { long: 0.39, back: 0.085, front: 0.18, clear: 0.02, even: 0.25, over: 0.33, high: 0.45, ofOld: 0.22, near: 1.5 };
/** The part of a stride in which a foot stands, how high it is lifted in the rest, and the way on which it goes up or down to the next tread. */
const STANDS = 0.6, LIFTED = 0.035, CLIMBS = 0.18;
/**
 * The simple walkers of the First House, in metres. Their robes are stiff, and the risers are up to 0.36 m high. So a robe is above a tread before its hem
 * is over it: `deep` is how far the hem reaches before him and behind him, `over` how far it stays above the tread, and `slope` how steeply it rises.
 * A foot stands for the part `stands` of a stride, no longer than it can stay in its place.
 */
const OF_OLD = { deep: 0.36, over: 0.022, slope: 0.5, stands: 0.54 } as const;

/**
 * Where the feet of a walker come down on the treads (`runs`, in the order in which he meets them), and how high a foot is on its way. No shoe comes
 * down across an edge. Before he goes up his toes stay away from the riser, and after he has gone down so do his heels: a foot needs room to rise.
 */
function planSteps(runs: readonly { from: number; to: number; y: number }[], step: number, size: number) {
  const [back, front] = [(STEP.back + STEP.clear) * size, (STEP.front + STEP.clear) * size];
  const falls: number[] = [];
  const on: number[] = [];
  runs.forEach(({ from, to, y }, i) => {
    const long = to - from;
    const count = Math.max(1, Math.min(Math.round(long / (step * size)), Math.floor(long / (back + front))));
    const room = Math.max(0, long / count - back - front);
    const [before, after] = [(runs[i - 1] ?? runs[i]!).y, (runs[i + 1] ?? runs[i]!).y];
    // On the lowest tread of a dip he needs room at both of its ends.
    const share = before > y && after > y ? 0.5 : after < y || before > y ? 1 : 0;
    for (let k = 0; k < count; k++) { falls.push(from + back + room * share + (k * long) / count); on.push(i); }
  });
  let last = 0;
  /** The last footfall that is not beyond `at`. */
  const before = (at: number): number => {
    while (last > 0 && falls[last]! > at) last--;
    while (last < falls.length - 2 && falls[last + 1]! <= at) last++;
    return last;
  };
  return {
    falls,
    step: step * size,
    /** Steps since the first footfall. At a whole number he is just above a foot that stands: the left one at 0, 2, 4. */
    stepsAt(at: number): number {
      const i = before(at);
      return i + (at - falls[i]!) / (falls[i + 1]! - falls[i]!);
    },
    /** The footfall of this foot that lies nearest to a place. */
    nearest(foot: 0 | 1, at: number): number {
      const i = before(at);
      let best = Infinity;
      for (let k = Math.max(0, i - 2); k <= Math.min(falls.length - 1, i + 3); k++) if (k % 2 === foot && Math.abs(falls[k]! - at) < Math.abs(best - at)) best = falls[k]!;
      return best;
    },
    /**
     * Height of the ground for this foot, wherever it is on its way, for one who is at `body`. Nowhere is it lower than a tread that the shoe may
     * touch. Before a riser the foot begins to rise when it is about to leave its place.
     */
    top(foot: 0 | 1, at: number, body: number): number {
      let i = before(at);
      if (i % 2 !== foot) i--;
      const [a, b] = [Math.max(0, i), Math.min(falls.length - 1, i + 2)];
      const leaves = 0.4 * THREE.MathUtils.smoothstep((body - at) / (step * size), 0.42, 0.62);
      let y = runs[on[a]!]!.y;
      for (let k = on[a]!; k < on[b]!; k++) {
        const edge = runs[k]!.to;
        const rise = runs[k + 1]!.y - runs[k]!.y;
        if (rise > 0) { const end = edge - front; y += rise * (1 - (1 - leaves) * (1 - THREE.MathUtils.smoothstep(at, Math.min(end - 0.02, Math.max(falls[a]! + 0.02, end - CLIMBS)), end))); }
        else { const start = edge + back; y += rise * THREE.MathUtils.smoothstep(at, start, Math.max(start + 0.02, Math.min(falls[b]! - 0.03, start + CLIMBS))); }
      }
      return y;
    },
    /** Height of the highest tread that begins less than `front` metres before a place and ends less than `back` metres behind it. Beyond them it goes down by `slope`. */
    highest(at: number, back: number, front: number, slope = Infinity): number {
      const far = slope < Infinity ? 1.5 : 0;
      let k = on[before(at)]!;
      while (k > 0 && runs[k]!.from > at - back - far) k--;
      let y = -Infinity;
      for (; k < runs.length && runs[k]!.from < at + front + far; k++) {
        const off = Math.max(0, runs[k]!.from - at - front, at - back - runs[k]!.to);
        if (!off || far) y = Math.max(y, runs[k]!.y - (off && off * slope));
      }
      return y;
    },
    /** The place next to `at` where a shoe that reaches so far behind it and before it does not lie across an edge. */
    beside(at: number, back: number, front: number): number {
      for (let k = Math.max(0, on[before(at)]! - 1); k + 1 < runs.length && runs[k]!.to < at + front; k++) {
        const edge = runs[k]!.to;
        if (edge > at - back) return edge - at < (front - back) / 2 ? edge + back : edge - front;
      }
      return at;
    },
    /** Whether he comes to a riser that nobody can step up or down: in the days of Ezra a part of the way is a cliff. */
    isSteep(at: number, high: number = STEP.high): boolean {
      for (let k = on[before(at - STEP.near)]!; k + 1 < runs.length && runs[k]!.to < at + STEP.near; k++) if (Math.abs(runs[k + 1]!.y - runs[k]!.y) > high) return true;
      return false;
    },
    /** Height of the treads about a place, evened out over `STEP.even` metres on either side of it. */
    level(at: number): number {
      let k = on[before(at)]!;
      while (k > 0 && runs[k]!.from > at - STEP.even) k--;
      let y = 0;
      const [from, to] = [Math.max(at - STEP.even, runs[0]!.from), Math.min(at + STEP.even, runs.at(-1)!.to)];
      for (; k < runs.length && runs[k]!.from < to; k++) y += runs[k]!.y * Math.max(0, Math.min(to, runs[k]!.to) - Math.max(from, runs[k]!.from));
      return y / (to - from);
    },
    /**
     * The same for a hem that reaches the ground: nowhere is it lower than the tread below it. Each tread counts as if it reached `STEP.over` metres farther
     * at both ends.
     */
    levelOver(at: number): number {
      const [low, high] = [Math.max(at - STEP.even, runs[0]!.from), Math.min(at + STEP.even, runs.at(-1)!.to)];
      let first = on[before(at)]!;
      while (first > 0 && runs[first]!.from > low - STEP.over) first--;
      let y = 0;
      for (let place = low; place < high - 1e-9;) {
        // Up to the next place where a tread begins or ends to count, the highest one stays the same.
        let [next, top] = [high, -Infinity];
        for (let k = first; k < runs.length && runs[k]!.from - STEP.over < high; k++) {
          const [from, to] = [runs[k]!.from - STEP.over, runs[k]!.to + STEP.over];
          if (from > place + 1e-9) next = Math.min(next, from);
          else if (to > place + 1e-9) { next = Math.min(next, to); top = Math.max(top, runs[k]!.y); }
        }
        y += top * (next - place);
        place = next;
      }
      return y / (high - low);
    },
  };
}

/** What is drawn below the feet of a walker in Bayis Shlishi: the ground, or the modern road where it crosses the way up.
 * The side of that road is a wall of about a metre, so he is on top of it exactly while one of his feet is. */
function modernGroundAt(x: number, z: number, yaw: number, feet: readonly (readonly [side: number, forward: number])[]): number {
  const road = modernPerimeter(false);
  let top = -Infinity;
  if (road.nearest(x, z, 6)) for (const [side, forward] of feet) {
    const under = road.top(x + forward * Math.sin(yaw) + side * Math.cos(yaw), z + forward * Math.cos(yaw) - side * Math.sin(yaw));
    if (under !== null) top = Math.max(top, under);
  }
  return top > -Infinity ? top : drawnTerrainHeightAt(x, z);
}
type ModernRoad = ReturnType<typeof modernPerimeter>;
/** The number of the station of the modern road that is nearest to a place. */
function stationNear({ stations }: ModernRoad, x: number, z: number): number {
  let [least, at] = [Infinity, 0];
  for (let i = 0; i < stations.length; i++) {
    const far = (stations[i]!.x - x) ** 2 + (stations[i]!.z - z) ** 2;
    if (far < least) { least = far; at = i; }
  }
  return at;
}
/** The height of a triangle at a place on the map, or -Infinity beside it. */
function heightIn(x: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): number {
  const all = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / all;
  const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / all;
  return a >= 0 && b >= 0 && a + b <= 1 ? a * ay + b * by + (1 - a - b) * cy : -Infinity;
}
/** The flat tops across the modern road: from where to where, and how high above its deck. */
const ROAD_TOPS = [
  [-MODERN_ROAD.half - MODERN_ROAD.kerb, -MODERN_ROAD.half, MODERN_ROAD.rise],
  [-MODERN_ROAD.half, MODERN_ROAD.half, 0],
  [MODERN_ROAD.half, MODERN_ROAD.half + MODERN_ROAD.kerb, MODERN_ROAD.rise],
] as const;
/**
 * Height of the modern road near the station `at` as `roadSurface` in jerusalemCity.ts draws it, in straight pieces from station to station, or -Infinity
 * beside it. The `top` of the road goes by the nearest station alone, so its edge is about a centimetre from the drawn one. At a wall of a metre that is too much.
 */
function drawnRoadAt({ stations, deck }: ModernRoad, at: number, x: number, z: number): number {
  let top = -Infinity;
  for (let i = at - 2; i < at + 2; i++) {
    const [p, q] = [stations.at(i % stations.length)!, stations.at((i + 1) % stations.length)!];
    for (const [a, b, rise] of ROAD_TOPS) {
      const [near, far] = [p.y + deck + rise, q.y + deck + rise];
      top = Math.max(top,
        heightIn(x, z, p.x + a * p.nx, near, p.z + a * p.nz, p.x + b * p.nx, near, p.z + b * p.nz, q.x + a * q.nx, far, q.z + a * q.nz),
        heightIn(x, z, q.x + a * q.nx, far, q.z + a * q.nz, p.x + b * p.nx, near, p.z + b * p.nz, q.x + b * q.nx, far, q.z + b * q.nz));
    }
  }
  return top;
}
/** How far the feet and the dress of a walker reach from his middle, in metres: before and behind him, and to each side. */
const REACH = { along: [-1, -0.5, 0, 0.5, 1], beside: [-0.4, 0, 0.4] } as const;
/**
 * Whether the modern road has a step within the reach of a walker in Bayis Shlishi: its kerb, 23 cm above the carriageway, or its outer side. No foot of a
 * sculpt may come down on such an edge, and no dress that hangs to the ground can lie over it.
 */
function isAtKerb(x: number, z: number, yaw: number): boolean {
  const road = modernPerimeter(false);
  if (!road.nearest(x, z, 8)) return false;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  let first: number | null = null;
  for (const along of REACH.along) for (const beside of REACH.beside) {
    const across = road.nearest(x + along * s + beside * c, z + along * c - beside * s, 5)?.across ?? Infinity;
    const strip = across <= MODERN_ROAD.half ? 0 : across <= MODERN_ROAD.half + MODERN_ROAD.kerb ? 1 : 2;
    if (strip !== (first ??= strip)) return true;
  }
  return false;
}

/** The kerb of a side street beside its paving, as `addRoadStrip` in jerusalemCity.ts builds it: how wide it is and how high it stands, in metres. */
const KERB = { wide: 0.9, high: 0.5 };
/** Half the way from the outer side of one shoe to that of the other one, in metres. */
const FEET_WIDE = 0.15;
/**
 * Where a side street begins on the road, its kerb stands a little out of the paving, and there it is a step as well. The part of this tread, in metres
 * from its middle along the lane, that the kerb of one of `side` takes, and its height. Whatever is left before or after it and has no room for a shoe
 * goes with it.
 */
function kerbOn(t: PilgrimTread, lane: number, side: readonly PilgrimTread[]): { from: number; to: number; y: number } | null {
  const [low, high] = [-t.len / 2 + lane * t.start, t.len / 2 + lane * t.end];
  for (const k of side) {
    const y = k.y + KERB.high;
    if (y < t.y + 0.004 || y > t.y + 0.3 || Math.hypot(k.mx - t.mx, k.mz - t.mz) > 9) continue;
    const turn = t.yaw - k.yaw;
    const [x, z] = [t.mx + lane * Math.sin(t.yaw) - k.mx, t.mz + lane * Math.cos(t.yaw) - k.mz];
    const [along, across] = [x * Math.cos(k.yaw) - z * Math.sin(k.yaw), x * Math.sin(k.yaw) + z * Math.cos(k.yaw)];
    for (const edge of [-1, 1]) {
      let [from, to] = [low, high];
      // The lane runs straight over the kerb: it is on it while it is between both pairs of its sides.
      for (const [at, by, half] of [[along, Math.cos(turn), k.len / 2], [across - edge * ((k.half ?? 0) + KERB.wide / 2), -Math.sin(turn), KERB.wide / 2]] as const) {
        const [a, b] = [(-half - FEET_WIDE - at) / by, (half + FEET_WIDE - at) / by];
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
      }
      if (from >= to) continue;
      const room = STEP.back + STEP.front + 2 * STEP.clear;
      return { from: from - low < room ? low : from, to: high - to < room ? high : to, y };
    }
  }
  return null;
}

// Lane endpoints share the same miter as the stone. Each lane has its own
// cumulative distance so walkers never cut a corner or interpolate the grade.
// `onGround` is for Bayis Shlishi: they walk on the ground that is drawn, not on the treads. A lamb has its legs still.
// `step` is the length of a step of a person on the treads, in metres, and `side` is a street that begins on the road.
function walker(road: PilgrimTread[], lane: number, offset: number, reverse: boolean, size: number, speed = 0.78, onGround?: 'person' | 'lamb', step?: number, side: readonly PilgrimTread[] = []) {
  const frame = new THREE.Matrix4();
  const bodyFrame = new THREE.Matrix4();
  let length = 0;
  const path = road.map(t => {
    const start = -t.len / 2 + lane * t.start;
    length += t.len / 2 + lane * t.end - start;
    return { t, end: length, cos: Math.cos(t.yaw), sin: Math.sin(t.yaw) };
  });
  const sampleAt = (at: number, out: { x: number; y: number; z: number; yaw: number }): void => {
    const clamped = THREE.MathUtils.clamp(at, 0, length);
    let i = 0;
    while (i < path.length - 1 && path[i]!.end < clamped) i++;
    const { t, end, cos, sin } = path[i]!;
    const lx = clamped - end + t.len / 2 + lane * t.end;
    out.x = t.mx + lx * cos + lane * sin;
    out.y = t.y;
    out.z = t.mz - lx * sin + lane * cos;
    out.yaw = t.yaw + (reverse ? -1 : 1) * Math.PI / 2;
  };
  const backPt = { x: 0, y: 0, z: 0, yaw: 0 };
  const fwdPt = { x: 0, y: 0, z: 0, yaw: 0 };
  const curPt = { x: 0, y: 0, z: 0, yaw: 0 };
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  /** Below which places the ground counts: the hooves of a lamb, or the four corners of each sole of a person. */
  const feet: [side: number, forward: number][] = onGround === 'person' ? Array.from({ length: 8 }, () => [0, 0]) : [[0, 0.19], [0, -0.19]];
  const state = { frame, bodyFrame, size, offset, yaw: 0, phase: 0, steps: 0, grade: 0, fade: 1, x: 0, y: 0, z: 0 };
  /** The treads in the order in which he meets them. Two of the same height are one. */
  const runs: { from: number; to: number; y: number }[] = [];
  if (step) for (let i = 0; i < path.length; i++) {
    const k = reverse ? path.length - 1 - i : i;
    const { t, end } = path[k]!;
    const start = k ? path[k - 1]!.end : 0;
    const kerb = kerbOn(t, lane, side), zero = start + t.len / 2 - lane * t.start;
    const parts = kerb ? [[start, zero + kerb.from, t.y], [zero + kerb.from, zero + kerb.to, kerb.y], [zero + kerb.to, end, t.y]] as const : [[start, end, t.y]] as const;
    for (const [a, b, y] of reverse ? [...parts].reverse() : parts) {
      if (b - a < 1e-6) continue;
      const [from, to] = reverse ? [length - b, length - a] : [a, b];
      const same = runs.at(-1);
      if (same && Math.abs(same.y - y) < 0.004) same.to = to;
      else runs.push({ from, to, y });
    }
  }
  const plan = step ? planSteps(runs, step, size) : null;
  /** Where he is on the path, and the tread that he was on last: the next one is near it. */
  let here = 0;
  let way = 0;
  let last = 0;
  /** Height of the ground below him, without the bob of his walk. */
  let level = 0;
  const treadIndex = (at: number): number => {
    while (last > 0 && path[last - 1]!.end >= at) last--;
    while (last < path.length - 1 && path[last]!.end < at) last++;
    return last;
  };
  return {
    ...state,
    plan,
    /** How far he has come on the lane, in metres. */
    get way(): number { return way; },
    /**
     * Where this foot is now: metres ahead of him, and how high its sole is. It stands on its footfall while he goes over it, and then swings to
     * the next one. `hem` is the height of the hem of his robe: a foot that is lifted above it stays in the robe.
     */
    footAt(foot: 0 | 1, hem: number, out: { ahead: number; y: number }): void {
      const { falls, top } = plan!;
      const steps = this.steps * 2;
      const k = foot + 2 * Math.round((steps - foot) / 2);
      const past = steps - k;
      const [from, to] = [k + (past < -STANDS ? -2 : 0), k + (past > STANDS ? 2 : 0)].map((i) => falls[THREE.MathUtils.clamp(i, 0, falls.length - 1)]!) as [number, number];
      const q = past > STANDS ? (past - STANDS) / (2 - 2 * STANDS) : past < -STANDS ? (past + 2 - STANDS) / (2 - 2 * STANDS) : 0;
      const at = THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(q, 0, 1));
      const lift = LIFTED * size * Math.sin(q * Math.PI);
      // At the ends of the road he is small.
      const now = size * Math.max(this.fade, 1e-3);
      const ahead = THREE.MathUtils.clamp(at - way, -UNDER_ROBE * now, UNDER_ROBE * now);
      const near = THREE.MathUtils.clamp(ahead, IN_ROBE[1] * now, IN_ROBE[0] * now);
      const high = Math.max(top(foot, way + ahead, way), top(foot, way + near, way)) + lift + SHOE_HIGH * now;
      out.ahead = THREE.MathUtils.lerp(ahead, near, THREE.MathUtils.smoothstep(high, hem - 0.055 * now, hem - 0.005 * now));
      out.y = top(foot, way + out.ahead, way) + lift;
    },
    /**
     * The same for a simple walker of the First House. A foot that stands does not move, and lies on its tread. It rises before it goes forward to a higher
     * tread, and comes down only when it is over a lower one. `hem` counts for a foot in the air alone: above it the foot stays within the robe.
     */
    footOfOld(foot: 0 | 1, hem: number, out: { ahead: number; y: number }): void {
      const { falls, highest, beside } = plan!;
      const steps = this.steps * 2;
      const k = foot + 2 * Math.round((steps - foot) / 2);
      const past = steps - k;
      const { stands } = OF_OLD;
      const [from, to] = [k + (past < -stands ? -2 : 0), k + (past > stands ? 2 : 0)].map((i) => falls[THREE.MathUtils.clamp(i, 0, falls.length - 1)]!) as [number, number];
      const q = past > stands ? (past - stands) / (2 - 2 * stands) : past < -stands ? (past + 2 - stands) / (2 - 2 * stands) : 0;
      const now = size * Math.max(this.fade, 1e-3);
      const shoe = [-SHOE_ENDS[0] * now, SHOE_ENDS[1] * now] as const;
      const below = (at: number): number => highest(at, ...shoe);
      const [low, high] = [below(from), below(to)];
      const up = high > low;
      const ahead = THREE.MathUtils.clamp(THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(q, up ? 0.25 : 0, up ? 1 : 0.75)) - way, -UNDER_ROBE * now, UNDER_ROBE * now);
      // Where he is small, at the ends of the road, his feet cannot stay in their places.
      out.ahead = q ? ahead : beside(way + ahead, ...shoe) - way;
      out.y = below(way + out.ahead);
      if (!q) return;
      const air = THREE.MathUtils.lerp(low, high, up ? THREE.MathUtils.smoothstep(q, 0, 0.38) : THREE.MathUtils.smoothstep(q, 0.62, 1)) + LIFTED * now * Math.sin(q * Math.PI);
      const within = THREE.MathUtils.smoothstep(Math.max(out.y, air), hem - 0.03 * now, hem + 0.02 * now) * Math.sin(q * Math.PI);
      out.ahead = THREE.MathUtils.lerp(ahead, THREE.MathUtils.clamp(ahead, IN_ROBE[1] * now, IN_ROBE[0] * now), within);
      out.y = Math.max(below(way + out.ahead), air);
    },
    /** How much higher than `evenHeight` the stiff robe of a simple walker of the First House has to be, so that its hem, which is so high above his soles, goes into no tread. */
    robeRise(hem: number): number {
      const now = size * Math.max(this.fade, 1e-3);
      return Math.max(0, plan!.highest(way, OF_OLD.deep * now, OF_OLD.deep * now, OF_OLD.slope) - (hem - OF_OLD.over) * now - this.evenHeight());
    },
    /** His own height, which goes evenly from the middle of one tread to the middle of the next one. The feet find the treads. */
    evenHeight(): number {
      if (!plan) return level;
      const i = treadIndex(here);
      const middle = (k: number): number => path[k]!.end - (path[k]!.end - (k ? path[k - 1]!.end : 0)) / 2;
      const k = here < middle(i) ? i - 1 : i;
      if (k < 0 || k + 1 >= path.length) return path[i]!.t.y;
      return THREE.MathUtils.lerp(path[k]!.t.y, path[k + 1]!.t.y, (here - middle(k)) / (middle(k + 1) - middle(k)));
    },
    move(time: number) {
      const span = Math.max(1, length - 6);
      const distance = ((offset + time * speed) % span) + 3;
      const at = reverse ? length - distance : distance;
      here = at;
      sampleAt(at, curPt);
      sampleAt(at + (reverse ? 0.55 : -0.55), backPt);
      sampleAt(at + (reverse ? -0.55 : 0.55), fwdPt);
      const dx = fwdPt.x - backPt.x;
      const dz = fwdPt.z - backPt.z;
      const dHoriz = Math.hypot(dx, dz);
      const yaw = dHoriz > 1e-4 ? Math.atan2(dx, dz) : curPt.yaw;
      const grade = dHoriz > 0.05 ? THREE.MathUtils.clamp((fwdPt.y - backPt.y) / dHoriz, -0.45, 0.45) : 0;
      const fade = THREE.MathUtils.smoothstep(distance, 3.0, 6.2) * (1 - THREE.MathUtils.smoothstep(distance, length - 6.2, length - 3.0));
      way = distance;
      const steps = plan ? plan.stepsAt(distance) / 2 : distance / (1.25 * size) + offset * 0.3;
      // He is highest above a foot that stands.
      const phase = steps * TAU + (plan ? Math.PI / 2 : 0);
      const bob = Math.abs(Math.sin(phase)) * 0.016 * size;
      const sc = Math.max(0.001, size * fade);
      this.yaw = yaw;
      this.steps = steps;
      this.phase = phase;
      this.grade = grade;
      this.fade = fade;
      this.x = curPt.x;
      if (onGround === 'person') for (const k of [0, 1]) {
        // Even in time, so that a shoe on the ground keeps its place to the millimetre and he does not go up and down at an edge.
        const [side, ankle] = [k ? -LEG.side : LEG.side, LEG.hip * Math.sin(LEG.swing) * treadAt(steps + k / 2).forward];
        for (const corner of [0, 1, 2, 3]) {
          const foot = feet[k * 4 + corner]!;
          foot[0] = (side + (corner & 1 ? LEG.wide : -LEG.wide)) * sc;
          foot[1] = (ankle + SHOE_ENDS[corner >> 1]!) * sc;
        }
      }
      level = onGround ? modernGroundAt(curPt.x, curPt.z, yaw, feet) : curPt.y;
      this.y = (plan ? this.evenHeight() : level) + bob;
      this.z = curPt.z;
      pos.set(this.x, this.y, this.z);
      scale.set(sc, sc, sc);
      euler.set(0, yaw, 0);
      frame.compose(pos, quat.setFromEuler(euler), scale);
      euler.set(Math.max(0, grade) * 0.18, yaw, Math.sin(phase) * 0.022);
      bodyFrame.compose(pos, quat.setFromEuler(euler), scale);
    },
  };
}

type WalkerArchetype = 'man' | 'woman' | 'child' | 'elder';
interface InstancedWalkerSlot {
  readonly w: ReturnType<typeof walker>;
  readonly archetype: WalkerArchetype;
  readonly bodyIdx: number;
  readonly leftArmIdx: number;
  readonly rightArmIdx: number;
  readonly leftLegIdx: number;
  readonly rightLegIdx: number;
  readonly coat: number;
  readonly carries: 'basket' | 'bundle' | null;
}

/**
 * The walkers nearest to the camera become sculpts with bones on `high` and `ultra`: within `REACH` metres, and as long as they are not
 * farther than `KEEP`, which is a little more, so that nobody comes and goes at the border. They wear the tunics of the First
 * House, the tunics and mantles of the Second Temple, and in the third Yerushalayim the suits and dresses of our time.
 */
const SCULPTED_REACH = 35;
const SCULPTED_KEEP = 36;
const SCULPTED_WALKERS: Partial<Record<ReturnType<typeof textureQuality>, number>> = { high: 6, ultra: 8 };
/** Seconds between two changes, so that a frame never has to make more than one person. */
const SCULPTED_PACE = 0.2;
/** After so many updates in which nothing of the walkers was drawn, the place of the camera is no longer known. */
const UNSEEN = 90;
/** After so many, the models are let go as well: a viewer who only looked round has them at once when he looks back. */
const FORGOTTEN = 300;
/** Of dyed leather: these are streets, where one goes in shoes (Berachos 9:5 is about Har HaBayis). */
const SHOES = [0x3a281d, 0x4a2f1c, 0x59402a] as const;
/** In the third Yerushalayim: the black shoes of a man, the dark flat ones of a woman, and the cloths over her hair. */
const MODERN_SHOES = { man: 0x17171b, woman: 0x25222a } as const;
const TICHELS = [0x77859a, 0x6d4461, 0xded2bc] as const;
/** In the days of the First House: the sash of a man, and the veil of a woman, which has no colour that looks like hair in the shade. */
const SASHES = [0x3f5674, 0x6b3a2a, 0x8a6a3a] as const;
const VEILS = [0x5f7f68, 0x46607a, 0x8fa0ae] as const;
/**
 * The lanes of the road from the Shiloach to the Ophel gate, in metres from its middle: two at each side. The people who stand about on it
 * (`city-pilgrim-stream-ridge` of jerusalemCity.ts) have its middle.
 */
const OPHEL_LANES = [-3.4, -2.96, 2.96, 3.4] as const;
/** Farther than this the ground does not rise or fall within a step in Bayis Shlishi, except at the side of the modern road, which is a wall. In metres. */
const WALL = 0.35;
const UNDER_FOOT = [[0, 0]] as const;
/** One place for a sculpt. `on` is true while it is seen in place of the simple walker. */
interface SculptedWalker {
  readonly root: THREE.Group;
  slot: InstancedWalkerSlot | null;
  leave: (() => void) | null;
  /** Whether his feet come down on the footfalls of the walker. */
  inStep: () => boolean;
  on: boolean;
}
const NOBODY = new THREE.Matrix4().makeScale(0, 0, 0);

export function buildJerusalemPilgrims(
  _materials: MaterialLibrary,
  terrain: (x: number, z: number) => number,
  roads: { ezra: PilgrimTread[]; herodian: PilgrimTread[]; spur: PilgrimTread[]; markets: MarketBay[] },
) {
  const group = new THREE.Group();
  group.name = 'jerusalem-pilgrims';
  group.visible = false;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.FrontSide });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  const staticMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.FrontSide, vertexColors: true });
  staticMaterial.defines = { ...staticMaterial.defines, TB_NO_POINT_LIGHTS: '' };
  const walkerNightBounce = { value: new THREE.Vector3(0, 0, 0) };
  const walkerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.FrontSide, vertexColors: true });
  walkerMaterial.defines = { ...walkerMaterial.defines, TB_NO_POINT_LIGHTS: '' };
  walkerMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBounce = walkerNightBounce;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDye;')
      .replace(
        '#include <color_vertex>',
        THREE.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aDye);'),
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightBounce;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNightBounce;');
  };
  walkerMaterial.customProgramCacheKey = () => 'har-habayis-cloth-dye';
  walkerMaterial.userData.tsl = { uNightBounce: walkerNightBounce };
  const shapes = [
    new THREE.BoxGeometry(),
    new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    new THREE.SphereGeometry(0.5, 5, 4),
    new THREE.CylinderGeometry(0.34, 0.5, 1, 6),
  ];
  const staticShapes = shapes.map((s) => (s.index ? s.toNonIndexed() : s.clone()));
  const batches: Batch[] = [];
  const bathGroups = new Map<number, THREE.Group>();
  let visibleBaths: THREE.Group | undefined;
  const staticGeos: THREE.BufferGeometry[] = [];
  const walkerGeos: THREE.BufferGeometry[] = [];
  const walkerInstMeshes: THREE.InstancedMesh[] = [];
  /** All who walk, stand and sit, and what they carry. The stalls, the benches and the booths are not of these. */
  const persons: THREE.Object3D[] = [];
  const walkerBodyMeshes = new Map<WalkerArchetype, THREE.InstancedMesh>();
  let walkerArmMesh: THREE.InstancedMesh | null = null;
  let walkerLegMesh: THREE.InstancedMesh | null = null;
  const walkerSlots: InstancedWalkerSlot[] = [];
  const walkers: ReturnType<typeof walker>[] = [];
  const scratch = new THREE.Matrix4();
  const scratchLocal = new THREE.Matrix4();
  const scratchPos = new THREE.Vector3();
  const scratchQuat = new THREE.Quaternion();
  const scratchScale = new THREE.Vector3(1, 1, 1);
  const scratchEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const scratchFoot = { ahead: 0, y: 0 };
  /** Where the legs of a simple walker in Bayis Shlishi are, and how far each has to rise until its sole lies on the ground. */
  const legAt = [new THREE.Matrix4(), new THREE.Matrix4()] as const;
  const legRise: [number, number] = [0, 0];
  /** The corners of the drawn leg that can touch the ground, from its hip: those of the sole, and with the shoe and the ankle above it. */
  const footPlaces: { sole: THREE.Vector3[]; shoe: THREE.Vector3[] } = { sole: [], shoe: [] };
  let era: TempleEraId | undefined;
  let aerial = false;
  let shown = true;
  let disposed = false;

  // The street props: where they stand, and what is drawn of them now. Only `high` and `ultra` load the model.
  /** Where each prop of a rest stands, on the ground as it is now. Null while a road of today runs over the place. */
  const rests: { parent: THREE.Group; spots: () => THREE.Matrix4[] | null }[] = [];
  const restLods: THREE.LOD[] = [];
  /** The props that are placed now, for the walker. The inverse of its matrix takes a place in the world to a place beside the prop. */
  const solids: (StreetSolid & { lod: THREE.LOD; high: number })[] = [];
  let propAssets: HeroAssetScope | undefined;
  let propMaterial: THREE.MeshStandardMaterial | undefined;
  let propSources: THREE.Mesh[] | undefined;
  let propTier: HeroAssetTier | null = null;
  let propRequest = 0;

  /** The prop in the way of a walker, if it is drawn. What is hidden, by itself or with all that it belongs to, stops nobody. */
  function propAt(x: number, z: number, feet: number, girth: number): StreetSolid | null {
    for (const solid of solids) {
      const { lod, toProp, long, deep, high } = solid;
      const at = scratchPos.set(x, feet, z).applyMatrix4(toProp);
      if (at.y >= high || at.y < -HEADROOM) continue;
      if (Math.hypot(Math.max(0, Math.abs(at.x) - long), Math.max(0, Math.abs(at.z) - deep)) >= girth) continue;
      let shown: THREE.Object3D | null = lod;
      while (shown?.visible) shown = shown.parent;
      if (!shown) return solid;
    }
    return null;
  }
  streetSolids.add(propAt);

  function liftProps() {
    for (const lod of restLods) lod.removeFromParent();
    restLods.length = solids.length = 0;
  }

  function dropProps() {
    propRequest++;
    liftProps();
    propSources = undefined;
    propMaterial?.dispose();
    propMaterial = undefined;
    propAssets?.releaseAll();
    propTier = null;
  }

  async function showProps(tier: HeroAssetTier) {
    const request = propRequest;
    const { createHeroAssetScope } = await import('../engine/assetLibrary');
    if (request !== propRequest) return;
    propAssets ??= createHeroAssetScope();
    const model = await propAssets.load(STREET_PROPS, tier);
    if (request !== propRequest) return;
    propSources = PROPS.map(({ node }) => model.getObjectByName(node) as THREE.Mesh);
    propMaterial = (propSources[0]!.material as THREE.MeshStandardMaterial).clone();
    propMaterial.defines = { ...propMaterial.defines, TB_NO_POINT_LIGHTS: '' };
    placeProps();
  }

  /** The city is built, and the roads of today come and go, while the ground still changes. So this runs again after each change. */
  function placeProps() {
    liftProps();
    if (!propSources) return;
    for (const { parent, spots: seat } of rests) {
      const spots = seat();
      if (!spots) continue;
      const lod = new THREE.LOD();
      lod.name = 'street-props';
      lod.position.setFromMatrixPosition(spots[1]!);
      const near = new THREE.Group();
      spots.forEach((spot, i) => {
        // The library owns the geometry. The matrix of the node undoes the packing of its positions.
        const { name, geometry, matrix } = propSources![i]!;
        const mesh = new THREE.Mesh(geometry, propMaterial);
        mesh.name = name;
        mesh.matrixAutoUpdate = false;
        mesh.matrix.multiplyMatrices(spot, matrix);
        mesh.matrix.elements[12] -= lod.position.x;
        mesh.matrix.elements[13] -= lod.position.y;
        mesh.matrix.elements[14] -= lod.position.z;
        near.add(mesh);
        solids.push({ lod, toProp: spot.clone().invert(), ...PROPS[i]! });
      });
      lod.addLevel(near, 0);
      lod.addLevel(new THREE.Group(), PROPS_REACH);
      restLods.push(lod);
      parent.add(lod);
    }
  }
  const unsubscribeGrade = onTerrainGradeChange(placeProps);

  // The sculpted walkers.
  const sculpted: SculptedWalker[] = [];
  let people: { manager: HeroHumanManager; heroHumanPose: () => HeroHumanPose; listAgain: (part: THREE.Object3D) => void } | undefined;
  let peopleAsked = false;
  const eye = new THREE.Vector3();
  /** Updates since the camera was last seen. */
  let unseen = UNSEEN;
  let changedAt = -Infinity;
  let listing = false;
  /** A camera that draws a cube of the surroundings is not the eye of the viewer. */
  const noteEye = (_: unknown, __: unknown, camera: THREE.Camera): void => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera || camera.parent?.type === 'CubeCamera') return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    unseen = 0;
  };

  function askPeople() {
    if (peopleAsked) return;
    peopleAsked = true;
    Promise.all([import('./sculptedHumanLoader'), import('./humanFigures')]).then(([sculpts, { applySafeClothTint }]) => {
      if (disposed) return;
      const { listAgain, heroHumanPose } = sculpts;
      const manager = sculpts.createSculptedHeroHumanManager({
        tintCloth: applySafeClothTint,
        // The engine has listed what is in the street. Whoever comes or goes changes that list, and the shadows.
        onSwap: () => {
          if (listing) return;
          listing = true;
          queueMicrotask(() => { listing = false; if (!disposed) listAgain(group); });
        },
      });
      people = { manager, listAgain, heroHumanPose };
    }).catch(() => { peopleAsked = false; });
  }

  function sendHome(one: SculptedWalker) {
    one.leave?.();
    one.leave = one.slot = null;
    one.on = one.root.visible = false;
  }

  function sculpt(one: SculptedWalker, slot: InstancedWalkerSlot, { manager, heroHumanPose }: NonNullable<typeof people>) {
    const { w, archetype, coat, carries, leftArmIdx } = slot;
    const { root } = one;
    const woman = archetype === 'woman';
    const modern = !w.plan;
    const ofOld = era === 'bayis_rishon';
    const shoes = SHOES[(leftArmIdx >> 1) % SHOES.length]!;
    const pose = heroHumanPose();
    if (carries === 'basket') {
      pose.left.set(0.37, 0.93, 0.27);
      pose.leftPalm = 'down';
    } else if (carries === 'bundle') {
      pose.right.set(-0.33, 0.95, 0.13);
      pose.rightPalm = 'down';
    }
    one.slot = slot;
    const { inStep, ...feet } = footing(w, root, woman ? 1.04 : 1, woman);
    one.inStep = inStep;
    one.leave = manager.register({
      root, scale: woman ? 1.04 : 1, pose,
      ...(modern
        ? { asset: woman ? 'hero_shlishi_woman_sculpt' : 'hero_shlishi_man_sculpt', cloth: coat, shoes: MODERN_SHOES[woman ? 'woman' : 'man'], ...(woman ? { scarf: TICHELS[(leftArmIdx >> 3) % TICHELS.length]! } : {}) }
        // His tunic and her simlah are what one sees most of, so they have the colour of the simple walker.
        : ofOld ? (woman
          ? { asset: 'hero_biblical_woman_sculpt', cloth: new THREE.Color(coat).multiplyScalar(0.62).getHex(), mantle: coat, scarf: VEILS[(leftArmIdx >> 3) % VEILS.length]!, shoes }
          : { asset: 'hero_biblical_man_sculpt', mantle: coat, sash: SASHES[(leftArmIdx >> 1) % SASHES.length]!, scarf: linen, shoes })
          : { asset: woman ? 'hero_pilgrim_woman_sculpt' : 'hero_pilgrim_man_sculpt', cloth: coat, mantle: woman ? new THREE.Color(coat).multiplyScalar(0.62).getHex() : linen, shoes }),
      ...feet,
    });
  }

  /**
   * Has a sculpt go by the footfalls of the walker for whom it stands: `size` is that of the sculpt in the metres of its root. It begins anywhere in its
   * stride, so it needs a step or two until it is `inStep`. In Bayis Shlishi there are no treads: each foot finds the ground that is drawn below it.
   */
  function footing(w: InstancedWalkerSlot['w'], root: THREE.Group, size: number, gown: boolean): Pick<HeroHumanTarget, 'ground' | 'stride' | 'hem'> & { inStep: () => boolean } {
    const { plan } = w;
    if (!plan) {
      const ground = (x: number, z: number): number => {
        const all = root.scale.y * size;
        const [s, c] = [Math.sin(w.yaw) * all, Math.cos(w.yaw) * all];
        return (modernGroundAt(w.x + x * c + z * s, w.z - x * s + z * c, w.yaw, UNDER_FOOT) - root.position.y) / all;
      };
      // The dress hangs down to the ground and needs its hem level over it. A suit has none.
      return { inStep: () => true, ground, ...(gown ? { hem: ground } : {}) };
    }
    const usual = 2 * plan.step;
    let stride = usual;
    const feet = [{ at: NaN, stands: true, rest: 0 }, { at: NaN, stands: true, rest: 0 }];
    let last = -1;
    let top = 0;
    /** Which foot goes by the footfalls of the left one: 0 is the left. The first foot that comes down decides it, as the sculpt may begin with either. */
    let first: 0 | 1 | null = null;
    const ofPlan = (foot: number): 0 | 1 => (foot === (first ?? 0) ? 0 : 1);
    let inStep = false;
    return {
      inStep: () => inStep,
      hem: (_, z) => {
        const all = root.scale.y * size;
        const at = w.way + z * all;
        // In the First House no hem goes into a tread. The tunic of the man ends above his ankles, so it comes near one only where the way is steepest.
        const y = era !== 'bayis_rishon' ? plan.level(at) : gown ? plan.levelOver(at) : Math.max(plan.level(at), plan.levelOver(at) - 0.11 * all);
        return (y - root.position.y) / all;
      },
      stride: () => stride / (root.scale.y * size),
      // The gait asks for one foot after the other, first about the middle of the foot. The whole foot has the height of that place, so it stays level.
      ground: (x, z) => {
        const foot = x > 0 ? 0 : 1;
        const all = root.scale.y * size;
        if (foot !== last) {
          last = foot;
          const at = w.way + z * all;
          const one = feet[foot]!;
          // When he is first asked he stands still, and that is no footfall yet.
          if (Number.isNaN(one.at)) one.rest = z * all;
          const stands = Number.isNaN(one.at) || Math.abs(at - one.at) < 0.0015;
          // As it comes down, the length of the next step is chosen so that the other foot comes down on its footfall. The other one lands half a stride
          // after this one, and 0.32 of a stride before the body. This foot may have been down for a frame or two, which its place shows. And when the
          // stride becomes longer the gait makes up for what it is behind.
          if (stands && !one.stands) {
            first ??= Math.abs(plan.nearest(0, at) - at) < Math.abs(plan.nearest(1, at) - at) ? foot : foot ? 0 : 1;
            const next = plan.nearest(ofPlan(foot) ? 0 : 1, at + usual / 2) - at;
            const ahead = z * all - one.rest;
            inStep ||= Math.abs(plan.nearest(ofPlan(foot), at) - at) < 0.02;
            // Nobody sees his steps before he is in step.
            stride = THREE.MathUtils.clamp(2 * next > stride ? 2 * next : (next + ahead) / (0.5 + ahead / stride), (inStep ? 0.8 : 0.65) * usual, (inStep ? 1.1 : 1.2) * usual);
          }
          one.at = at;
          one.stands = stands;
          top = plan.top(ofPlan(foot), at, w.way);
        }
        return (top - root.position.y) / all;
      },
    };
  }

  /** Choose who is sculpted now. At most one person comes or goes at a time, but whoever is too far away or too many goes at once. */
  function chooseSculpted(time: number, dt: number) {
    const most = SCULPTED_WALKERS[textureQuality()] ?? 0;
    unseen++;
    const away = (slot: InstancedWalkerSlot): number => Math.hypot(slot.w.x - eye.x, slot.w.y - eye.y, slot.w.z - eye.z);
    const isOnCliff = ({ w }: InstancedWalkerSlot): boolean => w.plan ? w.plan.isSteep(w.way, era === 'bayis_rishon' ? STEP.ofOld : STEP.high)
      : isAtKerb(w.x, w.z, w.yaw) || [-0.8, 0.8].some((far) => Math.abs(modernGroundAt(w.x + far * Math.sin(w.yaw), w.z + far * Math.cos(w.yaw), w.yaw, UNDER_FOOT) - w.evenHeight()) > WALL);
    // A child has no sculpt, and neither has the golden kaftan of Yerushalayim, which is no suit.
    const hasSculpt = ({ archetype, coat }: InstancedWalkerSlot): boolean => archetype !== 'child' && coat !== YERUSHALMI_GOLD;
    let count = 0;
    let farthest: SculptedWalker | null = null;
    for (const one of sculpted) {
      if (!one.slot) continue;
      if (!most || unseen > UNSEEN || away(one.slot) > SCULPTED_KEEP || one.slot.w.fade < 0.98 || isOnCliff(one.slot)) { sendHome(one); continue; }
      count++;
      if (!farthest || away(one.slot) > away(farthest.slot!)) farthest = one;
    }
    // The quality can drop while more of them are here than it allows.
    for (; count > most; count--) {
      sendHome(farthest!);
      farthest = null;
      for (const one of sculpted) if (one.slot && (!farthest || away(one.slot) > away(farthest.slot!))) farthest = one;
    }
    if (people) {
      // Once everyone is far away nobody needs the models, so they leave the memory. Whoever comes near asks for them again.
      const needed = most > 0 && unseen <= FORGOTTEN && walkerSlots.some((slot) => hasSculpt(slot) && away(slot) <= SCULPTED_KEEP);
      people.manager.setQuality(needed ? textureQuality() : 'low');
    }
    if (most && unseen <= UNSEEN && Math.abs(time - changedAt) >= SCULPTED_PACE) {
      let next: InstancedWalkerSlot | null = null;
      for (const slot of walkerSlots) {
        if (!hasSculpt(slot) || slot.w.fade < 1 || away(slot) > SCULPTED_REACH || isOnCliff(slot) || sculpted.some((one) => one.slot === slot)) continue;
        if (!next || away(slot) < away(next)) next = slot;
      }
      if (next && !people) askPeople();
      else if (next && people) {
        const free = count < most ? sculpted.find((one) => !one.slot) : undefined;
        if (free) { sculpt(free, next, people); changedAt = time; }
        else if (farthest && away(farthest.slot!) > away(next) + 3) { sendHome(farthest); changedAt = time; }
      }
    }
    if (!people) return;
    for (const one of sculpted) {
      if (!one.slot) continue;
      const { w } = one.slot;
      one.root.position.set(w.x, w.evenHeight(), w.z);
      one.root.rotation.y = w.yaw;
      one.root.scale.setScalar(w.size);
      one.root.updateMatrix();
      one.root.visible = people.manager.isRigged(one.root);
      one.on = one.root.visible && one.inStep();
      for (const part of one.root.children) part.visible = one.on;
      // What he carries goes with him.
      if (one.on) w.frame.elements[13] = one.root.position.y;
    }
    people.manager.update(time, dt);
  }

  /** Follow the quality that is set now, and the era. A hidden street frees what it no longer needs, but loads nothing. */
  function syncProps() {
    const quality = textureQuality();
    const tier = !rests.length ? null : quality === 'ultra' ? 'hd' : quality === 'high' ? 'lite' : null;
    if (tier === propTier) return;
    if (propTier) dropProps();
    if (!tier || !group.visible) return;
    propTier = tier;
    // Without the model the street is as it was. The next change of quality or era asks again.
    showProps(tier).catch(() => {});
  }

  function clear() {
    rests.length = 0;
    dropProps();
    for (const one of sculpted) sendHome(one);
    sculpted.length = 0;
    // Nobody needs the models now. The next street asks again.
    people?.manager.setQuality('low');
    for (const { mesh } of batches) mesh.dispose();
    for (const mesh of walkerInstMeshes) mesh.dispose();
    for (const g of staticGeos) g.dispose();
    for (const g of walkerGeos) g.dispose();
    group.clear();
    bathGroups.clear();
    visibleBaths = undefined;
    batches.length = staticGeos.length = walkerGeos.length = walkers.length = walkerSlots.length = walkerInstMeshes.length = persons.length = 0;
    walkerBodyMeshes.clear();
    walkerArmMesh = null;
    walkerLegMesh = null;
  }

  function upload({ mesh, parts }: Batch) {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      mesh.setMatrixAt(i, scratch.multiplyMatrices(p.frame, p.local));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function limbAt(out: THREE.Matrix4, baseFrame: THREE.Matrix4, px: number, py: number, pz: number, swingX: number): THREE.Matrix4 {
    scratchEuler.set(swingX, 0, 0);
    scratchQuat.setFromEuler(scratchEuler);
    scratchPos.set(px, py, pz);
    scratchLocal.compose(scratchPos, scratchQuat, scratchScale);
    return out.multiplyMatrices(baseFrame, scratchLocal);
  }
  function writeLimb(mesh: THREE.InstancedMesh, idx: number, baseFrame: THREE.Matrix4, px: number, py: number, pz: number, swingX: number) {
    mesh.setMatrixAt(idx, limbAt(scratch, baseFrame, px, py, pz, swingX));
  }

  /**
   * The legs of a simple walker in Bayis Shlishi, where the ground has no treads: each sole lies on the highest place of the drawn ground below its outline,
   * and its leg slides in his coat. He himself goes up or down only when a leg cannot slide so far. At the side of the road, a wall of a metre, he stands on
   * the higher foot and is down as soon as that one has left the road. A foot that comes down beside an edge stays above it until its ankle is past it, too.
   */
  function standOnGround({ w, archetype, leftLegIdx, rightLegIdx }: InstancedWalkerSlot) {
    const size = w.size * Math.max(w.fade, 1e-3);
    const road = modernPerimeter(false);
    const station = road.nearest(w.x, w.z, 6) ? stationNear(road, w.x, w.z) : -1;
    for (const foot of [0, 1] as const) {
      const leg = limbAt(legAt[foot], w.bodyFrame, foot ? -LEG.side : LEG.side, LEG.hip, 0, -LEG.swing * treadAt(w.steps + foot / 2).forward);
      let rise = -Infinity;
      for (const place of station < 0 ? footPlaces.sole : footPlaces.shoe) {
        const { x, y, z } = scratchPos.copy(place).applyMatrix4(leg);
        const onRoad = station < 0 ? -Infinity : drawnRoadAt(road, station, x, z);
        rise = Math.max(rise, (onRoad > -Infinity ? onRoad : drawnTerrainHeightAt(x, z)) - y);
      }
      legRise[foot] = rise;
    }
    const up = SLIDES.up * size;
    const down = (archetype === 'woman' || archetype === 'elder' ? SLIDES.long : SLIDES.jacket) * size;
    const [low, high] = [Math.min(...legRise), Math.max(...legRise)];
    const body = THREE.MathUtils.clamp(0, high - up, (high - low <= up + down ? low : high) + down);
    // What he carries hangs on his frame.
    w.bodyFrame.elements[13]! += body;
    w.frame.elements[13]! += body;
    for (const foot of [0, 1] as const) {
      legAt[foot].elements[13]! += Math.max(legRise[foot], body - down);
      walkerLegMesh?.setMatrixAt(foot ? rightLegIdx : leftLegIdx, legAt[foot]);
    }
  }

  /** Lifts the robe of a simple walker of the First House over the stairs. What he carries goes with it. */
  function liftRobe({ w, archetype }: InstancedWalkerSlot) {
    const rise = w.robeRise(HEM[archetype === 'woman' ? 'gown' : 'robe']);
    w.bodyFrame.elements[13]! += rise;
    w.frame.elements[13]! += rise;
  }

  /** The arms and the feet of a simple walker on the stairs. Each shoe lies on its tread, on the heel in front of him and on the toes behind him. */
  function stepOut({ w, archetype, leftArmIdx, rightArmIdx, leftLegIdx, rightLegIdx }: InstancedWalkerSlot, body: THREE.Matrix4) {
    const size = w.size * Math.max(w.fade, 1e-3);
    const ofOld = era === 'bayis_rishon';
    for (const foot of [0, 1] as const) {
      const hem = w.frame.elements[13]! + HEM[archetype === 'woman' ? 'gown' : 'robe'] * size;
      if (ofOld) w.footOfOld(foot, hem, scratchFoot); else w.footAt(foot, hem, scratchFoot);
      const leg = foot ? rightLegIdx : leftLegIdx;
      const side = foot ? -1 : 1;
      const turn = -Math.asin(THREE.MathUtils.clamp(scratchFoot.ahead / size / LEG.hip, -0.9, 0.9));
      const low = LEG.hip * Math.cos(turn) + Math.max(SHOE_ENDS[0] * Math.sin(turn), SHOE_ENDS[1] * Math.sin(turn));
      // Nothing is seen of a foot that is wholly in the robe.
      if (!ofOld && scratchFoot.y > hem) walkerLegMesh?.setMatrixAt(leg, NOBODY);
      else if (walkerLegMesh) writeLimb(walkerLegMesh, leg, w.frame, side * LEG.side, (scratchFoot.y - w.frame.elements[13]!) / size + low, 0, turn);
      // An arm swings with the foot of the other side.
      if (walkerArmMesh) writeLimb(walkerArmMesh, foot ? leftArmIdx : rightArmIdx, body, -side * 0.22, 1.38, 0, -THREE.MathUtils.clamp(scratchFoot.ahead / size, -0.3, 0.3) * 1.1);
    }
  }

  let lastTime = 0;
  function update(time: number) {
    syncProps();
    // Like JerusalemCity.templeScale, follow the Temple sibling about the
    // Even HaShtiyah pivot. Keep bodies and benches in real-world metres.
    if (group.visible && bathGroups.size) {
      let root: THREE.Object3D = group;
      while (root.parent) root = root.parent;
      let scale = 1;
      for (const child of root.children) {
        const k = child.scale.x;
        if (bathGroups.has(k) && k !== 1 && child.scale.y === k && child.scale.z === k
          && Math.abs(child.position.x - SCALE_PIVOT_METERS[0] * (1 - k)) < 1e-6) {
          scale = k;
          break;
        }
      }
      const next = bathGroups.get(scale)!;
      if (next !== visibleBaths) {
        if (visibleBaths) visibleBaths.visible = false;
        visibleBaths = next;
        next.visible = true;
      }
    }
    if (!group.visible || !shown) {
      for (const one of sculpted) if (one.slot) sendHome(one);
      people?.manager.setQuality('low');
      return;
    }
    for (let i = 0; i < walkers.length; i++) walkers[i]!.move(time);
    chooseSculpted(time, Math.max(0, time - lastTime));
    lastTime = time;
    for (let i = 0; i < walkerSlots.length; i++) {
      const s = walkerSlots[i]!;
      const bodyMesh = walkerBodyMeshes.get(s.archetype);
      if (sculpted.some((one) => one.on && one.slot === s)) {
        bodyMesh?.setMatrixAt(s.bodyIdx, NOBODY);
        for (const at of [s.leftArmIdx, s.rightArmIdx]) walkerArmMesh?.setMatrixAt(at, NOBODY);
        for (const at of [s.leftLegIdx, s.rightLegIdx]) walkerLegMesh?.setMatrixAt(at, NOBODY);
        continue;
      }
      const base = s.w.bodyFrame;
      if (!s.w.plan) standOnGround(s);
      else if (era === 'bayis_rishon') liftRobe(s);
      if (bodyMesh) bodyMesh.setMatrixAt(s.bodyIdx, base);
      if (s.w.plan) stepOut(s, base);
      // An arm swings with the foot of the other side.
      else if (walkerArmMesh) {
        writeLimb(walkerArmMesh, s.leftArmIdx, base, 0.22, 1.38, 0, -treadAt(s.w.steps + 0.5).forward * 0.34);
        writeLimb(walkerArmMesh, s.rightArmIdx, base, -0.22, 1.38, 0, -treadAt(s.w.steps).forward * 0.34);
      }
    }
    for (const mesh of walkerInstMeshes) mesh.instanceMatrix.needsUpdate = true;
    for (const batch of batches) if (batch.mesh.instanceMatrix.usage === THREE.DynamicDrawUsage) upload(batch);
  }

  function addStaticPerson(targetList: THREE.BufferGeometry[], frameMat: THREE.Matrix4, i: number, modern: boolean, barefoot: boolean, seated: boolean) {
    const dress = !seated && i % 4 === 1;
    const styleIdx = i % 9;
    const coat = modern
      ? (dress ? MODERN_WOMEN[(i >> 2) % MODERN_WOMEN.length]! : styleIdx === 6 ? YERUSHALMI_GOLD : MODERN_SUITS[i % MODERN_SUITS.length]!)
      : ANCIENT_COATS[i % ANCIENT_COATS.length]!;
    const skinHex = SKIN_PALETTE[i % SKIN_PALETTE.length]!;
    const hairHex = HAIR_PALETTE[(i * 3) % HAIR_PALETTE.length]!;
    const torso = buildSculptedTorsoHead(coat, skinHex, hairHex, {
      modern, dress, seated, child: false, hatKind: styleIdx % 5,
    });
    const waist = seated ? 0.50 : 0.88;
    const armGeo = buildSculptedArm(modern && !dress && styleIdx === 1 ? wool : coat, skinHex);
    const lArm = armGeo.clone();
    lArm.rotateX(seated ? -0.55 : -0.14);
    lArm.translate(0.22, waist + 0.50, 0);
    const rArm = armGeo.clone();
    rArm.rotateX(seated ? -0.55 : -0.14);
    rArm.translate(-0.22, waist + 0.50, 0);
    armGeo.dispose();

    // Women always wear opaque dark modest stockings & closed footwear in the city (never bare skin legs).
    const footHex = dress ? (modern ? 0x241d18 : 0x4a3525) : barefoot ? skinHex : 0x3b2a1e;
    const legHex = dress ? (modern ? 0x242022 : 0x3a3028) : modern ? ink : skinHex;
    const legGeo = buildSculptedLeg(legHex, footHex);
    const lLeg = legGeo.clone();
    if (seated) { lLeg.rotateX(-1.35); lLeg.translate(0.095, waist, 0.04); }
    else lLeg.translate(0.095, waist, 0);
    const rLeg = legGeo.clone();
    if (seated) { rLeg.rotateX(-1.35); rLeg.translate(-0.095, waist, 0.04); }
    else rLeg.translate(-0.095, waist, 0);
    legGeo.dispose();

    for (const part of [torso, lArm, rArm, lLeg, rLeg]) {
      const ni = part.index ? part.toNonIndexed() : part;
      if (ni !== part) part.dispose();
      ni.deleteAttribute('aDye');
      if (!ni.getAttribute('uv')) ni.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ni.getAttribute('position').count * 2), 2));
      ni.applyMatrix4(frameMat);
      targetList.push(ni);
    }
  }

  function build(road: PilgrimTread[]) {
    const modern = era === 'bayis_shlishi';
    const rishon = era === 'bayis_rishon';
    /** In the First House and in the days of Ezra there are only the road and those who walk on it. All of them go up. */
    const plain = rishon || era === 'bayis_sheni_ezra';
    const parts: Part[][] = shapes.map(() => []);
    const staticPeopleGeos: THREE.BufferGeometry[] = [];
    let frame = new THREE.Matrix4();
    let carried = false;
    const shape = (index: number) => (color: number, x: number, y: number, z: number,
      width: number, height: number, depth: number) => {
      const local = new THREE.Matrix4().makeScale(width, height, depth).setPosition(x, y, z);
      parts[index].push({ frame, local, color, carried });
    };
    const box = shape(0), drum = shape(1), oval = shape(2);
    function flush(name: string, moving = false, maxDistance = 0, parent = group) {
      const created: THREE.Object3D[] = [];
      if (!moving) {
        // Two meshes, so that the people can go while the stalls and the benches stay.
        const standing = staticPeopleGeos.splice(0);
        const things: THREE.BufferGeometry[] = [];
        const tmpColor = new THREE.Color();
        parts.forEach((list, index) => {
          if (!list.length) return;
          const base = staticShapes[index]!;
          for (const p of list) {
            const g = base.clone();
            g.applyMatrix4(scratch.multiplyMatrices(p.frame, p.local));
            tmpColor.setHex(p.color);
            const vCount = g.getAttribute('position').count;
            const cols = new Float32Array(vCount * 3);
            for (let v = 0; v < vCount; v++) {
              cols[v * 3] = tmpColor.r;
              cols[v * 3 + 1] = tmpColor.g;
              cols[v * 3 + 2] = tmpColor.b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
            if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vCount * 2), 2));
            (p.carried ? standing : things).push(g);
          }
          parts[index] = [];
        });
        for (const list of [things, standing]) {
          const merged = list.length ? mergeGeometries(list, false) : null;
          for (const p of list) p.dispose();
          if (!merged) continue;
          merged.computeBoundingBox();
          merged.computeBoundingSphere();
          staticGeos.push(merged);
          const mesh = new THREE.Mesh(merged, staticMaterial);
          mesh.name = `${name}-${list === standing ? 'people' : 'merged'}`;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          created.push(mesh);
          if (list === standing) persons.push(mesh);
        }
      } else {
        parts.forEach((list, index) => {
          if (!list.length) return;
          const mesh = new THREE.InstancedMesh(shapes[index], material, list.length);
          mesh.name = name + '-' + index;
          const batch = { mesh, parts: list };
          const color = new THREE.Color();
          list.forEach((p, i) => mesh.setColorAt(i, color.setHex(p.color)));
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-95, -58, 545), 385);
          batches.push(batch);
          created.push(mesh);
          persons.push(mesh);
          parts[index] = [];
        });
      }
      if (maxDistance > 0 && created.length) {
        const bounds = new THREE.Box3();
        for (const obj of created) {
          if (obj instanceof THREE.InstancedMesh) {
            obj.computeBoundingBox();
            if (obj.boundingBox) bounds.union(obj.boundingBox);
          } else if (obj instanceof THREE.Mesh && obj.geometry.boundingBox) {
            bounds.union(obj.geometry.boundingBox);
          }
        }
        const center = bounds.getCenter(new THREE.Vector3());
        const lod = new THREE.LOD();
        lod.name = name + '-lod';
        lod.position.copy(center);
        const near = new THREE.Group();
        near.name = name + '-near';
        for (const obj of created) {
          obj.position.set(-center.x, -center.y, -center.z);
          near.add(obj);
        }
        const far = new THREE.Group();
        far.name = name + '-far-hidden';
        lod.addLevel(near, 0);
        lod.addLevel(far, maxDistance);
        group.add(lod);
      } else {
        for (const obj of created) parent.add(obj);
      }
    }

    function basket(x: number, y: number, z: number) {
      drum(reed, x, y + 0.12, z, 0.38, 0.24, 0.38);
      for (let j = 0; j < 4; j++) drum(cedar, x, y + 0.035 + j * 0.065, z, 0.395, 0.015, 0.395);
      for (let j = 0; j < 6; j++) oval(j % 2 ? 0xa22f29 : 0x829344,
        x + 0.113 * Math.sin(j), y + 0.253, z + 0.113 * Math.cos(j), 0.115, 0.12, 0.115);
    }

    const pendingWalkers: { w: ReturnType<typeof walker>; archetype: WalkerArchetype; coat: number; legHex: number; sleeveHex: number; carries: InstancedWalkerSlot['carries'] }[] = [];
    function queueWalker(w: ReturnType<typeof walker>, idx: number, child: boolean, groupStyle: number, carries: InstancedWalkerSlot['carries'] = null) {
      const dress = !child && idx % 4 === 1;
      const elder = !child && !dress && idx % 5 === 2;
      const archetype: WalkerArchetype = child ? 'child' : dress ? 'woman' : elder ? 'elder' : 'man';
      const coat = modern
        ? (dress ? MODERN_WOMEN[(idx >> 2) % MODERN_WOMEN.length]! : groupStyle === 6 ? YERUSHALMI_GOLD : MODERN_SUITS[(groupStyle + idx) % MODERN_SUITS.length]!)
        : ANCIENT_COATS[(groupStyle + idx) % ANCIENT_COATS.length]!;
      const sleeveHex = modern && !dress && groupStyle === 1 ? wool : coat;
      // Women always wear opaque dark modest tights/stockings beneath floor-length dresses (never bare skin legs).
      // In the robes of the Second Temple the leg is wrapped in the cloth of the robe (`buildRobedLeg`).
      const legHex = !modern ? coat : dress ? 0x242022 : ink;
      pendingWalkers.push({ w, archetype, coat, legHex, sleeveHex, carries });
    }

    // Bikkurim 3:2–4. Walk in small family groups with coherent community styles, children & GPU-instanced articulated stride (<= 6 draw calls).
    const run = road.reduce((sum, t) => sum + t.len, 0) - 6;
    for (let i = 0; i < 28; i++) {
      const party = Math.floor(i / 4);
      const partySpeed = 0.70 + (party % 5) * 0.055;
      // On the narrow lanes beside those who stand on the Ophel road no family can pass another one.
      const pace = rishon ? 0.76 : partySpeed;
      const lane = rishon ? OPHEL_LANES[i % 4]! : plain ? (i % 4 - 1.5) * 1.12 : -3.32 + (i % 4) * 0.89;
      const offset = party * run / 7 + [1, 2.7, 0, 1.8][i % 4];
      const child = i % 7 === 3;
      const size = child ? 0.68 : 0.94 + (i % 5) * 0.032;
      const w = walker(road, lane, offset, plain, size, pace, modern ? 'person' : undefined, modern ? undefined : STEP.long, plain ? [] : roads.spur);
      walkers.push(w);
      queueWalker(w, i, child, party % 9, i % 3 === 0 ? 'basket' : i % 3 === 1 ? 'bundle' : null);
      frame = w.frame;
      if (i % 3 === 0) basket(0.404, 0.66, 0.127);
      if (i % 3 === 1) {
        oval(linen, -0.343, 0.76, 0.084, 0.31, 0.31, 0.43);
        drum(cedar, -0.343, 0.882, 0.084, 0.19, 0.032, 0.19);
      }
      if (i % 4 === 2) {
        const lamb = walker(road, lane, offset + 1.16, plain, 1, pace, modern ? 'lamb' : undefined);
        walkers.push(lamb);
        frame = lamb.frame;
        oval(wool, 0, 0.425, 0, 0.4, 0.426, 0.71);
        oval(linen, 0, 0.587, 0.335, 0.25, 0.283, 0.3);
        oval(ink, 0, 0.55, 0.475, 0.097, 0.061, 0.044);
        for (const s of [-1, 1]) {
          oval(linen, s * 0.14, 0.63, 0.32, 0.159, 0.074, 0.093);
          for (const z of [-0.19, 0.19]) drum(linen, s * 0.1, 0.17, z, 0.066, 0.34, 0.066);
        }
      }
    }
    if (!plain) {
      const spur = roads.spur.filter(t => t.mx > -136 && t.mx < -68);
      if (spur.length) for (let i = 0; i < 4; i++) {
        const w = walker(spur, i % 2 ? 0.89 : -0.89, 2 + i * 14, false, 0.98 + (i % 2) * 0.04, 0.76 + (i % 2) * 0.08, modern ? 'person' : undefined, modern ? undefined : STEP.long);
        walkers.push(w);
        queueWalker(w, 28 + i, false, i % 4);
      }
    }
    if (pendingWalkers.length) {
      const boundSphere = new THREE.Sphere(new THREE.Vector3(-95, -58, 545), 385);
      const tmpColor = new THREE.Color();
      const byArchetype: Record<WalkerArchetype, typeof pendingWalkers> = { man: [], woman: [], child: [], elder: [] };
      for (const pw of pendingWalkers) byArchetype[pw.archetype].push(pw);
      const makeArchetypeGeo = (arch: WalkerArchetype): THREE.BufferGeometry =>
        buildSculptedTorsoHead(0xffffff, 0xc99672, arch === 'elder' ? 0xd4cfc4 : 0x3b2618, {
          modern,
          dress: arch === 'woman',
          seated: false,
          child: arch === 'child',
          hatKind: arch === 'elder' ? 2 : arch === 'child' ? 1 : 0,
          tzitzis: true,
          walks: !modern,
          mantle: !rishon,
        });
      for (const arch of ['man', 'woman', 'child', 'elder'] as const) {
        const list = byArchetype[arch];
        if (!list.length) continue;
        const geo = makeArchetypeGeo(arch);
        walkerGeos.push(geo);
        const mesh = new THREE.InstancedMesh(geo, walkerMaterial, list.length);
        mesh.name = `aliyah-laregel-${arch}`;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.boundingSphere = boundSphere.clone();
        walkerBodyMeshes.set(arch, mesh);
        walkerInstMeshes.push(mesh);
        persons.push(mesh);
        group.add(mesh);
      }
      const armGeo = buildSculptedArm(0xffffff, 0xc99672, true);
      const legGeo = modern ? buildSculptedLeg(0xffffff, 0x3a281d, true) : buildRobedLeg(0x3a281d, rishon ? -0.22 : undefined);
      walkerGeos.push(armGeo, legGeo);
      const corners = legGeo.getAttribute('position');
      const low = Array.from({ length: corners.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(corners, k)).filter(({ y }) => y < 0.12 - LEG.hip);
      footPlaces.shoe = low;
      footPlaces.sole = low.filter(({ y }) => y < 0.001 - LEG.hip);
      const armInst = new THREE.InstancedMesh(armGeo, walkerMaterial, pendingWalkers.length * 2);
      armInst.name = 'aliyah-laregel-arms';
      armInst.castShadow = armInst.receiveShadow = false;
      armInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      armInst.boundingSphere = boundSphere.clone();
      const legInst = new THREE.InstancedMesh(legGeo, walkerMaterial, pendingWalkers.length * 2);
      legInst.name = 'aliyah-laregel-legs';
      legInst.castShadow = legInst.receiveShadow = false;
      legInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      legInst.boundingSphere = boundSphere.clone();
      walkerArmMesh = armInst;
      walkerLegMesh = legInst;
      walkerInstMeshes.push(armInst, legInst);
      persons.push(armInst, legInst);
      group.add(armInst, legInst);
      legInst.onBeforeRender = noteEye;
      for (let i = 0; i < Math.max(...Object.values(SCULPTED_WALKERS)); i++) {
        const root = new THREE.Group();
        root.name = `aliyah-laregel-sculpted-${i + 1}`;
        root.visible = false;
        group.add(root);
        sculpted.push({ root, slot: null, leave: null, inStep: () => false, on: false });
      }

      const archCounters: Record<WalkerArchetype, number> = { man: 0, woman: 0, child: 0, elder: 0 };
      pendingWalkers.forEach((pw, i) => {
        const bodyIdx = archCounters[pw.archetype]++;
        walkerBodyMeshes.get(pw.archetype)!.setColorAt(bodyIdx, tmpColor.setHex(pw.coat));
        armInst.setColorAt(i * 2, tmpColor.setHex(pw.sleeveHex));
        armInst.setColorAt(i * 2 + 1, tmpColor.setHex(pw.sleeveHex));
        legInst.setColorAt(i * 2, tmpColor.setHex(pw.legHex));
        legInst.setColorAt(i * 2 + 1, tmpColor.setHex(pw.legHex));
        walkerSlots.push({
          w: pw.w,
          archetype: pw.archetype,
          bodyIdx,
          leftArmIdx: i * 2,
          rightArmIdx: i * 2 + 1,
          leftLegIdx: i * 2,
          rightLegIdx: i * 2 + 1,
          coat: pw.coat,
          carries: pw.carries,
        });
      });
      for (const m of walkerInstMeshes) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    flush('aliyah-laregel', true);
    if (plain) return;

    const { southMid, southYaw, westLowerYaw } = HERODIAN_WALLS_AMOS;
    const west = westLowerYaw + Math.PI;
    const { doubleGate, tripleGate, robinson } = HERODIAN_AMOS;
    function bench() {
      for (const x of [-0.5, 0.5]) box(stone, x, 0.18, 0, 0.17, 0.36, 0.36);
      box(stone, 0, 0.4, 0, 1.39, 0.1, 0.4);
      box(linen, 0.18, 0.47, 0, 0.48, 0.04, 0.43);
      box(linen, 0.18, 0.33, 0.215, 0.48, 0.29, 0.038);
      box(0x58677d, 0.18, 0.23, 0.236, 0.48, 0.018, 0.01);
    }

    if (modern) {
      [-50, -33, -16, 4, 20, 32].forEach((x, i) => {
        frame = place(x, -46.2, 289.35);
        bench();
        for (const side of [-1, 1]) {
          const step = side < 0 ? 0 : 1;
          frame = place(x + side * 1.48, -46.2 + 0.55 - 0.28 - step * 0.2,
            290.96 + step * 1.15 + 0.61, step * Math.PI);
          addStaticPerson(staticPeopleGeos, frame, 2 * i + step, modern, false, false);
        }
      });
      flush('mikvaos');
      return;
    }

    for (const { meters } of Object.values(AMAH_STANDARDS)) {
      const scale = meters / AMAH;
      const batch = new THREE.Group();
      batch.name = `Pilgrims at the baths · ${meters} m`;
      batch.visible = false;
      bathGroups.set(scale, batch);
      group.add(batch);
      function bath(anchor: Point2, yaw: number, u: number, d: number, width: number, depth: number) {
        const site = mikvehSite(anchor, u, d, width, depth, anchor === robinson ? undefined : meters, yaw, terrain);
        const [x, y, z] = templeAmosToWorldMeters(site.x, site.high + 3.55, site.z, scale);
        const base = place(x, y, z, yaw);
        frame = base.clone().multiply(place(1.85 * meters, 0.05 * meters, (depth / 2 + 0.94) * meters));
        bench();
        // Stand on the last two dry plaster treads above the waterline.
        for (const [k, stepIdx] of ([1, 2] as const).entries()) {
          frame = base.clone().multiply(place(k ? 0.69 : -0.69,
            -(stepIdx + 1) * 2.95 / 6 * meters,
            depth * (0.5 - (stepIdx + 0.5) * 0.11) * meters, k ? 0 : Math.PI));
          addStaticPerson(staticPeopleGeos, frame, Math.abs(u) + k, modern, true, false);
        }
      }
      bath(doubleGate, southYaw, -38, 48, 6.2, 9.2);
      bath(doubleGate, southYaw, 18, 48, 6.2, 9.2);
      bath(tripleGate, southYaw, 15, 49, 6.2, 9.2);
      for (const u of [-44, -89, -158]) bath(robinson, west, u, 41, 8, 11);
      // Southern Plaza Bikkurim & Libation-Token (Chosamos) hospitality booths (Mishnah Shekalim 5:3–4):
      // strictly outside Har HaBayis & clear of all 5 Ophel mikvaos (>= 13.8 m), Huldah approach (>= 29 m),
      // Wilson's Arch, and all Ten Gezeiros sites (>= 82 m), grounded to fine & coarse terrain across all 3 Amah sizes.
      const sc = Math.cos(southYaw);
      const ss = Math.sin(southYaw);
      for (const [bIdx, [bu, bd]] of ([[36, 74], [50, 74]] as const).entries()) {
        const ax = doubleGate[0] + bu * sc + bd * ss;
        const az = doubleGate[1] - bu * ss + bd * sc;
        const [bx, , bz] = templeAmosToWorldMeters(ax, 0, az, scale);
        let loG = Infinity;
        let hiG = -Infinity;
        for (const dx of [-2.1, 0, 2.1]) {
          for (const dz of [-1.7, 0, 1.7]) {
            const wx = bx + dx * sc + dz * ss;
            const wz = bz - dx * ss + dz * sc;
            const yD = drawnTerrainHeightAt(wx, wz);
            const yG = gradedTerrainHeightAt(wx, wz);
            const yT = terrain(wx, wz);
            loG = Math.min(loG, yD, yG, yT);
            hiG = Math.max(hiG, yD, yG, yT);
          }
        }
        const deckY = hiG + 0.14;
        const footH = Math.max(0.6, deckY - (loG - 1.8));
        const boothBase = place(bx, deckY, bz, southYaw + Math.PI);
        frame = boothBase;
        // Grounded dressed-limestone terrace plinth extending 1.8 m below lowest sampled corner (0 floating on fine/coarse terrain).
        box(stone, 0, -footH / 2, 0, 4.1, footH, 3.2);
        // Grounded stone approach steps on the front (+Z) face whenever terrain slopes steeply below the terrace deck (e.g., 0.54 m / 0.576 m amah).
        let frontGround = deckY;
        for (const fdx of [-0.9, 0, 0.9]) {
          for (const fdz of [1.75, 2.45, 3.15]) {
            const fwx = bx + (-fdx * sc - fdz * ss);
            const fwz = bz + (fdx * ss - fdz * sc);
            frontGround = Math.min(frontGround, drawnTerrainHeightAt(fwx, fwz), gradedTerrainHeightAt(fwx, fwz), terrain(fwx, fwz));
          }
        }
        const frontDrop = deckY - frontGround;
        if (frontDrop > 0.32) {
          const stepCount = Math.max(2, Math.min(6, Math.ceil(frontDrop / 0.22)));
          const rise = frontDrop / stepCount;
          const tread = 0.32;
          for (let st = 0; st < stepCount; st++) {
            const topY = -rise * (st + 1);
            const stepBottom = frontGround - deckY - 0.65;
            const stepH = Math.max(0.24, topY - stepBottom);
            box(stone, 0, stepBottom + stepH / 2, 1.60 + tread * (st + 0.5), 1.88, stepH, tread + 0.02);
          }
        }
        // Timber posts & woven linen sun awning (FrontSide, indexed, zero DoubleSide).
        for (const sx of [-1.62, 1.62]) {
          box(cedar, sx, 1.24, -0.82, 0.085, 2.48, 0.085);
          box(cedar, sx, 1.12, 0.92, 0.085, 2.24, 0.085);
        }
        box(cedar, 0, 2.46, -0.82, 3.46, 0.095, 0.095);
        box(cedar, 0, 2.22, 0.92, 3.46, 0.095, 0.095);
        frame = boothBase.clone().multiply(place(0, 2.38, 0.05)).multiply(new THREE.Matrix4().makeRotationX(0.14));
        box(linen, 0, 0, 0, 3.64, 0.05, 2.15);
        // Hospitality counter with Bikkurim fruit baskets, olive-oil & flour libation measure jugs, and Chosamos token tray.
        frame = boothBase;
        for (const sx of [-1.05, 1.05]) box(stone, sx, 0.39, 0.12, 0.22, 0.78, 0.62);
        box(cedar, 0, 0.82, 0.12, 2.65, 0.08, 0.74);
        // Woven Bikkurim fruit baskets beside & on the counter.
        basket(-0.88, 0.86, 0.10);
        basket(-1.42, 0, 0.42);
        // Olive-oil amphora & flour libation measure vessels (hin / log bronze measures).
        oval(0xb65e39, 0.22, 1.06, 0.12, 0.28, 0.38, 0.28);
        drum(0xad5531, 0.22, 1.26, 0.12, 0.10, 0.16, 0.10);
        drum(0xfdf8e9, -0.24, 0.99, 0.12, 0.24, 0.24, 0.24);
        drum(brass, 0.62, 0.97, 0.12, 0.13, 0.22, 0.13);
        // Chosamos (libation-token) cedar tray with stamped brass/clay tokens (Mishnah Shekalim 5:3–4).
        box(0x6b4428, 0.98, 0.885, 0.12, 0.46, 0.05, 0.34);
        for (let tk = 0; tk < 4; tk++) {
          drum(tk % 2 ? brass : 0xc8a472, 0.82 + tk * 0.105, 0.925, 0.12, 0.068, 0.025, 0.068);
        }
        // Welcoming booth keeper (street dress with closed shoes, barefoot = false) & visiting pilgrims (including modest woman in closed shoes).
        frame = boothBase.clone().multiply(place(0, 0, -0.68, 0));
        addStaticPerson(staticPeopleGeos, frame, 20 + bIdx * 4, modern, false, false);
        frame = boothBase.clone().multiply(place(-0.52, 0, 1.04, Math.PI + 0.18));
        addStaticPerson(staticPeopleGeos, frame, 21 + bIdx * 4, modern, false, false);
        frame = boothBase.clone().multiply(place(0.62, 0, 1.12, Math.PI - 0.24));
        addStaticPerson(staticPeopleGeos, frame, 22 + bIdx * 4, modern, false, false);
      }
      flush('mikvaos', false, 0, batch);
      if (era === 'bayis_sheni') {
        const [east, south] = PLAZA_REST[meters === AMAH ? 0 : meters === AMAH_STANDARDS.rav_moshe_54.meters ? 1 : 2];
        const [gx, , gz] = templeAmosToWorldMeters(doubleGate[0], 0, doubleGate[1], scale);
        const point = (u: number, d: number) => [gx + u * sc + d * ss, gz - u * ss + d * sc] as const;
        rests.push({ parent: batch, spots: () => {
          let level = true;
          const spots = PROPS.map(({ long, deep }, i) => {
            const u = east + (1 - i) * 1.9;
            // On the highest ground below it, of both grids. The stones of the model reach 33 cm down on the low side.
            let [top, low] = [-Infinity, Infinity];
            for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) {
              const [x, z] = point(u + a * long, south + b * deep);
              for (const coarse of [false, true]) {
                const y = drawnTerrainHeightAt(x, z, coarse);
                top = Math.max(top, y);
                low = Math.min(low, y);
                // A road of today has raised or cut the ground here.
                level &&= Math.abs(y - terrainHeightAt(x, z)) < 0.3;
              }
            }
            level &&= top - low < 0.3;
            const [x, z] = point(u, south);
            return place(x, top, z, southYaw + Math.PI);
          });
          return level ? spots : null;
        } });
      }
    }

    [-31, -17, 25, 39].forEach((u, i) => {
      frame = face(robinson, west, u - 1, -62.6, 4.23);
      addStaticPerson(staticPeopleGeos, frame, i, modern, false, false);
      frame = face(robinson, west, u, -63, 10.45).multiply(place(0, 0, 0, Math.PI));
      addStaticPerson(staticPeopleGeos, frame, i + 4, modern, false, false);
      frame = face(robinson, west, u, -62.6, 8.05);
      for (const side of [-1, 1]) box(cedar, side * 1.48, 1.18, 0, 0.075, 2.36, 0.075);
      box(linen, 0, 2.36, 0.71, 3.24, 0.055, 1.47);
      box(0xd49a45, 0, 2.28, 1.43, 3.24, 0.16, 0.049);
      frame = face(robinson, west, u - 1.17, -62.6 + 1.95, 6.3);
      basket(-0.81, 0, 0);
      stock(i);
    });

    function stock(i: number) {
      for (const x of [0.53, 0.89]) {
        oval(0xb65e39, x, 0.207, 0, 0.31, 0.414, 0.31);
        drum(0xad5531, x, 0.42, 0, 0.114, 0.18, 0.114);
        drum(0xcf895e, x, 0.507, 0, 0.162, 0.045, 0.162);
        for (const s of [-1, 1]) oval(0xb96438, x + s * 0.095, 0.379, 0, 0.076, 0.172, 0.06);
      }
      if (i % 3 === 0) {
        for (const x of [-0.39, -0.12, 0.17]) {
          const h = x < 0 ? 0.19 : 0.115;
          drum(0xfdf8e9, x, h / 2, 0, 0.225, h, 0.225);
          drum(0xfffdf3, x, h, 0, 0.25, 0.036, 0.25);
          drum(0xb5a792, x, h + 0.019, 0, 0.196, 0.005, 0.196);
        }
      } else if (i % 3 === 1) {
        box(cedar, -0.105, 0.035, 0, 0.74, 0.07, 0.38);
        for (let j = 0; j < 4; j++) drum(0xc37648, -0.365 + j * 0.17, 0.107, 0, 0.125, 0.074, 0.125);
      } else {
        for (const y of [0.025, 0.422]) box(cedar, -0.08, y, 0, 0.81, 0.05, 0.45);
        for (const s of [-1, 1]) {
          box(reed, -0.08, 0.22, s * 0.21, 0.78, 0.38, 0.018);
          box(reed, -0.08 + s * 0.38, 0.22, 0, 0.018, 0.4, 0.41);
          oval(wool, -0.08 + s * 0.17, 0.146, 0, 0.18, 0.192, 0.285);
          oval(wool, -0.08 + s * 0.17, 0.247, 0.087, 0.119, 0.126, 0.119);
        }
      }
    }

    roads.markets.forEach(({ frame: bay }, i) => {
      frame = bay;
      const band = [0x9d5238, 0xc49856, 0x557983, 0x917444][i % 4];
      for (const side of [-1, 1]) box(cedar, side * 1.8, 1.23, 1.51, 0.085, 2.46, 0.085);
      box(cedar, 0, 2.43, 1.51, 3.86, 0.105, 0.105);
      box(cedar, 0, 2.85, -0.61, 3.86, 0.105, 0.105);
      const tilt = bay.clone().multiply(place(0, 2.7, 0.49)).multiply(new THREE.Matrix4().makeRotationX(0.18));
      box(band, 0, 2.4, 1.61, 3.96, 0.21, 0.055);
      frame = tilt;
      box(linen, 0, 0, 0, 3.96, 0.045, 2.3);
      frame = bay.clone().multiply(place(0, 0.89, 0));
      stock(i);
      for (const side of [-1, 1]) {
        const x = side * 1.24;
        drum(reed, x, 0.14, 0, 0.43, 0.28, 0.43);
        for (const y of [0.04, 0.14, 0.26]) drum(cedar, x, y, 0, 0.45, 0.025, 0.45);
        oval(side === 1 ? 0xf4dfbb : 0xe1b354, x, 0.27, 0, 0.415, 0.145, 0.415);
      }
      frame = bay.clone().multiply(place(i % 2 ? -0.64 : 0.65, 0, -0.93, i % 2 ? 0.24 : -0.32));
      addStaticPerson(staticPeopleGeos, frame, i, modern, false, false);
      if (i % 3 !== 1) {
        frame = bay.clone().multiply(place(-0.23, 0, 1.13, Math.PI + (i % 2 ? 0.28 : -0.46)));
        addStaticPerson(staticPeopleGeos, frame, i + 3, modern, false, false);
      }
    });

    if (era === 'bayis_sheni') for (const at of ROAD_RESTS) {
      const middle = road.reduce((best, t, i) => Math.abs(t.mz - at) < Math.abs(road[best]!.mz - at) ? i : best, 0);
      const spots = PROPS.map(({ deep }, i) => {
        const { mx, mz, y, yaw, half } = road[middle + i - 1]!;
        const lane = half! - deep - 0.05;
        return place(mx + lane * Math.sin(yaw), y, mz + lane * Math.cos(yaw), yaw + Math.PI);
      });
      rests.push({ parent: group, spots: () => spots });
    }

    // Only the great pool of Bayis Sheni has a coping to stand on.
    for (const [i, [x, z, yaw]] of (era === 'bayis_sheni' ? POOLSIDE : []).entries()) {
      frame = place(x, SHILOACH_POOL.rim, z, yaw);
      addStaticPerson(staticPeopleGeos, frame, i, modern, false, false);
      carried = true;
      if (i % 2) basket(0.4, 0, 0.14);
      carried = false;
    }

    // Pilgrimage Road Lower Plaza Bikkurim & Libation-Token (Chosamos) Hospitality Booths (Mishnah Shekalim 5:3–4):
    // Seated along the wide 14 m eastern terrace of the Lower Plaza (z ∈ [598, 620]), strictly clear of the 4 western
    // walking lanes (lane ∈ [-3.32, -0.65]), the NW side lane, and all Ten Gezeiros sites (> 88 m away).
    const lowerPlazaTreads = road.filter((t) => t.mz >= 596 && t.mz <= 622);
    if (lowerPlazaTreads.length >= 6) {
      const picks = [2, Math.floor(lowerPlazaTreads.length / 2), lowerPlazaTreads.length - 3];
      picks.forEach((tIdx, bi) => {
        const tr = lowerPlazaTreads[tIdx]!;
        // Offset +4.6 m along the eastern plaza edge (facing WEST toward ascending pilgrims).
        const bx = tr.mx + 4.6 * Math.sin(tr.yaw);
        const bz = tr.mz + 4.6 * Math.cos(tr.yaw);
        const byaw = tr.yaw - Math.PI;
        const bc = Math.cos(byaw);
        const bs = Math.sin(byaw);
        let groundLo = tr.y;
        let groundHi = tr.y;
        for (const dx of [-1.7, 0, 1.7]) {
          for (const dz of [-1.3, 0, 1.3]) {
            const wx = bx + dx * bc + dz * bs;
            const wz = bz - dx * bs + dz * bc;
            const yD = drawnTerrainHeightAt(wx, wz);
            const yG = gradedTerrainHeightAt(wx, wz);
            groundLo = Math.min(groundLo, yD, yG);
            groundHi = Math.max(groundHi, yD, yG);
          }
        }
        // Seat deck cleanly above the highest sampled corner so sloped paving never buries half the booth deck.
        const deckY = Math.max(tr.y + 0.06, groundHi + 0.08);
        const footH = Math.max(0.5, deckY - (groundLo - 1.6));
        const boothBase = place(bx, deckY, bz, byaw);
        frame = boothBase;
        box(stone, 0, -footH / 2, 0, 3.4, footH, 2.6);
        for (const sx of [-1.36, 1.36]) {
          box(cedar, sx, 1.18, -0.68, 0.08, 2.36, 0.08);
          box(cedar, sx, 1.06, 0.72, 0.08, 2.12, 0.08);
        }
        frame = boothBase.clone().multiply(place(0, 2.26, 0.02)).multiply(new THREE.Matrix4().makeRotationX(0.15));
        box(linen, 0, 0, 0, 3.04, 0.048, 1.85);
        frame = boothBase;
        for (const sx of [-0.88, 0.88]) box(stone, sx, 0.38, 0.08, 0.2, 0.76, 0.56);
        box(cedar, 0, 0.80, 0.08, 2.24, 0.08, 0.66);
        // Woven Bikkurim fruit baskets, olive-oil & fine-flour libation jars, and Chosamos token tray.
        basket(-0.74, 0.84, 0.06);
        basket(1.18, 0, 0.36);
        oval(0xb65e39, 0.08, 1.04, 0.08, 0.26, 0.36, 0.26);
        drum(0xfdf8e9, -0.28, 0.96, 0.08, 0.22, 0.22, 0.22);
        drum(brass, 0.44, 0.95, 0.08, 0.12, 0.20, 0.12);
        box(0x6b4428, 0.78, 0.86, 0.08, 0.40, 0.048, 0.30);
        for (let tk = 0; tk < 3; tk++) {
          drum(tk % 2 ? brass : 0xc8a472, 0.66 + tk * 0.11, 0.90, 0.08, 0.062, 0.024, 0.062);
        }
        // Welcoming host & visiting pilgrim in modest street dress with closed shoes (`barefoot = false`).
        frame = boothBase.clone().multiply(place(0, 0, -0.58, 0));
        addStaticPerson(staticPeopleGeos, frame, 40 + bi * 3, modern, false, false);
        frame = boothBase.clone().multiply(place(bi % 2 ? -0.45 : 0.42, 0, 0.92, Math.PI));
        addStaticPerson(staticPeopleGeos, frame, 41 + bi * 3, modern, false, false);
      });
    }

    for (const u of [148, 156, 164, 172]) {
      const aisle = face(southMid, southYaw + Math.PI, u, 0.05 + 0.015 / AMAH, 6.2 + 23);
      frame = aisle;
      for (const x of [-0.63, 0.63]) box(stone, x, 0.36, 0, 0.18, 0.72, 0.58);
      box(cedar, 0, 0.765, 0, 1.68, 0.09, 0.69);
      drum(brass, -0.29, 1.09, 0, 0.04, 0.56, 0.04);
      box(brass, -0.29, 1.35, 0, 0.64, 0.035, 0.035);
      for (const x of [-0.58, 0]) {
        drum(brass, x, 1.19, 0, 0.012, 0.32, 0.012);
        drum(brass, x, 1.03, 0, 0.24, 0.035, 0.24);
      }
      for (let j = 0; j < 4; j++) {
        const h = (j + 3) * 0.014;
        drum(j % 2 ? 0xcbd1d6 : 0xe6ebef, 0.3 + j * 0.097, 0.81 + h / 2, 0.08, 0.071, h, 0.071);
      }
      frame = aisle.clone().multiply(place(0, 0, -0.78));
      drum(cedar, 0, 0.2, 0, 0.399, 0.4, 0.399);
      addStaticPerson(staticPeopleGeos, frame, u, modern, true, true);
      for (const z of [0.72, 1.43]) {
        frame = aisle.clone().multiply(place(0, 0, z, Math.PI));
        addStaticPerson(staticPeopleGeos, frame, z < 1 ? 1 : 3, modern, true, false);
      }
    }
    flush('tabernae-and-shulchanim', false, 220);
  }

  function sync() {
    // The city lists the Pilgrimage Road only when it builds it, for the Second Temple. The way of the Third is the same, also when a visit starts there.
    // In the First House they come up from the Shiloach on the road to the Ophel gate, as far as the bridge over the moat.
    const road = era === 'bayis_rishon' ? ophelWay().south : era === 'bayis_sheni_ezra' ? roads.ezra :
      era === 'bayis_sheni' ? roads.herodian : era === 'bayis_shlishi' ? pilgrimageTreads().filter(({ mz }) => mz <= ROAD_FOOT_Z) : undefined;
    group.visible = !disposed && !aerial && !!road?.length;
    if (group.visible && road && !batches.length && !walkerSlots.length) {
      // The Stepped Road is not drawn in Bayis Shlishi. The festival of the
      // water drawing draws its foot, so the daily walkers stop above that.
      build(road);
      for (const one of persons) one.visible = shown;
      update(0);
    }
  }

  return {
    group, update,
    setEra(next: TempleEraId) {
      if (era !== next) clear();
      era = next;
      sync();
    },
    setModernAerialVisible(active: boolean) {
      aerial = active;
      sync();
    },
    /** Whether the viewer wants people in the streets. The stalls, the booths, the benches and the baths stay. */
    setShown(on: boolean) {
      if (shown === on) return;
      shown = on;
      for (const one of persons) one.visible = on;
      update(lastTime);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.visible = false;
      unsubscribeGrade();
      streetSolids.delete(propAt);
      clear();
      people?.manager.dispose();
      for (const shape of shapes) shape.dispose();
      for (const shape of staticShapes) shape.dispose();
      material.dispose();
      staticMaterial.dispose();
      walkerMaterial.dispose();
      group.removeFromParent();
    },
  };
}

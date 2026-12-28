/**
 * Hybrid Procedural Irregular Herodian Drafted-Margin Ashlar & Historical Stratigraphy Shader (WebGL2 GLSL).
 *
 * Layered over the existing Jerusalem limestone PBR micro-grain maps (0 KB extra
 * texture download, 0 extra ShaderMaterial/RawShaderMaterial constructors, 0 bytes
 * added to the startup bundle because only lazy retaining-wall builders import it).
 *
 * Architecture:
 *  - World/wall-tangent metre coordinates `(s, y)` with deterministic 10-course Herodian
 *    vertical coursing (`11.52 m` / 10 courses: strictly 1.10–1.20 m, mean 1.152 m = 2.4 amah,
 *    shared 1-to-1 with physical setback ledges in `templeEras.ts` and `mountMasonry.ts` so
 *    zero physical ledges ever cut across the middle of a shader block) and ONE subterranean
 *    Master / Great Course (`2.24 m`) restricted strictly to foundation/tunnel depth below
 *    Kotel Plaza (`bandIdx === -1`, `y < -18.80 m`) — never repeating at plaza eye level.
 *  - Per-material historical masonry ceiling uniform `uTbHerodianTopY`:
 *      · Bayis Sheni (`uTbHerodianTopY = +1e4`): 100% Herodian drafted-margin ashlar from
 *        bedrock all the way to the top of the retaining walls and upper pilastered enclosure.
 *      · Bayis Shlishi Today's Platform (`uTbHerodianTopY = -10.72 m`, top of 7th Herodian
 *        course above the deepened `-18.80 m` Kotel Plaza):
 *          1. Lower ~8.08 m (`7` courses, `-18.80..-10.72 m`): monumental Herodian drafted-margin
 *             (*sitsus*) blocks (`1.10–1.20 m` tall × `1.8–5.0+ m` long, `7.4–8.0 cm` borders).
 *          2. Middle `3.60 m` (`4` courses, `-10.72..-7.12 m`): Early Islamic / Umayyad large
 *             undrafted weathered ashlar (`0.86–0.94 m` tall × `1.3–2.6 m` long, ZERO drafted
 *             margins, rougher weathered faces & wider mortar joints).
 *          3. Upper `~7.06 m` (`-7.12 m` up through esplanade `-1.68 m` & parapet `-0.06 m`):
 *             smaller squared Mamluk / Ottoman limestone courses (`0.45–0.52 m` tall × `0.55–0.96 m`
 *             wide, ZERO drafted margins, tighter coursing, clean matte limestone luminance Y >= 0.55).
 *  - Samples a joint-free interior crop of the photographed Jerusalem limestone face per block
 *    (with `textureGrad` using continuous world derivatives) so old uniform 4×8 photo mortar seams
 *    never cut across stones.
 *  - Clean `ultra_low` tier bypass via `SHARED_DETAIL_MAPS.herodianDetail` (0 on `ultra_low`,
 *    1 on `low`/`medium`/`high`/`ultra`).
 *  - Shared `HERODIAN_ASHLAR_PARAMS` keep WebGL2 GLSL, WebGPU TSL (`tslShaders.ts`), and
 *    TypeScript physical course-setback builders in exact 1-to-1 geometric parity.
 */
import * as THREE from 'three';
import { SHARED_DETAIL_MAPS } from './shaders';

/** Single source of truth for Herodian drafted-margin ashlar & 3-tier historical stratigraphy (GLSL + WGSL + TS). */
export const HERODIAN_ASHLAR_PARAMS = {
  /** World Y anchor (deepened Kotel Prayer Plaza floor, metres) so Herodian course 0 seats flush on the plaza. */
  yOrigin: -18.80,
  /** Height of one 10-course Herodian vertical band in metres (mean course 1.152 m = 2.4 amah). */
  bandHeight: 11.52,
  /** Exact 10-course above-plaza Herodian heights in metres (strictly 1.10–1.20 m, sum = 11.520 m). */
  courseHeights: [1.18, 1.12, 1.20, 1.10, 1.16, 1.14, 1.18, 1.12, 1.20, 1.12] as readonly number[],
  /** Subterranean band (`bandIdx === -1`, below Kotel Plaza `-18.80 m`) hosting ONE 2.24 m Master Course (sum = 11.520 m). */
  subterraneanMasterBand: -1,
  subterraneanMasterSlot: 6,
  subterraneanHeights: [1.06, 1.04, 1.02, 1.06, 1.04, 1.02, 2.24, 1.02, 1.02, 1.00] as readonly number[],
  /** Default `herodianTopY` (Bayis Sheni stays 100% Herodian from bedrock to upper pilastered enclosure). */
  defaultHerodianTopY: 1e4,
  /** Today's Platform (`existingPlatform.ts`) surviving Herodian ceiling: exact top of 7th Herodian course above Kotel Plaza (-18.80 + 8.08 = -10.72 m). */
  todayHerodianTopY: -10.72,
  /** Early Islamic / Umayyad middle band: 4 large undrafted courses (0.86–0.94 m, total 3.60 m: -10.72..-7.12 m). */
  umayyadBandHeight: 3.60,
  umayyadCourseHeights: [0.92, 0.88, 0.94, 0.86] as readonly number[],
  umayyadSpanWidth: 14.0,
  /** Mamluk / Ottoman upper band: 10 smaller squared courses (0.45–0.52 m, total 4.80 m repeating upward from -7.12 m). */
  ottomanBandHeight: 4.80,
  ottomanCourseHeights: [0.48, 0.45, 0.51, 0.46, 0.50, 0.47, 0.49, 0.45, 0.52, 0.47] as readonly number[],
  /** Width of one 7-block Ottoman horizontal span (mean 0.75 m; with w in [0.65..0.85], every normalized block is strictly inside [0.59, 0.94] ⊂ [0.55, 0.95] m). */
  ottomanSpanWidth: 5.25,
  /** Width of one 7-block Herodian horizontal running-bond span in metres (mean block ~3.71 m). */
  spanWidth: 26.0,
  /** Half-width of tight dry-laid Herodian joint groove in metres (1.6 cm full seam). */
  jointHalfWidth: 0.008,
  /** Half-width of Umayyad weathered mortar joint (2.6 cm full seam) and Ottoman neat mortar joint (2.0 cm full seam). */
  umayyadJointHalfWidth: 0.013,
  ottomanJointHalfWidth: 0.010,
  /** Minimum & maximum width of the recessed flat drafted margin (*sitsus*) in metres (7.4–8.0 cm). */
  marginMin: 0.074,
  marginMax: 0.080,
  /** Bevel ramp width from recessed drafted margin up to proud flat-dressed boss in metres (3.4 cm). */
  bevelWidth: 0.034,
  /**
   * Tangent-space bevel normal relief scale (analytical derivative, smoothly AA-faded with distance). It shows only where the sun rakes
   * the wall. In shade, where the Western Wall lies until noon, the margin is drawn by `creaseAO` and `marginLift` alone.
   */
  bevelNormalStrength: 0.56,
  /** Tangent-space joint-edge chamfer normal scale. */
  jointNormalStrength: 0.30,
  /** Diffuse & AO darkening inside tight dry-laid joints. */
  jointDarken: 0.44,
  /** Ambient occlusion along the inner bevel toe where boss meets drafted margin. At 0.14 the border was lost in shade on a phone. */
  creaseAO: 0.34,
  /** Clean comb-chiseled contrast lift on the recessed drafted margin border. */
  marginLift: 0.12,
  /** Restrained natural honey-ivory stone-to-stone brightness jitter (±5.2%). */
  lightJitter: 0.104,
  /** Restrained natural warm-limestone ↔ cream hue jitter. */
  warmJitter: 0.028,
  /** Matte Jerusalem limestone roughness floor/ceiling on boss faces and inside dry joints. */
  roughMin: 0.80,
  roughMax: 0.90,
  jointRough: 0.95,
} as const;

const P = HERODIAN_ASHLAR_PARAMS;

export type MasonryStratigraphyTier = 'herodian' | 'umayyad' | 'ottoman';

export interface MasonryCourseInfo {
  readonly tier: MasonryStratigraphyTier;
  readonly courseBottom: number;
  readonly courseTop: number;
  readonly courseHeight: number;
  readonly hasDraftedMargins: boolean;
  readonly isMasterCourse: boolean;
}

/**
 * Pure TypeScript mirror of the shader's vertical 3-tier stratigraphy evaluator.
 * Guarantees physical setback ledges (`templeEras.ts`, `mountMasonry.ts`) and tests match
 * WebGL2 GLSL and WebGPU WGSL to exact floating-point precision.
 */
export function evalMasonryTierAt(
  y: number,
  herodianTopY: number = P.defaultHerodianTopY,
): MasonryCourseInfo {
  const umayyadTopY = herodianTopY + P.umayyadBandHeight;
  if (y < herodianTopY - 1e-6) {
    const yRel = y - P.yOrigin;
    const bandIdx = Math.floor(yRel / P.bandHeight);
    const bandBase = P.yOrigin + bandIdx * P.bandHeight;
    const yInBand = y - bandBase;
    const isMasterBand = bandIdx === P.subterraneanMasterBand;
    const table = isMasterBand ? P.subterraneanHeights : P.courseHeights;
    let acc = 0;
    for (let i = 0; i < table.length; i++) {
      const h = table[i]!;
      if (yInBand < acc + h - 1e-6 || i === table.length - 1) {
        return {
          tier: 'herodian',
          courseBottom: bandBase + acc,
          courseTop: Math.min(herodianTopY, bandBase + acc + h),
          courseHeight: h,
          hasDraftedMargins: true,
          isMasterCourse: isMasterBand && i === P.subterraneanMasterSlot,
        };
      }
      acc += h;
    }
  }
  if (y < umayyadTopY - 1e-6) {
    const yInU = Math.max(0, y - herodianTopY);
    let acc = 0;
    for (let i = 0; i < P.umayyadCourseHeights.length; i++) {
      const h = P.umayyadCourseHeights[i]!;
      if (yInU < acc + h - 1e-6 || i === P.umayyadCourseHeights.length - 1) {
        return {
          tier: 'umayyad',
          courseBottom: herodianTopY + acc,
          courseTop: herodianTopY + acc + h,
          courseHeight: h,
          hasDraftedMargins: false,
          isMasterCourse: false,
        };
      }
      acc += h;
    }
  }
  const yRelO = Math.max(0, y - umayyadTopY);
  const oBand = Math.floor(yRelO / P.ottomanBandHeight);
  const oBase = umayyadTopY + oBand * P.ottomanBandHeight;
  const yInO = y - oBase;
  let acc = 0;
  for (let i = 0; i < P.ottomanCourseHeights.length; i++) {
    const h = P.ottomanCourseHeights[i]!;
    if (yInO < acc + h - 1e-6 || i === P.ottomanCourseHeights.length - 1) {
      return {
        tier: 'ottoman',
        courseBottom: oBase + acc,
        courseTop: oBase + acc + h,
        courseHeight: h,
        hasDraftedMargins: false,
        isMasterCourse: false,
      };
    }
    acc += h;
  }
  // Unreachable fallback
  return {
    tier: 'ottoman',
    courseBottom: y,
    courseTop: y + 0.48,
    courseHeight: 0.48,
    hasDraftedMargins: false,
    isMasterCourse: false,
  };
}

/**
 * Return all exact horizontal shader course-joint Y coordinates (metres, ascending)
 * strictly within `(yMin, yMax)` for the given `herodianTopY`.
 */
export function herodianCourseEdges(
  yMin: number,
  yMax: number,
  herodianTopY: number = P.defaultHerodianTopY,
): number[] {
  const edges: number[] = [];
  let cursor = evalMasonryTierAt(yMin + 1e-4, herodianTopY).courseTop;
  let guard = 0;
  while (cursor < yMax - 1e-4 && guard++ < 512) {
    if (cursor > yMin + 1e-4) edges.push(cursor);
    cursor = evalMasonryTierAt(cursor + 1e-4, herodianTopY).courseTop;
  }
  return edges;
}

/**
 * Return the next `count` exact shader course-joint Y elevations `>= minY` (metres)
 * so stepped socle ledges in `mountMasonry.ts` align 1-to-1 with shader course joints.
 */
export function herodianCourseStepTops(
  minY: number,
  count: number,
  herodianTopY: number = P.defaultHerodianTopY,
): number[] {
  const tops: number[] = [];
  const info = evalMasonryTierAt(minY, herodianTopY);
  let y = Math.abs(minY - info.courseBottom) < 1e-4 ? info.courseBottom : info.courseTop;
  for (let k = 0; k < count; k++) {
    tops.push(y);
    y = evalMasonryTierAt(y + 1e-4, herodianTopY).courseTop;
  }
  return tops;
}

/** Distance in metres from elevation `y` to the nearest horizontal shader course joint. */
export function nearestHerodianCourseJointDist(
  y: number,
  herodianTopY: number = P.defaultHerodianTopY,
): number {
  const info = evalMasonryTierAt(y, herodianTopY);
  return Math.min(Math.abs(y - info.courseBottom), Math.abs(info.courseTop - y));
}

/** Exact JS mirror of GLSL/WGSL `tbHHash2` (Dave Hoskins hash, 1-to-1 across GLSL, WGSL, and TS). */
function tbHHash2Js(px: number, py: number): number {
  const fract = (v: number): number => v - Math.floor(v);
  let x = fract(px * 0.1031);
  let y = fract(py * 0.1031);
  let z = fract(px * 0.1031);
  const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33);
  x += d; y += d; z += d;
  return fract((x + y) * z);
}

/** Exact analytical value noise matching GLSL & WGSL `tbHNoise2` (< 1e-6 parity). */
export function evalHerodianNoise2(px: number, py: number): number {
  const ix = Math.floor(px), iy = Math.floor(py);
  const fx = px - ix, fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = tbHHash2Js(ix, iy);
  const b = tbHHash2Js(ix + 1, iy);
  const c = tbHHash2Js(ix, iy + 1);
  const d = tbHHash2Js(ix + 1, iy + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

/** Smooth, FMA-invariant continuous multi-harmonic edge wobble in metres (bit-consistent < 1e-6 m across GLSL, WGSL, and TS). */
export function evalHerodianWobble(s: number, y: number): number {
  return (
    0.50 * Math.sin(s * 1.37 + y * 0.83)
    + 0.35 * Math.sin(s * 3.11 - y * 2.17)
    + 0.15 * Math.cos(s * 0.71 + y * 2.89)
  ) * 0.0035;
}

/** Exact normalized Ottoman block widths (metres) for a 7-block span (strictly inside [0.55, 0.95] m). */
export function evalOttomanSpanWidths(spanIdx: number, courseId: number): number[] {
  const raw: number[] = [];
  let sum = 0;
  for (let j = 0; j < 7; j++) {
    const r = tbHHash2Js(spanIdx * 7 + j, courseId + 19.1);
    const w = 0.65 + 0.20 * r;
    raw.push(w);
    sum += w;
  }
  const scale = P.ottomanSpanWidth / Math.max(sum, 1e-4);
  return raw.map((w) => w * scale);
}

const fmtArr = (arr: readonly number[]): string => arr.map((v) => v.toFixed(3)).join(', ');

/** GLSL procedural Herodian drafted-margin ashlar + Umayyad + Mamluk/Ottoman 3-tier stratigraphy evaluator. */
export const GLSL_HERODIAN_ASHLAR = /* glsl */ `
uniform float uTbHerodianDetail;
uniform float uTbHerodianTopY;

float tbHHash1(float p) {
  float q = fract(p * 0.1031);
  q *= q + 33.33;
  q *= q + q;
  return fract(q);
}

float tbHHash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float tbHWobble(float s, float y) {
  return (0.50 * sin(s * 1.37 + y * 0.83) + 0.35 * sin(s * 3.11 - y * 2.17) + 0.15 * cos(s * 0.71 + y * 2.89)) * 0.0035;
}

float tbHNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = tbHHash2(i);
  float b = tbHHash2(i + vec2(1.0, 0.0));
  float c = tbHHash2(i + vec2(0.0, 1.0));
  float d = tbHHash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

struct TbHerodianHit {
  vec2 cell;
  vec2 local;
  vec2 size;
  float isMaster;
  float joint;
  float margin;
  float crease;
  float ao;
  vec2 slope;
  vec3 tone;
  float chisel;
  float roughBias;
};

TbHerodianHit tbEvalHerodianAshlar(float s, float y, vec2 fwSY, float wob, float herodianTopY) {
  TbHerodianHit outH;
  float umayyadTopY = herodianTopY + ${P.umayyadBandHeight.toFixed(3)};
  int tier = y < herodianTopY ? 0 : (y < umayyadTopY ? 1 : 2);

  float courseId = 0.0;
  float blockH = 1.152;
  float yLocal = 0.0;
  bool isMasterCourse = false;

  if (tier == 0) {
    // Tier 0: Authentic Herodian monumental drafted-margin coursing (1.10-1.20 m aligned to physical setbacks;
    // ONE subterranean 2.24 m Master Course strictly at bandIdx == -1 below Kotel Plaza -18.80 m).
    float yRel = y - (${P.yOrigin.toFixed(3)});
    float bandIdx = floor(yRel / ${P.bandHeight.toFixed(3)});
    float yInBand = yRel - bandIdx * ${P.bandHeight.toFixed(3)};
    bool isMasterBand = abs(bandIdx - (${P.subterraneanMasterBand.toFixed(1)})) < 0.5;
    float wStd[10] = float[10](${fmtArr(P.courseHeights)});
    float wSub[10] = float[10](${fmtArr(P.subterraneanHeights)});
    float accY = 0.0;
    float rowIdx = 9.0;
    blockH = isMasterBand ? wSub[9] : wStd[9];
    for (int i = 0; i < 10; i++) {
      float h = isMasterBand ? wSub[i] : wStd[i];
      if (yInBand < accY + h || i == 9) {
        rowIdx = float(i);
        blockH = h;
        yLocal = clamp(yInBand - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = bandIdx * 10.0 + rowIdx;
    isMasterCourse = isMasterBand && abs(rowIdx - ${P.subterraneanMasterSlot.toFixed(1)}) < 0.5;
  } else if (tier == 1) {
    // Tier 1: Early Islamic / Umayyad middle band (4 large undrafted weathered courses, 0.86-0.94 m).
    float yInU = clamp(y - herodianTopY, 0.0, ${P.umayyadBandHeight.toFixed(3)});
    float wUm[4] = float[4](${fmtArr(P.umayyadCourseHeights)});
    float accY = 0.0;
    float rowIdx = 3.0;
    blockH = wUm[3];
    for (int i = 0; i < 4; i++) {
      float h = wUm[i];
      if (yInU < accY + h || i == 3) {
        rowIdx = float(i);
        blockH = h;
        yLocal = clamp(yInU - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = 1000.0 + rowIdx;
  } else {
    // Tier 2: Mamluk / Ottoman upper band (smaller squared undrafted limestone courses, 0.45-0.52 m).
    float yRelO = y - umayyadTopY;
    float oBand = floor(yRelO / ${P.ottomanBandHeight.toFixed(3)});
    float yInO = yRelO - oBand * ${P.ottomanBandHeight.toFixed(3)};
    float wOt[10] = float[10](${fmtArr(P.ottomanCourseHeights)});
    float accY = 0.0;
    float rowIdx = 9.0;
    blockH = wOt[9];
    for (int i = 0; i < 10; i++) {
      float h = wOt[i];
      if (yInO < accY + h || i == 9) {
        rowIdx = float(i);
        blockH = h;
        yLocal = clamp(yInO - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = 2000.0 + oBand * 10.0 + rowIdx;
  }

  // 2. Tier-appropriate running-bond horizontal block lengths.
  float spanW = tier == 0 ? ${P.spanWidth.toFixed(3)} : (tier == 1 ? ${P.umayyadSpanWidth.toFixed(3)} : ${P.ottomanSpanWidth.toFixed(3)});
  float staggerScale = tier == 0 ? 1.0 : (tier == 1 ? 0.54 : 0.21);
  float stagger = (floor(courseId * 0.5) * 4.73 + mod(courseId, 2.0) * 11.37 + tbHHash1(courseId * 13.7 + 2.9) * 5.2) * staggerScale;
  float sShifted = s + stagger;
  float spanIdx = floor(sShifted / spanW);
  float sInSpan = sShifted - spanIdx * spanW;

  bool hasMega = tier == 0 && (isMasterCourse || tbHHash2(vec2(spanIdx, courseId) + 3.7) > 0.42);
  float megaSlot = floor(tbHHash2(vec2(spanIdx * 1.7 + 9.1, courseId * 2.3 + 4.1)) * 7.0);
  float wX[7];
  float sumX = 0.0;
  for (int j = 0; j < 7; j++) {
    float fj = float(j);
    float r = tbHHash2(vec2(spanIdx * 7.0 + fj, courseId + 19.1));
    float w = tier == 0 ? (2.0 + 2.8 * r) : (tier == 1 ? (1.35 + 1.25 * r) : (0.65 + 0.20 * r));
    if (hasMega && abs(fj - megaSlot) < 0.5) {
      w = 6.6 + 2.8 * tbHHash2(vec2(spanIdx + 41.3, courseId + 7.7));
    }
    wX[j] = w;
    sumX += w;
  }
  float scaleX = spanW / max(sumX, 1e-4);
  float accX = 0.0;
  float colIdx = 6.0;
  float blockW = wX[6] * scaleX;
  float sLocal = 0.0;
  for (int j = 0; j < 7; j++) {
    float bw = wX[j] * scaleX;
    if (sInSpan < accX + bw || j == 6) {
      colIdx = float(j);
      blockW = bw;
      sLocal = clamp(sInSpan - accX, 0.0, bw);
      break;
    }
    accX += bw;
  }

  vec2 cell = vec2(spanIdx * 7.0 + colIdx, courseId);
  float h1 = tbHHash2(cell + vec2(17.1, 3.7));
  float h2 = tbHHash2(cell + vec2(53.9, 29.3));
  float h3 = tbHHash2(cell + vec2(91.7, 71.1));

  // 3. Tier-specific joints & Herodian-only drafted margins (ZERO drafted margins on Umayyad & Ottoman tiers).
  float hasDraft = tier == 0 ? 1.0 : 0.0;
  float jointW = tier == 0 ? ${P.jointHalfWidth.toFixed(4)} : (tier == 1 ? ${P.umayyadJointHalfWidth.toFixed(4)} : ${P.ottomanJointHalfWidth.toFixed(4)});
  float wobMul = tier == 1 ? 1.55 : (tier == 2 ? 0.65 : 1.0);
  float wEdge = wob * wobMul;

  float dL = sLocal + wEdge;
  float dR = (blockW - sLocal) - wEdge;
  float dB = yLocal + wEdge * 0.7;
  float dT = (blockH - yLocal) - wEdge * 0.7;
  float dX = min(dL, dR);
  float dY = min(dB, dT);
  float sgnX = dL < dR ? 1.0 : -1.0;
  float sgnY = dB < dT ? 1.0 : -1.0;

  float aaX = max(fwSY.x * 1.15, 0.0025);
  float aaY = max(fwSY.y * 1.15, 0.0025);
  float fwMax = max(fwSY.x, fwSY.y);

  // Mortar / dry-laid joint groove (shimmer-free via analytical fwidth).
  float jX = 1.0 - smoothstep(jointW - aaX * 0.5, jointW + aaX * 1.35, dX);
  float jY = 1.0 - smoothstep(jointW - aaY * 0.5, jointW + aaY * 1.35, dY);
  float jointVis = mix(0.42, 1.0, 1.0 - smoothstep(0.16, 0.72, fwMax));
  float jointMask = max(jX, jY) * jointVis;

  // Drafted margins (*sitsus*) strictly on Tier 0 (Herodian).
  float marginW = min(mix(${P.marginMin.toFixed(4)}, ${P.marginMax.toFixed(4)}, h3), min(blockW, blockH) * 0.25);
  float bevelW = ${P.bevelWidth.toFixed(4)};
  float b0 = marginW;
  float b1 = marginW + bevelW;
  float bossX = smoothstep(b0 - aaX * 0.5, b1 + aaX * 0.5, dX);
  float bossY = smoothstep(b0 - aaY * 0.5, b1 + aaY * 0.5, dY);
  float bossMask = bossX * bossY;
  float marginMask = (1.0 - bossMask) * (1.0 - jointMask) * hasDraft;

  // Exact analytical derivatives of boss bevel (Herodian only) & joint chamfer (all tiers).
  float uX = clamp((dX - (b0 - aaX * 0.5)) / max(bevelW + aaX, 1e-4), 0.0, 1.0);
  float uY = clamp((dY - (b0 - aaY * 0.5)) / max(bevelW + aaY, 1e-4), 0.0, 1.0);
  float dBossX = 6.0 * uX * (1.0 - uX) * (bevelW / max(bevelW + aaX, 1e-4)) * hasDraft;
  float dBossY = 6.0 * uY * (1.0 - uY) * (bevelW / max(bevelW + aaY, 1e-4)) * hasDraft;

  float jEdgeW = tier == 1 ? 0.024 : (tier == 2 ? 0.012 : 0.016);
  float jsX = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaX, dX)) * smoothstep(0.0, jointW * 0.9, dX);
  float jsY = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaY, dY)) * smoothstep(0.0, jointW * 0.9, dY);
  float normalFade = 1.0 - smoothstep(0.020, 0.115, fwMax);
  float jNormScale = tier == 1 ? 0.38 : (tier == 2 ? 0.26 : ${P.jointNormalStrength.toFixed(3)});

  // Subtle rougher stone-face undulation on weathered Umayyad courses.
  vec2 umayyadFaceSlope = tier == 1
    ? vec2(sin(s * 7.3 + y * 3.1 + h1 * 12.0), cos(s * 4.7 - y * 8.1 + h2 * 12.0)) * (0.065 * (1.0 - jointMask))
    : vec2(0.0);

  vec2 slope = (vec2(
    (dBossX * bossY * ${P.bevelNormalStrength.toFixed(3)} + jsX * jNormScale) * sgnX,
    (dBossY * bossX * ${P.bevelNormalStrength.toFixed(3)} + jsY * jNormScale) * sgnY
  ) + umayyadFaceSlope) * normalFade;

  // Inner bevel-toe crease AO (Herodian drafted borders only).
  float creaseFade = 1.0 - smoothstep(0.032, 0.14, fwMax);
  float cX = smoothstep(b0 - 0.014 - aaX, b0 + 0.004, dX) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaX, dX)) * smoothstep(b0 - 0.018, b0, dY);
  float cY = smoothstep(b0 - 0.014 - aaY, b0 + 0.004, dY) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaY, dY)) * smoothstep(b0 - 0.018, b0, dX);
  float creaseMask = max(cX, cY) * creaseFade * hasDraft;

  // Close-up fine comb-chisel striations along the Herodian drafted margin border only.
  float chiselFade = (1.0 - smoothstep(0.003, 0.012, fwMax)) * marginMask;
  float chiselAxis = dX < dY ? y * 145.0 : s * 145.0;
  float chisel = sin(chiselAxis) * chiselFade * 0.022;

  // Tier-specific restrained Jerusalem limestone palette (all strictly matte, linear luminance Y >= 0.55).
  float jitterAmp = tier == 1 ? 0.120 : (tier == 2 ? 0.095 : ${P.lightJitter.toFixed(4)});
  float lum = 1.0 + (h1 - 0.5) * jitterAmp;
  vec3 warmShift = vec3(1.0) + vec3(${P.warmJitter.toFixed(4)}, ${(P.warmJitter * 0.25).toFixed(4)}, ${(-P.warmJitter * 1.15).toFixed(4)}) * (h2 - 0.5);
  vec3 tierTint = tier == 0
    ? vec3(1.0)
    : (tier == 1 ? vec3(0.985, 0.935, 0.865) : vec3(1.035, 1.015, 0.975));
  float jDark = tier == 1 ? 0.50 : (tier == 2 ? 0.42 : ${P.jointDarken.toFixed(3)});

  outH.cell = cell;
  outH.local = vec2(sLocal, yLocal);
  outH.size = vec2(blockW, blockH);
  outH.isMaster = isMasterCourse ? 1.0 : 0.0;
  outH.joint = jointMask;
  outH.margin = marginMask;
  outH.crease = creaseMask;
  outH.ao = clamp(1.0 - jointMask * jDark - creaseMask * ${P.creaseAO.toFixed(3)}, 0.42, 1.0);
  outH.slope = slope;
  outH.tone = warmShift * lum * tierTint;
  outH.chisel = chisel;
  outH.roughBias = tier == 1 ? 0.045 : (tier == 2 ? 0.010 : 0.0);
  return outH;
}

/** Map local stone metres into a non-mirrored, tangent-consistent joint-free interior crop of a random 4x8 limestone photo block. */
vec2 tbHerodianGrainUv(vec2 cell, vec2 local, vec2 size, vec4 lattice) {
  float cols = max(lattice.x, 1.0);
  float rows = max(lattice.y, 1.0);
  float cx = floor(tbHHash2(cell + vec2(7.3, 19.1)) * cols);
  float cy = floor(tbHHash2(cell + vec2(31.7, 11.9)) * rows);
  float joint = mod(cy, 2.0) < 0.5 ? lattice.z : lattice.w;
  // Strictly monotone (+X, +Y) sub-window inside the pure joint-free central boss [0.24..0.76] x [0.28..0.72]:
  // zero UV mirroring (so tangent-space normal maps never flip handedness) and zero photo-grid mortar seams.
  float uFrac = min(size.x / 3.7, 1.0);
  float vFrac = min(size.y / 1.152, 1.0);
  float uNorm = clamp(local.x / max(size.x, 3.7) + tbHHash2(cell + vec2(3.1, 14.7)) * (1.0 - uFrac), 0.0, 1.0);
  float vNorm = clamp(local.y / max(size.y, 1.152) + tbHHash2(cell + vec2(9.7, 23.3)) * (1.0 - vFrac), 0.0, 1.0);
  vec2 inner = vec2(mix(0.24, 0.76, uNorm), mix(0.28, 0.72, vNorm));
  return vec2(fract((cx + inner.x) / cols + joint), fract((cy + inner.y) / rows));
}
`;

export interface HerodianAshlarOptions {
  /** World Y ceiling (metres) above which masonry transitions from Herodian drafted ashlar -> Umayyad -> Mamluk/Ottoman. Defaults to `+1e4` (100% Herodian for Bayis Sheni). */
  readonly herodianTopY?: number;
  /**
   * Optional local-to-canonical-metres scale factor (e.g. `AMAH = 0.48` on Bayis Sheni's scaled
   * Temple Mount `site.solids` mesh). When `> 0`, coursing evaluates `transformed * localCoordScale`
   * so physical course setback ledges remain 100% locked to shader course joints across all 3 amah
   * standards (48 cm, 54 cm, 57.6 cm). Defaults to `0` (world-metre `vTbMacro` for Today's Platform).
   */
  readonly localCoordScale?: number;
}

/**
 * Upgrade a cloned `jerusalemLimestone` retaining-wall material with the procedural
 * Herodian Drafted-Margin Ashlar & Historical Stratigraphy overlay (WebGL2 GLSL) and register
 * metadata for the matching WebGPU TSL bridge (`tb-herodian-ashlar`, 0 `tslFallbackSites`).
 */
export function addHerodianDraftedAshlar(
  material: THREE.MeshStandardMaterial,
  options?: HerodianAshlarOptions,
): THREE.MeshStandardMaterial {
  const herodianTopY = options?.herodianTopY ?? P.defaultHerodianTopY;
  const localCoordScale = options?.localCoordScale ?? 0;
  const uHerodianTopY = { value: herodianTopY };
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = function (this: THREE.MeshStandardMaterial | undefined, shader, renderer) {
    if (typeof prevCompile === 'function') {
      prevCompile.call(this, shader, renderer);
    }
    shader.uniforms.uTbHerodianDetail = SHARED_DETAIL_MAPS.herodianDetail;
    shader.uniforms.uTbHerodianTopY = uHerodianTopY;

    if (localCoordScale > 0) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTbHLocalPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvTbHLocalPos = transformed * ${localCoordScale.toFixed(6)};`,
        );
    }

    let frag = shader.fragmentShader;
    const localVarDecl = localCoordScale > 0 ? 'varying vec3 vTbHLocalPos;\n' : '';
    // Inject Herodian ashlar functions right after `#include <common>` declarations.
    if (frag.includes('vec2 tbStoneMove(')) {
      frag = frag.replace('vec2 tbStoneMove(', `${localVarDecl}${GLSL_HERODIAN_ASHLAR}\nvec2 tbStoneMove(`);
    } else {
      frag = frag.replace('#include <common>', `#include <common>\n${localVarDecl}${GLSL_HERODIAN_ASHLAR}`);
    }

    const posExpr = localCoordScale > 0 ? 'vTbHLocalPos' : 'vTbMacro';
    // Evaluate Herodian block + joint-free interior grain UV immediately after `tbCamDist` is computed.
    const herodianEvalHeader = /* glsl */ `
      float tbCamDist = length(tbCamVec);
      // Right-handed wall tangent matching applyBoxUV (+u = cross(UP, N) = (N.z, 0, -N.x); +v = cross(N, T) = +Y)
      // so dot(grainTangent, boxUvTangent) == +1.00 across all 4 cardinal walls (South, North, East, West).
      vec3 tbHWallT = vec3(tbWorldN.z, 0.0, -tbWorldN.x);
      float tbHTLen = length(tbHWallT);
      tbHWallT = tbHTLen > 1e-4 ? tbHWallT / tbHTLen : vec3(1.0, 0.0, 0.0);
      vec3 tbHWallB = normalize(cross(tbWorldN, tbHWallT));
      vec3 tbHCoord = ${posExpr};
      float tbHS = dot(tbHCoord.xz, tbHWallT.xz);
      float tbHY = tbHCoord.y;
      vec2 tbHWorldSY = vec2(tbHS, tbHY);
      vec2 tbHFwSY = clamp(fwidth(tbHWorldSY), vec2(1e-4), vec2(0.45));
      // Exact crop gradient scale: [0.24..0.76] / 4 cols = 0.130 over 3.7 m mean width; [0.28..0.72] / 8 rows = 0.055 over 1.14 m mean course height.
      vec2 tbHGrainScale = vec2(0.130 / 3.7, 0.055 / 1.14);
      vec2 tbHGrainDx = clamp(dFdx(tbHWorldSY * tbHGrainScale), vec2(-0.12), vec2(0.12));
      vec2 tbHGrainDy = clamp(dFdy(tbHWorldSY * tbHGrainScale), vec2(-0.12), vec2(0.12));
      float tbHWallMask = (1.0 - smoothstep(0.42, 0.76, abs(tbWorldN.y))) * step(0.5, uTbHerodianDetail);
      float tbHActive = 0.0;
      float tbHProcFallback = 0.0;
      vec2 tbHGrainUv = vec2(0.5);
      vec3 tbHProcCol = vec3(0.79, 0.68, 0.48);
      float tbHProcRough = 0.85;
      TbHerodianHit tbH;
      tbH.cell = vec2(0.0);
      tbH.local = vec2(0.0);
      tbH.size = vec2(3.7, 1.152);
      tbH.isMaster = 0.0;
      tbH.joint = 0.0;
      tbH.margin = 0.0;
      tbH.crease = 0.0;
      tbH.ao = 1.0;
      tbH.slope = vec2(0.0);
      tbH.tone = vec3(1.0);
      tbH.chisel = 0.0;
      tbH.roughBias = 0.0;
      if (tbHWallMask > 0.01) {
        float tbHWob = tbHWobble(tbHS, tbHY);
        tbH = tbEvalHerodianAshlar(tbHS, tbHY, tbHFwSY, tbHWob, uTbHerodianTopY);
        tbHActive = tbHWallMask;
        #ifdef USE_MAP
          if (uTbLattice.x > 0.5) {
            tbHGrainUv = tbHerodianGrainUv(tbH.cell, tbH.local, tbH.size, uTbLattice);
          } else {
            // Procedural fallback when photo atlas is blocked/delayed: synthesize seam-free warm
            // Jerusalem limestone grain (linear Y ~0.68 >= 0.55) instead of sampling limestonePainter's brick grid.
            tbHProcFallback = tbHActive;
            float tbHProcG1 = tbHNoise2(vec2(tbHS * 0.65, tbHY * 2.4) + tbH.cell * 1.7);
            float tbHProcG2 = tbHNoise2(vec2(tbHS * 3.8, tbHY * 4.6) + tbH.cell * 3.1);
            float tbHProcG = (tbHProcG1 * 0.62 + tbHProcG2 * 0.38) - 0.5;
            tbHProcCol = vec3(0.79, 0.68, 0.48) * (1.0 + tbHProcG * 0.11);
            tbHProcRough = clamp(0.85 - tbHProcG * 0.08 + tbH.roughBias, ${P.roughMin.toFixed(2)}, 0.94);
          }
        #endif
      }
    `;
    frag = frag.replace('float tbCamDist = length(tbCamVec);', herodianEvalHeader);

    // Swap EVERY map, roughnessMap, normalMap (including USE_NORMALMAP_TANGENTSPACE!) & aoMap lookup to our
    // joint-free interior limestone grain when photo is active, or seam-free procedural fallback when photo is absent.
    // Precompute UV derivatives outside the conditional so GPU derivatives stay 100% uniform at bevels/corners.
    const swapSample = (source: string, mapName: string, uvName: string, tag: string, procExpr: string): string => {
      const patterns = [
        `textureGrad( ${mapName}, ${uvName} + tbPomOff, dFdx( ${uvName} ), dFdy( ${uvName} ) )`,
        `texture2D( ${mapName}, ${uvName} + tbPomOff )`,
        `texture2D( ${mapName}, ${uvName} )`,
      ];
      let out = source;
      let count = 0;
      for (const needle of patterns) {
        let searchFrom = 0;
        while (true) {
          const idx = out.indexOf(needle, searchFrom);
          if (idx < 0) break;
          count++;
          const dxVar = `tbH_${tag}${count}_dx`;
          const dyVar = `tbH_${tag}${count}_dy`;
          const lineStart = out.lastIndexOf('\n', idx) + 1;
          const pre = `vec2 ${dxVar} = dFdx( ${uvName} ); vec2 ${dyVar} = dFdy( ${uvName} );\n`;
          const fallbackUv = needle.includes('tbPomOff') ? `( ${uvName} + tbPomOff )` : uvName;
          const texCall = `textureGrad( ${mapName}, tbHActive > 0.5 ? tbHGrainUv : ${fallbackUv}, tbHActive > 0.5 ? tbHGrainDx : ${dxVar}, tbHActive > 0.5 ? tbHGrainDy : ${dyVar} )`;
          const call = `mix( ${texCall}, ${procExpr}, tbHProcFallback )`;
          out = out.slice(0, lineStart) + pre + out.slice(lineStart, idx) + call + out.slice(idx + needle.length);
          searchFrom = lineStart + pre.length + (idx - lineStart) + call.length;
        }
      }
      return out;
    };
    frag = swapSample(frag, 'map', 'vMapUv', 'm', 'vec4( tbHProcCol, 1.0 )');
    frag = swapSample(frag, 'roughnessMap', 'vRoughnessMapUv', 'r', 'vec4( 0.0, tbHProcRough, 0.0, 1.0 )');
    frag = swapSample(frag, 'normalMap', 'vNormalMapUv', 'n', 'vec4( 0.5, 0.5, 1.0, 1.0 )');
    frag = swapSample(frag, 'aoMap', 'vAoMapUv', 'a', 'vec4( 1.0 )');

    // Suppress the old uniform 4x8 per-block tint when procedural Herodian coursing is active, and apply Herodian tone + drafted-margin shading.
    frag = frag.replace(
      'if (uTbLattice.x > 0.0) {\n          vec2 tbPerPixel',
      'if (uTbLattice.x > 0.0 && tbHActive < 0.5) {\n          vec2 tbPerPixel',
    );
    frag = frag.replace(
      '// Phase 2: distance-faded micro-grain mineral depth',
      /* glsl */ `if (tbHActive > 0.01) {
          vec3 tbHCol = diffuseColor.rgb * tbH.tone;
          tbHCol *= 1.0 + tbH.margin * ${P.marginLift.toFixed(3)} + tbH.chisel;
          tbHCol *= tbH.ao;
          diffuseColor.rgb = mix(diffuseColor.rgb, tbHCol, tbHActive);
        }
        // Phase 2: distance-faded micro-grain mineral depth`,
    );

    // Keep matte limestone roughness (~0.80-0.90 on dressed Herodian faces, up to 0.94 on weathered Umayyad, 0.95 inside mortar joints).
    frag = frag.replace(
      '// Phase 1: geometric specular anti-aliasing',
      /* glsl */ `if (tbHActive > 0.01) {
          float tbHRough = clamp(roughnessFactor, ${P.roughMin.toFixed(2)}, ${P.roughMax.toFixed(2)});
          tbHRough = clamp(tbHRough + tbH.margin * 0.035 + tbH.chisel * 0.5 + tbH.roughBias, ${P.roughMin.toFixed(2)}, 0.94);
          tbHRough = mix(tbHRough, ${P.jointRough.toFixed(2)}, tbH.joint);
          roughnessFactor = mix(roughnessFactor, tbHRough, tbHActive);
        }
        // Phase 1: geometric specular anti-aliasing`,
    );

    // Perturb view-space normal strictly in the orthonormal view-space wall tangent frame (viewWallT, viewWallB).
    frag = frag.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>',
    );
    const rainMarker = '#ifndef TB_INDOOR_SURFACE\n        if (uTbWeatherRain > 0.01 && tbPool > 0.001)';
    if (frag.includes(rainMarker)) {
      frag = frag.replace(
        rainMarker,
        /* glsl */ `if (tbHActive > 0.01) {
          vec3 tbHViewT = normalize(mat3(viewMatrix) * tbHWallT);
          vec3 tbHViewB = normalize(mat3(viewMatrix) * tbHWallB);
          normal = normalize(normal - tbHViewT * (tbH.slope.x * tbHActive) - tbHViewB * (tbH.slope.y * tbHActive));
        }
        ${rainMarker}`,
      );
    }

    // Apply dry-joint & margin-crease AO cleanly to direct & indirect lighting.
    const creviceMarker = 'float tbCrevice = mix(1.0, ambientOcclusion,';
    if (frag.includes(creviceMarker)) {
      frag = frag.replace(
        creviceMarker,
        `ambientOcclusion *= mix(1.0, tbH.ao, tbHActive);\n          ${creviceMarker}`,
      );
    }

    shader.fragmentShader = frag;
  };

  material.customProgramCacheKey = () => (localCoordScale > 0 ? 'tb-herodian-ashlar-local' : 'tb-herodian-ashlar');
  material.userData.tsl = {
    ...(typeof material.userData.tsl === 'object' && material.userData.tsl ? material.userData.tsl : {}),
    kind: 'herodian-ashlar',
    herodianAshlar: true,
    herodianTopY,
    herodianCoordScale: localCoordScale,
  };
  material.needsUpdate = true;
  return material;
}

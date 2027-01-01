/**
 * Full Modern Jerusalem — Lazy-Loaded Spatial Chunk-Streamed Cityscape (`bayis_shlishi` + `present_only`).
 *
 * Streams Greater Jerusalem (`±6.5 km` around Even HaShtiyah) from compact `JMCH` v1 binary chunks
 * generated from free OpenFreeMap Z14 open data:
 *   - 35,000–48,000 deduplicated 3D Jerusalem buildings (flat limestone, star-shaped terracotta roofs, civic & towers)
 *   - ~2,200+ km of runtime-draped OSM avenues, streets, paths, Jerusalem Light Rail & heavy rail
 *   - Tens of thousands of per-chunk spatially culled instanced trees with 2-level distance LODs
 *   - 5 new hero modern landmarks complementing (never duplicating) the landmarks in `jerusalemCity.ts`:
 *       1. Mahane Yehuda Shuk
 *       2. Mamilla Avenue (Alrov Promenade)
 *       3. Waldorf Astoria / Historic Palace Hotel (exact OSM 26–28 Agron St footprint)
 *       4. Teddy Stadium & Pais Arena (Malha)
 *       5. David Citadel Hotel Crescent (King David Street)
 *
 * Strict engine & WebGPU guardrails:
 *   - Dynamically imported ONLY when Modern Jerusalem is active (`0` cold-boot cost)
 *   - 100% pure `MeshStandardMaterial` (`0` `ShaderMaterial`, `0` custom `onBeforeCompile`, `0` WebGPU TSL fallbacks)
 *   - `0` `THREE.PointLight` constructors, `TB_NO_POINT_LIGHTS: ''` on every material
 *   - `THREE.FrontSide` on every material (`0` `DoubleSide`)
 *   - 100% indexed `BufferGeometry` (zero non-indexed conversions), exact-sized typed arrays (zero oversized subarray pinning)
 *   - Dynamic sacred-boundary filtering (`shownMountHalf()` + `amahStandard` 48 / 54 / 57.6 cm)
 *   - Per-request AbortController cancellation, bounded backoff / permanent 4xx give-up, and leak-free `.dispose()`
 */
import * as THREE from 'three';
import { SHILOACH } from '../data/chizkiyahuTunnel';
import { IndexedGeometryBuilder, IndexedTemplateCache } from '../engine/indexedGeometry';
import { drain, type Steps } from '../engine/steps';
import {
  drawnTerrainHeightAt,
  onTerrainGradeChange,
  polarGridMinHeightAt,
  shownMountHalf,
  terrainHeightAt,
  type MountApproachSpec,
  type QualityPreset,
} from '../engine/scene';
import {
  HERODIAN_WALLS_AMOS,
  HERODIAN_WORLD_METERS,
  TODAY_MOUNT,
  offsetToWorldMeters,
  type Point2,
} from '../data/herodianMount';
import { BASE_AMAH_METERS, SACRED_POINT_X } from '../data/units';

// ---------------------------------------------------------------------------
// Public Types & Manifest Schema
// ---------------------------------------------------------------------------

export interface ModernChunkManifestEntry {
  readonly id: string;
  readonly file: string;
  readonly gx: number;
  readonly gz: number;
  readonly originX: number;
  readonly originZ: number;
  readonly minDistFromMount: number;
  readonly maxDistFromMount: number;
  readonly bytes: number;
  readonly buildings: number;
  readonly roadPolylines: number;
  readonly roadKm: number;
  readonly trees: number;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
}

export interface ModernCityManifest {
  readonly version: number;
  readonly format: 'JMCH';
  readonly anchor: { readonly lat: number; readonly lon: number; readonly x: number; readonly z: number };
  readonly radiusMeters: number;
  readonly chunkSizeMeters: number;
  readonly totals: {
    readonly chunks: number;
    readonly buildings: number;
    readonly roadPolylines: number;
    readonly roadKm: number;
    readonly trees: number;
    readonly totalBytes: number;
  };
  readonly chunks: readonly ModernChunkManifestEntry[];
}

export interface SacredBoundaryOptions {
  /** Half-side of Har HaBayis in canonical amos (250 for 500x500 amah, 1500 for 500-reed). */
  readonly mountHalfAmos?: number;
  /** Length of one amah in meters (0.48, 0.54, or 0.576). */
  readonly amahMeters?: number;
  /** Additional horizontal safety margin beyond the sacred boundary wall (m). Default 2.0. */
  readonly clearanceMeters?: number;
}

export interface Rect2 {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ExclusionZone {
  readonly id: string;
  readonly poly: readonly Point2[];
  readonly pad: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface DecodeJmchOptions {
  /** True when scene terrain renders coarse stride-2 polar triangles (`low` / `ultra_low`). */
  readonly coarseTerrain?: boolean;
  /** Active sacred Har HaBayis exclusion rectangle in world meters. */
  readonly sacredRect?: Rect2 | null;
  /** Maximum road class code to emit (`0..7`). Defaults to `7` (all). */
  readonly maxRoadClass?: number;
  /** Minimum building footprint area (m^2) to keep on ultra-lean mobile tiers. Defaults to `0`. */
  readonly minBuildingAreaSqM?: number;
}

export interface ModernJerusalemFullOptions {
  /** Base URL ending with `/` where `manifest.json` and `chunks/*.bin` live. */
  readonly baseUrl?: string;
  /** Optional custom fetch function (supports Node headless verification or custom caches). */
  readonly fetcher?: (url: string, signal?: AbortSignal) => Promise<Response>;
  /** Initial quality tier (updated dynamically via `update()`). */
  readonly quality?: QualityPreset;
  /** Optional initial active sacred boundary (`harHabayis` Shittah & `amahStandard`). */
  readonly sacredBoundary?: SacredBoundaryOptions;
  /** Optional callback fired whenever a streamed chunk mounts into the scene graph. */
  readonly onChunkLoaded?: (chunkId: string, chunkGroup: THREE.Group) => void;
  /** Optional lazy 8x8 hemi-octahedral impostor provider for distant city trees beyond silhouette cutoff. */
  readonly impostorFactory?: (
    archetype: 'judean_cypress' | 'judean_olive',
    qualityOverride?: QualityPreset,
  ) => Promise<{ geometry: THREE.BufferGeometry; material: THREE.Material; release?: () => void } | null>;
  /** Include the outer 4.54–6.90 km hillside skirt supporting Malha/Gilo/Ramot/Pisgat Ze'ev. Default `true`. */
  readonly includeOuterTerrainSkirt?: boolean;
}

export interface ModernJerusalemFullStats {
  readonly manifestLoaded: boolean;
  readonly totalChunksInManifest: number;
  readonly loadedChunks: number;
  readonly loadingChunks: number;
  readonly buildingsLoaded: number;
  readonly roadKmLoaded: number;
  readonly treesLoaded: number;
  readonly activeTreeInstances: number;
  readonly totalTriangles: number;
  readonly drawCalls: number;
  readonly bufferBytes: number;
  readonly bufferMiB: number;
  readonly visible: boolean;
  readonly quality: QualityPreset;
  readonly nightFactor: number;
  readonly landmarksCount: number;
  readonly treePoolBuilds: number;
}

export interface ModernJerusalemFullController {
  readonly group: THREE.Group;
  readonly landmarksGroup: THREE.Group;
  readonly chunksGroup: THREE.Group;
  readonly treesGroup: THREE.Group;
  readonly manifestReady: Promise<void> | null;
  update(
    cameraWorldPos: THREE.Vector3,
    solarHour: number,
    quality: QualityPreset,
    sacredBoundary?: SacredBoundaryOptions,
  ): void;
  setSacredBoundary(boundary: SacredBoundaryOptions): void;
  setVisible(visible: boolean): void;
  flushPendingLoads(): Promise<void>;
  getStats(): ModernJerusalemFullStats;
  dispose(): void;
}

export interface DecodedJmchChunk {
  readonly originX: number;
  readonly originZ: number;
  readonly buildingCount: number;
  readonly keptBuildings: number;
  readonly roadPolyCount: number;
  readonly treeCount: number;
  readonly wallsGeo: THREE.BufferGeometry | null;
  readonly flatRoofsGeo: THREE.BufferGeometry | null;
  readonly pitchedRoofsGeo: THREE.BufferGeometry | null;
  readonly roadsGeo: THREE.BufferGeometry | null;
  readonly roadNightGeo: THREE.BufferGeometry | null;
  /** Packed stride-5 array: `[x, y, z, scale, kindByte]` per filtered, terrain-grounded tree. */
  readonly treeRecords: Float32Array;
  readonly triangles: number;
  readonly bufferBytes: number;
}

// ---------------------------------------------------------------------------
// Single-Source-of-Truth Polar Terrain & Outer Skirt Exact Triangle Sampling
// ---------------------------------------------------------------------------

/**
 * Polar outer hillside skirt bridging `TERRAIN_RADIUS = 4600 m` out to `6900 m`
 * so Malha, Gilo, Ramot, and Pisgat Ze'ev sit on continuous sculpted Judean hills.
 */
export const OUTER_SKIRT_SPEC = {
  angularSegs: 192,
  radialSegs: 34,
  rTuck: 4540,
  rJoin: 4600,
  rOuter: 6900,
} as const;

const MAIN_TERRAIN_AROUND = 192;
const MAIN_TERRAIN_RINGS = 96;
const MAIN_TERRAIN_INNER = 112;
const MAIN_TERRAIN_OUTER = 4600;
const MAIN_TERRAIN_LOG_SPAN = Math.log(MAIN_TERRAIN_OUTER / MAIN_TERRAIN_INNER);
/** Polar rings `0..66` span `r <= ~1450 m`, covering the entire Modern Jerusalem road-grade box. */
const MAIN_GRADED_MAX_RING = 66;

const POLAR_COS = new Float64Array(MAIN_TERRAIN_AROUND);
const POLAR_SIN = new Float64Array(MAIN_TERRAIN_AROUND);
for (let a = 0; a < MAIN_TERRAIN_AROUND; a++) {
  const ang = (a / MAIN_TERRAIN_AROUND) * Math.PI * 2;
  POLAR_COS[a] = Math.cos(ang);
  POLAR_SIN[a] = Math.sin(ang);
}

const MAIN_RING_RADII = new Float64Array(MAIN_TERRAIN_RINGS + 1);
for (let r = 0; r <= MAIN_TERRAIN_RINGS; r++) {
  MAIN_RING_RADII[r] = MAIN_TERRAIN_INNER * Math.pow(MAIN_TERRAIN_OUTER / MAIN_TERRAIN_INNER, r / MAIN_TERRAIN_RINGS);
}

function outerSkirtRadiusAtRing(r: number): number {
  const { radialSegs, rTuck, rJoin, rOuter } = OUTER_SKIRT_SPEC;
  if (r <= 0) return rTuck;
  if (r === 1) return rJoin;
  const t = (r - 1) / (radialSegs - 1);
  return rJoin + (rOuter - rJoin) * t;
}

const COARSE_CHORD_JOIN_RADIUS = OUTER_SKIRT_SPEC.rJoin * Math.cos(Math.PI / (MAIN_TERRAIN_AROUND / 2));

const SKIRT_RING_RADII = new Float64Array(OUTER_SKIRT_SPEC.radialSegs + 1);
for (let r = 0; r <= OUTER_SKIRT_SPEC.radialSegs; r++) {
  SKIRT_RING_RADII[r] = outerSkirtRadiusAtRing(r);
}

function skirtRingRadius(r: number, a: number, coarse: boolean): number {
  if (coarse && r === 1 && (a & 1) === 1) return COARSE_CHORD_JOIN_RADIUS;
  return SKIRT_RING_RADII[r]!;
}

// Lazily populated exact vertex-height caches for scene.ts polar mesh (192x97) and fine/coarse outer skirt (192x35).
const mainPolarYCache = new Float64Array((MAIN_TERRAIN_RINGS + 1) * MAIN_TERRAIN_AROUND).fill(Number.NaN);
const skirtPolarYCacheFine = new Float64Array((OUTER_SKIRT_SPEC.radialSegs + 1) * OUTER_SKIRT_SPEC.angularSegs).fill(Number.NaN);
const skirtPolarYCacheCoarse = new Float64Array((OUTER_SKIRT_SPEC.radialSegs + 1) * OUTER_SKIRT_SPEC.angularSegs).fill(Number.NaN);

onTerrainGradeChange(() => {
  mainPolarYCache.fill(Number.NaN, 0, (MAIN_GRADED_MAX_RING + 1) * MAIN_TERRAIN_AROUND);
});

function getMainPolarY(r: number, a: number): number {
  const ai = ((a % MAIN_TERRAIN_AROUND) + MAIN_TERRAIN_AROUND) % MAIN_TERRAIN_AROUND;
  const idx = r * MAIN_TERRAIN_AROUND + ai;
  let y = mainPolarYCache[idx]!;
  if (Number.isNaN(y)) {
    const rad = MAIN_RING_RADII[r]!;
    const wx = POLAR_COS[ai]! * rad;
    const wz = POLAR_SIN[ai]! * rad;
    y = r <= MAIN_GRADED_MAX_RING ? drawnTerrainHeightAt(wx, wz, false) : terrainHeightAt(wx, wz);
    mainPolarYCache[idx] = y;
  }
  return y;
}

function triBarycentricYFlat(
  x: number,
  z: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): number | null {
  const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(det) < 1e-9) return null;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
  const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
  const w = 1 - u - v;
  return u >= -1e-7 && v >= -1e-7 && w >= -1e-7 ? u * ay + v * by + w * cy : null;
}

/**
 * Exact barycentric elevation of the rendered `scene.ts` polar terrain mesh triangle at `(x, z)`
 * for fine (`stride=1`) or coarse (`stride=2`). Returns `null` strictly outside the actual
 * rendered 192-gon / 96-gon chord polygon (e.g. `4597.53..4600 m` coarse chord gaps or `> 4600 m`).
 */
export function mainTerrainTriHeightAt(x: number, z: number, coarse = false): number | null {
  const rad = Math.hypot(x, z);
  if (rad < MAIN_TERRAIN_INNER * 0.999 || rad > MAIN_TERRAIN_OUTER + 0.05) return null;
  // Tiny Ir David Shiloach rock-cut ledge applies post-interpolation clamping inside scene.ts (refinePoolRim)
  if (x >= SHILOACH.x - 10 && x <= SHILOACH.x + 28 && z >= SHILOACH.z - 65 && z <= SHILOACH.z + 5) {
    return drawnTerrainHeightAt(x, z, coarse);
  }

  const stride = coarse ? 2 : 1;
  let ang = Math.atan2(z, x);
  if (ang < 0) ang += Math.PI * 2;
  const af = (ang / (Math.PI * 2)) * MAIN_TERRAIN_AROUND;
  const aBase = (Math.floor(af / stride) * stride) % MAIN_TERRAIN_AROUND;
  const rf = (Math.log(Math.max(MAIN_TERRAIN_INNER, rad) / MAIN_TERRAIN_INNER) / MAIN_TERRAIN_LOG_SPAN) * MAIN_TERRAIN_RINGS;
  const rBase = Math.min(MAIN_TERRAIN_RINGS - stride, Math.max(0, Math.floor(rf / stride) * stride));

  const testCell = (r0: number, a0: number): number | null => {
    if (r0 < 0 || r0 + stride > MAIN_TERRAIN_RINGS) return null;
    const r1 = r0 + stride;
    const a1 = (a0 + stride) % MAIN_TERRAIN_AROUND;
    const rad0 = MAIN_RING_RADII[r0]!;
    const rad1 = MAIN_RING_RADII[r1]!;
    const c0 = POLAR_COS[a0]!;
    const s0 = POLAR_SIN[a0]!;
    const c1 = POLAR_COS[a1]!;
    const s1 = POLAR_SIN[a1]!;

    const x00 = c0 * rad0, z00 = s0 * rad0, y00 = getMainPolarY(r0, a0);
    const x01 = c1 * rad0, z01 = s1 * rad0, y01 = getMainPolarY(r0, a1);
    const x10 = c0 * rad1, z10 = s0 * rad1, y10 = getMainPolarY(r1, a0);
    const x11 = c1 * rad1, z11 = s1 * rad1, y11 = getMainPolarY(r1, a1);

    return (
      triBarycentricYFlat(x, z, x00, y00, z00, x01, y01, z01, x10, y10, z10) ??
      triBarycentricYFlat(x, z, x01, y01, z01, x11, y11, z11, x10, y10, z10)
    );
  };

  const hit =
    testCell(rBase, aBase) ??
    testCell(rBase + stride, aBase) ??
    testCell(rBase - stride, aBase);
  if (hit !== null) return hit;

  const aPrev = (aBase - stride + MAIN_TERRAIN_AROUND) % MAIN_TERRAIN_AROUND;
  const aNext = (aBase + stride) % MAIN_TERRAIN_AROUND;
  return (
    testCell(rBase, aNext) ??
    testCell(rBase, aPrev) ??
    testCell(rBase + stride, aNext) ??
    testCell(rBase + stride, aPrev)
  );
}

function getOuterSkirtY(r: number, a: number, coarse = false): number {
  const { angularSegs } = OUTER_SKIRT_SPEC;
  const ai = ((a % angularSegs) + angularSegs) % angularSegs;
  const idx = r * angularSegs + ai;
  const cache = coarse ? skirtPolarYCacheCoarse : skirtPolarYCacheFine;
  let y = cache[idx]!;
  if (Number.isNaN(y)) {
    const rad = skirtRingRadius(r, ai, coarse);
    const wx = POLAR_COS[ai]! * rad;
    const wz = POLAR_SIN[ai]! * rad;
    if (r === 0) {
      // Tuck ring 0 strictly below BOTH fine & coarse main terrain triangles at vertex AND flanking chord midpoints
      // so the inner skirt edge never pokes up through diagonal valleys in mainTerrain around r = 4539–4540 m!
      const mFine = mainTerrainTriHeightAt(wx, wz, false);
      const mCoarse = mainTerrainTriHeightAt(wx, wz, true);
      const aPrev = (ai - 1 + angularSegs) % angularSegs;
      const aNext = (ai + 1) % angularSegs;
      const mxP = 0.5 * (wx + POLAR_COS[aPrev]! * rad);
      const mzP = 0.5 * (wz + POLAR_SIN[aPrev]! * rad);
      const mxN = 0.5 * (wx + POLAR_COS[aNext]! * rad);
      const mzN = 0.5 * (wz + POLAR_SIN[aNext]! * rad);
      const minBase = Math.min(
        terrainHeightAt(wx, wz),
        mFine ?? Infinity,
        mCoarse ?? Infinity,
        mainTerrainTriHeightAt(mxP, mzP, false) ?? Infinity,
        mainTerrainTriHeightAt(mxP, mzP, true) ?? Infinity,
        mainTerrainTriHeightAt(mxN, mzN, false) ?? Infinity,
        mainTerrainTriHeightAt(mxN, mzN, true) ?? Infinity,
      );
      y = minBase - 4.0;
    } else if (r === 1) {
      if (coarse && (ai & 1) === 1) {
        // Match exact midpoint elevation of the coarse 96-gon main terrain chord so there is 0 vertical cliff at 4597.5 m!
        const yPrev = getMainPolarY(MAIN_TERRAIN_RINGS, (ai - 1 + angularSegs) % angularSegs);
        const yNext = getMainPolarY(MAIN_TERRAIN_RINGS, (ai + 1) % angularSegs);
        y = 0.5 * (yPrev + yNext) - 0.15;
      } else {
        y = terrainHeightAt(wx, wz) - 0.15;
      }
    } else {
      y = terrainHeightAt(wx, wz);
    }
    cache[idx] = y;
  }
  return y;
}

/**
 * Exact barycentric elevation of the rendered `outerHillsideSkirt` triangle at world `(x, z)`.
 * Returns `null` strictly outside the rendered skirt ring (`r < 4540` chord or `r > 6900`).
 */
export function outerSkirtTriHeightAt(x: number, z: number, coarse = false): number | null {
  const { angularSegs, radialSegs, rTuck, rJoin, rOuter } = OUTER_SKIRT_SPEC;
  const rad = Math.hypot(x, z);
  if (rad < rTuck * 0.998 || rad > rOuter + 0.05) return null;

  let ang = Math.atan2(z, x);
  if (ang < 0) ang += Math.PI * 2;
  const af = (ang / (Math.PI * 2)) * angularSegs;
  const aBase = Math.floor(af) % angularSegs;

  let rBase: number;
  if (rad < rJoin) {
    rBase = 0;
  } else {
    const t = (rad - rJoin) / (rOuter - rJoin);
    rBase = Math.min(radialSegs - 1, 1 + Math.floor(t * (radialSegs - 1)));
  }

  const testRing = (ri: number, a0: number): number | null => {
    if (ri < 0 || ri >= radialSegs) return null;
    const a1 = (a0 + 1) % angularSegs;
    const rad00 = skirtRingRadius(ri, a0, coarse);
    const rad01 = skirtRingRadius(ri, a1, coarse);
    const rad10 = skirtRingRadius(ri + 1, a0, coarse);
    const rad11 = skirtRingRadius(ri + 1, a1, coarse);
    const c0 = POLAR_COS[a0]!;
    const s0 = POLAR_SIN[a0]!;
    const c1 = POLAR_COS[a1]!;
    const s1 = POLAR_SIN[a1]!;

    const x00 = c0 * rad00, z00 = s0 * rad00, y00 = getOuterSkirtY(ri, a0, coarse);
    const x01 = c1 * rad01, z01 = s1 * rad01, y01 = getOuterSkirtY(ri, a1, coarse);
    const x10 = c0 * rad10, z10 = s0 * rad10, y10 = getOuterSkirtY(ri + 1, a0, coarse);
    const x11 = c1 * rad11, z11 = s1 * rad11, y11 = getOuterSkirtY(ri + 1, a1, coarse);

    return (
      triBarycentricYFlat(x, z, x00, y00, z00, x01, y01, z01, x10, y10, z10) ??
      triBarycentricYFlat(x, z, x01, y01, z01, x11, y11, z11, x10, y10, z10)
    );
  };

  const hit =
    testRing(rBase, aBase) ??
    testRing(rBase + 1, aBase) ??
    testRing(rBase - 1, aBase);
  if (hit !== null) return hit;

  const aPrev = (aBase - 1 + angularSegs) % angularSegs;
  const aNext = (aBase + 1) % angularSegs;
  return (
    testRing(rBase, aNext) ??
    testRing(rBase, aPrev) ??
    testRing(rBase + 1, aNext) ??
    testRing(rBase + 1, aPrev)
  );
}

/**
 * Exact barycentric elevation of the rendered `outerHillsideSkirt` triangle at world `(x, z)`.
 * Falls back to `terrainHeightAt` outside the skirt annulus.
 */
export function outerSkirtHeightAt(x: number, z: number, coarse = false): number {
  return outerSkirtTriHeightAt(x, z, coarse) ?? terrainHeightAt(x, z);
}

/**
 * Exact elevation of the uppermost rendered terrain triangle at `(x, z)` — taking
 * `Math.max(mainTerrainTriHeight, outerSkirtTriHeight)` wherever the two meshes overlap
 * (`4540..4600 m`), and falling cleanly onto `outerSkirtTriHeight` inside any 96-gon/192-gon
 * outer chord gap so roads, rail, and trees match real raycasts on BOTH fine and coarse tiers.
 */
export function renderedTerrainHeightAt(x: number, z: number, coarse = false): number {
  const rad = Math.hypot(x, z);
  if (rad < OUTER_SKIRT_SPEC.rTuck - 5) {
    return mainTerrainTriHeightAt(x, z, coarse) ?? drawnTerrainHeightAt(x, z, coarse);
  }
  const mainY = mainTerrainTriHeightAt(x, z, coarse);
  const skirtY = outerSkirtTriHeightAt(x, z, coarse);
  if (mainY !== null && skirtY !== null) {
    return Math.max(mainY, skirtY);
  }
  if (mainY !== null) return mainY;
  if (skirtY !== null) return skirtY;
  return terrainHeightAt(x, z);
}

const _terrainMinMaxScratch = { min: 0, max: 0 };

function renderedTerrainMinMaxInto(x: number, z: number, out: { min: number; max: number }): { min: number; max: number } {
  const cont = terrainHeightAt(x, z);
  const mFine = mainTerrainTriHeightAt(x, z, false);
  const mCoarse = mainTerrainTriHeightAt(x, z, true);
  let min = cont;
  let max = cont;
  if (mFine !== null) {
    if (mFine < min) min = mFine;
    if (mFine > max) max = mFine;
  }
  if (mCoarse !== null) {
    if (mCoarse < min) min = mCoarse;
    if (mCoarse > max) max = mCoarse;
  }
  // Road-graded perimeter terrain (`applyRoadGrade` in scene.ts) is strictly bounded to x∈[-1120..390], z∈[-750..590] (+1 polar cell).
  if (x >= -1220 && x <= 490 && z >= -850 && z <= 690) {
    const pPhoto = polarGridMinHeightAt(x, z, true);
    const pPlain = polarGridMinHeightAt(x, z, false);
    if (pPhoto < min) min = pPhoto;
    if (pPlain < min) min = pPlain;
  }
  if (x * x + z * z >= (OUTER_SKIRT_SPEC.rTuck - 5) * (OUTER_SKIRT_SPEC.rTuck - 5)) {
    const sFine = outerSkirtTriHeightAt(x, z, false);
    const sCoarse = outerSkirtTriHeightAt(x, z, true);
    if (sFine !== null) {
      if (sFine < min) min = sFine;
      if (sFine > max) max = sFine;
    }
    if (sCoarse !== null) {
      if (sCoarse < min) min = sCoarse;
      if (sCoarse > max) max = sCoarse;
    }
  }
  out.min = min;
  out.max = max;
  return out;
}

/** Exact min/max terrain elevation across continuous, fine/coarse polar (incl. road-graded perimeter), and outer skirt triangles. */
export function renderedTerrainMinMaxAt(x: number, z: number): { min: number; max: number } {
  const r = renderedTerrainMinMaxInto(x, z, _terrainMinMaxScratch);
  return { min: r.min, max: r.max };
}

// ---------------------------------------------------------------------------
// 2D Computational Geometry Helpers (Shared by Builder, Runtime & Test Suite)
// ---------------------------------------------------------------------------

/**
 * Converts a local axis-aligned rectangle `[-hx..+hx] x [-hz..+hz]` centered at `(cx, cz)`
 * rotated by Three.js `Matrix4.makeRotationY(yaw)` into its exact 4 world XZ corners.
 * Note Three.js Y-rotation: `worldX = cx + lx*cos(yaw) + lz*sin(yaw)`, `worldZ = cz - lx*sin(yaw) + lz*cos(yaw)`.
 */
export function rectToWorldPoly(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  yaw = 0,
): readonly Point2[] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const pt = (lx: number, lz: number): Point2 => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  return [pt(-hx, -hz), pt(hx, -hz), pt(hx, hz), pt(-hx, hz)];
}

export function pointInPolyXZ(px: number, pz: number, poly: readonly Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0];
    const zi = poly[i]![1];
    const xj = poly[j]![0];
    const zj = poly[j]![1];
    const intersect =
      (zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointToSegDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-10) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const ddx = px - (ax + t * dx);
  const ddz = pz - (az + t * dz);
  return ddx * ddx + ddz * ddz;
}

export function segmentsIntersect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): boolean {
  const orient = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): number =>
    (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const onSeg = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): boolean =>
    rx >= Math.min(px, qx) - 1e-9 &&
    rx <= Math.max(px, qx) + 1e-9 &&
    rz >= Math.min(pz, qz) - 1e-9 &&
    rz <= Math.max(pz, qz) + 1e-9;

  const o1 = orient(ax, az, bx, bz, cx, cz);
  const o2 = orient(ax, az, bx, bz, dx, dz);
  const o3 = orient(cx, cz, dx, dz, ax, az);
  const o4 = orient(cx, cz, dx, dz, bx, bz);

  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return true;
  }
  if (Math.abs(o1) <= 1e-9 && onSeg(ax, az, bx, bz, cx, cz)) return true;
  if (Math.abs(o2) <= 1e-9 && onSeg(ax, az, bx, bz, dx, dz)) return true;
  if (Math.abs(o3) <= 1e-9 && onSeg(cx, cz, dx, dz, ax, az)) return true;
  if (Math.abs(o4) <= 1e-9 && onSeg(cx, cz, dx, dz, bx, bz)) return true;
  return false;
}

export function pointToPolyDistance(px: number, pz: number, poly: readonly Point2[]): number {
  if (pointInPolyXZ(px, pz, poly)) return 0;
  let minD2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d2 = pointToSegDistSq(px, pz, poly[j]![0], poly[j]![1], poly[i]![0], poly[i]![1]);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

export function segmentToPolyDistance(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  poly: readonly Point2[],
): number {
  if (pointInPolyXZ(ax, az, poly) || pointInPolyXZ(bx, bz, poly)) return 0;
  let minD2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const px = poly[j]![0];
    const pz = poly[j]![1];
    const qx = poly[i]![0];
    const qz = poly[i]![1];
    if (segmentsIntersect(ax, az, bx, bz, px, pz, qx, qz)) return 0;
    const d1 = pointToSegDistSq(ax, az, px, pz, qx, qz);
    const d2 = pointToSegDistSq(bx, bz, px, pz, qx, qz);
    const d3 = pointToSegDistSq(px, pz, ax, az, bx, bz);
    if (d1 < minD2) minD2 = d1;
    if (d2 < minD2) minD2 = d2;
    if (d3 < minD2) minD2 = d3;
  }
  return Math.sqrt(minD2);
}

export function polyToPolyDistance(polyA: readonly Point2[], polyB: readonly Point2[]): number {
  for (const p of polyA) {
    if (pointInPolyXZ(p[0], p[1], polyB)) return 0;
  }
  for (const q of polyB) {
    if (pointInPolyXZ(q[0], q[1], polyA)) return 0;
  }
  let minD2 = Infinity;
  for (let i = 0, pi = polyA.length - 1; i < polyA.length; pi = i++) {
    const ax = polyA[pi]![0];
    const az = polyA[pi]![1];
    const bx = polyA[i]![0];
    const bz = polyA[i]![1];
    for (let j = 0, pj = polyB.length - 1; j < polyB.length; pj = j++) {
      const cx = polyB[pj]![0];
      const cz = polyB[pj]![1];
      const dx = polyB[j]![0];
      const dz = polyB[j]![1];
      if (segmentsIntersect(ax, az, bx, bz, cx, cz, dx, dz)) return 0;
      const d1 = pointToSegDistSq(ax, az, cx, cz, dx, dz);
      const d2 = pointToSegDistSq(cx, cz, ax, az, bx, bz);
      if (d1 < minD2) minD2 = d1;
      if (d2 < minD2) minD2 = d2;
    }
  }
  return Math.sqrt(minD2);
}

/** True area-weighted 2D polygon centroid (stays strictly inside convex/star-shaped footprints). */
export function polygonAreaCentroid(ring: readonly Point2[]): { cx: number; cz: number; area: number } {
  let twiceArea = 0;
  let cxSum = 0;
  let czSum = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const cross = a[0] * b[1] - b[0] * a[1];
    twiceArea += cross;
    cxSum += (a[0] + b[0]) * cross;
    czSum += (a[1] + b[1]) * cross;
  }
  if (Math.abs(twiceArea) < 1e-6) {
    let sx = 0;
    let sz = 0;
    for (const p of ring) {
      sx += p[0];
      sz += p[1];
    }
    return { cx: sx / Math.max(1, n), cz: sz / Math.max(1, n), area: 0 };
  }
  return {
    cx: cxSum / (3 * twiceArea),
    cz: czSum / (3 * twiceArea),
    area: Math.abs(twiceArea) * 0.5,
  };
}

/**
 * Verifies a ring is strictly star-shaped about its area-weighted centroid with positive upward (+Y)
 * winding on EVERY fan sector and centroid strictly inside the polygon (>= 0.9 m from every edge).
 * Prevents folded/inverted fan sectors and external apexes on L/U-shaped footprints.
 */
export function isStarShapedPitchedRoof(ring: readonly Point2[]): { ok: boolean; cx: number; cz: number } {
  const n = ring.length;
  if (n < 3) return { ok: false, cx: 0, cz: 0 };
  const { cx, cz, area } = polygonAreaCentroid(ring);
  if (area < 24 || !pointInPolyXZ(cx, cz, ring)) return { ok: false, cx, cz };

  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    // Edge-to-centroid clearance
    if (pointToSegDistSq(cx, cz, a[0], a[1], b[0], b[1]) < 0.81) {
      return { ok: false, cx, cz };
    }
    // Upward (+Y) fan triangle cross product: (b - a) × (centroid - a) -> Y = (bz - az)*(cx - ax) - (bx - ax)*(cz - az)
    const ny = (b[1] - a[1]) * (cx - a[0]) - (b[0] - a[0]) * (cz - a[1]);
    if (ny <= 0.25) {
      return { ok: false, cx, cz };
    }
  }
  return { ok: true, cx, cz };
}

function makeExclusionZone(id: string, poly: readonly Point2[], pad: number): ExclusionZone {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of poly) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minZ) minZ = p[1];
    if (p[1] > maxZ) maxZ = p[1];
  }
  return { id, poly, pad, minX, maxX, minZ, maxZ };
}

// ---------------------------------------------------------------------------
// Active Sacred Boundary Calculation (`harHabayis` Shittah & `amahStandard`)
// ---------------------------------------------------------------------------

/**
 * Exact world-meter bounding box of the active Har HaBayis sacred boundary,
 * pivoted on Even HaShtiyah (`SACRED_POINT_X = -124 amos`) per `templeAmosToWorldMeters`.
 */
export function computeSacredBoundaryRect(
  mountHalfAmos: number,
  amahMeters = BASE_AMAH_METERS,
  clearanceMeters = 2.0,
): Rect2 {
  const scale = amahMeters / BASE_AMAH_METERS;
  const pivotShiftX = BASE_AMAH_METERS * SACRED_POINT_X * (1 - scale);
  const halfM = mountHalfAmos * amahMeters;
  return {
    minX: pivotShiftX - halfM - clearanceMeters,
    maxX: pivotShiftX + halfM + clearanceMeters,
    minZ: -halfM - clearanceMeters,
    maxZ: halfM + clearanceMeters,
  };
}

function rectToPoly(r: Rect2): readonly Point2[] {
  return [
    [r.minX, r.minZ],
    [r.maxX, r.minZ],
    [r.maxX, r.maxZ],
    [r.minX, r.maxZ],
  ];
}

function rectIntersectsRect(a: Rect2, b: Rect2): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
}

// ---------------------------------------------------------------------------
// Single-Source-of-Truth Landmark Footprints (17 Existing + 5 New Complexes)
// ---------------------------------------------------------------------------

/** David Citadel Hotel curved crescent segments (shared by builder geometry AND exclusion polygons). */
const DAVID_CITADEL_CENTER = { x: -1218.0, z: 132.0, arcSegs: 7, arcRadius: 78, baseYaw: -0.30 } as const;

function getDavidCitadelSegments(): Array<{ sx: number; sz: number; yaw: number }> {
  const { x: dx, z: dz, arcSegs, arcRadius, baseYaw } = DAVID_CITADEL_CENTER;
  const out: Array<{ sx: number; sz: number; yaw: number }> = [];
  for (let i = 0; i < arcSegs; i++) {
    const a = -0.52 + (i / (arcSegs - 1)) * 1.04 + baseYaw;
    const sx = dx + Math.cos(a) * arcRadius - Math.cos(baseYaw) * arcRadius;
    const sz = dz + Math.sin(a) * arcRadius - Math.sin(baseYaw) * arcRadius;
    out.push({ sx, sz, yaw: -a });
  }
  return out;
}

/** Exact coordinates of the 5 new hero landmark complexes (true OSM locations; zero church landmarks). */
export const NEW_HERO_LANDMARKS = {
  mahaneYehuda: { id: 'mahane_yehuda_shuk', name: 'Mahane Yehuda Shuk', cx: -2204.0, cz: -746.0, hx: 66, hz: 32, yaw: -1.32 },
  mamilla: { id: 'mamilla_avenue', name: 'Mamilla Avenue', cx: -1140.0, cz: 52.0, hx: 92, hz: 22, yaw: -0.22 },
  // True OSM Waldorf Astoria Jerusalem (26–28 Agron St / Historic Palace Hotel, OSM way 157551044)
  waldorfAstoria: { id: 'waldorf_astoria', name: 'Waldorf Astoria (Palace Hotel)', cx: -1360.0, cz: 79.5, hx: 36, hz: 28, yaw: 0.54 },
  teddyStadium: { id: 'teddy_stadium', name: 'Teddy Stadium', cx: -4276.1, cz: 3000.8, hx: 98, hz: 78, yaw: 0.0 },
  paisArena: { id: 'pais_arena', name: 'Pais Arena', cx: -3966.3, cz: 2983.3, hx: 60, hz: 48, yaw: -0.16 },
  davidCitadel: { id: 'david_citadel', name: 'David Citadel Hotel', cx: DAVID_CITADEL_CENTER.x, cz: DAVID_CITADEL_CENTER.z },
} as const;

export const MODERN_HERO_LANDMARK_IDS = [
  'mahane_yehuda_shuk',
  'mamilla_avenue',
  'waldorf_astoria',
  'teddy_stadium_pais_arena',
  'david_citadel',
] as const;

/** Exact transformed exclusion footprints for existing landmarks in `src/builders/jerusalemCity.ts` (zero church landmarks). */
export const EXISTING_LANDMARK_EXCLUSIONS: readonly ExclusionZone[] = [
  makeExclusionZone('existing:hurva', rectToWorldPoly(-439.4, 307.0, 12, 12, 0), 2.5),
  makeExclusionZone('existing:tiferet_yisrael', rectToWorldPoly(-347.2, 244.5, 13, 13, 0), 2.5),
  makeExclusionZone('existing:tower_of_david_phasael', rectToWorldPoly(-727.6, 166.7 - 15.0, 14, 13, 0), 2.5),
  makeExclusionZone('existing:tower_of_david_keep', rectToWorldPoly(-727.6 - 2.0, 166.7 + 10.0, 20, 16, 0), 2.5),
  makeExclusionZone('existing:damascus_gate', rectToWorldPoly(-524.2, -393.4, 24, 10, 0), 2.5),
  makeExclusionZone('existing:montefiore_windmill', rectToWorldPoly(-1110.9, 711.3, 8, 8, 0), 2.5),
  makeExclusionZone('existing:king_david_hotel', rectToWorldPoly(-1268.9, 409.0, 16, 58, 0), 3.0),
  makeExclusionZone('existing:ymca_tower', rectToWorldPoly(-1392.9, 398.5, 7, 7, 0), 2.5),
  makeExclusionZone('existing:great_synagogue', rectToWorldPoly(-1808.3, 244.5, 24, 21, 0), 3.0),
  makeExclusionZone('existing:knesset', rectToWorldPoly(-2901.3, 154.5, 54, 44, 0), 3.5),
  makeExclusionZone('existing:shrine_of_the_book', rectToWorldPoly(-3135.1, 545.7, 26, 24, 0), 3.0),
  makeExclusionZone('existing:belz_great_synagogue', rectToWorldPoly(-2724.4, -1882.6, 34, 28, 0), 3.0),
  makeExclusionZone('existing:chords_bridge', rectToWorldPoly(-3455.9, -1226.8, 110, 10, -0.35), 2.5),
  makeExclusionZone('existing:mt_scopus_tower', rectToWorldPoly(710.8, -1632.5, 20, 18, 0), 3.0),
  makeExclusionZone('existing:yad_avshalom', rectToWorldPoly(277.4, 106.7, 6, 6, 0), 2.5),
];

/** Exact transformed exclusion footprints for ALL 5 new hero landmark complexes in `modernJerusalemFull.ts`. */
export const NEW_HERO_LANDMARK_EXCLUSIONS: readonly ExclusionZone[] = (() => {
  const L = NEW_HERO_LANDMARKS;
  const zones: ExclusionZone[] = [
    makeExclusionZone('hero:mahane_yehuda', rectToWorldPoly(L.mahaneYehuda.cx, L.mahaneYehuda.cz, L.mahaneYehuda.hx, L.mahaneYehuda.hz, L.mahaneYehuda.yaw), 3.0),
    makeExclusionZone('hero:mamilla_avenue', rectToWorldPoly(L.mamilla.cx, L.mamilla.cz, L.mamilla.hx, L.mamilla.hz, L.mamilla.yaw), 3.0),
    makeExclusionZone('hero:waldorf_astoria', rectToWorldPoly(L.waldorfAstoria.cx, L.waldorfAstoria.cz, L.waldorfAstoria.hx, L.waldorfAstoria.hz, L.waldorfAstoria.yaw), 3.0),
    makeExclusionZone('hero:teddy_stadium', rectToWorldPoly(L.teddyStadium.cx, L.teddyStadium.cz, L.teddyStadium.hx, L.teddyStadium.hz, L.teddyStadium.yaw), 4.0),
    makeExclusionZone('hero:pais_arena', rectToWorldPoly(L.paisArena.cx, L.paisArena.cz, L.paisArena.hx, L.paisArena.hz, L.paisArena.yaw), 4.0),
  ];
  // Individual exact boxes for every arc segment of the David Citadel Hotel crescent
  const dcSegs = getDavidCitadelSegments();
  for (let i = 0; i < dcSegs.length; i++) {
    const seg = dcSegs[i]!;
    zones.push(makeExclusionZone(`hero:david_citadel_${i}`, rectToWorldPoly(seg.sx, seg.sz, 12.2, 9.8, seg.yaw), 3.0));
  }
  return zones;
})();

const ARCHAEOLOGICAL_BOXES: readonly (readonly [string, number, number, number, number])[] = [
  ['arch:ir_david_east_wall', 52, 152, 258, 358],
  ['arch:gihon_spring_tower', 110, 156, 388, 436],
  ['arch:gihon_spring_pool', 38, 68, 538, 566],
  ['arch:ophel_royal_palace', -58, 98, 174, 274],
  ['arch:ophel_mikvaos', -72, 48, 272, 320],
  ['arch:chizkiyahu_outlet', SHILOACH.x - 10, SHILOACH.x + 30, SHILOACH.z - 62, SHILOACH.z + 18],
  ['arch:shiloach_pool_dam', -138, -52, 804, 878],
  ['arch:ezra_shiloach', -46, 22, 594, 666],
  ['arch:palatial_mansion', -380, -354, 308, 336],
  ['arch:lower_plaza_podium', -142, -110, 582, 624],
  ['arch:breichas_yisrael', 23, 109, -319, -275],
  ['arch:bethesda_pools', 36, 98, -430, -322],
  ['arch:struthion_pool', -264, -204, -280, -220],
  ['arch:wilson_hall_kotel_mikveh', -206, -180, 112, 164],
  ['arch:givati_moat', -74, 76, 314, 376],
  ['arch:area_g_stepped_stone', 56, 126, 358, 394],
  ['arch:pilgrimage_road_corridor', -154, -18, 268, 610],
];

/**
 * Builds the complete exact 2D polygon exclusion list used by BOTH the open-data builder
 * and the independent verification suite (Herodian platform + 11 m retaining-wall collar,
 * Chazon Ish 57.6 cm 500-amah square, Kotel Plaza, Davidson Park/Street, Double & Triple Gate
 * Southern Steps, Wilson's Arch western viaduct, 5 Northern Western Wall gate viaducts,
 * all 4 MOUNT_APPROACHES, Ir David/Ophel archaeological zones, and all 17 + 5 landmarks).
 */
export function buildAllExclusionZones(
  mountApproaches: readonly MountApproachSpec[],
): readonly ExclusionZone[] {
  const zones: ExclusionZone[] = [];

  // 1. Exact Herodian Temple Mount retaining enclosure + 11.0 m collar (strictly covers 9.6 m retaining-wall collar)
  zones.push(makeExclusionZone('mount:herodian_perimeter_collar', HERODIAN_WORLD_METERS.perimeter, 11.0));

  // 2. Har HaBayis 500-amah square up through Chazon Ish 57.6 cm ([-132.1..+155.9] x [-144..+144] + margin)
  zones.push(makeExclusionZone('mount:har_habayis_500amah_576', [[-150, -152], [164, -152], [164, 152], [-150, 152]], 2.0));

  // 3. Exact Kotel Prayer Plaza (TODAY_MOUNT.prayerCourt + western stairs)
  const kotelPoly = TODAY_MOUNT.prayerCourt.map(offsetToWorldMeters);
  zones.push(makeExclusionZone('mount:kotel_plaza', kotelPoly, 5.5));

  // 4. Exact Southern Steps (Double & Triple Gate) & Southern Archaeological Park (TODAY_MOUNT.excavations[0])
  const southernStepsPoly = TODAY_MOUNT.excavations[0].map(offsetToWorldMeters);
  zones.push(makeExclusionZone('mount:southern_steps_excavation', southernStepsPoly, 6.0));

  // 5. Exact Davidson Archaeological Park / Robinson's Arch / Herodian Great Street (TODAY_MOUNT.excavations[1])
  const davidsonPoly = TODAY_MOUNT.excavations[1].map(offsetToWorldMeters);
  zones.push(makeExclusionZone('mount:davidson_park_street', davidsonPoly, 6.0));

  // 6. Exact Wilson's Arch & Chain Gate western stepped viaduct approach (0..-64 m west of Wilson's Arch)
  {
    const [wx, wz] = HERODIAN_WORLD_METERS.wilson;
    const yaw = HERODIAN_WALLS_AMOS.westLowerYaw;
    // Local frame in presentDayMount: +X north along wall, -Z west outward; makeRotationY(yaw) maps (lx, lz) -> world
    const cx = wx - 32 * Math.sin(yaw);
    const cz = wz - 32 * Math.cos(yaw);
    zones.push(makeExclusionZone('mount:wilsons_arch_approach', rectToWorldPoly(cx, cz, 14, 34, yaw), 4.0));
  }

  // 7. 5 Northern Western Wall gate viaduct approaches (Ablution, Cotton, Iron, Inspector, Ghawanima)
  {
    const { bend, nw, wilson } = HERODIAN_WORLD_METERS;
    const yawUp = HERODIAN_WALLS_AMOS.westUpperYaw;
    const dx = nw[0] - bend[0];
    const dz = nw[1] - bend[1];
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const uWil = (wilson[0] - bend[0]) * ux + (wilson[1] - bend[1]) * uz;
    for (const [name, off] of [
      ['ablution', 48],
      ['cotton', 86],
      ['iron', 138],
      ['inspector', 196],
      ['ghawanima', 258],
    ] as const) {
      const gx = bend[0] + ux * (uWil + off);
      const gz = bend[1] + uz * (uWil + off);
      const cx = gx - 24 * Math.sin(yawUp);
      const cz = gz - 24 * Math.cos(yawUp);
      zones.push(makeExclusionZone(`mount:west_gate_${name}`, rectToWorldPoly(cx, cz, 7.5, 25, yawUp), 3.0));
    }
  }

  // 8. All 4 permanent MOUNT_APPROACHES (south, north, west, east)
  for (const spec of mountApproaches) {
    const lo = Math.min(spec.from, spec.to) - 16;
    const hi = Math.max(spec.from, spec.to) + 16;
    const hw = spec.halfWidth + 14;
    const poly: readonly Point2[] =
      spec.axis === 'x'
        ? [[lo, spec.cross - hw], [hi, spec.cross - hw], [hi, spec.cross + hw], [lo, spec.cross + hw]]
        : [[spec.cross - hw, lo], [spec.cross + hw, lo], [spec.cross + hw, hi], [spec.cross - hw, hi]];
    zones.push(makeExclusionZone(`mount:approach_${spec.id}`, poly, 2.0));
  }

  // 9. Archaeological excavations & Ir David / Ophel boxes
  for (const [id, x0, x1, z0, z1] of ARCHAEOLOGICAL_BOXES) {
    zones.push(makeExclusionZone(id, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 2.0));
  }

  // 10. All 17 existing landmarks in jerusalemCity.ts
  for (const z of EXISTING_LANDMARK_EXCLUSIONS) zones.push(z);

  // 11. All 5 new hero landmark complexes in modernJerusalemFull.ts
  for (const z of NEW_HERO_LANDMARK_EXCLUSIONS) zones.push(z);

  return zones;
}

// ---------------------------------------------------------------------------
// Tier Budgets & Road Styling Constants (Class 6 = Light Rail, Class 7 = Heavy Rail)
// ---------------------------------------------------------------------------

interface TierBudget {
  readonly loadRadiusM: number;
  readonly evictRadiusM: number;
  readonly maxConcurrent: number;
  readonly maxTrees: number;
  readonly treeLod0DistM: number;
  /** Distance beyond which chunks switch to 1-quad 8x8 hemi-octahedral impostors when atlases are loaded. */
  readonly treeImpostorDistM: number;
  readonly maxRoadClass: number;
  readonly minBuildingAreaSqM: number;
  readonly coarseTerrain: boolean;
}

export const MODERN_TIER_BUDGETS: Record<QualityPreset, TierBudget> = {
  ultra_low: {
    loadRadiusM: 1250,
    evictRadiusM: 1750,
    maxConcurrent: 3,
    maxTrees: 1800,
    treeLod0DistM: 0,
    treeImpostorDistM: 45,
    maxRoadClass: 3,
    minBuildingAreaSqM: 45,
    coarseTerrain: true,
  },
  low: {
    loadRadiusM: 2000,
    evictRadiusM: 2600,
    maxConcurrent: 4,
    maxTrees: 5000,
    treeLod0DistM: 65,
    treeImpostorDistM: 95,
    maxRoadClass: 4,
    minBuildingAreaSqM: 24,
    coarseTerrain: true,
  },
  medium: {
    loadRadiusM: 3800,
    evictRadiusM: 4600,
    maxConcurrent: 5,
    maxTrees: 18000,
    treeLod0DistM: 75,
    treeImpostorDistM: 120,
    maxRoadClass: 7,
    minBuildingAreaSqM: 0,
    coarseTerrain: false,
  },
  high: {
    loadRadiusM: 7000,
    evictRadiusM: 8200,
    maxConcurrent: 6,
    maxTrees: 48000,
    treeLod0DistM: 85,
    treeImpostorDistM: 160,
    maxRoadClass: 7,
    minBuildingAreaSqM: 0,
    coarseTerrain: false,
  },
  ultra: {
    loadRadiusM: 7500,
    evictRadiusM: 9000,
    maxConcurrent: 8,
    maxTrees: 75000,
    treeLod0DistM: 90,
    treeImpostorDistM: 180,
    maxRoadClass: 7,
    minBuildingAreaSqM: 0,
    coarseTerrain: false,
  },
};

export const ROAD_HALF_WIDTHS = [5.6, 4.8, 3.8, 3.0, 2.1, 1.35, 2.2, 2.4] as const;
const ROAD_Y_OFFSETS = [0.42, 0.40, 0.36, 0.32, 0.28, 0.24, 0.44, 0.34] as const;
const ROAD_COLORS_RGB: readonly (readonly [number, number, number])[] = [
  [0.18, 0.19, 0.21], // 0 motorway / trunk asphalt
  [0.21, 0.22, 0.24], // 1 primary avenue asphalt
  [0.26, 0.27, 0.29], // 2 secondary avenue asphalt
  [0.31, 0.31, 0.32], // 3 tertiary street
  [0.37, 0.36, 0.34], // 4 minor / residential street
  [0.64, 0.59, 0.50], // 5 pedestrian / limestone walkway
  [0.44, 0.43, 0.41], // 6 Jerusalem Light Rail trackbed
  [0.29, 0.27, 0.25], // 7 heavy rail ballast / trackbed (distinct from Light Rail)
];

// ---------------------------------------------------------------------------
// Math & Procedural Texture Helpers (Pure RGBA DataTextures — WebGL2/WebGPU/Node Safe)
// ---------------------------------------------------------------------------

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function defaultBaseUrl(): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}data/jerusalem-modern/`;
}

function computeNightFactor(solarHour: number): number {
  const h = ((solarHour % 24) + 24) % 24;
  if (h >= 7.0 && h <= 17.2) return 0;
  if (h > 17.2 && h < 19.6) {
    const t = (h - 17.2) / 2.4;
    return t * t * (3 - 2 * t);
  }
  if (h >= 4.8 && h < 7.0) {
    const t = 1 - (h - 4.8) / 2.2;
    return t * t * (3 - 2 * t);
  }
  return 1;
}

function* createFacadeTextures(): Steps<{
  albedo: THREE.DataTexture;
  emissive: THREE.DataTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
}> {
  const size = 512;
  const albedoData = new Uint8Array(size * size * 4);
  const emissiveData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const cell = 128;
  const courseH = 16;

  for (let y = 0; y < size; y++) {
    if (y % 64 === 0) yield;
    const floorIdx = Math.floor(y / cell);
    const fy = y % cell;
    const courseIdx = Math.floor(y / courseH);
    const cy = y % courseH;
    const courseTint = (hash2d(courseIdx, 19.3) - 0.5) * 14;

    for (let x = 0; x < size; x++) {
      const bayIdx = Math.floor(x / cell);
      const fx = x % cell;
      const o = (y * size + x) * 4;

      const blockW = 32;
      const stagger = (courseIdx & 1) * 16;
      const bx = (x + stagger) % blockW;
      const blockId = Math.floor((x + stagger) / blockW);
      const blockVar = (hash2d(blockId + courseIdx * 17, courseIdx * 7.1) - 0.5) * 14;
      const fineGrain = (hash2d(x * 0.37, y * 0.37) - 0.5) * 8;
      const isMortar = cy === 0 || bx === 0;

      let r = 232 + courseTint + blockVar + fineGrain;
      let g = 224 + courseTint * 0.96 + blockVar * 0.94 + fineGrain;
      let b = 208 + courseTint * 0.90 + blockVar * 0.88 + fineGrain;
      let nx = (hash2d(x * 0.61, y * 0.61) - 0.5) * 0.08;
      let ny = (hash2d(x * 0.43 + 11.7, y * 0.43 + 5.3) - 0.5) * 0.08;
      let rough = 0.86 + (hash2d(blockId * 3.1, courseIdx * 5.7) - 0.5) * 0.06;

      // Dressed limestone ashlar course bevels & mortar joints
      // Note: DataTexture uses flipY = false and JMCH wall V increases UPWARD,
      // so fy = 0 is the floor/bottom of each 128-px story and fy = 127 is the ceiling/top!
      if (isMortar) {
        r -= 24;
        g -= 23;
        b -= 21;
        rough = 0.95;
        if (cy === 0) ny = 0.32;
        if (bx === 0) nx = -0.28;
      } else {
        if (cy === 1) ny -= 0.22;
        else if (cy === courseH - 1) ny += 0.24;
        if (bx === 1) nx += 0.18;
        else if (bx === blockW - 1) nx -= 0.18;
      }
      // Floor-band stringcourse shadow reveal (recessed band at fy ∈ [0..6]: top lip fy=0 sunlit +Y, upper overhang fy=6 shadowed -Y)
      if (fy < 7) {
        r -= 16;
        g -= 16;
        b -= 14;
        if (fy === 6) ny -= 0.28;
      } else if (fy === 7) {
        r += 8;
        g += 8;
        b += 6;
        ny += 0.26;
      }

      const inFrame = fx >= 23 && fx <= 105 && fy >= 21 && fy <= 103;
      const inRecess = fx >= 28 && fx <= 100 && fy >= 27 && fy <= 96;
      const inGlass = fx >= 32 && fx <= 96 && fy >= 31 && fy <= 93;
      const isMullion = inGlass && (Math.abs(fx - 64) <= 2 || Math.abs(fy - 62) <= 1);

      let er = 0;
      let eg = 0;
      let eb = 0;

      if (inGlass && !isMullion) {
        const winSeed = hash2d(bayIdx * 13.7 + 3.1, floorIdx * 29.3 + 7.7);
        const grad = (93 - fy) / 62; // 0 = top of pane (under lintel, fy=93), 1 = bottom of pane (above sill, fy=31)
        // Subtle Mediterranean sky reflection in upper pane (high fy) transitioning to warm shaded interior room depth below (low fy)
        const lintelShade = fy > 87 ? 0.56 + 0.44 * ((93 - fy) / 6) : 1.0;
        const jambShade = (fx < 36 || fx > 92) ? 0.74 : 1.0;
        const skyShare = Math.max(0, 1.0 - grad * 1.35);
        const warmInterior = Math.max(0, grad - 0.35) * (0.55 + winSeed * 0.45);
        r = (50 + skyShare * 36 + warmInterior * 34 + (winSeed - 0.5) * 10) * lintelShade * jambShade;
        g = (62 + skyShare * 50 + warmInterior * 24 + (winSeed - 0.5) * 10) * lintelShade * jambShade;
        b = (78 + skyShare * 68 + warmInterior * 10 + (winSeed - 0.5) * 12) * lintelShade * jambShade;
        nx = 0;
        ny = 0;
        rough = 0.24;

        if (winSeed > 0.56) {
          const cxDist = Math.abs((fx - 64) / 32);
          const cyDist = Math.abs((fy - 62) / 31);
          const vig = Math.max(0.38, 1.0 - 0.45 * (cxDist * cxDist + cyDist * cyDist));
          const warmOffice = winSeed > 0.86;
          const intensity = 0.72 + ((winSeed - 0.56) / 0.44) * 0.28;
          if (warmOffice) {
            er = Math.round(255 * vig * intensity);
            eg = Math.round(228 * vig * intensity);
            eb = Math.round(176 * vig * intensity);
          } else {
            er = Math.round(255 * vig * intensity);
            eg = Math.round(176 * vig * intensity);
            eb = Math.round(82 * vig * intensity);
          }
        }
      } else if (isMullion) {
        r = 86;
        g = 80;
        b = 72;
        nx = Math.abs(fx - 64) <= 2 ? (fx - 64) * 0.16 : 0;
        ny = Math.abs(fy - 62) <= 1 ? (fy - 62) * 0.22 : 0;
        rough = 0.76;
      } else if (inRecess) {
        // Deep shadowed limestone reveal cheeks, top lintel soffit (high fy), and sunlit inner sill (low fy)
        const isTopSoffit = fy > 93;
        const isBottomSillInner = fy < 31;
        const isLeftJamb = fx < 32;
        const isRightJamb = fx > 96;
        const shade = isTopSoffit ? -56 : isBottomSillInner ? 16 : -36;
        r += shade;
        g += shade;
        b += shade * 0.94;
        if (isTopSoffit) ny = -0.62;
        else if (isBottomSillInner) ny = 0.58;
        if (isLeftJamb) nx = 0.58;
        else if (isRightJamb) nx = -0.58;
        rough = 0.92;
      } else if (inFrame) {
        // Projecting dressed-stone window sill (BOTTOM, fy < 27) & lintel (TOP, fy > 96) bevel frame
        const isSill = fy < 27;
        const isLintel = fy > 96;
        const boost = isSill ? 22 : isLintel ? 10 : -8;
        r += boost;
        g += boost;
        b += boost * 0.96;
        if (isSill) ny = fy >= 24 ? 0.62 : -0.45;
        else if (isLintel) ny = fy >= 100 ? 0.48 : -0.54;
        else if (fx < 28) nx = -0.42;
        else if (fx > 100) nx = 0.42;
        rough = 0.84;
      }

      albedoData[o] = Math.max(0, Math.min(255, Math.round(r)));
      albedoData[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
      albedoData[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
      albedoData[o + 3] = 255;

      emissiveData[o] = er;
      emissiveData[o + 1] = eg;
      emissiveData[o + 2] = eb;
      emissiveData[o + 3] = 255;

      const nLen = Math.hypot(nx, ny, 1.0);
      normalData[o] = Math.max(0, Math.min(255, Math.round(((nx / nLen) * 0.5 + 0.5) * 255)));
      normalData[o + 1] = Math.max(0, Math.min(255, Math.round(((ny / nLen) * 0.5 + 0.5) * 255)));
      normalData[o + 2] = Math.max(0, Math.min(255, Math.round(((1.0 / nLen) * 0.5 + 0.5) * 255)));
      normalData[o + 3] = 255;

      const rByte = Math.max(0, Math.min(255, Math.round(rough * 255)));
      roughData[o] = rByte;
      roughData[o + 1] = rByte;
      roughData[o + 2] = rByte;
      roughData[o + 3] = 255;
    }
  }

  const configureTex = (data: Uint8Array, colorSpace: THREE.ColorSpace): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.colorSpace = colorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    albedo: configureTex(albedoData, THREE.SRGBColorSpace),
    emissive: configureTex(emissiveData, THREE.SRGBColorSpace),
    normal: configureTex(normalData, THREE.NoColorSpace),
    roughness: configureTex(roughData, THREE.NoColorSpace),
  };
}

function createRoofTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const tile = (hash2d(Math.floor(x / 32), Math.floor(y / 32)) - 0.5) * 14;
      const grain = (hash2d(x * 0.71, y * 0.71) - 0.5) * 14;
      const seam = (x % 64 === 0 || y % 64 === 0) ? -14 : 0;
      const base = 222 + tile + grain + seam;
      data[o] = Math.max(0, Math.min(255, Math.round(base)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round(base - 4)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round(base - 11)));
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createRoadTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const dash = (y % 64) < 28;
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const grain = (hash2d(x * 1.13, y * 0.91) - 0.5) * 20;
      const curbEdge = x < 14 || x > size - 15;
      const centerLine = dash && Math.abs(x - 128) <= 3;
      let r = 212 + grain;
      let g = 212 + grain;
      let b = 210 + grain;
      if (curbEdge) {
        r = 242 + grain * 0.4;
        g = 236 + grain * 0.4;
        b = 222 + grain * 0.4;
      } else if (centerLine) {
        r = 248;
        g = 244;
        b = 230;
      }
      data[o] = Math.max(0, Math.min(255, Math.round(r)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeStandardMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    side: THREE.FrontSide,
    ...params,
  });
  mat.defines = { ...(mat.defines ?? {}), TB_NO_POINT_LIGHTS: '' };
  return mat;
}

function geometryByteSize(geo: THREE.BufferGeometry | null): number {
  if (!geo) return 0;
  let bytes = geo.index ? geo.index.array.byteLength : 0;
  for (const attr of Object.values(geo.attributes)) {
    bytes += attr.array.byteLength;
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// JMCH v1 Strict Binary Validator & Resumable Runtime Terrain-Draping Decoder
// ---------------------------------------------------------------------------

interface JmchDecodeJob {
  /** Advance decoding until `performance.now() >= deadlineMs`. Returns `true` when finished. */
  step(deadlineMs: number): boolean;
  /** Collect finalized geometries once `step()` returns `true`. */
  finish(): DecodedJmchChunk;
}

function createJmchDecodeJob(
  buffer: ArrayBuffer,
  options: DecodeJmchOptions = {},
): JmchDecodeJob {
  const byteLen = buffer.byteLength;
  if (byteLen < 48) {
    throw new Error(`JMCH chunk too small (${byteLen} bytes)`);
  }
  const dv = new DataView(buffer);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'JMCH') throw new Error(`Invalid JMCH magic: ${magic}`);
  const version = dv.getUint32(4, true);
  if (version !== 1) throw new Error(`Unsupported JMCH version: ${version}`);

  const originX = dv.getFloat32(8, true);
  const originZ = dv.getFloat32(12, true);
  const localScale = dv.getFloat32(16, true);
  const yScale = dv.getFloat32(20, true);
  const buildingCount = dv.getUint32(24, true);
  const roadPolyCount = dv.getUint32(36, true);
  const treeCount = dv.getUint32(44, true);

  // Strict M9 header validation BEFORE allocating any TypedArrays
  if (!Number.isFinite(originX) || !Number.isFinite(originZ)) {
    throw new Error(`Invalid JMCH origin: (${originX}, ${originZ})`);
  }
  if (!Number.isFinite(localScale) || localScale <= 0 || localScale > 10) {
    throw new Error(`Invalid JMCH localScale: ${localScale}`);
  }
  if (!Number.isFinite(yScale) || yScale <= 0 || yScale > 10) {
    throw new Error(`Invalid JMCH yScale: ${yScale}`);
  }
  if (buildingCount > 250_000 || roadPolyCount > 250_000 || treeCount > 500_000) {
    throw new Error(`JMCH counts out of bounds: b=${buildingCount}, r=${roadPolyCount}, t=${treeCount}`);
  }

  const coarseTerrain = options.coarseTerrain ?? false;
  const sacredRect = options.sacredRect ?? null;
  const sacredPoly = sacredRect ? rectToPoly(sacredRect) : null;
  const maxRoadClass = options.maxRoadClass ?? 7;
  const minBuildingArea = options.minBuildingAreaSqM ?? 0;

  // Resumable job state (stages: 0=scanBuildings, 1=scanRoads, 2=emitBuildings, 3=emitRoads, 4=emitTrees, 5=finalize, 6=done)
  let stage = 0;
  let scanOff = 48;
  let scanB = 0;
  let scanR = 0;
  let treesStartOff = 48;

  let wallVertsTotal = 0;
  let wallIdxTotal = 0;
  let flatVertsTotal = 0;
  let flatIdxTotal = 0;
  let pitchedVertsTotal = 0;
  let pitchedIdxTotal = 0;
  let keptBuildings = 0;

  const bldgKeepFlags = new Uint8Array(buildingCount); // 0=skip, 1=flat, 2=pitched, 3=stepped
  const tmpRing: Point2[] = [];

  interface DrapedSeg {
    ax: number;
    ayL: number;
    ayR: number;
    az: number;
    bx: number;
    byL: number;
    byR: number;
    bz: number;
    ux: number;
    uz: number;
    halfW: number;
    yOff: number;
    v0: number;
    v1: number;
    cr: number;
    cg: number;
    cb: number;
    night: boolean;
    roadClass: number;
  }
  const drapedSegs: DrapedSeg[] = [];
  let nightSegCount = 0;

  const emitDrapedSubSegment = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    ux: number,
    uz: number,
    rx: number,
    rz: number,
    halfW: number,
    yOff: number,
    cr: number,
    cg: number,
    cb: number,
    litAtNight: boolean,
    roadClass: number,
    distStart: number,
    depth: number,
  ): void => {
    const segLen = Math.hypot(bx - ax, bz - az);
    if (segLen <= 0.25) return;
    const capPad = Math.min(halfW * 0.35, segLen * 0.2);

    if (sacredRect && sacredPoly) {
      const sMinX = Math.min(ax, bx) - halfW - capPad;
      const sMaxX = Math.max(ax, bx) + halfW + capPad;
      const sMinZ = Math.min(az, bz) - halfW - capPad;
      const sMaxZ = Math.max(az, bz) + halfW + capPad;
      if (
        sMaxX >= sacredRect.minX &&
        sMinX <= sacredRect.maxX &&
        sMaxZ >= sacredRect.minZ &&
        sMinZ <= sacredRect.maxZ
      ) {
        if (segmentToPolyDistance(ax, az, bx, bz, sacredPoly) <= halfW + capPad + 0.5) {
          return;
        }
      }
    }

    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const cA = renderedTerrainHeightAt(ax, az, coarseTerrain);
    const cB = renderedTerrainHeightAt(bx, bz, coarseTerrain);
    const cM = renderedTerrainHeightAt(mx, mz, coarseTerrain);
    const chordErr = Math.abs(cM - (cA + cB) * 0.5);

    const rA = Math.hypot(ax, az);
    const rB = Math.hypot(bx, bz);
    const touchesSeam =
      (rA >= 4515 && rA <= 4625) ||
      (rB >= 4515 && rB <= 4625) ||
      (Math.min(rA, rB) <= 4605 && Math.max(rA, rB) >= 4530);

    // Adaptive bisection across the 4540..4600 m terrain/skirt seam or sharp hill/diagonal creases
    if (
      depth < 4 &&
      segLen > 2.0 &&
      (chordErr > 0.20 || (touchesSeam && segLen > 3.5))
    ) {
      emitDrapedSubSegment(ax, az, mx, mz, ux, uz, rx, rz, halfW, yOff, cr, cg, cb, litAtNight, roadClass, distStart, depth + 1);
      emitDrapedSubSegment(mx, mz, bx, bz, ux, uz, rx, rz, halfW, yOff, cr, cg, cb, litAtNight, roadClass, distStart + segLen * 0.5, depth + 1);
      return;
    }

    const lA = renderedTerrainHeightAt(ax - rx, az - rz, coarseTerrain);
    const rAv = renderedTerrainHeightAt(ax + rx, az + rz, coarseTerrain);
    const lB = renderedTerrainHeightAt(bx - rx, bz - rz, coarseTerrain);
    const rBv = renderedTerrainHeightAt(bx + rx, bz + rz, coarseTerrain);
    const lM = renderedTerrainHeightAt(mx - rx, mz - rz, coarseTerrain);
    const rM = renderedTerrainHeightAt(mx + rx, mz + rz, coarseTerrain);

    // If a sharp cross-ridge or warped quad twist hits across a longer segment, bisect further so we hug ground tightly
    const crossSagA = cA - (lA + rAv) * 0.5;
    const crossSagB = cB - (lB + rBv) * 0.5;
    const diagTwist = Math.abs((lA + rBv) - (rAv + lB)) * 0.5;
    if (depth < 4 && segLen > 2.2 && (diagTwist > 0.45 || Math.max(crossSagA, crossSagB) > 0.45)) {
      emitDrapedSubSegment(ax, az, mx, mz, ux, uz, rx, rz, halfW, yOff, cr, cg, cb, litAtNight, roadClass, distStart, depth + 1);
      emitDrapedSubSegment(mx, mz, bx, bz, ux, uz, rx, rz, halfW, yOff, cr, cg, cb, litAtNight, roadClass, distStart + segLen * 0.5, depth + 1);
      return;
    }

    const crossCrestA = Math.max(0, crossSagA);
    const crossCrestB = Math.max(0, crossSagB);

    let ayL = lA + crossCrestA + yOff;
    let ayR = rAv + crossCrestA + yOff;
    let byL = lB + crossCrestB + yOff;
    let byR = rBv + crossCrestB + yOff;

    // 1. Left & right edge midpoints `(v0+v2)/2` and `(v1+v3)/2`
    const midLeftLift = Math.max(0, lM + yOff - 0.5 * (ayL + byL));
    const midRightLift = Math.max(0, rM + yOff - 0.5 * (ayR + byR));
    ayL += midLeftLift;
    byL += midLeftLift;
    ayR += midRightLift;
    byR += midRightLift;

    // 2. Exact indexed shared diagonal `(v1=aR, v2=bL)` midpoint AND 1/3 & 2/3 points (M1!)
    // Triangles are `(v0,v1,v2)` and `(v1,v3,v2)`, so the rendered surface height at `(mx,mz)` is `0.5*(ayR + byL)`.
    const diagMidLift = Math.max(0, cM + yOff - 0.5 * (ayR + byL));
    ayR += diagMidLift;
    byL += diagMidLift;

    const d1x = (2 * (ax + rx) + (bx - rx)) / 3;
    const d1z = (2 * (az + rz) + (bz - rz)) / 3;
    const d2x = ((ax + rx) + 2 * (bx - rx)) / 3;
    const d2z = ((az + rz) + 2 * (bz - rz)) / 3;
    const diag1Lift = Math.max(0, renderedTerrainHeightAt(d1x, d1z, coarseTerrain) + yOff - (2 * ayR + byL) / 3);
    const diag2Lift = Math.max(0, renderedTerrainHeightAt(d2x, d2z, coarseTerrain) + yOff - (ayR + 2 * byL) / 3);
    const diagExtra = Math.max(diag1Lift, diag2Lift);
    ayR += diagExtra;
    byL += diagExtra;

    // 3. Interior centroids of both rendered triangles `(v0,v1,v2)` and `(v1,v3,v2)`
    const tAx = (2 * ax + bx - rx) / 3;
    const tAz = (2 * az + bz - rz) / 3;
    const tBx = (ax + 2 * bx + rx) / 3;
    const tBz = (az + 2 * bz + rz) / 3;
    const triALift = Math.max(0, renderedTerrainHeightAt(tAx, tAz, coarseTerrain) + yOff - (ayL + ayR + byL) / 3);
    if (triALift > 0) {
      ayL += triALift;
      ayR += triALift;
      byL += triALift;
    }
    const triBLift = Math.max(0, renderedTerrainHeightAt(tBx, tBz, coarseTerrain) + yOff - (ayR + byR + byL) / 3);
    if (triBLift > 0) {
      ayR += triBLift;
      byR += triBLift;
      byL += triBLift;
    }

    const isNightDash = litAtNight && segLen > 0.5 && (Math.floor(distStart / 18) & 1) === 0;
    if (isNightDash) nightSegCount++;

    drapedSegs.push({
      ax,
      ayL,
      ayR,
      az,
      bx,
      byL,
      byR,
      bz,
      ux,
      uz,
      halfW,
      yOff,
      v0: distStart / 12.0,
      v1: (distStart + segLen) / 12.0,
      cr,
      cg,
      cb,
      night: isNightDash,
      roadClass,
    });
  };

  // Output buffers (allocated lazily once Pass 1 completes)
  let wallPos!: Float32Array;
  let wallNorm!: Float32Array;
  let wallUv!: Float32Array;
  let wallCol!: Float32Array;
  let wallIdx!: Uint16Array | Uint32Array;

  let flatPos!: Float32Array;
  let flatNorm!: Float32Array;
  let flatUv!: Float32Array;
  let flatCol!: Float32Array;
  let flatIdx!: Uint16Array | Uint32Array;

  let pitchPos!: Float32Array;
  let pitchNorm!: Float32Array;
  let pitchUv!: Float32Array;
  let pitchCol!: Float32Array;
  let pitchIdx!: Uint16Array | Uint32Array;

  let roadPos!: Float32Array;
  let roadNorm!: Float32Array;
  let roadUv!: Float32Array;
  let roadCol!: Float32Array;
  let roadIdx!: Uint16Array | Uint32Array;

  let nightPos!: Float32Array;
  let nightNorm!: Float32Array;
  let nightCol!: Float32Array;
  let nightIdx!: Uint16Array | Uint32Array;

  let rawTreeBuf!: Float32Array;

  let emitBOff = 48;
  let emitB = 0;
  let emitSeg = 0;
  let emitTOff = 48;
  let emitT = 0;
  let keptTrees = 0;

  let wv = 0, wi = 0, fv = 0, fi = 0, pv = 0, pi = 0;
  let rv = 0, ri = 0, nv = 0, ni = 0;

  const ringX = new Float32Array(128);
  const ringZ = new Float32Array(128);
  const insetX = new Float32Array(128);
  const insetZ = new Float32Array(128);

  const emitWallQuad = (
    ax: number, az: number, bx: number, bz: number,
    nx: number, nz: number,
    yBot: number, yTop: number,
    u0: number, u1: number, vBot: number, vTop: number,
    rLin: number, gLin: number, bLin: number,
    aoBot: number, aoTop: number,
  ): void => {
    const base = wv;
    const xs = [ax, bx, bx, ax];
    const ys = [yBot, yBot, yTop, yTop];
    const zs = [az, bz, bz, az];
    const us = [u0, u1, u1, u0];
    const vs = [vBot, vBot, vTop, vTop];
    const aos = [aoBot, aoBot, aoTop, aoTop];
    for (let k = 0; k < 4; k++) {
      const p3 = wv * 3;
      const p2 = wv * 2;
      wallPos[p3] = xs[k]!;
      wallPos[p3 + 1] = ys[k]!;
      wallPos[p3 + 2] = zs[k]!;
      wallNorm[p3] = nx;
      wallNorm[p3 + 1] = 0;
      wallNorm[p3 + 2] = nz;
      wallUv[p2] = us[k]!;
      wallUv[p2 + 1] = vs[k]!;
      const ao = aos[k]!;
      wallCol[p3] = rLin * ao;
      wallCol[p3 + 1] = gLin * ao;
      wallCol[p3 + 2] = bLin * ao;
      wv++;
    }
    wallIdx[wi++] = base;
    wallIdx[wi++] = base + 1;
    wallIdx[wi++] = base + 2;
    wallIdx[wi++] = base;
    wallIdx[wi++] = base + 2;
    wallIdx[wi++] = base + 3;
  };

  let result: DecodedJmchChunk | null = null;

  const finalizeGeo = (
    pos: Float32Array,
    norm: Float32Array,
    uv: Float32Array | null,
    col: Float32Array,
    idx: Uint16Array | Uint32Array,
    usedV: number,
    usedI: number,
  ): THREE.BufferGeometry | null => {
    if (usedV === 0 || usedI === 0) return null;
    const geo = new THREE.BufferGeometry();
    const pArr = usedV * 3 === pos.length ? pos : pos.slice(0, usedV * 3);
    const nArr = usedV * 3 === norm.length ? norm : norm.slice(0, usedV * 3);
    const cArr = usedV * 3 === col.length ? col : col.slice(0, usedV * 3);
    const iArr = usedI === idx.length ? idx : idx.slice(0, usedI);
    geo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nArr, 3));
    if (uv) {
      const uArr = usedV * 2 === uv.length ? uv : uv.slice(0, usedV * 2);
      geo.setAttribute('uv', new THREE.BufferAttribute(uArr, 2));
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
    geo.setIndex(new THREE.BufferAttribute(iArr, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  };

  const step = (deadlineMs: number): boolean => {
    const timed = Number.isFinite(deadlineMs);

    // Stage 0: Strict building scan & sizing
    if (stage === 0) {
      while (scanB < buildingCount) {
        if (scanOff + 12 > byteLen) {
          throw new Error(`JMCH truncated at building #${scanB} header`);
        }
        const n = dv.getUint8(scanOff);
        const triCount = dv.getUint8(scanOff + 1);
        if (n < 3 || n > 128) throw new Error(`JMCH invalid building #${scanB} vertex count: ${n}`);
        if (triCount < 1 || triCount > 126) throw new Error(`JMCH invalid building #${scanB} triangle count: ${triCount}`);
        const recLen = 12 + n * 4 + triCount * 3;
        if (scanOff + recLen > byteLen) {
          throw new Error(`JMCH truncated at building #${scanB} payload`);
        }

        const triOff = scanOff + 12 + n * 4;
        for (let t = 0; t < triCount * 3; t++) {
          const idxVal = dv.getUint8(triOff + t);
          if (idxVal >= n) {
            throw new Error(`JMCH building #${scanB} roof index ${idxVal} out of range [0..${n - 1}]`);
          }
        }

        const flags = dv.getUint8(scanOff + 11);
        const visibleH = dv.getUint16(scanOff + 6, true) / 16;
        let roofType = flags & 0x03;

        tmpRing.length = 0;
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        let pOff = scanOff + 12;
        for (let i = 0; i < n; i++) {
          const wx = originX + dv.getInt16(pOff, true) * localScale;
          const wz = originZ + dv.getInt16(pOff + 2, true) * localScale;
          pOff += 4;
          tmpRing.push([wx, wz]);
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }

        let keep = true;
        if (sacredRect && sacredPoly) {
          if (maxX >= sacredRect.minX && minX <= sacredRect.maxX && maxZ >= sacredRect.minZ && minZ <= sacredRect.maxZ) {
            if (polyToPolyDistance(tmpRing, sacredPoly) <= 0.01) keep = false;
          }
        }
        if (keep && minBuildingArea > 0 && visibleH < 10) {
          const { area } = polygonAreaCentroid(tmpRing);
          if (area < minBuildingArea) keep = false;
        }

        if (keep) {
          if (roofType === 1 && !isStarShapedPitchedRoof(tmpRing).ok) {
            roofType = 0;
          }
          // Verify stepped rooftop crowns stay strictly inside concave parent roofs so no crown corner floats in midair.
          if (roofType === 2) {
            const { cx: crx, cz: crz } = polygonAreaCentroid(tmpRing);
            for (let i = 0; i < n; i++) {
              const p = tmpRing[i]!;
              if (!pointInPolyXZ(p[0] + (crx - p[0]) * 0.22, p[1] + (crz - p[1]) * 0.22, tmpRing)) {
                roofType = 0;
                break;
              }
            }
          }
          keptBuildings++;
          wallVertsTotal += n * 4;
          wallIdxTotal += n * 6;
          if (roofType === 1) {
            bldgKeepFlags[scanB] = 2;
            pitchedVertsTotal += n * 3;
            pitchedIdxTotal += n * 3;
          } else if (roofType === 2) {
            bldgKeepFlags[scanB] = 3;
            flatVertsTotal += n * 2;
            flatIdxTotal += triCount * 6;
            wallVertsTotal += n * 4;
            wallIdxTotal += n * 6;
          } else {
            bldgKeepFlags[scanB] = 1;
            flatVertsTotal += n;
            flatIdxTotal += triCount * 3;
          }
        }

        scanOff += recLen;
        scanB++;
        if (timed && (scanB & 7) === 0 && performance.now() >= deadlineMs) return false;
      }
      stage = 1;
    }

    // Stage 1: Strict road scan & terrain-draped subdivision
    if (stage === 1) {
      while (scanR < roadPolyCount) {
        if (scanOff + 4 > byteLen) {
          throw new Error(`JMCH truncated at road #${scanR} header`);
        }
        const roadClass = dv.getUint8(scanOff);
        const rFlags = dv.getUint8(scanOff + 1);
        const pCount = dv.getUint16(scanOff + 2, true);
        if (roadClass > 7) throw new Error(`JMCH invalid road #${scanR} class: ${roadClass}`);
        if (pCount < 2) throw new Error(`JMCH invalid road #${scanR} point count: ${pCount}`);
        const recLen = 4 + pCount * 6;
        if (scanOff + recLen > byteLen) {
          throw new Error(`JMCH truncated at road #${scanR} payload`);
        }

        const wantClass = roadClass <= maxRoadClass || roadClass === 6 || roadClass === 7;
        if (wantClass) {
          const halfW = ROAD_HALF_WIDTHS[roadClass]!;
          const yOff = ROAD_Y_OFFSETS[roadClass]!;
          const rgb = ROAD_COLORS_RGB[roadClass]!;
          const cr = srgbToLinear(rgb[0]);
          const cg = srgbToLinear(rgb[1]);
          const cb = srgbToLinear(rgb[2]);
          const litAtNight = (rFlags & 1) !== 0 && roadClass !== 7;

          let distAccum = 0;
          let prevX = originX + dv.getInt16(scanOff + 4, true) * localScale;
          let prevZ = originZ + dv.getInt16(scanOff + 8, true) * localScale;

          for (let k = 1; k < pCount; k++) {
            const pOff = scanOff + 4 + k * 6;
            const nextX = originX + dv.getInt16(pOff, true) * localScale;
            const nextZ = originZ + dv.getInt16(pOff + 4, true) * localScale;
            const fullDx = nextX - prevX;
            const fullDz = nextZ - prevZ;
            const fullLen = Math.hypot(fullDx, fullDz);

            if (fullLen > 0.25) {
              const ux = fullDx / fullLen;
              const uz = fullDz / fullLen;
              const rx = -uz * halfW;
              const rz = ux * halfW;

              const maxStep = coarseTerrain ? 14 : 11;
              const subSteps = Math.max(1, Math.ceil(fullLen / maxStep));
              const stepLen = fullLen / subSteps;

              for (let s = 0; s < subSteps; s++) {
                const t0 = s / subSteps;
                const t1 = (s + 1) / subSteps;
                const ax = prevX + fullDx * t0;
                const az = prevZ + fullDz * t0;
                const bx = prevX + fullDx * t1;
                const bz = prevZ + fullDz * t1;
                emitDrapedSubSegment(
                  ax, az, bx, bz, ux, uz, rx, rz, halfW, yOff, cr, cg, cb, litAtNight, roadClass, distAccum, 0,
                );
                distAccum += stepLen;
              }
            }
            prevX = nextX;
            prevZ = nextZ;
          }
        }

        scanOff += recLen;
        scanR++;
        if (timed && performance.now() >= deadlineMs) return false;
      }

      treesStartOff = scanOff;
      emitTOff = treesStartOff;
      const expectedByteLen = treesStartOff + treeCount * 8;
      if (expectedByteLen !== byteLen) {
        throw new Error(`JMCH exact byte length mismatch: expected ${expectedByteLen}, got ${byteLen}`);
      }

      // Allocate exact-sized output typed arrays once structural pass succeeds
      wallPos = new Float32Array(wallVertsTotal * 3);
      wallNorm = new Float32Array(wallVertsTotal * 3);
      wallUv = new Float32Array(wallVertsTotal * 2);
      wallCol = new Float32Array(wallVertsTotal * 3);
      wallIdx = wallVertsTotal < 65536 ? new Uint16Array(wallIdxTotal) : new Uint32Array(wallIdxTotal);

      flatPos = new Float32Array(flatVertsTotal * 3);
      flatNorm = new Float32Array(flatVertsTotal * 3);
      flatUv = new Float32Array(flatVertsTotal * 2);
      flatCol = new Float32Array(flatVertsTotal * 3);
      flatIdx = flatVertsTotal < 65536 ? new Uint16Array(flatIdxTotal) : new Uint32Array(flatIdxTotal);

      pitchPos = new Float32Array(pitchedVertsTotal * 3);
      pitchNorm = new Float32Array(pitchedVertsTotal * 3);
      pitchUv = new Float32Array(pitchedVertsTotal * 2);
      pitchCol = new Float32Array(pitchedVertsTotal * 3);
      pitchIdx = pitchedVertsTotal < 65536 ? new Uint16Array(pitchedIdxTotal) : new Uint32Array(pitchedIdxTotal);

      const roadVertsTotal = drapedSegs.length * 4;
      const roadIdxTotal = drapedSegs.length * 6;
      const nightVertsTotal = nightSegCount * 4;
      const nightIdxTotal = nightSegCount * 6;

      roadPos = new Float32Array(roadVertsTotal * 3);
      roadNorm = new Float32Array(roadVertsTotal * 3);
      roadUv = new Float32Array(roadVertsTotal * 2);
      roadCol = new Float32Array(roadVertsTotal * 3);
      roadIdx = roadVertsTotal < 65536 ? new Uint16Array(roadIdxTotal) : new Uint32Array(roadIdxTotal);

      nightPos = new Float32Array(nightVertsTotal * 3);
      nightNorm = new Float32Array(nightVertsTotal * 3);
      nightCol = new Float32Array(nightVertsTotal * 3);
      nightIdx = nightVertsTotal < 65536 ? new Uint16Array(nightIdxTotal) : new Uint32Array(nightIdxTotal);

      rawTreeBuf = new Float32Array(treeCount * 5);
      stage = 2;
      if (timed && performance.now() >= deadlineMs) return false;
    }

    // Stage 2: Emit buildings in resumable slices
    if (stage === 2) {
      while (emitB < buildingCount) {
        const n = dv.getUint8(emitBOff++);
        const triCount = dv.getUint8(emitBOff++);
        const keepKind = bldgKeepFlags[emitB]!;
        if (keepKind === 0) {
          emitBOff += 10 + n * 4 + triCount * 3;
          emitB++;
          continue;
        }

        let botY = dv.getInt16(emitBOff, true) * yScale; emitBOff += 2;
        let topY = dv.getInt16(emitBOff, true) * yScale; emitBOff += 2;
        const visibleH = dv.getUint16(emitBOff, true) / 16; emitBOff += 2;
        const rByte = dv.getUint8(emitBOff++);
        const gByte = dv.getUint8(emitBOff++);
        const bByte = dv.getUint8(emitBOff++);
        const flags = dv.getUint8(emitBOff++);
        const origRoofType = flags & 0x03;

        let rLin = srgbToLinear(rByte / 255);
        let gLin = srgbToLinear(gByte / 255);
        let bLin = srgbToLinear(bByte / 255);
        // Enforce P5 linear luminance floor (Y >= 0.55) on all upper wall masonry tints.
        const wallLuma = rLin * 0.2126 + gLin * 0.7152 + bLin * 0.0722;
        if (wallLuma > 1e-4 && wallLuma < 0.55) {
          const lift = 0.55 / wallLuma;
          rLin = Math.min(1, rLin * lift);
          gLin = Math.min(1, gLin * lift);
          bLin = Math.min(1, bLin * lift);
        }

        tmpRing.length = 0;
        let minRenderedY = Infinity;
        let maxRenderedY = -Infinity;
        let nearKotelDepression = false;
        for (let i = 0; i < n; i++) {
          const wx = originX + dv.getInt16(emitBOff, true) * localScale; emitBOff += 2;
          const wz = originZ + dv.getInt16(emitBOff, true) * localScale; emitBOff += 2;
          ringX[i] = wx;
          ringZ[i] = wz;
          tmpRing.push([wx, wz]);
          const mm = renderedTerrainMinMaxInto(wx, wz, _terrainMinMaxScratch);
          if (mm.min < minRenderedY) minRenderedY = mm.min;
          if (mm.max > maxRenderedY) maxRenderedY = mm.max;
          if (wx >= -295 && wx <= -140 && wz >= 70 && wz <= 275) nearKotelDepression = true;
        }
        // Always sample EVERY edge midpoint plus <= 6 m sub-samples in Old City / graded slopes so downhill corners never float.
        const rx0 = ringX[0]!, rz0 = ringZ[0]!;
        const nearOldCity = rx0 >= -1220 && rx0 <= 490 && rz0 >= -850 && rz0 <= 690;
        const maxEdgeStep = nearOldCity ? 6 : 16;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const ax = ringX[i]!, az = ringZ[i]!;
          const bx = ringX[j]!, bz = ringZ[j]!;
          const edgeLen = Math.hypot(bx - ax, bz - az);
          if (!nearOldCity && edgeLen <= 8) continue;
          const samples = Math.max(2, Math.min(nearOldCity ? 8 : 4, Math.ceil(edgeLen / maxEdgeStep)));
          for (let s = 1; s < samples; s++) {
            const t = s / samples;
            const mm = renderedTerrainMinMaxInto(ax + (bx - ax) * t, az + (bz - az) * t, _terrainMinMaxScratch);
            if (mm.min < minRenderedY) minRenderedY = mm.min;
            if (mm.max > maxRenderedY) maxRenderedY = mm.max;
          }
        }
        const { cx, cz } = polygonAreaCentroid(tmpRing);
        if (nearOldCity) {
          const mmC = renderedTerrainMinMaxAt(cx, cz);
          if (mmC.min < minRenderedY) minRenderedY = mmC.min;
          if (mmC.max > maxRenderedY) maxRenderedY = mmC.max;
        }
        if (nearKotelDepression && minRenderedY > -18.8) minRenderedY = -18.8;

        if (botY > minRenderedY - 4.5) botY = minRenderedY - 4.5;
        if (topY < maxRenderedY + 3.2) topY = maxRenderedY + 3.2;

        let uMeters = 0;
        const vTopUv = visibleH / 12.8;
        const vBotUv = (visibleH - (topY - botY)) / 12.8;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const ax = ringX[i]!;
          const az = ringZ[i]!;
          const bx = ringX[j]!;
          const bz = ringZ[j]!;
          const dx = bx - ax;
          const dz = bz - az;
          const len = Math.hypot(dx, dz);
          const invLen = len > 1e-4 ? 1 / len : 0;
          const nx = len > 1e-4 ? -dz * invLen : 0;
          const nz = len > 1e-4 ? dx * invLen : 1;
          const u0 = uMeters / 12.8;
          uMeters += len;
          const u1 = uMeters / 12.8;
          emitWallQuad(ax, az, bx, bz, nx, nz, botY, topY, u0, u1, vBotUv, vTopUv, rLin, gLin, bLin, 0.68, 1.0);
        }

        if (keepKind === 2) {
          const ridgeH = 1.7 + hash2d(cx * 0.17, cz * 0.23) * 1.1;
          const apexY = topY + ridgeH;
          const toneVar = 0.88 + hash2d(cx * 0.31 + 5.1, cz * 0.19 - 2.3) * 0.24;
          const tr = srgbToLinear(0.72 * toneVar);
          const tg = srgbToLinear(0.36 * toneVar);
          const tb = srgbToLinear(0.24 * toneVar);

          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            const ax = ringX[i]!;
            const az = ringZ[i]!;
            const bx = ringX[j]!;
            const bz = ringZ[j]!;
            const e1x = bx - ax;
            const e1z = bz - az;
            const e2x = cx - ax;
            const e2y = apexY - topY;
            const e2z = cz - az;
            let fnx = -e1z * e2y;
            let fny = e1z * e2x - e1x * e2z;
            let fnz = e1x * e2y;
            const fLen = Math.hypot(fnx, fny, fnz) || 1;
            fnx /= fLen;
            fny /= fLen;
            fnz /= fLen;

            const base = pv;
            const pxs = [ax, bx, cx];
            const pys = [topY, topY, apexY];
            const pzs = [az, bz, cz];
            for (let k = 0; k < 3; k++) {
              const p3 = pv * 3;
              const p2 = pv * 2;
              pitchPos[p3] = pxs[k]!;
              pitchPos[p3 + 1] = pys[k]!;
              pitchPos[p3 + 2] = pzs[k]!;
              pitchNorm[p3] = fnx;
              pitchNorm[p3 + 1] = fny;
              pitchNorm[p3 + 2] = fnz;
              pitchUv[p2] = pxs[k]! / 10;
              pitchUv[p2 + 1] = pzs[k]! / 10;
              const shade = k === 2 ? 1.06 : 0.90;
              pitchCol[p3] = tr * shade;
              pitchCol[p3 + 1] = tg * shade;
              pitchCol[p3 + 2] = tb * shade;
              pv++;
            }
            pitchIdx[pi++] = base;
            pitchIdx[pi++] = base + 1;
            pitchIdx[pi++] = base + 2;
          }
          emitBOff += triCount * 3;
        } else {
          const roofTone = origRoofType === 3 ? 0.78 : 0.88;
          const rr = rLin * roofTone;
          const rg = gLin * roofTone;
          const rb = bLin * roofTone;
          const fBase = fv;
          for (let i = 0; i < n; i++) {
            const p3 = fv * 3;
            const p2 = fv * 2;
            flatPos[p3] = ringX[i]!;
            flatPos[p3 + 1] = topY;
            flatPos[p3 + 2] = ringZ[i]!;
            flatNorm[p3] = 0;
            flatNorm[p3 + 1] = 1;
            flatNorm[p3 + 2] = 0;
            flatUv[p2] = ringX[i]! / 16;
            flatUv[p2 + 1] = ringZ[i]! / 16;
            flatCol[p3] = rr;
            flatCol[p3 + 1] = rg;
            flatCol[p3 + 2] = rb;
            fv++;
          }

          if (keepKind === 3) {
            const crownY = topY + 1.8;
            const cBase = fv;
            for (let i = 0; i < n; i++) {
              const ix = ringX[i]! + (cx - ringX[i]!) * 0.22;
              const iz = ringZ[i]! + (cz - ringZ[i]!) * 0.22;
              insetX[i] = ix;
              insetZ[i] = iz;
              const p3 = fv * 3;
              const p2 = fv * 2;
              flatPos[p3] = ix;
              flatPos[p3 + 1] = crownY;
              flatPos[p3 + 2] = iz;
              flatNorm[p3] = 0;
              flatNorm[p3 + 1] = 1;
              flatNorm[p3 + 2] = 0;
              flatUv[p2] = ix / 16;
              flatUv[p2 + 1] = iz / 16;
              flatCol[p3] = rr * 1.05;
              flatCol[p3 + 1] = rg * 1.05;
              flatCol[p3 + 2] = rb * 1.05;
              fv++;
            }
            let cU = 0;
            for (let i = 0; i < n; i++) {
              const j = (i + 1) % n;
              const ax = insetX[i]!;
              const az = insetZ[i]!;
              const bx = insetX[j]!;
              const bz = insetZ[j]!;
              const dx = bx - ax;
              const dz = bz - az;
              const len = Math.hypot(dx, dz);
              const invLen = len > 1e-4 ? 1 / len : 0;
              const nx = len > 1e-4 ? -dz * invLen : 0;
              const nz = len > 1e-4 ? dx * invLen : 1;
              const u0 = cU / 12.8;
              cU += len;
              const u1 = cU / 12.8;
              emitWallQuad(ax, az, bx, bz, nx, nz, topY, crownY, u0, u1, 0, 1.8 / 12.8, rLin, gLin, bLin, 0.88, 1.0);
            }
            for (let t = 0; t < triCount; t++) {
              const a = dv.getUint8(emitBOff++);
              let bIdx = dv.getUint8(emitBOff++);
              let cIdx = dv.getUint8(emitBOff++);
              const ny =
                (ringZ[bIdx]! - ringZ[a]!) * (ringX[cIdx]! - ringX[a]!) -
                (ringX[bIdx]! - ringX[a]!) * (ringZ[cIdx]! - ringZ[a]!);
              if (ny < 0) {
                const tmp = bIdx;
                bIdx = cIdx;
                cIdx = tmp;
              }
              flatIdx[fi++] = fBase + a;
              flatIdx[fi++] = fBase + bIdx;
              flatIdx[fi++] = fBase + cIdx;
              flatIdx[fi++] = cBase + a;
              flatIdx[fi++] = cBase + bIdx;
              flatIdx[fi++] = cBase + cIdx;
            }
          } else {
            for (let t = 0; t < triCount; t++) {
              const a = dv.getUint8(emitBOff++);
              let bIdx = dv.getUint8(emitBOff++);
              let cIdx = dv.getUint8(emitBOff++);
              const ny =
                (ringZ[bIdx]! - ringZ[a]!) * (ringX[cIdx]! - ringX[a]!) -
                (ringX[bIdx]! - ringX[a]!) * (ringZ[cIdx]! - ringZ[a]!);
              if (ny < 0) {
                const tmp = bIdx;
                bIdx = cIdx;
                cIdx = tmp;
              }
              flatIdx[fi++] = fBase + a;
              flatIdx[fi++] = fBase + bIdx;
              flatIdx[fi++] = fBase + cIdx;
            }
          }
        }

        emitB++;
        if (timed && performance.now() >= deadlineMs) return false;
      }
      stage = 3;
    }

    // Stage 3: Emit road ribbons & terrain-cleared night strips in resumable slices
    if (stage === 3) {
      while (emitSeg < drapedSegs.length) {
        const s = drapedSegs[emitSeg]!;
        const rx = -s.uz * s.halfW;
        const rz = s.ux * s.halfW;
        const rBase = rv;
        const xs = [s.ax - rx, s.ax + rx, s.bx - rx, s.bx + rx];
        const ys = [s.ayL, s.ayR, s.byL, s.byR];
        const zs = [s.az - rz, s.az + rz, s.bz - rz, s.bz + rz];
        const us = [0, 1, 0, 1];
        const vs = [s.v0, s.v0, s.v1, s.v1];
        for (let q = 0; q < 4; q++) {
          const p3 = rv * 3;
          const p2 = rv * 2;
          roadPos[p3] = xs[q]!;
          roadPos[p3 + 1] = ys[q]!;
          roadPos[p3 + 2] = zs[q]!;
          roadNorm[p3] = 0;
          roadNorm[p3 + 1] = 1;
          roadNorm[p3 + 2] = 0;
          roadUv[p2] = us[q]!;
          roadUv[p2 + 1] = vs[q]!;
          roadCol[p3] = s.cr;
          roadCol[p3 + 1] = s.cg;
          roadCol[p3 + 2] = s.cb;
          rv++;
        }
        roadIdx[ri++] = rBase;
        roadIdx[ri++] = rBase + 1;
        roadIdx[ri++] = rBase + 2;
        roadIdx[ri++] = rBase + 1;
        roadIdx[ri++] = rBase + 3;
        roadIdx[ri++] = rBase + 2;

        if (s.night) {
          const stripHalfW = s.roadClass === 6 ? 0.85 : s.roadClass <= 1 ? 0.80 : 0.60;
          const sx = -s.uz * stripHalfW;
          const sz = s.ux * stripHalfW;
          const lr = 1.0;
          const lg = s.roadClass === 6 ? 0.88 : 0.70;
          const lb = s.roadClass === 6 ? 0.62 : 0.28;
          const stripOff = s.yOff + 0.08;

          // Interpolate directly on the cross-sloped road plane AND clear actual rendered terrain at corners, diagonal & centroids (M1!)
          const frac = Math.min(1, stripHalfW / Math.max(0.1, s.halfW));
          const ayCenter = 0.5 * (s.ayL + s.ayR);
          const byCenter = 0.5 * (s.byL + s.byR);
          const aySlope = 0.5 * (s.ayR - s.ayL) * frac;
          const bySlope = 0.5 * (s.byR - s.byL) * frac;

          const nx0 = s.ax - sx, nz0 = s.az - sz;
          const nx1 = s.ax + sx, nz1 = s.az + sz;
          const nx2 = s.bx - sx, nz2 = s.bz - sz;
          const nx3 = s.bx + sx, nz3 = s.bz + sz;

          let ny0 = Math.max(ayCenter - aySlope + 0.08, renderedTerrainHeightAt(nx0, nz0, coarseTerrain) + stripOff);
          let ny1 = Math.max(ayCenter + aySlope + 0.08, renderedTerrainHeightAt(nx1, nz1, coarseTerrain) + stripOff);
          let ny2 = Math.max(byCenter - bySlope + 0.08, renderedTerrainHeightAt(nx2, nz2, coarseTerrain) + stripOff);
          let ny3 = Math.max(byCenter + bySlope + 0.08, renderedTerrainHeightAt(nx3, nz3, coarseTerrain) + stripOff);

          // Shared diagonal `(v1, v2)` midpoint & edge midpoints
          const nmx = 0.5 * (nx1 + nx2);
          const nmz = 0.5 * (nz1 + nz2);
          const nDiagLift = Math.max(0, renderedTerrainHeightAt(nmx, nmz, coarseTerrain) + stripOff - 0.5 * (ny1 + ny2));
          ny1 += nDiagLift;
          ny2 += nDiagLift;

          const nLeftLift = Math.max(0, renderedTerrainHeightAt(0.5 * (nx0 + nx2), 0.5 * (nz0 + nz2), coarseTerrain) + stripOff - 0.5 * (ny0 + ny2));
          const nRightLift = Math.max(0, renderedTerrainHeightAt(0.5 * (nx1 + nx3), 0.5 * (nz1 + nz3), coarseTerrain) + stripOff - 0.5 * (ny1 + ny3));
          ny0 += nLeftLift;
          ny2 += nLeftLift;
          ny1 += nRightLift;
          ny3 += nRightLift;

          const nTriALift = Math.max(
            0,
            renderedTerrainHeightAt((nx0 + nx1 + nx2) / 3, (nz0 + nz1 + nz2) / 3, coarseTerrain) + stripOff - (ny0 + ny1 + ny2) / 3,
          );
          if (nTriALift > 0) {
            ny0 += nTriALift;
            ny1 += nTriALift;
            ny2 += nTriALift;
          }
          const nTriBLift = Math.max(
            0,
            renderedTerrainHeightAt((nx1 + nx3 + nx2) / 3, (nz1 + nz3 + nz2) / 3, coarseTerrain) + stripOff - (ny1 + ny3 + ny2) / 3,
          );
          if (nTriBLift > 0) {
            ny1 += nTriBLift;
            ny3 += nTriBLift;
            ny2 += nTriBLift;
          }

          const nBase = nv;
          const nxs = [nx0, nx1, nx2, nx3];
          const nys = [ny0, ny1, ny2, ny3];
          const nzs = [nz0, nz1, nz2, nz3];
          for (let q = 0; q < 4; q++) {
            const p3 = nv * 3;
            nightPos[p3] = nxs[q]!;
            nightPos[p3 + 1] = nys[q]!;
            nightPos[p3 + 2] = nzs[q]!;
            nightNorm[p3] = 0;
            nightNorm[p3 + 1] = 1;
            nightNorm[p3 + 2] = 0;
            nightCol[p3] = lr;
            nightCol[p3 + 1] = lg;
            nightCol[p3 + 2] = lb;
            nv++;
          }
          nightIdx[ni++] = nBase;
          nightIdx[ni++] = nBase + 1;
          nightIdx[ni++] = nBase + 2;
          nightIdx[ni++] = nBase + 1;
          nightIdx[ni++] = nBase + 3;
          nightIdx[ni++] = nBase + 2;
        }

        emitSeg++;
        if (timed && (emitSeg & 63) === 0 && performance.now() >= deadlineMs) return false;
      }
      stage = 4;
    }

    // Stage 4: Decode & ground trees in resumable slices
    if (stage === 4) {
      while (emitT < treeCount) {
        const tx = originX + dv.getInt16(emitTOff, true) * localScale; emitTOff += 2;
        emitTOff += 2; // baked y superseded by live active rendered terrain height
        const tz = originZ + dv.getInt16(emitTOff, true) * localScale; emitTOff += 2;
        const scaleByte = dv.getUint8(emitTOff++);
        const kindByte = dv.getUint8(emitTOff++);
        const scale = 0.55 + (scaleByte / 255) * 1.35;
        const crownRadius = (kindByte & 1) === 0 ? 1.1 * scale + 0.6 : 2.6 * scale + 0.6;

        let keepTree = true;
        if (sacredRect) {
          if (
            tx >= sacredRect.minX - crownRadius &&
            tx <= sacredRect.maxX + crownRadius &&
            tz >= sacredRect.minZ - crownRadius &&
            tz <= sacredRect.maxZ + crownRadius
          ) {
            keepTree = false;
          }
        }
        if (keepTree) {
          const ty = renderedTerrainHeightAt(tx, tz, coarseTerrain);
          const o = keptTrees * 5;
          rawTreeBuf[o] = tx;
          rawTreeBuf[o + 1] = ty;
          rawTreeBuf[o + 2] = tz;
          rawTreeBuf[o + 3] = scale;
          rawTreeBuf[o + 4] = kindByte;
          keptTrees++;
        }

        emitT++;
        if (timed && (emitT & 127) === 0 && performance.now() >= deadlineMs) return false;
      }
      stage = 5;
      if (timed && performance.now() >= deadlineMs) return false;
    }

    // Stage 5: Finalize exact-sized BufferGeometry instances
    if (stage === 5) {
      const treeRecords = keptTrees === treeCount ? rawTreeBuf : rawTreeBuf.slice(0, keptTrees * 5);
      const wallsGeo = finalizeGeo(wallPos, wallNorm, wallUv, wallCol, wallIdx, wv, wi);
      const flatRoofsGeo = finalizeGeo(flatPos, flatNorm, flatUv, flatCol, flatIdx, fv, fi);
      const pitchedRoofsGeo = finalizeGeo(pitchPos, pitchNorm, pitchUv, pitchCol, pitchIdx, pv, pi);
      const roadsGeo = finalizeGeo(roadPos, roadNorm, roadUv, roadCol, roadIdx, rv, ri);
      const roadNightGeo = finalizeGeo(nightPos, nightNorm, null, nightCol, nightIdx, nv, ni);

      const triangles = Math.round((wi + fi + pi + ri + ni) / 3);
      const bufferBytes =
        geometryByteSize(wallsGeo) +
        geometryByteSize(flatRoofsGeo) +
        geometryByteSize(pitchedRoofsGeo) +
        geometryByteSize(roadsGeo) +
        geometryByteSize(roadNightGeo);

      result = {
        originX,
        originZ,
        buildingCount,
        keptBuildings,
        roadPolyCount,
        treeCount: keptTrees,
        wallsGeo,
        flatRoofsGeo,
        pitchedRoofsGeo,
        roadsGeo,
        roadNightGeo,
        treeRecords,
        triangles,
        bufferBytes,
      };
      stage = 6;
      if (timed && performance.now() >= deadlineMs) return false;
    }

    return stage === 6;
  };

  return {
    step,
    finish(): DecodedJmchChunk {
      if (!result) {
        step(Infinity);
      }
      return result!;
    },
  };
}

export function decodeJmchChunk(
  buffer: ArrayBuffer,
  options: DecodeJmchOptions = {},
): DecodedJmchChunk {
  const job = createJmchDecodeJob(buffer, options);
  job.step(Infinity);
  return job.finish();
}

// ---------------------------------------------------------------------------
// Lean 2-Level LOD Indexed Mediterranean Tree Prototypes (Rooted `-1.8 m`)
// ---------------------------------------------------------------------------

function buildCypressTreeLod0(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 64, initialIndices: 128 });
  const m = new THREE.Matrix4();
  const trunk = cache.getCylinder(0.16, 0.24, 3.8, 4, 1, false);
  m.makeTranslation(0, 0.1, 0); // spans [-1.8, +2.0] m: rooted -1.8 m, embeds 0.8 m inside canopy
  b.addTemplate(trunk, m, new THREE.Color(0.18, 0.12, 0.08));

  const lower = cache.getCylinder(0.55, 0.90, 3.8, 5, 1, false);
  m.makeTranslation(0, 3.1, 0);
  b.addTemplate(lower, m, new THREE.Color(0.16, 0.30, 0.15));

  const upper = cache.getCylinder(0.05, 0.62, 3.8, 5, 1, false);
  m.makeTranslation(0, 6.6, 0);
  b.addTemplate(upper, m, new THREE.Color(0.23, 0.40, 0.20));

  return b.build({ copy: true });
}

function buildCypressTreeLod1(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 32, initialIndices: 64 });
  const m = new THREE.Matrix4();
  const trunk = cache.getCylinder(0.18, 0.24, 3.8, 4, 1, false);
  m.makeTranslation(0, 0.1, 0); // spans [-1.8, +2.0] m: embeds 0.7 m inside canopy
  b.addTemplate(trunk, m, new THREE.Color(0.18, 0.12, 0.08));

  const cone = cache.getCylinder(0.04, 0.92, 7.2, 4, 1, false);
  m.makeTranslation(0, 4.9, 0);
  b.addTemplate(cone, m, new THREE.Color(0.19, 0.35, 0.17));

  return b.build({ copy: true });
}

function buildOlivePineTreeLod0(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 64, initialIndices: 128 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();

  // Trunk spans [-1.80, +3.20] m: preserves -1.8 m root depth & embeds +0.95 m cleanly inside lower canopy (y >= 2.25)
  const trunk = cache.getCylinder(0.22, 0.32, 5.0, 4, 1, false);
  m.makeTranslation(0, 0.7, 0);
  b.addTemplate(trunk, m, new THREE.Color(0.24, 0.19, 0.14));

  const lobe = cache.getSphere(1.0, 5, 3);
  m.compose(p.set(0.25, 3.75, 0.2), q.identity(), s.set(2.35, 1.50, 2.25));
  b.addTemplate(lobe, m, new THREE.Color(0.29, 0.41, 0.23));

  m.compose(p.set(-0.65, 4.55, -0.35), q.identity(), s.set(1.75, 1.22, 1.70));
  b.addTemplate(lobe, m, new THREE.Color(0.37, 0.49, 0.28));

  return b.build({ copy: true });
}

function buildOlivePineTreeLod1(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 32, initialIndices: 64 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();

  // Trunk spans [-1.80, +3.20] m: preserves -1.8 m root depth & embeds +0.85 m cleanly inside crown (y >= 2.35)
  const trunk = cache.getCylinder(0.24, 0.32, 5.0, 4, 1, false);
  m.makeTranslation(0, 0.7, 0);
  b.addTemplate(trunk, m, new THREE.Color(0.24, 0.19, 0.14));

  const crown = cache.getSphere(1.0, 4, 3);
  m.compose(p.set(0, 4.0, 0), q.identity(), s.set(2.45, 1.65, 2.40));
  b.addTemplate(crown, m, new THREE.Color(0.32, 0.44, 0.25));

  return b.build({ copy: true });
}

// ---------------------------------------------------------------------------
// Outer Greater Jerusalem Hillside Skirt (`4540 m – 6900 m`, Exact Polar Mesh)
// ---------------------------------------------------------------------------

export function buildOuterHillsideSkirt(coarse = false): THREE.BufferGeometry {
  const { angularSegs, radialSegs } = OUTER_SKIRT_SPEC;
  const vCount = angularSegs * (radialSegs + 1);
  const iCount = angularSegs * radialSegs * 6;

  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx = new Uint16Array(iCount);

  for (let r = 0; r <= radialSegs; r++) {
    for (let a = 0; a < angularSegs; a++) {
      const rad = skirtRingRadius(r, a, coarse);
      const wx = POLAR_COS[a]! * rad;
      const wz = POLAR_SIN[a]! * rad;
      const wy = getOuterSkirtY(r, a, coarse);
      const vi = r * angularSegs + a;
      const p3 = vi * 3;
      pos[p3] = wx;
      pos[p3 + 1] = wy;
      pos[p3 + 2] = wz;

      const n = hash2d(Math.floor(wx / 220), Math.floor(wz / 220));
      const slopeShade = 0.88 + 0.18 * n;
      col[p3] = srgbToLinear(0.62 * slopeShade);
      col[p3 + 1] = srgbToLinear(0.58 * slopeShade);
      col[p3 + 2] = srgbToLinear(0.46 * slopeShade);
    }
  }

  let io = 0;
  for (let r = 0; r < radialSegs; r++) {
    for (let a = 0; a < angularSegs; a++) {
      const b = (a + 1) % angularSegs;
      const i0 = r * angularSegs + a;
      const i1 = r * angularSegs + b;
      const i2 = i0 + angularSegs;
      const i3 = i1 + angularSegs;
      idx[io++] = i0;
      idx[io++] = i1;
      idx[io++] = i2;
      idx[io++] = i1;
      idx[io++] = i3;
      idx[io++] = i2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------------------
// 5 New Hero Modern Jerusalem Landmarks (Grounded Below Both Fine & Coarse Terrain)
// ---------------------------------------------------------------------------

interface HeroLandmarkMats {
  readonly limestone: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly metalRoof: THREE.MeshStandardMaterial;
  readonly glassWindow: THREE.MeshStandardMaterial;
  readonly stadiumPitch: THREE.MeshStandardMaterial;
  readonly floodlight: THREE.MeshStandardMaterial;
}

interface BuiltLandmarkGroup {
  readonly id: string;
  readonly group: THREE.Group;
  readonly bounds: Rect2;
  /** True for outer landmarks (`dist > 4300 m`, e.g. Malha) that sit on the outer hillside skirt. */
  readonly requiresOuterSkirt: boolean;
  readonly geometries: THREE.BufferGeometry[];
  readonly triangles: number;
  readonly bufferBytes: number;
}

/**
 * Samples fine, coarse, continuous, and outer-skirt terrain across an oriented landmark footprint
 * so every foundation plinth extends below `minY - 8 m` (0 floating corners on ANY quality tier).
 */
function sampleFootprintTerrainRange(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  yaw: number,
): { minGround: number; maxGround: number; centerGround: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  let minGround = Infinity;
  let maxGround = -Infinity;
  const centerR = renderedTerrainMinMaxAt(cx, cz);
  minGround = Math.min(minGround, centerR.min);
  maxGround = Math.max(maxGround, centerR.max);
  for (let ix = -2; ix <= 2; ix++) {
    const lx = (ix / 2) * hx;
    for (let iz = -2; iz <= 2; iz++) {
      const lz = (iz / 2) * hz;
      const wx = cx + lx * c + lz * s;
      const wz = cz - lx * s + lz * c;
      const r = renderedTerrainMinMaxAt(wx, wz);
      if (r.min < minGround) minGround = r.min;
      if (r.max > maxGround) maxGround = r.max;
    }
  }
  return { minGround, maxGround, centerGround: terrainHeightAt(cx, cz) };
}

function buildNewHeroLandmarks(
  parent: THREE.Group,
  mats: HeroLandmarkMats,
  cache: IndexedTemplateCache,
): BuiltLandmarkGroup[] {
  const unitBox = cache.getBox(1, 1, 1);
  const unitCyl12 = cache.getCylinder(1, 1, 1, 12, 1, false);
  const unitCyl24 = cache.getCylinder(1, 1, 1, 24, 1, false);
  const barrelArch = cache.getCylinder(1, 1, 1, 10, 1, false, 0, Math.PI);

  const mWorld = new THREE.Matrix4();
  const mLocal = new THREE.Matrix4();
  const mOut = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();

  const makeBuilders = () => ({
    stoneB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 256, initialIndices: 512 }),
    trimB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 256, initialIndices: 512 }),
    metalB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 256, initialIndices: 512 }),
    glassB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 128, initialIndices: 256 }),
    pitchB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 32, initialIndices: 64 }),
    lightB: new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: false, initialVertices: 128, initialIndices: 256 }),
  });

  const addLocalBox = (
    builder: IndexedGeometryBuilder,
    frame: THREE.Matrix4,
    lx: number, ly: number, lz: number,
    sx: number, sy: number, sz: number,
  ): void => {
    mLocal.compose(tmpPos.set(lx, ly, lz), tmpQuat.identity(), tmpScale.set(sx, sy, sz));
    mOut.multiplyMatrices(frame, mLocal);
    builder.addTemplate(unitBox, mOut);
  };

  /** Add a box spanning vertically from `yBot` up to `yTop` in the landmark frame. */
  const addGroundedBox = (
    builder: IndexedGeometryBuilder,
    frame: THREE.Matrix4,
    lx: number, yBot: number, yTop: number, lz: number,
    sx: number, sz: number,
  ): void => {
    const h = Math.max(0.2, yTop - yBot);
    addLocalBox(builder, frame, lx, yBot + h * 0.5, lz, sx, h, sz);
  };

  const addLocalCyl = (
    builder: IndexedGeometryBuilder,
    frame: THREE.Matrix4,
    cyl: THREE.BufferGeometry,
    lx: number, ly: number, lz: number,
    rx: number, sy: number, rz: number,
    rotX = 0, rotY = 0, rotZ = 0,
  ): void => {
    tmpEuler.set(rotX, rotY, rotZ);
    mLocal.compose(tmpPos.set(lx, ly, lz), tmpQuat.setFromEuler(tmpEuler), tmpScale.set(rx, sy, rz));
    mOut.multiplyMatrices(frame, mLocal);
    builder.addTemplate(cyl, mOut);
  };

  const finalizeComplex = (
    id: string,
    b: ReturnType<typeof makeBuilders>,
    polyList: readonly (readonly Point2[])[],
  ): BuiltLandmarkGroup => {
    const grp = new THREE.Group();
    grp.name = `modern-hero-${id}`;
    const geometries: THREE.BufferGeometry[] = [];
    let triangles = 0;
    let bufferBytes = 0;

    const mount = (suffix: string, builder: IndexedGeometryBuilder, mat: THREE.Material): void => {
      if (builder.indexCount === 0) return;
      const geo = builder.build({ copy: true });
      geometries.push(geo);
      triangles += Math.round(builder.indexCount / 3);
      bufferBytes += geometryByteSize(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `${id}-${suffix}`;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      grp.add(mesh);
    };

    mount('limestone', b.stoneB, mats.limestone);
    mount('trim', b.trimB, mats.trim);
    mount('metal', b.metalB, mats.metalRoof);
    mount('windows', b.glassB, mats.glassWindow);
    mount('pitch', b.pitchB, mats.stadiumPitch);
    mount('lights', b.lightB, mats.floodlight);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const poly of polyList) {
      for (const p of poly) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minZ) minZ = p[1];
        if (p[1] > maxZ) maxZ = p[1];
      }
    }

    const maxDist = Math.max(
      Math.hypot(minX, minZ),
      Math.hypot(maxX, minZ),
      Math.hypot(maxX, maxZ),
      Math.hypot(minX, maxZ),
    );
    parent.add(grp);
    return {
      id,
      group: grp,
      bounds: { minX, maxX, minZ, maxZ },
      requiresOuterSkirt: maxDist > 4300,
      geometries,
      triangles,
      bufferBytes,
    };
  };

  const results: BuiltLandmarkGroup[] = [];
  const L = NEW_HERO_LANDMARKS;

  // -------------------------------------------------------------------------
  // 1. Mahane Yehuda Shuk (`[-2204, -746]`, exact OSM market alley axis)
  // -------------------------------------------------------------------------
  {
    const b = makeBuilders();
    const spec = L.mahaneYehuda;
    const tr = sampleFootprintTerrainRange(spec.cx, spec.cz, spec.hx, spec.hz, spec.yaw);
    const floorY = tr.centerGround + 0.4;
    const footRel = tr.minGround - 8.0 - floorY;
    mWorld.makeRotationY(spec.yaw).setPosition(spec.cx, floorY, spec.cz);

    addGroundedBox(b.stoneB, mWorld, 0, footRel, 0.4, 0, 128, 60);
    addGroundedBox(b.stoneB, mWorld, 0, footRel, 9.4, -24.5, 126, 10.5);
    addGroundedBox(b.stoneB, mWorld, 0, footRel, 9.4, 24.5, 126, 10.5);
    addLocalBox(b.trimB, mWorld, 0, 9.6, -24.5, 127.5, 0.9, 11.2);
    addLocalBox(b.trimB, mWorld, 0, 9.6, 24.5, 127.5, 0.9, 11.2);
    addGroundedBox(b.stoneB, mWorld, 0, footRel, 7.6, 0, 120, 8.2);
    addLocalBox(b.trimB, mWorld, 0, 7.8, 0, 121, 0.7, 8.8);

    for (const alleyZ of [-12.0, 12.0]) {
      addLocalCyl(b.metalB, mWorld, barrelArch, 0, 7.6, alleyZ, 4.4, 122, 7.6, 0, 0, Math.PI * 0.5);
      for (let x = -54; x <= 54; x += 12) {
        addGroundedBox(b.trimB, mWorld, x, 0.2, 10.2, alleyZ - 7.3, 0.75, 0.75);
        addGroundedBox(b.trimB, mWorld, x, 0.2, 10.2, alleyZ + 7.3, 0.75, 0.75);
        addLocalBox(b.glassB, mWorld, x, 3.2, alleyZ - 5.2, 8.4, 3.0, 0.45);
        addLocalBox(b.glassB, mWorld, x, 3.2, alleyZ + 5.2, 8.4, 3.0, 0.45);
      }
      addLocalBox(b.lightB, mWorld, 0, 7.4, alleyZ, 118, 0.45, 2.2);
    }
    for (let x = -56; x <= 56; x += 11.2) {
      addLocalBox(b.glassB, mWorld, x, 5.2, -29.9, 4.6, 3.8, 0.4);
      addLocalBox(b.glassB, mWorld, x, 5.2, 29.9, 4.6, 3.8, 0.4);
    }
    results.push(finalizeComplex('mahane_yehuda_shuk', b, [rectToWorldPoly(spec.cx, spec.cz, spec.hx, spec.hz, spec.yaw)]));
  }

  // -------------------------------------------------------------------------
  // 2. Mamilla Avenue (Alrov Promenade) (`[-1140, +52]` outside Jaffa Gate)
  // -------------------------------------------------------------------------
  {
    const b = makeBuilders();
    const spec = L.mamilla;
    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);
    const segCount = 6;
    const segLen = 30;

    for (let s = 0; s < segCount; s++) {
      const along = (s - (segCount - 1) * 0.5) * segLen;
      const px = spec.cx + cosY * along;
      const pz = spec.cz - sinY * along;
      const tr = sampleFootprintTerrainRange(px, pz, segLen * 0.55, 21, spec.yaw);
      const deckY = tr.centerGround + 0.4;
      const footRel = tr.minGround - 8.0 - deckY;
      mWorld.makeRotationY(spec.yaw).setPosition(px, deckY, pz);

      addGroundedBox(b.trimB, mWorld, 0, footRel, 0.4, 0, segLen + 1.2, 16.5);
      for (const side of [-1, 1] as const) {
        const az = side * 14.2;
        addGroundedBox(b.stoneB, mWorld, 0, footRel, 13.6, az, segLen + 0.6, 11.5);
        addLocalBox(b.trimB, mWorld, 0, 14.0, az, segLen + 1.2, 1.0, 12.2);
        for (let k = -10; k <= 10; k += 10) {
          addGroundedBox(b.trimB, mWorld, k, footRel, 7.6, side * 8.2, 1.25, 1.25);
        }
        addLocalBox(b.glassB, mWorld, 0, 3.8, side * 8.3, segLen - 3.2, 4.4, 0.45);
        addLocalBox(b.glassB, mWorld, 0, 9.6, side * 8.3, segLen - 4.4, 3.2, 0.45);
      }
      addLocalBox(b.lightB, mWorld, 0, 0.65, 0, segLen - 4, 0.25, 1.4);
    }
    results.push(finalizeComplex('mamilla_avenue', b, [rectToWorldPoly(spec.cx, spec.cz, spec.hx, spec.hz, spec.yaw)]));
  }

  // -------------------------------------------------------------------------
  // 3. Waldorf Astoria Jerusalem (True OSM 26–28 Agron St / Palace Hotel, M10)
  // -------------------------------------------------------------------------
  {
    const b = makeBuilders();
    const spec = L.waldorfAstoria;
    const tr = sampleFootprintTerrainRange(spec.cx, spec.cz, spec.hx, spec.hz, spec.yaw);
    const baseY = tr.maxGround + 0.3;
    const footRel = tr.minGround - 8.5 - baseY;
    mWorld.makeRotationY(spec.yaw).setPosition(spec.cx, baseY, spec.cz);

    // Deep grounded foundation plinth & main 5-story 1929 palace block (0 floating pavilion corners on fine or coarse terrain!)
    addGroundedBox(b.stoneB, mWorld, 0, footRel, 25.0, 0, 64, 48);
    addLocalBox(b.trimB, mWorld, 0, 25.6, 0, 66.2, 1.6, 50.2);
    addGroundedBox(b.stoneB, mWorld, 0, 25.0, 34.8, 0, 48, 34);
    addLocalBox(b.trimB, mWorld, 0, 35.2, 0, 49.6, 1.1, 35.6);
    addLocalBox(b.glassB, mWorld, 0, 36.2, 0, 22, 1.8, 16);

    // Signature corner pavilions grounded all the way down to `footRel` (fixes 5.93 m coarse-terrain corner float)
    for (const cx of [-29, 29]) {
      for (const cz of [-21, 21]) {
        addGroundedBox(b.stoneB, mWorld, cx, footRel, 30.8, cz, 10.5, 10.5);
        addLocalBox(b.trimB, mWorld, cx, 31.3, cz, 11.4, 1.4, 11.4);
      }
    }

    for (let x = -22; x <= 22; x += 7.3) {
      addGroundedBox(b.trimB, mWorld, x, Math.max(footRel, -2.0), 24.8, -24.4, 1.25, 1.2);
      addGroundedBox(b.trimB, mWorld, x, Math.max(footRel, -2.0), 24.8, 24.4, 1.25, 1.2);
    }
    for (const fz of [-24.1, 24.1]) {
      addLocalBox(b.glassB, mWorld, 0, 8.2, fz, 48, 3.6, 0.45);
      addLocalBox(b.glassB, mWorld, 0, 14.8, fz, 48, 3.6, 0.45);
      addLocalBox(b.glassB, mWorld, 0, 20.8, fz, 48, 3.2, 0.45);
    }
    for (const fx of [-32.1, 32.1]) {
      addLocalBox(b.glassB, mWorld, fx, 11.5, 0, 0.45, 9.5, 34);
    }
    results.push(finalizeComplex('waldorf_astoria', b, [rectToWorldPoly(spec.cx, spec.cz, spec.hx, spec.hz, spec.yaw)]));
  }

  // -------------------------------------------------------------------------
  // 4. Teddy Stadium (Supported Bowl & Piers — M11) & Pais Arena (Malha)
  // -------------------------------------------------------------------------
  {
    const b = makeBuilders();
    // 4a. Teddy Stadium
    const tSpec = L.teddyStadium;
    const tRange = sampleFootprintTerrainRange(tSpec.cx, tSpec.cz, tSpec.hx, tSpec.hz, tSpec.yaw);
    const tBaseY = tRange.maxGround + 0.5;
    const tFootRel = tRange.minGround - 9.0 - tBaseY;
    mWorld.makeRotationY(tSpec.yaw).setPosition(tSpec.cx, tBaseY, tSpec.cz);

    // Deep continuous perimeter podium rooting the entire bowl below steep Malha slopes
    addGroundedBox(b.stoneB, mWorld, 0, tFootRel, 2.2, 0, 190, 150);
    // Verdant green pitch + touchlines
    addLocalBox(b.pitchB, mWorld, 0, 2.5, 0, 108, 0.7, 70);
    addLocalBox(b.trimB, mWorld, 0, 2.92, -34.2, 108, 0.14, 0.8);
    addLocalBox(b.trimB, mWorld, 0, 2.92, 34.2, 108, 0.14, 0.8);
    addLocalBox(b.trimB, mWorld, -53.2, 2.92, 0, 0.8, 0.14, 69);
    addLocalBox(b.trimB, mWorld, 53.2, 2.92, 0, 0.8, 0.14, 69);
    addLocalBox(b.trimB, mWorld, 0, 2.92, 0, 0.7, 0.14, 69);

    // 3 solid stepped grandstand seating tiers grounded all the way down to `tFootRel` (ZERO floating tiers!)
    const tiers: readonly [number, number, number][] = [
      [8.4, 16, 12],
      [14.8, 24, 18],
      [21.4, 32, 24],
    ];
    for (const [topY, ewOff, nsOff] of tiers) {
      addGroundedBox(b.stoneB, mWorld, 0, tFootRel, topY, -(38 + nsOff), 130 + ewOff * 2, 13);
      addGroundedBox(b.stoneB, mWorld, 0, tFootRel, topY, 38 + nsOff, 130 + ewOff * 2, 13);
      addGroundedBox(b.stoneB, mWorld, -(56 + ewOff), tFootRel, topY, 0, 14, 80 + nsOff * 2);
      addGroundedBox(b.stoneB, mWorld, 56 + ewOff, tFootRel, topY, 0, 14, 80 + nsOff * 2);
    }

    // Continuous outer concourse enclosure wall tying all 4 grandstands together around the perimeter
    addGroundedBox(b.stoneB, mWorld, 0, tFootRel, 22.8, -73.0, 190, 4.5);
    addGroundedBox(b.stoneB, mWorld, 0, tFootRel, 22.8, 73.0, 190, 4.5);
    addGroundedBox(b.stoneB, mWorld, -93.0, tFootRel, 22.8, 0, 4.5, 148);
    addGroundedBox(b.stoneB, mWorld, 93.0, tFootRel, 22.8, 0, 4.5, 148);

    // 4 monumental corner structural pylons & 36 perimeter concrete/steel canopy piers grounding the roof canopies cleanly!
    for (const cx of [-91, 91]) {
      for (const cz of [-71, 71]) {
        addGroundedBox(b.trimB, mWorld, cx, tFootRel, 28.0, cz, 7.5, 7.5);
      }
    }
    for (let x = -76; x <= 76; x += 19) {
      for (const side of [-1, 1] as const) {
        addGroundedBox(b.trimB, mWorld, x, tFootRel, 26.2, side * 72.5, 2.8, 3.6);
        // Cantilever roof truss beam tying outer pier cleanly into inner canopy edge
        addLocalBox(b.metalB, mWorld, x, 24.4, side * 56.5, 1.4, 2.2, 33.5);
      }
    }
    for (let z = -54; z <= 54; z += 18) {
      for (const side of [-1, 1] as const) {
        addGroundedBox(b.trimB, mWorld, side * 92.5, tFootRel, 26.2, z, 3.6, 2.8);
        addLocalBox(b.metalB, mWorld, side * 76.5, 24.4, z, 33.5, 2.2, 1.4);
      }
    }

    // Supported sweeping white steel stadium roof canopies + warm night floodlight fascia
    addLocalBox(b.metalB, mWorld, 0, 26.4, -57, 186, 2.0, 35);
    addLocalBox(b.metalB, mWorld, 0, 26.4, 57, 186, 2.0, 35);
    addLocalBox(b.metalB, mWorld, -76, 26.4, 0, 35, 2.0, 148);
    addLocalBox(b.metalB, mWorld, 76, 26.4, 0, 35, 2.0, 148);
    addLocalBox(b.lightB, mWorld, 0, 25.0, -40.5, 124, 0.9, 1.4);
    addLocalBox(b.lightB, mWorld, 0, 25.0, 40.5, 124, 0.9, 1.4);
    addLocalBox(b.lightB, mWorld, -59.5, 25.0, 0, 1.4, 0.9, 86);
    addLocalBox(b.lightB, mWorld, 59.5, 25.0, 0, 1.4, 0.9, 86);

    // 4b. Pais Arena
    const pSpec = L.paisArena;
    const pRange = sampleFootprintTerrainRange(pSpec.cx, pSpec.cz, pSpec.hx, pSpec.hz, pSpec.yaw);
    const pBaseY = pRange.maxGround + 0.4;
    const pFootRel = pRange.minGround - 9.0 - pBaseY;
    mWorld.makeRotationY(pSpec.yaw).setPosition(pSpec.cx, pBaseY, pSpec.cz);

    const drumH = 10.5 - pFootRel;
    addLocalCyl(b.stoneB, mWorld, unitCyl24, 0, pFootRel + drumH * 0.5, 0, 56, drumH, 44);
    addLocalCyl(b.glassB, mWorld, unitCyl24, 0, 14.0, 0, 54.5, 7.2, 42.8);
    addLocalCyl(b.trimB, mWorld, unitCyl24, 0, 19.6, 0, 57, 4.4, 45);
    addLocalCyl(b.metalB, mWorld, unitCyl24, 0, 23.6, 0, 52, 4.8, 40.5);
    addLocalCyl(b.metalB, mWorld, unitCyl24, 0, 26.6, 0, 34, 2.8, 26);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      addGroundedBox(b.trimB, mWorld, Math.cos(a) * 55.2, pFootRel, 21.5, Math.sin(a) * 43.4, 1.8, 1.8);
    }
    addLocalCyl(b.lightB, mWorld, unitCyl12, 0, 22.0, 0, 56.2, 0.7, 44.2);

    results.push(
      finalizeComplex('teddy_stadium_pais_arena', b, [
        rectToWorldPoly(tSpec.cx, tSpec.cz, tSpec.hx, tSpec.hz, tSpec.yaw),
        rectToWorldPoly(pSpec.cx, pSpec.cz, pSpec.hx, pSpec.hz, pSpec.yaw),
      ]),
    );
  }

  // -------------------------------------------------------------------------
  // 5. David Citadel Hotel Crescent (King David Street)
  // -------------------------------------------------------------------------
  {
    const b = makeBuilders();
    const dcSegs = getDavidCitadelSegments();
    const dcPolys: (readonly Point2[])[] = [];
    let dcMinGround = Infinity;
    let dcMaxGround = -Infinity;
    for (const seg of dcSegs) {
      const r = sampleFootprintTerrainRange(seg.sx, seg.sz, 12, 10, seg.yaw);
      if (r.minGround < dcMinGround) dcMinGround = r.minGround;
      if (r.maxGround > dcMaxGround) dcMaxGround = r.maxGround;
    }
    const dcBaseY = dcMaxGround + 0.3;
    const dcFootRel = dcMinGround - 8.5 - dcBaseY;
    for (const seg of dcSegs) {
      mWorld.makeRotationY(seg.yaw).setPosition(seg.sx, dcBaseY, seg.sz);
      addGroundedBox(b.stoneB, mWorld, 0, dcFootRel, 24.8, 0, 22, 17.5);
      addLocalBox(b.trimB, mWorld, 0, 25.4, 0, 23, 1.3, 18.4);
      addGroundedBox(b.stoneB, mWorld, -2.2, 24.8, 30.2, 0, 16, 16.5);
      addLocalBox(b.glassB, mWorld, 11.1, 9.5, 0, 0.45, 3.6, 14.5);
      addLocalBox(b.glassB, mWorld, 11.1, 16.5, 0, 0.45, 3.6, 14.5);
      addLocalBox(b.glassB, mWorld, 11.1, 22.0, 0, 0.45, 2.8, 14.5);
      dcPolys.push(rectToWorldPoly(seg.sx, seg.sz, 12, 10, seg.yaw));
    }

    results.push(finalizeComplex('david_citadel', b, dcPolys));
  }

  return results;
}

// ---------------------------------------------------------------------------
// Controller Factory (Per-Chunk Spatial Tree Patches, Abortable Fetches, Sacred Boundary)
// ---------------------------------------------------------------------------

interface TreeSubCell {
  readonly cx: number;
  readonly cz: number;
  readonly halfDiag: number;
  readonly start: number;
  readonly count: number;
}

interface LoadedChunkRecord {
  readonly entry: ModernChunkManifestEntry;
  readonly rawBuffer: ArrayBuffer;
  readonly group: THREE.Group;
  readonly geometries: THREE.BufferGeometry[];
  readonly treeRecords: Float32Array;
  readonly treeCount: number;
  readonly triangles: number;
  readonly bufferBytes: number;
  readonly keptBuildings: number;
  cypressMesh: THREE.InstancedMesh | null;
  oliveMesh: THREE.InstancedMesh | null;
  cypressImpostorMesh: THREE.InstancedMesh | null;
  oliveImpostorMesh: THREE.InstancedMesh | null;
  cypressMats: Float32Array | null;
  cypressCols: Float32Array | null;
  readonly cypressCells: readonly TreeSubCell[];
  oliveMats: Float32Array | null;
  oliveCols: Float32Array | null;
  readonly oliveCells: readonly TreeSubCell[];
  cypressTotal: number;
  oliveTotal: number;
  isNearLod: boolean;
  isImpostorLod: boolean;
  decodedCoarse: boolean;
  decodedMaxRoadClass: number;
  decodedMinBldgArea: number;
  decodedSacredVersion: number;
  hiddenForSacredRebuild: boolean;
  hiddenForTerrainRebuild: boolean;
  needsRebuild: boolean;
}

interface ActiveRebuildJob {
  readonly id: string;
  readonly gen: number;
  readonly entry: ModernChunkManifestEntry;
  readonly rawBuffer: ArrayBuffer;
  readonly job: JmchDecodeJob;
  readonly isFreshFetch: boolean;
}

interface PendingFetchBuffer {
  readonly entry: ModernChunkManifestEntry;
  readonly rawBuffer: ArrayBuffer;
}

interface InFlightRecord {
  readonly controller: AbortController;
  readonly promise: Promise<void>;
}

interface FailureRecord {
  attempts: number;
  nextRetryAt: number;
  permanent: boolean;
}

const MAX_TRANSIENT_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 500;
/** Tight per-frame incremental decode budget (ms) split across resumable chunk rebuild stages (M2). */
const REBUILD_FRAME_BUDGET_MS = 3.5;

/** Strict structural validator for manifest.json before publishing `manifest` (M3). */
function validateModernCityManifest(raw: unknown): {
  manifest: ModernCityManifest;
  byId: Map<string, ModernChunkManifestEntry>;
} {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid modern jerusalem manifest: expected object');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'JMCH') {
    throw new Error(`Invalid modern jerusalem manifest format: ${String(obj.format)}`);
  }
  if (typeof obj.chunkSizeMeters !== 'number' || !Number.isFinite(obj.chunkSizeMeters) || obj.chunkSizeMeters <= 0) {
    throw new Error('Invalid modern jerusalem manifest chunkSizeMeters');
  }
  if (!Array.isArray(obj.chunks)) {
    throw new Error('Invalid modern jerusalem manifest: chunks must be an array');
  }
  const byId = new Map<string, ModernChunkManifestEntry>();
  for (let i = 0; i < obj.chunks.length; i++) {
    const item = obj.chunks[i];
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid modern jerusalem manifest entry #${i}: expected non-null object`);
    }
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || e.id.length === 0) {
      throw new Error(`Invalid modern jerusalem manifest entry #${i}: missing id`);
    }
    if (byId.has(e.id)) {
      throw new Error(`Duplicate modern jerusalem manifest chunk id: ${e.id}`);
    }
    if (typeof e.file !== 'string' || e.file.length === 0) {
      throw new Error(`Invalid modern jerusalem manifest entry ${e.id}: missing file`);
    }
    for (const numKey of ['originX', 'originZ', 'minDistFromMount', 'maxDistFromMount', 'bytes', 'buildings', 'roadPolylines', 'roadKm', 'trees']) {
      const v = e[numKey];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`Invalid modern jerusalem manifest entry ${e.id}: non-finite ${numKey}`);
      }
    }
    const b = e.bounds as Record<string, unknown> | null | undefined;
    if (!b || typeof b !== 'object') {
      throw new Error(`Invalid modern jerusalem manifest entry ${e.id}: missing bounds`);
    }
    for (const bk of ['minX', 'maxX', 'minY', 'maxY', 'minZ', 'maxZ']) {
      const bv = b[bk];
      if (typeof bv !== 'number' || !Number.isFinite(bv)) {
        throw new Error(`Invalid modern jerusalem manifest entry ${e.id}: non-finite bounds.${bk}`);
      }
    }
    if ((b.minX as number) > (b.maxX as number) || (b.minZ as number) > (b.maxZ as number)) {
      throw new Error(`Invalid modern jerusalem manifest entry ${e.id}: inverted bounds`);
    }
    byId.set(e.id, item as ModernChunkManifestEntry);
  }
  return { manifest: raw as ModernCityManifest, byId };
}

export const createModernJerusalemFull = (opts?: ModernJerusalemFullOptions): ModernJerusalemFullController =>
  drain(createModernJerusalemFullSteps(opts));

/** The same city, set up one part at a time. */
export function* createModernJerusalemFullSteps(
  opts: ModernJerusalemFullOptions = {},
): Steps<ModernJerusalemFullController> {
  const baseUrl = opts.baseUrl ?? defaultBaseUrl();
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const fetchFn = opts.fetcher ?? ((url: string, signal?: AbortSignal) => fetch(url, { signal }));
  const includeOuterSkirt = opts.includeOuterTerrainSkirt ?? true;

  const group = new THREE.Group();
  group.name = 'modern-jerusalem-full';

  const chunksGroup = new THREE.Group();
  chunksGroup.name = 'modern-jerusalem-chunks';
  group.add(chunksGroup);

  const treesGroup = new THREE.Group();
  treesGroup.name = 'modern-jerusalem-trees';
  group.add(treesGroup);

  const impostorTreesGroup = new THREE.Group();
  impostorTreesGroup.name = 'modern-jerusalem-tree-impostors';
  group.add(impostorTreesGroup);

  const landmarksGroup = new THREE.Group();
  landmarksGroup.name = 'modern-jerusalem-hero-landmarks-v2';
  group.add(landmarksGroup);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  // Shared WebGL2 + WebGPU TSL-native materials (`0` custom shaders, `0` onBeforeCompile, `FrontSide`, `TB_NO_POINT_LIGHTS`)
  const facadeTex = yield* createFacadeTextures();
  own(facadeTex.albedo);
  own(facadeTex.emissive);
  own(facadeTex.normal);
  own(facadeTex.roughness);
  yield;
  const roofTex = own(createRoofTexture());
  yield;
  const roadTex = own(createRoadTexture());
  yield;

  const wallMat = own(makeStandardMat({
    name: 'modern-full-wall-mat',
    color: 0xffffff,
    map: facadeTex.albedo,
    normalMap: facadeTex.normal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: facadeTex.roughness,
    emissive: 0xffffff,
    emissiveMap: facadeTex.emissive,
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.04,
  }));

  const flatRoofMat = own(makeStandardMat({
    name: 'modern-full-roof-mat',
    color: 0xffffff,
    map: roofTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  }));

  const pitchedRoofMat = own(makeStandardMat({
    name: 'modern-full-terracotta-roof-mat',
    color: 0xffffff,
    map: roofTex,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
  }));

  const roadMat = own(makeStandardMat({
    name: 'modern-full-road-mat',
    color: 0xffffff,
    map: roadTex,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }));

  const roadNightMat = own(makeStandardMat({
    name: 'modern-full-road-night-mat',
    color: 0x3a3228,
    emissive: 0xffb84d,
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  }));

  const treeMat = own(makeStandardMat({
    name: 'modern-full-tree-mat',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
  }));

  const heroMats: HeroLandmarkMats = {
    limestone: own(makeStandardMat({
      name: 'modern-full-hero-limestone-mat',
      color: 0xdfd1b8,
      map: roofTex,
      roughness: 0.90,
      metalness: 0.02,
    })),
    trim: own(makeStandardMat({
      name: 'modern-full-hero-trim-mat',
      color: 0xeae0cc,
      roughness: 0.82,
      metalness: 0.04,
    })),
    metalRoof: own(makeStandardMat({
      name: 'modern-full-hero-metal-mat',
      color: 0xd2d6dc,
      roughness: 0.48,
      metalness: 0.32,
    })),
    glassWindow: own(makeStandardMat({
      name: 'modern-full-hero-window-mat',
      color: 0x45515e,
      emissive: 0xffc670,
      emissiveIntensity: 0,
      roughness: 0.34,
      metalness: 0.18,
    })),
    stadiumPitch: own(makeStandardMat({
      name: 'modern-full-hero-pitch-mat',
      color: 0x3b7a36,
      roughness: 0.92,
      metalness: 0.0,
    })),
    floodlight: own(makeStandardMat({
      name: 'modern-full-hero-floodlight-mat',
      color: 0x8f8a7f,
      emissive: 0xffe4ad,
      emissiveIntensity: 0,
      roughness: 0.42,
      metalness: 0.1,
    })),
  };

  const templateCache = own(new IndexedTemplateCache());
  const cypressLod0Geo = own(buildCypressTreeLod0(templateCache));
  const cypressLod1Geo = own(buildCypressTreeLod1(templateCache));
  const oliveLod0Geo = own(buildOlivePineTreeLod0(templateCache));
  const oliveLod1Geo = own(buildOlivePineTreeLod1(templateCache));

  // Compact shared near-LOD-0 overlays: ONLY trees in 30 m sub-cells strictly within `treeLod0DistM` (<= 90 m) render LOD-0.
  const NEAR_LOD0_CAP = 512;
  const createNearLod0Overlay = (name: string, geo: THREE.BufferGeometry): THREE.InstancedMesh => {
    const im = own(new THREE.InstancedMesh(geo, treeMat, NEAR_LOD0_CAP));
    im.name = name;
    im.count = 0;
    im.visible = false;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NEAR_LOD0_CAP * 3), 3).setUsage(THREE.DynamicDrawUsage);
    im.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    treesGroup.add(im);
    return im;
  };
  const nearCypressLod0 = createNearLod0Overlay('modern-trees-cypress-lod0-near', cypressLod0Geo);
  const nearOliveLod0 = createNearLod0Overlay('modern-trees-olive-lod0-near', oliveLod0Geo);
  const nearCBox = new THREE.Box3();
  const nearOBox = new THREE.Box3();

  type ImpostorAsset = { geometry: THREE.BufferGeometry; material: THREE.Material; release?: () => void };
  let cypressImpostorAsset: ImpostorAsset | null = null;
  let oliveImpostorAsset: ImpostorAsset | null = null;
  let impostorTier: 'mob' | 'full' | null = null;
  let impostorLoadToken = 0;

  const releaseImpostorAssets = (): void => {
    for (const rec of loadedChunks.values()) {
      if (rec.cypressImpostorMesh) {
        impostorTreesGroup.remove(rec.cypressImpostorMesh);
        rec.cypressImpostorMesh.dispose();
        rec.cypressImpostorMesh = null;
      }
      if (rec.oliveImpostorMesh) {
        impostorTreesGroup.remove(rec.oliveImpostorMesh);
        rec.oliveImpostorMesh.dispose();
        rec.oliveImpostorMesh = null;
      }
    }
    if (cypressImpostorAsset) {
      cypressImpostorAsset.geometry.dispose();
      cypressImpostorAsset.material.dispose();
      cypressImpostorAsset.release?.();
      cypressImpostorAsset = null;
    }
    if (oliveImpostorAsset) {
      oliveImpostorAsset.geometry.dispose();
      oliveImpostorAsset.material.dispose();
      oliveImpostorAsset.release?.();
      oliveImpostorAsset = null;
    }
  };

  const syncImpostorTier = (quality: QualityPreset): void => {
    if (!opts.impostorFactory || disposed) return;
    const nextTier: 'mob' | 'full' = quality === 'ultra_low' || quality === 'low' ? 'mob' : 'full';
    if (impostorTier === nextTier) return;
    impostorTier = nextTier;
    const token = ++impostorLoadToken;
    releaseImpostorAssets();
    treeBudgetDirty = true;
    void Promise.all([
      opts.impostorFactory('judean_cypress', quality),
      opts.impostorFactory('judean_olive', quality),
    ]).then(([cImp, oImp]) => {
      if (disposed || token !== impostorLoadToken) {
        if (cImp) { cImp.geometry.dispose(); cImp.material.dispose(); cImp.release?.(); }
        if (oImp) { oImp.geometry.dispose(); oImp.material.dispose(); oImp.release?.(); }
        return;
      }
      if (cImp) cypressImpostorAsset = cImp;
      if (oImp) oliveImpostorAsset = oImp;
      if (cImp || oImp) {
        treeBudgetDirty = true;
        if (visible) syncTreeBudgetsAndLods();
      }
    }).catch(() => {});
  };

  yield;
  const builtLandmarks = buildNewHeroLandmarks(landmarksGroup, heroMats, templateCache);
  for (const lm of builtLandmarks) {
    for (const g of lm.geometries) own(g);
  }

  let outerSkirtMesh: THREE.Mesh | null = null;
  let outerSkirtFineGeo: THREE.BufferGeometry | null = null;
  let outerSkirtCoarseGeo: THREE.BufferGeometry | null = null;
  let outerSkirtTris = 0;
  let outerSkirtBytes = 0;
  if (includeOuterSkirt) {
    yield;
    outerSkirtFineGeo = own(buildOuterHillsideSkirt(false));
    yield;
    outerSkirtCoarseGeo = own(buildOuterHillsideSkirt(true));
    const skirtMat = own(makeStandardMat({
      name: 'modern-full-outer-skirt-mat',
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    }));
    const initialCoarse = MODERN_TIER_BUDGETS[opts.quality ?? 'high'].coarseTerrain;
    const initGeo = initialCoarse ? outerSkirtCoarseGeo : outerSkirtFineGeo;
    outerSkirtMesh = new THREE.Mesh(initGeo, skirtMat);
    outerSkirtMesh.name = 'modern-full-outer-hillside-skirt';
    outerSkirtMesh.castShadow = false;
    outerSkirtMesh.receiveShadow = false;
    outerSkirtMesh.visible = false;
    outerSkirtTris = Math.round((initGeo.index?.count ?? 0) / 3);
    outerSkirtBytes = geometryByteSize(initGeo);
    group.add(outerSkirtMesh);
  }

  // Mutable streaming, sacred boundary, incremental rebuild, and retry state
  let disposed = false;
  let visible = true;
  let currentQuality: QualityPreset = opts.quality ?? 'high';
  let currentNightFactor = -1;
  let manifest: ModernCityManifest | null = null;
  const manifestById = new Map<string, ModernChunkManifestEntry>();
  let manifestPromise: Promise<void> | null = null;
  let manifestAbort: AbortController | null = null;
  const manifestFailure: FailureRecord = { attempts: 0, nextRetryAt: 0, permanent: false };

  let explicitMountHalf: number | undefined = opts.sacredBoundary?.mountHalfAmos;
  let activeAmahMeters = opts.sacredBoundary?.amahMeters ?? BASE_AMAH_METERS;
  let activeSacredClearance = opts.sacredBoundary?.clearanceMeters ?? 2.0;
  let activeMountHalf = explicitMountHalf ?? shownMountHalf();
  let activeSacredRect = computeSacredBoundaryRect(activeMountHalf, activeAmahMeters, activeSacredClearance);
  let activeSacredVersion = 0;

  const loadedChunks = new Map<string, LoadedChunkRecord>();
  const inFlight = new Map<string, InFlightRecord>();
  const pendingFetchBuffers = new Map<string, PendingFetchBuffer>();
  const failedChunks = new Map<string, FailureRecord>();
  let earliestRetryAt = Infinity;

  // Monotonic unified incremental decode queue (rebuilds + freshly fetched buffers share one frame budget)
  let rebuildGeneration = 0;
  let activeRebuildGen = 0;
  const rebuildQueueIds: string[] = [];
  const rebuildQueueSet = new Set<string>();
  let activeRebuildJob: ActiveRebuildJob | null = null;

  let treePoolBuilds = 0;
  let treeBudgetDirty = false;
  let lastScheduleCellX = Number.NaN;
  let lastScheduleCellZ = Number.NaN;
  let lastTreeCamX = Number.NaN;
  let lastTreeCamZ = Number.NaN;
  let lastScheduleQuality: QualityPreset | null = null;
  let lastScheduleSacredVersion = -1;
  const lastCamPos = new THREE.Vector3(-59.52, 80, 0);

  // Reusable scratch objects (0 per-frame heap allocations in update())
  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpAxisY = new THREE.Vector3(0, 1, 0);
  const tmpColor = new THREE.Color();
  const candidateEntries: ModernChunkManifestEntry[] = [];
  const candidateDists: number[] = [];
  const sortedLoaded: LoadedChunkRecord[] = [];

  const distToChunkXZ = (camX: number, camZ: number, entry: ModernChunkManifestEntry, halfSize: number): number => {
    const dx = Math.max(0, Math.abs(camX - entry.originX) - halfSize);
    const dz = Math.max(0, Math.abs(camZ - entry.originZ) - halfSize);
    return Math.hypot(dx, dz);
  };

  const syncLandmarkVisibility = (): void => {
    const skirtVisible = Boolean(outerSkirtMesh?.visible);
    for (const lm of builtLandmarks) {
      lm.group.visible =
        !rectIntersectsRect(lm.bounds, activeSacredRect) &&
        (!lm.requiresOuterSkirt || skirtVisible);
    }
  };

  const syncOuterSkirtVisibility = (): void => {
    if (outerSkirtMesh) {
      const wantCoarseSkirt = MODERN_TIER_BUDGETS[currentQuality].coarseTerrain;
      const targetGeo = wantCoarseSkirt ? outerSkirtCoarseGeo : outerSkirtFineGeo;
      if (targetGeo && outerSkirtMesh.geometry !== targetGeo) {
        outerSkirtMesh.geometry = targetGeo;
      }
      if (!visible) {
        outerSkirtMesh.visible = false;
      } else {
        // Show outer hillside skirt whenever camera or any loaded chunk approaches/crosses TERRAIN_RADIUS = 4600 m (H4)
        let needsOuter = lastCamPos.length() > 2600 || currentQuality === 'high' || currentQuality === 'ultra';
        if (!needsOuter) {
          for (const rec of loadedChunks.values()) {
            if (rec.entry.maxDistFromMount > 4200) {
              needsOuter = true;
              break;
            }
          }
        }
        outerSkirtMesh.visible = needsOuter;
      }
    }
    // Keep outer Malha landmarks coupled to their supporting outer terrain skirt (M1)
    syncLandmarkVisibility();
  };
  syncOuterSkirtVisibility();

  const TREE_SUBCELL_M = 30;
  let treeNextScratch = new Int32Array(256);
  const cHeadScratch = new Map<number, number>();
  const oHeadScratch = new Map<number, number>();
  const buildChunkTreePatches = (
    entry: ModernChunkManifestEntry,
    treeRecords: Float32Array,
    treeCount: number,
  ): {
    cypressMesh: THREE.InstancedMesh | null;
    oliveMesh: THREE.InstancedMesh | null;
    cypressMats: Float32Array | null;
    cypressCols: Float32Array | null;
    cypressCells: TreeSubCell[];
    oliveMats: Float32Array | null;
    oliveCols: Float32Array | null;
    oliveCells: TreeSubCell[];
    cypressTotal: number;
    oliveTotal: number;
  } => {
    if (treeCount === 0) {
      return {
        cypressMesh: null, oliveMesh: null,
        cypressMats: null, cypressCols: null, cypressCells: [],
        oliveMats: null, oliveCols: null, oliveCells: [],
        cypressTotal: 0, oliveTotal: 0,
      };
    }
    if (treeNextScratch.length < treeCount) {
      treeNextScratch = new Int32Array(Math.max(treeCount, treeNextScratch.length * 2));
    }
    cHeadScratch.clear();
    oHeadScratch.clear();
    let cypressCount = 0;
    let oliveCount = 0;
    for (let i = treeCount - 1; i >= 0; i--) {
      const base = i * 5;
      const key = ((Math.floor(treeRecords[base]! / TREE_SUBCELL_M) + 2048) << 12) | ((Math.floor(treeRecords[base + 2]! / TREE_SUBCELL_M) + 2048) & 0xfff);
      if ((treeRecords[base + 4]! & 1) === 0) {
        cypressCount++;
        const prev = cHeadScratch.get(key);
        treeNextScratch[i] = prev === undefined ? -1 : prev;
        cHeadScratch.set(key, i);
      } else {
        oliveCount++;
        const prev = oHeadScratch.get(key);
        treeNextScratch[i] = prev === undefined ? -1 : prev;
        oHeadScratch.set(key, i);
      }
    }

    const packSpecies = (
      name: string,
      geo: THREE.BufferGeometry,
      heads: Map<number, number>,
      total: number,
      isOlive: boolean,
    ): { mesh: THREE.InstancedMesh | null; cells: TreeSubCell[] } => {
      if (total <= 0) return { mesh: null, cells: [] };
      const im = new THREE.InstancedMesh(geo, treeMat, total);
      im.name = name;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const mats = im.instanceMatrix.array as Float32Array;
      const cols = new Float32Array(total * 3);
      const cells: TreeSubCell[] = [];
      const wholeBox = new THREE.Box3();
      let cursor = 0;
      for (const headIdx of heads.values()) {
        const start = cursor;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let idx = headIdx; idx !== -1; idx = treeNextScratch[idx]!) {
          const base = idx * 5;
          const x = treeRecords[base]!;
          const y = treeRecords[base + 1]!;
          const z = treeRecords[base + 2]!;
          const sc = treeRecords[base + 3]!;
          const variant = (treeRecords[base + 4]! >>> 1) / 127;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
          tmpPos.set(x, y, z);
          tmpQuat.setFromAxisAngle(tmpAxisY, variant * Math.PI * 2);
          const hScale = sc * (0.90 + variant * 0.22);
          const xzScale = sc * (0.92 + (1 - variant) * 0.18);
          tmpScale.set(xzScale, hScale, xzScale);
          tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
          tmpMatrix.toArray(mats, cursor * 16);
          if (!isOlive) {
            const shade = 0.80 + variant * 0.36;
            tmpColor.setRGB(shade * 0.92, shade * 1.02, shade * 0.88);
          } else {
            const shade = 0.80 + variant * 0.38;
            const warm = variant * 0.12;
            tmpColor.setRGB(shade * (0.94 + warm), shade * (1.02 + warm * 0.4), shade * (0.86 - warm * 0.3));
          }
          tmpColor.toArray(cols, cursor * 3);
          wholeBox.expandByPoint(tmpPos);
          cursor++;
        }
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const halfDiag = Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) + 4.5;
        cells.push({ cx, cz, halfDiag, start, count: cursor - start });
      }
      im.instanceColor = new THREE.InstancedBufferAttribute(cols, 3).setUsage(THREE.DynamicDrawUsage);
      im.count = cursor;
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
      wholeBox.expandByScalar(12);
      im.boundingBox = wholeBox;
      im.boundingSphere = wholeBox.getBoundingSphere(new THREE.Sphere());
      treePoolBuilds++;
      return { mesh: im, cells };
    };

    const cy = packSpecies(`${entry.id}-trees-cypress`, cypressLod1Geo, cHeadScratch, cypressCount, false);
    const ol = packSpecies(`${entry.id}-trees-olive`, oliveLod1Geo, oHeadScratch, oliveCount, true);
    return {
      cypressMesh: cy.mesh, oliveMesh: ol.mesh,
      cypressMats: null, cypressCols: null, cypressCells: cy.cells,
      oliveMats: null, oliveCols: null, oliveCells: ol.cells,
      cypressTotal: cypressCount, oliveTotal: oliveCount,
    };
  };

  /**
   * Enforces exact integer `<= budget.maxTrees` across per-chunk spatial tree patches
   * and partitions 30 m sub-cells cleanly between LOD-0 (`<= 90 m`), LOD-1, and 1-quad hemi-octahedral impostors.
   */
  const syncTreeBudgetsAndLods = (): void => {
    treeBudgetDirty = false;
    const budget = MODERN_TIER_BUDGETS[currentQuality];
    const halfSize = manifest ? manifest.chunkSizeMeters * 0.5 : 600;
    const camX = lastCamPos.x;
    const camZ = lastCamPos.z;
    lastTreeCamX = camX;
    lastTreeCamZ = camZ;

    sortedLoaded.length = 0;
    let totalAvail = 0;
    for (const rec of loadedChunks.values()) {
      if (rec.hiddenForSacredRebuild || rec.hiddenForTerrainRebuild) {
        if (rec.cypressMesh) { rec.cypressMesh.count = 0; rec.cypressMesh.visible = false; }
        if (rec.oliveMesh) { rec.oliveMesh.count = 0; rec.oliveMesh.visible = false; }
        if (rec.cypressImpostorMesh) { rec.cypressImpostorMesh.count = 0; rec.cypressImpostorMesh.visible = false; }
        if (rec.oliveImpostorMesh) { rec.oliveImpostorMesh.count = 0; rec.oliveImpostorMesh.visible = false; }
        continue;
      }
      sortedLoaded.push(rec);
      totalAvail += rec.cypressTotal + rec.oliveTotal;
    }
    sortedLoaded.sort(
      (a, b) => distToChunkXZ(camX, camZ, a.entry, halfSize) - distToChunkXZ(camX, camZ, b.entry, halfSize),
    );

    const scaleRatio = totalAvail > budget.maxTrees && totalAvail > 0 ? budget.maxTrees / totalAvail : 1;
    let remaining = budget.maxTrees;

    let nearCCount = 0;
    let nearOCount = 0;
    nearCBox.makeEmpty();
    nearOBox.makeEmpty();
    const nearCMats = nearCypressLod0.instanceMatrix.array as Float32Array;
    const nearCCols = nearCypressLod0.instanceColor!.array as Float32Array;
    const nearOMats = nearOliveLod0.instanceMatrix.array as Float32Array;
    const nearOCols = nearOliveLod0.instanceColor!.array as Float32Array;

    const ensureImpostorClone = (
      src: THREE.InstancedMesh,
      srcMats: Float32Array,
      srcCols: Float32Array,
      asset: { geometry: THREE.BufferGeometry; material: THREE.Material },
    ): THREE.InstancedMesh => {
      const count = src.instanceMatrix.count;
      const imp = new THREE.InstancedMesh(asset.geometry, asset.material, count);
      imp.name = `${src.name}-impostor`;
      imp.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      imp.instanceMatrix.array.set(srcMats);
      imp.instanceColor = new THREE.InstancedBufferAttribute(srcCols.slice(), 3).setUsage(THREE.DynamicDrawUsage);
      imp.boundingBox = src.boundingBox;
      imp.boundingSphere = src.boundingSphere;
      imp.castShadow = false;
      imp.receiveShadow = false;
      imp.frustumCulled = true;
      impostorTreesGroup.add(imp);
      return imp;
    };

    const nearCutoff = budget.treeLod0DistM;
    // Pad sub-cell promotion cutoff by the 2.5 m continuous re-sync threshold so no promoted tree can ever exceed nearCutoff.
    const effectiveNearCutoff = nearCutoff > 0 ? Math.max(0, nearCutoff - 2.5) : 0;
    const impCutoff = budget.treeImpostorDistM;
    const maxTransitionDist = Math.max(nearCutoff, impCutoff) + 60;

    for (let i = 0; i < sortedLoaded.length; i++) {
      const rec = sortedLoaded[i]!;
      const chunkDist = distToChunkXZ(camX, camZ, rec.entry, halfSize);
      const chunkTotal = rec.cypressTotal + rec.oliveTotal;
      if (chunkTotal === 0) continue;

      const targetChunkTrees = Math.min(remaining, Math.floor(chunkTotal * scaleRatio));
      remaining -= targetChunkTrees;

      const wantCypress =
        chunkTotal > 0 ? Math.min(rec.cypressTotal, Math.floor((targetChunkTrees * rec.cypressTotal) / chunkTotal)) : 0;
      const wantOlive = Math.min(rec.oliveTotal, targetChunkTrees - wantCypress);
      const extraCypress = Math.min(rec.cypressTotal - wantCypress, targetChunkTrees - wantCypress - wantOlive);
      const finalCypress = wantCypress + extraCypress;

      const isStraddling = chunkDist <= maxTransitionDist;
      rec.isNearLod = false;
      rec.isImpostorLod = !isStraddling && chunkDist > impCutoff && Boolean(cypressImpostorAsset || oliveImpostorAsset);

      const syncSpecies = (
        mesh: THREE.InstancedMesh | null,
        impMeshRef: 'cypressImpostorMesh' | 'oliveImpostorMesh',
        matsKey: 'cypressMats' | 'oliveMats',
        colsKey: 'cypressCols' | 'oliveCols',
        cells: readonly TreeSubCell[],
        quota: number,
        impAsset: ImpostorAsset | null,
        isOlive: boolean,
      ): void => {
        if (!mesh) return;
        if (quota <= 0) {
          mesh.count = 0;
          mesh.visible = false;
          const impM = rec[impMeshRef];
          if (impM) { impM.count = 0; impM.visible = false; }
          return;
        }
        if (!isStraddling) {
          const useImp = chunkDist > impCutoff && Boolean(impAsset);
          if (useImp && !rec[impMeshRef] && impAsset) {
            const sMats = rec[matsKey] ?? (mesh.instanceMatrix.array as Float32Array);
            const sCols = rec[colsKey] ?? (mesh.instanceColor!.array as Float32Array);
            rec[impMeshRef] = ensureImpostorClone(mesh, sMats, sCols, impAsset);
          }
          const impM = rec[impMeshRef];
          if (useImp && impM) {
            mesh.count = 0;
            mesh.visible = false;
            if (rec[matsKey] && impM.count !== quota) {
              impM.instanceMatrix.array.set(rec[matsKey]!.subarray(0, quota * 16), 0);
              impM.instanceColor!.array.set(rec[colsKey]!.subarray(0, quota * 3), 0);
              impM.instanceMatrix.needsUpdate = true;
              impM.instanceColor!.needsUpdate = true;
            }
            impM.count = quota;
            impM.visible = true;
          } else {
            if (rec[matsKey] && mesh.count !== quota) {
              mesh.instanceMatrix.array.set(rec[matsKey]!.subarray(0, quota * 16), 0);
              mesh.instanceColor!.array.set(rec[colsKey]!.subarray(0, quota * 3), 0);
              mesh.instanceMatrix.needsUpdate = true;
              mesh.instanceColor!.needsUpdate = true;
            }
            mesh.count = quota;
            mesh.visible = true;
            if (impM) { impM.count = 0; impM.visible = false; }
          }
          return;
        }

        // Lazily snapshot source buffers ONLY on chunks that actually enter the straddling transition zone (1–4 chunks).
        if (!rec[matsKey]) {
          rec[matsKey] = new Float32Array(mesh.instanceMatrix.array as Float32Array);
          rec[colsKey] = new Float32Array(mesh.instanceColor!.array as Float32Array);
        }
        const srcMats = rec[matsKey]!;
        const srcCols = rec[colsKey]!;

        // Per-30m sub-cell split: strictly <= nearCutoff -> LOD-0 overlay, <= impCutoff -> LOD-1, > impCutoff -> Impostor.
        const lod1Mats = mesh.instanceMatrix.array as Float32Array;
        const lod1Cols = mesh.instanceColor!.array as Float32Array;
        let lod1Count = 0;
        let impCount = 0;
        let left = quota;
        let impM = rec[impMeshRef];
        for (let c = 0; c < cells.length && left > 0; c++) {
          const cell = cells[c]!;
          const take = Math.min(cell.count, left);
          left -= take;
          const cellDist = Math.hypot(cell.cx - camX, cell.cz - camZ);
          const fitsNearLod0 = effectiveNearCutoff > 0 && cellDist + cell.halfDiag <= effectiveNearCutoff;
          if (fitsNearLod0 && ((!isOlive && nearCCount + take <= NEAR_LOD0_CAP) || (isOlive && nearOCount + take <= NEAR_LOD0_CAP))) {
            const dstM = isOlive ? nearOMats : nearCMats;
            const dstC = isOlive ? nearOCols : nearCCols;
            const dstOff = isOlive ? nearOCount : nearCCount;
            const box = isOlive ? nearOBox : nearCBox;
            dstM.set(srcMats.subarray(cell.start * 16, (cell.start + take) * 16), dstOff * 16);
            dstC.set(srcCols.subarray(cell.start * 3, (cell.start + take) * 3), dstOff * 3);
            for (let k = 0; k < take; k++) {
              const mOff = (cell.start + k) * 16;
              box.expandByPoint(tmpPos.set(srcMats[mOff + 12]!, srcMats[mOff + 13]!, srcMats[mOff + 14]!));
            }
            if (isOlive) nearOCount += take;
            else nearCCount += take;
            rec.isNearLod = true;
          } else if (cellDist > impCutoff && impAsset) {
            if (!impM) {
              impM = ensureImpostorClone(mesh, srcMats, srcCols, impAsset);
              rec[impMeshRef] = impM;
            }
            (impM.instanceMatrix.array as Float32Array).set(
              srcMats.subarray(cell.start * 16, (cell.start + take) * 16),
              impCount * 16,
            );
            (impM.instanceColor!.array as Float32Array).set(
              srcCols.subarray(cell.start * 3, (cell.start + take) * 3),
              impCount * 3,
            );
            impCount += take;
            rec.isImpostorLod = true;
          } else {
            lod1Mats.set(srcMats.subarray(cell.start * 16, (cell.start + take) * 16), lod1Count * 16);
            lod1Cols.set(srcCols.subarray(cell.start * 3, (cell.start + take) * 3), lod1Count * 3);
            lod1Count += take;
          }
        }
        mesh.count = lod1Count;
        mesh.visible = lod1Count > 0;
        if (lod1Count > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor!.needsUpdate = true;
        }
        if (impM) {
          impM.count = impCount;
          impM.visible = impCount > 0;
          if (impCount > 0) {
            impM.instanceMatrix.needsUpdate = true;
            impM.instanceColor!.needsUpdate = true;
          }
        }
      };

      syncSpecies(rec.cypressMesh, 'cypressImpostorMesh', 'cypressMats', 'cypressCols', rec.cypressCells, finalCypress, cypressImpostorAsset, false);
      syncSpecies(rec.oliveMesh, 'oliveImpostorMesh', 'oliveMats', 'oliveCols', rec.oliveCells, wantOlive, oliveImpostorAsset, true);
    }

    nearCypressLod0.count = nearCCount;
    nearCypressLod0.visible = nearCCount > 0;
    if (nearCCount > 0) {
      nearCBox.expandByScalar(12);
      nearCypressLod0.boundingBox!.copy(nearCBox);
      nearCBox.getBoundingSphere(nearCypressLod0.boundingSphere!);
      nearCypressLod0.instanceMatrix.needsUpdate = true;
      nearCypressLod0.instanceColor!.needsUpdate = true;
    }
    nearOliveLod0.count = nearOCount;
    nearOliveLod0.visible = nearOCount > 0;
    if (nearOCount > 0) {
      nearOBox.expandByScalar(12);
      nearOliveLod0.boundingBox!.copy(nearOBox);
      nearOBox.getBoundingSphere(nearOliveLod0.boundingSphere!);
      nearOliveLod0.instanceMatrix.needsUpdate = true;
      nearOliveLod0.instanceColor!.needsUpdate = true;
    }
  };

  syncImpostorTier(currentQuality);

  const disposeChunkRecord = (rec: LoadedChunkRecord): void => {
    chunksGroup.remove(rec.group);
    if (rec.cypressImpostorMesh) {
      impostorTreesGroup.remove(rec.cypressImpostorMesh);
      rec.cypressImpostorMesh.dispose();
      rec.cypressImpostorMesh = null;
    }
    if (rec.oliveImpostorMesh) {
      impostorTreesGroup.remove(rec.oliveImpostorMesh);
      rec.oliveImpostorMesh.dispose();
      rec.oliveImpostorMesh = null;
    }
    if (rec.cypressMesh) {
      treesGroup.remove(rec.cypressMesh);
      rec.cypressMesh.dispose();
      rec.cypressMesh = null;
    }
    if (rec.oliveMesh) {
      treesGroup.remove(rec.oliveMesh);
      rec.oliveMesh.dispose();
      rec.oliveMesh = null;
    }
    for (const geo of rec.geometries) geo.dispose();
  };

  const evictChunk = (id: string): void => {
    const rec = loadedChunks.get(id);
    if (!rec) return;
    disposeChunkRecord(rec);
    loadedChunks.delete(id);
    rebuildQueueSet.delete(id);
    if (activeRebuildJob && activeRebuildJob.id === id) {
      activeRebuildJob = null;
    }
    treeBudgetDirty = true;
  };

  const mountDecodedChunk = (
    entry: ModernChunkManifestEntry,
    rawBuffer: ArrayBuffer,
    decoded: DecodedJmchChunk,
  ): void => {
    if (disposed) {
      decoded.wallsGeo?.dispose();
      decoded.flatRoofsGeo?.dispose();
      decoded.pitchedRoofsGeo?.dispose();
      decoded.roadsGeo?.dispose();
      decoded.roadNightGeo?.dispose();
      return;
    }

    const budget = MODERN_TIER_BUDGETS[currentQuality];
    const existing = loadedChunks.get(entry.id);
    if (existing) {
      disposeChunkRecord(existing);
      loadedChunks.delete(entry.id);
    }

    const cGroup = new THREE.Group();
    cGroup.name = `modern-chunk-${entry.id}`;
    const geos: THREE.BufferGeometry[] = [];
    const showStrips = currentNightFactor > 0.04;

    const addPart = (
      name: string,
      geo: THREE.BufferGeometry | null,
      mat: THREE.Material,
      nightOnly = false,
      terrainDependent = false,
    ): void => {
      if (!geo) return;
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (terrainDependent) mesh.userData.terrainDependent = true;
      if (nightOnly) {
        mesh.visible = showStrips;
        mesh.userData.nightStrip = true;
      }
      cGroup.add(mesh);
    };

    addPart(`${entry.id}-walls`, decoded.wallsGeo, wallMat);
    addPart(`${entry.id}-roofs-flat`, decoded.flatRoofsGeo, flatRoofMat);
    addPart(`${entry.id}-roofs-pitched`, decoded.pitchedRoofsGeo, pitchedRoofMat);
    addPart(`${entry.id}-roads`, decoded.roadsGeo, roadMat, false, true);
    addPart(`${entry.id}-roads-night`, decoded.roadNightGeo, roadNightMat, true, true);

    const trees = buildChunkTreePatches(entry, decoded.treeRecords, decoded.treeCount);
    if (trees.cypressMesh) treesGroup.add(trees.cypressMesh);
    if (trees.oliveMesh) treesGroup.add(trees.oliveMesh);

    chunksGroup.add(cGroup);
    loadedChunks.set(entry.id, {
      entry,
      rawBuffer,
      group: cGroup,
      geometries: geos,
      treeRecords: decoded.treeRecords,
      treeCount: decoded.treeCount,
      triangles: decoded.triangles,
      bufferBytes: decoded.bufferBytes,
      keptBuildings: decoded.keptBuildings,
      cypressMesh: trees.cypressMesh,
      oliveMesh: trees.oliveMesh,
      cypressImpostorMesh: null,
      oliveImpostorMesh: null,
      cypressMats: trees.cypressMats,
      cypressCols: trees.cypressCols,
      cypressCells: trees.cypressCells,
      oliveMats: trees.oliveMats,
      oliveCols: trees.oliveCols,
      oliveCells: trees.oliveCells,
      cypressTotal: trees.cypressTotal,
      oliveTotal: trees.oliveTotal,
      isNearLod: false,
      isImpostorLod: false,
      decodedCoarse: budget.coarseTerrain,
      decodedMaxRoadClass: budget.maxRoadClass,
      decodedMinBldgArea: budget.minBuildingAreaSqM,
      decodedSacredVersion: activeSacredVersion,
      hiddenForSacredRebuild: false,
      hiddenForTerrainRebuild: false,
      needsRebuild: false,
    });
    treeBudgetDirty = true;
    syncOuterSkirtVisibility();
    opts.onChunkLoaded?.(entry.id, cGroup);
  };

  const evictOutOfRangeAndAbortInFlight = (cameraWorldPos: THREE.Vector3, quality: QualityPreset): void => {
    if (!manifest) return;
    const budget = MODERN_TIER_BUDGETS[quality];
    const halfSize = manifest.chunkSizeMeters * 0.5;
    const camX = cameraWorldPos.x;
    const camZ = cameraWorldPos.z;

    for (const [id, rec] of inFlight) {
      const entry = manifestById.get(id);
      if (!entry || distToChunkXZ(camX, camZ, entry, halfSize) > budget.evictRadiusM) {
        rec.controller.abort();
        inFlight.delete(id);
      }
    }

    for (const [id, pending] of pendingFetchBuffers) {
      if (distToChunkXZ(camX, camZ, pending.entry, halfSize) > budget.evictRadiusM) {
        pendingFetchBuffers.delete(id);
      }
    }

    if (
      activeRebuildJob &&
      activeRebuildJob.isFreshFetch &&
      distToChunkXZ(camX, camZ, activeRebuildJob.entry, halfSize) > budget.evictRadiusM
    ) {
      activeRebuildJob = null;
    }

    for (const [id, rec] of loadedChunks) {
      if (distToChunkXZ(camX, camZ, rec.entry, halfSize) > budget.evictRadiusM) {
        evictChunk(id);
      }
    }
  };

  /**
   * Queues only loaded chunks whose active terrain LOD, tier filter, or sacred boundary overlap changed.
   * - Immediately hides chunks intersecting an expanded sacred boundary (`< 1 ms` visual protection).
   * - Immediately hides terrain-dependent meshes (roads, Light Rail/night strips, trees) when coarse/fine
   *   terrain LOD switches so stale terrain-draped geometry never floats or sinks on frame 0 (H1!).
   * - Defers re-decoding to resumable micro-sliced stages inside the frame budget (M2!).
   */
  const enqueueStaleLoadedChunks = (prevSacredRect: Rect2 | null): void => {
    const budget = MODERN_TIER_BUDGETS[currentQuality];
    const halfSize = manifest ? manifest.chunkSizeMeters * 0.5 : 600;
    const camX = lastCamPos.x;
    const camZ = lastCamPos.z;
    const showStrips = currentNightFactor > 0.04;

    // If a freshly fetched chunk was mid-decode under the previous tier/sacred boundary, return it to
    // pendingFetchBuffers so it restarts cleanly under the new generation without re-fetching!
    if (activeRebuildJob && activeRebuildJob.isFreshFetch && !loadedChunks.has(activeRebuildJob.id)) {
      if (distToChunkXZ(camX, camZ, activeRebuildJob.entry, halfSize) <= budget.evictRadiusM) {
        pendingFetchBuffers.set(activeRebuildJob.id, {
          entry: activeRebuildJob.entry,
          rawBuffer: activeRebuildJob.rawBuffer,
        });
      }
    }

    rebuildGeneration += 1;
    activeRebuildGen = rebuildGeneration;
    activeRebuildJob = null;
    rebuildQueueIds.length = 0;
    rebuildQueueSet.clear();

    for (const rec of loadedChunks.values()) {
      const terrainLodChanged = rec.decodedCoarse !== budget.coarseTerrain;
      const tierChanged =
        terrainLodChanged ||
        rec.decodedMaxRoadClass !== budget.maxRoadClass ||
        rec.decodedMinBldgArea !== budget.minBuildingAreaSqM;

      let sacredChanged = false;
      if (rec.decodedSacredVersion !== activeSacredVersion) {
        const cbMinX = rec.entry.bounds.minX - 10;
        const cbMaxX = rec.entry.bounds.maxX + 10;
        const cbMinZ = rec.entry.bounds.minZ - 10;
        const cbMaxZ = rec.entry.bounds.maxZ + 10;
        const hitsNewSacred =
          cbMaxX >= activeSacredRect.minX &&
          cbMinX <= activeSacredRect.maxX &&
          cbMaxZ >= activeSacredRect.minZ &&
          cbMinZ <= activeSacredRect.maxZ;
        const hitsPrevSacred =
          prevSacredRect !== null &&
          cbMaxX >= prevSacredRect.minX &&
          cbMinX <= prevSacredRect.maxX &&
          cbMaxZ >= prevSacredRect.minZ &&
          cbMinZ <= prevSacredRect.maxZ;

        if (hitsNewSacred) {
          // Instant visual protection: hide group & all child meshes before next frame renders!
          rec.group.visible = false;
          for (let ci = 0; ci < rec.group.children.length; ci++) {
            rec.group.children[ci]!.visible = false;
          }
          if (rec.cypressMesh) rec.cypressMesh.visible = false;
          if (rec.oliveMesh) rec.oliveMesh.visible = false;
          rec.hiddenForSacredRebuild = true;
          rec.needsRebuild = true;
          treeBudgetDirty = true;
          sacredChanged = true;
        } else if (hitsPrevSacred) {
          rec.needsRebuild = true;
          sacredChanged = true;
        } else if (!rec.needsRebuild) {
          rec.decodedSacredVersion = activeSacredVersion;
        }
      }

      if (terrainLodChanged && !rec.hiddenForSacredRebuild) {
        // H1: Immediately hide stale coarse/fine roads, Light Rail / night strips, and tree patches on frame 0!
        for (let ci = 0; ci < rec.group.children.length; ci++) {
          const child = rec.group.children[ci]!;
          if (child.userData.terrainDependent === true) {
            child.visible = false;
          }
        }
        if (rec.cypressMesh) rec.cypressMesh.visible = false;
        if (rec.oliveMesh) rec.oliveMesh.visible = false;
        rec.hiddenForTerrainRebuild = true;
        treeBudgetDirty = true;
      } else if (!terrainLodChanged && rec.hiddenForTerrainRebuild && !rec.hiddenForSacredRebuild) {
        // User toggled back to matching terrain LOD before rebuild ran -> restore immediately!
        for (let ci = 0; ci < rec.group.children.length; ci++) {
          const child = rec.group.children[ci]!;
          if (child.userData.terrainDependent === true) {
            child.visible = child.userData.nightStrip === true ? showStrips : true;
          }
        }
        rec.hiddenForTerrainRebuild = false;
        treeBudgetDirty = true;
      }

      if (tierChanged || sacredChanged || rec.needsRebuild) {
        rebuildQueueIds.push(rec.entry.id);
        rebuildQueueSet.add(rec.entry.id);
      }
    }

    if (rebuildQueueIds.length > 1) {
      // Sort farthest-first so `.pop()` processes nearest chunks first in O(1) without shifting!
      rebuildQueueIds.sort((idA, idB) => {
        const a = loadedChunks.get(idA);
        const b = loadedChunks.get(idB);
        const dA = a ? distToChunkXZ(camX, camZ, a.entry, halfSize) : Infinity;
        const dB = b ? distToChunkXZ(camX, camZ, b.entry, halfSize) : Infinity;
        return dB - dA;
      });
    }
  };

  /**
   * Unified resumable decode queue covering BOTH stale chunk rebuilds AND newly fetched chunk buffers
   * inside one shared per-frame budget (`<= 3.5 ms` including frame-0 transition work), eliminating
   * synchronous microtask decode/mount spikes during streaming (M2!).
   */
  const processRebuildQueueFrameBudget = (drainAll = false, frameStartMs?: number): void => {
    if (disposed || (activeRebuildJob === null && rebuildQueueIds.length === 0 && pendingFetchBuffers.size === 0)) {
      return;
    }
    const gen = activeRebuildGen;
    const startMs = frameStartMs ?? performance.now();
    const deadlineMs = drainAll ? Infinity : startMs + REBUILD_FRAME_BUDGET_MS;
    const halfSize = manifest ? manifest.chunkSizeMeters * 0.5 : 600;
    let mountedAny = false;
    let freedFetchSlot = false;

    while (activeRebuildJob !== null || rebuildQueueIds.length > 0 || pendingFetchBuffers.size > 0) {
      if (disposed || activeRebuildGen !== gen) {
        activeRebuildJob = null;
        break;
      }
      if (!drainAll && performance.now() >= deadlineMs) {
        break;
      }

      if (!activeRebuildJob) {
        const budget = MODERN_TIER_BUDGETS[currentQuality];
        // 1. Prioritize nearest stale loaded chunks awaiting rebuild
        if (rebuildQueueIds.length > 0) {
          const id = rebuildQueueIds.pop()!;
          if (!rebuildQueueSet.delete(id)) continue;
          const rec = loadedChunks.get(id);
          if (!rec) continue;

          const stillStale =
            rec.needsRebuild ||
            rec.decodedCoarse !== budget.coarseTerrain ||
            rec.decodedMaxRoadClass !== budget.maxRoadClass ||
            rec.decodedMinBldgArea !== budget.minBuildingAreaSqM ||
            rec.decodedSacredVersion !== activeSacredVersion;
          if (!stillStale) continue;

          activeRebuildJob = {
            id,
            gen,
            entry: rec.entry,
            rawBuffer: rec.rawBuffer,
            job: createJmchDecodeJob(rec.rawBuffer, {
              coarseTerrain: budget.coarseTerrain,
              sacredRect: activeSacredRect,
              maxRoadClass: budget.maxRoadClass,
              minBuildingAreaSqM: budget.minBuildingAreaSqM,
            }),
            isFreshFetch: false,
          };
        } else if (pendingFetchBuffers.size > 0) {
          // 2. Pick nearest freshly fetched chunk buffer from the pending queue
          let bestId: string | null = null;
          let bestDist = Infinity;
          for (const [id, pending] of pendingFetchBuffers) {
            const d = distToChunkXZ(lastCamPos.x, lastCamPos.z, pending.entry, halfSize);
            if (d < bestDist) {
              bestDist = d;
              bestId = id;
            }
          }
          if (!bestId) break;
          const pending = pendingFetchBuffers.get(bestId)!;
          pendingFetchBuffers.delete(bestId);
          freedFetchSlot = true;

          // Re-verify relevance before starting decode
          if (loadedChunks.has(bestId) || bestDist > budget.evictRadiusM) {
            continue;
          }

          try {
            activeRebuildJob = {
              id: bestId,
              gen,
              entry: pending.entry,
              rawBuffer: pending.rawBuffer,
              job: createJmchDecodeJob(pending.rawBuffer, {
                coarseTerrain: budget.coarseTerrain,
                sacredRect: activeSacredRect,
                maxRoadClass: budget.maxRoadClass,
                minBuildingAreaSqM: budget.minBuildingAreaSqM,
              }),
              isFreshFetch: true,
            };
          } catch (err) {
            // Exact-once bounded failure accounting for malformed headers
            recordFailure(bestId, false);
            console.warn(`Modern Jerusalem chunk ${bestId} failed to decode:`, err);
            continue;
          }
        } else {
          break;
        }
      }

      let done = false;
      try {
        done = activeRebuildJob.job.step(deadlineMs);
      } catch (err) {
        const failedJob = activeRebuildJob;
        activeRebuildJob = null;
        if (failedJob.isFreshFetch) {
          // Exact-once bounded failure accounting for malformed payloads discovered mid-decode
          recordFailure(failedJob.id, false);
          freedFetchSlot = true;
        }
        console.warn(`Modern Jerusalem chunk ${failedJob.id} failed to decode:`, err);
        continue;
      }

      if (!done) {
        // Yield cleanly mid-chunk right at the frame deadline; resumes next frame!
        break;
      }

      const finishedJob = activeRebuildJob;
      activeRebuildJob = null;
      const curBudget = MODERN_TIER_BUDGETS[currentQuality];
      const stillValid = finishedJob.isFreshFetch
        ? !disposed &&
          visible &&
          activeRebuildGen === gen &&
          !loadedChunks.has(finishedJob.id) &&
          distToChunkXZ(lastCamPos.x, lastCamPos.z, finishedJob.entry, halfSize) <= curBudget.evictRadiusM
        : !disposed && activeRebuildGen === gen && loadedChunks.has(finishedJob.id);

      if (!stillValid) {
        const staleDecoded = finishedJob.job.finish();
        staleDecoded.wallsGeo?.dispose();
        staleDecoded.flatRoofsGeo?.dispose();
        staleDecoded.pitchedRoofsGeo?.dispose();
        staleDecoded.roadsGeo?.dispose();
        staleDecoded.roadNightGeo?.dispose();
        continue;
      }

      mountDecodedChunk(finishedJob.entry, finishedJob.rawBuffer, finishedJob.job.finish());
      if (finishedJob.isFreshFetch) {
        // Clear retry record ONLY after final decode + mount succeeds!
        failedChunks.delete(finishedJob.id);
        freedFetchSlot = true;
      }
      mountedAny = true;
    }

    if (mountedAny && visible && treeBudgetDirty) {
      syncTreeBudgetsAndLods();
    }
    if (freedFetchSlot && !disposed && visible && manifest) {
      scheduleStreaming(lastCamPos, currentQuality, true);
    }
  };

  const recordFailure = (id: string, isPermanent: boolean): void => {
    const prev = failedChunks.get(id) ?? { attempts: 0, nextRetryAt: 0, permanent: false };
    prev.attempts += 1;
    if (isPermanent || prev.attempts >= MAX_TRANSIENT_RETRIES) {
      prev.permanent = true;
      prev.nextRetryAt = Infinity;
    } else {
      prev.nextRetryAt = Date.now() + BASE_RETRY_DELAY_MS * Math.pow(2, prev.attempts - 1);
      if (prev.nextRetryAt < earliestRetryAt) earliestRetryAt = prev.nextRetryAt;
    }
    failedChunks.set(id, prev);
  };

  const recordManifestFailure = (isPermanent: boolean): void => {
    manifestFailure.attempts += 1;
    if (isPermanent || manifestFailure.attempts >= MAX_TRANSIENT_RETRIES) {
      manifestFailure.permanent = true;
      manifestFailure.nextRetryAt = Infinity;
    } else {
      manifestFailure.nextRetryAt = Date.now() + BASE_RETRY_DELAY_MS * Math.pow(2, manifestFailure.attempts - 1);
      if (manifestFailure.nextRetryAt < earliestRetryAt) earliestRetryAt = manifestFailure.nextRetryAt;
    }
  };

  const startChunkLoad = (entry: ModernChunkManifestEntry): void => {
    if (
      disposed ||
      loadedChunks.has(entry.id) ||
      inFlight.has(entry.id) ||
      pendingFetchBuffers.has(entry.id) ||
      (activeRebuildJob !== null && activeRebuildJob.id === entry.id)
    ) {
      return;
    }
    const fail = failedChunks.get(entry.id);
    if (fail && (fail.permanent || Date.now() < fail.nextRetryAt)) return;

    const reqAbort = new AbortController();
    const halfSize = manifest ? manifest.chunkSizeMeters * 0.5 : 600;

    const promise = (async () => {
      let recordedFailure = false;
      try {
        const res = await fetchFn(`${normalizedBase}${entry.file}`, reqAbort.signal);
        if (disposed || reqAbort.signal.aborted) return;
        if (!res.ok) {
          const is4xx = res.status >= 400 && res.status < 500;
          recordFailure(entry.id, is4xx);
          recordedFailure = true;
          throw new Error(`HTTP ${res.status} loading ${entry.file}`);
        }
        const buf = await res.arrayBuffer();
        if (disposed || !visible || reqAbort.signal.aborted) return;
        // Post-fetch relevance check: never queue a chunk that fell out of range during flight
        const curBudget = MODERN_TIER_BUDGETS[currentQuality];
        if (distToChunkXZ(lastCamPos.x, lastCamPos.z, entry, halfSize) > curBudget.evictRadiusM) return;

        // Route newly fetched buffer into the unified resumable decode queue processed inside update() —
        // zero synchronous decode/mount spikes inside fetch microtasks!
        // Failure record is cleared ONLY after decode + mount succeeds in processRebuildQueueFrameBudget().
        pendingFetchBuffers.set(entry.id, { entry, rawBuffer: buf });
      } catch (err) {
        if (!disposed && !reqAbort.signal.aborted && !(err instanceof Error && err.name === 'AbortError')) {
          if (!recordedFailure) {
            recordFailure(entry.id, false);
            recordedFailure = true;
          }
          console.warn(`Modern Jerusalem chunk ${entry.id} failed to load:`, err);
        }
      } finally {
        const cur = inFlight.get(entry.id);
        if (cur && cur.controller === reqAbort) {
          inFlight.delete(entry.id);
        }
        if (!disposed && visible && manifest) {
          const curBudget = MODERN_TIER_BUDGETS[currentQuality];
          if (inFlight.size + pendingFetchBuffers.size < curBudget.maxConcurrent) {
            scheduleStreaming(lastCamPos, currentQuality, true);
          }
        }
      }
    })();

    inFlight.set(entry.id, { controller: reqAbort, promise });
  };

  const scheduleStreaming = (cameraWorldPos: THREE.Vector3, quality: QualityPreset, force = false): void => {
    if (disposed || !visible || !manifest) return;
    const now = Date.now();
    const retryDue = earliestRetryAt !== Infinity && now >= earliestRetryAt;
    const cellX = Math.round(cameraWorldPos.x / 64);
    const cellZ = Math.round(cameraWorldPos.z / 64);
    const dxTree = cameraWorldPos.x - lastTreeCamX;
    const dzTree = cameraWorldPos.z - lastTreeCamZ;
    const treeCamMoved = !(dxTree * dxTree + dzTree * dzTree < 2.5 * 2.5);
    if (
      !force &&
      !retryDue &&
      cellX === lastScheduleCellX &&
      cellZ === lastScheduleCellZ &&
      quality === lastScheduleQuality &&
      activeSacredVersion === lastScheduleSacredVersion &&
      !treeBudgetDirty
    ) {
      if (treeCamMoved) syncTreeBudgetsAndLods();
      return;
    }
    const qualityChanged = quality !== lastScheduleQuality;
    const cellChanged = cellX !== lastScheduleCellX || cellZ !== lastScheduleCellZ || treeCamMoved;
    lastScheduleCellX = cellX;
    lastScheduleCellZ = cellZ;
    lastScheduleQuality = quality;
    lastScheduleSacredVersion = activeSacredVersion;

    const budget = MODERN_TIER_BUDGETS[quality];
    const halfSize = manifest.chunkSizeMeters * 0.5;
    const camX = cameraWorldPos.x;
    const camZ = cameraWorldPos.z;

    // 1. Cancel out-of-range fetches & evict out-of-range loaded/pending chunks FIRST (prevents rebuilding evicted chunks!)
    evictOutOfRangeAndAbortInFlight(cameraWorldPos, quality);

    // 2. If tier changed, enqueue ONLY remaining in-range stale chunks (and restart any active fresh decode job)
    if (qualityChanged && (loadedChunks.size > 0 || activeRebuildJob?.isFreshFetch)) {
      enqueueStaleLoadedChunks(null);
    }

    // 3. Prioritize nearest unloaded chunks within loadRadiusM & track next retry wakeup for stationary cameras (H2)
    let nextPendingRetryAt =
      !manifestFailure.permanent && manifestFailure.attempts > 0 && manifestFailure.nextRetryAt > now
        ? manifestFailure.nextRetryAt
        : Infinity;

    const activeFetchPipeline = inFlight.size + pendingFetchBuffers.size;
    candidateEntries.length = 0;
    candidateDists.length = 0;
    for (let i = 0; i < manifest.chunks.length; i++) {
      const entry = manifest.chunks[i]!;
      if (
        loadedChunks.has(entry.id) ||
        inFlight.has(entry.id) ||
        pendingFetchBuffers.has(entry.id) ||
        (activeRebuildJob !== null && activeRebuildJob.id === entry.id)
      ) {
        continue;
      }
      const d = distToChunkXZ(camX, camZ, entry, halfSize);
      if (d > budget.loadRadiusM) continue;
      const fail = failedChunks.get(entry.id);
      if (fail) {
        if (fail.permanent) continue;
        if (now < fail.nextRetryAt) {
          if (fail.nextRetryAt < nextPendingRetryAt) nextPendingRetryAt = fail.nextRetryAt;
          continue;
        }
      }
      if (activeFetchPipeline < budget.maxConcurrent) {
        // Insertion sort into pre-allocated scratch buffers (0 heap allocations)
        let pos = candidateDists.length;
        while (pos > 0 && candidateDists[pos - 1]! > d) {
          candidateDists[pos] = candidateDists[pos - 1]!;
          candidateEntries[pos] = candidateEntries[pos - 1]!;
          pos--;
        }
        candidateDists[pos] = d;
        candidateEntries[pos] = entry;
      }
    }
    earliestRetryAt = nextPendingRetryAt;

    if (activeFetchPipeline < budget.maxConcurrent && candidateEntries.length > 0) {
      const slots = budget.maxConcurrent - activeFetchPipeline;
      const launchCount = Math.min(slots, candidateEntries.length);
      for (let i = 0; i < launchCount; i++) {
        startChunkLoad(candidateEntries[i]!);
      }
    }

    syncOuterSkirtVisibility();
    if (treeBudgetDirty || qualityChanged || cellChanged) {
      syncTreeBudgetsAndLods();
    }
  };

  const ensureManifest = (): void => {
    if (disposed || manifest || manifestPromise) return;
    if (manifestFailure.permanent || Date.now() < manifestFailure.nextRetryAt) return;
    const reqAbort = new AbortController();
    manifestAbort = reqAbort;
    manifestPromise = (async () => {
      let recordedFailure = false;
      try {
        const res = await fetchFn(`${normalizedBase}manifest.json`, reqAbort.signal);
        if (disposed || reqAbort.signal.aborted) return;
        if (!res.ok) {
          const is4xx = res.status >= 400 && res.status < 500;
          recordManifestFailure(is4xx);
          recordedFailure = true;
          throw new Error(`HTTP ${res.status} loading modern jerusalem manifest.json`);
        }
        const rawJson: unknown = await res.json();
        if (disposed || reqAbort.signal.aborted) return;
        // Validate EVERY manifest entry & build lookup map BEFORE publishing `manifest` (M3!)
        const validated = validateModernCityManifest(rawJson);
        manifestById.clear();
        for (const [id, entry] of validated.byId) {
          manifestById.set(id, entry);
        }
        manifest = validated.manifest;
        manifestFailure.attempts = 0;
        manifestFailure.nextRetryAt = 0;
        manifestFailure.permanent = false;
        if (visible) scheduleStreaming(lastCamPos, currentQuality, true);
      } catch (err) {
        if (!disposed && !reqAbort.signal.aborted && !(err instanceof Error && err.name === 'AbortError')) {
          if (!recordedFailure) {
            recordManifestFailure(false);
            recordedFailure = true;
          }
          manifestPromise = null;
          console.warn('Modern Jerusalem manifest failed to load:', err);
        }
      } finally {
        if (manifestAbort === reqAbort) manifestAbort = null;
      }
    })();
  };

  const applySolarGlow = (solarHour: number): void => {
    const night = computeNightFactor(solarHour);
    if (Math.abs(night - currentNightFactor) < 1e-4) return;
    currentNightFactor = night;
    wallMat.emissiveIntensity = night * 1.25;
    roadNightMat.emissiveIntensity = night * 1.95;
    heroMats.glassWindow.emissiveIntensity = night * 1.35;
    heroMats.floodlight.emissiveIntensity = night * 2.0;

    const showStrips = night > 0.04;
    for (const rec of loadedChunks.values()) {
      if (rec.hiddenForSacredRebuild || rec.hiddenForTerrainRebuild) continue;
      for (const child of rec.group.children) {
        if (child.userData.nightStrip === true) {
          child.visible = showStrips;
        }
      }
    }
  };

  const applySacredBoundary = (boundary?: SacredBoundaryOptions): void => {
    const nextHalf =
      boundary && boundary.mountHalfAmos !== undefined
        ? boundary.mountHalfAmos
        : explicitMountHalf ?? shownMountHalf();
    const nextAmah =
      boundary && boundary.amahMeters !== undefined ? boundary.amahMeters : activeAmahMeters;
    const nextClear =
      boundary && boundary.clearanceMeters !== undefined ? boundary.clearanceMeters : activeSacredClearance;

    if (boundary && boundary.mountHalfAmos !== undefined) {
      explicitMountHalf = boundary.mountHalfAmos;
    }

    // Fast numeric comparison — 0 string/object allocations on stationary frames (L1)
    if (
      nextHalf === activeMountHalf &&
      nextAmah === activeAmahMeters &&
      nextClear === activeSacredClearance
    ) {
      return;
    }

    const prevRect = activeSacredRect;
    activeMountHalf = nextHalf;
    activeAmahMeters = nextAmah;
    activeSacredClearance = nextClear;
    activeSacredVersion += 1;
    activeSacredRect = computeSacredBoundaryRect(activeMountHalf, activeAmahMeters, activeSacredClearance);
    syncLandmarkVisibility();
    enqueueStaleLoadedChunks(prevRect);
    if (visible && treeBudgetDirty) syncTreeBudgetsAndLods();
  };

  const controller: ModernJerusalemFullController = {
    group,
    landmarksGroup,
    chunksGroup,
    treesGroup,
    get manifestReady() {
      return manifestPromise;
    },

    setSacredBoundary(boundary: SacredBoundaryOptions): void {
      if (disposed) return;
      applySacredBoundary(boundary);
    },

    update(
      cameraWorldPos: THREE.Vector3,
      solarHour: number,
      quality: QualityPreset,
      sacredBoundary?: SacredBoundaryOptions,
    ): void {
      if (disposed) return;
      const frameStartMs = performance.now();
      const prevQuality = currentQuality;
      currentQuality = quality;
      lastCamPos.copy(cameraWorldPos);
      // Evict out-of-range chunks FIRST on tier change before sacred/tier rebuild queues touch them (H3)
      if (prevQuality !== quality) {
        syncImpostorTier(quality);
        if (manifest) evictOutOfRangeAndAbortInFlight(cameraWorldPos, quality);
      }
      applySacredBoundary(sacredBoundary);
      applySolarGlow(solarHour);
      if (!visible) return;
      ensureManifest();
      scheduleStreaming(cameraWorldPos, quality, false);
      processRebuildQueueFrameBudget(false, frameStartMs);
    },

    setVisible(nextVisible: boolean): void {
      if (disposed) return;
      visible = nextVisible;
      group.visible = nextVisible;
      if (!nextVisible) {
        // Cancel in-flight fetches & queued raw fetches cleanly while hidden
        for (const rec of inFlight.values()) rec.controller.abort();
        inFlight.clear();
        pendingFetchBuffers.clear();
        if (activeRebuildJob) {
          if (!activeRebuildJob.isFreshFetch && loadedChunks.has(activeRebuildJob.id) && !rebuildQueueSet.has(activeRebuildJob.id)) {
            rebuildQueueIds.push(activeRebuildJob.id);
            rebuildQueueSet.add(activeRebuildJob.id);
          }
          activeRebuildJob = null;
        }
      }
      syncOuterSkirtVisibility();
      if (nextVisible) {
        ensureManifest();
        scheduleStreaming(lastCamPos, currentQuality, true);
      }
    },

    async flushPendingLoads(): Promise<void> {
      if (disposed) return;
      ensureManifest();
      if (manifestPromise) await manifestPromise;
      let guard = 0;
      while (!disposed && visible && guard++ < 64) {
        scheduleStreaming(lastCamPos, currentQuality, true);
        processRebuildQueueFrameBudget(true);
        if (
          inFlight.size === 0 &&
          pendingFetchBuffers.size === 0 &&
          rebuildQueueIds.length === 0 &&
          activeRebuildJob === null
        ) {
          break;
        }
        if (inFlight.size > 0) {
          await Promise.all([...inFlight.values()].map((r) => r.promise));
        }
      }
      if (!disposed && visible) {
        processRebuildQueueFrameBudget(true);
        syncTreeBudgetsAndLods();
      }
    },

    getStats(): ModernJerusalemFullStats {
      let buildingsLoaded = 0;
      let roadKmLoaded = 0;
      let treesLoaded = 0;
      let activeTreeInstances = 0;
      let totalTriangles = outerSkirtMesh?.visible ? outerSkirtTris : 0;
      let drawCalls = outerSkirtMesh?.visible ? 1 : 0;
      let bufferBytes = outerSkirtMesh?.visible ? outerSkirtBytes : 0;

      for (const lm of builtLandmarks) {
        if (!lm.group.visible) continue;
        totalTriangles += lm.triangles;
        drawCalls += lm.group.children.length;
        bufferBytes += lm.bufferBytes;
      }

      const cLod0Tris = Math.round((cypressLod0Geo.index?.count ?? 0) / 3);
      const cLod1Tris = Math.round((cypressLod1Geo.index?.count ?? 0) / 3);
      const oLod0Tris = Math.round((oliveLod0Geo.index?.count ?? 0) / 3);
      const oLod1Tris = Math.round((oliveLod1Geo.index?.count ?? 0) / 3);

      if (nearCypressLod0.visible && nearCypressLod0.count > 0) {
        activeTreeInstances += nearCypressLod0.count;
        totalTriangles += cLod0Tris * nearCypressLod0.count;
        drawCalls++;
        bufferBytes += nearCypressLod0.instanceMatrix.array.byteLength + (nearCypressLod0.instanceColor?.array.byteLength ?? 0);
      }
      if (nearOliveLod0.visible && nearOliveLod0.count > 0) {
        activeTreeInstances += nearOliveLod0.count;
        totalTriangles += oLod0Tris * nearOliveLod0.count;
        drawCalls++;
        bufferBytes += nearOliveLod0.instanceMatrix.array.byteLength + (nearOliveLod0.instanceColor?.array.byteLength ?? 0);
      }

      for (const rec of loadedChunks.values()) {
        buildingsLoaded += rec.keptBuildings;
        roadKmLoaded += rec.entry.roadKm;
        treesLoaded += rec.treeCount;
        if (!rec.hiddenForSacredRebuild) {
          totalTriangles += rec.triangles;
          bufferBytes += rec.bufferBytes;
          for (const child of rec.group.children) {
            if (child.visible) drawCalls++;
          }
        }
        if (rec.cypressMesh && rec.cypressMesh.visible && rec.cypressMesh.count > 0) {
          activeTreeInstances += rec.cypressMesh.count;
          totalTriangles += cLod1Tris * rec.cypressMesh.count;
          drawCalls++;
          bufferBytes += rec.cypressMesh.instanceMatrix.array.byteLength + (rec.cypressMesh.instanceColor?.array.byteLength ?? 0);
        }
        if (rec.cypressImpostorMesh && rec.cypressImpostorMesh.visible && rec.cypressImpostorMesh.count > 0) {
          activeTreeInstances += rec.cypressImpostorMesh.count;
          totalTriangles += 2 * rec.cypressImpostorMesh.count;
          drawCalls++;
          bufferBytes += rec.cypressImpostorMesh.instanceMatrix.array.byteLength + (rec.cypressImpostorMesh.instanceColor?.array.byteLength ?? 0);
        }
        if (rec.oliveMesh && rec.oliveMesh.visible && rec.oliveMesh.count > 0) {
          activeTreeInstances += rec.oliveMesh.count;
          totalTriangles += oLod1Tris * rec.oliveMesh.count;
          drawCalls++;
          bufferBytes += rec.oliveMesh.instanceMatrix.array.byteLength + (rec.oliveMesh.instanceColor?.array.byteLength ?? 0);
        }
        if (rec.oliveImpostorMesh && rec.oliveImpostorMesh.visible && rec.oliveImpostorMesh.count > 0) {
          activeTreeInstances += rec.oliveImpostorMesh.count;
          totalTriangles += 2 * rec.oliveImpostorMesh.count;
          drawCalls++;
          bufferBytes += rec.oliveImpostorMesh.instanceMatrix.array.byteLength + (rec.oliveImpostorMesh.instanceColor?.array.byteLength ?? 0);
        }
      }

      return {
        manifestLoaded: manifest !== null,
        totalChunksInManifest: manifest?.chunks.length ?? 0,
        loadedChunks: loadedChunks.size,
        loadingChunks: inFlight.size + pendingFetchBuffers.size + (activeRebuildJob ? 1 : 0) + rebuildQueueIds.length,
        buildingsLoaded,
        roadKmLoaded: Number(roadKmLoaded.toFixed(2)),
        treesLoaded,
        activeTreeInstances,
        totalTriangles,
        drawCalls,
        bufferBytes,
        bufferMiB: Number((bufferBytes / (1024 * 1024)).toFixed(2)),
        visible,
        quality: currentQuality,
        nightFactor: Number(Math.max(0, currentNightFactor).toFixed(3)),
        landmarksCount: MODERN_HERO_LANDMARK_IDS.length,
        treePoolBuilds,
      };
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      rebuildGeneration += 1;
      activeRebuildJob = null;
      rebuildQueueIds.length = 0;
      rebuildQueueSet.clear();
      manifestAbort?.abort();
      manifestAbort = null;
      manifestById.clear();
      for (const rec of inFlight.values()) rec.controller.abort();
      inFlight.clear();
      pendingFetchBuffers.clear();
      failedChunks.clear();
      earliestRetryAt = Infinity;
      for (const id of [...loadedChunks.keys()]) {
        evictChunk(id);
      }
      impostorLoadToken++;
      releaseImpostorAssets();
      for (let i = owned.length - 1; i >= 0; i--) {
        owned[i]!.dispose();
      }
      owned.length = 0;
      chunksGroup.clear();
      treesGroup.clear();
      impostorTreesGroup.clear();
      landmarksGroup.clear();
      group.clear();
    },
  };

  return controller;
}

/**
 * Full Modern Jerusalem — Lazy-Loaded Spatial Chunk-Streamed Cityscape (`bayis_shlishi` + `present_only`).
 *
 * Streams Greater Jerusalem (`±6.5 km` around Even HaShtiyah) from compact `JMCH` v1 binary chunks
 * generated from free OpenFreeMap Z14 open data:
 *   - 30,000–50,000 unthinned 3D Jerusalem buildings (flat limestone, pitched terracotta, civic & towers)
 *   - Hundreds of km of draped OSM avenues, streets, paths & Jerusalem Light Rail with warm night accent strips
 *   - Tens of thousands of instanced city trees (Mediterranean cypress + rounded olive/Aleppo pine)
 *   - 5 new hero modern landmarks complementing (never duplicating) the 17 landmarks in `jerusalemCity.ts`:
 *       1. Mahane Yehuda Shuk
 *       2. Mamilla Avenue (Alrov Promenade)
 *       3. Waldorf Astoria / Historic Palace Hotel
 *       4. Teddy Stadium & Pais Arena (Malha)
 *       5. Notre Dame de France & David Citadel Crescent (facing New Gate)
 *
 * Strict engine & WebGPU guardrails:
 *   - Dynamically imported ONLY when Modern Jerusalem is active (`0` cold-boot cost)
 *   - 100% pure `MeshStandardMaterial` (`0` `ShaderMaterial`, `0` custom `onBeforeCompile`, `0` WebGPU TSL fallbacks)
 *   - `0` `THREE.PointLight` constructors, `TB_NO_POINT_LIGHTS: ''` on every material
 *   - `THREE.FrontSide` on every material (`0` `DoubleSide`)
 *   - 100% indexed `BufferGeometry` (zero non-indexed conversions), exact-sized typed arrays (zero oversized subarray pinning)
 *   - Clean `.dispose()` releasing every geometry, material, texture, and aborting in-flight chunk fetches
 */
import * as THREE from 'three';
import { IndexedGeometryBuilder, IndexedTemplateCache } from '../engine/indexedGeometry';
import { drawnTerrainHeightAt, terrainHeightAt, type QualityPreset } from '../engine/scene';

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

export interface ModernJerusalemFullOptions {
  /** Base URL ending with `/` where `manifest.json` and `chunks/*.bin` live. */
  readonly baseUrl?: string;
  /** Optional custom fetch function (supports Node headless verification or custom caches). */
  readonly fetcher?: (url: string, signal?: AbortSignal) => Promise<Response>;
  /** Initial quality tier (updated dynamically via `update()`). */
  readonly quality?: QualityPreset;
  /** Optional callback fired whenever a streamed chunk mounts into the scene graph. */
  readonly onChunkLoaded?: (chunkId: string, chunkGroup: THREE.Group) => void;
  /** Include the outer 4.55–6.8 km hillside skirt supporting Malha/Gilo/Ramot/Pisgat Ze'ev. Default `true`. */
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
  readonly visible: boolean;
  readonly quality: QualityPreset;
  readonly nightFactor: number;
  readonly landmarksCount: number;
}

export interface ModernJerusalemFullController {
  readonly group: THREE.Group;
  readonly landmarksGroup: THREE.Group;
  readonly chunksGroup: THREE.Group;
  readonly treesGroup: THREE.Group;
  readonly manifestReady: Promise<void> | null;
  update(cameraWorldPos: THREE.Vector3, solarHour: number, quality: QualityPreset): void;
  setVisible(visible: boolean): void;
  flushPendingLoads(): Promise<void>;
  getStats(): ModernJerusalemFullStats;
  dispose(): void;
}

export interface DecodedJmchChunk {
  readonly originX: number;
  readonly originZ: number;
  readonly buildingCount: number;
  readonly roadPolyCount: number;
  readonly treeCount: number;
  readonly wallsGeo: THREE.BufferGeometry | null;
  readonly flatRoofsGeo: THREE.BufferGeometry | null;
  readonly pitchedRoofsGeo: THREE.BufferGeometry | null;
  readonly roadsGeo: THREE.BufferGeometry | null;
  readonly roadNightGeo: THREE.BufferGeometry | null;
  /** Packed stride-5 array: `[x, y, z, scale, kindByte]` per tree. */
  readonly treeRecords: Float32Array;
  readonly triangles: number;
}

// ---------------------------------------------------------------------------
// Constants & Tier Budgets
// ---------------------------------------------------------------------------

interface TierBudget {
  readonly loadRadiusM: number;
  readonly evictRadiusM: number;
  readonly maxConcurrent: number;
  readonly maxTrees: number;
  readonly showOuterSkirt: boolean;
}

const TIER_BUDGETS: Record<QualityPreset, TierBudget> = {
  ultra_low: { loadRadiusM: 2100, evictRadiusM: 2700, maxConcurrent: 3, maxTrees: 3500, showOuterSkirt: false },
  low:       { loadRadiusM: 2500, evictRadiusM: 3200, maxConcurrent: 4, maxTrees: 8000, showOuterSkirt: false },
  medium:    { loadRadiusM: 4500, evictRadiusM: 5300, maxConcurrent: 5, maxTrees: 24000, showOuterSkirt: false },
  high:      { loadRadiusM: 7000, evictRadiusM: 8200, maxConcurrent: 6, maxTrees: 55000, showOuterSkirt: true },
  ultra:     { loadRadiusM: 7500, evictRadiusM: 9000, maxConcurrent: 8, maxTrees: 90000, showOuterSkirt: true },
};

// Half-widths & sRGB tones matching `classifyRoad` in `scripts/build-modern-jerusalem.mjs`
const ROAD_HALF_WIDTHS = [5.6, 4.8, 3.8, 3.0, 2.1, 1.35, 2.2] as const;
const ROAD_COLORS_RGB: readonly (readonly [number, number, number])[] = [
  [0.18, 0.19, 0.21], // 0 motorway / trunk asphalt
  [0.21, 0.22, 0.24], // 1 primary avenue asphalt
  [0.26, 0.27, 0.29], // 2 secondary avenue asphalt
  [0.31, 0.31, 0.32], // 3 tertiary street
  [0.37, 0.36, 0.34], // 4 minor / residential street
  [0.64, 0.59, 0.50], // 5 pedestrian / limestone walkway
  [0.44, 0.43, 0.41], // 6 Jerusalem Light Rail trackbed
];

const HERO_LANDMARKS_META = [
  { id: 'mahane_yehuda_shuk', name: 'Mahane Yehuda Shuk', x: -2218.0, z: -730.0 },
  { id: 'mamilla_avenue', name: 'Mamilla Avenue', x: -1156.3, z: 53.4 },
  { id: 'waldorf_astoria', name: 'Waldorf Astoria (Palace Hotel)', x: -1638.9, z: 53.4 },
  { id: 'teddy_stadium_pais_arena', name: 'Teddy Stadium & Pais Arena', x: -4298.1, z: 3003.0 },
  { id: 'notre_dame_david_citadel', name: 'Notre Dame de France & David Citadel', x: -955.8, z: -208.8 },
] as const;

export const MODERN_HERO_LANDMARK_IDS = HERO_LANDMARKS_META.map((m) => m.id);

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
  // Bright midday 7.0..17.0 => 0; sunset 17.2..19.6 => 0..1; night 19.6..4.8 => 1; dawn 4.8..7.0 => 1..0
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

/**
 * Generates paired 512×512 Jerusalem-stone facade ashlar/window albedo + warm night-window emissive
 * `THREE.DataTexture`s. Works identically across WebGL2, WebGPU TSL, and headless Node tests.
 */
function createFacadeTextures(): { albedo: THREE.DataTexture; emissive: THREE.DataTexture } {
  const size = 512;
  const albedoData = new Uint8Array(size * size * 4);
  const emissiveData = new Uint8Array(size * size * 4);

  // Tile covers 4 floors vertically (128 px/floor ≈ 3.2 m) × 4 bays horizontally (128 px/bay ≈ 3.2 m)
  const cell = 128;
  const courseH = 16; // 8 ashlar limestone courses per floor (~0.40 m each)

  for (let y = 0; y < size; y++) {
    const floorIdx = Math.floor(y / cell);
    const fy = y % cell;
    const courseIdx = Math.floor(y / courseH);
    const cy = y % courseH;
    const courseTint = (hash2d(courseIdx, 19.3) - 0.5) * 14;

    for (let x = 0; x < size; x++) {
      const bayIdx = Math.floor(x / cell);
      const fx = x % cell;
      const o = (y * size + x) * 4;

      // Running-bond Jerusalem stone ashlar courses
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
      if (isMortar) {
        r -= 22;
        g -= 21;
        b -= 19;
      }

      // Floor slab stringcourse band & stone window sill/lintel
      if (fy < 7) {
        r -= 14;
        g -= 14;
        b -= 12;
      }

      // Recessed window opening per bay: fx in [30..98], fy in [28..96]
      const inFrame = fx >= 25 && fx <= 103 && fy >= 23 && fy <= 101;
      const inGlass = fx >= 31 && fx <= 97 && fy >= 30 && fy <= 94;
      const isMullion = inGlass && (Math.abs(fx - 64) <= 2 || Math.abs(fy - 62) <= 1);

      let er = 0;
      let eg = 0;
      let eb = 0;

      if (inGlass && !isMullion) {
        const winSeed = hash2d(bayIdx * 13.7 + 3.1, floorIdx * 29.3 + 7.7);
        // Dark reflective Jerusalem daytime glass with subtle sky-top gradient
        const grad = (fy - 30) / 64;
        r = 56 + grad * 20 + (winSeed - 0.5) * 12;
        g = 66 + grad * 22 + (winSeed - 0.5) * 10;
        b = 78 + grad * 24 + (winSeed - 0.5) * 12;

        // Warm lit residential/office windows at twilight & night (~44% of panes)
        if (winSeed > 0.56) {
          const cxDist = Math.abs((fx - 64) / 33);
          const cyDist = Math.abs((fy - 62) / 32);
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
      } else if (inFrame) {
        // Dressed Jerusalem-stone window surround, lintel & sill shadow
        const sillBoost = fy > 95 ? 16 : fy < 29 ? -18 : -8;
        r += sillBoost;
        g += sillBoost;
        b += sillBoost;
      }

      albedoData[o] = Math.max(0, Math.min(255, Math.round(r)));
      albedoData[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
      albedoData[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
      albedoData[o + 3] = 255;

      emissiveData[o] = er;
      emissiveData[o + 1] = eg;
      emissiveData[o + 2] = eb;
      emissiveData[o + 3] = 255;
    }
  }

  const albedo = new THREE.DataTexture(albedoData, size, size, THREE.RGBAFormat);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.generateMipmaps = true;
  albedo.minFilter = THREE.LinearMipmapLinearFilter;
  albedo.magFilter = THREE.LinearFilter;
  albedo.needsUpdate = true;

  const emissive = new THREE.DataTexture(emissiveData, size, size, THREE.RGBAFormat);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.generateMipmaps = true;
  emissive.minFilter = THREE.LinearMipmapLinearFilter;
  emissive.magFilter = THREE.LinearFilter;
  emissive.needsUpdate = true;

  return { albedo, emissive };
}

/** Subtle weathered rooftop limestone/gravel DataTexture (`256×256`). */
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

/** Subtle draped street asphalt & dashed centerline lane markings (`256×256`). */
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

// ---------------------------------------------------------------------------
// JMCH v1 Chunk Binary Decoder (100% Indexed, Exact-Sized BufferAttributes)
// ---------------------------------------------------------------------------

export function decodeJmchChunk(buffer: ArrayBuffer): DecodedJmchChunk {
  const dv = new DataView(buffer);
  if (buffer.byteLength < 48) {
    throw new Error(`JMCH chunk too small (${buffer.byteLength} bytes)`);
  }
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

  // Pass 1: Fast exact vertex/index pre-count so every BufferAttribute is allocated at exact final size
  // (zero reallocations, zero `.subarray()` views pinning oversized buffers).
  let scanOff = 48;
  let wallVertsTotal = 0;
  let wallIdxTotal = 0;
  let flatVertsTotal = 0;
  let flatIdxTotal = 0;
  let pitchedVertsTotal = 0;
  let pitchedIdxTotal = 0;

  for (let b = 0; b < buildingCount; b++) {
    const n = dv.getUint8(scanOff);
    const triCount = dv.getUint8(scanOff + 1);
    const flags = dv.getUint8(scanOff + 11);
    const roofType = flags & 0x03;

    wallVertsTotal += n * 4;
    wallIdxTotal += n * 6;
    if (roofType === 1) {
      // Hipped/pyramidal terracotta roof: 3 verts per sloped facet
      pitchedVertsTotal += n * 3;
      pitchedIdxTotal += n * 3;
    } else if (roofType === 2) {
      // Flat roof + stepped civic penthouse crown (extra ring of n verts + n side quads + triCount cap)
      flatVertsTotal += n + n;
      flatIdxTotal += triCount * 3 + triCount * 3;
      wallVertsTotal += n * 4;
      wallIdxTotal += n * 6;
    } else {
      flatVertsTotal += n;
      flatIdxTotal += triCount * 3;
    }
    scanOff += 12 + n * 4 + triCount * 3;
  }

  const roadsStartOff = scanOff;
  let roadVertsTotal = 0;
  let roadIdxTotal = 0;
  let nightVertsTotal = 0;
  let nightIdxTotal = 0;

  for (let r = 0; r < roadPolyCount; r++) {
    const rFlags = dv.getUint8(scanOff + 1);
    const pCount = dv.getUint16(scanOff + 2, true);
    const count = Math.min(pCount, 260);
    if (count >= 2) {
      let segDist = 0;
      let prevX = originX + dv.getInt16(scanOff + 4, true) * localScale;
      let prevZ = originZ + dv.getInt16(scanOff + 8, true) * localScale;
      for (let k = 1; k < count; k++) {
        const pOff = scanOff + 4 + k * 6;
        const px = originX + dv.getInt16(pOff, true) * localScale;
        const pz = originZ + dv.getInt16(pOff + 4, true) * localScale;
        const len = Math.hypot(px - prevX, pz - prevZ);
        if (len > 0.25) {
          roadVertsTotal += 4;
          roadIdxTotal += 6;
          if ((rFlags & 1) !== 0 && len > 0.5 && (Math.floor(segDist / 18) & 1) === 0) {
            nightVertsTotal += 4;
            nightIdxTotal += 6;
          }
        }
        segDist += len;
        prevX = px;
        prevZ = pz;
      }
    }
    scanOff += 4 + pCount * 6;
  }
  const treesStartOff = scanOff;

  // Allocate exact-sized output typed arrays
  const wallPos = new Float32Array(wallVertsTotal * 3);
  const wallNorm = new Float32Array(wallVertsTotal * 3);
  const wallUv = new Float32Array(wallVertsTotal * 2);
  const wallCol = new Float32Array(wallVertsTotal * 3);
  const wallIdx = wallVertsTotal < 65536 ? new Uint16Array(wallIdxTotal) : new Uint32Array(wallIdxTotal);

  const flatPos = new Float32Array(flatVertsTotal * 3);
  const flatNorm = new Float32Array(flatVertsTotal * 3);
  const flatUv = new Float32Array(flatVertsTotal * 2);
  const flatCol = new Float32Array(flatVertsTotal * 3);
  const flatIdx = flatVertsTotal < 65536 ? new Uint16Array(flatIdxTotal) : new Uint32Array(flatIdxTotal);

  const pitchPos = new Float32Array(pitchedVertsTotal * 3);
  const pitchNorm = new Float32Array(pitchedVertsTotal * 3);
  const pitchUv = new Float32Array(pitchedVertsTotal * 2);
  const pitchCol = new Float32Array(pitchedVertsTotal * 3);
  const pitchIdx = pitchedVertsTotal < 65536 ? new Uint16Array(pitchedIdxTotal) : new Uint32Array(pitchedIdxTotal);

  // Pass 2: Populate building walls, flat/stepped roofs, and pitched terracotta roofs
  let off = 48;
  let wv = 0;
  let wi = 0;
  let fv = 0;
  let fi = 0;
  let pv = 0;
  let pi = 0;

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

  for (let b = 0; b < buildingCount; b++) {
    const n = dv.getUint8(off++);
    const triCount = dv.getUint8(off++);
    const botY = dv.getInt16(off, true) * yScale; off += 2;
    const topY = dv.getInt16(off, true) * yScale; off += 2;
    const visibleH = dv.getUint16(off, true) / 16; off += 2;
    const rByte = dv.getUint8(off++);
    const gByte = dv.getUint8(off++);
    const bByte = dv.getUint8(off++);
    const flags = dv.getUint8(off++);
    const roofType = flags & 0x03;

    const rLin = srgbToLinear(rByte / 255);
    const gLin = srgbToLinear(gByte / 255);
    const bLin = srgbToLinear(bByte / 255);

    let cx = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      const wx = originX + dv.getInt16(off, true) * localScale; off += 2;
      const wz = originZ + dv.getInt16(off, true) * localScale; off += 2;
      ringX[i] = wx;
      ringZ[i] = wz;
      cx += wx;
      cz += wz;
    }
    cx /= n;
    cz /= n;

    // Emit main vertical facade walls (outward normals for negative signed-area XZ rings)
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

    if (roofType === 1) {
      // Hipped/pyramid Jerusalem terracotta tile roof rising above eaves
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

        // Winding: (a, b, apex) -> normal = (b - a) × (apex - a) pointing outward & upward (+Y)
        const e1x = bx - ax;
        const e1y = 0;
        const e1z = bz - az;
        const e2x = cx - ax;
        const e2y = apexY - topY;
        const e2z = cz - az;
        let fnx = e1y * e2z - e1z * e2y;
        let fny = e1z * e2x - e1x * e2z;
        let fnz = e1x * e2y - e1y * e2x;
        // Ensure upward normal (if ring edge inverted, flip winding cleanly)
        const flip = fny < 0;
        if (flip) {
          fnx = -fnx;
          fny = -fny;
          fnz = -fnz;
        }
        const fLen = Math.hypot(fnx, fny, fnz) || 1;
        fnx /= fLen;
        fny /= fLen;
        fnz /= fLen;

        const base = pv;
        const pxs = flip ? [ax, cx, bx] : [ax, bx, cx];
        const pys = flip ? [topY, apexY, topY] : [topY, topY, apexY];
        const pzs = flip ? [az, cz, bz] : [az, bz, cz];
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
          const shade = k === (flip ? 1 : 2) ? 1.06 : 0.90;
          pitchCol[p3] = tr * shade;
          pitchCol[p3 + 1] = tg * shade;
          pitchCol[p3 + 2] = tb * shade;
          pv++;
        }
        pitchIdx[pi++] = base;
        pitchIdx[pi++] = base + 1;
        pitchIdx[pi++] = base + 2;
      }
      off += triCount * 3;
    } else {
      // Flat Jerusalem limestone roof (slightly darker cool stone on modern towers)
      const roofTone = roofType === 3 ? 0.72 : 0.88;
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

      if (roofType === 2) {
        // Stepped institutional / civic crown inset 22% toward centroid (+1.8 m)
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
          const a = dv.getUint8(off++);
          let bIdx = dv.getUint8(off++);
          let cIdx = dv.getUint8(off++);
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
          const a = dv.getUint8(off++);
          let bIdx = dv.getUint8(off++);
          let cIdx = dv.getUint8(off++);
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
  }

  // Pass 3: Build draped road ribbon mesh + glowing twilight arterial/Light Rail strips
  const roadPos = new Float32Array(roadVertsTotal * 3);
  const roadNorm = new Float32Array(roadVertsTotal * 3);
  const roadUv = new Float32Array(roadVertsTotal * 2);
  const roadCol = new Float32Array(roadVertsTotal * 3);
  const roadIdx = roadVertsTotal < 65536 ? new Uint16Array(roadIdxTotal) : new Uint32Array(roadIdxTotal);

  const nightPos = new Float32Array(nightVertsTotal * 3);
  const nightNorm = new Float32Array(nightVertsTotal * 3);
  const nightCol = new Float32Array(nightVertsTotal * 3);
  const nightIdx = nightVertsTotal < 65536 ? new Uint16Array(nightIdxTotal) : new Uint32Array(nightIdxTotal);

  off = roadsStartOff;
  let rv = 0;
  let ri = 0;
  let nv = 0;
  let ni = 0;

  const rPtsX = new Float32Array(260);
  const rPtsY = new Float32Array(260);
  const rPtsZ = new Float32Array(260);

  for (let r = 0; r < roadPolyCount; r++) {
    const roadClass = dv.getUint8(off++);
    const rFlags = dv.getUint8(off++);
    const pCount = dv.getUint16(off, true); off += 2;
    const clampedClass = Math.min(ROAD_HALF_WIDTHS.length - 1, roadClass);
    const halfW = ROAD_HALF_WIDTHS[clampedClass]!;
    const rgb = ROAD_COLORS_RGB[clampedClass]!;
    const cr = srgbToLinear(rgb[0]);
    const cg = srgbToLinear(rgb[1]);
    const cb = srgbToLinear(rgb[2]);
    const litAtNight = (rFlags & 1) !== 0;

    for (let k = 0; k < pCount; k++) {
      const lx = originX + dv.getInt16(off, true) * localScale; off += 2;
      const ly = dv.getInt16(off, true) * yScale; off += 2;
      const lz = originZ + dv.getInt16(off, true) * localScale; off += 2;
      if (k < 260) {
        rPtsX[k] = lx;
        rPtsY[k] = ly;
        rPtsZ[k] = lz;
      }
    }
    const count = Math.min(pCount, 260);
    if (count < 2) continue;

    // Emit clean per-segment quads with subtle joint overlap caps so tight switchbacks/hairpins
    // can never fold inside-out or produce downward-wound bow-tie triangles.
    let distAccum = 0;
    for (let k = 1; k < count; k++) {
      const ax = rPtsX[k - 1]!;
      const ay = rPtsY[k - 1]!;
      const az = rPtsZ[k - 1]!;
      const bx = rPtsX[k]!;
      const by = rPtsY[k]!;
      const bz = rPtsZ[k]!;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len <= 0.25) {
        distAccum += len;
        continue;
      }
      const ux = dx / len;
      const uz = dz / len;
      // Right-hand perpendicular in XZ (+Y up): left = a - r, right = a + r
      const rx = -uz * halfW;
      const rz = ux * halfW;
      const capA = k > 1 ? Math.min(halfW * 0.42, len * 0.25) : 0;
      const capB = k + 1 < count ? Math.min(halfW * 0.42, len * 0.25) : 0;
      const sAx = ax - ux * capA;
      const sAz = az - uz * capA;
      const sBx = bx + ux * capB;
      const sBz = bz + uz * capB;
      const v0 = distAccum / 12.0;
      const v1 = (distAccum + len) / 12.0;
      distAccum += len;

      const rBase = rv;
      const xs = [sAx - rx, sAx + rx, sBx - rx, sBx + rx];
      const ys = [ay, ay, by, by];
      const zs = [sAz - rz, sAz + rz, sBz - rz, sBz + rz];
      const us = [0, 1, 0, 1];
      const vs = [v0, v0, v1, v1];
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
        roadCol[p3] = cr;
        roadCol[p3 + 1] = cg;
        roadCol[p3 + 2] = cb;
        rv++;
      }
      // Strictly positive (+Y) counter-clockwise winding: ny = +2 * halfW * (len + capA + capB) > 0
      roadIdx[ri++] = rBase;
      roadIdx[ri++] = rBase + 1;
      roadIdx[ri++] = rBase + 2;
      roadIdx[ri++] = rBase + 1;
      roadIdx[ri++] = rBase + 3;
      roadIdx[ri++] = rBase + 2;
    }

    // Night streetlamp / Light Rail glowing center strips
    if (litAtNight) {
      const stripHalfW = roadClass === 6 ? 0.90 : roadClass <= 1 ? 0.85 : 0.62;
      // Light Rail: crisp warm-pearl glow; Arterial avenues: warm sodium-amber streetlight glow
      const lr = roadClass === 6 ? 1.0 : 1.0;
      const lg = roadClass === 6 ? 0.88 : 0.70;
      const lb = roadClass === 6 ? 0.62 : 0.28;
      let segDist = 0;
      for (let k = 1; k < count; k++) {
        const ax = rPtsX[k - 1]!;
        const ay = rPtsY[k - 1]! + 0.08;
        const az = rPtsZ[k - 1]!;
        const bx = rPtsX[k]!;
        const by = rPtsY[k]! + 0.08;
        const bz = rPtsZ[k]!;
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len > 0.5 && (Math.floor(segDist / 18) & 1) === 0 && nv + 4 <= nightVertsTotal) {
          const sx = (-dz / len) * stripHalfW;
          const sz = (dx / len) * stripHalfW;
          const nBase = nv;
          const xs = [ax - sx, ax + sx, bx - sx, bx + sx];
          const ys = [ay, ay, by, by];
          const zs = [az - sz, az + sz, bz - sz, bz + sz];
          for (let q = 0; q < 4; q++) {
            const p3 = nv * 3;
            nightPos[p3] = xs[q]!;
            nightPos[p3 + 1] = ys[q]!;
            nightPos[p3 + 2] = zs[q]!;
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
        segDist += len;
      }
    }
  }

  // Pass 4: Decode compact tree records `[x, y, z, scale, kindByte]`
  const treeRecords = new Float32Array(treeCount * 5);
  off = treesStartOff;
  for (let t = 0; t < treeCount; t++) {
    const tx = originX + dv.getInt16(off, true) * localScale; off += 2;
    const ty = dv.getInt16(off, true) * yScale; off += 2;
    const tz = originZ + dv.getInt16(off, true) * localScale; off += 2;
    const scaleByte = dv.getUint8(off++);
    const kindByte = dv.getUint8(off++);
    const o = t * 5;
    treeRecords[o] = tx;
    treeRecords[o + 1] = ty;
    treeRecords[o + 2] = tz;
    treeRecords[o + 3] = 0.55 + (scaleByte / 255) * 1.35;
    treeRecords[o + 4] = kindByte;
  }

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

  const wallsGeo = finalizeGeo(wallPos, wallNorm, wallUv, wallCol, wallIdx, wv, wi);
  const flatRoofsGeo = finalizeGeo(flatPos, flatNorm, flatUv, flatCol, flatIdx, fv, fi);
  const pitchedRoofsGeo = finalizeGeo(pitchPos, pitchNorm, pitchUv, pitchCol, pitchIdx, pv, pi);
  const roadsGeo = finalizeGeo(roadPos, roadNorm, roadUv, roadCol, roadIdx, rv, ri);
  const roadNightGeo = finalizeGeo(nightPos, nightNorm, null, nightCol, nightIdx, nv, ni);

  const triangles = Math.round((wi + fi + pi + ri + ni) / 3);

  return {
    originX,
    originZ,
    buildingCount,
    roadPolyCount,
    treeCount,
    wallsGeo,
    flatRoofsGeo,
    pitchedRoofsGeo,
    roadsGeo,
    roadNightGeo,
    treeRecords,
    triangles,
  };
}

// ---------------------------------------------------------------------------
// Indexed Mediterranean Tree Prototypes (Rooted `-1.2 m` Below Anchor)
// ---------------------------------------------------------------------------

function buildCypressTreeGeometry(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 96, initialIndices: 192 });
  const m = new THREE.Matrix4();
  const trunkColor = new THREE.Color(0.18, 0.12, 0.08);
  const lowCanopy = new THREE.Color(0.14, 0.27, 0.14);
  const midCanopy = new THREE.Color(0.18, 0.34, 0.17);
  const topCanopy = new THREE.Color(0.24, 0.42, 0.21);

  // Rooted trunk extending -1.2 m underground so sloped terrain never exposes floating bases
  const trunk = cache.getCylinder(0.16, 0.24, 3.0, 5, 1, false);
  m.makeTranslation(0, 0.3, 0);
  b.addTemplate(trunk, m, trunkColor);

  // 3 stacked slender Mediterranean Italian cypress tiers (~8.6 m tall at scale 1.0)
  const tier1 = cache.getCylinder(0.72, 0.92, 2.8, 6, 1, false);
  m.makeTranslation(0, 2.5, 0);
  b.addTemplate(tier1, m, lowCanopy);

  const tier2 = cache.getCylinder(0.48, 0.80, 2.9, 6, 1, false);
  m.makeTranslation(0, 4.9, 0);
  b.addTemplate(tier2, m, midCanopy);

  const tier3 = cache.getCylinder(0.06, 0.54, 2.5, 6, 1, false);
  m.makeTranslation(0, 7.3, 0);
  b.addTemplate(tier3, m, topCanopy);

  return b.build({ copy: true });
}

function buildOlivePineTreeGeometry(cache: IndexedTemplateCache): THREE.BufferGeometry {
  const b = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: true, initialVertices: 128, initialIndices: 256 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();

  const trunkColor = new THREE.Color(0.24, 0.19, 0.14);
  const shadeFoliage = new THREE.Color(0.23, 0.34, 0.19);
  const mainFoliage = new THREE.Color(0.30, 0.42, 0.24);
  const sunlitCrown = new THREE.Color(0.38, 0.50, 0.29);

  // Rooted trunk extending -1.2 m underground
  const trunk = cache.getCylinder(0.22, 0.32, 3.4, 5, 1, false);
  m.makeTranslation(0, 0.5, 0);
  b.addTemplate(trunk, m, trunkColor);

  // 3 overlapping Mediterranean olive / Aleppo pine rounded crown lobes
  const lobe = cache.getSphere(1.0, 7, 5);
  m.compose(p.set(0, 3.9, 0), q.identity(), s.set(2.35, 1.55, 2.25));
  b.addTemplate(lobe, m, mainFoliage);

  m.compose(p.set(1.05, 3.4, 0.72), q.identity(), s.set(1.55, 1.15, 1.50));
  b.addTemplate(lobe, m, shadeFoliage);

  m.compose(p.set(-0.85, 4.75, -0.45), q.identity(), s.set(1.65, 1.18, 1.58));
  b.addTemplate(lobe, m, sunlitCrown);

  return b.build({ copy: true });
}

// ---------------------------------------------------------------------------
// Outer Greater Jerusalem Hillside Skirt (`4540 m – 6850 m`, Indexed Polar Ring)
// ---------------------------------------------------------------------------

function buildOuterHillsideSkirt(): THREE.BufferGeometry {
  const angularSegs = 192;
  const radialSegs = 28;
  const rInner = 4540;
  const rOuter = 6850;
  const vCount = angularSegs * (radialSegs + 1);
  const iCount = angularSegs * radialSegs * 6;

  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx = new Uint16Array(iCount);

  for (let r = 0; r <= radialSegs; r++) {
    const t = r / radialSegs;
    const rad = rInner + (rOuter - rInner) * t;
    // Tuck cleanly below terrainHeightAt so draped outer roads stay crisp with zero chord poke-through
    const seamDip = r === 0 ? -1.8 : -1.5;
    for (let a = 0; a < angularSegs; a++) {
      const ang = (a / angularSegs) * Math.PI * 2;
      const wx = Math.cos(ang) * rad;
      const wz = Math.sin(ang) * rad;
      const wy = terrainHeightAt(wx, wz) + seamDip;
      const vi = r * angularSegs + a;
      const p3 = vi * 3;
      pos[p3] = wx;
      pos[p3 + 1] = wy;
      pos[p3 + 2] = wz;

      // Subtle Judean limestone hillside + dry olive-scrub mottling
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
      // Upward (+Y) counter-clockwise winding matching buildJerusalemTerrain in scene.ts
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
// 5 New Hero Modern Jerusalem Landmarks (Complementing the 17 in `jerusalemCity.ts`)
// ---------------------------------------------------------------------------

interface HeroLandmarkMats {
  readonly limestone: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly metalRoof: THREE.MeshStandardMaterial;
  readonly glassWindow: THREE.MeshStandardMaterial;
  readonly stadiumPitch: THREE.MeshStandardMaterial;
  readonly floodlight: THREE.MeshStandardMaterial;
}

function buildNewHeroLandmarks(
  parent: THREE.Group,
  mats: HeroLandmarkMats,
  cache: IndexedTemplateCache,
): { geometries: THREE.BufferGeometry[]; triangles: number } {
  const stoneB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 1024, initialIndices: 2048 });
  const trimB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 1024, initialIndices: 2048 });
  const metalB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 1024, initialIndices: 2048 });
  const glassB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 512, initialIndices: 1024 });
  const pitchB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: true, includeColor: false, initialVertices: 64, initialIndices: 128 });
  const lightB = new IndexedGeometryBuilder({ includeNormal: true, includeUv: false, includeColor: false, initialVertices: 256, initialIndices: 512 });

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

  const groundY = (x: number, z: number): number => Math.min(terrainHeightAt(x, z), drawnTerrainHeightAt(x, z, false));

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

  // -------------------------------------------------------------------------
  // 1. Mahane Yehuda Shuk (`[-2218.0, -730.0]`, iconic covered market alleys)
  // -------------------------------------------------------------------------
  {
    const sx = -2218.0;
    const sz = -730.0;
    const sy = groundY(sx, sz);
    mWorld.makeRotationY(-0.32).setPosition(sx, sy, sz);

    // Grounded market podium slab
    addLocalBox(stoneB, mWorld, 0, -2.2, 0, 128, 5.2, 60);
    // Flanking 2-story Jerusalem-stone market storefronts along Jaffa St. (N) & Agrippas St. (S)
    addLocalBox(stoneB, mWorld, 0, 4.5, -24.5, 126, 9.5, 10.5);
    addLocalBox(stoneB, mWorld, 0, 4.5, 24.5, 126, 9.5, 10.5);
    addLocalBox(trimB, mWorld, 0, 9.5, -24.5, 127.5, 0.9, 11.2);
    addLocalBox(trimB, mWorld, 0, 9.5, 24.5, 127.5, 0.9, 11.2);
    // Central dividing stall spine between Etz Chaim & Mahane Yehuda alleys
    addLocalBox(stoneB, mWorld, 0, 3.6, 0, 120, 7.6, 8.2);
    addLocalBox(trimB, mWorld, 0, 7.6, 0, 121, 0.7, 8.8);

    // Twin iconic arched corrugated-metal barrel roofs over both parallel market alleys
    for (const alleyZ of [-12.0, 12.0]) {
      // Rhythmic barrel-vault roof bays along the 120 m alley length (local X = 4.4 m arch rise, Y = 122 m length, Z = 7.6 m half-span)
      addLocalCyl(metalB, mWorld, barrelArch, 0, 7.6, alleyZ, 4.4, 122, 7.6, 0, 0, Math.PI * 0.5);
      for (let x = -54; x <= 54; x += 12) {
        addLocalBox(trimB, mWorld, x, 8.4, alleyZ - 7.3, 0.75, 4.2, 0.75);
        addLocalBox(trimB, mWorld, x, 8.4, alleyZ + 7.3, 0.75, 4.2, 0.75);
        // Warm glowing market clerestory & stall arcade strip inside the shuk
        addLocalBox(glassB, mWorld, x, 3.2, alleyZ - 5.2, 8.4, 3.0, 0.45);
        addLocalBox(glassB, mWorld, x, 3.2, alleyZ + 5.2, 8.4, 3.0, 0.45);
      }
      // Glowing dusk interior market canopy accent
      addLocalBox(lightB, mWorld, 0, 7.4, alleyZ, 118, 0.45, 2.2);
    }
    // Jaffa St. & Agrippas St. arched facade window bays
    for (let x = -56; x <= 56; x += 11.2) {
      addLocalBox(glassB, mWorld, x, 5.2, -29.9, 4.6, 3.8, 0.4);
      addLocalBox(glassB, mWorld, x, 5.2, 29.9, 4.6, 3.8, 0.4);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Mamilla Avenue (Alrov Promenade) (`[-1156.3, +53.4]` outside Jaffa Gate)
  // -------------------------------------------------------------------------
  {
    const mx = -1156.3;
    const mz = 53.4;
    const yaw = -0.24;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const segCount = 6;
    const segLen = 30;

    // 6 stepped limestone promenade terraces climbing westward along the real grade
    for (let s = 0; s < segCount; s++) {
      const along = (s - (segCount - 1) * 0.5) * segLen;
      const px = mx + cosY * along;
      const pz = mz - sinY * along;
      const py = groundY(px, pz);
      mWorld.makeRotationY(yaw).setPosition(px, py, pz);

      // Stepped limestone pedestrian deck
      addLocalBox(trimB, mWorld, 0, -2.5, 0, segLen + 1.2, 5.8, 16.5);
      // Flanking 3-story historic reconstructed Jerusalem-stone promenade arcades
      for (const side of [-1, 1] as const) {
        const az = side * 14.2;
        addLocalBox(stoneB, mWorld, 0, 5.8, az, segLen + 0.6, 15.6, 11.5);
        addLocalBox(trimB, mWorld, 0, 13.9, az, segLen + 1.2, 1.0, 12.2);
        // Arcade piers & warm-lit promenade gallery storefronts
        for (let b = -10; b <= 10; b += 10) {
          addLocalBox(trimB, mWorld, b, 3.6, side * 8.2, 1.25, 7.6, 1.25);
        }
        addLocalBox(glassB, mWorld, 0, 3.8, side * 8.3, segLen - 3.2, 4.4, 0.45);
        addLocalBox(glassB, mWorld, 0, 9.6, side * 8.3, segLen - 4.4, 3.2, 0.45);
      }
      // Subtle dusk promenade lantern accent strip
      addLocalBox(lightB, mWorld, 0, 0.65, 0, segLen - 4, 0.25, 1.4);
    }
  }

  // -------------------------------------------------------------------------
  // 3. Waldorf Astoria / Historic Palace Hotel (`[-1638.9, +53.4]`, Agron/King David)
  // -------------------------------------------------------------------------
  {
    const wx = -1638.9;
    const wz = 53.4;
    const wy = groundY(wx, wz);
    mWorld.makeRotationY(-0.18).setPosition(wx, wy, wz);

    // Deeply grounded limestone podium & main 5-story 1929 palace block
    addLocalBox(stoneB, mWorld, 0, 10.5, 0, 64, 29, 48);
    addLocalBox(trimB, mWorld, 0, 25.4, 0, 66.2, 1.6, 50.2);
    // Setback upper 8-story hotel crown & glass-roofed central courtyard atrium
    addLocalBox(stoneB, mWorld, 0, 30.2, 0, 48, 9.2, 34);
    addLocalBox(trimB, mWorld, 0, 35.1, 0, 49.6, 1.1, 35.6);
    addLocalBox(glassB, mWorld, 0, 36.0, 0, 22, 1.8, 16);

    // Signature corner pavilions with projecting cornice brackets
    for (const cx of [-29, 29]) {
      for (const cz of [-21, 21]) {
        addLocalBox(stoneB, mWorld, cx, 14.5, cz, 10.5, 32.5, 10.5);
        addLocalBox(trimB, mWorld, cx, 31.1, cz, 11.4, 1.4, 11.4);
      }
    }

    // Ornate triple-arched loggia pilasters & warm recessed hotel window bays
    for (let x = -22; x <= 22; x += 7.3) {
      addLocalBox(trimB, mWorld, x, 13.0, -24.4, 1.25, 23.0, 1.2);
      addLocalBox(trimB, mWorld, x, 13.0, 24.4, 1.25, 23.0, 1.2);
    }
    for (const fz of [-24.1, 24.1]) {
      addLocalBox(glassB, mWorld, 0, 8.2, fz, 48, 3.6, 0.45);
      addLocalBox(glassB, mWorld, 0, 14.8, fz, 48, 3.6, 0.45);
      addLocalBox(glassB, mWorld, 0, 20.8, fz, 48, 3.2, 0.45);
    }
    for (const fx of [-32.1, 32.1]) {
      addLocalBox(glassB, mWorld, fx, 11.5, 0, 0.45, 9.5, 34);
    }
  }

  // -------------------------------------------------------------------------
  // 4. Teddy Stadium & Pais Arena (Malha SW ridge)
  // -------------------------------------------------------------------------
  // 4a. Teddy Stadium (`[-4298.1, +3003.0]`)
  {
    const tx = -4298.1;
    const tz = 3003.0;
    const ty = groundY(tx, tz);
    mWorld.makeRotationY(0.08).setPosition(tx, ty, tz);

    // Solid perimeter podium grounding stadium bowl deeply into Malha slope
    addLocalBox(stoneB, mWorld, 0, -4.5, 0, 188, 12, 148);
    // Verdant green football pitch inset + crisp white touchline frame
    addLocalBox(pitchB, mWorld, 0, 2.0, 0, 108, 0.7, 70);
    addLocalBox(trimB, mWorld, 0, 2.42, -34.2, 108, 0.14, 0.8);
    addLocalBox(trimB, mWorld, 0, 2.42, 34.2, 108, 0.14, 0.8);
    addLocalBox(trimB, mWorld, -53.2, 2.42, 0, 0.8, 0.14, 69);
    addLocalBox(trimB, mWorld, 53.2, 2.42, 0, 0.8, 0.14, 69);
    addLocalBox(trimB, mWorld, 0, 2.42, 0, 0.7, 0.14, 69);

    // 3 stepped rectangular grandstand seating tiers on all 4 sides
    const tiers: readonly [number, number, number, number][] = [
      [5.5, 5.5, 16, 12],
      [11.5, 6.2, 24, 18],
      [17.8, 6.6, 32, 24],
    ];
    for (const [hY, hThick, ewOff, nsOff] of tiers) {
      // North & South grandstands
      addLocalBox(stoneB, mWorld, 0, hY, -(38 + nsOff), 130 + ewOff * 2, hThick, 12);
      addLocalBox(stoneB, mWorld, 0, hY, 38 + nsOff, 130 + ewOff * 2, hThick, 12);
      // West & East grandstands
      addLocalBox(stoneB, mWorld, -(56 + ewOff), hY, 0, 14, hThick, 80 + nsOff * 2);
      addLocalBox(stoneB, mWorld, 56 + ewOff, hY, 0, 14, hThick, 80 + nsOff * 2);
    }

    // Sweeping cantilevered white steel stadium roof canopies + warm night floodlight fascia
    addLocalBox(metalB, mWorld, 0, 25.5, -57, 178, 2.2, 34);
    addLocalBox(metalB, mWorld, 0, 25.5, 57, 178, 2.2, 34);
    addLocalBox(metalB, mWorld, -76, 25.5, 0, 34, 2.2, 146);
    addLocalBox(metalB, mWorld, 76, 25.5, 0, 34, 2.2, 146);
    // Warm stadium floodlight rim strips glowing over the pitch at night
    addLocalBox(lightB, mWorld, 0, 24.1, -41.5, 124, 0.9, 1.4);
    addLocalBox(lightB, mWorld, 0, 24.1, 41.5, 124, 0.9, 1.4);
    addLocalBox(lightB, mWorld, -60.5, 24.1, 0, 1.4, 0.9, 86);
    addLocalBox(lightB, mWorld, 60.5, 24.1, 0, 1.4, 0.9, 86);
  }

  // 4b. Pais Arena (`[-3968.5, +2982.6]`, exact Malha OSM footprint)
  {
    const px = -3968.5;
    const pz = 2982.6;
    const py = groundY(px, pz);
    mWorld.makeRotationY(-0.16).setPosition(px, py, pz);

    // Terraced stone podium + elliptical modern arena drum
    addLocalCyl(stoneB, mWorld, unitCyl24, 0, 2.0, 0, 56, 16, 44);
    // Illuminated concourse glass band wrapping the arena
    addLocalCyl(glassB, mWorld, unitCyl24, 0, 13.5, 0, 54.5, 7.2, 42.8);
    // Upper structural fascia + sweeping curved white roof shell
    addLocalCyl(trimB, mWorld, unitCyl24, 0, 19.2, 0, 57, 4.4, 45);
    addLocalCyl(metalB, mWorld, unitCyl24, 0, 23.2, 0, 52, 4.8, 40.5);
    addLocalCyl(metalB, mWorld, unitCyl24, 0, 26.2, 0, 34, 2.8, 26);
    // Architectural radial vertical rib fins around perimeter
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      addLocalBox(trimB, mWorld, Math.cos(a) * 55.2, 13.5, Math.sin(a) * 43.4, 1.6, 14.5, 1.6);
    }
    addLocalCyl(lightB, mWorld, unitCyl12, 0, 21.6, 0, 56.2, 0.7, 44.2);
  }

  // -------------------------------------------------------------------------
  // 5. Notre Dame de France (New Gate) & David Citadel Hotel Crescent
  // -------------------------------------------------------------------------
  // 5a. Notre Dame de France (`[-955.8, -208.8]`, symmetrical twin-wing limestone facade facing New Gate)
  {
    const nx = -955.8;
    const nz = -208.8;
    const ny = groundY(nx, nz);
    mWorld.makeRotationY(-0.68).setPosition(nx, ny, nz);

    // Monumental twin-wing Jerusalem-stone facade + recessed central courtyard
    addLocalBox(stoneB, mWorld, 0, 8.5, 0, 108, 25, 22);
    addLocalBox(trimB, mWorld, 0, 21.4, 0, 110, 1.5, 23.5);
    // Projecting central neoclassical pavilion & flanking end wings
    addLocalBox(stoneB, mWorld, 0, 11.5, 4.5, 26, 30, 26);
    addLocalBox(trimB, mWorld, 0, 26.8, 4.5, 27.6, 1.4, 27.4);
    for (const side of [-1, 1] as const) {
      addLocalBox(stoneB, mWorld, side * 44, 10.5, 5.5, 22, 28, 28);
      addLocalBox(trimB, mWorld, side * 44, 24.8, 5.5, 23.4, 1.4, 29.2);
    }
    // Rhythmic stone pilasters & warm arched loggia windows along the twin wings
    for (let x = -48; x <= 48; x += 8) {
      addLocalBox(trimB, mWorld, x, 10.5, 11.4, 1.1, 20.5, 1.1);
    }
    addLocalBox(glassB, mWorld, -24, 9.0, 11.2, 30, 3.6, 0.45);
    addLocalBox(glassB, mWorld, -24, 15.4, 11.2, 30, 3.4, 0.45);
    addLocalBox(glassB, mWorld, 24, 9.0, 11.2, 30, 3.6, 0.45);
    addLocalBox(glassB, mWorld, 24, 15.4, 11.2, 30, 3.4, 0.45);
    addLocalBox(glassB, mWorld, 0, 12.8, 17.6, 16, 9.2, 0.45);
  }

  // 5b. David Citadel Hotel (`[-1288.8, +142.5]`, curved stepped limestone crescent facing Old City)
  {
    const dx = -1288.8;
    const dz = 142.5;
    const dy = groundY(dx, dz);
    const arcSegs = 7;
    const arcRadius = 78;
    for (let i = 0; i < arcSegs; i++) {
      const a = -0.58 + (i / (arcSegs - 1)) * 1.16 - 0.35;
      const sx = dx + Math.cos(a) * arcRadius - Math.cos(-0.35) * arcRadius;
      const sz = dz + Math.sin(a) * arcRadius - Math.sin(-0.35) * arcRadius;
      mWorld.makeRotationY(-a).setPosition(sx, dy, sz);
      addLocalBox(stoneB, mWorld, 0, 10.5, 0, 22, 29, 17.5);
      addLocalBox(trimB, mWorld, 0, 25.4, 0, 23, 1.3, 18.4);
      // Stepped upper penthouse setback & warm loggia windows facing east toward Old City
      addLocalBox(stoneB, mWorld, -2.2, 28.5, 0, 16, 5.2, 16.5);
      addLocalBox(glassB, mWorld, 11.1, 9.5, 0, 0.45, 3.6, 14.5);
      addLocalBox(glassB, mWorld, 11.1, 16.5, 0, 0.45, 3.6, 14.5);
      addLocalBox(glassB, mWorld, 11.1, 22.0, 0, 0.45, 2.8, 14.5);
    }
  }

  const geometries: THREE.BufferGeometry[] = [];
  let triangles = 0;
  const mountBatch = (name: string, builder: IndexedGeometryBuilder, mat: THREE.Material): void => {
    if (builder.indexCount === 0) return;
    const geo = builder.build({ copy: true });
    geometries.push(geo);
    triangles += Math.round(builder.indexCount / 3);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
  };

  mountBatch('modern-full-hero-limestone', stoneB, mats.limestone);
  mountBatch('modern-full-hero-trim', trimB, mats.trim);
  mountBatch('modern-full-hero-metal', metalB, mats.metalRoof);
  mountBatch('modern-full-hero-windows', glassB, mats.glassWindow);
  mountBatch('modern-full-hero-pitch', pitchB, mats.stadiumPitch);
  mountBatch('modern-full-hero-lights', lightB, mats.floodlight);

  return { geometries, triangles };
}

// ---------------------------------------------------------------------------
// Controller Factory
// ---------------------------------------------------------------------------

interface LoadedChunkRecord {
  readonly entry: ModernChunkManifestEntry;
  readonly group: THREE.Group;
  readonly geometries: THREE.BufferGeometry[];
  readonly treeRecords: Float32Array;
  readonly treeCount: number;
  readonly triangles: number;
}

export function createModernJerusalemFull(
  opts: ModernJerusalemFullOptions = {},
): ModernJerusalemFullController {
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

  const landmarksGroup = new THREE.Group();
  landmarksGroup.name = 'modern-jerusalem-hero-landmarks-v2';
  group.add(landmarksGroup);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  // Shared WebGL2 + WebGPU TSL-native materials (`0` custom shaders, `0` onBeforeCompile, `FrontSide`, `TB_NO_POINT_LIGHTS`)
  const facadeTex = createFacadeTextures();
  own(facadeTex.albedo);
  own(facadeTex.emissive);
  const roofTex = own(createRoofTexture());
  const roadTex = own(createRoadTexture());

  const wallMat = own(makeStandardMat({
    name: 'modern-full-wall-mat',
    color: 0xffffff,
    map: facadeTex.albedo,
    emissive: 0xffffff,
    emissiveMap: facadeTex.emissive,
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 0.88,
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
  const cypressGeo = own(buildCypressTreeGeometry(templateCache));
  const olivePineGeo = own(buildOlivePineTreeGeometry(templateCache));

  // Build the 5 new hero landmarks once
  const heroBuilt = buildNewHeroLandmarks(landmarksGroup, heroMats, templateCache);
  for (const g of heroBuilt.geometries) own(g);

  // Optional outer hillside skirt (`4.54–6.85 km`) so outer Greater Jerusalem chunks sit on continuous hills
  let outerSkirtMesh: THREE.Mesh | null = null;
  let outerSkirtTris = 0;
  if (includeOuterSkirt) {
    const skirtGeo = own(buildOuterHillsideSkirt());
    const skirtMat = own(makeStandardMat({
      name: 'modern-full-outer-skirt-mat',
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    }));
    outerSkirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    outerSkirtMesh.name = 'modern-full-outer-hillside-skirt';
    outerSkirtMesh.castShadow = false;
    outerSkirtMesh.receiveShadow = false;
    outerSkirtMesh.visible = false;
    outerSkirtTris = Math.round((skirtGeo.index?.count ?? 0) / 3);
    group.add(outerSkirtMesh);
  }

  // Mutable streaming & instanced tree pool state
  let disposed = false;
  let visible = true;
  let currentQuality: QualityPreset = opts.quality ?? 'high';
  let currentNightFactor = 0;
  let manifest: ModernCityManifest | null = null;
  let manifestPromise: Promise<void> | null = null;
  const loadedChunks = new Map<string, LoadedChunkRecord>();
  const inFlight = new Map<string, Promise<void>>();
  const abortController = new AbortController();

  let cypressPool: THREE.InstancedMesh | null = null;
  let olivePool: THREE.InstancedMesh | null = null;
  let activeTreeInstances = 0;
  let treesDirty = false;
  let lastTreeTier: QualityPreset | null = null;
  const lastCamPos = new THREE.Vector3(-59.52, 80, 0);

  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpAxisY = new THREE.Vector3(0, 1, 0);
  const tmpColor = new THREE.Color();

  const disposeTreePools = (): void => {
    if (cypressPool) {
      treesGroup.remove(cypressPool);
      cypressPool.dispose();
      cypressPool = null;
    }
    if (olivePool) {
      treesGroup.remove(olivePool);
      olivePool.dispose();
      olivePool = null;
    }
    activeTreeInstances = 0;
  };

  const rebuildTreePools = (): void => {
    treesDirty = false;
    lastTreeTier = currentQuality;
    disposeTreePools();

    const budget = TIER_BUDGETS[currentQuality];
    let totalAvailTrees = 0;
    for (const rec of loadedChunks.values()) totalAvailTrees += rec.treeCount;
    if (totalAvailTrees === 0 || budget.maxTrees <= 0) return;

    const stride = totalAvailTrees > budget.maxTrees ? totalAvailTrees / budget.maxTrees : 1;

    // Count exact cypress vs olive/pine instances for exact-sized InstancedMesh buffers
    let cypressCount = 0;
    let oliveCount = 0;
    let globalIdx = 0;
    let nextPick = 0;
    for (const rec of loadedChunks.values()) {
      const arr = rec.treeRecords;
      for (let i = 0; i < rec.treeCount; i++) {
        if (globalIdx >= Math.floor(nextPick)) {
          const kindByte = arr[i * 5 + 4]!;
          if ((kindByte & 1) === 0) cypressCount++;
          else oliveCount++;
          nextPick += stride;
        }
        globalIdx++;
      }
    }

    const createPool = (name: string, geo: THREE.BufferGeometry, count: number): THREE.InstancedMesh | null => {
      if (count <= 0) return null;
      const im = new THREE.InstancedMesh(geo, treeMat, count);
      im.name = name;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = true;
      return im;
    };

    cypressPool = createPool('modern-full-trees-cypress', cypressGeo, cypressCount);
    olivePool = createPool('modern-full-trees-olive-pine', olivePineGeo, oliveCount);

    let ci = 0;
    let oi = 0;
    const cBox = new THREE.Box3();
    const oBox = new THREE.Box3();
    globalIdx = 0;
    nextPick = 0;

    for (const rec of loadedChunks.values()) {
      const arr = rec.treeRecords;
      for (let i = 0; i < rec.treeCount; i++) {
        if (globalIdx >= Math.floor(nextPick)) {
          const base = i * 5;
          const x = arr[base]!;
          const y = arr[base + 1]!;
          const z = arr[base + 2]!;
          const sc = arr[base + 3]!;
          const kindByte = arr[base + 4]!;
          const isOlive = (kindByte & 1) === 1;
          const variant = (kindByte >>> 1) / 127;

          tmpPos.set(x, y, z);
          tmpQuat.setFromAxisAngle(tmpAxisY, variant * Math.PI * 2);
          const hScale = sc * (0.90 + variant * 0.22);
          const xzScale = sc * (0.92 + (1 - variant) * 0.18);
          tmpScale.set(xzScale, hScale, xzScale);
          tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);

          if (!isOlive && cypressPool && ci < cypressCount) {
            cypressPool.setMatrixAt(ci, tmpMatrix);
            const shade = 0.80 + variant * 0.36;
            tmpColor.setRGB(shade * 0.92, shade * 1.02, shade * 0.88);
            cypressPool.setColorAt(ci, tmpColor);
            cBox.expandByPoint(tmpPos);
            ci++;
          } else if (isOlive && olivePool && oi < oliveCount) {
            olivePool.setMatrixAt(oi, tmpMatrix);
            const shade = 0.80 + variant * 0.38;
            const warm = variant * 0.12;
            tmpColor.setRGB(shade * (0.94 + warm), shade * (1.02 + warm * 0.4), shade * (0.86 - warm * 0.3));
            olivePool.setColorAt(oi, tmpColor);
            oBox.expandByPoint(tmpPos);
            oi++;
          }
          nextPick += stride;
        }
        globalIdx++;
      }
    }

    if (cypressPool) {
      cypressPool.count = ci;
      cypressPool.instanceMatrix.needsUpdate = true;
      if (cypressPool.instanceColor) cypressPool.instanceColor.needsUpdate = true;
      cBox.expandByScalar(14);
      cypressPool.boundingBox = cBox;
      cypressPool.boundingSphere = cBox.getBoundingSphere(new THREE.Sphere());
      treesGroup.add(cypressPool);
    }
    if (olivePool) {
      olivePool.count = oi;
      olivePool.instanceMatrix.needsUpdate = true;
      if (olivePool.instanceColor) olivePool.instanceColor.needsUpdate = true;
      oBox.expandByScalar(14);
      olivePool.boundingBox = oBox;
      olivePool.boundingSphere = oBox.getBoundingSphere(new THREE.Sphere());
      treesGroup.add(olivePool);
    }
    activeTreeInstances = ci + oi;
  };

  const evictChunk = (id: string): void => {
    const rec = loadedChunks.get(id);
    if (!rec) return;
    chunksGroup.remove(rec.group);
    for (const geo of rec.geometries) geo.dispose();
    loadedChunks.delete(id);
    if (rec.treeCount > 0) treesDirty = true;
  };

  const mountChunk = (entry: ModernChunkManifestEntry, decoded: DecodedJmchChunk): void => {
    if (disposed || loadedChunks.has(entry.id)) {
      decoded.wallsGeo?.dispose();
      decoded.flatRoofsGeo?.dispose();
      decoded.pitchedRoofsGeo?.dispose();
      decoded.roadsGeo?.dispose();
      decoded.roadNightGeo?.dispose();
      return;
    }
    const cGroup = new THREE.Group();
    cGroup.name = `modern-chunk-${entry.id}`;
    const geos: THREE.BufferGeometry[] = [];

    const addPart = (name: string, geo: THREE.BufferGeometry | null, mat: THREE.Material, nightOnly = false): void => {
      if (!geo) return;
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (nightOnly) {
        mesh.visible = currentNightFactor > 0.04;
        mesh.userData.nightStrip = true;
      }
      cGroup.add(mesh);
    };

    addPart(`${entry.id}-walls`, decoded.wallsGeo, wallMat);
    addPart(`${entry.id}-roofs-flat`, decoded.flatRoofsGeo, flatRoofMat);
    addPart(`${entry.id}-roofs-pitched`, decoded.pitchedRoofsGeo, pitchedRoofMat);
    addPart(`${entry.id}-roads`, decoded.roadsGeo, roadMat);
    addPart(`${entry.id}-roads-night`, decoded.roadNightGeo, roadNightMat, true);

    chunksGroup.add(cGroup);
    loadedChunks.set(entry.id, {
      entry,
      group: cGroup,
      geometries: geos,
      treeRecords: decoded.treeRecords,
      treeCount: decoded.treeCount,
      triangles: decoded.triangles,
    });
    if (decoded.treeCount > 0) treesDirty = true;
    opts.onChunkLoaded?.(entry.id, cGroup);
  };

  const startChunkLoad = (entry: ModernChunkManifestEntry): void => {
    if (disposed || loadedChunks.has(entry.id) || inFlight.has(entry.id)) return;
    const p = (async () => {
      try {
        const res = await fetchFn(`${normalizedBase}${entry.file}`, abortController.signal);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${entry.file}`);
        const buf = await res.arrayBuffer();
        if (disposed) return;
        const decoded = decodeJmchChunk(buf);
        mountChunk(entry, decoded);
        if (treesDirty && visible) rebuildTreePools();
      } catch (err) {
        if (!disposed && !(err instanceof Error && err.name === 'AbortError')) {
          console.warn(`Modern Jerusalem chunk ${entry.id} failed to load:`, err);
        }
      } finally {
        inFlight.delete(entry.id);
        if (!disposed && visible && manifest) {
          scheduleStreaming(lastCamPos, currentQuality);
        }
      }
    })();
    inFlight.set(entry.id, p);
  };

  const distToChunkXZ = (camX: number, camZ: number, entry: ModernChunkManifestEntry, halfSize: number): number => {
    const dx = Math.max(0, Math.abs(camX - entry.originX) - halfSize);
    const dz = Math.max(0, Math.abs(camZ - entry.originZ) - halfSize);
    return Math.hypot(dx, dz);
  };

  const scheduleStreaming = (cameraWorldPos: THREE.Vector3, quality: QualityPreset): void => {
    if (disposed || !visible || !manifest) return;
    const budget = TIER_BUDGETS[quality];
    const halfSize = manifest.chunkSizeMeters * 0.5;
    const camX = cameraWorldPos.x;
    const camZ = cameraWorldPos.z;

    // 1. Evict chunks cleanly beyond hysteresis radius
    for (const [id, rec] of loadedChunks) {
      const d = distToChunkXZ(camX, camZ, rec.entry, halfSize);
      if (d > budget.evictRadiusM) {
        evictChunk(id);
      }
    }

    // 2. Prioritize nearest unloaded chunks within loadRadiusM
    if (inFlight.size < budget.maxConcurrent) {
      const candidates: Array<{ entry: ModernChunkManifestEntry; dist: number }> = [];
      for (const entry of manifest.chunks) {
        if (loadedChunks.has(entry.id) || inFlight.has(entry.id)) continue;
        const d = distToChunkXZ(camX, camZ, entry, halfSize);
        if (d <= budget.loadRadiusM) {
          candidates.push({ entry, dist: d });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      const slots = budget.maxConcurrent - inFlight.size;
      for (let i = 0; i < Math.min(slots, candidates.length); i++) {
        startChunkLoad(candidates[i]!.entry);
      }
    }

    if (outerSkirtMesh) {
      outerSkirtMesh.visible = visible && budget.showOuterSkirt;
    }

    if (treesDirty || lastTreeTier !== quality) {
      rebuildTreePools();
    }
  };

  const ensureManifest = (): void => {
    if (disposed || manifestPromise) return;
    manifestPromise = (async () => {
      try {
        const res = await fetchFn(`${normalizedBase}manifest.json`, abortController.signal);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading modern jerusalem manifest.json`);
        const json = (await res.json()) as ModernCityManifest;
        if (disposed) return;
        if (json.format !== 'JMCH' || !Array.isArray(json.chunks)) {
          throw new Error('Invalid modern jerusalem manifest format');
        }
        manifest = json;
        if (visible) scheduleStreaming(lastCamPos, currentQuality);
      } catch (err) {
        if (!disposed && !(err instanceof Error && err.name === 'AbortError')) {
          manifestPromise = null;
          console.warn('Modern Jerusalem manifest failed to load:', err);
        }
      }
    })();
  };

  const applySolarGlow = (solarHour: number): void => {
    const night = computeNightFactor(solarHour);
    currentNightFactor = night;
    wallMat.emissiveIntensity = night * 1.25;
    roadNightMat.emissiveIntensity = night * 1.95;
    heroMats.glassWindow.emissiveIntensity = night * 1.35;
    heroMats.floodlight.emissiveIntensity = night * 2.0;

    const showStrips = night > 0.04;
    for (const rec of loadedChunks.values()) {
      for (const child of rec.group.children) {
        if (child.userData.nightStrip === true) {
          child.visible = showStrips;
        }
      }
    }
  };

  const controller: ModernJerusalemFullController = {
    group,
    landmarksGroup,
    chunksGroup,
    treesGroup,
    get manifestReady() {
      return manifestPromise;
    },

    update(cameraWorldPos: THREE.Vector3, solarHour: number, quality: QualityPreset): void {
      if (disposed) return;
      currentQuality = quality;
      lastCamPos.copy(cameraWorldPos);
      applySolarGlow(solarHour);
      if (!visible) return;
      ensureManifest();
      scheduleStreaming(cameraWorldPos, quality);
    },

    setVisible(nextVisible: boolean): void {
      if (disposed) return;
      visible = nextVisible;
      group.visible = nextVisible;
      if (outerSkirtMesh) {
        outerSkirtMesh.visible = nextVisible && TIER_BUDGETS[currentQuality].showOuterSkirt;
      }
      if (nextVisible) {
        ensureManifest();
        scheduleStreaming(lastCamPos, currentQuality);
      }
    },

    async flushPendingLoads(): Promise<void> {
      if (disposed) return;
      ensureManifest();
      if (manifestPromise) await manifestPromise;
      let guard = 0;
      while (!disposed && visible && guard++ < 64) {
        scheduleStreaming(lastCamPos, currentQuality);
        if (inFlight.size === 0) break;
        await Promise.all([...inFlight.values()]);
      }
      if (!disposed && treesDirty && visible) rebuildTreePools();
    },

    getStats(): ModernJerusalemFullStats {
      let buildingsLoaded = 0;
      let roadKmLoaded = 0;
      let treesLoaded = 0;
      let totalTriangles = heroBuilt.triangles + (outerSkirtMesh?.visible ? outerSkirtTris : 0);
      for (const rec of loadedChunks.values()) {
        buildingsLoaded += rec.entry.buildings;
        roadKmLoaded += rec.entry.roadKm;
        treesLoaded += rec.treeCount;
        totalTriangles += rec.triangles;
      }
      if (cypressPool) {
        totalTriangles += Math.round((cypressGeo.index?.count ?? 0) / 3) * cypressPool.count;
      }
      if (olivePool) {
        totalTriangles += Math.round((olivePineGeo.index?.count ?? 0) / 3) * olivePool.count;
      }
      return {
        manifestLoaded: manifest !== null,
        totalChunksInManifest: manifest?.chunks.length ?? 0,
        loadedChunks: loadedChunks.size,
        loadingChunks: inFlight.size,
        buildingsLoaded,
        roadKmLoaded: Number(roadKmLoaded.toFixed(2)),
        treesLoaded,
        activeTreeInstances,
        totalTriangles,
        visible,
        quality: currentQuality,
        nightFactor: Number(currentNightFactor.toFixed(3)),
        landmarksCount: HERO_LANDMARKS_META.length,
      };
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      abortController.abort();
      inFlight.clear();
      for (const id of [...loadedChunks.keys()]) {
        evictChunk(id);
      }
      disposeTreePools();
      for (let i = owned.length - 1; i >= 0; i--) {
        owned[i]!.dispose();
      }
      owned.length = 0;
      chunksGroup.clear();
      treesGroup.clear();
      landmarksGroup.clear();
      group.clear();
    },
  };

  return controller;
}

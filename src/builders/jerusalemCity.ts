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
 *  - The camps, the town of Shiloh and the quarters of Yerushalayim come from `cityErasEarly.ts` and
 *    `cityErasJerusalem.ts`. They load with the first visit to their era, and are never built while the aerial
 *    photograph of today's city is shown
 *  - The mountains on the horizon are two indexed sheets of about 5,000 triangles in all, in every era of Yerushalayim
 *  - Era gating ensures:
 *      · mishkan / shiloh -> the camps in the wilderness, or the town on the tell (quarters hidden; doves soar overhead)
 *      · bayis_rishon     -> Har HaBayis + Solomonic Ophel wall/four-chambered gate/palace +
 *                            Ir David (the Stepped Stone Structure of Area G, Spring Tower, ridge houses, rock Shiloach)
 *      · bayis_sheni_ezra -> Nechemyah's eastern crest wall and his tower in Area G + Ir David ridge houses + rock Shiloach
 *      · bayis_sheni      -> Full Herodian Jerusalem (Upper City villas, Bezetha, First/Second/Third walls,
 *                            Ir David, stepped Shiloach Pool & Stepped Pilgrimage Road; the Ophel Mikva'os come from templeEras.ts)
 *      · bayis_shlishi    -> Modern-Day Jerusalem (Jerusalem-stone blocks, western skyline towers,
 *                            Ottoman Old City walls, Hurva dome, Mt Scopus tower, Chords Bridge,
 *                            Har HaZeisim terraces, perimeter ring roads, modern-frum pilgrims) +
 *                            the excavated City of David Archaeological Park (Gihon, Pilgrimage Road,
 *                            Ophel Mikva'os & stepped Shiloach Pool)
 *  - The spring, its pool, the way down to the tunnel and the face over the Shiloach stand in every era of Yerushalayim.
 *    The tower, the glacis and the halls of Bayis Rishon stand in Bayis Rishon alone: the city fell, and the slope buried them
 */
import * as THREE from 'three';
import {
  COPING_INSIDE, COURT_SLABS, GIHON, INLET_HALF, LOWER_BASIN_WATER, OUTLETS, poolCourse, SHILOACH, SHILOACH_DROP, SHILOACH_FOOT, SHILOACH_INLET, SHILOACH_POOL, SHILOACH_STEPS,
} from '../data/chizkiyahuTunnel';
import { buildChizkiyahuTunnelSteps } from './chizkiyahuTunnel';
import { drain, type Steps } from '../engine/steps';
import { SHILOACH_OPENING_HALF, shiloachFaceZ, shiloachTerrain } from '../engine/tunnelOpenings';
import { marketSide, PILGRIMAGE_PATH, pilgrimageTreads, steppedRoad, westStreetYaw, type RoadTread } from '../engine/steppedRoad';
import { indexExact, refreshStaticRoot, simplifyGeometry, SKYLINE_SHARE, TRIANGLE_BUDGETS } from '../engine/visibility';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FIRST_TEMPLE_MOAT_BRIDGE, FIRST_TEMPLE_MOAT_DEPTH_M, firstTempleMoatBridgeSurfaceY, OPHEL_GATE, ophelWay, PROMENADE_PATH, SHILOACH_FIRST_RIM_Y,
} from '../engine/ophelGate';
import { buildJerusalemPilgrims, mikvehSite, type PilgrimTread } from './jerusalemPilgrims';
import { RISHON_STOREHOUSES } from '../cinematic/flythrough';
import {
  drainCoverGeometry, marketBayGeometry, marketBayLampInteriorGeometry, marketBayUpperGeometry, type MarketBay,
} from './secondTempleArchaeology';
import { Carving, limestoneTone } from './stoneCarving';
import { goatHairWeave, lineFinder, type CityMaterials } from './cityErasKit';
import type { LivingCity } from './cityErasJerusalem';
import { PACKED_EARTH_TILE_METERS, packedEarth } from './packedEarth';
import { FIRST_WALL, THIRD_WALL, insideCityWalls, nearCityWall } from './jerusalemWalls';
import { AMAH, HAR_HABAYIS } from '../data/dimensions';
import { AMAH_STANDARDS, SCALE_PIVOT_METERS, templeAmosToWorldMeters } from '../data/units';
import type { TempleEraId } from '../data/eras';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS, HERODIAN_WORLD_METERS, pointDist } from '../data/herodianMount';
import {
  GLSL_HORIZON,
  MODERN_AERIAL_NEAR_RECT,
  MODERN_AERIAL_WIDE_RECT,
  MODERN_ROAD,
  MOUNT_APPROACHES,
  drawnTerrainHeightAt,
  getSharedHorizonUniforms,
  gradedTerrainHeightAt,
  modernPerimeter,
  polarGridMinHeightAt,
  setTreelessGround,
  shownMountHalf,
  terrainHeightAt,
  terrainSouthDeltaAt,
  type QualityPreset,
} from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { clearExternalTileFailure, detectFilteredOrOfflineNetwork, recordExternalTileFailure } from '../engine/offlineCache';
import {
  HEMI_IMPOSTOR_CACHE_KEY,
  HEMI_IMPOSTOR_GRID,
  createPropheticWaterMaterial,
  enableFlagstoneRelief,
  seededRandom,
  type HemiImpostorArchetype,
} from '../materials/shaders';
import { TILE_METERS, anisotropyFor, applyBoxUV, textureCap, textureQuality, type MaterialLibrary } from '../materials/textures';
import { loadCappedPhoto } from '../materials/photoTextures';

import type { ModernJerusalemFullController, SacredBoundaryOptions } from './modernJerusalemFull';

export interface JerusalemCityOptions {
  onModernAerial?: (near: THREE.Texture | null, wide: THREE.Texture | null, enabled: boolean) => void;
  onModernReady?: (modernSubtree: THREE.Group) => void;
  /** Runs the parts that are built after a download. Without it each is built in one go. */
  run?: <T>(steps: Steps<T>) => T | Promise<T>;
  /** Gets those parts ready for the GPU before they are shown. */
  warm?: (parts: readonly THREE.Object3D[]) => Promise<void>;
  getCameraPosition?: () => THREE.Vector3;
  getSolarHour?: () => number;
  getSacredBoundary?: () => SacredBoundaryOptions;
}

export interface JerusalemCityController {
  readonly group: THREE.Group;
  /** Frustum-culled city & landmark subtree (registered with VisibilitySet). */
  readonly quarters: THREE.Group;
  /** Lightweight source-tagged Ir David & Shiloach archaeological landmarks for raycast picking. */
  readonly pickable: THREE.Group;
  /** Non-null promise resolving when the lazy Modern-Day real aerial scene finishes loading. */
  readonly ready: Promise<void> | null;
  refreshNetwork(): void;
  setEra(era: TempleEraId): void;
  setRishonBroadWall(enabled: boolean): void;
  getRishonBroadWall(): boolean;
  setExistingPlatform(on: boolean): void;
  setPresentOnly(presentOnly: boolean): void;
  setShowPresentDayReligiousLandmarks(show: boolean): void;
  setQuality(quality: QualityPreset): void;
  /** Show or hide the people in the streets, in every era. The choice outlasts a change of era. */
  setPilgrimsVisible(visible: boolean): void;
  /** `viewer`: the eye in the world. A capture has none, and then the camera counts. */
  update(elapsed: number, viewer?: THREE.Vector3): void;
  dispose(): void;
}

/** Takes the steps of a build for as long as it is `wanted`. Its place is kept, so the build can go on later. */
function* whileWanted<T>(steps: Steps<T>, wanted: () => boolean): Steps<T | null> {
  while (wanted()) {
    const step = steps.next();
    if (step.done) return step.value;
    yield step.value;
  }
  return null;
}

const isJerusalemEra = (era: TempleEraId): boolean =>
  era !== 'mishkan' && era !== 'shiloh' && era !== 'givon';

// ---------------------------------------------------------------------------
// Clearance & geometry helpers
// ---------------------------------------------------------------------------

function nearSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number, pad: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz || 1;
  const t = THREE.MathUtils.clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1);
  const ex = px - (ax + t * dx);
  const ez = pz - (az + t * dz);
  // `Math.hypot` is slow, and a city asks this millions of times.
  return Math.abs(ex) < pad && Math.abs(ez) < pad && Math.hypot(ex, ez) < pad;
}

const OPHEL_RIDGE_PATH: readonly [number, number][] = [
  [-13, 602],
  [-10, 564],
  [-10, 420],
  [-5.5, 382],
  [FIRST_TEMPLE_MOAT_BRIDGE.xCenterM, FIRST_TEMPLE_MOAT_BRIDGE.southZM],
  [FIRST_TEMPLE_MOAT_BRIDGE.xCenterM, FIRST_TEMPLE_MOAT_BRIDGE.northZM],
  [-2.5, 308],
  [0, 246.5],
];

const [robinsonX, robinsonZ] = HERODIAN_WORLD_METERS.robinson;
const [huldahX, huldahZ] = HERODIAN_WORLD_METERS.doubleGate;

const OPHEL_SPUR_PATH: readonly [number, number][] = [
  [-139.67, 348],
  [-94, 316],
  [-58, 296],
  [huldahX - 11, huldahZ + 37],
];

const HULDAH_APPROACH: readonly [number, number][] = [
  OPHEL_SPUR_PATH[OPHEL_SPUR_PATH.length - 1]!,
  [huldahX - 11, 264.83],
];

const EZRA_PROMENADE_PATH: readonly [number, number][] = [[0, 218], [0, 310], [-10, 420], [-13, 608.6]];

/**
 * The Pools of Bethesda in world metres, for everything that shows or points to them. The plans are the published ones
 * (`pools_of_bethesda_aqueducts` in the sources): about 53 × 40 m in the north and 47 × 52 m in the south, more than 13 m
 * deep. `x` and `z` of the whole are the middle of both basins with their walls. `width` runs east–west and `depth`
 * north–south, both between the walls. The place, clear of Breichas Yisrael and inside the Third Wall, is an estimate.
 */
export const BETHESDA_COORDS = {
  x: 68,
  z: -376,
  north: { x: 68, z: -405.3, width: 53, depth: 40, rimY: 7.3, waterY: 6.6, floorY: -6.3 },
  south: { x: 68, z: -352.9, width: 47, depth: 52, rimY: 4.25, waterY: 2.3, floorY: -9.4 },
} as const;

/** The stretch of the First Wall under the Kishle, on the line of `FIRST_WALL` just south of the citadel. */
const KISHLE_WALL = [[-705.8, 214.3], [-667.1, 254.8]] as const;

const LANDMARK_BOUNDS = [
  [52, 152, 258, 358], // Eastern wall of Ir David between the Ophel and the moat, and the slope under it
  [28, 68, 538, 578], // Gihon Spring Tower, the pool of the spring and the way down to it
  [-3, 5, 529, 539], // House over the way down to Warren's Shaft
  [-58, 98, 174, 274], // Solomonic Ophel wall and Royal Palace
  [-72, 48, 272, 320], // Ophel Mikva'os Plaza
  [-140, -60, 744, 774], // Shallow rock above the tall outlet vault
  [-142, -94, 774, 826], // Rock at the mouth of Chizkiyahu's tunnel, the open channel and the paved court
  [-118, -52, 804, 876], // 1-to-1 Stepped Shiloach Pool & northern Gihon outlet
  [-28, 4, 608, 644], // Ezra rock-cut Shiloach reservoir
  [-118, -52, 858, 878], // First Temple Siloam Dam and southern retaining wall
  [-380, -354, 308, 336], // Palatial Mansion and cutaway courtyard
  [-142, -121, 588, 624], // Northwest side street at the Lower Plaza
  [-119, -110, 582, 594], // Stepped pink-limestone podium (IAA 25046)
  [-478, -403, -40, 114], // Hasmonean court, Xystus and viaduct landing
  [23, 109, -319, -275], // Breichas Yisrael, east of the northern approach
  [36, 98, -430, -322], // Pools of Bethesda
  [-118, -108, 510, 530], // Volume-standards table and drainage cutaway
  [-264, -204, -280, -220], // Open-Sky Struthion Pool (NW of Antonia, unvaulted in Bayis Sheni)
  [-206, -180, 112, 134], // Herodian Ceremonial Public Building West of Wilson's Arch
  [-204, -190, 152, 164], // Western Wall Plaza 70 CE Destruction-Sealed Mikveh
  [-70, 24, 324, 362], // First Temple Rock-Cut Defensive Moat (Givati Parking Lot)
  [-74, 76, 314, 376], // Full-ridge Givati Moat, its eastern scarp & sloped bedrock rim collars
  [-8, 38, 440, 502], // Area G Stepped Stone glacis, House of Ahiel / Bullae terraces & the Northern Tower
  [-524, -496, 86, 112], // Ein Eitam Upper City Siphon Header Chamber (Castellum)
  [-566, -504, 102, 166], // Ein Eitam SW ridge contour aqueduct approach
] as const;

const nearLandmarkRoad = lineFinder([
  [PILGRIMAGE_PATH, 12.5],
  [OPHEL_SPUR_PATH, 3.6 + 3.5],
  [HULDAH_APPROACH, 5],
  [PROMENADE_PATH, 3.75 + 4.0],
  [EZRA_PROMENADE_PATH, 3.75 + 4.0],
]);

// Narrow Old City street-lane clearances (~10 m west of the Western Wall) outside
// Ablution, Cotton Merchants', Iron, Inspector's, and Ghawanima Gates so J3DB houses never bury them.
const WESTERN_GATE_LANES: readonly (readonly [ax: number, az: number, bx: number, bz: number])[] = (() => {
  const { bend, nw, wilson } = HERODIAN_WORLD_METERS;
  const dx = nw[0] - bend[0];
  const dz = nw[1] - bend[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  // Normal pointing outward WEST (-X) along bend -> nw
  const nx = -uz, nz = ux;
  const uWilsonUp = (wilson[0] - bend[0]) * ux + (wilson[1] - bend[1]) * uz;
  const laneLen = 14.0;
  return [48.0, 86.0, 138.0, 196.0, 258.0].map((off) => {
    const u = uWilsonUp + off;
    const gx = bend[0] + ux * u;
    const gz = bend[1] + uz * u;
    const dir = nx < 0 ? 1 : -1;
    return [gx, gz, gx + dir * nx * laneLen, gz + dir * nz * laneLen] as const;
  });
})();

function nearWesternGateLane(x: number, z: number, pad: number): boolean {
  const halfLane = 5.2 + Math.min(pad, 4.5);
  for (const [ax, az, bx, bz] of WESTERN_GATE_LANES) {
    if (nearSegment(x, z, ax, az, bx, bz, halfLane)) return true;
  }
  return false;
}

/**
 * Full modern western approach viaducts (5 Western Wall gates extending ~45 m west along bend->nw,
 * Street of the Chain viaduct extending ~70 m west of Wilson's Arch, and the deepened Kotel Plaza /
 * Jewish Quarter stairways extending ~62 m west along sw->bend) so fallback J3DB buildings never
 * intersect any modern western approach stairs or viaduct decks.
 */
const MODERN_WESTERN_APPROACH_LANES: readonly (readonly [number, number, number, number, number])[] = (() => {
  const { sw, bend, nw, wilson, robinson } = HERODIAN_WORLD_METERS;
  const lanes: [number, number, number, number, number][] = [];
  const dx = nw[0] - bend[0], dz = nw[1] - bend[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  const nx = -uz, nz = ux;
  const dir = nx < 0 ? 1 : -1;
  const uWilsonUp = (wilson[0] - bend[0]) * ux + (wilson[1] - bend[1]) * uz;
  for (const off of [48.0, 86.0, 138.0, 196.0, 258.0]) {
    const u = uWilsonUp + off;
    const gx = bend[0] + ux * u, gz = bend[1] + uz * u;
    lanes.push([gx, gz, gx + dir * nx * 47.0, gz + dir * nz * 47.0, 6.0]);
  }
  // Street of the Chain western continuation viaduct (bridgeEndX - 49.6 m)
  lanes.push([wilson[0] + 2.0, wilson[1], wilson[0] - 74.0, wilson[1], 8.5]);
  // Kotel Plaza + Jewish Quarter stairways + Dung Gate southern apron (sw -> bend, c = -64..0 m)
  const sx = bend[0] - sw[0], sz = bend[1] - sw[1];
  const slen = Math.hypot(sx, sz) || 1;
  const sux = sx / slen, suz = sz / slen;
  const snx = -suz, snz = sux;
  const sdir = snx < 0 ? 1 : -1;
  const uRob = (robinson[0] - sw[0]) * sux + (robinson[1] - sw[1]) * suz;
  const uWil = (wilson[0] - sw[0]) * sux + (wilson[1] - sw[1]) * suz;
  for (const cDepth of [16.0, 48.0]) {
    lanes.push([
      sw[0] + sux * (uRob + 4.0) + sdir * snx * cDepth,
      sw[1] + suz * (uRob + 4.0) + sdir * snz * cDepth,
      sw[0] + sux * (uWil + 8.0) + sdir * snx * cDepth,
      sw[1] + suz * (uWil + 8.0) + sdir * snz * cDepth,
      18.0,
    ]);
  }
  return lanes;
})();

function nearModernWesternApproach(x: number, z: number, pad: number): boolean {
  for (const [ax, az, bx, bz, halfW] of MODERN_WESTERN_APPROACH_LANES) {
    if (nearSegment(x, z, ax, az, bx, bz, halfW + pad)) return true;
  }
  return false;
}

/** On the stepped foot of the outer retaining walls or on the bedrock collar that is laid against it (9.6 m wide). */
function againstRetainingWall(x: number, z: number, pad: number): boolean {
  const { nw, ne, se, sw } = HERODIAN_WORLD_METERS;
  // The western wall is left out: the lanes and arches of the city do reach it.
  return ([[nw, ne], [ne, se], [se, sw]] as const).some(([a, b]) => nearSegment(x, z, ...a, ...b, 9.6 + pad));
}

function nearArchaeologicalLandmark(x: number, z: number, pad: number): boolean {
  for (const [x0, x1, z0, z1] of LANDMARK_BOUNDS) {
    if (x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad) return true;
  }
  return nearLandmarkRoad(x, z, pad);
}

/**
 * The two western baths of the Ophel stand lower on the slope, among the houses, when the amah is 54 or 57.6 cm. Each one is a line
 * down the middle of its basin and its steps, [ax, az, bx, bz] in metres.
 */
let westernBaths: readonly (readonly [number, number, number, number])[] | undefined;
const BATH_HALF_WIDTH = 3.4;

function nearWesternBath(x: number, z: number, pad: number): boolean {
  westernBaths ??= [AMAH_STANDARDS.rav_moshe_54.meters, AMAH_STANDARDS.chazon_ish.meters].flatMap((meters) =>
    ([[-38, 48], [-10, 49]] as const).map(([u, d]) => {
      const site = mikvehSite(HERODIAN_AMOS.doubleGate, u, d, 6.2, 9.2, meters);
      const [cx, , cz] = templeAmosToWorldMeters(site.x, 0, site.z, meters / AMAH);
      const [s, c] = [Math.sin(HERODIAN_WALLS_AMOS.southYaw), Math.cos(HERODIAN_WALLS_AMOS.southYaw)];
      return [cx - 1.5 * s, cz - 1.5 * c, cx + 7.5 * s, cz + 7.5 * c] as const;
    }));
  return westernBaths.some(([ax, az, bx, bz]) => nearSegment(x, z, ax, az, bx, bz, BATH_HALF_WIDTH + pad));
}

/**
 * Exact swept footprint of Wilson's Arch / Kiponus Bridge viaduct, parapets, and western approach ramp
 * across all three amah standards (0.48, 0.54, 0.576 m) matching `kiponusGate()` in `templeEras.ts`.
 */
let scaledWilsonsViaducts: readonly (readonly [ax: number, az: number, bx: number, bz: number, halfW: number])[] | undefined;

function nearScaledWilsonsViaduct(x: number, z: number, pad: number): boolean {
  if (!scaledWilsonsViaducts) {
    const { wilson } = HERODIAN_AMOS;
    const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const groundUnder = (d: number): number =>
      terrainHeightAt((wilson[0] + d * sinY) * AMAH, (wilson[1] + d * cosY) * AMAH) / AMAH;
    let count = 0;
    while (count < 20 && groundUnder(32 + (count + 0.5) * 25.5) < -2.2) count++;
    count = Math.max(8, Math.min(20, count));
    const dStart = -6.4;
    const dEnd = 32 + 25.5 * count + 24;
    scaledWilsonsViaducts = Object.values(AMAH_STANDARDS).map(({ meters }) => {
      const sc = meters / AMAH;
      const p0 = templeAmosToWorldMeters(wilson[0] + dStart * sinY, 0, wilson[1] + dStart * cosY, sc);
      const p1 = templeAmosToWorldMeters(wilson[0] + dEnd * sinY, 0, wilson[1] + dEnd * cosY, sc);
      // 14.2 amos roadway half-width + 0.25 amos parapet coping + 0.65 amos buffer = 15.1 amos
      return [p0[0], p0[2], p1[0], p1[2], 15.1 * meters] as const;
    });
  }
  return scaledWilsonsViaducts.some(([ax, az, bx, bz, halfW]) => nearSegment(x, z, ax, az, bx, bz, halfW + pad));
}

/** Shared Mount, Approach & Valley clearance used for ancient city placement. */
function isAncientCityClear(x: number, z: number, pad: number): boolean {
  if (x > 142) return false;
  if (x > -205 && x < 168 && z > -296 && z < 294) return false;
  if (x > -235 && x < -145 && z > 192 && z < 292) return false;
  if (x > -445 && x < -150 && z > 84 && z < 124) return false;
  if (nearScaledWilsonsViaduct(x, z, pad)) return false;
  if (nearArchaeologicalLandmark(x, z, pad) || nearWesternBath(x, z, pad) || nearWesternGateLane(x, z, pad)) return false;
  for (const spec of MOUNT_APPROACHES) {
    // The Bayis Shlishi square-mount west viaduct (z = 0) does not exist in Bayis Sheni;
    // the Second Temple western approach is Wilson's Arch (z ≈ 104) cleared above.
    if (spec.id === 'west') continue;
    const along = spec.axis === 'x' ? x : z;
    const across = spec.axis === 'x' ? z : x;
    const lo = Math.min(spec.from, spec.to) - 18;
    const hi = Math.max(spec.from, spec.to) + 18;
    if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 16) return false;
  }
  return true;
}

/** Half the width of a watchtower or a gate tower on a city wall, and half a metre to spare. */
const WALL_CLEAR = 5;

/**
 * True where a simple house may stand: its whole footprint of `w` × `d` metres lies inside the walls of Bayis Sheni and
 * clear of every wall and tower. The houses on the ridge of Ir David stay when the visitor goes to Bayis Rishon or to the
 * days of Ezra, so they keep clear of the walls of all three eras.
 */
function isWithinWalls(x: number, z: number, w: number, d: number, yaw: number, onRidge: boolean): boolean {
  const [cos, sin, nx, nz] = [Math.cos(yaw), Math.sin(yaw), Math.ceil(w / 4), Math.ceil(d / 4)];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const [u, v] = [(i / nx - 0.5) * w, (j / nz - 0.5) * d];
    const [px, pz] = [x + u * cos + v * sin, z - u * sin + v * cos];
    if (!insideCityWalls('bayis_sheni', px, pz)
      || nearCityWall(px, pz, WALL_CLEAR, onRidge ? ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'] : ['bayis_sheni'])) return false;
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
  const ni = g.toNonIndexed();
  g.dispose();
  target.push(applyBoxUV(ni, tile));
}

/** Lowest terrain sample beneath a rectangular footprint across fine & coarse rendered triangles (both aerial grades). */
function footprintTerrainMin(
  x0: number, x1: number, z0: number, z1: number, yaw = 0,
): number {
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const lowAt = (px: number, pz: number): number => Math.min(
    terrainHeightAt(px, pz),
    polarGridMinHeightAt(px, pz, true),
    polarGridMinHeightAt(px, pz, false),
    drawnTerrainHeightAt(px, pz, false),
    drawnTerrainHeightAt(px, pz, true),
  );
  let lowest = lowAt(mx, mz);
  for (const x of [x0, mx, x1]) {
    for (const z of [z0, mz, z1]) {
      const dx = x - mx;
      const dz = z - mz;
      lowest = Math.min(lowest, lowAt(mx + dx * cos + dz * sin, mz - dx * sin + dz * cos));
    }
  }
  return lowest;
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
    const botY = footprintTerrainMin(
      mx - segLen / 2, mx + segLen / 2, mz - thickness / 2, mz + thickness / 2, yaw,
    ) - footDepth;
    const raw = new THREE.BoxGeometry(segLen, topY - botY, thickness)
      .rotateY(yaw)
      .translate(mx, (topY + botY) * 0.5, mz);
    const wall = raw.toNonIndexed();
    raw.dispose();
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
      const size = thickness * 2.5;
      const botY = footprintTerrainMin(tx - size / 2, tx + size / 2, tz - size / 2, tz + size / 2, yaw)
        - footDepth;
      const raw = new THREE.BoxGeometry(size, topY - botY, size)
        .rotateY(yaw)
        .translate(tx, (topY + botY) * 0.5, tz);
      const tw = raw.toNonIndexed();
      raw.dispose();
      target.push(applyBoxUV(tw, tile));
    }
  }
}

function addWaterPlanePart(
  target: THREE.BufferGeometry[],
  x0: number, x1: number,
  y: number,
  z0: number, z1: number,
  tile: readonly [number, number],
): void {
  const sx = Math.abs(x1 - x0);
  const sz = Math.abs(z1 - z0);
  if (sx < 0.02 || sz < 0.02) return;
  const g = new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate((x0 + x1) * 0.5, y, (z0 + z1) * 0.5);
  const ni = g.toNonIndexed();
  g.dispose();
  target.push(applyBoxUV(ni, tile));
}

interface CitySourceSpan { end: number; source: string }

/** Single draw call carrying multiple sourceId zones for exact raycast picking. */
class MergedCityMesh extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly spans: readonly CitySourceSpan[]) {
    super(geometry, material);
  }
  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const first = hits.length;
    super.raycast(raycaster, hits);
    let nearest: THREE.Intersection | null = null;
    for (let i = first; i < hits.length; i++) if (!nearest || hits[i]!.distance < nearest.distance) nearest = hits[i]!;
    if (!nearest) return;
    const face = nearest.faceIndex ?? 0;
    const source = this.spans.find(({ end }) => face < end)?.source;
    if (source) tagSource(this, source);
    else delete this.userData.sourceId;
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
  const hasColor = parts.some((p) => p.hasAttribute('color'));
  if (hasColor) {
    for (const p of parts) {
      if (!p.hasAttribute('color')) {
        const count = p.getAttribute('position').count;
        const white = new Float32Array(count * 3);
        white.fill(1);
        p.setAttribute('color', new THREE.BufferAttribute(white, 3));
      }
    }
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  indexExact(merged);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = receiveShadow;
  if (sourceId) tagSource(mesh, sourceId);
  return mesh;
}

/**
 * A group for parts that fill in what no excavation found. The Certainty Lens goes up from a mesh to the first object with
 * a source and reads `cityLayer` on the way, so such a part does not take the colour of the find. The source and the mark
 * are both on the group, not on the mesh: a mesh with `cityLayer` counts as a part of a `CityExpansion`.
 */
function estimatedParts(parent: THREE.Group, sourceId: string): THREE.Group {
  const group = tagSource(new THREE.Group(), sourceId);
  group.userData.cityLayer = 'estimated';
  parent.add(group);
  return group;
}

// ---------------------------------------------------------------------------
// Facade textures & unit building geometries
// ---------------------------------------------------------------------------

/** Procedural Judean limestone & arched-window facade DataTexture (256×256, zero <canvas> so WebGPU & Brave Shields never black it out). */
function createCityFacadeTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = seededRandom(901);
  const fillRect = (x0: number, y0: number, w: number, h: number, r: number, g: number, b: number, a = 1): void => {
    const sx = Math.max(0, Math.floor(x0));
    const ex = Math.min(size, Math.ceil(x0 + w));
    const sy = Math.max(0, Math.floor(y0));
    const ey = Math.min(size, Math.ceil(y0 + h));
    for (let py = sy; py < ey; py++) {
      // Flip Y so UV v=0 is bottom and v=1 is top (matching CanvasTexture default flipY=true).
      const row = (size - 1 - py) * size;
      for (let px = sx; px < ex; px++) {
        const i = (row + px) * 4;
        if (a >= 1) {
          data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
        } else {
          data[i] = Math.round(data[i]! * (1 - a) + r * a);
          data[i + 1] = Math.round(data[i + 1]! * (1 - a) + g * a);
          data[i + 2] = Math.round(data[i + 2]! * (1 - a) + b * a);
          data[i + 3] = 255;
        }
      }
    }
  };
  fillRect(0, 0, size, size, 217, 204, 176);
  for (let y = 0; y < size; y += 12) {
    const shade = 205 + Math.floor(rand() * 26);
    fillRect(0, y, size, 11, shade, shade - 12, shade - 32);
    fillRect(0, y + 11, size, 1, 72, 58, 38, 0.22);
    const offset = (y / 12) % 2 ? 14 : 0;
    for (let x = offset; x < size; x += 28) fillRect(x, y, 1, 12, 72, 58, 38, 0.22);
  }
  const drawWindow = (cx: number, cy: number, rw: number, rh: number): void => {
    fillRect(cx - rw - 2, cy - rh - 2, (rw + 2) * 2, rh * 2 + 4, 239, 229, 207);
    const archY = cy - rh * 0.25;
    for (let py = Math.floor(archY - rw); py < Math.ceil(cy + rh); py++) {
      const row = (size - 1 - Math.max(0, Math.min(size - 1, py))) * size;
      for (let px = Math.floor(cx - rw); px < Math.ceil(cx + rw); px++) {
        if (px < 0 || px >= size || py < 0 || py >= size) continue;
        if (py < archY && (px - cx) * (px - cx) + (py - archY) * (py - archY) > rw * rw) continue;
        const i = (row + px) * 4;
        data[i] = 38; data[i + 1] = 30; data[i + 2] = 22; data[i + 3] = 255;
      }
    }
  };
  for (const rowY of [29, 64]) {
    for (const colX of [32, 96, 160, 224]) drawWindow(colX, rowY, 8, 10);
  }
  fillRect(0, 46, size, 3, 239, 230, 208);

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Strip hidden bottom/top horizontal faces from a non-indexed box geometry to save distant GPU tris. */
function dropBoxCaps(src: THREE.BufferGeometry, dropBottom: boolean, dropTop: boolean): THREE.BufferGeometry {
  const pos = src.getAttribute('position');
  const norm = src.getAttribute('normal');
  const uv = src.getAttribute('uv');
  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outUv: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const ny = norm.getY(i);
    if ((dropBottom && ny < -0.5) || (dropTop && ny > 0.5)) continue;
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      outPos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
      outNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
      outUv.push(uv.getX(idx), uv.getY(idx));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  src.dispose();
  return out;
}

/** Unit box with windowed upper story (y = 0..1) and plain limestone foundation skirt (y = -skirt..0). */
function windowedStoryBox(uRepeat = 1, skirtDepth = 8, skirtTiles = 1): THREE.BufferGeometry {
  const storyRaw = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const story = dropBoxCaps(storyRaw.toNonIndexed(), true, false);
  storyRaw.dispose();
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
  const skirtRaw = new THREE.BoxGeometry(1, skirtDepth, 1).translate(0, -skirtDepth * 0.5, 0);
  const skirt = dropBoxCaps(skirtRaw.toNonIndexed(), true, true);
  skirtRaw.dispose();
  const sPos = skirt.getAttribute('position');
  const sNorm = skirt.getAttribute('normal');
  const sUv = skirt.getAttribute('uv');
  for (let i = 0; i < sPos.count; i++) {
    const u = (Math.abs(sNorm.getX(i)) > 0.5 ? sPos.getZ(i) + 0.5 : sPos.getX(i) + 0.5) * uRepeat;
    const v = 0.02 + (((sPos.getY(i) + skirtDepth) / skirtDepth) * 0.42 * skirtTiles) % 0.42;
    sUv.setXY(i, u, v);
  }
  const merged = mergeGeometries([story, skirt], false)!;
  story.dispose();
  skirt.dispose();
  return merged;
}

/**
 * Width of a ledge, a coping or an eave on a wall that is one unit wide. On the widest villa (21 m) it stands out 7 cm, less
 * than a tefach: no ledge or balcony hangs over the streets of Yerushalayim, because it would carry the tumah of a corpse
 * from one place to another (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14).
 */
const LEDGE = 1.0066;

function flatHouseGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1, 8);
  const t = 0.08, h = 0.14;
  const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const ni = g.toNonIndexed();
    g.dispose();
    const u = ni.getAttribute('uv');
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.15);
    return ni;
  };
  const parts = [
    body,
    // Stepped rooftop parapet (ma'akeh) with slightly taller front/east coping and low rear return
    plain(new THREE.BoxGeometry(1, h + 0.03, t).translate(0, 1 + (h + 0.03) / 2, -0.5 + t / 2)),
    plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, 0.5 - t / 2)),
    plain(new THREE.BoxGeometry(t, h + 0.04, 1 - t * 2).translate(0.5 - t / 2, 1 + (h + 0.04) / 2, 0)),
    plain(new THREE.BoxGeometry(t, h - 0.02, 1 - t * 2).translate(-0.5 + t / 2, 1 + (h - 0.02) / 2, 0)),
    // Corner parapet piers / merlons for skyline relief
    plain(new THREE.BoxGeometry(0.14, 0.22, 0.14).translate(0.43, 1.11, -0.43)),
    plain(new THREE.BoxGeometry(0.14, 0.20, 0.14).translate(-0.43, 1.10, -0.43)),
    plain(new THREE.BoxGeometry(0.13, 0.19, 0.13).translate(0.435, 1.095, 0.435)),
    plain(new THREE.BoxGeometry(0.13, 0.17, 0.13).translate(-0.435, 1.085, 0.435)),
    // Offset rooftop stair bulkhead / stone shelter hood on one corner
    plain(new THREE.BoxGeometry(0.28, 0.24, 0.30).translate(-0.27, 1.12, -0.25)),
    plain(new THREE.BoxGeometry(0.32, 0.04, 0.34).translate(-0.27, 1.26, -0.25)),
    // Upper-story limestone string-course
    plain(new THREE.BoxGeometry(LEDGE, 0.045, LEDGE).translate(0, 0.99, 0)),
  ];
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  return merged;
}

/** Lean ~36-tri rooftop silhouette for distant Herodian Lower/Northern quarters (drops micro-merlons, bulkhead & cornice). */
function flatFarHouseGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1, 8);
  const cap = new THREE.BoxGeometry(LEDGE, 0.14, LEDGE).translate(0, 1.07, 0);
  const capNI = cap.toNonIndexed();
  cap.dispose();
  const u = capNI.getAttribute('uv');
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.15);
  const merged = mergeGeometries([body, capNI], false)!;
  body.dispose();
  capNI.dispose();
  merged.computeVertexNormals();
  return merged;
}

function terraceUnitGeometry(): THREE.BufferGeometry {
  // Lean 10-tri battered dry-stone rubble ribbon segment (wider base, sloped outer face, flat coping top, hidden bottom omitted).
  const wall = new THREE.BoxGeometry(1, 1.0, 1).translate(0, 0.0, 0);
  const wPos = wall.getAttribute('position');
  for (let i = 0; i < wPos.count; i++) {
    const isTop = wPos.getY(i) > 0;
    wPos.setX(i, wPos.getX(i) * (isTop ? 0.88 : 1.08));
  }
  const wallNI = dropBoxCaps(wall.toNonIndexed(), true, false);
  wall.dispose();
  wallNI.computeVertexNormals();
  return wallNI;
}

function villaBodyGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1.5, 8);
  const corniceRaw = new THREE.BoxGeometry(LEDGE, 0.055, LEDGE).translate(0, 0.98, 0);
  const cornice = corniceRaw.toNonIndexed();
  corniceRaw.dispose();
  const cu = cornice.getAttribute('uv');
  for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i), 0.15);
  const midRaw = new THREE.BoxGeometry(LEDGE, 0.035, LEDGE).translate(0, 0.52, 0);
  const mid = midRaw.toNonIndexed();
  midRaw.dispose();
  const mu = mid.getAttribute('uv');
  for (let i = 0; i < mu.count; i++) mu.setXY(i, mu.getX(i), 0.15);
  const merged = mergeGeometries([body, cornice, mid], false)!;
  body.dispose();
  cornice.dispose();
  mid.dispose();
  merged.computeVertexNormals();
  return merged;
}

function hipRoofGeometry(): THREE.BufferGeometry {
  const raw = new THREE.CylinderGeometry(0.32, LEDGE / Math.SQRT2, 0.18, 4).rotateY(Math.PI / 4).translate(0, 1.09, 0);
  const g = raw.toNonIndexed();
  raw.dispose();
  g.computeVertexNormals();
  return g;
}

function roofDomeGeometry(): THREE.BufferGeometry {
  const raw = new THREE.SphereGeometry(0.26, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1, 0);
  const g = raw.toNonIndexed();
  raw.dispose();
  g.computeVertexNormals();
  return g;
}

/** Add a lower pale stepped-ashlar trace (no watchtowers) representing an estimated/projected wall course. */
function addEstimatedWallSegment(
  target: THREE.BufferGeometry[],
  ax: number, az: number,
  bx: number, bz: number,
  thickness: number,
  height: number,
  tile: readonly [number, number],
  footDepth = 14,
  stepLenTarget = 24,
): void {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / stepLenTarget));
  const yaw = Math.atan2(az - bz, bx - ax);
  const pushBox = (mx: number, mz: number, len: number, botY: number, topY: number, width: number): void => {
    const raw = new THREE.BoxGeometry(len, topY - botY, width)
      .rotateY(yaw)
      .translate(mx, (topY + botY) * 0.5, mz);
    const ni = raw.toNonIndexed();
    raw.dispose();
    target.push(applyBoxUV(ni, tile));
  };
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const mx = ax + (bx - ax) * t;
    const mz = az + (bz - az) * t;
    const segLen = dist / steps + 0.65;
    const gH = terrainHeightAt(mx, mz);
    const topY = gH + height;
    const botY = footprintTerrainMin(
      mx - segLen / 2, mx + segLen / 2, mz - thickness / 2, mz + thickness / 2, yaw,
    ) - footDepth;
    // Two-stepped ashlar profile (lower plinth + slightly recessed upper course + narrow coping)
    const stepTop = Math.max(botY + 0.5, topY - 1.3);
    pushBox(mx, mz, segLen, botY, stepTop, thickness);
    pushBox(mx, mz, segLen, stepTop, topY - 0.35, thickness * 0.78);
    pushBox(mx, mz, segLen, topY - 0.35, topY, thickness * 0.58);
  }
}

/** Tier 1: Archaeologically excavated Second Temple wall stretches (full 8.5–9 m dressed limestone + watchtowers), split by spatial zone. */
function ancientOuterWallGeometries(): { west: THREE.BufferGeometry; south: THREE.BufferGeometry } {
  const tile = TILE_METERS.jerusalemLimestone;
  // First Wall crest wrapping the Upper City (Har Tzion) on the west & Citadel towers
  const westParts: THREE.BufferGeometry[] = [];
  // Run the crest through the three citadel towers, without smaller watchtowers inside them.
  const [hippicus, middleTower, southTower, hinnomBend, hinnomEnd] = FIRST_WALL.west;
  addWallSegment(westParts, ...hinnomEnd, ...hinnomBend, 2.8, 8.5, tile);
  addWallSegment(westParts, ...hinnomBend, ...southTower, 2.8, 9, tile);
  addWallSegment(westParts, ...southTower, ...middleTower, 2.8, 9, tile, 0);
  addWallSegment(westParts, ...middleTower, ...hippicus, 2.8, 9, tile, 0);
  // From the Hippicus Tower north to the Psephinus corner runs the first stretch of the Third Wall.
  addWallSegment(westParts, ...THIRD_WALL[0], ...THIRD_WALL[1], 2.8, 9, tile);
  const west = mergeGeometries(westParts, false)!;
  for (const p of westParts) p.dispose();
  west.computeVertexNormals();
  // Ophel & eastern Ir David ridge fortifications descending from Herod's SE corner to the Siloam Dam & Shiloach
  const southParts: THREE.BufferGeometry[] = [];
  const crest: readonly (readonly [number, number])[] = FIRST_WALL.east;
  for (let i = crest.length - 1; i > 0; i--) {
    const [from, to] = [crest[i]!, crest[i - 1]!];
    // Key the southern Ir David stretch in short steps into bedrock above Chizkiyahu's Tunnel vault (high crown near z ≈ 729..760).
    const overTunnel = to[1] > 681;
    addWallSegment(southParts, ...from, ...to, overTunnel ? 2.6 : 2.8, 8.5, tile, 85, overTunnel ? 3.5 : 16, overTunnel ? 10 : 26);
  }
  const south = mergeGeometries(southParts, false)!;
  for (const p of southParts) p.dispose();
  south.computeVertexNormals();
  return { west, south };
}

/** Tier 2: Estimated/projected connecting wall courses per ridge topography & Josephus (Wars 5.4.2). */
function ancientEstimatedWallGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tile = TILE_METERS.jerusalemLimestone;
  const trace = (line: readonly (readonly [number, number])[], thickness: number): void => {
    for (let i = 1; i < line.length; i++) addEstimatedWallSegment(parts, ...line[i - 1]!, ...line[i]!, thickness, 5.5, tile);
  };
  // Southern First Wall closure sweeping cleanly SOUTH of the 1-to-1 Shiloach Pool & Siloam Dam
  trace(FIRST_WALL.south, 2.5);
  // The Third Wall across Bezetha ridge tying cleanly down to Herod's NE corner (clear of Struthion & Breichas Yisrael).
  // The Second Wall is the inner loop, and `cityErasJerusalem.ts` draws it.
  trace(THIRD_WALL.slice(1), 2.4);
  // Projected inner First Wall east-west cross-line from Citadel (Hippicus) south of Xystus towards the Western Wall. It stops
  // west of the public building beside Wilson's Arch: the building and the paved street under the arch were found with no wall.
  for (const line of FIRST_WALL.north) trace(line.map(([x, z]) => [Math.min(x, -208), z] as const), 2.4);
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
  const mat = new THREE.MeshStandardMaterial({
    name: 'jerusalem-circling-doves',
    color: 0xe6decb,
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBirdTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aOrbit;
attribute vec4 aMotion;
uniform float uBirdTime;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float bnAngle = aMotion.y + uBirdTime * aMotion.x;
        float bnBank = sign(aMotion.x) * 0.26;
        float bncb = cos(bnBank), bnsb = sin(bnBank);
        vec3 bNorm = vec3(objectNormal.x * bncb - objectNormal.y * bnsb, objectNormal.x * bnsb + objectNormal.y * bncb, objectNormal.z);
        float bnRx = aOrbit.w;
        float bnRz = aOrbit.w * 0.78;
        vec2 bnVel = vec2(-sin(bnAngle) * bnRx, cos(bnAngle) * bnRz) * sign(aMotion.x);
        vec2 bnFwd = normalize(bnVel);
        vec2 bnRight = vec2(-bnFwd.y, bnFwd.x);
        objectNormal = normalize(vec3(
          bnRight.x * bNorm.x + bnFwd.x * bNorm.z,
          bNorm.y,
          bnRight.y * bNorm.x + bnFwd.y * bNorm.z
        ));`)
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
  mat.userData.tsl = { uBirdTime: timeUniform };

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
      mesh.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Mountains on the horizon ("Yerushalayim, mountains surround it", Tehillim 125:2)
// ---------------------------------------------------------------------------

/** Heights in metres above the Azarah by compass bearing in degrees (0 = north, 90 = east). */
type Skyline = readonly (readonly [bearing: number, height: number])[];
/** One line of vertices round the horizon, from the foot of a range to the land behind its crest. */
interface HillLine {
  /** Distance from the Azarah in metres, and how far the spurs come forward and the wadis go back. */
  radius: number; spurs: number;
  /** Height as a share of the crest. Zero is the foot of the range. */
  rise: number;
  /** Share of the light of the slope that reaches the eye through the haze. The foot is lost in it. */
  clear: number;
  color: number; far: number;
}
interface HillRange {
  name: string; foot: number; roughness: number; skyline: Skyline; lines: readonly HillLine[]; seed: number;
  /** Bearings between which `far` replaces `color`, and the width of the change. */
  farColor: readonly [from: number, to: number, blend: number];
}

/** One column of vertices for each degree. */
const HILL_COLUMNS = 360;
const HILL_RANGES: readonly HillRange[] = [
  {
    // Across the Jordan the long level wall of Gilead and Moab. Elsewhere softer peaks of Yehudah and Binyamin.
    // In nature it lies some forty kilometres off, its crest barely clears the horizon, and Har HaZeisim hides it from the
    // courts. Here it is nearer and higher, so that it can be seen from the Ulam and from the air. It is scenery, not a survey.
    name: 'horizon-hills-outer', foot: -170, roughness: 0.17, seed: 40717,
    skyline: [[0, 300], [28, 410], [46, 640], [62, 810], [77, 840], [92, 960], [108, 890], [124, 850], [142, 690], [160, 470], [185, 330], [215, 370], [250, 290], [285, 260], [322, 340]],
    lines: [
      { radius: 9750, spurs: 0, rise: 0, clear: 0, color: 0x8f8368, far: 0x5a627a },
      { radius: 10150, spurs: 420, rise: 0.34, clear: 0.2, color: 0x80745a, far: 0x434c66 },
      { radius: 10550, spurs: 480, rise: 0.72, clear: 0.42, color: 0x8d8066, far: 0x3c4663 },
      { radius: 10850, spurs: 260, rise: 1, clear: 0.55, color: 0xa89b80, far: 0x545d78 },
      { radius: 11350, spurs: 120, rise: 1.04, clear: 0.48, color: 0xa89b80, far: 0x626a82 },
    ],
    farColor: [40, 150, 22],
  },
  {
    // Har HaTzofim towards Anasos in the north-east, Nevi Shmuel in the north-west, the highland towards Kiryas Yearim and
    // Tzorah in the west, Har Gilo and Beis Lechem in the south. In the east the ground falls to the Jordan.
    name: 'horizon-hills-inner', foot: -10, roughness: 0.34, seed: 12502,
    skyline: [[0, 225], [25, 262], [45, 245], [68, 175], [92, 118], [122, 104], [150, 138], [180, 196], [205, 272], [230, 218], [265, 238], [292, 206], [318, 290], [340, 236]],
    lines: [
      { radius: 5010, spurs: 0, rise: 0, clear: 0, color: 0x8d7a55, far: 0x9a815a },
      { radius: 5290, spurs: 210, rise: 0.4, clear: 0.32, color: 0x74653f, far: 0x8a6f47 },
      { radius: 5540, spurs: 240, rise: 0.76, clear: 0.5, color: 0x84714a, far: 0x9b8058 },
      { radius: 5740, spurs: 130, rise: 1, clear: 0.58, color: 0xa4946f, far: 0xab956d },
    ],
    farColor: [60, 160, 30],
  },
];
/** Where the drawn terrain ends, in metres. The hills stand beyond it. */
const HILL_GROUND = 4600;
/** Bearings in the table of the haze colour round the horizon. */
const HAZE_BEARINGS = 64;

/** Value noise that closes after one turn. `turn` runs from 0 to 1. */
function horizonNoise(seed: number, cells: readonly number[]): (turn: number) => number {
  const rand = seededRandom(seed);
  const octaves = cells.map((n) => Array.from({ length: n }, () => rand() * 2 - 1));
  const whole = cells.reduce((sum, _, i) => sum + 0.55 ** i, 0);
  return (turn) => octaves.reduce((sum, row, i) => {
    const x = turn * row.length;
    const cell = Math.floor(x);
    const f = x - cell;
    const s = f * f * (3 - 2 * f);
    return sum + 0.55 ** i * (row[cell % row.length]! * (1 - s) + row[(cell + 1) % row.length]! * s);
  }, 0) / whole;
}

function skylineAt(skyline: Skyline, bearing: number): number {
  const next = skyline.findIndex(([at]) => at > bearing);
  const [b0, h0] = skyline[(next < 0 ? skyline.length : next) - 1]!;
  const [b1, h1] = next < 0 ? [skyline[0]![0] + 360, skyline[0]![1]] as const : skyline[next]!;
  const f = (bearing - b0) / (b1 - b0);
  return h0 + (h1 - h0) * f * f * (3 - 2 * f);
}

/**
 * One range as a single indexed sheet that faces the Azarah. The rows of triangles run from the far side to the near side:
 * the range writes no depth, so its own near slopes have to be drawn over the slopes behind them.
 */
function hillRangeGeometry(range: HillRange): THREE.BufferGeometry {
  const { lines, foot, roughness, seed, farColor: [from, to, blend] } = range;
  const columns = HILL_COLUMNS + 1;
  const crest = horizonNoise(seed, [19, 47, 103, 181]);
  // One set of spurs and wadis runs down the whole slope, and each line strays a little from it.
  const spurs = horizonNoise(seed + 7, [31, 71, 149]);
  const stray = lines.map((_, i) => horizonNoise(seed + 31 * (i + 1), [53, 120]));
  const position = new Float32Array(lines.length * columns * 3);
  const color = new Float32Array(lines.length * columns * 3);
  const uv = new Float32Array(lines.length * columns * 2);
  const [near, far] = [new THREE.Color(), new THREE.Color()];
  lines.forEach((line, row) => {
    for (let i = 0; i < columns; i++) {
      const turn = (i % HILL_COLUMNS) / HILL_COLUMNS;
      const bearing = turn * 360;
      const angle = turn * Math.PI * 2;
      const at = row * columns + i;
      const fold = spurs(turn) + 0.35 * stray[row]!(turn);
      const height = skylineAt(range.skyline, bearing) * (1 + 1.4 * roughness * crest(turn));
      const y = foot + (height - foot) * line.rise * (1 + (line.rise < 1 ? 0.3 : 0.06) * fold);
      const r = line.radius - line.spurs * fold;
      position.set([Math.sin(angle) * r, y, -Math.cos(angle) * r], at * 3);
      const east = THREE.MathUtils.smoothstep(bearing, from - blend, from + blend) * (1 - THREE.MathUtils.smoothstep(bearing, to - blend, to + blend));
      // The haze is part of the vertex colour: a slope keeps only the share of its light that crosses the air before it.
      // A spur stands in the light, and a wadi in its shade.
      near.setHex(line.color).lerp(far.setHex(line.far), east).multiplyScalar(line.clear * Math.max(0.4, 1 + 0.7 * fold));
      color.set([near.r, near.g, near.b], at * 3);
      // The rest is the light of the air, from the table of `hazeOf`. The two rows of that table are read at their middles.
      uv.set([i / HILL_COLUMNS, 0.25 + 0.5 * (1 - line.clear)], at * 2);
    }
  });
  const index = new Uint16Array((lines.length - 1) * HILL_COLUMNS * 6);
  let k = 0;
  for (let row = lines.length - 2; row >= 0; row--) {
    for (let i = 0; i < HILL_COLUMNS; i++) {
      const [a, b] = [row * columns + i, (row + 1) * columns + i];
      index.set([a, a + 1, b + 1, a, b + 1, b], k);
      k += 6;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  // The first and the last column stand in one place. Without a common normal a seam would show due north.
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const [one, two] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let row = 0; row < lines.length; row++) {
    const [first, last] = [row * columns, row * columns + HILL_COLUMNS];
    one.fromBufferAttribute(normal, first).add(two.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, one.x, one.y, one.z);
    normal.setXYZ(last, one.x, one.y, one.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The hills round Yerushalayim beyond the drawn terrain, and the wall of Moab and Gilead behind them, one draw call each.
 *
 * They stand past the far plane of the camera and past the sky, so both are drawn right after the sky, and each is brought
 * nearer while it is drawn: shrunk towards the eye, which leaves every point on the same line of sight. The picture and the
 * parallax are those of the true distance. Haze needs no shader of its own: see `hillRangeGeometry`.
 */
function buildHorizonHills(own: <T extends { dispose(): void }>(x: T) => T): THREE.Group {
  const group = new THREE.Group();
  group.name = 'horizon-hills';
  const haze = new Uint16Array(HAZE_BEARINGS * 2 * 4);
  const table = own(new THREE.DataTexture(haze, HAZE_BEARINGS, 2, THREE.RGBAFormat, THREE.HalfFloatType));
  table.name = 'horizon-hills-haze';
  table.minFilter = table.magFilter = THREE.LinearFilter;
  table.wrapS = THREE.RepeatWrapping;
  const material = own(new THREE.MeshStandardMaterial({
    name: 'horizon-hills', vertexColors: true, roughness: 0.96, metalness: 0,
    emissive: 0xffffff, emissiveMap: table, fog: false, depthWrite: false,
  }));
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  // Exported models leave the hills out. Their haze has no counterpart there, and they would stand in it at full size.
  material.userData.tslFromShader = true;

  const { uGlowDirection, uHorizonSun, uHorizonAnti } = getSharedHorizonUniforms();
  const seen: number[] = [];
  /** Colour of the air before the hills, the same for a bearing as `GLSL_HORIZON` gives the sky and the fog. */
  const hazeOf = (density: number): void => {
    const [glow, sun, anti] = [uGlowDirection.value, uHorizonSun.value, uHorizonAnti.value];
    const now = [density, glow.x, glow.z, sun.r, sun.g, sun.b, anti.r, anti.g, anti.b];
    if (seen.length && now.every((v, i) => Math.abs(v - seen[i]!) < 1e-6)) return;
    now.forEach((v, i) => { seen[i] = v; });
    // Clear mountain air shows most of the relief. Rain and the haze of the evening take it away.
    const clear = THREE.MathUtils.clamp(1.25 - density * 1250, 0.12, 1);
    material.color.setScalar(clear);
    const flat = Math.hypot(glow.x, glow.z) || 1;
    for (let i = 0; i < HAZE_BEARINGS; i++) {
      const angle = ((i + 0.5) / HAZE_BEARINGS) * Math.PI * 2;
      const g = (Math.sin(angle) * glow.x - Math.cos(angle) * glow.z) / flat;
      const towards = Math.max(0, g * 0.5 + 0.5) ** 3.5;
      const air = [anti.r + (sun.r - anti.r) * towards, anti.g + (sun.g - anti.g) * towards, anti.b + (sun.b - anti.b) * towards];
      for (const [row, share] of [[0, 1 - clear], [1, 1]] as const) {
        const at = (row * HAZE_BEARINGS + i) * 4;
        air.forEach((v, c) => { haze[at + c] = THREE.DataUtils.toHalfFloat(v * share); });
        haze[at + 3] = THREE.DataUtils.toHalfFloat(1);
      }
    }
    table.needsUpdate = true;
  };
  hazeOf(0.00032);

  HILL_RANGES.forEach((range, order) => {
    const geometry = own(hillRangeGeometry(range));
    const reach = geometry.boundingSphere!.radius + geometry.boundingSphere!.center.length();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = range.name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // The ring goes round every camera.
    mesh.frustumCulled = false;
    // After the sky (render order 1000), the far range first.
    mesh.renderOrder = 1001 + order;
    // Nobody can point at them, and a ray for the ground must not end on them.
    mesh.raycast = () => undefined;
    const home = new THREE.Matrix4();
    let moved = false;
    mesh.onBeforeRender = (_renderer, scene, camera) => {
      if (scene.fog && (scene.fog as THREE.FogExp2).isFogExp2) hazeOf((scene.fog as THREE.FogExp2).density);
      const lens = camera as THREE.PerspectiveCamera;
      const { elements: e } = camera.matrixWorld;
      const [x, y, z] = [e[12]!, e[13]!, e[14]!];
      const nearer = (lens.far * 0.985) / (reach + Math.hypot(x, y, z));
      // A short lens, such as that of a room probe, does not reach past the terrain and must not find hills in it.
      if (!lens.isPerspectiveCamera || nearer >= 1 || lens.far < HILL_GROUND) return;
      home.copy(mesh.matrixWorld);
      moved = true;
      mesh.matrixWorld.makeScale(nearer, nearer, nearer).setPosition(x * (1 - nearer), y * (1 - nearer), z * (1 - nearer)).multiply(home);
    };
    mesh.onAfterRender = () => {
      if (moved) mesh.matrixWorld.copy(home);
      moved = false;
    };
    group.add(mesh);
  });
  return group;
}

// ---------------------------------------------------------------------------
// Ir David & Archaeological Landmarks
// ---------------------------------------------------------------------------

interface LandmarkGroups {
  setVisibility(show: boolean, era: TempleEraId, onAdded?: (g: THREE.Group) => void): void;
  dispose: () => void;
}

interface LandmarkMaterials {
  limestone: THREE.Material;
  pave: THREE.Material;
  /** Pilgrimage Road & stepped-street paving with baked curb/gutter contact AO (`vertexColors: true`). */
  paveAo: THREE.Material;
  earthRoof: THREE.Material;
  shish: THREE.Material;
  cedar: THREE.Material;
  water: THREE.Material;
  /** Still, deep water. It takes up more light than the springs do. */
  basinWater: THREE.Material;
  poolFloor: THREE.Material;
}

interface CityRoads {
  ezra: PilgrimTread[];
  herodian: PilgrimTread[];
  spur: PilgrimTread[];
  markets: MarketBay[];
}

/** Width in metres of `marketBayGeometry`. */
const MARKET_BAY_WIDTH = 4.8;

function openCurb(z: number, side: number): boolean {
  return side === marketSide(z)
    || (side === 1 && (Math.abs(z - 520) < 6 || Math.abs(z - 588) < 3.5))
    || (side === -1 && z > 593 && z < 601);
}

function addRoadStrip(
  parts: THREE.BufferGeometry[],
  curbParts: THREE.BufferGeometry[],
  courses: readonly RoadTread[],
  tile: readonly [number, number],
  curbTile: readonly [number, number],
  curbHeight: number,
  skirtDepth: number,
  route?: PilgrimTread[],
  exhibits?: { plaza: THREE.BufferGeometry[]; covers: THREE.Matrix4[] },
): void {
  let sinceCover = 20;
  for (const tread of courses) {
    const { mx, mz, yaw, len, y: gy, half, plaza, interior } = tread;
    const span = half * 2;
    route?.push(tread);
    // Miter the first and last tread to the neighbouring strip at bends.
    const treadBox = (height: number, depth: number, lateral: number, depthSegs = 1): THREE.BoxGeometry => {
      const box = new THREE.BoxGeometry(len, height, depth, 1, 1, depthSegs);
      const positions = box.getAttribute('position');
      for (let vertex = 0; vertex < positions.count; vertex++) {
        const x = positions.getX(vertex);
        const z = positions.getZ(vertex) + lateral;
        const shear = x < 0 ? tread.start : tread.end;
        positions.setXYZ(vertex, x + z * shear, positions.getY(vertex), z);
      }
      box.computeVertexNormals();
      return box.rotateY(yaw);
    };
    const paintRoadAo = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      if (curbHeight <= 0) return geo;
      const pos = geo.getAttribute('position');
      const col = new Float32Array(pos.count * 3);
      const cYaw = Math.cos(yaw);
      const sYaw = Math.sin(yaw);
      const invHalf = 1 / Math.max(half, 0.5);
      for (let vi = 0; vi < pos.count; vi++) {
        const dx = pos.getX(vi) - mx;
        const dz = pos.getZ(vi) - mz;
        const along = dx * cYaw - dz * sYaw;
        const across = dx * sYaw + dz * cYaw;
        const curbDist = Math.max(0, half - Math.abs(across));
        // Crisp gutter contact AO against flanking curbs (~0.78 at curb edge -> 1.0 by 0.95 m inward; composed Y >= 0.55)
        const curbT = Math.min(1, curbDist / 0.95);
        const curbAo = 0.78 + 0.22 * (curbT * curbT * (3 - 2 * curbT));
        // Subtle step-riser crease darkening at the uphill/downhill joint of each stepped tread
        const riserT = Math.min(1, Math.max(0, (along + len * 0.5) / Math.max(0.35, len * 0.35)));
        const riserAo = 0.90 + 0.10 * riserT;
        const openGateBoost = Math.abs(across) * invHalf > 0.88 && exhibits && openCurb(mz, across > 0 ? 1 : -1) ? 0.12 : 0;
        const ao = Math.min(1, curbAo * riserAo + openGateBoost);
        col[vi * 3] = ao;
        col[vi * 3 + 1] = ao * 0.992;
        col[vi * 3 + 2] = ao * 0.97;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const surfaceDepth = 0.22;
    const paving = plaza && exhibits ? exhibits.plaza : parts;
    sinceCover += len;
    // A cover replaces a patch of pavement. Stay clear of mitred end
    // treads so the rectangular cut fits even on the steep sections.
    if (exhibits && interior && len > 0.8 && mz > 295 && mz < 800
        && sinceCover >= 20 && Math.abs(mz - 588) > 3 && Math.abs(mz - 520) > 6) {
      const slab = new THREE.Shape();
      slab.moveTo(-len / 2, -half);
      slab.lineTo(len / 2, -half);
      slab.lineTo(len / 2, half);
      slab.lineTo(-len / 2, half);
      slab.closePath();
      const socket = new THREE.Path();
      socket.moveTo(-0.265, -0.30);
      socket.lineTo(-0.265, 0.30);
      socket.lineTo(0.265, 0.30);
      socket.lineTo(0.265, -0.30);
      socket.closePath();
      slab.holes.push(socket);
      const bed = new THREE.ExtrudeGeometry(slab, { depth: surfaceDepth, bevelEnabled: false })
        .rotateX(-Math.PI / 2).rotateY(yaw).translate(mx, gy - surfaceDepth, mz);
      paving.push(paintRoadAo(applyBoxUV(bed, tile)));
      exhibits.covers.push(new THREE.Matrix4().makeRotationY(yaw).setPosition(mx, gy, mz));
      sinceCover = 0;
    } else {
      const bedRaw = treadBox(surfaceDepth, span, 0, curbHeight > 0 ? 3 : 1).translate(mx, gy - surfaceDepth * 0.5, mz);
      paving.push(paintRoadAo(applyBoxUV(bedRaw, tile)));
      bedRaw.dispose();
    }
    const footing = treadBox(skirtDepth - surfaceDepth, span, 0)
      .translate(mx, gy - (skirtDepth + surfaceDepth) * 0.5, mz);
    curbParts.push(applyBoxUV(footing, TILE_METERS.jerusalemLimestone));
    footing.dispose();
    if (curbHeight > 0) {
      const curbSkirt = Math.min(skirtDepth, 6.0);
      for (const side of [-1, 1] as const) {
        const opening = exhibits && openCurb(mz, side);
        const lip = opening ? 0.08 : curbHeight;
        const curbRaw = treadBox(lip + curbSkirt, 0.9, side * (half + 0.45))
          .translate(mx, gy + (lip - curbSkirt) * 0.5, mz);
        const curb = curbRaw.toNonIndexed();
        curbRaw.dispose();
        curbParts.push(applyBoxUV(curb, curbTile));
      }
    }
  }
}

function buildArchaeologicalLandmarks(
  pickable: THREE.Group,
  mats: LandmarkMaterials,
  roads: CityRoads,
  own: <T extends { dispose(): void }>(resource: T) => T,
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

  const lazyGroup = (name: string, build: (group: THREE.Group) => void) => {
    let g: THREE.Group | undefined;
    return (visible: boolean, onAdded?: (group: THREE.Group) => void): void => {
      if (!g && visible) {
        g = new THREE.Group();
        g.name = name;
        build(g);
        pickable.add(g);
        onAdded?.(g);
      }
      if (g) g.visible = visible;
    };
  };

  // 1. The spring, its pool, the way down to the tunnel and the face over the Shiloach (all Jerusalem eras + Bayis Shlishi
  // Archaeological Park). What Bayis Rishon built round them is in part 2.
  const setCore = lazyGroup('ir-david-core', (core) => {
    const stone: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];

    // The front of the springhouse, west of the pool. The tunnel brings the rock-cut mouth, the pool and its steps
    // (`buildChizkiyahuTunnel`). In Bayis Rishon the Spring Tower stands over the back of this front.
    const ashlar = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
      addBoxMeshPart(stone, x0, x1, y0, y1, z0, z1, stoneTile);
    const { x: gx, z: gz, bed } = GIHON;
    const [front, foot, top] = [gx + 0.6, bed - 2.4, bed + 5.9];
    const [spring, archR] = [bed + 1.36, 0.9];
    for (const side of [-1, 1] as const) {
      ashlar(gx, front, foot, top, side < 0 ? gz - 5.7 : gz + archR, side < 0 ? gz - archR : gz + 5.7);
      // Two buttresses at the corners, each in two stages.
      const z = gz + side * 4.95;
      ashlar(front, front + 0.5, foot, top - 0.9, z - 0.7, z + 0.7);
      ashlar(front + 0.5, front + 0.85, foot, top - 2.7, z - 0.7, z + 0.7);
    }
    // `ExtrudeGeometry` goes along z. The quarter turn makes it go east, from the mouth of the tunnel to the front.
    const facingEast = (shape: THREE.Shape, depth: number, x: number) =>
      new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).rotateY(Math.PI / 2).translate(x, spring, gz);
    const arch = new THREE.Shape();
    arch.moveTo(-archR, 0);
    arch.absarc(0, 0, archR, Math.PI, 0, true);
    arch.lineTo(archR, top - spring);
    arch.lineTo(-archR, top - spring);
    arch.closePath();
    stone.push(applyBoxUV(facingEast(arch, front - gx, gx), stoneTile));
    // Stone dressings frame the opening on the pool side.
    for (let i = 0; i < 11; i++) {
      const wedge = new THREE.Shape();
      const a = (i + 0.018) * Math.PI / 11, b = (i + 0.982) * Math.PI / 11;
      const inner = archR + 0.01, outer = i === 5 ? 1.3 : 1.24;
      wedge.moveTo(inner * Math.cos(a), inner * Math.sin(a));
      wedge.lineTo(outer * Math.cos(a), outer * Math.sin(a));
      wedge.lineTo(outer * Math.cos(b), outer * Math.sin(b));
      wedge.lineTo(inner * Math.cos(b), inner * Math.sin(b));
      wedge.closePath();
      shish.push(applyBoxUV(facingEast(wedge, 0.16, front), shishTile));
    }
    ashlar(gx - 0.1, front + 0.2, top, top + 0.33, gz - 5.9, gz + 5.9);
    ashlar(gx - 0.1, front, top + 0.33, top + 0.61, gz - 5.7, gz + 5.7);

    // Face the retaining cut with the city's dressed limestone. Follow
    // the actual break in grade and stop at both reveals of the arch.
    const face: number[] = [];
    // `shiloachTerrain` and `shiloachFaceZ` describe the rock at the height of an earlier pool (`SHILOACH_DROP`).
    const at = (x: number, y: number) => [x, y + SHILOACH_DROP, shiloachFaceZ(y) + 0.003];
    const mouth = SHILOACH_OPENING_HALF;
    for (const [start, end] of [[SHILOACH.x - 5.8, SHILOACH.x - mouth], [SHILOACH.x + mouth, SHILOACH.x + 19]]) {
      const n = Math.ceil(end - start);
      for (let i = 0; i < n; i++) {
        const a = THREE.MathUtils.lerp(start, end, i / n), b = THREE.MathUtils.lerp(start, end, (i + 1) / n);
        const ha = shiloachTerrain(a, SHILOACH.z, -97), hb = shiloachTerrain(b, SHILOACH.z, -97);
        face.push(...at(a, -97), ...at(b, -97), ...at(a, ha), ...at(a, ha), ...at(b, -97), ...at(b, hb));
      }
    }
    const patch = new THREE.BufferGeometry();
    patch.setAttribute('position', new THREE.Float32BufferAttribute(face, 3));
    stone.push(applyBoxUV(patch, stoneTile));

    register(core, makeMergedMesh('ir-david-springhouse-stone', stone, mats.limestone, 'ir_david'));
    register(core, makeMergedMesh('ir-david-springhouse-trim', shish, mats.shish, 'ir_david'));
  });

  // 2. Solomonic Ophel Wall, Four-Chambered Gatehouse & Royal Ophel Palace (Bayis Rishon ONLY)
  const setRishonOphel = lazyGroup('ir-david-rishon-ophel', (rishonOphel) => {
    const stone: THREE.BufferGeometry[] = [];
    const roof: THREE.BufferGeometry[] = [];
    const cedar: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    const addFlatEarthRoof = (
      x0: number, x1: number, z0: number, z1: number, y0: number,
      parapetH: number, parapetT: number, allSides = true,
    ): void => {
      // Recessed compacted-earth flat First Temple roof framed by weathered limestone parapet & coping.
      addBoxMeshPart(roof, x0 + parapetT * 0.4, x1 - parapetT * 0.4, y0, y0 + 0.34, z0 + parapetT * 0.4, z1 - parapetT * 0.4, PACKED_EARTH_TILE_METERS);
      addBoxMeshPart(stone, x0, x1, y0, y0 + parapetH, z0, z0 + parapetT, stoneTile);
      addBoxMeshPart(stone, x0, x1, y0, y0 + parapetH, z1 - parapetT, z1, stoneTile);
      addBoxMeshPart(stone, x0 - 0.12, x1 + 0.12, y0 + parapetH, y0 + parapetH + 0.18, z0 - 0.12, z0 + parapetT + 0.12, stoneTile);
      addBoxMeshPart(stone, x0 - 0.12, x1 + 0.12, y0 + parapetH, y0 + parapetH + 0.18, z1 - parapetT - 0.12, z1 + 0.12, stoneTile);
      if (allSides) {
        addBoxMeshPart(stone, x0, x0 + parapetT, y0, y0 + parapetH, z0 + parapetT, z1 - parapetT, stoneTile);
        addBoxMeshPart(stone, x1 - parapetT, x1, y0, y0 + parapetH, z0 + parapetT, z1 - parapetT, stoneTile);
        addBoxMeshPart(stone, x0 - 0.12, x0 + parapetT + 0.12, y0 + parapetH, y0 + parapetH + 0.18, z0 + parapetT, z1 - parapetT, stoneTile);
        addBoxMeshPart(stone, x1 - parapetT - 0.12, x1 + 0.12, y0 + parapetH, y0 + parapetH + 0.18, z0 + parapetT, z1 - parapetT, stoneTile);
      }
    };

    /**
     * Beis Ya'ar HaLevanon (I Melachim 7:2-5): a hundred amos long, fifty wide and thirty high up to its roof. Four rows of
     * cedar pillars carry cedar beams, and on them lie forty-five beams, fifteen in each space between two rows. It is
     * ceiled with cedar, and three rows of windows in the end walls look at each other. How many pillars stood in a row, and
     * that the side to the court is open, is an estimate.
     */
    const buildYaarHaLevanon = (parent: THREE.Group, cx: number, cz: number, floor: number): void => {
      const [halfL, halfW, high] = [50 * AMAH, 25 * AMAH, 30 * AMAH];
      const [x0, x1, z0, z1, top] = [cx - halfL, cx + halfL, cz - halfW, cz + halfW, floor + high];
      const wall = 1.4;
      const beamY = floor + 10.4;
      const hallStone: THREE.BufferGeometry[] = [];
      const hallCedar: THREE.BufferGeometry[] = [];
      const hallRoof: THREE.BufferGeometry[] = [];
      const royalStonework: THREE.BufferGeometry[] = [];
      // Iron Age archaeological parallels on the royal hall alone. Short header
      // ends alternate with long stretchers, offset on the next course.
      for (let row = 0; row < 3; row++) {
        for (let module = 0; module < Math.round((x1 - x0) / 2.4); module++) {
          const x = x0 + module * 2.4;
          const joint = x + (row % 2 ? 1.8 : 0.6);
          for (const [a, b] of [[x, joint], [joint, x + 2.4]] as const) {
            addBoxMeshPart(royalStonework, a + 0.012, b - 0.012, floor + row * 0.6, floor + row * 0.6 + 0.58, z0 - (b - a < 1 ? 0.11 : 0.07), z0 + 0.02, stoneTile);
          }
        }
      }
      const rowZ = [0, 1, 2, 3].map((row) => z0 + wall + 1 + (row * (z1 - z0 - wall - 2)) / 3);
      const reach = [x0 + wall, x1 - wall] as const;
      for (const z of rowZ) {
        for (let i = 0; i < 8; i++) {
          const x = reach[0] + 1.2 + (i * (reach[1] - reach[0] - 2.4)) / 7;
          addBoxMeshPart(hallCedar, x - 0.55, x + 0.55, floor, beamY, z - 0.55, z + 0.55, cedarTile);
          addBoxMeshPart(hallCedar, x - 0.95, x + 0.95, beamY - 0.7, beamY, z - 0.75, z + 0.75, cedarTile);
        }
        addBoxMeshPart(hallCedar, ...reach, beamY, beamY + 0.8, z - 0.5, z + 0.5, cedarTile);
      }
      for (let space = 0; space < 3; space++) for (let i = 0; i < 15; i++) {
        const x = reach[0] + ((i + 0.5) * (reach[1] - reach[0])) / 15;
        addBoxMeshPart(hallCedar, x - 0.28, x + 0.28, beamY + 0.8, beamY + 1.4, rowZ[space]! + (space ? 0.02 : -0.4), rowZ[space + 1]! + (space < 2 ? -0.02 : 0.4), cedarTile);
      }
      addBoxMeshPart(hallCedar, ...reach, beamY + 1.4, beamY + 1.7, z0 + wall, z1 - 0.5, cedarTile);
      // The back wall, the two end walls, and the wall of the upper floor over the open side.
      addBoxMeshPart(hallStone, x0, x1, floor, top, z0, z0 + wall, stoneTile);
      for (const [a, b] of [[x0, x0 + wall], [x1 - wall, x1]] as const) addBoxMeshPart(hallStone, a, b, floor, top, z0 + wall, z1, stoneTile);
      addBoxMeshPart(hallStone, ...reach, beamY + 0.8, top, z1 - 0.9, z1, stoneTile);
      for (let i = 0; i < 9; i++) {
        const x = x0 + 5.6 + i * 4.6;
        addBoxMeshPart(hallCedar, x - 0.7, x + 0.7, beamY + 1.6, beamY + 3.0, z1 - 0.2, z1 + 0.05, cedarTile);
      }
      for (const [a, b] of [[x0 - 0.05, x0 + wall + 0.05], [x1 - wall - 0.05, x1 + 0.05]] as const) {
        for (const y of [2.6, 6, 9.4]) for (let i = 0; i < 4; i++) {
          const z = z0 + 4.2 + i * 5.2;
          addBoxMeshPart(hallCedar, a, b, floor + y, floor + y + 1.5, z - 0.75, z + 0.75, cedarTile);
          // Reconstructed stone window rails after the royal estates at
          // Ramat Rachel and Armon HaNatziv. No such rails on the Mikdash.
          const xFace = a < cx ? a : b;
          for (const h of [0, 0.58]) addBoxMeshPart(royalStonework, xFace - 0.17, xFace + 0.17, floor + y + h, floor + y + h + 0.1, z - 0.88, z + 0.88, stoneTile);
          for (const dz of [-0.62, -0.31, 0, 0.31, 0.62]) {
            for (const [lo, hi, r] of [[0.1, 0.2, 0.105], [0.2, 0.48, 0.06], [0.48, 0.58, 0.105]] as const) {
              addBoxMeshPart(royalStonework, xFace - r, xFace + r, floor + y + lo, floor + y + hi, z + dz - r, z + dz + r, stoneTile);
            }
          }
        }
      }
      // A flat roof with the railing of Devarim 22:8.
      addBoxMeshPart(hallRoof, x0 + 0.4, x1 - 0.4, top - 0.3, top, z0 + 0.4, z1 - 0.4, PACKED_EARTH_TILE_METERS);
      for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.6], [x0, x1, z1 - 0.6, z1], [x0, x0 + 0.6, z0 + 0.6, z1 - 0.6], [x1 - 0.6, x1, z0 + 0.6, z1 - 0.6]] as const) {
        addBoxMeshPart(hallStone, a, b, top, top + 1, c, d, stoneTile);
      }
      register(parent, makeMergedMesh('rishon-royal-masonry', royalStonework, mats.limestone, 'armon_hanatziv_proto_aeolic'));
      register(parent, makeMergedMesh('rishon-yaar-halevanon-stone', hallStone, mats.limestone, 'rishon_beis_yaar_halevanon'));
      register(parent, makeMergedMesh('rishon-yaar-halevanon-cedar', hallCedar, mats.cedar, 'rishon_beis_yaar_halevanon'));
      register(parent, makeMergedMesh('rishon-yaar-halevanon-roof', hallRoof, mats.earthRoof, 'rishon_beis_yaar_halevanon'));
    };

    // Four-chambered Solomonic Ophel Gatehouse on the axis of the South Staircase, where the hill comes up over the lower stairs.
    // Its level, its towers and the road through it are surveyed in `engine/ophelGate.ts`, for the walker and the pilgrims too.
    const way = ophelWay();
    const { pad, tower, pier, lintel } = OPHEL_GATE;
    const gateY = way.floor;
    const gFoot = footprintTerrainMin(-tower.x[1], tower.x[1], pad.z[0], pad.z[1]) - 12;
    addBoxMeshPart(pave, -pad.half, pad.half, gFoot, gateY, pad.z[0], pad.z[1], paveTile);
    addRoadStrip(pave, stone, way.steps, paveTile, stoneTile, 0, 3);
    for (const s of [-1, 1] as const) {
      // Twin monumental flanking gate towers + projecting gateway jambs creating four internal chambers
      const tx0 = s < 0 ? -tower.x[1] : tower.x[0];
      const tx1 = s < 0 ? -tower.x[0] : tower.x[1];
      addBoxMeshPart(stone, tx0, tx1, gFoot, gateY + tower.top, tower.z[0], tower.z[1], stoneTile);
      addFlatEarthRoof(tx0, tx1, tower.z[0], tower.z[1], gateY + tower.top, 1.0, 0.85, true);
      for (const pz of pier.z) {
        const px0 = s < 0 ? -tower.x[0] : pier.x;
        const px1 = s < 0 ? -pier.x : tower.x[0];
        addBoxMeshPart(stone, px0, px1, gFoot, gateY + pier.top, pz - pier.half, pz + pier.half, stoneTile);
      }
    }
    // Lintel architrave & Cedar upper gallery spanning across the central passage
    addBoxMeshPart(cedar, -lintel.half, lintel.half, gateY + lintel.y[0], gateY + lintel.y[1], lintel.z[0], lintel.z[1], cedarTile);
    addBoxMeshPart(stone, -lintel.half, lintel.half, gateY + lintel.y[1], gateY + tower.top, lintel.z[0], lintel.z[1], stoneTile);
    addFlatEarthRoof(-tower.x[0], tower.x[0], lintel.z[0], lintel.z[1], gateY + tower.top, 0.9, 0.85, false);

    // Solomonic Ophel Fortification Wall flanking west & east of gate and enclosing Ir David ridge (without western/northern quarters!)
    addWallSegment(stone, -54, 222, -19, 222, 3.4, 11.5, stoneTile, 35);
    addWallSegment(stone, 19, 222, 92, 222, 3.4, 11.5, stoneTile, 35);
    addWallSegment(stone, -54, 136, -54, 222, 3.2, 10.5, stoneTile, 50);
    addWallSegment(stone, 92, 136, 92, 222, 3.2, 10.5, stoneTile, 50);
    addWallSegment(stone, 92, 222, 92, 268, 3.0, 9.5, stoneTile, 60);
    // Down the slope from the Ophel, past the end of the moat, to Ir David. Short pieces follow the steep ground.
    addWallSegment(stone, 92, 268, 125, 350, 3.0, 9.0, stoneTile, 0, 16, 9);
    addWallSegment(stone, 58.5, 359.0, 125, 350, 3.0, 9.0, stoneTile, 72);
    // Along the eastern slope, under the Stepped Stone Structure and past the back of the Spring Tower to the south.
    ([[125, 350], [92, 402], [58, 440], [39, 476], [35, 512], [33, 552], [33, 600], [30, 661.4]] as const).forEach(([bx, bz], i, line) => {
      // The tunnel passes under the tower at (33, 552), so the foot there stays in the rock over its vault.
      if (i) addWallSegment(stone, line[i - 1]![0], line[i - 1]![1], bx, bz, 3.0, 8.5, stoneTile, i % 2 ? 72 : 0, bz === 552 || bz === 600 ? 5 : 12, 12);
    });
    // The southern curtain crosses the tunnel. Key the foot into rock above its crown.
    addWallSegment(stone, 30, 661.4, -48, 680, 2.8, 8.0, stoneTile, 75, 4, 16);
    addWallSegment(stone, -48, 680, -64, 480, 2.8, 8.5, stoneTile, 80);
    // Split western Solomonic city wall cleanly at the Givati defensive moat rims with twin flanking corner bastions
    // and an SE moat corner bastion, all anchored deeply below the carved moat floor.
    addWallSegment(stone, -64, 480, -59.5, 360.5, 3.0, 9.5, stoneTile, 75);
    addWallSegment(stone, -58.5, 323.5, -54, 222, 3.0, 9.5, stoneTile, 75);
    for (const [bx, bz] of [[-58.5, 323.5], [-59.5, 360.5], [58.5, 359.0]] as const) {
      const bGround = terrainHeightAt(bx, bz);
      const bFoot = footprintTerrainMin(bx - 4, bx + 4, bz - 4, bz + 4) - 20;
      addBoxMeshPart(stone, bx - 3.6, bx + 3.6, bFoot, bGround + 11.2, bz - 3.6, bz + 3.6, stoneTile);
      addFlatEarthRoof(bx - 3.6, bx + 3.6, bz - 3.6, bz + 3.6, bGround + 11.2, 0.9, 0.75, true);
    }
    // Full-height Solomonic western blocking curtain wall (matching the 9.5 m west wall) sealing the 32 m moat mouth
    // from the Tyropoeon flank with outer battlements, inner sentry wall-walk, and a grated stormwater drainage sluice.
    {
      const wNorthY = terrainHeightAt(-58.5, 325.5);
      const wSouthY = terrainHeightAt(-59.5, 358.5);
      const wFloor = wSouthY - FIRST_TEMPLE_MOAT_DEPTH_M;
      const wBot = wFloor - 7.2;
      const sluiceZ0 = 340.5;
      const sluiceZ1 = 343.5;
      const sluiceTop = wFloor + 2.9;
      const segs = 4;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const zA = 326 + t0 * 32;
        const zB = 326 + t1 * 32;
        const xMid = -58.5 - (t0 + t1) * 0.5;
        const top = THREE.MathUtils.lerp(wNorthY + 8.8, wSouthY + 8.8, (t0 + t1) * 0.5);
        // Solid wall above sluice, split cleanly around z ∈ [340.5, 343.5] below sluice lintel.
        if (zB <= sluiceZ0 || zA >= sluiceZ1) {
          addBoxMeshPart(stone, xMid - 1.5, xMid + 1.5, wBot, top, zA - 0.1, zB + 0.1, stoneTile);
          addBoxMeshPart(stone, xMid - 2.6, xMid - 1.4, wBot, wSouthY - 1.5, zA - 0.1, zB + 0.1, stoneTile);
        } else {
          if (zA < sluiceZ0) {
            addBoxMeshPart(stone, xMid - 1.5, xMid + 1.5, wBot, top, zA - 0.1, sluiceZ0, stoneTile);
            addBoxMeshPart(stone, xMid - 2.6, xMid - 1.4, wBot, wSouthY - 1.5, zA - 0.1, sluiceZ0, stoneTile);
          }
          if (zB > sluiceZ1) {
            addBoxMeshPart(stone, xMid - 1.5, xMid + 1.5, wBot, top, sluiceZ1, zB + 0.1, stoneTile);
            addBoxMeshPart(stone, xMid - 2.6, xMid - 1.4, wBot, wSouthY - 1.5, sluiceZ1, zB + 0.1, stoneTile);
          }
          // Overhead lintel + solid curtain wall continuing above the drainage sluice.
          addBoxMeshPart(stone, xMid - 1.5, xMid + 1.5, sluiceTop, top, sluiceZ0 - 0.05, sluiceZ1 + 0.05, stoneTile);
          addBoxMeshPart(stone, xMid - 2.6, xMid - 1.4, sluiceTop + 0.5, wSouthY - 1.5, sluiceZ0 - 0.05, sluiceZ1 + 0.05, stoneTile);
        }
        // Outer coped battlement parapet (+0.85 m) & inner east sentry wall-walk ledge (1.1 m wide).
        addBoxMeshPart(stone, xMid - 1.5, xMid - 0.85, top, top + 0.85, zA - 0.1, zB + 0.1, stoneTile);
        addBoxMeshPart(stone, xMid - 1.6, xMid - 0.75, top + 0.85, top + 1.0, zA - 0.1, zB + 0.1, stoneTile);
        addBoxMeshPart(stone, xMid + 1.4, xMid + 2.5, top - 1.3, top - 0.9, zA - 0.1, zB + 0.1, stoneTile);
      }
      // Sluice jambs, thick lintel slab, recessed sill & vertical stone grate bars at z ∈ [340.5, 343.5].
      const sx = -58.5 - 0.5;
      addBoxMeshPart(stone, sx - 2.65, sx + 1.6, sluiceTop, sluiceTop + 0.55, sluiceZ0 - 0.45, sluiceZ1 + 0.45, stoneTile);
      addBoxMeshPart(stone, sx - 2.65, sx + 1.6, wBot, sluiceTop, sluiceZ0 - 0.45, sluiceZ0, stoneTile);
      addBoxMeshPart(stone, sx - 2.65, sx + 1.6, wBot, sluiceTop, sluiceZ1, sluiceZ1 + 0.45, stoneTile);
      const gratePool: THREE.BufferGeometry[] = [];
      addBoxMeshPart(gratePool, sx - 2.5, sx + 1.5, wBot, wFloor + 0.15, sluiceZ0, sluiceZ1, stoneTile);
      for (let g = 0; g < 3; g++) {
        const gz = sluiceZ0 + 0.65 + g * 0.85;
        addBoxMeshPart(stone, sx - 1.35, sx - 1.0, wFloor + 0.15, sluiceTop, gz - 0.1, gz + 0.1, stoneTile);
      }
      register(rishonOphel, makeMergedMesh('ir-david-rishon-sluice-floor', gratePool, mats.poolFloor, 'ir_david'));
    }

    // Ophel Saddle Royal Administrative Quarter & Storehouses flanking the open central promenade (z = 252..310).
    // Roofs stay strictly below the Four-Chambered Gatehouse (-20.4 m) and Royal Palace (-12.5 m).
    const addOphelComplex = (
      x0: number, x1: number, z0: number, z1: number, hallH: number, courtSide: 'east' | 'west' | 'south',
    ): void => {
      let maxG = -Infinity;
      let minG = Infinity;
      for (let ix = 0; ix <= 3; ix++) {
        for (let iz = 0; iz <= 2; iz++) {
          const gy = terrainHeightAt(x0 + ((x1 - x0) * ix) / 3, z0 + ((z1 - z0) * iz) / 2);
          maxG = Math.max(maxG, gy);
          minG = Math.min(minG, gy);
        }
      }
      const terraceY = maxG + 0.45;
      const foot = minG - 10;
      addBoxMeshPart(stone, x0, x1, foot, terraceY - 0.2, z0, z1, stoneTile);
      addBoxMeshPart(pave, x0 + 0.5, x1 - 0.5, terraceY - 0.2, terraceY, z0 + 0.5, z1 - 0.5, paveTile);
      // Partition footprint into a flat-roofed administrative hall and an open paved courtyard.
      const hx0 = courtSide === 'east' ? x0 + 0.6 : courtSide === 'west' ? x0 + (x1 - x0) * 0.38 : x0 + 0.6;
      const hx1 = courtSide === 'east' ? x0 + (x1 - x0) * 0.62 : x1 - 0.6;
      const hz0 = z0 + 0.6;
      const hz1 = courtSide === 'south' ? z0 + (z1 - z0) * 0.62 : z1 - 0.6;
      addBoxMeshPart(stone, hx0, hx1, terraceY, terraceY + hallH, hz0, hz1, stoneTile);
      addBoxMeshPart(cedar, hx0 - 0.2, hx1 + 0.2, terraceY + hallH, terraceY + hallH + 0.45, hz0 - 0.2, hz1 + 0.2, cedarTile);
      addFlatEarthRoof(hx0 + 0.05, hx1 - 0.05, hz0 + 0.05, hz1 - 0.05, terraceY + hallH + 0.45, 0.72, 0.58, true);
      // Low courtyard boundary wall + cedar veranda columns overlooking the paved court.
      const px = courtSide === 'east' ? hx1 + 1.8 : courtSide === 'west' ? hx0 - 1.8 : (hx0 + hx1) * 0.5;
      if (courtSide !== 'south') {
        for (let cz = hz0 + 2.2; cz <= hz1 - 2.0; cz += 4.8) {
          addBoxMeshPart(cedar, px - 0.24, px + 0.24, terraceY, terraceY + hallH * 0.62, cz - 0.24, cz + 0.24, cedarTile);
        }
        const cx0 = courtSide === 'east' ? hx1 : x0 + 0.6;
        const cx1 = courtSide === 'east' ? x1 - 0.6 : hx0;
        addBoxMeshPart(stone, cx0, cx1, terraceY, terraceY + 1.35, z0 + 0.5, z0 + 1.15, stoneTile);
        addBoxMeshPart(stone, cx0, cx1, terraceY, terraceY + 1.35, z1 - 1.15, z1 - 0.5, stoneTile);
      } else {
        for (let cx = hx0 + 3.0; cx <= hx1 - 2.5; cx += 6.0) {
          addBoxMeshPart(cedar, cx - 0.24, cx + 0.24, terraceY, terraceY + hallH * 0.62, hz1 + 1.35, hz1 + 1.83, cedarTile);
        }
        addBoxMeshPart(stone, x0 + 0.5, x0 + 1.15, terraceY, terraceY + 1.35, hz1, z1 - 0.5, stoneTile);
        addBoxMeshPart(stone, x1 - 1.15, x1 - 0.5, terraceY, terraceY + 1.35, hz1, z1 - 0.5, stoneTile);
      }
    };
    const storehouseConfigs = [
      [4.2, 'east'],  // Upper West Ophel Royal Storehouses
      [4.8, 'east'],  // Lower West Ophel Guard & Admin Courtyard
      [5.2, 'south'], // Upper East Ophel Chancery Courtyard
      [5.0, 'west'],  // Lower East Ophel Royal Treasury Wing
    ] as const;
    RISHON_STOREHOUSES.forEach(([x0, x1, z0, z1], idx) => {
      const [hallH, courtSide] = storehouseConfigs[idx]!;
      addOphelComplex(x0, x1, z0, z1, hallH, courtSide);
    });

    // The Stepped Stone Structure, in Area G on the eastern crest of Ir David (31.7738° N, 35.2360° E): a mantle of stone courses
    // over the slope, about 18 m high. The House of Ahiel and the House of the Bullae were built later on terraces cut into it.
    // It is one find, so nothing else in the city is built or named after it.
    {
      const agStone: THREE.BufferGeometry[] = [];
      const agRoof: THREE.BufferGeometry[] = [];
      const agCedar: THREE.BufferGeometry[] = [];
      const agPave: THREE.BufferGeometry[] = [];
      const box = (parts: THREE.BufferGeometry[], tile: readonly [number, number]) =>
        (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => addBoxMeshPart(parts, x0, x1, y0, y1, z0, z1, tile);
      const [agS, agC] = [box(agStone, stoneTile), box(agCedar, cedarTile)];
      const addAgRoof = (x0: number, x1: number, z0: number, z1: number, y0: number): void => {
        const pt = 0.52, ph = 0.65;
        addBoxMeshPart(agRoof, x0 + pt * 0.4, x1 - pt * 0.4, y0 + 0.01, y0 + 0.26, z0 + pt * 0.4, z1 - pt * 0.4, PACKED_EARTH_TILE_METERS);
        agS(x0, x1, y0, y0 + ph, z0, z0 + pt);
        agS(x0, x1, y0, y0 + ph, z1 - pt, z1);
        agS(x0, x0 + pt, y0, y0 + ph, z0 + pt, z1 - pt);
        agS(x1 - pt, x1, y0, y0 + ph, z0 + pt, z1 - pt);
      };
      const [north, south, crest, courses, run] = [457, 499, -4.4, 26, 1.42];
      const head = Math.max(...[460, 470, 478, 486, 496].map((z) => terrainHeightAt(crest + 3, z))) + 2.4;
      const toe = terrainHeightAt(crest + courses * run, 478) + 0.8;
      // The first courses are nearly level, like the crest. Then the mantle falls evenly to the wall of the city.
      const topOf = (i: number) => THREE.MathUtils.lerp(head, toe, Math.max(0, i - 3) / (courses - 4));
      const footOf = (x0: number, x1: number, z0: number, z1: number) => footprintTerrainMin(x0, x1, z0, z1) - 9;
      /** Courses `from` to `to` of the mantle between two lines. */
      const mantle = (from: number, to: number, z0: number, z1: number) => {
        for (let i = from; i < to; i++) {
          const x0 = crest + i * run;
          agS(x0, x0 + run, footOf(x0, x0 + run, z0, z1), topOf(i), z0, z1);
        }
      };
      mantle(0, courses, 470, 486);
      /**
       * On each side of the open mantle a terrace is cut into it for one house, where the slope begins. The back of the house
       * stands in the slope, and its floor is level with the ground in front of that. Returns the west side and the floor.
       */
      const terrace = (from: number, z0: number, z1: number): readonly [number, number] => {
        const [x0, x1] = [crest + from * run, crest + (from + 9) * run];
        const y = Math.max(...[0, 0.5, 1].flatMap((f) => [z0, (z0 + z1) / 2, z1].map((z) => gradedTerrainHeightAt(x0 + 3.7 + f * (x1 - x0 - 3.7), z)))) + 0.12;
        mantle(0, from, z0, z1);
        agS(x0, x1, footOf(x0, x1, z0, z1), y - 0.18, z0, z1);
        addBoxMeshPart(agPave, x0, x1 - 0.6, y - 0.18, y, z0 + 0.6, z1 - 0.6, paveTile);
        agS(x1 - 0.6, x1, y - 0.18, y + 0.9, z0, z1);
        mantle(from + 9, courses, z0, z1);
        return [x0, y];
      };
      // The House of Ahiel, a four-room house of the days of Bayis Rishon: a room across the back, a room on each side, and a
      // court with four pillars that hold the roof.
      {
        const [x, y] = terrace(9, north, 470);
        const [ax0, ax1, az0, az1] = [x + 0.6, x + 11.4, 458.2, 468.8];
        agS(ax0, ax0 + 2.8, y - 0.1, y + 4.4, az0, az1);
        agS(ax0 + 2.8, ax1, y - 0.1, y + 3.9, az0, az0 + 2.9);
        agS(ax0 + 2.8, ax1, y - 0.1, y + 3.9, az1 - 2.9, az1);
        for (const px of [ax0 + 5.4, ax0 + 8.8]) for (const pz of [az0 + 3.9, az1 - 3.9]) {
          agS(px - 0.32, px + 0.32, y - 0.1, y + 3.9, pz - 0.32, pz + 0.32);
        }
        agC(ax0 + 2.8, ax1 + 0.1, y + 3.9, y + 4.4, az0 - 0.1, az1 + 0.1);
        addAgRoof(ax0, ax1, az0, az1, y + 4.4);
      }
      // The House of the Bullae, over the Kidron and the Gichon.
      {
        const [x, y] = terrace(6, 486, south);
        const [ax0, ax1, bz0, bz1] = [x + 0.6, x + 11.4, 487.4, 497.6];
        agS(ax0, ax1, y - 0.1, y + 4.2, bz0, bz1);
        agC(ax0 - 0.2, ax1 + 0.2, y + 4.2, y + 4.65, bz0 - 0.2, bz1 + 0.2);
        addAgRoof(ax0, ax1, bz0, bz1, y + 4.65);
      }

      register(rishonOphel, makeMergedMesh('ir-david-rishon-area-g-stone', agStone, mats.limestone, 'area_g_house_of_bullae'));
      register(rishonOphel, makeMergedMesh('ir-david-rishon-area-g-roof', agRoof, mats.earthRoof, 'area_g_house_of_bullae'));
      register(rishonOphel, makeMergedMesh('ir-david-rishon-area-g-cedar', agCedar, mats.cedar, 'area_g_house_of_bullae'));
      register(rishonOphel, makeMergedMesh('ir-david-rishon-area-g-pave', agPave, mats.pave, 'area_g_house_of_bullae'));
    }

    // Beis HaMelech (reconstruction), south-east of the Mount. It stands for the verses (I Melachim 7:1-12), not for a find.
    // Its floor stands clear of the ground, which rises to y = -22.04 under the south-west corner of the court.
    const sofar = [stone.length, pave.length, cedar.length, roof.length] as const;
    const palY = -21.9;
    const palFoot = footprintTerrainMin(22, 82, 178, 268) - 12;
    addBoxMeshPart(stone, 22, 82, palFoot, palY - 0.2, 178, 268, stoneTile);
    addBoxMeshPart(pave, 23, 81, palY - 0.3, palY, 178.8, 217.2, paveTile);
    addBoxMeshPart(stone, 26, 78, palY - 0.2, palY + 12.2, 226, 266, stoneTile);
    // The king's own house (I Melachim 7:8), under a roof of cedar.
    addBoxMeshPart(cedar, 25, 79, palY + 12.2, palY + 13.0, 225, 267, cedarTile);
    addFlatEarthRoof(25.2, 78.8, 225.2, 266.8, palY + 13.0, 1.0, 1.0, true);
    ([[stone, mats.limestone, 'stone'], [pave, mats.pave, 'pave'], [cedar, mats.cedar, 'cedar'], [roof, mats.earthRoof, 'roof']] as const)
      .forEach(([parts, material, part], i) => {
        register(rishonOphel, makeMergedMesh(`beis-hamelech-reconstruction-${part}`, parts.splice(sofar[i]!), material, 'rishon_beis_yaar_halevanon'));
      });
    buildYaarHaLevanon(rishonOphel, 52, 193, palY);

    // Broad First-Temple Ophel promenade connecting the South Staircase through the Four-Chambered Gate,
    // crossing the sunken Givati moat via the Iron Age guarded cedar-timber trestle bridge, and descending
    // flush into the north coping terrace of the terraced Shiloach reservoir.
    addRoadStrip(pave, stone, way.north, paveTile, stoneTile, 0.55, 14);
    addRoadStrip(pave, stone, way.south, paveTile, stoneTile, 0.55, 14);

    register(rishonOphel, makeMergedMesh('ir-david-rishon-stone', stone, mats.limestone, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-earth-roof', roof, mats.earthRoof, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-cedar', cedar, mats.cedar, 'ir_david'));
    register(rishonOphel, makeMergedMesh('ir-david-rishon-pave', pave, mats.pave, 'ir_david'));

    // Solomonic Ophel Tower B & 70 m eastern fortification wall marker (E. Mazar excavations)
    const ophelGateGeo: THREE.BufferGeometry[] = [];
    const tbGround = terrainHeightAt(78, 224);
    const tbFoot = footprintTerrainMin(68, 88, 212, 232) - 10;
    addBoxMeshPart(ophelGateGeo, 68, 88, tbFoot, tbGround + 13.5, 212, 232, stoneTile);
    addWallSegment(ophelGateGeo, 19, 220, 88, 220, 3.6, 10.8, stoneTile, 24);
    register(rishonOphel, makeMergedMesh('ir-david-solomonic-tower-b', ophelGateGeo, mats.limestone, 'ophel_solomonic_wall_gatehouse'));

    // The Spring Tower over the Gihon, 16 × 16 m of very large stones (Reich & Shukron), and Channel II. It stands on the west
    // side of the pool, over the mouth of the tunnel, and its back is cut into the slope.
    const gihonGeo: THREE.BufferGeometry[] = [];
    const gihonWaterGeo: THREE.BufferGeometry[] = [];
    {
      const [x0, x1, z0, z1] = [GIHON.x - 15.85, GIHON.x + 0.15, GIHON.z - 8, GIHON.z + 8];
      const foot = GIHON.bed - 6;
      const top = GIHON.bed + 15.5;
      // Two halves with the passage of the tunnel between them, and the rest of the tower over its vault.
      const [passage, over] = [0.76, GIHON.bed + 6.6];
      addBoxMeshPart(gihonGeo, x0, x1, foot, over, z0, GIHON.z - passage, stoneTile);
      addBoxMeshPart(gihonGeo, x0, x1, foot, over, GIHON.z + passage, z1, stoneTile);
      addBoxMeshPart(gihonGeo, x0, x1, over, top, z0, z1, stoneTile);
      // Three courses at the foot stand out, each less than the one under it. The side to the pool is plumb.
      for (let i = 0; i < 3; i++) {
        const out = 0.9 - i * 0.3;
        const h = GIHON.bed + 1.4 + i * 1.3;
        addBoxMeshPart(gihonGeo, x0, x1 - 0.2, foot, h, z0 - out, z0, stoneTile);
        addBoxMeshPart(gihonGeo, x0, x1 - 0.2, foot, h, z1, z1 + out, stoneTile);
      }
      // A breastwork round the roof.
      for (const [a, b, c, d] of [[x0, x1, z0, z0 + 1.1], [x0, x1, z1 - 1.1, z1], [x0, x0 + 1.1, z0 + 1.1, z1 - 1.1], [x1 - 1.1, x1, z0 + 1.1, z1 - 1.1]] as const) {
        addBoxMeshPart(gihonGeo, a, b, top, top + 1.3, c, d, stoneTile);
      }
    }
    // Channel II leaves the tower on its south side and follows the foot of the slope towards the Shiloach. It falls 1 cm in
    // each metre, so its line is that of the ground at that height.
    {
      const length = 11;
      const level = (i: number) => GIHON.bed + 4.4 - i * length * 0.01;
      const line = Array.from({ length: 15 }, (_, i) => {
        const z = GIHON.z + 7.6 + i * length;
        let [west, east] = [16, 62];
        for (let k = 0; k < 24; k++) {
          const x = (west + east) / 2;
          if (terrainHeightAt(x, z) > level(i)) west = x; else east = x;
        }
        return [west, z] as const;
      });
      for (let i = 0; i < line.length - 1; i++) {
        const [[ax, az], [bx, bz]] = [line[i]!, line[i + 1]!];
        const [x, z, half] = [(ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 0.12];
        const yaw = Math.atan2(az - bz, bx - ax);
        const y = level(i);
        // The bed of the channel with a kerb on each side, and the water between them.
        addBoxMeshPart(gihonGeo, x - half, x + half, y - 4.5, y - 0.35, z - 1.7, z + 1.7, stoneTile, yaw);
        for (const side of [-1, 1]) {
          const [kx, kz] = [x + side * 1.4 * Math.sin(yaw), z + side * 1.4 * Math.cos(yaw)];
          addBoxMeshPart(gihonGeo, kx - half, kx + half, y - 0.35, y + 0.65, kz - 0.3, kz + 0.3, stoneTile, yaw);
        }
        addBoxMeshPart(gihonWaterGeo, x - half, x + half, y - 0.35, y + 0.1, z - 1.1, z + 1.1, paveTile, yaw);
      }
    }
    register(rishonOphel, makeMergedMesh('ir-david-gihon-spring-tower', gihonGeo, mats.limestone, 'gihon_spring_tower_channel_ii'));
    register(rishonOphel, makeMergedMesh('ir-david-gihon-channel-ii-water', gihonWaterGeo, mats.water, 'gihon_spring_tower_channel_ii', true));

    // Warren's Shaft: a natural opening in the rock, 12.3 m deep, beside the first bend of the tunnel, and the stepped passage of
    // about 45 m that leads down to its top from the slope inside the wall. All of it lies under the ground, seen from below or in
    // a section. The passage is drawn in the rock of the model, so its line and its steps only follow the real ones in length.
    {
      const shaft: THREE.BufferGeometry[] = [];
      const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => addBoxMeshPart(shaft, x0, x1, y0, y1, z0, z1, stoneTile);
      // Its middle, 30 m west of the spring, half its width, and the heights of its foot and its top.
      const [x, z, half, bottom, top] = [22, 557.6, 0.95, GIHON.bed + 0.2, GIHON.bed + 12.5];
      const wall = 0.3;
      box(x - half - wall, x - half, bottom, top, z - half - wall, z + half + wall);
      box(x + half, x + half + wall, bottom, top + 2.5, z - half - wall, z + half + wall);
      box(x - half, x + half, bottom, top, z - half - wall, z - half);
      box(x - half, x + half, bottom, top, z + half, z + half + wall);
      // The short feeder from the tunnel to the foot of the shaft is not drawn, because it would open into the walk.
      const [entryX, entryZ] = [1.5, 533];
      const entryY = terrainHeightAt(entryX - 3.2, entryZ - 3) + 0.15;
      // First south along the slope, then round a level landing and east to the edge of the shaft, in 64 equal drops.
      const [w, high] = [0.85, 2.4];
      const legs = [z - w - entryZ, x - half - wall - w - entryX] as const;
      const steps = 64;
      const turn = Math.round((steps - 1) * legs[0] / (legs[0] + legs[1]));
      const level = (step: number) => THREE.MathUtils.lerp(entryY, top, (step + 1) / steps);
      // From `a` to `b` metres along a leg, and from `left` to `right` across it.
      const lay = (leg: 0 | 1, a: number, b: number, y0: number, y1: number, left: number, right: number) => (leg
        ? box(entryX + w + a, entryX + w + b, y0, y1, z + left, z + right)
        : box(entryX + left, entryX + right, y0, y1, entryZ + a, entryZ + b));
      for (const [leg, first, count] of [[0, 0, turn], [1, turn + 1, steps - turn - 1]] as const) {
        const run = legs[leg] / count;
        for (let i = 0; i < count; i++) {
          const y = level(first + i);
          lay(leg, i * run, (i + 1) * run, y - 0.9, y, -w, w);
          // The rock on both sides and over the head, in lengths of four steps.
          if (i % 4) continue;
          const next = Math.min(i + 4, count);
          const [y0, y1] = [level(first + next - 1) - 0.9, y + high];
          // The eastern side of the first leg already closes the corner.
          lay(leg, i * run + (leg && !i ? wall : 0), next * run, y0, y1, -w - wall, -w);
          lay(leg, i * run, next * run, y0, y1, w, w + wall);
          if (leg || i > 7) lay(leg, i * run, next * run, y1 - wall, y1, -w, w);
        }
      }
      const landing = level(turn);
      box(entryX - w, entryX + w, landing - 0.9, landing, z - w, z + w);
      box(entryX - w - wall, entryX - w, landing - 0.9, landing + high, z - w, z + w + wall);
      box(entryX - w, entryX + w, landing - 0.9, landing + high, z + w, z + w + wall);
      box(entryX - w, entryX + w, landing + high - wall, landing + high, z - w, z + w);
      register(rishonOphel, makeMergedMesh('ir-david-warrens-shaft', shaft, mats.limestone, 'warrens_shaft_gihon'));

      // The house over the head of the steps is an estimate. Its door looks west, to the street on the crest.
      const entrance = estimatedParts(rishonOphel, 'warrens_shaft_gihon');
      const house: THREE.BufferGeometry[] = [];
      const [hx0, hx1, hz0, hz1] = [entryX - 3.6, entryX + 2.6, entryZ - 3.2, entryZ + 5.2];
      const foot = footprintTerrainMin(hx0, hx1, hz0, hz1) - 2;
      const roofY = entryY + 3.1;
      const part = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => addBoxMeshPart(house, x0, x1, y0, y1, z0, z1, stoneTile);
      part(hx0 + 0.6, hx1 - 0.6, foot, entryY, hz0 + 0.6, entryZ);
      part(hx0 + 0.6, entryX - w - wall, foot, entryY, entryZ, hz1 - 0.6);
      part(entryX + w + wall, hx1 - 0.6, foot, entryY, entryZ, hz1 - 0.6);
      part(hx1 - 0.6, hx1, foot, roofY, hz0, hz1);
      part(hx0, hx1 - 0.6, foot, roofY, hz0, hz0 + 0.6);
      part(hx0, hx1 - 0.6, foot, roofY, hz1 - 0.6, hz1);
      part(hx0, hx0 + 0.6, foot, roofY, hz0 + 0.6, entryZ - 1.9);
      part(hx0, hx0 + 0.6, foot, roofY, entryZ - 0.7, hz1 - 0.6);
      part(hx0, hx0 + 0.6, foot, entryY, entryZ - 1.9, entryZ - 0.7);
      part(hx0, hx0 + 0.6, entryY + 2.1, roofY, entryZ - 1.9, entryZ - 0.7);
      part(hx0 - 0.15, hx1 + 0.15, roofY, roofY + 0.4, hz0 - 0.15, hz1 + 0.15);
      register(entrance, makeMergedMesh('ir-david-warrens-shaft-entrance-stone', house, mats.limestone));
    }
  });

  // 3. Nehemiah's Reduced Eastern-Crest Wall & Northern Tower (Bayis Sheni Ezra/Nechemyah ONLY)
  const setEzraOphel = lazyGroup('ir-david-ezra-ophel', (ezraOphel) => {
    const stone: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    // Hugs the narrow upper eastern crest down to the Fountain/Water Gate (Nechemyah 3:15-27)
    addWallSegment(stone, -44, 148, -44, 222, 2.5, 7.5, stoneTile, 65);
    addWallSegment(stone, -44, 222, -8, 222, 2.5, 7.5, stoneTile, 0);
    addWallSegment(stone, 8, 222, 86, 222, 2.5, 7.5, stoneTile, 40);
    addWallSegment(stone, 82, 148, 86, 222, 2.5, 7.5, stoneTile, 65);
    addWallSegment(stone, 86, 222, 90, 272, 2.4, 7.5, stoneTile, 55);
    addWallSegment(stone, 90, 272, 110, 350, 2.4, 7.4, stoneTile, 0, 16, 9);
    // Along the crest over the Kidron. The Northern Tower and the wall beside it stand between the second and the third stretch.
    addWallSegment(stone, 110, 350, 62, 408, 2.4, 7.2, stoneTile, 65);
    addWallSegment(stone, 62, 408, 17.5, 438, 2.4, 7.2, stoneTile, 0);
    addWallSegment(stone, 14, 470, 10, 552, 2.4, 7.0, stoneTile, 65);
    addWallSegment(stone, 10, 552, 21, 606, 2.4, 7.0, stoneTile, 0);
    addWallSegment(stone, 21, 606, 22, 646, 2.4, 7.0, stoneTile, 0);
    addWallSegment(stone, 22, 646, 4, 656, 2.4, 7.0, stoneTile, 0, 4);
    addWallSegment(stone, 4, 656, -40, 656, 2.4, 7.0, stoneTile, 55);
    addWallSegment(stone, -40, 656, -48, 460, 2.4, 7.2, stoneTile, 75);
    addWallSegment(stone, -48, 460, -44, 222, 2.4, 7.5, stoneTile, 75);
    // The Northern Tower on the crest of Area G, at the northern edge of the Stepped Stone Structure, and the wall that abuts
    // it: 30 m long and 5 m thick (E. Mazar, 2007–2008).
    const northernTower: THREE.BufferGeometry[] = [];
    {
      const [x0, x1, z0, z1] = [0, 12, 440, 452];
      const ground = terrainHeightAt(6, 446);
      const foot = footprintTerrainMin(x0, x1, z0, z1) - 8;
      const top = ground + 12.5;
      addBoxMeshPart(northernTower, x0 - 0.6, x1, foot, ground + 1.6, z0 - 0.6, z1 + 0.6, stoneTile);
      addBoxMeshPart(northernTower, x0, x1, foot, top, z0, z1, stoneTile);
      for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.9], [x0, x1, z1 - 0.9, z1], [x0, x0 + 0.9, z0 + 0.9, z1 - 0.9], [x1 - 0.9, x1, z0 + 0.9, z1 - 0.9]] as const) {
        addBoxMeshPart(northernTower, a, b, top, top + 1.2, c, d, stoneTile);
      }
      addWallSegment(northernTower, x1 + 2.45, z0 - 0.6, x1 + 2.45, z0 + 29.4, 5, 6.2, stoneTile, 0, 8, 7.5);
    }
    // Short courses keep the uphill edge clear of the terrain on the steep Ezra ridge.
    addRoadStrip(pave, stone, steppedRoad(EZRA_PROMENADE_PATH, 6.0, 2, 0.35, { 3: SHILOACH_FIRST_RIM_Y }),
      paveTile, stoneTile, 0.45, 12, roads.ezra);

    // Of this circuit only the Northern Tower and the wall beside it were dug up. The rest follows the verses.
    register(estimatedParts(ezraOphel, 'nehemiah_wall_northern_tower'), makeMergedMesh('ir-david-ezra-stone', stone, mats.limestone));
    register(ezraOphel, makeMergedMesh('ir-david-ezra-northern-tower', northernTower, mats.limestone, 'nehemiah_wall_northern_tower'));
    register(ezraOphel, makeMergedMesh('ir-david-ezra-pave', pave, mats.pave, 'nehemiah_wall_northern_tower'));

    // Seleucid Acra fortress bastion & sloped stone glacis at western flank of City of David ([-136, 370] m)
    const acraGeo: THREE.BufferGeometry[] = [];
    const acraG = terrainHeightAt(-136, 370);
    const acraFoot = footprintTerrainMin(-156, -116, 350, 390) - 12;
    addBoxMeshPart(acraGeo, -152, -120, acraFoot, acraG + 14.0, 354, 386, stoneTile);
    // Twin projecting corner towers & sloped outer glacis apron
    for (const [tx, tz] of [[-154, 352], [-118, 352], [-154, 388], [-118, 388]] as const) {
      addBoxMeshPart(acraGeo, tx - 4.2, tx + 4.2, acraFoot, acraG + 17.5, tz - 4.2, tz + 4.2, stoneTile);
    }
    addBoxMeshPart(acraGeo, -158, -114, acraFoot, acraG + 4.8, 348, 392, stoneTile);
    register(estimatedParts(ezraOphel, 'givati_seleucid_acra_chanukah'), makeMergedMesh('givati-seleucid-acra', acraGeo, mats.limestone));

    // Hasmonean Baris citadel NW of Mount + 80 m rock-cut NW aqueduct
    const barisGeo: THREE.BufferGeometry[] = [];
    const barisWGeo: THREE.BufferGeometry[] = [];
    const bG = terrainHeightAt(-172, -238);
    const bFoot = footprintTerrainMin(-215, -135, -268, -208) - 10;
    addBoxMeshPart(barisGeo, -208, -142, bFoot, bG + 14.5, -262, -214, stoneTile);
    for (const [bx, bz] of [[-208, -262], [-142, -262], [-208, -214], [-142, -214]] as const) {
      addBoxMeshPart(barisGeo, bx - 5.5, bx + 5.5, bFoot, bG + 20.5, bz - 5.5, bz + 5.5, stoneTile);
    }
    // 80 m NW Hasmonean aqueduct feeding into the Baris reservoir
    for (let i = 0; i < 8; i++) {
      const aqZ = -342 + i * 10;
      const aqY = terrainHeightAt(-175, aqZ) + 1.2;
      addBoxMeshPart(barisGeo, -177.2, -172.8, aqY - 5, aqY + 0.9, aqZ, aqZ + 10.2, stoneTile);
      addBoxMeshPart(barisWGeo, -176.2, -173.8, aqY + 0.4, aqY + 0.8, aqZ, aqZ + 10.2, paveTile);
    }
    register(ezraOphel, makeMergedMesh('hasmonean-baris-citadel', barisGeo, mats.limestone, 'hasmonean_mount_baris_aqueduct'));
    register(ezraOphel, makeMergedMesh('hasmonean-baris-aqueduct-water', barisWGeo, mats.water, 'hasmonean_mount_baris_aqueduct', true));

    // The First Wall of the Chashmonaim under the Kishle, beside the citadel (published December 2025)
    const kishleGeo: THREE.BufferGeometry[] = [];
    addWallSegment(kishleGeo, ...KISHLE_WALL[0], ...KISHLE_WALL[1], 4.4, 9.5, stoneTile, 18, 16, 8);
    register(ezraOphel, makeMergedMesh('kishle-hasmonean-first-wall', kishleGeo, mats.limestone, 'kishle_hasmonean_first_wall_2025'));
  });

  // 4. First Temple / Ezra Terraced Rock-Cut Shiloach Reservoir (bayis_rishon & bayis_sheni_ezra)
  const setShiloachFirst = lazyGroup('ir-david-shiloach-first', (shiloachFirst) => {
    const stone: THREE.BufferGeometry[] = [];
    const poolFloor: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];
    const x0 = -28, x1 = 2, z0 = 610, z1 = 642;
    const rimY = SHILOACH_FIRST_RIM_Y;
    const floorY = rimY - 1.25;
    const waterY = rimY - 0.55;
    const botY = -78.5;
    const rimW = 1.8;
    // Pale plaster basin floor, seated strictly above stride-2 polar terrain (-71.44 m). The water itself gives the deep teal-blue.
    addBoxMeshPart(stone, x0, x1, botY, floorY - 0.08, z0, z1, stoneTile);
    addBoxMeshPart(poolFloor, x0 + 0.05, x1 - 0.05, floorY - 0.08, floorY, z0 + 0.05, z1 - 0.05, stoneTile);
    // Low dressed perimeter coping rim (+1.6 m uphill, +3.8 m downhill), leaving an open spring-inlet mouth on the east wall.
    for (const s of [-1, 1] as const) {
      addBoxMeshPart(stone, x0 - rimW, x1 + rimW, botY, rimY, s < 0 ? z0 - rimW : z1, s < 0 ? z0 : z1 + rimW, stoneTile);
      if (s < 0) {
        addBoxMeshPart(stone, x0 - rimW, x0, botY, rimY, z0, z1, stoneTile);
      } else {
        addBoxMeshPart(stone, x1, x1 + rimW, botY, rimY, z0, 623.6, stoneTile);
        addBoxMeshPart(stone, x1, x1 + rimW, botY, rimY, 627.4, z1, stoneTile);
        addBoxMeshPart(stone, x1, x1 + rimW, rimY - 0.15, rimY, 623.6, 627.4, stoneTile);
      }
    }
    // Stepped lower exterior retaining skirt on downhill south, west & east faces blending into the hillside.
    const skirtW = rimW + 1.2;
    const skirtTop = rimY - 1.4;
    addBoxMeshPart(stone, x0 - skirtW, x1 + skirtW, botY, skirtTop, z1, z1 + skirtW, stoneTile);
    addBoxMeshPart(stone, x0 - skirtW, x0 - rimW, botY, skirtTop, z0, z1, stoneTile);
    addBoxMeshPart(stone, x1 + rimW, x1 + skirtW, botY, skirtTop, z0, z1, stoneTile);
    // Four stepped stone entry benches descending inside the north end into the spring water.
    for (let st = 0; st < 4; st++) {
      addBoxMeshPart(
        stone,
        x0 + 0.05,
        x1 - 0.05,
        floorY,
        rimY - 0.25 - st * 0.25,
        z0 + st * 1.15,
        z0 + (st + 1) * 1.15,
        stoneTile,
      );
    }
    // North drawing landing apron & two low flanking limestone resting benches receiving the promenade flush.
    addBoxMeshPart(stone, -19, -7, botY, rimY - 0.05, 606.2, 608.4, stoneTile);
    addBoxMeshPart(stone, -19, -17.8, rimY - 0.05, rimY + 0.42, 606.4, 608.2, stoneTile);
    addBoxMeshPart(stone, -8.2, -7.0, rimY - 0.05, rimY + 0.42, 606.4, 608.2, stoneTile);
    // Eastern spring-inlet conduit hood & water runnel evoking Gihon / Nikbat HaShiloach entering the reservoir.
    addBoxMeshPart(stone, 3.6, 7.4, botY, rimY - 0.15, 622.5, 623.6, stoneTile);
    addBoxMeshPart(stone, 3.6, 7.4, botY, rimY - 0.15, 627.4, 628.5, stoneTile);
    addBoxMeshPart(stone, 3.6, 7.4, rimY - 0.15, rimY + 0.55, 622.5, 628.5, stoneTile);
    addBoxMeshPart(poolFloor, 2.0, 7.2, botY, floorY, 623.6, 627.4, stoneTile);
    addWaterPlanePart(water, 2.0, 6.8, waterY, 624.0, 627.0, paveTile);
    addWaterPlanePart(water, x0 + 0.08, x1 - 0.08, waterY, z0 + 0.08, z1 - 0.08, paveTile);
    register(shiloachFirst, makeMergedMesh('ir-david-shiloach-first-stone', stone, mats.limestone, 'ir_david'));
    register(shiloachFirst, makeMergedMesh('ir-david-shiloach-first-floor', poolFloor, mats.poolFloor, 'ir_david'));
    const ezraWaterMesh = makeMergedMesh('ir-david-shiloach-first-water', water, mats.basinWater, 'ir_david', true);
    if (ezraWaterMesh) ezraWaterMesh.renderOrder = 4;
    register(shiloachFirst, ezraWaterMesh);
  });

  // The lower catchment predates the monumental steps. In Rishon it
  // belongs to the dam builder. Keep its open north inlet in Ezra too.
  const setEzraCatchment = lazyGroup('ir-david-ezra-catchment', (basin) => {
    const stone: THREE.BufferGeometry[] = [], water: THREE.BufferGeometry[] = [];
    // 1 cm behind the last step of the outlet, so that the two faces do not lie in one plane.
    const north = OUTLETS.earlier.at(-1)!.end - 0.01;
    const side = (left: number, right: number, from: number, to: number) =>
      addBoxMeshPart(stone, left, right, SHILOACH_FOOT, SHILOACH.rim - 1.016, from, to, stoneTile);
    side(-112, -111.04, 842, 864);
    side(-58.96, -58, 842, 864);
    side(-111.04, SHILOACH_INLET.x - INLET_HALF, 842, north);
    side(SHILOACH_INLET.x + INLET_HALF, -58.96, 842, north);
    side(-112, -58, 864, 866);
    addWaterPlanePart(water, -111.04, -58.96, LOWER_BASIN_WATER, north, 864, paveTile);
    register(basin, makeMergedMesh('ezra-lower-basin', stone, mats.limestone, 'chizkiyahu_tunnel'));
    register(basin, makeMergedMesh('ezra-lower-water', water, mats.water, 'chizkiyahu_tunnel'));
  });

  // 5. Second-Temple / Modern Archaeological Monumental Stepped Shiloach Pool, Stepped Pilgrimage Road & Ophel Mikva'os
  const setShiloachHerodian = lazyGroup('ir-david-shiloach-herodian', (shiloachHerodian) => {
    const stone: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];

    // Three flights of five wide steps with two resting landings (Reich & Shukron 2004-2009).
    // Open-air monumental basin at true 1-to-1 scale, where it was dug.
    const { x0: px0, x1: px1, z0: pz0, z1: pz1, rim: rimY, water: waterY, floor: floorY } = SHILOACH_POOL;
    addBoxMeshPart(stone, px0 - 3, px1 + 3, SHILOACH_FOOT, floorY, pz0 - 3, pz1 + 3, stoneTile);
    // Leave the full waterway and both stone linings out of every course.
    const ring = (inset: number, run: number, y: number, parts: THREE.BufferGeometry[], tile: readonly [number, number]) => {
      for (const [x0, x1, z0, z1] of poolCourse(inset, run)) addBoxMeshPart(parts, x0, x1, floorY, y, z0, z1, tile);
    };
    ring(-3, 3 + COPING_INSIDE, rimY, pave, paveTile);
    let inset = COPING_INSIDE;
    for (const { y, run } of SHILOACH_STEPS) {
      ring(inset, run, y, shish, shishTile);
      inset += run;
    }
    addWaterPlanePart(water, px0 + inset, px1 - inset, waterY, pz0 + inset, pz1 - inset, paveTile);
    // The court between the mouth of the tunnel, the road and the pool. The tunnel brings the channel through it and the walk on
    // both sides of the channel (`buildChizkiyahuTunnel`). The court is an estimate: the ground there is not dug.
    {
      const court: THREE.BufferGeometry[] = [];
      for (const [x0, x1, z0, z1] of COURT_SLABS) addBoxMeshPart(court, x0, x1, SHILOACH_FOOT, rimY, z0, z1, paveTile);
      register(estimatedParts(shiloachHerodian, 'shiloach_pilgrimage'), makeMergedMesh('shiloach-paved-court', court, mats.pave));
    }
    // Stepped Pilgrimage Road climbing ~530 m from the court of the Shiloach up the western slope to Tyropoeon Street.
    // Lower Plaza terrace (s=5, z=596..622) sits gently sloped ~210 m north of the pool, computed strictly
    // above sampled terrain across its entire ±8 m width and 26 m length (+0.55 m minimum clearance).
    const plazaParts: THREE.BufferGeometry[] = [];
    const covers: THREE.Matrix4[] = [];
    addRoadStrip(pave, stone, pilgrimageTreads(), paveTile, shishTile, 0.78, 15, roads.herodian, { plaza: plazaParts, covers });
    const lids = own(new THREE.InstancedMesh(own(drainCoverGeometry()), mats.shish, covers.length));
    lids.name = 'pilgrimage-two-hole-covers';
    covers.forEach((matrix, i) => {
      lids.setMatrixAt(i, matrix);
      lids.setColorAt(i, new THREE.Color(0xc3b9a9));
    });
    lids.computeBoundingBox();
    lids.computeBoundingSphere();
    shiloachHerodian.add(tagSource(lids, 'pilgrimage_road_measures'));
    // Stepped limestone side lane entering from the northwest at the north end of the Lower Plaza,
    // ascending gently up the western slope between flanking low stepped cheek walls with full terrain clearance.
    const [px, pz] = PILGRIMAGE_PATH[6]!;
    const laneSteps = 5;
    const stepRun = 2.8;
    const laneHalfW = 2.4;
    const cheekW = 0.55;
    const laneStartX = px - 7.4;
    const laneCenterZ = pz + 3.2;
    let prevStepY = pilgrimageTreads().filter(t => t.plaza).at(-1)!.y;
    for (let i = 0; i < laneSteps; i++) {
      const sx1 = laneStartX - i * stepRun;
      const sx0 = sx1 - stepRun;
      const sMidX = (sx0 + sx1) * 0.5;
      const gMin = Math.min(
        terrainHeightAt(sx0, laneCenterZ - laneHalfW - cheekW),
        terrainHeightAt(sx0, laneCenterZ + laneHalfW + cheekW),
        terrainHeightAt(sx1, laneCenterZ - laneHalfW - cheekW),
        terrainHeightAt(sx1, laneCenterZ + laneHalfW + cheekW),
      );
      const gMax = Math.max(
        terrainHeightAt(sx0, laneCenterZ - laneHalfW - cheekW),
        terrainHeightAt(sx0, laneCenterZ + laneHalfW + cheekW),
        terrainHeightAt(sx1, laneCenterZ - laneHalfW - cheekW),
        terrainHeightAt(sx1, laneCenterZ + laneHalfW + cheekW),
        terrainHeightAt(sMidX, laneCenterZ),
      );
      const treadY = Math.max(prevStepY + 0.14, gMax + 0.35);
      const footingY = gMin - 3.2;
      addBoxMeshPart(plazaParts, sx0, sx1, footingY, treadY, laneCenterZ - laneHalfW, laneCenterZ + laneHalfW, paveTile);
      for (const s of [-1, 1] as const) {
        const cz0 = s < 0 ? laneCenterZ - laneHalfW - cheekW : laneCenterZ + laneHalfW;
        const cz1 = s < 0 ? laneCenterZ - laneHalfW : laneCenterZ + laneHalfW + cheekW;
        addBoxMeshPart(stone, sx0, sx1, footingY, treadY + 0.72, cz0, cz1, stoneTile);
      }
      prevStepY = treadY;
    }
    register(shiloachHerodian, makeMergedMesh('lower-plaza-and-side-street', plazaParts, mats.paveAo, 'pilgrimage_road_measures'));
    for (let i = 0; i < roads.herodian.length; i++) {
      const a = roads.herodian[i]!;
      const side = marketSide(a.mz);
      if (!side) continue;
      // As many courses as one stall is wide, so that no stall stands in the next one or beyond its own pavement.
      let last = i;
      while ((last - i + 1) * a.len < MARKET_BAY_WIDTH && roads.herodian[last + 1]?.yaw === a.yaw
        && marketSide(roads.herodian[last + 1]!.mz) === side) last++;
      const pitch = (last - i + 1) * a.len;
      if (pitch < MARKET_BAY_WIDTH) continue;
      const b = roads.herodian[last]!;
      const yaw = a.yaw + (side > 0 ? Math.PI : 0);
      const frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(
        (a.mx + b.mx) / 2 - 7.55 * Math.sin(yaw), Math.max(a.y, b.y) + 0.11,
        (a.mz + b.mz) / 2 - 7.55 * Math.cos(yaw));
      roads.markets.push({ frame, pitch });
      i = last;
    }
    // Under Robinson's stair, the street is flat south of u=108 amos.
    // Use its eastern sidewalk, clear of the stair foot and cistern mouths.
    for (const u of [100, 110.25, 120.5]) {
      const height = THREE.MathUtils.lerp(-63, -70, Math.min(1, (Math.floor((u - 5) / 2) * 2 - 44) / 64));
      const frame = new THREE.Matrix4().makeRotationY(westStreetYaw).setPosition(robinsonX, 0, robinsonZ)
        .multiply(new THREE.Matrix4().makeTranslation(u * AMAH, (height + 0.5) * AMAH, 1));
      roads.markets.push({ frame, pitch: 10.25 * AMAH });
    }
    const [plazaX, plazaZ] = HULDAH_APPROACH[0]!;
    const plazaY = terrainHeightAt(plazaX, plazaZ) + 0.7;
    addRoadStrip(pave, stone, steppedRoad(OPHEL_SPUR_PATH, 7.2, 2.8, 0.42, { 3: plazaY }),
      paveTile, stoneTile, 0.5, 8, roads.spur);
    // Continuous terrain-following sloped paved ramp to the Southern Steps foot (z = 264.83),
    // eliminating the clipped detached slabs between the flanking Double Gate mikva'os.
    {
      const [ax, az] = HULDAH_APPROACH[0]!;
      const [bx, bz] = HULDAH_APPROACH[1]!;
      const dx = bx - ax;
      const dz = bz - az;
      const dist = Math.hypot(dx, dz) || 1;
      const tx = dx / dist;
      const tz = dz / dist;
      const rx = -tz;
      const rz = tx;
      const halfW = 1.5;
      const segs = 10;
      const surfaceDepth = 0.22;
      const pushQuad = (
        target: THREE.BufferGeometry[],
        p0: readonly [number, number, number],
        p1: readonly [number, number, number],
        p2: readonly [number, number, number],
        p3: readonly [number, number, number],
        tile: readonly [number, number],
      ): void => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([
          p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
          p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2],
        ], 3));
        g.computeVertexNormals();
        target.push(applyBoxUV(g, tile));
      };
      const stations: { lx: number; lz: number; rx: number; rz: number; top: number; mid: number; bot: number }[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = ax + dx * t;
        const pz = az + dz * t;
        const lx = px - rx * halfW;
        const lz = pz - rz * halfW;
        const rpx = px + rx * halfW;
        const rpz = pz + rz * halfW;
        const tL = terrainHeightAt(lx, lz);
        const tC = terrainHeightAt(px, pz);
        const tR = terrainHeightAt(rpx, rpz);
        const tMax = Math.max(tL, tC, tR);
        const tMin = Math.min(tL, tC, tR);
        const yOff = THREE.MathUtils.lerp(0.7, 0.42, t);
        const top = i === 0 ? plazaY : Math.max(tMax + 0.38, tC + yOff);
        stations.push({ lx, lz, rx: rpx, rz: rpz, top, mid: top - surfaceDepth, bot: tMin - 4.0 });
      }
      for (let i = 0; i < segs; i++) {
        const a = stations[i]!;
        const b = stations[i + 1]!;
        // Top paved surface (+Y normal)
        pushQuad(pave, [a.lx, a.top, a.lz], [a.rx, a.top, a.rz], [b.rx, b.top, b.rz], [b.lx, b.top, b.lz], paveTile);
        // Side coping band (pave) & grounded retaining skirt (stone)
        pushQuad(pave, [a.lx, a.mid, a.lz], [a.lx, a.top, a.lz], [b.lx, b.top, b.lz], [b.lx, b.mid, b.lz], paveTile);
        pushQuad(pave, [a.rx, a.mid, a.rz], [b.rx, b.mid, b.rz], [b.rx, b.top, b.rz], [a.rx, a.top, a.rz], paveTile);
        pushQuad(stone, [a.lx, a.bot, a.lz], [a.lx, a.mid, a.lz], [b.lx, b.mid, b.lz], [b.lx, b.bot, b.lz], stoneTile);
        pushQuad(stone, [a.rx, a.bot, a.rz], [b.rx, b.bot, b.rz], [b.rx, b.mid, b.rz], [a.rx, a.mid, a.rz], stoneTile);
      }
      // South & north end caps
      const s0 = stations[0]!;
      const s1 = stations[segs]!;
      pushQuad(pave, [s0.lx, s0.mid, s0.lz], [s0.rx, s0.mid, s0.rz], [s0.rx, s0.top, s0.rz], [s0.lx, s0.top, s0.lz], paveTile);
      pushQuad(stone, [s0.lx, s0.bot, s0.lz], [s0.rx, s0.bot, s0.rz], [s0.rx, s0.mid, s0.rz], [s0.lx, s0.mid, s0.lz], stoneTile);
      pushQuad(pave, [s1.rx, s1.mid, s1.rz], [s1.lx, s1.mid, s1.lz], [s1.lx, s1.top, s1.lz], [s1.rx, s1.top, s1.rz], paveTile);
      pushQuad(stone, [s1.rx, s1.bot, s1.rz], [s1.lx, s1.bot, s1.lz], [s1.lx, s1.mid, s1.lz], [s1.rx, s1.mid, s1.rz], stoneTile);
    }

    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-stone', stone, mats.limestone, 'shiloach_pilgrimage'));
    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-pave', pave, mats.paveAo, 'shiloach_pilgrimage', true));
    register(shiloachHerodian, makeMergedMesh('ir-david-herodian-shish', shish, mats.shish, 'shiloach_pilgrimage'));
    const shiloachWaterMesh = makeMergedMesh('ir-david-herodian-water', water, mats.water, 'shiloach_pilgrimage', true);
    if (shiloachWaterMesh) shiloachWaterMesh.renderOrder = 4;
    register(shiloachHerodian, shiloachWaterMesh);
  });

  // 5b. Excavated City of David Archaeological Park Ophel Mikva'os (Bayis Shlishi ONLY).
  // In Bayis Sheni the Chuldah-gate mikva'os of templeEras.ts ('ophel_beis_hamikvaos') stand on the same Ophel
  // plaza, so this older stub plaza would only duplicate and overlap them there.
  const setOphelMikvaos = lazyGroup('ir-david-ophel-mikvaos', (ophelMikvaos) => {
    const stone: THREE.BufferGeometry[] = [];
    const pave: THREE.BufferGeometry[] = [];
    const shish: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];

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

    register(ophelMikvaos, makeMergedMesh('ir-david-ophel-mikvaos-stone', stone, mats.limestone, 'shiloach_pilgrimage'));
    register(ophelMikvaos, makeMergedMesh('ir-david-ophel-mikvaos-pave', pave, mats.pave, 'shiloach_pilgrimage', true));
    register(ophelMikvaos, makeMergedMesh('ir-david-ophel-mikvaos-shish', shish, mats.shish, 'shiloach_pilgrimage'));
    register(ophelMikvaos, makeMergedMesh('ir-david-ophel-mikvaos-water', water, mats.water, 'shiloach_pilgrimage'));
  });

  return {
    setVisibility(show: boolean, era: TempleEraId, onAdded?: (g: THREE.Group) => void) {
      const isRishon = era === 'bayis_rishon';
      const isEzra = era === 'bayis_sheni_ezra';
      const isSheni = era === 'bayis_sheni';
      const isShlishi = era === 'bayis_shlishi';
      setCore(show, onAdded);
      setRishonOphel(show && isRishon, onAdded);
      setEzraOphel(show && isEzra, onAdded);
      setShiloachFirst(show && (isEzra || isRishon), onAdded);
      setEzraCatchment(show && isEzra, onAdded);
      setShiloachHerodian(show && isSheni, onAdded);
      setOphelMikvaos(show && isShlishi, onAdded);
    },
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Modern-Day Jerusalem Landmarks for Bayis Shlishi
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Real Reconstructed Aerial 3D Modern Jerusalem Loader (J3DB v2 + Bing Aerial)
// ---------------------------------------------------------------------------

function assetUrl(rel: string): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}${rel}`;
}

function srgbByteToLinear(byte: number): number {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// Extrude each face independently so the curb has a sharp arris, with shared
// stations along its length. The paint lives in the asphalt map (no decals).
function roadSurface(photo: boolean, pavement: boolean): THREE.BufferGeometry {
  const { stations, deck } = modernPerimeter(photo);
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  const strip = (a: number, h: number, b: number, k: number) => {
    for (let i = 0; i <= stations.length; i++) {
      const p = stations[i % stations.length]!;
      const start = pos.length / 3;
      pos.push(p.x + a * p.nx, p.y + h, p.z + a * p.nz,
        p.x + b * p.nx, p.y + k, p.z + b * p.nz);
      if (pavement) uv.push(0, i / 5, 1, i / 5);
      else uv.push(i / 3, (a + h) / 6, i / 3, (b + k) / 6);
      if (i === stations.length) break;
      // The photo already includes urban pavements. Only reinforce the
      // exposed Kidron escarpment, away from intersections.
      if (photo && (p.x < 165 || p.x > 190 || p.z < -145 || p.z > 180)) continue;
      indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    }
  };
  const { half, kerb, rise } = MODERN_ROAD;
  if (pavement) strip(-half, deck, half, deck);
  else {
    const edge = photo ? 5.6 : half;
    const top = photo ? 0.55 : deck + rise;
    for (const side of photo ? [1] : [-1, 1]) {
      const left = side < 0 ? -edge - kerb : edge;
      const right = left + kerb;
      strip(left, -5, left, top);
      strip(left, top, right, top);
      strip(right, top, right, -5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function asphaltMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(256, 320);
  const random = seededRandom(986);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const tone = 79 + random() * 24;
    pixels.data.set([tone, tone, tone - 2, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.fillStyle = '#c9c5b6';
  ctx.fillRect(126, 0, 4, 104);
  ctx.fillStyle = '#bfb298';
  for (const x of [9, 243]) ctx.fillRect(x, 0, 4, 320);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export const decodeJ3dbV2 = (buffer: ArrayBuffer) => drain(decodeJ3dbV2Steps(buffer));

/** The same buildings, a few at a time. */
export function* decodeJ3dbV2Steps(buffer: ArrayBuffer): Steps<{
  roofGeo: THREE.BufferGeometry;
  wallGeo: THREE.BufferGeometry;
}> {
  const dv = new DataView(buffer);
  const magic =
    String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'J3DB') throw new Error(`Invalid J3DB header: ${magic}`);
  const version = dv.getUint32(4, true);
  if (version !== 2) throw new Error(`Unsupported J3DB version: ${version}`);

  const buildingCount = dv.getUint32(8, true);
  const totalRoofVerts = dv.getUint32(12, true);
  const totalRoofTris = dv.getUint32(16, true);
  const totalWallQuads = dv.getUint32(20, true);
  const posScale = dv.getFloat32(24, true);

  const roofPos = new Float32Array(totalRoofVerts * 3);
  const roofNorm = new Float32Array(totalRoofVerts * 3);
  const roofIdx = new Uint32Array(totalRoofTris * 3);

  let wallQuadCap = totalWallQuads;
  let wallVertCount = wallQuadCap * 4;
  let wallPos = new Float32Array(wallVertCount * 3);
  let wallNorm = new Float32Array(wallVertCount * 3);
  let wallUv = new Float32Array(wallVertCount * 2);
  let wallColor = new Float32Array(wallVertCount * 3);
  let wallTowerMix = new Float32Array(wallVertCount);
  let wallTopAttr = new Float32Array(wallVertCount);
  let wallIdx = new Uint32Array(wallQuadCap * 6);

  const ensureWallCapacity = (extraQuads: number): void => {
    const neededVerts = wVertCursor + extraQuads * 4;
    if (neededVerts <= wallVertCount) return;
    const grow = (nextCap: number): void => {
      const nextVerts = nextCap * 4;
      const np = new Float32Array(nextVerts * 3); np.set(wallPos); wallPos = np;
      const nn = new Float32Array(nextVerts * 3); nn.set(wallNorm); wallNorm = nn;
      const nu = new Float32Array(nextVerts * 2); nu.set(wallUv); wallUv = nu;
      const nc = new Float32Array(nextVerts * 3); nc.set(wallColor); wallColor = nc;
      const nt = new Float32Array(nextVerts); nt.set(wallTowerMix); wallTowerMix = nt;
      const nta = new Float32Array(nextVerts); nta.set(wallTopAttr); wallTopAttr = nta;
      const ni = new Uint32Array(nextCap * 6); ni.set(wallIdx); wallIdx = ni;
      wallQuadCap = nextCap;
      wallVertCount = nextVerts;
    };
    grow(Math.max(wallQuadCap * 2, Math.ceil(neededVerts / 4)));
  };

  let off = 28;
  let rVertCursor = 0;
  let rIdxCursor = 0;
  let wVertCursor = 0;
  let wIdxCursor = 0;

  for (let b = 0; b < buildingCount; b++) {
    if (b % 8 === 0) yield;
    const n = dv.getUint8(off++);
    const triCount = dv.getUint8(off++);
    let botY = dv.getInt16(off, true) * posScale; off += 2;
    let topY = dv.getInt16(off, true) * posScale; off += 2;
    const vTop = dv.getUint16(off, true) / 16; off += 2;
    const r = dv.getUint8(off++);
    const g = dv.getUint8(off++);
    const bl = dv.getUint8(off++);
    const towerMix = dv.getUint8(off++) / 255;

    // Each record is one complete building. Reject it before emitting either mesh.
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = dv.getInt16(off + i * 4, true) * posScale;
      const z = dv.getInt16(off + i * 4 + 2, true) * posScale;
      x0 = Math.min(x0, x);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      z1 = Math.max(z1, z);
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const radius = Math.hypot(x1 - x0, z1 - z0) / 2;
    const distFromOrigin = Math.hypot(cx, cz);
    const buildingHeight = topY - botY;
    // Cull distant low/mid-rise buildings covered by the Bing aerial terrain while keeping all
    // foreground Old City buildings (<= 650 m), prominent midground structures (650..1200 m, >= 14 m),
    // and tall Jerusalem skyline towers (>= 26 m or towerMix > 0.25). Saves ~199k tris in bayis_shlishi.
    const isFarLowRise =
      distFromOrigin > 650 &&
      !(distFromOrigin <= 1200 && buildingHeight >= 14) &&
      buildingHeight < 26 &&
      towerMix <= 0.25;
    const inKotelPlaza = x1 >= -226 && x0 <= -158 && z1 >= 106 && z0 <= 226;
    if (
      isFarLowRise ||
      inKotelPlaza ||
      nearArchaeologicalLandmark(cx, cz, radius) ||
      nearWesternGateLane(cx, cz, radius) ||
      nearModernWesternApproach(cx, cz, radius) ||
      againstRetainingWall(cx, cz, radius) ||
      modernPerimeter(true).nearest(cx, cz, radius + 7)
    ) {
      off += n * 4 + triCount * 3;
      continue;
    }
    // Re-seat pre-baked southern buildings onto the refined 1-to-1 Tyropoeon profile AND
    // guarantee botY stays buried beneath BOTH stride-1 (q=high) and stride-2 (q=low) polar
    // terrain grids (photo & model road grades) across every footprint vertex and edge sub-sample.
    const lowGroundAt = (px: number, pz: number): number => Math.min(
      terrainHeightAt(px, pz),
      polarGridMinHeightAt(px, pz, true),
      polarGridMinHeightAt(px, pz, false),
      drawnTerrainHeightAt(px, pz, false),
      drawnTerrainHeightAt(px, pz, true),
    );
    const seatDy = terrainSouthDeltaAt(cx, cz);
    let minSeatDy = seatDy;
    let maxSeatDy = seatDy;
    let minVertexTerrain = terrainHeightAt(cx, cz);
    let maxVertexTerrain = minVertexTerrain;
    let minVertexPolarLow = lowGroundAt(cx, cz);
    for (let i = 0; i < n; i++) {
      const vx = dv.getInt16(off + i * 4, true) * posScale;
      const vz = dv.getInt16(off + i * 4 + 2, true) * posScale;
      const j = (i + 1) % n;
      const vnx = dv.getInt16(off + j * 4, true) * posScale;
      const vnz = dv.getInt16(off + j * 4 + 2, true) * posScale;
      const vDy = terrainSouthDeltaAt(vx, vz);
      if (vDy < minSeatDy) minSeatDy = vDy;
      if (vDy > maxSeatDy) maxSeatDy = vDy;
      const vt = terrainHeightAt(vx, vz);
      if (vt < minVertexTerrain) minVertexTerrain = vt;
      if (vt > maxVertexTerrain) maxVertexTerrain = vt;
      const vp = lowGroundAt(vx, vz);
      if (vp < minVertexPolarLow) minVertexPolarLow = vp;
      const mp = polarGridMinHeightAt((vx + vnx) * 0.5, (vz + vnz) * 0.5, true);
      if (mp < minVertexPolarLow) minVertexPolarLow = mp;
      const mpAll = lowGroundAt((vx + vnx) * 0.5, (vz + vnz) * 0.5);
      if (mpAll < minVertexPolarLow) minVertexPolarLow = mpAll;
      const edgeLen = Math.hypot(vnx - vx, vnz - vz);
      const subs = Math.max(2, Math.min(8, Math.ceil(edgeLen / 6)));
      for (let s = 1; s < subs; s++) {
        const t = s / subs;
        const sp = lowGroundAt(vx + (vnx - vx) * t, vz + (vnz - vz) * t);
        if (sp < minVertexPolarLow) minVertexPolarLow = sp;
      }
    }
    const origTopY = topY;
    const isSteepSlope = maxVertexTerrain - minVertexTerrain > 4.0 || Math.abs(minSeatDy - seatDy) > 2.5;
    topY += seatDy;
    if (isSteepSlope) {
      // Gently lift downhill-sunk steep-slope buildings (e.g., Silwan) so they aren't reduced to
      // 1-2 peeking window courses, capped relative to original height + uphill terrain delta.
      const minExposed = Math.min(6.0, Math.max(3.8, vTop * 0.65));
      const liftedTop = maxVertexTerrain + minExposed;
      if (liftedTop > topY) {
        topY = Math.min(liftedTop, origTopY + maxSeatDy + 2.0);
      }
    }
    if (x1 >= -295 && x0 <= -140 && z1 >= 70 && z0 <= 275 && minVertexPolarLow > -18.8) {
      minVertexPolarLow = -18.8;
    }
    botY = Math.min(botY + minSeatDy, minVertexPolarLow - 4.0);
    if (botY > minVertexPolarLow - 5.0) botY = minVertexPolarLow - 5.0;

    // Subtle warm Jerusalem limestone variation & gentle distance dampening so far skyline towers never glare flat white.
    const rawLuma = (r * 0.2126 + g * 0.7152 + bl * 0.0722) / 255;
    const bHash = (((b * 2654435761) >>> 24) & 0xff) / 255;
    const stoneTone = 0.86 + bHash * 0.14;
    const warmMix = rawLuma > 0.72 ? (rawLuma - 0.72) * 1.15 : 0;
    const farTowerT = Math.max(0, Math.min(1, (distFromOrigin - 950) / 1400));
    const extraFar = distFromOrigin > 1400 && towerMix > 0.25 ? Math.min(1, (distFromOrigin - 1400) / 1200) * 0.08 * towerMix : 0;
    const farDamp = 1 - farTowerT * (0.08 + 0.10 * Math.max(towerMix, rawLuma > 0.65 ? (rawLuma - 0.65) * 2.2 : 0)) - extraFar;
    const linR = srgbByteToLinear(r) * stoneTone * (1 - warmMix * 0.06) * farDamp;
    const linG = srgbByteToLinear(g) * stoneTone * (1 - warmMix * 0.11) * farDamp;
    const linB = srgbByteToLinear(bl) * stoneTone * (1 - warmMix * 0.20) * farDamp;

    const rBaseVert = rVertCursor;
    for (let i = 0; i < n; i++) {
      const x = dv.getInt16(off, true) * posScale;
      const z = dv.getInt16(off + 2, true) * posScale;
      off += 4;
      const p3 = rVertCursor * 3;
      roofPos[p3] = x;
      roofPos[p3 + 1] = topY;
      roofPos[p3 + 2] = z;
      roofNorm[p3 + 1] = 1;
      rVertCursor++;
    }
    for (let t = 0; t < triCount; t++) {
      roofIdx[rIdxCursor++] = rBaseVert + dv.getUint8(off++);
      roofIdx[rIdxCursor++] = rBaseVert + dv.getUint8(off++);
      roofIdx[rIdxCursor++] = rBaseVert + dv.getUint8(off++);
    }

    // Anchor vertical facade UVs 1:1 from the roofline (vTop) downward so tall downhill foundation
    // skirts carry negative UVs (solid ashlar stone with AO, zero stretched windows/courses).
    // On steep cross-slope footprints (e.g., Silwan), split each edge into upper facade + lower
    // foundation skirt right along the local vertex terrain line so ground-contact AO sits at the
    // visible intersection instead of buried underground.
    const emitWallQuad = (
      ax: number, az: number, bx: number, bz: number,
      nx: number, nz: number, u0: number, u1: number,
      ya0: number, yb0: number, ya1: number, yb1: number,
      aoA0: number, aoB0: number, aoA1: number, aoB1: number,
    ): void => {
      const wBase = wVertCursor;
      const xs = [ax, bx, bx, ax];
      const ys = [ya0, yb0, yb1, ya1];
      const zs = [az, bz, bz, az];
      const aos = [aoA0, aoB0, aoB1, aoA1];
      for (let k = 0; k < 4; k++) {
        const p3 = wVertCursor * 3;
        const vy = ys[k]!;
        wallPos[p3] = xs[k]!;
        wallPos[p3 + 1] = vy;
        wallPos[p3 + 2] = zs[k]!;
        wallNorm[p3] = nx;
        wallNorm[p3 + 2] = nz;
        const ao = aos[k]!;
        wallColor[p3] = linR * ao;
        wallColor[p3 + 1] = linG * ao;
        wallColor[p3 + 2] = linB * ao;
        const p2 = wVertCursor * 2;
        wallUv[p2] = k === 0 || k === 3 ? u0 : u1;
        wallUv[p2 + 1] = Math.max(-30, vTop - (topY - vy));
        wallTowerMix[wVertCursor] = towerMix;
        wallTopAttr[wVertCursor] = vTop;
        wVertCursor++;
      }
      wallIdx[wIdxCursor++] = wBase;
      wallIdx[wIdxCursor++] = wBase + 1;
      wallIdx[wIdxCursor++] = wBase + 2;
      wallIdx[wIdxCursor++] = wBase;
      wallIdx[wIdxCursor++] = wBase + 2;
      wallIdx[wIdxCursor++] = wBase + 3;
    };
    ensureWallCapacity(isSteepSlope ? n * 2 : n);
    let uMeters = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ia = (rBaseVert + i) * 3;
      const ib = (rBaseVert + j) * 3;
      const ax = roofPos[ia]!, az = roofPos[ia + 2]!;
      const bx = roofPos[ib]!, bz = roofPos[ib + 2]!;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const invLen = len > 1e-4 ? 1 / len : 0;
      const nx = len > 1e-4 ? -dz * invLen : 0;
      const nz = len > 1e-4 ? dx * invLen : 1;
      const u0 = uMeters;
      uMeters += len;
      const u1 = uMeters;

      if (isSteepSlope) {
        const ca = Math.max(botY + 0.25, Math.min(topY - 0.5, terrainHeightAt(ax, az)));
        const cb = Math.max(botY + 0.25, Math.min(topY - 0.5, terrainHeightAt(bx, bz)));
        emitWallQuad(ax, az, bx, bz, nx, nz, u0, u1, ca, cb, topY, topY, 0.62, 0.62, 1.0, 1.0);
        emitWallQuad(ax, az, bx, bz, nx, nz, u0, u1, botY, botY, ca, cb, 0.54, 0.54, 0.62, 0.62);
      } else {
        emitWallQuad(ax, az, bx, bz, nx, nz, u0, u1, botY, botY, topY, topY, 0.64, 0.64, 1.0, 1.0);
      }
    }
  }

  yield;
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.BufferAttribute(roofPos.slice(0, rVertCursor * 3), 3));
  roofGeo.setAttribute('normal', new THREE.BufferAttribute(roofNorm.slice(0, rVertCursor * 3), 3));
  roofGeo.setIndex(new THREE.BufferAttribute(roofIdx.slice(0, rIdxCursor), 1));
  roofGeo.computeBoundingBox();
  roofGeo.computeBoundingSphere();

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos.slice(0, wVertCursor * 3), 3));
  wallGeo.setAttribute('normal', new THREE.BufferAttribute(wallNorm.slice(0, wVertCursor * 3), 3));
  wallGeo.setAttribute('uv', new THREE.BufferAttribute(wallUv.slice(0, wVertCursor * 2), 2));
  wallGeo.setAttribute('color', new THREE.BufferAttribute(wallColor.slice(0, wVertCursor * 3), 3));
  wallGeo.setAttribute('aTowerMix', new THREE.BufferAttribute(wallTowerMix.slice(0, wVertCursor), 1));
  wallGeo.setAttribute('aWallTop', new THREE.BufferAttribute(wallTopAttr.slice(0, wVertCursor), 1));
  wallGeo.setIndex(new THREE.BufferAttribute(wallIdx.slice(0, wIdxCursor), 1));
  wallGeo.computeBoundingBox();
  wallGeo.computeBoundingSphere();

  return { roofGeo, wallGeo };
}

export function buildModernHeroAccents(
  parent: THREE.Group,
  religiousLandmarks: THREE.Group,
  limestoneMat: THREE.Material,
  shishMat: THREE.Material,
  domeMat: THREE.Material,
  steelWhiteMat: THREE.Material,
  darkSlateMat: THREE.Material,
  goldDomeMat: THREE.Material,
): THREE.BufferGeometry[] {
  const limestone: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const whiteDome: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const darkSlate: THREE.BufferGeometry[] = [];
  const religiousStone: THREE.BufferGeometry[] = [];
  const religiousTrim: THREE.BufferGeometry[] = [];
  const religiousSlate: THREE.BufferGeometry[] = [];
  const religiousWhiteDomes: THREE.BufferGeometry[] = [];
  const religiousGoldDomes: THREE.BufferGeometry[] = [];

  const stoneTile = TILE_METERS.jerusalemLimestone;
  const shishTile = TILE_METERS.avneiShish;
  const nonIndexedBoxUV = (g: THREE.BufferGeometry, tile: readonly [number, number]): THREE.BufferGeometry => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (ni !== g) g.dispose();
    return applyBoxUV(ni, tile);
  };
  const makeOnionDome = (cx: number, baseY: number, cz: number, r: number, h: number, segs = 12): THREE.BufferGeometry => {
    const pts = [
      new THREE.Vector2(r * 0.62, 0),
      new THREE.Vector2(r * 0.96, h * 0.24),
      new THREE.Vector2(r * 1.0, h * 0.44),
      new THREE.Vector2(r * 0.72, h * 0.68),
      new THREE.Vector2(r * 0.26, h * 0.86),
      new THREE.Vector2(0.02, h),
    ];
    return nonIndexedBoxUV(new THREE.LatheGeometry(pts, segs).translate(cx, baseY, cz), shishTile);
  };

  // 1. Hurva Synagogue Monumental Sanctuary Base, Cornice, White Drum & Dome at [-439.4, +307.0]
  //    (Grounded limestone base replaces the JMCH exclusion hole so the drum & dome never float in midair.)
  {
    const hx = -439.4, hz = 307.0;
    const hFoot = footprintTerrainMin(hx - 11.2, hx + 11.2, hz - 11.2, hz + 11.2) - 8.0;
    const crownY = Math.max(9.8, terrainHeightAt(hx, hz) + 23.0);
    addBoxMeshPart(limestone, hx - 10.6, hx + 10.6, hFoot, crownY - 0.6, hz - 10.6, hz + 10.6, stoneTile);
    addBoxMeshPart(trim, hx - 11.2, hx + 11.2, crownY - 0.8, crownY + 0.4, hz - 11.2, hz + 11.2, shishTile);
    trim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(8.5, 8.8, 6.6, 16).translate(hx, crownY + 2.5, hz), shishTile));
    trim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(9.0, 9.0, 0.9, 16).translate(hx, crownY + 5.6, hz), shishTile));
    whiteDome.push(nonIndexedBoxUV(new THREE.SphereGeometry(8.4, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(hx, crownY + 5.8, hz), shishTile));
  }

  // 2. Tiferet Yisrael Synagogue (Reconstructed Jewish Quarter Landmark) at [-347.2, +244.5]
  {
    const tx = -347.2, tz = 244.5;
    const ty = terrainHeightAt(tx, tz);
    const tFoot = footprintTerrainMin(tx - 11.2, tx + 11.2, tz - 11.2, tz + 11.2) - 8.0;
    addBoxMeshPart(limestone, tx - 10.5, tx + 10.5, tFoot, ty + 20.5, tz - 10.5, tz + 10.5, stoneTile);
    addBoxMeshPart(trim, tx - 11.1, tx + 11.1, ty + 20.2, ty + 21.6, tz - 11.1, tz + 11.1, shishTile);
    trim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(6.8, 7.2, 5.4, 14).translate(tx, ty + 24.1, tz), shishTile));
    trim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(7.3, 7.3, 0.8, 14).translate(tx, ty + 26.8, tz), shishTile));
    whiteDome.push(nonIndexedBoxUV(new THREE.SphereGeometry(6.7, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(tx, ty + 27.0, tz), shishTile));
  }

  // 3. Tower of David / Jerusalem Citadel (Migdal David & Phasael Bastion) at [-727.6, +166.7]
  {
    const dx = -727.6, dz = 166.7;
    const dy = terrainHeightAt(dx, dz);
    const dFoot = footprintTerrainMin(dx - 20.5, dx + 16.5, dz - 26.5, dz + 24.5) - 10.0;
    // Massive Herodian Phasael bastion (northeast tower of the Citadel)
    addBoxMeshPart(limestone, dx - 12, dx + 12, dFoot, dy + 22, dz - 26, dz - 4, stoneTile);
    addBoxMeshPart(trim, dx - 12.6, dx + 12.6, dy + 21.5, dy + 23.2, dz - 26.6, dz - 3.4, shishTile);
    // Citadel courtyard keep & southwestern bastion supporting the Ottoman minaret
    addBoxMeshPart(limestone, dx - 20, dx + 16, dFoot, dy + 15.5, dz - 4, dz + 24, stoneTile);
    // Iconic slender cylindrical "Tower of David" minaret shaft, balcony ring & spire
    const mx = dx - 11, mz = dz + 12;
    religiousStone.push(nonIndexedBoxUV(new THREE.CylinderGeometry(3.2, 3.8, 22, 16).translate(mx, dy + 26, mz), stoneTile));
    religiousTrim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(4.4, 4.1, 1.5, 16).translate(mx, dy + 35.5, mz), shishTile));
    religiousStone.push(nonIndexedBoxUV(new THREE.CylinderGeometry(2.3, 2.6, 7.5, 16).translate(mx, dy + 40, mz), stoneTile));
    religiousSlate.push(nonIndexedBoxUV(new THREE.CylinderGeometry(0.15, 2.4, 6.2, 12).translate(mx, dy + 46.8, mz), shishTile));
  }

  // 4. Damascus Gate (Sha'ar Shechem) Monumental Twin Ottoman Bastions at [-524.2, -393.4]
  {
    const gx = -524.2, gz = -393.4;
    const gy = terrainHeightAt(gx, gz);
    const gFoot = footprintTerrainMin(gx - 22.5, gx + 22.5, gz - 8.5, gz + 8.5) - 8.0;
    addBoxMeshPart(limestone, gx - 22, gx - 8, gFoot, gy + 17.5, gz - 8, gz + 8, stoneTile);
    addBoxMeshPart(limestone, gx + 8, gx + 22, gFoot, gy + 17.5, gz - 8, gz + 8, stoneTile);
    addBoxMeshPart(limestone, gx - 9, gx + 9, gy + 9.5, gy + 16.2, gz - 6.5, gz + 6.5, stoneTile);
    addBoxMeshPart(trim, gx - 22.5, gx + 22.5, gy + 16.2, gy + 18.0, gz - 8.4, gz + 8.4, shishTile);
  }

  // 5. Montefiore Windmill (Yemin Moshe) White Stone Tower, Cap & 4 Slatted Sails at [-1110.9, +711.3]
  {
    const wx = -1110.9, wz = 711.3;
    const wy = terrainHeightAt(wx, wz);
    const wFoot = footprintTerrainMin(wx - 5.5, wx + 5.5, wz - 5.5, wz + 5.5) - 6.0;
    const wTop = wy + 16.75;
    whiteDome.push(nonIndexedBoxUV(new THREE.CylinderGeometry(3.2, 5.2, wTop - wFoot, 16).translate(wx, (wTop + wFoot) * 0.5, wz), shishTile));
    darkSlate.push(nonIndexedBoxUV(new THREE.CylinderGeometry(0.4, 3.8, 5.2, 16).translate(wx, wy + 19.2, wz), shishTile));
    // 4 iconic angled wooden/dark-metal windmill sails facing east toward Har HaBayis
    const hubX = wx + 3.8, hubY = wy + 16.5, hubZ = wz;
    for (let s = 0; s < 4; s++) {
      const ang = (s * Math.PI) / 2 + Math.PI / 4;
      const sail = new THREE.BoxGeometry(0.45, 9.2, 1.5);
      sail.translate(0, 4.8, 0);
      sail.rotateX(ang);
      sail.translate(hubX, hubY, hubZ);
      darkSlate.push(nonIndexedBoxUV(sail, shishTile));
    }
  }

  // 7. King David Hotel Monumental Stepped Limestone Facade Crown at [-1268.9, +409.0]
  {
    const kx = -1268.9, kz = 409.0;
    const kyCenter = terrainHeightAt(kx, kz);
    const kyGround = Math.min(kyCenter, footprintTerrainMin(kx - 14.0, kx + 14.0, kz - 56.0, kz + 56.0) - 6.0);
    const ky = Math.max(76.0, kyCenter + 31.0);
    // Deeply grounded limestone base skirt across the full 110 m ridge footprint so downhill corners never float
    addBoxMeshPart(limestone, kx - 13.5, kx + 13.5, kyGround - 2.0, ky + 7.6, kz - 55, kz + 55, stoneTile);
    // Long main cornice & flanking pavilion crowns rising crisply above the King David ridge
    addBoxMeshPart(trim, kx - 14, kx + 14, ky + 7.5, ky + 9.4, kz - 56, kz + 56, shishTile);
    addBoxMeshPart(limestone, kx - 13, kx + 13, ky + 9.4, ky + 14.5, kz - 54, kz - 34, stoneTile);
    addBoxMeshPart(limestone, kx - 13, kx + 13, ky + 9.4, ky + 14.5, kz + 34, kz + 54, stoneTile);
    addBoxMeshPart(trim, kx - 10, kx + 10, ky + 9.4, ky + 13.0, kz - 16, kz + 16, shishTile);
  }

  // 8. YMCA Tower Iconic Limestone Shaft & Cupola Spire at [-1392.9, 398.5]
  {
    const yx = -1392.9, yz = 398.5;
    const yy = terrainHeightAt(yx, yz);
    const yFoot = Math.min(yy - 2.0, footprintTerrainMin(yx - 4.8, yx + 4.8, yz - 4.8, yz + 4.8) - 6.0);
    addBoxMeshPart(limestone, yx - 4.2, yx + 4.2, yy - 2.0, yy + 46, yz - 4.2, yz + 4.2, shishTile);
    if (yFoot < yy - 2.0) {
      addBoxMeshPart(limestone, yx - 4.5, yx + 4.5, yFoot, yy - 1.9, yz - 4.5, yz + 4.5, shishTile);
    }
    addBoxMeshPart(trim, yx - 4.8, yx + 4.8, yy + 45.5, yy + 47.0, yz - 4.8, yz + 4.8, shishTile);
    whiteDome.push(nonIndexedBoxUV(new THREE.SphereGeometry(3.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(yx, yy + 47.0, yz), shishTile));
    steel.push(nonIndexedBoxUV(new THREE.CylinderGeometry(0.18, 0.7, 5.5, 6).translate(yx, yy + 52.5, yz), shishTile));
  }

  // 9. Jerusalem Great Synagogue & Heichal Shlomo on King George Street at [-1808.3, +244.5]
  {
    const sx = -1808.3, sz = 244.5;
    const sy = terrainHeightAt(sx, sz);
    const sFoot = footprintTerrainMin(sx - 21.5, sx + 21.5, sz - 19.5, sz + 19.5) - 8.0;
    addBoxMeshPart(limestone, sx - 20, sx + 20, sFoot, sy + 27, sz - 18, sz + 18, stoneTile);
    addBoxMeshPart(trim, sx - 21.5, sx + 21.5, sy + 26.5, sy + 29.0, sz - 19.5, sz + 19.5, shishTile);
    // Rhythmic vertical Jerusalem-stone facade fins
    for (let f = -14; f <= 14; f += 5.6) {
      addBoxMeshPart(trim, sx + 19.5, sx + 21.6, sy + 2, sy + 26.5, sz + f - 0.8, sz + f + 0.8, shishTile);
    }
  }

  // 10. The Knesset (Israeli Parliament) Monumental Colonnade & Cantilevered Roof on Givat Ram at [-2901.3, +154.5]
  {
    const knx = -2901.3, knz = 154.5;
    const kny = terrainHeightAt(knx, knz);
    const knFoot = footprintTerrainMin(knx - 52, knx + 52, knz - 42, knz + 42) - 10.0;
    // Ceremonial podium & core sanctuary block
    addBoxMeshPart(limestone, knx - 52, knx + 52, knFoot, kny + 5, knz - 42, knz + 42, stoneTile);
    addBoxMeshPart(limestone, knx - 36, knx + 36, kny + 5, kny + 22, knz - 30, knz + 30, stoneTile);
    // Iconic perimeter vertical stone pillars & dramatic overhanging cantilevered flat roof
    for (let p = -36; p <= 36; p += 9) {
      addBoxMeshPart(trim, knx + p - 1.0, knx + p + 1.0, kny + 5, kny + 22.5, knz - 33.5, knz - 31.2, shishTile);
      addBoxMeshPart(trim, knx + p - 1.0, knx + p + 1.0, kny + 5, kny + 22.5, knz + 31.2, knz + 33.5, shishTile);
    }
    for (let p = -28; p <= 28; p += 9.3) {
      addBoxMeshPart(trim, knx + 36.8, knx + 39.0, kny + 5, kny + 22.5, knz + p - 1.0, knz + p + 1.0, shishTile);
      addBoxMeshPart(trim, knx - 39.0, knx - 36.8, kny + 5, kny + 22.5, knz + p - 1.0, knz + p + 1.0, shishTile);
    }
    addBoxMeshPart(trim, knx - 43, knx + 43, kny + 22.2, kny + 26.2, knz - 37, knz + 37, shishTile);
  }

  // 11. Shrine of the Book (Heichal HaSefer, Israel Museum) White Ribbed Jar Dome + Black Basalt Wall at [-3135.1, +545.7]
  {
    const shx = -3135.1, shz = 545.7;
    const shy = terrainHeightAt(shx, shz);
    const shFoot = footprintTerrainMin(shx - 24, shx + 24, shz - 22, shz + 22) - 8.0;
    addBoxMeshPart(trim, shx - 24, shx + 24, shFoot, shy + 3.5, shz - 22, shz + 22, shishTile);
    whiteDome.push(makeOnionDome(shx, shy + 3.2, shz, 13.5, 16.5, 16));
    // Contrasting black basalt monolith wall beside the white dome (grounded into podium/bedrock!)
    addBoxMeshPart(darkSlate, shx + 17, shx + 20.5, shFoot, shy + 21.5, shz - 16, shz + 16, shishTile);
  }

  // 12. Belz Great Synagogue (Beis HaMidrash HaGadol) Crowning Northwest Jerusalem at [-2724.4, -1882.6]
  {
    const blx = -2724.4, blz = -1882.6;
    const bly = terrainHeightAt(blx, blz);
    const blFoot = footprintTerrainMin(blx - 31, blx + 31, blz - 25, blz + 25) - 10.0;
    addBoxMeshPart(limestone, blx - 30, blx + 30, blFoot, bly + 32, blz - 24, blz + 24, stoneTile);
    addBoxMeshPart(trim, blx - 31.8, blx + 31.8, bly + 31.5, bly + 35.0, blz - 25.8, blz + 25.8, shishTile);
    addBoxMeshPart(limestone, blx - 22, blx + 22, bly + 35.0, bly + 39.5, blz - 16, blz + 16, shishTile);
    for (let p = -24; p <= 24; p += 8) {
      addBoxMeshPart(trim, blx + p - 1.1, blx + p + 1.1, bly + 2, bly + 31.5, blz + 23.6, blz + 25.2, shishTile);
    }
  }

  // 13. Chords Bridge (Gesher HaMeitarim) Canted White Harp Pylon & Tension Cables at [-3455.9, -1226.8]
  {
    const cx = -3455.9, cz = -1226.8;
    const cy = terrainHeightAt(cx, cz);
    addBoxMeshPart(steel, cx - 108, cx + 108, cy + 7.5, cy + 11.5, cz - 8.0, cz + 8.0, shishTile, -0.35);
    const topP: [number, number, number] = [cx + 26, cy + 118, cz + 10];
    const botP: [number, number, number] = [cx - 12, cy + 3, cz - 4];
    const dir = new THREE.Vector3(topP[0] - botP[0], topP[1] - botP[1], topP[2] - botP[2]);
    const mast = new THREE.CylinderGeometry(1.1, 2.9, dir.length(), 8);
    mast.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    mast.translate((topP[0] + botP[0]) * 0.5, (topP[1] + botP[1]) * 0.5, (topP[2] + botP[2]) * 0.5);
    steel.push(nonIndexedBoxUV(mast, shishTile));

    const upVec = new THREE.Vector3(0, 1, 0);
    const rotQ = new THREE.Quaternion();
    const cableCount = 14;
    for (let i = 0; i < cableCount; i++) {
      const u = -92 + (i / (cableCount - 1)) * 184;
      const ay = cy + 10.2;
      const mx = cx + Math.cos(-0.35) * u;
      const mz = cz - Math.sin(-0.35) * u;
      const anchorTopY = cy + 44 + (i / (cableCount - 1)) * 72;
      const t = (anchorTopY - botP[1]) / (topP[1] - botP[1]);
      const tx = THREE.MathUtils.lerp(botP[0], topP[0], t);
      const tz = THREE.MathUtils.lerp(botP[2], topP[2], t);
      const cv = new THREE.Vector3(mx - tx, ay - anchorTopY, mz - tz);
      const cable = new THREE.CylinderGeometry(0.18, 0.18, cv.length(), 4);
      cable.applyQuaternion(rotQ.setFromUnitVectors(upVec, cv.clone().normalize()));
      cable.translate((tx + mx) * 0.5, (anchorTopY + ay) * 0.5, (tz + mz) * 0.5);
      steel.push(nonIndexedBoxUV(cable, shishTile));
    }
  }

  // 14. Hebrew University Mount Scopus Observation Tower at [+710.8, -1632.5]
  {
    const ux = 710.8, uz = -1632.5;
    const uy = terrainHeightAt(ux, uz);
    const uFoot = footprintTerrainMin(ux - 18, ux + 18, uz - 16, uz + 16) - 10.0;
    addBoxMeshPart(limestone, ux - 18, ux + 18, uFoot, uy + 14, uz - 16, uz + 16, stoneTile);
    whiteDome.push(nonIndexedBoxUV(new THREE.CylinderGeometry(5.0, 5.8, 42, 12).translate(ux, uy + 33, uz), shishTile));
    trim.push(nonIndexedBoxUV(new THREE.CylinderGeometry(6.8, 6.2, 4.5, 12).translate(ux, uy + 53, uz), shishTile));
    whiteDome.push(nonIndexedBoxUV(new THREE.CylinderGeometry(4.6, 5.2, 4.0, 12).translate(ux, uy + 57, uz), shishTile));
  }

  // 14. Yad Avshalom (Pillar of Absalom) Rock-Cut Monument & Conical Spire in Kidron Valley at [+277.4, +106.7]
  {
    const vx = 277.4, vz = 106.7;
    const vy = terrainHeightAt(vx, vz);
    const vFoot = footprintTerrainMin(vx - 4.1, vx + 4.1, vz - 4.1, vz + 4.1) - 6.0;
    addBoxMeshPart(limestone, vx - 3.6, vx + 3.6, vFoot, vy + 7.2, vz - 3.6, vz + 3.6, stoneTile);
    addBoxMeshPart(trim, vx - 4.1, vx + 4.1, vy + 7.2, vy + 8.4, vz - 4.1, vz + 4.1, shishTile);
    limestone.push(nonIndexedBoxUV(new THREE.CylinderGeometry(2.9, 3.2, 3.4, 14).translate(vx, vy + 10.1, vz), stoneTile));
    // Concave conical funnel roof crowned with lotus finial
    const conePts = [
      new THREE.Vector2(3.0, 0),
      new THREE.Vector2(1.9, 2.8),
      new THREE.Vector2(0.95, 5.8),
      new THREE.Vector2(0.45, 8.2),
      new THREE.Vector2(0.05, 9.2),
    ];
    trim.push(nonIndexedBoxUV(new THREE.LatheGeometry(conePts, 14).translate(vx, vy + 11.8, vz), shishTile));
  }

  const built = [
    makeMergedMesh('modern-hero-limestone', limestone, limestoneMat),
    makeMergedMesh('modern-hero-trim', trim, shishMat),
    makeMergedMesh('modern-hero-domes', whiteDome, domeMat),
    makeMergedMesh('modern-hero-steel', steel, steelWhiteMat),
    makeMergedMesh('modern-hero-slate', darkSlate, darkSlateMat),
  ];
  const geos: THREE.BufferGeometry[] = [];
  for (const m of built) {
    if (!m) continue;
    geos.push(m.geometry);
    parent.add(m);
  }
  const religious = [
    makeMergedMesh('present-day-religious-stone', religiousStone, limestoneMat),
    makeMergedMesh('present-day-religious-trim', religiousTrim, shishMat),
    makeMergedMesh('present-day-religious-slate', religiousSlate, darkSlateMat),
    makeMergedMesh('present-day-religious-white-domes', religiousWhiteDomes, domeMat),
    makeMergedMesh('present-day-religious-gold-domes', religiousGoldDomes, goldDomeMat),
  ];
  for (const m of religious) {
    if (!m) continue;
    geos.push(m.geometry);
    religiousLandmarks.add(m);
  }
  return geos;
}

function createAerialRoofMaterial(nearTex: THREE.Texture, wideTex: THREE.Texture): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    name: 'modern-aerial-roofs',
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  const horizon = getSharedHorizonUniforms();
  const uAerialNear = { value: nearTex };
  const uAerialWide = { value: wideTex };
  mat.userData.aerialUniforms = { uAerialNear, uAerialWide };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAerialNear = uAerialNear;
    shader.uniforms.uAerialWide = uAerialWide;
    shader.uniforms.uAerialNearRect = { value: MODERN_AERIAL_NEAR_RECT };
    shader.uniforms.uAerialWideRect = { value: MODERN_AERIAL_WIDE_RECT };
    shader.uniforms.uGlowDirection = horizon.uGlowDirection;
    shader.uniforms.uHorizonSun = horizon.uHorizonSun;
    shader.uniforms.uHorizonAnti = horizon.uHorizonAnti;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTbWorld;\nvarying float vRoofDist;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 tbW4 = modelMatrix * vec4(transformed, 1.0);\nvTbWorld = tbW4.xyz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoofDist = length(mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTbWorld;
varying float vRoofDist;
uniform sampler2D uAerialNear;
uniform sampler2D uAerialWide;
uniform vec4 uAerialNearRect;
uniform vec4 uAerialWideRect;
${GLSL_HORIZON}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 tbUvNear = (vTbWorld.xz - uAerialNearRect.xy) * uAerialNearRect.zw;
        vec2 tbUvWide = (vTbWorld.xz - uAerialWideRect.xy) * uAerialWideRect.zw;
        float tbNearEdge = min(min(tbUvNear.x, 1.0 - tbUvNear.x), min(tbUvNear.y, 1.0 - tbUvNear.y));
        float tbNearMask = smoothstep(0.0, 0.05, tbNearEdge);
        vec3 tbRoofTex = mix(
          texture2D(uAerialWide, clamp(tbUvWide, 0.0, 1.0)).rgb,
          texture2D(uAerialNear, clamp(tbUvNear, 0.0, 1.0)).rgb,
          tbNearMask
        );
        // Gently ease pitch-black baked aerial tree/alley shadows on flat roofs into readable warm limestone.
        float tbTexLuma = dot(tbRoofTex, vec3(0.2126, 0.7152, 0.0722));
        float tbShadowLift = 1.0 - smoothstep(0.06, 0.24, tbTexLuma);
        tbRoofTex = mix(tbRoofTex, max(tbRoofTex * 1.45, vec3(0.24, 0.21, 0.17)), tbShadowLift * 0.62);
        diffuseColor.rgb *= tbRoofTex;`)
      .replace('#include <fog_fragment>', /* glsl */ `#ifdef USE_FOG
        // Match terrain directional sky horizon haze (tbHorizon) instead of flat solar-tinted FogExp2.
        vec3 tbRay = vTbWorld - cameraPosition;
        float tbDist = length(tbRay);
        vec3 tbDir = tbRay / max(tbDist, 1e-6);
        vec3 tbAir = tbHorizon(tbDir);
        float tbFogLuma = dot(tbAir, vec3(0.2126, 0.7152, 0.0722));
        float tbNight = 1.0 - smoothstep(0.06, 0.28, tbFogLuma);
        float tbDay = smoothstep(0.28, 0.55, tbFogLuma);
        float tbDistMask = smoothstep(380.0, 1450.0, vRoofDist);
        float tbRoofTone = 0.88 + 0.12 * sin(vTbWorld.x * 0.035) * cos(vTbWorld.z * 0.031);
        gl_FragColor.rgb *= mix(1.0, tbRoofTone * 0.90, tbDay * tbDistMask);
        gl_FragColor.rgb *= mix(1.0, 0.16, tbNight * tbDistMask);
        float tbHaze = 1.0 - exp(-fogDensity * fogDensity * tbDist * tbDist);
        float tbFarRoof = smoothstep(3200.0, 4300.0, tbDist) * 0.18 * tbDay;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tbAir, min(1.0, tbHaze + tbFarRoof));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, tbAir * 0.10), tbNight * tbDistMask * 0.96);
      #endif`);
  };
  mat.customProgramCacheKey = () => 'modern-aerial-roof';
  mat.userData.tsl = {
    uAerialNear, uAerialWide,
    uAerialNearRect: { value: MODERN_AERIAL_NEAR_RECT }, uAerialWideRect: { value: MODERN_AERIAL_WIDE_RECT },
  };
  return mat;
}

function createAerialWallMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    name: 'modern-aerial-walls',
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.06,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  const horizon = getSharedHorizonUniforms();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlowDirection = horizon.uGlowDirection;
    shader.uniforms.uHorizonSun = horizon.uHorizonSun;
    shader.uniforms.uHorizonAnti = horizon.uHorizonAnti;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTowerMix;\nattribute float aWallTop;\nvarying float vTowerMix;\nvarying float vWallTop;\nvarying vec2 vWallUv;\nvarying float vWallDist;\nvarying vec3 vTbWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTowerMix = aTowerMix;\nvWallTop = aWallTop;\nvWallUv = uv;\nvec4 tbW4 = modelMatrix * vec4(transformed, 1.0);\nvTbWorld = tbW4.xyz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWallDist = length(mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vTowerMix;\nvarying float vWallTop;\nvarying vec2 vWallUv;\nvarying float vWallDist;\nvarying vec3 vTbWorld;\n${GLSL_HORIZON}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        // Cool glass-and-limestone tone on tall modern towers visible even across the skyline
        vec3 baseTint = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.79, 0.88), vTowerMix * 0.65);
        // Low-frequency horizontal facade bands + vertical limestone pilasters + rooftop cornice edge shadow
        float macroPhase = fract(vWallUv.y / 6.8);
        float macroBand = smoothstep(0.28, 0.40, macroPhase) * (1.0 - smoothstep(0.68, 0.80, macroPhase));
        float subBand = smoothstep(0.24, 0.34, fract(vWallUv.y / 3.4)) * (1.0 - smoothstep(0.68, 0.78, fract(vWallUv.y / 3.4)));
        float heightAo = mix(0.80, 1.0, smoothstep(0.0, 12.0, vWallUv.y));
        float vFin = mix(1.0, 0.86 + 0.14 * (0.5 + 0.5 * sin(vWallUv.x * 1.85)), smoothstep(0.25, 0.65, vTowerMix));
        float parapetRim = mix(0.74, 1.0, smoothstep(0.0, 1.4, vWallTop - vWallUv.y));
        baseTint *= mix(1.0, mix(0.82, 0.68, vTowerMix), macroBand * 0.75) * mix(1.0, mix(0.89, 0.84, vTowerMix), subBand * 0.45) * heightAo * vFin * parapetRim;
        diffuseColor.rgb = baseTint;
        float tbGlassRough = 0.0;
        vec2 tbWallBevel = vec2(0.0);
        float wPx = max(length(dFdx(vWallUv)), length(dFdy(vWallUv)));
        float wDetail = 1.0 - smoothstep(0.25, 1.4, wPx);
        float tbFgOldCity = (1.0 - smoothstep(260.0, 450.0, vWallDist)) * wDetail;
        if (wDetail > 0.001) {
          // Dressed Jerusalem limestone ashlar courses
          float rowY = vWallUv.y / 0.44;
          float colX = (vWallUv.x + floor(rowY) * 0.48) / 0.96;
          float rowF = fract(rowY);
          float colF = fract(colX);
          float mortar = max(step(rowF, 0.08), step(colF, 0.05));
          vec3 stoneShade = mix(vec3(1.03), vec3(0.84), mortar * 0.65);
          // Story windows (residential recessed panes vs high-rise curtain bands)
          float storyY = fract(vWallUv.y / 3.4);
          float winX = fract(vWallUv.x / mix(2.5, 2.2, vTowerMix));
          float wLeft = mix(0.22, 0.10, vTowerMix);
          float wRight = mix(0.78, 0.90, vTowerMix);
          float winMask = smoothstep(0.26, 0.30, storyY) * (1.0 - smoothstep(0.72, 0.76, storyY))
            * smoothstep(wLeft, wLeft + 0.04, winX)
            * (1.0 - smoothstep(wRight - 0.04, wRight, winX));
          float groundMask = smoothstep(1.2, 3.0, vWallUv.y);
          float roofMask = smoothstep(0.95, 1.55, vWallTop - vWallUv.y);
          float winBelowTop = step(floor(vWallUv.y / 3.4) * 3.4 + 2.9, vWallTop);
          float tbWinGate = groundMask * roofMask * winBelowTop;
          float tbWinHit = winMask * tbWinGate;
          // Foreground Old City (dist <= 450 m): recessed reveal shadow, crisp sill/lintel bevels, sky reflection & warm interior depth
          float sillBand = smoothstep(0.18, 0.22, storyY) * (1.0 - smoothstep(0.25, 0.29, storyY))
            * smoothstep(wLeft - 0.04, wLeft, winX) * (1.0 - smoothstep(wRight, wRight + 0.04, winX)) * tbWinGate;
          float lintelBand = smoothstep(0.73, 0.77, storyY) * (1.0 - smoothstep(0.81, 0.85, storyY))
            * smoothstep(wLeft - 0.05, wLeft, winX) * (1.0 - smoothstep(wRight, wRight + 0.05, winX)) * tbWinGate;
          float jambL = smoothstep(wLeft - 0.03, wLeft + 0.02, winX) * (1.0 - smoothstep(wLeft + 0.04, wLeft + 0.09, winX))
            * smoothstep(0.26, 0.30, storyY) * (1.0 - smoothstep(0.72, 0.76, storyY)) * tbWinGate;
          float jambR = smoothstep(wRight - 0.09, wRight - 0.04, winX) * (1.0 - smoothstep(wRight - 0.02, wRight + 0.03, winX))
            * smoothstep(0.26, 0.30, storyY) * (1.0 - smoothstep(0.72, 0.76, storyY)) * tbWinGate;
          float topReveal = smoothstep(0.61, 0.73, storyY) * tbWinHit;
          float paneY = clamp((storyY - 0.28) / 0.45, 0.0, 1.0);
          float viewShift = clamp((cameraPosition.y - vTbWorld.y) / max(vWallDist, 12.0), -0.35, 0.35);
          float paraPaneY = clamp(paneY - viewShift * 0.18 * tbFgOldCity, 0.0, 1.0);
          vec3 skyRefl = mix(vec3(0.16, 0.24, 0.34), vec3(0.22, 0.31, 0.42), vTowerMix);
          vec3 warmRoom = vec3(0.12, 0.095, 0.068);
          vec3 fgGlass = mix(warmRoom, skyRefl, smoothstep(0.22, 0.88, paraPaneY)) * mix(1.0, 0.48, topReveal) * mix(1.0, 0.65, max(jambL, jambR));
          vec3 glassCol = mix(mix(vec3(0.055, 0.075, 0.095), vec3(0.085, 0.135, 0.195), vTowerMix), fgGlass, tbFgOldCity);
          vec3 wallStone = diffuseColor.rgb * stoneShade;
          wallStone *= mix(1.0, 1.10, sillBand * tbFgOldCity);
          wallStone *= mix(1.0, 0.84, max(lintelBand * 0.45, max(jambL, jambR) * 0.65) * tbFgOldCity);
          tbGlassRough = tbWinHit * wDetail * mix(mix(0.45, 0.78, tbFgOldCity), 1.0, vTowerMix);
          tbWallBevel = vec2(
            (jambL - jambR) * 0.42 + (step(colF, 0.08) - step(0.92, colF)) * 0.12,
            (sillBand * 0.52 - lintelBand * 0.48 - topReveal * 0.28) + (step(rowF, 0.12) - step(0.88, rowF)) * 0.16
          ) * tbFgOldCity;
          vec3 facade = mix(wallStone, glassCol, tbWinHit * mix(0.78, 0.88, vTowerMix));
          diffuseColor.rgb = mix(diffuseColor.rgb, facade, wDetail);
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec3 tbWGeoN = normalize(normal);
        vec3 tbWDpx = dFdx(-vViewPosition);
        vec3 tbWDpy = dFdy(-vViewPosition);
        vec2 tbWDux = dFdx(vWallUv);
        vec2 tbWDuy = dFdy(vWallUv);
        if (abs(tbWallBevel.x) + abs(tbWallBevel.y) > 0.001) {
          vec3 tbWR1 = cross(tbWDpy, tbWGeoN);
          vec3 tbWR2 = cross(tbWGeoN, tbWDpx);
          float tbWDet = dot(tbWDpx, tbWR1);
          float tbWOk = smoothstep(1e-6, 1e-4, abs(tbWDet));
          vec3 tbWT = normalize((tbWR1 * tbWDux.x + tbWR2 * tbWDuy.x) * sign(tbWDet) / max(abs(tbWDet), 1e-6) + vec3(1e-6, 0.0, 0.0));
          vec3 tbWB = normalize((tbWR1 * tbWDux.y + tbWR2 * tbWDuy.y) * sign(tbWDet) / max(abs(tbWDet), 1e-6) + vec3(0.0, 1e-6, 0.0));
          normal = normalize(normal + (tbWT * tbWallBevel.x + tbWB * tbWallBevel.y) * (0.34 * tbWOk));
        }`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.24, tbGlassRough);`)
      .replace('#include <fog_fragment>', /* glsl */ `#ifdef USE_FOG
        // Match terrain directional sky horizon haze (tbHorizon) and stratify ALL distant tall slabs in daylight.
        vec3 tbRay = vTbWorld - cameraPosition;
        float tbDist = length(tbRay);
        vec3 tbDir = tbRay / max(tbDist, 1e-6);
        vec3 tbAir = tbHorizon(tbDir);
        float tbFogLuma = dot(tbAir, vec3(0.2126, 0.7152, 0.0722));
        float tbNight = 1.0 - smoothstep(0.03, 0.14, tbFogLuma);
        float tbDay = smoothstep(0.28, 0.55, tbFogLuma);
        float tbDistMask = smoothstep(380.0, 1450.0, vWallDist);
        float tbDayHeight = smoothstep(6.0, 38.0, vWallUv.y);
        float tbDayVert = 0.90 + 0.10 * (0.5 + 0.5 * sin(vWallUv.x * 0.42 + floor(vWallUv.y / 3.4) * 0.13));
        vec3 tbDayStrat = mix(vec3(1.00, 0.97, 0.92), vec3(0.82, 0.87, 0.94), tbDayHeight);
        float tbSlabMask = smoothstep(14.0, 26.0, vWallTop);
        float tbDayBandMask = tbDay * tbDistMask * max(smoothstep(0.25, 0.65, vTowerMix), tbSlabMask * 0.72);
        float tbBandGain = mix(0.84, 0.78, vTowerMix);
        gl_FragColor.rgb *= mix(vec3(1.0), tbDayStrat * tbDayVert * tbBandGain, tbDayBandMask);
        gl_FragColor.rgb *= mix(1.0, 0.24, tbNight * tbDistMask * (0.70 + 0.30 * vTowerMix));
        float tbHaze = 1.0 - exp(-fogDensity * fogDensity * tbDist * tbDist);
        float tbOuterSlabFade = tbDay * smoothstep(3200.0, 4250.0, vWallDist) * (1.0 - smoothstep(0.25, 0.65, vTowerMix)) * 0.32;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tbAir, min(1.0, tbHaze + tbOuterSlabFade));
        // Soft post-fog clamp: twilight towers dissolve into lavender horizon haze instead of black cutouts; deep night stays crisp.
        float tbPostMask = tbNight * tbDistMask;
        float tbNightCap = mix(0.42, 0.14, tbNight);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, tbAir * tbNightCap), tbPostMask * 0.96);
        // Multi-temperature evening/twilight lit windows (warm residential tungsten + cool-warm office towers).
        vec2 tbWinScale = vec2(vWallUv.x / mix(3.2, 4.0, vTowerMix), vWallUv.y / 3.4);
        vec2 tbWinCell = floor(tbWinScale);
        vec2 tbWinF = fract(tbWinScale);
        float tbWinHash = fract(sin(dot(tbWinCell, vec2(127.1, 311.7))) * 43758.5453);
        float tbFloorHash = fract(sin(tbWinCell.y * 91.7 + 17.3) * 14375.3);
        float tbLit = step(mix(0.83, 0.80, vTowerMix), tbWinHash) * step(0.22, tbFloorHash);
        float tbDot = smoothstep(0.22, 0.34, tbWinF.y) * (1.0 - smoothstep(0.66, 0.78, tbWinF.y))
          * smoothstep(0.20, 0.32, tbWinF.x) * (1.0 - smoothstep(0.68, 0.80, tbWinF.x));
        float tbWinDist = smoothstep(70.0, 200.0, vWallDist) * (1.0 - smoothstep(2400.0, 4600.0, vWallDist));
        float tbNightRoof = smoothstep(0.95, 1.55, vWallTop - vWallUv.y) * step(floor(vWallUv.y / 3.4) * 3.4 + 2.9, vWallTop);
        float tbWinGain = tbNight * smoothstep(1.8, 5.5, vWallUv.y) * tbNightRoof * tbWinDist * tbLit * tbDot;
        vec3 tbWinCol = mix(vec3(1.0, 0.58, 0.18), vec3(0.88, 0.84, 0.74), vTowerMix * step(0.55, fract(tbWinHash * 7.13)));
        gl_FragColor.rgb += tbWinCol * tbWinGain * mix(0.82, 1.15, vTowerMix) * (0.65 + 0.35 * tbWinHash);
      #endif`);
  };
  mat.customProgramCacheKey = () => 'modern-aerial-wall';
  return mat;
}
/** How far a coarse shape strays from the full one, in metres: about 1.5 px at 700 m on a phone, and twice that in the coarser one. */
const FAR_CELLS = [1.2, 2.6] as const;
/** Metres from which a phone draws the first and the second coarse shape. On a desktop the city keeps its full shapes. */
const FAR_FROM: Partial<Record<QualityPreset, readonly [number, number]>> = { ultra_low: [200, 360], low: [260, 440], medium: [420, 760] };
/** Who stands on Har HaBayis, or up to 40 m above it, sees of the city only the tops that rise over the walls. In metres. */
const ON_THE_MOUNT = new THREE.Box3(new THREE.Vector3(-120, -2, -120), new THREE.Vector3(120, 40, 120));
/** Below this count of triangles a coarse shape saves less than it costs. */
const FAR_SHAPE_MIN = 1200;
/** Houses of the quarters, and the merged masonry of walls, palaces, streets and pools. Unit boxes that are stretched to size stay out. */
const FAR_SHAPE_NAMES = /^(?:sheni|rishon|ezra|mishneh|broad-wall)-|^herodian-(?:stone-|estimated-walls|recesses|tabernae)|^ir-david-(?:herodian|rishon)-/;

/**
 * The coarse shapes of the city for the view from afar. A house has windows, ledges and stairs of 472 triangles; at 900 m that is a few
 * pixels. With coarse shapes all of Yerushalayim fits the share of the triangle budget that a phone keeps for it (`SKYLINE_SHARE`).
 * The mesh stays the same one and only its geometry changes, so the visibility set, a tap and the sources see one city.
 */
class FarShapes {
  private readonly parts: { mesh: THREE.Mesh; full: THREE.BufferGeometry; coarse?: readonly THREE.BufferGeometry[] }[] = [];
  /** The sectors of one quarter share their house, so they share its coarse shapes. */
  private readonly shapes = new Map<THREE.BufferGeometry, readonly THREE.BufferGeometry[]>();
  private readonly box = new THREE.Box3();
  /** The place and the quality of the last choice. */
  private readonly from = new THREE.Vector3(Infinity, Infinity, Infinity);
  private quality?: QualityPreset;

  constructor(root: THREE.Object3D) {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !FAR_SHAPE_NAMES.test(mesh.name) || this.count(mesh, mesh.geometry) < FAR_SHAPE_MIN) return;
      const full = mesh.geometry;
      const { raycast } = mesh;
      // A tap finds the source of the full wall by the number of its face.
      mesh.raycast = (ray, hits) => {
        const shown = mesh.geometry;
        mesh.geometry = full;
        raycast.call(mesh, ray, hits);
        mesh.geometry = shown;
      };
      this.parts.push({ mesh, full });
    });
  }

  private count(mesh: THREE.Mesh, { index, attributes }: THREE.BufferGeometry): number {
    return ((index ?? attributes.position!).count / 3) * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
  }

  /** Make the coarse shapes that this quality needs. The city calls it while it loads, so that no later frame waits for them. */
  prepare(quality: QualityPreset): void {
    if (!FAR_FROM[quality]) return;
    for (const part of this.parts) {
      part.coarse = this.shapes.get(part.full);
      if (!part.coarse) this.shapes.set(part.full, part.coarse = FAR_CELLS.map((cell) => simplifyGeometry(part.full, cell)));
    }
  }

  /** Give each part the shape for its distance. The coarse shapes start nearer by for who is on the mount, and if the parts are too many for their share of the budget. */
  update(eye: THREE.Vector3, quality: QualityPreset): void {
    // A step of less than a metre changes nothing.
    if (quality === this.quality && this.from.distanceToSquared(eye) < 1) return;
    this.quality = quality;
    this.from.copy(eye);
    const from = FAR_FROM[quality];
    const share = from ? TRIANGLE_BUDGETS[quality] * SKYLINE_SHARE : Infinity;
    for (const nearer of ON_THE_MOUNT.containsPoint(eye) ? [0.5] : [1, 0.75, 0.5]) {
      let total = 0;
      for (const { mesh, full, coarse } of this.parts) {
        const instanced = mesh as THREE.InstancedMesh;
        if (instanced.isInstancedMesh && !instanced.boundingBox) instanced.computeBoundingBox();
        if (!full.boundingBox) full.computeBoundingBox();
        const away = this.box.copy(instanced.isInstancedMesh ? instanced.boundingBox! : full.boundingBox!).applyMatrix4(mesh.matrixWorld).distanceToPoint(eye);
        const level = from && coarse ? from.filter((metres) => away > metres * nearer).length : 0;
        mesh.geometry = level ? coarse![level - 1]! : full;
        total += this.count(mesh, mesh.geometry);
      }
      if (total <= share) return;
    }
  }

  dispose(): void {
    for (const { mesh, full } of this.parts) mesh.geometry = full;
    for (const coarse of this.shapes.values()) for (const shape of coarse) shape.dispose();
  }
}

// ---------------------------------------------------------------------------
// Main City Controller Builder
// ---------------------------------------------------------------------------

export function buildJerusalemCity(
  materials: MaterialLibrary,
  opts: JerusalemCityOptions = {},
): JerusalemCityController {
  return drain(buildJerusalemCitySteps(materials, opts));
}

/** The same city, built one part at a time. */
export function* buildJerusalemCitySteps(
  materials: MaterialLibrary,
  opts: JerusalemCityOptions = {},
): Steps<JerusalemCityController> {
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
  const run = opts.run ?? drain;
  const noPtLights = (mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  };
  const distantMatCache = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const distantMat = (
    src: THREE.MeshStandardMaterial,
    linkKey?: Parameters<MaterialLibrary['linkClone']>[0],
    linkOpts?: Parameters<MaterialLibrary['linkClone']>[2],
  ): THREE.MeshStandardMaterial => {
    let m = distantMatCache.get(src);
    if (!m) {
      m = src.clone();
      m.name = `${src.name} (distant city)`;
      m.onBeforeCompile = src.onBeforeCompile;
      m.customProgramCacheKey = src.customProgramCacheKey;
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
      if (linkKey) {
        own({ dispose: materials.linkClone(linkKey, m, linkOpts) });
      }
      distantMatCache.set(src, m);
      own(m);
    }
    return m;
  };

  // Shared distant materials (point-light free for fast fragment shader)
  const estimatedWallMat = own(noPtLights(materials.jerusalemLimestone.clone()));
  estimatedWallMat.name = 'city-estimated-wall-trace';
  estimatedWallMat.color.setHex(0xece6d8);
  estimatedWallMat.roughness = 0.95;
  estimatedWallMat.metalness = 0;
  estimatedWallMat.side = THREE.FrontSide;
  estimatedWallMat.normalScale.set(0.32, 0.32);
  own({ dispose: materials.linkClone('jerusalemLimestone', estimatedWallMat, { preserveColor: true, preserveRoughness: true, preserveMetalness: true, preserveNormalScale: true }) });
  const domeMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-plaster-dome', color: 0xf4efe4, roughness: 0.88, metalness: 0,
  })));
  const springWater = {
    mapping: 'world',
    scale: [2.2, 2.2],
    flow: [0.03, 0.01],
    ripple: 0.16,
    foam: 0.02,
    clarity: 0.76,
    deepColor: '#125a6a',
    shallowColor: '#76cfd4',
    floorColor: '#263336',
  } satisfies Parameters<typeof createPropheticWaterMaterial>[0];
  const waterMat = createPropheticWaterMaterial({ ...springWater, doubleSide: false, noPointLights: true });
  waterMat.name = 'city-spring-water';
  own(waterMat);
  const basinWaterMat = createPropheticWaterMaterial({ ...springWater, doubleSide: false, noPointLights: true, clarity: 2.6, deepColor: '#0d4653', shallowColor: '#4fa3a8' });
  basinWaterMat.name = 'city-basin-water';
  own(basinWaterMat);
  const steelWhiteMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-steel', color: 0xf4f1ea, roughness: 0.45, metalness: 0.25,
  })));
  const darkSlateMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-slate', color: 0x26282e, roughness: 0.78, metalness: 0.14,
  })));
  const goldDomeMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-modern-gold-dome', color: 0xd9a73e, roughness: 0.28, metalness: 0.78,
  })));

  // Reference anchor to ensure HERODIAN_WORLD_METERS stays cleanly synchronized
  void HERODIAN_WORLD_METERS;
  void pointDist;

  const rishonEarthRoofMat = own(packedEarth());
  rishonEarthRoofMat.name = 'ir-david-rishon-earth-roof';

  // Pale plaster over limestone. The water above it does the darkening.
  const poolFloorMat = materials.jerusalemLimestone.clone();
  poolFloorMat.name = 'ir-david-shiloach-pool-floor';
  poolFloorMat.color.multiply(new THREE.Color(0xdfe3db));
  poolFloorMat.roughness = 0.92;
  poolFloorMat.metalness = 0;
  poolFloorMat.side = THREE.FrontSide;
  noPtLights(poolFloorMat);
  own({ dispose: materials.linkClone('jerusalemLimestone', poolFloorMat, { preserveColor: true, preserveRoughness: true, preserveMetalness: true }) });
  own(poolFloorMat);

  const paveCurbAoMat = own(noPtLights(materials.courtyardPavement.clone()));
  paveCurbAoMat.name = 'pilgrimage-pave-curb-ao';
  paveCurbAoMat.onBeforeCompile = materials.courtyardPavement.onBeforeCompile;
  paveCurbAoMat.customProgramCacheKey = materials.courtyardPavement.customProgramCacheKey;
  paveCurbAoMat.vertexColors = true;
  paveCurbAoMat.side = THREE.FrontSide;
  enableFlagstoneRelief(paveCurbAoMat);
  own({ dispose: materials.linkClone('courtyardPavement', paveCurbAoMat) });

  // Lazy Archaeological Ir David Landmark Groups (registered in `pickable` under `quarters`)
  const landmarkMats: LandmarkMaterials = {
    limestone: distantMat(materials.jerusalemLimestone, 'jerusalemLimestone'),
    pave: distantMat(materials.courtyardPavement, 'courtyardPavement'),
    paveAo: paveCurbAoMat,
    earthRoof: rishonEarthRoofMat,
    shish: distantMat(materials.avneiShish, 'avneiShish'),
    cedar: distantMat(materials.lebanonCedar, 'lebanonCedar'),
    water: waterMat,
    basinWater: basinWaterMat,
    poolFloor: distantMat(poolFloorMat, 'jerusalemLimestone', { preserveColor: true, preserveRoughness: true, preserveMetalness: true }),
  };
  enableFlagstoneRelief(landmarkMats.pave as THREE.MeshStandardMaterial);
  const roads: CityRoads = { ezra: [], herodian: [], spur: [], markets: [] };
  yield;
  const tunnel = own(yield* buildChizkiyahuTunnelSteps());
  pickable.add(tunnel.group);
  yield;
  const landmarks = buildArchaeologicalLandmarks(pickable, landmarkMats, roads, own);
  yield;
  const pilgrims = buildJerusalemPilgrims(materials, terrainHeightAt, roads);
  quarters.add(pilgrims.group);
  yield;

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
    const mesh = own(new THREE.InstancedMesh(geo, mat, matrices.length));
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

  // Cultivated shelves on the western face of Har HaZeisim. Trace each
  // contour from its seed, skipping gullies rather than bridging them.
  const fieldStones: THREE.Matrix4[] = [], tones: THREE.Color[] = [];
  const fieldRand = seededRandom(748);
  // Muted olive-earth limestone tones so Har HaZeisim shelves blend with the slope instead of reading as boxy tan walls.
  const terracePalette = [0xb6aa8f, 0xa2967d, 0xc0b49b, 0x8f846e];
  const terraceStep = 5.5;
  for (const [x0, z0, rows] of [[335, -175, 5], [394, -20, 6], [353, 140, 4], [468, 225, 5]]) {
    for (let row = 0; row < rows; row++) {
      const seed = x0 + row * 15;
      const level = terrainHeightAt(seed, z0);
      let x = seed;
      for (let z = z0; z < z0 + 85 + row * 5; z += terraceStep) {
        const gradient = (terrainHeightAt(x + 2, z) - terrainHeightAt(x - 2, z)) / 4;
        if (gradient < 0.08) break;
        const dx = THREE.MathUtils.clamp((level - terrainHeightAt(x, z + terraceStep)) / gradient, -2.5, 2.5);
        const y = terrainHeightAt(x + dx / 2, z + terraceStep / 2);
        if (Math.abs(y - level) < 1.2 && fieldRand() > 0.045) {
          dummy.position.set(x + dx / 2, y - 0.55, z + terraceStep / 2);
          dummy.rotation.set(
            (fieldRand() - 0.5) * 0.05,
            Math.atan2(dx, terraceStep),
            (fieldRand() - 0.5) * 0.05,
          );
          dummy.scale.set(0.85, 1.5 + fieldRand() * 0.45, Math.hypot(dx, terraceStep) + 0.28);
          dummy.updateMatrix();
          fieldStones.push(dummy.matrix.clone());
          const hex = terracePalette[Math.floor(fieldRand() * terracePalette.length)]!;
          const c = new THREE.Color(hex);
          c.multiplyScalar(0.9 + fieldRand() * 0.18);
          tones.push(c);
        }
        x += dx;
      }
    }
  }
  // The visibility set owns `visible` of each mesh, so the era switches this group.
  const hillside = new THREE.Group();
  hillside.name = 'kidron-hillside';
  quarters.add(hillside);
  const terraces = makeBatch(hillside, 'kidron-dry-stone-terraces', own(terraceUnitGeometry()),
    landmarkMats.limestone, fieldStones, tones);
  yield;

  // Lazy Ancient Jerusalem Groups (Bayis Rishon, Ezra, and Herodian Bayis Sheni)
  // -------------------------------------------------------------------------
  const irDavidRidgeGroup = new THREE.Group();
  irDavidRidgeGroup.name = 'ir-david-ridge-houses';
  const herodianCityGroup = new THREE.Group();
  const herodianDetails = new THREE.Group();
  herodianDetails.name = 'herodian-city-landmarks';
  pickable.add(herodianDetails);
  herodianCityGroup.name = 'herodian-outer-city';
  quarters.add(irDavidRidgeGroup, herodianCityGroup);

  let ancientStoneMat: THREE.MeshStandardMaterial | undefined;
  let roofMat: THREE.MeshStandardMaterial | undefined;
  let flatGeo: THREE.BufferGeometry | undefined;
  let flatFarGeo: THREE.BufferGeometry | undefined;
  let domeGeo: THREE.BufferGeometry | undefined;
  let villaGeo: THREE.BufferGeometry | undefined;
  let hipRoofGeo: THREE.BufferGeometry | undefined;
  let ridgeBuilt = false;
  let herodianBuilt = false;
  let herodianLoad: Promise<void> | null = null;
  let tabernaeHighGroup: THREE.Group | null = null;
  let tabernaeLampMat: THREE.MeshStandardMaterial | null = null;
  /** The letters on the tomb of the Bnei Chezir. The stone is drawn at once and they follow. */
  let inscriptionLoad: Promise<void> | null = null;

  const ensureAncientAssets = () => {
    if (!ancientStoneMat) {
      const tex = own(createCityFacadeTexture());
      ancientStoneMat = own(noPtLights(new THREE.MeshStandardMaterial({
        name: 'city-ancient-limestone', map: tex, color: 0xffffff, roughness: 0.92, metalness: 0,
      })));
      roofMat = own(noPtLights(new THREE.MeshStandardMaterial({
        name: 'city-terracotta', color: 0xffffff, roughness: 0.85, metalness: 0,
      })));
      flatGeo = own(flatHouseGeometry());
      flatFarGeo = own(flatFarHouseGeometry());
      domeGeo = own(roofDomeGeometry());
      villaGeo = own(villaBodyGeometry());
      hipRoofGeo = own(hipRoofGeometry());
    }
  };

  // Spatial hash grid for O(1) collision checks during ancient house placement (cell >= 2 * maxRadius).
  const HASH_CELL = 56;
  const ancientGrid = new Map<number, Array<[number, number, number]>>();
  const hashKey = (cx: number, cz: number): number => (cx + 4096) * 8192 + (cz + 4096);
  const ancientRand = seededRandom(2026);

  const tryPlaceAncient = (
    x: number, z: number, w: number, h: number, d: number, yaw: number, onRidge = false,
  ): { mat: THREE.Matrix4; c: THREE.Color; tone: number } | null => {
    const pad = Math.hypot(w, d) * 0.52 + 2.5;
    if (!isAncientCityClear(x, z, pad) || !isWithinWalls(x, z, w, d, yaw, onRidge)) return null;
    // Also verify all rotated footprint corners and edge midpoints stay clear of scaled viaducts, walls, and landmarks.
    const cosF = Math.cos(yaw);
    const sinF = Math.sin(yaw);
    for (const sx of [-0.5 * w, 0, 0.5 * w]) {
      for (const sz of [-0.5 * d, 0, 0.5 * d]) {
        const px = x + sx * cosF + sz * sinF;
        const pz = z - sx * sinF + sz * cosF;
        if (!isAncientCityClear(px, pz, 1.5)) return null;
      }
    }
    const rad = Math.hypot(w, d) * 0.52 + 1.8;
    const cx = Math.floor(x / HASH_CELL);
    const cz = Math.floor(z / HASH_CELL);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = ancientGrid.get(hashKey(cx + dx, cz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i]!;
          const ex = x - p[0], ez = z - p[1];
          const minD = rad + p[2];
          if (ex * ex + ez * ez < minD * minD) return null;
        }
      }
    }
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let maxGroundY = gradedTerrainHeightAt(x, z);
    let minGroundY = Math.min(polarGridMinHeightAt(x, z), drawnTerrainHeightAt(x, z, false), drawnTerrainHeightAt(x, z, true));
    for (const sx of [-0.5 * w, 0.5 * w]) {
      for (const sz of [-0.5 * d, 0.5 * d]) {
        const px = x + sx * cosY + sz * sinY;
        const pz = z - sx * sinY + sz * cosY;
        maxGroundY = Math.max(maxGroundY, gradedTerrainHeightAt(px, pz));
        minGroundY = Math.min(minGroundY, polarGridMinHeightAt(px, pz), drawnTerrainHeightAt(px, pz, false), drawnTerrainHeightAt(px, pz, true));
      }
    }
    // Not on the floor of the Kidron, in the basin of the Shiloach, or on an extreme cliff drop.
    if (minGroundY < SHILOACH.rim - 1.5 || maxGroundY - minGroundY > 5.2) return null;
    const key = hashKey(cx, cz);
    const cell = ancientGrid.get(key);
    if (cell) cell.push([x, z, rad]);
    else ancientGrid.set(key, [[x, z, rad]]);

    dummy.position.set(x, maxGroundY + 0.15, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();

    // 5-stop authentic Judean limestone palette (Meleke honey, cream, pale ochre, weathered tan, soft sandstone)
    const r = ancientRand();
    const hex = r < 0.25 ? 0xdfd1b1 : r < 0.50 ? 0xebe3d2 : r < 0.70 ? 0xd4bc92 : r < 0.88 ? 0xc4ad88 : 0xd2b18d;
    const tone = 0.88 + ancientRand() * 0.18;
    const tintShift = (ancientRand() - 0.5) * 0.06;
    const c = new THREE.Color(hex);
    c.setRGB(c.r * tone * (1 + tintShift), c.g * tone, c.b * tone * (1 - tintShift));
    return { mat, c, tone };
  };

  let quality: QualityPreset = 'medium';
  /** By the root of each part of the city that has them. */
  const farShapes = new Map<THREE.Object3D, FarShapes>();
  let initialized = false;
  const registerLazySubtree = (subtree: THREE.Group): void => {
    const shapes = own(new FarShapes(subtree));
    shapes.prepare(quality);
    farShapes.set(subtree, shapes);
    if (initialized) opts.onModernReady?.(subtree);
  };

  const ensureRidgeBuilt = (): void => {
    if (ridgeBuilt) return;
    ridgeBuilt = true;
    ensureAncientAssets();
    const ridgeMatrices: THREE.Matrix4[] = [];
    const ridgeColors: THREE.Color[] = [];
    const ridgeDomeMats: THREE.Matrix4[] = [];
    const ridgeDomeCols: THREE.Color[] = [];

    // A. Historic Ir David Eastern Spur houses (z = 278..672): from the Ophel (-52..+94) down the narrow ridge (-40..+12)
    for (let tries = 0; tries < 2400 && ridgeMatrices.length < 130; tries++) {
      const z = 278 + Math.pow(ancientRand(), 0.9) * 394;
      const westEdge = -52 + (z - 278) * 0.04;
      const eastEdge = 94 - Math.min(82, Math.max(0, z - 360));
      const x = westEdge + ancientRand() * (eastEdge - westEdge);
      const w = 6.2 + ancientRand() * 5.6;
      const d = 6.0 + ancientRand() * 5.6;
      const h = 4.4 + ancientRand() * 4.4;
      const yaw = (Math.floor(ancientRand() * 4) * Math.PI) / 2 + (ancientRand() - 0.5) * 0.22;
      const placed = tryPlaceAncient(x, z, w, h, d, yaw, true);
      if (!placed) continue;
      ridgeMatrices.push(placed.mat);
      ridgeColors.push(placed.c);
      if (ancientRand() < 0.22) {
        ridgeDomeMats.push(placed.mat);
        ridgeDomeCols.push(new THREE.Color().setRGB(0.88 * placed.tone, 0.83 * placed.tone, 0.72 * placed.tone));
      }
    }

    makeBatch(irDavidRidgeGroup, 'ir-david-houses', flatGeo!, ancientStoneMat!, ridgeMatrices, ridgeColors);
    makeBatch(irDavidRidgeGroup, 'ir-david-domes', domeGeo!, domeMat, ridgeDomeMats, ridgeDomeCols);
    registerLazySubtree(irDavidRidgeGroup);
  };

  // Late-monarchy alternative. Keep its layout and random sequence independent
  // of the Herodian districts, regardless of the order visitors change eras.
  let broadWallEnabled = true;
  let rishonBroadWallGroup: THREE.Group | undefined;
  function buildRishonBroadWall(): THREE.Group {
    const district = new THREE.Group();
    district.name = 'rishon-broad-wall-and-mishneh';
    const tile = TILE_METERS.jerusalemLimestone;
    const wall: THREE.BufferGeometry[] = [];
    const rand = seededRandom(701);
    const cx = -390.8, cz = 222.3;
    const west = cx - 65 / 2, east = cx + 65 / 2;
    // The exposed 65 m section. Seat short courses separately on the slope.
    // Recess the rubble core behind staggered fieldstone faces.
    for (let i = 0; i < 26; i++) {
      const x = west + i * 2.5;
      const y = terrainHeightAt(x + 1.25, cz);
      const foot = footprintTerrainMin(x, x + 2.5, cz - 3.5, cz + 3.5) - 1;
      addBoxMeshPart(wall, x, x + 2.5, foot, y + 4, cz - 3.4, cz + 3.4, tile);
      for (const side of [-1, 1]) for (let course = -2; course < 8; course++) {
        const level = y + course * 0.5;
        const joint = 1.25 + (course % 2 ? 0.38 : -0.38) + (rand() - 0.5) * 0.4;
        for (const [a, b] of [[0, joint], [joint, 2.5]]) {
          const face = cz + side * (3.45 + rand() * 0.05);
          addBoxMeshPart(wall, x + a + 0.012, x + b - 0.012, level, level + 0.48,
            cz + side * 3.3, face, tile);
        }
      }
    }
    // Pale stepped-ashlar projected returns tie the excavated 65 m Broad Wall into the Western Hill crest.
    const projected: THREE.BufferGeometry[] = [];
    const returns = [
      [[east, cz], [-268, 211], [-153, 222], [-54, 222]],
      [[west, cz], [-480, 230], [-519, 257], [-532, 320], [-519, 383],
        [-481, 424], [-401, 452], [-278, 466], [-160, 481], [-64, 480]],
    ];
    for (const path of returns) for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], [tx, tz] = path[i];
      addEstimatedWallSegment(projected, x, z, tx, tz, 3.6, 3.6, tile, 3, 4);
    }
    const masonry = makeMergedMesh('broad-wall-excavated', wall, landmarkMats.limestone, 'broad_wall', true)!;
    own(masonry.geometry);
    district.add(masonry);
    const trace = makeMergedMesh('broad-wall-estimated-trace', projected, estimatedWallMat, 'broad_wall', false);
    if (trace) {
      own(trace.geometry);
      district.add(trace);
    }
    // Avigad's massive 8.2 m-high Israelite Tower bastion abutting the eastern Broad Wall line
    const towerParts: THREE.BufferGeometry[] = [];
    const itx = east + 44, itz = cz - 2;
    const ity = terrainHeightAt(itx, itz);
    const itFoot = footprintTerrainMin(itx - 7, itx + 7, itz - 7, itz + 7) - 4;
    addBoxMeshPart(towerParts, itx - 6.2, itx + 6.2, itFoot, ity + 8.2, itz - 6.2, itz + 6.2, tile);
    const israeliteTower = makeMergedMesh('rishon-israelite-tower', towerParts, landmarkMats.limestone, 'babylonian_siege_586_synchronisms', true);
    if (israeliteTower) {
      own(israeliteTower.geometry);
      district.add(israeliteTower);
    }

    // One four-room prototype. Two long side rooms flank an open court
    // with stone piers. A transverse room closes the uphill end. Deep -10.5 m skirt seats cleanly across fine & coarse terrain.
    const parts: THREE.BufferGeometry[] = [];
    addBoxMeshPart(parts, -5, 5, -10.5, 0, -6, 6, tile);
    addBoxMeshPart(parts, -5, 5, 0, 3.8, -6, -2.7, tile);
    addBoxMeshPart(parts, -5, 5, 3.8, 4.24, -6, -5.7, tile);
    for (const s of [-1, 1]) {
      addBoxMeshPart(parts, s * 2, s * 5, 0, 3.25, -2.7, 6, tile);
      addBoxMeshPart(parts, s * 4.7, s * 5, 3.25, 3.68, -2.7, 6, tile);
      addBoxMeshPart(parts, s * 1.5, s * 2.1, 2.93, 3.25, -2.7, 6, tile);
      for (const v of [-1.7, 1.7, 5.5]) addBoxMeshPart(parts, s * 1.54, s * 1.96, 0, 2.93, v - 0.22, v + 0.22, tile);
      addBoxMeshPart(parts, s * 0.84, s * 2, 0, 1.75, 5.6, 6, tile);
    }
    const house = own(indexExact(mergeGeometries(parts, false)!));
    for (const part of parts) part.dispose();
    const houses: THREE.Matrix4[] = [], colors: THREE.Color[] = [];
    // Local lanes bend with the hillside. Pairs of rows face one another
    // across a shared lane. Vary the end houses to face the cross streets.
    const blocks = [
      [-451, 272, 0.15], [-370, 266, -0.08], [-289, 263, -0.18],
      [-462, 354, -0.13], [-377, 355, 0.19], [-291, 349, -0.08],
    ];
    for (const [bx, bz, bearing] of blocks) {
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
        const dx = (col - 1.5) * 15.8 + rand() - 0.5;
        const dz = (row - 1.5) * 16 + (row % 2 ? 0.4 : -0.4) + rand() - 0.5;
        const x = bx + dx * Math.cos(bearing) + dz * Math.sin(bearing);
        const z = bz - dx * Math.sin(bearing) + dz * Math.cos(bearing);
        const entry = (col === 0 || col === 3) && rand() < 0.55
          ? (col === 0 ? -1 : 1) * Math.PI / 2 : (row % 2 ? Math.PI : 0);
        const yaw = bearing + entry + (rand() - 0.5) * 0.1;
        const w = 0.9 + rand() * 0.25, d = 0.9 + rand() * 0.22;
        let y = gradedTerrainHeightAt(x, z);
        for (const u of [-5 * w, 5 * w]) for (const v of [-6 * d, 6 * d]) {
          y = Math.max(y, gradedTerrainHeightAt(x + u * Math.cos(yaw) + v * Math.sin(yaw),
            z - u * Math.sin(yaw) + v * Math.cos(yaw)));
        }
        houses.push(new THREE.Matrix4().makeRotationY(yaw)
          .scale(new THREE.Vector3(w, 0.9 + rand() * 0.4, d)).setPosition(x, y + 0.18, z));
        colors.push(new THREE.Color().setHSL(0.095 + rand() * 0.025, 0.26, 0.76 + rand() * 0.2));
      }
    }
    makeBatch(estimatedParts(district, 'broad_wall'), 'mishneh-four-room-houses', house, landmarkMats.limestone, houses, colors);
    pickable.add(district);
    registerLazySubtree(district);
    return district;
  }

  // Archaeological context, in world metres. These are illustrative elevations
  // and footprints, not surveyed plans. Keep all of them on the Sheni subtree.
  function* buildHerodianDetails(): Steps<void> {
    const stone: THREE.BufferGeometry[] = [];
    const water: THREE.BufferGeometry[] = [];
    type StoneSpanEntry = { parts: THREE.BufferGeometry[]; source: string };
    const southStone: StoneSpanEntry[] = [];
    const westStone: StoneSpanEntry[] = [];
    const eastNorthStone: StoneSpanEntry[] = [];
    const allWater: THREE.BufferGeometry[] = [];
    const allOpenings: THREE.BufferGeometry[] = [];
    const tile = TILE_METERS.jerusalemLimestone;
    const block = (x: number, z: number, w: number, d: number, bottom: number, top: number,
      target = stone, yaw = 0) =>
      addBoxMeshPart(target, x - w / 2, x + w / 2, bottom, top, z - d / 2, z + d / 2, tile, yaw);
    const dressed = (g: THREE.BufferGeometry, into = stone) => {
      const mapped = applyBoxUV(g, tile);
      if (mapped !== g) g.dispose();
      into.push(mapped);
    };
    const flush = (name: string, source: string, parts = stone, material = landmarkMats.limestone, estimated = false) => {
      const mesh = makeMergedMesh(name, parts, material, estimated ? undefined : source, true);
      parts.length = 0;
      if (!mesh) return;
      own(mesh.geometry);
      (estimated ? estimatedParts(herodianDetails, source) : herodianDetails).add(mesh);
    };
    const stash = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
      if (!src.length) return;
      dst.push(...src);
      src.length = 0;
    };
    const stashSpan = (src: THREE.BufferGeometry[], dst: StoneSpanEntry[], source: string) => {
      if (!src.length) return;
      dst.push({ parts: [...src], source });
      src.length = 0;
    };
    // A level court must clear the uphill rock as well as meet the downhill
    // slope. Sample the interior too, especially across the wide reservoir.
    const platform = (x: number, z: number, w: number, d: number, lift = 0.4) => {
      let high = -Infinity, low = Infinity;
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
        const y = terrainHeightAt(x + w * (i / 8 - 0.5), z + d * (j / 8 - 0.5));
        high = Math.max(high, y);
        low = Math.min(low, y);
      }
      block(x, z, w, d, low - 3, high + lift);
      return high + lift;
    };
    const shafts: THREE.Matrix4[] = [];
    const column = (x: number, z: number, y: number, h: number, r = 0.3) => {
      const foot = r * 2.6;
      block(x, z, foot, foot, y, y + r * 0.72);
      shafts.push(new THREE.Matrix4().makeScale(r, h - r * 1.5, r).setPosition(x, y + h / 2, z));
      block(x, z, foot, foot, y + h - r * 0.8, y + h);
    };
    const row = (x: number, z: number, y: number, h: number, dx: number, dz: number, count: number) => {
      for (let i = 0; i <= count; i++) column(x + dx * i / count, z + dz * i / count, y, h);
      block(x + dx / 2, z + dz / 2, Math.abs(dx) + 0.9, Math.abs(dz) + 0.9, y + h, y + h + 0.54);
    };
    const batch = (name: string, source: string, geometry: THREE.BufferGeometry, material: THREE.Material,
      matrices: THREE.Matrix4[], colors = [0xffffff], estimated = false) => {
      const mesh = makeBatch(estimated ? estimatedParts(herodianDetails, source) : herodianDetails, name, geometry, material, matrices,
        matrices.map((_, i) => new THREE.Color(colors[i % colors.length])));
      if (mesh && !estimated) tagSource(mesh, source);
    };
    const shaft = own(new THREE.CylinderGeometry(0.79, 1, 1, 8, 1, true));
    const flushColumns = (source: string) => {
      batch(source + '-columns', source, shaft, landmarkMats.shish, shafts, [0xf6ead7, 0xfff9ef]);
      shafts.length = 0;
    };

    // Paved market landings. The offset to the outside of the curb is
    // 7.55 - 5.20 = 2.35 m from the counters; all props stay behind it.
    batch('herodian-tabernae', 'pilgrimage_road_measures', own(marketBayGeometry()), landmarkMats.limestone, roads.markets.map(b => b.frame),
      [0xfff8e9, 0xf2e6ce, 0xfffdf8], true);
    // High/Ultra foreground street-canyon upgrade: 2nd-story recessed-window facades above open Pilgrimage Street
    // bays (z > 400, safely clear of Robinson's Arch) + warm oil-lamp-lit recessed interior depth inside every archway.
    tabernaeHighGroup = estimatedParts(herodianDetails, 'pilgrimage_road_measures');
    tabernaeHighGroup.name = 'herodian-tabernae-high-detail';
    const openStreetFrames = roads.markets.filter(b => b.frame.elements[14]! > 400).map(b => b.frame);
    if (openStreetFrames.length) {
      const upperStoneMat = own(noPtLights(materials.jerusalemLimestone.clone()));
      upperStoneMat.name = 'herodian-tabernae-upper-stone';
      upperStoneMat.onBeforeCompile = materials.jerusalemLimestone.onBeforeCompile;
      upperStoneMat.customProgramCacheKey = materials.jerusalemLimestone.customProgramCacheKey;
      upperStoneMat.vertexColors = true;
      upperStoneMat.side = THREE.FrontSide;
      own({ dispose: materials.linkClone('jerusalemLimestone', upperStoneMat) });
      makeBatch(tabernaeHighGroup, 'herodian-tabernae-upper', own(marketBayUpperGeometry()), upperStoneMat, openStreetFrames,
        openStreetFrames.map((_, i) => new THREE.Color([0xfcf4e3, 0xf1e5cd, 0xf8eed9][i % 3]!)));
    }
    if (roads.markets.length) {
      // Soft radial oil-lamp glow texture: warm golden pool centered on the hanging wick, fading cleanly to 0 at arch edges
      const glowN = 32;
      const glowData = new Uint8Array(glowN * glowN * 4);
      for (let gy = 0; gy < glowN; gy++) {
        for (let gx = 0; gx < glowN; gx++) {
          const dx = ((gx + 0.5) / glowN - 0.5) * 2;
          const dy = ((gy + 0.5) / glowN - 0.5) * 2;
          const g = Math.max(0, 1 - Math.hypot(dx, dy) * 1.12) ** 2.4;
          const o = (gy * glowN + gx) * 4;
          glowData[o] = Math.round(255 * g);
          glowData[o + 1] = Math.round(166 * g);
          glowData[o + 2] = Math.round(66 * g);
          glowData[o + 3] = 255;
        }
      }
      const lampGlowTex = own(new THREE.DataTexture(glowData, glowN, glowN, THREE.RGBAFormat));
      lampGlowTex.colorSpace = THREE.SRGBColorSpace;
      lampGlowTex.minFilter = THREE.LinearFilter;
      lampGlowTex.magFilter = THREE.LinearFilter;
      lampGlowTex.needsUpdate = true;

      tabernaeLampMat = own(noPtLights(new THREE.MeshStandardMaterial({
        name: 'herodian-tabernae-lamp-interior',
        color: 0xd8b482,
        emissive: 0xffb255,
        emissiveMap: lampGlowTex,
        emissiveIntensity: 0.28,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0,
        side: THREE.FrontSide,
      })));
      makeBatch(tabernaeHighGroup, 'herodian-tabernae-lamps', own(marketBayLampInteriorGeometry()), tabernaeLampMat,
        roads.markets.map(b => b.frame),
        roads.markets.map((_, i) => new THREE.Color([0xf5d9ae, 0xedcc9b, 0xf8e1be][i % 3]!)));
    }
    tabernaeHighGroup.visible = quality === 'high' || quality === 'ultra';
    const point = new THREE.Vector3();
    for (const { frame: bay, pitch } of roads.markets) {
      point.set(0, 0, -0.84).applyMatrix4(bay);
      const yaw = Math.atan2(bay.elements[8], bay.elements[10]);
      const { x, y, z } = point;
      const bed = footprintTerrainMin(x - pitch / 2, x + pitch / 2, z - 3.19, z + 3.19, yaw);
      block(x, z, pitch, 6.38, Math.min(bed, y) - 2, y, stone, yaw);
    }
    // Inlet grilles between bollards, on the curb itself. No post in a
    // lowered market entrance, the measuring terrace, or the Ophel fork.
    const slots: THREE.BufferGeometry[] = [];
    roads.herodian.forEach((t, i) => {
      if (i % 5 || t.mz < 310 || t.mz > 795 || (t.mz > 594 && t.mz < 624)) return;
      for (const side of [-1, 1]) {
        if (openCurb(t.mz, side)) continue;
        const x = t.mx + side * 4.75 * Math.sin(t.yaw), z = t.mz + side * 4.75 * Math.cos(t.yaw);
        const y = t.y + 0.78;
        block(x, z, 0.72, 0.54, y - 0.02, y + 0.035, slots, t.yaw);
        for (let k = -2; k <= 2; k++) {
          block(x + k * 0.15 * Math.cos(t.yaw), z - k * 0.15 * Math.sin(t.yaw),
            0.075, 0.61, y, y + 0.065, stone, t.yaw);
        }
        if (i % 10 === 0) dressed(new THREE.CylinderGeometry(0.15, 0.21, 0.62, 8)
          .translate(x + 0.68 * Math.cos(t.yaw), y + 0.31, z - 0.68 * Math.sin(t.yaw)));
      }
    });
    stash(slots, allOpenings);
    stashSpan(stone, southStone, 'pilgrimage_road_measures');

    // IAA 25046: Stepped pink-limestone (mizzi ahmar) announcement podium on the east edge
    // of the 1-to-1 Pilgrimage Road immediately north of the Lower Plaza ([-115.0, 588.0] m).
    const podiumX = -115.0, podiumZ = 588.0, turn = Math.atan2(2, 53);
    const levels = roads.herodian.filter(t => Math.abs(t.mz - podiumZ) < 3.5).map(t => t.y);
    const roadY = levels.length ? Math.max(...levels) : terrainHeightAt(podiumX, podiumZ) + 0.42;
    const base = (levels.length ? Math.min(...levels) : roadY) - 0.8;
    const podium = (u: number, v: number, w: number, d: number, bottom: number, y: number) =>
      block(podiumX + u * Math.cos(turn) + v * Math.sin(turn),
        podiumZ - u * Math.sin(turn) + v * Math.cos(turn), w, d, bottom, y, stone, turn);
    // 5 stepped tiers rising 1.80 m from a 3.2 × 3.2 m base to a flat 1.4 × 1.4 m top platform.
    const tierRise = 0.36;
    for (let i = 0; i < 5; i++) {
      const span = 3.2 - i * 0.45;
      podium(0, 0, span, span, i === 0 ? base : roadY + (i - 1) * tierRise, roadY + (i + 1) * tierRise);
    }
    // Backing course anchored to the eastern stepped retaining wall.
    podium(1.75, 0, 0.35, 3.2, base, roadY + 1.98);
    const pink = own(noPtLights(materials.jerusalemLimestone.clone()));
    pink.color.setHex(0xe6cabd);
    pink.roughness = 0.78;
    pink.side = THREE.FrontSide;
    own({ dispose: materials.linkClone('jerusalemLimestone', pink, { preserveColor: true, preserveRoughness: true, preserveMetalness: true }) });
    flush('mizzi-ahmar-stepped-podium', 'pilgrimage_road_podium', stone, pink);

    // The open-air pool's northeast feeder is the walkable tunnel outlet.
    // No solid culvert or second water strip across its mouth.

    yield;
    // Open-Sky Struthion Pool (Josephus, Wars 5.11.4): NW of Antonia Fortress ([-233.6, -250.5] m).
    // STRICTLY OPEN TO THE SKY in Bayis Sheni — Hadrianic twin barrel vaults were only added in 135 CE.
    const stX = -233.6, stZ = -250.5, stYaw = 0.68;
    const stCos = Math.cos(stYaw), stSin = Math.sin(stYaw);
    const stY = (
      terrainHeightAt(stX + 12 * stSin, stZ + 12 * stCos) +
      terrainHeightAt(stX - 12 * stSin, stZ - 12 * stCos)
    ) * 0.5 + 0.2;
    const stWaterY = stY - 1.8;
    const stHalfL = 26.0, stHalfW = 7.0, stWall = 0.65, stParapet = 1.1;
    const stBox = (u: number, v: number, w: number, d: number, bot: number, top: number, target = stone) =>
      block(stX + u * stCos + v * stSin, stZ - u * stSin + v * stCos, w, d, bot, top, target, stYaw);
    // Rock-cut plastered basin floor sloping gently from 4.5 m deep (NW, u=-26) to 6.0 m deep (SE, u=+26).
    const stBot = stY - 5.25;
    stBox(0, 0, stHalfL * 2 + stWall * 2, stHalfW * 2 + stWall * 2, stBot - 1.5, stBot);
    // Perimeter retaining walls & low 1.1 m parapet framing the open-air reservoir.
    for (const s of [-1, 1] as const) {
      stBox(0, s * (stHalfW + stWall / 2), stHalfL * 2 + stWall * 2, stWall, stBot, stY + stParapet);
      stBox(s * (stHalfL + stWall / 2), 0, stWall, stHalfW * 2, stBot, stY + stParapet);
    }
    // Corner maintenance steps descending along the NW inner wall to the water surface.
    for (let i = 0; i < 8; i++) {
      const stepY = stY - 0.1 - i * 0.25;
      stBox(-stHalfL + 0.6 + i * 0.42, -stHalfW + 1.1, 0.42, 2.2, stBot, stepY);
    }
    // NW aqueduct inlet channel feeding runoff from the northern watershed into the open basin.
    stBox(-stHalfL - 4.0, 0, 8.0, 1.4, stY - 0.9, stY - 0.2);
    for (const s of [-1, 1] as const) {
      stBox(-stHalfL - 4.0, s * 0.95, 8.0, 0.5, stY - 0.9, stY + 0.35);
    }
    // Open water surface (zero vaults/roofs overhead).
    stBox(0, 0, stHalfL * 2 - 0.1, stHalfW * 2 - 0.1, stBot + 0.05, stWaterY, water);
    stBox(-stHalfL - 3.8, 0, 7.6, 1.2, stY - 0.22, stY - 0.08, water);
    flush('struthion-pool-basin', 'struthion_pool', stone, landmarkMats.shish);
    stash(water, allWater);

    yield;
    // Pools of Bethesda: two open basins in the valley north of the Mount, with a broad dam between them. The south wall is a
    // dam across the valley as well, so it stands high over the ground outside. Broad steps with landings go down into the
    // southern basin from the west and from the dam.
    {
      const { north, south } = BETHESDA_COORDS;
      const [wall, coping] = [2.2, 0.35];
      const edge = ({ x, z, width, depth }: typeof north | typeof south) =>
        ({ x0: x - width / 2, x1: x + width / 2, z0: z - depth / 2, z1: z + depth / 2 });
      const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, target = stone) =>
        addBoxMeshPart(target, x0, x1, y0, y1, z0, z1, tile);
      const [n, s] = [edge(north), edge(south)];
      const bottom = south.floorY - 1.6;
      // A wall with a coping that stands out on the outer side only, so the basin keeps its measure.
      const retain = (x0: number, x1: number, z0: number, z1: number, top: number, [w, e, no, so]: readonly number[]) => {
        box(x0, x1, bottom, top - coping, z0, z1);
        box(x0 - 0.18 * w!, x1 + 0.18 * e!, top - coping, top, z0 - 0.18 * no!, z1 + 0.18 * so!);
      };
      box(n.x0, n.x1, bottom, north.floorY, n.z0, n.z1);
      box(s.x0, s.x1, bottom, south.floorY, s.z0, s.z1);
      retain(n.x0 - wall, n.x1 + wall, n.z0 - wall, n.z0, north.rimY, [1, 1, 1, 0]);
      retain(n.x0 - wall, n.x0, n.z0, n.z1, north.rimY, [1, 0, 0, 0]);
      retain(n.x1, n.x1 + wall, n.z0, n.z1, north.rimY, [0, 1, 0, 0]);
      retain(n.x0 - wall, n.x1 + wall, n.z1, s.z0, north.rimY, [1, 1, 0, 0]);
      retain(s.x0 - wall, s.x0, s.z0, s.z1, south.rimY, [1, 0, 0, 0]);
      retain(s.x1, s.x1 + wall, s.z0, s.z1, south.rimY, [0, 1, 0, 0]);
      retain(s.x0 - wall, s.x1 + wall, s.z1, s.z1 + wall, south.rimY, [1, 1, 0, 1]);
      // Breastworks on the outer edges. The west side of the southern basin stays open where its stair comes up.
      const [guard, high] = [0.55, 0.95];
      const stair = [s.z0 + 2, s.z0 + 14] as const;
      for (const [a, b, c, d, top] of [
        [n.x0 - wall, n.x1 + wall, n.z0 - wall, n.z0 - wall + guard, north.rimY],
        [n.x0 - wall, n.x0 - wall + guard, n.z0 - wall + guard, s.z0, north.rimY], [n.x1 + wall - guard, n.x1 + wall, n.z0 - wall + guard, s.z0, north.rimY],
        [s.x1 + wall - guard, s.x1 + wall, s.z0, s.z1 + wall - guard, south.rimY], [s.x0 - wall, s.x1 + wall, s.z1 + wall - guard, s.z1 + wall, south.rimY],
        [s.x0 - wall, s.x0 - wall + guard, stair[1], s.z1 + wall - guard, south.rimY],
      ] as const) box(a, b, top, top + high, c, d);
      // From the ground up to the west side of the southern basin.
      for (let i = 0; i < 9; i++) {
        const [x1, y] = [s.x0 - wall - 0.18 - i * 0.42, south.rimY - (i + 1) * 0.25];
        box(x1 - 0.42, x1, footprintTerrainMin(x1 - 0.42, x1, ...stair) - 1, y, ...stair);
      }
      // Three steps and a landing, four times over, along the west side and along the dam. Under the water they end in a quay.
      let [reach, y] = [2.4, south.rimY - 0.2];
      const treads: [from: number, to: number, top: number][] = [[0, reach, y]];
      for (let i = 0; i < 12; i++) {
        const run = i % 3 === 2 ? 2.4 : 0.5;
        y -= 0.25;
        treads.push([reach, reach + run, y]);
        reach += run;
      }
      for (const [from, to, top] of treads) {
        box(s.x0 + from, s.x0 + to, south.floorY, top, s.z0 + from, s.z1);
        box(s.x0 + to, s.x1, south.floorY, top, s.z0 + from, s.z0 + to);
      }
      // The hillside cannot be cut away under the water, so a dark sheet lies just below the surface, as deep water looks.
      for (const [{ x0, x1, z0, z1 }, { waterY }] of [[n, north], [s, south]] as const) {
        addWaterPlanePart(water, x0, x1, waterY, z0, z1, tile);
        addWaterPlanePart(allOpenings, x0, x1, waterY - 0.32, z0, z1, tile);
      }
      flush('bethesda-twin-pools', 'pools_of_bethesda_aqueducts', stone, landmarkMats.shish);
      stash(water, allWater);
    }

    // Antonia NW rock-cut bedrock scarp, which is still there, and the northern arc of the Third Wall, whose line is an estimate
    {
      const quarryGeo: THREE.BufferGeometry[] = [];
      const aqY = terrainHeightAt(-168, -268);
      addBoxMeshPart(quarryGeo, -220, -108, aqY - 12, aqY + 4.8, -278, -266, tile);
      flush('antonia-rock-scarp', 'second_temple_ashlar_quarries_walls', quarryGeo);
      const arc: THREE.BufferGeometry[] = [];
      addWallSegment(arc, -245, -455, -40, -490, 4.2, 8.2, tile, 28);
      addWallSegment(arc, -40, -490, 155, -445, 4.2, 8.2, tile, 28);
      flush('third-wall-northern-arc', 'second_temple_ashlar_quarries_walls', arc, landmarkMats.limestone, true);
    }

    yield;
    // Upper City. Open stone peristyles with four separately hipped wings
    // (the Jewish Quarter excavations, Herodian Quarter). Leave the east
    // wing open below the gallery facing Har HaBayis.
    const roofs: THREE.Matrix4[] = [];
    const openings: THREE.BufferGeometry[] = [];
    const court = (x: number, z: number, y: number, span: number, h: number) => {
      const a = span / 2, b = span * 0.28, width = a - b;
      const wing = (cx: number, cz: number, w: number, d: number, gallery = false) => {
        if (!gallery) block(cx, cz, w, d, y, y + h);
        else {
          for (const level of [0, h / 2]) {
            row(cx + w / 2 - 0.7, cz - b + 0.6, y + level, h / 2 - 0.72, 0, 2 * b - 1.2, 5);
            block(cx, cz, w, d, y + level + h / 2 - 0.18, y + level + h / 2);
          }
          block(cx + w / 2 - 0.72, cz, 0.37, d, y + h / 2, y + h / 2 + 0.89);
        }
        // The coping, the sills and the eaves stand out less than a tefach over the street (`LEDGE`).
        block(cx, cz, w + 0.14, d + 0.14, y + h, y + h + 0.38);
        const scaleY = 0.19 * h / 0.18;
        roofs.push(new THREE.Matrix4().makeScale(w, scaleY, d)
          .setPosition(cx, y + h + 0.38 - scaleY, cz));
      };
      for (const s of [-1, 1]) {
        wing(x, z + s * (a + b) / 2, span, width);
        wing(x + s * (a + b) / 2, z, width, 2 * b, s > 0);
        for (const level of [0, h / 2]) for (const side of [-1, 1]) {
          const windowZ = z + s * (a + b) / 2 + side * width * 0.2;
          block(x + a, windowZ, 0.1, 0.86, y + level + 2.7, y + level + 4.75, openings);
          block(x + a - 0.03, windowZ, 0.2, 1.24, y + level + 2.5, y + level + 2.7);
        }
        for (let i = -3; i <= 3; i++) {
          const u = x + i * span / 8;
          block(u, z + s * a, 0.87, 0.09, y + h - 3.2, y + h - 1.42, openings);
          block(u, z + s * (a - 0.03), 1.25, 0.2, y + h - 3.4, y + h - 3.2);
        }
        const edge = b - 1.6;
        row(x - edge, z + s * edge, y, 4.2, 2 * edge, 0, 4);
        row(x + s * edge, z - edge / 2, y, 4.2, 0, edge, 2);
        block(x, z + s * (b - 1), 2 * b, 2.5, y + 4.74, y + 5);
        block(x + s * (b - 1), z, 2.5, 2 * b - 2, y + 4.74, y + 5);
      }
      block(x, z, b, b, y, y + 0.14);
    };
    for (const [x, z, span] of [[-371, 149, 35], [-301, 154, 33], [-355, 217, 37], [-282, 222, 32]]) {
      if (tryPlaceAncient(x, z, span + 2, 14, span + 2, 0))
        court(x, z, platform(x, z, span + 3, span + 3), span, 12.5);
    }

    yield;
    // Xystus and Hasmonean court (Josephus, War 2.16.3). The surveyed
    // Wilson line comes ashore south of the square, near z=101, not z=0.
    const palace = platform(-454, -5, 46, 50);
    court(-454, -5, palace, 42, 14);
    const plaza = platform(-424, 10, 14, 90, 2);
    for (const [start, length] of [[-34, 26], [8, 46]]) {
      row(-418, start, plaza, 6.2, 0, length, Math.round(length / 5));
      block(-420, start + length / 2, 5.4, length + 1, plaza + 6.74, plaza + 7.05);
    }
    for (let i = 0; i < 32; i++) {
      const x = -430.78 + i * 0.44;
      block(x, 0, 0.44, 13, plaza, THREE.MathUtils.lerp(palace, plaza, (i + 1) / 32));
    }
    // Rise over the uphill end of the bridge, then turn north west of
    // the aqueduct. Keep each cheek course level with its own tread.
    const landing = platform(-434, 101, 11, 11);
    const steps = Math.ceil(landing / 0.18);
    for (let i = 0; i < steps; i++) {
      const x = -428.5 + 16 * (1 - (i + 0.5) / steps);
      const y = landing * (i + 1) / steps;
      block(x, 101, 16 / steps, 10, Math.min(-1, terrainHeightAt(x, 101) - 3), y);
      for (const z of [95.75, 106.25]) block(x, z, 16 / steps, 0.5, -1, y + 0.52);
    }
    for (let i = 0; i < 81; i++) {
      const z = 95.25 - i * 0.5;
      const y = THREE.MathUtils.lerp(landing, plaza, i / 80);
      const bed = footprintTerrainMin(-439.5, -428.5, z - 0.25, z + 0.25) - 3;
      block(-434, z, 10, 0.5, bed, y);
      for (const x of [-439.25, -428.75]) block(x, z, 0.5, 0.5, bed, y + 0.56);
    }
    block(-435.25, 49, 8.5, 12, terrainHeightAt(-435.25, 49) - 6, plaza);
    stashSpan(stone, westStone, 'upper_city_houses');
    stash(openings, allOpenings);
    flushColumns('upper_city_houses');
    batch('upper-city-hipped-wings', 'upper_city_houses', hipRoofGeo!, roofMat!, roofs, [0xa95838, 0xb87642, 0xcbb696]);

    yield;
    // Avigad's Palatial Mansion. Leave the west vestibule, reception
    // room and one representative immersion pool open to view from above.
    {
      const x = -367, z = 322;
      const bed = platform(x, z, 24, 25);
      const floor = bed + 1.8;
      const wall = (u: number, v: number, w: number, d: number, h: number, base = 0) =>
        block(x + u, z + v, w, d, floor + base, floor + h);
      // Four floor sections frame a real 4 × 6 m void in the southeast.
      wall(0, -3.75, 24, 17.5, 0, -1.8);
      wall(-3, 8.75, 18, 7.5, 0, -1.8);
      wall(11, 8.75, 2, 7.5, 0, -1.8);
      wall(8, 11.75, 4, 1.5, 0, -1.8);
      for (let i = 0; i < 8; i++) wall(8, 5.2 + 0.4 * i, 4, 0.4, -0.2 * (i + 1), -1.8);
      block(x + 8, z + 9, 4, 4, bed, bed + 0.75, water);
      wall(5.7, 8.5, 0.6, 7, 2.7);
      wall(10.3, 8.5, 0.6, 7, 2.7);

      // West entry and lintel, plastered reception room, east and south wings.
      for (const s of [-1, 1]) {
        wall(0, s * 12.2, 24, 0.6, 4.6);
        wall(-11.7, s * 6.6, 0.6, 10.6, 4.6);
        wall(-8.4, s * 3, 6, 0.48, 3.8);
      }
      wall(-11.7, 0, 0.6, 2.6, 4.6, 3);
      wall(11.7, 0, 0.6, 23.8, 4.6);
      wall(8.6, -3.75, 5.6, 16.3, 4.3);
      wall(8.6, -3.75, 6, 16.7, 4.65, 4.3);
      wall(-3.3, 9.1, 16.2, 5.6, 4.3);
      wall(-3.3, 9.1, 16.6, 6, 4.65, 4.3);
      wall(-5.1, 4.65, 0.6, 3.3, 4.3);
      wall(-7.3, -6.4, 8.2, 0.5, 4.3);
      wall(3, -6.4, 5.6, 0.5, 4.3);
      wall(-1.5, -6.4, 3.4, 0.5, 4.3, 3);
      for (const h of [0.42, 3.5]) wall(-2.8, -11.8, 17.2, 0.2, h + 0.15, h);
      for (let i = 0; i <= 6; i++) wall(-11.2 + 2.8 * i, -11.8, 0.16, 0.2, 3.5, 0.57);

      // Merge the peristyle into the masonry batch. No cap over the court.
      for (const s of [-1, 1]) {
        for (let i = -1; i <= 1; i++) for (const [u, v] of [[i * 3.6, s * 4.4], [s * 3.6, i * 2.2]]) {
          wall(u, v, 0.7, 0.7, 0.22);
          dressed(new THREE.CylinderGeometry(0.21, 0.28, 3.2, 12).translate(x + u, floor + 1.82, z + v));
          wall(u, v, 0.7, 0.7, 3.65, 3.42);
        }
        wall(0, s * 4.4, 7.9, 0.68, 4, 3.65);
        wall(s * 3.6, 0, 0.68, 8.12, 4, 3.65);
      }
      // Geometric inlay in the reception suite, inspired by the vestibule mosaic.
      const inlay: THREE.BufferGeometry[] = [];
      for (const [cx, cz, r] of [[-8.4, 0, 1.75], [-2.8, -9.2, 2.15]]) {
        dressed(new THREE.RingGeometry(r - 0.10, r, 48).rotateX(-Math.PI / 2)
          .translate(x + cx, floor + 0.015, z + cz), inlay);
        const petal = new THREE.Shape();
        petal.moveTo(0, 0.08);
        petal.lineTo(0.15, 0.46);
        petal.lineTo(0, 0.85);
        petal.lineTo(-0.15, 0.46);
        petal.closePath();
        for (let i = 0; i < 8; i++) dressed(new THREE.ShapeGeometry(petal).scale(r, r, 1)
          .rotateZ(i * Math.PI / 4).rotateX(-Math.PI / 2).translate(x + cx, floor + 0.015, z + cz), inlay);
      }
      stashSpan(stone, westStone, 'palatial_mansion');
      stash(inlay, allOpenings);
      stash(water, allWater);
    }

    yield;
    // Herodian Ceremonial Public Building West of Wilson's Arch (20–30 CE; IAA 2021).
    // Two dressed-ashlar reception halls flanking an open courtyard with a stepped
    // octagonal fountain, 4 geometric Corinthian-style pilasters, and a pre-70 CE
    // stepped mikveh cutaway in the east/south room. Footprint: x [-204,-182], z [114,132].
    {
      const cx = -193, cz = 123;
      const hw = 11, hd = 9; // 22 × 18 m total footprint in world metres
      let high = -Infinity, low = Infinity;
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
        const ty = terrainHeightAt(cx + (i / 8 - 0.5) * (hw * 2), cz + (j / 8 - 0.5) * (hd * 2));
        high = Math.max(high, ty);
        low = Math.min(low, ty);
      }
      const skirt = low - 3.5;
      const bed = high + 0.35;
      const floor = bed + 1.75; // Raised terrace so the recessed mikveh stays strictly above terrain
      const mikFloor = bed + 0.10; // 1.65 m deep sunken chamber
      const wall = (u: number, v: number, w: number, d: number, h: number, base = 0, target = stone) =>
        block(cx + u, cz + v, w, d, floor + base, floor + h, target);
      const inlay: THREE.BufferGeometry[] = [];

      // Partitioned podium slabs from skirt up to floor, framing the real 2.6 × 4.0 m mikveh void
      // at u [5.4, 8.0], v [0.8, 4.8] AND recessed north/south entry stairwells (u [-2.0, 2.0]).
      const podium = (u0: number, u1: number, v0: number, v1: number, top = floor) =>
        addBoxMeshPart(stone, cx + u0, cx + u1, skirt, top, cz + v0, cz + v1, tile);
      podium(-hw, -2.0, -hd, hd);
      podium(-2.0, 2.0, -hd + 2.2, hd - 2.2);
      podium(2.0, 5.4, -hd, hd);
      podium(8.0, hw, -hd, hd);
      podium(5.4, 8.0, -hd, 0.8);
      podium(5.4, 8.0, 4.8, hd);
      // Stepped north & south entry aprons descending cleanly from floor down to bed
      for (let i = 0; i < 4; i++) {
        const stepH = Math.max(bed, floor - 0.40 * (i + 1));
        podium(-2.0, 2.0, -hd + (3 - i) * 0.55, -hd + (4 - i) * 0.55, stepH);
        podium(-2.0, 2.0, hd - (4 - i) * 0.55, hd - (3 - i) * 0.55, stepH);
      }

      // West & East dressed-ashlar reception halls (cutaway height 3.8 m with projecting cornices).
      const wallH = 3.8;
      for (const side of [-1, 1]) {
        const outerU = side * 10.12; // inner edge ~9.84, outer edge ~10.40
        const courtU = side * 2.88; // courtyard edge ~2.60, hall inner edge ~3.16
        const midU = side * 6.5;
        // Outer longitudinal wall (east/west), cutaway with cornice molding
        wall(outerU, 0, 0.56, 12.4, wallH);
        wall(outerU, 0, 0.78, 12.64, wallH, wallH - 0.26);
        // North & south gable walls of each hall
        for (const zs of [-1, 1]) {
          wall(midU, zs * 5.92, 7.8, 0.56, wallH);
          wall(midU, zs * 5.92, 8.02, 0.78, wallH, wallH - 0.26);
        }
        // Courtyard-facing wall with recessed 2.4 m doorway centered at v = 0
        for (const zs of [-1, 1]) {
          wall(courtU, zs * 3.7, 0.56, 5.0, wallH);
          wall(courtU, zs * 3.7, 0.76, 5.2, wallH, wallH - 0.26);
          // Doorway stone jamb piers
          wall(courtU, zs * 1.24, 0.70, 0.28, 2.75);
        }
        // Lintel header spanning the doorway
        wall(courtU, 0, 0.58, 2.4, wallH, 2.68);
        wall(courtU, 0, 0.78, 2.64, wallH, wallH - 0.26);
        // Dark doorway threshold reveal
        wall(courtU, 0, 0.58, 2.2, 0.035, 0, openings);
        // Exterior wall dressed-ashlar blind pilasters (real limestone articulation, zero dark voids)
        for (const vOff of [-3.4, 0, 3.4]) {
          wall(outerU + side * 0.34, vOff, 0.14, 0.64, wallH - 0.26, 0);
        }
        // Interior reception bench ledge along the north wall (both halls)
        wall(midU, -5.36, 6.2, 0.58, 0.48);
        // Continuous carved architrave linking each pair of courtyard pilasters
        wall(side * 2.44, 0, 0.52, 6.8, 3.98, 3.76);
      }
      // West hall south & west reception benches + geometric limestone inlay
      wall(-6.5, 5.36, 6.2, 0.58, 0.48);
      wall(-9.55, 0, 0.58, 10.1, 0.48);
      dressed(new THREE.RingGeometry(1.45, 1.58, 32).rotateX(-Math.PI / 2)
        .translate(cx - 6.45, floor + 0.015, cz), inlay);
      dressed(new THREE.RingGeometry(0.62, 0.74, 8).rotateX(-Math.PI / 2)
        .translate(cx - 6.45, floor + 0.015, cz), inlay);
      // East hall north bench only (south half holds the pre-70 CE mikveh cutaway)
      wall(9.55, -2.6, 0.58, 5.0, 0.48);

      // Low cutaway north/south courtyard parapet walls with wide 2.2 m axial entry gaps
      for (const zs of [-1, 1]) {
        for (const us of [-1, 1]) {
          wall(us * 1.85, zs * 5.92, 1.5, 0.48, 1.55);
          wall(us * 1.18, zs * 5.92, 0.36, 0.62, 1.75);
        }
      }

      // 4 fluted/capitaled Corinthian-style pilasters flanking the courtyard (pure geometric/botanical).
      const bellPts = [
        new THREE.Vector2(0.20, 0.0),
        new THREE.Vector2(0.22, 0.14),
        new THREE.Vector2(0.27, 0.30),
        new THREE.Vector2(0.35, 0.46),
        new THREE.Vector2(0.38, 0.52),
        new THREE.Vector2(0.28, 0.52),
      ];
      for (const side of [-1, 1]) for (const vPos of [-3.05, 3.05]) {
        const px = side * 2.44;
        // Stepped attic plinth base
        wall(px, vPos, 0.68, 0.68, 0.16);
        wall(px, vPos, 0.58, 0.58, 0.28, 0.16);
        // Fluted engaged shaft: recessed core + 3 proud vertical arris fillets creating crisp flutes
        wall(px, vPos, 0.40, 0.46, 3.12, 0.28);
        for (const fOff of [-0.19, 0, 0.19]) {
          wall(px - side * 0.21, vPos + fOff, 0.06, 0.08, 3.06, 0.31);
        }
        // Abstract acanthus bell capital (zero figurative motifs)
        dressed(new THREE.LatheGeometry(bellPts, 10).translate(cx + px, floor + 3.12, cz + vPos));
        // 4 simplified upright corner volute/leaf ribs + stepped abacus slab
        for (const du of [-0.22, 0.22]) for (const dv of [-0.22, 0.22]) {
          wall(px + du, vPos + dv, 0.13, 0.13, 3.60, 3.32);
        }
        wall(px, vPos, 0.72, 0.72, 3.76, 3.60);
      }

      // Central stepped octagonal stone fountain basin inside the open courtyard
      dressed(new THREE.CylinderGeometry(2.08, 2.22, 0.22, 8).translate(cx, floor + 0.11, cz));
      for (let i = 0; i < 8; i++) {
        const ang = (i + 0.5) * (Math.PI / 4);
        const rx = Math.cos(ang) * 1.62;
        const rz = Math.sin(ang) * 1.62;
        // Mitered curb segments + projecting coping lip
        addBoxMeshPart(stone, cx + rx - 0.73, cx + rx + 0.73, floor + 0.22, floor + 0.72,
          cz + rz - 0.15, cz + rz + 0.15, tile, -ang + Math.PI / 2);
        addBoxMeshPart(stone, cx + rx - 0.78, cx + rx + 0.78, floor + 0.72, floor + 0.84,
          cz + rz - 0.19, cz + rz + 0.19, tile, -ang + Math.PI / 2);
      }
      dressed(new THREE.CylinderGeometry(1.48, 1.48, 0.08, 8).translate(cx, floor + 0.18, cz), inlay);
      dressed(new THREE.CylinderGeometry(1.46, 1.46, 0.10, 8).translate(cx, floor + 0.56, cz), water);
      // Central carved stone spout pedestal channeling water through an abstract capital dish
      const spoutPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.28, 0.16),
        new THREE.Vector2(0.16, 0.28),
        new THREE.Vector2(0.15, 0.82),
        new THREE.Vector2(0.24, 0.96),
        new THREE.Vector2(0.42, 1.12),
        new THREE.Vector2(0.36, 1.16),
        new THREE.Vector2(0.0, 1.04),
      ];
      dressed(new THREE.LatheGeometry(spoutPts, 12).translate(cx, floor + 0.22, cz));
      dressed(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 12).translate(cx, floor + 1.32, cz), water);

      // Pre-70 CE stepped rock-cut mikveh cutaway in the east/south reception room (u [5.4,8.0], v [0.8,4.8])
      addBoxMeshPart(stone, cx + 5.4, cx + 8.0, skirt, mikFloor, cz + 0.8, cz + 4.8, tile);
      // Low plaster-lined curb on west, east, and south edges; open entry on north (v = 0.8)
      wall(5.26, 2.8, 0.28, 4.28, 0.30);
      wall(8.14, 2.8, 0.28, 4.28, 0.30);
      wall(6.7, 4.94, 3.08, 0.28, 0.30);
      // 4 descending steps going south from v = 0.8 to v = 2.8 into the deep immersion basin
      for (let i = 0; i < 4; i++) {
        const sv0 = 0.8 + i * 0.50;
        const stepTop = floor - 0.33 * (i + 1);
        addBoxMeshPart(stone, cx + 5.4, cx + 8.0, mikFloor, stepTop, cz + sv0, cz + sv0 + 0.50, tile);
      }
      // Subtle dark rim band proud inside the cutaway lip (offset off slab face to avoid z-fighting)
      addBoxMeshPart(inlay, cx + 5.42, cx + 7.98, floor - 0.06, floor - 0.01, cz + 4.72, cz + 4.78, tile);
      addBoxMeshPart(inlay, cx + 5.42, cx + 5.48, floor - 0.06, floor - 0.01, cz + 0.82, cz + 4.72, tile);
      addBoxMeshPart(inlay, cx + 7.92, cx + 7.98, floor - 0.06, floor - 0.01, cz + 0.82, cz + 4.72, tile);
      // Clear water filling lower basin and meeting Step 1 riser cleanly (no dry gap on Step 2)
      addBoxMeshPart(water, cx + 5.42, cx + 7.98, mikFloor + 0.06, floor - 0.85, cz + 1.81, cz + 4.78, tile);

      stashSpan(stone, westStone, 'wilsons_arch_public_building');
      stash(inlay, allOpenings);
      stash(openings, allOpenings);
      stash(water, allWater);
    }

    yield;
    // Active Second Temple Western Wall Plaza 70 CE Mikveh ([-197, 158] m world metres).
    // Rock-cut plastered immersion bath (3.05 m N–S × 1.35 m E–W × 1.85 m deep) with
    // 4 descending steps from the south, clear water, and 2 white chalk stone ritual vessels.
    {
      const cx = -197, cz = 158;
      const hw = 5, hd = 4; // 10 × 8 m stone apron footprint: x [-202,-192], z [154,162]
      let high = -Infinity, low = Infinity;
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
        const ty = terrainHeightAt(cx + (i / 8 - 0.5) * (hw * 2), cz + (j / 8 - 0.5) * (hd * 2));
        high = Math.max(high, ty);
        low = Math.min(low, ty);
      }
      const skirt = low - 3.5;
      const bed = high + 0.25;
      const apronTop = bed + 1.95; // Raised so the 1.85 m deep bath bottom sits strictly above terrain
      const mikFloor = apronTop - 1.85; // = bed + 0.10
      const bx = 0.675, bz = 1.525; // Half-extents for exact 1.35 m E–W × 3.05 m N–S bath

      const slab = (u0: number, u1: number, v0: number, v1: number, top = apronTop, target = stone) =>
        addBoxMeshPart(target, cx + u0, cx + u1, skirt, top, cz + v0, cz + v1, tile);

      // Non-overlapping apron slabs framing the real hollow bath void AND south entry stairwell
      const stDepth = 1.68; // 4 × 0.42 m treads
      slab(-hw, -1.6, -hd, hd);
      slab(1.6, hw, -hd, hd);
      slab(-1.6, -bx, -hd, hd - stDepth);
      slab(bx, 1.6, -hd, hd - stDepth);
      slab(-bx, bx, -hd, -bz);
      slab(-bx, bx, bz, hd - stDepth);
      // Solid plaster-lined basin bottom
      slab(-bx, bx, -bz, bz, mikFloor);

      // Stepped access apron descending cleanly on the south side from apronTop down toward bed
      for (let i = 0; i < 4; i++) {
        const st = Math.max(bed, apronTop - 0.42 * (i + 1));
        slab(-1.6, 1.6, hd - (4 - i) * 0.42, hd - (3 - i) * 0.42, st);
      }

      // Low stone retaining curb on north, east, and west sides (south entry open)
      addBoxMeshPart(stone, cx - bx - 0.28, cx - bx, apronTop, apronTop + 0.36, cz - bz - 0.28, cz + bz + 0.28, tile);
      addBoxMeshPart(stone, cx + bx, cx + bx + 0.28, apronTop, apronTop + 0.36, cz - bz - 0.28, cz + bz + 0.28, tile);
      addBoxMeshPart(stone, cx - bx, cx + bx, apronTop, apronTop + 0.36, cz - bz - 0.28, cz - bz, tile);

      // 4 descending rock-cut steps from the south (z = +1.525 north to -0.155, 0.42 m tread each)
      for (let i = 0; i < 4; i++) {
        const sv1 = bz - i * 0.42;
        const sv0 = sv1 - 0.42;
        const stepTop = apronTop - 0.37 * (i + 1);
        addBoxMeshPart(stone, cx - bx, cx + bx, mikFloor, stepTop, cz + sv0, cz + sv1, tile);
      }

      // Clear water filling the lower immersion basin and meeting Step 1 riser cleanly
      addBoxMeshPart(water, cx - bx + 0.01, cx + bx - 0.01, mikFloor + 0.04, apronTop - 0.78, cz - bz + 0.01, cz + 0.675, tile);

      // 2 white chalk stone ritual vessels (k'lei avnim) beside the top curb (pure FrontSide LatheGeometry)
      const kalalPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.11, 0.0),
        new THREE.Vector2(0.08, 0.06),
        new THREE.Vector2(0.06, 0.14),
        new THREE.Vector2(0.15, 0.28),
        new THREE.Vector2(0.19, 0.46),
        new THREE.Vector2(0.16, 0.46),
        new THREE.Vector2(0.12, 0.29),
        new THREE.Vector2(0.0, 0.19),
      ];
      dressed(new THREE.LatheGeometry(kalalPts, 14).translate(cx - 1.28, apronTop, cz + 0.35));

      const pitcherPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.09, 0.0),
        new THREE.Vector2(0.14, 0.12),
        new THREE.Vector2(0.13, 0.24),
        new THREE.Vector2(0.075, 0.31),
        new THREE.Vector2(0.09, 0.38),
        new THREE.Vector2(0.065, 0.38),
        new THREE.Vector2(0.055, 0.31),
        new THREE.Vector2(0.0, 0.10),
      ];
      dressed(new THREE.LatheGeometry(pitcherPts, 14).translate(cx + 1.28, apronTop, cz - 0.55));

      stashSpan(stone, westStone, 'western_wall_plaza_70ce_mikveh');
      stash(openings, allOpenings);
      stash(water, allWater);
    }

    yield;
    // Ein Eitam (Yoma 31a; Mikva'os 4:1). Use the exact north coping of kiponusGate,
    // including its bearing and 2.55-amah cap, entering flush into the Western Wall portal.
    // Along its outer north flank runs the sealed interlocking stone-block inverted siphon
    // (silon avanim) fed by the elevated Western Hill Header Chamber (Castellum) & SW ridge contour.
    const [wx, wz] = HERODIAN_WORLD_METERS.wilson;
    const dStart = -0.3 * AMAH;
    const reach = (556 + 0.3) * AMAH;
    const channel = (offset: number, width: number, base: number, top: number, into = stone) => {
      const conduit = new THREE.BoxGeometry(width, top - base, reach);
      const p = conduit.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getZ(i) + reach / 2) * 0.001);
      dressed(conduit.translate(-13.6 * AMAH + offset, (base + top) / 2 + 2.55 * AMAH, reach / 2 + dStart)
        .rotateY(westStreetYaw).translate(wx, 0, wz), into);
    };
    // Covered limestone conduit for the Lower Aqueduct across Wilson's Arch (capped with dressed
    // stone slabs so water is never exposed on the pedestrian bridge; Mazar 2002; IAA Great Causeway).
    channel(0, 0.88, -0.31, 0.08);
    for (const s of [-1, 1]) channel(s * 0.36, 0.16, 0.08, 0.41);
    channel(0, 0.94, 0.41, 0.56); // Continuous dressed capstone cover slabs sealing the bridge conduit
    for (let lz = 1.2; lz < reach - 0.8; lz += 2.4) {
      dressed(new THREE.BoxGeometry(0.98, 0.06, 0.18)
        .translate(-13.6 * AMAH, 2.55 * AMAH + 0.59 + (lz) * 0.001, lz + dStart)
        .rotateY(westStreetYaw).translate(wx, 0, wz));
    }

    // Sealed interlocking stone-block inverted siphon (silon avanim) on a corbel bench outside the north parapet.
    const siphonX = -15.7 * AMAH;
    const siphonRun = 325.3 * AMAH;
    const siphonZMid = siphonRun / 2 + dStart;
    const siphonBaseY = 1.15 * AMAH;
    const slopeAt = (localZ: number) => (localZ - dStart) * 0.001;
    const benchGeo = new THREE.BoxGeometry(0.92, 0.38, siphonRun);
    const bp = benchGeo.getAttribute('position');
    for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) + slopeAt(bp.getZ(i) + siphonZMid));
    dressed(benchGeo.translate(siphonX, 0.05 * AMAH, siphonZMid).rotateY(westStreetYaw).translate(wx, 0, wz));
    const barrelGeo = new THREE.CylinderGeometry(0.32, 0.32, siphonRun, 8).rotateX(Math.PI / 2);
    const sp = barrelGeo.getAttribute('position');
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) + slopeAt(sp.getZ(i) + siphonZMid));
    dressed(barrelGeo.translate(siphonX, siphonBaseY, siphonZMid).rotateY(westStreetYaw).translate(wx, 0, wz));
    for (let lz = 0.6; lz < siphonRun - 0.5; lz += 1.8) {
      dressed(new THREE.BoxGeometry(0.84, 0.84, 0.24)
        .translate(siphonX, siphonBaseY + slopeAt(lz), lz + dStart)
        .rotateY(westStreetYaw).translate(wx, 0, wz));
    }
    // Hillside masonry portal collar where the stone siphon enters the rising Western Hill toward the Castellum.
    dressed(new THREE.BoxGeometry(1.75, 2.35, 1.35)
      .translate(siphonX, siphonBaseY + slopeAt(siphonRun) + 0.35, siphonRun + dStart)
      .rotateY(westStreetYaw).translate(wx, 0, wz));

    // Western Hill Ein Eitam Header Chamber (Castellum at [-510, 99.5] m, higher than Beis HaTevilah).
    const castellumX = -510, castellumZ = 99.5;
    const castellumFloor = platform(castellumX, castellumZ, 9.6, 8.6, 0.5);
    const castellumWaterY = castellumFloor + 1.55;
    const cWallTop = castellumFloor + 2.6;
    block(castellumX, castellumZ - 3.4, 8.4, 0.6, castellumFloor, cWallTop);
    block(castellumX, castellumZ + 3.4, 8.4, 0.6, castellumFloor, cWallTop);
    block(castellumX - 3.9, castellumZ, 0.6, 6.2, castellumFloor, cWallTop);
    block(castellumX + 3.9, castellumZ, 0.6, 6.2, castellumFloor, cWallTop);
    // Stepped marble coping rim around the open settling basin.
    block(castellumX, castellumZ - 3.4, 8.7, 0.84, cWallTop, cWallTop + 0.28);
    block(castellumX, castellumZ + 3.4, 8.7, 0.84, cWallTop, cWallTop + 0.28);
    block(castellumX - 3.9, castellumZ, 0.84, 6.2, cWallTop, cWallTop + 0.28);
    block(castellumX + 3.9, castellumZ, 0.84, 6.2, cWallTop, cWallTop + 0.28);
    block(castellumX, castellumZ, 7.2, 6.2, castellumFloor + 0.1, castellumWaterY, water);
    // Downward-sloping sealed siphon outlet plunging into a grounded stone entry shaft toward Wilson's Arch.
    dressed(new THREE.BoxGeometry(1.6, 2.2, 1.6).translate(castellumX + 4.95, castellumFloor - 0.1, castellumZ));
    dressed(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 8).rotateZ(Math.PI / 2 - 0.55).translate(castellumX + 4.85, castellumFloor + 0.72, castellumZ));
    block(castellumX + 5.75, castellumZ, 1.5, 1.8, castellumFloor - 2.6, castellumFloor + 1.05);

    // SW ridge contour feeder from the Ein Eitam / Bethlehem direction flowing strictly downhill into the Castellum.
    const feederPts: readonly [number, number][] = [
      [-558, 152],
      [-542, 134],
      [-526, 118],
      [-510, 103.2],
    ];
    const feederElev: number[] = feederPts.map(([fx, fz]) => terrainHeightAt(fx, fz) + 0.65);
    feederElev[feederElev.length - 1] = castellumWaterY + 0.02;
    for (let i = feederElev.length - 2; i >= 0; i--) {
      feederElev[i] = Math.max(feederElev[i]!, feederElev[i + 1]! + 0.35);
    }
    for (let i = 0; i < feederPts.length - 1; i++) {
      const [ax, az] = feederPts[i]!, [bx, bz] = feederPts[i + 1]!;
      const ay = feederElev[i]!, by = feederElev[i + 1]!;
      const segLen = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(az - bz, bx - ax);
      const midX = (ax + bx) * 0.5, midZ = (az + bz) * 0.5;
      const foot = footprintTerrainMin(Math.min(ax, bx) - 1, Math.max(ax, bx) + 1, Math.min(az, bz) - 1, Math.max(az, bz) + 1) - 2.5;
      const makeSlopedSeg = (wSeg: number, hBotOff: number, hTopOff: number, zOff: number, into = stone, isBase = false) => {
        const g = new THREE.BoxGeometry(segLen, 1, wSeg);
        const pos = g.getAttribute('position');
        for (let vi = 0; vi < pos.count; vi++) {
          const t = (pos.getX(vi) + segLen * 0.5) / segLen;
          const surf = THREE.MathUtils.lerp(ay, by, t);
          pos.setY(vi, pos.getY(vi) > 0 ? surf + hTopOff : (isBase ? foot : surf + hBotOff));
        }
        pos.needsUpdate = true;
        g.computeVertexNormals();
        dressed(g.translate(0, 0, zOff).rotateY(yaw).translate(midX, 0, midZ), into);
      };
      makeSlopedSeg(1.15, -0.35, -0.10, 0, stone, true);
      makeSlopedSeg(0.28, -0.10, 0.38, -0.435);
      makeSlopedSeg(0.28, -0.10, 0.38, 0.435);
      makeSlopedSeg(0.56, -0.10, 0.14, 0, water);
    }
    // Covered stone tunnel portal headwall where the contour channel emerges from the SW Ein Eitam ridge.
    const portalYaw = Math.atan2(feederPts[0]![1] - feederPts[1]![1], feederPts[1]![0] - feederPts[0]![0]);
    const portalBase = terrainHeightAt(feederPts[0]![0], feederPts[0]![1]) - 1.5;
    dressed(new THREE.BoxGeometry(2.6, (feederElev[0]! + 1.6) - portalBase, 2.2)
      .translate(0, (feederElev[0]! + 1.6 + portalBase) * 0.5, 0)
      .rotateY(portalYaw).translate(feederPts[0]![0], 0, feederPts[0]![1]));
    // Grounded culvert collar where the SW contour conduit crosses the projected First Wall trace (~[-526, 118.8]).
    dressed(new THREE.BoxGeometry(2.6, 1.9, 4.0).translate(-526, feederElev[2]! + 0.65, 118.8));

    stashSpan(stone, westStone, 'eitam_lower_aqueduct');
    stash(water, allWater);

    yield;
    // Josephus, War 5.4.3 — Hippicus, Phasael and Mariamne. Width and
    // overall height in cubits. Distinguish the solid podium, inhabited
    // upper storeys, projecting cornice and stepped parapets.
    for (const [x, z, cubits, podium, height] of [[-721, 120, 25, 30, 80], [-735, 166, 40, 40, 90], [-710, 210, 20, 20, 50]]) {
      const w = cubits * AMAH, h = height * AMAH;
      const base = terrainHeightAt(x, z);
      const mid = base + podium * AMAH, top = base + h - 2;
      block(x, z, w, w, footprintTerrainMin(x - w / 2, x + w / 2, z - w / 2, z + w / 2) - 6, mid);
      block(x, z, w + 1, w + 1, mid - 0.9, mid);
      block(x, z, w - 1, w - 1, mid, top);
      block(x, z, w, w, top - 1.5, top - 0.8);
      block(x, z, w + 0.8, w + 0.8, top - 0.8, top);
      const n = Math.round(w / 2.1);
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        const u = w * ((i + 0.5) / n - 0.5);
        for (const [dx, dz] of [[u, s * (w / 2 - 0.35)], [s * (w / 2 - 0.35), u]]) {
          block(x + dx, z + dz, 1.18, 1.18, top, top + 1.45);
          block(x + dx, z + dz, 0.86, 0.86, top + 1.45, top + 2);
          if (i > 0 && i < n - 1) block(x + dx, z + dz, 0.44, 0.44, top - 6, top - 3.2, openings);
        }
      }
    }
    stashSpan(stone, westStone, 'jerusalem_citadel_reservoirs');
    stash(openings, allOpenings);

    yield;
    // Kidron, west-facing facades. Traditional monument names identify
    // the sites, without assigning an occupant or adding sculpted figures.
    const monument = (x: number, z: number, pyramid: boolean) => {
      const y = platform(x, z, 8.4, 8.4);
      block(x, z, 7.2, 7.2, y, y + 7.2);
      block(x, z, 7.8, 7.8, y, y + 0.74);
      for (const s of [-1, 1]) for (const u of [-2.96, -1, 1, 2.96]) {
        column(x + u, z + s * 3.54, y + 0.74, 5.55, 0.36);
        column(x + s * 3.54, z + u, y + 0.74, 5.55, 0.36);
      }
      block(x, z, 7.94, 7.94, y + 6.29, y + 6.68);
      block(x, z, 8.2, 8.2, y + 7.2, y + 7.76);
      if (pyramid) {
        dressed(new THREE.ConeGeometry(5.67, 5.3, 4).rotateY(Math.PI / 4).translate(x, y + 10.41, z));
      } else {
        dressed(new THREE.CylinderGeometry(2.9, 3.2, 3.4, 16).translate(x, y + 9.46, z));
        const profile = [[3.2, 0], [3.2, 0.42], [2.9, 0.55], [1.9, 3], [0.95, 6], [0.4, 8.2], [0, 9.2]];
        dressed(new THREE.LatheGeometry(profile.map(([r, v]) => new THREE.Vector2(r, v)), 16)
          .translate(x, y + 11.16, z));
      }
    };
    monument(277.4, 106.7, false); // Yad Avshalom
    monument(290, 162, true); // Zechariah
    // Bnei Chezir: two free-standing columns between the rock returns.
    const rock = platform(286, 146, 10, 14);
    const porch = rock + 6;
    block(286, 146, 10, 14, rock, porch);
    block(289, 146, 4, 14, porch, rock + 9.95);
    for (const s of [-1, 1]) {
      block(284, 146 + s * 5.55, 6, 2.9, porch, porch + 3);
      column(282, 146 + s * 1.45, porch, 3, 0.46);
      block(286.95, 146 + s * 1.8, 0.15, 1.25, porch, porch + 2.38, openings);
    }
    block(284, 146, 6, 14, porch + 3, porch + 3.95);
    block(286, 146, 10, 14, porch + 3.95, rock + 15);
    block(281, 146, 0.6, 14.2, porch + 3.64, porch + 3.95);
    stashSpan(stone, eastNorthStone, 'kidron_tombs');
    stash(openings, allOpenings);
    flushColumns('kidron_tombs');
    {
      // Transcription with illustrative line breaks, not a facsimile. The letters are cut in the square script of the
      // Second Temple that the Keilim Studio uses. Its table comes with the studio, so the stone is blank until it loads.
      // `Carving` writes a final letter as its plain form, which is right for Ktav Ivri. So the three finals of this text go
      // in under digits, with strokes of their own.
      const finals: Readonly<Record<string, string>> = { ם: '1', ן: '2', ף: '3' };
      const lines = ['זה הקבר והנפש שלאלעזר חניה יועזר יהודה שמעון יוחנן',
        'בני יוסף בן עובד יוסף ואלעזר בני חניה', 'כהנים מבני חזיר'].map((line) => line.replace(/[םןף]/g, (letter) => finals[letter]!));
      const finalStrokes = { 1: '0.4 0.2 0.4 5 3.6 5 3.6 0.2 0.4 0.2', 2: '1 5 2.4 5 2.4 -1.6', 3: '0.4 2.6 0.4 4.6 1.2 5 3.4 5 3.6 4.2 3.6 -1.6' };
      const carving = new Carving(1536, 268);
      const look = { tone: limestoneTone([0.83, 0.745, 0.61], 31, 0.05), groove: [0.25, 0.18, 0.13] as [number, number, number] };
      const { map, bump } = yield* carving.texturesSteps(look);
      own(map);
      own(bump);
      const inscription = own(noPtLights(new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.006, roughness: 0.92 })));
      const plane = own(new THREE.PlaneGeometry(1.09, 0.19).rotateY(-Math.PI / 2)
        .translate(280.992, porch + 3.33, 146));
      const panel = tagSource(new THREE.Mesh(plane, inscription), 'kidron_tombs');
      panel.name = 'bnei-chezir-priestly-inscription';
      herodianDetails.add(panel);
      inscriptionLoad = import('./keilimExtraArchaeology').then(async ({ SQUARE_HEBREW }) => {
        if (disposed) return;
        carving.text(lines, { glyphs: { ...SQUARE_HEBREW, ...finalStrokes }, rtl: true, margin: 24, aspect: 1.05, pen: 0.36, tracking: 1, ascent: 7.2, descent: 1.8, leading: 0.8, seed: 31 });
        const cut = await run(carving.texturesSteps(look));
        for (const [shown, next] of [[map, cut.map], [bump, cut.bump]] as const) {
          (shown.image.data as Uint8Array).set(next.image.data as Uint8Array);
          shown.needsUpdate = true;
          next.dispose();
        }
      }).catch((error: unknown) => console.warn('The letters of the Bnei Chezir inscription failed to load:', error));
    }

    yield;
    // Breichas Yisrael, clear of the axial north bridge. The rim and
    // surface share a single datum even where the ridge rises to the north.
    const bed = platform(66, -297, 84, 42);
    block(66, -297, 79, 37, bed, bed + 0.3, water);
    for (const side of [-1, 1]) {
      block(66, -297 + side * 19.75, 84, 2.5, bed, bed + 1.65);
      block(66 + side * 40.75, -297, 2.5, 37, bed, bed + 1.65);
      block(66, -297 + side * 19.75, 84.4, 2.9, bed + 1.65, bed + 1.96);
      block(66 + side * 40.75, -297, 2.9, 36.6, bed + 1.65, bed + 1.96);
    }
    for (let i = 0; i < 8; i++) block(66, -278.8 - i * 0.6, 12, 0.6, bed, bed + 1.8 - 0.2 * i);
    stashSpan(stone, eastNorthStone, 'jerusalem_citadel_reservoirs');
    stash(water, allWater);

    yield;
    // Aliyah laregel camps below the olive terraces. One linen prototype
    // and a single masonry batch for stepped pads, press beds and rollers.
    const tents: THREE.Matrix4[] = [];
    for (const [cx, cz] of [[309, -111], [331, 24], [304, 205], [365, 274]]) {
      for (const [dx, dz] of [[0, -9], [2, 0], [0, 9], [-11, -5], [-11, 5]]) {
        const x = cx + dx, z = cz + dz;
        const y = platform(x, z, 6.4, 6.8, 0.09);
        tents.push(new THREE.Matrix4().makeRotationY(dx < 0 ? 1.57 : -1.57).setPosition(x, y, z));
      }
      const x = cx - 6;
      const y = platform(x, cz, 3.3, 3.3);
      const rimProfile = [[0, 0], [1.42, 0], [1.42, 0.65], [1.18, 0.65], [1.18, 0.24], [0, 0.24]];
      dressed(new THREE.LatheGeometry(rimProfile.map(([r, v]) => new THREE.Vector2(r, v)), 16).translate(x, y, cz));
      dressed(new THREE.CylinderGeometry(0.84, 0.84, 0.37, 14).rotateZ(Math.PI / 2).translate(x, y + 1.08, cz));
    }
    const section = new THREE.Shape();
    section.moveTo(-2.62, 0);
    section.lineTo(-0.32, 2.92);
    section.lineTo(0.32, 2.92);
    section.lineTo(2.62, 0);
    section.lineTo(2.41, 0);
    section.lineTo(0.25, 2.75);
    section.lineTo(-0.25, 2.75);
    section.lineTo(-2.41, 0);
    section.closePath();
    const linen = own(new THREE.ExtrudeGeometry(section, { depth: 5.4, bevelEnabled: false }).translate(0, 0, -2.7));
    batch('pilgrim-linen-tents', 'jerusalem_citadel_reservoirs', linen, roofMat!, tents, [0xf2d6a6, 0xf7e9cc, 0xd3a775, 0xe6ba89]);
    stashSpan(stone, eastNorthStone, 'jerusalem_citadel_reservoirs');
    yield;
    // Keep Herodian landmark stone in 3 spatial MergedCityMesh zones so off-screen blocks frustum-cull cleanly.
    const outerWalls = ancientOuterWallGeometries();
    const emitStoneZone = (name: string, entries: Array<{ parts: THREE.BufferGeometry[]; source: string }>) => {
      const zoneParts: THREE.BufferGeometry[] = [];
      const spans: CitySourceSpan[] = [];
      let faceEnd = 0;
      for (const { parts, source } of entries) {
        if (!parts.length) continue;
        let tris = 0;
        for (const g of parts) {
          tris += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
          zoneParts.push(g);
        }
        faceEnd += tris;
        spans.push({ end: faceEnd, source });
        parts.length = 0;
      }
      if (!zoneParts.length) return;
      const merged = mergeGeometries(zoneParts, false);
      for (const g of zoneParts) g.dispose();
      if (!merged) return;
      own(indexExact(merged));
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new MergedCityMesh(merged, landmarkMats.limestone, spans);
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      if (spans[0]?.source) tagSource(mesh, spans[0].source);
      herodianDetails.add(mesh);
    };
    emitStoneZone('herodian-stone-south', [
      ...southStone,
      { parts: [outerWalls.south], source: 'jerusalem_city_walls_circuit' },
    ]);
    emitStoneZone('herodian-stone-west', [
      ...westStone,
      { parts: [outerWalls.west], source: 'jerusalem_city_walls_circuit' },
    ]);
    emitStoneZone('herodian-stone-east', [
      ...eastNorthStone,
    ]);
    flush('herodian-city-water', 'jerusalem_citadel_reservoirs', allWater, waterMat);
    flush('herodian-recesses', 'jerusalem_citadel_reservoirs', allOpenings, darkSlateMat);
  }

  const herodianSteps = (function* (): Steps<void> {
    ensureRidgeBuilt();
    ensureAncientAssets();

    yield* buildHerodianDetails();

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

    // B. Broader Herodian Lower City houses outside the narrow Solomonic spur
    for (let tries = 0; tries < 9000 && lowerMatrices.length < 160; tries++) {
      yield;
      const z = 305 + Math.pow(ancientRand(), 0.85) * 450;
      const x = -145 + ancientRand() * (275 - Math.min(118, Math.max(0, z - 350)));
      const w = 6.5 + ancientRand() * 6.5;
      const d = 6.5 + ancientRand() * 6.5;
      const h = 4.5 + ancientRand() * 5.2;
      const yaw = (Math.floor(ancientRand() * 4) * Math.PI) / 2 + (ancientRand() - 0.5) * 0.22;
      const placed = tryPlaceAncient(x, z, w, h, d, yaw);
      if (!placed) continue;
      lowerMatrices.push(placed.mat);
      lowerColors.push(placed.c);
      if (ancientRand() < 0.28) {
        lowerDomeMats.push(placed.mat);
        lowerDomeCols.push(new THREE.Color().setRGB(0.88 * placed.tone, 0.83 * placed.tone, 0.72 * placed.tone));
      }
    }

    // C. Upper City / Har Tzion Herodian Villas
    for (let tries = 0; tries < 2400 && villaMatrices.length < 220; tries++) {
      yield;
      const x = -218 - Math.pow(ancientRand(), 0.82) * 440;
      const z = -190 + ancientRand() * 610;
      const w = 10 + ancientRand() * 11;
      const d = 9 + ancientRand() * 10;
      const h = 6.2 + ancientRand() * 6.8;
      const yaw = (Math.floor(ancientRand() * 4) * Math.PI) / 2 + (ancientRand() - 0.5) * 0.14;
      const placed = tryPlaceAncient(x, z, w, h, d, yaw);
      if (!placed) continue;
      villaMatrices.push(placed.mat);
      villaColors.push(placed.c);
      roofMatrices.push(placed.mat);
      const rp = ancientRand();
      const roofHex = rp < 0.45 ? 0xa95838 : rp < 0.78 ? 0xb87642 : 0xcbb696;
      const rt = 0.88 + ancientRand() * 0.20;
      const rc = new THREE.Color(roofHex);
      roofColors.push(rc.multiplyScalar(rt));
    }

    // D. Bezetha Northern Quarter — strictly south/inside of the Third Wall (-340,-430) -> (115,-490) -> (142,-365)
    for (let tries = 0; tries < 1400 && northMatrices.length < 180; tries++) {
      yield;
      const x = -310 + ancientRand() * 420;
      const wallZ = -430 + ((x + 340) / 455) * -60;
      const maxNorthZ = wallZ + 18;
      if (maxNorthZ >= -304) continue;
      const z = -298 - Math.pow(ancientRand(), 0.85) * (-298 - maxNorthZ);
      if (z < maxNorthZ) continue;
      const w = 7 + ancientRand() * 7;
      const d = 6.5 + ancientRand() * 6.5;
      const h = 4.6 + ancientRand() * 4.8;
      const yaw = (Math.floor(ancientRand() * 4) * Math.PI) / 2 + (ancientRand() - 0.5) * 0.25;
      const placed = tryPlaceAncient(x, z, w, h, d, yaw);
      if (!placed) continue;
      northMatrices.push(placed.mat);
      northColors.push(placed.c);
      if (ancientRand() < 0.28) {
        northDomeMats.push(placed.mat);
        northDomeCols.push(new THREE.Color().setRGB(0.88 * placed.tone, 0.83 * placed.tone, 0.72 * placed.tone));
      }
    }

    // E. Western Valley / Tyropoeon Street Quarter (ultra_low fallback north of Wilson's Arch, strictly inside walls)
    for (let tries = 0; tries < 2200 && lowerMatrices.length < 250; tries++) {
      yield;
      const x = -540 + ancientRand() * 328;
      const z = -200 + ancientRand() * 280;
      const w = 7.0 + ancientRand() * 6.0;
      const d = 6.5 + ancientRand() * 6.0;
      const h = 4.6 + ancientRand() * 4.8;
      const yaw = (Math.floor(ancientRand() * 4) * Math.PI) / 2 + (ancientRand() - 0.5) * 0.16;
      const placed = tryPlaceAncient(x, z, w, h, d, yaw);
      if (!placed) continue;
      lowerMatrices.push(placed.mat);
      lowerColors.push(placed.c);
      if (ancientRand() < 0.24) {
        lowerDomeMats.push(placed.mat);
        lowerDomeCols.push(new THREE.Color().setRGB(0.88 * placed.tone, 0.83 * placed.tone, 0.72 * placed.tone));
      }
    }

    yield;
    makeBatch(herodianCityGroup, 'city-herodian-houses', flatFarGeo!, ancientStoneMat!,
      [...lowerMatrices, ...northMatrices], [...lowerColors, ...northColors]);
    makeBatch(herodianCityGroup, 'city-herodian-domes', domeGeo!, domeMat,
      [...lowerDomeMats, ...northDomeMats], [...lowerDomeCols, ...northDomeCols]);
    makeBatch(herodianCityGroup, 'city-upper-villas', villaGeo!, ancientStoneMat!, villaMatrices, villaColors);
    makeBatch(herodianCityGroup, 'city-villa-roofs', hipRoofGeo!, roofMat!, roofMatrices, roofColors);

    const estWallGeo = own(indexExact(ancientEstimatedWallGeometry()));
    const estCityWalls = new THREE.Mesh(estWallGeo, estimatedWallMat);
    estCityWalls.name = 'herodian-estimated-walls';
    estCityWalls.castShadow = false;
    estCityWalls.receiveShadow = false;
    tagSource(estCityWalls, 'jerusalem_city_walls_circuit');
    herodianDetails.add(estCityWalls);
    yield;
    registerLazySubtree(herodianCityGroup);
    yield;
    registerLazySubtree(herodianDetails);
  })();
  const ensureHerodianBuilt = (): void => {
    if (herodianBuilt || herodianLoad) return;
    // Like every city, it is seated while its own era is shown. The next visit takes up what is left.
    const part = run(whileWanted(herodianSteps, () => !disposed && !presentOnly && era === 'bayis_sheni'));
    if (!(part instanceof Promise)) {
      herodianBuilt = true;
      return;
    }
    herodianLoad = part.then(async (done) => {
      if (done === null) return;
      await opts.warm?.([herodianCityGroup, herodianDetails]);
      herodianBuilt = true;
    }).catch((error: unknown) => console.warn('The landmarks of Bayis Sheni failed to load:', error)).finally(() => {
      herodianLoad = null;
      if (!disposed) syncVisibility();
    });
  };

  // -------------------------------------------------------------------------
  // Modern-Day Jerusalem Groups (Lazy Real Aerials + OpenFreeMap 3D Buildings)
  // -------------------------------------------------------------------------
  const modernGroup = new THREE.Group();
  modernGroup.name = 'modern-day-jerusalem';
  const presentDayReligiousLandmarks = new THREE.Group();
  presentDayReligiousLandmarks.name = 'present-day-religious-landmarks';
  presentDayReligiousLandmarks.visible = false;
  quarters.add(modernGroup, presentDayReligiousLandmarks);

  let disposed = false;
  let modernNearTex: THREE.Texture | null = null;
  let modernWideTex: THREE.Texture | null = null;
  let modernAerialMat: THREE.MeshStandardMaterial | null = null;
  let modernAerialCap: number | undefined | null = null;
  let modernAerialReloadToken = 0;
  let modernLoadPromise: Promise<void> | null = null;
  let modernLoaded = false;
  let fullModernCity: ModernJerusalemFullController | null = null;
  const defaultModernCamPos = new THREE.Vector3(0, 60, 180);

  const configureAerialTex = (tex: THREE.Texture): THREE.Texture => {
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    // Quality-aware: three clamps this to the renderer's real maximum.
    tex.anisotropy = anisotropyFor(textureQuality(), 16).color;
    tex.needsUpdate = true;
    return tex;
  };

  const isModernAerialActive = (): boolean =>
    ((era === 'bayis_shlishi' && existingPlatformOn) || presentOnly)
    && !detectFilteredOrOfflineNetwork().shouldUseProceduralFallback;

  yield;
  const asphalt = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'ofel-asphalt', roughness: 0.97, map: own(asphaltMap()),
  })));
  const perimeter = new THREE.Group();
  perimeter.name = 'modern-perimeter';
  perimeter.add(new THREE.Mesh(own(roadSurface(false, true)), asphalt),
    new THREE.Mesh(own(roadSurface(false, false)), landmarkMats.limestone));
  const kidronParapet = new THREE.Mesh(own(roadSurface(true, false)), landmarkMats.limestone);
  quarters.add(perimeter, kidronParapet);
  yield;

  // Enabled selects the modern grade. Null maps keep the procedural road
  // visible while offline, on the square mount, or during a failed download.
  const syncRoad = () => {
    const modern = era === 'bayis_shlishi' && !presentOnly;
    const photo = modernLoaded && isModernAerialActive();
    hillside.visible = isJerusalemEra(era);
    if (terraces) terraces.visible = !photo;
    perimeter.visible = modern && !photo;
    // The real Bing aerial photo already renders the eastern Kidron road/edge; hiding the thin curb removes the dotted-slope aliasing seen only in bayis_shlishi.
    kidronParapet.visible = false;
    opts.onModernAerial?.(photo ? modernNearTex : null, photo ? modernWideTex : null, modern || photo);
  };

  const ensureModernLoaded = (): void => {
    if (disposed || modernLoadPromise) return;

    modernLoadPromise = (async () => {
      let nearRaw: THREE.Texture | null = null;
      let wideRaw: THREE.Texture | null = null;
      let transferred = false;
      try {
        const matQuality = textureQuality();
        const loadedCap = textureCap(matQuality, true);
        const [nearRes, wideRes, fullModRes] = await Promise.allSettled([
          loadCappedPhoto(assetUrl('textures/jerusalem-aerial-near.webp'), matQuality, true),
          loadCappedPhoto(assetUrl('textures/jerusalem-aerial-wide.webp'), matQuality, true),
          import('./modernJerusalemFull'),
        ]);
        if (nearRes.status === 'fulfilled') nearRaw = nearRes.value;
        if (wideRes.status === 'fulfilled') wideRaw = wideRes.value;

        if (disposed) return;
        if (nearRes.status === 'rejected') throw nearRes.reason;
        if (wideRes.status === 'rejected') throw wideRes.reason;

        modernNearTex = configureAerialTex(nearRaw!);
        modernWideTex = configureAerialTex(wideRaw!);
        modernAerialCap = loadedCap;
        transferred = true;
        // Activate the photo road grade BEFORE streaming JMCH chunks so chunk decoding sees the exact active terrain grade.
        if (isModernAerialActive()) {
          opts.onModernAerial?.(modernNearTex, modernWideTex, true);
        }

        // Prefer lazy spatial chunk-streamed Full Modern Jerusalem (47k+ buildings, 2,200+ km streets, 73k+ trees & 5 new landmarks).
        // Fall back seamlessly to the cached legacy J3DB v2 prism file if the chunked manifest is unavailable (e.g. offline pack).
        let streamedMounted = false;
        if (fullModRes.status === 'fulfilled') {
          const fullCtrl = await run(fullModRes.value.createModernJerusalemFullSteps({
            baseUrl: assetUrl('data/jerusalem-modern/'),
            quality,
            sacredBoundary: opts.getSacredBoundary?.(),
            impostorFactory: createModernTreeImpostorFactory(() => quality),
            onChunkLoaded: (_chunkId, chunkGroup) => {
              if (!disposed) opts.onModernReady?.(chunkGroup);
            },
          }));
          if (fullCtrl.manifestReady) await fullCtrl.manifestReady;
          if (disposed) {
            fullCtrl.dispose();
            return;
          }
          if (fullCtrl.getStats().manifestLoaded) {
            fullModernCity = fullCtrl;
            modernGroup.add(fullCtrl.group);
            fullCtrl.setVisible(modernGroup.visible);
            fullCtrl.update(
              opts.getCameraPosition?.() ?? defaultModernCamPos,
              opts.getSolarHour?.() ?? 10,
              quality,
              opts.getSacredBoundary?.(),
            );
            streamedMounted = true;
          } else {
            fullCtrl.dispose();
          }
        }

        if (!streamedMounted) {
          const binResp = await fetch(assetUrl('data/jerusalem-3d-buildings.bin'));
          if (!binResp.ok) throw new Error(`HTTP ${binResp.status} loading jerusalem-3d-buildings.bin`);
          const binBuf = await binResp.arrayBuffer();
          if (disposed) return;

          const { roofGeo, wallGeo } = await run(decodeJ3dbV2Steps(binBuf));
          if (disposed) {
            roofGeo.dispose();
            wallGeo.dispose();
            return;
          }
          own(roofGeo);
          own(wallGeo);

          const aerialRoofMat = own(createAerialRoofMaterial(modernNearTex, modernWideTex));
          modernAerialMat = aerialRoofMat;
          const aerialWallMat = own(createAerialWallMaterial());

          const roofMesh = new THREE.Mesh(roofGeo, aerialRoofMat);
          roofMesh.name = 'modern-jerusalem-roofs';
          roofMesh.castShadow = false;
          roofMesh.receiveShadow = false;
          modernGroup.add(roofMesh);

          const wallMesh = new THREE.Mesh(wallGeo, aerialWallMat);
          wallMesh.name = 'modern-jerusalem-walls';
          wallMesh.castShadow = false;
          wallMesh.receiveShadow = false;
          modernGroup.add(wallMesh);
        }

        // Soften modern landmark limestone/trim reflectance so King David Hotel & Great Synagogue blend naturally at twilight.
        const heroLimestoneMat = own(landmarkMats.limestone.clone());
        heroLimestoneMat.name = 'modern-hero-limestone-mat';
        heroLimestoneMat.onBeforeCompile = landmarkMats.limestone.onBeforeCompile;
        heroLimestoneMat.customProgramCacheKey = landmarkMats.limestone.customProgramCacheKey;
        heroLimestoneMat.defines = { ...heroLimestoneMat.defines, TB_NO_POINT_LIGHTS: '' };
        if (heroLimestoneMat instanceof THREE.MeshStandardMaterial) {
          heroLimestoneMat.color.multiply(new THREE.Color(0xcabca6));
          heroLimestoneMat.roughness = 0.96;
          own({ dispose: materials.linkClone('jerusalemLimestone', heroLimestoneMat, { preserveColor: true, preserveRoughness: true, preserveMetalness: true }) });
        }

        const heroShishMat = own(landmarkMats.shish.clone());
        heroShishMat.name = 'modern-hero-shish-mat';
        heroShishMat.onBeforeCompile = landmarkMats.shish.onBeforeCompile;
        heroShishMat.customProgramCacheKey = landmarkMats.shish.customProgramCacheKey;
        heroShishMat.defines = { ...heroShishMat.defines, TB_NO_POINT_LIGHTS: '' };
        if (heroShishMat instanceof THREE.MeshStandardMaterial) {
          heroShishMat.color.multiply(new THREE.Color(0xc2b49e));
          heroShishMat.roughness = 0.92;
          own({ dispose: materials.linkClone('avneiShish', heroShishMat, { preserveColor: true, preserveRoughness: true, preserveMetalness: true }) });
        }

        const heroGeos = buildModernHeroAccents(
          modernGroup,
          presentDayReligiousLandmarks,
          heroLimestoneMat,
          heroShishMat,
          domeMat,
          steelWhiteMat,
          darkSlateMat,
          goldDomeMat,
        );
        for (const g of heroGeos) own(g);

        await opts.warm?.([modernGroup, presentDayReligiousLandmarks]);
        if (disposed) return;
        modernLoaded = true;
        clearExternalTileFailure();
        opts.onModernReady?.(modernGroup);
        opts.onModernReady?.(presentDayReligiousLandmarks);
        syncRoad();
      } catch (err) {
        if (disposed) return;
        recordExternalTileFailure();
        // A storage-restricted browser may not retain the failure flag. Avoid a
        // recursive retry here, and let a later network or era change retry.
        modernLoadPromise = null;
        modernGroup.visible = false;
        syncRoad();
        console.warn('Modern aerial Jerusalem failed to load:', err);
      } finally {
        if (!transferred) {
          nearRaw?.dispose();
          wideRaw?.dispose();
        }
      }
    })();
  };

  // -------------------------------------------------------------------------
  // Approaching Pilgrim Procession Streams (Lazy, 6×7 lathe for 250–600 m range)
  // -------------------------------------------------------------------------
  const pilgrimMat = own(noPtLights(new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0,
  })));
  const pilgrimRand = seededRandom(7193);

  let ancientPilgrimGeo: THREE.BufferGeometry | undefined;
  const getAncientPilgrimGeo = (): THREE.BufferGeometry => {
    if (ancientPilgrimGeo) return ancientPilgrimGeo;
    const profile: [number, number][] = [
      [0.24, 0.0], [0.19, 0.94], [0.24, 1.38],
      [0.07, 1.52], [0.105, 1.66], [0.095, 1.79], [0.0, 1.84],
    ];
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6);
    g.scale(1.06, 1, 0.78);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(x, z);
      const fold = 0.88 + 0.12 * Math.cos(ang * 5);
      let r = fold, gr = fold, b = fold;
      if (y > 0.88 && y < 1.04) { r *= 0.62; gr *= 0.56; b *= 0.52; }
      else if (y > 1.49 && y < 1.69) { r = 0.84; gr = 0.67; b = 0.54; }
      else if (y >= 1.69) { r = 0.95; gr = 0.92; b = 0.85; }
      col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    ancientPilgrimGeo = own(g);
    return ancientPilgrimGeo;
  };

  let ancientWomanPilgrimGeo: THREE.BufferGeometry | undefined;
  const getAncientWomanPilgrimGeo = (): THREE.BufferGeometry => {
    if (ancientWomanPilgrimGeo) return ancientWomanPilgrimGeo;
    // Modest ancient floor-length A-line tunic + draped shawl & woven head-veil (mitpachat)
    const profile: [number, number][] = [
      [0.29, 0.0], [0.24, 0.54], [0.165, 0.96], [0.21, 1.34],
      [0.135, 1.48], [0.125, 1.62], [0.115, 1.74], [0.0, 1.79],
    ];
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6);
    g.scale(1.0, 1, 0.82);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(x, z);
      const fold = 0.88 + 0.12 * Math.cos(ang * 6);
      let r = fold, gr = fold, b = fold;
      if (y > 0.88 && y < 1.04) { r *= 0.72; gr *= 0.66; b *= 0.60; }
      else if (y >= 1.46 && y < 1.66) {
        if (z > 0.025) { r = 0.85; gr = 0.68; b = 0.55; }
        else { r = 0.94; gr = 0.90; b = 0.82; }
      } else if (y >= 1.66) {
        r = 0.95; gr = 0.91; b = 0.84;
      }
      col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    ancientWomanPilgrimGeo = own(g);
    return ancientWomanPilgrimGeo;
  };

  const ANCIENT_WOMEN_PALETTE = [0xb36454, 0x3b5882, 0x6f8463, 0xe4dac4, 0x704a62, 0xc49545] as const;

  const applyLandmarkShadowQuality = (): void => {
    const castNear = quality === 'high' || quality === 'ultra';
    const center = new THREE.Vector3();
    const box = new THREE.Box3();
    pickable.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry || mesh.userData.neverCastsShadow) return;
      if (!castNear) {
        mesh.castShadow = false;
        return;
      }
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingBox) return;
      box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      box.getCenter(center);
      // Enable shadows selectively for prominent Ophel / Ir David landmarks within 280 m of Har HaBayis.
      mesh.castShadow = Math.hypot(center.x, center.z) <= 280;
    });
  };
  applyLandmarkShadowQuality();

  const applyPilgrimQuality = (holder: THREE.Group | undefined): void => {
    if (!holder) return;
    const recv = quality === 'high' || quality === 'ultra';
    const cast = quality === 'ultra';
    holder.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.receiveShadow = recv;
        obj.castShadow = cast;
      }
    });
  };

  const buildPilgrims = (
    name: string,
    geo: THREE.BufferGeometry,
    palette: readonly number[],
    womanGeo: THREE.BufferGeometry,
    womanPalette: readonly number[],
    path: readonly [number, number][],
  ): THREE.Group => {
    const holder = new THREE.Group();
    holder.name = name;
    const count = 140;
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const womanMats: THREE.Matrix4[] = [];
    const womanCols: THREE.Color[] = [];
    // They stand on the long courses and the landings. The stairs between them have no room for a crowd.
    const rishonPromTreads: readonly RoadTread[] = name === 'city-pilgrim-stream-ridge'
      ? [...ophelWay().north, ...ophelWay().south].filter(({ len }) => len > 0.9)
      : [];
    for (let i = 0; i < count; i++) {
      const u = (i / count) * (path.length - 1);
      const seg = Math.min(path.length - 2, Math.floor(u));
      const frac = u - seg;
      const a = path[seg]!;
      const b = path[seg + 1]!;
      let px = THREE.MathUtils.lerp(a[0], b[0], frac) + (pilgrimRand() - 0.5) * 4.2;
      let pz = THREE.MathUtils.lerp(a[1], b[1], frac) + (pilgrimRand() - 0.5) * 4.2;
      let py = terrainHeightAt(px, pz) + 0.42;
      if (name === 'city-pilgrim-stream-ridge') {
        // Keep all 140 Bayis Rishon ridge pilgrims strictly on the open-air paved Ophel Promenade &
        // Givati Moat timber crossing (z >= 245.0, clear of Solomonic Gatehouse solids & low north bridge lintel step).
        pz = Math.max(245.0, pz);
        if (pz >= 319.2 && pz < FIRST_TEMPLE_MOAT_BRIDGE.northZM) pz = 318.2;
        if (pz >= FIRST_TEMPLE_MOAT_BRIDGE.northZM && pz <= FIRST_TEMPLE_MOAT_BRIDGE.southZM) {
          px = FIRST_TEMPLE_MOAT_BRIDGE.xCenterM + (pilgrimRand() - 0.5) * (FIRST_TEMPLE_MOAT_BRIDGE.widthM - 2.2);
          const surf = firstTempleMoatBridgeSurfaceY(px, pz, terrainHeightAt);
          pz = surf.snappedZ;
          py = surf.y;
        } else {
          let bestTread: RoadTread | null = null;
          let bestDist2 = Infinity;
          for (const t of rishonPromTreads) {
            const d2 = (px - t.mx) ** 2 + Math.max(0, Math.abs(pz - t.mz) - t.len / 2) ** 2;
            if (d2 < bestDist2) { bestDist2 = d2; bestTread = t; }
          }
          if (bestTread && bestDist2 <= 225) {
            const dx = px - bestTread.mx;
            const dz = pz - bestTread.mz;
            const c = Math.cos(bestTread.yaw);
            const s = Math.sin(bestTread.yaw);
            const halfLim = pz >= 319.0 && pz < FIRST_TEMPLE_MOAT_BRIDGE.northZM
              ? Math.min(bestTread.half - 0.95, FIRST_TEMPLE_MOAT_BRIDGE.widthM * 0.5 - 0.95)
              : bestTread.half - 0.95;
            const across = THREE.MathUtils.clamp(dx * s + dz * c, -halfLim, halfLim);
            const riserPad = Math.min(0.42, bestTread.len * 0.35);
            const loAlong = -bestTread.len * 0.5 + across * bestTread.start + riserPad;
            const hiAlong = bestTread.len * 0.5 + across * bestTread.end - riserPad;
            const along = loAlong < hiAlong
              ? THREE.MathUtils.clamp(dx * c - dz * s, loAlong, hiAlong)
              : (loAlong + hiAlong) * 0.5;
            px = bestTread.mx + along * c + across * s;
            pz = bestTread.mz - along * s + across * c;
            const surfY = pz >= 319.5 && pz < FIRST_TEMPLE_MOAT_BRIDGE.northZM
              ? Math.max(bestTread.y, firstTempleMoatBridgeSurfaceY(px, pz, terrainHeightAt).y)
              : bestTread.y;
            py = Math.max(surfY, drawnTerrainHeightAt(px, pz, false), drawnTerrainHeightAt(px, pz, true));
          } else {
            py = 0.5 * (drawnTerrainHeightAt(px, pz, false) + drawnTerrainHeightAt(px, pz, true));
          }
        }
      }
      const isWoman = i % 5 === 1 || i % 5 === 3;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, pilgrimRand() * Math.PI * 2, 0);
      const s = (isWoman ? 0.85 : 0.88) + pilgrimRand() * 0.21;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      if (isWoman) {
        womanMats.push(dummy.matrix.clone());
        womanCols.push(new THREE.Color().setHex(womanPalette[womanCols.length % womanPalette.length]!));
      } else {
        mats.push(dummy.matrix.clone());
        cols.push(new THREE.Color().setHex(palette[cols.length % palette.length]!));
      }
    }
    makeBatch(holder, name, geo, pilgrimMat, mats, cols);
    makeBatch(holder, `${name}-women`, womanGeo, pilgrimMat, womanMats, womanCols);
    applyPilgrimQuality(holder);
    quarters.add(holder);
    registerLazySubtree(holder);
    return holder;
  };

  let ridgePilgrims: THREE.Group | undefined;
  let pilgrimsVisible = true;
  // Circling Jerusalem Doves
  const doves = buildCirclingDoves();
  group.add(doves.mesh);
  yield;
  // Outside `quarters`: the mountains also stand round the city of today, and they are never culled.
  const horizonHills = buildHorizonHills(own);
  group.add(horizonHills);
  yield;

  let era: TempleEraId = 'bayis_shlishi';
  let existingPlatformOn = true;
  let presentOnly = false;
  let showPresentDayReligiousLandmarks = false;

  // -------------------------------------------------------------------------
  // Cities, camps and settlements of all six eras (`cityErasEarly.ts`, `cityErasJerusalem.ts`), one lazy part per era
  // -------------------------------------------------------------------------
  interface Expansion { era: TempleEraId; scale: number; half: number; load: Promise<void>; city: LivingCity | null }
  const expansions = new Map<TempleEraId, Expansion>();
  let expansionMats: CityMaterials | undefined;
  const cityMaterials = (): CityMaterials => {
    if (expansionMats) return expansionMats;
    const stone = own(noPtLights(materials.jerusalemLimestone.clone()));
    stone.name = 'city-expansion-stone';
    stone.color.setHex(0xffffff);
    stone.vertexColors = true;
    stone.roughness = 0.95;
    stone.metalness = 0;
    stone.side = THREE.FrontSide;
    stone.normalScale.set(0.45, 0.45);
    own({ dispose: materials.linkClone('jerusalemLimestone', stone, { preserveColor: true, preserveRoughness: true, preserveMetalness: true, preserveNormalScale: true }) });
    const cloth = own(noPtLights(new THREE.MeshStandardMaterial({
      name: 'city-expansion-goat-hair', map: own(goatHairWeave()), vertexColors: true, roughness: 0.97, metalness: 0,
    })));
    const plain = own(noPtLights(new THREE.MeshStandardMaterial({
      name: 'city-expansion-plain', vertexColors: true, roughness: 0.96, metalness: 0,
    })));
    return (expansionMats = { stone, cloth, plain });
  };

  /** The scale that main.ts gives the Temple for the chosen amah. The hills and Yerushalayim keep their surveyed size. */
  const templeScale = (): number => {
    for (const { scale, position } of group.parent?.children ?? []) {
      if (scale.x !== 1 && scale.x === scale.y && scale.x === scale.z
        && Math.abs(position.x - SCALE_PIVOT_METERS[0] * (1 - scale.x)) < 1e-6) return scale.x;
    }
    return 1;
  };
  /** The camps of the Mishkan and the town of Shiloh stand on land that is drawn at the scale of the Temple. */
  const scalesWithTemple = (id: TempleEraId): boolean => !isJerusalemEra(id);

  /** Rank of the quality for `CityExpansion.setRank`. */
  const qualityRank = (): number => ({ ultra_low: 0, low: 1, medium: 2, high: 3, ultra: 3 })[quality];
  const wantsExpansion = (): boolean => era !== 'givon' && !presentOnly && (era !== 'bayis_shlishi' || !isModernAerialActive());
  /** From low quality upward the streets and quarters of the expansion take the place of the scattered boxes (ultra_low keeps the minimal boxes). */
  const isReplaced = (): boolean => qualityRank() >= 1 && !!expansions.get(era)?.city;

  /** Metres round a trunk that the crown of a tree covers. */
  const CROWN = 6;
  /** Half of the side of Har HaBayis in amos. The larger reading (`harHaBayisScale`) belongs to Bayis Shlishi alone. */
  const mountHalf = (): number => (era === 'bayis_shlishi' ? shownMountHalf() : HAR_HABAYIS.half);
  /**
   * Trees leave the ground inside the walls of the era, and Har HaBayis at the size that the visitor chose. The terrain keeps
   * the mount of 500 amos clear itself.
   */
  const treeless = { id: '' as TempleEraId | '', half: 0, scale: 1, broadWall: true };
  const syncTrees = (): void => {
    const id = presentOnly ? '' : era;
    const half = mountHalf();
    const scale = templeScale();
    const broadWall = broadWallEnabled;
    if (id === treeless.id && half === treeless.half && scale === treeless.scale && broadWall === treeless.broadWall) return;
    Object.assign(treeless, { id, half, scale, broadWall });
    if (id && half > HAR_HABAYIS.half) {
      const [px, , pz] = SCALE_PIVOT_METERS;
      const reach = half * AMAH * scale + CROWN;
      setTreelessGround((x, z) => Math.max(Math.abs(x - px * (1 - scale)), Math.abs(z - pz * (1 - scale))) < reach);
    } else if (id === 'bayis_rishon' || id === 'bayis_sheni_ezra' || id === 'bayis_sheni') {
      const [[ax, az], [bx, bz]] = KISHLE_WALL;
      setTreelessGround((x, z) => insideCityWalls(id, x, z, CROWN, broadWall)
        || (id === 'bayis_sheni_ezra' && nearSegment(x, z, ax, az, bx, bz, CROWN + 6)));
    } else setTreelessGround(undefined);
  };

  /** Trees that the terrain has planted, in world metres. Each distance has its own copy of the grove, so take all copies. */
  const standingTrees = (): [number, number][] => {
    const found = new Map<string, [number, number]>();
    for (const name of ['olives-near', 'olives-near-gnarled', 'cypress-near']) {
      for (const copy of group.parent?.getObjectByName(name)?.children ?? []) {
        const at = (copy as THREE.InstancedMesh).instanceMatrix?.array;
        for (let i = 0; at && i < at.length; i += 16) {
          const [x, z] = [at[i + 12]!, at[i + 14]!];
          // No garden or orchard stays inside the walls (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14), so nothing is built round one.
          if (!insideCityWalls(era, x, z, CROWN)) found.set(`${x.toFixed(1)},${z.toFixed(1)}`, [x, z]);
        }
      }
    }
    return [...found.values()];
  };

  const ensureExpansion = (): void => {
    const id = era;
    if (disposed || !initialized || expansions.has(id)) return;
    const [scale, half] = [templeScale(), mountHalf()];
    const entry: Expansion = { era: id, scale, half, load: Promise.resolve(), city: null };
    expansions.set(id, entry);
    // The ground of today's road is graded only in Bayis Shlishi and in the view of today alone, so a city is seated while its
    // own era is shown. When the visitor has gone on to another view, the next visit builds it.
    const isWanted = (): boolean => {
      if (disposed || expansions.get(id) !== entry) return false;
      if (era === id && wantsExpansion()) return true;
      expansions.delete(id);
      return false;
    };
    entry.load = (async () => {
      try {
        const mats = cityMaterials();
        let steps: Steps<LivingCity>;
        if (id === 'givon') return; // Hilltop and settlement belong to the Givon builder.
        if (id === 'mishkan' || id === 'shiloh') {
          const early = await import('./cityErasEarly');
          if (!isWanted()) return;
          steps = id === 'mishkan' ? early.buildMachanehYisraelSteps(mats) : early.buildShilohTownSteps(mats);
        } else {
          const { buildJerusalemEraSteps } = await import('./cityErasJerusalem');
          if (!isWanted()) return;
          steps = buildJerusalemEraSteps(id, mats, { clear: isAncientCityClear, trees: standingTrees(), scale, mountHalf: half });
        }
        // The build ends when the visitor leaves this view, and frees what it had made.
        const city = await run(whileWanted(steps, isWanted));
        if (!city) {
          steps.return(null!);
          return;
        }
        await opts.warm?.([city.group]);
        if (!isWanted()) {
          city.dispose();
          return;
        }
        entry.city = city;
        if (scalesWithTemple(id)) placeWithTemple(city.group, scale);
        pickable.add(city.group);
        const shapes = new FarShapes(city.group);
        shapes.prepare(quality);
        farShapes.set(city.group, shapes);
        opts.onModernReady?.(city.group);
        syncVisibility();
        // The amah or the size of the mount may have changed meanwhile.
        followTempleScale();
      } catch (error) {
        // The country and the older parts of the city stay. The next change of era tries again.
        if (expansions.get(id) === entry) expansions.delete(id);
        console.warn('The city of this era failed to load:', error);
      }
    })();
  };
  const placeWithTemple = (target: THREE.Object3D, scale: number): void => {
    target.scale.setScalar(scale);
    target.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - scale);
    target.updateMatrix();
    target.updateMatrixWorld(true);
  };
  const dropExpansion = (entry: Expansion): void => {
    expansions.delete(entry.era);
    if (!entry.city) return;
    refreshStaticRoot(entry.city.group, true);
    farShapes.get(entry.city.group)?.dispose();
    farShapes.delete(entry.city.group);
    entry.city.dispose();
  };
  /**
   * Follow a change of the amah or of the size of Har HaBayis. The orchard of Yechezkel stands beside a river that is drawn
   * at the scale of the Temple, and outside the mount.
   */
  const followTempleScale = (): void => {
    syncTrees();
    const entry = expansions.get(era);
    if (!entry?.city) return;
    const [scale, half] = [templeScale(), mountHalf()];
    if (scale === entry.scale && half === entry.half) return;
    if (scalesWithTemple(era)) {
      entry.scale = scale;
      placeWithTemple(entry.city.group, scale);
      refreshStaticRoot(entry.city.group);
    } else if (era === 'bayis_shlishi') {
      dropExpansion(entry);
      syncVisibility();
    } else if (era === 'bayis_sheni') {
      entry.scale = scale;
      entry.city.setGate('amah-48-strip', scale <= 1.01);
    }
  };
  const syncExpansion = (): void => {
    const wanted = wantsExpansion();
    if (wanted) ensureExpansion();
    const amah48 = templeScale() <= 1.01;
    for (const [id, { city }] of expansions) {
      if (!city) continue;
      city.group.visible = wanted && id === era;
      city.setRank(qualityRank());
      city.life?.setShown(city.group.visible && qualityRank() >= 3);
      city.setGate('broad-wall', broadWallEnabled);
      city.setGate('amah-48-strip', amah48);
    }
  };

  const syncVisibility = (): void => {
    const show = isJerusalemEra(era) && !presentOnly;
    const aerialActive = isModernAerialActive();
    quarters.visible = !presentOnly || (aerialActive && showPresentDayReligiousLandmarks);
    syncTrees();
    syncExpansion();
    presentDayReligiousLandmarks.visible = aerialActive && showPresentDayReligiousLandmarks;
    const isRishon = era === 'bayis_rishon';
    const isSheni = era === 'bayis_sheni';
    const isShlishi = era === 'bayis_shlishi';

    // Archaeological Ir David landmarks (lazy per era)
    // Hide stylized low-poly ancient City of David / Ophel blocks when real Bing aerial Modern Jerusalem is active
    // in Bayis Shlishi (they remain visible across ancient eras and when Modern City is toggled off).
    const showAncientLandmarks = show && (!isShlishi || !existingPlatformOn);
    tunnel.setEra(era);
    landmarks.setVisibility(showAncientLandmarks, era, registerLazySubtree);
    const previousBatch = pilgrims.group.children[0];
    pilgrims.setShown(pilgrimsVisible);
    pilgrims.setModernAerialVisible(aerialActive || !showAncientLandmarks);
    pilgrims.setEra(era);
    if (pilgrims.group.visible && pilgrims.group.children[0] !== previousBatch) {
      // The road builder finishes these static stalls and figures lazily, per era.
      pilgrims.group.traverse(part => {
        if (part instanceof THREE.Mesh && !part.geometry.index && /-(merged|people)$/.test(part.name)) indexExact(part.geometry);
      });
      registerLazySubtree(pilgrims.group);
    }

    // Ancient quarters & pilgrims (lazy per era)
    const showRidge = show && !isShlishi;
    if (showRidge) ensureRidgeBuilt();
    irDavidRidgeGroup.visible = showRidge && !isReplaced();
    const showBroadWall = show && isRishon && broadWallEnabled;
    if (showBroadWall) rishonBroadWallGroup ??= buildRishonBroadWall();
    if (rishonBroadWallGroup) rishonBroadWallGroup.visible = showBroadWall;

    if (show && isSheni) ensureHerodianBuilt();
    const showHerodian = show && isSheni && herodianBuilt;
    herodianDetails.visible = showHerodian;
    if (tabernaeHighGroup) tabernaeHighGroup.visible = showHerodian && (quality === 'high' || quality === 'ultra');
    herodianCityGroup.visible = showHerodian && !isReplaced();

    const showRidgePilgrims = show && isRishon && pilgrimsVisible;
    if (showRidgePilgrims && !ridgePilgrims) {
      ridgePilgrims = buildPilgrims(
        'city-pilgrim-stream-ridge',
        getAncientPilgrimGeo(), [0xd8ccb2, 0xc7a77b, 0x8a5a44, 0x5c6f7e, 0xa86b4c, 0xe2d9c5],
        getAncientWomanPilgrimGeo(), ANCIENT_WOMEN_PALETTE,
        OPHEL_RIDGE_PATH,
      );
    }
    if (ridgePilgrims) ridgePilgrims.visible = showRidgePilgrims;

    // Modern-Day Jerusalem in Bayis Shlishi (gated by existingPlatformOn) & Present-Day Only
    const showModern = (show && isShlishi && existingPlatformOn && aerialActive) || (presentOnly && aerialActive);
    modernGroup.visible = showModern;
    fullModernCity?.setVisible(showModern);
    if (aerialActive) ensureModernLoaded();
    syncRoad();

    doves.mesh.visible = isJerusalemEra(era) && !presentOnly;
    horizonHills.visible = isJerusalemEra(era);
    applyLandmarkShadowQuality();
  };
  syncVisibility();
  initialized = true;
  yield;

  return {
    group,
    quarters,
    pickable,
    get ready() {
      // The inscription is asked for in the middle of the Herodian build.
      const landmarksLoad = era === 'bayis_sheni' && herodianLoad ? herodianLoad.then(() => inscriptionLoad) : inscriptionLoad;
      const loads = [modernLoadPromise, expansions.get(era)?.load, landmarksLoad].filter((load): load is Promise<void> => !!load);
      return loads.length ? Promise.all(loads).then(() => undefined) : null;
    },
    refreshNetwork: syncVisibility,
    setEra(next: TempleEraId) {
      era = next;
      syncVisibility();
    },
    setRishonBroadWall(enabled: boolean) {
      if (broadWallEnabled === enabled || disposed) return;
      broadWallEnabled = enabled;
      syncVisibility();
    },
    getRishonBroadWall: () => broadWallEnabled,
    setExistingPlatform(on: boolean) {
      existingPlatformOn = on;
      syncVisibility();
    },
    setPresentOnly(on: boolean) {
      if (presentOnly !== on) showPresentDayReligiousLandmarks = on;
      presentOnly = on;
      syncVisibility();
    },
    setShowPresentDayReligiousLandmarks(show: boolean) {
      showPresentDayReligiousLandmarks = show;
      syncVisibility();
    },
    setPilgrimsVisible(visible: boolean) {
      if (pilgrimsVisible === visible || disposed) return;
      pilgrimsVisible = visible;
      syncVisibility();
    },
    setQuality(next: QualityPreset) {
      if (next === quality || disposed) return;
      quality = next;
      applyPilgrimQuality(ridgePilgrims);
      for (const shapes of farShapes.values()) shapes.prepare(next);
      syncVisibility();
      // Reload modern Bing aerial photos if the aerial resolution cap changed.
      const matQ = next === 'ultra_low' ? 'low' : next;
      const nextCap = textureCap(matQ, true);
      if (modernLoaded && nextCap !== modernAerialCap) {
        const token = ++modernAerialReloadToken;
        void Promise.all([
          loadCappedPhoto(assetUrl('textures/jerusalem-aerial-near.webp'), matQ, true),
          loadCappedPhoto(assetUrl('textures/jerusalem-aerial-wide.webp'), matQ, true),
        ]).then(([nearRaw, wideRaw]) => {
          if (disposed || token !== modernAerialReloadToken) {
            nearRaw.dispose();
            wideRaw.dispose();
            return;
          }
          const prevNear = modernNearTex;
          const prevWide = modernWideTex;
          modernNearTex = configureAerialTex(nearRaw);
          modernWideTex = configureAerialTex(wideRaw);
          modernAerialCap = nextCap;
          const aerialUniforms = modernAerialMat?.userData.aerialUniforms as { uAerialNear: { value: THREE.Texture }; uAerialWide: { value: THREE.Texture } } | undefined;
          if (aerialUniforms) {
            aerialUniforms.uAerialNear.value = modernNearTex;
            aerialUniforms.uAerialWide.value = modernWideTex;
          }
          syncRoad();
          prevNear?.dispose();
          prevWide?.dispose();
        }).catch(() => {});
      }
    },
    update(elapsed: number, viewer?: THREE.Vector3) {
      followTempleScale();
      const eye = viewer ?? opts.getCameraPosition?.();
      if (eye) {
        expansions.get(era)?.city?.life?.update(eye, elapsed);
        for (const [root, shapes] of farShapes) if (root.visible) shapes.update(eye, quality);
      }
      if (tunnel.group.visible) tunnel.update(elapsed);
      waterMat.update(elapsed);
      basinWaterMat.update(elapsed);
      pilgrims.update(elapsed);
      if (doves.mesh.visible) doves.timeUniform.value = elapsed;
      if (tabernaeLampMat && tabernaeHighGroup?.visible) {
        const hour = opts.getSolarHour?.() ?? 10;
        const nightW = hour >= 17.2 || hour < 6.4
          ? THREE.MathUtils.clamp(hour >= 17.2 ? (hour - 17.2) / 1.4 : (6.4 - hour) / 1.2, 0, 1)
          : 0;
        tabernaeLampMat.emissiveIntensity = 0.28 + 0.85 * nightW;
      }
      if (fullModernCity && modernGroup.visible) {
        fullModernCity.update(
          opts.getCameraPosition?.() ?? defaultModernCamPos,
          opts.getSolarHour?.() ?? 10,
          quality,
          opts.getSacredBoundary?.(),
        );
      }
    },
    dispose() {
      disposed = true;
      setTreelessGround(undefined);
      modernAerialReloadToken++;
      opts.onModernAerial?.(null, null, false);
      fullModernCity?.dispose();
      fullModernCity = null;
      modernNearTex?.dispose();
      modernNearTex = null;
      modernWideTex?.dispose();
      modernWideTex = null;
      doves.dispose();
      pilgrims.dispose();
      landmarks.dispose();
      for (const entry of [...expansions.values()]) dropExpansion(entry);
      for (const item of owned) item.dispose();
      group.removeFromParent();
    },
  };
}

// ---------------------------------------------------------------------------
// 8x8 Hemi-Octahedral Impostors (Lazy, 0 B Startup, WebGL2 GLSL <-> WebGPU TSL)
// ---------------------------------------------------------------------------

export interface HemiImpostorMetrics {
  readonly radius: number;
  readonly centerY: number;
  readonly alphaTest: number;
}

/** Exact bounding spheres matching `scripts/bake-hemi-impostors.mjs` outputs for Cycle 14B GLBs. */
export const IMPOSTOR_ARCHETYPE_METRICS: Readonly<Record<HemiImpostorArchetype, HemiImpostorMetrics>> = {
  judean_olive: { radius: 2.92, centerY: 2.63, alphaTest: 0.36 },
  judean_olive_gnarled: { radius: 3.15, centerY: 2.74, alphaTest: 0.36 },
  judean_cypress: { radius: 6.13, centerY: 5.44, alphaTest: 0.36 },
  judean_date_palm: { radius: 5.40, centerY: 4.76, alphaTest: 0.36 },
  judean_karst_scarp: { radius: 2.50, centerY: 0.30, alphaTest: 0.52 },
  judean_maquis_scrub: { radius: 0.70, centerY: 0.47, alphaTest: 0.39 },
  judean_outcrop_crag: { radius: 1.48, centerY: 0.12, alphaTest: 0.52 },
};

/** 1-quad (2-triangle, 4-vertex, FrontSide) indexed unit billboard geometry with conservative bounding volume. */
export function createHemiImpostorQuadGeometry(
  archetype: HemiImpostorArchetype,
  scaleRadius = 1,
): THREE.BufferGeometry {
  const { radius, centerY } = IMPOSTOR_ARCHETYPE_METRICS[archetype];
  const r = radius * scaleRadius;
  const cy = centerY * scaleRadius;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -1, -1, 0,
     1, -1, 0,
     1,  1, 0,
    -1,  1, 0,
  ]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
  ]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([
    0, 0,
    1, 0,
    1, 1,
    0, 1,
  ]), 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(-r, cy - r, -r),
    new THREE.Vector3(r, cy + r, r),
  );
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), r);
  return geo;
}

export interface HemiImpostorMaterialOptions {
  readonly archetype: HemiImpostorArchetype;
  readonly albedoMap: THREE.Texture;
  readonly normalMap: THREE.Texture;
  /** Optional uniform scale multiplier (e.g. modern city tree calibration). Default 1. */
  readonly scaleMul?: number;
  readonly clearUniforms?: {
    readonly herodClear: { value: number };
    readonly modernUrban: { value: number };
    readonly broadWallClear?: { value: number };
  };
}

/**
 * 1-quad instanced 8x8 hemi-octahedral impostor material using `MeshStandardMaterial.onBeforeCompile`
 * (`FrontSide`, 0 new `ShaderMaterial`, 0 `PointLight`, 100% WebGL2 GLSL <-> WebGPU TSL parity).
 */
export function createHemiImpostorMaterial(options: HemiImpostorMaterialOptions): THREE.MeshStandardMaterial {
  const { archetype, albedoMap, normalMap, scaleMul = 1, clearUniforms } = options;
  const { radius, centerY, alphaTest } = IMPOSTOR_ARCHETYPE_METRICS[archetype];
  const horizon = getSharedHorizonUniforms();
  const uImpAlbedo = { value: albedoMap };
  const uImpNormal = { value: normalMap };
  const uImpBounds = { value: new THREE.Vector4(radius * scaleMul, centerY * scaleMul, alphaTest, HEMI_IMPOSTOR_GRID) };
  const uHerodClear = clearUniforms?.herodClear ?? { value: 0 };
  const uModernUrban = clearUniforms?.modernUrban ?? { value: 0 };
  const uBroadWallClear = clearUniforms?.broadWallClear ?? { value: 0 };

  const mat = new THREE.MeshStandardMaterial({
    name: `hemi-impostor-${archetype}`,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    side: THREE.FrontSide,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  mat.customProgramCacheKey = () => HEMI_IMPOSTOR_CACHE_KEY;
  mat.userData.tsl = {
    archetype,
    uImpAlbedo,
    uImpNormal,
    uImpBounds,
    uHerodClear,
    uModernUrban,
    uBroadWallClear,
  };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uImpAlbedo = uImpAlbedo;
    shader.uniforms.uImpNormal = uImpNormal;
    shader.uniforms.uImpBounds = uImpBounds;
    shader.uniforms.uHerodClear = uHerodClear;
    shader.uniforms.uModernUrban = uModernUrban;
    shader.uniforms.uBroadWallClear = uBroadWallClear;
    shader.uniforms.uGlowDirection = horizon.uGlowDirection;
    shader.uniforms.uHorizonSun = horizon.uHorizonSun;
    shader.uniforms.uHorizonAnti = horizon.uHorizonAnti;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform vec4 uImpBounds;
uniform float uHerodClear;
uniform float uModernUrban;
uniform float uBroadWallClear;
varying vec2 vImpUv0;
varying vec2 vImpUv1;
varying vec2 vImpUv2;
varying vec3 vImpWeights;
varying vec3 vImpAxisX;
varying vec3 vImpAxisY;
varying vec3 vImpAxisZ;
varying vec3 vTbWorld;
bool tbImpInside(vec2 p, vec4 b) { return p.x > b.x && p.y > b.y && p.x < b.z && p.y < b.w; }`)
      .replace('#include <project_vertex>', /* glsl */ `
        #ifdef USE_INSTANCING
          vec3 tbInstOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 tbCol0 = (modelMatrix * vec4(instanceMatrix[0].xyz, 0.0)).xyz;
          vec3 tbCol1 = (modelMatrix * vec4(instanceMatrix[1].xyz, 0.0)).xyz;
          vec3 tbCol2 = (modelMatrix * vec4(instanceMatrix[2].xyz, 0.0)).xyz;
        #else
          vec3 tbInstOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 tbCol0 = modelMatrix[0].xyz;
          vec3 tbCol1 = modelMatrix[1].xyz;
          vec3 tbCol2 = modelMatrix[2].xyz;
        #endif
        float tbSx = max(length(tbCol0), 1e-4);
        float tbSy = max(length(tbCol1), 1e-4);
        float tbSz = max(length(tbCol2), 1e-4);
        vec3 tbAx = tbCol0 / tbSx;
        vec3 tbAy = tbCol1 / tbSy;
        vec3 tbAz = tbCol2 / tbSz;
        vec3 tbCenter = tbInstOrigin + tbAy * (uImpBounds.y * tbSy);
        vec3 tbViewW = cameraPosition - tbCenter;
        float tbViewLen = max(length(tbViewW), 1e-4);
        tbViewW /= tbViewLen;
        vec3 tbViewL = vec3(dot(tbViewW, tbAx), max(0.0, dot(tbViewW, tbAy)), dot(tbViewW, tbAz));
        tbViewL /= max(length(tbViewL), 1e-4);
        // Camera-facing billboard basis aligned with scripts/bake-hemi-impostors.mjs
        vec3 tbSafeV = normalize(vec3(tbViewW.x + 1e-4, tbViewW.y, tbViewW.z));
        vec3 tbRight = normalize(cross(vec3(0.0, 1.0, 0.0), tbSafeV));
        vec3 tbUp = cross(tbSafeV, tbRight);
        float tbHalfW = uImpBounds.x * (0.5 * (tbSx + tbSz));
        float tbHalfH = uImpBounds.x * tbSy;
        vec3 tbWorldPos = tbCenter + tbRight * (position.x * tbHalfW) + tbUp * (position.y * tbHalfH);
        vTbWorld = tbWorldPos;
        vImpAxisX = tbAx;
        vImpAxisY = tbAy;
        vImpAxisZ = tbAz;
        // Exact dirToHemiOct + 3-cell barycentric weights on 8x8 upper-hemisphere grid
        vec3 tbOctP = tbViewL / max(abs(tbViewL.x) + abs(tbViewL.y) + abs(tbViewL.z), 1e-5);
        vec2 tbOctUv = clamp(vec2(tbOctP.x + tbOctP.z, tbOctP.z - tbOctP.x) * 0.5 + 0.5, 0.0, 1.0);
        float tbMaxCell = uImpBounds.w - 1.0;
        vec2 tbGridF = tbOctUv * tbMaxCell;
        vec2 tbC0 = min(floor(tbGridF), vec2(tbMaxCell - 1.0));
        vec2 tbF = clamp(tbGridF - tbC0, 0.0, 1.0);
        float tbUpper = step(tbF.x, tbF.y);
        vec2 tbC1 = tbC0 + mix(vec2(1.0, 0.0), vec2(0.0, 1.0), tbUpper);
        vec2 tbC2 = tbC0 + vec2(1.0, 1.0);
        vImpWeights = mix(
          vec3(1.0 - tbF.x, tbF.x - tbF.y, tbF.y),
          vec3(1.0 - tbF.y, tbF.y - tbF.x, tbF.x),
          tbUpper
        );
        vec2 tbCellUv = mix(vec2(0.02), vec2(0.98), uv);
        float tbInvGrid = 1.0 / uImpBounds.w;
        vImpUv0 = (tbC0 + tbCellUv) * tbInvGrid;
        vImpUv1 = (tbC1 + tbCellUv) * tbInvGrid;
        vImpUv2 = (tbC2 + tbCellUv) * tbInvGrid;
        vec4 mvPosition = viewMatrix * vec4(tbWorldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #ifdef USE_INSTANCING
          vec2 tbClearAt = tbInstOrigin.xz;
          if ((uHerodClear > 0.5 && (
            tbImpInside(tbClearAt, vec4(-190.0, -286.0, 152.0, 286.0)) ||
            tbImpInside(tbClearAt, vec4(-225.0, 195.0, -150.0, 275.0)) ||
            tbImpInside(tbClearAt, vec4(-430.0, 92.0, -155.0, 118.0))
          )) || (uBroadWallClear > 0.5 && (
            tbImpInside(tbClearAt, vec4(-510.0, 210.0, -240.0, 405.0)) ||
            tbImpInside(tbClearAt, vec4(-540.0, 220.0, -475.0, 435.0)) ||
            tbImpInside(tbClearAt, vec4(-490.0, 400.0, -58.0, 490.0)) ||
            tbImpInside(tbClearAt, vec4(-96.0, 296.0, -74.0, 460.0))
          )) || (uModernUrban > 0.5 && length(tbClearAt - vec2(-59.52, 0.0)) < 2200.0 && !(
            tbImpInside(tbClearAt, vec4(195.0, -420.0, 780.0, 380.0)) && length(tbClearAt - vec2(450.5, -98.9)) > 48.0
          ))) {
            gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          }
        #endif`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uImpAlbedo;
uniform sampler2D uImpNormal;
uniform vec4 uImpBounds;
varying vec2 vImpUv0;
varying vec2 vImpUv1;
varying vec2 vImpUv2;
varying vec3 vImpWeights;
varying vec3 vImpAxisX;
varying vec3 vImpAxisY;
varying vec3 vImpAxisZ;
varying vec3 vTbWorld;
${GLSL_HORIZON}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec4 tbImpA0 = texture2D(uImpAlbedo, vImpUv0);
        vec4 tbImpA1 = texture2D(uImpAlbedo, vImpUv1);
        vec4 tbImpA2 = texture2D(uImpAlbedo, vImpUv2);
        float tbImpAlpha = tbImpA0.a * vImpWeights.x + tbImpA1.a * vImpWeights.y + tbImpA2.a * vImpWeights.z;
        if (tbImpAlpha < uImpBounds.z) discard;
        vec3 tbImpWCol = vec3(tbImpA0.a, tbImpA1.a, tbImpA2.a) * vImpWeights;
        float tbImpWSum = max(tbImpWCol.x + tbImpWCol.y + tbImpWCol.z, 1e-4);
        vec3 tbImpRgb = (tbImpA0.rgb * tbImpWCol.x + tbImpA1.rgb * tbImpWCol.y + tbImpA2.rgb * tbImpWCol.z) / tbImpWSum;
        vec4 tbImpN0 = texture2D(uImpNormal, vImpUv0);
        vec4 tbImpN1 = texture2D(uImpNormal, vImpUv1);
        vec4 tbImpN2 = texture2D(uImpNormal, vImpUv2);
        vec3 tbImpNo0 = tbImpN0.rgb * 2.0 - 1.0; tbImpNo0 /= max(length(tbImpNo0), 1e-4);
        vec3 tbImpNo1 = tbImpN1.rgb * 2.0 - 1.0; tbImpNo1 /= max(length(tbImpNo1), 1e-4);
        vec3 tbImpNo2 = tbImpN2.rgb * 2.0 - 1.0; tbImpNo2 /= max(length(tbImpNo2), 1e-4);
        float tbImpDepth = (tbImpN0.a * tbImpWCol.x + tbImpN1.a * tbImpWCol.y + tbImpN2.a * tbImpWCol.z) / tbImpWSum;
        float tbImpDepthShade = mix(0.76, 1.08, clamp(tbImpDepth, 0.0, 1.0));
        diffuseColor.rgb *= tbImpRgb * tbImpDepthShade;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec3 tbImpNObj = tbImpNo0 * tbImpWCol.x + tbImpNo1 * tbImpWCol.y + tbImpNo2 * tbImpWCol.z;
        tbImpNObj /= max(length(tbImpNObj), 1e-4);
        vec3 tbImpNWorld = vImpAxisX * tbImpNObj.x + vImpAxisY * tbImpNObj.y + vImpAxisZ * tbImpNObj.z;
        tbImpNWorld /= max(length(tbImpNWorld), 1e-4);
        vec3 tbImpNView = (viewMatrix * vec4(tbImpNWorld, 0.0)).xyz;
        normal = tbImpNView / max(length(tbImpNView), 1e-4);`)
      .replace('#include <fog_fragment>', /* glsl */ `#ifdef USE_FOG
        vec3 tbImpRay = vTbWorld - cameraPosition;
        float tbImpDist = length(tbImpRay);
        vec3 tbImpDir = tbImpRay / max(tbImpDist, 1e-6);
        vec3 tbImpAir = tbHorizon(tbImpDir);
        float tbImpHaze = 1.0 - exp(-fogDensity * fogDensity * tbImpDist * tbImpDist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tbImpAir, clamp(tbImpHaze, 0.0, 1.0));
      #endif`);
  };
  return mat;
}

interface ImpostorAtlasCacheEntry {
  readonly key: string;
  task: Promise<{ albedo: THREE.Texture; normal: THREE.Texture } | null>;
  pair: { albedo: THREE.Texture; normal: THREE.Texture } | null;
  refs: number;
  disposed: boolean;
}
const impostorAtlasCache = new Map<string, ImpostorAtlasCacheEntry>();

/** Diagnostic helper returning currently live cached impostor atlas entries. */
export function getImpostorAtlasCacheCount(): number {
  return impostorAtlasCache.size;
}

/**
 * Lazily acquire a ref-counted 8x8 hemi-octahedral albedo+normal WebP atlas pair (0 B at startup).
 * Calling `release()` decrements the ref count and disposes both GPU textures once unused.
 * Mipmaps are explicitly disabled (`LinearFilter`, `generateMipmaps = false`) to guarantee 0 cross-cell bleeding.
 */
export async function loadHemiImpostorAtlasPair(
  archetype: HemiImpostorArchetype,
  quality: QualityPreset = 'high',
): Promise<{ albedo: THREE.Texture; normal: THREE.Texture; release: () => void } | null> {
  if (typeof document === 'undefined') return null;
  const matQ = quality === 'ultra_low' ? 'low' : quality;
  const cacheKey = `${archetype}:${matQ === 'low' ? 'mob' : 'full'}`;
  let entry = impostorAtlasCache.get(cacheKey);
  if (!entry) {
    const created: ImpostorAtlasCacheEntry = {
      key: cacheKey,
      pair: null,
      refs: 0,
      disposed: false,
      task: Promise.resolve(null),
    };
    created.task = (async () => {
      try {
        const [albedo, normal] = await Promise.all([
          loadCappedPhoto(assetUrl(`textures/impostors/${archetype}-albedo.webp`), matQ, false, { flipY: true, linear: false }),
          loadCappedPhoto(assetUrl(`textures/impostors/${archetype}-normal.webp`), matQ, false, { flipY: true, linear: true }),
        ]);
        if (created.disposed || created.refs <= 0) {
          albedo.dispose();
          normal.dispose();
          if (impostorAtlasCache.get(cacheKey) === created) impostorAtlasCache.delete(cacheKey);
          return null;
        }
        for (const tex of [albedo, normal]) {
          tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
        }
        albedo.colorSpace = THREE.SRGBColorSpace;
        normal.colorSpace = THREE.NoColorSpace;
        created.pair = { albedo, normal };
        return created.pair;
      } catch {
        if (impostorAtlasCache.get(cacheKey) === created) impostorAtlasCache.delete(cacheKey);
        return null;
      }
    })();
    impostorAtlasCache.set(cacheKey, created);
    entry = created;
  }
  entry.refs++;
  let released = false;
  const release = (): void => {
    if (released) return;
    released = true;
    entry!.refs--;
    if (entry!.refs <= 0 && !entry!.disposed) {
      entry!.disposed = true;
      if (impostorAtlasCache.get(entry!.key) === entry) impostorAtlasCache.delete(entry!.key);
      if (entry!.pair) {
        entry!.pair.albedo.dispose();
        entry!.pair.normal.dispose();
        entry!.pair = null;
      }
    }
  };
  const pair = await entry.task;
  if (!pair || entry.disposed) {
    release();
    return null;
  }
  return { albedo: pair.albedo, normal: pair.normal, release };
}

function createModernTreeImpostorFactory(getQuality: () => QualityPreset) {
  return async (
    archetype: 'judean_cypress' | 'judean_olive',
    qualityOverride?: QualityPreset,
  ): Promise<{ geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; release: () => void } | null> => {
    const pair = await loadHemiImpostorAtlasPair(archetype, qualityOverride ?? getQuality());
    if (!pair) return null;
    // Match modern city tree scale (~8.5 m cypress, ~5.6 m olive/pine)
    const scaleMul = archetype === 'judean_cypress' ? 0.72 : 1.05;
    const geometry = createHemiImpostorQuadGeometry(archetype, scaleMul);
    const material = createHemiImpostorMaterial({
      archetype,
      albedoMap: pair.albedo,
      normalMap: pair.normal,
      scaleMul,
    });
    material.dispose = () => {
      pair.release();
      // Looked up now: the shader warm-up wraps it to note what is freed.
      THREE.Material.prototype.dispose.call(material);
    };
    return { geometry, material, release: pair.release };
  };
}

/** Lazily upgrade tagged far LOD hillside InstancedMeshes to 1-quad 8x8 hemi-octahedral impostors (0 B startup). */
export async function upgradeTerrainImpostors(
  terrainGroup: THREE.Object3D,
  quality: QualityPreset,
  clearUniforms: HemiImpostorMaterialOptions['clearUniforms'],
  ownedOut: Array<{ dispose(): void }>,
  onUpgradedMesh?: (mesh: THREE.InstancedMesh) => void,
  isDisposed?: () => boolean,
  warm?: (parts: readonly THREE.Object3D[]) => Promise<void>,
): Promise<boolean> {
  if (typeof document === 'undefined' || isDisposed?.()) return false;
  const targets: THREE.InstancedMesh[] = [];
  terrainGroup.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh && obj.userData.impostorArchetype) targets.push(obj);
  });
  if (!targets.length) return false;
  const byArch = new Map<HemiImpostorArchetype, Promise<{ geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; release: () => void } | null>>();
  for (const mesh of targets) {
    const arch = mesh.userData.impostorArchetype as HemiImpostorArchetype;
    if (!byArch.has(arch)) {
      byArch.set(arch, loadHemiImpostorAtlasPair(arch, quality).then((pair) => {
        if (!pair) return null;
        if (isDisposed?.()) { pair.release(); return null; }
        const geo = createHemiImpostorQuadGeometry(arch);
        const mat = createHemiImpostorMaterial({ archetype: arch, albedoMap: pair.albedo, normalMap: pair.normal, clearUniforms });
        return { geo, mat, release: pair.release };
      }));
    }
  }
  const pairs = new Map<HemiImpostorArchetype, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; release: () => void }>();
  await Promise.all([...byArch.entries()].map(async ([k, p]) => {
    const res = await p;
    if (res) pairs.set(k, res);
  }));
  // The new material links its shader now, on a mesh that is in no scene, and not in the frame that shows it.
  await warm?.(targets.flatMap((mesh) => {
    const asset = pairs.get(mesh.userData.impostorArchetype as HemiImpostorArchetype);
    if (!asset) return [];
    const standIn = new THREE.InstancedMesh(asset.geo, asset.mat, 1);
    standIn.instanceColor = mesh.instanceColor;
    return [standIn];
  }));
  if (isDisposed?.()) {
    for (const res of pairs.values()) { res.geo.dispose(); res.mat.dispose(); res.release(); }
    return false;
  }
  let swapped = false;
  const upgraded: THREE.InstancedMesh[] = [];
  for (const mesh of targets) {
    const asset = pairs.get(mesh.userData.impostorArchetype as HemiImpostorArchetype);
    if (!asset) continue;
    if (!mesh.userData.impostorOrigGeo) {
      mesh.userData.impostorOrigGeo = mesh.geometry;
      mesh.userData.impostorOrigMat = mesh.material;
    }
    mesh.geometry = asset.geo;
    mesh.material = asset.mat;
    mesh.receiveShadow = false;
    onUpgradedMesh?.(mesh);
    upgraded.push(mesh);
    swapped = true;
  }
  if (swapped) {
    ownedOut.push({
      dispose() {
        for (const mesh of upgraded) {
          if (mesh.userData.impostorOrigGeo) mesh.geometry = mesh.userData.impostorOrigGeo as THREE.BufferGeometry;
          if (mesh.userData.impostorOrigMat) mesh.material = mesh.userData.impostorOrigMat as THREE.Material;
        }
        for (const res of pairs.values()) {
          res.geo.dispose();
          res.mat.dispose();
          res.release();
        }
      },
    });
  } else {
    for (const res of pairs.values()) { res.geo.dispose(); res.mat.dispose(); res.release(); }
  }
  return swapped;
}

/**
 * Existing Herodian Temple Mount Platform (~488 m × 280 m) seated directly beneath
 * the Third Beis HaMikdash (`bayis_shlishi`), showing how the sacred 500 × 500 amah
 * (240 × 240 m) enclosure of Yechezkel / Rambam fits 1-to-1 inside today's standing
 * Herodian retaining walls, Kotel, Wilson's Arch, Robinson's Arch, and Southern Huldah Steps.
 *
 * Built for zero performance penalty:
 *  - Lazy-loaded on demand (~3 kB gzipped)
 *  - Only 5 merged draw calls across the entire ~488 × 280 m platform, Kotel Plaza,
 *    Southern Steps, Double/Triple Chuldah Gates, Robinson's Arch, Wilson's Bridge,
 *    golden sacred-boundary inlay, and the bedrock collar at the foot of the walls
 *  - Aligned 1-to-1 with `HERODIAN_WORLD_METERS` and `presentDayMount.ts`
 *  - Leaves a clean arched conduit on the Eastern Wall for the Yechezkel 47 living stream
 */
import * as THREE from 'three';
import { indexExact } from '../engine/visibility';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import {
  EAST_WALL_SURVEY,
  HERODIAN_SURVEY,
  HERODIAN_WORLD_METERS,
  WESTERN_GATE_OPENING,
  WILSON_ARCH,
  mountLevels,
  pointDist,
  segmentBearing,
  type Point2,
} from '../data/herodianMount';
import { APPROACH_LEVEL, PLATFORM_HALF, terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { markShadowOnly } from '../engine/visibility';
import { applyBoxUV, STONE_LATTICES, TILE_METERS, type MaterialLibrary } from '../materials/textures';
import {
  addHerodianDraftedAshlar,
  HERODIAN_ASHLAR_PARAMS,
  herodianCourseEdges,
  herodianCourseStepTops,
} from '../materials/herodianAshlarShader';
import { buildHuldahInterior, huldahLayout } from './huldahInteriors';
import { southernSteps } from './southernFlights';
import {
  FLAG_TILE,
  PAVE_BAND,
  PAVE_BAY,
  PAVE_WALK,
  PAVE_WAY,
  ShadedFaces,
  WallRun,
  CORNICE_DROP,
  SOCLE_CORNER,
  bedrockMaterial,
  clipHalf,
  dressReturn,
  dressWall,
  latticeHash,
  layCollar,
  layCollarCorner,
  layFacing,
  layPaving,
  laySocle,
  laySocleCorner,
  mitreBetween,
  mix,
  rectPoly,
  smooth,
  subtractConvex,
  withoutOuterFaces,
  type End,
  type Lay,
  type SocleStep,
} from './mountMasonry';

export interface ExistingPlatformController {
  readonly group: THREE.Group;
  setVisible(visible: boolean): void;
  dispose(): void;
}

export interface WalkSegmentStep {
  readonly u0: number;
  readonly u1: number;
  readonly c0: number;
  readonly c1: number;
  readonly topY: number;
}

export interface WalkChainStep {
  readonly x0: number;
  readonly x1: number;
  readonly sy: number;
  readonly topY: number;
  readonly soffit: number;
  readonly isLanding: boolean;
}

export interface ExistingPlatformWalkLayout {
  readonly esplanadeY: number;
  readonly kotelPlazaY: number;
  readonly kotelUpperY: number;
  readonly uRobinson: number;
  readonly uBarclay: number;
  readonly uWilson: number;
  readonly terraceSteps: readonly WalkSegmentStep[];
  readonly jqBays: readonly {
    readonly s0: number;
    readonly s1: number;
    readonly jqTopY: number;
    readonly jqWestC: number;
    readonly jqEastC: number;
    readonly landingC0: number;
    readonly steps: readonly { readonly c0: number; readonly c1: number; readonly topY: number }[];
  }[];
  readonly mughrabi: {
    readonly mgHW: number;
    readonly mgU0: number;
    readonly mgU1: number;
    readonly mgMidY: number;
    readonly mgLeg1C0: number;
    readonly mgLeg1C1: number;
    readonly mgLandC0: number;
    readonly mgLandC1: number;
    readonly mgLandU0: number;
    readonly mgLandU1: number;
    readonly mgLeg2U0: number;
    readonly mgLeg2U1: number;
    readonly leg1Piers: readonly { readonly c: number; readonly deckY: number }[];
    readonly leg2MidU: number;
    readonly leg2MidY: number;
    readonly balconyTopY: number;
    readonly rampOffsetY: number;
    readonly apronTopY: number;
  };
  readonly kotelToWilson: {
    readonly startU: number;
    readonly topU: number;
    readonly c0: number;
    readonly c1: number;
    readonly cheekC0: number;
    readonly cheekC1: number;
    readonly steps: readonly { readonly su0: number; readonly su1: number; readonly topY: number; readonly soffit: number }[];
  };
  readonly wilson: {
    readonly bridgeStartX: number;
    readonly bridgeEndX: number;
    readonly bridgeZ: number;
    readonly bridgeHalfW: number;
    readonly bridgeDeckY: number;
    readonly spanHalf: number;
    readonly eastPier: number;
    readonly archX: number;
    readonly archWidthHalf: number;
    readonly eastPierX0: number;
    readonly eastPierX1: number;
    readonly westPierX0: number;
    readonly westPierX1: number;
    readonly wLandEndX: number;
    readonly wFinalX: number;
    readonly wEndY: number;
    readonly wLandingTopY: number;
    readonly wApronY: number;
    readonly wApronTopY: number;
    readonly wApronG: number;
    readonly chainSteps: readonly WalkChainStep[];
  };
}

const ESPLANADE_Y = APPROACH_LEVEL; // -1.68 m: exact foot of the Third Temple's 7 outer gate steps!
const FOOTING_Y = HERODIAN_SURVEY.foundationMeters; // -64 m
/** Gate sills and arches, at their surveyed distances under this esplanade. */
const LEVEL = mountLevels(ESPLANADE_Y);
/** The paved floor of the Lower Kotel Prayer Plaza (~18.74 m below parapet coping, matching surveyed ~19 m Kotel height & TODAY_MOUNT.plaza). */
const KOTEL_PLAZA_Y = -18.8;
/** Raised Upper Western Plaza Terrace (c = -46.2..-33.5) rising 2.4 m above Lower Prayer Plaza, keeping 100% clear of the western Jewish Quarter hillside. */
const KOTEL_UPPER_Y = -16.4;
/** Surviving Herodian masonry ceiling on Today's Platform (top of 7th Herodian course above Kotel Plaza: -18.80 + 8.08 = -10.72 m). */
const TODAY_HERODIAN_TOP_Y = HERODIAN_ASHLAR_PARAMS.todayHerodianTopY;
const WALL_THICK = 3.2;

let walkLayoutCache: ExistingPlatformWalkLayout | null = null;

/**
 * Single source of truth for Today's Platform Kotel Plaza stairs, terraces, Mughrabi Ascent Bridge,
 * Wilson's Arch piers, and Street of the Chain western viaduct — shared 1-to-1 between rendered
 * geometry (`buildExistingPlatform`) and walkable solids (`flythrough.ts`).
 */
export function getExistingPlatformWalkLayout(): ExistingPlatformWalkLayout {
  if (walkLayoutCache) return walkLayoutCache;
  const { sw, bend, wilson, robinson } = HERODIAN_WORLD_METERS;
  const proj = (a: Point2, b: Point2, p: Point2): number => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l;
  };
  const uRobinson = proj(sw, bend, robinson);
  const uWilson = proj(sw, bend, wilson);
  const uBarclay = 82.0;
  const kotelPlazaY = KOTEL_PLAZA_Y;
  const kotelUpperY = KOTEL_UPPER_Y;

  // 8-step ceremonial terrace (drop 2.4 m / 8 = 0.300 m <= WalkGround STEP)
  const terraceSteps: WalkSegmentStep[] = [];
  const terraceCount = 8;
  for (let i = 0; i < terraceCount; i++) {
    const f0 = i / terraceCount;
    const f1 = (i + 1) / terraceCount;
    terraceSteps.push({
      u0: uRobinson + 15.2,
      u1: uWilson - 10,
      c0: -33.5 + f0 * 3.0,
      c1: -33.5 + f1 * 3.0,
      topY: kotelUpperY - f1 * (kotelUpperY - kotelPlazaY),
    });
  }

  // Two Jewish Quarter stair bays (16 steps each, drop 4.4 m / 16 = 0.275 m <= WalkGround STEP)
  const jqTopY = kotelUpperY + 4.4;
  const jqWestC = -58.0;
  const jqEastC = -46.2;
  const jqBays = ([
    [uBarclay - 11.0, uBarclay - 1.0],
    [uWilson - 50.0, uWilson - 38.0],
  ] as const).map(([s0, s1]) => {
    const steps: { c0: number; c1: number; topY: number }[] = [];
    const jqSteps = 16;
    for (let i = 0; i < jqSteps; i++) {
      const f0 = i / jqSteps;
      const f1 = (i + 1) / jqSteps;
      steps.push({
        c0: jqWestC + f0 * (jqEastC - jqWestC),
        c1: jqWestC + f1 * (jqEastC - jqWestC),
        topY: jqTopY - f1 * (jqTopY - kotelUpperY),
      });
    }
    return { s0, s1, jqTopY, jqWestC, jqEastC, landingC0: jqWestC - 4.0, steps };
  });

  // Mughrabi Ascent Bridge
  const mgHW = 2.4;
  const mgU0 = uBarclay - 2.0;
  const mgU1 = uBarclay + 2.0;
  const mgLeg1C0 = -3.6;
  const mgLeg1C1 = -22.6;
  const mgMidY = (ESPLANADE_Y + kotelPlazaY) * 0.5;
  const leg1DeckY = (c: number): number => ESPLANADE_Y + ((c - mgLeg1C0) / (mgLeg1C1 - mgLeg1C0)) * (mgMidY - ESPLANADE_Y);
  const mgLandC0 = -26.8;
  const mgLandC1 = mgLeg1C1;
  const mgLandU0 = uBarclay - 2.2;
  const mgLandU1 = uBarclay + 2.48;
  const mgLeg2U0 = uBarclay - 24.2;
  const mgLeg2U1 = mgLandU0;

  // Kotel-to-Wilson ceremonial stairs (54 discrete steps: rise 17.12 / 54 = 0.317 m <= WalkGround STEP 0.336 m)
  const kotelSteps = 54;
  const kotelStartU = uWilson - 32;
  const kotelTopU = uWilson - 10;
  const kwSteps: { su0: number; su1: number; topY: number; soffit: number }[] = [];
  for (let i = 0; i < kotelSteps; i++) {
    const t0 = i / kotelSteps;
    const t1 = (i + 1) / kotelSteps;
    const sy = kotelPlazaY + t1 * (ESPLANADE_Y - kotelPlazaY);
    kwSteps.push({
      su0: kotelStartU + t0 * (kotelTopU - kotelStartU),
      su1: kotelStartU + t1 * (kotelTopU - kotelStartU),
      topY: sy,
      soffit: i < 15 ? kotelPlazaY - 1 : sy - 1.3,
    });
  }

  // Wilson's Arch piers & Street of the Chain western continuation viaduct
  const bridgeStartX = wilson[0] + 0.8;
  const bridgeEndX = wilson[0] - 20.5;
  const bridgeZ = wilson[1];
  const bridgeHalfW = 6.2;
  const bridgeDeckY = ESPLANADE_Y;
  const spanHalf = WILSON_ARCH.span / 2;
  const eastPier = 2;
  const archX = bridgeStartX - eastPier - spanHalf;
  const wLandEndX = bridgeEndX - 4.0;
  const wFinalX = bridgeEndX - 46.0;
  const wApronG = Math.max(terrainHeightAt(wFinalX, bridgeZ), terrainHeightAt(wFinalX - 1.8, bridgeZ), terrainHeightAt(wFinalX - 3.6, bridgeZ));
  const wEndY = Math.max(terrainHeightAt(wFinalX, bridgeZ) + 0.14, wApronG + 0.15);
  const wApronY = wEndY;
  const wRun = wLandEndX - wFinalX;
  const wDrop = bridgeDeckY - wEndY;
  const wIsCauseway = wDrop < 1.2;
  const wSteps = wIsCauseway ? 8 : Math.max(8, Math.min(24, Math.round(wDrop * 1.8)));
  const wStepLen = wRun / wSteps;
  const wLandings = wIsCauseway
    ? new Set<number>()
    : wSteps >= 16
      ? new Set([Math.floor(wSteps / 3), Math.floor((wSteps * 2) / 3)])
      : wSteps >= 10
        ? new Set([Math.floor(wSteps / 2)])
        : new Set<number>();
  const wEffTotal = Math.max(1, wSteps - wLandings.size);
  const wPiers = new Set([0, Math.round(wSteps * 0.25), Math.round(wSteps * 0.5), Math.round(wSteps * 0.75)]);
  const chainSteps: WalkChainStep[] = [];
  let wEffIdx = 0;
  let prevSy = bridgeDeckY;
  for (let i = 0; i < wSteps; i++) {
    const xEast = wLandEndX - i * wStepLen;
    const xWest = wLandEndX - (i + 1) * wStepLen;
    const xMid = (xEast + xWest) * 0.5;
    const localG = Math.max(terrainHeightAt(xEast, bridgeZ), terrainHeightAt(xMid, bridgeZ), terrainHeightAt(xWest, bridgeZ));
    const isLanding = wLandings.has(i);
    if (!isLanding) wEffIdx++;
    const baseSy = wIsCauseway
      ? bridgeDeckY - ((i + 1) / Math.max(1, wSteps)) * Math.max(0, wDrop)
      : bridgeDeckY - (wEffIdx / wEffTotal) * wDrop;
    const sy = Math.max(baseSy, localG + 0.15);
    const isPier = wPiers.has(i);
    const soffit = isPier || sy - 1.85 <= localG + 1.5 ? localG - 3.5 : sy - 1.75;
    const bayDrop = Math.abs(prevSy - sy);
    // Split tall non-landing bays (> 0.31 m) into 2 crisp sub-steps so every discrete riser stays <= WalkGround STEP!
    if (!isLanding && bayDrop > 0.31) {
      const subCount = Math.ceil(bayDrop / 0.31);
      const subLen = wStepLen / subCount;
      for (let s = 0; s < subCount; s++) {
        const sxEast = xEast - s * subLen;
        const sxWest = xEast - (s + 1) * subLen;
        const subSy = prevSy + ((s + 1) / subCount) * (sy - prevSy);
        const subSoffit = isPier || subSy - 1.85 <= localG + 1.5 ? localG - 3.5 : subSy - 1.75;
        chainSteps.push({ x0: sxWest, x1: sxEast, sy: subSy, topY: subSy + 0.03, soffit: subSoffit, isLanding: false });
      }
    } else {
      chainSteps.push({ x0: xWest, x1: xEast, sy, topY: sy + 0.03, soffit, isLanding });
    }
    prevSy = sy;
  }

  walkLayoutCache = {
    esplanadeY: ESPLANADE_Y,
    kotelPlazaY,
    kotelUpperY,
    uRobinson,
    uBarclay,
    uWilson,
    terraceSteps,
    jqBays,
    mughrabi: {
      mgHW,
      mgU0,
      mgU1,
      mgMidY,
      mgLeg1C0,
      mgLeg1C1,
      mgLandC0,
      mgLandC1,
      mgLandU0,
      mgLandU1,
      mgLeg2U0,
      mgLeg2U1,
      leg1Piers: [-9.8, -16.6].map((c) => ({ c, deckY: leg1DeckY(c) })),
      leg2MidU: (mgLeg2U0 + mgLandU0) * 0.5,
      leg2MidY: (mgMidY + kotelPlazaY) * 0.5,
      balconyTopY: ESPLANADE_Y + 0.04,
      rampOffsetY: 0.05,
      apronTopY: kotelPlazaY + 0.06,
    },
    kotelToWilson: {
      startU: kotelStartU,
      topU: kotelTopU,
      c0: -14.0,
      c1: -0.05,
      cheekC0: -14.85,
      cheekC1: -14.0,
      steps: kwSteps,
    },
    wilson: {
      bridgeStartX,
      bridgeEndX,
      bridgeZ,
      bridgeHalfW,
      bridgeDeckY,
      spanHalf,
      eastPier,
      archX,
      archWidthHalf: WILSON_ARCH.width / 2,
      eastPierX0: archX + spanHalf,
      eastPierX1: bridgeStartX,
      westPierX0: bridgeEndX,
      westPierX1: archX - spanHalf,
      wLandEndX,
      wFinalX,
      wEndY,
      wLandingTopY: bridgeDeckY + 0.05,
      wApronY,
      wApronTopY: wApronY + 0.05,
      wApronG,
      chainSteps,
    },
  };
  return walkLayoutCache;
}
/** Monumental Herodian retaining-wall UV tile in metres (11.5 × 9.2 m — low-tier fallback & micro-grain scale). */
const HERODIAN_TILE: readonly [number, number] = TILE_METERS.jerusalemLimestone;

function toNonIndexedBoxUV(g: THREE.BufferGeometry, tile: number | readonly [number, number]): THREE.BufferGeometry {
  const raw = g.index ? g.toNonIndexed() : g;
  if (raw !== g) g.dispose();
  return applyBoxUV(raw, tile);
}

function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return indexExact(merged);
}

interface SourceSpan { end: number; source: string }

function mergeWithSpans(
  parts: THREE.BufferGeometry[],
  marks: readonly { start: number; source: string }[],
  fallbackSource: string,
): { geometry: THREE.BufferGeometry; spans: SourceSpan[] } {
  const spans: SourceSpan[] = [];
  let faces = 0;
  let markIdx = 0;
  let activeSource = fallbackSource;
  for (let i = 0; i < parts.length; i++) {
    while (markIdx < marks.length && marks[markIdx]!.start <= i) {
      activeSource = marks[markIdx]!.source;
      markIdx++;
    }
    const g = parts[i]!;
    const tris = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    faces += tris;
    const prev = spans[spans.length - 1];
    if (prev && prev.source === activeSource) prev.end = faces;
    else spans.push({ end: faces, source: activeSource });
  }
  return { geometry: mergeAndDispose(parts), spans };
}

class SpanMesh extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly spans: readonly SourceSpan[]) {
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

/**
 * Bake subtle grounded warm-bounced contact AO (0.72–1.0) and downward-facing arch soffit
 * bent-normal occlusion (0.72–0.86) into vertex colors on static Herodian retaining walls,
 * parapets, Wilson's Arch vault, Mughrabi underside, Western Gate viaduct arches, Kotel Plaza
 * footings, and Huldah stair risers. Zero extra draw calls or GPU passes on every quality tier.
 */
function bakePlatformContactAO(geo: THREE.BufferGeometry, floors: readonly number[], height = 1.6, minShade = 0.72): boolean {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  if (!pos || !nrm) return false;
  const color = new Uint8Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    let k = 1.0;
    let isSoffit = false;
    const rawNy = nrm.getY(i);
    const ny = Math.abs(rawNy);
    if (rawNy < -0.35) {
      // Arch soffits (Wilson's Arch vault, Mughrabi underside, Western Gate viaduct arches)
      // receive realistic downward-facing bent-normal occlusion (0.72..0.86).
      isSoffit = true;
      const downAmt = THREE.MathUtils.clamp((-rawNy - 0.35) / 0.65, 0, 1);
      k = Math.min(k, THREE.MathUtils.lerp(0.86, 0.72, downAmt));
    } else if (ny < 0.35) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      for (const fy of floors) {
        const dy = y - fy;
        if (dy >= -0.08 && dy < height) {
          const s = THREE.MathUtils.smoothstep(Math.max(0, dy), 0, height);
          const shade = minShade + (1.0 - minShade) * s;
          if (shade < k) k = shade;
        }
      }
      // Recessed jamb & underside-cornice occlusion just below ESPLANADE_Y decks & viaduct crowns.
      const underDeck = ESPLANADE_Y - y;
      if (underDeck > 0.1 && underDeck < 3.4) {
        const ds = THREE.MathUtils.smoothstep(underDeck, 0.1, 3.4);
        k = Math.min(k, 0.80 + 0.20 * ds);
      }
      // Ground-contact darkening along exterior retaining wall footings & stair flanks meeting the sloped Kidron/Ophel hillside.
      if (y < -18) {
        const ty = terrainHeightAt(x + nrm.getX(i) * 0.6, z + nrm.getZ(i) * 0.6);
        const tdy = y - ty;
        if (tdy >= -1.2 && tdy < 4.2) {
          const ts = THREE.MathUtils.smoothstep(Math.max(0, tdy), 0, 4.2);
          k = Math.min(k, 0.56 + 0.44 * ts);
        }
      }
      // Subtle corner-edge darkening on short stair risers (vertical faces sitting cleanly below ESPLANADE_Y).
      if (k === 1.0 && y > -32 && y < -0.5) {
        const frac = ((y % 0.6) + 0.6) % 0.6;
        if (frac < 0.25) k = Math.min(k, 0.88 + 0.12 * (frac / 0.25));
      }
    }
    const o = i * 4;
    if (isSoffit) {
      // Slightly cooler sky-deprived tint inside recessed arch undersides vs. sunlit stone above.
      color[o] = Math.min(255, Math.round(k * 0.95 * 255));
      color[o + 1] = Math.min(255, Math.round(k * 0.96 * 255));
      color[o + 2] = Math.min(255, Math.round(k * 255));
    } else {
      const warm = THREE.MathUtils.clamp(1.0 - (1.0 - k) / (1.0 - minShade), 0, 1); // 0 at base -> 1 open
      color[o] = Math.min(255, Math.round(k * 255));
      color[o + 1] = Math.min(255, Math.round(k * (0.96 + 0.04 * warm) * 255));
      color[o + 2] = Math.min(255, Math.round(k * (0.9 + 0.1 * warm) * 255));
    }
    color[o + 3] = 255;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
  return true;
}

function cloneNoPointLights(src: THREE.MeshStandardMaterial, name: string): THREE.MeshStandardMaterial {
  const m = src.clone();
  m.name = name;
  m.onBeforeCompile = src.onBeforeCompile;
  m.customProgramCacheKey = src.customProgramCacheKey;
  m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
  return m;
}

/** Build a vertical polygon prism from `yBot` to `yTop` in world XZ coordinates, with optional holes. */
function extrudePolygonXZ(
  pts: readonly Point2[],
  yBot: number,
  yTop: number,
  holes: readonly (readonly Point2[])[] = [],
  tile: number | readonly [number, number] = HERODIAN_TILE,
): THREE.BufferGeometry {
  // THREE.Shape lives in XY; rotateX(-PI/2) maps (x, y) -> (x, 0, -y), so negate Z.
  const shape = new THREE.Shape();
  shape.moveTo(pts[0]![0], -pts[0]![1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i]![0], -pts[i]![1]);
  shape.closePath();
  for (const h of holes) {
    const path = new THREE.Path();
    path.moveTo(h[0]![0], -h[0]![1]);
    for (let i = 1; i < h.length; i++) path.lineTo(h[i]![0], -h[i]![1]);
    path.closePath();
    shape.holes.push(path);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBot, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, yBot, 0);
  return toNonIndexedBoxUV(g, tile);
}

/** Extrude a 2D (u, y) cross-section along segment `a -> b` from `c0` to `c1` (offset laterally by `uOffset`). */
function addSegmentExtrusion(
  target: THREE.BufferGeometry[],
  a: Point2,
  b: Point2,
  shape: THREE.Shape,
  uOffset: number,
  c0: number,
  c1: number,
  tile: number | readonly [number, number] = HERODIAN_TILE,
): void {
  const depth = c1 - c0;
  if (depth <= 0.02) return;
  const yaw = segmentBearing(a, b);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 })
    .translate(uOffset, 0, c0)
    .rotateY(yaw)
    .translate(a[0], 0, a[1]);
  target.push(toNonIndexedBoxUV(g, tile));
}

function vaultArchShape(hw: number, ow: number, yBot: number, spring: number, rise: number, topY: number, segs = 12): THREE.Shape {
  const sh = new THREE.Shape().moveTo(-ow, yBot).lineTo(-hw, yBot).lineTo(-hw, spring);
  for (let i = 1; i <= segs; i++) {
    const ang = Math.PI * (1 - i / segs);
    sh.lineTo(Math.cos(ang) * hw, spring + Math.sin(ang) * rise);
  }
  return sh.lineTo(hw, yBot).lineTo(ow, yBot).lineTo(ow, topY).lineTo(-ow, topY).closePath();
}

function vaultRibShape(hw: number, spring: number, rise: number, thick = 0.34, segs = 12): THREE.Shape {
  const sh = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const ang = Math.PI * (1 - i / segs);
    const px = Math.cos(ang) * (hw + 0.08);
    const py = spring + Math.sin(ang) * (rise + 0.08);
    if (i === 0) sh.moveTo(px, py);
    else sh.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const ang = Math.PI * (1 - i / segs);
    sh.lineTo(Math.cos(ang) * (hw - thick), spring + Math.sin(ang) * (rise - thick));
  }
  return sh.closePath();
}

/** Helper to push a box aligned along segment `a -> b` with local u ∈ [u0, u1], y ∈ [y0, y1], cross ∈ [c0, c1]. */
function addSegmentBox(
  target: THREE.BufferGeometry[],
  a: Point2,
  b: Point2,
  u0: number,
  u1: number,
  y0: number,
  y1: number,
  c0: number,
  c1: number,
  tile: number | readonly [number, number] = HERODIAN_TILE,
): void {
  const lu = Math.abs(u1 - u0);
  const ly = Math.abs(y1 - y0);
  const lc = Math.abs(c1 - c0);
  if (lu <= 0.02 || ly <= 0.02 || lc <= 0.02) return;
  const yaw = segmentBearing(a, b);
  const ux = Math.cos(yaw), uz = -Math.sin(yaw);
  const nx = Math.sin(yaw), nz = Math.cos(yaw); // right-hand perpendicular
  const um = (u0 + u1) * 0.5;
  const cm = (c0 + c1) * 0.5;
  const wx = a[0] + ux * um + nx * cm;
  const wz = a[1] + uz * um + nz * cm;
  const g = new THREE.BoxGeometry(lu, ly, lc).rotateY(yaw).translate(wx, (y0 + y1) * 0.5, wz);
  target.push(toNonIndexedBoxUV(g, tile));
}

/** What blocks up an old opening is later and smaller than the wall round it: courses of 0.72 m, where those of the wall are 1.15 m. */
const BLOCKING_TILE: readonly [number, number] = [HERODIAN_TILE[0] / 1.6, HERODIAN_TILE[1] / 1.6];

/**
 * One stone without a joint, however long it is. The photograph shows a course of stones, so every face here stays within the face of one
 * of them. A long face goes back and forth over it, so that its grain keeps its size and meets itself at each turn.
 */
function addMonolith(target: THREE.BufferGeometry[], a: Point2, b: Point2, u0: number, u1: number, y0: number, y1: number, c0: number, c1: number, row: 0 | 2 | 4 | 6): void {
  const { cols, rows, even } = STONE_LATTICES.ashlar;
  const [lu, ly, lc] = [u1 - u0, y1 - y0, c1 - c0];
  const [stoneU, stoneV] = [HERODIAN_TILE[0] / cols, HERODIAN_TILE[1] / rows];
  const face = [0.16, 0.84] as const;
  const [across, up] = [Math.max(1, Math.round(lu / (stoneU * 0.68))), Math.max(1, Math.round(ly / (stoneV * 0.68)))];
  const yaw = segmentBearing(a, b);
  const [um, cm] = [(u0 + u1) / 2, (c0 + c1) / 2];
  const g = new THREE.BoxGeometry(lu, ly, lc, across, up, 1).rotateY(yaw)
    .translate(a[0] + Math.cos(yaw) * um + Math.sin(yaw) * cm, (y0 + y1) / 2, a[1] - Math.sin(yaw) * um + Math.cos(yaw) * cm);
  // The turns of the grain are the corners of the box's own grid, and `toNonIndexedBoxUV` carries them over.
  const [own, normal] = [g.getAttribute('uv'), g.getAttribute('normal')];
  const turn = (share: number, turns: number): number => face[Math.round(share * turns) % 2]!;
  const grain = new Float32Array(own.count * 2);
  for (let i = 0; i < own.count; i++) {
    const end = Math.abs(normal.getX(i) * Math.cos(yaw) - normal.getZ(i) * Math.sin(yaw)) > 0.5, flat = Math.abs(normal.getY(i)) > 0.5;
    grain[i * 2] = even + turn(own.getX(i), end ? 1 : across) / cols;
    grain[i * 2 + 1] = (row + turn(own.getY(i), flat ? 1 : up)) / rows;
  }
  g.setAttribute('grain', new THREE.BufferAttribute(grain, 2));
  const stone = toNonIndexedBoxUV(g, HERODIAN_TILE);
  stone.setAttribute('uv', stone.getAttribute('grain')).deleteAttribute('grain');
  target.push(stone);
}

/** Extrude a smooth sloped slab along the outward/inward axis (`c0 -> c1`, `y0 -> y1`) spanning `u0..u1`. */
function addSegmentSlope(
  target: THREE.BufferGeometry[],
  a: Point2,
  b: Point2,
  u0: number,
  u1: number,
  c0: number,
  y0: number,
  c1: number,
  y1: number,
  thickBot: number,
  thickTop: number,
  tile: number | readonly [number, number] = HERODIAN_TILE,
): void {
  const lu = Math.abs(u1 - u0);
  if (lu <= 0.02 || Math.abs(c1 - c0) <= 0.02) return;
  const cEast = Math.max(c0, c1);
  const yEast = c0 >= c1 ? y0 : y1;
  const cWest = Math.min(c0, c1);
  const yWest = c0 >= c1 ? y1 : y0;
  // In rotateY(PI/2 + yaw), shape px maps to -c, so px0 = -cEast < px1 = -cWest (strictly CCW).
  const sh = new THREE.Shape()
    .moveTo(-cEast, yEast - thickBot)
    .lineTo(-cWest, yWest - thickBot)
    .lineTo(-cWest, yWest + thickTop)
    .lineTo(-cEast, yEast + thickTop)
    .closePath();
  const yaw = segmentBearing(a, b);
  const ux = Math.cos(yaw), uz = -Math.sin(yaw);
  const um = (u0 + u1) * 0.5;
  const g = new THREE.ExtrudeGeometry(sh, { depth: lu, bevelEnabled: false, curveSegments: 1 })
    .translate(0, 0, -lu * 0.5)
    .rotateY(Math.PI * 0.5 + yaw)
    .translate(a[0] + ux * um, 0, a[1] + uz * um);
  target.push(toNonIndexedBoxUV(g, tile));
}

/** The socle stays below this, clear of the string course. */
const SOCLE_CEILING = ESPLANADE_Y - CORNICE_DROP - 0.4;

/** Half the width of the paved ways to the southern and northern gates of the sacred square. */
const WAY_HALF = 6.3;

/**
 * Pave the esplanade as a court and not as one sheet: a walk along the parapets, a margin round the sacred
 * square, ways to its gates, and framed bays between them. Every flagstone is flush, and no two pieces
 * overlap. Josephus (War 5.5.2) says that the open court was "laid with stones of all sorts".
 */
function layEsplanade(
  out: ShadedFaces,
  walls: readonly { a: Point2; b: Point2; width: number; gaps: readonly (readonly [number, number])[] }[],
  holes: readonly (readonly Point2[])[],
): void {
  const y = ESPLANADE_Y;
  const dirs = walls.map(({ a, b }): Point2 => { const d = pointDist(a, b); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
  // The perimeter runs clockwise on the map, so the court is to the right of each wall.
  const ins = dirs.map(([x, z]): Point2 => [-z, x]);
  const inset = walls.map((_, i): Point2 => {
    // Corner of the court between wall i and the one before it.
    const j = (i + walls.length - 1) % walls.length;
    const [p, q] = [walls[j]!, walls[i]!];
    const [dp, dq, np, nq] = [dirs[j]!, dirs[i]!, ins[j]!, ins[i]!];
    const px = q.a[0] + np[0] * p.width, pz = q.a[1] + np[1] * p.width;
    const qx = q.a[0] + nq[0] * q.width, qz = q.a[1] + nq[1] * q.width;
    const t = ((qx - px) * dq[1] - (qz - pz) * dq[0]) / (dp[0] * dq[1] - dp[1] * dq[0]);
    return [px + dp[0] * t, pz + dp[1] * t];
  });

  // 1. Walk along the parapets, with the shade of the parapet and a border course.
  walls.forEach(({ a, b, width, gaps }, i) => {
    const d = dirs[i]!, n = ins[i]!, len = pointDist(a, b);
    const at = (u: number, c: number): Point2 => [a[0] + d[0] * u + n[0] * c, a[1] + d[1] * u + n[1] * c];
    const along = (p: Point2): number => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
    const from = along(inset[i]!), to = along(inset[(i + 1) % walls.length]!);
    const rows = [0, 1.35, 1.8, 2.7, ...(width > 4 ? [width - 1.4] : []), width];
    const us = new Set<number>();
    const count = Math.round(len / 11.2);
    for (let k = 1; k < count; k++) us.add((len * k) / count);
    for (const gap of gaps) for (const u of gap) if (u > 8 && u < len - 8) us.add(u);
    const cols = [0, ...[...us].sort((p, q) => p - q).filter((u) => u > Math.max(from, 0) + 0.1 && u < Math.min(to, len) - 0.1), len];
    const column = (k: number, c: number): number =>
      (k === 0 ? (from * c) / width : k === cols.length - 1 ? len + ((to - len) * c) / width : cols[k]!);
    for (let k = 0; k + 1 < cols.length; k++) {
      const mid = (cols[k]! + cols[k + 1]!) / 2;
      const open = gaps.some(([p, q]) => mid > p && mid < q);
      for (let r = 0; r + 1 < rows.length; r++) {
        const c0 = rows[r]!, c1 = rows[r + 1]!;
        const border = width > 4 && r === rows.length - 2;
        layPaving(out, [at(column(k, c0), c0), at(column(k + 1, c0), c0), at(column(k + 1, c1), c1), at(column(k, c1), c1)], y, {
          tone: border ? PAVE_BAND : PAVE_WALK,
          uv: (x, z) => [along([x, z]) / FLAG_TILE, ((x - a[0]) * n[0] + (z - a[1]) * n[1] - width) / FLAG_TILE],
        }, (x, z) => {
          const c = (x - a[0]) * n[0] + (z - a[1]) * n[1];
          return open ? 1 : mix(0.6, 1, smooth(c, 1.2, 4.6));
        });
      }
    }
  });

  // The court inside the walk. The western wall bends in a little, so the court is cut there into two convex parts.
  const [north, east, south, westLow, westUp] = walls.map((_, i) => ({ at: inset[i]!, n: ins[i]! }));
  const crease = { at: inset[4]!, n: [ins[3]![1] + ins[4]![1], -ins[3]![0] - ins[4]![0]] as Point2 };
  if (crease.n[1] < 0) crease.n = [-crease.n[0], -crease.n[1]];
  const cut = (poly: readonly Point2[], ...lines: { at: Point2; n: Point2 }[]): Point2[] =>
    lines.reduce<Point2[]>((rest, line) => (rest.length > 2 ? clipHalf(rest, line.at, line.n) : []), [...poly]);
  const within = (poly: readonly Point2[]): Point2[][] => [
    cut(poly, north!, east!, south!, westLow!, crease),
    cut(poly, north!, east!, south!, westUp!, { at: crease.at, n: [-crease.n[0], -crease.n[1]] }),
  ].filter((part) => part.length > 2);

  // 2. Margin round the sacred square, in the shade of its raised platform.
  const S = PLATFORM_HALF, R = S + 4.5;
  const rings = [0, 0.9, 1.9, 3.1, 4.5];
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (let r = 0; r + 1 < rings.length; r++) {
      const c0 = S + rings[r]!, c1 = S + rings[r + 1]!;
      const at = (c: number, t: number): Point2 => (ax ? [ax * c, t] : [t, az * c]);
      const cuts = 10;
      for (let k = 0; k < cuts; k++) {
        const f0 = (k / cuts) * 2 - 1, f1 = ((k + 1) / cuts) * 2 - 1;
        for (const part of within([at(c0, f0 * c0), at(c0, f1 * c0), at(c1, f1 * c1), at(c1, f0 * c1)])) {
          layPaving(out, part, y, {
            tone: r === rings.length - 2 ? PAVE_BAND : PAVE_WALK,
            uv: (x, z) => (ax ? [z / FLAG_TILE, (Math.abs(x) - R) / FLAG_TILE] : [x / FLAG_TILE, (Math.abs(z) - R) / FLAG_TILE]),
          }, (x, z) => mix(0.62, 1, smooth(Math.max(Math.abs(x), Math.abs(z)) - S, 0, 3.6)));
        }
      }
    }
  }

  // 3. Ways to the southern and northern gates, then the framed bays round them.
  const ways = [rectPoly(-WAY_HALF, WAY_HALF, R, S + 200), rectPoly(-WAY_HALF, WAY_HALF, -S - 200, -R)];
  const lay = (poly: readonly Point2[], how: Lay, cutWays = true): void => {
    let parts = within(poly);
    for (const hole of [...holes, ...(cutWays ? ways : [])]) parts = parts.flatMap((part) => subtractConvex(part, hole));
    for (const part of parts) layPaving(out, part, y, how);
  };
  for (const s of [-1, 1] as const) {
    for (let k = 0; k < 8; k++) {
      const [z0, z1] = [s * (R + k * 15), s * (R + (k + 1) * 15)];
      for (const [x0, x1, tone] of [
        [-WAY_HALF, -WAY_HALF + 1.4, PAVE_BAND], [-WAY_HALF + 1.4, WAY_HALF - 1.4, PAVE_WAY], [WAY_HALF - 1.4, WAY_HALF, PAVE_BAND],
      ] as const) {
        lay(rectPoly(x0, x1, Math.min(z0, z1), Math.max(z0, z1)), { turn: true, dv: (WAY_HALF - 5.6) / FLAG_TILE, tone }, false);
      }
    }
  }
  const half = 0.7;
  const inner = 11;
  const pitch = (2 * (R + half)) / inner;
  const line = (i: number): number => -(R + half) + i * pitch;
  const kernel = (i: number): boolean => i >= 0 && i < inner;
  for (let i = -7; i < inner + 7; i++) {
    const [x0, x1] = [line(i) + half, line(i + 1) - half];
    for (let j = -7; j < inner + 7; j++) {
      const [z0, z1] = [line(j) + half, line(j + 1) - half];
      if (!(kernel(i) && kernel(j))) {
        const odd = (i + j) & 1;
        const tone = PAVE_BAY[odd]!;
        const k = 0.965 + latticeHash(i * 3 + 5, j * 7 - 2) * 0.07;
        lay(rectPoly(x0, x1, z0, z1), {
          turn: odd === 1, tone: [tone[0] * k, tone[1] * k, tone[2] * k],
          du: latticeHash(i, j), dv: ((odd ? -x0 : z0) / FLAG_TILE) % 1 + Math.floor(latticeHash(j, i) * 4) / 4,
        });
      }
      // The band on the west side and the band on the north side of each bay, and their crossing.
      if (!(i > 0 && i < inner && kernel(j))) {
        lay(rectPoly(line(i) - half, line(i) + half, z0, z1), { turn: true, tone: PAVE_BAND, dv: -(line(i) - half) / FLAG_TILE });
      }
      if (!(j > 0 && j < inner && kernel(i))) {
        lay(rectPoly(x0, x1, line(j) - half, line(j) + half), { tone: PAVE_BAND, dv: (line(j) + half) / FLAG_TILE });
      }
      if (!(i > 0 && i < inner && j > 0 && j < inner)) {
        lay(rectPoly(line(i) - half, line(i) + half, line(j) - half, line(j) + half), { tone: [0.8, 0.785, 0.75], dv: (line(j) + half) / FLAG_TILE });
      }
    }
  }
}

export function buildExistingPlatform(materials: MaterialLibrary): ExistingPlatformController {
  const group = new THREE.Group();
  group.name = 'bayis-shlishi-existing-platform';
  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(item: T): T => { owned.push(item); return item; };

  const { nw, ne, se, sw, bend, perimeter, doubleGate, tripleGate, wilson, robinson } = HERODIAN_WORLD_METERS;
  const walkLayout = getExistingPlatformWalkLayout();
  const stoneParts: THREE.BufferGeometry[] = [];
  /** Approach masonry (Mughrabi bridge/ramps, Kotel stairs, Jewish Quarter stairs, Wilson viaducts) kept on clean dressed Jerusalem limestone without retaining-wall historical stratigraphy bands. */
  const approachStoneParts: THREE.BufferGeometry[] = [];
  const paveParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const doorParts: THREE.BufferGeometry[] = [];
  const sconceParts: THREE.BufferGeometry[] = [];
  const stoneMarks: { start: number; source: string }[] = [];
  const approachMarks: { start: number; source: string }[] = [];
  const paveMarks: { start: number; source: string }[] = [];
  const markSource = (source: string) => {
    stoneMarks.push({ start: stoneParts.length, source });
    approachMarks.push({ start: approachStoneParts.length, source });
    paveMarks.push({ start: paveParts.length, source });
  };
  markSource('herodian_retaining_enclosure');

  // Colored segment box helper (non-indexed + linear vertex color, no UV needed) for merged dark-cedar/iron/bronze doors.
  const tmpColor = new THREE.Color();
  const addColoredSegmentBox = (
    target: THREE.BufferGeometry[],
    a: Point2,
    b: Point2,
    u0: number,
    u1: number,
    y0: number,
    y1: number,
    c0: number,
    c1: number,
    hex: number,
  ): void => {
    const lu = u1 - u0;
    const ly = y1 - y0;
    const lc = c1 - c0;
    if (lu < 0.01 || ly < 0.01 || lc < 0.01) return;
    const yaw = segmentBearing(a, b);
    const ux = Math.cos(yaw), uz = -Math.sin(yaw);
    const nx = Math.sin(yaw), nz = Math.cos(yaw);
    const um = (u0 + u1) * 0.5;
    const cm = (c0 + c1) * 0.5;
    const wx = a[0] + ux * um + nx * cm;
    const wz = a[1] + uz * um + nz * cm;
    const g = new THREE.BoxGeometry(lu, ly, lc).rotateY(yaw).translate(wx, (y0 + y1) * 0.5, wz).toNonIndexed();
    tmpColor.setHex(hex);
    const count = g.getAttribute('position').count;
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      col[i * 3] = tmpColor.r;
      col[i * 3 + 1] = tmpColor.g;
      col[i * 3 + 2] = tmpColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    target.push(g);
  };

  // Both-sided recessed dark-cedar double-leaf arched gate door with iron strap hinges, bronze studs, and fanlight grille.
  const addBothSidedGateDoor = (a: Point2, b: Point2, uGate: number, hw: number, baseY: number, springH: number, rise: number): void => {
    const doorW = Math.max(0.8, hw - 0.12);
    const leafSpan = doorW * 2;
    const leafH = springH + Math.min(0.28, rise * 0.18);
    const archCrown = baseY + springH + rise - 0.14;
    const leafW = leafSpan * 0.5;
    // Dressed stone inner threshold sill & jamb reveal cheeks spanning both west (-c) and east (+c) faces
    addSegmentBox(paveParts, a, b, uGate - hw - 0.08, uGate + hw + 0.08, baseY - 0.02, baseY + 0.12, -0.58, 1.98, 3.6);
    for (const s of [-1, 1] as const) {
      const j0 = s < 0 ? uGate - hw - 0.04 : uGate + doorW;
      const j1 = s < 0 ? uGate - doorW : uGate + hw + 0.04;
      addSegmentBox(approachStoneParts, a, b, j0, j1, baseY + 0.12, baseY + springH, -0.50, 1.92, HERODIAN_TILE);
    }
    // Continuous dressed stone inner arch reveal liner transitioning flush from the vertical jamb reveals at springline.
    addSegmentExtrusion(paveParts, a, b, vaultRibShape(hw, baseY + springH, rise, 0.12, 12), uGate, -0.50, 1.92, [3.6, 3.6]);
    // Recessed dark-cedar double leaves (centered at c = 0.70 so both -c west and +c east show deep ~1.1 m reveals)
    for (const s of [-1, 1] as const) {
      const u0 = s < 0 ? uGate - doorW + 0.02 : uGate + 0.03;
      const u1 = s < 0 ? uGate - 0.03 : uGate + doorW - 0.02;
      addColoredSegmentBox(doorParts, a, b, u0, u1, baseY + 0.12, baseY + leafH, 0.58, 0.82, s < 0 ? 0x47311f : 0x3e2a1b);
      // Center plank seam & vertical stile
      const uMid = (u0 + u1) * 0.5;
      for (const [c0, c1] of [[0.56, 0.585], [0.815, 0.84]] as const) {
        addColoredSegmentBox(doorParts, a, b, uMid - 0.025, uMid + 0.025, baseY + 0.12, baseY + leafH, c0, c1, 0x22170f);
      }
      // Three iron strap hinges & bronze dome studs on BOTH west and east faces
      for (const f of [0.16, 0.5, 0.84]) {
        const sy = baseY + 0.12 + (leafH - 0.12) * f;
        for (const [c0, c1, s0, s1] of [[0.545, 0.58, 0.525, 0.555], [0.82, 0.855, 0.845, 0.875]] as const) {
          addColoredSegmentBox(doorParts, a, b, u0 + 0.04, u1 - 0.04, sy - 0.075, sy + 0.075, c0, c1, 0x2a2520);
          for (const sf of [-0.32, 0, 0.32]) {
            const su = uMid + sf * leafW;
            addColoredSegmentBox(doorParts, a, b, su - 0.038, su + 0.038, sy - 0.038, sy + 0.038, s0, s1, 0xa88242);
          }
        }
      }
    }
    // Center meeting stile shadow seam
    addColoredSegmentBox(doorParts, a, b, uGate - 0.035, uGate + 0.035, baseY + 0.12, baseY + leafH, 0.555, 0.845, 0x1d140e);
    // Transom lintel beam & vertical bronze-iron fanlight grille under the semicircular arch (open sky/depth visible from both sides)
    const transY = baseY + leafH;
    addColoredSegmentBox(doorParts, a, b, uGate - doorW - 0.04, uGate + doorW + 0.04, transY, transY + 0.22, 0.56, 0.84, 0x352518);
    const barCount = Math.max(5, Math.round(leafSpan / 0.78));
    for (let i = 1; i < barCount; i++) {
      const bu = uGate - doorW + (i / barCount) * leafSpan;
      const frac = Math.min(0.96, Math.abs(bu - uGate) / Math.max(0.2, hw - 0.12));
      const archY = baseY + springH + Math.sqrt(Math.max(0, 1 - frac * frac)) * rise - 0.08;
      if (archY > transY + 0.3) {
        addColoredSegmentBox(doorParts, a, b, bu - 0.042, bu + 0.042, transY + 0.20, Math.min(archCrown, archY), 0.65, 0.75, 0x26201b);
      }
    }
    if (archCrown - transY > 0.95) {
      const midRailY = transY + (archCrown - transY) * 0.52;
      const dy = midRailY - (baseY + springH);
      const archR = hw;
      const ny = Math.min(1, Math.max(0, dy / Math.max(0.2, rise)));
      const railHalf = rise === archR
        ? Math.sqrt(Math.max(0, archR * archR - dy * dy))
        : archR * Math.sqrt(Math.max(0, 1 - ny * ny));
      addColoredSegmentBox(doorParts, a, b, uGate - railHalf, uGate + railHalf, midRailY - 0.06, midRailY + 0.06, 0.64, 0.76, 0x3a291b);
    }
  };

  // Project a point onto segment a -> b
  const proj = (a: Point2, b: Point2, p: Point2): number => {
    const yaw = segmentBearing(a, b);
    return (p[0] - a[0]) * Math.cos(yaw) - (p[1] - a[1]) * Math.sin(yaw);
  };
  const slideAlong = (from: Point2, toward: Point2, dist: number): Point2 => {
    const len = pointDist(from, toward) || 1;
    return [from[0] + ((toward[0] - from[0]) / len) * dist, from[1] + ((toward[1] - from[1]) / len) * dist];
  };

  // Shared Double & Triple Chuldah Gate coordinates along `sw -> se` (+c is SOUTH/outward, -c is NORTH/inward)
  const southYaw = segmentBearing(sw, se);
  const cosS = Math.cos(southYaw);
  const sinS = Math.sin(southYaw);
  const southLen = pointDist(sw, se);
  const gateBotY = LEVEL.huldahSill;
  const gateTopY = gateBotY + 8;
  const doubleHalfClear = 2.2 + 1.55; // 3.75 m (matches outer edges of 2 portal arches)
  const tripleHalfClear = 4.4 + 1.55; // 5.95 m (matches outer edges of 3 portal arches)
  const exitHolePoly = (gate: Point2, halfW: number): readonly Point2[] => {
    const pt = (uOff: number, cVal: number): Point2 => [
      gate[0] + uOff * cosS + cVal * sinS,
      gate[1] - uOff * sinS + cVal * cosS,
    ];
    const { shaft, exit } = huldahLayout(true, 2);
    return [pt(-halfW, shaft), pt(halfW, shaft), pt(halfW, exit), pt(-halfW, exit)];
  };
  const exitHoles = [exitHolePoly(doubleGate, doubleHalfClear), exitHolePoly(tripleGate, tripleHalfClear)];

  // 1. Massive Herodian Retaining Wall Plinth (~488 × 280 m) down to -64 m, recessing the southern 96 m
  //    subterranean gallery behind Double & Triple Chuldah Gates so vaulted tunnels run continuously inside!
  const seIn = slideAlong(se, ne, 96);
  const swIn = slideAlong(sw, bend, 96);
  stoneParts.push(extrudePolygonXZ([nw, ne, seIn, swIn, bend], FOOTING_Y, ESPLANADE_Y - 1.2));
  // East & West retaining wall skirts closing the recessed 96 m southern gallery cleanly (+c is INWARD).
  // Meet `seIn`/`swIn` and the upper slab underside (`ESPLANADE_Y - 1.2`) edge-to-edge with zero coplanar overlap/seam.
  const eastSkirtLen = pointDist(seIn, se);
  const westSkirtLen = pointDist(sw, swIn);
  addSegmentBox(stoneParts, seIn, se, 0, eastSkirtLen, FOOTING_Y, ESPLANADE_Y - 1.2, 0, WALL_THICK);
  addSegmentBox(stoneParts, sw, swIn, 0, westSkirtLen, FOOTING_Y, ESPLANADE_Y - 1.2, 0, WALL_THICK);
  // Southern retaining wall (`sw -> se`, -c is INWARD) with genuine open apertures at Double & Triple Gates
  const southApertures = [
    { a: proj(sw, se, doubleGate) - doubleHalfClear, b: proj(sw, se, doubleGate) + doubleHalfClear },
    { a: proj(sw, se, tripleGate) - tripleHalfClear, b: proj(sw, se, tripleGate) + tripleHalfClear },
  ].sort((p, q) => p.a - q.a);
  let su = 0;
  for (const ap of southApertures) {
    if (ap.a > su + 0.05) {
      addSegmentBox(stoneParts, sw, se, su, ap.a, FOOTING_Y, ESPLANADE_Y - 1.2, -WALL_THICK, 0);
    }
    addSegmentBox(stoneParts, sw, se, ap.a, ap.b, FOOTING_Y, gateBotY, -WALL_THICK, 0);
    addSegmentBox(stoneParts, sw, se, ap.a, ap.b, gateTopY, ESPLANADE_Y - 1.2, -WALL_THICK, 0);
    su = ap.b;
  }
  if (su < southLen - 0.05) {
    addSegmentBox(stoneParts, sw, se, su, southLen, FOOTING_Y, ESPLANADE_Y - 1.2, -WALL_THICK, 0);
  }
  // The outward faces of these blocks are laid again below as coursed facing, which carries the shade of the ground.
  const facing = new ShadedFaces();
  const collar = new ShadedFaces();
  const onPlaza = (u: number): number => (u > proj(sw, bend, robinson) + 14 ? KOTEL_PLAZA_Y : -Infinity);
  const runN = new WallRun(nw, ne, -1), runE = new WallRun(ne, se, -1), runS = new WallRun(sw, se, 1);
  const runWestLow = new WallRun(sw, bend, -1, onPlaza);
  const runWestUp = new WallRun(bend, nw, -1, (u) => (u < 9 ? KOTEL_PLAZA_Y : -Infinity));
  const runs = [runN, runE, runS, runWestLow, runWestUp] as const;
  stoneParts.forEach((part, i) => { stoneParts[i] = withoutOuterFaces(part, runs, ESPLANADE_Y - 1.19); });
  // Upper structural esplanade slab (-2.88 m..-1.72 m) with open stairwell cutouts matching `exitHoles`
  stoneParts.push(extrudePolygonXZ(perimeter, ESPLANADE_Y - 1.2, ESPLANADE_Y - 0.04, exitHoles));

  // Stepped terrain-following Herodian socle/footing round the whole enclosure. Three courses step out to 1.3 m
  // (well clear of Ma'ale HaShalom, about 26 m away) and climb the hill in whole ashlar courses.
  const socle = new Map<WallRun, SocleStep[]>(runs.map((run) => [run, []]));
  const hasCorner = (run: WallRun): readonly [boolean, boolean] => [run !== runWestUp, run !== runWestLow];
  const runOf = (a: Point2, b: Point2): { run: WallRun; from: number } => {
    const run = runs.find((r) => [a, b].every((p) =>
      Math.abs((p[0] - r.a[0]) * r.outward[0] + (p[1] - r.a[1]) * r.outward[2]) < 0.01))!;
    return { run, from: (a[0] - run.a[0]) * run.along[0] + (a[1] - run.a[1]) * run.along[1] };
  };
  const todayCourseTops = (minY: number, count: number) => herodianCourseStepTops(minY, count, TODAY_HERODIAN_TOP_Y);
  const addTerrainFooting = (
    a: Point2, b: Point2, uStart: number, uEnd: number, cOut0: number, cOut1: number, stepLen = 8,
  ): void => {
    const { run, from } = runOf(a, b);
    const [first, last] = hasCorner(run);
    const u0 = Math.max(from + uStart, first ? SOCLE_CORNER : 0);
    const u1 = Math.min(from + uEnd, run.len - (last ? SOCLE_CORNER : 0));
    if (u1 - u0 < 0.5) return;
    socle.get(run)!.push(...laySocle(facing, run, u0, u1, Math.max(Math.abs(cOut0), Math.abs(cOut1)), stepLen, SOCLE_CEILING, todayCourseTops));
  };
  // East Wall (`ne -> seIn` skipping Ezekiel's River waterfall slot, plus `seIn -> se`, outward is -c)
  // and Southern Wall (`sw -> se`, outward is +c, skipping stair footprints).
  const northEastLen = pointDist(ne, seIn);
  const streamExit: Point2 = [269.85 * AMAH, 10.2 * AMAH];
  const streamU = proj(ne, seIn, streamExit);
  const streamHalfSlot = 2.6;
  if (streamU - streamHalfSlot > 1) {
    addTerrainFooting(ne, seIn, 0, streamU - streamHalfSlot, -0.55, 0.02, 12);
  }
  if (northEastLen > streamU + streamHalfSlot + 1) {
    addTerrainFooting(ne, seIn, streamU + streamHalfSlot, northEastLen, -0.55, 0.02, 12);
  }
  addTerrainFooting(seIn, se, 0, eastSkirtLen + 0.55, -0.55, 0.02, 8);
  const southFootingGaps = (
    [
      [proj(sw, se, doubleGate) - 29.5, proj(sw, se, doubleGate) + 29.5],
      [proj(sw, se, tripleGate) - 15.5, proj(sw, se, tripleGate) + 15.5],
    ] as [number, number][]
  ).sort((p, q) => p[0] - q[0]);
  let fCursor = 0;
  for (const [g0, g1] of southFootingGaps) {
    if (g0 > fCursor + 1) addTerrainFooting(sw, se, fCursor, g0, -0.02, 0.55, 8);
    fCursor = Math.max(fCursor, g1);
  }
  if (southLen > fCursor + 1) addTerrainFooting(sw, se, fCursor, southLen + 0.55, -0.02, 0.55, 8);
  // North Wall (`nw -> ne`, outward is -c) — anchors northern retaining face visually into the Antonia/Muslim Quarter ridge.
  const northLen = pointDist(nw, ne);
  addTerrainFooting(nw, ne, -0.55, northLen + 0.55, -0.55, 0.02, 12);
  // West Wall (`bend -> nw` & SW corner of `sw -> bend`, outward is -c), cleanly skipping Robinson's Arch,
  // Kotel Prayer Plaza, Barclay's Gate, Wilson's Arch, Western Stone Master Course, and Warren's Gate.
  const westUpStart = proj(bend, nw, wilson) + 52.0;
  const westUpLen = pointDist(bend, nw);
  if (westUpLen > westUpStart + 1) {
    addTerrainFooting(bend, nw, westUpStart, westUpLen + 0.55, -0.55, 0.02, 12);
  }
  const swFootingEnd = proj(sw, bend, robinson) - 10.0;
  if (swFootingEnd > 1) {
    addTerrainFooting(sw, bend, -0.55, swFootingEnd, -0.55, 0.02, 8);
  }
  // Corner blocks. Both sides share one height and one mitre, so the courses turn the corner without a joint.
  const corners = [
    { p: runN, pStop: false, q: runWestUp, qStop: true }, { p: runN, pStop: true, q: runE, qStop: false },
    { p: runS, pStop: true, q: runE, qStop: true }, { p: runS, pStop: false, q: runWestLow, qStop: false },
  ] as const;
  const mitreOf = (run: WallRun, stop: boolean): End => {
    const other = corners.flatMap(({ p, pStop, q, qStop }) =>
      (p === run && pStop === stop ? [q] : q === run && qStop === stop ? [p] : []))[0]!;
    return mitreBetween(run, other);
  };
  for (const { p, pStop, q, qStop } of corners) {
    const [onP, onQ] = laySocleCorner(facing, p, pStop, q, qStop, 0.55, SOCLE_CEILING, todayCourseTops);
    socle.get(p)!.push(onP);
    socle.get(q)!.push(onQ);
  }

  // 3. Raised 500 × 500 Amah Sacred Platform Riser (240 × 240 m rising from -1.68 m to -0.02 m)
  //    Seats the Third Beis HaMikdash's outer wall cleanly 3.5 amos above the surrounding Herodian forecourts!
  const riser = new THREE.BoxGeometry(PLATFORM_HALF * 2, -ESPLANADE_Y - 0.02, PLATFORM_HALF * 2)
    .translate(0, ESPLANADE_Y * 0.5 - 0.01, 0);
  stoneParts.push(toNonIndexedBoxUV(riser, HERODIAN_TILE));
  const sacredDeck = new THREE.PlaneGeometry(PLATFORM_HALF * 2, PLATFORM_HALF * 2)
    .rotateX(-Math.PI / 2)
    .translate(0, -0.02, 0);
  paveParts.push(toNonIndexedBoxUV(sacredDeck, 4.8));

  // 4. Perimeter Parapet & Battlement Coping along all 5 existing Herodian walls (with openings at Wilson's Arch and the Yechezkel 47 East Stream!)
  const parapets: { a: Point2; b: Point2; width: number; gaps: readonly (readonly [number, number])[] }[] = [];
  const addParapetWall = (a: Point2, b: Point2, gaps: readonly [number, number][] = []): void => {
    const len = pointDist(a, b);
    parapets.push({ a, b, gaps, width: a === ne ? 3 : 6.2 });
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    let cursor = 0;
    const emit = (u0: number, u1: number): void => {
      if (u1 - u0 <= 0.4) return;
      // Clockwise perimeter: +c is strictly INWARD, -c is OUTWARD. Seat parapet flush with outer wall face (c = 0..1.35 m).
      addSegmentBox(stoneParts, a, b, u0, u1, ESPLANADE_Y, ESPLANADE_Y + 1.35, 0, WALL_THICK * 0.42);
      addSegmentBox(stoneParts, a, b, u0, u1, ESPLANADE_Y + 1.35, ESPLANADE_Y + 1.62, -0.14, WALL_THICK * 0.48);
      // Low plinth where the parapet meets the paving.
      addSegmentBox(stoneParts, a, b, u0, u1, ESPLANADE_Y, ESPLANADE_Y + 0.3, WALL_THICK * 0.42, WALL_THICK * 0.42 + 0.17);
    };
    for (const [g0, g1] of sorted) {
      emit(cursor, Math.max(cursor, g0));
      cursor = Math.max(cursor, g1);
    }
    emit(cursor, len);
  };

  const uWilson = proj(sw, bend, wilson);
  const uWilsonUp = proj(bend, nw, wilson);
  const uRobinson = proj(sw, bend, robinson);
  const uBarclay = 82.0; // Barclay's Gate & Mughrabi Gate directly above it (82 m N of sw along sw -> bend)
  const uAblution = uWilsonUp + 48.0; // Ablution Gate (Bab al-Mathara), directly above Warren's Gate
  const uCotton = uWilsonUp + 86.0; // Cotton Merchants' Gate (Shaar HaKatanim)
  const uIron = uWilsonUp + 138.0; // Iron Gate (Shaar HaBarzel)
  const uInspector = uWilsonUp + 196.0; // Inspector's Gate (Shaar HaNazir)
  const uGhawanima = uWilsonUp + 258.0; // Ghawanima Gate (Shaar Bani Ghanim), near NW corner
  const { shushan } = HERODIAN_WORLD_METERS;
  const uEastGate = proj(ne, se, shushan); // Axial Third Temple East Gate & Parah Adumah bridgehead (z = 0)
  const uStream = proj(ne, se, [shushan[0] - 0.19, 10.26 * AMAH]); // Yechezkel 47 living stream sluice south of bridge (z ≈ +10.3 amos)

  addParapetWall(nw, ne);
  addParapetWall(ne, se, [[uEastGate - 3.1, uEastGate + 3.1], [uStream - 1.25, uStream + 1.25]]);
  addParapetWall(se, sw);
  addParapetWall(sw, bend, [[uBarclay - 2.4, uBarclay + 2.4], [uWilson - 7.5, uWilson + 7.5]]);
  addParapetWall(bend, nw, [
    [0, uWilsonUp + 7.5],
    [uAblution - 2.4, uAblution + 2.4],
    [uCotton - 2.8, uCotton + 2.8],
    [uIron - 2.4, uIron + 2.4],
    [uInspector - 2.4, uInspector + 2.4],
    [uGhawanima - 2.4, uGhawanima + 2.4],
  ]);

  // 2. Paved Herodian Esplanade Deck (top of the existing platform at y = APPROACH_LEVEL = -1.68 m) with exit cutouts
  const court = new ShadedFaces();
  layEsplanade(court, parapets, exitHoles);

  // 4a. Plain coursed facing of the outer walls, as they stand today, under a string course. On the Western Wall the
  // string course only turns the two corners.
  const slot = proj(ne, se, streamExit);
  const ends = (run: WallRun) => ({ start: mitreOf(run, false), stop: mitreOf(run, true) });
  dressWall(facing, runN, ESPLANADE_Y, ends(runN));
  dressWall(facing, runE, ESPLANADE_Y, { ...ends(runE), corniceGaps: [[slot - 2.7, slot + 2.7]] });
  dressWall(facing, runS, ESPLANADE_Y, { ...ends(runS), openings: southApertures.map(({ a, b }) => ({ u0: a, u1: b, y0: gateBotY, y1: gateTopY })) });
  for (const [run, stop] of [[runWestLow, false], [runWestUp, true]] as const) {
    layFacing(facing, run, 0, run.len, ESPLANADE_Y - 1.2);
    dressReturn(facing, run, ESPLANADE_Y, stop, mitreOf(run, stop));
  }

  // 4c. Bedrock and talus collar at the foot of the walls, open at the stream, the Southern Steps and the western digs.
  layCollar(collar, runN, 0, runN.len, 'corner', 'corner');
  layCollar(collar, runE, 0, slot - streamHalfSlot, 'corner');
  layCollar(collar, runE, slot + streamHalfSlot, runE.len, 'buried', 'corner');
  let collarFrom = 0;
  for (const [g0, g1] of southFootingGaps) {
    layCollar(collar, runS, collarFrom, g0 - 0.6, collarFrom === 0 ? 'corner' : 'buried');
    collarFrom = g1 + 0.6;
  }
  layCollar(collar, runS, collarFrom, runS.len, 'buried', 'corner');
  layCollar(collar, runWestLow, 0, swFootingEnd, 'corner');
  layCollar(collar, runWestUp, westUpStart, runWestUp.len, 'buried', 'corner');
  for (const { p, pStop, q, qStop } of corners) layCollarCorner(collar, p, pStop, q, qStop);

  // 4b. Western Wall Entrances & Herodian Courses (OUTWARD WEST = -c on both sw->bend and bend->nw)
  const kotelPlazaY = walkLayout.kotelPlazaY;
  // Barclay's Gate (southern Kotel Plaza, 82 m N of SW corner): surveyed 5.06 × 8.80 m portal (-17.08..-8.28 m) + monumental 7.2 × 2.1 m lintel + solid base down to plaza
  {
    const barclayLintelBot = LEVEL.barclayLintel;
    const barclayLintelTop = barclayLintelBot + 2.1;
    const barclaySill = barclayLintelBot - 8.80; // -17.08 m (exact surveyed 8.80 m opening height)
    // Solid dressed Herodian stone base course beneath the surveyed Barclay's Gate sill down to Kotel Plaza (-18.80 m)
    addSegmentBox(stoneParts, sw, bend, uBarclay - 3.28, uBarclay + 3.28, kotelPlazaY, barclaySill, -0.34, 0.04, HERODIAN_TILE);
    // Recessed blocked stone infill strictly within the 8.80 m surveyed portal opening. It is masonry, so it never has the paving of the plaza.
    addSegmentBox(approachStoneParts, sw, bend, uBarclay - 2.53, uBarclay + 2.53, barclaySill, barclayLintelBot, -0.14, 0.04, BLOCKING_TILE);
    // Flanking proud Herodian drafted jamb piers (8.80 m tall, seated cleanly on the sill course)
    for (const s of [-1, 1] as const) {
      const j0 = s < 0 ? uBarclay - 3.28 : uBarclay + 2.53;
      const j1 = s < 0 ? uBarclay - 2.53 : uBarclay + 3.28;
      addSegmentBox(stoneParts, sw, bend, j0, j1, barclaySill, barclayLintelBot, -0.34, 0.04, HERODIAN_TILE);
    }
    // Monumental 7.20 × 2.10 m monolithic Herodian lintel + proud boss face + cornice lip
    addSegmentBox(stoneParts, sw, bend, uBarclay - 3.6, uBarclay + 3.6, barclayLintelBot, barclayLintelTop, -0.52, 0.04, HERODIAN_TILE);
    addMonolith(approachStoneParts, sw, bend, uBarclay - 3.44, uBarclay + 3.44, barclayLintelBot + 0.16, barclayLintelTop - 0.16, -0.62, -0.48, 2);
    addSegmentBox(stoneParts, sw, bend, uBarclay - 3.72, uBarclay + 3.72, barclayLintelTop, barclayLintelTop + 0.24, -0.56, 0.04, HERODIAN_TILE);
  }

  // Mughrabi Gate (Shaar HaRambam) arched portal in the upper parapet directly above Barclay's Gate
  {
    const mg = walkLayout.mughrabi;
    const mgHW = mg.mgHW;
    const mgOuter = 3.55;
    const mgSpring = ESPLANADE_Y + 2.4;
    const mgRise = 1.45;
    const mgTop = mgSpring + mgRise + 0.65;
    // Open-centered stone archway hood spanning the parapet gap + open-pinned dark-cedar double doors inside jambs (fully walkable!)
    addSegmentExtrusion(stoneParts, sw, bend, vaultArchShape(mgHW, mgOuter, ESPLANADE_Y, mgSpring, mgRise, mgTop, 12), uBarclay, -0.48, 1.95, HERODIAN_TILE);
    addSegmentBox(stoneParts, sw, bend, uBarclay - mgOuter - 0.18, uBarclay + mgOuter + 0.18, mgTop, mgTop + 0.34, -0.62, 2.12, HERODIAN_TILE);
    for (const s of [-1, 1] as const) {
      const lu0 = uBarclay + s * (mgHW - 0.11) - 0.09;
      const lu1 = uBarclay + s * (mgHW - 0.11) + 0.09;
      addColoredSegmentBox(doorParts, sw, bend, lu0, lu1, ESPLANADE_Y + 0.05, mgSpring + 0.18, 0.20, 1.85, 0x45301f);
      for (const f of [0.22, 0.55, 0.84]) {
        const sy = ESPLANADE_Y + 0.05 + (mgSpring + 0.13 - ESPLANADE_Y) * f;
        addColoredSegmentBox(doorParts, sw, bend, lu0 - 0.02, lu1 + 0.02, sy - 0.06, sy + 0.06, 0.24, 1.80, 0x2a2520);
      }
    }
    // Short exterior landing balcony projecting west with flanking side parapets & solid corbelled stone brackets (clean dressed approach stone).
    addSegmentBox(approachStoneParts, sw, bend, uBarclay - 2.6, uBarclay + 2.6, ESPLANADE_Y - 0.95, ESPLANADE_Y, -3.6, 0.05, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, uBarclay - 2.4, uBarclay + 2.4, ESPLANADE_Y - 0.02, mg.balconyTopY, -3.6, 0.05, 3.6);
    // Stepped Herodian/Mamluk cantilevered corbel brackets anchoring balcony slab firmly into the Western Wall.
    for (const offset of [-2.05, 0, 2.05] as const) {
      const cu0 = uBarclay + offset - 0.34;
      const cu1 = uBarclay + offset + 0.34;
      const corbelShape = new THREE.Shape()
        .moveTo(-0.08, ESPLANADE_Y - 0.95)
        .lineTo(3.48, ESPLANADE_Y - 0.95)
        .lineTo(3.48, ESPLANADE_Y - 1.38)
        .lineTo(2.45, ESPLANADE_Y - 1.98)
        .lineTo(1.38, ESPLANADE_Y - 2.68)
        .lineTo(0.45, ESPLANADE_Y - 3.35)
        .lineTo(-0.08, ESPLANADE_Y - 3.55)
        .closePath();
      const corbelYaw = segmentBearing(sw, bend);
      const ux = Math.cos(corbelYaw), uz = -Math.sin(corbelYaw);
      const nx = Math.sin(corbelYaw), nz = Math.cos(corbelYaw);
      const uMid = (cu0 + cu1) * 0.5;
      const cGeo = new THREE.ExtrudeGeometry(corbelShape, { depth: cu1 - cu0, bevelEnabled: false, curveSegments: 1 })
        .translate(0, 0, -(cu1 - cu0) * 0.5)
        .rotateY(Math.PI * 0.5 + corbelYaw)
        .translate(sw[0] + ux * uMid + nx * 0.05, 0, sw[1] + uz * uMid + nz * 0.05);
      approachStoneParts.push(toNonIndexedBoxUV(cGeo, HERODIAN_TILE));
    }
    // Molded fascia beam connecting corbel heads beneath the balcony lip.
    addSegmentBox(approachStoneParts, sw, bend, uBarclay - 2.68, uBarclay + 2.68, ESPLANADE_Y - 1.08, ESPLANADE_Y - 0.88, -3.72, -3.28, HERODIAN_TILE);
    for (const s of [-1, 1] as const) {
      addSegmentBox(approachStoneParts, sw, bend, uBarclay + s * 2.4 - 0.25, uBarclay + s * 2.4 + 0.25, ESPLANADE_Y, ESPLANADE_Y + 1.05, -3.6, -0.4, HERODIAN_TILE);
    }
    // Grounded Mughrabi Ascent Bridge / Ramp descending WEST from the balcony (c = -3.6..-22.6),
    // turning via a piered mid-landing, then descending SOUTH along the plaza edge (u = 79.8..57.8)
    // to meet Kotel Plaza cleanly (keeping Barclay's Gate lintel & the open prayer wall north unobstructed).
    const mgLeg1C0 = mg.mgLeg1C0;
    const mgLeg1C1 = mg.mgLeg1C1;
    const mgMidY = mg.mgMidY;
    const mgFootingY = kotelPlazaY - 1.5;
    const mgU0 = mg.mgU0;
    const mgU1 = mg.mgU1;
    // Leg 1: smooth continuous sloped deck, dressed paving & flanking parapets heading west (-c).
    addSegmentSlope(approachStoneParts, sw, bend, mgU0 - 0.48, mgU1 + 0.48, mgLeg1C0, ESPLANADE_Y, mgLeg1C1, mgMidY, 0.78, 0, HERODIAN_TILE);
    addSegmentSlope(paveParts, sw, bend, mgU0, mgU1, mgLeg1C0, ESPLANADE_Y, mgLeg1C1, mgMidY, 0.04, mg.rampOffsetY, [3.6, 3.6]);
    for (const [pu0, pu1] of [[mgU0 - 0.48, mgU0], [mgU1, mgU1 + 0.48]] as const) {
      addSegmentSlope(approachStoneParts, sw, bend, pu0, pu1, mgLeg1C0, ESPLANADE_Y, mgLeg1C1, mgMidY, 0.04, 1.05, HERODIAN_TILE);
      addSegmentSlope(paveParts, sw, bend, pu0 - 0.08, pu1 + 0.08, mgLeg1C0, ESPLANADE_Y + 1.05, mgLeg1C1, mgMidY + 1.05, 0, 0.16, [3.2, 3.2]);
    }
    // Two grounded masonry support piers under Leg 1 (clear west of Barclay's Gate lintel at c = -0.62..0.04).
    for (const { c: pc, deckY: topY } of mg.leg1Piers) {
      addSegmentBox(approachStoneParts, sw, bend, mgU0 - 0.35, mgU1 + 0.35, mgFootingY, topY - 0.65, pc - 0.65, pc + 0.65, HERODIAN_TILE);
      addSegmentBox(paveParts, sw, bend, mgU0 - 0.52, mgU1 + 0.52, topY - 0.92, topY - 0.62, pc - 0.82, pc + 0.82, [3.6, 3.6]);
      addSegmentBox(approachStoneParts, sw, bend, mgU0 - 0.62, mgU1 + 0.62, mgFootingY, kotelPlazaY + 0.42, pc - 0.92, pc + 0.92, HERODIAN_TILE);
    }
    // Mid-landing platform at c = -26.8..-22.6, y = mgMidY (open east to Leg 1, open south to Leg 2).
    const mgLandC0 = mg.mgLandC0;
    const mgLandC1 = mg.mgLandC1;
    const mgLandU0 = mg.mgLandU0;
    const mgLandU1 = mg.mgLandU1;
    addSegmentBox(approachStoneParts, sw, bend, mgLandU0, mgLandU1, mgFootingY, mgMidY - 0.05, mgLandC0, mgLandC1, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, mgLandU0 - 0.002, mgLandU1 - 0.48, mgMidY - 0.05, mgMidY + mg.rampOffsetY, mgLandC0 + 0.48, mgLandC1, [3.6, 3.6]);
    // West & north parapets on the mid-landing (protecting drop & preserving open sightline north to the Kotel).
    addSegmentBox(approachStoneParts, sw, bend, mgLandU0, mgLandU1, mgMidY, mgMidY + 1.05, mgLandC0, mgLandC0 + 0.48, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, mgLandU0 - 0.08, mgLandU1 + 0.08, mgMidY + 1.05, mgMidY + 1.21, mgLandC0 - 0.08, mgLandC0 + 0.56, [3.2, 3.2]);
    addSegmentBox(approachStoneParts, sw, bend, mgLandU1 - 0.48, mgLandU1, mgMidY, mgMidY + 1.05, mgLandC0 + 0.48, mgLandC1, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, mgLandU1 - 0.56, mgLandU1 + 0.08, mgMidY + 1.05, mgMidY + 1.21, mgLandC0 + 0.40, mgLandC1 + 0.08, [3.2, 3.2]);
    // Leg 2: smooth continuous southward descent (u = 79.8 -> 57.8) from mgMidY down to kotelPlazaY.
    const mgLeg2U0 = mg.mgLeg2U0;
    const mgLeg2U1 = mg.mgLeg2U1;
    const makeLeg2Shape = (thickBot: number, thickTop: number) => new THREE.Shape()
      .moveTo(mgLeg2U0, kotelPlazaY - thickBot)
      .lineTo(mgLeg2U1, mgMidY - thickBot)
      .lineTo(mgLeg2U1, mgMidY + thickTop)
      .lineTo(mgLeg2U0, kotelPlazaY + thickTop)
      .closePath();
    addSegmentExtrusion(approachStoneParts, sw, bend, makeLeg2Shape(0.78, 0), 0, mgLandC0, mgLandC1, HERODIAN_TILE);
    addSegmentExtrusion(paveParts, sw, bend, makeLeg2Shape(0.04, mg.rampOffsetY), 0, mgLandC0 + 0.48, mgLandC1 - 0.48, [3.6, 3.6]);
    for (const [pc0, pc1] of [[mgLandC0, mgLandC0 + 0.48], [mgLandC1 - 0.48, mgLandC1]] as const) {
      addSegmentExtrusion(approachStoneParts, sw, bend, makeLeg2Shape(0.04, 1.05), 0, pc0, pc1, HERODIAN_TILE);
      addSegmentExtrusion(paveParts, sw, bend, makeLeg2Shape(-1.05, 1.21), 0, pc0 - 0.08, pc1 + 0.08, [3.2, 3.2]);
    }
    // Grounded intermediate pier & flush lower plaza abutment strictly beneath Leg 2 deck (never protruding into entry walkway!).
    const leg2MidU = mg.leg2MidU;
    const leg2MidY = mg.leg2MidY;
    addSegmentBox(approachStoneParts, sw, bend, leg2MidU - 0.7, leg2MidU + 0.7, mgFootingY, leg2MidY - 0.65, mgLandC0 + 0.12, mgLandC1 - 0.12, HERODIAN_TILE);
    addSegmentBox(approachStoneParts, sw, bend, leg2MidU - 0.95, leg2MidU + 0.95, mgFootingY, kotelPlazaY + 0.42, mgLandC0 - 0.12, mgLandC1 + 0.12, HERODIAN_TILE);
    addSegmentBox(approachStoneParts, sw, bend, mgLeg2U0, mgLeg2U0 + 3.2, mgFootingY, kotelPlazaY - 0.05, mgLandC0 + 0.1, mgLandC1 - 0.1, HERODIAN_TILE);
    // Flush dressed entry apron welcoming walkers from the Kotel Plaza floor onto the Mughrabi Ascent.
    addSegmentBox(paveParts, sw, bend, mgLeg2U0 - 4.2, mgLeg2U0 + 0.25, kotelPlazaY - 0.05, mg.apronTopY, mgLandC0 - 0.6, mgLandC1 + 0.6, [3.6, 3.6]);
    for (const [pc0, pc1] of [[mgLandC0 - 0.15, mgLandC0 + 0.55], [mgLandC1 - 0.55, mgLandC1 + 0.15]] as const) {
      addSegmentBox(approachStoneParts, sw, bend, mgLeg2U0 - 0.45, mgLeg2U0 + 0.25, kotelPlazaY, kotelPlazaY + 1.05, pc0, pc1, HERODIAN_TILE);
    }
  }

  // Western Stone Master Course (13.55 × 3.30 m + 2.00 / 12.12 / 8.00 m flanking blocks along bend -> nw)
  {
    const courseY1 = LEVEL.westernStoneTop;
    const courseY0 = courseY1 - 3.30;
    const margin = 0.14;
    const seam = 0.05;
    const blocks: readonly (readonly [number, number])[] = [
      [12.0, 2.00], // South flanking block
      [14.0, 13.55], // The Western Stone (master block)
      [27.55, 12.12], // North flanking block #1
      [39.67, 8.00], // North flanking block #2
    ];
    addSegmentBox(stoneParts, bend, nw, uWilsonUp + 11.6, uWilsonUp + 48.0, courseY0 - 12.0, courseY0, -0.30, 0.05, HERODIAN_TILE);
    for (const [startM, lenM] of blocks) {
      const u0 = uWilsonUp + startM + seam * 0.5;
      const u1 = uWilsonUp + startM + lenM - seam * 0.5;
      // Marginal draft frame + proud bossed Herodian ashlar relief (-c = WEST)
      addSegmentBox(stoneParts, bend, nw, u0, u1, courseY0, courseY1, -0.24, 0.05, HERODIAN_TILE);
      addMonolith(approachStoneParts, bend, nw, u0 + margin, u1 - margin, courseY0 + margin, courseY1 - margin, -0.48, -0.22, startM === 14 ? 4 : startM > 30 ? 2 : 6);
    }
  }

  // Warren's Gate (46.0 m N of Wilson along bend -> nw), seated cleanly above the Master Course
  {
    const uWarren = uWilsonUp + 46.0;
    const wgHW = 3.0;
    const wgSill = LEVEL.warrenSill;
    const wgOpenH = WESTERN_GATE_OPENING.warren;
    const wgLintelHW = 3.7;
    const wgLintelH = 1.6;
    addSegmentBox(stoneParts, bend, nw, uWarren - wgLintelHW, uWarren + wgLintelHW, wgSill - 3.4, wgSill, -0.42, 0.05, HERODIAN_TILE);
    // Recessed blocked stone arch outline
    addSegmentBox(approachStoneParts, bend, nw, uWarren - wgHW, uWarren + wgHW, wgSill, wgSill + wgOpenH, -0.18, 0.05, BLOCKING_TILE);
    for (const s of [-1, 1] as const) {
      const j0 = s < 0 ? uWarren - wgHW - 0.85 : uWarren + wgHW;
      const j1 = s < 0 ? uWarren - wgHW : uWarren + wgHW + 0.85;
      addSegmentBox(stoneParts, bend, nw, j0, j1, wgSill, wgSill + wgOpenH, -0.58, 0.05, HERODIAN_TILE);
    }
    // Monumental 7.4 × 1.6 m monolithic lintel + cornice lip
    addSegmentBox(stoneParts, bend, nw, uWarren - wgLintelHW, uWarren + wgLintelHW, wgSill + wgOpenH, wgSill + wgOpenH + wgLintelH, -0.68, 0.05, HERODIAN_TILE);
    addSegmentBox(stoneParts, bend, nw, uWarren - wgLintelHW - 0.16, uWarren + wgLintelHW + 0.16, wgSill + wgOpenH + wgLintelH, wgSill + wgOpenH + wgLintelH + 0.24, -0.76, 0.05, HERODIAN_TILE);
  }

  // All 5 Northern Western Wall Gate Portals (Ablution, Cotton Merchants', Iron, Inspector's, Ghawanima) along bend -> nw
  // Each receives a grounded Old City arched bridge landing & stepped viaduct descending westward (-c) to terrainHeightAt.
  const upYawN = segmentBearing(bend, nw);
  const upCosN = Math.cos(upYawN), upSinN = Math.sin(upYawN);
  const sampleUpTerrain = (u: number, c: number): number =>
    terrainHeightAt(bend[0] + u * upCosN + c * upSinN, bend[1] - u * upSinN + c * upCosN);
  const addWesternGateViaduct = (uGate: number, hw: number): void => {
    const deckHW = hw + 0.9;
    const landC = -6.5;
    const endC = -44.5;
    const endGroundY = sampleUpTerrain(uGate, endC);
    const footY = endGroundY + 0.14;
    const deckThick = 1.1;
    // Level paved entry landing outside gate portal (c = -6.5..-0.55), carried clear of Warren's Gate/Western Stone.
    addSegmentBox(approachStoneParts, bend, nw, uGate - deckHW - 0.48, uGate + deckHW + 0.48, ESPLANADE_Y - deckThick, ESPLANADE_Y - 0.04, landC, -0.5, HERODIAN_TILE);
    addSegmentBox(paveParts, bend, nw, uGate - deckHW, uGate + deckHW, ESPLANADE_Y - 0.04, ESPLANADE_Y + 0.04, landC, -0.5, [3.6, 3.6]);
    for (const s of [-1, 1] as const) {
      const pu0 = s < 0 ? uGate - deckHW - 0.48 : uGate + deckHW;
      const pu1 = s < 0 ? uGate - deckHW : uGate + deckHW + 0.48;
      addSegmentBox(approachStoneParts, bend, nw, pu0, pu1, ESPLANADE_Y, ESPLANADE_Y + 1.05, landC, -0.45, HERODIAN_TILE);
      addSegmentBox(paveParts, bend, nw, pu0 - 0.08, pu1 + 0.08, ESPLANADE_Y + 1.05, ESPLANADE_Y + 1.21, landC - 0.06, -0.42, [3.2, 3.2]);
    }
    // Grounded outer landing pier at c = -7.2..-5.6 (leaving c = -5.6..0 arched open north-south).
    const p1G = sampleUpTerrain(uGate, -6.4);
    addSegmentBox(approachStoneParts, bend, nw, uGate - deckHW - 0.48, uGate + deckHW + 0.48, p1G - 3.5, ESPLANADE_Y - deckThick, -7.2, -5.6, HERODIAN_TILE);
    // Terrain-adaptive viaduct descending westward (-c) to meet the natural Old City hillside without burying steps.
    const totalRun = landC - endC; // +38.0 m
    const totalDrop = ESPLANADE_Y - footY;
    const isCauseway = totalDrop < 1.2;
    const steps = isCauseway ? 8 : Math.max(8, Math.min(24, Math.round(totalDrop * 1.8)));
    const stepLen = totalRun / steps;
    const landingIdxs = isCauseway
      ? new Set<number>()
      : steps >= 16
        ? new Set([Math.floor(steps / 3), Math.floor((steps * 2) / 3)])
        : steps >= 10
          ? new Set([Math.floor(steps / 2)])
          : new Set<number>();
    const effTotal = Math.max(1, steps - landingIdxs.size);
    const pierIdxs = new Set([Math.round(steps * 0.25), Math.round(steps * 0.5), Math.round(steps * 0.75)]);
    let effIdx = 0;
    for (let i = 0; i < steps; i++) {
      const cEast = landC - i * stepLen;
      const cWest = landC - (i + 1) * stepLen;
      const cMid = (cEast + cWest) * 0.5;
      const localG = Math.max(sampleUpTerrain(uGate, cEast), sampleUpTerrain(uGate, cMid), sampleUpTerrain(uGate, cWest));
      const baseSy = isCauseway
        ? ESPLANADE_Y - (i / Math.max(1, steps - 1)) * Math.max(0, totalDrop)
        : ESPLANADE_Y - (effIdx / effTotal) * totalDrop;
      if (!landingIdxs.has(i)) effIdx++;
      const sy = Math.max(baseSy, localG + 0.15);
      const isPier = pierIdxs.has(i);
      const soffit = isPier || sy - 1.75 <= localG + 1.5 ? localG - 3.2 : sy - 1.65;
      const bodyTop = Math.max(soffit + 0.25, sy - 0.06);
      const cheekTop = Math.max(soffit + 0.3, sy + 1.05);
      addSegmentBox(approachStoneParts, bend, nw, uGate - deckHW, uGate + deckHW, soffit, bodyTop, cWest - 0.04, cEast + 0.04, HERODIAN_TILE);
      addSegmentBox(paveParts, bend, nw, uGate - deckHW + 0.03, uGate + deckHW - 0.03, bodyTop, bodyTop + 0.09, cWest - 0.04, cEast + 0.04, [3.6, 3.6]);
      // Stepped stone cheek parapets strictly following each tread slope (never flat-topped walls).
      for (const s of [-1, 1] as const) {
        const pu0 = s < 0 ? uGate - deckHW - 0.48 : uGate + deckHW;
        const pu1 = s < 0 ? uGate - deckHW : uGate + deckHW + 0.48;
        addSegmentBox(approachStoneParts, bend, nw, pu0, pu1, soffit, cheekTop, cWest - 0.04, cEast + 0.04, HERODIAN_TILE);
        addSegmentBox(paveParts, bend, nw, pu0 - 0.06, pu1 + 0.06, cheekTop, cheekTop + 0.14, cWest - 0.05, cEast + 0.05, [3.2, 3.2]);
      }
    }
    // Grounded paved western street entry apron meeting the hillside grade cleanly.
    const apronG = Math.max(sampleUpTerrain(uGate, endC), sampleUpTerrain(uGate, endC - 1.8), sampleUpTerrain(uGate, endC - 3.4));
    const apronY = Math.max(apronG + 0.15, Math.min(footY, apronG + 0.25));
    const apronBot = apronG - 3.0;
    const apronTop = Math.max(apronBot + 0.25, apronY - 0.05);
    addSegmentBox(approachStoneParts, bend, nw, uGate - deckHW - 0.55, uGate + deckHW + 0.55, apronBot, apronTop, endC - 3.4, endC + 0.1, HERODIAN_TILE);
    addSegmentBox(paveParts, bend, nw, uGate - deckHW - 0.35, uGate + deckHW + 0.35, apronTop, apronTop + 0.1, endC - 3.3, endC + 0.1, [3.6, 3.6]);
  };
  for (const [uGate, hw, springH, rise] of [
    [uAblution, 2.4, 2.2, 1.3],
    [uCotton, 2.8, 2.7, 1.55],
    [uIron, 2.4, 2.2, 1.3],
    [uInspector, 2.4, 2.2, 1.3],
    [uGhawanima, 2.4, 2.2, 1.3],
  ] as const) {
    const outerW = hw + 1.05;
    const topY = ESPLANADE_Y + springH + rise + 0.6;
    addSegmentExtrusion(stoneParts, bend, nw, vaultArchShape(hw, outerW, ESPLANADE_Y, ESPLANADE_Y + springH, rise, topY, 12), uGate, -0.55, 1.95, HERODIAN_TILE);
    addSegmentBox(stoneParts, bend, nw, uGate - outerW - 0.18, uGate + outerW + 0.18, topY, topY + 0.34, -0.68, 2.12, HERODIAN_TILE);
    // Deep recessed dark-cedar/bronze double-leaf arched gate doors & dressed reveals visible from BOTH west & east faces
    addBothSidedGateDoor(bend, nw, uGate, hw, ESPLANADE_Y, springH, rise);
    addWesternGateViaduct(uGate, hw);
  }

  // 5. Excavated Two-Tier Kotel Prayer Plaza along the Western Wall (OUTWARD WEST = -c, between Robinson's Arch and Wilson's Arch):
  //    Lower Prayer Plaza at y = -18.8 m (c = -30.5..-0.1 -> ~18.74 m real Kotel wall height to parapet coping, 100% above Tyropoeon terrain)
  //    + Broad 8-step terrace flight (c = -33.5..-30.5) rising 2.4 m to Upper Western Plaza Terrace at y = -16.4 m (c = -46.2..-33.5).
  //    All plaza parapets, Jewish Quarter stairs, and Kotel-to-Wilson stairs use clean dressed approach limestone (never retaining-wall stratigraphy).
  const kotelUpperY = walkLayout.kotelUpperY;
  // Lower Prayer Plaza slab & solid foundation down to bedrock
  addSegmentBox(approachStoneParts, sw, bend, uRobinson + 14, uWilson - 10, FOOTING_Y + 18, kotelPlazaY - 0.15, -30.5, -0.1, HERODIAN_TILE);
  addSegmentBox(paveParts, sw, bend, uRobinson + 14, uWilson - 10, kotelPlazaY - 0.15, kotelPlazaY, -30.5, -0.1, 3.6);
  // Broad 8-step ceremonial terrace connecting Upper Western Plaza (-16.4 m) down to Lower Prayer Plaza (-18.8 m)
  for (const step of walkLayout.terraceSteps) {
    addSegmentBox(approachStoneParts, sw, bend, step.u0, step.u1, FOOTING_Y + 18, step.topY - 0.12, step.c0, step.c1, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, step.u0, step.u1, step.topY - 0.12, step.topY, step.c0, step.c1, 3.6);
  }
  // Upper Western Plaza Terrace slab & deep foundation (c = -46.2..-33.5)
  addSegmentBox(approachStoneParts, sw, bend, uRobinson + 14, uWilson - 10, FOOTING_Y + 18, kotelUpperY - 0.15, -46.2, -33.5, HERODIAN_TILE);
  addSegmentBox(paveParts, sw, bend, uRobinson + 14, uWilson - 10, kotelUpperY - 0.15, kotelUpperY, -46.2, -33.5, 3.6);
  // West retaining parapet wall (strictly west of -46.2 -> zero coplanar overlap) split cleanly around Jewish Quarter stairways & cheeks
  const jqSoffit = FOOTING_Y + 18;
  let jqCursor = uRobinson + 14;
  for (const bay of walkLayout.jqBays) {
    const { s0, s1, jqTopY, jqWestC, landingC0, steps } = bay;
    if (s0 - 0.85 > jqCursor + 0.2) {
      addSegmentBox(approachStoneParts, sw, bend, jqCursor, s0 - 0.85, jqSoffit, kotelUpperY + 1.15, -47.4, -46.2);
    }
    // Broad dressed limestone stairway descending eastward from Jewish Quarter upper terrace into Upper Kotel Plaza (rooted into bedrock!)
    for (const st of steps) {
      addSegmentBox(approachStoneParts, sw, bend, s0, s1, jqSoffit, st.topY - 0.08, st.c0, st.c1, HERODIAN_TILE);
      addSegmentBox(paveParts, sw, bend, s0 + 0.05, s1 - 0.05, st.topY - 0.08, st.topY, st.c0, st.c1, 3.6);
      // Stepped stone cheek parapets following the tread slope, deeply grounded into bedrock
      for (const [cu0, cu1] of [[s0 - 0.85, s0], [s1, s1 + 0.85]] as const) {
        addSegmentBox(approachStoneParts, sw, bend, cu0, cu1, jqSoffit, st.topY + 1.15, st.c0, st.c1, HERODIAN_TILE);
      }
    }
    // Deeply grounded upper western Jewish Quarter landing apron (full-width flush paving matching WalkGround edge-to-edge)
    addSegmentBox(approachStoneParts, sw, bend, s0 - 0.85, s1 + 0.85, jqSoffit, jqTopY - 0.1, landingC0, jqWestC, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, bend, s0 - 0.85, s1 + 0.85, jqTopY - 0.1, jqTopY, landingC0, jqWestC, 3.6);
    jqCursor = s1 + 0.85;
  }
  if (uWilson - 10 > jqCursor + 0.2) {
    addSegmentBox(approachStoneParts, sw, bend, jqCursor, uWilson - 10, jqSoffit, kotelUpperY + 1.15, -47.4, -46.2);
  }
  // South retaining parapet with open Dung Gate / southern plaza entrance opening (c = -29.8..-21.0 directly onto Lower Prayer Plaza!)
  addSegmentBox(approachStoneParts, sw, bend, uRobinson + 14, uRobinson + 15.2, FOOTING_Y + 18, kotelUpperY + 1.15, -47.4, -30.8);
  addSegmentBox(approachStoneParts, sw, bend, uRobinson + 14, uRobinson + 15.2, kotelPlazaY, kotelPlazaY + 1.15, -20.0, -0.1);
  // Flanking dressed limestone Dung Gate plaza entry piers + paved southern approach apron (edge-to-edge, zero coplanar overlap)
  for (const [pc0, pc1] of [[-30.8, -29.8], [-21.0, -20.0]] as const) {
    addSegmentBox(approachStoneParts, sw, bend, uRobinson + 13.7, uRobinson + 15.5, kotelPlazaY, kotelPlazaY + 2.45, pc0, pc1, HERODIAN_TILE);
    addSegmentBox(approachStoneParts, sw, bend, uRobinson + 13.5, uRobinson + 15.7, kotelPlazaY + 2.45, kotelPlazaY + 2.75, pc0 - 0.18, pc1 + 0.18, HERODIAN_TILE);
  }
  addSegmentBox(approachStoneParts, sw, bend, uRobinson + 5.0, uRobinson + 14.0, FOOTING_Y + 18, kotelPlazaY - 0.15, -30.2, -20.6, HERODIAN_TILE);
  addSegmentBox(paveParts, sw, bend, uRobinson + 5.0, uRobinson + 14.0, kotelPlazaY - 0.15, kotelPlazaY, -30.0, -20.8, 3.6);
  // Broad ceremonial steps (54 discrete treads <= 0.32 m rise) connecting the deepened Kotel Prayer Plaza (-18.8 m) flush up to Wilson's Bridge landing (-1.68 m)
  const kw = walkLayout.kotelToWilson;
  const kotelTopU = kw.topU;
  for (const st of kw.steps) {
    // Carry the upper treads on a stepped slab so Wilson's Arch opens back onto
    // the plaza under the flight, with a clear exit west past the cheek.
    addSegmentBox(approachStoneParts, sw, bend, st.su0, st.su1, st.soffit, st.topY, kw.c0, kw.c1, HERODIAN_TILE);
    // Stepped west cheek parapet flanking the Kotel stairs
    addSegmentBox(approachStoneParts, sw, bend, st.su0, st.su1, st.soffit, st.topY + 1.15, kw.cheekC0, kw.cheekC1, HERODIAN_TILE);
  }

  // 6. Only the exposed Wilson’s Arch at the north end of today's plaza.
  markSource('wilsons_arch_excavations');
  const wSpec = walkLayout.wilson;
  const bridgeStartX = wSpec.bridgeStartX;
  const bridgeEndX = wSpec.bridgeEndX;
  const bridgeZ = wSpec.bridgeZ;
  const bridgeHalfW = wSpec.bridgeHalfW;
  const bridgeDeckY = wSpec.bridgeDeckY;
  // Join the slightly skewed stair head to the straight south edge of the deck.
  // A thin landing leaves the mouth of the vault open below the parapet gap.
  const westYaw = segmentBearing(sw, bend);
  const stairHead = (c: number): Point2 => [
    sw[0] + kotelTopU * Math.cos(westYaw) + c * Math.sin(westYaw),
    sw[1] - kotelTopU * Math.sin(westYaw) + c * Math.cos(westYaw),
  ];
  const deckSouth = bridgeZ + bridgeHalfW + 0.8;
  const landing: Point2[] = [stairHead(-14), stairHead(0), [wilson[0], deckSouth], [wilson[0] - 14, deckSouth]];
  approachStoneParts.push(extrudePolygonXZ(landing, bridgeDeckY - 1.3, bridgeDeckY - 0.12));
  paveParts.push(extrudePolygonXZ(landing, bridgeDeckY - 0.12, bridgeDeckY, [], FLAG_TILE));
  approachStoneParts.push(extrudePolygonXZ([
    stairHead(-14.85), stairHead(-14), [wilson[0] - 14, deckSouth], [wilson[0] - 14.85, deckSouth],
  ], bridgeDeckY - 1.3, bridgeDeckY + 1.15));

  // Carry the plaza floor north through the vault, between its two piers.
  const underpass: Point2[] = [
    stairHead(-20.5), stairHead(0), [wilson[0], bridgeZ - 6.9], [bridgeEndX, bridgeZ - 6.9],
  ];
  approachStoneParts.push(extrudePolygonXZ(underpass, FOOTING_Y + 18, kotelPlazaY - 0.15));
  paveParts.push(extrudePolygonXZ(underpass, kotelPlazaY - 0.15, kotelPlazaY, [], FLAG_TILE));

  // Road deck + parapets (with a clean 12.8 m opening on the south parapet where the Kotel stairs landing joins!)
  approachStoneParts.push(toNonIndexedBoxUV(
    new THREE.BoxGeometry(bridgeStartX - bridgeEndX, 1.3, bridgeHalfW * 2 + 1.6)
      .translate((bridgeStartX + bridgeEndX) * 0.5, bridgeDeckY - 0.65, bridgeZ),
    HERODIAN_TILE,
  ));
  const addBridgeParapet = (x0: number, x1: number, s: -1 | 1): void => {
    if (x1 - x0 <= 0.2) return;
    approachStoneParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(x1 - x0, 1.15, 0.75)
        .translate((x0 + x1) * 0.5, bridgeDeckY + 0.575, bridgeZ + s * (bridgeHalfW + 0.4)),
      HERODIAN_TILE,
    ));
  };
  addBridgeParapet(bridgeEndX, bridgeStartX, -1);
  addBridgeParapet(bridgeEndX, wilson[0] - 14.0, 1);
  addBridgeParapet(wilson[0] - 1.2, bridgeStartX, 1);
  // One round vault of the surveyed span. Its east pier keeps the two metres at the Western Wall, and ends at the east
  // end of the stair opening. The massive west pier carries the rest of the deck down to the terrace footing.
  const spanHalf = wSpec.spanHalf;
  const archX = wSpec.archX;
  const [westEdge, eastEdge] = [bridgeEndX - archX, bridgeStartX - archX];
  const wilsonSpring = LEVEL.wilsonCrown - spanHalf;
  const vault = new THREE.Shape().moveTo(westEdge, FOOTING_Y + 18).lineTo(-spanHalf, FOOTING_Y + 18);
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI * (1 - i / 32);
    vault.lineTo(Math.cos(a) * spanHalf, wilsonSpring + Math.sin(a) * spanHalf);
  }
  vault.lineTo(spanHalf, FOOTING_Y + 18).lineTo(eastEdge, FOOTING_Y + 18)
    .lineTo(eastEdge, bridgeDeckY - 1.3).lineTo(westEdge, bridgeDeckY - 1.3).closePath();
  addSegmentExtrusion(approachStoneParts, [bridgeEndX, bridgeZ], [bridgeStartX, bridgeZ],
    vault, -westEdge, -WILSON_ARCH.width / 2, WILSON_ARCH.width / 2);
  // Chain Gate (Shaar HaShalsheles) dressed stone portal framing the top of Wilson's Arch,
  // keeping the entire 10.4 m wide walkable opening completely unobstructed!
  // Segment runs south -> north so +c points EAST (+X), seating the portal at wilson[0]-0.5..wilson[0]+1.7.
  addSegmentExtrusion(approachStoneParts, [wilson[0] - 0.5, bridgeZ + 6.8], [wilson[0] - 0.5, bridgeZ - 6.8],
    vaultArchShape(5.2, 6.8, bridgeDeckY, bridgeDeckY + 3.8, 2.0, bridgeDeckY + 6.4, 14), 6.8, 0, 2.2, HERODIAN_TILE);
  approachStoneParts.push(toNonIndexedBoxUV(
    new THREE.BoxGeometry(2.55, 0.36, 14.0).translate(wilson[0] + 0.6, bridgeDeckY + 6.58, bridgeZ),
    HERODIAN_TILE,
  ));
  // Open-pinned dark-cedar double gate leaves inside Chain Gate's jambs so the portal reads from both sides while staying fully walkable.
  for (const s of [-1, 1] as const) {
    addColoredSegmentBox(doorParts, [wilson[0] - 0.5, bridgeZ + 6.8], [wilson[0] - 0.5, bridgeZ - 6.8],
      6.8 - s * 5.1 - 0.11, 6.8 - s * 5.1 + 0.11, bridgeDeckY + 0.05, bridgeDeckY + 3.85, 0.25, 1.95, 0x45301f);
    for (const f of [0.22, 0.55, 0.84]) {
      const sy = bridgeDeckY + 0.05 + 3.8 * f;
      addColoredSegmentBox(doorParts, [wilson[0] - 0.5, bridgeZ + 6.8], [wilson[0] - 0.5, bridgeZ - 6.8],
        6.8 - s * 5.1 - 0.14, 6.8 - s * 5.1 + 0.14, sy - 0.07, sy + 0.07, 0.3, 1.9, 0x2a2520);
    }
  }
  // Street of the Chain (Rechov HaShalsheles) western continuation: grounded stepped viaduct
  // descending west from bridgeEndX to meet the natural Jewish Quarter / Old City hillside (terrainHeightAt).
  {
    const { wLandEndX, wFinalX, wApronY, wApronG, chainSteps } = wSpec;
    const wHalf = bridgeHalfW + 0.8;
    const wDeckHalf = bridgeHalfW + 0.05;
    // Level western landing connecting flush to the end of Wilson's Bridge deck (exact [wLandEndX, bridgeEndX]).
    approachStoneParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(4.0, 1.3, wHalf * 2).translate((bridgeEndX + wLandEndX) * 0.5, bridgeDeckY - 0.65, bridgeZ),
      HERODIAN_TILE,
    ));
    paveParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(4.0, 0.08, wDeckHalf * 2).translate((bridgeEndX + wLandEndX) * 0.5, bridgeDeckY + 0.01, bridgeZ),
      [3.6, 3.6],
    ));
    for (const s of [-1, 1] as const) {
      approachStoneParts.push(toNonIndexedBoxUV(
        new THREE.BoxGeometry(4.0, 1.15, 0.75).translate((bridgeEndX + wLandEndX) * 0.5, bridgeDeckY + 0.575, bridgeZ + s * (bridgeHalfW + 0.4)),
        HERODIAN_TILE,
      ));
    }
    for (const st of chainSteps) {
      const xMid = (st.x0 + st.x1) * 0.5;
      const stepLen = st.x1 - st.x0;
      const hBody = Math.max(0.25, st.sy - 0.06 - st.soffit);
      approachStoneParts.push(toNonIndexedBoxUV(
        new THREE.BoxGeometry(stepLen, hBody, wDeckHalf * 2).translate(xMid, st.soffit + hBody * 0.5, bridgeZ),
        HERODIAN_TILE,
      ));
      paveParts.push(toNonIndexedBoxUV(
        new THREE.BoxGeometry(stepLen, 0.09, wDeckHalf * 2).translate(xMid, st.sy - 0.015, bridgeZ),
        [3.6, 3.6],
      ));
      // Stepped side cheek parapets strictly following each tread slope.
      const hCheek = Math.max(0.3, st.sy + 1.15 - st.soffit);
      for (const s of [-1, 1] as const) {
        const cz = bridgeZ + s * (bridgeHalfW + 0.4);
        approachStoneParts.push(toNonIndexedBoxUV(
          new THREE.BoxGeometry(stepLen, hCheek, 0.75).translate(xMid, st.soffit + hCheek * 0.5, cz),
          HERODIAN_TILE,
        ));
        paveParts.push(toNonIndexedBoxUV(
          new THREE.BoxGeometry(stepLen, 0.15, 0.89).translate(xMid, st.sy + 1.225, cz),
          [3.2, 3.2],
        ));
      }
    }
    // Grounded western Street of the Chain entry apron meeting the hillside grade cleanly (exact [wFinalX - 3.6, wFinalX]).
    const wApronH = Math.max(0.3, wApronY - 0.05 - (wApronG - 3.2));
    approachStoneParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(3.6, wApronH, wHalf * 2).translate(wFinalX - 1.8, wApronG - 3.2 + wApronH * 0.5, bridgeZ),
      HERODIAN_TILE,
    ));
    paveParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(3.6, 0.1, wHalf * 2 - 0.2).translate(wFinalX - 1.8, wApronY, bridgeZ),
      [3.6, 3.6],
    ));
  }

  // 7. Davidson Park, in the same wall frame and metres as presentDayMount.
  markSource('robinsons_arch_excavations');
  // u runs north from the springer, d west. The prayer terrace starts at u = 14.
  const stone = (u: number, d: number, y: number, width: number, depth: number, height: number) =>
    addSegmentBox(stoneParts, sw, bend, uRobinson + u - width / 2, uRobinson + u + width / 2,
      y, y + height, -d - depth / 2, -d + depth / 2);
  // Coursed voussoir springer blocks with recessed mortar joints & wall-junction bed course.
  for (let i = 0; i < 4; i++) {
    const projection = 1 + 1.5 * i;
    const courseY = LEVEL.robinsonSpring + i * 1.1;
    // Slight recessed bed strip at wall junction reads as grounded masonry contact shadow.
    stone(0, 0.14, courseY + 0.04, 15.26, 0.28, 0.14);
    const cols = 7;
    const blockW = 15.2 / cols;
    const stagger = (i % 2) * (blockW * 0.25);
    for (let c = 0; c < cols; c++) {
      const x0 = -7.6 + c * blockW + (c === 0 ? 0 : stagger * 0.15);
      const x1 = -7.6 + (c + 1) * blockW + (c === cols - 1 ? 0 : stagger * 0.15);
      const w = Math.max(0.4, x1 - x0 - 0.07);
      const cx = (x0 + x1) * 0.5;
      const pride = ((i + c) % 2 === 0 ? 0.05 : -0.02);
      stone(cx, (projection + pride) / 2, courseY + 0.02, w, projection + pride, 1.04);
    }
  }

  // Great Herodian Street. Broken paving between raised walks, on a stepped foundation.
  const grade = (u: number) => -30.4 + Math.sign(u) * Math.max(0, Math.floor((Math.abs(u) - 7) / 2)) * 0.28;
  for (let u = -19; u < 14; u++) {
    const y = grade(u);
    stone(u + 0.5, 7.55, y - 9, 1, 15.1, 8.73);
    for (let j = 0; j < 6; j++) {
      const dent = Math.abs(u) < 6 && j > 0 && j < 5 ? 0.09 * (1 + Math.sin(13 * u + j)) : 0;
      stone(u + 0.5, 3.8 + j * 1.5, y - 0.27, 0.976, 1.48, 0.27 - dent);
    }
    for (const d of [1.525, 13.575]) {
      stone(u + 0.5, d, y - 0.27, 1, 3.05, 0.46);
      stone(u + 0.5, d < 2 ? 2.9 : 12.2, y + 0.19, 0.98, 0.3, 0.13);
    }
  }
  const base = grade(0) + 0.19;
  stone(0, 19.1, base - 10, 15.2, 8, 10);
  stone(0, 22.5, base, 15.2, 1.2, 2.8);
  for (let i = -2; i <= 2; i++) stone(i * 3.55, 18.5, base, 1, 6.8, 2.1 + (i % 2) * 0.35);

  // 70 CE collapse. Taper alternate blocks into voussoirs before tumbling
  // them into the paving. The second layer rests across the central rows.
  const yaw = segmentBearing(sw, bend);
  for (let i = -4; i <= 4; i++) {
    const rows = 4 - Math.floor(Math.abs(i) * 0.75);
    for (let j = 0; j < rows; j++) {
      const seed = 17 * i + 31 * j;
      const h = 1.23 + 0.21 * Math.cos(seed);
      const block = new THREE.BoxGeometry(2.1 + 0.36 * Math.sin(seed), h, 1.65);
      if (j % 2 === 0) {
        const v = block.getAttribute('position');
        for (let k = 0; k < v.count; k++) if (v.getY(k) < 0) v.setX(k, v.getX(k) * 0.76);
        block.computeVertexNormals();
      }
      block.rotateX(0.32 * Math.cos(seed)).rotateZ(0.37 * Math.sin(seed)).rotateY(seed)
        .translate(2 * i + 0.28 * Math.cos(seed), grade(2 * i) + h / 2 - 0.19, -5 - j * 1.68 + 0.35 * Math.sin(seed));
      stoneParts.push(toNonIndexedBoxUV(block.rotateY(yaw).translate(robinson[0], 0, robinson[1]), 4.8));
    }
    if (rows >= 3) {
      const cap = new THREE.BoxGeometry(2.55, 1.34, 1.7).rotateZ(0.26 * Math.cos(i)).rotateY(i * 0.91)
        .translate(i * 2, base + 1.15, -6.8 + Math.sin(i)).rotateY(yaw).translate(robinson[0], 0, robinson[1]);
      stoneParts.push(toNonIndexedBoxUV(cap, 4.8));
    }
  }

  // Rock-cut mikva’os flanking the pier. Sink each bed below the low corner
  markSource('western_wall_mikvaos');
  // of the slope and keep the divided descent above the highest terrain.
  for (const u of [-13, 10.8]) {
    let bed = -Infinity, footing = Infinity;
    for (const x of [u - 3, u, u + 3]) for (const d of [16, 20, 24]) {
      const y = terrainHeightAt(robinson[0] + x * Math.cos(yaw) - d * Math.sin(yaw),
        robinson[1] - x * Math.sin(yaw) - d * Math.cos(yaw));
      bed = Math.max(bed, y + 1.32);
      footing = Math.min(footing, y - 2);
    }
    stone(u, 20, footing, 6, 8, bed - footing);
    for (const sign of [-1, 1]) {
      stone(u + sign * 2.5, 20, bed, 1, 8, 1.65);
      stone(u, 20 + sign * 3.5, bed, 4, 1, 1.65);
    }
    for (let i = 0; i < 7; i++) {
      const h = 1.53 - i * 0.2, d = 17.25 + i * 0.5;
      stone(u, d, bed, 4, 0.5, h);
      stone(u, d, bed + h, 0.19, 0.49, 0.16);
    }
  }

  // 8. Existing Double & Triple Sha'arei Chuldah + Monumental Southern Steps + Continuous Navigable Vaulted Tunnels!
  markSource('sheni_chuldah_gates');
  const addChuldahEntrance = (gate: Point2, bays: 2 | 3): void => {
    const u = proj(sw, se, gate);
    const baySpan = 4.4;
    const gateW = bays * baySpan;
    const halfClear = (bays - 1) * (baySpan * 0.5) + 1.55;
    const wallT = 1.15;
    const outerHalf = halfClear + wallT;

    // Open arched stone portal piers, lintels & cornices (zero opaque blocking slabs!)
    for (let b = 0; b < bays; b++) {
      const bu = u - gateW * 0.5 + (b + 0.5) * baySpan;
      // Flanking carved limestone jamb piers + stepped architrave lintel & cornice
      addSegmentBox(stoneParts, sw, se, bu - baySpan * 0.5, bu - 1.55, gateBotY, gateTopY + 0.2, -WALL_THICK, 0.72, HERODIAN_TILE);
      addSegmentBox(stoneParts, sw, se, bu + 1.55, bu + baySpan * 0.5, gateBotY, gateTopY + 0.2, -WALL_THICK, 0.72, HERODIAN_TILE);
      addSegmentBox(stoneParts, sw, se, bu - 2.0, bu + 2.0, gateTopY - 0.1, gateTopY + 1.05, -0.35, 0.85, HERODIAN_TILE);
      addSegmentBox(stoneParts, sw, se, bu - 2.15, bu + 2.15, gateTopY + 1.05, gateTopY + 1.55, -0.25, 1.08, HERODIAN_TILE);
    }
    // Flush stone threshold floor bridging Southern Steps landing cleanly through the open gate bays
    addSegmentBox(stoneParts, sw, se, u - halfClear - 0.3, u + halfClear + 0.3, gateBotY - 1.4, gateBotY - 0.06, -WALL_THICK - 0.1, 0.1, HERODIAN_TILE);
    addSegmentBox(paveParts, sw, se, u - halfClear - 0.2, u + halfClear + 0.2, gateBotY - 0.06, gateBotY + 0.02, -WALL_THICK - 0.1, 0.1, 3.6);

    // The paved landing before the gate bays and the Southern Steps, narrow and broad by turns, down into the Ophel plaza. The
    // walker stands on the same `southernSteps`, so no stone reaches out over a tread or past a parapet.
    const steps = southernSteps('existing', bays, terrainHeightAt);
    const { landing, start, treads, cheek } = steps;
    const half = steps.width * 0.5;
    for (const { d0, d1, y } of [{ d0: 0.1, d1: start, y: landing }, ...treads]) {
      const bottom = Math.max(FOOTING_Y, Math.min(steps.base(d0), steps.base(d1)));
      const paved = y === landing ? 0.1 : 0;
      addSegmentBox(stoneParts, sw, se, u - half, u + half, bottom, y - paved, d0, d1, HERODIAN_TILE);
      if (paved) addSegmentBox(paveParts, sw, se, u - half, u + half, y - paved, y, d0, d1, 3.6);
      if (d0 > steps.end - 1e-6) continue; // the parapets stop where the real flight ends
      for (const s of [-1, 1] as const) {
        const outer = s * (half + cheek!.wide);
        addSegmentBox(stoneParts, sw, se, u + Math.min(s * half, outer), u + Math.max(s * half, outer), bottom, y + cheek!.rise, d0, d1);
      }
    }

    const layout = huldahLayout(true, bays);
    const interior = buildHuldahInterior(layout, gate, southYaw, {
      material: own,
      mesh: (mesh) => {
        own(mesh.geometry.index ? mesh.geometry : indexExact(mesh.geometry));
        if (mesh instanceof THREE.InstancedMesh) own(mesh);
        tagSource(mesh, 'sheni_chuldah_gates');
      },
      flameParts: sconceParts,
    });
    group.add(interior);

    // Northern exit stairwell. A stone hood stands over its south end, and low balustrades flank the open stairs beyond it.
    const { shaft, exit } = layout;
    const hoodEnd = shaft - 9.2;
    const shaftFloorY = layout.profile(shaft);
    // Continuous subterranean shaft side walls beneath the open exit hole
    for (const s of [-1, 1] as const) {
      const px0 = s < 0 ? u - outerHalf : u + halfClear;
      const px1 = s < 0 ? u - halfClear : u + outerHalf;
      addSegmentBox(stoneParts, sw, se, px0, px1, shaftFloorY - 1.6, ESPLANADE_Y + 0.04, exit - 0.1, shaft + 0.1, HERODIAN_TILE);
      // Full-height hood flanks on the south end + low balustrades flanking the open stairs
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 2.9, hoodEnd, shaft + 0.1, HERODIAN_TILE);
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 1.05, exit - 0.2, hoodEnd, HERODIAN_TILE);
      // Stepped stone coping & apron curb trim (merged into paveParts — zero extra draw calls) so stairheads read crisply.
      addSegmentBox(paveParts, sw, se, px0 - 0.14, px1 + 0.14, ESPLANADE_Y + 1.05, ESPLANADE_Y + 1.24, exit - 0.36, hoodEnd + 0.04, 3.2);
      const curb0 = s < 0 ? px0 - 0.62 : px1;
      const curb1 = s < 0 ? px0 : px1 + 0.62;
      addSegmentBox(paveParts, sw, se, curb0, curb1, ESPLANADE_Y, ESPLANADE_Y + 0.16, exit - 0.6, shaft + 1.45, 3.2);
    }
    // Hollow barrel-vaulted exit hood, open northward onto the last stair flight.
    const spring = ESPLANADE_Y + 2.0;
    addSegmentExtrusion(stoneParts, sw, se, vaultArchShape(halfClear, outerHalf, ESPLANADE_Y, spring, 0.92, ESPLANADE_Y + 3.55), u, hoodEnd - 0.1, shaft, HERODIAN_TILE);
    addSegmentExtrusion(paveParts, sw, se, vaultRibShape(halfClear, spring, 0.92, 0.16), u, hoodEnd - 0.23, hoodEnd - 0.04, [4, 4]);
    // South gable back wall of hood strictly ABOVE the esplanade structural slab underside (ESPLANADE_Y - 1.2) — OPEN below into tunnel!
    addSegmentBox(stoneParts, sw, se, u - outerHalf, u + outerHalf, ESPLANADE_Y - 1.22, ESPLANADE_Y + 2.9, shaft - 0.15, shaft + 1.1, HERODIAN_TILE);
    // Coping cap & grounded south apron curb closing the hood silhouette against the esplanade paving.
    addSegmentBox(paveParts, sw, se, u - outerHalf - 0.18, u + outerHalf + 0.18, ESPLANADE_Y + 2.9, ESPLANADE_Y + 3.12, shaft - 0.25, shaft + 1.26, 3.2);
    addSegmentBox(paveParts, sw, se, u - outerHalf - 0.62, u + outerHalf + 0.62, ESPLANADE_Y, ESPLANADE_Y + 0.16, shaft + 1.1, shaft + 1.72, 3.2);
  };
  addChuldahEntrance(doubleGate, 2);
  addChuldahEntrance(tripleGate, 3);

  // 9. Golden Sacred Boundary Inlay Framing the 500 × 500 Amah Third Temple Square Inside Today's Platform
  const bandW = 1.1;
  const bandH = 0.08;
  const outerR = PLATFORM_HALF + 0.9;
  for (const s of [-1, 1] as const) {
    accentParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(outerR * 2 + bandW, bandH, bandW).translate(0, ESPLANADE_Y + 0.05, s * outerR),
      2,
    ));
    accentParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(bandW, bandH, outerR * 2 - bandW).translate(s * outerR, ESPLANADE_Y + 0.05, 0),
      2,
    ));
  }

  // 8b. Eastern Wall: the straight joint (32.2 m north of the SE corner along `se -> ne`) and, farther on, the bend (79.2 m).
  // On `se -> ne`, +c points EAST (outward toward the Kidron Valley); c = 0 is the exact outer wall face.
  // South-of-seam Herodian quoins & stretchers stay in `stoneParts` (Herodian drafted-margin shader + HERODIAN_TILE);
  // north-of-seam pre-Herodian rough-bossed courses live in `preHerodianParts` on a distinct non-Herodian material so
  // the archaeological Straight Joint Seam stays crisp and unmistakable.
  const preHerodianParts: THREE.BufferGeometry[] = [];
  markSource('eastern_wall_straight_joint');
  {
    const { joint: sjU, bend: bendU, bendOut } = EAST_WALL_SURVEY;
    const eastYawN = segmentBearing(se, ne);
    const sjX = se[0] + Math.cos(eastYawN) * sjU;
    const sjZ = se[1] - Math.sin(eastYawN) * sjU;
    const sjGroundY = terrainHeightAt(sjX, sjZ);
    const seamBot = Math.max(FOOTING_Y, sjGroundY - 2.2);
    const seamTop = ESPLANADE_Y - 1.25;
    // The joint starts on top of the stepped socle. Each block asks for the highest course under its own length.
    const socleTop = (u0: number, u1: number): number => {
      const [e0, e1] = [runE.len - Math.max(u0, u1), runE.len - Math.min(u0, u1)];
      return Math.max(seamBot, ...socle.get(runE)!.filter((step) => step.u1 > e0 && step.u0 < e1).map((step) => step.courses.at(-1)?.[0] ?? seamBot));
    };

    // Vertical drafted masonry seam chase, 0.36 m wide (flanked so it casts a crisp shadow without z-fighting).
    const seamHalfW = 0.18;
    const uSouth = sjU - seamHalfW; // Herodian extension south of the joint
    const uNorth = sjU + seamHalfW; // Older pre-Herodian wall north of the joint
    addSegmentBox(stoneParts, se, ne, uSouth, uNorth, socleTop(uSouth, uNorth), seamTop - 0.35, 0.03, 0.09, [2.4, 2.4]);

    // Continuous vertical seam cheek immediately south (Herodian drafted margin) stays in `stoneParts`.
    {
      const southFoot = socleTop(uSouth - 0.55, uSouth);
      if (seamTop - 0.25 > southFoot + 0.2) {
        addSegmentBox(stoneParts, se, ne, uSouth - 0.55, uSouth, southFoot, seamTop - 0.25, 0.04, 0.12, HERODIAN_TILE);
      }
    }

    // The older pre-Herodian wall runs straight from the joint to the bend, then turns slightly east over 11.5 m.
    // Built into `preHerodianParts` on its own non-Herodian material so the pre-Herodian vs. Herodian seam reads clearly.
    const turnLen = 11.5;
    const older: (readonly [number, number, number, number, number, number])[] = [];
    for (const [from, to] of [[uNorth, bendU], [bendU, bendU + turnLen]] as const) {
      const pieces = Math.round((to - from) / 5.8);
      for (let i = 0; i < pieces; i++) {
        older.push([mix(from, to, i / pieces), mix(from, to, (i + 1) / pieces), seamTop - 1.35, 0.04, 0.20, 5.6]);
      }
    }
    for (const [u0, u1, yTop, c0, c1, tile] of [
      ...older,
      // Continuous vertical seam cheek immediately north (pre-Herodian arris), inset behind proud course faces.
      [uNorth, uNorth + 0.52, seamTop - 0.25, 0.20, 0.28, 3.2],
    ] as const) {
      const foot = socleTop(u0, u1);
      if (yTop <= foot + 0.2) continue;
      addSegmentBox(preHerodianParts, se, ne, u0, u1, foot, yTop, c0, c1, [tile, tile]);
      if (u0 < bendU) continue;
      const at = preHerodianParts.at(-1)!.getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        const u = (at.getX(i) - se[0]) * Math.cos(eastYawN) - (at.getZ(i) - se[1]) * Math.sin(eastYawN);
        const out = bendOut * (u - bendU) / turnLen;
        at.setXYZ(i, at.getX(i) + Math.sin(eastYawN) * out, at.getY(i), at.getZ(i) + Math.cos(eastYawN) * out);
      }
    }

    // Alternating ashlar courses: smooth-margin Herodian quoins & monumental stretchers south of the seam
    // (aligned 1-to-1 with the Herodian shader course joints so no physical quoin cuts across a shader block!)
    // contrasted against independent projecting rough-bossed pre-Herodian stone headers north of the seam.
    const topCourseY = Math.min(seamTop - 1.2, seamBot + 28.0);
    const course = (
      target: THREE.BufferGeometry[],
      u0: number,
      u1: number,
      y0: number,
      y1: number,
      c0: number,
      c1: number,
      tile: number | readonly [number, number],
    ): void => {
      if (y0 > socleTop(u0, u1) - 0.02) addSegmentBox(target, se, ne, u0, u1, y0, y1, c0, c1, tile);
    };
    const herodQuoinEdges = herodianCourseEdges(seamBot, Math.min(topCourseY, TODAY_HERODIAN_TOP_Y + 0.01), TODAY_HERODIAN_TOP_Y);
    for (let ci = 0; ci + 1 < herodQuoinEdges.length; ci++) {
      const y = herodQuoinEdges[ci]!;
      const y1 = herodQuoinEdges[ci + 1]!;
      const isHeader = ci % 2 === 0;
      const quoinLen = isHeader ? 2.45 : 3.65;
      course(stoneParts, uSouth - 0.03 - quoinLen, uSouth - 0.03, y, y1, 0.04, isHeader ? 0.20 : 0.16, HERODIAN_TILE);
      const nextLen = isHeader ? 3.9 : 2.7;
      course(stoneParts, uSouth - 0.03 - quoinLen - nextLen - 0.05, uSouth - 0.03 - quoinLen - 0.05, y, y1, 0.04, isHeader ? 0.14 : 0.18, HERODIAN_TILE);
    }
    const courseH = 1.18;
    const courseGap = 0.06;
    let ci = 0;
    for (let y = seamBot; y + 0.55 < topCourseY; y += courseH, ci++) {
      const y1 = Math.min(y + courseH - courseGap, topCourseY);
      const isHeader = ci % 2 === 0;
      // North side: projecting pre-Herodian rough-bossed stone headers abutting (not interlocking with) the straight joint.
      const bossLen = isHeader ? 1.85 : 3.15;
      const bossOut = isHeader ? 0.48 : 0.40;
      course(preHerodianParts, uNorth + 0.03, uNorth + 0.03 + bossLen, y, y1, 0.20, bossOut, [3.6, 3.6]);
      if (y1 - y > 0.42) {
        course(preHerodianParts, uNorth + 0.19, uNorth + 0.03 + bossLen - 0.16, y + 0.14, y1 - 0.14, bossOut, bossOut + (isHeader ? 0.08 : 0.05), [2.8, 2.8]);
      }
      const northNextLen = isHeader ? 3.4 : 2.2;
      course(preHerodianParts, uNorth + 0.03 + bossLen + 0.06, uNorth + 0.03 + bossLen + 0.06 + northNextLen, y, y1, 0.20, isHeader ? 0.37 : 0.43, [3.8, 3.8]);
    }
  }

  // Finalize into clean merged draw calls (zero shadow-map overhead; crisp Herodian drafted-margin stone & pavement with baked contact AO).
  const aoFloors = [ESPLANADE_Y, kotelPlazaY, kotelUpperY, gateBotY, -0.02, -30.4];
  const stoneMerged = mergeWithSpans(stoneParts, stoneMarks, 'herodian_retaining_enclosure');
  const stoneGeo = own(stoneMerged.geometry);
  const stoneMat = own(addHerodianDraftedAshlar(
    cloneNoPointLights(materials.jerusalemLimestone, 'existing-platform-stone'),
    { herodianTopY: TODAY_HERODIAN_TOP_Y },
  ));
  stoneMat.vertexColors = bakePlatformContactAO(stoneGeo, aoFloors, 1.8, 0.72);
  /** Join faces that carry their own baked shade to a baked batch, still as one draw call. */
  const joinShaded = (baked: THREE.BufferGeometry, faces: ShadedFaces, spans: SourceSpan[], source: string): THREE.BufferGeometry => {
    spans.push({ end: spans[spans.length - 1]!.end + faces.faces, source });
    return own(mergeAndDispose([baked, faces.build()]));
  };

  const stoneMesh = new SpanMesh(joinShaded(stoneGeo, facing, stoneMerged.spans, 'herodian_retaining_enclosure'), stoneMat, stoneMerged.spans);
  stoneMesh.name = 'existing-herodian-walls';
  // Keep castShadow = false so HERODIAN_SHADOW_MIN.y stays at APPROACH_LEVEL (preserving crisp Azarah shadow texels);
  // removing 'existing-herodian-walls' from NON_CONTACT_NAMES + terrain-following footing AO ground the SE corner.
  stoneMesh.castShadow = false;
  stoneMesh.receiveShadow = true;
  tagSource(stoneMesh, 'herodian_retaining_enclosure');
  group.add(stoneMesh);

  if (approachStoneParts.length > 0) {
    const approachMerged = mergeWithSpans(approachStoneParts, approachMarks, 'herodian_retaining_enclosure');
    const approachGeo = own(approachMerged.geometry);
    const approachMat = own(cloneNoPointLights(materials.jerusalemLimestone, 'existing-approach-masonry'));
    approachMat.vertexColors = bakePlatformContactAO(approachGeo, aoFloors, 1.8, 0.74);
    const approachMesh = new SpanMesh(approachGeo, approachMat, approachMerged.spans);
    approachMesh.name = 'existing-approach-masonry';
    approachMesh.castShadow = false;
    approachMesh.receiveShadow = true;
    tagSource(approachMesh, 'herodian_retaining_enclosure');
    group.add(approachMesh);
  }

  if (preHerodianParts.length > 0) {
    const preGeo = own(mergeAndDispose(preHerodianParts));
    const preMat = own(cloneNoPointLights(materials.jerusalemLimestone, 'existing-preherodian-stone'));
    // Slightly weathered, rougher matte stone (linear Y ~0.82 >= 0.55) without Herodian drafted-margin overlay.
    preMat.color.setHex(0xf0e8d8);
    preMat.roughness = 0.90;
    preMat.vertexColors = bakePlatformContactAO(preGeo, aoFloors, 1.8, 0.72);
    const preMesh = new THREE.Mesh(preGeo, preMat);
    preMesh.name = 'existing-preherodian-east-wall';
    preMesh.castShadow = false;
    preMesh.receiveShadow = true;
    tagSource(preMesh, 'eastern_wall_straight_joint');
    group.add(preMesh);
  }

  // Lean ~140-tri shadow proxy for the 4 Herodian retaining walls & Robinson's Arch pier so the Kotel Plaza
  // and Southern Steps receive crisp sun shadows without sending drafted ashlar bosses into the shadow pass.
  {
    const shadowParts: THREE.BufferGeometry[] = [];
    const wallTopY = ESPLANADE_Y + 0.2;
    const baseY = -36;
    // The proxy stays behind the faces of the walls. In front of them it would shade the walls themselves near the viewer.
    const segs: readonly [Point2, Point2, number, number][] = [
      [nw, ne, 0.25, 2.5],
      [ne, se, 0.25, 2.5],
      [se, sw, 0.25, 2.5],
      [sw, bend, 0.25, 2.5],
      [bend, nw, 0.25, 2.5],
    ];
    for (const [p0, p1, c0, c1] of segs) {
      addSegmentBox(shadowParts, p0, p1, 0, pointDist(p0, p1), baseY, wallTopY, c0, c1, 20);
    }
    // Robinson's Arch springer & pier proxy on the southern West Wall (outward is -c)
    addSegmentBox(shadowParts, sw, bend, uRobinson - 8, uRobinson + 8, baseY, ESPLANADE_Y - 1.5, -16, 0, 20);
    const shGeo = own(mergeAndDispose(shadowParts));
    const shMat = own(new THREE.MeshBasicMaterial({ name: 'herodian-shadow-proxy', colorWrite: false, depthWrite: true }));
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.name = 'existing-herodian-walls: shadow';
    shMesh.castShadow = true;
    shMesh.receiveShadow = false;
    markShadowOnly(shMesh);
    group.add(shMesh);
  }

  const paveMerged = mergeWithSpans(paveParts, paveMarks, 'herodian_retaining_enclosure');
  const paveGeo = own(paveMerged.geometry);
  const paveMat = own(cloneNoPointLights(materials.courtyardPavement, 'existing-platform-pavement'));
  // Enrich plaza limestone contrast & joint legibility so Kotel Plaza & esplanade never wash out flat white.
  paveMat.color.multiplyScalar(0.76);
  paveMat.roughness = Math.max(paveMat.roughness, 0.94);
  if (paveMat.normalScale) paveMat.normalScale.set(1.2, 1.2);
  paveMat.vertexColors = bakePlatformContactAO(paveGeo, aoFloors, 1.1, 0.76);

  const paveMesh = new SpanMesh(joinShaded(paveGeo, court, paveMerged.spans, 'herodian_retaining_enclosure'), paveMat, paveMerged.spans);
  paveMesh.name = 'existing-herodian-esplanade';
  paveMesh.castShadow = false;
  paveMesh.receiveShadow = true;
  tagSource(paveMesh, 'herodian_retaining_enclosure');
  group.add(paveMesh);

  // Rock and fallen stone at the foot of the walls. It lies flush on the slope, so it throws no shadow of its own.
  const rockMat = own(bedrockMaterial(materials, 'existing-platform-bedrock'));
  const rockMesh = new THREE.Mesh(own(indexExact(collar.build())), rockMat);
  rockMesh.name = 'existing-herodian-bedrock';
  rockMesh.castShadow = false;
  rockMesh.receiveShadow = true;
  tagSource(rockMesh, 'herodian_retaining_enclosure');
  group.add(rockMesh);

  const accentMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-sacred-boundary',
    color: 0xd8a848,
    roughness: 0.35,
    metalness: 0.72,
    emissive: 0x3a2608,
    emissiveIntensity: 0.35,
  }));
  accentMat.defines = { ...accentMat.defines, TB_NO_POINT_LIGHTS: '' };

  const accentMesh = new THREE.Mesh(own(mergeAndDispose(accentParts)), accentMat);
  accentMesh.name = 'existing-sacred-500-boundary';
  accentMesh.castShadow = false;
  accentMesh.receiveShadow = false;
  tagSource(accentMesh, 'har_habayis');
  group.add(accentMesh);

  const doorMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-western-gate-doors',
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.18,
  }));
  doorMat.defines = { ...doorMat.defines, TB_NO_POINT_LIGHTS: '' };
  const doorMesh = new THREE.Mesh(own(mergeAndDispose(doorParts)), doorMat);
  doorMesh.name = 'existing-western-gate-doors';
  doorMesh.castShadow = false;
  doorMesh.receiveShadow = true;
  tagSource(doorMesh, 'herodian_retaining_enclosure');
  group.add(doorMesh);

  const sconceMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-chuldah-sconce-glow',
    color: 0xffd27a,
    emissive: 0xff7b14,
    emissiveIntensity: 2.35,
    roughness: 0.35,
    metalness: 0,
  }));
  sconceMat.defines = { ...sconceMat.defines, TB_NO_POINT_LIGHTS: '' };

  const sconceMesh = new THREE.Mesh(own(mergeAndDispose(sconceParts)), sconceMat);
  sconceMesh.name = 'existing-chuldah-sconces';
  sconceMesh.castShadow = false;
  sconceMesh.receiveShadow = false;
  tagSource(sconceMesh, 'herodian_retaining_enclosure');
  // Nest under the recognized Huldah interior group name so visibility.ts automatically culls these
  // subterranean sconces whenever the camera is above the deck/overview, and restores them near/inside the tunnels.
  const sconceGroup = new THREE.Group();
  sconceGroup.name = 'Huldah Double Gate interior';
  sconceGroup.add(sconceMesh);
  group.add(sconceGroup);

  group.visible = false;

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    dispose() {
      group.removeFromParent();
      for (const item of owned) item.dispose();
    },
  };
}

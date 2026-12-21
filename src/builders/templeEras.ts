/**
 * To-scale models of the Mishkan, Shiloh, Bayis Rishon and the two phases of Bayis Sheni, for the six-era comparison.
 *
 * Axes and units follow `data/dimensions.ts`: +X east, -Z north, +Y up, one amah is 0.48 m, and
 * Even HaShtiyah is at x = -124 in every era. Geometry is built in amos inside a group scaled by
 * AMAH, as in `buildSacredVessels`. Effects (fire, flames, incense) already work in metres, so
 * they sit beside that group at `p * AMAH`.
 *
 * Each era is built the first time it is shown. Until then the controller holds no meshes, and
 * the Third Beis HaMikdash is never touched.
 *
 * Vessels that did not change between the Temples (the Aron, the Menorah, the Shulchan…) and the
 * people are copies of those in the Third model. A copy has its own place, but shares the geometry,
 * the textures and the materials, so it needs no further memory on the GPU.
 *
 * Every mesh leads to its entry in `data/sources.ts`, see `Kit.about` and `engine/sourceTags.ts`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, ARON, KIYOR, MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, SHULCHAN, rampY } from '../data/dimensions';
import { ERA_LAYOUT, SECOND_TEMPLE_TREADS, SECOND_TEMPLE_TREADS_EVEN, SECOND_TEMPLE_TREADS_FOUR_FLIGHTS, SECOND_TEMPLE_TREADS_R_YEHUDAH } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import {
  HERODIAN_AMOS,
  HERODIAN_SURVEY,
  HERODIAN_WALLS_AMOS,
  HERODIAN_WORLD_METERS,
  lerpPoint,
  pointDist,
  segmentBearing,
  type Point2,
} from '../data/herodianMount';
import { getEraKohenGadolSpotAmos } from '../data/sequences';
import { DEFAULT_SHITTAH } from '../data/shittos';
import type { ShittahOptions } from '../data/shittos';
import { AMAH_TRAKSIN, GALLERY, ezrasNashimGallery, parochesEdgeAt } from '../cinematic/flythrough';
import type { GalleryPlan } from '../cinematic/flythrough';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { indexGeometry, simplifyGeometry } from '../engine/visibility';
import { disposeEraTextures, loadEraTextures, type EraPhotoTarget } from '../materials/photoTextures';
import { registerInteriorEnvMaterial } from './templeArchitecture';
import { addMacroVariation, applyBoxUV, disposeMaps } from '../materials/textures';
import { buildFirstTempleArchaeology } from './firstTempleArchaeology';
import { buildSecondTempleArchaeology } from './secondTempleArchaeology';
import { buildHuldahInterior, huldahLayout } from './huldahInteriors';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import {
  GLSL_NOISE,
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  createSunbeamGeometry,
  createVolumetricSunbeamMaterial,
  seededRandom,
} from '../materials/shaders';
import type { AnimatedEffect, AnimatedMaterial, AtmosphereState } from '../materials/shaders';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';
import { MEIL_HEMS, Sculpt, createKohenGadolFigure, place, spline, updateFigureBounds } from './kohanim';
import { buildLampstand, createWorkshop, setAltarFirewoodSpecies, setAltarHorns, setAltarMaarachos, setAltarWhitewashCadence, setAronZerCrown, setBeisHaMitbachayimGrid, setCheruvimFacing, setEvenHaMaalos, setGoldenAltarSprinkling, setGoralosMaterial, setKinnorStrings, setKiyorMuchni, setKiyorPedestalShape, setKiyorSpigots, setKodsheiAltarTop, setMagrefahForm, setMenorahEmergencyWood, setMenorahGoblets, setMenorahHeight, setNerMaaraviWicks, setNisuchSefalimMaterial, setParochesThickness, setSacredLiquidMeasures, setShulchanDimensions, setShulchanTubes, setTamidMenorahInterleave, setVesselTecheilesHue, setYomKippurMatzlifArc } from './sacredVessels';
import type { BranchPath } from './sacredVessels';
import { TRIBAL_DEGALIM_SPECS, createDegalimBannerAtlas, degelAtlasUV } from './mishkanDegalimAtlas';

export interface TempleErasController {
  /** Photos start with the first earlier era. Read after setEra(). */
  readonly ready: Promise<void>;
  group: THREE.Group;
  setEra: (era: TempleEraId) => void;
  getEra: () => TempleEraId;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  /** Follow the readings that concern every era: the branches of the Menorah and the hem of the Me'il. */
  applyShittah: (options: ShittahOptions) => void;
  /** While a guided sequence shows its own Kohen Gadol, the one who stands in the Heichal is hidden. */
  setSequenceActive: (active: boolean) => void;
  /**
   * Follow the stations that the Third model keeps dormant at this hour (`kohanimGroup.userData.dormantStations`):
   * the men copied into the earlier eras, and the Kohen Gadol of the era, stand only at the hour of their Avodah.
   */
  syncAvodahVisibility: () => void;
  setMishkanKerashim: (mode: 'rashi_uniform' | 'ramban_tapered') => void;
  setMishkanRoof: (mode: 'rashi_flat' | 'ibn_ezra_pitched') => void;
  setMishkanCourtyardMasach: (mode: 'baraisa_offset' | 'inline_rolled') => void;
  setMishkanDegalim: (mode: 'bamidbar_rabbah_emblems' | 'rashi_colors') => void;
  setRishonUlamHeight: (mode: 'melachim_30' | 'divrei_hayamim_120') => void;
  setRishonBroadWall: (on: boolean) => void;
  setSheniAzarahGates: (mode: 'middos_7' | 'abba_yosi_13') => void;
  /** World-space position of an active Kohen/Levi station in the current earlier era. */
  getStationWorldPos?: (stationId: string, out: THREE.Vector3) => boolean;
}

export interface TempleErasOptions {
  /** Faces and cloth of the Kohen Gadol. Without them the eras have no Kohen Gadol. */
  skinMaps?: PhotorealisticSkinMaps;
  /** The people of the Third Beis HaMikdash, see `buildKohanim`. Without them the eras stand empty. */
  kohanimGroup?: THREE.Group;
  /**
   * Takes the excavation exhibits. They stand on surveyed ground in world metres, so this group must not take the scale
   * of the amah as the rest of the Temple does. Without it they stay inside their era.
   */
  surveyRoot?: THREE.Object3D;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

type V3 = readonly [number, number, number];
type Profile = readonly (readonly [number, number])[];
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const signs = [-1, 1] as const;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const mid = (a: number, b: number): number => (a + b) / 2;

/** A matrix from position, Euler rotation and scale. */
function mx(p: V3, rot: V3 = [0, 0, 0], s: V3 = [1, 1, 1]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(...s),
  );
}

/** Matrix that stretches a unit cylinder (radius 1, height 1) from `a` to `b`. */
function link(a: V3, b: V3, r: number): THREE.Matrix4 {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return new THREE.Matrix4().compose(
    new THREE.Vector3(mid(a[0], b[0]), mid(a[1], b[1]), mid(a[2], b[2])),
    q,
    new THREE.Vector3(r, len, r),
  );
}

/** A hole or opening in a wall run, along the wall's axis, between heights y0 and y1. */
interface Hole { a: number; b: number; y0: number; y1: number }

/** Era-local surfaces that the shared library does not have. */
interface Mats {
  readonly shared: ReadonlySet<THREE.Material>;
  readonly ready: Promise<void>;
  readonly dispose: () => void;
  gold: THREE.Material;
  relief: THREE.Material;
  bronze: THREE.Material;
  silver: THREE.Material;
  cedar: THREE.Material;
  limestone: THREE.Material;
  whitewash: THREE.Material;
  redLine: THREE.Material;
  shish: THREE.Material;
  kachal: THREE.Material;
  marmora: THREE.Material;
  wave: THREE.Material;
  pave: THREE.Material;
  linen: THREE.Material;
  tapestry: THREE.Material;
  tapestryBack: THREE.Material;
  /** Embroidered four-color Masach (ma'aseh rokem, Shemos 26:36, 27:16 — without Keruvim). */
  masach: THREE.Material;
  stone: THREE.Material;
  granite: THREE.Material;
  earth: THREE.Material;
  /** For the ground of `land`, which brings its own colours. */
  sand: THREE.MeshStandardMaterial;
  cliff: THREE.MeshStandardMaterial;
  goat: THREE.Material;
  ram: THREE.Material;
  tachash: THREE.Material;
  fieldstone: THREE.Material;
  drystone: THREE.Material;
  /** Fields, which bring their own colours as `sand` does. */
  soil: THREE.Material;
  leaves: THREE.Material;
  /** Grass, which brings its own colours too. */
  grass: THREE.Material;
  bark: THREE.Material;
  tiles: THREE.Material;
  /** A carved ceiling of cedar, as in the stoas. */
  coffers: THREE.Material;
  /** The stone of the Soreg that warns. It has the size of its own face. */
  warning: THREE.Material;
  clay: THREE.Material;
  olive: THREE.Material;
  bread: THREE.Material;
  dark: THREE.Material;
  ash: THREE.Material;
  rope: THREE.Material;
  wool: THREE.Material;
  /** Separate dressed stones, with the joints modelled and not painted. */
  ashlar: THREE.Material;
  /** Plaster of lime on flat roofs. */
  lime: THREE.Material;
  flagstone: THREE.Material;
  /** The Yeri'os with their woven Cheruvim. Needs the UVs of `YERIAH`. */
  yerios: THREE.Material;
  /** Cast bronze with bands of Peka'im and lilies, for the work of Chiram and for the gate of Nikanor. Needs the UVs of `onRelief` or `reliefLathe`. */
  bronzeRelief: THREE.Material;
  nikanor: THREE.Material;
  /** "Burnished bronze", I Melachim 7:45, for what stands out on the work of Chiram, and the dark ground behind it. */
  brightBronze: THREE.Material;
  darkBronze: THREE.Material;
  /** A wall of hand-dressed Judean stone in courses of one amah. */
  judean: THREE.Material;
  /** The same stone for `Masonry`, where each block shows one stone of the photograph. */
  judeanBlock: THREE.Material;
  /** Judean stone, grey and stained by the weather, for those who built with what they found. */
  old: THREE.Material;
}

/** Materials for the rooms of the House. They mirror a golden room where the plain ones mirror the open sky. */
interface RoomMats { gold: THREE.Material; floor: THREE.Material; relief: THREE.Material; cedar: THREE.Material }
/** Tile sizes in metres, where they differ from that of the library. The relief has registers of 6 amos, as in the Third model. */
const ROOM_TILES = new WeakMap<THREE.Material, readonly [number, number]>();

/** Material library key for the carved gold relief frieze/panels. */
const ROOM_RELIEF_KEY: MaterialName = 'goldCheruvimRelief';
/** Find them in the Third model, which makes them. Without it the plain ones serve. */
function roomMats(m: Mats, roots: readonly THREE.Object3D[]): RoomMats {
  const found = new Set<THREE.MeshStandardMaterial>();
  for (const root of roots) root.traverse((o) => {
    if (isMesh(o)) for (const material of [o.material].flat()) if (material.name.endsWith(' (room)')) found.add(material as THREE.MeshStandardMaterial);
  });
  // The floor mirrors a little more than the mouldings, so it is the last of its name.
  const like = (source: THREE.Material): THREE.MeshStandardMaterial[] =>
    [...found].filter((x) => x.name === `${source.name} (room)`).sort((a, b) => a.envMapIntensity - b.envMapIntensity);
  const room: RoomMats = {
    gold: like(m.gold)[0] ?? m.gold, floor: like(m.gold).at(-1) ?? m.gold, relief: like(m.relief)[0] ?? m.relief,
    cedar: like(m.cedar)[0] ?? m.cedar,
  };
  ROOM_TILES.set(room.relief, [12 * AMAH, 12 * AMAH]);
  return room;
}

function eraSurface(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial(parameters);
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  return material;
}

const plain = (name: string, color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial =>
  eraSurface({ name, color, roughness, metalness });

/** A surface of the library in another colour. `name` sets it apart from the one that it comes from. */
function tinted(lib: MaterialLibrary, from: MaterialName, name: string, color: string, repeat: number): THREE.MeshStandardMaterial {
  const material = lib.tiled(from, repeat, repeat);
  material.name = name;
  material.color.set(color);
  return material;
}

/** Copy shader hook & cache key so cloned materials share compiled WebGL programs instead of multiplying them. */
function copyProgram<T extends THREE.MeshStandardMaterial>(dst: T, src: THREE.MeshStandardMaterial): T {
  dst.onBeforeCompile = src.onBeforeCompile;
  dst.customProgramCacheKey = src.customProgramCacheKey;
  return dst;
}

/** A copy that shares the maps of `from` until its photograph is there. The material of the library itself never changes. */
function stand<T extends THREE.MeshStandardMaterial>(from: T, name: string): T {
  const material = copyProgram(from.clone(), from);
  material.name = name;
  delete material.userData.tileMeters;
  return material;
}

/** The photograph of Judean stone has 10 courses of 5 stones. From the bottom, every second course is shifted by half a stone. */
const PHOTO_STONES = { across: 5, up: 10 } as const;

/** Each instance moves the photograph by its own `aStone`, so that it shows another stone. */
function pickStones(material: THREE.MeshStandardMaterial): void {
  const slots = [['USE_MAP', 'vMapUv'], ['USE_NORMALMAP', 'vNormalMapUv'], ['USE_AOMAP', 'vAoMapUv'], ['USE_ROUGHNESSMAP', 'vRoughnessMapUv'], ['USE_METALNESSMAP', 'vMetalnessMapUv']];
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aStone;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n${slots.map(([flag, uv]) => `#ifdef ${flag}\n${uv} += aStone;\n#endif`).join('\n')}`);
  };
  material.customProgramCacheKey = () => 'era-judean-block';
}

// ---------------------------------------------------------------------------
// Surfaces that the shared library does not have
// ---------------------------------------------------------------------------

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Makes a thing when it is first asked for, and keeps it. */
function once<T>(make: () => T): () => T {
  let made: T | undefined;
  return () => (made ??= make());
}

const wrap = (i: number, n: number): number => ((i % n) + n) % n;

/** Soft noise from 0 to 1 on a tile that repeats, with `across` by `up` cells. */
function tileNoise(seed: number, across: number, up = across): (u: number, v: number) => number {
  const rand = seededRandom(seed);
  const knots = Float32Array.from({ length: across * up }, () => rand());
  return (u, v) => {
    const x = u * across;
    const y = v * up;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const i0 = wrap(i, across);
    const i1 = wrap(i + 1, across);
    const j0 = wrap(j, up) * across;
    const j1 = wrap(j + 1, up) * across;
    const sx = fx * fx * (3 - 2 * fx);
    const low = knots[j0 + i0]! + (knots[j0 + i1]! - knots[j0 + i0]!) * sx;
    const high = knots[j1 + i0]! + (knots[j1 + i1]! - knots[j1 + i0]!) * sx;
    return low + (high - low) * fy * fy * (3 - 2 * fy);
  };
}

/** The same in octaves, each twice as fine and half as strong as the one before. */
function tileClouds(seed: number, cells: number, octaves = 4): (u: number, v: number) => number {
  const layers = range(octaves).map((k) => tileNoise(seed + 31 * k, cells << k));
  const sum = 2 - 2 ** (1 - octaves);
  return (u, v) => {
    let total = 0;
    for (let k = 0; k < octaves; k++) total += layers[k]!(u, v) / (1 << k);
    return total / sum;
  };
}

/** One of many uneven patches: how far its border and its middle are, in patches, and a number from 0 to 1 that is its own. */
interface Patch { edge: number; core: number; id: number }

/** Uneven patches on a tile that repeats, such as hides that are sewn together or field stones. With `bend`, their borders are not straight. */
function tilePatches(seed: number, across: number, up: number, loose: number, bend = 0): (u: number, v: number) => Patch {
  const rand = seededRandom(seed);
  const dots = Float32Array.from({ length: across * up * 3 }, (_, i) => (i % 3 === 2 ? rand() : 0.5 + (rand() - 0.5) * loose));
  const at = (i: number, j: number): number => (wrap(j, up) * across + wrap(i, across)) * 3;
  const [bendX, bendY] = [tileClouds(seed + 7, across * 2, 3), tileClouds(seed + 8, across * 2, 3)];
  const patch: Patch = { edge: 0, core: 0, id: 0 };
  return (u, v) => {
    const x = u * across + (bend ? (bendX(u, v) - 0.5) * bend : 0);
    const y = v * up + (bend ? (bendY(u, v) - 0.5) * bend : 0);
    let [bi, bj, bx, by, best] = [0, 0, 0, 0, Infinity];
    for (let j = Math.floor(y) - 1, j1 = j + 2; j <= j1; j++) for (let i = Math.floor(x) - 1, i1 = i + 2; i <= i1; i++) {
      const k = at(i, j);
      const dx = i + dots[k]! - x;
      const dy = j + dots[k + 1]! - y;
      const d = dx * dx + dy * dy;
      if (d < best) { best = d; bi = i; bj = j; bx = dx; by = dy; }
    }
    let edge = Infinity;
    for (let j = bj - 2; j <= bj + 2; j++) for (let i = bi - 2; i <= bi + 2; i++) {
      if (i === bi && j === bj) continue;
      const k = at(i, j);
      const dx = i + dots[k]! - x;
      const dy = j + dots[k + 1]! - y;
      const ex = dx - bx;
      const ey = dy - by;
      edge = Math.min(edge, ((bx + dx) * ex + (by + dy) * ey) / (2 * Math.sqrt(ex * ex + ey * ey)));
    }
    patch.edge = edge;
    patch.core = Math.sqrt(best);
    patch.id = dots[at(bi, bj) + 2]!;
    return patch;
  };
}

/** One point of a painted tile: its colour in sRGB from 0 to 1, its height in amos, and how much of it is there, for a tile with holes. */
interface Dab { r: number; g: number; b: number; h: number; a: number }

/** A surface on a tile of `tile` amos that repeats. `paint` fills in each of its points. */
function painted(name: string, tile: number, paint: (u: number, v: number, dab: Dab) => void, look: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const n = 512;
  const needNormal = look.normalMap !== null;
  const colours = new Uint8Array(n * n * 4).fill(255);
  const normals = needNormal ? new Uint8Array(n * n * 4).fill(255) : null;
  const heights = needNormal ? new Float32Array(n * n) : null;
  const dab: Dab = { r: 0, g: 0, b: 0, h: 0, a: 1 };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    paint((i + 0.5) / n, (j + 0.5) / n, dab);
    if (heights) heights[k] = dab.h;
    colours[k * 4] = clamp(dab.r, 0, 1) * 255;
    colours[k * 4 + 1] = clamp(dab.g, 0, 1) * 255;
    colours[k * 4 + 2] = clamp(dab.b, 0, 1) * 255;
    colours[k * 4 + 3] = dab.a * 255;
  }
  if (normals && heights) {
    const rise = n / (2 * tile);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const dx = (heights[j * n + wrap(i + 1, n)]! - heights[j * n + wrap(i - 1, n)]!) * rise;
      const dy = (heights[wrap(j + 1, n) * n + i]! - heights[wrap(j - 1, n) * n + i]!) * rise;
      const l = 127 / Math.hypot(dx, dy, 1);
      normals[k * 4] = 128 - dx * l;
      normals[k * 4 + 1] = 128 - dy * l;
      normals[k * 4 + 2] = 128 + l;
    }
  }
  const texture = (data: Uint8Array<ArrayBuffer>, colorSpace: THREE.ColorSpace): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.colorSpace = colorSpace;
    t.needsUpdate = true;
    return t;
  };
  const material = eraSurface({
    name,
    roughness: 0.96,
    map: texture(colours, THREE.SRGBColorSpace),
    ...(normals ? { normalMap: texture(normals, THREE.NoColorSpace) } : {}),
    ...look,
  });
  material.userData.tileMeters = [tile * AMAH, tile * AMAH];
  return material;
}

/** Cloth of goat hair, brown and grey as the goats are. A tile is two Yeri'os of 4 amos, sewn together along V. */
function goatHair(): THREE.MeshStandardMaterial {
  const [yarn, light, soft] = [tileNoise(11, 256, 5), tileNoise(12, 128, 9), tileClouds(13, 6)];
  // A Yeri'ah is sewn from strips as wide as a loom on the ground.
  const strips = [0.92, 1.08, 0.97, 1.12, 0.87, 1.02];
  return painted('era-goat-hair', YERIAH, (u, v, o) => {
    const seam = Math.abs(u * 2 - Math.round(u * 2)) * 4;
    const sewn = Math.max(0, 1 - seam / 0.1);
    const stitch = sewn > 0 && Math.sin(v * TAU * 30) > 0 ? sewn : 0;
    const rib = Math.sin(u * TAU * 112);
    const tone = strips[Math.floor(u * 6) % 6]! * (0.66 + 0.42 * yarn(u, v) + 0.34 * soft(u, v)) * (0.92 + 0.08 * rib) * (1 - 0.4 * sewn) + 0.3 * stitch;
    const grey = 0.5 * smoothstep(light(u, v), 0.72, 0.95);
    o.r = lerp(0.31, 0.5, grey) * tone;
    o.g = lerp(0.245, 0.45, grey) * tone;
    o.b = lerp(0.195, 0.39, grey) * tone;
    o.h = 0.004 * rib + 0.008 * yarn(u, v) + 0.03 * Math.sqrt(sewn) + 0.012 * stitch;
  }, { roughness: 0.98, side: THREE.DoubleSide });
}

/** Skins of rams, dyed red and sewn together. */
function ramSkins(): THREE.MeshStandardMaterial {
  const [hide, dye, grain] = [tilePatches(21, 5, 4, 0.6, 0.75), tileClouds(22, 5, 5), tileNoise(23, 170)];
  return painted('era-ram-skins', 8, (u, v, o) => {
    const { edge, id } = hide(u, v);
    const sewn = 1 - smoothstep(edge, 0.008, 0.035);
    const stitch = sewn > 0.2 && Math.sin((u + v) * TAU * 52) > 0.2 ? 0.3 : 0;
    const tone = (0.82 + 0.34 * id) * (0.7 + 0.6 * dye(u, v)) * (0.95 + 0.1 * grain(u, v)) * lerp(0.78, 1, smoothstep(edge, 0.03, 0.3)) * (1 - 0.45 * sewn);
    o.r = 0.66 * tone + stitch;
    o.g = 0.19 * tone + stitch * 0.75;
    o.b = 0.145 * tone + stitch * 0.5;
    o.h = 0.075 * smoothstep(edge, 0, 0.14) + 0.05 * dye(u, v) + 0.004 * grain(u, v);
  }, { roughness: 0.84, side: THREE.DoubleSide });
}

/** Skins of the Tachash, which had many colours and was proud of them (Shabbos 28a): russet at the rim of each hide, then gold, sea green and deep blue. */
function tachashSkins(): THREE.MeshStandardMaterial {
  const [hide, mottle, spot] = [tilePatches(31, 4, 3, 0.6, 0.8), tileClouds(32, 6, 5), tilePatches(33, 44, 44, 0.9)];
  const ramp = [[0.5, 0.24, 0.14], [0.74, 0.53, 0.22], [0.2, 0.47, 0.43], [0.16, 0.25, 0.47], [0.27, 0.17, 0.4]] as const;
  return painted('era-tachash-skins', 8, (u, v, o) => {
    const { edge, id } = hide(u, v);
    const m = mottle(u, v);
    const t = clamp(edge * 8.2 + (m - 0.5) * 5 + (id - 0.5) * 1.1, 0, 3.999);
    const [a, b] = [ramp[Math.floor(t)]!, ramp[Math.floor(t) + 1]!];
    const f = smoothstep(t - Math.floor(t), 0, 1);
    const sewn = 1 - smoothstep(edge, 0.006, 0.026);
    const dot = spot(u, v);
    const gleam = dot.id > 0.5 ? 0.4 * (1 - smoothstep(dot.core, 0.12, 0.34)) : 0;
    const tone = (0.72 + 0.4 * m) * (1 - 0.5 * sewn);
    o.r = lerp(lerp(a[0], b[0], f), 0.86, gleam) * tone;
    o.g = lerp(lerp(a[1], b[1], f), 0.72, gleam) * tone;
    o.b = lerp(lerp(a[2], b[2], f), 0.42, gleam) * tone;
    o.h = 0.08 * smoothstep(edge, 0, 0.12) + 0.05 * m;
  }, { roughness: 0.8, side: THREE.DoubleSide });
}

/** Sand of the wilderness, with ripples of the wind and a few pebbles. */
function desertSand(): THREE.MeshStandardMaterial {
  const [drift, grain, pebble] = [tileClouds(41, 3, 5), tileNoise(42, 256), tilePatches(43, 40, 40, 0.9)];
  const sand = painted('era-sand', 14, (u, v, o) => {
    const d = drift(u, v);
    const wave = Math.sin((v * 21 + u * 4 + drift(v + 0.31, u + 0.17) * 3.2) * TAU);
    const blown = smoothstep(d, 0.4, 0.6);
    const tone = 0.87 + 0.2 * d + 0.07 * (grain(u, v) - 0.5) + 0.035 * wave * blown;
    const { core, id } = pebble(u, v);
    const size = id > 0.93 ? 0.07 + ((id * 613) % 1) ** 3 * 0.26 : 0;
    const stone = size ? 1 - smoothstep(core, size * 0.75, size) : 0;
    o.r = lerp(0.83, 0.68, stone) * tone;
    o.g = lerp(0.69, 0.555, stone) * tone;
    o.b = lerp(0.5, 0.43, stone) * tone;
    o.h = 0.02 * (0.5 + 0.5 * wave) ** 1.5 * blown + 0.06 * d + (stone ? 0.12 * Math.sqrt(Math.max(0, size * size - core * core)) : 0);
  }, { vertexColors: true });
  addMacroVariation(sand, 0.2, 34);
  return sand;
}

/** Weathered rock for mountains that are seen from afar. It is pale, since the ground brings its colour. */
function cliffs(): THREE.MeshStandardMaterial {
  const [mass, cleft, grain] = [tileClouds(71, 5, 6), tileNoise(72, 9), tileClouds(73, 18, 4)];
  const ridge = (x: number): number => 1 - Math.abs(2 * x - 1);
  const cliff = painted('era-cliffs', 460, (u, v, o) => {
    const m = mass(u, v);
    const g = grain(u, v);
    const crack = ridge(cleft(u + m * 0.22, v + g * 0.12)) ** 6;
    const tone = 0.5 + 0.62 * m + 0.3 * (g - 0.5) - 0.17 * crack;
    o.r = tone;
    o.g = tone * 0.97;
    o.b = tone * 0.94;
    o.h = 34 * m + 12 * g - 9 * crack;
  }, { vertexColors: true, roughness: 1 });
  // Share sand's macro/horizon-fog shader path so the r = 1640 m desert-to-mountain seam vanishes.
  addMacroVariation(cliff, 0.18, 420);
  return cliff;
}

/** Beaten earth of the colour `tint`, with chips of limestone. It varies over many tiles and hardly within one, or the eye would find the pattern. */
function beatenEarth(name: string, [red, green, blue]: readonly [number, number, number], look: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const [soil, grain, chip] = [tileClouds(51, 11, 4), tileNoise(52, 200), tilePatches(53, 46, 46, 0.9)];
  const earth = painted(name, 10, (u, v, o) => {
    const d = soil(u, v);
    const { core, id } = chip(u, v);
    const size = id > 0.85 ? 0.06 + ((id * 613) % 1) ** 2 * 0.22 : 0;
    const stone = size ? 0.8 * (1 - smoothstep(core, size * 0.7, size)) : 0;
    const tone = 0.95 + 0.14 * (d - 0.5) + 0.14 * (grain(u, v) - 0.5);
    o.r = lerp(red, 0.84, stone) * tone;
    o.g = lerp(green, 0.78, stone) * tone;
    o.b = lerp(blue, 0.66, stone) * tone;
    o.h = 0.03 * d + 0.012 * grain(u, v) + 0.035 * stone;
  }, look);
  addMacroVariation(earth, 0.3, 37);
  return earth;
}

/** A floor of flat field stones, fitted together as they came, with earth in the joints. */
function fieldStones(): THREE.MeshStandardMaterial {
  const [stone, wear, grain] = [tilePatches(61, 10, 10, 0.86, 0.35), tileClouds(62, 6, 5), tileNoise(63, 190)];
  const floor = painted('era-field-stones', 12, (u, v, o) => {
    const { edge, id } = stone(u, v);
    const d = wear(u, v);
    const face = smoothstep(edge, 0.016, 0.06);
    const grey = (id * 7.31) % 1;
    const tone = lerp(0.74 + 0.2 * d, (0.82 + 0.24 * id) * (0.8 + 0.4 * d), face) * (0.96 + 0.08 * grain(u, v));
    o.r = lerp(0.64, lerp(0.86, 0.79, grey), face) * tone;
    o.g = lerp(0.54, lerp(0.77, 0.73, grey), face) * tone;
    o.b = lerp(0.4, lerp(0.6, 0.62, grey), face) * tone;
    o.h = 0.06 * smoothstep(edge, 0.01, 0.13) + (0.05 * d + 0.03 * (id - 0.5)) * face;
  }, { roughness: 0.9 });
  addMacroVariation(floor, 0.1, 17);
  return floor;
}

/** A wall of field stones without mortar. Most of them lie flat, and the gaps are dark. */
function dryStones(): THREE.MeshStandardMaterial {
  const [stone, wear, grain] = [tilePatches(101, 10, 17, 0.62, 0.35), tileClouds(102, 6, 5), tileNoise(103, 190)];
  const wall = painted('era-dry-stones', 12, (u, v, o) => {
    const { edge, id } = stone(u, v);
    const d = wear(u, v);
    const face = smoothstep(edge, 0.01, 0.1);
    const grey = (id * 7.31) % 1;
    const tone = lerp(0.6 + 0.2 * d, (0.72 + 0.34 * id) * (0.78 + 0.42 * d), face) * (0.95 + 0.1 * grain(u, v));
    o.r = lerp(0.52, lerp(0.8, 0.7, grey), face) * tone;
    o.g = lerp(0.44, lerp(0.71, 0.67, grey), face) * tone;
    o.b = lerp(0.33, lerp(0.55, 0.59, grey), face) * tone;
    o.h = 0.2 * Math.sqrt(smoothstep(edge, 0, 0.3)) + 0.05 * d + 0.06 * id * face;
  }, { roughness: 0.95 });
  addMacroVariation(wall, 0.12, 23);
  return wall;
}

/**
 * The long leaves of an olive, in pairs, green above and silver below. The tile has 2 × 2 pictures: three sprays that are cut
 * out, with their foot in the middle of the lower edge, and close leaves for what lies behind them. `leafage` shows them.
 */
function oliveLeaves(): THREE.MeshStandardMaterial {
  const n = 512;
  const side = n / 2;
  const rand = seededRandom(81);
  const mass = tileClouds(82, 7, 4);
  const [lit, silver, cover] = [new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n)];
  /** One leaf of the picture (px, py), in points, from (x, y) along `a`. Those that come later lie on top. */
  const leaf = (px: number, py: number, x: number, y: number, a: number, long: number, wide: number, light: number): void => {
    const [c, s, shade, back] = [Math.cos(a), Math.sin(a), light * (0.6 + 0.4 * rand()), rand() < 0.24 ? 1 : 0];
    const [cx, cy, room] = [x + (c * long) / 2, y + (s * long) / 2, long / 2 + 2];
    for (let j = Math.floor(cy - room); j <= cy + room; j++) for (let i = Math.floor(cx - room); i <= cx + room; i++) {
      const [along, across] = [((i - x) * c + (j - y) * s) / long, Math.abs((j - y) * c - (i - x) * s)];
      if (along < 0 || along > 1) continue;
      const half = wide * Math.sin(Math.PI * along ** 0.8) ** 0.8;
      const on = clamp(half - across + 0.5, 0, 1);
      // The close leaves go on at the other edge of their picture. A spray has nothing near the edge.
      const k = (py * side + wrap(j, side)) * n + px * side + wrap(i, side);
      if (on <= 0) continue;
      lit[k] = lerp(lit[k]!, shade * (1 - 0.3 * Math.min(1, across / Math.max(half, 0.01))) + (across < 0.5 ? 0.12 : 0), on);
      silver[k] = lerp(silver[k]!, back, on);
      cover[k] = Math.max(cover[k]!, on);
    }
  };
  const pair = (px: number, py: number, x: number, y: number, a: number, long: number, light: number): void => {
    for (const turn of signs) leaf(px, py, x, y, a + turn * (0.5 + rand() * 0.45), long * (0.85 + rand() * 0.3), 2.3 + rand() * 1.1, light);
  };
  for (let t = 0; t < 250; t++) {
    let [x, y, a] = [rand() * side, rand() * side, rand() * TAU];
    for (let k = 0; k < 7; k++) {
      pair(1, 1, x, y, a, 20, 0.5 + (0.5 * t) / 250);
      a += (rand() - 0.5) * 0.3;
      x += Math.cos(a) * 8;
      y += Math.sin(a) * 8;
    }
  }
  /** How far a spray may go to each side at this height: `leafage` cuts it as a kite. */
  const within = (x: number, y: number): boolean => Math.abs(x / side - 0.5) < 0.5 * Math.min(y / side / 0.45, (1 - y / side) / 0.55) - 0.045;
  for (const [px, py] of [[0, 0], [1, 0], [0, 1]] as const) {
    const twig = (x0: number, y0: number, a0: number, light: number): void => {
      let [x, y, a] = [x0, y0, a0];
      const bend = (rand() - 0.5) * 0.06;
      for (let k = 0; k < 30; k++) {
        a += bend;
        const [nx, ny] = [x + Math.cos(a) * 8, y + Math.sin(a) * 8];
        if (!within(nx, ny)) break;
        [x, y] = [nx, ny];
        pair(px, py, x, y, a, 18, light);
      }
      leaf(px, py, x, y, a, 15, 2.6, light);
    };
    for (let k = 0; k < 11; k++) {
      const up = 0.07 + 0.068 * k + rand() * 0.02;
      twig(side / 2, up * side, Math.PI / 2 + (k % 2 ? 1 : -1) * (0.5 + rand() * 0.45), 0.62 + 0.3 * rand());
    }
    twig(side / 2, 0.06 * side, Math.PI / 2, 1);
  }
  const leaves = painted('era-olive-leaves', 4, (u, v, o) => {
    const k = Math.floor(v * n) * n + Math.floor(u * n);
    const close = u > 0.5 && v > 0.5;
    const on = cover[k]!;
    const tone = lerp(close ? 0.12 : 0.6, lit[k]! * (0.74 + 0.52 * mass(u, v)), on);
    const under = silver[k]! * on;
    o.r = lerp(0.15, lerp(0.72, 0.87, under), tone);
    o.g = lerp(0.17, lerp(0.77, 0.89, under), tone);
    o.b = lerp(0.1, lerp(0.51, 0.77, under), tone);
    o.a = close ? 1 : on;
  }, { roughness: 0.85, normalMap: null, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true });
  leaves.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      // Both sides of a spray take the light as the crown does at that place.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      // The small pictures for the distance mix leaves with gaps, and would lose the leaves.
      .replace('#include <alphatest_fragment>', /* glsl */ `
        vec2 eraTexel = vMapUv * vec2(textureSize(map, 0));
        vec2 eraStep = vec2(dot(dFdx(eraTexel), dFdx(eraTexel)), dot(dFdy(eraTexel), dFdy(eraTexel)));
        diffuseColor.a *= 1.0 + 0.25 * max(0.0, 0.5 * log2(max(max(eraStep.x, eraStep.y), 1.0)));
        #include <alphatest_fragment>`);
  };
  leaves.customProgramCacheKey = () => 'era-olive-leaves';
  return leaves;
}

/** A roof of fired clay: flat tiles that overlap down the slope, which is V, and round ones over the joints between them. */
function roofTiles(): THREE.MeshStandardMaterial {
  const [kiln, stain, grain] = [tileNoise(111, 14, 10), tileClouds(112, 5, 5), tileNoise(113, 180)];
  const roof = painted('era-roof-tiles', 7, (u, v, o) => {
    const x = u * 7;
    const across = Math.abs(x - Math.round(x));
    const cover = across < 0.18;
    const y = v * 5 + (cover ? 0.5 : 0);
    const down = y - Math.floor(y);
    const lap = smoothstep(down, 0, 0.1);
    const id = kiln((Math.round(x * 2) + 0.01) / 14, (wrap(Math.floor(y), 5) * 2 + (cover ? 1.01 : 0.01)) / 10);
    const tone = (0.88 + 0.2 * id) * (0.8 + 0.4 * stain(u, v)) * lerp(0.78, 1, lap) * (cover ? 1.04 : lerp(0.84, 1, smoothstep(across, 0.18, 0.28))) * (0.95 + 0.1 * grain(u, v));
    o.r = 0.9 * tone;
    o.g = lerp(0.665, 0.73, id) * tone;
    o.b = lerp(0.52, 0.61, id) * tone;
    o.h = 0.05 * down + (cover ? 0.11 * Math.sqrt(1 - (across / 0.18) ** 2) : 0);
  }, { roughness: 0.9, normalScale: new THREE.Vector2(0.6, 0.6) });
  addMacroVariation(roof, 0.16, 19);
  return roof;
}

/** Plaster of lime on a flat roof, with stains of rain and a few hairline cracks. */
function limePlaster(): THREE.MeshStandardMaterial {
  const [stain, wash, grain, crack] = [tileClouds(141, 4, 5), tileClouds(142, 9, 4), tileNoise(143, 200), tilePatches(144, 5, 5, 0.9)];
  const plaster = painted('era-lime-plaster', 16, (u, v, o) => {
    const [d, f] = [stain(u, v), wash(u, v)];
    const line = 0.16 * (1 - smoothstep(crack(u, v).edge, 0.002, 0.009)) * smoothstep(f, 0.45, 0.6);
    const tone = (0.86 + 0.2 * d + 0.08 * (f - 0.5)) * (0.975 + 0.05 * grain(u, v)) * (1 - line);
    o.r = 0.9 * tone;
    o.g = 0.855 * tone;
    o.b = 0.765 * tone;
    o.h = 0.02 * d + 0.012 * f + 0.003 * grain(u, v) - 0.04 * line;
  }, { roughness: 0.95 });
  addMacroVariation(plaster, 0.14, 21);
  return plaster;
}

/** A ceiling of cedar with sunk panels, a flower and a star in turn, and some gold. A tile has two by two panels. */
function coffers(): THREE.MeshStandardMaterial {
  const [fibre, age] = [tileNoise(121, 10, 150), tileClouds(122, 4, 4)];
  return painted('era-cedar-coffers', 4.5, (u, v, o) => {
    const [x, y] = [u * 2, v * 2];
    const [cx, cy] = [x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5];
    const out = Math.max(Math.abs(cx), Math.abs(cy));
    const rise = smoothstep(out, 0.265, 0.285) + smoothstep(out, 0.325, 0.345) + 1.4 * smoothstep(out, 0.395, 0.415);
    const [q, a] = [Math.hypot(cx, cy), Math.atan2(cy, cx)];
    const star = (Math.floor(x) + Math.floor(y)) % 2 === 1;
    const petal = star ? 0.19 * (0.72 + 0.28 * Math.cos(a * 8)) : 0.2 * (0.62 + 0.38 * Math.abs(Math.cos(a * 3)));
    const flower = smoothstep(q, petal, petal - 0.025);
    const gilt = Math.max(flower * 0.85, smoothstep(Math.abs(out - 0.305), 0.016, 0.008), smoothstep(q, 0.05, 0.04));
    // The panels are darker than the frames round them, and there is soot in the corners.
    const corner = smoothstep(Math.abs(out - 0.4), 0.05, 0.005) + smoothstep(Math.abs(out - 0.275), 0.03, 0.004);
    const wood = (0.74 + 0.34 * fibre(out === Math.abs(cx) ? u : v, out === Math.abs(cx) ? v : u)) * (0.8 + 0.4 * age(u, v)) * lerp(0.4, 1, smoothstep(rise, 0, 2.6)) * (1 - 0.45 * Math.min(1, corner));
    o.r = lerp(0.4 * wood, 0.74, gilt * 0.85);
    o.g = lerp(0.25 * wood, 0.55, gilt * 0.85);
    o.b = lerp(0.16 * wood, 0.27, gilt * 0.85);
    o.h = 0.075 * rise + 0.1 * flower * (1 - q * 2.4) + 0.004 * fibre(u, v);
  }, { roughness: 0.66 });
}

/** Greek capitals as a mason cuts them, in strokes on a field 4 wide and 6 high. */
const GREEK: Record<string, string> = {
  Α: '0 0 2 6 4 0|.7 2 3.3 2', Β: '0 0 0 6 2.6 6 3.4 5.2 3.4 3.8 2.6 3 0 3|2.6 3 3.8 2.2 3.8 .8 2.8 0 0 0', Γ: '0 0 0 6 3.6 6', Δ: '0 0 2 6 4 0 0 0', Ε: '3.6 0 0 0 0 6 3.6 6|0 3 3 3',
  Η: '0 0 0 6|4 0 4 6|0 3 4 3', Θ: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0|1.2 3 2.8 3', Ι: '2 0 2 6', Κ: '0 0 0 6|3.8 6 0 2.6|1.3 3.7 4 0', Λ: '0 0 2 6 4 0', Μ: '0 0 .4 6 2 2.4 3.6 6 4 0',
  Ν: '0 0 0 6 4 0 4 6', Ξ: '0 6 4 6|.6 3 3.4 3|0 0 4 0', Ο: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0', Π: '0 0 0 6 4 6 4 0', Ρ: '0 0 0 6 2.8 6 3.8 5.2 3.8 3.7 2.8 2.9 0 2.9', Σ: '3.8 6 .2 6 2.2 3 .2 0 3.8 0',
  Τ: '0 6 4 6|2 6 2 0', Υ: '0 6 2 3 4 6|2 3 2 0', Φ: '2 6.4 2 -.4|1.2 1.2 .2 2.2 .2 3.8 1.2 4.8 2.8 4.8 3.8 3.8 3.8 2.2 2.8 1.2 1.2 1.2', Ω: '0 0 1.2 0 0 2.4 0 4.6 1.2 6 2.8 6 4 4.6 4 2.4 2.8 0 4 0',
};

/**
 * The writing on the stones of the Soreg, in the seven lines of the one that was found whole in 1871: no foreigner may go past the fence round the
 * Mikdash, and whoever is caught has himself to blame for the death that follows. There was red paint in the letters.
 */
function warningStone(): THREE.MeshStandardMaterial {
  const lines = ['ΜΗΘΕΝΑΑΛΛΟΓΕΝΗΕΙΣΠΟ', 'ΡΕΥΕΣΘΑΙΕΝΤΟΣΤΟΥΠΕ', 'ΡΙΤΟΙΕΡΟΝΤΡΥΦΑΚΤΟΥΚΑΙ', 'ΠΕΡΙΒΟΛΟΥΟΣΔΑΝΛΗ', 'ΦΘΗΕΑΥΤΩΙΑΙΤΙΟΣΕΣ', 'ΤΑΙΔΙΑΤΟΕΞΑΚΟΛΟΥ', 'ΘΕΙΝΘΑΝΑΤΟΝ'];
  const n = 512;
  const cut = new Float32Array(n * n);
  const [wide, high] = [(0.94 * n) / 21, (0.94 * n) / 7]; // the room of one letter, in points
  lines.forEach((line, row) => [...line].forEach((letter, i) => {
    const place = (x: number, y: number): UV => [0.03 * n + (i + 0.17 + x * 0.165) * wide, n - 0.03 * n - (row + 0.85 - y * 0.118) * high];
    for (const stroke of GREEK[letter]!.split('|')) {
      const p = stroke.split(' ').map(Number);
      for (let q = 0; q + 3 < p.length; q += 2) {
        const [[ax, ay], [bx, by]] = [place(p[q]!, p[q + 1]!), place(p[q + 2]!, p[q + 3]!)];
        const square = (bx - ax) ** 2 + (by - ay) ** 2;
        for (let y = Math.floor(Math.min(ay, by)) - 4; y <= Math.max(ay, by) + 4; y++) for (let x = Math.floor(Math.min(ax, bx)) - 4; x <= Math.max(ax, bx) + 4; x++) {
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / square, 0, 1);
          // A point is wider than high, as the stone is.
          const off = Math.hypot((x - lerp(ax, bx, t)) * 1.53, y - lerp(ay, by, t));
          cut[y * n + x] = Math.max(cut[y * n + x]!, 1 - smoothstep(off, 1.5, 4));
        }
      }
    }
  }));
  const [stain, grain] = [tileClouds(131, 4, 5), tileNoise(132, 190)];
  const stone = painted('era-warning-stone', 1.8, (u, v, o) => {
    const letter = cut[Math.floor(v * n) * n + Math.floor(u * n)]!;
    const tone = (0.86 + 0.2 * stain(u, v)) * (0.96 + 0.08 * grain(u, v));
    o.r = lerp(0.91, 0.5, letter) * tone;
    o.g = lerp(0.86, 0.13, letter) * tone;
    o.b = lerp(0.77, 0.09, letter) * tone;
    o.h = -0.016 * letter + 0.004 * grain(u, v);
  }, { roughness: 0.8 });
  delete stone.userData.tileMeters; // one image on one stone
  return stone;
}

function makeMats(lib: MaterialLibrary): Mats {
  const ashlar = tinted(lib, 'altarWhitewash', 'era-ashlar', '#e2c394', 0.93);
  ashlar.normalMap = lib.evenHaShtiyah.normalMap;
  ashlar.normalScale.set(0.45, 0.45);
  const yerios = stand(lib.parochesTapestry, 'era-yerios');
  yerios.side = THREE.DoubleSide;
  const bronzeRelief = stand(lib.corinthianBronze, 'era-bronze-relief');
  const nikanor = stand(lib.corinthianBronze, 'era-nikanor-bronze');
  const toned = (name: string, shade: readonly [number, number, number], roughScale: number): THREE.MeshStandardMaterial => {
    const bronze = copyProgram(lib.corinthianBronze.clone(), lib.corinthianBronze);
    bronze.name = name;
    bronze.color.setRGB(...shade);
    bronze.roughness = THREE.MathUtils.clamp(lib.corinthianBronze.roughness * roughScale, 0.04, 1.0);
    bronze.defines = { ...bronze.defines, TB_NO_POINT_LIGHTS: '' };
    if (typeof lib.linkClone === 'function') lib.linkClone('corinthianBronze', bronze, {
      preserveColor: true,
      preserveRoughness: true,
      onSync: (c, s) => { c.roughness = THREE.MathUtils.clamp(s.roughness * roughScale, 0.04, 1.0); },
    });
    return bronze;
  };
  const judean = stand(lib.jerusalemLimestone, 'era-judean-ashlar');
  judean.userData.tileMeters = [30 * AMAH, 24 * AMAH];
  addMacroVariation(judean, 0.1, 9);
  const old = stand(lib.jerusalemLimestone, 'era-old-ashlar');
  old.userData.tileMeters = [30 * AMAH, 24 * AMAH];
  addMacroVariation(old, 0.24, 11);
  const judeanBlock = stand(ashlar, 'era-judean-block');
  judeanBlock.userData.tileMeters = [16 * AMAH, 12 * AMAH];
  pickStones(judeanBlock);
  // loadEraTextures iterates the targets after decode. Drop a disposed material
  // from that list so late photos cannot attach new maps to it.
  const targets: EraPhotoTarget[] = [
    { material: yerios, photo: 'yerios' },
    { material: bronzeRelief, photo: 'bronzeRelief', tint: [2.1, 1.65, 1.2] },
    { material: nikanor, photo: 'bronzeRelief', tint: [2.6, 2.1, 1.3] },
    { material: judean, photo: 'judeanAshlar', tint: [0.94, 0.86, 0.74] },
    { material: old, photo: 'judeanAshlar', tint: [0.8, 0.73, 0.63] },
    { material: judeanBlock, photo: 'judeanAshlar', tint: [0.94, 0.86, 0.74] },
  ];
  const forget = ({ target }: { target: THREE.Material }): void => {
    const index = targets.findIndex(({ material }) => material === target);
    if (index >= 0) targets.splice(index, 1);
    target.removeEventListener('dispose', forget);
  };
  for (const { material } of targets) material.addEventListener('dispose', forget);
  const ready = loadEraTextures(targets, Math.min(8, lib.jerusalemLimestone.map?.anisotropy ?? 1)).finally(() => {
    for (const { material } of targets) material.removeEventListener('dispose', forget);
  });
  const fixed = {
    ashlar,
    yerios,
    bronzeRelief,
    nikanor,
    brightBronze: toned('era-bright-bronze', [1.32, 1.24, 1.08], 0.8),
    darkBronze: toned('era-dark-bronze', [0.5, 0.43, 0.36], 1.45),
    judean,
    judeanBlock,
    old,
    flagstone: (() => {
      const mat = tinted(lib, 'courtyardPavement', 'era-flagstone', '#e6cda0', 0.83);
      mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
      return mat;
    })(),
    gold: lib.pureGold,
    relief: lib.goldCheruvimRelief,
    bronze: lib.corinthianBronze,
    silver: lib.silverVessel,
    cedar: lib.lebanonCedar,
    limestone: lib.jerusalemLimestone,
    whitewash: lib.altarWhitewash,
    redLine: lib.chutHaSikra,
    shish: lib.avneiShish,
    kachal: lib.avneiKachal,
    marmora: lib.avneiMarmora,
    wave: lib.marbleWaveWall,
    pave: lib.courtyardPavement,
    linen: lib.tashbetzLinen,
    tapestry: lib.parochesTapestry,
    tapestryBack: lib.parochesBackTapestry,
    masach: lib.avnetFabric,
    stone: lib.evenHaShtiyah,
    grass: eraSurface({ name: 'era-grass', color: '#b8ad94', roughness: 1, vertexColors: true }),
    bark: (() => {
      const mat = tinted(lib, 'evenHaShtiyah', 'era-bark', '#7d7061', 1.3);
      mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
      return mat;
    })(),
    granite: (() => {
      const mat = tinted(lib, 'evenHaShtiyah', 'era-granite', '#c08a70', 0.8);
      mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
      return mat;
    })(),
    olive: plain('era-olivewood', '#b58d50', 0.6),
    bread: plain('era-bread', '#d49b54', 0.8),
    clay: plain('era-clay', '#b4876a', 0.97),
    dark: plain('era-dark', '#0b0907', 1),
    ash: plain('era-ash', '#6f6861', 0.98),
    rope: plain('era-rope', '#9c8a63', 0.95),
    wool: plain('era-techeiles', '#1a4b8c', 0.85),
  };
  // Enumerating Mats during eviction bookkeeping used to run every getter on
  // the first switch. Record shared surfaces as they are actually painted.
  const shared = new Set<THREE.Material>(Object.values(fixed));
  // Materials cloned by makeMats itself (never library references or lib.tiled() cached entries).
  const ownedClones: THREE.MeshStandardMaterial[] = [
    yerios, bronzeRelief, nikanor, fixed.brightBronze, fixed.darkBronze, judean, judeanBlock, old,
  ];
  const paintedMats: THREE.MeshStandardMaterial[] = [];
  // These are painted when the first era that has them is built.
  const [earth, sand, cliff, goat, ram, tachash, fieldstone, drystone, soil, leaves, tiles, coffer, warning, lime] = [
    () => beatenEarth('era-earth', [0.69, 0.575, 0.43]), desertSand, cliffs, goatHair, ramSkins, tachashSkins, fieldStones, dryStones,
    () => beatenEarth('era-soil', [0.72, 0.68, 0.58], { vertexColors: true }), oliveLeaves, roofTiles, coffers, warningStone, limePlaster,
  ].map((paint) => once(() => {
    const material = paint();
    shared.add(material);
    paintedMats.push(material);
    return material;
  }));
  const dispose = (): void => {
    disposeEraTextures();
    for (const mat of ownedClones) {
      shared.delete(mat);
      mat.dispose();
    }
    ownedClones.length = 0;
    for (const mat of paintedMats) {
      shared.delete(mat);
      disposeMaps(mat);
      mat.dispose();
    }
    paintedMats.length = 0;
  };
  return {
    ready, shared, dispose, ...fixed,
    get earth() { return earth!(); },
    get sand() { return sand!(); },
    get cliff() { return cliff!(); },
    get goat() { return goat!(); },
    get ram() { return ram!(); },
    get tachash() { return tachash!(); },
    get fieldstone() { return fieldstone!(); },
    get drystone() { return drystone!(); },
    get soil() { return soil!(); },
    get leaves() { return leaves!(); },
    get tiles() { return tiles!(); },
    get coffers() { return coffer!(); },
    get warning() { return warning!(); },
    get lime() { return lime!(); },
  };
}

// ---------------------------------------------------------------------------
// Kit: collects geometry in amos, merges it into one mesh per material
// ---------------------------------------------------------------------------

/** The faces before `end` that follow those of the span before it. */
interface Span { end: number; source: string }

/** Parts of one material under several source entries, in one draw. The pointer finds the entry of the part that it hits, as on the men of `kohanim.ts`. */
class Merged extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly spans: readonly Span[]) { super(geometry, material); }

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

/** Cached subtle satin hammered gold floor textures (no normalMap, keeping lamplight ripple-free). */
let satinGoldFloorCache: { map: THREE.DataTexture; roughnessMap: THREE.DataTexture } | null = null;
function getSatinGoldFloorMaps(): { map: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  if (satinGoldFloorCache) return satinGoldFloorCache;
  const n = 256;
  const alb = new Uint8Array(n * n * 4);
  const rgh = new Uint8Array(n * n * 4);
  const [grain, soft] = [tileNoise(71, 64, 5), tileClouds(73, 5, 5)];
  for (let y = 0, k = 0; y < n; y++) {
    for (let x = 0; x < n; x++, k += 4) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      // Subtle brushed linear streaks + soft hammered variation (no stone tile grid per I Melachim 6:30).
      // Low spatial frequency prevents diagonal specular moire inside the windowless Devir.
      const brush = Math.sin(u * TAU * 12 + soft(u, v) * 1.4) * 0.007;
      const g = grain(u, v) * 0.045 + soft(u, v) * 0.055 + brush;
      const shade = clamp(0.93 + g, 0.85, 1.0);
      alb[k] = Math.round(shade * 255);
      alb[k + 1] = Math.round(clamp(shade * 0.96, 0.81, 1.0) * 255);
      alb[k + 2] = Math.round(clamp(shade * 0.86, 0.72, 1.0) * 255);
      alb[k + 3] = 255;
      // Roughness variation centered around ~0.68–0.84 * mat.roughness for calm satin sheen without moire.
      const rv = Math.round(clamp(0.74 + (soft(u, v) - 0.5) * 0.16 + (grain(u, v) - 0.5) * 0.08, 0.62, 0.90) * 255);
      rgh[k] = rv;
      rgh[k + 1] = rv;
      rgh[k + 2] = rv;
      rgh[k + 3] = 255;
    }
  }
  const make = (data: Uint8Array<ArrayBuffer>, cs: THREE.ColorSpace): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.colorSpace = cs;
    t.repeat.set(4, 4);
    t.needsUpdate = true;
    return t;
  };
  satinGoldFloorCache = {
    map: make(alb, THREE.SRGBColorSpace),
    roughnessMap: make(rgh, THREE.NoColorSpace),
  };
  return satinGoldFloorCache;
}

function disposeSatinGoldFloorCache(): void {
  if (!satinGoldFloorCache) return;
  satinGoldFloorCache.map.dispose();
  satinGoldFloorCache.roughnessMap.dispose();
  satinGoldFloorCache = null;
}

/** Lean ~2.7k-tri hearth geometry (ash dome + coals + stacked charred logs) matching shaders.ts hearth attributes. */
function leanHearthGeometry(seed: number): THREE.BufferGeometry {
  const rand = seededRandom(seed * 97 + 13);
  const tag = (g: THREE.BufferGeometry, kindId: number, grain?: THREE.BufferAttribute, logAttr?: THREE.BufferAttribute): THREE.BufferGeometry => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (ni !== g) g.dispose();
    const count = ni.getAttribute('position').count;
    for (const key of Object.keys(ni.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') ni.deleteAttribute(key);
    }
    ni.setAttribute('aGrain', grain ?? new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    ni.setAttribute('aLog', logAttr ?? new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const kinds = new Float32Array(count);
    if (kindId !== 0) kinds.fill(kindId);
    ni.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    return ni;
  };
  const ashRaw = new THREE.SphereGeometry(1.12, 16, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.21, 1);
  const ashPos = ashRaw.getAttribute('position');
  for (let i = 0; i < ashPos.count; i++) {
    const x = ashPos.getX(i), y = ashPos.getY(i), z = ashPos.getZ(i);
    if (y > 0.01) ashPos.setY(i, y + (rand() - 0.5) * 0.025);
    ashPos.setX(i, x); ashPos.setZ(i, z);
  }
  ashRaw.computeVertexNormals();
  const ash = tag(ashRaw, 0);

  const coals: THREE.BufferGeometry[] = [];
  const coalM = new THREE.Matrix4();
  const coalQ = new THREE.Quaternion();
  const coalE = new THREE.Euler();
  const coalP = new THREE.Vector3();
  const coalS = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    const a = i * 2.39996 + rand() * 0.5;
    const r = 1.08 * Math.pow((i + 0.5) / 60, 0.55);
    const sz = (0.018 + 0.044 * rand() ** 2.0) * (1.2 - 0.4 * r);
    const ground = 0.21 * Math.max(0, 1 - r * r) ** 1.15;
    coalE.set(rand() * TAU, rand() * TAU, rand() * TAU);
    coalP.set(Math.cos(a) * r, ground + sz * 0.22, Math.sin(a) * r);
    coalS.set(sz * (0.8 + rand() * 0.4), sz * (0.65 + rand() * 0.4), sz * (0.8 + rand() * 0.4));
    coalM.compose(coalP, coalQ.setFromEuler(coalE), coalS);
    const cgRaw = new THREE.OctahedronGeometry(1, 0).applyMatrix4(coalM);
    const cg = cgRaw.index ? cgRaw.toNonIndexed() : cgRaw;
    if (cg !== cgRaw) cgRaw.dispose();
    const count = cg.getAttribute('position').count;
    const logVals = new Float32Array(count * 3);
    const cSeed = rand();
    for (let k = 0; k < count; k++) { logVals[k * 3] = cSeed; }
    coals.push(tag(cg, 1, undefined, new THREE.BufferAttribute(logVals, 3)));
  }

  const logs: THREE.BufferGeometry[] = [];
  const layers = [5, 5, 4, 3, 2];
  let rise = 0.10;
  layers.forEach((count, l) => {
    const alongX = l % 2 === 1;
    const thick = [0.108, 0.098, 0.094, 0.086, 0.080][l]!;
    const spread = [1.18, 1.14, 1.0, 0.92, 0.52][l]!;
    for (let k = 0; k < count; k++) {
      const radius = thick * (0.84 + rand() * 0.30);
      const length = (1.50 - l * 0.07) * (0.86 + rand() * 0.24);
      const across = ((k + 0.5) / count - 0.5) * spread + (rand() - 0.5) * 0.045;
      const shift = (rand() - 0.5) * 0.13;
      const yaw = (rand() - 0.5) * 0.17;
      coalE.set((rand() - 0.5) * 0.05, (alongX ? Math.PI / 2 : 0) + yaw, rand() * TAU, 'YXZ');
      coalP.set(alongX ? shift : across, rise + thick + (rand() - 0.5) * 0.018, alongX ? across : shift);
      // CylinderGeometry along Y -> rotateX(PI/2) so grain runs along Z before placement
      const raw = new THREE.CylinderGeometry(radius, radius * 0.96, length, 8, 2).rotateX(Math.PI / 2);
      const ni = raw.index ? raw.toNonIndexed() : raw;
      if (ni !== raw) raw.dispose();
      const pos = ni.getAttribute('position');
      const nrm = ni.getAttribute('normal');
      const grainVals = new Float32Array(pos.count * 3);
      const logVals = new Float32Array(pos.count * 3);
      const lSeed = rand();
      const species = Math.floor(rand() * 3);
      for (let v = 0; v < pos.count; v++) {
        grainVals[v * 3] = pos.getX(v);
        grainVals[v * 3 + 1] = pos.getY(v);
        grainVals[v * 3 + 2] = pos.getZ(v);
        logVals[v * 3] = lSeed;
        logVals[v * 3 + 1] = species;
        logVals[v * 3 + 2] = Math.abs(nrm.getZ(v)) > 0.7 ? 2 : 0;
      }
      coalM.compose(coalP, coalQ.setFromEuler(coalE), coalS.set(1, 1, 1));
      ni.applyMatrix4(coalM);
      logs.push(tag(ni, 2, new THREE.BufferAttribute(grainVals, 3), new THREE.BufferAttribute(logVals, 3)));
    }
    rise += thick * 1.72;
  });

  const parts = [ash, ...coals, ...logs];
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** Static non-targeted exhibit copies safe to coalesce without breaking story/shittah name lookups. */
const STATIC_COPY_STANDS = new Set([
  'copy: Yesod',
  'copy: Kevesh offering tables',
  'copy: Taba’os',
  'copy: Ulam bread tables',
  'copy: Tapuach',
]);

/** Coarse world-metre spatial zone so merged static meshes & shadows stay tightly frustum-cullable. */
function spatialZoneOf(box: THREE.Box3): string {
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  const spanX = box.max.x - box.min.x;
  const spanZ = box.max.z - box.min.z;
  if (Math.max(spanX, spanZ) > 180) return 'span';
  if (Math.hypot(cx, cz) > 190) {
    return `far_${cx >= 0 ? 'e' : 'w'}${cz >= 0 ? 's' : 'n'}`;
  }
  if (Math.abs(cx) <= 85 && Math.abs(cz) <= 65) return 'core';
  if (cz > 65) return 'south';
  return 'outer';
}

/**
 * Perf Round 7/8/9: recursively merge static non-LOD Mesh children across always-visible sites
 * (including safe static nested groups & static exhibit stands) bucketed by spatial zone so
 * merged bounding spheres stay compact and frustum culling remains effective. Preserves per-face
 * `Merged` sourceId spans and never disposes shared geometries belonging to `bayis_shlishi`.
 */
function coalesceStaticSolids(
  groups: readonly THREE.Object3D[],
  target: THREE.Group,
  skipRoots: ReadonlySet<THREE.Object3D> = new Set(),
  protectedMeshes: ReadonlySet<THREE.Object3D> = new Set(),
  spatial = true,
  assumeShared = false,
): void {
  const buckets = new Map<string, { mat: THREE.Material; receive: boolean; cast: boolean; zone: string; meshes: THREE.Mesh[]; sharedSet: Set<THREE.Mesh> }>();
  const worldBox = new THREE.Box3();
  const collect = (obj: THREE.Object3D, inSharedCopy: boolean): void => {
    for (const child of obj.children) {
      if (!child.visible || skipRoots.has(child) || protectedMeshes.has(child)) continue;
      if ((child as THREE.LOD).isLOD) continue;
      if ((child as THREE.InstancedMesh).isInstancedMesh || (child as THREE.SkinnedMesh).isSkinnedMesh) continue;
      if (child instanceof THREE.Group) {
        const isShared = !!child.userData.__eraShared;
        if (isShared && !STATIC_COPY_STANDS.has(child.name)) continue;
        collect(child, inSharedCopy || isShared);
        continue;
      }
      if (!(child instanceof THREE.Mesh)) continue;
      if (marksOf(child).shadowOnly || child.userData.__eraShared) continue;
      if (child.name.startsWith('moked-tunnel-') || child.name.startsWith('moked-mikveh-') || child.name.startsWith('moked-medurah-')) continue;
      if (Array.isArray(child.material) || child.material.transparent) continue;
      if (child.material === CASTER || child.material === PROXY || child.material === PROXY_SHEET || child.material === GLOW) continue;
      const geo = child.geometry;
      const pos = geo.getAttribute('position');
      if (!pos || !pos.count) continue;
      const hasColor = (child.material as THREE.MeshStandardMaterial).vertexColors === true;
      const attrs = Object.keys(geo.attributes).filter((k) => k === 'position' || k === 'normal' || k === 'uv' || (hasColor && k === 'color') || k === 'aGrain' || k === 'aLog' || k === 'aKind').sort().join(',');
      if (!attrs.includes('position') || !attrs.includes('normal') || !attrs.includes('uv')) continue;
      let zone = 'local';
      if (spatial) {
        if (!geo.boundingBox) geo.computeBoundingBox();
        child.updateWorldMatrix(true, false);
        worldBox.copy(geo.boundingBox!).applyMatrix4(child.matrixWorld);
        zone = spatialZoneOf(worldBox);
      }
      const key = `${child.material.uuid}|${child.receiveShadow ? 1 : 0}|${child.castShadow ? 1 : 0}|${attrs}|${zone}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat: child.material, receive: child.receiveShadow, cast: child.castShadow, zone, meshes: [], sharedSet: new Set() }));
      b.meshes.push(child);
      if (inSharedCopy || child.userData?.__eraSharedGeo) b.sharedSet.add(child);
    }
  };
  for (const g of groups) collect(g, assumeShared);
  const tmp = new THREE.Matrix4();
  const invTarget = new THREE.Matrix4();
  target.updateWorldMatrix(true, false);
  invTarget.copy(target.matrixWorld).invert();
  for (const { mat, receive, cast, zone, meshes, sharedSet } of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    const spans: Span[] = [];
    let faceOffset = 0;
    const keepColor = (mat as THREE.MeshStandardMaterial).vertexColors === true;
    for (const mesh of meshes) {
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const attr of Object.keys(geo.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && !(keepColor && attr === 'color') && attr !== 'aGrain' && attr !== 'aLog' && attr !== 'aKind') {
          geo.deleteAttribute(attr);
        }
      }
      mesh.updateWorldMatrix(true, false);
      tmp.multiplyMatrices(invTarget, mesh.matrixWorld);
      geo.applyMatrix4(tmp);
      geos.push(geo);
      const count = trianglesOf(geo);
      const mergedSpans = (mesh as unknown as { spans?: readonly Span[] }).spans;
      if (mergedSpans && mergedSpans.length) {
        for (const s of mergedSpans) spans.push({ end: faceOffset + s.end, source: s.source });
      } else {
        spans.push({ end: faceOffset + count, source: marksOf(mesh).sourceId ?? '' });
      }
      faceOffset += count;
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const out = spans.length > 1 && spans.some((s) => s.source)
      ? new Merged(merged, mat, spans)
      : new THREE.Mesh(merged, mat);
    out.name = spatial && zone !== 'local' ? `era-${mat.name || 'surface'}-${zone}` : `era-${mat.name || 'surface'}`;
    out.receiveShadow = receive;
    out.castShadow = cast;
    const firstSource = spans[0]?.source;
    if (firstSource) tagSource(out, firstSource);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      if (!sharedSet.has(mesh)) mesh.geometry.dispose();
    }
    const mergedTris = trianglesOf(merged);
    const matName = (mat.name || '').toLowerCase();
    // Perf Round 9: attach a far-overview LOD (>= 210 m) for heavy spanning static batches (e.g. bayis_sheni avneiShish/corinthianBronze).
    if (spatial && zone === 'span' && mergedTris > 8000 && !matName.includes('pavement') && !matName.includes('floor') && !matName.includes('ground')) {
      const cell = mergedTris > 60000 ? 1.4 : 1.0;
      const coarseGeo = simplifyGeometry(merged, cell);
      if (trianglesOf(coarseGeo) < mergedTris * 0.85 && coarseGeo.getAttribute('position')?.count) {
        coarseGeo.computeBoundingBox();
        coarseGeo.computeBoundingSphere();
        // `simplifyGeometry` re-indexes/decimates faces so per-face `Merged` spans no longer align at >= 210 m;
        // attribute the far LOD mesh to the dominant (largest face count) source span instead of the first entry.
        let dominantSource = firstSource;
        let dominantCount = -1;
        let prevEnd = 0;
        for (const span of spans) {
          const spanCount = span.end - prevEnd;
          prevEnd = span.end;
          if (span.source && spanCount > dominantCount) {
            dominantCount = spanCount;
            dominantSource = span.source;
          }
        }
        const coarseMesh = new THREE.Mesh(coarseGeo, mat);
        coarseMesh.name = `${out.name}-far`;
        coarseMesh.receiveShadow = receive;
        coarseMesh.castShadow = false;
        if (dominantSource) tagSource(coarseMesh, dominantSource);
        merged.computeBoundingBox();
        const spanBox = merged.boundingBox!.clone();
        const invWorld = new THREE.Matrix4();
        const camWorld = new THREE.Vector3();
        const camLocal = new THREE.Vector3();
        const nearestWorld = new THREE.Vector3();
        const lod = new THREE.LOD();
        lod.name = out.name;
        if (dominantSource) tagSource(lod, dominantSource);
        lod.addLevel(out, 0);
        lod.addLevel(coarseMesh, 210);
        // Measure distance to the nearest point on the spanning mesh's world bounds rather than (0, 0, 0),
        // so perimeter close-ups (e.g. Barclay's Gate, Robinson's Arch) stay at full detail instead of
        // degrading to the 1.0–1.4 m simplified overview mesh beyond 210 m from Mount center.
        lod.update = (camera: THREE.Camera): void => {
          const levels = lod.levels;
          if (levels.length <= 1) return;
          camWorld.setFromMatrixPosition(camera.matrixWorld);
          invWorld.copy(lod.matrixWorld).invert();
          camLocal.copy(camWorld).applyMatrix4(invWorld);
          spanBox.clampPoint(camLocal, nearestWorld).applyMatrix4(lod.matrixWorld);
          const zoom = (camera as THREE.PerspectiveCamera).zoom ?? 1;
          const dist = camWorld.distanceTo(nearestWorld) / zoom;
          const far = dist >= levels[1]!.distance;
          levels[0]!.object.visible = !far;
          levels[1]!.object.visible = far;
        };
        target.add(lod);
        continue;
      }
      coarseGeo.dispose();
    }
    target.add(out);
  }
}

/** A mesh or a batch with this many triangles has plainer copies for a distance. */
const RICH = 20000;

class Kit {
  /** Geometry by source entry and material. */
  private readonly parts = new Map<string, Map<THREE.Material, THREE.BufferGeometry[]>>();
  private entry = '';

  constructor(readonly root: THREE.Group) {}

  /** The source entry of what is being built now. */
  get source(): string { return this.entry; }

  /** Link everything that `build` adds to one entry of `data/sources.ts`. */
  about(source: string, build: () => void): void {
    const before = this.entry;
    this.entry = source;
    build();
    this.entry = before;
  }

  /** Adds a geometry that is already positioned in amos. Library materials get metric box UVs. */
  add(mat: THREE.Material, source: THREE.BufferGeometry, uv = true): void {
    const tile = ROOM_TILES.get(mat) ?? (mat.userData.tileMeters as readonly [number, number] | undefined);
    const geo = uv && tile
      ? applyBoxUV(source, [tile[0] / AMAH, tile[1] / AMAH])
      : source.index ? source.toNonIndexed() : source;
    const keepColor = (mat as THREE.MeshStandardMaterial).vertexColors === true;
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(keepColor && name === 'color')) {
        geo.deleteAttribute(name);
      }
    }
    if (keepColor && !geo.getAttribute('color')) {
      const count = geo.getAttribute('position').count;
      const white = new Float32Array(count * 3).fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(white, 3));
    }
    let byMaterial = this.parts.get(this.entry);
    if (!byMaterial) this.parts.set(this.entry, byMaterial = new Map());
    const list = byMaterial.get(mat);
    if (list) list.push(geo);
    else byMaterial.set(mat, [geo]);
  }

  slab(mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, uv = true): void {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
    this.add(
      mat,
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1)),
      uv,
    );
  }

  cyl(mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg = 12, rTop = r, uv = true): void {
    this.add(mat, new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y + h / 2, z), uv);
  }

  sph(mat: THREE.Material, x: number, y: number, z: number, r: number, seg = 10, sy = 1, uv = false): void {
    this.add(mat, new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).scale(1, sy, 1).translate(x, y, z), uv);
  }

  /** A solid of revolution. `pts` are [radius, height] from the axis upwards, then back down for a hollow. */
  lathe(mat: THREE.Material, x: number, y: number, z: number, pts: Profile, seg = 18, uv = false): void {
    const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
    this.add(mat, g.translate(x, y, z), uv);
  }

  rod(mat: THREE.Material, a: V3, b: V3, r: number, seg = 6): void {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    this.add(mat, g.translate(mid(a[0], b[0]), mid(a[1], b[1]), mid(a[2], b[2])), false);
  }

  /**
   * A prism whose side profile is a polygon of [z, y] points, extruded along X between x0 and x1.
   * The wall of the profile that faces +X is a flat cap.
   */
  prismZY(mat: THREE.Material, x0: number, x1: number, pts: readonly (readonly [number, number])[], uv = true): void {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    // (u, v, w) -> (x1 - w, v, u): a proper rotation, so the faces keep their winding.
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, x1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    this.add(mat, g, uv);
  }

  /** Wall run along `axis` between a0 and a1, c0..c1 across it, with openings. */
  wall(mat: THREE.Material, axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, holes: readonly Hole[] = [], uv = true): void {
    const seg = (u0: number, u1: number, v0: number, v1: number): void => {
      if (axis === 'x') this.slab(mat, u0, u1, v0, v1, c0, c1, uv);
      else this.slab(mat, c0, c1, v0, v1, u0, u1, uv);
    };
    let at = a0;
    for (const h of [...holes].sort((p, q) => p.a - q.a)) {
      if (h.a > at) seg(at, h.a, y0, y1);
      if (h.y0 > y0) seg(h.a, h.b, y0, h.y0);
      if (h.y1 < y1) seg(h.a, h.b, h.y1, y1);
      at = h.b;
    }
    if (at < a1) seg(at, a1, y0, y1);
  }

  /** Four walls round the rectangle x0..x1, z0..z1. Thickness `t` grows outwards. */
  ring(
    mat: THREE.Material,
    x0: number, x1: number, z0: number, z1: number, t: number, y0: number, y1: number,
    gaps: { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] } = {},
    uv = true,
  ): void {
    this.wall(mat, 'x', x0 - t, x1 + t, z0 - t, z0, y0, y1, gaps.n, uv);
    this.wall(mat, 'x', x0 - t, x1 + t, z1, z1 + t, y0, y1, gaps.s, uv);
    this.wall(mat, 'z', z0, z1, x0 - t, x0, y0, y1, gaps.w, uv);
    this.wall(mat, 'z', z0, z1, x1, x1 + t, y0, y1, gaps.e, uv);
  }

  /**
   * One mesh for each material, with what stands in the house apart from what does not. Only a source entry that is rich
   * enough in one material to have plainer copies for a distance keeps a mesh of its own. `shade` takes over all shadows.
   */
  flush(shade: Shade | null, house: Screens | null): void {
    const plain = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; spans: Span[] }>();
    const put = (mesh: THREE.Mesh, source: string): void => {
      // Keep the triangle order for Merged's face-to-source spans. Indexed
      // corners also let the picker reject whole blocks on a miss.
      if (mesh.geometry.hasAttribute('uv')) mesh.geometry = indexGeometry(mesh.geometry);
      mesh.geometry.computeBoundingSphere();
      mesh.name = `era-${(mesh.material as THREE.Material).name || 'surface'}`;
      mesh.receiveShadow = !mesh.material || !(mesh.material as THREE.Material).userData?.noReceiveShadow;
      if (source) tagSource(mesh, source);
      this.root.add(mesh);
    };
    for (const [source, byMaterial] of this.parts) {
      for (const [mat, all] of byMaterial) {
        const housed = all.map((geo) => {
          geo.computeBoundingBox();
          return house !== null && withinScreens(geo.boundingBox!, house, 1);
        });
        for (const indoors of [false, true]) {
          const geos = all.filter((_, i) => housed[i] === indoors);
          if (!geos.length) continue;
          if (!mat.transparent && shade) for (const geo of geos) shade.add(geo, IN_AMOS, mat.side === THREE.DoubleSide);
          const faces = geos.reduce((sum, geo) => sum + trianglesOf(geo), 0);
          if (mat.transparent || faces >= RICH) {
            const merged = mergeGeometries(geos, false);
            if (merged) put(new THREE.Mesh(merged, mat), source);
            continue;
          }
          const key = `${mat.uuid} ${indoors}`;
          let heap = plain.get(key);
          if (!heap) plain.set(key, heap = { mat, geos: [], spans: [] });
          heap.geos.push(...geos);
          heap.spans.push({ end: (heap.spans.at(-1)?.end ?? 0) + faces, source });
        }
      }
    }
    for (const { mat, geos, spans } of plain.values()) {
      const merged = mergeGeometries(geos, false);
      if (merged) put(spans.length > 1 ? new Merged(merged, mat, spans) : new THREE.Mesh(merged, mat), spans[0]!.source);
    }
    this.parts.clear();
  }
}

// ---------------------------------------------------------------------------
// Copies from the Third model
// ---------------------------------------------------------------------------

/** Marks that the builders of the Third model leave for `engine/visibility.ts`, which does not cover the earlier eras. */
interface Marks { detailErrors?: readonly number[]; pixel?: number; shadowOnly?: boolean; worldBounds?: THREE.Box3; sourceId?: string }
const marksOf = (o: THREE.Object3D): Marks => o.userData as Marks;
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;

/** Width of one pixel at a distance of one metre, for a frame of about 1000 lines. */
const PIXEL = 0.0009;
/** The same for a row of equal vessels, where the eye does not rest on one. */
const ROW_PIXEL = 0.0028;

const EMPTY_INSTANCE_MATRIX = new THREE.InstancedBufferAttribute(new Float32Array(0), 16);

function disposeInstancedMesh(inst: THREE.InstancedMesh): void {
  if (inst.userData?.__eraSharedInstanceAttrs) {
    // Detach shared Third Temple instance buffers before dispose() so Three.js only
    // releases this clone's VAO binding state without deleting live source buffers.
    inst.instanceMatrix = EMPTY_INSTANCE_MATRIX;
    inst.instanceColor = null;
  }
  inst.dispose();
}

/** The same mesh in another place. Geometry, material and instance matrices are shared.
 * Only tag `__eraSharedInstanceAttrs` for genuinely cross-era shared sources so intra-era
 * `Detail` LOD copies still release their own uploaded instance buffers on disposal. */
function copyMesh(from: THREE.Mesh, sharedInstanceAttrs = false): THREE.Mesh {
  const many = from as THREE.InstancedMesh;
  let to: THREE.Mesh;
  if (many.isInstancedMesh) {
    const copy = new THREE.InstancedMesh(from.geometry, from.material, 0);
    copy.instanceMatrix = many.instanceMatrix;
    copy.instanceColor = many.instanceColor;
    if (sharedInstanceAttrs || Boolean(from.userData?.__eraShared || from.userData?.__eraSharedInstanceAttrs)) {
      copy.userData.__eraSharedInstanceAttrs = true;
    }
    copy.count = many.count;
    copy.computeBoundingSphere();
    to = copy;
  } else to = new THREE.Mesh(from.geometry, from.material);
  to.name = from.name;
  to.castShadow = from.castShadow;
  to.receiveShadow = from.receiveShadow;
  to.renderOrder = from.renderOrder;
  return to;
}

function centreOf(mesh: THREE.Mesh): THREE.Vector3 {
  const many = mesh as THREE.InstancedMesh;
  if (many.isInstancedMesh) {
    if (!many.boundingBox) many.computeBoundingBox();
    return many.boundingBox!.getCenter(new THREE.Vector3());
  }
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
}

/**
 * A doorway or folded curtain across X. Symmetric gaps give `open` (free in `[-open, +open]`);
 * opposite-folded curtains give `[z0, z1]` directly.
 */
interface ScreenGap { x: number; open?: number; z0?: number; z1?: number; top?: number; active?: () => boolean }

/**
 * A house from x0 to x1, in amos. Each of its gaps is a doorway or a drawn/folded curtain that fills the house.
 * The gap with the greatest x is the only way in. With `windows`, what belongs to the rooms themselves is always drawn.
 * When `roofOpen?.()` is true (Sanctuary Cutaway active), interior rooms stay visible from above.
 */
interface Screens { x0: number; x1: number; half: number; top: number; gaps: readonly ScreenGap[]; windows?: boolean; roofOpen?: () => boolean }

/** The openings of the double Parochos, as wide as they are at the clasp, so that nothing in view through them is ever hidden. */
const parochesGaps = (half: number, isDouble?: () => boolean): ScreenGap[] => {
  const edge = AMAH_TRAKSIN.clearEdge - AMAH_TRAKSIN.gather;
  return [
    { x: AMAH_TRAKSIN.innerX, z0: -half, z1: -edge, ...(isDouble ? { active: isDouble } : {}) },
    { x: AMAH_TRAKSIN.outerX, z0: edge, z1: half },
  ];
};

/** So far from everything that every part shows its coarsest level. */
const FAR_AWAY = new THREE.PerspectiveCamera();
FAR_AWAY.matrixWorld.makeTranslation(1e7, 0, 0);

/** Versions of one thing, from fine to coarse. The distance counts from its box, so a long row keeps its detail while the eye is beside any part of it. */
class Detail extends THREE.LOD {
  private readonly reach = new THREE.Box3();
  private readonly eye = new THREE.Vector3();

  override update(camera: THREE.Camera): void {
    const { levels, reach, eye } = this;
    if (reach.isEmpty()) reach.setFromObject(levels[0]!.object);
    const distance = reach.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld));
    let shown = 0;
    while (shown + 1 < levels.length && distance >= levels[shown + 1]!.distance) shown++;
    for (let i = 0; i < levels.length; i++) levels[i]!.object.visible = i === shown;
  }
}

/**
 * Parts in the house are not drawn while its walls stand between them and the eye. They show their coarsest level while a
 * curtain hides them, or while they are out of the picture. When the camera is in the house, this holds for all parts.
 * Sun reaches the house only through the doorway, and the coarsest level throws nearly the same shadow.
 */
function screenParts(root: THREE.Object3D, screens: Screens): void {
  const { x0, x1, half, top, gaps } = screens;
  const eye = new THREE.Vector3();
  const [view, toClip] = [new THREE.Frustum(), new THREE.Matrix4()];
  const within = (q: THREE.Vector3): boolean => q.x > x0 && q.x < x1 && Math.abs(q.z) < half && q.y < top;
  const door = Math.max(...gaps.map(({ x }) => x));
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const lod = o as THREE.LOD;
    if (!lod.isLOD || lod instanceof Flock) return;
    const box = new THREE.Box3().setFromObject(lod.levels[0]!.object);
    const p = box.getCenter(new THREE.Vector3()).divideScalar(AMAH);
    // Some room to spare, since the test follows one line to the middle of the part.
    const reach = box.getSize(new THREE.Vector3()).length() / 2 / AMAH + 0.3;
    // The whole of it: bars and carts on both sides of the house have their middle in the house too.
    const housed = withinScreens(box, screens);
    const ball = new THREE.Sphere(p.clone().multiplyScalar(AMAH), reach * AMAH);
    const choose = lod.update.bind(lod);
    lod.update = (camera) => {
      if (screens.roofOpen?.()) {
        if (lod.levels.length === 1) lod.levels[0]!.object.visible = true;
        choose(camera);
        return;
      }
      eye.setFromMatrixPosition(camera.matrixWorld).divideScalar(AMAH);
      const inside = within(eye);
      const indoors = housed || inside;
      const covered = indoors && gaps.some(({ x, open = 0, z0 = -open, z1 = open, top: lintel = Infinity, active }) => {
        if (active && !active()) return false;
        const along = (x - eye.x) / (p.x - eye.x);
        if (along <= 0 || along >= 1) return false;
        const slack = reach * along;
        const zAt = eye.z + (p.z - eye.z) * along;
        return zAt < z0 - slack || zAt > z1 + slack || eye.y + (p.y - eye.y) * along > lintel + slack;
      });
      if (housed && !inside && (covered || eye.x <= door)) {
        for (const { object } of lod.levels) object.visible = false;
        return;
      }
      if (lod.levels.length === 1) lod.levels[0]!.object.visible = true;
      const hidden = covered
        || (indoors && !view.setFromProjectionMatrix(toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth).intersectsSphere(ball));
      choose(hidden ? FAR_AWAY : camera);
    };
  });
}

/** Sides of the cells, in metres, in which the corners of a coarser copy merge. */
const CELLS = [0.016, 0.035, 0.065, 0.088, 0.12, 0.24] as const;
/** How far a copy strays from the first on most of its surface, as a part of its cell. */
const STRAY = 0.45;
/** The shadow map cannot hold detail finer than this, in metres. In the shadow of a long part the eye misses more than that. */
const SHADOW_CELL = { least: 0.14, most: 0.36, ofLength: 0.06 } as const;

/** Throws a shadow and is not in the picture. */
const PROXY = new THREE.MeshBasicMaterial({ name: 'era-shadow', colorWrite: false, depthWrite: false });
/** The same for curtains and sheets, which have no back of their own. */
const PROXY_SHEET = new THREE.MeshBasicMaterial({ name: 'era-sheet-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

/** Throws the shadow of `shape` from each of the places. It leaves the picture itself before anything is drawn. */
function shadowOf(shape: THREE.BufferGeometry, places: readonly THREE.Matrix4[], sheet = false): THREE.InstancedMesh {
  const count = places.length;
  const caster = new THREE.InstancedMesh(shape, sheet ? PROXY_SHEET : PROXY, count);
  places.forEach((m, i) => caster.setMatrixAt(i, m));
  caster.computeBoundingSphere();
  caster.name = 'era-shadow';
  caster.castShadow = true;
  caster.raycast = () => undefined;
  caster.userData.shadowOnly = true;
  // The shadow map is drawn first, with all of them. Then the renderer passes over a batch of none.
  // WebGPURenderer also invokes onBeforeRender during orthographic shadow passes, so skip clearing there.
  caster.onBeforeRender = (_renderer, _scene, camera) => {
    if ((camera as THREE.OrthographicCamera).isOrthographicCamera) return;
    caster.count = 0;
  };
  caster.onAfterRender = () => { caster.count = count; };
  return caster;
}

const IN_AMOS = new THREE.Matrix4().makeScale(AMAH, AMAH, AMAH);
/** What throws a shadow is at least this long and this wide, in metres. Less would be about one texel of the shadow map. */
const CASTS = { long: 0.35, wide: 0.15 } as const;

/**
 * The shadows of all that stands still in an era. A mesh that casts its own shadow is drawn once more for it, so all
 * of them share a few plain meshes, which are in the shadow map and nowhere else.
 */
class Shade {
  private readonly parts: { shape: THREE.BufferGeometry; place: THREE.Matrix4; sheet: boolean; box: THREE.Box3 }[] = [];

  /** `place` takes the shape to metres. A `sheet` is open, and throws its shadow from both sides. */
  add(shape: THREE.BufferGeometry, place: THREE.Matrix4, sheet = false): void {
    if (!shape.boundingBox) shape.computeBoundingBox();
    const size = shape.boundingBox!.getSize(new THREE.Vector3()).multiply(new THREE.Vector3().setFromMatrixScale(place));
    const [, wide, long] = size.toArray().sort((a, b) => a - b) as V3;
    if (long < CASTS.long || wide < CASTS.wide) return;
    const box = shape.boundingBox!.clone().applyMatrix4(place);
    // The ground of a court throws none.
    if (box.max.y < 0.1) return;
    const cell = clamp(long * SHADOW_CELL.ofLength, SHADOW_CELL.least, SHADOW_CELL.most);
    this.parts.push({ shape: trianglesOf(shape) > 40 ? simplifyGeometry(shape, cell / place.getMaxScaleOnAxis()) : shape, place, sheet, box });
  }

  /** `house` sets apart what only the sun in the doorway can reach. */
  finish(into: THREE.Object3D, house: Screens | null): void {
    const corner = new THREE.Vector3();
    const emitBatch = (parts: typeof this.parts, sheet: boolean, label?: string): void => {
      const corners = new Float32Array(parts.reduce((sum, { shape }) => sum + trianglesOf(shape) * 9, 0));
      if (!corners.length) return;
      let at = 0;
      for (const { shape: { index, attributes: { position } }, place } of parts) {
        const count = index?.count ?? position!.count;
        // A mirrored part would turn its faces inside out.
        const mirrored = place.determinant() < 0;
        for (let i = 0; i < count; i++) {
          const from = mirrored ? i + 2 - 2 * (i % 3) : i;
          corner.fromBufferAttribute(position!, index ? index.getX(from) : from).applyMatrix4(place).toArray(corners, at);
          at += 3;
        }
      }
      const caster = shadowOf(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(corners, 3)), [new THREE.Matrix4()], sheet);
      if (label) caster.name = `era-shadow-${label}`;
      into.add(caster);
    };
    for (const sheet of [false, true]) for (const indoors of [false, true]) {
      const parts = this.parts.filter((part) => part.sheet === sheet && (house !== null && withinScreens(part.box, house)) === indoors);
      if (!parts.length) continue;
      // Spatially bucket large outdoor solid shadow casters so off-screen shadow triangles cull cleanly.
      if (!sheet && !indoors) {
        const union = new THREE.Box3();
        for (const p of parts) union.union(p.box);
        const sz = union.getSize(new THREE.Vector3());
        if (Math.hypot(sz.x, sz.z) > 220) {
          const zones = new Map<string, typeof this.parts>();
          for (const p of parts) {
            const z = spatialZoneOf(p.box);
            let list = zones.get(z);
            if (!list) zones.set(z, (list = []));
            list.push(p);
          }
          for (const [z, list] of zones) emitBatch(list, sheet, z);
          continue;
        }
      }
      emitBatch(parts, sheet, indoors ? (sheet ? 'sheet-interior' : 'interior') : (sheet ? 'sheet' : undefined));
    }
    this.parts.length = 0;
  }
}

/** High walls round a court, in amos: its sides, the tops of its walls, and the gates in them that stand open. */
interface Court { x0: number; x1: number; half: number; tops: { w: number; e: number; n: number; s: number }; gates: readonly { x: number; z: number; half: number }[] }

/** Whether the walls of the court round the eye hide a thing outside: the line to its highest point meets a wall, and no open gate. */
function hiddenBy(courts: readonly Court[], from: THREE.Vector3, { center, radius }: THREE.Sphere): boolean {
  const court = courts.find(({ x0, x1, half }) => from.x > x0 && from.x < x1 && Math.abs(from.z) < half);
  if (!court) return false;
  const { x0, x1, half, tops, gates } = court;
  const [dx, dz] = [center.x - from.x, center.z - from.z];
  const [toX, toZ] = [((dx > 0 ? x1 : x0) - from.x) / dx, ((dz > 0 ? half : -half) - from.z) / dz];
  const t = Math.min(toX, toZ);
  if (!(t > 0 && t < 1)) return false;
  const top = toX < toZ ? (dx > 0 ? tops.e : tops.w) : (dz > 0 ? tops.s : tops.n);
  if (from.y + (center.y + radius - from.y) * t > top) return false;
  const [x, z] = [from.x + dx * t, from.z + dz * t];
  return !gates.some((gate) => Math.hypot(x - gate.x, z - gate.z) < gate.half + radius * t);
}

/** A shape for each material of a thing, from this distance in metres on. */
interface Version { from: number; parts: readonly (readonly [THREE.Material, THREE.BufferGeometry])[] }

/** Numbers that each of the things brings along: its `color`, or an attribute that its material reads. */
interface Trait { name: string; size: number; values: Float32Array }

const eye = new THREE.Vector3();
const sight = new THREE.Frustum();
const toSight = new THREE.Matrix4();
const toFlock = new THREE.Matrix4();

/**
 * Equal things in many places. Each picks its own version by its distance, and whatever is out of the picture is left
 * out. All that show the same version are one draw for each material, however far apart they stand.
 * With `cluster`, neighbours within cells of that side choose together, for things in very great numbers.
 */
class Flock extends THREE.LOD {
  private readonly clusters: { ball: THREE.Sphere; start: number; count: number }[] = [];
  private readonly tiers: { from: number; batches: THREE.InstancedMesh[]; lots: { to: THREE.InstancedBufferAttribute; values: Float32Array }[] }[];
  private readonly shown: Int8Array;
  private readonly lastView = new THREE.Matrix4();
  private readonly lastEye = new THREE.Vector3();
  private lastUnit = -1;
  private lastSystem?: THREE.CoordinateSystem;
  private lastReversed?: boolean;
  /** The walls that may stand between the eye and some of them. */
  courts: readonly Court[] = [];

  constructor(name: string, places: readonly THREE.Matrix4[], versions: readonly Version[], cluster = 0, traits: readonly Trait[] = []) {
    super();
    this.name = name;
    const cells = new Map<string, number[]>();
    places.forEach(({ elements: e }, i) => {
      const key = cluster ? [e[12]!, e[13]!, e[14]!].map((u) => Math.floor(u / cluster)).join() : `${i}`;
      const cell = cells.get(key);
      if (cell) cell.push(i);
      else cells.set(key, [i]);
    });
    const order = [...cells.values()].flat();

    const reach = new THREE.Sphere().makeEmpty();
    for (const [, geo] of versions[0]!.parts) {
      geo.computeBoundingSphere();
      reach.union(geo.boundingSphere!);
    }
    let start = 0;
    for (const cell of cells.values()) {
      const ball = new THREE.Sphere().makeEmpty();
      for (const i of cell) ball.union(reach.clone().applyMatrix4(places[i]!));
      this.clusters.push({ ball, start, count: cell.length });
      start += cell.length;
    }
    this.shown = new Int8Array(this.clusters.length).fill(-2);

    const stands = new Float32Array(places.length * 16);
    order.forEach((i, n) => places[i]!.toArray(stands, n * 16));
    const brought = traits.map(({ name: trait, size, values }) => {
      const sorted = new Float32Array(values.length);
      order.forEach((i, n) => sorted.set(values.subarray(i * size, (i + 1) * size), n * size));
      return { trait, size, values: sorted };
    });

    /** A batch of everything, in the box of which the copies for each distance stand too. */
    const all = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geo, mat, 0);
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(stands, 16);
      mesh.count = places.length;
      mesh.name = name;
      mesh.receiveShadow = true;
      return mesh;
    };
    // What an export takes. It is never drawn.
    const whole = new THREE.Group().add(...versions[0]!.parts.map(([mat, geo]) => {
      const mesh = all(geo, mat);
      const color = brought.find(({ trait }) => trait === 'color');
      if (color) mesh.instanceColor = new THREE.InstancedBufferAttribute(color.values, color.size);
      return mesh;
    }));
    whole.visible = false;
    this.addLevel(whole, 0);

    this.tiers = versions.map(({ from, parts }) => {
      const lots = [{ trait: '', size: 16, values: stands }, ...brought].map(({ trait, size, values }) => {
        const to = new THREE.InstancedBufferAttribute(new Float32Array(values.length), size);
        to.setUsage(THREE.DynamicDrawUsage);
        return { trait, to, values };
      });
      const extra = lots.filter(({ trait }) => trait && trait !== 'color');
      const batches = parts.map(([mat, geo]) => {
        let shape = geo;
        if (extra.length) {
          // Its own list of attributes, since the traits of this batch go there.
          shape = new THREE.BufferGeometry().setIndex(geo.index);
          for (const [key, attribute] of Object.entries(geo.attributes)) shape.setAttribute(key, attribute);
          for (const { trait, to } of extra) shape.setAttribute(trait, to);
        }
        const mesh = all(shape, mat);
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        // These hold for all places, whichever of them are on this version now.
        mesh.computeBoundingBox = mesh.computeBoundingSphere = () => undefined;
        mesh.instanceMatrix = lots[0]!.to;
        mesh.instanceColor = lots.find(({ trait }) => trait === 'color')?.to ?? null;
        mesh.count = 0;
        mesh.frustumCulled = true;
        return mesh;
      });
      const level = new THREE.Group();
      if (batches.length) level.add(...batches); // beyond the last distance there may be nothing to draw
      this.addLevel(level, from);
      return { from, batches, lots };
    });
  }

  override update(camera: THREE.Camera): void {
    const { clusters, tiers, shown, courts, matrixWorld } = this;
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toFlock.copy(matrixWorld).invert());
    toSight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(matrixWorld);
    const unit = matrixWorld.getMaxScaleOnAxis();
    if (this.lastUnit === unit && this.lastSystem === camera.coordinateSystem && this.lastReversed === camera.reversedDepth
      && this.lastEye.equals(eye) && this.lastView.equals(toSight)) return;
    this.lastUnit = unit;
    this.lastSystem = camera.coordinateSystem;
    this.lastReversed = camera.reversedDepth;
    this.lastEye.copy(eye);
    this.lastView.copy(toSight);
    sight.setFromProjectionMatrix(toSight, camera.coordinateSystem, camera.reversedDepth);
    let changed = false;
    for (let i = 0; i < clusters.length; i++) {
      const { ball } = clusters[i]!;
      let tier = -1;
      if (sight.intersectsSphere(ball) && !hiddenBy(courts, eye, ball)) {
        const distance = (eye.distanceTo(ball.center) - ball.radius) * unit;
        tier = 0;
        while (tier + 1 < tiers.length && distance >= tiers[tier + 1]!.from) tier++;
      }
      if (shown[i] === tier) continue;
      shown[i] = tier;
      changed = true;
    }
    if (!changed) return;
    for (let k = 0; k < tiers.length; k++) {
      const { batches, lots } = tiers[k]!;
      let n = 0;
      for (let i = 0; i < clusters.length; i++) {
        if (shown[i] !== k) continue;
        const { start, count } = clusters[i]!;
        for (const { to, values } of lots) to.array.set(values.subarray(start * to.itemSize, (start + count) * to.itemSize), n * to.itemSize);
        n += count;
      }
      if (n) for (const { to } of lots) to.needsUpdate = true;
      for (const mesh of batches) mesh.count = n;
      this.levels[k + 1]!.object.visible = n > 0;
    }
  }
}

/** Cells in metres for the plainer versions of a flock. They are fewer than for a single thing, since each version in use is a draw. */
const FLOCK_CELLS = [0.035, 0.088, 0.24] as const;

/** A thing and its plainer versions. `unit` is the length of its own unit in metres, and `count` is how many there are. */
function versionsOf(parts: Version['parts'], count: number, unit: number, cells: readonly number[] = FLOCK_CELLS): Version[] {
  const sum = (list: Version['parts']): number => list.reduce((n, [, geo]) => n + trianglesOf(geo), 0);
  const versions: Version[] = [{ from: 0, parts }];
  let last = sum(parts);
  if (last * count < RICH || !parts.every(([mat]) => (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial)) return versions;
  for (const cell of cells) {
    if (last * count < 900) break;
    const plain = parts.map(([mat, geo]) => [mat, simplifyGeometry(geo, cell / unit)] as const).filter(([, geo]) => trianglesOf(geo) > 0);
    const triangles = sum(plain);
    if (!triangles || triangles > last * 0.6) continue;
    versions.push({ from: (cell * STRAY) / PIXEL, parts: plain });
    last = triangles;
  }
  return versions;
}

const mid3 = (a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 => a.clone().add(b).multiplyScalar(0.5);
const trianglesOf = ({ index, attributes }: THREE.BufferGeometry): number => (index ?? attributes.position!).count / 3;

let plainerShapes = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
const eraCachedGeos = new Set<THREE.BufferGeometry>();

/** A plainer copy of a shape of the Third model, whose corners merge in cells of that size. Copies of the same thing share it. */
function plainer(shape: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  let known = plainerShapes.get(shape);
  if (!known) plainerShapes.set(shape, known = new Map());
  let copy = known.get(cell);
  if (!copy) {
    copy = simplifyGeometry(shape, cell);
    eraCachedGeos.add(copy);
    known.set(cell, copy);
  }
  return copy;
}

/** The same mesh in the same place, in another shape. */
function reshaped(from: THREE.Mesh, shape: THREE.BufferGeometry, sharedInstanceAttrs = false): THREE.Mesh {
  const to = copyMesh(from, sharedInstanceAttrs);
  to.geometry = shape;
  if ((to as THREE.InstancedMesh).isInstancedMesh) (to as THREE.InstancedMesh).computeBoundingSphere();
  to.position.copy(from.position);
  to.quaternion.copy(from.quaternion);
  to.scale.copy(from.scale);
  return to;
}

/**
 * Give every rich mesh below `root` coarser copies for a distance, at which they stray by less than a pixel. With `screens`,
 * whatever stands in the house can be left out too. Parts that have their levels already stay as they are.
 */
function lighten(root: THREE.Object3D, screens: Screens | null): void {
  root.updateWorldMatrix(true, true);
  const found: THREE.Mesh[] = [];
  const search = (o: THREE.Object3D): void => {
    if ((o as THREE.LOD).isLOD || (o as THREE.Bone).isBone || (o as THREE.SkinnedMesh).isSkinnedMesh || marksOf(o).shadowOnly) return;
    if (isMesh(o)) found.push(o);
    o.children.forEach(search);
  };
  search(root);
  const box = new THREE.Box3();
  for (const mesh of found) {
    const many = mesh as THREE.InstancedMesh;
    const count = many.isInstancedMesh ? many.count : 1;
    const { geometry } = mesh;
    const material = mesh.material as THREE.MeshStandardMaterial;
    const copies: { shape: THREE.BufferGeometry; from: number }[] = [];
    // Plain parts all over the mount are near the eye wherever it is. And attributes of the instances have no place in a copy.
    if (!(mesh instanceof Merged) && trianglesOf(geometry) * count >= RICH && material.isMeshStandardMaterial
      && !Object.values(geometry.attributes).some((a) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)) {
      const size = new THREE.Vector3();
      let unit = 1;
      if (many.isInstancedMesh) {
        const m = new THREE.Matrix4();
        unit = 0;
        for (let i = 0; i < count; i++) { many.getMatrixAt(i, m); unit = Math.max(unit, m.getMaxScaleOnAxis()); }
      }
      size.setFromMatrixScale(mesh.matrixWorld);
      unit *= Math.max(size.x, size.y, size.z);
      let last = trianglesOf(geometry);
      for (const cell of CELLS) {
        if (last * count < 900) break;
        const shape = simplifyGeometry(geometry, cell / unit);
        if (trianglesOf(shape) > last * 0.66) continue;
        last = trianglesOf(shape);
        if (last) copies.push({ shape, from: (cell * STRAY) / (marksOf(mesh).pixel ?? PIXEL) });
      }
    }
    const inRooms = screens && !(screens.windows && mesh.name.startsWith('era-')) && withinScreens(box.setFromObject(mesh), screens);
    if (!copies.length && !inRooms) continue;

    const parent = mesh.parent!;
    const at = parent.children.indexOf(mesh);
    const lod = new Detail();
    lod.name = mesh.name;
    const { sourceId } = marksOf(mesh);
    // A merged mesh finds its own entry, which a tag above it would hide where there is none.
    if (sourceId && !(mesh instanceof Merged)) lod.userData.sourceId = sourceId;
    const plain = copies.map(({ shape }) => reshaped(mesh, shape));
    lod.addLevel(mesh, 0);
    plain.forEach((copy, n) => lod.addLevel(copy, copies[n]!.from));
    parent.add(lod);
    // In the place of the mesh, so that the order of drawing stays.
    parent.children.splice(at, 0, parent.children.pop()!);
  }
  holdSheer(root);
}

/**
 * The contact shade leaves smoke, flames and oil out of its depth picture by hiding their meshes. But every picture asks
 * an LOD for its level again, and that shows the mesh once more: its bare quads would stand there as a black wall. So
 * give such a mesh a holder. The LOD shows and hides the holder, and the mesh below it stays as the contact shade left it.
 */
function holdSheer(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o as THREE.LOD).isLOD) return;
    for (const level of (o as THREE.LOD).levels) {
      const mesh = level.object;
      if (!isMesh(mesh) || ![mesh.material].flat().some((m) => m.transparent || !m.depthWrite)) continue;
      const holder = new THREE.Group();
      holder.name = mesh.name;
      holder.visible = mesh.visible;
      mesh.visible = true;
      // In the place of the mesh, so that the order of drawing stays.
      o.children[o.children.indexOf(mesh)] = holder;
      holder.parent = o;
      mesh.parent = null;
      holder.add(mesh);
      level.object = holder;
    }
  });
}

/** Whether a box lies in the house. It is in metres, or `unit` is the length of an amah in its own measure. */
function withinScreens({ min, max }: THREE.Box3, { x0, x1, half, top }: Screens, unit = AMAH): boolean {
  return min.x > x0 * unit && max.x < x1 * unit && min.z > -half * unit && max.z < half * unit && max.y < top * unit;
}

/** A copy of a part with all its detail levels. The camera distance picks the level, at which its error is below a pixel. */
function copyPart(from: THREE.Object3D, scale: number): THREE.Object3D | null {
  const { detailErrors, shadowOnly, sourceId } = marksOf(from);
  if (shadowOnly) return null;
  let to: THREE.Object3D;
  if (detailErrors) {
    // The distance counts from the place of the LOD, so it has to stand at the middle of what it holds.
    const lod = new THREE.LOD();
    const centre = centreOf(from.children[0] as THREE.Mesh);
    lod.position.copy(centre);
    const stretch = from.getWorldScale(new THREE.Vector3());
    const unit = scale * Math.max(stretch.x, stretch.y, stretch.z);
    from.children.forEach((version, i) => {
      const mesh = version as THREE.Mesh;
      const copy = copyMesh(mesh, true);
      copy.position.copy(centre).negate();
      lod.addLevel(copy, (detailErrors[i]! * scale) / PIXEL);
      // A large statue has its next level far away. Plainer copies fill the gap.
      const next = detailErrors[i + 1];
      if (next === undefined || (mesh as THREE.InstancedMesh).isInstancedMesh || trianglesOf(mesh.geometry) < 6000) return;
      let last = trianglesOf(mesh.geometry);
      for (const cell of CELLS) {
        if (cell * STRAY <= detailErrors[i]! * scale || cell * STRAY * 1.5 >= next * scale) continue;
        const shape = plainer(mesh.geometry, cell / unit);
        if (trianglesOf(shape) > last * 0.66) continue;
        last = trianglesOf(shape);
        const between = reshaped(mesh, shape, true);
        between.position.copy(centre).negate();
        lod.addLevel(between, (cell * STRAY) / PIXEL);
      }
    });
    // Such a copy can be plainer than the next version of the Third model, which then has no use here.
    for (let n = 1; n < lod.levels.length;) {
      const count = (k: number): number => trianglesOf((lod.levels[k]!.object as THREE.Mesh).geometry);
      if (count(n) < count(n - 1)) n++;
      else lod.remove(lod.levels.splice(n, 1)[0]!.object);
    }
    // The Third model is seen from nearer. Small things in great numbers, such as the grapes of the vine, get a last plain shape.
    const last = from.children.at(-1) as THREE.InstancedMesh;
    if (last.isInstancedMesh && trianglesOf(last.geometry) * last.count > 4000) {
      if (!last.geometry.boundingBox) last.geometry.computeBoundingBox();
      const { min, max } = last.geometry.boundingBox!;
      const [middle, size] = [mid3(min, max), max.clone().sub(min)];
      const shape = new THREE.OctahedronGeometry(0.58).scale(size.x, size.y, size.z).translate(middle.x, middle.y, middle.z);
      if (trianglesOf(shape) < trianglesOf(last.geometry)) {
        const plain = reshaped(last, shape, true);
        plain.userData.__eraOwnedGeo = true;
        plain.position.copy(centre).negate();
        lod.addLevel(plain, Math.max(50, (detailErrors.at(-1)! * scale) / PIXEL + 1));
      }
    }
    to = lod;
  } else {
    to = isMesh(from) ? copyMesh(from, true) : new THREE.Group();
    to.position.copy(from.position);
    to.quaternion.copy(from.quaternion);
    to.scale.copy(from.scale);
    for (const child of from.children) {
      const copy = copyPart(child, scale);
      if (copy) to.add(copy);
    }
  }
  to.name = from.name;
  if (sourceId) to.userData.sourceId = sourceId;
  // Preserve Shittah variant & orientation tags when copying vessels into earlier eras.
  if (from.userData.nerMaaravi) to.userData.nerMaaravi = true;
  if (from.userData.shulchanSenifim) to.userData.shulchanSenifim = true;
  if (from.userData.kiyorSpigots) to.userData.kiyorSpigots = from.userData.kiyorSpigots;
  if (from.userData.kiyorMuchni) to.userData.kiyorMuchni = true;
  if (from.userData.menorahBase) to.userData.menorahBase = from.userData.menorahBase;
  return to;
}

/** Is in the shadow map and nowhere else: it writes neither colour nor depth. */
const CASTER = new THREE.MeshBasicMaterial({ name: 'era-figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

/** Figures bring a stand-in for their shadow, which the Third model shows in the shadow map alone. Here its material does that. */
function settleCaster(mesh: THREE.Mesh): void {
  mesh.material = CASTER;
  mesh.raycast = () => undefined;
}

/** Beyond these distances in metres a man is less than 40, 26 and 18 pixels tall, and the corners of his body merge in these cells. */
const DISTANT_MEN = [{ from: 48, cell: 0.025 }, { from: 76, cell: 0.05 }, { from: 112, cell: 0.1 }] as const;
let distantMen = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
/** What throws the shadow of a man from afar: a robe, shoulders and a head, 1.75 m high. */
const MAN_SHADOW = new THREE.LatheGeometry([[0.27, 0], [0.2, 1.0], [0.25, 1.36], [0.1, 1.5], [0.11, 1.72], [0, 1.75]].map(([r, h]) => new THREE.Vector2(r, h)), 6);

function disposeEraCachedGeos(): void {
  for (const geo of eraCachedGeos) geo.dispose();
  eraCachedGeos.clear();
  plainerShapes = new WeakMap();
  distantMen = new WeakMap();
}

/** The body of a man for a great distance. The pointer finds one garment on all of it. */
function distantMan(geometry: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const known = distantMen.get(geometry) ?? new Map<number, THREE.BufferGeometry>();
  distantMen.set(geometry, known);
  let shape = known.get(cell);
  if (shape) return shape;
  shape = simplifyGeometry(geometry, cell);
  eraCachedGeos.add(shape);
  // simplifyGeometry() already preserves typed-array storage (e.g. Uint8Array/Uint16Array) and `normalized`,
  // so never divide normalized integer skin weights in-place or they truncate to 0.
  type Range = { end: number; source?: string };
  let start = 0;
  let widest = { size: 0, source: undefined as string | undefined };
  for (const { end, source } of (geometry.userData.ranges ?? []) as Range[]) {
    if (end - start > widest.size) widest = { size: end - start, source };
    start = end;
  }
  shape.userData.ranges = [{ end: Infinity, source: widest.source }] satisfies Range[];
  shape.boundingBox = geometry.boundingBox;
  shape.boundingSphere = geometry.boundingSphere;
  known.set(cell, shape);
  return shape;
}

/** Nearer than this, in metres, a man throws the shadow of his own body and his own gesture. */
const OWN_SHADOW = 9;
/** From here on, stationary copied men render from one merged `distant-era-figures-batch` mesh instead of one SkinnedMesh each. */
const BATCH_FROM = DISTANT_MEN[0].from;
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

interface EraFarEntry {
  group: THREE.Object3D;
  man: Man;
  source: string;
  personKey: string;
  mesh: THREE.SkinnedMesh;
  geo: THREE.BufferGeometry;
  pos: Float32Array;
  nrm: Float32Array;
  col: Float32Array;
  idx: Uint32Array | Uint16Array;
  triCount: number;
}

/** Striped Avnet wool/linen linear RGB palette matching `avodahSequences.ts` (Rambam, Klei HaMikdash 8:1). */
const AVNET_LINEAR: readonly (readonly [number, number, number])[] = [
  [0.328, 0.015, 0.022], // Tola'as Shani (0x9b2129)
  [0.034, 0.080, 0.275], // Techeiles (0x34508f)
  [0.195, 0.036, 0.125], // Argaman (0x7a3563)
  [0.624, 0.546, 0.418], // Shesh (0xcfc3ad)
];
const isStaticKohenStation = (name: string): boolean => !/^(music|usher|entry|north|sing|levi)/i.test(name);

/** The shadows and batched distant bodies of all borrowed men. */
class Crowd {
  private readonly places: THREE.Matrix4[] = [];
  private caster: THREE.InstancedMesh | null = null;
  private readonly entries: EraFarEntry[] = [];
  private readonly avnetGeos = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private readonly washAvnetGeos = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private batchMesh: THREE.Mesh | null = null;
  private batchMat: THREE.Material | null = null;
  private batchSpans: { end: number; source: string; personKey: string }[] = [];
  private lastSig = '';
  private dirty = false;

  /** Harmonize distant-figure waist sash vertex colors into crisp striped Avnet bands (zero extra draw calls). */
  harmonizeAvnet(geo: THREE.BufferGeometry, stationName: string): THREE.BufferGeometry {
    if (!isStaticKohenStation(stationName)) return geo;
    const isWashing = /^wash-/i.test(stationName);
    const cache = isWashing ? this.washAvnetGeos : this.avnetGeos;
    const cached = cache.get(geo);
    if (cached) return cached;
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    const si = geo.getAttribute('skinIndex');
    if (!pos || !col || col.itemSize < 4 || !si) return geo;
    // Leaning Kiyor poses (`kiyor_washing`: lean 0.44, hipY 0.89, shift -0.18) drop the waist below [1.045, 1.21].
    let yMin = 1.045;
    let yMax = 1.21;
    const cosLean = Math.cos(0.44);
    const sinLean = Math.sin(0.44);
    if (isWashing) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const a = col.getW(i);
        const y = pos.getY(i);
        const x = pos.getX(i), z = pos.getZ(i);
        if (a < 0.25 && si.getX(i) === 0 && y >= 0.65 && y <= 1.25 && x * x + z * z > 0.0036) {
          const proj = y * cosLean + z * sinLean;
          if (proj < lo) lo = proj;
          if (proj > hi) hi = proj;
        }
      }
      if (hi - lo > 0.04) {
        yMin = lo;
        yMax = hi;
      }
    }
    const span = Math.max(0.05, yMax - yMin);
    const nextCol = new Float32Array(pos.count * 4);
    let touched = false;
    for (let i = 0; i < pos.count; i++) {
      const r = col.getX(i), g = col.getY(i), b = col.getZ(i), a = col.getW(i);
      const y = pos.getY(i);
      const x = pos.getX(i), z = pos.getZ(i);
      const coord = isWashing ? (y * cosLean + z * sinLean) : y;
      const inY = isWashing ? (y >= 0.65 && y <= 1.25 && coord >= yMin && coord <= yMax) : (y >= 1.045 && y <= 1.21);
      // Bone 0 is `body`; `MATTE` (a < 0.25) inside the wrapAvnet belt band excludes linen robes (0.5) & metal (1.0).
      if (a < 0.25 && si.getX(i) === 0 && inY && x * x + z * z > 0.0036) {
        const lum = Math.max(0.55, Math.min(1.18, (r * 0.299 + g * 0.587 + b * 0.114) * 2.1));
        const band = Math.floor(((coord - yMin) / span) * 12) & 3;
        const [br, bg, bb] = AVNET_LINEAR[band]!;
        nextCol[i * 4] = Math.min(1, br * lum);
        nextCol[i * 4 + 1] = Math.min(1, bg * lum);
        nextCol[i * 4 + 2] = Math.min(1, bb * lum);
        nextCol[i * 4 + 3] = a;
        touched = true;
      } else {
        nextCol[i * 4] = r;
        nextCol[i * 4 + 1] = g;
        nextCol[i * 4 + 2] = b;
        nextCol[i * 4 + 3] = a;
      }
    }
    if (!touched) {
      cache.set(geo, geo);
      return geo;
    }
    const clone = geo.clone();
    clone.setAttribute('color', new THREE.Float32BufferAttribute(nextCol, 4));
    cache.set(geo, clone);
    return clone;
  }

  dispose(): void {
    for (const [src, cloned] of this.avnetGeos) {
      if (cloned !== src) cloned.dispose();
    }
    this.avnetGeos.clear();
    for (const [src, cloned] of this.washAvnetGeos) {
      if (cloned !== src) cloned.dispose();
    }
    this.washAvnetGeos.clear();
    this.entries.length = 0;
    this.places.length = 0;
    this.batchSpans = [];
    this.batchMat = null;
    this.caster = null;
    this.batchMesh = null;
  }

  /** He stands in his place now. Returns his number. */
  join(man: THREE.Object3D): number {
    man.updateMatrix();
    return this.places.push(man.matrix.clone()) - 1;
  }

  /** Register a copied man's simplified distant SkinnedMesh to be merged into one draw call at >= BATCH_FROM m. */
  registerBatch(group: THREE.Object3D, man: Man, mesh: THREE.SkinnedMesh, geo: THREE.BufferGeometry): void {
    const src = (group.userData.sourceId as string | undefined) ?? 'kohen_hedyot';
    const personKey = (group.userData.personKey as string | undefined) ?? `kohen:${group.name}`;
    if (!this.batchMat) this.batchMat = Array.isArray(mesh.material) ? (mesh.material[0] ?? null) : mesh.material;
    this.entries.push({
      group, man, source: src, personKey, mesh, geo,
      pos: new Float32Array(0), nrm: new Float32Array(0), col: new Float32Array(0),
      idx: new Uint16Array(0), triCount: 0,
    });
    man.hasBatch = true;
    man.batched = true;
  }

  get sharedBatchMaterial(): THREE.Material | null { return this.batchMat; }

  /** Whether the man with this number throws his own shadow. A man who is not there throws none. */
  release(i: number, own: boolean): void {
    if (!this.caster) return;
    this.caster.setMatrixAt(i, own ? NOWHERE : this.places[i]!);
    this.caster.instanceMatrix.needsUpdate = true;
  }

  markBatchDirty(): void {
    this.dirty = true;
  }

  rebuildBatch(force = false): void {
    if (!this.batchMesh) return;
    if (!force && !this.dirty) return;
    this.dirty = false;
    let sig = '';
    const active: EraFarEntry[] = [];
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i]!;
      if (e.triCount > 0 && e.group.visible && e.man.visible && e.man.batched) {
        active.push(e);
        sig += `${i},`;
      }
    }
    if (!force && sig === this.lastSig) return;
    this.lastSig = sig;
    if (!active.length) {
      this.batchMesh.visible = false;
      this.batchSpans = [];
      return;
    }
    let totalVerts = 0;
    let totalIdx = 0;
    for (const e of active) {
      totalVerts += e.pos.length / 3;
      totalIdx += e.idx.length;
    }
    const pos = new Float32Array(totalVerts * 3);
    const nrm = new Float32Array(totalVerts * 3);
    const col = new Float32Array(totalVerts * 4);
    const idx = new Uint32Array(totalIdx);
    const spans: { end: number; source: string; personKey: string }[] = [];
    let vOff = 0;
    let iOff = 0;
    for (const e of active) {
      pos.set(e.pos, vOff * 3);
      nrm.set(e.nrm, vOff * 3);
      col.set(e.col, vOff * 4);
      for (let k = 0; k < e.idx.length; k++) idx[iOff + k] = e.idx[k]! + vOff;
      vOff += e.pos.length / 3;
      iOff += e.idx.length;
      spans.push({ end: iOff / 3, source: e.source, personKey: e.personKey });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    this.batchMesh.geometry.dispose();
    this.batchMesh.geometry = geo;
    this.batchSpans = spans;
    this.batchMesh.visible = true;
  }

  finish(into: THREE.Object3D, joints: readonly (readonly [from: THREE.Object3D, to: THREE.Object3D])[]): void {
    if (this.places.length) {
      this.caster = shadowOf(MAN_SHADOW, this.places);
      this.caster.userData.__eraSharedGeo = true;
      into.add(this.caster);
    }
    if (!this.entries.length || !this.batchMat) return;
    // Sync initial joint poses once so baked distant bodies match the exact standing gesture.
    for (const [from, to] of joints) {
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
      to.scale.copy(from.scale);
    }
    into.updateMatrixWorld(true);
    const invInto = new THREE.Matrix4().copy(into.matrixWorld).invert();
    const boneMat = new THREE.Matrix4();
    const skinMat = new THREE.Matrix4();
    const nrmMat = new THREE.Matrix3();
    const v = new THREE.Vector3();
    for (const e of this.entries) {
      const skel = e.mesh.skeleton;
      skel.update();
      const bm = skel.boneMatrices;
      const srcPos = e.geo.getAttribute('position');
      const srcNrm = e.geo.getAttribute('normal');
      const srcCol = e.geo.getAttribute('color');
      const srcSi = e.geo.getAttribute('skinIndex');
      const srcSw = e.geo.getAttribute('skinWeight');
      const srcIdx = e.geo.index;
      if (!bm || !srcPos || !srcNrm || !srcCol || !srcSi || !srcSw || !srcIdx) continue;
      // skel.boneMatrices already contains bone.matrixWorld * boneInverses (world space),
      // so transform directly by invInto without premultiplying e.mesh.matrixWorld a second time.
      const count = srcPos.count;
      const pos = new Float32Array(count * 3);
      const nrm = new Float32Array(count * 3);
      const col = new Float32Array(count * 4);
      const hasAlpha = srcCol.itemSize >= 4;
      for (let i = 0; i < count; i++) {
        const sArr = skinMat.elements;
        sArr.fill(0);
        let wSum = 0;
        for (let k = 0; k < 4; k++) {
          const w = srcSw.getComponent(i, k);
          if (w <= 0) continue;
          const b = srcSi.getComponent(i, k);
          boneMat.fromArray(bm, b * 16);
          const bArr = boneMat.elements;
          for (let j = 0; j < 16; j++) sArr[j] = sArr[j]! + bArr[j]! * w;
          wSum += w;
        }
        if (wSum <= 1e-6) skinMat.copy(invInto);
        else skinMat.premultiply(invInto);
        v.fromBufferAttribute(srcPos, i).applyMatrix4(skinMat);
        pos[i * 3] = v.x;
        pos[i * 3 + 1] = v.y;
        pos[i * 3 + 2] = v.z;
        nrmMat.getNormalMatrix(skinMat);
        v.fromBufferAttribute(srcNrm, i).applyMatrix3(nrmMat);
        if (v.lengthSq() > 1e-12) v.normalize();
        else v.set(0, 1, 0);
        nrm[i * 3] = v.x;
        nrm[i * 3 + 1] = v.y;
        nrm[i * 3 + 2] = v.z;
        col[i * 4] = srcCol.getX(i);
        col[i * 4 + 1] = srcCol.getY(i);
        col[i * 4 + 2] = srcCol.getZ(i);
        col[i * 4 + 3] = hasAlpha ? srcCol.getW(i) : 0;
      }
      e.pos = pos;
      e.nrm = nrm;
      e.col = col;
      e.idx = srcIdx.array instanceof Uint32Array ? srcIdx.array.slice() : new Uint16Array(srcIdx.array);
      e.triCount = e.idx.length / 3;
      // Hide individual SkinnedMesh levels while initially batched.
      for (const lvl of e.man.levels) lvl.object.visible = false;
    }
    const batch = new THREE.Mesh(new THREE.BufferGeometry(), this.batchMat);
    batch.name = 'distant-era-figures-batch';
    batch.castShadow = false;
    batch.receiveShadow = true;
    batch.visible = false;
    batch.raycast = (raycaster, hits) => {
      const first = hits.length;
      THREE.Mesh.prototype.raycast.call(batch, raycaster, hits);
      let nearest: THREE.Intersection | null = null;
      for (let i = first; i < hits.length; i++) if (!nearest || hits[i]!.distance < nearest.distance) nearest = hits[i]!;
      if (!nearest) return;
      const face = nearest.faceIndex ?? 0;
      const hitSpan = this.batchSpans.find(({ end }) => face < end);
      if (hitSpan?.source) tagSource(batch, hitSpan.source);
      else delete batch.userData.sourceId;
      if (hitSpan?.personKey) batch.userData.personKey = hitSpan.personKey;
      else delete batch.userData.personKey;
    };
    this.batchMesh = batch;
    into.add(batch);
    this.rebuildBatch(true);
  }
}

/** The body of one man of the crowd, with its versions for each distance. */
class Man extends THREE.LOD {
  private own = false;
  private parked = false;
  get isParked(): boolean { return this.parked; }
  place = -1;
  hasBatch = false;
  batched = false;

  /** A man whose Avodah is not at this hour leaves the crowd shadow and distant batch too. */
  park(away: boolean): void {
    this.parked = away;
    if (this.place >= 0) this.crowd.release(this.place, away || this.own);
    if (this.hasBatch) this.crowd.markBatchDirty();
  }

  constructor(private readonly crowd: Crowd) { super(); }

  override update(camera: THREE.Camera): void {
    super.update(camera);
    const dist = this.levels[this.getCurrentLevel()]!.distance;
    const own = dist < OWN_SHADOW;
    if (own !== this.own && this.place >= 0) {
      this.own = own;
      this.crowd.release(this.place, this.parked || own);
    }
    if (!this.hasBatch) return;
    const isFar = dist >= BATCH_FROM;
    if (isFar !== this.batched) {
      this.batched = isFar;
      this.crowd.markBatchDirty();
    }
    if (this.batched) {
      for (let i = 0; i < this.levels.length; i++) this.levels[i]!.object.visible = false;
    }
  }
}

/** A copied man, with the joints that follow those of the man he was copied from. */
interface Double { group: THREE.Group; body: Man | null; joints: readonly (readonly [from: THREE.Object3D, to: THREE.Object3D])[] }

/** A second man with the same body, garments and gestures. Only his joints are new. */
function copyFigure(from: THREE.Object3D, crowd: Crowd): Double {
  const group = new THREE.Group();
  let man: Man | null = null;
  group.name = from.name;
  group.scale.copy(from.scale);
  Object.assign(group.userData, from.userData);
  // His own box is measured when he stands in his place.
  delete marksOf(group).worldBounds;
  const twin = new Map<THREE.Object3D, THREE.Object3D>();
  const copyJoint = (joint: THREE.Object3D): THREE.Object3D => {
    const to = new THREE.Bone();
    to.name = joint.name;
    twin.set(joint, to);
    for (const child of joint.children) to.add(copyJoint(child));
    return to;
  };
  for (const child of from.children) if ((child as THREE.Bone).isBone) group.add(copyJoint(child));
  const skeletons = new Map<THREE.Skeleton, THREE.Skeleton>();
  const copyLevel = (part: THREE.Object3D): THREE.Object3D => {
    const source = part as THREE.SkinnedMesh;
    let to: THREE.Object3D;
    if (source.isSkinnedMesh) {
      let skeleton = skeletons.get(source.skeleton);
      if (!skeleton) {
        skeleton = new THREE.Skeleton(source.skeleton.bones.map((bone) => twin.get(bone) as THREE.Bone), source.skeleton.boneInverses);
        skeletons.set(source.skeleton, skeleton);
      }
      const mat = Array.isArray(source.material) ? source.material[0] : source.material;
      const geo = mat && mat.name === 'distant-figure' ? crowd.harmonizeAvnet(source.geometry, from.name) : source.geometry;
      const mesh = new THREE.SkinnedMesh(geo, source.material);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.boundingBox = source.boundingBox!.clone();
      mesh.boundingSphere = source.boundingSphere!.clone();
      // The folds of his cloth move with those of the other man.
      mesh.morphTargetInfluences = source.morphTargetInfluences;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      // Finds the garment under the pointer. See FigureMesh in kohanim.ts.
      mesh.raycast = source.raycast;
      if (marksOf(source).shadowOnly) settleCaster(mesh);
      to = mesh;
    } else {
      to = new THREE.Group();
      to.visible = part.visible;
      for (const child of part.children) to.add(copyLevel(child));
    }
    to.name = part.name;
    return to;
  };
  for (const child of from.children) {
    const body = child as THREE.LOD;
    if (!body.isLOD) continue;
    const lod = man = new Man(crowd);
    lod.name = body.name;
    for (const { object, distance } of body.levels) {
      const level = copyLevel(object);
      // From here on the crowd throws his shadow.
      if (distance >= OWN_SHADOW) {
        const casters: THREE.Object3D[] = [];
        level.traverse((o) => {
          o.castShadow = false;
          if ((o as THREE.Mesh).material === CASTER) casters.push(o);
        });
        for (const caster of casters) caster.removeFromParent();
      }
      lod.addLevel(level, distance);
    }
    // Keep Sanctuary-interior Kohanim (tending Menorah/Shulchan) at full hero detail; batch only exterior crowds.
    const keepHero = from.name === 'lights' || from.name === 'bread';
    // The Third model has no people as far from the eye as these.
    let batchCandidate: { mesh: THREE.SkinnedMesh; geo: THREE.BufferGeometry } | null = null;
    if (!keepHero) {
      for (const { from: distance, cell } of DISTANT_MEN) {
        const far = copyLevel(body.levels.at(-1)!.object);
        far.traverse((o) => {
          if (!isMesh(o)) return;
          const simplified = distantMan(o.geometry, cell);
          const mat = Array.isArray(o.material) ? o.material[0] : o.material;
          o.geometry = mat && mat.name === 'distant-figure' ? crowd.harmonizeAvnet(simplified, from.name) : simplified;
          o.castShadow = false;
          if (!batchCandidate && cell === 0.05 && (o as THREE.SkinnedMesh).isSkinnedMesh) {
            batchCandidate = { mesh: o as THREE.SkinnedMesh, geo: o.geometry };
          }
        });
        lod.addLevel(far, distance);
      }
    }
    if (batchCandidate) {
      const { mesh, geo } = batchCandidate as { mesh: THREE.SkinnedMesh; geo: THREE.BufferGeometry };
      crowd.registerBatch(group, lod, mesh, geo);
    }
    group.add(lod);
  }
  return { group, body: man, joints: [...twin] };
}

/** The only shape of Lechem HaPanim that an earlier era shows (`sacredVessels.ts` builds `rambam_box` and `rashi_boat`). */
const DEFAULT_LECHEM_SHAPE = 'rambam_box';

/** What the eras borrow: materials, the parts of the Third model, and its people. */
class Store {
  private bent: THREE.Object3D[] | null = null;
  private rooms: RoomMats | null = null;

  constructor(
    readonly library: MaterialLibrary,
    readonly m: Mats,
    private readonly roots: readonly THREE.Object3D[],
    readonly options: TempleErasOptions,
  ) {}

  get room(): RoomMats { return (this.rooms ??= roomMats(this.m, this.roots)); }

  /** The parts of the Third model with these names. */
  parts(...names: string[]): THREE.Object3D[] {
    const found: THREE.Object3D[] = [];
    for (const name of names) {
      const before = found.length;
      for (const root of this.roots) {
        // Never borrow alternate Shittah variants (e.g. kevesh_east or menorah_curved) into earlier eras.
        if (root.name === 'Shittah variants') continue;
        root.traverse((o) => {
          if (o.name !== name || !marksOf(o).sourceId) return;
          // The Third model builds two groups of loaves, box and boat, one of them hidden. A copy ignores visibility, so
          // take the default shape alone, whatever the last Shittah choice left shown. Twelve loaves a table, not twenty-four.
          const shape = o.userData.lechemShape as string | undefined;
          if (shape !== undefined && shape !== DEFAULT_LECHEM_SHAPE) return;
          if (o.userData.aronPoles !== undefined && o.userData.aronPoles !== 'rashi_long') return;
          if (o.userData.menorahBase !== undefined && o.userData.menorahBase !== 'rambam_tripod') return;
          if (o.userData.shulchanMisgeres !== undefined && o.userData.shulchanMisgeres !== 'rambam_below') return;
          found.push(o);
        });
      }
      if (found.length === before) throw new Error(`The Third model has no part named "${name}"`);
    }
    return found;
  }

  person(station: string): THREE.Object3D | null {
    return this.options.kohanimGroup?.children.find((o) => o.name === station) ?? null;
  }

  /** The Menorah with round branches, in the place of that of the Third model. Built when it is first asked for. */
  get curvedMenorah(): THREE.Object3D[] {
    if (!this.bent) {
      const { workshop, finish } = createWorkshop(this.library, 'Menorah with round branches');
      buildLampstand(workshop, roundBranch);
      const { group } = finish();
      group.updateMatrixWorld(true);
      this.bent = [];
      group.traverse((o) => {
        if (!marksOf(o).sourceId) return;
        if (o.userData.menorahBase !== undefined && o.userData.menorahBase !== 'rambam_tripod') return;
        this.bent!.push(o);
      });
    }
    return this.bent;
  }

  dispose(): void {
    if (this.bent) {
      const geos = new Set<THREE.BufferGeometry>();
      for (const obj of this.bent) {
        obj.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.geometry) geos.add(mesh.geometry);
        });
      }
      for (const geo of geos) geo.dispose();
      this.bent = null;
    }
    this.rooms = null;
    this.m.dispose();
  }
}

/** A quarter of an ellipse from the shaft to the lamp, as in `shittahVisuals.ts`. */
class RoundBranch extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly from: V3, private readonly to: V3) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [x, y, z] = this.from;
    const a = (t * Math.PI) / 2;
    return target.set(x, y + (this.to[1] - y) * (1 - Math.cos(a)), z + (this.to[2] - z) * Math.sin(a));
  }
}
const roundBranch: BranchPath = ({ start, end }) => new RoundBranch(start, end);

// ---------------------------------------------------------------------------
// One era under construction
// ---------------------------------------------------------------------------

interface BuiltEra {
  group: THREE.Group;
  /** The part of `group` that takes the place of the hills of Yerushalayim, if the era was elsewhere. */
  land: THREE.Object3D | null;
  /** The excavation exhibit of the era, in world metres. See `TempleErasOptions.surveyRoot`. */
  survey?: THREE.Group;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  applyShittah: (options: ShittahOptions) => void;
  /** Toggle late-monarchy Broad Wall context structures (Givati Channel 4473 & courtyard house). */
  setBroadWall?: (on: boolean) => void;
  /** Stands before the golden altar on every day without a guided sequence. */
  kohenGadol: THREE.Group | null;
  /** Station IDs borrowed from the Third Temple kohanim cast (so only those need animation while this era is active). */
  borrowedStations: ReadonlySet<string>;
  /** While a guided sequence shows its own Kohen Gadol, the one of the era stands aside. */
  setHoldGadol: (hold: boolean) => void;
  /** Hide the copies of the stations in `dormant`, and the Kohen Gadol when his Avodah is not at this hour. */
  syncAvodah: (dormant: ReadonlySet<string>) => void;
  /** World-space position of a station copy (or the era's Kohen Gadol). */
  getStationWorldPos: (stationId: string, out: THREE.Vector3) => boolean;
  /** Thoroughly dispose all era-owned geometries, InstancedMeshes, lights, and era-specific materials. */
  dispose: () => void;
}

/** Scale of the flames on the lampstands. */
const FLAME = 0.86;
/** The wick of a lamp in amos, with the seed and the lean of its flame. */
interface Flame { p: V3; seed: number; lean: readonly [number, number]; /** The middle lamp (Ner HaMa'aravi) of its stand. */ middle?: boolean }

/** All flames of an era in two draws, one for the flames and one for their glow. Each still has its own flicker and lean. */
function flameBatch(flames: readonly Flame[]): AnimatedEffect {
  const effect = createMenorahFlame(FLAME);
  const [body, halo] = effect.object.children[0]!.children as [THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>];
  const size = effect.object.children[0]!.scale.x;
  const patch = (text: string, swaps: readonly (readonly [string, string])[]): string => swaps.reduce((code, [from, to]) => {
    if (!code.includes(from)) throw new Error(`The shader of the lamps has no "${from}"`);
    return code.replaceAll(from, to);
  }, text);
  body.material.vertexShader = patch(body.material.vertexShader, [
    ['uniform float uSeed;', 'attribute float aSeed;'], ['uniform vec2 uTilt;', 'attribute vec2 aTilt;'],
    ['uSeed', 'aSeed'], ['uTilt', 'aTilt'], ['modelViewMatrix', 'modelViewMatrix * instanceMatrix'],
  ]);
  // The same flicker as `createMenorahFlame` gives to one lamp.
  halo.material.uniforms.uTime = body.material.uniforms.uTime!;
  halo.material.vertexShader = patch(halo.material.vertexShader, [
    ['uniform float uSize;', 'uniform float uSize;\nuniform float uTime;\nattribute float aSeed;\nvarying float vFlicker;'],
    ['void main() {', `void main() {
  float s = aSeed * 12.9898;
  vFlicker = 1.0 + 0.12 * (0.5 * sin(uTime * 7.3 + s) + 0.3 * sin(uTime * 13.7 + s * 1.7) + 0.2 * sin(uTime * 23.1 + s * 2.3));`],
    ['modelViewMatrix', 'modelViewMatrix * instanceMatrix'], ['length(modelMatrix[1].xyz)', 'length((modelMatrix * instanceMatrix)[1].xyz)'],
  ]);
  halo.material.fragmentShader = patch(halo.material.fragmentShader, [['uniform float uFlicker;', 'varying float vFlicker;'], ['uFlicker', 'vFlicker']]);

  const seeds = new THREE.InstancedBufferAttribute(Float32Array.from(flames, ({ seed }) => seed), 1);
  const tilts = new THREE.InstancedBufferAttribute(Float32Array.from(flames.flatMap(({ lean }) => lean)), 2);
  const places = flames.map(({ p }) => mx([p[0] * AMAH, p[1] * AMAH, p[2] * AMAH], [0, 0, 0], [size, size, size]));
  const many = ({ geometry, material, renderOrder }: THREE.Mesh, name: string): THREE.InstancedMesh => {
    geometry.setAttribute('aSeed', seeds);
    geometry.setAttribute('aTilt', tilts);
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    places.forEach((place, i) => mesh.setMatrixAt(i, place));
    mesh.computeBoundingSphere();
    mesh.renderOrder = renderOrder;
    mesh.name = name;
    return mesh;
  };
  const near = many(body, 'lamp flames');
  // The middle lamp of each stand keeps its home, so a turned stand can put its flame and halo back to the west of the bowl.
  const middles = flames.flatMap(({ middle }, i) => (middle ? [i] : []));
  const homeMatrices = Float32Array.from(near.instanceMatrix.array);
  const homeTilts = Float32Array.from(tilts.array);
  const remember = (mesh: THREE.Object3D, kind: 'flames' | 'halos'): void => {
    Object.assign(mesh.userData, { nerMaaraviInstances: middles, homeMatrices, homeTilts, flameBatch: kind });
  };
  remember(near, 'flames');
  // Fewer rings and sides of the flame, over the same corners.
  const { heightSegments, sides } = { heightSegments: 22, sides: 20 };
  const ring = heightSegments + 1;
  const through = (across: number, heights: readonly number[]): THREE.BufferGeometry => {
    const plain = new THREE.BufferGeometry();
    for (const [key, attribute] of Object.entries(body.geometry.attributes)) plain.setAttribute(key, attribute);
    plain.setIndex(range(sides / across).flatMap((i) => heights.slice(1).flatMap((to, j) => {
      const [side, next] = [i * across * ring, (i + 1) * across * ring];
      const from = heights[j]!;
      return [side + from, next + from, side + to, next + to, side + to, next + from];
    })));
    return plain;
  };
  const lod = new Detail();
  lod.name = 'lamp flames';
  lod.addLevel(near, 0);
  // These levels share the instance buffer of `near`, and so the tags are theirs too.
  for (const [shape, from] of [[through(2, [0, 2, 4, 7, 10, 14, 18, heightSegments]), 3.5], [through(4, [0, 3, 6, 10, 14, 18, heightSegments]), 13]] as const) {
    const level = reshaped(near, shape);
    remember(level, 'flames');
    lod.addLevel(level, from);
  }
  const glow = many(halo, 'glow of the lamps');
  remember(glow, 'halos');
  const object = new THREE.Group();
  object.name = 'lamps';
  object.add(lod, glow);
  return { ...effect, object, light: null };
}

/** Where a copy stands, in amos: the point that its anchor comes to. */
interface Spot { at: V3; yaw?: number }

/** A part of an era: its group in metres, its solids in amos, which are scaled when the era is finished, and the shadows of both. */
interface Site { readonly group: THREE.Group; readonly solids: THREE.Group; readonly kit: Kit; readonly shade: Shade }

/** Cached eras stay attached for reuse. Three normally visits even invisible
 * subtrees on every frame. Honour forced refreshes, including initial placement. */
class EraSite extends THREE.Group {
  override updateMatrixWorld(force?: boolean): void {
    if (this.visible || force) super.updateMatrixWorld(force);
  }
}

function siteOf(name: string): Site {
  const [group, solids] = [new EraSite(), new THREE.Group()];
  group.name = name;
  solids.name = `${name} solids`;
  group.add(solids);
  return { group, solids, kit: new Kit(solids), shade: new Shade() };
}

/** West of this, in amos, lies the Kodesh HaKodashim of each era. */
const DEVIR = -119.5;

class Workshop {
  private readonly home: Site;
  /** The country round the sanctuary, for an era that was not in Yerushalayim. */
  private land: Site | null = null;
  /** The sanctuary roof / Aliyah / upper ceiling group, tagged with `userData.sanctuaryRoof = true` for lazy cutaway. */
  private roofSite: Site | null = null;
  /** One reading of a disputed plan each, under the name by which `shittahVisuals.ts` shows and hides it. */
  private readonly variants = new Map<string, { site: Site; roof: boolean; parent: Site }>();
  /** Where things are added now. */
  private site: Site;
  m: Mats;
  kohenGadol: THREE.Group | null = null;
  private kohenGadolBuilt: { dispose?: () => void } | null = null;
  private lastShittah: ShittahOptions = DEFAULT_SHITTAH;
  private readonly borrowedStations = new Set<string>();
  /** Every copy of a station, so that one at the wrong hour of the day can be taken away from all its places. */
  private readonly doubles: { station: string; group: THREE.Group; body: Man | null }[] = [];
  private readonly ownedEffects: THREE.Object3D[] = [];
  readonly ownedTextures: THREE.Texture[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly effects: AnimatedEffect[] = [];
  private readonly updates: { update(elapsed: number): void }[] = [];
  private readonly joints: Double['joints'][number][] = [];
  private readonly lampstands: { spots: readonly Spot[]; source: string }[] = [];
  private readonly flames: Flame[] = [];
  private readonly variantFlames = new Map<string, Flame[]>();
  private readonly variantLightEffects = new Map<string, AnimatedEffect[]>();
  private sharedHearthMat: THREE.MeshStandardMaterial | null = null;
  private readonly hearthSolids: THREE.Mesh[] = [];
  private readonly nightGlowParts: THREE.BufferGeometry[] = [];
  private nightGlowMesh: THREE.Mesh | null = null;
  private nightGlowMat: THREE.MeshBasicMaterial | null = null;
  /** Lampstands with straight branches, and those with round ones once they were asked for. */
  private readonly straight = new THREE.Group();
  private round: THREE.Group | null = null;
  private pool: AnimatedMaterial<THREE.MeshPhysicalMaterial> | null = null;
  /** The walls and curtains of the House, where they spare detail on what they hide. */
  screens: Screens | null = null;
  /** The walls of the courts, for the batches that are added after them. */
  courts: readonly Court[] = [];
  private readonly crowd = new Crowd();

  constructor(readonly store: Store, name: string) {
    this.m = store.m;
    this.home = this.site = siteOf(name);
    this.straight.name = 'era_menorah_straight';
    this.group.add(this.straight);
  }

  get group(): THREE.Group { return this.site.group; }
  get solids(): THREE.Group { return this.site.solids; }
  get kit(): Kit { return this.site.kit; }
  private get shade(): Shade { return this.site.shade; }
  /** True when Bayis Sheni/Ezra displays the opposite-folded double Parochos (Amah Traksin). */
  isDoubleParoches(): boolean { return this.lastShittah.sheniParochesCount !== 'r_yose_single'; }

  /** What `build` adds belongs to another country, which takes the place of the hills of Yerushalayim. */
  abroad(build: () => void): void {
    const here = this.site;
    this.site = this.land ??= siteOf(`land of ${this.home.group.name}`);
    build();
    this.site = here;
  }

  /**
   * What `build` adds belongs to the removable sanctuary roof / Aliyah / upper ceiling group
   * (`userData.sanctuaryRoof = true`) so the lazy Sanctuary Cutaway can hide it cleanly.
   */
  roof(build: (rk: Kit) => void): void {
    const here = this.site;
    if (!this.roofSite) {
      this.roofSite = siteOf(`sanctuary-roof of ${this.home.group.name}`);
      this.roofSite.group.userData.sanctuaryRoof = true;
    }
    this.roofSite.kit.about(here.kit.source, () => {
      this.site = this.roofSite!;
      build(this.roofSite!.kit);
      this.site = here;
    });
  }

  /**
   * What `build` adds belongs to one reading of a disputed plan. `shittahVisuals.ts` finds the group by `name` and shows it
   * only under that reading, with its shadows. Within `roof`, a second group of the same name goes to the removable roof.
   * Each piece here depends on a single reading, so any two groups can be switched without the other. Men do not go in:
   * their shadows are drawn with the crowd.
   */
  variant(name: string, shown: boolean, build: () => void): void {
    const here = this.site;
    const roof = here === this.roofSite || [...this.variants.values()].some((v) => v.site === here && v.roof);
    const key = `${name}${roof ? ' roof' : ''}`;
    let entry = this.variants.get(key);
    if (!entry) {
      this.variants.set(key, entry = { site: siteOf(name), roof, parent: here });
      entry.site.group.visible = shown;
    }
    const { site } = entry;
    site.kit.about(here.kit.source, () => {
      this.site = site;
      build();
      this.site = here;
    });
  }

  /** Track a locally cloned material (e.g. TB_NO_POINT_LIGHTS outdoor variant) so BuiltEra.dispose() frees it. */
  ownMaterial<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  /**
   * Clone a MeshStandardMaterial with TB_NO_POINT_LIGHTS for strictly exterior geometry while
   * preserving its name, tileMeters, ROOM_TILES entry, shader program cache key, and era disposal.
   */
  noPointLights<T extends THREE.Material>(src: T): T {
    if (!(src instanceof THREE.MeshStandardMaterial)) return src;
    if (src.defines && 'TB_NO_POINT_LIGHTS' in src.defines) return src;
    const std: THREE.MeshStandardMaterial = src;
    const copy = this.ownMaterial(copyProgram(std.clone(), std));
    copy.name = std.name;
    copy.userData = { ...std.userData };
    copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
    const tile = ROOM_TILES.get(std);
    if (tile) ROOM_TILES.set(copy, tile);
    return copy as unknown as T;
  }

  /** Link everything that `build` adds to one entry of `data/sources.ts`. */
  about(source: string, build: () => void): void { this.kit.about(source, build); }

  /**
   * Queue a zero-PointLight additive 4-ring Gaussian floor glow pool (amos).
   * All pools in an era merge into one draw call and fade in only at twilight/night via `setAtmosphere`.
   */
  addNightFloorGlow(
    cx: number,
    y: number,
    cz: number,
    rx: number,
    rz: number = rx,
    rgb: readonly [number, number, number] = [0.42, 0.18, 0.045],
    inner = 0,
  ): void {
    this.nightGlowParts.push(gaussianFloorGlow(cx, y, cz, rx, rz, rgb, inner));
  }

  /** Register a per-frame updater (e.g. animated shader water material). */
  addUpdate(item: { update(elapsed: number): void }): void {
    this.updates.push(item);
  }

  /** Place an animated sculptural group at `p` in amos and register its per-frame updater. */
  animate(object: THREE.Object3D, p: V3, tick: (elapsed: number) => void): void {
    object.position.set(p[0] * AMAH, p[1] * AMAH, p[2] * AMAH);
    this.group.add(object);
    this.updates.push({ update: tick });
  }

  /** Place an effect at `p` in amos. The factories already work in metres. */
  fx(effect: AnimatedEffect, p: V3, range = 0): AnimatedEffect {
    effect.object.position.set(p[0] * AMAH, p[1] * AMAH, p[2] * AMAH);
    if (effect.light && range > 0) effect.light.distance = range;
    this.group.add(effect.object);
    this.effects.push(effect);
    this.ownedEffects.push(effect.object);
    this.updates.push(effect);
    return effect;
  }

  /** Warm light of lamps on gold, for the rooms of the House. The House of the Third model has the same. It casts no shadows. */
  fill(room: string, [x, y]: readonly [number, number], power: number, reach: number, decay = 1.6): void {
    const light = new THREE.PointLight('#ffc27a', power, reach, decay);
    light.name = `fill light: ${room}`;
    light.position.set(x * AMAH, y * AMAH, 0);
    this.group.add(light);
  }

  /**
   * The gold underfoot: subtle satin hammered grain with NO normalMap so lamplight never ripples into wet sand,
   * while soft roughness break-up prevents flat slate-blue sky reflections and harsh circular specular hotspots.
   */
  private floorMats: { plate: THREE.Material; seam: THREE.Material } | null = null;
  get floorGold(): { plate: THREE.Material; seam: THREE.Material } {
    if (this.floorMats) return this.floorMats;
    const source = this.store.room.floor as THREE.MeshStandardMaterial;
    const { map, roughnessMap } = getSatinGoldFloorMaps();
    const even = (name: string, shade: number, roughness: number): THREE.MeshStandardMaterial => {
      const gold = this.ownMaterial(copyProgram(source.clone(), source));
      gold.name = name;
      gold.vertexColors = false;
      // Keep normalMap null per MODELLING_LESSONS.md (avoids broad wave ripples on metallic gold floors).
      gold.normalMap = gold.aoMap = gold.metalnessMap = null;
      gold.map = map;
      gold.roughnessMap = roughnessMap;
      gold.color.copy(source.color).multiply(new THREE.Color('#f5ca68')).multiplyScalar(shade);
      gold.metalness = 0.92;
      gold.roughness = roughness;
      gold.envMapIntensity = 0.90;
      gold.emissive.setHex(0x000000);
      gold.emissiveIntensity = 0;
      registerInteriorEnvMaterial(gold, 'heichal');
      return gold;
    };
    return (this.floorMats = { plate: even('era-floor-plate', 1, 0.34), seam: even('era-floor-seam', 0.82, 0.40) });
  }

  /** Continuous seamless gold-plated cedar floor (I Melachim 6:30 · Middos 4:1). */
  goldFloor(x0: number, x1: number, y0: number, y1: number, half: number): void {
    const { kit: k, floorGold: { plate } } = this;
    k.slab(plate, x0, x1, y0, y1, -half, half);
  }

  /** A wood fire of `radius` amos: charred logs on a bed of ash and coals. Flames and smoke let a click through. */
  fire(p: V3, radius: number, options: { smokeHeight?: number; seed: number; range?: number; maarachahIndex?: number }): THREE.Object3D {
    const { smokeHeight, seed, range = 0, maarachahIndex } = options;
    const effect = this.fx(createAltarFireSystem(AMAH * radius, { smokeHeight, smoke: smokeHeight !== undefined, logs: true, lean: true, light: range > 0, seed }), p, AMAH * range);
    const toggleableMaarachah = maarachahIndex !== undefined && maarachahIndex >= 2;
    if (maarachahIndex !== undefined) {
      effect.object.userData.altarMaarachahIndex = maarachahIndex;
      if (maarachahIndex >= 3) effect.object.visible = false;
    }
    const { source } = this.kit;
    const solids: THREE.Mesh[] = [];
    effect.object.traverse((o) => { if (isMesh(o) && !(o.material as THREE.Material).transparent) solids.push(tagSource(o, source)); });
    if (!solids.length) return effect.object;
    // A plain heap throws the shadow of the wood, the ash and the coals.
    for (const solid of solids) {
      solid.castShadow = false;
      // Black wood and grey ash behind flames: the eye does not rest on one log.
      marksOf(solid).pixel = ROW_PIXEL;
      if (solid.name === 'logs' && solid.material instanceof THREE.MeshStandardMaterial) {
        // Share 1 altar hearth material & use leaner log cylinder tessellation across fires (-2 calls, -18k tris in bayis_sheni).
        if (!this.sharedHearthMat) {
          this.sharedHearthMat = this.ownMaterial(solid.material);
        } else if (solid.material !== this.sharedHearthMat) {
          solid.material.dispose();
          solid.material = this.sharedHearthMat;
        }
        const prev = solid.geometry;
        solid.geometry = leanHearthGeometry(seed);
        prev.dispose();
        if (!toggleableMaarachah) this.hearthSolids.push(solid);
      }
      if (solid.name === 'logs') continue;
    }
    if (!toggleableMaarachah) {
      this.cast([new THREE.CylinderGeometry(0.55 * radius, 0.75 * radius, 0.9 * radius, 10).translate(0, 0.45 * radius, 0)], [mx(p)]);
    }
    return effect.object;
  }

  /** These shapes throw their shadows from each of the places, all in amos. */
  cast(shapes: readonly THREE.BufferGeometry[], places: readonly THREE.Matrix4[], sheet = false): void {
    for (const shape of shapes) for (const place of places) this.shade.add(shape, IN_AMOS.clone().multiply(place), sheet);
  }

  /**
   * The copies give their shadows to the others of the era, from a version that is as fine as the shadow map.
   * Those in the `dark` throw none: the sun does not come behind the Paroches.
   */
  private castCopies(root: THREE.Object3D, dark: boolean): void {
    root.updateWorldMatrix(true, true);
    const cast = (mesh: THREE.Mesh): void => {
      const sheet = [mesh.material].flat().some(({ side }) => side === THREE.DoubleSide);
      const many = mesh as THREE.InstancedMesh;
      const places = many.isInstancedMesh ? range(many.count).map((i) => {
        const m = new THREE.Matrix4();
        many.getMatrixAt(i, m);
        return m.premultiply(mesh.matrixWorld);
      }) : [mesh.matrixWorld.clone()];
      for (const place of places) this.shade.add(mesh.geometry, place, sheet);
    };
    const visit = (o: THREE.Object3D): void => {
      const lod = o as THREE.LOD;
      const versions = lod.isLOD ? lod.levels.map(({ object }) => object as THREE.Mesh) : isMesh(o) ? [o] : [];
      if (versions[0]?.castShadow && !dark) cast(versions[lod.isLOD ? Math.max(0, lod.levels.findIndex(({ distance }) => distance >= (SHADOW_CELL.least * STRAY) / PIXEL)) : 0]!);
      for (const version of versions) version.castShadow = false;
      if (!lod.isLOD) o.children.forEach(visit);
    };
    visit(root);
  }

  /** One shared water surface for every basin of the era. */
  get water(): THREE.Material {
    if (!this.pool) {
      this.pool = createPropheticWaterMaterial({ mapping: 'world', scale: [3.2, 3.2], flow: [0.04, 0.06], clarity: 0.78, doubleSide: false, noPointLights: true, floorColor: '#262217' });
      this.updates.push(this.pool);
    }
    return this.pool;
  }

  /** A disc of water at height y, with its centre at (x, z). */
  basin(x: number, y: number, z: number, r: number): void {
    this.kit.add(this.water, new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, y, z), false);
  }

  /**
   * Copies of parts of the Third model. `anchor` is the point in amos that they stand on there, and
   * `at` the point where it comes to stand here. Without `source`, each part keeps its own entry.
   */
  exhibit(parts: readonly THREE.Object3D[], anchor: V3, { at, yaw = 0 }: Spot, scale: number | V3 = 1, source?: string, into = this.group): THREE.Group {
    const size: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const stand = new THREE.Group();
    stand.name = `copy: ${parts[0]!.name}`;
    stand.userData.__eraShared = true;
    stand.position.set(at[0] * AMAH, at[1] * AMAH, at[2] * AMAH);
    stand.rotation.y = yaw;
    stand.scale.set(...size);
    for (const part of parts) {
      const copy = copyPart(part, Math.max(...size));
      if (!copy) continue;
      part.updateWorldMatrix(true, false);
      part.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
      copy.position.sub(new THREE.Vector3(...anchor).multiplyScalar(AMAH));
      if (source) tagSource(copy, source);
      stand.add(copy);
    }
    into.add(stand);
    this.castCopies(stand, at[0] < DEVIR);
    return stand;
  }

  /**
   * One copy for each spot. Each picks its level of detail by its own distance, and the finest is the coarsest with an
   * error of at most `error` metres. They stand in a closed room and throw no shadows. Broad things, such as tables, keep
   * their outline when their corners merge, so with `broad` they have plainer versions than the Third model.
   */
  row(
    parts: readonly THREE.Object3D[],
    anchor: V3,
    spots: readonly Spot[],
    error: number,
    source: string,
    into = this.group,
    broad = false,
    overrideMaterial?: (material: THREE.Material, mesh: THREE.Mesh) => THREE.Material,
  ): void {
    const toOrigin = new THREE.Matrix4().makeTranslation(-anchor[0] * AMAH, -anchor[1] * AMAH, -anchor[2] * AMAH);
    const places = spots.map(({ at, yaw = 0 }) => mx([at[0] * AMAH, at[1] * AMAH, at[2] * AMAH], [0, yaw, 0]));
    for (const part of parts) part.updateWorldMatrix(true, true);
    /** All parts of one material in one shape, none with a greater error than this unless it has nothing finer. */
    const version = (limit: number): Version['parts'] => {
      const shapes = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const take = (mesh: THREE.Mesh): void => {
        const many = mesh as THREE.InstancedMesh;
        const own = toOrigin.clone().multiply(mesh.matrixWorld);
        for (let i = 0; i < (many.isInstancedMesh ? many.count : 1); i++) {
          const place = new THREE.Matrix4();
          if (many.isInstancedMesh) many.getMatrixAt(i, place);
          const rawMaterial = mesh.material as THREE.Material;
          const material = overrideMaterial ? overrideMaterial(rawMaterial, mesh) : rawMaterial;
          const shape = new THREE.BufferGeometry();
          for (const key of ['position', 'normal', 'uv', ...(material.vertexColors ? ['color'] : [])]) shape.setAttribute(key, mesh.geometry.getAttribute(key).clone());
          shape.setIndex(mesh.geometry.index ?? range(mesh.geometry.getAttribute('position').count));
          shape.applyMatrix4(place.premultiply(own));
          const list = shapes.get(material);
          if (list) list.push(shape);
          else shapes.set(material, [shape]);
        }
      };
      const visit = (part: THREE.Object3D): void => {
        const { detailErrors, shadowOnly } = marksOf(part);
        if (shadowOnly) return;
        if (detailErrors) {
          let n = 0;
          while (n + 1 < detailErrors.length && detailErrors[n + 1]! <= limit) n++;
          take(part.children[n] as THREE.Mesh);
          return;
        }
        if (isMesh(part)) take(part);
        part.children.forEach(visit);
      };
      parts.forEach(visit);
      return [...shapes].map(([material, list]) => [material, mergeGeometries(list, false)!] as const);
    };
    const versions: Version[] = [{ from: 0, parts: version(error) }];
    const triangles = ({ parts: list }: Version): number => list.reduce((n, [, geo]) => n + trianglesOf(geo), 0);
    const errors = new Set<number>();
    for (const part of parts) part.traverse((o) => { for (const each of marksOf(o).detailErrors ?? []) if (each > error) errors.add(each); });
    const plain = (list: Version['parts'], cell: number): Version['parts'] =>
      list.map(([material, shape]) => [material, simplifyGeometry(shape, cell)] as const).filter(([, shape]) => trianglesOf(shape) > 0);
    const offer = (next: Version, most: number): void => {
      if (next.parts.length && triangles(next) < triangles(versions.at(-1)!) * most) versions.push(next);
    };
    if (broad) offer({ from: 4, parts: plain(versions[0]!.parts, (4 * ROW_PIXEL) / STRAY) }, 0.8);
    for (const limit of [...errors].sort((a, b) => a - b)) {
      const from = limit / ROW_PIXEL;
      offer({ from, parts: broad ? plain(version(limit), limit / STRAY) : version(limit) }, 0.7);
    }
    // The Third model has nothing plainer. From the court they are a few points wide behind the doors.
    for (const cell of [0.045, 0.11]) offer({ from: Math.max(versions.at(-1)!.from + 2, (cell * STRAY) / PIXEL), parts: plain(versions.at(-1)!.parts, cell) }, 0.7);
    into.add(tagSource(new Flock(`row: ${parts[0]!.name}`, places, versions), source));
  }

  /** Lampstands at these places (the floor under each), with seven flames. `lit` are those whose middle lamp casts light. */
  menorahs(spots: readonly Spot[], source: string, lit: readonly number[], flameVariant?: string): void {
    this.lampstands.push({ spots, source });
    this.standLamps(this.straight, this.store.parts('Menorah'), spots, source);
    let flameList = this.flames;
    if (flameVariant) {
      flameList = this.variantFlames.get(flameVariant) ?? [];
      this.variantFlames.set(flameVariant, flameList);
    }
    spots.forEach(({ at }, n) => {
      MENORAH.lamps.forEach((lamp, i) => {
        const dz = Math.sign(3 - i);
        const dx = dz ? 0 : -1;
        const p: V3 = [
          at[0] + lamp[0] - MENORAH.position[0] + dx * MENORAH.wickOut,
          at[1] + lamp[1] - MENORAH.position[1] + MENORAH.wickY,
          at[2] + lamp[2] - MENORAH.position[2] + dz * MENORAH.wickOut,
        ];
        const seed = 3 + n * 7 + i;
        flameList.push({ p, seed, lean: [dx * 0.12, dz * 0.12], middle: i === 3 });
        if (i !== 3 || !lit.includes(n)) return;
        // Only the light of this one. Its flame is drawn with all others, see `flameBatch`.
        const effect = createMenorahFlame(FLAME, { seed, light: true });
        for (const child of [...effect.object.children]) {
          if (child === effect.light) continue;
          effect.object.remove(child);
          child.traverse((o) => {
            const mesh = o as THREE.Mesh;
            mesh.geometry?.dispose();
            if (mesh.material) {
              for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
            }
          });
        }
        this.fx(effect, p, AMAH * 12);
        effect.object.userData.menorahLightBaseY = p[1] * AMAH;
        if (flameVariant) {
          const list = this.variantLightEffects.get(flameVariant) ?? [];
          list.push(effect);
          this.variantLightEffects.set(flameVariant, list);
        }
      });
    });
  }

  private standLamps(into: THREE.Group, parts: readonly THREE.Object3D[], spots: readonly Spot[], source: string): void {
    if (spots.length === 1) this.exhibit(parts, MENORAH.position, spots[0]!, 1, source, into);
    else {
      this.row(parts, MENORAH.position, spots, 0.009, source, into);
      const added = into.children.at(-1);
      if (added) added.userData.menorahFloorY = spots[0]!.at[1] * AMAH;
    }
  }

  private readonly shittahHooks: Array<(options: ShittahOptions) => void> = [];

  /** Register a dynamic callback run whenever Shittah options change in this era. */
  onShittah(fn: (options: ShittahOptions) => void): void {
    this.shittahHooks.push(fn);
  }

  /** Rebuild batched crowd matrices after moving era figures dynamically. */
  refreshCrowd(): void {
    this.crowd.rebuildBatch();
  }

  /** Put one of the men of the Third model at `at`, in amos, with his feet on the ground. `yaw` 0 looks south. */
  person(station: string, at: V3, yaw: number): THREE.Group | undefined {
    const from = this.store.person(station);
    if (!from) return undefined;
    this.borrowedStations.add(station);
    const { group, body, joints } = copyFigure(from, this.crowd);
    group.userData.__eraShared = true;
    group.position.set(at[0] * AMAH, at[1] * AMAH, at[2] * AMAH);
    group.rotation.y = yaw;
    if (body) body.place = this.crowd.join(group);
    this.group.add(group);
    updateFigureBounds(group);
    this.joints.push(...joints);
    this.doubles.push({ station, group, body });
    return group;
  }

  /** Show only the stations whose Avodah is at this hour. Stations in `dormant` are taken away, with their shadows. */
  syncAvodah(dormant: ReadonlySet<string>): void {
    let changed = false;
    for (const { station, group, body } of this.doubles) {
      const avodahActive = !dormant.has(station);
      group.userData.avodahActive = avodahActive;
      const away = !avodahActive || Boolean(group.userData.storyHidden) || Boolean(group.userData.festivalHidden);
      if (group.visible === !away && (!body || body.isParked === away)) continue;
      group.visible = !away;
      body?.park(away);
      changed = true;
    }
    if (changed) this.crowd.rebuildBatch();
    if (this.kohenGadol) {
      const gadolActive = !dormant.has('gadol');
      this.kohenGadol.userData.avodahActive = gadolActive;
      this.kohenGadol.visible = !this.holdGadol && gadolActive && !this.kohenGadol.userData.storyHidden && !this.kohenGadol.userData.festivalHidden;
    }
  }

  /** Another man, in a guided sequence, takes the place of the Kohen Gadol of the era. */
  holdGadol = false;

  /** The Kohen Gadol in his golden garments, before the golden altar. */
  kohenGadolAt(era: AlternateEra): void {
    const { skinMaps } = this.store.options;
    if (!skinMaps) return;
    const figure = createKohenGadolFigure(this.store.library, skinMaps, 'bigdei_zahav', 'incense_offering', {
      onHydrated: (fig) => {
        fig.traverse((o) => { if (marksOf(o).shadowOnly) settleCaster(o as THREE.Mesh); });
        const worn: string = MEIL_HEMS[this.lastShittah.meilBells];
        const hems: readonly string[] = Object.values(MEIL_HEMS);
        fig.traverse((o) => { if (hems.includes(o.name)) o.visible = o.name === worn; });
      },
    });
    figure.group.userData.__eraShared = true;
    const { pos: [x, y, z], yaw } = getEraKohenGadolSpotAmos('default_heichal', era);
    figure.group.position.set(x * AMAH, y * AMAH, z * AMAH);
    figure.group.rotation.y = yaw;
    figure.group.traverse((o) => { if (marksOf(o).shadowOnly) settleCaster(o as THREE.Mesh); });
    this.group.add(figure.group);
    updateFigureBounds(figure.group);
    this.updates.push(figure);
    this.kohenGadol = figure.group;
    this.kohenGadolBuilt = figure;
  }

  private applyShittah(options: ShittahOptions): void {
    this.lastShittah = options;
    const { menorahBranches, meilBells } = options;
    const curved = menorahBranches === 'curved';
    if (curved && !this.round) {
      this.round = new THREE.Group();
      this.round.name = 'era_menorah_curved';
      for (const { spots, source } of this.lampstands) this.standLamps(this.round, this.store.curvedMenorah, spots, source);
      this.group.add(this.round);
      lighten(this.round, this.screens);
      if (this.screens) screenParts(this.round, this.screens);
    }
    this.straight.visible = !curved && !this.straight.userData.storyHidden;
    if (this.round) this.round.visible = curved && !this.round.userData.storyHidden;
    const worn: string = MEIL_HEMS[meilBells];
    const hems: readonly string[] = Object.values(MEIL_HEMS);
    this.kohenGadol?.traverse((o) => { if (hems.includes(o.name)) o.visible = o.name === worn; });
    const opts = options as ShittahOptions & {
      mishkanKerashim?: 'rashi_uniform' | 'ramban_tapered';
      mishkanRoof?: 'rashi_flat' | 'ibn_ezra_pitched';
      mishkanCourtyardMasach?: 'baraisa_offset' | 'inline_rolled';
      mishkanDegalim?: 'bamidbar_rabbah_emblems' | 'rashi_colors';
      rishonUlamHeight?: 'melachim_30' | 'divrei_hayamim_120';
      sheniAzarahGates?: 'middos_7' | 'abba_yosi_13';
    };
    const setVariant = (name: string, visible: boolean): void => {
      for (const suffix of ['', ' roof']) {
        const entry = this.variants.get(`${name}${suffix}`);
        if (entry) entry.site.group.visible = visible;
      }
    };
    if (opts.mishkanKerashim !== undefined) {
      const taper = opts.mishkanKerashim === 'ramban_tapered';
      setVariant('mishkan-kerashim-uniform', !taper);
      setVariant('mishkan-kerashim-tapered', taper);
    }
    if (opts.mishkanRoof !== undefined) {
      const pitched = opts.mishkanRoof === 'ibn_ezra_pitched';
      setVariant('mishkan-roof-flat', !pitched);
      setVariant('mishkan-roof-pitched', pitched);
    }
    if (opts.mishkanCourtyardMasach !== undefined) {
      const inline = opts.mishkanCourtyardMasach === 'inline_rolled';
      setVariant('mishkan-masach-baraisa', !inline);
      setVariant('mishkan-masach-inline', inline);
    }
    if (opts.mishkanDegalim !== undefined) {
      const solid = opts.mishkanDegalim === 'rashi_colors';
      setVariant('mishkan-degalim-emblems', !solid);
      setVariant('mishkan-degalim-solid', solid);
    }
    if (opts.rishonUlamHeight !== undefined) {
      const tallUlam = opts.rishonUlamHeight === 'divrei_hayamim_120';
      setVariant('rishon-ulam-30', !tallUlam);
      setVariant('rishon-ulam-120', tallUlam);
    }
    if (opts.sheniAzarahGates !== undefined) {
      setVariant('sheni-azarah-13-gates', opts.sheniAzarahGates === 'abba_yosi_13');
    }
    setCheruvimFacing(this.group, options.cheruvimFacing);
    setAronZerCrown(this.group, options.aronZerCrown);
    setEvenHaMaalos(this.group, options.evenHaMaalosPlacement);
    setShulchanDimensions(this.group, options.shulchanDimensions);
    setBeisHaMitbachayimGrid(this.group, options.beisHaMitbachayimGrid);
    setNisuchSefalimMaterial(this.group, options.nisuchSefalimMaterial);
    setShulchanTubes(this.group, options.shulchanTubes);
    setKiyorSpigots(this.group, options.kiyorSpigots);
    setKiyorMuchni(this.group, options.kiyorMuchni);
    setKiyorPedestalShape(this.group, options.kiyorPedestalShape);
    setMenorahHeight(this.group, options.menorahHeight);
    setMenorahGoblets(this.group, options.menorahGoblets);
    setNerMaaraviWicks(this.group, options.nerMaaraviWicks);
    setAltarMaarachos(this.group, options.altarMaarachos);
    setAltarHorns(this.group, options.altarHornsHollow);
    setAltarWhitewashCadence(this.group, options.altarWhitewashCadence);
    setVesselTecheilesHue(this.group, options.techeilesHue);
    setParochesThickness(this.group, options.parochesThickness);
    setSacredLiquidMeasures(this.group, options.sacredLiquidMeasures);
    setMagrefahForm(this.group, options.magrefahForm);
    setGoralosMaterial(this.group, options.yomKippurGoralosMaterial);
    setKinnorStrings(this.group, options.kinnorStringsEra);
    setGoldenAltarSprinkling(this.group, options.yomKippurGoldenAltarSprinkling);
    setKodsheiAltarTop(this.group, options.kodsheiKodashimAltarTop);
    setMenorahEmergencyWood(this.group, options.menorahEmergency);
    setAltarFirewoodSpecies(this.group, options.altarFirewoodSpecies);
    setYomKippurMatzlifArc(this.group, options.yomKippurMatzlifArc);
    setTamidMenorahInterleave(this.group, options.tamidMenorahInterleave);
    if (options.mishkanYeriosSide !== undefined) {
      setVariant('mishkan-yerios-inside', options.mishkanYeriosSide === 'ramban_inside');
    }
    if (options.mishkanRamTachash !== undefined) {
      const composite = options.mishkanRamTachash === 'single_composite';
      setVariant('mishkan-cover-two', !composite);
      setVariant('mishkan-cover-composite', composite);
    }
    if (options.mishkanKlaimWeave !== undefined) {
      const mesh = options.mishkanKlaimWeave === 'netted_mesh';
      setVariant('mishkan-klaim-woven', !mesh);
      setVariant('mishkan-klaim-mesh', mesh);
    }
    if (options.yamShelShlomoShape !== undefined) {
      const fullCyl = options.yamShelShlomoShape === 'full_cylinder';
      setVariant('rishon-yam-square-cyl', !fullCyl);
      setVariant('rishon-yam-full-cyl', fullCyl);
    }
    if (options.yachinBoazPlacement !== undefined) {
      const inside = options.yachinBoazPlacement === 'inside_ulam';
      setVariant('rishon-yb-before', !inside);
      setVariant('rishon-yb-inside', inside);
    }
    if (options.roofMaakehHeight !== undefined) {
      const four = options.roofMaakehHeight === 'four_excluded';
      setVariant('sheni-maakeh-four', four);
      setVariant('sheni-maakeh-four-taper', four);
    }
    if (options.nikanorStepsCurve !== undefined) {
      const concave = options.nikanorStepsCurve === 'concave_bowl';
      setVariant('sheni-nikanor-convex', !concave);
      setVariant('sheni-nikanor-concave', concave);
    }
    if (options.rishonTenVessels !== undefined) {
      const active = options.rishonTenVessels === 'all_ten_active';
      setVariant('rishon-ten-active', active);
      setVariant('rishon-ten-moshe-only', !active);
      const effects = this.variantLightEffects.get('rishon-ten-active');
      if (effects) {
        for (const fx of effects) {
          fx.setIntensity?.(active ? 1 : 0);
          if (!active && fx.light) fx.light.intensity = 0;
        }
      }
    }
    if (options.soregMaterial !== undefined) {
      const wood = options.soregMaterial === 'wooden_slats';
      setVariant('sheni-soreg-limestone', !wood);
      setVariant('sheni-soreg-wood', wood);
    }
    if (options.sheniParochesCount !== undefined) {
      const single = options.sheniParochesCount === 'r_yose_single';
      setVariant('sheni-paroches-double', !single);
      setVariant('sheni-paroches-single', single);
    }
    if (options.mishkanAltarHeight !== undefined) {
      const tall = options.mishkanAltarHeight === 'r_yose_10';
      setVariant('mishkan-altar-3', !tall);
      setVariant('mishkan-altar-10', tall);
    }
    if (options.duchanSteps !== undefined) {
      const tk = options.duchanSteps === 'tanna_kamma';
      setVariant('duchan-r-eliezer', !tk);
      setVariant('duchan-tanna-kamma', tk);
    }
    if (options.ezrasNashimGallery !== undefined) {
      setVariant('sheni-nashim-west-gallery', options.ezrasNashimGallery === 'four_sides');
    }
    if (options.ezrasNashimChambersRoof !== undefined) {
      setVariant('sheni-nashim-chambers-roof', options.ezrasNashimChambersRoof === 'roofed_perimeter');
    }
    if (options.beisHaMokedRoof !== undefined) {
      const flat = options.beisHaMokedRoof === 'flat_terrace';
      setVariant('moked-dome', !flat);
      setVariant('moked-flat', flat);
    }
    if (options.mishkanTwoAronos !== undefined) {
      setVariant('mishkan-second-aron', options.mishkanTwoAronos === 'two_aronos');
    }
    if (options.mishkanMichbar !== undefined) {
      const interior = options.mishkanMichbar === 'chizkuni_interior_grate';
      setVariant('mishkan-michbar-exterior', !interior);
      setVariant('mishkan-michbar-exterior-10', !interior);
      setVariant('mishkan-michbar-interior', interior);
      setVariant('mishkan-michbar-interior-10', interior);
    }
    if (options.mishkanCornerKetzoos !== undefined) {
      setVariant('mishkan-ketzoos-protruding', options.mishkanCornerKetzoos === 'protruding_elbow');
    }
    if (options.shkufimAtumimGlazing !== undefined) {
      setVariant('rishon-windows-sealed', options.shkufimAtumimGlazing === 'ralbag_sealed');
    }
    if (options.chelGeometry !== undefined) {
      setVariant('sheni-chel-rampart', options.chelGeometry === 'rambam_rampart');
    }
    if (options.rishonDevirDoorposts !== undefined) {
      const rect = options.rishonDevirDoorposts === 'ralbag_rectangular';
      setVariant('rishon-jambs-chamfered', !rect);
      setVariant('rishon-jambs-rectangular', rect);
    }
    if (options.chelStepsWrap !== undefined) {
      setVariant('sheni-chel-steps-wrap', options.chelStepsWrap === 'three_side_wrap');
    }
    if (options.ulamAmaltraos !== undefined) {
      setVariant('sheni-amaltraos-projecting', options.ulamAmaltraos === 'projecting_cedar');
    }
    if (options.sheniAzarahTimber !== undefined) {
      setVariant('sheni-raavad-timber', options.sheniAzarahTimber === 'raavad_wood_panel');
    }
    if (options.rishonMechonotProportions !== undefined) {
      const ralbag = options.rishonMechonotProportions === 'ralbag_cubic_frame';
      setVariant('rishon-mechonot-rashi', !ralbag);
      setVariant('rishon-mechonot-ralbag', ralbag);
    }
    if (options.rishonYatziaStairs !== undefined) {
      const nested = options.rishonYatziaStairs === 'nested_flights';
      setVariant('rishon-yatzia-spiral', !nested);
      setVariant('rishon-yatzia-nested', nested);
    }
    if (options.lishkasHaEtzLayout !== undefined) {
      setVariant('sheni-haetz-shared-roof', options.lishkasHaEtzLayout === 'shared_roof_rear');
    }
    if (options.beisHaMokedPishpesh !== undefined) {
      setVariant('sheni-moked-pishpesh', options.beisHaMokedPishpesh === 'dawn_wicket_pishpesh');
    }
    if (options.pinchasChavitinPlacement !== undefined) {
      setVariant('sheni-pinchas-gatehouse-bays', options.pinchasChavitinPlacement === 'nikanor_gatehouse_bays');
    }
    if (options.gazisPartitionSeating !== undefined) {
      setVariant('sheni-gazis-low-divider', options.gazisPartitionSeating === 'low_masonry_divider');
    }
    if (options.yomKippurHeichalRoute !== undefined) {
      setVariant('sheni-yk-route-center', options.yomKippurHeichalRoute === 'center_altar_shulchan');
      setVariant('sheni-yk-route-north', options.yomKippurHeichalRoute === 'north_shulchan_wall');
    }
    if (options.yomKippurUlamCrimsonStrip !== undefined) {
      const strip = options.yomKippurUlamCrimsonStrip === 'r_ishmael_ulam_strip';
      setVariant('sheni-ulam-crimson-strip', strip);
      setVariant('sheni-ulam-relay-flag', !strip);
    }
    if (options.hakhelBimahLocation !== undefined) {
      setVariant('sheni-hakhel-azarah', options.hakhelBimahLocation === 'azarah_court');
      setVariant('sheni-hakhel-nashim', options.hakhelBimahLocation === 'ezras_nashim');
      setVariant('sheni-hakhel-har', options.hakhelBimahLocation === 'har_habayis_plaza');
    }
    if (options.beisHaMokedLambsCorner !== undefined) {
      const nw = options.beisHaMokedLambsCorner === 'tamid_nw_corner';
      setVariant('sheni-moked-lambs-sw', !nw);
      setVariant('sheni-moked-lambs-nw', nw);
    }
    if (options.heichalGreatGatePassage !== undefined) {
      setVariant('sheni-wall-thickness-passage', options.heichalGreatGatePassage === 'r_yehudah_wall_thickness');
    }
    if (options.thirteenVsFourteenProstrations !== undefined) {
      setVariant('sheni-dir-haetzim-flagstone', options.thirteenVsFourteenProstrations === 'fourteen_dir_haetzim');
    }
    if (options.ezrasNashimInterior !== undefined) {
      setVariant('sheni-nashim-dual-bays', options.ezrasNashimInterior === 'ezras_kohanim_dual_bays');
    }
    if (options.outerAltarFootprintStudy !== undefined) {
      setVariant('rishon-altar-20x20-bronze', options.outerAltarFootprintStudy === 'rav_yosef_alt_footprint');
    }
    if (options.kedushahGradesUlamAltar !== undefined) {
      setVariant('sheni-kedushah-11-boundary', options.kedushahGradesUlamAltar === 'eleven_grades_r_yose');
    }
    if (options.pesachShabbosFlaying !== undefined) {
      const staves = options.pesachShabbosFlaying === 'chachamim_staves';
      setVariant('sheni-pesach-staves-rack', staves);
      setVariant('sheni-pesach-no-staves', !staves);
    }
    if (options.shofarosBirdChests !== undefined) {
      setVariant('sheni-shofaros-r-yehudah', options.shofarosBirdChests === 'r_yehudah_both_voluntary');
    }
    if (options.metzoraExtraImmersion !== undefined) {
      const active = options.metzoraExtraImmersion === 'tanna_kamma_extra_tevilah';
      setVariant('sheni-metzora-mikveh-active', active);
      setVariant('sheni-metzora-mikveh-covered', !active);
    }
    if (options.sukkosChantFormulas !== undefined) {
      setVariant('sheni-sukkos-ani-vaho-plaque', options.sukkosChantFormulas === 'r_yehudah_ani_vaho');
    }
    if (options.bikkurimBasketTiming !== undefined) {
      setVariant('sheni-bikkurim-step-plinth', options.bikkurimBasketTiming === 'r_yehudah_lowered_arami');
    }
    if (options.pesachDoorsClosing !== undefined) {
      setVariant('sheni-pesach-door-bolts', options.pesachDoorsClosing === 'rava_manual_noalin');
    }
    for (const hook of this.shittahHooks) hook(options);
  }

  finish(): BuiltEra {
    const variants = [...this.variants.values()];
    const sites = [this.home, this.land, this.roofSite, ...variants.map(({ site }) => site)];
    const open = new Set([this.roofSite, ...variants.filter(({ roof, site }) => roof || Boolean(site.group.userData.sanctuaryCutawayLayers)).map(({ site }) => site)]);
    for (const site of sites) {
      if (!site) continue;
      const screens = open.has(site) ? null : this.screens;
      site.kit.flush(site.shade, screens);
      site.solids.scale.setScalar(AMAH);
      site.shade.finish(site.group, screens);
    }
    if (this.land) this.group.add(this.land.group);
    for (const { site, parent } of variants) parent.group.add(site.group);
    if (this.roofSite) {
      this.group.add(this.roofSite.group);
      if (this.screens) {
        const roofGroup = this.roofSite.group;
        this.screens = { ...this.screens, roofOpen: () => !roofGroup.visible };
      }
    }
    this.crowd.finish(this.group, this.joints);
    if (this.flames.length) {
      const lamps = flameBatch(this.flames);
      this.group.add(lamps.object);
      this.effects.push(lamps);
      this.ownedEffects.push(lamps.object);
      this.updates.push(lamps);
    }
    for (const [variantName, list] of this.variantFlames) {
      if (!list.length) continue;
      const lamps = flameBatch(list);
      const target = this.variants.get(variantName)?.site.group ?? this.group;
      target.add(lamps.object);
      this.effects.push(lamps);
      this.ownedEffects.push(lamps.object);
      this.updates.push(lamps);
    }
    lighten(this.group, this.screens);
    if (this.screens) screenParts(this.group, this.screens);
    // Perf Round 7/8: recursively coalesce static non-LOD meshes sharing identical materials within always-visible sites
    // (including static nested groups, static non-targeted exhibit stands, and shared altar hearth logs).
    const skipRoots = new Set<THREE.Object3D>([
      ...(this.roofSite ? [this.roofSite.group] : []),
      ...variants.map(({ site }) => site.group),
    ]);
    const protectedMeshes = new Set<THREE.Object3D>(this.joints.flatMap(([from, to]) => [from, to]));
    if (this.hearthSolids.length >= 2 && this.sharedHearthMat) {
      const mat = this.sharedHearthMat;
      const geos: THREE.BufferGeometry[] = [];
      const spans: Span[] = [];
      let faceOffset = 0;
      const invHome = new THREE.Matrix4();
      this.home.solids.updateWorldMatrix(true, false);
      invHome.copy(this.home.solids.matrixWorld).invert();
      const tmp = new THREE.Matrix4();
      for (const h of this.hearthSolids) {
        h.updateWorldMatrix(true, false);
        tmp.multiplyMatrices(invHome, h.matrixWorld);
        const g = h.geometry.index ? h.geometry.toNonIndexed() : h.geometry.clone();
        g.applyMatrix4(tmp);
        geos.push(g);
        const tris = trianglesOf(g);
        spans.push({ end: faceOffset + tris, source: marksOf(h).sourceId ?? '' });
        faceOffset += tris;
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        const out = spans.some((s) => s.source) ? new Merged(merged, mat, spans) : new THREE.Mesh(merged, mat);
        out.name = 'era-altar-hearth-logs';
        out.castShadow = false;
        out.receiveShadow = true;
        if (spans[0]?.source) tagSource(out, spans[0].source);
        for (const h of this.hearthSolids) {
          h.removeFromParent();
          h.geometry.dispose();
        }
        this.home.solids.add(out);
      }
    }
    coalesceStaticSolids(
      [this.home.solids, this.home.group, ...(this.land ? [this.land.solids] : [])],
      this.home.solids,
      skipRoots,
      protectedMeshes,
      true,
    );
    // Coalesce static meshes within Heichal door variant groups (e.g. pureGold (room)/(carved)) without breaking Shittah toggling.
    // assumeShared=true because door meshes are copied from bayis_shlishi by reference.
    this.group.traverse((o) => {
      if (o instanceof THREE.Group && (o.name === 'heichal-doors-tanna-kamma' || o.name === 'heichal-doors-rabbi-yehudah')) {
        coalesceStaticSolids([o], o, new Set(), protectedMeshes, false, true);
      }
    });
    // Coalesce non-subterranean additive hearth/lamp glow meshes (levite-vault-lamp-glows + moked-glow -> -1 call).
    {
      const glows: THREE.Mesh[] = [];
      const collectGlows = (obj: THREE.Object3D): void => {
        for (const c of obj.children) {
          if (!c.visible || skipRoots.has(c) || protectedMeshes.has(c)) continue;
          if (c instanceof THREE.Group) {
            if (!c.userData.__eraShared) collectGlows(c);
            continue;
          }
          if (c instanceof THREE.Mesh && c.material === GLOW && !c.name.startsWith('moked-tunnel-')) glows.push(c);
        }
      };
      collectGlows(this.home.solids);
      if (glows.length >= 2) {
        this.home.solids.updateWorldMatrix(true, false);
        const invHome = new THREE.Matrix4().copy(this.home.solids.matrixWorld).invert();
        const tmp = new THREE.Matrix4();
        const geos: THREE.BufferGeometry[] = [];
        for (const gMesh of glows) {
          gMesh.updateWorldMatrix(true, false);
          tmp.multiplyMatrices(invHome, gMesh.matrixWorld);
          const g = gMesh.geometry.index ? gMesh.geometry.toNonIndexed() : gMesh.geometry.clone();
          for (const attr of Object.keys(g.attributes)) {
            if (attr !== 'position' && attr !== 'color') g.deleteAttribute(attr);
          }
          g.applyMatrix4(tmp);
          geos.push(g);
        }
        const merged = mergeGeometries(geos, false);
        for (const g of geos) g.dispose();
        if (merged) {
          merged.computeBoundingSphere();
          const out = new THREE.Mesh(merged, GLOW);
          out.name = 'era-hearth-glow';
          out.raycast = () => undefined;
          for (const gMesh of glows) {
            gMesh.removeFromParent();
            gMesh.geometry.dispose();
          }
          this.home.solids.add(out);
        }
      }
    }
    for (const { site } of variants) coalesceStaticSolids([site.solids], site.solids, new Set(), protectedMeshes, false);
    // Coalesce static meshes within each LOD level of fine() groups (e.g. antonia) without breaking distance switching.
    for (const site of sites) {
      if (!site) continue;
      site.solids.traverse((o) => {
        if ((o as THREE.LOD).isLOD) {
          for (const lvl of (o as THREE.LOD).levels) {
            if (lvl.object instanceof THREE.Group) coalesceStaticSolids([lvl.object], lvl.object, skipRoots, protectedMeshes, false);
          }
        }
      });
    }
    // LOD selection changes visibility and instance buffers, never the local
    // transforms of the masonry. Effects, borrowed figures and joints stay live.
    for (const site of sites) {
      if (!site) continue;
      site.group.updateMatrix();
      site.group.matrixAutoUpdate = false;
      site.solids.traverse(part => {
        part.updateMatrix();
        part.matrixAutoUpdate = false;
      });
    }
    if (this.nightGlowParts.length) {
      const mergedGlow = mergeGeometries(this.nightGlowParts, false);
      for (const g of this.nightGlowParts) g.dispose();
      this.nightGlowParts.length = 0;
      if (mergedGlow) {
        mergedGlow.computeBoundingSphere();
        const mat = this.ownMaterial(new THREE.MeshBasicMaterial({
          name: `era-night-floor-glow-${this.home.group.name}`,
          vertexColors: true,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
          blending: THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          side: THREE.FrontSide,
        }));
        const mesh = new THREE.Mesh(mergedGlow, mat);
        mesh.name = 'era-night-floor-glow';
        mesh.raycast = () => undefined;
        mesh.visible = false;
        mesh.renderOrder = 2;
        mesh.matrixAutoUpdate = false;
        this.nightGlowMat = mat;
        this.nightGlowMesh = mesh;
        this.group.add(mesh);
      }
    }
    const sharedMats = new Set<THREE.Material>([
      CASTER,
      PROXY,
      PROXY_SHEET,
      GLOW,
      ...(this.crowd.sharedBatchMaterial ? [this.crowd.sharedBatchMaterial] : []),
      ...Object.values(this.store.library),
      ...this.store.m.shared,
    ]);
    return {
      group: this.group,
      land: this.land?.group ?? null,
      update: (elapsed) => {
        for (const u of this.updates) u.update(elapsed);
        for (const [from, to] of this.joints) {
          to.position.copy(from.position);
          to.quaternion.copy(from.quaternion);
          to.scale.copy(from.scale);
        }
        this.crowd.rebuildBatch();
      },
      setAtmosphere: (state) => {
        for (const e of this.effects) e.setAtmosphere(state);
        if (this.nightGlowMesh && this.nightGlowMat) {
          const nightFactor = smoothstep(state.lampGlow, 0.34, 0.88);
          this.nightGlowMat.opacity = nightFactor;
          this.nightGlowMesh.visible = nightFactor > 0.005;
        }
      },
      applyShittah: (options) => this.applyShittah(options),
      kohenGadol: this.kohenGadol,
      borrowedStations: this.borrowedStations,
      syncAvodah: (dormant) => this.syncAvodah(dormant),
      setHoldGadol: (hold) => { this.holdGadol = hold; },
      getStationWorldPos: (stationId, out) => {
        if (stationId === 'gadol') {
          if (!this.kohenGadol || !this.kohenGadol.visible) return false;
          this.kohenGadol.getWorldPosition(out);
          return true;
        }
        const match = this.doubles.find((d) => d.station === stationId && d.group.visible);
        if (!match) return false;
        match.group.getWorldPosition(out);
        return true;
      },
      dispose: () => {
        this.kohenGadolBuilt?.dispose?.();
        this.kohenGadolBuilt = null;
        this.pool?.dispose();
        this.pool = null;
        const geos = new Set<THREE.BufferGeometry>();
        const mats = new Set<THREE.Material>();
        // Each copied man owns his skeleton (and its bone texture); one skeleton serves all his LOD levels.
        const skeletons = new Set<THREE.Skeleton>();
        const noteSkeleton = (o: THREE.Object3D): void => {
          const skinned = o as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) skeletons.add(skinned.skeleton);
        };
        const collectOwnedInShared = (o: THREE.Object3D): void => {
          noteSkeleton(o);
          if ((o as THREE.InstancedMesh).isInstancedMesh) {
            disposeInstancedMesh(o as THREE.InstancedMesh);
          }
          for (const child of o.children) {
            if (child.userData?.__eraOwnedGeo) {
              const mesh = child as THREE.Mesh;
              if (mesh.geometry) geos.add(mesh.geometry);
            }
            collectOwnedInShared(child);
          }
        };
        const walk = (o: THREE.Object3D, inEffect: boolean): void => {
          if (o.userData?.__eraShared) {
            collectOwnedInShared(o);
            return;
          }
          noteSkeleton(o);
          if ((o as THREE.InstancedMesh).isInstancedMesh) {
            disposeInstancedMesh(o as THREE.InstancedMesh);
          }
          if ((o as THREE.Light).isLight) {
            (o as THREE.Light).dispose?.();
          }
          const mesh = o as THREE.Mesh;
          if (mesh.geometry && !o.userData?.__eraSharedGeo) geos.add(mesh.geometry);
          if (inEffect && mesh.material) {
            const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of list) if (!sharedMats.has(mat)) mats.add(mat);
          }
          for (const child of o.children) walk(child, inEffect);
        };
        const effectRoots = new Set<THREE.Object3D>(this.ownedEffects);
        const visit = (o: THREE.Object3D): void => {
          if (o.userData?.__eraShared) {
            collectOwnedInShared(o);
            return;
          }
          if (effectRoots.has(o)) {
            walk(o, true);
            return;
          }
          noteSkeleton(o);
          if ((o as THREE.InstancedMesh).isInstancedMesh) {
            disposeInstancedMesh(o as THREE.InstancedMesh);
          }
          if ((o as THREE.Light).isLight) {
            (o as THREE.Light).dispose?.();
          }
          const mesh = o as THREE.Mesh;
          if (mesh.geometry && !o.userData?.__eraSharedGeo) geos.add(mesh.geometry);
          for (const child of o.children) visit(child);
        };
        visit(this.group);
        // The men copied from the Third model, and the Kohen Gadol of the era, are shared in shape and cloth, but each has joints
        // of his own (`copyFigure`, `createKohenGadolFigure`), and a skeleton owns its bone texture.
        for (const { group } of this.doubles) group.traverse(noteSkeleton);
        this.kohenGadol?.traverse(noteSkeleton);
        this.nightGlowMesh = null;
        this.nightGlowMat = null;
        for (const g of this.nightGlowParts) g.dispose();
        this.nightGlowParts.length = 0;
        for (const g of geos) g.dispose();
        this.crowd.dispose();
        for (const skeleton of skeletons) skeleton.dispose();
        skeletons.clear();
        for (const mat of mats) mat.dispose();
        for (const mat of this.ownedMaterials) mat.dispose();
        this.ownedMaterials.length = 0;
        for (const texture of this.ownedTextures) texture.dispose();
        this.ownedTextures.length = 0;
        for (const effect of this.effects) effect.dispose?.();
        this.effects.length = 0;
        this.ownedEffects.length = 0;
        this.doubles.length = 0;
        this.kohenGadol = null;
        this.joints.length = 0;
        this.updates.length = 0;
        this.hearthSolids.length = 0;
        this.variantFlames.clear();
        this.variantLightEffects.clear();
        this.group.removeFromParent();
        this.group.clear();
      },
    };
  }
}

/** How a batch is drawn. */
interface Plan {
  /** Plainer shapes, each from a distance in metres. Without them a rich batch makes its own. */
  far?: readonly { shape: THREE.BufferGeometry; from: number }[];
  /** What throws the shadow of each, or null for none. Else the plainest shape does. */
  shadow?: THREE.BufferGeometry | null;
  /** Cells in metres for the plainer versions that a rich batch makes, if not `FLOCK_CELLS`. */
  cells?: readonly number[];
  /** For `Flock`, in amos. */
  cluster?: number;
  traits?: readonly Trait[];
}

/** One piece in many places, in amos, with all its versions. */
function flock(w: Workshop, name: string, matrices: readonly THREE.Matrix4[], versions: readonly Version[], { shadow, cluster, traits }: Omit<Plan, 'far' | 'cells'> = {}): void {
  if (!matrices.length) return;
  const all = new Flock(name, matrices, versions, cluster, traits);
  all.courts = w.courts;
  if (w.kit.source) tagSource(all, w.kit.source);
  w.solids.add(all);
  if (shadow === null) return;
  const { parts } = versions.at(-1)!;
  if (shadow) w.cast([shadow], matrices);
  else for (const [mat, geo] of parts) if (!mat.transparent) w.cast([geo], matrices, mat.side === THREE.DoubleSide);
}

/** The length of the unit of a piece, in metres, where it is the largest. */
const unitOf = (matrices: readonly THREE.Matrix4[]): number => AMAH * matrices.reduce((most, m) => Math.max(most, m.getMaxScaleOnAxis()), 0);

/** A matrix-instanced batch of one material, in amos. */
function batch(w: Workshop, mat: THREE.Material, geo: THREE.BufferGeometry, matrices: readonly THREE.Matrix4[], name: string, { far, cells, ...plan }: Plan = {}): void {
  const parts = [[mat, geo]] as const;
  flock(w, name, matrices, far ? [{ from: 0, parts }, ...far.map(({ shape, from }) => ({ from, parts: [[mat, shape]] as const }))] : versionsOf(parts, matrices.length, unitOf(matrices), cells), plan);
}

// ---------------------------------------------------------------------------
// Shared vessels (amos, base centre at p)
// ---------------------------------------------------------------------------

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Directions for people: `yaw` as three.js turns a figure that looks along +Z. */
const [SOUTH, EAST, NORTH, WEST] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/**
 * Run `copy` with the Cheruvim of the Kapores in their built pose. The Third model may have turned the heads (`facing_house`),
 * and a copy takes the transforms that it finds. The live pose comes back when `copy` has run, or has thrown.
 */
function withDefaultCheruvPose(parts: readonly THREE.Object3D[], copy: () => void): void {
  const turned: { part: THREE.Object3D; y: number }[] = [];
  for (const root of parts) {
    root.traverse((o) => {
      if (o.userData.cheruvTurn === undefined || o.rotation.y === 0) return;
      turned.push({ part: o, y: o.rotation.y });
    });
  }
  try {
    for (const { part } of turned) {
      part.rotation.y = 0;
      part.updateMatrix();
      part.updateWorldMatrix(true, false);
    }
    copy();
  } finally {
    for (const { part, y } of turned) {
      part.rotation.y = y;
      part.updateMatrix();
      part.updateWorldMatrix(true, false);
    }
  }
}

/** The Aron with the Luchos, the Kapores and its two winged Cheruvim. The poles run east to west. */
function aron(w: Workshop, at: V3, inTent = false): void {
  // The Luchos and the Sefer Torah are one part with the Aron, from the same anchor, so every Ark that stands has them.
  const parts = w.store.parts('Aron HaBris', 'Kapores', 'Kapores cheruv', 'Luchos and Sefer Torah');
  withDefaultCheruvPose(parts, () => w.exhibit(parts, ARON.position, { at }));
  const poles = w.store.parts('Aron poles');
  // Keep the western ends fixed. In Shlomo's House the eastern ends press the Paroches (Yoma 54a).
  const [pole] = ARON.poles;
  const west = pole.position[0] - pole.size[0] / 2;
  const start = at[0] + west - ARON.position[0];
  const reach = inTent ? 5.7 : -113.1 - start;
  w.exhibit(poles, [west, ARON.position[1], ARON.position[2]], { at: [start, at[1], at[2]] }, [reach / pole.size[0], 1, 1]);
}

const SHULCHAN_PARTS = ['Shulchan', 'Senifim', 'Kanim', 'Lechem HaPanim', 'Bazichei Levonah'] as const;

function isLechemLoafMesh(obj: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
    if (cur.name === 'Lechem HaPanim') return true;
  }
  return false;
}

/** Shared golden-wheat baked tint for copied Lechem HaPanim across both single shulchan() and batched w.row() tables. */
function bakeLechemMaterial(
  w: Workshop,
  orig: THREE.MeshStandardMaterial,
  geo: THREE.BufferGeometry,
  bakedClones: Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>,
): THREE.MeshStandardMaterial {
  let baked = bakedClones.get(orig);
  if (!baked) {
    baked = w.ownMaterial(copyProgram(orig.clone(), orig));
    baked.name = 'lechem-hapanim-baked';
    baked.color.setHex(0xffe1a8);
    baked.emissive.setHex(0x000000);
    baked.emissiveIntensity = 0;
    baked.roughness = Math.max(baked.roughness, 0.78);
    baked.metalness = 0;
    registerInteriorEnvMaterial(baked, 'heichal');
    baked.envMapIntensity = 0.65;
    if (baked.vertexColors && !geo.getAttribute('color')) baked.vertexColors = false;
    bakedClones.set(orig, baked);
  }
  return baked;
}

/** The table with its frames, tubes, twelve loaves and two bowls of Levonah. The long side runs along X. */
function shulchan(
  w: Workshop,
  at: V3,
  bakedClones = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>(),
): void {
  const stand = w.exhibit(w.store.parts(...SHULCHAN_PARTS), SHULCHAN.position, { at });
  stand.traverse((obj) => {
    if (!isMesh(obj) || !isLechemLoafMesh(obj) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
    obj.material = bakeLechemMaterial(w, obj.material, obj.geometry, bakedClones);
    // Match batched w.row() loaves (castShadow=false) so upper stacked loaves never blacken Moshe's lower loaves.
    obj.castShadow = false;
  });
}

/** Mizbeach HaZahav, 1 × 1 × 2 amos, with the smoke of the Ketores. */
function incenseAltar(w: Workshop, at: V3, seed: number): void {
  w.exhibit(w.store.parts('Mizbeach HaZahav', 'Karnos and hearth'), MIZBEACH_HAZAHAV.position, { at });
  w.fx(createKetoresIncenseSystem({ seed, height: 4.2, lean: true }), [at[0], at[1] + 2.15, at[2]], AMAH * 6);
}

/** Ash that was cleared from a fire, with charred ends of wood in it. The mound of the Third model at another size. */
function ashMound(w: Workshop, at: V3, scale: number): void {
  w.exhibit(w.store.parts('Tapuach'), MIZBEACH_HAOLAH.tapuach.position, { at }, scale, w.kit.source);
}

/** A copper basin on its foot. The water leaves through two spouts, one on each side (Yoma 3:10). */
function kiyor(w: Workshop, p: V3, s: number): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.lathe(m.bronze, x, y, z, [
    [0.001, 0], [1.2 * s, 0], [1.2 * s, 0.07 * s], [1.08 * s, 0.1 * s], [1.02 * s, 0.17 * s], [0.6 * s, 0.34 * s], [0.42 * s, 0.5 * s],
    [0.37 * s, 0.66 * s], [0.46 * s, 0.72 * s], [0.46 * s, 0.79 * s], [0.37 * s, 0.84 * s], [0.42 * s, 1.02 * s],
  ], 48);
  k.lathe(m.bronze, x, y + 1.0 * s, z, [
    [0.001, 0], [0.5 * s, 0.03 * s], [0.95 * s, 0.17 * s], [1.28 * s, 0.4 * s], [1.43 * s, 0.68 * s], [1.46 * s, 0.86 * s], [1.56 * s, 0.94 * s],
    [1.58 * s, 1.0 * s], [1.52 * s, 1.03 * s], [1.4 * s, 0.98 * s], [1.37 * s, 0.84 * s], [0.001, 0.82 * s],
  ], 56);
  for (const [h, r] of [[1.46, 1.34], [1.74, 1.465]] as const) k.add(m.bronze, new THREE.TorusGeometry(r * s, 0.035 * s, 6, 56).rotateX(Math.PI / 2).translate(x, y + h * s, z), false);
  w.basin(x, y + 1.86 * s, z, 1.39 * s);
  for (const side of signs) {
    const sculpt = new Sculpt();
    const spout = spline([v3(1.36, 1.56, 0), v3(1.52, 1.57, 0), v3(1.64, 1.53, 0), v3(1.67, 1.42, 0)], 12).map((q) => q.multiplyScalar(s));
    sculpt.tube(spout, (t) => (0.075 - 0.02 * t) * s, 12);
    sculpt.blob(place(1.53 * s, 1.66 * s, 0, 0.045 * s, 0.09 * s, 0.06 * s), 10);
    k.add(m.bronze, sculpt.build().rotateY(side > 0 ? 0 : Math.PI).translate(x, y, z), false);
  }
}

/**
 * Ari Ravutz: anatomically sculpted crouching-lion form of the heavenly fire atop Bayis Rishon's
 * Bronze Altar (Yoma 21b, Zevachim 61b, Rashi Yoma 21b s.v. ari), facing east (+X).
 * Built from two concentric volumetric blackbody-fire layers (incandescent inner core + turbulent
 * outer mantle with ascending flame wisps) settling directly into the burning wood pyre.
 * Zero pagan/Assyrian motifs, zero cartoon facial details, zero extra PointLights.
 */
function ariRavutz(w: Workshop, at: V3): void {
  const orient = (
    x: number, y: number, z: number,
    rx: number, ry: number, rz: number,
    sx: number, sy: number, sz: number,
  ): THREE.Matrix4 =>
    new THREE.Matrix4().compose(
      v3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      v3(sx, sy, sz),
    );

  const buildLionLayer = (inflate: number, withOuterDetail: boolean): THREE.BufferGeometry => {
    const s = new Sculpt();
    s.domeRows = withOuterDetail ? 3 : 2;
    const rand = seededRandom(withOuterDetail ? 2107 : 2101);
    const r = (x: number) => x * inflate;
    const seg = (hi: number, lo: number) => (withOuterDetail ? hi : lo);

    // 1. Muscular crouching feline torso: pelvis -> lean tucked waist -> deep ribcage -> broad withers -> thick arched neck.
    const spine = spline([
      v3(-1.42, 1.72, 0),
      v3(-0.74, 1.74, 0),
      v3(-0.04, 1.98, 0),
      v3(0.58, 2.38, 0),
      v3(1.04, 2.86, 0),
      v3(1.30, 3.18, 0),
    ], seg(26, 18));
    s.tube(spine, (t, a) => {
      // Width swells at pelvis (0.05), pinches cleanly at lumbar waist (0.28), expands deeply across
      // ribcage & shoulder hump (0.58), and carries into a heavy muscular lion neck (0.80..1.0).
      const base = t < 0.28
        ? THREE.MathUtils.lerp(0.37, 0.28, t / 0.28)
        : t < 0.56
          ? THREE.MathUtils.lerp(0.28, 0.48, (t - 0.28) / 0.28)
          : t < 0.80
            ? THREE.MathUtils.lerp(0.48, 0.39, (t - 0.56) / 0.24)
            : THREE.MathUtils.lerp(0.39, 0.29, (t - 0.80) / 0.20);
      // Slight lateral flattening along ribcage/waist so the crouched body has feline depth.
      const ribOval = 1 + (t < 0.65 ? 0.13 : 0.06) * Math.cos(a * 2);
      return r(base * ribOval);
    }, seg(14, 10), { domeStart: true, domeEnd: true });

    // Deep sternum / chest brisket settling warmly down between the forelegs into the pyre.
    s.blob(orient(0.68, 1.90, 0, 0, 0, -0.32, r(0.44), r(0.40), r(0.38)), seg(12, 10));
    // Dorsal shoulder hump / withers ridge bridging the upper back into the neck.
    s.blob(orient(0.44, 2.52, 0, 0, 0, -0.22, r(0.40), r(0.22), r(0.30)), seg(10, 8));
    // Paired sculpted scapulae (shoulder blades), deep rib flanks, and powerful crouched pelvis/haunches.
    for (const side of signs) {
      s.blob(orient(0.46, 2.40, side * 0.29, 0.14 * side, 0, -0.46, r(0.32), r(0.24), r(0.19)), seg(10, 8));
      s.blob(orient(-0.08, 1.95, side * 0.25, 0, 0, 0.10, r(0.48), r(0.31), r(0.22)), seg(10, 8));
      s.blob(orient(-1.12, 1.80, side * 0.33, -0.08 * side, 0, 0.28, r(0.36), r(0.27), r(0.24)), seg(10, 8));
      s.blob(orient(-1.32, 1.62, side * 0.34, 0, 0, 0.16, r(0.28), r(0.26), r(0.22)), seg(10, 8));
    }

    // 2. Regal forward-leaning lion head: sloping cranial vault, brow ridge, broad squared muzzle,
    //    slightly recessed lower jaw & small tucked ears (strictly no cartoon eyes/nose/whiskers).
    s.blob(orient(1.34, 3.24, 0, 0, 0, -0.18, r(0.34), r(0.27), r(0.30)), seg(12, 10));
    // Broad nasal bridge & squared feline muzzle facing east (+X).
    s.blob(orient(1.64, 3.16, 0, 0, 0, -0.34, r(0.25), r(0.15), r(0.19)), seg(10, 8));
    s.blob(orient(1.81, 3.09, 0, 0, 0, -0.06, r(0.13), r(0.13), r(0.18)), seg(10, 8));
    // Slightly recessed lower jaw / chin tucked firmly under the muzzle.
    s.blob(orient(1.66, 2.94, 0, 0, 0, -0.08, r(0.19), r(0.085), r(0.145)), seg(10, 8));
    for (const side of signs) {
      // Defined supraorbital brow ridges & zygomatic cheeks giving sculptural nobility in profile.
      s.blob(orient(1.52, 3.36, side * 0.15, -0.12 * side, -0.18 * side, -0.22, r(0.15), r(0.075), r(0.10)), seg(8, 6));
      s.blob(orient(1.44, 3.11, side * 0.23, 0, 0.16 * side, -0.10, r(0.17), r(0.13), r(0.10)), seg(8, 6));
      // Broad squared upper-lip flanks (smooth feline form, zero whisker dots).
      s.blob(orient(1.75, 3.04, side * 0.12, 0, 0.12 * side, -0.08, r(0.13), r(0.095), r(0.095)), seg(8, 6));
      // Small rounded tucked lion ears set slightly back behind the crown ridge.
      s.blob(orient(1.18, 3.53, side * 0.23, -0.22 * side, -0.20 * side, 0.38, r(0.085), r(0.115), r(0.055)), seg(8, 6));
    }

    // 3. Natural multi-tiered flowing mane: overlapping swept flame-locks cascading smoothly back
    //    over the crown, cheeks, throat, chest brisket, and broad shoulders (no uniform radial spokes).
    const crownCount = withOuterDetail ? 14 : 8;
    for (let i = 0; i < crownCount; i++) {
      const frac = i / crownCount;
      const ang = (frac * 2 - 1) * Math.PI * 0.96 + (rand() - 0.5) * 0.14;
      const cA = Math.cos(ang); // +1 = top crown, -1 = throat/chest
      const sA = Math.sin(ang); // +-1 = cheek sides
      const top = Math.max(0, cA);
      const low = Math.max(0, -cA);
      const len = (0.58 + 0.30 * top + 0.24 * Math.abs(sA) + rand() * 0.16) * (withOuterDetail ? 1.0 : 0.80);
      const lift = 0.14 * top - 0.26 * low + (rand() - 0.3) * 0.10;
      const rootPt = v3(1.24 + 0.08 * cA + (rand() - 0.5) * 0.05, 3.16 + 0.28 * cA, sA * 0.29);
      const midPt = v3(rootPt.x - len * 0.48, rootPt.y + lift * 0.55 + 0.10 * Math.abs(sA), sA * (0.40 + 0.09 * rand()));
      const tipPt = v3(rootPt.x - len * 0.82, rootPt.y + lift + 0.16 + (top > 0.4 ? 0.18 * rand() : 0.08), sA * (0.31 + 0.10 * (1 - top)));
      const baseR = r((withOuterDetail ? 0.16 : 0.14) * (0.86 + 0.26 * top + 0.10 * rand()));
      s.tube(spline([rootPt, midPt, tipPt], seg(9, 6)), (t) => baseR * (1 - 0.72 * t ** 1.15), seg(7, 5), { domeStart: true, domeEnd: true });
    }

    // Tier 2: heavy shoulder cape cascading from nape & flanks across the scapulae and ribcage.
    const capeCount = withOuterDetail ? 16 : 9;
    for (let i = 0; i < capeCount; i++) {
      const frac = i / capeCount;
      const ang = (frac * 2 - 1) * Math.PI * 0.92 + (rand() - 0.5) * 0.12;
      const cA = Math.cos(ang);
      const sA = Math.sin(ang);
      const top = Math.max(0, cA);
      const low = Math.max(0, -cA);
      const len = (0.78 + 0.34 * (1 - low * 0.35) + rand() * 0.22) * (withOuterDetail ? 1.0 : 0.84);
      const rootPt = v3(0.96 + 0.06 * cA, 2.90 + 0.38 * cA - 0.16 * low, sA * 0.36);
      const midPt = v3(rootPt.x - len * 0.52, rootPt.y + 0.08 * top - 0.24 * low + 0.06 * (rand() - 0.5), sA * (0.49 + 0.08 * rand()));
      const tipPt = v3(rootPt.x - len * 0.86, rootPt.y + 0.30 * top - 0.30 * low + 0.14 * rand(), sA * (0.39 + 0.10 * (1 - top)));
      const baseR = r((withOuterDetail ? 0.195 : 0.165) * (0.84 + 0.22 * rand()));
      s.tube(spline([rootPt, midPt, tipPt], seg(9, 6)), (t) => baseR * (1 - 0.70 * t ** 1.1), seg(7, 5), { domeStart: true, domeEnd: true });
    }

    // Tier 3: dense throat/chest bib locks bridging smoothly from under the jaw down into the brisket fire.
    const bibCount = withOuterDetail ? 6 : 4;
    for (let i = 0; i < bibCount; i++) {
      const zSpread = (i / Math.max(1, bibCount - 1) - 0.5) * 0.46;
      const sway = (rand() - 0.5) * 0.08;
      const rootPt = v3(1.18 - Math.abs(zSpread) * 0.25, 2.74 - Math.abs(zSpread) * 0.18, zSpread);
      const midPt = v3(0.96 + sway, 2.26, zSpread * 1.18);
      const tipPt = v3(0.68 + sway * 1.5, 1.76 + (rand() - 0.5) * 0.10, zSpread * 0.92);
      const baseR = r(withOuterDetail ? 0.185 : 0.155);
      s.tube(spline([rootPt, midPt, tipPt], seg(8, 5)), (t) => baseR * (1 - 0.78 * t), seg(7, 5), { domeStart: true, domeEnd: true });
    }

    // 4. Compact crouched forelegs & grounded feline paws tucked firmly onto the burning pyre logs.
    for (const side of signs) {
      const strideX = side > 0 ? 0.06 : -0.04; // subtle natural asymmetry
      const upperArm = spline([
        v3(0.54, 2.22, side * 0.35),
        v3(0.44, 1.84, side * 0.41),
        v3(0.36, 1.56, side * 0.41),
      ], seg(10, 7));
      s.tube(upperArm, (t) => r(THREE.MathUtils.lerp(0.26, 0.20, t)), seg(9, 7), { domeStart: true, domeEnd: true });

      const foreArm = spline([
        v3(0.32, 1.52, side * 0.40),
        v3(0.58 + strideX * 0.4, 1.43, side * 0.37),
        v3(0.82 + strideX * 0.7, 1.33, side * 0.33),
        v3(0.98 + strideX, 1.22, side * 0.31),
      ], seg(14, 10));
      s.tube(foreArm, (t) => r(THREE.MathUtils.lerp(0.20, 0.145, t)), seg(9, 7), { domeStart: true, domeEnd: true });

      // Compact heavy feline forepaw curved slightly downward into the top burning logs (well inside the pyre).
      const px = 1.05 + strideX;
      const pz = side * 0.31;
      s.blob(orient(px, 1.18, pz, 0, 0, -0.22, r(0.19), r(0.10), r(0.16)), seg(10, 8));
      // Subtle sculpted toe ridges tucked downward into the embers (no cartoon claws).
      if (withOuterDetail) {
        for (const toe of [-0.09, -0.03, 0.03, 0.09]) {
          s.blob(orient(px + 0.13 - Math.abs(toe) * 0.18, 1.15, pz + toe, 0, 0, -0.28, r(0.072), r(0.068), r(0.044)), 6);
        }
      }

      // 5. Powerful tucked hind thighs, bent hocks & tucked hind paws hugging the lower flank in the coals.
      const thigh = spline([
        v3(-1.26, 1.72, side * 0.36),
        v3(-0.88, 1.62, side * 0.49),
        v3(-0.78, 1.48, side * 0.50),
      ], seg(10, 7));
      s.tube(thigh, (t) => r(THREE.MathUtils.lerp(0.29, 0.22, t)), seg(9, 7), { domeStart: true, domeEnd: true });

      const hindLeg = spline([
        v3(-0.84, 1.50, side * 0.48),
        v3(-1.46, 1.38, side * 0.46),
        v3(-1.20, 1.28, side * 0.44),
        v3(-0.90, 1.23, side * 0.43),
      ], seg(14, 10));
      s.tube(hindLeg, (t) => r(THREE.MathUtils.lerp(0.21, 0.145, t)), seg(9, 7), { domeStart: true, domeEnd: true });
      s.blob(orient(-0.84, 1.22, side * 0.43, 0, 0, -0.04, r(0.23), r(0.11), r(0.16)), seg(10, 8));
    }

    // 6. Low sinuous feline tail sweeping backward along the pyre floor and curling gently upward to a flame tuft.
    const tail = spline([
      v3(-1.48, 1.70, 0),
      v3(-1.94, 1.44, 0.22),
      v3(-2.34, 1.46, 0.45),
      v3(-2.45, 1.92, 0.51),
      v3(-2.22, 2.38, 0.34),
    ], seg(16, 12));
    s.tube(tail, (t) => r(0.082 * (1 - 0.38 * t) + 0.068 * Math.exp(-(((t - 0.90) / 0.10) ** 2))), seg(8, 6), { domeStart: true, domeEnd: true });

    // 7. Organic asymmetrical rising flame wisps off the mane, shoulders, spine & tail tuft on the outer mantle.
    if (withOuterDetail) {
      const wisps: readonly [THREE.Vector3, number, number, number][] = [
        [v3(1.10, 3.48, 0.04), 1.12, -0.26, 0.11],
        [v3(0.84, 3.30, -0.22), 0.96, -0.24, 0.10],
        [v3(0.82, 3.24, 0.24), 0.88, -0.20, 0.095],
        [v3(0.46, 2.76, 0.02), 1.20, -0.30, 0.13],
        [v3(0.32, 2.58, -0.26), 0.78, -0.22, 0.09],
        [v3(0.24, 2.54, 0.28), 0.82, -0.18, 0.09],
        [v3(-0.08, 2.28, -0.05), 1.05, -0.28, 0.115],
        [v3(-0.48, 2.10, 0.08), 0.86, -0.22, 0.10],
        [v3(-0.88, 1.98, -0.08), 0.74, -0.24, 0.095],
        [v3(-1.26, 1.96, 0.05), 0.68, -0.20, 0.09],
        [v3(-2.22, 2.42, 0.34), 0.56, 0.08, 0.068],
        [v3(-2.34, 2.18, 0.42), 0.44, -0.10, 0.055],
      ];
      for (let i = 0; i < wisps.length; i++) {
        const [base, height, leanX, thick] = wisps[i]!;
        const swayZ = (i % 2 ? 1 : -1) * (0.08 + 0.05 * rand());
        const path = spline([
          base,
          v3(base.x + leanX * 0.45, base.y + height * 0.42, base.z + swayZ),
          v3(base.x + leanX * 0.88, base.y + height * 0.78, base.z - swayZ * 0.55),
          v3(base.x + leanX, base.y + height, base.z + swayZ * 0.2),
        ], 8);
        s.tube(path, (t) => thick * (1 - 0.90 * t ** 1.05), 6, { domeStart: true, domeEnd: true });
      }
    }

    return s.build();
  };

  const uTime = { value: 0 };
  const FIRE_VERTEX = /* glsl */ `
    uniform float uTime;
    uniform float uLayer;
    varying vec3 vLocalPos;
    varying vec3 vNormalV;
    varying vec3 vViewPos;
    void main() {
      vec3 pos = position;
      float h = clamp((position.y - 1.12) / 3.25, 0.0, 1.0);
      float flutter = smoothstep(0.18, 0.95, h);
      float w1 = sin(position.y * 2.7 - uTime * 5.2 + position.x * 1.9);
      float w2 = cos(position.x * 3.1 + position.z * 2.6 - uTime * 6.4);
      float w3 = 0.5 + 0.5 * sin(position.x * 2.3 + position.z * 2.3 - uTime * 7.1);
      float amp = mix(0.018, 0.078, uLayer) * flutter * (0.5 + 0.8 * h);
      pos.x += w1 * amp * 0.72;
      pos.z += w2 * amp * 0.85;
      pos.y += w3 * amp * 0.55;
      vLocalPos = pos;
      vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
      vViewPos = mvPos.xyz;
      vNormalV = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPos;
    }
  `;
  const FIRE_FRAGMENT = /* glsl */ `
    uniform float uTime;
    uniform float uLayer;
    varying vec3 vLocalPos;
    varying vec3 vNormalV;
    varying vec3 vViewPos;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
      float nx00 = mix(n000, n100, f.x);
      float nx10 = mix(n010, n110, f.x);
      float nx01 = mix(n001, n101, f.x);
      float nx11 = mix(n011, n111, f.x);
      float nxy0 = mix(nx00, nx10, f.y);
      float nxy1 = mix(nx01, nx11, f.y);
      return mix(nxy0, nxy1, f.z);
    }

    float fbm3(vec3 p) {
      float v = 0.0;
      v += 0.54 * noise3(p);
      v += 0.30 * noise3(p * 2.07 + vec3(11.3, 4.7, 7.1));
      v += 0.16 * noise3(p * 4.13 + vec3(3.1, 17.9, 13.7));
      return v;
    }

    void main() {
      vec3 q = vLocalPos * vec3(1.35, 1.05, 1.35) + vec3(0.0, -uTime * 1.65, 0.0);
      float n1 = fbm3(q);
      float n2 = fbm3(q * 1.85 + vec3(n1 * 0.85, -uTime * 1.2, 5.2));
      float turb = mix(n1, n2, 0.45);

      float ndv = clamp(abs(dot(normalize(vNormalV), normalize(-vViewPos))), 0.0, 1.0);
      float h = clamp((vLocalPos.y - 1.12) / 3.25, 0.0, 1.0);
      float hearth = 1.0 - smoothstep(0.0, 0.34, h);
      float radialHearth = smoothstep(1.35, 0.25, length(vLocalPos.xz - vec2(0.15, 0.0)));
      float coreVert = smoothstep(1.45, 2.05, vLocalPos.y) * (1.0 - smoothstep(2.65, 3.25, vLocalPos.y));
      float limbMask = smoothstep(1.18, 1.85, vLocalPos.y);

      float coreBias = mix(0.18, 0.02, uLayer);
      float rim = pow(ndv, 1.45);
      float heat = clamp(
        coreBias
          + rim * 0.30
          + (turb - 0.46) * 0.72
          + radialHearth * hearth * 0.22
          + radialHearth * coreVert * 0.28
          - h * mix(0.28, 0.52, uLayer)
          - (1.0 - limbMask) * 0.14,
        0.0,
        1.0
      );

      vec3 cCrimson = vec3(0.90, 0.16, 0.02);
      vec3 cOrange  = vec3(1.00, 0.45, 0.05);
      vec3 cGold    = vec3(1.00, 0.72, 0.14);
      vec3 cWhite   = vec3(1.00, 0.95, 0.76);
      float whiteMask = smoothstep(0.66, 0.94, heat) * radialHearth * coreVert * (1.0 - uLayer * 0.92);
      vec3 fireCol = mix(cCrimson, cOrange, smoothstep(0.08, 0.38, heat));
      fireCol = mix(fireCol, cGold, smoothstep(0.36, 0.72, heat));
      fireCol = mix(fireCol, cWhite, whiteMask);
      float gain = mix(0.95, 0.78, uLayer) * (0.68 + 0.36 * heat) + whiteMask * 0.42;
      vec3 col = fireCol * gain;

      float tipFade = 1.0 - smoothstep(0.62, 1.0, h) * (1.0 - turb * 0.68);
      float edgeSoft = smoothstep(mix(0.14, 0.22, uLayer), mix(0.62, 0.78, uLayer), rim * 0.92 + (turb - 0.48) * 0.46);
      float limbAlpha = mix(0.62, 1.0, smoothstep(0.08, 0.65, radialHearth));
      float baseAlpha = mix(0.62, 0.40, uLayer);
      float alpha = clamp(edgeSoft * tipFade * baseAlpha * limbAlpha * mix(0.70, 1.16, turb), 0.0, 1.0);
      if (uLayer > 0.5) {
        alpha *= smoothstep(0.28, 0.68, turb + ndv * 0.34 - h * 0.38);
      }

      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const makeFireMat = (name: string, layer: number): THREE.ShaderMaterial => {
    const uLayer = { value: layer };
    const mat = new THREE.ShaderMaterial({
      name,
      vertexShader: FIRE_VERTEX,
      fragmentShader: FIRE_FRAGMENT,
      uniforms: { uTime, uLayer },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
      toneMapped: true,
      fog: false,
    });
    mat.customProgramCacheKey = () => 'ari-ravutz-fire';
    mat.userData.tsl = { kind: 'ari-ravutz-fire', uniforms: { uTime, uLayer } };
    return w.ownMaterial(mat);
  };

  const lionGroup = new THREE.Group();
  lionGroup.name = 'ari-ravutz';

  const coreMat = makeFireMat('ari-ravutz-core', 0.0);
  const mantleMat = makeFireMat('ari-ravutz-mantle', 1.0);

  const coreMesh = new THREE.Mesh(buildLionLayer(0.86, false), coreMat);
  coreMesh.name = 'ari-ravutz-core-mesh';
  coreMesh.renderOrder = 22;
  coreMesh.castShadow = false;
  coreMesh.receiveShadow = false;
  coreMesh.raycast = () => undefined;

  const mantleMesh = new THREE.Mesh(buildLionLayer(1.04, true), mantleMat);
  mantleMesh.name = 'ari-ravutz-mantle-mesh';
  mantleMesh.renderOrder = 23;
  mantleMesh.castShadow = false;
  mantleMesh.receiveShadow = false;
  mantleMesh.raycast = () => undefined;

  lionGroup.add(coreMesh, mantleMesh);

  w.animate(lionGroup, at, (elapsed) => {
    uTime.value = elapsed;
    const breath = Math.sin(elapsed * 2.4);
    lionGroup.scale.set(1 + 0.008 * breath, 1 + 0.015 * breath, 1 + 0.008 * breath);
  });
}

/** Four square vertical corner Karnos rising from an altar's top corners (Shemos 27:2; Zevachim 62a; Rashi). */
function horns(w: Workshop, mat: THREE.Material, x0: number, x1: number, y: number, z0: number, z1: number, h: number, r: number): void {
  const half = r * 1.35;
  const wall = Math.max(0.05, half * 0.34);
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      // Square hollow-topped cubic Keren with beveled cornice rim (never curved animal horns).
      w.kit.slab(mat, x - half, x + half, y, y + h * 0.72, z - half, z + half);
      w.kit.ring(mat, x - half, x + half, z - half, z + half, wall, y + h * 0.72, y + h);
      w.kit.ring(mat, x - half - 0.025, x + half + 0.025, z - half - 0.025, z + half + 0.025, wall + 0.025, y + h - 0.07, y + h);
    }
  }
}

/**
 * A curtain across X, drawn back to both sides of an opening. It hangs from `y1` to `y0` between
 * `half` and an edge that leaves `open` amos free on each side of the middle. The woven picture runs
 * over the whole width once, and over the height `tiers` times.
 */
function drape(w: Workshop, mat: THREE.Material, x: number, y0: number, y1: number, half: number, open: number, { tiers = 1, depth = 0.3, z0 = 0 } = {}): void {
  const [cols, rows] = [72, 12];
  const tall = (y1 - y0) / tiers;
  for (const s of signs) {
    for (const face of mat === w.m.tapestry ? signs : [1]) for (let tier = 0; tier < tiers; tier++) {
      const sheet = new Sculpt();
      sheet.grid(rows, cols, (i, j, o) => {
        const [u, v] = [j / cols, i / rows];
        const fold = Math.sin(u * TAU * 7 + s) + 0.3 * Math.sin(u * TAU * 17 + v * 3);
        o.x = x + fold * depth * (0.35 + 0.65 * u) * 0.5;
        o.y = y0 + (tier + v) * tall;
        o.z = z0 + s * (half + (open - half) * u);
        o.u = 0.5 - (face * s * (1 - u)) / 2;
        o.v = v;
      }, { outward: v3(face, 0, 0) });
      w.kit.add(face > 0 ? mat : w.m.tapestryBack, sheet.build(), false);
    }
    // The cord and jamb anchor ring that hold the folds back (only when the curtain is parted open).
    if (open > 0.01) {
      const y = y0 + (y1 - y0) * 0.38;
      const innerZ = z0 + s * (open + 0.08);
      const jambZ = z0 + s * half;
      const faceX = x + depth * 0.56;
      w.kit.rod(w.m.gold, [faceX, y, innerZ], [x, y + 0.38, jambZ], 0.048, 6);
      w.kit.add(w.m.gold, new THREE.TorusGeometry(0.14, 0.032, 6, 12).rotateY(Math.PI / 2).translate(x, y + 0.38, jambZ - s * 0.04), false);
      w.kit.add(w.m.gold, new THREE.TorusGeometry(0.12, 0.028, 6, 10).rotateY(Math.PI / 2).translate(faceX, y, innerZ), false);
    }
  }
}

/**
 * A parted curtain across Z (for north/south Azarah gates running along X), hanging from `y1` to `y0`
 * between `x0 - half` and `x0 + half` with `open` amos clear on each side of `x0`. Batches cleanly into `w.kit`.
 */
function drapeAcrossZ(
  w: Workshop,
  mat: THREE.Material,
  x0: number,
  z: number,
  y0: number,
  y1: number,
  half: number,
  open: number,
  { depth = 0.2, rod = true } = {},
): void {
  const [cols, rows] = [36, 8];
  for (const s of signs) {
    for (const face of mat === w.m.tapestry ? signs : [1]) {
      const sheet = new Sculpt();
      sheet.grid(rows, cols, (i, j, o) => {
        const [u, v] = [j / cols, i / rows];
        const fold = Math.sin(u * TAU * 6 + s) + 0.28 * Math.sin(u * TAU * 15 + v * 3);
        o.x = x0 + s * (half + (open - half) * u);
        o.y = y0 + v * (y1 - y0);
        o.z = z + fold * depth * (0.35 + 0.65 * u) * 0.5;
        o.u = 0.5 + (face * s * (1 - u)) / 2;
        o.v = v;
      }, { outward: v3(0, 0, face) });
      w.kit.add(face > 0 ? mat : w.m.tapestryBack, sheet.build(), false);
    }
    if (open > 0.01) {
      const y = y0 + (y1 - y0) * 0.38;
      const innerX = x0 + s * (open + 0.08);
      const jambX = x0 + s * half;
      const faceZ = z + depth * 0.56;
      w.kit.rod(w.m.gold, [innerX, y, faceZ], [jambX, y + 0.34, z], 0.042, 6);
      w.kit.add(w.m.gold, new THREE.TorusGeometry(0.13, 0.028, 6, 10).translate(jambX - s * 0.04, y + 0.34, z), false);
      w.kit.add(w.m.gold, new THREE.TorusGeometry(0.11, 0.024, 6, 10).translate(innerX, y, faceZ), false);
    }
  }
  if (rod) {
    w.kit.rod(w.m.gold, [x0 - half - 0.14, y1 + 0.1, z], [x0 + half + 0.14, y1 + 0.1, z], 0.09, 8);
    for (const s of signs) {
      for (let i = 0; i < 5; i++) {
        const rx = x0 + s * lerp(open + 0.05, half - 0.1, i / 4);
        w.kit.add(w.m.gold, new THREE.TorusGeometry(0.15, 0.03, 5, 10).translate(rx, y1 + 0.05, z), false);
      }
    }
  }
}

/**
 * Closed elliptical spun-gold cuff band with top/bottom rolled bead lips and a gently domed outer belly.
 * Uses analytic welded normals across `a = 0 / 2π` so there are zero flat vertical stripes or seam creases.
 */
function rolledEllipticalCuff(xHalf: number, zHalf: number, halfH: number, thick: number, beadR: number, radialSegments = 48): THREE.BufferGeometry {
  const midR = -thick * 0.5;
  const rIn = midR - beadR;
  const belly = thick * 0.25;
  const joinAngle = 0.42;
  const joinY = halfH - beadR * Math.sin(joinAngle);
  const prof: [number, number][] = [];
  for (let s = 0; s <= 7; s++) {
    const t = Math.PI + (Math.PI + joinAngle) * (s / 7);
    prof.push([midR + Math.cos(t) * beadR, -halfH + Math.sin(t) * beadR]);
  }
  for (let s = 1; s < 8; s++) {
    const u = s / 8;
    prof.push([Math.sin(u * Math.PI) * belly, -joinY + u * 2 * joinY]);
  }
  for (let s = 0; s <= 7; s++) {
    const t = -joinAngle + (Math.PI + joinAngle) * (s / 7);
    prof.push([midR + Math.cos(t) * beadR, halfH + Math.sin(t) * beadR]);
  }
  for (let s = 1; s < 4; s++) prof.push([rIn, halfH - (s / 4) * 2 * halfH]);

  const profCount = prof.length;
  const profNorm: [number, number][] = prof.map((_, j) => {
    const prev = prof[(j - 1 + profCount) % profCount]!;
    const next = prof[(j + 1) % profCount]!;
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dy, -dr) || 1;
    return [dy / len, -dr / len];
  });

  const stride = radialSegments + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= profCount; j++) {
    const pj = j === profCount ? 0 : j;
    const [rOff, py] = prof[pj]!;
    const [nr, ny] = profNorm[pj]!;
    const rx = xHalf + rOff;
    const rz = zHalf + rOff;
    const v = j / profCount;
    for (let i = 0; i <= radialSegments; i++) {
      const a = i === radialSegments ? 0 : (i / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(ca * rx, py, sa * rz);
      const hx = ca / rx;
      const hz = sa / rz;
      const hlen = Math.hypot(hx, hz) || 1;
      const nx = nr * (hx / hlen);
      const nz = nr * (hz / hlen);
      const nlen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nlen, ny / nlen, nz / nlen);
      uvs.push(i / radialSegments, v);
    }
  }
  for (let j = 0; j < profCount; j++) {
    for (let i = 0; i < radialSegments; i++) {
      const p00 = j * stride + i;
      const p10 = p00 + 1;
      const p01 = p00 + stride;
      const p11 = p01 + 1;
      indices.push(p00, p01, p10, p10, p01, p11);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Opposite-end folded Paroches (Mishnah Yoma 5:1, Amah Traksin).
 * Spans solidly from the fixed wall (`-open * half`) past the center (`z = 0`), then folds back at its
 * free end (`open = +1` south, `-1` north) with a golden clasp ring and pin, along the edge of `parochesEdgeAt`.
 * Uses 3 pleated surface LOD densities via `Detail` (`THREE.LOD`) so triangle count stays light.
 */
function foldedDrape(
  w: Workshop,
  mat: THREE.Material,
  x: number,
  y0: number,
  y1: number,
  half: number,
  out: 1 | -1,
  open: 1 | -1,
  { tiers = 2, depth = 0.28 } = {},
): void {
  const { smoothstep } = THREE.MathUtils;
  const clasp = y0 + Math.min(11, (y1 - y0) * 0.35);
  const edge = (y: number): number => parochesEdgeAt(y - y0, clasp - y0, y1 - y0, half);
  const cloth = (nu: number, nv: number, face: number): THREE.BufferGeometry => {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    // The tapestry clamps at its hem. Duplicate the shared row so each tier has UVs from 0 to 1.
    const rows = Math.ceil(nv / tiers);
    for (let tier = 0; tier < tiers; tier++) for (let j = 0; j <= rows; j++) {
      const v = (tier + j / rows) / tiers;
      const y = lerp(y0, y1, v);
      const end = edge(y);
      const gather = (half - end) / half;
      // Naturally cinch pleats inside the spun-gold tie-back cuff so no fold ridge pokes through the band.
      const claspDy = (y - clasp) / 1.05;
      const pinch = 1 - 0.62 * Math.exp(-(claspDy * claspDy));
      for (let i = 0; i <= nu; i++) {
        const u = i / nu; // 0 at fixed wall (-open * half), 1 at free folded edge
        const pleat = 0.08 + gather * depth * (0.25 + 0.75 * u);
        const turn = u * TAU * 14 + Math.sin(v * 2.5) * 0.35;
        const fold = Math.sin(turn) + 0.22 * Math.sin(u * TAU * 31 + v * 4.5);
        const roll = gather * 0.16 * smoothstep(u, 0.92, 1);
        position.push(
          out * ((fold * pleat * 0.55 + roll) * pinch),
          y,
          open * lerp(-half, end, u ** (1 - 0.1 * gather)),
        );
        uv.push(0.5 - face * open * (u - 0.5), j / rows);
      }
    }
    for (let tier = 0; tier < tiers; tier++) for (let j = 0; j < rows; j++) {
      for (let i = 0; i < nu; i++) {
        const p = (tier * (rows + 1) + j) * (nu + 1) + i;
        index.push(...(open * face > 0 ? [p, p + nu + 2, p + 1, p, p + nu + 1, p + nu + 2] : [p, p + 1, p + nu + 2, p, p + nu + 2, p + nu + 1]));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  };
  const lod = new Detail();
  lod.name = `era-paroches-${open > 0 ? 'south-open' : 'north-open'}`;
  for (const [nu, nv, dist] of [[108, 22, 0], [52, 12, 14], [22, 6, 30]] as const) {
    const level = new THREE.Group();
    for (const face of signs) {
      const mesh = new THREE.Mesh(cloth(nu, nv, face), face > 0 ? mat : w.m.tapestryBack);
      mesh.name = lod.name;
      mesh.position.x = x;
      mesh.userData.parochesCloth = true;
      mesh.receiveShadow = true;
      if (dist === 30 && face > 0) w.cast([mesh.geometry], [mx([x, 0, 0])], true);
      tagSource(mesh, w.kit.source);
      level.add(mesh);
    }
    lod.addLevel(level, dist);
  }
  tagSource(lod, w.kit.source);
  w.solids.add(lod);

  // Single smooth closed elliptical rolled-rim band (curved outer belly + top/bottom bead lips) with analytic welded seam normals.
  const k = w.kit;
  const zInner = edge(clasp) - 0.50;
  const zOuter = edge(clasp) + 0.08;
  const claspZ = open * ((zInner + zOuter) / 2);
  const zHalf = (zOuter - zInner) / 2;
  const xMin = -0.11;
  const xMax = 0.16;
  const cx = x + out * ((xMin + xMax) / 2);
  const xHalf = (xMax - xMin) / 2;
  k.add(w.m.gold, rolledEllipticalCuff(xHalf, zHalf, 0.15, 0.055, 0.032).translate(cx, clasp, claspZ), false);
  k.add(w.m.gold, new THREE.SphereGeometry(0.12, 14, 10).scale(0.5, 1, 1).translate(x + out * (xMax + 0.02), clasp, claspZ), false);
  k.rod(w.m.gold, [x, y1 + 0.22, -half - 0.1], [x, y1 + 0.22, half + 0.1], 0.12, 12);
  for (let i = 0; i < 18; i++) {
    const rz = lerp(-half + 0.25, half - 0.25, i / 17);
    k.add(w.m.gold, new THREE.TorusGeometry(0.2, 0.04, 6, 12).rotateY(Math.PI / 2).translate(x, y1 + 0.14, rz), false);
  }
}

/**
 * Subtle FrontSide volumetric sunbeam shafts entering the Bayis Sheni Ulam & Heichal through
 * the monumental eastern doorway and high southern clerestory. Zero dynamic PointLights, single
 * merged draw call, fades with sun direction/atmosphere, and disposes cleanly with BuiltEra.
 */
function sheniSunbeams(U: number, lowerTop: number): AnimatedEffect {
  const down = new THREE.Vector3(0, -1, 0);
  const shafts: THREE.BufferGeometry[] = [];
  const addShaft = (posAmos: V3, dir: V3, lengthM: number, r0: number, r1: number, flatten = 1): void => {
    const geo = createSunbeamGeometry(lengthM, r0, r1, flatten);
    const q = new THREE.Quaternion().setFromUnitVectors(down, new THREE.Vector3(...dir).normalize());
    geo.applyQuaternion(q);
    geo.translate(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);
    shafts.push(geo);
  };
  // Main sunlit shaft streaming through the Heichal portal & parted outer Paroches onto the golden floor
  addShaft([-67.2, U + 15.8, 0], [-0.76, -0.61, 0.22], 15.5, 1.05, 2.35, 1.35);
  // Flanking high shafts angling into the monumental Ulam through the 40-amah eastern gateway
  addShaft([-53.2, U + 33.5, -2.8], [-0.52, -0.82, 0.24], 16.5, 1.1, 2.1, 1.15);
  addShaft([-53.2, U + 33.5, 2.8], [-0.52, -0.82, 0.24], 16.5, 1.1, 2.1, 1.15);
  // High southern clerestory rays angling down into the upper Heichal toward the Menorah & Incense Altar
  for (const x of [-80, -90, -100]) {
    addShaft([x, lowerTop - 4.2, 9.6], [-0.18, -0.84, -0.51], 14.5, 0.85, 1.75, 0.55);
  }
  const geometry = mergeGeometries(shafts, false)!;
  for (const s of shafts) s.dispose();
  const baseStrength = 0.105;
  const material = createVolumetricSunbeamMaterial({ strength: baseStrength, softness: 2.0, dust: 0.72 });
  material.uniforms.uSeed!.value = 1.73;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sheni-sunbeams';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 30;
  mesh.raycast = () => undefined;
  const object = new THREE.Group();
  object.name = 'sheni-sunbeams';
  object.add(mesh);
  let intensity = 1;
  let lastStrength = baseStrength;
  const syncStrength = (): void => {
    const eff = lastStrength * intensity;
    material.uniforms.uStrength!.value = eff;
    object.visible = eff > 0.004;
  };
  return {
    object,
    light: null,
    update(elapsed) {
      if (object.visible) material.update(elapsed);
    },
    setIntensity(value) {
      intensity = Math.max(0, value);
      syncStrength();
    },
    setAtmosphere(state) {
      const sunFactor = Math.max(0.15, Math.min(1, 0.4 + state.sunDirection.x * 0.6 + Math.max(0, state.sunDirection.y) * 0.35));
      lastStrength = baseStrength * state.beamStrength * sunFactor;
      (material.uniforms.uColor!.value as THREE.Color).copy(state.sunRadiance).multiplyScalar(0.62);
      syncStrength();
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/** A stud or a knop from afar, with the radius `r`. */
const farKnop = (r: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(r * 1.12);

type Assemble = (add: (mat: THREE.Material, geo: THREE.BufferGeometry) => void) => void;

/** One shape for each material of a piece. */
function shapesOf(assemble: Assemble): Version['parts'] {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  assemble((mat, geo) => {
    const tile = mat.userData.tileMeters as readonly [number, number] | undefined;
    const g = tile ? applyBoxUV(geo, [tile[0] / AMAH, tile[1] / AMAH]) : geo.index ? geo.toNonIndexed() : geo;
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
    const list = parts.get(mat);
    if (list) list.push(g);
    else parts.set(mat, [g]);
  });
  return [...parts].map(([mat, list]) => [mat, mergeGeometries(list, false)!] as const);
}

/** A piece of several materials, made once and shown in many places. `far` builds a plainer one, for `from` metres and more. */
function repeated(w: Workshop, name: string, matrices: readonly THREE.Matrix4[], build: Assemble, far?: { from: number; build: Assemble }, { cells, ...plan }: Omit<Plan, 'far'> = {}): void {
  const near = shapesOf(build);
  flock(w, name, matrices, far ? [{ from: 0, parts: near }, { from: far.from, parts: shapesOf(far.build) }] : versionsOf(near, matrices.length, unitOf(matrices), cells), plan);
}

/** The same for small pieces that nobody sees from more than `reach` metres away, such as beams under a ceiling. They throw no shadow. */
function nearby(w: Workshop, name: string, reach: number, matrices: readonly THREE.Matrix4[], build: Assemble): void {
  flock(w, name, matrices, [{ from: 0, parts: shapesOf(build) }, { from: reach, parts: [] }], { shadow: null });
}

const block = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/**
 * Width in amos of one tile of the Yeri'os. It holds two Cheruvim side by side and two above each other, so each has
 * one Yeri'ah of 4 amos. Multiples of 4 amos from the origin fall between them.
 */
const YERIAH = 8;

/**
 * The relief of bronze, projected on flat faces. One tile is `size` amos wide. It has four bands of Peka'im and
 * lilies, at every quarter of its height, and eight of each side by side. A band is 0.14 of `size` high, and one has
 * its middle at the height of `origin`.
 */
const onRelief = (geo: THREE.BufferGeometry, size: number, [x, y, z]: V3): THREE.BufferGeometry => applyBoxUV(geo, size, [-x, -y, -z]);

/** Distance along a profile from its first point to each of its points. */
function reachOf(pts: Profile): number[] {
  let sum = 0;
  return pts.map(([r, h], i) => (sum += i ? Math.hypot(r - pts[i - 1]![0], h - pts[i - 1]![1]) : 0));
}

/** V of the relief along a profile: a tile is `size` amos high, and a band has its middle at point `at`. */
function bandsAlong(pts: Profile, size: number, at: number): number[] {
  const reach = reachOf(pts);
  return reach.map((s) => (s - reach[at]!) / size);
}

/** A solid of revolution with the relief round it, `tiles` times. Its motifs keep their shape where the radius is that of point `at`. */
function reliefLathe(pts: Profile, seg: number, tiles: number, at: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  const v = bandsAlong(pts, (TAU * pts[at]![0]) / tiles, at);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tiles, v[i % pts.length]!);
  return g;
}

// ---------------------------------------------------------------------------
// ERA 1: THE MISHKAN
// ---------------------------------------------------------------------------

/** A rope of three twisted strands, one amah long and one amah thick, along Y. Stretched to each length. */
function ropeGeometry(turns: number, steps = 6, sides = 4): THREE.BufferGeometry {
  // Twisted at about its true proportions, because a tube keeps its thickness only there.
  const long = turns * 7;
  const rope = new Sculpt();
  for (let k = 0; k < 3; k++) {
    const strand = range(turns * steps + 1).map((i) => {
      const t = i / (turns * steps);
      const a = t * turns * TAU + (k * TAU) / 3;
      return v3(Math.cos(a) * 0.5, (t - 0.5) * long, Math.sin(a) * 0.5);
    });
    rope.tube(strand, () => 0.56, sides);
  }
  return rope.build().scale(1, 1 / long, 1);
}

/** The same rope from afar: six sides that taper a little towards the peg. */
const plainRope = (): THREE.BufferGeometry => new THREE.CylinderGeometry(1, 0.85, 1, 6, 1, true).toNonIndexed();

/** Pillars cased in gold with golden hooks, which carry the Masach or the Paroches. Shemos 26:32, 26:37. */
function poles(w: Workshop, zs: readonly number[], x: number, socket: THREE.Material, socketScale = 1): void {
  const { kit: k, m } = w;
  for (const z of zs) {
    k.cyl(m.gold, x, 0.3, z, 0.2, 9.5, 16);
    const r = socketScale;
    k.lathe(socket, x, 0, z, [[0.46 * r, 0], [0.46 * r, 0.2], [0.36 * r, 0.28], [0.34 * r, 0.42], [0.22 * r, 0.46]], 16, true);
    for (const y of [3.3, 6.6, 9.4]) k.lathe(m.gold, x, y, z, [[0.2, 0], [0.26, 0.03], [0.26, 0.13], [0.2, 0.16]], 16);
    k.lathe(m.gold, x, 9.6, z, [[0.2, 0], [0.31, 0.1], [0.31, 0.28], [0.2, 0.36], [0.001, 0.38]], 16);
    k.rod(m.gold, [x, 9.56, z], [x + 0.36, 9.56, z], 0.035, 6);
  }
  k.rod(m.gold, [x + 0.3, 9.6, -5], [x + 0.3, 9.6, 5], 0.05, 8);
}

/**
 * Mizbeach HaNechoshes, 5 × 5 × 3 amos, with its fire, its ramp on the south and the Kohanim who serve at it.
 * The Mishkan and Shiloh have the same one. Their fill and ramp differ.
 */
function bronzeAltar(w: Workshop, [ax, , az]: V3, ramp: 'earth' | 'stone', seed: number): void {
  const { m } = w;
  const stone = ramp === 'stone';
  const surface = stone ? 3.05 : 2.9;
  const surface10 = stone ? 9.05 : 8.92;
  const buildMachbarAndStaves = (k: Kit, n0: number, n1: number, barY: number, tagSuffix: string, grateY: number): void => {
    const machbarBronze = w.noPointLights(m.bronze);
    // Rashi (Shemos 27:4–5): exterior copper net wrapping the lower half of the bronze altar.
    w.variant(`mishkan-michbar-exterior${tagSuffix}`, true, () => {
      const mk = w.kit;
      const net = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
      const knots: THREE.Matrix4[] = [];
      const wires: THREE.Matrix4[] = [];
      const cells = 12;
      for (const face of range(4)) {
        const turn = new THREE.Matrix4().makeRotationY((face * Math.PI) / 2).setPosition(ax, 0, az);
        for (let i = -3; i < cells; i++) {
          for (const lean of signs) {
            const step = 5 / cells;
            const run = 3 * step;
            let [a, b] = [-2.5 + i * step, -2.5 + i * step + run];
            let [ya, yb] = [n0, n1];
            if (a < -2.5) { ya = n0 + ((-2.5 - a) / run) * (n1 - n0); a = -2.5; }
            if (b > 2.5) { yb = n0 + ((2.5 - (b - run)) / run) * (n1 - n0); b = 2.5; }
            wires.push(turn.clone().multiply(link([lean * a, ya, 2.6], [lean * b, yb, 2.6], 0.024)));
          }
        }
        for (const row of [1, 3, 5]) for (let i = 0; i < cells; i++) {
          knots.push(turn.clone().multiply(mx([-2.5 + ((i + 0.5) * 5) / cells, n0 + (row / 6) * (n1 - n0), 2.62], [0, 0, Math.PI / 4], [1, 1, 0.6])));
        }
        for (const y of [n0, n1]) wires.push(turn.clone().multiply(link([-2.6, y, 2.6], [2.6, y, 2.6], 0.045)));
      }
      batch(w, machbarBronze, net, wires, `machbar${tagSuffix}`);
      batch(w, machbarBronze, new THREE.OctahedronGeometry(0.058), knots, `machbar-knots${tagSuffix}`);
      for (const x of signs) for (const z of signs) mk.slab(m.bronze, ax + x * 2.6 - 0.07, ax + x * 2.6 + 0.07, n0 - 0.08, n1 + 0.04, az + z * 2.6 - 0.07, az + z * 2.6 + 0.07);
    });
    // Chizkuni (Shemos 27:5): riveted copper mesh grate recessed inside the hollow earth-filled shaft.
    w.variant(`mishkan-michbar-interior${tagSuffix}`, false, () => {
      const ik = w.kit;
      const inner = 2.16;
      const barR = 0.028;
      // Heavy riveted inner frame seated cleanly inside the bronze shaft walls.
      ik.ring(m.bronze, ax - inner + 0.10, ax + inner - 0.10, az - inner + 0.10, az + inner - 0.10, 0.10, grateY - 0.05, grateY + 0.05);
      const grateBars: THREE.Matrix4[] = [];
      const rivets: THREE.Matrix4[] = [];
      const bars = 9;
      for (let i = 0; i < bars; i++) {
        const u = -inner + 0.16 + ((i + 0.5) / bars) * (2 * inner - 0.32);
        grateBars.push(
          link([ax - inner + 0.06, grateY, az + u], [ax + inner - 0.06, grateY, az + u], barR),
          link([ax + u, grateY, az - inner + 0.06], [ax + u, grateY, az + inner - 0.06], barR),
        );
      }
      for (let i = 0; i < bars; i++) {
        const ux = -inner + 0.16 + ((i + 0.5) / bars) * (2 * inner - 0.32);
        for (let j = 0; j < bars; j++) {
          const uz = -inner + 0.16 + ((j + 0.5) / bars) * (2 * inner - 0.32);
          rivets.push(mx([ax + ux, grateY + 0.022, az + uz], [0, Math.PI / 4, 0], [1, 0.55, 1]));
        }
      }
      // Flush exterior mounting studs showing where the recessed interior grate bolts through the bronze walls.
      for (const face of range(4)) {
        const turn = new THREE.Matrix4().makeRotationY((face * Math.PI) / 2).setPosition(ax, 0, az);
        for (const u of [-1.8, -0.9, 0, 0.9, 1.8]) {
          rivets.push(turn.clone().multiply(mx([u, n1 - 0.08, 2.52], [0, 0, Math.PI / 4], [1.1, 1.1, 0.55])));
        }
      }
      batch(w, machbarBronze, new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), grateBars, `machbar-interior-bars${tagSuffix}`, { shadow: null });
      batch(w, machbarBronze, new THREE.OctahedronGeometry(0.052), rivets, `machbar-interior-rivets${tagSuffix}`, { shadow: null });
    });
    for (const s of signs) {
      k.rod(m.bronze, [ax + s * 2.82, barY, az - 3.6], [ax + s * 2.82, barY, az + 3.6], 0.08, 10);
      for (const e of signs) {
        k.sph(m.bronze, ax + s * 2.82, barY, az + e * 3.6, 0.11, 10);
        k.add(m.bronze, new THREE.TorusGeometry(0.155, 0.05, 6, 16).translate(ax + s * 2.82, barY, az + e * 2.2), false);
        k.slab(m.bronze, Math.min(ax + s * 2.58, ax + s * 2.66), Math.max(ax + s * 2.58, ax + s * 2.66), barY - 0.28, barY + 0.18, az + e * 2.2 - 0.2, az + e * 2.2 + 0.2);
        k.slab(m.bronze, Math.min(ax + s * 2.64, ax + s * 2.72), Math.max(ax + s * 2.64, ax + s * 2.72), barY - 0.08, barY + 0.08, az + e * 2.2 - 0.08, az + e * 2.2 + 0.08);
      }
    }
  };
  const buildSculptedEarthRamp = (k: Kit, topH: number, runLen: number): void => {
    const bank = new Sculpt();
    const rough = (x: number, z: number): number => 0.035 * Math.sin(x * 5.1 + z * 2.3) + 0.03 * Math.sin(z * 4.7 - x * 3.1);
    bank.grid(40, 24, (i, j, o) => {
      const [t, u] = [i / 40, (j / 24) * 2 - 1];
      const side = Math.max(0, Math.abs(u) - 0.62) / 0.38;
      const high = topH * (1 - t);
      o.x = ax + Math.sign(u) * (Math.min(Math.abs(u), 0.62) / 0.62) * 1.4 + Math.sign(u) * side * (0.15 + Math.min(high, 3.6) * 0.28);
      o.z = az + 2.5 + t * runLen;
      o.y = Math.max(0.03, high * (1 - side) + (side > 0 ? 0.6 : 0.25) * rough(o.x, o.z) * Math.min(1, high));
      o.u = (o.x + side * high * Math.sign(u)) / 10;
      o.v = -o.z / 10;
    }, { outward: v3(0, 1, 0) });
    k.add(m.earth, bank.build(), false);
  };
  const rampNotch = { s: [{ a: ax - 1.65, b: ax + 1.65, y0: 0, y1: 12 }] };
  // R' Yehudah (Zevachim 59b-60a): 3 amos tall literally, with 1-amah Karkov halfway up (notched cleanly at south ramp).
  w.variant('mishkan-altar-3', true, () => {
    const k = w.kit;
    w.about('mishkan_bronze_altar', () => {
    // In Shiloh it was hollow and full of stones, as Rabbi Nasan holds (Zevachim 61b), and they show inside its rim.
    if (stone) k.slab(m.bronze, ax - 2.5, ax + 2.5, 0.04, 2.8, az - 2.5, az + 2.5);
    else {
      // Hollow boards filled at each encampment (Shemos 27:8, Rashi to 20:21).
      k.ring(m.bronze, ax - 2.2, ax + 2.2, az - 2.2, az + 2.2, 0.3, 0.04, 3);
      k.slab(m.earth, ax - 2.2, ax + 2.2, 0.04, surface, az - 2.2, az + 2.2);
    }
    // Karkov: 1-amah-wide walkway ledge around the 5 × 5 bronze altar halfway up (Shemos 27:5; Zevachim 62a), notched at south ramp.
    k.ring(m.bronze, ax - 2.5, ax + 2.5, az - 2.5, az + 2.5, 1.0, 1.5, 1.62, rampNotch);
    k.ring(m.bronze, ax - 3.42, ax + 3.42, az - 3.42, az + 3.42, 0.12, 1.62, 1.72, rampNotch);
    if (stone) {
      k.ring(m.bronze, ax - 2.28, ax + 2.28, az - 2.28, az + 2.28, 0.32, 2.8, 3.05);
      k.slab(m.drystone, ax - 2.28, ax + 2.28, 2.8, 2.94, az - 2.28, az + 2.28);
      const rand = seededRandom(seed);
      const stones = range(64).map((i) => {
        const [x, z] = [(i % 8) - 3.5, Math.floor(i / 8) - 3.5].map((c) => c * 0.555 + (rand() - 0.5) * 0.14);
        return mx([ax + x!, 2.96, az + z!], [(rand() - 0.5) * 0.14, rand() * TAU, (rand() - 0.5) * 0.14], [0.5 + rand() * 0.14, 0.17 + rand() * 0.06, 0.42 + rand() * 0.14]);
      });
      batch(w, m.granite, applyBoxUV(new THREE.IcosahedronGeometry(0.62, 1), 2), stones, 'altar-stones', { shadow: null });
    }
    k.ring(m.bronze, ax - 2.55, ax + 2.55, az - 2.55, az + 2.55, 0.09, 2.74, 2.9);
    buildMachbarAndStaves(k, 0.28, 1.46, 1.28, '', stone ? 3.01 : surface + 0.03);
    horns(w, m.bronze, ax - 2.32, ax + 2.32, stone ? 3.03 : 3, az - 2.32, az + 2.32, 0.62, 0.2);
    if (ramp === 'stone') {
      k.prismZY(m.fieldstone, ax - 1.4, ax + 1.4, [[az + 2.5, 0.04], [az + 2.5, 3], [az + 11.5, 0.04]]);
      for (const s of signs) k.prismZY(m.whitewash, ax + s * 1.5 - 0.14, ax + s * 1.5 + 0.14, [[az + 2.5, 0.04], [az + 2.5, 3.14], [az + 2.75, 3.14], [az + 11.95, 0.04]]);
    } else {
      buildSculptedEarthRamp(k, 3, 9);
    }
    });
  });
  // R' Yose & Rashi (Zevachim 59b-60a; Rashi Shemos 27:1, 5): 10 amos tall with 1-amah Karkov ledge at 6 amos, Machbar below, staves & tall ramp.
  w.variant('mishkan-altar-10', false, () => {
    const vk = w.kit;
    w.about('mishkan_bronze_altar', () => {
      vk.ring(m.bronze, ax - 2.2, ax + 2.2, az - 2.2, az + 2.2, 0.3, 0.04, 9.0);
      vk.slab(stone ? m.drystone : m.earth, ax - 2.2, ax + 2.2, 0.04, surface10, az - 2.2, az + 2.2);
      // 1-amah Karkov walkway ledge at y = 6.0 amos (3 amos below the 9-amah top rim; Zevachim 59b), notched cleanly at south ramp.
      vk.ring(m.bronze, ax - 2.5, ax + 2.5, az - 2.5, az + 2.5, 1.0, 5.9, 6.08, rampNotch);
      vk.ring(m.bronze, ax - 3.42, ax + 3.42, az - 3.42, az + 3.42, 0.12, 6.08, 6.20, rampNotch);
      if (stone) {
        vk.ring(m.bronze, ax - 2.28, ax + 2.28, az - 2.28, az + 2.28, 0.32, 8.8, 9.05);
        const rand = seededRandom(seed + 10);
        const stones10 = range(64).map((i) => {
          const [x, z] = [(i % 8) - 3.5, Math.floor(i / 8) - 3.5].map((c) => c * 0.555 + (rand() - 0.5) * 0.14);
          return mx([ax + x!, 8.96, az + z!], [(rand() - 0.5) * 0.14, rand() * TAU, (rand() - 0.5) * 0.14], [0.5 + rand() * 0.14, 0.17 + rand() * 0.06, 0.42 + rand() * 0.14]);
        });
        batch(w, m.granite, applyBoxUV(new THREE.IcosahedronGeometry(0.62, 1), 2), stones10, 'altar-stones-10', { shadow: null });
      }
      vk.ring(m.bronze, ax - 2.55, ax + 2.55, az - 2.55, az + 2.55, 0.10, 8.82, 9.0);
      buildMachbarAndStaves(vk, 4.5, 5.88, 5.45, '-10', stone ? 9.01 : surface10 + 0.03);
      horns(w, m.bronze, ax - 2.32, ax + 2.32, stone ? 9.03 : 9.0, az - 2.32, az + 2.32, 1.0, 0.24);
      if (ramp === 'stone') {
        vk.prismZY(m.fieldstone, ax - 1.5, ax + 1.5, [[az + 2.5, 0.04], [az + 2.5, 9.0], [az + 20.5, 0.04]]);
        for (const s of signs) {
          vk.prismZY(m.whitewash, ax + s * 1.58 - 0.14, ax + s * 1.58 + 0.14, [[az + 2.5, 0.04], [az + 2.5, 9.14], [az + 2.75, 9.14], [az + 20.85, 0.04]]);
        }
      } else {
        buildSculptedEarthRamp(vk, 9.0, 18.0);
      }
    });
  });
  let fireObj: THREE.Object3D | undefined;
  w.about('mishkan_bronze_altar', () => {
    fireObj = w.fire([ax, surface, az], 1.35, { smokeHeight: 26, seed, range: 14 });
    ashMound(w, [ax + 4.9, 0.04, az - 1.6], 0.42);
  });
  const watchKohen = w.person('watch-fire', [ax - 1.95, surface, az + 0.9], EAST);
  // Lift Kohanim so forward toes uphill on the slope sit cleanly atop the tread (extra +0.08 on rough earth).
  const rampLift = stone ? 0.24 : 0.32;
  const ramp0 = w.person('ramp-0', [ax - 0.15, rampAt(6.4) + rampLift, az + 6.4], NORTH);
  const ramp1 = w.person('ramp-1', [ax + 0.2, rampAt(9.6) + rampLift, az + 9.6], NORTH);
  w.person('service-1', [ax + 3.6, 0.04, az - 5.4], NORTH);
  w.person('embers', [ax + 6.9, 0.04, az - 1.6], WEST);
  function rampAt(z: number): number { return 3 * (1 - (z - 2.5) / 9); }
  function rampAt10(z: number): number { return 9 * (1 - (z - 2.5) / 18); }
  let lastTall = false;
  w.onShittah((options) => {
    const tall = options.mishkanAltarHeight === 'r_yose_10';
    if (tall === lastTall) return;
    lastTall = tall;
    if (fireObj) {
      fireObj.position.y = (tall ? surface10 : surface) * AMAH;
      fireObj.updateMatrix();
      fireObj.updateMatrixWorld(true);
    }
    const lift10 = stone ? 0.34 : 0.42;
    const placeFigure = (fig: THREE.Group | undefined, pos: V3): void => {
      if (!fig) return;
      fig.position.set(pos[0] * AMAH, pos[1] * AMAH, pos[2] * AMAH);
      fig.updateMatrix();
      fig.updateMatrixWorld(true);
      updateFigureBounds(fig);
    };
    placeFigure(watchKohen, [ax - 1.95, tall ? surface10 : surface, az + 0.9]);
    placeFigure(ramp0, [ax - 0.15, tall ? rampAt10(8.5) + lift10 : rampAt(6.4) + rampLift, az + (tall ? 8.5 : 6.4)]);
    placeFigure(ramp1, [ax + 0.2, tall ? rampAt10(14.5) + lift10 : rampAt(9.6) + rampLift, az + (tall ? 14.5 : 9.6)]);
    w.refreshCrowd();
  });
}

/** A point of a `Sculpt` grid. */
type GridPoint = Parameters<Parameters<Sculpt['grid']>[2]>[2];

/** A sheet of cloth or ground. `at` fills in the point at `s` along the rows and `t` along the columns, both from 0 to 1. */
function sheetOf(rows: number, cols: number, outward: THREE.Vector3, at: (s: number, t: number, o: GridPoint) => void): THREE.BufferGeometry {
  return new Sculpt().grid(rows, cols, (i, j, o) => at(i / rows, j / cols, o), { outward }).build();
}

/** The same mountains and hills for any place, in metres: ridges from 0 to 1 that are about `size` metres apart. */
function ridges(seed: number, size: number, octaves = 4): (x: number, z: number) => number {
  const layers = range(octaves).map((k) => tileNoise(seed + 13 * k, 64));
  return (x, z) => {
    let [sum, all, weight] = [0, 0, 1];
    for (let k = 0; k < octaves; k++) {
      const f = 2 ** k / (size * 64);
      const ridge = 1 - Math.abs(2 * layers[k]!(x * f + 0.37 * k, z * f + 0.71 * k) - 1);
      sum += ridge * ridge * weight;
      all += weight;
      weight *= 0.5;
    }
    return sum / all;
  };
}

/**
 * Ground in rings round the mount, in metres, with one colour for each corner. `at` fills in the height and the colour of
 * a place. It hides the mount and the hills of Yerushalayim, where another land has to be seen.
 */
function land(w: Workshop, name: string, mat: THREE.Material, rings: readonly number[], around: number, at: (x: number, z: number, r: number, o: GridPoint) => void): void {
  const tile = (mat.userData.tileMeters as readonly [number, number])[0];
  const ground = new Sculpt().grid(rings.length - 1, around, (i, j, o) => {
    const a = (j / around) * TAU;
    const r = rings[i]!;
    o.x = Math.cos(a) * r;
    o.z = Math.sin(a) * r;
    at(o.x, o.z, r, o);
    o.u = o.x / tile;
    o.v = -o.z / tile;
  }, { closed: true, outward: v3(0, 1, 0) }).build();
  const mesh = new THREE.Mesh(ground, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  w.group.add(mesh);
}

/** Loose stones that lie about, where `free` allows it, in amos. */
function strewn(w: Workshop, mat: THREE.Material, count: number, reach: number, seed: number, size: readonly [number, number], free: (x: number, z: number) => boolean, heightAt?: (x: number, z: number) => number): void {
  const rand = seededRandom(seed);
  const places: THREE.Matrix4[] = [];
  for (let n = 0; n < count * 4 && places.length < count; n++) {
    const a = rand() * TAU;
    const r = reach * Math.sqrt(0.03 + 0.97 * rand());
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!free(x, z)) continue;
    const s = lerp(size[0], size[1], rand() ** 3);
    const y = heightAt ? heightAt(x, z) : 0.04;
    places.push(mx([x, y + s * 0.12, z], [rand() * 0.5, rand() * TAU, rand() * 0.5], [s * (0.8 + rand() * 0.6), s * (0.45 + rand() * 0.35), s]));
  }
  const stone = new THREE.IcosahedronGeometry(0.6, 1);
  const p = stone.getAttribute('position');
  const lump = tileNoise(seed, 8);
  for (let i = 0; i < p.count; i++) {
    const s = 0.78 + 0.5 * lump(p.getX(i) * 0.9 + p.getY(i) * 0.31, p.getZ(i) * 0.9 - p.getY(i) * 0.47);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  stone.computeVertexNormals();
  batch(w, w.noPointLights(mat), stone, places, 'loose stones', { far: [{ shape: new THREE.IcosahedronGeometry(0.56, 0), from: 45 }], shadow: null });
}

/** The wilderness of Sinai: broad desert basin holding the inner Levite camp and four outer tribal Degalim at 2,000 amos, ringed by red granite mountains. */
function wilderness(w: Workshop): (xAmos: number, zAmos: number) => number {
  const { m } = w;
  const [peaks, crags, swell] = [ridges(7, 430), ridges(19, 130, 4), ridges(29, 190, 2)];
  const level = 0.04 * AMAH;
  // Nothing of the land below may show: its olives and cypresses are up to 18 m high.
  const cover = (x: number, z: number): number => {
    let most = -Infinity;
    for (const [dx, dz] of [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]] as const) most = Math.max(most, terrainHeightAt(x * (1 + dx) + z * dz, z * (1 + dx) - x * dz));
    return most + 21;
  };
  const shape = (x: number, z: number, r: number): number => {
    if (r <= 176) return level;
    if (r > 3280) return -90;
    const rock = smoothstep(r, 1520, 1950);
    const plain = level + smoothstep(r, 180, 420) * (2 + 6 * swell(x, z)) + Math.max(0, r - 300) * 0.008;
    const high = 32 + (175 + 95 * smoothstep(r, 1950, 2850)) * peaks(x, z) ** 1.35 + 75 * crags(x, z) ** 1.3;
    return Math.max(lerp(plain, high, rock ** 1.35), r > 205 ? cover(x, z) : level);
  };
  const around = 240;
  land(w, 'sand of the wilderness', m.sand, [0, 60, 120, 180, 240, 320, 420, 540, 680, 820, 960, 1100, 1240, 1380, 1520, 1640], around, (x, z, r, o) => {
    o.y = shape(x, z, r);
    const rim = smoothstep(r, 920, 1640);
    o.r = lerp(1.0, 0.98, rim);
    o.g = lerp(0.99, 0.92, rim);
    o.b = lerp(0.96, 0.80, rim);
  });
  const rings = [1640, 1740, 1860, 2000, 2160, 2340, 2540, 2760, 3000, 3220, 3360];
  land(w, 'mountains of the wilderness', m.cliff, rings, around, (x, z, r, o) => {
    o.y = shape(x, z, r);
    // Match inner sand colour in linear space to sand-of-the-wilderness outer rim (zero ring seam).
    const steep = Math.hypot(shape(x * 1.02, z * 1.02, r * 1.02) - o.y, shape(x + z * 0.02, z - x * 0.02, r) - o.y) / (0.02 * r);
    const stone = smoothstep(r, 1680, 2120) * smoothstep(steep + 0.55 * smoothstep(r, 1820, 2320), 0.14, 0.5);
    const shade = 0.82 + 0.42 * crags(x, z);
    o.r = lerp(0.97, 0.72 * shade, stone);
    o.g = lerp(0.645, 0.385 * shade, stone);
    o.b = lerp(0.30, 0.265 * shade, stone);
  });
  return (xAmos: number, zAmos: number): number => {
    const xm = xAmos * AMAH;
    const zm = zAmos * AMAH;
    return shape(xm, zm, Math.hypot(xm, zm)) / AMAH;
  };
}

/** Tone mapping and colour space at the end of a shader, as in `materials/shaders.ts`. */
const TO_SCREEN = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const PILLAR_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform float uHeight;
uniform float uHalfWidth;
void main() {
  vUv = uv;
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 flatCam = vec3(cameraPosition.x - base.x, 0.0, cameraPosition.z - base.z);
  vToCam = normalize(flatCam + vec3(0.0, 0.0, 1e-4));
  vRight = vec3(vToCam.z, 0.0, -vToCam.x);
  vWorld = base + vRight * position.x * 2.0 * uHalfWidth + vec3(0.0, position.y * uHeight, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const PILLAR_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform float uTime;
uniform float uHeight;
uniform float uHalfWidth;
uniform float uRadius;
uniform float uIntensity;
uniform float uFire;
uniform vec3 uSunDirection;
uniform vec3 uSunRadiance;
uniform vec3 uAmbient;
${GLSL_NOISE}
void main() {
  float y = vUv.y * uHeight;
  float x = (vUv.x * 2.0 - 1.0) * uHalfWidth;
  // It spreads where it rests on the Tent, and again where it opens to the sky.
  float flare = 1.0 + 0.95 * exp(-y / (uRadius * 0.8)) + 0.8 * smoothstep(0.45, 1.0, vUv.y);
  float rise = y - uTime * 0.5;
  float side = x < 0.0 ? -5.3 : 5.3;
  float edge = tbFbm3(vec3(side, rise / (uRadius * 1.5), uTime * 0.035));
  float R = uRadius * flare * (0.6 + 0.75 * edge);
  float nx = x / R;
  if (abs(nx) >= 1.0) discard;
  float nz = sqrt(1.0 - nx * nx);
  // Noise on the surface of a column that turns slowly.
  float turn = atan(nx, nz) + uTime * 0.04 + y * 0.05 / uRadius;
  vec3 q = vec3(sin(turn) * 1.1, rise / uRadius, cos(turn) * 1.1);
  float big = tbFbm3(q * 1.25 + vec3(0.0, 0.0, uTime * 0.03));
  float fine = tbFbm3(q * 3.9 + vec3(big * 1.8, 0.0, uTime * 0.05));
  float dx = tbFbm3(q * 1.25 + vec3(0.18, 0.0, uTime * 0.03)) - big;
  float dy = tbFbm3(q * 1.25 + vec3(0.0, 0.18, uTime * 0.03)) - big;
  vec3 n = normalize(vRight * (nx - dx * 4.0) + vToCam * (nz + 0.2) + vec3(0.0, -dy * 4.0, 0.0));
  float rim = 1.0 - nx * nx;
  // Whole in the middle, and billowing at its borders.
  float body = smoothstep(0.0, 0.8, rim * 1.15 + (fine - 0.5) * 1.1 + (big - 0.5) * 0.9 - 0.18);
  float ends = smoothstep(0.0, 1.0, y / (uRadius * 0.4) + (fine - 0.5) * 0.6) * (1.0 - smoothstep(0.42, 0.96, vUv.y + (fine - 0.5) * 0.3));

  // By day a cloud in the light of the sun.
  float lit = clamp(dot(n, uSunDirection) * 0.6 + 0.4, 0.0, 1.0);
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float through = pow(max(dot(viewDir, uSunDirection), 0.0), 6.0) * (1.0 - nz * 0.6);
  vec3 light = uAmbient * (0.8 + 0.35 * n.y) + uSunRadiance * 0.215 * (lit * lit * 1.25 + through * 1.4);
  vec3 cloud = vec3(0.95, 0.95, 0.945) * mix(0.55, 1.12, smoothstep(0.22, 0.74, fine * 0.55 + big * 0.45)) * light;

  // By night a fire within it, whose tongues climb faster than the cloud.
  float climb = (y - uTime * 1.9) / uRadius;
  float tongue = tbFbm3(vec3(sin(turn) * 2.0, climb * 0.62, cos(turn) * 2.0 + uTime * 0.12));
  float lick = tbFbm3(vec3(sin(turn) * 4.6 + tongue * 1.5, climb * 1.5, cos(turn) * 4.6));
  float heat = clamp(pow(nz, 1.3) * (0.35 + 0.65 * smoothstep(0.34, 0.66, tongue * 0.7 + lick * 0.35)) * (1.15 - 0.55 * vUv.y), 0.0, 1.0);
  vec3 fire = mix(vec3(0.62, 0.10, 0.012), mix(vec3(2.1, 0.62, 0.09), vec3(3.4, 2.0, 0.72), smoothstep(0.55, 0.95, heat)), smoothstep(0.12, 0.62, heat));

  float alpha = body * ends * mix(0.74, 0.86, uFire) * min(uIntensity, 1.0);
  vec3 color = mix(cloud, cloud * 0.5 + fire, uFire);
  gl_FragColor = vec4(color * alpha, alpha);
  ${TO_SCREEN}
}
`;

/**
 * The cloud that was on the Mishkan by day, and the fire that was in it by night (Shemos 40:38). In metres. The light of
 * the fire falls on the court and on the camp.
 */
function pillarOfCloud(tall: number, radius: number): AnimatedEffect {
  const uniforms = {
    uTime: { value: 0 }, uHeight: { value: tall }, uHalfWidth: { value: radius * 2.6 }, uRadius: { value: radius }, uIntensity: { value: 1 }, uFire: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0, 1, 0) }, uSunRadiance: { value: new THREE.Color(1, 1, 1) }, uAmbient: { value: new THREE.Color(0.3, 0.3, 0.3) },
  };
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  // The shader turns it to the camera, so it may reach this far to every side.
  quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, tall / 2, 0), Math.hypot(tall / 2, radius * 2.6));
  const material = new THREE.ShaderMaterial({
    name: 'era-pillar-of-cloud', vertexShader: PILLAR_VERTEX, fragmentShader: PILLAR_FRAGMENT, uniforms, side: THREE.DoubleSide,
    // The colour is already multiplied by alpha, as in the smoke of the altar.
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const pillar = new THREE.Mesh(quad, material);
  pillar.name = 'pillar of cloud and fire';
  pillar.renderOrder = 18;
  const light = new THREE.PointLight('#ff9a4c', 0, 0, 2);
  light.name = 'light of the pillar of fire';
  light.position.y = tall * 0.3;
  const object = new THREE.Group().add(pillar, light);
  object.name = 'Amud HeAnan and Amud HaEish';
  return {
    object,
    light,
    update(elapsed) {
      uniforms.uTime.value = elapsed;
      light.intensity = 950 * uniforms.uFire.value * uniforms.uIntensity.value * (1 + 0.05 * Math.sin(elapsed * 1.7) + 0.04 * Math.sin(elapsed * 3.1 + 1));
    },
    setIntensity(value) { uniforms.uIntensity.value = Math.max(0, value); },
    setAtmosphere({ sunDirection, sunRadiance, ambientRadiance, lampGlow }) {
      uniforms.uSunDirection.value.copy(sunDirection);
      uniforms.uSunRadiance.value.copy(sunRadiance);
      uniforms.uAmbient.value.copy(ambientRadiance);
      // Lamps are at their brightest when it is dark.
      uniforms.uFire.value = smoothstep(lampGlow, 0.5, 0.95);
    },
    dispose() {
      quad.dispose();
      material.dispose();
      light.dispose();
    },
  };
}

/**
 * The four coverings of the Mishkan, one over the other. The ten Yeri'os end two amos above the ground, and the eleven of
 * goat hair one amah lower, at the top of the sockets. Their sixth is doubled over the front, and at the back they
 * reach the ground (Shemos 26:9–13, with Rashi). The skins lie on the roof alone, each a covering of its own: that is one of
 * the two opinions that Rashi brings on Shemos 26:14. By default (`cutaway = false`) every layer drapes symmetrically at
 * full halachic length; in Sanctuary Cutaway's 4 Coverings view (`cutaway = true`) the south cloth is rolled and tied up and
 * the upper skins step back so the eye finds each layer and the boards under it. `x0` and `x1` are the ends of the Tent,
 * and `top` is that of the boards.
 */
function coverings(w: Workshop, x0: number, x1: number, top: number, cutaway = false): void {
  const { kit: k, m } = w;
  const roof = top + 0.07;
  const wrinkle = (x: number, z: number): number => 0.022 * Math.sin(x * 2.1 + z * 0.9) + 0.016 * Math.sin(z * 3.3 - x * 1.3);
  /** How far a cloth stands out from the edge of the roof, `drop` amos below it. It clears the bars and their rings. */
  const out = (drop: number): number => 0.58 * (1 - Math.exp(-1.6 * drop)) + 0.045 * drop;
  const within = (drop: number): number => 0.49 * (1 - Math.exp(-1.6 * drop)) + 0.03 * drop;
  const folds = (t: number, n: number): number => 0.5 + 0.5 * Math.sin(t * TAU * n + 0.9 * Math.sin(t * TAU * n * 0.23));
  const [hemOfWool, hemOfHair] = [2.04, 1.07];
  const [west, east, half] = [x0 - 1.06, x1 + 1, 6.05];

  // --- The Yeri'os ------------------------------------------------------------------------
  for (const s of signs) {
    const hem = cutaway && s > 0 ? 8.16 : hemOfWool;
    const cols = cutaway ? (s > 0 ? 60 : 24) : 40;
    k.add(m.yerios, sheetOf(5, cols, v3(0, 0, s), (d, t, o) => {
      const drop = d * (roof - hem);
      o.x = lerp(west - 0.04 - within(drop), x1 + 0.4, t);
      o.y = roof - 0.03 - drop;
      o.z = s * (half - 0.02 + within(drop) + 0.05 * folds(t, 21) * d);
      o.u = (o.x - x1) / YERIAH;
      o.v = (o.y - hemOfWool) / YERIAH;
    }), false);
  }
  k.add(m.yerios, sheetOf(6, 40, v3(-1, 0, 0), (d, t, o) => {
    const drop = d * (roof - hemOfWool);
    o.z = cutaway
      ? lerp(-half - 0.3, half + 0.02 + within(drop) * (1 - 0.6 * smoothstep(drop, 1.9, 2.6)), t)
      : lerp(-half - 0.35, half + 0.35, t);
    o.x = west + 0.02 - within(drop) - 0.04 * folds(t, 9) * d;
    o.y = roof - 0.03 - drop;
    o.u = o.z / YERIAH;
    o.v = (o.y - hemOfWool) / YERIAH;
  }), false);

  // --- The goat hair ----------------------------------------------------------------------
  k.add(m.goat, sheetOf(6, 40, v3(0, 1, 0), (s, t, o) => {
    o.x = lerp(west, east, t);
    o.z = lerp(-half, half, s);
    o.y = roof + wrinkle(o.x, o.z);
    o.u = (x1 - o.x) / YERIAH;
    o.v = o.z / YERIAH;
  }), false);
  for (const s of signs) {
    const hem = cutaway && s > 0 ? 9.0 : hemOfHair;
    const rows = cutaway && s > 0 ? 5 : 14;
    k.add(m.goat, sheetOf(rows, 96, v3(0, 0, s), (d, t, o) => {
      const drop = d * (roof - hem);
      o.x = lerp(west - 0.06 - out(drop), east + 0.02, t);
      o.z = s * (half + out(drop) + (0.05 + 0.16 * d) * folds(t, 22) * d);
      o.y = roof + wrinkle(o.x, s * half) * (1 - d) - drop + 0.05 * folds(t, 22) * d;
      o.u = (x1 - o.x) / YERIAH;
      o.v = (half + drop) / YERIAH;
    }), false);
  }
  // The back: trails evenly on the ground like the hem of a gown (Shabbos 98b), or tied up at the south in cutaway mode.
  k.add(m.goat, sheetOf(20, 72, v3(-1, 0.2, 0), (d, t, o) => {
    const reachOut = out(d * (roof - 1)) + 0.12;
    const z = cutaway
      ? lerp(-half - reachOut, half + Math.min(0.56, reachOut), t)
      : lerp(-half - reachOut, half + reachOut, t);
    const up = cutaway ? smoothstep(z, -2.2, 6.2) : 0;
    const hem = cutaway ? 0.07 + 8.3 * up ** 1.25 : 0.07;
    const trail = cutaway ? 1.5 * (1 - smoothstep(z, -4.5, 0.5)) : 1.5;
    const reach = d * (roof - hem + trail);
    const drop = Math.min(reach, roof - hem);
    const lies = reach - drop;
    const fold = folds(t, 10);
    const gathered = cutaway ? smoothstep(z, 1.5, 6) * smoothstep(d, 0.25, 1) : 0;
    o.z = z;
    o.x = west - out(drop) - (0.06 + 0.2 * d) * fold * smoothstep(d, 0, 0.3) - 0.3 * gathered * folds(t, 26) - lies;
    o.y = roof - drop + (lies > 0 ? 0.1 * fold * (1 - lies / 1.6) : 0);
    o.u = (x1 - west + reach) / YERIAH;
    o.v = z / YERIAH;
  }), false);
  // The front: half of the sixth Yeri'ah, doubled, hangs two amos over the Masach.
  k.add(m.goat, sheetOf(12, 44, v3(1, 0, 0), (s, t, o) => {
    const inner = s > 0.5;
    const d = inner ? 2 - 2 * s : 2 * s;
    const drop = d * 2.05;
    o.z = lerp(-half - 0.35 * d, half + 0.35 * d, t);
    o.x = east + 0.2 * (1 - Math.exp(-3 * drop)) + 0.1 * folds(t, 9) * d - (inner ? 0.09 * Math.min(1, (1 - d) * 8 + 0.3) : 0);
    o.y = roof - drop + 0.04 * folds(t, 9) * d;
    o.u = (o.x - x1 + drop) / YERIAH;
    o.v = o.z / YERIAH;
  }), false);

  // --- The fifty copper clasps (Karsei Nechoshes) that join the two sets of the goat hair. Shemos 26:11 -------------------
  // Five Yeri'os make one set and six the other, and the sixth of those is doubled over the front, where it hangs two amos. So the
  // seam lies 24 - 2 = 22 amos from the front. The clasps follow it over the roof and down both sides, at equal steps, each on the
  // cloth with its hook across the seam. The skins above hide them where they lie, and the drops below the skins show them.
  {
    const seam = x1 - 22;
    const drops = [[-1, roof - hemOfHair], [1, roof - (cutaway ? 9.0 : hemOfHair)]] as const;
    /** A point of the seam, with the way the cloth faces there: (y, z) and its normal. */
    const line: { y: number; z: number; ny: number; nz: number }[] = [];
    const down = (s: -1 | 1, reach: number, upward: boolean): void => {
      const n = 24;
      for (let i = 0; i <= n; i++) {
        const dropped = upward ? reach * (1 - i / n) : reach * (i / n);
        const share = dropped / reach;
        // The cloth stands out from the wall by `out`, and its folds by up to this much.
        const bulge = out(dropped) + (0.05 + 0.16 * share) * share + 0.05;
        line.push({ y: roof - dropped, z: s * (half + bulge), ny: 0, nz: s });
      }
    };
    down(drops[0][0], drops[0][1], true);
    for (let i = 1; i < 24; i++) {
      const z = lerp(-half, half, i / 24);
      line.push({ y: roof + wrinkle(seam, z) + 0.05, z, ny: 1, nz: 0 });
    }
    down(drops[1][0], drops[1][1], false);
    const lengths = [0];
    for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(line[i]!.y - line[i - 1]!.y, line[i]!.z - line[i - 1]!.z));
    const total = lengths.at(-1)!;
    const places = range(50).map((i) => {
      const at = ((i + 0.5) / 50) * total;
      let k2 = 1;
      while (k2 < line.length - 1 && lengths[k2]! < at) k2++;
      const [p, q] = [line[k2 - 1]!, line[k2]!];
      const t = clamp((at - lengths[k2 - 1]!) / Math.max(1e-6, lengths[k2]! - lengths[k2 - 1]!), 0, 1);
      const [y, z] = [lerp(p.y, q.y, t), lerp(p.z, q.z, t)];
      const [ny, nz] = [lerp(p.ny, q.ny, t), lerp(p.nz, q.nz, t)];
      return mx([seam, y, z], [Math.atan2(nz, ny), 0, 0]);
    });
    // A hook of copper through the loops of both sets. Its arch stands out from the cloth.
    const clasp = new Sculpt();
    clasp.tube(spline([v3(-0.2, -0.01, 0), v3(-0.14, 0.03, 0), v3(0, 0.0, 0), v3(0.14, 0.03, 0), v3(0.2, -0.01, 0)], 12), () => 0.026, 6, { domeStart: true, domeEnd: true });
    clasp.blob(place(0, 0.015, 0, 0.045, 0.03, 0.04), 8);
    batch(w, w.noPointLights(m.bronze), clasp.build(), places, cutaway ? 'mishkan-copper-clasps-cutaway' : 'mishkan-copper-clasps', { shadow: null });
  }

  // --- The rolls along the south, with their ties (cutaway layer reveal only) ---------------
  if (cutaway) {
    const roll = (mat: THREE.Material, y: number, z: number, r: number, [a, b]: readonly [number, number], turn: number): void => {
      const bays = 8;
      const path = range(bays * 6 + 1).map((i) => {
        const t = i / (bays * 6);
        return v3(lerp(a, b, t), y - 0.09 * Math.abs(Math.sin(t * bays * Math.PI)), z);
      });
      k.add(mat, new Sculpt().tube(path, (t, q) => r * (1 - 0.2 * Math.abs(Math.cos(t * bays * Math.PI)) ** 6) * (1 + 0.07 * Math.sin(q * 3 + t * 40)), 12, {
        uv: (t, q) => [(lerp(a, b, t) - x1) / YERIAH, turn + (q / TAU) * ((TAU * r) / YERIAH)],
      }).build(), false);
      for (const i of range(bays + 1)) {
        const x = lerp(a, b, clamp(i / bays, 0.008, 0.992));
        k.add(m.rope, new THREE.TorusGeometry(r * 0.84, 0.035, 5, 12).rotateY(Math.PI / 2).translate(x, y, z), false);
        k.rod(m.rope, [x, y - r * 0.8, z + r * 0.3], [x + 0.06, y - r * 0.8 - 0.4, z + r * 0.5], 0.025, 4);
      }
    };
    roll(m.yerios, 8.12, half + 0.02 + within(roof - 8.16), 0.2, [x0 - 1.1, x1 + 0.4], 0.1);
    roll(m.goat, 8.92, half + 0.16 + out(roof - 9), 0.24, [west - 0.35, east], 0);
  }

  // --- The two coverings of skins -----------------------------------------------------------
  // Full 30-amah roof coverage in normal view; stepped back at the west in cutaway view so every layer shows.
  const outline = (c: number, hide: number): number => Math.abs(Math.sin((c * Math.PI) / hide)) ** 0.55;
  const skins = (
    mat: THREE.Material,
    lift: number,
    from: number,
    lip: number,
    hide: number,
    shift: number,
    layerPad = 0.05,
    to = east,
    droopWest = true,
    droopEast = true,
  ): void => {
    const [over, flat, end, long] = [3, 10, 2, 92];
    w.kit.add(mat, new Sculpt().grid(over * 2 + flat, end * 2 + long, (i, j, o) => {
      const side = i < over ? i / over - 1 : Math.max(0, i - over - flat) / over;
      const tip = j < end ? j / end - 1 : Math.max(0, j - end - long) / end;
      const z = lerp(-half, half, clamp((i - over) / flat, 0, 1));
      if (cutaway) {
        // At the back the edge lies on the layer below, at the front it hangs over.
        const back = from - 0.55 * outline(z + shift, hide);
        const x = lerp(back, to, clamp((j - end) / long, 0, 1));
        const dz = Math.abs(side) * lip * (0.5 + 0.5 * outline(x + shift, hide));
        const dx = Math.max(0, tip) * lip * (0.5 + 0.5 * outline(z + shift, hide));
        o.x = x + (tip > 0 ? 0.04 + out(dx) * 0.6 : tip * 0.12);
        o.z = z + Math.sign(side) * (0.05 + out(dz));
        o.y = roof + lift + wrinkle(x, z) - Math.max(dx, dz) - (tip < 0 ? -tip * (lift * 0.9) : 0);
        o.u = x / 8;
        o.v = (z + side * dz) / 8;
      } else {
        const x = lerp(from, to, clamp((j - end) / long, 0, 1));
        const tipDrop = (tip < 0 && droopWest) || (tip > 0 && droopEast) ? tip : 0;
        const dz = Math.abs(side) * lip * (0.5 + 0.5 * outline(x + shift, hide));
        const dx = Math.abs(tipDrop) * lip * (0.5 + 0.5 * outline(z + shift, hide));
        o.x = tipDrop > 0 ? x + layerPad + out(dx) * 0.6 : tipDrop < 0 ? x - (layerPad + 0.04 + out(dx) * 1.15) : x;
        o.z = z + Math.sign(side) * (layerPad + out(dz));
        o.y = roof + lift + wrinkle(x, z) - Math.max(dx, dz);
        o.u = x / 8;
        o.v = (z + side * dz) / 8;
      }
    }, { outward: v3(0, 1, 0) }).build(), false);
  };
  if (cutaway) {
    skins(m.ram, 0.09, x0 + 1.5, 0.74, 2.1, 0.4);
    skins(m.tachash, 0.18, x0 + 5.2, 0.4, 2.6, 1.1);
  } else {
    w.variant('mishkan-cover-two', true, () => {
      skins(m.ram, 0.09, west, 0.74, 2.1, 0.4, 0.05);
      skins(m.tachash, 0.18, west, 0.4, 2.6, 1.1, 0.09);
    });
    // R' Nechemyah (Shabbos 28a; Rashi Shemos 26:14): single composite skin covering —
    // western half red-dyed ram skins + eastern half Tachash skins joined along the centerline at one thickness.
    w.variant('mishkan-cover-composite', false, () => {
      const centerX = mid(west, east);
      skins(m.ram, 0.10, west, 0.62, 2.1, 0.4, 0.06, centerX, true, false);
      skins(m.tachash, 0.10, centerX, 0.62, 2.6, 1.1, 0.06, east, false, true);
      w.kit.slab(m.rope, centerX - 0.07, centerX + 0.07, roof + 0.08, roof + 0.145, -half - 0.08, half + 0.08, false);
    });
  }

  // --- Cords and pegs, so that the wind does not lift the cloth (Rashi, Shemos 35:18) ---------
  const cords: THREE.Matrix4[] = [];
  const pegs: THREE.Matrix4[] = [];
  const tie = (a: V3, b: V3): void => {
    cords.push(link(a, [b[0], 0.3, b[2]], 0.03));
    pegs.push(mx(b, [(b[2] - a[2]) * 0.16, 0, (a[0] - b[0]) * 0.16], [0.85, 0.85, 0.85]));
  };
  if (cutaway) {
    for (const i of range(8)) {
      const x = lerp(x0 - 0.8, x1 + 0.6, i / 7);
      tie([x, hemOfHair + 0.05, -half - out(roof - hemOfHair) - 0.12], [x, 0, -half - 3.1]);
    }
    tie([west - 1.1, 1.6, 0.9], [west - 2.9, 0, 1.2]);
    // The corner that is drawn up hangs from the roof.
    cords.push(link([west - 0.98, 8.45, half + 0.32], [west - 0.1, roof + 0.02, half - 0.1], 0.04));
  } else {
    for (const s of signs) {
      for (const i of range(8)) {
        const x = lerp(x0 - 0.8, x1 + 0.6, i / 7);
        tie([x, hemOfHair + 0.05, s * (half + out(roof - hemOfHair) + 0.12)], [x, 0, s * (half + 3.1)]);
      }
    }
    for (const z of [-4.2, -1.4, 1.4, 4.2]) {
      tie([west - out(roof - 1.6) - 0.12, 1.6, z], [west - 3.6, 0, z]);
    }
  }
  batch(w, m.rope, ropeGeometry(14, 4, 3), cords, cutaway ? 'tent-cords-cutaway' : 'tent-cords', { far: [{ shape: plainRope(), from: 7 }], shadow: null });
  batch(w, w.noPointLights(m.bronze), pegGeometry(), pegs, cutaway ? 'tent-pegs-cutaway' : 'tent-pegs');
}

/** The peg of a tent, with the cord wound round it. Its point is in the ground. */
function pegGeometry(): THREE.BufferGeometry {
  const peg = new Sculpt();
  peg.tube([v3(0, -0.25, 0), v3(0, 0.2, 0), v3(0, 0.46, 0)], (t) => 0.035 + 0.03 * t, 8, { domeEnd: true });
  peg.blob(place(0, 0.48, 0, 0.11, 0.05, 0.11), 10);
  peg.tube(range(13).map((i) => v3(Math.cos((i / 12) * TAU) * 0.075, 0.33 + 0.012 * Math.sin(i), Math.sin((i / 12) * TAU) * 0.075)), () => 0.026, 5);
  return peg.build();
}

/** A tent of goat hair on poles, 9 amos long and 6 deep, with its long open side to +Z. */
function campTent(rows: number, cols: number): THREE.BufferGeometry {
  // From the eave in front over the rounded ridge to the ground behind: depth, height at a pole, height between two poles.
  const line = [[2.95, 2.35, 2.05], [1.75, 3.05, 2.68], [0.25, 3.72, 3.22], [-0.45, 3.55, 3.08], [-1.75, 2.55, 2.18], [-2.85, 1.32, 1.12], [-3.4, 0.02, 0.02]] as const;
  return sheetOf(rows, cols, v3(0, 1, 0), (s, t, o) => {
    const f = s * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(f));
    const [a, b] = [line[i]!, line[i + 1]!];
    const u = t * 2 - 1;
    const along = Math.min(1, Math.abs(u) / 0.8);
    // Poles at the middle and where the ends begin. Beyond them the cloth slopes softly to the sand.
    const sag = Math.sin(along * Math.PI) ** 2;
    const fall = smoothstep(Math.abs(u), 0.7, 1) ** 1.15;
    const tall = lerp(lerp(a[1], b[1], f - i), lerp(a[2], b[2], f - i), sag);
    o.x = u * 4.7 + Math.sign(u) * 0.45 * fall;
    o.y = Math.max(0.02, tall * (1 - fall));
    o.z = lerp(a[0], b[0], f - i) * (1 + 0.08 * fall);
    o.u = o.x / YERIAH;
    o.v = s * 0.85;
  });
}

/** The camp of the Levi'im round the court: Gershon in the west, Kehas in the south, Merari in the north, and Moshe, Aharon and his sons in the east. Bamidbar 3:23–38. */
function campOfLevi(w: Workshop, groundY: (x: number, z: number) => number): void {
  const { m } = w;
  const rand = seededRandom(22273);
  const tents: THREE.Matrix4[] = [];
  const shades: number[] = [];
  const pitch = (x: number, z: number, size: number): void => {
    // Each looks to the Mishkan from afar, Bamidbar 2:2.
    const face = Math.atan2(clamp(x, -125, -60) - x, clamp(z, -10, 10) - z);
    const y = groundY(x, z);
    tents.push(mx([x, y, z], [0, face + (rand() - 0.5) * 0.5, 0], [size * (0.85 + rand() * 0.4), size * (0.9 + rand() * 0.2), size * (0.9 + rand() * 0.2)]));
    // Warm nomadic goat-hair palette: weathered camel-tan, ochre-brown, taupe, and darker umber weaves.
    const pick = rand();
    const base = pick < 0.3 ? [1.22, 1.02, 0.78] : pick < 0.62 ? [1.02, 0.84, 0.64] : pick < 0.85 ? [0.88, 0.74, 0.58] : [0.7, 0.58, 0.46];
    const tone = 0.88 + rand() * 0.36;
    shades.push(base[0]! * tone * (0.94 + 0.12 * rand()), base[1]! * tone * (0.94 + 0.12 * rand()), base[2]! * tone * (0.94 + 0.12 * rand()));
  };
  const field = (xs: readonly [number, number, number], zs: readonly [number, number, number]): void => {
    for (let x = xs[0]; x <= xs[1]; x += xs[2]) for (let z = zs[0]; z <= zs[1]; z += zs[2]) {
      // Lanes between the families stay open, and no row is drawn with a ruler.
      if (rand() > 0.14) pitch(x + (rand() - 0.5) * 6, z + (rand() - 0.5) * 6, 1);
    }
  };
  field([-268, -184, 21], [-105, 105, 17.5]); // Gershon
  field([-176, 8, 17], [78, 162, 21]); // Kehas
  field([-176, 8, 17], [-156, -60, 19]); // Merari
  // Moshe, Aharon and his sons on the east, flanking the open approach corridor (|z| < 22 stays completely clear).
  for (const [x, z] of [
    [22, -32], [42, -34], [64, -36], [28, -56], [52, -60], [74, -54], [38, -78], [62, -80], [84, -72],
    [22, 32], [44, 35], [66, 36], [30, 56], [54, 62], [76, 54], [38, 78], [64, 78], [86, 70],
  ] as const) pitch(x, z, 1.38);

  const frame = new Sculpt();
  for (const x of [-3.6, 0, 3.6]) {
    frame.tube([v3(x, 0, 2.9), v3(x, 2.62, 2.86)], () => 0.07, 6);
    frame.tube([v3(x, 0, 0.1), v3(x, 3.9, 0.1)], () => 0.08, 6);
  }
  const lines = new Sculpt();
  for (const x of [-3.6, 0, 3.6]) lines.tube([v3(x, 2.5, 2.9), v3(x * 1.08, 0.04, 5.9)], () => 0.03, 3);
  for (const x of signs) for (const z of [-1.2, 1.6]) lines.tube([v3(x * 3.75, 2.9, z), v3(x * 6.6, 0.04, z * 1.4)], () => 0.03, 3);
  const bare = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.deleteAttribute('color'); return g; };
  // Warm sandy-brown base clone of goat hair for the Levite family tents (keeps the Mishkan's dark Yeri'os untouched).
  const campGoat = w.ownMaterial(copyProgram((m.goat as THREE.MeshStandardMaterial).clone(), m.goat as THREE.MeshStandardMaterial));
  campGoat.name = 'era-camp-goat-hair';
  campGoat.defines = { ...campGoat.defines, TB_NO_POINT_LIGHTS: '' };
  campGoat.color.setRGB(2.05, 1.72, 1.32);
  campGoat.roughness = 0.96;
  const campCedar = w.noPointLights(m.cedar);
  const campRope = w.noPointLights(m.rope);
  flock(w, 'camp of the Levi\'im', tents, [
    { from: 0, parts: [[campGoat, bare(campTent(10, 32))], [campCedar, bare(frame.build())], [campRope, bare(lines.build())]] },
    { from: 38, parts: [[campGoat, bare(campTent(5, 10))]] },
    { from: 95, parts: [[campGoat, bare(campTent(3, 5))]] },
  ], { traits: [{ name: 'color', size: 3, values: Float32Array.from(shades) }] });
}

/** Low-poly outer family tent compound with a -0.9-amah ground skirt so zero tents float on dunes. */
function outerCampTentGeo(): THREE.BufferGeometry {
  // Pitched ridge tent oriented with its long front facing +Z.
  const pts = [
    [-7.5, -0.9, 4.8], [7.5, -0.9, 4.8], [7.5, 4.2, 4.8], [-7.5, 4.2, 4.8], // front skirt & eave
    [-7.8, -0.9, -4.8], [7.8, -0.9, -4.8], [7.8, 3.0, -4.8], [-7.8, 3.0, -4.8], // rear skirt & eave
    [-6.6, 6.2, 0.2], [6.6, 6.2, 0.2], // ridge
  ] as const;
  const tris = [
    // Front roof slope (+Z)
    3, 2, 9, 3, 9, 8,
    // Rear roof slope (-Z)
    6, 7, 8, 6, 8, 9,
    // West gable (-X)
    0, 3, 8, 0, 8, 4, 4, 8, 7,
    // East gable (+X)
    5, 9, 2, 5, 2, 1, 5, 6, 9,
    // Rear wall (-Z)
    4, 7, 6, 4, 6, 5,
    // Front flap valance & recessed side shadow face (+Z)
    0, 1, 2, 0, 2, 3,
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const p = pts[tris[i + k]!]!;
      pos.push(p[0], p[1], p[2]);
      uv.push(p[0] / 12 + 0.5, (p[2] + p[1]) / 12 + 0.5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * The four outer tribal camps (Machaneh Yisrael) beyond Rashi's 2,000-amah gap (Bamidbar 2:1–34; Rashi on 2:2),
 * three tribes per cardinal Degel plus Levi's Barekes standard at campOfLevi. Banners toggle between
 * Bamidbar Rabbah 2:7 woven emblems and Rashi's solid Choshen-stone dyed cloths.
 * Zero extra PointLights and zero shadow casting so mobile low-tier remains fast.
 */
function campOfYisrael(w: Workshop, groundY: (x: number, z: number) => number): void {
  const { m } = w;
  const cx = -89;
  const rand = seededRandom(42073);
  const tents: THREE.Matrix4[] = [];
  const tentColors: number[] = [];
  const poleParts: THREE.BufferGeometry[] = [];
  const finialParts: THREE.BufferGeometry[] = [];
  const bannerParts: THREE.BufferGeometry[] = [];
  const flameMatrices: THREE.Matrix4[] = [];

  const campBounds: readonly { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }[] = [
    // East — Degel Yehudah (Yehudah center, Yissachar north, Zevulun south)
    { x0: cx + 2000, x1: cx + 2660, z0: -175, z1: 175 },
    { x0: cx + 2000, x1: cx + 2660, z0: -600, z1: -245 },
    { x0: cx + 2000, x1: cx + 2660, z0: 245, z1: 600 },
    // South — Degel Reuven (Reuven center, Shimon east, Gad west)
    { x0: cx - 175, x1: cx + 175, z0: 2000, z1: 2660 },
    { x0: cx + 245, x1: cx + 600, z0: 2000, z1: 2660 },
    { x0: cx - 600, x1: cx - 245, z0: 2000, z1: 2660 },
    // West — Degel Ephraim (Ephraim center, Binyamin north, Menasheh south)
    { x0: cx - 2660, x1: cx - 2000, z0: -175, z1: 175 },
    { x0: cx - 2660, x1: cx - 2000, z0: -600, z1: -245 },
    { x0: cx - 2660, x1: cx - 2000, z0: 245, z1: 600 },
    // North — Degel Dan (Dan center, Naftali east, Asher west)
    { x0: cx - 175, x1: cx + 175, z0: -2660, z1: -2000 },
    { x0: cx + 245, x1: cx + 600, z0: -2660, z1: -2000 },
    { x0: cx - 600, x1: cx - 245, z0: -2660, z1: -2000 },
  ];

  const stepLong = 52;
  const stepWide = 42;
  for (const t of campBounds) {
    const alongX = (t.x1 - t.x0) > (t.z1 - t.z0);
    const sx = alongX ? stepLong : stepWide;
    const sz = alongX ? stepWide : stepLong;
    for (let x = t.x0 + 24; x <= t.x1 - 24; x += sx) {
      for (let z = t.z0 + 24; z <= t.z1 - 24; z += sz) {
        if (rand() < 0.08) continue;
        const px = x + (rand() - 0.5) * 14;
        const pz = z + (rand() - 0.5) * 14;
        const py = groundY(px, pz);
        const face = Math.atan2(cx - px, -pz) + (rand() - 0.5) * 0.35;
        const scale = 1.45 + rand() * 0.45;
        tents.push(mx([px, py, pz], [0, face, 0], [scale * (0.9 + rand() * 0.25), scale * (0.85 + rand() * 0.25), scale * (0.9 + rand() * 0.25)]));
        const pick = rand();
        const base = pick < 0.34 ? [1.18, 0.99, 0.76] : pick < 0.68 ? [0.98, 0.82, 0.62] : [0.80, 0.67, 0.52];
        const tone = 0.86 + rand() * 0.34;
        tentColors.push(base[0]! * tone, base[1]! * tone, base[2]! * tone);
      }
    }

    // Zero-PointLight campfires merged into era-night-floor-glow + warm distant flame beacons (18 organic fires per tribe = 216 total).
    for (let f = 0; f < 18; f++) {
      const lx = lerp(t.x0 + 36, t.x1 - 36, rand());
      const lz = lerp(t.z0 + 36, t.z1 - 36, rand());
      const ly = groundY(lx, lz);
      const rGlow = 24 + rand() * 14;
      const warm = 0.85 + rand() * 0.35;
      w.addNightFloorGlow(lx, ly + 0.85, lz, rGlow, rGlow, [0.42 * warm, 0.17 * warm, 0.036 * warm], 0);
      flameMatrices.push(mx([lx, ly + 2.2, lz], [0, rand() * TAU, 0], [0.7 + rand() * 0.5, 0.65 + rand() * 0.55, 0.7 + rand() * 0.5]));
    }
  }

  // All 13 proportioned tribal standards (12 outer tribes + Levi at campOfLevi), facing inward toward the Mishkan.
  for (const spec of TRIBAL_DEGALIM_SPECS) {
    const fy = groundY(spec.flagX, spec.flagZ);
    const rTop = spec.lead ? 0.16 : 0.13;
    const rBot = spec.lead ? 0.24 : 0.19;
    const totalPoleH = spec.poleH + 1.0;

    const pole = new THREE.CylinderGeometry(rTop, rBot, totalPoleH, 8);
    pole.translate(0, totalPoleH * 0.5 - 1.0, 0);
    pole.rotateY(spec.facing);
    pole.translate(spec.flagX, fy, spec.flagZ);
    poleParts.push(pole);

    const cross = new THREE.CylinderGeometry(0.11, 0.11, spec.crossW, 6);
    cross.rotateZ(Math.PI / 2);
    cross.translate(0, spec.crossY, 0.34);
    cross.rotateY(spec.facing);
    cross.translate(spec.flagX, fy, spec.flagZ);
    poleParts.push(cross);

    // Bronze top finial, crossbar end caps, and hanging rings along the top hem.
    const capGeo = new THREE.SphereGeometry(rTop * 1.45, 8, 6);
    capGeo.translate(0, spec.poleH + rTop * 0.85, 0);
    capGeo.rotateY(spec.facing);
    capGeo.translate(spec.flagX, fy, spec.flagZ);
    finialParts.push(capGeo);

    for (const side of signs) {
      const endCap = new THREE.SphereGeometry(0.165, 7, 5);
      endCap.translate(side * (spec.crossW * 0.5 + 0.05), spec.crossY, 0.34);
      endCap.rotateY(spec.facing);
      endCap.translate(spec.flagX, fy, spec.flagZ);
      finialParts.push(endCap);
    }

    const ringCount = 5;
    for (let r = 0; r < ringCount; r++) {
      const rx = lerp(-spec.bW * 0.44, spec.bW * 0.44, r / (ringCount - 1));
      const ring = new THREE.TorusGeometry(0.145, 0.032, 6, 10);
      ring.rotateY(Math.PI / 2);
      ring.translate(rx, spec.crossY - 0.04, 0.34);
      ring.rotateY(spec.facing);
      ring.translate(spec.flagX, fy, spec.flagZ);
      finialParts.push(ring);
    }

    // Banner cloth hanging directly beneath crossbar (v = 1 pinned at crossY - 0.12; always clears vertical pole at z = 0).
    const banner = new THREE.PlaneGeometry(spec.bW, spec.bH, 10, 6);
    const bp = banner.attributes.position!;
    const buv = banner.attributes.uv!;
    for (let i = 0; i < bp.count; i++) {
      const lx = bp.getX(i);
      const ly = bp.getY(i);
      const u = (lx + spec.bW * 0.5) / spec.bW;
      const v = (ly + spec.bH * 0.5) / spec.bH;
      const billow = (0.5 + 0.5 * Math.sin(u * Math.PI * 1.6 + (1 - v) * 0.9)) * (0.20 * Math.pow(1 - v, 0.75));
      bp.setZ(i, billow);
      const [au, av] = degelAtlasUV(spec.atlasIndex, u, v);
      buv.setXY(i, au, av);
    }
    banner.computeVertexNormals();
    banner.translate(0, spec.crossY - 0.12 - spec.bH * 0.5, 0.34);
    banner.rotateY(spec.facing);
    banner.translate(spec.flagX, fy, spec.flagZ);
    bannerParts.push(banner);
  }

  const outerGoat = w.ownMaterial(copyProgram((m.goat as THREE.MeshStandardMaterial).clone(), m.goat as THREE.MeshStandardMaterial));
  outerGoat.name = 'era-outer-camp-goat-hair';
  outerGoat.defines = { ...outerGoat.defines, TB_NO_POINT_LIGHTS: '' };
  outerGoat.color.setRGB(2.05, 1.72, 1.32);
  outerGoat.roughness = 0.96;
  flock(w, 'camp of Yisrael', tents, [
    { from: 0, parts: [[outerGoat, outerCampTentGeo()]] },
  ], { shadow: null, traits: [{ name: 'color', size: 3, values: Float32Array.from(tentColors) }] });

  const mergedPoles = mergeGeometries(poleParts, false);
  for (const g of poleParts) g.dispose();
  if (mergedPoles) {
    const polesMesh = new THREE.Mesh(mergedPoles, w.noPointLights(m.cedar));
    polesMesh.name = 'tribal degel poles';
    polesMesh.castShadow = false;
    polesMesh.receiveShadow = false;
    polesMesh.matrixAutoUpdate = false;
    w.solids.add(polesMesh);
  }

  const mergedFinials = mergeGeometries(finialParts, false);
  for (const g of finialParts) g.dispose();
  if (mergedFinials) {
    const finialsMesh = new THREE.Mesh(mergedFinials, w.noPointLights(m.bronze));
    finialsMesh.name = 'tribal degel finials';
    finialsMesh.castShadow = false;
    finialsMesh.receiveShadow = false;
    finialsMesh.matrixAutoUpdate = false;
    w.solids.add(finialsMesh);
  }

  const mergedBanners = mergeGeometries(bannerParts, false);
  for (const g of bannerParts) g.dispose();
  if (mergedBanners) {
    const emblemAtlas = createDegalimBannerAtlas('emblems');
    const solidAtlas = createDegalimBannerAtlas('solid');
    w.ownedTextures.push(emblemAtlas, solidAtlas);

    const emblemMat = w.ownMaterial(new THREE.MeshStandardMaterial({
      name: 'era-tribal-degel-banners-emblems',
      map: emblemAtlas,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }));
    emblemMat.defines = { ...emblemMat.defines, TB_NO_POINT_LIGHTS: '' };

    const solidMat = w.ownMaterial(new THREE.MeshStandardMaterial({
      name: 'era-tribal-degel-banners-solid',
      map: solidAtlas,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }));
    solidMat.defines = { ...solidMat.defines, TB_NO_POINT_LIGHTS: '' };

    const solidGeo = mergedBanners.clone();
    w.variant('mishkan-degalim-emblems', true, () => {
      const mesh = new THREE.Mesh(mergedBanners, emblemMat);
      mesh.name = 'tribal-degel-banners';
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      w.solids.add(mesh);
    });
    w.variant('mishkan-degalim-solid', false, () => {
      const mesh = new THREE.Mesh(solidGeo, solidMat);
      mesh.name = 'tribal-degel-banners-solid';
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      w.solids.add(mesh);
    });
  }

  // Night campfire beacons (fog: false, faded in by setAtmosphere at twilight/night, zero PointLights).
  const beaconMat = w.ownMaterial(new THREE.MeshBasicMaterial({
    name: 'era-outer-campfires',
    color: '#ff9d3b',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  }));
  const beaconGeo = new THREE.OctahedronGeometry(2.1, 0);
  const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, flameMatrices.length);
  beacons.name = 'outer-camp-fires';
  beacons.castShadow = false;
  beacons.receiveShadow = false;
  beacons.raycast = () => undefined;
  beacons.visible = false;
  for (let i = 0; i < flameMatrices.length; i++) beacons.setMatrixAt(i, flameMatrices[i]!);
  beacons.instanceMatrix.needsUpdate = true;
  beacons.computeBoundingSphere();
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'outer-camp-fires-group';
  beaconGroup.scale.setScalar(AMAH);
  beaconGroup.add(beacons);
  w.fx({
    object: beaconGroup,
    light: null,
    update() {},
    setIntensity() {},
    setAtmosphere(state) {
      const night = smoothstep(state.lampGlow, 0.34, 0.88);
      beaconMat.opacity = night * 0.85;
      beacons.visible = night > 0.005;
    },
    dispose() {
      beacons.geometry.dispose();
    },
  }, [0, 0, 0]);
}

function buildMishkan(store: Store): BuiltEra {
  const w = new Workshop(store, 'Mishkan');
  const { kit: k, m } = w;
  const socketSilver = w.ownMaterial(copyProgram((m.silver as THREE.MeshStandardMaterial).clone(), m.silver as THREE.MeshStandardMaterial));
  socketSilver.defines = { ...socketSilver.defines, TB_NO_POINT_LIGHTS: '' };
  socketSilver.color.set('#fffefa');
  socketSilver.metalness = 0.92;
  socketSilver.envMapIntensity = 1.45;
  socketSilver.emissive.set('#343332');
  // Burnished warm silver for courtyard pillar caps so upward normals do not mirror bright blue sky.
  const pillarSilver = w.ownMaterial(copyProgram((m.silver as THREE.MeshStandardMaterial).clone(), m.silver as THREE.MeshStandardMaterial));
  pillarSilver.defines = { ...pillarSilver.defines, TB_NO_POINT_LIGHTS: '' };
  pillarSilver.color.set('#e8e2d5');
  pillarSilver.metalness = 0.68;
  pillarSilver.roughness = 0.36;
  pillarSilver.envMapIntensity = 0.55;
  pillarSilver.emissive.set('#221f1a');
  const L = ERA_LAYOUT.mishkan;
  const { x0: cx0, x1: cx1, z0: cz0, z1: cz1 } = L.courtyard;
  const tentW = L.tent.x0;
  const tentE = L.tent.x1;

  // --- The wilderness, the camp of the Levi'im, the four tribal Degalim, and the cloud on the Mishkan ---
  w.abroad(() => {
    const groundY = wilderness(w);
    strewn(w, m.granite, 150, 330, 5, [0.25, 1.7], (x, z) => !(x > cx0 - 8 && x < 25 && Math.abs(z) < cz1 + 8));
    campOfLevi(w, groundY);
    campOfYisrael(w, groundY);
  });

  // --- Courtyard: 60 pillars, linen hangings, silver hooks and bands, cords ------------------
  w.about('mishkan_courtyard_pillars', () => {
    const centre: V3 = [mid(cx0, cx1), 0, 0];
    const outward = (p: V3): number => {
      if (p[0] >= cx1 - 0.01 && Math.abs(p[2]) < 24) return EAST;
      if (Math.abs(p[0] - cx0) < 0.01 && Math.abs(p[2]) < 24) return WEST;
      return p[2] > centre[2] ? SOUTH : NORTH;
    };
    const pillarCedar = w.noPointLights(m.cedar);
    const pillarBronze = w.noPointLights(m.bronze);
    const addPillarsAndRigging = (name: string, list: readonly V3[], dualCords: (p: V3) => boolean): void => {
      repeated(w, name, list.map((p) => mx(p, [0, outward(p), 0])), (add) => {
        const turned = (pts: Profile, seg = 16): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
        add(pillarCedar, new THREE.CylinderGeometry(0.25, 0.28, 4.4, 14).translate(0, 2.6, 0));
        // Copper socket in two steps.
        add(pillarBronze, block(1.0, 0.22, 1.0, 0, 0.11));
        add(pillarBronze, turned([[0.46, 0.22], [0.44, 0.34], [0.36, 0.42], [0.36, 0.5], [0.3, 0.54]]));
        // Silver: the overlaid capital, and the bands (Chishukim) round the shaft. Shemos 27:17, 38:17.
        add(pillarSilver, turned([[0.25, 4.5], [0.32, 4.53], [0.32, 4.6], [0.27, 4.64], [0.3, 4.84], [0.37, 4.9], [0.37, 4.98], [0.22, 5.06], [0.001, 5.1]]));
        for (const h of [1.2, 2.45, 3.7]) add(pillarSilver, turned([[0.262, h], [0.3, h + 0.02], [0.3, h + 0.11], [0.262, h + 0.13]]));
        // The hook (Vav) that carries the hangings.
        const hook = new Sculpt();
        hook.tube(spline([v3(0, 4.74, -0.26), v3(0, 4.76, -0.42), v3(0, 4.68, -0.5), v3(0, 4.58, -0.46)], 10), () => 0.035, 6, { domeEnd: true });
        add(pillarSilver, hook.build());
      }, {
        from: 20,
        build: (add) => {
          const turned = (pts: Profile): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 8);
          add(pillarCedar, new THREE.CylinderGeometry(0.25, 0.28, 4.4, 8, 1, true).translate(0, 2.6, 0));
          add(pillarBronze, block(1.0, 0.22, 1.0, 0, 0.11));
          add(pillarBronze, turned([[0.46, 0.22], [0.36, 0.42], [0.3, 0.54]]));
          add(pillarSilver, turned([[0.25, 4.5], [0.32, 4.57], [0.27, 4.64], [0.37, 4.94], [0.22, 5.05], [0.001, 5.1]]));
          for (const h of [1.2, 2.45, 3.7]) add(pillarSilver, new THREE.CylinderGeometry(0.3, 0.3, 0.13, 8, 1, true).translate(0, h + 0.065, 0));
        },
      });
      const cords: THREE.Matrix4[] = [];
      const pegs: THREE.Matrix4[] = [];
      for (const p of list) {
        const a = outward(p);
        const d = [Math.sin(a), Math.cos(a)] as const;
        for (const side of dualCords(p) ? signs : [1]) {
          const end: V3 = [p[0] + d[0] * 2.9 * side, 0, p[2] + d[1] * 2.9 * side];
          cords.push(link([p[0] + d[0] * 0.2 * side, 4.86, p[2] + d[1] * 0.2 * side], [end[0], 0.34, end[2]], 0.034));
          // The peg leans away from the pull of the cord.
          pegs.push(mx(end, [d[1] * side * 0.35, 0, -d[0] * side * 0.35]));
        }
      }
      // The twisted strands show from a few steps away. Beyond that a cord is a plain thin line.
      batch(w, m.rope, ropeGeometry(16, 4, 3), cords, `${name}-cords`, { far: [{ shape: plainRope(), from: 7 }], shadow: null });
      batch(w, pillarBronze, pegGeometry(), pegs, `${name}-pegs`);
    };

    // 50 shared pillars: 20 north, 20 south, 10 west.
    const sharedPillars: V3[] = [];
    for (let i = 0; i < 20; i++) { sharedPillars.push([cx0 + 5 * i, 0, cz0]); sharedPillars.push([cx0 + 5 * i, 0, cz1]); }
    for (let i = 0; i < 10; i++) sharedPillars.push([cx0, 0, cz0 + 2.5 + 5 * i]);
    addPillarsAndRigging('courtyard-pillar', sharedPillars, () => true);

    // Hangings of twisted linen. They sag a little between the hooks and end above the sand.
    const hang = (mat: THREE.Material, axis: 'x' | 'z', a0: number, a1: number, c: number, twoFaces = false): void => {
      const bays = Math.max(1, Math.round((a1 - a0) / 5));
      const cols = bays * 14;
      const faces = twoFaces ? signs : [1] as const;
      const baseSign = axis === 'x' ? Math.sign(c) : 1;
      for (const face of faces) {
        const offset = twoFaces ? face * 0.028 : 0;
        const sheet = new Sculpt();
        sheet.grid(6, cols, (i, j, o) => {
          const [u, v] = [j / cols, i / 6];
          const bay = u * bays;
          const sag = 0.16 * Math.sin((bay % 1) * Math.PI) * v;
          const fold = 0.075 * Math.sin(bay * TAU * 2) * (0.4 + 0.6 * v) + 0.03 * Math.sin(bay * TAU * 5 + v * 2);
          const along = a0 + (a1 - a0) * u;
          o.x = axis === 'x' ? along : c + fold + offset;
          o.y = 0.1 + v * 4.62 - sag;
          o.z = axis === 'x' ? c + fold + offset : along;
          o.u = along / 2;
          o.v = o.y / 2;
        }, { outward: axis === 'x' ? v3(0, 0, twoFaces ? face : baseSign) : v3(twoFaces ? face : 1, 0, 0) });
        w.kit.add(mat, sheet.build(), false);
      }
    };
    const hangRuns = (mat: THREE.Material, twoFaces = false): void => {
      hang(mat, 'x', cx0, cx1, cz0, twoFaces);
      hang(mat, 'x', cx0, cx1, cz1, twoFaces);
      hang(mat, 'z', cz0, cz1, cx0, twoFaces);
      hang(mat, 'z', cz0, -10, cx1, twoFaces);
      hang(mat, 'z', 10, cz1, cx1, twoFaces);
    };
    w.variant('mishkan-klaim-woven', true, () => hangRuns(m.linen));
    // Rashi (Shemos 27:9): kela sefinah, nekavim nekavim — netted sail-mesh courtyard hangings with shadow-backed open-weave contrast (FrontSide).
    w.variant('mishkan-klaim-mesh', false, () => {
      const n = 256;
      const alb = new Uint8Array(n * n * 4);
      const nrm = new Uint8Array(n * n * 4);
      const hts = new Float32Array(n * n);
      const cells = 12;
      const [grain] = [tileNoise(217, 128)];
      for (let y = 0, kIdx = 0; y < n; y++) {
        for (let x = 0; x < n; x++, kIdx++) {
          const u = (x + 0.5) / n;
          const v = (y + 0.5) / n;
          const d1 = Math.abs(((u + v) * cells) % 1 - 0.5) * 2;
          const d2 = Math.abs(((u - v + 4) * cells) % 1 - 0.5) * 2;
          const gU = Math.abs((u * cells) % 1 - 0.5) * 2;
          const gV = Math.abs((v * cells) % 1 - 0.5) * 2;
          // Crisscrossed twisted linen sail-net cords + knotted junctions over warm shadow-backed apertures.
          const diag = Math.min(d1, d2);
          const cord = 1 - smoothstep(diag, 0.14, 0.28);
          const knot = (1 - smoothstep(d1, 0.16, 0.30)) * (1 - smoothstep(d2, 0.16, 0.30));
          const fineStr = 1 - smoothstep(Math.min(gU, gV), 0.05, 0.13);
          const thread = clamp(Math.max(cord, fineStr * 0.55) + knot * 0.25, 0, 1);
          const twist = 0.92 + 0.14 * grain(u, v) + 0.06 * Math.sin((u + v) * TAU * cells * 4);
          // Pale bleached linen cords (#efe5d2) vs warm desert-shadowed open apertures (#5b4a36).
          const r = lerp(0.35, 0.94, thread) * twist;
          const g = lerp(0.285, 0.895, thread) * twist;
          const b = lerp(0.21, 0.815, thread) * twist;
          alb[kIdx * 4] = clamp(r, 0, 1) * 255;
          alb[kIdx * 4 + 1] = clamp(g, 0, 1) * 255;
          alb[kIdx * 4 + 2] = clamp(b, 0, 1) * 255;
          alb[kIdx * 4 + 3] = 255;
          hts[kIdx] = 0.035 * cord + 0.025 * knot + 0.01 * fineStr;
        }
      }
      const rise = n / 4;
      for (let y = 0, kIdx = 0; y < n; y++) {
        for (let x = 0; x < n; x++, kIdx++) {
          const dx = (hts[y * n + wrap(x + 1, n)]! - hts[y * n + wrap(x - 1, n)]!) * rise;
          const dy = (hts[wrap(y + 1, n) * n + x]! - hts[wrap(y - 1, n) * n + x]!) * rise;
          const inv = 127 / Math.hypot(dx, dy, 1);
          nrm[kIdx * 4] = 128 - dx * inv;
          nrm[kIdx * 4 + 1] = 128 - dy * inv;
          nrm[kIdx * 4 + 2] = 128 + inv;
          nrm[kIdx * 4 + 3] = 255;
        }
      }
      const makeTex = (data: Uint8Array<ArrayBuffer>, cs: THREE.ColorSpace): THREE.DataTexture => {
        const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.magFilter = THREE.LinearFilter;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.generateMipmaps = true;
        t.anisotropy = 8;
        t.colorSpace = cs;
        t.needsUpdate = true;
        w.ownedTextures.push(t);
        return t;
      };
      const meshMat = w.ownMaterial(eraSurface({
        name: 'era-mishkan-klaim-mesh',
        map: makeTex(alb, THREE.SRGBColorSpace),
        normalMap: makeTex(nrm, THREE.NoColorSpace),
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.FrontSide,
      }));
      hangRuns(meshMat, true);
    });

    // Procedural Node-SSR-safe DataTextures for the 20-amah east courtyard Masach (Shemos 27:16):
    // rokmah_geometric (diamond/floral four-yarn needlework) vs tricolor_bands (bold horizontal techeiles/argaman/shani bands + crisp white shesh borders).
    const makeMasachTexture = (pattern: 'rokmah_geometric' | 'tricolor_bands'): THREE.DataTexture => {
      const n = 256;
      const data = new Uint8Array(n * n * 4);
      const weave = tileNoise(pattern === 'rokmah_geometric' ? 241 : 251, 128);
      for (let y = 0, idx = 0; y < n; y++) {
        const v = (y + 0.5) / n;
        for (let x = 0; x < n; x++, idx += 4) {
          const u = (x + 0.5) / n;
          const linenGrain = 0.93 + 0.08 * weave(u, v) + 0.03 * Math.sin(u * TAU * 64) * Math.sin(v * TAU * 64);
          let r = 0.93, g = 0.89, b = 0.81; // bleached shesh linen ground
          if (pattern === 'rokmah_geometric') {
            const border = v < 0.09 || v > 0.91;
            const trimLine = Math.abs(v - 0.105) < 0.014 || Math.abs(v - 0.895) < 0.014;
            if (border) {
              const band = Math.floor((u * 16) % 3);
              if (band === 0) { r = 0.13; g = 0.30; b = 0.62; }
              else if (band === 1) { r = 0.45; g = 0.14; b = 0.34; }
              else { r = 0.72; g = 0.16; b = 0.16; }
            } else if (trimLine) {
              r = 0.14; g = 0.32; b = 0.64;
            } else {
              // Repeating 4x3 diamond & 8-petal floral needlework grid
              const cu = ((u * 4) % 1) - 0.5;
              const cv = (((v - 0.1) / 0.8 * 3) % 1) - 0.5;
              const manhattan = Math.abs(cu) + Math.abs(cv);
              const rad = Math.hypot(cu, cv);
              const ang = Math.atan2(cv, cu);
              const petal = 0.19 * (0.72 + 0.28 * Math.cos(ang * 8));
              if (Math.abs(manhattan - 0.46) < 0.055) {
                // Techeiles outer diamond lattice
                r = 0.12; g = 0.29; b = 0.61;
              } else if (Math.abs(manhattan - 0.34) < 0.04) {
                // Argaman inner diamond frame
                r = 0.45; g = 0.13; b = 0.33;
              } else if (rad < petal) {
                // Tola'as shani scarlet 8-petal floral center with shesh/techeiles eye
                if (rad < 0.055) { r = 0.95; g = 0.91; b = 0.83; }
                else if (rad < 0.095) { r = 0.13; g = 0.31; b = 0.63; }
                else { r = 0.72; g = 0.15; b = 0.15; }
              }
            }
          } else {
            // Bold horizontal tricolor bands (tola'as shani / argaman / techeiles) with crisp white shesh border & dividing pinstripes.
            if (v < 0.13 || v > 0.87) {
              r = 0.96; g = 0.93; b = 0.87;
              if (Math.abs(v - 0.065) < 0.012 || Math.abs(v - 0.935) < 0.012) {
                r = 0.14; g = 0.30; b = 0.60;
              }
            } else if (Math.abs(v - 0.145) < 0.015 || Math.abs(v - 0.38) < 0.015 || Math.abs(v - 0.62) < 0.015 || Math.abs(v - 0.855) < 0.015) {
              r = 0.95; g = 0.92; b = 0.85;
            } else if (v < 0.38) {
              r = 0.72; g = 0.15; b = 0.15; // tola'as shani
            } else if (v < 0.62) {
              r = 0.44; g = 0.13; b = 0.34; // argaman
            } else {
              r = 0.12; g = 0.30; b = 0.62; // techeiles
            }
          }
          data[idx] = clamp(r * linenGrain, 0, 1) * 255;
          data[idx + 1] = clamp(g * linenGrain, 0, 1) * 255;
          data[idx + 2] = clamp(b * linenGrain, 0, 1) * 255;
          data[idx + 3] = 255;
        }
      }
      const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 8;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      w.ownedTextures.push(tex);
      return tex;
    };
    const rokmahMasachTex = makeMasachTexture('rokmah_geometric');
    const tricolorMasachTex = makeMasachTexture('tricolor_bands');
    const masachMat = w.ownMaterial(eraSurface({
      name: 'era-mishkan-courtyard-masach',
      map: rokmahMasachTex,
      roughness: 0.90,
      metalness: 0.0,
      side: THREE.FrontSide,
    }));
    w.onShittah((options) => {
      if (options.mishkanMasachPattern !== undefined) {
        const nextMap = options.mishkanMasachPattern === 'tricolor_bands' ? tricolorMasachTex : rokmahMasachTex;
        if (masachMat.map !== nextMap) {
          masachMat.map = nextMap;
          masachMat.needsUpdate = true;
        }
      }
    });

    // Helper for two-sided FrontSide pleated Masach cloth across Z at a given X.
    const masachSheetX = (x: number, y0: number, y1: number, z0: number, z1: number, depth: number, scallop = 0): void => {
      const cols = 96;
      const rows = scallop > 0 ? 8 : 14;
      for (const face of signs) {
        const sheet = new Sculpt();
        sheet.grid(rows, cols, (i, j, o) => {
          const [u, v] = [j / cols, i / rows];
          const z = lerp(z0, z1, u);
          const hemLift = scallop > 0 ? scallop * Math.abs(Math.sin(u * Math.PI * 6)) * (1 - v) : 0;
          const fold = (Math.sin(u * TAU * 10) + 0.3 * Math.sin(u * TAU * 23 + v * 2.5)) * depth * 0.5;
          o.x = x + face * 0.045 + fold;
          o.y = y0 + hemLift + v * (y1 - y0 - hemLift);
          o.z = z;
          o.u = (z - z0) / 10;
          o.v = v;
        }, { outward: v3(face, 0, 0) });
        w.kit.add(masachMat, sheet.build(), false);
      }
    };

    // Variant A (default): Baraisa d'Meleches HaMishkan ch. 5 (Bamidbar 4:26) — 20-amah Masach on 4 pillars 10 amos east (x = -29).
    w.variant('mishkan-masach-baraisa', true, () => {
      const shoulderPillars: V3[] = [cz0, -17.5, -10, 10, 17.5, cz1].map((z) => [cx1, 0, z]);
      addPillarsAndRigging('courtyard-shoulder-pillar', shoulderPillars, () => true);
      const screenX = cx1 + 10;
      const masachPillars: V3[] = [-10, -10 / 3, 10 / 3, 10].map((z) => [screenX, 0, z]);
      addPillarsAndRigging('courtyard-masach-pillar', masachPillars, () => true);
      w.kit.rod(pillarSilver, [screenX, 4.8, -10], [screenX, 4.8, 10], 0.048, 8);
      masachSheetX(screenX, 0.14, 4.76, -9.95, 9.95, 0.22);
    });

    // Variant B: Rashi & Malbim (Shemos 27:16) — in-line 4 gate pillars with the 20-amah Masach visibly rolled overhead.
    w.variant('mishkan-masach-inline', false, () => {
      const inlinePillars: V3[] = [cz0, -20, -15, -10, -10 / 3, 10 / 3, 10, 15, 20, cz1].map((z) => [cx1, 0, z]);
      addPillarsAndRigging('courtyard-inline-pillar', inlinePillars, (p) => Math.abs(p[2]) >= 11);
      w.kit.rod(pillarSilver, [cx1, 4.8, -10], [cx1, 4.8, 10], 0.048, 8);
      // Pleated horizontal cloth roll beneath the crossbar (y = 4.46, radius ~0.30 amos) + end caps.
      const roll = new THREE.CylinderGeometry(0.30, 0.30, 19.9, 18, 36, true);
      roll.rotateX(Math.PI / 2);
      const rp = roll.attributes.position!;
      for (let i = 0; i < rp.count; i++) {
        const rx = rp.getX(i), ry = rp.getY(i), rz = rp.getZ(i);
        const ang = Math.atan2(ry, rx);
        const ripple = 1 + 0.08 * Math.sin(ang * 7 + rz * 0.6) + 0.03 * Math.cos(rz * 2.4);
        rp.setXY(i, rx * ripple, ry * ripple);
      }
      roll.computeVertexNormals();
      roll.translate(cx1, 4.46, 0);
      w.kit.add(masachMat, roll, false);
      for (const s of signs) {
        const cap = new THREE.CircleGeometry(0.30, 16);
        if (s < 0) cap.rotateY(Math.PI);
        cap.translate(cx1, 4.46, s * 9.95);
        w.kit.add(masachMat, cap, false);
      }
      // Hanging scalloped embroidered valance beneath the roll (clear walking headroom >= 3.88 amos).
      masachSheetX(cx1, 3.88, 4.38, -9.95, 9.95, 0.14, 0.08);
      // Six hoisting rings/straps cradling the rolled Masach up to the silver crossbar.
      for (const hz of [-8.5, -5.0, -1.7, 1.7, 5.0, 8.5]) {
        const loop = new THREE.TorusGeometry(0.33, 0.032, 6, 16).rotateY(Math.PI / 2).translate(cx1, 4.48, hz);
        w.kit.add(pillarSilver, loop, false);
      }
    });

    // Links between the sand, the Levi'im and the gate.
    w.person('usher-1', [cx1 + 1.9, 0.04, 5.1], EAST);
    w.person('usher--1', [cx1 + 1.9, 0.04, -5.1], EAST);
  });

  // --- Ohel Moed: 48 boards in 96 sockets, bars and rings ----------------------------------
  // The sockets are one amah high. What stands in them counts as part of the ten amos of a board (Rashi, Shemos 26:17).
  const by0 = 1.04;
  const by1 = 10.04;
  w.about('mishkan_kerashim_coverings', () => {
    const boardX = (i: number): number => tentW + 1.5 * (i + 0.5);
    const boards: THREE.Matrix4[] = [];
    const sockets: THREE.Matrix4[] = [];
    // A quarter of a board from its ends, two rings on each. The bar between them runs through the boards themselves (Rashi, Shemos 26:26).
    const ringY = [2.54, 7.54];
    const hidden = 5.04;
    for (const s of signs) {
      for (let i = 0; i < 20; i++) {
        const bx = boardX(i);
        // The face at local -Z looks into the Tent.
        boards.push(mx([bx, mid(by0, by1), s * 5.5], [0, s > 0 ? 0 : Math.PI, 0]));
        for (const d of signs) sockets.push(mx([bx + d * 0.375, 0, s * 5.5]));
      }
    }
    // West: six boards across the back and two corner boards.
    for (let i = 0; i < 6; i++) {
      const bz = -4.5 + 1.5 * (i + 0.5);
      boards.push(mx([tentW - 0.5, mid(by0, by1), bz], [0, -Math.PI / 2, 0]));
      for (const d of signs) sockets.push(mx([tentW - 0.5, 0, bz + d * 0.375], [0, Math.PI / 2, 0]));
    }
    // The corner boards are whole boards of 1.5 amos. They stand at +-5.25 and cover 4.5..6, so that no seam is left at either corner.
    for (const s of signs) {
      boards.push(mx([tentW - 0.5, mid(by0, by1), s * 5.25], [0, -Math.PI / 2, 0]));
      for (const d of signs) sockets.push(mx([tentW - 0.5, 0, s * 5.25 + d * 0.375], [0, Math.PI / 2, 0]));
    }
    /**
     * The rings and the five bars of each side, on boards whose outer face stands `thick(y)` amos from the inner one. `lean` is the
     * angle of that face from upright, and the rings lie flat on it.
     */
    const ringsAndBars = (thick: (y: number) => number, lean: number): void => {
      // The kit of the variant that is being built, so that its bars hide with its boards.
      const vk = w.kit;
      // From the face to the middle of a ring. The even boards have a crown of 0.03 under the plate, and the leaning ones are flat.
      const seat = lean ? 0.165 : 0.18;
      const off = seat * Math.cos(lean);
      const rise = seat * Math.sin(lean);
      const rings: THREE.Matrix4[] = [];
      const tilt = new THREE.Matrix4().makeRotationX(-lean);
      const ring = (x: number, y: number, z: number, turn: number): void => {
        rings.push(mx([x, y + rise, z], [0, turn, 0]).multiply(tilt));
      };
      for (const y of ringY) {
        for (const s of signs) for (let i = 0; i < 20; i++) ring(boardX(i), y, s * (5 + thick(y) + off), s > 0 ? 0 : Math.PI);
        for (const z of [-5.25, ...range(6).map((i) => -4.5 + 1.5 * (i + 0.5)), 5.25]) ring(tentW - thick(y) - off, y, z, -Math.PI / 2);
      }
      // Each ring stands out from its plate, so that a bar can run through it along the wall.
      repeated(w, 'gold-rings', rings, (add) => {
        add(m.gold, new THREE.TorusGeometry(0.165, 0.042, 7, 16).rotateY(Math.PI / 2));
        add(m.gold, block(0.34, 0.5, 0.05, 0, 0, -0.145));
      });
      const bar = (axis: 'x' | 'z', a0: number, a1: number, y: number, c: number, caps: readonly [boolean, boolean] = [true, true]): void => {
        const [from, to]: [V3, V3] = axis === 'x' ? [[a0, y, c], [a1, y, c]] : [[c, y, a0], [c, y, a1]];
        vk.rod(m.gold, from, to, 0.12, 10);
        [from, to].forEach((e, i) => { if (caps[i]) vk.sph(m.gold, e[0], e[1], e[2], 0.15, 10); });
      };
      // Five bars on each side. Above and below there are two, which meet in the middle. The fifth, the Beriach HaTichon, runs
      // from end to end inside the boards (Shemos 26:28), along the south, round the back and along the north, and only its
      // eastern tips show. The middle bar of the back turns the corners with those of the sides: one cap at a corner, not two.
      const core = thick(hidden) / 2;
      // On leaning boards the side bars run within the line of the corner boards, so they begin just east of them.
      const west = lean ? tentW + 0.17 : tentW - 0.1;
      for (const s of signs) {
        for (const y of ringY) {
          const c = s * (5 + thick(y) + off);
          bar('x', west, mid(tentW, tentE) - 0.16, y + rise, c);
          bar('x', mid(tentW, tentE) + 0.16, tentE + 0.1, y + rise, c);
        }
        bar('x', tentW - core, tentE + 0.32, hidden, s * (5 + core), [false, true]);
      }
      for (const y of ringY) {
        const zEnd = lean ? 5 + thick(y) + off - 0.12 : 5.9;
        for (const s of signs) bar('z', s * 0.16, s * zEnd, y + rise, tentW - thick(y) - off);
      }
      bar('z', -5 - core, 5 + core, hidden, tentW - core, [false, false]);
    };
    w.variant('mishkan-kerashim-uniform', true, () => {
      ringsAndBars(() => 1, 0);
      repeated(w, 'kerashim', boards, (add) => {
        // Planed boards with bevelled edges and a slight crown, so each mirrors the light on its own. The tenons are out of sight in the sockets.
        const half = (by1 - by0) / 2;
        const strip = (pts: Profile, s: number): THREE.BufferGeometry => sheetOf(1, pts.length - 1, v3(0, 0, s), (u, t, o) => {
          const [x, z] = pts[Math.round(t * (pts.length - 1))]!;
          o.x = x;
          o.y = lerp(-half, half, u);
          o.z = s * z;
        });
        for (const s of signs) {
          const gold = s < 0 ? store.room.gold : m.gold;
          add(gold, strip([-1, -0.5, 0, 0.5, 1].map((t) => [t * 0.685, 0.53 - 0.045 * t * t] as const), s));
          for (const e of signs) add(gold, strip([[e * 0.685, 0.485], [e * 0.75, 0.415]], s));
        }
        for (const e of signs) add(m.gold, new THREE.PlaneGeometry(0.83, by1 - by0).rotateY((e * Math.PI) / 2).translate(e * 0.75, 0, 0));
        // Solid top cap flush at y = +half matching the crowned, bevelled plank profile so Cutaway mode shows clean gold tops without sawtooth spikes.
        const capShape = new THREE.Shape();
        const capPts: readonly (readonly [number, number])[] = [
          [0.748, -0.413], [0.685, -0.483], [0.3425, -0.517], [0, -0.528],
          [-0.3425, -0.517], [-0.685, -0.483], [-0.748, -0.413],
          [-0.748, 0.413], [-0.685, 0.483], [-0.3425, 0.517], [0, 0.528],
          [0.3425, 0.517], [0.685, 0.483], [0.748, 0.413],
        ];
        capShape.moveTo(capPts[0]![0], capPts[0]![1]);
        for (let i = 1; i < capPts.length; i++) capShape.lineTo(capPts[i]![0], capPts[i]![1]);
        capShape.closePath();
        add(m.gold, new THREE.ExtrudeGeometry(capShape, { depth: 0.08, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, half - 0.08, 0));
      });
    });
    // Tapered Kerashim (Shabbos 98b; Ramban on Shemos 26:16): 1 amah thick at base tapering smoothly to 1 etzba (~0.042 amah) at top.
    w.variant('mishkan-kerashim-tapered', false, () => {
      const etzba = 1 / 24;
      const slope = (1 - etzba) / (by1 - by0);
      ringsAndBars((y) => 1 - slope * (y - by0), Math.atan(slope));
      w.about('mishkan_kerashim_taper', () => {
        // The 46 regular boards (20 N, 20 S, 6 inner W) taper linearly in thickness; the 2 west corner boards also miter their outer N/S edge to hug the tapered side walls cleanly.
        const regularBoards = boards.slice(0, 46);
        repeated(w, 'kerashim-tapered', regularBoards, (add) => {
          const halfH = (by1 - by0) / 2;
          const baseZ = 0.50;
          const halfW = 0.748;
          // The inner face (local -Z) stays plumb at |z| = 5, so the room is ten amos wide at every height. Only the outer face slopes.
          const profile = new THREE.Shape();
          profile.moveTo(-baseZ, -halfH);
          profile.lineTo(baseZ, -halfH);
          profile.lineTo(-baseZ + etzba, halfH);
          profile.lineTo(-baseZ, halfH);
          profile.closePath();
          const taperedGeo = new THREE.ExtrudeGeometry(profile, { depth: halfW * 2, bevelEnabled: false });
          taperedGeo.translate(0, 0, -halfW);
          // Minus a quarter turn takes the profile's x to local +Z, which is outward. A plus quarter turn would lean the inner face.
          taperedGeo.rotateY(-Math.PI / 2);
          taperedGeo.computeVertexNormals();
          add(m.gold, taperedGeo);
        });
        // Two mitered west corner boards (z ∈ [4.5, 6.0] at bottom -> [4.5, 5.0 + etzba] at top, west face tentW - 1 -> tentW - etzba).
        const vk = w.kit;
        for (const s of signs) {
          const cornerBoard = new Sculpt();
          const xIn = tentW;
          const xBot = tentW - 1.0;
          const xTop = tentW - etzba;
          const zIn = s * 4.5;
          const zBot = s * 6.0;
          const zTop = s * (5.0 + etzba);
          // Four side faces + top/bottom caps via clean 4-corner tapered hexahedron (FrontSide outward normals).
          const quad = (a: V3, b: V3, c: V3, d: V3, out: THREE.Vector3): void => {
            cornerBoard.grid(1, 1, (i, j, o) => {
              const p = i === 0 ? (j === 0 ? a : b) : (j === 0 ? d : c);
              o.x = p[0]; o.y = p[1]; o.z = p[2]; o.u = i; o.v = j;
            }, { outward: out });
          };
          const A: V3 = [xIn, by0, zIn], B: V3 = [xBot, by0, zIn], C: V3 = [xBot, by0, zBot], D: V3 = [xIn, by0, zBot];
          const E: V3 = [xIn, by1, zIn], F: V3 = [xTop, by1, zIn], G: V3 = [xTop, by1, zTop], H: V3 = [xIn, by1, zTop];
          quad(B, C, G, F, v3(-1, 0, 0)); // west sloped face
          quad(D, A, E, H, v3(1, 0, 0));  // east inner face
          quad(C, D, H, G, v3(0, 0, s));  // outer N/S mitered face
          quad(A, B, F, E, v3(0, 0, -s)); // inner seam face
          quad(E, F, G, H, v3(0, 1, 0));  // top cap
          vk.add(m.gold, cornerBoard.build(), true);
        }
      });
    });
    // Netziv (Ha'amek Davar on Shemos 26:23–24): ½-amah protruding gilded double-thicknessed beveled corner elbows
    // + twin heavy golden clamping rings at the NW & SW rear corners of the Mishkan.
    w.variant('mishkan-ketzoos-protruding', false, () => {
      const vk = w.kit;
      const goldOut = w.noPointLights(m.gold);
      for (const s of signs) {
        // L-shaped double-thicknessed beveled corner elbow projecting ½ amah beyond west (tentW - 1) and N/S (±6).
        const elbow = new THREE.Shape();
        const xIn = tentW - 0.96;
        const xMid = tentW - 1.0;
        const xOut = tentW - 1.50;
        const zIn = s * 5.96;
        const zMid = s * 6.0;
        const zOut = s * 6.50;
        const pts: readonly (readonly [number, number])[] = s > 0
          ? [[xIn, zIn], [xIn, zOut], [xOut + 0.08, zOut], [xOut, zOut - 0.08], [xOut, zIn - 0.96], [xMid, zIn - 0.96], [xMid, zMid]]
          : [[xIn, zIn], [xMid, zMid], [xMid, zIn + 0.96], [xOut, zIn + 0.96], [xOut, zOut + 0.08], [xOut + 0.08, zOut], [xIn, zOut]];
        elbow.moveTo(pts[0]![0], pts[0]![1]);
        for (let i = 1; i < pts.length; i++) elbow.lineTo(pts[i]![0], pts[i]![1]);
        elbow.closePath();
        const elbowGeo = new THREE.ExtrudeGeometry(elbow, { depth: by1 - by0, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
        elbowGeo.rotateX(Math.PI / 2);
        elbowGeo.translate(0, by1, 0);
        elbowGeo.computeVertexNormals();
        vk.add(goldOut, elbowGeo, true);
        // Grounded silver foot socket directly beneath the protruding corner elbow.
        vk.slab(socketSilver, xOut - 0.05, xIn + 0.02, -0.05, by0, Math.min(zMid, zOut) - 0.05, Math.max(zMid, zOut) + 0.05);
        // Twin heavy golden clamping rings ("taba'as achas", Shemos 26:24) locking the corner junction at top & bottom.
        for (const cy of [by0 + 0.65, by1 - 0.65]) {
          // Heavy forged L-collar wrapping around both protruding faces.
          vk.slab(goldOut, xOut - 0.09, xIn + 0.16, cy - 0.22, cy + 0.22, Math.min(zOut - s * 0.18, zOut + s * 0.09), Math.max(zOut - s * 0.18, zOut + s * 0.09));
          vk.slab(goldOut, xOut - 0.09, xOut + 0.18, cy - 0.22, cy + 0.22, Math.min(zIn - s * 0.96, zOut + s * 0.09), Math.max(zIn - s * 0.96, zOut + s * 0.09));
          // Heavy solid golden clamping torus ring pinned diagonally across the outer bevel.
          const ringGeo = new THREE.TorusGeometry(0.24, 0.068, 8, 20);
          ringGeo.rotateX(Math.PI / 2);
          ringGeo.translate(xOut - 0.02, cy, zOut + s * 0.02);
          vk.add(goldOut, ringGeo, false);
        }
      }
    });
    // Ramban (Shemos 26:1): woven Yeri'os line the interior N/S/W faces of the Kerashim inside the Kodesh & Devir
    // (y = 1.07..10.0, leaving the 1-amah silver sockets visible and recessed slightly inward from the gold boards so zero z-fighting).
    w.variant('mishkan-yerios-inside', false, () => {
      const vk = w.kit;
      const [yBot, yTop] = [1.07, 10.0];
      const [xInW, xInE] = [tentW + 0.08, tentE - 0.04];
      const zIn = 4.92;
      for (const s of signs) {
        vk.add(m.yerios, sheetOf(5, 36, v3(0, 0, -s), (d, t, o) => {
          const pleat = 0.022 * (0.5 + 0.5 * Math.sin(t * TAU * 18)) * (0.25 + 0.75 * d);
          o.x = lerp(xInW, xInE, t);
          o.y = lerp(yTop, yBot, d);
          o.z = s * (zIn - pleat);
          o.u = (tentE - o.x) / YERIAH;
          o.v = (o.y - yBot) / YERIAH;
        }), false);
      }
      vk.add(m.yerios, sheetOf(5, 16, v3(1, 0, 0), (d, t, o) => {
        const pleat = 0.022 * (0.5 + 0.5 * Math.sin(t * TAU * 6)) * (0.25 + 0.75 * d);
        o.x = xInW + pleat;
        o.y = lerp(yTop, yBot, d);
        o.z = lerp(-zIn, zIn, t);
        o.u = o.z / YERIAH;
        o.v = (o.y - yBot) / YERIAH;
      }), false);
    });
    // Thick shadow-casting silver backing sunk below the sand plane (y = -0.25..by0) behind the rounded socket lips,
    // sealing seams and eliminating shadow-bias sawtooth sunlight leaks along the south wall base.
    k.slab(socketSilver, tentW - 0.88, tentW - 0.12, -0.25, by0, -5.9, 5.9);
    for (const s of signs) k.slab(socketSilver, tentW - 0.5, tentE, -0.25, by0, s * 5.5 - 0.50, s * 5.5 + 0.50);
    // Warm compressed desert-sand floor inside Ohel Moed with subtle Menorah-lit ochre bounce (zero extra PointLights).
    const ohelFloor = w.ownMaterial(copyProgram((m.sand as THREE.MeshStandardMaterial).clone(), m.sand as THREE.MeshStandardMaterial));
    ohelFloor.defines = { ...ohelFloor.defines, TB_NO_POINT_LIGHTS: '' };
    ohelFloor.vertexColors = false;
    ohelFloor.normalMap = null;
    ohelFloor.color.set('#d2ae7c');
    ohelFloor.roughness = 0.92;
    ohelFloor.metalness = 0.0;
    ohelFloor.envMapIntensity = 0.35;
    ohelFloor.emissive.set('#8f6939');
    ohelFloor.emissiveMap = ohelFloor.map;
    ohelFloor.emissiveIntensity = 0.22;
    ohelFloor.polygonOffset = true;
    ohelFloor.polygonOffsetFactor = -1;
    ohelFloor.polygonOffsetUnits = -1;
    k.slab(ohelFloor, tentW - 0.12, tentE + 0.45, -0.02, 0.052, -5.25, 5.25);
    repeated(w, 'adonim', sockets, (add) => {
      // Cast in one piece: a foot sunk into the sand plane, a hollow body and a lip that the board covers.
      const side: Profile = [[0.64, -0.15], [0.64, 0.12], [0.63, 0.19], [0.58, 0.25], [0.535, 0.33], [0.515, 0.46], [0.515, 0.64], [0.535, 0.76], [0.575, 0.83], [0.585, 0.9], [0.575, 0.97], [0.53, 1.04]];
      // Their edges are round, so that the eye finds two under each board.
      const across: Profile = [[-0.346, -0.085], [-0.322, -0.03], [-0.26, -0.004], [0.26, -0.004], [0.322, -0.03], [0.346, -0.085]];
      for (const s of signs) add(socketSilver, sheetOf(side.length - 1, across.length - 1, v3(0, 0, s), (u, t, o) => {
        const [z, y] = side[Math.round(u * (side.length - 1))]!;
        const [x, back] = across[Math.round(t * (across.length - 1))]!;
        o.x = x;
        o.y = y;
        o.z = s * (z + back);
      }));
      add(socketSilver, block(0.69, 1.18, 0.86, 0, 0.44));
    });

    const innerCeilingAndClasps = (rk: Kit, suffix = ''): void => {
      // The ten Yeri'os, each 4 amos wide, sewn in two sets of five. Fifty loops of Techeiles on each
      // set meet in fifty golden clasps (Kersim) above the Paroches. Shemos 26:1–6, 26:33.
      const ceiling = by1 - 0.02;
      // Within, each Yeri'ah shows its row of Cheruvim, upright for those who come in and look up to the west.
      // Subtle catenary cloth sag (0.045 amah) between the 4-amah seam lines while pinned at wall rails & seams.
      const woven = new THREE.PlaneGeometry(10, tentE - tentW, 10, 48).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2).translate(mid(tentW, tentE), ceiling - 0.005, 0);
      const [at, uv] = [woven.getAttribute('position'), woven.getAttribute('uv')];
      for (let i = 0; i < at.count; i++) {
        const px = at.getX(i), pz = at.getZ(i);
        const span = (((tentE - px) % YERIAH) + YERIAH) % YERIAH;
        const seamSag = Math.sin((span / YERIAH) * Math.PI);
        const crossArch = Math.max(0, Math.cos((pz / 5) * Math.PI * 0.5));
        at.setY(i, at.getY(i) - 0.045 * seamSag * crossArch);
        uv.setXY(i, -pz / YERIAH, (px - tentE) / YERIAH);
      }
      woven.computeVertexNormals();
      rk.add(m.yerios, woven, false);
      for (let i = 1; i < 8; i++) {
        const x = tentE - 4 * i;
        if (Math.abs(x - L.parochesX) > 0.5) rk.slab(m.wool, x - 0.035, x + 0.035, ceiling - 0.02, ceiling, -5, 5, false);
      }
      const clasps = range(50).map((i): V3 => [L.parochesX, ceiling - 0.06, -4.8 + (9.6 * i) / 49]);
      repeated(w, suffix ? 'kersim-cutaway' : 'kersim', clasps.map((p) => mx(p)), (add) => {
        const clasp = new Sculpt();
        clasp.tube(spline([v3(-0.2, 0.02, 0), v3(-0.14, -0.06, 0), v3(0, -0.02, 0), v3(0.14, -0.06, 0), v3(0.2, 0.02, 0)], 14), () => 0.028, 7, { domeStart: true, domeEnd: true });
        clasp.blob(place(0, -0.03, 0, 0.05, 0.035, 0.045), 8);
        add(m.gold, clasp.build());
        for (const s of signs) add(m.wool, new THREE.TorusGeometry(0.085, 0.018, 5, 12).rotateX(Math.PI / 2).translate(s * 0.24, 0.02, 0));
      });
    };

    w.roof(() => {
      w.variant('mishkan-roof-flat', true, () => {
        w.about('mishkan_roof_drapery', () => coverings(w, tentW, tentE, by1, false));
        innerCeilingAndClasps(w.kit);
      });

      // Pitched/gabled ridge tent (shipei ohel — Ibn Ezra & Abarbanel on Shemos 26:1–14) with all 4 Torah layers:
      // inner woven Yerios + 50 gold clasps, goat-hair Yeri'os Izim + side/west drapery + 50 copper clasps, red-dyed ram skins, and Tachash skins.
      w.variant('mishkan-roof-pitched', false, () => {
        w.about('mishkan_tent_roof', () => {
          const rk = w.kit;
          const ridgeY = by1 + 3.8;
          const xWest = tentW - 0.95;
          const xEast = tentE + 0.85;
          // Central cedar/gold ridge beam & gable king posts.
          rk.rod(m.gold, [xWest, ridgeY - 0.14, 0], [xEast, ridgeY - 0.14, 0], 0.16, 10);
          for (const gx of [tentW - 0.5, L.parochesX, tentE + 0.45]) {
            rk.rod(m.gold, [gx, by1 - 0.05, 0], [gx, ridgeY - 0.14, 0], 0.13, 10);
          }
          // 1. Inner woven Yerios + 2. Outer goat-hair tent slopes (draping down over outer walls to y = 2.0) + 3. Red ram skins + 4. Tachash skins.
          for (const s of signs) {
            rk.add(m.yerios, sheetOf(3, 24, v3(0, -1, -s * 0.6), (u, t, o) => {
              o.x = lerp(tentW, tentE, t);
              o.z = s * lerp(0, 5.15, u);
              o.y = lerp(ridgeY - 0.22, by1 - 0.02, u);
              o.u = (tentE - o.x) / YERIAH;
              o.v = u * 1.4;
            }), false);
            rk.add(m.goat, sheetOf(6, 24, v3(0, 1, s * 0.6), (u, t, o) => {
              o.x = lerp(xWest, xEast, t);
              if (u <= 0.72) {
                const f = u / 0.72;
                o.z = s * lerp(0, 6.28, f);
                o.y = lerp(ridgeY + 0.05, by1 - 0.18, f) - 0.06 * Math.sin(f * Math.PI);
              } else {
                const f = (u - 0.72) / 0.28;
                o.z = s * (6.28 + 0.04 * Math.sin(f * Math.PI));
                o.y = lerp(by1 - 0.18, 2.0, f);
              }
              o.u = (xEast - o.x) / YERIAH;
              o.v = u * 2.2;
            }), false);
            // Red-dyed ram skins (Oros Eilim Me'odamim) layered over the middle roof slopes.
            rk.add(m.ram, sheetOf(4, 18, v3(0, 1, s * 0.6), (u, t, o) => {
              o.x = lerp(tentW + 0.4, tentE - 0.3, t);
              o.z = s * lerp(0, 5.2, u);
              o.y = lerp(ridgeY + 0.14, by1 + 0.65, u) - 0.04 * Math.sin(u * Math.PI);
              o.u = (tentE - o.x) / 6;
              o.v = u * 1.3;
            }), false);
            // Multicolored Tachash skins (Oros Techashim) crowning the upper ridge.
            rk.add(m.tachash, sheetOf(3, 16, v3(0, 1, s * 0.6), (u, t, o) => {
              o.x = lerp(tentW + 1.4, tentE - 1.2, t);
              o.z = s * lerp(0, 3.1, u);
              o.y = lerp(ridgeY + 0.23, lerp(ridgeY + 0.23, by1 + 0.75, 0.56), u);
              o.u = (tentE - o.x) / 5;
              o.v = u * 0.9;
            }), false);
          }
          // West exterior goat-hair back-drop hanging down to y = 2.0 behind the west Kerashim.
          rk.add(m.goat, sheetOf(4, 12, v3(-1, 0, 0), (u, t, o) => {
            o.x = xWest - 0.06 * Math.sin(u * Math.PI);
            o.z = lerp(-6.22, 6.22, t);
            o.y = lerp(by1 - 0.15, 2.0, u);
            o.u = t * 2.4;
            o.v = u * 1.8;
          }), false);
          // 50 inner golden clasps (Kersim) + 50 outer copper clasps along the Paroches line (Shemos 26:6, 11).
          for (let i = 0; i < 50; i++) {
            const f = (i / 49) * 2 - 1;
            const u = Math.abs(f);
            const zIn = f * 4.85;
            const yIn = lerp(ridgeY - 0.26, by1 - 0.06, u);
            rk.add(m.gold, new THREE.TorusGeometry(0.055, 0.018, 5, 10).translate(L.parochesX, yIn, zIn), false);
            const zOut = f * 5.85;
            const yOut = lerp(ridgeY + 0.08, by1 - 0.10, u);
            rk.add(m.bronze, new THREE.TorusGeometry(0.055, 0.018, 5, 10).translate(L.parochesX, yOut, zOut), false);
          }
          // East & west triangular gable curtains closing the ridge ends.
          for (const [gx, dir] of [[xWest + 0.05, -1], [xEast - 0.05, 1]] as const) {
            const tri = new THREE.Shape();
            tri.moveTo(-6.2, by1 - 0.1);
            tri.lineTo(6.2, by1 - 0.1);
            tri.lineTo(0, ridgeY + 0.04);
            tri.closePath();
            const gGeo = new THREE.ShapeGeometry(tri);
            gGeo.rotateY(dir * Math.PI / 2);
            gGeo.translate(gx, 0, 0);
            rk.add(m.goat, gGeo, false);
          }
        });
      });
    });

    // Cutaway-only layered reveal (rolled south curtains + stepped skins), hidden unless Sanctuary Cutaway's 4 Coverings tab is active.
    w.variant('mishkan-roof-cutaway', false, () => {
      w.group.userData.sanctuaryCutawayLayers = true;
      w.about('mishkan_roof_drapery', () => coverings(w, tentW, tentE, by1, true));
      innerCeilingAndClasps(w.kit, '-cutaway');
    });

    // Pillars of the entrance: five, cased in gold, with golden hooks, in copper sockets. Shemos 26:36–37 (ma'aseh rokem).
    poles(w, [-4, -2, 0, 2, 4], tentE + 0.5, m.bronze);
    drape(w, m.masach, tentE + 0.72, 0.4, 9.6, 4.85, 2.4, { depth: 0.36 });
  });

  // --- Paroches on four pillars in silver sockets (closed continuously across the width; Shemos 26:33, Yoma 5:1) ---
  w.about('paroches', () => {
    // Tucked socket scale keeps silver socket rims flush behind the lower Paroches hem (matching Shiloh).
    poles(w, [-4.5, -1.6, 1.6, 4.5], L.parochesX, socketSilver, 0.62);
    drape(w, m.tapestry, L.parochesX + 0.36, 0.055, 9.62, 4.95, 0, { depth: 0.34 });
  });

  w.screens = { x0: tentW - 1, x1: tentE + 0.7, half: 5.1, top: by1, gaps: [{ x: tentE + 0.72, open: 2.4 }] };

  // --- Vessels of the Kodesh and the Aron ---------------------------------------------------
  aron(w, [L.aron[0], 0.052, L.aron[2]], true);
  w.menorahs([{ at: [L.vesselsX, 0.052, L.menorahZ] }], 'menorah', [0]);
  w.fill('Kodesh', [-107.5, 7.4], 9, 5);
  w.fill('Kodesh HaKodashim', [-123, 7.4], 9, 5);
  // Zero-cost shader-slot pad (decay=2 skips roomLights) so Mishkan shares NUM_POINT_LIGHTS=6 with all eras.
  w.fill('shader pad 1', [-123, 7.4], 0, 0.01, 2);
  shulchan(w, [L.vesselsX, 0.052, L.shulchanZ]);
  incenseAltar(w, [L.incenseX, 0.052, 0], 4);
  w.kohenGadolAt('mishkan');
  w.person('lights', [L.vesselsX + 1.25, 0.052, L.menorahZ], WEST);
  w.person('bread', [L.vesselsX + 2.1, 0.052, L.shulchanZ], WEST);

  // --- Mizbeach HaNechoshes 5 × 5 × 3 -------------------------------------------------------
  bronzeAltar(w, L.altar, 'earth', 21);
  w.addNightFloorGlow(L.altar[0], 0.1, L.altar[2], 15, 15, [0.42, 0.18, 0.045]);
  w.fx(pillarOfCloud(70 * AMAH, 7.2 * AMAH), [L.aron[0], by1 + 0.1, 0]);

  // --- Kiyor and Kano between the altar and the Tent ----------------------------------------
  w.about('kiyor', () => kiyor(w, [L.kiyor[0], 0.04, L.kiyor[2]], 1.2));
  // Yerushalmi Shekalim 6:1: second portable camp/battle Aron (with broken Luchos) resting on a low timber bier
  // in the Levite camp just northeast of the courtyard entrance (x = -12, z = -19), clear of walkways and tents.
  w.variant('mishkan-second-aron', false, () => {
    w.about('aron_habris', () => {
      const vk = w.kit;
      const [bx, by, bz] = [-12, 0.04, -19] as const;
      const bierWood = w.noPointLights(m.cedar);
      const arkGold = w.noPointLights(m.gold);
      const coverWool = w.noPointLights(m.wool);
      // Low carved acacia timber bier (2.5 × 1.65 × 0.48 amos) lifting the ark cleanly off the desert sand.
      const bierTop = by + 0.48;
      for (const sx of signs) {
        for (const sz of signs) {
          vk.slab(bierWood, bx + sx * 1.08 - 0.11, bx + sx * 1.08 + 0.11, by, bierTop - 0.08, bz + sz * 0.68 - 0.11, bz + sz * 0.68 + 0.11);
        }
      }
      vk.slab(bierWood, bx - 1.26, bx + 1.26, bierTop - 0.12, bierTop, bz - 0.82, bz + 0.82);
      // Smaller gilded acacia ark (2.0 × 1.25 × 1.22 amos) with corner gold trim & crown moulding.
      const arkH = 1.22;
      const arkTop = bierTop + arkH;
      vk.slab(bierWood, bx - 0.96, bx + 0.96, bierTop + 0.02, arkTop - 0.06, bz - 0.58, bz + 0.58);
      vk.ring(arkGold, bx - 0.98, bx + 0.98, bz - 0.60, bz + 0.60, 0.04, bierTop, bierTop + 0.12);
      vk.ring(arkGold, bx - 0.98, bx + 0.98, bz - 0.60, bz + 0.60, 0.05, arkTop - 0.14, arkTop + 0.04);
      for (const sx of signs) {
        for (const sz of signs) {
          vk.slab(arkGold, bx + sx * 0.96 - 0.06, bx + sx * 0.96 + 0.06, bierTop, arkTop, bz + sz * 0.58 - 0.06, bz + sz * 0.58 + 0.06);
          // Four cast gold carrying rings along the north & south flanks.
          const ringGeo = new THREE.TorusGeometry(0.11, 0.03, 6, 14).translate(bx + sx * 0.68, bierTop + 0.34, bz + sz * 0.68);
          vk.add(arkGold, ringGeo, false);
        }
      }
      // Two gilded acacia carrying poles running east–west through the rings with spherical finials.
      for (const sz of signs) {
        const pz = bz + sz * 0.68;
        const py = bierTop + 0.34;
        vk.rod(arkGold, [bx - 2.35, py, pz], [bx + 2.35, py, pz], 0.052, 8);
        for (const sx of signs) vk.sph(arkGold, bx + sx * 2.38, py, pz, 0.075, 8);
      }
      // Draped royal techeiles cover (beged kelil techeiles, Bamidbar 4:6) sculpted as a solid FrontSide-only mantle over the upper ark.
      const mantle = new Sculpt();
      const [hx, hz] = [1.05, 0.65];
      const drapeBot = bierTop + 0.42;
      const drapeTop = arkTop + 0.08;
      // Top slightly domed crown
      mantle.grid(6, 8, (i, j, o) => {
        const u = (j / 8) * 2 - 1;
        const v = (i / 6) * 2 - 1;
        const dome = 0.045 * Math.cos(u * Math.PI * 0.5) * Math.cos(v * Math.PI * 0.5);
        o.x = bx + u * hx;
        o.y = drapeTop + dome;
        o.z = bz + v * hz;
        o.u = j / 8;
        o.v = i / 6;
      }, { outward: v3(0, 1, 0) });
      // Draped pleated side skirts on all 4 faces (strictly FrontSide outward normals)
      for (const sz of signs) {
        mantle.grid(6, 12, (i, j, o) => {
          const u = j / 12;
          const d = i / 6;
          const pleat = 0.032 * Math.sin(u * TAU * 5) * d;
          o.x = bx + lerp(-hx, hx, u);
          o.y = lerp(drapeTop, drapeBot, d) + 0.025 * Math.sin(u * TAU * 5) * d;
          o.z = bz + sz * (hz + 0.035 * d + pleat);
          o.u = u;
          o.v = d;
        }, { outward: v3(0, 0, sz) });
      }
      for (const sx of signs) {
        mantle.grid(6, 8, (i, j, o) => {
          const u = j / 8;
          const d = i / 6;
          const pleat = 0.028 * Math.sin(u * TAU * 3) * d;
          o.x = bx + sx * (hx + 0.035 * d + pleat);
          o.y = lerp(drapeTop, drapeBot, d) + 0.02 * Math.sin(u * TAU * 3) * d;
          o.z = bz + lerp(-hz, hz, u);
          o.u = u;
          o.v = d;
        }, { outward: v3(sx, 0, 0) });
      }
      vk.add(coverWool, mantle.build(), false);
    });
  });
  // The blessing of the Kohanim, on both sides of the entrance. Vayikra 9:22.
  for (const s of signs) w.person(`blessing-${s}`, [tentE + 4, 0.04, s * 6.4], EAST);
  w.person('wash-east', [L.kiyor[0] + 2.85, 0.04, L.kiyor[2]], WEST);
  w.person('wash-south', [L.kiyor[0] - 2.85, 0.04, L.kiyor[2]], EAST);

  return w.finish();
}

// ---------------------------------------------------------------------------
// Dressed masonry, for Shiloh and for the House of those who returned from Bavel
// ---------------------------------------------------------------------------

/** A course of a wall: its two heights. */
type Course = readonly [y0: number, y1: number];

/**
 * Walls of separate stones or beams. All of them are one instanced mesh of a block with a narrow draft round its
 * two faces, so a long wall costs one draw call. `size` is the block that the texture is measured for.
 */
class Masonry {
  private readonly places: THREE.Matrix4[] = [];
  private readonly rand: () => number;

  constructor(private readonly w: Workshop, private readonly mat: THREE.Material, private readonly size: V3, seed: number, private readonly joint = 0.05) {
    this.rand = seededRandom(seed);
  }

  /** One course along `axis` from a0 to a1, with its faces at c0 and c1. The vertical joints never stand over each other for long. */
  course(axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, [y0, y1]: Course, holes: readonly Hole[] = []): void {
    const [long, high, deep] = this.size;
    const y = mid(y0, y1);
    let at = a0;
    const run = (from: number, to: number): void => {
      if (to - from < 0.05) return;
      const n = Math.max(1, Math.round((to - from) / long));
      // Lengths differ, and the first one shifts the joints against the course below.
      const parts = range(n).map(() => 0.75 + 0.5 * this.rand());
      const total = parts.reduce((sum, part) => sum + part, 0);
      let u = from;
      for (const part of parts) {
        const length = (part / total) * (to - from);
        const p: V3 = axis === 'x' ? [u + length / 2, y, mid(c0, c1)] : [mid(c0, c1), y, u + length / 2];
        this.places.push(mx(p, [0, axis === 'x' ? 0 : Math.PI / 2, 0], [(length - this.joint) / long, (y1 - y0 - this.joint) / high, (c1 - c0) / deep]));
        u += length;
      }
    };
    for (const h of holes.filter((hole) => y > hole.y0 && y < hole.y1).sort((p, q) => p.a - q.a)) {
      run(at, h.a);
      at = h.b;
    }
    run(at, a1);
  }

  /** Draw the stones. Each has its own shade, up to `contrast` darker or lighter. With `aged`, some have turned grey. */
  finish(name: string, contrast = 0.1, aged = 0): void {
    const [long, high, deep] = this.size;
    const draft = 0.07;
    const outline = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x! * (long / 2 - draft), y! * (high / 2 - draft))));
    const stone = new THREE.ExtrudeGeometry(outline, { depth: deep - 2 * draft, bevelThickness: draft, bevelSize: draft, bevelSegments: 1 }).translate(0, 0, draft - deep / 2);
    // One stone of the photograph fills the face of the block, and its painted edge lies on the draft.
    const photo = this.mat === this.w.m.judeanBlock;
    const { across, up } = PHOTO_STONES;
    const tile = photo ? [long * across * AMAH, high * up * AMAH] as const : this.mat.userData.tileMeters as readonly [number, number];
    const faced = applyBoxUV(stone, [tile[0] / AMAH, tile[1] / AMAH], photo ? [long / 2, high / 2, long / 2] : undefined);
    // From afar the draft is narrower than a pixel, and a plain block is enough.
    const tileBlock = applyBoxUV(block(long, high, deep), [tile[0] / AMAH, tile[1] / AMAH], photo ? [long / 2, high / 2, long / 2] : undefined);
    const traits: Trait[] = [];
    if (photo) {
      const picks = this.places.map(() => [Math.floor(this.rand() * across), Math.floor(this.rand() * up)] as const);
      traits.push({ name: 'aStone', size: 2, values: new Float32Array(picks.flatMap(([i, j]) => [(i + (j % 2) / 2) / across, j / up])) });
    }
    traits.push({
      name: 'color', size: 3, values: new Float32Array(this.places.flatMap(() => {
        const [light, warm] = [1 - contrast * this.rand() * 1.6, 0.05 * (this.rand() - 0.5)];
        const crust = aged && aged * this.rand() ** 1.6;
        return [light * (1 + warm) * (1 - 0.5 * crust), light * (1 - 0.46 * crust), light * (1 - warm * 2) * (1 - 0.38 * crust)];
      })),
    });
    // The wall behind the stones casts the shadow for them.
    batch(this.w, this.mat, faced, this.places, name, { far: [{ shape: tileBlock, from: 24 }], shadow: null, cluster: 12, traits });
  }
}

/** `n` courses of equal height from y0 to y1. */
const courses = (y0: number, y1: number, n: number): Course[] => range(n).map((i) => [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n]);

/**
 * Courses of stones on all four sides of a rectangle, inside `x0..x1, z0..z1`, over a core that shows as the joints.
 * Pass null for the core where the caller builds it.
 * Walls along X take the corners in one course, and walls along Z in the next.
 */
function ashlarRing(
  stones: Masonry, k: Kit, core: THREE.Material | null, x0: number, x1: number, z0: number, z1: number, t: number, rows: readonly Course[],
  gaps: { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] } = {},
): void {
  const d = 0.06;
  // In two leaves. The shadow map holds the inner face of the outer leaf, so no sun creeps in along the foot of the wall.
  const leaf = t / 2 - d;
  if (core) for (const e of [t - d, t / 2]) k.ring(core, x0 + e, x1 - e, z0 + e, z1 - e, leaf, rows[0]![0], rows.at(-1)![1], gaps);
  rows.forEach((row, i) => {
    const [cx, cz] = i % 2 ? [t, 0] : [0, t];
    stones.course('x', x0 + cx, x1 - cx, z0, z0 + t, row, gaps.n);
    stones.course('x', x0 + cx, x1 - cx, z1 - t, z1, row, gaps.s);
    stones.course('z', z0 + cz, z1 - cz, x0, x0 + t, row, gaps.w);
    stones.course('z', z0 + cz, z1 - cz, x1 - t, x1, row, gaps.e);
  });
}

// ---------------------------------------------------------------------------
// ERA 2: MISHKAN SHILOH
// ---------------------------------------------------------------------------

/** A round mass of leaves: its middle and its radius in amos. */
type Mass = readonly [x: number, y: number, z: number, r: number];

/** The crown of an old olive, about 10 amos wide, in masses with the sky between them. And the same from afar. */
const OLIVE: readonly Mass[] = [
  [0.2, 8.5, -0.1, 2.0], [2.4, 7.3, 1.2, 1.9], [-2.2, 7.5, 1.3, 1.8], [0.4, 7.1, -2.5, 1.9], [3.6, 5.8, -1.4, 1.5],
  [-3.5, 5.9, -1.0, 1.6], [-0.4, 5.9, 3.3, 1.65], [2.3, 5.0, 3.5, 1.1], [-2.4, 5.0, -3.2, 1.25],
];
const FAR_OLIVE: readonly Mass[] = [[0.1, 8.0, -0.6, 2.7], [2.4, 6.5, 0.9, 2.6], [-2.3, 6.4, 0.6, 2.7]];
/** A vine that is grown as a bush, along its row. */
const VINE: readonly Mass[] = [[0, 0.85, -1.55, 0.95], [0.12, 1.2, 0, 1.15], [-0.1, 0.9, 1.5, 0.95]];
const FAR_VINE: readonly Mass[] = [[0, 0.9, -1.1, 1.25], [0, 0.95, 1.1, 1.25]];
/** A cushion of thorns, half in the ground. */
const THORNS: readonly Mass[] = [[0, 0.3, 0, 0.85]];

/**
 * Leaves in round `masses`: `sprays` cut-out pictures, each about `long` amos, that grow out of a dark middle. `core` is the share of
 * that in the radius. A version for the distance is `far`: its middles have 8 faces and not 20 and are not dark, and it can bring a stem
 * of three sides as [height, radius]. It has the first of the same sprays, and larger.
 */
function leafage(masses: readonly Mass[], sprays: number, long: number, core: number, far = false, stem?: readonly [number, number]): THREE.BufferGeometry {
  const rand = seededRandom(masses.length * 17 + 3);
  const [at, normals, uvs, tones]: [number[], number[], number[], number[]] = [[], [], [], []];
  const heart = masses.reduce((sum, [x, y, z]) => sum.add(v3(x, y, z)), v3(0, 0, 0)).divideScalar(masses.length);
  const [low, high] = [Math.min(...masses.map(([, y, , r]) => Math.max(0, y - r))), Math.max(...masses.map(([, y, , r]) => y + r))];
  const [soft, p] = [new THREE.Vector3(), new THREE.Vector3()];
  const put = (q: THREE.Vector3, from: THREE.Vector3, u: number, v: number, tone: number): void => {
    // The normals point away from the middle, so that a crown takes the light as one mass.
    soft.copy(q).sub(heart).normalize();
    p.copy(q).sub(from).normalize();
    soft.add(p).normalize();
    const light = tone * lerp(0.6, 1.08, smoothstep(q.y, low, high));
    at.push(q.x, q.y, q.z);
    normals.push(soft.x, soft.y, soft.z);
    uvs.push(u, v);
    tones.push(light, light, light);
  };
  const corner = new THREE.Vector3();
  for (const [x, y, z, r] of masses) {
    const from = v3(x, y, z);
    const ball = far ? new THREE.OctahedronGeometry(r * core) : new THREE.IcosahedronGeometry(r * core);
    const corners = ball.getAttribute('position');
    for (let k = 0; k < corners.count; k++) {
      const a = ((k % 3) / 3) * TAU + Math.floor(k / 3) * 2.4;
      put(corner.fromBufferAttribute(corners, k).add(from), from, 0.75 + 0.21 * Math.cos(a), 0.75 + 0.21 * Math.sin(a), far ? 0.9 : 0.5);
    }
  }
  if (stem) {
    const [tall, wide] = stem;
    const ring = range(3).map((k) => v3(Math.cos((k * TAU) / 3) * wide, 0, Math.sin((k * TAU) / 3) * wide));
    for (const k of range(3)) {
      const [a, b] = [ring[k]!, ring[(k + 1) % 3]!];
      const [c, e] = [a, b].map((q) => v3(q.x * 0.6, tall, q.z * 0.6)) as [THREE.Vector3, THREE.Vector3];
      for (const q of [a, b, c, c, b, e]) put(q, v3(0, q.y, 0), 0.75, 0.75, 0.34);
    }
  }
  const [way, foot, grow, across, back] = range(5).map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  for (let i = 0; i < sprays; i++) {
    const [x, y, z, r] = masses[i % masses.length]!;
    const from = v3(x, y, z);
    for (let n = 0; n < 9; n++) {
      const [up, a] = [1 - 1.65 * rand(), rand() * TAU];
      const out = Math.sqrt(1 - up * up);
      way.set(Math.cos(a) * out, up, Math.sin(a) * out);
      foot.copy(from).addScaledVector(way, r * 0.95);
      // Not in the ground, and not where another mass covers it.
      if (foot.y > 0.15 && masses.every(([mx0, my, mz, mr], k) => k === i % masses.length || foot.distanceTo(p.set(mx0, my, mz)) > mr * 0.85)) break;
    }
    const size = long * (0.78 + rand() * 0.44);
    across.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(way).normalize();
    grow.copy(way).multiplyScalar(0.62).add(across.multiplyScalar(0.85));
    grow.y += 0.3 * (rand() - 0.35);
    grow.normalize();
    across.crossVectors(grow, way).normalize().applyAxisAngle(grow, (rand() - 0.5) * 1.5);
    back.crossVectors(across, grow);
    if (back.dot(way) < 0) back.negate();
    // It is a kite that is folded along its stem, and its tip hangs a little.
    foot.copy(from).addScaledVector(way, r * 0.68).addScaledVector(grow, -0.12 * size);
    const tone = 0.86 + rand() * 0.28;
    const [u, v] = [(i % 3) % 2 * 0.5, i % 3 === 2 ? 0.5 : 0];
    const tip = foot.clone().addScaledVector(grow, size);
    tip.y -= 0.09 * size;
    for (const turn of signs) {
      const wing = foot.clone().addScaledVector(grow, 0.45 * size).addScaledVector(across, turn * 0.47 * size).addScaledVector(back, -0.1 * size);
      put(foot, from, u + 0.25, v, (far ? 0.75 : 0.5) * tone);
      put(wing, from, u + 0.25 + turn * 0.25, v + 0.225, tone);
      put(tip, from, u + 0.25, v + 0.5, 1.14 * tone);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', at, 3], ['normal', normals, 3], ['uv', uvs, 2], ['color', tones, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  return g;
}

/** An old trunk, wide at the foot and twisted, that parts into branches. */
function trunkOf(sides: number): THREE.BufferGeometry {
  const trunk = new Sculpt();
  trunk.tube([v3(0, -0.6, 0), v3(0.1, 0.5, 0.05), v3(-0.14, 1.8, 0.12), v3(0.05, 3.1, -0.05)], (t, a) => lerp(1.15, 0.5, t ** 0.7) * (1 + 0.2 * Math.sin(a * 3 + t * 4) + 0.07 * Math.sin(a * 5 - t * 3)), sides);
  for (const [x, y, z] of [[2.3, 6.6, 0.9], [-2.0, 6.8, 1.0], [0.3, 6.4, -2.2], [3.2, 5.4, -1.2], [-3.0, 5.5, -0.8], [-0.3, 5.5, 2.8]] as const) {
    trunk.tube([v3(0.05, 2.7, 0), v3(x * 0.36, lerp(2.7, y, 0.5), z * 0.42), v3(x, y, z)], (t) => lerp(0.4, 0.1, t), Math.max(3, sides - 4));
  }
  const g = trunk.build();
  g.deleteAttribute('color');
  return applyBoxUV(g, 3);
}

/** Olive trees at these places in amos. `greens` has the colour of each. Those that are near enough throw a shadow. */
function oliveTrees(w: Workshop, trees: readonly THREE.Matrix4[], greens: readonly number[]): void {
  const { m } = w;
  flock(w, 'olive trees', trees, [
    { from: 0, parts: [[m.leaves, leafage(OLIVE, 400, 2, 0.72)], [m.bark, trunkOf(9)]] },
    { from: 22, parts: [[m.leaves, leafage(OLIVE, 135, 2.9, 0.76)], [m.bark, trunkOf(5)]] },
    { from: 62, parts: [[m.leaves, leafage(OLIVE, 63, 2.9, 0.94, true)], [m.bark, trunkOf(3)]] },
    { from: 115, parts: [[m.leaves, leafage(FAR_OLIVE, 24, 2.9, 0.98, true, [5, 0.75])]] },
  ], { shadow: null, traits: [{ name: 'color', size: 3, values: Float32Array.from(greens) }] });
  const inMap = ({ elements: e }: THREE.Matrix4): boolean => Math.max(Math.abs(e[12]!), Math.abs(e[14]!)) < 262;
  w.cast([leafage(FAR_OLIVE, 0, 0, 1.04, false, [5, 0.75])], trees.filter(inMap));
}

/** A tuft of grass of 1 amah: `blades` that lean outward and are dark at the foot. They show from both sides, and take the light as the ground does. */
function tuftOf(blades: number): THREE.BufferGeometry {
  const rand = seededRandom(blades + 40);
  const [at, tones]: [number[], number[]] = [[], []];
  for (let i = 0; i < blades; i++) {
    const a = ((i + rand() * 0.8) / blades) * TAU;
    const [c, s, lean, high, wide] = [Math.cos(a), Math.sin(a), 0.1 + rand() * 0.75, 0.45 + rand() * 0.55, 0.012 + 0.36 / blades];
    const [left, right, tip] = [[c * 0.14 - s * wide, 0, s * 0.14 + c * wide], [c * 0.14 + s * wide, 0, s * 0.14 - c * wide], [c * lean, high, s * lean]] as const;
    at.push(...left, ...right, ...tip, ...right, ...left, ...tip);
    for (const tone of [0.5, 0.5, 1.15, 0.5, 0.5, 1.15]) tones.push(tone, tone, tone);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values] of [['position', at], ['normal', at.map((_, i) => (i % 3 === 1 ? 1 : 0))], ['color', tones]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  return g;
}

interface Tint { r: number; g: number; b: number }

/**
 * Wild plants of dry land on level ground, as far as `reach` amos: grass in tufts, and a few thorn bushes. Of `count` places, those are planted
 * that `thick` chooses, which is from 0 to 1. `tint` gives the colour of the ground. From afar only that is left of them.
 */
function wildPlants(w: Workshop, reach: number, count: number, seed: number, thick: (x: number, z: number) => number, tint: (x: number, z: number, o: Tint) => void, heightAt?: (x: number, z: number) => number): void {
  if (count <= 0) return;
  const { m } = w;
  const rand = seededRandom(seed);
  const clump = tileNoise(seed + 5, 70);
  const [tufts, grass, bushes, leaves]: [THREE.Matrix4[], number[], THREE.Matrix4[], number[]] = [[], [], [], []];
  const o: Tint = { r: 1, g: 1, b: 1 };
  for (let n = 0; n < count; n++) {
    const [x, z] = [(rand() * 2 - 1) * reach, (rand() * 2 - 1) * reach];
    const [keep, kind, turn, size, tone] = [rand(), rand(), rand() * TAU, rand() ** 2, 0.75 + rand() * 0.4];
    if (keep > thick(x, z) * smoothstep(clump(x / 600 + 0.5, z / 600 + 0.5), 0.2, 0.62)) continue;
    const y = heightAt ? heightAt(x, z) : 0;
    if (kind > 0.94) {
      bushes.push(mx([x, y, z], [0, turn, 0], [0.7 + size * 0.9, 0.7 + size * 0.7, 0.7 + size * 0.9]));
      leaves.push(tone * 1.02, tone * 0.92, tone * 0.7);
      continue;
    }
    tint(x, z, o);
    const s = lerp(0.36, 1, size);
    tufts.push(mx([x, y, z], [0, turn, 0], [s, s, s]));
    grass.push(o.r * tone * 0.88, o.g * tone, o.b * tone * 0.7);
  }
  const color = (values: number[]): Trait[] => [{ name: 'color', size: 3, values: Float32Array.from(values) }];
  flock(w, 'grass', tufts, [{ from: 0, parts: [[m.grass, tuftOf(15)]] }, { from: 11, parts: [[m.grass, tuftOf(6)]] }, { from: 30, parts: [[m.grass, tuftOf(3)]] }, { from: 82, parts: [] }], { cluster: 12, shadow: null, traits: color(grass) });
  flock(w, 'thorn bushes', bushes, [{ from: 0, parts: [[m.leaves, leafage(THORNS, 44, 0.72, 0.8)]] }, { from: 22, parts: [[m.leaves, leafage(THORNS, 14, 0.85, 0.96, true)]] }, { from: 110, parts: [] }], { cluster: 20, shadow: null, traits: color(leaves) });
}

/** A point at the foot of a terrace wall, in metres: the ground there, the way uphill, how high the wall is, and how deep the terrace that it holds. */
interface Foot { at: THREE.Vector3; up: THREE.Vector3; high: number; deep: number }

/** Where walls of terraces stand on a slope: along the lines of equal height on the ground that `land` draws, `step` metres above each other. */
function contours(rise: (x: number, z: number) => number, rings: readonly number[], around: number, step: number): [Foot, Foot][] {
  const points = rings.map((r) => range(around).map((j) => {
    const [x, z] = [Math.cos((j / around) * TAU) * r, Math.sin((j / around) * TAU) * r];
    return v3(x, rise(x, z), z);
  }));
  const foot = (a: THREE.Vector3, b: THREE.Vector3, y: number): Foot => {
    const at = a.clone().lerp(b, (y - a.y) / (b.y - a.y));
    const up = v3(rise(at.x + 2, at.z) - rise(at.x - 2, at.z), 0, rise(at.x, at.z + 2) - rise(at.x, at.z - 2)).divideScalar(4);
    const steep = up.length();
    const high = clamp(steep * 8, 0.3, 2.3);
    return { at, up: steep > 1e-5 ? up.divideScalar(steep) : up.set(1, 0, 0), high, deep: Math.min(14, high / Math.max(steep, 0.01)) };
  };
  const found: [Foot, Foot][] = [];
  const cut = (...corners: THREE.Vector3[]): void => {
    const [low, , high] = corners.map(({ y }) => y).sort((p, q) => p - q);
    for (let level = Math.ceil((low! - step / 2) / step); (level + 0.5) * step < high!; level++) {
      const y = (level + 0.5) * step;
      const sides = corners.map((p, i) => [p, corners[(i + 1) % 3]!] as const).filter(([p, q]) => (p.y - y) * (q.y - y) < 0);
      if (sides.length === 2) found.push([foot(...sides[0]!, y), foot(...sides[1]!, y)]);
    }
  };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < around; j++) {
    const [a, b, c, e] = [points[i]![j]!, points[i + 1]![j]!, points[i]![(j + 1) % around]!, points[i + 1]![(j + 1) % around]!];
    cut(a, b, c);
    cut(c, b, e);
  }
  return found;
}

/**
 * Actual archaeological Tel Shiloh (Khirbet Seilun, 32.0558° N, 35.2896° E) in metres.
 * The sanctuary stands on the leveled oval summit plateau (flat at y = 0 across the entire Mishkan courtyard,
 * Eli's seat, watch posts, and Chanah story cameras). Around the plateau the mound drops steeply 18–26 m into
 * Wadi Seilun (east), the broad vineyard-filled Shiloh Valley (south, Shoftim 21:19–21), and the western slope /
 * Beis-El–Shechem highway (west), while a narrow low saddle (-3 to -6 m) links the tell northward to the higher
 * Samarian ridge of Efrayim / Levonah. Excavated perimeter features (MB IIIB / Iron I cyclopean wall & glacis,
 * southern stepped gateway, and Area C pillared storage rooms with collared-rim pithoi) are tagged `shiloh_tel_archaeology`.
 */
const SHILOH_TELL_CX = -30;
const SHILOH_TELL_CZ = 0;
const shilohTellU = (x: number, z: number): number => {
  const dx = (x - SHILOH_TELL_CX) / 78;
  const dz = (z - SHILOH_TELL_CZ) / 56;
  // Authentic pear taper toward the south (Shiloh Valley) and fuller northern platform.
  const pear = 1 + 0.08 * smoothstep(z, 0, 56) - 0.04 * smoothstep(-z, 0, 56);
  return ((dx * pear) ** 4 + dz ** 4) ** 0.25;
};
// Surrounding Samarian ridges placed outside Wadi Seilun (E), Shiloh Valley (S),
// western highway trough (W), and north of the connecting Levonah saddle (N).
const SHILOH_HILLS = [
  // East ridges across Wadi Seilun (x > +420 m, +45..+85 m)
  [490, 20, 62, 185], [520, -260, 74, 195], [510, 290, 56, 185], [760, -80, 92, 230], [770, 250, 88, 220],
  // South ridges: Binyamin / Beis-El hills beyond Emek Shiloh (z > +460 m, +45..+90 m)
  [-20, 540, 68, 195], [250, 560, 64, 190], [-290, 520, 78, 195], [80, 800, 96, 230], [-280, 820, 108, 230],
  // West ridges beyond Beis-El–Shechem highway (x < -420 m, +50..+110 m)
  [-485, 20, 72, 190], [-475, -280, 96, 200], [-470, 310, 84, 195], [-740, -100, 118, 230], [-750, 220, 104, 220],
  // North ridges: Efrayim / Levonah ridge connected via the narrow northern saddle (z < -340 m, +55..+115 m)
  [-30, -400, 78, 185], [-260, -410, 96, 200], [230, -390, 72, 190], [-140, -680, 122, 235], [210, -690, 110, 225],
] as const;
let shilohCragsFn: ((x: number, z: number) => number) | null = null;

/**
 * Pure ground-height query (in metres) for the Tel Shiloh (Khirbet Seilun) mound and
 * surrounding Samarian hills, shared by `hillsOfEfrayim` and `sightlinesOverlay.ts`.
 */
export function shilohElevationAt(x: number, z: number): number {
  const u = shilohTellU(x, z);
  if (u <= 1) return 0;
  const crags = (shilohCragsFn ??= ridges(95, 210, 3));
  const edge = smoothstep(u, 1.0, 1.95);
  // Winding Wadi Seilun valley to the east (+X).
  const wadiCenterX = 205 + 26 * Math.sin(z / 135) + 12 * Math.cos(z / 68);
  const eastWadi = Math.exp(-(((x - wadiCenterX) / 92) ** 2)) * smoothstep(x, 60, 160);
  // Broad fertile Shiloh Valley to the south & southeast (+Z).
  const southValley = Math.exp(-(((z - 245) / 115) ** 2)) * smoothstep(z, 65, 155) * smoothstep(x, -340, -140) * (1 - smoothstep(x, 320, 520));
  // Narrow connecting saddle northward (-Z) to the Levonah / Efrayim ridge.
  const northSaddle = Math.exp(-(((x + 28) / 74) ** 2)) * smoothstep(-z, 35, 110) * (1 - smoothstep(-z, 225, 345));
  const dirEast = smoothstep(x - SHILOH_TELL_CX, 20, 120);
  const dirSouth = smoothstep(z, 10, 100);
  const baseDrop = lerp(lerp(18, 25, dirEast), 23, dirSouth);
  const skirtDrop = -baseDrop * (1 - 0.78 * northSaddle) * edge;
  const valleyCarve = -6.0 * eastWadi - 5.0 * southValley;
  const ridgeMask = smoothstep(u, 2.0, 3.8);
  const sum = SHILOH_HILLS.reduce((all, [hx, hz, tall, wide]) => all + tall * Math.exp((-1.5 * ((x - hx) ** 2 + (z - hz) ** 2)) / wide ** 2), 0);
  const crag = (11 * crags(x, z) - 2.5) * smoothstep(u, 1.4, 2.6) * (1 - 0.65 * northSaddle);
  const r = Math.hypot(x, z);
  return skirtDrop + valleyCarve + sum * ridgeMask + crag - 150 * smoothstep(r, 860, 1200);
}

function hillsOfEfrayim(w: Workshop): void {
  const { m } = w;
  const floor = 0.04 * AMAH;
  // Center and superellipse semi-axes keeping x ∈ [-95, +35] m, z ∈ [-50, +50] m strictly level at y = 0.
  const TELL_CX = SHILOH_TELL_CX;
  const TELL_CZ = SHILOH_TELL_CZ;
  const tellU = shilohTellU;
  const tellPoint = (angle: number, targetU: number): [number, number] => {
    let lo = 10, hi = 180;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    for (let i = 0; i < 18; i++) {
      const midR = (lo + hi) * 0.5;
      if (tellU(TELL_CX + ca * midR, TELL_CZ + sa * midR) < targetU) lo = midR;
      else hi = midR;
    }
    const r = (lo + hi) * 0.5;
    return [TELL_CX + ca * r, TELL_CZ + sa * r];
  };
  const rise = shilohElevationAt;
  const [field, tuft, worn] = [tileNoise(92, 34), tileNoise(93, 90), tileNoise(94, 23)];
  const kindOf = (u: number, v: number): number => field(u + 0.004 * tuft(v, u), v + 0.004 * tuft(u, v));
  /** Grass, corn and stubble, ploughed red earth, and bare places where the chalk shows. */
  const sown = (x: number, z: number, o: Tint): void => {
    const [u, v] = [x / 1300 + 0.5, z / 1300 + 0.5];
    const kind = kindOf(u, v);
    const green = smoothstep(kind + 0.1 * (tuft(v * 1.3, u * 1.3) - 0.5), 0.24, 0.52);
    const red = 0.55 * smoothstep(kind, 0.26, 0.12);
    const pale = smoothstep(worn(v, u), 0.62, 0.85) * 0.7;
    const tone = 0.9 + 0.24 * tuft(u * 1.7, v * 1.7);
    const [r, g, b] = [lerp(lerp(0.9, 0.36, green), 0.95, red), lerp(lerp(0.9, 0.62, green), 0.68, red), lerp(lerp(0.54, 0.2, green), 0.46, red)];
    o.r = tone * lerp(r, 1.15, pale);
    o.g = tone * lerp(g, 1.15, pale);
    o.b = tone * lerp(b, 1.1, pale);
  };
  const GATE_X = -22;
  const GATE_HALF = 4.2;
  /** Paths: south down the stepped gateway to Shiloh Valley, west past Area C & town to the highway, east to Wadi Seilun, north along the saddle. */
  const ways = [
    [[-16, 0], [-22, 18], [-22, 58], [-22, 142], [-6, 215]],
    [[-66, 0], [-108, 10], [-134, 16], [-185, 28], [-255, 36]],
    [[-16, 0], [18, 4], [58, 12], [115, 28]],
    [[-26, -12], [-28, -62], [-28, -145], [-24, -220]],
  ] as const;
  const trodden = (x: number, z: number): number => {
    let least = Infinity;
    for (const way of ways) for (let i = 1; i < way.length; i++) {
      const [[ax, az], [bx, bz]] = [way[i - 1]!, way[i]!];
      const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      least = Math.min(least, Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t)));
    }
    const court = Math.hypot(Math.max(0, Math.abs(x + 42.7) - 25), Math.max(0, Math.abs(z) - 13));
    return Math.max(1 - smoothstep(least, 1.6, 5), 1 - smoothstep(court, 3, 13));
  };
  const rings = [0, 20, ...range(25).map((i) => 28 + 4 * i), 130, 137, 145, 154, 164, 175, 187, 200, 214, 229, 245, 262, 280, 300, 322, 346, 372, 400, 430, 462, 498, 540, 590, 650, 720, 800, 880, 960, 1060, 1200];
  const around = 192;
  land(w, 'hills of Efrayim', m.soil, rings, around, (x, z, r, o) => {
    o.y = floor + rise(x, z);
    sown(x, z, o);
    const way = r < 270 ? trodden(x, z) : 0;
    o.r = lerp(o.r, 1.05, way);
    o.g = lerp(o.g, 0.96, way);
    o.b = lerp(o.b, 0.8, way);
    // Subtle paler limestone exposure along Wadi Seilun bed.
    const wadiX = 205 + 26 * Math.sin(z / 135) + 12 * Math.cos(z / 68);
    const wadiBed = Math.exp(-(((x - wadiX) / 22) ** 2)) * smoothstep(z, -240, -140) * (1 - smoothstep(z, 260, 380));
    o.r = lerp(o.r, 0.98, wadiBed * 0.45);
    o.g = lerp(o.g, 0.92, wadiBed * 0.45);
    o.b = lerp(o.b, 0.78, wadiBed * 0.45);
    // Far hills are paler and bluer.
    const haze = 0.5 * smoothstep(r, 420, 950);
    o.r = lerp(o.r, 0.6, haze);
    o.g = lerp(o.g, 0.72, haze);
    o.b = lerp(o.b, 0.82, haze);
  });

  // --- The terraces ------------------------------------------------------------------------------
  const tile = (m.soil.userData.tileMeters as readonly [number, number])[0];
  const stone = (m.drystone.userData.tileMeters as readonly [number, number])[0];
  const rand = seededRandom(369);
  const fallow = tileNoise(97, 29);
  const inGatewayRoad = (x: number, z: number): boolean => Math.abs(x - GATE_X) < 8.5 && z > 46 && z < 152;
  const inAreaC = (x: number, z: number): boolean => x > -158 && x < -118 && z > -10 && z < 44;
  const onWallBand = (x: number, z: number): boolean => { const u = tellU(x, z); return u > 0.99 && u < 1.13; };
  const inTown = ({ x, z }: THREE.Vector3): boolean => x < -148 && x > -268 && z > -68 && z < 118;
  const inVineyard = ({ x, z }: THREE.Vector3): boolean => z > 112 && z < 325 && x > -175 && x < 210;
  const feet = contours(rise, rings.filter((r) => r <= 590), around, 6.8)
    .filter(([{ at }]) => !onWallBand(at.x, at.z) && !inGatewayRoad(at.x, at.z) && !inAreaC(at.x, at.z) && (inTown(at) || inVineyard(at) || fallow(at.x / 1300 + 0.5 + 0.04 * tuft(at.z / 700 + 0.5, at.x / 700 + 0.5), at.z / 1300 + 0.5) > 0.42));
  // Count shared segment endpoints so any terrace band that ends on an open hillside tapers smoothly into the slope instead of cutting off vertically.
  const footKey = (p: THREE.Vector3): string => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`;
  const endCounts = new Map<string, number>();
  for (const [a, b] of feet) {
    const ka = footKey(a.at), kb = footKey(b.at);
    endCounts.set(ka, (endCounts.get(ka) ?? 0) + 1);
    endCounts.set(kb, (endCounts.get(kb) ?? 0) + 1);
  }
  const [walls, beds] = [new Sculpt(), new Sculpt()];
  for (const pair of feet) {
    const [{ up }] = pair;
    const alongX = Math.abs(up.z) > Math.abs(up.x);
    const taperedHigh = (j: number): number => (endCounts.get(footKey(pair[j]!.at)) ?? 0) < 2 ? 0 : pair[j]!.high;
    walls.grid(1, 1, (i, j, o) => {
      const { at, up: to } = pair[j]!;
      const h = taperedHigh(j);
      // It leans back into the slope, and its foot is in the ground.
      const back = i * 0.14 * h;
      o.x = at.x + to.x * back;
      o.z = at.z + to.z * back;
      o.y = floor + at.y + (i ? (h > 0 ? h + 0.1 : -0.15) : -0.5);
      o.u = (alongX ? o.x : o.z) / stone;
      o.v = (i * (h + 0.6)) / stone;
    }, { outward: up.clone().negate(), normal: (_i, j, out) => out.copy(pair[j]!.up).negate().setY(0.16).normalize() });
    beds.grid(1, 1, (i, j, o) => {
      const { at, up: to, deep } = pair[j]!;
      const h = taperedHigh(j);
      const back = i ? deep : 0.14 * h;
      o.x = at.x + to.x * back;
      o.z = at.z + to.z * back;
      o.y = floor + (i ? Math.min(at.y + h, rise(o.x, o.z) + 0.25) : at.y + (h > 0 ? h : -0.15));
      o.u = o.x / tile;
      o.v = -o.z / tile;
      sown(o.x, o.z, o);
    }, { outward: v3(0, 1, 0), normal: (_i, _j, out) => out.set(0, 1, 0) });
  }
  const show = (name: string, mat: THREE.Material, sculpt: Sculpt, sourceId?: string): void => {
    const geometry = sculpt.build();
    if (mat !== m.soil) geometry.deleteAttribute('color');
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    if (sourceId) tagSource(mesh, sourceId);
    w.group.add(mesh);
  };
  show('terrace walls', m.drystone, walls);
  show('terraces', m.soil, beds);

  // --- Excavated archaeological features of Tel Shiloh (merged, zero extra PointLights) -----------
  const townJudean = w.noPointLights(m.judean);
  const townDrystone = w.noPointLights(m.drystone);
  const townFieldstone = w.noPointLights(m.fieldstone);
  const townBark = w.noPointLights(m.bark);
  const townDark = w.noPointLights(m.dark);
  const townClay = w.noPointLights(m.clay);
  const heightAmos = (xAmos: number, zAmos: number): number => (floor + rise(xAmos * AMAH, zAmos * AMAH)) / AMAH;

  w.about('shiloh_tel_archaeology', () => {
    // 1. Massive MB IIIB / Iron I cyclopean perimeter retaining wall & sloping glacis ringing the tell rim.
    // Crest stays ~1.2 m above the plateau so sightlines back to Shiloh ("b'chol haro'eh", Zevachim 14:6) remain clear,
    // while the battered outer face drops ~6.5–7.5 m into the slope and glacis apron (Danish / Finkelstein excavations).
    const cyclopean = new Sculpt();
    const glacis = new Sculpt();
    const segs = 144;
    const isGateGap = (x: number, z: number): boolean => z > 0 && Math.abs(x - GATE_X) < GATE_HALF;
    const ringPts = range(segs + 1).map((i) => {
      const a = (i / segs) * TAU;
      const [ix, iz] = tellPoint(a, 1.03);
      const [ox, oz] = tellPoint(a, 1.075);
      const [bx, bz] = tellPoint(a, 1.115);
      const [tx, tz] = tellPoint(a, 1.21);
      const out = v3(ox - ix, 0, oz - iz).normalize();
      return { ix, iz, ox, oz, bx, bz, tx, tz, out, gap: isGateGap((ix + ox) * 0.5, (iz + oz) * 0.5) };
    });
    for (let i = 0; i < segs; i++) {
      const a = ringPts[i]!;
      const b = ringPts[i + 1]!;
      if (a.gap && b.gap) continue;
      const pair = [a, b] as const;
      const spanLen = Math.hypot(b.ox - a.ox, b.oz - a.oz);
      const u0 = (i * 2.8) / stone;
      const u1 = u0 + spanLen / stone;
      const topA = floor + rise(a.ix, a.iz) + 1.25;
      const topB = floor + rise(b.ix, b.iz) + 1.25;
      const tops = [topA, topB] as const;
      // Outer battered cyclopean face
      cyclopean.grid(1, 1, (row, col, o) => {
        const p = pair[col]!;
        o.x = row ? p.ox : p.bx;
        o.z = row ? p.oz : p.bz;
        o.y = row ? tops[col]! : floor + rise(p.bx, p.bz) - 5.2;
        o.u = col ? u1 : u0;
        o.v = row ? 6.4 / stone : 0;
      }, { outward: a.out.clone(), normal: (_r, c, out) => out.copy(pair[c]!.out).setY(0.28).normalize() });
      // Inner retaining face
      cyclopean.grid(1, 1, (row, col, o) => {
        const p = pair[col]!;
        o.x = p.ix;
        o.z = p.iz;
        o.y = row ? tops[col]! : floor + rise(p.ix, p.iz) - 2.0;
        o.u = col ? u1 : u0;
        o.v = row ? 3.2 / stone : 0;
      }, { outward: a.out.clone().negate(), normal: (_r, c, out) => out.copy(pair[c]!.out).negate().normalize() });
      // Wall-walk top crest
      cyclopean.grid(1, 1, (row, col, o) => {
        const p = pair[col]!;
        o.x = row ? p.ox : p.ix;
        o.z = row ? p.oz : p.iz;
        o.y = tops[col]!;
        o.u = col ? u1 : u0;
        o.v = (row ? 3.2 : 0) / stone;
      }, { outward: v3(0, 1, 0), normal: (_r, _c, out) => out.set(0, 1, 0) });
      // Sloping fieldstone glacis apron at foot of wall
      glacis.grid(1, 1, (row, col, o) => {
        const p = pair[col]!;
        o.x = row ? p.bx : p.tx;
        o.z = row ? p.bz : p.tz;
        o.y = row ? floor + rise(p.ox, p.oz) - 1.2 : floor + rise(p.tx, p.tz) - 2.2;
        o.u = col ? u1 : u0;
        o.v = row ? 5.5 / stone : 0;
      }, { outward: v3(a.out.x, 0.6, a.out.z), normal: (_r, c, out) => out.set(pair[c]!.out.x * 0.6, 0.8, pair[c]!.out.z * 0.6).normalize() });
    }
    show('tel-shiloh-cyclopean-wall', townDrystone, cyclopean, 'shiloh_tel_archaeology');
    show('tel-shiloh-glacis', townFieldstone, glacis, 'shiloh_tel_archaeology');

    // 2. Southern Gateway bastion piers & stepped approach road descending to the Shiloh Valley vineyards.
    const [, gateRimZ] = tellPoint(Math.PI / 2, 1.045);
    const gateZStart = Math.min(gateRimZ - 2.5, 55);
    for (const s of signs) {
      const px = GATE_X + s * (GATE_HALF + 2.3);
      const footM = Math.min(rise(px - 2.3, gateZStart + 5), rise(px + 2.3, gateZStart + 5)) - 3.5;
      const topM = rise(px, gateZStart) + 2.55;
      w.kit.slab(
        townDrystone,
        (px - 2.3) / AMAH, (px + 2.3) / AMAH,
        (floor + footM) / AMAH, (floor + topM) / AMAH,
        (gateZStart - 2.6) / AMAH, (gateZStart + 3.4) / AMAH,
      );
      w.kit.slab(
        townJudean,
        (px - 2.45) / AMAH, (px + 2.45) / AMAH,
        (floor + topM) / AMAH, (floor + topM + 0.35) / AMAH,
        (gateZStart - 2.75) / AMAH, (gateZStart + 3.55) / AMAH,
      );
    }
    // Broad stepped stone road with stepped cheek walls matching the descending tread slope.
    const roadZEnd = 142;
    const treadRun = 3.0;
    const roadHalfW = 3.2;
    const treadCount = Math.ceil((roadZEnd - gateZStart) / treadRun);
    for (let i = 0; i < treadCount; i++) {
      const z0 = gateZStart + i * treadRun;
      const z1 = Math.min(roadZEnd, z0 + treadRun + 0.15);
      const sy = rise(GATE_X, (z0 + z1) * 0.5);
      const base = Math.min(sy, rise(GATE_X - roadHalfW - 0.8, z1), rise(GATE_X + roadHalfW + 0.8, z1)) - 1.6;
      w.kit.slab(
        townFieldstone,
        (GATE_X - roadHalfW) / AMAH, (GATE_X + roadHalfW) / AMAH,
        (floor + base) / AMAH, (floor + sy + 0.18) / AMAH,
        z0 / AMAH, z1 / AMAH,
      );
      for (const s of signs) {
        const cx0 = GATE_X + s * roadHalfW;
        const cx1 = cx0 + s * 0.7;
        w.kit.slab(
          townDrystone,
          Math.min(cx0, cx1) / AMAH, Math.max(cx0, cx1) / AMAH,
          (floor + base) / AMAH, (floor + sy + 1.05) / AMAH,
          z0 / AMAH, z1 / AMAH,
        );
      }
    }

    // 3. Area C Iron I pillared storage rooms (Finkelstein Buildings 335 / 312) with collared-rim pithoi.
    const pithosProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.02),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.32, 0.58),
      new THREE.Vector2(0.30, 0.90),
      new THREE.Vector2(0.17, 1.08),
      new THREE.Vector2(0.145, 1.15),
      new THREE.Vector2(0.185, 1.19), // collared rim ridge
      new THREE.Vector2(0.14, 1.24),
      new THREE.Vector2(0.155, 1.34),
      new THREE.Vector2(0.185, 1.38),
      new THREE.Vector2(0.16, 1.39),
      new THREE.Vector2(0.125, 1.30),
    ];
    const pithosGeo = new THREE.LatheGeometry(pithosProfile, 12);
    const buildStorehouse = (cx: number, cz: number, lenX: number, widZ: number, pillars: number, openWest: boolean): void => {
      const x0 = cx - lenX / 2, x1 = cx + lenX / 2;
      const z0 = cz - widZ / 2, z1 = cz + widZ / 2;
      const samples = [
        rise(x0, z0), rise(x1, z0), rise(x0, z1), rise(x1, z1),
        rise(cx, z0), rise(cx, z1), rise(x0, cz), rise(x1, cz), rise(cx, cz),
      ];
      const padY = Math.max(...samples) + 0.08;
      const minY = Math.min(...samples) - 3.2;
      const wt = 0.85;
      const wallHi = 2.8;
      const frontHi = 1.45;
      // Grounded fieldstone terrace podium
      w.kit.slab(townFieldstone, x0 / AMAH, x1 / AMAH, (floor + minY) / AMAH, (floor + padY + 0.12) / AMAH, z0 / AMAH, z1 / AMAH);
      // Outer walls (rear/side taller, front left lower so orbiting visitors see the pillared aisles & jars inside)
      w.kit.slab(townDrystone, (x1 - wt) / AMAH, x1 / AMAH, (floor + padY) / AMAH, (floor + padY + wallHi) / AMAH, z0 / AMAH, z1 / AMAH);
      w.kit.slab(townDrystone, x0 / AMAH, (x0 + wt) / AMAH, (floor + padY) / AMAH, (floor + padY + (openWest ? frontHi : wallHi)) / AMAH, z0 / AMAH, (cz - 1.3) / AMAH);
      w.kit.slab(townDrystone, x0 / AMAH, (x0 + wt) / AMAH, (floor + padY) / AMAH, (floor + padY + (openWest ? frontHi : wallHi)) / AMAH, (cz + 1.3) / AMAH, z1 / AMAH);
      w.kit.slab(townDrystone, x0 / AMAH, x1 / AMAH, (floor + padY) / AMAH, (floor + padY + wallHi * 0.88) / AMAH, z0 / AMAH, (z0 + wt) / AMAH);
      w.kit.slab(townDrystone, x0 / AMAH, x1 / AMAH, (floor + padY) / AMAH, (floor + padY + (openWest ? wallHi * 0.8 : frontHi)) / AMAH, (z1 - wt) / AMAH, z1 / AMAH);
      // Dressed stone doorway threshold
      w.kit.slab(townJudean, (x0 - 0.15) / AMAH, (x0 + wt + 0.25) / AMAH, (floor + padY + 0.08) / AMAH, (floor + padY + 0.28) / AMAH, (cz - 1.35) / AMAH, (cz + 1.35) / AMAH);
      // Two parallel rows of Iron I monolith stone pillars dividing the hall into 3 aisles
      for (const s of signs) {
        const pz = cz + s * (widZ * 0.2);
        for (let i = 0; i < pillars; i++) {
          const px = x0 + wt + 1.4 + (i * (lenX - 2 * wt - 2.8)) / Math.max(1, pillars - 1);
          w.kit.slab(townJudean, (px - 0.28) / AMAH, (px + 0.28) / AMAH, (floor + padY + 0.1) / AMAH, (floor + padY + 2.45) / AMAH, (pz - 0.26) / AMAH, (pz + 0.26) / AMAH);
        }
        // Timber lintel remnant spanning pillars
        w.kit.slab(townBark, (x0 + wt + 1.1) / AMAH, (x1 - wt - 0.4) / AMAH, (floor + padY + 2.45) / AMAH, (floor + padY + 2.72) / AMAH, (pz - 0.22) / AMAH, (pz + 0.22) / AMAH);
        // Rows of collared-rim pithoi storage jars in the two side aisles
        const jarCount = pillars + 1;
        for (let j = 0; j < jarCount; j++) {
          const jx = x0 + wt + 1.2 + (j * (lenX - 2 * wt - 2.4)) / Math.max(1, jarCount - 1);
          const jz = cz + s * (widZ * 0.35);
          const scale = 0.88 + (j % 3) * 0.08;
          const g = pithosGeo.clone()
            .scale(scale / AMAH, scale / AMAH, scale / AMAH)
            .translate(jx / AMAH, (floor + padY + 0.12) / AMAH, jz / AMAH);
          w.kit.add(townClay, g, false);
        }
      }
      // Cluster of extra jars along the rear wall
      for (const jz of [cz - 0.85, cz, cz + 0.85]) {
        const g = pithosGeo.clone()
          .scale(0.95 / AMAH, 0.98 / AMAH, 0.95 / AMAH)
          .translate((x1 - wt - 0.65) / AMAH, (floor + padY + 0.12) / AMAH, jz / AMAH);
        w.kit.add(townClay, g, false);
      }
    };
    buildStorehouse(-133, 6, 15, 11, 4, true);
    buildStorehouse(-136, 26, 16, 10, 4, true);
    buildStorehouse(-150, 17, 11, 9, 3, true);
    pithosGeo.dispose();

    // 4. Area D stone-lined grain silos (7 cylindrical pits incl. Silo 1462) on the NE flank.
    const siloOuter = new THREE.CylinderGeometry(1.45, 1.32, 1.85, 14, 1, false);
    const siloRim = new THREE.TorusGeometry(1.38, 0.22, 6, 14);
    siloRim.rotateX(Math.PI / 2);
    const siloCoords = [
      [26, -34], [32, -31], [37, -36], [29, -40], [41, -28], [34, -44], [44, -37],
    ] as const;
    for (const [sx, sz] of siloCoords) {
      const sy = rise(sx, sz);
      const sg = siloOuter.clone().scale(1 / AMAH, 1 / AMAH, 1 / AMAH).translate(sx / AMAH, (floor + sy - 0.55) / AMAH, sz / AMAH);
      const rg = siloRim.clone().scale(1 / AMAH, 1 / AMAH, 1 / AMAH).translate(sx / AMAH, (floor + sy + 0.35) / AMAH, sz / AMAH);
      w.kit.add(townDrystone, sg, false);
      w.kit.add(townFieldstone, rg, false);
      const fill = new THREE.CylinderGeometry(1.16, 1.16, 0.2, 12)
        .scale(1 / AMAH, 1 / AMAH, 1 / AMAH)
        .translate(sx / AMAH, (floor + sy + 0.08) / AMAH, sz / AMAH);
      w.kit.add(townDark, fill, false);
    }
    siloOuter.dispose();
    siloRim.dispose();

    // 5. Three rock-cut winepresses (gittos) on the southern vineyard slope & Ein Seilun spring basin (NE).
    for (const [wx, wz] of [[-54, 72], [-42, 78], [-6, 74]] as const) {
      const wy = rise(wx, wz);
      w.kit.slab(townJudean, (wx - 2.2) / AMAH, (wx + 2.2) / AMAH, (floor + wy - 0.8) / AMAH, (floor + wy + 0.32) / AMAH, (wz - 1.8) / AMAH, (wz + 1.8) / AMAH);
      w.kit.slab(townDark, (wx - 1.6) / AMAH, (wx + 0.4) / AMAH, (floor + wy + 0.25) / AMAH, (floor + wy + 0.35) / AMAH, (wz - 1.3) / AMAH, (wz + 1.3) / AMAH);
      w.kit.slab(townDark, (wx + 0.8) / AMAH, (wx + 1.8) / AMAH, (floor + wy + 0.20) / AMAH, (floor + wy + 0.35) / AMAH, (wz - 0.6) / AMAH, (wz + 0.6) / AMAH);
    }
    // Ein Seilun spring stone basin northeast of the tell
    {
      const ex = 112, ez = -82;
      const ey = rise(ex, ez);
      w.kit.slab(townFieldstone, (ex - 4.2) / AMAH, (ex + 4.2) / AMAH, (floor + ey - 2.2) / AMAH, (floor + ey + 0.75) / AMAH, (ez - 3.6) / AMAH, (ez + 3.6) / AMAH);
      const springWater = new THREE.BoxGeometry(6.8 / AMAH, 0.2 / AMAH, 5.6 / AMAH)
        .translate(ex / AMAH, (floor + ey + 0.58) / AMAH, ez / AMAH);
      w.kit.add(w.noPointLights(m.kachal), springWater, false);
    }
    // Western Derech HaAvos ridge track stone edging markers
    for (const [dx, dz] of [[-178, 22], [-194, 24], [-212, 27], [-232, 30], [-248, 33]] as const) {
      const dy = rise(dx, dz);
      w.kit.slab(townFieldstone, (dx - 3.8) / AMAH, (dx + 3.8) / AMAH, (floor + dy - 0.4) / AMAH, (floor + dy + 0.16) / AMAH, (dz - 2.4) / AMAH, (dz + 2.4) / AMAH);
    }
  });

  // 6. Northern Plateau flat cleared terrace (~122 × 23.5 m, no unproven post-holes) & Area H1 low northern stubs.
  w.about('shiloh_northern_plateau_area_h1', () => {
    const px0 = -91, px1 = 31, pz0 = -64, pz1 = -40.5;
    const pMin = Math.min(rise(px0, pz0), rise(px1, pz0), rise(px0, pz1), rise(px1, pz1)) - 2.4;
    w.kit.slab(townFieldstone, px0 / AMAH, px1 / AMAH, (floor + pMin) / AMAH, (floor - 0.35) / AMAH, pz0 / AMAH, pz1 / AMAH);
    // Low northern gate bastion & Area H1 stone wall stubs (intentionally low, zero speculative superstructure)
    for (const s of signs) {
      const bx = -28 + s * 6.5;
      const by = rise(bx, -64);
      w.kit.slab(townDrystone, (bx - 2.6) / AMAH, (bx + 2.6) / AMAH, (floor + by - 2.8) / AMAH, (floor + by + 1.35) / AMAH, -67 / AMAH, -61.5 / AMAH);
    }
    w.kit.slab(townDrystone, -72 / AMAH, -48 / AMAH, (floor - 2.6) / AMAH, (floor + 0.55) / AMAH, -62.5 / AMAH, -60.6 / AMAH);
    w.kit.slab(townDrystone, -12 / AMAH, 16 / AMAH, (floor - 2.6) / AMAH, (floor + 0.55) / AMAH, -62.5 / AMAH, -60.6 / AMAH);
  });

  // --- What grows and stands there ---------------------------------------------------------------
  const [trees, greens]: [THREE.Matrix4[], number[]] = [[], []];
  const inAmos = ({ x, y, z }: THREE.Vector3): V3 => [x / AMAH, (floor + y) / AMAH, z / AMAH];
  const plant = (p: THREE.Vector3, size: number): void => {
    trees.push(mx(inAmos(p), [0, rand() * TAU, 0], [size, size * (0.85 + rand() * 0.3), size]));
    const tone = 0.78 + rand() * 0.44;
    greens.push(tone * (0.92 + rand() * 0.2), tone, tone * (0.8 + rand() * 0.25));
  };
  /** A place on a terrace: `t` of the way along a piece of its wall, and `d` of the way back to the slope. */
  const onBed = ([a, b]: readonly [Foot, Foot], t: number, d: number): THREE.Vector3 => {
    const p = a.at.clone().lerp(b.at, t).addScaledVector(a.up.clone().lerp(b.up, t), lerp(a.deep, b.deep, t) * d);
    return p.setY(lerp(a.at.y + a.high, b.at.y + b.high, t));
  };
  // Olive groves on the summit margins & gentle flanks (clear of court, wall band, Area C, and gateway road).
  const grove = (x0: number, x1: number, z0: number, z1: number, gap: number, share: number): void => {
    for (let x = x0; x <= x1; x += gap) for (let z = z0; z <= z1; z += gap) {
      if (rand() >= share) continue;
      const gx = x + (rand() - 0.5) * 4;
      const gz = z + (rand() - 0.5) * 4;
      if (onWallBand(gx, gz) || inGatewayRoad(gx, gz) || inAreaC(gx, gz)) continue;
      plant(v3(gx, rise(gx, gz), gz), 0.8 + rand() * 0.5);
    }
  };
  grove(-94, 24, -46, -24, 9.5, 0.55);
  grove(-96, -78, -20, 14, 10, 0.55);
  grove(-94, -70, 28, 46, 10, 0.6);
  grove(-60, -34, 28, 46, 11, 0.4);
  grove(-10, 32, -26, 22, 16, 0.35);
  const spread = (list: readonly [Foot, Foot][], each: number, put: (pair: [Foot, Foot], t: number) => void): void => {
    for (const pair of list) {
      const n = pair[0].at.distanceTo(pair[1].at) / each;
      for (let i = 0; i < Math.floor(n + rand()); i++) put(pair, (i + rand()) / Math.max(1, n));
    }
  };
  spread(feet.filter(([{ at }]) => !inTown(at) && !inVineyard(at) && !onWallBand(at.x, at.z) && !inAreaC(at.x, at.z) && !inGatewayRoad(at.x, at.z)), 36, (pair, t) => plant(onBed(pair, Math.min(1, t), 0.5), 0.8 + rand() * 0.6));

  // Vineyards of Shoftim 21:19–21 in the fertile Shiloh Valley (South & SE) and terraced lower slopes.
  const vines: THREE.Matrix4[] = [];
  const vine = (p: THREE.Vector3, yaw: number): void => {
    if (rand() > 0.08) vines.push(mx(inAmos(p), [0, yaw, 0], [0.8 + rand() * 0.4, 0.8 + rand() * 0.5, 0.9 + rand() * 0.3]));
  };
  for (const pair of feet) {
    const [{ at, up, deep }, other] = pair;
    if (!inVineyard(at)) continue;
    const n = Math.max(1, Math.round(at.distanceTo(other.at) / 3.2));
    for (const d of deep > 6 ? [0.28, 0.64] : [0.42]) for (const i of range(n)) vine(onBed(pair, (i + 0.5) / n, d), Math.atan2(-up.z, up.x));
  }
  for (let z = 148; z < 292; z += 9) {
    for (let x = -128; x < 168; x += 5.8) {
      if (Math.abs(x + 12) < 5.5 || Math.abs(z - 216) < 6.5) continue;
      if (Math.hypot(x - 10, z - 210) < 14) continue;
      vine(v3(x, rise(x, z), z), Math.PI / 2);
    }
  }
  const vineGreen = Float32Array.from({ length: vines.length * 3 }, (_, i) => [0.78, 1, 0.5][i % 3]! * (0.8 + 0.3 * rand()));
  flock(w, 'vineyards of Shiloh', vines, [
    { from: 0, parts: [[m.leaves, leafage(VINE, 110, 0.95, 0.76, false, [1, 0.14])]] }, { from: 22, parts: [[m.leaves, leafage(VINE, 42, 1.2, 0.92, true)]] },
    { from: 60, parts: [[m.leaves, leafage(FAR_VINE, 6, 1.5, 1, true)]] },
  ], { cluster: 24, shadow: null, traits: [{ name: 'color', size: 3, values: vineGreen }] });

  // Low field-stone walls around summit plots and Shiloh Valley vineyard borders, grounded via rise(x, z).
  const fence = new Sculpt();
  for (const [a, b] of [
    [[-8, 22], [28, 22]], [[28, 22], [28, 44]], [[28, 44], [-8, 44]], [[-8, 44], [-8, 22]],
    [[-92, -22], [18, -22]], [[-36, -22], [-34, -46]], [[-74, -22], [-74, 16]],
    [[-122, 152], [-22, 152]], [[0, 152], [148, 152]], [[-122, 286], [148, 286]],
  ] as const) {
    const [length, wide] = [Math.hypot(b[0] - a[0], b[1] - a[1]), 0.34];
    const n = Math.ceil(length / 2.4);
    const [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    fence.grid(3, n, (i, j, o) => {
      const t = j / n;
      const side = [-1, -0.72, 0.72, 1][i]! * wide + 0.35 * Math.sin(t * 7 + length);
      o.x = lerp(a[0], b[0], t) + nx * side;
      o.z = lerp(a[1], b[1], t) + nz * side;
      o.y = floor + rise(o.x, o.z) + (i % 3 ? 0.56 + 0.2 * tuft(t * 2.1, length / 70) + 0.05 * Math.sin(j * 2.3 + i) : -0.15);
      o.u = (t * length) / stone;
      o.v = [0, 0.6, 1.1, 1.7][i]! / stone;
    }, { outward: v3(0, 1, 0) });
  }
  show('field walls', m.drystone, fence);
  strewn(w, m.ashlar, 260, 290, 613, [0.35, 1.5], (x, z) => {
    const [px, pz] = [x * AMAH, z * AMAH];
    return (Math.abs(x + 89) > 62 || Math.abs(z) > 36) && trodden(px, pz) < 0.2 && !onWallBand(px, pz) && !inGatewayRoad(px, pz) && !inAreaC(px, pz);
  }, heightAmos);

  wildPlants(w, 290, 46000, 92, (x, z) => {
    const [px, pz] = [x * AMAH, z * AMAH];
    if (onWallBand(px, pz) || inGatewayRoad(px, pz) || inAreaC(px, pz)) return 0;
    return (0.3 + 0.7 * smoothstep(kindOf(px / 1300 + 0.5, pz / 1300 + 0.5), 0.2, 0.46)) * (1 - trodden(px, pz));
  }, (x, z, o) => sown(x * AMAH, z * AMAH, o), heightAmos);

  // Israelite 4-room town houses seated on the terraced western & southwestern Tel slopes below Area C.
  const homes: THREE.Vector3[] = [];
  const houses: { places: THREE.Matrix4[]; tones: number[] }[] = range(3).map(() => ({ places: [], tones: [] }));
  spread(feet.filter(([{ at }]) => inTown(at) && !inAreaC(at.x, at.z)), 7, (pair, t) => {
    const p = onBed(pair, Math.min(1, t), 0.45);
    if (homes.length >= 64 || !inTown(p) || inAreaC(p.x, p.z) || homes.some((q) => q.distanceTo(p) < 8.4)) return;
    const { places, tones } = houses[Math.floor(rand() * 3)]!;
    homes.push(p);
    const { up } = pair[0];
    const [x, y, z] = inAmos(p);
    places.push(mx([x, y - 0.25, z], [0, Math.atan2(-up.z, up.x) * 0.6 + (rand() - 0.5) * 0.3, 0], [0.8 + rand() * 0.45, 0.85 + rand() * 0.4, 0.8 + rand() * 0.4]));
    // Bare stone, or plaster of lime that has weathered more or less.
    const tone = rand() < 0.35 ? 1 + rand() * 0.25 : 0.66 + rand() * 0.3;
    tones.push(tone, tone * (0.94 + rand() * 0.06), tone * (0.84 + rand() * 0.16));
  });
  spread(feet.filter(([{ at }]) => inTown(at) && !inAreaC(at.x, at.z)), 12, (pair, t) => {
    const p = onBed(pair, Math.min(1, t), 0.5);
    if (homes.every((q) => q.distanceTo(p) > 5.8)) plant(p, 0.5 + rand() * 0.4);
  });
  oliveTrees(w, trees, greens);
  /** A room with a parapet round its roof, and the ends of its beams above the door. The door is at -X. */
  const roomOf = (add: Parameters<Assemble>[0], wide: number, high: number, deep: number, x: number, z: number, y = 0): void => {
    add(townJudean, block(wide, high + (y ? 0 : 3), deep, x, y + (y ? high : high - 3) / 2, z));
    for (const s of signs) {
      add(townJudean, block(wide, 0.8, 0.55, x, y + high + 0.4, z + s * (deep / 2 - 0.27)));
      add(townJudean, block(0.55, 0.8, deep - 1.1, x + s * (wide / 2 - 0.27), y + high + 0.4, z));
    }
    for (let i = 0; i < 4; i++) add(townBark, block(0.7, 0.28, 0.28, x - wide / 2 - 0.2, y + high - 0.5, z + ((i - 1.5) * deep) / 4.4));
  };
  const opening = (add: Parameters<Assemble>[0], x: number, y: number, z: number, wide: number, high: number): void => {
    add(townDark, block(0.12, high, wide, x - 0.02, y + high / 2, z));
    add(townBark, block(0.3, 0.3, wide + 0.9, x - 0.05, y + high + 0.15, z));
  };
  const kinds: readonly Assemble[] = [
    // An upper room on one side, and steps outside that lead to the roof.
    (add) => {
      roomOf(add, 11, 6, 13, 0, 0);
      roomOf(add, 5, 3.6, 5.4, 2.8, 3.6, 6);
      opening(add, -5.5, 0, -2.6, 1.9, 4);
      for (const z of [1.6, 4.2]) opening(add, -5.5, 3.6, z, 0.7, 0.9);
      opening(add, 0.3, 6, 3.6, 1.6, 2.7);
      for (let i = 0; i < 6; i++) add(townJudean, block(1.5, i + 1, 2, -4 + i * 1.5, (i + 1) / 2, -7.5));
    },
    // A long low house with a walled yard in front of it.
    (add) => {
      roomOf(add, 7, 5, 15, 2.5, 0);
      opening(add, -1, 0, 1.5, 1.9, 3.8);
      opening(add, -1, 3, -4.5, 0.7, 0.9);
      for (const s of signs) add(townJudean, block(6, 5.4, 0.6, -4, -0.3, s * 7.2));
      add(townJudean, block(0.6, 5.4, 8.4, -7, -0.3, -3.3));
      add(townJudean, block(0.6, 5.4, 3.4, -7, -0.3, 5.8));
      // A shelter of branches in the yard.
      add(townBark, block(4.4, 0.25, 5, -3.2, 3.5, -4.6));
      for (const z of [-2.4, -6.6]) add(townBark, block(0.25, 3.5, 0.25, -5.2, 1.75, z));
    },
    // A tall house beside a low one.
    (add) => {
      roomOf(add, 8.5, 8.6, 7, 0.8, 3.2);
      roomOf(add, 10, 4.8, 6.6, 0, -3.6);
      opening(add, -5, 0, -4.2, 1.9, 3.7);
      for (const z of [1.8, 4.6]) opening(add, -3.45, 5.6, z, 0.75, 1.1);
      opening(add, -3.45, 0, 3.4, 1.7, 3.6);
    },
  ];
  houses.forEach(({ places, tones }, i) => repeated(w, 'houses of the town', places, kinds[i]!, undefined, { shadow: null, traits: [{ name: 'color', size: 3, values: Float32Array.from(tones) }] }));
}

/** A cloth over the House: how far it goes along X, its height where it passes the long walls, how far out that is, how far it hangs, and how much it sinks in the middle. */
interface Spread { x0: number; x1: number; top: number; out: number; drop: number; sag: number }

/** Half of the line that a cloth takes across the House: from the middle over the wall, and down to the hem. */
const overWall = ({ top, out, drop, sag }: Spread): THREE.Vector3[] => spline([
  v3(0, top - sag, 0), v3(0, top - sag * 0.72, out * 0.4), v3(0, top - 0.02, out - 0.8), v3(0, top, out - 0.25),
  v3(0, top - 0.2, out), v3(0, top - drop * 0.55, out + 0.1), v3(0, top - drop, out + 0.16),
], 20);
/** The whole line, from the hem in the north to the one in the south. */
const acrossHouse = (half: readonly THREE.Vector3[]): THREE.Vector3[] => [...half.map((p) => v3(0, p.y, -p.z)).reverse(), ...half.slice(1)];

/**
 * A cloth that is stretched over the House. The two long walls carry it, and it hangs down outside them. Cords lie under
 * its seams from wall to wall, every 4 amos from `seam`, and between two cords it sinks a little. Its short ends are free.
 */
function canopy(w: Workshop, mat: THREE.Material, cloth: Spread, seam: number, seed: number, cols = 72): void {
  const { x0, x1, top, out, drop } = cloth;
  const half = overWall(cloth);
  const line = acrossHouse(half);
  const rows = line.length - 1;
  const sheet = new Sculpt();
  // Outside, the woven Cheruvim stand on the hem, one to every 4 amos. Over the room they are upright for those who look
  // up to the west, as in the Mishkan. The weave turns above the wall, where it rests on the stone.
  const reach = half.map((_, i) => half.slice(1, i + 1).reduce((sum, p, n) => sum + p.distanceTo(half[n]!), 0));
  sheet.grid(rows, cols, (i, j, o) => {
    const x = x0 + ((x1 - x0) * j) / cols;
    const p = line[i]!;
    const hang = clamp((top - 0.2 - p.y) / drop, 0, 1) * (Math.abs(p.z) >= out - 0.01 ? 1 : 0);
    const between = Math.sin(((x - seam) * Math.PI) / 4) ** 2;
    // Folds begin at the edge of the wall and deepen towards the hem, which the cords draw up a little.
    const fold = Math.sin(x * 2.9 + seed) + 0.45 * Math.sin(x * 6.7 + seed * 3);
    const level = 1 - smoothstep(Math.min(x - x0, x1 - x), 1.5, 5);
    const over = 1 - smoothstep(Math.abs(p.z), out - 5, out - 2.6);
    o.x = x;
    o.y = p.y + (1 - hang) * level * (top - p.y) * (Math.abs(p.z) < out - 0.3 ? 1 : 0) + hang * 0.22 * between - (1 - hang) * over * 0.34 * between * (1 - level);
    o.z = p.z + Math.sign(p.z) * hang * (0.16 + 0.13 * fold);
    const within = Math.abs(p.z) < out - 1.5;
    o.u = (within ? -p.z : Math.sign(p.z) * (x - seam)) / YERIAH;
    o.v = (within ? x - seam : reach.at(-1)! - reach[Math.abs(i - rows / 2)]!) / YERIAH;
  }, { outward: v3(0, 1, 0) });
  w.kit.add(mat, sheet.build(), false);
}

/** The end of a cloth that hangs across X, from z = -half to z = half. */
function hanging(w: Workshop, mat: THREE.Material, x: number, y0: number, y1: number, half: number, toward: 1 | -1, seed: number): void {
  const sheet = new Sculpt();
  sheet.grid(8, 48, (i, j, o) => {
    const [v, z] = [i / 8, -half + (2 * half * j) / 48];
    o.x = x + toward * (0.1 + (1 - v) * 0.12 * Math.sin(z * 3.1 + seed));
    o.y = y0 + (y1 - y0) * v + (1 - v) * 0.2 * Math.abs(Math.sin((z * Math.PI) / 3.5));
    o.z = z;
    o.u = (-toward * z) / YERIAH;
    o.v = ((y1 - y0) * v) / YERIAH;
  }, { outward: v3(toward, 0, 0) });
  w.kit.add(mat, sheet.build(), false);
}

/** "A house of stones below, and the curtains above it." Zevachim 14:6, 118a. */
function buildShiloh(store: Store): BuiltEra {
  const w = new Workshop(store, 'Mishkan Shiloh');
  const { kit: k, m } = w;
  const L = ERA_LAYOUT.shiloh;
  const { x0: cx0, x1: cx1, z0: cz0, z1: cz1 } = L.courtyard;
  const { x0: tx0, halfWidth: half, height: H } = L.tent;
  const east = L.doorpostX;
  const T = 2; // thickness of the House walls, outside the 30 × 10 amos
  const floor = 0.04;
  /** The top of the slab inside the House: the vessels, the men and the folded doors stand on it. The court keeps `floor`. */
  const inside = floor + 0.02;
  const [wx0, wx1, wz] = [tx0 - T, east + T, half + T];
  const door = { half: 2.7, top: 7.5 };

  // --- The court, 100 × 50, inside a low wall of stone ---------------------------------------
  w.about('shiloh_kodashim_kalim', () => {
    w.abroad(() => hillsOfEfrayim(w));
    // The court is laid with flat stones from the fields, as they came.
    k.slab(m.fieldstone, cx0 - 1, cx1 + 3, 0, floor + 0.01, cz0 - 1, cz1 + 1);
    const t = 1.5;
    const wallH = L.courtyardWallHeight;
    const gate: Hole[] = [{ a: -8, b: 8, y0: 0, y1: 99 }];
    const [px0, px1] = [cx1 - 0.6, cx1 + t + 0.6];
    const prevMats = w.m;
    w.m = { ...prevMats, judeanBlock: w.noPointLights(prevMats.judeanBlock) };
    try {
      const stones = new Masonry(w, w.m.judeanBlock, [2.2, 1, t], 611);
      ashlarRing(stones, k, m.judean, cx0 - t, cx1 + t, cz0 - t, cz1 + t, t, courses(0, wallH, 5), { e: gate });
      // A coping that throws the rain off.
      k.ring(m.ashlar, cx0 + 0.2, cx1 - 0.2, cz0 + 0.2, cz1 - 0.2, t + 0.4, wallH, wallH + 0.35, { e: gate });
      // The gate in the east: two piers, a beam of cedar over them, and its leaves open against the piers.
      for (const s of signs) {
        const [a, b] = s < 0 ? [-8, -5] : [5, 8];
        courses(0, 7.5, 6).forEach((row, i) => {
          if (i % 2) stones.course('z', a, b, px0, px1, row);
          else for (const [c0, c1] of [[a, mid(a, b)], [mid(a, b), b]] as const) stones.course('x', px0, px1, c0, c1, row);
        });
        k.slab(m.judean, px0 + 0.06, px1 - 0.06, 0, 7.5, a + 0.06, b - 0.06);
        k.slab(m.ashlar, px0 - 0.25, px1 + 0.25, 7.5, 8, a - 0.25, b + 0.25);
        k.slab(m.ashlar, px0 - 0.12, px1 + 0.12, 8, 8.3, a - 0.12, b + 0.12);
      }
      stones.finish('shiloh-court-stones', 0.07);
    } finally {
      w.m = prevMats;
    }
    k.slab(m.cedar, px0 + 0.5, px1 - 0.5, 6.5, 7.4, -5, 5);
    // Its leaves are swung right back against the piers, clear of the way in.
    for (const s of signs) {
      const leaf = (a: number, b: number, lo: number, hi: number, from: number, to: number, mat = m.cedar): void =>
        k.slab(mat, px0 - to, px0 - from, floor + lo, floor + hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      leaf(5.05, 9.9, 0.05, 6.3, 0.02, 0.2);
      for (const y of [0.4, 3, 5.6]) leaf(5.3, 9.7, y, y + 0.45, 0.2, 0.29);
      for (const y of [1.7, 4.6]) leaf(5.05, 9.4, y, y + 0.18, 0.2, 0.26, m.bronze);
    }
    // Within the court Kodshei Kodashim were eaten. Stone tables and benches stand along the north wall.
    for (const x of [-92, -80, -68]) {
      k.slab(m.ashlar, x - 2.4, x + 2.4, 1.45, 1.75, -21.2, -19.6);
      for (const s of signs) k.slab(m.ashlar, x + s * 1.7 - 0.3, x + s * 1.7 + 0.3, floor, 1.45, -20.9, -19.9);
      for (const z of [-22.6, -18.2]) {
        k.slab(m.ashlar, x - 2.4, x + 2.4, 0.75, 0.95, z - 0.45, z + 0.45);
        for (const s of signs) k.slab(m.ashlar, x + s * 1.8 - 0.25, x + s * 1.8 + 0.25, floor, 0.75, z - 0.35, z + 0.35);
      }
    }
  });
  for (const s of signs) w.person(`usher-${s}`, [cx1 + 3.4, floor, s * 3.6], EAST);

  // --- The House: walls of dressed stone and no roof but the curtains ------------------------
  w.about('shiloh_stone_walls_curtains', () => {
    k.slab(m.judean, tx0, wx1, 0, inside, -half, half);
    const stones = new Masonry(w, m.judeanBlock, [2.5, 1.25, T], 118);
    ashlarRing(stones, k, m.judean, wx0, wx1, -wz, wz, T, courses(0, H, 8), { e: [{ a: -door.half, b: door.half, y0: 0, y1: door.top }] });
    stones.finish('shiloh-house-stones', 0.07);
    // A plinth round the foot and a cornice round the head, which carries the cloth clear of the wall.
    const gap: Hole[] = [{ a: -door.half - 1.1, b: door.half + 1.1, y0: 0, y1: 99 }];
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.45, 0, 0.7, { e: gap });
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.3, 0.7, 0.9, { e: gap });
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.2, H - 0.35, H);
    k.ring(m.ashlar, wx0 + T, wx1 - T, -wz + T, wz - T, T + 0.35, H, H + 0.4);
    // Inside, a moulding where the wall meets the cloth.
    for (const s of signs) k.slab(m.ashlar, tx0, east, H - 0.45, H, s < 0 ? -half : half - 0.2, s < 0 ? -half + 0.2 : half);

    w.roof((rk) => {
      // The Yeri'os with their Cheruvim are the only roof. No wood or stone is above the walls. Rambam, Beis HaBechirah 1:2.
      // Their golden clasps stand over the Paroches, as in the Mishkan (Shemos 26:33), and the seams go on from there every 4 amos.
      const seam = L.parochesX;
      const yerios: Spread = { x0: wx0 - 0.5, x1: wx1 + 0.35, top: H + 0.55, out: wz + 0.5, drop: 5, sag: 0.5 };
      canopy(w, m.yerios, yerios, seam, 2);
      hanging(w, m.yerios, wx1 + 0.45, H - 1.1, yerios.top, wz + 0.5, 1, 3);
      const clasp = new THREE.TorusGeometry(0.11, 0.04, 5, 10).rotateY(Math.PI / 2).scale(1, 0.5, 1);
      const across = overWall(yerios).filter((p) => p.z < yerios.out - 0.3);
      const heightAt = (z: number): number => across.reduce((best, p) => (Math.abs(p.z - Math.abs(z)) < Math.abs(best.z - Math.abs(z)) ? p : best)).y;
      batch(w, w.noPointLights(m.gold), clasp, range(50).map((i) => mx([seam, heightAt(-7.1 + (i * 14.2) / 49) + 0.03, -7.1 + (i * 14.2) / 49])), 'shiloh-clasps', { shadow: null });

      // The curtains of goat hair cover all of it in the rain. Here they are drawn back to the west, so that the weave shows,
      // and they hang one amah lower than the Yeri'os, as the Torah says of them. Shemos 26:13.
      const edge = seam - 1.5;
      const hair: Spread = { x0: wx0 - 0.38, x1: edge, top: H + 0.62, out: wz + 0.48, drop: 5.8, sag: 0.48 };
      canopy(w, m.goat, hair, seam, 5, 40);
      hanging(w, m.goat, wx0 - 0.28, H - 5.2, hair.top, wz + 0.44, -1, 4);
      // Their loose end is rolled up and tied snugly on top of the cloth.
      const roll = acrossHouse(overWall(hair)).map((p) => v3(edge + 0.06, p.y + 0.11, p.z + Math.sign(p.z) * (Math.abs(p.z) > hair.out - 0.01 ? 0.14 : 0)));
      rk.add(m.goat, new Sculpt().tube(roll, (t, a) => 0.3 * (1 + 0.07 * Math.sin(a * 3 + t * 60)), 12, { uv: (t, a) => [(t * 27) / YERIAH, a / TAU / 4] }).build(), false);
      for (const p of roll.filter((_, i) => i % 5 === 2)) rk.add(m.rope, new THREE.TorusGeometry(0.31, 0.035, 5, 14).translate(p.x, p.y, p.z), false);

      // Cords of linen go under each seam from wall to wall and carry the cloth. Others hold it down from above, and are tied
      // to copper rings in the wall.
      const cords = new Sculpt();
      const [ties, rings]: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []];
      for (const x of range(9).map((i) => seam - 12 + i * 4)) {
        const wool = x > edge + 0.5;
        const line = acrossHouse(overWall(wool ? yerios : hair));
        if (x > tx0 && x < east) cords.tube(line.filter((p) => Math.abs(p.z) < half + 0.4).map((p) => v3(x, p.y - 0.06, p.z)), () => 0.05, 5);
        cords.tube(line.map((p) => v3(x + 0.12, p.y + 0.05, p.z + Math.sign(p.z) * (Math.abs(p.z) > wz + 0.4 ? 0.2 : 0))), () => 0.045, 5);
        for (const s of signs) {
          const hem = line.at(-1)!;
          ties.push(link([x + 0.12, hem.y + 0.06, s * (hem.z + 0.2)], [x + 0.12, 2.5, s * (wz + 0.16)], 0.04));
          rings.push(mx([x + 0.12, 2.4, s * (wz + 0.12)]));
        }
      }
      const strings = cords.build();
      rk.add(m.rope, strings, false);
      batch(w, m.rope, ropeGeometry(8, 4, 3), ties, 'shiloh-cords', { far: [{ shape: plainRope(), from: 7 }], shadow: null });
      batch(w, w.noPointLights(m.bronze), new THREE.TorusGeometry(0.16, 0.04, 6, 14), rings, 'shiloh-rings');
    });
  });

    // --- The doorway, and the seat of Eli beside its post. Shmuel I 1:9 --------------------------
  w.about('shiloh_doorpost_eli', () => {
    const { half: d, top } = door;
    for (const s of signs) {
      const jamb = (a: number, b: number, x1: number, lo: number, hi: number, mat = m.ashlar): void => k.slab(mat, wx1 - 0.3, x1, lo, hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      // Three fillets step back towards the opening, on a moulded foot and under a moulded head.
      jamb(d, d + 0.4, wx1 + 0.18, 0, top);
      jamb(d + 0.4, d + 0.8, wx1 + 0.36, 0, top);
      jamb(d + 0.8, d + 1.2, wx1 + 0.54, 0, top);
      jamb(d - 0.05, d + 1.35, wx1 + 0.72, 0, 0.9);
      jamb(d - 0.02, d + 1.28, wx1 + 0.64, 0.9, 1.1);
      jamb(d - 0.05, d + 1.35, wx1 + 0.68, top - 0.5, top);
      // The reveal between the fillets and the doors is one dressed stone, with a bead of cedar and a shoe of bronze.
      jamb(d - 0.06, d + 0.02, wx1 + 0.1, 0, top);
      k.slab(m.ashlar, east + 0.02, wx1, floor, top, Math.min(s * (d - 0.06), s * (d + 0.02)), Math.max(s * (d - 0.06), s * (d + 0.02)));
      jamb(d + 0.36, d + 0.44, wx1 + 0.24, 1.1, top - 0.5, m.cedar);
      for (const [lo, hi] of [[1.1, 1.28], [top - 0.68, top - 0.5]] as const) jamb(d - 0.08, d + 0.42, wx1 + 0.22, lo, hi, m.bronze);
      // Rosettes carved on the middle fillet.
      const petals = new Sculpt();
      for (const y of range(5).map((i) => 1.9 + i * 1.1)) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          petals.blob(place(wx1 + 0.38, y + Math.sin(a) * 0.13, s * (d + 0.6) + Math.cos(a) * 0.13, 0.05, 0.075, 0.075), 6);
        }
        petals.blob(place(wx1 + 0.41, y, s * (d + 0.6), 0.05, 0.06, 0.06), 6);
      }
      k.add(m.ashlar, petals.build(), false);
      // The doors that Shmuel opened in the morning, folded back inside. Shmuel I 3:15.
      const [za, zb] = s < 0 ? [-d - 0.02, -d + 0.18] : [d - 0.18, d + 0.02];
      const face = s * (d - 0.18);
      // The leaves are cedar, as in the Mishkan, but nothing of wood shows inside the House (Constitution III.1). Open, a leaf
      // stands in the room with a face to the doorway and a face to the wall: both, its edges and its panels are faced with gold.
      k.slab(m.cedar, east - d, east, inside, top - 0.1, za, zb);
      const sheet = 0.04;
      const [lo, hi] = [Math.min(za, zb), Math.max(za, zb)];
      // The face to the doorway (toward z = 0) and the face to the wall of the House, each a sheet of gold on the cedar.
      k.slab(m.gold, east - d, east, inside, top - 0.1, lo - sheet, lo);
      k.slab(m.gold, east - d, east, inside, top - 0.1, hi, hi + sheet);
      // The free end and the head of the leaf, wrapped over both sheets.
      k.slab(m.gold, east - d - sheet, east - d, inside, top - 0.1 + sheet, lo - sheet, hi + sheet);
      k.slab(m.gold, east - d - sheet, east, top - 0.1, top - 0.1 + sheet, lo - sheet, hi + sheet);
      // Raised panels on both faces.
      const toDoor = s > 0 ? [lo - sheet - 0.07, lo - sheet] as const : [hi + sheet, hi + sheet + 0.07] as const;
      const toWall = s > 0 ? [hi + sheet, hi + sheet + 0.07] as const : [lo - sheet - 0.07, lo - sheet] as const;
      for (const [y0, y1] of [[0.3, 2.4], [2.7, 4.8], [5.1, 7.1]] as const) {
        for (const [c0, c1] of [toDoor, toWall]) k.slab(m.gold, east - d + 0.3, east - 0.3, y0, y1, c0, c1);
      }
      for (const y of [2.55, 4.95]) k.slab(m.bronze, east - d + 0.08, east - 0.04, y - 0.09, y + 0.09, Math.min(face, face - s * 0.09), Math.max(face, face - s * 0.09));
    }
    k.slab(m.cedar, wx1 - 1.9, wx1 + 0.6, top, top + 0.75, -d - 1.6, d + 1.6);
    // Its soffit is the head of the doorway into the House, so it is faced with gold (Constitution III.1).
    k.slab(m.gold, east, wx1 + 0.6, top - 0.04, top, -d, d);
    k.slab(m.ashlar, wx1 - 0.3, wx1 + 0.8, top + 0.75, top + 1.05, -d - 1.8, d + 1.8);
    // Bands of bronze round the beam of cedar.
    for (const z of [-d - 1.2, -1.3, 1.3, d + 1.2]) k.slab(m.bronze, wx1 - 0.3, wx1 + 0.64, top - 0.03, top + 0.74, z - 0.13, z + 0.13);
    k.slab(m.ashlar, east, wx1 + 0.5, floor, inside + 0.04, -d, d);

    // The seat: a plain chair with a high back, of stone below and cedar above, facing the court.
    const [sx, sz] = [wx1 + 1.75, d + 2.45];
    k.slab(m.ashlar, sx - 1.1, sx + 1.5, floor, 0.34, sz - 1.15, sz + 1.15);
    k.slab(m.ashlar, sx - 0.85, sx + 0.65, 0.34, 1.12, sz - 0.8, sz + 0.8);
    k.slab(m.cedar, sx - 0.9, sx + 0.75, 1.12, 1.28, sz - 0.88, sz + 0.88);
    k.slab(m.cedar, sx - 0.95, sx - 0.75, 1.28, 3.3, sz - 0.8, sz + 0.8);
    for (const z of [-0.86, 0.86]) {
      k.slab(m.cedar, sx - 1, sx - 0.72, 1.28, 3.55, sz + z - 0.11, sz + z + 0.11);
      k.sph(m.bronze, sx - 0.86, 3.68, sz + z, 0.15, 8);
      k.slab(m.bronze, sx - 1.02, sx - 0.7, 3.48, 3.56, sz + z - 0.13, sz + z + 0.13);
      k.slab(m.bronze, sx + 0.43, sx + 0.67, 1.28, 1.36, sz + z - 0.12, sz + z + 0.12);
      k.slab(m.cedar, sx + 0.45, sx + 0.65, 1.28, 2, sz + z - 0.1, sz + z + 0.1);
      k.slab(m.cedar, sx - 0.85, sx + 0.75, 2, 2.14, sz + z - 0.14, sz + z + 0.14);
    }
    k.slab(m.cedar, sx - 0.98, sx - 0.72, 3.1, 3.36, sz - 0.8, sz + 0.8);
    k.slab(m.wool, sx - 0.7, sx + 0.66, 1.28, 1.4, sz - 0.72, sz + 0.72, false);
    // The back is a raised frame round a panel, and a strip of bronze runs along the front of the seat.
    for (const z of [-0.6, 0.6]) k.slab(m.cedar, sx - 0.76, sx - 0.69, 1.4, 3.1, sz + z - 0.1, sz + z + 0.1);
    k.slab(m.cedar, sx - 0.76, sx - 0.69, 2.2, 2.36, sz - 0.5, sz + 0.5);
    k.slab(m.bronze, sx + 0.74, sx + 0.78, 1.16, 1.24, sz - 0.84, sz + 0.84);
  });
  w.about('paroches', () => {
    // The Masach of the doorway (ma'aseh rokem without Keruvim), and the Paroches on its four pillars in silver sockets.
    drape(w, m.masach, east + 0.55, 0.25, door.top - 0.2, door.half - 0.03, 1.9, { depth: 0.24 });
    k.rod(m.gold, [east + 0.55, door.top - 0.15, -door.half], [east + 0.55, door.top - 0.15, door.half], 0.07, 10);
    poles(w, [-4.5, -1.6, 1.6, 4.5], L.parochesX, m.silver, 0.56);
    // Continuous closed Paroches shielding the Aron HaBris during daily service (Shemos 26:33, Yoma 5:1).
    // Seated flush at floor (y=0) in front of the recessed sockets so zero pale socket tips peek below the hem.
    drape(w, m.tapestry, L.parochesX + 0.42, 0.0, 9.45, 4.95, 0, { depth: 0.24 });
  });

  w.screens = { x0: tx0, x1: wx1, half, top: H, gaps: [{ x: east + 0.55, open: 1.9 }] };

  // --- The vessels that Moshe made -------------------------------------------------------------
  aron(w, [L.aron[0], inside, L.aron[2]], true);
  w.menorahs([{ at: [L.vesselsX, inside, L.menorahZ] }], 'menorah', [0]);
  shulchan(w, [L.vesselsX, inside, L.shulchanZ]);
  incenseAltar(w, [L.incenseX, inside, 0], 14);
  w.fill('Kodesh', [-107.5, 7.2], 12, 5.5);
  w.fill('Kodesh HaKodashim', [-123, 7.2], 12, 5.5);
  // Zero-cost shader-slot pads (decay=2 skip roomLights) so Shiloh shares NUM_POINT_LIGHTS=6 with all eras.
  w.fill('shader pad 1', [-123, 7.2], 0, 0.01, 2);
  w.fill('shader pad 2', [-123, 7.2], 0, 0.01, 2);
  w.kohenGadolAt('shiloh');
  // He tends the lamps from the west, so that a visitor who comes in sees the Menorah and not his back.
  w.person('lights', [L.vesselsX - 1.25, inside, L.menorahZ], EAST);
  // Behind the table, so that the way to the Paroches stays free.
  w.person('bread', [L.vesselsX, inside, L.shulchanZ - 1.55], SOUTH);

  // --- The court: the altar of bronze, the Kiyor, and the Kohanim ------------------------------
  bronzeAltar(w, L.altar, 'stone', 71);
  w.addNightFloorGlow(L.altar[0], floor + 0.06, L.altar[2], 15, 15, [0.42, 0.18, 0.045]);
  w.about('kiyor', () => kiyor(w, [L.kiyor[0], floor, L.kiyor[2]], 1.2));
  w.person('wash-east', [L.kiyor[0] + 2.85, floor, L.kiyor[2]], WEST);
  w.person('wash-south', [L.kiyor[0] - 2.85, floor, L.kiyor[2]], EAST);
  // The blessing of the Kohanim, north of the doorway. The seat of Eli is south of it. Vayikra 9:22.
  for (const s of signs) w.person(`blessing-${s}`, [-93.6, floor, -5.4 + s * 1.1], EAST);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 3: BAYIS RISHON
// ---------------------------------------------------------------------------

type Gaps = { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] };

/** Three courses of dressed stone with a row of cedar beams on top, as in I Melachim 6:36. */
function beamedWall(w: Workshop, x0: number, x1: number, z0: number, z1: number, t: number, rowH: number, gaps: Gaps): void {
  const { kit: k, m } = w;
  for (let r = 0; r < 3; r++) {
    k.ring(m.limestone, x0, x1, z0, z1, t, r * rowH, (r + 1) * rowH - 0.08, gaps);
    // The bed joint stands back a little, so that each course reads as one row of stones.
    k.ring(m.limestone, x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, t - 0.12, (r + 1) * rowH - 0.08, (r + 1) * rowH, gaps);
  }
  // Flush cedar course atop three stone courses — no projecting wood into the Azarah (Tamid 28b; Rambam BHB 1:9).
  w.about('lebanon_cedar', () => k.ring(m.cedar, x0, x1, z0, z1, t, 3 * rowH, 3 * rowH + 0.9));
}

/** A cast ox, about 4 amos from rump to muzzle, looking along +X. */
function oxGeometry(): THREE.BufferGeometry {
  const ox = new Sculpt();
  // Trunk: rump, loin, barrel, and the hump above the shoulders. Half width and half height change along the back.
  const trunk = [
    [-1.68, 2.14, 0.02, 0.02], [-1.62, 2.14, 0.3, 0.34], [-1.36, 2.12, 0.54, 0.58], [-0.95, 2.04, 0.6, 0.68], [-0.4, 1.94, 0.62, 0.74],
    [0.2, 1.95, 0.66, 0.8], [0.62, 2.06, 0.64, 0.86], [1.0, 2.14, 0.54, 0.78], [1.32, 2.16, 0.36, 0.54], [1.46, 2.16, 0.02, 0.02],
  ] as const;
  ox.grid(trunk.length - 1, 18, (i, j, o) => {
    const [x, y, hw, hh] = trunk[i]!;
    const a = (j / 18) * TAU;
    // The belly is round and the back is narrow.
    const s = Math.sin(a);
    o.x = x;
    o.y = y + s * hh * (s > 0 ? 1 : 0.94);
    o.z = Math.cos(a) * hw * (s > 0 ? 1 - 0.28 * s * s : 1);
  }, { closed: true });
  // The neck rises out of the shoulders, deep and narrow, and ends inside the skull.
  ox.tube(spline([v3(0.72, 2.2, 0), v3(1.2, 2.42, 0), v3(1.62, 2.72, 0), v3(1.9, 2.84, 0)], 7), (t, a) => (0.64 - 0.3 * t) * (1 - 0.2 * Math.abs(Math.cos(a))), 12, { domeStart: true, domeEnd: true });
  // Dewlap, from the throat to the breast.
  ox.tube(spline([v3(1.0, 1.42, 0), v3(1.42, 1.7, 0), v3(1.78, 2.28, 0)], 6), (t, a) => 0.2 * Math.sin(Math.PI * (0.15 + 0.75 * t)) * (1 - 0.45 * Math.abs(Math.cos(a))), 8, { domeStart: true, domeEnd: true });
  // Skull: broad and flat between the horns, narrow below the eyes, and wide again at the muzzle.
  const [poll, down, across] = [v3(1.82, 2.98, 0), v3(0.72, -0.7, 0).normalize(), v3(0.7, 0.72, 0).normalize()];
  const skull = [[-0.08, 0.02, 0.02], [-0.05, 0.2, 0.17], [0.12, 0.28, 0.26], [0.32, 0.29, 0.28], [0.52, 0.22, 0.25], [0.74, 0.18, 0.21], [0.9, 0.21, 0.2], [1.02, 0.2, 0.17], [1.07, 0.12, 0.1], [1.08, 0.01, 0.01]] as const;
  ox.grid(skull.length - 1, 12, (i, j, o) => {
    const [along, hw, hh] = skull[i]!;
    const a = (j / 12) * TAU;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    // Between a circle and a square, so that the forehead and the cheeks are planes.
    const square = Math.pow(Math.abs(c) ** 3 + Math.abs(q) ** 3, -1 / 3);
    o.x = poll.x + down.x * along + across.x * q * square * hh - 0.16 * across.x;
    o.y = poll.y + down.y * along + across.y * q * square * hh - 0.16 * across.y;
    o.z = c * square * hw;
  }, { closed: true });
  const onFace = (along: number, out: number): readonly [number, number] => [poll.x + down.x * along + across.x * out, poll.y + down.y * along + across.y * out];
  for (const s of signs) {
    // Masses of the haunch and the shoulder, from which the legs grow.
    ox.blob(place(-1.06, 1.9, s * 0.36, 0.5, 0.64, 0.31), 12);
    ox.blob(place(0.8, 1.86, s * 0.36, 0.4, 0.7, 0.32), 12);
    // Hind legs bend at the hock, front legs are straight. Each ends in a hoof.
    // Origins tuck higher into the shoulder/haunch masses; 12 radial segments smooth close-up facets.
    ox.tube(spline([v3(-1.1, 1.82, s * 0.43), v3(-1.0, 1.3, s * 0.45), v3(-1.32, 0.86, s * 0.43), v3(-1.2, 0.42, s * 0.42), v3(-1.16, 0.14, s * 0.42)], 10),
      (t) => 0.27 * Math.exp(-t * 3) + 0.105 + (t > 0.45 && t < 0.65 ? 0.025 : 0), 12, { domeStart: true });
    ox.tube(spline([v3(0.84, 1.76, s * 0.42), v3(0.92, 1.15, s * 0.42), v3(0.91, 0.7, s * 0.41), v3(0.95, 0.14, s * 0.41)], 9),
      (t) => 0.2 * Math.exp(-t * 3) + 0.11 + (t > 0.5 && t < 0.7 ? 0.03 : 0), 12, { domeStart: true });
    for (const x of [-1.14, 0.97]) ox.turned([[0.18, 0], [0.165, 0.1], [0.12, 0.22], [0.001, 0.24]], 12, place(x, 0, s * (x < 0 ? 0.42 : 0.41)));
    // Horns: out from the poll, then forward and up — swept cleanly inward so adjacent oxen never clip.
    ox.tube(spline([v3(1.72, 2.98, s * 0.14), v3(1.74, 3.07, s * 0.40), v3(1.88, 3.24, s * 0.56), v3(2.04, 3.55, s * 0.52)], 9), (t) => 0.105 * (1 - t) ** 0.8 + 0.012, 8, { domeEnd: true });
    const [ex, ey] = onFace(0.14, -0.14);
    ox.blob(place(ex, ey, s * 0.43, 0.07, 0.1, 0.2), 8); // ear
    const [vx, vy] = onFace(0.36, 0.0);
    ox.blob(place(vx, vy, s * 0.285, 0.065, 0.055, 0.045), 8); // eye
    const [bx, by] = onFace(0.28, 0.08);
    ox.blob(place(bx, by, s * 0.25, 0.12, 0.05, 0.07), 8); // brow
    const [nx, ny] = onFace(1.02, -0.04);
    ox.blob(place(nx, ny, s * 0.11, 0.05, 0.05, 0.045), 6); // nostril
  }
  ox.tube(
    spline([v3(-1.58, 2.36, 0), v3(-1.8, 2.1, 0.03), v3(-1.78, 1.5, 0.06), v3(-1.76, 1.0, 0.04)], 10),
    (t) => (t < 0.72 ? 0.055 : 0.055 * (1 - 0.28 * ((t - 0.72) / 0.28) ** 2) + 0.095 * Math.sin(((t - 0.72) / 0.28) * Math.PI) ** 0.85),
    10,
    { domeEnd: true },
  );
  const geo = ox.build();
  // Unify UV scale across torso/skull grids, blob masses, turned hooves, and tubed limbs/neck/dewlap
  // using smooth box projection so the cast bronze reads as one seamless sculpture.
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const uvs = geo.getAttribute('uv') as THREE.BufferAttribute;
  const invTile = 1 / 1.8;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    if (ny >= nx && ny >= nz) uvs.setXY(i, px * invTile, pz * invTile);
    else if (nx >= nz) uvs.setXY(i, pz * invTile, py * invTile);
    else uvs.setXY(i, px * invTile, py * invTile);
  }
  uvs.needsUpdate = true;
  return geo;
}

/** The Yam Shel Shlomo on its twelve oxen, three towards each quarter of the sky. I Melachim 7:23–26. */
function yamShelShlomo(w: Workshop, cx: number, y0: number, cz: number): void {
  const { kit: k, m } = w;
  // Three stand side by side in each quarter, spaced outward so corner oxen and horns clear neighboring flanks.
  const oxen = range(4).flatMap((q) => [-1, 0, 1].map((i) => mx([cx, y0 + 0.4, cz], [0, (-q * Math.PI) / 2, 0]).multiply(mx([4.38 - Math.abs(i) * 0.08, 0, i * 1.56]))));
  const ox = oxGeometry();
  batch(w, w.noPointLights(m.bronze), ox, oxen, 'yam-oxen', { cells: [0.035, 0.09, 0.2], shadow: simplifyGeometry(ox, 0.36) });
  // Eruvin 14b. Match the inspector's square lower three amos and round upper two,
  // including the return under the shoulder and a handbreadth of bronze on the inside.
  const bottom = y0 + 0.4 + 3.05;
  k.lathe(m.darkBronze, cx, bottom, cz, [[2.2, 0], [2.2, -0.31], [2.5, -0.37], [4.1, -0.35], [4.36, -0.23], [4.4, 0]], 48);
  const petals = 24;
  const radius = 15 / Math.PI, inner = radius - 1 / 6;
  const squareOutside: Profile = [[0, 0], [4.56, 0], [radius, 0.11], [radius, 2.94], [radius, 3]];
  const round: Profile = [
    [radius, 3], [radius, 3.06], [radius, 4.38], [radius + 0.02, 4.53], [radius + 0.09, 4.72], [5, 4.97], [4.99, 5],
    [4.88, 4.97], [inner + 0.11, 4.78], [inner + 0.03, 4.58], [inner, 4.38], [inner, 3.03], [inner, 3 - 1 / 6],
  ];
  const squareInside: Profile = [[inner, 3 - 1 / 6], [inner, 2.76], [inner, 1 / 6], [0, 1 / 6]];
  const bowl = [...squareOutside, ...round, ...squareInside];
  const tiles = 4;
  const bands = bandsAlong(bowl, TAU * radius / tiles, squareOutside.length);
  // Sepals below the brim, one behind each joint of two petals.
  const buildSepalGeo = (): THREE.BufferGeometry => {
    const sepal = new Sculpt();
    sepal.grid(10, 6, (i, j, o) => {
      const [v, u] = [i / 10, (j / 6) * 2 - 1];
      const half = 0.52 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * v)) * (1 - v * v * 0.35);
      o.x = 0.3 * v * v * v + 0.07 * (1 - Math.abs(u));
      o.y = v * 0.76;
      o.z = u * half;
    }, { outward: v3(1, 0, 0) });
    return sepal.build();
  };
  const around = (n: number, r: number, y: number, phase = 0): THREE.Matrix4[] => range(n).map((i) => {
    const a = ((i + phase) / n) * TAU;
    return mx([cx + Math.cos(a) * r, bottom + y, cz + Math.sin(a) * r], [0, -a, 0]);
  });
  const addUpperRimTrim = (tag: string): void => {
    batch(w, m.brightBronze, buildSepalGeo(), around(petals, radius, 4.18), `yam${tag}-sepals`, { shadow: null });
    // Two rows of knops (Peka'im), ten in each amah of the circumference of 30. I Melachim 7:24.
    batch(w, m.brightBronze, new THREE.SphereGeometry(0.055, 6, 5).scale(1, 1.25, 1), [...around(300, radius, 3.92), ...around(300, radius, 3.68, 0.5)], `yam${tag}-knops`, { far: [{ shape: farKnop(0.055), from: 9 }] });
    for (const y of [3.56, 4.04]) w.kit.add(m.brightBronze, new THREE.TorusGeometry(radius, 0.045, 6, 96).rotateX(Math.PI / 2).translate(cx, bottom + y, cz), false);
    w.basin(cx, bottom + 4.47, cz, inner);
  };
  // Default (Eruvin 14b; Rambam): 3-amah square lower basin + 2-amah round upper brim.
  w.variant('rishon-yam-square-cyl', true, () => {
    const sea = new Sculpt();
    sea.grid(bowl.length - 1, petals * 6, (i, j, o) => {
      const a = (j / (petals * 6)) * TAU;
      const [r, h] = bowl[i]!;
      const square = i < squareOutside.length || i >= squareOutside.length + round.length;
      const x = Math.cos(a), z = Math.sin(a);
      const scallop = Math.max(0, h - 4.38) * (1 - Math.cos(petals * a));
      const rr = square ? r / Math.max(Math.abs(x), Math.abs(z)) : r * (1 - 0.018 * scallop);
      o.x = cx + x * rr;
      o.y = bottom + h - 0.16 * scallop;
      o.z = cz + z * rr;
      o.u = (-j / (petals * 6)) * tiles;
      o.v = bands[i]!;
    }, { closed: true });
    w.kit.add(m.bronzeRelief, sea.build(), false);
    for (const h of [0.19, 2.77]) w.kit.ring(m.brightBronze, cx - radius + 0.04, cx + radius - 0.04, cz - radius + 0.04, cz + radius - 0.04, 0.08, bottom + h, bottom + h + 0.08);
    addUpperRimTrim('');
  });
  // Radak & Ralbag (I Melachim 7:23): full 5-amah circular cylindrical flared bronze bowl atop the same 12 oxen.
  w.variant('rishon-yam-full-cyl', false, () => {
    const fullSea = new Sculpt();
    fullSea.grid(bowl.length - 1, petals * 6, (i, j, o) => {
      const a = (j / (petals * 6)) * TAU;
      const [r, h] = bowl[i]!;
      const x = Math.cos(a), z = Math.sin(a);
      const scallop = Math.max(0, h - 4.38) * (1 - Math.cos(petals * a));
      const rr = r * (1 - 0.018 * scallop);
      o.x = cx + x * rr;
      o.y = bottom + h - 0.16 * scallop;
      o.z = cz + z * rr;
      o.u = (-j / (petals * 6)) * tiles;
      o.v = bands[i]!;
    }, { closed: true });
    w.kit.add(m.bronzeRelief, fullSea.build(), false);
    for (const y of [0.22, 1.55, 2.82]) w.kit.add(m.brightBronze, new THREE.TorusGeometry(radius + 0.03, 0.055, 6, 96).rotateX(Math.PI / 2).translate(cx, bottom + y, cz), false);
    addUpperRimTrim('-full');
  });
  // Four spouts, between the groups of oxen, with molded bronze flange collar and base-exit rosette.
  const spoutPts = spline([v3(3.5, 3.25, 0), v3(4.5, 2.95, 0), v3(5.4, 2.6, 0), v3(5.82, 2.2, 0), v3(5.9, 1.74, 0)], 20);
  const spoutRad = (t: number): number => 0.17 - 0.07 * t + (t > 0.94 ? 0.02 : 0);
  const spout = new Sculpt();
  spout.tube(spoutPts, spoutRad, 14);
  const spoutGeo = spout.build();
  const collarAt = (frac: number, pad: number, tubeR: number): THREE.BufferGeometry => {
    const last = spoutPts.length - 1;
    const idx = Math.round(frac * last);
    const p = spoutPts[idx]!;
    const tan = spoutPts[Math.min(last, idx + 1)]!.clone().sub(spoutPts[Math.max(0, idx - 1)]!).normalize();
    const qAlign = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), tan);
    return new THREE.TorusGeometry(spoutRad(idx / last) + pad, tubeR, 8, 16).applyQuaternion(qAlign).translate(p.x, p.y, p.z);
  };
  const exitCollar = collarAt(0.22, 0.04, 0.07);
  const valveCollar = collarAt(0.46, 0.036, 0.048);
  for (let q = 0; q < 4; q++) {
    const yaw = Math.PI / 4 + (q * Math.PI) / 2;
    k.add(m.brightBronze, spoutGeo.clone().rotateY(yaw).translate(cx, y0 + 0.4, cz), false);
    k.add(m.brightBronze, exitCollar.clone().rotateY(yaw).translate(cx, y0 + 0.4, cz), false);
    k.add(m.brightBronze, valveCollar.clone().rotateY(yaw).translate(cx, y0 + 0.4, cz), false);
  }
  spoutGeo.dispose();
  exitCollar.dispose();
  valveCollar.dispose();
  // Two steps of stone under the hooves.
  k.lathe(m.limestone, cx, y0, cz, [[6.7, 0], [6.7, 0.2], [6.25, 0.2]], 64, true);
  k.lathe(m.shish, cx, y0, cz, [[6.25, 0.18], [6.25, 0.4], [0.001, 0.4]], 64, true);
}

/** A lion, an ox and a Cheruv in low relief, side by side, for a panel 3 amos wide. They look along +Z. */
function mechonahRelief(): THREE.BufferGeometry {
  const s = new Sculpt();
  s.domeRows = 1;
  const at = (x: number, y: number, rx: number, ry: number, tilt = 0): THREE.Matrix4 =>
    new THREE.Matrix4().makeTranslation(x, y, 0).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(rx, ry, 0.075));
  const limb = (pts: readonly (readonly [number, number])[], r0: number, r1: number): void => {
    s.tube(spline(pts.map(([x, y]) => v3(x, y, 0.02)), 5), (t) => r0 + (r1 - r0) * t, 5, { domeEnd: true });
  };
  // Lion, striding to the left in low cast-bronze relief (Melachim I 7:29, 7:36),
  // with deep chest, tapering waist, muscular haunches, layered swept mane, squared head,
  // bent striding legs with paw pads, and an S-curved tufted tail.
  const lx = -0.98;
  // Torso: tapering waist curving into deep ribcage and muscular rump.
  s.blob(at(lx + 0.04, 0.03, 0.26, 0.115, 0.06), 10);
  s.blob(at(lx - 0.13, 0.065, 0.165, 0.145, -0.14), 10);
  s.blob(at(lx + 0.24, 0.035, 0.135, 0.14, -0.22), 10);
  // Layered flowing mane across shoulders, nape & chest ruff.
  s.blob(at(lx - 0.21, 0.115, 0.155, 0.17, 0.20), 10);
  limb([[lx - 0.28, 0.23], [lx - 0.17, 0.27], [lx - 0.06, 0.24]], 0.06, 0.024);
  limb([[lx - 0.24, 0.16], [lx - 0.10, 0.19], [lx + 0.01, 0.15]], 0.058, 0.022);
  limb([[lx - 0.26, 0.01], [lx - 0.17, -0.06], [lx - 0.07, -0.04]], 0.052, 0.024);
  // Squared feline cranial vault, broad muzzle, recessed jaw & small tucked ear.
  s.blob(at(lx - 0.34, 0.19, 0.092, 0.078, 0.08), 8);
  s.blob(at(lx - 0.425, 0.165, 0.058, 0.046, -0.06), 8);
  s.blob(at(lx - 0.40, 0.12, 0.044, 0.027, 0.04), 6);
  s.blob(at(lx - 0.295, 0.268, 0.027, 0.036, 0.34), 6);
  // Striding forelegs (extended left, supporting right) with paw pads.
  limb([[lx - 0.18, 0.00], [lx - 0.28, -0.18], [lx - 0.36, -0.37]], 0.068, 0.040);
  s.blob(at(lx - 0.385, -0.385, 0.054, 0.030), 6);
  limb([[lx - 0.11, -0.01], [lx - 0.09, -0.20], [lx - 0.14, -0.38]], 0.065, 0.040);
  s.blob(at(lx - 0.165, -0.39, 0.052, 0.030), 6);
  // Bent striding hindlegs (hock angles) with paw pads.
  limb([[lx + 0.22, -0.01], [lx + 0.20, -0.16], [lx + 0.30, -0.24], [lx + 0.25, -0.38]], 0.072, 0.038);
  s.blob(at(lx + 0.22, -0.39, 0.050, 0.029), 6);
  limb([[lx + 0.27, -0.02], [lx + 0.15, -0.16], [lx + 0.14, -0.25], [lx + 0.07, -0.38]], 0.070, 0.038);
  s.blob(at(lx + 0.04, -0.39, 0.050, 0.029), 6);
  // S-curved tufted tail rising clear of the Cheruv wing.
  limb([[lx + 0.31, 0.06], [lx + 0.43, 0.13], [lx + 0.45, 0.27], [lx + 0.37, 0.37]], 0.032, 0.022);
  s.blob(at(lx + 0.355, 0.385, 0.036, 0.050, 0.42), 6);
  // Ox, walking to the right, with horns.
  const ox = 0.98;
  s.blob(at(ox - 0.05, 0.03, 0.34, 0.17), 10);
  s.blob(at(ox + 0.3, 0.16, 0.15, 0.1, -0.6), 8);
  for (const [a, b] of [[-0.3, -0.32], [-0.18, -0.14], [0.14, 0.1], [0.24, 0.28]] as const) limb([[ox + a, -0.04], [ox + b, -0.22], [ox + b, -0.4]], 0.075, 0.045);
  limb([[ox + 0.24, 0.26], [ox + 0.26, 0.4], [ox + 0.36, 0.44]], 0.035, 0.012);
  limb([[ox - 0.38, 0.1], [ox - 0.48, -0.06], [ox - 0.46, -0.24]], 0.025, 0.045);
  // Cheruv with two raised wings, each of four long feathers.
  s.blob(at(0, 0.27, 0.085, 0.1), 8);
  s.blob(at(0, 0.04, 0.12, 0.16), 8);
  s.blob(at(0, -0.2, 0.14, 0.24), 8);
  for (const d of signs) {
    for (let i = 0; i < 4; i++) {
      const [tx, ty] = [[0.2, 0.47], [0.3, 0.42], [0.38, 0.32], [0.43, 0.19]][i]!;
      limb([[d * 0.07, 0.14 - i * 0.05], [d * (0.14 + i * 0.05), 0.2 - i * 0.05], [d * tx!, ty!]], 0.05, 0.034);
    }
  }
  return s.build();
}

/** The ten wheeled Mechonos, 4 × 4 × 3 amos, each with its basin. I Melachim 7:27–39. */
function mechonos(w: Workshop, places: readonly { at: V3; yaw: number }[]): void {
  const { m } = w;
  const relief = mechonahRelief();
  const reliefs = [simplifyGeometry(relief, 0.16), simplifyGeometry(relief, 0.085), relief] as const;
  const turned = (pts: Profile, seg: number): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  /** `fine` is 2 beside it, 1 from some steps away, and 0 from afar. */
  const mechBronze = w.noPointLights(m.bronze);
  const mechRelief = w.noPointLights(m.bronzeRelief);
  const stand = (fine: 0 | 1 | 2): Version['parts'] => shapesOf((add) => {
    const of = <T>(list: readonly [T, T, T]): T => list[fine];
    const bronze = (g: THREE.BufferGeometry): void => add(mechBronze, g);
    const cast = (g: THREE.BufferGeometry): void => add(mechRelief, g);
    for (const sx of signs) {
      for (const sz of signs) {
        // Corner post with a moulded foot and a shoulder that carries the basin.
        bronze(block(0.34, 1.9, 0.34, sx * 1.83, 1.75, sz * 1.83));
        if (fine) bronze(block(0.46, 0.14, 0.46, sx * 1.8, 0.86, sz * 1.8));
        const shoulder = new Sculpt();
        shoulder.domeRows = of([1, 1, 3]);
        shoulder.tube(spline([v3(sx * 1.8, 2.6, sz * 1.8), v3(sx * 1.66, 2.96, sz * 1.66), v3(sx * 1.28, 3.16, sz * 1.28)], of([3, 5, 7])), (t) => 0.17 - 0.05 * t, of([3, 5, 8]), { domeEnd: true });
        bronze(shoulder.build());
      }
    }
    for (let f = 0; f < 4; f++) {
      const face = (g: THREE.BufferGeometry): void => bronze(g.rotateY((f * Math.PI) / 2));
      // Frame (Shelabim): one band of Peka'im and lilies on each rail.
      for (const y of [2.53, 0.95]) cast(onRelief(fine ? block(3.4, 0.28, 0.2, 0, y, 1.86) : boss(3.4, 0.28, 0.1, [2, 4]).translate(0, y - 0.14, 1.86), 2, [0, y, 0]).rotateY((f * Math.PI) / 2));
      if (fine) for (const x of [-0.5, 0.5]) face(block(0.1, 1.4, 0.12, x, 1.75, 1.84));
      // Panel (Misgeros): the animals stand on its plain middle, between the edges of two bands.
      cast(onRelief(boss(3.4, 1.42, 0.08, [4]).translate(0, 1.04, 1.7), 9, [0, 2.945, 0]).rotateY((f * Math.PI) / 2));
      face(reliefs[fine].clone().translate(0, 1.82, 1.79));
      // Hanging wreaths (Loyos) below the animals.
      if (fine) for (const x of [-0.98, 0, 0.98]) {
        const wreath = new Sculpt();
        wreath.tube(spline([v3(x - 0.4, 1.3, 1.82), v3(x - 0.2, 1.17, 1.84), v3(x, 1.12, 1.84), v3(x + 0.2, 1.17, 1.84), v3(x + 0.4, 1.3, 1.82)], of([4, 4, 10])), (t, a) => 0.045 * (1 + 0.35 * Math.sin(t * 40 + a * 2)), of([3, 3, 5]));
        face(wreath.build());
      }
    }
    bronze(block(4, 0.14, 4, 0, 2.72, 0));
    bronze(block(3.7, 0.1, 3.7, 0, 0.82, 0));
    // Wheels of 1½ amos "like the work of a chariot wheel": axles, hubs, spokes and rims, all cast.
    for (const sz of [-1.25, 1.25]) bronze(new THREE.CylinderGeometry(0.1, 0.1, 4.6, of([3, 5, 8]), 1, true).rotateZ(Math.PI / 2).translate(0, 0.75, sz));
    for (const sx of signs) {
      for (const sz of [-1.25, 1.25]) {
        const wx = sx * 2.16;
        const [round, spoke] = [of([10, 16, 24]), of([3, 3, 5])];
        bronze(new THREE.TorusGeometry(0.67, 0.075, of([3, 4, 6]), round).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        if (fine === 2) bronze(new THREE.TorusGeometry(0.53, 0.03, 4, 24).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        if (fine) bronze(turned(of([[], [[0.18, -0.12], [0.2, 0.08], [0.001, 0.2]], [[0.001, -0.17], [0.11, -0.16], [0.2, -0.08], [0.2, 0.08], [0.13, 0.15], [0.001, 0.2]]]), of([0, 6, 10])).rotateZ((-sx * Math.PI) / 2).translate(wx, 0.75, sz));
        for (let i = 0; i < 8; i++) bronze(new THREE.CylinderGeometry(0.035, 0.055, 0.5, spoke, 1, true).translate(0, 0.42, 0).rotateX((i / 8) * TAU).translate(wx, 0.75, sz));
      }
    }
    // The basin (Kiyor), 4 amos across, on a round collar (Koseres), with one long spout.
    bronze(turned(fine ? [[1.3, 2.78], [1.2, 2.9], [0.92, 3.0], [0.86, 3.1], [1.0, 3.18]] : [[1.2, 2.78], [0.9, 3.15]], of([8, 18, 40])));
    cast(reliefLathe(fine ? [
      [0.001, 3.06], [0.9, 3.1], [1.45, 3.28], [1.78, 3.56], [1.88, 3.82], [1.99, 3.92], [2.0, 4.0], [1.93, 4.0], [1.8, 3.9], [1.74, 3.7], [1.4, 3.42], [0.001, 3.26],
    ] : [[0.9, 3.1], [1.45, 3.28], [1.8, 3.6], [2.0, 4.0], [1.8, 3.8]], of([12, 24, 40]), 4, of([2, 3, 3])));
    if (fine === 2) bronze(new THREE.TorusGeometry(1.84, 0.045, 5, 40).rotateX(Math.PI / 2).translate(0, 3.74, 0));
    const spout = new Sculpt();
    spout.tube(spline([v3(0, 3.4, 1.6), v3(0, 3.36, 2.0), v3(0, 3.0, 2.34), v3(0, 2.2, 2.42), v3(0, 1.72, 2.44)], of([4, 7, 12])), (t) => 0.1 - 0.035 * t, of([3, 5, 8]));
    if (fine === 2) spout.blob(place(0, 3.5, 1.98, 0.05, 0.1, 0.07), 8);
    bronze(spout.build());
  });
  flock(w, 'mechonah', places.map(({ at, yaw }) => mx(at, [0, yaw, 0])), [{ from: 0, parts: stand(2) }, { from: 13, parts: stand(1) }, { from: 42, parts: stand(0) }], {
    shadow: mergeGeometries([
      block(3.9, 1.95, 3.9, 0, 1.8), new THREE.CylinderGeometry(2, 1.1, 0.9, 10).translate(0, 3.5, 0),
      ...signs.flatMap((x) => signs.map((z) => new THREE.CylinderGeometry(0.72, 0.72, 0.2, 8).rotateZ(Math.PI / 2).translate(x * 2.16, 0.75, z * 1.25))),
    ], false)!,
  });
  const pool = new THREE.CircleGeometry(1.78, 36).rotateX(-Math.PI / 2);
  batch(w, w.water, pool, places.map(({ at }) => mx([at[0], at[1] + 3.84, at[2]])), 'mechonah-water');
}

/**
 * Ralbag (I Melachim 7:27–38): taller 4 × 4 × 3-amah open-frame cubic bronze box carriages with
 * recessed round bronze basins seated inside the open top frame and corner chariot wheels.
 */
function mechonosRalbag(w: Workshop, places: readonly { at: V3; yaw: number }[]): void {
  const { m } = w;
  const turned = (pts: Profile, seg: number): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  const mechBronze = w.noPointLights(m.bronze);
  const mechRelief = w.noPointLights(m.bronzeRelief);
  const stand = (fine: 0 | 1 | 2): Version['parts'] => shapesOf((add) => {
    const of = <T>(list: readonly [T, T, T]): T => list[fine];
    const bronze = (g: THREE.BufferGeometry): void => add(mechBronze, g);
    const cast = (g: THREE.BufferGeometry): void => add(mechRelief, g);
    // Four tall cubic corner posts rising a full 3 amos (y = 0.75..3.75) above the corner axles.
    for (const sx of signs) {
      for (const sz of signs) {
        bronze(block(0.38, 3.0, 0.38, sx * 1.81, 2.25, sz * 1.81));
        if (fine) {
          bronze(block(0.48, 0.16, 0.48, sx * 1.81, 0.84, sz * 1.81));
          bronze(block(0.50, 0.20, 0.50, sx * 1.81, 3.68, sz * 1.81));
        }
      }
    }
    // Open-frame horizontal bronze box rails (sill, mid-transom, and chased cornice) + vertical frame mullions on all 4 sides.
    for (let f = 0; f < 4; f++) {
      const face = (g: THREE.BufferGeometry): void => bronze(g.rotateY((f * Math.PI) / 2));
      for (const y of [0.92, 2.24, 3.58]) {
        cast(onRelief(block(3.36, 0.28, 0.22, 0, y, 1.84), 2, [0, y, 0]).rotateY((f * Math.PI) / 2));
      }
      if (fine) {
        for (const x of [-0.88, 0, 0.88]) face(block(0.14, 2.52, 0.14, x, 2.25, 1.82));
        // Decorative lower chased border panels leaving upper open-frame bays showing the recessed basin belly.
        cast(onRelief(boss(3.24, 1.06, 0.08, [4]).translate(0, 1.06, 1.74), 8, [0, 2.2, 0]).rotateY((f * Math.PI) / 2));
      }
    }
    // Internal bronze cross-cradle beams supporting the recessed basin inside the open cube.
    bronze(block(3.62, 0.14, 0.22, 0, 2.94, 0));
    bronze(block(0.22, 0.14, 3.62, 0, 2.94, 0));
    bronze(block(3.56, 0.12, 3.56, 0, 0.82, 0));
    // Four corner chariot wheels (1.5 amos diameter) mounted beneath the corner posts.
    for (const sz of [-1.42, 1.42]) bronze(new THREE.CylinderGeometry(0.11, 0.11, 4.52, of([3, 5, 8]), 1, true).rotateZ(Math.PI / 2).translate(0, 0.75, sz));
    for (const sx of signs) {
      for (const sz of [-1.42, 1.42]) {
        const wx = sx * 2.12;
        const [round, spoke] = [of([10, 16, 24]), of([3, 3, 5])];
        bronze(new THREE.TorusGeometry(0.68, 0.08, of([3, 4, 6]), round).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        if (fine === 2) bronze(new THREE.TorusGeometry(0.54, 0.032, 4, 24).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        if (fine) bronze(turned(of([[], [[0.18, -0.12], [0.2, 0.08], [0.001, 0.2]], [[0.001, -0.17], [0.11, -0.16], [0.2, -0.08], [0.2, 0.08], [0.13, 0.15], [0.001, 0.2]]]), of([0, 6, 10])).rotateZ((-sx * Math.PI) / 2).translate(wx, 0.75, sz));
        for (let i = 0; i < 8; i++) bronze(new THREE.CylinderGeometry(0.036, 0.056, 0.52, spoke, 1, true).translate(0, 0.42, 0).rotateX((i / 8) * TAU).translate(wx, 0.75, sz));
      }
    }
    // Recessed round bronze Kiyor basin nested down inside the open 3-amah cubic frame (y = 2.98..4.18).
    cast(reliefLathe(fine ? [
      [0.001, 2.98], [1.18, 3.04], [1.58, 3.26], [1.74, 3.58], [1.84, 3.88], [1.96, 4.06], [1.98, 4.18], [1.90, 4.18], [1.78, 4.04], [1.66, 3.74], [1.34, 3.36], [0.001, 3.20],
    ] : [[1.15, 3.0], [1.60, 3.32], [1.84, 3.85], [1.98, 4.18], [1.76, 3.94]], of([12, 24, 40]), 4, of([2, 3, 3])));
    if (fine === 2) bronze(new THREE.TorusGeometry(1.86, 0.05, 5, 36).rotateX(Math.PI / 2).translate(0, 3.92, 0));
    const spout = new Sculpt();
    spout.tube(spline([v3(0, 3.70, 1.62), v3(0, 3.66, 2.02), v3(0, 3.28, 2.34), v3(0, 2.52, 2.42), v3(0, 2.04, 2.44)], of([4, 7, 12])), (t) => 0.1 - 0.035 * t, of([3, 5, 8]));
    bronze(spout.build());
  });
  flock(w, 'mechonah-ralbag', places.map(({ at, yaw }) => mx(at, [0, yaw, 0])), [{ from: 0, parts: stand(2) }, { from: 13, parts: stand(1) }, { from: 42, parts: stand(0) }], {
    shadow: mergeGeometries([
      block(3.96, 3.0, 3.96, 0, 2.25),
      new THREE.CylinderGeometry(1.96, 1.35, 1.15, 10).translate(0, 3.62, 0),
      ...signs.flatMap((x) => signs.map((z) => new THREE.CylinderGeometry(0.72, 0.72, 0.2, 8).rotateZ(Math.PI / 2).translate(x * 2.12, 0.75, z * 1.42))),
    ], false)!,
  });
  const pool = new THREE.CircleGeometry(1.74, 36).rotateX(-Math.PI / 2);
  batch(w, w.water, pool, places.map(({ at }) => mx([at[0], at[1] + 4.02, at[2]])), 'mechonah-ralbag-water');
}

/** The two cords with the pomegranates, in amos above the foot of the capital. */
const FRUIT_CORDS = [1.02, 1.98] as const;

/**
 * Yachin and Boaz, all of bronze: a shaft 18 amos high and 12 round, and a capital of 5 amos with its bowl, its net,
 * two rows of a hundred pomegranates, and the work of lilies. I Melachim 7:15–22, 7:41–42.
 */
function yachinBoaz(w: Workshop, places: readonly V3[], opts?: { shaftHeight?: number; tag?: string }): void {
  const { m } = w;
  const at = places.map((p) => mx(p));
  const R = 6 / Math.PI;
  const H = opts?.shaftHeight ?? 18;
  const tag = opts?.tag ?? '';
  // The bowl (Gulah) swells out like a bud, and the lilies grow out of it.
  const bowl: Profile = [
    [1.72, H - 0.02], [1.92, H + 0.12], [2.28, H + 0.48], [2.52, H + 1], [2.58, H + 1.5], [2.48, H + 2], [2.2, H + 2.45], [1.84, H + 2.75], [1.62, H + 3], [1.5, H + 3.4], [1.56, H + 4.1], [0.001, H + 4.4],
  ];
  const radius = (h: number): number => {
    const i = Math.max(1, bowl.findIndex(([, y]) => y >= h));
    const [[r0, y0], [r1, y1]] = [bowl[i - 1]!, bowl[i]!];
    return r0 + ((r1 - r0) * (h - y0)) / (y1 - y0);
  };
  /** The middle of a cord round the bowl, `h` above the foot of the capital. */
  const cordRadius = (h: number): number => radius(H + h) + 0.06;
  const ybBronze = w.noPointLights(m.bronze);
  const ybRelief = w.noPointLights(m.bronzeRelief);
  const ybDark = w.noPointLights(m.darkBronze);
  const ybBright = w.noPointLights(m.brightBronze);
  /** `fine` is 2 beside it, 1 from some steps away, and 0 from afar. */
  const pillar = (fine: 0 | 1 | 2): Version['parts'] => shapesOf((add) => {
    const of = <T>(list: readonly [T, T, T]): T => list[fine];
    const turned = (mat: THREE.Material, pts: Profile): void => add(mat, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), of([12, 24, 40])));
    // One picture goes round the shaft, so its bands are 1.7 amos high and 3 amos apart.
    add(ybRelief, reliefLathe([[R, 0], [R * 1.012, 6], [R, 11], [R * 0.95, 15], [R * 0.9, H - 0.68]], of([12, 24, 40]), 1, 0));
    // Low cast-bronze base torus collar & plinth foot seating the shaft cleanly onto the pavement (total height stays 18 + 5 amos).
    add(ybDark, new THREE.CylinderGeometry(R + 0.24, R + 0.30, 0.16, of([12, 24, 40])).translate(0, 0.08, 0));
    add(ybBright, new THREE.TorusGeometry(R + 0.10, 0.12, of([4, 6, 8]), of([12, 24, 40])).rotateX(Math.PI / 2).translate(0, 0.22, 0));
    turned(ybBronze, fine ? [[R * 0.9, H - 0.7], [1.9, H - 0.6], [1.98, H - 0.46], [1.9, H - 0.32], [1.78, H - 0.28], [1.78, H - 0.18], [1.88, H - 0.1], [1.72, H]] : [[R * 0.9, H - 0.7], [1.95, H - 0.4], [1.72, H]]);
    turned(ybDark, fine === 2 ? bowl : bowl.filter((_, i) => i % 2 === 0 || i === bowl.length - 1));
    // Net (Sevachah): chains crossed over the bowl, between two cords.
    const [lo, hi] = [H + 0.3, H + 2.5];
    const net = new Sculpt();
    const steps = of([2, 4, 7]);
    for (const turn of signs) for (let i = 0; i < 16; i++) {
      net.tube(range(steps + 1).map((q) => {
        const h = lo + ((hi - lo) * q) / steps;
        const a = (i / 16 + (turn * q) / steps / 8) * TAU;
        return v3(Math.cos(a) * (radius(h) + 0.05), h, Math.sin(a) * (radius(h) + 0.05));
      }), () => 0.07, of([3, 3, 4]));
    }
    add(ybBright, net.build());
    // Cords close the net above and below, and two more carry the fruit.
    for (const h of [lo, hi, ...FRUIT_CORDS.map((y) => H + y)]) add(ybBright, new THREE.TorusGeometry(cordRadius(h - H), 0.085, of([3, 4, 6]), of([12, 24, 40])).rotateX(Math.PI / 2).translate(0, h, 0));
    // Seven festoons of chain to each capital. I Melachim 7:17.
    if (fine) {
      const chains = new Sculpt();
      const links = of([0, 5, 8]);
      for (let i = 0; i < 7; i++) {
        chains.tube(range(links + 1).map((q) => {
          const a = ((i + q / links) / 7) * TAU;
          return v3(Math.cos(a) * 2.04, H - 0.36 - 0.95 * Math.sin((q / links) * Math.PI), Math.sin(a) * 2.04);
        }), (t, a) => 0.085 * (1 + 0.3 * Math.sin(t * 60 + a * 2)), of([3, 3, 5]));
      }
      add(ybBright, chains.build());
    }
    // Lilies (Maaseh Shoshan): ten petals that open wide and bend over at their tips, and eight that still stand up between them. Each is hollow, with a rib.
    const lily = new Sculpt();
    const [rows, cols] = [of([3, 5, 9]), of([2, 4, 6])];
    for (const { count, base, high, curl, foot, out, bend, wide, phase } of [
      { count: 10, base: 2.35, high: 1.95, curl: 0.7, foot: 1.62, out: 1.9, bend: 1.7, wide: 0.6, phase: 0 },
      { count: 8, base: 2.55, high: 2.45, curl: 0.5, foot: 1.36, out: 1.02, bend: 1.9, wide: 0.56, phase: 0.5 },
    ]) for (let n = 0; n < count; n++) {
      const a = ((n + phase) / count) * TAU;
      const [c, e] = [Math.cos(a), Math.sin(a)];
      for (const side of [0, 0.07]) lily.grid(rows, cols, (i, j, o) => {
        const [t, u] = [i / rows, (j / cols) * 2 - 1];
        const half = wide * Math.sin(Math.PI * (0.14 + 0.85 * t)) ** 0.7;
        // The rib stands out below, and the edges of the petal stand up.
        const reach = foot + out * t ** bend + (0.3 * (1 - u * u) + 0.07 * Math.max(0, 1 - Math.abs(u) * 4)) * (1 - t * 0.55) - side;
        o.x = c * reach - e * u * half;
        o.y = H + base + high * Math.sin(t * Math.PI * curl);
        o.z = e * reach + c * u * half;
      }, { outward: v3(side ? -c : c, 0, side ? -e : e) });
    }
    add(ybBright, lily.build());
  });
  flock(w, `yachin-boaz${tag}`, at, [{ from: 0, parts: pillar(2) }, { from: 15, parts: pillar(1) }, { from: 75, parts: pillar(0) }]);
  // "Two hundred pomegranates in rows round about" each capital, a hundred on each of two cords. Each second one hangs lower, so that all
  // have room. They are cast in pairs, one on a short stem and one on a long stem. Both stems start in the cord itself.
  const apart = TAU / 100;
  const drops = [0.08, 0.24] as const;
  const grip = 0.07; // the stem starts this far out from the middle of the cord, inside its bronze
  const body = 0.105;
  /** Two fruits side by side on the cord, each on its own stem. */
  const pair = (one: (drop: number) => THREE.BufferGeometry): THREE.BufferGeometry => {
    const r = cordRadius(FRUIT_CORDS[0]) + grip;
    return mergeGeometries(drops.map((drop, n) => one(drop).translate(r, 0, 0).rotateY(-n * apart).translate(-r, 0, 0)))!;
  };
  const turned = (sides: number, line: Profile) => (drop: number): THREE.BufferGeometry =>
    new THREE.LatheGeometry([...line, [0.02, drop + 0.03] as const].map(([x, y]) => new THREE.Vector2(x, y - drop)), sides);
  const fruit = pair(turned(8, [[0.001, -0.36], [0.055, -0.3], [0.03, -0.25], [body, -0.17], [body, -0.07], [0.04, 0]]));
  const farFruit = pair(turned(4, [[0.001, -0.36], [0.12, -0.13], [0.03, 0]]));
  const hung = places.flatMap(([x, y, z]) => FRUIT_CORDS.flatMap((h, row) => {
    const r = cordRadius(h) + grip;
    // Below the upper cord the bowl still swells, so the stems lean out along it until the fruit lies clear of the bronze.
    const lean = Math.max(0, ...drops.map((drop) => {
      const down = drop + 0.12;
      return Math.atan2(radius(H + h - down) + body + 0.03 - r, down);
    }));
    return range(50).map((i) => {
      const a = (2 * i + row / 2) * apart;
      return mx([x + Math.cos(a) * r, y + H + h, z + Math.sin(a) * r], [0, -a, 0]).multiply(new THREE.Matrix4().makeRotationZ(lean));
    });
  }));
  // The bowl throws the shadow. That of the fruit would not be seen.
  batch(w, ybBright, fruit, hung, `yachin-boaz-pomegranates${tag}`, { shadow: null, far: [{ shape: farFruit, from: 24 }] });
}

/**
 * A capital as the kings of Yehudah had it on their buildings: two volutes that grow out of a triangle, under a flat slab. Such stones were found at
 * Ramat Rachel and in the city of David. It is 2.3 wide and 1.15 high, and stands out 0.4 from the wall at z = 0.
 */
const voluteCapital = (stone: THREE.Material): Assemble => (add) => {
  const scrolls = new Sculpt();
  for (const s of signs) {
    scrolls.tube([v3(s * 0.1, 0, 0.14), ...range(23).map((i) => {
      const t = i / 22;
      const [a, r] = [((-100 + 470 * t) * Math.PI) / 180, lerp(0.42, 0.08, t ** 0.85)];
      return v3(s * (0.6 + Math.cos(a) * r), 0.5 + Math.sin(a) * r, 0.14);
    })], (t) => lerp(0.1, 0.06, t), 6, { domeEnd: true });
  }
  for (const g of [
    scrolls.build().scale(1, 1, 1.6), new THREE.ExtrudeGeometry(polygon([[-0.22, 0], [0.22, 0], [0, 0.78]]), { depth: 0.28, bevelEnabled: false }),
    block(2.3, 0.18, 0.44, 0, 1.06, 0.2), block(1.3, 0.14, 0.4, 0, -0.07, 0.18), block(1.9, 0.96, 0.1, 0, 0.5, 0.03),
  ]) add(stone, g);
};

/**
 * A gate in the wall of a court, which is `x0` to `x1` thick: two piers of dressed stone, beams of cedar over them, and two leaves plated with bronze,
 * which stand open into the court. II Divrei HaYamim 4:9. `half` is half the width of the way through, and `high` its height.
 */
function courtGate(w: Workshop, x0: number, x1: number, y: number, half: number, high: number): void {
  const { kit: k, m } = w;
  const thick = 3.4;
  for (const s of signs) {
    const side = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, out: number): void =>
      k.slab(mat, x0 - out, x1 + out, lo, hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
    side(m.limestone, half, half + thick, y, high + 1.6, 0.5);
    side(m.limestone, half, half + thick + 0.3, y, y + 0.9, 0.8);
    side(m.cedar, half - 0.4, half + thick + 0.4, high + 1.6, high + 2, 0.9);
  }
  const n = Math.max(2, Math.round((x1 - x0 + 1) / 1.5));
  for (let i = 0; i < n; i++) {
    const x = lerp(x0 + 0.1, x1 - 0.1, i / (n - 1));
    k.slab(m.cedar, x - 0.5, x + 0.5, high, high + 1.1, -half - 0.1, half + 0.1);
  }
  k.slab(m.limestone, x0 + 0.1, x1 - 0.1, high + 1.1, high + 1.6, -half, half);
  k.slab(m.cedar, x0 - 0.4, x1 + 0.4, high + 1.6, high + 1.95, -half + 0.4, half - 0.4);
  openLeaves(w, m.bronze, x0, y, half, high - 0.3, m.bronzeRelief);
}

/** Vessels of bronze for the altar, on the ground beside its ramp: pots, shovels, forks, and bowls on a table of stone. I Melachim 7:45, II Divrei HaYamim 4:16. */
function altarVessels(w: Workshop, x: number, y: number, z: number): void {
  const { m } = w;
  fine(w, 'altar vessels', 70, (kit) => {
    for (const [dx, dz, r] of [[-3.2, 4.6, 1], [-0.9, 5.4, 0.85], [1.5, 4.4, 1.1], [3.6, 5.5, 0.75]] as const) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + dx;
        kit.rod(m.bronze, [x + dx + Math.cos(a) * r * 0.75, y, z + dz + Math.sin(a) * r * 0.75], [x + dx + Math.cos(a) * r * 0.7, y + r * 0.7, z + dz + Math.sin(a) * r * 0.7], 0.08 * r, 6);
      }
      kit.lathe(m.bronze, x + dx, y + r * 0.35, z + dz, [[0, 0], [0.6, 0.08], [0.95, 0.5], [1, 0.95], [0.86, 1.35], [0.98, 1.5], [0.98, 1.58], [0.8, 1.5], [0.8, 1.3], [0, 1.2]].map(([q, h]) => [q! * r, h! * r] as const), 18);
      for (const s of signs) kit.add(m.bronze, new THREE.TorusGeometry(0.22 * r, 0.045 * r, 5, 10).translate(x + dx + s * r * 1.06, y + r * 1.6, z + dz), false);
    }
    // A table of stone with two rows of bowls.
    kit.slab(m.limestone, x - 3.4, x + 3.4, y + 1.5, y + 1.8, z - 0.9, z + 0.9);
    for (const s of signs) kit.slab(m.limestone, x + s * 2.6 - 0.35, x + s * 2.6 + 0.35, y, y + 1.5, z - 0.7, z + 0.7);
    for (let i = 0; i < 7; i++) for (const s of signs) kit.lathe(m.bronze, x - 2.85 + i * 0.95, y + 1.8, z + s * 0.45, [[0, 0.02], [0.16, 0], [0.2, 0.05], [0.36, 0.2], [0.4, 0.34], [0.34, 0.2], [0, 0.08]], 12);
    // Shovels and forks lean on a rail.
    for (const s of signs) kit.rod(m.cedar, [x + s * 3, y, z + 2.2], [x + s * 3, y + 2.3, z + 2.2], 0.11, 6);
    kit.rod(m.cedar, [x - 3.3, y + 2.2, z + 2.2], [x + 3.3, y + 2.2, z + 2.2], 0.09, 6);
    for (let i = 0; i < 7; i++) {
      const u = x - 2.6 + i * 0.87;
      kit.rod(m.bronze, [u, y + 0.5, z + 3], [u, y + 3.1, z + 1.95], 0.055, 6);
      if (i % 2) for (const e of [-1, 0, 1]) kit.rod(m.bronze, [u + e * 0.16, y, z + 3.2], [u + e * 0.12, y + 0.55, z + 2.98], 0.035, 5);
      else {
        kit.add(m.bronze, block(0.62, 0.7, 0.06).rotateX(-0.38).translate(u, y + 0.33, z + 3.07), false);
        for (const e of signs) kit.add(m.bronze, block(0.06, 0.7, 0.2).rotateX(-0.38).translate(u + e * 0.3, y + 0.35, z + 2.98), false);
      }
    }
  });
}

/**
 * The consecrated 500 × 500 amah Har HaBayis around Shlomo's Great Court: dressed stone ways east and south,
 * bare trodden earth, and a perimeter fieldstone wall. Strictly without trees on Har HaBayis (Devarim 16:21;
 * Rambam, Hilchos Avodah Zarah 6:9).
 */
function hillOfMoriah(w: Workshop, court: Area): void {
  const { kit: k, m } = w;
  const [, x1, , z1] = court;
  const eastWay: Area = [x1, 249.5, -8, 8];
  const southWay: Area = [-10, 10, z1, 249.5];
  openMount(w, 0.02, [court, eastWay, southWay], [[246, 0], [0, 246], [20, -246], [-246, 0]], 830, 0);
  k.slab(m.fieldstone, eastWay[0], eastWay[1], 0, 0.03, eastWay[2], eastWay[3]);
  k.slab(m.fieldstone, southWay[0], southWay[1], 0, 0.03, southWay[2], southWay[3]);
  const gap = (c: number, half: number): Hole => ({ a: c - half, b: c + half, y0: 0, y1: 99 });
  k.ring(m.drystone, -246.5, 246.5, -246.5, 246.5, 3, 0, 4.2, { e: [gap(0, 8)], s: [gap(0, 8)], n: [gap(20, 5)], w: [gap(0, 5)] });
  // Broad dressed-stone steps descending from all four gate openings (y = 0) down to the Square approach terrace (y = -3.5).
  const gateOpts = { cheeks: true, jambMaterial: m.limestone } as const;
  gateSteps(new Face(k, [246.5, 0, 0], EAST), m.drystone, 8, 3, 3.5, () => 1.3, gateOpts);
  gateSteps(new Face(k, [0, 0, 246.5], SOUTH), m.drystone, 8, 3, 3.5, () => 1.3, gateOpts);
  gateSteps(new Face(k, [20, 0, -246.5], NORTH), m.drystone, 5, 3, 3.5, () => 1.3, gateOpts);
  gateSteps(new Face(k, [-246.5, 0, 0], WEST), m.drystone, 5, 3, 3.5, () => 1.3, gateOpts);
}

/** Gild the wooden frames on these copies only. The original meshes belong to the shared model. */
function gildedDoors(w: Workshop, at: V3, { source, gold = false }: { source?: string; gold?: boolean } = {}): void {
  const { room } = w.store;
  const doors = w.exhibit(w.store.parts('Ulam: heichal_doors'), [-66, 10, 0], { at }, 1, source);
  doors.traverse(o => {
    // Shlomo overlaid the whole House with gold (I Melachim 6:22). The bare stone behind the doors is told of the Second House.
    if (gold && o.name === 'heichal-wall-behind-doors') o.visible = false;
    if (!isMesh(o)) return;
    const gild = (m: THREE.Material): THREE.Material => m === room.cedar || m === w.m.cedar ? room.gold : m;
    o.material = Array.isArray(o.material) ? o.material.map(gild) : gild(o.material);
  });
}

function buildRishon(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Rishon');
  const { kit: k, m } = w;
  const { room } = store;
  const L = ERA_LAYOUT.bayis_rishon;
  const ic = L.innerCourt;
  const oc = L.outerCourt;
  const { x0: hx0, x1: hx1, height: H } = L.house;
  const court = 0.06;
  const floor = 0.08;

  // --- Courts: pavement and walls of three rows of hewn stone and a row of cedar beams ------
  w.about('azarah', () => {
    k.slab(m.flagstone, oc.x0 - 4, oc.x1 + 4, 0, 0.03, oc.z0 - 4, oc.z1 + 4);
    k.slab(m.pave, ic.x0 - 3, ic.x1 + 3, 0.03, court, ic.z0 - 3, ic.z1 + 3);
    beamedWall(w, ic.x0, ic.x1, ic.z0, ic.z1, 3, 2, { e: [{ a: -5, b: 5, y0: 0, y1: 99 }] });
    courtGate(w, ic.x1, ic.x1 + 3, 0.03, 5, 8);
  });
  w.about('outer_wall', () => {
    beamedWall(w, oc.x0, oc.x1, oc.z0, oc.z1, 4, 2.5, { e: [{ a: -8, b: 8, y0: 0, y1: 99 }] });
    courtGate(w, oc.x1, oc.x1 + 4, 0, 8, 10);
    hillOfMoriah(w, [oc.x0 - 4, oc.x1 + 4, oc.z0 - 4, oc.z1 + 4]);
  });
  // Volutes on the piers of both gates, and over the two corners of the Ulam.
  w.about('rishon_sanctuary_yatzia', () => {
    for (const s of signs) {
      const f = new Face(k, [-58, 0, s * 13], EAST);
      f.box(m.limestone, -1.9, 1.9, 0, 26.3, 0, 0.4);
      f.box(m.limestone, -2.3, 2.3, 0, 1.2, 0, 0.65);
    }
    const gates = [[ic.x1 - 0.5, WEST, 6.7, 8, 1.35], [ic.x1 + 3.5, EAST, 6.7, 8, 1.35], [oc.x1 - 0.5, WEST, 9.7, 10, 1.35], [oc.x1 + 4.5, EAST, 9.7, 10, 1.35], [-58, EAST, 13, 26.6, 2.3]] as const;
    const capStone = w.noPointLights(m.limestone);
    repeated(w, 'volute capitals', gates.flatMap(([x, yaw, z, y, size]) => signs.map((s) => mx([x, y, s * z], [0, yaw, 0], [size, size, size]))), voluteCapital(capStone), {
      from: 70,
      build: (add) => {
        for (const s of signs) add(capStone, new THREE.CylinderGeometry(0.46, 0.46, 0.28, 8).rotateX(Math.PI / 2).translate(s * 0.6, 0.5, 0.14));
        add(capStone, boss(2.3, 0.18, 0.42, [0, 1, 2, 3, 4]).translate(0, 0.97, 0));
        add(capStone, boss(0.9, 0.6, 0.24, [0, 1, 4]));
      },
    });
  });
  for (const s of signs) w.person(`usher-${s}`, [30, 0.03, s * 4], EAST);

  // --- The House: 60 × 20 × 30, windows, and gold within -------------------------------------
  /** The Devir ends at its partition wall. Its side walls are faced with 0.18 of relief, and the stone behind starts at 10.18. */
  const DEVIR_WALL_X = -114.5;
  const DEVIR_BACKING = 10.18;
  const DEVIR_RELIEF_TOP = 20;
  const windows: Hole[] = range(5).map((i) => ({ a: -111.5 + 8 * i, b: -108.5 + 8 * i, y0: 20, y1: 26 }));
  const outerWindows = windows.map(h => ({ ...h, a: h.a - 1, b: h.b + 1 }));
  w.about('rishon_sanctuary_yatzia', () => {
    // Within the Devir the gold relief is 0.18 thick and its face is at 10 amos, so that the two Keruvim of Shlomo, five amos
    // from the middle and ten across the wings, touch it with their tips. The stone behind it begins where the relief ends.
    k.wall(m.limestone, 'x', hx0, -134, 10, 16, 0, H);
    k.wall(m.limestone, 'x', hx0, -134, -16, -10, 0, H);
    k.wall(m.limestone, 'x', -134, DEVIR_WALL_X + 0.02, DEVIR_BACKING, 16, 0, DEVIR_RELIEF_TOP);
    k.wall(m.limestone, 'x', -134, DEVIR_WALL_X + 0.02, -16, -DEVIR_BACKING, 0, DEVIR_RELIEF_TOP);
    k.wall(m.limestone, 'x', -134, DEVIR_WALL_X + 0.02, 10, 16, DEVIR_RELIEF_TOP, H);
    k.wall(m.limestone, 'x', -134, DEVIR_WALL_X + 0.02, -16, -10, DEVIR_RELIEF_TOP, H);
    k.wall(m.limestone, 'x', DEVIR_WALL_X - 0.02, hx1 + 0.02, 10, 16, 0, H, outerWindows);
    k.wall(m.limestone, 'x', DEVIR_WALL_X - 0.02, hx1 + 0.02, -16, -10, 0, H, outerWindows);
    k.wall(m.limestone, 'z', -10, 10, hx0, -134, 0, H);
    k.wall(m.limestone, 'z', -10, 10, -74, hx1, 0, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
    for (const s of signs) {
      const f = s * 16;
      // Shkufim atumim (Menachos 86b): three amos inside, five outside, four at the lattice.
      for (const h of outerWindows) {
        for (const side of signs) {
          const edge = side < 0 ? h.a : h.b;
          const reveal = new THREE.Shape();
          reveal.moveTo(edge, s * 10);
          reveal.lineTo(edge - side, s * 10);
          reveal.lineTo(edge, f);
          k.add(room.gold, new THREE.ExtrudeGeometry(reveal, { depth: h.y1 - h.y0, bevelEnabled: false })
            .rotateX(-Math.PI / 2).translate(0, h.y0, 0));
        }
        const out = (a: number, b: number, y0: number, y1: number, d: number): void => k.slab(m.cedar, a, b, y0, y1, Math.min(f, f + s * d), Math.max(f, f + s * d));
        out(h.a - 0.6, h.a, h.y0 - 0.4, h.y1 + 0.4, 0.3);
        out(h.b, h.b + 0.6, h.y0 - 0.4, h.y1 + 0.4, 0.3);
        out(h.a - 0.6, h.b + 0.6, h.y1, h.y1 + 0.5, 0.45);
        out(h.a - 0.6, h.b + 0.6, h.y0 - 0.5, h.y0, 0.45);
        for (let i = 1; i < 4; i++) k.slab(room.gold, h.a + 0.5 + i - 0.06, h.a + 0.5 + i + 0.06, h.y0, h.y1, s * 13 - 0.06, s * 13 + 0.06);
        for (let i = 1; i < 6; i++) k.slab(room.gold, h.a + 0.5, h.b - 0.5, h.y0 + i - 0.05, h.y0 + i + 0.05, s * 13 - 0.05, s * 13 + 0.05);
      }
      k.slab(m.limestone, hx0 - 0.2, -57.8, H - 1.2, H - 0.5, Math.min(f, f + s * 0.45), Math.max(f, f + s * 0.45));
    }
    // Ralbag (I Melachim 6:4): warm translucent alabaster/crystal panes sealing the Bayis Rishon clerestory windows (FrontSide only).
    w.variant('rishon-windows-sealed', false, () => {
      const vk = w.kit;
      const alabaster = w.ownMaterial(eraSurface({
        name: 'era-rishon-alabaster-glazing',
        color: '#f7e5be',
        emissive: '#e8ba62',
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.05,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        side: THREE.FrontSide,
      }));
      for (const s of signs) {
        const zPane = s * 13.16;
        for (const h of outerWindows) {
          // Thin 3D FrontSide slab (visible cleanly from both inside and outside without DoubleSide) clear of the s * 13 gold lattice.
          vk.slab(alabaster, h.a + 0.48, h.b - 0.48, h.y0 + 0.04, h.y1 - 0.04, zPane - 0.04, zPane + 0.04, false);
          // Delicate gilded glazing perimeter frame locking the alabaster pane into the splayed embrasure.
          vk.slab(room.gold, h.a + 0.44, h.a + 0.54, h.y0, h.y1, zPane - 0.06, zPane + 0.06);
          vk.slab(room.gold, h.b - 0.54, h.b - 0.44, h.y0, h.y1, zPane - 0.06, zPane + 0.06);
          vk.slab(room.gold, h.a + 0.44, h.b - 0.44, h.y0, h.y0 + 0.08, zPane - 0.06, zPane + 0.06);
          vk.slab(room.gold, h.a + 0.44, h.b - 0.44, h.y1 - 0.08, h.y1, zPane - 0.06, zPane + 0.06);
        }
      }
    });
    // --- Yatzi'a: three storeys, 5, 6 and 7 amos wide inside a plumb outer wall (|z| = 23, west = hx0 - 7) as the House wall steps inward by 1 amah per storey (I Melachim 6:5–10; no wood projecting outside per Tamid 28b / Rambam BHB 1:9).
    const ends: THREE.Matrix4[] = [];
    const slits: THREE.Matrix4[] = [];
    const out = 23;
    const west = hx0 - 7;
    for (let i = 0; i < 3; i++) {
      const y0 = i * 5;
      const y1 = y0 + 5;
      for (const s of signs) {
        const [za, zb] = s < 0 ? [-out, -16] : [16, out];
        k.slab(m.limestone, west, hx1 + 0.02, y0, y1 - 0.55, za, zb);
        // Subtle recessed stone string-course marking each 5-amah storey ledge (flush cedar beams seated inside the wall, zero outward wood projection).
        k.slab(m.ashlar, west + 0.06, hx1 + 0.02, y1 - 0.55, y1, za + (s < 0 ? 0.06 : 0), zb - (s < 0 ? 0 : 0.06));
        for (let x = west + 1; x < hx1 - 0.6; x += 2) ends.push(mx([x, y1 - 0.32, s * (out - 0.28)]));
        for (let x = west + 4; x < hx1 - 4; x += 8) if (!(s > 0 && i === 0 && Math.abs(x + 89) < 4)) slits.push(mx([x, y0 + 2.5, s * out]));
      }
      k.slab(m.limestone, west, hx0, y0, y1 - 0.55, -16, 16);
      k.slab(m.ashlar, west + 0.06, hx0, y1 - 0.55, y1, -16, 16);
      for (let z = -15; z <= 15; z += 2) ends.push(mx([west + 0.28, y1 - 0.32, z], [0, Math.PI / 2, 0]));
      for (const z of [-10, 0, 10]) slits.push(mx([west, y0 + 2.5, z], [0, Math.PI / 2, 0]));
    }
    // Stone roof coping sealing the plumb Yatzi'a terrace at y = 15..15.35.
    for (const s of signs) k.slab(m.ashlar, west - 0.08, hx1 + 0.02, 15.0, 15.32, s < 0 ? -out - 0.08 : 16, s < 0 ? -16 : out + 0.08);
    k.slab(m.ashlar, west - 0.08, hx0, 15.0, 15.32, -16, 16);
    const slitDark = w.noPointLights(m.dark);
    const slitStone = w.noPointLights(m.limestone);
    batch(w, w.noPointLights(m.cedar), block(0.45, 0.32, 0.45), ends, 'yatzia-beam-ends');
    repeated(w, 'yatzia-window', slits, (add) => {
      add(slitDark, block(0.5, 1.7, 0.06));
      for (const d of signs) add(slitStone, block(0.2, 2.1, 0.24, d * 0.35));
      for (const d of signs) add(slitStone, block(0.9, 0.2, 0.3, 0, d * 0.95));
    }, undefined, { shadow: null });
    // The entrance to the side chambers, flush in the plumb south outer wall (z = 23; I Melachim 6:8).
    k.slab(m.cedar, -90.4, -87.6, 0.1, 3.9, out, out + 0.10);
    for (const d of signs) k.slab(m.limestone, -89 + d * 1.75 - 0.35, -89 + d * 1.75 + 0.35, 0, 4.1, out, out + 0.35);
    k.slab(m.limestone, -91.3, -86.7, 4.0, 4.3, out, out + 0.4);
    // SE Yatzi'a stairwell bay (x = -78..-70, z = 23..25.35, clear of Mechonot at z >= 25.84 and Yatzi'a slits):
    // Rashi (I Melachim 6:8): spiral stone & cedar lulim stairwell drum vs. Radak/Ralbag: straight nested cedar stair flights with landings.
    w.variant('rishon-yatzia-spiral', true, () => {
      const sk = w.kit;
      const cx = -74.0;
      const cz = out;
      const rOut = 2.30;
      const rIn = 1.78;
      const stairStone = w.noPointLights(m.limestone);
      const stairTrim = w.noPointLights(m.ashlar);
      const stairCedar = w.noPointLights(m.cedar);
      const stairDark = w.noPointLights(m.dark);
      // Half-round stone turret drum plinth, storey string rings (y = 5, 10, 15), and domed turret cap.
      const semiRing = (r0: number, r1: number, y0: number, y1: number, a0 = 0, a1 = Math.PI): THREE.BufferGeometry => {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, r1, a0, a1, false);
        shape.absarc(0, 0, r0, a1, a0, true);
        shape.closePath();
        return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 16 })
          .rotateX(Math.PI / 2)
          .translate(cx, y1, cz);
      };
      // Recessed dark cylindrical stairwell cavity inside the south turret drum.
      sk.add(stairDark, new THREE.CylinderGeometry(rIn - 0.04, rIn - 0.04, 15.1, 16, 1, false, -Math.PI / 2, Math.PI).translate(cx, 7.6, cz), false);
      // Base stone threshold plinth & three storey cornice rings.
      sk.add(stairTrim, semiRing(rIn - 0.06, rOut + 0.14, court, 0.45));
      for (const sy of [4.85, 9.85, 14.85]) sk.add(stairTrim, semiRing(rIn, rOut + 0.14, sy, sy + 0.48));
      // Four curved stone drum piers framing open vertical arched bays so the spiral lulim steps are clearly visible.
      for (const [a0, a1] of [[0, 0.36], [0.92, 1.28], [1.86, 2.22], [2.78, Math.PI]] as const) {
        sk.add(stairStone, semiRing(rIn, rOut, 0.45, 15.33, a0, a1));
      }
      // Solid parapet drum & shallow conical stone cap crowning the spiral stairwell tower.
      sk.add(stairStone, semiRing(0.01, rOut + 0.06, 15.33, 16.35));
      sk.add(stairTrim, semiRing(0.01, rOut + 0.22, 16.35, 16.65));
      sk.add(stairTrim, new THREE.ConeGeometry(rOut + 0.08, 0.85, 18, 1, false, -Math.PI / 2, Math.PI).translate(cx, 17.08, cz));
      // Central upright cedar newel column + 24 winding cedar spiral lulim treads ascending from court to y = 14.9.
      sk.cyl(stairCedar, cx, court, cz + 0.18, 0.24, 15.2, 10);
      for (let i = 0; i < 24; i++) {
        const ang = 0.22 + ((i % 10) / 9) * (Math.PI - 0.44);
        const stepY = 0.45 + i * 0.60;
        const tread = new THREE.BoxGeometry(1.52, 0.18, 0.46)
          .translate(0.92, 0, 0)
          .rotateY(-ang)
          .translate(cx, stepY, cz + 0.12);
        sk.add(stairCedar, tread);
      }
    });
    w.variant('rishon-yatzia-nested', false, () => {
      const nk = w.kit;
      const x0 = -78.0;
      const x1 = -70.0;
      const z0 = out;
      const z1 = out + 2.30;
      const stairStone = w.noPointLights(m.limestone);
      const stairTrim = w.noPointLights(m.ashlar);
      const stairCedar = w.noPointLights(m.cedar);
      const stairDark = w.noPointLights(m.dark);
      // Open-front rectangular stone loggia bay housing three straight nested cedar stair flights.
      nk.slab(stairTrim, x0 - 0.12, x1 + 0.12, court, 0.42, z0, z1 + 0.12);
      nk.slab(stairStone, x0, x0 + 0.92, 0.42, 15.4, z0, z1);
      nk.slab(stairStone, x1 - 0.92, x1, 0.42, 15.4, z0, z1);
      nk.slab(stairDark, x0 + 0.92, x1 - 0.92, 0.42, 15.0, z0 + 0.02, z0 + 0.14, false);
      // Storey fascia lintels & upper roof parapet crowning the nested stair bay.
      for (const sy of [4.85, 9.85, 14.85]) nk.slab(stairTrim, x0 - 0.10, x1 + 0.10, sy, sy + 0.45, z1 - 0.34, z1 + 0.12);
      nk.slab(stairStone, x0 - 0.06, x1 + 0.06, 15.30, 16.05, z0, z1 + 0.06);
      nk.slab(stairTrim, x0 - 0.18, x1 + 0.18, 16.05, 16.35, z0 - 0.06, z1 + 0.18);
      // Intermediate ashlar landings at 2nd storey (y = 5.0, east) and 3rd storey (y = 10.0, west).
      nk.slab(stairTrim, x1 - 2.15, x1 - 0.92, 4.72, 5.02, z0 + 0.14, z1 - 0.22);
      nk.slab(stairTrim, x0 + 0.92, x0 + 2.15, 9.72, 10.02, z0 + 0.14, z1 - 0.22);
      // Three straight nested zig-zag cedar stair flights (W->E, E->W, W->E) with stringers & handrails.
      const buildFlight = (fx0: number, fx1: number, fy0: number, fy1: number, fz0: number, fz1: number): void => {
        const steps = 9;
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps;
          const t1 = (i + 1) / steps;
          const sx0 = lerp(fx0, fx1, t0);
          const sx1 = lerp(fx0, fx1, t1);
          const sy = lerp(fy0, fy1, t1);
          nk.slab(stairCedar, Math.min(sx0, sx1), Math.max(sx0, sx1), sy - 0.26, sy, fz0, fz1);
        }
        nk.rod(stairCedar, [fx0, fy0 + 0.12, fz1 - 0.06], [fx1, fy1 + 0.12, fz1 - 0.06], 0.11, 6);
        nk.rod(stairCedar, [fx0, fy0 + 1.15, fz1 - 0.06], [fx1, fy1 + 1.15, fz1 - 0.06], 0.075, 6);
      };
      buildFlight(x0 + 1.05, x1 - 2.15, 0.42, 5.0, z0 + 0.24, z1 - 0.36);
      buildFlight(x1 - 2.15, x0 + 2.15, 5.0, 10.0, z0 + 0.24, z1 - 0.36);
      buildFlight(x0 + 2.15, x1 - 1.05, 10.0, 14.85, z0 + 0.24, z1 - 0.36);
    });
    // --- Ulam, 20 wide and 10 deep, overlaid within with pure gold (II Divrei HaYamim 3:4; I Melachim 6:22).
    k.wall(m.limestone, 'x', -68, -58, 10, 16, 0, H);
    k.wall(m.limestone, 'x', -68, -58, -16, -10, 0, H);
    for (const s of signs) k.slab(room.gold, -67.96, -58.04, 0.12, H - 0.1, s < 0 ? -10.0 : 9.90, s < 0 ? -9.90 : 10.0);
    k.wall(room.gold, 'z', -10, 10, -68.02, -67.92, 0.12, H - 0.1, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
    for (const s of signs) k.slab(m.ashlar, -68.2, -57.6, H - 0.7, H, s < 0 ? -16.45 : 15.85, s < 0 ? -15.85 : 16.45);
    k.slab(m.ashlar, -58.2, -57.5, H - 0.7, H, -16.45, 16.45);
    k.slab(m.limestone, -68, -57, court, 0.12, -10, 10);
  });
  // Monumental 120-amah Ulam tower facade (II Divrei HaYamim 3:4; Radak; Ralbag; Metzudos).
  w.variant('rishon-ulam-120', false, () => {
    const vk = w.kit;
    w.about('rishon_ulam_120', () => {
      const topY = 120;
      const ulamGold = w.noPointLights(m.gold);
      const ulamStone = w.noPointLights(m.limestone);
      const ulamTrim = w.noPointLights(m.ashlar);
      const ulamCedar = w.noPointLights(m.cedar);
      // Hollow upper tower walls rising cleanly above the 30-amah Ulam roof (x = -68..-58, z = -16..16).
      vk.wall(ulamStone, 'x', -68, -58, 10, 16, H, topY);
      vk.wall(ulamStone, 'x', -68, -58, -16, -10, H, topY);
      vk.wall(ulamStone, 'z', -10, 10, -68, -64.5, H, topY);
      vk.wall(ulamStone, 'z', -10, 10, -60.5, -58, H, topY, [
        { a: -3.2, b: 3.2, y0: 44, y1: 54 },
        { a: -3.2, b: 3.2, y0: 72, y1: 82 },
        { a: -2.8, b: 2.8, y0: 98, y1: 108 },
      ]);
      // Subtle recessed cedar & gold window frames along the towering east facade.
      for (const [wy0, wy1, wh] of [[44, 54, 3.2], [72, 82, 3.2], [98, 108, 2.8]] as const) {
        vk.slab(ulamCedar, -60.8, -60.3, wy0, wy1, -wh, wh);
        for (const s of signs) vk.slab(ulamGold, -58.2, -57.6, wy0 - 0.5, wy1 + 0.5, s * wh - 0.45, s * wh + 0.45);
        vk.slab(ulamGold, -58.2, -57.5, wy1, wy1 + 0.85, -wh - 0.8, wh + 0.8);
      }
      // Corner ashlar pilasters + golden belt cornices at 60, 90, and 118 amos.
      for (const s of signs) {
        vk.slab(ulamTrim, -68.4, -57.5, H, topY, s < 0 ? -16.5 : 14.3, s < 0 ? -14.3 : 16.5);
      }
      for (const cy of [60, 90, 118]) {
        vk.slab(ulamGold, -68.6, -57.3, cy, cy + 1.2, -16.8, 16.8);
      }
      // Golden crown parapet & crenellations crowning y = 120..122.6.
      vk.ring(ulamGold, -68.2, -57.8, -16.2, 16.2, 1.0, topY, topY + 1.4);
      for (let z = -15; z <= 15; z += 3.0) {
        vk.slab(ulamGold, -58.4, -57.6, topY + 1.4, topY + 2.6, z - 0.75, z + 0.75);
        vk.slab(ulamGold, -68.4, -67.6, topY + 1.4, topY + 2.6, z - 0.75, z + 0.75);
      }
      for (const s of signs) {
        for (let x = -67; x <= -59; x += 2.6) {
          vk.slab(ulamGold, x - 0.65, x + 0.65, topY + 1.4, topY + 2.6, s < 0 ? -16.4 : 15.6, s < 0 ? -15.6 : 16.4);
        }
      }
      // Upper dressed-stone roof deck sealing the optional tower crown.
      vk.slab(ulamStone, -67.8, -58.2, topY - 0.6, topY + 0.2, -15.8, 15.8);
    });
  });
  w.about('lebanon_cedar', () => {
    w.roof((rk) => {
      // Main House roof (hx0..-68): interior cedar roof beams (Melachim I 6:9) topped by stone terrace & Ma'akeh parapet.
      rk.slab(m.cedar, hx0 + 0.2, -68.0, H, H + 0.45, -15.8, 15.8);
      rk.slab(m.limestone, hx0 - 0.25, -68.0, H + 0.45, H + 1.0, -16.25, 16.25);
      rk.ring(m.limestone, hx0 + 0.2, -68.2, -15.8, 15.8, 0.7, H + 1.0, H + 2.2);
      rk.ring(m.shish, hx0 + 0.14, -68.14, -15.86, 15.86, 0.82, H + 2.2, H + 2.45);
      // 30-amah Ulam roof & parapet (x = -68..-58.2): hidden when rishon-ulam-120 tower rises above y = 30.
      w.variant('rishon-ulam-30', true, () => {
        const uk = w.kit;
        uk.slab(m.cedar, -68.0, -58.2, H, H + 0.45, -15.8, 15.8);
        uk.slab(m.limestone, -68.0, -57.75, H + 0.45, H + 1.0, -16.25, 16.25);
        uk.ring(m.limestone, -67.8, -58.2, -15.8, 15.8, 0.7, H + 1.0, H + 2.2);
        uk.ring(m.shish, -67.86, -58.14, -15.86, 15.86, 0.82, H + 2.2, H + 2.45);
      });
    });
  });
  // Live-probe metallic gold clones for Shlomo's Heichal & Devir (I Melachim 6:21–22), lit by real room fill lights.
  const cloneWarmGold = (
    base: THREE.Material,
    env: number,
    _emissiveIntensity: number,
    tag: string,
    opts?: { maxMetalness?: number; maxRoughness?: number; minRoughness?: number; normalScale?: number; aoMapIntensity?: number; flat?: boolean },
  ): THREE.Material => {
    const src = base as THREE.MeshStandardMaterial;
    const copy = w.ownMaterial(copyProgram(src.clone(), src));
    copy.name = `${src.name} (${tag})`;
    // Earlier-era relief panels & wall slabs carry no vertex-color attribute; clear `vertexColors` inherited from `inRelief`.
    copy.vertexColors = false;
    copy.envMap = src.envMap;
    copy.envMapIntensity = env;
    const applyFinish = (target: THREE.MeshStandardMaterial): void => {
      target.vertexColors = false;
      if (opts?.maxMetalness !== undefined) target.metalness = Math.min(target.metalness, opts.maxMetalness);
      if (opts?.maxRoughness !== undefined) target.roughness = Math.min(target.roughness, opts.maxRoughness);
      if (opts?.minRoughness !== undefined) target.roughness = Math.max(target.roughness, opts.minRoughness);
      if (opts?.flat) {
        // Remove crumpled-foil hammered normalMap ripples on broad flat gold wall slabs while preserving warm satin gold sheen.
        target.normalMap = null;
        if (target.normalScale) target.normalScale = new THREE.Vector2(0, 0);
        target.defines = { ...target.defines, TB_NO_SHEET_WAVE: '' };
      } else if (opts?.normalScale !== undefined && target.normalScale) {
        target.normalScale = new THREE.Vector2(opts.normalScale, opts.normalScale);
      }
      if (opts?.aoMapIntensity !== undefined) target.aoMapIntensity = opts.aoMapIntensity;
      target.emissive.setHex(0x000000);
      target.emissiveIntensity = 0;
    };
    applyFinish(copy);
    if (typeof store.library.linkClone === 'function') {
      store.library.linkClone(base === room.relief ? ROOM_RELIEF_KEY : 'pureGold', copy, {
        preserveNormalScale: true,
        skipNormalMap: Boolean(opts?.flat),
        onSync: (mat) => applyFinish(mat),
      });
    }
    registerInteriorEnvMaterial(copy, tag.includes('devir') ? 'devir' : 'heichal');
    const tile = ROOM_TILES.get(base);
    if (tile) ROOM_TILES.set(copy, tile);
    return copy;
  };
  const heichalGold = cloneWarmGold(room.gold, 1.05, 0, 'rishon-heichal', { maxMetalness: 0.90, maxRoughness: 0.42, flat: true });
  const heichalRelief = cloneWarmGold(room.relief, 1.0, 0, 'rishon-heichal', {
    maxMetalness: 0.85,
    minRoughness: 0.36,
    normalScale: 0.65,
    aoMapIntensity: 0.45,
  });
  // Gilded cedar coffers (I Melachim 6:9,22). Keep the carved figures on upright surfaces.
  const coffers = (west: number, east: number, top: number, reach = 9.82, mat: THREE.Material = heichalGold): void => w.roof(rk => {
    rk.slab(mat, west, east, top, top + 0.2, -10, 10);
    for (let x = west + 4; x < east - 1; x += 4)
      rk.slab(mat, x - 0.22, x + 0.22, top - 0.5, top, -reach, reach);
    for (let z = -6; z <= 6; z += 4)
      rk.slab(mat, west, east, top - 0.38, top, z - 0.18, z + 0.18);
  });
  w.about('heichal', () => {
    w.goldFloor(-113.5, -74, 0, floor, 10);
    // Lay out whole registers between openings. The photo tile contains four palm/figure pairs
    // across and two rows vertically. Start and end each run at the centre of a palm.
    const panel = (x: number, z: number, yaw: number, width: number, lo: number, hi: number, rows: number): void => {
      const face = new THREE.PlaneGeometry(width, hi - lo).rotateY(yaw).translate(x, mid(lo, hi), z);
      const uv = face.getAttribute('uv');
      const repeats = Math.round(width / 2.5) / 4;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.125 + uv.getX(i) * repeats, uv.getY(i) * rows / 2);
      k.add(heichalRelief, face, false);
    };
    for (const s of signs) {
      k.wall(heichalGold, 'x', -113.5, -74, s < 0 ? -10 : 9.82, s < 0 ? -9.82 : 10, floor, H, windows);
      const yaw = s < 0 ? 0 : Math.PI;
      const z = s * 9.81;
      panel(-93.75, z, yaw, 39.5, 1.2, 11.7, 2);
      panel(-93.75, z, yaw, 39.5, 12.3, 20, 2);
      panel(-112.5, z, yaw, 2, 20, 26, 1);
      for (const h of windows) {
        const end = Math.min(h.b + 5, -74);
        panel(mid(h.b, end), z, yaw, end - h.b, 20, 26, 1);
        // Gild the sill and soffit across the full depth of the splayed reveal.
        for (const y of [20, 26]) k.slab(heichalGold, h.a - 1, h.b + 1, y - 0.025, y + 0.025, s * 13 - 3, s * 13 + 3);
      }
      panel(-74.01, s * 7.5, -Math.PI / 2, 5, floor, 20, 4);
    }
    k.wall(heichalGold, 'z', -10, 10, -74, -73.82, floor, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
    k.slab(heichalGold, -114.5, -113.54, 20, H + 0.2, -10, 10);
    panel(-74.01, 0, -Math.PI / 2, 19.6, 20, H - 1.4, 2);
    panel(-113.42, 0, Math.PI / 2, 19.6, 20, H - 1.4, 2);
    // Golden mouldings along all four walls, sealing the upper soffit seam above the Devir wall cleanly.
    for (const s of signs) for (const [lo, hi] of [[floor, 1.2], [11.7, 12.3], [H - 1.4, H - 0.2]] as const) k.slab(heichalGold, -113.5, -74, lo, hi, s < 0 ? -9.82 : 9.6, s < 0 ? -9.6 : 9.82);
    k.slab(heichalGold, -113.5, -113.28, H - 1.4, H + 0.05, -10, 10);
    k.slab(heichalGold, -74.22, -74.0, H - 1.4, H + 0.05, -10, 10);
    coffers(-113.5, -74, H - 0.2, 9.82, heichalGold);
  });
  w.about('kodesh_hakodashim', () => {
    const devirGold = cloneWarmGold(room.gold, 1.05, 0, 'rishon-devir', { maxMetalness: 0.90, maxRoughness: 0.42, flat: true });
    const devirRelief = cloneWarmGold(room.relief, 1.0, 0, 'rishon-devir', {
      maxMetalness: 0.85,
      minRoughness: 0.36,
      normalScale: 0.65,
      aoMapIntensity: 0.45,
    });
    w.goldFloor(-134, -113.5, 0, floor, 10);
    // Two registers per tile, four complete five-amah registers. Put vertical seams on palms.
    for (const side of signs) {
      // The face of the relief is at 10 amos, not 9.82: the wall is 20 amos across, and the Keruvim span all of it.
      k.add(devirRelief, onRelief(block(19.5, 20, 0.18, -124.25, 10, side * (DEVIR_BACKING - 0.09)), 10, [-124.25 + side * 1.25, 0, 0]), false);
    }
    k.add(devirRelief, onRelief(block(0.18, 20, 20, -133.91, 10), 10, [0, 0, 1.25]), false);
    w.roof((rk) => {
      rk.slab(devirGold, -134, -114.5, 20, 20.2, -10, 10);
      for (let x = -130; x < -115.5; x += 4)
        rk.slab(devirGold, x - 0.22, x + 0.22, 19.5, 20, -10, 10);
      for (let z = -6; z <= 6; z += 4)
        rk.slab(devirGold, -134, -114.5, 19.62, 20, z - 0.18, z + 0.18);
    });
    k.wall(devirGold, 'z', -10, 10, -114.5, -113.5, 0, 10, [{ a: -3, b: 3, y0: 0, y1: 10 }]);
    // Single continuous upper lintel slab across z = -10..10 so no vertical UV/specular seams appear at z = ±3 above the Devir doorway.
    k.slab(devirGold, -114.5, -113.5, 10, 20, -10, 10);
    // Olivewood leaves folded flat under the parted veil. The two jambs, sloping shoulders
    // and lintel form the five-sided surround (I Melachim 6:31–32).
    const devirLeaf = (side: number): void => {
      const z = side * 4.52;
      k.slab(devirGold, -113.49, -113.39, floor, 9.98, z - 1.5, z + 1.5);
      for (const dz of [-1.38, 0, 1.38])
        k.slab(room.floor, -113.4, -113.32, floor, 9.98, z + dz - 0.1, z + dz + 0.1);
      for (const y of [0.27, 5, 9.79])
        k.slab(devirGold, -113.39, -113.31, y - 0.16, y + 0.16, z - 1.5, z + 1.5);
      for (const y of [2.63, 7.37]) for (const dz of [-0.69, 0.69]) {
        const panel = new THREE.PlaneGeometry(1.16, 4.38).rotateY(Math.PI / 2).translate(-113.38, y, z + dz);
        const uv = panel.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.125 + uv.getX(i) / 4, uv.getY(i) / 2);
        k.add(devirRelief, panel, false);
      }
    };
    signs.forEach(devirLeaf);
    // Rashi (I Melachim 6:31, 33): five-sided chamfered/pentagonal gilded olivewood Devir doorpost reveals & beveled Heichal reveals.
    w.variant('rishon-jambs-chamfered', true, () => {
      const vk = w.kit;
      for (const side of signs) {
        // Pentagonal 5-sided gilded surround framing the Devir opening (both east & west reveals)
        for (const rx of [-113.42, -114.54]) {
          vk.rod(devirGold, [rx, floor, side * 3], [rx, 10, side * 3], 0.12, 10);
          vk.rod(devirGold, [rx, 10, side * 3], [rx, 10.85, side * 2], 0.12, 10);
        }
        // Chamfered 45-degree beveled gilded olivewood inner jamb reveal across partition thickness
        const jamb = new THREE.CylinderGeometry(0.24, 0.24, 9.92, 6).translate(-113.98, floor + 4.96, side * 3.04);
        vk.add(devirGold, jamb, false);
        // Sloping pentagonal shoulder chamfer panels bridging z = ±3..±2 at y = 10..10.85
        const bevel = new THREE.Shape();
        bevel.moveTo(0, 0);
        bevel.lineTo(0, 0.92);
        bevel.lineTo(-side * 1.05, 0.92);
        bevel.closePath();
        vk.add(devirGold, new THREE.ExtrudeGeometry(bevel, { depth: 1.18, bevelEnabled: false })
          .rotateY(-Math.PI / 2).translate(-113.39, 9.96, side * 3.02), false);
        // Beveled 4-sided chamfered gilded olivewood jamb reveals framing the Heichal opening (z = ±5, y = floor..20)
        for (const hx of [-73.84, -67.86]) {
          vk.rod(heichalGold, [hx, floor, side * 5], [hx, 19.2, side * 5], 0.16, 8);
          vk.rod(heichalGold, [hx, 19.2, side * 5], [hx, 20.15, side * 4.15], 0.16, 8);
        }
        const hJamb = new THREE.CylinderGeometry(0.28, 0.28, 19.1, 6).translate(-73.92, floor + 9.55, side * 5.06);
        vk.add(heichalGold, hJamb, false);
      }
      for (const rx of [-113.42, -114.54]) vk.rod(devirGold, [rx, 10.85, -2], [rx, 10.85, 2], 0.12, 10);
      for (const hx of [-73.84, -67.86]) vk.rod(heichalGold, [hx, 20.15, -4.15], [hx, 20.15, 4.15], 0.16, 8);
    });
    // Ralbag (I Melachim 6:31, 33): crisp square-cut flush gilded rectangular doorjamb piers (1/5th Devir & 1/4th Heichal wall proportions).
    w.variant('rishon-jambs-rectangular', false, () => {
      const vk = w.kit;
      for (const side of signs) {
        const [dz0, dz1] = side < 0 ? [-3.58, -2.98] : [2.98, 3.58];
        vk.slab(devirGold, -114.62, -113.34, floor, 10.02, dz0, dz1);
        vk.slab(devirGold, -114.68, -113.28, floor, floor + 0.42, dz0 - 0.08, dz1 + 0.08);
        vk.slab(devirGold, -114.68, -113.28, 9.65, 10.02, dz0 - 0.08, dz1 + 0.08);
        // Heichal square-cut rectangular doorjamb piers on both Ulam & Heichal faces
        const [hz0, hz1] = side < 0 ? [-5.78, -4.98] : [4.98, 5.78];
        vk.slab(heichalGold, -74.06, -73.68, floor, 20.05, hz0, hz1);
        vk.slab(heichalGold, -68.04, -67.48, floor, 20.05, hz0, hz1);
        vk.slab(heichalGold, -68.08, -67.42, 19.55, 20.05, hz0 - 0.10, hz1 + 0.10);
      }
      vk.slab(devirGold, -114.66, -113.30, 10.02, 10.78, -3.68, 3.68);
      vk.slab(heichalGold, -74.08, -73.66, 20.05, 20.95, -5.88, 5.88);
      vk.slab(heichalGold, -68.06, -67.44, 20.05, 20.95, -5.88, 5.88);
    });
  });
  // The doors of the Heichal are 20 high, as in the Third model. The wall there is at x = -66.
  gildedDoors(w, [hx1, 0, 0], { gold: true });
  w.about('paroches', () => {
    // Draw the parted Paroches closely beside the Aron's Badim (|z| = 1.32) for clean framing.
    drape(w, m.tapestry, -113.1, floor, 10.2, 4.6, 1.38, { depth: 0.28 });
    k.rod(m.gold, [-113.1, 10.35, -5], [-113.1, 10.35, 5], 0.09, 10);
    for (const s of signs) {
      k.add(m.gold, new THREE.SphereGeometry(0.14, 10, 8).translate(-113.1, 10.35, s * 5.04), false);
    }
    // "He drew chains of gold across before the Devir." I Melachim 6:21.
    for (const [y, sag] of [[11.2, 0.7], [11.9, 1.0]] as const) {
      const links = range(57).map((i) => {
        const u = (i / 56) * 2 - 1;
        return mx([-113.2, y - sag * (1 - u * u), u * 7.6], [i % 2 ? Math.PI / 2 : 0, Math.PI / 2, u * sag * 0.26]);
      });
      batch(w, m.gold, new THREE.TorusGeometry(0.13, 0.035, 5, 12).scale(1.35, 1, 1), links, 'devir-chains');
      // Cast-gold wall anchor escutcheons & rings seating both chain ends into the west Heichal wall (z = ±7.6).
      for (const s of signs) {
        const az = s * 7.6;
        k.add(m.gold, new THREE.CylinderGeometry(0.24, 0.28, 0.09, 14).rotateZ(Math.PI / 2).translate(-113.455, y, az), false);
        k.rod(m.gold, [-113.45, y, az], [-113.22, y, az], 0.055, 8);
        k.add(m.gold, new THREE.TorusGeometry(0.14, 0.04, 6, 12).rotateY(Math.PI / 2).translate(-113.2, y, az), false);
      }
    }
  });

  // --- Yachin and Boaz, with their lattice, lilies and pomegranates. I Melachim 7:15–22 ------
  w.about('rishon_yachin_boaz', () => {
    w.variant('rishon-yb-before', true, () => {
      yachinBoaz(w, signs.map((s): V3 => [L.pillarX, court, s * 7.6]));
    });
    // Rashi & Radak (I Melachim 7:21; II Divrei HaYamim 3:15): Yachin & Boaz standing inside the Ulam porch (17½-amah shaft).
    w.variant('rishon-yb-inside', false, () => {
      yachinBoaz(w, signs.map((s): V3 => [L.pillarX - 5.2, 0.12, s * 7.6]), { shaftHeight: 17.5, tag: '-inside' });
    });
  });
  for (const s of signs) w.person(`blessing-${s}`, [-60.4, 0.12, s * 3.4], EAST);

  // --- Devir: the Aron on the Even HaShtiyah, under the Cheruvim of Shlomo --------------------
  const evenStand = w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 10, 0], { at: [-124, floor, 0] });
  aron(w, [-124, floor + 0.125, 0]);
  // The Luchos and the Sefer Torah are in the Aron (above). Only the other relics stand beside it.
  w.exhibit(store.parts('Tzintzenes HaMan', 'Mateh Aharon'), [-124, 10, 0], { at: [-124, floor, 0] });
  // Each Cheruv is ten amos from wing tip to wing tip and five from the middle. Together they span the 20 amos of the Devir, and the tips meet at z = 0.
  const cheruvStand = w.exhibit(store.parts('Olivewood cheruv'), [-126, 10, 0], { at: [-126, floor, 0] });
  // Soft radial contact AO texture/material shared by Devir (Cheruvim, Aron/Even HaShtiyah) and Heichal vessels (zero extra PointLights).
  const aoMat = (() => {
    const aoSize = 64;
    const aoPixels = new Uint8Array(aoSize * aoSize * 4);
    for (let y = 0; y < aoSize; y++) {
      for (let x = 0; x < aoSize; x++) {
        const dx = ((x + 0.5) / aoSize) * 2 - 1;
        const dy = ((y + 0.5) / aoSize) * 2 - 1;
        const d = Math.min(1, Math.hypot(dx, dy));
        const falloff = 1 - d * d;
        const o = (y * aoSize + x) * 4;
        aoPixels[o] = 36;
        aoPixels[o + 1] = 22;
        aoPixels[o + 2] = 6;
        aoPixels[o + 3] = Math.round(falloff * falloff * 0.48 * 255);
      }
    }
    const aoTex = new THREE.DataTexture(aoPixels, aoSize, aoSize, THREE.RGBAFormat);
    aoTex.colorSpace = THREE.SRGBColorSpace;
    aoTex.needsUpdate = true;
    w.ownedTextures.push(aoTex);
    return w.ownMaterial(eraSurface({
      name: 'rishon-devir-contact-ao',
      color: 0xffffff,
      map: aoTex,
      roughness: 1,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));
  })();
  {
    // Pads on one parent share a material, so they are merged into one geometry (one draw call).
    const addAoPads = (parent: THREE.Object3D, tag: string, sx: number, sz: number, offsets: readonly (readonly [number, number])[]): void => {
      const pads = offsets.map(([ox, oz]) => new THREE.PlaneGeometry(sx * AMAH, sz * AMAH)
        .rotateX(-Math.PI / 2)
        .translate(ox * AMAH, 0.014 * AMAH, oz * AMAH));
      const geo = pads.length === 1 ? pads[0]! : mergeGeometries(pads, false) ?? pads[0]!;
      if (geo !== pads[0]) for (const pad of pads) pad.dispose();
      const decal = new THREE.Mesh(geo, aoMat);
      decal.name = `${tag} contact AO`;
      decal.userData.devirContactAo = tag;
      decal.userData.noHit = true;
      decal.userData.__eraOwnedGeo = true;
      decal.castShadow = false;
      decal.receiveShadow = false;
      decal.renderOrder = 1;
      parent.add(decal);
    };
    addAoPads(cheruvStand, 'cheruv-ao', 2.05, 2.45, signs.map((s) => [0.22, s * 5] as const));
    addAoPads(evenStand, 'aron-ao', 2.25, 3.25, [[0, 0]]);
  }

  // --- Heichal: ten Menoros and that of Moshe between them, and so the tables ---------------
  // All lamps stand in the south and all tables in the north, with those of Moshe in the middle
  // and five on each side of them. Menachos 98b–99a.
  w.screens = { x0: hx0, x1: hx1, half: 10.5, top: H, gaps: [{ x: -113.1, open: 1.38, top: 10.4 }, { x: -71, open: 5, top: 20 }], windows: true };
  const menorahRows = (): Spot[] => L.rowsZ.flatMap(z =>
    L.rowsX.map((x): Spot => ({ at: [x, floor, z] })));
  const shulchanRows = (): Spot[] => L.shulchanRowsZ.flatMap(z =>
    L.rowsX.map((x): Spot => ({ at: [x, floor, z] })));
  w.menorahs([{ at: [L.vesselsX, floor, L.menorahZ] }], 'menorah', [0]);
  // Light only [1] beside Moshe's Menorah ([0]) so bayis_rishon matches Ezra/Sheni at 6 PointLights,
  // avoiding a full duplicate NUM_POINT_LIGHTS=7 WebGL2 shader program suite (~30+ programs).
  // Flanking flames live in 'rishon-ten-active' so toggling `rishonTenVessels` switches between all 10 active vs Moshe's alone (Menachos 98b–99a).
  w.menorahs(menorahRows(), 'rishon_ten_menoros_shulchanos', [1], 'rishon-ten-active');
  const bakedLechemClones = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  shulchan(w, [L.vesselsX, floor, L.shulchanZ], bakedLechemClones);
  // Solomon's 10 flanking golden tables always stand in the Heichal (I Melachim 7:48); their loaves, tubes, and bowls
  // live in 'rishon-ten-active' while Moshe's central Shulchan always stays loaded (Menachos 98b–99a).
  w.row(
    store.parts('Shulchan'),
    SHULCHAN.position,
    shulchanRows(),
    0.009,
    'rishon_ten_menoros_shulchanos',
    undefined,
    true,
  );
  w.variant('rishon-ten-active', true, () => {
    w.row(
      store.parts('Senifim', 'Kanim', 'Lechem HaPanim', 'Bazichei Levonah'),
      SHULCHAN.position,
      shulchanRows(),
      0.009,
      'rishon_ten_menoros_shulchanos',
      undefined,
      true,
      (mat, mesh) => (isLechemLoafMesh(mesh) && mat instanceof THREE.MeshStandardMaterial
        ? bakeLechemMaterial(w, mat, mesh.geometry, bakedLechemClones)
        : mat),
    );
  });
  w.variant('rishon-ten-moshe-only', false, () => {
    // Bare flanking golden tables & unlit lampstands remain visible in the base Heichal; Moshe's central Shulchan & Menorah stay active.
  });
  incenseAltar(w, [L.incenseX, floor, 0], 6);
  // Batched soft radial contact AO pads under the 11 Menoros, 11 Shulchanos, and Mizbeach HaZahav (1 draw call, shared aoMat).
  {
    const aoParts: THREE.BufferGeometry[] = [];
    const pushHeichalAo = (x: number, z: number, sx: number, sz: number): void => {
      aoParts.push(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(x, floor + 0.014, z));
    };
    pushHeichalAo(L.vesselsX, L.menorahZ, 2.35, 2.35);
    for (const spot of menorahRows()) pushHeichalAo(spot.at[0], spot.at[2], 2.35, 2.35);
    pushHeichalAo(L.vesselsX, L.shulchanZ, 2.75, 1.65);
    for (const spot of shulchanRows()) pushHeichalAo(spot.at[0], spot.at[2], 2.75, 1.65);
    pushHeichalAo(L.incenseX, 0, 1.85, 1.85);
    const mergedAo = mergeGeometries(aoParts, false);
    for (const g of aoParts) g.dispose();
    if (mergedAo) {
      const heichalAo = new THREE.Mesh(mergedAo, aoMat);
      heichalAo.name = 'rishon-heichal-contact-ao';
      heichalAo.userData.noHit = true;
      heichalAo.userData.__eraOwnedGeo = true;
      heichalAo.castShadow = false;
      heichalAo.receiveShadow = false;
      heichalAo.renderOrder = 1;
      w.solids.add(heichalAo);
    }
  }
  w.fill('Heichal east', [-83, 18], 28, 14.5);
  w.fill('Heichal west', [-103, 18], 26, 14.5);
  w.fill('Devir', [-121, 13.5], 18, 10.5);
  w.kohenGadolAt('bayis_rishon');
  // Approach the lamps between stands and the tables from the central aisle.
  w.person('lights', [L.vesselsX + 1, floor, L.menorahZ], WEST);
  w.person('lights', [L.rowsX[0] + 1, floor, L.rowsZ[1]], WEST);
  for (const x of [L.rowsX[0], L.rowsX[4]]) w.person('bread', [x, floor, L.shulchanRowsZ[0] + 1.4], NORTH);

  // --- Altar of whole unhewn stones, 28 × 28 at its base and 10 high. Rabbi Yose, Middos 3:1; Zevachim 59a, 61b -----
  // The 20 × 20 of II Divrei HaYamim 4:1 is the place of the pyre, inside an amah of horns and an amah of walkway. Rashi there.
  const [ax] = L.altar;
  const hearthY = 9.05;
  w.about('rishon_bronze_altar', () => {
    // Whole stones under whitewash. No dressed stone and no metal. Beis HaBechirah 1:13–16.
    // A faint warmth keeps its walls readable under the Ari fire at night without another light.
    const altarStone = ((): THREE.Material => {
      const src = m.whitewash as THREE.MeshStandardMaterial;
      const copy = w.ownMaterial(copyProgram(src.clone(), src));
      copy.name = `${src.name} (rishon-altar)`;
      copy.emissive.setHex(0x54290c);
      copy.emissiveIntensity = 0.34;
      copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
      const tile = ROOM_TILES.get(src);
      if (tile) ROOM_TILES.set(copy, tile);
      return copy;
    })();
    // Yesod, one amah high and wide: full North and West, eating 1 full amah along the East wall and 1 full amah along the South wall (Middos 3:1; Zevachim 54a).
    k.slab(altarStone, ax - 14, ax + 14, 0, 1, -14, -13);
    k.slab(altarStone, ax + 13, ax + 14, 0, 1, -13, -12);
    k.slab(altarStone, ax - 14, ax - 13, 0, 1, -13, 14);
    k.slab(altarStone, ax - 13, ax - 12, 0, 1, 13, 14);
    // Up to the Sovev, 26 × 26, with the red line round the middle of the altar.
    k.slab(altarStone, ax - 13, ax + 13, 0, 6, -13, 13);
    k.ring(w.noPointLights(m.redLine), ax - 13, ax + 13, -13, 13, 0.02, 4.92, 5.08);
    // The place of the horns, 24 × 24, and the four horns of a cubic amah.
    k.slab(altarStone, ax - 12, ax + 12, 6, 9, -12, 12);
    for (const x of signs) for (const z of signs) k.slab(altarStone, ax + x * 11.5 - 0.5, ax + x * 11.5 + 0.5, 9, 10, z * 11.5 - 0.5, z * 11.5 + 0.5);
    // Mekom HaMa'arachah, 20 × 20: a floor of ash inside a low edge of the same stone.
    k.slab(m.ash, ax - 9.8, ax + 9.8, 9, hearthY, -9.8, 9.8);
    k.ring(altarStone, ax - 9.8, ax + 9.8, -9.8, 9.8, 0.2, 9, 9.1);
    // The Kevesh, 10 wide, has no steps (Shemos 20:23). It bridges over the Sovev with a hair of air before the altar (Zevachim 62b), descending flush onto the south Azarah pavement (no Yesod on south center).
    k.prismZY(altarStone, ax - 4.6, ax + 4.6, [[12.04, 6.06], [12.04, 9], [14, 9], [44, 0], [13.04, 0], [13.04, 6.06]]);
    for (const s of signs) k.prismZY(altarStone, ax + s * 4.8 - 0.2, ax + s * 4.8 + 0.2, [[12.04, 6.06], [12.04, 9.35], [14, 9.35], [44, 0.35], [44, 0], [13.04, 0], [13.04, 6.06]]);
    w.fire([ax, hearthY, 2.2], 3.9, { smokeHeight: 55, seed: 31, range: 40 });
    w.addNightFloorGlow(ax, court + 0.06, 0, 38, 38, [0.42, 0.18, 0.045], 12);
    w.addNightFloorGlow(ax, hearthY + 0.06, 2.2, 9.0, 9.0, [0.42, 0.18, 0.045]);
    // The paws rest in the burning wood, a tenth of an amah below the foot of the fire.
    ariRavutz(w, [ax, hearthY - 0.1, 2.2]);
    ashMound(w, [ax, hearthY, -6.6], 0.62);
    // II Divrei HaYamim 4:1 vs. Zevachim 61b (Rav Yosef footprint study): crisp bronze-inlaid 20×20-amah perimeter cornice
    // frame crowning the 20×20 hearth & projecting down the 28×28 stone altar base as a bronze sight-line datum.
    w.variant('rishon-altar-20x20-bronze', false, () => {
      const bk = w.kit;
      const br = w.noPointLights(m.brightBronze);
      const gd = w.noPointLights(m.gold);
      // 1. Crisp 20×20-amah bronze perimeter cornice frame crowning the hearth (ax ± 10, z ± 10).
      bk.ring(br, ax - 10.18, ax + 10.18, -10.18, 10.18, 0.34, 9.04, 9.34);
      bk.ring(gd, ax - 10.22, ax + 10.22, -10.22, 10.22, 0.12, 9.34, 9.42);
      for (const sx of signs) {
        for (const sz of signs) {
          bk.slab(br, ax + sx * 10 - 0.28, ax + sx * 10 + 0.28, 9.04, 9.54, sz * 10 - 0.28, sz * 10 + 0.28);
          bk.slab(gd, ax + sx * 10 - 0.22, ax + sx * 10 + 0.22, 9.54, 9.64, sz * 10 - 0.22, sz * 10 + 0.22);
        }
      }
      // 2. Vertical bronze 20×20 chord datum ribs projecting proud along all four stone faces down to the base.
      for (const s of signs) {
        for (const c of [-10, 10]) {
          // North/south faces at x = ax ± 10
          const zs0 = s < 0 ? -13.14 : 13.0;
          const zs1 = s < 0 ? -13.0 : 13.14;
          bk.slab(br, ax + c - 0.14, ax + c + 0.14, 1.0, 6.08, zs0, zs1);
          const zu0 = s < 0 ? -12.14 : 12.0;
          const zu1 = s < 0 ? -12.0 : 12.14;
          bk.slab(br, ax + c - 0.14, ax + c + 0.14, 6.08, 9.10, zu0, zu1);
          // East/west faces at z = ±10
          const xs0 = s < 0 ? ax - 13.14 : ax + 13.0;
          const xs1 = s < 0 ? ax - 13.0 : ax + 13.14;
          bk.slab(br, xs0, xs1, 1.0, 6.08, c - 0.14, c + 0.14);
          const xu0 = s < 0 ? ax - 12.14 : ax + 12.0;
          const xu1 = s < 0 ? ax - 12.0 : ax + 12.14;
          bk.slab(br, xu0, xu1, 6.08, 9.10, c - 0.14, c + 0.14);
        }
      }
      // 3. Crisp bronze-inlaid base perimeter datum frame around the 28×28 altar base (broken cleanly at south Kevesh).
      const baseH0 = court + 0.02;
      const baseH1 = court + 0.16;
      bk.slab(br, ax - 14.48, ax + 14.48, baseH0, baseH1, -14.48, -14.08);
      bk.slab(br, ax - 14.48, ax - 14.08, baseH0, baseH1, -14.08, 14.48);
      bk.slab(br, ax + 14.08, ax + 14.48, baseH0, baseH1, -14.08, 14.48);
      bk.slab(br, ax - 14.08, ax - 5.15, baseH0, baseH1, 14.08, 14.48);
      bk.slab(br, ax + 5.15, ax + 14.08, baseH0, baseH1, 14.08, 14.48);
      // Highlighted gilded corner ticks at ±10 along the base perimeter frame marking the 20×20 span.
      for (const s of signs) {
        for (const c of [-10, 10]) {
          bk.slab(gd, ax + c - 0.30, ax + c + 0.30, baseH1, baseH1 + 0.14, s < 0 ? -14.56 : 14.02, s < 0 ? -14.02 : 14.56);
          bk.slab(gd, s < 0 ? ax - 14.56 : ax + 14.02, s < 0 ? ax - 14.02 : ax + 14.56, baseH1, baseH1 + 0.14, c - 0.30, c + 0.30);
        }
      }
    });
  });
  w.person('wood', [ax + 6.4, hearthY, 2.2], WEST);
  w.person('embers', [ax - 6.6, hearthY, 2.6], EAST);
  w.person('watch-fire', [ax + 4.4, hearthY, -6.6], WEST);
  // Up on the east side of the ramp, facing north, and down on the west, facing south. Zevachim 62b (slight uphill toe-lift keeps soles clear of the 3:10 slope).
  for (const [i, z] of [19, 27, 36].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 1.7 : -1.7), (9 * (44 - z)) / 30 + (i % 2 ? 0.20 : 0.08), z], i % 2 ? NORTH : SOUTH);
  for (const s of signs) w.person(`service-${s}`, [ax + s * 5, court, -18 - s * 1.5], SOUTH);
  for (const s of signs) w.person(`silver-${s}`, [13, court, s * 7], WEST);

  w.about('rishon_bronze_altar', () => altarVessels(w, ax + 17, court, 16));
  // --- Yam Shel Shlomo and the ten Mechonos --------------------------------------------------
  const [sx, , sz] = L.sea;
  w.about('rishon_yam_shel_shlomo', () => yamShelShlomo(w, sx, court, sz));
  const reach = 8.2 * Math.SQRT1_2;
  w.person('wash-east', [sx + reach, court, sz + reach], Math.atan2(-1, -1));
  w.person('wash-south', [sx + reach, court, sz - reach], Math.atan2(-1, 1));
  w.person('wash-south', [sx - reach, court, sz + reach], Math.atan2(1, -1));
  const mechPlaces = signs.flatMap((s) => [-100, -85, -70, -55, -40].map((x) => ({ at: [x, court, s * 28] as V3, yaw: s > 0 ? SOUTH : NORTH })));
  w.about('rishon_ten_mechonot', () => {
    w.variant('rishon-mechonot-rashi', true, () => mechonos(w, mechPlaces));
    w.variant('rishon-mechonot-ralbag', false, () => mechonosRalbag(w, mechPlaces));
  });
  for (const s of signs) w.person(s > 0 ? 'wash-south' : 'wash-east', [-40, court, s * (28 + 3.3)], s > 0 ? NORTH : SOUTH);
  w.person('wash-east', [-70, court, 28 + 3.3], NORTH);

  // --- Platform of the Levi'im, west of the gate of the court -------------------------------
  w.about('duchan', () => {
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-20.5, -7.5] : [7.5, 20.5];
      [0.5, 1, 1.5].forEach((top, i) => k.slab(m.shish, 16.9 + i * 0.6, 21.8, i ? top - 0.5 : court, top, za, zb));
      k.slab(m.pave, 18.2, 21.7, 1.5, 1.53, za + 0.1, zb - 0.1);
    }
  });
  for (const s of signs) for (let i = 0; i < 4; i++) w.person(`music-${s}-${i}`, [19.9, 1.53, s * (9.2 + i * 3.1)], WEST);

  const built = w.finish();
  // The square mount's modern viewing apron reaches 134 m south, plus its stepped retaining footings.
  const channelShift = 15;
  const archaeology = buildFirstTempleArchaeology(store.library, (x, z) =>
    terrainHeightAt(x * AMAH, z * AMAH + channelShift) / AMAH);
  archaeology.group.position.z = channelShift;
  built.survey = archaeology.group;
  built.setBroadWall = (on) => { archaeology.channelGroup.visible = on; };
  const dispose = built.dispose;
  built.dispose = () => {
    archaeology.group.removeFromParent();
    for (const resource of archaeology.disposables) resource.dispose();
    dispose();
  };
  return built;
}

// ---------------------------------------------------------------------------
// ERA 4: BAYIS SHENI OF THOSE WHO RETURNED FROM BAVEL, BEFORE HEROD
// ---------------------------------------------------------------------------

/** A rectangle on the ground. */
type Area = readonly [x0: number, x1: number, z0: number, z1: number];

const farFrom = (x: number, z: number, [x0, x1, z0, z1]: Area): number => Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1));

/**
 * The ground of Har HaBayis where nothing is built or paved, 500 amos square, with its top at `y`. Next to the `paved` places and at the
 * `gates` it is trodden bare. Elsewhere there is dry grass, with bushes and loose stones. `plants` is how many places are tried.
 */
function openMount(w: Workshop, y: number, paved: readonly Area[], gates: readonly (readonly [x: number, z: number])[], seed: number, plants: number): void {
  const { m } = w;
  const half = 250;
  const [field, tuft, chalk] = [tileNoise(seed, 30), tileNoise(seed + 1, 120), tileNoise(seed + 2, 19)];
  const worn = (x: number, z: number): number => Math.max(
    1 - smoothstep(Math.min(...paved.map((area) => farFrom(x, z, area))), 1, 15), ...gates.map(([gx, gz]) => 1 - smoothstep(Math.hypot(x - gx, z - gz), 14, 46)));
  const thick = (x: number, z: number): number => {
    const [u, v] = [x / 1000 + 0.5, z / 1000 + 0.5];
    return smoothstep(field(u, v) + 0.35 * (tuft(u, v) - 0.5), 0.28, 0.66) * (1 - worn(x, z));
  };
  const tint = (x: number, z: number, o: Tint): void => {
    const [u, v] = [x / 1000 + 0.5, z / 1000 + 0.5];
    const green = thick(x, z);
    const bare = Math.max(worn(x, z), 0.7 * smoothstep(chalk(v, u), 0.62, 0.86));
    const tone = 0.88 + 0.24 * tuft(v * 1.3, u * 1.3);
    o.r = tone * lerp(lerp(0.98, 0.6, green), 1.12, bare);
    o.g = tone * lerp(lerp(0.8, 0.64, green), 1, bare);
    o.b = tone * lerp(lerp(0.56, 0.3, green), 0.82, bare);
  };

  const cuts = (edges: readonly number[]): number[] => {
    const ends = [...new Set([-half, half, ...edges])].filter((c) => Math.abs(c) <= half).sort((p, q) => p - q);
    return [-half, ...ends.slice(1).flatMap((end, i) => {
      const n = Math.ceil((end - ends[i]!) / 9);
      return range(n).map((k) => lerp(ends[i]!, end, (k + 1) / n));
    })];
  };
  const [xs, zs] = [cuts(paved.flatMap((o) => [o[0], o[1]])), cuts(paved.flatMap((o) => [o[2], o[3]]))];
  const tile = (m.soil.userData.tileMeters as readonly [number, number])[0];
  const [at, uv, colors, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const o: Tint = { r: 1, g: 1, b: 1 };
  for (const x of xs) for (const z of zs) {
    tint(x, z, o);
    at.push(x * AMAH, y * AMAH, z * AMAH);
    uv.push((x * AMAH) / tile, (-z * AMAH) / tile);
    colors.push(o.r, o.g, o.b);
  }
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
    const [x, z, a, b] = [mid(xs[i - 1]!, xs[i]!), mid(zs[j - 1]!, zs[j]!), (i - 1) * zs.length + j, i * zs.length + j];
    if (paved.some((area) => farFrom(x, z, area) === 0)) continue;
    index.push(a - 1, a, b - 1, b - 1, a, b);
  }
  const ground = new THREE.BufferGeometry().setIndex(index);
  for (const [name, size, values] of [['position', 3, at], ['normal', 3, at.map((_, i) => (i % 3 === 1 ? 1 : 0))], ['uv', 2, uv], ['color', 3, colors]] as const) ground.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  const mesh = new THREE.Mesh(ground, m.soil);
  mesh.name = 'open ground of the mount';
  mesh.receiveShadow = true;
  if (w.kit.source) tagSource(mesh, w.kit.source);
  w.group.add(mesh);

  wildPlants(w, 242, plants, seed + 3, thick, tint);
  strewn(w, m.ashlar, 170, 300, seed + 4, [0.3, 1.1], (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 240 && worn(x, z) < 0.5);
}

/** Heaps of earth with old stones in them, some black from the fire: "the stones out of the heaps of dust, burned as they are" (Nechemyah 3:34). `spots` has the middle and the radius of each. */
function oldStones(w: Workshop, spots: readonly (readonly [x: number, z: number, wide: number])[]): void {
  const { kit: k, m } = w;
  const rand = seededRandom(334);
  const lump = tileNoise(335, 12);
  const [places, tones]: [THREE.Matrix4[], number[]] = [[], []];
  for (const [x, z, wide] of spots) {
    const rise = (r: number, a: number): number => wide * 0.3 * (1 - r * r) * (0.6 + 0.8 * lump(x / 90 + Math.cos(a) * r * 0.2, z / 90 + Math.sin(a) * r * 0.2)) - 0.06;
    k.add(m.earth, new Sculpt().grid(5, 16, (i, j, o) => {
      const [r, a] = [i / 5, (j / 16) * TAU];
      o.x = x + Math.cos(a) * r * wide;
      o.z = z + Math.sin(a) * r * wide;
      o.y = rise(r, a);
    }, { closed: true, outward: UP }).build());
    for (let i = 0; i < wide * 8; i++) {
      const [r, a, s] = [rand() ** 0.75 * 1.05, rand() * TAU, 0.55 + rand() * 0.7];
      places.push(mx([x + Math.cos(a) * r * wide, Math.max(0, rise(r, a)) + 0.2 * s, z + Math.sin(a) * r * wide], [(rand() - 0.5) * 0.8, rand() * TAU, (rand() - 0.5) * 0.8], [s * (1 + rand() * 0.6), s, s]));
      const tone = rand() > 0.62 ? 0.28 + rand() * 0.2 : 0.8 + rand() * 0.3;
      tones.push(tone, tone * 0.97, tone * 0.92);
    }
  }
  repeated(w, 'old stones', places, (add) => add(m.old, block(1.5, 1, 1)), undefined, { traits: [{ name: 'color', size: 3, values: Float32Array.from(tones) }] });
}

/** A plain gatehouse: two walls of old stone, a roof on beams of cedar as in Nechemyah 2:8, and leaves of cedar with bands of bronze. */
function plainGate(w: Workshop, at: V3, yaw: number): void {
  const { kit: k, m } = w;
  const f = new Face(k, at, yaw);
  const [back, front, high, top] = [-3, 5, 11, 13.6];
  for (const s of signs) {
    const box = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void => f.box(mat, Math.min(s * a, s * b), Math.max(s * a, s * b), lo, hi, d0, d1);
    box(m.old, 5, 8, 0, top, back, front);
    box(m.ashlar, 4.85, 8.25, top, top + 0.5, back - 0.25, front + 0.25);
    for (const d of [back - 0.25, front]) box(m.ashlar, 4.8, 6, 0, high, d, d + 0.25);
    box(m.cedar, 4.6, 4.9, 0.1, high - 0.2, back + 0.4, back + 5);
    for (const y of [1.2, 5.2, 9.2]) box(m.bronze, 4.52, 4.6, y, y + 0.36, back + 0.5, back + 4.9);
  }
  for (const d of [back - 0.2, front - 1]) {
    f.box(m.cedar, -7.4, 7.4, high, high + 1.2, d, d + 1.2);
    f.box(m.old, -5, 5, high + 1.2, top, d + 0.2, d + 1);
  }
  for (let d = back + 1.7; d < front - 1.2; d += 1.4) f.box(m.cedar, -5.4, 5.4, high + 0.2, high + 0.95, d, d + 0.6);
  f.box(m.cedar, -8.8, 8.8, top + 0.5, top + 0.95, back - 0.9, front + 0.9);
  gateSteps(f, m.old, 8, front, 4, () => 1.3);
}

/**
 * Har HaBayis before Herod, 500 amos square (Middos 2:1). Those who came back from Bavel put a plain wall round it: piers of
 * dressed stone, and field stones between them, as builders worked in the days of the kings of Persia. It has the five
 * gates of Middos 1:3, and in the east it is lower (Middos 2:4). `court` is the paved ground round the Azarah.
 */
function oldMount(w: Workshop, court: Area): void {
  const { kit: k, m } = w;
  const work = workOfReturnees(m);
  const { at, wall } = work;
  const [x0, x1, z0, z1] = court;
  const ways: Area[] = [court, [x1, 250, -8, 8], [-250, x0, -6, 6], [-26, -14, z1, 250], [14, 26, z1, 250], [-6, 6, -250, z0]];
  // Zero woody trees/shrubs inside the 500×500 consecrated Har HaBayis (Devarim 16:21; Rambam Avodah Zarah 6:9).
  openMount(w, 0.04, ways, [[-20, at], [20, at], [at, 0], [0, -at], [-at, 0]], 516, 0);
  for (const [a, b, c, d] of ways) k.slab(m.fieldstone, a, b, 0, 0.05, c, d);
  oldStones(w, [[-222, -206, 13], [-190, -229, 8], [218, -224, 11], [229, 190, 12], [196, 229, 8], [-226, 152, 9], [92, -230, 7]]);
  for (const { foot, yaw, gates, reach, high } of [
    { foot: [0, 0, at], yaw: SOUTH, gates: [-20, 20], reach: at + wall, high: 10 },
    { foot: [at, 0, 0], yaw: EAST, gates: [0], reach: at, high: 6.5 },
    { foot: [0, 0, -at], yaw: NORTH, gates: [0], reach: at + wall, high: 10 },
    { foot: [-at, 0, 0], yaw: WEST, gates: [0], reach: at, high: 10 },
  ] as const) {
    const f = new Face(k, foot, yaw);
    const ends = [-reach, ...gates.flatMap((g) => [g - 7.2, g + 7.2]), reach];
    for (let i = 0; i < ends.length; i += 2) {
      const [a, b] = [ends[i]!, ends[i + 1]!];
      f.box(m.drystone, a, b, 0, high, 0.35, wall - 0.35);
      f.box(m.ashlar, a, b, high, high + 0.45, 0, wall);
      const n = Math.max(1, Math.round((b - a) / 13));
      for (let j = 0; j <= n; j++) {
        const u = lerp(a + 1.1, b - 1.1, j / n);
        f.box(m.old, u - 1.1, u + 1.1, 0, high + 1, -0.15, wall + 0.15);
        f.box(m.ashlar, u - 1.3, u + 1.3, high + 1, high + 1.35, -0.35, wall + 0.35);
      }
    }
  }
  for (const x of [-20, 20]) plainGate(w, [x, 0, at], SOUTH);
  plainGate(w, [-at, 0, 0], WEST);
  tadiGate(w, work);
  w.about('sheni_shushan_gate', () => shushanGate(w, work));
}

/**
 * Middos 3:6. Three flights of four rises, including the three broad landings. In the Rambam's reading the landings are bands
 * on the walls of the Ulam, so all twelve treads are one amah deep (Beis HaBechirah 4:9, 6:4).
 */
function ulamFlights(k: Kit, stone: THREE.Material, landing: THREE.Material, front: number, base: number, treads: readonly number[] = SECOND_TEMPLE_TREADS): void {
  let west = front;
  for (const [i, depth] of treads.entries()) {
    const top = base + (12 - i) * 0.5;
    const east = west + depth;
    // The full 24-amah width on all twelve rises. The Kiyor stands south of the flight (Zevachim 58b–59a).
    const half = 12;
    k.slab(stone, west, east, base, top - 0.1, -half, half);
    k.slab(depth > 1 ? landing : stone, west, east + 0.05, top - 0.1, top, -half, half);
    west = east;
  }
}

/** The twelve steps of the Ulam as the Rambam counts them, each an amah deep. Beis HaBechirah 6:4. */
const EVEN_TREADS: readonly number[] = SECOND_TEMPLE_TREADS_EVEN;

/** The way from Ezras Yisrael up to Ezras Kohanim: a step of an amah, and three of half an amah with treads of half an amah. */
function duchanSteps(k: Kit, stone: THREE.Material, foot: number, half: number): void {
  for (const [x0, x1, top] of [[13, 14, 14.5], [12.5, 13, 15], [12, 12.5, 15.5], [11.5, 12, 16], [10, 11.5, 15.55]] as const) {
    k.slab(stone, x0, x1, foot, top, -half, half);
  }
}

/**
 * Wave 6 — Yom Kippur Heichal floor-guide strips (Yoma 52b–53a): inlaid FrontSide burnished-gold guides
 * along the center aisle (between Golden Altar & Shulchan) or north aisle (between Shulchan & north wall).
 * Both stay hidden under the default south route so the sanctuary floor remains pristine.
 */
function ykHeichalRouteVariants(w: Workshop, floor: number): void {
  const inlayGold = w.ownMaterial(eraSurface({
    name: 'era-yk-route-gold',
    color: '#f2c85b',
    metalness: 0.85,
    roughness: 0.25,
    emissive: '#593b06',
    emissiveIntensity: 0.32,
  }));
  const y0 = floor + 0.005;
  const y1 = floor + 0.036;
  const hw = 0.21;
  const drawStrip = (vk: Kit, laneZ: number, westTurnX: number): void => {
    // Eastern entry jog from the Heichal doorway center (x = -74.0, z = 0) to the selected lane.
    vk.slab(inlayGold, -74.0 - hw, -74.0 + hw, y0, y1, laneZ - hw, 0.21);
    // Main east-west inlaid guide ribbon running clear of the Golden Altar (z = 0) & Shulchan (z = -7.5).
    vk.slab(inlayGold, westTurnX - hw, -74.0 + hw, y0, y1, laneZ - hw, laneZ + hw);
    // Spaced inlaid transverse golden chevron bars along the aisle.
    for (let x = -78; x >= westTurnX + 2; x -= 4.5) {
      vk.slab(inlayGold, x - 0.14, x + 0.14, y0, y1 + 0.01, laneZ - 0.52, laneZ + 0.52);
    }
    // Western leg turning south toward the outer Paroches south opening (z = +6.5, clear of Menorah at x = -100).
    vk.slab(inlayGold, westTurnX - hw, westTurnX + hw, y0, y1, laneZ - hw, 6.5 + hw);
    vk.slab(inlayGold, -112.4, westTurnX + hw, y0, y1, 6.5 - hw, 6.5 + hw);
  };
  w.about('heichal', () => {
    w.variant('sheni-yk-route-center', false, () => drawStrip(w.kit, -3.75, -109.5));
    w.variant('sheni-yk-route-north', false, () => drawStrip(w.kit, -8.85, -110.4));
  });
}

/**
 * Wave 6 — Yom Kippur Ulam crimson wool strip (R' Ishmael, Yoma 6:8) vs. eastern parapet relay signal flag
 * standards (Tanna Kamma / R' Yehudah, Yoma 6:8). All geometry is solid FrontSide.
 */
function ulamCrimsonAndRelay(
  w: Workshop,
  ulamFaceX: number,
  ulamLintelY: number,
  ulamDoorHalf: number,
  eastTowers: readonly (readonly [x: number, baseY: number, z: number])[],
): void {
  const { m } = w;
  const crimsonMat = w.ownMaterial(eraSurface({
    name: 'era-ulam-crimson-wool',
    color: '#a81828',
    roughness: 0.88,
    metalness: 0.02,
  }));
  const trimGold = w.noPointLights(m.gold);
  const mastCedar = w.noPointLights(m.cedar);
  const flagLinen = w.noPointLights(m.linen);
  const baseShish = w.noPointLights(m.shish);

  w.about('ulam', () => {
    w.variant('sheni-ulam-crimson-strip', true, () => {
      const ck = w.kit;
      const rx = ulamFaceX + 0.18;
      const ry = ulamLintelY - 0.38;
      // Upper tie-ribbon bar anchored across the doorway lintel face.
      ck.slab(crimsonMat, rx - 0.08, rx + 0.08, ry - 0.14, ry + 0.14, -ulamDoorHalf - 0.25, ulamDoorHalf + 0.25, false);
      // Graceful solid catenary wool festoon swag across the lintel opening.
      const swagPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const z = lerp(-ulamDoorHalf + 0.15, ulamDoorHalf - 0.15, t);
        const dip = Math.sin(t * Math.PI) * 1.15;
        swagPts.push(new THREE.Vector3(rx + 0.06, ry - dip, z));
      }
      const swagCurve = new THREE.CatmullRomCurve3(swagPts);
      ck.add(crimsonMat, new THREE.TubeGeometry(swagCurve, 24, 0.11, 8, false), false);
      // Central knotted bow rosette & two short hanging central wool tails.
      ck.sph(crimsonMat, rx + 0.10, ry - 1.15, 0, 0.22, 10, 0.9);
      for (const s of signs) {
        ck.slab(crimsonMat, rx - 0.06, rx + 0.14, ry - 2.35, ry - 1.12, s * 0.16 - 0.09, s * 0.16 + 0.09, false);
        // Corner gilded tie rings & long draped crimson wool ribbon tails flanking the upper doorway jambs.
        const tz = s * (ulamDoorHalf - 0.08);
        ck.add(trimGold, new THREE.TorusGeometry(0.18, 0.04, 6, 14).rotateY(Math.PI / 2).translate(rx, ry, tz), false);
        ck.slab(crimsonMat, rx - 0.08, rx + 0.12, ry - 4.0, ry, tz - 0.15, tz + 0.15, false);
        ck.slab(trimGold, rx - 0.09, rx + 0.13, ry - 4.14, ry - 3.98, tz - 0.16, tz + 0.16, false);
      }
    });
  });

  w.about('inner_gates', () => {
    w.variant('sheni-ulam-relay-flag', false, () => {
      const fk = w.kit;
      // Sculpted thin solid FrontSide billowing linen flag banner (never a flat DoubleSide plane).
      const bannerShape = new THREE.Shape();
      bannerShape.moveTo(0, 0);
      bannerShape.bezierCurveTo(1.2, 0.22, 2.4, -0.24, 3.6, 0.08);
      bannerShape.lineTo(3.6, -0.10);
      bannerShape.bezierCurveTo(2.4, -0.42, 1.2, 0.04, 0, -0.18);
      bannerShape.closePath();
      for (const [tx, ty, tz] of eastTowers) {
        // Stepped marble socket pedestal atop the tower parapet.
        fk.slab(baseShish, tx - 0.72, tx + 0.72, ty, ty + 0.52, tz - 0.72, tz + 0.72);
        fk.slab(baseShish, tx - 0.48, tx + 0.48, ty + 0.52, ty + 0.96, tz - 0.48, tz + 0.48);
        // Tall tapered cedar signal flagstaff crowned with a gilded orb finial.
        fk.cyl(mastCedar, tx, ty + 0.96, tz, 0.16, 8.2, 10, 0.11);
        fk.sph(trimGold, tx, ty + 9.38, tz, 0.24, 10);
        // Horizontal cedar crossbar spar holding the white linen relay banner.
        fk.slab(mastCedar, tx - 0.10, tx + 3.75, ty + 8.65, ty + 8.83, tz - 0.10, tz + 0.10);
        const bannerGeo = new THREE.ExtrudeGeometry(bannerShape, { depth: 2.35, bevelEnabled: false, curveSegments: 10 })
          .rotateX(Math.PI / 2)
          .translate(tx + 0.12, ty + 8.65, tz + 0.09);
        fk.add(flagLinen, bannerGeo, false);
        // Gilded top hem trim on the relay standard.
        fk.slab(trimGold, tx + 0.10, tx + 3.72, ty + 8.50, ty + 8.66, tz - 0.12, tz + 0.12, false);
      }
    });
  });
}

/**
 * Wave 6 — Royal wooden Hakhel Bimah podium (Sotah 7:8): cedar timber deck, 4 turned corner balusters,
 * balustrade rails, western ascent steps, golden lectern & Sefer Torah scroll.
 */
function hakhelBimahVariants(w: Workshop, lv: { readonly nashim: number; readonly yisrael: number }): void {
  const { m } = w;
  const cedar = w.noPointLights(m.cedar);
  const gold = w.noPointLights(m.gold);
  const linen = w.noPointLights(m.linen);
  const buildBimah = (bk: Kit, cx: number, floorY: number, cz: number): void => {
    const half = 2.6;
    const deckH = 1.8;
    const deckY = floorY + deckH;
    // Heavy cedar foundation plinth, timber podium body & overhanging deck cornice.
    bk.slab(cedar, cx - half - 0.18, cx + half + 0.18, floorY, floorY + 0.28, cz - half - 0.18, cz + half + 0.18);
    bk.slab(cedar, cx - half, cx + half, floorY + 0.28, deckY - 0.18, cz - half, cz + half);
    bk.slab(cedar, cx - half - 0.12, cx + half + 0.12, deckY - 0.18, deckY, cz - half - 0.12, cz + half + 0.12);
    bk.slab(gold, cx - half - 0.16, cx + half + 0.16, deckY - 0.22, deckY - 0.12, cz - half - 0.16, cz + half + 0.16, false);
    // Four turned corner balusters with gilded caps + perimeter cedar railing (open on the western stair side).
    const railH = 1.55;
    for (const sx of signs) {
      for (const sz of signs) {
        const px = cx + sx * (half - 0.18);
        const pz = cz + sz * (half - 0.18);
        bk.slab(cedar, px - 0.18, px + 0.18, deckY, deckY + 0.24, pz - 0.18, pz + 0.18);
        bk.cyl(cedar, px, deckY + 0.24, pz, 0.13, railH - 0.36, 10, 0.11);
        bk.sph(gold, px, deckY + railH + 0.08, pz, 0.16, 10);
      }
    }
    // North, south & east handrail beams + vertical pickets.
    for (const sz of signs) {
      const rz = cz + sz * (half - 0.18);
      bk.slab(cedar, cx - half + 0.18, cx + half - 0.18, deckY + railH - 0.14, deckY + railH, rz - 0.10, rz + 0.10);
      bk.slab(cedar, cx - half + 0.18, cx + half - 0.18, deckY + 0.18, deckY + 0.30, rz - 0.08, rz + 0.08);
      for (let i = -3; i <= 3; i++) {
        bk.cyl(cedar, cx + i * 0.62, deckY + 0.30, rz, 0.055, railH - 0.44, 6);
      }
    }
    const eastX = cx + half - 0.18;
    bk.slab(cedar, eastX - 0.10, eastX + 0.10, deckY + railH - 0.14, deckY + railH, cz - half + 0.18, cz + half - 0.18);
    bk.slab(cedar, eastX - 0.08, eastX + 0.08, deckY + 0.18, deckY + 0.30, cz - half + 0.18, cz + half - 0.18);
    for (let i = -3; i <= 3; i++) {
      bk.cyl(cedar, eastX, deckY + 0.30, cz + i * 0.62, 0.055, railH - 0.44, 6);
    }
    // Four cedar ascent steps descending westward (-X) with stepped cheek stringers.
    for (let i = 0; i < 4; i++) {
      const stepTop = floorY + ((4 - i) * deckH) / 4;
      const sx1 = cx - half - i * 0.48;
      const sx0 = sx1 - 0.48;
      bk.slab(cedar, sx0, sx1, floorY, stepTop, cz - 1.15, cz + 1.15);
      for (const sz of signs) {
        const cz0 = cz + (sz < 0 ? -1.35 : 1.15);
        const cz1 = cz + (sz < 0 ? -1.15 : 1.35);
        bk.slab(cedar, sx0, sx1, floorY, stepTop + 0.34, cz0, cz1);
      }
    }
    // Central burnished-gold royal reading lectern (Amud) with resting Sefer Torah scroll.
    const lx = cx + 0.35;
    bk.slab(gold, lx - 0.55, lx + 0.55, deckY, deckY + 0.16, cz - 0.85, cz + 0.85, false);
    bk.slab(gold, lx - 0.32, lx + 0.32, deckY + 0.16, deckY + 1.62, cz - 0.62, cz + 0.62, false);
    const deskGeo = block(1.05, 0.12, 1.55).rotateZ(0.18).translate(lx, deckY + 1.72, cz);
    bk.add(gold, deskGeo, false);
    // Rolled Sefer Torah scroll resting atop the lectern desk.
    for (const s of signs) {
      const sz = cz + s * 0.24;
      bk.add(linen, new THREE.CylinderGeometry(0.085, 0.085, 0.92, 10).rotateX(Math.PI / 2).translate(lx, deckY + 1.86, sz), false);
      bk.add(cedar, new THREE.CylinderGeometry(0.028, 0.028, 1.18, 8).rotateX(Math.PI / 2).translate(lx, deckY + 1.86, sz), false);
      for (const e of signs) bk.sph(gold, lx, deckY + 1.86, sz + e * 0.60, 0.048, 6);
    }
  };
  w.about('hakhel_bimah', () => {
    w.variant('sheni-hakhel-azarah', true, () => buildBimah(w.kit, 20, lv.yisrael + 0.04, 44));
    w.variant('sheni-hakhel-nashim', false, () => buildBimah(w.kit, 112, lv.nashim + 0.04, 0));
    w.variant('sheni-hakhel-har', false, () => buildBimah(w.kit, 205, 0.04, 26));
  });
}

/**
 * Wave 7 shared Second Temple (Ezra & Herod) Azarah variants:
 * - Pesach Shabbos flaying staves rack vs. staves removed beside Beis HaMitbachayim (Pesachim 5:9)
 * - Sukkos R' Yehudah "Ani VaHo" bronze inscription marker (Sukkah 4:5)
 * - Bikkurim R' Yehudah basket-resting plinth beside SW Azarah altar approach (Bikkurim 3:6)
 * - Pesach Rava manual bronze closing rings & latch-bars on inner Nikanor / Azarah gate leaves (Pesachim 64b)
 */
function wave7SecondTempleVariants(
  w: Workshop,
  ax: number,
  court: number,
  azX1: number,
  yisY: number,
  leafEastX: number,
): void {
  const { m } = w;
  const cedar = w.noPointLights(m.cedar);
  const shish = w.noPointLights(m.shish);
  const kachal = w.noPointLights(m.kachal);
  const bronze = w.noPointLights(m.brightBronze);
  const gold = w.noPointLights(m.gold);
  const stone = w.noPointLights(m.limestone);

  // 1. Pesach Shabbos flaying staves beside Beis HaMitbachayim pillars (z = -34, x = ax ± 18.4, Pesachim 5:9).
  w.about('beis_hamitbachayim', () => {
    const rackXs = [ax - 18.4, ax + 18.4];
    const rackZ = -34.0;
    const drawCradles = (vk: Kit): void => {
      for (const rx of rackXs) {
        vk.slab(stone, rx - 0.85, rx + 0.85, court, court + 0.24, rackZ - 1.9, rackZ + 1.9);
        for (const sz of signs) {
          const pz = rackZ + sz * 1.45;
          vk.slab(shish, rx - 0.65, rx + 0.65, court + 0.24, court + 1.15, pz - 0.22, pz + 0.22);
          for (const sx of signs) {
            vk.slab(shish, rx + sx * 0.50 - 0.14, rx + sx * 0.50 + 0.14, court + 1.15, court + 1.55, pz - 0.22, pz + 0.22);
          }
        }
      }
    };
    w.variant('sheni-pesach-staves-rack', true, () => {
      const vk = w.kit;
      drawCradles(vk);
      // Stacked peeled smooth cedar flaying staves (maklos) resting horizontally in both stone racks.
      for (const rx of rackXs) {
        for (let row = 0; row < 3; row++) {
          const count = 4 - row;
          const sy = court + 1.24 + row * 0.16;
          for (let i = 0; i < count; i++) {
            const ox = (i - (count - 1) / 2) * 0.20;
            vk.add(cedar, new THREE.CylinderGeometry(0.068, 0.068, 3.65, 8).rotateX(Math.PI / 2).translate(rx + ox, sy, rackZ), false);
          }
        }
      }
    });
    w.variant('sheni-pesach-no-staves', false, () => {
      const vk = w.kit;
      drawCradles(vk);
      // Empty stone cradles with subtle gilded bronze marker plaque denoting R' Eliezer's shoulder-flaying halachah.
      for (const rx of rackXs) {
        vk.slab(bronze, rx - 0.36, rx + 0.36, court + 0.24, court + 0.32, rackZ - 0.55, rackZ + 0.55, false);
        vk.slab(gold, rx - 0.28, rx + 0.28, court + 0.32, court + 0.36, rackZ - 0.45, rackZ + 0.45, false);
      }
    });
  });

  // 2. Sukkos R' Yehudah "Ani VaHo" willow-circuit bronze inscription marker east of Altar & East Gate (Sukkah 4:5).
  w.about('mizbeach_haolah', () => {
    w.variant('sheni-sukkos-ani-vaho-plaque', false, () => {
      const vk = w.kit;
      // Stepped marble pedestal east of the Altar along the willow-circuit path (ax + 18.2 = 5.2, z = -14.2).
      const px = ax + 18.2;
      const pz = -14.2;
      vk.slab(kachal, px - 0.72, px + 0.72, court, court + 0.24, pz - 0.72, pz + 0.72);
      vk.slab(shish, px - 0.52, px + 0.52, court + 0.24, court + 1.95, pz - 0.46, pz + 0.46);
      vk.slab(shish, px - 0.64, px + 0.64, court + 1.95, court + 2.18, pz - 0.56, pz + 0.56);
      // Tilted cast-bronze & gilded inscription tablet facing eastward toward the willow-circuit procession.
      vk.add(bronze, block(0.14, 0.88, 1.06).rotateZ(-0.28).translate(px + 0.08, court + 2.52, pz), false);
      vk.add(gold, block(0.05, 0.72, 0.90).rotateZ(-0.28).translate(px + 0.16, court + 2.55, pz), false);
      // Subtle willow-holder bronze rings flanking the pedestal.
      for (const sz of signs) {
        vk.add(bronze, new THREE.TorusGeometry(0.14, 0.032, 6, 12).rotateX(Math.PI / 2).translate(px, court + 1.75, pz + sz * 0.62), false);
      }
      // Companion ceremonial gilded bronze plaque mounted on the south inner pier of the East Azarah Gate.
      const gx = azX1 - 0.14;
      const gz = 6.2;
      vk.slab(bronze, gx - 0.12, gx, yisY + 2.2, yisY + 3.4, gz - 0.62, gz + 0.62, false);
      vk.slab(gold, gx - 0.16, gx - 0.12, yisY + 2.34, yisY + 3.26, gz - 0.48, gz + 0.48, false);
    });
  });

  // 3. Bikkurim R' Yehudah basket-resting marble plinth beside SW Azarah altar approach (Bikkurim 3:6).
  w.about('mizbeach_haolah', () => {
    w.variant('sheni-bikkurim-step-plinth', false, () => {
      const vk = w.kit;
      const bx = ax - 18.0; // -31.0: open SW Azarah approach between Altar/Kevesh & Kiyor
      const bz = 22.8;
      vk.slab(kachal, bx - 1.15, bx + 1.15, court, court + 0.22, bz - 0.92, bz + 0.92);
      vk.slab(shish, bx - 0.96, bx + 0.96, court + 0.22, court + 1.05, bz - 0.76, bz + 0.76);
      vk.slab(shish, bx - 1.06, bx + 1.06, court + 1.05, court + 1.24, bz - 0.86, bz + 0.86);
      vk.ring(gold, bx - 0.98, bx + 0.98, bz - 0.78, bz + 0.78, 0.08, court + 1.24, court + 1.30);
      // Ceremonial gilded woven basket-seat ring resting atop the plinth.
      vk.lathe(bronze, bx, court + 1.24, bz, [[0, 0], [0.42, 0.02], [0.56, 0.44], [0.64, 0.56], [0.58, 0.58], [0.48, 0.44], [0.36, 0.08], [0, 0.06]], 14);
      vk.add(gold, new THREE.TorusGeometry(0.61, 0.04, 6, 16).rotateX(Math.PI / 2).translate(bx, court + 1.80, bz), false);
    });
  });

  // 4. Pesach Rava manual bronze closing rings & latch-bars on inner Nikanor / East Azarah gate leaves (Pesachim 64b).
  w.about('sheni_nikanor_doors', () => {
    w.variant('sheni-pesach-door-bolts', false, () => {
      const vk = w.kit;
      const half = 5;
      const barX0 = leafEastX - half + 0.35;
      const barX1 = leafEastX - 1.15;
      const barY = yisY + 4.35;
      for (const s of signs) {
        const zFace = s * (half - 0.56);
        const zIn0 = s > 0 ? zFace - 0.22 : zFace;
        const zIn1 = s > 0 ? zFace : zFace + 0.22;
        // Heavy sliding bronze latch-bar across the inner leaf face + three bolted keeper staples.
        vk.slab(bronze, barX0, barX1, barY - 0.14, barY + 0.14, zIn0, zIn1);
        for (const sx of [barX0 + 0.45, mid(barX0, barX1), barX1 - 0.45]) {
          vk.slab(gold, sx - 0.14, sx + 0.14, barY - 0.28, barY + 0.28, s > 0 ? zFace - 0.28 : zFace - 0.04, s > 0 ? zFace + 0.04 : zFace + 0.28);
        }
        // Forged manual pull-ring hanging from a bronze boss near the free western edge of each leaf.
        const rx = barX0 + 0.55;
        const rz = s > 0 ? zFace - 0.30 : zFace + 0.30;
        vk.sph(gold, rx, barY - 0.48, rz, 0.16, 10);
        vk.add(bronze, new THREE.TorusGeometry(0.38, 0.062, 8, 18).translate(rx, barY - 0.92, rz), false);
        // Floor drop-bolt keeper plate near the open leaf tip.
        vk.slab(bronze, barX0 - 0.15, barX0 + 0.55, yisY + 0.04, yisY + 0.14, s > 0 ? zFace - 0.52 : zFace + 0.04, s > 0 ? zFace - 0.04 : zFace + 0.52);
      }
      // Central bronze floor bolt-socket plate on the gate threshold where the two closed leaves lock.
      vk.slab(bronze, leafEastX - 0.45, leafEastX + 0.25, yisY + 0.04, yisY + 0.12, -0.55, 0.55);
      vk.slab(gold, leafEastX - 0.28, leafEastX + 0.08, yisY + 0.12, yisY + 0.16, -0.28, 0.28);
    });
  });
}

/** "Three courses of great stones and one course of new timber." Ezra 6:4. The House is 60 amos high and 60 wide. */
function buildEzra(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Sheni before Herod');
  const { kit: k, m } = w;
  const { room } = store;
  const L = ERA_LAYOUT.bayis_sheni_ezra;
  const { levels: lv, azarah: az, nashim: nz, house: H } = L;
  const HALF = az.halfWidth;
  const T = 3;
  const court = lv.kohanim + 0.04;
  const [wx0, wx1, wz] = [az.x0 - T, nz.x1 + T, HALF + T];
  const nashimTop = lv.nashim + 14;
  const azarahTop = lv.kohanim + 14;
  const gateH = 12;

  // --- The mount: earth, with flat stones only round the Azarah and on the ways. No stoas and no marble yet ----
  w.about('herod_vs_ezra_renovation', () => {
    oldMount(w, [wx0 - 12, wx1 + 26, -wz - 12, wz + 12]);
  });
  // The Soreg was a lattice of wooden slats, as Rabbi Ovadyah of Bartenura explains it.
  w.about('sheni_soreg_chel', () => {
    soreg(w, wx0 - 9, wx1 + 14, -wz - 9, wz + 9, { mat: m.cedar, mesh: 1.2, bar: 0.07, post: 0.28, breaches: 'none' });
  });

  // --- Ezras Nashim, with plain walls and shelters of cedar ------------------------------------
  /** The stone frame of a gate in a wall across X, on the side that looks to `s`. */
  const frame = (x: number, s: 1 | -1, floor: number, half = 5, h = gateH): void => {
    const box = (d: number, lo: number, hi: number, z0: number, z1: number): void => k.slab(m.ashlar, Math.min(x, x + s * d), Math.max(x, x + s * d), floor + lo, floor + hi, z0, z1);
    for (const e of signs) {
      box(0.35, 0, h, Math.min(e * half, e * (half + 1.3)), Math.max(e * half, e * (half + 1.3)));
      box(0.5, 0, 1, Math.min(e * half, e * (half + 1.5)), Math.max(e * half, e * (half + 1.5)));
    }
    box(0.45, h, h + 1.2, -half - 1.6, half + 1.6);
    box(0.7, h + 1.2, h + 1.6, -half - 1.9, half + 1.9);
  };
  w.about('herod_vs_ezra_renovation', () => {
    const nashimSub = lv.nashim - 0.45;
    k.slab(m.old, nz.x0, nz.x1, 0, nashimSub, -HALF, HALF);
    for (const [za, zb] of [[-HALF, -5], [5, HALF]] as const) k.slab(m.old, nz.x1, wx1, 0, lv.nashim, za, zb);
    k.slab(m.old, nz.x1, wx1, 0, nashimSub, -5, 5);
    k.slab(m.fieldstone, nz.x0, nz.x1, nashimSub, lv.nashim + 0.04, -HALF, HALF);
    k.slab(m.fieldstone, nz.x1, wx1, nashimSub, lv.nashim + 0.04, -5, 5);
    for (const s of signs) k.wall(m.old, 'x', nz.x0, wx1, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz, 0, nashimTop);
    k.wall(m.old, 'z', -HALF, HALF, nz.x1, wx1, lv.nashim, nashimTop, [{ a: -5, b: 5, y0: lv.nashim - 0.45, y1: lv.nashim + gateH }]);
    for (const s of signs) k.slab(m.ashlar, nz.x0, wx1 + 0.3, nashimTop, nashimTop + 0.6, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    k.slab(m.ashlar, nz.x1 - 0.3, wx1 + 0.3, nashimTop, nashimTop + 0.6, -HALF + 0.3, HALF - 0.3);
    frame(wx1, 1, lv.nashim);
    frame(nz.x1, -1, lv.nashim);
    openLeaves(w, m.cedar, wx1 - 0.4, lv.nashim + 0.04, 5, gateH - 0.1);
    // Twelve steps up from the mount to the gate.
    for (let i = 0; i < 12; i++) k.slab(m.ashlar, wx1, wx1 + 6 - 0.5 * i, 0.5 * i, 0.5 * (i + 1), -12, 12);
    // Along the north and the south: posts of cedar, beams, and a roof of boards with a slight fall.
    const posts: THREE.Matrix4[] = [];
    const rafters: THREE.Matrix4[] = [];
    const [px0, px1, deep, high] = [nz.x0 + 14, nz.x1 - 6, 8, 8.6];
    for (const s of signs) {
      for (const x of range(15).map((i) => px0 + ((px1 - px0) * i) / 14)) posts.push(mx([x, lv.nashim, s * (HALF - deep)]));
      for (let x = px0; x <= px1; x += 2.3) rafters.push(mx([x, lv.nashim + high + 0.95, s * (HALF - deep / 2)], [s * 0.07, 0, 0]));
      const z = s * (HALF - deep);
      k.slab(m.cedar, px0 - 0.6, px1 + 0.6, lv.nashim + high - 0.1, lv.nashim + high + 0.5, z - 0.35, z + 0.35);
      k.add(m.cedar, new THREE.BoxGeometry(px1 - px0 + 1.6, 0.2, deep + 1.1).rotateX(s * 0.07).translate(mid(px0, px1), lv.nashim + high + 1.2, s * (HALF - deep / 2)));
      // A long bench against the wall.
      k.slab(m.ashlar, px0, px1, lv.nashim, lv.nashim + 0.95, s < 0 ? -HALF : HALF - 1.1, s < 0 ? -HALF + 1.1 : HALF);
    }
    const postAshlar = w.noPointLights(m.ashlar);
    const postCedar = w.noPointLights(m.cedar);
    repeated(w, 'nashim-posts', posts, (add) => {
      add(postAshlar, block(1.3, 0.5, 1.3, 0, 0.25, 0));
      add(postCedar, new THREE.CylinderGeometry(0.4, 0.46, high - 1.1, 12).translate(0, mid(0.5, high - 0.6), 0));
      add(postCedar, block(2, 0.5, 0.75, 0, high - 0.35, 0));
    });
    batch(w, postCedar, applyBoxUV(block(0.3, 0.36, deep + 0.6), [1.2, 1.2]), rafters, 'nashim-rafters');
  });
  for (const s of signs) w.person(`usher-${s}`, [nz.x1 - 3.4, lv.nashim + 0.04, s * 7.4], WEST);

  // --- Fifteen semicircular steps to the eastern gate of the Azarah --------------------------------
  w.about('sheni_nikanor_fifteen_steps', () => {
    w.variant('sheni-nikanor-convex', true, () => {
      fifteenSteps(w.kit, m.ashlar, m.ashlar, nz.x0, lv.nashim);
    });
    w.variant('sheni-nikanor-concave', false, () => {
      fifteenStepsConcave(w.kit, m.ashlar, m.ashlar, nz.x0, lv.nashim);
    });
  });
  w.about('herod_vs_ezra_renovation', () => {
    k.wall(m.old, 'z', -wz, wz, az.x1, nz.x0, 0, lv.yisrael + 16, [{ a: -5, b: 5, y0: lv.yisrael - 0.45, y1: lv.yisrael + gateH }]);
    k.slab(m.ashlar, az.x1 - 0.3, nz.x0 + 0.3, lv.yisrael + 16, lv.yisrael + 16.6, -wz - 0.3, wz + 0.3);
    k.slab(m.old, az.x1, nz.x0, lv.yisrael - 0.45, lv.yisrael + 0.04, -5, 5);
    frame(nz.x0, 1, lv.yisrael);
    frame(az.x1, -1, lv.yisrael);
    openLeaves(w, m.cedar, nz.x0 - 0.4, lv.yisrael + 0.04, 5, gateH - 0.1);
    // Three closed cedar gates on each side (Middos 1:4); on the south wall, Sha'ar HaMayim opens at x = -20 (replacing x = -14).
    for (const s of signs) for (const x of [-64, -39, -14]) {
      if (s > 0 && x === -14) continue;
      const zf = s * HALF;
      const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
        k.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
      for (const d of signs) {
        const [a, b] = d < 0 ? [x - 3.5, x - 0.05] : [x + 0.05, x + 3.5];
        out(m.cedar, a, b, 0, 9.5, 0.22);
        for (const y of [0.4, 4.6, 8.4]) out(m.cedar, a + 0.2, b - 0.2, y, y + 0.6, 0.38);
        for (const y of [2.5, 6.8]) out(m.bronze, a, b - 0.4, y, y + 0.22, 0.3);
        out(m.ashlar, d < 0 ? x - 4.8 : x + 3.5, d < 0 ? x - 3.5 : x + 4.8, 0, 9.5, 0.45);
      }
      out(m.ashlar, x - 5.1, x + 5.1, 9.5, 10.7, 0.55);
    }
  });
  // Six additional Azarah gate portals completing the 13 Azarah gates (Shekalim 6:3; Abba Yosi ben Chanan).
  w.variant('sheni-azarah-13-gates', false, () => {
    const vk = w.kit;
    w.about('thirteen_azarah_gates', () => {
      const addNS = (x: number, s: 1 | -1): void => {
        const zf = s * HALF;
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          vk.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
        for (const d of signs) {
          const [a, b] = d < 0 ? [x - 3.5, x - 0.05] : [x + 0.05, x + 3.5];
          out(m.cedar, a, b, 0, 9.5, 0.24);
          for (const y of [0.4, 4.6, 8.4]) out(m.cedar, a + 0.2, b - 0.2, y, y + 0.6, 0.40);
          for (const y of [2.5, 6.8]) out(m.bronze, a, b - 0.4, y, y + 0.22, 0.32);
          out(m.ashlar, d < 0 ? x - 4.8 : x + 3.5, d < 0 ? x - 3.5 : x + 4.8, 0, 9.5, 0.48);
        }
        out(m.ashlar, x - 5.1, x + 5.1, 9.5, 10.7, 0.58);
      };
      const addEW = (xf: number, dir: 1 | -1, z: number): void => {
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          vk.slab(mat, Math.min(xf, xf + dir * d), Math.max(xf, xf + dir * d), court + lo, court + hi, a, b);
        for (const d of signs) {
          const [a, b] = d < 0 ? [z - 3.5, z - 0.05] : [z + 0.05, z + 3.5];
          out(m.cedar, a, b, 0, 9.5, 0.24);
          for (const y of [0.4, 4.6, 8.4]) out(m.cedar, a + 0.2, b - 0.2, y, y + 0.6, 0.40);
          for (const y of [2.5, 6.8]) out(m.bronze, a, b - 0.4, y, y + 0.22, 0.32);
          out(m.ashlar, d < 0 ? z - 4.8 : z + 3.5, d < 0 ? z - 3.5 : z + 4.8, 0, 9.5, 0.48);
        }
        out(m.ashlar, z - 5.1, z + 5.1, 9.5, 10.7, 0.58);
      };
      addNS(-96, -1); // 4th north gate
      addNS(-96, 1);  // 4th south gate
      addEW(az.x0 + 0.02, 1, -34); // west-north gate
      addEW(az.x0 + 0.02, 1, 34);  // west-south gate
      addEW(az.x1 - 0.02, -1, -34); // east-north Sha'ar HaChalifos / Upper gate
      addEW(az.x1 - 0.02, -1, 34);  // east-south Sha'ar HaChalifos / Yechonyah gate
    });
  });

  // --- The Azarah ------------------------------------------------------------------------------
  w.about('azarah_amah_channel', () => {
    azarahAmahChannel(w, az.x0, wx0, HALF, wz, lv.kohanim, court, m.old, m.old, false);
  });
  w.about('herod_vs_ezra_renovation', () => {
    const yisSub = lv.yisrael - 0.45;
    k.slab(m.old, 14, az.x1, 0, yisSub, -HALF, HALF);
    for (const s of signs) k.slab(m.old, 14, az.x1, 0, lv.yisrael, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz);
    k.slab(m.old, 14, az.x1, yisSub, lv.yisrael + 0.04, -HALF, HALF);
    k.slab(m.old, 10, 14, 0, lv.yisrael, -wz, wz);
    k.wall(m.old, 'z', -HALF, HALF, wx0, az.x0, lv.kohanim, azarahTop);
    k.slab(m.ashlar, wx0 - 0.3, az.x0 + 0.3, azarahTop, azarahTop + 0.6, -HALF + 0.3, HALF - 0.3);
    for (const s of signs) {
      k.wall(
        m.old,
        'x',
        wx0,
        az.x1,
        s < 0 ? -wz : HALF,
        s < 0 ? -HALF : wz,
        lv.yisrael,
        azarahTop,
        s > 0 ? [{ a: -25, b: -15, y0: lv.kohanim - 0.45, y1: lv.kohanim + 10.5 }] : undefined,
      );
      k.slab(m.ashlar, wx0 - 0.3, az.x1 - 0.3, azarahTop, azarahTop + 0.6, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    }
    // Sha'ar HaMayim: open southern Azarah gate portal at x = -20, z = HALF..wz (Sukkah 4:9, Middos 1:4 / 2:6).
    {
      const gx = -20;
      const gHalf = 5;
      const gH = 10.5;
      k.slab(m.old, gx - gHalf, gx + gHalf, lv.yisrael, lv.kohanim + 0.04, HALF, wz);
      for (const d of signs) {
        const j0 = d < 0 ? gx - gHalf - 1.3 : gx + gHalf;
        const j1 = d < 0 ? gx - gHalf : gx + gHalf + 1.3;
        k.slab(m.ashlar, j0, j1, lv.kohanim, lv.kohanim + gH, HALF - 0.35, wz + 0.35);
      }
      k.slab(m.ashlar, gx - gHalf - 1.6, gx + gHalf + 1.6, lv.kohanim + gH, lv.kohanim + gH + 1.2, HALF - 0.45, wz + 0.45);
      // Open cedar leaves folded inward against the inner jambs (facing east/west into the passage).
      for (const d of signs) {
        const lx = gx + d * (gHalf - 0.25);
        k.slab(m.cedar, Math.min(lx, lx - d * 0.28), Math.max(lx, lx - d * 0.28), lv.kohanim + 0.04, lv.kohanim + gH - 0.1, HALF, wz);
      }
    }
    // Plain rooms for the wood, the salt and the vessels.
    for (const x of [-158, -134]) {
      chamber(w, x, x + 20, -HALF, -HALF + 12, lv.kohanim, 10.6, 's', 'roof', m.old);
      chamber(w, x, x + 20, HALF - 12, HALF, lv.kohanim, 10.6, 'n', 'roof', m.old);
    }
  });
  w.variant('duchan-r-eliezer', true, () => {
    w.about('leviim_choir', () => {
      duchanSteps(w.kit, m.ashlar, lv.yisrael, HALF);
      w.kit.slab(m.old, 10, 11.5, lv.kohanim - 0.45, court, -HALF, HALF);
    });
  });
  w.variant('duchan-tanna-kamma', false, () => {
    const vk = w.kit;
    w.about('duchan', () => {
      // Tanna Kamma (Middos 2:6): solid masonry bridge across x ∈ [10, 14] (no trench), central passage steps,
      // cedar Rashei Pisfasin boundary beams, and raised cedar Levite choir platform with western inner steps ABOVE court.
      vk.slab(m.old, 10, 11.5, 0, court, -HALF, HALF);
      vk.slab(m.old, 11.5, 14.0, 0, lv.yisrael + 0.04, -HALF, HALF);
      for (const [x0, x1, topY] of [[13.2, 14.0, lv.yisrael + 0.85], [12.35, 13.2, lv.yisrael + 1.65], [11.5, 12.35, court]] as const) {
        vk.slab(m.ashlar, x0, x1, lv.yisrael, topY, -6, 6);
      }
      for (const s of signs) {
        const za = s < 0 ? -HALF + 2 : 6;
        const zb = s < 0 ? -6 : HALF - 2;
        for (let z = za + 1; z <= zb - 1; z += 4.5) {
          vk.slab(m.cedar, 13.55, 13.95, lv.yisrael, lv.yisrael + 1.25, z - 0.18, z + 0.18);
        }
        vk.slab(m.cedar, 13.65, 13.85, lv.yisrael + 0.95, lv.yisrael + 1.15, za, zb);
        // Solid plinth under the choir platform rising cleanly to court, topped by a 1.5-amah raised cedar Duchan deck.
        vk.slab(m.old, 11.5, 13.3, lv.yisrael, court, za, zb);
        vk.slab(m.cedar, 10.6, 13.3, court, court + 1.5, za, zb);
        // Two western inner cedar steps rising UP from court (16.04) onto the choir deck (17.54).
        vk.slab(m.cedar, 10.1, 10.6, court, court + 1.0, za + 1, zb - 1);
        vk.slab(m.cedar, 9.6, 10.1, court, court + 0.5, za + 1, zb - 1);
      }
    });
  });

  // --- The altar, for which the returnees added four amos in the south and the west -------------
  const [ax, ay] = L.altar;
  const top = L.altarTopY;
  const stripPointLights = (root: THREE.Object3D): void => {
    const cache = new Map<THREE.Material, THREE.Material>();
    const convert = (mat: THREE.Material): THREE.Material => {
      let next = cache.get(mat);
      if (!next) { next = w.noPointLights(mat); cache.set(mat, next); }
      return next;
    };
    root.traverse((o) => {
      if (!isMesh(o)) return;
      o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
    });
  };
  w.about('ezra_altar_expansion', () => {
    stripPointLights(w.exhibit(store.parts('Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kevesh offering tables', 'Shitin Vault'), [0, 4, 0], { at: [ax, ay, 0] }, 1, 'ezra_altar_expansion'));
    // The joint between the old altar and the addition, as it shows on the top (exact 5-tefach outer edge).
    const tHalf = MIZBEACH_HAOLAH.top.x[1];
    k.slab(m.limestone, ax - 10.07, ax - 9.93, top, top + 0.02, -(tHalf - 0.1), 10.07, false);
    k.slab(m.limestone, ax - 9.93, ax + (tHalf - 0.1), top, top + 0.02, 9.93, 10.07, false);
    ashMound(w, [ax - 1, top, -3.4], 0.9);
    w.fire([ax + 2, top, 4.9], 4, { smokeHeight: 60, seed: 83, range: 60, maarachahIndex: 0 });
    w.fire([ax - 8, top, 8], 2, { seed: 89, maarachahIndex: 1 });
    w.fire([ax - 7, top, -7.4], 1.6, { seed: 97, maarachahIndex: 2 });
    w.fire([ax + 6.8, top, -6.8], 1.6, { seed: 103, maarachahIndex: 3 });
    w.addNightFloorGlow(ax, court + 0.06, 0, 23, 36, [0.42, 0.18, 0.045], 13);
    w.addNightFloorGlow(ax + 2, top + 0.06, 4.9, 9.0, 9.0, [0.42, 0.18, 0.045]);
  });
  // Softened oil-lamp floor pools inside Ezras Nashim (zero PointLights, batched with the Mizbeach pool),
  // physically grounded beside modest batched stone-and-bronze oil-lamp stands.
  {
    const nashimGlowY = lv.nashim + 0.10;
    const lampFloor = lv.nashim + 0.04;
    const addNashimLampStand = (lx: number, lz: number): void => {
      // Stepped ashlar plinth, slim bronze column, shallow pinched oil bowl & warm emissive flame tip.
      k.slab(m.ashlar, lx - 0.55, lx + 0.55, lampFloor, lampFloor + 0.55, lz - 0.55, lz + 0.55);
      k.slab(m.ashlar, lx - 0.42, lx + 0.42, lampFloor + 0.55, lampFloor + 1.05, lz - 0.42, lz + 0.42);
      k.add(m.bronze, new THREE.CylinderGeometry(0.11, 0.16, 2.2, 8).translate(lx, lampFloor + 2.15, lz), false);
      k.add(m.bronze, new THREE.CylinderGeometry(0.42, 0.18, 0.24, 10).translate(lx, lampFloor + 3.35, lz), false);
      k.add(EMBERS, new THREE.ConeGeometry(0.12, 0.34, 8).translate(lx, lampFloor + 3.60, lz), false);
    };
    w.addNightFloorGlow(nz.x1 - 18, nashimGlowY, 0, 13, 13, [0.13, 0.056, 0.015]);
    w.addNightFloorGlow(nz.x0 + 22, nashimGlowY, 0, 15, 15, [0.14, 0.060, 0.016]);
    for (const s of signs) {
      addNashimLampStand(nz.x1 - 18, s * 9.5);
      addNashimLampStand(nz.x0 + 22, s * 9.5);
      w.addNightFloorGlow(nz.x0 + 24, nashimGlowY, s * (HALF - 20), 13, 13, [0.10, 0.044, 0.011]);
      w.addNightFloorGlow(nz.x1 - 24, nashimGlowY, s * (HALF - 20), 13, 13, [0.10, 0.044, 0.011]);
      w.addNightFloorGlow(mid(nz.x0, nz.x1), nashimGlowY, s * (HALF - 20), 13, 13, [0.095, 0.041, 0.010]);
      addNashimLampStand(nz.x0 + 24, s * (HALF - 20));
      addNashimLampStand(nz.x1 - 24, s * (HALF - 20));
      addNashimLampStand(mid(nz.x0, nz.x1), s * (HALF - 20));
    }
  }
  w.person('wood', [ax + 8, top, 4.4], WEST);
  w.person('embers', [ax - 4.4, top, 6.6], EAST);
  w.person('watch-fire', [ax - 7, top, -10.2], SOUTH);
  // Up on the east side of the ramp, facing north, and down on the west, facing south. Zevachim 62b.
  for (const [i, z] of [21, 32, 41].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 3 : -3), ay + rampY(z) - MIZBEACH_HAOLAH.position[1] + 0.14, z], i % 2 ? NORTH : SOUTH);

  // --- The Kiyor, and the places of slaughter in the north -------------------------------------
  const [kx, , kz] = L.kiyor;
  w.about('kiyor', () => kiyor(w, [kx, court, kz], 1.3));
  w.person('wash-east', [kx + 3.05, court, kz], WEST);
  w.person('wash-south', [kx - 3.05, court, kz], EAST);
  stripPointLights(w.exhibit(store.parts('Taba’os', 'Nanasim and Ankalios', 'Rinsing tables'), [0, 4, 0], { at: [ax, court, 0] }));
  for (const s of signs) {
    w.person(`service-${s}`, [ax + s * 8.4, court, -31.4], SOUTH);
    w.person(`silver-${s}`, [6, court, s * 5], WEST);
    w.person(`entry-${s}`, [az.x1 - 6.6, lv.yisrael + 0.04, s * 7.2], EAST);
    // "With trumpets, and the Levi'im the sons of Asaf with cymbals, to praise." Ezra 3:10.
    for (const [i, z] of [10, 13, 16, 19].entries()) w.person(`music-${s}-${i}`, [10.5, court, s * z], WEST);
  }

  // --- The House: 60 amos high from the court and 60 wide ---------------------------------------
  const U = lv.ulam;
  const floor = U + 0.08;
  const ceiling = 52;
  const roof = U + 6 * 8.7; // six times three courses of great stones and one string-course
  const summit = lv.kohanim + H.height;
  const t = 1.5;
  const door = { half: 7, top: U + 3 * 8.7 - 1.5 };
  const window = (c: number): Hole => ({ a: c - 0.7, b: c + 0.7, y0: U + 4 * 8.7 + 2.4, y1: U + 4 * 8.7 + 4.8 });
  const sideWindows = range(7).map((i) => window(-131.5 + i * 12));
  const doorway: Hole = { a: -door.half, b: door.half, y0: U, y1: door.top };
  const front = [window(-18), doorway, window(18)];
  const gaps = { n: sideWindows, s: sideWindows, e: front, w: [window(-12), window(12)] };
  w.about('ezra_stone_timber_courses', () => {
    const great = new Masonry(w, m.judeanBlock, [5, 2.4, t], 364);
    // No wood stands out in the Azarah (Beis HaBechirah 1:9), and the course of new timber is on the inside (Rashi to Ezra 6:4).
    // Outside, a string-course of smooth stone, set back behind the face, marks every third course.
    const inset = 0.14;
    const band = new Masonry(w, m.shish, [6.5, 1.5, t - inset], 37, 0.04);
    ashlarRing(great, k, null, H.x0 - 0.6, H.x1, -H.halfWidth - 0.6, H.halfWidth + 0.6, t, courses(lv.kohanim, U, 2));
    for (let i = 0; i < 6; i++) {
      const y = U + i * 8.7;
      ashlarRing(great, k, null, H.x0, H.x1, -H.halfWidth, H.halfWidth, t, courses(y, y + 7.2, 3), gaps);
      ashlarRing(band, k, null, H.x0 + inset, H.x1 - inset, -H.halfWidth + inset, H.halfWidth - inset, t - inset, [[y + 7.2, y + 8.7]], { e: [doorway] });
    }
    ashlarRing(great, k, null, H.x0, H.x1, -H.halfWidth, H.halfWidth, t, [[roof, summit - 0.4]]);
    great.finish('ezra-great-stones', 0.14, 0.62);
    band.finish('ezra-string-courses', 0.1, 0.3);
    // Slender dressed limestone sills, jambs, and lintels framing Ezra Sanctuary window cutouts.
    const frameWindowZ = (xFace: number, outSign: 1 | -1, h: Hole): void => {
      const xa = Math.min(xFace - outSign * 0.12, xFace + outSign * 0.34);
      const xb = Math.max(xFace - outSign * 0.12, xFace + outSign * 0.34);
      k.slab(m.ashlar, xa, xb, h.y0 - 0.32, h.y0 + 0.04, h.a - 0.36, h.b + 0.36);
      k.slab(m.ashlar, xa, xb, h.y1 - 0.04, h.y1 + 0.34, h.a - 0.38, h.b + 0.38);
      k.slab(m.ashlar, xa, xb, h.y0, h.y1, h.a - 0.28, h.a + 0.02);
      k.slab(m.ashlar, xa, xb, h.y0, h.y1, h.b - 0.02, h.b + 0.28);
    };
    const frameWindowX = (zFace: number, outSign: 1 | -1, h: Hole): void => {
      const za = Math.min(zFace - outSign * 0.12, zFace + outSign * 0.34);
      const zb = Math.max(zFace - outSign * 0.12, zFace + outSign * 0.34);
      k.slab(m.ashlar, h.a - 0.36, h.b + 0.36, h.y0 - 0.32, h.y0 + 0.04, za, zb);
      k.slab(m.ashlar, h.a - 0.38, h.b + 0.38, h.y1 - 0.04, h.y1 + 0.34, za, zb);
      k.slab(m.ashlar, h.a - 0.28, h.a + 0.02, h.y0, h.y1, za, zb);
      k.slab(m.ashlar, h.b - 0.02, h.b + 0.28, h.y0, h.y1, za, zb);
    };
    for (const h of [window(-18), window(18)]) frameWindowZ(H.x1, 1, h);
    for (const h of [window(-12), window(12)]) frameWindowZ(H.x0, -1, h);
    for (const h of sideWindows) {
      frameWindowX(-H.halfWidth, -1, h);
      frameWindowX(H.halfWidth, 1, h);
    }
    const ezraTimber = w.noPointLights(m.cedar);
    // Cedar and dressed stone that wait for the builders, south of the House.
    const logs: THREE.Matrix4[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) logs.push(mx([-66 + row * 0.4, court + 0.55 + row * 0.92, 52 + (i + row / 2) * 1.12], [0, 0, Math.PI / 2], [1, 1, 1]));
    batch(w, ezraTimber, applyBoxUV(new THREE.CylinderGeometry(0.5, 0.55, 14, 12), [2, 2]), logs, 'ezra-cedar-logs');
    for (const [x, y, z] of [[-84, 0, 52], [-84, 0, 55], [-84, 2.1, 53.4], [-90, 0, 53]] as const) k.slab(m.ashlar, x - 2.3, x + 2.3, court + y, court + y + 2.1, z - 1.2, z + 1.2);
  });
  w.about('ezra_sixty_sanctuary', () => {
    // Behind the stones: the mass of the wall, whose face shows as the joints.
    const d = 0.06;
    k.ring(m.old, H.x0 + t - d + 1, H.x1 - t + d - 1, -H.halfWidth + t - d + 1, H.halfWidth - t + d - 1, 1, U, roof + 1, gaps);
    k.ring(m.dark, H.x0 + t + 1, H.x1 - t - 1, -H.halfWidth + t + 1, H.halfWidth - t - 1, 0.2, roof - 20, roof - 12, {}, false);
    const ezraSub = U - 0.35;
    const plX0 = H.x0 - 0.6 + t - d;
    const plX1 = H.x1 - t + d;
    const plHalf = H.halfWidth + 0.6 - t + d;
    pierced(k, m.old, [plX0, plX1, -plHalf, plHalf], lv.kohanim, U, [[-134, -73, -10, 10], [-67, -56, -22, 22], [-56, plX1, -door.half, door.half]]);
    k.slab(m.old, -134, -73, lv.kohanim, ezraSub, -10, 10);
    k.slab(m.old, -67, -56, lv.kohanim, ezraSub, -22, 22);
    k.slab(m.old, -56, plX1, lv.kohanim, ezraSub, -door.half, door.half);
    w.roof((rk) => rk.slab(m.earth, H.x0 + 1, H.x1 - 1, roof - 0.3, roof, -H.halfWidth + 1, H.halfWidth - 1));
    k.ring(m.ashlar, H.x0 + t, H.x1 - t, -H.halfWidth + t, H.halfWidth - t, t + 0.35, summit - 0.4, summit);
    // The jambs and the threshold of the doorway.
    frame(H.x1, 1, U, door.half, door.top - U - 0.05);
    for (const s of signs) k.slab(m.ashlar, -56, H.x1 + 0.05, U, door.top, s < 0 ? -door.half - 0.4 : door.half - 0.02, s < 0 ? -door.half + 0.02 : door.half + 0.4);
    // The lintel of cedar stays behind the outer leaf, which spans the doorway in stone.
    k.slab(m.cedar, -56, H.x1 - t, door.top, door.top + 1.5, -door.half - 1.5, door.half + 1.5);
  });
  w.about('ezra_sixty_sanctuary', () => {
    // The same four Middos 3:6 step readings as in Herod's House. No wall bands are told of Ezra's Ulam.
    w.variant('sheni-ulam-steps-landings', true, () => ulamFlights(w.kit, m.ashlar, m.old, H.x1, lv.kohanim));
    w.variant('sheni-ulam-steps-rambam', false, () => ulamFlights(w.kit, m.ashlar, m.ashlar, H.x1, lv.kohanim, EVEN_TREADS));
    w.variant('sheni-ulam-steps-tyt', false, () => ulamFlights(w.kit, m.ashlar, m.old, H.x1, lv.kohanim, SECOND_TEMPLE_TREADS_FOUR_FLIGHTS));
    w.variant('sheni-ulam-steps-ryehudah', false, () => ulamFlights(w.kit, m.ashlar, m.old, H.x1, lv.kohanim, SECOND_TEMPLE_TREADS_R_YEHUDAH));
  });
  for (const z of [3.4, 6.5, 9.6]) for (const s of signs) w.person(`blessing-${s}`, [-50.5, lv.ulam, s * z], EAST);

  // --- Within: walls of cedar over a foot of plain marble, and a little gold ---------------------
  // Metallic gold relief frieze lit by real Sanctuary fill lights and live Heichal reflection probe.
  const ezraRelief = (() => {
    const src = room.relief as THREE.MeshStandardMaterial;
    const copy = w.ownMaterial(copyProgram(src.clone(), src));
    copy.name = `${src.name} (ezra-frieze)`;
    copy.vertexColors = false;
    copy.envMap = src.envMap;
    copy.envMapIntensity = 1.0;
    const applyEzraFinish = (target: THREE.MeshStandardMaterial): void => {
      target.vertexColors = false;
      target.metalness = Math.min(Math.max(target.metalness, 0.80), 0.90);
      target.roughness = Math.max(target.roughness, 0.38);
      if (target.normalScale) target.normalScale = new THREE.Vector2(0.65, 0.65);
      target.aoMapIntensity = 0.40;
      target.emissive.setHex(0x000000);
      target.emissiveIntensity = 0;
    };
    applyEzraFinish(copy);
    if (typeof store.library.linkClone === 'function') {
      store.library.linkClone(ROOM_RELIEF_KEY, copy, {
        preserveNormalScale: true,
        onSync: (mat) => applyEzraFinish(mat),
      });
    }
    registerInteriorEnvMaterial(copy, 'heichal');
    const tile = ROOM_TILES.get(room.relief);
    if (tile) ROOM_TILES.set(copy, tile);
    return copy;
  })();
  // One complete band of rosettes between the mouldings. Use the floral border of the gold relief.
  const frieze = (length: number, x: number, z: number, yaw: number): void => {
    const strip = new THREE.PlaneGeometry(length, 2.75).rotateY(yaw).translate(x, floor + 15.625, z);
    const uv = strip.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(length / 2.5) / 16, 0.92 + uv.getY(i) * 0.08);
    k.add(ezraRelief, strip, false);
  };
  /** Boards, posts and mouldings on both long walls of a room, its ceiling of beams, and its floor. */
  const lined = (x0: number, x1: number, half: number): void => {
    w.goldFloor(x0, x1, U - 0.35, floor, half);
    w.roof((rk) => {
      rk.slab(room.gold, x0, x1, ceiling, ceiling + 0.5, -half, half);
      for (let x = x0 + 2; x < x1 - 1; x += 3.6) rk.slab(room.gold, x - 0.45, x + 0.45, ceiling - 1.1, ceiling, -half, half);
    });
    for (const s of signs) {
      const face = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, depth: number): void => k.slab(mat, a, b, lo, hi, s < 0 ? -half : half - depth, s < 0 ? -half + depth : half);
      face(room.gold, x0, x1, floor, ceiling, 0.2);
      face(room.floor, x0, x1, floor, floor + 2.62, 0.32);
      face(w.floorGold.seam, x0, x1, floor + 2.58, floor + 2.86, 0.36);
      for (const [lo, hi, depth] of [[floor + 14, floor + 14.25, 0.34], [floor + 17, floor + 17.25, 0.34], [ceiling - 1.6, ceiling - 1.2, 0.42]] as const) face(room.gold, x0, x1, lo, hi, depth);

      const n = Math.round((x1 - x0) / 5);
      const spacing = (x1 - x0 - 1) / n;
      for (let i = 0; i < n; i++)
        frieze(spacing - 0.8, x0 + 0.5 + (i + 0.5) * spacing, s * (half - 0.26), s < 0 ? 0 : Math.PI);
      for (let i = 0; i <= n; i++) {
        const x = x0 + 0.5 + ((x1 - x0 - 1) * i) / n;
        face(room.gold, x - 0.4, x + 0.4, floor + 2.85, ceiling - 1.6, 0.5);
        face(room.gold, x - 0.5, x + 0.5, ceiling - 2.4, ceiling - 1.6, 0.6);
      }
    }
  };
  w.about('ezra_sixty_sanctuary', () => {
    k.slab(m.shish, -67, -56, U - 0.35, U + 0.05, -22, 22);
    k.slab(m.shish, -56, H.x1, U - 0.35, U + 0.03, -door.half, door.half);
    k.wall(m.old, 'z', -22, 22, -56, H.x1 - t - 0.5, U, ceiling, [doorway]);
    for (const s of signs) k.slab(m.old, -73, -56, U, ceiling, s < 0 ? -23 : 22, s < 0 ? -22 : 23);
    k.wall(m.old, 'z', -22, 22, -72.9, -67, U, ceiling, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
    w.roof((rk) => {
      rk.slab(m.cedar, -73, -56, ceiling, ceiling + 0.5, -23, 23);
      for (let z = -20; z <= 20; z += 4) rk.slab(m.cedar, -67, -56, ceiling - 1.2, ceiling, z - 0.5, z + 0.5);
    });
  });
  gildedDoors(w, [-67, U, 0], { source: 'ezra_sixty_sanctuary' });
  // Two tables stood in the Ulam, of marble and of gold, for the Lechem HaPanim on its way in and out. Shekalim 6:4, Menachos 11:7.
  w.exhibit(store.parts('Ulam bread tables'), [-63, 10, 0], { at: [-64, U + 0.05, 0] }, 1, 'ulam_tables');
  w.about('ezra_sixty_sanctuary', () => {
    lined(-113, -73, 10);
    k.wall(room.gold, 'z', -10, 10, -73, -72.8, U, ceiling, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  });
  // Opposite-folded Double Parochos with 1-amah Amah Traksin corridor (Yoma 5:1) vs R' Yose's single curtain at x = -113.5.
  w.about('paroches', () => {
    k.slab(w.floorGold.plate, -114.0, -113.0, floor - 0.02, floor + 0.005, -9.75, 9.75);
    w.variant('sheni-paroches-double', true, () => {
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.outerX, floor, ceiling - 1.4, 9.75, 1, 1, { depth: 0.28 });
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.innerX, floor, ceiling - 1.4, 9.75, -1, -1, { depth: 0.28 });
    });
    w.variant('sheni-paroches-single', false, () => {
      foldedDrape(w, m.tapestry, -113.5, floor, ceiling - 1.4, 9.75, 1, 1, { depth: 0.28 });
    });
  });
  w.screens = {
    x0: H.x0, x1: H.x1, half: 23, top: ceiling + 1,
    gaps: [
      ...parochesGaps(9.75, () => w.isDoubleParoches()),
      { x: -70, open: 5, top: U + 20 },
      { x: -53.5, open: door.half, top: door.top },
    ],
  };
  const { menorahZ: ezraMenorahZ, shulchanZ: ezraShulchanZ } = ERA_LAYOUT.bayis_sheni_ezra;
  w.menorahs([{ at: [-100, floor, ezraMenorahZ] }], 'ezra_hasmonean_menorah', [0]);
  // The stone with three steps stands on the west, so that the Menorah is clear to see from the door.
  w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, ezraMenorahZ], yaw: Math.PI }, 1, 'ezra_hasmonean_menorah');
  shulchan(w, [-100, floor, ezraShulchanZ]);
  incenseAltar(w, [-95, floor, 0], 25);
  w.fill('Ulam', [-61, U + 18], 15, 12);
  w.fill('Heichal east', [-82, U + 15], 18, 13.5);
  w.fill('Heichal west', [-102, U + 15], 17, 13.5);
  w.fill('Devir', [-121, U + 12], 4.5, 10.5);
  w.kohenGadolAt('bayis_sheni_ezra');
  // On the top step of the stone, 0.9 above the floor (Tamid 3:9, Beis HaBechirah 3:11).
  w.person('lights', [-101, floor + 0.9, ezraMenorahZ], EAST);
  w.person('bread', [-100, floor, ezraShulchanZ + 1.7], NORTH);
  // "When the Aron was taken away, a stone was there from the days of the first prophets." Yoma 5:2.
  w.about('sheni_empty_devir', () => {
    lined(-134, -113, 10);
    k.slab(room.gold, -134, -133.8, floor, ceiling, -10, 10);
    frieze(19.6, -133.72, 0, Math.PI / 2);
    k.slab(room.floor, -133.8, -133.66, floor, floor + 2.62, -9.7, 9.7);
    k.slab(w.floorGold.seam, -133.8, -133.62, floor + 2.58, floor + 2.86, -9.7, 9.7);
  });
  w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 10, 0], { at: [-124, floor, 0] }, 1, 'sheni_empty_devir');
  ykHeichalRouteVariants(w, floor);
  ulamCrimsonAndRelay(w, H.x1 + 0.45, door.top, door.half, [
    [mid(az.x1, nz.x0), lv.yisrael + 16.6, 0],
    [mid(nz.x1, wx1), nashimTop + 0.6, 0],
  ]);
  hakhelBimahVariants(w, lv);
  wave7SecondTempleVariants(w, ax, court, az.x1, lv.yisrael + 0.04, nz.x0 - 0.4);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 5: BAYIS SHENI AFTER HEROD
// ---------------------------------------------------------------------------

/** Some sides of a box that stands at y = 0, in the order +X, -X, +Y, -Y, +Z and -Z. Without more, those that show on a pier against a wall behind it. */
function boss(wide: number, high: number, deep: number, keep: readonly number[] = [0, 1, 4]): THREE.BufferGeometry {
  const box = block(wide, high, deep, 0, high / 2, deep / 2).toNonIndexed();
  const g = new THREE.BufferGeometry();
  for (const key of ['position', 'normal', 'uv']) {
    const { array, itemSize } = box.getAttribute(key) as THREE.BufferAttribute;
    g.setAttribute(key, new THREE.Float32BufferAttribute(keep.flatMap((side) => [...array.slice(side * 6 * itemSize, (side + 1) * 6 * itemSize)]), itemSize));
  }
  return g;
}

/**
 * Flat Herodian pilasters (recessed bays like the Tomb of the Patriarchs in Chevron) along the outer
 * perimeter of Herod's ~488 × 280 m retaining enclosure.
 */
function wallPiers(w: Workshop): void {
  const { m } = w;
  const places: THREE.Matrix4[] = [];
  const { nw, ne, se, sw, bend, robinson, wilson, shushan, tadi } = HERODIAN_AMOS;
  /** Piers on each stretch of the wall between its `gates` ([middle, half its width]), all as near to 8 amos apart as the stretch allows. */
  const runEdge = (a: Point2, b: Point2, y0: number, y1: number, gates: readonly (readonly [number, number])[] = [], ends: readonly [number, number] = [0, 0]): void => {
    const len = pointDist(a, b);
    const yaw = segmentBearing(b, a); // +X runs b -> a, +Z points OUTWARD away from Mount
    const turn = mx([b[0], 0, b[1]], [0, yaw, 0]);
    let from = ends[0];
    for (const [u, half] of [...gates].sort((p, q) => p[0] - q[0]).concat([[len - ends[1], 0]])) {
      const [first, last] = [from + 4, u - half - 4];
      from = u + half;
      if (last < first) continue;
      const n = Math.max(1, Math.round((last - first) / 8));
      for (let i = 0; i <= n; i++) places.push(turn.clone().multiply(mx([lerp(first, last, i / n), y0, 0], [0, 0, 0], [1, (y1 - y0) / 10, 1])));
    }
  };
  const uOn = (from: Point2, to: Point2, pt: Point2): number => {
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const len = Math.hypot(dx, dz) || 1;
    return ((pt[0] - from[0]) * dx + (pt[1] - from[1]) * dz) / len;
  };
  // South (se -> sw reversed = sw -> se, +Z outward SOUTH)
  runEdge(se, sw, 1.6, 11.6);
  runEdge(se, sw, 12.9, 20.2, [], [44, 44]);
  // West lower (sw -> bend reversed = bend -> sw, +Z outward WEST)
  const uRob = uOn(bend, sw, robinson);
  const uWilLow = uOn(bend, sw, wilson);
  runEdge(sw, bend, 1.6, 11.6, [[uRob, 13], [uWilLow, 11]]);
  // West upper (bend -> nw reversed = nw -> bend, +Z outward WEST)
  const uWilUp = uOn(nw, bend, wilson);
  runEdge(bend, nw, 1.6, 11.6, [[uWilUp, 11]], [8, 0]);
  // North (nw -> ne reversed = ne -> nw, +Z outward NORTH)
  const uTad = uOn(ne, nw, tadi);
  runEdge(nw, ne, 1.6, 11.6, [[uTad, 8]], [0, 108]);
  // East (ne -> se reversed = se -> ne, +Z outward EAST; low wall per Middos 2:4)
  const uShu = uOn(se, ne, shushan);
  runEdge(ne, se, 1.2, 6.2, [[uShu, 8]]);

  // Dressed pale stone, as on the piers of the Azarah and the gates. Blocks like those of the wall behind would hide the piers, and only their sunlit edges would show.
  const wallPierGeo = mergeGeometries([
    boss(2.2, 10, 0.5),
    boss(2.7, 0.7, 0.72),
    boss(2.7, 0.5, 0.75).translate(0, 9.5, 0),
  ], false)!;
  for (const mat4 of places) w.kit.add(m.shish, wallPierGeo.clone().applyMatrix4(mat4));
  wallPierGeo.dispose();
}

/**
 * A Corinthian column: an Attic base, a fluted shaft, and a capital with two rows of acanthus leaves round its bell,
 * a scroll under each corner and an abacus with hollow sides. `plain` is the same from some steps away.
 */
function corinthianColumn(h: number, r: number, plain = false): THREE.BufferGeometry {
  const neck = h - r * 2.5;
  const high = r * 2.14; // of the bell
  const bell = (t: number): number => r * lerp(0.86, 1.12, t * t);
  const g = new Sculpt();
  const round = (pts: Profile, sides: number): void => {
    g.grid(pts.length - 1, sides, (i, j, o) => {
      const [[q, y], a] = [pts[i]!, (j / sides) * TAU];
      [o.x, o.y, o.z] = [Math.cos(a) * q, y, Math.sin(a) * q];
    }, { closed: true });
  };
  round(plain ? [[1.44, 0], [1.46, 0.5], [1.14, 0.75], [1.04, 1.2]].map(([q, y]) => [q! * r, y! * r] as const)
    : [[1.42, 0], [1.42, 0.28], [1.5, 0.42], [1.4, 0.58], [1.16, 0.68], [1.16, 0.8], [1.27, 0.92], [1.06, 1.06], [1.02, 1.25]].map(([q, y]) => [q! * r, y! * r] as const), plain ? 10 : 18);
  const flutes = plain ? 20 : 40;
  g.grid(2, flutes, (i, j, o) => {
    const [t, a] = [i / 2, (j / flutes) * TAU];
    const q = r * (1 - 0.14 * t ** 1.6) * (j % 2 ? 0.94 : 1.03);
    [o.x, o.y, o.z] = [Math.cos(a) * q, lerp(r * 1.2, neck, t), Math.sin(a) * q];
  }, { closed: true });
  if (plain) {
    // The leaves are waves in the outline of the bell.
    const outline = [[0.9, 0], [1.02, 0.28], [1.3, 0.38], [1.0, 0.44], [1.16, 0.62], [1.5, 0.76], [1.12, 0.82], [1.3, 1]] as const;
    g.grid(outline.length - 1, 16, (i, j, o) => {
      const [[q, y], a] = [outline[i]!, (j / 16) * TAU];
      const leaf = i > 0 && i < 6 ? ((j + (i > 3 ? 1 : 0)) % 2 ? 1.06 : 0.86) : 1;
      [o.x, o.y, o.z] = [Math.cos(a) * q * leaf * r, neck + y * high, Math.sin(a) * q * leaf * r];
    }, { closed: true });
  } else {
    round([[0.86, -0.02], [1.02, 0.03], [1.02, 0.1], [0.88, 0.14]].map(([q, y]) => [q! * r, neck + y! * r] as const), 16);
    g.grid(3, 16, (i, j, o) => {
      const [t, a] = [i / 3, (j / 16) * TAU];
      [o.x, o.y, o.z] = [Math.cos(a) * bell(t), neck + t * high, Math.sin(a) * bell(t)];
    }, { closed: true });
    // Each leaf rises along the bell, bends out and lets its tip hang.
    const leaf = [[0.02, 0, 0.8], [0.06, 0.3, 1.08], [0.09, 0.58, 0.82], [0.17, 0.84, 1], [0.36, 1, 0.66], [0.48, 0.86, 0.16]] as const;
    for (const [tall, lift, turn] of [[0.46, 0.02, 0], [0.8, 0.04, 0.5]] as const) for (let n = 0; n < 8; n++) {
      const middle = ((n + turn) / 8) * TAU;
      const foot = v3(Math.cos(middle), 0.3, Math.sin(middle));
      g.grid(leaf.length - 1, 4, (i, j, o) => {
        const [out, up, wide] = leaf[i]!;
        const s = j / 2 - 1;
        const y = lift + up * tall;
        const q = bell(Math.min(1, y)) + r * (out + 0.1 * (1 - s * s) - 0.05 * (j % 2));
        const a = middle + s * wide * 0.4;
        [o.x, o.y, o.z] = [Math.cos(a) * q, neck + y * high, Math.sin(a) * q];
      }, { outward: foot });
    }
    // A stalk goes up to each corner, where it rolls up under the abacus.
    for (let n = 0; n < 4; n++) {
      const a = ((n + 0.5) / 4) * TAU;
      const at = (q: number, y: number): THREE.Vector3 => v3(Math.cos(a) * q * r, neck + y * high, Math.sin(a) * q * r);
      g.tube([at(1.02, 0.58), at(1.2, 0.8), at(1.62, 0.98)], (t) => r * lerp(0.16, 0.11, t), 5);
    }
  }
  const body = g.build().toNonIndexed();
  for (const key of Object.keys(body.attributes)) if (!['position', 'normal', 'uv'].includes(key)) body.deleteAttribute(key);
  const parts = [body];
  for (let n = 0; n < 4; n++) {
    const roll = new THREE.CylinderGeometry(r * 0.32, r * 0.32, r * 0.42, plain ? 6 : 12).rotateX(Math.PI / 2).translate(r * 1.66, neck + high - r * 0.3, 0).rotateY(((n + 0.5) / 4) * TAU);
    parts.push(roll.toNonIndexed());
  }
  const half = r * 1.5;
  if (plain) parts.push(block(half * 2, r * 0.36, half * 2, 0, h - r * 0.18).toNonIndexed());
  else {
    const sides = range(4).flatMap((n) => [[-1, 1], [-0.86, 1.06], [-0.4, 0.86], [0, 0.82], [0.4, 0.86], [0.86, 1.06]].map(([u, v]) => {
      const a = (n / 4) * TAU;
      return [(u! * Math.cos(a) + v! * Math.sin(a)) * half, (v! * Math.cos(a) - u! * Math.sin(a)) * half] as const;
    }));
    parts.push(new THREE.ExtrudeGeometry(polygon(sides), { depth: r * 0.36, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, h, 0));
    for (let n = 0; n < 4; n++) parts.push(new THREE.IcosahedronGeometry(r * 0.24).scale(1, 1, 0.6).translate(0, h - r * 0.2, half * 0.88).rotateY((n / 4) * TAU));
  }
  return mergeGeometries(parts, false)!;
}

/**
 * The peripheral Herodian stoas along the west, north and east retaining walls (including Solomon's
 * Portico in the east): two rows of fluted white marble columns, cedar ceilings and flat roofs.
 * Josephus, War 5.5.2. The eastern portico stays low behind the low eastern wall (Middos 2:4).
 */
function stoas(w: Workshop): void {
  const { kit: k, m } = w;
  const high = 18;
  const low = 12;
  const columns: THREE.Matrix4[] = [];
  const beams: THREE.Matrix4[] = [];
  const eastPiers: THREE.Matrix4[] = [];
  const { nw, ne, se, sw, bend, robinson, wilson, shushan, tadi } = HERODIAN_AMOS;

  const project = (a: Point2, b: Point2, pt: Point2): number => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    return ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dz) / len;
  };

  /**
   * Build one straight run of double-row stoa along a clockwise retaining edge `a -> b`.
   * In `Face(k, a, segmentBearing(a, b))`, `u` runs `a -> b` and `d > 0` points INWARD from the outer face.
   * The perimeter wall occupies `d = 0.2..6.2`; columns stand at `d = 14` and `d = 24`.
   */
  const runStoa = (
    a: Point2, b: Point2, uStart: number, uEnd: number, y: number,
    gaps: readonly (readonly [number, number])[],
  ): void => {
    const yaw = segmentBearing(a, b);
    const f = new Face(k, [a[0], 0, a[1]], yaw);
    const frame = mx([a[0], 0, a[1]], [0, yaw, 0]);
    const rows = [14, 24] as const;
    const wallIn = 6.2;
    const front = 24;

    const inGap = (u: number): boolean => gaps.some(([g0, g1]) => u > g0 && u < g1);
    for (let u = uStart + 4; u <= uEnd - 4; u += 8) {
      if (inGap(u)) continue;
      for (const d of rows) {
        const turn = ((columns.length * 7) % 4) * (Math.PI / 2);
        columns.push(frame.clone().multiply(mx([u, 0, d], [0, turn, 0], [1, y / high, 1])));
      }
      beams.push(frame.clone().multiply(mx([u, y + 1.1, (wallIn + front) / 2], [0, 0, 0], [1, 1, front - wallIn])));
      if (y === low) eastPiers.push(frame.clone().multiply(mx([u, 0, 4.8])));
    }

    // Split [uStart, uEnd] around gate gaps for architraves, ceilings and roofs.
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    const spans: [number, number][] = [];
    let cur = uStart;
    for (const [g0, g1] of sorted) {
      const s0 = Math.max(uStart, g0), s1 = Math.min(uEnd, g1);
      if (s0 > cur + 1) spans.push([cur, s0]);
      cur = Math.max(cur, s1);
    }
    if (uEnd > cur + 1) spans.push([cur, uEnd]);

    for (const [s0, s1] of spans) {
      for (const d of rows) f.box(m.shish, s0, s1, y, y + 1.5, d - 1, d + 1);
      f.box(m.coffers, s0, s1, y + 1.5, y + 1.8, wallIn - 0.4, front - 0.9);
      f.box(m.lime, s0, s1, y + 1.8, y + 2.7, wallIn - 0.4, front - 0.9);
      f.box(m.shish, s0, s1, y + 1.5, y + 2.5, front - 0.9, front + 0.9);
      f.box(m.shish, s0, s1, y + 2.5, y + 3.1, front - 0.9, front + 1.7);
      if (y === low) {
        f.box(m.shish, s0, s1, y, y + 2.5, wallIn - 2.4, wallIn - 0.4);
        f.box(m.shish, s0, s1, y + 2.5, y + 3.1, wallIn - 3, wallIn - 0.4);
      } else {
        f.box(m.limestone, s0, s1, 12, y + 4.1, wallIn - 1.4, wallIn);
        f.box(m.limestone, s0, s1, y + 3.1, y + 4.1, front - 0.6, front + 0.6);
        for (const [d0, d1] of [[wallIn - 1.6, wallIn + 0.2], [front - 0.8, front + 0.8]] as const) {
          f.box(m.shish, s0, s1, y + 4.1, y + 4.4, d0, d1);
        }
      }
    }
  };

  // North stoa (nw -> ne), breaking at Sha'ar Tadi
  const northLen = pointDist(nw, ne);
  const uTadi = project(nw, ne, tadi);
  runStoa(nw, ne, 24, northLen - 26, high, [[uTadi - 10, uTadi + 10]]);

  // East stoa / Solomon's Portico (ne -> se), low 12 amos behind the low east wall (Middos 2:4), breaking at Sha'ar Shushan
  const eastLen = pointDist(ne, se);
  const uShushan = project(ne, se, shushan);
  runStoa(ne, se, 6, eastLen - 48, low, [[uShushan - 11, uShushan + 11]]);

  // West lower stoa (sw -> bend), breaking at Robinson's Arch and Wilson's Arch / Sha'ar Kiponus
  const westLowLen = pointDist(sw, bend);
  const uRob = project(sw, bend, robinson);
  const uWilLow = project(sw, bend, wilson);
  runStoa(sw, bend, 48, westLowLen - 4, high, [[uRob - 10, uRob + 10], [uWilLow - 12, uWilLow + 12]]);

  // West upper stoa (bend -> nw), clearing Sha'ar Kiponus just north of the bend
  const westUpLen = pointDist(bend, nw);
  const uWilUp = project(bend, nw, wilson);
  runStoa(bend, nw, Math.max(4, uWilUp + 12), westUpLen - 6, high, []);

  const marble = (shape: THREE.BufferGeometry): THREE.BufferGeometry => wrapped(shape, m.shish, 0.85);
  const farShaft = marble(new THREE.CylinderGeometry(0.75, 0.85, high, 4, 1, true).translate(0, high / 2, 0));
  batch(w, m.shish, marble(flutedColumn(high, 0.85)), columns, 'stoa-columns', {
    far: [{ shape: marble(plainColumn(high, 0.85)), from: 30 }, { shape: marble(plainColumn(high, 0.85, 8)), from: 60 }, { shape: marble(plainColumn(high, 0.85, 6)), from: 105 }, { shape: farShaft, from: 155 }],
    shadow: new THREE.CylinderGeometry(0.6, 0.7, high, 6, 1, true).translate(0, high / 2, 0).toNonIndexed(),
  });
  const eastPierGeo = dressed(w, block(1.5, 4.8, 1.5, 0, 9.6), m.shish);
  for (const mat4 of eastPiers) w.kit.add(m.shish, eastPierGeo.clone().applyMatrix4(mat4), false);
  eastPierGeo.dispose();
  nearby(w, 'stoa-beams', 60, beams, (add) => add(m.cedar, block(0.9, 0.8, 1)));
}

/** One module of the Herodian floors: a Roman foot square, 29.6 cm (Temple Mount Sifting Project), in amos. */
const ROMAN_FOOT = 0.296 / AMAH;

/**
 * Opus sectile for the roofed walks: 4 × 4 modules of a Roman foot, so one repeat is 1.184 m. There are four designs of plain
 * geometry, after the tiles that the Sifting Project put together again. Which design lies beside which is illustrative.
 */
function opusSectileFloor(): THREE.Texture {
  if (typeof document === 'undefined') {
    const px = new Uint8Array([0xe4, 0xd6, 0xba, 0xff]);
    const fallback = new THREE.DataTexture(px, 1, 1);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.wrapS = fallback.wrapT = THREE.RepeatWrapping;
    fallback.needsUpdate = true;
    return fallback;
  }
  const tile = 256, half = tile / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4 * tile;
  const ctx = canvas.getContext('2d')!;
  const [cream, red, slate, ochre, grey, plum] = ['#e4d6ba', '#97493d', '#3b4046', '#c99a52', '#8d949a', '#60394a'] as const;
  const stone = (color: string, points: readonly (readonly [number, number])[]): void => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#574a3e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  // Each design is drawn round the middle of its module.
  const square = (color: string, a: number): void => stone(color, [[-a, -a], [a, -a], [a, a], [-a, a]]);
  const diamond = (color: string, a: number): void => stone(color, [[0, -a], [a, 0], [0, a], [-a, 0]]);
  const ray = (turn: number, radius: number): readonly [number, number] => [Math.cos(turn * TAU / 16) * radius, Math.sin(turn * TAU / 16) * radius];
  const designs: readonly (() => void)[] = [
    // Squares within diamonds.
    () => {
      square(slate, half);
      diamond(cream, half);
      square(red, half / 2);
      diamond(ochre, half / 2);
      square(slate, half / 4);
    },
    // A star of eight points: eight triangles round an octagon.
    () => {
      square(cream, half);
      square(plum, half - 14);
      for (let i = 0; i < 16; i += 2) stone(i % 4 ? cream : ochre, [ray(i - 1, 62), ray(i, 111), ray(i + 1, 62)]);
      stone(red, range(8).map((i) => ray(2 * i + 1, 62)));
      stone(cream, range(8).map((i) => ray(2 * i + 1, 26)));
    },
    // Bands of marble in turn.
    () => {
      for (const [i, color] of [slate, cream, red, cream, ochre, cream, slate, cream].entries()) {
        const x = -half + i * tile / 8;
        stone(color, [[x, -half], [x + tile / 8, -half], [x + tile / 8, half], [x, half]]);
      }
    },
    // A square in four quarters, each cut in two from corner to corner.
    () => {
      square(grey, half);
      for (const x of [-half, 0]) for (const y of [-half, 0]) {
        const rising = (x < 0) === (y < 0);
        stone(rising ? red : slate, rising
          ? [[x, y + half], [x + half, y + half], [x + half, y]]
          : [[x, y], [x, y + half], [x + half, y + half]]);
        stone(cream, rising
          ? [[x, y], [x, y + half], [x + half, y]]
          : [[x, y], [x + half, y], [x + half, y + half]]);
      }
      diamond(ochre, half / 2);
    },
  ];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    ctx.save();
    ctx.translate((col + 0.5) * tile, (row + 0.5) * tile);
    if (row % 2) ctx.rotate(Math.PI / 2);
    designs[(col + row * 2 + (row >> 1)) % 4]!();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 16;
  return texture;
}

/**
 * Stav HaMalchus, the Royal Stoa along Herod's true southern retaining wall (~280 m span from the
 * southwest Robinson's Arch corner to the southeast Kidron corner). Four rows of Corinthian columns,
 * raised clerestory nave with arched windows, cedar coffers and marble gables. Josephus, Antiquities 15.11.5.
 */
function royalStoa(w: Workshop): void {
  const { kit: k, m } = w;
  const { southMid, southLen, southYaw } = HERODIAN_WALLS_AMOS;
  // `yaw = southYaw + Math.PI`: +X runs E -> W along the southern wall, +Z runs NORTH into the Mount from the inner face (6.2 amos in).
  const yaw = southYaw + Math.PI;
  const wallIn = 6.2;
  const inX = -Math.sin(southYaw), inZ = -Math.cos(southYaw); // inward NORTH unit vector
  const origin: V3 = [southMid[0] + inX * wallIn, 0, southMid[1] + inZ * wallIn];
  const f = new Face(k, origin, yaw);
  const frame = mx(origin, [0, yaw, 0]);

  const end = Math.floor((southLen - 64) / 2); // ~260 amos each side (~520 amos / 250 m basilica!)
  const high = 18;
  const colBaseY = 0.38;
  const colH = high - colBaseY;
  const r = 1.02;
  const colRows = [8, 18, 28, 38] as const;

  const columns: THREE.Matrix4[] = [];
  // Josephus, Antiquities 15.11.5: 162 Corinthian columns in four rows (4 × 40 = 160 across the full span + 2 flanking the eastern nave entrance).
  const stepX = 13;
  const colsPerRow = 40;
  const uMax = ((colsPerRow - 1) * stepX) / 2;
  for (const d of colRows) {
    for (let i = 0; i < colsPerRow; i++) {
      const u = -uMax + i * stepX;
      columns.push(frame.clone().multiply(mx([u, colBaseY, d], [0, ((columns.length * 7) % 4) * (Math.PI / 2), 0])));
    }
  }
  // Two eastern nave-entrance portico columns seated on the d = 18/28 stylobates directly beneath the east gable piers.
  for (const d of [18, 28] as const) {
    columns.push(frame.clone().multiply(mx([-end + 1.4, colBaseY, d], [0, ((columns.length * 7) % 4) * (Math.PI / 2), 0])));
  }
  const marble = (shape: THREE.BufferGeometry): THREE.BufferGeometry => wrapped(shape, m.shish, r);
  batch(w, m.shish, marble(corinthianColumn(colH, r)), columns, 'royal-stoa-columns', {
    far: [
      { shape: marble(corinthianColumn(colH, r, true)), from: 13 }, { shape: marble(plainColumn(colH, r, 10, 2.5)), from: 36 },
      { shape: marble(plainColumn(colH, r, 8, 2.5)), from: 66 }, { shape: marble(plainColumn(colH, r, 6, 2.5)), from: 110 },
    ],
    shadow: new THREE.CylinderGeometry(0.72, 0.84, colH, 6, 1, true).translate(0, colH / 2, 0).toNonIndexed(),
  });

  // Raised marble nave border (y = 0.40, >= 0.38 amah above the 0.015 esplanade) around the opus sectile bay — zero coplanar slab underneath.
  const [along, across] = [2 * end, 26.6 - 19.4].map((length) => Math.floor(length / ROMAN_FOOT)) as [number, number];
  const [opW, opD] = [along * ROMAN_FOOT, across * ROMAN_FOOT];
  const naveY = 0.4;
  f.box(m.shish, -end, -opW / 2, -0.45, naveY, 19.4, 26.6);
  f.box(m.shish, opW / 2, end, -0.45, naveY, 19.4, 26.6);
  f.box(m.shish, -opW / 2, opW / 2, -0.45, naveY, 19.4, 23 - opD / 2);
  f.box(m.shish, -opW / 2, opW / 2, -0.45, naveY, 23 + opD / 2, 26.6);
  w.about('royal_stoa_opus_sectile', () => {
    const map = opusSectileFloor();
    w.ownedTextures.push(map);
    const marble = w.ownMaterial(new THREE.MeshStandardMaterial({
      map, roughness: 0.54, side: THREE.FrontSide,
    }));
    // Whole modules only, with a border of plain marble round them. The texture holds four modules each way.
    map.repeat.set(along / 4, across / 4);
    marble.defines = { ...marble.defines, TB_NO_POINT_LIGHTS: '' };
    f.add(marble, new THREE.PlaneGeometry(opW, opD)
      .rotateX(-Math.PI / 2).translate(0, naveY, 23), false);
  });
  for (const d of colRows) f.box(m.shish, -end, end, -0.45, colBaseY, d - 1.4, d + 1.4);

  // --- Side aisles, entablatures and southern back wall rising above the retaining wall ---
  const top = high + 1.6;
  for (const d of colRows) {
    f.box(m.shish, -end, end, high, high + 1.05, d - 0.95, d + 0.95);
    f.box(m.shish, -end, end, high + 1.05, top, d - 1.08, d + 1.08);
  }
  f.box(m.coffers, -end, end, top, top + 0.3, 0, 17.2);
  f.box(m.coffers, -end, end, top, top + 0.3, 28.8, 37.2);
  f.box(m.shish, -end, end, top, top + 1, 37.1, 38.9);
  f.box(m.shish, -end - 0.6, end + 0.6, top + 1, top + 1.8, 37, 39.8);
  // Southern wall rises as the basilica back wall with cornice & parapet.
  f.box(m.limestone, -end - 1.4, end + 1.4, 12, 20.6, -6, 0);
  f.box(m.shish, -end - 1.4, end + 1.4, 20.6, 21.2, -6.5, 7.1);
  f.box(m.limestone, -end - 1.4, end + 1.4, 21.2, 22.8, -6, -4.9);
  f.box(m.shish, -end - 1.4, end + 1.4, 22.8, 23.2, -6.2, -4.7);

  // --- Raised clerestory nave & tiled pitched roofs ---
  const [sill, head, eaves] = [29, 37.4, 40.4];
  const slopePrism = (pts: readonly (readonly [number, number])[], u0: number, u1: number): THREE.BufferGeometry =>
    new THREE.ExtrudeGeometry(polygon(pts), { depth: u1 - u0, bevelEnabled: false })
      .rotateY(Math.PI / 2)
      .translate(u0, 0, 0);
  for (const s of signs) {
    const d = 23 + s * 5;
    const outer = (from: number, to: number): [number, number] => (s < 0 ? [d - to, d - from] : [d + from, d + to]);
    f.box(m.limestone, -end, end, top, sill, d - 0.75, d + 0.75);
    f.box(m.limestone, -end, end, head, eaves, d - 0.75, d + 0.75);
    for (const e of signs) f.box(m.limestone, e < 0 ? -end : uMax, e < 0 ? -uMax : end, sill, head, d - 0.75, d + 0.75);
    f.box(m.shish, -end, end, sill - 1.2, sill - 0.5, ...outer(0.7, 1.15));
    f.box(m.shish, -end, end, eaves - 1.1, eaves, ...outer(0.7, 1.3));
    f.box(m.shish, -end - 1.2, end + 1.2, eaves, eaves + 1, ...outer(-0.75, 2));
    // Side aisle tiled roof (profile in local (z, y) = (d, y); ExtrudeGeometry + rotateY(+PI/2) maps shapeX -> -z so pass [-d, y])
    const aisleRoof = [[16.4, 21.2], [16.4, 21.7], [5.6, 26.9], [5.6, 26.4]].map(([dd, y]) => [-(23 + s * dd!), y!] as const);
    f.add(m.tiles, slopePrism(aisleRoof, -end - 0.7, end + 0.7));
  }
  f.box(m.coffers, -end, end, 39.4, 39.7, 18.7, 27.3);
  const naveRoof = [[-7.6, 41], [-7.6, 41.5], [0, 46], [7.6, 41.5], [7.6, 41]].map(([dd, y]) => [-(23 + dd!), y!] as const);
  f.add(m.tiles, slopePrism(naveRoof, -end - 0.4, end + 0.4));
  f.box(m.tiles, -end - 0.4, end + 0.4, 45.7, 46.3, 22.6, 23.4);

  // Ornate east & west marble gables
  const windowBay: Bay = { c: 0, r: 2.7, spring: 33.6 };
  const naveMidVec = new THREE.Vector3(0, 0, 23).applyMatrix4(frame);
  const axisU = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  for (const s of signs) {
    const gx = naveMidVec.x + axisU.x * (s * end);
    const gz = naveMidVec.z + axisU.z * (s * end);
    // +X of `f` runs E->W, so s=+1 is the WEST gable facing west (yaw + PI/2), s=-1 is the EAST gable facing east (yaw - PI/2).
    const g = new Face(k, [gx, 0, gz], yaw + s * (Math.PI / 2));
    const front = polygon([[-16, top], [-16, 21.4], [-5.9, 26.3], [-5.9, 41], [0, 45.4], [5.9, 41], [5.9, 26.3], [16, 21.4], [16, top]]);
    const opening = new THREE.Path().moveTo(-windowBay.r, 28.6).lineTo(windowBay.r, 28.6).lineTo(windowBay.r, windowBay.spring);
    opening.absarc(0, windowBay.spring, windowBay.r, 0, Math.PI, false);
    front.holes.push(opening.lineTo(-windowBay.r, 28.6));
    g.cut(m.shish, front, 0, 1.4, 6);
    g.cut(m.shish, archRing(0, windowBay.spring, windowBay.r, 3.4), 1.4, 1.75, 6);
    for (const e of signs) {
      g.box(m.shish, e * 3.05 - 0.35, e * 3.05 + 0.35, 28.6, windowBay.spring, 1.4, 1.75);
      g.box(m.shish, e * 5.2 - 0.7, e * 5.2 + 0.7, 26.4, eaves, 1.4, 1.85);
      g.cut(m.shish, polygon([[e * 17, 20.6], [e * 17, 21.5], [e * 5.9, 27], [e * 5.9, 26.1]]), 1.3, 2.1);
      g.cut(m.shish, polygon([[e * 8, 41.1], [e * 8, 42.1], [0, 46.9], [0, 45.5]]), -0.3, 2.3);
    }
    g.box(m.shish, -3.9, 3.9, 27.9, 28.6, 1.4, 2);
    g.box(m.shish, -8, 8, eaves, eaves + 1, 1.3, 2.3);
  }

  // Clerestory arched windows & half-column piers
  const bayCount = (uMax * 2) / stepX;
  const bays = [18, 28].flatMap((d) => range(bayCount).map((i) =>
    frame.clone().multiply(mx([-uMax + stepX / 2 + stepX * i, 0, d], [0, d === 18 ? Math.PI : 0, 0])),
  ));
  const bay: Bay = { c: 0, r: 2.1, spring: 33.8 };
  const stoaWinLimeRaw = new THREE.ExtrudeGeometry(archedOutline(-stepX / 2, stepX / 2, sill, head, [bay]), { depth: 1.5, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.75);
  const stoaWinLime = stoaWinLimeRaw.index ? stoaWinLimeRaw.toNonIndexed() : stoaWinLimeRaw;
  const stoaArchRaw = new THREE.ExtrudeGeometry(archRing(0, bay.spring, 2.1, 2.65), { depth: 2, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -1);
  const stoaWinTrim = mergeGeometries([
    stoaArchRaw.index ? stoaArchRaw.toNonIndexed() : stoaArchRaw,
    ...signs.map((e) => block(0.5, bay.spring - sill, 2, e * 2.35, mid(sill, bay.spring)).toNonIndexed()),
    block(5.6, 0.5, 2.3, 0, sill + 0.1).toNonIndexed(),
  ], false)!;
  for (const mat4 of bays) {
    k.add(m.limestone, stoaWinLime.clone().applyMatrix4(mat4));
    k.add(m.shish, stoaWinTrim.clone().applyMatrix4(mat4));
  }
  stoaWinLime.dispose();
  stoaWinTrim.dispose();

  const piers = [18, 28].flatMap((d) => range(bayCount + 1).map((i) =>
    frame.clone().multiply(mx([-uMax + stepX * i, 0, d], [0, d === 18 ? Math.PI : 0, 0])),
  ));
  const stoaPierGeo = mergeGeometries([
    boss(1.5, eaves - 1.1 - sill + 0.5, 0.4).translate(0, sill - 0.5, 0.72),
    boss(1.9, 0.8, 0.62).translate(0, eaves - 1.9, 0.72),
    boss(1.8, 0.6, 0.55).translate(0, sill - 0.5, 0.72),
    new THREE.CylinderGeometry(0.62, 0.7, 17.2, 8, 1, true, Math.PI / 2, Math.PI).translate(0, top + 1.1 + 8.6, -0.72).toNonIndexed(),
    block(1.8, 1, 1.6, 0, top + 0.6, -0.8).toNonIndexed(),
    block(2, 1.1, 1.8, 0, 38.45, -0.85).toNonIndexed(),
  ], false)!;
  for (const mat4 of piers) k.add(m.shish, stoaPierGeo.clone().applyMatrix4(mat4));
  stoaPierGeo.dispose();

  nearby(w, 'royal-stoa-beams', 60, range(bayCount + 1).flatMap((i) => {
    const u = -uMax + stepX * i;
    return [
      frame.clone().multiply(mx([u, 39, 23], [0, 0, 0], [1, 1, 8.6])),
      frame.clone().multiply(mx([u, top - 0.4, 33], [0, 0, 0], [1, 1, 8.2])),
      frame.clone().multiply(mx([u, top - 0.4, 13], [0, 0, 0], [1, 1, 8.2])),
      frame.clone().multiply(mx([u, top - 0.4, 3.4], [0, 0, 0], [1, 1, 7])),
    ];
  }), (add) => add(m.cedar, block(0.9, 0.8, 1)));
}

/** The four sides of a block with slanting faces: its top at `y1` between these lines, and its foot at `y0` wider by `out` on the sides that are free. */
function scarp([x0, x1, z0, z1]: Area, y0: number, y1: number, out: number): THREE.BufferGeometry {
  const top = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] as const;
  const foot = [[x0 - out, z1], [x1 + out, z1], [x1 + out, z0 - out], [x0 - out, z0 - out]] as const;
  const corners: number[] = [];
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    const [a, b, c, d] = [[foot[i]![0], y0, foot[i]![1]], [foot[n]![0], y0, foot[n]![1]], [top[n]![0], y1, top[n]![1]], [top[i]![0], y1, top[i]![1]]] as const;
    corners.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(corners.length / 3 * 2), 2));
  g.computeVertexNormals();
  return g;
}

/**
 * The Antonia Fortress, guarding the true north-west corner of Herod's expanded enclosure. A rock
 * faced with smooth stones, a 3-amah wall, the fort 40 amos high, and four towers: three of 50 and
 * the south-east lookout tower of 70, overlooking the whole Mikdash. Josephus, War 5.5.8.
 */
function antonia(w: Workshop): void {
  const { m } = w;
  const base = 2;
  // Positioned right outside Herod's true NW corner (-361.55, -499.88)
  const [x0, x1, z0, z1]: Area = [-368, -270, -574, -498];
  const fort = base + 40;
  const towers = [[-372, -352, -578, -558, 50], [-286, -266, -578, -558, 50], [-372, -352, -516, -496, 50], [-290, -266, -520, -496, 70]] as const;
  const build = (k: Kit, rich: boolean): void => {
    k.add(m.limestone, scarp([-377, -261, -583, -496], -55, base, 12));
    k.slab(m.pave, -377, -261, base - 0.5, base, -583, -496);
    for (const [a, b, c, d] of [[-376.6, -261.4, -582.6, -581.6], [-376.6, -375.6, -581.6, -496], [-262.4, -261.4, -581.6, -496]] as const) {
      k.slab(m.limestone, a, b, base, base + 2.6, c, d);
      k.slab(m.shish, a - 0.2, b + 0.2, base + 2.6, base + 3, c - 0.2, d + 0.2);
    }
    const deep = 16;
    const wings: Area[] = [[x0, x1, z0, z0 + deep], [x0, x1, z1 - deep, z1], [x0, x0 + deep, z0 + deep, z1 - deep], [x1 - deep, x1, z0 + deep, z1 - deep]];
    for (const [a, b, c, d] of wings) k.slab(m.limestone, a, b, base, fort, c, d);
    /** A course round a building, and the windows and battlements of its four faces. */
    const belt = ([a, b, c, d]: Area, y: number, h: number, jut: number): void => k.slab(m.shish, a - jut, b + jut, y, y + h, c - jut, d + jut);
    const crown = ([a, b, c, d]: Area, y: number): void => {
      const t = 1.1;
      for (const [p, q, e, g] of [[a, b, c, c + t], [a, b, d - t, d], [a, a + t, c + t, d - t], [b - t, b, c + t, d - t]] as const) k.slab(m.limestone, p, q, y, y + 1.5, e, g);
      if (!rich) return;
      const teeth = (from: number, to: number, put: (u0: number, u1: number) => void): void => {
        const n = Math.round((to - from - 1.5) / 3);
        for (let i = 0; i <= n; i++) { const u = lerp(from, to - 1.5, i / n); put(u, u + 1.5); }
      };
      teeth(a, b, (u, v) => { for (const e of [c, d - t]) k.slab(m.limestone, u, v, y + 1.5, y + 3, e, e + t); });
      teeth(c + 3, d - 3, (u, v) => { for (const e of [a, b - t]) k.slab(m.limestone, e, e + t, y + 1.5, y + 3, u, v); });
    };
    const faces = ([a, b, c, d]: Area): (readonly [Face, number])[] => [
      [new Face(k, [mid(a, b), 0, d], SOUTH), b - a], [new Face(k, [mid(a, b), 0, c], NORTH), b - a], [new Face(k, [b, 0, mid(c, d)], EAST), d - c], [new Face(k, [a, 0, mid(c, d)], WEST), d - c],
    ];
    const slots = (area: Area, gap: number, rows: readonly number[], wide: number, tall: number, inset: number): void => {
      for (const [f, length] of faces(area)) {
        const n = Math.floor((length - inset * 2) / gap);
        for (let i = 0; i <= n; i++) for (const y of rows) {
          const u = (i - n / 2) * gap;
          f.box(m.dark, u - wide / 2, u + wide / 2, y, y + tall, -0.5, 0.05);
          if (!rich) continue;
          f.box(m.shish, u - wide / 2 - 0.5, u + wide / 2 + 0.5, y + tall, y + tall + 0.6, 0, 0.35);
          f.box(m.shish, u - wide / 2 - 0.4, u + wide / 2 + 0.4, y - 0.4, y, 0, 0.45);
        }
      }
    };
    const main: Area = [x0, x1, z0, z1];
    slots(main, 8, [base + 17.5, base + 30], 1.5, 4, 14);
    for (const [a, b, c, d] of wings) k.slab(m.lime, a, b, fort, fort + 0.3, c, d);
    crown(main, fort);
    if (rich) for (const [y, h, jut] of [[base, 2, 0.6], [base + 13, 0.7, 0.35], [base + 26, 0.7, 0.35], [fort - 1.4, 0.8, 0.5], [fort - 0.6, 0.8, 0.9]] as const) {
      // Round the outside alone, since the fort has a court in its middle.
      for (const [f, length] of faces(main)) f.box(m.shish, -length / 2 - jut, length / 2 + jut, y, y + h, -0.2, jut);
    }
    // The court, with a cistern in the middle.
    k.slab(m.pave, x0 + deep, x1 - deep, base, base + 0.1, z0 + deep, z1 - deep);
    for (const [a, b, c, d, tall] of towers) {
      const area: Area = [a, b, c, d];
      const top = base + tall;
      k.slab(m.limestone, a, b, base, top, c, d);
      k.slab(m.lime, a, b, top, top + 0.3, c, d);
      belt(area, top - 1.2, 1.3, 0.8);
      belt(area, top - 12, 0.7, 0.4);
      crown(area, top + 0.1);
      slots(area, 5.4, tall > 50 ? [top - 9.4, top - 21] : [top - 9.4], 2, 5, 3.6);
      if (rich) {
        belt(area, base, 2.4, 0.8);
        belt(area, base + 13, 0.7, 0.4);
        belt(area, base + 26, 0.7, 0.4);
        for (const [f, length] of faces(area)) for (const e of signs) f.box(m.shish, e * (length / 2 - 1) - 1, e * (length / 2 - 1) + 1, top - 11.3, top - 1.2, 0, 0.3);
      }
    }
    // The way of the garrison to the roofs of the northern stoa.
    k.slab(m.limestone, -324, -316, 12, 22.4, -498, -488);
    for (let i = 0; i < 3; i++) k.slab(m.shish, -324, -316, 20.7, 22.4 - 0.45 * (i + 1) + 0.1, -488 + i * 1.2, -486.8 + i * 1.2);
    k.slab(m.dark, -321.6, -318.4, 22.4, 28.4, -498.4, -497.9);
    if (rich) {
      for (const u of [-322.1, -317.9]) k.slab(m.shish, u - 0.5, u + 0.5, 22.4, 28.4, -498, -497.5);
      k.slab(m.shish, -323, -317, 28.4, 29.4, -498, -497.4);
      for (const u of [-324, -316.5]) k.slab(m.limestone, u, u + 0.5, 22.4, 24.2, -497.5, -488);
    }
  };
  fine(w, 'antonia', 190, (kit) => build(kit, true), (kit) => build(kit, false));
}

interface Fence { mat: THREE.Material; mesh: number; bar: number; post: number; breaches: 'none' | 'repaired' }

/** Ten handbreadths high. The Greek breaches were repaired before Herod (Middos 2:3). */
function soreg(w: Workshop, x0: number, x1: number, z0: number, z1: number, { mat, mesh, bar, post, breaches }: Fence): void {
  const { kit: k, m } = w;
  const H = 10 / 6;
  const sides = [
    { axis: 'x', c: z1, a0: x0, a1: x1, yaw: SOUTH }, { axis: 'z', c: x1, a0: z1, a1: z0, yaw: EAST },
    { axis: 'x', c: z0, a0: x1, a1: x0, yaw: NORTH }, { axis: 'z', c: x0, a0: z0, a1: z1, yaw: WEST },
  ] as const;
  const total = sides.reduce((n, s) => n + Math.abs(s.a1 - s.a0), 0);
  const repairs = breaches === 'repaired' ? range(13).map((i) => ((i + 0.5) * total) / 13) : [];
  const bars: THREE.Matrix4[] = [];
  const posts: THREE.Matrix4[] = [];
  const stones: THREE.Matrix4[] = [];
  const lean = Math.atan2(2 * mesh, H); // each bar crosses two meshes
  const markers: THREE.Matrix4[] = [];
  let at = 0;
  for (const { axis, c, a0, a1, yaw } of sides) {
    const len = Math.abs(a1 - a0);
    const spot = (u: number, y: number): V3 => (axis === 'x' ? [u, y, c] : [c, y, u]);
    const [lo, hi] = [Math.min(a0, a1), Math.max(a0, a1)];
    const rail = post * 0.36;
    // Illustrative entrance on the Shushan axis, distinct from the thirteen repairs.
    const entry = axis === 'z' && c === x1;
    const opening = entry ? [{ a: -2.5, b: 2.5, y0: 0, y1: H }] : [];
    k.wall(mat, axis, lo, hi, c - rail * 1.4, c + rail * 1.4, 0, 0.14, opening);
    k.wall(mat, axis, lo, hi, c - rail, c + rail, H - 0.16, H, opening);
    if (entry) for (const s of signs) posts.push(mx(spot(s * (2.5 + post / 2), 0)));
    const n = Math.round(len / mesh);
    for (let i = 1; i < n; i++) {
      const u = lo + (i * len) / n;
      if (entry && Math.abs(u) < 2.5 + mesh) continue;
      for (const s of signs) bars.push(mx(spot(u, H / 2), axis === 'x' ? [0, 0, s * lean] : [s * lean, 0, 0]));
      if (i % 4 === 2) posts.push(mx(spot(u, 0)));
    }
    posts.push(mx(spot(a0, 0)));
    // Illustrative spacing. Mark the thirteen places of bowing with pale paving outside the lattice.
    for (const g of repairs) {
      if (g < at || g >= at + len) continue;
      const u = Math.max(lo + 4, Math.min(hi - 4, a0 + Math.sign(a1 - a0) * (g - at)));
      const [x, , z] = spot(u, 0);
      markers.push(mx([x + Math.sin(yaw) * 1.4, 0.05, z + Math.cos(yaw) * 1.4], [0, yaw, 0]));
      stones.push(mx([x + Math.sin(yaw) * 0.95 + Math.cos(yaw) * 2.5, 0, z + Math.cos(yaw) * 0.95 - Math.sin(yaw) * 2.5], [0, yaw, 0]));
    }
    at += len;
  }
  const long = Math.hypot(2 * mesh, H) * (1 - 0.2 / H);
  flock(w, 'soreg-lattice', bars, [
    { from: 0, parts: [[mat, dressed(w, block(bar, long, bar), mat)]] },
    { from: 18, parts: [[mat, dressed(w, new THREE.CylinderGeometry(bar * 0.62, bar * 0.62, long, 3, 1, true), mat)]] },
    { from: 62, parts: [] }, // less than half a pixel wide
  ], { cluster: 12, shadow: null }); // less than a texel of the shadow map
  const tall = H + 0.12;
  const postMat = w.noPointLights(mat);
  batch(w, postMat, dressed(w, mergeGeometries([
    block(post, tall, post, 0, tall / 2), block(post * 1.35, 0.14, post * 1.35, 0, tall + 0.07), block(post * 1.3, 0.2, post * 1.3, 0, 0.1),
    new THREE.ConeGeometry(post * 0.82, 0.2, 4).rotateY(Math.PI / 4).translate(0, tall + 0.24, 0),
  ], false)!, mat), posts, 'soreg-posts', { far: [{ shape: dressed(w, boss(post, tall + 0.2, post, [0, 1, 4, 5]).translate(0, 0, -post / 2), mat), from: 30 }] });
  if (!markers.length) return;
  for (const mat4 of markers) w.kit.add(m.shish, block(2.5, 0.06, 1.5).applyMatrix4(mat4));
  // As wide, as high and as thick as the stone that was found in Yerushalayim: 86 by 57 by 37 cm.
  const warnBase = mergeGeometries([block(2.1, 0.3, 1.1, 0, 0.15).toNonIndexed(), block(1.8, 0.9, 0.8, 0, 0.75).toNonIndexed()], false)!;
  const warnTop = mergeGeometries([
    block(1.84, 1.2, 0.77, 0, 1.8).toNonIndexed(),
    new THREE.CylinderGeometry(0.385, 0.385, 1.84, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 2.4, 0).toNonIndexed(),
  ], false)!;
  const warnSign = new THREE.PlaneGeometry(1.78, 1.16).translate(0, 1.8, 0.39).toNonIndexed();
  for (const mat4 of stones) {
    w.kit.add(mat, warnBase.clone().applyMatrix4(mat4));
    w.kit.add(m.shish, warnTop.clone().applyMatrix4(mat4));
    w.kit.add(m.warning, warnSign.clone().applyMatrix4(mat4), false);
  }
  warnBase.dispose();
  warnTop.dispose();
  warnSign.dispose();
}

/** A stone column with an Attic base and a plain moulded capital. Height `h`, radius `r` at the foot. */
function columnGeometry(h: number, r: number, sides = 16): THREE.BufferGeometry {
  const pts: Profile = [
    [r * 1.42, 0], [r * 1.42, r * 0.3], [r * 1.5, r * 0.42], [r * 1.4, r * 0.56], [r * 1.18, r * 0.64], [r * 1.16, r * 0.78], [r * 1.26, r * 0.9], [r * 1.08, r * 1.02], [r, r * 1.25],
    [r * 0.99, h * 0.4], [r * 0.88, h - r * 1.5], [r * 0.98, h - r * 1.42], [r * 0.98, h - r * 1.28], [r * 0.9, h - r * 1.2], [r * 0.92, h - r * 0.95], [r * 1.3, h - r * 0.5], [r * 1.42, h - r * 0.36],
  ];
  const shaft = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed();
  const abacus = block(r * 3, r * 0.36, r * 3, 0, h - r * 0.18).toNonIndexed();
  return mergeGeometries([shaft, abacus], false)!;
}

/** Stone courses of the right size on a column. A lathe alone would draw one image over its whole height. */
const dressed = (w: Workshop, column: THREE.BufferGeometry, stone = w.m.limestone): THREE.BufferGeometry => {
  const [across, up] = stone.userData.tileMeters as readonly [number, number];
  return applyBoxUV(column, [across / AMAH, up / AMAH]);
};

/** The surface of a column wrapped round it, once or more. Projected from the sides it would break at each flute. */
const wrapped = (column: THREE.BufferGeometry, stone: THREE.Material, r: number): THREE.BufferGeometry => {
  const [across, up] = (stone.userData.tileMeters as readonly [number, number]).map((u) => u / AMAH) as [number, number];
  const turns = Math.max(1, Math.round((TAU * r) / across));
  const g = column.index ? column.toNonIndexed() : column;
  const at = g.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 3) {
    const angles = [0, 1, 2].map((q) => Math.atan2(at.getZ(i + q), at.getX(i + q)));
    const far = Math.max(...angles) - Math.min(...angles) > Math.PI; // across the seam
    angles.forEach((a, q) => {
      uv[(i + q) * 2] = (-(far && a < 0 ? a + TAU : a) / TAU) * turns;
      uv[(i + q) * 2 + 1] = at.getY(i + q) / up;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
};

/** The same column from afar: a base, a shaft that tapers, and a capital `cap` times as high as `r`. With eight `sides` or fewer, the base and the capital are one flare each. */
function plainColumn(h: number, r: number, sides = 10, cap = 1.3): THREE.BufferGeometry {
  if (sides < 9) {
    const pts = [[r * 1.3, 0], [r, r * 1.2], [r * 0.9, h - r * (cap + 0.1)], [r * 1.5, h]] as const;
    return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed();
  }
  const shaft = new THREE.LatheGeometry([[r * 1.42, 0], [r * 1.02, r], [r * 0.88, h - r * cap], [r * 1.4, h - r * 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed();
  const abacus = block(r * 3, r * 0.36, r * 3, 0, h - r * 0.18).toNonIndexed();
  return mergeGeometries([shaft, abacus], false)!;
}

/** A column of the stoas, with sixteen flutes between its base and its capital. */
function flutedColumn(h: number, r: number): THREE.BufferGeometry {
  const body = columnGeometry(h, r, 12);
  const [foot, neck] = [r * 1.25, h - r * 1.5];
  const flutes = new Sculpt();
  flutes.grid(2, 32, (i, j, o) => {
    const [t, a] = [i / 2, (j / 32) * TAU];
    const wide = (r * (1 - 0.12 * t)) * (j % 2 ? 0.96 : 1.05);
    o.x = Math.cos(a) * wide;
    o.y = foot + (neck - foot) * t;
    o.z = Math.sin(a) * wide;
  }, { closed: true });
  const shaft = flutes.build().toNonIndexed();
  for (const key of Object.keys(shaft.attributes)) if (!['position', 'normal', 'uv'].includes(key)) shaft.deleteAttribute(key);
  return mergeGeometries([body, shaft], false)!;
}

/**
 * A small room with walls on all sides and a doorway with a stone frame. `top` is its flat roof, a
 * coping where the sources leave it open to the sky, or a cutaway: no roof, and a low wall beside
 * the door, so that the visitor sees what is inside.
 */
function chamber(w: Workshop, x0: number, x1: number, z0: number, z1: number, y0: number, h: number, door: 'n' | 's', top: 'roof' | 'open' | 'cutaway' = 'roof', wall = w.m.limestone, cutHeight = 3): void {
  const { kit: k, m } = w;
  const c = mid(x0, x1);
  const tall = top === 'cutaway' ? cutHeight : h;
  const high = Math.min(9, h - 1);
  const hole: Hole[] = [{ a: c - 2, b: c + 2, y0, y1: y0 + high }];
  const s = door === 'n' ? -1 : 1;
  const face = door === 'n' ? z0 : z1;
  const back = door === 'n' ? z1 : z0;
  const side = (mat: THREE.Material, z: number, inward: number, t: number, lo: number, hi: number, holes: readonly Hole[]): void =>
    k.wall(mat, 'x', x0, x1, Math.min(z, z + inward * t), Math.max(z, z + inward * t), lo, hi, holes);
  for (const [mat, t, lo, hi, front] of [
    [wall, 0.8, y0, y0 + h, y0 + tall],
    ...(top === 'roof' ? [] : [[m.shish, 0.95, y0 + h, y0 + h + 0.35, 0] as const]),
  ] as const) {
    side(mat, back, s, t, lo, hi, []);
    if (front) side(mat, face, -s, t, lo, front, hole);
    else side(mat, face, -s, t, y0 + tall, y0 + tall + 0.35, tall < 9 ? [{ a: c - 2.0, b: c + 2.0, y0, y1: y0 + high }] : []);
    for (const [a, b] of [[x0, x0 + t], [x1 - t, x1]] as const) k.slab(mat, a, b, lo, hi, z0 + t, z1 - t);
  }
  const jut = (a: number, b: number, lo: number, hi: number, d: number): void =>
    k.slab(wall, a, b, lo, hi, Math.min(face - s * 0.8, face + s * d), Math.max(face - s * 0.8, face + s * d));
  const jambHigh = Math.min(high, tall);
  for (const d of signs) jut(c + d * 2.35 - 0.35, c + d * 2.35 + 0.35, y0, y0 + jambHigh, 0.22);
  if (top !== 'cutaway') jut(c - 3, c + 3, y0 + high, y0 + high + 0.7, 0.3);
  // Azarah chamber roofs are finished in dressed stone/plaster (ma'azivah), never exposed bare wood (Tamid 28b; Beis HaBechirah 1:9).
  if (top === 'roof') {
    k.slab(m.shish, x0 - 0.25, x1 + 0.25, y0 + h, y0 + h + 0.45, z0 - 0.25, z1 + 0.25);
    k.slab(m.pave, x0 - 0.1, x1 + 0.1, y0 + h + 0.45, y0 + h + 0.8, z0 - 0.1, z1 + 0.1);
  }
}

/**
 * Two leaves of a gate, each `half` wide and `h` high, opened against the passage behind the wall. They are 0.3 thick.
 * With `relief`, their plates carry bands of Peka'im and lilies, one in the middle of each panel and one between two panels.
 */
function openLeaves(w: Workshop, mat: THREE.Material, x: number, y: number, half: number, h: number, relief?: THREE.Material, k: Kit = w.kit): void {
  const studs: THREE.Matrix4[] = [];
  const rows = Math.round(h / 4);
  for (const s of signs) {
    const z = s * (half - 0.15);
    const plate = (a: number, b: number, lo: number, hi: number, za: number, zb: number): void => {
      if (relief) k.add(relief, onRelief(block(b - a, hi - lo, zb - za, mid(a, b), mid(lo, hi), mid(za, zb)), (2 * h) / rows, [x - half / 2, y, 0]), false);
      else k.slab(mat, a, b, lo, hi, za, zb);
    };
    plate(x - half, x, y, y + h, z - 0.15, z + 0.15);
    const inner = z - s * 0.15;
    const raise = (a: number, b: number, lo: number, hi: number, d: number): void => k.slab(mat, a, b, lo, hi, Math.min(inner, inner - s * d), Math.max(inner, inner - s * d));
    for (let i = 0; i < rows; i++) {
      const [lo, hi] = [y + (i * h) / rows + 0.35, y + ((i + 1) * h) / rows - 0.35];
      raise(x - half + 0.35, x - 0.35, lo, lo + 0.16, 0.12);
      raise(x - half + 0.35, x - 0.35, hi - 0.16, hi, 0.12);
      raise(x - half + 0.35, x - half + 0.51, lo, hi, 0.12);
      raise(x - 0.51, x - 0.35, lo, hi, 0.12);
      plate(x - half + 1.1, x - 1.1, lo + 0.7, hi - 0.7, Math.min(inner, inner - s * 0.16), Math.max(inner, inner - s * 0.16));
      for (let j = 0; j < 6; j++) studs.push(mx([x - half + 0.43 + (j * (half - 0.86)) / 5, lo - 0.35, inner], [0, 0, 0], [1, 1, 0.7]));
    }
    k.add(mat, new THREE.TorusGeometry(0.36, 0.06, 8, 24).translate(x - half + 0.9, y + 5, inner - s * 0.2), false);
  }
  const studGeo = new THREE.SphereGeometry(0.1, 6, 4);
  for (const mat4 of studs) k.add(mat, studGeo.clone().applyMatrix4(mat4), false);
  studGeo.dispose();
}

/**
 * Four sloping sides between the rectangle `outer` at depth `d0` and the rectangle `inner` at `d1`, round the point (u, y).
 * Both are [half width, half height]. They make the chamfer of a sunk panel, or the bevel of a raised one when `d1` is above `d0`.
 */
function bevelRing([u0, v0]: UV, d0: number, [u1, v1]: UV, d1: number, u: number, y: number): THREE.BufferGeometry {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const points: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [[a, b], [c, e]] = [corners[i]!, corners[(i + 1) % 4]!];
    const [p, q] = [[u + a * u0, y + b * v0, d0], [u + c * u0, y + e * v0, d0]];
    const [r, s] = [[u + c * u1, y + e * v1, d1], [u + a * u1, y + b * v1, d1]];
    points.push(...p, ...q, ...r, ...p, ...r, ...s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/**
 * The two leaves of the Nikanor gate, open against the passage like those of `openLeaves` and in the same place. Each has sunk
 * panels with chamfered frames, a raised field of `relief` in each, bosses on the rails, and a ring on its free edge.
 */
function sculptedLeaves(k: Kit, bronze: THREE.Material, relief: THREE.Material, x: number, y: number, half: number, h: number): void {
  const rows = Math.round(h / 4);
  const row = h / rows;
  const [edge, stile, rail, proud] = [half / 2, 0.46, 0.3, 0.12];
  const carved = (geo: THREE.BufferGeometry): THREE.BufferGeometry => onRelief(geo, 2 * row, [0, 0, 0]);
  const turned = (pts: Profile, seg: number, u: number, v: number, d: number): THREE.BufferGeometry =>
    new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg).rotateX(Math.PI / 2).translate(u, v, d);
  const inner = edge - stile;
  for (const s of signs) {
    // The face towards the passage. Its free edge is in the west.
    const f = new Face(k, [x - edge, y, s * (half - 0.3)], s > 0 ? NORTH : SOUTH);
    const free = s;
    f.add(relief, carved(block(half, h, 0.3, 0, h / 2, -0.15)), false);
    for (const e of signs) f.box(bronze, e < 0 ? -edge : inner, e < 0 ? -inner : edge, 0, h, 0, proud);
    for (let i = 0; i <= rows; i++) {
      const [lo, hi] = [Math.max(0, i * row - rail), Math.min(h, i * row + rail)];
      f.box(bronze, -inner, inner, lo, hi, 0, proud);
      const v = mid(lo, hi);
      for (const e of signs) f.add(bronze, turned([[0.19, 0], [0.19, 0.03], [0.13, 0.05], [0.12, 0.1], [0.07, 0.14], [0, 0.155]], 12, e * (edge - stile / 2), v, proud), false);
      for (let j = 0; j < 5; j++) f.add(bronze, turned([[0.1, 0], [0.085, 0.05], [0.05, 0.085], [0, 0.1]], 8, (j - 2) * 0.76, v, proud), false);
    }
    for (let i = 0; i < rows; i++) {
      const c = (i + 0.5) * row;
      const tall = row / 2 - rail;
      f.add(bronze, bevelRing([inner, tall], proud, [inner - 0.13, tall - 0.13], 0, 0, c));
      const [fu, fv] = [inner - 0.42, tall - 0.42];
      f.add(bronze, bevelRing([fu, fv], 0, [fu - 0.12, fv - 0.12], 0.1, 0, c));
      f.add(relief, carved(new THREE.PlaneGeometry(2 * (fu - 0.12), 2 * (fv - 0.12)).translate(0, c, 0.1)), false);
    }
    // The ring hangs from a boss on a bevelled plate.
    const [u, v] = [free * (edge - 0.62), 5.3];
    f.box(bronze, u - 0.46, u + 0.46, v - 0.66, v + 0.66, 0, 0.15);
    f.add(bronze, bevelRing([0.46, 0.66], 0.15, [0.37, 0.57], 0.2, u, v));
    f.box(bronze, u - 0.37, u + 0.37, v - 0.57, v + 0.57, 0.15, 0.2);
    f.add(bronze, turned([[0.2, 0], [0.2, 0.04], [0.13, 0.07], [0.12, 0.13], [0, 0.17]], 14, u, v + 0.26, 0.2), false);
    f.add(bronze, new THREE.TorusGeometry(0.32, 0.055, 6, 24).translate(u, v - 0.1, 0.28), false);
  }
}

/**
 * The women's gallery of the Tikun Gadol, round three sides of the court (Sukkah 51b, Middos 2:5), and the stone stairs outside the wall
 * by which they went up to it. The plan is `ezrasNashimGallery` of the flythrough, so that the ground under the walker is the same.
 * The four chambers in the corners stay open to the sky: the gallery passes 1.6 amos above their walls.
 */
function galleries(w: Workshop, plan: GalleryPlan, x0: number, x1: number, half: number, floor: number): void {
  const { kit: k, m } = w;
  const { deep, lift, corner, gateHalf } = GALLERY;
  const y = floor + lift;
  const columns: THREE.Matrix4[] = plan.columns.map(([x, z]) => mx([x, floor, z]));
  const balusters: THREE.Matrix4[] = [];
  const joists: THREE.Matrix4[] = [];
  // The runs along the walls meet the gates at one end, and the one in the east, with the corner cell, is the old east run.
  const span = x1 - x0 - 2 * corner;
  const rail = half - corner;
  const nsSeg = span / 2 - gateHalf;
  const eastSeg = rail - gateHalf;
  const [wall, east] = [plan.runs.find(({ id }) => id.startsWith('west-wall')), plan.runs.find(({ id }) => id.startsWith('east-wall-end'))];
  if (!wall || !east || Math.abs(wall.length - nsSeg) > 1e-6 || Math.abs(east.length + deep - eastSeg) > 1e-6) throw new Error('The gallery plan does not meet the gates and the chambers');
  // Split the north, south, and east galleries cleanly around all three 10-amah gate doorways, and round the corner chambers.
  const sides: Array<{ length: number; at: (u: number, d: number) => V3; yaw: number }> = [
    ...plan.runs.map((run) => ({ length: run.length, yaw: run.yaw, at: (u: number, d: number): V3 => [run.at(u, d)[0], 0, run.at(u, d)[1]] })),
  ];
  for (const [i, { length, at, yaw }] of sides.entries()) {
    const { rail: edge, free, aisles, back } = plan.runs[i]!;
    const box = (mat: THREE.Material, u0: number, u1: number, d0: number, d1: number, lo: number, hi: number): void => {
      const [a, b] = [at(u0, d0), at(u1, d1)];
      k.slab(mat, Math.min(a[0], b[0]), Math.max(a[0], b[0]), y + lo, y + hi, Math.min(a[2], b[2]), Math.max(a[2], b[2]));
    };
    box(m.cedar, 0, length, 0, deep, 0.1, 0.45); // floor boards
    box(m.cedar, edge[0], edge[1], deep, deep + 0.3, 0.1, 0.44); // the lip that carries the rail
    box(m.cedar, edge[0], edge[1], deep - 0.45, deep + 0.15, -0.75, -0.25); // beam on the columns
    // Three rising steps, so that those behind see over those in front. A door cuts through them.
    let from = 0;
    for (const [a, b] of [...aisles, [length, length] as const]) {
      if (a > from) for (let i = 0; i < 3; i++) box(m.cedar, from, a, 0, 4.2 - 1.3 * i, 0.45 + 0.6 * i, 1.05 + 0.6 * i);
      from = b;
    }
    box(m.cedar, edge[0], edge[1], deep - 0.05, deep + 0.17, 1.95, 2.12); // handrail
    box(m.cedar, edge[0], edge[1], deep - 0.02, deep + 0.14, 0.45, 0.58);
    // Return the rail at each exposed gallery end.
    free.forEach((open, end) => {
      if (!open) return;
      const u = end ? length - 0.1 : 0.1;
      box(m.cedar, u - 0.08, u + 0.08, 0, deep, 1.95, 2.12);
      for (let d = 1.8; d < deep; d += 0.7) box(m.cedar, u - 0.06, u + 0.06, d - 0.06, d + 0.06, 0.45, 1.95);
    });
    for (let u = edge[0] + 0.35; u < edge[1]; u += 0.7) { const p = at(u, deep + 0.06); balusters.push(mx([p[0], y + 0.58, p[2]])); }
    // Above the seats against the open top of a chamber, so that nobody falls in.
    if (back) {
      // Short posts on the coping of the chamber wall (1.25 below the boards) carry the edge of the floor.
      for (let u = back[0] + 1; u < back[1]; u += 3.5) box(m.limestone, u - 0.25, u + 0.25, -0.55, 0.15, -1.25, -0.3);
      box(m.cedar, back[0], back[1], -0.1, 0.12, 3.2, 3.37);
      for (let u = back[0] + 0.35; u < back[1]; u += 0.7) { const p = at(u, 0.01); balusters.push(mx([p[0], y + 2.27, p[2]], [0, 0, 0], [1, 0.68, 1])); }
    }
    for (let u = 0.6; u < length; u += 2) { const p = at(u, deep / 2 + 0.2); joists.push(mx([p[0], y - 0.08, p[2]], [0, yaw, 0])); }
  }
  batch(w, m.limestone, dressed(w, columnGeometry(11.25, 0.5)), columns, 'gallery-columns', { far: [{ shape: dressed(w, plainColumn(11.25, 0.5)), from: 26 }, { shape: dressed(w, plainColumn(11.25, 0.5, 6)), from: 50 }] });
  const baluster = new THREE.LatheGeometry([[0.05, 0], [0.085, 0.12], [0.05, 0.3], [0.095, 0.62], [0.05, 1.0], [0.08, 1.25], [0.05, 1.38]].map(([r, h]) => new THREE.Vector2(r, h)), 7);
  batch(w, m.cedar, baluster, balusters, 'gallery-balusters', { far: [{ shape: new THREE.CylinderGeometry(0.07, 0.07, 1.38, 3, 1, true).translate(0, 0.69, 0).toNonIndexed(), from: 18 }], cluster: 12, shadow: null });
  // The floor above them shades them already.
  const joistGeo = block(0.36, 0.36, deep + 0.7);
  for (const mat4 of joists) k.add(m.cedar, joistGeo.clone().applyMatrix4(mat4));
  joistGeo.dispose();
}

/**
 * The four stone stairs by which the women reached the gallery without crossing the court of the men (Sukkah 51b, Tiferes Yisrael Middos 2:5):
 * 24 risers from the Chel up along the outer walls to a landing in front of each upper door. They stand on solid stone down to the Chel.
 */
function galleryStairs(w: Workshop, plan: GalleryPlan, half: number, floor: number): void {
  const { kit: k, m } = w;
  const { doorHalf, doorHigh, wall } = GALLERY;
  const [sill, deck] = [floor + GALLERY.lift, plan.top];
  for (const { landing, z: [z0, z1], treads, open, dir } of plan.stairs) {
    // Stepped stone masses, 0.5 amah into the Chel steps so that nothing floats over them.
    k.slab(m.limestone, landing[0], landing[1], 0.5, deck, z0, z1);
    for (const { x, top } of treads) k.slab(m.limestone, x[0], x[1], 0.5, top, z0, z1);
    // A parapet on the outer side that follows the treads, and one round the open end of the landing.
    const [c0, c1] = z0 < 0 ? [z0 - 0.4, z0] : [z1, z1 + 0.4];
    const parapet = (a: number, b: number, top: number, [lo, hi]: readonly [number, number] = [c0, c1]): void => {
      k.slab(m.limestone, a, b, 0.5, top + 1, lo, hi);
      k.slab(m.shish, a - 0.08, b + 0.08, top + 1, top + 1.15, lo - 0.08, hi + 0.08);
    };
    for (const { x, top } of treads) parapet(x[0], x[1], top);
    parapet(landing[0], landing[1], deck);
    parapet(Math.min(open, open - dir * 0.4), Math.max(open, open - dir * 0.4), deck, [Math.min(z0, c0), Math.max(z1, c1)]);
  }
  // A stone sill through the wall of 3 level with the boards, and posts and a lintel round each door on the outside.
  for (const { x, side } of plan.doors) {
    const [a, b] = side < 0 ? [-half - wall, -half] : [half, half + wall];
    k.slab(m.limestone, x - doorHalf, x + doorHalf, sill, deck, a, b);
    const [c, d] = side < 0 ? [a - 0.25, a] : [b, b + 0.25];
    // The head is a low arch (rise 1.2): limestone fills the corners of the opening through the whole wall.
    const face = new Face(k, [x, sill, side < 0 ? a : b], side < 0 ? NORTH : SOUTH);
    const [r, rise] = [(doorHalf * doorHalf + 1.2 * 1.2) / 2.4, 1.2];
    const arc = Array.from({ length: 9 }, (_, i): UV => {
      const t = -Math.asin(doorHalf / r) * (1 - i / 8);
      return [r * Math.sin(t), doorHigh - r + r * Math.cos(t)];
    });
    for (const e of signs) face.cut(m.limestone, polygon([[e * doorHalf, doorHigh], [e * doorHalf, doorHigh - rise], ...arc.map(([u, v]): UV => [e * -u, v])]), -wall, 0);
    for (const e of signs) k.slab(m.shish, e < 0 ? x - doorHalf - 0.4 : x + doorHalf, e < 0 ? x - doorHalf : x + doorHalf + 0.4, deck, sill + doorHigh + 0.5, c, d);
    k.slab(m.shish, x - doorHalf - 0.4, x + doorHalf + 0.4, sill + doorHigh, sill + doorHigh + 0.5, c, d);
  }
}

/**
 * What is done in the four unroofed chambers in the corners of Ezras Nashim, each 40 by 40. Middos 2:5. Nezirim cook their Shelamim in the south-east and lay
 * their hair under the pot, Kohanim look for worms in the wood in the north-east, Metzora'im immerse in the north-west, and wine and oil are kept in the south-west.
 */
function lishkos(w: Workshop, x0: number, x1: number, half: number, y: number): void {
  const { kit: k, m } = w;
  const side = 40;
  const [west, east, north, south] = [x0 + side / 2, x1 - side / 2, -half + side / 2, half - side / 2];
  for (const x of [x0, x1 - side]) for (const [z0, z1] of [[-half, -half + side], [half - side, half]] as const) {
    k.slab(m.flagstone, x + 0.8, x + side - 0.8, y - 0.41, y + 0.06, z0 + 0.8, z1 - 0.8);
  }
  const floor = y + 0.06;

  // --- Lishkas HaNezirim: a hearth under each pot ------------------------------------------------
  const pots = [[-9, -6], [-1, -9], [7, -5], [-6, 4], [4, 4]].map(([x, z], i) => mx([east + x!, floor, south + z!], [0, i * 1.3, 0]));
  for (const mat4 of pots) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      k.add(m.old, block(0.9, 0.95, 0.8, 0, 0.45, 1.25).rotateY(a).applyMatrix4(mat4));
      k.add(m.cedar, new THREE.CylinderGeometry(0.13, 0.15, 2.4, 6).rotateX(Math.PI / 2 - 0.16).translate(0, 0.22, 0.5).rotateY(a + 0.6).applyMatrix4(mat4));
    }
    k.add(m.dark, new THREE.CylinderGeometry(1.18, 1.32, 0.05, 14).translate(0, 0.025, 0).applyMatrix4(mat4), false);
    k.add(EMBERS, new THREE.SphereGeometry(0.8, 9, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.3, 1).applyMatrix4(mat4), false);
    k.add(m.bronze, new THREE.LatheGeometry([[0, 0.85], [0.7, 0.92], [1.15, 1.3], [1.28, 1.8], [1.1, 2.35], [1.02, 2.5], [1.2, 2.62], [1.2, 2.7], [0.98, 2.62], [0.95, 2.3], [0, 2.28]].map(([r, h]) => new THREE.Vector2(r, h)), 16).applyMatrix4(mat4), false);
    for (const s of signs) k.add(m.bronze, new THREE.TorusGeometry(0.26, 0.05, 5, 10).translate(s * 1.36, 2.2, 0).applyMatrix4(mat4), false);
  }
  // --- Lishkas HaEtzim: tables to look the wood over ----------------------------------------------
  const tables = [[east - 10, north - 2, 0], [east - 2, north - 2, 0.06], [east + 6, north - 2, -0.05]] as const;
  for (const [x, z, yaw] of tables) {
    const mat4 = mx([x, floor, z], [0, yaw, 0]);
    k.add(m.cedar, block(5.4, 0.2, 2, 0, 1.8).applyMatrix4(mat4));
    for (const s of signs) for (const t of signs) k.add(m.cedar, block(0.24, 1.7, 0.24, s * 2.3, 0.85, t * 0.75).applyMatrix4(mat4));
    for (const [i, tz] of [-0.6, -0.1, 0.45].entries()) k.add(m.cedar, new THREE.CylinderGeometry(0.2, 0.22, 3.4, 7).rotateZ(Math.PI / 2).rotateY(0.05 * i).translate(0.3 - i * 0.4, 2.1, tz).applyMatrix4(mat4));
  }
  // --- Lishkas HaMetzora'im: the mikveh, with steps into the water --------------------------------
  const [a, b, c, d] = [west - 7, west + 7, north - 4.5, north + 4.5];
  k.ring(m.shish, a, b, c, d, 0.9, floor, floor + 1.2);
  k.slab(m.kachal, a, b, floor, floor + 0.08, c, d);
  for (let i = 0; i < 3; i++) {
    k.slab(m.shish, b + 0.9 + i * 0.8, b + 1.7 + i * 0.8, floor, floor + 1.2 - 0.4 * i, c + 2, d - 2); // up to the rim
    k.slab(m.marmora, b - 0.9 * (i + 1), b - 0.9 * i, floor, floor + 1.15 - 0.36 * i, c, d); // and down into it
  }
  // Negaim 14:8: Tanna Kamma active immersion water + linen modesty screen vs. R' Yehudah stone cover slab.
  w.variant('sheni-metzora-mikveh-active', true, () => {
    const mk = w.kit;
    mk.add(w.water, new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2).translate(mid(a, b), floor + 0.95, mid(c, d)), false);
    // Modest cedar-framed white linen curtain screen (sadin shel butz) shielding the south approach of the mikveh.
    const scZ = d + 1.85;
    const scCedar = w.noPointLights(m.cedar);
    const scLinen = w.noPointLights(m.linen);
    for (const sx of [a - 0.4, mid(a, b), b + 0.4]) {
      mk.cyl(scCedar, sx, floor, scZ, 0.14, 4.4, 8);
      mk.sph(w.noPointLights(m.bronze), sx, floor + 4.46, scZ, 0.16, 8);
    }
    mk.slab(scCedar, a - 0.48, b + 0.48, floor + 4.18, floor + 4.34, scZ - 0.10, scZ + 0.10);
    mk.slab(scLinen, a - 0.25, b + 0.25, floor + 0.28, floor + 4.16, scZ - 0.06, scZ + 0.06);
  });
  w.variant('sheni-metzora-mikveh-covered', false, () => {
    const mk = w.kit;
    // Fitted segmented marble & limestone cover slabs sealing the immersion basin (R' Yehudah — no extra immersion).
    mk.slab(w.noPointLights(m.limestone), a - 0.22, b + 0.22, floor + 1.18, floor + 1.38, c - 0.22, d + 0.22);
    for (let s = 0; s < 4; s++) {
      const sx0 = a - 0.14 + (s * (b - a + 0.28)) / 4;
      const sx1 = a - 0.14 + ((s + 1) * (b - a + 0.28)) / 4 - 0.10;
      mk.slab(w.noPointLights(m.shish), sx0, sx1, floor + 1.38, floor + 1.48, c - 0.14, d + 0.14);
      mk.add(w.noPointLights(m.bronze), new THREE.TorusGeometry(0.18, 0.036, 6, 12).rotateX(Math.PI / 2).translate(mid(sx0, sx1), floor + 1.50, mid(c, d)), false);
    }
  });
  for (const z of [-half + 3.4, -half + side - 3]) k.slab(m.limestone, west - 14, west + 12, floor, floor + 0.95, z - 0.8, z + 0.8);
  // --- Beis Shemaniya: jars of wine and oil in racks, and the marble table with the measures -------
  const jars = range(3).flatMap((row) => range(11).map((i) => mx([west - 14 + i * 2.5, floor + 0.35, south - 6 + row * 6.5], [0, i * 2.1 + row, 0], [1, 0.94 + ((i * 7 + row * 3) % 5) * 0.03, 1])));
  const jarGeo = mergeGeometries([
    new THREE.LatheGeometry([[0, 0], [0.32, 0.2], [0.86, 1.4], [0.86, 2.45], [0.38, 3.3], [0.52, 3.7], [0, 3.4]].map(([r, h]) => new THREE.Vector2(r, h)), 7).toNonIndexed(),
    ...signs.map((s) => new THREE.TorusGeometry(0.42, 0.09, 3, 5, Math.PI).rotateZ(-s * Math.PI / 2).translate(s * 0.5, 2.9, 0).toNonIndexed()),
  ], false)!;
  for (const mat4 of jars) k.add(m.clay, jarGeo.clone().applyMatrix4(mat4), false);
  jarGeo.dispose();
  for (let row = 0; row < 3; row++) {
    const z = south - 6 + row * 6.5;
    for (const s of signs) k.slab(m.cedar, west - 15.4, west + 12.4, floor + 1.3, floor + 1.55, z + s * 1.02 - 0.1, z + s * 1.02 + 0.1);
    for (let i = 0; i <= 4; i++) for (const s of signs) k.slab(m.cedar, west - 15.4 + i * 6.9, west - 15.2 + i * 6.9, floor, floor + 1.55, z + s * 1.02 - 0.1, z + s * 1.02 + 0.1);
  }
  k.slab(m.shish, west - 6, west + 4, floor + 1.9, floor + 2.2, south - 12.6, south - 10.4);
  for (const s of signs) k.slab(m.marmora, west - 1 + s * 4 - 0.4, west - 1 + s * 4 + 0.4, floor, floor + 1.9, south - 12.2, south - 10.8);
  [0.34, 0.42, 0.5, 0.58, 0.66, 0.76].forEach((r, i) => k.lathe(i % 2 ? m.silver : m.bronze, west - 5 + i * 1.6, floor + 2.2, south - 11.5, [[r * 0.8, 0], [r, r * 0.3], [r * 0.9, r * 1.5], [r * 1.05, r * 1.8], [r * 0.9, r * 1.7], [r * 0.8, r * 0.3], [0, r * 0.2]], 14));

  // --- The thirteen chests of the Mikdash, with a horn that is narrow at its mouth. Shekalim 6:5 ---
  const chests = [71, 75.5, 80, 84.5, 106.5, 111, 115.5].flatMap((x) => signs.map((s) => [x, s] as const)).slice(1);
  const hornGeo = new THREE.LatheGeometry([[0.5, 1.76], [0.34, 2.2], [0.17, 2.9], [0.13, 3.2], [0.18, 3.28], [0.1, 3.2]].map(([r, h]) => new THREE.Vector2(r, h)), 10);
  for (const [x, s] of chests) {
    const mat4 = mx([x, y + 0.04, s * (half - 9.4)], [0, s > 0 ? Math.PI : 0, 0]);
    k.add(m.cedar, block(1.5, 1.7, 1.3, 0, 0.95).applyMatrix4(mat4));
    for (const h of [0.2, 1.7]) k.add(m.bronze, block(1.6, 0.12, 1.4, 0, h).applyMatrix4(mat4));
    k.add(m.bronze, hornGeo.clone().applyMatrix4(mat4), false);
  }
  hornGeo.dispose();
  // Shekalim 6:5: R' Yehudah — chests #3 & #4 both hold voluntary Olah offerings (twin gilded bronze Olah plaque caps).
  w.variant('sheni-shofaros-r-yehudah', false, () => {
    const sk = w.kit;
    const capGold = w.noPointLights(m.gold);
    const capBronze = w.noPointLights(m.brightBronze);
    for (const idx of [2, 3]) {
      const entry = chests[idx];
      if (!entry) continue;
      const [cx, s] = entry;
      const mat4 = mx([cx, y + 0.04, s * (half - 9.4)], [0, s > 0 ? Math.PI : 0, 0]);
      // Gilded bronze rim collar crowning the horn mouth & raised voluntary-Olah inscription crest tablet on the chest brow.
      sk.add(capGold, new THREE.TorusGeometry(0.21, 0.045, 8, 16).rotateX(Math.PI / 2).translate(0, 3.24, 0).applyMatrix4(mat4), false);
      sk.add(capBronze, block(1.36, 0.46, 0.12, 0, 2.04, 0.62).applyMatrix4(mat4), false);
      sk.add(capGold, block(1.18, 0.32, 0.06, 0, 2.04, 0.68).applyMatrix4(mat4), false);
    }
  });
}

/** Where Lishkas HaGazis stands in each reading, and the middle of its two doors. */
interface GazisPlan {
  /** 1 in the south, -1 in the north. */
  side: 1 | -1;
  /** The door to the Azarah, and the door to the Chel. */
  inner: number;
  outer: number;
  /** The Rambam divides the room across, so that its western half is not holy. */
  split: 'wall' | 'across';
}

const GAZIS = { x0: 3, x1: 23, deep: 9, high: 12 } as const;

/**
 * Lishkas HaGazis, half within the Azarah and half outside, with a door to each (Yoma 25a, Middos 5:4). The Sanhedrin sat
 * "like half of a round threshing floor", so that each saw the others (Sanhedrin 4:3). Every bench is open before the outer
 * door, so that one can walk from one door to the other.
 */
function gazis(w: Workshop, line: number, floor: number, { side, inner, outer, split }: GazisPlan, podiumBase = floor): void {
  const { kit: k, m } = w;
  const { x0, x1, deep, high } = GAZIS;
  const t = 0.8;
  const across = split === 'across';
  /** A box by its distance from the line of the wall of the Azarah: out of the Azarah is positive. */
  const box = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void =>
    k.slab(mat, a, b, lo, hi, Math.min(side * (line + d0), side * (line + d1)), Math.max(side * (line + d0), side * (line + d1)));
  const doorway = (c: number): Hole => ({ a: c - 2, b: c + 2, y0: floor, y1: floor + 9 });
  const wallAcross = (d0: number, d1: number, c: number, tall: number): void => {
    const [z0, z1] = [side * (line + d0), side * (line + d1)];
    k.wall(m.limestone, 'x', x0, x1, Math.min(z0, z1), Math.max(z0, z1), floor, floor + tall, [doorway(c)]);
  };
  // The foundation outside the wall, and the paving.
  box(m.limestone, x0, x1, 0, floor, 0, deep);
  box(m.pave, x0 + t, x1 - t, floor, floor + 0.05, -deep + t, deep - t);
  for (const [c, d] of [[inner, -deep], [outer, deep - t]] as const) box(m.shish, c - 2, c + 2, floor, floor + 0.05, d, d + t);
  // The wall towards the court is low, so that one sees the Sanhedrin.
  wallAcross(-deep, -deep + t, inner, 3);
  wallAcross(deep - t, deep, outer, high);
  for (const [a, b] of [[x0, x0 + t], [x1 - t, x1]] as const) {
    box(m.limestone, a, b, floor, floor + high, -deep + t, deep - t);
    box(m.shish, a - 0.08, b + 0.08, floor + high, floor + high + 0.35, -deep - 0.08, deep + 0.08);
  }
  box(m.shish, x0 + t, x1 - t, floor + high, floor + high + 0.35, deep - t - 0.08, deep + 0.08);
  // Stop inner coping at the marble jamb outer edges (inner ± 2.7) so jambs sit flush without overlap.
  for (const [a, b] of [[x0 + t, inner - 2.7], [inner + 2.7, x1 - t]] as const) box(m.shish, a, b, floor + 3, floor + 3.35, -deep - 0.08, -deep + t + 0.08);
  // Inner cutaway doorway: clamp jambs flush with the 3.35 coping, omit floating lintel, and inset inner face by 0.03 to avoid z-fighting.
  // When the inner doorway stands above the Ezras Yisrael podium (podiumBase < floor), extend the proud outer front marble casing
  // down to podiumBase so engaged pilasters seat solidly onto the lower floor beside the five marble steps.
  for (const e of signs) {
    const jx0 = inner + e * 2.34 - 0.36;
    const jx1 = inner + e * 2.34 + 0.36;
    if (podiumBase < floor && jx1 > 11.5) {
      box(m.shish, jx0, jx1, floor, floor + 3.35, -deep, -deep + t - 0.03);
      box(m.shish, jx0, jx1, podiumBase, floor + 3.35, -deep - 0.22, -deep);
    } else {
      box(m.shish, jx0, jx1, floor, floor + 3.35, -deep - 0.22, -deep + t - 0.03);
    }
  }
  // Outer full-height doorway: inset inner back face by 0.03 (and reveal/soffit proud by 0.02) to eliminate coplanar z-fighting.
  for (const e of signs) box(m.shish, outer + e * 2.34 - 0.36, outer + e * 2.34 + 0.36, floor, floor + 9, deep - t + 0.03, deep + 0.22);
  box(m.shish, outer - 3, outer + 3, floor + 8.98, floor + 9.7, deep - t + 0.03, deep + 0.22);
  // Subtle marble corner return caps closing the bare cutaway parapet ends beside the Sanhedrin elders.
  for (const [cx0, cx1] of [[x0, x0 + t + 0.08], [x1 - t - 0.08, x1]] as const) {
    box(m.shish, cx0, cx1, floor + 3, floor + 3.35, -deep - 0.08, -deep + t + 0.08);
  }
  // Recessed cedar double door inside the far outer doorway of Lishkas HaGazis with dark center seam.
  box(m.cedar, outer - 1.98, outer + 1.98, floor + 0.04, floor + 8.96, deep - t * 0.5 - 0.08, deep - t * 0.5 + 0.08);
  box(m.dark, outer - 0.05, outer + 0.05, floor + 0.04, floor + 8.96, deep - t * 0.5 - 0.1, deep - t * 0.5 + 0.1);

  // The benches: `u` runs along the open side, `d` away from it.
  const centre: V3 = [13, floor, side * line];
  const f = new Face(k, centre, across ? WEST : side > 0 ? SOUTH : NORTH);
  /** Parts of the half ring that leave the way to the outer door open, 4 amos wide. */
  const parts = (r0: number, r1: number): THREE.Shape[] => {
    const part = (a0: number, a1: number, b0: number, b1: number): THREE.Shape => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r1, a0, a1, false);
      shape.absarc(0, 0, r0, b1, b0, true);
      return shape.closePath();
    };
    if (!across) {
      const [a, b] = [Math.acos(2 / r1), Math.acos(2 / r0)];
      return [part(0, a, 0, b), part(Math.PI - a, Math.PI, Math.PI - b, Math.PI)];
    }
    const [near, far] = [13 - outer - 2, 13 - outer + 2];
    const [a, b] = [Math.asin(near / r1), Math.asin(near / r0)];
    const ends = [part(0, a, 0, b), part(Math.PI - a, Math.PI, Math.PI - b, Math.PI)];
    if (r0 <= far) return ends;
    const [c, d] = [Math.asin(far / r1), Math.asin(far / r0)];
    return [...ends, part(c, Math.PI - c, d, Math.PI - d)];
  };
  const ring = (mat: THREE.Material, y: number, r0: number, r1: number, h: number): void => {
    for (const shape of parts(r0, r1)) f.add(mat, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, y + h, 0));
  };
  // Three tiers for the seventy-one, with a footrest before each bench.
  for (const [i, r] of [5.1, 6.3, 7.5].entries()) {
    ring(m.limestone, 0, r, r + 1.2, 0.35 + 0.75 * i + 0.55);
    ring(m.shish, 0.9 + 0.75 * i, r + 0.42, r + 1.2, 0.2);
  }
  // The seat of the Nasi in the middle of the first row, with a high back.
  f.box(m.shish, -0.8, 0.8, 0.05, 1.25, 4.75, 6);
  f.box(m.shish, -0.8, 0.8, 1.25, 3.3, 5.7, 6);
  for (const s of signs) f.box(m.shish, s * 0.7 - 0.12, s * 0.7 + 0.12, 1.25, 1.9, 4.85, 5.8);
  // The two scribes stand before them, right and left, each with his desk.
  for (const s of signs) {
    f.box(m.cedar, s * 2.6 - 0.7, s * 2.6 + 0.7, 1.75, 1.87, -1.4, -0.5);
    for (const a of signs) for (const b of signs) f.box(m.cedar, s * 2.6 + a * 0.6 - 0.06, s * 2.6 + a * 0.6 + 0.06, 0, 1.75, -0.95 + b * 0.36 - 0.06, -0.95 + b * 0.36 + 0.06);
  }
  // Half of the room is holy and half is not. The line marks the border: the wall of the Azarah, or the middle of the room.
  if (across) k.slab(m.redLine, 12.92, 13.08, floor + 0.05, floor + 0.07, side * line - deep + t, side * line + deep - t, false);
  else box(m.redLine, x0 + t, x1 - t, floor + 0.05, floor + 0.07, -0.08, 0.08);
}

/**
 * The way to the outer door of Lishkas HaGazis: a landing level with the floor, and a flight on each side along the wall, half
 * an amah up and half an amah on for each step, as for all steps of the Mikdash (Middos 2:3). Each ends on a terrace at
 * the top of the Chel. All of it stands within the Soreg. The sources do not describe this way.
 */
function gazisStairs(w: Workshop, line: number, floor: number, foot: number, { side, outer }: GazisPlan): void {
  const { kit: k, m } = w;
  const { x0, x1, deep } = GAZIS;
  const wide = 3.2, cheek = 0.45, steps = Math.round((floor - foot) * 2), end = 2 + steps / 2;
  // `u` runs along X, whatever the side.
  const f = new Face(k, [outer, 0, side * (line + deep)], side > 0 ? SOUTH : NORTH);
  const at = (x: number): number => side * (x - outer);
  /** The line of the treads from the landing to the terrace, raised by `up`. */
  const treads = (e: number, up: number): UV[] => range(steps).flatMap((i): UV[] => {
    const u = 2 + i / 2, y = floor - i / 2 + up;
    return [[e * u, y], [e * u, y - 0.5]];
  }).concat([[e * end, foot + up]]);
  const block = (up: number): THREE.Shape => polygon([[-end, 0], [end, 0], ...treads(1, up).reverse(), ...treads(-1, up)]);
  f.cut(m.limestone, block(-0.1), 0, wide - cheek);
  f.cut(m.limestone, block(1.5), wide - cheek, wide);
  f.box(m.pave, -2, 2, floor - 0.1, floor, 0, wide - cheek);
  f.box(m.shish, -2.2, 2.2, floor + 1.5, floor + 1.75, wide - cheek - 0.1, wide);
  for (const e of signs) {
    for (let i = 1; i <= steps; i++) {
      const [a, b] = [e * (1.5 + i / 2), e * (2.06 + i / 2)];
      f.box(m.shish, Math.min(a, b), Math.max(a, b), floor - i / 2 - 0.1, floor - i / 2, 0, wide - cheek);
    }
    // How far the chamber reaches on this side of its outer door.
    const free = Math.abs(at(e * side > 0 ? x1 : x0));
    // The terrace, from the wall of the Azarah to the foot of the flight, and a pier at the end of the cheek. Where the chamber
    // reaches past the flight, the terrace goes 2 amos beyond its corner, so that there is a way on to the Chel.
    const far = Math.max(end, free) + 2;
    const top = 3.5 - deep; // where the highest step of the Chel ends, at the same height
    const [a, b] = [Math.min(e * end, e * far), Math.max(e * end, e * far)];
    f.box(m.limestone, a, b, 0, foot - 0.1, top, wide);
    f.box(m.pave, a, b, foot - 0.1, foot, top, wide);
    const pier = e * (end - 0.1);
    f.box(m.shish, pier - 0.4, pier + 0.4, foot, foot + 2.3, wide - 0.62, wide);
    // Beyond the chamber the flight stands free, so a second cheek guards its inner side.
    const first = Math.max(0, Math.ceil((free - 2) * 2));
    for (let i = first; i < steps; i++) {
      const [p, q] = [e * (2 + i / 2), e * (2.5 + i / 2)];
      f.box(m.limestone, Math.min(p, q), Math.max(p, q), 0, floor - i / 2 + 1, -cheek, 0);
    }
  }
}

/** Five steps from Ezras Yisrael up to a door of the eastern chambers, whose floor is level with Ezras Kohanim. `z` is the face of the door. */
function doorSteps(w: Workshop, x: number, z: number, s: 1 | -1, low: number, high: number): void {
  // The 0.02 keeps the treads apart from those of the Duchan, which some of them cross at the same heights.
  for (let i = 0; i < 5; i++) {
    const [a, b] = [z - s * (4 - 0.8 * i), z - s * (3.2 - 0.8 * i)];
    w.kit.slab(w.m.shish, x - 2, x + 2, low, low + (i + 1) * (high - low) / 5 + 0.02, Math.min(a, b), Math.max(a, b));
  }
}

/**
 * The six chambers of the Azarah, in its eastern part (Middos 5:3-4). The Mishnah, as it stands, has HaGazis, HaGolah and
 * HaEtz in the south. The Rambam has them in the north (Beis HaBechirah 5:17, Commentary to Middos 5:3).
 */
function azarahChambers(w: Workshop, half: number, levels: { kohanim: number; yisrael: number; nashim: number }, top: number, plan: GazisPlan): void {
  const { m } = w;
  const { side } = plan;
  const { kohanim: y, yisrael: low, nashim: foot } = levels;
  const deep = 12;
  const k = w.kit;
  const span = (s: number, a: number, b: number): [number, number] => s > 0 ? [a, b] : [-b, -a];
  const other = side > 0 ? -1 : 1;
  const room = (x0: number, x1: number, s: number, kind: 'roof' | 'cutaway' = 'roof'): void =>
    chamber(w, x0, x1, ...span(s, half - deep, half), y, 12, s > 0 ? 'n' : 's', kind);
  // HaGazis passes through the wall. Opposite it, the wall is whole, with its piers outside.
  k.slab(m.limestone, 3.8, 22.2, y, y + 12.3, ...span(other, half, half + 3));
  const high = top - 1.2 - foot;
  for (const x of [10, 20]) for (const shape of [boss(2.6, high, 0.45), boss(3, 0.8, 0.7), boss(3, 0.6, 0.7).translate(0, high - 0.6, 0)]) {
    k.add(m.shish, shape.applyMatrix4(mx([x, foot, other * (half + 3)], [0, other > 0 ? SOUTH : NORTH, 0])));
  }
  // The floor of Ezras Yisrael is 2½ amos lower, so the eastern two stand on a podium.
  const otherSpan = span(other, half - deep, half);
  const otherInner = span(other, half - deep + 0.8, half - 0.8);
  k.slab(m.limestone, 11.5, 23, low, y, ...span(side, half - GAZIS.deep, half));
  pierced(k, m.limestone, [11.5, 23, otherSpan[0], otherSpan[1]], low, y, [[11.5, 22.2, otherInner[0], otherInner[1]]]);
  k.slab(m.limestone, 11.5, 22.2, low, y - 0.35, ...otherInner);
  gazis(w, half, y, plan, low);
  gazisStairs(w, half, y, foot, plan);
  doorSteps(w, plan.inner, side * (half - GAZIS.deep), side, low, y);
  room(3, 23, other); // HaMelach
  k.slab(m.pave, 3.8, 22.2, y - 0.35, y + 0.05, ...otherInner);
  doorSteps(w, 13, other * (half - deep), other, low, y);
  room(-13, 3, side, 'cutaway'); // HaGolah
  // Clean marble corner return caps terminating the bare west/east cutaway wall ends of Lishkas HaGolah.
  {
    const [gz0, gz1] = span(side, half - deep, half - deep + 0.8);
    for (const [gx0, gx1] of [[-13.06, -12.14], [2.14, 3.06]] as const) {
      k.slab(m.shish, gx0, gx1, y + 3.0, y + 3.38, gz0 - 0.08, gz1 + 0.08);
      k.slab(m.shish, gx0, gx1, y, y + 3.0, side > 0 ? gz0 - 0.12 : gz1 - 0.02, side > 0 ? gz0 + 0.02 : gz1 + 0.12);
    }
  }
  golahWell(w, -5, y + 0.04, side * (half - 6), w.water);
  room(-13, 3, other); // HaParvah
  // Neat limestone corner pilaster with shish base/cap trim framing the vertical seam at HaParvah's west face (x = -13).
  {
    const faceZ = other * (half - deep);
    const z0 = other < 0 ? faceZ : faceZ - 0.28;
    const z1 = other < 0 ? faceZ + 0.28 : faceZ;
    k.slab(m.limestone, -13.36, -12.64, y, y + 12, z0, z1);
    k.slab(m.shish, -13.28, -12.64, y, y + 0.55, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);
    k.slab(m.shish, -13.28, -12.64, y + 11.62, y + 11.98, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);
  }
  room(-42, -26, side); // HaEtz
  room(-42, -26, other); // HaMedichin
  // The bath of the Kohen Gadol on the roof of HaParvah. Middos 5:3.
  // Shifted 0.5 amos east (x: -6.5..-2.5, outer kerb -7.1..-1.9) to clear the immersion screen post at (-7.68, -59.02).
  const bath = span(other, half - 8, half - 4);
  k.ring(m.shish, -6.5, -2.5, ...bath, 0.6, y + 12.8, y + 13.9);
  k.ring(m.shish, -6.5, -2.5, ...bath, 0.72, y + 13.9, y + 14.04);
  k.slab(m.shish, -6.5, -2.5, y + 12.8, y + 13, ...bath);
  const stepZ0 = other < 0 ? bath[1] + 0.6 : bath[0] - 1.4;
  k.slab(m.shish, -5.3, -3.7, y + 12.8, y + 13.25, stepZ0, stepZ0 + 0.8);
  const upperStepZ0 = other < 0 ? bath[1] + 0.6 : bath[0] - 1.0;
  k.slab(m.shish, -5.3, -3.7, y + 13.25, y + 13.62, upperStepZ0, upperStepZ0 + 0.4);
  k.add(w.water, new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(-4.5, y + 13.6, other * (half - 6)), false);
}

/** Lishkas HaGolah: a well with a wheel over it, which gave water to the whole Azarah. Middos 5:4. */
function golahWell(w: Workshop, x: number, y: number, z: number, water: THREE.Material): void {
  const { kit: k, m } = w;
  k.lathe(m.limestone, x, y, z, [[1.75, 0], [1.75, 0.2], [1.5, 0.26], [1.46, 1.2], [1.62, 1.28], [1.62, 1.5], [1.12, 1.5], [1.08, 1.3], [1.08, 0]], 40, true);
  k.add(water, new THREE.CircleGeometry(1.1, 32).rotateX(-Math.PI / 2).translate(x, y + 0.5, z), false);
  const hub = y + 4.6;
  for (const s of signs) {
    k.slab(m.cedar, x - 0.2, x + 0.2, y, hub + 0.5, z + s * 2.05 - 0.2, z + s * 2.05 + 0.2);
    for (const d of signs) k.rod(m.cedar, [x + d * 1.3, y, z + s * 2.05], [x, y + 2.6, z + s * 2.05], 0.11, 8);
  }
  k.slab(m.cedar, x - 0.16, x + 0.16, hub + 0.5, hub + 0.82, z - 2.5, z + 2.5);
  k.rod(m.cedar, [x, hub, z - 2.35], [x, hub, z + 2.9], 0.14, 12);
  // The wheel: two rims with treads between them, and eight spokes.
  for (const s of signs) {
    k.add(m.cedar, new THREE.TorusGeometry(1.5, 0.09, 8, 40).translate(x, hub, z + s * 0.42), false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      k.rod(m.cedar, [x, hub, z + s * 0.42], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + s * 0.42], 0.055, 6);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    k.rod(m.cedar, [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z - 0.5], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + 0.5], 0.05, 5);
  }
  for (const e of signs) k.rod(m.cedar, [x, hub, z + 2.9], [x + e * 0.75, hub, z + 2.9], 0.06, 6);
  // Rope round the axle, and a bucket above the water.
  for (let i = 0; i < 7; i++) k.add(m.rope, new THREE.TorusGeometry(0.18, 0.05, 6, 16).translate(x, hub, z + 0.8 + i * 0.1), false);
  k.add(m.rope, ropeGeometry(8, 4, 3).applyMatrix4(link([x + 0.2, y + 2.6, z + 0.75], [x + 0.2, hub, z + 0.85], 0.045)), false);
  k.lathe(m.cedar, x + 0.2, y + 1.7, z + 0.75, [[0.001, 0], [0.3, 0], [0.38, 0.62], [0.33, 0.62], [0.27, 0.06], [0.001, 0.06]], 16);
  for (const h of [0.12, 0.46]) k.add(m.bronze, new THREE.TorusGeometry(0.33 + h * 0.08, 0.025, 5, 20).rotateX(Math.PI / 2).translate(x + 0.2, y + 1.7 + h, z + 0.75), false);
  k.add(m.bronze, new THREE.TorusGeometry(0.34, 0.025, 6, 16, Math.PI).translate(x + 0.2, y + 2.3, z + 0.75), false);
  // Subterranean Bor HaGolah cistern chamber directly beneath the draw-wheel curb (Middos 5:4, Eruvin 104b).
  // Kept strictly below the Azarah floor slab so exterior views stay clean with zero z-fighting.
  w.about('bor_hagolah_cisterns', () => {
    const [cx0, cx1, cz0, cz1] = [x - 5.2, x + 5.2, z - 5.2, z + 5.2];
    const [floorY, waterY, springY, crownY] = [1.2, 4.6, 7.0, 10.2];
    const vaultMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    vaultMat.name = 'moked-tunnel-golah-cistern';
    vaultMat.vertexColors = true;
    vaultMat.emissive = new THREE.Color('#2c444c');
    vaultMat.emissiveIntensity = 0.34;
    vaultMat.defines = { ...vaultMat.defines, TB_NO_POINT_LIGHTS: '' };
    vaultMat.side = THREE.FrontSide;
    w.ownMaterial(vaultMat);
    const bakeCistern = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      const pos = geo.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const aqua = py < waterY + 2.6 ? smoothstep(waterY + 2.6 - py, 0, 2.6) * 0.24 : 0;
        const base = 0.68 - smoothstep(py, springY, crownY) * 0.14;
        cols[i * 3] = Math.max(0.38, base * 0.92 - aqua * 0.16);
        cols[i * 3 + 1] = Math.min(1.06, base * 0.98 + aqua * 0.16);
        cols[i * 3 + 2] = Math.min(1.16, base * 1.02 + aqua * 0.38);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return geo;
    };
    const cisternGeos: THREE.BufferGeometry[] = [];
    const pushBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1));
      const ni = g.index ? g.toNonIndexed() : g;
      if (ni !== g) g.dispose();
      cisternGeos.push(bakeCistern(ni));
    };
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY - 0.4, floorY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx0 - 0.5, cx0, floorY, springY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx1, cx1 + 0.5, floorY, springY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY, crownY, cz0 - 0.5, cz0);
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY, crownY, cz1, cz1 + 0.5);
    // Barrel vault shell over the cistern
    const half = (cx1 - cx0) / 2;
    const rise = crownY - springY;
    const shell = new THREE.Shape();
    shell.moveTo(-(half + 0.5), 0);
    shell.lineTo(-(half + 0.5), rise + 0.5);
    shell.lineTo(half + 0.5, rise + 0.5);
    shell.lineTo(half + 0.5, 0);
    shell.lineTo(half, 0);
    for (let i = 0; i <= 14; i++) {
      const ang = (i / 14) * Math.PI;
      shell.lineTo(Math.cos(ang) * half, Math.sin(ang) * rise);
    }
    shell.closePath();
    const vRaw = new THREE.ExtrudeGeometry(shell, { depth: cz1 - cz0, bevelEnabled: false, curveSegments: 14 }).translate(x, springY, cz0);
    const vGeo = vRaw.index ? vRaw.toNonIndexed() : vRaw;
    if (vGeo !== vRaw) vRaw.dispose();
    cisternGeos.push(bakeCistern(vGeo));
    // Vertical stone well shaft descending from beneath the Azarah curb into the vaulted cavern.
    const shaftRaw = new THREE.CylinderGeometry(1.48, 1.56, y - 0.4 - (crownY - 0.4), 16, 1, true).translate(x, mid(crownY - 0.4, y - 0.4), z);
    const shaftGeo = shaftRaw.index ? shaftRaw.toNonIndexed() : shaftRaw;
    if (shaftGeo !== shaftRaw) shaftRaw.dispose();
    cisternGeos.push(bakeCistern(shaftGeo));
    // Connecting Amas HaMayim feeder conduit running inward toward Bor HaGadol
    const dir = z > 0 ? -1 : 1;
    const cRaw = new THREE.CylinderGeometry(0.42, 0.42, 4.0, 10).rotateX(Math.PI / 2).translate(x, floorY + 2.8, z + dir * 7.0);
    const cGeo = cRaw.index ? cRaw.toNonIndexed() : cRaw;
    if (cGeo !== cRaw) cRaw.dispose();
    cisternGeos.push(bakeCistern(cGeo));
    const merged = mergeGeometries(cisternGeos, false)!;
    for (const g of cisternGeos) g.dispose();
    const cisternMesh = new THREE.Mesh(merged, vaultMat);
    cisternMesh.name = 'moked-tunnel-bor-hagolah-stone';
    cisternMesh.castShadow = false;
    cisternMesh.receiveShadow = false;
    tagSource(cisternMesh, 'bor_hagolah_cisterns');
    w.solids.add(cisternMesh);
    // Single upward-facing turquoise water plane at cistern pool level.
    const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0 - 0.1, cz1 - cz0 - 0.1).rotateX(-Math.PI / 2).translate(x, waterY, z), water);
    poolWater.name = 'moked-mikveh-golah-water';
    poolWater.castShadow = false;
    tagSource(poolWater, 'bor_hagolah_cisterns');
    w.solids.add(poolWater);
  });
}

// --- Gates and chambers of Middos, chapters 1 and 2 ---------------------------------------------

type UV = readonly [number, number];
/** An arched or square opening: middle, half width, height of the springing (or of the lintel), and the rise of its head. */
interface Bay { c: number; r: number; spring: number }

/** The outline of a wall from `from` to `to`, with arched openings in it that stand on its foot `y0`. */
function archedOutline(from: number, to: number, y0: number, y1: number, bays: readonly Bay[]): THREE.Shape {
  const shape = new THREE.Shape().moveTo(from, y0);
  for (const { c, r, spring } of bays) {
    shape.lineTo(c - r, y0);
    if (spring > y0) shape.lineTo(c - r, spring);
    shape.absarc(c, spring, r, Math.PI, 0, true);
    if (spring > y0) shape.lineTo(c + r, y0);
  }
  return shape.lineTo(to, y0).lineTo(to, y1).lineTo(from, y1).closePath();
}

/** The half ring of an archivolt. */
function archRing(c: number, spring: number, r0: number, r1: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(c, spring, r1, 0, Math.PI, false);
  shape.absarc(c, spring, r0, Math.PI, 0, true);
  return shape.closePath();
}

const polygon = (pts: readonly UV[]): THREE.Shape => new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y)));

/**
 * Work on the face of a wall: `u` runs along it, `y` up, and `d` out of it towards the one who comes. `at` is the foot
 * of the middle of the gate, and `yaw` turns the face from the south to its own side.
 */
class Face {
  private readonly place: THREE.Matrix4;

  /** `size` makes everything wider and higher, but not deeper. */
  constructor(private readonly kit: Kit, at: V3, yaw: number, size = 1) { this.place = mx(at, [0, yaw, 0], [size, size, 1]); }

  add(mat: THREE.Material, geo: THREE.BufferGeometry, uv = true): void { this.kit.add(mat, geo.applyMatrix4(this.place), uv); }

  box(mat: THREE.Material, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, uv = true): void {
    this.add(mat, block(u1 - u0, y1 - y0, d1 - d0, mid(u0, u1), mid(y0, y1), mid(d0, d1)), uv);
  }

  /** A flat shape with the depth from d0 to d1. Half a circle has `2 * steps` sides. */
  cut(mat: THREE.Material, shape: THREE.Shape, d0: number, d1: number, steps = 7): void {
    this.add(mat, new THREE.ExtrudeGeometry(shape, { depth: d1 - d0, bevelEnabled: false, curveSegments: steps }).translate(0, 0, d0));
  }

  /** A moulding on both sides of the middle: it juts out `d` on the face and at both ends. */
  course(mat: THREE.Material, half: number, y0: number, y1: number, back: number, front: number, d: number): void {
    this.box(mat, -half - d, half + d, y0, y1, back - d, front + d);
  }

  /** A flat pier with a base and a capital. */
  pilaster(mat: THREE.Material, u: number, half: number, y0: number, y1: number, d0: number, d: number): void {
    this.box(mat, u - half, u + half, y0, y1, d0, d0 + d);
    this.box(mat, u - half - 0.2, u + half + 0.2, y0, y0 + 0.9, d0, d0 + d + 0.2);
    this.box(mat, u - half - 0.14, u + half + 0.14, y1 - 1.5, y1 - 1.25, d0, d0 + d + 0.12);
    this.box(mat, u - half - 0.28, u + half + 0.28, y1 - 0.6, y1, d0, d0 + d + 0.28);
  }
}

/**
 * Carving and furniture that is drawn only while the eye is within `reach` metres of it. From there on, it is a few pixels wide.
 * A whole building has its `plain` version for the distance. Neither throws a shadow.
 */
function fine(w: Workshop, name: string, reach: number, build: (kit: Kit) => void, plain: (kit: Kit) => void = () => undefined): void {
  const lod = new Detail();
  lod.name = name;
  for (const [from, make] of [[0, build], [reach, plain]] as const) {
    const version = new THREE.Group();
    const kit = new Kit(version);
    kit.about(w.kit.source, () => make(kit));
    kit.flush(null, null);
    lod.addLevel(version, from);
  }
  w.solids.add(lod);
}

/** Voussoirs: grooves between the stones of an arch, and a keystone. */
function carvedArch(f: Face, stone: THREE.Material, { c, r, spring }: Bay, front: number, wide: number): void {
  for (const [a, b, d] of [[0.12, 0.34, 0.16], [wide - 0.42, wide - 0.1, 0.24], [wide * 0.46, wide * 0.56, 0.12]] as const) f.cut(stone, archRing(c, spring, r + a, r + b), front, front + d, 20);
  // Beads along the middle of the ring.
  const beads = Math.round((Math.PI * (r + wide * 0.7)) / 0.62);
  for (let i = 0; i <= beads; i++) {
    const a = (i / beads) * Math.PI;
    const ring = r + wide * 0.71;
    f.add(stone, new THREE.OctahedronGeometry(0.15).scale(1, 1, 0.8).translate(c + Math.cos(a) * ring, spring + Math.sin(a) * ring, front + 0.05));
  }
  f.cut(stone, polygon([[c - 0.34, spring + r - 0.08], [c + 0.34, spring + r - 0.08], [c + 0.56, spring + r + wide + 0.12], [c - 0.56, spring + r + wide + 0.12]]), front, front + 0.46);
}

/** A row of carved rosettes between small triglyphs, as on the stones of the Herodian walls. */
function carvedFrieze(f: Face, stone: THREE.Material, half: number, y0: number, y1: number, front: number): void {
  const n = Math.round(half / 1.5);
  const [y, r] = [mid(y0, y1), (y1 - y0) * 0.36];
  for (let i = -n; i <= n; i++) {
    const u = (i * half * 0.94) / n;
    if ((i + n) % 2) {
      f.add(stone, new THREE.TorusGeometry(r, 0.07, 5, 16).translate(u, y, front + 0.04));
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * TAU;
        f.add(stone, new THREE.OctahedronGeometry(1).scale(r * 0.4, r * 0.17, 0.1).rotateZ(a).translate(u + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, front + 0.03));
      }
    } else for (const e of [-0.28, 0, 0.28]) f.box(stone, u + e - 0.09, u + e + 0.09, y0 + 0.12, y1 - 0.12, front, front + 0.13);
  }
}

/** Steps that go down from the gate to the ground outside, 3½ amos below. `tread` gives the width of each. */
function gateSteps(
  f: Face,
  stone: THREE.Material,
  half: number,
  from: number,
  landing: number,
  tread: (i: number) => number,
  options?: { cheeks?: boolean; jambMaterial?: THREE.Material },
): number {
  let d = from + landing;
  const cheeks = options?.cheeks ?? false;
  const jambMat = options?.jambMaterial ?? stone;
  f.box(stone, -half, half, -3.5, 0, from, d);
  if (cheeks) {
    for (const s of signs) {
      const [u0, u1] = s < 0 ? [-half - 0.85, -half] : [half, half + 0.85];
      const [j0, j1] = s < 0 ? [-half - 1.15, -half] : [half, half + 1.15];
      // Flanking drafted stone piers/jambs framing the gate opening flush with the wall.
      f.box(jambMat, j0, j1, -3.5, 4.25, from - 0.25, from + 0.65);
      f.box(jambMat, j0 - 0.12, j1 + 0.12, 4.25, 4.5, from - 0.35, from + 0.78);
      // Landing cheek wall.
      f.box(stone, u0, u1, -3.5, 0.85, from + 0.65, d);
      f.box(jambMat, u0 - 0.08, u1 + 0.08, 0.85, 1.0, from + 0.65, d);
    }
  }
  for (let i = 1; i <= 6; i++) {
    const next = d + tread(i);
    const yTop = -0.5 * i;
    f.box(stone, -half, half, -3.5, yTop, d, next);
    if (cheeks) {
      for (const s of signs) {
        const [u0, u1] = s < 0 ? [-half - 0.85, -half] : [half, half + 0.85];
        f.box(stone, u0, u1, -3.5, yTop + 0.85, d, next);
        f.box(jambMat, u0 - 0.08, u1 + 0.08, yTop + 0.85, yTop + 1.0, d, next);
      }
    }
    d = next;
  }
  return d;
}

/** Outer face of the wall of Har HaBayis, counted from its inner face. */
const MOUNT_WALL = 6;

/** How the builders of a time made the gates of Har HaBayis: where the wall stands and how thick it is, its stone and that of the frames, and the size of a gate against those of Herod. */
interface GateWork { at: number; wall: number; body: THREE.Material; trim: THREE.Material; size: number; plain: boolean }
const workOfHerod = (m: Mats): GateWork => ({ at: 244, wall: MOUNT_WALL, body: m.limestone, trim: m.shish, size: 1, plain: false });
const workOfReturnees = (m: Mats): GateWork => ({ at: 246, wall: 3, body: m.old, trim: m.ashlar, size: 0.8, plain: true });

/** SE Herodian Subterranean Vaults ("Solomon's Stables"): xWorld ∈ [48, 114] m, zWorld ∈ [162, 234] m. */
const SE_VAULTS_AMOS = {
  x0: 48 / AMAH,
  x1: 114 / AMAH,
  z0: 162 / AMAH,
  z1: 234 / AMAH,
  floorY: -12.5 / AMAH,
  height: 9.0 / AMAH,
} as const;

/** Subterranean Cistern No. 8 ("The Great Sea"): xWorld ∈ [-28, 6] m, zWorld ∈ [170, 206] m. */
const CISTERN_8_AMOS = {
  x0: -28 / AMAH,
  x1: 6 / AMAH,
  z0: 170 / AMAH,
  z1: 206 / AMAH,
  floorY: -13.0 / AMAH,
  ceilingY: -3.0 / AMAH,
} as const;

/**
 * Full-depth Herodian retaining walls & trapezoidal esplanade (~488 × 280 m), aligned 1-to-1 with
 * Today's Mount (`presentDayMount.ts` via `HERODIAN_AMOS`). The outer retaining faces are inset by
 * 0.22 amos (~10 cm) so Today's Mount Overlay sits crisply in front with zero coplanar z-fighting.
 */
function herodianPlatformAndWalls(w: Workshop): void {
  const { kit: k, m } = w;
  const { nw, ne, se, sw, bend, robinson, wilson, shushan, tadi, doubleGate, tripleGate, perimeter } = HERODIAN_AMOS;
  const { doubleGate: doubleM, tripleGate: tripleM } = HERODIAN_WORLD_METERS;
  const foundation = HERODIAN_SURVEY.foundationAmos;

  // Inset the retaining-plinth polygon slightly toward its centroid so overlay walls never z-fight.
  const cx = perimeter.reduce((s, [x]) => s + x, 0) / perimeter.length;
  const cz = perimeter.reduce((s, [, z]) => s + z, 0) / perimeter.length;
  const inset = (p: Point2, d = 0.22): Point2 => {
    const dx = cx - p[0], dz = cz - p[1];
    const len = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / len) * d, p[1] + (dz / len) * d];
  };
  const slideAlong = (from: Point2, toward: Point2, dist: number): Point2 => {
    const len = pointDist(from, toward) || 1;
    return [from[0] + ((toward[0] - from[0]) / len) * dist, from[1] + ((toward[1] - from[1]) / len) * dist];
  };
  const project = (a: Point2, b: Point2, pt: Point2): number => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    return ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dz) / len;
  };
  const polyShape = (pts: readonly Point2[], holes: readonly (readonly Point2[])[] = []): THREE.Shape => {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const h of holes) {
      shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    }
    return shape;
  };

  const extrudeY = (pts: readonly Point2[], y0: number, y1: number, holes: readonly (readonly Point2[])[] = []): THREE.BufferGeometry =>
    new THREE.ExtrudeGeometry(polyShape(pts, holes), { depth: y1 - y0, bevelEnabled: false })
      .rotateX(-Math.PI / 2)
      .translate(0, y0, 0);

  // 1. Massive Herodian ashlar retaining plinth down to bedrock (-64 m = -133.3 amos).
  // Recess the southern 175-amah (~84 m) subterranean gallery behind the Double & Triple Huldah Gates,
  // SE Herodian Subterranean Vaults, and Cistern No. 8 so every tunnel and vault stays 100% hollow inside.
  const plinthPts = perimeter.map((p) => inset(p, 0.22));
  const [pNW, pNE, pSE, pSW, pBend] = plinthPts as [Point2, Point2, Point2, Point2, Point2];
  const pSEin = slideAlong(pSE, pNE, 175);
  const pSWin = slideAlong(pSW, pBend, 175);
  k.add(m.limestone, extrudeY([pNW, pNE, pSEin, pSWin, pBend], foundation, -1.5));

  // East & west retaining skins closing the 175-amah southern subterranean gallery cleanly
  const closeSkirt = (a: Point2, b: Point2): void => {
    const len = pointDist(a, b);
    const f = new Face(k, [a[0], 0, a[1]], segmentBearing(a, b));
    f.box(m.limestone, -0.1, len + 0.1, foundation, -0.04, 0, 2.2);
  };
  closeSkirt(pSEin, pSE);
  closeSkirt(pSW, pSWin);

  // Southern retaining wall face (`pSW -> pSE`) with genuine open apertures at Double & Triple Huldah Gates
  const southYaw = HERODIAN_WALLS_AMOS.southYaw;
  const southLen = pointDist(pSW, pSE);
  const sf = new Face(k, [pSW[0], 0, pSW[1]], southYaw);
  const bayPitch = 5.4 / AMAH;
  const archR = 2.2 / AMAH;
  const archTop = (5.2 + 2.2) / AMAH;
  const gateAperture = (gateAmos: Point2, gateMeters: Point2, arches: number) => {
    const u = project(pSW, pSE, gateAmos);
    const half = ((arches - 1) * bayPitch) / 2 + archR;
    const y0 = (terrainHeightAt(gateMeters[0], gateMeters[1] + 12) + 1.1 + 6.5) / AMAH;
    return { a: u - half, b: u + half, y0, y1: y0 + archTop };
  };
  const southHoles = [
    gateAperture(doubleGate, doubleM, 2),
    gateAperture(tripleGate, tripleM, 3),
  ].sort((p, q) => p.a - q.a);
  // Single continuous southern wall face with rectangular gate holes (no vertical coplanar split seams above jambs).
  const southWall = new THREE.Shape()
    .moveTo(0, foundation)
    .lineTo(southLen, foundation)
    .lineTo(southLen, -0.04)
    .lineTo(0, -0.04)
    .closePath();
  for (const h of southHoles) {
    southWall.holes.push(
      new THREE.Path()
        .moveTo(h.a, h.y0)
        .lineTo(h.a, h.y1)
        .lineTo(h.b, h.y1)
        .lineTo(h.b, h.y0)
        .closePath(),
    );
  }
  sf.cut(m.limestone, southWall, -1.6, 0, 1);

  // Esplanade deck holes matching the exact northern Huldah Tunnel Exit stairwells (d = -82.0..-63.6 from south wall)
  const cosS = Math.cos(southYaw), sinS = Math.sin(southYaw);
  const exitHole = (gateAmos: Point2, hw: number): readonly Point2[] => {
    const pt = (u: number, d: number): Point2 => [gateAmos[0] + u * cosS + d * sinS, gateAmos[1] - u * sinS + d * cosS];
    return [pt(-hw, -63.6), pt(hw, -63.6), pt(hw, -82.0), pt(-hw, -82.0)];
  };
  const doubleClearHalf = 0.5 * bayPitch + archR;
  const tripleClearHalf = bayPitch + archR;
  const rectHole = (x0: number, x1: number, z0: number, z1: number): readonly Point2[] => [
    [x0, z1], [x1, z1], [x1, z0], [x0, z0],
  ];
  const vaultHole = rectHole(SE_VAULTS_AMOS.x0, SE_VAULTS_AMOS.x1, SE_VAULTS_AMOS.z0, SE_VAULTS_AMOS.z1);
  const cisternHole = rectHole(CISTERN_8_AMOS.x0, CISTERN_8_AMOS.x1, CISTERN_8_AMOS.z0, CISTERN_8_AMOS.z1);
  const esplanadeHoles = [exitHole(doubleGate, doubleClearHalf), exitHole(tripleGate, tripleClearHalf), vaultHole, cisternHole];

  // 2. Upper retaining slab + outer Herodian esplanade pavement (flagstone) + sacred 500×500 inner pavement (pave)
  // Keep structural limestone 0.495+ amah below finished tops and cut the sacred 500×500 bay out of flagstone so no thin skins stack at distance.
  const sacredSquare: readonly Point2[] = [[-250, 250], [250, 250], [250, -250], [-250, -250]];
  k.add(m.limestone, extrudeY(plinthPts, -1.5, -0.48, esplanadeHoles));
  k.add(m.flagstone, extrudeY(plinthPts, -0.48, 0.015, [...esplanadeHoles, sacredSquare]));
  // Removable esplanade deck plugs over SE Vaults & Cistern No. 8: solid when Cutaway is off, lift cleanly when Cutaway is on.
  const plugFlagstone = w.noPointLights(m.flagstone);
  w.roof((rk) => {
    rk.about('se_herodian_vaults_stables', () => {
      rk.slab(m.limestone, SE_VAULTS_AMOS.x0, SE_VAULTS_AMOS.x1, -1.5, -0.48, SE_VAULTS_AMOS.z0, SE_VAULTS_AMOS.z1);
      rk.slab(plugFlagstone, SE_VAULTS_AMOS.x0, SE_VAULTS_AMOS.x1, -0.48, 0.015, SE_VAULTS_AMOS.z0, SE_VAULTS_AMOS.z1);
    });
    rk.about('cistern_8_great_sea', () => {
      rk.slab(m.limestone, CISTERN_8_AMOS.x0, CISTERN_8_AMOS.x1, -1.5, -0.48, CISTERN_8_AMOS.z0, CISTERN_8_AMOS.z1);
      rk.slab(plugFlagstone, CISTERN_8_AMOS.x0, CISTERN_8_AMOS.x1, -0.48, 0.015, CISTERN_8_AMOS.z0, CISTERN_8_AMOS.z1);
    });
  });
  k.slab(m.pave, -250, 250, -0.48, 0.035, -250, 250);
  // Flush dressed limestone border curb softening the transition between the sacred 500×500 marble and outer flagstone.
  for (const s of signs) {
    k.slab(m.ashlar, -251.2, 251.2, 0.015, 0.09, s * 250 - 0.9, s * 250 + 0.9);
    k.slab(m.ashlar, s * 250 - 0.9, s * 250 + 0.9, 0.015, 0.09, -250 + 0.9, 250 - 0.9);
  }

  // 3. Upper perimeter enclosure walls (6 amos thick, d = 0.22..6.22 inward) + water-table belt at y = 0

  const buildEdgeWall = (
    a: Point2, b: Point2, yTop: number, copeH: number,
    openings: readonly (readonly [number, number])[],
  ): void => {
    const len = pointDist(a, b);
    const yaw = segmentBearing(a, b); // +X runs a -> b, +Z runs INWARD into Mount
    const f = new Face(k, [a[0], 0, a[1]], yaw);
    // Subtle Herodian water-table cornice along the retaining wall lip at esplanade level
    f.box(m.shish, -0.2, len + 0.2, -1.1, 0.05, 0.05, 1.4);

    const sorted = [...openings].sort((p, q) => p[0] - q[0]);
    const spans: [number, number][] = [];
    let cur = 0;
    for (const [g0, g1] of sorted) {
      const s0 = Math.max(0, g0), s1 = Math.min(len, g1);
      if (s0 > cur + 0.2) spans.push([cur, s0]);
      cur = Math.max(cur, s1);
    }
    if (len > cur + 0.2) spans.push([cur, len]);

    for (const [s0, s1] of spans) {
      f.box(m.limestone, s0, s1, 0, yTop, 0.22, 6.22);
      f.box(m.shish, s0 - 0.15, s1 + 0.15, yTop, yTop + copeH, -0.05, 6.5);
    }
  };

  // North wall (nw -> ne): 12 amos high, gap at Sha'ar Tadi
  const uTadi = project(nw, ne, tadi);
  buildEdgeWall(nw, ne, 12, 0.9, [[uTadi - 9.4, uTadi + 9.4]]);

  // East wall (ne -> se): LOW 6.4 amos high per Middos 2:4 (Parah Adumah sightline), gap at Sha'ar Shushan
  const uShushan = project(ne, se, shushan);
  buildEdgeWall(ne, se, 6.4, 0.8, [[uShushan - 9.9, uShushan + 9.9]]);

  // South wall (se -> sw): 12 amos high base (Royal Stoa raises its center to 20.6..23.2 amos)
  buildEdgeWall(se, sw, 12, 0.9, []);

  // West lower wall (sw -> bend): 12 amos high, gaps at Robinson's Arch and south flank of Kiponus/Wilson
  const westLowLen = pointDist(sw, bend);
  const uRob = project(sw, bend, robinson);
  const uWilLow = project(sw, bend, wilson);
  buildEdgeWall(sw, bend, 12, 0.9, [
    [uRob - 7.5, uRob + 7.5],
    [uWilLow - 10.4, westLowLen + 1],
  ]);

  // West upper wall (bend -> nw): 12 amos high, clearing north flank of Kiponus/Wilson
  const uWilUp = project(bend, nw, wilson);
  buildEdgeWall(bend, nw, 12, 0.9, [[0, uWilUp + 10.4]]);
}

/**
 * Unmistakable architectural delineation of the sacred 500 × 500 amah Har HaBayis boundary
 * (Mishnah Middos 2:1; Rambam, Beis HaBechirah 5:1) inside Herod's ~488 × 280 m retaining enclosure.
 * Flush inlaid kachal + shish + gold border band plus four corner monuments and interval boundary stelae.
 */
function sacredBoundaryDelineation(w: Workshop): void {
  const { kit: k, m } = w;
  const H = 250;
  // Flush inlaid border bands on all four sides of [-250, +250] × [-250, +250]
  for (const s of signs) {
    // North & South boundaries (z = ±250)
    const z = s * H;
    k.slab(m.kachal, -H - 1.6, H + 1.6, 0.035, 0.1, z - 1.6, z + 1.6);
    k.slab(m.shish, -H - 0.95, H + 0.95, 0.1, 0.13, z - 0.95, z + 0.95);
    k.slab(m.gold, -H - 0.35, H + 0.35, 0.13, 0.165, z - 0.35, z + 0.35);
    // East & West boundaries (x = ±250)
    const x = s * H;
    k.slab(m.kachal, x - 1.6, x + 1.6, 0.035, 0.1, -H - 1.6, H + 1.6);
    k.slab(m.shish, x - 0.95, x + 0.95, 0.1, 0.13, -H - 0.95, H + 0.95);
    k.slab(m.gold, x - 0.35, x + 0.35, 0.13, 0.165, -H - 0.35, H + 0.35);
  }

  // Four corner boundary monuments at (±250, ±250)
  for (const sx of signs) {
    for (const sz of signs) {
      const [cx, cz] = [sx * H, sz * H];
      k.slab(m.kachal, cx - 1.6, cx + 1.6, 0.04, 0.45, cz - 1.6, cz + 1.6);
      k.slab(m.shish, cx - 1.15, cx + 1.15, 0.45, 2.35, cz - 1.15, cz + 1.15);
      k.slab(m.gold, cx - 1.24, cx + 1.24, 1.9, 2.22, cz - 1.24, cz + 1.24);
      k.add(m.shish, new THREE.ConeGeometry(1.45, 0.9, 4).rotateY(Math.PI / 4).translate(cx, 2.8, cz));
    }
  }

  // Low chamfered boundary stelae every 50 amos along the 500×500 perimeter (keeping the East z = 0 axial avenue clear)
  const stelae: THREE.Matrix4[] = [];
  for (let u = -200; u <= 200; u += 50) {
    stelae.push(mx([u, 0.04, -H]), mx([u, 0.04, H]), mx([-H, 0.04, u]));
    if (Math.abs(u) >= 25) stelae.push(mx([H, 0.04, u]));
  }
  // Flanking pair marking the eastern axial passage across x = +250
  stelae.push(mx([H, 0.04, -15]), mx([H, 0.04, 15]));
  repeated(w, 'sacred-boundary-stelae', stelae, (add) => {
    add(m.kachal, block(1.2, 0.28, 1.2, 0, 0.14));
    add(m.shish, block(0.92, 1.05, 0.92, 0, 0.8));
    add(m.gold, block(0.98, 0.18, 0.98, 0, 1.16));
    add(m.shish, new THREE.ConeGeometry(0.65, 0.34, 4).rotateY(Math.PI / 4).translate(0, 1.49, 0));
  }, { from: 110, build: (add) => add(m.shish, block(1.0, 1.4, 1.0, 0, 0.7)) }, { shadow: null });
}

/**
 * The Double Gate (west, 2 arches, 62 m steps) and Triple Gate (east, 3 arches, 24 m steps) of
 * Sha'arei Chuldah set in Herod's true Southern Retaining Wall, aligned 1-to-1 with Today's Mount
 * (`presentDayMount.ts`), together with the monumental subterranean vaulted ascents that emerge
 * onto Har HaBayis north of the Royal Stoa. Middos 1:3, 2:2.
 */
function herodianChuldahGates(w: Workshop): void {
  const { kit: k, m } = w;
  const { doubleGate, tripleGate } = HERODIAN_AMOS;
  const { doubleGate: doubleM, tripleGate: tripleM } = HERODIAN_WORLD_METERS;
  const yaw = HERODIAN_WALLS_AMOS.southYaw; // +X runs sw -> se, +Z runs SOUTH/OUTWARD
  const bayPitch = 5.4 / AMAH; // 11.25 amos (exact match to presentDayMount.ts:685)
  const archR = 2.2 / AMAH; // 4.58 amos
  const archSpring = 5.2 / AMAH; // 10.83 amos above landing
  const portalH = 7.9 / AMAH; // 16.46 amos

  /** Segmental barrel-vault arch profile with solid flanking ashlar walls (`hw` clear half-width, `ow` outer half-width). */
  const vaultArch = (hw: number, ow: number, yBot: number, spring: number, rise: number, topY: number, segs = 14): THREE.Shape => {
    const sh = new THREE.Shape().moveTo(-ow, yBot).lineTo(-hw, yBot).lineTo(-hw, spring);
    for (let i = 1; i <= segs; i++) {
      const a = Math.PI * (1 - i / segs);
      sh.lineTo(Math.cos(a) * hw, spring + Math.sin(a) * rise);
    }
    return sh.lineTo(hw, yBot).lineTo(ow, yBot).lineTo(ow, topY).lineTo(-ow, topY).closePath();
  };

  /** Carved transverse stone vault rib lining the underside of a barrel-vault bay. */
  const vaultRib = (hw: number, spring: number, rise: number, thick = 0.55, segs = 14): THREE.Shape => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI * (1 - i / segs);
      const px = Math.cos(a) * (hw + 0.14);
      const py = spring + Math.sin(a) * (rise + 0.14);
      if (i === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    }
    for (let i = segs; i >= 0; i--) {
      const a = Math.PI * (1 - i / segs);
      sh.lineTo(Math.cos(a) * (hw - thick), spring + Math.sin(a) * (rise - thick));
    }
    return sh.closePath();
  };

  const buildPortalAndSteps = (
    gateAmos: Point2, gateMeters: Point2, arches: 2 | 3, stepWidthMeters: number,
  ): void => {
    const landingY = (terrainHeightAt(gateMeters[0], gateMeters[1] + 12) + 1.1 + 6.5) / AMAH;
    const f = new Face(k, [gateAmos[0], landingY, gateAmos[1]], yaw);
    const clearHalf = ((arches - 1) * bayPitch) / 2 + archR;
    const wallThick = 2.0;
    const outerHalf = clearHalf + wallThick;
    const halfSpan = clearHalf + 2.4;
    const bays: Bay[] = range(arches).map((i) => ({
      c: (i - (arches - 1) / 2) * bayPitch,
      r: archR,
      spring: archSpring,
    }));

    // Recessed Herodian portal facade projecting cleanly from the Southern Retaining Wall
    f.cut(m.limestone, archedOutline(-halfSpan - 1.5, halfSpan + 1.5, -1.5, portalH + 3.2, bays), -1.8, 1.35, 20);
    const pierHalf = (bayPitch / 2 - archR) / 2;
    const ringOuter = bayPitch / 2 + 0.002;
    for (const bay of bays) {
      // Meet adjacent arch rings cleanly past bayPitch / 2 (no springing sliver) while vertical piers join flush at ±bayPitch / 2.
      f.cut(m.shish, archRing(bay.c, bay.spring, bay.r, ringOuter), 1.345, 1.8, 20);
      for (const s of signs) f.box(m.shish, bay.c + s * (bay.r + pierHalf) - pierHalf, bay.c + s * (bay.r + pierHalf) + pierHalf, 0, bay.spring, 1.345, 1.8);
    }
    // Flush stone threshold floor bridging Southern Steps landing cleanly through the portal bays into the tunnel
    f.box(m.limestone, -clearHalf - 0.4, clearHalf + 0.4, -2.5, -0.06, -1.95, 2.0);
    f.box(m.shish, -clearHalf - 0.3, clearHalf + 0.3, -0.18, 0.02, -1.95, 2.0);

    const interior = huldahLayout(false, arches, landingY * AMAH);
    const tunnel = buildHuldahInterior(interior, gateMeters, yaw, {
      material: (mat) => { w.ownMaterial(mat); },
    });
    tunnel.traverse((object) => {
      if (isMesh(object) && k.source) tagSource(object, k.source);
    });
    w.group.add(tunnel);
    const shaftStartD = interior.shaft / AMAH;
    const exitD = interior.exit / AMAH;
    const yTarget = interior.exitY / AMAH - landingY;

    // Portal pilasters & classical Herodian entablature framing the Southern Wall entrance
    for (const s of signs) f.pilaster(m.shish, s * (halfSpan + 0.6), 0.75, 0, portalH + 1.2, 1.35, 0.65);
    f.course(m.shish, halfSpan + 1.5, portalH + 1.2, portalH + 2.1, -1.6, 1.55, 0.45);
    f.course(m.shish, halfSpan + 1.5, portalH + 2.1, portalH + 2.9, -1.6, 1.55, 0.9);

    // Broad alternating narrow/wide Ma'alos Har HaBayis Southern Steps descending smoothly into the Ophel hillside
    const stepHalf = (stepWidthMeters / AMAH) / 2;
    const dropBase = 34;
    // Broad top landing terrace flush with the portal threshold (y = 0) before the descent begins
    f.box(m.limestone, -stepHalf, stepHalf, -dropBase, -0.18, 0.1, 2.05);
    f.box(m.shish, -stepHalf, stepHalf, -0.18, 0.02, 0.1, 2.05);
    let d = 2.0;
    const outerSteps = 20;
    const stepTreads = Array.from({ length: outerSteps }, (_, idx) => ((idx + 1) % 2 ? 0.68 : 1.14) / AMAH);
    const stepFootD = d + stepTreads.reduce((sum, tread) => sum + tread, 0);
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const sampleStepFootLocalY = (u: number): number =>
      terrainHeightAt(
        (gateAmos[0] + u * cosYaw + stepFootD * sinYaw) * AMAH,
        (gateAmos[1] - u * sinYaw + stepFootD * cosYaw) * AMAH,
      ) / AMAH - landingY;
    // Sample west, center, and east along the bottom riser so all 20 steps sit cleanly proud of graded terrain.
    const footTerrainLocalY = Math.max(
      sampleStepFootLocalY(-stepHalf),
      sampleStepFootLocalY(0),
      sampleStepFootLocalY(stepHalf),
    ) + 0.18;
    for (let i = 1; i <= outerSteps; i++) {
      const tread = stepTreads[i - 1]!; // 20 steps span ~37.9 amos -> ends at d ≈ 39.9, clear of Ophel mikva'os
      const top = (i / outerSteps) * footTerrainLocalY;
      f.box(m.limestone, -stepHalf, stepHalf, -dropBase, top - 0.18, d, d + tread + 0.08);
      f.box(m.shish, -stepHalf, stepHalf, top - 0.18, top + 0.02, d, d + tread + 0.08);
      // Sloped flanking cheek parapets following the step flight cleanly
      for (const s of signs) {
        const cx0 = s * (stepHalf + 1.2) - 1.2;
        const cx1 = cx0 + 2.4;
        f.box(m.limestone, cx0, cx1, -dropBase, top + 1.6, d, d + tread + 0.08);
        f.box(m.shish, cx0 - 0.15, cx1 + 0.15, top + 1.6, top + 2.05, d - 0.05, d + tread + 0.12);
      }
      d += tread;
    }
    // Top landing cheek parapets
    for (const s of signs) {
      const cx0 = s * (stepHalf + 1.2) - 1.2;
      const cx1 = cx0 + 2.4;
      f.box(m.limestone, cx0, cx1, -dropBase, 1.6, 0.1, 2.1);
      f.box(m.shish, cx0 - 0.15, cx1 + 0.15, 1.6, 2.05, 0.05, 2.15);
    }

    // Northern Exit Stairwell & Open Barrel-Vaulted Limestone Hood emerging onto Har HaBayis (d = -82.0..-63.6)
    const shaftFloorY = interior.profile(interior.shaft) / AMAH - landingY;
    const hoodSpring = yTarget + 7.6;
    const hoodRise = 4.8;
    const hoodTop = yTarget + 13.8;
    // Continuous ashlar side walls rising from subterranean shaft floor up to the above-ground hood spring
    for (const s of signs) {
      const u0 = s < 0 ? -outerHalf : clearHalf;
      const u1 = s < 0 ? -clearHalf : outerHalf;
      f.box(m.limestone, u0, u1, shaftFloorY - 2.6, yTarget + 0.05, exitD, shaftStartD + 0.06);
    }
    // Barrel-vaulted coursed ashlar hood above the open esplanade stairwell, wide open to daylight at north portal (d = -82.0)
    f.cut(m.ashlar, vaultArch(clearHalf, outerHalf, yTarget, hoodSpring, hoodRise, hoodTop, 14), exitD, shaftStartD, 1);
    f.box(m.shish, -outerHalf - 0.55, outerHalf + 0.55, hoodTop, hoodTop + 0.72, exitD - 0.5, shaftStartD + 0.5);
    // Mid-wall molded belt course along outer side walls and solid south gable (keeps north portal wide open).
    for (const s of signs) {
      const bx0 = s < 0 ? -outerHalf - 0.32 : clearHalf;
      const bx1 = s < 0 ? -clearHalf : outerHalf + 0.32;
      f.box(m.shish, bx0, bx1, yTarget + 7.2, yTarget + 7.62, exitD - 0.25, shaftStartD + 0.35);
    }
    f.box(m.shish, -outerHalf - 0.32, outerHalf + 0.32, yTarget + 7.2, yTarget + 7.62, shaftStartD - 0.22, shaftStartD + 1.52);
    f.cut(m.shish, vaultRib(clearHalf, hoodSpring, hoodRise, 0.42, 14), exitD - 0.42, exitD + 0.02, 1);
    // Corner pilasters framing the exit hood walls against the flat esplanade.
    for (const s of signs) {
      for (const pz of [exitD + 0.4, shaftStartD - 0.4]) {
        const px0 = s < 0 ? -outerHalf - 0.28 : outerHalf - 0.65;
        const px1 = s < 0 ? -outerHalf + 0.65 : outerHalf + 0.28;
        f.box(m.shish, px0, px1, yTarget, hoodTop, pz - 0.55, pz + 0.55);
      }
    }
    // South gable back wall of the exit hood strictly ABOVE the esplanade deck underside (yTarget - 1.55) — OPEN below into tunnel!
    f.box(m.ashlar, -outerHalf, outerHalf, yTarget - 1.55, hoodTop, shaftStartD - 0.2, shaftStartD + 1.35);
    // Flanking esplanade parapet balustrades guiding pilgrims northward onto Har HaBayis (d = -96.0..-82.0)
    for (const s of signs) {
      const u0 = s < 0 ? -outerHalf : clearHalf;
      const u1 = s < 0 ? -clearHalf : outerHalf;
      f.box(m.ashlar, u0, u1, yTarget, yTarget + 3.4, exitD - 14.0, exitD);
      f.box(m.shish, u0 - 0.15, u1 + 0.15, yTarget + 3.4, yTarget + 3.85, exitD - 14.3, exitD + 0.1);
      f.box(m.shish, u0 - 0.25, u1 + 0.25, yTarget, yTarget + 4.3, exitD - 15.8, exitD - 14.0);
    }

    fine(w, `chuldah-carving-${arches}`, 95, (kit) => {
      const g = new Face(kit, [gateAmos[0], landingY, gateAmos[1]], yaw);
      for (const bay of bays) carvedArch(g, m.shish, bay, 1.72, 1.05);
      carvedFrieze(g, m.shish, halfSpan + 0.8, portalH - 0.5, portalH + 1.2, 1.38);
    });
  };

  buildPortalAndSteps(doubleGate, doubleM, 2, 62);
  buildPortalAndSteps(tripleGate, tripleM, 3, 24);

  const mikvaosGroup = tagSource(new THREE.Group(), 'ophel_beis_hamikvaos');
  mikvaosGroup.name = 'ophel-pilgrim-mikvaos';
  const mk = new Kit(mikvaosGroup);
  const ophelStone = w.ownMaterial(copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial));
  ophelStone.name = 'ophel-mikvaos-limestone';
  ophelStone.side = THREE.FrontSide;
  ophelStone.defines = { ...ophelStone.defines, TB_NO_POINT_LIGHTS: '' };
  const plaster = w.ownMaterial(new THREE.MeshStandardMaterial({
    color: 0xb4b6b0, roughness: 0.86, side: THREE.FrontSide,
  }));
  const water = w.ownMaterial(new THREE.MeshPhysicalMaterial({
    color: 0x248f91, roughness: 0.29, transparent: true, opacity: 0.58, depthWrite: false,
    side: THREE.FrontSide,
  }));
  plaster.defines = { ...plaster.defines, TB_NO_POINT_LIGHTS: '' };
  water.defines = { ...water.defines, TB_NO_POINT_LIGHTS: '' };
  const buildMikveh = (anchor: Point2, uOff: number, dOff: number, wide: number, long: number,
    kind: 'open' | 'pool' | 'vault' = 'open', angle = yaw): void => {
    const cosS = Math.cos(angle), sinS = Math.sin(angle);
    const wx = anchor[0] + uOff * cosS + dOff * sinS;
    const wz = anchor[1] - uOff * sinS + dOff * cosS;
    const hw = wide / 2;
    const hl = long / 2;
    const depth = 3.4;
    const rim = 0.65;
    const grade = (u: number, d: number): number =>
      terrainHeightAt((wx + u * cosS + d * sinS) * AMAH, (wz - u * sinS + d * cosS) * AMAH) / AMAH;
    // Seat the basin bed above the hillside. Its exposed downhill side is a rock terrace.
    let high = -Infinity;
    let low = Infinity;
    for (let row = 0; row <= 12; row++) {
      for (let column = 0; column <= 10; column++) {
        const y = grade((column / 5 - 1) * (hw + rim + 1.1), (row / 6 - 1) * (hl + rim + 1.1));
        high = Math.max(high, y);
        low = Math.min(low, y);
      }
    }
    const gy = high + depth + 0.15;
    const skirt = gy - low + 3.0;
    const mf = new Face(mk, [wx, gy, wz], angle);
    // Paved rock-cut limestone terrace surround & deep foundation skirt into the Ophel slope
    mf.box(ophelStone, -hw - rim - 1.1, hw + rim + 1.1, -skirt, -depth, -hl - rim - 1.1, hl + rim + 1.1);
    mf.box(ophelStone, -hw - rim - 1.1, -hw, -depth, 0.05, -hl - rim - 1.1, hl + rim + 1.1);
    mf.box(ophelStone, hw, hw + rim + 1.1, -depth, 0.05, -hl - rim - 1.1, hl + rim + 1.1);
    mf.box(ophelStone, -hw, hw, -depth, 0.05, -hl - rim - 1.1, -hl);
    mf.box(ophelStone, -hw, hw, -depth, 0.05, hl, hl + rim + 1.1);
    mf.box(plaster, -hw, hw, -depth, -depth + 0.1, -hl, hl);
    mf.box(plaster, -hw, -hw + 0.09, -depth + 0.1, -0.18, -hl, hl);
    mf.box(plaster, hw - 0.09, hw, -depth + 0.1, -0.18, -hl, hl);
    mf.box(plaster, -hw + 0.09, hw - 0.09, -depth + 0.1, -0.18, -hl, -hl + 0.09);
    // Low rock-cut curb around the pool (leaving south entry opening onto the top step)
    mf.box(ophelStone, -hw - rim, -hw, 0.05, 0.52, -hl - rim, hl + rim);
    mf.box(ophelStone, hw, hw + rim, 0.05, 0.52, -hl - rim, hl + rim);
    mf.box(ophelStone, -hw - rim, hw + rim, 0.05, 0.52, -hl - rim, -hl);
    // Ophel excavation, Hebrew University 2026. The adjacent vaulted bath
    // survives to 4.2 m overall, measured from the bed to the vault crown.
    if (kind === 'vault') {
      const spring = 4.2 / AMAH - depth - hw - rim;
      for (const side of signs) {
        const x = side * (hw + rim / 2);
        mf.box(ophelStone, x - rim / 2, x + rim / 2, 0.52, spring, -hl, hl);
      }
      mf.cut(ophelStone, archRing(0, spring, hw, hw + rim), -hl, hl, 12);
    }
    const pool = kind === 'pool';
    // Six broad steps descend from the entry into the immersion basin.
    const stepCount = 6;
    const stairRun = long * (pool ? 0.3 : 0.66);
    const tread = stairRun / stepCount;
    for (let i = 0; i < stepCount; i++) {
      const z0 = hl - (i + 1) * tread;
      const z1 = hl - i * tread;
      const topY = -((i + 1) * (depth - 0.45)) / stepCount;
      if (pool) {
        // Nested terraces, leaving the middle open down to the plaster bed.
        const x = hw - i * tread;
        for (const side of signs) {
          const z = side * (z1 - tread / 2);
          mf.box(plaster, -x, x, -depth, topY, z - tread / 2, z + tread / 2);
          const edge = side * (x - tread / 2);
          mf.box(plaster, edge - tread / 2, edge + tread / 2, -depth, topY, -z0, z0);
        }
        continue;
      }
      mf.box(plaster, -hw, hw, -depth, topY, z0, z1);
      // Central low stone stair divider separating descending (tamei) from ascending (tahor) pilgrims
      mf.box(ophelStone, -0.18, 0.18, topY, topY + 0.56, z0 + 0.02, z1);
    }
    // A short terrace stair links the south entry landing seamlessly to the hillside threshold apron.
    const entry = hl + rim + 1.1;
    const approach = 9;
    const footSamples = [
      grade(-2.6, entry + approach - 0.6),
      grade(0, entry + approach - 0.6),
      grade(2.6, entry + approach - 0.6),
      grade(-2.6, entry + approach),
      grade(0, entry + approach),
      grade(2.6, entry + approach),
    ];
    const apronSamples = [
      ...footSamples,
      grade(-2.6, entry + approach + 2.2),
      grade(0, entry + approach + 2.2),
      grade(2.6, entry + approach + 2.2),
    ];
    const foot = Math.max(...footSamples) - gy;
    const footLow = Math.min(...apronSamples) - gy;
    const stairBase = Math.min(-skirt, footLow - 3.5);
    const apronTop = foot + 0.08;
    const approachSteps = Math.max(1, Math.ceil((0.05 - apronTop) / 0.42));
    for (let i = 0; i < approachSteps; i++) {
      const from = entry + approach * i / approachSteps;
      const to = i === approachSteps - 1
        ? entry + approach + 0.15
        : entry + approach * (i + 1) / approachSteps;
      const top = lerp(0.05, apronTop, (i + 1) / approachSteps) + (i === approachSteps - 1 ? 0.01 : 0);
      mf.box(ophelStone, -1.9, 1.9, stairBase, top, from, to);
    }
    // Grounded limestone threshold apron embedding the base of the exterior approach stair deeply into the Ophel slope.
    mf.box(ophelStone, -2.6, 2.6, stairBase, apronTop, entry + approach - 0.3, entry + approach + 2.2);
    // Clear ritual immersion water surface filling the lower rock-cut basin
    const waterEnd = hl - 3 * tread;
    const waterStart = pool ? -waterEnd : -hl + 0.09;
    const waterGeo = new THREE.PlaneGeometry(wide - (pool ? 6 * tread : 0.18), waterEnd - waterStart)
      .rotateX(-Math.PI / 2).translate(0, -1.65, (waterStart + waterEnd) / 2);
    mf.add(water, waterGeo, false);
  };
  mk.about('ophel_beis_hamikvaos', () => {
    // Cluster A: 4 rock-cut pilgrim mikva'os along the Ophel plaza beneath & east of the Double Gate steps
    // u = -38.0 matches u = -10's 2.85 m curb clearance symmetrically across HULDAH_APPROACH.
    buildMikveh(doubleGate, -38, 48, 6.2, 9.2);
    buildMikveh(doubleGate, -10, 49, 6.6, 9.6);
    buildMikveh(doubleGate, 18, 48, 6.2, 9.2);
    buildMikveh(doubleGate, 88, 30, 25, 20, 'pool');
    buildMikveh(doubleGate, 111, 30, 6.2, 10.4, 'vault');
    // Cluster B: 2 pilgrim mikva'os at the Triple Gate Ophel approach
    buildMikveh(tripleGate, -16, 48, 6.0, 8.8);
    buildMikveh(tripleGate, 15, 49, 6.2, 9.2);
  });
  // Western Wall baths. The stair arcade ends at d=48, the street at
  // d=31.5. These illustrative terrace positions leave both corridors clear.
  mk.about('western_wall_mikvaos', () => {
    for (const [u, d] of [[24, 57], [42, 57], [-44, 41], [-89, 41], [-158, 41]] as const) {
      buildMikveh(HERODIAN_AMOS.robinson, u, d, 8, 11, 'open', HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI);
    }
  });
  mk.flush(null, null);
  mikvaosGroup.traverse((o) => { if (isMesh(o)) o.castShadow = false; });
  w.solids.add(mikvaosGroup);
}

/**
 * Robinson's Arch at the southwest corner of the Herodian retaining wall: the monumental stone arch
 * springing from the exact surviving courses (aligned 1-to-1 with Today's Mount) across the Tyropoeon
 * commercial street to a grand masonry pier, turning south down a stepped arcade staircase.
 */
function robinsonsArch(w: Workshop): void {
  const { kit: k, m } = w;
  const { robinson } = HERODIAN_AMOS;
  // `westLowerYaw` turns +X north along sw->bend and +Z inward east. Adding Math.PI turns +X south and +Z OUTWARD WEST!
  const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
  const f = new Face(k, [robinson[0], 0, robinson[1]], yaw);

  // Upper Herodian entrance portal in the Western Wall opening directly toward the Royal Stoa
  const portalBay: Bay = { c: 0, r: 5.5, spring: 9.5 };
  f.cut(m.limestone, archedOutline(-9.5, 9.5, 0, 18.5, [portalBay]), -6.4, 0.6, 10);
  f.cut(m.shish, archRing(0, portalBay.spring, portalBay.r, portalBay.r + 1.0), 0.6, 1.0, 10);
  f.course(m.shish, 9.5, 16.5, 17.4, -6.4, 0.8, 0.45);
  f.course(m.shish, 9.5, 18.5, 19.1, -6.4, 0.8, 0.7);

  // Monumental Robinson's Arch spanning WEST (d = 0..31.5 amos = 15.1 m) at exact 15.2 m (31.6 amos) width
  const archHalfW = 15.8; // 31.6 amos = 15.2 m (matches presentDayMount.ts:669)
  const span = 31.5;
  const archMidD = span / 2;
  const archR = 14.2;
  const springY = -18.5;
  // Build the main vault along D (rotated 90° around Y in local Face coords so arch spans along +Z = WEST)
  const mainArch = new THREE.ExtrudeGeometry(
    archedOutline(-span / 2, span / 2, -26, -0.6, [{ c: 0, r: archR, spring: springY }]),
    { depth: archHalfW * 2, bevelEnabled: false, curveSegments: 14 },
  ).translate(0, 0, -archHalfW).rotateY(Math.PI / 2).translate(0, 0, archMidD);
  f.add(m.limestone, mainArch);
  // Highlighted voussoir trim ring on north & south sides of Robinson's Arch
  for (const s of signs) {
    const ring = new THREE.ExtrudeGeometry(archRing(0, springY, archR, archR + 1.3), { depth: 0.45, bevelEnabled: false, curveSegments: 14 })
      .rotateY(Math.PI / 2)
      .translate(s > 0 ? archHalfW : -archHalfW - 0.45, 0, archMidD);
    f.add(m.shish, ring);
  }

  // Four shop vaults hollow out the landing pier at d = 31.5..48 amos.
  const pierD0 = span, pierD1 = span + 16.5;
  const upperStreetY = -63;
  const shopFloor = upperStreetY + 0.4;
  const shops = [-11.7, -3.9, 3.9, 11.7].map(c => ({ c, r: 3, spring: shopFloor + 4 }));
  f.box(m.limestone, -archHalfW, archHalfW, -82, shopFloor, pierD0, pierD1);
  f.cut(m.limestone, archedOutline(-archHalfW, archHalfW, shopFloor, -0.6, shops), pierD0, pierD1 - 2);
  f.box(m.limestone, -archHalfW, archHalfW, shopFloor, -0.6, pierD1 - 2, pierD1);
  for (const { c, spring, r } of shops) {
    f.cut(m.shish, archRing(c, spring, r, r + 0.52), pierD0 - 0.24, pierD0 + 0.12);
    f.box(m.ashlar, c - 2.9, c + 0.7, shopFloor, shopFloor + 1.7, 33, 34.6);
    f.box(m.shish, c - 2.95, c + 0.85, shopFloor + 1.7, shopFloor + 1.95, 32.8, 34.8);
    f.box(m.ashlar, c - 2.9, c + 2.9, shopFloor, shopFloor + 0.9, 43, 46);
  }
  // Bridge roadway deck & flanking stone parapets from portal to pier
  f.box(m.pave, -archHalfW, archHalfW, -0.6, 0, 0, pierD1);
  // North parapet across whole bridge; west parapet across pier; south parapet only over arch (staircase descends south from pier!)
  f.box(m.limestone, -archHalfW, -archHalfW + 1.1, 0, 2.2, 0.2, pierD1);
  f.box(m.shish, -archHalfW - 0.15, -archHalfW + 1.25, 2.2, 2.6, 0.1, pierD1 + 0.15);
  f.box(m.limestone, -archHalfW, archHalfW, 0, 2.2, pierD1 - 1.1, pierD1);
  f.box(m.shish, -archHalfW - 0.15, archHalfW + 0.15, 2.2, 2.6, pierD1 - 1.25, pierD1 + 0.15);
  f.box(m.limestone, archHalfW - 1.1, archHalfW, 0, 2.2, 0.2, pierD0);
  f.box(m.shish, archHalfW - 1.25, archHalfW + 0.15, 2.2, 2.6, 0.1, pierD0);

  // Grand stepped staircase turning SOUTH (+u = +15.8..+110 amos) supported on 7 graduated descending stone arches!
  const stairU0 = archHalfW;
  const stairLen = 94;
  const stairDrop = 70;
  const stairSteps = 32;
  for (let i = 0; i < stairSteps; i++) {
    const u0 = stairU0 + (i * stairLen) / stairSteps;
    const u1 = stairU0 + ((i + 1) * stairLen) / stairSteps + 0.08;
    const topY = -((i + 1) * stairDrop) / stairSteps;
    // Solid stepped ramp bed + flanking parapets
    f.box(m.limestone, u0, u1, topY - 4.2, topY, pierD0, pierD1);
    f.box(m.shish, u0, u1, topY - 0.22, topY + 0.04, pierD0 + 1.1, pierD1 - 1.1);
    for (const [p0, p1] of [[pierD0, pierD0 + 1.1], [pierD1 - 1.1, pierD1]] as const) {
      f.box(m.limestone, u0, u1, topY, topY + 2.1, p0, p1);
      f.box(m.shish, u0, u1, topY + 2.1, topY + 2.45, p0 - 0.12, p1 + 0.12);
    }
  }
  // Seven graduated supporting arches beneath the southern flight down to the street (-90 amos),
  // matching the 7-pier excavation of B. Mazar / Reich & Billig.
  const arches = 7;
  const bayLen = stairLen / arches;
  for (let i = 0; i < arches; i++) {
    const bu0 = stairU0 + i * bayLen;
    const buMid = bu0 + bayLen / 2;
    const topHere = -((i + 0.85) * stairDrop) / arches - 3.2;
    const r = Math.min(bayLen * 0.34, Math.max(2.5, (topHere + 80) * 0.35));
    const sp = topHere - r - 1.2;
    if (sp > -78) {
      const subArch = new THREE.ExtrudeGeometry(
        archedOutline(-bayLen / 2, bayLen / 2, -90, topHere + 2.2, [{ c: 0, r, spring: sp }]),
        { depth: pierD1 - pierD0, bevelEnabled: false, curveSegments: 8 },
      ).translate(buMid, 0, pierD0);
      f.add(m.limestone, subArch);
      // Dressed voussoir trim rings framing each graduated arch on east & west faces (embedded 0.12 amos to close gaps).
      f.cut(m.shish, archRing(buMid, sp, r, r + 0.42), pierD0 - 0.22, pierD0 + 0.12, 8);
      f.cut(m.shish, archRing(buMid, sp, r, r + 0.42), pierD1 - 0.12, pierD1 + 0.22, 8);
      // Solid recessed bay backing wall + warm planked taberna doors with dressed stone jambs & lintels.
      if (i < 4 && sp > -60) {
        const bayStreetY = buMid < 46 ? upperStreetY : lerp(upperStreetY, -70, Math.min(1, (buMid - 44) / 64));
        const doorFloor = bayStreetY + 0.4;
        const doorTop = Math.min(sp - 0.5, bayStreetY + 8.0);
        const doorHalf = r * 0.52;
        // Solid limestone bay backing extending to street bedding so nothing floats inside the hollow arch.
        f.box(m.limestone, buMid - r - 0.1, buMid + r + 0.1, Math.min(bayStreetY - 4, -76), topHere + 0.2, pierD0 + 1.65, pierD0 + 3.2);
        // Grounded dressed stone jambs, lintel & threshold framing the recessed taberna doorway.
        for (const s of signs) {
          const jx0 = buMid + s * (doorHalf + 0.25) - 0.25;
          f.box(m.shish, jx0, jx0 + 0.5, bayStreetY - 0.6, doorTop, pierD0 + 1.12, pierD0 + 1.72);
        }
        f.box(m.shish, buMid - doorHalf - 0.55, buMid + doorHalf + 0.55, doorTop, doorTop + 0.65, pierD0 + 1.05, pierD0 + 1.8);
        f.box(m.shish, buMid - doorHalf - 0.5, buMid + doorHalf + 0.5, bayStreetY - 0.6, doorFloor, pierD0 + 1.12, pierD0 + 1.72);
        // Clean Herodian coffered olivewood double taberna doors (no crossing bars).
        cofferedDoubleDoor(f, buMid, doorHalf, doorFloor, doorTop, pierD0 + 1.32, -1, 0.34, 2, m.olive, m.darkBronze, m.bronze, m.dark);
      }
    } else {
      f.box(m.limestone, bu0, bu0 + bayLen, -90, topHere + 2.2, pierD0, pierD1);
    }
  }

  // Terraced Tyropoeon Flagstone Street & Vaulted Commercial Shops beneath Robinson's Arch (B. Mazar / Reich & Shukron excavations)
  // jerusalemCity.ts ends PILGRIMAGE_PATH exactly at u=60.48 m,
  // d=8.5 m. Keep its 8.6 m carriageway centred through the last tread.
  const centre = 8.5 / AMAH;
  const east = centre - 4.3 / AMAH, west = centre + 4.3 / AMAH;
  const lowerStreetY = -70;
  const southCos = Math.cos(yaw), southSin = Math.sin(yaw);
  const southGround = (uu: number, d: number): number =>
    terrainHeightAt((robinson[0] + uu * southCos + d * southSin) * AMAH, (robinson[1] - uu * southSin + d * southCos) * AMAH) / AMAH;
  for (let u = -244; u < 126; u += 2) {
    let y: number;
    if (u < -38) {
      const baseY = upperStreetY + Math.ceil((-38 - u) / 4) * 0.54;
      const gMax = Math.max(southGround(u + 1, 0.2), southGround(u + 1, centre), southGround(u + 1, pierD0));
      const need = gMax + 0.85;
      y = need <= baseY ? baseY : upperStreetY + Math.ceil((need - upperStreetY) / 0.54) * 0.54;
    } else if (u < 46) {
      y = upperStreetY;
    } else {
      const slopeY = lerp(upperStreetY, lowerStreetY, Math.min(1, (u - 44) / 64));
      const gMax = Math.max(southGround(u + 1, 0.2), southGround(u + 1, centre), southGround(u + 1, pierD0));
      y = Math.max(slopeY, gMax + 0.85);
    }
    const channel = u >= -8 && u < 42;
    const floor = channel ? y - 3.8 : y - 0.42;
    // The cistern mouths occupy a single paving course apiece. Continue
    // their openings through the sidewalk and its bedding to the lower bed.
    const mouth = u === -6 ? 4.4 : u === 32 ? 29.2 : undefined;
    const end = u >= 110 ? 50 : pierD0;
    f.box(m.limestone, u, u + 2, -94, floor, 0.2, end);
    if (channel) {
      for (const side of signs) {
        const a = side < 0 ? 0.2 : centre + 1.6;
        const b = side < 0 ? centre - 1.6 : end;
        if (mouth !== undefined && mouth > a && mouth < b) {
          f.box(m.ashlar, u, u + 2, floor, y - 0.42, a, mouth - 1);
          f.box(m.ashlar, u, u + 2, floor, y - 0.42, mouth + 1, b);
        } else {
          f.box(m.ashlar, u, u + 2, floor, y - 0.42, a, b);
        }
      }
    }
    for (const [a, b] of [[0.2, east], [west, end]] as const) {
      if (mouth !== undefined && mouth > a && mouth < b) {
        f.box(m.shish, u, u + 2, y - 0.42, y + 0.4, a, mouth - 1);
        f.box(m.shish, u, u + 2, y - 0.42, y + 0.4, mouth + 1, b);
        for (const side of signs) {
          const d = mouth + side * 1.17, x = u + 1 + side * 1.17;
          f.box(m.ashlar, u - 0.34, u + 2.34, y + 0.4, y + 1.6, d - 0.17, d + 0.17);
          f.box(m.ashlar, x - 0.17, x + 0.17, y + 0.4, y + 1.6, mouth - 1, mouth + 1);
        }
      } else {
        f.box(m.shish, u, u + 2, y - 0.42, y + 0.4, a, b);
      }
      const edge = a === west ? west + 0.26 : east - 0.26;
      f.box(m.ashlar, u + 0.02, u + 1.98, y + 0.4, y + 0.54, edge - 0.26, edge + 0.26);
    }
    for (let col = -2; col <= 2; col++) {
      const d = centre + col * 3.58;
      if (col === 0 && channel) {
        if (u >= 16 && u < 28) {
          // Removed covers rest beside the exposed stone-lined channel.
          f.box(m.ashlar, u + 0.04, u + 1.96, y + 0.08, y + 0.46, d + 2.3, d + 5.9);
          continue;
        }
        if (u % 8 === 0) {
          // Recessed carved stone drainage grate with shallow bedding sill so grates never read as dark holes.
          f.box(m.ashlar, u + 0.015, u + 1.985, y - 0.68, y - 0.42, d - 1.775, d + 1.775);
          for (const side of signs) {
            f.box(m.shish, u + 0.015, u + 1.985, y - 0.42, y + 0.08, d + side * 1.56 - 0.215, d + side * 1.56 + 0.215);
          }
          for (let bar = 0; bar < 5; bar++) {
            const x = u + bar * 0.4;
            f.box(m.shish, x, x + 0.26, y - 0.42, y + 0.08, d - 1.345, d + 1.345);
          }
          continue;
        }
      }
      f.box(m.pave, u + 0.015, u + 1.985, y - 0.42, y + 0.08, d - 1.775, d + 1.775);
    }
  }

  // Northern extension of the Great Tyropoeon Street: run flush from u = -244 past HERODIAN_AMOS.bend
  // (-253.52) and straight beneath Wilson's Arch (wilson at u = -260.35, clear opening d = 2.4..29.6).
  const wilsonStreetY = upperStreetY + Math.ceil((-38 - -244) / 4) * 0.54; // -34.92 amos
  for (let u = -274; u < -244; u += 2) {
    const underWilson = u < -246;
    const eastEdge = underWilson ? 2.4 : 0.2;
    const westEdge = underWilson ? 29.6 : pierD0;
    f.box(m.limestone, u, u + 2, -55, wilsonStreetY - 0.42, eastEdge, westEdge);
    for (const [a, b] of [[eastEdge, east], [west, westEdge]] as const) {
      f.box(m.shish, u, u + 2, wilsonStreetY - 0.42, wilsonStreetY + 0.4, a, b);
      const edge = a === west ? west + 0.26 : east - 0.26;
      f.box(m.ashlar, u + 0.02, u + 1.98, wilsonStreetY + 0.4, wilsonStreetY + 0.54, edge - 0.26, edge + 0.26);
    }
    for (let col = -2; col <= 2; col++) {
      const d = centre + col * 3.58;
      f.box(m.pave, u + 0.015, u + 1.985, wilsonStreetY - 0.42, wilsonStreetY + 0.08, d - 1.775, d + 1.775);
    }
  }

  // Continue the paved Herodian Great Street north along the upper Western Wall (`bend -> nw`) past the
  // Western Stone Master Course and Warren's Gate, ending at a dressed plaza against Antonia's south scarp.
  const { bend } = HERODIAN_AMOS;
  const upYaw = HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI; // +u = SOUTH, -u = NORTH, +d = OUTWARD WEST
  const upCos = Math.cos(upYaw), upSin = Math.sin(upYaw);
  const fUp = new Face(k, [bend[0], 0, bend[1]], upYaw);
  const upGround = (u: number, d: number): number =>
    terrainHeightAt((bend[0] + u * upCos + d * upSin) * AMAH, (bend[1] - u * upSin + d * upCos) * AMAH) / AMAH;
  const upStartU = -22.5;
  const upEndU = -714; // meets Antonia's battered south scarp (-708.5..-713.1 at y = -34.92)
  const plazaStartU = -674;
  const plazaWidth = 42.0;

  // Dressed north-portal threshold band closing the 1.32° kink exiting Wilson's Arch (zero gap, zero z-fighting).
  fUp.box(m.limestone, upStartU, -20.4, -55, wilsonStreetY - 0.42, 2.0, 29.1);
  fUp.box(m.shish, upStartU, -20.4, wilsonStreetY - 0.42, wilsonStreetY + 0.14, 2.0, 29.1);
  fUp.box(m.ashlar, upStartU, -20.4, wilsonStreetY + 0.14, wilsonStreetY + 0.56, 2.0, 2.6);
  fUp.box(m.ashlar, upStartU, -20.4, wilsonStreetY + 0.14, wilsonStreetY + 0.56, 28.5, 29.1);

  interface StreetRun { u0: number; u1: number; y: number; end: number; gMin: number; gWest: number }
  const upRuns: StreetRun[] = [];
  const upQuantY = (u: number, end: number): { y: number; gMin: number; gWest: number } => {
    const g0 = upGround(u, 0.25);
    const gMid = upGround(u, (0.25 + end) * 0.5);
    const gWest = upGround(u, end);
    const gMax = Math.max(g0, gMid, gWest);
    const gMin = Math.min(g0, gMid, gWest);
    const need = gMax + 0.85;
    const y = need <= wilsonStreetY ? wilsonStreetY : wilsonStreetY + Math.ceil((need - wilsonStreetY) / 0.54) * 0.54;
    return { y, gMin, gWest };
  };
  for (let u1 = upStartU; u1 > upEndU; u1 -= 4) {
    const u0 = Math.max(upEndU, u1 - 4);
    const end = u0 < plazaStartU ? plazaWidth : pierD0;
    const a = upQuantY(u1, end);
    const b = upQuantY(u0, end);
    const y = Math.max(a.y, b.y);
    const gMin = Math.min(a.gMin, b.gMin);
    const gWest = Math.min(a.gWest, b.gWest);
    const prev = upRuns[upRuns.length - 1];
    if (prev && prev.y === y && prev.end === end) {
      prev.u0 = u0;
      prev.gMin = Math.min(prev.gMin, gMin);
      prev.gWest = Math.min(prev.gWest, gWest);
    } else {
      upRuns.push({ u0, u1, y, end, gMin, gWest });
    }
  }
  for (let i = 0; i < upRuns.length; i++) {
    const r = upRuns[i]!;
    const bedBottom = Math.min(r.gMin - 6, r.y - 10);
    fUp.box(m.limestone, r.u0, r.u1, bedBottom, r.y - 0.42, 0.25, r.end);
    for (const [a, b] of [[0.25, east], [west, r.end]] as const) {
      fUp.box(m.shish, r.u0, r.u1, r.y - 0.42, r.y + 0.4, a, b);
      const edge = a === west ? west + 0.26 : east - 0.26;
      fUp.box(m.ashlar, r.u0, r.u1, r.y + 0.4, r.y + 0.54, edge - 0.26, edge + 0.26);
    }
    for (let col = -2; col <= 2; col++) {
      const d = centre + col * 3.58;
      fUp.box(m.pave, r.u0, r.u1, r.y - 0.42, r.y + 0.08, d - 1.775, d + 1.775);
    }
    // Low outer west coping parapet wherever the street terrace stands well above the western valley slope.
    if (r.y - r.gWest > 2.0) {
      fUp.box(m.limestone, r.u0, r.u1, r.y + 0.4, r.y + 1.15, r.end - 0.8, r.end);
      fUp.box(m.shish, r.u0, r.u1, r.y + 1.15, r.y + 1.38, r.end - 0.92, r.end + 0.12);
    }
    // Transverse ashlar nosing/riser at each grade change between adjacent terraces.
    const next = upRuns[i + 1];
    if (next && next.y !== r.y) {
      const yLo = Math.min(r.y, next.y);
      const yHi = Math.max(r.y, next.y);
      fUp.box(m.ashlar, r.u0 - 0.22, r.u0 + 0.22, yLo - 0.42, yHi + 0.09, east - 0.02, west + 0.02);
    }
  }
  // Dressed shoulder curb & northern terminal wall framing the Antonia Plaza west of Antonia's south scarp.
  const plazaRun = upRuns[upRuns.length - 1];
  if (plazaRun) {
    const py = plazaRun.y;
    const plazaSouthU = plazaRun.u1;
    fUp.box(m.limestone, plazaSouthU - 0.8, plazaSouthU + 0.2, py + 0.4, py + 1.15, pierD0 - 0.4, plazaWidth - 0.8);
    fUp.box(m.shish, plazaSouthU - 0.92, plazaSouthU + 0.32, py + 1.15, py + 1.38, pierD0 - 0.52, plazaWidth - 0.68);
    // North terminal curb across the wing west of Antonia's scarp (east portion d = 0.25..23.6 embeds into the scarp).
    fUp.box(m.limestone, upEndU - 0.4, upEndU + 0.8, py + 0.4, py + 1.15, 23.0, plazaWidth);
    fUp.box(m.shish, upEndU - 0.52, upEndU + 0.92, py + 1.15, py + 1.38, 22.88, plazaWidth + 0.12);
    // Broad stepped limestone landing collar framing the Antonia approach along the plaza perimeter.
    fUp.box(m.ashlar, upEndU + 0.8, upEndU + 2.4, py - 0.42, py + 0.42, 0.25, plazaWidth - 0.8);
  }
  // Vaulted stone pilgrim shop bays along the base of the Kotel on both upper and lower street terraces
  for (const [shopU0, count, shopY] of [[-38, 2, shopFloor], [18, 2, shopFloor]] as const) {
    const shopPitch = 14;
    const shopLen = count * shopPitch;
    const shopBays: Bay[] = range(count).map((i) => ({
      c: (i - (count - 1) / 2) * shopPitch,
      r: 3.6,
      spring: shopY + 4.4,
    }));
    const facade = new THREE.ExtrudeGeometry(
      archedOutline(-shopLen / 2, shopLen / 2, shopY, shopY + 10.2, shopBays),
      { depth: 7.4, bevelEnabled: false, curveSegments: 8 },
    ).translate(shopU0 + shopLen / 2, 0, 0.2);
    f.add(m.limestone, facade);
    f.box(m.pave, shopU0 - 0.3, shopU0 + shopLen + 0.3, shopY + 10.2, shopY + 10.7, 0.2, 7.9);
    for (const bay of shopBays) {
      const c = shopU0 + shopLen / 2 + bay.c;
      f.box(m.ashlar, c - 3.5, c + 1, shopY, shopY + 1.7, 5.4, 7.2);
      f.box(m.shish, c - 3.55, c + 1.2, shopY + 1.7, shopY + 1.95, 5.2, 7.4);
      f.box(m.ashlar, c - 3.5, c + 3.5, shopY, shopY + 0.95, 0.4, 2);
      f.cut(m.shish, archRing(c, bay.spring, bay.r, bay.r + 0.6), 7.42, 7.72);
    }
  }
}

/** The width and the height of the inscribed face, in amos. */
const TRUMPETING_FACE = [2.14, 0.54] as const;
/** The broken left end of the stone, from top to bottom: [along the face in amos, height from -1 to 1]. */
const TRUMPETING_BREAK: readonly UV[] = [[-0.78, 1], [-0.87, 0.66], [-0.76, 0.34], [-0.84, 0.02], [-0.73, -0.36], [-0.81, -0.7], [-0.75, -1]];

/**
 * The inscription of the Trumpeting Place as it was found: it breaks off after the first two letters of the last word. What
 * followed is a matter of scholarly proposals, so nothing is carved there.
 */
function trumpetingStoneTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [width, height] = [1024, 256];
  const draw = (stone: string, incision: string, fracture: string, chip: string): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width, height];
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = stone;
    ctx.fillRect(0, 0, width, height);
    const edge = TRUMPETING_BREAK.map(([u, y]) => [(u / TRUMPETING_FACE[0] + 0.5) * width, (0.5 - y / 2) * height] as const);
    // The fresh surface of the break slopes back from the face, with flakes off its edge.
    const rand = seededRandom(1968);
    ctx.fillStyle = fracture;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const [x, y] of edge) ctx.lineTo(x + 26 + rand() * 12, y);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = chip;
    for (let i = 0; i < 26; i++) {
      const [x, y] = edge[Math.floor(rand() * edge.length)]!;
      const [cx, cy, r] = [x + 14 + rand() * 24, y + (rand() - 0.5) * 44, 2 + rand() * 5];
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx, cy - r * 0.6);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = incision;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '132px serif';
    ctx.fillText('לבית התקיעה לה', width - 46, height / 2, width - 46 - 196);
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  };
  const map = draw('#d2bf9e', '#7b6a52', '#e2d3b6', '#b7a384');
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: draw('#dedede', '#252525', '#b4b4b4', '#8a8a8a') };
}

/**
 * Cross-free Herodian coffered double doors: thin dark center parting seam, stacked framed rectangular panels
 * (perimeter stiles & rails only — zero bars crossing any panel), short outer-edge bronze strap hinges extending
 * ~20% inward from each jamb edge, and symmetric circular bronze ring pulls on escutcheon bosses at mid-lower height.
 */
function cofferedDoubleDoor(
  f: Face,
  uCenter: number,
  halfW: number,
  y0: number,
  y1: number,
  faceD: number,
  dir: 1 | -1,
  leafDepth: number,
  panels: 2 | 3,
  leafMat: THREE.Material,
  trimMat: THREE.Material,
  hingeMat: THREE.Material,
  darkMat: THREE.Material,
): void {
  const spanD = (a: number, b: number): readonly [number, number] => {
    const d0 = faceD + dir * a;
    const d1 = faceD + dir * b;
    return [Math.min(d0, d1), Math.max(d0, d1)];
  };
  const doorH = y1 - y0;
  const seamHalf = 0.03;
  const edgeMargin = 0.04;
  const [back0, back1] = spanD(-leafDepth, -0.02);
  // Thin dark center parting seam behind the leaves.
  f.box(darkMat, uCenter - seamHalf - 0.02, uCenter + seamHalf + 0.02, y0, y1, back0, back1);

  const [leafD0, leafD1] = spanD(-leafDepth, 0);
  const trimPop = Math.min(0.06, Math.max(0.04, halfW * 0.015));
  const [trimD0, trimD1] = spanD(0, trimPop);
  const [hingeD0, hingeD1] = spanD(0, trimPop + 0.03);

  const leafW = halfW - edgeMargin - seamHalf;
  const stileW = Math.min(0.34, leafW * 0.14);
  const railH = Math.min(0.62, doorH * 0.065);
  const panelTotalH = doorH - railH * (panels + 1);
  const panelH = panelTotalH / panels;
  const mouldT = Math.min(0.14, Math.max(0.06, leafW * 0.045));
  const strapLen = leafW * 0.20;
  const strapH = Math.min(0.26, Math.max(0.14, railH * 0.48));
  const ringR = Math.min(0.26, Math.max(0.14, leafW * 0.12));
  const tubeR = ringR * 0.21;
  const bossR = ringR * 1.28;
  const pullY = y0 + doorH * 0.42;
  const pullOffset = Math.min(0.72, Math.max(0.26, leafW * 0.22));
  const hingeYs = [y0 + railH * 0.5, y1 - railH * 0.5] as const;

  for (const s of signs) {
    const lu0 = s < 0 ? uCenter - halfW + edgeMargin : uCenter + seamHalf;
    const lu1 = s < 0 ? uCenter - seamHalf : uCenter + halfW - edgeMargin;
    f.box(leafMat, lu0, lu1, y0, y1, leafD0, leafD1);

    // Stacked rectangular coffered panel perimeter frames (no bar crossing the middle of any panel).
    const pu0 = lu0 + stileW;
    const pu1 = lu1 - stileW;
    if (pu1 - pu0 > mouldT * 2.5 && panelH > mouldT * 2.5) {
      for (let i = 0; i < panels; i++) {
        const py0 = y0 + railH + i * (panelH + railH);
        const py1 = py0 + panelH;
        f.box(trimMat, pu0, pu0 + mouldT, py0, py1, trimD0, trimD1);
        f.box(trimMat, pu1 - mouldT, pu1, py0, py1, trimD0, trimD1);
        f.box(trimMat, pu0 + mouldT, pu1 - mouldT, py0, py0 + mouldT, trimD0, trimD1);
        f.box(trimMat, pu0 + mouldT, pu1 - mouldT, py1 - mouldT, py1, trimD0, trimD1);
      }
    }

    // Short outer-edge bronze strap hinges extending ~20% inward from the jamb edge on top & bottom rails.
    const hu0 = s < 0 ? lu0 : lu1 - strapLen;
    const hu1 = s < 0 ? lu0 + strapLen : lu1;
    for (const hy of hingeYs) {
      f.box(hingeMat, hu0, hu1, hy - strapH * 0.5, hy + strapH * 0.5, hingeD0, hingeD1);
    }

    // Symmetric circular bronze ring pull mounted on a circular escutcheon boss plate.
    const pu = uCenter + s * (seamHalf + pullOffset);
    f.add(hingeMat, new THREE.CylinderGeometry(bossR, bossR, 0.05, 16).rotateX(Math.PI / 2).translate(pu, pullY, faceD + dir * 0.025));
    f.add(hingeMat, new THREE.TorusGeometry(ringR, tubeR, 8, 20).translate(pu, pullY, faceD + dir * (0.05 + tubeR * 0.85)));
  }
}

/**
 * Barclay's Gate on the Herodian Western Wall (82.0 m north of SW corner, [-160.82, 166.42] m):
 * clear 5.06 × 8.80 m portal opening crowned by a monolithic 7.20 × 2.10 m marginal-drafted lintel.
 * Sealed with recessed bronze-clad Herodian leaves so the retaining plinth stays watertight.
 */
function barclaysGate(w: Workshop): void {
  const { kit: k, m } = w;
  const { sw, bend } = HERODIAN_AMOS;
  const distAmos = 82.0 / AMAH;
  const pos = lerpPoint(sw, bend, distAmos / pointDist(sw, bend));
  // westLowerYaw + Math.PI: +u = SOUTH, +d = OUTWARD WEST (-X), -d = INWARD EAST (+X)
  const f = new Face(k, [pos[0], 0, pos[1]], HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI);

  // Align sill cleanly with the terraced Tyropoeon Street rising north of Robinson's Arch (staying above real terrain)
  const streetSill = -50.04;
  const barYaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
  const barCos = Math.cos(barYaw), barSin = Math.sin(barYaw);
  const barMaxG = Math.max(
    terrainHeightAt((pos[0] + 0.2 * barSin) * AMAH, (pos[1] + 0.2 * barCos) * AMAH) / AMAH,
    terrainHeightAt((pos[0] + 8.5 / AMAH * barSin) * AMAH, (pos[1] + 8.5 / AMAH * barCos) * AMAH) / AMAH,
    terrainHeightAt((pos[0] + 31.5 * barSin) * AMAH, (pos[1] + 31.5 * barCos) * AMAH) / AMAH,
  );
  const barLocalStreetY = barMaxG + 0.85 <= streetSill
    ? streetSill
    : -63 + Math.ceil((barMaxG + 0.85 - -63) / 0.54) * 0.54;
  const sill = Math.max(streetSill, barLocalStreetY + 0.40);
  const hw = (5.06 / 2) / AMAH; // 5.27 amos
  const openH = 8.80 / AMAH; // 18.33 amos
  const lintelHW = (7.20 / 2) / AMAH; // 7.50 amos
  const lintelH = 2.10 / AMAH; // 4.375 amos
  const lintelTop = sill + openH + lintelH;
  // Push frame, lintel boss & recessed bronze leaves proud of the Herodian retaining wall courses.
  const off = 0.28;

  // Threshold & broad dressed landing apron meeting the Tyropoeon Street east sidewalk (d = 0.72..8.23) cleanly.
  f.box(m.shish, -hw - 1.1, hw + 1.1, sill - 4.0, sill, -0.4, 4.4);
  f.box(m.pave, -hw - 0.9, hw + 0.9, sill - 0.06, sill + 0.04, 0.72 + off, 4.35);
  // Two gentle stepped limestone transition courses bridging out to the east sidewalk curb edge (d = 8.23).
  for (let i = 0; i < 2; i++) {
    const d0 = 4.4 + i * 1.9;
    const d1 = d0 + 1.92;
    const stepY = sill - (i + 1) * 0.18;
    f.box(m.ashlar, -hw - 1.1, hw + 1.1, sill - 4.0, stepY, d0, d1);
    f.box(m.pave, -hw - 0.95, hw + 0.95, stepY - 0.06, stepY + 0.04, d0, d1);
  }
  // Low flanking threshold cheek curbs framing the portal apron without obstructing north/south sidewalk flow.
  for (const s of signs) {
    const cu0 = s < 0 ? -hw - 1.25 : hw + 0.85;
    const cu1 = s < 0 ? -hw - 0.85 : hw + 1.25;
    f.box(m.ashlar, cu0, cu1, sill - 0.4, sill + 1.15, 0.48 + off, 4.4);
    f.box(m.shish, cu0 - 0.08, cu1 + 0.08, sill + 1.15, sill + 1.38, 0.44 + off, 4.46);
  }
  // Flanking Herodian drafted ashlar jamb piers (proud of retaining wall face)
  for (const s of signs) {
    const j0 = s < 0 ? -hw - 1.25 : hw;
    const j1 = s < 0 ? -hw : hw + 1.25;
    f.box(m.ashlar, j0, j1, sill, sill + openH, -0.4, 0.48 + off);
    f.box(m.shish, s < 0 ? -hw - 0.3 : hw - 0.05, s < 0 ? -hw + 0.05 : hw + 0.3, sill, sill + openH, 0.16 + off, 0.56 + off);
  }
  // Watertight recessed backing behind bronze coffered leaves (no open hole through the retaining plinth)
  f.box(m.dark, -hw, hw, sill, sill + openH, -0.35, -0.02 + off);
  cofferedDoubleDoor(f, 0, hw, sill + 0.08, sill + openH - 0.12, 0.18 + off, 1, 0.20, 3, m.darkBronze, m.bronze, m.bronze, m.dark);
  // Monumental monolithic Herodian lintel (7.20 × 2.10 m) with recessed marginal draft & proud boss
  const margin = 0.14 / AMAH;
  f.box(m.ashlar, -lintelHW, lintelHW, sill + openH, lintelTop, -0.45, 0.42 + off);
  f.box(m.limestone, -lintelHW + margin, lintelHW - margin, sill + openH + margin, lintelTop - margin, 0.42 + off, 0.72 + off);
  f.box(m.shish, -lintelHW - 0.18, lintelHW + 0.18, lintelTop, lintelTop + 0.36, -0.2, 0.62 + off);
}

/**
 * The Western Stone Master Course (13.55 × 3.30 m plus 2.00 / 12.12 / 8.00 m flanking drafted ashlars)
 * along `westUp` (bend -> nw) north of Wilson's Arch, matching Western Wall Tunnel measurements.
 */
function westernStoneMasterCourse(w: Workshop): void {
  const { kit: k, m } = w;
  const { wilson } = HERODIAN_AMOS;
  // westUpperYaw + Math.PI: +u = SOUTH, -u = NORTH, +d = OUTWARD WEST (-X)
  const f = new Face(k, [wilson[0], 0, wilson[1]], HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI);

  const courseY0 = -18.5 / AMAH; // -38.54 amos
  const courseH = 3.30 / AMAH; // 6.875 amos
  const courseY1 = courseY0 + courseH;
  const margin = 0.12 / AMAH;
  const seam = 0.08;
  // Sequence running north from 12.0 m north of Wilson's Arch: [southOffsetM, lengthM]
  const blocks: readonly (readonly [number, number])[] = [
    [12.0, 2.00], // South flanking block
    [14.0, 13.55], // The Western Stone (master block, center ~20.8 m N of Wilson)
    [27.55, 12.12], // North flanking block #1
    [39.67, 8.00], // North flanking block #2
  ];
  for (const [startM, lenM] of blocks) {
    // -u goes north, so south edge is -startM/AMAH and north edge is -(startM+lenM)/AMAH
    const uHi = -startM / AMAH - seam * 0.5;
    const uLo = -(startM + lenM) / AMAH + seam * 0.5;
    // Recessed Herodian marginal draft frame + proud bossed face (0.18 m = 0.375 amos relief)
    f.box(m.ashlar, uLo, uHi, courseY0, courseY1, -0.35, 0.12);
    f.box(m.limestone, uLo + margin, uHi - margin, courseY0 + margin, courseY1 - margin, 0.12, 0.50);
  }
  // Grounded stone apron ledge running beneath the master course into bedrock
  f.box(m.ashlar, -48.0 / AMAH, -11.6 / AMAH, courseY0 - 6.0, courseY0, -0.35, 0.32);
}

/**
 * Warren's Gate exterior outline on the Western Wall (46.0 m north of Wilson's Arch, [-163.22, 58.07] m),
 * directly west of the Kodesh HaKodashim axis. Seated above the Master Course top so both read cleanly
 * with zero overlap and zero interior breach.
 */
function warrensGate(w: Workshop): void {
  const { kit: k, m } = w;
  const { wilson } = HERODIAN_AMOS;
  const f = new Face(k, [wilson[0], 0, wilson[1]], HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI);

  const uCenter = -46.0 / AMAH; // 46.0 m north of Wilson's Arch
  const hw = (6.0 / 2) / AMAH; // 6.25 amos half-width
  const sill = -15.1 / AMAH; // cleanly above the -15.2 m top of the Western Stone master course
  const openH = 7.5 / AMAH; // 15.625 amos
  const lintelHW = (7.4 / 2) / AMAH; // 7.71 amos
  const lintelH = 1.6 / AMAH; // 3.33 amos

  // Grounded stone threshold plinth connecting down to the master course
  f.box(m.ashlar, uCenter - lintelHW, uCenter + lintelHW, sill - 6.0, sill, -0.35, 0.58);
  // Drafted jamb piers framing the recessed sealed portal
  for (const s of signs) {
    const j0 = s < 0 ? uCenter - hw - 1.15 : uCenter + hw;
    const j1 = s < 0 ? uCenter - hw : uCenter + hw + 1.15;
    f.box(m.ashlar, j0, j1, sill, sill + openH, -0.35, 0.62);
  }
  // Recessed sealed portal interior harmonized with coffered double doors (no crossing bars).
  f.box(m.dark, uCenter - hw, uCenter + hw, sill, sill + openH, -0.25, 0.02);
  cofferedDoubleDoor(f, uCenter, hw, sill + 0.08, sill + openH - 0.12, 0.24, 1, 0.22, 3, m.olive, m.darkBronze, m.bronze, m.dark);
  // Monolithic Herodian lintel (7.4 × 1.6 m) + projecting cornice cap
  const margin = 0.12 / AMAH;
  f.box(m.ashlar, uCenter - lintelHW, uCenter + lintelHW, sill + openH, sill + openH + lintelH, -0.4, 0.56);
  f.box(m.limestone, uCenter - lintelHW + margin, uCenter + lintelHW - margin, sill + openH + margin, sill + openH + lintelH - margin, 0.56, 0.84);
  f.box(m.shish, uCenter - lintelHW - 0.18, uCenter + lintelHW + 0.18, sill + openH + lintelH, sill + openH + lintelH + 0.34, -0.2, 0.72);

  // Grounded dressed limestone landing & 6-step frontal stairway connecting the Great Street east sidewalk
  // (d = 0.58..8.15, keeping the carriageway d = 8.75..26.67 100% open!) up to Warren's Gate threshold (-31.46 amos).
  const wgYaw = HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI;
  const wgCos = Math.cos(wgYaw), wgSin = Math.sin(wgYaw);
  const wgGround = (u: number, d: number): number =>
    terrainHeightAt((wilson[0] + u * wgCos + d * wgSin) * AMAH, (wilson[1] - u * wgSin + d * wgCos) * AMAH) / AMAH;
  const wilsonStreetY = -63 + Math.ceil((-38 - -244) / 4) * 0.54; // -34.92 amos
  const wgMaxG = Math.max(wgGround(uCenter, 0.25), wgGround(uCenter, 15.875), wgGround(uCenter, 31.5));
  const wgNeed = wgMaxG + 0.85;
  const localStreetY = wgNeed <= wilsonStreetY ? wilsonStreetY : wilsonStreetY + Math.ceil((wgNeed - wilsonStreetY) / 0.54) * 0.54;
  const sidewalkY = localStreetY + 0.40;
  const wgFooting = sidewalkY - 4.0;
  const landD0 = 0.58;
  const landD1 = 2.85;
  const stairEndD = 8.15;
  const wgHalf = hw + 1.15;
  // Level threshold landing outside the doors (clears Master Course at d = 0.12..0.50).
  f.box(m.ashlar, uCenter - wgHalf, uCenter + wgHalf, wgFooting, sill - 0.08, landD0, landD1);
  f.box(m.pave, uCenter - wgHalf + 0.08, uCenter + wgHalf - 0.08, sill - 0.08, sill + 0.04, landD0, landD1);
  for (const s of signs) {
    const cu0 = s < 0 ? uCenter - wgHalf - 0.65 : uCenter + wgHalf;
    const cu1 = s < 0 ? uCenter - wgHalf : uCenter + wgHalf + 0.65;
    f.box(m.ashlar, cu0, cu1, wgFooting, sill + 1.45, landD0, landD1);
    f.box(m.shish, cu0 - 0.08, cu1 + 0.08, sill + 1.45, sill + 1.68, landD0 - 0.04, landD1 + 0.04);
  }
  // Six dressed limestone treads with stepped cheek parapets following the tread slope down to sidewalkY.
  const wgSteps = 6;
  const wgStepD = (stairEndD - landD1) / wgSteps;
  for (let i = 0; i < wgSteps; i++) {
    const d0 = landD1 + i * wgStepD;
    const d1 = landD1 + (i + 1) * wgStepD + 0.04;
    const sy = sill - ((i + 1) / wgSteps) * Math.max(0.6, sill - sidewalkY);
    f.box(m.ashlar, uCenter - wgHalf, uCenter + wgHalf, wgFooting, sy - 0.08, d0, d1);
    f.box(m.pave, uCenter - wgHalf + 0.08, uCenter + wgHalf - 0.08, sy - 0.08, sy + 0.03, d0, d1);
    for (const s of signs) {
      const cu0 = s < 0 ? uCenter - wgHalf - 0.65 : uCenter + wgHalf;
      const cu1 = s < 0 ? uCenter - wgHalf : uCenter + wgHalf + 0.65;
      f.box(m.ashlar, cu0, cu1, wgFooting, sy + 1.45, d0, d1);
      f.box(m.shish, cu0 - 0.08, cu1 + 0.08, sy + 1.45, sy + 1.68, d0 - 0.02, d1 + 0.02);
    }
  }
}

/**
 * The "Place of Trumpeting" niche (L'Beis HaTekiah) crowning the southwest Herodian pinnacle
 * above Robinson's Arch, where the Kohen blew the chatzotzros to herald Shabbos (Sukkah 53b; Shabbos 35b;
 * B. Mazar excavation).
 */
function beisHaTekiah(w: Workshop): void {
  const { kit: k, m } = w;
  const { sw } = HERODIAN_AMOS;
  const yaw = HERODIAN_WALLS_AMOS.southYaw - Math.PI * 0.75; // +Z outward SW over the city
  const f = new Face(k, [sw[0] + 4.6, 0, sw[1] - 4.6], yaw);
  // Corner pinnacle podium & recessed trumpeter's stone booth on top of the 12-amah perimeter parapet
  f.box(m.limestone, -3.6, 3.6, 12.0, 13.3, -2.6, 2.8);
  f.box(m.shish, -3.8, 3.8, 12.9, 13.45, -2.8, 3.0);
  for (let course = 0; course < 5; course++) {
    const y = 13.45 + course * 0.95;
    f.box(m.ashlar, -3.3, 3.3, y, y + 0.95, -2.5, -1.19);
    for (let u = course % 2 ? -4.3 : -3.3; u < 3.3; u += 2.2) {
      f.box(m.limestone, Math.max(-3.3, u) + 0.023, Math.min(3.3, u + 2.2) - 0.023,
        y + 0.023, y + 0.927, -1.19, -1.1);
    }
  }
  const textures = trumpetingStoneTextures();
  w.ownedTextures.push(textures.map, textures.bumpMap);
  const inscription = w.ownMaterial(new THREE.MeshStandardMaterial({
    ...textures, bumpScale: 0.012, roughness: 0.91, side: THREE.FrontSide,
  }));
  inscription.defines = { ...inscription.defines, TB_NO_POINT_LIGHTS: '' };
  // The left end of the stone is broken off, straight after the letters that remain.
  const outline = (inset: number): THREE.Shape => polygon([
    [1.11 - inset, 0.31 - inset], ...TRUMPETING_BREAK.map(([u, y]): UV => [u + inset, y * (0.31 - inset)]), [1.11 - inset, -0.31 + inset],
  ]);
  f.add(m.limestone, new THREE.ExtrudeGeometry(outline(0), { depth: 0.15, bevelEnabled: false }).translate(0, 15.48, -1.1));
  const face = new THREE.ShapeGeometry(outline(0.035));
  const [spot, uv] = [face.getAttribute('position'), face.getAttribute('uv')];
  for (let i = 0; i < spot.count; i++) uv.setXY(i, spot.getX(i) / TRUMPETING_FACE[0] + 0.5, spot.getY(i) / TRUMPETING_FACE[1] + 0.5);
  f.add(inscription, face.translate(0, 15.48, -0.946), false);
  for (const s of signs) {
    f.box(m.limestone, s * 2.1 - 0.85, s * 2.1 + 0.85, 13.45, 18.2, -2.4, 2.2);
    f.pilaster(m.shish, s * 2.35, 0.9, 13.45, 18.2, 2.2, 0.32);
  }
  f.box(m.shish, -3.5, 3.5, 18.2, 19.0, -2.7, 2.6);
  f.box(m.limestone, -3.1, 3.1, 19.0, 19.65, -2.3, 2.2);
}

/**
 * Sha'ar Kiponus & Wilson's Arch / Great Western Bridge on the true Western Wall (Kotel HaMa'aravi),
 * aligned 1-to-1 with Today's Wilson's Arch (`HERODIAN_AMOS.wilson`) and spanning west across the
 * Tyropoeon Valley on twenty limestone arches to the Upper City. Middos 1:3; Antiquities 15.11.5.
 */
function kiponusGate(w: Workshop): void {
  const { kit: k, m } = w;
  const { wilson } = HERODIAN_AMOS;
  // `westLowerYaw + Math.PI`: +X runs south along Kotel, +Z points OUTWARD WEST across Tyropoeon!
  const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
  const at: V3 = [wilson[0], 0, wilson[1]];
  const f = new Face(k, at, yaw);
  const frame = mx(at, [0, yaw, 0]);
  const [back, front, top] = [-6.4, 1.5, 21];
  const bay: Bay = { c: 0, r: 5, spring: 9 };
  f.cut(m.limestone, archedOutline(-10.5, 10.5, 0, top, [bay]), back, front, 10);
  for (const [lo, hi, d] of [[front, front + 0.3, 1], [back - 0.3, back, 1]] as const) f.cut(m.shish, archRing(0, bay.spring, 5, 5 + d), lo, hi, 10);
  for (const s of signs) {
    f.pilaster(m.shish, s * 8.2, 0.9, 0, 15.4, front, 0.6);
    f.box(m.shish, s * 5.7 - 0.75, s * 5.7 + 0.75, 8.5, 9, back - 0.4, front + 0.45);
  }
  f.course(m.shish, 10.5, 15.4, 16.3, back, front, 0.4);
  f.course(m.shish, 10.5, 18.2, 19.1, back, front, 0.8);
  f.course(m.shish, 10.5, top, top + 0.5, back, front, 0.25);

  w.about('wilsons_arch_excavations', () => {
    // --- Wilson's Arch (first monumental span over the Kotel prayer plaza) + Great Western Viaduct ---
    const half = 14.2; // 28.4 amos = 13.6 m wide, matching Wilson's Arch (~14 m) in presentDayMount.ts:653!
    const firstSpan = 32; // 15.4 m span right over today's Wilson's Arch
    const wilsonVault = new THREE.ExtrudeGeometry(
      archedOutline(-firstSpan / 2, firstSpan / 2, -66, -0.5, [{ c: 0, r: 13.6, spring: -16.5 }]),
      { depth: half * 2, bevelEnabled: false, curveSegments: 12 },
    ).translate(0, 0, -half).rotateY(Math.PI / 2).translate(0, 0, firstSpan / 2);
    f.add(m.limestone, wilsonVault);

    // Thin grounded Herodian ashlar street paving slab beneath the shaded Wilson's Arch bay
    // (castShadow = false, keeps the Tyropoeon north-south street 100% open & walkable).
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const groundUnder = (u: number, d: number): number =>
      terrainHeightAt((at[0] + u * cosY + d * sinY) * AMAH, (at[2] - u * sinY + d * cosY) * AMAH) / AMAH;
    const paveTile = m.pave.userData.tileMeters
      ? [m.pave.userData.tileMeters[0] / AMAH, m.pave.userData.tileMeters[1] / AMAH] as const
      : [4, 4] as const;
    const streetGeos: THREE.BufferGeometry[] = [];
    for (let u = -16; u < 16; u += 4) {
      const uMid = u + 2;
      const samples = [
        groundUnder(u, 2), groundUnder(u, 16), groundUnder(u, 30),
        groundUnder(uMid, 2), groundUnder(uMid, 16), groundUnder(uMid, 30),
        groundUnder(u + 4, 2), groundUnder(u + 4, 16), groundUnder(u + 4, 30),
      ];
      const topY = Math.min(-18.5, Math.max(...samples) + 0.14);
      const botY = Math.min(...samples) - 1.2;
      const slab = applyBoxUV(block(4.06, topY - botY, 32.0, uMid, mid(botY, topY), 16.25), paveTile).applyMatrix4(frame);
      streetGeos.push(slab);
      for (const [d0, d1] of [[0.25, 1.55], [30.75, 32.25]] as const) {
        streetGeos.push(applyBoxUV(block(4.06, 0.30, d1 - d0, uMid, topY + 0.15, mid(d0, d1)), paveTile).applyMatrix4(frame));
      }
    }
    const streetMerged = mergeGeometries(streetGeos, false);
    for (const g of streetGeos) g.dispose();
    if (streetMerged) {
      const streetMesh = new THREE.Mesh(streetMerged, m.pave);
      streetMesh.name = 'wilson-arch-street-paving';
      streetMesh.castShadow = false;
      streetMesh.receiveShadow = true;
      tagSource(streetMesh, 'wilsons_arch_excavations');
      w.solids.add(streetMesh);
    }

    const [pitch, span, start] = [25.5, 9.5, firstSpan];
    // Dynamically stop the arched viaduct before the rising Western Hill buries any arch bay.
    let count = 0;
    while (count < 20 && groundUnder(0, start + (count + 0.5) * pitch) < -2.2) count++;
    count = Math.max(8, Math.min(20, count));
    const deckEnd = start + pitch * count;
    f.box(m.pave, -half, half, -0.5, 0, -6.2, deckEnd + 14);
    const westRampD0 = deckEnd - 2;
    for (const s of signs) {
      f.box(m.limestone, s * (half - 0.6) - 0.6, s * (half - 0.6) + 0.6, 0, 2.2, front, westRampD0);
      f.box(m.shish, s * (half - 0.6) - 0.75, s * (half - 0.6) + 0.75, 2.2, 2.55, front, westRampD0);
    }
    // Grounded stepped Upper City approach ramp rising cleanly from the viaduct end onto the western ridge
    // so the rising hillside never buries the last bay of the bridge deck.
    const westRampD1 = deckEnd + 22;
    const westEndY = Math.max(0.4, groundUnder(0, westRampD1) + 0.25);
    const westSteps = 10;
    const westStepD = (westRampD1 - westRampD0) / westSteps;
    for (let i = 0; i < westSteps; i++) {
      const d0 = westRampD0 + i * westStepD;
      const d1 = d0 + westStepD + 0.08;
      const sy = ((i + 1) / westSteps) * westEndY;
      const localG = groundUnder(0, (d0 + d1) * 0.5);
      const botY = Math.min(-1.0, localG - 2.0);
      f.box(m.limestone, -half + 1.2, half - 1.2, botY, sy - 0.08, d0, d1);
      f.box(m.pave, -half + 1.2, half - 1.2, sy - 0.08, sy + 0.04, d0, d1);
      for (const s of signs) {
        const pu0 = s * (half - 0.6) - 0.6;
        const pu1 = s * (half - 0.6) + 0.6;
        f.box(m.limestone, pu0, pu1, botY, sy + 2.2, d0, d1);
        f.box(m.shish, pu0 - 0.12, pu1 + 0.12, sy + 2.2, sy + 2.55, d0 - 0.04, d1 + 0.04);
      }
    }
    // Twenty arched viaduct bays spanning straight west to the Upper City ridge.
    const arch = new THREE.ExtrudeGeometry(archedOutline(-pitch / 2, pitch / 2, -66, -0.5, [{ c: 0, r: span, spring: -14 }]), { depth: half * 2, bevelEnabled: false, curveSegments: 7 })
      .translate(0, 0, -half)
      .rotateY(Math.PI / 2);
    batch(
      w,
      m.limestone,
      applyBoxUV(arch, [m.limestone.userData.tileMeters[0] / AMAH, m.limestone.userData.tileMeters[1] / AMAH]),
      range(count).map((i) => frame.clone().multiply(mx([0, 0, start + pitch * (i + 0.5)]))),
      'kiponus-bridge',
    );
    fine(w, 'kiponus-carving', 85, (kit) => {
      const g = new Face(kit, at, yaw);
      carvedArch(g, m.shish, bay, front + 0.28, 1);
      carvedFrieze(g, m.shish, 10.2, 16.3, 18.2, front);
      for (let i = 0; i < 5; i++) for (const s of signs) {
        const ring = new THREE.ExtrudeGeometry(archRing(0, -14, span, span + 1.1), { depth: 0.3, bevelEnabled: false, curveSegments: 12 })
          .rotateY(Math.PI / 2)
          .translate(s > 0 ? half : -half - 0.3, 0, start + pitch * (i + 0.5));
        g.add(m.shish, ring);
      }
      for (let d = start; d < start + 5 * pitch; d += 5.1) for (const s of signs) g.box(m.shish, s * half - 0.35, s * half + 0.35, -1.2, -0.5, d, d + 0.8);
    });
  });
}

/** The gate of Tadi in the north. It has no lintel: two great stones lean on each other above it. Middos 2:3. */
function tadiGate(
  w: Workshop,
  { at: z, wall, body, trim, size }: GateWork,
  place?: { at: V3; yaw: number; stepDrop?: number },
): void {
  const { kit: k } = w;
  const at: V3 = place?.at ?? [0, 0, -z];
  const yaw = place?.yaw ?? NORTH;
  const f = new Face(k, at, yaw, size);
  const [back, front] = place ? [-wall - 0.4, 0.4] : [-0.4, wall + 0.4];
  const [peak, seat] = [14.8, 9.9];
  // The wall follows the two stones in a point.
  f.cut(body, polygon([[-9.5, 0], [-5.3, 0], [-5.3, 10.2], [0, peak + 0.5], [5.3, 10.2], [5.3, 0], [9.5, 0], [9.5, 13.4], [0, 22], [-9.5, 13.4]]), back, front);
  const lean = Math.atan2(peak - seat, 5.1);
  const thick = 2.7;
  for (const s of signs) {
    const [foot, rise] = [6.4, peak - 6.4 * Math.tan(lean)];
    const slab: UV[] = [[s * 0.04, peak], [s * foot, rise], [s * (foot + thick * Math.sin(lean)), rise + thick * Math.cos(lean)], [s * 0.04, peak + thick / Math.cos(lean)]];
    f.cut(trim, polygon(slab), back - 0.7, front + 0.9);
    // Plain jambs under them.
    f.box(trim, s * 5.75 - 0.75, s * 5.75 + 0.75, 0, 9.4, back - 0.3, front + 0.45);
    f.box(trim, s * 5.75 - 0.95, s * 5.75 + 0.95, 0, 0.9, back - 0.45, front + 0.65);
    // Coping on the slopes of the wall.
    const [a, b] = [Math.atan2(8.6, 9.5), Math.hypot(8.6, 9.5)];
    f.add(trim, block(b + 0.5, 0.55, front - back + 0.7).rotateZ(-s * a).translate(s * 4.85, 17.95, mid(back, front)));
  }
  if (place?.stepDrop) {
    // Full stepped ramp descending to the northern Bezetha slope.
    const sf = new Face(k, at, yaw);
    const drop = place.stepDrop;
    const steps = Math.max(10, Math.min(22, Math.round(drop * 0.85)));
    const halfW = 9.5 * size;
    sf.box(body, -halfW, halfW, -drop - 6, 0, 0, 6);
    for (let i = 0; i < steps; i++) {
      const y = -((i + 1) * drop) / steps;
      sf.box(body, -halfW, halfW, -drop - 6, y, 6 + i * 2.0, 6 + (i + 1) * 2.0 + 0.06);
      for (const s of signs) sf.box(trim, s * (halfW + 0.6) - 0.6, s * (halfW + 0.6) + 0.6, y, y + 1.8, 6 + i * 2.0, 6 + (i + 1) * 2.0 + 0.06);
    }
  } else {
    gateSteps(new Face(k, at, yaw), body, 9.5 * size, wall, 4.5, () => 1.3);
  }
  fine(w, 'tadi-stones', 60, (kit) => {
    const g = new Face(kit, at, yaw, size);
    // Drafted margins: a raised field on each of the two stones, on both sides of the gate.
    for (const s of signs) for (const d of [back - 0.82, front + 0.88] as const) {
      const [u, y] = [s * 3.75, peak - 3.75 * Math.tan(lean) + thick / 2 / Math.cos(lean) + 0.1];
      g.add(trim, block(6.6, thick - 0.9, 0.2).rotateZ(-s * lean).translate(u, y, d));
    }
  });
}

/** The city of Shushan in relief, 18 amos wide and 4 high: its wall, its gate, terraces and the palace with its columns, between palms. */
function shushanRelief(f: Face, stone: THREE.Material, y: number, d: number, out: 1 | -1, carved: boolean): void {
  const relief = (u0: number, u1: number, lo: number, hi: number, depth: number): void =>
    f.box(stone, u0, u1, y + lo, y + hi, Math.min(d, d + out * depth), Math.max(d, d + out * depth));
  if (!carved) {
    relief(-6.4, 6.4, 0, 1.15, 0.3);
    relief(-3.6, 3.6, 1.15, 2.1, 0.24);
    relief(-2.1, 2.1, 2.1, 3.5, 0.34);
    for (const u of [-6.4, -4.1, 4.1, 6.4]) relief(u - 0.6, u + 0.6, 0, 2.5, 0.42);
    return;
  }
  const battlement = (u0: number, u1: number, lo: number, depth: number): void => {
    const n = Math.max(2, Math.round((u1 - u0) / 0.5));
    for (let i = 0; i < n; i++) relief(u0 + ((i + 0.2) * (u1 - u0)) / n, u0 + ((i + 0.8) * (u1 - u0)) / n, lo, lo + 0.22, depth);
  };
  battlement(-3.5, -0.8, 1.15, 0.3);
  battlement(0.8, 3.5, 1.15, 0.3);
  for (const u of [-6.4, -4.1, 4.1, 6.4]) {
    battlement(u - 0.65, u + 0.65, 2.5, 0.44);
    relief(u - 0.7, u + 0.7, 2.32, 2.46, 0.5);
    for (const h of [0.7, 1.5]) relief(u - 0.13, u + 0.13, h, h + 0.45, 0.5);
  }
  // The palace: six columns, a stepped roof, and a gate below it.
  for (let i = 0; i < 6; i++) relief(-1.95 + i * 0.78 - 0.1, -1.95 + i * 0.78 + 0.1, 2.15, 3.2, 0.5);
  relief(-2.3, 2.3, 3.2, 3.5, 0.52);
  relief(-1.5, 1.5, 3.5, 3.72, 0.4);
  const ring = new THREE.ExtrudeGeometry(archRing(0, y + 0.6, 0.5, 0.75), { depth: 0.14, bevelEnabled: false, curveSegments: 8 });
  f.add(stone, ring.translate(0, 0, out > 0 ? d + 0.28 : d - 0.42));
  for (const s of signs) relief(s * 0.625 - 0.125, s * 0.625 + 0.125, 0, 0.6, 0.42);
  // Palms on both sides of the city, and the river before it.
  for (const u of [-8.3, -7.6, 7.6, 8.3]) {
    relief(u - 0.07, u + 0.07, 0.2, 1.9, 0.2);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      f.add(stone, new THREE.OctahedronGeometry(1).scale(0.42, 0.08, 0.09).rotateZ(a).translate(u + Math.cos(a) * 0.34, y + 1.95 + Math.sin(a) * 0.28, d + out * 0.14));
    }
  }
  for (let i = 0; i < 30; i++) relief(-8.8 + i * 0.6, -8.8 + i * 0.6 + 0.42, i % 2 ? 0.02 : 0.1, i % 2 ? 0.1 : 0.18, 0.46);
}

/** The gate of Shushan in the east, with the picture of Shushan HaBirah above it. Middos 1:3. */
function shushanGate(
  w: Workshop,
  { at: x, wall, body, trim, size, plain }: GateWork,
  place?: { at: V3; yaw: number; stepDrop?: number },
): void {
  const { kit: k, m } = w;
  const at: V3 = place?.at ?? [x, 0, 0];
  const yaw = place?.yaw ?? EAST;
  const f = new Face(k, at, yaw, size);
  const [back, front, half] = place ? [-wall - 0.4, 0.9, 10] : [-0.4, wall + 0.9, 10];
  f.cut(body, polygon([[-half, 0], [-5, 0], [-5, 10], [5, 10], [5, 0], [half, 0], [half, 17], [-half, 17]]), back, front);
  for (const s of signs) {
    if (!plain) f.pilaster(trim, s * 8.4, 0.8, 0, 11.8, front, 0.5);
    f.box(trim, s * 5.5 - 0.5, s * 5.5 + 0.5, 0, 10, front, front + 0.4);
    f.box(trim, s * 5.5 - 0.5, s * 5.5 + 0.5, 0, 10, back - 0.4, back);
  }
  const lintel = plain ? m.cedar : trim;
  f.box(lintel, -6.3, 6.3, 10, 11.5, front, front + 0.5);
  f.box(lintel, -6.3, 6.3, 10, 11.5, back - 0.5, back);
  if (!plain) f.course(trim, half, 11.8, 12.4, back, front, 0.3);
  f.course(trim, half, 16.5, 17.3, back, front, plain ? 0.2 : 0.6);
  f.course(trim, half, 17.3, 17.7, back, front, plain ? 0.35 : 0.9);
  // The picture stands on a darker field, so that it is seen from the plaza and from Har HaZeisim.
  for (const [d, out] of [[front, 1], [back, -1]] as const) {
    f.box(plain ? m.cedar : m.ashlar, -9.4, 9.4, 12.4, 16.5, Math.min(d, d + out * 0.06), Math.max(d, d + out * 0.06));
    shushanRelief(f, trim, 12.45, d + out * 0.06, out, false);
  }
  // Two master Amah standards displayed above Sha'ar Shushan on the plaza-facing (west) side (Keilim 17:9-10).
  // Exact 1:1 Torah ratios (20.5 etzbaos = 5 tefachim + 1/2 etzba; 25 etzbaos = 6 tefachim + 1 etzba) scaled 2x for display legibility on the monumental portal.
  if (!plain) {
    w.about('shushan_amah_rods', () => {
      const displayScale = 2.0;
      const rodMat = w.noPointLights(m.bronze);
      const ferruleMat = w.noPointLights(m.gold);
      const ledgeMat = w.noPointLights(m.shish);
      const backMat = w.noPointLights(m.ashlar);
      const dBase = back - 0.12;
      // Carved marble display ledge & ashlar backing plaque cleanly below the Shushan relief.
      f.box(ledgeMat, -1.65, 1.65, 11.55, 11.72, dBase - 0.42, dBase);
      f.box(backMat, -1.55, 1.55, 11.72, 12.36, dBase - 0.12, dBase);
      const specs = [
        { y: 12.14, tefachim: 6, etzbaos: 25 },   // Building cubit (6 tefachim + 1 etzba)
        { y: 11.88, tefachim: 5, etzbaos: 20.5 }, // Vessel cubit (5 tefachim + 1/2 etzba)
      ] as const;
      for (const s of specs) {
        const len = (s.etzbaos / 24) * displayScale;
        const u0 = -len / 2, u1 = len / 2;
        f.box(rodMat, u0, u1, s.y - 0.032, s.y + 0.032, dBase - 0.24, dBase - 0.16);
        // Golden end-ferrules
        f.box(ferruleMat, u0 - 0.04, u0 + 0.035, s.y - 0.044, s.y + 0.044, dBase - 0.25, dBase - 0.15);
        f.box(ferruleMat, u1 - 0.035, u1 + 0.04, s.y - 0.044, s.y + 0.044, dBase - 0.25, dBase - 0.15);
        // Etched tefach tick marks along the rod face
        const tefachW = (4 / 24) * displayScale;
        for (let t = 1; t <= s.tefachim; t++) {
          const tx = u0 + t * tefachW;
          if (tx < u1 - 0.02) {
            f.box(ferruleMat, tx - 0.012, tx + 0.012, s.y - 0.042, s.y + 0.042, dBase - 0.255, dBase - 0.235);
          }
        }
      }
    });
  }
  if (place?.stepDrop) {
    // Eastern landing outside Sha'ar Shushan, extended across u = -10..+22 so the northern Kidron
    // staircase arrives cleanly onto a full stone terrace flush with the Shushan Gate threshold.
    const sf = new Face(k, at, yaw);
    const drop = place.stepDrop;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const groundUnder = (u: number, d: number): number =>
      terrainHeightAt((at[0] + u * cosY + d * sinY) * AMAH, (at[2] - u * sinY + d * cosY) * AMAH) / AMAH;
    const landFoot = Math.min(-drop - 12, groundUnder(6, 12) - 10);
    sf.box(body, -10, 22, landFoot, 0, 0, 12);
    sf.box(trim, -10.2, 22.2, -0.3, 0.02, 0, 12.2);
    // Low stone balustrades around the outer terrace edges, leaving BOTH the northern Kidron stair mouth
    // (u = 10..22) AND the axial Parah Adumah bridgehead (u = -6.0..+6.0) cleanly open!
    sf.box(trim, -10.2, -9.2, 0.02, 1.85, 0, 12.2);
    sf.box(trim, 21.2, 22.2, 0.02, 1.85, 0, 12.2);
    sf.box(trim, -10.2, -6.0, 0.02, 1.85, 11.2, 12.2);
    sf.box(trim, 6.0, 10.5, 0.02, 1.85, 11.2, 12.2);
    // Flanking bridgehead piers marking the axial z = 0 Parah Adumah causeway opening
    for (const s of signs) sf.box(trim, s * 6.3 - 0.55, s * 6.3 + 0.55, 0.02, 2.35, 11.0, 12.4);
    // Finished Herodian bridgehead masonry coping, stepped corbels, corner quoins & string courses
    // on the east pier face (kept strictly below y = -1.05 across u = -6..+6 so the Parah Adumah viaduct
    // seats cleanly with zero z-fighting, while reading as an intentional bridgehead pier outside the event).
    sf.box(trim, -10.45, -6.15, -1.15, -0.3, 12.0, 12.65);
    sf.box(trim, 6.15, 10.2, -1.15, -0.3, 12.0, 12.65);
    sf.box(trim, -6.2, 6.2, -1.85, -1.05, 12.0, 12.58);
    for (const cu of [-5.2, -2.0, 2.0, 5.2]) {
      sf.box(trim, cu - 0.45, cu + 0.45, -2.55, -1.85, 12.0, 12.55);
      sf.box(trim, cu - 0.4, cu + 0.4, -3.2, -2.55, 12.0, 12.38);
      sf.box(trim, cu - 0.35, cu + 0.35, -3.85, -3.2, 12.0, 12.22);
    }
    sf.box(trim, -10.2, -8.4, -20.0, -1.15, 12.0, 12.42);
    sf.box(trim, 8.4, 10.0, -20.0, -1.15, 12.0, 12.42);
    sf.box(trim, -10.55, 10.2, -10.2, -9.2, 12.0, 12.55);
    sf.box(trim, -10.55, -9.95, -10.2, -9.2, 0, 12.55);
    sf.box(trim, -10.65, 10.2, -21.0, -19.8, 12.0, 12.7);
    sf.box(trim, -10.65, -9.95, -21.0, -19.8, 0, 12.7);
    // Stepped Kidron descent north of the z = 0 Parah Adumah axis (u = +10..+22 is north in East-facing Face),
    // descending all the way into the Kidron Valley slope with grounded masonry skirts so zero treads float!
    const steps = 44;
    const tread = 2.4;
    const dStart = 12;
    const dEnd = dStart + steps * tread;
    const footGroundY = groundUnder(16, dEnd);
    const fullDrop = Math.max(drop, Math.ceil(-footGroundY + 1.5));
    // Darker weathered stone bevel at the top terrace stair mouth so the threshold lip separates cleanly from the cliff.
    sf.box(m.old, 9.95, 22.05, -0.34, 0.03, 11.78, 12.26);
    for (let i = 0; i < steps; i++) {
      const d0 = dStart + i * tread;
      const d1 = d0 + tread + 0.06;
      const y = -((i + 1) * fullDrop) / steps;
      const prevY = -(i * fullDrop) / steps;
      const skirtBot = Math.min(y - 10, groundUnder(16, (d0 + d1) * 0.5) - 10);
      sf.box(body, 10, 22, skirtBot, y, d0, d1);
      // Darker weathered riser contrast recessed slightly beneath each bright nosing so all 44 treads read as cut stone.
      sf.box(m.old, 10.04, 21.96, y - 0.01, prevY - 0.05, d0 + 0.02, d0 + 0.14);
    }
    // Continuous sloped stone cheek balustrade stringers (no sawtooth step caps) following the tread pitch.
    for (const p of [10, 22]) {
      const cheekShape = new THREE.Shape([
        new THREE.Vector2(dStart, -0.4),
        new THREE.Vector2(dEnd, -fullDrop - 0.4),
        new THREE.Vector2(dEnd, -fullDrop + 1.85),
        new THREE.Vector2(dStart, 1.85),
      ]);
      const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: 1.0, bevelEnabled: false })
        .rotateY(-Math.PI / 2)
        .translate(p + 0.5, 0, 0);
      sf.add(trim, cheekGeo);
      const copingShape = new THREE.Shape([
        new THREE.Vector2(dStart - 0.12, 1.85),
        new THREE.Vector2(dEnd + 0.12, -fullDrop + 1.85),
        new THREE.Vector2(dEnd + 0.12, -fullDrop + 2.18),
        new THREE.Vector2(dStart - 0.12, 2.18),
      ]);
      const copingGeo = new THREE.ExtrudeGeometry(copingShape, { depth: 1.24, bevelEnabled: false })
        .rotateY(-Math.PI / 2)
        .translate(p + 0.62, 0, 0);
      sf.add(m.old, copingGeo);
    }
    // Level masonry landing plinth and end newel piers at the foot of the Kidron stair.
    const landEnd = dEnd + 4.5;
    const landSkirt = Math.min(-fullDrop - 10, groundUnder(16, (dEnd + landEnd) * 0.5) - 10);
    sf.box(body, 10, 22, landSkirt, -fullDrop, dEnd - 0.06, landEnd);
    for (const p of [10, 22]) {
      sf.box(trim, p - 0.5, p + 0.5, -fullDrop, -fullDrop + 1.85, dEnd, landEnd);
      sf.box(m.old, p - 0.62, p + 0.62, -fullDrop + 1.85, -fullDrop + 2.18, dEnd, landEnd + 0.12);
      sf.box(m.old, p - 0.66, p + 0.66, -fullDrop, -fullDrop + 2.38, landEnd - 1.15, landEnd + 0.18);
    }
  } else {
    gateSteps(new Face(k, at, yaw), body, 10 * size, wall, 4.5, () => 1.3);
  }
  fine(w, 'shushan-relief', 70, (kit) => {
    const g = new Face(kit, at, yaw, size);
    for (const [d, out] of [[front, 1], [back, -1]] as const) shushanRelief(g, trim, 12.45, d + out * 0.06, out, true);
  });
}

/** What stands beside the gate of Nikanor: two small doors in its wall, two chambers, and the stores of the Levi'im below. Middos 1:4, 2:6. */
const NIKANOR = {
  /** The two pishpeshin: from the middle line to each edge, and their height. */
  wicket: { a: 8.6, b: 11.6, h: 8 },
  /** Doorways under Ezras Yisrael, by the middle of each. */
  vaults: [17.5, 23.5], vaultHalf: 1.9, vaultHeight: 6,
} as const;

/** Half a round threshing floor (Middos 2:5), facing east in both Second Temple periods. */
function fifteenSteps(k: Kit, stone: THREE.Material, lip: THREE.Material, x: number, floor: number): void {
  for (let i = 1; i <= 15; i++) {
    const r = 6 + 0.5 * (15 - i);
    k.add(stone, new THREE.CylinderGeometry(r, r, 0.5 * i - 0.1, 48, 1, false, 0, Math.PI).translate(x, floor + 0.25 * i - 0.05, 0));
    k.add(lip, new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.1, 48, 1, false, 0, Math.PI).translate(x, floor + 0.5 * i - 0.05, 0));
  }
  // Thin top landing threshold apron bridging the semicircular summit cleanly into the Nikanor gate opening.
  k.slab(lip, x - 0.35, x + 0.12, floor + 7.4, floor + 7.52, -6.0, 6.0);
}

/** Recessed concave semicircular 15-step amphitheater flight curving westward into the Nikanor threshold (Middos 2:5). */
function fifteenStepsConcave(k: Kit, stone: THREE.Material, lip: THREE.Material, x: number, floor: number): void {
  const outerR = 13.5;
  const cx = x + outerR;
  const concaveSlice = (rIn: number, y0: number, height: number): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(x, -outerR);
    shape.lineTo(cx, -outerR);
    shape.lineTo(cx, -rIn);
    shape.absarc(cx, 0, rIn, -Math.PI / 2, -Math.PI * 1.5, true);
    shape.lineTo(cx, outerR);
    shape.lineTo(x, outerR);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 32 })
      .rotateX(-Math.PI / 2)
      .translate(0, y0, 0);
  };
  for (let i = 1; i <= 15; i++) {
    const rIn = 6 + 0.5 * (i - 1);
    const y0 = floor + 0.5 * (i - 1);
    k.add(stone, concaveSlice(rIn, y0, 0.4));
    k.add(lip, concaveSlice(rIn - 0.05, y0 + 0.4, 0.1));
  }
  k.slab(lip, x - 0.35, x + 0.12, floor + 7.4, floor + 7.52, -6.0, 6.0);
}

/** The wall between Ezras Nashim and Ezras Yisrael with all its openings, cut from one piece, so that no light shines through a joint. */
function nikanorWall(f: Face, mat: THREE.Material, half: number, top: number, thick: number, nashim: number, yisrael: number): void {
  const { wicket: { a, b, h }, vaults, vaultHalf, vaultHeight } = NIKANOR;
  const wall = polygon([[-half, 0], [half, 0], [half, top], [-half, top]]);
  wall.holes.push(new THREE.Path([[-5, yisrael - 0.41], [-5, yisrael + 20], [5, yisrael + 20], [5, yisrael - 0.41]].map(([u, y]) => new THREE.Vector2(u, y))));
  const doorway = (c: number, r: number, y0: number, height: number): void => {
    const hole = new THREE.Path().moveTo(c - r, y0);
    hole.lineTo(c - r, y0 + height - r);
    hole.absarc(c, y0 + height - r, r, Math.PI, 0, true);
    hole.lineTo(c + r, y0);
    wall.holes.push(hole);
  };
  for (const s of signs) {
    doorway(s * mid(a, b), (b - a) / 2, yisrael, h);
    for (const z of vaults) doorway(s * z, vaultHalf, nashim, vaultHeight);
  }
  f.cut(mat, wall, 0, thick, 8);
}

function nikanorDoors(w: Workshop, x0: number, x1: number, half: number, nashim: number, yisrael: number, top: number): void {
  const { kit: k, m } = w;
  const { wicket: { a, b, h }, vaults, vaultHalf: vh, vaultHeight } = NIKANOR;
  const thick = x1 - x0;
  // Faces towards Ezras Nashim. `u` runs to the north, so the north is on its positive side.
  const high = new Face(k, [x0, yisrael, 0], EAST);
  const low = new Face(k, [x0, nashim, 0], EAST);
  const c = mid(a, b);
  const r = (b - a) / 2;
  nikanorWall(new Face(k, [x0, 0, 0], EAST), m.limestone, half, top, thick, nashim, yisrael);
  const leviteLampGlows: THREE.BufferGeometry[] = [];
  const leviteWallMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
  leviteWallMat.name = 'levite-vault-warm-stone';
  leviteWallMat.vertexColors = true;
  leviteWallMat.emissive = new THREE.Color('#6c4422');
  leviteWallMat.emissiveIntensity = 0.36;
  leviteWallMat.defines = { ...leviteWallMat.defines, TB_NO_POINT_LIGHTS: '' };
  leviteWallMat.side = THREE.FrontSide;
  w.ownMaterial(leviteWallMat);
  for (const s of signs) {
    const u = s * c;
    for (const [d0, d1] of [[thick, thick + 0.35], [-0.35, 0]] as const) {
      for (const e of signs) high.box(m.shish, u + e * (r + 0.3) - 0.3, u + e * (r + 0.3) + 0.3, 0, h - r, d0, d1);
      high.cut(m.shish, archRing(u, h - r, r, r + 0.6), d0, d1, 8);
    }
    // The door of bronze on cedar stands in the middle of the wall, closed but for a hand.
    high.box(m.bronze, u - r, u + r, 0.02, h - r, 1.1, 1.35);
    const round = new THREE.Shape().moveTo(u - r, h - r);
    round.absarc(u, h - r, r, Math.PI, 0, true);
    high.cut(m.bronze, round.closePath(), 1.1, 1.35, 6);
    // A landing on stepped marble corbels leads from the top step of the fifteen to the small door.
    high.box(m.shish, Math.min(s * 5, s * 12.4), Math.max(s * 5, s * 12.4), -0.6, 0.02, thick, thick + 1.25);
    high.box(m.marmora, Math.min(s * 5, s * 12.4), Math.max(s * 5, s * 12.4), -0.68, -0.58, thick, thick + 1.32);
    for (const z of [8, 10, 12]) {
      const z0 = s * z - 0.28, z1 = s * z + 0.28;
      high.box(m.shish, z0, z1, -1.0, -0.6, thick, thick + 1.08);
      high.box(m.shish, z0 + 0.03, z1 - 0.03, -1.35, -1.0, thick, thick + 0.72);
      high.box(m.shish, z0 + 0.06, z1 - 0.06, -1.62, -1.35, thick, thick + 0.36);
    }
    // The stores under Ezras Yisrael open into Ezras Nashim (Middos 2:6).
    // Interior marble paving spans the full chamber depth x ∈ [16, 25], z ∈ ±[15, 26].
    w.about('sheni_levite_vaults', () => {
      low.box(m.pave, s * 20.5 - 5.5, s * 20.5 + 5.5, 0, 0.04, -9, 0);
      // Paired pinched oil-lamp sconces on bronze brackets with soot-darkened arch backing (zero PointLights).
      for (const lz of [17.5, 23.5]) {
        const lu = s * lz;
        low.box(m.dark, lu - 0.28, lu + 0.28, 3.62, 4.42, -9.0, -8.94);
        low.box(m.bronze, lu - 0.08, lu + 0.08, 3.18, 3.48, -8.98, -8.62);
        low.box(m.bronze, lu - 0.2, lu + 0.2, 3.44, 3.53, -8.9, -8.52);
        low.add(m.bronze, new THREE.CylinderGeometry(0.18, 0.11, 0.13, 10).scale(1.0, 1.0, 1.25).translate(lu, 3.58, -8.7), false);
        low.add(EMBERS, new THREE.ConeGeometry(0.055, 0.19, 8).translate(lu, 3.72, -8.62), false);
        leviteLampGlows.push(glowDisc(1.55, 0.44).rotateY(Math.PI / 2).translate(x0 - 8.66, nashim + 3.68, lu));
      }
    });
    for (const z of vaults) w.about('sheni_levite_vaults', () => {
      const v = s * z;
      for (const e of signs) low.box(m.shish, v + e * (vh + 0.35) - 0.35, v + e * (vh + 0.35) + 0.35, 0, vaultHeight - vh, thick, thick + 0.4);
      low.cut(m.shish, archRing(v, vaultHeight - vh, vh, vh + 0.7), thick, thick + 0.4, 8);
      low.box(m.pave, v - vh, v + vh, 0, 0.04, 0, thick);
      const archGeo = new THREE.ExtrudeGeometry(archRing(v, vaultHeight - vh, vh, vh + 0.45), { depth: 9, bevelEnabled: false, curveSegments: 8 });
      archGeo.translate(0, 0, -9);
      const pos = archGeo.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        const lampD = Math.min(Math.hypot(px - s * 17.5, py - 3.68, pz + 8.7), Math.hypot(px - s * 23.5, py - 3.68, pz + 8.7));
        const warm = Math.exp(-(lampD * lampD) / 36);
        const back = smoothstep(-pz, 2, 9);
        const base = 0.78 - 0.16 * back;
        cols[i * 3] = Math.min(1.22, base + warm * 0.44);
        cols[i * 3 + 1] = Math.min(1.06, base * 0.96 + warm * 0.28);
        cols[i * 3 + 2] = Math.max(0.54, base * 0.88 + warm * 0.06);
      }
      archGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      low.add(leviteWallMat, archGeo, true);
      // One leaf of cedar stands open against the side of the doorway.
      low.box(m.cedar, v + s * vh - (s > 0 ? 0.2 : 0), v + s * vh + (s > 0 ? 0 : 0.2), 0.03, vaultHeight - vh, 0.5, thick - 0.2);
    });
  }
  if (leviteLampGlows.length) {
    const mergedGlow = mergeGeometries(leviteLampGlows, false)!;
    for (const g of leviteLampGlows) g.dispose();
    const lampGlow = new THREE.Mesh(mergedGlow, GLOW);
    lampGlow.raycast = () => undefined;
    lampGlow.name = 'levite-vault-lamp-glows';
    w.solids.add(lampGlow);
  }
  // Merge static Nikanor door trim and Levite vault fittings into the main Kit to cut close-range draw calls.
  {
    const kit = w.kit;
    const [g, under] = [new Face(kit, [x0, yisrael, 0], EAST), new Face(kit, [x0, nashim, 0], EAST)];
    for (const s of signs) {
      const u = s * c;
      for (const [face, out] of [[1.35, 1], [1.1, -1]] as const) {
        const raise = (a0: number, b0: number, lo: number, hi: number, d: number): void => g.box(m.bronze, a0, b0, lo, hi, Math.min(face, face + out * d), Math.max(face, face + out * d));
        for (const y of [0.3, 2.4, 4.4, 6.3]) raise(u - r, u + r, y, y + 0.3, 0.1);
        for (const e of [-1, 0, 1]) raise(u + e * 1.32 - 0.12, u + e * 1.32 + 0.12, 0.1, h - r, 0.08);
        for (const y of [0.45, 2.55, 4.55, 6.45]) for (let i = 0; i < 6; i++) g.add(m.bronze, new THREE.SphereGeometry(0.1, 6, 4).translate(u - 1.2 + i * 0.48, y, face + out * 0.1), false);
        g.add(m.bronze, new THREE.TorusGeometry(0.24, 0.045, 6, 16).translate(u - s * 0.75, 3.6, face + out * 0.14), false);
      }
      for (const z of vaults) kit.about('sheni_levite_vaults', () => {
        const v = s * z;
        // A shelf with harps, lyres leaning below, and stacked bronze cymbals (metziltayim). Middos 2:6.
        under.box(m.cedar, v - vh, v + vh, 2.5, 2.66, -9, -7.9);
        for (const e of signs) lyre(under, m.cedar, m.gold, v + e * 0.95, 2.66, -8.45, 0.85);
        for (let ci = 0; ci < 3; ci++) {
          under.add(m.bronze, new THREE.CylinderGeometry(0.32 - ci * 0.03, 0.38 - ci * 0.03, 0.06, 14).translate(v, 2.69 + ci * 0.07, -8.45), false);
        }
        under.add(m.bronze, new THREE.SphereGeometry(0.06, 8, 5).translate(v, 2.91, -8.45), false);
        lyre(under, m.cedar, m.gold, v - s * 0.5, 0.05, -7.7, 1.15);
        under.box(m.bronze, v - s * 0.5 + 0.9 * -s, v - s * 0.5 + 0.9 * -s + 0.16, 0.05, 2.3, -7.8, -7.64);
        under.cut(m.shish, archRing(v, vaultHeight - vh, vh + 0.2, vh + 0.45), thick + 0.4, thick + 0.52, 8);
      });
    }
  }
}

/** A kinor of cedar with golden strings, `size` amos high, that stands at (u, y). */
function lyre(f: Face, wood: THREE.Material, strings: THREE.Material, u: number, y: number, d: number, size: number): void {
  f.box(wood, u - 0.36 * size, u + 0.36 * size, y, y + 0.36 * size, d - 0.12, d + 0.12);
  for (const e of signs) f.add(wood, new THREE.TorusGeometry(0.62 * size, 0.05 * size, 5, 8, 1.05).rotateZ(e > 0 ? -0.35 : Math.PI - 0.7).translate(u - e * 0.16 * size, y + 0.52 * size, d), false);
  f.add(wood, new THREE.CylinderGeometry(0.05 * size, 0.05 * size, 1.15 * size, 6).rotateZ(Math.PI / 2).translate(u, y + size * 1.05, d), false);
  for (let i = -2; i <= 2; i++) f.box(strings, u + i * 0.11 * size - 0.012, u + i * 0.11 * size + 0.012, y + 0.3 * size, y + 1.05 * size, d + 0.1, d + 0.124, false);
}

/** The 24 priestly watches (Divrei HaYamim I 24:7–18) inscribed above Pinchas's 96 garment niches (Klei HaMikdash 8:8). */
const MISHMAR_HEADERS: readonly (readonly string[])[] = [
  ['יהויריב', 'ידעיה', 'חרים', 'שעורים', 'מלכיה', 'מימין', 'הקוץ', 'אביה'],
  ['ישוע', 'שכניהו', 'אלישיב', 'יקים', 'חפה', 'ישבאב', 'בלגה', 'אמר'],
  ['חזיר', 'הפצץ', 'פתחיה', 'יחזקאל', 'יכין', 'גמול', 'דליהו', 'מעזיהו'],
];

/** Create an inscribed cedar-and-gold Mishmar header band material (safe in headless Node without DOM). */
function makeMishmarHeaderMat(w: Workshop, names: readonly string[]): THREE.Material {
  if (typeof document === 'undefined') return w.m.gold;
  const cw = 1024;
  const ch = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return w.m.gold;
  ctx.fillStyle = '#3a2414';
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, cw - 6, ch - 6);
  const cellW = cw / names.length;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 32px "Frank Ruhl Libre Variable", "David Libre", "Noto Serif Hebrew", serif';
  names.forEach((heName, idx) => {
    const cx = cw - (idx + 0.5) * cellW;
    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(cw - idx * cellW, 12);
      ctx.lineTo(cw - idx * cellW, ch - 12);
      ctx.strokeStyle = '#b98c32';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#f0cb6d';
    ctx.fillText(heName, cx, ch * 0.53, cellW - 10);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  w.ownedTextures.push(tex);
  const mat = new THREE.MeshStandardMaterial({
    name: 'pinchas-mishmar-header',
    map: tex,
    roughness: 0.62,
    metalness: 0.25,
    side: THREE.FrontSide,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return w.ownMaterial(mat);
}

/** The chamber of Pinchas, who dressed the Kohanim, and that of those who made the Chavitin. Middos 1:4; Klei HaMikdash 8:8–10. */
function nikanorChambers(w: Workshop, x0: number, x1: number, y: number): void {
  const { m } = w;
  chamber(w, x0, x1, -25, -13, y, 11, 's');
  chamber(w, x0, x1, 13, 25, y, 11, 'n');
  // Merge static Nikanor chamber interiors into the main Kit so they share existing material batches.
  {
    const kit = w.kit;
    const c = mid(x0, x1);
    // Pinchas: 96 recessed garment niches (Chalonas — 4 garment rows × 24 Mishmaros columns)
    // across the north (8 cols), west (8 cols), and east (8 cols) walls, plus a separate locked
    // cedar-and-gold chest for the Kohen Gadol's golden garments (Klei HaMikdash 8:8–10).
    w.about('pinchas_96_niches', () => {
      const rows = 4;
      const baseH = y + 0.55;
      const rowStep = 1.65;
      const cabTop = baseH + rows * rowStep;
      const nicheDepth = 0.85;
      const backZ = -24.18;
      const addBank = (
        bankIdx: number,
        spanLen: number,
        cols: number,
        toWorld: (u: number, ly: number, d: number) => V3,
        boxLocal: (mat: THREE.Material, u0: number, u1: number, lo: number, hi: number, d0: number, d1: number) => void,
        faceYaw: number,
      ): void => {
        const colW = spanLen / cols;
        // Backing & recessed dark shell + outer plinth
        boxLocal(m.cedar, 0, spanLen, y, baseH, 0, nicheDepth);
        boxLocal(m.dark, 0.04, spanLen - 0.04, baseH, cabTop, 0.02, 0.08);
        // Horizontal shelves (5 boards bounding 4 garment rows: breeches, tunic, sash, turban)
        for (let r = 0; r <= rows; r++) {
          const sy = baseH + r * rowStep;
          boxLocal(m.cedar, 0, spanLen, sy - 0.06, sy + 0.06, 0, nicheDepth);
        }
        // Vertical dividers forming `cols` Mishmar columns
        for (let col = 0; col <= cols; col++) {
          const u = col * colW;
          boxLocal(m.cedar, u - 0.045, u + 0.045, baseH, cabTop, 0, nicheDepth);
        }
        // Folded white linen garment stack tucked inside every cubby (batched into w.kit)
        for (let r = 0; r < rows; r++) {
          const lo = baseH + r * rowStep + 0.06;
          for (let col = 0; col < cols; col++) {
            const u0 = col * colW + 0.09;
            const u1 = (col + 1) * colW - 0.09;
            const bundleH = r === 2 ? 0.28 : r === 3 ? 0.44 : 0.38;
            boxLocal(m.linen, u0, u1, lo, lo + bundleH, 0.14, nicheDepth - 0.08);
            // Subtle secondary folded layer for visual depth
            if ((r + col) % 2 === 0) {
              boxLocal(m.linen, u0 + 0.04, u1 - 0.04, lo + bundleH, lo + bundleH + 0.16, 0.18, nicheDepth - 0.12);
            } else if (r === 2) {
              // Rolled sash accent ribbon band (Avnet)
              boxLocal(m.wool, u0 + 0.06, u1 - 0.06, lo + bundleH, lo + bundleH + 0.12, 0.2, nicheDepth - 0.14);
            }
          }
        }
        // Inscribed Mishmar header band directly above the 8 columns
        boxLocal(m.cedar, 0, spanLen, cabTop, cabTop + 0.72, 0, nicheDepth * 0.42);
        const headerMat = makeMishmarHeaderMat(w, MISHMAR_HEADERS[bankIdx]!);
        const midPt = toWorld(spanLen * 0.5, cabTop + 0.36, nicheDepth * 0.42 + 0.025);
        const plaqueGeo = new THREE.PlaneGeometry(spanLen - 0.08, 0.64);
        plaqueGeo.rotateY(faceYaw).translate(midPt[0], midPt[1], midPt[2]);
        kit.add(headerMat, plaqueGeo, false);
        // Gold top crown molding framing the header band
        boxLocal(m.gold, -0.04, spanLen + 0.04, cabTop + 0.72, cabTop + 0.80, 0, nicheDepth * 0.46);
      };

      // North (back) wall: 8 columns × 4 rows = 32 cubbies (facing +Z)
      const northX0 = c - 3.0;
      addBank(
        0,
        6.0,
        8,
        (u, ly, d) => [northX0 + u, ly, backZ + d],
        (mat, u0, u1, lo, hi, d0, d1) => kit.slab(mat, northX0 + u0, northX0 + u1, lo, hi, backZ + d0, backZ + d1),
        0,
      );
      // West wall: 8 columns × 4 rows = 32 cubbies (facing +X)
      const westX = x0 + 0.82;
      const sideZ0 = -22.8;
      addBank(
        1,
        7.2,
        8,
        (u, ly, d) => [westX + d, ly, sideZ0 + u],
        (mat, u0, u1, lo, hi, d0, d1) => kit.slab(mat, westX + d0, westX + d1, lo, hi, sideZ0 + u0, sideZ0 + u1),
        Math.PI / 2,
      );
      // East wall: 8 columns × 4 rows = 32 cubbies (facing -X)
      const eastX = x1 - 0.82;
      addBank(
        2,
        7.2,
        8,
        (u, ly, d) => [eastX - d, ly, sideZ0 + 7.2 - u],
        (mat, u0, u1, lo, hi, d0, d1) => kit.slab(mat, eastX - d1, eastX - d0, lo, hi, sideZ0 + 7.2 - u1, sideZ0 + 7.2 - u0),
        -Math.PI / 2,
      );

      // Separate enclosed cedar-and-gold chest for the Kohen Gadol's golden garments (Klei HaMikdash 8:9–10).
      const cx0 = c - 0.95;
      const cx1 = c + 0.95;
      const cz0 = -19.5;
      const cz1 = -18.5;
      kit.slab(m.shish, cx0 - 0.14, cx1 + 0.14, y, y + 0.22, cz0 - 0.14, cz1 + 0.14);
      kit.slab(m.cedar, cx0, cx1, y + 0.22, y + 1.38, cz0, cz1);
      // Stepped cedar-and-gold lid
      kit.slab(m.cedar, cx0 - 0.06, cx1 + 0.06, y + 1.38, y + 1.56, cz0 - 0.06, cz1 + 0.06);
      kit.slab(m.gold, cx0 - 0.08, cx1 + 0.08, y + 1.56, y + 1.64, cz0 - 0.08, cz1 + 0.08);
      // Gold corner brackets, horizontal bands, and locked clasp plate on the south face
      for (const sx of [cx0, cx1 - 0.1]) {
        kit.slab(m.gold, sx, sx + 0.1, y + 0.22, y + 1.4, cz0 - 0.02, cz0 + 0.06);
        kit.slab(m.gold, sx, sx + 0.1, y + 0.22, y + 1.4, cz1 - 0.06, cz1 + 0.02);
      }
      for (const ly of [y + 0.28, y + 1.32]) {
        kit.slab(m.gold, cx0 - 0.02, cx1 + 0.02, ly, ly + 0.08, cz0 - 0.02, cz1 + 0.02);
      }
      // Front lock escutcheon + hanging bronze ring
      kit.slab(m.gold, c - 0.18, c + 0.18, y + 1.05, y + 1.48, cz1, cz1 + 0.06);
      kit.add(m.bronze, new THREE.TorusGeometry(0.11, 0.024, 6, 12).translate(c, y + 1.16, cz1 + 0.09), false);
    });
    // Chavitin: the hearth with its flat pan, the table, and the twelve cakes of the day.
    kit.slab(m.limestone, c - 2.4, c + 2.4, y, y + 2, 22.4, 24.2);
    kit.slab(m.dark, c - 1, c + 1, y + 0.3, y + 1.3, 22.36, 22.42);
    kit.slab(EMBERS, c - 0.8, c + 0.8, y + 0.3, y + 0.42, 22.3, 22.38, false);
    kit.lathe(m.bronze, c, y + 2, 23.3, [[0.001, 0.05], [0.95, 0.05], [1.02, 0.24], [1.08, 0.24], [1, 0], [0.001, 0]], 20);
    kit.slab(m.shish, c - 2.9, c - 1.4, y + 1.7, y + 1.95, 15.6, 20.4);
    for (const z of [16, 20]) kit.slab(m.shish, c - 2.6, c - 1.7, y, y + 1.7, z - 0.25, z + 0.25);
    for (let i = 0; i < 12; i++) kit.cyl(m.bread, c - 2.5 + (i % 2) * 0.7, y + 1.95, 16.1 + Math.floor(i / 2) * 0.76, 0.29, 0.12, 10);
    kit.lathe(m.bronze, c + 2.2, y, 17, [[0.001, 0], [0.4, 0], [0.62, 0.7], [0.35, 1.3], [0.42, 1.5]], 14);
  }
}

/** A dome on a drum, with a ring of small windows below it and a stone knob on top. */
function dome(w: Workshop, x: number, y: number, z: number, r: number, drum: number, rise: number, windows: number, seg = 32): void {
  const { kit: k, m } = w;
  k.cyl(m.shish, x, y, z, r + 0.5, 0.7, seg);
  k.cyl(m.limestone, x, y + 0.7, z, r, drum - 1.4, seg);
  k.cyl(m.shish, x, y + drum - 0.7, z, r + 0.55, 0.7, seg);
  const curve: UV[] = range(9).map((i) => [Math.cos((i / 8) * (Math.PI / 2)) * (r + 0.1), Math.sin((i / 8) * (Math.PI / 2)) * rise]);
  k.lathe(m.shish, x, y + drum, z, curve, seg, true);
  k.lathe(m.shish, x, y + drum + rise - 0.1, z, [[r * 0.13, 0], [r * 0.1, r * 0.08], [r * 0.05, r * 0.1], [r * 0.085, r * 0.19], [0, r * 0.28]], 12);
  for (let i = 0; i < windows; i++) {
    const a = ((i + 0.5) / windows) * TAU;
    k.add(m.dark, block(0.9, drum - 2.6, 0.16, 0, 0, r * Math.cos(Math.PI / seg) + 0.04).rotateY(a).translate(x, y + drum / 2, z));
  }
}

/** A warm shine that is added to what is behind it: full in the middle of each disc, and nothing at its edge. */
const GLOW = new THREE.MeshBasicMaterial({ name: 'era-hearth-glow', color: '#ff8a3a', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

/** Coals that glow by themselves. */
const EMBERS = eraSurface({ name: 'era-embers', color: '#31140a', emissive: '#ff5a14', emissiveIntensity: 1.6, roughness: 1 });

function glowDisc(radius: number, strength: number): THREE.BufferGeometry {
  const disc = new THREE.RingGeometry(0, radius, 22, 4);
  const at = disc.getAttribute('position');
  const colours = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) colours.fill(strength * (1 - Math.min(1, Math.hypot(at.getX(i), at.getY(i)) / radius)) ** 2, i * 3, i * 3 + 3);
  disc.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return disc;
}

/** 4-ring Gaussian radial floor pool in XZ (amos -> metres), FrontSide (+Y normal) for additive twilight glow. */
function gaussianFloorGlow(
  cx: number,
  y: number,
  cz: number,
  rx: number,
  rz: number,
  rgb: readonly [number, number, number] = [0.42, 0.18, 0.045],
  inner = 0,
  segments = 24,
): THREE.BufferGeometry {
  const stops: readonly (readonly [number, number])[] = [
    [0, 1.0],
    [0.28, 0.84],
    [0.56, 0.34],
    [0.82, 0.08],
    [1.0, 0.0],
  ];
  const ix = Math.min(Math.max(0, inner), rx * 0.9);
  const iz = Math.min(Math.max(0, inner), rz * 0.9);
  const rings = stops.slice(1);
  const vertCount = 1 + rings.length * segments;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  positions[0] = cx * AMAH;
  positions[1] = y * AMAH;
  positions[2] = cz * AMAH;
  colors[0] = rgb[0];
  colors[1] = rgb[1];
  colors[2] = rgb[2];
  normals[1] = 1;

  for (let r = 0; r < rings.length; r++) {
    const [t, w] = rings[r]!;
    const radX = (inner > 0 ? ix + (rx - ix) * t : rx * t) * AMAH;
    const radZ = (inner > 0 ? iz + (rz - iz) * t : rz * t) * AMAH;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * TAU;
      const v = 1 + r * segments + s;
      positions[v * 3] = cx * AMAH + Math.cos(a) * radX;
      positions[v * 3 + 1] = y * AMAH;
      positions[v * 3 + 2] = cz * AMAH - Math.sin(a) * radZ;
      colors[v * 3] = rgb[0] * w;
      colors[v * 3 + 1] = rgb[1] * w;
      colors[v * 3 + 2] = rgb[2] * w;
      normals[v * 3 + 1] = 1;
    }
  }

  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, 1 + s, 1 + next);
  }
  for (let r = 0; r + 1 < rings.length; r++) {
    const baseA = 1 + r * segments;
    const baseB = 1 + (r + 1) * segments;
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments;
      indices.push(baseA + s, baseB + s, baseB + next);
      indices.push(baseA + s, baseB + next, baseA + next);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/** Shared helper for the 1-amah Azarah blood & water drainage channel (BHB 2:11–12, Middos 3:2). */
function azarahAmahChannel(
  w: Workshop,
  azX0: number,
  subX0: number,
  half: number,
  subHalf: number,
  kohanim: number,
  court: number,
  subMat: THREE.Material,
  paveMat: THREE.Material,
  addKidronOutfall: boolean,
): void {
  const { kit: k, m } = w;
  const bedY = kohanim - 0.35; // 15.65 — 0.39 amos below paving top 16.04
  const waterY = court - 0.12; // 15.92
  const ns: Sheet = [-29.6, -28.6, 19.5, 50.5]; // N-S Shitin discharge tributary (width 1.0)
  const ew: Sheet = [-51.0, 10.0, 49.5, 50.5]; // E-W Amah main channel (width 1.0)
  const holes: readonly Sheet[] = [ns, ew];

  // Solid base beneath trough (stopping below bedY - 0.03 so the marble trough bed never z-fights),
  // full-height sub-slab ONLY under the perimeter walls, and thick (0.39 amah) paving down to bedY.
  k.slab(subMat, subX0, 10, 0, bedY - 0.03, -subHalf, subHalf);
  k.slab(subMat, subX0, azX0, bedY - 0.03, kohanim, -subHalf, subHalf);
  for (const s of signs) k.slab(subMat, azX0, 10, bedY - 0.03, kohanim, s < 0 ? -subHalf : half, s < 0 ? -half : subHalf);
  pierced(k, paveMat, [azX0, 10, -half, half], bedY, court, holes);

  w.about('azarah_amah_channel', () => {
    // Marble beds and vertical trough walls.
    k.slab(m.shish, ns[0], ns[1], bedY - 0.03, bedY, ns[2], ns[3]);
    k.slab(m.shish, ew[0], ew[1], bedY - 0.03, bedY, ew[2], ew[3]);
    // N-S walls (leave south mouth open at z = 49.5..50.5).
    k.slab(m.shish, ns[0] - 0.06, ns[0], bedY, court, ns[2], ew[2]);
    k.slab(m.shish, ns[1], ns[1] + 0.06, bedY, court, ns[2], ew[2]);
    k.slab(m.shish, ns[0] - 0.06, ns[1] + 0.06, bedY, court, ns[2] - 0.06, ns[2]);
    // E-W walls (split north wall around N-S tributary at x ∈ [-29.6, -28.6]).
    k.slab(m.shish, ew[0], ns[0], bedY, court, ew[2] - 0.06, ew[2]);
    k.slab(m.shish, ns[1], ew[1], bedY, court, ew[2] - 0.06, ew[2]);
    k.slab(m.shish, ew[0], ew[1], bedY, court, ew[3], ew[3] + 0.06);
    k.slab(m.shish, ew[0] - 0.06, ew[0], bedY, court, ew[2] - 0.06, ew[3] + 0.06);
    k.slab(m.shish, ew[1], ew[1] + 0.06, bedY, court, ew[2] - 0.06, ew[3] + 0.06);

    // Low beveled marble coping kerbs (width 0.14, height 0.03 above court).
    const kerbH = court + 0.03;
    k.slab(m.shish, ns[0] - 0.14, ns[0], court, kerbH, ns[2], ew[2]);
    k.slab(m.shish, ns[1], ns[1] + 0.14, court, kerbH, ns[2], ew[2]);
    k.slab(m.shish, ew[0], ns[0] - 0.14, court, kerbH, ew[2] - 0.14, ew[2]);
    k.slab(m.shish, ns[1] + 0.14, ew[1], court, kerbH, ew[2] - 0.14, ew[2]);
    k.slab(m.shish, ew[0], ew[1], court, kerbH, ew[3], ew[3] + 0.14);

    // Arched stone culvert hoods & bronze floor grates at emergence (-29.1, 19.5), west inlet (-51, 50), and Duchan exit (10, 50).
    for (const [gx, gz, axis] of [[-29.1, 19.5, 'z'], [-51.0, 50.0, 'x'], [10.0, 50.0, 'x']] as const) {
      for (let i = -2; i <= 2; i++) {
        const off = i * 0.18;
        if (axis === 'z') k.slab(m.bronze, gx + off - 0.025, gx + off + 0.025, bedY + 0.02, court - 0.02, gz, gz + 0.65);
        else k.slab(m.bronze, gx + (gx < 0 ? 0 : -0.65), gx + (gx < 0 ? 0.65 : 0), bedY + 0.02, court - 0.02, gz + off - 0.025, gz + off + 0.025);
      }
      // Subtle low arched stone rim marking the underground culvert mouth.
      const rim = new Face(k, [gx, court, gz], axis === 'z' ? SOUTH : (gx < 0 ? EAST : WEST));
      rim.cut(m.shish, archRing(0, 0.04, 0.48, 0.68), -0.18, 0.18, 8);
    }

    // Single upward-facing FrontSide merged water ribbon with subtle crimson-to-turquoise vertex-color confluence.
    const pos: number[] = [];
    const col: number[] = [];
    const cRed = new THREE.Color('#8f4f55');
    const cMid = new THREE.Color('#6a757e');
    const cWater = new THREE.Color('#4e8f9a');
    const tmp = new THREE.Color();
    const pushQuad = (x0: number, x1: number, z0: number, z1: number, c0: THREE.Color, c1: THREE.Color): void => {
      // CCW from +Y: (x0,z0) -> (x0,z1) -> (x1,z1) and (x0,z0) -> (x1,z1) -> (x1,z0).
      pos.push(x0, waterY, z0, x0, waterY, z1, x1, waterY, z1);
      col.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
      pos.push(x0, waterY, z0, x1, waterY, z1, x1, waterY, z0);
      col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c1.r, c1.g, c1.b);
    };
    const pushNS = (z0: number, z1: number, ca: THREE.Color, cb: THREE.Color): void => {
      pos.push(ns[0], waterY, z0, ns[0], waterY, z1, ns[1], waterY, z1);
      col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cb.r, cb.g, cb.b);
      pos.push(ns[0], waterY, z0, ns[1], waterY, z1, ns[1], waterY, z0);
      col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, ca.r, ca.g, ca.b);
    };
    // N-S Shitin discharge: subtle crimson tint fading gradually south toward confluence at z = 49.5.
    const nsSegs = 6;
    for (let i = 0; i < nsSegs; i++) {
      const z0 = lerp(ns[2], ew[2], i / nsSegs);
      const z1 = lerp(ns[2], ew[2], (i + 1) / nsSegs);
      const ca = cRed.clone().lerp(cMid, i / nsSegs);
      const cb = cRed.clone().lerp(cMid, (i + 1) / nsSegs);
      pushNS(z0, z1, ca, cb);
    }
    // E-W inlet west of confluence (clear turquoise Ein Eitam water).
    pushQuad(ew[0], ns[0], ew[2], ew[3], cWater, cWater);
    // Confluence box (x ∈ [-29.6, -28.6], z ∈ [49.5, 50.5]).
    pushQuad(ns[0], ns[1], ew[2], ew[3], cMid, cMid);
    // E-W discharge east of confluence fading back to clear water east of x = -10.
    const blendEnd = -10;
    const ewSegs = 5;
    for (let i = 0; i < ewSegs; i++) {
      const x0 = lerp(ns[1], blendEnd, i / ewSegs);
      const x1 = lerp(ns[1], blendEnd, (i + 1) / ewSegs);
      const ca = tmp.copy(cMid).lerp(cWater, i / ewSegs).clone();
      const cb = tmp.copy(cMid).lerp(cWater, (i + 1) / ewSegs).clone();
      pushQuad(x0, x1, ew[2], ew[3], ca, cb);
    }
    pushQuad(blendEnd, ew[1], ew[2], ew[3], cWater, cWater);

    // Crimson-to-turquoise bed tint at waterY - 0.06 beneath the translucent animated shader water surface.
    const bedTintY = Math.max(bedY + 0.015, waterY - 0.08);
    const bedPos = new Float32Array(pos);
    for (let i = 1; i < bedPos.length; i += 3) bedPos[i] = bedTintY;
    const bedGeo = new THREE.BufferGeometry();
    bedGeo.setAttribute('position', new THREE.BufferAttribute(bedPos, 3));
    bedGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    bedGeo.computeVertexNormals();
    const bedMat = w.ownMaterial(eraSurface({
      name: 'azarah-amah-water-bed',
      vertexColors: true,
      roughness: 0.75,
      metalness: 0.04,
      side: THREE.FrontSide,
    }));
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.name = 'azarah-amah-channel-bed';
    bedMesh.receiveShadow = true;
    bedMesh.castShadow = false;
    tagSource(bedMesh, 'azarah_amah_channel');
    w.solids.add(bedMesh);

    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    waterGeo.computeVertexNormals();
    const waterMat = createPropheticWaterMaterial({
      mapping: 'world',
      scale: [4.5, 4.5],
      flow: [0.35, 0],
      ripple: 0.18,
      foam: 0.06,
      clarity: 0.56,
      deepColor: '#2a6c7a',
      shallowColor: '#76bac4',
      doubleSide: false,
      noPointLights: true,
      floorColor: '#2c3436',
    });
    w.ownMaterial(waterMat);
    w.addUpdate(waterMat);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.name = 'azarah-amah-channel-water';
    waterMesh.receiveShadow = true;
    waterMesh.castShadow = false;
    waterMesh.renderOrder = 4;
    tagSource(waterMesh, 'azarah_amah_channel');
    w.solids.add(waterMesh);

    // Optional exterior Kidron outfall culvert mouth on eastern Herodian retaining wall face near z = 50, y = -18.
    // Built as a recessed carved stone drainage grate with vertical bars (zero cross motifs), drip sill, and runoff apron.
    if (addKidronOutfall) {
      const [neX, neZ] = HERODIAN_AMOS.ne;
      const [seX, seZ] = HERODIAN_AMOS.se;
      const tEdge = (50 - neZ) / (seZ - neZ);
      if (tEdge > 0 && tEdge < 1) {
        const ex = lerp(neX, seX, tEdge);
        const ef = new Face(k, [ex, -18, 50], HERODIAN_WALLS_AMOS.eastYaw + Math.PI);
        // Recessed shadow backing niche behind the grate bars (never protruding onto the wall face).
        ef.box(m.dark, -0.92, 0.92, 0.02, 1.62, -0.58, -0.22);
        // Carved stone arch frame, flanking jamb piers, and projecting hood moulding.
        ef.cut(m.shish, archRing(0, 0.8, 0.9, 1.48), -0.35, 0.55, 10);
        for (const side of signs) {
          ef.box(m.shish, side * 1.18 - 0.28, side * 1.18 + 0.28, 0.02, 0.9, -0.35, 0.52);
        }
        // Vertical carved stone drainage grate bars over the recessed mouth (no horizontal crossbars).
        for (let bar = -2; bar <= 2; bar++) {
          const u = bar * 0.34;
          const barTop = 0.8 + Math.sqrt(Math.max(0, 0.9 * 0.9 - u * u));
          ef.box(m.shish, u - 0.075, u + 0.075, 0.02, barTop, -0.18, 0.22);
        }
        // Shallow projecting stone drip sill with stepped underside corbel and weathered runoff apron below.
        ef.box(m.shish, -1.55, 1.55, -0.28, 0.05, -0.25, 0.92);
        ef.box(m.shish, -1.32, 1.32, -0.62, -0.28, -0.15, 0.52);
        ef.box(m.old, -1.12, 1.12, -4.4, -0.62, -0.06, 0.07);
      }
    }
  });
}

/** Kipin al Gabei Kipin — staggered double-tier arches over hollow voids beneath the Bayis Sheni Azarah (Parah 3:3, Zevachim 88a, Rambam BHB 5:1). */
function kipinUndercroft(w: Workshop, x0: number, x1: number, z0: number, z1: number, topY: number): void {
  const { m } = w;
  w.about('kipin_undercroft', () => {
    const stoneMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    stoneMat.name = 'moked-tunnel-kipin-stone';
    stoneMat.vertexColors = true;
    stoneMat.emissive = new THREE.Color('#5a432b');
    stoneMat.emissiveIntensity = 0.36;
    stoneMat.defines = { ...stoneMat.defines, TB_NO_POINT_LIGHTS: '' };
    stoneMat.side = THREE.FrontSide;
    w.ownMaterial(stoneMat);
    const geos: THREE.BufferGeometry[] = [];
    const bake = (raw: THREE.BufferGeometry): THREE.BufferGeometry => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g !== raw) raw.dispose();
      const pos = g.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const shade = 0.62 + smoothstep(py, 1.5, topY) * 0.22;
        cols[i * 3] = shade * 1.06;
        cols[i * 3 + 1] = shade * 0.96;
        cols[i * 3 + 2] = shade * 0.84;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    };
    const pushSlab = (ax0: number, ax1: number, ay0: number, ay1: number, az0: number, az1: number): void => {
      if (ax1 - ax0 < 0.02 || ay1 - ay0 < 0.02 || az1 - az0 < 0.02) return;
      geos.push(bake(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, az1 - az0).translate(mid(ax0, ax1), mid(ay0, ay1), mid(az0, az1))));
    };
    const pushTier = (yLo: number, ySpring: number, yHi: number, centers: readonly number[], halfSpan: number): void => {
      pushSlab(x0, x1, yLo - 0.4, yLo, z0, z1);
      // Hollow arched vaults along Z through the entire undercroft width.
      const spandrel = new THREE.Shape().moveTo(x0, yLo);
      for (const c of centers) {
        spandrel.lineTo(c - halfSpan, yLo);
        spandrel.lineTo(c - halfSpan, ySpring);
        spandrel.absarc(c, ySpring, halfSpan, Math.PI, 0, true);
        spandrel.lineTo(c + halfSpan, yLo);
      }
      spandrel.lineTo(x1, yLo).lineTo(x1, yHi).lineTo(x0, yHi).closePath();
      geos.push(bake(new THREE.ExtrudeGeometry(spandrel, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, z0)));
      pushSlab(x0, x1, yHi - 0.45, yHi, z0, z1);
    };
    const midY = 7.9;
    // Lower tier: 5 arches; Upper tier: 4 arches shifted half a bay so every upper pier rests directly over a lower arch crown.
    pushTier(1.5, 4.3, midY, [-60, -52, -44, -36, -28], 2.7);
    pushTier(midY, 11.0, topY, [-56, -48, -40, -32], 2.7);
    const merged = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(merged, stoneMat);
    mesh.name = 'moked-tunnel-kipin-undercroft';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    tagSource(mesh, 'kipin_undercroft');
    w.solids.add(mesh);
  });
}

/** Bor HaGadol — twin barrel-vaulted subterranean stone water cistern fed by the Amas HaMayim (Middos 5:4, Yoma 31a). */
function borHaGadolCistern(w: Workshop, x0: number, x1: number, z0: number, z1: number): void {
  const { m } = w;
  w.about('bor_hagolah_cisterns', () => {
    const [floorY, waterY, springY, crownY] = [1.2, 4.8, 8.0, 11.5];
    const stoneMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    stoneMat.name = 'moked-tunnel-bor-hagadol-stone';
    stoneMat.vertexColors = true;
    stoneMat.emissive = new THREE.Color('#2a454d');
    stoneMat.emissiveIntensity = 0.36;
    stoneMat.defines = { ...stoneMat.defines, TB_NO_POINT_LIGHTS: '' };
    stoneMat.side = THREE.FrontSide;
    w.ownMaterial(stoneMat);
    const bake = (raw: THREE.BufferGeometry): THREE.BufferGeometry => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g !== raw) raw.dispose();
      const pos = g.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const aqua = py < waterY + 2.8 ? smoothstep(waterY + 2.8 - py, 0, 2.8) * 0.28 : 0;
        const base = 0.66 - smoothstep(py, springY, crownY) * 0.14;
        cols[i * 3] = Math.max(0.36, base * 0.90 - aqua * 0.16);
        cols[i * 3 + 1] = Math.min(1.08, base * 0.98 + aqua * 0.18);
        cols[i * 3 + 2] = Math.min(1.18, base * 1.04 + aqua * 0.40);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    };
    const geos: THREE.BufferGeometry[] = [];
    const pushSlab = (ax0: number, ax1: number, ay0: number, ay1: number, az0: number, az1: number): void => {
      geos.push(bake(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, az1 - az0).translate(mid(ax0, ax1), mid(ay0, ay1), mid(az0, az1))));
    };
    // Perimeter walls & floor
    pushSlab(x0 - 0.5, x1 + 0.5, floorY - 0.45, floorY, z0 - 0.5, z1 + 0.5);
    pushSlab(x0 - 0.5, x0, floorY, crownY, z0 - 0.5, z1 + 0.5);
    pushSlab(x1, x1 + 0.5, floorY, crownY, z0 - 0.5, z1 + 0.5);
    pushSlab(x0 - 0.5, x1 + 0.5, floorY, springY, z0 - 0.5, z0);
    pushSlab(x0 - 0.5, x1 + 0.5, floorY, springY, z1, z1 + 0.5);
    // Twin central stone piers carrying two parallel barrel vaults
    const midX = mid(x0, x1);
    for (const pz of [z0 + 4.4, z1 - 4.4]) pushSlab(midX - 0.75, midX + 0.75, floorY, springY, pz - 0.75, pz + 0.75);
    for (const [bx0, bx1] of [[x0, midX - 0.5], [midX + 0.5, x1]] as const) {
      const half = (bx1 - bx0) / 2;
      const rise = crownY - springY;
      const shell = new THREE.Shape().moveTo(-(half + 0.5), 0);
      shell.lineTo(-(half + 0.5), rise + 0.5);
      shell.lineTo(half + 0.5, rise + 0.5);
      shell.lineTo(half + 0.5, 0);
      shell.lineTo(half, 0);
      for (let i = 0; i <= 12; i++) {
        const ang = (i / 12) * Math.PI;
        shell.lineTo(Math.cos(ang) * half, Math.sin(ang) * rise);
      }
      shell.closePath();
      geos.push(bake(new THREE.ExtrudeGeometry(shell, { depth: z1 - z0, bevelEnabled: false, curveSegments: 12 }).translate(mid(bx0, bx1), springY, z0)));
    }
    // Arched west inlet hood depicting the Amas HaMayim aqueduct from Ein Eitam (Yoma 31a)
    geos.push(bake(new THREE.CylinderGeometry(0.65, 0.65, 3.6, 10).rotateZ(Math.PI / 2).translate(x0 - 1.6, waterY + 1.1, mid(z0, z1))));
    const merged = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(merged, stoneMat);
    mesh.name = 'moked-tunnel-bor-hagadol-stone';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    tagSource(mesh, 'bor_hagolah_cisterns');
    w.solids.add(mesh);
    // Animated subterranean turquoise water surface (FrontSide upward quad, TB_NO_POINT_LIGHTS)
    const waterMat = createPropheticWaterMaterial({
      mapping: 'world',
      scale: [6.0, 6.0],
      flow: [0.02, 0.01],
      ripple: 0.08,
      foam: 0,
      clarity: 0.78,
      deepColor: '#134e5e',
      shallowColor: '#58b7cb',
      doubleSide: false,
      noPointLights: true,
      floorColor: '#223238',
    });
    w.ownMaterial(waterMat);
    w.addUpdate(waterMat);
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.1, z1 - z0 - 0.1).rotateX(-Math.PI / 2).translate(midX, waterY, mid(z0, z1)), waterMat);
    waterMesh.name = 'moked-mikveh-bor-hagadol-water';
    waterMesh.castShadow = false;
    tagSource(waterMesh, 'bor_hagolah_cisterns');
    w.solids.add(waterMesh);
  });
}

/**
 * Eastern Wall "Straight Joint" (The Seam) & subtle masonry alignment step (~32 m north of SE corner).
 * South of the seam: smooth-margin drafted Herodian ashlar quoins. North of the seam: prouder (~0.35 amos)
 * rough-bossed pre-Herodian (Hasmonean / earlier) projecting header courses. Archaeological context only.
 */
function easternWallStraightJoint(w: Workshop): void {
  const { kit: k, m } = w;
  const { ne, se, perimeter } = HERODIAN_AMOS;
  const cx = perimeter.reduce((s, [x]) => s + x, 0) / perimeter.length;
  const cz = perimeter.reduce((s, [, z]) => s + z, 0) / perimeter.length;
  const inset = (p: Point2, d = 0.22): Point2 => {
    const dx = cx - p[0], dz = cz - p[1];
    const len = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / len) * d, p[1] + (dz / len) * d];
  };
  const slideAlong = (from: Point2, toward: Point2, dist: number): Point2 => {
    const len = pointDist(from, toward) || 1;
    return [from[0] + ((toward[0] - from[0]) / len) * dist, from[1] + ((toward[1] - from[1]) / len) * dist];
  };
  const pSE = inset(se, 0.22);
  const pNE = inset(ne, 0.22);
  const seam = slideAlong(pSE, pNE, 32 / AMAH);
  // +U runs NORTH (se -> ne), +D points EAST (outward into Kidron Valley), u = 0 is the Straight Joint.
  const f = new Face(k, [seam[0], 0, seam[1]], HERODIAN_WALLS_AMOS.eastYaw + Math.PI);

  const herodDraft = w.ownMaterial(copyProgram((m.shish as THREE.MeshStandardMaterial).clone(), m.shish as THREE.MeshStandardMaterial));
  herodDraft.name = 'eastern-wall-herodian-drafted';
  herodDraft.color = new THREE.Color('#e6d7b9');
  herodDraft.roughness = 0.78;
  herodDraft.side = THREE.FrontSide;
  herodDraft.defines = { ...herodDraft.defines, TB_NO_POINT_LIGHTS: '' };

  const herodBoss = w.ownMaterial(copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial));
  herodBoss.name = 'eastern-wall-herodian-boss';
  herodBoss.color = new THREE.Color('#d9c5a0');
  herodBoss.roughness = 0.84;
  herodBoss.side = THREE.FrontSide;
  herodBoss.defines = { ...herodBoss.defines, TB_NO_POINT_LIGHTS: '' };

  const preHerod = w.noPointLights(m.old);
  const preHerodHeader = w.ownMaterial(copyProgram((m.old as THREE.MeshStandardMaterial).clone(), m.old as THREE.MeshStandardMaterial));
  preHerodHeader.name = 'eastern-wall-preherodian-header';
  preHerodHeader.color = new THREE.Color('#a49072');
  preHerodHeader.roughness = 0.94;
  preHerodHeader.side = THREE.FrontSide;
  preHerodHeader.defines = { ...preHerodHeader.defines, TB_NO_POINT_LIGHTS: '' };

  const seamShadow = w.noPointLights(m.dark);
  const rand = seededRandom(8701);

  const yBot = -52;
  const yTop = -1.12; // Stop cleanly below the water-table cornice (-1.1..0.05)

  // Sharp recessed vertical seam fissure running uninterrupted from Kidron footing up to the water-table belt.
  f.box(seamShadow, -0.26, 0.26, yBot, yTop, 0.02, 0.24);

  // South of seam (u < 0): smooth-margin drafted Herodian extension sitting at d = 0.44 amos.
  const hCourse = 2.3;
  const hRows = Math.floor((yTop - yBot) / hCourse);
  for (let r = 0; r < hRows; r++) {
    const ry0 = yBot + r * hCourse;
    const ry1 = Math.min(yTop, ry0 + hCourse);
    const quoinLen = r % 2 === 0 ? 4.8 : 2.9;
    // Continuous flat-drafted margin strip & subtle recessed inner course beds
    f.box(herodDraft, -26, -0.22, ry0, ry1 - 0.08, 0.04, 0.34);
    // Alternating vertical ashlar quoins tightly abutting the Straight Joint (plumb vertical seam line).
    f.box(herodDraft, -quoinLen, -0.22, ry0 + 0.08, ry1 - 0.14, 0.34, 0.46);
    // Drafted stretcher panels south of the quoin column
    let u = -quoinLen - 0.18;
    let col = 0;
    while (u > -26) {
      const len = ((r + col) % 3 === 0 ? 4.6 : 6.4) + (rand() - 0.5) * 0.4;
      const u0 = Math.max(-26, u - len);
      if (u - u0 > 0.8) {
        f.box(herodBoss, u0 + 0.14, u - 0.14, ry0 + 0.24, ry1 - 0.28, 0.34, 0.44);
      }
      u = u0 - 0.16;
      col++;
    }
  }

  // North of seam (u > 0): prouder pre-Herodian (Hasmonean / earlier) wall projecting ~0.35 amos outward (d = 0.79 amos).
  const pCourse = 2.65;
  const pRows = Math.floor((yTop - yBot) / pCourse);
  for (let r = 0; r < pRows; r++) {
    const ry0 = yBot + r * pCourse;
    const ry1 = Math.min(yTop, ry0 + pCourse);
    // Main stepped alignment mass creating the crisp ~0.35 amos outward step (0.79 - 0.44 = 0.35 amos) right at u = +0.20.
    f.box(preHerod, 0.20, 28, ry0, ry1 - 0.1, 0.04, 0.79);
    // Rough-bossed alternating header & stretcher courses immediately north of the Straight Joint.
    let u = 0.28;
    let col = r % 2;
    while (u < 27.6) {
      const isHeader = col % 2 === 0;
      const blockW = isHeader ? 2.1 + rand() * 0.7 : 4.2 + rand() * 1.4;
      const u1 = Math.min(27.8, u + blockW);
      if (u1 - u > 0.7) {
        const jut = isHeader ? 0.92 + rand() * 0.20 : 0.84 + rand() * 0.08;
        f.box(
          isHeader ? preHerodHeader : preHerod,
          u + 0.1, u1 - 0.1,
          ry0 + 0.14 + rand() * 0.08,
          ry1 - 0.22 - rand() * 0.08,
          0.79, jut,
        );
      }
      u = u1 + 0.14;
      col++;
    }
  }

  // Upper parapet continuation above the water-table belt (y = 0.08..6.32) keeping clear of cornice & pilasters.
  f.box(seamShadow, -0.2, 0.2, 0.08, 6.32, 0.02, 0.14);
  f.box(herodDraft, -6.4, -0.18, 0.08, 6.32, 0.02, 0.16);
  f.box(preHerod, 0.18, 6.8, 0.08, 6.32, 0.02, 0.42);
}

/**
 * SE Herodian Subterranean Vaults ("Solomon's Stables", ~4,752 m² footprint, 12 N–S vaulted aisles,
 * 88 drafted-ashlar piers in an 11 × 8 array, ~9 m vault height). Strictly east of Triple Huldah (x >= 48 m)
 * and inside the SE retaining walls. Upper deck & barrel-vault roof shell live in w.roof() for cutaway inspection.
 */
function seHerodianVaults(w: Workshop): void {
  const { m } = w;
  const { x0, x1, z0, z1, floorY, height } = SE_VAULTS_AMOS;
  const crownY = floorY + height; // -7.29 amos (-3.50 m), cleanly below esplanade deck (-1.5)
  const springY = crownY - 4.65; // -11.94 amos -> ~14.1 amos soaring piers
  const vaultRise = crownY - springY;
  const aisles = 12;
  const pierRows = aisles - 1; // 11 interior rows
  const piersPerRow = 8; // 8 piers per row -> 88 freestanding piers
  const aislePitch = (x1 - x0) / aisles; // 11.458 amos (5.50 m)
  const bayPitchZ = (z1 - z0) / (piersPerRow + 1); // 16.667 amos (8.00 m)
  const pierHalfX = 1.7;
  const pierHalfZ = 1.9;
  const pierH = springY - floorY;

  w.about('se_herodian_vaults_stables', () => {
    const stoneMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    stoneMat.name = 'se-herodian-vaults-stone';
    stoneMat.vertexColors = true;
    stoneMat.emissive = new THREE.Color('#4c3925');
    stoneMat.emissiveIntensity = 0.36;
    stoneMat.defines = { ...stoneMat.defines, TB_NO_POINT_LIGHTS: '' };
    stoneMat.side = THREE.FrontSide;
    w.ownMaterial(stoneMat);

    const roofMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    roofMat.name = 'se-herodian-vaults-roof';
    roofMat.vertexColors = true;
    roofMat.emissive = new THREE.Color('#443322');
    roofMat.emissiveIntensity = 0.32;
    roofMat.defines = { ...roofMat.defines, TB_NO_POINT_LIGHTS: '' };
    roofMat.side = THREE.FrontSide;
    w.ownMaterial(roofMat);

    const bake = (raw: THREE.BufferGeometry): THREE.BufferGeometry => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g !== raw) raw.dispose();
      const pos = g.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const hT = smoothstep(py, floorY, crownY);
        const shade = 0.56 + hT * 0.34;
        cols[i * 3] = shade * 1.06;
        cols[i * 3 + 1] = shade * 0.96;
        cols[i * 3 + 2] = shade * 0.83;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    };

    const geos: THREE.BufferGeometry[] = [];
    const pushBox = (ax0: number, ax1: number, ay0: number, ay1: number, az0: number, az1: number): void => {
      if (ax1 - ax0 < 0.02 || ay1 - ay0 < 0.02 || az1 - az0 < 0.02) return;
      geos.push(bake(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, az1 - az0).translate(mid(ax0, ax1), mid(ay0, ay1), mid(az0, az1))));
    };

    // Massive foundation floor slab + subtle raised aisle curb strips
    pushBox(x0 - 1.8, x1 + 1.8, floorY - 1.4, floorY, z0 - 1.8, z1 + 1.8);
    // Perimeter retaining enclosure walls (floor -> crown + 0.6)
    pushBox(x0 - 1.8, x0, floorY, crownY + 0.6, z0 - 1.8, z1 + 1.8);
    pushBox(x1, x1 + 1.8, floorY, crownY + 0.6, z0 - 1.8, z1 + 1.8);
    pushBox(x0 - 1.8, x1 + 1.8, floorY, crownY + 0.6, z0 - 1.8, z0);
    pushBox(x0 - 1.8, x1 + 1.8, floorY, crownY + 0.6, z1, z1 + 1.8);

    // 11 N–S arcade rows: open hollow semicircular arches connecting the 8 piers to each other and N/S walls.
    const archThick = 2.6;
    const arcadeClearHalf = bayPitchZ * 0.5 - pierHalfZ;
    const arcadeRise = 3.8;
    const arcadeSpring = springY - arcadeRise;
    const spandrelBase = new THREE.Shape().moveTo(z0, springY + 0.9).lineTo(z0, arcadeSpring);
    for (let j = 0; j <= piersPerRow; j++) {
      const bayCenterZ = z0 + (j + 0.5) * bayPitchZ;
      const za = bayCenterZ - arcadeClearHalf;
      const zb = bayCenterZ + arcadeClearHalf;
      spandrelBase.lineTo(za, arcadeSpring);
      spandrelBase.absellipse(bayCenterZ, arcadeSpring, arcadeClearHalf, arcadeRise, Math.PI, 0, true, 0);
      spandrelBase.lineTo(zb, arcadeSpring);
    }
    spandrelBase.lineTo(z1, arcadeSpring).lineTo(z1, springY + 0.9).closePath();
    const arcadeProto = bake(
      new THREE.ExtrudeGeometry(spandrelBase, { depth: archThick, bevelEnabled: false, curveSegments: 8 })
        .rotateY(-Math.PI / 2),
    );
    for (let i = 0; i < pierRows; i++) {
      const px = x0 + (i + 1) * aislePitch;
      // Floor sleeper plinth runner beneath each colonnade row
      pushBox(px - 2.35, px + 2.35, floorY, floorY + 0.35, z0, z1);
      // North & south engaged wall-pilaster responds
      pushBox(px - pierHalfX, px + pierHalfX, floorY, springY, z0, z0 + 1.3);
      pushBox(px - pierHalfX, px + pierHalfX, floorY, springY, z1 - 1.3, z1);
      // Arcade spandrel row translated into place
      geos.push(arcadeProto.clone().translate(px + archThick * 0.5, 0, 0));
    }
    arcadeProto.dispose();

    // Transverse E–W barrel-vault ribs arching across all 12 aisles at each pier station (z = pz[j]).
    const ribClearHalf = aislePitch * 0.5 - pierHalfX;
    const ribThickZ = 1.4;
    const ribShape = new THREE.Shape();
    const ribSegs = 12;
    for (let s = 0; s <= ribSegs; s++) {
      const a = Math.PI * (1 - s / ribSegs);
      const rx = Math.cos(a) * (ribClearHalf + 0.55);
      const ry = Math.sin(a) * (vaultRise + 0.55);
      if (s === 0) ribShape.moveTo(rx, ry);
      else ribShape.lineTo(rx, ry);
    }
    for (let s = ribSegs; s >= 0; s--) {
      const a = Math.PI * (1 - s / ribSegs);
      ribShape.lineTo(Math.cos(a) * ribClearHalf, Math.sin(a) * vaultRise);
    }
    ribShape.closePath();
    const ribProto = bake(new THREE.ExtrudeGeometry(ribShape, { depth: ribThickZ, bevelEnabled: false, curveSegments: 10 }));
    for (let i = 0; i < aisles; i++) {
      const aisleMidX = x0 + (i + 0.5) * aislePitch;
      for (let j = 0; j < piersPerRow; j++) {
        const pz = z0 + (j + 1) * bayPitchZ;
        geos.push(ribProto.clone().translate(aisleMidX, springY, pz - ribThickZ * 0.5));
      }
    }
    ribProto.dispose();

    // Side wall pilaster responds along east & west retaining walls facing every pier bay.
    for (let j = 0; j < piersPerRow; j++) {
      const pz = z0 + (j + 1) * bayPitchZ;
      pushBox(x0, x0 + 1.2, floorY, springY, pz - pierHalfZ, pz + pierHalfZ);
      pushBox(x1 - 1.2, x1, floorY, springY, pz - pierHalfZ, pz + pierHalfZ);
    }

    const mergedMasonry = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    const masonryMesh = new THREE.Mesh(mergedMasonry, stoneMat);
    masonryMesh.name = 'se-herodian-vaults-masonry';
    masonryMesh.castShadow = false;
    masonryMesh.receiveShadow = false;
    tagSource(masonryMesh, 'se_herodian_vaults_stables');
    w.solids.add(masonryMesh);

    // Single InstancedMesh draw call for all 88 drafted-ashlar piers (11 × 8): plinth + 4 drafted courses + stepped capital.
    const pierParts: THREE.BufferGeometry[] = [];
    const addPierBox = (wX: number, h: number, wZ: number, y0: number): void => {
      pierParts.push(new THREE.BoxGeometry(wX, h, wZ).translate(0, y0 + h * 0.5, 0));
    };
    addPierBox(pierHalfX * 2 + 0.8, 1.35, pierHalfZ * 2 + 0.8, 0); // Stepped plinth base
    addPierBox(pierHalfX * 2 + 0.4, 0.55, pierHalfZ * 2 + 0.4, 1.35);
    const shaftY0 = 1.9;
    const shaftTop = pierH - 1.45;
    const courses = 4;
    const ch = (shaftTop - shaftY0) / courses;
    for (let c = 0; c < courses; c++) {
      const insetC = c % 2 === 0 ? 0 : 0.14;
      addPierBox(pierHalfX * 2 - insetC, ch - 0.14, pierHalfZ * 2 - insetC, shaftY0 + c * ch);
    }
    addPierBox(pierHalfX * 2 + 0.35, 0.55, pierHalfZ * 2 + 0.35, shaftTop); // Springer impost moulding
    addPierBox(pierHalfX * 2 + 0.85, 0.9, pierHalfZ * 2 + 0.85, shaftTop + 0.55); // Flared impost cap
    const pierBaked = pierParts.map((part) => {
      const g = part.index ? part.toNonIndexed() : part;
      if (g !== part) part.dispose();
      const pos = g.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const shade = 0.62 + smoothstep(py, 0, pierH) * 0.30;
        cols[i * 3] = shade * 1.07;
        cols[i * 3 + 1] = shade * 0.96;
        cols[i * 3 + 2] = shade * 0.82;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    });
    const pierProto = mergeGeometries(pierBaked, false)!;
    for (const g of pierBaked) g.dispose();
    const pierInstanced = new THREE.InstancedMesh(pierProto, stoneMat, pierRows * piersPerRow);
    pierInstanced.name = 'se-herodian-vaults-piers';
    pierInstanced.castShadow = false;
    pierInstanced.receiveShadow = false;
    const dummy = new THREE.Matrix4();
    let idx = 0;
    for (let i = 0; i < pierRows; i++) {
      const px = x0 + (i + 1) * aislePitch;
      for (let j = 0; j < piersPerRow; j++) {
        const pz = z0 + (j + 1) * bayPitchZ;
        dummy.makeTranslation(px, floorY, pz);
        pierInstanced.setMatrixAt(idx++, dummy);
      }
    }
    pierInstanced.instanceMatrix.needsUpdate = true;
    pierInstanced.computeBoundingSphere();
    tagSource(pierInstanced, 'se_herodian_vaults_stables');
    w.solids.add(pierInstanced);

    // Solid upper barrel-vault ceiling shell placed in w.roof() so Sanctuary Cutaway lifts it cleanly off all 12 aisles!
    const roofShells: THREE.BufferGeometry[] = [];
    for (let i = 0; i < aisles; i++) {
      const half = aislePitch * 0.5;
      const shell = new THREE.Shape().moveTo(-half, 0);
      shell.lineTo(-half, vaultRise + 0.95);
      shell.lineTo(half, vaultRise + 0.95);
      shell.lineTo(half, 0);
      for (let s = 0; s <= 12; s++) {
        const a = (s / 12) * Math.PI;
        shell.lineTo(Math.cos(a) * ribClearHalf, Math.sin(a) * vaultRise);
      }
      shell.closePath();
      const raw = new THREE.ExtrudeGeometry(shell, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 })
        .translate(x0 + (i + 0.5) * aislePitch, springY, z0);
      roofShells.push(bake(raw));
    }
    const mergedRoof = mergeGeometries(roofShells, false)!;
    for (const g of roofShells) g.dispose();
    w.roof((rk) => {
      rk.about('se_herodian_vaults_stables', () => {
        rk.add(roofMat, mergedRoof);
      });
    });
  });
}

/**
 * Subterranean Cistern No. 8 ("The Great Sea" / Bahr el-Kabir, ~10,000–12,000 m³ rock-cut cavern).
 * Strictly between Double Huldah (xWorld <= -38 m) and Triple Huldah (xWorld >= 14 m).
 * Features sculpted rough-hewn bedrock walls, 6 flared native-rock support piers, descending rock-cut
 * inspection steps, calm subterranean water, and western/eastern plastered aqueduct conduit stubs.
 */
function cistern8GreatSea(w: Workshop): void {
  const { m } = w;
  const { x0, x1, z0, z1, floorY, ceilingY } = CISTERN_8_AMOS;
  const midX = mid(x0, x1);
  const midZ = mid(z0, z1);
  const height = ceilingY - floorY; // 20.83 amos (10.0 m)
  const waterY = floorY + 7.2; // ~3.46 m deep calm karst reservoir

  w.about('cistern_8_great_sea', () => {
    const rockMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    rockMat.name = 'cistern-8-great-sea-rock';
    rockMat.vertexColors = true;
    rockMat.emissive = new THREE.Color('#233f4a');
    rockMat.emissiveIntensity = 0.36;
    rockMat.defines = { ...rockMat.defines, TB_NO_POINT_LIGHTS: '' };
    rockMat.side = THREE.FrontSide;
    w.ownMaterial(rockMat);

    const roofMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    roofMat.name = 'cistern-8-great-sea-roof';
    roofMat.vertexColors = true;
    roofMat.emissive = new THREE.Color('#203842');
    roofMat.emissiveIntensity = 0.32;
    roofMat.defines = { ...roofMat.defines, TB_NO_POINT_LIGHTS: '' };
    roofMat.side = THREE.FrontSide;
    w.ownMaterial(roofMat);

    const bakeRock = (raw: THREE.BufferGeometry, tint = 1): THREE.BufferGeometry => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g !== raw) raw.dispose();
      const pos = g.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        const aqua = py < waterY + 3.6 ? smoothstep(waterY + 3.6 - py, 0, 3.6) * 0.30 : 0;
        const vein = 0.92 + 0.08 * Math.sin(px * 0.19 + pz * 0.17 + py * 0.33);
        const base = (0.58 + smoothstep(py, floorY, ceilingY) * 0.16) * vein * tint;
        cols[i * 3] = Math.max(0.32, base * 0.88 - aqua * 0.18);
        cols[i * 3 + 1] = Math.min(1.08, base * 0.97 + aqua * 0.20);
        cols[i * 3 + 2] = Math.min(1.20, base * 1.05 + aqua * 0.42);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    };

    const geos: THREE.BufferGeometry[] = [];
    const pushBox = (ax0: number, ax1: number, ay0: number, ay1: number, az0: number, az1: number, tint = 1): void => {
      if (ax1 - ax0 < 0.02 || ay1 - ay0 < 0.02 || az1 - az0 < 0.02) return;
      geos.push(bakeRock(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, az1 - az0).translate(mid(ax0, ax1), mid(ay0, ay1), mid(az0, az1)), tint));
    };

    const rand = seededRandom(8808);
    // Cavern bedrock floor & outer enclosing perimeter shell
    pushBox(x0 - 2.2, x1 + 2.2, floorY - 1.6, floorY, z0 - 2.2, z1 + 2.2, 0.82);
    pushBox(x0 - 2.2, x0, floorY, ceilingY + 0.6, z0 - 2.2, z1 + 2.2);
    pushBox(x1, x1 + 2.2, floorY, ceilingY + 0.6, z0 - 2.2, z1 + 2.2);
    pushBox(x0 - 2.2, x1 + 2.2, floorY, ceilingY + 0.6, z0 - 2.2, z0);
    pushBox(x0 - 2.2, x1 + 2.2, floorY, ceilingY + 0.6, z1, z1 + 2.2);

    // Sculpted rough-hewn limestone buttresses & vaulted crown shoulders along all 4 cavern walls.
    for (let s = 0; s < 8; s++) {
      const zA = lerp(z0 + 1.0, z1 - 1.0, s / 8);
      const zB = lerp(z0 + 1.0, z1 - 1.0, (s + 1) / 8);
      const dW = 1.2 + rand() * 1.9;
      const dE = 1.2 + rand() * 1.9;
      pushBox(x0, x0 + dW, floorY, ceilingY - 3.0 + rand() * 1.8, zA, zB - 0.15, 0.9 + rand() * 0.16);
      pushBox(x0, x0 + dW + 2.1, ceilingY - 3.6, ceilingY + 0.4, zA, zB - 0.1, 0.95);
      pushBox(x1 - dE, x1, floorY, ceilingY - 3.0 + rand() * 1.8, zA, zB - 0.15, 0.9 + rand() * 0.16);
      pushBox(x1 - dE - 2.1, x1, ceilingY - 3.6, ceilingY + 0.4, zA, zB - 0.1, 0.95);
    }
    for (let s = 0; s < 8; s++) {
      const xA = lerp(x0 + 1.0, x1 - 1.0, s / 8);
      const xB = lerp(x0 + 1.0, x1 - 1.0, (s + 1) / 8);
      const dN = 1.2 + rand() * 1.8;
      const dS = 1.2 + rand() * 1.8;
      pushBox(xA, xB - 0.15, floorY, ceilingY - 3.0 + rand() * 1.8, z0, z0 + dN, 0.9 + rand() * 0.16);
      pushBox(xA, xB - 0.1, ceilingY - 3.6, ceilingY + 0.4, z0, z0 + dN + 2.1, 0.95);
      pushBox(xA, xB - 0.15, floorY, ceilingY - 3.0 + rand() * 1.8, z1 - dS, z1, 0.9 + rand() * 0.16);
      pushBox(xA, xB - 0.1, ceilingY - 3.6, ceilingY + 0.4, z1 - dS - 2.1, z1, 0.95);
    }

    // 6 irregular faceted native-rock support piers with flared bedrock plinths & corbelled capitals.
    const buildRockPier = (px: number, pz: number, rBase: number, seed: number): void => {
      const cyl = new THREE.CylinderGeometry(rBase * 0.94, rBase * 1.12, height, 11, 8, false);
      const pos = cyl.getAttribute('position');
      const p1 = (seed * 1.7) % (Math.PI * 2);
      const p2 = (seed * 2.9) % (Math.PI * 2);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const rr = Math.hypot(vx, vz);
        if (rr < 0.001) continue;
        const ang = Math.atan2(vz, vx);
        const t = (vy + height * 0.5) / height; // 0 = floor, 1 = ceiling
        let flare = 1.0;
        if (t < 0.24) flare += 0.52 * ((1 - t / 0.24) ** 2);
        else if (t > 0.72) flare += 0.66 * (((t - 0.72) / 0.28) ** 2);
        const facet = 1 + 0.12 * Math.sin(ang * 3 + p1 + t * 2.4) + 0.07 * Math.cos(ang * 5 + p2 - t * 3.1);
        const scale = flare * facet;
        pos.setXYZ(i, vx * scale, vy, vz * scale);
      }
      cyl.computeVertexNormals();
      cyl.translate(px, floorY + height * 0.5, pz);
      geos.push(bakeRock(cyl, 1.04));
    };
    const pierLayout: readonly (readonly [number, number, number])[] = [
      [x0 + 18, z0 + 23, 3.3], [midX - 0.5, z0 + 22, 3.6], [x1 - 18, z0 + 24, 3.2],
      [x0 + 19, z1 - 22, 3.4], [midX + 1.0, z1 - 23, 3.5], [x1 - 19, z1 - 21, 3.2],
    ];
    pierLayout.forEach(([px, pz, r], idx) => buildRockPier(px, pz, r, idx + 11));

    // Rock-cut inspection stairs descending along the north wall down to a damp stone landing just above waterY.
    const steps = 16;
    const stairStartX = x0 + 8;
    const stairEndX = x1 - 20;
    const stairTopY = ceilingY - 3.0;
    const stairBotY = waterY + 0.45;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const sx0 = lerp(stairStartX, stairEndX, t0);
      const sx1 = lerp(stairStartX, stairEndX, t1) + 0.08;
      const sy = lerp(stairTopY, stairBotY, t0);
      pushBox(sx0, sx1, floorY, sy, z0 + 2.0, z0 + 6.4, 1.06);
      pushBox(sx0, sx1, sy, sy + 0.55, z0 + 6.0, z0 + 6.55, 0.96); // low stone edge curb
    }
    pushBox(stairEndX - 0.1, stairEndX + 7.5, floorY, stairBotY, z0 + 2.0, z0 + 7.2, 1.08);

    // Plastered aqueduct inflow & outflow conduit stubs (strictly clear of Double <= -38 m & Triple >= 14 m Huldah!).
    const addConduit = (fromX: number, toX: number, cz: number, cy: number): void => {
      const len = Math.abs(toX - fromX);
      const cx = mid(fromX, toX);
      const outerR = 2.05;
      const innerR = 1.35;
      const ring = new THREE.Shape().absarc(0, 0, outerR, 0, Math.PI * 2, false);
      ring.holes.push(new THREE.Path().absarc(0, 0, innerR, 0, Math.PI * 2, true));
      geos.push(bakeRock(
        new THREE.ExtrudeGeometry(ring, { depth: len, bevelEnabled: false, curveSegments: 12 })
          .rotateY(Math.PI / 2)
          .translate(cx - len * 0.5, cy, cz),
        1.14,
      ));
      // Stone cradle shelf under the conduit
      pushBox(Math.min(fromX, toX), Math.max(fromX, toX), cy - outerR - 0.8, cy - outerR + 0.25, cz - 2.3, cz + 2.3, 1.02);
    };
    // West inflow stub from Ein Eitam Lower Aqueduct (ends at xAmos = -64.3 -> -30.9 m, +7.1 m clear of Double Huldah)
    addConduit(x0 - 6.0, x0 + 2.0, midZ - 10, waterY + 2.4);
    // East outflow/link stub toward Bor HaGolah / Temple cisterns (ends at xAmos = 18.0 -> 8.6 m, +5.4 m clear of Triple Huldah)
    addConduit(x1 - 2.0, x1 + 5.5, midZ - 14, waterY + 2.0);

    // Rock-cut overhead draw-well shaft collar stub (north side)
    const collar = new THREE.Shape().absarc(0, 0, 2.8, 0, Math.PI * 2, false);
    collar.holes.push(new THREE.Path().absarc(0, 0, 1.85, 0, Math.PI * 2, true));
    geos.push(bakeRock(
      new THREE.ExtrudeGeometry(collar, { depth: 2.2, bevelEnabled: false, curveSegments: 12 })
        .rotateX(-Math.PI / 2)
        .translate(midX, ceilingY - 1.4, z0 + 13),
      1.08,
    ));

    const mergedRock = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    const rockMesh = new THREE.Mesh(mergedRock, rockMat);
    rockMesh.name = 'cistern-8-great-sea-rock';
    rockMesh.castShadow = false;
    rockMesh.receiveShadow = false;
    tagSource(rockMesh, 'cistern_8_great_sea');
    w.solids.add(rockMesh);

    // Deep calm subterranean water surface (FrontSide upward plane, TB_NO_POINT_LIGHTS)
    const waterMat = createPropheticWaterMaterial({
      mapping: 'world',
      scale: [8.0, 8.0],
      flow: [0.008, 0.004],
      ripple: 0.05,
      foam: 0,
      clarity: 0.72,
      deepColor: '#0c3b4a',
      shallowColor: '#48a4b8',
      doubleSide: false,
      noPointLights: true,
      floorColor: '#1b2c33',
    });
    w.ownMaterial(waterMat);
    w.addUpdate(waterMat);
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0 - 0.6, z1 - z0 - 0.6).rotateX(-Math.PI / 2).translate(midX, waterY, midZ),
      waterMat,
    );
    waterMesh.name = 'cistern-8-great-sea-water';
    waterMesh.castShadow = false;
    tagSource(waterMesh, 'cistern_8_great_sea');
    w.solids.add(waterMesh);

    // Flat limestone cavern ceiling slab in w.roof() so Sanctuary Cutaway lifts it cleanly to reveal the full cavern & piers.
    const roofSlab = bakeRock(
      new THREE.BoxGeometry(x1 - x0 + 3.2, 1.6, z1 - z0 + 3.2).translate(midX, ceilingY + 0.8, midZ),
      0.86,
    );
    w.roof((rk) => {
      rk.about('cistern_8_great_sea', () => {
        rk.add(roofMat, roofSlab);
      });
    });
  });
}

/** Where Beis HaMoked stands: half within the Azarah and half outside, at the westernmost of the northern gates. */
const MOKED = { x: -80, x0: -92, x1: -68, outer: 79.4, inner: 57 } as const;

/** Build the navigable 3-flight Mesibah and underground Beis HaTevilah chamber beneath Beis HaMoked (Middos 1:9, Tamid 1:1). */
function mokedUndergroundPassage(w: Workshop, floor: number): void {
  const { kit: k, m } = w;
  w.about('moked_mikveh_tunnel', () => {
    const stepMat = m.shish;
    const lampMat = EMBERS;
    const [tadiX, tadiZ] = HERODIAN_AMOS.tadi;
    const lampPos: [number, number, number][] = [
      [-90.8, -5.2, -79], [-87.6, -5.2, -79],
      [-90.8, -5.2, -83.5], [-87.6, -5.2, -83.5],
      [-90.8, -5.2, -88], [-87.6, -5.2, -88],
      [-90.8, -5.2, -92.5], [-87.6, -5.2, -92.5],
      [-107.7, -5.3, -99.0], [-96.3, -5.3, -94.0],
      [-102.2, -5.0, -105.72], [-104.5, -5.2, -107.8],
      // Tadi northern exit tunnel lamp positions for even baked warm limestone glow.
      [-89.2, -5.2, -120], [-89.2, -5.2, -152], [-89.2, -5.2, -184], [-89.2, -5.2, -216],
      [-60, -5.2, -247.8], [-28, -5.2, -247.8], [tadiX, -5.2, -280], [tadiX, -5.2, -340],
      [tadiX, -5.2, -400], [tadiX, -5.2, -456],
    ];
    const bakeMoked = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      const pos = geo.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        let warm = 0;
        for (const [lx, ly, lz] of lampPos) {
          const d2 = (px - lx) ** 2 + (py - ly) ** 2 + (pz - lz) ** 2;
          warm = Math.max(warm, Math.exp(-d2 / 26));
        }
        const hearthD2 = (px + 98.5) ** 2 + (py + 8.0) ** 2 + (pz + 103.2) ** 2;
        const hearth = Math.exp(-hearthD2 / 30);
        const mikvehDist = Math.hypot(px + 104.0, pz + 99.0);
        const aqua = py < -6.2 ? Math.exp(-(Math.max(0, mikvehDist - 2.6) ** 2) / 9) * smoothstep(-py, 6.2, 8.6) : 0;
        const crownCool = smoothstep(py, -5.0, -2.1) * 0.14;
        const base = 0.72 - crownCool;
        cols[i * 3] = Math.min(1.28, base + warm * 0.48 + hearth * 0.52 - aqua * 0.14);
        cols[i * 3 + 1] = Math.min(1.10, base * 0.96 + warm * 0.31 + hearth * 0.28 + aqua * 0.18);
        cols[i * 3 + 2] = Math.min(1.08, Math.max(0.46, base * 0.90 + warm * 0.08 + hearth * 0.04 + aqua * 0.32));
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return geo;
    };
    const wallMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    wallMat.name = 'moked-tunnel-warm-stone';
    wallMat.vertexColors = true;
    wallMat.emissive = new THREE.Color('#784b26');
    wallMat.emissiveIntensity = 0.42;
    wallMat.defines = { ...wallMat.defines, TB_NO_POINT_LIGHTS: '' };
    wallMat.side = THREE.FrontSide;
    w.ownMaterial(wallMat);
    const warmSlab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1));
      k.add(wallMat, bakeMoked(g), true);
    };
    const warmVault = (axis: 'z' | 'x', u0: number, u1: number, c0: number, c1: number, springY: number, crownY: number, seg = 16): void => {
      const half = (c1 - c0) / 2;
      const center = (c0 + c1) / 2;
      const rise = crownY - springY;
      const thick = 0.5;
      const outer = new THREE.Shape();
      outer.moveTo(-(half + thick), 0);
      outer.lineTo(-(half + thick), rise + thick);
      outer.lineTo(half + thick, rise + thick);
      outer.lineTo(half + thick, 0);
      outer.lineTo(half, 0);
      for (let i = 0; i <= seg; i++) {
        const ang = (i / seg) * Math.PI;
        outer.lineTo(Math.cos(ang) * half, Math.sin(ang) * rise);
      }
      outer.closePath();
      const geo = new THREE.ExtrudeGeometry(outer, { depth: u1 - u0, bevelEnabled: false, curveSegments: seg });
      if (axis === 'z') geo.translate(center, springY, u0);
      else {
        geo.rotateY(Math.PI / 2);
        geo.translate(u0, springY, center);
      }
      k.add(wallMat, bakeMoked(geo), true);
    };
    const lampGlows: THREE.BufferGeometry[] = [];
    const addLamp = (lx: number, ly: number, lz: number, yaw = 0): void => {
      // Bronze wall bracket + shallow pinched oil bowl + upright glowing wick + soot halo (zero PointLights).
      const ox = Math.sin(yaw) * 0.14;
      const oz = Math.cos(yaw) * 0.14;
      k.slab(m.dark, lx - ox * 1.15 - Math.abs(oz) * 0.24 - 0.04, lx - ox * 1.15 + Math.abs(oz) * 0.24 + 0.04,
        ly + 0.18, ly + 0.92, lz - oz * 1.15 - Math.abs(ox) * 0.24 - 0.04, lz - oz * 1.15 + Math.abs(ox) * 0.24 + 0.04);
      k.slab(m.bronze, lx - 0.09, lx + 0.09, ly - 0.28, ly, lz - 0.09, lz + 0.09);
      k.slab(m.bronze, lx - 0.2, lx + 0.2, ly - 0.04, ly + 0.05, lz - 0.2, lz + 0.2);
      k.add(m.bronze, new THREE.CylinderGeometry(0.18, 0.11, 0.12, 10).scale(1, 1, 1.28).rotateY(yaw).translate(lx + ox * 0.45, ly + 0.09, lz + oz * 0.45), false);
      k.add(lampMat, new THREE.ConeGeometry(0.052, 0.19, 8).translate(lx + ox * 0.95, ly + 0.22, lz + oz * 0.95), false);
      lampGlows.push(glowDisc(2.25, 0.5).rotateY(yaw).translate(lx, ly + 0.14, lz));
    };

    // Flight 1 (S -> N): x ∈ [-88.8, -86.2], z ∈ [-76.7, -71.75], y: 16.05 -> 12.45 (9 treads, 0.55 x 0.40).
    // Inset tread X faces by 0.04 amos from the shaft walls and cap tread depth at 0.40 so zero coplanar faces z-fight.
    const deckUnder = floor - 0.82;
    for (let i = 0; i < 9; i++) {
      const z1 = -71.75 - i * 0.55;
      const z0 = z1 - 0.55;
      const yTop = floor + 0.05 - (i + 1) * 0.4;
      k.slab(stepMat, -88.76, -86.24, yTop - 0.40, yTop, z0, z1);
    }
    // Shaft walls framing Flight 1 strictly below the Moked deck (y <= deckUnder) and offset from cutout reveals.
    warmSlab(-89.24, -88.84, 11.8, deckUnder, -76.76, -71.75);
    warmSlab(-86.16, -85.76, 11.8, deckUnder, -76.76, -71.75);
    warmSlab(-88.84, -86.16, 11.8, deckUnder, -71.71, -71.31);

    // Landing 1: x ∈ [-88.8, -86.2], z ∈ [-79.0, -76.7], floor 12.45; keep ceiling & backing strictly below Moked deck (15.18) and north of the -76.95 marble curb!
    k.slab(stepMat, -88.76, -86.24, 11.9, 12.45, -78.96, -76.71);
    warmSlab(-89.2, -86.2, 14.8, deckUnder, -79.0, -76.98);
    warmSlab(-89.24, -88.84, 11.9, deckUnder, -79.2, -76.78);
    warmSlab(-88.84, -70.0, 11.9, deckUnder, -79.44, -79.04); // north perimeter backing

    // Flight 2 (W -> E): x ∈ [-86.2, -73.0], z ∈ [-79.0, -76.4], y: 12.45 -> 2.85 (24 treads, 0.55 x 0.40).
    for (let i = 0; i < 24; i++) {
      const x0 = -86.2 + i * 0.55;
      const x1 = x0 + 0.55;
      const yTop = 12.45 - (i + 1) * 0.4;
      k.slab(stepMat, x0, x1, yTop - 0.40, yTop, -78.96, -76.44);
      const ceilLo = Math.min(deckUnder - 0.42, 15.2 - (i / 24) * 6.4);
      warmSlab(x0, x1, ceilLo, Math.min(ceilLo + 0.4, deckUnder), -78.94, -76.46);
    }
    warmSlab(-86.2, -73.0, 2.2, deckUnder, -76.42, -76.22); // south wall separating Flight 2 from Flight 3 (open east of -73.0 for Landing 2!)

    // Landing 2: x ∈ [-73.0, -70.4], z ∈ [-79.0, -73.6] (full turn to Flight 3), floor 2.85, ceiling 9.0.
    k.slab(stepMat, -72.98, -70.44, 2.2, 2.85, -78.96, -73.64);
    warmSlab(-70.4, -70.0, -9.0, 9.6, -79.2, -73.4);
    warmSlab(-72.96, -70.44, 8.8, 9.35, -78.96, -73.64);

    // Flight 3 (E -> W): x ∈ [-88.4, -73.0], z ∈ [-76.2, -73.6], y: 2.85 -> -8.55 (28 treads, 0.55 x 0.407).
    for (let i = 0; i < 28; i++) {
      const x1 = -73.0 - i * 0.55;
      const x0 = x1 - 0.55;
      const yTop = 2.85 - (i + 1) * (11.4 / 28);
      k.slab(stepMat, x0, x1, yTop - 0.41, yTop, -76.16, -73.64);
      const ceilLo = 8.95 - (i / 28) * 11.15;
      warmSlab(x0, x1, ceilLo, ceilLo + 0.42, -76.14, -73.66);
    }
    warmSlab(-91.2, -70.4, -9.2, 9.0, -73.62, -73.22); // south backing wall for Flight 3

    // Landing 3: x ∈ [-91.0, -88.4], z ∈ [-76.2, -73.6], floor -8.55, ceiling -2.2.
    k.slab(stepMat, -90.96, -88.42, -9.15, -8.55, -76.16, -73.64);
    warmSlab(-91.5, -91.02, -9.15, -2.0, -76.5, -73.4);
    warmSlab(-90.98, -87.42, -2.4, -1.85, -76.48, -73.66);

    // Winding Mesibah Corridor N: x ∈ [-91.0, -87.4], z ∈ [-96.0, -76.2], floor -8.55, crown -2.2 (strictly below -2.0 esplanade).
    k.slab(stepMat, -91.0, -87.4, -9.15, -8.55, -96.0, -76.2);
    warmSlab(-91.5, -91.0, -9.15, -4.0, -96.0, -76.2);
    warmSlab(-87.4, -86.9, -9.15, -4.0, -99.6, -76.2);
    warmVault('z', -96.0, -76.2, -91.0, -87.4, -4.2, -2.2, 14);
    // 4 pairs of bronze wall oil-lamps ("ve-haneiros dolkim mi-kan u-mi-kan").
    for (const lz of [-79, -83.5, -88, -92.5]) {
      addLamp(-90.8, -5.2, lz, Math.PI / 2);
      addLamp(-87.6, -5.2, lz, -Math.PI / 2);
    }

    // Winding Mesibah L-Turn W: x ∈ [-98.0, -87.4], z ∈ [-99.6, -96.0], floor -8.55, crown -2.2.
    // Leave x ∈ [-91.0, -87.4] open northward to connect directly into the northern Sha'ar Tadi exit tunnel!
    k.slab(stepMat, -98.0, -87.4, -9.15, -8.55, -99.6, -96.0);
    warmSlab(-96.0, -91.0, -9.15, -4.0, -100.1, -99.6);
    warmSlab(-87.4, -86.9, -9.15, -4.0, -100.1, -99.6);
    warmSlab(-96.0, -91.0, -9.15, -4.0, -96.0, -95.5);
    warmVault('x', -96.0, -87.4, -99.6, -96.0, -4.2, -2.2, 14);
    // Flat corner vault cap over the N/W bend junction so zero gap appears overhead.
    warmSlab(-91.2, -87.2, -2.4, -1.9, -99.8, -95.8);

    // Northern Sha'ar Tadi subterranean exit tunnel extending from the Mesibah bend northward under the esplanade (Middos 1:9, 2:3).
    w.about('moked_tadi_tunnel', () => {
      const bendZ = -246.0;
      const tEndZ = tadiZ + 2.0;
      // North leg: x ∈ [-91.0, -87.4], z ∈ [bendZ, -99.6], floor -8.55, crown -2.2
      k.slab(stepMat, -91.0, -87.4, -9.15, -8.55, bendZ - 3.6, -99.6);
      warmSlab(-91.5, -91.0, -9.15, -4.0, bendZ - 4.1, -99.6);
      warmSlab(-87.4, -86.9, -9.15, -4.0, bendZ, -99.6);
      warmVault('z', bendZ, -99.6, -91.0, -87.4, -4.2, -2.2, 10);
      // East leg aligned to HERODIAN_AMOS.tadi[0] (x ≈ 0): z ∈ [bendZ - 3.6, bendZ]
      k.slab(stepMat, -87.4, tadiX + 1.8, -9.15, -8.55, bendZ - 3.6, bendZ);
      warmSlab(-87.4, tadiX - 1.8, -9.15, -4.0, bendZ - 4.1, bendZ - 3.6);
      warmSlab(-87.4, tadiX + 2.3, -9.15, -4.0, bendZ, bendZ + 0.5);
      warmSlab(tadiX + 1.8, tadiX + 2.3, -9.15, -4.0, bendZ - 4.1, bendZ + 0.5);
      warmVault('x', -87.4, tadiX + 1.8, bendZ - 3.6, bendZ, -4.2, -2.2, 10);
      // Corner caps at both bends
      warmSlab(-91.2, -87.2, -2.4, -1.9, bendZ - 3.8, bendZ + 0.2);
      warmSlab(tadiX - 2.0, tadiX + 2.0, -2.4, -1.9, bendZ - 3.8, bendZ + 0.2);
      // Final northern exit corridor reaching beneath Sha'ar Tadi (x ∈ [tadiX - 1.8, tadiX + 1.8], z ∈ [tEndZ, bendZ - 3.6]).
      k.slab(stepMat, tadiX - 1.8, tadiX + 1.8, -9.15, -8.55, tEndZ, bendZ - 3.6);
      warmSlab(tadiX - 2.3, tadiX - 1.8, -9.15, -4.0, tEndZ, bendZ - 3.6);
      warmSlab(tadiX + 1.8, tadiX + 2.3, -9.15, -4.0, tEndZ, bendZ - 3.6);
      warmVault('z', tEndZ, bendZ - 3.6, tadiX - 1.8, tadiX + 1.8, -4.2, -2.2, 10);
      // Rising exit steps beneath Sha'ar Tadi + leaning two-stone Tadi lintel motif (Middos 2:3).
      for (let i = 0; i < 8; i++) {
        const sz1 = tEndZ + 8.0 - i * 0.9;
        const sy = -8.55 + (i + 1) * 0.65;
        k.slab(stepMat, tadiX - 1.8, tadiX + 1.8, -9.15, sy, sz1 - 0.9, sz1);
      }
      for (const s of signs) {
        const slab = new THREE.BoxGeometry(2.5, 0.55, 0.7).rotateZ(-s * 0.58).translate(tadiX + s * 0.95, -3.2, tEndZ + 0.35);
        k.add(wallMat, bakeMoked(slab), true);
      }
      // Subtle baked oil-lamp sconces along the northern Tadi tunnel (zero PointLights).
      for (const lz of [-120, -152, -184, -216]) addLamp(-90.75, -5.2, lz, Math.PI / 2);
      for (const lx of [-60, -28]) addLamp(lx, -5.2, bendZ - 0.25, Math.PI);
      for (const lz of [-280, -340, -400, -456]) addLamp(tadiX - 1.55, -5.2, lz, Math.PI / 2);
    });

    // Beis HaTevilah Chamber: x ∈ [-108.0, -96.0], z ∈ [-106.0, -92.0], floor -8.55, vault crown -2.1.
    w.about('sheni_beis_hatevilah', () => {
      // Chamber perimeter walls (east wall leaves L-turn opening at z ∈ [-99.6, -96.0]).
      warmSlab(-108.5, -108.0, -11.2, -2.0, -106.5, -91.5);
      // Split north chamber wall around the recessed Beis HaKisei doorway (x ∈ [-106.0, -103.0], y ∈ [-8.55, -3.55]).
      warmSlab(-108.5, -106.0, -11.2, -2.0, -106.5, -106.0);
      warmSlab(-103.0, -95.5, -11.2, -2.0, -106.5, -106.0);
      warmSlab(-106.0, -103.0, -3.55, -2.0, -106.5, -106.0);
      warmSlab(-108.5, -95.5, -11.2, -2.0, -92.0, -91.5);
      warmSlab(-96.0, -95.5, -11.2, -2.0, -106.0, -99.6);
      warmSlab(-96.0, -95.5, -11.2, -2.0, -96.0, -92.0);
      warmVault('z', -106.0, -92.0, -108.0, -96.0, -4.8, -2.1, 18);

      // Floor pierced around sunken Mikveh basin [-106.5, -101.5] × [-101.5, -96.5].
      pierced(k, stepMat, [-108.0, -96.0, -106.0, -92.0], -9.15, -8.55, [[-106.5, -101.5, -101.5, -96.5]]);
      // Sunken Mikveh basin bed (-10.55), side walls, coping rim, 4 descending marble steps on east edge.
      k.slab(m.shish, -106.7, -101.3, -11.0, -10.55, -101.7, -96.3);
      k.slab(m.shish, -106.8, -106.5, -10.55, -8.45, -101.8, -96.2);
      k.slab(m.shish, -101.5, -101.2, -10.55, -8.45, -101.8, -96.2);
      k.slab(m.shish, -106.8, -101.2, -10.55, -8.45, -101.8, -101.5);
      k.slab(m.shish, -106.8, -101.2, -10.55, -8.45, -96.5, -96.2);
      for (let i = 0; i < 4; i++) {
        const sx1 = -101.5 - i * 0.5;
        const sx0 = sx1 - 0.5;
        const sy = -8.55 - (i + 1) * 0.48;
        k.slab(m.shish, sx0, sx1, -10.55, sy, -100.5, -97.5);
      }
      // Animated Mikveh water surface at y = -8.75 (FrontSide upward quad, TB_NO_POINT_LIGHTS).
      const mikvehMat = createPropheticWaterMaterial({
        mapping: 'world',
        scale: [5.0, 5.0],
        flow: [0.01, 0.02],
        ripple: 0.1,
        foam: 0,
        clarity: 0.8,
        deepColor: '#1a5a6a',
        shallowColor: '#6abed0',
        doubleSide: false,
        noPointLights: true,
        floorColor: '#273539',
      });
      w.ownMaterial(mikvehMat);
      w.addUpdate(mikvehMat);
      const mikvehWater = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0).rotateX(-Math.PI / 2).translate(-104.0, -8.75, -99.0), mikvehMat);
      mikvehWater.name = 'moked-mikveh-water';
      mikvehWater.castShadow = false;
      mikvehWater.renderOrder = 4;
      tagSource(mikvehWater, 'sheni_beis_hatevilah');
      w.solids.add(mikvehWater);

      // Warming hearth (Medurah, Tamid 1:1) at (-98.5, -8.55, -103.2): 2 coursed wedge-stone rings, ash pit, angular coals & charred logs (-1 draw call, zero PointLights).
      const hx = -98.5, hy = -8.55, hz = -103.2;
      k.add(wallMat, bakeMoked(new THREE.CylinderGeometry(1.06, 1.06, 0.47, 14).translate(hx, hy + 0.235, hz)), true);
      for (let course = 0; course < 2; course++) {
        const count = course === 0 ? 12 : 11;
        const ch = course === 0 ? 0.46 : 0.44;
        const cy = hy + (course === 0 ? 0.23 : 0.68);
        const phase = course * 0.27;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * TAU + phase;
          const jitterR = 1.18 + Math.sin(i * 5.7 + course * 3.1) * 0.04;
          const jitterH = ch + Math.cos(i * 4.3 + course * 2.3) * 0.03;
          const stoneW = 0.56 + Math.sin(i * 2.9 + course) * 0.04;
          const block = new THREE.BoxGeometry(0.42, jitterH, stoneW)
            .rotateY(-ang)
            .translate(hx + Math.cos(ang) * jitterR, cy + Math.sin(i * 3.7) * 0.015, hz + Math.sin(ang) * jitterR);
          k.add(wallMat, bakeMoked(block), true);
        }
      }
      // Merged angular glowing coal bed + 4 crossed charred olive/cedar logs radiating inward.
      const coalGeos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 14; i++) {
        const r = i === 0 ? 0.04 : 0.16 + ((i * 0.19) % 0.62);
        const a = i * 2.39996; // golden angle scatter
        const s = i < 4 ? 0.22 : 0.13 + ((i * 0.07) % 0.1);
        const raw = new THREE.IcosahedronGeometry(s, 0)
          .scale(1.15, 0.55 + (i % 3) * 0.12, 0.9)
          .rotateX(i * 0.7)
          .rotateY(a)
          .translate(hx + Math.cos(a) * r, hy + 0.54 + (1 - r) * 0.1, hz + Math.sin(a) * r);
        const g = raw.index ? raw.toNonIndexed() : raw;
        coalGeos.push(g);
      }
      const medurahEmbers = new THREE.Mesh(mergeGeometries(coalGeos, false)!, EMBERS);
      for (const g of coalGeos) g.dispose();
      medurahEmbers.name = 'moked-medurah-embers';
      medurahEmbers.castShadow = false;
      tagSource(medurahEmbers, 'sheni_beis_hatevilah');
      w.solids.add(medurahEmbers);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + 0.35 + (i % 2) * 0.18;
        const log = new THREE.CylinderGeometry(0.068, 0.088, 1.48, 7)
          .rotateZ(Math.PI / 2 - 0.18)
          .rotateY(a)
          .translate(hx + Math.cos(a) * 0.18, hy + 0.68 + (i % 2) * 0.05, hz + Math.sin(a) * 0.18);
        k.add(m.dark, log, false);
      }
      // Soft rising ember/heat halo merged into moked-tunnel-lamp-glows (-1 draw call).
      lampGlows.push(glowDisc(3.6, 0.46).rotateX(-Math.PI / 2).translate(hx, hy + 0.08, hz));
      lampGlows.push(glowDisc(1.85, 0.52).translate(hx, hy + 1.02, hz));
      lampGlows.push(glowDisc(1.85, 0.52).rotateY(Math.PI / 2).translate(hx, hy + 1.02, hz));

      // Respectful private facility alcove (Beis HaKisei, Middos 1:9, Tamid 1:1): dressed stone jambs, sill, lintel,
      // closed cedar privacy door ("found locked, someone was inside; open, no one was inside"), and recessed stone chamber behind.
      k.slab(m.shish, -106.4, -106.0, -8.55, -3.9, -106.0, -105.2);
      k.slab(m.shish, -103.0, -102.6, -8.55, -3.9, -106.0, -105.2);
      k.slab(m.shish, -106.4, -102.6, -8.55, -8.38, -106.0, -105.1);
      k.slab(m.shish, -106.4, -102.6, -3.9, -3.55, -106.0, -105.2);
      k.slab(m.cedar, -106.0, -103.0, -8.55, -3.9, -105.5, -105.35);
      k.slab(m.dark, -104.53, -104.47, -8.38, -3.9, -105.35, -105.32);
      k.slab(m.bronze, -105.95, -105.35, -4.65, -4.51, -105.35, -105.28);
      k.slab(m.bronze, -105.95, -105.35, -7.75, -7.61, -105.35, -105.28);
      k.slab(m.bronze, -103.55, -103.32, -6.15, -5.92, -105.35, -105.25);
      // Hollow recessed stone chamber behind the privacy door (zero crude detail, dignified architectural alcove).
      k.slab(stepMat, -106.0, -103.0, -9.05, -8.55, -109.6, -106.0);
      warmSlab(-106.5, -106.0, -9.05, -4.2, -110.1, -106.0);
      warmSlab(-103.0, -102.5, -9.05, -4.2, -110.1, -106.0);
      warmSlab(-106.5, -102.5, -9.05, -2.5, -110.1, -109.6);
      warmVault('z', -109.6, -106.0, -106.0, -103.0, -4.4, -2.6, 10);
      addLamp(-102.2, -5.0, -105.72, 0);

      // Chamber sconces.
      addLamp(-107.7, -5.3, -99.0, Math.PI / 2);
      addLamp(-96.3, -5.3, -94.0, -Math.PI / 2);
    });
    if (lampGlows.length) {
      const mergedGlow = mergeGeometries(lampGlows, false)!;
      for (const g of lampGlows) g.dispose();
      const glowMesh = new THREE.Mesh(mergedGlow, GLOW);
      glowMesh.raycast = () => undefined;
      glowMesh.name = 'moked-tunnel-lamp-glows';
      w.solids.add(glowMesh);
    }
  });
}

/**
 * Beis HaMoked, the great domed chamber of the fire, where the Kohanim slept on stone ledges round the wall. Four small
 * chambers open into it, and a row of stones marks where the holy half ends. Middos 1:6-9, Tamid 1:1.
 */
function beisHaMoked(w: Workshop, wall: number, floor: number): void {
  const { kit: k, m } = w;
  const { x, x0, x1 } = MOKED;
  const [z0, z1] = [-MOKED.outer, -MOKED.inner];
  const [t, top] = [2.2, 50];
  const f = new Face(k, [x, floor, z1], SOUTH);
  const gate: Bay = { c: 0, r: 5, spring: 13 };
  // Leave the NW stairwell cutout [-88.8, -86.2] × [-76.8, -71.75] open down to the 3-flight Mesibah. Middos 1:6, 1:9.
  const [a, b, c, d] = [x0 + t, x1 - t, z0 + t, z1 - t];
  const y = floor + 0.05;
  const stairX = -87.5;
  const stairEnd = -71.75;
  const stairHole: Sheet = [-88.8, -86.2, -76.8, -71.75];
  // The place of the keys, an amah by an amah, west of the hearth. Middos 1:8-9. Deepened to floor - 1.25 so hanging keys clear cleanly.
  const [keyX, keyZ, pit] = [-84, -68.8, floor - 1.25];
  const deck = (mat: THREE.Material, west: number, east: number, north: number, south: number, lo: number, hi: number): void => {
    pierced(k, mat, [west, east, north, south], lo, hi, [stairHole, [keyX - 0.5, keyX + 0.5, keyZ - 0.5, keyZ + 0.5]]);
  };
  // Thin Moked deck slab (15.2..16.0) + hollow perimeter skirts so the 3 descending underground flights stay unobstructed!
  // Lower the interior sub-deck by 0.36 amah so the paving slab is 0.41 amah thick with zero distance z-fighting.
  const mokedSub = floor - 0.36;
  pierced(k, m.limestone, [x0, x1, z0, z1], 15.2, floor, [stairHole, [keyX - 0.5, keyX + 0.5, keyZ - 0.5, keyZ + 0.5], [a, b, c, d], [x - 5, x + 5, z1 - t, z1]]);
  deck(m.limestone, a, b, c, d, 15.2, mokedSub);
  k.slab(m.limestone, x - 5, x + 5, 15.2, mokedSub, z1 - t, z1);
  k.slab(m.limestone, x0, x1, 0, 15.2, z1 - 0.8, z1);
  k.slab(m.limestone, x0, x0 + 0.8, 0, 15.2, z0, z1);
  k.slab(m.limestone, x1 - 0.8, x1, 0, 15.2, z0, z1);
  k.slab(m.limestone, x0, x1, 0, 15.2, z0, z0 + 0.4);
  deck(m.pave, a, b, c, d, mokedSub, y);
  // Keep bottom of the key pit sealed cleanly and line all 4 recessed inner walls in dark stone.
  k.slab(m.limestone, keyX - 0.55, keyX + 0.55, pit - 0.15, pit, keyZ - 0.55, keyZ + 0.55);
  k.slab(m.dark, keyX - 0.54, keyX - 0.5, pit, y - 0.02, keyZ - 0.54, keyZ + 0.54);
  k.slab(m.dark, keyX + 0.5, keyX + 0.54, pit, y - 0.02, keyZ - 0.54, keyZ + 0.54);
  k.slab(m.dark, keyX - 0.5, keyX + 0.5, pit, y - 0.02, keyZ - 0.54, keyZ - 0.5);
  k.slab(m.dark, keyX - 0.5, keyX + 0.5, pit, y - 0.02, keyZ + 0.5, keyZ + 0.54);
  // Stone curb balustrade guarding the east and north sides of the stairwell cutout.
  k.slab(m.shish, -86.2, -85.95, y, y + 1.6, -76.8, -71.75);
  k.slab(m.shish, -88.8, -86.2, y, y + 1.6, -76.95, -76.7);
  mokedUndergroundPassage(w, floor);
  k.slab(m.limestone, x0, x1, floor, top, z0, z0 + t);
  for (const [sa, sb] of [[x0, x0 + t], [x1 - t, x1]] as const) k.slab(m.limestone, sa, sb, floor, top, z0 + t, z1 - t);
  f.cut(m.limestone, archedOutline(-12, 12, 0, top - floor, [gate]), -t, 0, 10);
  f.cut(m.shish, archRing(0, gate.spring, 5, 6.1), 0, 0.35, 12);
  for (const s of signs) {
    f.box(m.shish, s * 5.55 - 0.55, s * 5.55 + 0.55, 0, gate.spring, 0, 0.35);
    f.box(m.shish, s * 5.55 - 0.75, s * 5.55 + 0.75, gate.spring - 0.6, gate.spring, 0, 0.55);
    for (const [z, dz] of [[z1, 0.35], [z0, -0.35]] as const) k.slab(m.shish, x + s * 11 - 1, x + s * 11 + 1, z === z1 ? floor : 0, top - 1.4, Math.min(z, z + dz), Math.max(z, z + dz));
  }

  k.slab(m.pave, x - 5, x + 5, mokedSub, floor + 0.05, z1 - t, z1);
  // Southern inspection wicket (Pishpesh, Middos 1:7) embedded inside the east open cedar leaf along Z (facing inward -X).
  const px0 = x + 4.71;
  const px1 = x + 5.04;
  k.slab(m.cedar, px0, px1, y + 0.05, y + 5.2, z1 - t - 3.6, z1 - t - 1.6);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 0.05, y + 5.3, z1 - t - 3.7, z1 - t - 3.6);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 0.05, y + 5.3, z1 - t - 1.6, z1 - t - 1.5);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 5.2, y + 5.38, z1 - t - 3.7, z1 - t - 1.5);
  k.add(m.bronze, new THREE.TorusGeometry(0.14, 0.03, 6, 14).rotateY(Math.PI / 2).translate(px0 - 0.07, y + 2.4, z1 - t - 1.95), false);
  // R' Yehudah (Middos 1:7): prominent inset bronze-studded dawn-inspection wicket (Pishpesh) doorway with
  // carved stone threshold step & gilded latch framed directly inside the southern Beis HaMoked gate portal.
  w.variant('sheni-moked-pishpesh', false, () => {
    const pk = w.kit;
    const pZ0 = z1 - 1.04;
    const pZ1 = z1 - 0.72;
    const wx0 = x + 1.2;
    const wx1 = x + 3.8;
    const wy0 = y + 0.36;
    const wy1 = y + 5.16;
    // Closed eastern cedar portal leaf pierced around the dawn-inspection wicket (leaving west half of portal open).
    pk.wall(m.cedar, 'x', x + 0.05, x + 4.96, pZ0, pZ1, y + 0.04, y + 12.6, [{ a: wx0, b: wx1, y0: wy0, y1: wy1 }]);
    for (const hy of [0.55, 5.55, 9.0, 12.1]) pk.slab(m.gold, x + 0.05, x + 4.96, y + hy, y + hy + 0.24, pZ1, pZ1 + 0.08);
    // Carved pale-marble wicket jambs, stepped lintel hood, and proud stone threshold step on the Azarah side.
    pk.slab(m.shish, wx0 - 0.36, wx0, wy0, wy1 + 0.36, pZ0 - 0.10, pZ1 + 0.22);
    pk.slab(m.shish, wx1, wx1 + 0.36, wy0, wy1 + 0.36, pZ0 - 0.10, pZ1 + 0.22);
    pk.slab(m.shish, wx0 - 0.48, wx1 + 0.48, wy1, wy1 + 0.44, pZ0 - 0.14, pZ1 + 0.28);
    pk.slab(m.shish, wx0 - 0.46, wx1 + 0.46, y, wy0, pZ0 - 0.18, z1 + 0.56);
    pk.slab(m.marmora, wx0 - 0.50, wx1 + 0.50, wy0 - 0.08, wy0 + 0.02, pZ1 + 0.04, z1 + 0.62);
    // Inset bronze-studded cedar dawn-inspection wicket door + 4x4 bronze stud bosses + gilded latch & ring pull.
    pk.slab(m.cedar, wx0 + 0.04, wx1 - 0.04, wy0 + 0.02, wy1 - 0.04, pZ0 - 0.02, pZ1 - 0.12);
    for (const bx of [wx0 + 0.38, wx0 + 1.02, wx1 - 1.02, wx1 - 0.38]) {
      for (const by of [wy0 + 0.72, wy0 + 1.88, wy0 + 3.04, wy0 + 4.18]) {
        pk.sph(m.bronze, bx, by, pZ1 - 0.10, 0.085, 8);
      }
    }
    for (const hy of [wy0 + 0.35, wy1 - 0.55]) pk.slab(m.bronze, wx0 + 0.06, wx1 - 0.06, hy, hy + 0.18, pZ1 - 0.12, pZ1 - 0.04);
    pk.slab(m.gold, wx0 + 0.22, wx0 + 0.74, wy0 + 2.08, wy0 + 2.66, pZ1 - 0.12, pZ1 + 0.02);
    pk.slab(m.gold, wx0 + 0.30, wx0 + 0.96, wy0 + 2.30, wy0 + 2.44, pZ1 + 0.02, pZ1 + 0.10);
    pk.add(m.gold, new THREE.TorusGeometry(0.16, 0.036, 7, 16).translate(wx0 + 0.48, wy0 + 2.26, pZ1 + 0.12), false);
  });
  // The gate to the Chel in the north.
  const north = new Face(k, [x, 0.05, z0], NORTH);
  north.box(m.cedar, -4, 4, 0, 15, 0, 0.15);
  for (const hy of [1.2, 5, 8.8, 12.6]) north.box(m.bronze, -4, 4, hy, hy + 0.5, 0.15, 0.22);
  for (const s of signs) north.box(m.shish, s * 4.7 - 0.7, s * 4.7 + 0.7, 0, 15, 0, 0.5);
  north.box(m.shish, -6, 6, 15, 16.6, 0, 0.6);
  north.box(m.dark, -0.06, 0.06, 0, 15, 0.14, 0.17);
  // Hollow perimeter cornice ring (preserves open central oculus up into the interior Kipah stone dome).
  const belt = (y0: number, y1: number, dz: number): void => k.ring(m.shish, x0 + t, x1 - t, z0 + t, z1 - t, t + dz, y0, y1);
  belt(top - 1.4, top - 0.6, 0.4);
  belt(top - 0.6, top + 0.2, 0.85);
  const middle = mid(z0, z1);
  w.variant('moked-dome', true, () => {
    const dk = w.kit;
    dome(w, x, top + 0.2, middle, 10.2, 4.4, 9.6, 12);
    // 1. Pierced pendentive ring slab (y ∈ [48.2, 50.2]) with circular oculus rIn = 8.8.
    const pendShape = new THREE.Shape().moveTo(-9.8, -9.0).lineTo(9.8, -9.0).lineTo(9.8, 9.0).lineTo(-9.8, 9.0).closePath();
    const oculus = new THREE.Path().absarc(0, 0, 8.8, 0, TAU, true);
    pendShape.holes.push(oculus);
    dk.add(m.limestone, new THREE.ExtrudeGeometry(pendShape, { depth: 2.0, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(x, 48.2, middle), true);
    const corniceRing = new THREE.Shape().absarc(0, 0, 9.15, 0, TAU, false);
    corniceRing.holes.push(new THREE.Path().absarc(0, 0, 8.8, 0, TAU, true));
    dk.add(m.shish, new THREE.ExtrudeGeometry(corniceRing, { depth: 0.4, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(x, 48.0, middle), true);
    // 2. Hollow inner drum (y ∈ [50.2, 54.6], r = 8.8) — reversed profile top->bottom gives inward FrontSide normals.
    dk.lathe(m.limestone, x, 0, middle, [[8.8, 54.6], [8.8, 50.2]], 28, false);
    for (let i = 0; i < 12; i++) {
      const ang = ((i + 0.5) / 12) * TAU;
      dk.add(m.dark, block(0.85, 2.0, 0.14, 0, 0, -8.72).rotateY(ang).translate(x, 52.4, middle), false);
    }
    // 3. Hollow inner dome shell (y ∈ [54.6, 63.4], r = 8.8) — reversed profile apex->spring gives inward FrontSide normals.
    const innerCurve: UV[] = range(11).map((i) => {
      const theta = (Math.PI / 2) * (1 - i / 10);
      return [Math.max(0.01, Math.cos(theta) * 8.8), 54.6 + Math.sin(theta) * 8.8];
    });
    dk.lathe(m.shish, x, 0, middle, innerCurve, 28, false);
    // 8 interior stone ribs meeting at central keystone boss (y = 63.2).
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU;
      for (let j = 0; j < 6; j++) {
        const th0 = (Math.PI / 2) * (j / 6);
        const th1 = (Math.PI / 2) * ((j + 1) / 6);
        const r0 = Math.cos(th0) * 8.68, y0r = 54.6 + Math.sin(th0) * 8.68;
        const r1 = Math.cos(th1) * 8.68, y1r = 54.6 + Math.sin(th1) * 8.68;
        dk.rod(m.shish, [x + Math.cos(ang) * r0, y0r, middle + Math.sin(ang) * r0], [x + Math.cos(ang) * r1, y1r, middle + Math.sin(ang) * r1], 0.16, 6);
      }
    }
    dk.cyl(m.shish, x, 62.9, middle, 0.55, 0.35, 12);
  });
  // Rosh & Tiferes Yisrael (Middos 1:8): flat ashlar terrace roof crowned by a flush 10-tefach (1.67 amah) Ma'akeh parapet.
  w.variant('moked-flat', false, () => {
    const fk = w.kit;
    w.about('sheni_beis_hamoked', () => {
      fk.slab(m.limestone, x0, x1, top - 1.2, top + 0.35, z0, z1);
      // Kit.ring grows outward by thickness t: inset inner rect so parapet sits flush atop [x0, x1] × [z0, z1] at exact 10 tefachim (1.67 amos).
      fk.ring(m.limestone, x0 + 0.75, x1 - 0.75, z0 + 0.75, z1 - 0.75, 0.65, top + 0.35, top + 1.77);
      fk.ring(m.shish, x0 + 0.67, x1 - 0.67, z0 + 0.67, z1 - 0.67, 0.81, top + 1.77, top + 2.02);
    });
  });
  // The fire in the middle of the house: a round stone hearth with dark ash bed, glowing coals, and live wood fire (zero extra PointLights).
  const hearth: V3 = [x, floor + 0.05, middle];
  k.lathe(m.limestone, ...hearth, [[2.5, 0], [2.5, 0.8], [2.35, 1], [1.9, 1], [1.8, 0.65], [0.001, 0.65]], 20, true);
  k.add(m.dark, new THREE.CylinderGeometry(1.86, 1.88, 0.08, 18).translate(hearth[0], hearth[1] + 0.66, hearth[2]), false);
  const coalChunks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996;
    const r = 0.25 + (i % 5) * 0.28;
    const s = 0.16 + (i % 3) * 0.06;
    coalChunks.push(new THREE.DodecahedronGeometry(s, 0).scale(1.15, 0.55, 0.95)
      .rotateY(a * 1.7)
      .translate(hearth[0] + Math.cos(a) * r, hearth[1] + 0.72, hearth[2] + Math.sin(a) * r));
  }
  const embersGeo = mergeGeometries(coalChunks, false)!;
  for (const chunk of coalChunks) chunk.dispose();
  const embers = new THREE.Mesh(embersGeo, EMBERS);
  tagSource(embers, k.source);
  w.fire([hearth[0], hearth[1] + 0.68, hearth[2]], 1.45, { seed: 713 });
  const glow = new THREE.Mesh(mergeGeometries([
    glowDisc(8.6, 0.5).rotateX(-Math.PI / 2).translate(x, floor + 0.12, middle),
    glowDisc(9, 0.34).translate(x, floor + 5, z0 + t + 0.12),
    glowDisc(8, 0.2).rotateY(Math.PI / 2).translate(x0 + t + 0.12, floor + 5, middle),
    glowDisc(8, 0.2).rotateY(-Math.PI / 2).translate(x1 - t - 0.12, floor + 5, middle),
    glowDisc(3.4, 0.5).translate(x, floor + 2.6, middle),
  ], false)!, GLOW);
  glow.raycast = () => undefined;
  embers.name = 'moked-embers';
  glow.name = 'moked-glow';
  w.solids.add(embers, glow);
  // The wall of the Azarah meets the house on both sides, with its coping.
  k.slab(m.shish, x0 - 0.3, x0, wall, wall + 0.9, -70.8, -67.2);
  k.slab(m.shish, x1, x1 + 0.3, wall, wall + 0.9, -70.8, -67.2);
  // The four kitonos open toward the hearth. Their footprints and fittings are illustrative.
  // Within, the stone lies in shade, so that each opening reads as the doorway of a room.
  const shaded = w.ownMaterial(copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial));
  shaded.name = 'moked-shaded-stone';
  shaded.color.multiplyScalar(0.2);
  shaded.defines = { ...shaded.defines, TB_NO_POINT_LIGHTS: '' };
  for (const side of signs) for (const half of signs) {
    const west = side < 0 ? a : b - 4.8;
    const east = west + 4.8;
    const center = mid(west, east);
    const northRoom = half < 0;
    const front = northRoom ? middle - 3 : middle + 3;
    const back = northRoom ? c : d;
    const lo = Math.min(front, back), hi = Math.max(front, back);
    const partition = side < 0 ? east - 0.4 : west;
    k.slab(m.limestone, partition, partition + 0.4, y, y + 7, lo, hi);
    k.wall(m.limestone, 'x', side < 0 ? west : west + 0.4, side < 0 ? east - 0.4 : east, Math.min(front, front + half * 0.4), Math.max(front, front + half * 0.4),
      y, y + 7, [{ a: center - 1.3, b: center + 1.3, y0: y, y1: y + 6 }]);
    k.slab(m.shish, west, east, y + 7, y + 7.35, lo, hi);
    const face = new Face(k, [center, y, front], northRoom ? SOUTH : NORTH);
    // Marble lines the opening through the whole wall and stands out round it.
    for (const s of signs) face.box(m.shish, s * 1.46 - 0.2, s * 1.46 + 0.2, 0, 5.96, -0.44, 0.22);
    face.box(m.shish, -1.85, 1.85, 5.96, 6.5, -0.44, 0.28);
    // The shaded lining covers the walls and the ceiling. On the outer walls it also stands before the glow of the hearth.
    const [inWest, inEast] = side < 0 ? [west, partition] : [partition + 0.4, east];
    const [inLo, inHi] = northRoom ? [lo, hi - 0.4] : [lo + 0.4, hi];
    k.slab(shaded, inWest, inWest + (side < 0 ? 0.16 : 0.05), y, y + 7, inLo, inHi);
    k.slab(shaded, inEast - (side < 0 ? 0.05 : 0.16), inEast, y, y + 7, inLo, inHi);
    k.slab(shaded, inWest, inEast, y, y + 7, northRoom ? inLo : inHi - 0.16, northRoom ? inLo + 0.16 : inHi);
    k.slab(shaded, inWest, inEast, y + 6.9, y + 7, inLo, inHi);
    if (northRoom && side < 0) {
      // NW doorway over the first flight toward Beis HaTevilah.
      k.wall(m.shish, 'x', west, east - 0.4, stairEnd, stairEnd + 0.32, y, y + 7,
        [{ a: stairX - 1.2, b: stairX + 1.2, y0: y, y1: y + 5.4 }]);
    } else if (northRoom) {
      // NE stored altar stones (Middos 1:6).
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
        const left = center - 1.6 + i * 1.16 + row * 0.58;
        k.slab(m.limestone, left, left + 1.12, y + row * 0.7, y + row * 0.7 + 0.69, c + 0.3, c + 1.65);
      }
    } else if (side < 0) {
      // SW Lishkas HaT'laim (Middos 1:6) vs. NW corner (Tamid 3:3) — stone watering trough, cedar lamb-pen rails & brass arch plaque.
      w.variant('sheni-moked-lambs-sw', true, () => {
        const sk = w.kit;
        sk.ring(m.shish, west + 0.5, east - 0.85, d - 3.6, d - 0.35, 0.22, y, y + 1.4,
          { n: [{ a: center - 1, b: center + 0.65, y0: y, y1: y + 1.4 }] });
        sk.slab(m.limestone, west + 0.5, west + 1.7, y, y + 0.4, d - 3.6, d - 0.35);
        // Carved stone watering trough along the western stall wall with recessed water basin.
        sk.slab(m.shish, west + 0.62, west + 1.52, y + 0.4, y + 0.96, d - 3.25, d - 0.85);
        sk.slab(m.kachal, west + 0.76, west + 1.38, y + 0.88, y + 0.98, d - 3.08, d - 1.02, false);
        // Cedar lamb-pen rails & vertical corner posts topping the inspection stall.
        for (const px of [west + 0.62, east - 0.96]) {
          for (const pz of [d - 3.48, d - 0.48]) {
            sk.slab(m.cedar, px - 0.08, px + 0.08, y + 1.4, y + 2.35, pz - 0.08, pz + 0.08);
          }
          sk.slab(m.cedar, px - 0.07, px + 0.07, y + 2.12, y + 2.26, d - 3.48, d - 0.48);
          sk.slab(m.cedar, px - 0.07, px + 0.07, y + 1.72, y + 1.84, d - 3.48, d - 0.48);
        }
        sk.slab(m.cedar, west + 0.62, east - 0.96, y + 2.12, y + 2.26, d - 0.54, d - 0.40);
        // Brass arch marker plaque crowning the SW Lishkas HaT'laim doorway facing the hearth.
        const swFace = new Face(sk, [center, y, front], NORTH);
        swFace.box(m.bronze, -1.55, 1.55, 6.52, 7.02, 0.24, 0.34);
        swFace.box(m.gold, -1.35, 1.35, 6.62, 6.92, 0.34, 0.38);
      });
      w.variant('sheni-moked-lambs-nw', false, () => {
        const nk = w.kit;
        const nwFront = middle - 3;
        // Carved stone watering trough tucked along the east wall of the NW chamber (clear of stairwell [-88.8, -86.2]).
        nk.slab(m.shish, east - 1.05, east - 0.45, y, y + 0.94, c + 1.0, c + 4.4);
        nk.slab(m.kachal, east - 0.94, east - 0.56, y + 0.86, y + 0.96, c + 1.18, c + 4.22, false);
        // Cedar lamb-pen rails & stanchions along the NW chamber western & eastern flanks (preserving stairwell clearance).
        for (const pz of [c + 1.1, c + 2.75, c + 4.4]) {
          nk.slab(m.cedar, west + 0.22, west + 0.38, y, y + 2.15, pz - 0.08, pz + 0.08);
          nk.slab(m.cedar, east - 1.14, east - 0.98, y, y + 2.15, pz - 0.08, pz + 0.08);
        }
        for (const hy of [1.15, 1.92]) {
          nk.slab(m.cedar, west + 0.23, west + 0.37, y + hy, y + hy + 0.14, c + 1.1, c + 4.4);
          nk.slab(m.cedar, east - 1.13, east - 0.99, y + hy, y + hy + 0.14, c + 1.1, c + 4.4);
        }
        // Brass arch marker plaque crowning the NW Lishkas HaT'laim doorway facing the hearth (Tamid 3:3).
        const nwFace = new Face(nk, [center, y, nwFront], SOUTH);
        nwFace.box(m.bronze, -1.55, 1.55, 6.52, 7.02, 0.24, 0.34);
        nwFace.box(m.gold, -1.35, 1.35, 6.62, 6.92, 0.34, 0.38);
      });
    } else {
      // SE Osei Lechem HaPanim: marble kneading slab, open oven hearth, and the 3 metal baking molds
      // (Menachos 94a-96a; Rambam Temidin U'Musafin 5:9): dough-shaping, iron oven, and gold cooling molds.
      const ironMat = m.dark;
      k.slab(m.shish, east - 1.6, east - 0.1, y, y + 1.95, d - 4.7, d - 2);
      k.lathe(m.limestone, west + 1.65, y, d - 1.2, [[1, 0], [1, 1], [0.65, 1.8], [0.46, 1.8], [0.75, 1], [0.75, 0.3], [0, 0.3]], 16);
      const slabTop = y + 1.95;
      const mxCenter = east - 0.85;
      const addHornedMold = (mat: THREE.Material, zCenter: number, fillMat?: THREE.Material, handle?: boolean): void => {
        const hw = 0.44, hd = 0.23, mh = 0.22, wt = 0.04;
        // Flat base plate + two long upright walls with raised corner horns (open short ends)
        k.slab(mat, mxCenter - hw, mxCenter + hw, slabTop, slabTop + 0.035, zCenter - hd, zCenter + hd, false);
        for (const s of signs) {
          const z0 = s < 0 ? zCenter - hd : zCenter + hd - wt;
          k.slab(mat, mxCenter - hw, mxCenter + hw, slabTop + 0.035, slabTop + mh, z0, z0 + wt, false);
          for (const ex of signs) {
            const x0 = ex < 0 ? mxCenter - hw : mxCenter + hw - 0.09;
            k.slab(mat, x0, x0 + 0.09, slabTop + mh, slabTop + mh + 0.09, z0, z0 + wt, false);
          }
        }
        if (fillMat) {
          k.slab(fillMat, mxCenter - hw + 0.03, mxCenter + hw - 0.03, slabTop + 0.035, slabTop + mh - 0.015, zCenter - hd + wt + 0.01, zCenter + hd - wt - 0.01, false);
        }
        if (handle) {
          k.rod(mat, [mxCenter - hw, slabTop + 0.08, zCenter], [mxCenter - hw - 0.38, slabTop + 0.14, zCenter], 0.025, 6);
        }
      };
      // 1. Cold dough-shaping mold (bronze/tin) holding raw shaped dough
      addHornedMold(m.bronze, d - 4.05, m.linen);
      // 2. Heavy blackened forged-iron oven baking mold (with peel handle toward oven)
      addHornedMold(ironMat, d - 3.25, undefined, true);
      // 3. Burnished gold cooling/resting mold cradling a baked Lechem HaPanim loaf
      addHornedMold(m.gold, d - 2.50, m.bread);
    }
  }
  fine(w, 'moked-rooms', 70, (kit) => {
    // Stone ledges along the walls, on which the elders of the watch slept. Each is one block of pale marble
    // down to the floor, set off from the courses of the wall. Their bedding lies on them.
    for (const [e, n] of [[a, a + 1.7], [b - 1.7, b]] as const) {
      kit.slab(m.shish, e, n, y, y + 0.8, middle - 2.7, middle + 2.7);
      for (const z of [-1.7, 1.2]) kit.slab(m.linen, e + 0.25, n - 0.2, y + 0.8, y + 0.98, middle + z - 0.9, middle + z + 0.9);
    }
    kit.slab(m.shish, x - 5, x + 5, y, y + 0.8, c, c + 1.7);
    kit.slab(m.shish, x - 5, x + 5, y + 0.8, y + 1.6, c, c + 0.8);
    // Heads of stone in a row, between the holy and the common. The line is that of the wall of the Azarah.
    for (let i = 0; i < 24; i++) kit.slab(i % 2 ? m.marmora : m.shish, a + 0.2 + i * 0.8, a + 0.75 + i * 0.8, y, y + 0.04, -67.75, -67.2);
    // A slab of marble with a ring in it covers the recess, and the keys hang from its chain. He lifts the slab by the ring to take
    // them (Middos 1:9), and here it is held half open.
    const lift = 0.62;
    const onSlab = (u: number, up: number, d: number): V3 => [keyX - 0.5 + Math.cos(lift) * u - Math.sin(lift) * up, y + Math.sin(lift) * u + Math.cos(lift) * up, keyZ + d];
    kit.add(m.marmora, new THREE.BoxGeometry(1, 0.1, 1).translate(0.5, 0.05, 0).rotateZ(lift).translate(keyX - 0.5, y, keyZ));
    // Bronze hinge bar and twin leaf straps grounding the lifted key stone onto the west floor rim.
    kit.rod(m.bronze, [keyX - 0.5, y + 0.025, keyZ - 0.44], [keyX - 0.5, y + 0.025, keyZ + 0.44], 0.036, 8);
    for (const hz of [-0.30, 0.30]) {
      kit.slab(m.bronze, keyX - 0.68, keyX - 0.5, y, y + 0.03, keyZ + hz - 0.05, keyZ + hz + 0.05, false);
      kit.add(m.bronze, new THREE.BoxGeometry(0.18, 0.03, 0.10).translate(0.09, 0.105, hz).rotateZ(lift).translate(keyX - 0.5, y, keyZ), false);
    }
    kit.add(m.bronze, new THREE.TorusGeometry(0.16, 0.032, 8, 20).rotateY(Math.PI / 2).rotateZ(lift).translate(...onSlab(0.78, 0.22, 0)), false);
    kit.add(m.bronze, new THREE.SphereGeometry(0.07, 8, 6).translate(...onSlab(0.78, 0.11, 0)), false);
    const [hookX, hookY] = onSlab(0.62, 0, 0);
    for (let i = 0; i < 9; i++) kit.add(m.bronze, new THREE.TorusGeometry(0.05, 0.016, 5, 10).scale(1, 1.4, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(hookX, hookY - 0.08 - i * 0.1, keyZ), false);
    for (let i = 0; i < 5; i++) {
      const [kx, kz, top] = [hookX + (i - 2) * 0.05, keyZ + (i - 2) * 0.1, hookY - 0.92];
      kit.rod(m.bronze, [hookX, top, keyZ], [kx, top - 0.06, kz], 0.014, 5);
      kit.rod(m.bronze, [kx, top - 0.06, kz], [kx, top - 0.4, kz], 0.022, 6);
      kit.slab(m.bronze, kx - 0.01, kx + 0.1, top - 0.4, top - 0.28, kz - 0.015, kz + 0.015, false);
    }
    // Two leaves of cedar with gold stand open in the passage.
    for (const s of signs) {
      const [e, n] = s < 0 ? [x - 5, x - 4.75] : [x + 4.75, x + 5];
      kit.slab(m.cedar, e, n, y, y + 12.6, z1 - t - 4.6, z1 - 0.2);
      for (const h of [0.4, 4.4, 8.4, 12]) kit.slab(m.gold, s < 0 ? n : e - 0.08, s < 0 ? n + 0.08 : e, y + h, y + h + 0.25, z1 - t - 4.5, z1 - 0.3);
    }
    const front = new Face(kit, [x, floor, z1], SOUTH);
    carvedArch(front, m.shish, gate, 0.33, 1.1);
    carvedFrieze(front, m.shish, 11.4, 29.4, 31.6, 0);
    for (const h of [29, 31.6]) front.box(m.shish, -12, 12, h, h + 0.4, 0, 0.3);
    // Logs beside the hearth.
    const rng = seededRandom(613);
    for (let i = 0; i < 9; i++) kit.rod(m.cedar, [x + 3.6, y + 0.25 + Math.floor(i / 4) * 0.46, middle - 1 + (i % 4) * 0.5], [x + 6 + rng() * 0.5, y + 0.25 + Math.floor(i / 4) * 0.46, middle - 1 + (i % 4) * 0.5], 0.22, 7);
    for (let i = 0; i < 5; i++) {
      const q = (i / 5) * TAU;
      kit.rod(m.cedar, [x + Math.cos(q) * 1.5, y + 0.85, middle + Math.sin(q) * 1.5], [x - Math.cos(q) * 0.3, y + 1.75, middle - Math.sin(q) * 0.3], 0.17, 7);
    }
  });
}

/**
 * The open side of an upper room, above its low front wall: a pier at each corner, two slender columns on the posts of the
 * doorway, three arches, and a cornice. A balustrade closes the doorway, which opens high above the court. `face` is the
 * outer plane of that wall, `sill` the height of the wall without its coping, and `high` that of the other walls.
 * The sources do not describe this front.
 */
function chamberArcade(w: Workshop, stone: THREE.Material, x0: number, x1: number, face: number, yaw: number, y: number, sill: number, high: number): void {
  const { kit: k, m } = w;
  const half = (x1 - x0) / 2;
  const f = new Face(k, [mid(x0, x1), y, face], yaw);
  const foot = sill + 0.35; // on the coping
  const [post, pier] = [2.35, half - 1.2];
  const r = (pier - post - 0.35) / 2;
  const crown = high - 0.5;
  const spring = crown - 2;
  const bays: Bay[] = [{ c: 0, r: 2, spring }, ...signs.map((e) => ({ c: e * (post + 0.35 + r), r, spring: crown - r }))].sort((a, b) => a.c - b.c);
  f.cut(stone, archedOutline(-half, half, spring, high, bays), -0.8, 0, 10);
  for (const bay of bays) f.cut(m.shish, archRing(bay.c, bay.spring, bay.r, bay.r + (bay.c ? 0.24 : 0.32)), 0, 0.12, 12);
  f.cut(m.shish, polygon([[-0.2, crown - 0.04], [0.2, crown - 0.04], [0.32, high], [-0.32, high]]), 0, 0.2);
  const z = -0.4;
  for (const e of signs) {
    // The corner pier, between a plinth that wraps the end of the coping and an impost under the arch.
    const across = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void =>
      f.box(mat, Math.min(e * a, e * b), Math.max(e * a, e * b), lo, hi, d0, d1);
    across(stone, pier, half, foot, spring, -0.8, 0);
    across(m.shish, pier - 0.1, half + 0.08, sill - 0.05, foot + 0.12, -1, 0.1);
    across(m.shish, pier - 0.06, half + 0.06, spring - 0.3, spring + 0.02, -0.86, 0.08);
    // The column has a base of two rings, a shaft that narrows upwards, and a capital below a square slab.
    const u = e * post;
    const tall = spring - foot;
    // The post stands out from the wall, so the coping turns out round its top.
    f.box(m.shish, u - 0.38, u + 0.38, sill, foot + 0.02, -0.2, 0.28);
    f.box(m.shish, u - 0.37, u + 0.37, foot, foot + 0.14, z - 0.37, z + 0.37);
    f.add(m.shish, new THREE.LatheGeometry(([
      [0.35, 0.14], [0.36, 0.22], [0.29, 0.28], [0.32, 0.36], [0.26, 0.42], [0.255, tall * 0.5], [0.22, tall - 0.52],
      [0.27, tall - 0.48], [0.27, tall - 0.42], [0.225, tall - 0.38], [0.26, tall - 0.28], [0.38, tall - 0.16],
    ] as const).map(([a, b]) => new THREE.Vector2(a, b)), 14).translate(u, foot, z));
    f.box(m.shish, u - 0.4, u + 0.4, spring - 0.16, spring + 0.02, -0.84, 0.04);
  }
  // A low balustrade in the doorway. It ends below the top of the table behind it.
  f.box(m.shish, -2, 2, 0, 0.16, z - 0.2, z + 0.2);
  f.box(m.shish, -2, 2, 1.3, 1.5, z - 0.22, z + 0.22);
  for (let i = 0; i < 6; i++) {
    f.add(m.shish, new THREE.LatheGeometry(([[0.12, 0.16], [0.08, 0.3], [0.15, 0.58], [0.07, 0.98], [0.07, 1.14], [0.12, 1.3]] as const)
      .map(([a, b]) => new THREE.Vector2(a, b)), 8).translate(-1.6 + i * 0.64, 0, z));
  }
  // The architrave meets the copings of the side walls, and a cornice on small blocks lies over it.
  f.box(m.shish, -half - 0.1, half + 0.1, high, high + 0.35, -0.95, 0.1);
  const blocks = Math.round(half / 0.36);
  for (let i = 0; i < blocks; i++) f.box(m.shish, -half + 0.1 + (i * (2 * half - 0.38)) / (blocks - 1), -half + 0.28 + (i * (2 * half - 0.38)) / (blocks - 1), high + 0.17, high + 0.35, 0.1, 0.22);
  f.box(m.shish, -half - 0.3, half + 0.3, high + 0.35, high + 0.6, -1.1, 0.3);
}

/** The house of immersion on the roof of the Water Gate, where the Kohen Gadol bathes first on Yom Kippur. Middos 1:4, Yoma 3:3. */
function beisHaTevilah(w: Workshop, x: number, y: number, z: number): void {
  const { kit: k, m } = w;
  const [half, deep, h, t] = [5.4, 4.8, 7.6, 0.7];
  const [x0, x1, z0, z1] = [x - half, x + half, z - deep, z + deep];
  k.slab(m.limestone, x0, x1, y - 1, y, z0, z1);
  for (const u of [-4.4, -1.5, 1.5, 4.4]) for (const s of signs) k.slab(m.shish, x + u - 0.35, x + u + 0.35, y - 2.25, y - 1, s < 0 ? z0 + 0.3 : z + 1.45, s < 0 ? z - 1.45 : z1 - 0.3);
  // Continuous marble sill beam & masonry end piers seating the north Beis HaTevilah brackets solidly onto Beis HaAvtinas's walls.
  // The beam passes over the copings of both side walls. The piers stand within the room, clear of the outer faces and of those copings.
  k.slab(m.shish, x0 - 0.1, x1 + 0.1, y - 2.6, y - 2.15, z0 + 0.25, z - 1.46);
  for (const px of [x0 + 0.5, x1 - 1.1]) k.slab(m.limestone, px, px + 0.6, y - 3.6, y - 2.6, z0 + 0.25, z - 1.75);
  // An arched doorway on the wall in the west, and an arched window over the water to the Azarah.
  const window: Bay = { c: 0.8, r: 1.6, spring: 4.2 };
  const north = new Face(k, [x, y, z0], NORTH);
  const west = new Face(k, [x0, y, z], WEST);
  north.cut(m.limestone, archedOutline(-half, half, 1.5, h, [{ ...window, c: -2.4 }, { ...window, c: 2.4 }]), -t, 0);
  north.box(m.limestone, -half, half, 0, 1.5, -t, 0);
  west.cut(m.limestone, archedOutline(-deep + t, deep - t, 0, h, [{ c: 0, r: 1.5, spring: 4.4 }]), -t, 0);
  west.cut(m.shish, archRing(0, 4.4, 1.5, 2), 0, 0.2);
  for (const c of [-2.4, 2.4]) north.cut(m.shish, archRing(c, window.spring, window.r, window.r + 0.45), 0, 0.2);
  k.slab(m.limestone, x0, x1, y, y + h, z1 - t, z1);
  k.slab(m.limestone, x1 - t, x1, y, y + h, z0 + t, z1 - t);
  // A flat roof: a cornice in three steps, a deck of limestone, and a Ma'akeh of ten tefachim above it (Devarim 22:8). Only
  // Beis HaMoked is called a kipah (Middos 1:8).
  for (const [out, lo, hi] of [[0.14, 0, 0.22], [0.28, 0.22, 0.42], [0.46, 0.42, 0.7]] as const) k.slab(m.shish, x0 - out, x1 + out, y + h + lo, y + h + hi, z0 - out, z1 + out);
  const roof = y + h + 0.7;
  const deck = roof + 0.06;
  const rail = deck + 10 / 6; // ten tefachim of a sixth of an amah
  k.slab(m.limestone, x0 + 0.5, x1 - 0.5, roof, deck, z0 + 0.5, z1 - 0.5);
  k.ring(m.limestone, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 0.5, roof, rail - 0.22, { s: [{ a: x - 0.24, b: x + 0.24, y0: roof, y1: roof + 0.5 }] });
  k.ring(m.shish, x0 + 0.56, x1 - 0.56, z0 + 0.56, z1 - 0.56, 0.64, rail - 0.22, rail);
  for (const [cx, e] of [[x0, 1], [x1, -1]] as const) for (const [cz, n] of [[z0, 1], [z1, -1]] as const) {
    // A merlon on each corner, under a cap with four slopes.
    const [px, pz] = [cx + e * 0.36, cz + n * 0.36];
    k.slab(m.limestone, px - 0.4, px + 0.4, rail, rail + 0.42, pz - 0.4, pz + 0.4);
    k.slab(m.shish, px - 0.5, px + 0.5, rail + 0.42, rail + 0.54, pz - 0.5, pz + 0.5);
    k.add(m.shish, new THREE.ConeGeometry(0.46 * Math.SQRT2, 0.34, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed().translate(px, rail + 0.71, pz));
  }
  // A stone channel leads the rain through the Ma'akeh on the south, away from the court.
  k.slab(m.shish, x - 0.24, x + 0.24, roof, roof + 0.1, z1 - 0.56, z1 + 1.15);
  k.slab(m.shish, x - 0.36, x + 0.36, roof - 0.16, roof, z1 + 0.46, z1 + 1.15);
  for (const e of signs) k.slab(m.shish, x + e * 0.3 - 0.06, x + e * 0.3 + 0.06, roof, roof + 0.36, z1 + 0.02, z1 + 1.15);
  // The bath, with a rim of marble and steps into the water.
  const [bx0, bx1, bz0, bz1] = [x - 1.6, x + 4.2, z - 2.8, z + 2.8];
  k.ring(m.shish, bx0, bx1, bz0, bz1, 0.35, y, y + 1.5);
  k.add(w.water, new THREE.PlaneGeometry(bx1 - bx0, bz1 - bz0).rotateX(-Math.PI / 2).translate(mid(bx0, bx1), y + 1.2, z), false);
  // Carved marble inlet spout on the SW corner where the Ein Eitam aqueduct (Amas HaMayim, Yoma 31a) feeds the mikveh.
  k.slab(m.shish, x0 - 0.15, bx0 + 0.55, y + 1.38, y + 1.62, z + 1.65, z + 2.55);
  for (const dz of [1.65, 2.40]) k.slab(m.shish, x0 - 0.15, bx0 + 0.55, y + 1.62, y + 1.98, z + dz, z + dz + 0.15);
  k.add(w.water, new THREE.PlaneGeometry(bx0 + 0.50 - x0, 0.60).rotateX(-Math.PI / 2).translate(mid(x0, bx0 + 0.50), y + 1.72, z + 2.10), false);
  // Shimmering vertical water cascade pouring from the marble spout into the mikveh pool (y + 1.72 -> y + 1.20).
  k.add(w.water, new THREE.PlaneGeometry(0.46, 0.54).rotateY(Math.PI / 2).translate(bx0 + 0.52, y + 1.46, z + 2.10), false);
  fine(w, 'tevilah-linen', 45, (kit) => {
    // A sheet of linen hangs between him and the people. Yoma 3:4.
    kit.rod(m.cedar, [x - 2.6, y + 4.6, z0 + t], [x - 2.6, y + 4.6, z1 - t], 0.07);
    kit.slab(m.linen, x - 2.64, x - 2.56, y + 0.9, y + 4.56, z + 0.4, z + 3.6);
    for (let i = 0; i < 3; i++) kit.slab(m.shish, x - 2.0 - i * 0.4, x - 1.95, y, y + 1.2 - i * 0.4, z - 2.6, z - 1);
    for (let i = 0; i < 3; i++) kit.slab(m.linen, x + 0.2 + i * 1.3, x + 1.1 + i * 1.3, y + 1.5, y + 1.75, bz1, bz1 + 0.35);
  });
}

/**
 * Amas HaMayim — unified Ein Eitam water system feeding Beis HaTevilah by pure gravity flow
 * (Yoma 31a: "Ein Eitam stands 23 amos higher than the Azarah floor"; Mikva'os 4:1; Rambam Mikva'os 6:1).
 * Enters Har HaBayis via Wilson's Arch / Sha'ar Kiponus (north-flank outer portal + inner settling
 * chamber), runs underground across the western esplanade beneath a flush ashlar cover-stone trace
 * (leaving the Western Stoa, sacred 500x500 border, and Soreg unobstructed), rises inside an engaged
 * stone siphon riser tower (silon avanim) at the SW Azarah corner, and runs along a true gravity-sloped
 * corbeled conduit on the southern Azarah wall straight into Beis HaTevilah's marble inlet spout.
 */
function einEitamAqueduct(w: Workshop, azarahWestX: number, tevilahWestX: number, southWallOuterZ: number, wallTop: number): void {
  const { kit: k, m } = w;
  const tevilahY = wallTop + 0.9; // Matches beisHaTevilah(w, -20, wallTop + 0.9, HALF + T / 2)
  const zMid = southWallOuterZ - 1.5 + 2.10; // HALF + T / 2 + 2.10 = 71.10 (exact spout water center)
  const z0 = zMid - 0.62; // 70.48
  const z1 = zMid + 0.62; // 71.72
  const innerHalf = 0.30; // 0.60 inner water channel width matching spout
  const parapetT = (z1 - z0 - 2 * innerHalf) * 0.5; // 0.32
  const riserEastX = azarahWestX + 3.2; // -161.8 (clears south pilaster at x = -160 -> -161.5..-158.5)
  const stoneEndX = tevilahWestX - 0.15; // -25.55 (butts flush to spout stone start x0 - 0.15)
  const conduitLen = stoneEndX - riserEastX;
  const waterLen = tevilahWestX - riserEastX; // butts flush to spout water at x0 = -25.40
  const gradeDrop = 0.28; // ~0.2% downhill gravity flow eastwards from riser to mikveh

  const slopedBox = (mat: THREE.Material, x0: number, x1: number, y0W: number, y1W: number, y0E: number, y1E: number, za: number, zb: number): void => {
    const geo = new THREE.BoxGeometry(x1 - x0, 1, zb - za);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getX(i) + (x1 - x0) * 0.5) / (x1 - x0);
      const isTop = pos.getY(i) > 0;
      const y = isTop ? lerp(y1W, y1E, t) : lerp(y0W, y0E, t);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.translate(mid(x0, x1), 0, mid(za, zb));
    k.add(mat, geo);
  };

  // 1. Gravity-sloped corbeled stone conduit along the southern Azarah wall crest (riserEastX -> tevilahWestX).
  const bedBotE = tevilahY + 1.12; // 48.02 (cleanly above wall coping at 46.9)
  const bedTopE = tevilahY + 1.62; // 48.52 (flush with spout floor top)
  const curbTopE = tevilahY + 1.98; // 48.88 (flush with spout curb top)
  const copeTopE = curbTopE + 0.16; // 49.04
  const waterE = tevilahY + 1.72; // 48.62 (flush with spout water)

  slopedBox(m.limestone, riserEastX, stoneEndX, bedBotE + gradeDrop, bedTopE + gradeDrop, bedBotE, bedTopE, z0, z1);
  slopedBox(m.limestone, riserEastX, stoneEndX, bedTopE + gradeDrop, curbTopE + gradeDrop, bedTopE, curbTopE, z0, z0 + parapetT);
  slopedBox(m.limestone, riserEastX, stoneEndX, bedTopE + gradeDrop, curbTopE + gradeDrop, bedTopE, curbTopE, z1 - parapetT, z1);
  slopedBox(m.shish, riserEastX, stoneEndX, curbTopE + gradeDrop, copeTopE + gradeDrop, curbTopE, copeTopE, z0 - 0.06, z0 + parapetT + 0.04);
  slopedBox(m.shish, riserEastX, stoneEndX, curbTopE + gradeDrop, copeTopE + gradeDrop, curbTopE, copeTopE, z1 - parapetT - 0.04, z1 + 0.06);

  // Moulded stone corbel brackets every ~8 amos seating the sloped conduit onto the south Azarah wall.
  const corbelCount = Math.max(2, Math.round(conduitLen / 8));
  for (let i = 0; i <= corbelCount; i++) {
    const t = i / corbelCount;
    const cx = lerp(riserEastX + 2.0, stoneEndX - 1.5, t);
    const localBedBot = lerp(bedBotE + gradeDrop, bedBotE, (cx - riserEastX) / conduitLen);
    k.slab(m.limestone, cx - 0.45, cx + 0.45, localBedBot - 1.55, localBedBot, southWallOuterZ - 0.04, z1 - 0.08);
    k.slab(m.shish, cx - 0.52, cx + 0.52, localBedBot - 0.30, localBedBot, southWallOuterZ - 0.04, z1 + 0.04);
  }

  // Flowing Ein Eitam spring water inside the sloped open trough meeting the marble spout flush.
  const waterGeo = new THREE.PlaneGeometry(waterLen, z1 - z0 - 2 * parapetT);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.getAttribute('position');
  for (let i = 0; i < wPos.count; i++) {
    const t = (wPos.getX(i) + waterLen * 0.5) / waterLen;
    wPos.setY(i, lerp(waterE + gradeDrop, waterE, t));
  }
  wPos.needsUpdate = true;
  waterGeo.computeVertexNormals();
  waterGeo.translate(mid(riserEastX, tevilahWestX), 0, zMid);
  k.add(w.water, waterGeo, false);

  // 2. SW Azarah Wall Hydraulic Siphon Riser Tower (silon avanim) rising to crest headbox (Castellum).
  const rx0 = azarahWestX; // -165.0
  const rx1 = riserEastX; // -161.8
  const rz0 = southWallOuterZ; // 70.5
  const rz1 = southWallOuterZ + 2.0; // 72.5
  const rMidX = mid(rx0, rx1);
  // Grounded stone foundation from y = 0 through the Chel steps + stepped marble plinth at Chel top.
  k.slab(m.limestone, rx0 - 0.15, rx1 + 0.15, 0, 6.0, rz0 - 0.05, rz1 + 0.15);
  k.slab(m.shish, rx0 - 0.25, rx1 + 0.25, 6.0, 6.8, rz0 - 0.05, rz1 + 0.25);
  // Dressed limestone pier shaft rising cleanly to the crest headbox base.
  const headBaseY = 48.6;
  k.slab(m.limestone, rx0, rx1, 6.8, headBaseY, rz0, rz1 - 0.1);
  for (const sy of [16.0, 30.0]) {
    k.slab(m.shish, rx0 - 0.16, rx1 + 0.16, sy - 0.45, sy + 0.35, rz0 - 0.04, rz1 + 0.08);
  }
  // Cornice band matching the Azarah wall crest.
  k.slab(m.shish, rx0 - 0.22, rx1 + 0.22, wallTop - 1.2, wallTop - 0.6, rz0 - 0.04, rz1 + 0.12);
  k.slab(m.shish, rx0 - 0.32, rx1 + 0.32, wallTop - 0.6, wallTop, rz0 - 0.04, rz1 + 0.22);
  // Engaged vertical interlocking stone siphon pipe drum + collar rings along the south face.
  const pipeZ = rz1 - 0.15;
  k.add(m.limestone, new THREE.CylinderGeometry(0.62, 0.62, 40.5, 10).translate(rMidX, 27.0, pipeZ));
  for (let cy = 7.0; cy <= 46.5; cy += 4.0) {
    k.add(m.shish, new THREE.CylinderGeometry(0.84, 0.84, 0.48, 10).translate(rMidX, cy, pipeZ));
  }
  // Open-topped marble pressure headbox (Castellum) with east weir notch aligned to z ∈ [70.80, 71.40].
  const headTopY = 49.85;
  k.slab(m.shish, rx0 - 0.14, rx1 + 0.04, headBaseY - 0.25, headBaseY, rz0 - 0.08, rz1 + 0.12);
  k.ring(m.shish, rx0 - 0.08, rx1, rz0 - 0.02, rz1 + 0.04, 0.34, headBaseY, headTopY, {
    e: [{ a: zMid - innerHalf, b: zMid + innerHalf, y0: headBaseY, y1: waterE + gradeDrop + 0.26 }],
  });
  k.add(
    w.water,
    new THREE.PlaneGeometry(rx1 - rx0 - 0.6, rz1 - rz0 - 0.6).rotateX(-Math.PI / 2).translate(mid(rx0, rx1), waterE + gradeDrop + 0.04, mid(rz0, rz1)),
    false,
  );

  // 3. Outer & Inner Sha'ar Kiponus / Wilson's Arch Water Intake (north flank of Wilson's Arch).
  const { wilson } = HERODIAN_AMOS;
  const wf = new Face(k, [wilson[0], 0, wilson[1]], HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI);
  // Outer carved marble portal receiving BOTH the open Lower Aqueduct (u = -13.6) and stone siphon (u = -15.7).
  const pU0 = -16.9, pU1 = -12.1;
  wf.box(m.limestone, pU0, pU1, 0, 4.9, -0.35, 1.35);
  wf.cut(m.shish, archedOutline(pU0 - 0.15, pU1 + 0.15, 0, 5.1, [{ c: mid(pU0, pU1), r: 1.9, spring: 2.3 }]), 1.15, 1.55, 10);
  wf.box(m.shish, pU0 - 0.25, pU1 + 0.25, 5.1, 5.55, -0.25, 1.72);
  wf.box(m.dark, -16.4, -12.6, 0.45, 3.6, 0.95, 1.25);

  // Inner settling & distribution chamber (d = -11.2..-5.60, clear of stoa columns at d = -14 & -24).
  const cu0 = -15.8, cu1 = -11.4, cd0 = -11.2, cd1 = -5.6;
  wf.box(m.limestone, cu0, cu1, 0, 0.55, cd0, cd1);
  wf.box(m.limestone, cu0, cu0 + 0.55, 0.55, 4.6, cd0, cd1);
  wf.box(m.limestone, cu1 - 0.55, cu1, 0.55, 4.6, cd0, cd1);
  wf.box(m.limestone, cu0, cu1, 0.55, 4.6, cd0, cd0 + 0.55);
  wf.box(m.limestone, cu0, cu1, 0.55, 4.6, cd1 - 0.55, cd1);
  wf.box(m.shish, cu0 - 0.15, cu1 + 0.15, 4.6, 4.95, cd0 - 0.15, cd1 + 0.15);
  // Bronze-grated arched wall inlet on the inner Western Wall face.
  wf.cut(m.dark, archedOutline(mid(cu0, cu1) - 1.35, mid(cu0, cu1) + 1.35, 0.55, 3.55, []), cd1 - 0.65, cd1 - 0.45, 8);
  for (let gu = mid(cu0, cu1) - 1.0; gu <= mid(cu0, cu1) + 1.01; gu += 0.4) {
    wf.box(m.darkBronze, gu - 0.05, gu + 0.05, 0.55, 3.3, cd1 - 0.68, cd1 - 0.52);
  }
  // Open spring-water settling basin & heavy stone siphon manifold elbow plunging into the esplanade deck.
  wf.add(
    w.water,
    new THREE.PlaneGeometry(cu1 - cu0 - 1.2, 2.4).rotateX(-Math.PI / 2).translate(mid(cu0, cu1), 2.50, mid(cd1 - 0.6, cd1 - 3.0)),
    false,
  );
  wf.add(m.limestone, new THREE.CylinderGeometry(0.75, 0.85, 2.3, 10).translate(mid(cu0, cu1) - 0.35, 1.15, -9.55));
  wf.add(m.shish, new THREE.CylinderGeometry(1.0, 1.0, 0.36, 10).translate(mid(cu0, cu1) - 0.35, 2.12, -9.55));

  // 4. Flush esplanade subterranean conduit cover-stone trace (zero visual/walking obstruction).
  const traceSpanEW = (x0: number, x1: number, z: number): void => {
    k.slab(m.ashlar, x0, x1, 0.015, 0.06, z - 1.2, z + 1.2);
    for (let x = x0 + 9; x < x1 - 6; x += 18) {
      k.slab(m.shish, x - 1.1, x + 1.1, 0.02, 0.072, z - 1.1, z + 1.1);
    }
  };
  const traceSpanNS = (x: number, z0: number, z1: number): void => {
    k.slab(m.ashlar, x - 1.2, x + 1.2, 0.015, 0.06, z0, z1);
    for (let z = z0 + 9; z < z1 - 6; z += 18) {
      k.slab(m.shish, x - 1.1, x + 1.1, 0.02, 0.072, z - 1.1, z + 1.1);
    }
  };
  // East leg from inner Kiponus chamber (-325.2) to siphon elbow (-188.0), pausing across the 500x500 curb [-251.4, -248.6].
  traceSpanEW(-325.2, -251.4, 203.2);
  traceSpanEW(-248.6, -188.0, 203.2);
  // North leg from (-188.0, 203.2) to 2.5 amos outside the Soreg (z = 83.0), passing beneath Soreg/Chel into the SW Azarah riser.
  traceSpanNS(-188.0, 83.0, 203.2);
  // East cistern feeder branch heading toward Bor HaGadol / Cistern #8 (well north of Huldah exit hoods).
  traceSpanEW(-188.0, -118.0, 203.2);
}

/**
 * The outside of the walls round the Azarah and Ezras Nashim: flat piers under a cornice, and gates with frames of marble. The floor of the Azarah is
 * higher than the ground before its gates in the north and the south, so steps lead up on both sides of each. The sources do not describe these steps.
 */
function courtFronts(w: Workshop, half: number, foot: number, azarah: { x0: number; x1: number; floor: number; top: number; gates: readonly (readonly [number, 1 | -1])[] }, nashim: { x0: number; x1: number; top: number }, stairs: readonly (readonly [number, number])[] = []): void {
  const { kit: k, m } = w;
  const piers = new Map<number, THREE.Matrix4[]>([[azarah.top, []], [nashim.top, []]]);
  const pier = (x: number, z: number, yaw: number, top: number): void => { piers.get(top)!.push(mx([x, foot, z], [0, yaw, 0])); };
  const cornice = (a: number, b: number, c: number, d: number, top: number): void => {
    for (const [lo, hi, jut] of [[1.2, 0.6, 0.3], [0.6, 0, 0.7]] as const) k.slab(m.shish, a - (a < azarah.x0 + 1 ? jut : 0), b + (b > nashim.x1 - 1 ? jut : 0), top - lo, top - hi, c < 0 ? c - jut : c, d > 0 ? d + jut : d);
  };
  const middle = mid(nashim.x0, nashim.x1);
  for (const s of signs) {
    const yaw = s > 0 ? SOUTH : NORTH;
    // Lishkas HaGazis, which stands on this side or on that one (see `azarahChambers`), and Beis HaMoked.
    const taken: readonly UV[] = s > 0 ? [[2, 24]] : [[2, 24], [MOKED.x0 - 1, MOKED.x1 + 1]];
    const free = (x: number): boolean => taken.every(([a, b]) => x < a || x > b) && !azarah.gates.some(([g, side]) => side === s && Math.abs(x - g) < 8);
    for (let x = -160; x <= 20; x += 10) if (free(x)) pier(x, s * half, yaw, azarah.top);
    // No pier where a stair rises along the wall, or in front of a door of the gallery.
    for (let i = -6; i <= 6; i++) if (i && !stairs.some(([a, b]) => middle + i * 10 + 1.5 > a && middle + i * 10 - 1.5 < b)) pier(middle + i * 10, s * half, yaw, nashim.top);
    const [c, d] = s > 0 ? [half - 0.1, half] : [-half, -half + 0.1];
    if (s > 0) cornice(azarah.x0, azarah.x1, c, d, azarah.top);
    else for (const [a, b] of [[azarah.x0, MOKED.x0], [MOKED.x1, azarah.x1]] as const) cornice(a, b, c, d, azarah.top);
    cornice(azarah.x1, nashim.x1, c, d, nashim.top);
  }
  for (let i = -6; i <= 6; i++) {
    pier(azarah.x0, i * 10, WEST, azarah.top);
    if (i) pier(nashim.x1, i * 10, EAST, nashim.top);
  }
  for (const [x, yaw, top] of [[azarah.x0, WEST, azarah.top], [nashim.x1, EAST, nashim.top]] as const) {
    const f = new Face(k, [x, top, 0], yaw);
    for (const [lo, hi, jut] of [[1.2, 0.6, 0.3], [0.6, 0, 0.7]] as const) f.box(m.shish, -half - jut, half + jut, -lo, -hi, -0.1, jut);
  }
  for (const [top, places] of piers) {
    const high = top - 1.2 - foot;
    const courtPierGeo = mergeGeometries([
      boss(2.6, high, 0.45),
      boss(3, 0.8, 0.7),
      boss(3, 0.6, 0.7).translate(0, high - 0.6, 0),
    ], false)!;
    for (const mat4 of places) k.add(m.shish, courtPierGeo.clone().applyMatrix4(mat4));
    courtPierGeo.dispose();
  }

  /** Two posts and a lintel with a cornice round an opening of 10 by 20. */
  const frame = (f: Face): void => {
    for (const s of signs) {
      f.box(m.shish, s * 5.8 - 0.8, s * 5.8 + 0.8, 0, 20, 0, 0.55);
      f.box(m.shish, s * 5.8 - 1, s * 5.8 + 1, 0, 1, 0, 0.8);
    }
    f.box(m.shish, -7, 7, 20, 21.8, 0, 0.65);
    f.box(m.shish, -7.6, 7.6, 21.8, 22.5, 0, 1.1);
  };
  for (const [x, s] of azarah.gates) {
    const f = new Face(k, [x, azarah.floor, s * half], s > 0 ? SOUTH : NORTH);
    frame(f);
    for (const e of signs) f.box(m.gold, e < 0 ? -5 : 0.05, e < 0 ? -0.05 : 5, 0, 20, 0, 0.14);
    for (const y of [0.4, 6.6, 13, 19.2]) f.box(m.gold, -5, 5, y, y + 0.35, 0.14, 0.3);
    // A landing before the gate, and half an amah up and half an amah on for each step, as for all steps of the Mikdash. Middos 2:3.
    const rise = Math.round((azarah.floor - foot) * 2) - 1;
    f.box(m.limestone, -5.4, 5.4, -azarah.floor + 1, 0, 0, 4.4);
    for (const e of signs) {
      for (let i = 0; i < rise; i++) f.box(m.limestone, Math.min(e * (5.4 + 0.5 * i), e * (5.9 + 0.5 * i)), Math.max(e * (5.4 + 0.5 * i), e * (5.9 + 0.5 * i)), -azarah.floor + 1, -0.5 * (i + 1), 0, 4.4);
      // A parapet that follows the flight.
      const [a, b, c] = [5.4, 5.4 + 0.5 * rise, -0.5 * (rise + 1)];
      f.cut(m.limestone, polygon([[e * a, -0.5], [e * a, 1.5], [e * b, c + 2], [e * b, c - 1]]), 3.95, 4.4);
      f.cut(m.shish, polygon([[e * a, 1.5], [e * a, 1.75], [e * (b + 0.2), c + 2.2], [e * (b + 0.2), c + 1.95]]), 3.8, 4.55);
    }
    f.box(m.limestone, -5.4, 5.4, 0, 1.5, 3.95, 4.4);
    f.box(m.shish, -5.6, 5.6, 1.5, 1.75, 3.8, 4.55);
  }
  for (const s of signs) frame(new Face(k, [middle, foot, s * half], s > 0 ? SOUTH : NORTH));
  frame(new Face(k, [nashim.x1, foot, 0], EAST));
}

/** A rectangle on the plan: x0, x1, z0, z1. */
type Sheet = readonly [x0: number, x1: number, z0: number, z1: number];
const grown = ([a, b, c, d]: Sheet, by: number): Sheet => [a - by, b + by, c - by, d + by];

/** A level sheet with openings through it, cut into blocks that do not overlap. */
function pierced(kit: Kit, mat: THREE.Material, [x0, x1, z0, z1]: Sheet, lo: number, hi: number, holes: readonly Sheet[]): void {
  const cuts = [z0, ...holes.flatMap(([, , c, d]) => [c, d]).filter((z) => z > z0 && z < z1), z1].sort((p, q) => p - q);
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1]!, cuts[i]!];
    if (b - a < 1e-6) continue;
    let west = x0;
    for (const [from, to] of holes.filter(([, , c, d]) => c < mid(a, b) && d > mid(a, b)).sort((p, q) => p[0] - q[0])) {
      if (from > west) kit.slab(mat, west, Math.min(from, x1), lo, hi, a, b);
      west = Math.max(west, to);
    }
    if (west < x1) kit.slab(mat, west, x1, lo, hi, a, b);
  }
}

/**
 * The five amos above a storey (Middos 4:6, Beis HaBechirah 4:3): the Kiyor, an amah; Beis Dilfa, two amos that are hollow but
 * for the bearers; the Tikrah of cedar, an amah; and the Ma'azivah of lime, an amah, which is the floor or the roof above.
 * Each opening has a lining of stone from the bottom to the top, so that no hollow shows in its sides.
 */
function ceilingAssembly(kit: Kit, m: Mats, area: Sheet, y: number, holes: readonly Sheet[] = []): void {
  const rim = 1, skin = 0.12;
  const inner = grown(area, -rim);
  const lined = holes.map((hole) => grown(hole, skin));
  // The edge, an amah thick, hides the layers from outside.
  kit.ring(m.shish, ...inner, rim, y, y + 5);
  for (const [a, b, c, d] of holes) kit.ring(m.shish, a, b, c, d, skin, y, y + 5);
  pierced(kit, m.shish, inner, y, y + 1, lined);
  // Bearers of stone across the hollow, 5 amos apart.
  const spans = Math.max(2, Math.round((inner[1] - inner[0]) / 5));
  for (let i = 1; i < spans; i++) {
    const x = lerp(inner[0], inner[1], i / spans);
    pierced(kit, m.limestone, [x - 0.4, x + 0.4, inner[2], inner[3]], y + 1, y + 3, lined);
  }
  // Beams with a gap between them, and boards on the beams.
  const beams = Math.round((inner[1] - inner[0]) / 2);
  const pitch = (inner[1] - inner[0]) / beams;
  for (let i = 0; i < beams; i++) {
    const x = inner[0] + (i + 0.5) * pitch;
    pierced(kit, m.cedar, [x - pitch * 0.3, x + pitch * 0.3, inner[2], inner[3]], y + 3, y + 3.6, lined);
  }
  pierced(kit, m.cedar, inner, y + 3.6, y + 4, lined);
  pierced(kit, m.lime, inner, y + 4, y + 5, lined);
}

/** The outline of a building on the plan as [x, z], in the order that has the building on the right hand of who walks along it. */
type Outline = readonly UV[];

/**
 * One profile swept round an outline with mitred corners. Its points are [out of the line, height]. They go up on the outside
 * and come down on the inside.
 */
function swept(kit: Kit, mat: THREE.Material, outline: Outline, profile: readonly UV[], uv = true): void {
  const n = outline.length;
  const normals = outline.map(([x, z], i) => {
    const [a, b] = outline[(i + 1) % n]!;
    const length = Math.hypot(a - x, b - z);
    return [(b - z) / length, (x - a) / length] as const;
  });
  const corner = (i: number, [d, y]: UV): V3 => {
    const [x, z] = outline[i % n]!;
    const [p, q] = [normals[(i + n - 1) % n]!, normals[i % n]!];
    const t = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [x + t * (p[0] + q[0]), y, z + t * (p[1] + q[1])];
  };
  const at: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 1; j < profile.length; j++) {
    const [a, b, c, d] = [corner(i, profile[j - 1]!), corner(i + 1, profile[j - 1]!), corner(i + 1, profile[j]!), corner(i, profile[j]!)];
    at.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  geo.computeVertexNormals();
  kit.add(mat, geo, uv);
}

/** Standing prism over an outline on the plan. */
function standing(kit: Kit, mat: THREE.Material, outline: Outline, lo: number, hi: number): void {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  kit.add(mat, new THREE.ExtrudeGeometry(shape, { depth: hi - lo, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, lo, 0));
}

/**
 * The top of the roof of the Heichal: the Ma'akeh of 3 amos, and Koleh Orev above it, one blade of iron "like a sword", an
 * amah high, all the way round (Middos 4:6, Shabbos 90a).
 */
function roofEdge(kit: Kit, m: Mats, iron: THREE.Material, outline: Outline, y: number): void {
  // The ma'akeh with its foot and its coping. A gilded band runs under the coping.
  for (const [mat, d, lo, hi] of [[m.shish, 0.5, 0, 0.4], [m.shish, 0.35, 0.4, 2.65], [m.gold, 0.4, 2.45, 2.65], [m.shish, 0.5, 2.65, 3]] as const) {
    swept(kit, mat, outline, [[-d, y + lo], [d, y + lo], [d, y + hi], [-d, y + hi], [-d, y + lo]]);
  }
  const edge = [[0.2, 3], [0.2, 3.08], [0.09, 3.16], [0.075, 3.6], [0, 4]] as const;
  swept(kit, iron, outline, [...edge, ...edge.slice(0, -1).reverse().map(([d, h]) => [-d, h] as const)].map(([d, h]) => [d, y + h]), false);
}

/** R' Yehudah (Middos 4:6): +1-amah raised parapet band (4 amos total) + lifted gold coping & Kaleh Orev ring. */
function roofEdgeExtraOne(kit: Kit, m: Mats, iron: THREE.Material, outline: Outline, y: number): void {
  for (const [mat, d, lo, hi] of [[m.shish, 0.38, 3, 3.65], [m.gold, 0.43, 3.45, 3.65], [m.shish, 0.52, 3.65, 4]] as const) {
    swept(kit, mat, outline, [[-d, y + lo], [d, y + lo], [d, y + hi], [-d, y + hi], [-d, y + lo]]);
  }
  const edge = [[0.2, 4], [0.2, 4.08], [0.09, 4.16], [0.075, 4.6], [0, 5]] as const;
  swept(kit, iron, outline, [...edge, ...edge.slice(0, -1).reverse().map(([d, h]) => [-d, h] as const)].map(([d, h]) => [d, y + h]), false);
}

// Middos 4:2–7. Keep the existing footprint. The chamber heights, opening sizes
// and tread spacing illustrate the route. All coordinates are in amos.
function sheniChambers(w: Workshop, u: number, ceiling: number, roof: number): void {
  const { kit: k, m } = w;
  const { startX, endX, steps, z0, z1, aliyahY } = ERA_LAYOUT.bayis_sheni.mesibah;
  const door = (center: number, y: number): Hole => ({ a: center - 1.25, b: center + 1.25, y0: y, y1: y + 6 });
  const span = (side: number, a: number, b: number): [number, number] => side < 0 ? [-b, -a] : [a, b];
  // A horizontal deck with a through opening, including its four exposed reveals.
  const deck = (kit: Kit, mat: THREE.Material, x0: number, x1: number, lo: number, hi: number,
    a: number, b: number, x: number, z: number, half = 1): void => {
    kit.slab(mat, x0, x - half, lo, hi, a, b);
    kit.slab(mat, x + half, x1, lo, hi, a, b);
    kit.slab(mat, x - half, x + half, lo, hi, a, z - half);
    kit.slab(mat, x - half, x + half, lo, hi, z + half, b);
  };
  const tier = (ceiling - u) / 3;
  w.variant('sheni-taim-row', true, () => {
    const vk = w.kit;
    for (let level = 0; level < 3; level++) {
      const y = u + level * tier, top = y + tier;
      const width = 5 + level;
      for (const side of signs) {
        const ne = side < 0 && level === 0;
        const [a, b] = span(side, 22 - width, 22);
        // The northeast room has five ways out, including the wicket in the Ulam wall.
        vk.wall(m.wave, 'x', -140, -73, ...span(side, 10, 22 - width), y, top, ne ? [door(-76, u)] : []);
        vk.wall(m.wave, 'x', -146, -73, ...span(side, 22, 27), y, top, ne ? [door(-76, u)] : []);
        for (let i = 0; i < 5; i++) {
          const x = -139 + i * 13.2;
          if (i) vk.wall(m.shish, 'z', a, b, x - 0.45, x + 0.45, y, top, [door(side * 19.5, y)]);
          if (level < 2) deck(vk, m.cedar, x, x + 13.2, top - 0.45, top, a, b, x + 4, side * 20.5);
        }
        vk.wall(m.shish, 'z', a, b, -140, -139, y, top, [door(side * 19.5, y)]);
        vk.slab(m.wave, -151, -73, y, top, ...span(side, 30, 35));
        vk.slab(m.wave, -151, -146, y, top, ...span(side, 22, 30));
      }
      // West wall and the eight rooms behind it. Both ends open into the side ranges.
      const west = -140 - width;
      vk.slab(m.wave, -140, -134, y, top, -10, 10);
      vk.slab(m.wave, -151, west, y, top, -22, 22);
      const rooms = level === 2 ? 2 : 3;
      for (let i = 0; i < rooms; i++) {
        const z = -22 + i * 44 / rooms;
        if (i) vk.wall(m.shish, 'x', west, -140, z - 0.45, z + 0.45, y, top, [door(-142.5, y)]);
        if (level < 2) deck(vk, m.cedar, west, -140, top - 0.45, top, z, z + 44 / rooms, -143.5, z + 4);
      }
    }
  });
  // Rambam nested Ta'im (BHB 4:5/10, PM Middos 4:3 fol. 293r): 5 parallel hollow spaces (6/6/5/3/5 = 25)
  // × 3 storeys = 15 N + 15 S + 8 W (3/3/2) = 38 Ta'im, plus exterior Yetzi'im galleries (5/6/7 inside |z| <= 42).
  w.variant('sheni-taim-nested', false, () => {
    const vk = w.kit;
    const wt = 0.8;
    const skins = [10, 16, 22, 27, 30, 35] as const;
    for (let level = 0; level < 3; level++) {
      const y = u + level * tier, top = y + tier;
      for (const side of signs) {
        const north = side < 0;
        // Thin parallel dividing walls (0.8 thick) enclosing the 5 nested spaces per side.
        for (const [idx, zPos] of skins.entries()) {
          const zLo = zPos - (idx === 0 || idx === 5 ? 0 : wt / 2);
          const zHi = zPos + (idx === 0 || idx === 5 ? 0 : wt / 2);
          const wallLo = idx === 0 ? 10 : idx === 5 ? 35 - wt : zLo;
          const wallHi = idx === 0 ? 10 + wt : idx === 5 ? 35 : zHi;
          const xStart = idx <= 1 ? -140 : idx <= 3 ? -146 : -151;
          const gaps: Hole[] = [];
          if (north && level === 0) {
            if (idx === 0) gaps.push(door(-100, y), door(-76, y)); // pishpesh walk at x=-100 (BHB 4:6) + NE link
            if (idx === 1) gaps.push(door(-100, y), door(-76, y));
            if (idx === 2 || idx === 3) gaps.push(door(-76, y));
          } else if (north && level === 1) {
            // Five-door middle-storey cell above Mesibah (x ∈ [-86, -73], z ∈ [-30, -27], BHB 4:11, PM 4:3).
            if (idx === 0 || idx === 1 || idx === 2 || idx === 3) gaps.push(door(-76, y));
          }
          vk.wall(m.wave, 'x', xStart, -73, ...span(side, wallLo, wallHi), y, top, gaps);
        }
        // Horizontal cedar ceiling decks between storeys (leaving Mesibah ramp & 5-door cell hatches open).
        if (level < 2) {
          for (const [a0, b0] of [[10.8, 15.6], [16.4, 21.6], [22.4, 26.6], [30.4, 34.2]] as const) {
            vk.slab(m.cedar, -140, -73, top - 0.35, top, ...span(side, a0, b0));
          }
          if (north && level === 1) {
            // Middle-storey 5-door cell ceiling deck pierced by 2×2 lul hatch at (-79.5, -28.5).
            deck(vk, m.cedar, -86, -73, top - 0.35, top, -30, -27, -79.5, -28.5, 1.0);
          } else if (!north) {
            vk.slab(m.cedar, -140, -73, top - 0.35, top, 27, 30);
          }
        }
        // Middle-storey 5-door cell west divider with door at z = -28.5.
        if (north && level === 1) {
          vk.wall(m.shish, 'z', -30, -27, -86.4, -85.6, y, top, [door(-28.5, y)]);
          // Floor deck with stair hatch down to the Mesibah ramp at (-80, -28.5).
          deck(vk, m.cedar, -86, -73, y - 0.35, y, -30, -27, -80, -28.5, 1.0);
        }
        // Exterior Yetzi'im galleries (5 / 6 / 7 amos wide, |z| ∈ [35, 40/41/42], strictly inside TAPER.west - 5 = 42).
        const yWidth = 5 + level;
        const [ya, yb] = span(side, 35, 35 + yWidth);
        vk.slab(m.shish, -151, -73, y, y + 0.3, ya, yb);
        if (level < 2) {
          vk.slab(m.cedar, -150.2, -73, top - 0.35, top, ya, yb);
        }
        // Thin stone setback posts carrying the galleries.
        for (const px of [-148, -131, -112, -93, -75]) {
          vk.slab(m.limestone, px - 0.4, px + 0.4, y, top, ...span(side, 35 + yWidth - 0.55, 35 + yWidth));
        }
      }
      // West nested Ta'im (x ∈ [-151, -134], 6 + 6 + 5 = 17 amos): 3 on levels 0 & 1, 2 on level 2 (= 8 cells total).
      vk.wall(m.wave, 'z', -10, 10, -134.8, -134, y, top);
      vk.wall(m.wave, 'z', -16, 16, -140.4, -139.6, y, top);
      vk.wall(m.wave, 'z', -22, 22, -146.4, -145.6, y, top);
      if (level < 2) {
        vk.wall(m.wave, 'z', -27, 27, -151, -150.2, y, top);
        vk.slab(m.cedar, -150.2, -146.4, top - 0.35, top, -22, 22);
      }
      if (level < 2) {
        vk.slab(m.cedar, -145.6, -140.4, top - 0.35, top, -16, 16);
        vk.slab(m.cedar, -139.6, -134.8, top - 0.35, top, -10, 10);
      }
    }
  });
  // Ascend from the northeast room. The top treads pass through an opening in the ceiling.
  const run = (startX - endX) / steps, rise = (aliyahY - u) / steps;
  for (let i = 0; i < steps; i++) {
    const x = startX - i * run;
    k.slab(m.shish, x - run, x, u + i * rise - 0.4, u + (i + 1) * rise, z0, z1);
  }
  w.roof(rk => {
    // Ceiling and upper floor, pierced above the stair and above the Devir (workmen's hatches).
    const lul = (side: number): Sheet => [-125.3, -122.7, side * 5 - 1.3, side * 5 + 1.3];
    const { gold } = w.store.room;
    const hatch: Sheet = [endX, -125, z0, z1];
    ceilingAssembly(rk, m, [-151.6, -72.4, -35.6, 35.6], ceiling, [hatch, ...signs.map(lul)]);
    // Gold under the Kiyor of the Devir, and inside the two openings as far as the floor above.
    pierced(rk, gold, [-134, -114, -10, 10], ceiling - 0.2, ceiling, signs.map(lul));
    for (const side of signs) rk.ring(gold, ...grown(lul(side), -0.04), 0.04, ceiling - 0.2, aliyahY);
    // The gutter and the pipe of Beis Horadas HaMayim, which go on below.
    rk.cyl(m.limestone, -76, ceiling, 29.55, 0.42, roof - ceiling - 0.4, 14);
    rk.lathe(m.limestone, -76, roof - 0.4, 29.2, [[0.42, 0], [0.9, 0.46], [0.9, 0.62], [0.72, 0.62], [0.3, 0.2], [0, 0.2]], 18, true);

    // Leave a 40-amah-high Aliyah, with a south-facing door, and a passage
    // from the head of the Mesibah around the west and along the south.
    const high = roof - 5;
    rk.slab(m.wave, -151, -146, aliyahY, high, -35, 35);
    for (const side of signs) rk.slab(m.wave, -146, -73, aliyahY, high, ...span(side, 30, 35));
    rk.slab(m.wave, -141, -73, aliyahY, high, -27, -10);
    rk.slab(m.wave, -141, -134, aliyahY, high, -10, 10);
    rk.wall(m.wave, 'x', -141, -73, 10, 27, aliyahY, high, [door(-85, aliyahY)]);
    rk.slab(m.wave, -73, -67, aliyahY, high, -50, 50);
    for (const side of signs) rk.slab(m.wave, -67, -51, aliyahY, high, ...span(side, 45, 50));
    rk.slab(m.wave, -56, -51, aliyahY, high, -45, 45);
    // The projecting ends distinguish the area above the Devir.
    for (let i = -9; i <= 9; i++) rk.slab(m.cedar, -114, -113, aliyahY, aliyahY + 0.4, i - 0.18, i + 0.18);
    // Two upper Parochos in the Aliyah directly above the Amah Traksin divider (Klei HaMikdash 7:16–19).
    // Preserves opposite-end folding (outer open south +Z, inner open north -Z) and lifts with Sanctuary Cutaway.
    w.about('thirteen_parochos', () => {
      const upperTop = high - 0.6;
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.outerX, aliyahY + 0.05, upperTop, 9.7, 1, 1, { tiers: 2, depth: 0.26 });
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.innerX, aliyahY + 0.05, upperTop, 9.7, -1, -1, { tiers: 2, depth: 0.26 });
      for (const px of [AMAH_TRAKSIN.outerX, AMAH_TRAKSIN.innerX]) {
        rk.rod(m.gold, [px, upperTop + 0.12, -9.85], [px, upperTop + 0.12, 9.85], 0.12, 10);
      }
    });
    // Two cedar poles beside the door lead to the roof opening.
    for (const side of signs) rk.cyl(m.cedar, -87.5 + side * 0.85, aliyahY, 28.5, 0.14, roof - aliyahY + 1);
    ceilingAssembly(rk, m, [-151, -73, -35, 35], high, [[-88.9, -86.1, 27.1, 29.9]]);
    ceilingAssembly(rk, m, [-73, -51, -50, 50], high);
    rk.ring(m.lime, -88.9, -86.1, 27.1, 29.9, 0.3, roof, roof + 1);
    rk.slab(m.cedar, -89.2, -85.8, roof + 1, roof + 1.25, 26.2, 27.1);
    workmensBox(rk, m, [-124, aliyahY, 5]);
  });
  // Beis Horadas HaMayim, three amos between the cells and the outer wall in the south, took down the water of the roof
  // (Middos 4:7). A pipe of stone, and a gutter that falls toward the west. The fittings are illustrative.
  const trough = new Face(k, [0, 0, 27], SOUTH);
  trough.cut(m.limestone, polygon([[-146, u], [-73, u], [-73, u + 1], [-146, u + 0.25]]), 0, 3);
  for (const [d0, d1] of [[0, 0.8], [2.2, 3]] as const) trough.cut(m.shish, polygon([[-146, u + 0.2], [-73, u + 0.95], [-73, u + 1.5], [-146, u + 0.75]]), d0, d1);
  k.cyl(m.limestone, -76, u + 1.9, 29.55, 0.42, ceiling - u - 1.9, 14);
}

/**
 * The closed box in which the workmen went down to mend the Devir, so that they should not feast their eyes on it (Middos 4:5,
 * Beis HaBechirah 4:13). It hangs from a beam above the southern opening, open only toward the wall.
 */
function workmensBox(k: Kit, m: Mats, [x, y, z]: V3): void {
  const half = 0.9, foot = y + 1.2, high = 3, t = 0.12, beam = y + 8.4;
  k.slab(m.cedar, x - half, x + half, foot, foot + t, z - half, z + half);
  k.slab(m.cedar, x - half, x + half, foot + high - t, foot + high, z - half, z + half);
  k.slab(m.cedar, x - half, x + half, foot + t, foot + high - t, z - half, z - half + t);
  for (const s of signs) k.slab(m.cedar, s < 0 ? x - half : x + half - t, s < 0 ? x - half + t : x + half, foot + t, foot + high - t, z - half + t, z + half);
  // Four ropes from its corners go to one crossbeam on two posts, which stand clear of the opening.
  for (const s of signs) {
    k.slab(m.cedar, x - 0.22, x + 0.22, y, beam, z + s * 2.6 - 0.22, z + s * 2.6 + 0.22);
    k.slab(m.cedar, x - 0.9, x + 0.9, y, y + 0.3, z + s * 2.6 - 0.35, z + s * 2.6 + 0.35);
    for (const e of signs) k.rod(m.rope, [x + e * (half - 0.1), foot + high, z + s * (half - 0.1)], [x + e * 0.16, beam + 0.05, z + s * 0.5], 0.05, 6);
    k.add(m.rope, new THREE.TorusGeometry(0.34, 0.06, 6, 18).translate(x, beam + 0.25, z + s * 0.5), false);
  }
  k.slab(m.cedar, x - 0.25, x + 0.25, beam, beam + 0.5, z - 3.1, z + 3.1);
}

/** Between the 100 amos of the front and the 94 at the back, as a reconstruction of the Rambam's drawing to Middos 4:7. */
const TAPER = { east: 50, west: 47 } as const;

/**
 * The flanks of a House that narrows little by little toward the west, like a lion (Commentary to Middos 4:7, Beis HaBechirah
 * 4:5). The House within keeps its own walls. The Rambam gives no width for the west.
 */
function taperedFlanks(kit: Kit, m: Mats, stage: 'lower' | 'upper', base: number, u: number, ceiling: number, roof: number): void {
  const [x0, x1, inner, t] = [-151, -73, 35, 5];
  const { east, west } = TAPER;
  const wallAt = (x: number): number => lerp(west, east, (x - x0) / (x1 - x0));
  for (const s of signs) {
    const side = (pts: readonly UV[]): Outline => {
      const turned = pts.map(([x, z]): UV => [x, s * z]);
      return s > 0 ? turned : turned.reverse();
    };
    const whole = side([[x0, inner], [x0, west], [x1, east], [x1, inner]]);
    const long = side([[x0, west - t], [x0, west], [x1, east], [x1, east - t]]);
    const [lo, hi] = stage === 'lower' ? [u, ceiling] : [ceiling, roof - 5];
    standing(kit, m.wave, long, lo, hi);
    kit.slab(m.wave, x0, x0 + t, lo, hi, s < 0 ? -(west - t) : inner, s < 0 ? -inner : west - t);
    if (stage === 'lower') standing(kit, m.limestone, whole, base, u);
    else {
      standing(kit, m.shish, whole, roof - 5, roof - 1);
      standing(kit, m.lime, whole, roof - 1, roof);
    }
    // Cross-walls carry the roof between the House and the long wall.
    for (const x of [-131, -112, -93]) kit.slab(m.limestone, x - 0.5, x + 0.5, lo, hi, s < 0 ? -(wallAt(x) - t) : inner, s < 0 ? -inner : wallAt(x) - t);
  }
}

function buildSheni(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Sheni');
  const interiorMats = w.m;
  const exteriorKachal = (() => {
    const src = interiorMats.kachal as THREE.MeshStandardMaterial;
    const copy = w.ownMaterial(copyProgram(src.clone(), src));
    copy.name = 'sheni-exterior-kachal';
    copy.userData = { ...src.userData };
    copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
    const tile = ROOM_TILES.get(src);
    if (tile) ROOM_TILES.set(copy, tile);
    return copy;
  })();
  w.onShittah((opts) => {
    const twoStones = opts.herodianMarbleCourses === 'two_stones';
    const src = twoStones ? store.library.avneiShish : store.library.avneiKachal;
    if (exteriorKachal.map === src.map && exteriorKachal.color.equals(src.color)) return;
    exteriorKachal.color.copy(src.color);
    exteriorKachal.map = src.map;
    exteriorKachal.normalMap = src.normalMap;
    exteriorKachal.roughnessMap = src.roughnessMap;
    exteriorKachal.aoMap = src.aoMap;
    exteriorKachal.roughness = src.roughness;
    exteriorKachal.needsUpdate = true;
  });
  const exteriorMats: Mats = {
    ...interiorMats,
    shish: w.noPointLights(interiorMats.shish),
    limestone: w.noPointLights(interiorMats.limestone),
    pave: w.noPointLights(interiorMats.pave),
    bronze: w.noPointLights(interiorMats.bronze),
    kachal: exteriorKachal,
    marmora: w.noPointLights(interiorMats.marmora),
    wave: w.noPointLights(interiorMats.wave),
  };
  w.m = exteriorMats;
  // The ashlar of the great walls has courses of 1.15 m. In a room 5 m wide each stone would be as high as a man's chest, so
  // the small upper rooms have the same maps at half the size: dressed courses of 0.575 m, with stones 1.45 m long.
  const wallStone = exteriorMats.limestone as THREE.MeshStandardMaterial;
  const chamberStone = w.ownMaterial(copyProgram(wallStone.clone(), wallStone));
  chamberStone.name = 'sheni-chamber-ashlar';
  chamberStone.userData = { ...wallStone.userData, tileMeters: [5.8, 4.6] };
  ROOM_TILES.set(chamberStone, [5.8, 4.6]);
  const chamberMats: Mats = { ...exteriorMats, limestone: chamberStone };
  const { kit: k, m } = w;
  const { room } = store;
  const L = ERA_LAYOUT.bayis_sheni;
  const lv = L.levels;
  const sr = L.soreg;
  const az = L.azarah;
  const nz = L.nashim;
  const HALF = az.halfWidth; // 67.5
  const T = 3; // wall thickness
  const wallTop = lv.kohanim + 30; // the high walls of the Azarah
  const nashimTop = lv.nashim + 25;
  const eastTop = lv.yisrael + 22;
  const court = lv.kohanim + 0.04;

  w.courts = [
    { x0: az.x0, x1: az.x1, half: HALF, tops: { w: wallTop, n: wallTop, s: wallTop, e: eastTop }, gates: [{ x: az.x1, z: 0, half: 5 }] },
    { x0: nz.x0, x1: nz.x1, half: HALF, tops: { w: eastTop, n: nashimTop, s: nashimTop, e: nashimTop }, gates: [[nz.x0, 0], [nz.x1, 0], [mid(nz.x0, nz.x1), HALF], [mid(nz.x0, nz.x1), -HALF]].map(([x, z]) => ({ x: x!, z: z!, half: 5 })) },
  ];

  // --- Har HaBayis: full Herodian retaining enclosure (~488 × 280 m) + delineated 500 × 500 square ---
  w.about('herodian_retaining_enclosure', () => {
    herodianPlatformAndWalls(w);
    sacredBoundaryDelineation(w);
    wallPiers(w);
  });
  w.about('har_habayis', () => {
    stoas(w);
    w.about('herod_vs_ezra_renovation', () => {
      royalStoa(w);
    });
    w.about('herodian_retaining_enclosure', () => {
      antonia(w);
    });
    w.about('sheni_chuldah_gates', () => {
      herodianChuldahGates(w);
    });
    w.about('robinsons_arch_excavations', () => robinsonsArch(w));
    w.about('sheni_kiponus_gate', () => {
      kiponusGate(w);
    });
    w.about('barclays_gate', () => barclaysGate(w));
    w.about('warrens_gate', () => warrensGate(w));
    w.about('western_stone_tunnel', () => westernStoneMasterCourse(w));
    w.about('trumpeting_place_stone', () => beisHaTekiah(w));
    w.about('eastern_wall_straight_joint', () => easternWallStraightJoint(w));
    w.about('se_herodian_vaults_stables', () => seHerodianVaults(w));
    w.about('cistern_8_great_sea', () => cistern8GreatSea(w));
    w.about('sheni_tadi_gate', () => tadiGate(w, workOfHerod(m), {
      at: [HERODIAN_AMOS.tadi[0], 0, HERODIAN_AMOS.tadi[1]],
      yaw: HERODIAN_WALLS_AMOS.northYaw + Math.PI,
      stepDrop: Math.max(8, Math.round((-terrainHeightAt(HERODIAN_WORLD_METERS.tadi[0], HERODIAN_WORLD_METERS.tadi[1] - 18) + 1.0) / AMAH)),
    }));
    w.about('sheni_shushan_gate', () => shushanGate(w, workOfHerod(m), {
      at: [HERODIAN_AMOS.shushan[0], 0, HERODIAN_AMOS.shushan[1]],
      yaw: HERODIAN_WALLS_AMOS.eastYaw + Math.PI,
      stepDrop: 84,
    }));
  });

  // --- Chel, steps and Soreg ----------------------------------------------------------------
  const wx0 = az.x0 - T;
  const wx1 = nz.x1 + T;
  const wz = HALF + T;
  const gallery = ezrasNashimGallery(nz.x0, nz.x1, HALF, lv.nashim);
  w.about('sheni_soreg_chel', () => {
    for (let i = 0; i < 12; i++) {
      const d = 6 - 0.5 * i;
      k.slab(m.limestone, wx0 - d, wx1 + d, 0.035, 0.5 * (i + 1), -wz - d, wz + d);
    }
    // Tiferes Yisrael (Middos 2:3): 12-step dressed marble flights wrapping along the North & South Chel terrace perimeter
    // ascending to the N & S Ezras Nashim and Azarah gate approaches with stepped cheek balustrades.
    w.variant('sheni-chel-steps-wrap', false, () => {
      const ck = w.kit;
      const stepShish = w.noPointLights(m.shish);
      const stepMarmora = w.noPointLights(m.marmora);
      const nashimGx = mid(nz.x0, nz.x1);
      for (const s of signs) {
        // Continuous 12-step marble cladding along the North & South Chel terrace perimeter (slightly proud to avoid z-fighting).
        for (let i = 0; i < 12; i++) {
          const dOuter = 6.22 - 0.5 * i;
          const dInner = Math.max(0.02, dOuter - 0.56);
          const yBot = Math.max(0.05, 0.5 * i + 0.04);
          const yTop = 0.5 * (i + 1) + 0.06;
          const z0 = s < 0 ? -wz - dOuter : wz + dInner;
          const z1 = s < 0 ? -wz - dInner : wz + dOuter;
          const mat = i % 4 === 3 ? stepMarmora : stepShish;
          ck.slab(mat, wx0 - dOuter, wx1 + dOuter, yBot, yTop, z0, z1);
        }
        // Monumental projecting 12-step axial marble stair flights & stepped cheek walls at the N & S Nashim & Azarah gates.
        const gateAxes = s < 0 ? [nashimGx, -50, -20] : [nashimGx, -80, -50, -20];
        for (const gx of gateAxes) {
          const halfW = gx === nashimGx ? 5.8 : 5.4;
          for (let i = 0; i < 12; i++) {
            const d0 = 7.4 - 0.6 * i;
            const d1 = d0 - 0.64;
            const yTop = 0.5 * (i + 1) + 0.10;
            const z0 = s < 0 ? -wz - d0 : wz + d1;
            const z1 = s < 0 ? -wz - d1 : wz + d0;
            ck.slab(i % 3 === 2 ? stepMarmora : stepShish, gx - halfW, gx + halfW, 0.04, yTop, z0, z1);
            // Stepped marble cheek walls following the tread slope cleanly on both flanks
            for (const e of signs) {
              const cx0 = gx + e * (halfW + 0.35) - 0.35;
              const cx1 = cx0 + 0.70;
              ck.slab(stepShish, cx0, cx1, 0.04, yTop + 0.85, z0, z1);
              ck.slab(stepMarmora, cx0 - 0.06, cx1 + 0.06, yTop + 0.85, yTop + 1.02, z0 - 0.04, z1 + 0.04);
            }
          }
          // Terminal marble newel piers at the foot of each north/south Chel flight
          for (const e of signs) {
            const nx = gx + e * (halfW + 0.38);
            const nzFoot = s * (wz + 7.55);
            ck.slab(stepShish, nx - 0.45, nx + 0.45, 0.04, 1.85, nzFoot - 0.45, nzFoot + 0.45);
            ck.slab(stepMarmora, nx - 0.54, nx + 0.54, 1.85, 2.08, nzFoot - 0.54, nzFoot + 0.54);
          }
        }
      }
    });
    w.variant('sheni-soreg-limestone', true, () => {
      soreg(w, sr.x0, sr.x1, -sr.halfWidth, sr.halfWidth, { mat: m.limestone, mesh: 0.9, bar: 0.1, post: 0.46, breaches: 'repaired' });
    });
    w.variant('sheni-soreg-wood', false, () => {
      soreg(w, sr.x0, sr.x1, -sr.halfWidth, sr.halfWidth, { mat: w.noPointLights(m.cedar), mesh: 0.9, bar: 0.08, post: 0.36, breaches: 'repaired' });
    });
    // Rambam (Beis HaBechirah 5:3): 10-amah-high vertical limestone Chel rampart wall just inside the Soreg,
    // leaving the eastern 12-step entrance gate (|z| <= 10) and N/S Nashim gates wide open.
    w.variant('sheni-chel-rampart', false, () => {
      const rk = w.kit;
      const wallStone = w.noPointLights(m.limestone);
      const copingStone = w.noPointLights(m.shish);
      const rT = 1.8;
      const rH = 10;
      const rx0 = sr.x0 + 1.2;
      const rx1 = sr.x1 - 1.2;
      const rz = sr.halfWidth - 1.2;
      const nashimGx = mid(nz.x0, nz.x1);
      const nsOpen: Hole[] = [{ a: nashimGx - 6, b: nashimGx + 6, y0: 0, y1: rH + 2 }];
      const eastOpen: Hole[] = [{ a: -10, b: 10, y0: 0, y1: rH + 2 }];
      // North & South rampart runs
      for (const s of signs) {
        const [c0, c1] = s < 0 ? [-rz, -rz + rT] : [rz - rT, rz];
        rk.wall(wallStone, 'x', rx0, rx1, c0, c1, 0, rH, nsOpen);
        rk.wall(copingStone, 'x', rx0 - 0.12, rx1 + 0.12, c0 - 0.12, c1 + 0.12, rH, rH + 0.45, nsOpen);
        // Dressed marble portal piers framing the N/S openings
        for (const e of signs) {
          const px = nashimGx + e * 6.5;
          rk.slab(copingStone, px - 0.55, px + 0.55, 0, rH + 1.1, c0 - 0.18, c1 + 0.18);
        }
        // Stepped battlements along the N/S crest
        for (let x = rx0 + 2; x <= rx1 - 2; x += 3.2) {
          if (Math.abs(x - nashimGx) < 7.2) continue;
          rk.slab(wallStone, x - 0.85, x + 0.85, rH + 0.45, rH + 1.25, c0 + 0.15, c1 - 0.15);
        }
      }
      // West rampart run (continuous behind Azarah)
      rk.slab(wallStone, rx0, rx0 + rT, 0, rH, -rz + rT, rz - rT);
      rk.slab(copingStone, rx0 - 0.12, rx0 + rT + 0.12, rH, rH + 0.45, -rz + rT, rz - rT);
      for (let z = -rz + 3.5; z <= rz - 3.5; z += 3.2) {
        rk.slab(wallStone, rx0 + 0.15, rx0 + rT - 0.15, rH + 0.45, rH + 1.25, z - 0.85, z + 0.85);
      }
      // East rampart run with wide-open eastern 12-step entrance gate (z ∈ [-10, +10])
      rk.wall(wallStone, 'z', -rz + rT, rz - rT, rx1 - rT, rx1, 0, rH, eastOpen);
      rk.wall(copingStone, 'z', -rz + rT, rz - rT, rx1 - rT - 0.12, rx1 + 0.12, rH, rH + 0.45, eastOpen);
      for (const s of signs) {
        const pz = s * 10.6;
        rk.slab(copingStone, rx1 - rT - 0.22, rx1 + 0.22, 0, rH + 1.4, pz - 0.65, pz + 0.65);
      }
      for (let z = -rz + 3.5; z <= rz - 3.5; z += 3.2) {
        if (Math.abs(z) < 11.4) continue;
        rk.slab(wallStone, rx1 - rT + 0.15, rx1 - 0.15, rH + 0.45, rH + 1.25, z - 0.85, z + 0.85);
      }
    });
  });

  // --- Ezras Nashim: 135 × 135, four corner chambers, gallery ----------------------------------
  w.about('sheni_ezras_nashim', () => {
    // Lower sub-slab 0.45 amah below finished paving top so distance depth precision never z-fights.
    const nashimSub = lv.nashim - 0.41;
    const nashimLishkoHoles = [nz.x0, nz.x1 - 40].flatMap((x) =>
      [[-HALF, -HALF + 40], [HALF - 40, HALF]].map(([z0, z1]): Sheet => [x + 0.8, x + 39.2, z0! + 0.8, z1! - 0.8]),
    );
    k.slab(m.limestone, nz.x0, nz.x1, 0, nashimSub, -HALF, HALF);
    for (const s of signs) k.slab(m.limestone, nz.x0, wx1, 0, lv.nashim, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz);
    k.slab(m.limestone, nz.x1, wx1, 0, lv.nashim, -HALF, HALF);
    pierced(k, m.pave, [nz.x0, nz.x1, -HALF, HALF], nashimSub, lv.nashim + 0.04, nashimLishkoHoles);
    const nashimGate = (c: number): Hole => ({ a: c - 5, b: c + 5, y0: lv.nashim, y1: lv.nashim + 20 });
    const gx = mid(nz.x0, nz.x1);
    // High in the north and south walls, the doors from the stairs outside to the gallery (sill level with its floor, 6.4 high).
    const galleryDoors = (side: -1 | 1): Hole[] => gallery.doors.filter((door) => door.side === side)
      .map(({ x }): Hole => ({ a: x - GALLERY.doorHalf, b: x + GALLERY.doorHalf, y0: lv.nashim + GALLERY.lift, y1: lv.nashim + GALLERY.lift + GALLERY.doorHigh }));
    k.wall(m.limestone, 'x', nz.x0, wx1, -wz, -HALF, 0, nashimTop, [nashimGate(gx), ...galleryDoors(-1)]);
    k.wall(m.limestone, 'x', nz.x0, wx1, HALF, wz, 0, nashimTop, [nashimGate(gx), ...galleryDoors(1)]);
    k.wall(m.limestone, 'z', -HALF, HALF, nz.x1, wx1, 0, nashimTop, [nashimGate(0)]);
    for (const s of signs) k.slab(m.shish, nz.x0, wx1 + 0.3, nashimTop - 0.12, nashimTop + 0.8, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    k.slab(m.shish, nz.x1 - 0.3, wx1 + 0.3, nashimTop - 0.12, nashimTop + 0.8, -HALF + 0.3, HALF - 0.3);
    // Etzim and Nezirim in the east, Metzora'im and Shemanim in the west.
    for (const x of [nz.x1 - 40, nz.x0]) {
      chamber(w, x, x + 40, -HALF, -HALF + 40, lv.nashim, 10.4, 's', 'open');
      chamber(w, x, x + 40, HALF - 40, HALF, lv.nashim, 10.4, 'n', 'open');
    }
    // Wood for the altar in Lishkas HaEtzim, in the north-east corner.
    const logs: THREE.Matrix4[] = [];
    const rng = seededRandom(77);
    for (let pile = 0; pile < 4; pile++) {
      for (let i = 0; i < 28; i++) {
        const [row, col] = [Math.floor(i / 7), i % 7];
        const px = nz.x1 - 33 + pile * 6.4 + (col + (row % 2) * 0.5) * 0.62;
        logs.push(mx([px, lv.nashim + 0.35 + row * 0.54, -HALF + 14 + rng() * 0.5], [Math.PI / 2, 0, rng() * 0.08], [0.28 + rng() * 0.05, 3.6 + rng() * 0.5, 0.28 + rng() * 0.05]));
      }
    }
    batch(w, m.cedar, new THREE.CylinderGeometry(1, 1.06, 1, 9), logs, 'etzim-logs', { far: [{ shape: new THREE.CylinderGeometry(1, 1.06, 1, 5).toNonIndexed(), from: 34 }], shadow: null });
    // Each pile throws the shadow of one block.
    w.cast([block(4.4, 2.2, 3.8)], range(4).map((pile) => mx([nz.x1 - 31 + pile * 6.4, lv.nashim + 1.1, -HALF + 14.25])));
    galleries(w, gallery, nz.x0, nz.x1, HALF, lv.nashim);
    galleryStairs(w, gallery, HALF, lv.nashim);
    lishkos(w, nz.x0, nz.x1, HALF, lv.nashim);
    // Shekalim 6:1–2: distinctive slightly raised gold-bordered white shish memorial flagstone inside NE Lishkas HaEtzim (Dir HaEtzim).
    w.variant('sheni-dir-haetzim-flagstone', false, () => {
      const dk = w.kit;
      const fy = lv.nashim + 0.06;
      const fx = nz.x1 - 20; // 143, open floor south of sorting tables inside NE Lishkas HaEtzim
      const fz = -HALF + 30; // -37.5, clear of doorway (-27.5) & tables (-49.5)
      const fGold = w.noPointLights(m.gold);
      dk.slab(m.marmora, fx - 1.75, fx + 1.75, fy, fy + 0.06, fz - 1.75, fz + 1.75);
      dk.slab(m.shish, fx - 1.60, fx + 1.60, fy + 0.06, fy + 0.14, fz - 1.60, fz + 1.60);
      // Raised crisp inlaid gold perimeter frame & inner memorial stone tablet.
      dk.ring(fGold, fx - 1.44, fx + 1.44, fz - 1.44, fz + 1.44, 0.14, fy + 0.11, fy + 0.168);
      dk.slab(m.shish, fx - 1.08, fx + 1.08, fy + 0.14, fy + 0.172, fz - 1.08, fz + 1.08);
      for (const sx of signs) {
        for (const sz of signs) {
          dk.sph(fGold, fx + sx * 1.38, fy + 0.175, fz + sz * 1.38, 0.085, 8, 0.55);
        }
      }
    });
    // Ezras Kohanim (Middos 2:5): interior carved limestone bay divider partitions with twin secondary arch portals inside all 4 corner chambers.
    w.variant('sheni-nashim-dual-bays', false, () => {
      const bk = w.kit;
      const fy = lv.nashim + 0.06;
      const partH = 9.0;
      const rArch = 2.8;
      const springY = 5.0;
      const bayDividers: readonly (readonly [x0: number, x1: number, zMid: number])[] = [
        [nz.x1 - 39.2, nz.x1 - 0.8, -44.5], // NE Lishkas HaEtzim (clear of tables/logs & Dir HaEtzim flagstone)
        [nz.x1 - 39.2, nz.x1 - 0.8, 55.5],  // SE Lishkas HaNezirim (clear of 5 cauldron hearths)
        [nz.x0 + 0.8, nz.x0 + 39.2, -38.5], // NW Lishkas HaMetzora'im (clear of mikveh & benches)
        [nz.x0 + 0.8, nz.x0 + 39.2, 38.8],  // SW Beis Shemaniya (between measure table & jar racks)
      ];
      for (const [bx0, bx1, bz] of bayDividers) {
        const span = bx1 - bx0;
        const cx = mid(bx0, bx1);
        const halfSpan = span / 2;
        const face = new Face(bk, [cx, fy, bz - 0.4], SOUTH);
        const arches: Bay[] = [
          { c: -10, r: rArch, spring: springY },
          { c: 10, r: rArch, spring: springY },
        ];
        face.cut(m.limestone, archedOutline(-halfSpan, halfSpan, 0, partH, arches), 0, 0.8, 10);
        for (const a of arches) {
          for (const d0 of [-0.14, 0.80]) {
            face.cut(m.shish, archRing(a.c, a.spring, a.r, a.r + 0.48), d0, d0 + 0.14, 10);
            for (const s of signs) {
              face.box(m.shish, a.c + s * (a.r + 0.24) - 0.24, a.c + s * (a.r + 0.24) + 0.24, 0, a.spring, d0, d0 + 0.14);
            }
          }
        }
        bk.slab(m.shish, bx0, bx1, fy + partH, fy + partH + 0.34, bz - 0.52, bz + 0.52);
      }
    });
  });
  // Rashi (Sukkah 51b) & Tiferes Yisrael: 4-side full perimeter G'zuztra completing the west side continuously
  // from the existing NW/SW corner chamber balconies at exact GALLERY.lift (y = 18.45) in matching cedar bleachers & columns.
  w.variant('sheni-nashim-west-gallery', false, () => {
    const gk = w.kit;
    const { deep, lift, corner } = GALLERY;
    const y = lv.nashim + lift;
    const west = nz.x0 + corner;
    const north = HALF - corner;
    const inset = deep - 0.15;
    const westCols: THREE.Matrix4[] = [];
    const westBalusters: THREE.Matrix4[] = [];
    const addWestRun = (
      length: number,
      at: (u: number, d: number) => V3,
      rail: readonly [number, number],
      bleacherFrom: number,
      back: readonly [number, number] | null,
      postSpans: readonly (readonly [number, number])[],
    ): void => {
      const box = (mat: THREE.Material, u0: number, u1: number, d0: number, d1: number, lo: number, hi: number): void => {
        const [a, b] = [at(u0, d0), at(u1, d1)];
        gk.slab(mat, Math.min(a[0], b[0]), Math.max(a[0], b[0]), y + lo, y + hi, Math.min(a[2], b[2]), Math.max(a[2], b[2]));
      };
      box(m.cedar, 0, length, 0, deep, 0.1, 0.45);
      box(m.cedar, rail[0], rail[1], deep, deep + 0.3, 0.1, 0.44);
      box(m.cedar, rail[0], rail[1], deep - 0.45, deep + 0.15, -0.75, -0.25);
      for (let i = 0; i < 3; i++) box(m.cedar, bleacherFrom, length, 0, 4.2 - 1.3 * i, 0.45 + 0.6 * i, 1.05 + 0.6 * i);
      box(m.cedar, rail[0], rail[1], deep - 0.05, deep + 0.17, 1.95, 2.12);
      box(m.cedar, rail[0], rail[1], deep - 0.02, deep + 0.14, 0.45, 0.58);
      for (let u = rail[0] + 0.35; u < rail[1]; u += 0.7) {
        const p = at(u, deep + 0.06);
        westBalusters.push(mx([p[0], y + 0.58, p[2]]));
      }
      if (back) {
        for (let u = back[0] + 1; u < back[1]; u += 3.5) box(m.limestone, u - 0.25, u + 0.25, -0.55, 0.15, -1.25, -0.3);
        box(m.cedar, back[0], back[1], -0.1, 0.12, 3.2, 3.37);
        for (let u = back[0] + 0.35; u < back[1]; u += 0.7) {
          const p = at(u, 0.01);
          westBalusters.push(mx([p[0], y + 2.27, p[2]], [0, 0, 0], [1, 0.68, 1]));
        }
      }
      for (const [p0, p1] of postSpans) {
        const n = Math.max(1, Math.round((p1 - p0) / 8.5));
        for (let i = 0; i <= n; i++) {
          const p = at(lerp(p0, p1, n ? i / n : 0), inset);
          westCols.push(mx([p[0], lv.nashim, p[2]]));
        }
      }
    };
    w.about('sheni_ezras_nashim', () => {
      for (const s of signs) {
        // 1. Run westward along the inner face of the NW/SW corner chamber (joining west-chamber at x = west + deep to nz.x0).
        const runLen = (west + deep) - nz.x0;
        const doorCenter = (west + deep) - (nz.x0 + 20);
        addWestRun(
          runLen,
          (u, d): V3 => [west + deep - u, 0, s * (north - d)],
          [0, runLen - inset],
          deep,
          [deep, runLen],
          [[deep + 0.8, doorCenter - 4.2], [doorCenter + 4.2, runLen - inset]],
        );
        // 2. Turn along the west Nikanor wall from |z| = north - deep inward to |z| = 14.5 (clear of the 15 semicircular steps & musicians).
        const wingLen = (north - deep) - 14.5;
        addWestRun(
          wingLen,
          (u, d): V3 => [nz.x0 + d, 0, s * (north - deep - u)],
          [0, wingLen],
          0,
          null,
          [[0.5, wingLen - 1]],
        );
        // Return handrail at the inner Nikanor-side exposed end (|z| = 14.5).
        const zEnd = s * 14.5;
        gk.slab(m.cedar, nz.x0, nz.x0 + deep, y + 1.95, y + 2.12, zEnd - 0.08, zEnd + 0.08);
        for (let d = 1.8; d < deep; d += 0.7) gk.slab(m.cedar, nz.x0 + d - 0.06, nz.x0 + d + 0.06, y + 0.45, y + 1.95, zEnd - 0.06, zEnd + 0.06);
      }
      batch(w, m.limestone, dressed(w, columnGeometry(11.25, 0.5)), westCols, 'west-gallery-columns', {
        far: [{ shape: dressed(w, plainColumn(11.25, 0.5)), from: 26 }, { shape: dressed(w, plainColumn(11.25, 0.5, 6)), from: 50 }],
      });
      const baluster = new THREE.LatheGeometry([[0.05, 0], [0.085, 0.12], [0.05, 0.3], [0.095, 0.62], [0.05, 1.0], [0.08, 1.25], [0.05, 1.38]].map(([r, h]) => new THREE.Vector2(r, h)), 7);
      batch(w, m.cedar, baluster, westBalusters, 'west-gallery-balusters', {
        far: [{ shape: new THREE.CylinderGeometry(0.07, 0.07, 1.38, 3, 1, true).translate(0, 0.69, 0).toNonIndexed(), from: 18 }],
        cluster: 12,
        shadow: null,
      });
    });
  });
  // Perimeter cedar cloister shed roofs lining the inside of the 4 corner chambers (Kit.ring grows OUTWARD from the inner skywell
  // [x + 8.8, x + 31.2] × [z0c + 8.8, z1c - 8.8] by t = 8.0, landing flush inside [x + 0.8, x + 39.2] with zero outer overhang).
  w.variant('sheni-nashim-chambers-roof', false, () => {
    const rk = w.kit;
    const ry = lv.nashim + 10.4;
    w.about('sheni_ezras_nashim', () => {
      for (const x of [nz.x0, nz.x1 - 40]) {
        for (const [z0c, z1c] of [[-HALF, -HALF + 40], [HALF - 40, HALF]] as const) {
          rk.ring(m.cedar, x + 8.8, x + 31.2, z0c + 8.8, z1c - 8.8, 8.0, ry, ry + 0.55);
          rk.ring(m.shish, x + 8.8, x + 31.2, z0c + 8.8, z1c - 8.8, 0.5, ry + 0.55, ry + 0.92);
        }
      }
    });
  });
  for (const s of signs) w.person(`usher-${s}`, [nz.x1 - 3.4, lv.nashim + 0.04, s * 7.4], WEST);

  // --- Fifteen curved steps, half a threshing floor, up to the Nikanor gate. Middos 2:5 --------
  w.about('sheni_nikanor_fifteen_steps', () => {
    w.variant('sheni-nikanor-convex', true, () => {
      fifteenSteps(w.kit, m.shish, m.marmora, nz.x0, lv.nashim);
    });
    w.variant('sheni-nikanor-concave', false, () => {
      fifteenStepsConcave(w.kit, m.shish, m.marmora, nz.x0, lv.nashim);
    });
  });
  // The Levi'im of Simchas Beis HaSho'evah, with harps, on both sides of the way up.
  const singers = [[3, [26, 46, 66, 84]], [8, [28, 52, 78]], [12, [40, 72]]] as const;
  const contacts: THREE.Matrix4[] = [];
  let voice = 0;
  for (const [i, angles] of singers) {
    // The marble lip projects 0.05 amah. The soles extend about 0.12 behind the
    // ankle and 0.25 in front, so centre the footprint, not the ankle, on the tread.
    const tread = 6 + 0.5 * (15 - i) + 0.05 - 0.25;
    const r = tread - 0.065;
    const y = lv.nashim + 0.5 * i;
    for (const angle of angles) {
      for (const s of signs) {
        const a = (s * angle * Math.PI) / 180;
        const yaw = Math.PI / 2 - a;
        w.person(`music-${s}-${voice % 4}`, [nz.x0 + r * Math.cos(a), y, r * Math.sin(a)], yaw);
        contacts.push(mx([nz.x0 + tread * Math.cos(a), y, tread * Math.sin(a)], [0, yaw, 0]));
      }
      voice++;
    }
  }
  // The pale treads lose all contact cues with shadows disabled. Keep each
  // soft footprint inside its own half-amah tread, even on the tightest arc.
  const contact = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(0.64, 1, 0.23);
  const rgba = new THREE.BufferAttribute(new Float32Array(contact.attributes.position!.count * 4), 4);
  rgba.setW(0, 0.65);
  contact.setAttribute('color', rgba);
  const shade = w.ownMaterial(new THREE.MeshBasicMaterial({
    name: 'Nikanor contact shade', vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  batch(w, shade, contact, contacts, 'nikanor-singer-contacts', { shadow: null });

  // --- Azarah: floors, steps between the courts, walls ---------------------------------------
  w.about('azarah', () => {
    azarahAmahChannel(w, az.x0, az.x0 - T, HALF, HALF + T, lv.kohanim, court, m.limestone, m.pave, true);
    kipinUndercroft(w, -66, -24, 26, 40, 14.6);
    borHaGadolCistern(w, -11, 5, 26, 42);
    // Two instrument rooms below the pavement, each served by two arches (Middos 2:6).
    const rooms = signs.map((s) => ({ a: s * 20.5 - 5.5, b: s * 20.5 + 5.5, y0: lv.nashim, y1: lv.yisrael - 0.6 }));
    const yisSub = lv.yisrael - 0.41;
    k.slab(m.limestone, 14, 16, 0, yisSub, -HALF, HALF);
    for (const s of signs) k.slab(m.limestone, 14, az.x1, 0, lv.yisrael, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz);
    k.wall(m.limestone, 'z', -HALF, HALF, 16, az.x1, 0, yisSub, rooms);
    k.slab(m.pave, 14, az.x1, yisSub, lv.yisrael + 0.04, -HALF, HALF);
    k.slab(m.shish, az.x1, nz.x0, yisSub, lv.yisrael + 0.02, -5, 5);
    k.wall(m.limestone, 'z', -HALF, HALF, az.x0 - T, az.x0, 0, wallTop);
    const moked: Hole = { a: MOKED.x0 + 0.1, b: MOKED.x1 - 0.1, y0: 0, y1: 999 };
    const gazisGap: Hole = { a: 3.8, b: 22.2, y0: lv.kohanim, y1: lv.kohanim + 12.3 };
    k.wall(m.limestone, 'x', az.x0 - T, az.x1, -HALF - T, -HALF, 0, wallTop, [moked, gazisGap]);
    // Both walls are open at the place of Lishkas HaGazis. `azarahChambers` closes the one that it does not pass through.
    k.wall(m.limestone, 'x', az.x0 - T, az.x1, HALF, HALF + T, 0, wallTop, [gazisGap]);
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-HALF - T - 0.3, -HALF + 0.3] : [HALF - 0.3, HALF + T + 0.3];
      // Slight vertical overlap (wallTop - 0.12) seals the coping seam against interior altar fire light leaks at night.
      k.wall(m.shish, 'x', az.x0 - T - 0.3, az.x1, za, zb, wallTop - 0.12, wallTop + 0.9, s > 0 ? [] : [moked]);
    }
    k.slab(m.shish, az.x0 - T - 0.3, az.x0 + 0.3, wallTop - 0.12, wallTop + 0.9, -HALF + 0.3, HALF - 0.3);
  });
  w.about('inner_gates', () => courtFronts(w, HALF + T, lv.nashim,
    { x0: az.x0 - T, x1: az.x1, floor: lv.kohanim, top: wallTop, gates: [[-50, -1], [-20, -1], [-80, 1], [-50, 1], [-20, 1]] }, { x0: nz.x0, x1: wx1, top: nashimTop },
    gallery.stairs.map(({ landing, treads }): [number, number] => [Math.min(landing[0], ...treads.map(({ x }) => x[0])), Math.max(landing[1], ...treads.map(({ x }) => x[1]))])));
  // One step of an amah, and the three of the Duchan, each half an amah up and half an amah on. Middos 2:6, Beis HaBechirah 6:3.
  w.variant('duchan-r-eliezer', true, () => {
    w.about('duchan', () => {
      duchanSteps(w.kit, m.shish, 0, HALF);
      w.kit.slab(m.pave, 10, 11.5, lv.kohanim - 0.45, court, -HALF, HALF);
    });
  });
  // Tanna Kamma (Middos 2:6): solid masonry bridge across x ∈ [10, 14] (no chasm), central passage steps,
  // cedar Rashei Pisfasin divider beams, and raised cedar Levite choir platform with western inner steps ABOVE court.
  w.variant('duchan-tanna-kamma', false, () => {
    const vk = w.kit;
    w.about('duchan', () => {
      vk.slab(m.limestone, 10, 11.5, 0, lv.kohanim - 0.41, -HALF, HALF);
      vk.slab(m.pave, 10, 11.5, lv.kohanim - 0.41, court, -HALF, HALF);
      vk.slab(m.limestone, 11.5, 14.0, 0, lv.yisrael - 0.41, -HALF, HALF);
      vk.slab(m.pave, 11.5, 14.0, lv.yisrael - 0.41, lv.yisrael + 0.04, -HALF, HALF);
      for (const [x0, x1, topY] of [[13.2, 14.0, lv.yisrael + 0.85], [12.35, 13.2, lv.yisrael + 1.65], [11.5, 12.35, court]] as const) {
        vk.slab(m.shish, x0, x1, lv.yisrael, topY, -6, 6);
      }
      for (const s of signs) {
        const za = s < 0 ? -HALF + 2 : 6;
        const zb = s < 0 ? -6 : HALF - 2;
        for (let z = za + 1; z <= zb - 1; z += 4.5) {
          vk.slab(m.cedar, 13.55, 13.95, lv.yisrael, lv.yisrael + 1.25, z - 0.18, z + 0.18);
        }
        vk.slab(m.cedar, 13.65, 13.85, lv.yisrael + 0.95, lv.yisrael + 1.15, za, zb);
        vk.slab(m.limestone, 11.5, 13.3, lv.yisrael, court, za, zb);
        vk.slab(m.cedar, 10.6, 13.3, court, court + 1.5, za, zb);
        vk.slab(m.cedar, 10.1, 10.6, court, court + 1.0, za + 1, zb - 1);
        vk.slab(m.cedar, 9.6, 10.1, court, court + 0.5, za + 1, zb - 1);
      }
    });
  });
  // Six additional Azarah gate portals completing the 13 Azarah gates (Shekalim 6:3; Abba Yosi ben Chanan).
  w.variant('sheni-azarah-13-gates', false, () => {
    const vk = w.kit;
    w.about('thirteen_azarah_gates', () => {
      const gateGold = w.noPointLights(m.gold);
      const gateTrim = w.noPointLights(m.shish);
      const addNS = (x: number, s: 1 | -1): void => {
        const zf = s * HALF;
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          vk.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
        for (const d of signs) {
          out(gateGold, x + (d < 0 ? -4 : 0.06), x + (d < 0 ? -0.06 : 4), 0, 18, 0.16);
          out(gateTrim, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, 0, 18, 0.26);
        }
        out(gateTrim, x - 5.3, x + 5.3, 18, 20, 0.30);
        out(gateGold, x - 5.6, x + 5.6, 20, 21.1, 0.36);
      };
      const addEW = (xf: number, dir: 1 | -1, z: number): void => {
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          vk.slab(mat, Math.min(xf, xf + dir * d), Math.max(xf, xf + dir * d), court + lo, court + hi, a, b);
        for (const d of signs) {
          out(gateGold, z + (d < 0 ? -4 : 0.06), z + (d < 0 ? -0.06 : 4), 0, 18, 0.16);
          out(gateTrim, z + d * 4.6 - 0.5, z + d * 4.6 + 0.5, 0, 18, 0.26);
        }
        out(gateTrim, z - 5.3, z + 5.3, 18, 20, 0.30);
        out(gateGold, z - 5.6, z + 5.6, 20, 21.1, 0.36);
      };
      addNS(-112, -1); // 4th north gate
      addNS(-112, 1);  // 4th south gate
      addEW(az.x0 + 0.02, 1, -34); // west-north gate
      addEW(az.x0 + 0.02, 1, 34);  // west-south gate
      addEW(az.x1 - 0.02, -1, -34); // east-north Sha'ar HaChalifos / Upper gate
      addEW(az.x1 - 0.02, -1, 34);  // east-south Sha'ar HaChalifos / Yechonyah gate
    });
  });
  w.about('inner_gates', () => {
    // Three gates in the north and three in the south, with gilded doors in two leaves. Middos 2:3, 2:6.
    // Dedicated door-leaf material skips PCF self-shadowing to prevent diagonal shadow-acne moiré on the broad flat gold leaves.
    const goldGate = w.ownMaterial(copyProgram((m.gold as THREE.MeshStandardMaterial).clone(), m.gold as THREE.MeshStandardMaterial));
    goldGate.name = 'azarah-gold-gate';
    goldGate.defines = { ...goldGate.defines, TB_NO_POINT_LIGHTS: '' };
    // Smooth out the fine hammered normal map on broad flat gate leaves to eliminate diagonal ripple/moiré interference.
    goldGate.normalMap = null;
    goldGate.roughness = 0.28;
    goldGate.metalness = 0.92;
    goldGate.polygonOffset = true;
    goldGate.polygonOffsetFactor = -1;
    goldGate.polygonOffsetUnits = -2;
    goldGate.userData = { ...goldGate.userData, noReceiveShadow: true };
    const studs: THREE.Matrix4[] = [];
    for (const s of signs) {
      for (const x of [-80, -50, -20]) {
        if (s < 0 && x === MOKED.x) continue; // Beis HaMoked has its own gate
        const zf = s * HALF;
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          k.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
        for (const d of signs) {
          out(goldGate, x + (d < 0 ? -4 : 0.06), x + (d < 0 ? -0.06 : 4), 0, 18, 0.14);
          for (const [lo, hi] of [[0.5, 5.6], [6.4, 11.6], [12.4, 17.5]] as const) {
            const [a, b] = d < 0 ? [x - 3.6, x - 0.5] : [x + 0.5, x + 3.6];
            out(goldGate, a, b, lo, lo + 0.2, 0.20);
            out(goldGate, a, b, hi - 0.2, hi, 0.20);
            out(goldGate, a, a + 0.2, lo, hi, 0.20);
            out(goldGate, b - 0.2, b, lo, hi, 0.20);
            for (let i = 0; i < 4; i++) studs.push(mx([mid(a, b) - 1.2 + i * 0.8, court + lo - 0.35, zf - s * 0.17], [0, 0, 0], [1, 1, 0.6]));
          }
          // Stop jambs cleanly at 18.0 to meet the lintel (18..20, proud at 0.26) with zero coplanar overlap.
          out(goldGate, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, 0, 18.0, 0.24);
          k.add(m.gold, new THREE.TorusGeometry(0.34, 0.06, 8, 24).translate(x + d * 0.7, court + 5.9, zf - s * 0.26), false);
        }
        out(goldGate, x - 5.3, x + 5.3, 18, 20, 0.26);
        out(m.gold, x - 5.7, x + 5.7, 20, 20.5, 0.30);
      }
    }
    const azStudGeo = new THREE.SphereGeometry(0.14, 6, 4);
    for (const mat4 of studs) k.add(m.gold, azStudGeo.clone().applyMatrix4(mat4), false);
    azStudGeo.dispose();
  });
  // --- The gate of Nikanor, whose doors stayed of Corinthian bronze. Middos 2:3, Yoma 38a ------
  w.about('sheni_nikanor_doors', () => {
    const y = lv.yisrael + 0.02;
    const nikanorDoorMat = w.ownMaterial(copyProgram((m.bronze as THREE.MeshStandardMaterial).clone(), m.bronze as THREE.MeshStandardMaterial));
    nikanorDoorMat.name = 'era-nikanor-door-alloy';
    nikanorDoorMat.defines = { ...nikanorDoorMat.defines, TB_NO_POINT_LIGHTS: '' };
    const nikanorReliefMat = w.ownMaterial(copyProgram((m.nikanor as THREE.MeshStandardMaterial).clone(), m.nikanor as THREE.MeshStandardMaterial));
    nikanorReliefMat.name = 'era-nikanor-relief-alloy';
    nikanorReliefMat.defines = { ...nikanorReliefMat.defines, TB_NO_POINT_LIGHTS: '' };
    let nikanorAlloyMetalness = 0.90;
    let nikanorAlloyRoughness = 0.26;
    if (typeof store.library.linkClone === 'function') {
      store.library.linkClone('corinthianBronze', nikanorDoorMat, {
        preserveColor: true,
        preserveRoughness: true,
        onSync: (c) => {
          c.metalness = nikanorAlloyMetalness;
          c.roughness = nikanorAlloyRoughness;
        },
      });
    }
    void m.ready.then(() => {
      const src = m.nikanor as THREE.MeshStandardMaterial;
      if (src.map) nikanorReliefMat.map = src.map;
      if (src.normalMap) nikanorReliefMat.normalMap = src.normalMap;
      if (src.roughnessMap) nikanorReliefMat.roughnessMap = src.roughnessMap;
      if (src.metalnessMap) nikanorReliefMat.metalnessMap = src.metalnessMap;
      nikanorReliefMat.needsUpdate = true;
    });
    const applyNikanorAlloy = (mode: 'corinthian_gold_sheen' | 'burnished_copper'): void => {
      const hex = mode === 'burnished_copper' ? 0xa95b34 : 0xd4b26a;
      nikanorAlloyMetalness = mode === 'burnished_copper' ? 0.86 : 0.90;
      nikanorAlloyRoughness = mode === 'burnished_copper' ? 0.32 : 0.26;
      for (const mat of [nikanorDoorMat, nikanorReliefMat]) {
        mat.color.setHex(hex);
        mat.metalness = nikanorAlloyMetalness;
        mat.roughness = nikanorAlloyRoughness;
        mat.needsUpdate = true;
      }
    };
    applyNikanorAlloy('corinthian_gold_sheen');
    w.onShittah((options) => {
      if (options.nikanorDoorsAlloy !== undefined) applyNikanorAlloy(options.nikanorDoorsAlloy);
    });
    for (const s of signs) {
      const post = (a: number, b: number, x0: number, x1: number, lo: number, hi: number): void => k.slab(nikanorDoorMat, x0, x1, y + lo, y + hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      post(5, 6.8, nz.x0, nz.x0 + 0.45, 0, 20);
      // The raised plate of the post has the bands of the doors, at the same heights.
      k.add(nikanorReliefMat, onRelief(block(0.2, 18.6, 1.1, nz.x0 + 0.55, y + 10.1, s * 5.85), 8, [0, y, s * 5.85]), false);
      post(4.9, 7, nz.x0, nz.x0 + 0.8, 0, 0.8);
      post(5, 6.4, az.x1 - 0.35, az.x1, 0, 20);
    }
    for (const [x0, x1] of [[az.x1 - 0.4, az.x1], [nz.x0, nz.x0 + 0.5]] as const) k.add(nikanorReliefMat, onRelief(block(x1 - x0, 1.5, 13.6, mid(x0, x1), y + 20.75, 0), 8, [0, y + 20.75, 0]), false);
    k.slab(nikanorDoorMat, nz.x0, nz.x0 + 0.95, y + 21.5, y + 22, -7.3, 7.3);
    const leavesGroup = new THREE.Group();
    leavesGroup.name = 'sheni_nikanor_open_leaves';
    const leavesKit = new Kit(leavesGroup);
    leavesKit.about('sheni_nikanor_doors', () => sculptedLeaves(leavesKit, nikanorDoorMat, nikanorReliefMat, az.x1 - 0.4, y, 5, 20));
    leavesKit.flush(null, null);
    leavesGroup.traverse((o) => { if (isMesh(o)) o.castShadow = true; });
    w.solids.add(leavesGroup);
  });
  w.about('sheni_nikanor_doors', () => {
    k.wall(m.shish, 'z', -HALF - T, HALF + T, az.x1 - 0.3, nz.x0 + 0.3, eastTop, eastTop + 0.8, []);
    nikanorDoors(w, az.x1, nz.x0, HALF + T, lv.nashim, lv.yisrael, eastTop);
  });
  w.about('sheni_nikanor_chambers', () => {
    nikanorChambers(w, az.x1 - 8, az.x1, lv.yisrael);
    // Rambam (Beis HaBechirah 5:17): twin recessed arched stone gatehouse alcoves & bronze lattice grilles
    // hollowed into the thick Nikanor gatehouse wall flanking the central archway (Pinchas north, Osei Chavitin south).
    w.variant('sheni-pinchas-gatehouse-bays', false, () => {
      const gk = w.kit;
      const gFace = new Face(gk, [nz.x0, lv.yisrael, 0], EAST);
      const bayStone = w.noPointLights(m.limestone);
      const bayShish = w.noPointLights(m.shish);
      const bayBronze = w.noPointLights(m.bronze);
      const bayGold = w.noPointLights(m.gold);
      const bayDark = w.noPointLights(m.dark);
      for (const s of signs) {
        const uMid = s * 18.0;
        const rArch = 3.2;
        const springY = 7.4;
        const frameTop = 12.2;
        // Corbeled marble sill shelf & stepped wall brackets grounding each gatehouse bay cleanly above the Levite vaults.
        gFace.box(bayShish, uMid - 4.4, uMid + 4.4, -0.55, 0.16, 0, 1.55);
        for (const bu of [-3.6, 0, 3.6]) {
          gFace.box(bayShish, uMid + bu - 0.38, uMid + bu + 0.38, -1.35, -0.55, 0, 1.18);
          gFace.box(bayShish, uMid + bu - 0.32, uMid + bu + 0.32, -1.95, -1.35, 0, 0.64);
        }
        // Thick carved stone gatehouse alcove surround framing a recessed arched embrasure.
        gFace.cut(bayStone, archedOutline(uMid - 4.3, uMid + 4.3, 0.16, frameTop, [{ c: uMid, r: rArch, spring: springY }]), 0, 1.32, 12);
        gFace.cut(bayShish, archRing(uMid, springY, rArch, rArch + 0.56), 1.24, 1.52, 12);
        for (const e of signs) {
          gFace.box(bayShish, uMid + e * (rArch + 0.38) - 0.38, uMid + e * (rArch + 0.38) + 0.38, 0.16, springY, 1.24, 1.52);
        }
        gFace.box(bayShish, uMid - 4.55, uMid + 4.55, frameTop, frameTop + 0.62, 0, 1.66);
        gFace.box(bayGold, uMid - 4.40, uMid + 4.40, frameTop + 0.20, frameTop + 0.42, 1.64, 1.72);
        // Dark recessed alcove cavity backplane inside the thick gatehouse wall.
        gFace.box(bayDark, uMid - rArch + 0.04, uMid + rArch - 0.04, 0.16, springY + rArch - 0.18, 0.04, 0.14);
        // Service stone counter ledge inside the recessed gatehouse alcove (vestments north / Chavitin south).
        gFace.box(bayShish, uMid - rArch + 0.06, uMid + rArch - 0.06, 0.16, 2.05, 0.14, 1.12);
        // Cast-bronze lattice grille spanning the arched gatehouse bay above the counter ledge.
        for (let i = -3; i <= 3; i++) {
          const bu = uMid + i * 0.84;
          const archH = Math.sqrt(Math.max(0.05, rArch * rArch - (i * 0.84) * (i * 0.84)));
          gFace.box(bayBronze, bu - 0.06, bu + 0.06, 2.05, springY + archH - 0.04, 0.92, 1.06);
        }
        for (const ty of [3.55, 5.15, 6.75, 8.35]) {
          const span = ty > springY ? Math.sqrt(Math.max(0.2, rArch * rArch - (ty - springY) * (ty - springY))) : rArch - 0.04;
          gFace.box(bayBronze, uMid - span, uMid + span, ty - 0.06, ty + 0.06, 0.90, 1.08);
        }
        gFace.add(bayGold, new THREE.CylinderGeometry(0.42, 0.42, 0.16, 14).rotateZ(Math.PI / 2).translate(uMid, 5.15, 1.08), false);
      }
    });
  });
  w.about('sheni_beis_hamoked', () => {
    // Keep hearth-lit Beis HaMoked walls, pavement, marble, and bronze on interior point-lit materials.
    const prev = w.m;
    w.m = interiorMats;
    try {
      beisHaMoked(w, wallTop, lv.kohanim);
    } finally {
      w.m = prev;
    }
  });
  w.about('sheni_beis_hatevilah', () => {
    const prev = w.m;
    w.m = chamberMats;
    try {
      beisHaTevilah(w, -20, wallTop + 0.9, HALF + T / 2);
    } finally {
      w.m = prev;
    }
  });
  w.about('eitam_lower_aqueduct', () => {
    const prev = w.m;
    w.m = exteriorMats;
    try {
      einEitamAqueduct(w, az.x0 - T, -25.4, HALF + T, wallTop);
    } finally {
      w.m = prev;
    }
  });

  // Upper watch chambers (Middos 1:1, 1:5, Tamid 1:1). Gate positions and fittings are illustrative.
  w.about('inner_gates', () => {
    const m = chamberMats;
    const level = court + 21.3;
    const watch = (s: 1 | -1, x0: number, x1: number, leg: number, high: number, cutHeight = 3): void => {
      const [za, zb] = s < 0 ? [-HALF, 8 - HALF] : [HALF - 8, HALF];
      for (const x of [x0, x1 - leg]) k.slab(m.limestone, x, x + leg, court, level - 0.8, za, zb);
      k.slab(m.shish, x0, x1, level - 0.8, level, za, zb);
      chamber(w, x0, x1, za, zb, level, high, s < 0 ? 's' : 'n', 'cutaway', m.limestone, cutHeight);
      chamberArcade(w, m.limestone, x0, x1, s < 0 ? zb : za, s < 0 ? SOUTH : NORTH, level, cutHeight, high);
    };
    watch(-1, -56, -44, 1, 10); // Beis HaNitzotz
    // Crisp marble lintel cap over Sha'ar HaNitzotz's gold gate leaves directly beneath the balcony slab.
    k.slab(m.shish, -55.4, -44.6, level - 1.35, level - 0.8, -HALF, 8.18 - HALF);
    // Beis Avtinas, over the Water Gate and beside the first immersion of Yom Kippur (Yoma 19a, Middos 5:3). It ends below
    // the brackets of Beis HaTevilah; lower cutaway front (1.15) keeps the incense table legs clearly grounded.
    watch(1, -25.6, -14.4, 0.9, 7, 1.15);
    // Eleven Sammanim (Kerisos 6a), bronze Machteshes (mortar & pestle), and the 4 supporting ingredients
    // (Borit Karshinah, Yein Kafrisin, Melach Sedomis, and Ma'aleh Ashan).
    const [gate, z, table] = [-20, HALF - 4, level + 1.95];
    for (const d of [-4.1, 2.5]) k.slab(m.limestone, gate + d, gate + d + 0.5, level, table - 0.25, z - 1, z + 1);
    k.slab(m.shish, gate - 4.35, gate + 3.5, table - 0.25, table, z - 1.2, z + 1.2);
    for (let i = 0; i < 11; i++) {
      const h = 0.64 + (i % 3) * 0.1;
      k.lathe(m.bronze, gate - 2.9 + (i % 6) * 0.78, table, z + 0.55 - Math.floor(i / 6) * 1.1,
        [[0.21, 0], [0.31, 0.25], [0.28, h - 0.2], [0.17, h - 0.1], [0.2, h], [0, h]], 12);
    }
    // Bronze Machteshes (mortar) + leaning pestle
    k.lathe(m.bronze, gate + 2.45, table, z, [[0.45, 0], [0.36, 0.25], [0.72, 0.92], [0.6, 0.92], [0.28, 0.3], [0, 0.3]], 18);
    k.rod(m.bronze, [gate + 2.45, table + 0.35, z], [gate + 3.15, table + 1.6, z], 0.13, 10);
    // Supporting ingredient 1: Borit Karshinah (pale chalk-white lye pitcher, 9 kav), shifted 0.35 amah inward from jamb
    k.lathe(m.shish, gate - 3.55, table, z - 0.55,
      [[0.16, 0], [0.24, 0.26], [0.22, 0.52], [0.10, 0.72], [0.13, 0.86], [0.09, 0.86], [0.07, 0.66], [0, 0.66]], 12);
    // Supporting ingredient 2: Melach Sedomis (Sodom salt bowl heaped with white crystals, 1/4 kav)
    k.lathe(m.limestone, gate - 3.50, table, z + 0.52,
      [[0.14, 0], [0.26, 0.14], [0.24, 0.20], [0.18, 0.11], [0, 0.11]], 12);
    k.add(m.shish, new THREE.ConeGeometry(0.18, 0.18, 10).translate(gate - 3.50, table + 0.20, z + 0.52), false);
    // Supporting ingredient 3: Ma'aleh Ashan (bound smoke-raising herb sprig, kol shehu)
    k.rod(m.earth, [gate - 3.83, table + 0.05, z + 0.94], [gate - 3.17, table + 0.09, z + 0.94], 0.032, 6);
    for (const off of [-0.08, 0, 0.08]) {
      k.rod(m.earth, [gate - 3.37, table + 0.07, z + 0.94], [gate - 3.10, table + 0.14, z + 0.94 + off], 0.022, 5);
    }
    // Supporting ingredient 4: 2 terracotta amphorae of Yein Kafrisin (Cyprus wine, 3 se'ah + 3 kav) on floor inward from jamb
    for (const axOff of [-3.55, -2.50]) {
      const [wx, wz] = [gate + axOff, z - 2.05];
      k.lathe(m.clay, wx, level, wz,
        [[0.18, 0], [0.36, 0.42], [0.38, 0.78], [0.14, 1.12], [0.14, 1.38], [0.19, 1.46], [0.11, 1.46], [0.09, 1.12], [0, 1.12]], 12);
      for (const s of signs) {
        k.rod(m.clay, [wx + s * 0.14, level + 1.28, wz], [wx + s * 0.34, level + 1.10, wz], 0.036, 6);
        k.rod(m.clay, [wx + s * 0.34, level + 1.10, wz], [wx + s * 0.32, level + 0.78, wz], 0.036, 6);
      }
    }
    // Beis HaNitzotz, raised watch ledge flanking west of the doorway (clear of the guard at x = -50, z = -64).
    const edge = -HALF + 6.8;
    k.slab(m.limestone, -55.2, -52.0, level, level + 1.8, edge - 2, edge);
    k.slab(m.shish, -55.2, -52.0, level + 1.8, level + 2, edge - 2, edge);
    for (let i = 0; i < 4; i++) k.slab(m.shish, -55.2, -52.0, level, level + 1.6 - i * 0.4, edge - 2.7 - i * 0.7, edge - 2.0 - i * 0.7);
  });

  // --- Six chambers in the eastern Azarah, by the Mishnah as it stands and by the Rambam ----------
  w.about('sheni_azarah_six_chambers', () => {
    w.variant('sheni-chambers-middos', true, () => {
      azarahChambers(w, HALF, lv, wallTop, { side: 1, inner: 13, outer: 13, split: 'wall' });
      // Abba Shaul (Middos 5:4): rear Lishkas HaEtz chamber extension behind HaGolah & unified stone roof canopy spanning behind HaGolah & HaGazis.
      w.variant('sheni-haetz-shared-roof', false, () => {
        const hk = w.kit;
        const y0 = lv.kohanim;
        const h = 12;
        const zWall = HALF;
        const zBack = HALF + GAZIS.deep; // 76.5, flush with HaGazis rear wall
        const t = 0.8;
        const stone = w.noPointLights(m.limestone);
        const shish = w.noPointLights(m.shish);
        const cedar = w.noPointLights(m.cedar);
        const pave = w.noPointLights(m.pave);
        // Rear Lishkas HaEtz chamber extension behind Lishkas HaGolah (x = -13..3, z = 67.5..76.5) seated on a limestone foundation.
        hk.slab(stone, -13, 3, 0, y0, zWall, zBack);
        hk.slab(pave, -12.2, 2.2, y0, y0 + 0.06, zWall + t, zBack - t);
        hk.slab(stone, -13, -12.2, y0, y0 + h, zWall, zBack);
        hk.wall(stone, 'x', -13, 3, zBack - t, zBack, y0, y0 + h, [{ a: -7, b: -3, y0, y1: y0 + 8.6 }]);
        // Carved marble doorway surround & recessed cedar door on the south Chel face of rear Lishkas HaEtz.
        for (const e of signs) hk.slab(shish, -5 + e * 2.34 - 0.34, -5 + e * 2.34 + 0.34, y0, y0 + 8.6, zBack - 0.06, zBack + 0.24);
        hk.slab(shish, -7.8, -2.2, y0 + 8.58, y0 + 9.25, zBack - 0.06, zBack + 0.28);
        hk.slab(cedar, -6.96, -3.04, y0 + 0.04, y0 + 8.56, zBack - t * 0.5 - 0.08, zBack - t * 0.5 + 0.08);
        // Slender dressed marble front corner piers carrying the unified stone roof canopy over HaGolah & HaGazis while keeping their cutaway fronts open.
        for (const px of [-12.6, 3.0, 22.6]) {
          hk.slab(shish, px - 0.44, px + 0.44, y0 + 3.35, y0 + h + 0.35, HALF - 12, HALF - 11.12);
        }
        // Single unified stone roof slab, stepped marble cornice, and 10-tefach Ma'akeh parapet uniting HaEtz, HaGolah & HaGazis ("gagan echad").
        hk.slab(stone, -13.15, 23.15, y0 + h + 0.35, y0 + h + 1.25, HALF - 12.15, zBack + 0.15);
        hk.slab(shish, -13.45, 23.45, y0 + h + 1.25, y0 + h + 1.62, HALF - 12.45, zBack + 0.45);
        hk.ring(stone, -12.65, 22.65, HALF - 11.65, zBack - 0.35, 0.55, y0 + h + 1.62, y0 + h + 3.05);
        hk.ring(shish, -12.57, 22.57, HALF - 11.57, zBack - 0.43, 0.71, y0 + h + 3.05, y0 + h + 3.29);
      });
      // Aruch HaShulchan HaAsid: low carved limestone Kodesh/Chol divider curb with central opening + semicircular Sanhedrin marble bench arc inside Lishkas HaGazis.
      w.variant('sheni-gazis-low-divider', false, () => {
        const gk = w.kit;
        const y0 = lv.kohanim;
        const { x0, x1 } = GAZIS;
        const t = 0.8;
        const stone = w.noPointLights(m.limestone);
        const shish = w.noPointLights(m.shish);
        const kachal = w.noPointLights(m.kachal);
        // Low carved limestone divider curb along the exact Kodesh/Chol line (z = HALF) with a 3.6-amah central opening (x = 11.2..14.8).
        for (const [xa, xb] of [[x0 + t, 11.2], [14.8, x1 - t]] as const) {
          gk.slab(stone, xa, xb, y0 + 0.05, y0 + 1.48, HALF - 0.30, HALF + 0.30);
          gk.slab(shish, xa - 0.04, xb + 0.04, y0 + 1.48, y0 + 1.68, HALF - 0.36, HALF + 0.36);
          gk.slab(kachal, xa, xb, y0 + 0.05, y0 + 0.24, HALF - 0.36, HALF + 0.36);
        }
        // Carved marble newel bollards flanking the central Kodesh/Chol passage opening.
        for (const bx of [10.95, 15.05]) {
          gk.slab(shish, bx - 0.36, bx + 0.36, y0 + 0.05, y0 + 2.08, HALF - 0.42, HALF + 0.42);
          gk.slab(shish, bx - 0.44, bx + 0.44, y0 + 2.08, y0 + 2.26, HALF - 0.50, HALF + 0.50);
        }
        // Semicircular Sanhedrin marble bench arc inside the southern Chol half (facing north toward the central divider opening).
        const arcFace = new Face(gk, [13, y0, HALF], SOUTH);
        const arcRing = (r0: number, r1: number): THREE.Shape[] => {
          const make = (a0: number, a1: number, b0: number, b1: number): THREE.Shape => {
            const shape = new THREE.Shape();
            shape.absarc(0, 0, r1, a0, a1, false);
            shape.absarc(0, 0, r0, b1, b0, true);
            return shape.closePath();
          };
          const [a, b] = [Math.acos(1.85 / r1), Math.acos(1.85 / r0)];
          return [make(0.06, a, 0.06, b), make(Math.PI - a, Math.PI - 0.06, Math.PI - b, Math.PI - 0.06)];
        };
        for (const shape of arcRing(3.55, 4.45)) {
          arcFace.add(stone, new THREE.ExtrudeGeometry(shape, { depth: 0.92, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, 0.97, 0));
          arcFace.add(shish, new THREE.ExtrudeGeometry(shape, { depth: 0.20, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, 1.17, 0));
        }
      });
    });
    w.variant('sheni-chambers-rambam', false, () => azarahChambers(w, HALF, lv, wallTop, { side: -1, inner: 18, outer: 8, split: 'across' }));
    // Ra'avad (Hasagah on Beis HaBechirah 1:9): warm carved Lebanon cedar paneling cladding Lishkas Parhedrin (Lishkas HaEtz)
    // and carved timber balustrade posts + railing beams along the Ezras Nashim gallery.
    w.variant('sheni-raavad-timber', false, () => {
      const tk = w.kit;
      const raavadCedar = w.noPointLights(m.cedar);
      const raavadGold = w.noPointLights(m.gold);
      // 1. Cladding Lishkas Parhedrin / Lishkas HaEtz facade (x = -42..-26, z = HALF - 12 = 55.5 facing north, and north twin z = -55.5 for Rambam order).
      const y0 = lv.kohanim;
      for (const s of signs) {
        const faceZ = s * (HALF - 12);
        const zIn = s > 0 ? faceZ - 0.18 : faceZ + 0.02;
        const zOut = s > 0 ? faceZ - 0.02 : faceZ + 0.18;
        // Horizontal carved cedar dado wainscot & upper cornice eaves framing the doorway (x = -36..-32 clear)
        tk.slab(raavadCedar, -42.04, -36.04, y0 + 0.04, y0 + 3.4, zIn, zOut);
        tk.slab(raavadCedar, -31.96, -25.96, y0 + 0.04, y0 + 3.4, zIn, zOut);
        tk.slab(raavadCedar, -42.12, -25.88, y0 + 9.2, y0 + 12.15, zIn - (s > 0 ? 0.12 : 0), zOut + (s > 0 ? 0 : 0.12));
        // Carved cedar doorway jamb casing & timber pediment beam clear of opening [-36, -32]
        for (const dx of [-36.65, -31.95]) {
          tk.slab(raavadCedar, dx, dx + 0.60, y0 + 0.04, y0 + 9.4, zIn - (s > 0 ? 0.18 : 0), zOut + (s > 0 ? 0 : 0.18));
        }
        tk.slab(raavadCedar, -37.25, -30.75, y0 + 8.95, y0 + 9.85, zIn - (s > 0 ? 0.24 : 0), zOut + (s > 0 ? 0 : 0.24));
        // Vertical carved Lebanon cedar wall pilasters across both flank wings
        for (const px of [-41.6, -39.2, -36.8, -31.2, -28.8, -26.4]) {
          tk.slab(raavadCedar, px - 0.26, px + 0.26, y0 + 0.04, y0 + 11.9, zIn - (s > 0 ? 0.10 : 0), zOut + (s > 0 ? 0 : 0.10));
        }
        // Subtle gilded fillet below the carved timber eaves
        tk.slab(raavadGold, -42.15, -25.85, y0 + 11.75, y0 + 11.95, zIn - (s > 0 ? 0.16 : 0), zOut + (s > 0 ? 0 : 0.16));
      }
      // 2. Ezras Nashim gallery carved cedar balustrade posts, timber railing fascia beams & column brackets
      const gy = lv.nashim + GALLERY.lift;
      const gDeep = GALLERY.deep;
      for (const [cx, cz] of gallery.columns) {
        // Carved timber capital collar & diagonal knee-brace casing atop each limestone gallery column
        tk.slab(raavadCedar, cx - 0.66, cx + 0.66, gy - 1.35, gy - 0.12, cz - 0.66, cz + 0.66);
        tk.slab(raavadCedar, cx - 0.88, cx + 0.88, gy - 0.78, gy - 0.18, cz - 0.88, cz + 0.88);
      }
      for (const run of gallery.runs) {
        const [r0, r1] = run.rail;
        const p0 = run.at(r0, gDeep + 0.12);
        const p1 = run.at(r1, gDeep + 0.12);
        // Proud carved cedar railing fascia beam & upper handrail cap
        tk.slab(raavadCedar, Math.min(p0[0], p1[0]) - 0.16, Math.max(p0[0], p1[0]) + 0.16, gy + 1.98, gy + 2.28, Math.min(p0[1], p1[1]) - 0.16, Math.max(p0[1], p1[1]) + 0.16);
        tk.slab(raavadCedar, Math.min(p0[0], p1[0]) - 0.18, Math.max(p0[0], p1[0]) + 0.18, gy - 0.88, gy - 0.22, Math.min(p0[1], p1[1]) - 0.18, Math.max(p0[1], p1[1]) + 0.18);
        // Square carved cedar balustrade newel posts spaced along the rail
        const count = Math.max(2, Math.round((r1 - r0) / 5.5));
        for (let i = 0; i <= count; i++) {
          const u = lerp(r0, r1, i / count);
          const [px, pz] = run.at(u, gDeep + 0.10);
          tk.slab(raavadCedar, px - 0.22, px + 0.22, gy + 0.44, gy + 2.48, pz - 0.22, pz + 0.22);
          tk.slab(raavadGold, px - 0.25, px + 0.25, gy + 2.48, gy + 2.60, pz - 0.25, pz + 0.25);
        }
      }
    });
  });

  // --- Mizbeach HaOlah: 32 × 32 at the base, whitewashed, with a Kevesh 32 × 16 --------------
  const [ax, ay] = L.altar;
  const atAltar = { at: [ax, ay, 0] as V3 };
  w.exhibit(store.parts('Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Shitin Vault'), [0, 4, 0], atAltar);
  w.exhibit(store.parts('Kevesh offering tables'), [0, 4, 0], { at: [ax, court, 0] });
  // Service vessels resting on the silver table west of the Kevesh (Shekalim 6:4 — completes the 13 Temple tables).
  w.about('silver_kevesh_table', () => {
    const sx = ax - 18, sy = court + 1.50, sz = 28;
    const sv = w.noPointLights(m.silver);
    const gd = w.noPointLights(m.gold);
    k.lathe(gd, sx, sy, sz, [[0.0, 0.0], [0.09, 0.015], [0.18, 0.08], [0.22, 0.19], [0.20, 0.21], [0.16, 0.12], [0.06, 0.04], [0.0, 0.03]], 16);
    for (const s of signs) {
      k.lathe(sv, sx + s * 0.62, sy, sz, [[0.0, 0.0], [0.06, 0.02], [0.13, 0.12], [0.15, 0.22], [0.13, 0.23], [0.10, 0.10], [0.0, 0.03]], 14);
    }
  });
  const top = L.altarTopY;
  w.about('mizbeach_haolah', () => {
    ashMound(w, [ax - 1, top, -1.5], 0.9);
    w.fire([ax + 2, top, 6.6], 4, { smokeHeight: 85, seed: 41, range: 60, maarachahIndex: 0 });
    w.fire([ax - 8, top, 8], 2, { seed: 47, maarachahIndex: 1 });
    w.fire([ax - 7, top, -7.4], 1.6, { seed: 53, maarachahIndex: 2 });
    w.fire([ax + 6.8, top, -6.8], 1.6, { seed: 59, maarachahIndex: 3 });
  });
  w.person('wood', [ax + 7.8, top, 6], WEST);
  w.person('embers', [ax - 5, top, 8], WEST);
  w.person('watch-fire', [ax - 7, top, -10.2], SOUTH);
  // Up on the east side of the ramp, facing north, and down on the west, facing south. Zevachim 62b.
  for (const [i, z] of [19, 26, 33, 40].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 3 : -3), ay + rampY(z) - MIZBEACH_HAOLAH.position[1], z], i % 2 ? NORTH : SOUTH);

  // --- Kiyor with the twelve spouts of Ben Katin, and the wheel that lowered it. Yoma 3:10 -----
  const [kx, , kz] = L.kiyor;
  w.exhibit(store.parts('Kano', 'Kiyor', 'Dadim', 'Dadim (2 spigots)', 'Muchni'), [KIYOR.position[0], 4, KIYOR.position[2]], { at: [kx, court, kz] });
  // Placed north of the Kiyor (clear of the west-side Muchni wheel and SW zerikah/menachos Kohanim).
  w.person('wash-east', [kx, court, kz - 3.1], SOUTH);
  w.person('wash-south', [kx, court, kz + 3.1], NORTH);
  w.about('ulam_steps', () => {
    w.variant('sheni-ulam-steps-landings', true, () => ulamFlights(w.kit, m.shish, m.marmora, L.heichalEast, lv.kohanim));
    w.variant('sheni-ulam-steps-rambam', false, () => ulamFlights(w.kit, m.shish, m.shish, L.heichalEast, lv.kohanim, EVEN_TREADS));
    w.variant('sheni-ulam-steps-tyt', false, () => ulamFlights(w.kit, m.shish, m.marmora, L.heichalEast, lv.kohanim, SECOND_TEMPLE_TREADS_FOUR_FLIGHTS));
    w.variant('sheni-ulam-steps-ryehudah', false, () => ulamFlights(w.kit, m.shish, m.marmora, L.heichalEast, lv.kohanim, SECOND_TEMPLE_TREADS_R_YEHUDAH));
  });
  // The Kohanim bless the people from the steps of the Ulam. Tamid 7:2. The highest tread reaches x = -50 in both readings.
  for (const z of [3.4, 6.5, 9.6]) for (const s of signs) w.person(`blessing-${s}`, [-50.5, lv.ulam, s * z], EAST);

  // --- Beis HaMitbachayim: 24 rings, eight posts, marble tables -------------------------------
  w.exhibit(store.parts('Taba’os', 'Nanasim and Ankalios', 'Rinsing tables'), [0, 4, 0], { at: [ax, court, 0] });
  for (const s of signs) {
    w.person(`service-${s}`, [ax + s * 8.4, court, -31.4], SOUTH);
    w.person(`north-${s}`, [ax + s * 2, court, -46], SOUTH);
    w.person(`silver-${s}`, [6, court, s * 10], WEST);
    w.person(`entry-${s}`, [az.x1 - 6.6, lv.yisrael + 0.04, s * 7.2], EAST);
  }

  // --- The Heichal: 100 amos wide in front, 70 behind, 100 high, in three-colour marble ---------
  const U = lv.ulam;
  const E = L.heichalEast;
  const base = lv.kohanim;
  const lowerTop = base + 46; // 62: the Heichal walls are 40 amos above the 6-amah foundation
  const top100 = lowerTop + 5 + 40 + 5; // 112, under the parapet
  const floor = U + 0.08;
  /** The middles of the windows of the Ulam, two on each side, between the piers of the front. A crown lies in each. */
  const crownsAt = signs.flatMap((s) => [s * 21, s * 31.25]);
  const crownWindows = crownsAt.map((z): Hole => ({ a: z - 2, b: z + 2, y0: U + 24, y1: U + 29 }));
  w.about('sheni_lion_sanctuary', () => {
    const innerSub = U - 0.35;
    pierced(k, m.limestone, [-73, E, -50, 50], base, U, [[-67, -56, -45, 45], [-56, E, -10, 10]]);
    k.slab(m.limestone, -67, -56, base, innerSub, -45, 45);
    k.slab(m.limestone, -56, E, base, innerSub, -10, 10);
    pierced(k, m.limestone, [-151, -73, -35, 35], base, U, [[-134, -73, -10, 10]]);
    k.slab(m.limestone, -134, -73, base, innerSub, -10, 10);
    // Ulam: facade with a 40 × 20 doorway, end walls, and the Heichal's own front wall.
    k.wall(m.wave, 'z', -50, 50, -56, E, U, lowerTop, [
      { a: -10, b: 10, y0: U, y1: lowerTop },
      ...crownWindows,
    ]);
    k.wall(m.wave, 'z', -50, -45, -73, -56, U, lowerTop);
    k.wall(m.wave, 'z', 45, 50, -73, -56, U, lowerTop);
    sheniChambers(w, U, lowerTop, top100);
    // Plinth, string courses and cornice. Those of the long walls belong to the reading of the plan, and those of the Ulam to
    // the reading of its Rovadin.
    const courseHeights = [[U, U + 1.2, 0.5], [lowerTop + 44, lowerTop + 45, 0.5], [top100 - 1.4, top100, 0.9]] as const;
    /** Round three sides of the Ulam, from its north-west corner to its south-west corner. The doorway stays clear. */
    const ulamCourse = (kit: Kit, lo: number, hi: number, d: number, gaps: readonly Hole[] = []): void => {
      for (const s of signs) kit.slab(m.shish, -73, E + d, lo, hi, s < 0 ? -50 - d : 50, s < 0 ? -50 : 50 + d);
      kit.wall(m.shish, 'z', -50, 50, E, E + d, lo, hi, gaps.filter((g) => g.y0 < hi && g.y1 > lo).map((g) => ({ ...g, y0: Math.max(lo, g.y0), y1: Math.min(hi, g.y1) })));
    };
    /** The long walls and the back, up to the Ulam. */
    const houseCourse = (kit: Kit, east: number, west: number, lo: number, hi: number, d: number): void => {
      for (const s of signs) {
        const pts: UV[] = [[-151, s * west], [-73, s * east], [-73, s * (east + d)], [-151 - d, s * (west + d)], [-151 - d, 0], [-151, 0]];
        standing(kit, m.shish, s > 0 ? pts : pts.reverse(), lo, hi);
      }
    };
    const lowered = courseHeights.slice(0, 1), raised = courseHeights.slice(1);
    const doorGap: Hole = { a: -11.8, b: 11.8, y0: U, y1: lowerTop };
    const piers = (kit: Kit, lo: number, hi: number, foot: number, cap: number): void => {
      for (const s of signs) for (const z of [15.5, 26, 36.5, 47.4]) {
        kit.slab(m.shish, E, E + 0.4, lo, hi, s * z - 1.3, s * z + 1.3);
        kit.slab(m.shish, E, E + 0.75, cap, cap + 0.8, s * z - 1.7, s * z + 1.7);
        kit.slab(m.shish, E, E + 0.7, lo, foot, s * z - 1.7, s * z + 1.7);
      }
    };
    w.variant('sheni-ulam-landings', true, () => {
      for (const [lo, hi, d] of lowered) ulamCourse(w.kit, lo, hi, d, [doorGap]);
      piers(w.kit, U + 1.2, lowerTop, U + 2.2, lowerTop - 2);
    });
    // Beis HaBechirah 4:9, Commentary to Middos 3:6: an amah of plain wall and a Rovad of three, by turns to the top, and the
    // last Rovad is four. One more plain amah at the foot brings the sum to the 90 amos of the wall. The half amah by which the
    // Rovadin stand out is a reconstruction.
    const rovadin = [...range(21).map((i): UV => [U + 2 + 4 * i, U + 5 + 4 * i]), [top100 - 4, top100] as UV];
    const bandGaps: Hole[] = [
      doorGap, { a: -16.4, b: 16.4, y0: lowerTop, y1: lowerTop + 7.2 },
      ...crownWindows.map((g) => ({ a: g.a - 0.3, b: g.b + 0.3, y0: g.y0 - 0.3, y1: g.y1 + 0.3 })),
    ];
    const bands = (kit: Kit, from: number, to: number): void => {
      for (const [lo, hi] of rovadin) if (hi > from && lo < to) {
        ulamCourse(kit, Math.max(lo, from), Math.min(hi, to), 0.5, bandGaps);
        // A lip along the top of each band makes its edge plain from afar.
        if (hi <= to) ulamCourse(kit, hi - 0.3, hi, 0.68, bandGaps);
      }
    };
    w.variant('sheni-ulam-wall-bands', false, () => bands(w.kit, U, lowerTop));
    w.variant('sheni-lion-stepped', true, () => { for (const [lo, hi, d] of lowered) houseCourse(w.kit, 35, 35, lo, hi, d); });
    w.variant('sheni-lion-rambam-taper', false, () => {
      taperedFlanks(w.kit, m, 'lower', base, U, lowerTop, top100);
      for (const [lo, hi, d] of lowered) houseCourse(w.kit, TAPER.east, TAPER.west, lo, hi, d);
    });
    w.roof((rk) => {
      ceilingAssembly(rk, m, [-72.4, E + 0.6, -50.6, 50.6], lowerTop);
      for (const s of signs) rk.slab(m.shish, -73.6, -72.4, lowerTop, lowerTop + 5, s < 0 ? -50.6 : 35.6, s < 0 ? -35.6 : 50.6);
      w.variant('sheni-ulam-landings', true, () => {
        for (const [lo, hi, d] of raised) ulamCourse(w.kit, lo, hi, d);
        piers(w.kit, lowerTop + 5, lowerTop + 44, lowerTop + 6, lowerTop + 42);
      });
      w.variant('sheni-ulam-wall-bands', false, () => bands(w.kit, lowerTop, top100));
      w.variant('sheni-lion-stepped', true, () => { for (const [lo, hi, d] of raised) houseCourse(w.kit, 35, 35, lo, hi, d); });
      w.variant('sheni-lion-rambam-taper', false, () => {
        taperedFlanks(w.kit, m, 'upper', base, U, lowerTop, top100);
        // The first carries on the edge of the ceiling of the House, which juts out 0.6.
        for (const [lo, hi, d] of [[lowerTop, lowerTop + 5, 0.6] as const, ...raised]) houseCourse(w.kit, TAPER.east, TAPER.west, lo, hi, d);
      });
    });
  });
  w.about('roof_kalai_orev', () => {
    const iron = w.ownMaterial(eraSurface({ name: 'era-koleh-orev-iron', color: '#5f5f64', metalness: 0.3, roughness: 0.5 }));
    const steppedOutline: Outline = [
      [E, -50], [E, 50], [-73, 50], [-73, 35], [-151, 35], [-151, -35], [-73, -35], [-73, -50],
    ];
    const taperedOutline: Outline = [
      [E, -TAPER.east], [E, TAPER.east], [-73, TAPER.east], [-151, TAPER.west], [-151, -TAPER.west], [-73, -TAPER.east],
    ];
    w.roof(() => {
      w.variant('sheni-lion-stepped', true, () => {
        roofEdge(w.kit, m, iron, steppedOutline, top100);
        w.variant('sheni-maakeh-four', false, () => roofEdgeExtraOne(w.kit, m, iron, steppedOutline, top100));
      });
      w.variant('sheni-lion-rambam-taper', false, () => {
        roofEdge(w.kit, m, iron, taperedOutline, top100);
        w.variant('sheni-maakeh-four-taper', false, () => roofEdgeExtraOne(w.kit, m, iron, taperedOutline, top100));
      });
    });
  });
  // Five beams over the Ulam doorway, each one amah longer on each side and a little farther out than the one below it, with a
  // course of stones between (Middos 3:7 with the Commentary of the Rambam).
  w.about('sanctuary_facade', () => {
    const beamFace = (i: number): number => E + 1 + 0.15 * i;
    w.roof((rk) => {
      for (let i = 0; i < 5; i++) {
        const y0 = lowerTop + 1.5 * i;
        const half = 11 + i;
        const face = beamFace(i);
        // The lowest reaches 0.02 under the ceiling beside it, so that the two undersides are not in one plane.
        rk.slab(m.cedar, E - 0.8, face, y0 - (i ? 0 : 0.02), y0 + 1, -half, half);
        rk.slab(m.gold, face, face + 0.08, y0 + 0.1, y0 + 0.24, -half + 0.2, half - 0.2);
        rk.slab(m.gold, face, face + 0.08, y0 + 0.76, y0 + 0.9, -half + 0.2, half - 0.2);
        if (i < 4) rk.slab(m.shish, E - 0.8, face, y0 + 1, y0 + 1.5, -half - 1, half + 1);
      }
      const bosses = range(5).flatMap((i) => range(9 + i).map((j) => mx([beamFace(i), lowerTop + 1.5 * i + 0.5, ((j + 0.5) / (9 + i) - 0.5) * 2 * (10.6 + i)], [0, Math.PI / 2, 0], [1, 1, 0.45])));
      const bossGeo = new THREE.SphereGeometry(0.22, 8, 6);
      for (const mat4 of bosses) rk.add(m.gold, bossGeo.clone().applyMatrix4(mat4), false);
      bossGeo.dispose();
      // Ezras Kohanim & Aruch HaShulchan HaAsid (Middos 3:7): 5 proud projecting carved Lebanon cedar Amaltra'os lintel beams
      // stepping outward 1 amah on each side and projecting boldly east beyond the Ulam portal face.
      w.variant('sheni-amaltraos-projecting', false, () => {
        const ak = w.kit;
        const projCedar = w.noPointLights(m.cedar);
        const projGold = w.noPointLights(m.gold);
        const projShish = w.noPointLights(m.shish);
        const projBossGeo = new THREE.SphereGeometry(0.26, 8, 6);
        for (let i = 0; i < 5; i++) {
          const y0 = lowerTop + 1.5 * i;
          const half = 11 + i;
          const outFace = E + 2.35 + 0.45 * i;
          // Proud carved cedar lintel beam projecting forward past the default flush lintel
          ak.slab(projCedar, E + 0.92, outFace, y0 - (i ? 0.02 : 0.04), y0 + 1.04, -half - 0.35, half + 0.35);
          // Stepped gilded trim fillets on the proud face
          ak.slab(projGold, outFace, outFace + 0.10, y0 + 0.08, y0 + 0.24, -half - 0.15, half + 0.15);
          ak.slab(projGold, outFace, outFace + 0.10, y0 + 0.80, y0 + 0.96, -half - 0.15, half + 0.15);
          // Carved lateral timber console brackets supporting each projecting 1-amah step-out
          for (const s of signs) {
            const bz0 = s < 0 ? -half - 0.32 : half - 0.48;
            const bz1 = s < 0 ? -half + 0.48 : half + 0.32;
            ak.slab(projCedar, E + 0.92, outFace - 0.25, y0 - 0.48, y0 - 0.02, bz0, bz1);
          }
          // Dressed stone divider course between projecting cedar beams
          if (i < 4) {
            ak.slab(projShish, E + 0.92, outFace - 0.45, y0 + 1.04, y0 + 1.48, -half - 1.12, half + 1.12);
          }
          // Gilded medallions along the proud beam face
          const count = 9 + i;
          for (let j = 0; j < count; j++) {
            const mz = ((j + 0.5) / count - 0.5) * 2 * (half - 0.2);
            ak.add(projGold, projBossGeo.clone().applyMatrix4(mx([outFace + 0.04, y0 + 0.52, mz], [0, Math.PI / 2, 0], [1, 1, 0.5])), false);
          }
        }
        projBossGeo.dispose();
      });
    });
    for (const s of signs) {
      k.slab(m.gold, E - 0.2, E + 0.5, U, lowerTop, s < 0 ? -10.8 : 10, s < 0 ? -10 : 10.8);
      k.slab(m.gold, E - 0.2, E + 0.3, U, lowerTop, s < 0 ? -11.8 : 10.8, s < 0 ? -10.8 : 11.8);
    }
  });
  w.about('ulam', () => {
    k.slab(m.shish, -67, -56, U - 0.35, U + 0.05, -45, 45);
    k.slab(m.shish, -56, E, U - 0.35, U + 0.02, -10, 10);
    k.wall(m.wave, 'z', -45, 45, -73, -67, U, lowerTop, [
      { a: -20.25, b: -17.75, y0: U, y1: U + 6 },
      { a: 17.75, b: 20.25, y0: U, y1: U + 6 },
      { a: -5, b: 5, y0: U, y1: U + 20 },
    ]);
  });
  // The southern pishpesh stays shut (Middos 4:2, Yechezkel 44:2).
  w.about('ulam', () => {
    k.slab(m.gold, -67.6, -67.25, U, U + 6, 17.75, 20.25);
    for (const y of [0.4, 2.8, 5.4]) k.slab(m.gold, -67.25, -67.12, U + y, U + y + 0.2, 17.75, 20.25);
    for (const s of signs) {
      const z = s * 19;
      for (const e of signs) k.slab(m.shish, -67, -66.7, U, U + 6, z + e * 1.45 - 0.2, z + e * 1.45 + 0.2);
      k.slab(m.shish, -67, -66.6, U + 6, U + 6.4, z - 1.7, z + 1.7);
    }
  });
  // R' Yehudah: he walked within the wall until he stood between the two gates (Middos 4:2). The sources do not show the passage,
  // so thin gold marks its two ends and its line on the face of the wall.
  w.about('ulam', () => w.variant('sheni-pishpesh-wall-walk', false, () => {
    const mark = w.ownMaterial(eraSurface({ name: 'era-wall-walk', color: '#d8aa45', metalness: 0.75, roughness: 0.36, emissive: '#5c3d08', emissiveIntensity: 0.5 }));
    const kit = w.kit;
    for (const [z, yaw] of [[-17.75, NORTH], [-5, SOUTH]] as const) {
      const arch = new Face(kit, [-70, floor, z], yaw);
      for (const s of signs) arch.box(mark, s * 1.1 - 0.08, s * 1.1 + 0.08, 0, 4, 0, 0.05);
      arch.cut(mark, archRing(0, 4, 1.02, 1.18), 0, 0.05, 12);
    }
    kit.slab(mark, -70.5, -69.5, U, U + 0.03, -20.25, -17.75);
    // On the face toward the Ulam: a line at the foot, and the line of his walk above it.
    kit.slab(mark, -67, -66.95, U + 0.08, U + 0.22, -17.2, -5.6);
    for (let i = 0; i < 12; i++) {
      const z = -16.7 + i * 0.95;
      kit.add(mark, new THREE.OctahedronGeometry(1).scale(0.05, 0.14, 0.32).translate(-66.97, U + 3, z), false);
    }
  }));
  // R' Yehudah (Middos 4:2): vaulted interior stone wall-thickness passage doorway & gilded brass latch niche
  // framed inside the 6-amah eastern Heichal wall reveal connecting the northern Pishpesh to the Great Gate.
  w.about('heichal_doors', () => w.variant('sheni-wall-thickness-passage', false, () => {
    const pk = w.kit;
    const pGold = w.noPointLights(m.gold);
    const pBronze = w.noPointLights(m.bronze);
    const addPortal = (zFace: number, yaw: number, withLatch: boolean): void => {
      const f = new Face(pk, [-70, U, zFace], yaw);
      // Recessed shadowed wall-thickness passage cavity slightly proud of the reveal wall to prevent z-fighting.
      f.box(m.dark, -1.28, 1.28, 0.16, 4.35, 0.01, 0.06);
      const archCavity = new THREE.Shape().moveTo(-1.28, 4.35).absarc(0, 4.35, 1.28, Math.PI, 0, true).closePath();
      f.cut(m.dark, archCavity, 0.01, 0.06, 12);
      // Chamfered marble jamb pilasters, semicircular vaulted stone arch voussoirs & stepped threshold sill.
      f.box(m.shish, -1.78, 1.78, 0, 0.18, 0, 0.18);
      for (const s of signs) {
        f.box(m.shish, s * 1.48 - 0.22, s * 1.48 + 0.22, 0.18, 4.35, 0, 0.16);
        f.box(m.shish, s * 1.48 - 0.30, s * 1.48 + 0.30, 4.18, 4.40, 0, 0.20);
      }
      f.cut(m.shish, archRing(0, 4.35, 1.26, 1.72), 0, 0.17, 12);
      if (withLatch) {
        // Gilded brass latch & key-bolt niche recessed beside the Great Gate passage portal (x = -68.0).
        f.box(m.shish, 1.74, 2.34, 2.25, 3.45, 0, 0.14);
        f.box(m.dark, 1.84, 2.24, 2.37, 3.33, 0.12, 0.15);
        f.box(pGold, 1.88, 2.20, 2.48, 3.22, 0.14, 0.18);
        f.box(pBronze, 1.62, 2.16, 2.78, 2.92, 0.17, 0.22);
        f.add(pGold, new THREE.TorusGeometry(0.11, 0.026, 6, 14).translate(2.04, 2.66, 0.22), false);
      }
    };
    addPortal(-5.0, SOUTH, true);
    addPortal(-17.75, NORTH, false);
  }));
  // Beis HaChalifos in the projecting wings (Middos 4:7). Rack layout is illustrative.
  w.about('sheni_lion_sanctuary', () => {
    const beisHaChalifos: THREE.Matrix4[] = [];
    for (const s of signs) {
      const z = s * 35;
      k.wall(m.shish, 'x', -67, -56, z - 0.25, z + 0.25, U + 0.05, U + 4,
        [{ a: -63.5, b: -59.5, y0: U, y1: U + 4 }]);
      for (const y of [2.4, 3.1]) k.slab(m.cedar, -65, -58, U + y, U + y + 0.16, s * 44.7 - 0.3, s * 44.7 + 0.3);
      for (let i = 0; i < 10; i++) beisHaChalifos.push(mx([-64.65 + i * 0.7, U + 3.26, s * 44.39]));
    }
    for (const mat4 of beisHaChalifos) {
      k.add(m.silver, block(0.18, 1.1, 0.05, 0, -0.55).applyMatrix4(mat4));
      k.add(m.cedar, block(0.13, 0.55, 0.14, 0, 0.275).applyMatrix4(mat4));
    }
  });
  // Klonsaos brace the facade. Gold chains hang from the ceiling and crowns sit in the windows (Middos 3:8).
  w.about('amaltraos_klonsaos', () => {
    const links: THREE.Matrix4[] = [];
    for (const s of signs) {
      for (const z of [14, 26, 38]) k.slab(m.cedar, -67, -56, lowerTop - 2, lowerTop - 1, s * z - 0.45, s * z + 0.45);
      // Two chains on each side, between the braces.
      for (const z of [11.5, 22]) for (let i = 0; i < 56; i++) links.push(mx([-61.5, lowerTop - 0.3 - i * 0.56, s * z], [0, i % 2 * Math.PI / 2, 0]));
    }
    // Zecharyah 6:14 names four crowns: of Chelem, of Tuviyah, of Yedayah and of Chen.
    for (const z of crownsAt) {
      for (const y of [0.1, 0.7]) k.add(m.gold, new THREE.TorusGeometry(1.25, 0.11, 6, 24).rotateX(Math.PI / 2).translate(-53.5, U + 24 + y, z));
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        k.add(m.gold, new THREE.ConeGeometry(0.29, 1.35, 6).translate(-53.5 + Math.cos(a) * 1.25, U + 24.75, z + Math.sin(a) * 1.25));
      }
    }
    const linkGeo = new THREE.TorusGeometry(0.24, 0.055, 4, 10).scale(1, 1.6, 1);
    for (const mat4 of links) k.add(m.gold, linkGeo.clone().applyMatrix4(mat4), false);
    linkGeo.dispose();
  });
  // Smooth burnished gold clones for Bayis Sheni Heichal & Devir flat walls/cornices bound to live probes.
  const makeSheniFlatGold = (name: string, env: number, _emissiveIntensity: number): THREE.MeshStandardMaterial => {
    const src = room.gold as THREE.MeshStandardMaterial;
    const copy = w.ownMaterial(copyProgram(src.clone(), src));
    copy.name = `${src.name} (${name})`;
    copy.vertexColors = false;
    copy.envMap = src.envMap;
    copy.envMapIntensity = env;
    copy.metalness = 0.90;
    copy.roughness = Math.min(copy.roughness, 0.42);
    copy.normalMap = null;
    if (copy.normalScale) copy.normalScale = new THREE.Vector2(0, 0);
    copy.emissive.setHex(0x000000);
    copy.emissiveIntensity = 0;
    copy.defines = { ...copy.defines, TB_NO_SHEET_WAVE: '' };
    if (typeof store.library.linkClone === 'function') {
      store.library.linkClone('pureGold', copy, {
        preserveRoughness: true,
        preserveMetalness: true,
        preserveNormalScale: true,
        skipNormalMap: true,
        onSync: (mat) => { mat.vertexColors = false; mat.emissive.setHex(0x000000); mat.emissiveIntensity = 0; },
      });
    }
    registerInteriorEnvMaterial(copy, name.includes('devir') ? 'devir' : 'heichal');
    const tile = ROOM_TILES.get(room.gold);
    if (tile) ROOM_TILES.set(copy, tile);
    return copy;
  };
  const heichalWallGold = makeSheniFlatGold('sheni-heichal-wall', 0.98, 0);
  const heichalCorniceGold = makeSheniFlatGold('sheni-heichal-cornice', 1.05, 0);
  const devirWallGold = makeSheniFlatGold('sheni-devir-wall', 0.98, 0);
  const devirCorniceGold = makeSheniFlatGold('sheni-devir-cornice', 1.05, 0);
  // Gold within: floor, walls and ceiling of the Heichal and the Kodesh HaKodashim (each bound to its own room reflection probe).
  const gilded = (x0: number, x1: number, isDevir = false): void => {
    const wallGold = isDevir ? devirWallGold : heichalWallGold;
    const corniceGold = isDevir ? devirCorniceGold : heichalCorniceGold;
    w.goldFloor(x0, x1, U - 0.35, floor, 10);
    const wicket: Hole = { a: -77.25, b: -74.75, y0: floor, y1: U + 6 };
    const westPishpesh: Hole = { a: -101.25, b: -98.75, y0: floor, y1: U + 6 };
    // Leave a clear passage through the north lining and its lower moulding.
    for (const s of signs) {
      const northDoor = s < 0 && x1 === -73;
      const holes = northDoor ? [westPishpesh, wicket] : [];
      k.wall(wallGold, 'x', x0, x1, s < 0 ? -10 : 9.8, s < 0 ? -9.8 : 10, floor, lowerTop, holes);
      if (northDoor) {
        // Keep the x = -100 pishpesh visually gilded in row_cells, and open in rambam_nested.
        w.variant('sheni-taim-row', true, () => w.kit.slab(wallGold, westPishpesh.a, westPishpesh.b, floor, U + 6, -10, -9.62));
      }
      for (const [lo, hi] of [[floor, floor + 0.7], [U + 19, U + 19.6], [lowerTop - 1.2, lowerTop - 0.2]] as const) {
        const gap = northDoor && lo === floor ? holes.map((g) => ({ ...g, y1: hi })) : [];
        const corniceMat = lo === floor ? wallGold : corniceGold;
        k.wall(corniceMat, 'x', x0, x1, s < 0 ? -9.8 : 9.62, s < 0 ? -9.62 : 9.8, lo, hi, gap);
      }
    }
    // The Devir ceiling and its openings are built with the Aliyah.
    if (x1 === -73) w.roof((rk) => rk.slab(wallGold, -114, x1, lowerTop - 0.2, lowerTop, -10, 10));
  };
  w.about('heichal', () => {
    gilded(-113, -73);
    k.wall(heichalWallGold, 'z', -10, 10, -73, -72.8, floor, lowerTop, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  });
  gildedDoors(w, [-67, U, 0]);
  // Two tables stood in the Ulam, of marble and of gold, for the Lechem HaPanim on its way in and out. Shekalim 6:4, Menachos 11:7.
  w.exhibit(store.parts('Ulam bread tables'), [-63, 10, 0], { at: [-64, U + 0.05, 0] }, 1, 'ulam_tables');
  // The golden vine stands on poles over the door of the Heichal. Middos 3:8.
  w.exhibit(store.parts('Ulam: golden_vine'), [-66, 10, 0], { at: [-67, U, 0] });
  // All 13 Parochos of Bayis Sheni (Rambam, Klei HaMikdash 7:16–19):
  // 7 Azarah gates (3 north incl. Beis HaMoked arch, 3 south, 1 east Nikanor),
  // 1 Ulam doorway, 1 Heichal doorway, 2 Amah Traksin (below), and 2 Aliyah (above in sheniChambers).
  w.about('thirteen_parochos', () => {
    // 3 north & 3 south Azarah gates (Beis HaMoked arch sits at z = -MOKED.inner).
    for (const s of signs) {
      for (const x of [-80, -50, -20]) {
        if (s < 0 && x === MOKED.x) {
          drapeAcrossZ(w, m.tapestry, x, -MOKED.inner + 0.35, court, court + 13.0, 4.9, 3.2, { depth: 0.18 });
        } else {
          // Drawn aside to the posts, so that each half covers its post and the hinge side of the leaf. Its outer hem and its
          // rod end on the post, or within the stone pier where an upper room stands over the gate: those of Beis Avtinas
          // begin 4.7 amos from the middle.
          drapeAcrossZ(w, m.tapestry, x, s * (HALF - 0.5), court, court + 17.85, s > 0 && x === -20 ? 4.68 : 4.96, 3.6, { depth: 0.18 });
        }
      }
    }
    // 1 East Azarah gate — Nikanor Gate
    const nikX = nz.x0 - 0.35;
    const nikY0 = lv.yisrael + 0.05;
    const nikY1 = lv.yisrael + 19.85;
    drape(w, m.tapestry, nikX, nikY0, nikY1, 4.92, 3.15, { depth: 0.2 });
    k.rod(m.gold, [nikX, nikY1 + 0.12, -5.05], [nikX, nikY1 + 0.12, 5.05], 0.1, 10);
    for (const s of signs) {
      for (let i = 0; i < 6; i++) {
        const rz = s * lerp(3.2, 4.82, i / 5);
        k.add(m.gold, new THREE.TorusGeometry(0.16, 0.032, 6, 12).rotateY(Math.PI / 2).translate(nikX, nikY1 + 0.06, rz), false);
      }
    }
    // 1 Ulam doorway curtain
    const ulamX = -51.6;
    const ulamY0 = U + 0.05;
    const ulamY1 = U + 39.2;
    drape(w, m.tapestry, ulamX, ulamY0, ulamY1, 9.85, 6.2, { tiers: 2, depth: 0.26 });
    k.rod(m.gold, [ulamX, ulamY1 + 0.14, -10.0], [ulamX, ulamY1 + 0.14, 10.0], 0.14, 10);
    for (const s of signs) {
      for (let i = 0; i < 6; i++) {
        const rz = s * lerp(6.3, 9.75, i / 5);
        k.add(m.gold, new THREE.TorusGeometry(0.2, 0.04, 6, 12).rotateY(Math.PI / 2).translate(ulamX, ulamY1 + 0.06, rz), false);
      }
    }
  });
  // Outer embroidered Paroches at the Heichal doorway, parted cleanly aside to preserve interior sightlines
  // (Shekalim 8:5, Tamid 7:1, Middos 3:7/4:1, Rambam Klei HaMikdash 7:17, Josephus War 5.5.4), plus
  // opposite-folded Double Parochos with the 1-amah Amah Traksin corridor (Yoma 5:1).
  w.about('paroches', () => {
    drape(w, m.tapestry, -66.7, U + 0.05, U + 19.75, 4.92, 3.15, { depth: 0.22 });
    k.rod(m.gold, [-66.7, U + 19.88, -5.05], [-66.7, U + 19.88, 5.05], 0.11, 10);
    for (const s of signs) {
      for (let i = 0; i < 6; i++) {
        const rz = s * lerp(3.2, 4.82, i / 5);
        k.add(m.gold, new THREE.TorusGeometry(0.18, 0.036, 6, 12).rotateY(Math.PI / 2).translate(-66.7, U + 19.82, rz), false);
      }
    }
    k.slab(w.floorGold.plate, -114.0, -113.0, floor - 0.02, floor + 0.005, -9.7, 9.7);
    w.variant('sheni-paroches-double', true, () => {
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.outerX, floor, lowerTop - 0.9, 9.7, 1, 1, { tiers: 1, depth: 0.28 });
      foldedDrape(w, m.tapestry, AMAH_TRAKSIN.innerX, floor, lowerTop - 0.9, 9.7, -1, -1, { tiers: 1, depth: 0.28 });
    });
    w.variant('sheni-paroches-single', false, () => {
      foldedDrape(w, m.tapestry, -113.5, floor, lowerTop - 0.9, 9.7, 1, 1, { tiers: 1, depth: 0.28 });
    });
  });
  // --- Heichal furnishings ---------------------------------------------------------------------
  w.screens = {
    x0: -151, x1: E - 0.1, half: 45.1, top: lowerTop + 0.1,
    gaps: [
      ...parochesGaps(9.7, () => w.isDoubleParoches()),
      { x: -70, open: 5, top: U + 20 },
      { x: -53.5, open: 10, top: lowerTop },
    ],
  };
  const { menorahZ: sheniMenorahZ, shulchanZ: sheniShulchanZ } = ERA_LAYOUT.bayis_sheni;
  w.menorahs([{ at: [-100, floor, sheniMenorahZ] }], 'menorah', [0]);
  w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, sheniMenorahZ] }, 1, 'menorah');
  shulchan(w, [-100, floor, sheniShulchanZ]);
  incenseAltar(w, [-95, floor, 0], 5);
  w.fill('Ulam', [-61, U + 20], 19, 13);
  w.fill('Heichal east', [-82, U + 18], 22, 14.5);
  w.fill('Heichal west', [-102, U + 18], 20, 14.5);
  w.fill('Devir', [-121, U + 13.5], 5.5, 10.5);
  w.fx(sheniSunbeams(U, lowerTop), [0, 0, 0]);
  w.kohenGadolAt('bayis_sheni');
  // On the top step of the stone, 0.9 above the floor (Tamid 3:9, Beis HaBechirah 3:11).
  w.person('lights', [-99, floor + 0.9, sheniMenorahZ], WEST);
  w.person('bread', [-100, floor, sheniShulchanZ + 1.7], NORTH);
  // --- The Devir is empty. Only the Even HaShtiyah stands there, three etzba'os high. Yoma 5:2 ---
  w.about('sheni_empty_devir', () => {
    gilded(-134, -113, true);
    k.slab(devirWallGold, -134, -133.8, floor, lowerTop, -10, 10);
  });
  w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 10, 0], { at: [-124, floor, 0] });
  ykHeichalRouteVariants(w, floor);
  ulamCrimsonAndRelay(w, E + 0.52, lowerTop, 10, [
    [mid(az.x1, nz.x0), eastTop + 0.8, 0],
    [mid(nz.x1, wx1), nashimTop + 0.8, 0],
  ]);
  hakhelBimahVariants(w, lv);
  wave7SecondTempleVariants(w, ax, court, az.x1, lv.yisrael + 0.04, az.x1 - 0.4);
  // Keilim 1:9 (R' Yose): crisp crimson-gold inlaid floor boundary threshold strip across Bein HaUlam LaMizbeach (x = -54..-32).
  w.about('ulam_steps', () => {
    w.variant('sheni-kedushah-11-boundary', false, () => {
      const kk = w.kit;
      const red = w.noPointLights(m.redLine);
      const gd = w.noPointLights(m.gold);
      const sh = w.noPointLights(m.shish);
      // 1. Crimson-gold threshold strip across the Ulam portal sill (x = -54.0..-51.2, z = -9.8..9.8).
      kk.slab(red, -53.6, -51.6, floor, floor + 0.045, -9.8, 9.8);
      kk.slab(gd, -53.9, -53.6, floor, floor + 0.055, -9.8, 9.8);
      kk.slab(gd, -51.6, -51.3, floor, floor + 0.055, -9.8, 9.8);
      // 2. Crisp eastern threshold boundary strip across the Azarah floor at x = -32.2..-31.0 (Bein HaUlam LaMizbeach edge).
      kk.slab(red, -32.0, -31.2, court, court + 0.055, -24.0, 24.0);
      kk.slab(gd, -32.22, -32.0, court, court + 0.068, -24.0, 24.0);
      kk.slab(gd, -31.2, -30.98, court, court + 0.068, -24.0, 24.0);
      // 3. Longitudinal N & S boundary lines connecting x = -50.8..-31.0 along z = ±23.6 (clear of Ulam steps & Kiyor) + corner plinths.
      for (const s of signs) {
        const zb = s * 23.6;
        kk.slab(red, -50.8, -31.2, court, court + 0.055, zb - 0.34, zb + 0.34);
        kk.slab(gd, -50.8, -31.0, court, court + 0.068, zb - 0.50, zb - 0.34);
        kk.slab(gd, -50.8, -31.0, court, court + 0.068, zb + 0.34, zb + 0.50);
        for (const px of [-50.4, -31.6]) {
          kk.slab(sh, px - 0.34, px + 0.34, court, court + 0.62, zb - 0.34, zb + 0.34);
          kk.slab(gd, px - 0.38, px + 0.38, court + 0.62, court + 0.74, zb - 0.38, zb + 0.38);
        }
      }
    });
  });

  w.m = interiorMats;
  const built = w.finish();
  const archaeology = buildSecondTempleArchaeology(store.library);
  built.survey = archaeology.group;
  const dispose = built.dispose;
  built.dispose = () => {
    archaeology.group.removeFromParent();
    for (const resource of archaeology.disposables) resource.dispose();
    dispose();
  };
  return built;
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

type AlternateEra = Exclude<TempleEraId, 'bayis_shlishi'>;

const BUILDERS: Readonly<Record<AlternateEra, (store: Store) => BuiltEra>> = {
  mishkan: buildMishkan,
  shiloh: buildShiloh,
  bayis_rishon: buildRishon,
  bayis_sheni_ezra: buildEzra,
  bayis_sheni: buildSheni,
};

export function buildTempleEras(
  materials: MaterialLibrary,
  thirdTempleGroups: readonly THREE.Object3D[],
  options: TempleErasOptions = {},
): TempleErasController {
  const group = new THREE.Group();
  group.name = 'Temple eras';
  group.matrixAutoUpdate = false;
  const built = new Map<AlternateEra, BuiltEra>();
  const idle = Promise.resolve();
  let store: Store | null = null;
  let era: TempleEraId = 'bayis_shlishi';
  let atmosphere: AtmosphereState | null = null;
  let shittah: ShittahOptions = DEFAULT_SHITTAH;
  let rishonBroadWall = true;
  let sequenceActive = false;
  const NONE: ReadonlySet<string> = new Set();
  const dormantNow = (): ReadonlySet<string> => (options.kohanimGroup?.userData.dormantStations as Set<string> | undefined) ?? NONE;

  /**
   * How many earlier eras stay built. Desktop keeps all five, so a switch is a visibility toggle (13-32 ms)
   * instead of a rebuild (300-1,300 ms). Low-memory or coarse-pointer touch devices keep two.
   */
  const lowMemory = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    const touch = (navigator.maxTouchPoints ?? 0) > 0
      && typeof matchMedia === 'function'
      && matchMedia('(pointer: coarse)').matches;
    return memory <= 4 || touch;
  };
  // Keep at most 1 alternate era resident when cycling, and flush everything on return to bayis_shlishi.
  const MAX_RESIDENT_ERAS = lowMemory() ? 1 : 1;
  /** Whether an era shows its own country now. The hills of Yerushalayim are not drawn then. */
  let abroad = false;
  let cachedWorld: THREE.Object3D | null = null;
  let cachedWorldLen = -1;
  let cachedTodayObj: THREE.Object3D | null = null;
  let cachedHillsObj: THREE.Object3D | null = null;
  const resolveWorldRefs = (): void => {
    const world = group.parent?.parent ?? null;
    const len = world ? world.children.length : -1;
    if (
      world !== cachedWorld
      || len !== cachedWorldLen
      || (cachedTodayObj && cachedTodayObj.parent !== world)
      || (cachedHillsObj && cachedHillsObj.parent !== world)
    ) {
      cachedWorld = world;
      cachedWorldLen = len;
      cachedTodayObj = null;
      cachedHillsObj = null;
      if (world) {
        for (let i = 0; i < world.children.length; i++) {
          const child = world.children[i]!;
          if (child.name === 'Present-day Har HaBayis') cachedTodayObj = child;
          else if (child.name === 'jerusalem-terrain') cachedHillsObj = child;
        }
      }
    }
  };
  let rishonTerrainStyled = false;
  let ezraTerrainStyled = false;
  const settle = (): void => {
    resolveWorldRefs();
    const land = era === 'bayis_shlishi' ? null : built.get(era)?.land ?? null;
    // Today's Mount always stands on its own hills.
    const today = !!cachedTodayObj && cachedTodayObj.visible;
    const away = land !== null && !today;
    if (land && land.visible !== away) land.visible = away;
    if (cachedHillsObj) {
      const wantRishon = era === 'bayis_rishon' && !away && !today;
      const wantEzra = era === 'bayis_sheni_ezra' && !away && !today;
      if (wantRishon !== rishonTerrainStyled || wantEzra !== ezraTerrainStyled) {
        cachedHillsObj.traverse((o) => {
          if (!isMesh(o)) return;
          const { defaultMaterial, rishonMaterial, ezraMaterial, hideInEzra } = o.userData as {
            defaultMaterial?: THREE.Material;
            rishonMaterial?: THREE.Material;
            ezraMaterial?: THREE.Material;
            hideInEzra?: boolean;
          };
          if (hideInEzra) {
            o.visible = !wantEzra && !wantRishon;
          }
          if (defaultMaterial && (rishonMaterial || ezraMaterial)) {
            o.material = wantRishon && rishonMaterial
              ? rishonMaterial
              : wantEzra && ezraMaterial
                ? ezraMaterial
                : defaultMaterial;
          }
        });
        rishonTerrainStyled = wantRishon;
        ezraTerrainStyled = wantEzra;
      }
    }
    if (away === abroad) return;
    if (!cachedHillsObj) return;
    cachedHillsObj.visible = !away;
    abroad = away;
  };

  const releaseEraStore = (): void => {
    if (built.size !== 0) return;
    if (store) {
      store.dispose();
      store = null;
    }
    disposeSatinGoldFloorCache();
    disposeEraCachedGeos();
  };

  const evictLRU = (keep: AlternateEra): void => {
    while (built.size > MAX_RESIDENT_ERAS) {
      let oldest: AlternateEra | null = null;
      for (const id of built.keys()) {
        if (id !== keep) {
          oldest = id;
          break;
        }
      }
      if (!oldest) break;
      const stale = built.get(oldest)!;
      built.delete(oldest);
      stale.dispose();
    }
  };

  const show = (id: AlternateEra): BuiltEra => {
    const have = built.get(id);
    if (have) {
      // Refresh LRU recency.
      built.delete(id);
      built.set(id, have);
      return have;
    }
    store ??= new Store(materials, makeMats(materials), thirdTempleGroups, options);
    const next = BUILDERS[id](store);
    try {
      next.group.visible = false;
      if (atmosphere) next.setAtmosphere(atmosphere);
      next.applyShittah(shittah);
      next.setBroadWall?.(rishonBroadWall);
      next.setHoldGadol(sequenceActive);
      next.syncAvodah(dormantNow());
      group.add(next.group);
      next.group.updateMatrixWorld(true);
      if (next.survey) {
        if (options.surveyRoot) next.survey.visible = false;
        (options.surveyRoot ?? next.group).add(next.survey);
        next.survey.updateWorldMatrix(true, true);
      }
    } catch (error) {
      // childadded can throw during a WebGPU material upgrade after attachment.
      next.dispose();
      throw error;
    }
    built.set(id, next);
    evictLRU(id);
    return next;
  };

  return {
    group,
    get ready() { return store?.m.ready ?? idle; },
    getEra: () => era,
    setEra(next) {
      if (next === era) return;
      // Keep the current scene intact until the new group has been built and upgraded.
      const third = next === 'bayis_shlishi';
      const activeEra = third ? null : show(next);
      era = next;
      for (const o of thirdTempleGroups) o.visible = third;
      for (const [id, b] of built) {
        b.group.visible = id === next;
        if (b.survey && options.surveyRoot) b.survey.visible = id === next;
      }
      if (options.kohanimGroup) {
        options.kohanimGroup.userData.neededStations = activeEra ? activeEra.borrowedStations : undefined;
      }
      if (third && (built.size > 0 || store !== null)) {
        for (const stale of built.values()) stale.dispose();
        built.clear();
        releaseEraStore();
      }
      settle();
    },
    update(elapsed) {
      if (era === 'bayis_shlishi') return;
      settle();
      built.get(era)?.update(elapsed);
    },
    setAtmosphere(state) {
      atmosphere = state;
      for (const b of built.values()) b.setAtmosphere(state);
    },
    applyShittah(next) {
      shittah = { ...next };
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setSequenceActive(active) {
      sequenceActive = active;
      for (const b of built.values()) {
        b.setHoldGadol(active);
        b.syncAvodah(dormantNow());
      }
    },
    syncAvodahVisibility() {
      const dormant = dormantNow();
      for (const b of built.values()) b.syncAvodah(dormant);
    },
    setMishkanKerashim(mode) {
      shittah = { ...shittah, mishkanKerashim: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setMishkanRoof(mode) {
      shittah = { ...shittah, mishkanRoof: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setMishkanCourtyardMasach(mode) {
      shittah = { ...shittah, mishkanCourtyardMasach: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setMishkanDegalim(mode) {
      shittah = { ...shittah, mishkanDegalim: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setRishonUlamHeight(mode) {
      shittah = { ...shittah, rishonUlamHeight: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setRishonBroadWall(on) {
      rishonBroadWall = on;
      built.get('bayis_rishon')?.setBroadWall?.(on);
    },
    setSheniAzarahGates(mode) {
      shittah = { ...shittah, sheniAzarahGates: mode } as ShittahOptions;
      for (const b of built.values()) b.applyShittah(shittah);
    },
    getStationWorldPos(stationId, out) {
      if (era === 'bayis_shlishi') return false;
      return built.get(era)?.getStationWorldPos(stationId, out) ?? false;
    },
  };
}

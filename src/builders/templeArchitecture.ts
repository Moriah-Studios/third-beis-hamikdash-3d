/**
 * The buildings of the Third Beis HaMikdash: mount walls, gates, courts,
 * chambers, the House with its interiors, and the stream from the threshold.
 *
 * Every function below works in amos, in the axes of `data/dimensions.ts`.
 * `Kit.add` is the only place that converts to metres. A kit collects the parts
 * of one area and merges them into one mesh for each material and each entry in
 * the sources. It draws repeated ornaments with instancing, and one plain
 * stand-in throws the shadows of the whole area. So an area costs a few draw
 * calls, and a click still finds the right entry.
 *
 * Not built here: the altar, the ramp, the vessels, the tables and the people.
 */
import * as THREE from 'three';
import { CHALIFOS_WALL, chalifosWall, setChalifosMode } from './chalifos';
import { createSunbeamShafts } from './ambientAvodahFx';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH, AZARAH, BEIS_HACHALIFOS, BINYAN_ACHORAI, CORNER_KITCHENS, DUCHAN, GATES, GIZRAH, GOLDEN_VINE, HEICHAL,
  GATE_EILIM, INNER_WALLS, KODESH_HAKODASHIM, KOHANIM_CHAMBERS, LISHKOS_HAKODESH, LISHKOS_RAMCHAL, NORTH_GATE_SERVICE,
  LEVELS, MIZBEACH_HAOLAH, OUTER_CHAMBERS, carve, OUTER_WALLS, PARTITION, RITZPAH, ROOF, SANCTUARY, TAIM, TEFACH, ULAM, WATER_PATH, rampY,
} from '../data/dimensions';
import type { Bounds } from '../data/dimensions';
import { gradedTerrainHeightAt, onTerrainGradeChange, polarGridMinHeightAt, terrainHeightAt } from '../engine/scene';
import type { QualityPreset } from '../engine/scene';
import {
  ARCH_DB_NAME, IndexedDbGeometryCache, canCacheGeometry, deserializeBufferGeometry, formatGeometryCacheKey, masonryKey,
  serializeBufferGeometry,
} from '../engine/geometryWorkerPool';
import type { GeometryCacheKey, SerializedGeometry } from '../engine/geometryWorkerPool';
import { NATIVE_BUILD, isNativeApp } from '../platform';
import type { SculptedAssetSwapper } from './sculptedOrnamentLoader';
import { tagSource } from '../engine/sourceTags';
import { IndexedGeometryBuilder, IndexedTemplateCache } from '../engine/indexedGeometry';
import { batchShadowOutlines, detailLevels, indexGeometry, markShadowOnly, simplifyGeometry } from '../engine/visibility';
import {
  SHARED_DETAIL_MAPS, SHARED_FIRE_LIGHTS, createPropheticWaterMaterial, enableSolidCrossSection, importOptionalChunk, seededRandom,
} from '../materials/shaders';
import { SCALE_PIVOT_METERS } from '../data/units';
import { TILE_METERS, applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import {
  CORNICE_DROP, FLAG_TILE, PAVE_BAND, PAVE_BAY, PAVE_WALK, PAVE_WAY, SOCLE_CORNER, ShadedFaces, WallRun, bedrockMaterial, clipHalf, dressWall,
  latticeHash, layCollar, layCollarCorner, layPaving, laySocle, laySocleCorner, mitreBetween, rectPoly, smooth, smoothNoise, subtractConvex,
} from './mountMasonry';

export interface BuiltModule {
  group: THREE.Group;
  update: (elapsed: number) => void;
  /** Re-sync cloned architecture & Devir materials after async/runtime texture reloads. */
  syncMaterials: () => void;
  /** Lazily swap LOD-0 rosettes and pomegranates between procedural fallback and Meshopt GLBs. */
  setOrnamentQuality?: (q: QualityPreset) => Promise<void>;
  dispose?: () => void;
}

type P2 = readonly [number, number];
type P3 = readonly [number, number, number];
/** Direction that a wall runs in. Its thickness lies along the other one. */
type Axis = 'x' | 'z';
const signs = [-1, 1] as const;
/** Mirror a positive range to the side of `s`, lowest value first. */
const side = (s: number, a: number, b: number): P2 => (s < 0 ? [-b, -a] : [a, b]);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Centres of `n` equal bays between a and b. */
const bays = (a: number, b: number, n: number): number[] => range(n).map((i) => a + ((b - a) * (i + 0.5)) / n);
const lerp = THREE.MathUtils.lerp;
const DEG = THREE.MathUtils.DEG2RAD;

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/** `in…` materials are for rooms: they reflect a golden room instead of the sky. */
export type Mat =
  | 'limestone' | 'wetStone' | 'cutStone' | 'cutCedar' | 'wave' | 'wavePale' | 'waveBlue' | 'waveGreen' | 'shish' | 'kachal' | 'marmora' | 'pave' | 'gold' | 'relief' | 'bronze' | 'cedar' | 'milah' | 'rock'
  | 'inShish' | 'inKachal' | 'inWave' | 'inGold' | 'inSatin' | 'inFloor' | 'inBronze' | 'inRelief' | 'inCedar' | 'inDark' | 'inSilver' | 'inCarved' | 'paroches' | 'parochesBack' | 'dark' | 'ember' | 'iron' | 'lampFlame' | 'courtBand';

interface MasonryPalette {
  get(mat: Mat, distant?: boolean): THREE.Material;
  getVertexAO(mat: Mat, distant?: boolean): THREE.Material;
  /** A stable key, including the lighting and vertex colour variants. */
  nameOf(material: THREE.Material): string | undefined;
}

interface Palette extends MasonryPalette {
  /** Register a derived clone (such as a Devir probe clone) so `sync()` keeps its textures upgraded. */
  linkClone(base: THREE.MeshStandardMaterial, clone: THREE.MeshStandardMaterial): void;
  named(name: string): THREE.Material;
  /** Copy maps again when the library was upgraded after the rooms were built. */
  sync(): void;
}

let room: THREE.DataTexture | null = null;
let activeInteriorEnvMap: THREE.Texture | null = null;
let activeDevirEnvMap: THREE.Texture | null = null;
const activeInteriorMats = new Set<WeakRef<THREE.MeshStandardMaterial>>();
const activeDevirMats = new Set<WeakRef<THREE.MeshStandardMaterial>>();

/** Bind a live CubeCamera-baked Sanctuary HDR PMREM cubemap to all interior metallic/gold materials (null reverts to procedural goldenRoom). */
export function setInteriorReflectionEnvMap(envMap: THREE.Texture | null): void {
  activeInteriorEnvMap = envMap;
  const target = envMap ?? goldenRoom();
  for (const ref of activeInteriorMats) {
    const m = ref.deref();
    if (!m) {
      activeInteriorMats.delete(ref);
      continue;
    }
    if (m.envMap !== target) {
      m.envMap = target;
      m.needsUpdate = true;
    }
  }
  if (!activeDevirEnvMap) {
    for (const ref of activeDevirMats) {
      const m = ref.deref();
      if (!m) {
        activeDevirMats.delete(ref);
        continue;
      }
      if (m.envMap !== target) {
        m.envMap = target;
        m.needsUpdate = true;
      }
    }
  }
}

/** Bind a dedicated Kodesh HaKodashim (Devir) CubeCamera HDR PMREM cubemap to Devir interior gold materials. */
export function setDevirReflectionEnvMap(envMap: THREE.Texture | null): void {
  activeDevirEnvMap = envMap;
  const target = envMap ?? activeInteriorEnvMap ?? goldenRoom();
  for (const ref of activeDevirMats) {
    const m = ref.deref();
    if (!m) {
      activeDevirMats.delete(ref);
      continue;
    }
    if (m.envMap !== target) {
      m.envMap = target;
      m.needsUpdate = true;
    }
  }
}

/** Register a Sanctuary vessel or earlier-era interior material to receive live Heichal or Devir reflection probes. */
export function registerInteriorEnvMaterial(
  mat: THREE.MeshStandardMaterial,
  zone: 'heichal' | 'devir' = 'heichal',
): void {
  const target = zone === 'devir'
    ? (activeDevirEnvMap ?? activeInteriorEnvMap ?? goldenRoom())
    : (activeInteriorEnvMap ?? goldenRoom());
  if (zone === 'devir') activeDevirMats.add(new WeakRef(mat));
  else activeInteriorMats.add(new WeakRef(mat));
  if (mat.envMap !== target) {
    mat.envMap = target;
    mat.needsUpdate = true;
  }
}

/** A soft picture of a lamp-lit golden room, used only for reflections. Everyone shares one copy. */
export const goldenRoom = (): THREE.DataTexture => (room ??= paintRoom());

function paintRoom(): THREE.DataTexture {
  const w = 256;
  const h = 128;
  const data = new Uint16Array(w * h * 4);
  const lamps: [u: number, v: number, size: number, power: number][] = [
    [0.02, 0.72, 0.044, 5.5], [0.25, 0.70, 0.028, 7.5], [0.36, 0.71, 0.028, 6.2], [0.5, 0.58, 0.06, 4.0],
    [0.64, 0.71, 0.028, 6.2], [0.75, 0.70, 0.028, 7.5], [0.86, 0.72, 0.028, 6.0], [0.14, 0.71, 0.028, 6.0],
    [0.25, 0.47, 0.024, 5.0], [0.75, 0.47, 0.024, 3.0],
  ];
  for (let y = 0, o = 0; y < h; y++) {
    const v = (y + 0.5) / h; // 0 = floor, 1 = ceiling
    for (let x = 0; x < w; x++, o += 4) {
      const u = (x + 0.5) / w;
      // Panels and pilasters give the gold something to mirror: stronger dark bronze-amber recesses sharpen relief depth.
      const panel = 0.56 + 0.44 * Math.cos(u * Math.PI * 2 * 12) * Math.cos((v - 0.5) * Math.PI * 9);
      const wall = THREE.MathUtils.smoothstep(v, 0.22, 0.42) * (1 - THREE.MathUtils.smoothstep(v, 0.74, 0.9));
      // Warm sunlit floor bounce below and amber-warm ceiling bounce so flat +Y gold (Kapores) stays rich gold, not silver-grey.
      const floorBounce = lerp(0.26, 0.13, THREE.MathUtils.smoothstep(v, 0.0, 0.28));
      const ceilingShade = lerp(1.0, 0.72, THREE.MathUtils.smoothstep(v, 0.74, 1.0));
      const zenith = THREE.MathUtils.smoothstep(v, 0.62, 1.0);
      let k = lerp(floorBounce, 0.74 * panel, wall) * ceilingShade;
      for (const [lu, lv, size, power] of lamps) {
        let du = Math.abs(u - lu);
        du = Math.min(du, 1 - du) * 2;
        const d = (du * du + (v - lv) * (v - lv)) / (size * size);
        k += power * Math.exp(-d * 2.2);
      }
      data[o] = THREE.DataUtils.toHalfFloat(k * lerp(1.0, 1.08, zenith));
      data[o + 1] = THREE.DataUtils.toHalfFloat(k * lerp(0.72, 0.68, zenith));
      data[o + 2] = THREE.DataUtils.toHalfFloat(k * lerp(0.4, 0.22, zenith));
      data[o + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const LIBRARY: Partial<Record<Mat, MaterialName>> = {
  limestone: 'jerusalemLimestone', wetStone: 'jerusalemLimestone', cutStone: 'jerusalemLimestone', cutCedar: 'lebanonCedar', wave: 'marbleWaveWall',
  wavePale: 'marbleWaveWall', waveBlue: 'marbleWaveWall', waveGreen: 'marbleWaveWall', shish: 'avneiShish', kachal: 'avneiKachal',
  marmora: 'avneiMarmora', courtBand: 'avneiShish', pave: 'courtyardPavement', gold: 'pureGold', relief: 'goldCheruvimRelief', bronze: 'corinthianBronze',
  cedar: 'lebanonCedar', milah: 'lebanonCedar', rock: 'evenHaShtiyah', paroches: 'parochesTapestry', parochesBack: 'parochesBackTapestry',
  inShish: 'avneiShish', inKachal: 'avneiKachal', inWave: 'marbleWaveWall', inGold: 'pureGold', inSatin: 'pureGold', inFloor: 'pureGold', inBronze: 'corinthianBronze',
  inRelief: 'goldCheruvimRelief', inCedar: 'lebanonCedar', inDark: 'lebanonCedar', inSilver: 'silverVessel', inCarved: 'pureGold',
};
/**
 * Changes to the copies that this module makes. The sun rises on the axis of
 * the House, so polished metal and white stone that face east would burn out.
 * `shade` multiplies the colour, `rough` replaces the roughness factor.
 */
const FINISH: Partial<Record<Mat, { shade?: number; rough?: number; roughScale?: number; tint?: P3 }>> = {
  milah: { tint: [1.15, 0.72, 0.38], rough: 0.63 },
  limestone: { shade: 0.82 }, cutStone: { shade: 0.96, rough: 0.88 }, cutCedar: { shade: 1.0, rough: 0.78 }, wave: { shade: 0.8, rough: 0.5 },
  shish: { shade: 0.74, roughScale: 1.35 }, marmora: { shade: 0.85, roughScale: 1.25 }, courtBand: { shade: 0.92, roughScale: 1.6 }, kachal: { roughScale: 1.2 }, gold: { rough: 1.0 },
  relief: { shade: 0.8, rough: 0.62 }, inRelief: { rough: 0.4 }, inShish: { shade: 0.76, roughScale: 1.15 },
  // Every surface of the Heichal and the Devir is gold (I Melachim 6:22), told apart by how it was worked.
  // Bright burnished gold on mouldings, stiles, rosettes and pillars.
  inGold: { rough: 0.46 },
  // Brushed, warmer old gold on the grounds of the walls and the hollows of the ceilings.
  inSatin: { shade: 0.9, rough: 0.85, tint: [1, 0.92, 0.78] },
  // Reflective brushed satin-gold floor (amended Article VI §3): whisper-subtle hammered micro-relief + live interior reflection probe.
  inFloor: { shade: 0.92, rough: 0.32, tint: [1, 0.95, 0.84] },
  // The carved figures and the plaques have the highest polish.
  inCarved: { rough: 0.37 },
  inDark: { shade: 0.13, rough: 0.95 }, inSilver: { rough: 0.32 },
};
/**
 * The three courses of Sukkah 51b, told apart in strong light. They are cut from one marble, so they
 * share its material and carry their tint in the corners of the mesh. One draw then covers all three.
 */
const TINT: Partial<Record<Mat, { of: Mat; tint: P3 }>> = {
  wavePale: { of: 'wave', tint: [0.975, 0.888, 0.75] },
  waveBlue: { of: 'wave', tint: [0.563, 0.713, 0.9] },
  waveGreen: { of: 'wave', tint: [0.613, 0.813, 0.675] },
  // Limestone that the spray of the falling stream keeps wet.
  wetStone: { of: 'limestone', tint: [0.4, 0.45, 0.45] },
};
/** 'dark' beside limestone is this tint of it: the deep shade in a window or a hearth. */
const SHADE: P3 = [0.016, 0.012, 0.008];
/** The materials that read a tint. Every mesh of theirs must carry one. */
const TINTED: ReadonlySet<Mat> = new Set<Mat>(['limestone', 'wave', 'inCarved', 'inRelief', 'inSatin', 'courtBand']);
/** Static masonry materials eligible for compile-time baked soffit + floor-junction vertex AO (strictly excludes gold/metal/wood/emissive/paroches/inFloor). */
const ARCH_AO_MATS: ReadonlySet<Mat> = new Set<Mat>(['limestone', 'wave', 'shish', 'kachal', 'marmora', 'pave']);
/** Strength of the light of an oil lamp's flame by day and after dark. */
const LAMP_FLAME = [2.8, 3.6] as const;
/** One relief register is half of its tile (gold-cheruvim-relief-v4.webp has two rows). At this size it is 6 amos high. */
const RELIEF_TILE = 12 * AMAH;

function tileSize(mat: Mat): readonly [number, number] {
  if (mat === 'inRelief' || mat === 'relief') return [RELIEF_TILE, RELIEF_TILE];
  if (mat === 'cedar' || mat === 'milah' || mat === 'inCedar') return [2.88, 2.88];
  const name = LIBRARY[mat];
  return name ? TILE_METERS[name] : [1, 1];
}

const paletteKey = (mat: Mat, distant: boolean, ao: boolean): string => `${mat}|${distant ? 1 : 0}|${ao ? 1 : 0}`;

function createPalette(library: MaterialLibrary): Palette {
  const made = new Map<Mat, THREE.Material>();
  const linked: { mat: Mat; copy: THREE.MeshStandardMaterial; source: THREE.MeshStandardMaterial }[] = [];
  const interiorMats: THREE.MeshStandardMaterial[] = [];
  const inherit = (mat: Mat, copy: THREE.MeshStandardMaterial, source: THREE.MeshStandardMaterial) => {
    const { shade = 1, rough, roughScale, tint } = FINISH[mat] ?? {};
    copy.normalMap = mat === 'inFloor' ? SHARED_DETAIL_MAPS.beatenGoldNormal.value : source.normalMap;
    if (mat === 'inFloor') {
      copy.map = null;
      if (copy.normalScale) copy.normalScale.set(0.05, 0.05);
      copy.aoMap = null;
      copy.roughnessMap = null;
      copy.metalnessMap = null;
      copy.roughness = rough ?? 0.32;
      copy.metalness = 0.96;
      copy.color.set('#e2b150').multiplyScalar(shade);
      if (tint) copy.color.multiply(new THREE.Color(...tint));
      copy.defines = { ...copy.defines, TB_NO_SHEET_WAVE: '' };
      copy.needsUpdate = true;
      return;
    }
    copy.map = source.map;
    if (mat === 'inSilver' && copy.normalScale) copy.normalScale.set(0.05, 0.05);
    if (mat === 'inGold' && copy.normalScale) copy.normalScale.set(0.28, 0.28);
    copy.aoMap = source.aoMap;
    copy.roughnessMap = source.roughnessMap;
    copy.metalnessMap = source.metalnessMap;
    copy.roughness = THREE.MathUtils.clamp(rough !== undefined ? rough : source.roughness * (roughScale ?? 1), 0.04, 1.0);
    copy.metalness = source.metalness;
    copy.color.copy(source.color).multiplyScalar(shade);
    if (tint) copy.color.multiply(new THREE.Color(...tint));
    copy.needsUpdate = true;
  };
  const make = (mat: Mat): THREE.Material => {
    if (mat === 'dark') {
      const dark = new THREE.MeshStandardMaterial({ name: 'deep shade', color: '#15110c', roughness: 1 });
      dark.defines = { ...dark.defines, TB_NO_POINT_LIGHTS: '' };
      return dark;
    }
    if (mat === 'ember') {
      const ember = new THREE.MeshStandardMaterial({
        name: 'hearth embers', color: '#3a1408', roughness: 1, emissive: '#ff5a14', emissiveIntensity: 1.6,
      });
      ember.defines = { ...ember.defines, TB_NO_POINT_LIGHTS: '' };
      return ember;
    }
    if (mat === 'iron') {
      const iron = new THREE.MeshStandardMaterial({ name: 'forged iron', color: '#6b696a', metalness: 0.55, roughness: 0.5 });
      iron.defines = { ...iron.defines, TB_NO_POINT_LIGHTS: '' };
      return iron;
    }
    if (mat === 'lampFlame') {
      const flame = new THREE.MeshStandardMaterial({
        name: 'oil lamp flame', color: '#4a1c06', roughness: 1, emissive: '#ff9d3b', emissiveIntensity: LAMP_FLAME[0],
      });
      flame.defines = { ...flame.defines, TB_NO_POINT_LIGHTS: '' };
      return flame;
    }
    const source = library[LIBRARY[mat]!];
    const indoors = mat.startsWith('in');
    if (!indoors && !FINISH[mat]) return source;
    const copy = source.clone();
    copy.defines = { ...source.defines, ...copy.defines };
    copy.name = `${source.name} (${mat === 'inCarved' ? 'carved' : mat === 'inSatin' ? 'satin' : indoors ? 'room' : 'masonry'})`;
    copy.vertexColors = TINTED.has(mat);
    if (indoors) {
      copy.envMap = activeInteriorEnvMap ?? goldenRoom();
      copy.envMapIntensity = { inGold: 0.90, inSatin: 0.66, inFloor: 1.18, inBronze: 1.0, inSilver: 1.1, inRelief: 1.04, inCedar: 0.6, inCarved: 1.08 }[mat as string] ?? 0.62;
      copy.defines = { ...copy.defines, TB_INDOOR_SURFACE: '' };
      if (mat !== 'inFloor') {
        copy.onBeforeCompile = source.onBeforeCompile;
        copy.customProgramCacheKey = source.customProgramCacheKey;
      }
      interiorMats.push(copy);
      activeInteriorMats.add(new WeakRef(copy));
    } else {
      // Material.clone drops the shader patch that breaks up visible repetition.
      copy.onBeforeCompile = source.onBeforeCompile;
      copy.customProgramCacheKey = source.customProgramCacheKey;
    }
    inherit(mat, copy, source);
    if (mat === 'cutStone') enableSolidCrossSection(copy, 'limestone_strata');
    else if (mat === 'cutCedar') enableSolidCrossSection(copy, 'cedar_cut');
    if (mat === 'courtBand') {
      // From far above, fifteen millimetres are less than one step of the depth buffer. One step nearer settles it.
      // No slope factor: at a low angle that would pull the bands through a floor laid over them.
      copy.polygonOffset = true;
      copy.polygonOffsetFactor = 0;
      copy.polygonOffsetUnits = -1;
    }
    linked.push({ mat, copy, source });
    return copy;
  };
  const distantCache = new WeakMap<THREE.Material, THREE.Material>();
  const noPointLights = (base: THREE.Material, mat: Mat): THREE.Material => {
    let copy = distantCache.get(base);
    if (!copy) {
      if (base instanceof THREE.MeshStandardMaterial) {
        const m = base.clone();
        m.name = `${base.name} (outer)`;
        m.onBeforeCompile = base.onBeforeCompile;
        m.customProgramCacheKey = base.customProgramCacheKey;
        m.defines = { ...base.defines, ...m.defines, TB_NO_POINT_LIGHTS: '' };
        const libName = LIBRARY[mat];
        if (libName) linked.push({ mat, copy: m, source: library[libName] });
        copy = m;
      } else {
        copy = base;
      }
      distantCache.set(base, copy);
    }
    return copy;
  };
  const vertexAOCache = new WeakMap<THREE.Material, THREE.Material>();
  const get = (mat: Mat, distant = false): THREE.Material => {
    let material = made.get(mat);
    if (!material) made.set(mat, (material = make(mat)));
    return distant && !mat.startsWith('in') ? noPointLights(material, mat) : material;
  };
  const names = new Map<THREE.Material, string>();
  const note = <T extends THREE.Material>(material: T, mat: Mat, distant: boolean, ao: boolean): T => {
    if (!names.has(material)) names.set(material, paletteKey(mat, distant, ao));
    return material;
  };
  const palette: Palette = {
    get: (mat, distant = false) => note(get(mat, distant), mat, distant, false),
    getVertexAO(mat, distant = false) {
      const base = palette.get(mat, distant);
      if (!ARCH_AO_MATS.has(mat) || !(base instanceof THREE.MeshStandardMaterial) || base.vertexColors) return base;
      let copy = vertexAOCache.get(base);
      if (!copy) {
        const m = base.clone();
        m.name = `${base.name} (ao)`;
        m.vertexColors = true;
        m.side = THREE.FrontSide;
        m.onBeforeCompile = base.onBeforeCompile;
        m.customProgramCacheKey = base.customProgramCacheKey;
        m.defines = { ...base.defines };
        const libName = LIBRARY[mat];
        if (libName) linked.push({ mat, copy: m, source: library[libName] });
        copy = m;
        vertexAOCache.set(base, copy);
      }
      return note(copy, mat, distant, true);
    },
    linkClone(base, clone) {
      const entry = linked.find((l) => l.copy === base);
      if (entry) linked.push({ mat: entry.mat, copy: clone, source: entry.source });
      const name = names.get(base);
      if (name) names.set(clone, name);
    },
    nameOf: (material) => names.get(material),
    named(name) {
      const [mat, distant, ao] = name.split('|') as [Mat, string, string];
      return ao === '1' ? palette.getVertexAO(mat, distant === '1') : palette.get(mat, distant === '1');
    },
    sync() {
      for (const { mat, copy, source } of linked) {
        const needsSync = mat === 'inFloor'
          ? copy.normalMap !== SHARED_DETAIL_MAPS.beatenGoldNormal.value
          : copy.map !== source.map;
        if (needsSync) inherit(mat, copy, source);
      }
      for (const m of interiorMats) {
        const target = activeInteriorEnvMap ?? goldenRoom();
        if (m.envMap !== target) {
          m.envMap = target;
          m.needsUpdate = true;
        }
      }
    },
  };
  return palette;
}

// ---------------------------------------------------------------------------
// Geometry kit
// ---------------------------------------------------------------------------

interface AddOptions {
  /** Keep the geometry's own UVs. The caller has already scaled them. */
  ownUV?: boolean;
  /** Tile size in metres, when it differs from the material's normal one. */
  tile?: readonly [number, number];
  /** Moves the pattern, in amos. Use it to start a course or register at a given height. */
  from?: P3;
  /** Versions for a distance, finest first. `error` is how far each strays from the full shape, in amos. */
  coarse?: readonly { geometry: THREE.BufferGeometry; error: number }[];
}
interface Opening { a: P2; y: P2; arch?: boolean }
interface PutOptions { ry?: number; s?: number | P3; matrix?: THREE.Matrix4 }
interface OrnamentPart {
  mat: Mat;
  geometry: THREE.BufferGeometry;
  /** Versions for a distance, finest first. `error` is how far each strays from the full shape, in amos at scale 1. */
  coarse?: { geometry: THREE.BufferGeometry; error: number }[];
  /** From this error on, in amos at scale 1, nothing is drawn. For ornaments that shrink to a speck. */
  gone?: number;
  /**
   * A separate outline joins the shadow of the area. A number lets it throw its own shadow
   * for as long as this width, in amos, covers a pixel. Without either it throws none.
   */
  shadow?: THREE.BufferGeometry | number;
  /** For carved work that faces +Z: hollows narrower than this, in amos at scale 1, are darkened. */
  patina?: number;
}
/** Corners in metres, three for each triangle. */
interface Shape { position: Float32Array; normal: Float32Array; uv: Float32Array }
/** One part of a batch: its full shape and then any coarser ones, with their errors in metres. */
interface Part { shapes: Shape[]; errors: number[]; tint?: P3; casts: boolean }
/** The parts of a kit that share one entry in the Torah sources (kept separate when part of the cutaway sanctuary roof). */
interface Section { source: string; roof: boolean; variant: readonly string[]; parts: Map<Mat, Part[]>; placed: Map<string, THREE.Matrix4[]> }

/** A crowd of ornaments or a shadow with more triangles than this is cut in two, so that a view needs only the near half in full. */
const SECTOR = 60000;
/** Larger sector threshold for static single-material instanced ornaments (reduces splits on pooled columns & palms). */
const INSTANCED_SECTOR = 360000;
/** The plain columns of the courts stand in rows of 200 m. About twenty of them go together, so that only the near ones are in full detail. */
const COLUMN_SECTOR = 27000;
/** Parts with a smaller radius than this, in metres, throw no shadow: studs, sills and small mouldings. */
const TINY = 0.35;
/** Nor do parts thinner than this, in metres. Their shadow would be finer than the shadow map. */
const THIN = 0.15;
/** A width that is always below a pixel. It tells the engine that a mesh never needs a place in the shadow map. */
const NO_SHADOW = 1e-6;
/** The earlier Temples copy these parts. A stand-in would stay behind, so they throw their own shadows. */
const LENT: ReadonlySet<string> = new Set(['heichal_doors', 'golden_vine', 'even_hashtiyah']);
/** Sources that must stay in their own Mesh/group (copied by earlier Temples or toggled independently by Shittah). */
const UNMERGED: ReadonlySet<string> = new Set(['heichal_doors', 'golden_vine', 'even_hashtiyah', 'paroches']);
/**
 * Sculpted ornaments that stay in one batch per wing, instead of joining the pool of the whole mount or court.
 * One detail level serves a whole batch, by the distance from the eye to its box. In a pooled box the eye is always
 * at distance 0, so every far instance would keep the close-up sculpted LOD-0 and nothing would be frustum-culled.
 *
 * `rosette`, `palm` and `palmGold` are of pooled materials, so they need this entry. `palmIn` and `grapes` are carved
 * room gold (`inCarved`), which the pools already leave out; they are listed so that a change there cannot pool them.
 * `rosetteIn` (`inGold`) and `pomegranate` (`inBronze`) are left out too, and never reach beyond one room or the two
 * pillars of the Ulam.
 */
const LOCALIZED_ORNAMENTS: ReadonlySet<string> = new Set(['rosette', 'palm', 'palmGold', 'palmIn', 'grapes']);

interface Span { end: number; source: string }
interface SourceParts { source: string; parts: Part[] }

/** Multiple source entries sharing one material in a single draw call; raycast picks the exact sourceId by faceIndex. */
class Merged extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly spans: readonly Span[]) {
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
/** Multiple source entries sharing one instanced ornament geometry & material; raycast picks sourceId by instanceId. */
class SourcedInstancedMesh extends THREE.InstancedMesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly sources: readonly string[]) {
    super(geometry, material, sources.length);
  }

  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const first = hits.length;
    super.raycast(raycaster, hits);
    let nearest: THREE.Intersection | null = null;
    for (let i = first; i < hits.length; i++) {
      const hit = hits[i]!;
      if (hit.distance > raycaster.far) continue;
      if (!nearest || hit.distance < nearest.distance) nearest = hit;
    }
    if (!nearest) return;
    const active = nearest.instanceId ?? -1;
    const source = this.sources[this.userData.instanceSourceRemap?.[active] ?? active];
    if (source) tagSource(this, source);
    else delete this.userData.sourceId;
  }
}

/**
 * True for an ornament that moves when the ground changes: the boulders of the stream. The engine keeps its own copy
 * of the placements of all others, so they stay where they were built. A mesh has the name of its area in front.
 */
const isReseated = (name: string): boolean => name.endsWith('boulder');
/** Triangles in one batch of them. The engine leaves out whole batches only, so they are small. */
const RESEATED_SECTOR = 16000;

/**
 * Merge sibling static InstancedMesh / detailLevels ornament entries sharing identical LOD geometries,
 * material, and shadow flags, preserving per-instance `sourceId` picking and LOD switching.
 */
function mergeMatchingInstancedOrnaments(root: THREE.Group, includeNestedNonRoof = false): void {
  const candidates: Array<{ owner: THREE.Object3D; versions: THREE.InstancedMesh[]; errors: readonly number[]; source: string }> = [];
  const collectFrom = (group: THREE.Group): void => {
    for (const child of group.children) {
      if (includeNestedNonRoof && child instanceof THREE.Group && !Array.isArray(child.userData?.detailErrors)) {
        if (child.userData?.sanctuaryRoof || !child.userData?.sourceId) continue;
        if (child.name.includes('heichal-doors') || child.name.includes('golden_vine') || child.name.includes('even_hashtiyah')) continue;
        collectFrom(child);
        continue;
      }
      if (child instanceof THREE.InstancedMesh && !(child instanceof SourcedInstancedMesh) && child.count > 0) {
        candidates.push({ owner: child, versions: [child], errors: [0], source: (child.userData?.sourceId as string | undefined) ?? '' });
      } else if (child instanceof THREE.Group && Array.isArray(child.userData?.detailErrors)) {
        const errors = child.userData.detailErrors as readonly number[];
        if (!child.children.length || child.children.length !== errors.length) continue;
        if (!child.children.every((c) => c instanceof THREE.InstancedMesh && !(c instanceof SourcedInstancedMesh))) continue;
        const versions = child.children as THREE.InstancedMesh[];
        // Columns stay in sectors, each with a distance of its own.
        if (versions[0]!.count === 0 || versions[0]!.userData.holdsShape) continue;
        candidates.push({ owner: child, versions, errors, source: (versions[0]!.userData?.sourceId as string | undefined) ?? '' });
      }
    }
  };
  collectFrom(root);
  const buckets = new Map<string, typeof candidates>();
  for (const item of candidates) {
    const first = item.versions[0]!;
    if (Array.isArray(first.material)) continue;
    const key = [
      first.name,
      first.material.uuid,
      first.castShadow ? 1 : 0,
      first.receiveShadow ? 1 : 0,
      item.versions.map((v) => v.geometry.uuid).join(','),
      item.versions.map((v) => (v.visible ? 1 : 0)).join(','),
    ].join('|');
    let list = buckets.get(key);
    if (!list) buckets.set(key, (list = []));
    list.push(item);
  }
  const mat4 = new THREE.Matrix4();
  for (const items of buckets.values()) {
    if (items.length < 2) continue;
    const sample = items[0]!;
    const levels = sample.versions.length;
    const sources: string[] = [];
    const matrices: THREE.Matrix4[] = [];
    for (const item of items) {
      const m0 = item.versions[0]!;
      const fallbackSrc = item.source || (item.owner.parent?.userData?.sourceId as string | undefined) || '';
      for (let i = 0; i < m0.count; i++) {
        m0.getMatrixAt(i, mat4);
        matrices.push(mat4.clone());
        sources.push(fallbackSrc);
      }
    }
    const width = (sample.versions[0]!.userData?.shadowWidth as number | undefined) ?? NO_SHADOW;
    const mergedVersions = Array.from({ length: levels }, (_, k) => {
      const ref = sample.versions[k]!;
      const count = ref.count === 0 ? 0 : matrices.length;
      const mesh = count > 0
        ? new SourcedInstancedMesh(ref.geometry, ref.material as THREE.Material, sources)
        : new THREE.InstancedMesh(ref.geometry, ref.material as THREE.Material, 0);
      for (let i = 0; i < count; i++) mesh.setMatrixAt(i, matrices[i]!);
      mesh.visible = ref.visible;
      if (count > 0) mesh.computeBoundingSphere();
      mesh.name = ref.name;
      mesh.castShadow = ref.castShadow;
      mesh.receiveShadow = ref.receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.userData.shadowWidth = width;
      mesh.userData.architecturalInstances = count > 1 && !isReseated(ref.name);
      if (k === 0 && ref.userData?.sculptAsset) mesh.userData.sculptAsset = ref.userData.sculptAsset;
      if (sources[0]) tagSource(mesh, sources[0]);
      return mesh;
    });
    const mergedErrors = Array.from({ length: levels }, (_, k) => Math.max(...items.map((it) => it.errors[k]!)));
    for (const item of items) {
      item.owner.removeFromParent();
      for (const version of item.versions) version.dispose();
    }
    root.add(mergedVersions.length > 1 ? detailLevels(mergedVersions, mergedErrors) : mergedVersions[0]!);
  }
}

/** Two faces closer than this, in metres, touch. */
const FLUSH = 5e-4;
/** Side of a cell in the table of solid blocks, in metres. */
const CELL = 6;
/** Throws a shadow and is not in the picture. */
const CASTER = new THREE.MeshBasicMaterial({ name: 'architecture shadow', colorWrite: false, depthWrite: false });

/** Geometry from loose triangles. Closed solids are turned so that they face outwards. */
function fromTriangles(points: number[], closed: boolean): THREE.BufferGeometry {
  if (closed) {
    let volume = 0;
    for (let i = 0; i < points.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = points.slice(i, i + 9) as [
        number, number, number, number, number, number, number, number, number];
      volume += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    if (volume < 0) {
      for (let i = 0; i < points.length; i += 9) {
        for (let k = 0; k < 3; k++) {
          const keep = points[i + 3 + k]!;
          points[i + 3 + k] = points[i + 6 + k]!;
          points[i + 6 + k] = keep;
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Closed outward-winding box with 45-degree chamfered edges and clipped triangular corners.
 * Produces 44 flat-shaded triangles (6 main faces + 12 edge bevels + 8 corner facets) so
 * stone and gold arrises catch crisp raking highlights instead of razor-sharp 90-degree edges.
 */
export function chamferBox(w: number, h: number, d: number, bevel: number, tile: readonly [number, number] = TILE_METERS.jerusalemLimestone): THREE.BufferGeometry {
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;
  const b = Math.min(bevel, hx * 0.45, hy * 0.45, hz * 0.45);
  if (!(b > 1e-4)) return new THREE.BoxGeometry(w, h, d);
  const ix = hx - b;
  const iy = hy - b;
  const iz = hz - b;
  const [tu, tv] = tile;
  const pos = new Float32Array(44 * 9);
  const norm = new Float32Array(44 * 9);
  const uv = new Float32Array(44 * 6);
  let pv = 0;
  let uvO = 0;

  const tri = (a: P3, bPt: P3, c: P3, nx: number, ny: number, nz: number): void => {
    const ux = bPt[0] - a[0], uy = bPt[1] - a[1], uz = bPt[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    const flip = cx * nx + cy * ny + cz * nz < 0;
    const p1 = flip ? c : bPt;
    const p2 = flip ? bPt : c;
    const inv = 1 / Math.hypot(nx, ny, nz);
    const unx = nx * inv, uny = ny * inv, unz = nz * inv;
    const ax = Math.abs(unx), ay = Math.abs(uny), az = Math.abs(unz);
    for (const pt of [a, p1, p2]) {
      pos[pv] = pt[0]; pos[pv + 1] = pt[1]; pos[pv + 2] = pt[2];
      norm[pv] = unx; norm[pv + 1] = uny; norm[pv + 2] = unz;
      pv += 3;
      const mx = pt[0] * AMAH, my = pt[1] * AMAH, mz = pt[2] * AMAH;
      let u: number;
      let v: number;
      if (ay >= ax && ay >= az) { u = mx; v = -mz * (uny >= 0 ? 1 : -1); }
      else if (ax >= az) { u = -mz * (unx >= 0 ? 1 : -1); v = my; }
      else { u = mx * (unz >= 0 ? 1 : -1); v = my; }
      uv[uvO] = u / tu; uv[uvO + 1] = v / tv;
      uvO += 2;
    }
  };
  const quad = (a: P3, bPt: P3, c: P3, dPt: P3, nx: number, ny: number, nz: number): void => {
    tri(a, bPt, c, nx, ny, nz);
    tri(a, c, dPt, nx, ny, nz);
  };
  const vX = (sx: number, sy: number, sz: number): P3 => [sx * hx, sy * iy, sz * iz];
  const vY = (sx: number, sy: number, sz: number): P3 => [sx * ix, sy * hy, sz * iz];
  const vZ = (sx: number, sy: number, sz: number): P3 => [sx * ix, sy * iy, sz * hz];

  // 6 main faces
  for (const s of signs) {
    quad(vX(s, -1, -1), vX(s, -1, 1), vX(s, 1, 1), vX(s, 1, -1), s, 0, 0);
    quad(vY(-1, s, -1), vY(-1, s, 1), vY(1, s, 1), vY(1, s, -1), 0, s, 0);
    quad(vZ(-1, -1, s), vZ(1, -1, s), vZ(1, 1, s), vZ(-1, 1, s), 0, 0, s);
  }
  // 12 45-degree edge chamfers
  for (const s1 of signs) {
    for (const s2 of signs) {
      quad(vX(s1, s2, -1), vX(s1, s2, 1), vY(s1, s2, 1), vY(s1, s2, -1), s1, s2, 0);
      quad(vX(s1, -1, s2), vX(s1, 1, s2), vZ(s1, 1, s2), vZ(s1, -1, s2), s1, 0, s2);
      quad(vY(-1, s1, s2), vY(1, s1, s2), vZ(1, s1, s2), vZ(-1, s1, s2), 0, s1, s2);
    }
  }
  // 8 corner bevel triangles
  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        tri(vX(sx, sy, sz), vY(sx, sy, sz), vZ(sx, sy, sz), sx, sy, sz);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * The solid blocks of an area. Walls are built up from blocks, with mouldings and pilasters let
 * into them, so many faces lie inside another block or flat against it. Nobody can ever see those.
 */
class Solids {
  /** The blocks that reach into each cell. Each takes six numbers: its lowest corner and then its highest. */
  private readonly cells = new Map<number, number[]>();
  /** The normal of the triangle in question. Its length does not matter. */
  private readonly facing = new Float64Array(3);

  private static key(x: number, z: number): number { return x * 65536 + z; }

  /** `block` is the lowest corner and then the highest one, in metres. */
  add(block: readonly number[]): void {
    const [x0, , z0, x1, , z1] = block.map((v) => Math.floor(v / CELL)) as [number, number, number, number, number, number];
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = Solids.key(x, z);
        const list = this.cells.get(key);
        if (list) list.push(...block);
        else this.cells.set(key, [...block]);
      }
    }
  }

  /** A shape without its buried triangles. */
  bare(shape: Shape): Shape {
    const { position, normal, uv } = shape;
    const count = position.length / 9;
    const open = new Uint32Array(count);
    let left = 0;
    for (let i = 0; i < count; i++) if (!this.buries(position, i * 9)) open[left++] = i;
    if (left === count) return shape;
    const pick = (from: Float32Array, size: number): Float32Array => {
      const to = new Float32Array(left * size);
      for (let at = 0, o = 0; at < left; at++) {
        const start = open[at]! * size;
        for (let k = 0; k < size; k++) to[o++] = from[start + k]!;
      }
      return to;
    };
    return { position: pick(position, 9), normal: pick(normal, 9), uv: pick(uv, 6) };
  }

  private buries(p: Float32Array, o: number): boolean {
    const cell = (k: number) => Math.floor((p[o + k]! + p[o + 3 + k]! + p[o + 6 + k]!) / 3 / CELL);
    const blocks = this.cells.get(Solids.key(cell(0), cell(2)));
    if (!blocks) return false;
    const { facing } = this;
    for (let k = 0; k < 3; k++) {
      const [u, v] = [(k + 1) % 3, (k + 2) % 3];
      facing[k] = (p[o + 3 + u]! - p[o + u]!) * (p[o + 6 + v]! - p[o + v]!) - (p[o + 3 + v]! - p[o + v]!) * (p[o + 6 + u]! - p[o + u]!);
    }
    next: for (let i = 0; i < blocks.length; i += 6) {
      for (let k = 0; k < 3; k++) {
        const a = p[o + k]!, b = p[o + 3 + k]!, c = p[o + 6 + k]!;
        const low = Math.min(a, b, c);
        const high = Math.max(a, b, c);
        const from = blocks[i + k]!, to = blocks[i + 3 + k]!;
        if (low < from - FLUSH || high > to + FLUSH) continue next;
        // In the skin of the block: a face that looks outwards shows, one that looks inwards does not.
        const skin = low > to - FLUSH ? 1 : high < from + FLUSH ? -1 : 0;
        if (facing[k]! * skin > 0) continue next;
      }
      return true;
    }
    return false;
  }
}

export class Kit {
  readonly group = new THREE.Group();
  private readonly sections = new Map<string, Section>();
  private readonly solids = new Solids();
  private readonly templates = new IndexedTemplateCache();
  private readonly scratch = new THREE.BufferGeometry();
  /** Outlines for the shadow of the whole area. */
  private readonly shadows: Float32Array[] = [];
  private frame: THREE.Matrix4 | null = null;
  private part = '';
  private silent = false;
  private inRoof = false;
  private inCutCedar = false;
  private inVariant: readonly string[] = [];

  constructor(
    name: string,
    /** Id of the source entry for everything outside `about`. */
    private source: string,
    private readonly palette: MasonryPalette,
    private readonly ornaments: (name: string) => OrnamentPart[],
    private readonly distant = false,
    private readonly outerPool?: Map<Mat, SourceParts[]>,
    private readonly placedPool?: Map<string, { source: string; matrices: THREE.Matrix4[] }[]>,
    private readonly poolAllow?: ReadonlySet<Mat>,
    private readonly noPointLights = false,
  ) {
    this.group.name = name;
    tagSource(this.group, source);
  }

  /** Give what `fn` builds its own source entry. Merged geometry stays apart for each entry, so a click can tell them apart. */
  about(source: string, fn: () => void): void {
    const before = this.source;
    this.source = source;
    fn();
    this.source = before;
  }

  private section(): Section {
    const key = [this.inRoof ? `roof|${this.source}` : this.source, ...this.inVariant].join('|');
    let section = this.sections.get(key);
    if (!section) this.sections.set(key, (section = { source: this.source, roof: this.inRoof, variant: this.inVariant, parts: new Map(), placed: new Map() }));
    return section;
  }

  /** Tag what `fn` builds as part of the sanctuary roof/upper ceiling so the lazy Sanctuary Cutaway can hide it cleanly. */
  roof(fn: () => void): void {
    const before = this.inRoof;
    this.inRoof = true;
    fn();
    this.inRoof = before;
  }

  /** Route sliced cutaway cedar beams inside `fn` to the dedicated `cutCedar` solid cross-section material (never intact timber). */
  cutawayCedar(fn: () => void): void {
    const before = this.inCutCedar;
    this.inCutCedar = true;
    fn();
    this.inCutCedar = before;
  }

  /** What `fn` builds goes into a group of this name inside the group of its source entry, so that another reading can take its place. They nest. */
  variant(name: string, fn: () => void): void {
    const before = this.inVariant;
    this.inVariant = [...before, name];
    fn();
    this.inVariant = before;
  }

  /** Ornaments placed in `fn` are drawn apart from others of their kind. A view beside one wing then keeps the other wings plain. */
  wing(name: string, fn: () => void): void {
    const before = this.part;
    this.part = name;
    fn();
    this.part = before;
  }

  /** What `fn` builds throws no shadow. For ceilings and for whatever lies within a wall. */
  quiet(fn: () => void): void {
    const before = this.silent;
    this.silent = true;
    fn();
    this.silent = before;
  }

  /** A closed shadow proxy in amos for surfaces drawn inside quiet(). */
  castOutline(points: number[]): void {
    if (this.silent) return;
    const positions = new Float32Array(points);
    const transform = new THREE.Matrix4().makeScale(AMAH, AMAH, AMAH);
    if (this.frame) transform.multiply(this.frame);
    new THREE.BufferAttribute(positions, 3).applyMatrix4(transform);
    this.shadows.push(positions);
  }

  /** Build `fn` in a local frame: `origin` in amos, turned by `ry` about the vertical. */
  within(origin: P3, ry: number, fn: () => void): void {
    const before = this.frame;
    const here = new THREE.Matrix4().makeRotationY(ry).setPosition(...origin);
    this.frame = before ? before.clone().multiply(here) : here;
    fn();
    this.frame = before;
  }

  add(mat: Mat, geometry: THREE.BufferGeometry, options: AddOptions = {}): void {
    const { ownUV = false, tile = tileSize(mat), from: [x, y, z] = [0, 0, 0], coarse = [] } = options;
    const shapes = [geometry, ...coarse.map((c) => c.geometry)].map((source) => {
      const nonIdx = source.index ? source.toNonIndexed() : source;
      if (this.frame) nonIdx.applyMatrix4(this.frame);
      nonIdx.scale(AMAH, AMAH, AMAH);
      const uvGeo = !ownUV ? applyBoxUV(nonIdx, tile, [-x * AMAH, -y * AMAH, -z * AMAH]) : nonIdx;
      const shape = shapeOf(uvGeo);
      if (uvGeo !== nonIdx) uvGeo.dispose();
      if (nonIdx !== source) nonIdx.dispose();
      if (source !== this.scratch) source.dispose();
      return shape;
    });
    const { of, tint } = TINT[mat] ?? { of: mat, tint: undefined };
    const { parts } = this.section();
    const casts = !this.silent && mat !== 'dark' && mat !== 'ember' && !LENT.has(this.source) && throwsShadow(shapes.at(-1)!.position, this.distant);
    const part: Part = { shapes, errors: [0, ...coarse.map((c) => c.error * AMAH)], tint, casts };
    const list = parts.get(of);
    if (list) list.push(part);
    else parts.set(of, [part]);
  }

  /** Emit the triangle streams needed by the buried-face test straight
   * from an indexed template. Only the arrays escape the scratch geometry. */
  stamp(mat: Mat, key: string, make: () => THREE.BufferGeometry, at: P3, size?: P3, options?: AddOptions): void {
    const template = this.templates.getOrCreate(key, make);
    const indices = template.index!.array;
    for (const name of ['position', 'normal', 'uv'] as const) {
      if (name === 'uv' && !options?.ownUV) continue;
      const { itemSize, array } = template.getAttribute(name);
      const data = new Float32Array(indices.length * itemSize);
      for (let i = 0; i < indices.length; i++) {
        const start = indices[i]! * itemSize;
        for (let k = 0; k < itemSize; k++) {
          const value = array[start + k]!;
          data[i * itemSize + k] = size && name === 'position' ? value * size[k]! : value;
        }
      }
      this.scratch.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
    }
    this.scratch.translate(...at);
    this.add(mat, this.scratch, options);
  }

  /** Note a block that is solid, so that nothing inside it is drawn. Roof/Aliyah blocks skip culling so walls below stay capped when cutaway hides the roof. */
  private solid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    if (this.inRoof) return;
    const block = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    if (this.frame) {
      // Turned by anything but right angles it is no longer a block along the axes.
      const along = Math.abs(this.frame.elements[0]!);
      if (along > 1e-6 && along < 1 - 1e-6) return;
      block.applyMatrix4(this.frame);
    }
    this.solids.add([...block.min.toArray(), ...block.max.toArray()].map((v) => v * AMAH));
  }

  /** Axis-aligned block. */
  box(mat: Mat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o?: AddOptions): void {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
    const useMat: Mat = this.inCutCedar && mat === 'cedar' ? 'cutCedar' : mat;
    this.stamp(useMat, 'box', () => new THREE.BoxGeometry(),
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], o);
    this.solid(x0, x1, y0, y1, z0, z1);
  }

  /** Axis-aligned block with 45-degree chamfered edges and corner facets. */
  chamferBox(mat: Mat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, bevel = 0.08, o?: AddOptions): void {
    const w = x1 - x0;
    const h = y1 - y0;
    const d = z1 - z0;
    if (w < 1e-6 || h < 1e-6 || d < 1e-6) return;
    const b = Math.min(bevel, w * 0.225, h * 0.225, d * 0.225);
    const g = chamferBox(w, h, d, b, o?.tile ?? tileSize(mat));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(mat, g, o);
    // Register only the un-chamfered inner core so 45-degree bevel faces are never culled as buried.
    if (w > b * 2 + 1e-4 && h > b * 2 + 1e-4 && d > b * 2 + 1e-4) {
      this.solid(x0 + b, x1 - b, y0 + b, y1 - b, z0 + b, z1 - b);
    }
  }

  /** Chamfered block given along a wall (a), upwards (y) and through it (t). */
  chamferSlab(mat: Mat, axis: Axis, a: P2, y: P2, t: P2, bevel = 0.08, o?: AddOptions): void {
    const [t0, t1] = t[0] < t[1] ? t : [t[1], t[0]];
    if (axis === 'x') this.chamferBox(mat, a[0], a[1], y[0], y[1], t0, t1, bevel, o);
    else this.chamferBox(mat, t0, t1, y[0], y[1], a[0], a[1], bevel, o);
  }

  bounds(mat: Mat, { x, y, z }: Bounds, o?: AddOptions): void { this.box(mat, ...x, ...y, ...z, o); }

  /** Block given along a wall (a), upwards (y) and through it (t). The order of t does not matter. */
  slab(mat: Mat, axis: Axis, a: P2, y: P2, t: P2, o?: AddOptions): void {
    const [t0, t1] = t[0] < t[1] ? t : [t[1], t[0]];
    if (axis === 'x') this.box(mat, a[0], a[1], y[0], y[1], t0, t1, o);
    else this.box(mat, t0, t1, y[0], y[1], a[0], a[1], o);
  }

  /** One flat panel, turned to face the point `toward`. */
  quad(mat: Mat, [a, b, c, d]: readonly [P3, P3, P3, P3], toward: P3, o?: AddOptions): void {
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const out = new THREE.Vector3(toward[0] - a[0], toward[1] - a[1], toward[2] - a[2]);
    const order = ab.cross(ac).dot(out) >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    this.add(mat, fromTriangles(order.flat(), false), o);
  }

  /** Level paving between the corners. */
  floor(mat: Mat, x0: number, x1: number, z0: number, z1: number, y: number, o?: AddOptions): void {
    if (x1 - x0 < 1e-6 || z1 - z0 < 1e-6) return;
    this.quad(mat, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], [x0, y + 1, z0], o);
  }

  /** Extrude a flat outline. `map` turns (outline a, outline b, distance t) into x, y, z. */
  prism(mat: Mat, outline: readonly P2[], t0: number, t1: number, map: (a: number, b: number, t: number) => P3, o?: AddOptions): void {
    const points: number[] = [];
    const n = outline.length;
    for (let i = 0; i < n; i++) {
      const p = outline[i]!;
      const q = outline[(i + 1) % n]!;
      const a = map(p[0], p[1], t0);
      const b = map(q[0], q[1], t0);
      const c = map(q[0], q[1], t1);
      const d = map(p[0], p[1], t1);
      points.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    // The sign of the outline decides which way the end caps must wind to match the sides.
    const flat = outline.map(([a, b]) => new THREE.Vector2(a, b));
    const ccw = THREE.ShapeUtils.area(flat) > 0;
    for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) {
      let [i, j, k] = tri as [number, number, number];
      const area = THREE.ShapeUtils.area([flat[i]!, flat[j]!, flat[k]!]);
      if (area > 0 !== ccw) [j, k] = [k, j];
      const near = [i, k, j].flatMap((v) => map(flat[v]!.x, flat[v]!.y, t0));
      const far = [i, j, k].flatMap((v) => map(flat[v]!.x, flat[v]!.y, t1));
      points.push(...near, ...far);
    }
    this.add(mat, fromTriangles(points, true), o);
  }

  /** Outline in the plane of a wall, extruded through it. */
  plate(mat: Mat, axis: Axis, outline: readonly P2[], t: P2, o?: AddOptions): void {
    this.prism(mat, outline, t[0], t[1], axis === 'x' ? (a, y, z) => [a, y, z] : (a, y, x) => [x, y, a], o);
  }

  /**
   * Moulding on a wall. `profile` runs from the wall outwards and upwards.
   * `face` is the position of the wall and `out` the side that it looks to.
   */
  mould(mat: Mat, axis: Axis, a: P2, face: number, out: number, y: number, profile: readonly P2[], o?: AddOptions): void {
    if (a[1] - a[0] < 1e-6) return;
    this.prism(mat, profile, a[0], a[1], axis === 'x'
      ? (d, h, t) => [t, y + h, face + out * d]
      : (d, h, t) => [face + out * d, y + h, t], o);
  }

  /** Moulding around a rectangle with mitred corners. Negative depths go inwards, for rooms. */
  ring(mat: Mat, [x0, x1, z0, z1]: readonly [number, number, number, number], y: number, profile: readonly P2[], o?: AddOptions): void {
    const points: number[] = [];
    const corners = (p: P2): P3[] => [
      [x0 - p[0], y + p[1], z0 - p[0]], [x1 + p[0], y + p[1], z0 - p[0]],
      [x1 + p[0], y + p[1], z1 + p[0]], [x0 - p[0], y + p[1], z1 + p[0]]];
    for (let i = 0; i < profile.length; i++) {
      const p = corners(profile[i]!);
      const q = corners(profile[(i + 1) % profile.length]!);
      for (let k = 0; k < 4; k++) {
        const m = (k + 1) % 4;
        points.push(...p[k]!, ...p[m]!, ...q[m]!, ...p[k]!, ...q[m]!, ...q[k]!);
      }
    }
    this.add(mat, fromTriangles(points, true), o);
  }

  /** Wall with openings cut through it. Arched openings keep their height at the crown. */
  wall(mat: Mat, axis: Axis, a: P2, y: P2, t: P2, openings: readonly Opening[] = [], o?: AddOptions): void {
    const cuts = [...new Set([a[0], a[1], ...openings.flatMap((h) => h.a)])]
      .filter((v) => v >= a[0] && v <= a[1]).sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const span: P2 = [cuts[i]!, cuts[i + 1]!];
      const holes = openings.filter((h) => h.a[0] <= span[0] && h.a[1] >= span[1]).sort((p, q) => p.y[0] - q.y[0]);
      let at = y[0];
      for (const hole of holes) {
        if (hole.y[0] > at) this.slab(mat, axis, span, [at, hole.y[0]], t, o);
        at = Math.max(at, hole.y[1]);
      }
      if (at < y[1]) this.slab(mat, axis, span, [at, y[1]], t, o);
    }
    for (const hole of openings) {
      if (!hole.arch) continue;
      const r = (hole.a[1] - hole.a[0]) / 2;
      const spring = hole.y[1] - r - 0.06;
      this.plate(mat, axis, [[hole.a[0], hole.y[1]], ...arc((hole.a[0] + hole.a[1]) / 2, spring, r, Math.PI, 0, 10), [hole.a[1], hole.y[1]]], t, o);
    }
  }

  /** Projecting band around the head of an arch, with a keystone. */
  archivolt(mat: Mat, axis: Axis, centre: number, spring: number, r: number, width: number, t: P2, key: Mat | null = mat, proud = (t[1] - t[0]) * 0.35): void {
    const segs = r < 1.8 ? 10 : 12;
    this.plate(mat, axis, [...arc(centre, spring, r, Math.PI, 0, segs), ...arc(centre, spring, r + width, 0, Math.PI, segs)], t);
    if (!key) return;
    const w = width * 0.42;
    this.plate(key, axis, [
      [centre - w, spring + r - width * 0.05], [centre + w, spring + r - width * 0.05],
      [centre + w * 1.5, spring + r + width * 1.15], [centre - w * 1.5, spring + r + width * 1.15]], [t[0] - proud, t[1] + proud]);
  }

  /**
   * Splayed reveal of a window (chalonei shekufim atumim): the opening `a`, `y`
   * at `outer` narrows by `inset` towards `inner`. A dark pane closes blind windows.
   */
  splay(mat: Mat, axis: Axis, a: P2, y: P2, outer: number, inner: number, inset: P2, pane: Mat | null): void {
    this.quiet(() => this.reveal(mat, axis, a, y, outer, inner, inset, pane));
  }

  private reveal(mat: Mat, axis: Axis, a: P2, y: P2, outer: number, inner: number, inset: P2, pane: Mat | null): void {
    const at = (u: number, v: number, t: number): P3 => (axis === 'x' ? [u, v, t] : [t, v, u]);
    const corners = (t: number, du: number, dv: number): P3[] => [
      at(a[0] + du, y[0] + dv, t), at(a[1] - du, y[0] + dv, t), at(a[1] - du, y[1] - dv, t), at(a[0] + du, y[1] - dv, t)];
    const front = corners(outer, 0, 0);
    const back = corners(inner, inset[0], inset[1]);
    const middle = at((a[0] + a[1]) / 2, (y[0] + y[1]) / 2, (outer + inner) / 2);
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      this.quad(mat, [front[k]!, front[m]!, back[m]!, back[k]!], middle);
    }
    if (pane) {
      this.quad(pane, [back[0]!, back[1]!, back[2]!, back[3]!], middle);
      return;
    }
    // An open window also needs the wall face around its narrow end.
    const rim = corners(inner, 0, 0);
    const beyond = at((a[0] + a[1]) / 2, (y[0] + y[1]) / 2, inner + (inner - outer));
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      this.quad(mat, [rim[k]!, rim[m]!, back[m]!, back[k]!], beyond);
    }
  }

  /** Pilaster with base and capital. It stands on `face` and projects towards `out`. */
  pilaster(mat: Mat, axis: Axis, centre: number, width: number, y: P2, face: number, out: number, depth: number, cap: Mat = mat): void {
    const w = width / 2;
    const h = y[1] - y[0];
    const unit = Math.min(width * 0.5, h * 0.08);
    const piece = (m: Mat, half: number, y0: number, y1: number, d: number) =>
      this.slab(m, axis, [centre - half, centre + half], [y0, y1], [face - out * 0.05, face + out * d]);
    piece(mat, w * 1.22, y[0], y[0] + unit * 0.7, depth);
    piece(mat, w * 1.1, y[0] + unit * 0.7, y[0] + unit * 1.05, depth * 0.88);
    piece(mat, w, y[0] + unit * 1.05, y[1] - unit * 1.3, depth * 0.7);
    piece(cap, w * 1.08, y[1] - unit * 1.3, y[1] - unit * 1.1, depth * 0.82);
    piece(cap, w * 1.02, y[1] - unit * 1.1, y[1] - unit * 0.5, depth * 0.76);
    piece(cap, w * 1.16, y[1] - unit * 0.5, y[1] - unit * 0.25, depth * 0.9);
    piece(cap, w * 1.28, y[1] - unit * 0.25, y[1], depth);
  }

  /**
   * Moulding along an open line in x and z that is mitred where the line turns and closed at both ends.
   * A positive depth lies to the left of the line, seen from above by someone who walks along it.
   */
  course(mat: Mat, line: readonly P2[], y: number, profile: readonly P2[], o?: AddOptions): void {
    const across = line.slice(1).map(([x, z], i): P2 => {
      const [dx, dz] = [x - line[i]![0], z - line[i]![1]];
      const length = Math.hypot(dx, dz);
      return [dz / length, -dx / length];
    });
    const sections = line.map(([x, z], i): P3[] => {
      const [p, q] = [across[Math.max(0, i - 1)]!, across[Math.min(i, across.length - 1)]!];
      const k = 1 / (1 + p[0] * q[0] + p[1] * q[1]);
      const mitre: P2 = [(p[0] + q[0]) * k, (p[1] + q[1]) * k];
      return profile.map(([d, h]): P3 => [x + d * mitre[0], y + h, z + d * mitre[1]]);
    });
    const points: number[] = [];
    const n = profile.length;
    for (let i = 0; i + 1 < sections.length; i++) {
      for (let k = 0; k < n; k++) {
        const m = (k + 1) % n;
        const [a, b, c, d] = [sections[i]![k]!, sections[i + 1]![k]!, sections[i + 1]![m]!, sections[i]![m]!];
        points.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    const flat = profile.map(([d, h]) => new THREE.Vector2(d, h));
    const ccw = THREE.ShapeUtils.area(flat) > 0;
    for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) {
      let [i, j, k] = tri as [number, number, number];
      if (THREE.ShapeUtils.area([flat[i]!, flat[j]!, flat[k]!]) > 0 !== ccw) [j, k] = [k, j];
      // Both ends are wound like the sides, so `fromTriangles` turns them outward together.
      for (const v of [i, j, k]) points.push(...sections[0]![v]!);
      for (const v of [i, k, j]) points.push(...sections.at(-1)![v]!);
    }
    this.add(mat, fromTriangles(points, true), o);
  }

  /**
   * Chamfered/peaked weathered coping profile of a parapet: a flat bed, upright edges and two slopes that shed the rain.
   * `outer` and `inner` are the faces of the wall below it; it stands out over both.
   */
  private static coping(outer: number, inner: number, height: number): P2[] {
    const lip = 0.1;
    const middle = (outer + inner) / 2;
    const ridge = ((outer - inner) / 2 + lip) * 0.55;
    const eaves = height * 0.62;
    return [[outer + lip, 0], [outer + lip, eaves], [middle + ridge, height], [middle - ridge, height], [inner - lip, eaves], [inner - lip, 0]];
  }

  /** How high the coping is on a parapet of this height, and how far the wall runs up into it, so that no gap can show. */
  private static readonly LET_IN = 0.04;
  private static copingHeight(height: number): number { return THREE.MathUtils.clamp(height * 0.2, 0.22, 0.42); }

  /**
   * Ma'akeh around a flat roof (Devarim 22:8): one smooth unbroken wall under a coping of dressed stone.
   * The outer face follows the rectangle, and `height` runs up to the top of the coping.
   */
  parapet(mat: Mat, [x0, x1, z0, z1]: readonly [number, number, number, number], y: number, height: number, thickness = 0.9, cap: Mat = 'shish'): void {
    const t = thickness;
    const crown = Kit.copingHeight(height);
    const bed = height - crown;
    const top = bed + Kit.LET_IN;
    this.ring(mat, [x0, x1, z0, z1], y, [[0, 0], [0, top], [-t, top], [-t, 0]]);
    this.ring(cap, [x0, x1, z0, z1], y + bed, Kit.coping(0, -t, crown));
    for (const [z, out] of [[z0, t], [z1, -t]] as const) this.solid(x0, x1, y, y + top, Math.min(z, z + out), Math.max(z, z + out));
    for (const [x, out] of [[x0, t], [x1, -t]] as const) this.solid(Math.min(x, x + out), Math.max(x, x + out), y, y + top, z0, z1);
  }

  /** The same ma'akeh along an open line of x and z that runs through the middle of its wall. */
  maakeh(mat: Mat, line: readonly P2[], y: number, height: number, thickness = 0.9, cap: Mat = 'shish'): void {
    const t = thickness / 2;
    const crown = Kit.copingHeight(height);
    const bed = height - crown;
    const top = bed + Kit.LET_IN;
    this.course(mat, line, y, [[t, 0], [t, top], [-t, top], [-t, 0]]);
    // The coping stands out a little over both ends, as it does over the sides. Flush, the wall let into it would show in its end.
    const beyond = ([x, z]: P2, [px, pz]: P2): P2 => {
      const over = 0.04 / Math.hypot(x - px, z - pz);
      return [x + (x - px) * over, z + (z - pz) * over];
    };
    const last = line.length - 1;
    this.course(cap, [beyond(line[0]!, line[1]!), ...line.slice(1, last), beyond(line[last]!, line[last - 1]!)], y + bed, Kit.coping(t, -t, crown));
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i]!, line[i + 1]!];
      // A block along each run, from corner to corner.
      const [px, pz] = [Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : t, Math.abs(bx - ax) > Math.abs(bz - az) ? t : 0];
      this.solid(Math.min(ax, bx) - px, Math.max(ax, bx) + px, y, y + top, Math.min(az, bz) - pz, Math.max(az, bz) + pz);
    }
  }

  /** Plinth, balusters and rail. */
  balustrade(mat: Mat, axis: Axis, a: P2, centre: number, y: number, height = 2.4, post = 9): void {
    const span = a[1] - a[0];
    const n = Math.max(1, Math.round(span / post));
    const step = span / n;
    const at = (m: number, half: number, y0: number, y1: number, t: number) =>
      this.slab(mat, axis, [m - half, m + half], [y0, y1], [centre - t, centre + t]);
    // Plinth and rails end inside the posts, not in the plane of their outer faces.
    const run: P2 = [a[0] + 0.05, a[1] - 0.05];
    this.slab(mat, axis, run, [y, y + 0.35], [centre - 0.42, centre + 0.42]);
    this.slab(mat, axis, run, [y + height - 0.4, y + height - 0.12], [centre - 0.4, centre + 0.4]);
    this.slab(mat, axis, run, [y + height - 0.12, y + height], [centre - 0.48, centre + 0.48]);
    for (let i = 0; i <= n; i++) {
      const m = Math.min(a[1] - 0.5, Math.max(a[0] + 0.5, a[0] + i * step));
      at(m, 0.5, y, y + height + 0.1, 0.5);
      at(m, 0.6, y + height + 0.1, y + height + 0.35, 0.6);
    }
    const h = height - 0.75;
    // Each side of a building is a wing of its own, so that no crowd stands around the rooms.
    this.wing(`${axis}${Math.sign(centre)}`, () => {
      for (let i = 0; i < n; i++) {
        const count = Math.max(1, Math.round((step - 1) / 0.95));
        for (const m of bays(a[0] + i * step + 0.5, a[0] + (i + 1) * step - 0.5, count)) {
          this.put('baluster', axis === 'x' ? [m, y + 0.35, centre] : [centre, y + 0.35, m], { s: [1, h, 1] });
        }
      }
    });
  }

  /**
   * Coffered ceiling seen from below. Beams hang from `panel` down to `beam`.
   * A gold rosette fills each coffer.
   */
  coffers(...args: Parameters<Kit['ceiling']>): void { this.quiet(() => this.ceiling(...args)); }

  private ceiling(mat: Mat, trim: Mat, [x0, x1, z0, z1]: readonly [number, number, number, number], beam: number, panel: number, nx: number, nz: number, width = 0.8): void {
    const toward: P3 = [(x0 + x1) / 2, beam - 5, (z0 + z1) / 2];
    this.quad(mat, [[x0, panel, z0], [x1, panel, z0], [x1, panel, z1], [x0, panel, z1]], toward);
    const dx = (x1 - x0) / nx;
    const dz = (z1 - z0) / nz;
    const w = width / 2;
    const lip = 0.14;
    const depth = panel - beam;
    const clampX = (v: number): P2 => [Math.max(x0, v - w), Math.min(x1, v + w)];
    const clampZ = (v: number): P2 => [Math.max(z0, v - w), Math.min(z1, v + w)];
    for (let i = 0; i <= nx; i++) this.box(mat, ...clampX(x0 + i * dx), beam, panel, z0, z1);
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i < nx; i++) {
        this.box(mat, x0 + i * dx + w, x0 + (i + 1) * dx - w, beam + 0.04, panel, ...clampZ(z0 + j * dz));
      }
    }
    // Narrow stepped soffits on the gilded ribs. Keep the crossings at different depths.
    if (mat === 'inSatin') {
      for (let i = 1; i < nx; i++) {
        const x = x0 + i * dx;
        this.chamferBox(trim, x - w * 0.62, x + w * 0.62, beam - 0.12, beam + 0.02, z0, z1, 0.035);
      }
      for (let j = 1; j < nz; j++) {
        const z = z0 + j * dz;
        this.chamferBox(trim, x0, x1, beam - 0.08, beam + 0.06, z - w * 0.62, z + w * 0.62, 0.035);
      }
    }
    const size = Math.min(dx, dz) / 2 - w;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const cx = x0 + (i + 0.5) * dx;
        const cz = z0 + (j + 0.5) * dz;
        // Gilded fillet halfway up the coffer.
        this.ring(trim, [cx - dx / 2 + w, cx + dx / 2 - w, cz - dz / 2 + w, cz + dz / 2 - w], beam + depth * 0.45,
          [[0.01, 0], [-lip, 0.05], [-lip, 0.16], [0.01, 0.2]]);
        const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(cx, panel - 0.02, cz);
        this.put(trim === 'inGold' ? 'rosetteIn' : 'rosette', [0, 0, 0], { matrix: m, s: size * 0.62 });
      }
    }
  }

  /** Place one instance of a repeated ornament. */
  put(name: string, p: P3, options: PutOptions = {}): void {
    const m = standing(p, options);
    if (this.frame) m.premultiply(this.frame);
    const e = m.elements;
    m.setPosition(e[12]! * AMAH, e[13]! * AMAH, e[14]! * AMAH);
    const { placed } = this.section();
    const key = `${name}|${this.part}`;
    const list = placed.get(key);
    if (list) list.push(m);
    else placed.set(key, [m]);
  }

  /** Make an ornament one with the stone or metal that it sits on. For a few large ones this is cheaper than a draw of their own. */
  fix(mat: Mat, geometry: THREE.BufferGeometry, p: P3, options: PutOptions = {}): void {
    this.add(mat, geometry.applyMatrix4(standing(p, options)), { ownUV: true });
  }

  finish(): THREE.Group {
    const made: THREE.Mesh[] = [];
    const dress = (mesh: THREE.Mesh, name: string, width: number): THREE.Mesh => {
      mesh.name = `${this.group.name}: ${name}`;
      mesh.castShadow = width > NO_SHADOW;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if (width !== Infinity) mesh.userData.shadowWidth = width;
      made.push(mesh);
      return mesh;
    };
    const parents = new Map<string, THREE.Group>();
    const child = (of: THREE.Group, key: string, name: string): THREE.Group => {
      let found = parents.get(key);
      if (!found) {
        parents.set(key, (found = new THREE.Group()));
        found.name = name;
        of.add(found);
      }
      return found;
    };
    // Collect coalesced parts by (roof, variant) across sections in this Kit (keeps LENT, UNMERGED, roof & variant intact).
    const coalescedParts = new Map<string, { parent: THREE.Group; isRoof: boolean; byMat: Map<Mat, SourceParts[]> }>();
    for (const { source, roof: isRoof, variant, parts, placed } of this.sections.values()) {
      let parent = this.group;
      let path = '';
      const separate = UNMERGED.has(source);
      if (isRoof || (separate && source !== this.source)) {
        path = isRoof ? `roof|${source}` : source;
        parent = child(parent, isRoof ? 'roof' : path, isRoof ? `${this.group.name}: sanctuary-roof` : `${this.group.name}: ${source}`);
        if (isRoof) parent.userData.sanctuaryRoof = true;
        if (separate) tagSource(parent, source);
      } else if (source !== this.source && placed.size > 0) {
        path = source;
        parent = child(parent, path, `${this.group.name}: ${source}`);
        tagSource(parent, source);
      }
      for (const name of variant) parent = child(parent, (path += `|${name}`), name);
      for (const [mat, list] of parts) {
        // The shadow keeps its buried faces too. They close the seams that its coarse map would leave open.
        for (const { casts, shapes } of list) if (casts) this.shadows.push(shapes.at(-1)!.position);
        // Parts that are lent to the earlier Temples keep every face, because the walls around them stay here.
        if (LENT.has(source)) continue;
        for (const part of list) part.shapes = part.shapes.map((shape) => this.solids.bare(shape));
        const open = list.filter((part) => part.shapes[0]!.position.length > 0);
        if (open.length) parts.set(mat, open);
        else parts.delete(mat);
      }
      const dark = parts.get('dark');
      const stone = parts.get('limestone');
      if (dark && stone) {
        for (const part of dark) stone.push({ ...part, tint: SHADE });
        parts.delete('dark');
      }
      if (separate) {
        // Keep LENT & individually-toggled sources in their own Mesh for exact copying/toggling.
        for (const [mat, list] of parts) {
          const levels = range(Math.max(...list.map((part) => part.shapes.length)));
          const distantFlag = this.distant || this.noPointLights;
          const versions = levels.map((k) => {
            const geo = TINTED.has(mat) ? joinTinted(list, k, mat) : join(list, k);
            const hasAO = bakeArchitecturalVertexAO(geo, mat);
            const meshMat = hasAO ? this.palette.getVertexAO(mat, distantFlag) : this.palette.get(mat, distantFlag);
            return dress(new THREE.Mesh(geo, meshMat), mat, LENT.has(source) ? Infinity : NO_SHADOW);
          });
          const errors = levels.map((k) => Math.max(...list.map((part) => part.errors[Math.min(k, part.errors.length - 1)]!)));
          parent.add(levels.length > 1 ? detailLevels(versions, errors) : versions[0]!);
        }
      } else if (this.outerPool && !isRoof && variant.length === 0) {
        // Fixed outer/inner areas coalesce matching static materials into their shared pool.
        for (const [mat, list] of parts) {
          if (this.poolAllow && !this.poolAllow.has(mat)) {
            const groupKey = `body|${variant.join('|')}`;
            let bucket = coalescedParts.get(groupKey);
            if (!bucket) coalescedParts.set(groupKey, (bucket = { parent: this.group, isRoof: false, byMat: new Map() }));
            let entries = bucket.byMat.get(mat);
            if (!entries) bucket.byMat.set(mat, (entries = []));
            entries.push({ source, parts: list });
            continue;
          }
          let entries = this.outerPool.get(mat);
          if (!entries) this.outerPool.set(mat, (entries = []));
          entries.push({ source, parts: list });
        }
      } else {
        const groupKey = `${isRoof ? 'roof' : 'body'}|${variant.join('|')}`;
        const groupParent = isRoof
          ? (() => {
            const g = child(this.group, 'roof', `${this.group.name}: sanctuary-roof`);
            g.userData.sanctuaryRoof = true;
            let p = g;
            let vPath = 'roof';
            for (const name of variant) p = child(p, (vPath += `|${name}`), name);
            return p;
          })()
          : variant.length === 0
            ? this.group
            : (() => {
              let p = this.group;
              let vPath = '';
              for (const name of variant) p = child(p, (vPath += `|${name}`), name);
              return p;
            })();
        let bucket = coalescedParts.get(groupKey);
        if (!bucket) coalescedParts.set(groupKey, (bucket = { parent: groupParent, isRoof, byMat: new Map() }));
        for (const [mat, list] of parts) {
          let entries = bucket.byMat.get(mat);
          if (!entries) bucket.byMat.set(mat, (entries = []));
          entries.push({ source, parts: list });
        }
      }
      // Coalesce placed ornaments across wings inside this section (except spatially localized sculpted ornaments,
      // which keep per-wing bounds so distant gates frustum-cull and drop LOD independently).
      const coalesced = new Map<string, THREE.Matrix4[]>();
      for (const [key, matrices] of placed) {
        const name = key.slice(0, key.indexOf('|'));
        const bucketKey = LOCALIZED_ORNAMENTS.has(name) ? key : name;
        const list = coalesced.get(bucketKey);
        if (list) list.push(...matrices);
        else coalesced.set(bucketKey, [...matrices]);
      }
      for (const [bucketKey, matrices] of coalesced) {
        const sep = bucketKey.indexOf('|');
        const name = sep >= 0 ? bucketKey.slice(0, sep) : bucketKey;
        const ornament = this.ornaments(name);
        const allowOrnPool = !this.poolAllow || ornament.every((p) => this.poolAllow!.has(p.mat));
        const poolable = !!this.placedPool && allowOrnPool && !isRoof && variant.length === 0 && !UNMERGED.has(source);
        if (this.placedPool && poolable && !LOCALIZED_ORNAMENTS.has(name)) {
          // Preserve per-instance shadow outlines inside this area's own shadow caster.
          for (const { shadow } of ornament) {
            if (shadow instanceof THREE.BufferGeometry) {
              for (const m of matrices) {
                this.shadows.push(placedOutline(shadow, m));
              }
            }
          }
          let list = this.placedPool.get(name);
          if (!list) this.placedPool.set(name, (list = []));
          list.push({ source, matrices });
          continue;
        }
        // Bake small single-material non-LOD ornaments directly into their section's matching material bucket
        // (keeps Ulam: inGold, Heichal: inGold, etc. intact while cutting redundant InstancedMesh calls).
        if (!UNMERGED.has(source) && ornament.length === 1) {
          const only = ornament[0]!;
          const targetKey = `${isRoof ? 'roof' : 'body'}|${variant.join('|')}`;
          const targetBucket = coalescedParts.get(targetKey);
          if (targetBucket && targetBucket.byMat.has(only.mat) && bakeOrnamentIntoPool(targetBucket.byMat, ornament, [{ source, matrices }], 16000)) {
            if (only.shadow instanceof THREE.BufferGeometry) {
              for (const m of matrices) {
                this.shadows.push(placedOutline(only.shadow, m));
              }
            }
            continue;
          }
        }
        const weight = ornament.reduce((n, { geometry }) => n + triangles(geometry), 0);
        // A localized batch looks like the pooled masonry that it sits on, which no lamp lights (see `flushPool`).
        const unlit = this.distant || this.noPointLights || poolable;
        for (const crowd of sectors(matrices, () => weight, (m) => new THREE.Vector3().setFromMatrixPosition(m), isReseated(name) ? RESEATED_SECTOR : INSTANCED_SECTOR)) {
          const size = Math.max(...crowd.map((m) => m.getMaxScaleOnAxis()));
          for (const { mat, geometry, coarse = [], gone, shadow } of ornament) {
            const width = typeof shadow === 'number' ? shadow * AMAH : NO_SHADOW;
            const version = (g: THREE.BufferGeometry, count = crowd.length): THREE.Mesh => {
              const mesh = new THREE.InstancedMesh(g, this.palette.get(mat, unlit), count);
              for (let i = 0; i < count; i++) mesh.setMatrixAt(i, crowd[i]!);
              mesh.computeBoundingSphere();
              // Lent sections share their complete buffer with earlier eras.
              mesh.userData.architecturalInstances = count > 1 && !LENT.has(source) && !isReseated(name);
              return dress(mesh, name, width);
            };
            const sculptAsset = name === 'rosette' || name === 'rosetteIn'
              ? 'temple_rosette_sculpt'
              : name === 'pomegranate'
                ? 'temple_pomegranate_sculpt'
                : name === 'grapes'
                  ? 'temple_golden_vine_cluster_sculpt'
                  : name === 'palm' || name === 'palmGold' || name === 'palmIn'
                    ? 'temple_palm_relief_sculpt'
                    : undefined;
            const versions = [version(geometry), ...coarse.map((c) => version(c.geometry))];
            if (sculptAsset && versions[0]) versions[0].userData.sculptAsset = sculptAsset;
            const errors = [0, ...coarse.map((c) => c.error * size * AMAH)];
            const plainest = (coarse.at(-1)?.geometry ?? geometry);
            if (gone) {
              // Without instances there is nothing to draw.
              const none = version(plainest, 0);
              none.visible = false;
              versions.push(none);
              errors.push(gone * size * AMAH);
            }
            if (shadow instanceof THREE.BufferGeometry) {
              for (const m of crowd) {
                this.shadows.push(placedOutline(shadow, m));
              }
            }
            parent.add(versions.length > 1 ? detailLevels(versions, errors) : versions[0]!);
          }
        }
      }
    }
    for (const { parent, byMat } of coalescedParts.values()) {
      for (const [mat, entries] of byMat) {
        const allParts = entries.flatMap((e) => e.parts);
        const levels = range(Math.max(...allParts.map((part) => part.shapes.length)));
        const material = this.palette.get(mat, this.distant || this.noPointLights);
        const makeCoalescedMesh = (geometry: THREE.BufferGeometry, spans: Span[], hasAO: boolean): THREE.Mesh => {
          const meshMat = hasAO ? this.palette.getVertexAO(mat, this.distant || this.noPointLights) : material;
          const mesh = spans.length > 1 ? new Merged(geometry, meshMat, spans) : new THREE.Mesh(geometry, meshMat);
          if (spans.length === 1 && spans[0]!.source !== this.source) tagSource(mesh, spans[0]!.source);
          return dress(mesh, mat, NO_SHADOW);
        };
        if (levels.length > 1) {
          const versions = levels.map((k) => {
            const { geometry, spans } = joinWithSpans(entries, k, mat);
            const hasAO = bakeArchitecturalVertexAO(geometry, mat);
            return makeCoalescedMesh(geometry, spans, hasAO);
          });
          const errors = levels.map((k) => Math.max(...allParts.map((part) => part.errors[Math.min(k, part.errors.length - 1)]!)));
          parent.add(detailLevels(versions, errors));
        } else {
          const { geometry, spans } = joinWithSpans(entries, 0, mat);
          const hasAO = bakeArchitecturalVertexAO(geometry, mat);
          const full = makeCoalescedMesh(geometry, spans, hasAO);
          parent.add(triangles(geometry) > 2500 && this.group.name !== 'Beis HaChalifos'
            ? withCoarserMasonry(full, entries, mat, hasAO, (coarse, of) => makeCoalescedMesh(coarse, of, hasAO)) : full);
        }
      }
    }
    this.sections.clear();
    this.templates.dispose();
    this.scratch.dispose();
    if (!this.outerPool && made.length === 1) {
      // One mesh is its own stand-in.
      const [mesh] = made as [THREE.Mesh];
      mesh.castShadow = true;
      delete mesh.userData.shadowWidth;
      return this.group;
    }
    // Parts that throw their own shadows leave nothing for a stand-in.
    if (!this.shadows.length) return this.group;
    for (const outlines of sectors(this.shadows, (p) => p.length / 9, (p) => boundsOf(p).getCenter(new THREE.Vector3()))) {
      const caster = new THREE.Mesh(outline(outlines), CASTER);
      caster.name = `${this.group.name}: shadow`;
      caster.castShadow = true;
      markShadowOnly(caster);
      this.group.add(caster);
    }
    this.shadows.length = 0;
    return this.group;
  }
}

/** Where an ornament stands, in amos. */
function standing(p: P3, { ry = 0, s = 1, matrix }: PutOptions): THREE.Matrix4 {
  const m = matrix ? matrix.clone() : new THREE.Matrix4().makeRotationY(ry).setPosition(...p);
  return m.scale(typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
}

const triangles = ({ index, attributes }: THREE.BufferGeometry): number => (index ?? attributes.position!).count / 3;

function placedOutline(g: THREE.BufferGeometry, matrix: THREE.Matrix4): Float32Array {
  const positions = (g.getAttribute('position').array as Float32Array).slice();
  new THREE.BufferAttribute(positions, 3).applyMatrix4(matrix);
  return positions;
}

const shapeOf = (g: THREE.BufferGeometry): Shape => ({
  position: g.getAttribute('position').array as Float32Array,
  normal: g.getAttribute('normal').array as Float32Array,
  uv: g.getAttribute('uv').array as Float32Array,
});

/**
 * Bake small single-material static ornaments into a shared material pool to cut tiny InstancedMesh draw calls.
 * Preserves per-source `Span` picking and leaves heavy/LOD ornaments instanced.
 */
function bakeOrnamentIntoPool(
  targetPool: Map<Mat, SourceParts[]>,
  ornament: readonly OrnamentPart[],
  groups: readonly { source: string; matrices: THREE.Matrix4[] }[],
  maxTris = 8000,
): boolean {
  if (ornament.length !== 1) return false;
  const part = ornament[0]!;
  if (part.coarse?.length) return false;
  if (!part.geometry.getAttribute('position') || !part.geometry.getAttribute('normal') || !part.geometry.getAttribute('uv')) return false;
  const count = groups.reduce((n, g) => n + g.matrices.length, 0);
  const totalTris = count * triangles(part.geometry);
  if (count === 0 || totalTris > maxTris || (part.gone && totalTris > 2000)) return false;
  const srcGeo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
  let list = targetPool.get(part.mat);
  if (!list) targetPool.set(part.mat, (list = []));
  const { normal, uv } = shapeOf(srcGeo);
  const normalMatrix = new THREE.Matrix3();
  for (const { source, matrices } of groups) {
    const shapes: Shape[] = [];
    for (const m of matrices) {
      const normals = normal.slice();
      new THREE.BufferAttribute(normals, 3).applyNormalMatrix(normalMatrix.getNormalMatrix(m));
      shapes.push({ position: placedOutline(srcGeo, m), normal: normals, uv });
    }
    if (shapes.length) list.push({ source, parts: shapes.map((s) => ({ shapes: [s], errors: [0], casts: false })) });
  }
  if (srcGeo !== part.geometry) srcGeo.dispose();
  return true;
}

/** Put shapes one after another into a single geometry. */
function stack(shapes: readonly Shape[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const all = new Float32Array(shapes.reduce((n, shape) => n + shape[key].length, 0));
    let o = 0;
    for (const shape of shapes) {
      all.set(shape[key], o);
      o += shape[key].length;
    }
    g.setAttribute(key, new THREE.BufferAttribute(all, size));
  }
  return g;
}

/** One geometry from one version of every part. Parts without that version give their last one. */
function join(parts: readonly Part[], level: number): THREE.BufferGeometry {
  const stacked = stack(parts.map(({ shapes }) => shapes[Math.min(level, shapes.length - 1)]!));
  const indexed = indexGeometry(stacked);
  if (indexed !== stacked) stacked.dispose();
  return indexed;
}

/** Known horizontal court/terrace planes (metres) used for zero-cost baked vertex-color contact AO. */
const CONTACT_FLOORS = [LEVELS.approach, LEVELS.outer, LEVELS.inner, LEVELS.rear, LEVELS.sanctuary].map((y) => y * AMAH);
const CONTACT_AO_HEIGHT = 1.4; // metres (~3 amos)
const CONTACT_AO_MIN = 0.72;
const CONTACT_AO_WARM: P3 = [1.0, 0.96, 0.9];

/**
 * Bake subtle grounded contact AO onto vertical stone/marble faces meeting a court/terrace floor.
 * Warm-shifted darkening avoids grey mud and adds zero extra GPU cost on every quality tier.
 */
function bakeGroundContactAO(color: Uint8Array, pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, nrm: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, tint: P3, baseMinY: number, baseMaxY: number): void {
  // Identify only the floor(s) this part actually rests on so stacked courses never get striped.
  let activeFloor = NaN;
  for (const fy of CONTACT_FLOORS) {
    if (baseMinY <= fy + 0.08 && baseMaxY > fy + 0.25) { activeFloor = fy; break; }
  }
  if (Number.isNaN(activeFloor)) return;
  for (let i = 0; i < pos.count; i++) {
    const ny = Math.abs(nrm.getY(i));
    if (ny >= 0.35) continue;
    const dy = pos.getY(i) - activeFloor;
    if (dy < -0.05 || dy >= CONTACT_AO_HEIGHT) continue;
    const s = THREE.MathUtils.smoothstep(Math.max(0, dy), 0, CONTACT_AO_HEIGHT);
    const k = lerp(CONTACT_AO_MIN, 1.0, s);
    const o = i * 4;
    color[o] = Math.min(255, Math.round(tint[0] * lerp(CONTACT_AO_WARM[0], 1, s) * k * 255));
    color[o + 1] = Math.min(255, Math.round(tint[1] * lerp(CONTACT_AO_WARM[1], 1, s) * k * 255));
    color[o + 2] = Math.min(255, Math.round(tint[2] * lerp(CONTACT_AO_WARM[2], 1, s) * k * 255));
  }
}

const ARCH_AO_FLOOR_HEIGHT = 1.25; // metres (~2.6 amos)

/**
 * Compile-time baked architectural vertex AO + sky-visibility pass for static masonry batches:
 *  - Darkens underside soffits (`ny < -0.45`: arch ceilings, colonnade soffits, cornice undersides, Ritzpah) to ~0.76–0.84.
 *  - Grounds vertical walls meeting major floor decks (`y ≈ -3.5, 0, 4, 6, 10` amos) to ~0.84–0.92.
 *  - Keeps sunlit upper facades and horizontal courtyards crisp `1.0`.
 * Automatically exported into Unity & Unreal GLBs (`COLOR_0`), zero runtime cost & 0 extra draw calls.
 * Strictly skips emissive, water, metal, wood, paroches, and gold-floor materials.
 */
function bakeArchitecturalVertexAO(geo: THREE.BufferGeometry, mat: Mat): boolean {
  if (!ARCH_AO_MATS.has(mat)) return false;
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  if (!pos || !nrm) return false;
  const existing = geo.getAttribute('color');
  const alreadyTinted = Boolean(existing);
  const count = pos.count;
  const out = existing instanceof THREE.BufferAttribute && existing.array instanceof Uint8Array && existing.itemSize === 4
    ? existing.array
    : new Uint8Array(count * 4);
  if (!existing) {
    out.fill(255);
  } else if (out !== existing.array) {
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      tmp.fromBufferAttribute(existing, i);
      const o = i * 4;
      out[o] = Math.round(THREE.MathUtils.clamp(tmp.r, 0, 1) * 255);
      out[o + 1] = Math.round(THREE.MathUtils.clamp(tmp.g, 0, 1) * 255);
      out[o + 2] = Math.round(THREE.MathUtils.clamp(tmp.b, 0, 1) * 255);
      out[o + 3] = 255;
    }
  }

  for (let i = 0; i < count; i++) {
    const o = i * 4;
    // Preserve deep SHADE recesses already tinted near black.
    if (alreadyTinted && out[o]! < 16 && out[o + 1]! < 16 && out[o + 2]! < 16) continue;
    const ny = nrm.getY(i);
    if (ny < -0.45) {
      // Underside soffits (gatehouse arch ceilings, colonnade soffits, cornice undersides, Ritzpah undersides).
      const down = THREE.MathUtils.clamp((-ny - 0.45) / 0.55, 0, 1);
      const ao = lerp(0.84, 0.76, down);
      const cool = 0.03 * down;
      out[o] = Math.min(255, Math.round(out[o]! * ao * (1 - cool * 0.65)));
      out[o + 1] = Math.min(255, Math.round(out[o + 1]! * ao * (1 - cool * 0.15)));
      out[o + 2] = Math.min(255, Math.round(out[o + 2]! * ao * (1 + cool * 0.5)));
    } else if (!alreadyTinted && Math.abs(ny) < 0.35) {
      // Gentle floor-junction grounding on non-TINTED masonry (limestone/wave already carry bakeGroundContactAO).
      const y = pos.getY(i);
      let sMin = 1.0;
      for (const fy of CONTACT_FLOORS) {
        const dy = y - fy;
        if (dy >= -0.05 && dy < ARCH_AO_FLOOR_HEIGHT) {
          const s = THREE.MathUtils.smoothstep(Math.max(0, dy), 0, ARCH_AO_FLOOR_HEIGHT);
          if (s < sMin) sMin = s;
        }
      }
      if (sMin < 1.0) {
        const ao = lerp(0.84, 1.0, sMin);
        out[o] = Math.min(255, Math.round(out[o]! * ao));
        out[o + 1] = Math.min(255, Math.round(out[o + 1]! * ao * lerp(0.97, 1.0, sMin)));
        out[o + 2] = Math.min(255, Math.round(out[o + 2]! * ao * lerp(0.93, 1.0, sMin)));
      }
    }
  }

  if (existing && out === existing.array) {
    existing.needsUpdate = true;
  } else {
    geo.setAttribute('color', new THREE.BufferAttribute(out, 4, true));
  }
  return true;
}

/** The same, with the tint of each part and optional baked contact AO in its corners. */
function bakeInteriorWarmth(
  color: Uint8Array,
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  tint: P3,
): void {
  const floorY = FLOOR * AMAH;
  const count = pos.count;
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i) / AMAH;
    const y = (pos.getY(i) - floorY) / AMAH;
    const z = pos.getZ(i) / AMAH;
    // Warm amber lamp/vessel band (FLOOR + 3..9 amos), transitioning to deeper bronze-umber upper corners.
    const band = Math.exp(-(((y - 6.0) / 10.5) ** 2));
    const upper = THREE.MathUtils.clamp((y - 11) / 24, 0, 1);
    const menorah = Math.exp(-(((x + 100) / 20) ** 2 + ((z - 7.5) / 14) ** 2));
    const shulchan = Math.exp(-(((x + 100) / 18) ** 2 + ((z + 7.5) / 14) ** 2));
    const incense = Math.exp(-(((x + 95) / 14) ** 2 + (z / 12) ** 2));
    const devir = x < -114 ? Math.exp(-(((x + 124) / 12) ** 2 + (z / 10) ** 2)) : 0;
    const warmth = Math.min(1, band * (0.45 + 0.55 * Math.max(menorah, shulchan * 0.65, incense * 0.85, devir * 0.55)));
    const corner = Math.min(1, upper * 0.65 + (Math.abs(z) > 8.2 ? 0.14 : 0));
    const r = THREE.MathUtils.clamp(tint[0] * (0.86 + 0.18 * warmth - 0.14 * corner), 0.58, 1.0);
    const g = THREE.MathUtils.clamp(tint[1] * (0.78 + 0.16 * warmth - 0.18 * corner), 0.48, 1.0);
    const b = THREE.MathUtils.clamp(tint[2] * (0.66 + 0.10 * warmth - 0.22 * corner), 0.36, 1.0);
    const o = i * 4;
    color[o] = Math.round(r * 255);
    color[o + 1] = Math.round(g * 255);
    color[o + 2] = Math.round(b * 255);
  }
}

function joinWithSpans(
  entries: readonly SourceParts[],
  level: number,
  mat: Mat,
): { geometry: THREE.BufferGeometry; spans: Span[] } {
  const tinted = TINTED.has(mat);
  const chunks: THREE.BufferGeometry[] = [];
  const spans: Span[] = [];
  let end = 0;
  for (const { source, parts } of entries) {
    const g = tinted ? joinTinted(parts, level, mat) : join(parts, level);
    const triCount = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    if (triCount > 0) {
      chunks.push(g);
      end += triCount;
      spans.push({ end, source });
    } else {
      g.dispose();
    }
  }
  if (chunks.length === 1) return { geometry: chunks[0]!, spans };
  const allIndexed = chunks.every((c) => c.index !== null);
  const prepared = allIndexed ? chunks : chunks.map((c) => (c.index ? c.toNonIndexed() : c));
  const merged = mergeGeometries(prepared, false)!;
  for (let i = 0; i < chunks.length; i++) {
    if (prepared[i] !== chunks[i]) prepared[i]!.dispose();
    chunks[i]!.dispose();
  }
  return { geometry: merged, spans };
}

function joinTinted(parts: readonly Part[], level: number, mat?: Mat): THREE.BufferGeometry {
  const applyAO = mat === 'limestone' || mat === 'wave';
  const applyWarmth = mat === 'inRelief' || mat === 'inSatin';
  const alike = new Map<P3 | undefined, Part[]>();
  for (const part of parts) {
    const list = alike.get(part.tint);
    if (list) list.push(part);
    else alike.set(part.tint, [part]);
  }
  const pieces = [...alike].map(([tint = [1, 1, 1], list]) => {
    const g = join(list, level);
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const corner = [...tint.map((v) => Math.round(v * 255)), 255];
    const color = new Uint8Array(pos.count * 4);
    for (let i = 0; i < color.length; i += 4) {
      color[i] = corner[0]!;
      color[i + 1] = corner[1]!;
      color[i + 2] = corner[2]!;
      color[i + 3] = 255;
    }
    if (applyAO && tint !== SHADE) {
      const box = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
      bakeGroundContactAO(color, pos, nrm, tint, box.min.y, box.max.y);
    } else if (applyWarmth) {
      bakeInteriorWarmth(color, pos, tint);
    }
    return g.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
  });
  const merged = mergeGeometries(pieces)!;
  for (const g of pieces) g.dispose();
  return merged;
}

/** Same position rounding and first corner as indexGeometry, without stacking normals or UVs. */
function outline(parts: readonly Float32Array[]): THREE.BufferGeometry {
  const count = parts.reduce((n, part) => n + part.length / 3, 0);
  const mask = (1 << Math.ceil(Math.log2(Math.max(4, count * 2)))) - 1;
  const table = new Int32Array(mask + 1).fill(-1);
  const positions = new Float32Array(count * 3);
  const index = new Uint32Array(count);
  let unique = 0, corner = 0;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 3) {
      const x = Math.round(part[i]! * 2e4), y = Math.round(part[i + 1]! * 2e4), z = Math.round(part[i + 2]! * 2e4);
      let slot = (Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35)) & mask;
      while (table[slot] !== -1) {
        const j = table[slot]! * 3;
        if (Math.round(positions[j]! * 2e4) === x && Math.round(positions[j + 1]! * 2e4) === y
          && Math.round(positions[j + 2]! * 2e4) === z) break;
        slot = (slot + 1) & mask;
      }
      if (table[slot] === -1) {
        positions[unique * 3] = part[i]!;
        positions[unique * 3 + 1] = part[i + 1]!;
        positions[unique * 3 + 2] = part[i + 2]!;
        table[slot] = unique++;
      }
      index[corner++] = table[slot]!;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions.slice(0, unique * 3), 3));
  g.setIndex(new THREE.BufferAttribute(unique < 65536 ? new Uint16Array(index) : index, 1));
  return g;
}

/** Cluster position-only shadow-outline vertices inside `cell`-metre cubes, preserving silhouette and index stream. */
function simplifyShadowOutline(source: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const posAttr = source.getAttribute('position');
  const idxAttr = source.index;
  if (!posAttr || !idxAttr || idxAttr.count < 120) return source;
  const n = posAttr.count;
  const pos = posAttr.array as Float32Array;
  const mask = (1 << Math.ceil(Math.log2(Math.max(4, n * 2)))) - 1;
  const table = new Int32Array(mask + 1).fill(-1);
  const cxArr = new Int32Array(n);
  const cyArr = new Int32Array(n);
  const czArr = new Int32Array(n);
  const sum = new Float64Array(n * 4);
  const map = new Uint32Array(n);
  let unique = 0;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    let slot = (Math.imul(cx, 0x9e3779b1) ^ Math.imul(cy, 0x85ebca6b) ^ Math.imul(cz, 0xc2b2ae35)) & mask;
    let id = table[slot]!;
    while (id !== -1 && (cxArr[id] !== cx || cyArr[id] !== cy || czArr[id] !== cz)) {
      slot = (slot + 1) & mask;
      id = table[slot]!;
    }
    if (id === -1) {
      id = unique++;
      table[slot] = id;
      cxArr[id] = cx; cyArr[id] = cy; czArr[id] = cz;
    }
    sum[id * 4]! += x;
    sum[id * 4 + 1]! += y;
    sum[id * 4 + 2]! += z;
    sum[id * 4 + 3]! += 1;
    map[i] = id;
  }
  const total = idxAttr.count;
  const outIdx = new Uint32Array(total);
  const seenMask = (1 << Math.ceil(Math.log2(Math.max(4, (total / 3) * 2)))) - 1;
  const seenAt = new Int32Array(seenMask + 1).fill(-1);
  const seen = new Uint32Array(total);
  let used = 0;
  let highest = 0;
  for (let i = 0; i + 2 < total; i += 3) {
    let a = map[idxAttr.getX(i)]!;
    let b = map[idxAttr.getX(i + 1)]!;
    let c = map[idxAttr.getX(i + 2)]!;
    if (a === b || b === c || a === c) continue;
    if (b < a && b < c) [a, b, c] = [b, c, a];
    else if (c < a && c < b) [a, b, c] = [c, a, b];
    let slot = (Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b) ^ Math.imul(c, 0xc2b2ae35)) & seenMask;
    let at = seenAt[slot]!;
    while (at !== -1 && (seen[at] !== a || seen[at + 1] !== b || seen[at + 2] !== c)) {
      slot = (slot + 1) & seenMask;
      at = seenAt[slot]!;
    }
    if (at !== -1) continue;
    seenAt[slot] = used;
    seen[used] = a; seen[used + 1] = b; seen[used + 2] = c;
    outIdx[used] = a; outIdx[used + 1] = b; outIdx[used + 2] = c;
    used += 3;
    if (a > highest) highest = a;
    if (b > highest) highest = b;
    if (c > highest) highest = c;
  }
  if (!used || used >= total * 0.92) return source;
  const outPos = new Float32Array(unique * 3);
  for (let i = 0; i < unique; i++) {
    const w = sum[i * 4 + 3]!;
    outPos[i * 3] = sum[i * 4]! / w;
    outPos[i * 3 + 1] = sum[i * 4 + 1]! / w;
    outPos[i * 3 + 2] = sum[i * 4 + 2]! / w;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  g.setIndex(new THREE.BufferAttribute(highest < 65535 ? Uint16Array.from(outIdx.subarray(0, used)) : outIdx.slice(0, used), 1));
  return g;
}

const boundsOf = (position: Float32Array): THREE.Box3 => new THREE.Box3().setFromArray(position);

function throwsShadow(position: Float32Array, distant = false): boolean {
  const { x, y, z } = boundsOf(position).getSize(new THREE.Vector3());
  const minDim = distant ? 0.25 : THIN;
  const minRadius = distant ? 0.85 : TINY;
  return Math.min(x, y, z) >= minDim && Math.hypot(x, y, z) / 2 >= minRadius;
}

/** Cut a crowd across its longest side until no part is heavier than a sector. */
function sectors<T>(items: T[], weigh: (item: T) => number, locate: (item: T) => THREE.Vector3, limit = SECTOR): T[][] {
  const all = items.map((item) => ({ item, weight: weigh(item), at: locate(item) }));
  const cut = (list: typeof all): T[][] => {
    const total = list.reduce((n, { weight }) => n + weight, 0);
    if (total <= limit || list.length < 2) return [list.map(({ item }) => item)];
    const { x, y, z } = new THREE.Box3().setFromPoints(list.map(({ at }) => at)).getSize(new THREE.Vector3());
    const axis = x >= y && x >= z ? 'x' : z >= y ? 'z' : 'y';
    const sorted = [...list].sort((a, b) => a.at[axis] - b.at[axis]);
    let half = 0;
    let middle = 0;
    while (middle < sorted.length - 1 && half < total / 2) half += sorted[middle++]!.weight;
    return [...cut(sorted.slice(0, middle)), ...cut(sorted.slice(middle))];
  };
  return cut(all);
}

/** Points of an arc, from angle a0 to a1. Angle 0 is along +a and 90° is up. */
function arc(ca: number, cy: number, r: number, a0: number, a1: number, n = 14): P2[] {
  return range(n + 1).map((i) => {
    const t = a0 + ((a1 - a0) * i) / n;
    return [ca + Math.cos(t) * r, cy + Math.sin(t) * r] as const;
  });
}

/** Ornaments face +Z. This turns them to look out from a wall. */
const look = (axis: Axis, out: number): number => (axis === 'x' ? (out > 0 ? 0 : Math.PI) : (out * Math.PI) / 2);

// Moulding profiles: [depth, height], from the wall outwards. A small negative depth sinks them in.
// Where a moulding ends level with the end, the top or the foot of its wall, give a `sink` of 0:
// the sunk strip would lie in the same plane as that edge of the wall, and the two would flicker.
export const cornice = (h: number, d: number, sink = 0.05): P2[] => [
  [-sink, 0], [d * 0.16, 0], [d * 0.16, h * 0.18], [d * 0.3, h * 0.26], [d * 0.36, h * 0.4], [d * 0.62, h * 0.55],
  [d * 0.68, h * 0.62], [d * 0.94, h * 0.66], [d, h * 0.72], [d, h * 0.88], [d * 0.9, h], [-sink, h]];
export const plinth = (h: number, d: number, sink = 0.05): P2[] => [
  [-sink, 0], [d, 0], [d, h * 0.5], [d * 0.86, h * 0.56], [d * 0.8, h * 0.7], [d * 0.5, h * 0.8], [d * 0.36, h * 0.86],
  [d * 0.36, h], [-sink, h]];
const fillet = (h: number, d: number, sink = 0.05): P2[] => [
  [-sink, 0], [d * 0.5, 0], [d, h * 0.3], [d, h * 0.7], [d * 0.5, h], [-sink, h]];
/** How far a moulding stops short of a corner, or its top below the top of the wall, where a sunk back must not show in that plane. */
const END = 0.02;
/** The same profile turned inwards, for `ring` inside a room. */
const inwards = (profile: readonly P2[]): P2[] => profile.map(([d, h]) => [-d, h] as const);

// ---------------------------------------------------------------------------
// Repeated ornaments
// ---------------------------------------------------------------------------

/** Turned body. UVs run around and up, scaled to the real size of `turns` texture tiles. */
function lathe(profile: readonly P2[], segments: number, turns = 1, rise = 1): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * turns, uv.getY(i) * rise);
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/** Fluted shaft with a slight swelling. `cut` is the flute depth as a share of the radius. */
function flutedShaft(r: number, y0: number, y1: number, flutes: number, cut: number, taper: number, perFlute = 4, rows = 3): THREE.BufferGeometry {
  const around = flutes * perFlute;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const swell = lerp(1, taper, v) + Math.sin(v * Math.PI) * 0.025;
    for (let i = 0; i <= around; i++) {
      const phase = (i % perFlute) / perFlute;
      const k = 1 - cut * Math.sin(phase * Math.PI);
      const a = (i / around) * Math.PI * 2;
      position.push(Math.cos(a) * r * k * swell, lerp(y0, y1, v), -Math.sin(a) * r * k * swell);
      uv.push((i / around) * 2, (lerp(y0, y1, v) * AMAH) / 3);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < around; i++) {
      const p = j * (around + 1) + i;
      index.push(p, p + 1, p + around + 2, p, p + around + 2, p + around + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/**
 * Curved blade, for leaves and palm fronds. `path(t)` gives the centre line and
 * `width(t)` the half width. The middle rib stands `rib` in front of the edges.
 * Both sides of the blade are closed, so it can stand free.
 */
function blade(path: (t: number) => P3, width: (t: number) => number, side: (t: number) => P3, front: P3, rib: number, steps: number): number[] {
  const rows = range(steps + 1).map((i) => {
    const t = i / steps;
    const p = path(t);
    const s = side(t);
    const w = width(t);
    const edge = (k: number): P3 => [p[0] + s[0] * w * k, p[1] + s[1] * w * k, p[2] + s[2] * w * k];
    return { left: edge(-1), right: edge(1), rib: [p[0] + front[0] * rib, p[1] + front[1] * rib, p[2] + front[2] * rib] as P3 };
  });
  const points: number[] = [];
  const add = (a: P3, b: P3, c: P3, d: P3, out: number) => {
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      .cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
    const good = (n.x * front[0] + n.y * front[1] + n.z * front[2]) * out >= 0;
    points.push(...(good ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat());
  };
  for (let i = 0; i < steps; i++) {
    const p = rows[i]!;
    const q = rows[i + 1]!;
    add(p.left, p.rib, q.rib, q.left, 1);
    add(p.rib, p.right, q.right, q.rib, 1);
    add(p.left, p.right, q.right, q.left, -1);
  }
  return points;
}

const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const out = stack(parts.map(shapeOf));
  for (const p of parts) p.dispose();
  return out;
};

/** A curved face. `point` gives the place for u to the right and v upwards, both from 0 to 1. Light runs smoothly over it. */
function sheet(across: number, along: number, point: (u: number, v: number) => P3): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      position.push(...point(i / across, j / along));
      if (i === 0 || j === 0) continue;
      const above = position.length / 3 - 1;
      const below = above - across - 1;
      index.push(below - 1, below, above, below - 1, above, above - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/** The front half of a turned body, for a relief. `depth` presses it towards the wall. The profile runs upwards. */
const halfTurned = (profile: readonly P2[], across: number, depth: number): THREE.BufferGeometry =>
  sheet(across, profile.length - 1, (u, v) => {
    const [r, y] = profile[Math.round(v * (profile.length - 1))]!;
    const a = (u - 0.5) * Math.PI;
    return [Math.sin(a) * r, y, Math.cos(a) * r * depth];
  });

/** A round bead that looks smooth with twenty faces. `open` leaves out the faces that lie against the wall. */
function bead([x, y, z]: P3, radii: number | P3, open = false, detail = 0): THREE.BufferGeometry {
  const [a, b, c] = typeof radii === 'number' ? [radii, radii, radii] : radii;
  // Seen with a corner in front, the outline has ten sides.
  const ball = new THREE.IcosahedronGeometry(1, detail).rotateX(Math.atan(2 / (1 + Math.sqrt(5)))).getAttribute('position').array;
  const kept: number[] = [];
  for (let i = 0; i < ball.length; i += 9) {
    if (!open || ball[i + 2]! + ball[i + 5]! + ball[i + 8]! > -1.2) kept.push(...ball.slice(i, i + 9));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(kept, 3));
  return g.scale(a, b, c).translate(x, y, z);
}

/** Loose triangles that all look to +Z. */
function facets(corners: readonly (readonly [P3, P3, P3])[]): THREE.BufferGeometry {
  return fromTriangles(corners.flatMap(([a, b, c]) => {
    const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return (turn >= 0 ? [a, b, c] : [a, c, b]).flat();
  }), false);
}

/**
 * Column 10 amos high with a shaft radius of 1 at the foot. Scale it to fit.
 * `detail` 0 is the full shape. 1 keeps the flutes and leaves, 2 only the outline.
 */
function columnShape(gilded: boolean, detail: 0 | 1 | 2): THREE.BufferGeometry[] {
  const turned = [20, 12, 6][detail]!;
  const boxed = (g: THREE.BufferGeometry) => applyBoxUV(g, 6);
  const block = (w: number, y0: number, y1: number) => {
    const g = new THREE.BoxGeometry(w * 2, y1 - y0, w * 2);
    g.translate(0, (y0 + y1) / 2, 0);
    return boxed(g);
  };
  const base = lathe([[1.28, 0.28], [1.34, 0.36], [1.34, 0.46], [1.26, 0.54], [1.12, 0.58], [1.1, 0.66], [1.16, 0.72], [1.14, 0.8], [1.02, 0.86], [1.0, 0.95]].filter((_, i) => !detail || [0, 2, 4, 7, 9].includes(i)) as unknown as P2[], turned, 2, 0.2);
  const bell = detail < 2
    ? lathe([[0.84, 8.55], [0.95, 8.6], [0.95, 8.7], [0.86, 8.76], [0.88, 9.0], [0.98, 9.3], [1.16, 9.55], [1.2, 9.68]], turned, 2, 0.2)
    : lathe([[0.84, 8.55], [0.98, 8.8], [1.22, 9.4], [1.2, 9.68]], turned, 2, 0.2);
  const leaves: number[] = [];
  for (const [count, high, reach, turn] of detail < 2 ? [[8, 0.62, 0.34, 0], [8, 0.92, 0.46, 0.5]] as const : []) {
    for (const i of range(count)) {
      const a = ((i + turn) / count) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      leaves.push(...blade((t) => {
        // Gentle outward scroll-curl at the tips for detail === 0 palm/blossom capitals.
        const curl = detail === 0 && t > 0.78 ? (t - 0.78) * 0.28 : 0;
        const r = 0.88 + reach * t * t + curl * 0.45;
        const y = 8.74 + high * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.56) - curl * 0.22;
        return [c * r, y, s * r];
      }, (t) => 0.27 * Math.sin(Math.PI * (0.22 + t * 0.74)), () => [-s, 0, c], [c, 0.25, s], 0.09, detail || !turn ? 2 : 3));
    }
  }
  // 12-petal astragal blossom collar bead on gilded Sanctuary/gate hero columns (detail === 0 tier only).
  const collar: THREE.BufferGeometry[] = [];
  if (detail === 0 && gilded) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      collar.push(boxed(bead([Math.cos(a) * 0.96, 8.64, Math.sin(a) * 0.96], [0.09, 0.065, 0.09], false, 0)));
    }
  }
  const foliage = leaves.length ? [boxed(fromTriangles(leaves, false))] : [];
  const shaft = detail < 2 ? flutedShaft(1, 0.95, 8.55, 16, 0.1, 0.84, detail ? 2 : 4, detail ? 1 : 2) : flutedShaft(0.95, 0.95, 8.55, 6, 0, 0.84, 1, 1);
  const foot = [block(1.4, 0, 0.28), base];
  const head = [bell, ...collar, ...foliage, block(1.3, 9.68, 9.8), block(1.42, 9.8, 10)];
  return gilded ? [merge([...foot, shaft]), merge(head)] : [merge([...foot, shaft, ...head])];
}
function columnParts(gilded: boolean): OrnamentPart[] {
  // The shadow map needs only the outer silhouette. Preserve the square plinth
  // and capital, with a single tapered profile for the base, shaft and bell.
  const plinth = new THREE.BoxGeometry(2.8, 0.28, 2.8).translate(0, 0.14, 0);
  const capital = new THREE.BoxGeometry(2.84, 0.32, 2.84).translate(0, 9.84, 0);
  const plinthNI = plinth.toNonIndexed();
  const capitalNI = capital.toNonIndexed();
  plinth.dispose();
  capital.dispose();
  const shadow = merge([
    plinthNI,
    lathe([[1.34, 0.28], [1.34, 0.46], [0.95, 0.95], [0.80, 8.55], [1.22, 9.4], [1.2, 9.68]], 8),
    capitalNI,
  ]);
  const [full, plain, outline] = ([0, 1, 2] as const).map((detail) => columnShape(gilded, detail)) as [THREE.BufferGeometry[], THREE.BufferGeometry[], THREE.BufferGeometry[]];
  const [e1, e2] = gilded ? [0.09, 0.24] : [0.05, 0.14];
  return full.map((geometry, i) => {
    const coarse = [{ geometry: plain[i]!, error: e1 }, { geometry: outline[i]!, error: e2 }];
    if (!gilded && i === 0) {
      const pillar = applyBoxUV(new THREE.BoxGeometry(2.0, 10, 2.0).translate(0, 5, 0), 4);
      coarse.push({ geometry: pillar, error: 0.34 });
    }
    return {
      mat: i ? 'gold' : 'shish', geometry, coarse,
      shadow: i === 0 ? shadow : undefined,
    };
  });
}

/**
 * Palm tree in relief (timorah): 10 high, about 4 wide and 0.4 deep, facing +Z. Yechezkel 40:16, 41:18.
 * The stem carries the stumps of old fronds in rings, each frond is cut into leaflets, and two
 * bunches of dates hang under the crown.
 */
function palmGeometry(detail: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const around = [4, 4, 2][detail]!;
  parts.push(halfTurned(detail < 2 ? [[1, 0], [0.96, 0.24], [0.72, 0.42], [0.5, 0.8]] : [[0.95, 0], [0.5, 0.8]], around, 0.36));
  if (detail) parts.push(halfTurned([[0.5, 0.7], [0.36, 6.9]], around, 0.6));
  else {
    // Each ring of old frond bases swells gently and tucks under the next, with no hard step between them.
    const rings = 3;
    const radius = (i: number) => lerp(0.5, 0.36, i / rings);
    for (const i of range(rings)) {
      const [y0, y1] = [lerp(0.7, 6.7, i / rings), lerp(0.7, 6.7, (i + 1) / rings)];
      const r = radius(i);
      parts.push(halfTurned([[r * 0.86, y0], [r * 1.0, lerp(y0, y1, 0.4)], [r * 1.05, y1 - 0.07], [r * 0.88, y1]], around, 0.6));
    }
    // A collar where the crown springs from the stem.
    parts.push(halfTurned([[0.36, 6.5], [0.45, 6.68], [0.43, 6.82], [0.3, 6.95]], around, 0.62));
  }
  const leaves: (readonly [P3, P3, P3])[] = [];
  const count = 11;
  for (const i of range(count)) {
    const lean = ((i / (count - 1)) * 2 - 1) * 2;
    const long = 3 - Math.abs(lean) * 0.22;
    // Layer the center fronds slightly forward of outer fronds with slimmer leaflets to prevent close-up facet intersection.
    const front = 0.24 - Math.abs(lean) * 0.075;
    const rib = (t: number): P3 => {
      const a = lean * (0.55 + 0.55 * t);
      return [Math.sin(a) * long * t * 0.8, 6.7 + Math.cos(a) * long * t * 1.02, front + 0.16 * Math.sin(Math.PI * (0.15 + t * 0.85))];
    };
    const edge = (t: number, reach: number): P3 => {
      const p = rib(Math.max(0, t - 0.05));
      const q = rib(t + 0.05);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const at = rib(t);
      return [at[0] + ((q[1] - p[1]) / l) * reach, at[1] - ((q[0] - p[0]) / l) * reach, at[2] - 0.095];
    };
    const width = (t: number) => 0.39 * Math.pow(Math.sin(Math.PI * (0.14 + 0.82 * t)), 0.75);
    const steps = [5, 3, 2][detail]!;
    for (const k of range(steps)) {
      const t0 = 0.1 + (0.9 * k) / steps;
      const t1 = 0.1 + (0.9 * (k + 1)) / steps;
      for (const s of signs) {
        if (detail === 0) {
          // A crisp two-triangle arched leaflet that swells off the rib and droops to its tip.
          const [b0, b1] = [rib(t0), rib(t1)];
          const reach = width(lerp(t0, t1, 0.6)) * 0.96;
          const [tx, ty, tz] = edge(Math.min(1.05, t1 + 0.1), s * reach);
          const tip: P3 = [tx, ty - reach * 0.22, tz];
          const [cx, cy, cz] = edge(lerp(t0, t1, 0.5) + 0.04, s * reach * 0.5);
          const centre: P3 = [cx, cy - reach * 0.05, cz + 0.07];
          leaves.push([b0, centre, b1], [b1, centre, tip]);
        } else {
          const [a, b] = [edge(t0, s * width(t0) * 0.82), edge(t1, s * width(t1) * 0.82)];
          leaves.push([rib(t0), a, b], [rib(t0), b, rib(t1)]);
        }
      }
    }
  }
  parts.push(facets(leaves), bead([0, 6.8, 0.08], [0.42, 0.34, 0.26], true));
  for (const s of signs) {
    if (detail === 0) parts.push(facets([[[s * 0.2, 6.75, 0.24], [s * 0.62, 6.5, 0.2], [s * 0.3, 6.6, 0.24]]]));
    for (const [x, y, r] of detail === 2 ? [[0.6, 6.0, 0.36]] as const
      : [[0.52, 6.34, 0.19], [0.78, 6.24, 0.17], [0.42, 6.02, 0.18], [0.68, 5.94, 0.19], [0.9, 5.98, 0.14], [0.52, 5.68, 0.16], [0.74, 5.64, 0.14]] as const) {
      parts.push(facets([[[s * (x - r), y, 0.1], [s * x, y + r * 1.2, 0.1], [s * x, y, 0.1 + r]], [[s * x, y + r * 1.2, 0.1], [s * (x + r), y, 0.1], [s * x, y, 0.1 + r]],
        [[s * (x + r), y, 0.1], [s * x, y - r * 1.2, 0.1], [s * x, y, 0.1 + r]], [[s * x, y - r * 1.2, 0.1], [s * (x - r), y, 0.1], [s * x, y, 0.1 + r]]]));
    }
  }
  for (const g of parts) applyBoxUV(g, 6);
  return merge(parts);
}

/** Half the width of a palm and its height at scale 1, in amos. The sculpted one of the high tiers is the larger, so this is its size. */
const PALM = { half: 2.45, height: 10.1 } as const;

/** Scale for a palm in a field of this half width and height. In a narrow field the palm is lower. Its width stays between 0.82 and 1.2 of what its height asks. */
export function palmFit(half: number, high: number): P2 {
  const sy = Math.min(high / PALM.height, half / PALM.half / 0.82);
  return [Math.min(half / PALM.half, sy * 1.2), sy];
}

type Facet = readonly [P3, P3, P3];

/** The hammered texture of the gold at its own size, in amos. */
const GOLD_TILE = TILE_METERS.pureGold[0] / AMAH;
/** Colour of carved gold in a hollow and on a ridge. */
const [HOLLOW, RIDGE] = [[0.3, 0.14, 0.04], [1, 0.96, 0.88]] as const;

/**
 * Browns the hollows of a relief that faces +Z, as on old gold. The light in the rooms comes from all
 * sides, so without this the carving would hardly show. A corner is in a hollow when it lies below the
 * mean height around it, within `reach`.
 */
function patina(g: THREE.BufferGeometry, reach: number): void {
  const position = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const { min, max } = boundsOf(position.array as Float32Array);
  const cell = reach / 4;
  const pad = 6;
  const nx = Math.ceil((max.x - min.x) / cell) + pad * 2;
  const ny = Math.ceil((max.y - min.y) / cell) + pad * 2;
  const column = (i: number) => (position.getX(i) - min.x) / cell + pad;
  const row = (i: number) => (position.getY(i) - min.y) / cell + pad;
  // The height of the front on a grid.
  let field = new Float32Array(nx * ny).fill(min.z);
  for (let t = 0; t < (g.index ?? position).count; t += 3) {
    const corners = [t, t + 1, t + 2].map((i) => g.index?.getX(i) ?? i);
    const [ax, bx, cx] = corners.map(column) as [number, number, number];
    const [ay, by, cy] = corners.map(row) as [number, number, number];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) {
      for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
        const a = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
        const b = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
        if (a < 0 || b < 0 || a + b > 1) continue;
        const high = a * position.getZ(corners[0]!) + b * position.getZ(corners[1]!) + (1 - a - b) * position.getZ(corners[2]!);
        field[y * nx + x] = Math.max(field[y * nx + x]!, high);
      }
    }
  }
  // Its mean over the neighbourhood, along the rows and then along the columns.
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]] as const) {
    const mean = new Float32Array(nx * ny);
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        for (let k = -2; k <= 2; k++) mean[y * nx + x]! += field[THREE.MathUtils.clamp(y + k * dy, 0, ny - 1) * nx + THREE.MathUtils.clamp(x + k * dx, 0, nx - 1)]! / 5;
      }
    }
    field = mean;
  }
  const colour = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const depth = (position.getZ(i) - field[Math.round(row(i)) * nx + Math.round(column(i))]!) / reach;
    const open = THREE.MathUtils.smoothstep(depth, -0.4, 0.3) * lerp(0.55, 1, Math.max(0, normal.getZ(i)));
    for (const k of range(3)) colour[i * 3 + k] = lerp(HOLLOW[k]!, RIDGE[k]!, open);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
}

/**
 * One Cheruv of gold-cheruvim-relief-v4.webp (Yechezkel 41:18–19: a child's face and a young lion's, between two palms),
 * as pixels of that 1024 × 1024 picture with y downwards. The window holds the wings and the body, and a narrower
 * cap for the two heads. It stops short of the palm trunks, the fronds and the grape bunches beside the Cheruv.
 */
const CHERUV_BODY = { x: [145, 368], y: [289, 516] } as const;
const CHERUV_HEADS = { x: [215, 301], y: [252, 289] } as const;
const CHERUV_PICTURE = 1024;
const CHERUV_SIZE = { width: CHERUV_BODY.x[1] - CHERUV_BODY.x[0], height: CHERUV_BODY.y[1] - CHERUV_HEADS.y[0] } as const;
/** The moulding round the plaque as [distance out from its edge, height above its face], in amos. The last point meets the wall. */
const PLAQUE_MOULDING: readonly P2[] = [[0, 0], [0.09, 0.15], [0.13, 0.17], [0.3, 0.17], [0.42, 0.03], [0.44, -0.06]];
/** Beyond the plaque, the moulding reaches this far, in amos. */
const PLAQUE_REACH = PLAQUE_MOULDING.at(-1)![0];

/**
 * A flat plaque of one Cheruv, `k` amos to a pixel, centred on the origin and facing +Z. Its face wears the texture of
 * the relief walls at the one place where that Cheruv is, so nothing is stretched. The moulding is a separate gold piece.
 */
function cheruvPlaque(k: number): { face: THREE.BufferGeometry; moulding: THREE.BufferGeometry } {
  const [cx, cy] = [(CHERUV_BODY.x[0] + CHERUV_BODY.x[1]) / 2, (CHERUV_HEADS.y[0] + CHERUV_BODY.y[1]) / 2];
  const at = (px: number, py: number): P2 => [(px - cx) * k, (cy - py) * k];
  const position: number[] = [];
  const uv: number[] = [];
  for (const { x: [x0, x1], y: [y0, y1] } of [CHERUV_BODY, CHERUV_HEADS]) {
    const corners: P2[] = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [px, py] = corners[i]!;
      position.push(...at(px, py), 0);
      uv.push(px / CHERUV_PICTURE, 1 - py / CHERUV_PICTURE);
    }
  }
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  face.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

  // The outline, anticlockwise: all its corners are right angles, so each moves out by the sum of the two normals at it.
  const [{ x: [bx0, bx1], y: [by0, by1] }, { x: [hx0, hx1], y: [hy0] }] = [CHERUV_BODY, CHERUV_HEADS];
  const outline = ([[bx0, by1], [bx1, by1], [bx1, by0], [hx1, by0], [hx1, hy0], [hx0, hy0], [hx0, by0], [bx0, by0]] as const).map(([px, py]) => at(px, py));
  const normal = (a: P2, b: P2): P2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  const rings = PLAQUE_MOULDING.map(([d, z]) => outline.map(([x, y], i): P3 => {
    const [n, m] = [normal(outline.at(i - 1)!, outline[i]!), normal(outline[i]!, outline[(i + 1) % outline.length]!)];
    return [x + (n[0] + m[0]) * d, y + (n[1] + m[1]) * d, z];
  }));
  const strips: Facet[] = [];
  for (const j of range(rings.length - 1)) {
    for (const i of range(outline.length)) {
      const [a, b, c, d] = [rings[j]![i]!, rings[j]![(i + 1) % outline.length]!, rings[j + 1]![(i + 1) % outline.length]!, rings[j + 1]![i]!];
      strips.push([a, b, c], [a, c, d]);
    }
  }
  return { face, moulding: facets(strips) };
}

/** Open flower with eight grooved curved petals, inner sepals and domed boss, radius 1, facing +Z. */
function rosetteGeometry(detail: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const petals: (readonly [P3, P3, P3])[] = [];
  const at = (a: number, r: number, z: number): P3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  if (detail === 0) {
    const parts: THREE.BufferGeometry[] = [];
    const cols = [-1, -0.5, 0, 0.5, 1] as const;
    const addSculptPetal = (angle: number, len: number, width: number, zOff: number, curl: number, groove: number, rings: number) => {
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const pos: number[] = [];
      const idx: number[] = [];
      const stride = cols.length;
      for (let ir = 0; ir <= rings; ir++) {
        const t = ir / rings;
        const r = 0.20 + t * (len - 0.20);
        const w = width * Math.pow(Math.sin(Math.PI * (0.14 + t * 0.78)), 0.72) * (1 - 0.12 * t * t);
        const arch = Math.sin(t * Math.PI * 0.84) * 0.24 - Math.pow(Math.max(0, t - 0.68) / 0.32, 2) * curl;
        for (let ic = 0; ic < stride; ic++) {
          const s = cols[ic]!;
          const rim = Math.pow(Math.abs(s), 1.35) * 0.062 * Math.sin(t * Math.PI);
          const rib = Math.exp(-s * s * 9.0) * groove * Math.sin(t * Math.PI);
          const p = s * w;
          pos.push(ca * r - sa * p, sa * r + ca * p, zOff + arch + rim - rib);
        }
      }
      for (let ir = 0; ir < rings; ir++) {
        for (let ic = 0; ic < stride - 1; ic++) {
          const i00 = ir * stride + ic;
          const i10 = i00 + 1;
          const i01 = i00 + stride;
          const i11 = i01 + 1;
          // Outward +Z winding: (p11 - p00) x (p10 - p00) and (p01 - p00) x (p11 - p00) face +Z.
          idx.push(i00, i11, i10, i00, i01, i11);
        }
      }
      const petalGeo = new THREE.BufferGeometry();
      petalGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      petalGeo.setIndex(idx);
      petalGeo.computeVertexNormals();
      const nonIdx = petalGeo.toNonIndexed();
      petalGeo.dispose();
      parts.push(applyBoxUV(nonIdx, 1.2));
    };
    for (const i of range(8)) {
      const a = (i / 8) * Math.PI * 2;
      addSculptPetal(a, 1.0, 0.33, 0.05, 0.14, 0.04, 4);
      addSculptPetal(a + Math.PI / 8, 0.74, 0.20, 0.015, 0.06, 0.02, 3);
    }
    const boss = bead([0, 0, 0.14], [0.25, 0.25, 0.22], true, 1);
    parts.push(applyBoxUV(boss, 1.2));
    return merge(parts);
  }
  for (const i of range(8)) {
    const a = (i / 8) * Math.PI * 2;
    if (detail === 2) {
      petals.push([at(a - Math.PI / 8, 0.72, 0.04), at(a, 1, 0.04), [0, 0, 0.3]], [at(a, 1, 0.04), at(a + Math.PI / 8, 0.72, 0.04), [0, 0, 0.3]]);
      continue;
    }
    const heart = at(a, 0.2, 0.12);
    const crest = at(a, 0.64, 0.3);
    const tip = at(a, 1, 0.05);
    for (const s of signs) {
      const broad = at(a + s * 0.34, 0.7, 0.1);
      petals.push([heart, broad, crest], [crest, broad, tip]);
    }
  }
  const parts = [facets(petals)];
  if (detail < 2) parts.push(bead([0, 0, 0.14], [0.25, 0.25, 0.2], true, 0));
  return merge(parts.map((g) => applyBoxUV(g, 1.2)));
}

/** Vine leaf, radius about 1, hanging down and facing +Z. It has five toothed lobes, and each is folded along its vein. */
function vineLeafGeometry(detail: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  // One half of the rim from the tip upwards: the angle in degrees and the radius. Every third corner is the tip of a lobe or a notch.
  const rim: readonly P2[] = [[0, 1.18], [13, 0.9], [25, 0.94], [36, 0.66], [49, 0.9], [63, 1.08], [78, 0.84], [90, 0.6], [107, 0.82], [124, 0.9], [143, 0.66], [163, 0.42]];
  const at = (turn: number, r: number, z: number): P3 => [Math.sin(turn * DEG) * r, -Math.cos(turn * DEG) * r, z];
  const heart: P3 = [0, 0.04, 0.08];
  const out: Facet[] = [];
  for (const s of signs) {
    const edge = rim.map(([turn, r]) => at(s * turn, r, -0.1 * r * r));
    if (detail) {
      const kept = detail === 1 ? [0, 3, 5, 7, 9, 11] : [0, 5, 9];
      for (const i of range(kept.length - 1)) out.push([heart, edge[kept[i]!]!, edge[kept[i + 1]!]!]);
      continue;
    }
    // Veins stand out half way to the tips, and the blade sinks between them.
    const fold = ([[0, 0.6, 0.17], [36, 0.36, 0], [63, 0.56, 0.15], [90, 0.34, 0], [124, 0.46, 0.12], [163, 0.24, 0]] as const).map(([turn, r, z]) => at(s * turn, r, z));
    for (const i of range(5)) out.push([heart, fold[i]!, fold[i + 1]!]);
    for (const [i, from, to] of [[0, 0, 2], [1, 2, 4], [2, 4, 6], [3, 6, 8], [4, 8, 10], [5, 10, 11]] as const) {
      for (let k = from; k < to; k++) out.push([fold[i]!, edge[k]!, edge[k + 1]!]);
      if (i < 5) out.push([fold[i]!, edge[to]!, fold[i + 1]!]);
    }
  }
  const leafGeo = applyBoxUV(facets(out), 1.2);
  // Soften faceted blade normals across shared crease positions for smooth golden vine highlights.
  leafGeo.computeVertexNormals();
  return leafGeo;
}

/** Bunch of grapes, about 1 wide and 1.5 high, hanging from its stalk. It has only the half that faces +Z. */
function grapesGeometry(detail: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  if (detail === 2) return applyBoxUV(halfTurned([[0.05, -1.5], [0.26, -1.1], [0.43, -0.5], [0.42, -0.2], [0.12, -0.03]], 4, 1), 1.2);
  const size = 0.13;
  const berries: [P3, number][] = [];
  for (const j of range(8)) {
    const t = j / 8;
    const reach = 0.4 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.5)) * (1 - t * 0.74);
    const gap = (size * 1.72) / Math.max(reach, size);
    const n = Math.min(8 - j, Math.floor(3.6 / gap) + (j % 2));
    for (const i of range(n)) {
      const own = Math.sin(i * 12.9 + j * 4.7);
      const a = (i - (n - 1) / 2) * gap + own * 0.06;
      berries.push([[Math.sin(a) * reach, -0.17 - j * size * 1.42 + own * 0.015, Math.cos(a) * reach], size * (1 + own * 0.07)]);
    }
  }
  // A small side bunch, as a vine often grows it.
  for (const [x, y, z] of [[0.42, -0.2, 0.14], [0.55, -0.31, 0.06], [0.5, -0.45, 0.16], [0.6, -0.5, 0.02], [0.53, -0.63, 0.08]] as const) berries.push([[x, y, z], size * 0.9]);
  const round = ([[x, y, z], r]: [P3, number]): Facet[] => {
    const rim = range(4).map((k): P3 => [x + Math.cos((k + 0.5) * Math.PI / 2) * r * 1.2, y + Math.sin((k + 0.5) * Math.PI / 2) * r * 1.2, z]);
    return rim.map((p, k): Facet => [p, rim[(k + 1) % 4]!, [x, y, z + r * 1.1]]);
  };
  const parts = detail ? [facets(berries.flatMap(round))] : berries.map(([p, r]) => bead(p, r, true));
  // Between the berries one sees the inner ones, not the wall.
  if (!detail) parts.push(halfTurned([[0.1, -1.2], [0.28, -0.6], [0.3, -0.2]], 3, 0.8));
  return merge(parts.map((g) => applyBoxUV(g, 1.2)));
}

/** Studs and rosettes are drawn until their whole width, 2 at scale 1, is about a pixel and a half. */
const SPECK = 1.3;

/**
 * A plain bronze oil lamp on a wall bracket: a round plate, an arm, and a small fluted dish whose rim is drawn out into
 * one spout for the wick. The wall is at z = 0, and the lamp reaches half an amah out from it. It bears no figure, because
 * no source describes these lamps.
 * Precedents for lamps that light a way in the Mikdash: Tamid 1:1 and Middos 1:9.
 */
function oilLampBody(): THREE.BufferGeometry {
  const plate = lathe([[0.2, 0], [0.2, 0.05], [0.1, 0.09], [0, 0.09]], 8).rotateX(Math.PI / 2).translate(0, -0.04, 0);
  const rod = (from: P2, to: P2, r0: number, r1: number): THREE.BufferGeometry => {
    const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
    return lathe([[r0, 0], [r1, Math.hypot(dy, dz)]], 5).rotateX(Math.atan2(dz, dy)).translate(0, from[0], from[1]);
  };
  const dish = lathe([[0, -0.1], [0.07, -0.1], [0.155, 0], [0.16, 0.06], [0.135, 0.055], [0, -0.03]], 10);
  const at = dish.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const lobe = Math.round(Math.atan2(at.getX(i), at.getZ(i)) / (Math.PI / 5));
    const spout = lobe === 0 ? 1 + 0.65 * THREE.MathUtils.smoothstep(at.getY(i), -0.05, 0.05) : lobe % 2 ? 0.92 : 1;
    at.setXYZ(i, at.getX(i) * spout, at.getY(i), at.getZ(i) * spout);
  }
  return applyBoxUV(merge([
    plate, rod([-0.05, 0.05], [-0.23, 0.13], 0.032, 0.028), rod([-0.23, 0.13], [-0.09, 0.22], 0.028, 0.034), dish.translate(0, 0, 0.22),
  ]), 6);
}

/** The flame at the tip of the spout, a teardrop. */
function oilLampFlame(): THREE.BufferGeometry {
  return lathe([[0, 0], [0.05, 0.045], [0.066, 0.115], [0.048, 0.215], [0.019, 0.315], [0, 0.38]], 7).translate(0, 0.04, 0.42);
}

function createOrnaments(): (name: string) => OrnamentPart[] {
  const palms = ([0, 1, 2] as const).map((detail) => palmGeometry(detail));
  const palm = (mat: Mat): OrnamentPart => ({
    mat,
    geometry: palms[0]!.clone(),
    coarse: [
      // LOD-0 (413 tris) swaps to `temple_palm_relief_sculpt` on high/ultra. The 235-tri palm keeps every frond and date
      // cluster, so it is the bridge to the 119-tri silhouette on every tier, and full detail stays close up.
      { geometry: palms[1]!.clone(), error: 0.055 },
      { geometry: palms[2]!.clone(), error: 0.14 },
    ],
  });
  /** Carved gold for the rooms, finest first. Each version after the first comes with its error. */
  const carved = (hollow: number, geometry: THREE.BufferGeometry, ...coarse: [THREE.BufferGeometry, number][]): OrnamentPart[] => [{
    mat: 'inCarved', geometry, coarse: coarse.map(([g, error]) => ({ geometry: g, error })), patina: hollow,
  }];
  const rosette = (mat: Mat): OrnamentPart => ({
    mat,
    geometry: rosetteGeometry(0),
    coarse: [
      // LOD-0 swaps to `temple_rosette_sculpt` on high/ultra; restrict it to close-up range
      // before stepping down to the ~480-tri sculpted procedural rosette, then faceted silhouettes.
      { geometry: rosetteGeometry(0), error: 0.028 },
      { geometry: rosetteGeometry(1), error: 0.09 },
      { geometry: rosetteGeometry(2), error: 0.24 },
    ],
    gone: SPECK,
  });
  /** Coarser copies made by merging corners. */
  const merging = (mat: Mat, geometry: THREE.BufferGeometry, ...cells: number[]): OrnamentPart => ({
    mat, geometry, coarse: cells.map((cell) => ({ geometry: simplifyGeometry(geometry, cell), error: cell * 0.7 })),
    gone: SPECK,
  });
  const makers: Record<string, () => OrnamentPart[]> = {
    column: () => columnParts(false),
    columnGilt: () => columnParts(true),
    palm: () => [palm('shish')],
    palmGold: () => [palm('gold')],
    palmIn: () => carved(
      0.35,
      applyBoxUV(palms[0]!.clone(), GOLD_TILE),
      [applyBoxUV(palms[1]!.clone(), GOLD_TILE), 0.055],
      [applyBoxUV(palms[2]!.clone(), GOLD_TILE), 0.25],
    ),
    baluster: () => [{
      mat: 'shish',
      geometry: lathe([[0.26, 0], [0.26, 0.08], [0.15, 0.12], [0.17, 0.2], [0.27, 0.36], [0.24, 0.5], [0.13, 0.72], [0.12, 0.84], [0.2, 0.9], [0.24, 0.94], [0.24, 1]], 7, 0.4, 0.3),
      coarse: [
        { geometry: lathe([[0.26, 0.04], [0.15, 0.12], [0.27, 0.38], [0.125, 0.78], [0.24, 0.95]], 6, 0.4, 0.3), error: 0.035 },
        { geometry: lathe([[0.2, 0], [0.24, 0.38], [0.14, 0.8], [0.2, 1]], 4, 0.4, 0.3), error: 0.085 },
      ],
      gone: 0.12,
      shadow: 0.3,
    }],
    // The metal bar between two door leaves, 1 × 1 × 1. Its height sets its scale.
    strip: () => [{ mat: 'bronze', geometry: applyBoxUV(new THREE.BoxGeometry(1, 1, 1), 6), gone: 0.02 }],
    rosette: () => [rosette('gold')],
    rosetteIn: () => [rosette('inGold')],
    boss: () => [merging('bronze', bossGeometry(), 0.4)],
    bossGold: () => [merging('gold', bossGeometry(), 0.4)],
    bossIn: () => [merging('inGold', bossGeometry(), 0.4)],
    ring: () => [merging('bronze', doorRing(), 0.14, 0.3)],
    ringGold: () => [merging('gold', doorRing(), 0.14, 0.3)],
    ringIn: () => [merging('inGold', doorRing(), 0.14, 0.3)],
    leaf: () => carved(0.3, vineLeafGeometry(), [vineLeafGeometry(1), 0.1], [vineLeafGeometry(2), 0.3]),
    grapes: () => carved(0.17, grapesGeometry(), [grapesGeometry(0), 0.030], [grapesGeometry(1), 0.065], [grapesGeometry(2), 0.14]),
    pomegranate: () => [{
      mat: 'inBronze',
      geometry: lathe([[0, -1], [0.55, -0.85], [0.95, -0.3], [0.95, 0.2], [0.6, 0.75], [0.25, 0.95], [0.22, 1.1], [0.4, 1.4]], 8),
      coarse: [
        // LOD-0 swaps to `temple_pomegranate_sculpt` on high/ultra; keep it strictly close-up on the 400 Yachin & Boaz pomegranates
        // before stepping down to the 112-tri procedural lathe, then the 48-tri silhouette.
        { geometry: lathe([[0, -1], [0.55, -0.85], [0.95, -0.3], [0.95, 0.2], [0.6, 0.75], [0.25, 0.95], [0.22, 1.1], [0.4, 1.4]], 8), error: 0.055 },
        { geometry: lathe([[0, -1], [0.98, -0.2], [0.6, 0.75], [0.22, 1.0], [0.4, 1.4]], 6), error: 0.16 },
      ],
      gone: 0.90,
    }],
    curtainRing: () => {
      const fine = new THREE.TorusGeometry(1, 0.17, 5, 12);
      const coarse = new THREE.TorusGeometry(1, 0.16, 4, 9);
      const out: OrnamentPart[] = [{ mat: 'inGold', geometry: fine.toNonIndexed(), coarse: [{ geometry: coarse.toNonIndexed(), error: 0.07 }], gone: 0.28 }];
      fine.dispose();
      coarse.dispose();
      return out;
    },
    cauldron: () => [{
      mat: 'bronze',
      geometry: lathe([[0, 0.05], [0.6, 0.1], [0.95, 0.45], [1, 0.85], [0.86, 1.15], [1.02, 1.3], [0.94, 1.32], [0.78, 1.15], [0.9, 0.85], [0, 0.5]], 14),
      coarse: [{ geometry: lathe([[0, 0.05], [0.85, 0.3], [1, 0.85], [0.86, 1.15], [1.0, 1.31], [0.8, 1.1], [0, 0.5]], 9), error: 0.045 }],
      gone: 0.12,
      shadow: 0.6,
    }],
    oilLamp: () => [{ mat: 'bronze', geometry: oilLampBody() }, { mat: 'lampFlame', geometry: oilLampFlame() }],
    boulder: () => [{ mat: 'rock', geometry: boulderGeometry(2), coarse: [{ geometry: boulderGeometry(1), error: 0.04 }, { geometry: boulderGeometry(0), error: 0.08 }] }],
  };
  const made = new Map<string, OrnamentPart[]>();
  return (name) => {
    let parts = made.get(name);
    if (!parts) {
      parts = makers[name]!();
      for (const part of parts) {
        if (part.shadow instanceof THREE.BufferGeometry) part.shadow.scale(AMAH, AMAH, AMAH);
        for (const version of [part, ...part.coarse ?? []]) {
          version.geometry.scale(AMAH, AMAH, AMAH);
          const pre = version.geometry;
          version.geometry = indexGeometry(pre);
          if (version.geometry !== pre) pre.dispose();
          if (part.patina) patina(version.geometry, part.patina * AMAH);
        }
      }
      made.set(name, parts);
    }
    return parts;
  };
}

function bossGeometry(): THREE.BufferGeometry {
  const g = lathe([[1, 0], [1, 0.14], [0.78, 0.2], [0.66, 0.42], [0.34, 0.62], [0, 0.7]], 10);
  return g.rotateX(Math.PI / 2);
}
/** Ring handle, radius 1, hanging from a lion-sized boss. */
function doorRing(): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(0.8, 0.13, 5, 12).toNonIndexed();
  ring.rotateX(-0.12);
  ring.translate(0, -0.72, 0.28);
  const plate = bossGeometry();
  plate.scale(0.5, 0.5, 0.7);
  return merge([ring, plate]);
}
/** Ring pull, radius 1, for a panel of a cast gate leaf: a bevelled octagonal plate, and a ring of square stock that hangs from it. */
function ringPull(): THREE.BufferGeometry {
  const hoop = new THREE.TorusGeometry(0.72, 0.12, 4, 16).toNonIndexed();
  hoop.rotateX(-0.1);
  hoop.translate(0, -0.6, 0.3);
  const plate = lathe([[0.62, 0], [0.62, 0.1], [0.5, 0.2], [0.26, 0.22], [0.2, 0.44], [0, 0.5]], 8).rotateX(Math.PI / 2);
  // Flat facets, so that every bevel has its own highlight.
  for (const g of [hoop, plate]) g.computeVertexNormals();
  return merge([hoop, plate].map((g) => applyBoxUV(g, 1.2)));
}
function boulderGeometry(detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.84 + 0.12 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) + 0.08 * Math.sin(y * 5.3 + x * 4.1);
    p.setXYZ(i, x * k, y * k * 0.66, z * k);
  }
  g.computeVertexNormals();
  return applyBoxUV(g, 4);
}

// ---------------------------------------------------------------------------
// The course of the water
// ---------------------------------------------------------------------------

interface Reach { x: number; y: number; z: number; half: number }

/** Half width of the stream in amos. It grows on the way east (Yechezkel 47:3–5). */
function streamHalfWidth(x: number): number {
  const table: P2[] = [[-70, 0.41], [25, 0.41], [50, 0.55], [108, 0.55], [200, 1.05], [257, 1.1], [276, 1.3], [300, 2.6], [425, 6.4], [600, 7.5]];
  for (let i = 1; i < table.length; i++) {
    const [x1, w1] = table[i]!;
    const [x0, w0] = table[i - 1]!;
    if (x <= x1) return lerp(w0, w1, THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1));
  }
  return table.at(-1)![1];
}

/** Where the twelve steps of the Ulam end in the Azarah, at the foot of the lowest one. */
const STAIR_FOOT = ULAM.stairs[0]!.x[1];
const FLOOR_CUT = 0.5;
/** The slot through the stairs and through the inner gate: constant, along z = 3. */
const STAIR_SLOT: P2 = [3 - 0.46, 3 + 0.46];
const GATE_SLOT: P2 = [3 - 0.55, 3 + 0.55];
/** Gap between the water and its stone banks: 15 mm, so the two surfaces never share an edge. */
const CLEARANCE = 0.015 / AMAH;
/** Width of the marble strings that close the cut ends of the steps beside the stream. */
const STRING_WIDTH = 0.26;

/** WATER_PATH between two x positions, with extra points at both ends. */
function reaches(x0: number, x1: number, level: (x: number, y: number) => number): Reach[] {
  const at = (x: number): Reach => {
    let i = 1;
    while (i < WATER_PATH.length - 1 && WATER_PATH[i]![0] < x) i++;
    const a = WATER_PATH[i - 1]!;
    const b = WATER_PATH[i]!;
    const t = (x - a[0]) / (b[0] - a[0]);
    return { x, y: level(x, lerp(a[1], b[1], t)), z: lerp(a[2], b[2], t), half: streamHalfWidth(x) };
  };
  return [x0, ...WATER_PATH.map((p) => p[0]).filter((x) => x > x0 + 1e-6 && x < x1 - 1e-6), x1].map(at);
}

/** Both edges of the stream as polylines with mitred corners: north first. */
function banks(points: readonly Reach[]): [north: P2[], south: P2[]] {
  const offset = (s: number): P2[] => points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const inX = i > 0 ? p.x - a.x : b.x - p.x;
    const inZ = i > 0 ? p.z - a.z : b.z - p.z;
    const outX = i < points.length - 1 ? b.x - p.x : inX;
    const outZ = i < points.length - 1 ? b.z - p.z : inZ;
    const l0 = Math.hypot(inX, inZ);
    const l1 = Math.hypot(outX, outZ);
    const nx0 = l0 > 1e-6 ? -inZ / l0 : 0;
    const nz0 = l0 > 1e-6 ? inX / l0 : 1;
    const nx1 = l1 > 1e-6 ? -outZ / l1 : nx0;
    const nz1 = l1 > 1e-6 ? outX / l1 : nz0;
    let nx = nx0 + nx1;
    let nz = nz0 + nz1;
    const l = Math.hypot(nx, nz);
    if (l < 1e-6) {
      nx = nx0;
      nz = nz0;
    } else {
      nx /= l;
      nz /= l;
    }
    const k = (s * p.half) / Math.max(0.4, nx * nx0 + nz * nz0);
    return [p.x + nx * k, p.z + nz * k] as const;
  });
  return [offset(-1), offset(1)];
}

/** Level of a polyline at x. Its x values must increase. */
function across(line: readonly P2[], x: number): number {
  let i = 1;
  while (i < line.length - 1 && line[i]![0] < x) i++;
  const [x0, z0] = line[i - 1]!;
  const [x1, z1] = line[i]!;
  return lerp(z0, z1, THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1));
}

/** Paving with the channel cut out of it, plus the channel's stone sides and bed. */
function channelFloor(kit: Kit, mat: Mat, [x0, x1, z0, z1]: readonly [number, number, number, number], y: number, points: readonly Reach[]): void {
  const [north, south] = banks(points);
  const xs = [...new Set([x0, x1, ...[...north, ...south].map((p) => p[0]).filter((x) => x > x0 && x < x1)])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i]!;
    const b = xs[i + 1]!;
    const na = across(north, a);
    const nb = across(north, b);
    const sa = across(south, a);
    const sb = across(south, b);
    const above: P3 = [a, y + 1, na];
    kit.quad(mat, [[a, y, z0], [a, y, na], [b, y, nb], [b, y, z0]], above);
    kit.quad(mat, [[a, y, sa], [a, y, z1], [b, y, z1], [b, y, sb]], above);
    const middle: P3 = [(a + b) / 2, y - 0.1, (na + nb + sa + sb) / 4];
    const bed = y - FLOOR_CUT;
    kit.quad('shish', [[a, y, na], [b, y, nb], [b, bed, nb], [a, bed, na]], middle);
    kit.quad('shish', [[a, y, sa], [b, y, sb], [b, bed, sb], [a, bed, sa]], middle);
    kit.quad('shish', [[a, bed, na], [b, bed, nb], [b, bed, sb], [a, bed, sa]], [middle[0], y, middle[2]]);
  }
}

// ---------------------------------------------------------------------------
// Shared building parts
// ---------------------------------------------------------------------------

type Rect = readonly [x0: number, x1: number, z0: number, z1: number];

/** One step with a beveled projecting bullnose nosing. It faces +X and is split where `slots` leave a gap. */
function step(kit: Kit, mat: Mat, x0: number, x1: number, bottom: number, top: number, widths: readonly P2[]): void {
  const noseProfile: P2[] = [
    [x0, top - 0.17],
    [x1, top - 0.17],
    [x1 + 0.04, top - 0.12],
    [x1 + 0.04, top - 0.04],
    [x1, top],
    [x0, top],
  ];
  for (const [z0, z1] of widths) {
    kit.box(mat, x0, x1 - 0.12, bottom, top - 0.17, z0, z1);
    kit.prism(mat, noseProfile, z0, z1, (a, b, t) => [a, b, t]);
  }
}

interface DoorOptions {
  frame: Mat; panel: Mat; boss: string; ring: string; rows?: number; free: 0 | 1;
  /** Height of the ring above the foot of the leaf. */
  pull?: number;
  /**
   * Carved panels instead of a tiled relief: every panel holds its own palm or open flowers (Yechezkel 41:25;
   * I Melachim 6:32), sized to sit inside its frame, so no rail ever cuts through a figure. The names are ornaments.
   */
  carved?: { palm: string; flower: string };
  /** Cast leaves of the gates: coffered panels with open flowers, moulded lock rails and a bevelled ring pull. `frame` is also the metal of the panels. */
  sculpted?: boolean;
}

/**
 * Sunk panel: rings of facets that step from the frame down to the board behind. `steps` gives the distance from the edge of
 * the panel and the height over `face`. The distance grows with every step, so each facet looks out of the wall.
 */
function coffer(kit: Kit, mat: Mat, axis: Axis, a: P2, y: P2, face: number, out: number, steps: readonly P2[]): void {
  const at = (u: number, v: number, d: number): P3 => (axis === 'x' ? [u, v, face + out * d] : [face + out * d, v, u]);
  const loops = steps.map(([i, d]) => [at(a[0] + i, y[0] + i, d), at(a[1] - i, y[0] + i, d), at(a[1] - i, y[1] - i, d), at(a[0] + i, y[1] - i, d)]);
  // Counter-clockwise in (a, y) looks to +Z along the x axis and to -X along the z axis.
  const ccw = axis === 'x' ? out > 0 : out < 0;
  const points: number[] = [];
  for (let k = 0; k + 1 < loops.length; k++) {
    for (const i of range(4)) {
      const [p, q, r, s] = [loops[k]![i]!, loops[k]![(i + 1) % 4]!, loops[k + 1]![(i + 1) % 4]!, loops[k + 1]![i]!];
      points.push(...(ccw ? [p, q, r, p, r, s] : [p, r, q, p, s, r]).flat());
    }
  }
  kit.add(mat, fromTriangles(points, false));
}

/** Door leaf standing in front of `face`, with raised panels, bosses and a ring by the free edge. */
function doorLeaf(kit: Kit, axis: Axis, a: P2, y: P2, face: number, out: number, depth: number, o: DoorOptions): void {
  if (o.carved) {
    carvedLeaf(kit, axis, a, y, face, out, depth, o, o.carved);
    return;
  }
  const rows = o.rows ?? 5;
  const w = a[1] - a[0];
  const h = y[1] - y[0];
  const stile = w * 0.09;
  const core = depth * 0.6;
  // The board is held inside the frame, so that its edges and back do not lie in the planes of the stiles and rails.
  const held = core * 0.2;
  kit.slab(o.panel, axis, [a[0] + held, a[1] - held], [y[0] + held, y[1] - held], [face + out * held, face + out * core], { from: axis === 'x' ? [a[0], y[0], 0] : [0, y[0], a[0]] });
  const raise = (p: P2, q: P2, d = depth) => (o.sculpted
    ? kit.chamferSlab(o.frame, axis, p, q, [face, face + out * d], 0.03)
    : kit.slab(o.frame, axis, p, q, [face, face + out * d]));
  raise([a[0], a[0] + stile], y);
  raise([a[1] - stile, a[1]], y);
  for (let i = 0; i <= rows; i++) {
    const mid = THREE.MathUtils.clamp(y[0] + (h * i) / rows, y[0] + stile / 2, y[1] - stile / 2);
    raise([a[0] + stile, a[1] - stile], [mid - stile / 2, mid + stile / 2], depth * 0.96);
    for (const u of [a[0] + stile / 2, a[1] - stile / 2, ...(i > 0 && i < rows ? [(a[0] + a[1]) / 2] : [])]) {
      const p: P3 = axis === 'x' ? [u, mid, face + out * depth * 0.94] : [face + out * depth * 0.94, mid, u];
      kit.put(o.boss, p, { ry: look(axis, out), s: [stile * 0.36, stile * 0.36, 0.12] });
    }
  }
  if (o.sculpted) {
    castPanels(kit, axis, a, y, face, out, depth, o, { rows, stile, core });
    return;
  }
  if (o.panel === o.frame) {
    // Plain metal leaves: a centre stile and a stepped field in every panel, so the metal catches light.
    const centre = (a[0] + a[1]) / 2;
    raise([centre - stile / 2, centre + stile / 2], [y[0] + stile, y[1] - stile], depth * 0.92);
    for (let i = 0; i < rows; i++) {
      const row: P2 = [y[0] + (h * i) / rows + stile, y[0] + (h * (i + 1)) / rows - stile];
      for (const [p, q] of [[a[0] + stile, centre - stile / 2], [centre + stile / 2, a[1] - stile]] as const) {
        for (const [inset, d] of [[0.5, 0.74], [1.1, 0.88]] as const) {
          raise([p + stile * inset, q - stile * inset], [row[0] + stile * (inset - 0.3), row[1] - stile * (inset - 0.3)], depth * d);
        }
      }
    }
  }
  const u = o.free ? a[1] - stile * 2.2 : a[0] + stile * 2.2;
  const pull = y[0] + (o.pull ?? h * 0.3);
  const p: P3 = axis === 'x' ? [u, pull, face + out * core] : [face + out * core, pull, u];
  kit.put(o.ring, p, { ry: look(axis, out), s: [w * 0.09, w * 0.09, 0.25] });
}

/** The relief of a cast leaf. It stays within 0.06 of the stiles, so that the aisle of the gate stays clear. */
function castPanels(
  kit: Kit, axis: Axis, a: P2, y: P2, face: number, out: number, depth: number, o: DoorOptions,
  { rows, stile, core }: { rows: number; stile: number; core: number },
): void {
  const h = y[1] - y[0];
  const ry = look(axis, out);
  const centre = (a[0] + a[1]) / 2;
  const at = (u: number, v: number): P3 => (axis === 'x' ? [u, v, face + out * core] : [face + out * core, v, u]);
  const halves: P2[] = [[a[0] + stile, centre - stile / 2], [centre + stile / 2, a[1] - stile]];
  for (let i = 0; i < rows; i++) {
    const [v0, v1] = [y[0] + (h * i) / rows, y[0] + (h * (i + 1)) / rows];
    // The outer rails stand wholly within the leaf, and the others are halved by the line between two rows.
    const row: P2 = [v0 + (i ? stile / 2 : stile), v1 - (i < rows - 1 ? stile / 2 : stile)];
    // Centre stile between the rails.
    kit.chamferSlab(o.frame, axis, [centre - stile / 2, centre + stile / 2], row, [face, face + out * depth * 0.92], 0.03);
    halves.forEach((half, k) => {
      const rise = depth * 0.88 - core;
      coffer(kit, o.frame, axis, half, row, face, out, [
        [0, core + rise], [0.1, core + rise * 0.5], [0.2, core + rise * 0.5], [0.27, core + rise * 0.16], [0.34, core + rise * 0.16], [0.37, core - 0.002],
      ]);
      const middle = at((half[0] + half[1]) / 2, (row[0] + row[1]) / 2);
      // The pull takes the place of the flower in the second row, by the free edge.
      if (i === 1 && k === o.free) kit.fix(o.frame, ringPull(), [middle[0], middle[1] + 0.25, middle[2]], { ry, s: [0.5, 0.5, 0.42] });
      else kit.fix(o.frame, rosetteGeometry(1), middle, { ry, s: [0.5, 0.5, 0.46] });
    });
    // Two fillets on every inner rail, above and below its bosses.
    if (i) {
      for (const s of signs) kit.mould(o.frame, axis, [a[0] + 0.04, a[1] - 0.04], face + out * depth * 0.96, out, v0 + s * stile * 0.36 - 0.05, fillet(0.1, 0.06));
    }
  }
}

/**
 * Gilded leaf with framed panels. A palm stands in every other panel between two open flowers, and the panels
 * between hold open flowers alone. Each figure is scaled to its own panel and stays clear of stiles and rails.
 */
function carvedLeaf(kit: Kit, axis: Axis, a: P2, y: P2, face: number, out: number, depth: number, o: DoorOptions, carved: { palm: string; flower: string }): void {
  const rows = o.rows ?? 5;
  const [w, h] = [a[1] - a[0], y[1] - y[0]];
  const stile = THREE.MathUtils.clamp(w * 0.1, 0.16, 0.5);
  const rail = stile * 0.9;
  const core = depth * 0.5;
  const ry = look(axis, out);
  const at = (u: number, v: number, d: number): P3 => (axis === 'x' ? [u, v, face + out * d] : [face + out * d, v, u]);
  const raise = (p: P2, q: P2, d: number, mat: Mat = o.frame) => kit.slab(mat, axis, p, q, [face, face + out * d]);
  // The board behind the panels, and the frame of stiles and rails standing proud of it. The frame holds the edges of the board.
  const held = core * 0.2;
  kit.slab(o.panel, axis, [a[0] + held, a[1] - held], [y[0] + held, y[1] - held], [face + out * held, face + out * core]);
  raise([a[0], a[0] + stile], y, depth);
  raise([a[1] - stile, a[1]], y, depth);
  const lines = range(rows + 1).map((i) => THREE.MathUtils.clamp(y[0] + (h * i) / rows, y[0] + rail / 2, y[1] - rail / 2));
  for (const m of lines) raise([a[0] + stile, a[1] - stile], [m - rail / 2, m + rail / 2], depth * 0.96);
  lines.forEach((m, i) => {
    for (const u of [a[0] + stile / 2, a[1] - stile / 2]) kit.put(o.boss, at(u, m, depth * 0.94), { ry, s: [stile * 0.36, stile * 0.36, 0.12] });
    if (i > 0 && i < rows) kit.put(o.boss, at((a[0] + a[1]) / 2, m, depth * 0.94), { ry, s: [rail * 0.34, rail * 0.34, 0.1] });
  });
  const across: P2 = [a[0] + stile, a[1] - stile];
  for (let i = 0; i < rows; i++) {
    const high: P2 = [lines[i]! + rail / 2, lines[i + 1]! - rail / 2];
    // A bead moulding inside the frame, and a sunk field within it.
    const bead = Math.min(across[1] - across[0], high[1] - high[0]) * 0.06;
    const lip = core + (depth - core) * 0.45;
    raise([across[0], across[0] + bead], high, lip);
    raise([across[1] - bead, across[1]], high, lip);
    raise([across[0] + bead, across[1] - bead], [high[0], high[0] + bead], lip);
    raise([across[0] + bead, across[1] - bead], [high[1] - bead, high[1]], lip);
    const inset = bead * 2.2;
    const [u0, u1] = [across[0] + inset, across[1] - inset];
    const [v0, v1] = [high[0] + inset, high[1] - inset];
    const [fw, fh] = [u1 - u0, v1 - v0];
    const middle = (u0 + u1) / 2;
    // The ornaments stand on the field, in front of the board.
    const on = core + 0.01;
    if (i % 2 === 0) {
      const [sx, sy] = palmFit(fw * (fw > 1.6 ? 0.3 : 0.47), fh * 0.96);
      kit.put(carved.palm, at(middle, (v0 + v1 - sy * PALM.height) / 2, on), { ry, s: [sx, sy, 0.32] });
      if (fw > 1.6) {
        const r = Math.min(fw * 0.1, fh * 0.16);
        for (const sgn of signs) kit.put(carved.flower, at(middle + sgn * (fw / 2 - r * 1.25), v0 + fh * 0.42, on), { ry, s: r });
      }
    } else if (fw > fh * 0.7) {
      // One large open flower with four smaller ones in the corners.
      const r = Math.min(fw, fh) * 0.34;
      kit.put(carved.flower, at(middle, (v0 + v1) / 2, on), { ry, s: r });
      const small = r * 0.42;
      for (const su of signs) for (const sv of signs) kit.put(carved.flower, at(middle + su * (fw / 2 - small * 1.2), (v0 + v1) / 2 + sv * (fh / 2 - small * 1.2), on), { ry, s: small });
    } else {
      // A narrow panel: open flowers one above the other.
      const n = Math.max(1, Math.round(fh / fw));
      const r = Math.min(fw, fh / n) * 0.36;
      for (const v of bays(v0, v1, n)) kit.put(carved.flower, at(middle, v, on), { ry, s: r });
    }
  }
  const u = o.free ? a[1] - stile / 2 : a[0] + stile / 2;
  kit.put(o.ring, at(u, y[0] + h * 0.42, depth), { ry, s: [stile * 0.62, stile * 0.62, 0.25] });
}

interface FacadeOptions {
  /** Number of equal bays. */
  n: number;
  window?: { w: number; h: number; sill: number; arch?: boolean };
  /** Bay that holds a door instead of a window. */
  door?: { bay: number; w: number; h: number };
  pilaster?: number;
  mat?: Mat;
  trim?: Mat;
  /** Thickness of the outer layer that the windows are cut into. */
  depth?: number;
}

/**
 * Outer layer of a building wall: splayed windows with sills and hoods, an
 * optional door, and pilasters between the bays. The layer lies behind `face`.
 */
function facade(kit: Kit, axis: Axis, a: P2, y: P2, face: number, out: number, o: FacadeOptions): void {
  const { n, window: win, door, mat = 'limestone', trim = 'shish', depth = 1 } = o;
  const back = face - out * depth;
  const openings: Opening[] = [];
  const centres = bays(a[0], a[1], n);
  centres.forEach((c, i) => {
    if (door && door.bay === i) {
      openings.push({ a: [c - door.w / 2, c + door.w / 2], y: [y[0], y[0] + door.h], arch: true });
    } else if (win) {
      openings.push({ a: [c - win.w / 2, c + win.w / 2], y: [y[0] + win.sill, y[0] + win.sill + win.h], arch: win.arch });
    }
  });
  kit.wall(mat, axis, a, y, [back, face], openings);
  const proud = (d: number): P2 => [face - out * 0.05, face + out * d];
  // The trim is sunk into the wall, so it stands back from the edge of the opening. Flush with it, the sunk part would
  // lie in the plane of the jamb, the lintel or the arch.
  const reveal = 0.02;
  const order = (t: P2): P2 => (t[0] < t[1] ? t : [t[1], t[0]]);
  openings.forEach((hole, i) => {
    const [l, r] = hole.a;
    const w = r - l;
    const c = (l + r) / 2;
    const isDoor = door?.bay === i;
    if (isDoor) {
      const p = (u: number, v: number): P3 => (axis === 'x' ? [u, v, back + out * 0.08] : [back + out * 0.08, v, u]);
      kit.quad('cedar', [p(l, hole.y[0]), p(r, hole.y[0]), p(r, hole.y[1]), p(l, hole.y[1])], axis === 'x' ? [c, hole.y[0], face] : [face, hole.y[0], c]);
      const tall = hole.y[1] - hole.y[0] - 0.2;
      const bar = back + out * 0.13;
      kit.put('strip', axis === 'x' ? [c, hole.y[0] + tall / 2, bar] : [bar, hole.y[0] + tall / 2, c], { s: axis === 'x' ? [0.12, tall, 0.14] : [0.14, tall, 0.12] });
    } else {
      kit.splay(mat, axis, hole.a, hole.y, face, back + out * 0.1, [w * 0.22, w * 0.2], 'dark');
      kit.slab(trim, axis, [l - w * 0.2, r + w * 0.2], [hole.y[0] - 0.34, hole.y[0]], proud(0.32));
    }
    if (hole.arch) {
      const band = Math.min(0.5, w * 0.2);
      kit.archivolt(trim, axis, c, hole.y[1] - w / 2 - 0.06, w / 2 + reveal, band - reveal, order(proud(0.16)));
      for (const s of signs) {
        const u = side(s, w / 2 + reveal, w / 2 + band);
        kit.slab(trim, axis, [c + u[0], c + u[1]], [hole.y[0], hole.y[1] - w / 2 - 0.06], proud(0.16));
      }
    } else {
      kit.slab(trim, axis, [l - w * 0.16, r + w * 0.16], [hole.y[1] + reveal, hole.y[1] + 0.42], proud(0.2));
      kit.mould(trim, axis, [l - w * 0.24, r + w * 0.24], face, out, hole.y[1] + 0.42, cornice(0.4, 0.45));
    }
  });
  if (o.pilaster) {
    for (let i = 0; i <= n; i++) {
      const w = o.pilaster;
      const c = THREE.MathUtils.clamp(a[0] + ((a[1] - a[0]) * i) / n, a[0] + w * 0.64, a[1] - w * 0.64);
      kit.pilaster(trim, axis, c, w, [y[0], y[1] - END], face, out, 0.32);
    }
  }
}

/** Ten tefachim in amos: the least height of a ma'akeh above the floor behind it (Rambam, Hilchos Rotzeiach 11:3). */
export const MAAKEH_HEIGHT = (10 * TEFACH) / AMAH;

/**
 * Flat roof with paving, cornice and ma'akeh. `y` is the underside of the cornice, and `parapet` the height of the ma'akeh above it.
 * `body` is the top of the building below it: the paving covers that.
 */
function roof(kit: Kit, rect: Rect, y: number, o: { cornice?: number; out?: number; parapet?: number; mat?: Mat; trim?: Mat; body?: number } = {}): void {
  const { cornice: h = 1.2, out = 0.5, parapet = 1.8, mat = 'limestone', trim = 'shish', body = y } = o;
  kit.ring(trim, rect, y + END, cornice(h, out)); // its top lies just above the top of the walls
  // Within the faces of the walls, and clear of the underside of the cornice.
  // The paving lies low enough for the ma'akeh to stand ten tefachim above it.
  const crest = y + h + parapet;
  const deck = Math.min(Math.max(y + h * 0.7, body + END), crest - MAAKEH_HEIGHT - 0.01);
  kit.box('pave', rect[0] + END, rect[1] - END, Math.min(y + 2 * END, deck - END), deck, rect[2] + END, rect[3] - END);
  // Behind the cornice the ma'akeh goes down into the paving, so that it does not hang in the air on the side of the roof.
  const foot = Math.min(y + h, deck - 0.015);
  kit.parapet(mat, rect, foot, crest - foot);
}

/**
 * Chamber with an open portico. Local frame: the front stands at z = 0 and
 * looks to +Z, the building reaches back to z = -depth, and y = 0 is the floor.
 */
function portico(kit: Kit, width: number, depth: number, height: number, columns: number, porch: number, gilded = false): void {
  const w = width / 2;
  const top = height - 1.7; // underside of the cornice
  const beam = top - 1.3;
  const wall = -porch - 0.9;
  // Two shallow steps and the porch floor.
  kit.box('shish', -w, w, 0, 0.42, -0.6, 0);
  // The floor runs on under the front wall, so that the wall stands on it.
  kit.box('shish', -w, w, 0, 0.84, wall - 0.9, -0.6);
  kit.box('limestone', -w, w, 0, top, -depth, wall - 0.9);
  facade(kit, 'x', [-w, w], [0.84, top], wall, 1, {
    n: columns - 1, depth: 0.9, door: { bay: Math.floor((columns - 1) / 2), w: 2.8, h: 6.6 },
    window: { w: 1.7, h: 3.4, sill: 2.9 },
  });
  const r = 0.62;
  for (const i of range(columns)) {
    const x = lerp(-w + 1.1, w - 1.1, i / (columns - 1));
    kit.put(gilded ? 'columnGilt' : 'column', [x, 0.84, -1.6], { s: [r, (beam - 0.84) / 10, r] });
  }
  // A lamp over the window on each side of the door, where it shows between the columns and not behind one.
  const middle = Math.floor((columns - 1) / 2);
  for (const s of signs) kit.put('oilLamp', [bays(-w, w, columns - 1)[middle + s]!, 8.6, wall], { s: 1.9 });
  kit.box('limestone', -w, w, beam, top, -2.4, -0.7);
  kit.mould('shish', 'x', [-w, w], -0.7, 1, beam + 0.42, fillet(0.22, 0.14, 0));
  // Cedar porch ceiling with beams.
  kit.box('cedar', -w, w, top - 0.2, top, wall, -2.4);
  for (const x of bays(-w, w, Math.round(width / 2.4))) kit.box('cedar', x - 0.22, x + 0.22, top - 0.75, top - 0.2, wall, -2.4);
  kit.mould('shish', 'x', [-w, w], wall, 1, 0.84, plinth(0.9, 0.22, 0));
  for (const s of signs) {
    kit.mould('shish', 'z', [-depth, wall], s * w, s, 0, plinth(1.3, 0.3, 0));
    kit.mould('shish', 'z', [-depth, wall], s * w, s, height * 0.5, fillet(0.4, 0.18, 0));
  }
  kit.mould('shish', 'x', [-w, w], -depth, -1, 0, plinth(1.3, 0.3, 0));
  roof(kit, [-w, w, -depth, -0.45], top, { cornice: 1, out: 0.45, parapet: 0.7 });
}

/** Free-standing block with windows on the chosen sides, cornice and ma'akeh. */
interface BlockOptions {
  sides: Partial<Record<'north' | 'south' | 'east' | 'west', number>>;
  window: { w: number; h: number; sill: number; arch?: boolean };
  door?: { on: 'north' | 'south' | 'east' | 'west'; bay: number; w: number; h: number };
  pilaster?: number;
  mat?: Mat;
  roof?: Parameters<typeof roof>[3];
  base?: boolean;
  /** Sides that get no wall here, because the caller builds one. The core stops behind them too. */
  open?: readonly ('north' | 'south' | 'east' | 'west')[];
}
function block(kit: Kit, [x0, x1, z0, z1]: Rect, y0: number, y1: number, o: BlockOptions): void {
  const { mat = 'limestone' } = o;
  const faces = { north: ['x', z0, -1], south: ['x', z1, 1], west: ['z', x0, -1], east: ['z', x1, 1] } as const;
  const deep = (name: keyof typeof faces) => (o.sides[name] || o.open?.includes(name) ? 1 : 0);
  kit.box(mat, x0 + deep('west'), x1 - deep('east'), y0, y1, z0 + deep('north'), z1 - deep('south'));
  for (const name of Object.keys(faces) as (keyof typeof faces)[]) {
    const n = o.sides[name];
    if (!n) continue;
    const [axis, face, out] = faces[name];
    // North and south layers cover the corners; east and west ones fit between them.
    const a: P2 = axis === 'x' ? [x0, x1] : [z0 + deep('north'), z1 - deep('south')];
    facade(kit, axis, a, [y0, y1], face, out, {
      n, window: o.window, door: o.door?.on === name ? o.door : undefined, pilaster: o.pilaster, mat,
    });
  }
  if (o.base ?? true) {
    if (o.door) {
      // Leave the doorway clear. The runs stop just short of the corners, so that no end lies in the plane of the next wall.
      for (const name of Object.keys(faces) as (keyof typeof faces)[]) {
        const [axis, face, out] = faces[name];
        const a: P2 = axis === 'x' ? [x0 + END, x1 - END] : [z0 + END, z1 - END];
        if (o.door.on !== name) { kit.mould('shish', axis, a, face, out, y0, plinth(1.4, 0.35)); continue; }
        const c = bays(a[0] - END, a[1] + END, o.sides[name]!)[o.door.bay]!;
        kit.mould('shish', axis, [a[0], c - o.door.w / 2 - 0.5], face, out, y0, plinth(1.4, 0.35));
        kit.mould('shish', axis, [c + o.door.w / 2 + 0.5, a[1]], face, out, y0, plinth(1.4, 0.35));
      }
    } else kit.ring('shish', [x0, x1, z0, z1], y0, plinth(1.4, 0.35));
  }
  if (o.roof) roof(kit, [x0, x1, z0, z1], y1 - (o.roof.cornice ?? 1.2), { ...o.roof, body: y1 });
}

// ---------------------------------------------------------------------------
// Har HaBayis: foundation and outer wall
// ---------------------------------------------------------------------------

const LARGE_COURSES = [16.0, 10.4] as const; // monumental retaining courses

function buildMount(kit: Kit): void {
  kit.about('har_habayis', () => {
    // Stepped plinth around the platform. It ends below the approach terrace, so no edge floats.
    kit.ring('limestone', [-250, 250, -250, 250], 0, [
      [-1, -0.02], [0.25, -0.02], [0.45, -0.35], [1, -0.6], [1, -1.9], [1.35, -2.1], [1.9, -2.3], [1.9, -3.4], [2.3, -3.5], [2.3, -6], [-1, -6],
    ], { tile: LARGE_COURSES });
  });

  for (const b of OUTER_WALLS) {
    kit.bounds('limestone', b);
    const axis: Axis = b.x[1] - b.x[0] > b.z[1] - b.z[0] ? 'x' : 'z';
    const run = axis === 'x' ? b.x : b.z;
    const across = axis === 'x' ? b.z : b.x;
    for (const out of signs) {
      const face = out > 0 ? across[1] : across[0];
      const exterior = Math.abs(face) === 250;
      // Inside the court they stop in the corner, not in the outer face of the next wall.
      const trim: P2 = exterior ? run : [Math.max(run[0], -244.1), Math.min(run[1], 244.1)];
      kit.mould('shish', axis, trim, face, out, 5.05, cornice(0.95, exterior ? 0.5 : 0.35, 0));
      kit.mould('limestone', axis, trim, face, out, 0, plinth(1.1, 0.35, 0));
      // Broad buttresses, like the pilasters on the Herodian enclosures.
      const n = Math.max(2, Math.round((run[1] - run[0]) / 13));
      for (const c of bays(run[0], run[1], n)) {
        kit.slab('limestone', axis, [c - 2, c + 2], [0, 5.06], [face, face + out * (exterior ? 0.42 : 0.28)]);
      }
    }
  }

  // Corner towers with drafted Herodian long-and-short corner quoins (merged into limestone batch, zero extra draw calls).
  for (const sx of signs) {
    for (const sz of signs) {
      const rect: Rect = [...side(sx, 244.2, 251.6), ...side(sz, 244.2, 251.6)];
      kit.box('limestone', rect[0], rect[1], -5, 9.2, rect[2], rect[3], { tile: LARGE_COURSES });
      for (let q = 0; q < 7; q++) {
        const y0 = -0.5 + q * 1.25;
        const longX = q % 2 === 0;
        const qx = longX ? 1.55 : 0.95;
        const qz = longX ? 0.95 : 1.55;
        const ox = sx > 0 ? rect[1] : rect[0];
        const oz = sz > 0 ? rect[3] : rect[2];
        kit.box('limestone',
          sx > 0 ? ox - qx : ox - 0.12,
          sx > 0 ? ox + 0.12 : ox + qx,
          y0, y0 + 1.05,
          sz > 0 ? oz - qz : oz - 0.12,
          sz > 0 ? oz + 0.12 : oz + qz);
      }
      kit.ring('limestone', rect, -3.5, plinth(2.4, 0.9));
      // Its top stands just clear of the coping of the walls, which is at 6.
      kit.ring('shish', rect, 5.05, fillet(0.98, 0.3));
      roof(kit, rect, 8.4, { cornice: 1.3, out: 0.6, parapet: 1.9 });
    }
  }
}

// ---------------------------------------------------------------------------
// The six gates
// ---------------------------------------------------------------------------

type Gate = (typeof GATES)[number];

/**
 * Flat stepped lintel over a doorway of ten amos: three courses of marble, each an amah longer on either side than the one
 * below it, as in the beams over the doorway of the Ulam (Middos 3:7). `y` is its underside, `x` the front and `out` its side.
 * Every gate had a lintel except Tadi, where two stones leaned on each other (Middos 2:3).
 */
function flatLintel(kit: Kit, metal: Mat, x: number, out: number, y: number): void {
  const through = (to: number): P2 => [x - out * 0.05, x + out * to];
  for (const [i, half, depth] of [[0, 6.05, 0.5], [1, 7.05, 0.64]] as const) {
    const foot = y + i * 0.7;
    kit.chamferSlab('shish', 'z', [-half, half], [foot, foot + 0.66], through(depth), 0.05);
    kit.slab(metal, 'z', [-half - 0.05, half + 0.05], [foot + 0.55, foot + 0.7], through(depth + 0.05));
  }
  for (const z of [-5.6, -2.8, 0, 2.8, 5.6]) kit.put('rosette', [x + out * 0.63, y + 0.98, z], { ry: look('z', out), s: 0.24 });
  // The crowning course stands out past the cornice of the gatehouse and ends just below the top of it. In the reading with
  // pillars of sixty amos it runs into their shafts, whose front is at 0.86, so it stays behind that.
  kit.mould('shish', 'z', [-8.05, 8.05], x, out, y + 1.4, [
    [-0.05, 0], [0.74, 0], [0.74, 0.16], [0.77, 0.24], [0.79, 0.26], [0.84, 0.42], [0.84, 0.6], [0.8, 0.72], [-0.05, 0.72]]);
}

/** The palms in the niches beside the Ulam of each gate. A reading with sixty-amah pillars has those on this front instead. */
export const ULAM_NICHE_PALMS = 'gate_ulam_niche_palms';

/**
 * Local frame: x = 0 is the outer face and the passage runs to x = -50, with
 * z across it and y = 0 on the gate floor. The aisle |z| < 5 stays clear.
 */
function buildGate(kit: Kit, gate: Gate): void {
  const origin: P3 = gate.side === 'east' ? [gate.face, gate.floor, 0] : [0, gate.floor, (gate.side === 'north' ? -1 : 1) * gate.face];
  const turn = { east: 0, south: -Math.PI / 2, north: Math.PI / 2 }[gate.side];
  const metal: Mat = gate.material === 'bronze' ? 'bronze' : 'gold';
  const home = gate.inner ? 'inner_gates' : 'outer_gates';
  const drop = gate.steps.length / 2;
  const slot = gate.side === 'east' ? (gate.inner ? GATE_SLOT : COURT_WATER_ROW) : null;
  const W = 12.5;
  const face = 5.5; // passage walls; pilasters stand in the last half amah before the aisle
  // Yechezkel 40:15, 22, 26 (outer gates: Ulam pier [-50, -34] at inner end);
  // Yechezkel 40:31, 34, 37 ("ואלמו אל חצר החיצונה": inner gate Ulam pier [-16, 0] faces outward to the Outer Court).
  const rooms: P2[] = gate.inner
    ? [[-22, -16], [-33, -27], [-44, -38]]
    : [[-12, -6], [-23, -17], [-34, -28]];
  const piers: P2[] = gate.inner
    ? [[-16, 0], [-27, -22], [-38, -33], [-50, -44]]
    : [[-6, 0], [-17, -12], [-28, -23], [-50, -34]];
  const palmXs = gate.inner ? [-4.5, -13.5, -24.5, -35.5] : [-14.5, -25.5, -36.5, -45.5];
  const ulamLampX = gate.inner ? -9 : -41;
  const doorRange: P2 = gate.inner ? [-49.05, -44.1] : [-5.9, -0.95];
  const outerPilasters = gate.inner ? [-2.2, -13.5, -24.5, -35.5, -47.8] : [-2.2, -14.5, -25.5, -36.5, -47.8];
  const outerArches = gate.inner ? [-8, -19, -30, -41] : [-9, -20, -31, -42];
  const ceilingBeams: readonly P2[] = gate.inner
    ? [[-14.6, -12.4], [-25.6, -23.4], [-36.6, -34.4]]
    : [[-15.6, -13.4], [-26.6, -24.4], [-37.6, -35.4]];
  // The opened leaves stand against the passage walls up to the lintel, so the mouldings of these walls stop beside them.
  const moulded: P2 = gate.inner ? [doorRange[1] + 0.05, -0.88] : [-49.12, doorRange[0] - 0.05];
  // The court wall meets the long sides at one end. Trim that it hides stops within it, not in the plane of its face.
  const clear: P2 = gate.inner ? [-46.1, -END] : [-50 + END, -5.9];

  kit.within(origin, turn, () => {
    // Ground storey of the inner gates, with the water channel through the eastern one.
    if (gate.inner) {
      const cuts: P2[] = slot ? [[-W, slot[0]], [slot[1], W]] : [[-W, W]];
      for (const [z0, z1] of cuts) kit.box('limestone', -50, 0, -4, -0.06, z0, z1);
      if (slot) kit.box('shish', -50, 0, -4, -FLOOR_CUT, ...slot);
      for (const s of signs) kit.mould('shish', 'x', clear, s * W, s, -4, plinth(1.4, 0.4));
    }
    // Paving: aisle, border bands and guardroom floors.
    const aisle: P2[] = slot && gate.inner ? [[-4.2, slot[0]], [slot[1], 4.2]] : [[-4.2, 4.2]];
    // Set the sill stones flush into the paving, split at the water cut like the aisle.
    for (const [z0, z1] of aisle) {
      kit.box('pave', -49.2, -0.8, -0.06, 0, z0, z1);
      for (const x of [-50, -0.8]) kit.chamferBox('limestone', x, x + 0.8, -0.06, 0, z0, z1, 0.02);
    }
    for (const s of signs) {
      kit.box('kachal', -50, 0, -0.06, 0, ...side(s, 4.2, 5));
      kit.box('shish', -50, 0, -0.06, 0, ...side(s, 5, W));
    }

    for (const s of signs) {
      const t = (a: number, b: number): P2 => side(s, a, b);
      const inner = s * face;
      // Outer wall with real splayed windows into the guardrooms.
      const windows: Opening[] = rooms.map(([a, b]) => ({ a: [(a + b) / 2 - 1.2, (a + b) / 2 + 1.2], y: [4.4, 8.4] }));
      kit.wall('limestone', 'x', [-50, 0], [0, 21], t(11, W), windows);
      for (const w of windows) {
        kit.splay('shish', 'x', w.a, w.y, s * W, s * 11, [0.65, 0.6], null);
        kit.mould('shish', 'x', [w.a[0] - 0.4, w.a[1] + 0.4], s * W, s, w.y[0] - 0.4,
          [[-0.04, 0], [0.24, 0], [0.32, 0.14], [0.42, 0.1], [0.46, 0.14], [0.46, 0.3], [-0.04, 0.4]]);
        kit.mould('shish', 'x', [w.a[0] - 0.5, w.a[1] + 0.5], s * W, s, w.y[1], cornice(0.8, 0.5, 0));
      }
      for (const [a, b] of piers) {
        kit.chamferSlab('limestone', 'x', [a, b], [0, 21], t(face, 11), 0.1);
        const isDoorPier = gate.inner ? a === -50 : b === 0;
        const from = b === 0 ? -0.6 : b;
        if (!isDoorPier) kit.mould('shish', 'x', [a, from], inner, -s, 0, plinth(1.3, 0.42, 0.03));
      }
      for (const [a, b] of rooms) {
        const c = (a + b) / 2;
        kit.slab('limestone', 'x', [a, b], [10, 21], t(face, 11));
        // Recessed doorway of the guardroom.
        kit.wall('limestone', 'x', [a, b], [0, 10], t(face + 0.1, 6.2), [{ a: [c - 1.7, c + 1.7], y: [0, 6.5], arch: true }]);
        kit.archivolt('shish', 'x', c, 4.74, 1.7, 0.42, s > 0 ? [face - 0.2, face + 0.1] : [-face - 0.1, -face + 0.2], metal); // to the face of the wall
        for (const e of signs) {
          const u = side(e, 1.7, 2.12);
          kit.chamferSlab('shish', 'x', [c + u[0], c + u[1]], [0, 4.74], t(face - 0.2, face + 0.12), 0.06);
        }
        kit.quad('cedar', [[a, 9.98, s * 6.2], [b, 9.98, s * 6.2], [b, 9.98, s * 11], [a, 9.98, s * 11]], [c, 5, s * 8]);
        // A lamp over the doorway, on the bare wall between its arch and the blind window.
        kit.put('oilLamp', [c, 7.9, s * (face + 0.1)], { ry: look('x', -s), s: 1.15 });
        // Blind window above each guardroom.
        kit.chamferSlab('shish', 'x', [c - 2.08, c + 2.08], [9.98, 10.2], t(5.04, 5.3), 0.04);
        kit.slab('kachal', 'x', [c - 1.5, c + 1.5], [10.2, 13.2], [inner, inner - s * 0.12]);
        for (const [u0, u1, v0, v1] of [[c - 1.9, c + 1.9, 9.8, 10.2], [c - 1.9, c + 1.9, 13.2, 13.6], [c - 1.9, c - 1.5, 10.2, 13.2], [c + 1.5, c + 1.9, 10.2, 13.2]] as const) {
          kit.slab('shish', 'x', [u0, u1], [v0, v1], [inner, inner - s * 0.26]);
        }
      }
      // Palms on the piers (timorim).
      // Pilaster, socle and cap reach into the pier to depths of their own, and the pilaster ends within the cap.
      for (const x of palmXs) {
        kit.pilaster('shish', 'x', x, 3, [0, 14.26], inner, -s, 0.18, metal);
        // Project just past the continuous plinth, retaining the ten-amah clear aisle.
        kit.quiet(() => {
          kit.mould('limestone', 'x', [x - 1.9, x + 1.9], inner, -s, 0, plinth(1.28, 0.49, 0.04));
          kit.mould('limestone', 'x', [x - 1.94, x + 1.94], inner, -s, 13.56, cornice(0.74, 0.46, 0.04));
        });
        // In the north the rail of the hooks crosses these pilasters, and the palms end below it.
        kit.put('palm', [x, 1.3, s * (face - 0.12)], { ry: look('x', -s), s: [...palmFit(1.44, gate.inner && gate.side === 'north' ? 5.3 : 12), 1] });
      }
      // One more lamp between the two palms of the long Ulam pier (outer end on inner gates, inner end on outer gates).
      kit.put('oilLamp', [ulamLampX, 7.9, inner], { ry: look('x', -s) });
      // Impost, upper wall and the cornice under the ceiling.
      kit.mould('shish', 'x', moulded, inner, -s, 14.3, cornice(0.9, 0.42));
      kit.mould(metal, 'x', moulded, inner, -s, 19.2, cornice(0.8, 0.4));
      if (gate.inner && gate.side === 'north') {
        // Stone rail that carries the hooks (Yechezkel 40:43).
        kit.about('north_inner_gate_porch', () => kit.mould('shish', 'x', [moulded[0], -0.92], inner, -s, 6.72, cornice(0.56, 0.56, 0.03)));
      }
      kit.about(gate.material === 'bronze' ? 'east_gate_bronze_doors' : home, () => {
        // The leaves close the whole doorway of ten by twenty amos (Middos 2:3).
        doorLeaf(kit, 'x', doorRange, [0.02, 19.96], s * 5.42, -s, 0.36, {
          rows: 7, pull: 4.25, frame: metal, panel: metal, boss: metal === 'bronze' ? 'boss' : 'bossGold', ring: metal === 'bronze' ? 'ring' : 'ringGold', free: gate.inner ? 1 : 0,
          // The leaves of the inner gates, and the bronze ones of both eastern gates, are cast in relief.
          sculpted: gate.inner || metal === 'bronze',
        });
      });

      // Long outer side: base, pilasters and string course.
      kit.mould('shish', 'x', clear, s * W, s, 0, plinth(1.5, 0.4));
      // Above the outer wall, but below the top of the inner one.
      kit.mould('shish', 'x', gate.inner ? clear : [-50 + END, -END], s * W, s, 10.6, fillet(0.6, 0.28));
      for (const x of outerPilasters) kit.pilaster('shish', 'x', x, 2.4, [1.2, 20.4], s * W, s, 0.36);
      for (const x of outerArches) {
        kit.archivolt('shish', 'x', x, 16.4, 1.5, 0.4, s > 0 ? [W - 0.05, W + 0.2] : [-W - 0.2, -W + 0.05]);
        kit.slab('kachal', 'x', [x - 1.5, x + 1.5], [12.6, 16.4], [s * W, s * (W + 0.07)]);
        kit.plate('kachal', 'x', arc(x, 16.4, 1.5, 0, Math.PI), s > 0 ? [W, W + 0.07] : [-W - 0.07, -W]);
      }
    }

    // Ceiling: a flat beam over each dividing pier, on a strip that rises from the impost to the cornice.
    for (const [x0, x1] of ceilingBeams) {
      for (const s of signs) kit.slab('shish', 'x', [x0, x1], [15.16, 19.24], side(s, 5.16, face + 0.02));
      kit.box('limestone', x0, x1, 20.02, 20.4, -face, face);
      kit.box('shish', x0 - 0.12, x1 + 0.12, 20.08, 20.42, -face, face);
    }
    kit.coffers('limestone', metal, [-50, 0, -face, face], 20.35, 20.98, 18, 4, 0.64);

    // The two fronts.
    for (const [x, out] of [[0, 1], [-50, -1]] as const) {
      const t: P2 = out > 0 ? [x - 0.05, x + 0.4] : [x - 0.4, x + 0.05];
      const beam = (from: number, to: number): P2 => (out > 0 ? [x + from, x + to] : [x - to, x - from]);
      flatLintel(kit, metal, x, out, 20);
      kit.slab('shish', 'z', [-face, face], [20.02, 20.4], beam(-1.3, 0));
      for (const s of signs) {
        // Jamb of the doorway and its reveal, then a giant pilaster pair with a blind niche between them.
        kit.chamferSlab('shish', 'z', side(s, 5, 6.05), [0, 20], t, 0.08);
        kit.slab('shish', 'z', side(s, 5.03, face + 0.02), [-0.02, 20.04], beam(-0.9, -0.02));
        // Both feet are let a little way into the floor.
        kit.pilaster('shish', 'z', s * 11.2, 2, [-0.02, 20.4], x, out, 0.55, metal);
        kit.pilaster('shish', 'z', s * 7.2, 1.7, [-0.02, 20.4], x, out, 0.55, metal);
        kit.slab('kachal', 'z', side(s, 8.35, 9.95), [2.4, 8.6], [x, x + out * 0.08]);
        kit.archivolt('shish', 'z', s * 9.15, 8.6, 0.8, 0.28, t);
        kit.plate('kachal', 'z', arc(s * 9.15, 8.6, 0.8, 0, Math.PI), out > 0 ? [x, x + 0.08] : [x - 0.08, x]);
        kit.fix('gold', rosetteGeometry(), [x + out * 0.02, 12.4, s * 9.15], { ry: look('z', out), s: 0.95 });
        const [sx, sy] = palmFit(0.78, 6.2);
        const nichePalm = (): void => kit.put('palm', [x + out * 0.08, 5.5 - (sy * PALM.height) / 2, s * 9.15], { ry: look('z', out), s: [sx, sy, 0.8] });
        // The pillars of `GATE_EILIM` stand across the niches at the end of the Ulam.
        if (gate.inner === out > 0) kit.variant(ULAM_NICHE_PALMS, nichePalm);
        else nichePalm();
      }
    }

    // Entablature, cornice dentils, roof and ma'akeh (merged into existing shish/limestone batches).
    kit.chamferBox('limestone', -50, 0, 21, 22.2, -W, W, 0.12);
    kit.ring('shish', [-50, 0, -W, W], 20.48, cornice(1.7, 0.7));
    for (const [x, out] of [[0, 1], [-50, -1]] as const) {
      for (let z = -W + 0.6; z <= W - 0.6; z += 1.35) {
        if (Math.abs(z) < 7.5) continue; // behind the lintel
        kit.slab('shish', 'z', [z - 0.34, z + 0.34], [20.92, 21.38], [x, x + out * 0.42]);
      }
    }
    for (const s of signs) {
      for (let x = -49.1; x <= -0.9; x += 1.55) {
        kit.slab('shish', 'x', [x - 0.36, x + 0.36], [20.92, 21.38], [s * W, s * (W + 0.42)]);
      }
    }
    kit.ring(metal, [-50, 0, -W, W], 22.2, [[-0.1, 0], [0.12, 0.02], [0.12, 0.2], [-0.1, 0.22]]);
    kit.box('pave', -49.5, -0.5, 22.2, 22.5, -W + 0.5, W - 0.5);
    kit.parapet('limestone', [-50, 0, -W, W], 22.2, 2.8);

    // Steps with cheek walls. Wrap the inner-east exterior 8-step flight so Ezras Nashim's 15 semicircular steps replace it cleanly.
    const n = gate.steps.length;
    const widths: P2[] = slot ? [[-5, slot[0]], [slot[1], 5]] : [[-5, 5]];
    const drawSteps = (): void => {
      for (const i of range(n)) step(kit, 'shish', n - i - 1, n - i, -drop, (i + 1 - n) / 2, widths);
      if (slot) {
        kit.prism('shish', [[0, -drop], [0, -0.55], [n, -drop - 0.1], [n, -drop - 0.4]], slot[0], slot[1], (a, b, t) => [a, b, t]);
      }
      for (const s of signs) {
        // The cheek is notched around the foot of the jamb, which stands in the same plane.
        const slope: P2[] = [[0.8, 0.7], [n - 0.4, -drop + 1.2], [n + 0.9, -drop + 1.2], [n + 0.9, -drop - 0.3]];
        kit.prism('limestone', [[0, -drop - 0.3], [0, 0.08], [0.32, 0.08], [0.32, 0.7], ...slope], ...side(s, 5, 6.05), (a, b, z) => [a, b, z]);
        kit.prism('limestone', [[0, -drop - 0.3], [0, 0.7], ...slope], ...side(s, 6.05, 6.5), (a, b, z) => [a, b, z]);
        const c = side(s, 4.95, 6.65);
        kit.prism('shish', [[0.02, 0.7], [0.02, 1], [0.9, 1], [n - 0.4, -drop + 1.5], [n + 1.05, -drop + 1.5], [n + 1.05, -drop + 1.2], [n - 0.4, -drop + 1.2], [0.8, 0.7]], c[0], c[1], (a, b, z) => [a, b, z]);
        kit.fix('gold', bossGeometry().rotateX(-Math.PI / 2), [n + 0.25, -drop + 1.5, s * 5.8], { s: [0.55, 0.9, 0.55] });
      }
    };
    if (gate.inner && gate.side === 'east') kit.variant('inner_east_straight_steps', drawSteps);
    else drawSteps();
  });
}

/** Chamber beside the inner north gate where the olah is rinsed (Yechezkel 40:38), opening west (-X) toward the gate Eilim. */
function buildWashRoom(kit: Kit): void {
  const { x, y, z } = NORTH_GATE_SERVICE.washRoom;
  kit.within([x[0], y[0], (z[0] + z[1]) / 2], -Math.PI / 2, () => portico(kit, z[1] - z[0], x[1] - x[0], y[1] - y[0], 4, 3));
}

// ---------------------------------------------------------------------------
// Outer court
// ---------------------------------------------------------------------------

function buildOuterCourt(kit: Kit): void {
  // `buildCourtPaving` lays the open court. This is the paving under the Ritzpah, cut around the gatehouses.
  for (const s of signs) {
    kit.floor('pave', 200, 244, ...side(s, 12.5, 244), 0);
    kit.floor('pave', -244, -12.5, ...side(s, 200, 244), 0);
    kit.floor('pave', 12.5, 200, ...side(s, 200, 244), 0);
  }
  // Ritzpah: the raised pavement that carries the thirty chambers (Yechezkel 40:17–18).
  for (const b of RITZPAH) kit.bounds('pave', b);
  for (const s of signs) {
    kit.box('shish', 199.1, 200, -0.02, 0.12, ...side(s, 12.5, 199.1));
    kit.box('shish', -214, -12.5, -0.02, 0.12, ...side(s, 199.1, 200));
    kit.box('shish', 12.5, 200, -0.02, 0.12, ...side(s, 199.1, 200));
  }

  kit.about('outer_lishkos', () => {
    for (const b of OUTER_CHAMBERS) {
      const height = b.y[1] - b.y[0];
      if (b.x[0] === 218) {
        kit.wing('east', () => kit.within([b.x[0], b.y[0], (b.z[0] + b.z[1]) / 2], -Math.PI / 2, () => portico(kit, b.z[1] - b.z[0], b.x[1] - b.x[0], height, 6, 5)));
      } else {
        const north = b.z[1] < 0;
        kit.wing(north ? 'north' : 'south', () => kit.within([(b.x[0] + b.x[1]) / 2, b.y[0], north ? b.z[1] : b.z[0]], north ? 0 : Math.PI,
          () => portico(kit, b.x[1] - b.x[0], b.z[1] - b.z[0], height, 6, 5)));
      }
    }
  });
  kit.about('corner_kitchens', () => CORNER_KITCHENS.forEach((b, i) => buildKitchen(kit, b, i)));
}

/** The open court inside the Ritzpah, in amos. */
const OPEN_COURT: Rect = [-244, 200, -200, 200];
/** Rows of the border round each building, in metres from its foot. The last row is a band of darker stone. */
const COURT_BORDER = [0, 1.1, 3, 4.4] as const;
/** Half the width of the paved ways from the outer gates to the inner gates, in metres. */
const COURT_WAY = 6.3;

const metres = (x: P2, z: P2): Rect => [x[0] * AMAH, x[1] * AMAH, z[0] * AMAH, z[1] * AMAH];
/** The buildings that stand in the outer court, as rectangles in metres. */
const courtFeet = (): Rect[] => [
  metres([-244, -170], [-50, 50]), // Binyan Achorai
  metres([-150, -66], [-30, 30]), // Sanctuary body & Munach (leaving the 20-amah N/S Gizrah open at y = 0)
  metres([-66, -50], [-50, 50]), // Ulam & Beis HaChalifos front
  metres([-50, 54], [-54, 54]), // the inner court
  ...GATES.filter((g) => g.inner).map(({ bounds: { x, z } }) => metres(x, z)),
  ...LISHKOS_HAKODESH.flatMap(({ walk, stories, kitchen, side: at }) => {
    const s = at === 'north' ? -1 : 1;
    return [metres(walk.x, side(s, 50, 80)), metres(stories[0]![1]!.x, stories[0]![1]!.z), metres(kitchen.x, kitchen.z)];
  }),
  metres(NORTH_GATE_SERVICE.washRoom.x, NORTH_GATE_SERVICE.washRoom.z),
];
/** Their borders, out to the far edge of the last row. */
const courtBorders = (feet: readonly Rect[]): Rect[] =>
  feet.map(([x0, x1, z0, z1]) => [x0 - COURT_BORDER[3], x1 + COURT_BORDER[3], z0 - COURT_BORDER[3], z1 + COURT_BORDER[3]]);

/**
 * The paving of the outer court, laid as a court and not as one sheet: a border round the foot of each building,
 * ways from the outer gates to the inner gates, and framed bays between them. Each corner carries the shade of the
 * walls near it. No two pieces overlap, and all of them are flush at the level of the court.
 */
export function layCourtPaving(): ShadedFaces {
  const out = new ShadedFaces();
  const [W, E, N, S] = metres([OPEN_COURT[0], OPEN_COURT[1]], [OPEN_COURT[2], OPEN_COURT[3]]);
  const feet = courtFeet();
  const grown = courtBorders(feet);
  // Walls that stand over the edges of the court, and low kerbs and steps.
  const tall: Rect[] = [...feet, metres([-250, -244], [-250, 250]), ...GATES.filter((g) => !g.inner).map(({ bounds: { x, z } }) => metres(x, z))];
  const low: Rect[] = [
    metres([200, 244], [-200, 200]), metres([-214, 214], [-244, -200]), metres([-214, 214], [200, 244]),
    ...GATES.filter((g) => g.inner).map(({ side: at, steps }) => {
      const n = steps.length + 1;
      return at === 'east' ? metres([100, 100 + n], [-6.5, 6.5]) : metres([-6.5, 6.5], side(at === 'north' ? -1 : 1, 100, 100 + n));
    }),
  ];
  const away = (x: number, z: number, [x0, x1, z0, z1]: Rect): number => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  const shade = (x: number, z: number): number => Math.min(
    ...tall.map((r) => lerp(0.6, 1, smooth(away(x, z, r), 0, 3.4))),
    ...low.map((r) => lerp(0.8, 1, smooth(away(x, z, r), 0, 1.1))),
  );
  const inside = (poly: P2[], [x0, x1, z0, z1]: Rect): P2[] =>
    ([[[x0, z0], [1, 0]], [[x1, z1], [-1, 0]], [[x0, z0], [0, 1]], [[x1, z1], [0, -1]]] as const)
      .reduce<P2[]>((rest, [at, n]) => (rest.length > 2 ? clipHalf(rest, at, n) : rest), poly);
  const without = (poly: P2[], holes: readonly Rect[]): P2[][] =>
    holes.reduce<P2[][]>((parts, hole) => parts.flatMap((part) => subtractConvex(part, rectPoly(...hole))), poly.length > 2 ? [poly] : []);

  // 1. Borders: one inside the edge of the court, and one round each foot. A border gives way to the one before it.
  const border = ([x0, x1, z0, z1]: Rect, out1: 1 | -1, keep: (poly: P2[]) => P2[][]): void => {
    for (const [axis, face, a, b, sign] of [['x', z0, x0, x1, -1], ['x', z1, x0, x1, 1], ['z', x0, z0, z1, -1], ['z', x1, z0, z1, 1]] as const) {
      const n = Math.max(1, Math.round((b - a) / 9));
      const at = (t: number, d: number): P2 => {
        const u = lerp(a - out1 * d, b + out1 * d, t), v = face + sign * out1 * d;
        return axis === 'x' ? [u, v] : [v, u];
      };
      for (let r = 0; r + 1 < COURT_BORDER.length; r++) {
        const [d0, d1] = [COURT_BORDER[r]!, COURT_BORDER[r + 1]!];
        for (const i of range(n)) {
          for (const part of keep([at(i / n, d0), at((i + 1) / n, d0), at((i + 1) / n, d1), at(i / n, d1)])) {
            layPaving(out, part, 0, {
              tone: r === COURT_BORDER.length - 2 ? PAVE_BAND : PAVE_WALK,
              uv: (x, z) => [(axis === 'x' ? x : z) / FLAG_TILE, (Math.abs((axis === 'x' ? z : x) - face) - COURT_BORDER[3]) / FLAG_TILE],
            }, shade);
          }
        }
      }
    }
  };
  feet.forEach((foot, i) => {
    border(foot, 1, (poly) => without(inside(poly, [W, E, N, S]), [...grown.slice(0, i), ...feet.slice(i + 1)]));
    // Plain floor under the building, for the readings that move it.
    for (const part of without(inside(rectPoly(...foot).slice(), [W, E, N, S]), feet.slice(0, i))) layPaving(out, part, 0, { tone: PAVE_WALK }, () => 0.8);
  });
  border([W, E, N, S], -1, (poly) => without(poly, grown));

  // 2. Ways and framed bays. The bands of the ways are lines of the grid of bays.
  const half = 0.7, mid = COURT_WAY - half;
  const open: Rect = [W + COURT_BORDER[3], E - COURT_BORDER[3], N + COURT_BORDER[3], S - COURT_BORDER[3]];
  const lines = (from: number, to: number): number[] => {
    const arm = (end: number): number[] => {
      const n = Math.round((Math.abs(end) + half - mid) / 21.6);
      return range(n + 1).map((i) => Math.sign(end) * lerp(mid, Math.abs(end) + half, i / n));
    };
    return [...arm(from).reverse(), ...arm(to)];
  };
  const xs = lines(open[0], open[1]), zs = lines(open[2], open[3]);
  const lay = (x0: number, x1: number, z0: number, z1: number, how: Parameters<typeof layPaving>[3]): void => {
    for (const part of without(inside(rectPoly(x0, x1, z0, z1), open), grown)) layPaving(out, part, 0, how, shade);
  };
  xs.forEach((x, i) => {
    zs.forEach((z, j) => {
      const x1 = xs[i + 1], z1 = zs[j + 1];
      lay(x - half, x + half, z - half, z + half, { tone: [0.8, 0.785, 0.75], dv: (z + half) / FLAG_TILE });
      if (x1 !== undefined) lay(x + half, x1 - half, z - half, z + half, { tone: PAVE_BAND, dv: (z + half) / FLAG_TILE });
      if (z1 !== undefined) lay(x - half, x + half, z + half, z1 - half, { turn: true, tone: PAVE_BAND, dv: -(x - half) / FLAG_TILE });
      if (x1 === undefined || z1 === undefined) return;
      const wayEast = z < 0 && z1 > 0, waySouth = x < 0 && x1 > 0;
      if (wayEast || waySouth) {
        lay(x + half, x1 - half, z + half, z1 - half, { turn: waySouth, tone: PAVE_WAY, dv: (waySouth ? -(x + half) : z + half) / FLAG_TILE });
        return;
      }
      const odd = (i + j) & 1;
      const tone = PAVE_BAY[odd]!;
      const k = 0.965 + latticeHash(i * 5 + 3, j * 7 + 41) * 0.07;
      lay(x + half, x1 - half, z + half, z1 - half, {
        turn: odd === 1, tone: [tone[0] * k, tone[1] * k, tone[2] * k], du: latticeHash(i + 60, j),
        dv: (odd ? -(x + half) : z + half) / FLAG_TILE,
      });
    });
  });
  return out;
}

/** The stream with its two kerbs, across the eastern way, in amos from the axis. */
const COURT_WATER_ROW: P2 = [1.85, 4.15];
/** How far the bands of marble stand over the paving, how far their edges are bevelled, and how deep these go into it, in metres. */
const BAND = { top: 0.015, bevel: 0.012, sunk: 0.004, half: 0.45 } as const;
/** Tones of the slabs in the bands: the honey and rose of the darker limestone beds round Yerushalayim, over a veined stone. */
const BAND_TONES: readonly P3[] = [[0.8, 0.64, 0.48], [0.75, 0.58, 0.43], [0.86, 0.71, 0.54], [0.72, 0.54, 0.4]];

/**
 * Bands of warm-veined marble on the darker rows of the court's paving, which stay visible as a fillet on both sides. They
 * frame the three ways from the outer gates to the inner gates, cross them at even steps, and run round the court before
 * the Ritzpah and its chambers. Yechezkel 40:17–18 gives the ritzpah and not its pattern; the coloured courses of
 * Sukkah 51b are the precedent for stone of a second tone. The slabs are a finger thick, too low to trip over.
 */
export function layCourtBands(): ShadedFaces {
  const out = new ShadedFaces();
  const { top, bevel, sunk, half } = BAND;
  const [W, E, N, S] = metres([OPEN_COURT[0], OPEN_COURT[1]], [OPEN_COURT[2], OPEN_COURT[3]]);
  const holes = courtBorders(courtFeet());
  let count = 0;
  const slab = ([x0, x1, z0, z1]: Rect, along: Axis): void => {
    const n = count++;
    const tone = BAND_TONES[Math.floor(latticeHash(n, 17) * BAND_TONES.length) % BAND_TONES.length]!;
    const [du, dv] = [latticeHash(n, 5), latticeHash(n, 11)];
    // The veins run along the band.
    const uvAt = (x: number, z: number): P2 => (along === 'x' ? [x / 3 + du, z / 3 + dv] : [z / 3 + du, -x / 3 + dv]);
    const rim: P3[] = [[x0, -sunk, z0], [x1, -sunk, z0], [x1, -sunk, z1], [x0, -sunk, z1]];
    const run = bevel * (1 + sunk / top);
    const face: P3[] = [[x0 + run, top, z0 + run], [x1 - run, top, z0 + run], [x1 - run, top, z1 - run], [x0 + run, top, z1 - run]];
    const add = (points: P3[], toward: P3, shade: number): void =>
      out.face(points, points.map(([x, , z]) => uvAt(x, z)), points.map(() => [tone[0] * shade, tone[1] * shade, tone[2] * shade]), toward);
    add(face, [0, 1, 0], 1);
    ([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as const).forEach((toward, i) => {
      const j = (i + 1) % 4;
      add([rim[i]!, rim[j]!, face[j]!, face[i]!], [toward[0], 1, toward[2]], 0.86);
    });
  };
  /** A band along an axis, cut where a building or its border stands, and laid in slabs of about 2.4 m. */
  const band = (along: Axis, from: number, to: number, middle: number, wide: number, step = 2.4): void => {
    let runs: P2[] = [[from, to]];
    for (const [x0, x1, z0, z1] of holes) {
      const [a0, a1, c0, c1] = along === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
      if (c1 <= middle - wide || c0 >= middle + wide) continue;
      runs = runs.flatMap(([a, b]): P2[] => [[a, Math.min(b, a0 - 0.25)], [Math.max(a, a1 + 0.25), b]]).filter(([a, b]) => b - a > 0.6);
    }
    for (const [a, b] of runs) {
      const n = Math.max(1, Math.round((b - a) / step));
      for (const i of range(n)) {
        const [p, q] = [lerp(a, b, i / n), lerp(a, b, (i + 1) / n)];
        slab(along === 'x' ? [p, q, middle - wide, middle + wide] : [middle - wide, middle + wide, p, q], along);
      }
    }
  };

  const way = COURT_WAY - 0.7; // the middle of the dark row on each side of a way
  const edge = (COURT_BORDER[2] + COURT_BORDER[3]) / 2; // the middle of the dark row round the court
  const free = way + half + 0.25;
  // 1. Round the court, open where the ways cross.
  for (const s of signs) {
    for (const [a, b] of [[W + edge + half + 0.25, -free], [free, E - edge - half - 0.25]] as const) band('x', a, b, s > 0 ? S - edge : N + edge, half);
    band('z', ...side(s, free, S - edge + half), E - edge, half);
    band('z', ...side(s, free, S - edge + half), W + edge, half);
  }
  // 2. Along the ways, from the border of the inner gate to the foot of the outer one, and across them. The stream runs in
  // the eastern way between raised kerbs, so the bands across it stop on each side.
  const foot = 0.8;
  const inner = 100 * AMAH + COURT_BORDER[3] + 0.25;
  const steps = 6;
  const across = way - half - 0.25;
  const [streamNorth, streamSouth] = [COURT_WATER_ROW[0] * AMAH, COURT_WATER_ROW[1] * AMAH];
  for (const gate of GATES) {
    if (!gate.inner) continue;
    const out1 = gate.side === 'north' ? -1 : 1;
    const along: Axis = gate.side === 'east' ? 'x' : 'z';
    const reach = 200 * AMAH - foot;
    for (const s of signs) band(along, ...side(out1, inner, reach), s * way, half);
    for (let i = 1; i < steps; i++) {
      const at = out1 * lerp(inner, reach, i / steps);
      const spans: P2[] = gate.side === 'east' ? [[-across, streamNorth - 0.3], [streamSouth + 0.3, across]] : [[-across, across]];
      for (const [a, b] of spans) band(along === 'x' ? 'z' : 'x', a, b, at, 0.3, 1.9);
    }
  }
  return out;
}

/** Open walled court with cooking benches along the walls (Yechezkel 46:21–24). */
function buildKitchen(kit: Kit, b: Bounds, index: number): void {
  const sx = Math.sign(b.x[0] + b.x[1]);
  const sz = Math.sign(b.z[0] + b.z[1]);
  const top = 9.6;
  // Local frame: the entrance wall is at x = 0 and the court reaches to x = 30.
  // z runs from 0 (towards the middle of the mount) to 40 (the outer corner).
  const X = (x: number) => (sx > 0 ? b.x[0] + x : b.x[1] - x);
  const Z = (z: number) => (sz > 0 ? b.z[0] + z : b.z[1] - z);
  const span = (f: (v: number) => number, p: number, q: number): P2 => (f(p) < f(q) ? [f(p), f(q)] : [f(q), f(p)]);

  kit.box('limestone', b.x[0], b.x[1], 0, 0.14, b.z[0], b.z[1]);
  kit.wall('limestone', 'z', b.z, [0, top], span(X, 0, 2), [{ a: span(Z, 17, 23), y: [0, 7.4], arch: true }]);
  kit.archivolt('shish', 'z', Z(20), 4.34, 3, 0.6, span(X, -0.22, 0), 'shish', 0.0945);
  for (const d of [-3.6, 3]) kit.slab('shish', 'z', span(Z, 20 + d, 20 + d + 0.6), [0, 4.34], span(X, -0.22, 0));
  kit.box('limestone', ...span(X, 28, 30), 0, top, ...b.z);
  for (const z of [[0, 2], [38, 40]] as const) kit.box('limestone', ...span(X, 2, 28), 0, top, ...span(Z, z[0], z[1]));
  const rect: Rect = [...b.x, ...b.z];
  kit.ring('shish', rect, top - 0.9, cornice(0.9, 0.35));
  kit.ring('shish', [b.x[0] + 2, b.x[1] - 2, b.z[0] + 2, b.z[1] - 2], top - 0.9, inwards(cornice(0.9, 0.35)));
  kit.parapet('limestone', rect, top, 1.5, 2);
  for (const c of bays(2, 17, 3).concat(bays(23, 38, 3))) kit.pilaster('shish', 'z', Z(c), 1.1, [0.14, top - 0.9], X(0), -sx, 0.22);

  // Benches (mevashlos): a hearth niche below each cooking place.
  const bench = (axis: Axis, a: P2, wall: number, out: number, n: number, seed: number, nicheSpan: P2 = a) => {
    const front = wall + out * 3.4;
    const centres = bays(nicheSpan[0], nicheSpan[1], n);
    kit.slab('limestone', axis, a, [0.14, 3.2], [wall, front - out * 2]);
    kit.slab('limestone', axis, a, [2.7, 3.2], [front - out * 2, front - out * 0.7]);
    kit.wall('limestone', axis, a, [0.14, 3.2], [Math.min(front, front - out * 0.7), Math.max(front, front - out * 0.7)],
      centres.map((c) => ({ a: [c - 0.85, c + 0.85], y: [0.5, 2.5], arch: true })));
    kit.slab('shish', axis, a, [3.2, 3.5], [wall, front + out * 0.18]);
    const rand = seededRandom(900 + index * 17 + seed);
    for (const c of centres) {
      const p = (u: number, y: number, t: number): P3 => (axis === 'x' ? [u, y, t] : [t, y, u]);
      const back = front - out * 1.98;
      kit.quad('dark', [p(c - 0.9, 0.5, back), p(c + 0.9, 0.5, back), p(c + 0.9, 2.6, back), p(c - 0.9, 2.6, back)], p(c, 1, front));
      if (rand() < 0.62) kit.quad('ember', [p(c - 0.6, 0.56, back + out * 0.2), p(c + 0.6, 0.56, back + out * 0.2), p(c + 0.6, 0.56, front - out * 0.9), p(c - 0.6, 0.56, front - out * 0.9)], p(c, 3, front));
      if (rand() < 0.75) kit.put('cauldron', p(c, 3.48, wall + out * 1.7), { s: 0.72 + rand() * 0.3 });
    }
  };
  bench('z', span(Z, 2, 38), X(28), -sx, 8, 1, span(Z, 5.6, 34.4));
  bench('x', span(X, 4, 24.4), Z(2), sz, 6, 2);
  bench('x', span(X, 4, 24.4), Z(38), -sz, 6, 3);
}

// ---------------------------------------------------------------------------
// Inner court
// ---------------------------------------------------------------------------

function buildInnerCourt(kit: Kit, stream: readonly Reach[]): void {
  const y = AZARAH.floor.y[1];
  // Solid body below, then the paving with the channel cut into it.
  kit.box('limestone', -50, 50, 0, y - FLOOR_CUT - 0.05, -50, 50);
  channelFloor(kit, 'pave', [ULAM.stairs[0]!.x[1], 50, -50, 50], y, stream);
  for (const s of signs) kit.floor('pave', -50, ULAM.stairs[0]!.x[1], ...side(s, 12, 50), y);

  // Walls: arcaded inside and outside.
  for (const [index, b] of INNER_WALLS.entries()) {
    kit.bounds('limestone', b);
    const axis: Axis = b.x[1] - b.x[0] > b.z[1] - b.z[0] ? 'x' : 'z';
    const run = axis === 'x' ? b.x : b.z;
    const t = axis === 'x' ? b.z : b.x;
    for (const out of signs) {
      const face = out > 0 ? t[1] : t[0];
      const exterior = Math.abs(face) === 54;
      const y0 = exterior ? 0 : y;
      const n = Math.round((run[1] - run[0]) / 7.6);
      const trim: P2 = [run[0] + END, run[1] - END];
      kit.mould('shish', axis, trim, face, out, y0 - END, plinth(1.5 + END, 0.4));
      kit.mould('shish', axis, trim, face, out, 14.6 - END, cornice(1.4, 0.75));
      for (let i = 0; i <= n; i++) {
        const c = THREE.MathUtils.clamp(lerp(run[0], run[1], i / n), run[0] + 1, run[1] - 1);
        kit.pilaster('shish', axis, c, 1.5, [y0 + 1.2, 14.6], face, out, 0.36);
      }
      for (const c of bays(run[0], run[1], n)) {
        const spring = exterior ? 9.6 : 10.4;
        const band: P2 = out > 0 ? [face - 0.05, face + 0.2] : [face - 0.2, face + 0.05];
        kit.archivolt('shish', axis, c, spring, 2, 0.42, band);
        kit.slab('kachal', axis, [c - 2, c + 2], [y0 + 1.5, spring], [face, face + out * 0.06]);
        kit.plate('kachal', axis, arc(c, spring, 2, 0, Math.PI), out > 0 ? [face, face + 0.06] : [face - 0.06, face]);
        // No room for a whole palm where an inner face meets the corner. A chamber of the Kohanim stands against the wall and covers what is behind it.
        const covered = axis === 'x' && KOHANIM_CHAMBERS.some(({ x, z }) => z.includes(face) && c > x[0] - 2 && c < x[1] + 2);
        if (!exterior && (Math.abs(c) > 48 || covered)) continue;
        // One batch for each wall. A single batch would span the whole court, with the visitor always inside its box.
        kit.wing(`wall ${index}`, () => kit.put('palm', axis === 'x' ? [c, y0 + 1.6, face + out * 0.05] : [face + out * 0.05, y0 + 1.6, c],
          { ry: look(axis, out), s: [...palmFit(1.96, exterior ? 9.5 : 6.6), 1] }));
      }
    }
  }
  // A ma'akeh on each side of the walk along the top of the walls. It turns the two eastern corners unbroken.
  for (const s of signs) {
    for (const e of signs) {
      const line = 52 + e * 1.55;
      kit.maakeh('limestone', [[12.5, s * line], [line, s * line], [line, s * 12.5]], 16, 2.1);
      kit.maakeh('limestone', [[-50, s * line], [-12.5, s * line]], 16, 2.1);
    }
  }

  kit.about('kohanim_chambers', () => {
    // The two chambers of the Kohanim (Yechezkel 40:44–46): northern faces south (+Z), southern/east-gate faces north (-Z).
    const [northern, southern] = KOHANIM_CHAMBERS as [Bounds, Bounds];
    kit.within([(northern.x[0] + northern.x[1]) / 2, y, northern.z[1]], 0,
      () => portico(kit, northern.x[1] - northern.x[0], northern.z[1] - northern.z[0], northern.y[1] - y, 7, 2.6, true));
    kit.within([(southern.x[0] + southern.x[1]) / 2, y, southern.z[0]], Math.PI,
      () => portico(kit, southern.x[1] - southern.x[0], southern.z[1] - southern.z[0], southern.y[1] - y, 4, 2.6, true));
  });

  kit.about('duchan', () => {
    // Duchan: two platforms with three steps on the east. The top stays bare for the Levi'im.
    for (const { x, y: h, z } of DUCHAN.wings) {
      kit.box('shish', x[0] + 0.1, x[1], h[0], h[1] - 0.2, z[0] + 0.1, z[1] - 0.1);
      kit.box('marmora', x[0], x[1], h[1] - 0.2, h[1], z[0], z[1]);
      for (const c of bays(z[0], z[1], 5)) kit.box('kachal', x[0] + 0.04, x[0] + 0.12, h[0] + 0.35, h[1] - 0.4, c - 1.05, c + 1.05);
    }
    kit.variant('duchan_east_steps', () => {
      for (const { x, y: h, z } of DUCHAN.steps) step(kit, 'shish', x[0], x[1], h[0], h[1], [[z[0], z[1]]]);
    });
  });

  // Kipin al Gabei Kipin — staggered double-tier arches over hollow voids beneath the Azarah floor (Parah 3:3, 3:6, Rambam Beis HaBechirah 5:1, clear of the altar per Zevachim 61b–62a).
  // Kept strictly below the y = 4.0 court slab (y ∈ [-10.0, 2.8]) so zero z-fighting or above-ground occlusion occurs.
  kit.about('kipin_undercroft', () => {
    const [kx0, kx1, kz0, kz1] = [-46, -10, 26, 38];
    const buildStaggeredTier = (y0: number, springY: number, y1: number, centers: readonly number[], halfSpan: number): void => {
      // Base deck of tier
      kit.box('limestone', kx0, kx1, y0 - 0.45, y0, kz0, kz1);
      // Hollow barrel-arch spandrels along the front (south) and back (north) faces
      const faceZ: readonly P2[] = [[kz0, kz0 + 1.4], [kz1 - 1.4, kz1]];
      for (const zBand of faceZ) {
        for (let i = 0; i <= centers.length; i++) {
          const px0 = i === 0 ? kx0 : centers[i - 1]! + halfSpan;
          const px1 = i === centers.length ? kx1 : centers[i]! - halfSpan;
          if (px1 > px0 + 0.05) kit.box('limestone', px0, px1, y0, springY, zBand[0], zBand[1]);
        }
        for (const c of centers) {
          kit.archivolt('shish', 'x', c, springY, halfSpan, 0.55, zBand);
        }
      }
      // Solid interior cross-piers between bays and vault cap between tiers
      for (let i = 1; i < centers.length; i++) {
        const px0 = centers[i - 1]! + halfSpan;
        const px1 = centers[i]! - halfSpan;
        if (px1 > px0 + 0.05) kit.box('limestone', px0, px1, y0, springY, kz0 + 1.4, kz1 - 1.4);
      }
      kit.box('limestone', kx0, kx1, y1 - 0.6, y1, kz0, kz1);
    };
    // Lower tier: 4 arches; Upper tier: 3 staggered arches shifted half a bay so upper piers rest over lower arch crowns.
    buildStaggeredTier(-10.0, -7.6, -3.8, [-41.5, -32.5, -23.5, -14.5], 2.8);
    buildStaggeredTier(-3.8, -1.2, 2.8, [-37.0, -28.0, -19.0], 2.8);
  });
}

// ---------------------------------------------------------------------------
// Lishkos HaKodesh, Gizrah and the western building
// ---------------------------------------------------------------------------

function buildLishkos(kit: Kit, { side: name, walk, stories, kitchen }: (typeof LISHKOS_HAKODESH)[number]): void {
  const s = name === 'north' ? -1 : 1;
  const toWalk = s > 0 ? ('south' as const) : ('north' as const);
  const away = s > 0 ? ('north' as const) : ('south' as const);
  kit.bounds('pave', walk);
  // The blue borders lie just within the edges of the walk.
  for (const [z0, z1] of [[70.05, 70.7], [79.3, 79.95]] as const) kit.box('kachal', -149.95, -50.05, 0, 0.16, ...side(s, z0, z1));

  stories.forEach((story, level) => {
    story.forEach((b, row) => {
      const rect: Rect = [...b.x, ...b.z];
      const [y0, y1] = b.y;
      const long = row === 0 ? 12 : 6;
      // Row 0 stands by the House and looks out to the walk; row 1 looks back at it and out to the court.
      const inwardFace = row === 0 ? toWalk : away;
      const outwardFace = row === 0 ? away : toWalk;
      const winSpec = { w: 2, h: 3.4, sill: 2.4, arch: level === 2 };
      const doorSpec = level === 0 ? { on: inwardFace, bay: row === 0 ? 5 : 2, w: 3, h: 5.6 } : undefined;
      const mat = level === 1 ? 'wave' : 'limestone';
      if (row === 0) {
        // House-facing wall (|z| = 50): place all 12 windows along the 84-amah open Gizrah (x ∈ [-150, -66])
        // and solid stone where the block abuts the 100-amah-wide Ulam wing (x ∈ [-66, -50]).
        block(kit, rect, y0, y1, {
          sides: { [inwardFace]: long, east: 3, west: 3 },
          open: [outwardFace],
          window: winSpec,
          door: doorSpec,
          mat,
          base: false,
        });
        const houseFace = s > 0 ? rect[2] : rect[3];
        const houseOut = -s;
        const houseBack = houseFace - houseOut;
        facade(kit, 'x', [-150, -66], [y0, y1], houseFace, houseOut, { n: long, window: winSpec, mat });
        kit.slab(mat, 'x', [-66, -50], [y0, y1], [Math.min(houseBack, houseFace), Math.max(houseBack, houseFace)]);
        if (level === 0) {
          const walkFace = s > 0 ? rect[3] : rect[2];
          const c = bays(rect[0], rect[1], long)[5]!;
          kit.mould('shish', 'x', [rect[0] + END, c - 2], walkFace, s, y0, plinth(1.4, 0.35));
          kit.mould('shish', 'x', [c + 2, rect[1] - END], walkFace, s, y0, plinth(1.4, 0.35));
          kit.mould('shish', 'z', [rect[2] + END, rect[3] - END], rect[0], -1, y0, plinth(1.4, 0.35));
          kit.mould('shish', 'z', [rect[2] + END, rect[3] - END], rect[1], 1, y0, plinth(1.4, 0.35));
          // Stop short of the Ulam wing plinth's x = -66 base moulding (x ∈ [-66.4, -66]).
          kit.mould('shish', 'x', [rect[0] + END, -66.45], houseFace, houseOut, y0, plinth(1.4, 0.35));
        }
      } else {
        block(kit, rect, y0, y1, {
          sides: { [inwardFace]: long, [outwardFace]: long, east: 3, west: 3 },
          window: winSpec,
          door: doorSpec,
          mat,
          base: level === 0,
        });
      }
      // Its top lies a little below the walls and terraces that meet the block at this height.
      kit.ring('shish', rect, y1 - 1.13, cornice(1.1, 0.5));
      const out = row === 0 ? s : -s;
      const face = row === 0 ? (s > 0 ? b.z[1] : b.z[0]) : (s > 0 ? b.z[0] : b.z[1]);
      // "Three storeys, and no pillars like the pillars of the courtyards" (42:6): the upper
      // storeys step back instead, and their galleries stay bare. The ground floor has flat bands only.
      for (let i = 0; level === 0 && i <= long; i++) {
        const x = THREE.MathUtils.clamp(lerp(b.x[0], b.x[1], i / long), b.x[0] + 0.8, b.x[1] - 0.8);
        kit.pilaster('shish', 'x', x, 1.3, [y0 + 1.1, y1 - 1.1], face, out, 0.35);
      }
      if (level < 2) {
        // Open gallery (atik) on the set-back of the next storey.
        // It is let into the top of the wall below, just within the faces of that wall.
        const ledge: P2 = [face - out * 2.1, face - out * END];
        kit.slab('shish', 'x', [b.x[0] + END, b.x[1] - END], [y1 - 0.05, y1 + 0.02], ledge);
        kit.balustrade('shish', 'x', [b.x[0] + 0.1, b.x[1] - 0.1], face - out * 0.5, y1 + 0.02, 2.2, 8.3);
      } else {
        kit.box('pave', b.x[0] + 0.6, b.x[1] - 0.6, y1 - 0.1, y1 + 0.1, b.z[0] + 0.6, b.z[1] - 0.6);
        // Set back a little, so that its coping stays clear of the side of the Ulam, which stands in the plane of this wall.
        kit.parapet('limestone', [rect[0] + 0.15, rect[1] - 0.15, rect[2] + 0.15, rect[3] - 0.15], y1, 2);
      }
    });
  });

  buildPriestlyKitchen(kit, s, kitchen);
}

function buildPriestlyKitchen(kit: Kit, s: number, kitchen: Bounds): void {
  const toWalk = s > 0 ? ('south' as const) : ('north' as const);
  const away = s > 0 ? ('north' as const) : ('south' as const);
  kit.about('priestly_kitchens', () => {
    // Cooking house of the Kohanim on the western side (46:19–20).
    const rect: Rect = [...kitchen.x, ...kitchen.z];
    block(kit, rect, 0, 12.3, {
      sides: { [toWalk]: 6, [away]: 6, east: 4, west: 4 },
      window: { w: 2.2, h: 3.6, sill: 4.4, arch: true },
      door: { on: toWalk, bay: 2, w: 3.6, h: 6.8 },
      pilaster: 1.4,
      // The ma'akeh ends at 14, the height of the kitchen in the plan.
      roof: { cornice: 1.2, out: 0.6, parapet: 1.7 },
    });
    for (const x of [-182, -170, -158]) {
      const z = side(s, 68, 72);
      kit.box('limestone', x - 1.6, x + 1.6, 12.2, 17.4, ...z);
      kit.ring('shish', [x - 1.6, x + 1.6, ...z], 16.5, cornice(0.9, 0.4, 0));
      kit.box('dark', x - 1, x + 1, 17.4, 17.43, z[0] + 0.7, z[1] - 0.7);
    }
  });
}

/** The names of the two areas that `buildLishkosRamchal` takes the place of. */
export const LISHKOS_AREAS = LISHKOS_HAKODESH.map(({ side: name }) => `Lishkos HaKodesh, ${name}`);

/** Ramchal, Mishkanei Elyon 1:8–10: a block on pillars on each side of the House, and the cooking place in the north only. */
export function buildLishkosRamchal(kit: Kit): void {
  /** Warm cedar-shuttered backing + bronze/cedar lattice mullions inside every window reveal (no pitch-black voids). */
  const dressWindow = (axis: Axis, c: number, y0: number, y1: number, face: number, out: number, w = 2): void => {
    const l = c - w / 2 + 0.18;
    const r = c + w / 2 - 0.18;
    const back = face - out * 0.56;
    const barD = face - out * 0.42;
    kit.slab('cedar', axis, [l, r], [y0 + 0.08, y1 - 0.22], [Math.min(back, back - out * 0.12), Math.max(back, back - out * 0.12)]);
    // Vertical center mullion + two horizontal transom bars.
    kit.slab('shish', axis, [c - 0.07, c + 0.07], [y0 + 0.06, y1 - 0.16], [Math.min(barD, barD - out * 0.12), Math.max(barD, barD - out * 0.12)]);
    // The transoms are a little thinner, so the mullion runs on in front of them.
    const [near, far] = [barD - out * 0.02, barD - out * 0.1];
    for (const f of [0.36, 0.68]) {
      const hy = lerp(y0, y1, f);
      kit.slab('shish', axis, [l, r], [hy - 0.06, hy + 0.06], [Math.min(near, far), Math.max(near, far)]);
    }
  };
  for (const { side: name, lower, upper, pillars, lane } of LISHKOS_RAMCHAL) {
    const s = name === 'north' ? -1 : 1;
    const inner = s > 0 ? ('north' as const) : ('south' as const);
    const outer = s > 0 ? ('south' as const) : ('north' as const);
    kit.wing(name, () => {
      kit.bounds('pave', lane);
      const [x0, x1] = lower.x;
      const lowerEndBays: number[] = [];
      // Two storeys of full width. Each half has its own door: one to the space beside the House and one to the court.
      for (const [from, to, face] of [[56, 80, inner], [80, 104, outer]] as const) {
        const rect: Rect = [x0, x1, ...side(s, from, to)];
        const isInner = face === inner;
        const zSpan: P2 = [rect[2] + (isInner && s > 0 ? 1 : 0) + (!isInner && s < 0 ? 1 : 0), rect[3] - (isInner && s < 0 ? 1 : 0) - (!isInner && s > 0 ? 1 : 0)];
        for (const c of bays(zSpan[0], zSpan[1], 2)) lowerEndBays.push(c);
        for (const [y0, y1] of [[0, 8], [8, 16]] as const) {
          block(kit, rect, y0, y1, {
            sides: { [face]: 10, east: 2, west: 2 },
            window: { w: 2, h: 3.4, sill: 2.4 },
            door: y0 ? undefined : { on: face, bay: 2, w: 3, h: 5.6 },
            mat: y0 ? 'wave' : 'limestone',
            base: false,
          });
          // Dress long-face windows (skip the ground-floor doorway bay 2).
          const longFace = face === 'north' ? rect[2] : rect[3];
          const longOut = face === 'north' ? -1 : 1;
          bays(x0, x1, 10).forEach((c, idx) => {
            if (!y0 && idx === 2) return;
            dressWindow('x', c, y0 + 2.4, y0 + 5.8, longFace, longOut, 2);
          });
          // Dress east/west end windows.
          for (const c of bays(zSpan[0], zSpan[1], 2)) {
            dressWindow('z', c, y0 + 2.4, y0 + 5.8, x1, 1, 2);
            dressWindow('z', c, y0 + 2.4, y0 + 5.8, x0, -1, 2);
          }
        }
      }
      const low: Rect = [x0, x1, ...lower.z];
      const high: Rect = [x0, x1, ...upper.z];
      kit.ring('shish', low, 7.3, fillet(0.6, 0.35));
      kit.ring('shish', low, 15 - END, cornice(1, 0.5));
      // The paving is let into the roof that it lies on, so its underside is not in the plane of the storey above.
      kit.box('pave', x0 + 0.1, x1 - 0.1, 15.95, 16.06, lower.z[0] + 0.1, lower.z[1] - 0.1);
      // The narrower top storey, whose long walls rest on the pillars.
      // East and west arched windows are placed directly above the lower-storey bays for clean vertical alignment.
      block(kit, high, 16, 24, { sides: { [inner]: 10, [outer]: 10 }, open: ['east', 'west'], window: { w: 2, h: 3.4, sill: 2.4, arch: true }, base: false });
      for (const faceName of [inner, outer] as const) {
        const longFace = faceName === 'north' ? high[2] : high[3];
        const longOut = faceName === 'north' ? -1 : 1;
        for (const c of bays(x0, x1, 10)) dressWindow('x', c, 18.4, 21.8, longFace, longOut, 2);
      }
      const endZ: P2 = [high[2] + 1, high[3] - 1];
      const sortedEndBays = [...lowerEndBays].sort((a, b) => a - b);
      for (const [fx, out] of [[x0, -1], [x1, 1]] as const) {
        const back = fx - out;
        const proud: P2 = out > 0 ? [fx - 0.05, fx + 0.16] : [fx - 0.16, fx + 0.05];
        const holes: Opening[] = sortedEndBays.map((c) => ({ a: [c - 1, c + 1], y: [18.4, 21.8], arch: true }));
        kit.wall('limestone', 'z', endZ, [16, 24], [Math.min(back, fx), Math.max(back, fx)], holes);
        for (const hole of holes) {
          const c = (hole.a[0] + hole.a[1]) / 2;
          kit.splay('limestone', 'z', hole.a, hole.y, fx, back + out * 0.1, [0.44, 0.4], 'dark');
          kit.slab('shish', 'z', [hole.a[0] - 0.4, hole.a[1] + 0.4], [18.06, 18.4], [Math.min(fx - out * 0.05, fx + out * 0.32), Math.max(fx - out * 0.05, fx + out * 0.32)]);
          kit.archivolt('shish', 'z', c, 20.74, 1, 0.4, proud);
          for (const e of signs) {
            const u = side(e, 1, 1.4);
            kit.slab('shish', 'z', [c + u[0], c + u[1]], [18.4, 20.74], proud);
          }
          dressWindow('z', c, 18.4, 21.3, fx, out, 2);
        }
      }
      kit.ring('shish', high, 22.9, cornice(1.1, 0.5));
      kit.box('pave', x0 + 0.6, x1 - 0.6, 23.9, 24.1, upper.z[0] + 0.6, upper.z[1] - 0.6);
      kit.parapet('limestone', high, 24, 2);
      for (const { x, z } of pillars) {
        const foot: Rect = [...x, ...z];
        // The corner pillars end level with the short walls. The shaft keeps its four amos, but stands 0.03 further out at
        // the ends, so that the whole pillar shows there, and 0.02 in from the lane, clear of the face of the kitchen.
        const dx = x[0] === x0 ? -0.03 : x[1] === x1 ? 0.03 : 0;
        const dz = Math.sign(lower.z[0] + lower.z[1] - z[0] - z[1]) * 0.02;
        const shaft: [number, number, number, number] = [x[0] + dx, x[1] + dx, z[0] + dz, z[1] + dz];
        kit.box('limestone', shaft[0], shaft[1], 0, 16.6, shaft[2], shaft[3]);
        kit.ring('shish', foot, 0, plinth(1.6, 0.3));
        kit.ring('shish', foot, 15.2, cornice(1.4, 0.45));
        kit.box('shish', shaft[0], shaft[1], 16.6, 16.75, shaft[2], shaft[3]);
      }
    });
  }
  const north = LISHKOS_HAKODESH.find(({ side: name }) => name === 'north')!;
  buildPriestlyKitchen(kit, -1, north.kitchen);
}

/** Ramchal, Mishkanei Elyon 1:4, 2:2: two pillars of sixty amos at the Ulam of every gate, "and on them a kind of palms". */
export function buildGateEilim(kit: Kit): void {
  GATE_EILIM.forEach(({ x, y: [y0, y1], z }, i) => {
    const gate = GATES[Math.floor(i / 2)]!;
    kit.wing(gate.id, () => {
      const foot: Rect = [...x, ...z];
      const [cx, cz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];
      const roofTop = gate.roof.y[1];
      kit.chamferBox('limestone', ...x, y0, y1 - 1.2, ...z, 0.1);
      // Wider stepped stone plinth & subtle lower shaft fullness so the 60-amah pillars read monumentally.
      kit.ring('shish', foot, y0, plinth(2.2, 0.42));
      kit.chamferBox('limestone', x[0] - 0.32, x[1] + 0.32, y0 + 2.1, y0 + 13.5, z[0] - 0.32, z[1] + 0.32, 0.12);
      kit.ring('shish', [x[0] - 0.32, x[1] + 0.32, z[0] - 0.32, z[1] + 0.32], y0 + 13.3, fillet(0.72, 0.24));
      kit.chamferBox('limestone', x[0] - 0.16, x[1] + 0.16, y0 + 13.7, roofTop + 1.0, z[0] - 0.16, z[1] + 0.16, 0.1);
      // Dedicated masonry pier collar enclosing the gatehouse parapet/merlon line (y = 22.2..25.0)
      // so that the ma'akeh does not cut into the bare shafts.
      const collar: Rect = [x[0] - 0.72, x[1] + 0.72, z[0] - 0.72, z[1] + 0.72];
      kit.chamferBox('limestone', collar[0], collar[1], roofTop - 0.35, roofTop + 3.25, collar[2], collar[3], 0.12);
      kit.ring('shish', collar, roofTop - 0.55, fillet(0.85, 0.28));
      kit.ring('shish', collar, roofTop + 2.85, cornice(1.05, 0.46));
      kit.chamferBox('shish', collar[0] - 0.16, collar[1] + 0.16, roofTop + 3.75, roofTop + 4.10, collar[2] - 0.16, collar[3] + 0.16, 0.07);
      // Subtle mid-height shaft fullness above the roofline collar + horizontal fillets.
      kit.chamferBox('limestone', x[0] - 0.16, x[1] + 0.16, roofTop + 4.10, 39.0, z[0] - 0.16, z[1] + 0.16, 0.1);
      kit.ring('shish', [x[0] - 0.16, x[1] + 0.16, z[0] - 0.16, z[1] + 0.16], 38.8, fillet(0.75, 0.24));
      for (const y of [15, 31.0, 45.2]) kit.ring('shish', foot, y, fillet(0.76, 0.24));
      // Monumental tapered lotus/palmette crowning capital flare & abacus slab (y = 55.2..60.0).
      kit.ring('shish', foot, y1 - 4.8, fillet(0.65, 0.24));
      kit.ring('gold', foot, y1 - 4.15, fillet(0.28, 0.14));
      kit.ring('shish', foot, y1 - 3.85, [
        [0, 0], [0.22, 0.45], [0.58, 1.25], [1.05, 2.05], [1.38, 2.55], [1.45, 2.95], [0, 2.95],
      ]);
      kit.ring('gold', [x[0] - 1.45, x[1] + 1.45, z[0] - 1.45, z[1] + 1.45], y1 - 0.9, fillet(0.32, 0.12));
      kit.chamferBox('shish', x[0] - 1.55, x[1] + 1.55, y1 - 0.62, y1, z[0] - 1.55, z[1] + 1.55, 0.08);
      // Four palms on each face that is clear of the gatehouse.
      for (const [axis, out] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]] as const) {
        const front = (gate.side === 'east') === (axis === 'z') && out === (gate.inner ? 1 : -1) * (gate.side === 'north' ? -1 : 1);
        // The shaft is thickest at its foot, so each palm stands on the face of its own part and within its edges. The third is above the collar.
        for (const [base, proud, half] of [[2.3, 0.32, 1.18], [16.2, 0.16, 1.04], [Math.max(32, roofTop + 4.2), 0.16, 1.04], [46.2, 0, 0.88]] as const) {
          if (!front && base < roofTop + 4.0) continue;
          const face = proud - 0.02;
          const at: P3 = axis === 'x' ? [cx, base, out < 0 ? z[0] - face : z[1] + face] : [out < 0 ? x[0] - face : x[1] + face, base, cz];
          kit.put('palm', at, { ry: look(axis, out), s: [...palmFit(half, 8.6), 0.8] });
        }
      }
    });
  });
}

function buildRear(kit: Kit): void {
  kit.about('gizrah', () => {
    // Gizrah: the 20-amah clear yard west, north, and south of the House (Yechezkel 41:10, 12).
    kit.bounds('pave', GIZRAH);
    for (const x of [-151, -165.2]) kit.box('kachal', x, x + 0.7, 0, 0.16, -49.95, 49.95);
    for (const s of signs) {
      kit.box('pave', -150, -66, 0, 0.1, ...side(s, 30, 50));
      for (const [z0, z1] of [[31.0, 31.7], [48.3, 49.0]] as const) {
        kit.box('kachal', -149.95, -66.5, 0, 0.16, ...side(s, z0, z1));
      }
    }
  });

  const { bounds, plinth: foot } = BINYAN_ACHORAI;
  kit.bounds('limestone', foot);
  kit.ring('shish', [foot.x[0], foot.x[1], ...foot.z], 0, plinth(1.8, 0.5));
  const rect: Rect = [...bounds.x, ...bounds.z];
  const [y0, y1] = bounds.y;
  kit.ring('shish', rect, y0 - 0.93, cornice(0.9, 0.5)); // ends below the top of the base and of the outer wall
  const floors = [[y0, 16], [16, 25], [25, y1 - 1.6]] as const;
  floors.forEach(([a, b], i) => {
    block(kit, rect, a, b, {
      sides: { east: 9, west: 9, north: 7, south: 7 },
      window: { w: 2.6, h: i === 0 ? 4.6 : 4, sill: i === 0 ? 3 : 2.6, arch: i !== 1 },
      door: i === 0 ? { on: 'east', bay: 4, w: 5, h: 8.4 } : undefined,
      pilaster: 1.8, mat: i === 1 ? 'wave' : 'limestone', base: i === 0,
    });
    if (i < 2) kit.ring('shish', rect, b - 0.5, fillet(0.9, 0.5));
  });
  kit.box('limestone', rect[0], rect[1], y1 - 1.7, y1 - 0.4, rect[2], rect[3]);
  kit.ring('shish', rect, y1 - 1.6, cornice(1.5, 1));
  kit.box('pave', rect[0] + 1, rect[1] - 1, y1 - 0.4, y1 - 0.1, rect[2] + 1, rect[3] - 1);
  kit.parapet('limestone', rect, y1 - 0.1, 2.8, 1.3);
  // Steps from the Gizrah up to the door, in two flights along the wall.
  for (const i of range(12)) step(kit, 'shish', -170 + (11 - i) * 0.75, -170 + (12 - i) * 0.75, 0, (i + 1) * 0.5, [[-5, 5]]);
  for (const s of signs) {
    const z = side(s, 5, 6.4);
    kit.prism('limestone', [[-170, 0], [-170, 7], [-169, 7], [-160.8, 1.4], [-160, 1.4], [-160, 0]], z[0], z[1], (a, b, t) => [a, b, t]);
  }
}

// ---------------------------------------------------------------------------
// The House: outside
// ---------------------------------------------------------------------------

/** Floor of the House, 6 amos above the Azarah (Yechezkel 41:8; Middos 3:6). Heights in the House are given from it. */
const FLOOR = LEVELS.sanctuary;
/** Courses of the marble are 2 amos high and start at the floor of the House. */
const FROM_FLOOR = { from: [0, FLOOR, 0] } as const;
const FACE = -50;
/**
 * Middles of the high windows of the Ulam, two on each side, with a golden crown in each (Middos 3:8; Zecharyah 6:14).
 * West of Yachin and Boaz, whose pedestals reach x = −59.4.
 */
const ATAROS_WINDOWS = [-64, -61] as const;
/** Sill and head of those windows: between the second and third klonsaos. */
const ATAROS_SILL: P2 = [FLOOR + 32.2, FLOOR + 34.8];
/** How deep the windows of the crowns go into the wall, behind the face of the Ulam. */
const ATAROS_DEPTH = 1.2;
/** Heights of the three klonsaos on each side of the Ulam. */
const KLONSAOS = [FLOOR + 27, FLOOR + 31.3, FLOOR + 35.6] as const;
/** What is hollow in the solid wings of the Ulam on the side `s`: Beis HaChalifos and the windows of the crowns. */
function ulamHollows(s: number): Bounds[] {
  return [
    ...BEIS_HACHALIFOS.filter(({ room }) => Math.sign(room.z[0]) === s).flatMap(({ passage, room }) => {
      // Cut only the lining behind the end wall. The room and passage bounds remain unchanged.
      const far = Math.max(...room.z.map(Math.abs));
      const x = (room.x[0] + room.x[1]) / 2;
      const { half, depth, height } = CHALIFOS_WALL;
      const recess: Bounds = { x: [x - half, x + half], y: [FLOOR, FLOOR + height], z: side(s, far, far + depth) };
      return [passage, room, recess];
    }),
    ...ATAROS_WINDOWS.map((x): Bounds => ({ x: [x - 1, x + 1], y: ATAROS_SILL, z: side(s, 10, 10.3 + ATAROS_DEPTH) })),
  ];
}

function buildPlinthAndStairs(kit: Kit): void {
  const { x, y, z } = SANCTUARY.bodyPlinth;
  const top = y[1];
  // Main 60-amah body plinth beneath the Sanctuary, Ta'im, and Munach (|z| <= 30), leaving the 20-amah N/S Gizrah open at y = 0.
  kit.box('limestone', x[0], x[1], 0, top - 0.6, z[0], z[1]);
  // The terrace around the House. The floors of the rooms are laid separately.
  // Its inner edge lies within the lining of the rooms, which stands on z = ±10 and x = -134.
  for (const s of signs) kit.box('pave', x[0], x[1], top - 0.6, top, ...side(s, 10.15, 30));
  kit.box('pave', x[0], -134.15, top - 0.6, top, -10.15, 10.15);
  // Two front wing plinths supporting the 100-amah Ulam & Beis HaChalifos wings (x ∈ [-66, -50], |z| ∈ [30, 50]).
  for (const wing of SANCTUARY.ulamPlinth) {
    const s = Math.sign(wing.z[0]);
    kit.box('limestone', wing.x[0], wing.x[1], 0, top - 0.6, wing.z[0], wing.z[1]);
    kit.box('pave', wing.x[0], wing.x[1], top - 0.6, top, wing.z[0], wing.z[1]);
    // West Gizrah-facing elevation of the Ulam wing plinth, stopping clear of the |z| = 30 moulding corner.
    kit.mould('shish', 'z', side(s, 30.45, 50 - END), wing.x[0], -1, 0, plinth(1.5, 0.4));
    kit.mould('shish', 'z', side(s, 30.45, 50 - END), wing.x[0], -1, top - 1 - END, cornice(1, 0.4));
    kit.mould('shish', 'x', [wing.x[0] + END, wing.x[1] - END], s * 50, s, top - 1 - END, cornice(1, 0.4));
  }
  for (const s of signs) {
    const front = side(s, 14.4, 50);
    kit.about('sanctuary_facade', () => {
      kit.mould('shish', 'z', front, FACE, 1, 4, plinth(1.2, 0.35));
      kit.mould('shish', 'z', front, FACE, 1, top - 1, cornice(1, 0.4));
      for (const c of bays(16, 41, 4)) kit.slab('kachal', 'z', side(s, c - 2.4, c + 2.4), [5.6, 7.6], [FACE, FACE + 0.08]);
    });
    // North & South retaining walls of the body plinth facing the open 20-amah Gizrah along |z| = 30.
    kit.mould('shish', 'x', [x[0] + END, -66 - END], s * 30, s, 0, plinth(1.5, 0.4));
    kit.mould('shish', 'x', [x[0] + END, -66 - END], s * 30, s, top - 1 - END, cornice(1, 0.4));
  }
  kit.mould('shish', 'z', [z[0] + END, z[1] - END], x[0], -1, 0, plinth(1.5, 0.4));
  kit.mould('shish', 'z', [z[0] + END, z[1] - END], x[0], -1, top - 1 - END, cornice(1, 0.4));
  kit.balustrade('shish', 'z', [z[0] + 0.5, z[1] - 0.5], x[0] + 0.7, top, 2.4, 9);

  // Munach: the open terrace along the side chambers (Yechezkel 41:9–11).
  for (const b of SANCTUARY.munach) {
    const s = Math.sign(b.z[0]);
    kit.bounds('marmora', b);
    kit.box('kachal', b.x[0] + 0.05, b.x[1] - 0.05, top, top + 0.16, ...side(s, 29.4, 29.95));
  }

  // The steps themselves are an area of their own, 'ulam_steps_12'. See buildUlamSteps.
  kit.about('ulam_steps', () => {
    // A straight string on each bank covers the ends of the steps. Without it their teeth
    // throw a saw-edged shadow on the water.
    // It runs over the nosing of every step, so it climbs the landings as a line without teeth.
    const nosings = ULAM.stairs.map(({ x, y }): P2 => [x[1], y[1] + 0.1]).reverse();
    const [foot, head] = [ULAM.stairs[0]!, ULAM.stairs.at(-1)!];
    const string: P2[] = [[head.x[0], FLOOR - 1], [head.x[0], FLOOR + 0.1], ...nosings.slice(0, -1), [foot.x[1] + 0.1, foot.y[1] + 0.03], [foot.x[1] + 0.1, foot.y[0] - 0.8]];
    kit.prism('shish', string, STAIR_SLOT[0] - STRING_WIDTH, STAIR_SLOT[0], (a, b, t) => [a, b, t]);
    kit.prism('shish', string, STAIR_SLOT[1], STAIR_SLOT[1] + STRING_WIDTH, (a, b, t) => [a, b, t]);
    kit.prism('kachal', [[head.x[0], foot.y[0]], [head.x[0], FLOOR - 0.65], [foot.x[1], foot.y[0] - 0.5], [foot.x[1], foot.y[0] - 1]], ...STAIR_SLOT, (a, b, t) => [a, b, t]);
    // Cheek walls in three stages, each 1.1 amah over the highest step beside it (the landings make the stages uneven).
    const over = (x0: number, x1: number): number =>
      Math.max(...ULAM.stairs.filter(({ x }) => x[0] < x1 && x[1] > x0).map(({ y }) => y[1])) + 1.1;
    // They break at landings: the top one and the four steps below it, the second landing, and the lower flight.
    const stages = [[head.x[0], -42], [-42, -37], [-37, foot.x[1] + 0.6]].map(([x0, x1]) => [x0!, x1!, over(x0!, x1!)] as const);
    for (const s of signs) {
      // Cheek walls in three stages with gilded bowls.
      for (const [x0, x1, h] of stages) {
        const t = side(s, 12, 14.3);
        kit.box('wave', x0, x1, LEVELS.inner, h - 0.35, ...t);
        kit.ring('shish', [x0, x1, ...t], h - 0.35, [[-0.05, 0], [0.14, 0.08], [0.14, 0.3], [0.05, 0.35], [-0.05, 0.35]]);
        // Joint the coping by tread, retaining the stage height beneath each bowl.
        const joints = [x0, ...ULAM.stairs.map(({ x }) => x[0]).reverse().filter(x => x > x0 && x < x1), x1];
        for (let i = 1; i < joints.length; i++) {
          kit.chamferBox('shish', joints[i - 1]!, joints[i]!, h - 0.35, h, ...t, 0.06);
        }
        kit.put('cauldron', [(x0 + x1) / 2, h - 0.03, s * 13.15], { s: 0.8 });
      }
      kit.mould('shish', 'x', [head.x[0], foot.x[1] + 0.6], s * 14.3, s, LEVELS.inner, plinth(0.8, 0.2, 0));
    }
  });
}

/**
 * The twelve broad steps from the Azarah to the Ulam, with the stream running down a slot in them. Each rises ½ amah,
 * and three of them are landings (rovadim) of 3, 3 and 4 parts (Middos 3:6). Every step is its own box in ULAM.stairs.
 */
export function buildUlamSteps(kit: Kit): void {
  for (const { x, y, z } of ULAM.stairs) {
    const widths: P2[] = [[z[0], STAIR_SLOT[0] - STRING_WIDTH / 2], [STAIR_SLOT[1] + STRING_WIDTH / 2, z[1]]];
    for (const [z0, z1] of widths) {
      kit.box('shish', x[0], x[1] - 0.12, y[0], y[1] - 0.17, z0, z1);
      // Leave a narrow shadow line under the lip, clear of the channel strings.
      kit.box('shish', x[1] - 0.13, x[1] - 0.04, y[1] - 0.28, y[1] - 0.21, z0 + 0.02, z1 - 0.02);
      // 45-degree chamfered step nosings catch crisp sunlit highlights along both tread fronts and stream-slot ends.
      kit.chamferBox('shish', x[0], x[1] + 0.035, y[1] - 0.17, y[1], z0, z1, 0.035);
    }
  }
}

/**
 * The doorway in the front of the Ulam, `2 × door` amos wide: the piers that narrow it, its gilded jambs, and the five beams of
 * the amaltra above, each 1 amah wider than the one below on both sides (Middos 3:7).
 *
 * The front is twenty amos wide inside. In Yechezkel 40:48 its side walls take three amos on the north and three on the south,
 * so a doorway of fourteen remains (Rashi, Radak). That is `ULAM.opening` and the area 'ulam_portal_14', shown by default.
 * `shlishiUlamPortalWidth: 'rambam_20_amos'` shows the doorway of the Second House instead: twenty amos, without these piers.
 */
export function buildUlamPortal(kit: Kit, door: number): void {
  const { interior, opening } = ULAM;
  const head = opening.y[1];
  const full = interior.z[1];
  kit.about('marble_wave_wall', () => {
    for (let i = 0; FLOOR + i * 2 < head; i++) {
      const { y, d, stone } = waveCourse(i, head);
      // The first course reaches a little into the floor, below the feet of the jambs.
      for (const s of signs) kit.box(stone, -55, FACE - d, i ? y[0] : y[0] - 0.06, y[1], ...side(s, door, full + 0.3), FROM_FLOOR);
    }
  });
  // The floor of the Ulam is laid as far as the narrower doorway. A wider one needs the rest.
  if (door > opening.z[1]) for (const s of signs) kit.box('inShish', -55, FACE, FLOOR - 0.6, FLOOR, ...side(s, opening.z[1], door));
  for (const s of signs) {
    const [a, b] = side(s, door, door + 1.5);
    kit.chamferBox('shish', FACE - 0.1, FACE + 0.5, FLOOR, head, a, b, 0.08);
    // The plates of gold lie over the edges of the stone and reach into the wall, so no two faces share a plane.
    kit.chamferBox('gold', FACE - 0.3, FACE + 0.66, FLOOR - 0.03, head + 0.03, ...side(s, door - 0.03, door + 0.35), 0.05);
    kit.chamferBox('gold', FACE - 0.3, FACE + 0.6, FLOOR - 0.03, head + 0.03, ...side(s, door + 1.2, door + 1.53), 0.05);
    for (const y of bays(FLOOR + 1, head - 1, 9)) kit.put('rosette', [FACE + 0.48, y, s * (door + 0.78)], { ry: Math.PI / 2, s: 0.38 });
  }
  for (const i of range(5)) {
    const w = door + 1 + i;
    const y = head + i * 2;
    const out = 0.7 + i * 0.12;
    // The wood is a full amah high, and the gold bands lie just within its top and underside. The lowest beam starts
    // at the face of the wall, because the wall over the doorway ends at the same height.
    kit.chamferBox('milah', i ? FACE - 0.16 : FACE, FACE + out, y, y + 1, -w, w, 0.07);
    kit.chamferBox('gold', FACE - 0.2, FACE + out + 0.07, y + 0.02, y + 0.16, -w - 0.07, w + 0.07, 0.03);
    kit.chamferBox('gold', FACE - 0.2, FACE + out + 0.07, y + 0.84, y + 0.98, -w - 0.07, w + 0.07, 0.03);
    for (const z of bays(-w, w, 8 + i)) kit.put('rosette', [FACE + out, y + 0.5, z], { ry: Math.PI / 2, s: 0.3 });
    if (i < 4) kit.chamferBox('shish', FACE - 0.2, FACE + 0.45, y + 1, y + 2, -w - 0.4, w + 0.4, 0.06);
  }
}

/** Sukkah 51b: one course of the front stands out and the next stands back, like waves of the sea. `top` ends the last course. */
function waveCourse(i: number, top: number): { y: P2; d: number; stone: 'waveBlue' | 'waveGreen' | 'wavePale' } {
  return {
    y: [FLOOR + i * 2, Math.min(top, FLOOR + 2 + i * 2)],
    d: i % 2 ? 0.16 : 0,
    stone: (['waveBlue', 'waveGreen', 'wavePale'] as const)[i % 3]!, // matches jerusalem-marble-wave row order (blue, green, pale)
  };
}

/** The hundred-amah front with the Ulam behind it. Its doorway is an area of its own: see `buildUlamPortal`. */
function buildFront(kit: Kit): void {
  const { facade: f, opening } = ULAM;
  const back = -66;
  const half = f.z[1];
  const head = opening.y[1];
  // Underside of the top cornice. Above it: the roof, the ma'akeh and the koleh orev, 100 amos in all (Middos 4:6).
  const crown = FLOOR + 100 - ROOF_STACK;

  kit.about('marble_wave_wall', () => {
    for (let i = 0; FLOOR + i * 2 < crown; i++) {
      const { y, d, stone } = waveCourse(i, crown);
      if (y[1] <= head) {
        for (const s of signs) {
          // The wings are solid but for Beis HaChalifos and the windows of the crowns.
          for (const piece of carve({ x: [back + d, FACE - d], y, z: side(s, 10.3, half - d) }, ulamHollows(s))) kit.bounds(stone, piece, FROM_FLOOR);
        }
      } else {
        kit.box(stone, back + d, FACE - d, ...y, -half + d, half - d, FROM_FLOOR);
      }
    }
  });

  // Giant pilasters from the base to the main cornice.
  for (const s of signs) {
    for (const [z, w] of [[47.4, 4.4], [32.6, 3.2], [17.4, 3.2]] as const) {
      kit.pilaster('shish', 'z', s * z, w, [FLOOR + 2, FLOOR + 51], FACE, 1, 0.75, 'gold');
      kit.pilaster('shish', 'z', s * z, w, [FLOOR + 54.4, crown], FACE, 1, 0.75, 'gold');
    }
    kit.mould('shish', 'z', side(s, 14.4, half - END), FACE, 1, FLOOR - END, plinth(2, 0.85));
    kit.mould('shish', 'x', [back + END, FACE - END], s * half, s, FLOOR - END, plinth(2, 0.6));
    for (const x of [-64, -52]) {
      kit.pilaster('shish', 'x', x, 2.6, [FLOOR + 2, FLOOR + 51], s * half, s, 0.5, 'gold');
      kit.pilaster('shish', 'x', x, 2.6, [FLOOR + 54.4, crown], s * half, s, 0.5, 'gold');
    }
    // Two storeys of blind arches with palms between the pilasters, then a window above each.
    for (const z of [25, 40]) {
      for (const [y0, spring, r] of [[FLOOR + 5, FLOOR + 15, 3.2], [FLOOR + 26, FLOOR + 36, 3.2]] as const) {
        archedPanel(kit, 'z', s * z, y0, spring, r, FACE, 1);
        kit.put('palmGold', [FACE + 0.12, y0 + 1, s * z], { ry: Math.PI / 2, s: [1.28, 1.12, 1.4] });
      }
      frontWindow(kit, s * z, FLOOR + 63, FLOOR + 79, 2.5);
    }
    archedPanel(kit, 'x', s * -58, FLOOR + 5, FLOOR + 15, 3, s * half, s, -58);
    archedPanel(kit, 'x', s * -58, FLOOR + 26, FLOOR + 36, 3, s * half, s, -58);
  }
  // Middle register between the storeys and the great relief above the portal.
  kit.ring('shish', [back, FACE, -half, half], FLOOR + 51, cornice(3.4, 1.5));
  kit.ring('gold', [back, FACE, -half, half], FLOOR + 53.6, [[0.6, 0], [1.56, 0.02], [1.56, 0.5], [0.6, 0.52]]);
  const relief: P2 = [FLOOR + 58, FLOOR + 76];
  kit.box('relief', FACE - 0.1, FACE + 0.22, ...relief, -13.5, 13.5, { from: [0, relief[0], 1.5] });
  for (const [y0, y1, z0, z1] of [[relief[0] - 0.9, relief[0], -14.4, 14.4], [relief[1], relief[1] + 0.9, -14.4, 14.4], [...relief, -14.4, -13.5], [...relief, 13.5, 14.4]] as const) {
    kit.chamferBox('gold', FACE - 0.1, FACE + 0.45, y0, y1, z0, z1, 0.06);
  }
  kit.mould('shish', 'z', [-15.4, 15.4], FACE, 1, relief[1] + 0.9, cornice(1.6, 1.1));
  for (const z of bays(-14, 14, 5)) {
    kit.archivolt('shish', 'z', z, FLOOR + 86, 1.7, 0.45, [FACE - 0.05, FACE + 0.3], 'gold');
    kit.plate('kachal', 'z', arc(z, FLOOR + 86, 1.7, 0, Math.PI), [FACE, FACE + 0.1]);
    kit.box('kachal', FACE, FACE + 0.1, FLOOR + 81.5, FLOOR + 86, z - 1.7, z + 1.7);
    kit.put('palmGold', [FACE + 0.1, FLOOR + 81.7, z], { ry: Math.PI / 2, s: [0.6, 0.58, 1] });
  }

  kit.roof(() => kit.about('roof_kalai_orev', () => topOfHouse(kit, [back, FACE, -half, half], crown)));
}

/** Blind arch with a blue marble ground. `a` is its middle along the wall. */
function archedPanel(kit: Kit, axis: Axis, a: number, y0: number, spring: number, r: number, face: number, out: number, at = a): void {
  // Each layer reaches into the wall to a depth of its own.
  const t = (d: number, sunk = 0.1): P2 => (out > 0 ? [face - sunk, face + d] : [face - d, face + sunk]);
  kit.slab('kachal', axis, [at - r, at + r], [y0, spring], t(0.1));
  kit.plate('kachal', axis, arc(at, spring, r, 0, Math.PI, 20), t(0.1));
  kit.archivolt('shish', axis, at, spring, r, 0.7, t(0.4, 0.12), 'gold', 0.175);
  for (const e of signs) {
    const u = side(e, r, r + 0.7);
    kit.slab('shish', axis, [at + u[0], at + u[1]], [y0, spring], t(0.4, 0.12));
    kit.slab('gold', axis, [at + u[0] - 0.1, at + u[1] + 0.1], [spring - 0.5, spring], t(0.5, 0.14));
  }
  kit.slab('shish', axis, [at - r - 1, at + r + 1], [y0 - 0.8, y0], t(0.6));
}

/** Tall window in the upper front, with a deep dark reveal and a gilded lattice. */
function frontWindow(kit: Kit, z: number, y0: number, y1: number, w: number): void {
  const t: P2 = [FACE - 0.1, FACE + 0.6];
  kit.box('dark', FACE, FACE + 0.06, y0, y1, z - w, z + w);
  for (const s of signs) kit.box('shish', ...t, y0, y1, z + side(s, w, w + 0.8)[0], z + side(s, w, w + 0.8)[1]);
  kit.chamferBox('shish', FACE - 0.1, FACE + 0.95, y0 - 0.9, y0, z - w - 1.2, z + w + 1.2, 0.07);
  kit.chamferBox('shish', ...t, y1, y1 + 0.9, z - w - 0.8, z + w + 0.8, 0.07);
  kit.mould('shish', 'z', [z - w - 1.2, z + w + 1.2], FACE, 1, y1 + 0.9, cornice(1.3, 1.2));
  for (const u of bays(z - w, z + w, 4)) kit.box('gold', FACE + 0.1, FACE + 0.24, y0, y1, u - 0.09, u + 0.09);
  for (const v of bays(y0, y1, 11)) kit.box('gold', FACE + 0.12, FACE + 0.2, v - 0.08, v + 0.08, z - w, z + w);
}

/** Depth of the roof slab under the parapet. */
const ROOF_SLAB = 1.6;
/** From the underside of the top cornice to the edge of the koleh orev (`ROOF.spikes` is its height). */
const ROOF_STACK = ROOF_SLAB + ROOF.parapet + ROOF.spikes;

/**
 * Main cornice, parapet (ma'akeh) of 3 amos with a gilded coping, and the koleh orev: one strip of iron like a sword, 1 amah high,
 * on the ma'akeh all around (Middos 4:6 with the Rambam's commentary; Rambam, Beis HaBechirah 4:3).
 */
function topOfHouse(kit: Kit, rect: Rect, y: number): void {
  const [x0, x1, z0, z1] = rect;
  const roof = y + ROOF_SLAB;
  const maakeh = ROOF.parapet;
  kit.chamferBox('shish', x0 + 0.2, x1 - 0.2, y, roof, z0 + 0.2, z1 - 0.2, 0.12);
  kit.ring('shish', rect, y - 0.6, cornice(2.2, 1.6, 0.08)); // behind the backs of the capitals
  kit.ring('gold', rect, y + 1.1, [[1, 0], [1.72, 0.03], [1.72, 0.36], [1, 0.4]]);
  // The ma'akeh: a wall of 3 amos round the roof, with a moulded base and a gilded coping.
  kit.ring('shish', rect, roof, [[0.6, 0], [0.6, maakeh - 0.2], [-0.5, maakeh - 0.2], [-0.5, 0]]);
  kit.ring('shish', rect, roof, [[0.78, 0], [0.78, 0.35], [0.6, 0.5], [-0.5, 0.5], [-0.5, 0]]);
  kit.ring('gold', rect, roof + maakeh - 0.2, [[0.75, 0], [0.75, 0.2], [-0.65, 0.2], [-0.65, 0]]);
  // The blade stands on the middle of the coping: 0.28 thick at its foot, which is let into the coping, and sharp above.
  const [middle, half, edge] = [0.05, 0.14, ROOF.spikes];
  kit.variant('koleh_orev_blade', () => kit.ring('iron', rect, roof + maakeh, [[middle + half, -0.02], [middle + half, 0.06], [middle, edge], [middle - half, 0.06], [middle - half, -0.02]]));
}

/** The House behind the front: side chambers, clerestory and upper storey. */
function buildBody(kit: Kit): void {
  const west = -149;
  const east = -66;

  // Ta'im: three tiers. The inner wall steps back 1 amah on each, so every floor rests on a ledge.
  TAIM.forEach((tier, i) => {
    const y0 = FLOOR + i * 7;
    const y1 = y0 + 7;
    const skin = 25 - i * 0.5;
    // The gold lining of the rooms takes the last 0.3 amah of these walls.
    for (const { x, z } of tier.sideWalls) kit.box('limestone', ...x, y0, y1, ...side(Math.sign(z[0]), 10.3, 16 - i));
    kit.box('limestone', tier.backWall.x[0], tier.backWall.x[1] - 0.3, y0, y1, -10.3, 10.3);
    const lateral = tier.rooms.slice(0, 5);
    for (const s of signs) {
      const bay = (j: number): P2 => [lateral[j]!.x[0] - 1, lateral[j]!.x[1] + 1];
      const openings: Opening[] = range(5).map((j) => {
        const [a, b] = bay(j);
        const c = (a + b) / 2;
        return i === 0 && j === 2
          ? { a: [c - 1.4, c + 1.4], y: [y0, y0 + 5.2], arch: true }
          : { a: [c - 1.3, c + 1.3], y: [y0 + 1.7, y0 + 5] };
      });
      kit.wall('limestone', 'x', [west + 5, east], [y0, y1], side(s, 20, skin), openings);
      openings.forEach((o) => {
        const c = (o.a[0] + o.a[1]) / 2;
        if (o.arch) {
          kit.archivolt('shish', 'x', c, o.y[1] - 1.46, 1.4, 0.45, s > 0 ? [skin, skin + 0.25] : [-skin - 0.25, -skin], 'shish', 0.105);
          for (const e of signs) kit.slab('shish', 'x', [c + side(e, 1.4, 1.85)[0], c + side(e, 1.4, 1.85)[1]], [y0, o.y[1] - 1.46], [s * skin, s * (skin + 0.25)]);
          return;
        }
        // Closed by a dark pane: daylight in the model does not know that the rooms are deep.
        kit.splay('limestone', 'x', o.a, o.y, s * skin, s * (skin - 2.2), [0.6, 0.6], 'dark');
        kit.slab('shish', 'x', [o.a[0] - 0.4, o.a[1] + 0.4], [o.y[0] - 0.35, o.y[0]], [s * skin, s * (skin + 0.3)]);
        kit.mould('shish', 'x', [o.a[0] - 0.5, o.a[1] + 0.5], s * skin, s, o.y[1], cornice(0.7, 0.45, 0));
      });
      for (let j = 0; j <= 5; j++) kit.pilaster('shish', 'x', THREE.MathUtils.clamp(-139 + j * 14, west + 1, east - 1), 1.6, [y0, y1 - 0.7], s * skin, s, 0.3);
      // Cross walls between the rooms, and the floor of the next tier.
      const walls: P2[] = [[-144, -138], ...range(4).map((j): P2 => [lateral[j]!.x[1], lateral[j + 1]!.x[0]]), [lateral[4]!.x[1], east]];
      for (const [a, b] of walls) kit.box('limestone', a, b, y0, y0 + 6, ...side(s, 16 - i, 20));
      kit.box('limestone', -144, east, y0 + 6, y1, ...side(s, 14, 20));
      // Corner of the west range.
      kit.box('limestone', west + i * 0.5, west + 5, y0 - 0.02, y1, ...side(s, 10, skin)); // set into the floor, below the foot of the balustrade
      kit.box('limestone', -144, -138, y0, y1, ...side(s, 10, 16 - i));
    }
    const windows: Opening[] = [-6, 0, 6].map((c) => ({ a: [c - 1.1, c + 1.1], y: [y0 + 1.7, y0 + 5] }));
    kit.wall('limestone', 'z', [-10, 10], [y0, y1], [west + i * 0.5, -144], windows);
    for (const o of windows) {
      kit.splay('limestone', 'z', o.a, o.y, west + i * 0.5, west + i * 0.5 + 2.2, [0.5, 0.6], 'dark');
      kit.slab('shish', 'z', [o.a[0] - 0.4, o.a[1] + 0.4], [o.y[0] - 0.35, o.y[0]], [west + i * 0.5, west + i * 0.5 - 0.3]);
    }
    kit.box('limestone', -144, -134.35, y0 + 6, y1, -10, 10);
    const rect: Rect = [west + i * 0.5, east, -skin, skin];
    for (const s of signs) kit.mould('shish', 'x', [rect[0], rect[1]], s * skin, s, y1 - 0.7, cornice(0.7, 0.6, 0));
    kit.mould('shish', 'z', [-skin, skin], rect[0], -1, y1 - 0.7, cornice(0.7, 0.6, 0));
  });
  // Roof terrace over the side chambers.
  for (const s of signs) {
    kit.box('pave', -148, east, FLOOR + 21, FLOOR + 21.15, ...side(s, 10.15, 24)); // its edge lies within the lining of the rooms
    kit.balustrade('shish', 'x', [-147.6, east - 0.2], s * 23.4, FLOOR + 21.1, 2.3, 8.2);
  }
  kit.box('pave', -148, -140, FLOOR + 21, FLOOR + 21.15, -10.15, 10.15);
  kit.balustrade('shish', 'z', [-23, 23], -147.4, FLOOR + 21.1, 2.3, 8.2);

  kit.about('clerestory_windows', () => {
    // Clerestory: the wall of the Heichal with its splayed windows, between deep buttresses.
    const spring = FLOOR + 37.4;
    for (const s of signs) {
      const windows = HEICHAL.windows.filter((b) => Math.sign(b.z[0] + b.z[1]) === s);
      const openings: Opening[] = windows.map(({ x, y }) => ({ a: [x[0] - 1.1, x[1] + 1.1], y: [y[0] - 0.9, y[1] + 0.9] }));
      kit.wall('wave', 'x', [-146, east], [FLOOR + 21, FLOOR + 40.4], side(s, 10.3, 14), openings);
      kit.box('cutStone', -146, east, FLOOR + 40.4, FLOOR + 41, ...side(s, 10.3, 14));
      for (const o of openings) {
        kit.splay('shish', 'x', o.a, o.y, s * 14, s * 10.3, [1.1, 0.9], null);
        kit.slab('gold', 'x', [o.a[0] - 0.35, o.a[1] + 0.35], [o.y[0] - 0.4, o.y[0]], [s * 14, s * 14.35]);
        for (const a of [[o.a[0] - 0.5, o.a[0]], [o.a[1], o.a[1] + 0.5]] as const) {
          kit.slab('shish', 'x', a, [o.y[0], o.y[1] + 0.5], [s * 14, s * 14.3]);
        }
      }
      const piers = [-145, ...range(10).map((i) => -136.5 + i * 8).filter((x) => x < east), -67.4];
      for (const x of piers) {
        kit.box('limestone', x - 1.3, x + 1.3, FLOOR + 21, FLOOR + 40.4, ...side(s, 14, 20));
        kit.mould('shish', 'x', [x - 1.3, x + 1.3], s * 20, s, FLOOR + 21.1, plinth(1.4, 0.35, 0));
        kit.mould('shish', 'x', [x - 1.5, x + 1.5], s * 20, s, spring - 0.8, cornice(0.8, 0.4));
        kit.pilaster('shish', 'x', x, 1.6, [FLOOR + 22.4, spring - 0.8], s * 20, s, 0.28);
      }
      for (let i = 0; i + 1 < piers.length; i++) {
        const a = piers[i]! + 1.3;
        const b = piers[i + 1]! - 1.3;
        const r = (b - a) / 2;
        if (r < 0.6) continue;
        const c = (a + b) / 2;
        const base = Math.min(spring, FLOOR + 40.5 - r);
        kit.plate('limestone', 'x', [...arc(c, base, r, Math.PI, 0, 16), [b, FLOOR + 40.4], [a, FLOOR + 40.4]], side(s, 16.5, 20));
        kit.archivolt('shish', 'x', c, base, r, 0.4, s > 0 ? [19.95, 20.2] : [-20.2, -19.95], 'gold');
      }
      kit.cutawayCedar(() => {
        kit.box('cedar', -146, east, FLOOR + 40.4, FLOOR + 41, ...side(s, 14, 20));
      });
    }
    kit.roof(() => kit.box('limestone', -146, -114, FLOOR + 20, FLOOR + 41, -10.3, 10.3));
    kit.box('limestone', -146.2, -146, FLOOR + 21, FLOOR + 41, -20, 20);
    kit.pilaster('shish', 'z', 0, 2, [FLOOR + 22, FLOOR + 40], -146.2, -1, 0.3);
    for (const s of signs) kit.pilaster('shish', 'z', s * 10, 2, [FLOOR + 22, FLOOR + 40], -146.2, -1, 0.3);
  });

  // Aliyah: the upper storey (tagged as sanctuaryRoof so cutaway reveals the Heichal, Devir & Amah Traksin from above).
  const upper: Rect = [-147, east, -20, 20];
  const top = FLOOR + 90;
  kit.roof(() => {
    kit.about('marble_wave_wall', () => {
      kit.box('wave', upper[0] + 1, upper[1], FLOOR + 41, top, -19, 19);
      for (const [a, b, window] of [[FLOOR + 41, FLOOR + 57, { w: 2.4, h: 6, sill: 5, arch: true }], [FLOOR + 57, FLOOR + 73, { w: 2.4, h: 6, sill: 5, arch: false }], [FLOOR + 73, top, { w: 2.4, h: 6, sill: 5, arch: true }]] as const) {
        for (const s of signs) facade(kit, 'x', [upper[0], upper[1]], [a, b], s * 20, s, { n: 10, window, mat: 'wave', pilaster: 1.8 });
        facade(kit, 'z', [-19, 19], [a, b], upper[0], -1, { n: 5, window, mat: 'wave', pilaster: 1.8 });
        kit.ring('shish', upper, a - 0.9, cornice(1.8, 1));
        kit.ring('gold', upper, a + 0.9, [[-0.1, 0], [0.42, 0.02], [0.42, 0.26], [-0.1, 0.28]]);
      }
      kit.box('pave', upper[0], upper[1], top + 0.9, top + 1.7, -20, 20);
    });
    kit.about('roof_kalai_orev', () => topOfHouse(kit, upper, top));
  });
}

// ---------------------------------------------------------------------------
// The House: inside
// ---------------------------------------------------------------------------

/** Smooth round rod through the given points, in amos. */
function rod(kit: Kit, mat: Mat, points: readonly P3[], radius: number, steps: number, around = 7): void {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, steps, radius, around);
  const uv = g.getAttribute('uv');
  const long = curve.getLength();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long * 0.8, uv.getY(i));
  kit.add(mat, g, { ownUV: true });
}

/** Continuous gold-overlaid floor of the Heichal and Devir (Melachim I 6:15, 30). */
function goldFloor(kit: Kit, [x0, x1, z0, z1]: Rect): void {
  kit.box('inFloor', x0, x1, FLOOR - 0.1, FLOOR, z0, z1);
}

/**
 * Squared doorpost and lintel of the Heichal (Yechezkel 41:21): three steps and an outer bead that turn the
 * upper corners in a mitre. `width` is the whole frame. It stands on `x` and looks towards `out`.
 */
function doorFrame(kit: Kit, x: number, out: number, width: number): void {
  const [half, sill, head] = [HEICHAL.doorway.z[1], HEICHAL.doorway.y[0], HEICHAL.doorway.y[1]];
  const foot = sill + 1.4;
  // From the opening outwards: distance and depth, as shares of the width.
  const profile: readonly P2[] = [[0, 0], [0, 0.1], [0.26, 0.1], [0.29, 0.17], [0.6, 0.17], [0.63, 0.24], [0.86, 0.24], [0.9, 0.31], [0.97, 0.31], [1, 0.27], [1, 0]];
  const line = ([away, deep]: P2): P3[] => {
    const [a, t] = [half + away * width, x + out * deep * width];
    return [[t, foot, -a], [t, head + away * width, -a], [t, head + away * width, a], [t, foot, a]];
  };
  const points: number[] = [];
  for (const i of range(profile.length - 1)) {
    const [p, q] = [line(profile[i]!), line(profile[i + 1]!)];
    for (const k of range(3)) {
      const face: readonly P3[] = [p[k]!, q[k]!, q[k + 1]!, p[k]!, q[k + 1]!, p[k + 1]!];
      points.push(...(out > 0 ? face : [...face].reverse()).flat());
    }
  }
  kit.add('inGold', fromTriangles(points, false));
  const at = (z: number, y: number, deep: number): P3 => [x + out * deep * width, y, z];
  const ry = look('z', out);
  for (const s of signs) {
    kit.mould('inGold', 'z', side(s, half, half + width), x, out, sill, plinth(foot - sill - 0.16, width * 0.36, 0));
    kit.slab('inGold', 'z', side(s, half - 0.02, half + width), [foot - 0.16, foot], [x, x + out * width * 0.37]);
    // A block with an open flower closes each corner.
    const c = width / 2;
    kit.slab('inGold', 'z', side(s, half + 0.04, half + width * 0.98), [head + 0.04, head + width * 0.98], [x, x + out * width * 0.29]);
    kit.fix('inGold', rosetteGeometry(), at(s * (half + c), head + c, 0.28), { ry, s: [width * 0.36, width * 0.36, 0.3] });
  }
  if (out < 0) return;
  // Flowers along the lintel and pointed studs up the posts, on the middle step.
  const middle = width * 0.445;
  for (const z of bays(-half, half, 9)) kit.fix('inGold', rosetteGeometry(1), at(z, head + middle, 0.165), { ry, s: [0.2, 0.2, 0.22] });
  const studs: Facet[] = [];
  for (const s of signs) {
    for (const y of bays(foot + 0.2, head - 0.2, 24)) {
      const z = s * (half + middle);
      const rim = ([[0, 0.17], [0.15, 0], [0, -0.17], [-0.15, 0]] as const).map(([a, b]): P3 => [z + a, y + b, 0]);
      rim.forEach((p, k) => studs.push([p, rim[(k + 1) % 4]!, [z, y, 0.1]]));
    }
  }
  kit.add('inGold', facets(studs).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(...at(0, 0, 0.168))));
}

/**
 * Cedar beam between the wall of the Heichal and the wall of the Ulam, "so that it should not lean"
 * (Middos 3:8). It rests on stepped brackets and has three gilded bands.
 */
function klonsa(kit: Kit, [x0, x1]: P2, y: number, z: number): void {
  const [w, h, cut] = [0.45, 0.55, 0.15];
  kit.prism('inCedar', [[-w, cut - h], [cut - w, -h], [w - cut, -h], [w, cut - h], [w, h - cut], [w - cut, h], [cut - w, h], [-w, h - cut]], x0, x1, (a, b, t) => [t, y + b, z + a]);
  for (const [end, out] of [[x0, 1], [x1, -1]] as const) {
    const from = (long: number): P2 => (out > 0 ? [end, end + long] : [end - long, end]);
    kit.box('inCedar', ...from(1.7), y - h - 0.45, y - h, z - w * 0.8, z + w * 0.8);
    kit.box('inCedar', ...from(0.9), y - h - 0.95, y - h - 0.45, z - w * 0.8, z + w * 0.8);
    // The gold bands reach a little into the wall behind the ends of the brackets.
    const [a, b] = [end - out * 0.03, (long: number) => end + out * long];
    for (const [long, foot] of [[1.78, y - h - 0.12], [0.98, y - h - 0.57]] as const) {
      kit.box('inGold', Math.min(a, b(long)), Math.max(a, b(long)), foot, foot + 0.14, z - w * 0.92, z + w * 0.92);
    }
  }
  for (const x of [x0 + 2.2, (x0 + x1) / 2, x1 - 2.2]) kit.box('inGold', x - 0.17, x + 0.17, y - h - 0.05, y + h + 0.05, z - w - 0.05, z + w + 0.05);
}

/** Names of the groups that hold each reading of the doors of the Heichal. shittahVisuals.ts switches them. */
export const HEICHAL_DOOR_GROUPS = {
  tanna_kamma: 'heichal-doors-tanna-kamma', rabbi_yehudah: 'heichal-doors-rabbi-yehudah', bareWall: 'heichal-wall-behind-doors',
} as const;

/** The middle of the threshold of the Heichal on its outer side. Copies of the doors for an earlier Temple are placed by it. */
export const HEICHAL_DOOR_ANCHOR: P3 = [HEICHAL.doorway.x[1], FLOOR, 0];

/**
 * R' Yehudah's doors, which fold in two like an artzmita and all stand within the six amos of the wall (Middos 4:1 with the Rambam's
 * commentary; Yechezkel 41:24). On each jamb from the outside: a post of half an amah, the outer door of two leaves of 2½ amos
 * folded together, the inner door likewise, and another post of half an amah. ½ + 2½ + 2½ + ½ = 6.
 */
export function buildArtzmitaDoors(kit: Kit): void {
  const { x: [jamb0, jamb1], z: [, half] } = HEICHAL.doorway;
  const [post, leaf, thick] = [0.5, 2.5, 0.125];
  const fold = jamb1 - post - leaf;
  const y: P2 = [FLOOR + 0.08, FLOOR + 19.92];
  for (const s of signs) {
    for (const x of [jamb0, jamb1 - post]) {
      // Nothing reaches past |z| = 4.75 (`HEICHAL.doorsArtzmita`), so 9.5 amos stay open. The gilding lies 0.02 in front of the post.
      // Bronze shaft runs strictly between the gilded foot [0, 0.7] and head [19.4, 20] collars so zero end-cap coplanar overlap occurs.
      kit.box('inBronze', x, x + post, FLOOR + 0.7, FLOOR + 19.4, ...side(s, 4.77, half));
      // Gilded foot, head and bands.
      for (const [y0, y1] of [[0, 0.7], [6.5, 6.8], [13.2, 13.5], [19.4, 20]] as const) kit.box('inGold', x - 0.03, x + post + 0.03, FLOOR + y0, FLOOR + y1, ...side(s, 4.75, half));
    }
    // Each door: where it hangs on its post, and which way it runs from there to the fold.
    for (const [hinge, shift] of [[jamb1 - post, 0.6], [jamb0 + post, -0.6]] as const) {
      const outer = hinge > fold;
      const a: P2 = outer ? [fold + 0.02, hinge - 0.02] : [hinge + 0.02, fold - 0.02];
      // The leaf that hangs on the post lies against the jamb and shows its edges. The one folded over it shows its carved face.
      kit.slab('inGold', 'x', a, y, [s * half, s * (half - thick + 0.012)]);
      doorLeaf(kit, 'x', a, y, s * (half - thick), -s, thick, {
        frame: 'inGold', panel: 'inSatin', boss: 'bossIn', ring: 'ringIn', free: outer ? 1 : 0, carved: { palm: 'palmIn', flower: 'rosetteIn' },
      });
      // Hinge knuckles: plates from leaf to post, and round barrels from leaf to leaf at the fold. Those of the two doors stand at different heights.
      for (const k of bays(y[0], y[1], 4)) {
        const middle = k + shift;
        kit.box('inGold', hinge - 0.07, hinge + 0.07, middle - 0.5, middle + 0.5, ...side(s, half - thick - 0.02, half));
        const [x, z] = [fold + (outer ? 0.08 : -0.08), s * (half - thick * 2)];
        for (const [r, y0, y1] of [[0.075, -0.5, 0.5], [0.095, -0.5, -0.42], [0.095, -0.18, -0.14], [0.095, 0.14, 0.18], [0.095, 0.42, 0.5]] as const) {
          kit.add('inBronze', new THREE.CylinderGeometry(r, r, y1 - y0, 12).translate(x, middle + (y0 + y1) / 2, z));
        }
      }
    }
  }
}

function buildUlam(kit: Kit): void {
  const [x0, x1] = ULAM.interior.x;
  // Marble floor with the open stream. The water comes out from under the threshold (Yechezkel 47:1).
  for (const [a, b, z] of [[x0, x1, 10], [x1, FACE, 7]] as const) {
    for (const s of signs) kit.box('inKachal', a, b, FLOOR - 0.6, FLOOR, ...side(s, z - 0.8, z));
    kit.box('inShish', a, b, FLOOR - 0.6, FLOOR, -z + 0.8, STAIR_SLOT[0]);
    kit.box('inShish', a, b, FLOOR - 0.6, FLOOR, STAIR_SLOT[1], z - 0.8);
  }
  // Raised marble stream bed runs continuously from the Heichal threshold (x = -69, Yechezkel 47:1) through the Ulam.
  kit.box('inShish', -69, x0, FLOOR - 0.55, FLOOR - 0.26, ...STAIR_SLOT);
  kit.box('inShish', x0, FACE, FLOOR - 0.55, FLOOR - 0.26, ...STAIR_SLOT);
  // Cool blue-grey inner channel liner just above the cream bed prevents warm fill light from turning shallow water brown.
  kit.quad('inKachal', [[-69, FLOOR - 0.24, STAIR_SLOT[0]], [FACE, FLOOR - 0.24, STAIR_SLOT[0]],
    [FACE, FLOOR - 0.24, STAIR_SLOT[1]], [-69, FLOOR - 0.24, STAIR_SLOT[1]]], [x0 + 4, FLOOR + 2, 3]);

  const [doorA, doorY]: [P2, P2] = [[BEIS_HACHALIFOS[0]!.door.x[0], BEIS_HACHALIFOS[0]!.door.x[1]], [BEIS_HACHALIFOS[0]!.door.y[0], BEIS_HACHALIFOS[0]!.door.y[1]]];
  const chalifos: Opening[] = [{ a: doorA, y: doorY }];
  /** The run of the wall on both sides of the door of Beis HaChalifos. */
  const beside: P2[] = [[x0, doorA[0] - 0.35], [doorA[1] + 0.35, x1]];
  for (const s of signs) {
    const t = side(s, 10, 10.3);
    const face = s * 10;
    kit.wall('inShish', 'x', [x0, x1], [FLOOR - 0.6, FLOOR + 4], t, chalifos);
    kit.wall('inWave', 'x', [x0, x1], [FLOOR + 4, FLOOR + 24], t, chalifos, { from: [0, FLOOR + 4, 0] });
    kit.slab('inRelief', 'x', [x0, x1], [FLOOR + 24, FLOOR + 30], t, { from: [x0, FLOOR + 24, 0] });
    kit.wall('inShish', 'x', [x0, x1], [FLOOR + 30, FLOOR + 40], t, ATAROS_WINDOWS.map((x): Opening => ({ a: [x - 1, x + 1], y: ATAROS_SILL })));
    for (const a of beside) kit.mould('inGold', 'x', a, face, -s, FLOOR, plinth(1.2, 0.3));
    for (const a of beside) kit.mould('inGold', 'x', a, face, -s, FLOOR + 3.8, fillet(0.45, 0.26));
    for (const y of [FLOOR + 23.8, FLOOR + 30]) kit.mould('inGold', 'x', [x0, x1], face, -s, y, fillet(0.45, 0.26));
    kit.mould('inGold', 'x', [x0, x1], face, -s, FLOOR + 36.9, cornice(2, 1));
  }

  // West wall: the gold-plated portal of the Heichal.
  const [jamb0, jamb1] = HEICHAL.doorway.x;
  for (const s of signs) kit.box('inRelief', jamb0, jamb1, FLOOR - 0.6, FLOOR + 20, ...side(s, 5, 10.3), { from: [jamb1, FLOOR, 0] });
  kit.box('inRelief', jamb0, jamb1, FLOOR + 20, FLOOR + 40.6, -10.3, 10.3, { from: [jamb1, FLOOR, 0] });
  kit.about('heichal_doors', () => {
    doorFrame(kit, jamb1, 1, 1.3);
    kit.mould('inGold', 'z', [-6.3, 6.3], jamb1, 1, FLOOR + 20.95, cornice(0.65, 0.5));
    doorFrame(kit, jamb0, -1, 0.9);
    kit.mould('inGold', 'z', [-6.3, 6.3], jamb0, -1, FLOOR + 20.9, cornice(0.7, 0.6));
  });
  kit.mould('inGold', 'z', [-10, 10], jamb1, 1, FLOOR + 36.9, cornice(2, 1));
  // Heichal threshold (miftan): solid on [-72, -69], split around the emerging spring channel on [-69, -66] (Yechezkel 47:1).
  kit.box('inShish', jamb0, -69, FLOOR - 0.6, FLOOR, -5, 5);
  kit.box('inShish', -69, jamb1, FLOOR - 0.6, FLOOR, -5, STAIR_SLOT[0]);
  kit.box('inShish', -69, jamb1, FLOOR - 0.6, FLOOR, STAIR_SLOT[1], 5);

  // The Tanna Kamma's four leaves. R' Yehudah's eight are a Shittah variant: see `buildArtzmitaDoors`.
  kit.about('heichal_doors', () => kit.variant(HEICHAL_DOOR_GROUPS.tanna_kamma, () => {
    // "The whole House was overlaid with gold, except behind the doors" (Middos 4:1): plain dressed stone behind the inner pair.
    const bare = 0.05;
    kit.variant(HEICHAL_DOOR_GROUPS.bareWall, () => {
      const joint = 0.04;
      const courses = 8;
      const rise = 20 / courses;
      for (const s of signs) {
        // The edge by the doorway stands behind the gold frame, and the stones are set into the backing.
        kit.slab('limestone', 'z', side(s, 5.05, 10), [FLOOR, FLOOR + 20], [jamb0, jamb0 - bare * 0.5]);
        for (const i of range(courses)) {
          const y: P2 = [FLOOR + i * rise + joint / 2, FLOOR + (i + 1) * rise - joint / 2];
          // Whole stones and half stones by turns, with a fine drafted joint.
          const cuts = i % 2 ? [5, 7.5, 10] : [5, 6.25, 8.75, 10];
          for (let k = 0; k + 1 < cuts.length; k++) kit.slab('limestone', 'z', side(s, cuts[k]! + joint / 2, cuts[k + 1]! - joint / 2), y, [jamb0 - bare * 0.25, jamb0 - bare]);
        }
      }
    });
    // Double doors: the outer pair stands in the thickness of the wall, the inner pair lies against it (Middos 4:1).
    HEICHAL.doors.forEach(({ x, y, z }, i) => {
      const s = Math.sign(z[0]);
      // Cedar overlaid with gold (Middos 4:1; I Melachim 6:32, 35): burnished stiles, a satin field and carved panels.
      const look0 = { frame: 'inGold', panel: 'inSatin', boss: 'bossIn', ring: 'ringIn', carved: { palm: 'palmIn', flower: 'rosetteIn' } } as const;
      const height: P2 = [y[0] + 0.08, y[1] - 0.08];
      if (i % 2 === 0) doorLeaf(kit, 'x', [x[0] + 0.03, x[1] - 0.03], height, s * 5, -s, 0.25, { ...look0, free: 1 });
      else doorLeaf(kit, 'z', [z[0] + (s > 0 ? 0.95 : 0.1), z[1] - (s > 0 ? 0.1 : 0.95)], height, x[1] - bare, -1, 0.25 - bare, { ...look0, free: s > 0 ? 1 : 0 });
    });
  }));

  kit.roof(() => kit.about('lebanon_cedar', () => {
    kit.coffers('inCedar', 'inGold', [x0, x1, -10, 10], FLOOR + 38.9, FLOOR + 39.98, 4, 7, 0.7);
    // Klonsaos: cedar beams from the wall of the Heichal to the wall of the Ulam, so that it should not lean (Middos 3:8).
    for (const s of signs) for (const y of KLONSAOS) klonsa(kit, [x0, x1], y, s * 8.6);
  }));
  kit.about('amaltraos_klonsaos', () => ulamChainsAndAtaros(kit));
  kit.about('yachin_boaz', () => {
    for (const { position, name } of ULAM.pillars) buildPillar(kit, position, name === 'Yachin' ? 0 : 1);
  });
  kit.about('golden_vine', () => buildVine(kit));
}

/**
 * Middos 3:8: chains of gold fixed in the ceiling of the Ulam, by which the young Kohanim climbed to see the crowns, and
 * the crowns in the windows (Zecharyah 6:14 names four: of Chelem, Tuviyah, Yedayah and Chen). One chain hangs in
 * front of each window, clear of the klonsaos.
 */
function ulamChainsAndAtaros(kit: Kit): void {
  const link = [0, Math.PI / 2].map(yaw => new THREE.TorusGeometry(0.13, 0.03, 4, 8).scale(1, 1.45, 1).rotateY(yaw));
  const chain = new IndexedGeometryBuilder();
  const placement = new THREE.Matrix4();
  for (const s of signs) {
    for (const x of ATAROS_WINDOWS) {
      const [y0, y1] = ATAROS_SILL;
      const back = s * (10.3 + ATAROS_DEPTH);
      // The window: gold reveals, a blue ground at the back, and a sill that juts out to carry the crown.
      // The plates stand 0.02 proud of the stone that they cover.
      kit.slab('inGold', 'x', [x - 1, x + 1], [y0 - 0.12, y0 + 0.02], [s * 10.3, back]);
      kit.slab('inGold', 'x', [x - 1, x + 1], [y1 - 0.02, y1 + 0.12], [s * 10.3, back]);
      for (const e of signs) kit.slab('inGold', 'x', [x + e * 1 - (e > 0 ? 0.12 : 0), x + e * 1 + (e < 0 ? 0.12 : 0)], [y0, y1], [s * 10.3, back]);
      kit.slab('inKachal', 'x', [x - 1, x + 1], [y0, y1], [back - s * 0.02, back - s * 0.08]);
      kit.slab('inGold', 'x', [x - 1.25, x + 1.25], [y0 - 0.3, y0 - 0.05], [s * 9.8, s * 10.25]);
      kit.mould('inGold', 'x', [x - 1.3, x + 1.3], s * 10, -s, y1 + 0.12, cornice(0.4, 0.3));
      // The crown: a band with a beaded rim, rising in points.
      const cz = s * (10.3 + ATAROS_DEPTH / 2);
      kit.stamp('inGold', 'ataros-outer', () => new THREE.CylinderGeometry(0.46, 0.4, 0.42, 24, 1, true), [x, y0 + 0.21, cz]);
      kit.stamp('inGold', 'ataros-inner', () => new THREE.CylinderGeometry(0.4, 0.46, 0.42, 24, 1, true).scale(-1, 1, 1), [x, y0 + 0.21, cz]);
      for (const h of [0.02, 0.4]) kit.stamp('inGold', 'ataros-rim-' + h, () => new THREE.TorusGeometry(0.44 + h * 0.05, 0.035, 5, 24).rotateX(Math.PI / 2), [x, y0 + h, cz]);
      for (const i of range(8)) {
        const a = (i / 8) * Math.PI * 2;
        kit.stamp('inGold', 'ataros-point', () => new THREE.ConeGeometry(0.07, 0.36, 6), [x + Math.cos(a) * 0.45, y0 + 0.6, cz + Math.sin(a) * 0.45]);
        kit.stamp('inGold', 'ataros-bead', () => new THREE.SphereGeometry(0.05, 8, 6), [x + Math.cos(a) * 0.45, y0 + 0.8, cz + Math.sin(a) * 0.45]);
      }
      // The chain, of oval links turned alternately, from the ceiling down to where a man can reach it.
      // It hangs between the Ulam tables (|z| ≥ 6.5) and the middle of the hall.
      const top = ULAM.interior.y[1] - 1.1;
      const bottom = FLOOR + 3;
      const pitch = 0.3;
      const cx = x;
      const chainZ = s * 5.6;
      kit.stamp('inGold', 'chain-socket', () => new THREE.CylinderGeometry(0.22, 0.3, 0.2, 12), [cx, top + 0.07, chainZ]); // its foot hangs just below the beams
      chain.reset();
      for (let i = 0, y = top - 0.12; y > bottom; i++, y -= pitch) {
        chain.addTemplate(link[i % 2]!, placement.makeTranslation(cx, y, chainZ));
      }
      kit.add('inGold', chain.build());
    }
  }
  for (const g of link) g.dispose();
}

/**
 * Beis HaChalifos (Middos 4:7): a room in each wing of the Ulam, where the knives were stored. A gilded door in the side
 * of the Ulam opens on a passage through the thick wall, with a bank of recessed chalonos on the far wall.
 */
function buildBeisHaChalifos(kit: Kit): void {
  for (const { door, passage, room } of BEIS_HACHALIFOS) {
    const s = Math.sign(room.z[0]);
    // The gilded frame of the door, on the face of the Ulam.
    const [a0, a1] = door.x;
    const [, top] = door.y;
    for (const x of [a0 - 0.35, a1]) kit.slab('inGold', 'x', [x, x + 0.35], [FLOOR, top + 0.35], side(s, 9.85, 10));
    kit.slab('inGold', 'x', [a0 - 0.35, a1 + 0.35], [top, top + 0.35], side(s, 9.85, 10));
    kit.mould('inGold', 'x', [a0 - 0.55, a1 + 0.55], s * 10, -s, top + 0.35, cornice(0.5, 0.35));
    // A stone threshold and a marble floor through the passage and the room.
    kit.box('inShish', a0, a1, FLOOR - 0.05, FLOOR + 0.04, ...side(s, 9.9, 10.4));
    kit.box('inKachal', passage.x[0] + 0.3, passage.x[1] - 0.3, FLOOR, FLOOR + 0.02, ...side(s, 10.4, Math.min(...room.z.map(Math.abs))));
    kit.box('inKachal', room.x[0] + 0.3, room.x[1] - 0.3, FLOOR, FLOOR + 0.02, Math.min(...room.z) + 0.3, Math.max(...room.z) - 0.3);
    chalifosWall(kit, 'bayis_shlishi', (room.x[0] + room.x[1]) / 2, FLOOR, s * Math.max(...room.z.map(Math.abs)));
  }
}

/** Yachin or Boaz (I Melachim 7:15–22): pedestal, fluted bronze shaft, network with pomegranates, lily capital. */
function buildPillar(kit: Kit, [px, py, pz]: P3, seed: number): void {
  const { radius, shaft, capital } = ULAM.pillars[0]!;
  kit.within([px, py, pz], 0, () => {
    const r = radius;
    const turned = (mat: Mat, profile: readonly P2[], n = 40) => kit.add(mat, lathe(profile, n, 5, 1), { ownUV: true });
    kit.box('inGold', -2.15, 2.15, 0, 0.5, -2.15, 2.15);
    kit.box('inBronze', -2.05, 2.05, 0.5, 1, -2.05, 2.05);
    turned('inGold', [[2.02, 1], [2.12, 1.12], [2.12, 1.3], [2.0, 1.42], [1.9, 1.5], [1.94, 1.62], [1.94, 1.74], [1.86, 1.84], [r * 0.96, 1.95]]);
    kit.add('inBronze', flutedShaft(r * 0.96, 1.9, shaft, 24, 0.09, 0.9), { ownUV: true });
    // Necking and the bowl under the lilies.
    turned('inGold', [[r * 0.86, shaft - 0.5], [1.9, shaft - 0.4], [1.9, shaft - 0.15], [r * 0.88, shaft]]);
    turned('inBronze', [[r * 0.86, shaft], [1.62, shaft + 0.3], [1.95, shaft + 1], [2.02, shaft + 1.7], [1.86, shaft + 2.3], [1.62, shaft + 2.6], [1.5, shaft + 3.2], [1.6, shaft + 4.1], [1.75, shaft + capital - 0.15], [0, shaft + capital - 0.1]]);
    // Network of chains over the bowl, and two rows of pomegranates.
    for (const turn of signs) {
      for (const i of range(16)) {
        const a0 = (i / 16) * Math.PI * 2;
        rod(kit, 'inGold', range(7).map((k): P3 => {
          const t = k / 6;
          const a = a0 + turn * t * 0.75;
          const R = 1.78 + 0.3 * Math.sin(Math.PI * (0.15 + t * 0.75));
          return [Math.cos(a) * R, shaft + 0.35 + t * 2, Math.sin(a) * R];
        }), 0.045, 8, 4);
      }
    }
    // Two rows of 100 bronze/gold pomegranates each = 200 per pillar (I Melachim 7:20, 42; II Divrei HaYamim 3:16).
    for (const [h, n, R] of [[0.22, 100, 1.86], [2.5, 100, 1.9]] as const) {
      for (const i of range(n)) {
        const a = ((i + seed * 0.5) / n) * Math.PI * 2;
        kit.put('pomegranate', [Math.cos(a) * R, shaft + h, Math.sin(a) * R], { s: 0.085 });
      }
    }
    // Lily petals in two rings, opening outwards.
    for (const [n, base, high, reach, turn] of [[12, 2.6, 2.1, 0.62, 0], [12, 2.75, 2.2, 0.36, 0.5]] as const) {
      const points: number[] = [];
      for (const i of range(n)) {
        const a = ((i + turn) / n) * Math.PI * 2;
        const c = Math.cos(a);
        const d = Math.sin(a);
        points.push(...blade((t) => {
          const R = 1.55 + reach * Math.pow(t, 2.4);
          return [c * R, shaft + base + high * Math.sin(t * Math.PI * 0.53), d * R];
        }, (t) => 0.42 * Math.pow(Math.sin(Math.PI * (0.2 + t * 0.78)), 0.75), () => [-d, 0, c], [c, 0.2, d], 0.09, 8));
      }
      kit.add('inGold', fromTriangles(points, false), { tile: [0.8, 0.8] });
    }
  });
}

/**
 * Monumental golden vine over the portal, trained over cedar/gold poles (Middos 3:8; Josephus War 5.5.4).
 * Hanging golden grape clusters are scaled toward man-tall proportions (~2.6–3.4 amos) while keeping
 * instanced ornament batches with zero extra draw calls.
 */
function buildVine(kit: Kit): void {
  const [x, y] = GOLDEN_VINE.position;
  const half = GOLDEN_VINE.size[2] / 2;
  const post = half + 0.9;
  const rand = seededRandom(3808);
  const about = (middle: number, spread: number) => middle + (rand() - 0.5) * spread;
  /** A leaf beside a stem. `turn` is the way that its tip points: 0 is down, and a positive turn is towards the north. */
  const leaf = (p: P3, size: number, turn: number) => kit.put('leaf', [0, 0, 0], {
    matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(about(0, 0.5), about(Math.PI / 2, 0.8), turn, 'YXZ')).setPosition(...p), s: size,
  });
  const grapes = (p: P3, widthScale: number, heightScale = widthScale * 1.42) => kit.put('grapes', p, {
    ry: about(Math.PI / 2, 0.7),
    s: [about(widthScale, 0.14), about(heightScale, 0.18), about(widthScale, 0.14)],
  });

  for (const high of [FLOOR + 22.35, FLOOR + 25.15]) rod(kit, 'inCarved', [[x - 0.14, high, -post - 0.45], [x - 0.14, high, 0], [x - 0.14, high, post + 0.45]], 0.12, 2, 6);
  for (const s of signs) {
    rod(kit, 'inCarved', [[x, FLOOR, s * post], [x, FLOOR + 10, s * post], [x, FLOOR + 25.8, s * post]], 0.18, 4, 8);
    kit.box('inCarved', x - 0.34, x + 0.34, FLOOR, FLOOR + 0.55, s * post - 0.34, s * post + 0.34);
    // Stem winding up the post, with fuller golden leaves and monumental man-tall side clusters.
    const climb = (t: number): P3 => {
      const a = t * Math.PI * 2 * 6 + (s > 0 ? 0 : Math.PI);
      return [x + Math.cos(a) * 0.28, lerp(FLOOR + 0.4, FLOOR + 23, t), s * post + Math.sin(a) * 0.30];
    };
    rod(kit, 'inCarved', range(37).map((i) => climb(i / 36)), 0.115, 84, 5);
    for (const i of range(20)) {
      const [, high, z] = climb((i + 1.2) / 21.5);
      const k = i % 2 ? 1 : -1;
      leaf([x + 0.36, high, z + k * 0.22], about(0.64, 0.14), -k * about(1.1, 0.5));
    }
    grapes([x + 0.26, FLOOR + 11.6, s * (post - 0.45)], 1.45, 2.15);
    grapes([x + 0.26, FLOOR + 16.8, s * (post + 0.38)], 1.52, 2.25);
    grapes([x + 0.28, FLOOR + 21.4, s * (post - 0.55)], 1.55, 2.25);
  }
  // Three rich stems weave across the lintel; monumental golden clusters hang dramatically above the doorway.
  for (const [base, rise, waves, phase, thick, bunches, wScale, hScale] of [
    [FLOOR + 22.55, 0.42, 2.5, 0.4, 0.18, 7, 1.42, 2.02],
    [FLOOR + 23.95, 0.52, 3, 1.9, 0.15, 6, 1.24, 1.74],
    [FLOOR + 25.15, 0.36, 2, 3.6, 0.12, 4, 1.08, 1.48],
  ] as const) {
    const stem = (t: number): P3 => {
      const a = t * Math.PI * 2 * waves + phase;
      return [x + 0.08 + Math.cos(a * 1.3) * 0.15, base + Math.sin(a) * rise + 0.45 * Math.sin(Math.PI * t), lerp(-post, post, t)];
    };
    rod(kit, 'inCarved', range(29).map((i) => stem(i / 28)), thick, 60, 6);
    for (const i of range(32)) {
      const [sx, sy, sz] = stem((i + 0.5) / 32);
      const up = i % 2 === 0;
      leaf([sx + about(0.26, 0.12), sy + (up ? 0.32 : -0.22), sz], about(0.68, 0.16), up ? Math.PI + about(0, 1.1) : about(0, 1.2));
    }
    for (const t of bays(0.05, 0.95, bunches)) {
      const [sx, sy, sz] = stem(t);
      grapes([sx + 0.25, sy - 0.04, sz], wScale, hScale);
    }
    // Curled tendrils.
    for (const i of range(5)) {
      const [sx, sy, sz] = stem((i + 0.35) / 5);
      rod(kit, 'inCarved', range(13).map((k): P3 => {
        const a = k * 0.85;
        const r = 0.36 * (1 - k / 15);
        return [sx + 0.28, sy + 0.44 + Math.sin(a) * r, sz + 0.32 + Math.cos(a) * r];
      }), 0.038, 22, 3);
    }
  }
  kit.mould('inCarved', 'z', [-half - 1.5, half + 1.5], HEICHAL.doorway.x[1], 1, y + 6.1, fillet(0.55, 0.44));
}

/**
 * The carved register of a room: in each bay two gold plaques of one Cheruv, one above the other, with a band of open
 * flowers (p'turei tzitzim, I Melachim 6:29) between them, and beside each plaque a palm on each post that has the width for
 * one. "A palm between cheruv and cheruv" (Yechezkel 41:18). A post is its middle and half the width that its palm may take, or 0.
 * The palm stands on the face of the post, `shaft` out from the wall. Its fronds reach past the post and in front of the frames, so a post is deeper than these.
 * Every plaque of a register has one size: the largest that fits its narrowest bay twice over, with the band between.
 */
function carvedRegister(kit: Kit, axis: Axis, posts: readonly P2[], [y0, y1]: P2, face: number, out: number, shaft: number, frame: Mat): void {
  const spot = (a: number, y: number, t: number): P3 => (axis === 'x' ? [a, y, face + out * t] : [face + out * t, y, a]);
  const ry = look(axis, out);
  const border = (mat: Mat, [a, b]: P2, [c, d]: P2, wide: number, deep: number) => {
    const t: P2 = [face - out * 0.02, face + out * deep];
    for (const u of [[a, a + wide], [b - wide, b]] as const) kit.slab(mat, axis, u, [c, d], t);
    for (const v of [[c, c + wide], [d - wide, d]] as const) kit.slab(mat, axis, [a + wide, b - wide], v, t);
  };
  // The plaque keeps clear of the palms, and of the inner border of the bay, which ends 0.95 from its post.
  const clear = (palm: number): number => Math.max(1.05, palm);
  const room = (i: number): P2 => [posts[i]![0] + clear(posts[i]![1]), posts[i + 1]![0] - clear(posts[i + 1]![1])];
  const free = Math.min(...posts.slice(1).map((_, i) => room(i)[1] - room(i)[0]));
  // Inside the inner border: two plaques in their mouldings, a little air, and at least this much band.
  const inner: P2 = [y0 + 0.47, y1 - 0.47];
  const [air, least] = [0.1, 0.9];
  const k = Math.min(
    (free - 2 * PLAQUE_REACH - 0.2) / CHERUV_SIZE.width,
    ((inner[1] - inner[0] - least - 4 * air) / 2 - 2 * PLAQUE_REACH) / CHERUV_SIZE.height);
  const tall = CHERUV_SIZE.height * k + 2 * PLAQUE_REACH;
  const plaques = [inner[0] + air + tall / 2, inner[1] - air - tall / 2];
  const band: P2 = [inner[0] + 2 * air + tall, inner[1] - 2 * air - tall];
  posts.forEach(([at, palm], i) => {
    if (palm) {
      kit.about('pure_gold_relief', () => {
        for (const y of [y0, (y0 + y1) / 2]) kit.put('palmIn', spot(at, y, shaft), { ry, s: [...palmFit(palm, (y1 - y0) * 0.45), 1] });
      });
    }
    const next = posts[i + 1];
    if (!next) return;
    const bay: P2 = [at + 0.5, next[0] - 0.5];
    border(frame, bay, [y0, y1], 0.36, 0.16);
    border('inGold', [bay[0] + 0.36, bay[1] - 0.36], [y0 + 0.36, y1 - 0.36], 0.09, 0.22);
    const [left, right] = room(i);
    const middle = (left + right) / 2;
    kit.about('pure_gold_relief', () => {
      // Each plaque stands a little proud of the wall, in a stepped gold moulding, and its face is the relief of the walls.
      for (const y of plaques) {
        const { face: picture, moulding } = cheruvPlaque(k);
        const where = spot(middle, y, 0.06);
        kit.fix('inRelief', picture, where, { ry });
        kit.add('inGold', moulding.applyMatrix4(standing(where, { ry })));
      }
      // The band: a burnished fillet above and below, and one or two rows of open flowers between them.
      const span: P2 = [bay[0] + 0.5, bay[1] - 0.5];
      for (const [v0, v1] of [[band[0], band[0] + 0.1], [band[1] - 0.1, band[1]]] as const) kit.slab('inGold', axis, span, [v0, v1], [face - out * 0.02, face + out * 0.16]);
      const open: P2 = [band[0] + 0.1, band[1] - 0.1];
      const lines = open[1] - open[0] > 1.5 ? 2 : 1;
      const r = Math.min(0.42, ((open[1] - open[0]) / lines) * 0.4);
      const count = Math.max(1, Math.floor((span[1] - span[0]) / (r * 2.6)));
      for (const v of bays(open[0], open[1], lines)) {
        for (const u of bays(span[0], span[1], count)) kit.put('rosetteIn', spot(u, v, 0.03), { ry, s: r });
      }
    });
  });
}

/** The carved register of both rooms, between the middles of its two borders. */
const CARVED: P2 = [FLOOR + 6.3, FLOOR + 17.7];

function buildHeichal(kit: Kit): void {
  const [x0, x1] = HEICHAL.interior.x;
  const rect: Rect = [x0, x1, -10, 10];
  goldFloor(kit, rect);
  for (const s of signs) {
    const face = s * 10;
    const windows = HEICHAL.windows.filter((b) => Math.sign(b.z[0] + b.z[1]) === s);
    // Gold relief in registers 6 amos high (41:17–20). One tall carved register stands between them at the height
    // of the door. Its cedar boards ("from the ground up to the windows", 41:16) are overlaid with gold like
    // the whole House (I Melachim 6:22), so no bare wood shows inside.
    kit.about('pure_gold_relief', () => {
      const registers = { from: [x1, FLOOR, 0] } as const;
      kit.slab('inRelief', 'x', [x0, x1], [FLOOR - 0.6, CARVED[0]], side(s, 10, 10.3), registers);
      kit.wall('inRelief', 'x', [x0, x1], [CARVED[1], FLOOR + 40.6], side(s, 10, 10.3), windows.map(({ x, y }) => ({ a: x, y })), registers);
    });
    const posts = [x0 + 0.7, ...range(4).map((i) => -104.5 + i * 8), x1 - 1.2];
    kit.about('pure_gold_relief', () => {
      kit.slab('inSatin', 'x', [x0, x1], CARVED, side(s, 10, 10.3), { from: [x0, CARVED[0], 0] });
      carvedRegister(kit, 'x', posts.map((x, i): P2 => [x, i === 0 ? 0 : i === 5 ? 0.85 : 1.38]), [CARVED[0] + 0.3, CARVED[1] - 0.3], face, -s, 0.28, 'inGold');
    });
    kit.about('clerestory_windows', () => {
      for (const { x, y } of windows) {
        const t: P2 = [face, face - s * 0.3];
        kit.slab('inGold', 'x', [x[0] - 0.4, x[0]], y, t);
        kit.slab('inGold', 'x', [x[1], x[1] + 0.4], y, t);
        kit.slab('inGold', 'x', [x[0] - 0.4, x[1] + 0.4], [y[1], y[1] + 0.4], t);
        kit.slab('inGold', 'x', [x[0] - 0.6, x[1] + 0.6], [y[0] - 0.5, y[0]], [face, face - s * 0.45]);
      }
    });
    kit.mould('inGold', 'x', [x0, x1 - 0.3], face, -s, FLOOR, plinth(1.4, 0.34, 0));
    for (const y of [...CARVED, FLOOR + 24]) {
      kit.mould('inGold', 'x', [x0, x1], face, -s, y - 0.3, fillet(0.6, 0.24));
      for (const x of bays(x0, x1, 24)) kit.put('rosetteIn', [x, y, face - s * 0.22], { ry: look('x', -s), s: 0.26 });
    }
    for (const x of posts) kit.pilaster('inGold', 'x', x, 1.15, [FLOOR + 1.3, FLOOR + 37.2], face, -s, 0.4);
  }
  for (const s of signs) kit.mould('inGold', 'z', side(s, 5.9, 10), x1, -1, FLOOR, plinth(1.4, 0.34));
  for (const s of signs) kit.mould('inGold', 'z', side(s, 5.95, 10), x1, -1, FLOOR + 24 - 0.3, fillet(0.6, 0.24));
  kit.ring('inGold', rect, FLOOR + 37.2 - 0.26, inwards(fillet(0.26, 0.32)));
  kit.ring('inGold', rect, FLOOR + 37.2, inwards(cornice(2.1, 1.1)));
  // Cedar beams and boards, all overlaid with gold (I Melachim 6:15, 22): satin in the hollows, burnished on the trim.
  kit.roof(() => kit.about('pure_gold_relief', () => kit.coffers('inSatin', 'inGold', rect, FLOOR + 39.2, FLOOR + 40.55, 10, 5, 0.8)));
}

function buildDevir(kit: Kit): void {
  const { interior, evenHashtiyah, trim } = KODESH_HAKODASHIM;
  const [x0, x1] = interior.x;
  const rect: Rect = [x0, x1, -10, 10];
  const ceiling = interior.y[1];

  // The two-amah partition with its doorway.
  const [p0, p1] = PARTITION.bounds.x;
  const gap = PARTITION.opening.z[1];
  const registers = { from: [p1, FLOOR, 0] } as const;
  for (const s of signs) {
    kit.box('inRelief', p0, p1, FLOOR - 0.6, FLOOR + 20, ...side(s, gap, 10.3), registers);
    kit.slab('inGold', 'x', [p0 - 0.04, p1 + 0.04], [FLOOR, FLOOR + 20], side(s, gap - 0.04, gap + 0.5));
  }
  kit.roof(() => kit.box('inRelief', p0, p1, FLOOR + 20, FLOOR + 40.6, -10.3, 10.3, registers));
  kit.box('inGold', p0, p1, FLOOR - 0.6, FLOOR, -gap, gap);
  devirDoors(kit, p1, gap - 0.04);
  // The deepest curtain folds leave 0.08 amah east of p1. The leaves fold west of it.
  for (const [offset, width, depth] of [[0, 0.22, 0.035], [0.22, 0.36, 0.05], [0.58, 0.14, 0.07]] as const) {
    const edge = gap + offset;
    const head = FLOOR + 20 + offset;
    for (const s of signs) {
      kit.chamferSlab('inGold', 'z', side(s, edge, edge + width), [FLOOR, head], [p1, p1 + depth], 0.025);
    }
    kit.chamferSlab('inGold', 'z', [-edge - width, edge + width], [head, head + width], [p1, p1 + depth], 0.025);
  }
  for (const s of signs) kit.mould('inGold', 'z', side(s, gap + 0.72, 10), p1, 1, FLOOR, plinth(1.4, 0.07));

  goldFloor(kit, rect);
  // The same registers as in the Heichal, and here the carved one is gold too: "He overlaid it with pure gold" (I Melachim 6:20).
  const posts = [-9.2, -3.27, 3.27, 9.2];
  for (const [axis, middle, face, out] of [['x', (x0 + x1) / 2, -10, 1], ['x', (x0 + x1) / 2, 10, -1], ['z', 0, x0, 1]] as const) {
    // The linings of the two sides close the corners behind the west wall.
    const along: P2 = axis === 'x' ? [middle - 10.3, x1] : [middle - 10, middle + 10];
    const through: P2 = [face, face - out * 0.3];
    const room: P2 = [middle - 10, middle + 10];
    kit.slab('inRelief', axis, along, [FLOOR - 0.6, CARVED[0]], through, { from: axis === 'x' ? [x1, FLOOR, 0] : [0, FLOOR, 0] });
    kit.slab('inSatin', axis, along, [CARVED[0], ceiling], through);
    kit.mould('inGold', axis, room, face, out, FLOOR, plinth(1.2, trim.plinth));
    kit.mould('inGold', axis, room, face, out, CARVED[0] - 0.3, fillet(0.6, 0.2));
    for (const a of posts) kit.pilaster('inGold', axis, middle + a, 1, [FLOOR + 1.2, FLOOR + 17.6], face, out, trim.post);
    carvedRegister(kit, axis, posts.map((a): P2 => [middle + a, Math.abs(a) < 5 ? 1.18 : 0]), [CARVED[0] + 0.3, FLOOR + 17.5], face, out, 0.265, 'inGold');
  }
  kit.ring('inGold', rect, FLOOR + 17.6 - 0.26, inwards(fillet(0.26, 0.32)));
  kit.ring('inGold', rect, FLOOR + 17.6, inwards(cornice(1.6, 0.8)));
  kit.roof(() => kit.coffers('inSatin', 'inGold', rect, FLOOR + 19.15, ceiling - 0.02, 8, 8, 0.5));

  kit.about('even_hashtiyah', () => buildFoundationStone(kit, evenHashtiyah));
  kit.about('paroches', () => {
    buildCurtain(kit, p1 + 0.42, 1);
    buildCurtain(kit, p0 - 0.42, -1);
  });
}

/**
 * The doors of the Devir (Yechezkel 41:23–24): two doors, each of two leaves that fold. Each leaf of 1.5 amos is
 * hinged to the next, and the two of each side lie folded back against the jamb, inside the thickness of the
 * partition. The doorway between them stays wholly open. `lining` is where the gold of the jamb faces the opening.
 */
function devirDoors(kit: Kit, p1: number, lining: number): void {
  const leaf = 1.5;
  const thick = 0.11;
  const a: P2 = [p1 - 0.02 - leaf, p1 - 0.02];
  const y: P2 = [FLOOR + 0.02, FLOOR + 19.92];
  for (const s of signs) {
    // The leaf against the jamb shows only its edges. The one folded over it shows its carved face.
    kit.slab('inGold', 'x', a, y, [s * lining, s * (lining - thick)]);
    doorLeaf(kit, 'x', a, y, s * (lining - thick), -s, thick, {
      frame: 'inGold', panel: 'inSatin', boss: 'bossIn', ring: 'ringIn', rows: 6, free: 1, carved: { palm: 'palmIn', flower: 'rosetteIn' },
    });
    // Hinge knuckles: leaf to jamb on the Heichal side, and leaf to leaf where they fold.
    for (const [x, z0, z1] of [[a[1] + 0.02, lining - thick, lining], [a[0], lining - thick * 2, lining]] as const) {
      for (const k of bays(y[0], y[1], 4)) kit.box('inGold', x - 0.07, x + 0.07, k - 0.5, k + 0.5, ...side(s, z0 - 0.02, z1));
    }
  }
}

/** Even HaShtiyah: natural rock rising from the floor, level on top where the Aron stands. */
function buildFoundationStone(kit: Kit, { x, y, z }: Bounds): void {
  const cx = (x[0] + x[1]) / 2;
  const cz = (z[0] + z[1]) / 2;
  const rx = (x[1] - x[0]) / 2;
  const rz = (z[1] - z[0]) / 2;
  const height = y[1] - y[0];
  const n = 36;
  const rings = [0, 0.3, 0.55, 0.7, 0.78, 0.85, 0.91, 0.96, 1];
  const point = (k: number, i: number): P3 => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Rounded rectangle, broken by uneven edges.
    const round = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25);
    const chip = 0.035 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 11 + 2) + 0.02 * Math.sin(a * 23);
    const edge = Math.max(0, (k - 0.74) / 0.26);
    const reach = k * round * (1 + (chip - 0.085) * edge);
    const ledge = 0.09 * Math.sin(a * 7 + k * 9) * edge * (1 - edge) * 4;
    const fall = Math.pow(edge, 1.7);
    return [cx + c * rx * reach, y[0] + height * Math.min(1, 1 - fall + ledge * 0.6), cz + s * rz * reach];
  };
  const points: number[] = [];
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < n; i++) {
      const a = point(rings[j]!, i);
      const b = point(rings[j + 1]!, i);
      const c = point(rings[j + 1]!, i + 1);
      const d = point(rings[j]!, i + 1);
      if (j > 0) points.push(...a, ...d, ...c);
      points.push(...a, ...c, ...b);
    }
  }
  kit.add('rock', fromTriangles(points, false), { tile: [1.4, 1.4] });
}

/**
 * Paroches on one side of the partition. The cloth is 20 × 20 amos, the same
 * shape as the picture, so the woven cheruvim keep their proportions. The two
 * halves meet at the top and are drawn back below, which leaves more than
 * 2 amos on each side of the middle free for the camera. The doubled curtain
 * follows Yoma 5:1; the opening itself is a film device.
 */
function buildCurtain(kit: Kit, x: number, out: number): void {
  const top = FLOOR + 19.75;
  const bottom = FLOOR + 0.06;
  const tie = FLOOR + 6.5;
  const inner = (y: number) => {
    const drawn = y < tie
      ? lerp(2.6, 3.3, THREE.MathUtils.smoothstep(y, bottom, tie))
      : 3.3 * (1 - THREE.MathUtils.smoothstep(y, tie, FLOOR + 17.4));
    return drawn + 0.02;
  };
  /** A point of the cloth: `u` 0 at the wall and 1 at the parting, `v` 0 at the hem and 1 at the rod. */
  const point = (s: number, u: number, v: number): P3 => {
    const y = lerp(bottom, top, v);
    const edge = inner(y);
    const gather = 1 - (9.85 - edge) / 9.85;
    const swing = Math.sin(v * 3.1 + s) * 0.25;
    // Where it is drawn back, the cloth bunches in deeper folds towards the parting, and the last fold there
    // rolls out into the room, away from the partition.
    const turn = THREE.MathUtils.smoothstep(u, 0.84, 1) * (0.35 + gather);
    const depth = (0.12 + gather * 0.34 * (0.5 + 0.5 * u)) * (1 + 0.55 * turn);
    const fold = Math.sin(u * Math.PI * 2 * 9 + swing) + 0.28 * Math.sin(u * Math.PI * 2 * 21 + v * 4 + s);
    // The partition stands 0.42 behind the rod. No fold may reach it.
    const off = Math.max(-0.34, fold * depth * 0.62) + turn * 0.2 * Math.sin(Math.PI * THREE.MathUtils.smoothstep(u, 0.9, 1));
    return [x + out * off, y, s * lerp(9.85, edge, u)];
  };
  // The 9 main and 21 secondary pleats run vertically. Spend the samples across
  // the weave, with rows at the tie and where the two halves come together.
  const columns = 54; // Six intervals per main pleat.
  const rows = [bottom, FLOOR + 3.3, tie, FLOOR + 8, FLOOR + 10, FLOOR + 13.9, FLOOR + 15.9, FLOOR + 17.4, top]
    .map(y => (y - bottom) / (top - bottom));
  const cloth = (s: number, nu: number, face: number): THREE.BufferGeometry => {
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const across = new THREE.Vector3(), up = new THREE.Vector3(), start = new THREE.Vector3();
    for (const v of rows) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const [px, py, pz] = point(s, u, v);
        position.push(px, py, pz);
        // Sample tangents on the smooth drape independently of the tessellation.
        across.set(...point(s, Math.min(1, u + 1 / 132), v)).sub(start.set(...point(s, Math.max(0, u - 1 / 132), v)));
        up.set(...point(s, u, Math.min(1, v + 1 / 28))).sub(start.set(...point(s, u, Math.max(0, v - 1 / 28))));
        across.cross(up).normalize().multiplyScalar(s * face);
        normal.push(across.x, across.y, across.z);
        // Flat cloth coordinates, read from left to right by someone facing the curtain.
        const flat = s * 10 * (1 - u);
        uv.push(0.5 - (face * flat) / 20, v);
      }
    }
    for (let j = 0; j + 1 < rows.length; j++) {
      for (let i = 0; i < nu; i++) {
        const p = j * (nu + 1) + i;
        const quad = s * face < 0 ? [p, p + nu + 2, p + 1, p, p + nu + 1, p + nu + 2] : [p, p + 1, p + nu + 2, p, p + nu + 2, p + nu + 1];
        index.push(...quad);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  };
  for (const s of signs) {
    // Identical folds, opposing winding at every level of detail.
    for (const face of signs) {
      kit.add(face > 0 ? 'paroches' : 'parochesBack', cloth(s, columns, face), {
        ownUV: true,
        coarse: [{ geometry: cloth(s, 36, face), error: 0.13 }, { geometry: cloth(s, 22, face), error: 0.28 }],
      });
    }
    // Roll the horizontal diamond band of the lion weave along both edges.
    for (const path of [
      range(columns + 1).map((i) => point(s, i / columns, 0)),
      rows.map((v) => point(s, 1, v)),
    ]) {
      const curve = new THREE.CatmullRomCurve3(path.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)));
      // Pin each ring to a cloth vertex. Equal arc-length resampling can leave gaps at the folds.
      curve.getUtoTmapping = (u) => u;
      const hem = new THREE.TubeGeometry(curve, path.length - 1, 0.075, 4);
      const uvs = hem.getAttribute('uv');
      for (let i = 0; i < uvs.count; i++) {
        uvs.setXY(i, uvs.getX(i), lerp(0.087, 0.134, uvs.getY(i)));
      }
      kit.add('paroches', hem, { ownUV: true });
    }

    // Gold cord that draws the half back, with its boss on the wall side.
    const cord = range(9).map((k): P3 => {
      const t = k / 8;
      return [x + out * 0.36, lerp(FLOOR + 8.2, tie - 0.2, t) - Math.sin(Math.PI * t) * 0.55, s * lerp(9.7, inner(tie) - 0.05, t)];
    });
    rod(kit, 'inGold', cord, 0.09, 40, 6);
    for (const z of bays(0.2, 9.8, 12)) kit.put('curtainRing', [x, top + 0.2, s * z], { s: [0.3, 0.34, 0.3] });
    // A post overlaid with gold, with burnished bands. Its finish follows the acacia posts of the Mishkan (Shemos 26:32), so no bare
    // wood shows. Like the gap and the tiebacks it only serves the view: the curtains of the Second Temple were folded back at opposite ends.
    kit.within([x + out * 0.16, FLOOR, s * 9.62], 0, () => {
      kit.add('inGold', lathe([[0.27, 0.7], [0.25, 19]], 16, 1, 6), { ownUV: true });
      for (const [h, r] of [[0, 0.36], [6.5, 0.31], [13, 0.31], [19, 0.36]] as const) {
        kit.add('inGold', lathe([[r * 0.86, h], [r, h + 0.1], [r, h + 0.6], [r * 0.86, h + 0.7]], 16, 2, 0.4), { ownUV: true });
      }
    });
  }
  rod(kit, 'inGold', [[x, top + 0.32, -9.95], [x, top + 0.32, 0], [x, top + 0.32, 9.95]], 0.16, 4, 12);
}

// ---------------------------------------------------------------------------
// The stream from the threshold to the Kidron valley
// ---------------------------------------------------------------------------

type Updater = (elapsed: number) => void;

/** Water stands this far above the paving where the court has a raised channel. */
const COURT_WATER = 0.09;
/** Edge of the square approach terrace, in amos: the retaining wall drops away beyond it. */
const TERRACE_EDGE = 279.2;
/** Edge of the existing Herodian Eastern Retaining Wall at z ≈ +10.2 amos. */
const HERODIAN_EAST_EDGE = 269.85;

interface WaterRow { north: P2; south: P2; y: number }

/** Where the stream leaves the eastern wall at `edge`, in amos: its line, the level of the sill under the fall, and half the width of its two piers. */
function streamOutlet(edge: number): { z: number; sill: number; half: number } {
  const { z } = reaches(257, edge - 2.6, () => 0).at(-1)!;
  const sill = terrainHeightAt((edge + 1.3) * AMAH + 2.4, z * AMAH) / AMAH + 0.22;
  return { z, sill, half: streamHalfWidth(edge) * 1.35 + 2.4 };
}

/** Rows across the stream, resampled so that no strip is longer than `stepLength`. */
function rowsOf(points: readonly Reach[], stepLength = 1.5): WaterRow[] {
  const [north, south] = banks(points.map((p) => ({ ...p, half: p.half - CLEARANCE })));
  const rows: WaterRow[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / stepLength));
    const mix = (line: P2[], t: number): P2 => [lerp(line[i]![0], line[i + 1]![0], t), lerp(line[i]![1], line[i + 1]![1], t)];
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      rows.push({ north: mix(north, t), south: mix(south, t), y: lerp(a.y, b.y, t) });
    }
  }
  return rows;
}

/** Ribbon of water in metres. UVs are metres across and metres along, so ripples keep their size. */
function waterGeometry(rows: readonly WaterRow[], level?: (x: number, z: number) => number): THREE.BufferGeometry {
  const around = 2;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  let along = 0;
  rows.forEach((row, j) => {
    const before = rows[j - 1];
    if (before) {
      along += AMAH * Math.hypot(
        (row.north[0] + row.south[0] - before.north[0] - before.south[0]) / 2, row.y - before.y,
        (row.north[1] + row.south[1] - before.north[1] - before.south[1]) / 2);
    }
    const width = AMAH * Math.hypot(row.south[0] - row.north[0], row.south[1] - row.north[1]);
    for (let i = 0; i <= around; i++) {
      const t = i / around;
      const x = AMAH * lerp(row.north[0], row.south[0], t);
      const z = AMAH * lerp(row.north[1], row.south[1], t);
      position.push(x, level ? level(x, z) : row.y * AMAH, z);
      uv.push((t - 0.5) * width, along);
      if (j > 0 && i > 0) {
        const p = j * (around + 1) + i;
        // Wind upward (+Y on horizontal reaches, +X east on waterfall) so FrontSide water never back-face culls.
        index.push(p - 1, p - around - 2, p, p, p - around - 2, p - around - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Marble kerbs on both sides of the water, with a shaded blue-grey stone bed beneath so the stream reads clearly across cream flagstones. */
function raisedChannel(kit: Kit, points: readonly Reach[], floor: number): void {
  const [north, south] = banks(points);
  const wide = points.map((p) => ({ ...p, half: p.half + 0.35 }));
  const [farNorth, farSouth] = banks(wide);
  for (let i = 0; i + 1 < points.length; i++) {
    for (const [near, far] of [[north, farNorth], [south, farSouth]] as const) {
      kit.prism('shish', [near[i]!, near[i + 1]!, far[i + 1]!, far[i]!], floor - 0.04, floor + 0.26, (x, z, y) => [x, y, z]);
    }
    kit.quad('kachal', [[north[i]![0], floor + 0.03, north[i]![1]], [north[i + 1]![0], floor + 0.03, north[i + 1]![1]],
      [south[i + 1]![0], floor + 0.03, south[i + 1]![1]], [south[i]![0], floor + 0.03, south[i]![1]]], [points[i]!.x, floor + 2, points[i]!.z]);
  }
}

/** Profile of a stream bank from the bed outwards: metres from the edge of the water, metres over it, and shade. */
const BANK = [[-0.3, -0.14, 0.42], [0.14, 0.03, 0.46], [0.5, 0.2, 0.74], [1.35, 0.14, 0.95], [2.7, -0.6, 1]] as const;

/** One row across the stream, in metres: the edges of the water, its level, and how far it still runs above ground (0..1). */
interface BankRow { north: P2; south: P2; y: number; rise: number }

/**
 * Bed and banks of rock along the stream, and a rim round the pool under the fall. The crest follows the water.
 * The foot goes under the lowest ground beside it, further out where the hillside falls away below the stream, so
 * the water runs in a channel on every slope and never as a ribbon on top of it.
 */
export function layStreamBanks(
  rows: readonly BankRow[],
  pool: { x: number; z: number; rx: number; rz: number; y: (x: number, z: number) => number },
  ground: { top: (x: number, z: number) => number; low: (x: number, z: number) => number } = { top: gradedTerrainHeightAt, low: polarGridMinHeightAt },
): ShadedFaces {
  const out = new ShadedFaces();
  interface Corner { p: P3; uv: P2; tint: P3 }
  const corner = (x: number, z: number, water: number, k: number, d: number, along: number, rise: number, seed: number, drop: number): Corner => {
    const [, over, shade] = BANK[k]!;
    const roll = latticeHash(seed, k * 13 + 5);
    let y = water + over;
    if (k >= 2) {
      const low = ground.low(x, z);
      if (k === 4) y = low - 0.6;
      else {
        const top = ground.top(x, z);
        const crest = Math.max(top + over, k === 2 ? water + over : lerp(top + over, water + over, drop > 0.4 ? 0.45 : 0));
        y = lerp(low - 0.6, crest + (roll - 0.4) * 0.22, rise);
      }
    }
    const tone = shade * (0.86 + latticeHash(seed + 7, k) * 0.14);
    return { p: [x, y, z], uv: [along / 3.4, d / 3.4], tint: [tone, tone * 0.97, tone * 0.91] };
  };
  const strip = (a: readonly Corner[], b: readonly Corner[], turn: number): void => {
    for (let k = 0; k + 1 < a.length; k++) {
      const [p, q, r, t] = [a[k]!, b[k]!, b[k + 1]!, a[k + 1]!];
      for (const tri of (k + turn) % 2 ? [[p, q, r], [p, r, t]] : [[p, q, t], [q, r, t]]) {
        out.face(tri.map((c) => c.p), tri.map((c) => c.uv), tri.map((c) => c.tint), [0, 1, 0]);
      }
    }
  };
  const inPool = (x: number, z: number): boolean => Math.hypot((x - pool.x) / pool.rx, (z - pool.z) / pool.rz) < 0.96;

  let along = 0;
  let before: Corner[][] | undefined;
  rows.forEach((row, j) => {
    const last = rows[j - 1];
    const cx = (row.north[0] + row.south[0]) / 2, cz = (row.north[1] + row.south[1]) / 2;
    if (last) along += Math.hypot(cx - (last.north[0] + last.south[0]) / 2, cz - (last.north[1] + last.south[1]) / 2);
    if (inPool(cx, cz)) return;
    const wide = Math.hypot(row.north[0] - row.south[0], row.north[1] - row.south[1]);
    // Small banks where the stream is small.
    const size = lerp(0.6, 1.15, smooth(wide, 1, 6));
    const here = ([[row.north, row.south, 1], [row.south, row.north, 2]] as const).map(([edge, other, bank]) => {
      const n: P2 = [(edge[0] - other[0]) / wide, (edge[1] - other[1]) / wide];
      const drop = Math.max(0, row.y - ground.low(edge[0] + n[0] * size * 2, edge[1] + n[1] * size * 2) - 0.5);
      return BANK.map(([o], k) => {
        const seed = j * 4 + bank;
        // The edge of the bank wanders slowly along the stream, with a little unevenness on every stone.
        const wander = k < 2 ? 0 : ((smoothNoise(along / 6.5 + k * 0.4, bank * 37) - 0.5) * 0.8 + (latticeHash(seed, k + 3) - 0.5) * 0.2) * o * size;
        const d = o * size + (k === 4 ? drop * 1.35 : k === 3 ? drop * 0.35 : 0) + wander;
        return corner(edge[0] + n[0] * d, edge[1] + n[1] * d, row.y, k, d, along, row.rise, seed, drop);
      });
    });
    if (before) {
      here.forEach((bank, b) => strip(before![b]!, bank, j));
      // The bed between the two banks.
      out.face(
        [before[0]![0]!.p, here[0]![0]!.p, here[1]![0]!.p, before[1]![0]!.p],
        [[along / 3.4 - 0.4, 0], [along / 3.4, 0], [along / 3.4, wide / 3.4], [along / 3.4 - 0.4, wide / 3.4]],
        [before[0]![0]!.tint, here[0]![0]!.tint, here[1]![0]!.tint, before[1]![0]!.tint], [0, 1, 0]);
    }
    before = here;
  });

  // The rim of the pool, open where the stream leaves it.
  const exit = rows.find((row) => !inPool((row.north[0] + row.south[0]) / 2, (row.north[1] + row.south[1]) / 2));
  const n = 26;
  let rim: Corner[] | undefined;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, seed = 9000 + (i % n) * 3;
    const u: P2 = [Math.cos(a), Math.sin(a)];
    const edge: P2 = [pool.x + u[0] * pool.rx, pool.z + u[1] * pool.rz];
    const gap = exit && Math.hypot(edge[0] - (exit.north[0] + exit.south[0]) / 2, edge[1] - (exit.north[1] + exit.south[1]) / 2)
      < Math.hypot(exit.north[0] - exit.south[0], exit.north[1] - exit.south[1]) * 0.62;
    if (gap) { rim = undefined; continue; }
    const water = pool.y(edge[0], edge[1]);
    const here = BANK.map(([o], k) => {
      const d = o * 0.62 + (k < 2 ? 0 : (latticeHash(seed, k) - 0.5) * 0.2 * k);
      return corner(edge[0] + u[0] * d, edge[1] + u[1] * d, water, k, d, (i / n) * 9, 1, seed, 0);
    });
    if (rim) strip(rim, here, i);
    rim = here;
  }
  return out;
}

function buildStream(kit: Kit, group: THREE.Group, makeArea: AreaBuilder, bedrock: THREE.Material, court: readonly Reach[]): Updater[] {
  const calm = createPropheticWaterMaterial({ scale: [3.4, 2.4], flow: [0, 0.55], ripple: 0.26, foam: 0.14, clarity: 0.48, shallowColor: '#48b8b8', doubleSide: false, noPointLights: true, floorColor: '#1f5a60' });
  const ulamWater = createPropheticWaterMaterial({ scale: [3.6, 2.2], flow: [0, 0.85], ripple: 0.32, foam: 0.36, clarity: 0.50, deepColor: '#0e8e9e', shallowColor: '#5cf0ea', doubleSide: false, noPointLights: true, floorColor: '#1b6d78' });
  const rapid = createPropheticWaterMaterial({ scale: [5, 1.5], flow: [0, 1.9], ripple: 0.42, foam: 0.80, clarity: 0.68, deepColor: '#1c9aa8', shallowColor: '#c4f8f4', doubleSide: true, noPointLights: true, floorColor: '#267882' });
  const river = createPropheticWaterMaterial({ scale: [1.1, 0.6], flow: [0, 1.5], ripple: 0.34, foam: 0.35, clarity: 0.56, doubleSide: false, noPointLights: true, floorColor: '#1d4d52' });
  // Reaches that flow alike are one sheet. The eye meets the water once, so one pass shows both of its sides.
  const sheets = [['still', calm], ['ulam', ulamWater], ['falling', rapid], ['river', river]] as const;
  const laid = new Map<THREE.Material, THREE.BufferGeometry[]>(sheets.map(([, material]) => [material, []]));
  const lay = (geometry: THREE.BufferGeometry, material: THREE.Material) => laid.get(material)!.push(geometry);

  // From beneath the Heichal threshold (x = -69..-66, Yechezkel 47:1), through the Ulam, stepping cleanly down ULAM_STEP_TREADS, across the Azarah and inner gate.
  lay(waterGeometry(rowsOf(reaches(-69, -66, () => FLOOR - 0.08))), ulamWater);
  lay(waterGeometry(rowsOf(reaches(-66, -50, () => FLOOR - 0.08))), ulamWater);
  const stairWater: Reach[] = [];
  for (let i = ULAM.stairs.length - 1; i >= 0; i--) {
    const stepBox = ULAM.stairs[i]!;
    const top = Math.min(FLOOR - 0.08, stepBox.y[1] - 0.06);
    const xStart = stairWater.length ? Math.max(stairWater.at(-1)!.x + 0.02, stepBox.x[0]) : stepBox.x[0];
    const xEnd = Math.max(xStart + 0.02, stepBox.x[1] - 0.02);
    stairWater.push({ x: xStart, y: top, z: 3, half: streamHalfWidth(xStart) });
    stairWater.push({ x: xEnd, y: top - 0.02, z: 3, half: streamHalfWidth(xEnd) });
  }
  const footX = Math.max(stairWater.at(-1)!.x + 0.02, STAIR_FOOT);
  stairWater.push({ x: footX, y: 3.86, z: 3, half: streamHalfWidth(footX) });
  lay(waterGeometry(rowsOf(stairWater)), ulamWater);
  lay(waterGeometry(rowsOf(reaches(STAIR_FOOT, 100, (_, y) => Math.min(y, 3.86)))), calm);
  lay(waterGeometry(rowsOf(reaches(100, 108, (x) => lerp(3.8, COURT_WATER, (x - 100) / 8)))), rapid);

  lay(waterGeometry(rowsOf(court)), calm);
  lay(waterGeometry(rowsOf(reaches(250, 257, (x) => lerp(COURT_WATER, -3.5 + COURT_WATER, (x - 250) / 7)))), rapid);

  const addWaterMesh = (target: THREE.Group, name: string, geometry: THREE.BufferGeometry, material: THREE.Material): void => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    tagSource(mesh, 'prophetic_spring');
    mesh.receiveShadow = true;
    mesh.userData.shadowWidth = NO_SHADOW;
    mesh.renderOrder = 5;
    target.add(mesh);
  };

  // Build one toggleable Eastern Wall sluice + waterfall per mount mode (Herodian Eastern Wall vs Square Terrace).
  const buildOutlet = (name: string, edge: number, initialVisible: boolean): { landing: number; zs: number; half: number } => {
    const terrace = reaches(257, edge - 2.6, () => -3.5 + COURT_WATER);
    const { z: zs } = terrace.at(-1)!;
    const half = streamHalfWidth(edge);
    const x0 = edge - 2.6;
    const x1 = edge + 0.6;
    const start = (x1 + 0.7) * AMAH;
    const brink = (-3.5 + COURT_WATER) * AMAH;
    const foot = terrainHeightAt(start + 2.4, zs * AMAH);
    const fallX = (drop: number) => start + Math.min(0.55, Math.sqrt(Math.max(0, drop)) * 0.4) + drop * 0.075;
    // It goes on under the ground, because the hill lies lower beside the Temple when the amah is longer.
    const fall: WaterRow[] = [-0.35, ...range(48).map((i) => (i / 47) * (brink - foot + 8.5))].map((drop) => {
      const x = (drop < 0 ? start + drop : fallX(drop)) / AMAH;
      const y = (brink - Math.max(0, drop)) / AMAH;
      return { north: [x, zs - half * (1 + Math.max(0, drop) * 0.012)], south: [x, zs + half * (1 + Math.max(0, drop) * 0.012)], y };
    });

    const footAmah = foot / AMAH;
    const outlet = makeArea(name, 'prophetic_spring', (oKit) => {
      raisedChannel(oKit, terrace, -3.5);
      oKit.box('limestone', x0, x1, -3.45, 0.4, zs - half - 1.2, zs + half + 1.2); // stands on the backing below
      oKit.ring('shish', [x0, x1, zs - half - 1.2, zs + half + 1.2], -0.3, cornice(0.8, 0.35));
      // Grounded stone culvert backing & hillside cascade apron anchoring the East Retaining Wall outlet to the terrain.
      const wingIn = half * 1.35 + 0.6;
      const wingOut = half * 1.35 + 2.4;
      oKit.box('limestone', x0, x1 + 0.55, footAmah - 2.5, -3.45, zs - wingOut, zs + wingOut);
      oKit.box('limestone', x1, x1 + 2.2, footAmah - 2.2, footAmah + 0.22, zs - wingOut - 0.6, zs + wingOut + 0.6);
      // A wider foundation course below the apron, as at the foot of the wall on both sides.
      oKit.box('limestone', x1, x1 + 2.9, footAmah - 5, footAmah - 0.25, zs - wingOut - 1.5, zs + wingOut + 1.5);
      // Stone darkened by the spray behind the falling water.
      const wet = x1 + 0.55 + 0.03;
      oKit.quad('wetStone', [[wet, footAmah + 0.22, zs - wingIn], [wet, footAmah + 0.22, zs + wingIn], [wet, -4.1, zs + half * 1.05], [wet, -4.1, zs - half * 1.05]], [wet + 5, -9, zs]);
      for (const s of signs) {
        const [wz0, wz1] = side(s, wingIn, wingOut);
        const wing = (y0: number, y1: number, out: number, grow: number): void =>
          oKit.box('limestone', x1, x1 + out, y0, y1, wz0 + zs - (s < 0 ? grow : 0), wz1 + zs + (s > 0 ? grow : 0));
        // Three stages, one upon the other.
        wing(footAmah + 5, -3.5, 1.5, 0.03); // a little wider than the backing
        wing(footAmah - 1.8, footAmah + 2.6, 2.3, 1);
        wing(footAmah + 2.6, footAmah + 5, 1.9, 0.5);
        // The sill and the string course of the retaining wall go on round the two piers.
        const inner = s < 0 ? wz1 + zs : wz0 + zs;
        const outer = s < 0 ? wz0 + zs : wz1 + zs;
        for (const [y0, y1, out] of [[-22.7, -21.6, 1.95], [-21.6, -21.15, 1.75], [-7.5, -6.7, 1.8], [-6.7, -6, 2.1]] as const) {
          if (y0 < footAmah + 5.4) continue;
          const [p, q] = s < 0 ? [outer - (out - 1.5), inner - 0.02] : [inner + 0.02, outer + (out - 1.5)];
          oKit.box('limestone', x1, x1 + out, y0, y1, p, q);
        }
      }
      for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
        const at = (z: number, y: number): P3 => [x + out * 0.03, y, z];
        // Shaded wet blue-grey limestone culvert backing instead of a pitch-black void.
        oKit.quad('kachal', [at(zs - half, -3.5), at(zs + half, -3.5), at(zs + half, -2.2), at(zs - half, -2.2)], [x + out * 5, -3, zs]);
        const outline = arc(zs, -2.2, half, 0, Math.PI);
        oKit.plate('kachal', 'z', outline, out > 0 ? [x - 0.02, x + 0.03] : [x - 0.03, x + 0.02]);
        oKit.archivolt('shish', 'z', zs, -2.2, half, 0.4, out > 0 ? [x - 0.05, x + 0.25] : [x - 0.25, x + 0.05]);
      }
      oKit.box('shish', x1, x1 + 0.7, -4.1, -3.5, zs - half - 0.4, zs + half + 0.4);
    }, true);
    addWaterMesh(outlet, `${name}: still`, waterGeometry(rowsOf(terrace)), calm);
    addWaterMesh(outlet, `${name}: falling`, waterGeometry(fall), rapid);
    // Distance-cull small eastern-wall sluice & waterfall meshes at distant mount overview (~275 m).
    const emptyOutletGeo = new THREE.BufferGeometry();
    emptyOutletGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    emptyOutletGeo.boundingBox = new THREE.Box3();
    for (const child of [...outlet.children]) {
      if (!(child instanceof THREE.Mesh) || child.material === CASTER) continue;
      const blank = new THREE.Mesh(emptyOutletGeo, child.material);
      blank.visible = false;
      blank.castShadow = false;
      blank.userData.shadowWidth = NO_SHADOW;
      outlet.remove(child);
      // A full budget may not take the outlet away from someone who stands before it.
      child.userData.holdsShape = true;
      outlet.add(detailLevels([child, blank], [0, 0.35]));
    }
    outlet.visible = initialVisible;
    group.add(outlet);
    return { landing: fallX(brink - foot) / AMAH, zs, half };
  };

  const { landing, zs, half } = buildOutlet('spring-outlet-herodian', HERODIAN_EAST_EDGE, true);
  buildOutlet('spring-outlet-square', TERRACE_EDGE, false);

  // Down the slope along WATER_PATH, then south through the Kidron valley floor well west of Yad Avshalom (+277.4, +106.7 m).
  const line = new THREE.CatmullRomCurve3([
    new THREE.Vector3(landing - 1.5, 0, zs), ...WATER_PATH.filter((p) => p[0] > landing + 4).map((p) => new THREE.Vector3(p[0], 0, p[2])),
    new THREE.Vector3(468, 0, 42), new THREE.Vector3(495, 0, 84), new THREE.Vector3(502, 0, 160), new THREE.Vector3(502, 0, 280), new THREE.Vector3(492, 0, 400),
  ], false, 'centripetal');
  const n = 220;
  const rows: WaterRow[] = range(n + 1).map((i) => {
    const t = i / n;
    const p = line.getPointAt(t);
    const d = line.getTangentAt(t);
    const w = streamHalfWidth(p.x) * (1 + 0.12 * Math.sin(i * 0.43) + 0.08 * Math.sin(i * 0.91 + 2)) * (t > 0.9 ? 1 - (t - 0.9) * 4 : 1);
    const l = Math.hypot(d.x, d.z);
    return { north: [p.x + (d.z / l) * w, p.z - (d.x / l) * w], south: [p.x - (d.z / l) * w, p.z + (d.x / l) * w], y: 0 };
  });
  const end = rows.at(-1)!;
  const sink = (x: number, z: number) => THREE.MathUtils.smoothstep(
    Math.hypot(x / AMAH - (end.north[0] + end.south[0]) / 2, z / AMAH - (end.north[1] + end.south[1]) / 2), 0, 40);
  // The hills keep their size when the length of the amah changes and the group is scaled, so the ground under the
  // stream is read where the group stands in the world and brought back into its own metres.
  const seat = { scale: 1, x: 0, y: 0, z: 0 };
  const onGround = (height: (x: number, z: number) => number) => (x: number, z: number): number =>
    (height(seat.x + seat.scale * x, seat.z + seat.scale * z) - seat.y) / seat.scale;
  const groundTop = onGround(gradedTerrainHeightAt), groundLow = onGround(polarGridMinHeightAt);
  const rowGroundY = (row: WaterRow): number => {
    let top = -Infinity;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const wx = seat.x + seat.scale * AMAH * lerp(row.north[0], row.south[0], t);
      const wz = seat.z + seat.scale * AMAH * lerp(row.north[1], row.south[1], t);
      top = Math.max(top, gradedTerrainHeightAt(wx, wz));
    }
    return (top - seat.y) / seat.scale;
  };
  const riverRowHeights = new Float32Array(rows.length);
  const refreshRowHeights = (): void => {
    for (let j = 0; j < rows.length; j++) riverRowHeights[j] = rowGroundY(rows[j]!);
  };
  refreshRowHeights();
  let riverRowCursor = 0;
  // Keep +0.24 m above active gradedTerrainHeightAt (clearing max cross-section bank & polar chord error) while tucking the far southern tail (-0.45 m) cleanly underground.
  const riverGeo = waterGeometry(rows, (x, z) => {
    const j = Math.floor(riverRowCursor / 3);
    riverRowCursor++;
    return riverRowHeights[j]! + lerp(-0.45, 0.24, sink(x, z));
  });
  lay(riverGeo, river);

  const POOL_SEGMENTS = 24;
  const pool = {
    x: landing * AMAH, z: zs * AMAH, rx: half * 2.4 * AMAH, rz: half * 2.2 * AMAH,
    y: (x: number, z: number): number => groundTop(x, z) + 0.25,
  };
  // Subtle wet-stone plunge-pool & radial aerated foam disc at the waterfall landing (merged into `rapid`, zero extra draw calls/lights).
  {
    const segs = POOL_SEGMENTS;
    const { x: cx, z: cz, rx: poolRx, rz: poolRz } = pool;
    const pPos = new Float32Array((segs + 1) * 3);
    const pUv = new Float32Array((segs + 1) * 2);
    const pIdx: number[] = [];
    pPos[0] = cx;
    pPos[1] = pool.y(cx, cz) + 0.05;
    pPos[2] = cz;
    pUv[0] = 0;
    pUv[1] = 0;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const px = cx + Math.cos(a) * poolRx;
      const pz = cz + Math.sin(a) * poolRz;
      const v = i + 1;
      pPos[v * 3] = px;
      pPos[v * 3 + 1] = pool.y(px, pz);
      pPos[v * 3 + 2] = pz;
      pUv[v * 2] = Math.cos(a) * poolRx;
      pUv[v * 2 + 1] = Math.sin(a) * poolRz;
      const next = ((i + 1) % segs) + 1;
      // Upward (+Y) winding
      pIdx.push(0, next, v);
    }
    const poolGeo = new THREE.BufferGeometry();
    poolGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    poolGeo.setAttribute('uv', new THREE.BufferAttribute(pUv, 2));
    poolGeo.setIndex(pIdx);
    poolGeo.computeVertexNormals();
    lay(poolGeo, rapid);
  }

  // Boulders at the foot of the fall and along both banks.
  const rand = seededRandom(4712);
  const stone = (x: number, z: number, size: number) =>
    kit.put('boulder', [x, gradedTerrainHeightAt(x * AMAH, z * AMAH) / AMAH + size * 0.1, z], { ry: rand() * 6.3, s: [size * (0.8 + rand() * 0.5), size, size * (0.8 + rand() * 0.5)] });
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    stone(landing + rand() * 7 - 1, zs + s * (half + 0.9 + rand() * 3.4), 0.7 + rand() * 1.3);
  }
  for (let i = 6; i < n - 12; i++) {
    kit.wing(`reach ${Math.floor((i * 4) / n)}`, () => {
      for (const bank of ['north', 'south'] as const) {
        if (rand() > 0.62) continue;
        const row = rows[i]!;
        const other = row[bank === 'north' ? 'south' : 'north'];
        const p = row[bank];
        const k = 0.06 + rand() * 0.22;
        stone(p[0] + (p[0] - other[0]) * k, p[1] + (p[1] - other[1]) * k, 0.5 + rand() * rand() * 2);
      }
    });
  }
  let riverMesh: THREE.Mesh | undefined;
  let fallingMesh: THREE.Mesh | undefined;
  for (const [name, material] of sheets) {
    material.forceSinglePass = true;
    const geos = laid.get(material)!;
    const merged = mergeGeometries(geos)!;
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `water: ${name}`;
    tagSource(mesh, 'prophetic_spring');
    mesh.receiveShadow = true;
    mesh.userData.shadowWidth = NO_SHADOW;
    mesh.renderOrder = 5;
    if (name === 'river') riverMesh = mesh;
    if (name === 'falling') fallingMesh = mesh;
    group.add(mesh);
  }
  // Bed and banks. They are laid again when the ground changes, like the water in them.
  const layBanks = (): THREE.BufferGeometry => layStreamBanks(rows.map(({ north, south }, j): BankRow => {
    const rise = sink(AMAH * (north[0] + south[0]) / 2, AMAH * (north[1] + south[1]) / 2);
    return {
      north: [north[0] * AMAH, north[1] * AMAH], south: [south[0] * AMAH, south[1] * AMAH],
      y: riverRowHeights[j]! + lerp(-0.45, 0.24, rise), rise,
    };
  }), pool, { top: groundTop, low: groundLow }).build();
  const banksMesh = tagSource(new THREE.Mesh(layBanks(), bedrock), 'prophetic_spring');
  banksMesh.name = 'stream-bed-and-banks';
  banksMesh.receiveShadow = true;
  banksMesh.userData.shadowWidth = NO_SHADOW;
  group.add(banksMesh);
  const boulderMat = new THREE.Matrix4();
  const reseatOuterStream = (): void => {
    refreshRowHeights();
    relayGeometry(banksMesh.geometry, layBanks());
    if (riverMesh) {
      const pos = riverMesh.geometry.getAttribute('position');
      for (let j = 0; j < rows.length; j++) {
        const baseY = riverRowHeights[j]!;
        for (let i = 0; i <= 2; i++) {
          const v = j * 3 + i;
          const x = pos.getX(v);
          const z = pos.getZ(v);
          pos.setY(v, baseY + lerp(-0.45, 0.24, sink(x, z)));
        }
      }
      pos.needsUpdate = true;
      riverMesh.geometry.computeVertexNormals();
      riverMesh.geometry.computeBoundingSphere();
    }
    if (fallingMesh) {
      // The pool is the last part of the falling sheet: its middle, then its edge.
      const pos = fallingMesh.geometry.getAttribute('position');
      const first = pos.count - POOL_SEGMENTS - 1;
      for (let v = first; v < pos.count; v++) pos.setY(v, pool.y(pos.getX(v), pos.getZ(v)) + (v === first ? 0.05 : 0));
      pos.needsUpdate = true;
      fallingMesh.geometry.computeBoundingSphere();
    }
    group.traverse((obj) => {
      if (!(obj instanceof THREE.InstancedMesh) || !isReseated(obj.name)) return;
      for (let i = 0; i < obj.count; i++) {
        obj.getMatrixAt(i, boulderMat);
        const e = boulderMat.elements;
        const sy = Math.hypot(e[4]!, e[5]!, e[6]!);
        e[13] = groundTop(e[12]!, e[14]!) + sy * 0.1;
        obj.setMatrixAt(i, boulderMat);
      }
      obj.instanceMatrix.needsUpdate = true;
      obj.computeBoundingSphere();
    });
  };
  onTerrainGradeChange(reseatOuterStream);
  const followScale = (): void => {
    const e = group.matrixWorld.elements;
    if (e[0] === seat.scale && e[12] === seat.x && e[13] === seat.y && e[14] === seat.z) return;
    Object.assign(seat, { scale: e[0], x: e[12], y: e[13], z: e[14] });
    reseatOuterStream();
  };
  return [followScale, ...sheets.map(([, material]) => (elapsed: number) => material.update(elapsed))];
}

// ---------------------------------------------------------------------------
// Light inside the House
// ---------------------------------------------------------------------------

/** Full daylight in the engine's presets. Sunbeams fade with the sun below this. */
const DAY_INTENSITY = 4.6;

/** Soft additive vertex-colored Gaussian fire-bounce glow on the Third Temple Mizbeach top deck & upper Kevesh at night (zero PointLights). */
function buildAltarNightGlow(group: THREE.Group): { update(day: number): void } {
  const makeGaussianDisc = (
    cx: number, yAt: (x: number, z: number) => number, cz: number,
    rx: number, rz: number, rgb: readonly [number, number, number], segs = 24,
  ): THREE.BufferGeometry => {
    const stops: readonly (readonly [number, number])[] = [[0.28, 0.85], [0.58, 0.36], [0.82, 0.10], [1.0, 0.0]];
    const count = 1 + stops.length * segs;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const idx: number[] = [];
    pos[0] = cx * AMAH;
    pos[1] = yAt(cx, cz) * AMAH;
    pos[2] = cz * AMAH;
    col[0] = rgb[0]; col[1] = rgb[1]; col[2] = rgb[2];
    for (let r = 0; r < stops.length; r++) {
      const [t, w] = stops[r]!;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx * t;
        const z = cz + Math.sin(a) * rz * t;
        const v = 1 + r * segs + s;
        pos[v * 3] = x * AMAH;
        pos[v * 3 + 1] = yAt(x, z) * AMAH;
        pos[v * 3 + 2] = z * AMAH;
        col[v * 3] = rgb[0] * w;
        col[v * 3 + 1] = rgb[1] * w;
        col[v * 3 + 2] = rgb[2] * w;
      }
    }
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      idx.push(0, 1 + next, 1 + s);
    }
    for (let r = 0; r < stops.length - 1; r++) {
      const a0 = 1 + r * segs;
      const b0 = 1 + (r + 1) * segs;
      for (let s = 0; s < segs; s++) {
        const next = (s + 1) % segs;
        idx.push(a0 + s, a0 + next, b0 + s, a0 + next, b0 + next, b0 + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };

  /**
   * Monotonic downhill fire-spill strip anchored at the uppermost Kevesh lip (`s0`),
   * fading smoothly to zero downhill and toward the ramp flanks so no detached spotlight
   * ever appears in the middle of the ramp.
   */
  const makeRampSpill = (
    axis: 'z' | 'x',
    s0: number,
    s1: number,
    halfW: number,
    rgb: readonly [number, number, number],
    rows = 8,
    cols = 10,
  ): THREE.BufferGeometry => {
    const count = (rows + 1) * (cols + 1);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const idx: number[] = [];
    let k = 0;
    for (let r = 0; r <= rows; r++) {
      const u = r / rows;
      const s = lerp(s0, s1, u);
      const y = (rampY(s) + 0.035) * AMAH;
      const wDown = Math.pow(1 - u, 2.2);
      for (let c = 0; c <= cols; c++) {
        const v = (c / cols) * 2 - 1;
        const wAcross = Math.pow(Math.max(0, 1 - v * v), 1.6);
        const w = wDown * wAcross;
        const across = v * halfW;
        if (axis === 'z') {
          pos[k * 3] = across * AMAH;
          pos[k * 3 + 1] = y;
          pos[k * 3 + 2] = s * AMAH;
        } else {
          pos[k * 3] = s * AMAH;
          pos[k * 3 + 1] = y;
          pos[k * 3 + 2] = across * AMAH;
        }
        col[k * 3] = rgb[0] * w;
        col[k * 3 + 1] = rgb[1] * w;
        col[k * 3 + 2] = rgb[2] * w;
        k++;
      }
    }
    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        if (axis === 'z') {
          idx.push(a, d, b, b, d, e);
        } else {
          idx.push(a, b, d, b, e, d);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };

  const mat = new THREE.MeshBasicMaterial({
    name: 'mizbeach-night-fire-glow',
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const deckParts: THREE.BufferGeometry[] = [];
  const deckY = () => MIZBEACH_HAOLAH.topY + 0.045;
  deckParts.push(makeGaussianDisc(0, deckY, 0, 12.6, 12.6, [0.16, 0.062, 0.014]));
  for (const { position, radius } of MIZBEACH_HAOLAH.maarachos) {
    deckParts.push(makeGaussianDisc(position[0], () => MIZBEACH_HAOLAH.topY + 0.055, position[2], radius * 2.1, radius * 2.1, [0.26, 0.105, 0.024]));
  }
  const deckGeo = mergeGeometries(deckParts, false)!;
  for (const g of deckParts) g.dispose();
  const deckMesh = new THREE.Mesh(deckGeo, mat);
  deckMesh.name = 'mizbeach-night-fire-glow';
  deckMesh.castShadow = false;
  deckMesh.receiveShadow = false;
  deckMesh.raycast = () => undefined;
  deckMesh.userData.shadowWidth = NO_SHADOW;
  deckMesh.renderOrder = 4;
  deckMesh.visible = false;
  group.add(deckMesh);

  const rampGeo = makeRampSpill('z', 14.55, 21.05, 7.4, [0.075, 0.028, 0.006]);
  const rampMesh = new THREE.Mesh(rampGeo, mat);
  rampMesh.name = 'kevesh-night-fire-glow';
  rampMesh.castShadow = false;
  rampMesh.receiveShadow = false;
  rampMesh.raycast = () => undefined;
  rampMesh.userData.shadowWidth = NO_SHADOW;
  rampMesh.renderOrder = 4;
  rampMesh.visible = false;
  group.add(rampMesh);

  // Mirrored upper-ramp fire-spill strip for `kevesh_east` (width 11.6 amos, x ∈ [14.37, 46.37]); shares `mat`.
  const eastRampGeo = makeRampSpill('x', 14.55, 21.05, 5.2, [0.075, 0.028, 0.006]);
  const eastRampMesh = new THREE.Mesh(eastRampGeo, mat);
  eastRampMesh.name = 'kevesh-east-night-fire-glow';
  eastRampMesh.castShadow = false;
  eastRampMesh.receiveShadow = false;
  eastRampMesh.raycast = () => undefined;
  eastRampMesh.userData.shadowWidth = NO_SHADOW;
  eastRampMesh.renderOrder = 4;
  eastRampMesh.visible = false;
  group.add(eastRampMesh);

  let keveshSouth: THREE.Object3D | null | undefined;
  return {
    update(day: number) {
      // Gate strictly on atmospheric twilight/night (`uLampGlow`: midday 0.12, afternoon 0.24, golden_hour 0.45 -> twilight 1.0)
      // so daytime sun-crossfade dips (between morning/midday/afternoon/golden_hour) and midday rain never light night glow.
      const dusk = THREE.MathUtils.smoothstep(SHARED_FIRE_LIGHTS.uLampGlow.value, 0.50, 0.96);
      const sunFade = THREE.MathUtils.clamp((0.72 - day) / 0.56, 0, 1);
      const night = dusk * (0.45 + 0.55 * sunFade);
      const active = night > 0.01;
      mat.opacity = night * 0.88;
      deckMesh.visible = active;
      if (active && keveshSouth === undefined && group.parent) {
        keveshSouth = (group.parent.parent ?? group.parent).getObjectByName('kevesh_south') ?? null;
      }
      const southVisible = keveshSouth == null || keveshSouth.visible;
      rampMesh.visible = active && southVisible;
      eastRampMesh.visible = active && !southVisible;
    },
  };
}

/** Shafts through the ten clerestory windows, and warm fill lights that cast no shadows. */
function buildLight(group: THREE.Group, beams: ReturnType<typeof createSunbeamShafts>): Updater[] {
  const warm = '#ffc27a';
  for (const [name, x, y, power, reach, decay] of [
    ['Ulam', -60.5, FLOOR + 25, 22, 13, 1.6],
    ['Heichal east', -81, FLOOR + 18, 28, 14.5, 1.6],
    ['Heichal west', -102, FLOOR + 18, 27, 14.5, 1.6],
    ['Kodesh HaKodashim', -121, FLOOR + 13.5, 18, 10.5, 1.6],
    // Zero-cost shader-slot pad (decay=2 skips roomLights) so Bayis Shlishi shares NUM_POINT_LIGHTS=6 with all earlier eras.
    ['shader pad', -121, FLOOR + 13.5, 0, 0.01, 2],
  ] as const) {
    const light = new THREE.PointLight(warm, power, reach, decay);
    light.name = `fill light: ${name}`;
    light.position.set(x * AMAH, y * AMAH, 0);
    group.add(light);
  }
  const altarNightGlow = buildAltarNightGlow(group);

  let sun: THREE.DirectionalLight | null = null;
  return [(elapsed) => {
    // Follow the light preset of the scene that holds this group. Each frame depends only on current state.
    if (!sun && group.parent) {
      sun = (group.parent.parent ?? group.parent).children.find((o): o is THREE.DirectionalLight => (o as THREE.DirectionalLight).isDirectionalLight) ?? null;
    }
    const day = sun ? Math.min(1, sun.intensity / DAY_INTENSITY) : 1;
    const beamDay = THREE.MathUtils.smoothstep(day, 0.14, 0.55);
    beams.material.uniforms.uTime!.value = elapsed;
    beams.material.uniforms.uDay!.value = beamDay;
    beams.visible = beamDay > 0.004;
    altarNightGlow.update(day);
  }];
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

type AreaBuilder = (name: string, source: string, build: (kit: Kit) => void, distant?: boolean) => THREE.Group;
/** Kits for later additions, by the group that they belong to. They share its palette and ornaments. */
const areaBuilders = new WeakMap<THREE.Group, AreaBuilder>();

/** A material with fewer triangles than this stays in one draw. */
const SPLIT_FROM = 5000;
/** A part of the court with fewer triangles than this of a material joins the rest of it. */
const LEAST_WING = 1000;

/**
 * Keep cheap materials in one draw. For the large pools, partition whole parts before
 * indexing so every detail level retains the same source boundaries and picking spans.
 * The engine measures the distance to the box of a batch. So each gate stands by itself: with its walls or with the other gates it
 * would be near from everywhere in the court, and the budget could only keep all of it in full detail, or none.
 * A single ring around the mount (the plinth) must not pin any wing to full detail.
 * In the inner court, only the House itself reaches the padded room boxes used by
 * the portal test. Keep its masonry separate from the gates and courtyard.
 */
function* masonryBatches(pool: Map<Mat, SourceParts[]>, outer: boolean): Generator<[Mat, SourceParts[], number]> {
  const box = new THREE.Box3();
  for (const [mat, entries] of pool) {
    let corners = 0;
    for (const { parts } of entries) for (const part of parts) corners += part.shapes[0]!.position.length;
    const lod0Tris = corners / 9; // unindexed xyz triples
    if (lod0Tris <= SPLIT_FROM) {
      yield [mat, entries, lod0Tris];
      continue;
    }
    const wings = new Map<string, { list: SourceParts[]; tris: number }>();
    for (const { source, parts } of entries) {
      const byWing = new Map<string, Part[]>();
      for (const part of parts) {
        const { min, max } = box.setFromArray(part.shapes[0]!.position);
        let wing: string;
        if (!outer && min.x < ULAM.interior.x[1] * AMAH) wing = 'house';
        else if (source === 'lishkos_hakodesh' || source === 'priestly_kitchens') {
          // These rows stand well inside the perimeter, on either side of the House.
          wing = min.z < 0 ? 'north row' : 'south row';
        } else {
          // The separating axis with the greatest clearance also handles long walls.
          const gap = Math.max(min.x, -max.x, min.z, -max.z);
          wing = gap <= 0 ? 'rest' : gap === min.x ? 'east' : gap === -max.x ? 'west' : gap === min.z ? 'south' : 'north';
          if (gap > 0 && source.includes('gate')) wing += ' gate';
        }
        let list = byWing.get(wing);
        if (!list) byWing.set(wing, list = []);
        list.push(part);
      }
      for (const [wing, parts] of byWing) {
        let found = wings.get(wing);
        if (!found) wings.set(wing, found = { list: [], tris: 0 });
        found.list.push({ source, parts });
        for (const part of parts) found.tris += part.shapes[0]!.position.length / 9;
      }
    }
    const rest: SourceParts[] = [];
    for (const [wing, { list, tris }] of wings) {
      if (wing === 'house' || (wing !== 'rest' && tris >= LEAST_WING)) yield [mat, list, lod0Tris];
      else rest.push(...list);
    }
    if (rest.length) yield [mat, rest, lod0Tris];
  }
}

/**
 * Nominal errors, in metres, of the coarser copies of masonry: the widths of the grid cells in which all corners move to their mean. They are not a strict limit.
 * A corner can move by up to the diagonal of its cell, √3 times the width. Six in 580,000 move further than the width, and the furthest 1.1 times (0.75 m in a cell of 0.68).
 * A pilaster stands out from its wall by less than the narrowest cell: too near by, it turns into torn strips.
 */
const MASONRY_CELLS = [0.32, 0.68, 1.4] as const;

/**
 * One coarser copy of a batch. Each source of the batch has faces in every copy. A reading can take the other sources out of the batch,
 * and the copy must still show what remains. So a source that the cell would swallow whole keeps its last finer copy.
 */
function joinOuterLOD(
  entries: readonly SourceParts[],
  step: number,
  mat: Mat,
): { geometry: THREE.BufferGeometry; spans: Span[]; triCount: number } {
  const tinted = TINTED.has(mat);
  const chunks: THREE.BufferGeometry[] = [];
  const spans: Span[] = [];
  let end = 0;
  for (const { source, parts } of entries) {
    const raw = tinted ? joinTinted(parts, 0, mat) : join(parts, 0);
    let g = raw;
    for (let i = step; i >= 0 && g === raw && triangles(raw) >= 120; i--) {
      const copy = simplifyGeometry(raw, MASONRY_CELLS[i]!);
      if (triangles(copy)) g = copy;
      else copy.dispose();
    }
    if (g !== raw) raw.dispose();
    chunks.push(g);
    end += triangles(g);
    spans.push({ end, source });
  }
  if (!chunks.length) return { geometry: new THREE.BufferGeometry(), spans: [], triCount: 0 };
  if (chunks.length === 1) return { geometry: chunks[0]!, spans, triCount: end };
  const allIndexed = chunks.every((c) => c.index !== null);
  const prepared = allIndexed ? chunks : chunks.map((c) => (c.index ? c.toNonIndexed() : c));
  const merged = mergeGeometries(prepared, false)!;
  for (let i = 0; i < chunks.length; i++) {
    if (prepared[i] !== chunks[i]) prepared[i]!.dispose();
    chunks[i]!.dispose();
  }
  return { geometry: merged, spans, triCount: end };
}

/** Masonry with its coarser copies. `holdsShape` tells the engine that neither the tier nor a full triangle budget may bring a copy too near. */
function withCoarserMasonry(
  full: THREE.Mesh, entries: readonly SourceParts[], mat: Mat, hasAO: boolean, make: (geometry: THREE.BufferGeometry, spans: Span[]) => THREE.Mesh,
): THREE.Object3D {
  const versions = [full];
  const errors = [0];
  let least = triangles(full.geometry);
  for (const [step, cell] of MASONRY_CELLS.entries()) {
    if (least < 120) break;
    const { geometry, spans, triCount } = joinOuterLOD(entries, step, mat);
    if (!triCount || triCount >= least * 0.92) {
      geometry.dispose();
      continue;
    }
    if (hasAO) bakeArchitecturalVertexAO(geometry, mat);
    versions.push(make(geometry, spans));
    errors.push(cell);
    least = triCount;
  }
  if (versions.length === 1) return full;
  full.userData.holdsShape = true;
  return detailLevels(versions, errors);
}

/** Build one more area in the stone and metal of `architecture`. The caller adds the result to the scene. */
export function buildArea(architecture: THREE.Group, ...area: Parameters<AreaBuilder>): THREE.Group {
  const build = areaBuilders.get(architecture);
  if (!build) throw new Error('buildArea needs the group of buildTempleArchitecture');
  return build(...area);
}

/** Put newly laid faces into a geometry that the engine already knows. */
function relayGeometry(geometry: THREE.BufferGeometry, relaid: THREE.BufferGeometry): void {
  geometry.dispose();
  for (const name of ['position', 'normal', 'uv', 'color']) geometry.setAttribute(name, relaid.getAttribute(name));
  geometry.setIndex(relaid.index);
  geometry.clearGroups();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
}

/**
 * Facing and rock collar, in world metres, of the foundation that carries the enclosure where a longer amah takes it
 * past the Herodian East Wall. `outer` and `top` are the faces and the top of that foundation in metres of the group.
 */
export function layFoundationDressing(scale: number, outer: number, top: number, outlet: { z: number; half: number }): [ShadedFaces, ShadedFaces] {
  const pivot = SCALE_PIVOT_METERS[0];
  // Three centimetres in front of the plain foundation.
  const [east, half, crest] = [pivot + (outer - pivot) * scale + 0.03, outer * scale + 0.03, top * scale];
  const inner = 118; // under the esplanade, west of the Herodian East Wall
  const runE = new WallRun([east, -half], [east, half], -1);
  const runN = new WallRun([inner, -half], [east, -half], -1);
  const runS = new WallRun([inner, half], [east, half], 1);
  const [dressing, collar] = [new ShadedFaces(), new ShadedFaces()];
  const mitre = mitreBetween(runE, runN);
  const ceiling = crest - CORNICE_DROP - 0.4;
  // The pier under the outlet of the stream stands against the eastern side.
  const mid = half + outlet.z * AMAH * scale, wide = (outlet.half + 0.4) * AMAH * scale;
  dressWall(dressing, runE, crest, { start: mitre, stop: mitre, corniceGaps: [[mid - wide, mid + wide]] });
  laySocle(dressing, runE, SOCLE_CORNER, mid - wide, 0.55, 12, ceiling);
  laySocle(dressing, runE, mid + wide, runE.len - SOCLE_CORNER, 0.55, 12, ceiling);
  layCollar(collar, runE, 0, mid - wide - 1.4, 'corner');
  layCollar(collar, runE, mid + wide + 1.4, runE.len, 'buried', 'corner');
  for (const [run, south] of [[runN, false], [runS, true]] as const) {
    dressWall(dressing, run, crest, { start: 'cap', stop: mitre });
    laySocle(dressing, run, 0, run.len - SOCLE_CORNER, 0.55, 8, ceiling);
    laySocleCorner(dressing, run, true, runE, south, 0.55, ceiling);
    layCollar(collar, run, 6, run.len, 'buried', 'corner');
    layCollarCorner(collar, run, true, runE, south);
  }
  return [dressing, collar];
}

// ---------------------------------------------------------------------------
// The masonry of an earlier visit
// ---------------------------------------------------------------------------

/**
 * One object of the finished masonry. Its buffers and its material are given by number and by name, so the record holds
 * plain data only. Whatever is not mentioned has the default of three.js.
 */
interface SavedNode {
  name: string;
  /** Absent for a group. */
  geometry?: number;
  material?: string;
  /** Source entries of a merged mesh by triangle, or of an ornament batch by instance. */
  spans?: Span[];
  /** Number of the payload that holds the placements of an ornament, and their sphere. */
  placed?: number;
  sphere?: number[];
  /** Position, quaternion and scale. */
  pose?: number[];
  still?: true;
  casts?: true;
  receives?: true;
  hidden?: true;
  uncullable?: true;
  order?: number;
  layers?: number;
  data?: Record<string, unknown>;
  children?: SavedNode[];
}
/** The masonry in the stages in which it joins the group, and all of its buffers. */
export interface SavedMasonry { stages: SavedNode[][]; geometries: readonly SerializedGeometry[] }
/** The outer courts and the House up to the Ulam, then the Heichal and the Devir, then the pooled stone of them all. */
const MASONRY_STAGES = 3;

const SHADOW_NAME = 'shadow';
const isPlain = (value: unknown): boolean => value === null || ['string', 'number', 'boolean'].includes(typeof value)
  || (Array.isArray(value) && value.every(isPlain));

/**
 * Note finished masonry down before anything can change it. Vertex buffers are shared with the live geometry, because
 * nothing writes into them later; the engine does move placements, so those are copied. Undefined when some object holds
 * more than a record can carry. The masonry is then simply built on every visit.
 */
function recordMasonry(stages: readonly (readonly THREE.Object3D[])[], palette: MasonryPalette): SavedMasonry | undefined {
  const geometries: SerializedGeometry[] = [];
  const numbers = new Map<THREE.BufferGeometry, number>();
  let complete = true;
  const plain = new THREE.Object3D();
  const note = (object: THREE.Object3D): SavedNode => {
    const node: SavedNode = { name: object.name };
    const { position: p, quaternion: q, scale: s } = object;
    if (!p.equals(plain.position) || !q.equals(plain.quaternion) || !s.equals(plain.scale)) node.pose = [...p.toArray(), ...q.toArray(), ...s.toArray()];
    if (!object.matrixAutoUpdate) node.still = true;
    if (object.castShadow) node.casts = true;
    if (object.receiveShadow) node.receives = true;
    if (!object.visible) node.hidden = true;
    if (!object.frustumCulled) node.uncullable = true;
    if (object.renderOrder) node.order = object.renderOrder;
    if (object.layers.mask !== plain.layers.mask) node.layers = object.layers.mask;
    if (Object.keys(object.userData).length) node.data = { ...object.userData };
    const known: unknown[] = [THREE.Group, THREE.Mesh, Merged, THREE.InstancedMesh, SourcedInstancedMesh];
    if (!known.includes(object.constructor) || Object.hasOwn(object, 'raycast') || !Object.values(object.userData).every(isPlain)) complete = false;
    if (object instanceof THREE.Mesh) {
      const geometry = object.geometry as THREE.BufferGeometry;
      if (Object.keys(geometry.morphAttributes).length || Object.keys(geometry.userData).length || geometry.drawRange.count !== Infinity) complete = false;
      let number = numbers.get(geometry);
      if (number === undefined) {
        numbers.set(geometry, (number = geometries.length));
        geometries.push(serializeBufferGeometry(geometry, geometry.name, { cloneBuffers: false }).payload);
      }
      node.geometry = number;
      node.material = object.material === CASTER ? SHADOW_NAME : palette.nameOf(object.material);
      if (!node.material) complete = false;
      if (object instanceof Merged) node.spans = object.spans.map((span) => ({ ...span }));
    }
    if (object instanceof THREE.InstancedMesh) {
      if (object.instanceColor || object.morphTexture) complete = false;
      node.placed = geometries.length;
      const matrices = (object.instanceMatrix.array as Float32Array).slice(0, object.count * 16);
      geometries.push({ id: '', index: null, groups: [], attributes: [{ name: 'instanceMatrix', buffer: matrices.buffer, itemSize: 16, arrayType: 'float32', normalized: false }] });
      if (object.boundingSphere) node.sphere = [...object.boundingSphere.center.toArray(), object.boundingSphere.radius];
      if (object instanceof SourcedInstancedMesh) {
        node.spans = [];
        object.sources.forEach((source, i) => {
          const last = node.spans!.at(-1);
          if (last?.source === source) last.end = i + 1;
          else node.spans!.push({ source, end: i + 1 });
        });
      }
    }
    if (object.children.length) node.children = object.children.map(note);
    return node;
  };
  const saved = stages.map((objects) => objects.map(note));
  return complete && stages.length === MASONRY_STAGES ? { stages: saved, geometries } : undefined;
}

/** Put recorded masonry together again in the materials of `palette`. Throws on a damaged record, before anything is in the scene. */
function restoreMasonry({ stages, geometries }: SavedMasonry, palette: Palette): THREE.Object3D[][] {
  if (stages.length !== MASONRY_STAGES) throw new Error('Incomplete masonry record');
  const made: THREE.BufferGeometry[] = [];
  const geometryOf = (number: number): THREE.BufferGeometry => {
    if (made[number]) return made[number];
    const geometry = deserializeBufferGeometry(geometries[number]!);
    const { count } = geometry.getAttribute('position');
    let last = -1;
    for (const corner of (geometry.index?.array ?? []) as Uint32Array) if (corner > last) last = corner;
    if (last >= count || Object.values(geometry.attributes).some((attribute) => attribute.count !== count)) throw new Error('Damaged geometry record');
    return (made[number] = geometry);
  };
  const raise = (node: SavedNode): THREE.Object3D => {
    let object: THREE.Object3D;
    if (node.geometry === undefined) object = new THREE.Group();
    else {
      const geometry = geometryOf(node.geometry);
      const material = node.material === SHADOW_NAME ? CASTER : palette.named(node.material!);
      if (node.placed !== undefined) {
        const matrices = new Float32Array(geometries[node.placed]!.attributes[0]!.buffer);
        const sources = node.spans?.flatMap(({ source, end }, i) => Array<string>(end - (node.spans![i - 1]?.end ?? 0)).fill(source));
        if (sources && sources.length !== matrices.length / 16) throw new Error('Damaged placement record');
        const mesh = sources ? new SourcedInstancedMesh(geometry, material, sources) : new THREE.InstancedMesh(geometry, material, matrices.length / 16);
        mesh.instanceMatrix.array.set(matrices);
        if (node.sphere) mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(node.sphere), node.sphere[3]);
        object = mesh;
      } else object = node.spans ? new Merged(geometry, material, node.spans) : new THREE.Mesh(geometry, material);
    }
    object.name = node.name;
    if (node.pose) {
      object.position.fromArray(node.pose);
      object.quaternion.fromArray(node.pose, 3);
      object.scale.fromArray(node.pose, 7);
    }
    object.castShadow = !!node.casts;
    object.receiveShadow = !!node.receives;
    object.visible = !node.hidden;
    object.frustumCulled = !node.uncullable;
    object.renderOrder = node.order ?? 0;
    if (node.layers !== undefined) object.layers.mask = node.layers;
    if (node.still) object.matrixAutoUpdate = false;
    object.updateMatrix();
    // Scene bookkeeping must not leak into a pending idle write of the worker's record.
    if (node.data) object.userData = { ...node.data };
    if (node.children) object.add(...node.children.map(raise));
    return object;
  };
  try {
    return stages.map((nodes) => nodes.map(raise));
  } catch (error) {
    for (const geometry of made) geometry?.dispose();
    throw error;
  }
}

/**
 * The content hash of the chunk that holds this module, from its address. It changes with this file and, through the
 * names of the chunks that it imports, with every measure and helper behind the masonry. A source file on a
 * development server or in a test has no such hash, so there nothing old can come back after an edit.
 */
const builtChunk = (): string | null => /\/([\w.-]+-[\w-]{8})\.js(?:[?#]|$)/.exec(import.meta.url)?.[1] ?? null;

/** Milliseconds after the build before the masonry is written, so that the write stays clear of the first frames. */
const SAVE_DELAY = 4000;
/** The longest wait for the disk, in milliseconds: about as long as building takes. Reading takes a few hundred. */
const READ_LIMIT = 3000;
/** Allow for slow phones, but never stall boot indefinitely on a worker that stops responding. */
const WORKER_LIMIT = 60_000;

export interface ArchitectureCacheOptions {
  /** Stands for the content hash of the built code. Only tests give it. */
  buildId?: string;
  saveDelay?: number;
}
/** One prefetch, consumed by the next build. The disk deadline must not cut short a cold worker build. */
interface MasonryRead {
  key?: GeometryCacheKey;
  saveDelay: number;
  done: Promise<void>;
  building?: Promise<void>;
  cancel?: () => void;
  /** Whether the disk holds usable masonry. Then nothing has to be written. */
  found: boolean;
  saved?: SavedMasonry;
}
let masonryRead: MasonryRead | undefined;

/**
 * The Android app holds this masonry finished in its package (see `architectureCache.ts`). Without that file, or with one
 * of another build, the worker builds it. It is not copied to the disk: the package is as quick to read.
 */
async function readPackagedMasonry(read: MasonryRead, key: GeometryCacheKey): Promise<void> {
  try {
    const { loadPackagedMasonry } = await import('./architectureCache');
    const saved = await loadPackagedMasonry(formatGeometryCacheKey(key));
    if (masonryRead !== read) return;
    read.saved = saved;
    read.found = true;
  } catch (error) {
    if (masonryRead !== read) return;
    console.warn('The masonry in the app cannot be used and is built instead.', error);
    await startMasonryWorker(read);
  }
}

/** The worker runs once on load. Only the main thread owns live materials, terrain and IndexedDB. */
function startMasonryWorker(read: MasonryRead): Promise<void> | undefined {
  if (typeof Worker === 'undefined') return undefined;
  let worker: Worker;
  try {
    worker = new Worker(new URL('./architectureWorker.ts', import.meta.url), { type: 'module' });
  } catch {
    return undefined; // A restricted WebView may expose Worker but reject construction.
  }
  return new Promise<void>((resolve) => {
    const finish = (saved?: SavedMasonry): void => {
      clearTimeout(watchdog);
      worker.onmessage = worker.onmessageerror = worker.onerror = null;
      worker.terminate();
      read.cancel = undefined;
      if (masonryRead === read) read.saved = saved;
      resolve();
    };
    read.cancel = () => finish();
    const watchdog = setTimeout(read.cancel, WORKER_LIMIT);
    worker.onmessage = ({ data }: MessageEvent<SavedMasonry | undefined>) => finish(data);
    worker.onmessageerror = read.cancel;
    worker.onerror = (event) => {
      event.preventDefault();
      finish();
    };
  });
}

/**
 * Look for masonry from an earlier visit and start the worker on a miss. Resolves after the lookup.
 * Call early without waiting, then let `buildTempleArchitectureAsync` await any build still in flight.
 *
 * The key holds what decides the vertex buffers: the version of the record, the built code, and the length of the amah
 * that they are laid out in. Three things are left out because they change no buffer of the masonry:
 * - the amah standard of the visitor, which scales the finished group;
 * - the quality tier, which chooses materials, detail levels and sculpted ornaments afterwards;
 * - the grade of the terrain. All that is seated on it (the stream, its bed, pool and boulders, and the foundation of a
 *   longer amah) is no part of the record and is laid on every visit.
 */
export function prefetchArchitectureGeometry({ buildId = builtChunk() ?? undefined, saveDelay = SAVE_DELAY }: ArchitectureCacheOptions = {}): Promise<void> {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('deterministic') === '1') return Promise.resolve();
  if (masonryRead) return masonryRead.done;
  const wanted = buildId ? masonryKey(AMAH, buildId) : undefined;
  const key = canCacheGeometry() ? wanted : undefined;
  if (!key && typeof Worker === 'undefined') return Promise.resolve();
  const read: MasonryRead = { key, saveDelay, done: Promise.resolve(), found: false };
  masonryRead = read;
  if (key) read.done = withMasonryCache(async (cache) => {
    const entry = await cache.getEntry(key);
    if (!entry || !Array.isArray(entry.manifest)) return;
    read.found = true;
    // A build that did not wait has no more use for it.
    if (masonryRead === read) read.saved = { stages: entry.manifest as SavedNode[][], geometries: entry.geometries };
  });
  read.done = read.done.then(() => {
    if (masonryRead !== read || read.found) return;
    read.building = NATIVE_BUILD && isNativeApp() && wanted ? readPackagedMasonry(read, wanted) : startMasonryWorker(read);
  });
  return read.done;
}

/** Storage can fail at any time, as when a private window closes. The masonry is then built, and no error reaches the page. */
async function withMasonryCache(use: (cache: IndexedDbGeometryCache) => Promise<void>): Promise<void> {
  const cache = new IndexedDbGeometryCache({ dbName: ARCH_DB_NAME });
  try {
    await use(cache);
  } catch {
    // The caller goes on without the cache.
  } finally {
    await cache.close().catch(() => undefined);
  }
}

/** Write the masonry when the page has nothing better to do. Returns a function that calls it off. */
function saveMasonry(read: MasonryRead, masonry: SavedMasonry): () => void {
  let waiting: SavedMasonry | undefined = masonry;
  const write = async (): Promise<void> => {
    await read.done;
    const made = waiting;
    waiting = undefined;
    const { key } = read;
    if (!made || !key || read.found) return;
    await withMasonryCache(async (cache) => {
      // Masonry of older code can never be read again, and it may take the room that this one needs.
      const wanted = formatGeometryCacheKey(key);
      await cache.prune((key) => formatGeometryCacheKey(key) === wanted);
      await cache.put(key, made.geometries, undefined, made.stages);
    });
  };
  const timer = setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => { void write(); }, { timeout: 10_000 });
    else void write();
  }, read.saveDelay);
  return () => {
    waiting = undefined;
    clearTimeout(timer);
  };
}

/**
 * Wait for the disk or the cold build it started. Deterministic captures (`cache: false`)
 * use neither storage nor a worker.
 */
export async function buildTempleArchitectureAsync(materials: MaterialLibrary, { cache = true, ...options }: ArchitectureCacheOptions & { cache?: boolean } = {}): Promise<BuiltModule> {
  if (cache) {
    let limit: ReturnType<typeof setTimeout> | undefined;
    const lookup = prefetchArchitectureGeometry(options);
    const read = masonryRead;
    await Promise.race([lookup, new Promise<void>((resolve) => { limit = setTimeout(resolve, READ_LIMIT); })]);
    clearTimeout(limit);
    if (read?.building) await read.building;
  } else {
    masonryRead?.cancel?.();
    masonryRead = undefined;
  }
  return buildTempleArchitecture(materials);
}

/**
 * Build the same three stages for a live scene or a transferable record. Only the live scene
 * inserts sunbeams and terrain-dependent water between stages. The fixed channel kerbs belong
 * to the inner masonry pool in both cases.
 */
function assembleMasonry(palette: MasonryPalette, restored?: THREE.Object3D[][], live?: {
  beams: THREE.Object3D;
  stream(kit: Kit, group: THREE.Group, make: AreaBuilder, court: readonly Reach[]): void;
}) {
  const group = new THREE.Group();
  group.name = 'temple-architecture';
  const ornaments = createOrnaments();
  const make: AreaBuilder = (name, source, build, distant = false) => {
    const kit = new Kit(name, source, palette, ornaments, distant, undefined, undefined, undefined, false);
    build(kit);
    return kit.finish();
  };
  const area: (...args: Parameters<AreaBuilder>) => void = (...args) => group.add(make(...args));
  /** Stages of masonry that never move or change. A finished stage from an earlier visit takes the place of its build. */
  const stages: THREE.Object3D[][] = [];
  const masonry = (build: () => void): void => {
    const first = group.children.length;
    const finished = restored?.[stages.length];
    if (finished) for (const object of finished) group.add(object);
    else build();
    stages.push(group.children.slice(first));
  };

  const flushPool = (
    pool: Map<Mat, SourceParts[]>,
    placedPool: Map<string, { source: string; matrices: THREE.Matrix4[] }[]>,
    batchName: string,
    distant: boolean,
  ): void => {
    if (!pool.size && !placedPool.size) return;
    const batch = new THREE.Group();
    batch.name = batchName;
    const makePoolMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, spans: Span[], mat: Mat): THREE.Mesh => {
      const mesh = spans.length > 1 ? new Merged(geometry, material, spans) : new THREE.Mesh(geometry, material);
      if (spans.length === 1 && spans[0]) tagSource(mesh, spans[0].source);
      mesh.name = `${batchName}: ${mat}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.userData.shadowWidth = NO_SHADOW;
      // The room linings and reveals of the partition belong to their own Kits.
      if (!distant) mesh.userData.courtMasonry = true;
      return mesh;
    };
    const remainingPlaced: Array<{ ornamentName: string; groups: { source: string; matrices: THREE.Matrix4[] }[] }> = [];
    for (const [ornamentName, groups] of placedPool) {
      const ornament = ornaments(ornamentName);
      if (bakeOrnamentIntoPool(pool, ornament, groups, 16000)) continue;
      remainingPlaced.push({ ornamentName, groups });
    }
    const matDistant = distant || batchName === 'Azarah: inner-coalesced';
    for (const [mat, entries, lod0Tris] of masonryBatches(pool, distant)) {
      const allParts = entries.flatMap((e) => e.parts);
      const maxPartLevels = Math.max(...allParts.map((part) => part.shapes.length));
      const material = palette.get(mat, matDistant);
      if (maxPartLevels > 1) {
        const levels = range(maxPartLevels);
        const versions = levels.map((k) => {
          const { geometry, spans } = joinWithSpans(entries, k, mat);
          const hasAO = bakeArchitecturalVertexAO(geometry, mat);
          return makePoolMesh(geometry, hasAO ? palette.getVertexAO(mat, matDistant) : material, spans, mat);
        });
        const errors = levels.map((k) => Math.max(...allParts.map((part) => part.errors[Math.min(k, part.errors.length - 1)]!)));
        batch.add(detailLevels(versions, errors));
        continue;
      }
      const lod0 = joinWithSpans(entries, 0, mat);
      const hasAO = bakeArchitecturalVertexAO(lod0.geometry, mat);
      const poolMat = hasAO ? palette.getVertexAO(mat, matDistant) : material;
      const full = makePoolMesh(lod0.geometry, poolMat, lod0.spans, mat);
      // Ask about the whole material, so even the smaller gate wings of a heavy one keep their copies for a distance.
      batch.add(lod0Tris > 2500 ? withCoarserMasonry(full, entries, mat, hasAO, (geometry, spans) => makePoolMesh(geometry, poolMat, spans, mat)) : full);
    }
    for (const { ornamentName, groups } of remainingPlaced) {
      const tagged = groups.flatMap((g) => g.matrices.map((matrix) => ({ matrix, source: g.source })));
      const ornament = ornaments(ornamentName);
      const weight = ornament.reduce((n, { geometry }) => n + triangles(geometry), 0);
      for (const crowd of sectors(tagged, () => weight, (item) => new THREE.Vector3().setFromMatrixPosition(item.matrix), ornamentName === 'column' ? COLUMN_SECTOR : INSTANCED_SECTOR)) {
        const sources = new Set(crowd.map((item) => item.source));
        // Preserve per-group sourceId when multiple sources share an ornament sector (single-source sectors stay one batch).
        const subGroups = sources.size > 1
          ? [...sources].map((source) => ({ source, matrices: crowd.filter((item) => item.source === source).map((item) => item.matrix) }))
          : [{ source: crowd[0]!.source, matrices: crowd.map((item) => item.matrix) }];
        for (const { source: groupSource, matrices: groupMatrices } of subGroups) {
          const size = Math.max(...groupMatrices.map((m) => m.getMaxScaleOnAxis()));
          for (const { mat, geometry, coarse = [], gone, shadow } of ornament) {
            const width = typeof shadow === 'number' ? shadow * AMAH : NO_SHADOW;
            const version = (g: THREE.BufferGeometry, count = groupMatrices.length): THREE.Mesh => {
              const mesh = new THREE.InstancedMesh(g, palette.get(mat, matDistant), count);
              for (let i = 0; i < count; i++) mesh.setMatrixAt(i, groupMatrices[i]!);
              mesh.computeBoundingSphere();
              mesh.name = ornamentName;
              mesh.castShadow = width !== NO_SHADOW;
              mesh.receiveShadow = true;
              mesh.matrixAutoUpdate = false;
              mesh.updateMatrix();
              mesh.userData.shadowWidth = width;
              mesh.userData.architecturalInstances = count > 1 && !isReseated(ornamentName);
              tagSource(mesh, groupSource);
              return mesh;
            };
            const skipLod0 = distant && ornamentName === 'column' && coarse.length > 0;
            const sculptAsset = !skipLod0
              ? (ornamentName === 'rosette' || ornamentName === 'rosetteIn'
                ? 'temple_rosette_sculpt'
                : ornamentName === 'pomegranate'
                  ? 'temple_pomegranate_sculpt'
                  : ornamentName === 'grapes'
                    ? 'temple_golden_vine_cluster_sculpt'
                    : ornamentName === 'palm' || ornamentName === 'palmGold' || ornamentName === 'palmIn'
                      ? 'temple_palm_relief_sculpt'
                      : undefined)
              : undefined;
            const versions = skipLod0
              ? coarse.map((c) => version(c.geometry))
              : [version(geometry), ...coarse.map((c) => version(c.geometry))];
            if (sculptAsset && versions[0]) versions[0].userData.sculptAsset = sculptAsset;
            if (ornamentName === 'column') versions[0]!.userData.holdsShape = true;
            const errors = skipLod0
              ? [0, ...coarse.slice(1).map((c) => c.error * size * AMAH)]
              : [0, ...coarse.map((c) => c.error * size * AMAH)];
            const plainest = coarse.at(-1)?.geometry ?? geometry;
            if (gone) {
              const none = version(plainest, 0);
              none.visible = false;
              versions.push(none);
              errors.push(gone * size * AMAH);
            }
            batch.add(versions.length > 1 ? detailLevels(versions, errors) : versions[0]!);
          }
        }
      }
    }
    mergeMatchingInstancedOrnaments(batch);
    group.add(batch);
  };

  // Outer-mount areas (60–120 m from any PointLight) share one outerPool for cross-area material & ornament coalescing.
  const outerPool = new Map<Mat, SourceParts[]>();
  const outerPlacedPool = new Map<string, { source: string; matrices: THREE.Matrix4[] }[]>();
  const outerArea = (name: string, source: string, build: (kit: Kit) => void): void => {
    const kit = new Kit(name, source, palette, ornaments, true, outerPool, outerPlacedPool);
    build(kit);
    group.add(kit.finish());
  };
  // Static inner court & exterior sanctuary masonry share one innerPool.
  // Interior mats (in*), paroches, variants, sanctuary-roof, the House, Kodesh HaKodashim, Gizrah, ulam_steps_12, and spring-outlet-herodian stay untouched.
  const EXTERIOR_INNER_MATS: ReadonlySet<Mat> = new Set<Mat>(['shish', 'limestone', 'gold', 'bronze', 'cedar', 'pave', 'kachal']);
  const HOUSE_EXTERIOR_MATS: ReadonlySet<Mat> = new Set<Mat>([...EXTERIOR_INNER_MATS, 'wave', 'marmora', 'dark', 'relief']);
  const innerPool = new Map<Mat, SourceParts[]>();
  const innerPlacedPool = new Map<string, { source: string; matrices: THREE.Matrix4[] }[]>();
  const innerArea = (name: string, source: string, build: (kit: Kit) => void, poolAllow?: ReadonlySet<Mat>, noPointLights = false): void => {
    const kit = new Kit(name, source, palette, ornaments, false, innerPool, innerPlacedPool, poolAllow, noPointLights);
    build(kit);
    const built = kit.finish();
    if (name === 'Ulam' || name === 'Heichal') mergeMatchingInstancedOrnaments(built, true);
    group.add(built);
  };
  masonry(() => {
    outerArea('Har HaBayis', 'outer_wall', buildMount);
    // The outer gates stand a quarter of a kilometre apart, so each one is an area. The inner gates are always in view together.
    for (const gate of GATES) if (!gate.inner) outerArea(`${gate.id} gate`, 'outer_gates', (kit) => buildGate(kit, gate));
    innerArea('inner gates', 'inner_gates', (kit) => {
      for (const gate of GATES) if (gate.inner) kit.wing(gate.id, () => buildGate(kit, gate));
      kit.about('north_inner_gate_porch', () => buildWashRoom(kit));
    });
    outerArea('Ezras HaChitzonah', 'outer_court_ritzpah', buildOuterCourt);
    // Its own mesh, because the pooled paving carries no tints. It lies at the level of the court, so it stays in every reading.
    const courtPaving = tagSource(new THREE.Mesh(layCourtPaving().build(), palette.getVertexAO('pave', true)), 'outer_court_ritzpah');
    courtPaving.name = 'outer-court-paving';
    courtPaving.receiveShadow = true;
    courtPaving.userData.shadowWidth = NO_SHADOW;
    group.add(courtPaving);
    const courtBands = tagSource(new THREE.Mesh(layCourtBands().build(), palette.get('courtBand', true)), 'outer_court_ritzpah');
    courtBands.name = 'outer-court-bands';
    courtBands.receiveShadow = true;
    courtBands.userData.shadowWidth = NO_SHADOW;
    group.add(courtBands);
    innerArea('Azarah', 'azarah', (kit) => buildInnerCourt(kit, reaches(STAIR_FOOT, 50, (_, y) => y)));
    for (const row of LISHKOS_HAKODESH) outerArea(`Lishkos HaKodesh, ${row.side}`, 'lishkos_hakodesh', (kit) => buildLishkos(kit, row));
    // Kept separate so `westernBuilding: 'open_yard'` can toggle it cleanly.
    area('Gizrah and Binyan Achorai', 'binyan_achorai', buildRear, true);
    area('ulam_steps_12', 'ulam_steps', buildUlamSteps);
    area('ulam_portal_14', 'sanctuary_facade', (kit) => buildUlamPortal(kit, ULAM.opening.z[1]), true);
    innerArea('the House', 'taim_side_chambers', (kit) => {
      buildPlinthAndStairs(kit);
      kit.about('sanctuary_facade', () => buildFront(kit));
      buildBody(kit);
    }, HOUSE_EXTERIOR_MATS, true);
    innerArea('Ulam', 'ulam', buildUlam, EXTERIOR_INNER_MATS);
    area('Beis HaChalifos', 'ulam', buildBeisHaChalifos);
  });
  setChalifosMode(group, 'active_niches');
  if (live) {
    // Kept outside Heichal's tagged group so transparent sunbeams never inherit sourceId = 'heichal'.
    const { beams } = live;
    group.add(beams);
  }
  masonry(() => {
    innerArea('Heichal', 'heichal', buildHeichal, EXTERIOR_INNER_MATS);
    area('Kodesh HaKodashim', 'kodesh_hakodashim', buildDevir);
  });
  const devirGroup = group.children.at(-1);
  innerArea('spring', 'prophetic_spring', (kit) => {
    const court = reaches(108, 250, () => COURT_WATER);
    raisedChannel(kit, court, 0);
    live?.stream(kit, group, make, court);
  }, EXTERIOR_INNER_MATS);
  // With restored masonry the pools hold only the kerbs of the stream, which are part of the restored batch.
  masonry(() => {
    flushPool(outerPool, outerPlacedPool, 'Har HaBayis: outer-coalesced', true);
    flushPool(innerPool, innerPlacedPool, 'Azarah: inner-coalesced', false);
  });
  // These area outlines are already in metres, with identity local transforms (including spring outlets).
  // `batchShadowOutlines` checks `standing(part)` so toggling `ulam_steps_12`, `open_yard`, or spring outlets updates shadows cleanly.
  const outlines: THREE.Mesh[] = [];
  group.traverse(part => {
    if (part instanceof THREE.Mesh && part.material === CASTER && part.geometry.index && part.geometry.index.count > 0) outlines.push(part);
  });
  // Restored outlines were simplified before they were recorded, and a second pass would change them.
  const finishedOutlines = new Set<THREE.Object3D>();
  if (restored) for (const object of stages.flat()) object.traverse((part) => finishedOutlines.add(part));
  for (const part of outlines) {
    if (finishedOutlines.has(part)) continue;
    const simplified = part.name === 'Ulam: shadow'
      ? simplifyShadowOutline(part.geometry, 0.16)
      : simplifyShadowOutline(part.geometry, 0.22);
    if (simplified !== part.geometry) {
      part.geometry.dispose();
      part.geometry = simplified;
    }
  }
  return { group, make, stages, outlines, devirGroup };
}

/** Worker entry. The kit needs material identity to merge ornaments, but no textures or renderer. */
export function buildMasonryRecord(): SavedMasonry | undefined {
  const materials = new Map<string, THREE.Material>();
  const token = (mat: Mat, distant = false, ao = false): THREE.Material => {
    const key = paletteKey(mat, distant && !mat.startsWith('in'), ao && ARCH_AO_MATS.has(mat) && !TINTED.has(mat));
    let material = materials.get(key);
    if (!material) {
      material = new THREE.Material();
      material.name = key;
      materials.set(key, material);
    }
    return material;
  };
  const palette: MasonryPalette = {
    get: token,
    getVertexAO: (mat, distant) => token(mat, distant, true),
    nameOf: (material) => materials.get(material.name) === material ? material.name : undefined,
  };
  const { stages } = assembleMasonry(palette);
  return recordMasonry(stages, palette);
}

/**
 * The groups 'ulam_steps_12' and 'ulam_portal_14' can be hidden for another shittah. The masonry comes from the last finished
 * `prefetchArchitectureGeometry`, if that found any, and is built here otherwise.
 */
export function buildTempleArchitecture(materials: MaterialLibrary): BuiltModule {
  const read = masonryRead;
  masonryRead = undefined;
  read?.cancel?.();
  const palette = createPalette(materials);
  let restored: THREE.Object3D[][] | undefined;
  if (read?.saved) {
    try {
      restored = restoreMasonry(read.saved, palette);
    } catch (error) {
      console.warn('The saved masonry cannot be used and is built again.', error);
      read.found = false;
    }
  }
  const beams = createSunbeamShafts();
  beams.userData.shadowWidth = NO_SHADOW;
  const updaters: Updater[] = [];
  const { group, make, stages, outlines, devirGroup } = assembleMasonry(palette, restored, {
    beams,
    stream: (kit, root, area, court) => updaters.push(...buildStream(kit, root, area, bedrockMaterial(materials, 'Stream bed rock'), court)),
  });
  areaBuilders.set(group, make);
  // Give the Devir its own cached clones of interior gold materials so a dedicated Devir CubeCamera probe
  // reflects the Aron and Paroches cleanly without affecting the Heichal.
  if (devirGroup) {
    const devirBaseSet = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    const devirTarget = activeDevirEnvMap ?? activeInteriorEnvMap ?? goldenRoom();
    const bindDevirMat = (mat: THREE.Material): THREE.Material => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      if (!mat.envMap || mat.name.includes('Paroches')) return mat;
      const existing = devirBaseSet.get(mat);
      if (existing) return existing;
      const clone = mat.clone();
      clone.name = mat.name;
      clone.onBeforeCompile = mat.onBeforeCompile;
      clone.customProgramCacheKey = mat.customProgramCacheKey;
      clone.envMap = devirTarget;
      clone.envMapIntensity = mat.envMapIntensity;
      clone.normalMap = mat.normalMap;
      clone.normalScale.copy(mat.normalScale);
      clone.defines = { ...mat.defines };
      clone.needsUpdate = true;
      devirBaseSet.set(mat, clone);
      palette.linkClone(mat, clone);
      activeDevirMats.add(new WeakRef(clone));
      return clone;
    };
    devirGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(bindDevirMat)
        : bindDevirMat(mesh.material);
    });
  }
  let saving: (() => void) | undefined;
  if (read?.key && !read.found) {
    const made = restored ? read.saved : recordMasonry(stages, palette);
    if (made) saving = saveMasonry(read, made);
  }
  if (read) read.saved = undefined;
  batchShadowOutlines(group, outlines);
  // Lean ~120-tri structural shadow proxy for the Ulam facade piers, jambs, lintel & Heichal doorway
  // so morning sunlight casts crisp portal shadows across the Ulam floor while keeping `Ulam: shadow` excluded.
  {
    const uParts: THREE.BufferGeometry[] = [];
    const addBoxM = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const g = new THREE.BoxGeometry((x1 - x0) * AMAH, (y1 - y0) * AMAH, (z1 - z0) * AMAH);
      g.translate(((x0 + x1) * 0.5) * AMAH, ((y0 + y1) * 0.5) * AMAH, ((z0 + z1) * 0.5) * AMAH);
      uParts.push(g);
    };
    const [fx0, fx1] = ULAM.facade.x;
    const [hx0, hx1] = HEICHAL.doorway.x;
    for (const s of signs) {
      // Ulam eastern portal piers. The part that narrows the doorway to fourteen amos casts with its own area, 'ulam_portal_14'.
      addBoxM(fx0, fx1, FLOOR, FLOOR + 40, s < 0 ? -ULAM.facade.z[1] : ULAM.interior.z[1], s < 0 ? -ULAM.interior.z[1] : ULAM.facade.z[1]);
      // Heichal doorway jambs inside the Ulam
      addBoxM(hx0, hx1, FLOOR, FLOOR + 20, s < 0 ? -10 : 5, s < 0 ? -5 : 10);
    }
    // Ulam lintel & upper front wall mass above the 40-amah doorway
    addBoxM(fx0, fx1, FLOOR + 40, FLOOR + 96, -ULAM.facade.z[1], ULAM.facade.z[1]);
    // Heichal lintel
    addBoxM(hx0, hx1, FLOOR + 20, FLOOR + 40.6, -10, 10);
    const merged = mergeGeometries(uParts, false)!;
    for (const p of uParts) p.dispose();
    const uShadow = new THREE.Mesh(merged, CASTER);
    uShadow.name = 'Ulam: structural-shadow';
    uShadow.castShadow = true;
    uShadow.receiveShadow = false;
    markShadowOnly(uShadow);
    group.add(uShadow);
  }
  // Chazon Ish (57.6 cm, 1.2× scale) retaining-wall skirt: at 1.2× around Even HaShtiyah, the 500×500
  // enclosure protrudes east past the fixed Herodian East Wall into the steep Kidron slope. A hollow
  // 4-sided foundation skirt (hidden at 48 cm) seats all protruding walls solidly into bedrock.
  {
    const outerM = 252.25 * AMAH;
    const thickM = 4.0 * AMAH;
    const topY = -5.5 * AMAH;
    const botY = -135 * AMAH;
    const h = topY - botY;
    const cy = (topY + botY) * 0.5;
    const outlet = streamOutlet(HERODIAN_EAST_EDGE);
    const parts = [
      new THREE.BoxGeometry(outerM * 2, h, thickM).translate(0, cy, -outerM + thickM * 0.5),
      new THREE.BoxGeometry(outerM * 2, h, thickM).translate(0, cy, outerM - thickM * 0.5),
      new THREE.BoxGeometry(thickM, h, (outerM - thickM) * 2).translate(-outerM + thickM * 0.5, cy, 0),
      new THREE.BoxGeometry(thickM, h, (outerM - thickM) * 2).translate(outerM - thickM * 0.5, cy, 0),
      // Pier that carries the channel out to the outlet of the stream, which is made for the wall of the 48 cm amah.
      ...([[250, HERODIAN_EAST_EDGE + 1.1, -3.55, outlet.half], [HERODIAN_EAST_EDGE + 1, HERODIAN_EAST_EDGE + 3.6, outlet.sill + 0.1, outlet.half + 1.6]] as const)
        .map(([x0, x1, top, wide]) => new THREE.BoxGeometry((x1 - x0) * AMAH, top * AMAH - botY, wide * 2 * AMAH)
          .translate((x0 + x1) / 2 * AMAH, (top * AMAH + botY) / 2, outlet.z * AMAH)),
    ].map((g) => {
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      return applyBoxUV(nonIdx, [LARGE_COURSES[0] * AMAH, LARGE_COURSES[1] * AMAH]);
    });
    const merged = mergeGeometries(parts, false)!;
    for (const p of parts) p.dispose();
    // `limestone` enables `vertexColors = true` (`TINTED`); populate white vertex colors so it never renders black.
    const vCount = merged.getAttribute('position').count;
    merged.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3).fill(1), 3));
    const skirt = new THREE.Mesh(merged, palette.get('limestone', true));
    skirt.name = 'chazon-ish-foundation-skirt';
    skirt.visible = false;
    skirt.castShadow = false;
    skirt.receiveShadow = true;
    skirt.userData.sourceId = 'har_habayis';
    group.add(skirt);

    // Dress the three sides that stand past the Herodian East Wall like the walls beside them: plain courses,
    // a stepped socle and a bedrock collar. The ground is only known in world metres, so they are laid there, at the length
    // of the amah in view, and brought back into the scale of the group. Until then each is a plain box of its size.
    const dressed = ([['chazon-ish-wall-dressing', palette.get('limestone', true)], ['chazon-ish-wall-bedrock', bedrockMaterial(materials, 'Chazon Ish wall bedrock')]] as const)
      .map(([name, material]) => {
        const mesh = tagSource(new THREE.Mesh(new THREE.BoxGeometry(outerM * 0.3, h, outerM * 2.1).translate(outerM, cy, 0), material), 'har_habayis');
        mesh.name = name;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.userData.shadowWidth = NO_SHADOW;
        skirt.add(mesh);
        return mesh;
      });
    let dressedAt = 1;
    updaters.push(() => {
      const scale = group.matrixWorld.elements[0]!;
      if (!skirt.visible || scale === dressedAt || scale <= 1.01) return;
      dressedAt = scale;
      layFoundationDressing(scale, outerM, topY, outlet).forEach((faces, i) => {
        const relaid = faces.build().translate(-SCALE_PIVOT_METERS[0], 0, 0).scale(1 / scale, 1 / scale, 1 / scale).translate(SCALE_PIVOT_METERS[0], 0, 0);
        relayGeometry(dressed[i]!.geometry, relaid);
      });
    });
  }
  updaters.push(...buildLight(group, beams));
  const lampFlame = palette.get('lampFlame', true) as THREE.MeshStandardMaterial;
  updaters.push(() => {
    lampFlame.emissiveIntensity = lerp(...LAMP_FLAME, THREE.MathUtils.smoothstep(SHARED_FIRE_LIGHTS.uLampGlow.value, 0.24, 1));
  });
  let ornamentSwapper: SculptedAssetSwapper | null = null;
  let ornamentDisposed = false;
  let ornamentToken = 0;

  return {
    group,
    update(elapsed) {
      palette.sync();
      for (const update of updaters) update(elapsed);
    },
    syncMaterials() {
      palette.sync();
    },
    async setOrnamentQuality(q) {
      const myToken = ++ornamentToken;
      if (q !== 'high' && q !== 'ultra') {
        if (ornamentSwapper) await ornamentSwapper.setQuality(q);
        return;
      }
      if (!ornamentSwapper) {
        const mod = await importOptionalChunk(/sculptedOrnamentLoader/i, () => import('./sculptedOrnamentLoader'));
        if (!mod?.createSculptedAssetSwapper) {
          console.warn('[templeArchitecture] sculptedOrnamentLoader unavailable; keeping procedural fallback.');
          return;
        }
        if (ornamentDisposed || myToken !== ornamentToken) return;
        ornamentSwapper = mod.createSculptedAssetSwapper(group, { ornamentScale: AMAH });
      }
      return ornamentSwapper.setQuality(q);
    },
    dispose() {
      ornamentDisposed = true;
      ++ornamentToken;
      saving?.();
      ornamentSwapper?.dispose();
      const disposed = new Set<THREE.BufferGeometry>();
      group.traverse((obj) => {
        const g = (obj as THREE.Mesh).geometry;
        if (g && !disposed.has(g)) {
          disposed.add(g);
          g.dispose();
        }
      });
    },
  };
}

/** Builds only what the earlier Temples copy (`LENT`), and passes over everything around it. */
class LentKit extends Kit {
  override add(...args: Parameters<Kit['add']>): void {
    if (LENT.has(this['source'])) super.add(...args);
  }

  override put(...args: Parameters<Kit['put']>): void {
    if (LENT.has(this['source'])) super.put(...args);
  }

  override castOutline(): void { /* The House around these parts is not here, so there is no shadow to stand in for. */ }
}

/**
 * The parts and materials that the earlier Temples take from the Third House, without the House itself: the doors of the
 * Heichal, the golden vine, the Even HaShtiyah, the materials of the rooms, and the kit behind `buildArea`. A visitor who opens
 * on an earlier era then does not wait for masonry that is not shown. Nothing here is ever drawn. `templeEras.ts` finds each
 * part by the name that it has in `buildTempleArchitecture`, and the copies come out the same.
 */
export function buildLentArchitecture(materials: MaterialLibrary): BuiltModule {
  const group = new THREE.Group();
  group.name = 'temple-architecture';
  group.visible = false;
  const palette = createPalette(materials);
  const ornaments = createOrnaments();
  const finish = (kit: Kit, build: (kit: Kit) => void): THREE.Group => {
    build(kit);
    return kit.finish();
  };
  const make: AreaBuilder = (name, source, build, distant = false) =>
    finish(new Kit(name, source, palette, ornaments, distant), build);
  areaBuilders.set(group, make);
  group.add(
    finish(new LentKit('Ulam', 'ulam', palette, ornaments), buildUlam),
    finish(new LentKit('Kodesh HaKodashim', 'kodesh_hakodashim', palette, ornaments), buildDevir),
  );
  // The rooms of the earlier Temples find their materials by name. As in the Third House, the floor that they take is the
  // copy that mirrors the Devir.
  const floor = palette.get('inFloor') as THREE.MeshStandardMaterial;
  const devirFloor = floor.clone();
  devirFloor.name = floor.name;
  devirFloor.onBeforeCompile = floor.onBeforeCompile;
  devirFloor.customProgramCacheKey = floor.customProgramCacheKey;
  devirFloor.defines = { ...floor.defines };
  palette.linkClone(floor, devirFloor);
  registerInteriorEnvMaterial(devirFloor, 'devir');
  const swatches = new THREE.Mesh(new THREE.BufferGeometry(), [
    ...(['inGold', 'inRelief', 'inCedar'] as const).map((mat) => palette.get(mat)), floor, devirFloor,
  ]);
  swatches.name = 'room materials';
  group.add(swatches);
  return {
    group,
    update() { palette.sync(); },
    syncMaterials() { palette.sync(); },
  };
}

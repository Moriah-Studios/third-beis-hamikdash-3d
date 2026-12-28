/**
 * Procedural PBR materials.
 *
 * Every map is computed from seeded periodic noise and Canvas2D drawings, so
 * there are no image files to load and every texture repeats without seams.
 * For each material one height field drives the normal map, the cavity
 * occlusion and part of the roughness, which keeps the three consistent.
 *
 * Maps: `map` (sRGB albedo), `normalMap` (linear), and one packed linear
 * texture with R = occlusion, G = roughness, B = metalness. Roughness and
 * metalness are stored as absolute values, so `material.roughness` and
 * `material.metalness` stay at 1 and act as multipliers.
 *
 * Texture scale: 1 UV unit = one tile. `TILE_METERS` gives the real size of a
 * tile. Call `applyBoxUV(geometry, TILE_METERS.jerusalemLimestone)` on a mesh
 * and its blocks come out at the right size.
 */
import * as THREE from 'three';
import { FLAGSTONE_RELIEF, GLSL_CLOUD_SHADOW, GLSL_FIRE_LIGHTS, GLSL_GOLD_FLOOR, GLSL_HORIZON, GLSL_LAND_LOOK, GLSL_NEAR_SHADOW, GLSL_SAMPLE_NOISE_2D, GLSL_WORLD_POSITION, SHARED_DETAIL_MAPS, SHARED_FIRE_LIGHTS, SHARED_HORIZON_UNIFORMS, SHARED_NEAR_SHADOW, SHARED_WEATHER, addGateSway, enableSolidCrossSection, getSharedNoise2D } from './shaders';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export { SHARED_WEATHER };

export type MaterialQuality = 'low' | 'medium' | 'high' | 'ultra';

// Lazy photo loads (including earlier eras) share the scene's active preset.
let activeQuality: MaterialQuality = 'low';
export function textureQuality(): MaterialQuality {
  return activeQuality;
}

export function textureCap(quality: MaterialQuality, aerial = false): number | undefined {
  if (quality === 'low') return aerial ? 1024 : 512;
  if (quality === 'medium') return aerial ? 2048 : 1024;
  if (quality === 'high') return aerial ? 2048 : undefined;
  return undefined;
}

export function cappedDimensions(width: number, height: number, cap?: number): readonly [number, number] {
  const scale = cap ? Math.min(1, cap / Math.max(width, height)) : 1;
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Return true when `renderer` is Three.js's WebGPURenderer (which forbids 3-channel RGB8 textures). */
export function isWebGpuRenderer(renderer: THREE.WebGLRenderer): boolean {
  return Boolean((renderer as unknown as { isWebGPURenderer?: boolean }).isWebGPURenderer);
}

/** Expand packed 3-channel RGB bytes into 4-channel RGBA bytes (alpha = 255) for WebGPU `rgba8unorm`. */
export function rgbToRgba(rgb: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    out[j] = rgb[i]!;
    out[j + 1] = rgb[i + 1]!;
    out[j + 2] = rgb[i + 2]!;
    out[j + 3] = 255;
  }
  return out;
}

/** Read max texture anisotropy safely across both WebGLRenderer and WebGPURenderer. */
export function getRendererMaxAnisotropy(renderer: THREE.WebGLRenderer): number {
  const cap = (renderer as unknown as { capabilities?: { getMaxAnisotropy?: () => number } }).capabilities;
  if (cap && typeof cap.getMaxAnisotropy === 'function') return cap.getMaxAnisotropy();
  const webgpu = renderer as unknown as { getMaxAnisotropy?: () => number };
  if (typeof webgpu.getMaxAnisotropy === 'function') return webgpu.getMaxAnisotropy();
  return 8;
}

/** Read max 2D texture dimension safely across both WebGLRenderer and WebGPURenderer. */
export function getRendererMaxTextureSize(renderer: THREE.WebGLRenderer): number {
  const cap = (renderer as unknown as { capabilities?: { maxTextureSize?: number } }).capabilities;
  if (cap && typeof cap.maxTextureSize === 'number') return cap.maxTextureSize;
  const webgpu = renderer as unknown as { backend?: { device?: { limits?: { maxTextureDimension2D?: number } } } };
  return webgpu.backend?.device?.limits?.maxTextureDimension2D ?? 8192;
}

/** Quality-aware anisotropy caps: ORM maps stay capped at 4 on low/medium and rise to 8 on high/ultra. */
export function anisotropyFor(
  quality: MaterialQuality | undefined,
  maxAnisotropy: number,
): { color: number; orm: number } {
  const tier = quality ?? activeQuality;
  const color = Math.max(1, Math.min(maxAnisotropy, tier === 'low' ? 2 : tier === 'medium' ? 4 : 8));
  const orm = Math.max(1, Math.min(color, tier === 'low' || tier === 'medium' ? 4 : 8));
  return { color, orm };
}

export interface LinkedCloneOptions {
  /** Keep the clone's own diffuse color/tint when syncing from the library material. */
  preserveColor?: boolean;
  /** Keep the clone's own roughness scalar when syncing from the library material. */
  preserveRoughness?: boolean;
  /** Keep the clone's own metalness scalar when syncing from the library material. */
  preserveMetalness?: boolean;
  /** Keep the clone's own normalScale when syncing from the library material. */
  preserveNormalScale?: boolean;
  /** Do not overwrite the clone's map slots when syncing. */
  skipMaps?: boolean;
  /** Keep the clone's own normalMap (e.g. `inFloor`'s `beatenGoldNormal`). */
  skipNormalMap?: boolean;
  /** Optional callback run after each sync so custom FINISH multipliers/envMaps stay applied. */
  onSync?: (clone: THREE.MeshStandardMaterial, source: THREE.MeshStandardMaterial) => void;
}

export interface LinkedVariantOptions extends LinkedCloneOptions {
  name?: string;
  noPointLights?: boolean;
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  side?: THREE.Side;
}

export interface MaterialLibrary {
  /** Creamy-white polished marble with fine calcite veins. */
  readonly avneiShish: THREE.MeshStandardMaterial;
  /** Blue-grey sea-veined marble. Sukkah 51b. */
  readonly avneiKachal: THREE.MeshStandardMaterial;
  /** Green-tinted veined marble. Sukkah 51b. */
  readonly avneiMarmora: THREE.MeshStandardMaterial;
  /** Alternating projecting and recessed courses of all three marbles. Sukkah 51b, Bava Basra 4a. */
  readonly marbleWaveWall: THREE.MeshStandardMaterial;
  /** Dressed ashlar blocks with drafted margins. */
  readonly jerusalemLimestone: THREE.MeshStandardMaterial;
  /** Ritzpah: octagon slabs with small blue-grey squares. */
  readonly courtyardPavement: THREE.MeshStandardMaterial;
  /** Rounded unhewn stones under lime whitewash. Middos 3:4. */
  readonly altarWhitewash: THREE.MeshStandardMaterial;
  /** Red line around the Mizbeach. Middos 3:1. */
  readonly chutHaSikra: THREE.MeshStandardMaterial;
  readonly pureGold: THREE.MeshStandardMaterial;
  /** Cheruvim and palms in gold relief. Yechezkel 41:18–25. */
  readonly goldCheruvimRelief: THREE.MeshStandardMaterial;
  /** Nechoshes mutz'hav. Yoma 38a. */
  readonly corinthianBronze: THREE.MeshStandardMaterial;
  readonly lebanonCedar: THREE.MeshStandardMaterial;
  /** One whole curtain: map UV 0..1 across the full Paroches, not per metre. */
  readonly parochesBackTapestry: THREE.MeshPhysicalMaterial;
  readonly parochesTapestry: THREE.MeshPhysicalMaterial;
  readonly tashbetzLinen: THREE.MeshPhysicalMaterial;
  readonly avnetFabric: THREE.MeshPhysicalMaterial;
  readonly meilTecheiles: THREE.MeshPhysicalMaterial;
  readonly ephodFabric: THREE.MeshPhysicalMaterial;
  readonly silverVessel: THREE.MeshStandardMaterial;
  readonly evenHaShtiyah: THREE.MeshStandardMaterial;
  /**
   * A copy of a library material with its own repeat count. It shares the GPU
   * image data. The library owns the copy and returns the same one for the
   * same arguments.
   */
  tiled(name: MaterialName, repeatU: number, repeatV: number): THREE.MeshStandardMaterial;
  /** Build textures now instead of on first use. Builds all when `names` is omitted. */
  prewarm(names?: readonly MaterialName[]): void;
  /** Adjust texture anisotropy live when picture quality changes. */
  setQuality(quality: MaterialQuality): void;
  /** Directly set color/normal and ORM anisotropy across all initialized materials. */
  setAnisotropy(colorAnisotropy: number, ormAnisotropy?: number): void;
  /**
   * Link an existing clone of `sourceName` so runtime quality reloads (`syncLinked`)
   * keep its maps and PBR scalars in sync. Returns an unlink callback for disposal.
   */
  linkClone(sourceName: MaterialName, clone: THREE.MeshStandardMaterial, opts?: LinkedCloneOptions): () => void;
  /**
   * Create a linked variant of `sourceName` WITHOUT reading deferred `deferMaps`
   * getters, so callers constructed before photos load (like terrain/retaining walls)
   * avoid wasted synchronous procedural painting and receive photo maps once synced.
   */
  createLinkedVariant(
    sourceName: MaterialName,
    opts?: LinkedVariantOptions,
  ): { material: THREE.MeshStandardMaterial; dispose: () => void };
  /** Propagate updated base textures/scalars to cached `tiled()` clones and linked variants. */
  syncLinked(name?: MaterialName): void;
  /**
   * Dispose cached `tiled()` clones no longer referenced by any material in
   * `activeRoot` (never touches base library materials or live texture instances).
   * Returns the number of evicted tiled clones.
   */
  evictUnusedTiles(activeRoot: THREE.Object3D): number;
  dispose(): void;
}

export const MATERIAL_NAMES = [
  'avneiShish', 'avneiKachal', 'avneiMarmora', 'marbleWaveWall', 'jerusalemLimestone',
  'courtyardPavement', 'altarWhitewash', 'chutHaSikra', 'pureGold', 'goldCheruvimRelief',
  'corinthianBronze', 'lebanonCedar', 'parochesTapestry', 'parochesBackTapestry', 'tashbetzLinen', 'avnetFabric',
  'meilTecheiles', 'ephodFabric', 'silverVessel', 'evenHaShtiyah',
] as const;
export type MaterialName = (typeof MATERIAL_NAMES)[number];

/** Real width and height of one texture tile, in metres. */
export const TILE_METERS: Readonly<Record<MaterialName, readonly [u: number, v: number]>> = {
  avneiShish: [3, 3],
  avneiKachal: [3, 3],
  avneiMarmora: [3, 3],
  marbleWaveWall: [12.0, 5.76], // 6 courses of 2 amos
  jerusalemLimestone: [11.5, 9.2], // 8 courses × 4 cols -> 1.15 m × 2.88 m courses
  courtyardPavement: [5.6, 5.6], // 4 running courses of dressed 1.4 m limestone flagstones
  altarWhitewash: [2.4, 2.4],
  chutHaSikra: [1, 1],
  pureGold: [0.6, 0.6],
  goldCheruvimRelief: [2.88, 2.88],
  corinthianBronze: [0.8, 0.8],
  lebanonCedar: [1.92, 1.92],
  parochesBackTapestry: [9.6, 19.2],
  parochesTapestry: [9.6, 19.2], // the whole curtain, 20 × 40 amos
  tashbetzLinen: [0.16, 0.16],
  avnetFabric: [0.16, 0.16],
  meilTecheiles: [0.16, 0.16],
  ephodFabric: [0.12, 0.12],
  silverVessel: [0.6, 0.6],
  evenHaShtiyah: [2, 2],
};

/**
 * Give a geometry box-projected UVs measured in metres: each triangle is
 * projected along the main axis of its normal. Vertical faces keep V upwards.
 * Returns a non-indexed geometry, because corners need different UVs per face.
 * Bake rotation and scale into the geometry first. `offset` moves the pattern,
 * so separate pieces of one wall can line up.
 */
export function applyBoxUV(
  geometry: THREE.BufferGeometry,
  tile: number | readonly [number, number],
  offset: readonly [x: number, y: number, z: number] = [0, 0, 0],
): THREE.BufferGeometry {
  const [tu, tv] = typeof tile === 'number' ? [tile, tile] : tile;
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const n = b.sub(a).cross(c.sub(a));
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k) + offset[0];
      const y = p.getY(i + k) + offset[1];
      const z = p.getZ(i + k) + offset[2];
      let u: number;
      let v: number;
      if (ay >= ax && ay >= az) { u = x; v = -z * Math.sign(n.y || 1); }
      else if (ax >= az) { u = -z * Math.sign(n.x); v = y; }
      else { u = x * Math.sign(n.z); v = y; }
      uv[(i + k) * 2] = u / tu;
      uv[(i + k) * 2 + 1] = v / tv;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export interface MacroVariationOptions {
  /** Multiplier for close-up distance-faded micro-roughness & grain breakup (default 1). */
  roughAmount?: number;
  /** Multiplier for horizontal ledge dust & deep outer-wall base grounding (default 0.8). */
  weathering?: number;
  /** Enable tangent-space 6-step Parallax Occlusion Mapping using ORM alpha height channel (default false). */
  pom?: boolean;
  /** Use beaten-gold micro-normal detail map instead of crystalline limestone micro-normal (default false). */
  isGold?: boolean;
  /**
   * The photograph of this material is a course of cut stones, so each place in a wall or a floor may show another
   * stone of it (see STONE_LATTICES). It takes effect only while the photograph is on the material (default false).
   */
  stones?: boolean;
  /**
   * Dry polish, 0 to 1: how far the stone smooths out where the eye grazes it (default 0). Stone that feet and hands
   * have worn mirrors the sky there, and stays matt seen from above. It never gets as smooth as wet stone.
   */
  polish?: number;
  /** Carved gold only: burnish the raised parts and leave the hollows matt and darker, 0 to 1 (see CARVED_GOLD, default 0). */
  burnish?: number;
}

/**
 * How the stones lie in the two photographs that cover most of the Mount. Both are true courses: every stone of one
 * photograph has the same size, so any stone can stand in the place of any other and all joints still meet. Without
 * that, the same 32 stones and 8 slabs come back every 11.5 m and 5.6 m, which reads as a printed grid from above.
 *
 * `cols` × `rows` stones make one tile. `even` and `odd` give where the first joint stands in the courses 0, 2, 4...
 * and 1, 3, 5... from the bottom, as a share of the width. `plain` is the share of the slabs that lose their dark
 * corner insets.
 */
export const STONE_LATTICES = {
  ashlar: { cols: 4, rows: 8, even: 0.125, odd: 0, plain: 0 },
  slabs: { cols: 2, rows: 4, even: 0.1245, odd: 0.2975, plain: 0.6 },
} as const;
export type StoneLattice = keyof typeof STONE_LATTICES;

/** Mark a photograph as a course of stones. Copies of the texture keep the mark; painted maps never have it. */
export function markStoneLattice(photo: THREE.Texture | null | undefined, lattice: StoneLattice): void {
  if (photo) photo.userData.tbStoneLattice = lattice;
}

/** `cols`, `rows`, `even`, `odd` of the photograph on a material, or zeros when it has none. */
export function stoneLatticeOf(map: THREE.Texture | null | undefined, out: THREE.Vector4): THREE.Vector4 {
  const lattice = STONE_LATTICES[map?.userData.tbStoneLattice as StoneLattice];
  return lattice ? out.set(lattice.cols, lattice.rows, lattice.even, lattice.odd) : out.set(0, 0, 0, 0);
}
export const stonePlainShareOf = (map: THREE.Texture | null | undefined): number =>
  STONE_LATTICES[map?.userData.tbStoneLattice as StoneLattice]?.plain ?? 0;

/**
 * Tones of cut stone from one quarry, darkest to lightest and rose to honey: how far each stone strays. `depth` is the
 * colour that sun and air have brought out in it, as a multiple of the colour in the photograph. The photographs were
 * taken in flat light. It works on pale stone only, for stone with much colour of its own would turn to mustard: it comes
 * in over `pale`, the darkest channel divided by the brightest. `relief` darkens what is darker than `face`, the
 * brightness of a clean stone face, so that the joints and the tooling show under the noon sun.
 */
export const STONE_TONES = { light: 0.12, warm: 0.045, blue: 0.08, depth: 1.12, pale: [0.4, 0.62], relief: 0.45, face: 0.66 } as const;
/** How much light the darkest rain streak takes from a wall. */
export const STREAK_DEPTH = 0.2;
/** The smoothest that dry stone gets, and the share of its roughness that a full polish leaves at a grazing angle. */
export const DRY_POLISH = { floor: 0.56, share: 0.72 } as const;
/**
 * The photograph of the carved gold holds less than half of the light that gold throws back, so whole walls looked like
 * clay. `gain` lifts it, `power` sets the raised parts apart from the hollows around `mean`, and `most` is the light that
 * beaten gold throws back. Hollows are `matt` times as rough as the photograph says, and raised parts `bright` times.
 */
export const CARVED_GOLD = { gain: 1.6, power: 0.65, mean: 0.43, most: 0.78, matt: 1.25, bright: 0.76 } as const;
/**
 * Hollows and joints lie in the shade of their own edges, in full sun too. The cavity map dims the light of the sky in
 * them, and this is the share of it that dims the sun and the lamps as well. It draws the joints of the stones on a
 * phone, which has no contact shade.
 */
export const CREVICE_SHADE = 0.75;

/**
 * `tbStoneMove`: how far to move the texture coordinate `at`, so that its place shows another stone. `cell` gets the
 * number of the place, and it is the seed for the tone of the stone. The TSL twin is `stoneMove` in tslShaders.ts.
 */
const GLSL_STONE_LATTICE = /* glsl */ `
uniform vec4 uTbLattice;
uniform float uTbPlain;
vec3 tbCellHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
vec2 tbStoneMove(vec2 at, out vec2 cell) {
  float row = floor(at.y * uTbLattice.y);
  float joint = mod(row, 2.0) < 0.5 ? uTbLattice.z : uTbLattice.w;
  float along = (at.x - joint) * uTbLattice.x;
  cell = vec2(floor(along), row);
  vec3 pick = tbCellHash(cell);
  float up = floor(pick.x * uTbLattice.y);
  float across = floor(pick.y * uTbLattice.x);
  float other = mod(row + up, 2.0) < 0.5 ? uTbLattice.z : uTbLattice.w;
  vec2 move = vec2(across / uTbLattice.x + other - joint, up / uTbLattice.y);
  if (pick.z < uTbPlain) {
    // Cover the corner insets with the face of the same slab. The joint around the slab stays.
    vec2 inSlab = vec2(fract(along), fract(at.y * uTbLattice.y)) - 0.5;
    vec2 off = abs(inSlab);
    if (off.x > 0.383 && off.x < 0.489 && off.y > 0.27) move.x -= sign(inSlab.x) * 0.125;
  }
  return move;
}`;

/**
 * Break up visible repetition on large surfaces with slow brightness/warmth
 * variation + stochastic per-tile block tinting, Phase 1 geometric specular AA
 * (`dFdx`/`dFdy` normal-variance roughness clamp), Phase 2 distance-faded
 * micro-roughness & weathering, AND Phase 6 RNM micro-normals, 6-step POM,
 * Kiyor/stream wet-stone margins, Mizbeach hearth grounding, and 3-slot live firelight pool.
 */
export function addMacroVariation(
  material: THREE.MeshStandardMaterial,
  amount = 0.12,
  metres = 11,
  options?: MacroVariationOptions,
): void {
  const roughAmount = options?.roughAmount ?? 1.0;
  const weathering = options?.weathering ?? 0.8;
  const pomStrength = options?.pom ? 0.022 : 0.0;
  const isGold = options?.isGold === true;
  const stones = options?.stones === true && !isGold;
  const polish = isGold ? 0 : options?.polish ?? 0;
  /** The land of the eras (sand, hills, fields) comes without options, and brings its colour in the corners of the mesh. */
  const land = !isGold && options === undefined;
  const burnish = isGold ? options?.burnish ?? 0 : 0;
  const noiseTex = getSharedNoise2D();
  material.onBeforeCompile = function (this: THREE.MeshStandardMaterial | undefined, shader) {
    if (stones) {
      // Copies of this material run this hook too, and some of them carry another photograph. So ask the material
      // that draws, at each draw: its map can also arrive or go long after the program was made.
      const drawn = this ?? material;
      const lattice = new THREE.Vector4();
      shader.uniforms.uTbLattice = { get value() { return stoneLatticeOf(drawn.map, lattice); } } as THREE.IUniform;
      shader.uniforms.uTbPlain = { get value() { return stonePlainShareOf(drawn.map); } } as THREE.IUniform;
    }
    Object.assign(shader.uniforms, {
      uTbWeatherRain: SHARED_WEATHER.uRain, uTbWeatherWet: material.name === 'lebanonCedar' ? { value: 0 } : SHARED_WEATHER.uWetness,
      uTbWeatherTime: SHARED_WEATHER.uTime,
      uTbCloudTime: SHARED_WEATHER.uTime, uTbCloudCover: SHARED_WEATHER.uCloudCover,
    });
    shader.uniforms.uTbMacro = { value: new THREE.Vector2(amount, 1 / metres) };
    shader.uniforms.uTbMacroOpt = { value: new THREE.Vector2(roughAmount, weathering) };
    shader.uniforms.uTbPom = { value: pomStrength };
    if (isGold) shader.uniforms.uTbBurnish = { value: burnish };
    else {
      shader.uniforms.uTbPolish = { value: polish };
      shader.uniforms.uTbLand = { value: land && (this ?? material).vertexColors ? 1 : 0 };
    }
    shader.uniforms.uTbMicroScale = { value: isGold ? 3.2 : 4.2 };
    shader.uniforms.uTbMicroNormal = isGold ? SHARED_DETAIL_MAPS.beatenGoldNormal : SHARED_DETAIL_MAPS.stoneMicroNormal;
    shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
    shader.uniforms.uTbPomScale = SHARED_DETAIL_MAPS.pomScale;
    shader.uniforms.uTbFirePos = SHARED_FIRE_LIGHTS.uPos;
    shader.uniforms.uTbFireCol = SHARED_FIRE_LIGHTS.uCol;
    shader.uniforms.uTbNearShadowMap = SHARED_NEAR_SHADOW.uMap;
    shader.uniforms.uTbNearShadowMatrix = SHARED_NEAR_SHADOW.uMatrix;
    shader.uniforms.uTbNearShadowParams = SHARED_NEAR_SHADOW.uParams;
    shader.uniforms.uGlowDirection = SHARED_HORIZON_UNIFORMS.uGlowDirection;
    shader.uniforms.uHorizonSun = SHARED_HORIZON_UNIFORMS.uHorizonSun;
    shader.uniforms.uHorizonAnti = SHARED_HORIZON_UNIFORMS.uHorizonAnti;
    shader.uniforms.uNoise2D = { value: noiseTex };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTbMacro;\nvarying vec3 vTbMacroN;')
      .replace('#include <begin_vertex>',
        `#include <begin_vertex>\n${GLSL_WORLD_POSITION}\nvTbMacro = tbWorld4.xyz;\n`
        + `vec3 tbWN = objectNormal;\n`
        + `#ifdef USE_BATCHING\n`
        + `  mat3 tbBm = mat3(batchingMatrix);\n`
        + `  tbWN /= max(vec3(dot(tbBm[0], tbBm[0]), dot(tbBm[1], tbBm[1]), dot(tbBm[2], tbBm[2])), vec3(1e-8));\n`
        + `  tbWN = tbBm * tbWN;\n`
        + `#endif\n`
        + `#ifdef USE_INSTANCING\n`
        + `  mat3 tbIm = mat3(instanceMatrix);\n`
        + `  tbWN /= max(vec3(dot(tbIm[0], tbIm[0]), dot(tbIm[1], tbIm[1]), dot(tbIm[2], tbIm[2])), vec3(1e-8));\n`
        + `  tbWN = tbIm * tbWN;\n`
        + `#endif\n`
        + `mat3 tbMm = mat3(modelMatrix);\n`
        + `tbWN /= max(vec3(dot(tbMm[0], tbMm[0]), dot(tbMm[1], tbMm[1]), dot(tbMm[2], tbMm[2])), vec3(1e-8));\n`
        + `vTbMacroN = tbMm * tbWN;`);

    let frag = shader.fragmentShader
      .replace('#include <common>',
        `#include <common>\nvarying vec3 vTbMacro;\nvarying vec3 vTbMacroN;\nuniform float uTbWeatherRain, uTbWeatherWet, uTbWeatherTime;\nuniform vec2 uTbMacro;\nuniform vec2 uTbMacroOpt;\nuniform float uTbPom;\nuniform float uTbPomScale;\nuniform float uTbMicroScale;\nuniform sampler2D uTbMicroNormal;\nuniform float uTbDetailReady;\n${GLSL_SAMPLE_NOISE_2D}
${isGold ? 'uniform float uTbBurnish;' : 'uniform float uTbPolish;\nuniform float uTbLand;\n' + GLSL_LAND_LOOK + '\n#define TB_CLOUD_WORLD vTbMacro\n#define TB_CLOUD_MASONRY\n' + GLSL_CLOUD_SHADOW}
${GLSL_FIRE_LIGHTS}\n${GLSL_NEAR_SHADOW}\n${GLSL_HORIZON}\n${stones ? GLSL_STONE_LATTICE : ''}`);

    // Read a map at the moved place. Next to a joint the move jumps, so the mip level must come from the plain
    // coordinate, or every stone would get a blurred rim.
    const sampleStone = (chunk: string, map: string, at: string): string => chunk.replace(
      `texture2D( ${map}, ${at} )`,
      stones ? `textureGrad( ${map}, ${at} + tbPomOff, dFdx( ${at} ), dFdy( ${at} ) )` : `texture2D( ${map}, ${at} + tbPomOff )`,
    );

    // Compute 6-step tangent-space Parallax Occlusion Mapping offset unconditionally before map sampling.
    const pomHeader = /* glsl */ `
      vec2 tbStone = vec2(0.0);
      vec2 tbStoneCell = vec2(0.0);
      ${stones ? `
      #ifdef USE_MAP
        if (uTbLattice.x > 0.0) tbStone = tbStoneMove(vMapUv, tbStoneCell);
      #endif` : ''}
      vec2 tbPomOff = tbStone;
      vec3 tbWorldN = length(vTbMacroN) > 1e-6 ? normalize(vTbMacroN) : vec3(0.0, 1.0, 0.0);
      vec3 tbCamVec = vTbMacro - cameraPosition;
      float tbCamDist = length(tbCamVec);
      #if defined( USE_MAP ) && defined( USE_ROUGHNESSMAP )
        // Every term of this test is a uniform, so all pixels take the same path and the derivatives inside stay
        // defined. It only leaves out materials whose fade below is 0 everywhere (no POM, detail maps not ready, or
        // a fast preset), which then skip the four derivatives as well.
        if (uTbPom >= 0.001 && uTbDetailReady * uTbPomScale > 0.0) {
        vec3 tbDpx = dFdx(vTbMacro);
        vec3 tbDpy = dFdy(vTbMacro);
        vec2 tbDux = dFdx(vMapUv);
        vec2 tbDuy = dFdy(vMapUv);
        float tbPomFade = (1.0 - smoothstep(4.0, 22.0, tbCamDist)) * step(0.001, uTbPom) * uTbDetailReady * uTbPomScale;
        if (tbPomFade > 0.01) {
          vec3 tbVdir = -tbCamVec / max(tbCamDist, 1e-4);
          vec3 tbR1 = cross(tbDpy, tbWorldN);
          vec3 tbR2 = cross(tbWorldN, tbDpx);
          float tbDet = dot(tbDpx, tbR1);
          if (abs(tbDet) > 1e-6) {
            float tbSgn = sign(tbDet);
            vec3 tbT = normalize(tbR1 * tbDux.x + tbR2 * tbDuy.x + 1e-6) * tbSgn;
            vec3 tbB = normalize(tbR1 * tbDux.y + tbR2 * tbDuy.y + 1e-6) * tbSgn;
            float tbVz = max(abs(dot(tbWorldN, tbVdir)), 0.25);
            vec2 tbRay = vec2(dot(tbT, tbVdir), dot(tbB, tbVdir)) * (uTbPom * tbPomFade / tbVz);
            tbRay = clamp(tbRay, vec2(-0.028), vec2(0.028));
            float tbCurLayer = 1.0;
            vec2 tbStepUv = tbRay / 6.0;
            vec2 tbCurUv = vMapUv + tbStone;
            float tbH = textureLod(roughnessMap, tbCurUv, 0.0).a;
            float tbPrevDiff = 0.0;
            for (int k = 0; k < 6; k++) {
              if (tbH >= tbCurLayer) break;
              tbPrevDiff = tbCurLayer - tbH;
              tbCurUv -= tbStepUv;
              tbCurLayer -= 1.0 / 6.0;
              tbH = textureLod(roughnessMap, tbCurUv, 0.0).a;
            }
            float tbCurDiff = tbH - tbCurLayer;
            float tbWt = tbCurDiff / max(tbCurDiff + tbPrevDiff, 1e-4);
            tbPomOff = (tbCurUv + tbStepUv * clamp(tbWt, 0.0, 1.0)) - vMapUv;
          }
        }
        }
      #endif
    `;

    frag = frag
      .replace('#include <map_fragment>', /* glsl */ `${pomHeader}
        ${sampleStone(THREE.ShaderChunk.map_fragment, 'map', 'vMapUv')}
        ${isGold ? `${GLSL_GOLD_FLOOR}
        float tbGoldLuma = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
        diffuseColor.rgb *= mix(1.0, min(${CARVED_GOLD.gain.toFixed(3)} * pow(tbGoldLuma / ${CARVED_GOLD.mean.toFixed(3)}, ${CARVED_GOLD.power.toFixed(3)}), ${CARVED_GOLD.most.toFixed(3)} / tbGoldLuma), uTbBurnish);` : ''}
        // Fast 2-tap texture macro noise + stochastic per-patch anti-tiling across huge Har HaBayis courts.
        vec2 tbMp = (vTbMacro.xz + vec2(vTbMacro.y * 0.61, -vTbMacro.y * 0.47)) * uTbMacro.y;
        vec2 tbPair = tbTexNoise2Pair(tbMp);
        float tbM = (tbPair.x * 0.67 + tbTexNoise2(tbMp * 2.03 + 17.3) * 0.33) - 0.5;
        float tbM2 = tbPair.y - 0.5;
        vec2 tbPatch = tbTexNoise2Pair(vTbMacro.xz * 0.085 + vec2(11.4, -7.2)) - 0.5;
        float tbStoch = tbPatch.x;
        diffuseColor.rgb *= 1.0 + (tbM * 2.0 + tbStoch * 0.45) * uTbMacro.x;
        diffuseColor.rgb *= 1.0 + vec3(0.5, 0.0, -0.8) * (tbM2 + tbStoch * 0.25) * uTbMacro.x;
        ${stones ? `
        // Every block came out of the quarry with a tone of its own.
        #ifdef USE_MAP
        if (uTbLattice.x > 0.0) {
          vec2 tbPerPixel = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * uTbLattice.xy;
          float tbToneFade = 1.0 - smoothstep(0.45, 1.3, max(tbPerPixel.x, tbPerPixel.y));
          vec3 tbTone = tbCellHash(tbStoneCell + 57.3) - 0.5;
          diffuseColor.rgb *= 1.0 + (tbTone.x * ${STONE_TONES.light.toFixed(3)} + tbTone.y * vec3(${STONE_TONES.warm.toFixed(3)}, 0.0, -${STONE_TONES.blue.toFixed(3)})) * tbToneFade;
        }
        #endif
        #ifndef TB_INDOOR_SURFACE
        {
          // Three thousand winters: rain has washed long streaks down the faces of the walls.
          float tbWall = 1.0 - smoothstep(0.2, 0.5, abs(tbWorldN.y));
          if (tbWall > 0.0) {
            float tbAcross = dot(vTbMacro.xz, vec2(-tbWorldN.z, tbWorldN.x));
            float tbRun = tbTexNoise2(vec2(tbAcross * 1.35, vTbMacro.y * 0.11 + 3.7)) * tbTexNoise2(vec2(tbAcross * 0.31 + 9.1, vTbMacro.y * 0.07));
            diffuseColor.rgb *= 1.0 - vec3(0.72, 0.86, 1.0) * (smoothstep(0.16, 0.62, tbRun) * tbWall * ${STREAK_DEPTH.toFixed(3)} * uTbMacroOpt.y);
          }
          float tbFace = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          float tbPaleness = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 1e-4);
          float tbDepth = mix(1.0, ${STONE_TONES.depth.toFixed(3)}, smoothstep(${STONE_TONES.pale[0].toFixed(3)}, ${STONE_TONES.pale[1].toFixed(3)}, tbPaleness));
          diffuseColor.rgb = max(mix(vec3(tbFace), diffuseColor.rgb, tbDepth), vec3(0.0))
            * min(pow(max(tbFace, 1e-4) * ${(1 / STONE_TONES.face).toFixed(3)}, ${STONE_TONES.relief.toFixed(3)}), 1.0);
        }
        #endif` : ''}
        // Phase 2: distance-faded micro-grain mineral depth (zero moiré at distance).
        vec2 tbGrainP = tbMp * 6.7 + 41.2;
        float tbGrainRate = max(length(dFdx(tbGrainP)), length(dFdy(tbGrainP)));
        float tbGrainFade = 1.0 - smoothstep(0.25, 0.85, tbGrainRate);
        float tbMicro = tbTexNoise2(tbGrainP);
        diffuseColor.rgb *= 1.0 + (tbMicro - 0.5) * 0.065 * tbGrainFade * uTbMacroOpt.x;
        // Phase 2: subtle height-blended warm limestone ledge dust & deep outer-wall base grounding.
        float tbUp = smoothstep(0.65, 0.96, tbWorldN.y);
        float tbDustNoise = clamp(tbPair.x * 1.15 - 0.15, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.58, 0.40), tbUp * tbDustNoise * 0.055 * uTbMacroOpt.y);
        float tbBaseDark = (1.0 - smoothstep(-16.0, -1.5, vTbMacro.y)) * (0.7 + 0.3 * tbPair.y);
        diffuseColor.rgb *= 1.0 - tbBaseDark * 0.18 * uTbMacroOpt.y;
        #ifdef TB_CLOUD_MASONRY
        #ifndef TB_INDOOR_SURFACE
          // The second channel is independent of the pavement wear. Warm ochre gives way to pale cool beds.
          float tbBed = (tbPatch.y + tbM2 * 0.65) * uTbMacro.x;
          diffuseColor.rgb *= 1.0 + vec3(0.82, 0.32, -1.04) * tbBed;
          // Tight contact on vertical faces at the court decks, softening into dusty ledges.
          float tbDeck = max(abs(vTbMacro.x), abs(vTbMacro.z)) < 24.1 ? 1.92 : 0.0;
          float tbFoot = 1.0 - smoothstep(0.0, 0.44, abs(vTbMacro.y - tbDeck));
          float tbContact = tbFoot * (1.0 - smoothstep(0.1, 0.48, abs(tbWorldN.y)));
          diffuseColor.rgb *= 1.0 - tbContact * (0.22 + 0.08 * tbPatch.y) * uTbMacroOpt.y;
        #endif
        #endif
        // Phase 6: Wet stone margins around the Kiyor & prophetic water stream + damp splash runoff + Ulam/gate wear + Tapuach ash halo & pyre soot.
        float tbWet = 0.0;
        float tbWear = 0.0;
        if (uTbMacroOpt.y > 0.05 && vTbMacro.y > -0.4 && vTbMacro.y < 5.25) {
          float tbKiyorD = length(vTbMacro.xz - vec2(-11.52, 7.68));
          if (tbUp > 0.35 && vTbMacro.y < 2.5) {
            float tbWetK = (1.0 - smoothstep(1.15, 2.75 + tbStoch * 0.65, tbKiyorD));
            float tbEW = (1.0 - smoothstep(0.28, 1.15 + abs(tbStoch) * 0.45, abs(vTbMacro.z - 1.44)))
              * (smoothstep(-34.0, -32.0, vTbMacro.x) * (1.0 - smoothstep(-15.5, -13.5, vTbMacro.x))
               + smoothstep(16.0, 19.0, vTbMacro.x) * (1.0 - smoothstep(123.0, 127.0, vTbMacro.x)));
            float tbAzS = (1.0 - smoothstep(0.28, 1.10, abs(vTbMacro.z - 9.60)))
              * smoothstep(-6.5, -5.0, vTbMacro.x) * (1.0 - smoothstep(8.0, 9.5, vTbMacro.x));
            tbWet = clamp(max(tbWetK, max(tbEW, tbAzS)) * tbUp, 0.0, 1.0);
          }
          // Damp splash runoff extending vertically on lower Kiyor pedestal/step margins
          float tbSplash = (1.0 - smoothstep(0.95, 2.25, tbKiyorD)) * (1.0 - smoothstep(0.25, 1.55, vTbMacro.y)) * smoothstep(-0.3, 0.05, vTbMacro.y);
          tbWet = max(tbWet, tbSplash * 0.65);
          // Foot-traffic polish along the 12 Ulam steps and Eastern/Nikanor Gate thresholds
          float tbUlamTread = smoothstep(-32.8, -31.8, vTbMacro.x) * (1.0 - smoothstep(-25.2, -24.2, vTbMacro.x))
            * (1.0 - smoothstep(2.6, 4.5, abs(vTbMacro.z))) * smoothstep(1.6, 2.0, vTbMacro.y) * (1.0 - smoothstep(4.9, 5.25, vTbMacro.y));
          float tbGateTread = smoothstep(17.5, 20.0, vTbMacro.x) * (1.0 - smoothstep(120.0, 123.0, vTbMacro.x))
            * (1.0 - smoothstep(2.4, 4.8, abs(vTbMacro.z))) * (1.0 - smoothstep(1.6, 2.2, vTbMacro.y));
          tbWear = clamp(max(tbUlamTread, tbGateTread * 0.85) * tbUp, 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, 0.62, tbWet);
          diffuseColor.rgb *= mix(1.0, 0.94, tbWear);
        }
        if (vTbMacro.y > 5.3 && vTbMacro.y < 6.4 && abs(vTbMacro.x) < 6.8 && abs(vTbMacro.z) < 6.8 && tbUp > 0.65) {
          float tbPyreD = min(length(vTbMacro.xz - vec2(3.36, 0.0)) * 0.85,
            min(length(vTbMacro.xz - vec2(-3.84, 3.84)), length(vTbMacro.xz - vec2(-3.36, -3.36))));
          float tbScorch = (1.0 - smoothstep(1.2, 2.85 + tbStoch * 0.5, tbPyreD)) * tbUp;
          diffuseColor.rgb *= mix(1.0, 0.42, tbScorch * 0.55);
          // Soft pale-ash ring around the central Tapuach ash mound
          float tbTapD = length(vTbMacro.xz - vec2(-0.96, 0.96));
          float tbAsh = smoothstep(0.9, 1.65, tbTapD) * (1.0 - smoothstep(2.5, 3.45 + tbStoch * 0.35, tbTapD)) * tbUp;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.54, 0.52, 0.49), tbAsh * 0.46);
        }`)
      .replace('#include <color_fragment>', isGold ? '#include <color_fragment>' : /* glsl */ `#include <color_fragment>
        if (uTbLand > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, tbLandLook(diffuseColor.rgb), smoothstep(0.35, 0.8, tbWorldN.y));`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `${sampleStone(THREE.ShaderChunk.roughnessmap_fragment, 'roughnessMap', 'vRoughnessMapUv')}
        // Phase 2: distance-faded micro-roughness breakup (reuses tbMicro/tbGrainFade from map_fragment).
        roughnessFactor = clamp(roughnessFactor + (tbMicro - 0.5) * 0.09 * tbGrainFade * uTbMacroOpt.x, 0.04, 1.0);
        // Phase 6: wet stone drops roughness sharply for realistic specular sheen near Kiyor & water channel; worn steps subtly polish.
        roughnessFactor = max(0.04, roughnessFactor - tbWear * 0.14);
        ${isGold ? `roughnessFactor *= mix(1.0, mix(${CARVED_GOLD.matt.toFixed(3)}, ${CARVED_GOLD.bright.toFixed(3)}, smoothstep(0.18, 0.62, tbGoldLuma)), uTbBurnish);` : `if (uTbPolish > 0.0) {
          // Dry polish: worn stone mirrors the sky where the eye grazes it, and stays matt seen from above.
          float tbGraze = 1.0 - abs(dot(tbWorldN, tbCamVec / max(tbCamDist, 1e-4)));
          float tbSmooth = min(roughnessFactor, max(roughnessFactor * ${DRY_POLISH.share.toFixed(3)}, ${DRY_POLISH.floor.toFixed(3)}));
          roughnessFactor = mix(roughnessFactor, tbSmooth, tbGraze * tbGraze * uTbPolish);
        }`}
        #if defined(TB_FLAGSTONE_RELIEF) && !defined(TB_INDOOR_SURFACE)
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, ${FLAGSTONE_RELIEF.dryFloor.toFixed(2)}), smoothstep(0.86, 0.97, tbWorldN.y));
        #endif
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.14), tbWet);
        // Phase 1: geometric specular anti-aliasing (Toksvig / Kaplanyan normal-variance clamp).
        #ifdef FLAT_SHADED
          vec3 tbCross = cross(dFdx(vTbMacro), dFdy(vTbMacro));
          vec3 tbGeoN = length(tbCross) > 1e-6 ? normalize(tbCross) : vec3(0.0, 1.0, 0.0);
        #else
          vec3 tbGeoN = length(vNormal) > 1e-6 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
        #endif
        vec3 tbNdX = dFdx(tbGeoN);
        vec3 tbNdY = dFdy(tbGeoN);
        float tbNVar = clamp(dot(tbNdX, tbNdX) + dot(tbNdY, tbNdY), 0.0, 0.25);
        roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + tbNVar * 0.45), 0.04, 1.0);
        ${isGold ? '' : `
        float tbPool = 0.0;
        #ifndef TB_INDOOR_SURFACE
        if (uTbWeatherWet > 0.001) {
          // Keep the covered Sanctuary axis and underground passages dry.
          bool sheltered = tbSheltered(vTbMacro);
          float wetAmt = sheltered ? 0.0 : uTbWeatherWet * smoothstep(0.65, 0.92, tbWorldN.y);
          diffuseColor.rgb *= mix(1.0, 0.64, wetAmt);
          vec2 p = vTbMacro.xz;
          float low = sin(p.x * 1.7 + sin(p.y * 2.3)) + cos(p.y * 1.4 + p.x * 0.7) + tbStoch * 2.0;
          tbPool = smoothstep(0.38, 0.95, low) * wetAmt;
          roughnessFactor = mix(roughnessFactor, 0.09, tbPool);
        }
        #endif`}`)
      .replace('#include <metalnessmap_fragment>', sampleStone(THREE.ShaderChunk.metalnessmap_fragment, 'metalnessMap', 'vMetalnessMapUv'))
      .replace('#include <normal_fragment_maps>', /* glsl */ `${sampleStone(THREE.ShaderChunk.normal_fragment_maps, 'normalMap', 'vNormalMapUv')
        .replace(
          'mapN.xy *= normalScale;',
          /* glsl */ `mapN.xy *= normalScale;
          if (uTbDetailReady > 0.5) {
            float tbMicroFade = (1.0 - smoothstep(5.0, 48.0, tbCamDist)) * (0.45 + 0.55 * uTbMacroOpt.x);
            if (tbMicroFade > 0.01) {
              vec3 tbMN = texture2D(uTbMicroNormal, (vNormalMapUv + tbPomOff - tbStone) * uTbMicroScale).xyz * 2.0 - 1.0;
              tbMN.xy *= ${isGold ? '0.24' : '0.78'} * tbMicroFade;
              vec3 tbT1 = normalize(mapN) + vec3(0.0, 0.0, 1.0);
              vec3 tbU2 = normalize(tbMN) * vec3(-1.0, -1.0, 1.0);
              mapN = normalize(tbT1 * dot(tbT1, tbU2) - tbU2 * tbT1.z);
            }
          }`,
        )}
        ${isGold ? '' : `
        #ifndef TB_INDOOR_SURFACE
        if (uTbWeatherRain > 0.01 && tbPool > 0.001) {
          vec2 cell = vTbMacro.xz * 1.8;
          vec2 q = fract(cell) - 0.5;
          float age = fract(uTbWeatherTime * 1.7 + dot(floor(cell), vec2(0.317, 0.713)));
          float r = length(q);
          float ring = sin(65.0 * r - age * 25.0) * (1.0 - smoothstep(0.0, 0.10, abs(r - age * 0.38)));
          vec2 slope = q * ring * (1.0 - age) * tbPool * uTbWeatherRain * 0.42;
          normal = normalize(normal + mat3(viewMatrix) * vec3(slope.x, 0.0, slope.y));
        }
        #endif`}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
        'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
        /* glsl */ `#if ( UNROLLED_LOOP_INDEX == 0 )
          if ( directLight.visible && receiveShadow ) {
            vec2 tbNearSh = tbSampleNearShadow( vTbMacro, tbWorldN );
            // Where the near cascade covers the texel fully (its edge fade is exactly 1), the mix below gives the far
            // map a weight of exactly 0, so its 5-tap PCF is not read.
            float tbFarSh = 1.0;
            if ( tbNearSh.y < 1.0 ) tbFarSh = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
            directLight.color *= mix( tbFarSh, tbNearSh.x, tbNearSh.y );
          }
        #else
          directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
        #endif`,
      ))
      .replace('#include <aomap_fragment>', /* glsl */ `${sampleStone(THREE.ShaderChunk.aomap_fragment, 'aoMap', 'vAoMapUv')}
        ${isGold ? '' : `
        #if defined( USE_AOMAP ) && !defined( TB_INDOOR_SURFACE )
          float tbCrevice = mix(1.0, ambientOcclusion, ${CREVICE_SHADE.toFixed(3)});
          reflectedLight.directDiffuse *= tbCrevice;
          reflectedLight.directSpecular *= tbCrevice;
        #endif`}
        #ifndef TB_INDOOR_SURFACE
        {
          vec3 tbFireView = -tbCamVec / max(tbCamDist, 1e-4);
          vec3 tbFireAdd = tbEvalFireLights(vTbMacro, tbWorldN, tbFireView, diffuseColor.rgb, roughnessFactor);
          reflectedLight.directDiffuse += tbFireAdd * 0.85;
          reflectedLight.directSpecular += tbFireAdd * 0.28;
        }
        #endif`)
      .replace('#include <fog_fragment>', /* glsl */ `
        #ifdef USE_FOG
          #ifndef TB_INDOOR_SURFACE
            vec3 tbFogRay = vTbMacro - cameraPosition;
            float tbFogDist = length(tbFogRay);
            vec3 tbFogDir = tbFogRay / max(tbFogDist, 1e-6);
            float tbAlt = exp(-max(vTbMacro.y + 30.0, 0.0) * 0.0045);
            float tbDepthOfAir = tbAirDepth(fogDensity * tbFogDist, mix(0.65, 1.0, tbAlt)) * smoothstep(60.0, 220.0, tbFogDist);
            gl_FragColor.rgb = tbAerial(gl_FragColor.rgb, tbFogDir, tbHorizon(tbFogDir), tbDepthOfAir);
          #endif
        #endif`);

    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () => (stones ? 'tb-macro-stone' : isGold ? 'tb-macro-gold' : 'tb-macro');
  material.userData.tsl = { kind: 'macro', amount, metres, roughAmount, weathering, pom: pomStrength > 0, isGold, stones, polish, burnish, land };
}

// ---------------------------------------------------------------------------
// Periodic noise
// ---------------------------------------------------------------------------

const BANK = 512;

/**
 * The generator `seededRandom` of shaders.ts, number for number. The painting worker would need three.js to load
 * that file, and main.ts carries the worker inline.
 */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The grid is regular. Compute the lattice offsets and quintic weights once per axis. */
function addOctave(out: Float32Array, seed: number, period: number, amplitude: number): void {
  const rand = seededRandom(seed);
  const gx = new Float32Array(period * period);
  const gy = new Float32Array(period * period);
  for (let i = 0; i < gx.length; i++) {
    const a = rand() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const cell = new Uint16Array(BANK);
  const next = new Uint16Array(BANK);
  const delta = new Float64Array(BANK);
  const ease = new Float64Array(BANK);
  for (let i = 0; i < BANK; i++) {
    const x = i * period / BANK;
    const f = x - Math.floor(x);
    cell[i] = Math.floor(x);
    next[i] = (cell[i]! + 1) % period;
    delta[i] = f;
    ease[i] = f * f * f * (f * (f * 6 - 15) + 10);
  }
  for (let y = 0, i = 0; y < BANK; y++) {
    const row = cell[y]! * period, above = next[y]! * period;
    const fy = delta[y]!, v = ease[y]!;
    for (let x = 0; x < BANK; x++, i++) {
      const fx = delta[x]!, u = ease[x]!;
      const i00 = row + cell[x]!, i10 = row + next[x]!;
      const i01 = above + cell[x]!, i11 = above + next[x]!;
      const a = gx[i00]! * fx + gy[i00]! * fy;
      const b = gx[i10]! * (fx - 1) + gy[i10]! * fy;
      const c = gx[i01]! * fx + gy[i01]! * (fy - 1);
      const d = gx[i11]! * (fx - 1) + gy[i11]! * (fy - 1);
      out[i]! += amplitude * ((a + (b - a) * u + (c - a + (a - b + d - c) * u) * v) * 1.5);
    }
  }
}

/** Bake octaves into a wrapping table, normalised to 0..1 with a mean near 0.5. */
function bakeFbm(seed: number, base: number, octaves: number, gain = 0.5): Float32Array {
  const out = new Float32Array(BANK * BANK);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const period = base << o;
    addOctave(out, seed + o * 101, period, amp);
    total += amp * amp;
    amp *= gain;
  }
  // Scale by the expected spread, not by the rare extremes.
  const k = 0.5 / (Math.sqrt(total) * 1.05);
  for (let i = 0; i < out.length; i++) out[i] = clamp(0.5 + out[i]! * k);
  return out;
}

interface NoiseBank {
  /** Broad clouds: 4 cells per tile. */
  low: Float32Array;
  /** A second independent broad field. */
  low2: Float32Array;
  /** Medium detail: 16 cells per tile. */
  mid: Float32Array;
  /** Fine detail: 64 cells per tile. */
  high: Float32Array;
  /** Per-texel white noise. */
  grain: Float32Array;
}

let sharedBank: NoiseBank | null = null;
function noiseBank(): NoiseBank {
  if (!sharedBank) {
    const rand = seededRandom(4242);
    sharedBank = {
      low: bakeFbm(11, 4, 6),
      low2: bakeFbm(211, 3, 6),
      mid: bakeFbm(503, 16, 4),
      high: bakeFbm(907, 64, 3, 0.6),
      grain: Float32Array.from({ length: BANK * BANK }, () => rand()),
    };
  }
  return sharedBank;
}

/** Bilinear wrapped lookup. Any integer multiple of u and v keeps the tile seamless. */
const BANK_MASK = BANK - 1;
const BANK_SHIFT = 9; // log2(512)
function tap(table: Float32Array, u: number, v: number): number {
  const x = u * BANK;
  const y = v * BANK;
  const xi = x >= 0 ? (x | 0) : ((x | 0) - 1);
  const yi = y >= 0 ? (y | 0) : ((y | 0) - 1);
  const fx = x - xi;
  const fy = y - yi;
  const x0 = xi & BANK_MASK;
  const y0 = (yi & BANK_MASK) << BANK_SHIFT;
  const x1 = (x0 + 1) & BANK_MASK;
  const y1 = ((yi + 1) & BANK_MASK) << BANK_SHIFT;
  const a = table[y0 + x0]!;
  const b = table[y0 + x1]!;
  const c = table[y1 + x0]!;
  const d = table[y1 + x1]!;
  return a + (b - a) * fx + (c - a + (a - b + d - c) * fx) * fy;
}

// ---------------------------------------------------------------------------
// Small maths helpers
// ---------------------------------------------------------------------------

type RGB = readonly [number, number, number];

function clamp(x: number, lo = 0, hi = 1): number { return x < lo ? lo : x > hi ? hi : x; }
function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function frac(x: number): number { return x - Math.floor(x); }
function hex(value: string): RGB {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
/** Repeatable 0..1 value for a pair of integers. */
function cell(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 144665, 2147483647) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Map builder
// ---------------------------------------------------------------------------

interface Texel {
  r: number; g: number; b: number;
  /** Height, roughly 0..1. */
  h: number;
  rough: number;
  metal: number;
  /** Optional painter crevice occlusion multiplier (1 = open, lower = occluded). */
  ao: number;
}
function setColor(t: Texel, c: RGB, k = 1): void { t.r = c[0] * k; t.g = c[1] * k; t.b = c[2] * k; }
function mixColor(t: Texel, c: RGB, a: number): void {
  t.r += (c[0] - t.r) * a;
  t.g += (c[1] - t.g) * a;
  t.b += (c[2] - t.b) * a;
}
function scaleColor(t: Texel, k: number): void { t.r *= k; t.g *= k; t.b *= k; }

type Painter = (u: number, v: number, out: Texel) => void;

interface MapSet { map: THREE.DataTexture; normalMap: THREE.DataTexture; orm: THREE.DataTexture }
/** The pixels of `map`, `normalMap` and `orm`, in this order. */
type MapPixels = readonly [Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>];

interface MapOptions {
  width: number;
  height?: number;
  /** Normal strength, as height change multiplied by this per texel at 1024 px. */
  bump: number;
  /** Cavity darkening strength. */
  cavity?: number;
}

/** Separable wrapping box blur, two passes. */
function blur(src: Float32Array, w: number, h: number, radius: number, b = new Float32Array(src.length)): Float32Array {
  const a = src.slice();
  const r = Math.max(1, Math.round(radius));
  const norm = 1 / (2 * r + 1);
  // All recipe dimensions are powers of two. Advance the vertical windows
  // together to keep reads and writes contiguous even for 1024-wide maps.
  const sums = new Float64Array(w);
  for (let pass = 0; pass < 2; pass++) {
    for (let row = 0; row < a.length; row += w) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[row + (k & (w - 1))]!;
      for (let x = 0; x < w; x++) {
        b[row + x] = sum * norm;
        sum += a[row + ((x + r + 1) & (w - 1))]! - a[row + ((x - r) & (w - 1))]!;
      }
    }
    sums.fill(0);
    for (let k = -r; k <= r; k++) {
      const row = (k & (h - 1)) * w;
      for (let x = 0; x < w; x++) sums[x]! += b[row + x]!;
    }
    for (let y = 0, i = 0; y < h; y++) {
      const enter = ((y + r + 1) & (h - 1)) * w;
      const leave = ((y - r) & (h - 1)) * w;
      for (let x = 0; x < w; x++, i++) {
        a[i] = sums[x]! * norm;
        sums[x]! += b[enter + x]! - b[leave + x]!;
      }
    }
  }
  return a;
}

function dataTexture(
  data: Uint8Array<ArrayBuffer> | null,
  w: number,
  h: number,
  srgb: boolean,
  aniso: number,
  _forceRgba = false,
): THREE.DataTexture {
  // Always upload 4-channel RGBA8: WebGL2/GLES 3.0 forbids gl.generateMipmap() on non-color-renderable RGB8
  // (causing black/incomplete maps on Android Adreno/Mali), and WebGPU forbids RGB8 altogether.
  const payload = !srgb && data ? rgbToRgba(data) : data;
  const t = new THREE.DataTexture(payload, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.userData.procedural = true;
  t.needsUpdate = true;
  return t;
}

/** Nothing here may touch three.js, or the painting worker has to carry a copy of it. */
function paintMaps(paint: Painter, options: MapOptions): MapPixels {
  const w = options.width;
  const h = options.height ?? w;
  const n = w * h;
  const albedo = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 3);
  const orm = new Uint8Array(n * 3);
  const field = new Float32Array(n);
  const aoField = new Float32Array(n);
  const t: Texel = { r: 0, g: 0, b: 0, h: 0, rough: 0.5, metal: 0, ao: 1 };
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, i++) {
      t.metal = 0;
      t.ao = 1;
      paint((x + 0.5) / w, v, t);
      field[i] = t.h;
      aoField[i] = t.ao;
      const o = i * 4;
      albedo[o] = clamp(t.r) * 255 + 0.5;
      albedo[o + 1] = clamp(t.g) * 255 + 0.5;
      albedo[o + 2] = clamp(t.b) * 255 + 0.5;
      albedo[o + 3] = 255;
      orm[i * 3 + 1] = clamp(t.rough, 0.03, 1) * 255 + 0.5;
      orm[i * 3 + 2] = clamp(t.metal) * 255 + 0.5;
    }
  }
  const scratch = new Float32Array(n);
  const near = blur(field, w, h, w / 200, scratch);
  const wide = blur(field, w, h, w / 60, scratch);
  const cavity = options.cavity ?? 1;
  const sx = options.bump * (w / 1024) * 0.5;
  const sy = options.bump * (h / 1024) * 0.5;
  for (let y = 0, i = 0; y < h; y++) {
    const up = ((y + 1) % h) * w;
    const down = ((y - 1 + h) % h) * w;
    for (let x = 0; x < w; x++, i++) {
      const dx = (field[y * w + ((x + 1) % w)]! - field[y * w + ((x - 1 + w) % w)]!) * sx;
      const dy = (field[up + x]! - field[down + x]!) * sy;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = i * 3;
      normal[o] = (-dx * inv * 0.5 + 0.5) * 255 + 0.5;
      normal[o + 1] = (-dy * inv * 0.5 + 0.5) * 255 + 0.5;
      normal[o + 2] = (inv * 0.5 + 0.5) * 255 + 0.5;
      const hollow = Math.max(0, near[i]! - field[i]!) * 2.2 + Math.max(0, wide[i]! - field[i]!) * 1.3;
      orm[o] = clamp((1 - hollow * cavity) * aoField[i]!, 0.22, 1) * 255 + 0.5;
    }
  }
  return [albedo, normal, orm];
}

/** Textures for painted pixels. Without pixels they start as 1×1 average placeholders until `fillMaps` arrives. */
function mapTextures(
  pixels: MapPixels | null,
  w: number,
  h: number,
  colorAniso: number,
  ormAniso: number,
  placeholderRgb?: RGB,
  forceRgba = false,
): MapSet {
  if (!pixels && placeholderRgb) {
    const albedo = new Uint8Array([
      (placeholderRgb[0] * 255 + 0.5) | 0,
      (placeholderRgb[1] * 255 + 0.5) | 0,
      (placeholderRgb[2] * 255 + 0.5) | 0,
      255,
    ]);
    const normal = new Uint8Array([128, 128, 255]);
    const orm = new Uint8Array([255, 128, 0]);
    return {
      map: dataTexture(albedo, 1, 1, true, colorAniso, forceRgba),
      normalMap: dataTexture(normal, 1, 1, false, colorAniso, forceRgba),
      orm: dataTexture(orm, 1, 1, false, ormAniso, forceRgba),
    };
  }
  const [color, normal, orm] = pixels ?? [null, null, null];
  return {
    map: dataTexture(color, w, h, true, colorAniso, forceRgba),
    normalMap: dataTexture(normal, w, h, false, colorAniso, forceRgba),
    orm: dataTexture(orm, w, h, false, ormAniso, forceRgba),
  };
}

function fillMaps({ map, normalMap, orm }: MapSet, pixels: MapPixels, w: number, h: number): void {
  [map, normalMap, orm].forEach((texture, i) => {
    // Both WebGL2 (texStorage2D) and WebGPU (GPUTexture) allocate immutable storage dimensions;
    // release the small Frame-1 placeholder GPU texture before resizing.
    if (texture.image.width !== w || texture.image.height !== h) texture.dispose();
    const raw = pixels[i]!;
    texture.image.data = i > 0 ? rgbToRgba(raw) : raw;
    texture.image.width = w;
    texture.image.height = h;
    texture.needsUpdate = true;
  });
}

// ---------------------------------------------------------------------------
// Canvas drawings
// ---------------------------------------------------------------------------

interface Drawing { data: Uint8ClampedArray; w: number; h: number }

function draw(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Drawing {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas2D is not available');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paint(ctx);
  return { data: ctx.getImageData(0, 0, w, h).data, w, h };
}

/** One channel as 0..1, flipped so that row 0 is the bottom of the drawing. */
function channel(d: Drawing, index: number): Float32Array {
  const out = new Float32Array(d.w * d.h);
  for (let y = 0; y < d.h; y++) {
    const src = (d.h - 1 - y) * d.w;
    for (let x = 0; x < d.w; x++) out[y * d.w + x] = d.data[(src + x) * 4 + index]! / 255;
  }
  return out;
}

/** Shape colours for a figure. Relief uses white on black; the tapestry uses thread colours. */
interface FigureStyle { fill: string; robe: string; line: string; skin: string; lineWidth: number }

/**
 * One keruv with two faces, as in Yechezkel 41:18-19: a human face towards the
 * palm on one side and a young lion's face towards the palm on the other.
 * The human face is a clean-shaven ravyah (Sukkah 5b), a child's face, with no
 * beard. Exactly two outstretched wings, one on each side; no folded lower
 * pair (that would be a four-winged seraph, which the Torah does not describe
 * for the keruvim). `x` is the centre, `base` the feet, `s` the total height.
 */
function drawKeruv(ctx: CanvasRenderingContext2D, x: number, base: number, s: number, style: FigureStyle): void {
  ctx.save();
  ctx.translate(x, base);
  ctx.scale(s, s);
  const lw = style.lineWidth / s;
  ctx.lineWidth = lw;
  ctx.strokeStyle = style.line;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Upper wing: long feathers sweep out and up from the shoulder.
    for (let i = 8; i >= 0; i--) {
      const f = i / 8;
      const a = lerp(-1.42, 0.42, f);
      const len = lerp(0.40, 0.25, f) * (1 + 0.16 * Math.sin(f * Math.PI));
      const ex = 0.10 + Math.cos(a) * len * 0.92;
      const ey = -0.67 + Math.sin(a) * len;
      const nx = -Math.sin(a) * 0.036;
      const ny = Math.cos(a) * 0.036;
      ctx.fillStyle = style.fill;
      ctx.beginPath();
      ctx.moveTo(0.055, -0.67);
      ctx.quadraticCurveTo((0.1 + ex) / 2 - nx * 1.6, (-0.67 + ey) / 2 - ny * 1.6, ex, ey);
      ctx.quadraticCurveTo((0.1 + ex) / 2 + nx * 1.6, (-0.67 + ey) / 2 + ny * 1.6, 0.055, -0.60);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Short covert feathers over the wing joint.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 5; i++) {
        const a = lerp(-1.3, 0.35, i / 4);
        const d = 0.17 - row * 0.045;
        ctx.beginPath();
        ctx.ellipse(0.075 + Math.cos(a) * d, -0.655 + Math.sin(a) * d, 0.036, 0.02, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Robe with folds.
  ctx.fillStyle = style.robe;
  ctx.beginPath();
  ctx.moveTo(-0.062, -0.66);
  ctx.quadraticCurveTo(-0.06, -0.38, -0.105, -0.015);
  ctx.quadraticCurveTo(0, 0.012, 0.105, -0.015);
  ctx.quadraticCurveTo(0.06, -0.38, 0.062, -0.66);
  ctx.quadraticCurveTo(0, -0.72, -0.062, -0.66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const k of [-0.62, -0.22, 0.22, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(k * 0.05, -0.44);
    ctx.quadraticCurveTo(k * 0.07, -0.2, k * 0.14, -0.03);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-0.06, -0.47);
  ctx.quadraticCurveTo(0, -0.445, 0.06, -0.47);
  ctx.stroke();

  // Lion's mane behind the head, on the right-hand side.
  ctx.fillStyle = style.fill;
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1.9, 1.75, i / 8);
    ctx.beginPath();
    ctx.ellipse(0.018 + Math.cos(a) * 0.05, -0.765 + Math.sin(a) * 0.062, 0.028, 0.016, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Head: clean-shaven human profile to the left (no beard), young lion's muzzle to the right.
  ctx.fillStyle = style.skin;
  ctx.beginPath();
  ctx.moveTo(0, -0.835);
  ctx.quadraticCurveTo(-0.045, -0.832, -0.05, -0.788);
  ctx.lineTo(-0.063, -0.762);
  ctx.lineTo(-0.05, -0.755);
  ctx.lineTo(-0.052, -0.738);
  ctx.lineTo(-0.045, -0.715);
  ctx.quadraticCurveTo(-0.02, -0.695, 0, -0.69);
  ctx.quadraticCurveTo(0.035, -0.695, 0.052, -0.712);
  ctx.lineTo(0.078, -0.722);
  ctx.lineTo(0.084, -0.752);
  ctx.lineTo(0.05, -0.778);
  ctx.quadraticCurveTo(0.045, -0.832, 0, -0.835);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = style.line;
  for (const ex of [-0.032, 0.034]) {
    ctx.beginPath();
    ctx.ellipse(ex, -0.777, 0.008, 0.005, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Timorah: a date palm with a scaled trunk, arching fronds and fruit. */
function drawPalm(ctx: CanvasRenderingContext2D, x: number, base: number, s: number, style: FigureStyle): void {
  ctx.save();
  ctx.translate(x, base);
  ctx.scale(s, s);
  ctx.lineWidth = style.lineWidth / s;
  ctx.strokeStyle = style.line;
  ctx.fillStyle = style.fill;
  const segments = 13;
  for (let i = 0; i < segments; i++) {
    const y0 = -i * (0.62 / segments);
    const w0 = lerp(0.056, 0.034, i / segments);
    ctx.beginPath();
    ctx.moveTo(-w0 * 0.75, y0);
    ctx.lineTo(-w0 * 1.15, y0 - 0.048);
    ctx.quadraticCurveTo(0, y0 - 0.070, w0 * 1.15, y0 - 0.048);
    ctx.lineTo(w0 * 0.75, y0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (let f = 0; f < 5; f++) {
      const a = lerp(-1.45, 0.55, f / 4);
      const len = lerp(0.36, 0.30, f / 4);
      const ex = Math.cos(a) * len * 0.80;
      const ey = -0.66 + Math.sin(a) * len + 0.05 * f * 0.4;
      const mx = ex * 0.5 + 0.05;
      const my = -0.66 + (ey + 0.66) * 0.5 - 0.09;
      for (let i = 1; i <= 11; i++) {
        const t = i / 11;
        const px = 2 * (1 - t) * t * mx + t * t * ex;
        const py = (1 - t) * (1 - t) * -0.66 + 2 * (1 - t) * t * my + t * t * ey;
        const tx = 2 * (1 - t) * mx + 2 * t * (ex - mx);
        const ty = 2 * (1 - t) * (my + 0.66) + 2 * t * (ey - my);
        const dir = Math.atan2(ty, tx);
        const leaf = 0.062 * (1 - 0.55 * t) * Math.min(1, t * 4);
        for (const k of [-1, 1]) {
          const la = dir + k * 0.85;
          ctx.beginPath();
          ctx.ellipse(px + Math.cos(la) * leaf * 0.8, py + Math.sin(la) * leaf * 0.8, leaf, 0.0105, la, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.beginPath();
      ctx.moveTo(0, -0.66);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(0.062 + ((i * 7) % 4) * 0.015, -0.60 + Math.floor(i / 3) * 0.026, 0.0125, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawRosette(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, centre: string, line: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, r * 0.07);
  for (let ring = 0; ring < 2; ring++) {
    const len = r * (ring === 0 ? 1 : 0.6);
    ctx.fillStyle = fill;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + ring * (Math.PI / 8);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * len * 0.56, Math.sin(a) * len * 0.56, len * 0.44, len * 0.23, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = centre;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Painters
// ---------------------------------------------------------------------------

/** Thin, wandering vein lines. Returns 0..1. `k` must be an integer. */
function vein(n: NoiseBank, u: number, v: number, k: number, sharp: number, warp: number, ox: number): number {
  const wu = tap(n.low2, u + ox, v + ox * 1.7) - 0.5;
  const wv = tap(n.low, u * 2 + ox * 2.1, v * 2) - 0.5;
  const f = tap(n.low, u * k + wu * warp + ox, v * k + wv * warp + ox * 0.37);
  return Math.pow(1 - Math.min(1, Math.abs(f - 0.5) * 2), sharp);
}

interface Marble {
  base: RGB;
  /** The broad bands of the bed. */
  cloud: RGB;
  pale: RGB;
  /** The strong veins, and the thin ones that cross them. */
  vein: RGB;
  thread: RGB;
  veinAmount: number;
  cloudAmount: number;
}
const SHISH: Marble = {
  base: hex('#F3EEE5'), cloud: hex('#DAD3C7'), pale: hex('#FCFAF5'), vein: hex('#9E978D'), thread: hex('#C4AA7E'), veinAmount: 0.70, cloudAmount: 0.66,
};
const KACHAL: Marble = {
  base: hex('#758DA2'), cloud: hex('#4D6780'), pale: hex('#9DB2C1'), vein: hex('#D9E3E7'), thread: hex('#2F475F'), veinAmount: 0.72, cloudAmount: 0.9,
};
const MARMORA: Marble = {
  base: hex('#9DB69F'), cloud: hex('#6F927B'), pale: hex('#C3D4BF'), vein: hex('#E9F0E2'), thread: hex('#47685A'), veinAmount: 0.66, cloudAmount: 0.85,
};

/**
 * Polished marble. Its clouds and veins follow the bed of the stone, which crosses the tile at a slant, and they
 * bend together where the stone was folded. The slant is made of whole numbers, so the tile has no seam.
 */
function paintMarble(n: NoiseBank, m: Marble, u: number, v: number, t: Texel, ox: number): void {
  const fold = tap(n.low2, u + ox, v + ox * 1.7) - 0.5;
  const ripple = tap(n.low, u * 2 + ox * 2.1, v * 2 + ox) - 0.5;
  const along = u + v + ox + ripple * 0.10;
  const across = 2 * v - u + fold * 0.55 + ripple * 0.12;
  const cloud = tap(n.low, along, across * 2 + ox * 0.6);
  const bands = tap(n.low2, along + 0.31, across + ox);
  setColor(t, m.base);
  mixColor(t, m.cloud, smooth(0.42, 0.86, cloud * 0.6 + bands * 0.45) * m.cloudAmount);
  mixColor(t, m.pale, smooth(0.52, 0.86, 1 - cloud) * 0.7);
  // A strong vein is a crisp line inside a soft stain. It comes and goes along its way.
  const line = 1 - Math.min(1, Math.abs(bands - 0.5) * 2);
  const line2 = line * line, line4 = line2 * line2, line8 = line4 * line4;
  const presence = smooth(0.38, 0.70, cloud);
  const veinHalo = line4 * (0.14 + 0.24 * presence);
  const strong = line8 * line4 * (0.26 + 0.54 * presence) + line8 * line8 * line8 * line8 * presence * 0.88;
  // Thin threads run across the bed, as the cracks did that they fill.
  const crack = 1 - Math.min(1, Math.abs(tap(n.low2, u * 2 + ripple * 0.35 + ox, u - v * 2 + fold * 0.4) - 0.5) * 2);
  const crack4 = crack * crack * crack * crack, crack16 = crack4 * crack4 * crack4 * crack4;
  const thin = crack16 * crack16 * crack4 * crack4 * smooth(0.48, 0.74, bands + ripple * 0.6);
  mixColor(t, m.cloud, clamp(veinHalo) * 0.34);
  mixColor(t, m.vein, clamp(strong) * m.veinAmount);
  mixColor(t, m.thread, thin * 0.58);
  // Satin crystal facets and fine calcite sugar grain.
  const grain = tap(n.high, u * 3, v * 3) - 0.5;
  const satin = tap(n.mid, u * 3 + ox * 0.5, v * 3 - ox * 0.25) - 0.5;
  const sparkle = (tap(n.grain, u * 2, v * 2) - 0.5) * 0.032;
  scaleColor(t, 1 + grain * 0.036 + satin * 0.022);
  t.h = 0.5 + grain * 0.0055 - clamp(strong) * 0.0065 - thin * 0.017;
  t.ao = clamp(1 - clamp(strong) * 0.055 - thin * 0.14, 0.76, 1);
  t.rough = clamp(0.185 + (cloud - 0.5) * 0.065 + satin * 0.042 + clamp(strong) * 0.068 + thin * 0.105 + grain * 0.052 + sparkle, 0.10, 0.56);
}

function marblePainter(m: Marble, ox: number): Painter {
  const n = noiseBank();
  return (u, v, t) => paintMarble(n, m, u, v, t, ox);
}

/** Edge profile of a block: 0 in the joint, 1 on the face. Distances in tile units. */
function blockEdge(d: number, joint: number, bevel: number): number { return smooth(joint, joint + bevel, d); }

interface Course { cuts: number[] }
function makeCourses(rows: number, min: number, max: number, seed: number): Course[] {
  const rand = seededRandom(seed);
  return Array.from({ length: rows }, () => {
    const count = min + Math.floor(rand() * (max - min + 1));
    const shift = rand();
    const widths = Array.from({ length: count }, () => 0.75 + rand() * 0.5);
    const total = widths.reduce((a, b) => a + b, 0);
    let at = shift;
    return { cuts: widths.map((w) => { const c = frac(at); at += w / total; return c; }).sort((a, b) => a - b) };
  });
}
/** Distance to the nearest vertical joint, and the block index, with wrap-around. */
function blockAt(course: Course, u: number): { d: number; id: number; left: number } {
  const cuts = course.cuts;
  let id = cuts.length - 1;
  for (let i = 0; i < cuts.length; i++) if (u >= cuts[i]!) id = i;
  if (u < cuts[0]!) id = cuts.length - 1;
  const left = frac(u - cuts[id]!);
  const right = frac(cuts[(id + 1) % cuts.length]! - u);
  return { d: Math.min(left, right), id, left };
}

function marbleWaveWallPainter(): Painter {
  const n = noiseBank();
  const rows = 6;
  const courses = makeCourses(rows, 3, 3, 71);
  const order = [KACHAL, MARMORA, SHISH];
  return (u, v, t) => {
    const row = Math.min(rows - 1, Math.floor(v * rows));
    const fy = v * rows - row;
    const block = blockAt(courses[row]!, u);
    const ox = cell(block.id, row, 5) * 7;
    // Veins run in long horizontal swells, so each course looks like moving water.
    const swell = Math.sin(u * Math.PI * 4 + row * 1.9) * 0.022 + Math.sin(u * Math.PI * 10 + row * 4.1) * 0.007;
    paintMarble(n, order[row % 3]!, u, v + swell, t, ox);
    const flow = Math.pow(1 - Math.abs(tap(n.low, u * 2 + ox, (v + swell * 2.2) * 7 + ox) - 0.5) * 2, 9);
    const flow2 = Math.pow(1 - Math.abs(tap(n.low2, u * 3 + ox * 0.6, (v - swell * 1.4) * 11 + ox) - 0.5) * 2, 13);
    mixColor(t, order[row % 3]!.vein, flow * 0.36);
    mixColor(t, order[row % 3]!.thread, flow2 * 0.22);
    scaleColor(t, 0.94 + cell(block.id, row, 9) * 0.11);
    // One course stands out, the next stands back (Sukkah 51b).
    const out = row % 2 === 0 ? 1 : 0;
    const dy = Math.min(fy, 1 - fy) / rows;
    const edge = blockEdge(Math.min(block.d, dy), 0.0007, 0.0045);
    const edgeLip = edge * (1 - edge) * 4;
    // The face of each course is slightly rounded, like the back of a wave.
    const round = Math.sin(fy * Math.PI);
    t.h = t.h * 0.42 + 0.15 + edge * 0.11 + out * 0.31 * smooth(0, 0.05, fy) * smooth(0, 0.05, 1 - fy) + round * 0.17 - flow2 * 0.012;
    const joint = 1 - smooth(0.0005, 0.0018, Math.min(block.d, dy));
    mixColor(t, [0.40, 0.39, 0.36], joint * 0.58);
    // Subtle sunlit polish highlight along rounded wave crests & recessed-course overhang shadow.
    scaleColor(t, 1 + (out ? round * 0.025 : -0.20 * smooth(0.78, 1, fy)) - edgeLip * 0.03);
    t.ao = clamp(t.ao * (1 - joint * 0.34 - (!out ? smooth(0.76, 1, fy) * 0.16 : 0) - edgeLip * 0.05), 0.32, 1);
    t.rough = clamp(lerp(t.rough, 0.82, joint) + (out ? -0.028 * round : 0.026) + flow2 * 0.035, 0.12, 0.95);
  };
}

function limestonePainter(): Painter {
  const n = noiseBank();
  const rows = 6;
  const courses = makeCourses(rows, 2, 4, 1948);
  const warm = hex('#E3D0A9');
  const cream = hex('#EFE3C8');
  const honey = hex('#CFB380');
  const grey = hex('#CBC2AE');
  return (u, v, t) => {
    const row = Math.min(rows - 1, Math.floor(v * rows));
    const fy = v * rows - row;
    const block = blockAt(courses[row]!, u);
    const id = cell(block.id, row, 3);
    const tone = cell(block.id, row, 8);
    const dy = Math.min(fy, 1 - fy) / rows;
    const wobble = (tap(n.mid, u * 2, v * 2) - 0.5) * 0.0022;
    const d = Math.min(block.d, dy) + wobble;
    const face = blockEdge(d, 0.0014, 0.0024);
    const boss = smooth(0.0135, 0.0185, d); // raised centre inside the drafted margin
    const ox = id * 5;
    const cloud = tap(n.low, u * 2 + ox, v * 2 + ox);
    const mid = tap(n.mid, u * 2 + ox, v * 2);
    const fine = tap(n.high, u * 3, v * 3);
    setColor(t, cream);
    mixColor(t, warm, 0.25 + 0.6 * tone);
    mixColor(t, honey, smooth(0.5, 0.9, cloud) * 0.5 * id);
    mixColor(t, grey, smooth(0.55, 0.9, tap(n.low2, u + ox, v * 3)) * 0.45);
    // Fossil pits and quarry grain.
    const pit = smooth(0.70, 0.86, tap(n.mid, u * 5 + ox, v * 5 + 0.2));
    scaleColor(t, 0.91 + tone * 0.14 + (mid - 0.5) * 0.12 + (fine - 0.5) * 0.10);
    mixColor(t, [0.58, 0.48, 0.34], pit * 0.42);
    // Drafted-margin comb-chisel tooling & subtle warm chisel contrast around the raised boss.
    const marginMask = face * (1 - boss);
    const bossStep = boss * (1 - boss) * 4;
    const chiselAxis = block.d < dy ? v * 192 : u * 256;
    const chisel = Math.sin(chiselAxis * Math.PI + (mid - 0.5) * 3.8) * 0.5;
    const comb = marginMask * ((tap(n.grain, u * 2, v * 2) - 0.5) * 0.085 + chisel * 0.042);
    mixColor(t, cream, marginMask * (0.14 + chisel * 0.05));
    scaleColor(t, 1 - bossStep * 0.065);
    const joint = 1 - smooth(0.0006, 0.0028, d);
    const jointCrevice = 1 - smooth(0.0014, 0.0068, d);
    mixColor(t, [0.36, 0.29, 0.20], joint * 0.82);
    scaleColor(t, 1 - jointCrevice * 0.08);
    // Rain streaks and subtle weathering gradient beneath each bed joint.
    const streak = smooth(0.55, 0.8, tap(n.mid, u * 3, v * 0 + row * 0.17)) * smooth(0.4, 1, fy);
    const bedWeather = (1 - smooth(0, 0.18, 1 - fy)) * 0.065;
    scaleColor(t, 1 - streak * 0.10 - bedWeather);
    t.h = 0.05 + face * 0.47 + boss * 0.28 + (mid - 0.5) * 0.17 * boss + (fine - 0.5) * 0.085 + comb * 1.18 - pit * 0.14;
    t.ao = clamp(1 - joint * 0.42 - (1 - face) * 0.14 - jointCrevice * 0.10 - bossStep * 0.08 - pit * 0.10, 0.24, 1);
    t.rough = clamp(0.79 + (mid - 0.5) * 0.10 + (fine - 0.5) * 0.18 + marginMask * 0.045 + joint * 0.18 + pit * 0.09 - boss * 0.09, 0.54, 0.99);
  };
}

function pavementPainter(): Painter {
  const n = noiseBank();
  const rows = 4;
  const courses = makeCourses(rows, 2, 3, 519);
  const creams: RGB[] = [hex('#EFE8D8'), hex('#E8DEC8'), hex('#F3EEE2'), hex('#E2D6BE')];
  return (u, v, t) => {
    const row = Math.min(rows - 1, Math.floor(v * rows));
    const fy = v * rows - row;
    const block = blockAt(courses[row]!, u);
    const id = cell(block.id, row, 21);
    const toneIdx = Math.floor(cell(block.id, row, 23) * 4) & 3;
    const ox = id * 9;
    const dy = Math.min(fy, 1 - fy) / rows;
    const wobble = (tap(n.mid, u * 2, v * 2) - 0.5) * 0.0025;
    const dEdge = Math.min(block.d, dy) + wobble;
    const cloud = tap(n.low, u * 2 + ox, v * 2 + ox * 0.5);
    const mid = tap(n.mid, u * 2 + ox, v * 2);
    const fine = tap(n.high, u * 3, v * 3);
    setColor(t, creams[toneIdx]!);
    const veins = vein(n, u, v, 2, 22, 0.25, ox);
    mixColor(t, [0.72, 0.66, 0.56], veins * 0.22);
    scaleColor(t, 0.94 + id * 0.08 + (cloud - 0.5) * 0.12 + (fine - 0.5) * 0.05);
    const face = smooth(0.0018, 0.0085, dEdge);
    const joint = 1 - smooth(0.0008, 0.0032, dEdge);
    mixColor(t, [0.54, 0.49, 0.41], joint * 0.72);
    t.h = 0.28 + face * 0.35 + id * 0.05 + (mid - 0.5) * 0.055 + (fine - 0.5) * 0.025;
    t.ao = clamp(1 - joint * 0.30 - (1 - face) * 0.08, 0.3, 1);
    // Worn smooth by footsteps across each flagstone face, rougher in the mortar joints.
    t.rough = clamp(0.45 + (cloud - 0.5) * 0.20 + (1 - smooth(0.006, 0.045, dEdge)) * 0.16 + joint * 0.40 + (fine - 0.5) * 0.12, 0.24, 0.98);
  };
}

function whitewashPainter(): Painter {
  const n = noiseBank();
  const cells = 7;
  return (u, v, t) => {
    const wu = u * cells + (tap(n.low, u * 2, v * 2) - 0.5) * 0.8;
    const wv = v * cells * 1.25;
    const rows = Math.round(cells * 1.25 - 0.75); // 8 rows
    const y = (wv / (cells * 1.25)) * rows + (tap(n.low2, u * 2, v * 2) - 0.5) * 0.6;
    const ix = Math.floor(wu);
    const iy = Math.floor(y);
    let f1 = 9;
    let f2 = 9;
    let id = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const qx = ((ix + i) % cells + cells) % cells;
        const qy = ((iy + j) % rows + rows) % rows;
        const dx = ix + i + 0.15 + 0.7 * cell(qx, qy, 31) - wu;
        const dy = iy + j + 0.15 + 0.7 * cell(qx, qy, 32) - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) { f2 = f1; f1 = d; id = cell(qx, qy, 33); } else if (d < f2) f2 = d;
      }
    }
    const gap = f2 - f1;
    const stone = smooth(0.0, 0.34, gap);
    const dome = Math.sqrt(clamp(1 - f1 * f1 * 1.25));
    const mid = tap(n.mid, u * 2, v * 2);
    const fine = tap(n.high, u * 2, v * 2);
    // Brushed lime: faint strokes running along the wall.
    const brush = tap(n.mid, u, v * 4 + 0.3);
    // Lime a little below paper white, so that the noon sun leaves the hand-trowelled surface legible.
    setColor(t, [0.895, 0.882, 0.85]);
    scaleColor(t, 0.965 + id * 0.025 + (brush - 0.5) * 0.06 + (fine - 0.5) * 0.04);
    mixColor(t, [0.75, 0.71, 0.645], (1 - smooth(0.0, 0.14, gap)) * 0.42);
    const worn = smooth(0.72, 0.92, tap(n.low, u * 3, v * 3));
    mixColor(t, [0.775, 0.73, 0.64], worn * 0.3);
    t.h = 0.1 + stone * 0.42 + dome * stone * 0.40 + (mid - 0.5) * 0.12 + (fine - 0.5) * 0.05 + (brush - 0.5) * 0.04;
    t.rough = 0.94 + (fine - 0.5) * 0.10;
  };
}

function sikraPainter(): Painter {
  const n = noiseBank();
  const red = hex('#B51D24');
  return (u, v, t) => {
    const brush = tap(n.mid, u, v * 4);
    const mid = tap(n.mid, u * 2, v * 2);
    const fine = tap(n.high, u * 2, v * 2);
    setColor(t, red, 1 + (brush - 0.5) * 0.32 + (fine - 0.5) * 0.16);
    mixColor(t, [0.80, 0.22, 0.17], smooth(0.6, 0.9, mid) * 0.35);
    mixColor(t, [0.46, 0.06, 0.08], smooth(0.6, 0.9, 1 - brush) * 0.4);
    t.h = 0.5 + (brush - 0.5) * 0.35 + (mid - 0.5) * 0.3 + (fine - 0.5) * 0.12;
    t.rough = 0.78 + (fine - 0.5) * 0.2;
  };
}

/**
 * Overlapping shallow hammer marks, `cells` (an even number) to a side of the tile. Each is a small hollow mirror
 * that rises from its middle to a soft ridge. Returns the height of every texel of a map of `size` pixels.
 */
function hammer(size: number, cells: number, seed: number): (u: number, v: number) => number {
  // The smooth minimum of the squared distances to all marks: -ln(sum of exp(-SHARP d²)) / SHARP.
  // Such a term is a product of one factor for x and one for y, so each mark needs two short tables and no more.
  const SHARP = 8;
  const field = new Float32Array(size * size);
  const step = cells / size;
  const reach = Math.ceil(1.45 / step);
  const [wx, wy] = [new Float32Array(reach * 2 + 1), new Float32Array(reach * 2 + 1)];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      // Every other row is shifted by half a mark, so that the marks do not stand in columns.
      const x = (i + 0.5 * (j & 1) + 0.1 + 0.8 * cell(i, j, seed)) / step;
      const y = (j + 0.1 + 0.8 * cell(i, j, seed + 1)) / step;
      const [x0, y0] = [Math.round(x) - reach, Math.round(y) - reach];
      for (let k = 0; k < wx.length; k++) {
        wx[k] = Math.exp(-SHARP * ((x0 + k + 0.5 - x) * step) ** 2);
        wy[k] = Math.exp(-SHARP * ((y0 + k + 0.5 - y) * step) ** 2);
      }
      for (let b = 0; b < wy.length; b++) {
        const row = ((y0 + b + size) % size) * size;
        const weight = wy[b]!;
        for (let a = 0; a < wx.length; a++) field[row + ((x0 + a + size) % size)]! += weight * wx[a]!;
      }
    }
  }
  for (let i = 0; i < field.length; i++) field[i] = clamp(0.12 - Math.log(field[i]! + 1e-6) / SHARP);
  return (u, v) => field[Math.floor(v * size) * size + Math.floor(u * size)]!;
}

/** Beaten and burnished metal. `patina` is the deeper tone that stays in the hollows, where no cloth rubs. */
function metalPainter(color: RGB, patina: RGB, o: {
  metal: number; rough: number; cells: number; dent: number; patinaAmount: number; seed: number;
  burnish?: number; oxidize?: number;
}): Painter {
  const n = noiseBank();
  const blows = hammer(512, o.cells, o.seed);
  const burnish = o.burnish ?? 0;
  const oxidize = o.oxidize ?? 0;
  return (u, v, t) => {
    const marks = blows(u, v);
    const cloud = tap(n.low, u * 2 + o.seed, v * 2);
    const mid = tap(n.mid, u * 2, v * 2 + o.seed * 0.3);
    const fine = tap(n.high, u * 2, v * 2) - 0.5;
    const scratch = tap(n.high, u, v * 6) - 0.5;
    let dull = smooth(0.15, 1.0, 0.25 + cloud * 0.4 + mid * 0.45 - marks * 0.7) * o.patinaAmount;
    const ridge = burnish > 0 ? smooth(0.32, 0.78, marks) * burnish : 0;
    const recess = oxidize > 0 ? (1 - smooth(0.08, 0.48, marks)) * oxidize : 0;
    if (oxidize > 0) {
      const tarnish = tap(n.low2, u * 3 + o.seed * 0.4, v * 3);
      dull = clamp(dull + recess * (0.28 + tarnish * 0.24));
    }
    setColor(t, color, 0.98 + (cloud - 0.5) * 0.05 + marks * 0.04 + ridge * 0.075);
    mixColor(t, patina, dull);
    t.h = 0.5 + marks * o.dent + (mid - 0.5) * 0.018 + fine * 0.004;
    if (recess > 0) t.ao = clamp(1 - recess * 0.16, 0.72, 1);
    const polish = burnish > 0 ? (tap(n.high, u * 4 + o.seed * 0.1, v * 2) - 0.5) * 0.04 * burnish : 0;
    t.rough = clamp(
      o.rough + (cloud - 0.5) * 0.08 + (mid - 0.5) * 0.05 + scratch * 0.05 + dull * 0.16 - ridge * 0.085 + recess * 0.11 + polish,
      0.06, 0.92,
    );
    t.metal = clamp(o.metal + ridge * 0.03 - recess * 0.06, 0.70, 1);
  };
}

/**
 * Fallback for gold-cheruvim-relief-v4.webp, drawn in the same layout so that everything that crops it (the
 * Cheruv plaques of the carved registers) finds the same figure in the same place: two rows, each with a band of
 * sixteen open flowers at its top, four palms at 1/8, 3/8, 5/8 and 7/8 of the width, and a Cheruv between each
 * two palms, centred on 0, 1/4, 1/2 and 3/4 so that it wraps across the edge of the tile.
 */
function reliefPainter(size: number): Painter {
  const n = noiseBank();
  const style: FigureStyle = { fill: '#e6e6e6', robe: '#ffffff', line: '#4a4a4a', skin: '#ffffff', lineWidth: size / 320 };
  const d = draw(size, size, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    const half = size / 2;
    for (const top of [0, half]) {
      // Raised border strips with the flowers between them, at the top of each row (rows 15-85 of 512 in the picture).
      const [b0, b1] = [top + half * 0.03, top + half * 0.165];
      const band = b1 - b0;
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, b0, size, band * 0.09);
      ctx.fillRect(0, b1 - band * 0.09, size, band * 0.09);
      for (let i = 0; i <= 16; i++) drawRosette(ctx, (i / 16) * size, (b0 + b1) / 2, half * 0.05, '#d8d8d8', '#ffffff', '#383838');
      // Feet on row 510 of 512 and the heads on row 252, as in the picture.
      const base = top + half * 0.996;
      for (let i = 0; i <= 4; i++) drawKeruv(ctx, (i / 4) * size, base, half * 0.6, style);
      for (let i = 0; i < 4; i++) {
        // A palm a little narrower than drawn, so that its fronds keep clear of the wings beside it.
        ctx.save();
        ctx.translate(((i + 0.5) / 4) * size, 0);
        ctx.scale(0.8, 1);
        drawPalm(ctx, 0, base, half * 0.79, style);
        ctx.restore();
      }
    }
  });
  const mask = channel(d, 0);
  const soft = blur(mask, size, size, size / 420);
  const pillow = blur(mask, size, size, size / 70);
  const gold = hex('#F5C862');
  const deep = hex('#B57A1E');
  const blows = hammer(size, 46, 61);
  return (u, v, t) => {
    const i = Math.min(size - 1, Math.floor(v * size)) * size + Math.min(size - 1, Math.floor(u * size));
    const s = soft[i]!;
    const p = pillow[i]!;
    const marks = blows(u, v);
    const mid = tap(n.mid, u * 2, v * 2);
    const relief = s * 0.46 + p * 0.46 * smooth(0.05, 0.5, s);
    t.h = relief + (1 - smooth(0, 0.25, s)) * marks * 0.045 + (mid - 0.5) * 0.02;
    setColor(t, gold);
    // Darker tone collects in the ground and the engraved lines.
    const recess = 1 - smooth(0.05, 0.65, s);
    mixColor(t, deep, recess * 0.5);
    scaleColor(t, 0.97 + (mid - 0.5) * 0.1);
    t.rough = lerp(0.20, 0.40, recess) + (mid - 0.5) * 0.09;
    t.metal = 0.94;
  };
}

function cedarPainter(): Painter {
  const n = noiseBank();
  const light = hex('#A5633A');
  const dark = hex('#5A2E18');
  const red = hex('#8A4526');
  const planks = 4;
  return (u, v, t) => {
    const p = Math.min(planks - 1, Math.floor(u * planks));
    const fu = u * planks - p;
    const ox = cell(p, 0, 41) * 5;
    // Grain runs up the plank; broad noise bends the rings into cathedral arches.
    const bend = tap(n.low, u + ox, v + ox) - 0.5;
    const ring = frac(fu * 5 + bend * 3.6 + Math.round(ox * 3));
    const late = Math.pow(ring, 2.6) * (1 - smooth(0.93, 1, ring));
    const fibre = tap(n.high, u * 6 + ox, v);
    const pores = smooth(0.68, 0.85, tap(n.high, u * 8 + ox, v * 1 + 0.4));
    setColor(t, light);
    mixColor(t, red, 0.35 + bend * 0.6);
    mixColor(t, dark, late * 0.62);
    scaleColor(t, 0.9 + cell(p, 0, 42) * 0.16 + (fibre - 0.5) * 0.22);
    mixColor(t, dark, pores * 0.35);
    const du = Math.min(fu, 1 - fu) / planks;
    // Carved panels: a bead, then a recessed field with a raised centre.
    const pv = frac(v * 2);
    const dv = Math.min(pv, 1 - pv) / 2;
    const inset = Math.min(du - 0.030, dv - 0.036);
    const groove = Math.exp(-Math.pow(inset / 0.0042, 2)) + 0.7 * Math.exp(-Math.pow((inset - 0.017) / 0.0034, 2));
    const field = smooth(0.0, 0.010, inset) * 0.14;
    const seam = 1 - smooth(0.0006, 0.0024, du);
    t.h = 0.62 - field - groove * 0.20 - seam * 0.4 - late * 0.035 + (fibre - 0.5) * 0.05 - pores * 0.04;
    scaleColor(t, 1 - groove * 0.30 - seam * 0.5);
    t.rough = 0.52 + late * 0.08 + (fibre - 0.5) * 0.16 + seam * 0.3;
  };
}

/** Over-and-under thread relief. Returns height 0..1 and which thread is on top. */
function weave(u: number, v: number, threads: number, threadsV = threads): { h: number; warp: boolean } {
  const x = u * threads;
  const y = v * threadsV;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix - 0.5;
  const fy = y - iy - 0.5;
  const warp = ((ix + iy) & 1) === 0;
  const across = warp ? fx : fy;
  const along = warp ? fy : fx;
  const round = Math.sqrt(clamp(1 - across * across * 3.6));
  return { h: round * (0.62 + 0.38 * Math.cos(along * Math.PI)), warp };
}

const TECHEILES = hex('#1A4B8C');
const ARGAMAN = hex('#6B1D5E');
const SHANI = hex('#A81C24');
const SHESH = hex('#F6F3EA');
const THREAD_GOLD = hex('#E2B24A');

/**
 * A pomegranate drawn from the four yarns only: a Tola'as Shani body, a crown
 * of points, and Shesh linen seeds.
 */
function drawPomegranate(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, body: string, seed: string, line: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.fillStyle = body;
  // Crown: five short points on top of the fruit.
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.11 - r * 0.07, -r * 0.88);
    ctx.lineTo(i * r * 0.17, -r * 1.2 + Math.abs(i) * r * 0.07);
    ctx.lineTo(i * r * 0.11 + r * 0.07, -r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = seed;
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.4;
      const d = ring === 0 ? r * 0.28 : r * 0.62;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * The Paroches is woven from four yarns only (Shemos 26:31; Yoma 71b-72b): Techeiles,
 * Argaman, Tola'as Shani and Shesh linen, with no gold thread. The fallback is pure
 * geometric brocade (medallions, rosettes, pomegranates); no human or animal figures
 * appear until the sourced WebP loads.
 */
function parochesPainter(w: number, h: number): Painter {
  const n = noiseBank();
  const css = { t: '#1A4B8C', a: '#6B1D5E', s: '#A81C24', l: '#F6F3EA', dark: '#12294f' };
  const d = draw(w, h, (ctx) => {
    ctx.fillStyle = css.t;
    ctx.fillRect(0, 0, w, h);
    // Nested borders, outermost first.
    const u = w / 100;
    const frame = (inset: number, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * u;
      ctx.lineJoin = 'miter';
      ctx.strokeRect((inset + width / 2) * u, (inset + width / 2) * u, w - (inset * 2 + width) * u, h - (inset * 2 + width) * u);
      ctx.lineJoin = 'round';
    };
    frame(0, 2.2, css.l);
    frame(2.2, 1.0, css.a);
    frame(3.2, 7.2, css.s);
    frame(10.4, 0.8, css.l);
    frame(11.2, 3.6, css.a);
    frame(14.8, 0.8, css.l);
    frame(15.6, 1.2, css.l);

    // Diamond chain in the scarlet border.
    const alongFrame = (inset: number, step: number, item: (x: number, y: number, i: number) => void) => {
      const x0 = inset * u;
      const x1 = w - inset * u;
      const y0 = inset * u;
      const y1 = h - inset * u;
      const nx = Math.round((x1 - x0) / (step * u));
      const ny = Math.round((y1 - y0) / (step * u));
      for (let i = 0; i <= nx; i++) {
        item(lerp(x0, x1, i / nx), y0, i);
        item(lerp(x0, x1, i / nx), y1, i);
      }
      for (let i = 1; i < ny; i++) {
        item(x0, lerp(y0, y1, i / ny), i);
        item(x1, lerp(y0, y1, i / ny), i);
      }
    };
    const diamond = (x: number, y: number, r: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fill();
    };
    alongFrame(6.8, 5.8, (x, y, i) => {
      if (i % 2 === 0) drawRosette(ctx, x, y, 2.9 * u, css.l, css.t, '#5e1015');
      else { diamond(x, y, 2.4 * u, css.l); diamond(x, y, 1.6 * u, css.t); diamond(x, y, 0.7 * u, css.l); }
    });
    alongFrame(13, 2.9, (x, y, i) => diamond(x, y, 1.15 * u, i % 2 === 0 ? css.s : css.l));

    // Field: three registers of geometric brocade medallions, parted by bands.
    const left = 16.8 * u;
    const right = w - left;
    const top = 16.8 * u;
    const bottom = h - top;
    const grounds = [css.t, css.a, css.t];
    const registers = grounds.length;
    const rh = (bottom - top) / registers;
    const ink = '#1c0b17';
    const medallion = (cx: number, cy: number, r: number, ground: string, petal: string, centre: string) => {
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css.l;
      ctx.lineWidth = 0.55 * u;
      ctx.stroke();
      ctx.lineWidth = 0.3 * u;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      drawRosette(ctx, cx, cy, r * 0.72, petal, centre, ink);
    };
    for (let r = 0; r < registers; r++) {
      const y = top + r * rh;
      ctx.fillStyle = grounds[r]!;
      ctx.fillRect(left, y, right - left, rh);
      // A quiet lattice behind the figures.
      ctx.strokeStyle = r === 1 ? 'rgba(168,28,36,0.55)' : 'rgba(107,29,94,0.65)';
      ctx.lineWidth = 0.35 * u;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, y, right - left, rh);
      ctx.clip();
      for (let k = -40; k < 80; k++) {
        ctx.beginPath();
        ctx.moveTo(left + k * 4 * u, y);
        ctx.lineTo(left + k * 4 * u + rh, y + rh);
        ctx.moveTo(left + k * 4 * u, y + rh);
        ctx.lineTo(left + k * 4 * u + rh, y);
        ctx.stroke();
      }
      ctx.restore();
      const cy = y + rh * 0.5;
      const mr = rh * 0.36;
      const ground = r === 1 ? css.t : css.a;
      const petal = r === 1 ? css.l : css.s;
      const fruit = r === 1 ? css.s : css.l;
      medallion(left + (right - left) * 0.245, cy, mr, ground, petal, css.l);
      medallion(left + (right - left) * 0.755, cy, mr, ground, petal, css.l);
      // Centre: a medallion holding a pomegranate between the two rosettes.
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.arc(w / 2, cy, mr * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css.l;
      ctx.lineWidth = 0.55 * u;
      ctx.stroke();
      drawPomegranate(ctx, w / 2, cy + mr * 0.14, mr * 0.55, fruit, r === 1 ? css.l : css.s, ink);
      if (r < registers - 1) {
        const by = y + rh;
        for (const [off, size, color] of [[-2.4, 4.8, css.s], [-2.4, 0.6, css.l], [1.8, 0.6, css.l]] as const) {
          ctx.fillStyle = color;
          ctx.fillRect(left, by + off * u, right - left, size * u);
        }
        for (let i = 0; i < 16; i++) diamond(left + ((i + 0.5) / 16) * (right - left), by, 1.2 * u, i % 2 ? css.l : css.a);
      }
    }
  });
  const R = channel(d, 0);
  const G = channel(d, 1);
  const B = channel(d, 2);
  return (u, v, t) => {
    // Each stitch takes one colour, so edges step along the threads.
    const tx = 340;
    const ty = 680;
    const su = (Math.floor(u * tx) + 0.5) / tx;
    const sv = (Math.floor(v * ty) + 0.5) / ty;
    const i = Math.floor(v * h) * w + Math.floor(u * w);
    const j = Math.floor(sv * h) * w + Math.floor(su * w);
    const th = weave(u, v, tx, ty);
    const r = lerp(R[i]!, R[j]!, 0.55);
    const g = lerp(G[i]!, G[j]!, 0.55);
    const b = lerp(B[i]!, B[j]!, 0.55);
    const shade = 0.76 + th.h * 0.28 + (cell(Math.floor(u * tx), Math.floor(v * ty), 51) - 0.5) * 0.10;
    const slub = 1 + (tap(n.mid, u * 4, v) - 0.5) * 0.10;
    t.r = r * shade * slub;
    t.g = g * shade * slub;
    t.b = b * shade * slub;
    // Four dyed yarns, no metal: matte wool and linen only.
    t.h = th.h * 0.28;
    t.metal = 0;
    t.rough = 0.88;
  };
}

function tashbetzPainter(): Painter {
  const n = noiseBank();
  const boxes = 16;
  return (u, v, t) => {
    // Box check: small squares, each woven as a sunken setting with a raised rim.
    const x = frac(u * boxes) - 0.5;
    const y = frac(v * boxes) - 0.5;
    const d = 0.5 - Math.max(Math.abs(x), Math.abs(y));
    const rim = smooth(0, 0.08, d) * (1 - smooth(0.12, 0.22, d));
    const bowl = smooth(0.15, 0.5, d);
    const alt = (Math.floor(u * boxes) + Math.floor(v * boxes)) & 1;
    const th = weave(u, v, 160);
    const fine = tap(n.high, u * 2, v * 2) - 0.5;
    setColor(t, [0.965, 0.955, 0.925]);
    scaleColor(t, 0.90 + th.h * 0.09 + rim * 0.035 - bowl * (alt ? 0.075 : 0.035) - (1 - smooth(0, 0.07, d)) * 0.10 + fine * 0.03);
    t.h = 0.3 + rim * 0.34 - bowl * 0.12 + th.h * 0.16;
    t.rough = 0.90 + fine * 0.08;
  };
}

function avnetPainter(): Painter {
  const n = noiseBank();
  return (u, v, t) => {
    const th = weave(u, v, 112);
    const fine = tap(n.high, u * 2, v * 2) - 0.5;
    // One repeat along V: linen, techeiles, linen, argaman, linen, tolaas shani.
    const band = frac(v * 2) * 6;
    const k = Math.floor(band);
    const f = band - k;
    const color = [SHESH, TECHEILES, SHESH, ARGAMAN, SHESH, SHANI][k]!;
    setColor(t, color);
    const zig = Math.abs(frac(u * 14 + (k % 2) * 0.5) - 0.5) * 2;
    if (k % 2 === 1) {
      // White chevron embroidery inside every coloured band.
      const line = 1 - smooth(0.06, 0.13, Math.abs(f - 0.28 - zig * 0.44));
      mixColor(t, SHESH, line * 0.9);
    } else {
      const bead = 1 - smooth(0.12, 0.19, Math.hypot(frac(u * 28) - 0.5, (f - 0.5) * 1.1));
      mixColor(t, [TECHEILES, ARGAMAN, SHANI][(k / 2 + Math.floor(u * 28)) % 3]!, bead * 0.85);
    }
    const seam = 1 - smooth(0, 0.07, Math.min(f, 1 - f));
    scaleColor(t, 0.80 + th.h * 0.22 - seam * 0.10 + fine * 0.05);
    t.h = 0.3 + th.h * 0.24 + (k % 2) * 0.12 * (1 - seam);
    t.rough = 0.86 + fine * 0.08;
  };
}

function meilPainter(): Painter {
  const n = noiseBank();
  return (u, v, t) => {
    // Wool twill: diagonal ribs with soft fibres.
    const rib = Math.abs(frac(u * 44 + v * 44) - 0.5) * 2;
    const th = weave(u, v, 88);
    const fuzz = tap(n.high, u * 2, v * 2) - 0.5;
    const cloud = tap(n.low, u * 2, v * 2) - 0.5;
    setColor(t, TECHEILES, 0.86 + rib * 0.18 + th.h * 0.08 + fuzz * 0.20 + cloud * 0.10);
    mixColor(t, [0.20, 0.42, 0.68], smooth(0.1, 0.4, fuzz) * 0.25);
    t.h = 0.3 + rib * 0.26 + th.h * 0.14 + fuzz * 0.12;
    t.rough = 0.93 + fuzz * 0.08;
  };
}

function ephodPainter(): Painter {
  const n = noiseBank();
  const threads = 72;
  const colors = [TECHEILES, ARGAMAN, SHANI, SHESH];
  return (u, v, t) => {
    const th = weave(u, v, threads);
    const ix = Math.floor(u * threads);
    const iy = Math.floor(v * threads);
    const fine = tap(n.high, u * 2, v * 2) - 0.5;
    // Four coloured bands in a stepped lattice. Gold runs beside every colour (Yoma 72a).
    const step = Math.abs(((ix + 6) % 12) - 6);
    const k = Math.floor((((iy + step) % 24) + 24) % 24 / 6);
    const gold = th.warp ? ix % 3 === 0 : iy % 3 === 0;
    const edge = (iy + step) % 6 === 0;
    const isGold = gold || edge;
    setColor(t, isGold ? THREAD_GOLD : colors[k]!);
    // Light hardly reaches the gaps between the threads.
    scaleColor(t, 0.52 + th.h * 0.54 + fine * 0.10);
    t.h = 0.25 + th.h * 0.40 + (isGold ? 0.08 : 0);
    t.metal = isGold ? 0.9 : 0;
    t.rough = isGold ? 0.30 + fine * 0.1 : 0.84;
  };
}

function shtiyahPainter(): Painter {
  const n = noiseBank();
  // Warm Jerusalem limestone bedrock rather than dark wet slate.
  const base = hex('#C4B396');
  const ochre = hex('#AB8E64');
  const ash = hex('#DDD2BD');
  const dark = hex('#756651');
  return (u, v, t) => {
    const big = tap(n.low, u, v);
    const layer = tap(n.low2, u, v * 3);
    const mid = tap(n.mid, u * 2, v * 2);
    const fine = tap(n.high, u * 2, v * 2);
    const crack = vein(n, u, v, 1, 46, 0.35, 0.21);
    const crack2 = vein(n, u, v, 2, 60, 0.25, 0.67) * smooth(0.45, 0.7, big);
    const pit = smooth(0.68, 0.85, tap(n.mid, u * 4, v * 4));
    setColor(t, base);
    mixColor(t, ochre, smooth(0.45, 0.85, layer) * 0.45);
    mixColor(t, ash, smooth(0.5, 0.85, big) * 0.48);
    // Dark and pale mineral grains.
    scaleColor(t, 0.92 + (fine - 0.5) * 0.28 + (mid - 0.5) * 0.24);
    mixColor(t, dark, clamp(crack * 0.62 + crack2 * 0.50 + pit * 0.22));
    t.h = 0.25 + big * 0.5 + (layer - 0.5) * 0.3 + (mid - 0.5) * 0.28 + (fine - 0.5) * 0.10 - crack * 0.26 - crack2 * 0.18 - pit * 0.08;
    t.rough = 0.88 + (fine - 0.5) * 0.16 - smooth(0.6, 0.9, big) * 0.10;
  };
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

interface Recipe {
  size: number;
  height?: number;
  bump: number;
  cavity?: number;
  painter: () => Painter;
  cloth?: Cloth;
  macro?: [amount: number, metres: number];
  macroOpt?: MacroVariationOptions;
}

/**
 * Fine fibres that stand up from a cloth catch light at its edges and folds. Wool has more of them than linen.
 * These are plain numbers, because the painting worker reads the recipes and must do without three.js.
 */
interface Cloth { sheen: RGB; amount: number; roughness?: number }

const clothMaterial = (name: string, { sheen, amount, roughness = 0.55 }: Cloth): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial({
  name,
  roughness: 1,
  metalness: 1,
  side: THREE.DoubleSide,
  sheen: amount,
  sheenRoughness: roughness,
  sheenColor: new THREE.Color().setRGB(sheen[0], sheen[1], sheen[2], THREE.SRGBColorSpace),
});

const parochesRecipe: Recipe = {
  size: 1024, height: 2048, bump: 5, cavity: 0.5, painter: () => parochesPainter(1024, 2048),
  cloth: { sheen: [0.52, 0.54, 0.74], amount: 0.62, roughness: 0.42 },
};

const RECIPES: Record<MaterialName, Recipe> = {
  avneiShish: { size: 1024, bump: 9, painter: () => marblePainter(SHISH, 0.11), macro: [0.05, 9], macroOpt: { roughAmount: 0.65, weathering: 0.25, polish: 0.75 } },
  avneiKachal: { size: 1024, bump: 9, painter: () => marblePainter(KACHAL, 1.37), macro: [0.10, 9], macroOpt: { roughAmount: 0.7, weathering: 0.35, polish: 0.75 } },
  avneiMarmora: { size: 1024, bump: 9, painter: () => marblePainter(MARMORA, 2.73), macro: [0.10, 9], macroOpt: { roughAmount: 0.7, weathering: 0.35, polish: 0.75 } },
  marbleWaveWall: { size: 1024, bump: 10, cavity: 1.22, painter: marbleWaveWallPainter, macro: [0.08, 14], macroOpt: { roughAmount: 0.85, weathering: 0.65, polish: 0.7 } },
  jerusalemLimestone: { size: 1024, bump: 8.5, cavity: 1.25, painter: limestonePainter, macro: [0.09, 13], macroOpt: { roughAmount: 1.0, weathering: 1.0, pom: true, stones: true, polish: 0.12 } },
  courtyardPavement: { size: 1024, bump: 8.2, cavity: 1.22, painter: pavementPainter, macro: [0.08, 16], macroOpt: { roughAmount: 1.0, weathering: 0.65, pom: true, stones: true, polish: 0.25 } },
  altarWhitewash: { size: 1024, bump: 6.5, cavity: 0.38, painter: whitewashPainter, macro: [0.05, 5], macroOpt: { roughAmount: 0.6, weathering: 0.2, pom: true } },
  chutHaSikra: { size: 512, bump: 7, painter: sikraPainter },
  pureGold: {
    size: 512, bump: 3.2, cavity: 0.16, macro: [0.05, 8], macroOpt: { roughAmount: 0.3, weathering: 0.0, isGold: true },
    // Finer, softer hammered facets keep close-up vessels (kuz, Tzintzenes HaMan, Keruvim) smooth and luminous.
    painter: () => metalPainter(hex('#EABA57'), hex('#C98C30'), {
      metal: 0.97, rough: 0.2, cells: 38, dent: 0.2, patinaAmount: 0.28, seed: 61,
    }),
  },
  goldCheruvimRelief: { size: 1024, bump: 24, cavity: 0.9, painter: () => reliefPainter(1024), macro: [0.04, 8], macroOpt: { roughAmount: 0.35, weathering: 0.0, pom: true, isGold: true, burnish: 1 } },
  corinthianBronze: {
    size: 512, bump: 7.6, cavity: 0.36,
    painter: () => metalPainter(hex('#CFA05A'), hex('#764D24'), {
      metal: 0.94, rough: 0.27, cells: 20, dent: 0.52, patinaAmount: 0.52, seed: 67, burnish: 0.75, oxidize: 0.65,
    }),
  },
  lebanonCedar: { size: 1024, bump: 11, cavity: 1.0, painter: cedarPainter, macro: [0.10, 4], macroOpt: { roughAmount: 0.85, weathering: 0.3, pom: true, polish: 0.3 } },
  parochesTapestry: parochesRecipe,
  parochesBackTapestry: parochesRecipe,
  tashbetzLinen: { size: 1024, bump: 3.2, cavity: 0.45, painter: tashbetzPainter, cloth: { sheen: [1, 0.98, 0.94], amount: 0.25 } },
  avnetFabric: { size: 512, bump: 9, cavity: 0.7, painter: avnetPainter, cloth: { sheen: [0.9, 0.85, 0.9], amount: 0.25 } },
  meilTecheiles: { size: 512, bump: 9, cavity: 0.7, painter: meilPainter, cloth: { sheen: [0.35, 0.55, 0.92], amount: 0.8, roughness: 0.45 } },
  ephodFabric: { size: 512, bump: 9, cavity: 0.7, painter: ephodPainter, cloth: { sheen: [0.86, 0.66, 0.66], amount: 0.4, roughness: 0.45 } },
  silverVessel: {
    size: 512, bump: 4.5, cavity: 0.24,
    painter: () => metalPainter(hex('#EFF0F1'), hex('#A9ACB1'), {
      metal: 0.96, rough: 0.16, cells: 26, dent: 0.42, patinaAmount: 0.36, seed: 73, burnish: 0.68, oxidize: 0.45,
    }),
  },
  evenHaShtiyah: { size: 1024, bump: 26, cavity: 1.2, painter: shtiyahPainter },
};

function recipeDimensions(recipe: Recipe, maxProceduralSize?: number): readonly [width: number, height: number] {
  return cappedDimensions(recipe.size, recipe.height ?? recipe.size, maxProceduralSize);
}

const paintRecipe = (name: MaterialName, maxProceduralSize?: number): MapPixels => {
  const recipe = RECIPES[name];
  const [width, height] = recipeDimensions(recipe, maxProceduralSize);
  return paintMaps(recipe.painter(), { width, height, bump: recipe.bump, cavity: recipe.cavity });
};

/**
 * All pure-math procedural materials painted off the main thread in one worker sharing one `noiseBank()`.
 * None of these painters draws on a canvas. While the worker runs, each holds a 1×1 average colour
 * placeholder so figure builders (`softColours`) can read them safely without triggering a main-thread paint.
 */
const PAINTED_EARLY = [
  'avneiShish', 'avneiKachal', 'avneiMarmora', 'evenHaShtiyah', 'chutHaSikra',
  'pureGold', 'corinthianBronze', 'silverVessel', 'meilTecheiles', 'ephodFabric',
] as const satisfies readonly MaterialName[];
const PAINTED_PROCEDURAL_ONLY = [
  'evenHaShtiyah', 'chutHaSikra', 'pureGold', 'silverVessel', 'meilTecheiles', 'ephodFabric',
] as const satisfies readonly MaterialName[];
type EarlyMaterialName = (typeof PAINTED_EARLY)[number];

const EARLY_PLACEHOLDER_RGB: Readonly<Record<EarlyMaterialName, RGB>> = {
  avneiShish: hex('#ECE6DB'),
  avneiKachal: hex('#6A8398'),
  avneiMarmora: hex('#92AC95'),
  evenHaShtiyah: hex('#A0927D'),
  chutHaSikra: hex('#B51D24'),
  pureGold: hex('#DDAA48'),
  corinthianBronze: hex('#B88A4B'),
  silverVessel: hex('#DEDFE0'),
  meilTecheiles: hex('#1A4B8C'),
  ephodFabric: hex('#9A7260'),
};

// A single worker shares one noise bank across the whole list. Transfer the
// full-resolution buffers directly, without canvas conversion or readback.
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  self.onmessage = ({ data }: MessageEvent<{ maxSize?: number; skipPhotoBacked?: boolean } | null>) => {
    const maxSize = data?.maxSize;
    const names = data?.skipPhotoBacked ? PAINTED_PROCEDURAL_ONLY : PAINTED_EARLY;
    const pixels = names.map((name) => paintRecipe(name, maxSize));
    self.postMessage(pixels, { transfer: pixels.flat().map((a) => a.buffer) });
  };
}

/** Begin painting independently of WebGL. Without workers the deferred map
 * getters on the library continue to work as usual. */
export function prepareMarbles(create: () => Worker, quality?: MaterialQuality, options?: { skipPhotoBacked?: boolean }) {
  let worker: Worker;
  try { worker = create(); }
  catch { return () => Promise.resolve(); }
  const maxSize = textureCap(quality ?? activeQuality);
  const skipPhotoBacked = Boolean(options?.skipPhotoBacked);
  const names: readonly EarlyMaterialName[] = skipPhotoBacked ? PAINTED_PROCEDURAL_ONLY : PAINTED_EARLY;
  const pixels = new Promise<readonly MapPixels[] | null>((resolve) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = worker.onmessageerror = () => resolve(null);
    worker.postMessage({ ...(maxSize ? { maxSize } : {}), skipPhotoBacked });
  }).finally(() => worker.terminate());
  return (materials: MaterialLibrary, renderer: THREE.WebGLRenderer, attachQuality?: MaterialQuality) =>
    attachPainted(materials, renderer, pixels, attachQuality ?? quality, names);
}

/** Builders can clone the textures immediately. They share their Source,
 * so only the first draw needs to wait for the completed pixels. */
async function attachPainted(
  materials: MaterialLibrary,
  renderer: THREE.WebGLRenderer,
  pixels: Promise<readonly MapPixels[] | null>,
  quality?: MaterialQuality,
  names: readonly EarlyMaterialName[] = PAINTED_EARLY,
): Promise<void> {
  const forceRgba = isWebGpuRenderer(renderer);
  const { color: colorAniso, orm: ormAniso } = anisotropyFor(quality, getRendererMaxAnisotropy(renderer));
  const maxSize = textureCap(quality ?? activeQuality);
  const targets = names.map((name) => {
    const material = materials[name];
    // Something has read this one already, so it has its maps.
    if (!Object.getOwnPropertyDescriptor(material, 'map')?.get) return null;
    const [w, h] = recipeDimensions(RECIPES[name], maxSize);
    const maps = mapTextures(null, w, h, colorAniso, ormAniso, EARLY_PLACEHOLDER_RGB[name], forceRgba);
    for (const [slot, channel] of Object.entries(mapSlots)) material[slot as keyof typeof mapSlots] = maps[channel];
    return maps;
  });
  const painted = await pixels;
  targets.forEach((maps, i) => {
    if (!maps) return;
    const name = names[i]!;
    const recipe = RECIPES[name];
    const data = painted?.[i] ?? paintRecipe(name, maxSize);
    const texels = data[0].byteLength / 4;
    const ratio = (recipe.height ?? recipe.size) / recipe.size;
    const w = Math.round(Math.sqrt(texels / ratio));
    const h = Math.round(texels / w);
    fillMaps(maps, data, w, h);
  });
}

// Terrain takes material references during engine construction, before the
// photos arrive. Defer painting until a map is actually read. Assigning a
// photograph first replaces each accessor without running its painter.
const mapSlots = {
  map: 'map', normalMap: 'normalMap', aoMap: 'orm', roughnessMap: 'orm', metalnessMap: 'orm',
} as const;

function deferMaps(
  material: THREE.MeshStandardMaterial,
  recipe: Recipe,
  maxTextureSize: number,
  getAniso: () => { color: number; orm: number },
  getMaxSize: () => number | undefined,
  forceRgba = false,
): void {
  let maps: MapSet | undefined;
  for (const [slot, channel] of Object.entries(mapSlots)) {
    Object.defineProperty(material, slot, {
      configurable: true,
      enumerable: true,
      get() {
        if (!maps) {
          const [rw, rh] = recipeDimensions(recipe, getMaxSize());
          const width = Math.min(rw, maxTextureSize);
          const height = Math.min(rh, maxTextureSize);
          const { color, orm } = getAniso();
          maps = mapTextures(paintMaps(recipe.painter(), { width, height, bump: recipe.bump, cavity: recipe.cavity }), width, height, color, orm, undefined, forceRgba);
        }
        material[slot as keyof typeof mapSlots] = maps[channel];
        return maps[channel];
      },
      set(value: THREE.Texture | null) {
        Object.defineProperty(material, slot, { value, writable: true, enumerable: true, configurable: true });
      },
    });
  }
}

/** Release existing maps without forcing unused procedural maps to be painted. */
export function disposeMaps(material: THREE.MeshStandardMaterial): void {
  const textures = new Set<THREE.Texture>();
  for (const slot of Object.keys(mapSlots)) {
    // A deferred accessor has no value and has never been uploaded.
    const texture = Object.getOwnPropertyDescriptor(material, slot)?.value;
    if (texture) textures.add(texture);
  }
  for (const texture of textures) texture.dispose();
}

/** Create the library. Textures are built the first time a map is read, then cached. */
export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  quality?: MaterialQuality,
): MaterialLibrary {
  const maxAnisotropy = getRendererMaxAnisotropy(renderer);
  const maxTextureSize = getRendererMaxTextureSize(renderer);
  const forceRgba = isWebGpuRenderer(renderer);
  let currentQuality = quality ?? 'low';
  activeQuality = currentQuality;
  let aniso = anisotropyFor(currentQuality, maxAnisotropy);
  const getAniso = () => aniso;
  const getMaxSize = () => textureCap(currentQuality);
  const base = new Map<MaterialName, THREE.MeshStandardMaterial>();
  const tiles = new Map<string, THREE.MeshStandardMaterial>();
  type LinkedEntry = {
    sourceName: MaterialName;
    ref: WeakRef<THREE.MeshStandardMaterial>;
    opts: LinkedCloneOptions;
  };
  const linkedClones = new Set<LinkedEntry>();
  type AutoLinkedEntry = {
    sourceName: MaterialName;
    ref: WeakRef<THREE.MeshStandardMaterial>;
    tracked: Partial<Record<keyof typeof mapSlots, THREE.Texture | null | undefined>>;
  };
  const autoLinkedClones = new Set<AutoLinkedEntry>();
  const explicitLinkedSet = new WeakSet<THREE.MeshStandardMaterial>();
  const tileClonesSet = new WeakSet<THREE.MeshStandardMaterial>();

  const ownTex = (m: THREE.MeshStandardMaterial, slot: keyof typeof mapSlots): THREE.Texture | null | undefined => {
    const desc = Object.getOwnPropertyDescriptor(m, slot);
    return desc && 'value' in desc ? (desc.value as THREE.Texture | null | undefined) : undefined;
  };

  const attachAutoClone = <T extends THREE.MeshStandardMaterial>(
    sourceName: MaterialName,
    mat: T,
    trackSelf: boolean,
  ): T => {
    if (trackSelf) {
      const tracked: Partial<Record<keyof typeof mapSlots, THREE.Texture | null | undefined>> = {};
      for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
        tracked[slot] = ownTex(mat, slot);
      }
      const entry: AutoLinkedEntry = { sourceName, ref: new WeakRef(mat), tracked };
      autoLinkedClones.add(entry);
      const onDispose = (): void => {
        autoLinkedClones.delete(entry);
        mat.removeEventListener('dispose', onDispose);
      };
      mat.addEventListener('dispose', onDispose);
    }
    const protoClone = Object.getPrototypeOf(mat).clone as () => T;
    Object.defineProperty(mat, 'clone', {
      configurable: true,
      writable: true,
      value: function cloneFromLibrary(this: T): T {
        const copy = protoClone.call(this);
        const solid = this.userData?.tbSolidCrossSection as 'cedar_cut' | 'limestone_strata' | undefined;
        if (solid) enableSolidCrossSection(copy, solid);
        return attachAutoClone(sourceName, copy, true);
      },
    });
    return mat;
  };

  const syncCloneEntry = (entry: LinkedEntry, source: THREE.MeshStandardMaterial): boolean => {
    const clone = entry.ref.deref();
    if (!clone) return false;
    const { opts } = entry;
    if (!opts.skipMaps) {
      for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
        if (slot === 'normalMap' && opts.skipNormalMap) continue;
        const val = ownTex(source, slot);
        if (val !== undefined) clone[slot] = val;
      }
    }
    if (!opts.preserveRoughness) clone.roughness = source.roughness;
    if (!opts.preserveMetalness) clone.metalness = source.metalness;
    if (!opts.preserveColor) clone.color.copy(source.color);
    if (!opts.preserveNormalScale && source.normalScale && clone.normalScale) {
      clone.normalScale.copy(source.normalScale);
    }
    opts.onSync?.(clone, source);
    clone.needsUpdate = true;
    return true;
  };

  const applyAnisotropyTo = (m: THREE.MeshStandardMaterial): void => {
    const colorSlots = ['map', 'normalMap'] as const;
    const ormSlots = ['aoMap', 'roughnessMap', 'metalnessMap'] as const;
    for (const slot of colorSlots) {
      const tex = Object.getOwnPropertyDescriptor(m, slot)?.value as THREE.Texture | null | undefined;
      if (tex && tex.anisotropy !== aniso.color) {
        tex.anisotropy = aniso.color;
        tex.needsUpdate = true;
      }
    }
    for (const slot of ormSlots) {
      const tex = Object.getOwnPropertyDescriptor(m, slot)?.value as THREE.Texture | null | undefined;
      if (tex && tex.anisotropy !== aniso.orm) {
        tex.anisotropy = aniso.orm;
        tex.needsUpdate = true;
      }
    }
  };

  const get = (name: MaterialName): THREE.MeshStandardMaterial => {
    const cached = base.get(name);
    if (cached) return cached;
    const recipe = RECIPES[name];
    const material = recipe.cloth
      ? clothMaterial(name, recipe.cloth)
      : new THREE.MeshStandardMaterial({ name, roughness: 1, metalness: 1 });
    if (recipe === parochesRecipe) {
      addGateSway(material);
      material.side = THREE.FrontSide;
      material.metalness = 0;
    }
    deferMaps(material, recipe, maxTextureSize, getAniso, getMaxSize, forceRgba);
    if (recipe.macro) addMacroVariation(material, recipe.macro[0], recipe.macro[1], recipe.macroOpt);
    if (name === 'evenHaShtiyah') enableSolidCrossSection(material, 'limestone_strata');
    material.userData.tileMeters = TILE_METERS[name];
    attachAutoClone(name, material, false);
    base.set(name, material);
    return material;
  };

  const disposeMaterial = (m: THREE.MeshStandardMaterial) => {
    disposeMaps(m);
    m.dispose();
  };

  const syncLinked = (filterName?: MaterialName): void => {
    // 1. Resync cached tiled() clones, disposing replaced tile wrapper textures only when distinct from source.
    for (const [key, m] of tiles) {
      const sep = key.indexOf('|');
      if (sep < 0) continue;
      const name = key.slice(0, sep) as MaterialName;
      if (filterName && name !== filterName) continue;
      const source = base.get(name);
      if (!source) continue;
      const parts = key.split('|');
      const repeatU = Number(parts[1]);
      const repeatV = Number(parts[2]);
      const srcMap = ownTex(source, 'map') ?? source.map;
      const srcNormal = ownTex(source, 'normalMap') ?? source.normalMap;
      const srcOrm = ownTex(source, 'roughnessMap') ?? source.roughnessMap;
      if (!srcMap || !srcNormal || !srcOrm) continue;
      const oldTextures = new Set<THREE.Texture>();
      for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
        const cur = ownTex(m, slot);
        if (cur && cur !== srcMap && cur !== srcNormal && cur !== srcOrm) oldTextures.add(cur);
      }
      const again = <T extends THREE.Texture>(t: T): T => {
        const c = t.clone();
        c.repeat.set(repeatU, repeatV);
        c.needsUpdate = true;
        return c;
      };
      m.map = again(srcMap);
      m.normalMap = again(srcNormal);
      const orm = again(srcOrm);
      m.aoMap = m.roughnessMap = m.metalnessMap = orm;
      m.roughness = source.roughness;
      m.metalness = source.metalness;
      m.color.copy(source.color);
      if (source.normalScale && m.normalScale) m.normalScale.copy(source.normalScale);
      m.needsUpdate = true;
      for (const old of oldTextures) old.dispose();
    }
    // 2. Resync linked variants/clones.
    for (const entry of linkedClones) {
      if (filterName && entry.sourceName !== filterName) continue;
      const source = base.get(entry.sourceName);
      if (!source) continue;
      if (!syncCloneEntry(entry, source)) linkedClones.delete(entry);
    }
    // 3. Resync auto-tracked `.clone()` copies whose map slots still reference the
    //    inherited base textures (prevents pitch-black meshes after texture upgrade/disposal
    //    without overwriting caller-supplied custom maps).
    for (const entry of autoLinkedClones) {
      if (filterName && entry.sourceName !== filterName) continue;
      const clone = entry.ref.deref();
      if (!clone) {
        autoLinkedClones.delete(entry);
        continue;
      }
      if (explicitLinkedSet.has(clone) || tileClonesSet.has(clone)) {
        autoLinkedClones.delete(entry);
        continue;
      }
      const source = base.get(entry.sourceName);
      if (!source) continue;
      let changed = false;
      for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
        const srcVal = ownTex(source, slot);
        const curVal = ownTex(clone, slot);
        if (srcVal !== undefined && curVal === entry.tracked[slot] && curVal !== srcVal) {
          clone[slot] = srcVal;
          entry.tracked[slot] = srcVal;
          changed = true;
        }
      }
      if (changed) clone.needsUpdate = true;
    }
  };

  const linkClone = (
    sourceName: MaterialName,
    clone: THREE.MeshStandardMaterial,
    opts: LinkedCloneOptions = {},
  ): (() => void) => {
    if (
      sourceName === 'jerusalemLimestone'
      && opts.preserveRoughness
      && opts.preserveNormalScale
      && clone.roughness >= 0.93
      && clone.normalScale.x >= 0.55
      && !clone.vertexColors
      && !clone.name.startsWith('city-')
    ) {
      enableSolidCrossSection(clone, 'limestone_strata');
    }
    explicitLinkedSet.add(clone);
    const entry: LinkedEntry = { sourceName, ref: new WeakRef(clone), opts };
    linkedClones.add(entry);
    return () => { linkedClones.delete(entry); };
  };

  const createLinkedVariant = (
    sourceName: MaterialName,
    opts: LinkedVariantOptions = {},
  ): { material: THREE.MeshStandardMaterial; dispose: () => void } => {
    const source = get(sourceName);
    const material = new THREE.MeshStandardMaterial({
      name: opts.name ?? source.name,
      roughness: opts.roughness !== undefined ? opts.roughness : source.roughness,
      metalness: opts.metalness !== undefined ? opts.metalness : source.metalness,
      color: opts.color !== undefined ? opts.color : source.color.clone(),
      side: opts.side ?? source.side,
    });
    if (source.normalScale && material.normalScale) material.normalScale.copy(source.normalScale);
    material.onBeforeCompile = source.onBeforeCompile;
    material.customProgramCacheKey = source.customProgramCacheKey;
    material.userData = { ...source.userData };
    const solidKind = source.userData.tbSolidCrossSection as 'cedar_cut' | 'limestone_strata' | undefined;
    if (solidKind) enableSolidCrossSection(material, solidKind);
    if (opts.noPointLights) material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    const linkOpts: LinkedCloneOptions = {
      preserveColor: opts.preserveColor ?? opts.color !== undefined,
      preserveRoughness: opts.preserveRoughness ?? opts.roughness !== undefined,
      preserveMetalness: opts.preserveMetalness ?? opts.metalness !== undefined,
      preserveNormalScale: opts.preserveNormalScale,
      skipMaps: opts.skipMaps,
      skipNormalMap: opts.skipNormalMap,
      onSync: opts.onSync,
    };
    // Only copy maps already materialized (never trigger deferred procedural getters at construction time).
    if (!linkOpts.skipMaps) {
      for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
        if (slot === 'normalMap' && linkOpts.skipNormalMap) continue;
        const val = ownTex(source, slot);
        if (val !== undefined) material[slot] = val;
      }
    }
    const unlink = linkClone(sourceName, material, linkOpts);
    attachAutoClone(sourceName, material, false);
    return {
      material,
      dispose: () => {
        unlink();
        material.dispose();
      },
    };
  };

  const library = {
    tiled(name: MaterialName, repeatU: number, repeatV: number) {
      const key = `${name}|${repeatU}|${repeatV}`;
      const cached = tiles.get(key);
      if (cached) return cached;
      const source = get(name);
      const protoClone = Object.getPrototypeOf(source).clone as () => THREE.MeshStandardMaterial;
      const material = protoClone.call(source);
      tileClonesSet.add(material);
      attachAutoClone(name, material, false);
      const again = <T extends THREE.Texture>(t: T): T => {
        const c = t.clone();
        c.repeat.set(repeatU, repeatV);
        return c;
      };
      material.map = again(source.map!);
      material.normalMap = again(source.normalMap!);
      const orm = again(source.roughnessMap!);
      material.aoMap = material.roughnessMap = material.metalnessMap = orm;
      const macro = RECIPES[name].macro;
      if (macro) addMacroVariation(material, macro[0], macro[1], RECIPES[name].macroOpt);
      const solid = source.userData?.tbSolidCrossSection as 'cedar_cut' | 'limestone_strata' | undefined;
      if (solid) enableSolidCrossSection(material, solid);
      else delete material.userData.tbSolidCrossSection;
      tiles.set(key, material);
      return material;
    },
    linkClone,
    createLinkedVariant,
    syncLinked,
    prewarm(names: readonly MaterialName[] = MATERIAL_NAMES) { for (const name of names) void get(name).map; },
    setAnisotropy(colorAnisotropy: number, ormAnisotropy = Math.min(4, colorAnisotropy)) {
      aniso = {
        color: Math.max(1, Math.min(colorAnisotropy, maxAnisotropy)),
        orm: Math.max(1, Math.min(ormAnisotropy, 8, maxAnisotropy)),
      };
      for (const m of base.values()) applyAnisotropyTo(m);
      for (const m of tiles.values()) applyAnisotropyTo(m);
      for (const entry of linkedClones) {
        const clone = entry.ref.deref();
        if (clone) applyAnisotropyTo(clone);
        else linkedClones.delete(entry);
      }
      for (const entry of autoLinkedClones) {
        const clone = entry.ref.deref();
        if (clone) applyAnisotropyTo(clone);
        else autoLinkedClones.delete(entry);
      }
    },
    setQuality(next: MaterialQuality) {
      activeQuality = currentQuality = next;
      const { color, orm } = anisotropyFor(next, maxAnisotropy);
      const cap = textureCap(next);
      // Repaint any materialized procedural non-photo materials whose resolution tier changed.
      for (const [name, mat] of base) {
        const curMap = ownTex(mat, 'map');
        if (!curMap || !curMap.userData?.procedural) continue;
        const recipe = RECIPES[name];
        const [rw, rh] = recipeDimensions(recipe, cap);
        const width = Math.min(rw, maxTextureSize);
        const height = Math.min(rh, maxTextureSize);
        const img = curMap.image as { width?: number; height?: number } | undefined;
        if (img?.width === width && img?.height === height) continue;
        const old = new Set<THREE.Texture>();
        for (const slot of Object.keys(mapSlots) as (keyof typeof mapSlots)[]) {
          const t = ownTex(mat, slot);
          if (t) old.add(t);
        }
        const maps = mapTextures(
          paintMaps(recipe.painter(), { width, height, bump: recipe.bump, cavity: recipe.cavity }),
          width, height, color, orm, undefined, forceRgba,
        );
        for (const [slot, channel] of Object.entries(mapSlots)) {
          mat[slot as keyof typeof mapSlots] = maps[channel];
        }
        mat.needsUpdate = true;
        syncLinked(name);
        for (const t of old) t.dispose();
      }
      library.setAnisotropy(color, orm);
    },
    evictUnusedTiles(activeRoot: THREE.Object3D): number {
      if (tiles.size === 0) return 0;
      const liveMats = new Set<THREE.Material>();
      activeRoot.traverse((obj) => {
        const mat = (obj as { material?: THREE.Material | THREE.Material[] }).material;
        if (!mat) return;
        if (Array.isArray(mat)) {
          for (const m of mat) liveMats.add(m);
        } else {
          liveMats.add(mat);
        }
      });
      // Protect every Texture wrapper still referenced by base materials or live scene objects.
      const protectedTextures = new Set<THREE.Texture>();
      const collectTextures = (mat: THREE.Material): void => {
        for (const slot of Object.keys(mapSlots)) {
          const tex = Object.getOwnPropertyDescriptor(mat, slot)?.value as THREE.Texture | null | undefined;
          if (tex) protectedTextures.add(tex);
        }
      };
      for (const m of base.values()) collectTextures(m);
      for (const m of liveMats) collectTextures(m);
      let evicted = 0;
      for (const [key, m] of tiles) {
        if (liveMats.has(m)) continue;
        const owned = new Set<THREE.Texture>();
        for (const slot of Object.keys(mapSlots)) {
          const tex = Object.getOwnPropertyDescriptor(m, slot)?.value as THREE.Texture | null | undefined;
          if (tex && !protectedTextures.has(tex)) owned.add(tex);
        }
        for (const tex of owned) tex.dispose();
        m.dispose();
        tiles.delete(key);
        evicted++;
      }
      return evicted;
    },
    dispose() {
      linkedClones.clear();
      autoLinkedClones.clear();
      for (const m of tiles.values()) disposeMaterial(m);
      for (const m of base.values()) disposeMaterial(m);
      tiles.clear();
      base.clear();
    },
  };
  for (const name of MATERIAL_NAMES) {
    Object.defineProperty(library, name, { enumerable: true, get: () => get(name) });
  }
  return library as unknown as MaterialLibrary;
}

/** Dispose cached `tiled()` clones unused by `activeRoot` (safe helper for era teardown). */
export function evictUnusedTiledMaterials(
  library: MaterialLibrary,
  activeRoot: THREE.Object3D,
): number {
  return library.evictUnusedTiles(activeRoot);
}

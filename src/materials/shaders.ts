/**
 * Custom GLSL materials and animated effects.
 *
 * Determinism: nothing here integrates state on the CPU. Every moving thing is
 * a closed-form function of `uTime`, so `update(t)` always produces the same
 * picture for the same `t`, in any order. Frame-by-frame video capture relies
 * on this.
 *
 * Colours are linear HDR. Values above ~2.5 are meant to reach the bloom pass.
 * Units are metres.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

/** Lighting facts that effects need so that they match the current time of day. */
export interface AtmosphereState {
  /** Unit vector pointing from the scene towards the sun or moon. */
  sunDirection: THREE.Vector3;
  /** Linear sun colour multiplied by its intensity. */
  sunRadiance: THREE.Color;
  /** Linear ambient sky radiance. */
  ambientRadiance: THREE.Color;
  /** 0..1 multiplier for visible light shafts. */
  beamStrength: number;
  /** Multiplier for real lights attached to flames. Larger at night. */
  lampGlow: number;
}

export interface AnimatedEffect {
  readonly object: THREE.Group;
  /** Real light that the effect casts, when it has one. */
  readonly light: THREE.PointLight | null;
  /** Evaluate the effect at an absolute time in seconds. */
  update(elapsed: number): void;
  /** 0 = out, 1 = normal. */
  setIntensity(value: number): void;
  setAtmosphere(state: AtmosphereState): void;
  dispose(): void;
}

export type AnimatedMaterial<M extends THREE.Material> = M & {
  update(elapsed: number): void;
};

type Uniforms = Record<string, THREE.IUniform>;

const lightRange = new THREE.Sphere();

/** A lamp just outside the frame can still illuminate a visible surface. */
export function animationVisible(object: THREE.Object3D, frustum: THREE.Frustum, light?: THREE.PointLight | null): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  if (light?.visible) {
    lightRange.radius = light.distance;
    light.getWorldPosition(lightRange.center);
    if (!light.distance || frustum.intersectsSphere(lightRange)) return true;
  }
  if ((object as THREE.Mesh).isMesh) {
    if (!object.layers.mask) return false;
    object.updateWorldMatrix(true, false);
    return !object.frustumCulled || frustum.intersectsObject(object);
  }
  if (light === undefined) return true; // Module root. Its effects test their own meshes.
  for (const child of object.children) {
    if (child.visible && !(child as THREE.Light).isLight && animationVisible(child, frustum, null)) return true;
  }
  return false;
}

// Builders group many effects behind one update callback. Bind demand to the
// actual rendered meshes (including batched lamps and shared water materials).
const owners = new WeakMap<THREE.Material, AnimationDemand>();
class AnimationDemand {
  readonly meshes: THREE.Mesh[] = [];
  frustum?: THREE.Frustum;
  private requested = 0;
  private pending = false;

  // Three selects LOD children after the visibility pass. A receiver that
  // just became visible must have the right time on its first draw, too.
  private readonly flush = (): void => {
    if (!this.pending) return;
    this.pending = false;
    this.apply(this.requested);
  };

  constructor(source: THREE.Object3D | THREE.Material, private readonly apply: (elapsed: number) => void) {
    const own = (material: THREE.Material): void => {
      owners.set(material, this);
      material.onBeforeRender = this.flush;
    };
    if (source instanceof THREE.Material) own(source);
    else source.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      if (mat && !Array.isArray(mat)) own(mat);
    });
  }

  update(elapsed: number, light?: THREE.PointLight | null): void {
    this.requested = elapsed;
    this.pending = true;
    if (this.active(light)) this.flush();
  }

  private active(light?: THREE.PointLight | null): boolean {
    if (!this.frustum) return true;
    for (const mesh of this.meshes) {
      if (mesh.layers.mask && animationVisible(mesh, this.frustum)) return true;
    }
    return !!light && animationVisible(light, this.frustum, light);
  }
}

export function bindAnimation(mesh: THREE.Mesh, frustum: THREE.Frustum): void {
  const demand = owners.get(mesh.material as THREE.Material);
  if (!demand) return;
  demand.frustum = frustum;
  if (!demand.meshes.includes(mesh)) demand.meshes.push(mesh);
}

/** A shared material can outlive an entire scene of figures. */
export function unbindAnimation(mesh: THREE.Mesh): void {
  const demand = owners.get(mesh.material as THREE.Material);
  if (!demand) return;
  const index = demand.meshes.indexOf(mesh);
  if (index >= 0) demand.meshes.splice(index, 1);
}

/** Small seeded generator (mulberry32). Never use Math.random in this project. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * three.js gives a vertex the mean direction of its triangles. A vertex whose triangles all have no area, such as
 * the last corner at the top of a mound, gets a normal of length zero. It shades as NaN, and glTF does not allow it.
 * It takes the direction of the other vertices at its place here, or else points up.
 */
export function mendNormals(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!normal || normal.itemSize !== 3 || (normal as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return geometry;
  const { array, count } = normal;
  const lost: number[] = [];
  for (let i = 0; i < count; i++) if (array[i * 3] === 0 && array[i * 3 + 1] === 0 && array[i * 3 + 2] === 0) lost.push(i);
  if (!lost.length) return geometry;
  const position = geometry.getAttribute('position');
  // Vertices at one place are in the same cell or in the next one, so only three cells are searched for each.
  const cellOf = (i: number): number => Math.round(position.getX(i) * 1e5);
  const around = (i: number): number[] => [-1, 0, 1].map((step) => cellOf(i) + step);
  const cells = new Map<number, number[]>(lost.flatMap(around).map((cell) => [cell, []]));
  for (let i = 0; i < count; i++) cells.get(cellOf(i))?.push(i);
  const [place, other, sum] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const i of lost) {
    place.fromBufferAttribute(position, i);
    sum.setScalar(0);
    for (const j of around(i).flatMap((cell) => cells.get(cell)!).sort((a, b) => a - b)) {
      if (other.fromBufferAttribute(position, j).distanceToSquared(place) < 1e-12) sum.add(other.fromBufferAttribute(normal, j));
    }
    if (sum.lengthSq() < 1e-6) sum.set(0, 1, 0);
    sum.normalize();
    normal.setXYZ(i, sum.x, sum.y, sum.z);
    normal.needsUpdate = true;
  }
  return geometry;
}

// ---------------------------------------------------------------------------
// GLSL library. The `tb` prefix avoids clashes with three.js shader chunks.
// ---------------------------------------------------------------------------

const GLSL_NOISE3 = /* glsl */ `#ifndef TB_NOISE3_DEF
#define TB_NOISE3_DEF
float tbHash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float tbNoise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(tbHash13(i),tbHash13(i+vec3(1,0,0)),f.x),mix(tbHash13(i+vec3(0,1,0)),tbHash13(i+vec3(1,1,0)),f.x),f.y),mix(mix(tbHash13(i+vec3(0,0,1)),tbHash13(i+vec3(1,0,1)),f.x),mix(tbHash13(i+vec3(0,1,1)),tbHash13(i+vec3(1,1,1)),f.x),f.y),f.z);}
#endif`;

export const GLSL_NOISE = /* glsl */ `float tbHash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${GLSL_NOISE3}
float tbNoise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(tbHash12(i),tbHash12(i+vec2(1,0)),f.x),mix(tbHash12(i+vec2(0,1)),tbHash12(i+vec2(1,1)),f.x),f.y);}
const mat2 tbRot=mat2(.8,.6,-.6,.8);
float tbFbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*tbNoise2(p);p=tbRot*p*2.03+17.3;a*=.5;}return s/.96875;}
float tbFbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*tbNoise3(p);p.xy=tbRot*p.xy;p=p*2.02+11.7;a*=.5;}return s/.9375;}`;

// ---------------------------------------------------------------------------
// Shared procedural noise & Voronoi textures (lazily baked once on CPU)
// ---------------------------------------------------------------------------

/** Fast deterministic integer hash in [0, 1). */
function hash2i(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 144665, 2147483647) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function makeNeutralDetailTex(r: number, g: number, b: number, srgb = false): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Neutral 1x1 linear stand-in for `jerusalem-erosion-mask.webp`: no wadi, bedrock or scree,
 * and gully relief at its 128 bias, so the ground looks the same until the mask decodes.
 * One shared instance for the whole session: `resetSharedDetailMaps()` puts it back and nothing disposes it.
 * It filters linearly like the decoded mask, so WebGPU's WGSLNodeBuilder binds a filtering sampler
 * from the first frame and the real mask can replace it without a sampler-type mismatch.
 */
const NEUTRAL_TERRAIN_EROSION: THREE.DataTexture = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 128]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
})();

/**
 * The look on top of AgX. Base AgX is made to be graded: used plain, it turns sunlit limestone grey and gold to
 * clay. This is the standard AgX look step (a power, then saturation around luma, both in the log-encoded display
 * space, where it cannot shift a hue or clip a highlight). One source for both back ends: `AGX_LOOK_GLSL` goes into
 * three's own AgX chunk, and `agxLookToneMapping` in `webgpuRuntime.ts` reads the same numbers.
 */
export const AGX_LOOK = { power: 1.28, saturation: 1.22, shoulder: 0.018 } as const;
export const AGX_LOOK_GLSL = /* glsl */ `color = pow( max( color, vec3( 0.0 ) ), vec3( ${AGX_LOOK.power.toFixed(3)} ) );
	float tbAgxLuma = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color = max( mix( vec3( tbAgxLuma ), color, ${AGX_LOOK.saturation.toFixed(3)} ), vec3( 0.0 ) );
	// Preserve headroom at the tips of the brightest gold reflections.
	color *= 1.0 - ${AGX_LOOK.shoulder} * smoothstep( 0.92, 1.0, tbAgxLuma );
	color = AgXOutsetMatrix * color;`;

/** Compress only brilliant reflections before the ACES fit clamps them, retaining their colour ratios. */
export const ACES_SHOULDER = { knee: 1.2, range: 6 } as const;
/**
 * The look on top of ACES, which the fast tiers use (AgX has `AGX_LOOK`). Those tiers have no contact shade, no bounce
 * pass and no grade, so noon looked pale and flat on a phone. `contrast` deepens what is darker than `pivot`, and `toe`
 * keeps the darkest shade open. `depth` adds colour to pale colours only: limestone turns honey, and the sky and the
 * gold, which are deep already, stay as they are. `ACES_LOOK_GLSL` and `acesLook` in webgpuRuntime.ts both use it.
 * It stands in the place that three.js keeps for a curve of one's own (`CustomToneMapping`), so that ACES itself, which
 * `?tm=aces` gives to a desktop, stays plain.
 */
export const ACES_LOOK = { contrast: 0.18, toe: 0.15, pivot: 0.74, depth: 0.36 } as const;
export const ACES_LOOK_GLSL = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	color = ACESFilmicToneMapping( color );
	color *= pow( ( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) + ${ACES_LOOK.toe.toFixed(3)} ) / ${(ACES_LOOK.pivot + ACES_LOOK.toe).toFixed(3)}, ${ACES_LOOK.contrast.toFixed(3)} );
	float tbPale = min( color.r, min( color.g, color.b ) ) / max( max( color.r, max( color.g, color.b ) ), 1e-4 );
	return clamp( mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.0 + ${ACES_LOOK.depth.toFixed(3)} * tbPale * tbPale ), 0.0, 1.0 );
}`;

/**
 * Polished gold throws back all of the red light, 77% of the green and 34% of the blue (measured, linear). The
 * painted and photographed gold of this model holds much less green and blue. Seen once, that is only a deep yellow,
 * but in a room of gold the light meets it several times and turns redder each time, until the House looks like
 * clay. So no gold surface may be redder than this. The numbers lie a little under the measured ones, for the deeper
 * yellow that beaten gold has under an open sky. Both back ends use them.
 */
export const GOLD_REFLECTANCE = [1, 0.72, 0.29] as const;
export const GLSL_GOLD_FLOOR = /* glsl */ `diffuseColor.rgb = max( diffuseColor.rgb, diffuseColor.r * vec3( ${GOLD_REFLECTANCE.map((v) => v.toFixed(3)).join(', ')} ) );`;

/**
 * The two reflection probes of the House (0 Heichal, 1 Devir), with the box of the room that each one stands in, in
 * world metres. A cube map alone shows every point of a floor the same picture, as if the walls were endlessly far
 * away, so a golden floor looks like one flat colour. With the box, a ray first runs to the wall that it really hits:
 * the Paroches then stands mirrored at its own foot, and each lamp under itself. `min` = `max` turns a probe off.
 */
export const SHARED_ROOM_PROBES = {
  uTbRoomMin: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  uTbRoomMax: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  uTbRoomEye: { value: [new THREE.Vector3(), new THREE.Vector3()] },
};
/** How far outside of the box a surface may lie (mouldings and linings) and still belong to the room, in metres. */
export const ROOM_PROBE_SLACK = 0.3;
/**
 * The least share of its roughness that a surface keeps next to the wall that it mirrors. Less than this, and the
 * dents of beaten gold draw hard streaks of the coarse cube map along the mouldings.
 */
export const ROOM_PROBE_SHARPEST = 0.6;

/**
 * Reach of the contact shade in metres. At arm's length it is a hand's breadth of dark along a joint; seen from the
 * Mount of Olives the shade that shows is the broad one, in colonnades and at the feet of walls. So the reach grows
 * with the distance, and with it the shade still covers a few pixels there. Both back ends use these numbers.
 */
export const CONTACT_REACH = { near: 1.3, perMetre: 0.03, far: 5, strength: 2.05, fadeInside: 135, fadeOutside: 340, sunRelief: 0.32 } as const;

/**
 * How the lamps, the fill lights of the rooms and the light that sunlit stone throws back act on a surface. The GLSL
 * is in the light chunk of scene.ts, the TSL in `HouseLampNode` and `HouseSunNode` of tslShaders.ts.
 *
 * A fire has size, but a point light does not: one metre from the great pyre it would be a hundred times as strong as
 * the sun. The light of each lamp levels off at `nearest` instead, and far away it stays as it was.
 *
 * The fill lights stand for light that golden walls throw back and forth. In every era they have the decay `decay`,
 * which nothing else has. Most of their light is indirect (`diffuse`: everywhere, and more on the side of the light;
 * `gloss`: the same for mirrored light), and only `direct` of it comes from the point itself. The indirect part must
 * stay well below the light of the room probes. Else every wall is equally bright, and gold without darks looks like
 * paint.
 */
export const LAMP_LIGHT = {
  nearest: 5,
  decay: 1.6,
  tint: [1, 1.24, 1.8],
  diffuse: [0.09, 0.3],
  gloss: [0.02, 0.5],
  floor: [0.16, 0.12, 0.06],
  direct: 0.6,
} as const;
/** Warm light from sunlit limestone on whatever faces away from the sun, as a share of the sun (`most` at the most). */
export const SUN_BOUNCE = { color: [1, 0.84, 0.62], share: 0.052, most: 5.5 } as const;

/**
 * High-contrast Mediterranean canyon bounce: crisp cool sky-fill on shadow-side sky-facing stone vs.
 * warm sunlit-limestone ground bounce on downward-facing eaves, arch soffits, and window reveal ceilings.
 * Gated smoothly to zero at dusk/night via direct-sun luminance so twilight/night scenes stay authentic.
 */
export const CANYON_LIGHT = {
  skyTint: [0.68, 0.84, 1.18] as readonly [number, number, number],
  skyShare: 0.036,
  soffitTint: [1.14, 0.86, 0.56] as readonly [number, number, number],
  soffitShare: 0.044,
  dayMin: 0.65,
  dayMax: 2.2,
} as const;

/**
 * Procedural worn-stone flagstone relief for outdoor limestone paving (Pilgrimage Road, Kotel Plaza,
 * Har HaBayis, Azarah): aligned 1-to-1 with `STONE_LATTICES.slabs` (`TILE_METERS.courtyardPavement = 5.6 m` ->
 * 2.8 x 1.4 m slabs), foot-burnished flagstone centers (`roughness 0.58–0.68`, dry floor >= 0.55) contrasted
 * against dusty recessed mortar joints (`roughness 0.94`, deep seam AO, subtle bevel normals).
 */
export const FLAGSTONE_RELIEF = {
  lattice: [2, 4, 0.1245, 0.2975] as readonly [number, number, number, number],
  tileMeters: 5.6,
  centerRough: [0.58, 0.68] as readonly [number, number],
  dryFloor: 0.55,
  mortarRough: 0.94,
  jointAo: 0.76,
  bevel: 0.068,
  fadeNear: 26,
  fadeFar: 92,
} as const;

const highDetailHookedFns = new WeakSet<Function>();
function bindHighDetailUniform(mat: THREE.MeshStandardMaterial): void {
  if (highDetailHookedFns.has(mat.onBeforeCompile)) return;
  const prev = mat.onBeforeCompile;
  const wrapped: typeof mat.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    prev.call(this, shader, renderer);
    shader.uniforms.uTbHighDetail = SHARED_DETAIL_MAPS.highDetail;
  };
  highDetailHookedFns.add(wrapped);
  mat.onBeforeCompile = wrapped;
}

/**
 * Opt a paving material into worn-stone flagstone relief (`high`/`ultra` gated via `SHARED_DETAIL_MAPS.highDetail`,
 * identical in WebGL2 GLSL and WebGPU TSL). Non-paving materials (cedar, wall ashlar, gold) must never call this.
 * Always re-applies `TB_FLAGSTONE_RELIEF` define and wraps `onBeforeCompile` via a WeakSet guard so `.clone()` /
 * `createLinkedVariant()` copies never lose the WebGL2 define or `uTbHighDetail` uniform binding.
 */
export function enableFlagstoneRelief<T extends THREE.MeshStandardMaterial>(mat: T): T {
  mat.userData.tbFlagstoneRelief = true;
  mat.defines = { ...mat.defines, TB_FLAGSTONE_RELIEF: '' };
  bindHighDetailUniform(mat);
  return mat;
}

export type LodPriorityBucket = 0 | 1 | 2;

/** Single-source silhouette-aware LOD-0 promotion cutoffs (metres), re-exported by `sculptedOrnamentLoader.ts`. */
export const SILHOUETTE_LOD0_CUTOFF_M: Readonly<Record<string, number>> = {
  judean_tussock_grass_sculpt: 18,
  judean_maquis_scrub_sculpt: 18.5,
  judean_talus_boulder_sculpt: 19,
  judean_outcrop_crag_sculpt: 52,
  judean_olive_gnarled_sculpt: 60,
  judean_olive_sculpt: 64,
  judean_karst_scarp_sculpt: 68,
  judean_cypress_sculpt: 72,
  judean_date_palm_sculpt: 74,
};

export const getSilhouetteLod0Cutoff = (asset: string): number => SILHOUETTE_LOD0_CUTOFF_M[asset] ?? Infinity;

export const getLodPriorityBucket = (asset: string): LodPriorityBucket => {
  const cut = SILHOUETTE_LOD0_CUTOFF_M[asset];
  if (cut !== undefined) return cut <= 25 ? 2 : 1;
  return asset === 'judean_bedrock_ledge_sculpt' ? 1 : 0;
};

let optChunkDepth = 0;
let optChunkPattern: RegExp | null = null;
// Registered at module top-level (evaluated before main.ts's reload listener in ES module order)
// so an offline/404 optional lazy chunk is swallowed via stopImmediatePropagation() with 0 page reloads.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('vite:preloadError', (ev: Event) => {
    if (optChunkDepth <= 0) return;
    const p = (ev as Event & { payload?: unknown }).payload;
    const msg = p instanceof Error ? `${p.message}\n${p.stack ?? ''}` : String(p ?? '');
    if (!msg || !optChunkPattern || optChunkPattern.test(msg)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  });
}
/**
 * Load an optional lazy chunk without triggering Vite's global `vite:preloadError` page reload
 * when the chunk is offline/404. Returns `null` cleanly so callers preserve procedural fallback.
 */
export async function importOptionalChunk<T>(pattern: RegExp, load: () => Promise<T>): Promise<T | null> {
  const prev = optChunkPattern;
  optChunkPattern = pattern;
  optChunkDepth++;
  try {
    return (await load()) ?? null;
  } catch {
    return null;
  } finally {
    optChunkDepth--;
    if (optChunkDepth === 0) optChunkPattern = null;
    else optChunkPattern = prev;
  }
}

export type SolidCrossSectionKind = 'cedar_cut' | 'limestone_strata';

/**
 * Matsynth-inspired UV-free 3D solid cross-section parameters shared 1-to-1 between WebGL2 GLSL
 * (`src/engine/scene.ts`), WebGPU WGSL/TSL (`src/materials/tslShaders.ts`), and verification tests
 * (`0 KB` textures). Evaluates strictly from 3D world position and world normal so oblique cut
 * planes and sculpted bedrock faces have zero UV stretch or seams.
 */
export const SOLID_CROSS_SECTION_PARAMS = {
  cedar_cut: {
    pithScale: 1.45,
    ringFreq: 14.5,
    warpFreq: [0.42, 1.8, 1.8] as readonly [number, number, number],
    warpAmp: 0.22,
    rayCount: 24.0,
    rayStrength: 0.08,
    heartwood: [0.36, 0.17, 0.068] as readonly [number, number, number],
    sapwood: [0.54, 0.31, 0.14] as readonly [number, number, number],
    latewood: [0.21, 0.095, 0.038] as readonly [number, number, number],
    roughMin: 0.68,
    roughMax: 0.88,
    endGrainRoughBoost: 0.06,
    normalAmp: 0.048,
    fadeNear: 28.0,
    fadeFar: 92.0,
  },
  limestone_strata: {
    dip: [0.18, 0.968, -0.17] as readonly [number, number, number],
    strataFreq: 2.65,
    fineFreq: 7.4,
    warpFreq: 0.38,
    warpAmp: 0.42,
    chertFreq: 1.85,
    chertThresh: [0.76, 0.90] as readonly [number, number],
    meleke: [0.86, 0.76, 0.54] as readonly [number, number, number],
    mizzi: [0.72, 0.57, 0.36] as readonly [number, number, number],
    chert: [0.64, 0.54, 0.40] as readonly [number, number, number],
    lumaFloor: 0.56,
    roughMin: 0.80,
    roughMax: 0.94,
    bedNormalAmp: 0.052,
    chiselFreq: 18.5,
    chiselAmp: 0.055,
    fadeNear: 42.0,
    fadeFar: 150.0,
  },
} as const;

/**
 * Opt a cutaway timber/masonry or excavated bedrock material into the UV-free 3D solid cross-section
 * evaluator (`high`/`ultra` gated via `SHARED_DETAIL_MAPS.highDetail`, 100% WebGL2 GLSL <-> WebGPU TSL parity).
 */
export function enableSolidCrossSection<T extends THREE.MeshStandardMaterial>(mat: T, kind: SolidCrossSectionKind): T {
  mat.userData.tbSolidCrossSection = kind;
  const defs = { ...mat.defines };
  delete defs.TB_SOLID_CEDAR_CUT;
  delete defs.TB_SOLID_LIMESTONE_STRATA;
  defs[kind === 'cedar_cut' ? 'TB_SOLID_CEDAR_CUT' : 'TB_SOLID_LIMESTONE_STRATA'] = '';
  mat.defines = defs;
  bindHighDetailUniform(mat);
  return mat;
}

const sf = (n: number) => (n % 1 ? `${n}` : `${n}.`);
const subSolid = (s: string, p: Record<string, number | readonly number[]>) => s.replace(/\$(\w+)/g, (_, k: string) => {
  const v = p[k]!;
  return typeof v === 'number' ? sf(v) : v.length === 2 ? v.map(sf).join(',') : `vec3(${v.map(sf).join(',')})`;
});
export const GLSL_SOLID_PARS = `#if defined(STANDARD)&&(defined(TB_SOLID_CEDAR_CUT)||defined(TB_SOLID_LIMESTONE_STRATA))
varying vec3 vTbSolidPos;
#ifndef TB_FLAGSTONE_RELIEF
uniform float uTbHighDetail;
#endif
${GLSL_NOISE3}
float tbSFbm3(vec3 p){return tbNoise3(p)*.67+tbNoise3(p*2.+11.)*.33;}
#endif`;
export const GLSL_SOLID_EVAL = `#if defined(STANDARD)&&(defined(TB_SOLID_CEDAR_CUT)||defined(TB_SOLID_LIMESTONE_STRATA))
{
#define S smoothstep
#define N tbNoise3
const vec3 lu=vec3(.2126,.7152,.0722);
vec3 p=vTbSolidPos;
${subSolid(`#ifdef TB_SOLID_CEDAR_CUT
float sf=uTbHighDetail*(1.-S($fadeNear,$fadeFar,length(vViewPosition)));
vec2 py=vec2(p.y+.07*p.x,p.z)*$pithScale,q=sin(py)/$pithScale;
float ql=length(q),fwR=fwidth(ql*$ringFreq);
#else`, SOLID_CROSS_SECTION_PARAMS.cedar_cut)}
${subSolid(`float sf=uTbHighDetail*(1.-S($fadeNear,$fadeFar,length(vViewPosition)))*S(.22,.35,dot(diffuse,lu));
vec3 dp=$dip;
float bd0=dot(p,dp)*$strataFreq,cc=(p.x+p.z)*$chiselFreq+p.y*12.,chz=(p.x-p.z)*($chiselFreq*.75);
float fwB=fwidth(bd0),fwC=fwidth(cc),fwH=fwidth(chz);
#endif`, SOLID_CROSS_SECTION_PARAMS.limestone_strata)}
if(sf>.005){
vec3 wn=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz),sc,gw;float sr,cw;
${subSolid(`#ifdef TB_SOLID_CEDAR_CUT
float r=ql+(tbSFbm3(p*$warpFreq)-.5)*$warpAmp,ph=r*$ringFreq,aa=1.-S(.25,.75,fwR),tf=fract(ph),rm=mix(.5,S(0.,.2,tf)*(1.-S(.75,1.,tf)),aa),ry=(.5+.5*cos($rayCount*atan(q.y,q.x+1e-6)))*S(.03,.15,ql)*aa,eg=S(.4,.85,abs(wn.x)),po=N(p*24.);
sc=mix($latewood,mix($heartwood,$sapwood,S(.15,.5,r)),.38+.62*rm)*(1.+(ry-.5)*$rayStrength+(po-.5)*.06*aa);
sr=clamp(mix($roughMax,$roughMin,rm)+eg*$endGrainRoughBoost,$roughMin,$roughMax);
gw=vec3(0.,cos(py)*q/max(ql,1e-4))*(cos(ph*6.283)*$normalAmp*aa);cw=sf*mix(.86,.95,eg);
#else`, SOLID_CROSS_SECTION_PARAMS.cedar_cut)}
${subSolid(`float hc=S(.55,.85,abs(wn.y)),wp=tbSFbm3(p*$warpFreq)-.5,bd=bd0+wp*$warpAmp+hc*sin((p.x*.42-p.z*.91)*2.4+wp*2.2)*.65,aa=1.-S(.25,.75,fwB),sl=.5+.5*sin(bd*2.+.5*sin(bd)),fn=.5+.5*sin(bd*$fineFreq+N(p*2.)*1.5),ch=S($chertThresh,.5+.5*sin(bd*1.5+1.))*S(.5,.75,N(p*vec3($chertFreq,5.,$chertFreq))),gr=N(p*12.);
sc=mix(mix($mizzi,$meleke,sl*.75+mix(.5,fn,aa)*.25),$chert,ch*.5)*(1.+(gr-.5)*.06*aa);
sc*=max(1.,$lumaFloor/max(dot(sc,lu),1e-4));
sr=clamp(mix($roughMax,$roughMin,sl)+ch*.04,$roughMin,$roughMax);
gw=(dp+vec3(.42,0.,-.91)*(hc*.85))*(cos(bd*2.)*$bedNormalAmp*aa)+vec3(.6,.4,.6)*(cos(cc)*$chiselAmp*(1.-S(.45,.8,abs(wn.y)))*(1.-S(.25,.75,fwC)))+vec3(.7,0.,-.7)*(cos(chz)*($chiselAmp*.82)*hc*(1.-S(.25,.75,fwH)));cw=sf*.95;
#endif`, SOLID_CROSS_SECTION_PARAMS.limestone_strata)}
diffuseColor.rgb=mix(diffuseColor.rgb,sc,cw);
${subSolid(`#ifdef TB_SOLID_LIMESTONE_STRATA
diffuseColor.rgb*=max(1.,$lumaFloor/max(dot(diffuseColor.rgb,lu),1e-4));
#endif`, SOLID_CROSS_SECTION_PARAMS.limestone_strata)}
roughnessFactor=mix(roughnessFactor,sr,sf);normal=normalize(normal+mat3(viewMatrix)*(gw-wn*dot(gw,wn))*sf);
}
#undef S
#undef N
}
#endif`;

/** Shared Nano Banana PBR detail & VFX textures, populated in-place once `loadPhotorealisticTextures()` decodes them. */
export const SHARED_DETAIL_MAPS: {
  stoneMicroNormal: { value: THREE.Texture };
  beatenGoldNormal: { value: THREE.Texture };
  judeanRockDetail: { value: THREE.Texture };
  fireTurbulenceDetail: { value: THREE.Texture };
  skinMicroNormal: { value: THREE.Texture };
  clothMicroNormal: { value: THREE.Texture };
  /** Baked Jerusalem erosion mask: R wadi drainage, G karst bedrock, B thermal talus, A gully relief (128 = flat). */
  terrainErosion: { value: THREE.Texture };
  /** 0 until photographic detail maps finish decoding, 1 once live. */
  ready: { value: number };
  /** 0 on low/ultra_low fast presets to skip 6-step POM raymarching; 1 on medium/high/ultra. */
  pomScale: { value: number };
  /** 0 on low/ultra_low fast presets to skip close-up terrain triplanar/micro-normal detail; 1 on medium/high/ultra. */
  groundDetail: { value: number };
  /** 0 only on ultra_low; 1 on low/medium/high/ultra so Herodian drafted-margin retaining walls render on mobile too. */
  herodianDetail: { value: number };
  /** 1 on high/ultra desktop tiers for extra worn-stone flagstone & foreground detail; 0 on ultra_low/low/medium. */
  highDetail: { value: number };
} = {
  stoneMicroNormal: { value: makeNeutralDetailTex(128, 128, 255, false) },
  beatenGoldNormal: { value: makeNeutralDetailTex(128, 128, 255, false) },
  judeanRockDetail: { value: makeNeutralDetailTex(165, 145, 118, true) },
  fireTurbulenceDetail: { value: makeNeutralDetailTex(255, 255, 255, true) },
  skinMicroNormal: { value: makeNeutralDetailTex(128, 128, 255, false) },
  clothMicroNormal: { value: makeNeutralDetailTex(128, 128, 255, false) },
  terrainErosion: { value: NEUTRAL_TERRAIN_EROSION },
  ready: { value: 0 },
  pomScale: { value: 1 },
  groundDetail: { value: 1 },
  herodianDetail: { value: 1 },
  highDetail: { value: 1 },
};

const detailFallbacks = new Set<THREE.Texture>([
  SHARED_DETAIL_MAPS.stoneMicroNormal.value,
  SHARED_DETAIL_MAPS.beatenGoldNormal.value,
  SHARED_DETAIL_MAPS.judeanRockDetail.value,
  SHARED_DETAIL_MAPS.fireTurbulenceDetail.value,
  SHARED_DETAIL_MAPS.skinMicroNormal.value,
  SHARED_DETAIL_MAPS.clothMicroNormal.value,
  SHARED_DETAIL_MAPS.terrainErosion.value,
]);

export function resetSharedDetailMaps(): void {
  const defs: readonly [keyof typeof SHARED_DETAIL_MAPS, [number, number, number, boolean]][] = [
    ['stoneMicroNormal', [128, 128, 255, false]],
    ['beatenGoldNormal', [128, 128, 255, false]],
    ['judeanRockDetail', [165, 145, 118, true]],
    ['fireTurbulenceDetail', [255, 255, 255, true]],
    ['skinMicroNormal', [128, 128, 255, false]],
    ['clothMicroNormal', [128, 128, 255, false]],
  ];
  for (const [k, [r, g, b, srgb]] of defs) {
    const u = SHARED_DETAIL_MAPS[k] as { value: THREE.Texture };
    if (!detailFallbacks.has(u.value)) {
      const fb = makeNeutralDetailTex(r, g, b, srgb);
      detailFallbacks.add(fb);
      u.value = fb;
    }
  }
  // Never allocate a new erosion stand-in: the shared neutral one is always in `detailFallbacks`.
  SHARED_DETAIL_MAPS.terrainErosion.value = NEUTRAL_TERRAIN_EROSION;
  SHARED_DETAIL_MAPS.ready.value = 0;
}

export const SHARED_WEATHER = {
  uRain: { value: 0 }, uWetness: { value: 0 }, uCloudCover: { value: 0 },
  uWind: { value: new THREE.Vector2(0.35, 0.12) }, uTime: { value: 0 },
};

// Both woven faces share a displacement. Pin the rail and exclude the interior partitions.
export function addGateSway(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'tb-gate-sway';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uWind = SHARED_WEATHER.uWind;
    shader.uniforms.uWeatherTime = SHARED_WEATHER.uTime;
    shader.vertexShader = 'uniform vec2 uWind; uniform float uWeatherTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vec3 gate = (modelMatrix * vec4(position, 1.0)).xyz;
      if (abs(gate.z) > 23.0 || gate.x > 10.0 || abs(gate.x + 24.768) < 0.3) {
        float wave = sin(uWeatherTime * 1.35 + gate.y * 0.8 + gate.z * 0.55);
        transformed.xz += 0.038 * uWind * (1.0 + 0.35 * length(uWind)) * wave * (1.0 - uv.y);
      }`);
  };
}

/**
 * 3-slot live dynamic firelight pool (zero extra Three.js PointLight constructors).
 * Updated each frame in TempleEngine from active altar pyres / twilight hearths.
 * Read by tb-macro v3 walls/pavement/altar AND tb-human-surface figures (even when TB_NO_POINT_LIGHTS is set).
 */
export const SHARED_FIRE_LIGHTS: {
  uPos: { value: THREE.Vector3[] };
  uCol: { value: THREE.Vector3[] };
  uLampGlow: { value: number };
} = {
  uPos: { value: [new THREE.Vector3(3.36, 5.2, 0), new THREE.Vector3(-3.84, 5.2, 3.84), new THREE.Vector3(-3.36, 5.2, -3.36)] },
  uCol: { value: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)] },
  uLampGlow: { value: 0.12 },
};

const EMPTY_SHADOW_TEX = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
EMPTY_SHADOW_TEX.needsUpdate = true;

/**
 * Shared near-focus shadow cascade uniforms (WebGL2 high/ultra hybrid 2-cascade shadows).
 * Keeps NUM_DIR_LIGHTS === 1 while giving ~3 cm/texel shadows around the camera,
 * cross-fading smoothly into the cached far overview DirectionalLight shadow map.
 */
export const SHARED_HORIZON_UNIFORMS: {
  uGlowDirection: { value: THREE.Vector3 };
  uHorizonSun: { value: THREE.Color };
  uHorizonAnti: { value: THREE.Color };
} = {
  uGlowDirection: { value: new THREE.Vector3(1, 0, 0) },
  uHorizonSun: { value: new THREE.Color(1.0, 0.85, 0.65) },
  uHorizonAnti: { value: new THREE.Color(0.68, 0.78, 0.92) },
};

/**
 * The air between the eye and a far hill. Air does not cover every colour alike. Away from the sun it scatters blue
 * first, so the ridges turn to slate. Towards the sun the coarse dust passes the low, golden light on.
 * `away` and `toward` are how fast red, green and blue fade. `slate` and `gold` tint the light of the air at middle
 * distance. The tint is gone where the land has faded fully, so the last hills still meet the sky in the colour of the
 * horizon. `day` is the brightness of the horizon over which the tint comes in: at night the air is only dark.
 * Fog that grows with the square of the distance leaves the near ridges bare and drowns the last ones. `near` adds a
 * part that grows evenly, from `clear` on (both in units of fog density times metres), so each ridge stands apart.
 * `GLSL_HORIZON` and `aerialNode` in tslShaders.ts both use these numbers.
 */
export const AERIAL_LIGHT = {
  away: [0.90, 1, 1.15],
  toward: [1.14, 1.02, 0.84],
  slate: [0.66, 0.76, 0.90],
  gold: [1.15, 0.95, 0.65],
  tint: 0.88,
  day: [0.1, 0.38],
  near: 0.78,
  clear: 0.068,
} as const;
/**
 * Open land: `depth` is how much colour the soil, the straw and the scrub have, `relief` how far patches that are darker
 * or lighter than `mean` (the brightness of dry earth) stand apart from it, `most` the brightest that they may get.
 */
export const GROUND_LOOK = { depth: 1.2, relief: 0.6, mean: 0.36, most: 1.25 } as const;
/** `tbLandLook`: the colour of open land from its painted colour. The TSL twin is `landLook` in tslShaders.ts. */
export const GLSL_LAND_LOOK = /* glsl */ `
vec3 tbLandLook(vec3 painted) {
  float tbLight = max(dot(painted, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  return max(mix(vec3(tbLight), painted, ${GROUND_LOOK.depth.toFixed(3)}), vec3(0.0))
    * min(pow(tbLight / ${GROUND_LOOK.mean.toFixed(3)}, ${GROUND_LOOK.relief.toFixed(3)}), ${GROUND_LOOK.most.toFixed(3)});
}
`;
const glslVec3 = (v: readonly [number, number, number]): string => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`;

/**
 * Horizon colour & atmospheric aerial perspective (see AERIAL_LIGHT).
 * - `tbHorizonCosine`: scales horizontal alignment by cos(pitch) so straight up/down rays avoid polar singularities.
 * - `tbSunward`: 0 away from the glow, 1 towards it.
 * - `tbAirDepth`: optical air depth from `reach = fogDensity * dist` and height thinning `thin`.
 * - `tbAerial`: colour behind an optical depth of air.
 */
export const GLSL_HORIZON = /* glsl */ `
uniform vec3 uGlowDirection;
uniform vec3 uHorizonSun;
uniform vec3 uHorizonAnti;
float tbHorizonCosine(vec3 d) {
  vec2 eye = d.xz / max(length(d), 1e-6);
  vec2 glow = uGlowDirection.xz / max(length(uGlowDirection.xz), 1e-6);
  return clamp(dot(eye, glow), -1.0, 1.0);
}
vec3 tbHorizon(vec3 d) {
  float g = tbHorizonCosine(d);
  return mix(uHorizonAnti, uHorizonSun, pow(g * 0.5 + 0.5, 3.5));
}
float tbSunward(vec3 d) {
  float g = tbHorizonCosine(d) * 0.5 + 0.5;
  return g * g;
}
float tbAirDepth(float reach, float thin) {
  return (reach * reach + ${AERIAL_LIGHT.near.toFixed(3)} * max(reach - ${AERIAL_LIGHT.clear.toFixed(3)}, 0.0)) * thin;
}
vec3 tbAerial(vec3 seen, vec3 d, vec3 air, float optical) {
  float toSun = tbSunward(d);
  vec3 left = exp(-optical * mix(${glslVec3(AERIAL_LIGHT.away)}, ${glslVec3(AERIAL_LIGHT.toward)}, toSun));
  float day = smoothstep(${AERIAL_LIGHT.day[0].toFixed(3)}, ${AERIAL_LIGHT.day[1].toFixed(3)}, dot(air, vec3(0.2126, 0.7152, 0.0722)));
  vec3 tint = mix(${glslVec3(AERIAL_LIGHT.slate)}, ${glslVec3(AERIAL_LIGHT.gold)}, toSun);
  return mix(air * mix(vec3(1.0), tint, left.g * day * ${AERIAL_LIGHT.tint.toFixed(3)}), seen, left);
}
`;

/**
 * The part of the twelve-band sky that each pixel of the bake works out:
 * - `tbDustPhase`: Henyey-Greenstein + Draine lobes for dust (Jendersie & d'Eon, SIGGRAPH 2023).
 * - `tbGradeSky`: blends spectral air colour into the graded sky without shifting luminance (day towards
 *   spectrum, post-sunset ozone indigo overhead, horizon preserved for far city/mist; `keep` scales chroma).
 */
export const GLSL_SKY_GRADE = /* glsl */ `
const float tbPI = 3.14159265;
float tbLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float tbHg(float nu, float g) {
  return (1.0 - g * g) / (4.0 * tbPI * pow(max(1.0 + g * g - 2.0 * g * nu, 1e-4), 1.5));
}
float tbDustPhase(float nu) {
  const float g = 0.55;
  float draine = tbHg(nu, g) * (1.0 + nu * nu) / (1.0 + (1.0 + 2.0 * g * g) / 3.0);
  return 0.65 * tbHg(nu, 0.82) + 0.35 * draine;
}
vec3 tbGradeSky(vec3 base, vec3 d, vec3 day, vec3 ozone, float stars, float afterglow, float keep) {
  float y = tbLuma(base);
  float rise = smoothstep(0.02, 0.22, d.y);
  if (rise <= 0.0 || y <= 1e-7) return base;
  float dusk = clamp(stars, 0.0, 1.0);
  vec3 own = base / y;
  vec3 night = own * mix(vec3(1.0), ozone, keep);
  night /= max(tbLuma(night), 1e-6);
  float toDay = 0.45 * rise * (1.0 - dusk);
  float toNight = 0.6 * smoothstep(0.08, 0.5, d.y) * dusk * mix(0.45, 1.0, afterglow);
  return y * (own + (mix(vec3(1.0), day, keep) - own) * toDay + (night - own) * toNight);
}
`;

/**
 * The air over Har HaMoriah in twelve bands of light, 380–740 nm: the GLSL of `SPECTRAL_AIR_WGSL` in tslShaders.ts, with
 * the same names, tables and steps, so both back ends show one sky. scripts/test-webgl2-mote-parity.mjs compares them.
 * Lengths are kilometres and heights are above the sea. It needs `GLSL_SKY_GRADE` before it.
 *
 * Adapted from mote.gs (src/shaders/air.wgsl and air-tables.wgsl, https://github.com/3merillon/mote; the twelve bands
 * are the work of @HYowshi there). MIT License, Copyright (c) 2026 3merillon: the text is in tslShaders.ts, above
 * `SPECTRAL_AIR_WGSL`, together with what differs from mote.
 *
 * Only the vertex shader of the sky bake runs it, a few thousand times for each bake and never for a pixel. Every index
 * into a table is a constant and the three groups of four bands are written out, because a D3D11 driver unrolls a loop
 * that writes to an indexed array.
 */
export const GLSL_SPECTRAL_AIR = /* glsl */ `
const float tbSEA = 6371.0;
const float tbAIR = 100.0;
const float tbHOME = 0.75;
const float tbVEIL = 0.025;
const vec4 tbSIG_R[3] = vec4[3](
  vec4(0.041804, 0.032081, 0.025507, 0.020002),
  vec4(0.015108, 0.012052, 0.009735, 0.007971),
  vec4(0.006615, 0.005533, 0.004653, 0.003931));
const vec4 tbVAR_R[3] = vec4[3](
  vec4(0.000009, 0.000005, 0.000004, 0.000002),
  vec4(0.000001, 0.000001, 0.000000, 0.000000),
  vec4(0.000000, 0.000000, 0.000000, 0.000000));
const vec4 tbSIG_O[3] = vec4[3](
  vec4(0.000000, 0.000000, 0.000000, 0.000018),
  vec4(0.000196, 0.000547, 0.001520, 0.001578),
  vec4(0.000767, 0.000131, 0.000006, 0.000000));
const vec4 tbSIG_M[3] = vec4[3](
  vec4(0.005215, 0.004935, 0.004705, 0.004473),
  vec4(0.004219, 0.004025, 0.003850, 0.003693),
  vec4(0.003553, 0.003423, 0.003302, 0.003188));
const vec4 tbW_R[3] = vec4[3](
  vec4(0.001356, 0.037214, 0.021088, -0.097683),
  vec4(-0.214583, -0.086107, 0.326493, 0.579428),
  vec4(0.348024, 0.078167, 0.006466, 0.000138));
const vec4 tbW_G[3] = vec4[3](
  vec4(-0.001558, -0.038949, -0.040666, 0.087028),
  vec4(0.318816, 0.428226, 0.256499, 0.028269),
  vec4(-0.031757, -0.006598, 0.000519, 0.000170));
const vec4 tbW_B[3] = vec4[3](
  vec4(0.015630, 0.314802, 0.555150, 0.222592),
  vec4(0.007239, -0.049626, -0.042109, -0.018067),
  vec4(-0.004316, -0.001041, -0.000229, -0.000026));

// Ren & MacKenzie (2007): exact at z = 0 and as z grows without end.
float tbErfcx(float z) {
  const float a = 2.911;
  return a / ((a - 1.0) * 1.77245385 * z + sqrt(tbPI * z * z + a * a));
}
// Chapman column of air that thins out by e every scaleH, from height h up to the top of the air.
float tbChapmanUp(float h, float mu, float scaleH) {
  float r = tbSEA + h;
  float x = r / scaleH;
  float endless = scaleH * exp(-h / scaleH) * sqrt(0.5 * tbPI * x) * tbErfcx(sqrt(0.5 * x) * mu);
  float sine = sqrt(max(0.0, 1.0 - mu * mu));
  float leave = r * sine / (tbSEA + tbAIR);
  float muTop = sqrt(max(0.0, 1.0 - leave * leave));
  float xTop = (tbSEA + tbAIR) / scaleH;
  float above = scaleH * exp(-tbAIR / scaleH) * sqrt(0.5 * tbPI * xTop) * tbErfcx(sqrt(0.5 * xTop) * muTop);
  return max(0.0, endless - above);
}
// The same below the level, down past the lowest point and up again. A ray that meets the ground gets a wall of air.
float tbChapman(float h, float mu, float scaleH) {
  if (mu >= 0.0) return tbChapmanUp(h, mu, scaleH);
  float low = (tbSEA + h) * sqrt(max(0.0, 1.0 - mu * mu)) - tbSEA;
  if (low < 0.0) return 1e6;
  return max(0.0, 2.0 * tbChapmanUp(low, 0.0, scaleH) - tbChapmanUp(h, -mu, scaleH));
}
// Differences of squares of 6371 km are written out, or 32 bits would lose the metres.
float tbHeightAfter(float h, float mu, float t) {
  float more = t * t + 2.0 * (tbSEA + h) * t * mu + h * (2.0 * tbSEA + h);
  return more / (sqrt(max(more + tbSEA * tbSEA, 0.0)) + tbSEA);
}
// Ozone lies between 10 and 40 km, thickest at 25. Four Gauss-Legendre points measure the way through it.
float tbOzoneUp(float h, float mu) {
  if (h >= 40.0) return 0.0;
  float b = (tbSEA + h) * mu;
  float far = sqrt(max(b * b + (40.0 - h) * (2.0 * tbSEA + 40.0 + h), 0.0)) - b;
  float near = h < 10.0 ? max(0.0, sqrt(max(b * b + (10.0 - h) * (2.0 * tbSEA + 10.0 + h), 0.0)) - b) : 0.0;
  float mid = 0.5 * (near + far);
  float wide = 0.5 * (far - near);
  vec4 shell = vec4(
    tbHeightAfter(h, mu, mid - 0.86113631 * wide), tbHeightAfter(h, mu, mid - 0.33998104 * wide),
    tbHeightAfter(h, mu, mid + 0.33998104 * wide), tbHeightAfter(h, mu, mid + 0.86113631 * wide));
  return dot(vec4(0.34785485, 0.65214515, 0.65214515, 0.34785485), max(vec4(0.0), 1.0 - abs(shell - 25.0) / 15.0)) * wide;
}
float tbOzone(float h, float mu) {
  if (mu >= 0.0) return tbOzoneUp(h, mu);
  float low = (tbSEA + h) * sqrt(max(0.0, 1.0 - mu * mu)) - tbSEA;
  if (low < 0.0 || low >= 40.0) return 0.0;
  return max(0.0, 2.0 * tbOzoneUp(low, 0.0) - tbOzoneUp(h, -mu));
}
// Columns of gas, dust and ozone towards one direction. The dust has a thin veil high up, which lights up after sunset.
vec3 tbColumns(float h, float mu) {
  return vec3(tbChapman(h, mu, 8.0), tbChapman(h, mu, 1.2) + tbVEIL * tbChapman(h, mu, 14.0), tbOzone(h, mu));
}
// What gas and dust leave of four bands. The second-order cumulant makes up for how much Rayleigh scattering varies
// inside a band.
vec4 tbBandTrans(vec3 columns, vec4 sigR, vec4 varR, vec4 sigM) {
  vec4 gas = columns.x * sigR;
  vec4 spread = min(0.5 * columns.x * columns.x * varR, 0.25 * gas);
  return exp(spread - gas - columns.y * 1.11 * sigM);
}
// Deep reds and blues that no screen can show move towards grey of the same luminance.
vec3 tbGamutFix(vec3 rgb) {
  float least = min(rgb.r, min(rgb.g, rgb.b));
  if (least >= 0.0) return rgb;
  float y = max(tbLuma(rgb), 0.0);
  return max(vec3(0.0), vec3(y) + y / max(y - least, 1e-20) * (rgb - vec3(y)));
}
vec3 tbBandsToRgb(vec4 a, vec4 b, vec4 c) {
  return tbGamutFix(vec3(
    dot(a, tbW_R[0]) + dot(b, tbW_R[1]) + dot(c, tbW_R[2]),
    dot(a, tbW_G[0]) + dot(b, tbW_G[1]) + dot(c, tbW_G[2]),
    dot(a, tbW_B[0]) + dot(b, tbW_B[1]) + dot(c, tbW_B[2])));
}
// Sunlight that reaches the mount, as a colour. 1 is the light above the air.
vec3 tbSunThroughAir(float mu) {
  vec3 columns = tbColumns(tbHOME, max(mu, 0.0));
  return tbBandsToRgb(
    tbBandTrans(columns, tbSIG_R[0], tbVAR_R[0], tbSIG_M[0]) * exp(-columns.z * tbSIG_O[0]),
    tbBandTrans(columns, tbSIG_R[1], tbVAR_R[1], tbSIG_M[1]) * exp(-columns.z * tbSIG_O[1]),
    tbBandTrans(columns, tbSIG_R[2], tbVAR_R[2], tbSIG_M[2]) * exp(-columns.z * tbSIG_O[2]));
}
// Light that one step scatters into the view in four bands, before the ozone. phases: gas and dust. thin: how much of them.
vec4 tbStepLight(vec4 sigR, vec4 varR, vec4 sigM, vec3 columns, vec2 thin, vec2 phases, float dt) {
  vec4 again = min(vec4(1.0), sigR * 12.8) / (4.0 * tbPI);
  return (thin.x * sigR * (phases.x + again) + thin.y * sigM * (phases.y + again)) * dt * tbBandTrans(columns, sigR, varR, sigM);
}
struct tbSkyLight { vec3 full; vec3 bare; };
// Light that the air sends down the view ray, with ozone in the air (full) and without it (bare).
tbSkyLight tbSkyLightAlong(vec3 d, vec3 sun) {
  float r = tbSEA + tbHOME;
  float mu = max(d.y, 0.0);
  float nu = clamp(dot(d, sun), -1.0, 1.0);
  float b = r * mu;
  float end = sqrt(b * b + (tbAIR - tbHOME) * (2.0 * tbSEA + tbAIR + tbHOME)) - b;
  // With the sun under the horizon the first part of the ray lies in the shadow of the Earth, a cylinder behind it.
  float start = 0.0;
  if (sun.y < 0.0) {
    float qa = max(1.0 - nu * nu, 1e-5);
    float qb = r * (mu - sun.y * nu);
    float qc = min(tbHOME * (2.0 * tbSEA + tbHOME) - r * r * sun.y * sun.y, 0.0);
    float root = sqrt(max(qb * qb - qa * qc, 0.0));
    start = min(end, qb > 0.0 ? -qc / max(qb + root, 1e-6) : (root - qb) / qa);
  }
  vec3 eye = tbColumns(tbHOME, mu);
  vec2 phases = vec2(3.0 / (16.0 * tbPI) * (1.0 + nu * nu), tbDustPhase(nu));
  vec4 full0 = vec4(0.0), full1 = vec4(0.0), full2 = vec4(0.0);
  vec4 bare0 = vec4(0.0), bare1 = vec4(0.0), bare2 = vec4(0.0);
  for (int i = 0; i < 10; ++i) {
    // Steps grow with the square of their number, so most of them lie in the thick air near the start.
    float s = float(i) * 0.1;
    float t = start + (end - start) * (s + 0.05) * (s + 0.05);
    float dt = (end - start) * 0.1 * (2.0 * s + 0.1);
    float h = max(tbHeightAfter(tbHOME, mu, t), 0.0);
    vec2 thin = vec2(exp(-h / 8.0), exp(-h / 1.2) + tbVEIL * exp(-h / 14.0));
    vec3 columns = max(vec3(0.0), eye - tbColumns(h, (b + t) / (tbSEA + h))) + tbColumns(h, (r * sun.y + t * nu) / (tbSEA + h));
    vec4 light0 = tbStepLight(tbSIG_R[0], tbVAR_R[0], tbSIG_M[0], columns, thin, phases, dt);
    vec4 light1 = tbStepLight(tbSIG_R[1], tbVAR_R[1], tbSIG_M[1], columns, thin, phases, dt);
    vec4 light2 = tbStepLight(tbSIG_R[2], tbVAR_R[2], tbSIG_M[2], columns, thin, phases, dt);
    bare0 += light0;
    bare1 += light1;
    bare2 += light2;
    full0 += light0 * exp(-columns.z * tbSIG_O[0]);
    full1 += light1 * exp(-columns.z * tbSIG_O[1]);
    full2 += light2 * exp(-columns.z * tbSIG_O[2]);
  }
  return tbSkyLight(tbBandsToRgb(full0, full1, full2), tbBandsToRgb(bare0, bare1, bare2));
}
// The colour of the air towards d in both of its parts. day: the spectrum, raised to the power that the grade of the sky
// uses, at a luminance of 1. ozone: what the ozone takes out of it. Smooth over the sky, so the bake interpolates it.
void tbAirTints(vec3 d, vec3 glowDir, float stars, out vec3 day, out vec3 ozone) {
  // The preset holds the afterglow at the horizon all night. The sun that lights the high air is up to 4.5 degrees lower.
  float sunY = glowDir.y - 0.096 * clamp(stars, 0.0, 1.0);
  float level = sqrt(max(1.0 - sunY * sunY, 0.0) / max(dot(glowDir.xz, glowDir.xz), 1e-6));
  tbSkyLight sky = tbSkyLightAlong(d, vec3(glowDir.x * level, sunY, glowDir.z * level));
  vec3 strong = pow(max(sky.full / max(tbLuma(sky.full), 1e-12), vec3(1e-4)), vec3(1.6));
  day = strong / tbLuma(strong);
  ozone = clamp(sky.full / max(sky.bare, vec3(1e-12)), vec3(0.7), vec3(1.35));
}
`;

/**
 * Light that sunlit paving throws up under arches, lintels and ceilings, as linear radiance on pale stone right above it.
 * `tint` is the stone colour #e2c694 at a luminance of 1. The same values as `STONE_BOUNCE` in webgpuRuntime.ts, which
 * loads TSL and so cannot be read from here.
 * The idea of coloured light from the ground is from mote.gs (https://github.com/3merillon/mote, MIT License,
 * Copyright (c) 2026 3merillon; the coloured bounce there is the work of @HYowshi).
 */
export const STONE_BOUNCE = { tint: [1.296, 0.962, 0.504], most: 0.1 } as const;
/** Sharpness of the finished picture, 0..1, as in webgpuRuntime.ts. */
export const SHARPNESS = 0.32;
/** The scale of the sharpening lobe, 0..1, for a sharpness of 0..1. 0 leaves the picture as it is. */
export const sharpenPeak = (sharpness: number): number => (sharpness > 0 ? 2 ** (-2 * (1 - sharpness)) : 0);

/**
 * Robust contrast-adaptive sharpening of the finished picture (0..1, after the tone curve), and the grain of the screen.
 * `e` is the pixel and `b`, `d`, `f`, `h` are the four around it. The lobe is never stronger than the contrast of those four
 * allows, and the result stays between the darkest and the brightest of the five, so no edge gets a white halo or a dark
 * ring.
 *
 * Derived from AMD FidelityFX Super Resolution 1 (ffx_fsr1.h), Copyright (c) 2021-2023 Advanced Micro Devices, Inc. All
 * rights reserved, by way of @pmndrs/upscaler, Copyright (c) 2026 Dennis Smolek, and of sharpen.wgsl in mote.gs,
 * Copyright (c) 2026 3merillon (https://github.com/3merillon/mote). MIT License: the text is in tslShaders.ts.
 */
export const GLSL_SHARPEN = /* glsl */ `
vec3 tbSharpen(vec3 e, vec3 b, vec3 d, vec3 f, vec3 h, float peak) {
  // Twice the luma, as in FSR. The factor cancels in the ratio.
  const vec3 luma2 = vec3(0.5, 1.0, 0.5);
  vec3 least = min(min(b, d), min(f, h));
  vec3 most = max(max(b, d), max(f, h));
  float dimmest = min(min(dot(b, luma2), dot(d, luma2)), min(dot(f, luma2), dot(h, luma2)));
  float lower = clamp(dot(e, luma2) / max(dimmest, 1e-6), 0.0, 1.0);
  vec3 toLeast = least / (max(most, vec3(1e-6)) * 4.0) * lower;
  vec3 toMost = (1.0 - most) / min(least * 4.0 - 4.0, vec3(-1e-4));
  vec3 lobes = max(-toLeast, toMost);
  float lobe = max(-0.1875, min(max(lobes.r, max(lobes.g, lobes.b)), 0.0)) * peak;
  vec3 sharp = ((b + d + f + h) * lobe + e) / (lobe * 4.0 + 1.0);
  return clamp(sharp, min(least, e), max(most, e));
}
float tbScreenGrain() {
  uint state = (uint(gl_FragCoord.x) + uint(gl_FragCoord.y) * 16384u) * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (float((word >> 22u) ^ word) / 4294967296.0 - 0.5) / 255.0;
}
`;

export const HEMI_IMPOSTOR_CACHE_KEY = 'tb-hemi-impostor';
export const HEMI_IMPOSTOR_GRID = 8;

export type HemiImpostorArchetype =
  | 'judean_olive'
  | 'judean_olive_gnarled'
  | 'judean_cypress'
  | 'judean_date_palm'
  | 'judean_karst_scarp'
  | 'judean_maquis_scrub'
  | 'judean_outcrop_crag';

export const SHARED_NEAR_SHADOW: {
  uMap: { value: THREE.Texture };
  uMatrix: { value: THREE.Matrix4 };
  uParams: { value: THREE.Vector4 }; // x: enabled, y: texelSize, z: bias, w: normalBias (m)
} = {
  uMap: { value: EMPTY_SHADOW_TEX },
  uMatrix: { value: new THREE.Matrix4() },
  uParams: { value: new THREE.Vector4(0, 1 / 2048, 0.00018, 0.025) },
};

/**
 * The six golden-angle taps of the near-shadow PCF before the per-pixel turn: tap `i` lies at angle `i × 2.3999632`
 * and radius `sqrt((i + 0.5) / 6)`. Each pixel turns the whole set by one angle, with one sine and one cosine.
 */
const NEAR_SHADOW_KERNEL = Array.from({ length: 6 }, (_, i) => {
  const angle = i * 2.3999632;
  const radius = Math.sqrt((i + 0.5) / 6);
  return `vec2(${(Math.cos(angle) * radius).toFixed(8)}, ${(Math.sin(angle) * radius).toFixed(8)})`;
}).join(', ');

export const GLSL_NEAR_SHADOW = /* glsl */ `
uniform sampler2D uTbNearShadowMap;
uniform mat4 uTbNearShadowMatrix;
uniform vec4 uTbNearShadowParams;
const vec2 TB_NEAR_SHADOW_KERNEL[6] = vec2[6](${NEAR_SHADOW_KERNEL});
vec2 tbSampleNearShadow(vec3 worldPos, vec3 worldNormal) {
  if (uTbNearShadowParams.x < 0.5) return vec2(1.0, 0.0);
  vec4 tbClip = uTbNearShadowMatrix * vec4(worldPos + worldNormal * uTbNearShadowParams.w, 1.0);
  vec3 tbSc = tbClip.xyz / max(tbClip.w, 1e-6);
  tbSc = tbSc * 0.5 + 0.5;
  if (tbSc.x <= 0.0 || tbSc.x >= 1.0 || tbSc.y <= 0.0 || tbSc.y >= 1.0 || tbSc.z <= 0.0 || tbSc.z >= 1.0) {
    return vec2(1.0, 0.0);
  }
  float tbEdge = min(min(tbSc.x, 1.0 - tbSc.x), min(tbSc.y, 1.0 - tbSc.y));
  float tbFade = smoothstep(0.0, 0.12, tbEdge);
  float tbPhi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float tbRad = 1.6 * uTbNearShadowParams.y;
  float tbBias = uTbNearShadowParams.z;
  float tbSum = 0.0;
  float tbCos = cos(tbPhi) * tbRad;
  float tbSin = sin(tbPhi) * tbRad;
  mat2 tbTurn = mat2(tbCos, tbSin, -tbSin, tbCos);
  for (int si = 0; si < 6; si++) {
    vec2 soff = tbTurn * TB_NEAR_SHADOW_KERNEL[si];
    float sd = texture2D(uTbNearShadowMap, clamp(tbSc.xy + soff, vec2(0.0), vec2(1.0))).r;
    tbSum += step(tbSc.z - tbBias, sd);
  }
  return vec2(tbSum * (1.0 / 6.0), tbFade);
}
`;

export const GLSL_FIRE_LIGHTS = /* glsl */ `
uniform vec3 uTbFirePos[3];
uniform vec3 uTbFireCol[3];
vec3 tbEvalFireLights(vec3 worldPos, vec3 worldN, vec3 viewDirW, vec3 albedo, float rough) {
  vec3 sum = vec3(0.0);
  float shininess = mix(42.0, 5.0, clamp(rough, 0.05, 1.0));
  for (int i = 0; i < 3; i++) {
    vec3 col = uTbFireCol[i];
    if (col.r + col.g + col.b < 0.001) continue;
    vec3 toL = uTbFirePos[i] - worldPos;
    float d2 = dot(toL, toL);
    if (d2 > 2200.0) continue;
    float d = sqrt(max(d2, 0.04));
    vec3 L = toL / d;
    float atten = 1.0 / (1.0 + d2 * 0.028);
    atten *= 1.0 - smoothstep(8.0, 46.0, d);
    // Soft firelight wrap so rough whitewashed stones and robes glow naturally around pyres.
    float ndl = max(0.0, (dot(worldN, L) + 0.25) / 1.25);
    vec3 H = normalize(L + viewDirW);
    float spec = pow(max(dot(worldN, H), 0.0), shininess) * mix(0.28, 0.02, clamp(rough, 0.05, 1.0));
    sum += col * atten * (albedo * ndl * 0.34 + spec);
  }
  return sum;
}
`;

let sharedNoise2D: THREE.DataTexture | null = null;
/**
 * Lazily baked seamless 256×256 RGBA value-noise texture.
 * R and B hold two independent lattice fields; G and A hold their exact (+37, +17) shifted copies
 * so GLSL can evaluate smooth 3D value noise (or two independent channels) in a single texture2D tap.
 */
export function getSharedNoise2D(): THREE.DataTexture {
  if (sharedNoise2D) return sharedNoise2D;
  const size = 256;
  const mask = size - 1;
  const l1 = new Uint8Array(size * size);
  const l2 = new Uint8Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      l1[i] = (hash2i(x, y, 101) * 255 + 0.5) | 0;
      l2[i] = (hash2i(x, y, 733) * 255 + 0.5) | 0;
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) {
    const sy = ((y + 17) & mask) * size;
    const row = y * size;
    for (let x = 0; x < size; x++, i++) {
      const o = i * 4;
      const sx = (x + 37) & mask;
      data[o] = l1[row + x]!;
      data[o + 1] = l1[sy + sx]!;
      data[o + 2] = l2[row + x]!;
      data[o + 3] = l2[sy + sx]!;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  sharedNoise2D = tex;
  return tex;
}

let sharedNoise3D: THREE.Data3DTexture | null = null;
/**
 * Lazily baked seamless 64×64×64 RGBA 3D noise texture (<15 ms single-pass CPU bake).
 * R, G: two independent 64-period lattice value-noise fields;
 * B: smooth 2-octave periodic FBM (16-period smooth + 64-period detail); A: third independent lattice channel.
 */
export function getSharedNoise3D(): THREE.Data3DTexture {
  if (sharedNoise3D) return sharedNoise3D;
  const size = 64;
  const g16 = new Uint8Array(16 * 16 * 16);
  for (let i = 0; i < g16.length; i++) {
    let h = Math.imul(i + 374761393, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    g16[i] = (h ^ (h >>> 16)) >>> 24;
  }
  const c16 = new Uint8Array(size);
  const n16 = new Uint8Array(size);
  const e16 = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const c = i >> 2;
    const f = (i & 3) * 0.25;
    c16[i] = c;
    n16[i] = (c + 1) & 15;
    e16[i] = f * f * (3 - 2 * f);
  }
  const data = new Uint8Array(size * size * size * 4);
  for (let z = 0, o = 0; z < size; z++) {
    const z0 = c16[z]! << 8, z1 = n16[z]! << 8, ez = e16[z]!, iz = 1 - ez;
    const hz = Math.imul(z + 2654435761, 1597334677);
    for (let y = 0; y < size; y++) {
      const y0 = c16[y]! << 4, y1 = n16[y]! << 4, ey = e16[y]!;
      const a00 = z0 + y0, a01 = z0 + y1, a10 = z1 + y0, a11 = z1 + y1;
      const hyz = hz ^ Math.imul(y + 144665, 2147483647);
      for (let x = 0; x < size; x++, o += 4) {
        let h = Math.imul(x + 374761393, 668265263) ^ hyz;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        h = Math.imul(h ^ (h >>> 15), 2246822519);
        h ^= h >>> 16;
        const r = h >>> 24;
        const g = (h >>> 16) & 255;
        const x0 = c16[x]!, x1 = n16[x]!, ex = e16[x]!;
        const r0 = g16[a00 + x0]! + (g16[a00 + x1]! - g16[a00 + x0]!) * ex;
        const r1 = g16[a01 + x0]! + (g16[a01 + x1]! - g16[a01 + x0]!) * ex;
        const r2 = g16[a10 + x0]! + (g16[a10 + x1]! - g16[a10 + x0]!) * ex;
        const r3 = g16[a11 + x0]! + (g16[a11 + x1]! - g16[a11 + x0]!) * ex;
        const v16 = ((r0 + (r1 - r0) * ey) * iz + (r2 + (r3 - r2) * ey) * ez) | 0;
        data[o] = r;
        data[o + 1] = g;
        data[o + 2] = (v16 * 164 + r * 92) >> 8;
        data[o + 3] = (h >>> 8) & 255;
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedNoise3D = tex;
  return tex;
}

let sharedCrackleTexture: THREE.DataTexture | null = null;
/**
 * Lazily baked seamless 256×256 RGBA Voronoi crackle/dent texture (8×8 periodic cells).
 * R: cell border distance (0 at crack, ~0.85 at centre); G: crack edge mask (1 in crack);
 * B, A: tangent-space normal xy of domed plates.
 */
export function getSharedCrackleTexture(): THREE.DataTexture {
  if (sharedCrackleTexture) return sharedCrackleTexture;
  const size = 256;
  const cells = 8;
  const px = new Float32Array(cells * cells);
  const py = new Float32Array(cells * cells);
  const cid = new Float32Array(cells * cells);
  for (let cy = 0, k = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++, k++) {
      px[k] = 0.12 + 0.76 * hash2i(cx, cy, 41);
      py[k] = 0.12 + 0.76 * hash2i(cx, cy, 83);
      cid[k] = hash2i(cx, cy, 127);
    }
  }
  const data = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const scale = cells / size;
  for (let y = 0, i = 0; y < size; y++) {
    const gy = (y + 0.5) * scale;
    const iy = Math.floor(gy);
    for (let x = 0; x < size; x++, i++) {
      const gx = (x + 0.5) * scale;
      const ix = Math.floor(gx);
      let f1 = 9, f2 = 9, id = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = (iy + oy + cells) % cells;
        const row = ny * cells;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (ix + ox + cells) % cells;
          const k = row + nx;
          const dx = ix + ox + px[k]! - gx;
          const dy = iy + oy + py[k]! - gy;
          const d = dx * dx + dy * dy;
          if (d < f1) { f2 = f1; f1 = d; id = cid[k]!; }
          else if (d < f2) { f2 = d; }
        }
      }
      const dEdge = Math.max(0, Math.sqrt(f2) - Math.sqrt(f1));
      const o = i * 4;
      data[o] = (Math.min(1, dEdge * 1.15) * 255 + 0.5) | 0;
      data[o + 1] = ((1 - smoothstepJS(0, 0.14, dEdge)) * 255 + 0.5) | 0;
      height[i] = smoothstepJS(0, 0.35, dEdge) * (0.72 + 0.28 * id);
    }
  }
  const mask = size - 1;
  const slopeGain = 2.8;
  for (let y = 0, i = 0; y < size; y++) {
    const up = ((y + 1) & mask) * size;
    const down = ((y - 1) & mask) * size;
    const row = y * size;
    for (let x = 0; x < size; x++, i++) {
      const dx = (height[row + ((x + 1) & mask)]! - height[row + ((x - 1) & mask)]!) * slopeGain;
      const dy = (height[up + x]! - height[down + x]!) * slopeGain;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = i * 4;
      data[o + 2] = ((-dx * inv * 0.5 + 0.5) * 255 + 0.5) | 0;
      data[o + 3] = ((-dy * inv * 0.5 + 0.5) * 255 + 0.5) | 0;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = false;
  tex.needsUpdate = true;
  sharedCrackleTexture = tex;
  return tex;
}

/** Fast 2D/3D noise sampling from `getSharedNoise2D()`. Works in both GLSL1 and GLSL3. */
export const GLSL_SAMPLE_NOISE_2D = /* glsl */ `
uniform sampler2D uNoise2D;
const mat2 tbTexRot = mat2(0.80, 0.60, -0.60, 0.80);
float tbTexNoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uNoise2D, (mod(i, 256.0) + f + 0.5) * (1.0 / 256.0)).r;
}
vec2 tbTexNoise2Pair(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uNoise2D, (mod(i, 256.0) + f + 0.5) * (1.0 / 256.0)).rb;
}
float tbTexNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = mod(i.xy + vec2(37.0, 17.0) * mod(i.z, 256.0), 256.0) + f.xy;
  vec2 rg = texture2D(uNoise2D, (uv + 0.5) * (1.0 / 256.0)).rg;
  return mix(rg.x, rg.y, f.z);
}
vec2 tbTexNoise3Pair(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = mod(i.xy + vec2(37.0, 17.0) * mod(i.z, 256.0), 256.0) + f.xy;
  vec4 c = texture2D(uNoise2D, (uv + 0.5) * (1.0 / 256.0));
  return mix(c.rb, c.ga, f.z);
}
float tbTexFbm2(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * tbTexNoise2(p); p = tbTexRot * p * 2.03 + 17.3; a *= 0.5; }
  return s / 0.9375;
}
float tbTexFbm3(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 3; i++) { s += a * tbTexNoise3(p); p.xy = tbTexRot * p.xy; p = p * 2.02 + 11.7; a *= 0.5; }
  return s / 0.875;
}
`;

/** Coordinates in cloud-base heights. Both back ends advect the same noise atlas in world XZ. */
export const CLOUD_LAYER = {
  metres: 420, wind: [0.0021, 0.00077], curvature: 0.006, top: 1.52,
  steps: 16, sunSteps: 5, shadow: 0.24,
} as const;

/** A two-tap projection of the weather field used in the sky bake. The smaller billows only affect the sky. */
export const GLSL_CLOUD_FIELD = /* glsl */ `
vec2 tbCloudWind(float t) { return vec2(${CLOUD_LAYER.wind.join(', ')}) * t; }
float tbCloudField(vec2 p) {
  vec2 q = p * 1.55 + vec2(13.4, 27.8);
  return tbTexNoise2(q) * 0.68 + tbTexNoise2(tbTexRot * q * 2.43 + 7.1) * 0.32;
}
`;

export const GLSL_CLOUD_SHADOW = /* glsl */ `
${GLSL_CLOUD_FIELD}
uniform float uTbCloudCover, uTbCloudTime;
#ifdef TB_CLOUD_MASONRY
bool tbSheltered(vec3 p) {
  return p.y < 0.0 || (p.x < -25.0 && p.x > -66.0 && abs(p.z) < 5.0 && p.y < 24.0);
}
#endif
float tbCloudShadow(vec3 worldPos, vec3 sunDir, float clouds, float time) {
  #ifdef TB_CLOUD_MASONRY
    if (tbSheltered(worldPos)) return 1.0;
  #endif
  float strength = clamp(clouds, 0.0, 1.0) * smoothstep(0.05, 0.22, sunDir.y);
  if (strength <= 0.0) return 1.0;
  vec3 p = worldPos / ${CLOUD_LAYER.metres.toFixed(1)};
  vec2 atBase = p.xz + sunDir.xz * ((1.0 - p.y) / max(0.05, sunDir.y));
  float field = tbCloudField(atBase + tbCloudWind(time));
  return 1.0 - ${CLOUD_LAYER.shadow} * strength * smoothstep(0.38, 0.72, field);
}
`;

/** Native WebGL2 / GLSL3 3D noise sampling from `getSharedNoise3D()`. */
export const GLSL_SAMPLE_NOISE_3D = /* glsl */ `
uniform sampler3D uNoise3D;
vec4 tbSampleNoise3D(vec3 p) {
  return texture(uNoise3D, p * (1.0 / 64.0));
}
float tbTex3DNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise3D, (i + f + 0.5) * (1.0 / 64.0)).r;
}
float tbTex3DFbm(vec3 p) {
  return texture(uNoise3D, p * (1.0 / 16.0)).b;
}
`;

/** A camera at the centre or directly above a card still needs a definite frame. */
export const GLSL_BILLBOARD = /* glsl */ `
void tbBillboard(vec3 offsetToEye, out vec3 eye, out vec3 right) {
  float distanceToEye = length(offsetToEye);
  eye = distanceToEye > 1e-6 ? offsetToEye / distanceToEye : vec3(0.0, 0.0, 1.0);
  float horizontal = length(eye.xz);
  right = horizontal > 1e-6 ? vec3(eye.z, 0.0, -eye.x) / horizontal : vec3(1.0, 0.0, 0.0);
}
`;

/** Vertex snippet: world position that honours instancing and batching. */
export const GLSL_WORLD_POSITION = /* glsl */ `
  vec4 tbWorld4 = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    tbWorld4 = batchingMatrix * tbWorld4;
  #endif
  #ifdef USE_INSTANCING
    tbWorld4 = instanceMatrix * tbWorld4;
  #endif
  tbWorld4 = modelMatrix * tbWorld4;
`;

const FRAGMENT_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Output is premultiplied: rgb adds light, alpha hides what is behind. */
const PREMULTIPLIED: THREE.ShaderMaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

function disposeObject(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
    if ((mesh as unknown as THREE.InstancedMesh).isInstancedMesh) {
      (mesh as unknown as THREE.InstancedMesh).dispose();
    }
  });
  root.removeFromParent();
}

/** Deterministic flicker around 1.0, made of incommensurate sines. */
function flicker(t: number, seed: number, amount: number): number {
  const s = seed * 12.9898;
  return 1 + amount * (
    0.5 * Math.sin(t * 7.3 + s) +
    0.3 * Math.sin(t * 13.7 + s * 1.7) +
    0.2 * Math.sin(t * 23.1 + s * 2.3)
  );
}

// ---------------------------------------------------------------------------
// Billboard instancing helpers
// ---------------------------------------------------------------------------

interface SheetInstance {
  offset: [number, number, number];
  width: number;
  height: number;
  seed: number;
}

/** Unit quad: x in -0.5..0.5, y in 0..1, with per-instance offset and size. */
function sheetGeometry(items: SheetInstance[], bounds: THREE.Sphere): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(
    new Float32Array(items.flatMap((i) => i.offset)), 3));
  g.setAttribute('aShape', new THREE.InstancedBufferAttribute(
    new Float32Array(items.flatMap((i) => [i.width, i.height, i.seed])), 3));
  g.instanceCount = items.length;
  g.boundingSphere = bounds;
  return g;
}

/** Stands upright and turns around Y to face the camera. Leans back when seen from above. */
const SHEET_VERTEX = /* glsl */ `
attribute vec3 aOffset;
attribute vec3 aShape;
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
uniform float uLean;
void main() {
  vUv = uv;
  vSeed = aShape.z;
  vec3 base = (modelMatrix * vec4(aOffset, 1.0)).xyz;
  float s = length(modelMatrix[1].xyz);
  vec3 toCam = normalize(cameraPosition - base);
  vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(1e-5, 0.0, 0.0));
  vec3 camUp = normalize(cross(toCam, right));
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), camUp, uLean * smoothstep(0.45, 0.98, abs(toCam.y))));
  vec3 p = base + (right * position.x * aShape.x + up * position.y * aShape.y) * s;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Altar fire
// ---------------------------------------------------------------------------

/** Radius of the ball that holds all the flames, and the height of its centre, for a pyre of radius 1. */
const FLAME_REACH = 1.75;
const FLAME_CENTRE = 1.3;
const FULL_SLICES = 34;
// Flames lie within 1.2 of the axis, so the slices can stand closer than the ball is deep.
const SLICE_EXTENT = 0.80;

/** Keep the backing attribute at full capacity across live quality changes. */
export function setFireSlices(mesh: THREE.Mesh, low: boolean): void {
  const geometry = mesh.geometry as THREE.InstancedBufferGeometry;
  const slice = geometry.getAttribute('aSlice');
  const isSpark = geometry.getAttribute('aIsSpark');
  const depth = (mesh.material as THREE.ShaderMaterial).uniforms?.uSliceDepth;
  const count = low ? 16 : FULL_SLICES;
  if (!slice || !depth) return;
  if (isSpark) {
    // Combined flame + spark instanced buffer: slices occupy [0..FULL_SLICES-1], sparks follow.
    const current = mesh.userData.fireSliceCount as number | undefined;
    if (current === count) return;
    mesh.userData.fireSliceCount = count;
    for (let i = 0; i < FULL_SLICES; i++) {
      slice.setX(i, i < count ? ((i + 0.5) / count * 2 - 1) * SLICE_EXTENT : 1e6);
    }
    slice.needsUpdate = true;
    depth.value = 2 * SLICE_EXTENT * FLAME_REACH / count;
    return;
  }
  if (geometry.instanceCount === count) return;
  for (let i = 0; i < count; i++) slice.setX(i, ((i + 0.5) / count * 2 - 1) * SLICE_EXTENT);
  slice.needsUpdate = true;
  geometry.instanceCount = count;
  depth.value = 2 * SLICE_EXTENT * FLAME_REACH / count;
}

/**
 * The flames are one volume, cut into slices that always face the camera. Every
 * slice reads the same fire at its own depth, so no plane shows, and logs hide
 * the slices behind them. Slices are drawn from the back to the front.
 * Sparks share the same instanced draw call (`aIsSpark = 1.0`).
 */
const FLAME_VERTEX = /* glsl */ `
attribute float aSlice;
attribute float aIsSpark;
attribute vec4 aSeed;
uniform float uTime;
uniform float uRadius;
uniform float uRise;
uniform float uSize;
varying vec3 vFire;
varying vec3 vAway;
varying vec2 vSparkUv;
varying float vLife;
varying float vIsSpark;
void main() {
  vIsSpark = aIsSpark;
  if (aIsSpark > 0.5) {
    float period = mix(1.5, 3.4, aSeed.x);
    float cycle = uTime / period + aSeed.y;
    float life = fract(cycle);
    float k = floor(cycle);
    float ang = 6.2831853 * fract(aSeed.z + k * 0.618034);
    float rad = uRadius * 0.75 * sqrt(fract(aSeed.w + k * 0.754878));
    float h = uRise * mix(0.45, 1.0, aSeed.w) * (1.0 - pow(1.0 - life, 1.7));
    float curl = uRadius * 0.32 * life;
    vec3 local = vec3(
      cos(ang) * rad * (1.0 - 0.4 * life) + sin(life * 9.0 + aSeed.x * 40.0) * curl,
      0.25 * uRadius + h,
      sin(ang) * rad * (1.0 - 0.4 * life) + cos(life * 7.0 + aSeed.y * 40.0) * curl);
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    float s = uSize * length(modelMatrix[1].xyz) * mix(0.35, 1.25, aSeed.y * aSeed.y) * (1.0 - 0.6 * life);
    vec2 sp = position.xy * 0.5;
    mv.xy += sp * vec2(s, s * 1.9);
    vSparkUv = sp;
    vLife = life;
    vFire = vec3(0.0);
    vAway = vec3(0.0, 0.0, 1.0);
    gl_Position = projectionMatrix * mv;
    return;
  }
  if (aSlice > 999.0) {
    vFire = vec3(0.0);
    vAway = vec3(0.0, 0.0, 1.0);
    vSparkUv = vec2(0.0);
    vLife = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vec3 centre = vec3(0.0, ${FLAME_CENTRE.toFixed(2)}, 0.0);
  vec3 toEye = normalize(eye - centre);
  vec3 right = normalize(vec3(toEye.z, 0.0, -toEye.x) + vec3(1e-5, 0.0, 0.0));
  vec3 up = cross(toEye, right);
  // Fit each slice to the upright cylinder that the fragment shader keeps (radius² 1.45, height 0.02..2.75: it discards
  // p.y <= 0.02 and p.y >= 2.75 before it reads any noise). What lies outside of it was always thrown away, and the
  // outermost slices miss it altogether. The card ends 0.01 past those planes, so no kept fragment is lost.
  float gap = max(0.0, abs(aSlice) * up.y - abs(toEye.y)) * ${FLAME_REACH.toFixed(2)};
  float halfWide = sqrt(max(1.46 - gap * gap, 0.0)) * ${(1 / FLAME_REACH).toFixed(5)};
  float tall = ((position.y > 0.0 ? ${(2.76 - FLAME_CENTRE).toFixed(2)} : ${(FLAME_CENTRE - 0.01).toFixed(2)}) * up.y + 1.21 * abs(toEye.y)) * ${(1 / FLAME_REACH).toFixed(5)};
  vec2 card = position.xy * vec2(halfWide, min(tall, 1.0));
  vFire = centre + (toEye * aSlice + right * card.x + up * card.y) * ${FLAME_REACH.toFixed(2)};
  // The line of sight. Made a unit vector in the fragment, so that it does not depend on the size of the card.
  vAway = vFire - eye;
  vSparkUv = vec2(0.0);
  vLife = 0.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vFire, 1.0);
}
`;

export const SHARED_PARTICLE_DEPTH = {
  uDepthTex: { value: null as THREE.Texture | null },
  uDepthInvSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  uCameraNearFar: { value: new THREE.Vector2(0.35, 2000) },
  uDepthReady: { value: 0 },
};

export const GLSL_PARTICLE_CONTACT = /* glsl */ `
uniform sampler2D uDepthTex;
uniform vec2 uDepthInvSize, uCameraNearFar;
uniform float uDepthReady;

float tbLinearizeDepth(float d, vec2 nf) {
  return nf.x * nf.y / max(nf.y - d * (nf.y - nf.x), 1e-5);
}

float tbParticleContact(float softnessMeters) {
  if (uDepthReady < 0.5) return 1.0;
  float d = texture2D(uDepthTex, gl_FragCoord.xy * uDepthInvSize).r;
  if (d >= 0.99999) return 1.0;
  float sceneZ = tbLinearizeDepth(d, uCameraNearFar);
  float fragZ = tbLinearizeDepth(gl_FragCoord.z, uCameraNearFar);
  return smoothstep(0.0, max(softnessMeters, 0.02), sceneZ - fragZ);
}
`;

const FLAME_FRAGMENT = /* glsl */ `
${GLSL_PARTICLE_CONTACT}
varying vec3 vFire;
varying vec3 vAway;
varying vec2 vSparkUv;
varying float vLife;
varying float vIsSpark;
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;
uniform float uSliceDepth;
uniform sampler2D uFireTex;
uniform float uFireTexReady;
${GLSL_SAMPLE_NOISE_2D}
void main() {
  if (vIsSpark > 0.5) {
    float sd = 1.0 - smoothstep(0.1, 0.5, length(vSparkUv));
    float sfade = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
    vec3 scol = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.12, 0.015), vLife);
    gl_FragColor = vec4(scol * sd * sfade * 4.0 * uIntensity, 0.0);
    ${FRAGMENT_OUTPUT}
    return;
  }
  vec3 p = vFire;
  // These bounds, and the two on r and h below, are where the fades of the density reach 0. So nothing visible goes,
  // and the noise is not read there.
  if (p.y <= 0.02 || p.y >= 2.75 || dot(p.xz, p.xz) > 1.45) discard;
  float t = uTime;
  // The hot column rolls as it rises. Higher up it swings wider.
  vec3 drift = vec3(p.x, p.y * 0.72 - t * 1.35, p.z) * 1.55 + uSeed;
  vec2 roll = tbTexNoise3Pair(drift) - 0.5;
  p.xz += roll * (0.10 + 0.42 * p.y);
  // Air drawn in from the sides gathers the flames towards the middle.
  float r = length(p.xz) * (1.0 + 0.20 * p.y);
  if (r >= 1.0) discard;
  // Fine licks are narrower than the gap between two slices. Drawn out along the line of sight they
  // go through several slices, and so they show as one clean edge and not as a comb of edges.
  vec3 along = normalize(vAway);
  vec3 f = p - along * dot(p - vec3(0.0, ${FLAME_CENTRE.toFixed(2)}, 0.0), along) * 0.8;
  // Every tongue has its own height, and the heights wander.
  float tongue = smoothstep(0.12, 0.88, tbTexNoise2(f.xz * 3.1 + vec2(t * 0.42, -t * 0.33) + uSeed));
  float top = mix(0.75, 2.35, exp(-r * r * 2.0)) * (0.55 + 0.80 * tongue);
  float h = p.y / top;
  if (h >= 1.5) discard;
  // Long licks, then fine tearing blended with fluid-simulated fire turbulence texture (Nano Banana VFX).
  vec3 lick = vec3(f.x * 3.3 + roll.x * 1.6, f.y * 1.45 - t * 2.35, f.z * 3.3 + roll.y * 1.6) + uSeed * 1.7;
  float fine = tbTexNoise3(lick * vec3(2.3, 1.7, 2.3) + vec3(0.0, -t * 1.3, 4.1));
  float tear = tbTexNoise3(lick) * 0.48 + fine * 0.33
             + tbTexNoise3(lick * vec3(4.9, 3.1, 4.9) + vec3(9.2, -t * 2.1, 0.0)) * 0.19;
  if (uFireTexReady > 0.5) {
    vec2 fUvA = vec2(f.x * 0.55 + f.z * 0.35 + roll.x * 0.22, f.y * 0.48 - t * 0.62) + uSeed * 0.17;
    vec2 fUvB = vec2(f.z * 0.72 - f.x * 0.42 - roll.y * 0.18, f.y * 0.78 - t * 0.94) + uSeed * 0.31;
    float turbA = dot(texture2D(uFireTex, fUvA).rgb, vec3(0.55, 0.35, 0.10));
    float turbB = dot(texture2D(uFireTex, fUvB).rgb, vec3(0.55, 0.35, 0.10));
    float turb = clamp(turbA * 0.62 + turbB * 0.38, 0.0, 1.0);
    tear = mix(tear, tear * 0.48 + turb * 0.72, 0.55);
  }
  float d = tear * 2.5 - 0.66 - h * 0.92;
  // Smooth upper envelope prevents detached horizontal orange fire-slices above the main pyre.
  float topFade = (1.0 - smoothstep(1.85, 2.75, p.y)) * (1.0 - smoothstep(1.0, 1.5, h));
  d *= (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.02, 0.28, p.y) * topFade;
  // Between the logs there is only thin gas. The wood itself shows the heat there.
  d *= mix(0.42, 1.0, smoothstep(0.45, 1.05, p.y));
  if (d < 0.004) discard;
  #if defined( TONE_MAPPING ) && defined( TB_LIGHT_LAYER )
    const vec2 ramp = vec2(1.5, 0.14);
  #else
    const vec2 ramp = vec2(2.4, 0.14);
  #endif
  // Physical blackbody Kelvin curve (1400K crimson wisps -> 2800K amber tongues -> 4500K incandescent core).
  float heat = clamp(d * ramp.x * (1.18 - 0.52 * h) * (1.12 - 0.42 * r) + (fine - 0.5) * 0.24, 0.0, 1.0);
  vec3 col = mix(vec3(0.62, 0.032, 0.002), vec3(1.55, 0.24, 0.014), smoothstep(0.00, 0.20, heat));
  col = mix(col, vec3(3.0, 0.88, 0.09), smoothstep(0.14, 0.46, heat));
  col = mix(col, vec3(4.6, 1.85, 0.34), smoothstep(0.38, 0.82, heat));
  col = mix(col, vec3(5.6, 3.6, 1.45), smoothstep(0.76, 1.00, heat));
  // Smoke begins inside the last red wisps.
  col *= 1.0 - 0.45 * smoothstep(0.70, 1.45, h);
  float thick = smoothstep(0.0, ramp.y, d) * uSliceDepth * 3.6 * mix(0.40, 1.0, smoothstep(0.55, 1.25, p.y));
  #if defined( TONE_MAPPING ) && defined( TB_LIGHT_LAYER )
    // These slices are laid over each other after tone mapping. There a bright one has to hide more than its share.
    thick *= 1.2 + 0.8 * col.r;
  #endif
  float body = (1.0 - exp(-thick)) * min(uIntensity, 1.0);
  if (body < 0.004) discard;
  gl_FragColor = vec4(col * max(uIntensity, 1.0) * body, body) * tbParticleContact(0.18);
  ${FRAGMENT_OUTPUT}
}
`;

// ---------------------------------------------------------------------------
// Burning wood, ash and coals
// ---------------------------------------------------------------------------

type HearthKind = 'log' | 'ash' | 'coal' | 'hearth';

/** Triplanar lookup into the pre-baked 8×8 tiled 2D Voronoi crackle texture. x: border distance, y: cell tone. */
const GLSL_CRACKLE_TEX = /* glsl */ `
uniform sampler2D uCrackle;
vec2 tbCrackleTex(vec3 p, vec3 n) {
  vec3 w = abs(n);
  w = w * w; w = w * w;
  w /= (w.x + w.y + w.z + 1e-5);
  vec4 cx = texture2D(uCrackle, p.yz * 0.125);
  vec4 cy = texture2D(uCrackle, p.xz * 0.125);
  vec4 cz = texture2D(uCrackle, p.xy * 0.125);
  float dist = cx.r * w.x + cy.r * w.y + cz.r * w.z;
  float minD = min(cx.r, min(cy.r, cz.r));
  // Keep crack seams sharp where two projection axes meet.
  dist = mix(dist, minD, 0.35 * (1.0 - max(w.x, max(w.y, w.z))));
  float tone = clamp(0.5 + (cx.b - 0.5) * w.x + (cy.b - 0.5) * w.y + (cz.b - 0.5) * w.z
    + (cx.a - 0.5) * 0.45 * w.x + (cy.a - 0.5) * 0.45 * w.y + (cz.a - 0.5) * 0.45 * w.z, 0.0, 1.0);
  return vec2(dist, tone);
}
`;

interface HearthOptions {
  /** Pattern units per unit of length: 1 for a hearth of radius 1. */
  frequency?: number;
  /** Strength of the glow. Default 1. */
  heat?: number;
}

/**
 * What lies in a fire: split logs that burn from the middle outwards, the bed of
 * ash, or broken charcoal. It is a patched standard material, so the sun, its
 * shadows and contact shade fall on it. Embers glow only in cracks and hollows.
 */
function createHearthMaterial(
  kind: HearthKind, shared: { uTime: THREE.IUniform; uIntensity: THREE.IUniform }, options: HearthOptions = {},
): THREE.MeshStandardMaterial {
  const { frequency = 1, heat = 1 } = options;
  const tone = (hex: string) => ({ value: new THREE.Color(hex) });
  const material = new THREE.MeshStandardMaterial({
    name: { log: 'burning wood', ash: 'hearth ash', coal: 'live coals', hearth: 'altar hearth' }[kind],
    // The colour for exports. The patch below replaces it.
    color: { log: '#2a1f17', ash: '#4d4640', coal: '#1c1412', hearth: '#2a1f17' }[kind],
    roughness: 0.92, metalness: 0,
  });
  material.envMapIntensity = 0.7;
  const noiseTex = getSharedNoise2D();
  const crackleTex = kind === 'ash' ? null : getSharedCrackleTexture();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uHTime: shared.uTime, uHIntensity: shared.uIntensity,
      uHFrequency: { value: frequency }, uHHeat: { value: heat },
      uNoise2D: { value: noiseTex },
      ...(crackleTex ? { uCrackle: { value: crackleTex } } : {}),
      uChar: tone('#14100d'), uBark: tone('#231912'), uDryBark: tone('#54443a'), uWood: tone('#7a5636'),
      uAshDark: tone('#1d1815'), uAshPale: tone('#7a736c'), uCoal: tone('#1c1412'),
    });
    const own = {
      log: 'attribute vec3 aGrain;\nattribute vec3 aLog;',
      ash: '',
      coal: 'attribute vec3 aLog;',
      hearth: 'attribute vec3 aGrain;\nattribute vec3 aLog;\nattribute float aKind;',
    }[kind];
    const pass = {
      log: 'vGrain = aGrain;\nvLog = aLog;\nvKind = 2.0;',
      ash: 'vGrain = vec3(0.0);\nvLog = vec3(0.0);\nvKind = 0.0;',
      coal: 'vGrain = vec3(0.0);\nvLog = aLog;\nvKind = 1.0;',
      hearth: 'vGrain = aGrain;\nvLog = aLog;\nvKind = aKind;',
    }[kind];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${own}\nvarying vec3 vHearth;\nvarying vec3 vHearthN;\nvarying vec3 vGrain;\nvarying vec3 vLog;\nvarying float vKind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHearth = position;\nvHearthN = normal;\n${pass}`);
    const logSurface = /* glsl */ `
        // x: own seed, y: kind of wood, z: 0 bark, 1 split face, 2 sawn end.
        float tbSeed = vLog.x * 37.0;
        float tbR = length(tbP.xz);
        float tbIn = 0.5 + 0.5 * dot(tbN, normalize(vec3(-tbP.x, -0.42, -tbP.z) + 1e-4));
        // 1 in the middle of the pile, 0 at the ends that stick out.
        float tbBurn = 1.0 - smoothstep(0.30, 0.82, tbR + (tbTexNoise3(tbP * 5.0 + tbSeed) - 0.5) * 0.34 + tbP.y * 0.10);
        vec3 g = vGrain + vec3(0.0, 0.0, tbSeed);
        vec3 tbGN = vLog.z > 1.5 ? vec3(0.0, 0.0, 1.0) : normalize(vec3(vGrain.xy, 0.0) + vec3(1e-4, 0.0, 0.0));
        float tbFibre = tbTexNoise3(g * vec3(58.0, 58.0, 5.0)) * 0.6 + tbTexNoise3(g * vec3(130.0, 130.0, 14.0)) * 0.4;
        // Burnt wood shrinks into scales: long cracks with the grain and short ones across it.
        vec2 tbW12 = tbTexNoise3Pair(g * 19.0) - 0.5;
        vec3 tbWarp = vec3(tbW12, tbTexNoise3(g * 23.0 + 3.0) - 0.5);
        vec2 tbScaleCell = tbCrackleTex(g * vec3(17.0, 17.0, 10.5) + tbWarp * 0.75, tbGN);
        vec2 tbFineCell = tbCrackleTex(g * vec3(43.0, 43.0, 15.0) + tbWarp * 1.3 + 9.0, tbGN);
        float tbPlates = smoothstep(0.0, 0.42, tbScaleCell.x) * (0.62 + 0.38 * smoothstep(0.0, 0.4, tbFineCell.x)) * (0.70 + 0.30 * tbScaleCell.y);
        // The cracks open and close along their length.
        float tbGape = 0.02 + 0.16 * smoothstep(0.30, 0.75, tbTexNoise3(g * vec3(13.0, 13.0, 8.0) + 33.0));
        float tbCrack = 1.0 - smoothstep(0.0, tbGape + 0.05, tbScaleCell.x);
        tbCrack = max(tbCrack, 0.5 * (1.0 - smoothstep(0.0, 0.14, tbFineCell.x)));
        float tbFissure = 1.0 - smoothstep(0.0, tbGape, tbScaleCell.x);
        vec3 tbSpecies = vLog.y < 0.5 ? vec3(1.0, 1.02, 1.04) : vLog.y < 1.5 ? vec3(1.0, 0.94, 0.84) : vec3(1.14, 0.92, 0.76);
        vec3 tbBarkC = mix(uBark, uDryBark, smoothstep(0.25, 0.85, tbPlates * 0.7 + tbFibre * 0.45) * 0.62) * tbSpecies;
        float tbRings = 0.5 + 0.5 * sin(length(vGrain.xy) * 190.0 + tbTexNoise3(g * 20.0) * 4.0);
        vec3 tbWoodC = uWood * tbSpecies * (0.58 + 0.42 * tbFibre);
        tbWoodC *= vLog.z > 1.5 ? 0.72 + 0.28 * tbRings : 0.92;
        vec3 tbCol = mix(tbBarkC, tbWoodC, step(0.5, vLog.z));
        tbCol = mix(tbCol, uChar * (0.7 + 0.9 * tbFibre), smoothstep(0.02, 0.42, tbBurn + (tbFibre - 0.5) * 0.25));
        tbCol *= (1.0 - 0.72 * tbCrack) * (0.70 + 0.55 * tbScaleCell.y);
        // A skin of pale ash on the upper side of what has burnt.
        float tbDust = smoothstep(0.35, 0.95, tbN.y) * smoothstep(0.42, 0.75, tbTexNoise3(tbP * 13.0 + tbSeed) * 0.7 + tbFibre * 0.4) * smoothstep(0.15, 0.6, tbBurn);
        tbCol = mix(tbCol, uAshPale * (0.7 + 0.4 * tbFibre), tbDust * 0.62 * (1.0 - tbCrack));
        float tbBreath = 0.70 + 0.30 * sin(uHTime * 1.7 + tbSeed + tbP.y * 5.0) * sin(uHTime * 0.71 + tbP.x * 4.0 + tbSeed * 2.0);
        float tbLive = smoothstep(0.30, 0.95, tbBurn * (0.35 + 0.85 * tbIn) + (tbTexNoise3(tbP * 6.5 + 13.0 + tbSeed) - 0.5) * 0.55);
        float tbGlow = tbFissure * tbLive * tbBreath + pow(tbLive, 3.0) * 0.16 * tbBreath * (0.5 + tbFibre);
        float tbHeight = tbFibre * 0.0035 - tbCrack * 0.005 + tbPlates * 0.011;`;
    const ashSurface = /* glsl */ `
        float tbR = length(tbP.xz);
        float tbLump = tbTexFbm3(tbP * 5.2);
        float tbGrit = tbTexNoise3(tbP * 47.0) * 0.6 + tbTexNoise3(tbP * 110.0) * 0.4;
        float tbPatch = tbTexFbm3(tbP * 2.3 + 17.0);
        // Grey ash lies on top and around the rim. Black crumbs show where it has fallen in.
        float tbPale = smoothstep(0.36, 0.66, tbPatch * 0.62 + tbLump * 0.30 + tbR * 0.10);
        // The small, hot bed of the incense altar is nearly all ember, with little grey on it.
        float tbHot = smoothstep(1.2, 1.6, uHHeat);
        tbPale *= 1.0 - 0.80 * tbHot;
        vec3 tbCol = mix(uAshDark, uAshPale * 1.25, tbPale) * (0.66 + 0.60 * tbGrit);
        tbCol = mix(tbCol, uChar, smoothstep(0.66, 0.78, tbTexNoise3(tbP * 21.0 + 3.0)) * 0.75);
        // Blend the outer rim into soot so the mound needs no fragment discard (preserves Early-Z).
        float tbRimFade = smoothstep(0.74, 0.98, tbR + (tbLump - 0.5) * 0.16);
        tbCol = mix(tbCol, uAshDark * 0.55, tbRimFade * 0.75);
        float tbBreath = 0.72 + 0.28 * sin(uHTime * 1.3 + tbPatch * 19.0) * sin(uHTime * 0.57 + tbP.x * 5.0);
        float tbVein = 1.0 - smoothstep(0.0, 0.10, abs(tbTexNoise3(tbP * 12.0 + 8.0) - 0.5) + abs(tbLump - 0.5) * 0.28);
        // Embers show through where the ash has cracked, in broken grains and not in lines.
        float tbLive = smoothstep(0.46, 0.74, tbTexNoise3(tbP * 4.1 + 41.0) * 0.7 + tbLump * 0.4 - smoothstep(0.35, 0.95, tbR) * 0.30);
        float tbGlow = tbLive * (smoothstep(0.50, 0.80, tbGrit) * 0.75 + tbVein * 0.40 * smoothstep(0.35, 0.65, tbGrit)) * tbBreath;
        tbGlow += tbHot * (0.10 + 0.34 * smoothstep(0.30, 0.75, tbPatch) + 0.30 * tbGrit * tbLump) * tbBreath * (1.0 - smoothstep(0.55, 1.0, tbR));
        tbGlow *= 1.0 - tbRimFade;
        float tbHeight = (tbLump * 0.055 + tbTexNoise3(tbP * 15.0) * 0.022 + tbGrit * 0.009) * (1.0 - tbRimFade * 0.6);`;
    const coalSurface = /* glsl */ `
        // x: own seed, y: how hot this piece is, z: 0 at the heart of the piece, 1 on its corners.
        float tbSeed = vLog.x * 53.0;
        float tbGrit = tbTexNoise3(tbP * 70.0 + tbSeed) * 0.55 + tbTexNoise3(tbP * 160.0) * 0.45;
        vec2 tbCell = tbCrackleTex(tbP * 21.0 + tbSeed + 0.9 * (tbTexNoise3(tbP * 37.0) - 0.5), tbN);
        float tbSplit = tbCell.x * 1.4;
        float tbCrack = 1.0 - smoothstep(0.02, 0.22, tbSplit);
        vec3 tbCol = uCoal * (0.45 + 1.1 * tbGrit);
        float tbDust = smoothstep(0.25, 0.9, tbN.y) * smoothstep(0.40, 0.72, tbTexNoise3(tbP * 24.0 + tbSeed * 2.0) * 0.65 + tbGrit * 0.45);
        tbCol = mix(tbCol, uAshPale * 0.95, tbDust * mix(0.50, 0.20, vLog.y));
        tbCol *= 1.0 - 0.7 * tbCrack;
        float tbBreath = 0.66 + 0.34 * sin(uHTime * mix(0.9, 1.9, vLog.x) + tbSeed) * sin(uHTime * 0.61 + tbSeed * 1.7);
        // Light comes up between the pieces, so the undersides glow and the crowns stay dark.
        float tbUnder = 1.0 - smoothstep(-0.75, 0.25, tbN.y);
        float tbBroken = smoothstep(0.42, 0.68, tbTexNoise3(tbP * 31.0 + tbSeed * 3.0));
        float tbGlow = (1.0 - smoothstep(0.0, 0.16, tbSplit)) * (0.10 + 0.40 * vLog.y) * tbBroken;
        tbGlow += tbUnder * (0.30 + 0.55 * vLog.y) * (0.55 + 0.7 * tbGrit);
        tbGlow += smoothstep(0.72, 1.0, vLog.y) * smoothstep(0.45, 0.75, tbTexNoise3(tbP * 11.0 + tbSeed)) * 0.5;
        tbGlow *= tbBreath * (1.0 - tbDust * 0.6);
        float tbHeight = tbGrit * 0.0022 - tbCrack * 0.006;`;
    const surface = kind === 'hearth'
      ? `vec3 tbCol = vec3(0.0); float tbGlow = 0.0; float tbHeight = 0.0;\n        if (vKind < 0.5) {\n${ashSurface.replace('vec3 tbCol =', 'tbCol =').replace('float tbGlow =', 'tbGlow =').replace('float tbHeight =', 'tbHeight =')}\n        } else if (vKind < 1.5) {\n${coalSurface.replace('vec3 tbCol =', 'tbCol =').replace('float tbGlow =', 'tbGlow =').replace('float tbHeight =', 'tbHeight =')}\n        } else {\n${logSurface.replace('vec3 tbCol =', 'tbCol =').replace('float tbGlow =', 'tbGlow =').replace('float tbHeight =', 'tbHeight =')}\n        }`
      : { log: logSurface, ash: ashSurface, coal: coalSurface }[kind];
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vHearth, vHearthN, vGrain, vLog;
        varying float vKind;
        uniform float uHTime, uHIntensity, uHFrequency, uHHeat;
        uniform vec3 uChar, uBark, uDryBark, uWood, uAshDark, uAshPale, uCoal;
        ${GLSL_SAMPLE_NOISE_2D}
        ${crackleTex ? GLSL_CRACKLE_TEX : ''}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 tbP = vHearth * uHFrequency;
        vec3 tbN = normalize(vHearthN);
        ${surface}
        diffuseColor.rgb = tbCol;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          // Relief from the height field, as in three's bump maps. It fades out below pixel size.
          float tbScale = length(vec3(dFdx(tbP))) + length(vec3(dFdy(tbP)));
          float tbKeep = 1.0 - smoothstep(0.012, 0.07, tbScale);
          vec2 tbSlope = vec2(dFdx(tbHeight), dFdy(tbHeight)) / uHFrequency * 1.6 * tbKeep;
          vec3 tbDx = dFdx(-vViewPosition), tbDy = dFdy(-vViewPosition);
          // Positions are in metres here and in hearth units above.
          float tbUnit = length(tbDx) / max(length(dFdx(vHearth)), 1e-9);
          vec3 tbR1 = cross(tbDy, normal), tbR2 = cross(normal, tbDx);
          float tbDet = dot(tbDx, tbR1);
          vec3 tbGrad = sign(tbDet) * (tbSlope.x * tbR1 + tbSlope.y * tbR2) * tbUnit;
          normal = normalize(abs(tbDet) * normal - tbGrad);
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        tbGlow = clamp(tbGlow * uHHeat, 0.0, 1.4);
        // Deep crimson at the edge of a crack, orange only at its heart.
        vec3 tbEmber = mix(vec3(0.42, 0.012, 0.001), vec3(1.0, 0.085, 0.006), smoothstep(0.04, 0.42, tbGlow));
        tbEmber = mix(tbEmber, vec3(1.0, 0.30, 0.035), smoothstep(0.45, 1.15, tbGlow));
        totalEmissiveRadiance += tbEmber * tbGlow * 2.7 * uHIntensity;`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        // The lamp that stands for the whole fire hangs just above. Up close it would bleach the wood.
        reflectedLight.directDiffuse = mix(vec3(dot(reflectedLight.directDiffuse, vec3(0.3, 0.6, 0.1))), reflectedLight.directDiffuse, ${kind === 'ash' ? '0.25' : '0.55'});
        reflectedLight.directDiffuse /= 1.0 + 3.2 * max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g);
        reflectedLight.directSpecular *= 0.15;`);
  };
  material.customProgramCacheKey = () => `tb-hearth-${kind}`;
  return material;
}

/** Smooth, repeatable bumps for shaping on the CPU. About -1..1. */
function wobble(x: number, y: number, z: number, seed: number): number {
  return 0.5 * Math.sin(x * 2.1 + seed * 1.7 + 1.3 * Math.sin(y * 1.7 + seed)) * Math.cos(z * 2.3 - seed * 0.9)
    + 0.3 * Math.sin(y * 4.3 + seed * 2.9 + x * 1.9) * Math.cos(z * 3.9 + x * 2.7 + seed)
    + 0.2 * Math.sin(z * 8.1 + seed * 4.1 + y * 3.3) * Math.cos(x * 7.3 - y * 5.1 + seed * 0.3);
}

const LOG_SIDES = 18;

/**
 * One billet along +Z, centred at the origin: a tapered, slightly bent trunk with
 * knots. `split` cuts away one side, as an axe does.
 */
function logGeometry(
  rand: () => number, length: number, radius: number, species: number, split: boolean,
  sides = LOG_SIDES, rings = 16,
): THREE.BufferGeometry {
  const seed = rand() * 60;
  const id = rand();
  const taper = 0.10 + rand() * 0.16;
  const bend = [(rand() - 0.5) * 0.05, (rand() - 0.5) * 0.04];
  const cut = rand() * Math.PI * 2;
  const cutDepth = 0.18 + rand() * 0.34;
  const knots = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => [
    (rand() - 0.5) * 0.75 * length, rand() * Math.PI * 2, 0.16 + rand() * 0.22] as const);
  const position: number[] = [];
  const grain: number[] = [];
  const log: number[] = [];
  const index: number[] = [];
  const outline = (v: number, a: number): [number, number, number] => {
    const z = (v - 0.5) * length;
    let r = radius * (1 + taper * (0.5 - v) * 2) * (1 + 0.10 * wobble(Math.cos(a) * 1.4, z * 3.4 / length, Math.sin(a) * 1.4, seed));
    r *= 1 + 0.05 * Math.sin(a * 5 + seed + z * 2);
    for (const [kz, ka, size] of knots) {
      const da = Math.atan2(Math.sin(a - ka), Math.cos(a - ka));
      r += radius * size * Math.exp(-((z - kz) ** 2) / (radius * radius * 0.55) - (da * da) / 0.16);
    }
    let face = 0;
    if (split) {
      const c = Math.cos(a - cut);
      const limit = radius * cutDepth * (1 + 0.16 * Math.sin(z * 7 / length + seed));
      if (c > 0 && r * c > limit) { r = limit / c; face = 1; }
    }
    return [Math.cos(a) * r, Math.sin(a) * r, face];
  };
  const add = (x: number, y: number, z: number, face: number) => {
    const v = z / length;
    position.push(x + bend[0]! * (1 - 4 * v * v), y + bend[1]! * (1 - 4 * v * v), z);
    grain.push(x, y, z);
    log.push(id, species, face);
  };
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= sides; i++) {
      const [x, y, face] = outline(j / rings, ((i % sides) / sides) * Math.PI * 2);
      add(x, y, (j / rings - 0.5) * length, face);
      if (j < rings && i < sides) {
        const p = j * (sides + 1) + i;
        index.push(p, p + 1, p + sides + 2, p, p + sides + 2, p + sides + 1);
      }
    }
  }
  // Sawn or hewn ends: a chamfered rim, then a face that is not quite flat.
  for (const v of [0, 1]) {
    const s = v ? 1 : -1;
    const first = position.length / 3;
    const slant = [(rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4];
    for (const k of [1, 0.86, 0.45, 0]) {
      for (let i = 0; i <= sides; i++) {
        const [x, y] = outline(v, ((i % sides) / sides) * Math.PI * 2);
        const out = k === 1 ? 0 : radius * (0.16 + 0.05 * wobble(x * 30, y * 30, seed, seed)) + (x * slant[0]! + y * slant[1]!) * k;
        add(x * k, y * k, s * (length / 2 + Math.max(0, out)), k === 1 ? 0 : 2);
      }
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < sides; i++) {
        const p = first + k * (sides + 1) + i;
        const q = p + sides + 1;
        if (v) index.push(p, p + 1, q + 1, p, q + 1, q);
        else index.push(p, q + 1, p + 1, p, q, q + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aGrain', new THREE.Float32BufferAttribute(grain, 3));
  g.setAttribute('aLog', new THREE.Float32BufferAttribute(log, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Close the seam along the length.
  const n = g.getAttribute('normal');
  for (let j = 0; j <= rings; j++) {
    const a = j * (sides + 1);
    const b = a + sides;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return mendNormals(g);
}

const coalTemplates = new Map<number, THREE.BufferGeometry>();

/** A broken piece of charcoal: a rough lump with a few clean fractures. Radius about 1. */
function coalGeometry(rand: () => number, detail: number): THREE.BufferGeometry {
  let template = coalTemplates.get(detail);
  if (!template) {
    const ball = new THREE.IcosahedronGeometry(1, detail);
    ball.deleteAttribute('uv');
    ball.deleteAttribute('normal');
    template = mergeVertices(ball, 1e-4);
    coalTemplates.set(detail, template);
  }
  const g = new THREE.BufferGeometry().copy(template);
  const seed = rand() * 80;
  const breaks = Array.from({ length: 5 + Math.floor(rand() * 4) }, () => {
    const n = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    return { n, d: 0.50 + rand() * 0.36 };
  });
  const stretch = new THREE.Vector3(0.82 + rand() * 0.5, 0.62 + rand() * 0.34, 0.82 + rand() * 0.5);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  const log = new Float32Array(p.count * 3);
  const [id, heat] = [rand(), Math.pow(rand(), 1.5)];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.13 * wobble(v.x * 2.4, v.y * 2.4, v.z * 2.4, seed));
    for (const { n, d } of breaks) {
      const over = v.dot(n) - d;
      // Not quite flat: charcoal breaks with a soft, stepped face.
      if (over > 0) v.addScaledVector(n, -over * 0.88);
    }
    v.multiplyScalar(1 + 0.035 * wobble(v.x * 7.3, v.y * 7.3, v.z * 7.3, seed + 5));
    log.set([id, heat, Math.min(1, v.length())], i * 3);
    v.multiply(stretch);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('aLog', new THREE.BufferAttribute(log, 3));
  g.computeVertexNormals();
  return mendNormals(g);
}

/** Low, uneven mound of ash with a torn edge tucked cleanly into the soot bed. `height` at its centre, radius about 1. */
function ashGeometry(height: number, seed: number, rings = 22, around = 84): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const k = j / rings;
    // Tuck the outermost ring slightly below the soot disc so no fragment discard is needed.
    const rimTuck = k > 0.88 ? smoothstepJS(0.88, 1.0, k) : 0;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const edge = 0.88 + 0.11 * wobble(c * 2.1, s * 2.1, 0.4, seed) + 0.07 * wobble(c * 6.3, s * 6.3, 1.7, seed + 9);
      const r = k * edge;
      const swell = (1 - k * k) ** 1.15;
      const lumps = 0.30 * wobble(c * r * 4.2, 0.7, s * r * 4.2, seed + 3) + 0.16 * wobble(c * r * 11, 2.1, s * r * 11, seed + 6);
      const y = height * Math.max(0, swell * (1 + lumps) + 0.05 * (1 - k)) * (1 - rimTuck) + 0.001 - rimTuck * 0.003;
      position.push(c * r, y, s * r);
      if (j < rings) {
        const n = (i + 1) % around;
        const p = j * around;
        index.push(p + i, p + n, p + around + i, p + n, p + around + n, p + around + i);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return mendNormals(g);
}

/** CPU 2D value noise matching GLSL `tbNoise2` for pre-baking static altar soot. */
function cpuNoise2(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2i(ix, iy, 19), b = hash2i(ix + 1, iy, 19);
  const c = hash2i(ix, iy + 1, 19), d = hash2i(ix + 1, iy + 1, 19);
  return a + (b - a) * fx + (c - a + (a - b + d - c) * fx) * fy;
}

function cpuFbm2(x: number, y: number): number {
  let a = 0.5, s = 0, px = x, py = y;
  for (let i = 0; i < 5; i++) {
    s += a * cpuNoise2(px, py);
    const nx = (0.80 * px - 0.60 * py) * 2.03 + 17.3;
    const ny = (0.60 * px + 0.80 * py) * 2.03 + 17.3;
    px = nx; py = ny; a *= 0.5;
  }
  return s / 0.96875;
}

const SOOT_RADIUS = 1.95;
let sharedSootTexture: THREE.DataTexture | null = null;
/** Pre-baked 128×128 RGBA altar soot texture (zero fragment noise ALU). */
function getSharedSootTexture(): THREE.DataTexture {
  if (sharedSootTexture) return sharedSootTexture;
  const size = 128;
  const reach = 1.80;
  const data = new Uint8Array(size * size * 4);
  const toSRGB = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  for (let y = 0, i = 0; y < size; y++) {
    const pz = ((y + 0.5) / size * 2 - 1) * SOOT_RADIUS;
    for (let x = 0; x < size; x++, i++) {
      const px = ((x + 0.5) / size * 2 - 1) * SOOT_RADIUS;
      const r = Math.hypot(px, pz);
      const cloud = cpuFbm2(px * 3.1 + 5.0, pz * 3.1 + 5.0);
      const fleck = cpuNoise2(px * 34.0, pz * 34.0) * 0.6 + cpuNoise2(px * 71.0, pz * 71.0) * 0.4;
      const edgeFade = 1 - smoothstepJS(1.05, reach, r);
      let a = 1 - smoothstepJS(0.55, reach - 0.1, r + (cloud - 0.5) * 0.85);
      a = a * (0.50 + 0.55 * cloud) * (1 + (0.75 + 0.4 * fleck - 1) * smoothstepJS(0.85, 1.25, r));
      a += smoothstepJS(0.68, 0.84, fleck) * edgeFade * 0.22;
      a = Math.max(0, Math.min(0.78, a * edgeFade));
      const f = smoothstepJS(0.45, 0.78, fleck);
      const cr = 0.006 + (0.034 - 0.006) * f;
      const cg = 0.005 + (0.030 - 0.005) * f;
      const cb = 0.005 + (0.028 - 0.005) * f;
      const o = i * 4;
      data[o] = (Math.min(1, Math.max(0, toSRGB(cr))) * 255 + 0.5) | 0;
      data[o + 1] = (Math.min(1, Math.max(0, toSRGB(cg))) * 255 + 0.5) | 0;
      data[o + 2] = (Math.min(1, Math.max(0, toSRGB(cb))) * 255 + 0.5) | 0;
      data[o + 3] = (a * 255 + 0.5) | 0;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  sharedSootTexture = tex;
  return tex;
}

const SOOT_FRAGMENT = /* glsl */ `
varying vec2 vPlace;
uniform sampler2D uSoot;
void main() {
  vec4 s = texture2D(uSoot, vPlace * ${(0.5 / SOOT_RADIUS).toFixed(6)} + 0.5);
  gl_FragColor = vec4(s.rgb * s.a, s.a);
  ${FRAGMENT_OUTPUT}
}
`;

const SPARK_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uRadius;
uniform float uRise;
uniform float uSize;
varying vec2 vUv;
varying float vLife;
void main() {
  float period = mix(1.5, 3.4, aSeed.x);
  float cycle = uTime / period + aSeed.y;
  float life = fract(cycle);
  // A new launch point each cycle, still a pure function of time.
  float k = floor(cycle);
  float ang = 6.2831853 * fract(aSeed.z + k * 0.618034);
  float rad = uRadius * 0.75 * sqrt(fract(aSeed.w + k * 0.754878));
  float h = uRise * mix(0.45, 1.0, aSeed.w) * (1.0 - pow(1.0 - life, 1.7));
  float curl = uRadius * 0.32 * life;
  vec3 local = vec3(
    cos(ang) * rad * (1.0 - 0.4 * life) + sin(life * 9.0 + aSeed.x * 40.0) * curl,
    0.25 * uRadius + h,
    sin(ang) * rad * (1.0 - 0.4 * life) + cos(life * 7.0 + aSeed.y * 40.0) * curl);
  vec4 mv = modelViewMatrix * vec4(local, 1.0);
  float s = uSize * length(modelMatrix[1].xyz) * mix(0.35, 1.25, aSeed.y * aSeed.y) * (1.0 - 0.6 * life);
  mv.xy += position.xy * vec2(s, s * 1.9);
  vUv = position.xy;
  vLife = life;
  gl_Position = projectionMatrix * mv;
}
`;

const SPARK_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vLife;
uniform float uIntensity;
void main() {
  float d = 1.0 - smoothstep(0.1, 0.5, length(vUv));
  float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  vec3 col = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.12, 0.015), vLife);
  gl_FragColor = vec4(col * d * fade * 4.0 * uIntensity, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

/** Rows of quads in the smoke pillar. */
const SMOKE_ROWS = 20;

const SMOKE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform vec2 uWind;
uniform float uHeight;
uniform float uHalfWidth;
uniform float uRadius0;
uniform float uRadius1;
void main() {
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 flatCam = vec3(cameraPosition.x - base.x, 0.0, cameraPosition.z - base.z);
  vToCam = normalize(flatCam + vec3(0.0, 0.0, 1e-4));
  vRight = vec3(vToCam.z, 0.0, -vToCam.x);
  // Narrow the card to the widest that the billows can be at this height. Each row takes the radius of the row above
  // it, so the straight edges between rows stay outside of the curve.
  float reach = mix(uRadius0, uRadius1, pow(min(position.y + ${(1 / SMOKE_ROWS).toFixed(3)}, 1.0), 0.65)) * 1.24;
  float across = position.x * min(reach / uHalfWidth, 1.0);
  vUv = vec2(across + 0.5, uv.y);
  // Avos 5:5 — only the upper dispersion veil moves.
  vec3 p = base + vRight * across * 2.0 * uHalfWidth + vec3(0.0, position.y * uHeight, 0.0);
  p.xz += uWind * smoothstep(0.55, 1.0, position.y);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SMOKE_FRAGMENT = /* glsl */ `
${GLSL_PARTICLE_CONTACT}
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform float uTime;
uniform float uHeight;
uniform float uHalfWidth;
uniform float uRadius0;
uniform float uRadius1;
uniform float uRise;
uniform float uDensity;
uniform float uIntensity;
uniform vec3 uTint;
uniform vec3 uSunDirection;
uniform vec3 uSunRadiance;
uniform vec3 uAmbient;
uniform vec3 uFireGlow;
uniform sampler2D uFireTex;
uniform float uFireTexReady;
${GLSL_SAMPLE_NOISE_2D}
float heap(vec3 q) {
  vec3 q2 = vec3(q.x * 1.73 - q.z * 1.29, q.y * 2.31 + 3.7, q.z * 1.67 + q.x * 1.13) + vec3(5.1, 1.9, 8.3);
  return tbTexNoise3(q * vec3(1.0, 0.86, 1.0)) * 0.56
       + tbTexNoise3(q2) * 0.30
       + tbTexNoise3(q * vec3(3.47, 2.83, 3.19) + vec3(2.4, 7.1, 4.6)) * 0.14;
}
void main() {
  float y = vUv.y * uHeight;
  float x = (vUv.x * 2.0 - 1.0) * uHalfWidth;
  float radius = mix(uRadius0, uRadius1, pow(max(vUv.y, 0.0), 0.65));
  float yy = y - uTime * uRise;
  // Billowing silhouette. Each side varies on its own; the centre line stays fixed.
  float side = x < 0.0 ? -7.3 : 7.3;
  float edge = tbTexNoise3(vec3(side, yy / uRadius1, uTime * 0.065)) * 0.62
             + tbTexNoise3(vec3(side * 1.91, yy / (uRadius1 * 0.37) + 11.3, uTime * 0.117)) * 0.38;
  float nx = x / (radius * (0.64 + 0.60 * edge));
  if (abs(nx) >= 1.0) discard;
  float rim = 1.0 - nx * nx;
  float nz = sqrt(rim);
  // It gathers slowly out of the last wisps of flame.
  float ends = smoothstep(0.0, 1.0, y / (uRadius0 * 7.0)) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
  float cover = ends * uDensity * mix(1.0, 0.6, vUv.y) * min(uIntensity, 1.0);
  // The most that the noise below could leave here. Stop before reading it where that is nothing.
  if (cover * smoothstep(0.0, 0.90, rim * 1.5) < 0.004) discard;
  // Sample noise on the surface of a cylinder, so the column reads as round.
  vec3 q = vec3(x, yy, nz * radius) / uRadius1 * 1.7 + vec3(0.0, 0.0, uTime * 0.09);
  float big = heap(q);
  float fine = tbTexNoise3(q * vec3(2.93, 2.67, 3.07) + big * 2.4 + vec3(1.7, 0.0, 3.1)) * 0.62
             + tbTexNoise3(q * vec3(6.47, 5.83, 6.91) + big * 3.1 - vec3(0.0, uTime * 0.183, 0.0)) * 0.38;
  if (uFireTexReady > 0.5) {
    float wisp = dot(texture2D(uFireTex, vec2(x / (uRadius1 * 3.4) + 0.5, yy / (uRadius1 * 5.2))).rgb, vec3(0.45, 0.40, 0.15));
    fine = mix(fine, fine * 0.58 + clamp(wisp, 0.0, 1.0) * 0.65, 0.42);
  }
  // Gently dampen upper-plume sky/moon scatter after dark so it blends naturally into deep indigo night.
  float ambLum = dot(uAmbient, vec3(0.2126, 0.7152, 0.0722));
  float sunLum = dot(uSunRadiance, vec3(0.2126, 0.7152, 0.0722));
  float nightPlume = 1.0 - smoothstep(0.35, 1.15, ambLum + sunLum);
  // The rim frays instead of ending on a line.
  float body = smoothstep(0.0, 0.90, rim * (0.50 + 0.90 * fine)) * smoothstep(0.08, 0.60, big * 0.62 + fine * 0.46);
  float nightAlphaFade = mix(1.0, mix(1.0, 0.65, smoothstep(0.28, 0.86, vUv.y)), nightPlume);
  float alpha = clamp(body * cover * nightAlphaFade, 0.0, 0.94);
  if (alpha < 0.004) discard;
  float dx = heap(q + vec3(0.24, 0.0, 0.0)) - big;
  float dy = heap(q + vec3(0.0, 0.24, 0.0)) - big;
  vec3 n = normalize(vRight * (nx - dx * 3.4) + vToCam * (nz + 0.20) - vec3(0.0, dy * 3.4, 0.0));
  // Light goes on from drop to drop inside the smoke. So it shades softly, the folds between two billows
  // are darker, and even in full sun it is less bright than white stone.
  float open = mix(0.58, 1.08, smoothstep(0.24, 0.72, big * 0.68 + fine * 0.32));
  float lit = smoothstep(-0.60, 1.0, dot(n, uSunDirection)) * open;
  // Henyey-Greenstein forward solar scattering makes backlit smoke rims glow golden.
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float cosSun = dot(viewDir, uSunDirection);
  float hgFwd = (1.0 - 0.62 * 0.62) / (4.0 * 3.14159 * pow(max(1.0 + 0.62 * 0.62 - 1.24 * cosSun, 0.05), 1.5));
  float through = (pow(max(cosSun, 0.0), 4.0) * 0.6 + min(hgFwd * 0.55, 1.4)) * (1.0 - 0.75 * rim);
  float upperNightFade = mix(1.0, mix(1.0, 0.34, smoothstep(0.18, 0.82, vUv.y)), nightPlume);
  vec3 light = (uAmbient * (0.70 + 0.25 * n.y) * open + uSunRadiance * 0.3183 * (0.52 * lit + 0.50 * through)) * upperNightFade;
  // The fire lights the column from below.
  light += uFireGlow * exp(-y / (uRadius0 * 4.0)) * (0.70 - 0.50 * n.y) * uIntensity;
  gl_FragColor = vec4(uTint * light * alpha, alpha) * tbParticleContact(0.45);
  ${FRAGMENT_OUTPUT}
}
`;

export interface AltarFireOptions {
  /** Height of the smoke pillar in metres. It does not depend on `scale`. Default 85. */
  smokeHeight?: number;
  /** Add the smoke pillar. Default true. Turn off for the smaller ma'arachos. */
  smoke?: boolean;
  /** Add the log pile and ember bed. Default true. */
  logs?: boolean;
  /** Add a real point light. Default true. */
  light?: boolean;
  seed?: number;
  /** Fewer facets in the coals and the ash, for a fire that nobody sees from close by. */
  lean?: boolean;
  /** Ultra-lean tier for secondary batched hearths (smaller woodpile/coal counts). */
  secondary?: boolean;
}

/**
 * Wood fire for the Mizbeach HaOlah.
 *
 * `scale` is the radius of the pyre in metres: `createAltarFireSystem(4 * AMAH)`
 * fills a ma'arachah of 4 amos radius. Flames reach about 2.6 × scale. Place
 * `object` on the altar top; the origin is the centre of the pyre's base.
 */
export function createAltarFireSystem(scale = 1, options: AltarFireOptions = {}): AnimatedEffect {
  const { smokeHeight = 85, smoke = true, logs = true, light: withLight = true, seed = 5, lean = false, secondary = false } = options;
  const rand = seededRandom(seed * 7919 + 13);
  const object = new THREE.Group();
  object.name = 'altar-fire';
  const fire = new THREE.Group();
  fire.scale.setScalar(scale);
  object.add(fire);

  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(1, 0.3, 0).normalize() };
  const uSunRadiance = { value: new THREE.Color(3, 2.6, 2) };
  const uAmbient = { value: new THREE.Color(0.5, 0.55, 0.65) };
  const uFireGlow = { value: new THREE.Color(1.5, 0.55, 0.10) };
  const shared = { uTime, uIntensity, uSunDirection, uSunRadiance, uAmbient };

  if (logs) {
    const soot = new THREE.Mesh(new THREE.CircleGeometry(SOOT_RADIUS, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: /* glsl */ `
        varying vec2 vPlace;
        void main() { vPlace = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SOOT_FRAGMENT,
      uniforms: { uSoot: { value: getSharedSootTexture() } },
    }));
    soot.name = 'soot';
    soot.position.y = 0.006 / scale;
    soot.renderOrder = 1;
    fire.add(soot);

    const solid = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      fire.add(mesh);
    };
    const tagHearth = (g: THREE.BufferGeometry, kindId: number): THREE.BufferGeometry => {
      const count = g.getAttribute('position').count;
      if (!g.getAttribute('aGrain')) g.setAttribute('aGrain', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      if (!g.getAttribute('aLog')) g.setAttribute('aLog', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      const kinds = new Float32Array(count);
      if (kindId !== 0) kinds.fill(kindId);
      g.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
      return g;
    };
    const ash = tagHearth(
      secondary ? ashGeometry(0.21, seed, 10, 24)
        : lean ? ashGeometry(0.21, seed, 18, 48)
          : ashGeometry(0.21, seed, 24, 72),
      0,
    );

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const place = (g: THREE.BufferGeometry, p: THREE.Vector3, size = 1) =>
      g.applyMatrix4(matrix.compose(p, turn.setFromEuler(euler), new THREE.Vector3().setScalar(size)));

    // Glowing pieces half sunk in the ash, thickest under the wood (subdiv-1 full / subdiv-0 lean / ultra-lean secondary).
    const pieces = secondary ? 48 : lean ? 110 : 180;
    const coalDetail = (lean || secondary) ? 0 : 1;
    const coals = Array.from({ length: pieces }, (_, i) => {
      const a = i * 2.39996 + rand() * 0.5;
      const r = 1.12 * Math.pow((i + 0.5) / pieces, 0.55);
      const size = (0.010 + 0.046 * rand() ** 2.4) * (1.2 - 0.45 * r);
      euler.set(rand() * 6.3, rand() * 6.3, rand() * 6.3);
      const ground = 0.21 * Math.max(0, 1 - r * r) ** 1.15;
      return place(coalGeometry(rand, coalDetail), new THREE.Vector3(Math.cos(a) * r, ground + size * 0.22, Math.sin(a) * r), size);
    });
    const coalMeshGeo = tagHearth(mergeGeometries(coals)!, 1);
    for (const c of coals) c.dispose();

    // The ordered pile (Tamid 2:4): each layer lies across the one below, with room between
    // the logs for the kindling. Fig, nut and pine (Tamid 2:3). A hand laid them, not a machine.
    const wood: THREE.BufferGeometry[] = [];
    const layers = [5, 5, 4, 4, 2];
    const logSides = secondary ? 6 : lean ? 10 : 14;
    const logRings = secondary ? 3 : lean ? 6 : 10;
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
        euler.set((rand() - 0.5) * 0.05, (alongX ? Math.PI / 2 : 0) + yaw, rand() * Math.PI * 2, 'YXZ');
        const p = new THREE.Vector3(alongX ? shift : across, rise + thick + (rand() - 0.5) * 0.018, alongX ? across : shift);
        wood.push(place(logGeometry(rand, length, radius, Math.floor(rand() * 3), rand() < 0.55, logSides, logRings), p));
      }
      rise += thick * 1.72;
    });
    // Kindling pushed into the gaps (omitted on distant/lean/secondary hearths).
    const kindlingCount = (lean || secondary) ? 0 : 10;
    for (let i = 0; i < kindlingCount; i++) {
      const alongX = rand() < 0.5;
      const level = 0.16 + Math.floor(rand() * 3) * 0.19;
      euler.set((rand() - 0.5) * 0.5, (alongX ? Math.PI / 2 : 0) + (rand() - 0.5) * 0.9, 0, 'YXZ');
      wood.push(place(
        logGeometry(rand, 0.55 + rand() * 0.75, 0.014 + rand() * 0.016, Math.floor(rand() * 3), false, 8, 4),
        new THREE.Vector3((rand() - 0.5) * 1.0, level, (rand() - 0.5) * 1.0)));
    }
    euler.order = 'XYZ';
    const logMeshGeo = tagHearth(mergeGeometries(wood)!, 2);
    for (const w of wood) w.dispose();
    // Merge ash bed + coals + logs into a single draw call (keeps name 'logs' for lighten() caster matching).
    const hearthGeo = mergeGeometries([ash, coalMeshGeo, logMeshGeo], false)!;
    ash.dispose();
    coalMeshGeo.dispose();
    logMeshGeo.dispose();
    solid('logs', hearthGeo, createHearthMaterial('hearth', shared));
  }

  const sparkCount = 110;
  const totalInstances = FULL_SLICES + sparkCount;
  const slicesArr = new Float32Array(totalInstances);
  const isSparkArr = new Float32Array(totalInstances);
  const seedArr = new Float32Array(totalInstances * 4);
  for (let i = FULL_SLICES; i < totalInstances; i++) {
    isSparkArr[i] = 1;
    seedArr[i * 4] = rand();
    seedArr[i * 4 + 1] = rand();
    seedArr[i * 4 + 2] = rand();
    seedArr[i * 4 + 3] = rand();
  }
  const flameGeometry = new THREE.InstancedBufferGeometry();
  flameGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  flameGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  flameGeometry.setAttribute('aSlice', new THREE.InstancedBufferAttribute(slicesArr, 1));
  flameGeometry.setAttribute('aIsSpark', new THREE.InstancedBufferAttribute(isSparkArr, 1));
  flameGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArr, 4));
  flameGeometry.instanceCount = totalInstances;
  flameGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.2, 0), 3.4);
  const flames = new THREE.Mesh(flameGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    defines: { TB_OWN_COVER: '' },
    side: THREE.FrontSide,
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    uniforms: {
      ...SHARED_PARTICLE_DEPTH,
      uTime, uIntensity,
      uSeed: { value: (seed * 3.71) % 50 },
      uSliceDepth: { value: 0 },
      uRadius: { value: 1 },
      uRise: { value: 3.1 },
      uSize: { value: 0.011 },
      uNoise2D: { value: getSharedNoise2D() },
      uFireTex: SHARED_DETAIL_MAPS.fireTurbulenceDetail,
      uFireTexReady: SHARED_DETAIL_MAPS.ready,
    },
  }));
  setFireSlices(flames, false);
  flames.name = 'flames';
  flames.renderOrder = 20;
  fire.add(flames);

  if (smoke) {
    const r0 = 0.62 * scale;
    const r1 = 1.75 * scale;
    const halfWidth = r1 * 1.3;
    const quad = new THREE.PlaneGeometry(1, 1, 1, SMOKE_ROWS);
    quad.translate(0, 0.5, 0);
    quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, smokeHeight / 2, 0), smokeHeight / 2 + halfWidth);
    const pillar = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      side: THREE.FrontSide,
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      uniforms: {
        ...SHARED_PARTICLE_DEPTH,
        ...shared,
        uWind: SHARED_WEATHER.uWind,
        uHeight: { value: smokeHeight },
        uHalfWidth: { value: halfWidth },
        uRadius0: { value: r0 },
        uRadius1: { value: r1 },
        uRise: { value: 2.1 },
        uDensity: { value: 0.95 },
        uTint: { value: new THREE.Color(0.96, 0.92, 0.84) },
        uFireGlow,
        uNoise2D: { value: getSharedNoise2D() },
        uFireTex: SHARED_DETAIL_MAPS.fireTurbulenceDetail,
        uFireTexReady: SHARED_DETAIL_MAPS.ready,
      },
    }));
    pillar.name = 'altar-smoke-pillar';
    pillar.position.y = 1.15 * scale;
    pillar.renderOrder = 19;
    object.add(pillar);
  }

  let light: THREE.PointLight | null = null;
  if (withLight) {
    // The light of a wood fire has no blue at all. The engine knows these lights by that: see `scene.ts`.
    light = new THREE.PointLight(new THREE.Color(1, 0.40, 0), 1, 0, 2);
    light.position.y = 1.3 * scale;
    object.add(light);
  }
  const candela = 70 * scale * scale;
  let glow = 1;
  // The range that the builder sets is enough by day. After dark the fire lights the courts around it.
  let range = 0;
  let reach = 0;

  const demand = new AnimationDemand(object, (elapsed) => {
    uTime.value = elapsed;
    if (light) light.intensity = candela * glow * uIntensity.value * flicker(elapsed, seed, 0.16);
  });
  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) { demand.update(elapsed, light); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      uSunDirection.value.copy(s.sunDirection);
      uSunRadiance.value.copy(s.sunRadiance);
      uAmbient.value.copy(s.ambientRadiance);
      glow = s.lampGlow;
      uFireGlow.value.setRGB(1.5, 0.55, 0.10).multiplyScalar(0.3 + 0.7 * glow);
      if (!light) return;
      if (light.distance !== reach) range = light.distance;
      if (range) light.distance = reach = Math.max(range, 14 * scale * glow);
    },
    dispose() { disposeObject(object); },
  };
  effect.update(0);
  return effect;
}

// ---------------------------------------------------------------------------
// Ketores
// ---------------------------------------------------------------------------

const KETORES_FRAGMENT = /* glsl */ `
${GLSL_PARTICLE_CONTACT}
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
uniform float uTime;
uniform float uIntensity;
uniform vec3 uSunDirection;
uniform vec3 uGlow;
${GLSL_SAMPLE_NOISE_2D}
void main() {
  float y = vUv.y;
  float x = vUv.x * 2.0 - 1.0;
  float t = uTime * 0.30;
  float s = vSeed * 13.1;
  // The thread rises straight like a staff, then begins to curl.
  float loose = smoothstep(0.10, 0.92, y);
  float sway = (tbTexNoise2(vec2(y * 2.5 - t * 1.6, s)) - 0.5) * 0.95
             + (tbTexNoise2(vec2(y * 6.2 - t * 3.1, s + 9.0)) - 0.5) * 0.26;
  float centre = sway * loose + (tbTexNoise2(vec2(y * 9.0 - t * 4.6, s + 4.0)) - 0.5) * 0.05 * smoothstep(0.01, 0.10, y);
  float d = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float swing = tbTexNoise2(vec2(y * (4.2 + fi * 1.7) - t * (2.3 + fi * 0.6), s + fi * 5.3)) - 0.5;
    float dist = (x - centre - swing * (0.07 * smoothstep(0.0, 0.12, y) + 0.78 * loose)) / mix(0.010, 0.085 + 0.05 * fi, loose);
    // Where a ribbon of smoke folds over, it is thicker.
    d += exp(-dist * dist) * mix(0.85, 0.30, loose) * (0.55 + 0.90 * smoothstep(-0.35, 0.35, swing * (fi - 0.9)));
  }
  // Soft veil around the threads + slender luminous Avtinas rising staff-core filament (Yoma 38a).
  float veilDist = (x - centre) / mix(0.035, 0.50, loose);
  float staffDist = (x - centre) / mix(0.0085, 0.044, loose);
  float staffCore = exp(-staffDist * staffDist) * (1.0 - smoothstep(0.08, 0.62, y));
  d = d * 0.62 + exp(-veilDist * veilDist) * mix(0.16, 0.20, loose) + staffCore * 0.52;
  float grain = tbTexNoise3(vec3(x * 5.2 + sway * 2.0, y * 8.4 - t * 4.2, s + t * 0.5)) * 0.6
              + tbTexNoise3(vec3(x * 12.0 - sway * 3.0, y * 17.0 - t * 7.0, s + 7.0 + t)) * 0.4;
  d *= smoothstep(0.16, 0.78, grain + 0.12 + staffCore * 0.22);
  d *= smoothstep(0.0, 0.03, y) * (1.0 - smoothstep(0.50, 1.0, y)) * (1.0 - smoothstep(0.7, 1.0, abs(x)));
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float forward = 0.78 + 0.85 * pow(max(dot(viewDir, uSunDirection), 0.0), 4.0) + staffCore * 0.34;
  // Translucent at its densest, so hands and vestments behind it stay readable. A sheet that the
  // camera nearly touches fades out.
  float alpha = 0.58 * (1.0 - exp(-d * uIntensity)) * smoothstep(0.35, 1.5, length(vWorld - cameraPosition));
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uGlow * forward * alpha, alpha * 0.82) * tbParticleContact(0.32);
  ${FRAGMENT_OUTPUT}
}
`;

const MOTE_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uHeight;
varying vec2 vUv;
varying float vFade;
void main() {
  float cycle = uTime / mix(9.0, 17.0, aSeed.x) + aSeed.y;
  float life = fract(cycle);
  float ang = aSeed.z * 6.2831853 + life * 2.4;
  float rad = (0.03 + 0.34 * life) * aSeed.w;
  vec3 local = vec3(cos(ang) * rad, life * uHeight * 0.8, sin(ang) * rad);
  vec4 mv = modelViewMatrix * vec4(local, 1.0);
  mv.xy += position.xy * 0.011 * length(modelMatrix[1].xyz);
  vUv = position.xy;
  float twinkle = 0.5 + 0.5 * sin(uTime * mix(1.5, 4.0, aSeed.w) + aSeed.x * 50.0);
  vFade = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.6, 1.0, life)) * twinkle;
  gl_Position = projectionMatrix * mv;
}
`;

const MOTE_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vFade;
uniform float uIntensity;
uniform vec3 uGlow;
void main() {
  float d = 1.0 - smoothstep(0.0, 0.5, length(vUv));
  gl_FragColor = vec4(uGlow * d * d * vFade * 2.2 * uIntensity, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

export interface KetoresOptions {
  /** Height of the visible smoke in metres. Default 4.2. */
  height?: number;
  /** Size of the bed of coals, 1 for an altar one amah wide. The pieces keep their size. */
  spread?: number;
  seed?: number;
  /** Fewer facets in the coals. */
  lean?: boolean;
}

/**
 * Incense smoke for the Mizbeach HaZahav. The origin is the top of the coals.
 * Sized in metres for an altar 1 amah wide.
 */
export function createKetoresIncenseSystem(options: KetoresOptions = {}): AnimatedEffect {
  const { height = 4.2, spread = 1, seed = 3, lean = false } = options;
  const rand = seededRandom(seed * 104729 + 7);
  const object = new THREE.Group();
  object.name = 'ketores';
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(1, 0.3, 0).normalize() };
  const uGlow = { value: new THREE.Color(0.72, 0.55, 0.33) };

  // A shallow bed of live ash with small charcoal heaped on it.
  const bed = new THREE.Group();
  bed.name = 'ketores-coals';
  object.add(bed);
  const radius = 0.178 * spread;
  const hot = { uTime, uIntensity };
  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    bed.add(mesh);
  };
  const ground = (r: number) => 0.020 * (1 - Math.min(1, r / radius) ** 2) ** 1.15;
  solid(ashGeometry(0.020 / radius, seed + 4, 26, 96).scale(radius, radius, radius),
    createHearthMaterial('ash', hot, { frequency: 1 / radius, heat: 1.7 }));
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  // A wider plate holds more coals, not larger ones.
  const count = Math.round(50 * spread * spread);
  const pieces = Array.from({ length: count }, (_, i) => {
    const heaped = i >= count * 0.74;
    const a = i * 2.39996 + rand() * 0.35;
    const r = radius * (heaped ? 0.50 * Math.sqrt(rand()) : 0.92 * Math.sqrt((i + 0.5) / (count * 0.74)));
    const size = 0.0115 + 0.0130 * rand();
    turn.setFromEuler(new THREE.Euler(rand() * 6.3, rand() * 6.3, rand() * 6.3));
    return coalGeometry(rand, lean ? 2 : 4).applyMatrix4(matrix.compose(
      new THREE.Vector3(Math.cos(a) * r, ground(r) + size * (heaped ? 1.5 : 0.42), Math.sin(a) * r), turn, new THREE.Vector3().setScalar(size)));
  });
  solid(mergeGeometries(pieces)!, createHearthMaterial('coal', hot, { frequency: 2.2, heat: 1.15 }));

  // A few sparks and a faint shimmer close over the coals.
  const glints = 16;
  const glintGeometry = new THREE.InstancedBufferGeometry();
  glintGeometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  glintGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  glintGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: glints * 4 }, () => rand()), 4));
  glintGeometry.instanceCount = glints;
  glintGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.4 * spread);
  const shimmer = new THREE.Mesh(glintGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    uniforms: { uTime, uIntensity, uRadius: { value: radius * 0.8 }, uRise: { value: 0.26 }, uSize: { value: 0.0028 } },
  }));
  shimmer.renderOrder = 21;
  bed.add(shimmer);

  const sheets: SheetInstance[] = Array.from({ length: 4 }, (_, i) => ({
    offset: [(rand() - 0.5) * 0.12, 0.02, (rand() - 0.5) * 0.12],
    width: 1.35 + i * 0.12,
    height: height * (0.82 + rand() * 0.18),
    seed: i * 3.7 + rand(),
  }));
  const wisps = new THREE.Mesh(
    sheetGeometry(sheets, new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 0.6 + 0.6)),
    new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      side: THREE.FrontSide,
      vertexShader: SHEET_VERTEX,
      fragmentShader: KETORES_FRAGMENT,
      uniforms: {
        ...SHARED_PARTICLE_DEPTH, uTime, uIntensity, uSunDirection, uGlow,
        uLean: { value: 0.4 }, uNoise2D: { value: getSharedNoise2D() },
      },
    }));
  wisps.renderOrder = 22;
  object.add(wisps);

  const moteCount = 70;
  const moteGeometry = new THREE.InstancedBufferGeometry();
  moteGeometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  moteGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  moteGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: moteCount * 4 }, () => rand()), 4));
  moteGeometry.instanceCount = moteCount;
  moteGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 0.6 + 0.6);
  const motes = new THREE.Mesh(moteGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: { uTime, uIntensity, uGlow, uHeight: { value: height } },
  }));
  motes.renderOrder = 23;
  object.add(motes);

  const demand = new AnimationDemand(object, (elapsed) => { uTime.value = elapsed; });
  const warmGlow = new THREE.Color(1.12, 0.94, 0.68);
  return {
    object,
    light: null,
    update(elapsed) { demand.update(elapsed); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      uSunDirection.value.copy(s.sunDirection);
      // Indoors the smoke is lit by lamps and by shafts of sun.
      uGlow.value.setRGB(0.72, 0.55, 0.33).lerp(warmGlow, s.beamStrength);
    },
    dispose() { disposeObject(object); },
  };
}

// ---------------------------------------------------------------------------
// Menorah flame
// ---------------------------------------------------------------------------

const LAMP_VERTEX = /* glsl */ `
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewV;
uniform float uTime;
uniform float uSeed;
uniform vec2 uTilt;
void main() {
  vec3 p = position;
  vY = p.y;
  float t = uTime + uSeed * 31.7;
  float stretch = 1.0 + 0.07 * sin(t * 8.1) + 0.05 * sin(t * 13.3 + 1.0);
  float bend = p.y * p.y;
  p.y *= stretch;
  p.x += bend * (uTilt.x + 0.055 * sin(t * 3.1) + 0.03 * sin(t * 7.7 + p.y * 4.0));
  p.z += bend * (uTilt.y + 0.055 * sin(t * 2.6 + 2.0) + 0.03 * sin(t * 6.9 + p.y * 4.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const LAMP_FRAGMENT = /* glsl */ `
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewV;
uniform float uIntensity;
void main() {
  float facing = abs(dot(normalize(vNormalV), normalize(vViewV)));
  float core = smoothstep(0.15, 0.95, facing);
  // Brightest a little above the wick. Towards the tip and the edge the flame cools to orange.
  float heat = core * smoothstep(0.08, 0.44, vY) * (1.0 - 0.50 * smoothstep(0.50, 1.0, vY));
  vec3 col = mix(vec3(1.5, 0.27, 0.018), vec3(2.6, 0.82, 0.075), smoothstep(0.02, 0.42, heat));
  col = mix(col, vec3(3.9, 1.70, 0.29), smoothstep(0.36, 0.92, heat));
  // Oil vapour that does not burn yet is dark around the wick, and the foot of the flame has a blue rim.
  col = mix(col, vec3(0.62, 0.17, 0.025), core * (1.0 - smoothstep(0.06, 0.30, vY)) * 0.85);
  col = mix(col, vec3(0.09, 0.20, 0.95), (1.0 - core) * (1.0 - smoothstep(0.02, 0.20, vY)) * 0.80);
  float alpha = smoothstep(0.0, 0.46, facing) * mix(0.30, 1.0, smoothstep(0.04, 0.36, vY));
  alpha *= (1.0 - 0.60 * smoothstep(0.78, 1.0, vY)) * min(uIntensity, 1.0);
  gl_FragColor = vec4(col * max(uIntensity, 1.0) * alpha, alpha);
  ${FRAGMENT_OUTPUT}
}
`;

const HALO_VERTEX = /* glsl */ `
varying vec2 vUv;
uniform float uSize;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.5, 0.0, 1.0);
  mv.xy += position.xy * uSize * length(modelMatrix[1].xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const HALO_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uIntensity;
uniform float uFlicker;
uniform float uGlow;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float fall = exp(-r * r * 11.0) * 0.20 + exp(-r * 3.6) * 0.085;
  fall *= 1.0 - smoothstep(0.6, 1.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.46, 0.11) * fall * uIntensity * uFlicker * uGlow, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

export interface MenorahFlameOptions {
  /** Direction the flame leans, in local X and Z. Use it to turn lamps towards the centre. */
  lean?: [x: number, z: number];
  /** Add a real point light. Default false: light a seven-lamp Menorah with one or two. */
  light?: boolean;
  /** Multiplier for the point light intensity when consolidating nearby lamps. Default 1. */
  lightGain?: number;
  /** Give each lamp its own seed so that they do not flicker together. */
  seed?: number;
}

/**
 * One olive-oil flame. Scale 1 gives a flame 0.11 m tall. The origin is the
 * base of the flame, where the wick leaves the lamp.
 */
export function createMenorahFlame(scale = 1, options: MenorahFlameOptions = {}): AnimatedEffect {
  const { lean = [0, 0], light: withLight = false, lightGain = 1, seed = 1 } = options;
  const object = new THREE.Group();
  object.name = 'menorah-flame';
  const flame = new THREE.Group();
  flame.scale.setScalar(0.11 * scale);
  object.add(flame);

  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const y = i / 22;
    // Teardrop: round shoulder low down, fine point at the top.
    const r = 0.235 * Math.pow(Math.sin(Math.PI * Math.pow(y, 0.62)), 1.1) * (1 - 0.28 * y);
    profile.push(new THREE.Vector2(Math.max(r, 0.0005), y));
  }
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uFlicker = { value: 1 };
  const uGlow = { value: 1 };
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    defines: { TB_OWN_COVER: '' },
    vertexShader: LAMP_VERTEX,
    fragmentShader: LAMP_FRAGMENT,
    uniforms: {
      uTime, uIntensity,
      uSeed: { value: seed },
      uTilt: { value: new THREE.Vector2(lean[0], lean[1]) },
    },
  }));
  body.renderOrder = 24;
  flame.add(body);

  const haloGeometry = new THREE.PlaneGeometry(1, 1);
  haloGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 4);
  const halo = new THREE.Mesh(haloGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: { uIntensity, uFlicker, uGlow, uSize: { value: 5.5 } },
  }));
  halo.renderOrder = 25;
  flame.add(halo);

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0xffa855, 1, 0, 2);
    light.position.y = 0.08 * scale;
    object.add(light);
  }
  let glow = 1;

  const demand = new AnimationDemand(object, (elapsed) => {
    uTime.value = elapsed;
    uFlicker.value = flicker(elapsed, seed, 0.12);
    if (light) light.intensity = 2.4 * lightGain * scale * scale * glow * uIntensity.value * uFlicker.value;
  });
  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) { demand.update(elapsed, light); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      // The lamps burn in a closed hall, so daylight outside dims them only a little to the eye.
      glow = 0.75 + 0.25 * s.lampGlow;
      uGlow.value = 0.6 + 0.4 * s.lampGlow;
    },
    dispose() { disposeObject(object); },
  };
  effect.update(0);
  return effect;
}

// ---------------------------------------------------------------------------
// Water
// ---------------------------------------------------------------------------

export interface PropheticWaterOptions {
  /**
   * 'uv': waves follow the mesh UVs. Use for basins, spigot streams and river ribbons.
   * 'world': waves follow world X and Z. Use for flat pools with arbitrary UVs.
   */
  mapping?: 'uv' | 'world';
  /** Waves per UV unit, or per metre in 'world' mode. Default [6, 6]. */
  scale?: [number, number];
  /** Flow in UV units (or metres) per second. Default [0, 0.12]. */
  flow?: [number, number];
  /** Ripple steepness. Default 0.32. A pool is always much calmer than a stream. */
  ripple?: number;
  /** White foam on fast water, 0..1. Below 0.15 there is none. Default 0.12. */
  foam?: number;
  /** Colour seen looking straight down into the water. */
  deepColor?: THREE.ColorRepresentation;
  /** Colour where the water is shallow. */
  shallowColor?: THREE.ColorRepresentation;
  /** How much the water hides what lies under it: 0 nothing, 1 all. Grazing angles always hide more. Default 0.58. */
  clarity?: number;
  /** Render both sides (use only for vertical waterfall ribbons). Default true for backwards compatibility. */
  doubleSide?: boolean;
  /** Skip dynamic PointLight loops on exterior water materials. Default true. */
  noPointLights?: boolean;
  /** Colour of the basin/channel floor tinted by refractive caustics. */
  floorColor?: THREE.ColorRepresentation;
}

/** Trains of waves that cross. For each: direction in radians, wave number in pattern units, and steepness. */
const WAVES = [[0.35, 2.1, 1], [1.62, 2.9, 0.95], [2.75, 3.7, 0.85], [4.10, 4.9, 0.75], [5.25, 6.3, 0.6]] as const;
/** How strongly the waves gather sunlight on the floor. At this value the bright lines just begin to fork. */
const FOCUS = 0.15;

/** Add up one term for every train. `turn` is the sine or the cosine of its phase. */
function sumWaves(turn: 'sin' | 'cos', term: (x: number, y: number, kx: number, ky: number) => readonly number[]): string {
  return WAVES.map(([angle, k, steep], i) => {
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const parts = term(x * steep, y * steep, x * k, y * k).map((v) => v.toFixed(4));
    return `vec${parts.length}(${parts.join(', ')}) * ${turn}(dot(q, vec2(${(x * k).toFixed(4)}, ${(y * k).toFixed(4)})) - uTbTime * ${(1.1 * Math.sqrt(k)).toFixed(4)} + ${(i * 1.9).toFixed(1)})`;
  }).join('\n    + ');
}

/** The slope of the surface, and how fast that slope changes (xx, xy, yy). Both are exact, so no heights are compared. */
const GLSL_WAVES = /* glsl */ `
vec2 tbSlope(vec2 q) {
  return ${sumWaves('cos', (x, y) => [x, y])};
}
vec3 tbBend(vec2 q) {
  return ${sumWaves('sin', (x, y, kx, ky) => [-x * kx, -x * ky, -y * ky])};
}
`;

const WATER_COMMON = /* glsl */ `#include <common>
varying vec3 vTbWorld;
varying vec2 vTbUv;
varying float vTbShore;
uniform float uTbTime, uTbFoam, uTbClarity;
uniform vec2 uTbScale, uTbFlow, uTbRipple;
uniform vec3 uTbDeep, uTbShallow, uTbFloor;
${GLSL_SAMPLE_NOISE_2D}
${GLSL_WAVES}`;

const WATER_SURFACE = /* glsl */ `#include <normal_fragment_maps>
  #ifdef TB_WATER_WORLD
    vec2 tbP = vTbWorld.xz;
    vec3 tbT = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    vec3 tbB = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  #else
    vec2 tbP = vTbUv;
    vec3 tbDpx = dFdx(-vViewPosition), tbDpy = dFdy(-vViewPosition);
    vec2 tbDux = dFdx(tbP), tbDuy = dFdy(tbP);
    float tbDet = tbDux.x * tbDuy.y - tbDuy.x * tbDux.y;
    float tbSgn = tbDet < 0.0 ? -1.0 : 1.0;
    vec3 tbT = normalize((tbDpx * tbDuy.y - tbDpy * tbDux.y) * tbSgn + 1e-9);
    vec3 tbB = normalize((tbDpy * tbDux.x - tbDpx * tbDuy.x) * tbSgn + 1e-9);
  #endif
  vec2 tbQ = (tbP - uTbFlow * uTbTime) * uTbScale;
  float tbPixel = max(length(dFdx(tbQ)), length(dFdy(tbQ)));
  // Slow noise bends the trains of waves, so that they never line up in a pattern.
  tbQ += vec2(tbTexNoise2(tbQ * 0.55 + vec2(uTbTime * 0.10, 0.0)), tbTexNoise2(tbQ * 0.55 + vec2(31.7, -uTbTime * 0.10))) - 0.5;

  // Waves finer than a pixel would only flicker. From far off they count as a rougher surface instead.
  float tbNear = 1.0 - smoothstep(0.25, 1.1, tbPixel);
  if (tbNear > 0.0) {
    vec2 tbTilt = tbSlope(tbQ) * uTbRipple * tbNear;
    normal = normalize(normal - tbT * tbTilt.x - tbB * tbTilt.y);
  }
  roughnessFactor = sqrt(roughnessFactor * roughnessFactor + dot(uTbRipple, uTbRipple) * (1.0 - tbNear * tbNear));

  // The surface sends back the sky and the walls, most of all at low angles. This is the fit of Schlick, made
  // about twice as strong as real water, because a basin in the shade would look empty otherwise.
  vec3 tbEye = normalize(vViewPosition);
  float tbSky = 0.035 + 0.965 * pow(1.0 - clamp(abs(dot(normal, tbEye)), 0.0, 1.0), 4.0);

  // The waves are lenses. They gather the light into a moving net of lines on the floor. Follow the bent ray
  // down to the floor, and find the part of the surface that sends its light there.
  vec3 tbNet = vec3(0.8);
  if (tbPixel < 0.55) {
    vec2 tbAside = vec2(dot(tbEye, tbT), dot(tbEye, tbB));
    vec2 tbFloor = tbQ - uTbScale * tbAside * 0.165 / sqrt(1.0 - 0.5625 * min(dot(tbAside, tbAside), 1.0));
    vec3 tbLens = tbBend(tbFloor + tbSlope(tbFloor) * ${FOCUS.toFixed(2)}) * ${FOCUS.toFixed(2)};
    float tbSpread = (1.0 - tbLens.x) * (1.0 - tbLens.z) - tbLens.y * tbLens.y;
    float tbNetFade = smoothstep(0.12, 0.55, tbPixel);
    vec3 tbDisp = vec3(
      min(1.0 / (0.06 + abs(tbSpread + 0.012)), 7.0),
      min(1.0 / (0.06 + abs(tbSpread)), 7.0),
      min(1.0 / (0.06 + abs(tbSpread - 0.012)), 7.0)
    );
    tbNet = mix(tbDisp, tbNet, tbNetFade);
  }

  // Beer-Lambert depth absorption: shallow turquoise edges transition smoothly into rich deep jade-teal.
  float tbShore = smoothstep(0.55, 1.0, vTbShore);
  float tbDepth = mix(1.0, 0.16, tbShore) * (0.65 + 0.70 * uTbClarity);
  vec3 tbBeer = exp(-tbDepth * vec3(1.15, 0.28, 0.22));
  float tbBody = clamp(1.0 - (tbBeer.r * 0.3 + tbBeer.g * 0.45 + tbBeer.b * 0.25), 0.10, 0.92);
  // Dual-layer Voronoi-like moving cellular caustics for luminous submerged stone.
  float tbCaust = 1.0;
  if (tbPixel < 0.65) {
    vec2 cA = tbQ * 1.45 + vec2(uTbTime * 0.19, -uTbTime * 0.13);
    vec2 cB = tbTexRot * tbQ * 1.85 + vec2(-uTbTime * 0.14, uTbTime * 0.21);
    float nA = abs(tbTexNoise2(cA) - 0.5);
    float nB = abs(tbTexNoise2(cB) - 0.5);
    float ridge = pow(1.0 - clamp(min(nA, nB) * 2.0, 0.0, 1.0), 4.0);
    tbCaust = 1.0 + ridge * (1.0 - smoothstep(0.18, 0.65, tbPixel)) * 0.85;
  }
  tbNet *= tbCaust;
  // Subtle aerated meniscus foam along channel walls and Kiyor rim, plus crest froth on fast streams.
  float tbFroth = tbTexNoise2(tbQ * 1.7 + 3.0) * 0.50 + tbTexNoise2(tbTexRot * tbQ * 3.9) * 0.30 + tbTexNoise2(tbQ * 8.3 + 9.0) * 0.20;
  float tbMeniscus = smoothstep(0.50, 0.96, tbShore) * smoothstep(0.32, 0.68, tbFroth) * 0.32;
  float tbWhite = tbMeniscus;
  if (uTbFoam > 0.15) {
    tbWhite = max(tbWhite, uTbFoam * smoothstep(0.46, 0.72, tbFroth + 0.12 * tbShore) * (1.0 - 0.35 * tbShore));
  }
  diffuseColor.rgb = mix(uTbDeep, uTbShallow, tbBeer.g * (0.55 + 0.45 * tbShore));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.94, 0.95), tbWhite / max(tbWhite + tbBody * (1.0 - tbWhite), 1e-3));`;

const WATER_LIGHT = /* glsl */ `#include <lights_fragment_end>
  // What is left of the floor shows through. The blending multiplies by the cover, so divide by it here: the
  // reflection and the lines of light must not fade where the water is clear.
  float tbOpen = (1.0 - tbBody) * (1.0 - tbSky) * (1.0 - tbWhite);
  float tbCover = 1.0 - tbOpen;
  vec3 tbLamp = reflectedLight.directDiffuse / max(material.diffuseContribution, vec3(1e-3));
  float tbMilk = (1.0 - (1.0 - tbBody) * (1.0 - tbWhite)) * (1.0 - tbSky);
  // The lines take the colour of the floor that they fall on (bronze basins by default in world mode).
  vec3 tbLine = max(tbNet - 1.3, 0.0);
  reflectedLight.directDiffuse = (reflectedLight.directDiffuse * tbMilk * (0.75 + 0.25 * tbNet.g)
    + tbLamp * uTbFloor * tbLine * tbLine * 0.18 * tbOpen) / tbCover;
  reflectedLight.indirectDiffuse *= tbMilk / tbCover;
  reflectedLight.directSpecular /= tbCover;
  reflectedLight.indirectSpecular *= 2.2 / tbCover;
  diffuseColor.a = tbCover;`;

/**
 * Clear flowing water. Uses MeshStandardMaterial at runtime (custom Schlick Fresnel in
 * WATER_SURFACE replaces physical IOR, avoiding the heavier physical shader permutation)
 * while preserving the exported return type for callers.
 */
export function createPropheticWaterMaterial(
  options: PropheticWaterOptions = {},
): AnimatedMaterial<THREE.MeshPhysicalMaterial> {
  const {
    mapping = 'uv', scale = [6, 6], flow = [0, 0.12], ripple = 0.32, foam = 0.12,
    deepColor = '#0c5f6b', shallowColor = '#7fd8d4', clarity = 0.58,
    doubleSide = true, noPointLights = true, floorColor,
  } = options;
  const pool = mapping === 'world';
  const floorVal = floorColor !== undefined
    ? new THREE.Color(floorColor)
    : pool
      ? new THREE.Color(0.150, 0.132, 0.090)
      : new THREE.Color(0.120, 0.144, 0.132);
  // A pool has short waves, and even a wide river has none much longer than a metre.
  const fine = Math.max(pool ? 2.3 : 1, 2.2 / Math.max(...scale));
  // Waves drawn out along one axis are less steep along it.
  const steepness = (ripple * (pool ? 0.12 : 0.29)) / Math.max(...scale);
  const uniforms: Uniforms = {
    uTbTime: { value: 0 },
    uTbScale: { value: new THREE.Vector2(...scale).multiplyScalar(fine) },
    uTbFlow: { value: new THREE.Vector2(...flow) },
    uTbRipple: { value: new THREE.Vector2(...scale).multiplyScalar(steepness) },
    uTbFoam: { value: foam },
    uTbDeep: { value: new THREE.Color(deepColor) },
    uTbShallow: { value: new THREE.Color(shallowColor) },
    uTbFloor: { value: floorVal },
    uTbClarity: { value: clarity },
    uNoise2D: { value: getSharedNoise2D() },
  };
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    // The eye meets the water once. Two passes would draw every pixel twice.
    forceSinglePass: true,
    envMapIntensity: 1.25,
  });
  currents.set(material, pool ? null : Math.abs(flow[0]) > Math.abs(flow[1]) ? 0 : 1);
  material.defines = {
    ...material.defines,
    ...(pool ? { TB_WATER_WORLD: '' } : {}),
    ...(noPointLights ? { TB_NO_POINT_LIGHTS: '' } : {}),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aShore;\nvarying vec3 vTbWorld;\nvarying vec2 vTbUv;\nvarying float vTbShore;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_WORLD_POSITION}
        vTbWorld = tbWorld4.xyz;\n vTbUv = uv;\n vTbShore = clamp(aShore - 1.0, 0.0, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', WATER_COMMON)
      .replace('#include <normal_fragment_maps>', WATER_SURFACE)
      .replace('#include <lights_fragment_end>', WATER_LIGHT);
  };
  material.customProgramCacheKey = () => `tb-water-${mapping}`;
  const demand = new AnimationDemand(material, (elapsed) => { uniforms.uTbTime.value = elapsed; });
  return Object.assign(material, {
    update(elapsed: number) { demand.update(elapsed); },
  }) as unknown as AnimatedMaterial<THREE.MeshPhysicalMaterial>;
}

/** Which way each water material flows over its UVs: 0 along U, 1 along V, and null for a pool. */
const currents = new WeakMap<THREE.Material, 0 | 1 | null>();

/**
 * Tell the water material where the shore is: `aShore` is 2 at the border of a sheet of water and 1 elsewhere. A mesh
 * without it reads as open water, and so does a sheet that has no vertex away from its border. Water that flows on
 * from one sheet into the next has no shore there, so a border across the flow does not count.
 */
export function markShore(geometry: THREE.BufferGeometry, material: THREE.Material): void {
  const flow = currents.get(material);
  if (flow === undefined || geometry.hasAttribute('aShore')) return;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const { index } = geometry;
  // Vertices that share a place are one point: a round pool starts and ends at the same one.
  const points = new Map<string, number>();
  const pointOf = Int32Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    if (!points.has(key)) points.set(key, points.size);
    return points.get(key)!;
  });
  // Points that hang together are one sheet. Each names another one of its sheet, or itself.
  const sheet = Int32Array.from({ length: points.size }, (_, i) => i);
  const sheetOf = (point: number): number => {
    while (sheet[point] !== point) point = sheet[point] = sheet[sheet[point]!]!;
    return point;
  };
  const edges = new Map<number, readonly [number, number] | null>();
  const corners = index?.count ?? position.count;
  for (let i = 0; i < corners; i++) {
    const [a, b] = [i, i % 3 === 2 ? i - 2 : i + 1].map((k) => index?.getX(k) ?? k) as [number, number];
    const [p, q] = [pointOf[a]!, pointOf[b]!];
    if (p === q) continue;
    sheet[sheetOf(p)] = sheetOf(q);
    // An edge between two triangles is not on the border.
    const key = Math.min(p, q) * points.size + Math.max(p, q);
    edges.set(key, edges.has(key) ? null : [a, b]);
  }
  const border = new Set<number>();
  for (const edge of edges.values()) {
    if (!edge) continue;
    if (flow !== null) {
      const [a, b] = edge;
      const run = [Math.abs(uv.getX(a) - uv.getX(b)), Math.abs(uv.getY(a) - uv.getY(b))] as const;
      if (run[flow] < run[1 - flow]! * 0.5) continue;
    }
    for (const i of edge) border.add(pointOf[i]!);
  }
  const open = new Set<number>();
  for (let point = 0; point < points.size; point++) if (!border.has(point)) open.add(sheetOf(point));
  const shore = Float32Array.from(pointOf, (point) => (border.has(point) && open.has(sheetOf(point)) ? 2 : 1));
  geometry.setAttribute('aShore', new THREE.BufferAttribute(shore, 1));
}

// ---------------------------------------------------------------------------
// Volumetric light shafts
// ---------------------------------------------------------------------------

export interface SunbeamMaterialOptions {
  color?: THREE.ColorRepresentation;
  /** Peak added radiance. Default 0.35. */
  strength?: number;
  /** Larger values give softer edges. Default 2.2. */
  softness?: number;
  /** Amount of drifting dust, 0..1. Default 0.5. */
  dust?: number;
}

/**
 * Additive light shaft. Use with `createSunbeamGeometry`: it reads UV.y as the
 * distance along the shaft (0 at the source, 1 at the far end).
 */
export function createVolumetricSunbeamMaterial(
  options: SunbeamMaterialOptions = {},
): AnimatedMaterial<THREE.ShaderMaterial> {
  const { color = '#ffdf9e', strength = 0.35, softness = 2.2, dust = 0.5 } = options;
  const material = new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    side: THREE.FrontSide,
    uniforms: {
      ...SHARED_PARTICLE_DEPTH,
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
      uSoftness: { value: softness },
      uDust: { value: dust },
      uSeed: { value: 0 },
      uNoise2D: { value: getSharedNoise2D() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying float vAlong;
      void main() {
        vAlong = uv.y;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vAxis = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_PARTICLE_CONTACT}
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying float vAlong;
      uniform float uTime, uStrength, uSoftness, uDust, uSeed;
      uniform vec3 uColor;
      ${GLSL_SAMPLE_NOISE_2D}
      void main() {
        vec3 v = normalize(cameraPosition - vWorld);
        // Angle measured around the shaft, so the edge is equally soft from any height.
        vec3 vPerp = v - vAxis * dot(v, vAxis);
        float len = length(vPerp);
        float facing = abs(dot(normalize(vNormalW), vPerp / max(len, 1e-3)));
        float soft = pow(facing, uSoftness) * smoothstep(0.02, 0.30, len);
        float along = smoothstep(0.0, 0.10, vAlong) * pow(max(1.0 - vAlong, 0.0), 0.9);
        float nearFade = smoothstep(0.3, 5.0, distance(cameraPosition, vWorld));
        float shaft = uStrength * 1.35 * soft * along * nearFade;
        // The shaft only adds light, so its alpha is 0. Test the most light it could add (2.365 is the top of the dust
        // noise) before reading noise or depth. Courtyard shafts peak near 0.1, so the limit is far below 0.004.
        if (shaft * mix(1.0, 2.365, uDust) * max(uColor.r, max(uColor.g, uColor.b)) < 0.001) discard;
        // 2 single-tap 3D noise lookups instead of 2× tbFbm3 (64 hashes/frag).
        float streak = tbTexNoise3(vec3(vWorld.xz * 0.42, uSeed * 7.0) + vAxis * uTime * 0.02);
        float motes = tbTexNoise3(vWorld * 1.45 + vec3(uTime * 0.05, -uTime * 0.03, uTime * 0.04));
        float air = mix(1.0, 0.35 + 1.3 * streak * (0.45 + 1.1 * motes), uDust);
        // FrontSide draws half as many fragments as DoubleSide; 1.35× preserves visual luminance.
        gl_FragColor = vec4(uColor * shaft * air, 0.0) * tbParticleContact(0.85);
        ${FRAGMENT_OUTPUT}
      }`,
  });
  const demand = new AnimationDemand(material, (elapsed) => { material.uniforms.uTime!.value = elapsed; });
  return Object.assign(material, {
    update(elapsed: number) { demand.update(elapsed); },
  });
}

/**
 * Open cone that starts at the origin and runs along -Y for `length` metres.
 * `flatten` squeezes it across Z, for tall, narrow windows.
 */
export function createSunbeamGeometry(
  length: number, radiusStart: number, radiusEnd: number, flatten = 1,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radiusStart, radiusEnd, length, 36, 1, true);
  g.translate(0, -length / 2, 0);
  g.scale(1, 1, flatten);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}

// Herodian drafted-margin retaining-wall ashlar shader lives in `./herodianAshlarShader.ts` (lazy-loaded with
// `existingPlatform.ts` and `tslShaders.ts` so it adds 0 B to the startup bundle).

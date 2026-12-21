/**
 * Shared lazy AAA sculpted head, beard, and headwear upgrade manager for
 * `kohanim.ts` (25 Kohanim, Kohen Gadol & 10 Levi'im) and `humanFigures.ts`
 * (all 308 3D stories and interactive playthroughs).
 *
 * - Strictly zero startup bytes: loads only when `setQuality('high' | 'ultra')` is active
 *   (`high` -> `'lite'`, `ultra` -> `'hd'`; `ultra_low`/`low`/`medium` -> `null`).
 * - Each manager holds its models through its own `createHeroAssetScope()` from `src/engine/assetLibrary.ts` and its
 *   skin textures through a shared pool, so closing a story never frees what the Kohanim still wear.
 * - At most `STORY_HEAD_CAP` story heads are sculpted at a time: the ones nearest to the camera, speakers first.
 *   The Kohanim and Levi'im are not counted and never swapped out.
 * - Strictly `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, zero second WebGL context.
 * - Clean disposal of all cloned materials, textures, and asset refs.
 */
import * as THREE from 'three';
import { createHeroAssetScope, type HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';
import { SHARED_DETAIL_MAPS } from '../materials/shaders';

export type SculptedHeadModel =
  | 'human_head_male_sculpt'
  | 'human_head_woman_sculpt'
  | 'human_head_child_sculpt';

export type SculptedHeadSkin =
  | 'kohen'
  | 'gadol'
  | 'ashkenazi'
  | 'sephardi'
  | 'teimani'
  | 'ethiopian'
  | 'elder'
  | 'woman';

export type SculptedHeadRole =
  | 'kohen'
  | 'kohen_gadol'
  | 'levi'
  | 'story_man'
  | 'story_woman'
  | 'story_child';

export interface SculptedHeadTarget {
  /** Bone or Object3D anchored at the head joint (skull pivot). */
  readonly parent: THREE.Object3D;
  readonly model: SculptedHeadModel;
  readonly role: SculptedHeadRole;
  readonly skin: SculptedHeadSkin;
  /** Beard GLB basename (e.g. `'beard_full_sculpt'`) or `'none'` (strictly `'none'` for women & children). */
  readonly beard: string;
  /** Headwear GLB basename (e.g. `'headwear_migbaat_sculpt'`) or `'none'` to preserve procedural crown/etc. */
  readonly headwear: string;
  readonly hairRgb: readonly [number, number, number];
  readonly skinRgb?: readonly [number, number, number];
  /** Offset from `parent` origin to MakeHuman `joint-head` (meters). */
  readonly offset?: readonly [number, number, number];
  /** Uniform scale applied to the head + beard + headwear cluster (default `1.0`). */
  readonly scale?: number;
  /** Non-uniform skull proportion multiplier (optional, defaults to `[1, 1, 1]`). */
  readonly skullScale?: readonly [number, number, number];
  /** Seat of the headwear: metres to raise it, and a scale of its height (defaults `0` and `1`). */
  readonly headwearFit?: { readonly lift: number; readonly scaleY: number };
  readonly seed: number;
  /** Read in every update, so the owner may change it while the figure speaks. */
  isSpeaker?: boolean;
  /** Called whenever sculpted overlay becomes active (`true`) or falls back to procedural (`false`). */
  readonly onActiveChange?: (active: boolean) => void;
}

/** A story figure and what the distance cap knows about it. */
interface StoryHead {
  readonly target: SculptedHeadTarget;
  /** One of the at most `STORY_HEAD_CAP` heads that are sculpted, or whose models are on the way. */
  wanted: boolean;
  /** The world matrix of its parent has been computed since it came into the scene. */
  placed: boolean;
  /** Updates in a row that found it outside of the scene. */
  orphanUpdates: number;
  /** Lowest first. */
  rank: number;
}

interface AttachedHead {
  readonly target: SculptedHeadTarget;
  readonly root: THREE.Group;
  readonly headMesh?: THREE.Mesh;
  readonly eyeL?: THREE.Object3D;
  readonly eyeR?: THREE.Object3D;
  readonly eyeLRest?: THREE.Quaternion;
  readonly eyeRRest?: THREE.Quaternion;
  readonly blinkIdx?: number;
  readonly smileIdx?: number;
  readonly talkIdx?: number;
  readonly browIdx?: number;
  readonly clonedMaterials: THREE.Material[];
  readonly skinMat?: THREE.MeshStandardMaterial;
  readonly defaultFaceMap: THREE.Texture | null;
}

export interface SculptedHeadManager {
  register(target: SculptedHeadTarget): () => void;
  setQuality(quality: QualityPreset): void;
  /** `camWorldPos` picks which story heads are sculpted. Without it they are taken in the order they came. */
  update(elapsed: number, camWorldPos?: THREE.Vector3): void;
  dispose(): void;
}

const SKIN_FILES: Readonly<Record<SculptedHeadSkin, string>> = {
  kohen: 'mh-skin-kohen',
  gadol: 'mh-skin-gadol',
  ashkenazi: 'mh-skin-ashkenazi',
  sephardi: 'mh-skin-sephardi',
  teimani: 'mh-skin-teimani',
  ethiopian: 'mh-skin-ethiopian',
  elder: 'mh-skin-elder',
  woman: 'mh-skin-woman',
};

/** Most story heads sculpted at once. A gathering of 71 figures must not mount 71 heads. */
const STORY_HEAD_CAP = 10;
/** A story head is sculpted within this distance of the camera, in metres... */
const STORY_HEAD_RANGE_M = 12;
/** ...and goes back to the plain head only beyond this one. */
const STORY_HEAD_KEEP_M = 14;
/** How much nearer a new head must be to take the place of a sculpted one, so that two do not trade places in turn. */
const STORY_HEAD_LEAD_M = 0.75;
/** A story figure that is out of the scene for this many updates is not coming back. */
const STORY_ORPHAN_UPDATES = 120;

const TAU = Math.PI * 2;
const tierForQuality = (q: QualityPreset): HeroAssetTier | null =>
  q === 'ultra' ? 'hd' : q === 'high' ? 'lite' : null;

const hashSeed = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

const isStoryRole = (role: SculptedHeadRole): boolean => role.startsWith('story_');

const DETACHED = 0;
const HIDDEN = 1;
const SHOWN = 2;
/** Whether an object is in a scene, and whether anything above it hides it. */
function standingOf(object: THREE.Object3D): number {
  let shown = true;
  let top = object;
  for (;;) {
    if (!top.visible) shown = false;
    if (!top.parent) break;
    top = top.parent;
  }
  if (!(top as THREE.Scene).isScene) return DETACHED;
  return shown ? SHOWN : HIDDEN;
}

// ---------------------------------------------------------------------------
// Skin textures, shared by every manager
// ---------------------------------------------------------------------------

interface SkinEntry {
  readonly owners: Set<symbol>;
  texture: THREE.Texture | null;
  ready: Promise<THREE.Texture | null>;
}

/** By file name. A texture is freed when the last manager that asked for it lets go. */
const skinPool = new Map<string, SkinEntry>();
let skinLoader: THREE.TextureLoader | undefined;

function acquireSkin(file: string, owner: symbol): Promise<THREE.Texture | null> {
  const known = skinPool.get(file);
  if (known) {
    known.owners.add(owner);
    return known.ready;
  }
  const entry: SkinEntry = { owners: new Set([owner]), texture: null, ready: Promise.resolve(null) };
  skinPool.set(file, entry);
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
  skinLoader ??= new THREE.TextureLoader();
  const loader = skinLoader;
  entry.ready = new Promise((resolve) => {
    loader.load(
      `${base}textures/${file}.webp`,
      (tex) => {
        if (entry.owners.size === 0) {
          // Everyone let go while it loaded.
          skinPool.delete(file);
          tex.dispose();
          resolve(null);
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        entry.texture = tex;
        resolve(tex);
      },
      undefined,
      () => {
        // Not kept, so a later head tries again.
        skinPool.delete(file);
        resolve(null);
      },
    );
  });
  return entry.ready;
}

function releaseSkins(owner: symbol): void {
  for (const [file, entry] of skinPool) {
    if (!entry.owners.delete(owner) || entry.owners.size > 0 || !entry.texture) continue;
    skinPool.delete(file);
    entry.texture.dispose();
  }
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/**
 * Attach hero skin SSS wrap + crimson-amber scatter + backlit translucency + pore micro-normal.
 * `sculptedHumanLoader.ts` uses it too: three.js keys a WebGL program by `customProgramCacheKey`, so one key must
 * always stand for one shader text. The same key selects the WebGPU version in `tslShaders.ts`.
 */
export function attachHeroSkinSSS(mat: THREE.MeshStandardMaterial): void {
  mat.side = THREE.FrontSide;
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTbSkinMicro = SHARED_DETAIL_MAPS.skinMicroNormal;
    shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
    const physChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
      {
        float tbRawNL = dot( geometryNormal, directLight.direction );
        float tbWrap = max( 0.0, ( tbRawNL + 0.38 ) / 1.38 );
        float tbBand = smoothstep( -0.28, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.38, tbRawNL ) );
        float tbExtra = max( 0.0, tbWrap - dotNL );
        float tbBack = pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 3.0 );
        reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.92, 0.36, 0.20 ) * ( tbBand * 0.24 + tbExtra * 0.30 ) + vec3( 0.95, 0.32, 0.16 ) * ( tbBack * 0.16 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
      }`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uTbSkinMicro;\nuniform float uTbDetailReady;')
      .replace('#include <lights_physical_pars_fragment>', physChunk)
      .replace('#include <normal_fragment_maps>', /* glsl */ `${THREE.ShaderChunk.normal_fragment_maps}
        #ifdef USE_NORMALMAP_TANGENTSPACE
          if (uTbDetailReady > 0.5) {
            float tbFade = 1.0 - smoothstep(0.4, 4.5, length(vViewPosition));
            if (tbFade > 0.01) {
              vec3 tbSM = texture2D(uTbSkinMicro, vNormalMapUv * 6.0).xyz * 2.0 - 1.0;
              tbSM.xy *= 0.24 * tbFade;
              normal = normalize(normal + tbn[0] * tbSM.x + tbn[1] * tbSM.y);
            }
          }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'hero-skin-sss';
  mat.userData.tsl = { sssWrap: 0.38, sssStrength: 0.24 };
  mat.needsUpdate = true;
}

function attachHairMat(mat: THREE.MeshStandardMaterial): void {
  mat.side = THREE.FrontSide;
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  mat.roughness = Math.max(mat.roughness, 0.72);
}

function attachEyeMat(mat: THREE.MeshStandardMaterial): void {
  mat.side = THREE.FrontSide;
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  mat.roughness = 0.08;
  mat.metalness = 0.04;
}

export function createSculptedHeadManager(): SculptedHeadManager {
  let activeTier: HeroAssetTier | null = null;
  let disposed = false;
  let generation = 0;

  const entries = new Set<SculptedHeadTarget>();
  const storyHeads = new Map<SculptedHeadTarget, StoryHead>();
  const attached = new Map<SculptedHeadTarget, AttachedHead>();
  const assets = createHeroAssetScope();
  const skinOwner = Symbol('sculpted-head-skins');
  const templates = new Map<string, THREE.Group>();
  const loading = new Map<string, Promise<THREE.Group | null>>();
  /** Heads whose models are on the way, by the generation that asked for them. */
  const mounting = new Map<SculptedHeadTarget, number>();
  const whiteColor = new THREE.Color(0xffffff);
  const tmpColor = new THREE.Color();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const tmpQ = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const lastCam = new THREE.Vector3();
  let camKnown = false;
  let selectionQueued = false;
  /** Used again in every update, so that an update makes no arrays. */
  const ranked: StoryHead[] = [];
  const byRank = (a: StoryHead, b: StoryHead): number => a.rank - b.rank;

  const ensureTemplate = (name: string, tier: HeroAssetTier): Promise<THREE.Group | null> => {
    const key = `${tier}:${name}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = loading.get(key);
    if (inflight) return inflight;
    const gen = generation;
    const p: Promise<THREE.Group | null> = assets.load(name, tier).then(
      (group) => {
        if (loading.get(key) === p) loading.delete(key);
        if (disposed || gen !== generation) return null;
        templates.set(key, group);
        return group;
      },
      () => {
        if (loading.get(key) === p) loading.delete(key);
        return null;
      },
    );
    loading.set(key, p);
    return p;
  };

  /** Still registered and, for a story figure, still among the nearest. */
  const isWanted = (target: SculptedHeadTarget): boolean =>
    entries.has(target) && (storyHeads.get(target)?.wanted ?? true);

  const detachOne = (target: SculptedHeadTarget): void => {
    const a = attached.get(target);
    if (!a) return;
    a.root.removeFromParent();
    for (const m of a.clonedMaterials) m.dispose();
    attached.delete(target);
    target.onActiveChange?.(false);
  };

  const mountOne = async (target: SculptedHeadTarget, tier: HeroAssetTier, gen: number): Promise<void> => {
    if (disposed || gen !== generation || !isWanted(target) || mounting.get(target) === gen) return;
    mounting.set(target, gen);
    const isFemaleOrChild = target.model !== 'human_head_male_sculpt';
    const beardName = isFemaleOrChild || target.beard === 'none' ? null : target.beard;
    const hwName = target.headwear === 'none' ? null : target.headwear;

    const [headTpl, beardTpl, hwTpl, skinTex] = await Promise.all([
      ensureTemplate(target.model, tier),
      beardName ? ensureTemplate(beardName, tier) : Promise.resolve(null),
      hwName ? ensureTemplate(hwName, tier) : Promise.resolve(null),
      acquireSkin(SKIN_FILES[target.skin], skinOwner),
    ]);
    if (mounting.get(target) === gen) mounting.delete(target);
    // A story figure may have left the range of the camera while its models loaded.
    if (disposed || gen !== generation || !isWanted(target) || !headTpl) return;
    detachOne(target);

    const root = new THREE.Group();
    root.name = `sculpted-head-${target.role}`;
    const off = target.offset ?? [0, 0, 0];
    root.position.set(off[0], off[1], off[2]);
    const s = target.scale ?? 1.0;
    const ss = target.skullScale ?? [1, 1, 1];
    root.scale.set(s * ss[0], s * ss[1], s * ss[2]);

    const clonedMaterials: THREE.Material[] = [];
    let headMesh: THREE.Mesh | undefined;
    let eyeL: THREE.Object3D | undefined;
    let eyeR: THREE.Object3D | undefined;
    let eyeLRest: THREE.Quaternion | undefined;
    let eyeRRest: THREE.Quaternion | undefined;
    let skinMat: THREE.MeshStandardMaterial | undefined;
    let defaultFaceMap: THREE.Texture | null = null;
    let blinkIdx: number | undefined;
    let smileIdx: number | undefined;
    let talkIdx: number | undefined;
    let browIdx: number | undefined;

    const headClone = headTpl.clone(true);
    headClone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = false;
      node.receiveShadow = true;
      if (node.name.endsWith('_eye_l')) { eyeL = node; eyeLRest = node.quaternion.clone(); }
      else if (node.name.endsWith('_eye_r')) { eyeR = node; eyeRRest = node.quaternion.clone(); }
      if (node.name === 'head_sculpt' && node.morphTargetInfluences?.length) {
        headMesh = node;
        const dict = node.morphTargetDictionary;
        blinkIdx = dict?.blink;
        smileIdx = dict?.smile;
        talkIdx = dict?.talk;
        browIdx = dict?.brow;
        // Apply deterministic subtle heritage cranial morphs
        const s1 = hashSeed(target.seed + 1.3);
        const s2 = hashSeed(target.seed + 4.7);
        const setM = (key: string, v: number): void => {
          const i = dict?.[key];
          if (i !== undefined && i >= 0 && i < node.morphTargetInfluences!.length) {
            node.morphTargetInfluences![i] = v;
          }
        };
        if (target.skin === 'sephardi' || target.skin === 'kohen') {
          setM('face_sephardi', 0.55 + 0.35 * s1);
          setM('face_broad', 0.12 * s2);
        } else if (target.skin === 'teimani') {
          setM('face_teimani', 0.65 + 0.25 * s1);
        } else if (target.skin === 'ethiopian') {
          setM('face_ethiopian', 0.72 + 0.25 * s1);
        } else {
          setM('face_broad', 0.15 + 0.50 * s1);
          setM('face_sephardi', 0.18 * s2);
        }
      }
      const mat = node.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cloned = mat.clone();
        clonedMaterials.push(cloned);
        node.material = cloned;
        if (mat.name === 'skin_mat') {
          skinMat = cloned;
          defaultFaceMap = cloned.map;
          if (skinTex) {
            cloned.map = skinTex;
            cloned.needsUpdate = true;
          }
          attachHeroSkinSSS(cloned);
          if (target.skinRgb) {
            const mix = target.skin === 'ethiopian' || target.skin === 'kohen' || target.skin === 'gadol' ? 0.80 : 0.68;
            tmpColor.setRGB(target.skinRgb[0], target.skinRgb[1], target.skinRgb[2]).lerp(whiteColor, mix);
            cloned.color.copy(tmpColor);
          } else {
            cloned.color.setHex(0xffffff);
          }
        } else if (mat.name === 'eye_cornea_mat') {
          attachEyeMat(cloned);
        } else if (mat.name === 'scalp_hair_mat') {
          attachHairMat(cloned);
          cloned.color.setRGB(
            Math.min(0.75, target.hairRgb[0] * 0.72 + 0.016),
            Math.min(0.72, target.hairRgb[1] * 0.72 + 0.013),
            Math.min(0.68, target.hairRgb[2] * 0.72 + 0.011),
          );
        }
      }
    });
    root.add(headClone);

    if (beardTpl && !isFemaleOrChild) {
      const beardClone = beardTpl.clone(true);
      beardClone.name = `sculpted-beard-${beardName}`;
      beardClone.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.castShadow = false;
        node.receiveShadow = true;
        const mat = node.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          const cloned = mat.clone();
          attachHairMat(cloned);
          cloned.color.setRGB(
            Math.min(1.0, target.hairRgb[0] * 1.45 + 0.032),
            Math.min(1.0, target.hairRgb[1] * 1.45 + 0.026),
            Math.min(1.0, target.hairRgb[2] * 1.45 + 0.022),
          );
          clonedMaterials.push(cloned);
          node.material = cloned;
        }
      });
      root.add(beardClone);
    }

    if (hwTpl) {
      const hwClone = hwTpl.clone(true);
      hwClone.name = `sculpted-hw-${hwName}`;
      if (target.headwearFit) {
        hwClone.position.y += target.headwearFit.lift;
        hwClone.scale.y *= target.headwearFit.scaleY;
      }
      hwClone.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.castShadow = false;
        node.receiveShadow = true;
        const mat = node.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          const cloned = mat.clone();
          cloned.side = THREE.FrontSide;
          cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
          clonedMaterials.push(cloned);
          node.material = cloned;
        }
      });
      root.add(hwClone);
    }

    target.parent.add(root);
    attached.set(target, {
      target, root, headMesh, eyeL, eyeR, eyeLRest, eyeRRest,
      blinkIdx, smileIdx, talkIdx, browIdx, clonedMaterials, skinMat, defaultFaceMap,
    });
    target.onActiveChange?.(true);
  };

  const releaseAll = (): void => {
    for (const target of [...attached.keys()]) detachOne(target);
    for (const head of storyHeads.values()) head.wanted = false;
    templates.clear();
    loading.clear();
    mounting.clear();
    assets.releaseAll();
  };

  const forget = (target: SculptedHeadTarget): void => {
    entries.delete(target);
    storyHeads.delete(target);
    mounting.delete(target);
    detachOne(target);
  };

  /**
   * Choose the story heads to sculpt: shown before hidden, speakers before listeners, near before far.
   * The others go back to their plain heads and stay registered. `inUpdate` is false for the choice made right after
   * figures register, when their stage may not have put them into the scene yet.
   */
  const selectStoryHeads = (inUpdate: boolean): void => {
    ranked.length = 0;
    let order = 0;
    for (const head of storyHeads.values()) {
      const { target } = head;
      const standing = standingOf(target.parent);
      if (standing === DETACHED) {
        head.placed = false;
        if (inUpdate) {
          if (++head.orphanUpdates > STORY_ORPHAN_UPDATES) forget(target);
          continue;
        }
      } else head.orphanUpdates = 0;
      let distance = order++ * 1e-3;
      if (camKnown && standing !== DETACHED) {
        if (!head.placed) {
          target.parent.updateWorldMatrix(true, false);
          head.placed = inUpdate;
        }
        distance = tmpPos.setFromMatrixPosition(target.parent.matrixWorld).distanceTo(lastCam);
        if (distance > (head.wanted ? STORY_HEAD_KEEP_M : STORY_HEAD_RANGE_M)) continue;
      }
      head.rank = distance
        - (head.wanted ? STORY_HEAD_LEAD_M : 0)
        + (target.isSpeaker ? 0 : 1e3)
        + (standing === SHOWN ? 0 : standing === HIDDEN ? 1e4 : 1e5);
      ranked.push(head);
    }
    if (!activeTier) return;
    ranked.sort(byRank);
    if (ranked.length > STORY_HEAD_CAP) ranked.length = STORY_HEAD_CAP;
    // Make room first, so that there are never more than the cap.
    for (const head of storyHeads.values()) {
      if (!head.wanted || ranked.includes(head)) continue;
      head.wanted = false;
      detachOne(head.target);
    }
    for (const head of ranked) {
      if (head.wanted) continue;
      head.wanted = true;
      void mountOne(head.target, activeTier, generation);
    }
  };

  /** A stage registers all of its figures in one go. Choose among them once, when it has finished. */
  const queueStorySelection = (): void => {
    if (selectionQueued) return;
    selectionQueued = true;
    queueMicrotask(() => {
      selectionQueued = false;
      if (!disposed && activeTier) selectStoryHeads(false);
    });
  };

  return {
    register(target) {
      entries.add(target);
      if (isStoryRole(target.role)) {
        storyHeads.set(target, { target, wanted: false, placed: false, orphanUpdates: 0, rank: 0 });
        if (activeTier && !disposed) queueStorySelection();
      } else if (activeTier && !disposed) {
        void mountOne(target, activeTier, generation);
      }
      return () => forget(target);
    },
    setQuality(quality) {
      if (disposed) return;
      const next = tierForQuality(quality);
      if (next === activeTier) return;
      generation += 1;
      releaseAll();
      activeTier = next;
      if (next) {
        for (const target of entries) {
          if (!storyHeads.has(target)) void mountOne(target, next, generation);
        }
        selectStoryHeads(false);
      } else {
        // Both tiers wear the same skins, so these are freed only when no head is sculpted any more.
        releaseSkins(skinOwner);
      }
    },
    update(elapsed, camWorldPos) {
      if (disposed) return;
      if (camWorldPos) {
        lastCam.copy(camWorldPos);
        camKnown = true;
      }
      if (storyHeads.size > 0) selectStoryHeads(true);
      if (!activeTier || attached.size === 0) return;
      for (const a of attached.values()) {
        const seed = hashSeed(a.target.seed);
        const infl = a.headMesh?.morphTargetInfluences;
        if (infl) {
          if (a.blinkIdx !== undefined && a.blinkIdx >= 0 && a.blinkIdx < infl.length) {
            const period = 3.5 + seed * 2.5;
            const tMod = (elapsed + seed * 7.0) % period;
            let blink = 0;
            if (tMod < 0.055) blink = tMod / 0.055;
            else if (tMod < 0.085) blink = 1;
            else if (tMod < 0.15) blink = 1 - (tMod - 0.085) / 0.065;
            else if (seed > 0.72 && tMod > 0.22 && tMod < 0.35) {
              const dt2 = tMod - 0.22;
              blink = dt2 < 0.05 ? dt2 / 0.05 : 1 - (dt2 - 0.05) / 0.08;
            }
            infl[a.blinkIdx] = Math.max(0, Math.min(1, blink));
          }
          if (a.smileIdx !== undefined && a.smileIdx >= 0 && a.smileIdx < infl.length) {
            infl[a.smileIdx] = 0.16 + 0.10 * Math.max(0, Math.sin(elapsed * 0.34 + seed * 8.1));
          }
          if (a.talkIdx !== undefined && a.talkIdx >= 0 && a.talkIdx < infl.length) {
            const isTalk = Boolean(a.target.isSpeaker);
            const gate = 0.5 + 0.5 * Math.sin(elapsed * 0.75 + seed * 6.2);
            const syl = Math.max(0, Math.sin(elapsed * (5.0 + seed * 1.3) + seed * 11.4));
            infl[a.talkIdx] = isTalk ? Math.min(0.42, 0.42 * gate * (0.25 + 0.75 * syl)) : 0;
          }
          if (a.browIdx !== undefined && a.browIdx >= 0 && a.browIdx < infl.length) {
            infl[a.browIdx] = a.target.role === 'kohen_gadol' ? 0.12 + 0.12 * Math.max(0, Math.sin(elapsed * 0.45 + seed * 5.0)) : 0.05;
          }
        }
        const ey = Math.sin(elapsed * 0.58 + seed * TAU) * 0.045;
        const ep = Math.sin(elapsed * 0.41 + seed * 9.3) * 0.022;
        if (a.eyeL && a.eyeLRest) {
          tmpQ.setFromEuler(tmpEuler.set(ep, ey, 0));
          a.eyeL.quaternion.copy(a.eyeLRest).multiply(tmpQ);
        }
        if (a.eyeR && a.eyeRRest) {
          tmpQ.setFromEuler(tmpEuler.set(ep, ey, 0));
          a.eyeR.quaternion.copy(a.eyeRRest).multiply(tmpQ);
        }
      }
    },
    dispose() {
      disposed = true;
      generation += 1;
      releaseAll();
      releaseSkins(skinOwner);
      entries.clear();
      storyHeads.clear();
      ranked.length = 0;
    },
  };
}

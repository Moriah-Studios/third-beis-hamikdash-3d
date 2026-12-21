/**
 * Shared lazy AAA sculpted head, beard, and headwear upgrade manager for
 * `kohanim.ts` (25 Kohanim, Kohen Gadol & 10 Levi'im) and `humanFigures.ts`
 * (all 308 3D stories and interactive playthroughs).
 *
 * - Strictly zero startup bytes: loads only when `setQuality('high' | 'ultra')` is active
 *   (`high` -> `'lite'`, `ultra` -> `'hd'`; `ultra_low`/`low`/`medium` -> `null`).
 * - Reuses `loadHeroAsset()` / `disposeHeroAsset()` from `src/engine/assetLibrary.ts`.
 * - Strictly `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, zero second WebGL context.
 * - Clean disposal of all cloned materials, textures, and asset refs.
 */
import * as THREE from 'three';
import { disposeHeroAsset, loadHeroAsset, type HeroAssetTier } from '../engine/assetLibrary';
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
  readonly seed: number;
  readonly isSpeaker?: boolean;
  /** Called whenever sculpted overlay becomes active (`true`) or falls back to procedural (`false`). */
  readonly onActiveChange?: (active: boolean) => void;
}

interface AttachedHead {
  readonly target: SculptedHeadTarget;
  readonly tier: HeroAssetTier;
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
  readonly ownedAssets: string[];
}

export interface SculptedHeadManager {
  register(target: SculptedHeadTarget): () => void;
  setQuality(quality: QualityPreset): void;
  update(elapsed: number): void;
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

const TAU = Math.PI * 2;
const tierForQuality = (q: QualityPreset): HeroAssetTier | null =>
  q === 'ultra' ? 'hd' : q === 'high' ? 'lite' : null;

const hashSeed = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

function attachSkinSSS(mat: THREE.MeshStandardMaterial): void {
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
        float tbWrap = max( 0.0, ( tbRawNL + 0.36 ) / 1.36 );
        float tbBand = smoothstep( -0.26, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.36, tbRawNL ) );
        float tbExtra = max( 0.0, tbWrap - dotNL );
        reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.90, 0.36, 0.20 ) * ( tbBand * 0.22 + tbExtra * 0.26 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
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
              tbSM.xy *= 0.22 * tbFade;
              normal = normalize(normal + tbn[0] * tbSM.x + tbn[1] * tbSM.y);
            }
          }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'sacred-head-skin-sss';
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
  const attached = new Map<SculptedHeadTarget, AttachedHead>();
  const templates = new Map<string, THREE.Group>();
  const loading = new Map<string, Promise<THREE.Group | null>>();
  const skinTextures = new Map<string, THREE.Texture>();
  const skinPending = new Map<string, Promise<THREE.Texture | null>>();
  const texLoader = new THREE.TextureLoader();
  const whiteColor = new THREE.Color(0xffffff);
  const tmpColor = new THREE.Color();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const tmpQ = new THREE.Quaternion();

  const ensureTemplate = (name: string, tier: HeroAssetTier): Promise<THREE.Group | null> => {
    const key = `${tier}:${name}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = loading.get(key);
    if (inflight) return inflight;
    const p = loadHeroAsset(name, tier)
      .then((group) => {
        loading.delete(key);
        if (disposed || !group) return null;
        templates.set(key, group);
        return group;
      })
      .catch(() => {
        loading.delete(key);
        return null;
      });
    loading.set(key, p);
    return p;
  };

  const ensureSkin = (skin: SculptedHeadSkin): Promise<THREE.Texture | null> => {
    const file = SKIN_FILES[skin];
    const cached = skinTextures.get(file);
    if (cached) return Promise.resolve(cached);
    const inflight = skinPending.get(file);
    if (inflight) return inflight;
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
    const p = new Promise<THREE.Texture | null>((resolve) => {
      texLoader.load(
        `${base}textures/${file}.webp`,
        (tex) => {
          skinPending.delete(file);
          if (disposed) { tex.dispose(); resolve(null); return; }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.flipY = false;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          skinTextures.set(file, tex);
          resolve(tex);
        },
        undefined,
        () => { skinPending.delete(file); resolve(null); },
      );
    });
    skinPending.set(file, p);
    return p;
  };

  const detachOne = (target: SculptedHeadTarget): void => {
    const a = attached.get(target);
    if (!a) return;
    a.root.removeFromParent();
    for (const m of a.clonedMaterials) m.dispose();
    attached.delete(target);
    target.onActiveChange?.(false);
  };

  const mountOne = async (target: SculptedHeadTarget, tier: HeroAssetTier, gen: number): Promise<void> => {
    if (disposed || gen !== generation || !entries.has(target)) return;
    const isFemaleOrChild = target.model !== 'human_head_male_sculpt';
    const beardName = isFemaleOrChild || target.beard === 'none' ? null : target.beard;
    const hwName = target.headwear === 'none' ? null : target.headwear;

    const [headTpl, beardTpl, hwTpl, skinTex] = await Promise.all([
      ensureTemplate(target.model, tier),
      beardName ? ensureTemplate(beardName, tier) : Promise.resolve(null),
      hwName ? ensureTemplate(hwName, tier) : Promise.resolve(null),
      ensureSkin(target.skin),
    ]);
    if (disposed || gen !== generation || !entries.has(target) || !headTpl) return;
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
          attachSkinSSS(cloned);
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
      target, tier, root, headMesh, eyeL, eyeR, eyeLRest, eyeRRest,
      blinkIdx, smileIdx, talkIdx, browIdx, clonedMaterials, skinMat, defaultFaceMap,
      ownedAssets: [target.model, ...(beardName ? [beardName] : []), ...(hwName ? [hwName] : [])],
    });
    target.onActiveChange?.(true);
  };

  const releaseAll = (): void => {
    for (const target of [...attached.keys()]) detachOne(target);
    const seen = new Set<string>();
    for (const key of templates.keys()) {
      if (seen.has(key)) continue;
      seen.add(key);
      const sep = key.indexOf(':');
      if (sep > 0) {
        const tier = key.slice(0, sep) as HeroAssetTier;
        const name = key.slice(sep + 1);
        disposeHeroAsset(name, tier);
      }
    }
    templates.clear();
  };

  return {
    register(target) {
      entries.add(target);
      if (activeTier && !disposed) {
        void mountOne(target, activeTier, generation);
      }
      return () => {
        entries.delete(target);
        detachOne(target);
      };
    },
    setQuality(quality) {
      if (disposed) return;
      const next = tierForQuality(quality);
      if (next === activeTier) return;
      generation += 1;
      releaseAll();
      activeTier = next;
      if (next) {
        const g = generation;
        for (const target of entries) {
          void mountOne(target, next, g);
        }
      }
    },
    update(elapsed) {
      if (!activeTier || attached.size === 0) return;
      const isAttachedToScene = (obj: THREE.Object3D): boolean => {
        let cur: THREE.Object3D = obj;
        while (cur.parent) cur = cur.parent;
        return Boolean((cur as THREE.Scene).isScene);
      };
      for (const a of [...attached.values()]) {
        if (a.target.role.startsWith('story_') && !isAttachedToScene(a.target.parent)) {
          entries.delete(a.target);
          detachOne(a.target);
          continue;
        }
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
      entries.clear();
      for (const tex of skinTextures.values()) tex.dispose();
      skinTextures.clear();
      skinPending.clear();
      loading.clear();
    },
  };
}

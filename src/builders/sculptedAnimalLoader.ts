/**
 * Lazy HD/Lite sculpted animal swapper for Korbanos sequences (`avodahSequences.ts`)
 * and interactive playthroughs (`playthroughWorld.ts`).
 *
 * - Strictly zero startup bytes: loads ONLY on `high` (`lite` GLB) and `ultra` (`hd` GLB).
 * - Preserves procedural crimson *Lashon shel Zehoris* ribbons (`wool`, `ribbon`, `lashon`, `horns_ribbon`, `neck_ribbon`).
 * - Enforces `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, and clean disposal of all cloned materials & hero asset refs.
 */
import * as THREE from 'three';
import { disposeHeroAsset, loadHeroAsset, type HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';

export type SculptedAnimalAsset =
  | 'korban_lamb_sculpt'
  | 'korban_bull_sculpt'
  | 'korban_goat_sculpt'
  | 'korban_dove_sculpt';

export interface SculptedAnimalTarget {
  /** Procedural animal root group (origin at feet y = 0, facing +Z). */
  readonly root: THREE.Group;
  readonly asset: SculptedAnimalAsset;
  readonly scale?: number;
  readonly position?: readonly [number, number, number];
  readonly rotationY?: number;
  /** Optional coat multiplier tint (e.g., reddish-chestnut Parah Adumah or cream/spotted sheep). */
  readonly tintHex?: number;
  /** Optional predicate selecting procedural children to keep visible (e.g. crimson Lashon shel Zehoris ribbon & contact shadow). */
  readonly keepVisible?: (child: THREE.Object3D) => boolean;
}

interface AttachedAnimal {
  readonly target: SculptedAnimalTarget;
  readonly overlay: THREE.Group;
  readonly clonedMaterials: THREE.Material[];
  readonly hiddenChildren: THREE.Object3D[];
}

export interface SculptedAnimalManager {
  register(target: SculptedAnimalTarget): () => void;
  setQuality(quality: QualityPreset): void;
  dispose(): void;
}

const PRESERVE_NAME_RE = /wool|ribbon|lashon|shadow|contact|beacon/i;
const tierForQuality = (q: QualityPreset): HeroAssetTier | null =>
  q === 'ultra' ? 'hd' : q === 'high' ? 'lite' : null;

export function createSculptedAnimalManager(): SculptedAnimalManager {
  let activeTier: HeroAssetTier | null = null;
  let disposed = false;
  let generation = 0;

  const entries = new Set<SculptedAnimalTarget>();
  const attached = new Map<SculptedAnimalTarget, AttachedAnimal>();
  const templates = new Map<string, THREE.Group>();
  const inflight = new Map<string, Promise<THREE.Group | null>>();

  const ensureTemplate = (asset: SculptedAnimalAsset, tier: HeroAssetTier): Promise<THREE.Group | null> => {
    const key = `${tier}:${asset}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = inflight.get(key);
    if (pending) return pending;
    const p = loadHeroAsset(asset, tier)
      .then((grp) => {
        inflight.delete(key);
        if (disposed || !grp) return null;
        templates.set(key, grp);
        return grp;
      })
      .catch(() => {
        inflight.delete(key);
        return null;
      });
    inflight.set(key, p);
    return p;
  };

  const detachOne = (target: SculptedAnimalTarget): void => {
    const a = attached.get(target);
    if (!a) return;
    a.overlay.removeFromParent();
    for (const m of a.clonedMaterials) m.dispose();
    for (const ch of a.hiddenChildren) ch.visible = true;
    attached.delete(target);
  };

  const mountOne = async (target: SculptedAnimalTarget, tier: HeroAssetTier, gen: number): Promise<void> => {
    if (disposed || gen !== generation || !entries.has(target)) return;
    const tpl = await ensureTemplate(target.asset, tier);
    if (disposed || gen !== generation || !entries.has(target) || !tpl) return;
    detachOne(target);

    const overlay = tpl.clone(true);
    overlay.name = `sculpted-animal-${target.asset}`;
    if (target.scale !== undefined) overlay.scale.setScalar(target.scale);
    if (target.position) overlay.position.set(target.position[0], target.position[1], target.position[2]);
    if (target.rotationY !== undefined) overlay.rotation.y = target.rotationY;

    const clonedMaterials: THREE.Material[] = [];
    const tint = target.tintHex !== undefined ? new THREE.Color(target.tintHex) : null;
    overlay.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = tier === 'hd';
      node.receiveShadow = true;
      const mat = node.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cloned = mat.clone();
        cloned.side = THREE.FrontSide;
        cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
        if (tint && /coat|fleece|hide|body/i.test(cloned.name)) {
          cloned.color.multiply(tint);
        }
        clonedMaterials.push(cloned);
        node.material = cloned;
      }
    });

    const hiddenChildren: THREE.Object3D[] = [];
    for (const child of target.root.children) {
      if (!child.visible) continue;
      const keep = target.keepVisible
        ? target.keepVisible(child)
        : PRESERVE_NAME_RE.test(child.name);
      if (keep) continue;
      child.visible = false;
      hiddenChildren.push(child);
    }

    target.root.add(overlay);
    attached.set(target, { target, overlay, clonedMaterials, hiddenChildren });
  };

  const releaseAll = (): void => {
    for (const t of [...attached.keys()]) detachOne(t);
    for (const key of templates.keys()) {
      const sep = key.indexOf(':');
      if (sep > 0) {
        disposeHeroAsset(key.slice(sep + 1) as SculptedAnimalAsset, key.slice(0, sep) as HeroAssetTier);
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
        const gen = generation;
        for (const t of entries) void mountOne(t, next, gen);
      }
    },
    dispose() {
      disposed = true;
      generation += 1;
      releaseAll();
      entries.clear();
      inflight.clear();
    },
  };
}

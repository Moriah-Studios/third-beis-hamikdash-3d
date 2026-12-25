/**
 * Runtime texture-swap helper for the Ma'aseh Choshev Shittah (`maasehChoshevWeave`).
 *
 * Strictly uses the repository's vetted matte four-yarn tapestry textures (Shemos 26:1, 31;
 * Yoma 71b–72b — techeiles, argaman, tola'as shani, shesh linen; zero gold thread, zero
 * synthetic or non-Torah iconography):
 *   - `rashi_lion_eagle` (default): Rashi, Gur Aryeh, Mizrachi & Sifsei Chachamim —
 *     two contrasting figures on opposite faces (lion on east/front `parochesTapestry`,
 *     eagle on west/reverse `parochesBackTapestry`).
 *   - `rambam_matched_faces`: Rambam (Hilchos Klei HaMikdash 8:15), Kesef Mishneh,
 *     Mishneh LaMelech & Malbim ("ארי מכאן וארי מכאן") — the same woven keruv figure
 *     visible on both faces (`parochesTapestry`'s vetted lion weave mirrored cleanly onto
 *     `parochesBackTapestry` via lightweight shared-source texture aliases).
 *
 * Zero-cost on default boot: nothing runs or allocates while `mode === 'rashi_lion_eagle'`.
 */
import * as THREE from 'three';
import type { MaasehChoshevWeaveOption } from '../data/shittahDefaults';
import type { MaterialLibrary } from './textures';

interface SavedMaterialSlots {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  normalScaleX: number;
  normalScaleY: number;
  aoMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  metalnessMap: THREE.Texture | null;
  roughness: number;
  metalness: number;
}

const disposedTextures = new WeakSet<THREE.Texture>();
const trackedDisposals = new WeakSet<THREE.Texture>();
const ownedAliases = new Set<THREE.Texture>();
const savedBackByMaterial = new WeakMap<THREE.MeshStandardMaterial, SavedMaterialSlots>();
const overriddenMaterials = new Set<THREE.MeshStandardMaterial>();
const matDisposeCleanups = new WeakMap<THREE.MeshStandardMaterial, () => void>();
let activeMode: MaasehChoshevWeaveOption = 'rashi_lion_eagle';

function trackTextureDisposal(tex: THREE.Texture | null | undefined): void {
  if (!tex || trackedDisposals.has(tex)) return;
  trackedDisposals.add(tex);
  const onDispose = (): void => {
    disposedTextures.add(tex);
    ownedAliases.delete(tex);
    tex.removeEventListener('dispose', onDispose);
  };
  tex.addEventListener('dispose', onDispose);
}

/**
 * Guard against attaching a disposed texture or a closed/zero-width ImageBitmap/image
 * (for example after a failed quality reload or context eviction).
 */
export function isTextureUsable(tex: THREE.Texture | null | undefined): tex is THREE.Texture {
  if (!tex || disposedTextures.has(tex)) return false;
  const img = tex.image as
    | { width?: number; height?: number; naturalWidth?: number; data?: ArrayLike<number> }
    | null
    | undefined;
  if (img === null || img === undefined) {
    const mipmaps = (tex as THREE.CompressedTexture).mipmaps;
    return Array.isArray(mipmaps) && mipmaps.length > 0;
  }
  if (typeof img.naturalWidth === 'number' && img.naturalWidth === 0) return false;
  if (typeof img.width === 'number' && img.width <= 0) return false;
  if (typeof img.height === 'number' && img.height <= 0) return false;
  if (img.data !== undefined && img.data.length === 0) return false;
  return true;
}

function isOwnedAlias(tex: THREE.Texture | null | undefined): boolean {
  return Boolean(tex && ownedAliases.has(tex));
}

function makeAlias(
  source: THREE.Texture | null | undefined,
  suffix: string,
  aliasBySource: Map<THREE.Texture, THREE.Texture>,
): THREE.Texture | null {
  if (!isTextureUsable(source)) return null;
  const existing = aliasBySource.get(source);
  if (existing) return existing;
  const alias = source.clone();
  alias.name = `${source.name || 'paroches'}-${suffix}`;
  // Preserve exact shared backing image/source with zero extra pixel allocation;
  // disposing this wrapper never disposes `source` or closes `source.image`.
  alias.needsUpdate = true;
  ownedAliases.add(alias);
  trackTextureDisposal(alias);
  aliasBySource.set(source, alias);
  return alias;
}

function disposeOwnedAliases(): void {
  for (const tex of [...ownedAliases]) {
    ownedAliases.delete(tex);
    tex.dispose();
  }
}

function trackMaterialDisposal(mat: THREE.MeshStandardMaterial): void {
  if (matDisposeCleanups.has(mat)) return;
  const onDispose = (): void => {
    overriddenMaterials.delete(mat);
    mat.removeEventListener('dispose', onDispose);
    matDisposeCleanups.delete(mat);
  };
  mat.addEventListener('dispose', onDispose);
  matDisposeCleanups.set(mat, () => {
    mat.removeEventListener('dispose', onDispose);
    matDisposeCleanups.delete(mat);
  });
}

function disposeSupersededSaved(
  prevSaved: SavedMaterialSlots | undefined,
  keep: Set<THREE.Texture | null>,
): void {
  if (!prevSaved) return;
  const stale = new Set<THREE.Texture>();
  for (const tex of [prevSaved.map, prevSaved.normalMap, prevSaved.aoMap, prevSaved.roughnessMap, prevSaved.metalnessMap]) {
    if (tex && !keep.has(tex) && !disposedTextures.has(tex) && !isOwnedAlias(tex)) {
      stale.add(tex);
    }
  }
  for (const tex of stale) tex.dispose();
}

function captureOriginalBack(back: THREE.MeshStandardMaterial, front: THREE.MeshStandardMaterial): void {
  // Refresh the saved original whenever `back.map` holds a non-alias texture
  // (e.g. after loadInteriorPhotos / reloadPhotorealisticTextures upgraded it to eagle HD).
  if (!isOwnedAlias(back.map)) {
    const prevSaved = overriddenMaterials.has(back) ? savedBackByMaterial.get(back) : undefined;
    const slots: SavedMaterialSlots = {
      map: isTextureUsable(back.map) ? back.map : null,
      normalMap: isTextureUsable(back.normalMap) ? back.normalMap : null,
      normalScaleX: back.normalScale.x,
      normalScaleY: back.normalScale.y,
      aoMap: isTextureUsable(back.aoMap) ? back.aoMap : null,
      roughnessMap: isTextureUsable(back.roughnessMap) ? back.roughnessMap : null,
      metalnessMap: isTextureUsable(back.metalnessMap) ? back.metalnessMap : null,
      roughness: back.roughness,
      metalness: back.metalness,
    };
    trackTextureDisposal(slots.map);
    trackTextureDisposal(slots.normalMap);
    trackTextureDisposal(slots.aoMap);
    trackTextureDisposal(slots.roughnessMap);
    trackTextureDisposal(slots.metalnessMap);
    savedBackByMaterial.set(back, slots);
    if (prevSaved) {
      // `photoTextures.ts` disposed our aliases on `back` rather than `prevSaved`; release superseded eagle maps cleanly.
      const keep = new Set<THREE.Texture | null>([
        slots.map, slots.normalMap, slots.aoMap, slots.roughnessMap, slots.metalnessMap,
        front.map, front.normalMap, front.aoMap, front.roughnessMap, front.metalnessMap,
      ]);
      disposeSupersededSaved(prevSaved, keep);
    }
  }
}

function restoreBackMaterial(back: THREE.MeshStandardMaterial, front?: THREE.MeshStandardMaterial): void {
  const saved = savedBackByMaterial.get(back);
  if (!saved) {
    overriddenMaterials.delete(back);
    matDisposeCleanups.get(back)?.();
    return;
  }
  const restoreSlot = (
    current: THREE.Texture | null,
    original: THREE.Texture | null,
  ): THREE.Texture | null => {
    if (!isOwnedAlias(current)) {
      return isTextureUsable(current) ? current : (isTextureUsable(original) ? original : null);
    }
    return isTextureUsable(original) ? original : null;
  };
  back.map = restoreSlot(back.map, saved.map);
  back.normalMap = restoreSlot(back.normalMap, saved.normalMap);
  back.normalScale.set(saved.normalScaleX, saved.normalScaleY);
  back.aoMap = restoreSlot(back.aoMap, saved.aoMap);
  back.roughnessMap = restoreSlot(back.roughnessMap, saved.roughnessMap);
  back.metalnessMap = restoreSlot(back.metalnessMap, saved.metalnessMap);
  back.roughness = saved.roughness;
  back.metalness = saved.metalness;
  back.needsUpdate = true;
  const keep = new Set<THREE.Texture | null>([
    back.map, back.normalMap, back.aoMap, back.roughnessMap, back.metalnessMap,
    front?.map ?? null, front?.normalMap ?? null, front?.aoMap ?? null,
    front?.roughnessMap ?? null, front?.metalnessMap ?? null,
  ]);
  disposeSupersededSaved(saved, keep);
  overriddenMaterials.delete(back);
  matDisposeCleanups.get(back)?.();
}

/**
 * Apply the selected Ma'aseh Choshev Shittah on the Paroches (`parochesBackTapestry`
 * relative to `parochesTapestry`).
 *
 * - `'rashi_lion_eagle'`: preserves/restores opposite-face lion (east) and eagle (west).
 *   Zero-cost no-op on default boot when nothing has been overridden.
 * - `'rambam_matched_faces'`: mirrors `parochesTapestry`'s vetted matte four-yarn lion
 *   weave (`paroches-lion-v4` map + normal + ORM) onto `parochesBackTapestry` so both
 *   faces of the Paroches display the same woven keruv figure ("ארי מכאן וארי מכאן").
 *
 * The `root` parameter is kept for caller signature stability; `era-yerios` is a single
 * double-sided canopy sheet and stays untouched.
 */
export function applyMaasehChoshevWeave(
  _root: THREE.Object3D,
  materials: MaterialLibrary,
  mode: MaasehChoshevWeaveOption,
): void {
  activeMode = mode;
  const front = materials.parochesTapestry;
  const back = materials.parochesBackTapestry;

  if (mode === 'rashi_lion_eagle') {
    if (overriddenMaterials.size === 0 && ownedAliases.size === 0) return;
    restoreBackMaterial(back, front);
    for (const mat of [...overriddenMaterials]) restoreBackMaterial(mat, front);
    disposeOwnedAliases();
    return;
  }

  // Snapshot the authentic eagle reverse face before mirroring the lion front face.
  captureOriginalBack(back, front);

  // Guard: if `front.map` is not yet usable (e.g. failed load), avoid clobbering with a broken map.
  if (!isTextureUsable(front.map)) {
    return;
  }

  // If already mirroring the exact same live front sources, avoid unnecessary alias churn.
  if (
    isOwnedAlias(back.map)
    && isTextureUsable(back.map)
    && back.map.source === front.map.source
    && (front.normalMap ? (isOwnedAlias(back.normalMap) && isTextureUsable(back.normalMap) && back.normalMap.source === front.normalMap.source) : back.normalMap === null)
    && (front.aoMap ? (isOwnedAlias(back.aoMap) && isTextureUsable(back.aoMap) && back.aoMap.source === front.aoMap.source) : back.aoMap === null)
    && (front.roughnessMap ? (isOwnedAlias(back.roughnessMap) && isTextureUsable(back.roughnessMap) && back.roughnessMap.source === front.roughnessMap.source) : back.roughnessMap === null)
    && (front.metalnessMap ? (isOwnedAlias(back.metalnessMap) && isTextureUsable(back.metalnessMap) && back.metalnessMap.source === front.metalnessMap.source) : back.metalnessMap === null)
  ) {
    return;
  }

  // Create fresh aliases first, rebind `back`, then dispose any previous aliases (swap-then-dispose).
  const prevAliases = [...ownedAliases];
  const aliasBySource = new Map<THREE.Texture, THREE.Texture>();
  const nextMap = makeAlias(front.map, 'rambam-matched', aliasBySource);
  const nextNormal = makeAlias(front.normalMap, 'rambam-matched-norm', aliasBySource);
  const nextAo = makeAlias(front.aoMap, 'rambam-matched-ao', aliasBySource);
  const nextRough = makeAlias(front.roughnessMap, 'rambam-matched-rough', aliasBySource);
  const nextMetal = makeAlias(front.metalnessMap, 'rambam-matched-metal', aliasBySource);

  back.map = nextMap;
  back.normalMap = nextNormal;
  back.normalScale.copy(front.normalScale);
  back.aoMap = nextAo;
  back.roughnessMap = nextRough;
  back.metalnessMap = nextMetal;
  back.roughness = front.roughness;
  back.metalness = 0; // Strictly four matte yarns without gold thread (Yoma 71b–72b).
  back.needsUpdate = true;

  overriddenMaterials.add(back);
  trackMaterialDisposal(back);

  for (const oldAlias of prevAliases) {
    ownedAliases.delete(oldAlias);
    oldAlias.dispose();
  }
}

/** Current applied Ma'aseh Choshev weave mode. */
export function getActiveMaasehChoshevWeave(): MaasehChoshevWeaveOption {
  return activeMode;
}

/**
 * Restore any still-overridden Paroches material to its original reverse face and dispose
 * all lightweight alias wrappers cleanly (zero GPU leaks on teardown).
 */
export function disposeMaasehChoshevTextures(): void {
  for (const mat of [...overriddenMaterials]) restoreBackMaterial(mat);
  overriddenMaterials.clear();
  disposeOwnedAliases();
  activeMode = 'rashi_lion_eagle';
}

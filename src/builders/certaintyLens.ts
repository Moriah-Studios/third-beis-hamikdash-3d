import * as THREE from 'three';
import { sourceIdOf } from '../engine/sourceTags';
import { CERTAINTY_META, getSourceCertainty } from '../data/certainty';
import type { CertaintyLevel } from '../data/certainty';
import { baseLang, getLocaleCertainty, getLocaleContent, t, type Lang } from '../data/i18n';

/** One bucket for each level of certainty. */
export type EpistemicBucket = CertaintyLevel;

export interface CertaintyLensController {
  readonly active: boolean;
  setActive(on: boolean, roots?: readonly THREE.Object3D[]): void;
  setLanguage(lang: Lang): void;
  refresh(roots: readonly THREE.Object3D[]): void;
  dismiss(): boolean;
  dispose(): void;
}

type TintMode = 'normal' | 'focus' | 'dim';

interface BucketSpec {
  readonly color: string;
  readonly en: string;
  readonly he: string;
}

/** The Torah and Chazal come first, then what was dug up, then what the artist supplied. */
const BUCKET_ORDER = Object.keys(CERTAINTY_META) as readonly EpistemicBucket[];

export const BUCKET_SPECS: Readonly<Record<EpistemicBucket, BucketSpec>> = {
  explicit: {
    color: '#52d198',
    en: 'Explicit Torah / Chazal',
    he: 'מפורש בתורה ובחז״ל',
  },
  derived: {
    color: '#59b3f0',
    en: 'Calculated from Measures',
    he: 'מחושב מן המידות',
  },
  locked: {
    color: '#f0be59',
    en: 'Halachic Shittah Choice',
    he: 'הכרעה בין שיטות',
  },
  excavated: {
    color: '#f4674a',
    en: 'Excavated (Context Only)',
    he: 'נחשף בחפירה (להקשר בלבד)',
  },
  reconstruction: {
    color: '#b88ee8',
    en: 'Architectural Reconstruction',
    he: 'שחזור אדריכלי',
  },
};

const BUCKET_COLORS: Readonly<Record<EpistemicBucket, THREE.Color>> = {
  explicit: new THREE.Color(BUCKET_SPECS.explicit.color),
  derived: new THREE.Color(BUCKET_SPECS.derived.color),
  locked: new THREE.Color(BUCKET_SPECS.locked.color),
  excavated: new THREE.Color(BUCKET_SPECS.excavated.color),
  reconstruction: new THREE.Color(BUCKET_SPECS.reconstruction.color),
};

const DIM_COLOR = new THREE.Color('#3a3d42');

const COPY = {
  en: {
    title: 'Source Certainty',
    legendLabel: 'Source certainty legend',
    hintIdle: 'Choose a category to isolate it',
    hintFiltered: 'Showing:',
    showAll: 'All',
  },
  he: {
    title: 'ודאות המקורות',
    legendLabel: 'מקרא ודאות המקורות',
    hintIdle: 'בחרו קטגוריה לסינון',
    hintFiltered: 'מוצג:',
    showAll: 'הכל',
  },
} as const;

const STYLE_ATTR = 'data-vc-certainty-lens';
const STYLE_CSS = `
.vc-legend.vc-certainty[hidden] { display: none; }
.vc-legend.vc-certainty {
  position: fixed;
  z-index: var(--z-kedushah, 30);
  /* Beside the rail of buttons, never over it. placeLegend() sets the shift, the ceiling and the room, to keep clear of the map. */
  --vc-top: max(92px, calc(env(safe-area-inset-top) + 84px));
  --vc-beside: calc(var(--hud-edge, 12px) + var(--hud-rail-w, 78px) + 10px);
  inset-inline-end: calc(var(--vc-beside) + var(--vc-shift, 0px));
  top: max(var(--vc-top), var(--vc-ceiling, 0px));
  bottom: auto;
  width: min(17.5rem, calc(100vw - 24px));
  max-height: var(--vc-room, calc(100vh - 38px - var(--vc-top)));
  max-height: var(--vc-room, calc(100dvh - 38px - var(--vc-top)));
  overflow: auto;
  overscroll-behavior: contain;
  pointer-events: auto;
  padding: 10px 11px 8px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, .3));
  border-radius: 10px;
  background: linear-gradient(125deg, rgba(36, 30, 23, .96), rgba(12, 13, 18, .94));
  box-shadow: 0 8px 30px rgba(0, 0, 0, .32);
  color: var(--hud-ivory, #f3ede2);
  font: 400 .8rem/1.38 var(--font-ui, system-ui, sans-serif);
  text-align: start;
}
/* Below the Horizon Compass while it shows. */
body:has(.vc-horizon-compass:not([hidden])) .vc-legend.vc-certainty { --vc-top: calc(max(88px, env(safe-area-inset-top) + 78px) + 56px); }
body:has(.vc-horizon-compass:not([hidden])):has(.hud[data-camera="explore"][data-mode="full"]) .vc-legend.vc-certainty { --vc-top: calc(max(10px, env(safe-area-inset-top, 0px)) + 152px + var(--hud-vv-top, 0px)); }
/* Beside the open drawer, as the map is. The wide drawer leaves no room. */
body:has(.hud.has-drawer) .vc-legend.vc-certainty {
  --vc-beside: calc(var(--hud-edge, 12px) + var(--hud-rail-w, 78px) + var(--hud-drawer, 430px) + 16px);
}
body:has(.hud.has-wide-drawer.has-drawer) .vc-legend.vc-certainty,
.vc-legend.vc-certainty.has-no-room { visibility: hidden; }
.vc-legend.vc-certainty:lang(he),
.vc-legend.vc-certainty:lang(yi) {
  font-family: var(--font-hebrew, var(--font-ui, system-ui, sans-serif));
  font-size: .88rem;
}
.vc-legend.vc-certainty .vc-certainty-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.vc-legend.vc-certainty .vc-certainty-title {
  flex: 1;
  margin: 0;
  font-size: .84rem;
  font-weight: 600;
  color: var(--hud-gold, #e0be5a);
}
.vc-legend.vc-certainty:lang(he) .vc-certainty-title,
.vc-legend.vc-certainty:lang(yi) .vc-certainty-title {
  font-size: .95rem;
}
.vc-legend.vc-certainty :is(.vc-certainty-reset, .vc-certainty-close) {
  flex: none;
  min-height: 26px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, .28));
  border-radius: 999px;
  background: rgba(255, 255, 255, .05);
  color: var(--hud-ivory, #f3ede2);
  font: inherit;
  font-size: 0.75rem;
  line-height: 1;
  padding: 4px 9px;
  cursor: pointer;
}
.vc-legend.vc-certainty .vc-certainty-reset[aria-pressed='true'] {
  border-color: var(--hud-gold, #e0be5a);
  background: rgba(224, 190, 90, .16);
}
.vc-legend.vc-certainty .vc-certainty-close {
  display: grid;
  place-items: center;
  width: 26px;
  padding: 0;
  font-size: 1rem;
}
.vc-legend.vc-certainty :is(.vc-certainty-reset, .vc-certainty-close):is(:hover, :focus-visible) {
  border-color: var(--hud-gold, #e0be5a);
  color: #fff;
}
.vc-legend.vc-certainty button:focus-visible {
  outline: 2px solid var(--hud-gold, #e0be5a);
  outline-offset: 1px;
}
.vc-legend.vc-certainty .vc-certainty-hint {
  margin: 0 0 8px;
  font-size: 0.75rem;
  color: var(--hud-dim, rgba(243, 237, 226, .68));
}
.vc-legend.vc-certainty .vc-certainty-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.vc-legend.vc-certainty .vc-certainty-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  padding: 5px 8px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 7px;
  background: rgba(255, 255, 255, .035);
  color: var(--hud-ivory, #f3ede2);
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease;
}
.vc-legend.vc-certainty .vc-certainty-pill:hover,
.vc-legend.vc-certainty .vc-certainty-pill:focus-visible {
  border-color: rgba(224, 190, 90, .55);
  background: rgba(255, 255, 255, .08);
}
.vc-legend.vc-certainty .vc-certainty-pill[aria-pressed='true'] {
  border-color: var(--vc-swatch, var(--hud-gold, #e0be5a));
  background: rgba(255, 255, 255, .12);
  font-weight: 600;
}
/* Quieter than the chosen level, but each part still clear to read: no opacity over the whole button. */
.vc-legend.vc-certainty .vc-certainty-pill.is-dimmed :is(.vc-certainty-label, .vc-certainty-count) { color: #aba293; }
.vc-legend.vc-certainty .vc-certainty-pill.is-dimmed .vc-certainty-swatch { background: color-mix(in srgb, var(--vc-swatch) 85%, #17130d); }
.vc-legend.vc-certainty .vc-certainty-swatch {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: var(--vc-swatch);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, .45);
}
.vc-legend.vc-certainty .vc-certainty-label {
  flex: 1;
  min-width: 0;
  hyphens: auto;
  overflow-wrap: anywhere;
}
.vc-legend.vc-certainty .vc-certainty-count {
  flex: none;
  min-width: 2ch;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(0, 0, 0, .35);
  color: var(--hud-dim, rgba(243, 237, 226, .78));
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.vc-legend.vc-certainty .vc-certainty-note {
  margin: 8px 0 0;
  padding-top: 7px;
  border-top: 1px solid var(--hud-hair, rgba(224, 190, 90, .3));
  font-size: 0.75rem;
}
.vc-legend.vc-certainty .vc-certainty-note:empty { display: none; }
.vc-legend.vc-certainty:lang(he) .vc-certainty-note,
.vc-legend.vc-certainty:lang(yi) .vc-certainty-note { font-size: .84rem; }
@media (max-width: 820px) and (min-height: 501px) {
  /* On an upright phone the rail lies along the bottom, with the modes above it. */
  .vc-legend.vc-certainty {
    top: auto;
    bottom: calc(var(--hud-dock-h, 58px) + 70px);
    inset-inline: var(--hud-edge, 12px);
    width: auto;
    max-width: none;
    max-height: min(44vh, var(--vc-room, 100vh));
    max-height: min(44dvh, var(--vc-room, 100vh));
    padding: 9px 10px 8px;
  }
}
@media (max-width: 820px) and (min-height: 501px), (max-height: 500px) {
  .vc-legend.vc-certainty .vc-certainty-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .vc-legend.vc-certainty .vc-certainty-pill { gap: 6px; padding: 5px 6px; }
}
@media (max-height: 500px) {
  /* Clear of the Film / Explore / Walk bar in the opposite corner. */
  .vc-legend.vc-certainty {
    width: var(--vc-width, clamp(15rem, calc(100vw - var(--hud-rail-w, 62px) - 260px), 25rem));
    max-width: none;
    max-height: var(--vc-room, calc(100vh - 8px - var(--vc-top)));
    max-height: var(--vc-room, calc(100dvh - 8px - var(--vc-top)));
  }
}
@media (max-width: 820px), (max-height: 500px) {
  /* On a phone the drawer covers the scene, so the legend waits until it closes. */
  body:has(.hud.has-drawer) .vc-legend.vc-certainty { visibility: hidden; }
}
@media (max-width: 820px), (pointer: coarse) {
  .vc-legend.vc-certainty .vc-certainty-head { min-height: 44px; }
  .vc-legend.vc-certainty .vc-certainty-pill { min-height: 44px; }
  .vc-legend.vc-certainty :is(.vc-certainty-reset, .vc-certainty-close) { min-width: 44px; min-height: 44px; }
}
`;

/** Pixels between the legend and the map, the height the legend asks for, and the least it can be read in. */
const GAP = 8;
const GOOD_ROOM = 340;
const LEAST_ROOM = 130;
/** The bar with Film, Explore and Walk takes this much at the foot of the screen. */
const FOOT = 84;
/** On a phone on its side the legend is between this narrow and this wide. */
const NARROW = 240;
const WIDE = 400;

let styleRefCount = 0;
let styleEl: HTMLStyleElement | null = null;

function retainStyles(): void {
  if (typeof document === 'undefined') return;
  styleRefCount += 1;
  if (styleEl && styleEl.isConnected) return;
  const existing = document.head.querySelector<HTMLStyleElement>(`style[${STYLE_ATTR}]`);
  if (existing) {
    styleEl = existing;
    return;
  }
  const el = document.createElement('style');
  el.setAttribute(STYLE_ATTR, '');
  el.textContent = STYLE_CSS;
  document.head.append(el);
  styleEl = el;
}

function releaseStyles(): void {
  styleRefCount = Math.max(0, styleRefCount - 1);
  if (styleRefCount === 0 && styleEl) {
    styleEl.remove();
    styleEl = null;
  }
}

/**
 * True for a wall or a house that a builder filled in by estimate. `cityErasKit.ts` marks these with `cityLayer`, and
 * `jerusalemCity.ts` with the word "estimated" in the name of the mesh.
 */
function isEstimatedPart(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    if (at.userData.cityLayer === 'estimated' || /(?:^|-)estimated(?:-|$)/.test(at.name)) return true;
    if (at.userData.cityLayer !== undefined || at.userData.sourceId !== undefined) return false;
  }
  return false;
}

/** The bucket of a mesh. An estimated part never takes the colour of the find that it completes. */
export function certaintyBucketOf(object: THREE.Object3D, sourceId = sourceIdOf(object)): EpistemicBucket | null {
  if (!sourceId) return null;
  const { level } = getSourceCertainty(sourceId);
  return level === 'excavated' && isEstimatedPart(object) ? 'reconstruction' : level;
}

/** Some faces of a mesh, in one bucket. `end` is the number of the first face after them. */
export interface CertaintyRun { readonly end: number; readonly bucket: EpistemicBucket | null }

/**
 * The runs of a mesh that a builder joined from the parts of several sources, or null when the mesh has one bucket.
 * Its own source tag names only one of those sources: the first, or the last one that the pointer touched.
 */
export function certaintyRunsOf(mesh: THREE.Mesh): CertaintyRun[] | null {
  const { spans } = mesh as unknown as { spans?: readonly { end: number; source: string }[] };
  if (!spans?.length || Array.isArray(mesh.material) || mesh.geometry.groups.length) return null;
  const inherited = mesh.parent ? sourceIdOf(mesh.parent) : null;
  const runs: CertaintyRun[] = [];
  for (const { end, source } of spans) {
    const bucket = certaintyBucketOf(mesh, source || inherited);
    if (runs.at(-1)?.bucket === bucket) runs.pop();
    runs.push({ end, bucket });
  }
  return runs;
}

function isTintableMaterial(mat: THREE.Material | undefined): mat is THREE.MeshStandardMaterial {
  if (!mat) return false;
  const flags = mat as unknown as {
    isShaderMaterial?: boolean;
    isRawShaderMaterial?: boolean;
    isMeshStandardMaterial?: boolean;
  };
  if (flags.isShaderMaterial || flags.isRawShaderMaterial) return false;
  if (!flags.isMeshStandardMaterial) return false;
  if (mat.transparent && mat.opacity < 0.85) return false;
  return true;
}

const isLevelOfDetail = (object: THREE.Object3D): boolean => (object.parent as THREE.LOD | null)?.isLOD === true;

/** The camera shows one level of detail at a time, so a level counts as visible when the whole does. */
function isHierarchyVisible(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    if (!at.visible && !isLevelOfDetail(at)) return false;
  }
  return true;
}

/** False in the coarser copies of one figure or tree, which wear the tint but add nothing to the count. */
function isCounted(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    if (isLevelOfDetail(at) && (at.parent as THREE.LOD).levels[0]?.object !== at) return false;
  }
  return true;
}

function emptyCounts(): Record<EpistemicBucket, number> {
  return {
    explicit: 0,
    derived: 0,
    locked: 0,
    excavated: 0,
    reconstruction: 0,
  };
}

/** How often the lens looks for parts that joined the scene by themselves, in milliseconds. */
const LOOK_EVERY = 1000;

export interface CertaintyLensHost {
  /** Turn the lens off, from its own button or with Escape. */
  onClose(): void;
  /** What the lens covers now. */
  roots(): readonly THREE.Object3D[];
  /** The lens gave a tint to something that loaded late. The picture has to be drawn again. */
  onNewParts(): void;
}

export function createCertaintyLens(host?: CertaintyLensHost): CertaintyLensController {
  let active = false;
  let disposed = false;
  let lang: Lang = 'en';
  let selectedBucket: EpistemicBucket | null = null;
  let lastRoots: readonly THREE.Object3D[] = [];
  let counts = emptyCounts();
  let isBeside = false;

  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  /** One bucket, or for a joined mesh the bucket of each material slot. */
  const meshBuckets = new Map<THREE.Mesh, EpistemicBucket | (EpistemicBucket | null)[]>();
  const splitGeometries = new Set<THREE.BufferGeometry>();
  const cloneCache = new Map<string, THREE.Material>();

  const events = new AbortController();
  let legend: HTMLDivElement | null = null;
  let titleEl: HTMLParagraphElement | null = null;
  let resetBtn: HTMLButtonElement | null = null;
  let closeBtn: HTMLButtonElement | null = null;
  let hintEl: HTMLParagraphElement | null = null;
  let noteEl: HTMLParagraphElement | null = null;
  const pillButtons = new Map<EpistemicBucket, {
    button: HTMLButtonElement;
    label: HTMLSpanElement;
    count: HTMLSpanElement;
  }>();

  function modeFor(bucket: EpistemicBucket): TintMode {
    if (selectedBucket === null) return 'normal';
    return selectedBucket === bucket ? 'focus' : 'dim';
  }

  function getOrCreateClone(
    orig: THREE.MeshStandardMaterial,
    bucket: EpistemicBucket,
    mode: TintMode,
  ): THREE.Material {
    const key = `${orig.uuid}:${bucket}:${mode}`;
    const cached = cloneCache.get(key);
    if (cached) return cached;

    const clone = orig.clone();
    clone.onBeforeCompile = orig.onBeforeCompile;
    clone.customProgramCacheKey = orig.customProgramCacheKey;
    clone.userData = { ...orig.userData };
    clone.defines = { ...(orig.defines ?? {}), TB_NO_POINT_LIGHTS: '' };

    const bucketColor = BUCKET_COLORS[bucket];
    if (mode === 'normal') {
      clone.color.lerp(bucketColor, 0.42);
      clone.emissive.copy(bucketColor);
      clone.emissiveIntensity = 0.28;
    } else if (mode === 'focus') {
      clone.color.lerp(bucketColor, 0.56);
      clone.emissive.copy(bucketColor);
      clone.emissiveIntensity = 0.42;
    } else {
      clone.color.lerp(DIM_COLOR, 0.62);
      clone.emissive.setHex(0x000000);
      clone.emissiveIntensity = 0;
    }

    cloneCache.set(key, clone);
    return clone;
  }

  function buildTintedMaterial(
    orig: THREE.Material | THREE.Material[],
    bucket: EpistemicBucket | (EpistemicBucket | null)[],
  ): THREE.Material | THREE.Material[] | null {
    if (Array.isArray(bucket)) {
      if (Array.isArray(orig) || !isTintableMaterial(orig)) return null;
      return bucket.map((slot) => (slot ? getOrCreateClone(orig, slot, modeFor(slot)) : orig));
    }
    const mode = modeFor(bucket);
    if (Array.isArray(orig)) {
      let changed = false;
      const next = orig.map((slot) => {
        if (!isTintableMaterial(slot)) return slot;
        changed = true;
        return getOrCreateClone(slot, bucket, mode);
      });
      return changed ? next : null;
    }
    if (!isTintableMaterial(orig)) return null;
    return getOrCreateClone(orig, bucket, mode);
  }

  function restoreAll(): void {
    for (const [mesh, orig] of originals) {
      mesh.material = orig;
    }
    for (const geometry of splitGeometries) geometry.clearGroups();
    splitGeometries.clear();
    originals.clear();
    meshBuckets.clear();
    for (const cloned of cloneCache.values()) {
      cloned.dispose();
    }
    cloneCache.clear();
    counts = emptyCounts();
  }

  function applyFilterModes(): void {
    for (const [mesh, orig] of originals) {
      const bucket = meshBuckets.get(mesh);
      if (!bucket) continue;
      const next = buildTintedMaterial(orig, bucket);
      if (next !== null) {
        mesh.material = next;
      }
    }
  }

  /** Each run gets the material slot of its bucket. The faces keep their numbers, so a click still finds its source. */
  function splitFaces(geometry: THREE.BufferGeometry, runs: readonly CertaintyRun[], slots: readonly (EpistemicBucket | null)[]): void {
    let from = 0;
    for (const { end, bucket } of runs) {
      geometry.addGroup(from * 3, (end - from) * 3, slots.indexOf(bucket));
      from = end;
    }
    splitGeometries.add(geometry);
  }

  function tint(mesh: THREE.Mesh): void {
    const runs = certaintyRunsOf(mesh);
    const slots = runs && [...new Set(runs.map((run) => run.bucket))];
    const bucket = !slots ? certaintyBucketOf(mesh) : slots.length > 1 ? slots : slots[0]!;
    if (!bucket) return;

    const orig = mesh.material;
    const next = buildTintedMaterial(orig, bucket);
    if (next === null) return;

    if (runs && Array.isArray(bucket)) splitFaces(mesh.geometry, runs, bucket);
    originals.set(mesh, orig);
    meshBuckets.set(mesh, bucket);
    mesh.material = next;
  }

  /**
   * Tint what shows and wears no tint yet, and count all that shows. A part that hides keeps its tint, for when it comes
   * back, but it leaves the count.
   */
  function applyToRoots(roots: readonly THREE.Object3D[]): void {
    counts = emptyCounts();
    const visit = (object: THREE.Object3D): void => {
      // The camera shows one level of detail at a time, so a level counts as visible when the whole does.
      if (!object.visible && !isLevelOfDetail(object)) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) {
        if (!originals.has(mesh)) tint(mesh);
        const bucket = meshBuckets.get(mesh);
        if (bucket && isCounted(mesh)) for (const each of [bucket].flat()) if (each) counts[each] += 1;
      }
      object.children.forEach(visit);
    };
    for (const root of roots) if (!root.parent || isHierarchyVisible(root.parent)) visit(root);
  }

  function renderLegend(): void {
    if (!legend || !titleEl || !resetBtn || !closeBtn || !hintEl || !noteEl) return;
    const isHe = baseLang(lang) === 'he';
    const yi = getLocaleContent(lang)?.certaintyLens;
    const copy = isHe ? COPY.he : COPY.en;
    legend.lang = lang;
    legend.dir = isHe ? 'rtl' : 'ltr';
    legend.setAttribute('aria-label', yi?.legendLabel ?? copy.legendLabel);
    titleEl.textContent = yi?.title ?? copy.title;
    resetBtn.textContent = yi?.showAll ?? copy.showAll;
    // Always in view, so that the focus stays on it when it is pressed.
    resetBtn.setAttribute('aria-pressed', String(selectedBucket === null));
    closeBtn.title = t(lang, 'close');
    closeBtn.setAttribute('aria-label', closeBtn.title);

    if (selectedBucket !== null) {
      const spec = BUCKET_SPECS[selectedBucket];
      hintEl.textContent = `${yi?.hintFiltered ?? copy.hintFiltered} ${yi?.[selectedBucket] ?? (isHe ? spec.he : spec.en)}`;
      noteEl.textContent = (getLocaleCertainty(lang, selectedBucket) ?? CERTAINTY_META[selectedBucket][baseLang(lang)]).description;
    } else {
      hintEl.textContent = yi?.hintIdle ?? copy.hintIdle;
      noteEl.textContent = '';
    }

    for (const bucket of BUCKET_ORDER) {
      const entry = pillButtons.get(bucket);
      if (!entry) continue;
      const spec = BUCKET_SPECS[bucket];
      const isSelected = selectedBucket === bucket;
      const isDimmed = selectedBucket !== null && !isSelected;
      entry.label.textContent = yi?.[bucket] ?? (isHe ? spec.he : spec.en);
      entry.count.textContent = String(counts[bucket]);
      entry.button.setAttribute('aria-pressed', String(isSelected));
      entry.button.classList.toggle('is-dimmed', isDimmed);
    }

    legend.hidden = !active;
    legend.inert = !active;
    legend.style.display = active ? '' : 'none';
    placeLegend();
  }

  /**
   * Keep clear of the map. Its height follows the text of the place and the language, and on a narrow screen it stands at the
   * top. Where the column over the map is too short, the legend stands beside the map.
   */
  function placeLegend(): void {
    if (!legend || !active || legend.hidden) return;
    const { style } = legend;
    for (const name of ['--vc-shift', '--vc-ceiling', '--vc-room', '--vc-width']) style.removeProperty(name);
    legend.classList.remove('has-no-room');
    const map = document.querySelector('.temple-minimap')?.getBoundingClientRect();
    const box = legend.getBoundingClientRect();
    const short = window.innerHeight <= 500;
    // On a phone on its side the bar with the modes ends where the legend begins. Its words are longer in some languages.
    const modes = short ? document.querySelector('.hud-modes-float')?.getBoundingClientRect() : undefined;
    const beside = !modes?.width ? WIDE : modes.left < box.left ? box.right - modes.right - GAP : modes.left - box.left - GAP;
    const wide = (room: number): void => {
      if (short) style.setProperty('--vc-width', `${Math.min(WIDE, Math.max(NARROW, room))}px`);
    };
    wide(beside);
    const foot = !short ? window.innerHeight - FOOT : modes?.width && beside < NARROW ? modes.top - GAP : window.innerHeight - GAP;
    if (!map?.width || map.left >= box.right + GAP || map.right <= box.left - GAP) {
      isBeside = false;
      return;
    }
    const mapIsAbove = map.top + map.bottom < window.innerHeight;
    // On an upright phone the legend grows upwards from the bar at the foot of the screen.
    if (window.matchMedia('(max-width: 820px) and (min-height: 501px)').matches) {
      if (!mapIsAbove) return;
      const room = box.bottom - map.bottom - GAP;
      style.setProperty('--vc-room', `${room}px`);
      legend.classList.toggle('has-no-room', room < LEAST_ROOM);
      return;
    }
    const top = mapIsAbove ? Math.max(box.top, map.bottom + GAP) : box.top;
    const floor = mapIsAbove ? foot : map.top - GAP;
    const shift = map.width + GAP;
    const free = map.left + map.right > window.innerWidth ? map.left : window.innerWidth - map.right;
    const fits = short ? beside - shift >= NARROW : free >= box.width + 2 * GAP;
    const good = short ? window.innerHeight * 0.55 : GOOD_ROOM;
    // A little more room is needed to come back than to leave, so that the legend does not jump while the text of the map changes.
    isBeside = fits && floor - top < (isBeside ? good + 60 : good);
    if (isBeside) {
      wide(beside - shift);
      style.setProperty('--vc-shift', `${shift}px`);
      style.setProperty('--vc-room', `${foot - box.top}px`);
      return;
    }
    if (mapIsAbove) style.setProperty('--vc-ceiling', `${top}px`);
    style.setProperty('--vc-room', `${floor - top}px`);
    legend.classList.toggle('has-no-room', floor - top < LEAST_ROOM);
  }

  /** The map grows with its text and folds. The drawer, the compass and the card of a stage move what stands beside them. */
  function watchNeighbours(): void {
    if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sizes = new ResizeObserver(() => placeLegend());
    const moves = new MutationObserver(() => placeLegend());
    const known = new Set<Element>();
    // The compass is built when it is first asked for.
    const watch = (): void => {
      for (const neighbour of document.querySelectorAll('.temple-minimap, .vc-horizon-compass, .hud-modes-float, .hud')) {
        if (known.has(neighbour)) continue;
        known.add(neighbour);
        if (neighbour.classList.contains('hud')) moves.observe(neighbour, { attributes: true, attributeFilter: ['class', 'data-camera', 'data-mode'] });
        else sizes.observe(neighbour);
      }
    };
    const arrivals = new MutationObserver(watch);
    arrivals.observe(document.getElementById('ui') ?? document.body, { childList: true });
    watch();
    window.addEventListener('resize', placeLegend, { signal: events.signal });
    events.signal.addEventListener('abort', () => { sizes.disconnect(); moves.disconnect(); arrivals.disconnect(); });
  }

  /** Most changes call `refresh` at once. This finds the parts that load or appear on their own. */
  function watchScene(): void {
    const look = window.setInterval(() => {
      // After `refresh([])` something is being built, and the next `refresh` ends that.
      if (!host || !active || !lastRoots.length || document.hidden) return;
      const known = originals.size, before = counts;
      applyToRoots(host.roots());
      if (BUCKET_ORDER.some((bucket) => counts[bucket] !== before[bucket])) renderLegend();
      if (originals.size > known) host.onNewParts();
    }, LOOK_EVERY);
    events.signal.addEventListener('abort', () => window.clearInterval(look));
  }

  function toggleBucketFilter(bucket: EpistemicBucket): void {
    if (disposed || !active) return;
    selectedBucket = selectedBucket === bucket ? null : bucket;
    applyFilterModes();
    renderLegend();
  }

  function mountLegend(): void {
    if (typeof document === 'undefined') return;
    retainStyles();

    const root = document.createElement('div');
    root.className = 'vc-legend vc-certainty';
    root.setAttribute('role', 'region');
    root.hidden = true;
    root.inert = true;
    root.style.display = 'none';

    const head = document.createElement('div');
    head.className = 'vc-certainty-head';

    const title = document.createElement('p');
    title.className = 'vc-certainty-title';

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'vc-certainty-reset';
    reset.addEventListener('click', () => {
      if (disposed || !active || selectedBucket === null) return;
      selectedBucket = null;
      applyFilterModes();
      renderLegend();
    }, { signal: events.signal });

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'vc-certainty-close';
    close.textContent = '×';
    close.addEventListener('click', () => host?.onClose(), { signal: events.signal });

    head.append(title, reset, close);

    const hint = document.createElement('p');
    hint.className = 'vc-certainty-hint';

    const list = document.createElement('div');
    list.className = 'vc-certainty-list';

    for (const bucket of BUCKET_ORDER) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'vc-certainty-pill';
      button.style.setProperty('--vc-swatch', BUCKET_SPECS[bucket].color);
      button.setAttribute('aria-pressed', 'false');

      const swatch = document.createElement('span');
      swatch.className = 'vc-certainty-swatch';
      swatch.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'vc-certainty-label';

      const count = document.createElement('span');
      count.className = 'vc-certainty-count';
      count.setAttribute('dir', 'ltr');

      button.append(swatch, label, count);
      button.addEventListener('click', () => toggleBucketFilter(bucket), { signal: events.signal });
      list.append(button);
      pillButtons.set(bucket, { button, label, count });
    }

    root.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || disposed || !active) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }, { signal: events.signal });

    // What the chosen level means, for touch and keyboard, which show no tooltip.
    const note = document.createElement('p');
    note.className = 'vc-certainty-note';
    note.setAttribute('aria-live', 'polite');

    root.append(head, hint, list, note);
    document.body.append(root);

    legend = root;
    titleEl = title;
    resetBtn = reset;
    closeBtn = close;
    hintEl = hint;
    noteEl = note;
    watchNeighbours();
    watchScene();
    renderLegend();
  }

  function dismiss(): boolean {
    if (disposed || !active) return false;
    if (selectedBucket !== null) {
      selectedBucket = null;
      applyFilterModes();
      renderLegend();
      return true;
    }
    host?.onClose();
    return true;
  }

  mountLegend();

  return {
    get active() {
      return active;
    },
    dismiss,
    setActive(on: boolean, roots?: readonly THREE.Object3D[]) {
      if (disposed) return;
      if (roots !== undefined) lastRoots = roots;
      if (!on) {
        active = false;
        selectedBucket = null;
        restoreAll();
        renderLegend();
        return;
      }
      active = true;
      restoreAll();
      applyToRoots(lastRoots);
      renderLegend();
    },
    setLanguage(next: Lang) {
      if (disposed) return;
      lang = next;
      renderLegend();
    },
    refresh(roots: readonly THREE.Object3D[]) {
      if (disposed) return;
      lastRoots = roots;
      if (!active) return;
      restoreAll();
      applyToRoots(lastRoots);
      renderLegend();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      selectedBucket = null;
      lastRoots = [];
      restoreAll();
      events.abort();
      if (legend) {
        legend.remove();
        legend = null;
        titleEl = null;
        resetBtn = null;
        closeBtn = null;
        hintEl = null;
        noteEl = null;
        pillButtons.clear();
        releaseStyles();
      }
    },
  };
}

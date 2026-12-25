import * as THREE from 'three';
import { sourceIdOf } from '../engine/sourceTags';
import { CERTAINTY_META, getSourceCertainty } from '../data/certainty';
import type { CertaintyLevel } from '../data/certainty';
import { baseLang, getLocaleCertainty, getLocaleContent, type Lang } from '../data/i18n';

/** One bucket for each level of certainty. */
export type EpistemicBucket = CertaintyLevel;

export interface CertaintyLensController {
  readonly active: boolean;
  setActive(on: boolean, roots?: readonly THREE.Object3D[]): void;
  setLanguage(lang: Lang): void;
  refresh(roots: readonly THREE.Object3D[]): void;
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
    hintIdle: 'Click a category to isolate',
    hintFiltered: 'Showing:',
    showAll: 'All',
  },
  he: {
    title: 'ודאות המקורות',
    legendLabel: 'מקרא ודאות המקורות',
    hintIdle: 'לחצו על קטגוריה לסינון',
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
  /* Beside the rail of buttons, never over it. */
  inset-inline-end: calc(var(--hud-edge, 12px) + var(--hud-rail-w, 78px) + 10px);
  top: max(92px, calc(env(safe-area-inset-top) + 84px));
  bottom: auto;
  width: min(17.5rem, calc(100vw - 24px));
  max-height: calc(100vh - 130px - env(safe-area-inset-top));
  max-height: calc(100dvh - 130px - env(safe-area-inset-top));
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
.vc-legend.vc-certainty:lang(he),
.vc-legend.vc-certainty:lang(yi) {
  font-family: var(--font-hebrew, var(--font-ui, system-ui, sans-serif));
  font-size: .88rem;
}
.vc-legend.vc-certainty .vc-certainty-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.vc-legend.vc-certainty .vc-certainty-title {
  margin: 0;
  font-size: .84rem;
  font-weight: 600;
  color: var(--hud-gold, #e0be5a);
}
.vc-legend.vc-certainty:lang(he) .vc-certainty-title,
.vc-legend.vc-certainty:lang(yi) .vc-certainty-title {
  font-size: .95rem;
}
.vc-legend.vc-certainty .vc-certainty-reset {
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
.vc-legend.vc-certainty .vc-certainty-reset[hidden] { display: none; }
.vc-legend.vc-certainty .vc-certainty-reset:hover,
.vc-legend.vc-certainty .vc-certainty-reset:focus-visible {
  border-color: var(--hud-gold, #e0be5a);
  color: #fff;
  outline: none;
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
  transition: opacity .15s ease, border-color .15s ease, background-color .15s ease;
}
.vc-legend.vc-certainty .vc-certainty-pill:hover,
.vc-legend.vc-certainty .vc-certainty-pill:focus-visible {
  border-color: rgba(224, 190, 90, .55);
  background: rgba(255, 255, 255, .08);
  outline: none;
}
.vc-legend.vc-certainty .vc-certainty-pill[aria-pressed='true'] {
  border-color: var(--vc-swatch, var(--hud-gold, #e0be5a));
  background: rgba(255, 255, 255, .12);
  font-weight: 600;
}
.vc-legend.vc-certainty .vc-certainty-pill.is-dimmed {
  opacity: .52;
}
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
    max-height: 44vh;
    max-height: 44dvh;
    padding: 9px 10px 8px;
  }
}
@media (max-width: 820px) and (min-height: 501px), (max-height: 500px) {
  .vc-legend.vc-certainty .vc-certainty-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-height: 500px) {
  /* Below the round map button, and clear of the Film / Explore / Walk bar in the opposite corner. */
  .vc-legend.vc-certainty {
    top: calc(env(safe-area-inset-top) + 106px);
    width: clamp(15rem, calc(100vw - var(--hud-rail-w, 62px) - 260px), 25rem);
    max-width: none;
    max-height: calc(100vh - 114px - env(safe-area-inset-top));
    max-height: calc(100dvh - 114px - env(safe-area-inset-top));
  }
}
@media (max-width: 820px), (pointer: coarse) {
  .vc-legend.vc-certainty .vc-certainty-head { min-height: 44px; }
  .vc-legend.vc-certainty .vc-certainty-pill { min-height: 44px; }
  .vc-legend.vc-certainty .vc-certainty-reset { min-width: 44px; min-height: 44px; }
}
`;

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
export function certaintyBucketOf(object: THREE.Object3D): EpistemicBucket | null {
  const sourceId = sourceIdOf(object);
  if (!sourceId) return null;
  const { level } = getSourceCertainty(sourceId);
  return level === 'excavated' && isEstimatedPart(object) ? 'reconstruction' : level;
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

function isHierarchyVisible(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    if (!at.visible) return false;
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

export function createCertaintyLens(): CertaintyLensController {
  let active = false;
  let disposed = false;
  let lang: Lang = 'en';
  let selectedBucket: EpistemicBucket | null = null;
  let lastRoots: readonly THREE.Object3D[] = [];
  let counts = emptyCounts();

  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const meshBuckets = new Map<THREE.Mesh, EpistemicBucket>();
  const cloneCache = new Map<string, THREE.Material>();

  const events = new AbortController();
  let legend: HTMLDivElement | null = null;
  let titleEl: HTMLParagraphElement | null = null;
  let resetBtn: HTMLButtonElement | null = null;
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
    bucket: EpistemicBucket,
    mode: TintMode,
  ): THREE.Material | THREE.Material[] | null {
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
      const next = buildTintedMaterial(orig, bucket, modeFor(bucket));
      if (next !== null) {
        mesh.material = next;
      }
    }
  }

  function applyToRoots(roots: readonly THREE.Object3D[]): void {
    for (const root of roots) {
      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        if (originals.has(mesh)) return;
        if (!isHierarchyVisible(mesh)) return;

        const bucket = certaintyBucketOf(mesh);
        if (!bucket) return;

        const orig = mesh.material;
        const next = buildTintedMaterial(orig, bucket, modeFor(bucket));
        if (next === null) return;

        originals.set(mesh, orig);
        meshBuckets.set(mesh, bucket);
        mesh.material = next;
        counts[bucket] += 1;
      });
    }
  }

  function renderLegend(): void {
    if (!legend || !titleEl || !resetBtn || !hintEl || !noteEl) return;
    const isHe = baseLang(lang) === 'he';
    const yi = getLocaleContent(lang)?.certaintyLens;
    const copy = isHe ? COPY.he : COPY.en;
    legend.lang = lang;
    legend.dir = isHe ? 'rtl' : 'ltr';
    legend.setAttribute('aria-label', yi?.legendLabel ?? copy.legendLabel);
    titleEl.textContent = yi?.title ?? copy.title;
    resetBtn.textContent = yi?.showAll ?? copy.showAll;
    resetBtn.hidden = selectedBucket === null;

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
    reset.hidden = true;
    reset.addEventListener('click', () => {
      if (disposed || !active || selectedBucket === null) return;
      selectedBucket = null;
      applyFilterModes();
      renderLegend();
    }, { signal: events.signal });

    head.append(title, reset);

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
      if (event.key === 'Escape' && selectedBucket !== null) {
        event.preventDefault();
        event.stopPropagation();
        selectedBucket = null;
        applyFilterModes();
        renderLegend();
      }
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
    hintEl = hint;
    noteEl = note;
    renderLegend();
  }

  mountLegend();

  return {
    get active() {
      return active;
    },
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
        hintEl = null;
        noteEl = null;
        pillButtons.clear();
        releaseStyles();
      }
    },
  };
}

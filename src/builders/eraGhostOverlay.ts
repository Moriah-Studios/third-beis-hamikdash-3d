/**
 * Translucent holographic footprint & wireframe massing overlay comparing any
 * historical sanctuary era against the currently active Temple era.
 *
 * Mounted via `addOverlay(ctrl.group)` in `src/main.ts`, so `ctrl.group` scales
 * by `AMAH` and its local coordinates are in **amos**, anchored strictly to
 * Even HaShtiyah (`ERA_LAYOUT.sacredPoint = [-124, 0, 0]`). Because `main.ts`
 * multiplies `temples.matrix` into the overlay matrix, switching `amahStandard`
 * keeps Even HaShtiyah pinned while resizing every era's footprint uniformly.
 *
 * Performance & Halachic guardrails:
 *  - No dynamic lights, no custom GLSL, and zero fallback shader paths.
 *  - Strictly `THREE.FrontSide` `MeshBasicMaterial` + `LineBasicMaterial`.
 *  - `raycast = () => undefined` on every mesh/line so picking passes straight through.
 *  - `hidden` + `inert` on the floating selector bar when inactive.
 *  - 100% pure Hebrew (zero Latin `[A-Za-z]`) in all Hebrew strings, with `dir="ltr"`
 *    spans around dimension tuples.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import { ERA_LAYOUT, TEMPLE_ERAS, type TempleEraId } from '../data/eras';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS, type Point2 } from '../data/herodianMount';
import { baseLang, getLocaleEra, isRtlLang, type Lang } from '../data/i18n';

export interface EraGhostOverlayController {
  readonly group: THREE.Group;
  readonly active: boolean;
  readonly ghostEra: TempleEraId;
  setActive(on: boolean, currentEra: TempleEraId, ghostEra?: TempleEraId): void;
  setGhostEra(ghostEra: TempleEraId): void;
  setCurrentEra(currentEra: TempleEraId): void;
  setOpacity(opacity: number): void;
  setLanguage(lang: Lang): void;
  dispose(): void;
}

const DEFAULT_OPACITY = 0.48;
const MIN_OPACITY = 0.15;
const MAX_OPACITY = 0.85;

const [STONE_X, , STONE_Z] = ERA_LAYOUT.sacredPoint;

const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => undefined;

const ERA_ORDER: readonly TempleEraId[] = [
  'mishkan',
  'shiloh',
  'givon',
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

interface EraMeta {
  readonly color: number;
  readonly hex: string;
  readonly pillEn: string;
  readonly pillHe: string;
  readonly dimsEn: string;
  readonly dimsHe: readonly { readonly text: string; readonly ltr?: boolean }[];
}

const ERA_META: Readonly<Record<TempleEraId, EraMeta>> = {
  mishkan: {
    color: 0x54d6e8,
    hex: '#54d6e8',
    pillEn: 'Mishkan',
    pillHe: 'המשכן',
    dimsEn: '30 × 10 × 10 · Court 100 × 50',
    dimsHe: [
      { text: '30 × 10 × 10', ltr: true },
      { text: ' · חצר ' },
      { text: '100 × 50', ltr: true },
    ],
  },
  givon: {
    color: 0xf3ae57,
    hex: '#f3ae57',
    pillEn: 'Givon',
    pillHe: 'גבעון',
    dimsEn: '30 × 10 × 10 · Court 100 × 50',
    dimsHe: [
      { text: '30 × 10 × 10', ltr: true },
      { text: ' · חצר ' },
      { text: '100 × 50', ltr: true },
    ],
  },
  shiloh: {
    color: 0x79d48b,
    hex: '#79d48b',
    pillEn: 'Shiloh',
    pillHe: 'שילה',
    dimsEn: '30 × 10 × 10 · Stone court 100 × 50',
    dimsHe: [
      { text: '30 × 10 × 10', ltr: true },
      { text: ' · חצר אבנים ' },
      { text: '100 × 50', ltr: true },
    ],
  },
  bayis_rishon: {
    color: 0xf0b84e,
    hex: '#f0b84e',
    pillEn: '1st Temple',
    pillHe: 'בית ראשון',
    dimsEn: '60 × 20 × 30 + 10 × 20 Ulam · Court 200 × 100',
    dimsHe: [
      { text: '60 × 20 × 30', ltr: true },
      { text: ' + אולם ' },
      { text: '10 × 20', ltr: true },
      { text: ' · עזרה ' },
      { text: '200 × 100', ltr: true },
    ],
  },
  bayis_sheni_ezra: {
    color: 0xb896f2,
    hex: '#b896f2',
    pillEn: 'Ezra (2nd)',
    pillHe: 'בנין עזרא',
    dimsEn: '60 × 60 × 60 · Altar 32 × 32',
    dimsHe: [
      { text: '60 × 60 × 60', ltr: true },
      { text: ' · מזבח ' },
      { text: '32 × 32', ltr: true },
    ],
  },
  bayis_sheni: {
    color: 0xf08b6e,
    hex: '#f08b6e',
    pillEn: 'Herod (2nd)',
    pillHe: 'בנין הורדוס',
    dimsEn: '100 × 100 × 100 facade · 135 × 135 Nashim',
    dimsHe: [
      { text: '100 × 100 × 100', ltr: true },
      { text: ' · עזרת נשים ' },
      { text: '135 × 135', ltr: true },
    ],
  },
  bayis_shlishi: {
    color: 0xf7d46c,
    hex: '#f7d46c',
    pillEn: '3rd Temple',
    pillHe: 'בית שלישי',
    dimsEn: '100 × 70 House · 500 × 500 Mount',
    dimsHe: [
      { text: '100 × 70', ltr: true },
      { text: ' · הר ' },
      { text: '500 × 500', ltr: true },
    ],
  },
};

const ERA_FULL_NAMES: Readonly<Record<TempleEraId, { en: string; he: string }>> = Object.fromEntries(
  TEMPLE_ERAS.map((spec) => [spec.id, { en: spec.en.name, he: spec.he.name }]),
) as Record<TempleEraId, { en: string; he: string }>;

const UI_TEXT: Readonly<Record<Lang, {
  title: string; current: string; ghost: string; opacity: string; close: string; anchor: string; sameEra: string;
}>> = {
  en: {
    title: 'Era Footprint Overlay',
    current: 'Current',
    ghost: 'Ghost',
    opacity: 'Opacity',
    close: 'Close era comparison overlay',
    anchor: 'Even HaShtiyah datum',
    sameEra: 'Same era selected — pick another to compare',
  },
  he: {
    title: 'שכבת השוואת תקופות',
    current: 'נוכחי',
    ghost: 'השוואה',
    opacity: 'שקיפות',
    close: 'סגירת שכבת השוואת התקופות',
    anchor: 'נקודת אבן השתייה',
    sameEra: 'נבחרה אותה תקופה — בחרו תקופה אחרת להשוואה',
  },
  yi: {
    title: 'תקופות־פאַרגלייך אויפן פּלאַץ',
    current: 'איצטיג',
    ghost: 'פאַרגלייך',
    opacity: 'דורכזיכטיגקייט',
    close: 'פאַרמאַכן תקופות־פאַרגלייך',
    anchor: 'אבן השתייה פּונקט',
    sameEra: 'די זעלבע תקופה — קלייבט אויס אַן אַנדערע',
  },
  fr: {
    title: 'Comparaison des empreintes',
    current: 'Actuel',
    ghost: 'Fantôme',
    opacity: 'Opacité',
    close: 'Fermer la comparaison des époques',
    anchor: 'Repère Éven HaChtiya',
    sameEra: 'Même époque sélectionnée — choisissez-en une autre',
  },
  ru: {
    title: 'Сравнение контуров эпох',
    current: 'Текущая',
    ghost: 'Контур',
    opacity: 'Прозрачность',
    close: 'Закрыть сравнение эпох',
    anchor: 'Точка Эвен а-Штия',
    sameEra: 'Выбрана та же эпоха — выберите другую',
  },
  es: {
    title: 'Superposición de huellas históricas',
    current: 'Actual',
    ghost: 'Contorno',
    opacity: 'Opacidad',
    close: 'Cerrar comparación de épocas',
    anchor: 'Referencia Even HaShtiyá',
    sameEra: 'Misma época seleccionada — elija otra para comparar',
  },
};

const SHORT_ERA_LABELS: Partial<Record<Lang, Readonly<Record<TempleEraId, string>>>> = {
  yi: {
    mishkan: 'משכן', shiloh: 'שילה', givon: 'גבעון', bayis_rishon: 'ערשטער בית',
    bayis_sheni_ezra: 'עזרא (2)', bayis_sheni: 'הורדוס (2)', bayis_shlishi: 'דריטער בית',
  },
  fr: {
    mishkan: 'Michkan', shiloh: 'Chilo', givon: 'Guivon', bayis_rishon: '1er Temple',
    bayis_sheni_ezra: 'Ezra (2e)', bayis_sheni: 'Hérode (2e)', bayis_shlishi: '3e Temple',
  },
  ru: {
    mishkan: 'Мишкан', shiloh: 'Шило', givon: 'Гивон', bayis_rishon: '1-й Храм',
    bayis_sheni_ezra: 'Эзра (2-й)', bayis_sheni: 'Ирод (2-й)', bayis_shlishi: '3-й Храм',
  },
  es: {
    mishkan: 'Mishkán', shiloh: 'Shiló', givon: 'Guivón', bayis_rishon: '1.er Templo',
    bayis_sheni_ezra: 'Ezra (2.º)', bayis_sheni: 'Herodes (2.º)', bayis_shlishi: '3.er Templo',
  },
};

// ---------------------------------------------------------------------------
// Self-contained stylesheet (injected once, ref-counted across instances)
// ---------------------------------------------------------------------------

const STYLE_ATTR = 'data-vc-era-ghost';
let styleRefCount = 0;

const OVERLAY_CSS = `
.vc-era-ghost-bar {
  position: fixed;
  left: 50%;
  bottom: max(14px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: var(--z-overlay-bar, 32);
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: min(760px, calc(100vw - 24px));
  padding: 10px 14px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 10px;
  background: var(--hud-glass, rgba(13, 11, 8, 0.88));
  backdrop-filter: var(--panel-blur-sat);
  -webkit-backdrop-filter: var(--panel-blur-sat);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.5);
  color: var(--hud-ivory, #f6efe0);
  font: 500 0.78rem/1.3 var(--font-ui, system-ui, sans-serif);
  pointer-events: auto;
}
.vc-era-ghost-bar[hidden] { display: none !important; }
.vc-era-ghost-bar[dir='rtl'] { font-family: var(--font-hebrew, var(--font-ui, system-ui, sans-serif)); letter-spacing: 0; }
.vc-era-ghost-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.vc-era-ghost-title {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--hud-gold, #e0be5a);
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  gap: 7px;
}
.vc-era-ghost-bar[dir='rtl'] .vc-era-ghost-title { letter-spacing: 0; }
.vc-era-ghost-datum {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--hud-dim, #cdc2ac);
  opacity: 0.86;
}
.vc-era-ghost-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}
.vc-era-ghost-slider-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--hud-dim, #cdc2ac);
}
.vc-era-ghost-slider {
  width: 96px;
  accent-color: var(--ghost-accent, #e0be5a);
  cursor: pointer;
}
.vc-era-ghost-pct {
  min-width: 34px;
  text-align: end;
  font-variant-numeric: tabular-nums;
  color: var(--hud-ivory, #f6efe0);
}
.vc-era-ghost-close {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--hud-ivory, #f6efe0);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
}
.vc-era-ghost-close:hover {
  border-color: var(--hud-gold, #e0be5a);
  color: var(--hud-gold, #e0be5a);
}
.vc-era-ghost-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.vc-era-ghost-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 3px 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  color: var(--hud-dim, #cdc2ac);
  font: 600 0.75rem/1.2 inherit;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.vc-era-ghost-pill:hover {
  color: var(--hud-ivory, #f6efe0);
  border-color: var(--pill-color, #e0be5a);
}
.vc-era-ghost-pill.is-current {
  border-style: dashed;
  border-color: rgba(255, 255, 255, 0.42);
  color: var(--hud-ivory, #f6efe0);
}
.vc-era-ghost-pill.is-ghost {
  border-style: solid;
  border-color: var(--pill-color, #e0be5a);
  background: color-mix(in srgb, var(--pill-color, #e0be5a) 22%, rgba(13, 11, 8, 0.72));
  color: #fffdf7;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--pill-color, #e0be5a) 35%, transparent);
}
.vc-era-ghost-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pill-color, #e0be5a);
  flex: none;
}
.vc-era-ghost-readout {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding-top: 5px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.75rem;
  color: var(--hud-dim, #cdc2ac);
}
.vc-era-ghost-cmp {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.vc-era-ghost-cmp strong {
  color: var(--hud-ivory, #f6efe0);
  font-weight: 700;
}
.vc-era-ghost-note {
  color: var(--hud-gold, #e0be5a);
  font-size: 0.75rem;
}
.vc-era-ghost-bar :is(button, input):focus-visible {
  outline: 2px solid var(--hud-gold, #e0be5a);
  outline-offset: 2px;
}
@media (max-width: 600px) {
  .vc-era-ghost-bar {
    padding: 8px 10px;
    bottom: max(10px, env(safe-area-inset-bottom));
    gap: 6px;
  }
  .vc-era-ghost-slider { width: 72px; }
  .vc-era-ghost-datum { display: none; }
}
@media (pointer: coarse), (max-width: 820px) {
  .vc-era-ghost-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
  }
  .vc-era-ghost-pill {
    min-height: 44px;
    padding: 6px 12px;
  }
}
`;

function acquireStyle(): void {
  if (typeof document === 'undefined') return;
  styleRefCount++;
  if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return;
  const style = document.createElement('style');
  style.setAttribute(STYLE_ATTR, '1');
  style.textContent = OVERLAY_CSS;
  document.head.appendChild(style);
}

function releaseStyle(): void {
  if (typeof document === 'undefined') return;
  styleRefCount = Math.max(0, styleRefCount - 1);
  if (styleRefCount === 0) {
    document.head.querySelector(`style[${STYLE_ATTR}]`)?.remove();
  }
}

// ---------------------------------------------------------------------------
// 3D Geometry Builders (all coordinates in amos, FrontSide only)
// ---------------------------------------------------------------------------

interface EraMaterialSet {
  readonly fill: THREE.MeshBasicMaterial;
  readonly wall: THREE.MeshBasicMaterial;
  readonly pad: THREE.MeshBasicMaterial;
  readonly edge: THREE.LineBasicMaterial;
  readonly subEdge: THREE.LineBasicMaterial;
}

function makeMaterialSet(color: number, opacity: number): EraMaterialSet {
  const matOpts = {
    color,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.FrontSide,
    toneMapped: false,
  };
  const lineOpts = {
    color,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  };
  return {
    fill: new THREE.MeshBasicMaterial({ ...matOpts, opacity: opacity * 0.22 }),
    wall: new THREE.MeshBasicMaterial({ ...matOpts, opacity: opacity * 0.14 }),
    pad: new THREE.MeshBasicMaterial({ ...matOpts, opacity: opacity * 0.11 }),
    edge: new THREE.LineBasicMaterial({ ...lineOpts, opacity: Math.min(1, opacity * 1.15) }),
    subEdge: new THREE.LineBasicMaterial({ ...lineOpts, opacity: Math.min(1, opacity * 0.72) }),
  };
}

function applyOpacity(mats: EraMaterialSet, opacity: number): void {
  mats.fill.opacity = opacity * 0.22;
  mats.wall.opacity = opacity * 0.14;
  mats.pad.opacity = opacity * 0.11;
  mats.edge.opacity = Math.min(1, opacity * 1.15);
  mats.subEdge.opacity = Math.min(1, opacity * 0.72);
}

function tagGhostObject(obj: THREE.Object3D, renderOrder: number): void {
  obj.raycast = NOOP_RAYCAST;
  obj.castShadow = false;
  obj.receiveShadow = false;
  obj.renderOrder = renderOrder;
}

function addVolumeBox(
  target: THREE.Group,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  fillMat: THREE.MeshBasicMaterial,
  edgeMat: THREE.LineBasicMaterial,
  fillOrder = 10,
  edgeOrder = 11,
): void {
  const sx = Math.abs(x1 - x0);
  const sy = Math.abs(y1 - y0);
  const sz = Math.abs(z1 - z0);
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geo, fillMat);
  mesh.position.set(cx, cy, cz);
  tagGhostObject(mesh, fillOrder);
  target.add(mesh);

  const edges = new THREE.EdgesGeometry(geo, 22);
  const line = new THREE.LineSegments(edges, edgeMat);
  line.position.set(cx, cy, cz);
  tagGhostObject(line, edgeOrder);
  target.add(line);
}

function addCourtPerimeterWalls(
  target: THREE.Group,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  thickness: number,
  wallMat: THREE.MeshBasicMaterial,
  edgeMat: THREE.LineBasicMaterial,
): void {
  const t = thickness;
  // North, South, West, East perimeter walls (non-overlapping corners)
  addVolumeBox(target, x0, x1, y0, y1, z0, z0 + t, wallMat, edgeMat, 9, 11);
  addVolumeBox(target, x0, x1, y0, y1, z1 - t, z1, wallMat, edgeMat, 9, 11);
  addVolumeBox(target, x0, x0 + t, y0, y1, z0 + t, z1 - t, wallMat, edgeMat, 9, 11);
  addVolumeBox(target, x1 - t, x1, y0, y1, z0 + t, z1 - t, wallMat, edgeMat, 9, 11);
}

function addLineSegments(
  target: THREE.Group,
  positions: readonly number[],
  edgeMat: THREE.LineBasicMaterial,
  renderOrder = 11,
): void {
  if (positions.length === 0) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(geo, edgeMat);
  tagGhostObject(lines, renderOrder);
  target.add(lines);
}

function addRectFrame(
  positions: number[],
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
): void {
  positions.push(
    x0, y, z0, x1, y, z0,
    x1, y, z0, x1, y, z1,
    x1, y, z1, x0, y, z1,
    x0, y, z1, x0, y, z0,
  );
}

function addDividerFrameX(
  positions: number[],
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): void {
  positions.push(
    x, y0, z0, x, y0, z1,
    x, y1, z0, x, y1, z1,
    x, y0, z0, x, y1, z0,
    x, y0, z1, x, y1, z1,
  );
}

function addPolygonPadAndWalls(
  target: THREE.Group,
  points: readonly Point2[],
  padY: number,
  padThickness: number,
  wallY0: number,
  wallHeight: number,
  padMat: THREE.MeshBasicMaterial,
  edgeMat: THREE.LineBasicMaterial,
  subEdgeMat: THREE.LineBasicMaterial,
): void {
  if (points.length < 3) return;
  // Map world (x, z) -> shape (x, -z) so rotateX(-PI/2) restores (x, +depth, z).
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const padGeo = new THREE.ExtrudeGeometry(shape, { depth: padThickness, bevelEnabled: false });
  padGeo.rotateX(-Math.PI / 2);
  padGeo.translate(0, padY, 0);
  const padMesh = new THREE.Mesh(padGeo, padMat);
  tagGhostObject(padMesh, 9);
  target.add(padMesh);

  const wire: number[] = [];
  const subWire: number[] = [];
  const wallTop = wallY0 + wallHeight;
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i]!;
    const [bx, bz] = points[(i + 1) % points.length]!;
    wire.push(ax, wallTop, az, bx, wallTop, bz);
    wire.push(ax, wallY0, az, bx, wallY0, bz);
    subWire.push(ax, wallY0, az, ax, wallTop, az);
  }
  addLineSegments(target, wire, edgeMat, 11);
  addLineSegments(target, subWire, subEdgeMat, 11);
}

function addGateTick(positions: number[], [x, z]: Point2, y0: number, y1: number, span = 3.5): void {
  positions.push(
    x, y0, z, x, y1, z,
    x - span, y1, z, x + span, y1, z,
    x, y1, z - span, x, y1, z + span,
  );
}

function buildSacredAnchor(): { group: THREE.Group; mats: { fill: THREE.MeshBasicMaterial; edge: THREE.LineBasicMaterial } } {
  const g = new THREE.Group();
  g.name = 'EvenHaShtiyahAnchor';
  const fill = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: DEFAULT_OPACITY * 0.35,
    depthWrite: false,
    depthTest: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  const edge = new THREE.LineBasicMaterial({
    color: 0xfff6d6,
    transparent: true,
    opacity: Math.min(1, DEFAULT_OPACITY * 1.15),
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });

  // Compact translucent diamond/marker seated at Even HaShtiyah [-124, 0, 0]
  const coreGeo = new THREE.BoxGeometry(2.5, 1.2, 4.0);
  const core = new THREE.Mesh(coreGeo, fill);
  core.position.set(STONE_X, 0.6, STONE_Z);
  tagGhostObject(core, 12);
  g.add(core);

  const wire: number[] = [];
  // Vertical datum needle (0 -> 125 amos) + base crosshair
  wire.push(STONE_X, 0, STONE_Z, STONE_X, 125, STONE_Z);
  wire.push(STONE_X - 8, 0.3, STONE_Z, STONE_X + 8, 0.3, STONE_Z);
  wire.push(STONE_X, 0.3, STONE_Z - 8, STONE_X, 0.3, STONE_Z + 8);
  // 16-segment ring at y = 0.35
  const segs = 16;
  const r = 4.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    wire.push(
      STONE_X + Math.cos(a0) * r, 0.35, STONE_Z + Math.sin(a0) * r,
      STONE_X + Math.cos(a1) * r, 0.35, STONE_Z + Math.sin(a1) * r,
    );
  }
  addLineSegments(g, wire, edge, 12);
  return { group: g, mats: { fill, edge } };
}

function buildEraGroup(era: TempleEraId, opacity: number): { group: THREE.Group; mats: EraMaterialSet } {
  const g = new THREE.Group();
  g.name = `EraGhost_${era}`;
  const mats = makeMaterialSet(ERA_META[era].color, opacity);
  const subLines: number[] = [];

  if (era === 'mishkan' || era === 'givon') {
    const { courtyard: c, tent: t, parochesX, altar } = ERA_LAYOUT.mishkan;
    // 100×50 courtyard pad + 5-amah hanging curtain perimeter
    addVolumeBox(g, c.x0, c.x1, 0, 0.3, c.z0, c.z1, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, c.x0, c.x1, 0, 5, c.z0, c.z1, 0.4, mats.wall, mats.edge);
    // 30×10×10 Ohel Moed + Paroches divider separating Kodesh & Kodesh HaKodashim
    addVolumeBox(g, t.x0, t.x1, 0, t.height, -t.halfWidth, t.halfWidth, mats.fill, mats.edge, 10, 11);
    addDividerFrameX(subLines, parochesX, 0, t.height, -t.halfWidth, t.halfWidth);
    // 5×5×3 altar + 10×10 ground pad
    addVolumeBox(g, altar[0] - 5, altar[0] + 5, 0, 0.25, altar[2] - 5, altar[2] + 5, mats.pad, mats.subEdge, 9, 10);
    addVolumeBox(g, altar[0] - 2.5, altar[0] + 2.5, 0, 3, altar[2] - 2.5, altar[2] + 2.5, mats.fill, mats.edge, 10, 11);
  } else if (era === 'shiloh') {
    const { courtyard: c, tent: t, parochesX, altar, courtyardWallHeight } = ERA_LAYOUT.shiloh;
    // 100×50 stone-wall court (thicker 1.5-amah masonry walls)
    addVolumeBox(g, c.x0, c.x1, 0, 0.3, c.z0, c.z1, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, c.x0, c.x1, 0, courtyardWallHeight, c.z0, c.z1, 1.5, mats.wall, mats.edge);
    // 30×10×10 stone sanctuary box + Paroches divider
    addVolumeBox(g, t.x0, t.x1, 0, t.height, -t.halfWidth, t.halfWidth, mats.fill, mats.edge, 10, 11);
    addDividerFrameX(subLines, parochesX, 0, t.height, -t.halfWidth, t.halfWidth);
    // 5×5×3 altar pad
    addVolumeBox(g, altar[0] - 2.5, altar[0] + 2.5, 0, 3, altar[2] - 2.5, altar[2] + 2.5, mats.fill, mats.edge, 10, 11);
  } else if (era === 'bayis_rishon') {
    const altar = ERA_LAYOUT.bayis_rishon.altar;
    // 200×100 inner court anchored west behind the House so both the 60×20 sanctuary and 28×28 altar sit cleanly inside
    const courtX0 = STONE_X - 40; // -164
    const courtX1 = courtX0 + 200; // +36
    addVolumeBox(g, courtX0, courtX1, 0, 0.35, -50, 50, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, courtX0, courtX1, 0, 8, -50, 50, 2, mats.wall, mats.edge);
    // Solomon's 60×20×30 House anchored to Even HaShtiyah at [-124, 0] (Kodesh HaKodashim [-134, -114] + Heichal [-114, -74])
    addVolumeBox(g, -134, -74, 0, 30, -10, 10, mats.fill, mats.edge, 10, 11);
    addDividerFrameX(subLines, -114, 0, 30, -10, 10);
    // 10×20 Ulam at east front [-74, -64]
    addVolumeBox(g, -74, -64, 0, 30, -10, 10, mats.fill, mats.edge, 10, 11);
    // 28×28 altar
    addVolumeBox(g, altar[0] - 14, altar[0] + 14, 0, 10, altar[2] - 14, altar[2] + 14, mats.fill, mats.edge, 10, 11);
  } else if (era === 'bayis_sheni_ezra') {
    const { azarah: az, levels: lv, house: h, altar, altarTopY, parochesX } = ERA_LAYOUT.bayis_sheni_ezra;
    // Azarah bounds
    addVolumeBox(g, az.x0, az.x1, lv.kohanim, lv.kohanim + 0.35, -az.halfWidth, az.halfWidth, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, az.x0, az.x1, lv.kohanim, lv.kohanim + 10, -az.halfWidth, az.halfWidth, 2, mats.wall, mats.edge);
    // 60×60×60 Ezra sanctuary block (x ∈ [-140, -80], z ∈ [-30, 30], y ∈ [ulam, ulam + 60])
    const ex0 = h.x0;
    const ex1 = ex0 + 60;
    addVolumeBox(g, ex0, ex1, lv.ulam, lv.ulam + 60, -30, 30, mats.fill, mats.edge, 10, 11);
    addDividerFrameX(subLines, parochesX, lv.ulam, lv.ulam + 60, -30, 30);
    // Drop lines connecting elevated sanctuary floor down to y = 0
    subLines.push(
      ex0, 0, -30, ex0, lv.ulam, -30,
      ex1, 0, -30, ex1, lv.ulam, -30,
      ex1, 0, 30, ex1, lv.ulam, 30,
      ex0, 0, 30, ex0, lv.ulam, 30,
    );
    // 32×32 altar
    addVolumeBox(g, altar[0] - 16, altar[0] + 16, lv.kohanim, altarTopY, altar[2] - 16, altar[2] + 16, mats.fill, mats.edge, 10, 11);
  } else if (era === 'bayis_sheni') {
    const { azarah: az, nashim: nz, levels: lv, altar, altarTopY } = ERA_LAYOUT.bayis_sheni;
    // Full Herodian retaining trapezoid perimeter (HERODIAN_AMOS.perimeter)
    addPolygonPadAndWalls(g, HERODIAN_AMOS.perimeter, 0, 0.45, 0, 8, mats.pad, mats.edge, mats.subEdge);

    // Royal Stoa strip along Southern Wall: along sw -> se, local -Z is NORTH (inward onto Har HaBayis)
    const stoaDepth = 22;
    const stoaH = 26;
    const stoaGroup = new THREE.Group();
    stoaGroup.position.set(HERODIAN_WALLS_AMOS.southMid[0], 0, HERODIAN_WALLS_AMOS.southMid[1]);
    stoaGroup.rotation.y = HERODIAN_WALLS_AMOS.southYaw;
    const stoaGeo = new THREE.BoxGeometry(HERODIAN_WALLS_AMOS.southLen - 4, stoaH, stoaDepth);
    stoaGeo.translate(0, stoaH * 0.5, -stoaDepth * 0.5);
    const stoaMesh = new THREE.Mesh(stoaGeo, mats.wall);
    tagGhostObject(stoaMesh, 9);
    stoaGroup.add(stoaMesh);
    const stoaEdges = new THREE.LineSegments(new THREE.EdgesGeometry(stoaGeo, 22), mats.subEdge);
    tagGhostObject(stoaEdges, 10);
    stoaGroup.add(stoaEdges);
    g.add(stoaGroup);

    // Surveyed Herodian gate ticks
    addGateTick(subLines, HERODIAN_AMOS.doubleGate, 0, 14);
    addGateTick(subLines, HERODIAN_AMOS.tripleGate, 0, 14);
    addGateTick(subLines, HERODIAN_AMOS.wilson, 0, 14);
    addGateTick(subLines, HERODIAN_AMOS.robinson, 0, 14);

    // 135×135 Ezras Nashim
    addVolumeBox(g, nz.x0, nz.x1, lv.nashim, lv.nashim + 0.35, -nz.halfWidth, nz.halfWidth, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, nz.x0, nz.x1, lv.nashim, lv.nashim + 12, -nz.halfWidth, nz.halfWidth, 2, mats.wall, mats.edge);
    // Inner Azarah rim outline
    addRectFrame(subLines, az.x0, az.x1, lv.kohanim, -az.halfWidth, az.halfWidth);
    // 100×100×100 Herodian facade & sanctuary massing (east front at heichalEast = -51)
    const hx1 = ERA_LAYOUT.bayis_sheni.heichalEast;
    const hx0 = hx1 - 100;
    addVolumeBox(g, hx0, hx1, lv.ulam, lv.ulam + 100, -50, 50, mats.fill, mats.edge, 10, 11);
    addDividerFrameX(subLines, hx1 - 0.1, lv.ulam, lv.ulam + 100, -50, 50);
    // 32×32 altar
    addVolumeBox(g, altar[0] - 16, altar[0] + 16, lv.kohanim, altarTopY, altar[2] - 16, altar[2] + 16, mats.fill, mats.edge, 10, 11);
  } else {
    // bayis_shlishi: 500×500 Har HaBayis square + 100×100 inner Azarah + 100×70 House massing + 32×32 altar
    const { azarahLevel, altar, houseEast } = ERA_LAYOUT.bayis_shlishi;
    addVolumeBox(g, -250, 250, 0, 0.4, -250, 250, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, -250, 250, 0, 6, -250, 250, 6, mats.wall, mats.edge);
    // 100×100 inner Azarah
    addVolumeBox(g, -50, 50, azarahLevel, azarahLevel + 0.35, -50, 50, mats.pad, mats.subEdge, 9, 10);
    addCourtPerimeterWalls(g, -50, 50, azarahLevel, azarahLevel + 12, -50, 50, 2, mats.wall, mats.edge);
    // 100×70 House massing anchored over Even HaShtiyah ([-150, -50] × [-35, 35], y ∈ [10, 110])
    const houseFloor = 10;
    addVolumeBox(g, houseEast - 100, houseEast, houseFloor, houseFloor + 100, -35, 35, mats.fill, mats.edge, 10, 11);
    // 100×100 Ulam front elevation silhouette frame
    addDividerFrameX(subLines, houseEast, houseFloor, houseFloor + 100, -50, 50);
    // 32×32 altar at [0, 4, 0]
    addVolumeBox(g, altar[0] - 16, altar[0] + 16, azarahLevel, azarahLevel + 10, altar[2] - 16, altar[2] + 16, mats.fill, mats.edge, 10, 11);
  }

  addLineSegments(g, subLines, mats.subEdge, 11);
  return { group: g, mats };
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      if (obj.geometry) geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) materials.add(m);
      } else if (obj.material) {
        materials.add(obj.material);
      }
    }
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) mat.dispose();
  root.clear();
}

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_OPACITY;
  return Math.max(MIN_OPACITY, Math.min(MAX_OPACITY, value));
}

function pickAlternateEra(current: TempleEraId): TempleEraId {
  return current === 'bayis_shlishi' ? 'mishkan' : 'bayis_shlishi';
}

function appendDims(target: HTMLElement, era: TempleEraId, bl: 'en' | 'he'): void {
  target.textContent = '';
  const meta = ERA_META[era];
  if (bl === 'en') {
    target.textContent = meta.dimsEn;
    return;
  }
  for (const part of meta.dimsHe) {
    if (part.ltr) {
      const span = document.createElement('span');
      span.dir = 'ltr';
      span.textContent = part.text;
      target.appendChild(span);
    } else {
      target.appendChild(document.createTextNode(part.text));
    }
  }
}

// ---------------------------------------------------------------------------
// Controller Factory
// ---------------------------------------------------------------------------

export function createEraGhostOverlay(onClose?: () => void): EraGhostOverlayController {
  const group = new THREE.Group();
  group.name = 'EraGhostOverlay';
  group.scale.setScalar(AMAH);
  group.visible = false;

  const anchor = buildSacredAnchor();
  group.add(anchor.group);

  const eraCache = new Map<TempleEraId, { group: THREE.Group; mats: EraMaterialSet }>();

  let active = false;
  let currentEra: TempleEraId = 'bayis_shlishi';
  let ghostEra: TempleEraId = 'mishkan';
  let opacity = DEFAULT_OPACITY;
  let lang: Lang = 'en';
  let disposed = false;

  const ensureEra = (era: TempleEraId): { group: THREE.Group; mats: EraMaterialSet } => {
    let entry = eraCache.get(era);
    if (!entry) {
      entry = buildEraGroup(era, opacity);
      eraCache.set(era, entry);
      group.add(entry.group);
    }
    return entry;
  };

  const syncScene = (): void => {
    group.visible = active;
    if (!active) return;
    const chosen = ensureEra(ghostEra);
    for (const [id, entry] of eraCache) {
      entry.group.visible = id === ghostEra;
    }
    applyOpacity(chosen.mats, opacity);
    anchor.mats.fill.opacity = opacity * 0.35;
    anchor.mats.edge.opacity = Math.min(1, opacity * 1.15);
  };

  // Floating bottom-center selector bar (skipped in headless Node environments)
  const hasDom = typeof document !== 'undefined' && Boolean(document.body);
  let bar: HTMLDivElement | null = null;
  let titleEl: HTMLSpanElement | null = null;
  let datumEl: HTMLSpanElement | null = null;
  let sliderLabelEl: HTMLSpanElement | null = null;
  let sliderEl: HTMLInputElement | null = null;
  let pctEl: HTMLSpanElement | null = null;
  let closeBtn: HTMLButtonElement | null = null;
  let readoutEl: HTMLDivElement | null = null;
  const pillButtons = new Map<TempleEraId, { btn: HTMLButtonElement; label: HTMLSpanElement }>();
  const events = new AbortController();

  const renderUi = (): void => {
    if (!bar) return;
    const bl = baseLang(lang);
    const t = UI_TEXT[lang] ?? UI_TEXT[bl];
    const ghostMeta = ERA_META[ghostEra];
    bar.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    bar.lang = lang;
    bar.setAttribute('aria-label', t.title);
    bar.hidden = !active;
    bar.inert = !active;
    bar.style.setProperty('--ghost-accent', ghostMeta.hex);

    if (titleEl) titleEl.textContent = t.title;
    if (datumEl) datumEl.textContent = t.anchor;
    if (sliderLabelEl) sliderLabelEl.textContent = t.opacity;
    if (sliderEl) {
      sliderEl.value = opacity.toFixed(2);
      sliderEl.setAttribute('aria-label', t.opacity);
    }
    if (pctEl) pctEl.textContent = `${Math.round(opacity * 100)}%`;
    if (closeBtn) closeBtn.setAttribute('aria-label', t.close);

    const shortLabel = (id: TempleEraId): string =>
      SHORT_ERA_LABELS[lang]?.[id] ?? (bl === 'he' ? ERA_META[id].pillHe : ERA_META[id].pillEn);

    for (const id of ERA_ORDER) {
      const entry = pillButtons.get(id);
      if (!entry) continue;
      const fullName = getLocaleEra(lang, id)?.name ?? ERA_FULL_NAMES[id][bl];
      entry.label.textContent = shortLabel(id);
      entry.btn.title = fullName;
      entry.btn.classList.toggle('is-current', id === currentEra);
      entry.btn.classList.toggle('is-ghost', id === ghostEra);
      entry.btn.setAttribute('aria-pressed', id === ghostEra ? 'true' : 'false');
    }

    if (readoutEl) {
      readoutEl.textContent = '';

      const makeCmp = (roleLabel: string, era: TempleEraId): HTMLSpanElement => {
        const wrap = document.createElement('span');
        wrap.className = 'vc-era-ghost-cmp';
        const dot = document.createElement('span');
        dot.className = 'vc-era-ghost-dot';
        dot.style.setProperty('--pill-color', ERA_META[era].hex);
        const role = document.createElement('span');
        role.textContent = `${roleLabel}:`;
        const name = document.createElement('strong');
        name.textContent = shortLabel(era);
        const sep = document.createTextNode(' · ');
        const dims = document.createElement('span');
        appendDims(dims, era, bl);
        wrap.append(dot, role, name, sep, dims);
        return wrap;
      };

      const arrow = document.createElement('span');
      arrow.dir = 'ltr';
      arrow.textContent = '—';
      arrow.setAttribute('aria-hidden', 'true');

      readoutEl.append(makeCmp(t.current, currentEra), arrow, makeCmp(t.ghost, ghostEra));

      if (currentEra === ghostEra) {
        const note = document.createElement('span');
        note.className = 'vc-era-ghost-note';
        note.textContent = t.sameEra;
        readoutEl.appendChild(note);
      }
    }
  };

  if (hasDom) {
    acquireStyle();
    bar = document.createElement('div');
    bar.className = 'vc-era-ghost-bar';
    bar.setAttribute('role', 'region');
    bar.hidden = true;
    bar.inert = true;

    const head = document.createElement('div');
    head.className = 'vc-era-ghost-head';

    const titleWrap = document.createElement('span');
    titleWrap.className = 'vc-era-ghost-title';
    titleEl = document.createElement('span');
    datumEl = document.createElement('span');
    datumEl.className = 'vc-era-ghost-datum';
    titleWrap.append(titleEl, datumEl);

    const controls = document.createElement('div');
    controls.className = 'vc-era-ghost-controls';

    const sliderWrap = document.createElement('label');
    sliderWrap.className = 'vc-era-ghost-slider-wrap';
    sliderLabelEl = document.createElement('span');
    sliderEl = document.createElement('input');
    sliderEl.type = 'range';
    sliderEl.className = 'vc-era-ghost-slider';
    sliderEl.min = String(MIN_OPACITY);
    sliderEl.max = String(MAX_OPACITY);
    sliderEl.step = '0.01';
    sliderEl.value = opacity.toFixed(2);
    pctEl = document.createElement('span');
    pctEl.className = 'vc-era-ghost-pct';
    sliderWrap.append(sliderLabelEl, sliderEl, pctEl);

    closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'vc-era-ghost-close';
    closeBtn.textContent = '×';

    controls.append(sliderWrap, closeBtn);
    head.append(titleWrap, controls);

    const pillsRow = document.createElement('div');
    pillsRow.className = 'vc-era-ghost-pills';
    for (const id of ERA_ORDER) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vc-era-ghost-pill';
      btn.style.setProperty('--pill-color', ERA_META[id].hex);
      const dot = document.createElement('span');
      dot.className = 'vc-era-ghost-dot';
      const label = document.createElement('span');
      btn.append(dot, label);
      btn.addEventListener('click', () => controller.setGhostEra(id), { signal: events.signal });
      pillsRow.appendChild(btn);
      pillButtons.set(id, { btn, label });
    }

    readoutEl = document.createElement('div');
    readoutEl.className = 'vc-era-ghost-readout';
    readoutEl.setAttribute('aria-live', 'polite');

    bar.append(head, pillsRow, readoutEl);

    sliderEl.addEventListener(
      'input',
      () => controller.setOpacity(Number(sliderEl!.value)),
      { signal: events.signal },
    );
    closeBtn.addEventListener('click', () => onClose?.(), { signal: events.signal });
    bar.addEventListener(
      'keydown',
      (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose?.();
        }
      },
      { signal: events.signal },
    );

    document.body.appendChild(bar);
    renderUi();
  }

  const controller: EraGhostOverlayController = {
    group,
    get active(): boolean {
      return active;
    },
    get ghostEra(): TempleEraId {
      return ghostEra;
    },
    setActive(on: boolean, nextCurrentEra: TempleEraId, nextGhostEra?: TempleEraId): void {
      if (disposed) return;
      active = on;
      currentEra = nextCurrentEra;
      if (nextGhostEra !== undefined) {
        ghostEra = nextGhostEra;
      } else if (ghostEra === currentEra) {
        ghostEra = pickAlternateEra(currentEra);
      }
      syncScene();
      renderUi();
    },
    setGhostEra(nextGhostEra: TempleEraId): void {
      if (disposed) return;
      ghostEra = nextGhostEra;
      syncScene();
      renderUi();
    },
    setCurrentEra(nextCurrentEra: TempleEraId): void {
      if (disposed) return;
      currentEra = nextCurrentEra;
      renderUi();
    },
    setOpacity(nextOpacity: number): void {
      if (disposed) return;
      opacity = clampOpacity(nextOpacity);
      if (active) syncScene();
      renderUi();
    },
    setLanguage(nextLang: Lang): void {
      if (disposed) return;
      lang = nextLang;
      renderUi();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      active = false;
      events.abort();
      if (bar) {
        bar.remove();
        bar = null;
        releaseStyle();
      }
      pillButtons.clear();
      eraCache.clear();
      disposeObjectTree(group);
    },
  };

  return controller;
}

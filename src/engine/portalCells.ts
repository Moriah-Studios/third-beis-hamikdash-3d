/**
 * Parametric 9-Cell Concentric Halachic Enclosure Visibility Graph (`three@0.188.0`).
 *
 * Derived directly from `src/data/dimensions.ts`, `src/data/eras.ts`,
 * `src/data/herodianMount.ts`, and `src/data/units.ts`:
 *
 *  0. `EXTERIOR_MOUNT`    — Surrounding Jerusalem terrain, approaches, and Mount of Olives
 *  1. `HAR_HABAYIS`       — 500×500-amah Temple Mount (or Herodian esplanade)
 *  2. `EZRAS_NASHIM`      — Women's Court (Bayis Sheni / optional Bayis Shlishi Shittah)
 *  3. `AZARAH`            — Inner Sanctified Court (Yisraelim + Kohanim + Altar)
 *  4. `ULAM`              — Sanctuary Porch / Vestibule
 *  5. `HEICHAL`           — Kodesh (Menorah, Shulchan, Mizbeach HaZahav)
 *  6. `DEVIR`             — Kodesh HaKodashim (Aron / Even HaShtiyah)
 *  7. `HULDAH_TUNNELS`    — Southern Double & Triple Chuldah subterranean passages
 *  8. `MATMONIYOS_MOKED`  — Beis HaMoked subterranean passage & Matmoniyos vault under Devir
 *
 * Supports:
 *  - Dual-Amah scaling (`amahScale` around `SCALE_PIVOT_AMOS` at `x = -124`)
 *  - Era-specific portals, including *Bayis Sheni* / *Ezra* opposite-folded double *Parochos*
 *    (*Amah Traksin*, *Yoma* 5:1 — outer open south `+Z`, inner open north `-Z`)
 *  - Near-plane-safe Sutherland-Hodgman portal polygon projection & recursive NDC frustum clipping
 *  - `cutaway` / roof-off override returning `ALL_CELLS_MASK` so cutaways never clip
 *  - `isBoxVisibleInCells(box, cellMask)` for fast AABB cell-membership culling
 *
 * Node-headless safe (pure `three` math + data imports, zero DOM/WebGL globals).
 */
import * as THREE from 'three';
import {
  AMAH,
  HAR_HABAYIS,
  HEICHAL,
  INNER_GATES,
  KODESH_HAKODASHIM,
  LEVELS,
  OUTER_GATES,
  PARTITION,
  ULAM,
  type Bounds,
} from '../data/dimensions';
import { MATMONIYOS, MOKED, MOKED_TADI } from '../data/chamberPlaces';
import { ERA_LAYOUT, type TempleEraId } from '../data/eraLayout';
import { huldahCeiling, huldahLayout } from '../builders/huldahInteriors';
import { EZRAS_NASHIM_THIRD } from '../specs/shittos';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import { SCALE_PIVOT_METERS, templeAmosToWorldMeters } from '../data/units';

export const CELL_EXTERIOR_MOUNT = 0;
export const CELL_HAR_HABAYIS = 1;
export const CELL_EZRAS_NASHIM = 2;
export const CELL_AZARAH = 3;
export const CELL_ULAM = 4;
export const CELL_HEICHAL = 5;
export const CELL_DEVIR = 6;
export const CELL_HULDAH_TUNNELS = 7;
export const CELL_MATMONIYOS_MOKED = 8;

/** Only Givon's empty Devir has a parted curtain in the tent eras. */
export const GIVON_PAROCHES_HALF = 1.45;

export type PortalCellId =
  | typeof CELL_EXTERIOR_MOUNT
  | typeof CELL_HAR_HABAYIS
  | typeof CELL_EZRAS_NASHIM
  | typeof CELL_AZARAH
  | typeof CELL_ULAM
  | typeof CELL_HEICHAL
  | typeof CELL_DEVIR
  | typeof CELL_HULDAH_TUNNELS
  | typeof CELL_MATMONIYOS_MOKED;

export type PortalCellName =
  | 'EXTERIOR_MOUNT'
  | 'HAR_HABAYIS'
  | 'EZRAS_NASHIM'
  | 'AZARAH'
  | 'ULAM'
  | 'HEICHAL'
  | 'DEVIR'
  | 'HULDAH_TUNNELS'
  | 'MATMONIYOS_MOKED';

export const CELL_COUNT = 9;
export const ALL_CELLS_MASK = (1 << CELL_COUNT) - 1; // 0x1FF

export const CELL_NAMES: readonly PortalCellName[] = [
  'EXTERIOR_MOUNT',
  'HAR_HABAYIS',
  'EZRAS_NASHIM',
  'AZARAH',
  'ULAM',
  'HEICHAL',
  'DEVIR',
  'HULDAH_TUNNELS',
  'MATMONIYOS_MOKED',
] as const;

export const cellBit = (cell: PortalCellId): number => 1 << cell;

/**
 * Opposite-folded double Parochos constants (*Yoma* 5:1 — *Amah Traksin*).
 * Mirrors `AMAH_TRAKSIN` in `src/cinematic/flythrough.ts` and `src/specs/eras.ts`.
 */
const TRAKSIN_OUTER_X = -113.05;
const TRAKSIN_INNER_X = -113.95;
const TRAKSIN_CLEAR_EDGE = 6.2;
const TRAKSIN_GATHER = 0.27;

// The Moked hall, winding stairs, mikveh and Tadi legs, each with its own box. Their enclosing AABB also contains
// courtyards and the Heichal. The hall comes first: its shell reaches up over the dome.
const MOKED_AMOS: readonly Bounds[] = [MOKED.hall, ...MOKED.mesibah, ...MOKED.tevilah, MOKED.kisei, ...MOKED.tadi];

interface Tunnel {
  layout: ReturnType<typeof huldahLayout>;
  /** The middle of the edge of the court over the foot of the open stairs. */
  mouth: THREE.Vector3;
  inverse: THREE.Matrix4;
  shell: THREE.Box3;
  entry: PortalEdge;
  exit: PortalEdge;
}

/**
 * A court whose walls can hide the open stairs of the Huldah Gates, in amos: its sides in the west and the east, half its width, the top of its walls,
 * the sill of its gates, the middle of each gate in the north and the south, and half the opening in the west. The gate in the east is at z = 0.
 */
type Screen = readonly [x0: number, x1: number, deep: number, top: number, sill: number, gates: readonly number[], west?: number];

/** From how far and how steeply (rise over run) one still sees into the tunnel of a Huldah Gate from the court, and the length of the hood before it. In metres. */
const HULDAH_MOUTH = { reach: 250, steepest: Math.tan(THREE.MathUtils.degToRad(55)), hood: 18.4 * AMAH } as const;

const OPEN_CELLS = cellBit(CELL_EXTERIOR_MOUNT) | cellBit(CELL_HAR_HABAYIS)
  | cellBit(CELL_EZRAS_NASHIM) | cellBit(CELL_AZARAH);
const HOUSE_CELLS = [CELL_DEVIR, CELL_HEICHAL, CELL_ULAM] as const;
const HOUSE_MASK = cellBit(CELL_ULAM) | cellBit(CELL_HEICHAL) | cellBit(CELL_DEVIR);

export interface PortalCellDef {
  readonly id: PortalCellId;
  readonly name: PortalCellName;
  /** World-metre AABB at the configured `amahScale`. */
  readonly bounds: THREE.Box3;
  /** Open-air cells can see each other over low courtyard walls when camera is elevated. */
  readonly openSky: boolean;
  /** Height (world metres) of the perimeter enclosure wall for over-wall sky visibility checks. */
  readonly wallTopMeters: number;
}

export interface PortalEdge {
  readonly id: string;
  readonly a: PortalCellId;
  readonly b: PortalCellId;
  /** Four corners in world metres forming the physical gate/door/stair opening quad. */
  readonly polygon: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /**
   * Optional intermediate curtain portal for *Bayis Sheni* / *Ezra* double *Parochos*
   * (*Amah Traksin*). When present, a sightline crossing `a <-> b` from outside the
   * 1-amah gap must pass sequentially through BOTH `polygon` (outer south opening)
   * and `secondaryPolygon` (inner north opening).
   */
  readonly secondaryPolygon?: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Canonical corridor box between `polygon` and `secondaryPolygon` in world metres. */
  readonly corridorBox?: THREE.Box3;
  readonly enabled: boolean;
}

export interface PortalGraphConfig {
  readonly era?: TempleEraId;
  readonly amahScale?: number;
  /** Third Temple Shittah toggle: Ezras Nashim included east of Inner East Gate. */
  readonly ezrasNashimIncluded?: boolean;
  /** Second Temple Shittah toggle: opposite-folded double Parochos (default true). */
  readonly doubleParoches?: boolean;
  /** Surveyed, unscaled Herodian platform beneath Bayis Shlishi. */
  readonly existingPlatform?: boolean;
  /** Terrain-derived Double and Triple Gate thresholds in canonical metres. */
  readonly doubleLandingY?: number;
  readonly tripleLandingY?: number;
}

export interface ScreenRect {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface ClippedPortalResult {
  readonly portalId: string;
  readonly fromCell: PortalCellId;
  readonly toCell: PortalCellId;
  readonly screenRect: ScreenRect;
  readonly depth: number;
}

export interface PortalTraversalResult {
  readonly visibleCellMask: number;
  readonly cameraCell: PortalCellId;
  readonly cutawayOverride: boolean;
  readonly clippedPortals: readonly ClippedPortalResult[];
}

function amosPtToWorld(x: number, y: number, z: number, scale: number): THREE.Vector3 {
  const [wx, wy, wz] = templeAmosToWorldMeters(x, y, z, scale);
  return new THREE.Vector3(wx, wy, wz);
}

function amosBoxToWorld(b: Bounds, scale: number): THREE.Box3 {
  return new THREE.Box3(
    amosPtToWorld(b.x[0], b.y[0], b.z[0], scale),
    amosPtToWorld(b.x[1], b.y[1], b.z[1], scale),
  );
}

function makeYZPortal(
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  scale: number,
): readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  return [
    amosPtToWorld(x, y0, z0, scale),
    amosPtToWorld(x, y0, z1, scale),
    amosPtToWorld(x, y1, z1, scale),
    amosPtToWorld(x, y1, z0, scale),
  ];
}

function makeXYPortal(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  scale: number,
): readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  return [
    amosPtToWorld(x0, y0, z, scale),
    amosPtToWorld(x1, y0, z, scale),
    amosPtToWorld(x1, y1, z, scale),
    amosPtToWorld(x0, y1, z, scale),
  ];
}

function makeXZPortal(
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  scale: number,
): readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  return [
    amosPtToWorld(x0, y, z0, scale),
    amosPtToWorld(x1, y, z0, scale),
    amosPtToWorld(x1, y, z1, scale),
    amosPtToWorld(x0, y, z1, scale),
  ];
}

function rectIntersection(a: ScreenRect, b: ScreenRect): ScreenRect | null {
  const minX = Math.max(a.minX, b.minX);
  const minY = Math.max(a.minY, b.minY);
  const maxX = Math.min(a.maxX, b.maxX);
  const maxY = Math.min(a.maxY, b.maxY);
  if (minX > maxX || minY > maxY) return null;
  return { minX, minY, maxX, maxY };
}

const FULL_NDC_RECT: ScreenRect = { minX: -1, minY: -1, maxX: 1, maxY: 1 };

// Reusable scratch buffers for zero-GC portal projection
const _viewProj = new THREE.Matrix4();
const _clipIn: [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] = [
  new THREE.Vector4(),
  new THREE.Vector4(),
  new THREE.Vector4(),
  new THREE.Vector4(),
];
const _clipPolyA: THREE.Vector4[] = Array.from({ length: 12 }, () => new THREE.Vector4());
const _clipPolyB: THREE.Vector4[] = Array.from({ length: 12 }, () => new THREE.Vector4());

/**
 * Project a 3D quad to NDC `[minX, minY, maxX, maxY]` clipped cleanly against
 * the eye plane and frustum bounds. Do not reject portals between eye and
 * near plane: something beyond the opening can still be in the image.
 * This works for WebGL, WebGPU and reversed depth alike.
 * Returns `null` if completely behind the camera or outside the frustum.
 */
function projectQuadToNdcRect(
  quad: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
  viewProj: THREE.Matrix4,
): ScreenRect | null {
  for (let i = 0; i < 4; i++) {
    const p = quad[i]!;
    _clipIn[i]!.set(p.x, p.y, p.z, 1).applyMatrix4(viewProj);
    _clipPolyA[i]!.copy(_clipIn[i]!);
  }
  let count = 4;

  // Clip in homogeneous coordinates before dividing by w.
  let outCount = 0;
  for (let i = 0; i < count; i++) {
    const curr = _clipPolyA[i]!;
    const prev = _clipPolyA[(i + count - 1) % count]!;
    const currDist = curr.w - 1e-6;
    const prevDist = prev.w - 1e-6;
    const currIn = currDist >= 0;
    const prevIn = prevDist >= 0;

    if (currIn !== prevIn) {
      const denom = prevDist - currDist;
      const t = Math.abs(denom) > 1e-12 ? prevDist / denom : 0.5;
      _clipPolyB[outCount++]!.set(
        prev.x + (curr.x - prev.x) * t,
        prev.y + (curr.y - prev.y) * t,
        prev.z + (curr.z - prev.z) * t,
        prev.w + (curr.w - prev.w) * t,
      );
    }
    if (currIn) {
      _clipPolyB[outCount++]!.copy(curr);
    }
  }
  count = outCount;
  if (count < 3) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < count; i++) {
    const v = _clipPolyB[i]!;
    const invW = Math.abs(v.w) > 1e-6 ? 1 / v.w : 1e6;
    const nx = v.x * invW;
    const ny = v.y * invW;
    if (nx < minX) minX = nx;
    if (ny < minY) minY = ny;
    if (nx > maxX) maxX = nx;
    if (ny > maxY) maxY = ny;
  }

  return rectIntersection(
    {
      minX: Math.max(-1, minX - 1e-4),
      minY: Math.max(-1, minY - 1e-4),
      maxX: Math.min(1, maxX + 1e-4),
      maxY: Math.min(1, maxY + 1e-4),
    },
    FULL_NDC_RECT,
  );
}

/**
 * Parametric 9-cell concentric Halachic enclosure graph.
 *
 * Rebuild or reconfigure whenever `era`, `amahScale`, `ezrasNashimIncluded`,
 * or `doubleParoches` changes.
 */
export class PortalVisibilityGraph {
  private era: TempleEraId;
  private amahScale: number;
  private ezrasNashimIncluded: boolean;
  private doubleParoches: boolean;

  private cells: PortalCellDef[] = [];
  private portals: PortalEdge[] = [];
  private adjacency: PortalEdge[][] = Array.from({ length: CELL_COUNT }, () => []);

  private readonly eye = new THREE.Vector3();
  private readonly local = new THREE.Vector3();
  private readonly localBox = new THREE.Box3();
  private readonly tunnels: Tunnel[] = [];
  private screens: readonly Screen[] = [];
  private readonly mouthEye = new THREE.Vector3();
  private readonly moked: THREE.Box3[] = [];
  private readonly mokedShells: THREE.Box3[] = [];
  private readonly houseShell = new THREE.Box3();
  private readonly lowCourt = new THREE.Box3();
  private readonly portalBounds: THREE.Box3[] = [];
  private readonly vault = new THREE.Box3();
  private existingPlatform: boolean;
  private doubleLandingY: number;
  private tripleLandingY: number;
  revision = 0;

  constructor(config: PortalGraphConfig = {}) {
    this.era = config.era ?? 'bayis_shlishi';
    this.amahScale = config.amahScale && config.amahScale > 0 && Number.isFinite(config.amahScale) ? config.amahScale : 1;
    this.ezrasNashimIncluded = config.ezrasNashimIncluded ?? false;
    this.doubleParoches = config.doubleParoches ?? true;
    this.existingPlatform = config.existingPlatform ?? false;
    this.doubleLandingY = config.doubleLandingY ?? -20.5;
    this.tripleLandingY = config.tripleLandingY ?? -20.5;
    this.rebuild();
  }

  get config(): Required<PortalGraphConfig> {
    return {
      era: this.era,
      amahScale: this.amahScale,
      ezrasNashimIncluded: this.ezrasNashimIncluded,
      doubleParoches: this.doubleParoches,
      existingPlatform: this.existingPlatform,
      doubleLandingY: this.doubleLandingY,
      tripleLandingY: this.tripleLandingY,
    };
  }

  configure(config: PortalGraphConfig): void {
    const nextEra = config.era ?? this.era;
    const nextScale = config.amahScale !== undefined && config.amahScale > 0 && Number.isFinite(config.amahScale)
      ? config.amahScale
      : this.amahScale;
    const nextNashim = config.ezrasNashimIncluded ?? this.ezrasNashimIncluded;
    const nextDouble = config.doubleParoches ?? this.doubleParoches;
    const platform = config.existingPlatform ?? this.existingPlatform;
    const doubleY = config.doubleLandingY ?? this.doubleLandingY;
    const tripleY = config.tripleLandingY ?? this.tripleLandingY;

    if (
      nextEra === this.era &&
      nextScale === this.amahScale &&
      nextNashim === this.ezrasNashimIncluded &&
      nextDouble === this.doubleParoches &&
      platform === this.existingPlatform && doubleY === this.doubleLandingY && tripleY === this.tripleLandingY
    ) {
      return;
    }

    this.era = nextEra;
    this.amahScale = nextScale;
    this.ezrasNashimIncluded = nextNashim;
    this.doubleParoches = nextDouble;
    this.existingPlatform = platform;
    this.doubleLandingY = doubleY;
    this.tripleLandingY = tripleY;
    this.rebuild();
  }

  getCells(): readonly PortalCellDef[] {
    return this.cells;
  }

  getCell(id: PortalCellId): PortalCellDef {
    return this.cells[id]!;
  }

  getPortals(): readonly PortalEdge[] {
    return this.portals;
  }

  private rebuild(): void {
    const s = this.amahScale;
    const era = this.era;
    this.revision++;
    this.tunnels.length = this.moked.length = this.mokedShells.length = this.portalBounds.length = 0;
    this.lowCourt.makeEmpty();
    this.vault.makeEmpty();
    if (era !== 'mishkan' && era !== 'shiloh' && era !== 'givon') this.vault.copy(amosBoxToWorld(MATMONIYOS, s));
    const matmoniyosBox = this.vault.clone();
    if (era === 'bayis_sheni') for (const b of MOKED_AMOS) {
      const box = amosBoxToWorld(b, s);
      this.moked.push(box);
      const shell = box.clone().expandByScalar(3 * AMAH * s);
      if (b === MOKED_AMOS[0]) shell.max.y = 65 * AMAH * s; // include the dome and its lining
      this.mokedShells.push(shell);
      matmoniyosBox.union(box);
    }

    const scaleY = (amosY: number): number => amosY * AMAH * s;
    const addCell = (
      id: PortalCellId,
      name: PortalCellName,
      bounds: THREE.Box3,
      openSky: boolean,
      wallTopAmos: number,
    ): PortalCellDef => ({
      id,
      name,
      bounds,
      openSky,
      wallTopMeters: scaleY(wallTopAmos),
    });

    const exteriorBox = new THREE.Box3(
      new THREE.Vector3(-1e5, -1e4, -1e5),
      new THREE.Vector3(1e5, 1e4, 1e5),
    );

    const edges: PortalEdge[] = [];
    const addEdge = (edge: PortalEdge): void => {
      if (edge.enabled) edges.push(edge);
    };

    const huldahBox = new THREE.Box3();
    const existing = era === 'bayis_shlishi' && this.existingPlatform;
    if (existing || era === 'bayis_sheni') {
      // These are the same sloping vaults as the builder and WalkGround.
      // Local -d is inward. The open stairwell begins at the shaft, not the
      // last tread. Today's platform is outside the scaled Temple root.
      const scale = existing ? 1 : s;
      for (const bays of [2, 3] as const) {
        const gate = bays === 2 ? HERODIAN_AMOS.doubleGate : HERODIAN_AMOS.tripleGate;
        const layout = huldahLayout(existing, bays);
        const world = new THREE.Matrix4().makeRotationY(HERODIAN_WALLS_AMOS.southYaw)
          .scale(new THREE.Vector3().setScalar(scale)).setPosition(amosPtToWorld(gate[0], 0, gate[1], scale));
        const point = (u: number, y: number, d: number) => new THREE.Vector3(u, y, d).applyMatrix4(world);
        const half = layout.half + 0.3;
        const opening = (d: number, target: PortalCellId, end: string): PortalEdge => {
          const y = layout.floor(d);
          return {
            id: `${existing ? 'existing' : 'sheni'}-huldah-${bays === 2 ? 'double' : 'triple'}-${end}`,
            a: CELL_HULDAH_TUNNELS, b: target, enabled: true,
            polygon: [point(-half, y - 0.5, d), point(half, y - 0.5, d),
              point(half, y + 8, d), point(-half, y + 8, d)],
          };
        };
        const entry = opening(layout.start, CELL_EXTERIOR_MOUNT, 'south');
        const exit = opening(layout.shaft, CELL_HAR_HABAYIS, 'exit');
        const shell = new THREE.Box3().setFromPoints([...entry.polygon, ...exit.polygon]).expandByScalar(1.5 * scale);
        this.tunnels.push({ layout, mouth: point(0, layout.exitY, layout.shaft), inverse: world.invert(), shell, entry, exit });
        huldahBox.union(shell);
        addEdge(entry);
        addEdge(exit);
      }
    }

    if (era === 'bayis_shlishi') {
      const nashimOn = this.ezrasNashimIncluded;
      // The inner court is open to the building in the west.
      this.screens = [[-50, 54, 54, 16, 4, [0], Infinity]];
      const harBox = amosBoxToWorld(
        { x: [-HAR_HABAYIS.half, HAR_HABAYIS.half], y: [LEVELS.approach, 115], z: [-HAR_HABAYIS.half, HAR_HABAYIS.half] },
        s,
      );
      const { x, half, height, eastGate } = EZRAS_NASHIM_THIRD;
      if (nashimOn) this.screens = [...this.screens, [...x, half, height, 0, [], EZRAS_NASHIM_THIRD.westOpening]];
      const nashimBox = nashimOn ? amosBoxToWorld({ x, y: [0, height], z: [-half, half] }, s) : new THREE.Box3();
      const azarahBox = amosBoxToWorld(
        { x: [-50, 100], y: [0, 110], z: [-54, 54] },
        s,
      );
      const ulamBox = amosBoxToWorld(ULAM.interior, s);
      const heichalBox = amosBoxToWorld(HEICHAL.interior, s);
      const devirBox = amosBoxToWorld(KODESH_HAKODASHIM.interior, s);
      this.cells = [
        addCell(CELL_EXTERIOR_MOUNT, 'EXTERIOR_MOUNT', exteriorBox, true, 0),
        addCell(CELL_HAR_HABAYIS, 'HAR_HABAYIS', harBox, true, HAR_HABAYIS.wallHeight),
        addCell(CELL_EZRAS_NASHIM, 'EZRAS_NASHIM', nashimBox, true, height),
        addCell(CELL_AZARAH, 'AZARAH', azarahBox, true, 16),
        addCell(CELL_ULAM, 'ULAM', ulamBox, false, 50),
        addCell(CELL_HEICHAL, 'HEICHAL', heichalBox, false, 50),
        addCell(CELL_DEVIR, 'DEVIR', devirBox, false, 30),
        addCell(CELL_HULDAH_TUNNELS, 'HULDAH_TUNNELS', huldahBox, false, 0),
        addCell(CELL_MATMONIYOS_MOKED, 'MATMONIYOS_MOKED', matmoniyosBox, false, 0),
      ];

      // Outer Gates (dimensions.ts OUTER_GATES)
      for (const g of OUTER_GATES) {
        const p = g.passage;
        const poly = g.side === 'east'
          ? makeYZPortal(p.x[1], p.y[0], p.y[1], p.z[0], p.z[1], s)
          : makeXYPortal(p.x[0], p.x[1], p.y[0], p.y[1], g.side === 'north' ? p.z[0] : p.z[1], s);
        addEdge({
          id: `shlishi-${g.id}`,
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HAR_HABAYIS,
          polygon: poly,
          enabled: true,
        });
      }

      if (nashimOn) {
        // Only low objects well clear of the walls can be hidden behind this
        // perimeter. The western gap is wider than the Inner East passage.
        this.lowCourt.copy(nashimBox).expandByScalar(-(EZRAS_NASHIM_THIRD.wall + 1) * AMAH * s);
        this.lowCourt.min.y = 0;
        const west = EZRAS_NASHIM_THIRD.westOpening;
        addEdge({
          id: 'shlishi-nashim-west', a: CELL_HAR_HABAYIS, b: CELL_EZRAS_NASHIM,
          polygon: makeYZPortal(x[0], 0, height, -west, west, s), enabled: true,
        });
        addEdge({
          id: 'shlishi-nashim-east',
          a: CELL_HAR_HABAYIS,
          b: CELL_EZRAS_NASHIM,
          polygon: makeYZPortal(x[1], 0, eastGate.top, -eastGate.half, eastGate.half, s),
          enabled: true,
        });
      }

      // Inner Gates (dimensions.ts INNER_GATES)
      for (const g of INNER_GATES) {
        const p = g.passage;
        if (g.side === 'east') {
          addEdge({
            id: 'shlishi-inner-east',
            a: nashimOn ? CELL_EZRAS_NASHIM : CELL_HAR_HABAYIS,
            b: CELL_AZARAH,
            polygon: makeYZPortal(p.x[1], p.y[0], p.y[1], p.z[0], p.z[1], s),
            enabled: true,
          });
        } else {
          addEdge({
            id: `shlishi-${g.id}`,
            a: CELL_HAR_HABAYIS,
            b: CELL_AZARAH,
            polygon: makeXYPortal(p.x[0], p.x[1], p.y[0], p.y[1], g.side === 'north' ? p.z[0] : p.z[1], s),
            enabled: true,
          });
        }
      }

      // Azarah <-> Ulam <-> Heichal <-> Devir
      addEdge({
        id: 'shlishi-ulam-opening',
        a: CELL_AZARAH,
        b: CELL_ULAM,
        polygon: makeYZPortal(ULAM.opening.x[1], ULAM.opening.y[0], ULAM.opening.y[1], ULAM.opening.z[0], ULAM.opening.z[1], s),
        enabled: true,
      });
      addEdge({
        id: 'shlishi-heichal-doorway',
        a: CELL_ULAM,
        b: CELL_HEICHAL,
        polygon: makeYZPortal(HEICHAL.doorway.x[1], HEICHAL.doorway.y[0], HEICHAL.doorway.y[1], HEICHAL.doorway.z[0], HEICHAL.doorway.z[1], s),
        enabled: true,
      });
      addEdge({
        id: 'shlishi-partition-paroches',
        a: CELL_HEICHAL,
        b: CELL_DEVIR,
        polygon: makeYZPortal(PARTITION.opening.x[1], PARTITION.opening.y[0], PARTITION.opening.y[1], ...PARTITION.opening.z, s),
        enabled: true,
      });

      for (const [i, w] of HEICHAL.windows.entries()) addEdge({
        id: `shlishi-window-${i}`, a: CELL_AZARAH, b: CELL_HEICHAL, enabled: true,
        polygon: makeXYPortal(...w.x, ...w.y, w.z[0] < 0 ? w.z[1] : w.z[0], s),
      });
    } else if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      const sheni = ERA_LAYOUT.bayis_sheni;
      const isHerod = era === 'bayis_sheni';
      const lv = sheni.levels;
      const ceilTop = isHerod ? 62 : 52;

      const harMinX = isHerod ? Math.min(HERODIAN_AMOS.nw[0], HERODIAN_AMOS.sw[0], -250) : -250;
      const harMaxX = isHerod ? Math.max(HERODIAN_AMOS.ne[0], HERODIAN_AMOS.se[0], 250) : 250;
      const harMinZ = isHerod ? Math.min(HERODIAN_AMOS.nw[1], HERODIAN_AMOS.ne[1], -250) : -250;
      const harMaxZ = isHerod ? Math.max(HERODIAN_AMOS.sw[1], HERODIAN_AMOS.se[1], 250) : 250;

      const harBox = amosBoxToWorld({ x: [harMinX, harMaxX], y: [-10, 118], z: [harMinZ, harMaxZ] }, s);
      const { azarah: az, nashim: nz } = sheni;
      this.screens = [[az.x0, az.x1, az.halfWidth, lv.kohanim + 18, lv.kohanim, [-80, -50, -20]], [nz.x0, nz.x1, nz.halfWidth, lv.nashim + 14, lv.nashim, [(nz.x0 + nz.x1) / 2]]];
      const nashimBox = amosBoxToWorld(
        { x: [sheni.nashim.x0, sheni.nashim.x1], y: [lv.nashim, lv.nashim + 22], z: [-sheni.nashim.halfWidth, sheni.nashim.halfWidth] },
        s,
      );
      const azarahBox = amosBoxToWorld(
        { x: [sheni.azarah.x0, sheni.azarah.x1], y: [lv.yisrael, ceilTop + 40], z: [-sheni.azarah.halfWidth, sheni.azarah.halfWidth] },
        s,
      );
      const hall = isHerod ? 45 : 22;
      const ulamBox = amosBoxToWorld({ x: [-67, -56], y: [lv.ulam, ceilTop], z: [-hall, hall] }, s);
      const heichalBox = amosBoxToWorld({ x: [-113.05, -73], y: [lv.ulam, ceilTop], z: [-10, 10] }, s);
      const devirBox = amosBoxToWorld({ x: [-134, -113.95], y: [lv.ulam, ceilTop], z: [-10, 10] }, s);

      this.cells = [
        addCell(CELL_EXTERIOR_MOUNT, 'EXTERIOR_MOUNT', exteriorBox, true, 0),
        addCell(CELL_HAR_HABAYIS, 'HAR_HABAYIS', harBox, true, isHerod ? 18 : 6),
        addCell(CELL_EZRAS_NASHIM, 'EZRAS_NASHIM', nashimBox, true, lv.nashim + 14),
        addCell(CELL_AZARAH, 'AZARAH', azarahBox, true, lv.kohanim + 18),
        addCell(CELL_ULAM, 'ULAM', ulamBox, false, ceilTop),
        addCell(CELL_HEICHAL, 'HEICHAL', heichalBox, false, ceilTop),
        addCell(CELL_DEVIR, 'DEVIR', devirBox, false, ceilTop),
        addCell(CELL_HULDAH_TUNNELS, 'HULDAH_TUNNELS', huldahBox, false, 0),
        addCell(CELL_MATMONIYOS_MOKED, 'MATMONIYOS_MOKED', matmoniyosBox, false, 0),
      ];

      // Shushan Gate (East) & Tadi Gate (North) & Kiponus (West)
      if (isHerod) {
        addEdge({
          id: 'sheni-shushan-gate',
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HAR_HABAYIS,
          polygon: makeYZPortal(HERODIAN_AMOS.shushan[0], -2, 18, HERODIAN_AMOS.shushan[1] - 5, HERODIAN_AMOS.shushan[1] + 5, s),
          enabled: true,
        });
        addEdge({
          id: 'sheni-kiponus-gate',
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HAR_HABAYIS,
          polygon: makeYZPortal(HERODIAN_AMOS.wilson[0], -2, 18, HERODIAN_AMOS.wilson[1] - 5, HERODIAN_AMOS.wilson[1] + 5, s),
          enabled: true,
        });
      } else {
        addEdge({
          id: 'ezra-east-gate',
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HAR_HABAYIS,
          polygon: makeYZPortal(250, 0, 18, -5, 5, s),
          enabled: true,
        });
      }

      // Ezras Nashim gates -> Har HaBayis & Nikanor Gate -> Azarah
      addEdge({
        id: 'sheni-nashim-east',
        a: CELL_HAR_HABAYIS,
        b: CELL_EZRAS_NASHIM,
        polygon: makeYZPortal(sheni.nashim.x1, lv.nashim, lv.nashim + 14, -5, 5, s),
        enabled: true,
      });
      addEdge({
        id: 'sheni-nikanor-gate',
        a: CELL_EZRAS_NASHIM,
        b: CELL_AZARAH,
        polygon: makeYZPortal(sheni.azarah.x1, lv.yisrael, lv.yisrael + 20, -5, 5, s),
        enabled: true,
      });
      addEdge({
        id: 'sheni-azarah-north',
        a: CELL_HAR_HABAYIS,
        b: CELL_AZARAH,
        polygon: makeXYPortal(-15, -5, lv.kohanim, lv.kohanim + 16, -sheni.azarah.halfWidth, s),
        enabled: true,
      });
      addEdge({
        id: 'sheni-azarah-south',
        a: CELL_HAR_HABAYIS,
        b: CELL_AZARAH,
        polygon: makeXYPortal(-15, -5, lv.kohanim, lv.kohanim + 16, sheni.azarah.halfWidth, s),
        enabled: true,
      });

      // Azarah <-> Ulam <-> Heichal
      addEdge({
        id: 'sheni-ulam-opening',
        a: CELL_AZARAH,
        b: CELL_ULAM,
        polygon: makeYZPortal(sheni.heichalEast, lv.ulam, ceilTop, -10, 10, s),
        enabled: true,
      });
      addEdge({
        id: 'sheni-heichal-doorway',
        a: CELL_ULAM,
        b: CELL_HEICHAL,
        polygon: makeYZPortal(-67, lv.ulam, lv.ulam + 20, -5, 5, s),
        enabled: true,
      });

      if (isHerod) for (const z of [-31.25, -21, 21, 31.25]) {
        addEdge({
          id: `sheni-ulam-window-${z}`, a: CELL_AZARAH, b: CELL_ULAM, enabled: true,
          polygon: makeYZPortal(sheni.heichalEast, lv.ulam + 24, lv.ulam + 29, z - 2, z + 2, s),
        });
      }

      // Era-specific offset double Parochos (*Amah Traksin*, Yoma 5:1)
      if (this.doubleParoches) {
        const edge = TRAKSIN_CLEAR_EDGE - TRAKSIN_GATHER;
        addEdge({
          id: 'sheni-paroches-traksin',
          a: CELL_HEICHAL,
          b: CELL_DEVIR,
          polygon: makeYZPortal(TRAKSIN_OUTER_X, lv.ulam, ceilTop, edge, 10, s),
          secondaryPolygon: makeYZPortal(TRAKSIN_INNER_X, lv.ulam, ceilTop, -10, -edge, s),
          corridorBox: amosBoxToWorld(
            { x: [TRAKSIN_INNER_X - 0.1, TRAKSIN_OUTER_X + 0.1], y: [lv.ulam, ceilTop], z: [-10, 10] },
            s,
          ),
          enabled: true,
        });
      } else {
        addEdge({
          id: 'sheni-paroches-single',
          a: CELL_HEICHAL,
          b: CELL_DEVIR,
          polygon: makeYZPortal(-113.5, lv.ulam, ceilTop, -10, -TRAKSIN_CLEAR_EDGE + TRAKSIN_GATHER, s),
          enabled: true,
        });
      }

      if (isHerod) {
        addEdge({
          id: 'sheni-moked-gate', a: CELL_AZARAH, b: CELL_MATMONIYOS_MOKED, enabled: true,
          polygon: makeXYPortal(-85.2, -74.8, lv.kohanim, lv.kohanim + 18.2, -57, s),
        });
        addEdge({
          id: 'sheni-moked-tunnel', a: CELL_AZARAH, b: CELL_MATMONIYOS_MOKED, enabled: true,
          polygon: makeXZPortal(-89, -86, lv.kohanim, -77, -71.5, s),
        });
        addEdge({
          id: 'sheni-moked-tadi', a: CELL_EXTERIOR_MOUNT, b: CELL_MATMONIYOS_MOKED, enabled: true,
          polygon: makeXYPortal(MOKED_TADI.x - 2, MOKED_TADI.x + 2, -9, 0.5, MOKED_TADI.end, s),
        });
      }
    } else if (era === 'bayis_rishon') {
      const rishon = ERA_LAYOUT.bayis_rishon;
      const outer = rishon.outerCourt;
      const inner = rishon.innerCourt;
      const house = rishon.house;

      const harBox = amosBoxToWorld({ x: [outer.x0, outer.x1], y: [-4, 45], z: [outer.z0, outer.z1] }, s);
      const azarahBox = amosBoxToWorld({ x: [inner.x0, inner.x1], y: [0, 45], z: [inner.z0, inner.z1] }, s);
      const ulamBox = amosBoxToWorld({ x: [house.x1, -56], y: [0, house.height], z: [-10, 10] }, s);
      const heichalBox = amosBoxToWorld({ x: [-114, -68], y: [0, house.height], z: [-10, 10] }, s);
      const devirBox = amosBoxToWorld({ x: [-134, -114], y: [0, 20], z: [-10, 10] }, s);

      this.cells = [
        addCell(CELL_EXTERIOR_MOUNT, 'EXTERIOR_MOUNT', exteriorBox, true, 0),
        addCell(CELL_HAR_HABAYIS, 'HAR_HABAYIS', harBox, true, 8),
        addCell(CELL_EZRAS_NASHIM, 'EZRAS_NASHIM', new THREE.Box3(), true, 0),
        addCell(CELL_AZARAH, 'AZARAH', azarahBox, true, 12),
        addCell(CELL_ULAM, 'ULAM', ulamBox, false, house.height),
        addCell(CELL_HEICHAL, 'HEICHAL', heichalBox, false, house.height),
        addCell(CELL_DEVIR, 'DEVIR', devirBox, false, 20),
        addCell(CELL_HULDAH_TUNNELS, 'HULDAH_TUNNELS', new THREE.Box3(), false, 0),
        addCell(CELL_MATMONIYOS_MOKED, 'MATMONIYOS_MOKED', matmoniyosBox, false, 0),
      ];

      addEdge({
        id: 'rishon-outer-east',
        a: CELL_EXTERIOR_MOUNT,
        b: CELL_HAR_HABAYIS,
        polygon: makeYZPortal(outer.x1, 0, 15, -7, 7, s),
        enabled: true,
      });
      addEdge({
        id: 'rishon-inner-east',
        a: CELL_HAR_HABAYIS,
        b: CELL_AZARAH,
        polygon: makeYZPortal(inner.x1, 0, 15, -7, 7, s),
        enabled: true,
      });
      addEdge({
        id: 'rishon-ulam-opening',
        a: CELL_AZARAH,
        b: CELL_ULAM,
        polygon: makeYZPortal(-56, 0, 30, -10, 10, s),
        enabled: true,
      });
      addEdge({
        id: 'rishon-heichal-doorway',
        a: CELL_ULAM,
        b: CELL_HEICHAL,
        polygon: makeYZPortal(-68, 0, 20, -5, 5, s),
        enabled: true,
      });
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) addEdge({
        id: `rishon-window-${side}-${i}`, a: CELL_AZARAH, b: CELL_HEICHAL, enabled: true,
        polygon: makeXYPortal(-111.5 + i * 8, -108.5 + i * 8, 20, 26, side * 10, s),
      });
      // The closed veil occludes the Devir even with both olivewood leaves open.
    } else {
      // Mishkan / Shiloh / Givon
      const plan = era === 'shiloh' ? ERA_LAYOUT.shiloh : ERA_LAYOUT.mishkan;
      const c = plan.courtyard;
      const t = plan.tent;

      const azarahBox = amosBoxToWorld({ x: [c.x0, c.x1], y: [0, 15], z: [c.z0, c.z1] }, s);
      const heichalBox = amosBoxToWorld({ x: [plan.parochesX, t.x1], y: [0, t.height], z: [-t.halfWidth, t.halfWidth] }, s);
      const devirBox = amosBoxToWorld({ x: [t.x0, plan.parochesX], y: [0, t.height], z: [-t.halfWidth, t.halfWidth] }, s);

      this.cells = [
        addCell(CELL_EXTERIOR_MOUNT, 'EXTERIOR_MOUNT', exteriorBox, true, 0),
        addCell(CELL_HAR_HABAYIS, 'HAR_HABAYIS', azarahBox.clone(), true, 5),
        addCell(CELL_EZRAS_NASHIM, 'EZRAS_NASHIM', new THREE.Box3(), true, 0),
        addCell(CELL_AZARAH, 'AZARAH', azarahBox, true, 5),
        addCell(CELL_ULAM, 'ULAM', new THREE.Box3(), false, 0),
        addCell(CELL_HEICHAL, 'HEICHAL', heichalBox, false, t.height),
        addCell(CELL_DEVIR, 'DEVIR', devirBox, false, t.height),
        addCell(CELL_HULDAH_TUNNELS, 'HULDAH_TUNNELS', new THREE.Box3(), false, 0),
        addCell(CELL_MATMONIYOS_MOKED, 'MATMONIYOS_MOKED', new THREE.Box3(), false, 0),
      ];

      addEdge({
        id: `${era}-courtyard-masach`,
        a: CELL_EXTERIOR_MOUNT,
        b: CELL_AZARAH,
        polygon: makeYZPortal(c.x1, 0, 5, -10, 10, s),
        enabled: true,
      });
      addEdge({
        id: `${era}-ohel-masach`,
        a: CELL_AZARAH,
        b: CELL_HEICHAL,
        polygon: makeYZPortal(t.x1, 0, t.height, -t.halfWidth, t.halfWidth, s),
        enabled: true,
      });
      addEdge({
        id: `${era}-paroches`,
        a: CELL_HEICHAL,
        b: CELL_DEVIR,
        polygon: makeYZPortal(plan.parochesX, 0, t.height, -GIVON_PAROCHES_HALF, GIVON_PAROCHES_HALF, s),
        enabled: era === 'givon',
      });
    }

    this.houseShell.makeEmpty();
    for (const id of HOUSE_CELLS) this.houseShell.union(this.cells[id]!.bounds);
    // Include both faces of reveals, the full width of the Ulam and the
    // passages into the wings. Only strictly interior boxes get a single bit.
    this.houseShell.expandByVector(new THREE.Vector3(7, 3, this.era === 'bayis_shlishi' ? 40 : 4).multiplyScalar(AMAH * s));
    this.portals = edges;
    this.adjacency = Array.from({ length: CELL_COUNT }, () => []);
    for (const edge of edges) {
      const bounds = new THREE.Box3().setFromPoints([...edge.polygon]);
      if (edge.corridorBox) bounds.union(edge.corridorBox);
      this.portalBounds.push(bounds);
      this.adjacency[edge.a]!.push(edge);
      this.adjacency[edge.b]!.push(edge);
    }
  }

  /**
   * Whether an eye above the court sees down one of the open stairs of the Huldah Gates into the tunnel in `box`. Its line of sight goes
   * over the head of the stairs, through the open north end of the hood, and in under the edge of the court.
   */
  looksIntoHuldah(eye: THREE.Vector3, box: THREE.Box3): boolean {
    for (const { layout: { shaft, exit, exitY, deckBase, half, profile }, mouth, inverse, shell } of this.tunnels) {
      if (!shell.intersectsBox(box)) continue;
      const { x, y, z } = this.mouthEye.copy(eye).applyMatrix4(inverse);
      const away = shaft - z;
      if (away <= HULDAH_MOUTH.hood || away > HULDAH_MOUTH.reach) continue;
      // Too steep, and the hood hides the mouth. Too flat, and the court before the stairs hides it.
      if (y - profile(shaft) > away * HULDAH_MOUTH.steepest || (y - deckBase) * (shaft - exit) < (exitY - deckBase) * away) continue;
      // Between the side walls, at the end of the hood and at the mouth.
      if (Math.abs(x) - half < 2 * half * (away / HULDAH_MOUTH.hood - 1) && !this.courtsHide(eye, mouth, half)) return true;
    }
    return false;
  }

  /** Whether a wall of an inner court stands before the whole mouth of a stair, which is `half` metres wide on each side. */
  private courtsHide(eye: THREE.Vector3, mouth: THREE.Vector3, half: number): boolean {
    const unit = AMAH * this.amahScale, shift = SCALE_PIVOT_METERS[0] * (1 - this.amahScale);
    const ex = (eye.x - shift) / unit, ez = eye.z / unit, dx = (mouth.x - eye.x) / unit, dz = mouth.z / unit - ez;
    for (const [x0, x1, deep, top, sill, gates, west = 5] of this.screens) for (let side = 0; side < 4; side++) {
      const t = side < 2 ? ((side ? x1 : x0) - ex) / dx : ((side < 3 ? -deep : deep) - ez) / dz;
      const y = (eye.y + t * (mouth.y - eye.y)) / unit;
      if (!(t > 0 && t < 1 && y < top)) continue;
      const u = side < 2 ? ez + t * dz : ex + t * dx, wide = half * t / unit;
      if (side < 2 ? Math.abs(u) + wide > deep : u - wide < x0 || u + wide > x1) continue;
      // Not through an open gate, 10 amos wide.
      if (y < sill || (side < 2 ? Math.abs(u) > (side ? 5 : west) + wide : gates.every((gate) => Math.abs(u - gate) > 5 + wide))) return true;
    }
    return false;
  }

  private tunnelAt(point: THREE.Vector3): Tunnel | undefined {
    for (const tunnel of this.tunnels) {
      if (!tunnel.shell.containsPoint(point)) continue;
      const { layout } = tunnel;
      const { x, y, z } = this.local.copy(point).applyMatrix4(tunnel.inverse);
      if (Math.abs(x) < layout.half && z > layout.shaft && z < layout.start
        && y > layout.floor(z) && y < huldahCeiling(layout, x, z)) return tunnel;
    }
    return undefined;
  }

  /** Innermost actual volume, never the intervening space between passages. */
  locateCell(point: THREE.Vector3): PortalCellId {
    for (const id of HOUSE_CELLS) if (this.cells[id]!.bounds.containsPoint(point)) return id;
    if (this.tunnelAt(point)) return CELL_HULDAH_TUNNELS;
    if (this.vault.containsPoint(point)) return CELL_MATMONIYOS_MOKED;
    for (const room of this.moked) if (room.containsPoint(point)) return CELL_MATMONIYOS_MOKED;
    for (let id = CELL_AZARAH; id > CELL_EXTERIOR_MOUNT; id--) {
      if (this.cells[id]!.bounds.containsPoint(point)) return id as PortalCellId;
    }
    return CELL_EXTERIOR_MOUNT;
  }

  /** Recursively intersect portal projections. Open courts share a skyline:
   * every outdoor cell remains reachable over the walls. Only closed volumes
   * can exclude objects, and only after a complete traversal. */
  traversePortals(
    camera: THREE.Camera,
    options: {
      readonly cutaway?: boolean; readonly roofOff?: boolean; readonly aerial?: boolean;
      readonly overview?: boolean; readonly exact?: boolean; readonly maxDepth?: number;
      readonly viewProjection?: THREE.Matrix4; readonly trace?: boolean;
    } = {},
  ): PortalTraversalResult {
    if (!options.viewProjection) camera.updateWorldMatrix(true, false);
    const eye = this.eye.setFromMatrixPosition(camera.matrixWorld);
    const cameraCell = this.locateCell(eye);
    const cutawayOverride = !!(options.cutaway || options.roofOff);
    const clippedPortals: ClippedPortalResult[] = [];
    const result = (visibleCellMask: number): PortalTraversalResult =>
      ({ visibleCellMask, cameraCell, cutawayOverride, clippedPortals });
    const maxDepth = options.maxDepth ?? 8;
    const open = this.cells[cameraCell]!.openSky;
    const unit = AMAH * this.amahScale;
    const vp = options.viewProjection ?? _viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const determinant = vp.determinant();
    if (cutawayOverride || options.exact || options.aerial || options.overview
      || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera || (camera as THREE.ArrayCamera).isArrayCamera
      || (open && (eye.y > 24 * unit || eye.length() > 540 * unit))
      || ((HOUSE_MASK & cellBit(cameraCell)) && eye.y > this.cells[cameraCell]!.bounds.max.y - 2 * unit)
      || (this.era === 'bayis_rishon' && cameraCell === CELL_ULAM)
      || this.vault.containsPoint(eye) // the Matmoniyos exhibit is an open cutaway
      || !Number.isFinite(determinant) || !Number.isFinite(eye.lengthSq())
      || Math.abs(determinant) < 1e-12 || !(maxDepth > 0)) return result(ALL_CELLS_MASK);

    // At a threshold, inside the Amah Traksin, or in an open shaft the
    // clipping plane can straddle either room. Keep both sides in full.
    const slack = Math.max(0.7 * unit, (camera as THREE.PerspectiveCamera).near);
    for (const bounds of this.portalBounds) if (bounds.distanceToPoint(eye) <= slack) return result(ALL_CELLS_MASK);
    if (open && (this.houseShell.containsPoint(eye) || this.mokedShells.some(b => b.containsPoint(eye)))) {
      return result(ALL_CELLS_MASK);
    }
    const tunnel = this.tunnelAt(eye);
    if (!tunnel) for (const t of this.tunnels) {
      if (t.shell.containsPoint(eye)) return result(ALL_CELLS_MASK);
    }
    const insideMoked = cameraCell === CELL_MATMONIYOS_MOKED;
    const inHall = insideMoked && this.moked[0]!.containsPoint(eye);
    let visible = open ? OPEN_CELLS : cellBit(cameraCell);
    // In the optional Third Temple courtyard, a ray between two points
    // below the walls must cross an opening. Never apply this to the skyline.
    const court = this.cells[CELL_EZRAS_NASHIM]!;
    if (open && !this.lowCourt.isEmpty() && eye.y > 0 && eye.y < court.wallTopMeters - slack
      && court.bounds.distanceToPoint(eye) > slack
      && !this.adjacency[CELL_EZRAS_NASHIM]!.some(edge => projectQuadToNdcRect(edge.polygon, vp))) {
      visible &= ~cellBit(CELL_EZRAS_NASHIM);
    }
    const visit = (cell: PortalCellId, rect: ScreenRect, path: number, depth: number): void => {
      for (const edge of this.adjacency[cell]!) {
        const target = cell === edge.a ? edge.b : edge.a;
        if (path & cellBit(target)) continue;
        if (tunnel && edge !== tunnel.entry && edge !== tunnel.exit) continue;
        if (insideMoked && (inHall ? edge.id === 'sheni-moked-tadi' : edge.id === 'sheni-moked-gate')) continue;
        const outdoor = this.cells[target]!.openSky;
        if (open && outdoor && (options.trace === false || cell !== cameraCell)) continue;
        let projected = projectQuadToNdcRect(edge.polygon, vp);
        if (!projected) continue;
        if (edge.secondaryPolygon) {
          // Opposite folds: the same ray must clear BOTH curtains. Intersection
          // is symmetric, including when looking east from the Devir.
          const second = projectQuadToNdcRect(edge.secondaryPolygon, vp);
          if (!second) continue;
          projected = rectIntersection(projected, second);
          if (!projected) continue;
        }
        const clipped = rectIntersection(rect, projected);
        if (!clipped) continue;
        if (depth >= maxDepth) { visible = ALL_CELLS_MASK; return; }
        if (options.trace !== false || tunnel || insideMoked) clippedPortals.push({
          portalId: edge.id, fromCell: cell, toCell: target, screenRect: clipped, depth: depth + 1,
        });
        if (outdoor) {
          // From an enclosure the existing doorway/window planes refine the
          // outdoor view. Never gate a distant facade by a low court opening.
          if (!open) {
            visible |= OPEN_CELLS;
            if (tunnel || insideMoked) visible |= HOUSE_MASK;
            else visible |= cellBit(CELL_HULDAH_TUNNELS) | cellBit(CELL_MATMONIYOS_MOKED);
          }
          continue;
        }
        visible |= cellBit(target);
        visit(target, clipped, path | cellBit(target), depth + 1);
      }
    };
    if (open) {
      for (let id = CELL_EXTERIOR_MOUNT; id <= CELL_AZARAH; id++) {
        if (!this.cells[id]!.bounds.isEmpty()) visit(id as PortalCellId, FULL_NDC_RECT, 1 << id, 0);
      }
    } else {
      visit(cameraCell, FULL_NDC_RECT, visible, 0);
    }
    return result(visible);
  }

  /** Only boxes strictly inside an enclosure can be rejected from outside.
   * Keep boundary-spanning batches and reveals visible from either side. */
  computeCellMembershipMask(box: THREE.Box3): number {
    if (box.isEmpty()) return ALL_CELLS_MASK;
    const pad = 0.65 * AMAH * this.amahScale;
    const { min, max } = box;
    let mask = 0;
    for (const id of HOUSE_CELLS) {
      const room = this.cells[id]!.bounds;
      if (!room.intersectsBox(box)) continue;
      if (!(id === CELL_ULAM && this.era === 'bayis_rishon')
        && min.x > room.min.x + pad && max.x < room.max.x - pad
        && min.y > room.min.y + pad && max.y < room.max.y - 3 * pad
        && min.z > room.min.z + pad && max.z < room.max.z - pad) return cellBit(id);
      mask |= cellBit(id);
    }
    if (this.houseShell.intersectsBox(box)) mask |= HOUSE_MASK;
    if (this.lowCourt.containsBox(box)) return cellBit(CELL_EZRAS_NASHIM);
    // A tunnel's lining can sit just outside the walkable volume.
    for (const { layout, inverse, shell } of this.tunnels) {
      if (!shell.intersectsBox(box)) continue;
      // Local -d rises toward the shaft. Test against the highest floor
      // and lowest vault spring across the box, leaving the lining shared.
      const b = this.localBox.copy(box).applyMatrix4(inverse);
      if (b.min.x > -layout.half + 0.15 && b.max.x < layout.half - 0.15
        && b.min.z > layout.shaft + 0.2 && b.max.z < layout.start - 0.2
        && b.min.y > layout.floor(b.min.z) && b.max.y < layout.profile(b.max.z) + 3) {
        return cellBit(CELL_HULDAH_TUNNELS);
      }
      mask |= cellBit(CELL_HULDAH_TUNNELS);
    }
    if (this.vault.intersectsBox(box)) mask |= cellBit(CELL_MATMONIYOS_MOKED);
    for (let i = 0; i < this.moked.length; i++) {
      if (this.moked[i]!.containsBox(box)) return cellBit(CELL_MATMONIYOS_MOKED);
      if (this.mokedShells[i]!.intersectsBox(box)) mask |= cellBit(CELL_MATMONIYOS_MOKED);
    }
    for (let id = CELL_AZARAH; id > CELL_EXTERIOR_MOUNT; id--) {
      const room = this.cells[id]!.bounds;
      if (room.intersectsBox(box)) mask |= 1 << id;
      if (room.containsBox(box) && !(id === CELL_EZRAS_NASHIM && !this.lowCourt.isEmpty())) return mask;
    }
    return mask | cellBit(CELL_EXTERIOR_MOUNT);
  }

  /**
   * Fast visibility check for any world-metre `box` against a `visibleCellMask`
   * returned by `traversePortals()`. Pass precomputed `precomputedCellMask` for O(1)
   * bitwise `&` without touching bounds!
   */
  isBoxVisibleInCells(
    box: THREE.Box3,
    visibleCellMask: number,
    precomputedCellMask?: number,
  ): boolean {
    if ((visibleCellMask & ALL_CELLS_MASK) === ALL_CELLS_MASK) return true;
    if (visibleCellMask === 0 || box.isEmpty()) return false;
    const boxMask = precomputedCellMask ?? this.computeCellMembershipMask(box);
    return (boxMask & visibleCellMask) !== 0;
  }
}

/**
 * Standalone helper testing whether `box` is visible given `cellMask` and either
 * an explicit `boxCellMask` or a `PortalVisibilityGraph` / cell bounds array.
 */
export function isBoxVisibleInCells(
  box: THREE.Box3,
  cellMask: number,
  graphOrCellBounds?: PortalVisibilityGraph | readonly THREE.Box3[] | number,
): boolean {
  if ((cellMask & ALL_CELLS_MASK) === ALL_CELLS_MASK) return true;
  if (cellMask === 0 || box.isEmpty()) return false;

  if (typeof graphOrCellBounds === 'number') {
    return (graphOrCellBounds & cellMask) !== 0;
  }
  if (graphOrCellBounds instanceof PortalVisibilityGraph) {
    return graphOrCellBounds.isBoxVisibleInCells(box, cellMask);
  }
  if (Array.isArray(graphOrCellBounds)) {
    for (let i = 0; i < graphOrCellBounds.length; i++) {
      if ((cellMask & (1 << i)) === 0) continue;
      const b = graphOrCellBounds[i];
      if (b && !b.isEmpty() && b.intersectsBox(box)) return true;
    }
    return false;
  }
  return true;
}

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
import { ERA_LAYOUT, type TempleEraId } from '../data/eras';
import { HERODIAN_AMOS } from '../data/herodianMount';
import { templeAmosToWorldMeters } from '../data/units';

export const CELL_EXTERIOR_MOUNT = 0;
export const CELL_HAR_HABAYIS = 1;
export const CELL_EZRAS_NASHIM = 2;
export const CELL_AZARAH = 3;
export const CELL_ULAM = 4;
export const CELL_HEICHAL = 5;
export const CELL_DEVIR = 6;
export const CELL_HULDAH_TUNNELS = 7;
export const CELL_MATMONIYOS_MOKED = 8;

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

/** Subterranean Matmoniyos vault bounds in amos (matches `MATMONIYOS_BOUNDS`). */
const MATMONIYOS_AMOS: Bounds = {
  x: [-130.6, -109.5],
  y: [-12.4, -5.6],
  z: [-6.8, 13.5],
};

/** Beis HaMoked northern tunnel & mikveh descent bounds in amos. */
const MOKED_AMOS: Bounds = {
  x: [-108, -72],
  y: [-10, 16.5],
  z: [-106, -62],
};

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
  if (minX >= maxX - 1e-5 || minY >= maxY - 1e-5) return null;
  return { minX, minY, maxX, maxY };
}

function rectUnion(a: ScreenRect, b: ScreenRect): ScreenRect {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function rectContains(outer: ScreenRect, inner: ScreenRect): boolean {
  return (
    inner.minX >= outer.minX - 1e-5 &&
    inner.minY >= outer.minY - 1e-5 &&
    inner.maxX <= outer.maxX + 1e-5 &&
    inner.maxY <= outer.maxY + 1e-5
  );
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
 * the near plane (`w + z >= 0`, i.e., `z_ndc >= -1`) and frustum bounds.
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

  // Clip against near plane: w + z >= 0 (standard WebGL clip space [-w, w])
  let outCount = 0;
  for (let i = 0; i < count; i++) {
    const curr = _clipPolyA[i]!;
    const prev = _clipPolyA[(i + count - 1) % count]!;
    const currDist = curr.w + curr.z;
    const prevDist = prev.w + prev.z;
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

  // Also clip against far plane: w - z >= 0
  outCount = 0;
  for (let i = 0; i < count; i++) {
    const curr = _clipPolyB[i]!;
    const prev = _clipPolyB[(i + count - 1) % count]!;
    const currDist = curr.w - curr.z;
    const prevDist = prev.w - prev.z;
    const currIn = currDist >= 0;
    const prevIn = prevDist >= 0;

    if (currIn !== prevIn) {
      const denom = prevDist - currDist;
      const t = Math.abs(denom) > 1e-12 ? prevDist / denom : 0.5;
      _clipPolyA[outCount++]!.set(
        prev.x + (curr.x - prev.x) * t,
        prev.y + (curr.y - prev.y) * t,
        prev.z + (curr.z - prev.z) * t,
        prev.w + (curr.w - prev.w) * t,
      );
    }
    if (currIn) {
      _clipPolyA[outCount++]!.copy(curr);
    }
  }
  count = outCount;
  if (count < 3) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < count; i++) {
    const v = _clipPolyA[i]!;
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
      minX: Math.max(-1, minX),
      minY: Math.max(-1, minY),
      maxX: Math.min(1, maxX),
      maxY: Math.min(1, maxY),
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

  private readonly bestRects: (ScreenRect | null)[] = Array.from({ length: CELL_COUNT }, () => null);
  private readonly frustum = new THREE.Frustum();

  constructor(config: PortalGraphConfig = {}) {
    this.era = config.era ?? 'bayis_shlishi';
    this.amahScale = config.amahScale ?? 1;
    this.ezrasNashimIncluded = config.ezrasNashimIncluded ?? false;
    this.doubleParoches = config.doubleParoches ?? true;
    this.rebuild();
  }

  get config(): Required<PortalGraphConfig> {
    return {
      era: this.era,
      amahScale: this.amahScale,
      ezrasNashimIncluded: this.ezrasNashimIncluded,
      doubleParoches: this.doubleParoches,
    };
  }

  configure(config: PortalGraphConfig): void {
    const nextEra = config.era ?? this.era;
    const nextScale = config.amahScale !== undefined && config.amahScale > 0 && Number.isFinite(config.amahScale)
      ? config.amahScale
      : this.amahScale;
    const nextNashim = config.ezrasNashimIncluded ?? this.ezrasNashimIncluded;
    const nextDouble = config.doubleParoches ?? this.doubleParoches;

    if (
      nextEra === this.era &&
      nextScale === this.amahScale &&
      nextNashim === this.ezrasNashimIncluded &&
      nextDouble === this.doubleParoches
    ) {
      return;
    }

    this.era = nextEra;
    this.amahScale = nextScale;
    this.ezrasNashimIncluded = nextNashim;
    this.doubleParoches = nextDouble;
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

    if (era === 'bayis_shlishi') {
      const nashimOn = this.ezrasNashimIncluded;
      const harBox = amosBoxToWorld(
        { x: [-HAR_HABAYIS.half, HAR_HABAYIS.half], y: [LEVELS.approach, 115], z: [-HAR_HABAYIS.half, HAR_HABAYIS.half] },
        s,
      );
      const nashimBox = amosBoxToWorld(
        { x: [100, 186], y: [0, 22], z: [-67.5, 67.5] },
        s,
      );
      const azarahBox = amosBoxToWorld(
        { x: [-50, 100], y: [0, 110], z: [-54, 54] },
        s,
      );
      const ulamBox = amosBoxToWorld(ULAM.interior, s);
      const heichalBox = amosBoxToWorld(HEICHAL.interior, s);
      const devirBox = amosBoxToWorld(KODESH_HAKODASHIM.interior, s);
      // Huldah tunnels belong to Second Temple Herodian mount; keep tiny empty placeholder in Shlishi
      const huldahBox = new THREE.Box3();
      const matmoniyosBox = amosBoxToWorld(MATMONIYOS_AMOS, s);
      matmoniyosBox.union(amosBoxToWorld(MOKED_AMOS, s));

      this.cells = [
        addCell(CELL_EXTERIOR_MOUNT, 'EXTERIOR_MOUNT', exteriorBox, true, 0),
        addCell(CELL_HAR_HABAYIS, 'HAR_HABAYIS', harBox, true, HAR_HABAYIS.wallHeight),
        addCell(CELL_EZRAS_NASHIM, 'EZRAS_NASHIM', nashimBox, true, 14),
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
        // Har HaBayis <-> Ezras Nashim (East + North/South gates of Ezras Nashim)
        addEdge({
          id: 'shlishi-nashim-east',
          a: CELL_HAR_HABAYIS,
          b: CELL_EZRAS_NASHIM,
          polygon: makeYZPortal(186, 0, 11, -6, 6, s),
          enabled: true,
        });
        addEdge({
          id: 'shlishi-nashim-north',
          a: CELL_HAR_HABAYIS,
          b: CELL_EZRAS_NASHIM,
          polygon: makeXYPortal(140, 148, 0, 10, -67.5, s),
          enabled: true,
        });
        addEdge({
          id: 'shlishi-nashim-south',
          a: CELL_HAR_HABAYIS,
          b: CELL_EZRAS_NASHIM,
          polygon: makeXYPortal(140, 148, 0, 10, 67.5, s),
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
        polygon: makeYZPortal(PARTITION.opening.x[1], PARTITION.opening.y[0], PARTITION.opening.y[1], -2, 2, s),
        enabled: true,
      });

      // Subterranean Matmoniyos & Moked shaft
      addEdge({
        id: 'shlishi-moked-shaft',
        a: CELL_AZARAH,
        b: CELL_MATMONIYOS_MOKED,
        polygon: makeXZPortal(-88, -76, 4, -54, -46, s),
        enabled: true,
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
      const nashimBox = amosBoxToWorld(
        { x: [sheni.nashim.x0, sheni.nashim.x1], y: [lv.nashim, lv.nashim + 22], z: [-sheni.nashim.halfWidth, sheni.nashim.halfWidth] },
        s,
      );
      const azarahBox = amosBoxToWorld(
        { x: [sheni.azarah.x0, sheni.azarah.x1], y: [lv.yisrael, ceilTop + 40], z: [-sheni.azarah.halfWidth, sheni.azarah.halfWidth] },
        s,
      );
      const ulamBox = amosBoxToWorld({ x: [-67, -51], y: [lv.ulam, ceilTop], z: [-10, 10] }, s);
      const heichalBox = amosBoxToWorld({ x: [-113.05, -73], y: [lv.ulam, ceilTop], z: [-10, 10] }, s);
      const devirBox = amosBoxToWorld({ x: [-134, -113.95], y: [lv.ulam, ceilTop], z: [-10, 10] }, s);

      const huldahBox = isHerod
        ? amosBoxToWorld(
            {
              x: [HERODIAN_AMOS.doubleGate[0] - 24, HERODIAN_AMOS.tripleGate[0] + 24],
              y: [-28, 2],
              z: [HERODIAN_AMOS.doubleGate[1] - 88, HERODIAN_AMOS.tripleGate[1] + 8],
            },
            s,
          )
        : new THREE.Box3();
      const matmoniyosBox = amosBoxToWorld(MATMONIYOS_AMOS, s);
      matmoniyosBox.union(amosBoxToWorld(MOKED_AMOS, s));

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
        // Double & Triple Huldah Tunnels (Southern Steps -> Tunnels -> Esplanade)
        addEdge({
          id: 'sheni-huldah-double-south',
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HULDAH_TUNNELS,
          polygon: makeXYPortal(HERODIAN_AMOS.doubleGate[0] - 12, HERODIAN_AMOS.doubleGate[0] + 12, -26, -12, HERODIAN_AMOS.doubleGate[1], s),
          enabled: true,
        });
        addEdge({
          id: 'sheni-huldah-double-exit',
          a: CELL_HULDAH_TUNNELS,
          b: CELL_HAR_HABAYIS,
          polygon: makeXZPortal(HERODIAN_AMOS.doubleGate[0] - 12, HERODIAN_AMOS.doubleGate[0] + 12, 0.1, HERODIAN_AMOS.doubleGate[1] - 84, HERODIAN_AMOS.doubleGate[1] - 62, s),
          enabled: true,
        });
        addEdge({
          id: 'sheni-huldah-triple-south',
          a: CELL_EXTERIOR_MOUNT,
          b: CELL_HULDAH_TUNNELS,
          polygon: makeXYPortal(HERODIAN_AMOS.tripleGate[0] - 16, HERODIAN_AMOS.tripleGate[0] + 16, -26, -12, HERODIAN_AMOS.tripleGate[1], s),
          enabled: true,
        });
        addEdge({
          id: 'sheni-huldah-triple-exit',
          a: CELL_HULDAH_TUNNELS,
          b: CELL_HAR_HABAYIS,
          polygon: makeXZPortal(HERODIAN_AMOS.tripleGate[0] - 16, HERODIAN_AMOS.tripleGate[0] + 16, 0.1, HERODIAN_AMOS.tripleGate[1] - 84, HERODIAN_AMOS.tripleGate[1] - 62, s),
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

      // Era-specific offset double Parochos (*Amah Traksin*, Yoma 5:1)
      if (this.doubleParoches) {
        const edge = TRAKSIN_CLEAR_EDGE - TRAKSIN_GATHER;
        addEdge({
          id: 'sheni-paroches-traksin',
          a: CELL_HEICHAL,
          b: CELL_DEVIR,
          polygon: makeYZPortal(TRAKSIN_OUTER_X, lv.ulam, lv.ulam + 30, edge, 10, s),
          secondaryPolygon: makeYZPortal(TRAKSIN_INNER_X, lv.ulam, lv.ulam + 30, -10, -edge, s),
          corridorBox: amosBoxToWorld(
            { x: [TRAKSIN_INNER_X - 0.1, TRAKSIN_OUTER_X + 0.1], y: [lv.ulam, lv.ulam + 30], z: [-10, 10] },
            s,
          ),
          enabled: true,
        });
      } else {
        addEdge({
          id: 'sheni-paroches-single',
          a: CELL_HEICHAL,
          b: CELL_DEVIR,
          polygon: makeYZPortal(TRAKSIN_OUTER_X, lv.ulam, lv.ulam + 30, -2, 2, s),
          enabled: true,
        });
      }

      // Beis HaMoked & Matmoniyos subterranean link
      addEdge({
        id: 'sheni-moked-tunnel',
        a: CELL_AZARAH,
        b: CELL_MATMONIYOS_MOKED,
        polygon: makeXYPortal(-88, -74, lv.kohanim - 2, lv.kohanim + 8, -sheni.azarah.halfWidth, s),
        enabled: true,
      });
    } else if (era === 'bayis_rishon') {
      const rishon = ERA_LAYOUT.bayis_rishon;
      const outer = rishon.outerCourt;
      const inner = rishon.innerCourt;
      const house = rishon.house;

      const harBox = amosBoxToWorld({ x: [outer.x0, outer.x1], y: [-4, 45], z: [outer.z0, outer.z1] }, s);
      const azarahBox = amosBoxToWorld({ x: [inner.x0, inner.x1], y: [0, 45], z: [inner.z0, inner.z1] }, s);
      const ulamBox = amosBoxToWorld({ x: [-68, house.x1], y: [0, house.height], z: [-10, 10] }, s);
      const heichalBox = amosBoxToWorld({ x: [-114, -68], y: [0, house.height], z: [-10, 10] }, s);
      const devirBox = amosBoxToWorld({ x: [-134, -114], y: [0, 20], z: [-10, 10] }, s);
      const matmoniyosBox = amosBoxToWorld(MATMONIYOS_AMOS, s);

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
        polygon: makeYZPortal(house.x1, 0, 20, -10, 10, s),
        enabled: true,
      });
      addEdge({
        id: 'rishon-heichal-doorway',
        a: CELL_ULAM,
        b: CELL_HEICHAL,
        polygon: makeYZPortal(-68, 0, 20, -5, 5, s),
        enabled: true,
      });
      addEdge({
        id: 'rishon-devir-doors',
        a: CELL_HEICHAL,
        b: CELL_DEVIR,
        polygon: makeYZPortal(-114, 0, 14, -2.5, 2.5, s),
        enabled: true,
      });
    } else {
      // Mishkan / Shiloh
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
        polygon: makeYZPortal(plan.parochesX, 0, t.height, -1.85, 1.85, s),
        enabled: true,
      });
    }

    this.portals = edges;
    this.adjacency = Array.from({ length: CELL_COUNT }, () => []);
    for (const edge of edges) {
      this.adjacency[edge.a]!.push(edge);
      this.adjacency[edge.b]!.push(edge);
    }
  }

  /**
   * Locate the innermost Halachic cell containing `worldPos` (in metres).
   * Enclosed cells (Devir -> Heichal -> Ulam -> Tunnels/Matmoniyos) take precedence
   * over concentric open-air courtyards (`Azarah` -> `EzrasNashim` -> `HarHaBayis` -> `Exterior`).
   */
  locateCell(worldPos: THREE.Vector3): PortalCellId {
    const priority: readonly PortalCellId[] = [
      CELL_DEVIR,
      CELL_HEICHAL,
      CELL_ULAM,
      CELL_HULDAH_TUNNELS,
      CELL_MATMONIYOS_MOKED,
      CELL_AZARAH,
      CELL_EZRAS_NASHIM,
      CELL_HAR_HABAYIS,
      CELL_EXTERIOR_MOUNT,
    ];
    for (const id of priority) {
      const box = this.cells[id]!.bounds;
      if (!box.isEmpty() && box.containsPoint(worldPos)) return id;
    }
    return CELL_EXTERIOR_MOUNT;
  }

  /**
   * Recursive frustum-clipped portal traversal from `camera`.
   *
   * - When `cutaway === true` (roof-off / X-ray / cutaway mode), immediately returns
   *   `ALL_CELLS_MASK` with `cutawayOverride: true` so cutaways never clip interior rooms.
   * - Open-sky courtyards visible over perimeter walls (camera Y above separating wall
   *   or in an open-sky cell with frustum overlap) are included conservatively alongside
   *   strictly portal-clipped enclosed interiors (`ULAM`, `HEICHAL`, `DEVIR`,
   *   `HULDAH_TUNNELS`, `MATMONIYOS_MOKED`).
   */
  traversePortals(
    camera: THREE.Camera,
    options: { readonly cutaway?: boolean; readonly maxDepth?: number } = {},
  ): PortalTraversalResult {
    const cutaway = options.cutaway ?? false;
    const maxDepth = options.maxDepth ?? 8;

    camera.updateMatrixWorld();
    const camCell = this.locateCell(camera.position);

    if (cutaway) {
      return {
        visibleCellMask: ALL_CELLS_MASK,
        cameraCell: camCell,
        cutawayOverride: true,
        clippedPortals: [],
      };
    }

    _viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(_viewProj);

    for (let i = 0; i < CELL_COUNT; i++) this.bestRects[i] = null;
    this.bestRects[camCell] = FULL_NDC_RECT;

    let visibleMask = cellBit(camCell);
    const clippedPortals: ClippedPortalResult[] = [];

    const visit = (cell: PortalCellId, currentRect: ScreenRect, depth: number): void => {
      if (depth >= maxDepth) return;

      const edges = this.adjacency[cell]!;
      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i]!;
        const target: PortalCellId = edge.a === cell ? edge.b : edge.a;

        let projected = projectQuadToNdcRect(edge.polygon, _viewProj);
        if (!projected) continue;

        // Bayis Sheni / Ezra double Parochos (*Amah Traksin*) sequential gate check
        if (edge.secondaryPolygon && edge.corridorBox) {
          const inTraksinGap = edge.corridorBox.containsPoint(camera.position);
          if (!inTraksinGap) {
            // Camera must see through BOTH the near opening and far opening in sequence
            const fromA = cell === edge.a;
            const firstQuad = fromA ? edge.polygon : edge.secondaryPolygon;
            const secondQuad = fromA ? edge.secondaryPolygon : edge.polygon;
            const r1 = projectQuadToNdcRect(firstQuad, _viewProj);
            if (!r1) continue;
            const clipped1 = rectIntersection(currentRect, r1);
            if (!clipped1) continue;
            const r2 = projectQuadToNdcRect(secondQuad, _viewProj);
            if (!r2) continue;
            projected = rectIntersection(clipped1, r2);
            if (!projected) continue;
          } else {
            const rOther = cell === edge.a ? projectQuadToNdcRect(edge.polygon, _viewProj) : projectQuadToNdcRect(edge.secondaryPolygon, _viewProj);
            if (!rOther) continue;
            projected = rOther;
          }
        }

        const clipped = rectIntersection(currentRect, projected);
        if (!clipped) continue;

        visibleMask |= cellBit(target);
        clippedPortals.push({
          portalId: edge.id,
          fromCell: cell,
          toCell: target,
          screenRect: clipped,
          depth: depth + 1,
        });

        const prevBest = this.bestRects[target];
        if (prevBest && rectContains(prevBest, clipped)) continue;
        this.bestRects[target] = prevBest ? rectUnion(prevBest, clipped) : clipped;
        visit(target, clipped, depth + 1);
      }
    };

    visit(camCell, FULL_NDC_RECT, 0);

    // Open-air sky visibility: when the camera stands in an open-sky courtyard or
    // above its enclosing wall height, other open-sky courtyards inside the camera
    // frustum remain visible over the open walls (while enclosed roofs stay portal-gated).
    const camCellDef = this.cells[camCell]!;
    if (camCellDef.openSky) {
      for (let i = 0; i < CELL_COUNT; i++) {
        const candidate = this.cells[i]!;
        if (!candidate.openSky || candidate.bounds.isEmpty()) continue;
        if ((visibleMask & cellBit(candidate.id)) !== 0) continue;
        const canSeeOverWall =
          camera.position.y >= Math.min(camCellDef.wallTopMeters, candidate.wallTopMeters) - 0.1 ||
          candidate.bounds.max.y > camCellDef.wallTopMeters;
        if (canSeeOverWall && this.frustum.intersectsBox(candidate.bounds)) {
          visibleMask |= cellBit(candidate.id);
        }
      }
    }

    return {
      visibleCellMask: visibleMask,
      cameraCell: camCell,
      cutawayOverride: false,
      clippedPortals,
    };
  }

  /**
   * Compute the bitmask of all cells whose world-metre bounds own or intersect `box`.
   *
   * Concentric containment is respected from innermost to outermost: an object wholly
   * contained inside an enclosed cell (`DEVIR`, `HEICHAL`, `ULAM`, `HULDAH_TUNNELS`,
   * `MATMONIYOS_MOKED`) or inner courtyard (`AZARAH`, `EZRAS_NASHIM`) belongs strictly
   * to that cell rather than leaking into outer enveloping courtyards. Objects
   * straddling boundaries belong to every cell they intersect.
   */
  computeCellMembershipMask(box: THREE.Box3): number {
    if (box.isEmpty()) return 0;

    // 1. Check strict containment from innermost enclosed cells outward.
    const concentricOrder: readonly PortalCellId[] = [
      CELL_DEVIR,
      CELL_HEICHAL,
      CELL_ULAM,
      CELL_HULDAH_TUNNELS,
      CELL_MATMONIYOS_MOKED,
      CELL_AZARAH,
      CELL_EZRAS_NASHIM,
      CELL_HAR_HABAYIS,
    ];
    for (const id of concentricOrder) {
      const c = this.cells[id]!;
      if (!c.bounds.isEmpty() && c.bounds.containsBox(box)) {
        return cellBit(id);
      }
    }

    // 2. Box straddles boundaries or lies outside Har HaBayis.
    let mask = 0;
    for (let i = 1; i < CELL_COUNT; i++) {
      const c = this.cells[i]!;
      if (!c.bounds.isEmpty() && c.bounds.intersectsBox(box)) {
        mask |= cellBit(c.id);
      }
    }
    const har = this.cells[CELL_HAR_HABAYIS]!.bounds;
    if (
      har.isEmpty() ||
      box.min.x < har.min.x ||
      box.max.x > har.max.x ||
      box.min.z < har.min.z ||
      box.max.z > har.max.z ||
      box.max.y > har.max.y ||
      box.min.y < har.min.y
    ) {
      mask |= cellBit(CELL_EXTERIOR_MOUNT);
    }
    return mask || cellBit(CELL_EXTERIOR_MOUNT);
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

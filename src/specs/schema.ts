import type { HalachicUnit, Measure } from '../data/units';

export type MeasureSpan = readonly [min: Measure, max: Measure];
export type MeasurePoint = readonly [x: Measure, y: Measure, z: Measure];
export interface MeasureBounds {
  readonly x: MeasureSpan;
  readonly y: MeasureSpan;
  readonly z: MeasureSpan;
}

export type ColliderMode = 'solid' | 'noFloor' | 'walkable' | 'none';
export type SpecState = Readonly<Record<string, string | number | boolean>>;
export type WallHole = Readonly<{ start: Measure; end: Measure; y0: Measure; y1: Measure }>;

interface PrimitiveBase {
  readonly id: string;
  readonly sourceId: string;
  /** Key in the material library passed to the renderer. */
  readonly material: string;
  /** Omit to produce a visual only. */
  readonly collider?: ColliderMode;
  /** Collision envelope with its own separate preview geometry. */
  readonly collisionOnly?: true;
  /** Exact matches, all of which must hold for this primitive to compile. */
  readonly when?: SpecState;
}

export type PlanRect = Readonly<{ x: MeasureSpan; z: MeasureSpan }>;
export type Slab = PrimitiveBase & {
  readonly kind: 'slab';
  readonly bounds: MeasureBounds;
  readonly collisionBounds?: MeasureBounds;
  /** Rectangular openings through the slab in plan, such as hatches in a floor. Not combined with `cutout`. */
  readonly openings?: readonly PlanRect[];
  /** A round opening in plan: the slab stands only outside this circle, such as benches round a well. */
  readonly cutout?: Readonly<{ center: readonly [x: Measure, z: Measure]; radius: Measure }>;
};
export type Wall = PrimitiveBase & {
  readonly kind: 'wall';
  readonly bounds: MeasureBounds;
  readonly axis: 'x' | 'z';
  /** Absolute coordinates along the wall's axis and up. Openings may touch the floor or ends. */
  readonly holes?: readonly WallHole[];
};

export type Stairs = PrimitiveBase & { readonly kind: 'stairs'; readonly layout: StairLayout };
export type StairLayout =
  | { readonly shape: 'straight'; readonly axis: 'x' | 'z'; readonly from: Measure; readonly to: Measure;
    readonly across: MeasureSpan; readonly base: Measure; readonly tops: readonly Measure[];
    /** Uneven runs from `from` toward `to`, one per tread, summing to the flight's length. Omit for even treads. */
    readonly depths?: readonly Measure[] }
  /** A stepped apron falling evenly outward on all four sides of a level plateau, such as the steps of the Cheil. */
  | { readonly shape: 'apron'; readonly inner: PlanRect; readonly base: Measure; readonly top: Measure;
    readonly bottom: Measure; readonly depth: Measure; readonly treads: number }
  | { readonly shape: 'semicircular'; readonly center: readonly [x: Measure, z: Measure];
    readonly base: Measure; readonly treads: readonly { readonly radius: Measure; readonly top: Measure }[] };

export type Ramp = PrimitiveBase & {
  readonly kind: 'ramp';
  readonly axis: 'x' | 'z';
  readonly from: Measure;
  readonly to: Measure;
  readonly across: MeasureSpan;
  readonly base: Measure;
  readonly fromY: Measure;
  readonly toY: Measure;
  /** Extend the collision footprint past the endpoints at constant height. */
  readonly collisionEndPadding?: Measure;
};

/**
 * A narrow ramp along Z that shears sideways from its foot to its head, as a Kevesh Katan branching off the main Kevesh.
 * Below the foot it tapers back over `junction` amos into the main ramp, whose foot lies at `mainFootZ`.
 */
export type BranchRamp = PrimitiveBase & {
  readonly kind: 'branchRamp';
  readonly foot: MeasurePoint;
  readonly head: MeasurePoint;
  readonly width: Measure;
  readonly base: Measure;
  readonly junctionPad: Measure;
  readonly mainFootZ: Measure;
};

export type Colonnade = PrimitiveBase & {
  readonly kind: 'colonnade';
  readonly centers: readonly (readonly [x: Measure, z: Measure])[];
  readonly y: MeasureSpan;
  readonly radius: Measure;
  /** Collision envelope for columns with wider bases or capitals. */
  readonly collision?: { readonly radius: Measure; readonly y: MeasureSpan };
};

export type Drape = PrimitiveBase & {
  readonly kind: 'drape';
  readonly bounds: MeasureBounds;
  readonly fold?: { readonly open: 1 | -1; readonly face: 1 | -1; readonly claspY: Measure;
    readonly hemEdge: Measure; readonly claspEdge: Measure };
  /** The folded cloth's solid walking envelope. */
  readonly collisionBounds?: MeasureBounds;
};

export type Anchor = PrimitiveBase & { readonly kind: 'anchor'; readonly at: MeasurePoint };
/** Marker for a renderer-owned effect, with its placement and local size in amos. */
export type Vfx = PrimitiveBase & { readonly kind: 'vfx'; readonly bounds: MeasureBounds; readonly effect: string };

export type SpecPrimitive = Slab | Wall | Stairs | Ramp | BranchRamp | Colonnade | Drape | Anchor | Vfx;

export interface ArchitecturalSpec {
  readonly id: string;
  /** Survey reference for scaling. Primitive coordinates are absolute in the canonical axes. */
  readonly datum: MeasurePoint;
  readonly defaultUnit?: HalachicUnit;
  readonly primitives: readonly SpecPrimitive[];
  /** Required walkable air volumes, such as portal and tunnel approaches. */
  readonly clearances?: readonly { readonly id: string; readonly bounds: MeasureBounds; readonly when?: SpecState }[];
}

export interface EraZone {
  readonly sourceId: string;
  readonly bounds: MeasureBounds;
}

export interface EraFixture {
  readonly sourceId: string;
  readonly at: MeasurePoint;
}

export type EarlyEraId = 'mishkan' | 'shiloh' | 'givon';
export type HouseEraId = 'bayis_rishon' | 'bayis_sheni_ezra' | 'bayis_sheni';

export interface EarlyEraArchitecturalSpec extends ArchitecturalSpec {
  readonly id: EarlyEraId;
  readonly courtyard: EraZone & {
    readonly eastOpening: MeasureSpan;
    /** The 60-post Mishkan perimeter plan, retained as a reference at stone-walled Shiloh. */
    readonly posts: Colonnade;
  };
  readonly kodesh: EraZone;
  readonly devir: EraZone;
  readonly paroches: EraFixture & { readonly pillars: Colonnade };
  readonly altar: EraFixture & {
    /** Extents in world axis order: X, Y, Z. */
    readonly size: MeasurePoint;
    readonly construction: 'hollow-earth-filled' | 'stone';
  };
  readonly kiyor: EraFixture;
  readonly vessels: Readonly<Record<'menorah' | 'shulchan' | 'mizbeachHaZahav',
    EraFixture & { readonly size: MeasurePoint }> & { aron?: EraFixture & { readonly size: MeasurePoint } }>;
}

/** A court at one level. `level` is its walking floor. */
export type EraCourt = EraZone & {
  readonly key: 'outer' | 'inner' | 'cheil' | 'ezrasNashim' | 'ezrasYisrael' | 'ezrasKohanim';
  readonly level: Measure;
};

/** Ids of the primitives that make up a feature, so that the validator counts what is built. */
type Built = { readonly primitiveIds: readonly string[] };

/** The partition between the Heichal and the Devir. */
export type EraPartition =
  /** Bayis Rishon: a one-amah wall with folding olivewood doors (Melachim I 6:31–34). */
  | EraZone & { readonly kind: 'amah-traksin-wall'; readonly doors: Built & { readonly leaves: number; readonly wood: 'olive' } }
  /** Bayis Sheni: two curtains an amah apart, the outer open in the south and the inner in the north (Yoma 5:1). */
  | EraZone & { readonly kind: 'double-paroches';
    readonly outer: Built & { readonly x: Measure; readonly open: 1 | -1 };
    readonly inner: Built & { readonly x: Measure; readonly open: 1 | -1 } };

export interface HouseEraArchitecturalSpec extends ArchitecturalSpec {
  readonly id: HouseEraId;
  /** Walking levels from the outside inward, each at or above the one before. */
  readonly courts: readonly EraCourt[];
  readonly house: EraZone & {
    /** The interior floor of the Heichal and Devir (`gilded()` floor). */
    readonly floor: Measure;
    readonly ulam: EraZone;
    readonly heichal: EraZone;
    readonly devir: EraZone;
  };
  readonly partition: EraPartition;
  readonly altar: EraFixture & Built & {
    /** Extents in world axis order: X, Y, Z. */
    readonly size: MeasurePoint;
    readonly topY: Measure;
    readonly construction: 'bronze' | 'stone';
  };
  /** Bayis Rishon has the Yam and ten Mechonos instead. */
  readonly kiyor?: EraFixture & Built;
  /** Bayis Rishon: ten Menoros and ten Shulchanos besides those of Moshe (Menachos 98b–99a). */
  readonly vessels: Readonly<{
    menoros: Built & EraFixture; shulchanos: Built & EraFixture;
    mizbeachHaZahav?: Built & EraFixture; aron?: Built & EraFixture; keruvim?: Built & EraFixture;
  }>;
  /** The Devir of Bayis Sheni held only the Even HaShtiyah, three fingerbreadths high (Yoma 5:2). */
  readonly evenHaShtiyah?: Built & EraFixture & { readonly height: Measure };
  readonly yamShelShlomo?: Built & EraFixture;
  readonly soreg?: Built & EraZone & {
    /** The ways through it: spans along z in the east, and along x in the north and the south. */
    readonly eastAccess: readonly MeasureSpan[];
    readonly northAccess: readonly MeasureSpan[];
    readonly southAccess: readonly MeasureSpan[];
    /** Anchor ids marking the thirteen breaches of the Greeks, all repaired (Middos 2:3). */
    readonly breaches: Built & { readonly repaired: boolean };
  };
  readonly cheil?: Built & { readonly sourceId: string; readonly steps: number; readonly from: Measure; readonly to: Measure };
  readonly fifteenSteps?: Built & { readonly sourceId: string; readonly from: Measure; readonly to: Measure; readonly count: number };
  readonly duchan?: Built & { readonly sourceId: string; readonly from: Measure; readonly to: Measure };
  readonly ulamSteps?: Built & { readonly sourceId: string; readonly from: Measure; readonly to: Measure;
    /** Treads eastward from the Ulam: the landings (Middos 3:6). */
    readonly depths: readonly Measure[] };
  /** Closed gates in the north and south walls of the Azarah. */
  readonly sideGates?: Readonly<{ north: Built; south: Built; sourceId: string }>;
  /** Ezras Nashim: unroofed corner chambers (Middos 2:5). */
  readonly cornerLishkos?: { readonly sourceId: string; readonly size: Measure; readonly rooms: readonly (readonly string[])[] };
  readonly taim?: {
    readonly sourceId: string;
    /** Cells per floor, from the ground up (Middos 4:3). */
    readonly north: readonly number[];
    readonly south: readonly number[];
    readonly west: readonly number[];
    /** Ground-floor partitions that bound the cells on each side. */
    readonly partitions: Readonly<{ north: readonly string[]; south: readonly string[]; west: readonly string[] }>;
    readonly mesibah: Built & { readonly from: Measure; readonly to: Measure };
    readonly aliyah: Built & { readonly y: Measure };
  };
  /** The two pishpeshin of the Ulam (Middos 4:2): the northern one is used, the southern one stays shut. */
  readonly wickets?: Readonly<{ north: Built & { readonly open: true }; south: Built & { readonly open: false } }>;
  /** Other named places, each a set of built primitives. */
  readonly places?: Readonly<Record<string, Built & { readonly sourceId: string }>>;
}

/** A gate of Yechezkel's courts with its flight of steps up from the court outside it (Yechezkel 40:22, 26, 31, 34, 37). */
export type ThirdEraGate = Built & {
  readonly sourceId: string;
  readonly side: 'east' | 'north' | 'south';
  /** The floor at the foot of the steps and at the gate's threshold. */
  readonly from: Measure;
  readonly to: Measure;
  /** The steps, a `stairs` primitive, one top per step. */
  readonly steps: Built;
};

/**
 * Bayis Shlishi as Yechezkel 40–48 describes it, read through Middos and the Rambam. Coordinates follow `dimensions.ts`.
 * The House floor is its own level (`LEVELS.sanctuary`), six amos above the Azarah.
 */
export interface ThirdEraArchitecturalSpec extends ArchitecturalSpec {
  readonly id: 'bayis_shlishi';
  /** The outer court (500 × 500) and the inner court (100 × 100). */
  readonly courts: readonly EraCourt[];
  readonly outerGates: readonly ThirdEraGate[];
  readonly innerGates: readonly ThirdEraGate[];
  /** The thirty chambers on the pavement of the outer court (Yechezkel 40:17). */
  readonly outerChambers: Built & { readonly sourceId: string };
  /** The four small courts in the corners of the outer court, 40 × 30 amos each (Yechezkel 46:21–22). */
  readonly cornerCourts: { readonly sourceId: string; readonly length: Measure; readonly width: Measure; readonly rooms: readonly Built[] };
  readonly house: EraZone & {
    /** The floor of the Ulam, Heichal and Devir. */
    readonly floor: Measure;
    readonly ulam: EraZone;
    readonly heichal: EraZone;
    readonly devir: EraZone;
  };
  readonly ulamSteps: Built & { readonly sourceId: string; readonly from: Measure; readonly to: Measure;
    /** Treads from the foot up, in the proportions of Middos 3:6. */
    readonly depths: readonly Measure[] };
  /** The rooms for the knives in the wings of the Ulam, and the passages to them (Middos 4:7). */
  readonly beisHaChalifos: { readonly sourceId: string;
    readonly sides: readonly (Built & { readonly passage: MeasureBounds; readonly room: MeasureBounds })[] };
  /** The partition of two amos (Yechezkel 41:3) with its Paroches, and the doors of the Devir. */
  readonly partition: EraZone & {
    readonly paroches: Built;
    /** Two doors, each of two leaves that fold (Yechezkel 41:23–24). Visual only: folded back, they leave the doorway open. */
    readonly doors: Built & { readonly sourceId: string; readonly count: number; readonly leavesPerDoor: number };
  };
  readonly altar: EraFixture & Built & {
    /** Extents in world axis order: X, Y, Z. */
    readonly size: MeasurePoint;
    readonly topY: Measure;
    readonly construction: 'stone';
    readonly kevesh: Built & { readonly sourceId: string };
  };
  /** North of the altar: the rings, and the marble tables between the Nanasin (Middos 3:5). */
  readonly beisHaMitbachayim: { readonly sourceId: string; readonly rings: Built; readonly tables: Built; readonly nanasin: Built };
  readonly kiyor: EraFixture & Built & { readonly muchni: Built; readonly magrefah: Built & EraFixture };
  readonly vessels: Readonly<{ menoros: Built & EraFixture; shulchanos: Built & EraFixture; mizbeachHaZahav: Built & EraFixture;
    aron: Built & EraFixture }>;
  /** The side chambers on three floors (Yechezkel 41:5–11): the cells of each floor, from the ground up. */
  readonly taim: { readonly sourceId: string; readonly stories: readonly Built[] };
  /** The yard behind the House and the building beyond it (Yechezkel 41:12–15). */
  readonly gizrah: Built & EraZone;
  readonly binyanAchorai: Built & EraZone;
  /** Other named places, each a set of built primitives. */
  readonly places?: Readonly<Record<string, Built & { readonly sourceId: string }>>;
}

export type EraArchitecturalSpec = EarlyEraArchitecturalSpec | HouseEraArchitecturalSpec | ThirdEraArchitecturalSpec;

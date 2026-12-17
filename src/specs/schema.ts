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
  /** Exact matches, all of which must hold for this primitive to compile. */
  readonly when?: SpecState;
}

export type Slab = PrimitiveBase & { readonly kind: 'slab'; readonly bounds: MeasureBounds };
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
    readonly across: MeasureSpan; readonly base: Measure; readonly tops: readonly Measure[] }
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

export type SpecPrimitive = Slab | Wall | Stairs | Ramp | Colonnade | Drape | Anchor | Vfx;

export interface ArchitecturalSpec {
  readonly id: string;
  /** Survey reference for scaling. Primitive coordinates are absolute in the canonical axes. */
  readonly datum: MeasurePoint;
  readonly defaultUnit?: HalachicUnit;
  readonly primitives: readonly SpecPrimitive[];
  /** Required walkable air volumes, such as portal and tunnel approaches. */
  readonly clearances?: readonly { readonly id: string; readonly bounds: MeasureBounds; readonly when?: SpecState }[];
}

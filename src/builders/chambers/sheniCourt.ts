/**
 * The chambers round the Azarah of the Second Temple: the six of Middos 5:3–4 and Beis HaMoked with the passage under it, as Herod
 * built them, and the plain rooms of Ezra's time.
 *
 * The drawing helpers come from `templeEras.ts`, which imports this file. So use them only within functions, never while the module loads.
 */
import * as THREE from 'three';
import { AZARAH_GATES } from '../../cinematic/flythrough';
import {
  CHAMBER, CHAMBER_FLOOR, HAETZ, HAETZ_REAR, MEDICHIN, MELACH, PARVAH, PARVAH_WAY, RIM_JUT, gazisWay, haetzInRow, parvahArch, parvahFlightEnd, parvahFlightTop, parvahLane,
} from '../../cinematic/chamberGround/sheniCourt';
import type { CourtPlan, Fitting, ParvahFlight, Vessel } from '../../cinematic/chamberGround/sheniCourt';
import { MOKED_BEDDING, MOKED_LAMBS } from '../../data/chamberCatalog';
import { EZRA_MOKED_ROOMS, MOKED_TURN } from '../../data/eraLayout';
import { HERODIAN_AMOS } from '../../data/herodianMount';
import { tagSource } from '../../engine/sourceTags';
import { createPropheticWaterMaterial, seededRandom } from '../../materials/shaders';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  EMBERS, Face, GLOW, NORTH, SOUTH, TAU, WEST, Workshop, archRing, archedOutline, block, boss, carvedArch, carvedFrieze, chamber,
  copyProgram, dome, fine, glowDisc, link, mid, mx, pierced, polygon, range, ropeGeometry, signs,
} from '../templeEras';
import type { Bay, Hole, UV, V3 } from '../templeEras';

const { smoothstep } = THREE.MathUtils;

/** Where Lishkas HaGazis stands in each reading, and the middle of its two doors. */
interface GazisPlan {
  /** 1 in the south, -1 in the north. */
  side: 1 | -1;
  /** The door to the Azarah, and the door to the Chel. */
  inner: number;
  outer: number;
  /** The Rambam divides the room across, so that its western half is not holy. */
  split: 'wall' | 'across';
}

export const GAZIS = { x0: 3, x1: 23, deep: 9, high: 12 } as const;

/**
 * Lishkas HaGazis, half within the Azarah and half outside, with a door to each (Yoma 25a, Middos 5:4). The Sanhedrin sat
 * "like half of a round threshing floor", so that each saw the others (Sanhedrin 4:3). Every bench is open before the outer
 * door, so that one can walk from one door to the other.
 */
function gazis(w: Workshop, line: number, floor: number, { side, inner, outer, split }: GazisPlan, podiumBase = floor): void {
  const { kit: k, m } = w;
  const { x0, x1, deep, high } = GAZIS;
  const t = 0.8;
  const across = split === 'across';
  /** A box by its distance from the line of the wall of the Azarah: out of the Azarah is positive. */
  const box = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void =>
    k.slab(mat, a, b, lo, hi, Math.min(side * (line + d0), side * (line + d1)), Math.max(side * (line + d0), side * (line + d1)));
  const doorway = (c: number): Hole => ({ a: c - 2, b: c + 2, y0: floor, y1: floor + 9 });
  const wallAcross = (d0: number, d1: number, c: number, tall: number): void => {
    const [z0, z1] = [side * (line + d0), side * (line + d1)];
    k.wall(m.limestone, 'x', x0, x1, Math.min(z0, z1), Math.max(z0, z1), floor, floor + tall, [doorway(c)]);
  };
  // The foundation outside the wall, and the paving.
  box(m.limestone, x0, x1, 0, floor, 0, deep);
  box(m.pave, x0 + t, x1 - t, floor, floor + 0.05, -deep + t, deep - t);
  for (const [c, d] of [[inner, -deep], [outer, deep - t]] as const) box(m.shish, c - 2, c + 2, floor, floor + 0.05, d, d + t);
  // The wall towards the court is low, so that one sees the Sanhedrin.
  wallAcross(-deep, -deep + t, inner, 3);
  wallAcross(deep - t, deep, outer, high);
  for (const [a, b] of [[x0, x0 + t], [x1 - t, x1]] as const) {
    box(m.limestone, a, b, floor, floor + high, -deep + t, deep - t);
    box(m.shish, a - 0.08, b + 0.08, floor + high, floor + high + 0.35, -deep - 0.08, deep + 0.08);
  }
  box(m.shish, x0 + t, x1 - t, floor + high, floor + high + 0.35, deep - t - 0.08, deep + 0.08);
  // Stop inner coping at the marble jamb outer edges (inner ± 2.7) so jambs sit flush without overlap.
  for (const [a, b] of [[x0 + t, inner - 2.7], [inner + 2.7, x1 - t]] as const) box(m.shish, a, b, floor + 3, floor + 3.35, -deep - 0.08, -deep + t + 0.08);
  // Inner cutaway doorway: clamp jambs flush with the 3.35 coping, omit floating lintel, and inset inner face by 0.03 to avoid z-fighting.
  // When the inner doorway stands above the Ezras Yisrael podium (podiumBase < floor), extend the proud outer front marble casing
  // down to podiumBase so engaged pilasters seat solidly onto the lower floor beside the five marble steps.
  for (const e of signs) {
    const jx0 = inner + e * 2.34 - 0.36;
    const jx1 = inner + e * 2.34 + 0.36;
    if (podiumBase < floor && jx1 > 11.5) {
      box(m.shish, jx0, jx1, floor, floor + 3.35, -deep, -deep + t - 0.03);
      box(m.shish, jx0, jx1, podiumBase, floor + 3.35, -deep - 0.22, -deep);
    } else {
      box(m.shish, jx0, jx1, floor, floor + 3.35, -deep - 0.22, -deep + t - 0.03);
    }
  }
  // Outer full-height doorway: inset inner back face by 0.03 (and reveal/soffit proud by 0.02) to eliminate coplanar z-fighting.
  for (const e of signs) box(m.shish, outer + e * 2.34 - 0.36, outer + e * 2.34 + 0.36, floor, floor + 9, deep - t + 0.03, deep + 0.22);
  box(m.shish, outer - 3, outer + 3, floor + 8.98, floor + 9.7, deep - t + 0.03, deep + 0.22);
  // Subtle marble corner return caps closing the bare cutaway parapet ends beside the Sanhedrin elders.
  for (const [cx0, cx1] of [[x0, x0 + t + 0.08], [x1 - t - 0.08, x1]] as const) {
    box(m.shish, cx0, cx1, floor + 3, floor + 3.35, -deep - 0.08, -deep + t + 0.08);
  }
  // Recessed cedar double door inside the far outer doorway of Lishkas HaGazis with dark center seam.
  box(m.cedar, outer - 1.98, outer + 1.98, floor + 0.04, floor + 8.96, deep - t * 0.5 - 0.08, deep - t * 0.5 + 0.08);
  box(m.dark, outer - 0.05, outer + 0.05, floor + 0.04, floor + 8.96, deep - t * 0.5 - 0.1, deep - t * 0.5 + 0.1);

  // The benches: `u` runs along the open side, `d` away from it.
  const centre: V3 = [13, floor, side * line];
  const f = new Face(k, centre, across ? WEST : side > 0 ? SOUTH : NORTH);
  /** Parts of the half ring that leave the way to the outer door open, 4 amos wide. */
  const parts = (r0: number, r1: number): THREE.Shape[] => {
    const part = (a0: number, a1: number, b0: number, b1: number): THREE.Shape => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r1, a0, a1, false);
      shape.absarc(0, 0, r0, b1, b0, true);
      return shape.closePath();
    };
    if (!across) {
      // The 0.02 keeps the ends of the benches out of the plane of the door posts.
      const [a, b] = [Math.acos(2.02 / r1), Math.acos(2.02 / r0)];
      return [part(0, a, 0, b), part(Math.PI - a, Math.PI, Math.PI - b, Math.PI)];
    }
    const [near, far] = [13 - outer - 2, 13 - outer + 2];
    const [a, b] = [Math.asin(near / r1), Math.asin(near / r0)];
    const ends = [part(0, a, 0, b), part(Math.PI - a, Math.PI, Math.PI - b, Math.PI)];
    if (r0 <= far) return ends;
    const [c, d] = [Math.asin(far / r1), Math.asin(far / r0)];
    return [...ends, part(c, Math.PI - c, d, Math.PI - d)];
  };
  const ring = (mat: THREE.Material, y: number, r0: number, r1: number, h: number): void => {
    for (const shape of parts(r0, r1)) f.add(mat, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, y + h, 0));
  };
  // Three tiers for the seventy-one, with a footrest before each bench.
  for (const [i, r] of [5.1, 6.3, 7.5].entries()) {
    ring(m.limestone, 0, r, r + 1.2, 0.35 + 0.75 * i + 0.55);
    ring(m.shish, 0.9 + 0.75 * i, r + 0.42, r + 1.2, 0.2);
  }
  // The seat of the Nasi in the middle of the first row, with a high back.
  f.box(m.shish, -0.8, 0.8, 0.05, 1.25, 4.75, 6);
  f.box(m.shish, -0.8, 0.8, 1.25, 3.3, 5.7, 6);
  for (const s of signs) f.box(m.shish, s * 0.7 - 0.12, s * 0.7 + 0.12, 1.25, 1.9, 4.85, 5.8);
  // The two scribes stand before them, right and left, each with his desk.
  for (const s of signs) {
    f.box(m.cedar, s * 2.6 - 0.7, s * 2.6 + 0.7, 1.75, 1.87, -1.4, -0.5);
    for (const a of signs) for (const b of signs) f.box(m.cedar, s * 2.6 + a * 0.6 - 0.06, s * 2.6 + a * 0.6 + 0.06, 0, 1.75, -0.95 + b * 0.36 - 0.06, -0.95 + b * 0.36 + 0.06);
  }
  // Half of the room is holy and half is not. The line marks the border: the wall of the Azarah, or the middle of the room.
  if (across) k.slab(m.redLine, 12.92, 13.08, floor + 0.05, floor + 0.07, side * line - deep + t, side * line + deep - t, false);
  else box(m.redLine, x0 + t, x1 - t, floor + 0.05, floor + 0.07, -0.08, 0.08);
}

/**
 * The way to the outer door of Lishkas HaGazis: a landing level with the floor, and a flight on each side along the wall, half
 * an amah up and half an amah on for each step, as for all steps of the Mikdash (Middos 2:3). Each ends on a terrace at
 * the top of the Chel. All of it stands within the Soreg. The sources do not describe this way.
 */
function gazisStairs(w: Workshop, line: number, floor: number, foot: number, { side, outer }: GazisPlan): void {
  const { kit: k, m } = w;
  const { x0, x1, deep } = GAZIS;
  const wide = 3.2, cheek = 0.45, steps = Math.round((floor - foot) * 2), end = 2 + steps / 2;
  // `u` runs along X, whatever the side.
  const f = new Face(k, [outer, 0, side * (line + deep)], side > 0 ? SOUTH : NORTH);
  const at = (x: number): number => side * (x - outer);
  /** The line of the treads from the landing to the terrace, raised by `up`. */
  const treads = (e: number, up: number): UV[] => range(steps).flatMap((i): UV[] => {
    const u = 2 + i / 2, y = floor - i / 2 + up;
    return [[e * u, y], [e * u, y - 0.5]];
  }).concat([[e * end, foot + up]]);
  const block = (up: number): THREE.Shape => polygon([[-end, 0], [end, 0], ...treads(1, up).reverse(), ...treads(-1, up)]);
  f.cut(m.limestone, block(-0.1), 0, wide - cheek);
  f.cut(m.limestone, block(1.5), wide - cheek, wide);
  f.box(m.pave, -2, 2, floor - 0.1, floor, 0, wide - cheek);
  f.box(m.shish, -2.2, 2.2, floor + 1.5, floor + 1.75, wide - cheek - 0.1, wide);
  for (const e of signs) {
    for (let i = 1; i <= steps; i++) {
      // The lowest tread has no nosing, since the terrace goes on from it at the same height.
      const [a, b] = [e * (1.5 + i / 2), e * ((i < steps ? 2.06 : 2) + i / 2)];
      f.box(m.shish, Math.min(a, b), Math.max(a, b), floor - i / 2 - 0.1, floor - i / 2, 0, wide - cheek);
    }
    // How far the chamber reaches on this side of its outer door.
    const free = Math.abs(at(e * side > 0 ? x1 : x0));
    // The terrace, from the wall of the Azarah to the foot of the flight, and a pier at the end of the cheek. Where the chamber
    // reaches past the flight, the terrace goes 2 amos beyond its corner, so that there is a way on to the Chel.
    const far = Math.max(end, free) + 2;
    const top = 3.5 - deep; // where the highest step of the Chel ends, at the same height
    const [a, b] = [Math.min(e * end, e * far), Math.max(e * end, e * far)];
    f.box(m.limestone, a, b, 0, foot - 0.1, top, wide);
    f.box(m.pave, a, b, foot - 0.1, foot, top, wide);
    const pier = e * (end - 0.1);
    f.box(m.shish, pier - 0.4, pier + 0.4, foot, foot + 2.3, wide - 0.62, wide + 0.03);
    // Beyond the chamber the flight stands free, so a second cheek guards its inner side. It stands on the lowest step of the Chel, whose edge is in the plane of its face.
    const first = Math.max(0, Math.ceil((free - 2) * 2));
    for (let i = first; i < steps; i++) {
      const [p, q] = [e * (2 + i / 2), e * (2.5 + i / 2)];
      f.box(m.limestone, Math.min(p, q), Math.max(p, q), 0.5, floor - i / 2 + 1, -cheek, 0);
    }
  }
}

/**
 * A flight down to the west from the western terrace of Lishkas HaGazis, where the stairs of a gate or another chamber take the rest of the way down
 * (`gazisWay`). By the Rambam the stairs of the gate at x = -20 end on this terrace, so it fills the corner before them. `line` is the outer face of
 * the wall of the Azarah.
 */
function gazisWayDown(w: Workshop, plan: CourtPlan, line: number, foot: number, stone: THREE.Material, cap: THREE.Material): void {
  const { kit: k, m } = w;
  const { side, terraces: [[west, east]], flight } = gazisWay(plan);
  if (!flight) return;
  const { rail } = AZARAH_GATES;
  const { head, steps, near, parapet, far } = flight;
  const f = new Face(k, [0, 0, side * line], side > 0 ? SOUTH : NORTH);
  const box = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void =>
    f.box(mat, Math.min(side * a, side * b), Math.max(side * a, side * b), lo, hi, d0, d1);
  // The 0.03 keeps the treads apart from the steps of the Chel, which lie at the same heights.
  for (let i = 0; i < steps; i++) box(stone, head - (i + 1) / 2, head - i / 2, -0.1, foot - (i + 1) / 2 + 0.03, near, far - 0.02);
  const [end, fall] = [head - steps / 2, steps / 2];
  // It begins 0.02 within the terrace and ends 0.1 before the last step, within the post, so that neither end shares a plane with those of the steps.
  // The 0.01 does the same for its side and that of the terrace.
  const rise = (up: number, down: number): THREE.Shape =>
    polygon([[side * (head + 0.02), foot + down], [side * (head + 0.02), foot + up], [side * (end + 0.1), foot + up - fall + 0.1], [side * (end + 0.1), Math.max(-0.1, foot + down - fall + 0.1)]]);
  f.cut(stone, rise(rail, -1.1), parapet, far + 0.01);
  f.cut(cap, rise(rail + 0.25, rail), parapet - 0.1, far + 0.03);
  for (const [x, lo, hi] of [[end + 0.3, -0.1, 2.5], [head - 0.1, foot - 0.3, foot + rail + 0.7]] as const) {
    box(stone, x - 0.28, x + 0.28, lo, hi, mid(parapet, far) - 0.24, mid(parapet, far) + 0.24);
    box(cap, x - 0.34, x + 0.34, hi, hi + 0.22, mid(parapet, far) - 0.26, mid(parapet, far) + 0.26);
  }
  if (plan !== 'rambam') return;
  const { x0, deep } = GAZIS;
  // From the top of the Chel to the cheek of the stairs before the door.
  const [d0, d1] = [0.5, deep - 3 - 0.45];
  box(stone, east, x0, 0, foot - 0.1, d0, d1);
  box(m.pave, east, x0, foot - 0.1, foot, d0, d1);
  // The edge of the terrace beside the head of the flight.
  box(stone, west, west + 0.45, foot, foot + rail, far, deep - 3 + 3.2);
  box(cap, west - 0.05, west + 0.55, foot + rail, foot + rail + 0.25, far + 0.04, deep - 3 + 3.25);
}

/** Five steps from Ezras Yisrael up to a door of the eastern chambers, whose floor is level with Ezras Kohanim. `z` is the face of the door. */
function doorSteps(w: Workshop, x: number, z: number, s: 1 | -1, low: number, high: number): void {
  // The 0.02 keeps the treads apart from those of the Duchan, which some of them cross at the same heights.
  for (let i = 0; i < 5; i++) {
    const [a, b] = [z - s * (4 - 0.8 * i), z - s * (3.2 - 0.8 * i)];
    w.kit.slab(w.m.shish, x - 2, x + 2, low, low + (i + 1) * (high - low) / 5 + 0.02, Math.min(a, b), Math.max(a, b));
  }
}

// ---------------------------------------------------------------------------
// The insides of the four roofed chambers (Middos 5:3-4)
// ---------------------------------------------------------------------------

type Kit = Workshop['kit'];
type Pair = readonly [number, number];

/**
 * A chamber on the wall of the Azarah, for work on what is in it. Places are told as in `Fitting`: `x` along the wall, `h` over the floor of
 * Ezras Kohanim, and `d` from the wall into the court. So one plan serves the south and the north.
 */
class Room {
  readonly kit: Kit;
  /** Where the flames of its lamps are. */
  private readonly flames: readonly V3[];

  /** With `stock`, the stones, the wood and the salt carry the light of the lamps. Without it, they stand in the open. */
  constructor(kit: Kit, readonly s: 1 | -1, private readonly half: number, private readonly y: number, readonly x: Pair, private readonly lamps: readonly Lamp[], private readonly stock: InsideStock | null) {
    this.kit = kit;
    this.flames = lamps.map(([wall, at, h]) => {
      const out = CHAMBER.wall + 0.6;
      return wall === 'back' || wall === 'front' ? this.at(at, h + 0.3, wall === 'back' ? out : CHAMBER.deep - out) : this.at(wall === 'west' ? x[0] + out : x[1] - out, h + 0.3, at);
    });
    if (!stock) return;
    this.kit = Object.create(kit) as Kit;
    this.kit.add = (mat, geo, uv) => {
      const inside = stock.indoor.get(mat);
      kit.add(inside ?? mat, inside ? this.light(geo) : geo, uv);
    };
  }

  /** The same chamber, drawn into another kit. */
  into(kit: Kit): Room { return new Room(kit, this.s, this.half, this.y, this.x, this.lamps, this.stock); }
  /** The same places for what stands before the chamber. */
  outside(kit: Kit): Room { return new Room(kit, this.s, this.half, this.y, this.x, this.lamps, null); }

  /**
   * The light within the chamber, laid into the colours of the corners. The open sky does not reach a floor under a roof, so what looks up is
   * warmer than in the court, the more so the farther it is from the door. The ceiling is dimmer. Each lamp adds its own warmth round it.
   */
  private light(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    const [at, n, old] = [geo.getAttribute('position'), geo.getAttribute('normal'), geo.getAttribute('color')];
    const colours = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const [x, y, z, up] = [at.getX(i), at.getY(i), at.getZ(i), n.getY(i)];
      const within = 1 - smoothstep(this.half - Math.abs(z), CHAMBER.deep - 5, CHAMBER.deep);
      let warm = 0;
      for (const [a, b, c] of this.flames) warm += Math.exp(-((x - a) ** 2 + ((y - b) * 0.8) ** 2 + (z - c) ** 2) / 9);
      for (const [k, sky, side, low, lamp] of [[0, 0.42, 1.02, 0.66, 0.3], [1, 0.08, 0.96, 0.6, 0.14], [2, -0.32, 0.9, 0.54, 0.01]] as const) {
        const open = 1 + sky * (0.35 + 0.65 * within);
        const shade = up > 0 ? side + (open - side) * up : side + (low - side) * -up;
        colours[i * 3 + k] = (shade + lamp * Math.min(1.4, warm)) * (old ? old.getComponent(i, k) : 1);
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return geo;
  }

  z(d: number): number { return this.s * (this.half - d); }
  at(x: number, h: number, d: number): V3 { return [x, this.y + h, this.z(d)]; }

  box(mat: THREE.Material, [x0, x1]: Pair, [d0, d1]: Pair, [h0, h1]: Pair): void {
    const [a, b] = [this.z(d0), this.z(d1)];
    this.kit.slab(mat, x0, x1, this.y + h0, this.y + h1, Math.min(a, b), Math.max(a, b));
  }

  /** A shape in x and height, from one distance to another. */
  along(mat: THREE.Material, outline: readonly UV[], [d0, d1]: Pair): void {
    const depth = d1 - d0;
    this.kit.add(mat, new THREE.ExtrudeGeometry(polygon(outline), { depth, bevelEnabled: false }).translate(0, this.y, Math.min(this.z(d0), this.z(d1))));
  }

  /** A shape in distance and height, from one place along the wall to another. */
  across(mat: THREE.Material, outline: readonly UV[], [x0, x1]: Pair): void {
    this.kit.prismZY(mat, x0, x1, outline.map(([d, h]) => [this.z(d), this.y + h]));
  }

  lathe(mat: THREE.Material, x: number, h: number, d: number, outline: readonly UV[], seg = 18): void { this.kit.lathe(mat, ...this.at(x, h, d), outline, seg); }
  rod(mat: THREE.Material, a: V3, b: V3, r: number, seg = 6): void { this.kit.rod(mat, this.at(...a), this.at(...b), r, seg); }

  /** A thing made round its own foot. Its +Z looks into the court, turned by `turn`. */
  put(mat: THREE.Material, geo: THREE.BufferGeometry, x: number, h: number, d: number, turn = 0, uv = false): void {
    this.kit.add(mat, geo.applyMatrix4(mx(this.at(x, h, d), [0, (this.s > 0 ? NORTH : SOUTH) + turn, 0])), uv);
  }

  /** The `turn` for `put` with which the +X of a thing points along the wall to the east at 0, and into the court at a quarter turn. */
  heading(angle: number): number { return this.s > 0 ? angle + Math.PI : -angle; }

  /** The inner face of one of the four walls, at a place along it. */
  face(wall: Wall, at: number, h: number): Face {
    const [x0, x1] = [this.x[0] + CHAMBER.wall, this.x[1] - CHAMBER.wall];
    const inward = this.s > 0 ? NORTH : SOUTH;
    if (wall === 'back') return new Face(this.kit, this.at(at, h, CHAMBER.wall), inward);
    if (wall === 'front') return new Face(this.kit, this.at(at, h, CHAMBER.deep - CHAMBER.wall), inward + Math.PI);
    return new Face(this.kit, this.at(wall === 'west' ? x0 : x1, h, at), wall === 'west' ? Math.PI / 2 : WEST);
  }
}
type Wall = 'back' | 'front' | 'west' | 'east';
/** A lamp: its wall, the place along it, and the height of its shelf. */
type Lamp = readonly [Wall, number, number];

/** The materials of the insides. Both orders of the chambers share them. */
interface InsideStock {
  /** The masonry of the stair, in courses that fit a room. */
  ashlar: THREE.Material;
  salt: THREE.Material; chalk: THREE.Material; parchment: THREE.Material; hides: readonly THREE.Material[]; wood: THREE.Material; bark: THREE.Material; flame: THREE.Material;
  /** For each material the one that takes the light of the lamps. */
  indoor: ReadonlyMap<THREE.Material, THREE.Material>;
}
const insideStocks = new WeakMap<Workshop, InsideStock>();
function insideStock(w: Workshop): InsideStock {
  let stock = insideStocks.get(w);
  if (!stock) {
    const { m } = w;
    const lit = (from: THREE.Material, name: string): THREE.MeshStandardMaterial => {
      const stone = from as THREE.MeshStandardMaterial;
      const mat = w.ownMaterial(copyProgram(stone.clone(), stone));
      mat.name = name;
      mat.vertexColors = true;
      // A clone does not keep the defines.
      mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
      return mat;
    };
    const tone = (name: string, r: number, g: number, b: number, roughness = 0.95): THREE.MeshStandardMaterial => {
      const mat = lit(m.lime, name);
      mat.color.setRGB(r, g, b);
      mat.roughness = roughness;
      return mat;
    };
    const wood = lit(m.clay, 'azarah-cut-wood');
    wood.color.set('#ffffff');
    const flame = lit(EMBERS, 'azarah-lamp-flame');
    flame.vertexColors = false;
    flame.emissive.set('#ffb04a');
    flame.emissiveIntensity = 2.2;
    const ashlar = lit(m.limestone, 'azarah-indoor-ashlar');
    ashlar.userData.tileMeters = [5.8, 4.6];
    // The salt of Sedom is white where the plaster is of a warm cream.
    const salt = tone('azarah-melach-sedomis', 1.4, 1.6, 2, 0.86);
    // Soft limestone, dressed smooth: the jars, the bins, the supports and the corbels.
    const chalk = lit(m.shish, 'azarah-dressed-limestone');
    chalk.color.setRGB(0.98, 0.93, 0.84);
    const parchment = tone('azarah-parchment', 1, 0.88, 0.68);
    // The bark of the trees outside is made of a photograph of grey rock, which in a room looks like pipes of stone.
    const bark = tone('azarah-bark', 0.4, 0.26, 0.16, 1);
    const hides = [tone('azarah-hide-pale', 0.98, 0.84, 0.66), tone('azarah-hide-tawny', 0.88, 0.7, 0.52)];
    const indoor = new Map<THREE.Material, THREE.Material>([ashlar, salt, chalk, parchment, ...hides, wood, bark].map((mat) => [mat, mat]));
    for (const [from, name] of [[m.shish, 'shish'], [m.limestone, 'limestone'], [m.pave, 'pave'], [m.kachal, 'kachal'], [m.marmora, 'marmora'], [m.cedar, 'cedar']] as const) {
      indoor.set(from, lit(from, `azarah-indoor-${name}`));
    }
    insideStocks.set(w, stock = { ashlar, salt, chalk, parchment, hides, wood, bark, flame, indoor });
  }
  return stock;
}

/** Something flat on the floor that shows its top and its four edges. */
const tile = (wide: number, high: number, deep: number): THREE.BufferGeometry => boss(wide, high, deep, [0, 1, 2, 4, 5]).translate(0, 0, -deep / 2);

/**
 * A floor of dressed tiles on a bed of stone. `cells` says for each place of the grid of what stone its tile is, and whether a diamond is let
 * into it. A runnel at `keep` stays free.
 */
function inlaidFloor(
  r: Room, m: Workshop['m'], bed: THREE.Material, size: Pair,
  cells: (column: number, row: number) => { stone: THREE.Material; diamond?: THREE.Material },
  { shift = 0, keep, hidden = [] }: { shift?: number; keep?: Pair; hidden?: readonly { x: Pair; d: Pair }[] } = {},
): void {
  const [x0, x1] = [r.x[0] + CHAMBER.wall, r.x[1] - CHAMBER.wall];
  const [d0, d1] = [CHAMBER.wall, CHAMBER.deep - CHAMBER.wall];
  const low = 0.085, joint = 0.05, top = CHAMBER_FLOOR;
  // The bed stands open where water runs in it.
  const beds: Pair[] = keep ? [[x0, keep[0]], [keep[1], x1]] : [[x0, x1]];
  for (const x of beds) r.box(bed, x, [d0, d1], [0.02, low]);
  const [columns, rows] = [Math.floor((x1 - x0 - 0.3) / size[0]), Math.floor((d1 - d0 - 0.3) / size[1])];
  const [side, end] = [(x1 - x0 - columns * size[0]) / 2, (d1 - d0 - rows * size[1]) / 2];
  const lay = (stone: THREE.Material, x: Pair, d: Pair): void => {
    // Nothing is laid where a solid thing covers it.
    if (hidden.some((h) => x[0] >= h.x[0] && x[1] <= h.x[1] && d[0] >= h.d[0] && d[1] <= h.d[1])) return;
    // Beside the runnel the tiles stop a little before the edge of the bed.
    for (const [a, b] of keep && x[0] < keep[1] && x[1] > keep[0] ? [[x[0], keep[0] - 0.012], [keep[1] + 0.012, x[1]]] as const : [x]) {
      if (b - a > 0.06) r.put(stone, tile(b - a, top - low + 0.01, d[1] - d[0]), mid(a, b), low - 0.01, mid(...d), 0, true);
    }
  };
  // A border along the four walls.
  const rim = joint;
  lay(m.limestone, [x0, x1], [d0, d0 + end - rim]);
  lay(m.limestone, [x0, x1], [d1 - end + rim, d1]);
  lay(m.limestone, [x0, x0 + side - rim], [d0 + end, d1 - end]);
  lay(m.limestone, [x1 - side + rim, x1], [d0 + end, d1 - end]);
  for (let row = 0; row < rows; row++) {
    const d: Pair = [d0 + end + row * size[1], d0 + end + (row + 1) * size[1] - joint];
    const slide = row % 2 ? shift * size[0] : 0;
    for (let column = slide ? -1 : 0; column < columns; column++) {
      const x: Pair = [Math.max(x0 + side, x0 + side + column * size[0] + slide), Math.min(x1 - side, x0 + side + (column + 1) * size[0] + slide - joint)];
      if (x[1] - x[0] < 0.1) continue;
      const { stone, diamond } = cells(column, row);
      lay(stone, x, d);
      const wide = Math.min(...size) * 0.52;
      const [c, e] = [mid(...x), mid(...d)];
      if (!diamond || (keep && c + wide > keep[0] && c - wide < keep[1]) || hidden.some((h) => c > h.x[0] - 0.1 && c < h.x[1] + 0.1 && e > h.d[0] - 0.1 && e < h.d[1] + 0.1)) continue;
      r.put(diamond, tile(wide, 0.04, wide).rotateY(Math.PI / 4), c, top - 0.02, e, 0, true);
    }
  }
  // The sill between the jambs of the door.
  const c = mid(...r.x);
  for (const [a, b] of keep ? [[c - 2, keep[0]], [keep[1], c + 2]] as const : [[c - 2, c + 2]] as const) r.box(m.shish, [a, b], [d1, CHAMBER.deep], [0.02, top - 0.015]);
}

/**
 * Beams of cedar from wall to wall under boards of cedar. They lie wholly within the stone walls and under the stone roof, so that no wood juts
 * out in the Azarah (Tamid 28b, Beis HaBechirah 1:9).
 */
function cedarCeiling(r: Room, m: Workshop['m']): void {
  const [x0, x1] = [r.x[0] + CHAMBER.wall, r.x[1] - CHAMBER.wall];
  const [d0, d1] = [CHAMBER.wall, CHAMBER.deep - CHAMBER.wall];
  const boards = 11, wide = (d1 - d0) / boards;
  // The boards, with a narrow open joint between them. Their upper side lies in the slab of the roof.
  for (let i = 0; i < boards; i++) r.box(m.cedar, [x0 - 0.05, x1 + 0.05], [d0 + i * wide + 0.02, d0 + (i + 1) * wide - 0.02], [11.88 + (i % 2) * 0.012, 12.04]);
  const beams = Math.round((x1 - x0) / 1.25);
  for (let i = 0; i < beams; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / beams;
    r.box(m.cedar, [x - 0.2, x + 0.2], [d0 - 0.1, d1 + 0.1], [BEAM_FOOT, 11.9]);
  }
  // A shelf of dressed stone that takes the ends of the beams. It is thin, so that 2.5 m stay free over the high landing of the Mesibah.
  for (const d of [[d0 - 0.02, d0 + 0.2], [d1 - 0.2, d1 + 0.02]] as const) r.box(m.shish, [x0 - 0.02, x1 + 0.02], d, [BEAM_FOOT - 0.1, BEAM_FOOT + 0.02]);
}
/** The underside of the beams. */
const BEAM_FOOT = 11.44;

/** A lamp of clay for oil on a corbel of stone in the wall. The light on the wall and round the flame goes into `glows`. No light of the scene stands there. */
function wallLamp(r: Room, m: Workshop['m'], { chalk, flame }: InsideStock, [wall, at, h]: Lamp, glows: THREE.BufferGeometry[]): void {
  const f = r.face(wall, at, h);
  const wide = 0.34;
  const corbel = polygon([[-0.06, -0.72], [0.03, -0.72], [0.07, -0.56], [0.15, -0.4], [0.32, -0.24], [0.42, -0.14], [0.42, 0], [-0.06, 0]]);
  f.add(chalk, new THREE.ExtrudeGeometry(corbel, { depth: wide, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(wide / 2, 0, 0), false);
  f.box(m.shish, -0.25, 0.25, -0.02, 0.07, -0.06, 0.56);
  const out = 0.29;
  f.add(m.clay, new THREE.LatheGeometry(([[0.001, 0], [0.11, 0], [0.12, 0.02], [0.19, 0.07], [0.195, 0.1], [0.14, 0.145], [0.07, 0.15], [0.055, 0.125], [0.001, 0.12]] as const).map(([a, b]) => new THREE.Vector2(a, b)), 14).translate(0, 0.07, out), false);
  f.add(m.clay, new THREE.CylinderGeometry(0.052, 0.075, 0.2, 8).rotateX(Math.PI / 2).translate(0, 0.165, out + 0.2), false);
  f.add(m.clay, new THREE.TorusGeometry(0.055, 0.018, 5, 10).rotateY(Math.PI / 2).translate(0, 0.19, out - 0.2), false);
  const tip = out + 0.27;
  f.add(flame, new THREE.LatheGeometry(([[0.001, 0], [0.028, 0.02], [0.046, 0.07], [0.034, 0.14], [0.014, 0.21], [0.001, 0.26]] as const).map(([a, b]) => new THREE.Vector2(a, b)), 8).translate(0, 0.19, tip), false);
  const [x, y, z] = wall === 'back' ? r.at(at, h, CHAMBER.wall) : wall === 'front' ? r.at(at, h, CHAMBER.deep - CHAMBER.wall)
    : r.at(wall === 'west' ? r.x[0] + CHAMBER.wall : r.x[1] - CHAMBER.wall, h, at);
  const inward = r.s > 0 ? NORTH : SOUTH;
  const yaw = wall === 'back' ? inward : wall === 'front' ? inward + Math.PI : wall === 'west' ? Math.PI / 2 : WEST;
  const shine = (radius: number, strength: number, up: number, off: number): void => {
    glows.push(glowDisc(radius, strength).translate(0, up, off).applyMatrix4(mx([x, y, z], [0, yaw, 0])));
  };
  shine(2.5, 0.4, 0.45, 0.04);
  shine(0.5, 0.75, 0.3, tip + 0.06);
}

// --- Vessels -------------------------------------------------------------------------------------

/** A large jar of soft stone, turned on a lathe, on a foot: stone takes no Tumah (Keilim 10:1). */
function stoneJar(r: Room, mat: THREE.Material, { x, d, r: wide, high }: Vessel): void {
  const [a, h] = [wide, high];
  r.lathe(mat, x, CHAMBER_FLOOR - 0.01, d, [
    [0.001, 0], [a * 0.62, 0], [a * 0.64, h * 0.05], [a * 0.44, h * 0.1], [a * 0.42, h * 0.15], [a * 0.74, h * 0.27], [a * 0.94, h * 0.5], [a * 0.97, h * 0.52], [a * 0.97, h * 0.56], [a * 0.93, h * 0.58],
    [a * 0.94, h * 0.84], [a, h * 0.87], [a, h * 0.985], [a * 0.96, h], [a * 0.84, h], [a * 0.8, h * 0.9], [a * 0.78, h * 0.55], [a * 0.5, h * 0.3], [0.001, h * 0.28],
  ], 22);
}
/** A cup or measure of stone. */
const stoneCup = (r: Room, mat: THREE.Material, x: number, h: number, d: number, wide: number, high: number): void => r.lathe(mat, x, h, d, [
  [0.001, 0], [wide * 0.86, 0], [wide * 0.92, high * 0.08], [wide * 0.94, high * 0.46], [wide * 1.02, high * 0.5], [wide * 0.96, high * 0.55], [wide, high], [wide * 0.8, high], [wide * 0.78, high * 0.14], [0.001, high * 0.12],
], 16);
/** A basin of bronze. */
const basin = (r: Room, mat: THREE.Material, x: number, h: number, d: number, wide: number, high: number): void => r.lathe(mat, x, h, d, [
  [0.001, 0], [wide * 0.42, 0], [wide * 0.4, high * 0.12], [wide * 0.78, high * 0.5], [wide * 0.94, high * 0.94], [wide * 1.04, high], [wide, high * 1.04], [wide * 0.88, high * 0.96], [wide * 0.7, high * 0.52], [wide * 0.34, high * 0.2], [0.001, high * 0.18],
], 24);
/** A pitcher of bronze. Its handle points to `toward`: see `Room.heading`. */
function pitcher(r: Room, mat: THREE.Material, x: number, h: number, d: number, high: number, toward: number): void {
  const a = high;
  r.lathe(mat, x, h, d, [[0.001, 0], [a * 0.2, 0], [a * 0.18, a * 0.05], [a * 0.33, a * 0.3], [a * 0.31, a * 0.5], [a * 0.14, a * 0.74], [a * 0.13, a * 0.88], [a * 0.21, a], [a * 0.18, a], [a * 0.1, a * 0.86], [0.001, a * 0.84]], 18);
  const curve = new THREE.CatmullRomCurve3(([[0.17, 0.97], [0.36, 0.95], [0.45, 0.76], [0.4, 0.55], [0.3, 0.46]] as const).map(([u, v]) => new THREE.Vector3(u * a, v * a, 0)));
  r.put(mat, new THREE.TubeGeometry(curve, 10, a * 0.028, 6), x, h, d, r.heading(toward));
}
/** A scoop of bronze that lies on something. Its handle points to `toward`: see `Room.heading`. */
function scoop(r: Room, mat: THREE.Material, x: number, h: number, d: number, toward: number, tilt = 0): void {
  const bowl = new THREE.LatheGeometry(([[0.001, 0], [0.1, 0.015], [0.17, 0.07], [0.2, 0.15], [0.185, 0.15], [0.155, 0.08], [0.09, 0.032], [0.001, 0.02]] as const).map(([a, b]) => new THREE.Vector2(a, b)), 14).scale(1.25, 1, 1);
  const shaft = new THREE.CylinderGeometry(0.022, 0.03, 0.62, 6).rotateZ(Math.PI / 2 - 0.12).translate(0.52, 0.15, 0);
  for (const part of [bowl, shaft]) r.put(mat, part.rotateZ(tilt), x, h, d, r.heading(toward));
}

/** Lumps of the rock from which the salt was broken, on a surface of the height `rise`. */
function saltLumps(r: Room, salt: THREE.Material, count: number, largest: number, random: () => number, place: () => Pair, rise: (x: number, d: number) => number): void {
  for (let i = 0; i < count; i++) {
    const [x, d] = place();
    const big = largest * (0.25 + 0.75 * random() ** 3);
    const lump = new THREE.IcosahedronGeometry(big, 0).scale(1, 0.75 + 0.4 * random(), 0.8 + 0.5 * random()).rotateY(random() * TAU).rotateZ(random() * 1.2);
    r.put(salt, lump, x, rise(x, d) + big * 0.25, d);
  }
}

/**
 * The salt in a bin, as it lies when it is poured: a cone with sides of about 35 degrees against the wall behind it, on a layer over `foot`.
 * Gives the height of its surface at a place, so that lumps and scoops lie on it.
 */
function saltHeap(r: Room, salt: THREE.Material, [x0, x1]: Pair, [d0, d1]: Pair, foot: number, peak: number, seed: number, from: 'back' | 'west', lumps: number): (x: number, d: number) => number {
  const random = seededRandom(seed);
  const [wide, long] = [x1 - x0, d1 - d0];
  const [cx, cd] = from === 'west' ? [x0 + 0.1, d0 + long * (0.4 + 0.2 * random())] : [x0 + wide * (0.4 + 0.2 * random()), d0 + 0.1];
  // Hollows where it was taken, and small slides.
  const waves = range(12).map(() => [x0 + wide * random(), d0 + long * random(), (0.1 + 0.16 * random()) * Math.max(wide, long), (random() - 0.62) * 0.34 * peak] as const);
  const rise = (x: number, d: number): number => {
    let h = Math.max(0.16 + 0.05 * Math.sin(x * 2.3 + d * 1.7), peak + 0.2 - 0.7 * Math.hypot(x - cx, d - cd, 0.3));
    for (const [a, b, reach, high] of waves) h += high * Math.exp(-((x - a) ** 2 + (d - b) ** 2) / (reach * reach)) * Math.min(1, h / peak);
    return foot + Math.max(0.05, h);
  };
  const [across, deep] = [Math.max(6, Math.round(wide / 0.17)), Math.max(6, Math.round(long / 0.17))];
  const [points, uvs, index]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= deep; j++) for (let i = 0; i <= across; i++) {
    const [x, d] = [x0 + (i / across) * wide, d0 + (j / deep) * long];
    points.push(...r.at(x, rise(x, d) + (random() - 0.5) * Math.min(0.05, peak * 0.07), d));
    uvs.push(x / 5, d / 5);
  }
  for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, [b, c, e] = [a + 1, a + across + 1, a + across + 2];
    // The other side of the court turns the grid over.
    if (r.s > 0) index.push(a, b, c, b, e, c);
    else index.push(a, c, b, b, c, e);
  }
  const heap = new THREE.BufferGeometry();
  heap.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  heap.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  heap.setIndex(index);
  heap.computeVertexNormals();
  r.kit.add(salt, heap, false);
  // Most lumps roll to the foot.
  saltLumps(r, salt, lumps, Math.min(0.16, peak * 0.16), random, () => (from === 'back'
    ? [x0 + wide * (0.06 + 0.88 * random()), d0 + long * (0.12 + 0.82 * Math.sqrt(random()))]
    : [x0 + wide * (0.12 + 0.82 * Math.sqrt(random())), d0 + long * (0.06 + 0.88 * random())]), rise);
  return rise;
}

/** A handful of salt that lies in the open: a round heap whose edge comes down to `foot`. */
function saltPile(r: Room, salt: THREE.Material, x: number, d: number, foot: number, wide: number, peak: number, seed: number, lumps = 5): void {
  const random = seededRandom(seed);
  const [rings, around] = [4, 13];
  const reach = range(around).map(() => 0.8 + 0.4 * random());
  const outline = range(rings + 1).map((j) => new THREE.Vector2(Math.max(0.001, (wide * j) / rings), peak * (1 - j / rings) ** 1.15)).reverse();
  const pile = new THREE.LatheGeometry(outline, around);
  const at = pile.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [column, row] = [Math.floor(i / (rings + 1)) % around, i % (rings + 1)];
    const out = row === rings ? 1 : reach[column]!;
    at.setXYZ(i, at.getX(i) * out, at.getY(i) * (row === 0 ? 1 : 0.88 + 0.24 * reach[(column * 5 + row) % around]!), at.getZ(i) * out);
  }
  pile.computeVertexNormals();
  r.put(salt, pile, x, foot - 0.004, d);
  saltLumps(r, salt, lumps, Math.min(0.08, wide * 0.2), random, () => {
    const [a, off] = [random() * TAU, wide * (0.3 + 0.75 * random())];
    return [x + Math.cos(a) * off, d + Math.sin(a) * off];
  }, () => foot);
}

/** A block of dressed stone on a plinth, with a slab over it that juts out a little. */
function counter(r: Room, stone: THREE.Material, slab: THREE.Material, { x, d, h }: Fitting, thick = 0.2, set = 0.1): void {
  r.box(stone, x, d, [h[0] - 0.03, h[0] + 0.16]);
  r.box(stone, [x[0] + set, x[1] - set], [d[0] + set, d[1] - set], [h[0] + 0.1, h[1] - thick + 0.02]);
  r.box(slab, x, d, [h[1] - thick, h[1]]);
}

/** A table of stone: a slab on two carved supports. `lip` leaves a raised edge round its top. */
function stoneTable(r: Room, slab: THREE.Material, legs: THREE.Material, { x, d, h }: Fitting, lip = false): void {
  const top = h[1] - (lip ? 0.07 : 0);
  const c = mid(...x);
  for (const e of [d[0] + 0.55, d[1] - 0.55]) {
    r.box(legs, [x[0] + 0.12, x[1] - 0.12], [e - 0.24, e + 0.24], [h[0] - 0.03, h[0] + 0.14]);
    // Each support is narrow in the middle, as the tables that were found in the Upper City.
    const [low, high, half] = [h[0] + 0.1, top - 0.2, (x[1] - x[0]) / 2];
    r.along(legs, [[c - half * 0.72, low], [c + half * 0.72, low], [c + half * 0.66, low + 0.16], [c + half * 0.4, low + 0.4], [c + half * 0.4, high - 0.42], [c + half * 0.74, high - 0.14], [c + half * 0.74, high],
      [c - half * 0.74, high], [c - half * 0.74, high - 0.14], [c - half * 0.4, high - 0.42], [c - half * 0.4, low + 0.4], [c - half * 0.66, low + 0.16]], [e - 0.17, e + 0.17]);
  }
  r.box(slab, x, d, [top - 0.22, top]);
  r.box(slab, [x[0] + 0.07, x[1] - 0.07], [d[0] + 0.07, d[1] - 0.07], [top - 0.32, top - 0.2]);
  if (!lip) return;
  for (const a of [[x[0], x[0] + 0.09], [x[1] - 0.09, x[1]]] as const) r.box(slab, a, d, [top - 0.02, h[1]]);
  for (const a of [[d[0], d[0] + 0.09], [d[1] - 0.09, d[1]]] as const) r.box(slab, [x[0] + 0.09, x[1] - 0.09], a, [top - 0.02, h[1]]);
}

/**
 * A box of stone slabs that is open above. `cope` is the height of the edge round it, which juts out a little. With `meets`, the end nearest to the
 * wall of the Azarah stands against another box, and its edge begins where that of the other ends.
 */
function trough(r: Room, stone: THREE.Material, edge: THREE.Material, { x, d, h }: Fitting, side: number, floor: number, cope = 0.12, meets = false): void {
  const top = h[1] - cope;
  r.box(stone, x, d, [h[0] - 0.03, floor]);
  for (const a of [[x[0], x[0] + side], [x[1] - side, x[1]]] as const) r.box(stone, a, d, [floor, top]);
  for (const a of [[d[0], d[0] + side], [d[1] - side, d[1]]] as const) r.box(stone, [x[0] + side, x[1] - side], a, [floor, top]);
  const j = RIM_JUT, from = d[0] + (meets ? j : -j);
  for (const a of [[x[0] - j, x[0] + side + j], [x[1] - side - j, x[1] + j]] as const) r.box(edge, a, [from, d[1] + j], [top, h[1]]);
  for (const a of [[from, d[0] + side + j], [d[1] - side - j, d[1] + j]] as const) r.box(edge, [x[0] + side + j, x[1] - side - j], a, [top, h[1]]);
}

// --- The four chambers ----------------------------------------------------------------------------

/** The Mesibah of Middos 5:3, from the floor of HaMedichin to the edge of the roof of HaParvah. Its plan and what is known of it are at `PARVAH_WAY`. */
function parvahMesibah(w: Workshop, inside: Room, { ashlar }: InsideStock): void {
  const { m } = w;
  const { first, second, bridge, landings, recess, curve, pier, wicket, posts, tread, nosing, rail, cope, jut, thick, deck, door, corner, head } = PARVAH_WAY;
  const foot = 0.05, paver = 0.08, sunk = 0.06;
  // The stair goes up in the chamber, and then out before the wall.
  let [r, stone] = [inside, ashlar];
  /** The line over the treads of a flight, and the steps under their pavers. */
  const steps = (flight: ParvahFlight): UV[] => range(flight.risers - 1).flatMap((i): UV[] => {
    const at = flight.from + i * tread, top = parvahFlightTop(flight, at + tread / 2) - sunk;
    return [[at, top], [at + tread, top]];
  });
  const pave = (flight: ParvahFlight): void => {
    for (let i = 0; i < flight.risers - 1; i++) {
      const at = flight.from + i * tread, top = parvahFlightTop(flight, at + tread / 2);
      const run: Pair = [at - nosing, at + tread], lane = parvahLane(flight, i);
      r.box(m.shish, flight.axis === 'x' ? run : lane, flight.axis === 'x' ? lane : run, [top - paver, top]);
    }
  };
  /** A Ma'akeh whose top follows `line`, and which goes down to `low`, with its coping. */
  const parapet = (axis: 'x' | 'd', line: readonly UV[], low: readonly UV[], [a, b]: Pair): void => {
    const raise = (up: number): UV[] => line.map(([u, h]) => [u, h + rail + up]);
    const cut = (mat: THREE.Material, outline: readonly UV[], side: Pair): void => (axis === 'x' ? r.along(mat, outline, side) : r.across(mat, outline, side));
    cut(stone, [...raise(0), ...low], [a, b]);
    cut(m.shish, [...raise(cope), ...raise(0).reverse()], [a - jut, b + jut]);
  };
  const newel = ([x0, x1]: Pair, [d0, d1]: Pair, low: number, high: number): void => {
    r.box(stone, [x0, x1], [d0, d1], [low, high]);
    r.box(m.shish, [x0 - 0.045, x1 + 0.045], [d0 - 0.045, d1 + 0.045], [high, high + 0.2]);
  };
  const rise = (flight: ParvahFlight): number => (flight.high - flight.low) / flight.risers;

  // Up along the back wall.
  const [end1, end2] = [parvahFlightEnd(first), parvahFlightEnd(second)];
  r.along(stone, [[first.from, foot], ...steps(first), [end1, foot]], first.lane);
  // The lowest steps are wider, and open to the room.
  const guard: Pair = [first.lane[1], first.lane[1] + thick], opened = first.from + first.open * tread;
  r.along(stone, [[first.from, foot], ...steps(first).slice(0, first.open * 2), [opened, foot]], [guard[0], first.wide - 0.02]);
  pave(first);
  parapet('x', [[opened + 0.4, parvahFlightTop(first, opened + 0.4, true)], [end1, corner]], [[end1, foot], [opened + 0.4, foot]], guard);
  newel([opened + 0.05, opened + 0.42], [guard[0] - 0.02, guard[1] + 0.02], foot, parvahFlightTop(first, opened, true) + rail + cope + 0.08);
  // The landing in the corner, and up along the east wall.
  const edge: Pair = [landings.door.x[0], landings.door.x[0] + thick];
  r.box(stone, landings.corner.x, [landings.corner.d[0], guard[0]], [foot, corner - sunk]);
  r.box(stone, [edge[1], landings.corner.x[1]], [guard[0], landings.corner.d[1]], [foot, corner - sunk]);
  r.box(m.shish, landings.corner.x, [landings.corner.d[0], guard[0]], [corner - paver, corner]);
  r.box(m.shish, [edge[1], landings.corner.x[1]], [guard[0], landings.corner.d[1]], [corner - paver, corner]);
  newel(edge, guard, foot, corner + rise(second) + rail + cope + 0.08);
  r.across(stone, [[second.from, foot], ...steps(second), [end2, foot]], second.lane);
  pave(second);
  const [near, far] = landings.door.d;
  parapet('d', [[second.from, corner + rise(second)], [end2, door], [far, door]], [[far, door - sunk], [near, door - sunk], [near, foot], [second.from, foot]], edge);
  // The landing before the door, with an arched recess below it.
  const middle = mid(near, far);
  const front = new Face(r.kit, r.at(landings.door.x[0], 0, middle), WEST);
  const bay: Bay = { c: (r.s > 0 ? -1 : 1) * (recess.d - middle), r: recess.r, spring: recess.spring };
  front.cut(stone, archedOutline(near - middle, far - middle, foot, door - sunk, [bay]), -recess.deep, 0, 10);
  front.cut(m.shish, archRing(bay.c, bay.spring, bay.r - 0.02, bay.r + 0.3), -0.04, 0.06, 10);
  for (const e of signs) front.box(m.shish, bay.c + e * (bay.r + 0.14) - 0.2, bay.c + e * (bay.r + 0.14) + 0.2, bay.spring - 0.22, bay.spring, -0.04, recess.jut);
  r.box(stone, [landings.door.x[0] + recess.deep, landings.door.x[1]], landings.door.d, [foot, door - sunk]);
  r.box(m.shish, [edge[1], landings.sill.x[0]], landings.door.d, [door - paver, door]);
  r.box(m.shish, [landings.sill.x[0], bridge.from], bridge.lane, [door - paver, door]);
  [r, stone] = [inside.outside(w.kit), m.limestone];
  // A lintel over the door, outside.
  r.box(m.shish, [landings.sill.x[1] - 0.04, landings.sill.x[1] + 0.14], [bridge.lane[0] - 0.4, bridge.lane[1] + 0.4], [head + 0.012, head + 0.5]);

  // The rising arch over the way before the gate.
  const west = landings.bridge.x[0];
  const eave = PARVAH.x[0] - 0.25;
  const sides: Pair = [bridge.lane[0] - thick, bridge.lane[1] + thick];
  const arch = range(29).map((i): UV => parvahArch(1 - i / 28));
  // It lies on the whole cap of the pier, and springs from there. At its head it goes in under the edge of the roof and against its paving.
  const [spring, inRoof] = [curve[0]![1], landings.deck.x[1] + 0.04];
  r.along(m.limestone, [[west - 0.05, door - sunk], [bridge.from, door - sunk], ...steps(bridge), [parvahFlightEnd(bridge), deck - sunk], [inRoof, deck - sunk], [inRoof, CHAMBER.high + 0.44], [eave, CHAMBER.high + 0.44],
    [eave, CHAMBER.high - 0.02], [arch[0]![0], CHAMBER.high - 0.02], ...arch, [west - 0.05, spring]], sides);
  pave(bridge);
  // The last landing, as far as the paving of the roof.
  r.box(m.shish, [landings.deck.x[0], inRoof], bridge.lane, [deck - paver, deck]);
  const line: readonly UV[] = [[west, door], [bridge.from - tread, door], [parvahFlightEnd(bridge), deck], [posts[0]!.x[0] + 0.02, deck]];
  for (const [a, b] of [[sides[0] - 0.03, bridge.lane[0]], [bridge.lane[1], sides[1] + 0.03]] as const) {
    parapet('x', line, [[posts[0]!.x[0] + 0.02, deck - 0.1], [parvahFlightEnd(bridge) + 0.7, deck - 0.1], [parvahFlightEnd(bridge), deck - 0.66], [bridge.from - tread, door - 0.66], [west, door - 0.66]], [a, b]);
  }
  // A band of marble along the edge of the arch, on both sides.
  const band = (up: number): UV[] => range(29).map((i): UV => {
    const t = i / 28, [x, h] = parvahArch(t);
    const [p, q] = [parvahArch(Math.max(0, t - 0.01)), parvahArch(Math.min(1, t + 0.01))];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [Math.min(-13.02, Math.max(west + 0.02, x - ((q[1] - p[1]) / long) * up)), h + ((q[0] - p[0]) / long) * up];
  });
  const outer = band(0.42);
  const ribbon: readonly UV[] = [...band(0.02), ...[...outer].reverse(), [outer[0]![0], spring]];
  for (const d of [[sides[0] - 0.06, sides[0] + 0.02], [sides[1] - 0.02, sides[1] + 0.06]] as const) r.along(m.shish, ribbon, d);
  // The pier that carries its foot.
  for (const [stone, { x, d, h }] of [[m.limestone, pier.shaft], [m.shish, pier.plinth], [m.shish, pier.cap]] as const) r.box(stone, x, d, h);
  // The gate of bronze at the head, closed: bars in a frame between two posts.
  for (const { x, d, h } of posts) newel(x, d, h[0] - 0.5, h[1] - 0.2);
  const [gx, [g0, g1]] = [mid(...wicket.x), wicket.d];
  for (const h of [0.14, 0.86, 1.6]) r.box(m.bronze, [gx - 0.045, gx + 0.045], [g0, g1], [deck + h, deck + h + 0.09]);
  for (let i = 0; i <= 12; i++) {
    const d = g0 + 0.07 + (i * (g1 - g0 - 0.14)) / 12;
    r.rod(m.bronze, [gx, deck + 0.18, d], [gx, deck + (i % 2 ? 1.66 : 1.84), d], 0.024, 6);
  }
}

/** The shell of HaMedichin. It is that of `chamber`, with a second door, high in its east wall, for the Mesibah. */
function medichinShell(w: Workshop, r: Room): void {
  const { m } = w;
  const [[x0, x1], t, c] = [r.x, CHAMBER.wall, mid(...r.x)];
  const { deep, high } = CHAMBER;
  const door = 9;
  r.box(m.limestone, [x0, x1], [0, t], [0, high]);
  for (const x of [[x0, c - 2], [c + 2, x1]] as const) r.box(m.limestone, x, [deep - t, deep], [0, high]);
  r.box(m.limestone, [c - 2, c + 2], [deep - t, deep], [door, high]);
  r.box(m.limestone, [x0, x0 + t], [t, deep - t], [0, high]);
  const { lane, head, door: sill } = PARVAH_WAY;
  for (const d of [[t, lane[0]], [lane[1], deep - t]] as const) r.box(m.limestone, [x1 - t, x1], d, [0, high]);
  r.box(m.limestone, [x1 - t, x1], lane, [0, sill - 0.06]);
  r.box(m.limestone, [x1 - t, x1], lane, [head, high]);
  for (const e of signs) r.box(m.limestone, [c + e * 2.35 - 0.35, c + e * 2.35 + 0.35], [deep - t, deep + 0.22], [0, door]);
  r.box(m.limestone, [c - 3, c + 3], [deep - t, deep + 0.3], [door, door + 0.7]);
  r.box(m.shish, [x0 - 0.25, x1 + 0.25], [-0.25, deep + 0.25], [high, high + 0.45]);
  r.box(m.pave, [x0 - 0.1, x1 + 0.1], [-0.1, deep + 0.1], [high + 0.45, high + 0.8]);
}

/**
 * Lishkas HaMedichin: "there they rinsed the innards of the offerings" (Middos 5:3). Tamid 4:2 tells it apart: the rumen was rinsed in this
 * chamber, and the entrails on the tables of marble between the columns. So the table in here is a reconstruction. See `MEDICHIN`.
 */
function medichinInside(w: Workshop, r: Room, stock: InsideStock): void {
  const { m } = w;
  const { trough: tub, water, spouts, table, drain, pitcher: jug, jars } = MEDICHIN;
  const { corner, door } = PARVAH_WAY.landings;
  inlaidFloor(r, m, m.limestone, [1.2, 1.2], (i, j) => ({ stone: (i + j) % 2 ? m.shish : m.marmora }), {
    keep: [drain.x[0] - 0.02, drain.x[1] + 0.02], hidden: [tub, corner, door, { x: [PARVAH_WAY.first.from, corner.x[0]], d: [0.8, 2.85] }, { x: corner.x, d: [3.2, 6.2] }],
  });
  parvahMesibah(w, r, stock);
  // Water from the aqueduct runs out of two spouts of bronze into a trough of marble.
  trough(r, m.shish, m.shish, tub, 0.26, 0.42, 0.14);
  const inner: { x: Pair; d: Pair } = { x: [tub.x[0] + 0.24, tub.x[1] - 0.24], d: [tub.d[0] + 0.24, tub.d[1] - 0.24] };
  const sheet = (x: Pair, d: Pair, h: number): void => r.put(w.water, new THREE.PlaneGeometry(x[1] - x[0], d[1] - d[0]).rotateX(-Math.PI / 2), mid(...x), h, mid(...d));
  sheet(inner.x, inner.d, water);
  const panel: Pair = [mid(...tub.x) - 2.7, mid(...tub.x) + 2.7];
  r.box(m.marmora, panel, [0.78, 0.9], [tub.h[1] - 0.02, 3.5]);
  for (const h of [[tub.h[1] - 0.02, tub.h[1] + 0.12], [3.42, 3.62]] as const) r.box(m.shish, [panel[0] - 0.1, panel[1] + 0.1], [0.78, 0.98], h);
  for (const x of [panel[0], mid(...panel), panel[1]]) r.box(m.shish, [x - 0.12, x + 0.12], [0.78, 0.96], [tub.h[1] + 0.1, 3.44]);
  // The runnel for what flows over goes to a grating in the doorway, and from there under the paving to the channel of the Azarah.
  const keep: Pair = [drain.x[0] - 0.02, drain.x[1] + 0.02];
  r.box(m.kachal, [keep[0] - 0.02, keep[1] + 0.02], [tub.d[1] - 0.1, CHAMBER.deep], [0.01, drain.h[1]]);
  sheet(keep, [tub.d[1], drain.d[1]], drain.h[1] + 0.028);
  stoneTable(r, m.shish, stock.chalk, table, true);

  fine(w, 'azarah-medichin-fittings', 26, (kit) => {
    const q = r.into(kit);
    for (const x of spouts) {
      // A rosette on the panel, the pipe, its mouth, and the peg that shuts it.
      const rose = q.face('back', x, 2.86);
      rose.add(m.bronze, new THREE.CylinderGeometry(0.24, 0.27, 0.07, 20).rotateX(Math.PI / 2).translate(0, 0, 0.13), false);
      for (let i = 0; i < 8; i++) rose.add(m.bronze, new THREE.SphereGeometry(0.075, 8, 5).scale(1, 0.62, 0.5).translate(0.155, 0, 0.17).rotateZ((i * TAU) / 8), false);
      const pipe = new THREE.CatmullRomCurve3([[0, 0, 0.12], [0, 0.02, 0.42], [0, -0.02, 0.66], [0, -0.17, 0.76], [0, -0.26, 0.77]].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
      rose.add(m.bronze, new THREE.TubeGeometry(pipe, 14, 0.068, 10), false);
      rose.add(m.bronze, new THREE.TorusGeometry(0.072, 0.022, 6, 14).rotateX(Math.PI / 2).translate(0, -0.26, 0.77), false);
      rose.add(m.bronze, new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8).translate(0, 0.13, 0.4), false);
      rose.add(m.bronze, new THREE.CylinderGeometry(0.026, 0.026, 0.32, 8).rotateZ(Math.PI / 2).translate(0, 0.24, 0.4), false);
      const [top, d] = [2.86 - 0.27, CHAMBER.wall + 0.77];
      q.put(w.water, new THREE.CylinderGeometry(0.042, 0.032, top - water, 8, 1, true), x, mid(top, water), d);
      q.put(w.water, new THREE.TorusGeometry(0.07, 0.014, 4, 16).rotateX(Math.PI / 2), x, water + 0.004, d);
    }
    // The grating.
    for (let i = 0; i < 6; i++) q.box(m.bronze, [keep[0], keep[1]], [drain.d[1] + 0.02 + i * 0.075, drain.d[1] + 0.06 + i * 0.075], [0.05, 0.106]);
    q.box(m.bronze, [mid(...tub.x) + 1.25, mid(...tub.x) + 1.45], [tub.d[1] - 0.05, tub.d[1] + 0.12], [0.3, 0.44]);
    const [c, on] = [mid(...table.x), table.h[1] - 0.075];
    basin(q, m.bronze, c - 0.05, on, 5.6, 0.46, 0.34);
    basin(q, m.bronze, c + 0.08, on, 7.65, 0.4, 0.3);
    pitcher(q, m.bronze, c + 0.3, on, 6.6, 0.72, 0.5);
    stoneCup(q, stock.chalk, c - 0.4, on, 6.55, 0.15, 0.34);
    stoneCup(q, stock.chalk, c - 0.36, on, 6.98, 0.12, 0.26);
    pitcher(q, m.bronze, jug.x, CHAMBER_FLOOR - 0.01, jug.d, jug.high, -0.6);
    for (const jar of jars) stoneJar(q, stock.chalk, jar);
  });
}

/** Lishkas HaMelach: "there they put salt on the offering" (Middos 5:3), the salt of Sedom (Menachos 21a). */
function melachInside(w: Workshop, r: Room, stock: InsideStock): void {
  const { m } = w;
  const { back, parts, flank, flankPart, bench, jars } = MELACH;
  inlaidFloor(r, m, m.limestone, [1.75, 1.08], (_, j) => (j % 3 === 2 ? { stone: m.shish, diamond: m.marmora } : { stone: m.pave }), { shift: 0.5, hidden: [back, flank, bench] });
  // Bins of dressed slabs along two walls.
  const side = 0.3;
  trough(r, stock.chalk, m.shish, back, side, 0.3);
  trough(r, stock.chalk, m.shish, flank, side, 0.3, 0.12, true);
  const top = back.h[1];
  for (const x of parts) r.box(stock.chalk, [x - side / 2, x + side / 2], [back.d[0] + side, back.d[1] - side], [0.3, top - 0.03]);
  r.box(stock.chalk, [flank.x[0] + side, flank.x[1] - side], [flankPart - side / 2, flankPart + side / 2], [0.3, top - 0.03]);
  // Low piers before the partitions.
  for (const x of parts) r.box(m.shish, [x - 0.22, x + 0.22], [back.d[1] - 0.1, back.d[1] + 0.04], [0.1, top - 0.12]);
  counter(r, stock.chalk, m.shish, bench, 0.24);
  const walls = [back.x[0] + side / 2, ...parts, back.x[1] - side / 2];
  const peaks = [1.75, 1.5, 1.95, 1.6];
  const heaps = range(4).map((i) => saltHeap(r, stock.salt, [walls[i]! + side * 0.4, walls[i + 1]! - side * 0.4], [back.d[0] + side * 0.7, back.d[1] - side * 0.8], 1, peaks[i]!, 40 + i, 'back', 34));
  saltHeap(r, stock.salt, [flank.x[0] + side * 0.7, flank.x[1] - side * 0.8], [flank.d[0] + side * 0.8, flankPart - side * 0.4], 1, 1.55, 51, 'west', 26);
  saltHeap(r, stock.salt, [flank.x[0] + side * 0.7, flank.x[1] - side * 0.8], [flankPart + side * 0.4, flank.d[1] - side * 0.8], 1, 1.3, 52, 'west', 26);

  fine(w, 'azarah-melach-fittings', 26, (kit) => {
    const q = r.into(kit);
    const [c, on] = [mid(...bench.x), bench.h[1] - 0.005];
    // Measures of stone, from the largest to the smallest, each half of the one before.
    let place = 4.94;
    for (const [wide, high] of [[0.4, 0.62], [0.32, 0.5], [0.25, 0.4], [0.2, 0.31], [0.155, 0.25]] as const) {
      // A measure is widest at the band round its middle.
      const reach = wide * 1.02;
      stoneCup(q, stock.chalk, c + 0.42, on, place + reach, wide, high);
      place += 2 * reach + 0.09;
    }
    saltPile(q, stock.salt, c - 0.48, 6.05, on, 0.38, 0.28, 61, 8);
    scoop(q, m.bronze, c - 0.62, on, 6.95, 1.5);
    scoop(q, m.bronze, c - 0.2, on, 7.55, 1.3);
    basin(q, m.bronze, c - 0.2, on, 9.01, 0.5, 0.28);
    saltPile(q, stock.salt, c - 0.2, 9.01, on + 0.17, 0.36, 0.17, 62, 0);
    // Scoops that stand in the salt, and one on the edge of a bin.
    scoop(q, m.bronze, 11.6, heaps[1]!(11.6, 2.5) - 0.04, 2.5, 1.25, 0.35);
    scoop(q, m.bronze, 16.3, heaps[2]!(16.3, 2.6) - 0.04, 2.6, 1.8, 0.35);
    for (const jar of jars) stoneJar(q, stock.chalk, jar);
    const [full] = jars;
    saltPile(q, stock.salt, full.x, full.d, CHAMBER_FLOOR + full.high * 0.88, full.r * 0.72, 0.26, 63, 0);
  });
}

/** The outline of a hide that lies flat: the back, with the skin of the neck, the four legs and the tail. */
function hideShape(long: number, wide: number, seed: number): THREE.Shape {
  const random = seededRandom(seed);
  const half: UV[] = [[0.06, 0.52], [0.14, 0.49], [0.17, 0.4], [0.3, 0.38], [0.45, 0.44], [0.5, 0.37], [0.4, 0.27], [0.36, 0.12], [0.38, -0.08], [0.37, -0.24], [0.47, -0.36], [0.44, -0.46], [0.3, -0.4], [0.12, -0.43], [0.04, -0.52]];
  const edge = [...half, ...[...half].reverse().map(([u, v]): UV => [-u, v])].map(([u, v]) => new THREE.Vector2((u + (random() - 0.5) * 0.03) * wide, (v + (random() - 0.5) * 0.03) * long));
  const smooth = new THREE.SplineCurve([...edge, edge[0]!]).getPoints(44);
  return new THREE.Shape(smooth.slice(0, -1));
}

/**
 * A closed soft body. `at` gives the place of each corner: `row` 0 is the middle of its upper side, the last row is the middle of its lower side,
 * and the rows between them are rings.
 */
function softBody(r: Room, mat: THREE.Material, rows: number, around: number, at: (row: number, angle: number) => V3, tone: (row: number, angle: number) => V3): void {
  const [points, uvs, colours, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const last = 1 + (rows - 2) * around;
  const put = (row: number, angle: number): void => {
    const [x, h, d] = at(row, angle);
    points.push(...r.at(x, h, d));
    uvs.push(x / 2, d / 2);
    colours.push(...tone(row, angle));
  };
  put(0, 0);
  for (let row = 1; row < rows - 1; row++) for (let i = 0; i < around; i++) put(row, (i / around) * TAU);
  put(rows - 1, 0);
  // The other side of the court turns the body over.
  const face = (a: number, b: number, c: number): void => { index.push(...(r.s > 0 ? [a, b, c] : [a, c, b])); };
  const corner = (row: number, i: number): number => 1 + (row - 1) * around + (i % around);
  for (let i = 0; i < around; i++) {
    face(0, corner(1, i), corner(1, i + 1));
    for (let row = 1; row < rows - 2; row++) {
      const [a, b, c, e] = [corner(row, i), corner(row + 1, i), corner(row + 1, i + 1), corner(row, i + 1)];
      face(a, b, c);
      face(a, c, e);
    }
    face(last, corner(rows - 2, i + 1), corner(rows - 2, i));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  r.kit.add(mat, geo, false);
}

/** Skin and fleece: how bright they are, over the colour of the hide. */
const FLEECE: V3 = [1.12, 1.24, 1.42];
/**
 * Hides that were salted, folded with the fleece inside, and laid one on the other with the fold towards the room. Each takes the shape of what
 * lies below it: they share one smooth surface, also beyond their edges, so that none cuts into the next. The topmost lies open over them and
 * hangs down at the sides.
 */
function foldedHides(r: Room, stock: InsideStock, x: number, h: number, d: number, count: number, seed: number): void {
  const random = seededRandom(seed);
  const around = 28, gap = 0.026;
  /** The upper side of what lies there already, by the place from the middle of the pile. */
  let under = (_u: number, _v: number): number => h - 0.016;
  /** How far each hide reaches from the middle of the pile. */
  const reaches: ((angle: number) => number)[] = [];
  for (let i = 0; i < count; i++) {
    const [deep, wide, thick] = [0.46 + 0.05 * random(), 0.62 + 0.13 * random(), 0.2 + 0.09 * random()];
    const [turn, du, dv] = [(random() - 0.5) * 0.24, (random() - 0.5) * 0.06, (random() - 0.5) * 0.16];
    const waves = [[2, 0.02], [3, 0.03], [5, 0.022], [9, 0.012]].map(([n, high]) => [n!, high!, random() * TAU] as const);
    const edge = (a: number): number => (Math.abs(Math.cos(a) / deep) ** 4 + Math.abs(Math.sin(a) / wide) ** 4) ** -0.25 * waves.reduce((sum, [n, high, from]) => sum + high * Math.sin(n * a + from), 1);
    const [p, q] = [random() * TAU, random() * TAU];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const below = under;
    /** How thick the folded hide is. It is soft, so the pile sinks towards its sides. */
    const body = (U: number, V: number): number => thick * (1 - 0.05 * ((U / 0.5) ** 2 + (V / 0.7) ** 2) ** 2 + 0.11 * Math.sin(U * 5 + p) * Math.sin(V * 4.4 + q));
    under = (U, V) => below(U, V) + body(U, V);
    reaches.push((angle) => {
      let [near, far] = [0, 1.4];
      for (let k = 0; k < 18; k++) {
        const s = (near + far) / 2, [U, V] = [Math.cos(angle) * s - du, Math.sin(angle) * s - dv];
        const [u, v] = [U * cos + V * sin, V * cos - U * sin];
        if (Math.hypot(u, v) < edge(Math.atan2(v, u))) near = s;
        else far = s;
      }
      return near;
    });
    // Its upper side, its round edge with the line between the two halves, and its lower side.
    const profile = [[0, 1], [0.3, 1], [0.58, 1], [0.8, 0.99], [0.94, 0.9], [1, 0.72], [1, 0.52], [1, 0.3], [0.94, 0.1], [0.7, 0], [0.35, 0], [0, 0]] as const;
    softBody(r, stock.hides[(i + seed) % 2]!, profile.length, around, (row, a) => {
      const [out, up] = profile[row]!;
      // Where the hide is folded there is no opening.
      const open = row === 6 ? 0.035 * smoothstep(Math.cos(a), -0.8, -0.35) : 0;
      const [u, v] = [Math.cos(a) * edge(a) * (out - open), Math.sin(a) * edge(a) * (out - open)];
      const [U, V] = [du + u * cos - v * sin, dv + u * sin + v * cos];
      return [x + U, below(U, V) + gap + (body(U, V) - gap) * up, d + V];
    }, (row, a) => {
      const light = 0.94 + 0.1 * Math.sin(3 * a + p) * Math.sin(row * 1.3 + q);
      return row === 6 && Math.cos(a) > -0.5 ? FLEECE : [light, light, light];
    });
  }
  const legs = [random(), random()];
  const high = under(0, 0) - h, bend = 0.05, thin = 0.035;
  // The hide on top, from the middle over the edge and down, for the skin side and the fleece side. The four legs hang lowest.
  const steps = [0, 0.3, 0.6, 0.85, 1, 1.12, 1.26, 1.42, 1.6, 1.8, 2];
  softBody(r, stock.hides[(count + seed) % 2]!, steps.length * 2, around, (row, a) => {
    const back = row >= steps.length, part = steps[back ? steps.length * 2 - 1 - row : row]!;
    const edge = Math.max(...reaches.map((far) => far(a))) + 0.024;
    const on = (s: number): number => under(Math.cos(a) * s, Math.sin(a) * s) + gap;
    const lean = (s: number): number => Math.atan((on(Math.max(0, s - 0.01)) - on(s + 0.01)) / (s < 0.01 ? s + 0.01 : 0.02));
    let [s, y, turn] = [Math.min(1, part) * edge, on(Math.min(1, part) * edge), lean(Math.min(1, part) * edge)];
    if (part > 1) {
      // Round the edge, and from there straight down.
      const long = (part - 1) * high * (0.24 + 0.28 * Math.abs(Math.sin(2 * a + 0.2 * legs[0]!)) ** 5 + 0.05 * Math.sin(5 * a + 6 * legs[1]!));
      const [from, to] = [turn, Math.min(Math.PI / 2, turn + long / bend)];
      s += bend * (Math.sin(to) - Math.sin(from));
      y -= bend * (Math.cos(from) - Math.cos(to)) + Math.max(0, long - bend * (Math.PI / 2 - from));
      turn = to;
    }
    const off = back ? 0 : thin;
    return [x + Math.cos(a) * (s + Math.sin(turn) * off), y + Math.cos(turn) * off, d + Math.sin(a) * (s + Math.sin(turn) * off)];
  }, (row, a) => {
    if (row >= steps.length - 1) return FLEECE;
    const light = 0.95 + 0.08 * Math.sin(2 * a + row);
    return [light, light, light];
  });
}

/** Beis HaParvah: "there they salted the hides of the offerings", and on its roof the Kohen Gadol immersed on Yom Kippur (Middos 5:3). */
function parvahInside(w: Workshop, r: Room, stock: InsideStock): void {
  const { m } = w;
  const { slabs, troughs, benches, jars } = PARVAH;
  const middle = mid(...r.x);
  inlaidFloor(r, m, m.limestone, [1.3, 1.3], (i) => {
    const x = r.x[0] + CHAMBER.wall + 0.35 + (i + 0.5) * 1.3;
    return Math.abs(x - middle) < 2.2 ? { stone: m.shish, diamond: m.kachal } : { stone: m.pave };
  }, { hidden: [...slabs, ...troughs, ...benches] });
  for (const slab of slabs) {
    // The top is of marble with a low edge, open towards the trough, so that the brine runs off.
    counter(r, stock.chalk, m.shish, { ...slab, h: [slab.h[0], slab.h[1] - 0.08] }, 0.22);
    r.box(m.shish, [slab.x[0], slab.x[0] + 0.12], slab.d, [slab.h[1] - 0.1, slab.h[1]]);
    for (const d of [[slab.d[0], slab.d[0] + 0.12], [slab.d[1] - 0.12, slab.d[1]]] as const) r.box(m.shish, [slab.x[0] + 0.12, slab.x[1]], d, [slab.h[1] - 0.1, slab.h[1]]);
  }
  const heaps = troughs.map((bin, i) => {
    trough(r, stock.chalk, m.shish, bin, 0.16, 0.4, 0.09);
    return saltHeap(r, stock.salt, [bin.x[0] + 0.14, bin.x[1] - 0.14], [bin.d[0] + 0.14, bin.d[1] - 0.14], 0.58, 0.26, 71 + i, 'west', 12);
  });
  for (const bench of benches) counter(r, stock.chalk, m.shish, bench, 0.18, 0.14);

  fine(w, 'azarah-parvah-fittings', 26, (kit) => {
    const q = r.into(kit);
    // Hides that lie on the slabs, each within the raised edge and apart from the next, with salt on them.
    [[3.45, 3.55, 1.84, 5], [7.33, 1.7, 1.8, 6], [9.37, 1.7, 1.8, 9]].forEach(([d, long, wide, seed], i) => {
      const thin = new THREE.ExtrudeGeometry(hideShape(long!, wide!, seed!), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.02, bevelSegments: 2 }).rotateX(-Math.PI / 2);
      const on = slabs[0].h[1] - 0.08;
      q.put(stock.hides[i % 2]!, thin, -10.92, on + 0.016, d!);
      const count = i ? 5 : 10;
      for (let k = 0; k < count; k++) saltPile(q, stock.salt, -10.92 + 0.3 * Math.sin(k * 2.4), d! + long! * 0.3 * ((2 * k + 1) / count - 1), on + 0.058, 0.09 + 0.035 * ((k * 7) % 4), 0.07, 80 + i * 11 + k, 7);
    });
    // Folded hides on the benches.
    const on = benches[0].h[1];
    [[2.35, 5, 3], [4.45, 4, 4], [7.2, 4, 6], [9.25, 6, 7]].forEach(([d, count, seed]) => foldedHides(q, stock, 1.5, on, d!, count!, seed!));
    // The handles lie along the troughs, so that nobody walks against them.
    ([[-8.95, 4.2, 1.25], [-8.9, 8.9, -1.25]] as const).forEach(([x, d, toward], i) => scoop(q, m.bronze, x, heaps[i]!(x, d) - 0.02, d, toward, 0.12));
    for (const jar of jars) stoneJar(q, stock.chalk, jar);
    const [full] = jars;
    saltPile(q, stock.salt, full.x, full.d, CHAMBER_FLOOR + full.high * 0.88, full.r * 0.72, 0.26, 90, 0);
  });
}

/** A split log that lies along X, with its bark behind and the rings of the wood at its end. */
function log(kit: Kit, bark: THREE.Material, wood: THREE.Material, [x0, x1]: Pair, y: number, z: number, r: number, random: () => number): void {
  const n = 7, turn = random() * TAU;
  const round = range(n).map((i) => {
    const [a, wide] = [turn + (i / n) * TAU, r * (0.92 + 0.14 * random())];
    return [Math.cos(a) * wide, Math.sin(a) * wide] as const;
  });
  const sides: number[] = [], normals: number[] = [], uvs: number[] = [], shades: number[] = [], face: number[] = [], colours: number[] = [];
  const tone = 0.82 + 0.26 * random();
  const cut = [0.86 * tone, 0.65 * tone, 0.4 * tone], heart = [0.6 * tone, 0.37 * tone, 0.19 * tone], ring = [0.74 * tone, 0.52 * tone, 0.29 * tone];
  for (let i = 0; i < n; i++) {
    const [[ay, az], [by, bz]] = [round[i]!, round[(i + 1) % n]!];
    // The bark looks away from the heart of the log.
    sides.push(x0, y + ay, z + az, x1, y + by, z + bz, x1, y + ay, z + az, x0, y + ay, z + az, x0, y + by, z + bz, x1, y + by, z + bz);
    for (const [ny, nz] of [[ay, az], [by, bz], [ay, az], [ay, az], [by, bz], [by, bz]] as const) normals.push(0, ny / Math.hypot(ny, nz), nz / Math.hypot(ny, nz));
    const [u, v] = [i / n, (i + 1) / n];
    uvs.push(0, u, 1, v, 1, u, 0, u, 0, v, 1, v);
    // Each side of the bark is a little darker or lighter than the next.
    const shade = tone * (0.72 + (0.5 * ((i * 3) % n)) / n);
    for (let k = 0; k < 6; k++) shades.push(shade, shade * 0.97, shade * 0.93);
    // The end: a dark heart, a ring, and the pale wood under the bark.
    for (const [p, q, inner, outer] of [[0, 0.45, heart, ring], [0.45, 1, ring, cut]] as const) {
      const pts = [[ay * p, az * p], [ay * q, az * q], [by * q, bz * q], [by * p, bz * p]] as const;
      for (const k of p ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        face.push(x1, y + pts[k]![0], z + pts[k]![1]);
        colours.push(...(k === 0 || k === 3 ? inner : outer));
      }
    }
  }
  const make = (points: number[], extra: Record<string, [number[], number]>): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    for (const [name, [values, size]] of Object.entries(extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    return g;
  };
  kit.add(bark, make(sides, { normal: [normals, 3], uv: [uvs, 2], color: [shades, 3] }), false);
  const count = face.length / 3;
  kit.add(wood, make(face, { normal: [range(count).flatMap(() => [1, 0, 0]), 3], uv: [Array<number>(count * 2).fill(0), 2], color: [colours, 3] }), false);
}

/** Lishkas HaEtz, which is also Lishkas Parhedrin: wood on one side, and the table and the seat of the Kohen Gadol on the other. See `HAETZ`. */
function haetzInside(w: Workshop, room: Room, stock: InsideStock): void {
  const { m } = w;
  // The room keeps its floor in each reading, also where the bench stands.
  inlaidFloor(room, m, m.limestone, [1.28, 1.28], (i, j) => ({ stone: m.shish, diamond: (i + j) % 2 ? m.kachal : m.marmora }));
  // What makes it HaEtz is there only when HaEtz is in the row. Each order of the chambers has a group of its own for it.
  w.variant(`sheni-haetz-in-row-${room.s > 0 ? 'south' : 'north'}`, true, () => {
    haetzFittings(w, room.into(w.kit), stock);
    const { group } = w;
    w.onShittah((options) => { group.visible = haetzInRow(options); });
  });
}
function haetzFittings(w: Workshop, r: Room, stock: InsideStock): void {
  const { m } = w;
  const { bearers, stacks, table, bench, jars } = HAETZ;
  for (const { x, d, h } of bearers) r.box(stock.chalk, x, d, [h[0] - 0.03, h[1]]);
  stoneTable(r, m.shish, m.marmora, table);
  // The seat along the wall, with a back of marble.
  counter(r, stock.chalk, m.shish, bench, 0.2, 0.09);
  r.box(m.shish, [bench.x[1] - 0.16, bench.x[1] + 0.02], [bench.d[0] + 0.05, bench.d[1] - 0.05], [bench.h[1] - 0.02, 2.55]);
  r.box(m.marmora, [bench.x[1] - 0.2, bench.x[1] - 0.12], [bench.d[0] + 0.4, bench.d[1] - 0.4], [bench.h[1] + 0.25, 2.25]);
  r.box(m.shish, [bench.x[1] - 0.24, bench.x[1] + 0.02], [bench.d[0] - 0.03, bench.d[1] + 0.03], [2.53, 2.7]);

  fine(w, 'azarah-haetz-fittings', 26, (kit) => {
    const q = r.into(kit);
    const random = seededRandom(1905);
    for (const { x, d, h } of stacks) {
      const size = 0.165, pitch = size * 1.88;
      const rows = Math.floor((h[1] - h[0] - size * 2) / (pitch * 0.87)) + 1;
      let end: number = d[0];
      for (let row = 0; row < rows; row++) {
        const inset = size + (row % 2 ? pitch / 2 : 0);
        const count = Math.floor((d[1] - d[0] - inset - size) / pitch) + 1;
        for (let i = 0; i < count; i++) {
          const place = q.at(0, h[0] + size * 0.97 + row * pitch * 0.87, d[0] + inset + i * pitch);
          end = Math.max(end, d[0] + inset + i * pitch + size);
          log(q.kit, stock.bark, stock.wood, [x[0] + 0.02 + 0.06 * random(), x[1] - 0.09 * random()], place[1], place[2], size, random);
        }
      }
      // Two ropes round each stack.
      const top = h[0] + size * 1.95 + (rows - 1) * pitch * 0.87;
      for (const at of [x[0] + 0.38, x[1] - 0.36]) {
        const corners: V3[] = [[at, h[0] - 0.02, d[0] - 0.03], [at, top + 0.02, d[0] - 0.01], [at, top + 0.02, end + 0.01], [at, h[0] - 0.02, end + 0.03]];
        corners.forEach((from, i) => {
          const [a, b] = [q.at(...from), q.at(...corners[(i + 1) % 4]!)];
          q.kit.add(m.rope, ropeGeometry(12, 4, 3).applyMatrix4(link(a, b, 0.04)), false);
        });
        q.kit.sph(m.rope, ...q.at(at, top + 0.06, mid(d[0], d[1])), 0.09, 8);
      }
    }
    // On the table: the scroll that is read before him (Yoma 1:3), a pitcher and a cup.
    const [c, on] = [mid(...table.x), table.h[1]];
    const at = 6.1;
    q.box(stock.parchment, [c - 0.42, c + 0.42], [at - 0.36, at + 0.36], [on - 0.01, on + 0.022]);
    for (const e of signs) {
      q.rod(stock.parchment, [c - 0.42, on + 0.115, at + e * 0.42], [c + 0.42, on + 0.115, at + e * 0.42], 0.115, 16);
      q.rod(w.m.olive, [c - 0.62, on + 0.115, at + e * 0.42], [c + 0.62, on + 0.115, at + e * 0.42], 0.03, 8);
      for (const f of signs) q.rod(w.m.olive, [c + f * 0.44, on + 0.115, at + e * 0.42], [c + f * 0.475, on + 0.115, at + e * 0.42], 0.13, 14);
    }
    for (let line = 0; line < 9; line++) q.box(m.dark, [c - 0.33, c + 0.33 - (line % 4) * 0.04], [at - 0.25 + line * 0.06, at - 0.232 + line * 0.06], [on + 0.02, on + 0.0245]);
    pitcher(q, m.bronze, c + 0.2, on - 0.005, 4.4, 0.66, 0.9);
    stoneCup(q, stock.chalk, c - 0.25, on - 0.005, 4.65, 0.13, 0.3);
    basin(q, m.bronze, c, on - 0.005, 7.6, 0.4, 0.24);
    for (const jar of jars) stoneJar(q, stock.chalk, jar);
  });
}

/**
 * The lamps of each chamber: the wall, the place along it, and the height of the shelf. The corbel reaches 0.72 below the shelf, and one can walk
 * below most of them, so each is 2.5 m over the place where he stands, also at the shortest amah. None hangs over the wood, nor over a flight.
 */
const LAMPS: Readonly<Record<'medichin' | 'melach' | 'parvah' | 'haetz', readonly Lamp[]>> = {
  medichin: [['back', -37.4, 6.1], ['back', -33, 6.1], ['west', 6.6, 6.1], ['east', 1.9, 9.25]],
  melach: [['back', 6.4, 6.1], ['back', 13, 6.1], ['back', 19.6, 6.1], ['west', 6.5, 6.1], ['east', 7.2, 6.1]],
  parvah: [['back', -8, 6.1], ['back', -2, 6.1], ['west', 6, 6.1], ['east', 6, 6.1]],
  haetz: [['back', -36, 6.1], ['back', -30.5, 6.1], ['east', 4.4, 6.1], ['east', 7.6, 6.1]],
};

/** What is in the four chambers with a roof: HaEtz on the side of HaGazis, and HaMedichin, HaParvah and HaMelach opposite. */
function chamberInsides(w: Workshop, half: number, y: number, side: 1 | -1): void {
  const { m } = w;
  const stock = insideStock(w);
  const glows: THREE.BufferGeometry[] = [];
  for (const [name, s, { x }, furnish] of [
    ['haetz', side, HAETZ, haetzInside], ['medichin', -side as 1 | -1, MEDICHIN, medichinInside], ['parvah', -side as 1 | -1, PARVAH, parvahInside], ['melach', -side as 1 | -1, MELACH, melachInside],
  ] as const) {
    const r = new Room(w.kit, s, half, y, x, LAMPS[name], stock);
    if (name === 'medichin') medichinShell(w, r.outside(w.kit));
    cedarCeiling(r, m);
    furnish(w, r, stock);
    fine(w, `azarah-${name}-lamps`, 40, (kit) => { for (const lamp of LAMPS[name]) wallLamp(r.into(kit), m, stock, lamp, glows); });
  }
  const merged = mergeGeometries(glows, false)!;
  for (const glow of glows) glow.dispose();
  const shine = new THREE.Mesh(merged, GLOW);
  shine.name = 'azarah-chamber-lamp-glow';
  shine.raycast = () => undefined;
  w.solids.add(shine);
}

/**
 * The six chambers of the Azarah, in its eastern part (Middos 5:3-4). The Mishnah, as it stands, has HaGazis, HaGolah and
 * HaEtz in the south. The Rambam has them in the north (Beis HaBechirah 5:17, Commentary to Middos 5:3).
 */
export function azarahChambers(w: Workshop, half: number, levels: { kohanim: number; yisrael: number; nashim: number }, top: number, plan: GazisPlan): void {
  const { m } = w;
  const { side } = plan;
  const { kohanim: y, yisrael: low, nashim: foot } = levels;
  const deep = 12;
  const k = w.kit;
  const span = (s: number, a: number, b: number): [number, number] => s > 0 ? [a, b] : [-b, -a];
  const other = side > 0 ? -1 : 1;
  const room = (x0: number, x1: number, s: number, kind: 'roof' | 'cutaway' = 'roof'): void =>
    chamber(w, x0, x1, ...span(s, half - deep, half), y, 12, s > 0 ? 'n' : 's', kind);
  // HaGazis passes through the wall. Opposite it, the wall is whole, with its piers outside.
  k.slab(m.limestone, 3.8, 22.2, y, y + 12.3, ...span(other, half, half + 3));
  const high = top - 1.2 - foot;
  for (const x of [10, 20]) for (const shape of [boss(2.6, high, 0.45), boss(3, 0.8, 0.7), boss(3, 0.6, 0.7).translate(0, high - 0.6, 0)]) {
    k.add(m.shish, shape.applyMatrix4(mx([x, foot, other * (half + 3)], [0, other > 0 ? SOUTH : NORTH, 0])));
  }
  // The floor of Ezras Yisrael is 2½ amos lower, so the eastern two stand on a podium.
  const otherSpan = span(other, half - deep, half);
  const otherInner = span(other, half - deep + 0.8, half - 0.8);
  k.slab(m.limestone, 11.5, 23, low, y, ...span(side, half - GAZIS.deep, half));
  // Its first half amah lies in the top step of the Duchan and stands 0.02 above it.
  pierced(k, m.limestone, [11.5, 12, otherSpan[0], otherSpan[1]], low, y + 0.02, [[11.5, 12, otherInner[0], otherInner[1]]]);
  pierced(k, m.limestone, [12, 23, otherSpan[0], otherSpan[1]], low, y, [[12, 22.2, otherInner[0], otherInner[1]]]);
  k.slab(m.limestone, 11.5, 22.2, low, y - 0.35, ...otherInner);
  gazis(w, half, y, plan, low);
  gazisStairs(w, half, y, foot, plan);
  if (side < 0) gazisWayDown(w, 'rambam', half + 3, foot, m.limestone, m.shish);
  doorSteps(w, plan.inner, side * (half - GAZIS.deep), side, low, y);
  room(3, 23, other); // HaMelach
  k.slab(m.pave, 3.8, 22.2, y - 0.35, y + 0.05, ...otherInner);
  doorSteps(w, 13, other * (half - deep), other, low, y);
  room(-13, 3, side, 'cutaway'); // HaGolah
  // Clean marble corner return caps terminating the bare west/east cutaway wall ends of Lishkas HaGolah.
  {
    const [gz0, gz1] = span(side, half - deep, half - deep + 0.8);
    for (const [gx0, gx1] of [[-13.06, -12.14], [2.14, 3.06]] as const) {
      k.slab(m.shish, gx0, gx1, y + 3.0, y + 3.38, gz0 - 0.08, gz1 + 0.08);
      k.slab(m.shish, gx0, gx1, y, y + 3.0, side > 0 ? gz0 - 0.12 : gz1 - 0.02, side > 0 ? gz0 + 0.02 : gz1 + 0.12);
    }
  }
  golahWell(w, -5, y + 0.04, side * (half - 6), w.water);
  room(-13, 3, other); // HaParvah
  // Neat limestone corner pilaster with shish base/cap trim framing the vertical seam at HaParvah's west face (x = -13).
  {
    // The shaft begins 0.04 within the wall and stands 0.16 out of it. Base and cap are blocks on its front, `faceZ`.
    const wallZ = other * (half - deep);
    const faceZ = wallZ - other * 0.16;
    const z0 = Math.min(faceZ, wallZ + other * 0.04);
    const z1 = Math.max(faceZ, wallZ + other * 0.04);
    k.slab(m.limestone, -13.36, -12.64, y, y + 12, z0, z1);
    k.slab(m.shish, -13.28, -12.64, y, y + 0.55, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);
    k.slab(m.shish, -13.28, -12.64, y + 11.62, y + 11.98, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);
  }
  room(-42, -26, side); // HaEtz
  chamberInsides(w, half, y, side); // The shell of HaMedichin too, since the Mesibah leaves it by a door of its own.
  // The bath of the Kohen Gadol on the roof of HaParvah. Middos 5:3.
  // Shifted 0.5 amos east (x: -6.5..-2.5, outer kerb -7.1..-1.9) to clear the immersion screen post at (-7.68, -59.02).
  const bath = span(other, half - 8, half - 4);
  k.ring(m.shish, -6.5, -2.5, ...bath, 0.6, y + 12.8, y + 13.9);
  k.ring(m.shish, -6.5, -2.5, ...bath, 0.72, y + 13.9, y + 14.04);
  k.slab(m.shish, -6.5, -2.5, y + 12.8, y + 13, ...bath);
  const stepZ0 = other < 0 ? bath[1] + 0.6 : bath[0] - 1.4;
  k.slab(m.shish, -5.3, -3.7, y + 12.8, y + 13.25, stepZ0, stepZ0 + 0.8);
  const upperStepZ0 = other < 0 ? bath[1] + 0.6 : bath[0] - 1.0;
  k.slab(m.shish, -5.3, -3.7, y + 13.25, y + 13.62, upperStepZ0, upperStepZ0 + 0.4);
  k.add(w.water, new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(-4.5, y + 13.6, other * (half - 6)), false);
}

/** Lishkas HaGolah: a well with a wheel over it, which gave water to the whole Azarah. Middos 5:4. */
function golahWell(w: Workshop, x: number, y: number, z: number, water: THREE.Material): void {
  const { kit: k, m } = w;
  k.lathe(m.limestone, x, y, z, [[1.75, 0], [1.75, 0.2], [1.5, 0.26], [1.46, 1.2], [1.62, 1.28], [1.62, 1.5], [1.12, 1.5], [1.08, 1.3], [1.08, 0]], 40, true);
  k.add(water, new THREE.CircleGeometry(1.1, 32).rotateX(-Math.PI / 2).translate(x, y + 0.5, z), false);
  const hub = y + 4.6;
  for (const s of signs) {
    k.slab(m.cedar, x - 0.2, x + 0.2, y, hub + 0.5, z + s * 2.05 - 0.2, z + s * 2.05 + 0.2);
    for (const d of signs) k.rod(m.cedar, [x + d * 1.3, y, z + s * 2.05], [x, y + 2.6, z + s * 2.05], 0.11, 8);
  }
  k.slab(m.cedar, x - 0.16, x + 0.16, hub + 0.5, hub + 0.82, z - 2.5, z + 2.5);
  k.rod(m.cedar, [x, hub, z - 2.35], [x, hub, z + 2.9], 0.14, 12);
  // The wheel: two rims with treads between them, and eight spokes.
  for (const s of signs) {
    k.add(m.cedar, new THREE.TorusGeometry(1.5, 0.09, 8, 40).translate(x, hub, z + s * 0.42), false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      k.rod(m.cedar, [x, hub, z + s * 0.42], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + s * 0.42], 0.055, 6);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    k.rod(m.cedar, [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z - 0.5], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + 0.5], 0.05, 5);
  }
  for (const e of signs) k.rod(m.cedar, [x, hub, z + 2.9], [x + e * 0.75, hub, z + 2.9], 0.06, 6);
  // Rope round the axle, and a bucket above the water.
  for (let i = 0; i < 7; i++) k.add(m.rope, new THREE.TorusGeometry(0.18, 0.05, 6, 16).translate(x, hub, z + 0.8 + i * 0.1), false);
  k.add(m.rope, ropeGeometry(8, 4, 3).applyMatrix4(link([x + 0.2, y + 2.6, z + 0.75], [x + 0.2, hub, z + 0.85], 0.045)), false);
  k.lathe(m.cedar, x + 0.2, y + 1.7, z + 0.75, [[0.001, 0], [0.3, 0], [0.38, 0.62], [0.33, 0.62], [0.27, 0.06], [0.001, 0.06]], 16);
  for (const h of [0.12, 0.46]) k.add(m.bronze, new THREE.TorusGeometry(0.33 + h * 0.08, 0.025, 5, 20).rotateX(Math.PI / 2).translate(x + 0.2, y + 1.7 + h, z + 0.75), false);
  k.add(m.bronze, new THREE.TorusGeometry(0.34, 0.025, 6, 16, Math.PI).translate(x + 0.2, y + 2.3, z + 0.75), false);
  // Subterranean Bor HaGolah cistern chamber directly beneath the draw-wheel curb (Middos 5:4, Eruvin 104b).
  // Kept strictly below the Azarah floor slab so exterior views stay clean with zero z-fighting.
  w.about('bor_hagolah_cisterns', () => {
    const [cx0, cx1, cz0, cz1] = [x - 5.2, x + 5.2, z - 5.2, z + 5.2];
    const [floorY, waterY, springY, crownY] = [1.2, 4.6, 7.0, 10.2];
    const vaultMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    vaultMat.name = 'moked-tunnel-golah-cistern';
    vaultMat.vertexColors = true;
    vaultMat.emissive = new THREE.Color('#2c444c');
    vaultMat.emissiveIntensity = 0.34;
    vaultMat.defines = { ...vaultMat.defines, TB_NO_POINT_LIGHTS: '' };
    vaultMat.side = THREE.FrontSide;
    w.ownMaterial(vaultMat);
    const bakeCistern = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      const pos = geo.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const aqua = py < waterY + 2.6 ? smoothstep(waterY + 2.6 - py, 0, 2.6) * 0.24 : 0;
        const base = 0.68 - smoothstep(py, springY, crownY) * 0.14;
        cols[i * 3] = Math.max(0.38, base * 0.92 - aqua * 0.16);
        cols[i * 3 + 1] = Math.min(1.06, base * 0.98 + aqua * 0.16);
        cols[i * 3 + 2] = Math.min(1.16, base * 1.02 + aqua * 0.38);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return geo;
    };
    const cisternGeos: THREE.BufferGeometry[] = [];
    const pushBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1));
      const ni = g.index ? g.toNonIndexed() : g;
      if (ni !== g) g.dispose();
      cisternGeos.push(bakeCistern(ni));
    };
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY - 0.4, floorY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx0 - 0.5, cx0, floorY, springY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx1, cx1 + 0.5, floorY, springY, cz0 - 0.5, cz1 + 0.5);
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY, crownY, cz0 - 0.5, cz0);
    pushBox(cx0 - 0.5, cx1 + 0.5, floorY, crownY, cz1, cz1 + 0.5);
    // Barrel vault shell over the cistern
    const half = (cx1 - cx0) / 2;
    const rise = crownY - springY;
    const shell = new THREE.Shape();
    shell.moveTo(-(half + 0.5), 0);
    shell.lineTo(-(half + 0.5), rise + 0.5);
    shell.lineTo(half + 0.5, rise + 0.5);
    shell.lineTo(half + 0.5, 0);
    shell.lineTo(half, 0);
    for (let i = 0; i <= 14; i++) {
      const ang = (i / 14) * Math.PI;
      shell.lineTo(Math.cos(ang) * half, Math.sin(ang) * rise);
    }
    shell.closePath();
    const vRaw = new THREE.ExtrudeGeometry(shell, { depth: cz1 - cz0, bevelEnabled: false, curveSegments: 14 }).translate(x, springY, cz0);
    const vGeo = vRaw.index ? vRaw.toNonIndexed() : vRaw;
    if (vGeo !== vRaw) vRaw.dispose();
    cisternGeos.push(bakeCistern(vGeo));
    // Vertical stone well shaft descending from beneath the Azarah curb into the vaulted cavern.
    const shaftRaw = new THREE.CylinderGeometry(1.48, 1.56, y - 0.4 - (crownY - 0.4), 16, 1, true).translate(x, mid(crownY - 0.4, y - 0.4), z);
    const shaftGeo = shaftRaw.index ? shaftRaw.toNonIndexed() : shaftRaw;
    if (shaftGeo !== shaftRaw) shaftRaw.dispose();
    cisternGeos.push(bakeCistern(shaftGeo));
    // Connecting Amas HaMayim feeder conduit running inward toward Bor HaGadol
    const dir = z > 0 ? -1 : 1;
    const cRaw = new THREE.CylinderGeometry(0.42, 0.42, 4.0, 10).rotateX(Math.PI / 2).translate(x, floorY + 2.8, z + dir * 7.0);
    const cGeo = cRaw.index ? cRaw.toNonIndexed() : cRaw;
    if (cGeo !== cRaw) cRaw.dispose();
    cisternGeos.push(bakeCistern(cGeo));
    const merged = mergeGeometries(cisternGeos, false)!;
    for (const g of cisternGeos) g.dispose();
    const cisternMesh = new THREE.Mesh(merged, vaultMat);
    cisternMesh.name = 'moked-tunnel-bor-hagolah-stone';
    cisternMesh.castShadow = false;
    cisternMesh.receiveShadow = false;
    tagSource(cisternMesh, 'bor_hagolah_cisterns');
    w.solids.add(cisternMesh);
    // Single upward-facing turquoise water plane at cistern pool level.
    const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0 - 0.1, cz1 - cz0 - 0.1).rotateX(-Math.PI / 2).translate(x, waterY, z), water);
    poolWater.name = 'moked-mikveh-golah-water';
    poolWater.castShadow = false;
    tagSource(poolWater, 'bor_hagolah_cisterns');
    w.solids.add(poolWater);
  });
}

/** Where Beis HaMoked stands: half within the Azarah and half outside, at the westernmost of the northern gates. */
export const MOKED = { x: -80, x0: -92, x1: -68, outer: 79.4, inner: 57 } as const;

/** Build the navigable 3-flight Mesibah and underground Beis HaTevilah chamber beneath Beis HaMoked (Middos 1:9, Tamid 1:1). */
function mokedUndergroundPassage(w: Workshop, floor: number): void {
  const { kit: k, m } = w;
  w.about('moked_mikveh_tunnel', () => {
    const stepMat = m.shish;
    const lampMat = EMBERS;
    const [tadiX, tadiZ] = HERODIAN_AMOS.tadi;
    const lampPos: [number, number, number][] = [
      [-90.8, -5.2, -79], [-87.6, -5.2, -79],
      [-90.8, -5.2, -83.5], [-87.6, -5.2, -83.5],
      [-90.8, -5.2, -88], [-87.6, -5.2, -88],
      [-90.8, -5.2, -92.5], [-87.6, -5.2, -92.5],
      [-107.7, -5.3, -99.0], [-96.3, -5.3, -94.0],
      [-102.2, -5.0, -105.72], [-104.5, -5.2, -107.8],
      // Tadi northern exit tunnel lamp positions for even baked warm limestone glow.
      [-89.2, -5.2, -120], [-89.2, -5.2, -152], [-89.2, -5.2, -184], [-89.2, -5.2, -216],
      [-60, -5.2, -247.8], [-28, -5.2, -247.8], [tadiX, -5.2, -280], [tadiX, -5.2, -340],
      [tadiX, -5.2, -400], [tadiX, -5.2, -456],
    ];
    const bakeMoked = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      const pos = geo.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        let warm = 0;
        for (const [lx, ly, lz] of lampPos) {
          const d2 = (px - lx) ** 2 + (py - ly) ** 2 + (pz - lz) ** 2;
          warm = Math.max(warm, Math.exp(-d2 / 26));
        }
        const hearthD2 = (px + 98.5) ** 2 + (py + 8.0) ** 2 + (pz + 103.2) ** 2;
        const hearth = Math.exp(-hearthD2 / 30);
        const mikvehDist = Math.hypot(px + 104.0, pz + 99.0);
        const aqua = py < -6.2 ? Math.exp(-(Math.max(0, mikvehDist - 2.6) ** 2) / 9) * smoothstep(-py, 6.2, 8.6) : 0;
        const crownCool = smoothstep(py, -5.0, -2.1) * 0.14;
        const base = 0.72 - crownCool;
        cols[i * 3] = Math.min(1.28, base + warm * 0.48 + hearth * 0.52 - aqua * 0.14);
        cols[i * 3 + 1] = Math.min(1.10, base * 0.96 + warm * 0.31 + hearth * 0.28 + aqua * 0.18);
        cols[i * 3 + 2] = Math.min(1.08, Math.max(0.46, base * 0.90 + warm * 0.08 + hearth * 0.04 + aqua * 0.32));
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return geo;
    };
    const wallMat = copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial);
    wallMat.name = 'moked-tunnel-warm-stone';
    wallMat.vertexColors = true;
    wallMat.emissive = new THREE.Color('#784b26');
    wallMat.emissiveIntensity = 0.42;
    wallMat.defines = { ...wallMat.defines, TB_NO_POINT_LIGHTS: '' };
    wallMat.side = THREE.FrontSide;
    w.ownMaterial(wallMat);
    const warmSlab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1));
      k.add(wallMat, bakeMoked(g), true);
    };
    const warmVault = (axis: 'z' | 'x', u0: number, u1: number, c0: number, c1: number, springY: number, crownY: number, seg = 16): void => {
      const half = (c1 - c0) / 2;
      const center = (c0 + c1) / 2;
      const rise = crownY - springY;
      const thick = 0.5;
      const outer = new THREE.Shape();
      outer.moveTo(-(half + thick), 0);
      outer.lineTo(-(half + thick), rise + thick);
      outer.lineTo(half + thick, rise + thick);
      outer.lineTo(half + thick, 0);
      outer.lineTo(half, 0);
      for (let i = 0; i <= seg; i++) {
        const ang = (i / seg) * Math.PI;
        outer.lineTo(Math.cos(ang) * half, Math.sin(ang) * rise);
      }
      outer.closePath();
      const geo = new THREE.ExtrudeGeometry(outer, { depth: u1 - u0, bevelEnabled: false, curveSegments: seg });
      if (axis === 'z') geo.translate(center, springY, u0);
      else {
        geo.rotateY(Math.PI / 2);
        geo.translate(u0, springY, center);
      }
      k.add(wallMat, bakeMoked(geo), true);
    };
    const lampGlows: THREE.BufferGeometry[] = [];
    const addLamp = (lx: number, ly: number, lz: number, yaw = 0): void => {
      // Bronze wall bracket + shallow pinched oil bowl + upright glowing wick + soot halo (zero PointLights).
      const ox = Math.sin(yaw) * 0.14;
      const oz = Math.cos(yaw) * 0.14;
      k.slab(m.dark, lx - ox * 1.15 - Math.abs(oz) * 0.24 - 0.04, lx - ox * 1.15 + Math.abs(oz) * 0.24 + 0.04,
        ly + 0.18, ly + 0.92, lz - oz * 1.15 - Math.abs(ox) * 0.24 - 0.04, lz - oz * 1.15 + Math.abs(ox) * 0.24 + 0.04);
      k.slab(m.bronze, lx - 0.09, lx + 0.09, ly - 0.28, ly, lz - 0.09, lz + 0.09);
      k.slab(m.bronze, lx - 0.2, lx + 0.2, ly - 0.04, ly + 0.05, lz - 0.2, lz + 0.2);
      k.add(m.bronze, new THREE.CylinderGeometry(0.18, 0.11, 0.12, 10).scale(1, 1, 1.28).rotateY(yaw).translate(lx + ox * 0.45, ly + 0.09, lz + oz * 0.45), false);
      k.add(lampMat, new THREE.ConeGeometry(0.052, 0.19, 8).translate(lx + ox * 0.95, ly + 0.22, lz + oz * 0.95), false);
      lampGlows.push(glowDisc(2.25, 0.5).rotateY(yaw).translate(lx, ly + 0.14, lz));
    };

    // Flight 1 (S -> N): x ∈ [-88.8, -86.2], z ∈ [-76.7, -71.75], y: 16.05 -> 12.45 (9 treads, 0.55 x 0.40).
    // Inset tread X faces by 0.04 amos from the shaft walls and cap tread depth at 0.40 so zero coplanar faces z-fight.
    const deckUnder = floor - 0.82;
    for (let i = 0; i < 9; i++) {
      const z1 = -71.75 - i * 0.55;
      const z0 = z1 - 0.55;
      const yTop = floor + 0.05 - (i + 1) * 0.4;
      k.slab(stepMat, -88.76, -86.24, yTop - 0.40, yTop, z0, z1);
    }
    // Shaft walls framing Flight 1 strictly below the Moked deck (y <= deckUnder) and offset from cutout reveals.
    warmSlab(-89.24, -88.84, 11.8, deckUnder, -76.76, -71.75);
    warmSlab(-86.16, -85.76, 11.8, deckUnder, -76.76, -71.75);
    warmSlab(-88.84, -86.16, 11.8, deckUnder, -71.71, -71.31);

    // Landing 1: x ∈ [-88.8, -86.2], z ∈ [-79.0, -76.7], floor 12.45; open into the NW stairwell.
    k.slab(stepMat, -88.76, -86.24, 11.9, 12.45, -78.96, -76.71);
    warmSlab(-88.8, MOKED_TURN.holes[1][1], floor, MOKED_TURN.soffit, -79.4, -79.01);
    warmSlab(-89.24, -88.84, 11.9, deckUnder, -79.2, -76.78);
    warmSlab(-88.84, -70.0, 11.9, deckUnder, -79.44, -79.04); // north perimeter backing

    // Flight 2 (W -> E): x ∈ [-86.2, -73.0], z ∈ [-79.0, -76.4], y: 12.45 -> 2.85 (24 treads, 0.55 x 0.40).
    for (let i = 0; i < 24; i++) {
      const x0 = -86.2 + i * 0.55;
      const x1 = x0 + 0.55;
      const yTop = 12.45 - (i + 1) * 0.4;
      k.slab(stepMat, x0, x1, yTop - 0.40, yTop, -78.96, -76.44);
      if (i < MOKED_TURN.openTreads) continue;
      // Keep 4.4 amos above even the uphill edge of the continuous walking slope.
      const ceilLo = Math.max(yTop + 4.8, 15.2 - (i / 24) * 6.4);
      warmSlab(x0, x1, ceilLo, Math.min(ceilLo + 0.4, deckUnder), -78.94, -76.46);
    }
    warmSlab(-86.2, -73.0, 2.2, deckUnder, -76.42, -76.22); // south wall separating Flight 2 from Flight 3 (open east of -73.0 for Landing 2!)

    // Landing 2: x ∈ [-73.0, -70.4], z ∈ [-79.0, -73.6] (full turn to Flight 3), floor 2.85, ceiling 9.0.
    k.slab(stepMat, -72.98, -70.44, 2.2, 2.85, -78.96, -73.64);
    warmSlab(-70.4, -70.0, -9.0, 9.6, -79.2, -73.4);
    warmSlab(-72.96, -70.44, 8.8, 9.35, -78.96, -73.64);

    // Flight 3 (E -> W): x ∈ [-88.4, -73.0], z ∈ [-76.2, -73.6], y: 2.85 -> -8.55 (28 treads, 0.55 x 0.407).
    for (let i = 0; i < 28; i++) {
      const x1 = -73.0 - i * 0.55;
      const x0 = x1 - 0.55;
      const yTop = 2.85 - (i + 1) * (11.4 / 28);
      k.slab(stepMat, x0, x1, yTop - 0.41, yTop, -76.16, -73.64);
      const ceilLo = 8.95 - (i / 28) * 11.15;
      warmSlab(x0, x1, ceilLo, ceilLo + 0.42, -76.14, -73.66);
    }
    warmSlab(-91.2, -70.4, -9.2, 9.0, -73.62, -73.22); // south backing wall for Flight 3

    // Landing 3: x ∈ [-91.0, -88.4], z ∈ [-76.2, -73.6], floor -8.55, ceiling -2.2.
    k.slab(stepMat, -90.96, -88.42, -9.15, -8.55, -76.16, -73.64);
    warmSlab(-91.5, -91.02, -9.15, -2.0, -76.5, -73.4);
    warmSlab(-90.98, -87.42, -2.4, -1.85, -76.48, -73.66);

    // Winding Mesibah Corridor N: x ∈ [-91.0, -87.4], z ∈ [-96.0, -76.2], floor -8.55, crown -2.2 (strictly below -2.0 esplanade).
    k.slab(stepMat, -91.0, -87.4, -9.15, -8.55, -96.0, -76.2);
    warmSlab(-91.5, -91.0, -9.15, -4.0, -96.0, -76.2);
    warmSlab(-87.4, -86.9, -9.15, -4.0, -99.6, -76.2);
    warmVault('z', -96.0, -76.2, -91.0, -87.4, -4.2, -2.2, 14);
    // 4 pairs of bronze wall oil-lamps ("ve-haneiros dolkim mi-kan u-mi-kan").
    for (const lz of [-79, -83.5, -88, -92.5]) {
      addLamp(-90.8, -5.2, lz, Math.PI / 2);
      addLamp(-87.6, -5.2, lz, -Math.PI / 2);
    }

    // Winding Mesibah L-Turn W: x ∈ [-98.0, -87.4], z ∈ [-99.6, -96.0], floor -8.55, crown -2.2.
    // Leave x ∈ [-91.0, -87.4] open northward to connect directly into the northern Sha'ar Tadi exit tunnel!
    k.slab(stepMat, -98.0, -87.4, -9.15, -8.55, -99.6, -96.0);
    warmSlab(-96.0, -91.0, -9.15, -4.0, -100.1, -99.6);
    warmSlab(-87.4, -86.9, -9.15, -4.0, -100.1, -99.6);
    warmSlab(-96.0, -91.0, -9.15, -4.0, -96.0, -95.5);
    warmVault('x', -96.0, -87.4, -99.6, -96.0, -4.2, -2.2, 14);
    // Flat corner vault cap over the N/W bend junction so zero gap appears overhead.
    warmSlab(-91.2, -87.2, -2.4, -1.9, -99.8, -95.8);

    // Northern Sha'ar Tadi subterranean exit tunnel extending from the Mesibah bend northward under the esplanade (Middos 1:9, 2:3).
    w.about('moked_tadi_tunnel', () => {
      const bendZ = -246.0;
      const tEndZ = tadiZ + 2.0;
      // North leg: x ∈ [-91.0, -87.4], z ∈ [bendZ, -99.6], floor -8.55, crown -2.2
      k.slab(stepMat, -91.0, -87.4, -9.15, -8.55, bendZ - 3.6, -99.6);
      warmSlab(-91.5, -91.0, -9.15, -4.0, bendZ - 4.1, -99.6);
      warmSlab(-87.4, -86.9, -9.15, -4.0, bendZ, -99.6);
      warmVault('z', bendZ, -99.6, -91.0, -87.4, -4.2, -2.2, 10);
      // East leg aligned to HERODIAN_AMOS.tadi[0] (x ≈ 0): z ∈ [bendZ - 3.6, bendZ]
      k.slab(stepMat, -87.4, tadiX + 1.8, -9.15, -8.55, bendZ - 3.6, bendZ);
      warmSlab(-87.4, tadiX - 1.8, -9.15, -4.0, bendZ - 4.1, bendZ - 3.6);
      warmSlab(-87.4, tadiX + 2.3, -9.15, -4.0, bendZ, bendZ + 0.5);
      warmSlab(tadiX + 1.8, tadiX + 2.3, -9.15, -4.0, bendZ - 4.1, bendZ + 0.5);
      warmVault('x', -87.4, tadiX + 1.8, bendZ - 3.6, bendZ, -4.2, -2.2, 10);
      // Corner caps at both bends
      warmSlab(-91.2, -87.2, -2.4, -1.9, bendZ - 3.8, bendZ + 0.2);
      warmSlab(tadiX - 2.0, tadiX + 2.0, -2.4, -1.9, bendZ - 3.8, bendZ + 0.2);
      // Final northern exit corridor reaching beneath Sha'ar Tadi (x ∈ [tadiX - 1.8, tadiX + 1.8], z ∈ [tEndZ, bendZ - 3.6]).
      k.slab(stepMat, tadiX - 1.8, tadiX + 1.8, -9.15, -8.55, tEndZ, bendZ - 3.6);
      warmSlab(tadiX - 2.3, tadiX - 1.8, -9.15, -4.0, tEndZ, bendZ - 3.6);
      warmSlab(tadiX + 1.8, tadiX + 2.3, -9.15, -4.0, tEndZ, bendZ - 3.6);
      warmVault('z', tEndZ, bendZ - 3.6, tadiX - 1.8, tadiX + 1.8, -4.2, -2.2, 10);
      // Rising exit steps beneath Sha'ar Tadi + leaning two-stone Tadi lintel motif (Middos 2:3).
      for (let i = 0; i < 8; i++) {
        const sz1 = tEndZ + 8.0 - i * 0.9;
        const sy = -8.55 + (i + 1) * 0.65;
        k.slab(stepMat, tadiX - 1.8, tadiX + 1.8, -9.15, sy, sz1 - 0.9, sz1);
      }
      for (const s of signs) {
        const slab = new THREE.BoxGeometry(2.5, 0.55, 0.7).rotateZ(-s * 0.58).translate(tadiX + s * 0.95, -3.2, tEndZ + 0.35);
        k.add(wallMat, bakeMoked(slab), true);
      }
      // Subtle baked oil-lamp sconces along the northern Tadi tunnel (zero PointLights).
      for (const lz of [-120, -152, -184, -216]) addLamp(-90.75, -5.2, lz, Math.PI / 2);
      for (const lx of [-60, -28]) addLamp(lx, -5.2, bendZ - 0.25, Math.PI);
      for (const lz of [-280, -340, -400, -456]) addLamp(tadiX - 1.55, -5.2, lz, Math.PI / 2);
    });

    // Beis HaTevilah Chamber: x ∈ [-108.0, -96.0], z ∈ [-106.0, -92.0], floor -8.55, vault crown -2.1.
    w.about('sheni_beis_hatevilah', () => {
      // Chamber perimeter walls (east wall leaves L-turn opening at z ∈ [-99.6, -96.0]).
      warmSlab(-108.5, -108.0, -11.2, -2.0, -106.5, -91.5);
      // Split north chamber wall around the recessed Beis HaKisei doorway (x ∈ [-106.0, -103.0], y ∈ [-8.55, -3.55]).
      warmSlab(-108.5, -106.0, -11.2, -2.0, -106.5, -106.0);
      warmSlab(-103.0, -95.5, -11.2, -2.0, -106.5, -106.0);
      warmSlab(-106.0, -103.0, -3.55, -2.0, -106.5, -106.0);
      warmSlab(-108.5, -95.5, -11.2, -2.0, -92.0, -91.5);
      warmSlab(-96.0, -95.5, -11.2, -2.0, -106.0, -99.6);
      warmSlab(-96.0, -95.5, -11.2, -2.0, -96.0, -92.0);
      warmVault('z', -106.0, -92.0, -108.0, -96.0, -4.8, -2.1, 18);

      // Floor pierced around sunken Mikveh basin [-106.5, -101.5] × [-101.5, -96.5].
      pierced(k, stepMat, [-108.0, -96.0, -106.0, -92.0], -9.15, -8.55, [[-106.5, -101.5, -101.5, -96.5]]);
      // Sunken Mikveh basin bed (-10.55), side walls, coping rim, 4 descending marble steps on east edge.
      k.slab(m.shish, -106.7, -101.3, -11.0, -10.55, -101.7, -96.3);
      k.slab(m.shish, -106.8, -106.5, -10.55, -8.45, -101.8, -96.2);
      k.slab(m.shish, -101.5, -101.2, -10.55, -8.45, -101.8, -96.2);
      k.slab(m.shish, -106.8, -101.2, -10.55, -8.45, -101.8, -101.5);
      k.slab(m.shish, -106.8, -101.2, -10.55, -8.45, -96.5, -96.2);
      for (let i = 0; i < 4; i++) {
        const sx1 = -101.5 - i * 0.5;
        const sx0 = sx1 - 0.5;
        const sy = -8.55 - (i + 1) * 0.48;
        k.slab(m.shish, sx0, sx1, -10.55, sy, -100.5, -97.5);
      }
      // Animated Mikveh water surface at y = -8.75 (FrontSide upward quad, TB_NO_POINT_LIGHTS).
      const mikvehMat = createPropheticWaterMaterial({
        mapping: 'world',
        scale: [5.0, 5.0],
        flow: [0.01, 0.02],
        ripple: 0.1,
        foam: 0,
        clarity: 0.8,
        deepColor: '#1a5a6a',
        shallowColor: '#6abed0',
        doubleSide: false,
        noPointLights: true,
        floorColor: '#273539',
      });
      w.ownMaterial(mikvehMat);
      w.addUpdate(mikvehMat);
      const mikvehWater = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0).rotateX(-Math.PI / 2).translate(-104.0, -8.75, -99.0), mikvehMat);
      mikvehWater.name = 'moked-mikveh-water';
      mikvehWater.castShadow = false;
      mikvehWater.renderOrder = 4;
      tagSource(mikvehWater, 'sheni_beis_hatevilah');
      w.solids.add(mikvehWater);

      // Warming hearth (Medurah, Tamid 1:1) at (-98.5, -8.55, -103.2): 2 coursed wedge-stone rings, ash pit, angular coals & charred logs (-1 draw call, zero PointLights).
      const hx = -98.5, hy = -8.55, hz = -103.2;
      k.add(wallMat, bakeMoked(new THREE.CylinderGeometry(1.06, 1.06, 0.47, 14).translate(hx, hy + 0.235, hz)), true);
      for (let course = 0; course < 2; course++) {
        const count = course === 0 ? 12 : 11;
        const ch = course === 0 ? 0.46 : 0.44;
        const cy = hy + (course === 0 ? 0.23 : 0.68);
        const phase = course * 0.27;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * TAU + phase;
          const jitterR = 1.18 + Math.sin(i * 5.7 + course * 3.1) * 0.04;
          const jitterH = ch + Math.cos(i * 4.3 + course * 2.3) * 0.03;
          const stoneW = 0.56 + Math.sin(i * 2.9 + course) * 0.04;
          const block = new THREE.BoxGeometry(0.42, jitterH, stoneW)
            .rotateY(-ang)
            .translate(hx + Math.cos(ang) * jitterR, cy + Math.sin(i * 3.7) * 0.015, hz + Math.sin(ang) * jitterR);
          k.add(wallMat, bakeMoked(block), true);
        }
      }
      // Merged angular glowing coal bed + 4 crossed charred olive/cedar logs radiating inward.
      const coalGeos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 14; i++) {
        const r = i === 0 ? 0.04 : 0.16 + ((i * 0.19) % 0.62);
        const a = i * 2.39996; // golden angle scatter
        const s = i < 4 ? 0.22 : 0.13 + ((i * 0.07) % 0.1);
        const raw = new THREE.IcosahedronGeometry(s, 0)
          .scale(1.15, 0.55 + (i % 3) * 0.12, 0.9)
          .rotateX(i * 0.7)
          .rotateY(a)
          .translate(hx + Math.cos(a) * r, hy + 0.54 + (1 - r) * 0.1, hz + Math.sin(a) * r);
        const g = raw.index ? raw.toNonIndexed() : raw;
        coalGeos.push(g);
      }
      const medurahEmbers = new THREE.Mesh(mergeGeometries(coalGeos, false)!, EMBERS);
      for (const g of coalGeos) g.dispose();
      medurahEmbers.name = 'moked-medurah-embers';
      medurahEmbers.castShadow = false;
      tagSource(medurahEmbers, 'sheni_beis_hatevilah');
      w.solids.add(medurahEmbers);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + 0.35 + (i % 2) * 0.18;
        const log = new THREE.CylinderGeometry(0.068, 0.088, 1.48, 7)
          .rotateZ(Math.PI / 2 - 0.18)
          .rotateY(a)
          .translate(hx + Math.cos(a) * 0.18, hy + 0.68 + (i % 2) * 0.05, hz + Math.sin(a) * 0.18);
        k.add(m.dark, log, false);
      }
      // Soft rising ember/heat halo merged into moked-tunnel-lamp-glows (-1 draw call).
      lampGlows.push(glowDisc(3.6, 0.46).rotateX(-Math.PI / 2).translate(hx, hy + 0.08, hz));
      lampGlows.push(glowDisc(1.85, 0.52).translate(hx, hy + 1.02, hz));
      lampGlows.push(glowDisc(1.85, 0.52).rotateY(Math.PI / 2).translate(hx, hy + 1.02, hz));

      // Respectful private facility alcove (Beis HaKisei, Middos 1:9, Tamid 1:1): dressed stone jambs, sill, lintel,
      // closed cedar privacy door ("found locked, someone was inside; open, no one was inside"), and recessed stone chamber behind.
      k.slab(m.shish, -106.4, -106.0, -8.55, -3.9, -106.0, -105.2);
      k.slab(m.shish, -103.0, -102.6, -8.55, -3.9, -106.0, -105.2);
      k.slab(m.shish, -106.4, -102.6, -8.55, -8.38, -106.0, -105.1);
      k.slab(m.shish, -106.4, -102.6, -3.9, -3.55, -106.0, -105.2);
      k.slab(m.cedar, -106.0, -103.0, -8.55, -3.9, -105.5, -105.35);
      k.slab(m.dark, -104.53, -104.47, -8.38, -3.9, -105.35, -105.32);
      k.slab(m.bronze, -105.95, -105.35, -4.65, -4.51, -105.35, -105.28);
      k.slab(m.bronze, -105.95, -105.35, -7.75, -7.61, -105.35, -105.28);
      k.slab(m.bronze, -103.55, -103.32, -6.15, -5.92, -105.35, -105.25);
      // Hollow recessed stone chamber behind the privacy door (zero crude detail, dignified architectural alcove).
      k.slab(stepMat, -106.0, -103.0, -9.05, -8.55, -109.6, -106.0);
      warmSlab(-106.5, -106.0, -9.05, -4.2, -110.1, -106.0);
      warmSlab(-103.0, -102.5, -9.05, -4.2, -110.1, -106.0);
      warmSlab(-106.5, -102.5, -9.05, -2.5, -110.1, -109.6);
      warmVault('z', -109.6, -106.0, -106.0, -103.0, -4.4, -2.6, 10);
      addLamp(-102.2, -5.0, -105.72, 0);

      // Chamber sconces.
      addLamp(-107.7, -5.3, -99.0, Math.PI / 2);
      addLamp(-96.3, -5.3, -94.0, -Math.PI / 2);
    });
    if (lampGlows.length) {
      const mergedGlow = mergeGeometries(lampGlows, false)!;
      for (const g of lampGlows) g.dispose();
      const glowMesh = new THREE.Mesh(mergedGlow, GLOW);
      glowMesh.raycast = () => undefined;
      glowMesh.name = 'moked-tunnel-lamp-glows';
      w.solids.add(glowMesh);
    }
  });
}

/**
 * Beis HaMoked, the great domed chamber of the fire, where the elders of the watch slept on ledges of stone and the young Kohanim on the floor. Four small
 * chambers open into it, and a row of stones marks where the holy half ends. Middos 1:6-9, Tamid 1:1.
 */
export function beisHaMoked(w: Workshop, wall: number, floor: number): void {
  const { kit: k, m } = w;
  const { x, x0, x1 } = MOKED;
  const [z0, z1] = [-MOKED.outer, -MOKED.inner];
  const [t, top] = [2.2, 50];
  const f = new Face(k, [x, floor, z1], SOUTH);
  const gate: Bay = { c: 0, r: 5, spring: 13 };
  // The NW stairwell turns beneath the north wall (Middos 1:6, 1:9).
  const [a, b, c, d] = [x0 + t, x1 - t, z0 + t, z1 - t];
  const y = floor + 0.05;
  const stairX = -87.5;
  const stairEnd = -71.75;
  const stairHoles = MOKED_TURN.holes;
  // The place of the keys, an amah by an amah, west of the hearth. Middos 1:8-9. Deepened to floor - 1.25 so hanging keys clear cleanly.
  const [keyX, keyZ, pit] = [-84, -68.8, floor - 1.25];
  const deck = (mat: THREE.Material, west: number, east: number, north: number, south: number, lo: number, hi: number): void => {
    pierced(k, mat, [west, east, north, south], lo, hi, [...stairHoles, [keyX - 0.5, keyX + 0.5, keyZ - 0.5, keyZ + 0.5]]);
  };
  // Thin Moked deck slab (15.2..16.0) + hollow perimeter skirts so the 3 descending underground flights stay unobstructed!
  // Lower the interior sub-deck by 0.36 amah so the paving slab is 0.41 amah thick with zero distance z-fighting.
  const mokedSub = floor - 0.36;
  pierced(k, m.limestone, [x0, x1, z0, z1], 15.2, floor, [...stairHoles, [keyX - 0.5, keyX + 0.5, keyZ - 0.5, keyZ + 0.5], [a, b, c, d], [x - 5, x + 5, z1 - t, z1]]);
  deck(m.limestone, a, b, c, d, 15.2, mokedSub);
  k.slab(m.limestone, x - 5, x + 5, 15.2, mokedSub, z1 - t, z1);
  k.slab(m.limestone, x0, x1, 0, 15.2, z1 - 0.8, z1);
  k.slab(m.limestone, x0, x0 + 0.8, 0, 15.2, z0, z1);
  k.slab(m.limestone, x1 - 0.8, x1, 0, 15.2, z0, z1);
  k.slab(m.limestone, x0, x1, 0, 15.2, z0, z0 + 0.4);
  deck(m.pave, a, b, c, d, mokedSub, y);
  // Keep bottom of the key pit sealed cleanly and line all 4 recessed inner walls in dark stone.
  k.slab(m.limestone, keyX - 0.55, keyX + 0.55, pit - 0.15, pit, keyZ - 0.55, keyZ + 0.55);
  k.slab(m.dark, keyX - 0.54, keyX - 0.5, pit, y - 0.02, keyZ - 0.54, keyZ + 0.54);
  k.slab(m.dark, keyX + 0.5, keyX + 0.54, pit, y - 0.02, keyZ - 0.54, keyZ + 0.54);
  k.slab(m.dark, keyX - 0.5, keyX + 0.5, pit, y - 0.02, keyZ - 0.54, keyZ - 0.5);
  k.slab(m.dark, keyX - 0.5, keyX + 0.5, pit, y - 0.02, keyZ + 0.5, keyZ + 0.54);
  // Stone curb balustrade guarding the east and north sides of the stairwell cutout.
  k.slab(m.shish, -86.2, -85.95, y, y + 1.6, -76.15, -71.75);
  k.slab(m.shish, -86.2, -85.45, y, y + 1.6, -76.4, -76.15);
  k.slab(m.shish, -85, stairHoles[1][1], y, y + 1.6, -76.4, -76.15);
  mokedUndergroundPassage(w, floor);
  k.wall(m.limestone, 'x', x0, x1, z0, z0 + t, floor, top,
    [{ a: stairHoles[0][0], b: stairHoles[1][1], y0: floor, y1: MOKED_TURN.soffit }]);
  for (const [sa, sb] of [[x0, x0 + t], [x1 - t, x1]] as const) k.slab(m.limestone, sa, sb, floor, top, z0 + t, z1 - t);
  f.cut(m.limestone, archedOutline(-12, 12, 0, top - floor, [gate]), -t, 0, 10);
  f.cut(m.shish, archRing(0, gate.spring, 5, 6.1), 0, 0.35, 12);
  for (const s of signs) {
    f.box(m.shish, s * 5.55 - 0.55, s * 5.55 + 0.55, 0, gate.spring, 0, 0.35);
    f.box(m.shish, s * 5.55 - 0.75, s * 5.55 + 0.75, gate.spring - 0.6, gate.spring, 0, 0.55);
    for (const [z, dz] of [[z1, 0.35], [z0, -0.35]] as const) k.slab(m.shish, x + s * 11 - 1, x + s * 11 + 1, z === z1 ? floor : 0, top - 1.4, Math.min(z, z + dz), Math.max(z, z + dz));
  }

  k.slab(m.pave, x - 5, x + 5, mokedSub, floor + 0.05, z1 - t, z1);
  // Southern inspection wicket (Pishpesh, Middos 1:7) embedded inside the east open cedar leaf along Z (facing inward -X).
  const px0 = x + 4.71;
  const px1 = x + 5.04;
  k.slab(m.cedar, px0, px1, y + 0.05, y + 5.2, z1 - t - 3.6, z1 - t - 1.6);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 0.05, y + 5.3, z1 - t - 3.7, z1 - t - 3.6);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 0.05, y + 5.3, z1 - t - 1.6, z1 - t - 1.5);
  k.slab(m.gold, px0 - 0.04, px1 + 0.02, y + 5.2, y + 5.38, z1 - t - 3.7, z1 - t - 1.5);
  k.add(m.bronze, new THREE.TorusGeometry(0.14, 0.03, 6, 14).rotateY(Math.PI / 2).translate(px0 - 0.07, y + 2.4, z1 - t - 1.95), false);
  // R' Yehudah (Middos 1:7): prominent inset bronze-studded dawn-inspection wicket (Pishpesh) doorway with
  // carved stone threshold step & gilded latch framed directly inside the southern Beis HaMoked gate portal.
  w.variant('sheni-moked-pishpesh', false, () => {
    const pk = w.kit;
    const pZ0 = z1 - 1.04;
    const pZ1 = z1 - 0.72;
    const wx0 = x + 1.2;
    const wx1 = x + 3.8;
    const wy0 = y + 0.36;
    const wy1 = y + 5.16;
    // Closed eastern cedar portal leaf pierced around the dawn-inspection wicket (leaving west half of portal open).
    // The marble round the wicket covers the edges of its opening, which is 0.03 wider on each side.
    pk.wall(m.cedar, 'x', x + 0.05, x + 4.96, pZ0, pZ1, y + 0.04, y + 12.6, [{ a: wx0 - 0.03, b: wx1 + 0.03, y0: wy0 - 0.03, y1: wy1 + 0.03 }]);
    for (const hy of [0.55, 5.55, 9.0, 12.1]) pk.slab(m.gold, x + 0.05, x + 4.96, y + hy, y + hy + 0.24, pZ1, pZ1 + 0.08);
    // Carved pale-marble wicket jambs, stepped lintel hood, and proud stone threshold step on the Azarah side.
    pk.slab(m.shish, wx0 - 0.36, wx0, wy0, wy1 + 0.36, pZ0 - 0.10, pZ1 + 0.22);
    pk.slab(m.shish, wx1, wx1 + 0.36, wy0, wy1 + 0.36, pZ0 - 0.10, pZ1 + 0.22);
    pk.slab(m.shish, wx0 - 0.48, wx1 + 0.48, wy1, wy1 + 0.44, pZ0 - 0.14, pZ1 + 0.28);
    pk.slab(m.shish, wx0 - 0.46, wx1 + 0.46, y, wy0, pZ0 - 0.18, z1 + 0.56);
    pk.slab(m.marmora, wx0 - 0.50, wx1 + 0.50, wy0 - 0.08, wy0 + 0.02, pZ1 + 0.04, z1 + 0.62);
    // Inset bronze-studded cedar dawn-inspection wicket door + 4x4 bronze stud bosses + gilded latch & ring pull.
    pk.slab(m.cedar, wx0 + 0.04, wx1 - 0.04, wy0 + 0.02, wy1 - 0.04, pZ0 - 0.02, pZ1 - 0.12);
    for (const bx of [wx0 + 0.38, wx0 + 1.02, wx1 - 1.02, wx1 - 0.38]) {
      for (const by of [wy0 + 0.72, wy0 + 1.88, wy0 + 3.04, wy0 + 4.18]) {
        pk.sph(m.bronze, bx, by, pZ1 - 0.10, 0.085, 8);
      }
    }
    for (const hy of [wy0 + 0.35, wy1 - 0.55]) pk.slab(m.bronze, wx0 + 0.06, wx1 - 0.06, hy, hy + 0.18, pZ1 - 0.12, pZ1 - 0.04);
    pk.slab(m.gold, wx0 + 0.22, wx0 + 0.74, wy0 + 2.08, wy0 + 2.66, pZ1 - 0.12, pZ1 + 0.02);
    pk.slab(m.gold, wx0 + 0.30, wx0 + 0.96, wy0 + 2.30, wy0 + 2.44, pZ1 + 0.02, pZ1 + 0.10);
    pk.add(m.gold, new THREE.TorusGeometry(0.16, 0.036, 7, 16).translate(wx0 + 0.48, wy0 + 2.26, pZ1 + 0.12), false);
  });
  // The gate to the Chel in the north.
  const north = new Face(k, [x, 0.05, z0], NORTH);
  north.box(m.cedar, -4, 4, 0, 15, 0, 0.15);
  for (const hy of [1.2, 5, 8.8, 12.6]) north.box(m.bronze, -4, 4, hy, hy + 0.5, 0.15, 0.22);
  for (const s of signs) north.box(m.shish, s * 4.7 - 0.7, s * 4.7 + 0.7, 0, 15, 0, 0.5);
  north.box(m.shish, -6, 6, 15, 16.6, 0, 0.6);
  north.box(m.dark, -0.06, 0.06, 0, 15, 0.14, 0.17);
  // Hollow perimeter cornice ring (preserves open central oculus up into the interior Kipah stone dome).
  const belt = (y0: number, y1: number, dz: number): void => k.ring(m.shish, x0 + t, x1 - t, z0 + t, z1 - t, t + dz, y0, y1);
  belt(top - 1.4, top - 0.6, 0.4);
  belt(top - 0.6, top + 0.2, 0.85);
  const middle = mid(z0, z1);
  w.variant('moked-dome', true, () => {
    const dk = w.kit;
    dome(w, x, top + 0.2, middle, 10.2, 4.4, 9.6, 12);
    // 1. Pierced pendentive ring slab (y ∈ [48.2, 50.2]) with circular oculus rIn = 8.8.
    const pendShape = new THREE.Shape().moveTo(-9.8, -9.0).lineTo(9.8, -9.0).lineTo(9.8, 9.0).lineTo(-9.8, 9.0).closePath();
    const oculus = new THREE.Path().absarc(0, 0, 8.8, 0, TAU, true);
    pendShape.holes.push(oculus);
    dk.add(m.limestone, new THREE.ExtrudeGeometry(pendShape, { depth: 2.0, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(x, 48.2, middle), true);
    const corniceRing = new THREE.Shape().absarc(0, 0, 9.15, 0, TAU, false);
    // The ring stands 0.04 out of the pendentives above it.
    corniceRing.holes.push(new THREE.Path().absarc(0, 0, 8.76, 0, TAU, true));
    dk.add(m.shish, new THREE.ExtrudeGeometry(corniceRing, { depth: 0.4, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2).translate(x, 48.0, middle), true);
    // 2. Hollow inner drum (y ∈ [50.2, 54.6], r = 8.8) — reversed profile top->bottom gives inward FrontSide normals.
    dk.lathe(m.limestone, x, 0, middle, [[8.8, 54.6], [8.8, 50.2]], 28, false);
    for (let i = 0; i < 12; i++) {
      const ang = ((i + 0.5) / 12) * TAU;
      dk.add(m.dark, block(0.85, 2.0, 0.14, 0, 0, -8.72).rotateY(ang).translate(x, 52.4, middle), false);
    }
    // 3. Hollow inner dome shell (y ∈ [54.6, 63.4], r = 8.8) — reversed profile apex->spring gives inward FrontSide normals.
    const innerCurve: UV[] = range(11).map((i) => {
      const theta = (Math.PI / 2) * (1 - i / 10);
      return [Math.max(0.01, Math.cos(theta) * 8.8), 54.6 + Math.sin(theta) * 8.8];
    });
    dk.lathe(m.shish, x, 0, middle, innerCurve, 28, false);
    // 8 interior stone ribs meeting at central keystone boss (y = 63.2).
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU;
      for (let j = 0; j < 6; j++) {
        const th0 = (Math.PI / 2) * (j / 6);
        const th1 = (Math.PI / 2) * ((j + 1) / 6);
        const r0 = Math.cos(th0) * 8.68, y0r = 54.6 + Math.sin(th0) * 8.68;
        const r1 = Math.cos(th1) * 8.68, y1r = 54.6 + Math.sin(th1) * 8.68;
        dk.rod(m.shish, [x + Math.cos(ang) * r0, y0r, middle + Math.sin(ang) * r0], [x + Math.cos(ang) * r1, y1r, middle + Math.sin(ang) * r1], 0.16, 6);
      }
    }
    dk.cyl(m.shish, x, 62.9, middle, 0.55, 0.35, 12);
  });
  // Rosh & Tiferes Yisrael (Middos 1:8): flat ashlar terrace roof crowned by a flush 10-tefach (1.67 amah) Ma'akeh parapet.
  w.variant('moked-flat', false, () => {
    const fk = w.kit;
    w.about('sheni_beis_hamoked', () => {
      fk.slab(m.limestone, x0, x1, top - 1.2, top + 0.35, z0, z1);
      // Kit.ring grows outward by thickness t: inset inner rect so parapet sits flush atop [x0, x1] × [z0, z1] at exact 10 tefachim (1.67 amos).
      fk.ring(m.limestone, x0 + 0.75, x1 - 0.75, z0 + 0.75, z1 - 0.75, 0.65, top + 0.35, top + 1.77);
      fk.ring(m.shish, x0 + 0.67, x1 - 0.67, z0 + 0.67, z1 - 0.67, 0.81, top + 1.77, top + 2.02);
    });
  });
  // The fire in the middle of the house: a round stone hearth with dark ash bed, glowing coals, and live wood fire (zero extra PointLights).
  const hearth: V3 = [x, floor + 0.05, middle];
  k.lathe(m.limestone, ...hearth, [[2.5, 0], [2.5, 0.8], [2.35, 1], [1.9, 1], [1.8, 0.65], [0.001, 0.65]], 20, true);
  k.add(m.dark, new THREE.CylinderGeometry(1.86, 1.88, 0.08, 18).translate(hearth[0], hearth[1] + 0.66, hearth[2]), false);
  const coalChunks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996;
    const r = 0.25 + (i % 5) * 0.28;
    const s = 0.16 + (i % 3) * 0.06;
    coalChunks.push(new THREE.DodecahedronGeometry(s, 0).scale(1.15, 0.55, 0.95)
      .rotateY(a * 1.7)
      .translate(hearth[0] + Math.cos(a) * r, hearth[1] + 0.72, hearth[2] + Math.sin(a) * r));
  }
  const embersGeo = mergeGeometries(coalChunks, false)!;
  for (const chunk of coalChunks) chunk.dispose();
  const embers = new THREE.Mesh(embersGeo, EMBERS);
  tagSource(embers, k.source);
  w.fire([hearth[0], hearth[1] + 0.68, hearth[2]], 1.45, { seed: 713 });
  const glow = new THREE.Mesh(mergeGeometries([
    glowDisc(8.6, 0.5).rotateX(-Math.PI / 2).translate(x, floor + 0.12, middle),
    glowDisc(9, 0.34).translate(x, floor + 5, z0 + t + 0.12),
    glowDisc(8, 0.2).rotateY(Math.PI / 2).translate(x0 + t + 0.12, floor + 5, middle),
    glowDisc(8, 0.2).rotateY(-Math.PI / 2).translate(x1 - t - 0.12, floor + 5, middle),
    glowDisc(3.4, 0.5).translate(x, floor + 2.6, middle),
  ], false)!, GLOW);
  glow.raycast = () => undefined;
  embers.name = 'moked-embers';
  glow.name = 'moked-glow';
  w.solids.add(embers, glow);
  // The wall of the Azarah meets the house on both sides, with its coping.
  k.slab(m.shish, x0 - 0.3, x0, wall, wall + 0.93, -70.83, -67.17);
  k.slab(m.shish, x1, x1 + 0.3, wall, wall + 0.93, -70.83, -67.17);
  // The four kitonos open toward the hearth. Their footprints and fittings are illustrative.
  // Within, the stone lies in shade, so that each opening reads as the doorway of a room. The stone itself is as pale as it is
  // outside: the shade is in the corners of the lining, and grows towards the back of the room and up to the ceiling.
  const shaded = w.ownMaterial(copyProgram((m.limestone as THREE.MeshStandardMaterial).clone(), m.limestone as THREE.MeshStandardMaterial));
  shaded.name = 'moked-shaded-stone';
  shaded.vertexColors = true;
  shaded.defines = { ...shaded.defines, TB_NO_POINT_LIGHTS: '' };
  const lining = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, front: number, back: number): void => {
    const [wide, tall, deep] = [x1 - x0, y1 - y0, z1 - z0];
    const cells = (length: number): number => Math.max(1, Math.round(length / 1.4));
    const panel = new THREE.BoxGeometry(wide, tall, deep, cells(wide), cells(tall), cells(deep)).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1));
    const at = panel.getAttribute('position');
    const colours = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const inward = THREE.MathUtils.clamp((at.getZ(i) - front) / (back - front), 0, 1);
      colours.fill(0.95 - 0.45 * smoothstep(inward, 0, 0.9) - 0.2 * smoothstep(at.getY(i), y + 3.5, y + 7), i * 3, i * 3 + 3);
    }
    panel.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    k.add(shaded, panel);
  };
  for (const side of signs) for (const half of signs) {
    const west = side < 0 ? a : b - 4.8;
    const east = west + 4.8;
    const center = mid(west, east);
    const northRoom = half < 0;
    const front = northRoom ? middle - 3 : middle + 3;
    const back = northRoom ? (side < 0 ? -76.4 : c) : d;
    const lo = Math.min(front, back), hi = Math.max(front, back);
    const partition = side < 0 ? east - 0.4 : west;
    k.slab(m.limestone, partition, partition + 0.4, y, y + 7, lo, hi);
    k.wall(m.limestone, 'x', side < 0 ? west : west + 0.4, side < 0 ? east - 0.4 : east, Math.min(front, front + half * 0.4), Math.max(front, front + half * 0.4),
      y, y + 7, [{ a: center - 1.3, b: center + 1.3, y0: y, y1: y + 6 }]);
    k.slab(m.shish, west, east, y + 7, y + 7.35, lo, hi);
    const face = new Face(k, [center, y, front], northRoom ? SOUTH : NORTH);
    // Marble lines the opening through the whole wall and stands out round it.
    for (const s of signs) face.box(m.shish, s * 1.46 - 0.2, s * 1.46 + 0.2, 0, 5.96, -0.44, 0.22);
    face.box(m.shish, -1.85, 1.85, 5.96, 6.5, -0.44, 0.28);
    // The shaded lining covers the walls and the ceiling. On the outer walls it also stands before the glow of the hearth.
    const [inWest, inEast] = side < 0 ? [west, partition] : [partition + 0.4, east];
    const [inLo, inHi] = northRoom ? [lo, hi - 0.4] : [lo + 0.4, hi];
    lining(inWest, inWest + (side < 0 ? 0.16 : 0.05), y, y + 7, inLo, inHi, front, back);
    lining(inEast - (side < 0 ? 0.05 : 0.16), inEast, y, y + 7, inLo, inHi, front, back);
    // The NW room opens over Flight 1. A lining across its back would cut through the stairwell.
    if (!northRoom || side > 0) lining(inWest, inEast, y, y + 7, northRoom ? inLo : inHi - 0.16, northRoom ? inLo + 0.16 : inHi, front, back);
    lining(inWest, inEast, y + 6.9, y + 7, inLo, inHi, front, back);
    if (northRoom && side < 0) {
      // NW doorway over the first flight toward Beis HaTevilah.
      k.wall(m.shish, 'x', west, east - 0.4, stairEnd, stairEnd + 0.32, y, y + 7,
        [{ a: stairX - 1.2, b: stairX + 1.2, y0: y, y1: y + 5.4 }]);
    } else if (northRoom) {
      // NE stored altar stones (Middos 1:6).
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
        const left = center - 1.6 + i * 1.16 + row * 0.58;
        k.slab(m.limestone, left, left + 1.12, y + row * 0.7, y + row * 0.7 + 0.69, c + 0.3, c + 1.65);
      }
    } else if (side < 0) {
      // SW Lishkas HaT'laim (Middos 1:6) vs. NW corner (Tamid 3:3) — stone watering trough, cedar lamb-pen rails & brass arch plaque.
      w.variant('sheni-moked-lambs-sw', true, () => {
        const sk = w.kit;
        const { pen, trough, rails, railZ: [rz0, rz1], railHigh } = MOKED_LAMBS.sw;
        sk.ring(m.shish, ...pen.x, ...pen.z, pen.wall, y, y + pen.high, { n: [{ a: pen.gap[0], b: pen.gap[1], y0: y, y1: y + pen.high }] });
        sk.slab(m.limestone, pen.x[0], pen.x[0] + 1.2, y, y + 0.4, ...pen.z);
        // Carved stone watering trough along the western stall wall with recessed water basin.
        sk.slab(m.shish, ...trough.x, y + 0.4, y + trough.high - 0.02, ...trough.z);
        sk.slab(m.kachal, trough.x[0] + 0.14, trough.x[1] - 0.14, y + 0.88, y + trough.high, trough.z[0] + 0.17, trough.z[1] - 0.17, false);
        // Cedar lamb-pen rails & vertical corner posts topping the inspection stall.
        for (const [r0, r1] of rails) {
          for (const pz of [rz0, rz1 - 0.16]) sk.slab(m.cedar, r0, r1, y + pen.high, y + railHigh, pz, pz + 0.16);
          for (const [lo, hi] of [[1.72, 1.84], [2.12, 2.26]] as const) sk.slab(m.cedar, r0 + 0.01, r1 - 0.01, y + lo, y + hi, rz0 + 0.08, rz1 - 0.08);
        }
        sk.slab(m.cedar, rails[0][0] + 0.08, rails[1][1] - 0.08, y + 2.12, y + 2.26, d - 0.54, d - 0.40);
        // Brass arch marker plaque crowning the SW Lishkas HaT'laim doorway facing the hearth.
        const swFace = new Face(sk, [center, y, front], NORTH);
        swFace.box(m.bronze, -1.55, 1.55, 6.52, 7.02, 0.24, 0.34);
        swFace.box(m.gold, -1.35, 1.35, 6.62, 6.92, 0.34, 0.38);
      });
      w.variant('sheni-moked-lambs-nw', false, () => {
        const nk = w.kit;
        const nwFront = middle - 3;
        // Carved stone watering trough tucked along the east wall of the NW chamber (clear of stairwell [-88.8, -86.2]).
        const { trough, rails, railZ: [rz0, rz1], railHigh } = MOKED_LAMBS.nw;
        nk.slab(m.shish, ...trough.x, y, y + trough.high - 0.02, ...trough.z);
        nk.slab(m.kachal, trough.x[0] + 0.11, trough.x[1] - 0.11, y + 0.86, y + trough.high, trough.z[0] + 0.18, trough.z[1] - 0.18, false);
        // Cedar lamb-pen rails & stanchions along the NW chamber western & eastern flanks (preserving stairwell clearance).
        for (const [r0, r1] of rails) {
          for (const pz of [rz0, mid(rz0, rz1) - 0.08, rz1 - 0.16]) nk.slab(m.cedar, r0, r1, y, y + railHigh, pz, pz + 0.16);
          for (const hy of [1.15, 1.92]) nk.slab(m.cedar, r0 + 0.01, r1 - 0.01, y + hy, y + hy + 0.14, rz0 + 0.08, rz1 - 0.08);
        }
        // Brass arch marker plaque crowning the NW Lishkas HaT'laim doorway facing the hearth (Tamid 3:3).
        const nwFace = new Face(nk, [center, y, nwFront], SOUTH);
        nwFace.box(m.bronze, -1.55, 1.55, 6.52, 7.02, 0.24, 0.34);
        nwFace.box(m.gold, -1.35, 1.35, 6.62, 6.92, 0.34, 0.38);
      });
    } else {
      // SE Osei Lechem HaPanim: marble kneading slab, open oven hearth, and the 3 metal baking molds
      // (Menachos 94a-96a; Rambam Temidin U'Musafin 5:9): dough-shaping, iron oven, and gold cooling molds.
      const ironMat = m.dark;
      k.slab(m.shish, east - 1.6, east - 0.1, y, y + 1.95, d - 4.7, d - 2);
      k.lathe(m.limestone, west + 1.65, y, d - 1.2, [[1, 0], [1, 1], [0.65, 1.8], [0.46, 1.8], [0.75, 1], [0.75, 0.3], [0, 0.3]], 16);
      const slabTop = y + 1.95;
      const mxCenter = east - 0.85;
      const addHornedMold = (mat: THREE.Material, zCenter: number, fillMat?: THREE.Material, handle?: boolean): void => {
        const hw = 0.44, hd = 0.23, mh = 0.22, wt = 0.04;
        // Flat base plate + two long upright walls with raised corner horns (open short ends)
        k.slab(mat, mxCenter - hw, mxCenter + hw, slabTop, slabTop + 0.035, zCenter - hd, zCenter + hd, false);
        for (const s of signs) {
          const z0 = s < 0 ? zCenter - hd : zCenter + hd - wt;
          k.slab(mat, mxCenter - hw, mxCenter + hw, slabTop + 0.035, slabTop + mh, z0, z0 + wt, false);
          for (const ex of signs) {
            const x0 = ex < 0 ? mxCenter - hw : mxCenter + hw - 0.09;
            k.slab(mat, x0, x0 + 0.09, slabTop + mh, slabTop + mh + 0.09, z0, z0 + wt, false);
          }
        }
        if (fillMat) {
          k.slab(fillMat, mxCenter - hw + 0.03, mxCenter + hw - 0.03, slabTop + 0.015, slabTop + mh - 0.015, zCenter - hd + wt + 0.01, zCenter + hd - wt - 0.01, false);
        }
        if (handle) {
          k.rod(mat, [mxCenter - hw, slabTop + 0.08, zCenter], [mxCenter - hw - 0.38, slabTop + 0.14, zCenter], 0.025, 6);
        }
      };
      // 1. Cold dough-shaping mold (bronze/tin) holding raw shaped dough
      addHornedMold(m.bronze, d - 4.05, m.linen);
      // 2. Heavy blackened forged-iron oven baking mold (with peel handle toward oven)
      addHornedMold(ironMat, d - 3.25, undefined, true);
      // 3. Burnished gold cooling/resting mold cradling a baked Lechem HaPanim loaf
      addHornedMold(m.gold, d - 2.50, m.bread);
    }
  }
  fine(w, 'moked-rooms', 70, (kit) => {
    // The elders of the watch slept on ledges of stone, and each of the young Kohanim had his bedding on the floor (Tamid 1:1). They had no beds, like all
    // who guard the courts of kings (Beis HaBechirah 8:6). Nobody sleeps in the Azarah, so all of it lies in the outer half, short of the line at z = -67.5.
    // They slept in clothes of their own. The garments of service lie folded: under their heads (Tamid 1:1), or by their heads (Beis HaBechirah 8:6), as here.
    const { ledges, floor: places } = MOKED_BEDDING;
    for (const [e, n] of [[a, a + 1.7], [b - 1.7, b]] as const) {
      // Each ledge is one block of pale marble down to the floor, set off from the courses of the wall.
      kit.slab(m.shish, e, n, y, y + 0.8, ...ledges.stone);
      kit.slab(m.goat, e + 0.25, n - 0.2, y + 0.78, y + 0.94, ...ledges.bedding);
      kit.slab(m.linen, e + 0.45, n - 0.4, y + 0.92, y + 1.08, ledges.bedding[0] + 0.1, ledges.bedding[0] + 0.5);
    }
    for (const [px, pz, turn] of places) {
      const { half, long, thick } = MOKED_BEDDING.mat;
      // Each piece is sunk a little into the one below it, so that no two faces lie in one plane.
      const lay = (mat: THREE.Material, w: number, lo: number, hi: number, d0: number, d1: number): void =>
        kit.add(mat, new THREE.BoxGeometry(2 * w, hi - lo, d1 - d0).translate(0, mid(lo, hi), mid(d0, d1)).rotateY(turn).translate(px, y, pz));
      lay(m.goat, half, -0.03, thick, -long / 2, long / 2);
      lay(m.linen, 0.36, -0.03, 0.12, long / 2 + 0.05, long / 2 + 0.45);
      lay(m.linen, 0.3, 0.09, 0.2, long / 2 + 0.09, long / 2 + 0.4);
    }
    kit.slab(m.shish, stairHoles[1][1], x + 5, y, y + 0.8, c, c + 1.7);
    kit.slab(m.shish, stairHoles[1][1], x + 5, y + 0.8, y + 1.6, c, c + 0.8);
    // Heads of stone in a row, between the holy and the common. The line is that of the wall of the Azarah.
    for (let i = 0; i < 24; i++) kit.slab(i % 2 ? m.marmora : m.shish, a + 0.2 + i * 0.8, a + 0.75 + i * 0.8, y, y + 0.04, -67.75, -67.2);
    // A slab of marble with a ring in it covers the recess, and the keys hang from its chain. He lifts the slab by the ring to take
    // them (Middos 1:9), and here it is held half open.
    const lift = 0.62;
    const onSlab = (u: number, up: number, d: number): V3 => [keyX - 0.5 + Math.cos(lift) * u - Math.sin(lift) * up, y + Math.sin(lift) * u + Math.cos(lift) * up, keyZ + d];
    kit.add(m.marmora, new THREE.BoxGeometry(1, 0.1, 1).translate(0.5, 0.05, 0).rotateZ(lift).translate(keyX - 0.5, y, keyZ));
    // Bronze hinge bar and twin leaf straps grounding the lifted key stone onto the west floor rim.
    kit.rod(m.bronze, [keyX - 0.5, y + 0.025, keyZ - 0.44], [keyX - 0.5, y + 0.025, keyZ + 0.44], 0.036, 8);
    for (const hz of [-0.30, 0.30]) {
      kit.slab(m.bronze, keyX - 0.68, keyX - 0.5, y, y + 0.03, keyZ + hz - 0.05, keyZ + hz + 0.05, false);
      kit.add(m.bronze, new THREE.BoxGeometry(0.18, 0.03, 0.10).translate(0.09, 0.105, hz).rotateZ(lift).translate(keyX - 0.5, y, keyZ), false);
    }
    kit.add(m.bronze, new THREE.TorusGeometry(0.16, 0.032, 8, 20).rotateY(Math.PI / 2).rotateZ(lift).translate(...onSlab(0.78, 0.22, 0)), false);
    kit.add(m.bronze, new THREE.SphereGeometry(0.07, 8, 6).translate(...onSlab(0.78, 0.11, 0)), false);
    const [hookX, hookY] = onSlab(0.62, 0, 0);
    for (let i = 0; i < 9; i++) kit.add(m.bronze, new THREE.TorusGeometry(0.05, 0.016, 5, 10).scale(1, 1.4, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(hookX, hookY - 0.08 - i * 0.1, keyZ), false);
    for (let i = 0; i < 5; i++) {
      const [kx, kz, top] = [hookX + (i - 2) * 0.05, keyZ + (i - 2) * 0.1, hookY - 0.92];
      kit.rod(m.bronze, [hookX, top, keyZ], [kx, top - 0.06, kz], 0.014, 5);
      kit.rod(m.bronze, [kx, top - 0.06, kz], [kx, top - 0.4, kz], 0.022, 6);
      kit.slab(m.bronze, kx - 0.01, kx + 0.1, top - 0.4, top - 0.28, kz - 0.015, kz + 0.015, false);
    }
    // Two leaves of cedar with gold stand open in the passage.
    for (const s of signs) {
      const [e, n] = s < 0 ? [x - 5, x - 4.75] : [x + 4.75, x + 5];
      kit.slab(m.cedar, e, n, y, y + 12.6, z1 - t - 4.6, z1 - 0.2);
      for (const h of [0.4, 4.4, 8.4, 12]) kit.slab(m.gold, s < 0 ? n : e - 0.08, s < 0 ? n + 0.08 : e, y + h, y + h + 0.25, z1 - t - 4.5, z1 - 0.3);
    }
    const front = new Face(kit, [x, floor, z1], SOUTH);
    carvedArch(front, m.shish, gate, 0.33, 1.1);
    carvedFrieze(front, m.shish, 11.4, 29.4, 31.6, 0);
    for (const h of [29, 31.6]) front.box(m.shish, -12, 12, h, h + 0.4, 0, 0.3);
    // Logs beside the hearth.
    const rng = seededRandom(613);
    for (let i = 0; i < 9; i++) kit.rod(m.cedar, [x + 3.6, y + 0.25 + Math.floor(i / 4) * 0.46, middle - 1 + (i % 4) * 0.5], [x + 6 + rng() * 0.5, y + 0.25 + Math.floor(i / 4) * 0.46, middle - 1 + (i % 4) * 0.5], 0.22, 7);
    for (let i = 0; i < 5; i++) {
      const q = (i / 5) * TAU;
      kit.rod(m.cedar, [x + Math.cos(q) * 1.5, y + 0.85, middle + Math.sin(q) * 1.5], [x - Math.cos(q) * 0.3, y + 1.75, middle - Math.sin(q) * 0.3], 0.17, 7);
    }
  });
}

/**
 * Abba Shaul (Middos 5:4): rear Lishkas HaEtz chamber extension behind HaGolah, and one stone roof over HaEtz, HaGolah and HaGazis.
 */
export function rearLishkasHaEtz(w: Workshop, half: number, kohanim: number, foot: number): void {
  const { m } = w;
  const hk = w.kit;
  const y0 = kohanim;
  const h = 12;
  const zWall = half;
  const { x0, x1, deep } = HAETZ_REAR;
  const zBack = half + deep; // 76.5, flush with HaGazis rear wall
  const t = 0.8;
  const stone = w.noPointLights(m.limestone);
  const shish = w.noPointLights(m.shish);
  const cedar = w.noPointLights(m.cedar);
  const pave = w.noPointLights(m.pave);
  // Rear Lishkas HaEtz chamber extension behind Lishkas HaGolah (x = -13..3, z = 67.5..76.5) seated on a limestone foundation.
  // The 0.02 keeps its face apart from that of the cheek beside the stairs of HaGazis.
  hk.slab(stone, x0, x1, 0, y0, zWall, zBack - 0.02);
  // It stands on the way from the terrace of HaGazis to the Chel, so a flight goes down before it.
  gazisWayDown(w, 'haetz_rear', half + 3, foot, stone, shish);
  hk.slab(pave, -12.2, 2.2, y0, y0 + 0.06, zWall + t, zBack - t);
  hk.slab(stone, x0, x0 + t, y0, y0 + h, zWall, zBack);
  hk.wall(stone, 'x', x0 + t, x1, zBack - t, zBack, y0, y0 + h, [{ a: -7, b: -3, y0, y1: y0 + 8.6 }]);
  // Carved marble doorway surround & recessed cedar door on the south Chel face of rear Lishkas HaEtz.
  for (const e of signs) hk.slab(shish, -5 + e * 2.33 - 0.35, -5 + e * 2.33 + 0.35, y0, y0 + 8.6, zBack - 0.06, zBack + 0.24);
  hk.slab(shish, -7.8, -2.2, y0 + 8.58, y0 + 9.25, zBack - 0.06, zBack + 0.28);
  hk.slab(cedar, -6.96, -3.04, y0 + 0.04, y0 + 8.56, zBack - t * 0.5 - 0.08, zBack - t * 0.5 + 0.08);
  // Slender dressed marble front corner piers carrying the unified stone roof canopy over HaGolah & HaGazis while keeping their cutaway fronts open.
  for (const px of [-12.6, 3.0, 22.6]) {
    hk.slab(shish, px - 0.44, px + 0.44, y0 + 3.35, y0 + h + 0.35, half - 12, half - 11.12);
  }
  // Single unified stone roof slab, stepped marble cornice, and 10-tefach Ma'akeh parapet uniting HaEtz, HaGolah & HaGazis ("gagan echad").
  hk.slab(stone, -13.15, 23.15, y0 + h + 0.35, y0 + h + 1.25, half - 12.15, zBack + 0.15);
  hk.slab(shish, -13.45, 23.45, y0 + h + 1.25, y0 + h + 1.62, half - 12.45, zBack + 0.45);
  hk.ring(stone, -12.65, 22.65, half - 11.65, zBack - 0.35, 0.55, y0 + h + 1.62, y0 + h + 3.05);
  hk.ring(shish, -12.57, 22.57, half - 11.57, zBack - 0.43, 0.71, y0 + h + 3.05, y0 + h + 3.29);
}

/** Ezra's Azarah: the plain rooms at the west end. Their use is not given by a source. */
export function ezraStoreRooms(w: Workshop, half: number, kohanim: number): void {
  const { m } = w;
  // Plain rooms for the wood, the salt and the vessels.
  for (const x of [-158, -134]) {
    chamber(w, x, x + 20, -half, -half + 12, kohanim, 10.6, 's', 'roof', m.old);
    chamber(w, x, x + 20, half - 12, half, kohanim, 10.6, 'n', 'roof', m.old);
  }
}

/** Middos 1:6. A plain pre-Herodian Beis HaMoked straddles the north wall of Ezra's Azarah. `outer` is the outer face of that wall. */
export function ezraBeisHaMoked(w: Workshop, court: number, outer: number): void {
  const { kit: k, m } = w;
  k.slab(m.old, -90, -70, 0, court, -75.5, -outer);
  chamber(w, -90, -70, -75.5, -59.5, court, 11, 's', 'roof', m.old);
  for (const [a, b, c, d, door] of EZRA_MOKED_ROOMS) chamber(w, a, b, c, d, court, 6, door, 'roof', m.old);
  for (let i = 0; i < 5; i++) k.slab(m.ashlar, -82.4 + i, -81.6 + i, court, court + 0.06, -67.65, -67.35);
  // Hasmonean genizah in the northeast chamber (Middos 1:6, Avodah Zarah 52b).
  w.variant('ezra-hasmonean-genizah', true, () => {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
      const x = -75.55 + i * 1.05 + row * 0.525;
      w.kit.slab(m.limestone, x, x + 1, court + row * 0.62, court + row * 0.62 + 0.61, -73.5, -72.4);
    }
  });
}

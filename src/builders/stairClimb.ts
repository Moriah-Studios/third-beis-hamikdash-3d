/**
 * How the people and the ox of a story climb a flight of steps. Every foot stands still on the middle of a tread, and swings over
 * the edge of the next one before it comes down. The body moves evenly along the line of the flight.
 *
 * Lengths are metres. The way runs up the flight from the middle of one tread to the middle of another.
 */
import * as THREE from 'three';

export interface StairWay {
  /** Distance of the middle of every tread from the first one. */
  readonly at: readonly number[];
  /** Height of every tread. */
  readonly y: readonly number[];
  /** Where a foot stands on every tread. On a narrow one the heel comes nearer to the edge, so that the toes have room. */
  readonly foot: readonly number[];
  /** The edge of every tread. A foot is over it before it comes there. */
  readonly edge: readonly number[];
  /** How far the foot or hoof reaches before the place that it stands on. */
  readonly toe: number;
}

/** Where a foot is: metres along the way, its height, and the share of its swing (1 when it stands). */
export interface StairFoot { along: number; y: number; swing: number }

/** Someone lands on the next tread when the body is this far behind the middle of it. */
const LANDING = 0.22;
/** A foot passes this far over the edge of a tread. */
const LIFT = 0.03;
/** Thigh and shin of a figure. */
const BONE = 0.41;
/** From the ankle to the tip of the toes, and how high the tip is: it moves forward as the heel rises. */
const TOE = 0.157, TIP = 0.014;
/** The gown of a figure swings back when it leans forward, and the hem then clears the edges of the treads at this height. */
export const CLIMB_LEAN = 0.12;
const CLIMB_RISE = 0.17;

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** The line through the middles of the treads. */
export function stairLine({ at, y }: StairWay, d: number): number {
  let i = 1;
  while (i < at.length - 1 && d > at[i]!) i++;
  return lerp(y[i - 1]!, y[i]!, clamp((d - at[i - 1]!) / (at[i]! - at[i - 1]!), 0, 1));
}

/** From 0, where someone stands at either end of the way, to 1 on the climb. */
export const climbing = ({ at }: StairWay, d: number): number => smoothstep(Math.min(d, at.at(-1)! - d), 0, 0.3);

/** Height of the body on the climb. It rides so high that the hem of the gown passes over the edges of the treads. */
export const climbHeight = (way: StairWay, d: number): number => stairLine(way, d) + CLIMB_RISE * climbing(way, d);

/**
 * A foot goes over the edge of every tread on its way with little to spare, so that it stays under the hem of the gown. When it
 * stands close before a riser, it first goes straight up.
 */
function swingFoot({ foot, y, edge, toe }: StairWay, from: number, to: number, share: number, out: StairFoot): StairFoot {
  const start = foot[from]!, way = foot[to]! - start;
  /** Share of the way forward on which the toes come to the edge of a tread. */
  const reach = (tread: number): number => clamp((edge[tread]! - toe - 0.02 - start) / way, 0, 1);
  const wait = reach(from + 1) < 0.1 ? 0.2 : 0;
  const forward = (1 - Math.cos(Math.PI * clamp((share - wait) / (1 - wait), 0, 1))) / 2;
  let [before, low] = [0, y[from]!];
  out.y = y[to]!;
  for (let tread = from + 1; tread <= to + 1; tread++) {
    const at = tread > to ? 1 : wait + (1 - wait) * Math.acos(1 - 2 * reach(tread)) / Math.PI;
    const high = tread > to ? y[to]! : y[tread]! + LIFT;
    if (share <= at) {
      out.y = lerp(low, high, at > before ? (share - before) / (at - before) : 1);
      break;
    }
    [before, low] = [at, high];
  }
  out.along = start + way * forward;
  out.swing = share;
  return out;
}
function standFoot({ foot, y }: StairWay, tread: number, out: StairFoot): StairFoot {
  out.along = foot[tread]!;
  out.y = y[tread]!;
  out.swing = 1;
  return out;
}

/** The feet of a person take turns, each two treads at a time. `lead`: this one takes the first step. */
export function stairFoot(way: StairWay, d: number, lead: boolean, out: StairFoot): StairFoot {
  const last = way.at.length - 1;
  const landed = (step: number): number => (step <= 0 ? 0 : step > last ? way.at[last]! : way.at[step]! - LANDING);
  let step = 1;
  while (step <= last + 1 && d >= landed(step)) step++;
  if (step > last + 1) return standFoot(way, last, out);
  if (step % 2 === (lead ? 1 : 0)) {
    return swingFoot(way, Math.max(0, step - 2), Math.min(step, last), clamp((d - landed(step - 1)) / (landed(step) - landed(step - 1)), 0, 1), out);
  }
  return standFoot(way, step - 1, out);
}

/** The hooves of an ox go one after another, a tread at a time. `turn` is the part of the stride at which this one goes. */
export function stairHoof(way: StairWay, d: number, turn: number, out: StairFoot): StairFoot {
  const last = way.at.length - 1;
  const stride = (d / way.at[last]!) * last - turn;
  if (stride <= 0) return standFoot(way, 0, out);
  const from = Math.min(last, Math.floor(stride));
  const share = (stride - from) / 0.3;
  return share < 1 && from < last ? swingFoot(way, from, from + 1, share, out) : standFoot(way, Math.min(last, from + 1), out);
}

const step: StairFoot = { along: 0, y: 0, swing: 1 };

/**
 * Sets a leg so that its foot stands on its tread, or swings to the next one. A foot behind the body rises on its toes. The hip
 * hides under the gown, and moves with the leg as far as the tread asks.
 */
export function poseClimbingLeg(leg: THREE.Object3D, shin: THREE.Object3D, way: StairWay, d: number, bodyY: number, lead: boolean, scale = 1): void {
  stairFoot(way, d, lead, step);
  const behind = (along: number): number => clamp(2.33 * (-0.08 - along), 0, 0.55);
  const flat = (step.along - d) / scale;
  const standing = step.swing >= 1;
  // On the swing the toes point down a little and come level again before the foot lands.
  const tilt = standing ? behind(flat) : Math.max(behind(flat) * (1 - step.swing), 0) + 0.3 * Math.sin(Math.PI * step.swing) * (1 - step.swing);
  const along = flat + TOE * (1 - Math.cos(tilt)) - TIP * Math.sin(tilt);
  const sole = (step.y - bodyY) / scale + TOE * Math.sin(tilt);
  const hip = clamp(along * 0.45, -0.08, 0.03);
  const thigh = Math.asin(clamp((hip - along) / BONE - Math.sin(tilt), -0.95, 0.95));
  leg.position.set(leg.position.x, sole + BONE * (Math.cos(thigh) + Math.cos(tilt)), along + BONE * (Math.sin(thigh) + Math.sin(tilt)));
  leg.rotation.x = thigh;
  shin.rotation.x = tilt - thigh;
}

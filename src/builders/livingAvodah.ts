/**
 * Living people of the Avodah: Kohanim, Levi'im and Israelites who walk, carry, pour, sing and bow.
 *
 * - `createLivingActor` makes one person with a role, a thing in his hands and an action that repeats.
 * - `buildDailyAvodahCast` fills one of the eleven parts of the day, in any of the six eras.
 * - `buildFestivalActors` makes a group of people from a list, for the festivals.
 *
 * An actor is one mesh on fifteen bones, with the thing that he holds in one to three more. Geometry is cached and
 * shared. A thing is placed first, and then the arms reach for it, so his hands always hold it. The feet stand where
 * they tread. Everything is a function of the time alone, no frame makes new objects, and no actor brings a light.
 *
 * Local space as in `kohanim.ts`: metres, feet on y = 0, forward = +Z, his LEFT = +X. Yaw 0 looks south (+Z).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createHearthGlow, createKetoresPlume, createLampGlows } from './ambientAvodahFx';
import { tagSource } from '../engine/sourceTags';
import { SHARED_NIGHT_MOON, SHARED_NIGHT_WARM } from '../engine/scene';
import { markShadowOnly, simplifyGeometry } from '../engine/visibility';
import { GLSL_NOISE } from '../materials/shaders';
import { AMAH, MENORAH, MIZBEACH_HAZAHAV, MIZBEACH_HAOLAH, KEVESH, KIYOR } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import { getEraKohenGadolSpotAmos, getEraRitePlaceAmos, getLeviteWatchPostAmos, isHolyDayNow } from '../data/sequences';
import { jerusalemWallParts, type LiveTimeZone } from '../data/liveSchedule';
import { Course, MAN, Sculpt, place, plainFoot, plainHand, plainHead, plainSheet, plainSleeve, play, randomFrom, spline, toeLift, treadAt } from './kohanim';
import type { PlainHand, Track } from './kohanim';
import type { TempleEraId } from '../data/eras';
import type { RitePlace } from '../data/sequences';
import type { AmbientAvodahSlotId } from '../data/avodahSchedule';
import type { MaterialLibrary } from '../materials/textures';

type V3 = THREE.Vector3;
type RGB = readonly [number, number, number];
const { clamp, lerp, smoothstep, euclideanModulo } = THREE.MathUtils;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const linear = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/** Distance on the ground. */
const flat = (x: number, z: number): number => Math.sqrt(x * x + z * z);
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type LivingRole = 'kohen' | 'kohen_gadol' | 'kohen_gadol_lavan' | 'levi' | 'israelite';
export type LivingProp =
  | 'torch' | 'machtah' | 'mizrak' | 'ketores_bowl' | 'kuz' | 'trumpet' | 'shofar' | 'harp' | 'cymbals' | 'lulav' | 'wood_log' | 'wood_bundle'
  | 'omer_sheaf' | 'bikkurim_basket' | 'tzelochis' | 'lechem_tray' | 'lechem_row' | 'bazich' | 'staff' | 'water_jug' | 'none'
  /** The golden basket for the ashes of the inner altar, a limb of the offering, the cloth that the Segan waves, and the keys of the Azarah. Tamid 3:6, 4:3, 7:3, Middos 1:8-9. */
  | 'teni' | 'limb' | 'sudar' | 'keys'
  /** The golden vessel with the sifted flour of the Omer, its oil and its frankincense. He holds it by its two handles. Menachos 10:4. */
  | 'omer_vessel'
  /** One of the two logs of the afternoon Tamid. Each of two Kohanim brings one. Yoma 2:5. */
  | 'one_log'
  /** The shovel and the fork with which the ashes of the altar are drawn together and the limbs moved to its sides. Tamid 2:1-2. */
  | 'magrefah' | 'tzinora'
  /** Baskets of the people: the flour of a Minchah with its frankincense, and the loaves of a Todah. */
  | 'mincha' | 'loaves';
export type LivingAction =
  /** He goes his round with a torch or a staff, stops at each post and looks to both sides. Without a way he keeps watch. */
  | 'patrol_torch'
  /** He leans to the fire, rubs his hands and holds them out to it. */
  | 'warm_hands'
  /** He takes up wood, a pan or a vessel at the lowest stop, leans into the climb, lays it down at the highest stop, and goes back without it. A shovel or a fork he keeps, and works with it at the highest stop. */
  | 'carry_ramp'
  /** He bends and fills the pan, lifts it and goes down to empty it. The highest stop is the fire and the lowest one the heap. */
  | 'scoop_ashes'
  /** With a way he is the Memuneh, who goes round and counts. Without one he stands in the circle and holds out his fingers. */
  | 'lottery_count'
  /** He steps forward, dashes the blood from the Mizrak at the foot of the altar, and steps back. With a way he brings it from the first stop. */
  | 'slaughter_dash'
  /** One of a row of `count` men, `gap` metres apart. The full Mizrak goes from right to left, and the empty one comes back. Pesachim 5:6. */
  | 'pass_bowl'
  /** He steps along the seven lamps, trims each wick and lights it. */
  | 'tend_menorah'
  /** He comes forward with the Ketores, pours it on the coals, and goes back with a bow. With a way he carries what he holds, and bows at the first stop. */
  | 'offer_ketores'
  /** Both hands above the head. All who do this move as one. */
  | 'birchas_kohanim'
  /** He lifts the flagon high and pours it out in an even stream. */
  | 'pour_libation'
  /** Tekiah, Teruah, Tekiah, and the trumpet or Shofar comes down. */
  | 'blow_trumpet'
  /** He plays the harp, or strikes the cymbals, and sways. */
  | 'play_music'
  /** He dances and throws up burning torches. They never touch. Sukkah 53a. */
  | 'juggle_torches'
  /** He bends at the edge of the pool, fills the flask, lifts it up, and leads the way with it. */
  | 'draw_water'
  /** He waves the offering forward and back, to the right and the left, up and down. */
  | 'wave_tenufah'
  /** Of four men, the first two slide the new loaves on from one side while the other two draw the old ones off. Menachos 11:7. */
  | 'swap_lechem'
  /** Two men push the leaves of a gate shut and set the bar. */
  | 'lock_gates'
  /** He washes his hands at a spout. */
  | 'wash_hands'
  /** He stands in his place, with what he holds before him. With a way he walks and carries it all the time. */
  | 'stand';

/** A point of a way, in metres. */
export interface LivingWaypoint {
  readonly x: number; readonly y: number; readonly z: number;
  /** Seconds that he stops here. */
  readonly pause?: number;
  /** The yaw to which he turns while he stops. Without it he looks the way he came. */
  readonly face?: number;
}

export interface LivingActorSpec {
  readonly role: LivingRole;
  readonly action: LivingAction;
  readonly prop?: LivingProp;
  /** Era currently being built; selects contemporary Yom Tov dress for Israelites in Bayis Shlishi. */
  readonly era?: TempleEraId;
  /** Where he stands, in metres. Not used with `path`. */
  readonly position?: readonly [number, number, number];
  readonly yaw?: number;
  /** His way over the ground. He goes round it, or there and back if it is not `closed`. */
  readonly path?: readonly LivingWaypoint[];
  readonly closed?: boolean;
  /** Metres a second. */
  readonly speed?: number;
  /** Seconds by which he is ahead of the others. */
  readonly phase?: number;
  /** Metres by which he goes behind the one who leads, or before him if it is negative. Only on a closed way. He stops when the leader stops. */
  readonly behind?: number;
  /** There is nothing in the vessel that he holds. */
  readonly empty?: boolean;
  /** What his vessel is made of, where it is not of gold. */
  readonly metal?: 'silverVessel' | 'corinthianBronze';
  /** Face, build and colours. */
  readonly seed?: number;
  /** His number among `count` who act together, from 0. */
  readonly index?: number;
  readonly count?: number;
  /** Metres between the men of a row, the lamps of the Menorah, or the posts of the gate. On the Shulchan: how deep a row of loaves is. */
  readonly gap?: number;
  /** Metres above his feet of the table that he works at. */
  readonly table?: number;
  /** Seconds after which the action repeats, where others set the time. */
  readonly period?: number;
  /**
   * For one who is seen from afar: his clothes have fewer folds, and corners of his face and hands that are nearer to
   * each other than this many metres become one. At 0.02 he has half of his triangles.
   */
  readonly detail?: number;
  /**
   * In the circle of the Payis: the one whose Migba'as the Memuneh lifts and puts back. The count starts from him.
   * Yoma 25a, Rambam, Temidin UMusafin 4:1, 4:3.
   */
  readonly first?: boolean;
  /** In the circle of the Payis: the one at whom the count ends. He has won. */
  readonly chosen?: boolean;
  readonly name?: string;
  /** Id of an entry in `sources.ts`. */
  readonly source?: string;
}

export interface LivingActor {
  readonly group: THREE.Group;
  readonly mover: THREE.Group;
  /** Seconds until he has gone his whole way, stops included. 0 if he has no way. */
  readonly period: number;
  /** Set him for one moment. The same time always gives the same picture. */
  update(elapsed: number): void;
  /** Radius in metres of a sphere at his feet that holds him and all that he carries. */
  readonly reach?: number;
  dispose(): void;
}

/** What the next frame shows. With it, a cast poses a man in every frame only where he or his shadow can be seen. */
export interface LivingView {
  /** The frustum of the camera that draws the next frame, in the space of the world. */
  readonly frustum: THREE.Frustum;
  /** A vector of length one from the ground towards the sun or the moon that throws the shadows. */
  readonly sun?: THREE.Vector3;
  /** `false` when no shadow map is drawn. Otherwise, with no `sun`, every man is posed in every frame. */
  readonly shadows?: boolean;
}

export interface LivingCast {
  readonly group: THREE.Group;
  readonly actors: readonly LivingActor[];
  /** With no `view`, every man is posed in every frame. */
  update(elapsed: number, view?: LivingView): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Walking
// ---------------------------------------------------------------------------

/** Half of a man's stride, in metres, and the ground that he covers with a step of each foot. */
const HALF_STRIDE = 0.2;
const STEP_PAIR = (2 * HALF_STRIDE) / 0.6;

/** Where a walker is. One is enough for all, since each man is set in turn. */
const way = {
  at: new THREE.Vector3(),
  yaw: 0,
  /** Share of his full pace, from 0 to 1. */
  go: 0,
  /** Steps that he has made. */
  steps: 0,
  /** Rise of the ground before him, in metres for each metre. */
  grade: 0,
  /** The stop where he is now, or −1, with the seconds since he came and the seconds that he stays. */
  stop: -1, since: 0, stay: 1,
  /** How much he turns on the spot, from 0 to 1. */
  turning: 0,
  /** Seconds since the start of the round. */
  time: 0,
};
const probe = new THREE.Vector3();
const turnTo = (a: number, b: number, k: number): number => a + (euclideanModulo(b - a + Math.PI, TAU) - Math.PI) * k;
/** Seconds that he takes to come up to his pace. */
const START = 0.5;
const TURN = 0.9;

interface Run { readonly from: number; readonly to: number; readonly course: Course; readonly start: number; readonly ground: number }
interface Stop { readonly from: number; readonly to: number; readonly at: V3; readonly come: number; readonly face: number; readonly leave: number; readonly index: number }

/** A way with its stops, laid out in time. */
class Round {
  readonly period: number;
  private readonly runs: Run[] = [];
  private readonly stops: Stop[] = [];
  /** Numbers of the points where he stops at the highest and the lowest place. */
  readonly high: number;
  readonly low: number;
  /** Number of the last stop of the round, and of the last one on his way out, before he turns back. */
  readonly last: number;
  readonly far: number;
  /** When he comes to each point where he stops, and the middle of his stop there. */
  private readonly comes: number[] = [];
  private readonly middles: number[] = [];
  /** Length of it all in metres, and the ground that he covers with a step of each foot. */
  private readonly length: number;
  private readonly pair: number = STEP_PAIR;

  constructor(points: readonly LivingWaypoint[], closed: boolean, private readonly speed: number) {
    if (points.length < 2) throw new Error('A way needs two points or more');
    const n = points.length;
    // There and back again: the points between the ends come twice.
    const order = closed ? points.map((_, i) => i) : [...points.keys(), ...Array.from({ length: n - 2 }, (_, i) => n - 2 - i)];
    const point = (k: number): LivingWaypoint => points[order[euclideanModulo(k, order.length)]!]!;
    const heading = (k: number): number => {
      const [a, b] = [point(k), point(k + 1)];
      return Math.atan2(b.x - a.x, b.z - a.z);
    };
    const bendAt = (k: number): number => Math.abs(turnTo(heading(k - 1), heading(k), 1) - heading(k - 1));
    const rests = (k: number): number => point(k).pause ?? (bendAt(k) > 1.75 ? TURN : 0);
    const first = order.findIndex((_, k) => rests(k) > 0);
    let time = 0;
    let ground = 0;
    if (first < 0) {
      const line = [...order.keys(), 0].map((k) => v3(point(k).x, point(k).y, point(k).z));
      const course = new Course(Round.round(line, true), true, 0.3);
      time = course.length / speed;
      this.runs.push({ from: 0, to: time, course, start: 0, ground: 0 });
      ground = course.length;
      // He never stands still, so the steps of one round must lead on to the next.
      this.pair = ground / Math.max(1, Math.round(ground / STEP_PAIR));
    } else {
      for (let k = first; k < first + order.length;) {
        const p = point(k);
        const stay = rests(k);
        const [come, leave] = [heading(k - 1), heading(k)];
        this.stops.push({ from: time, to: (time += stay), at: v3(p.x, p.y, p.z), come, face: p.face ?? come, leave, index: order[euclideanModulo(k, order.length)]! });
        const line = [v3(p.x, p.y, p.z)];
        do { k++; line.push(v3(point(k).x, point(k).y, point(k).z)); } while (!rests(k));
        const course = new Course(Round.round(line, false), false, 0.3);
        const start = Math.min(START, course.length / speed);
        this.runs.push({ from: time, to: (time += course.length / speed + start), course, start, ground });
        ground += course.length;
      }
    }
    this.period = time;
    this.length = ground;
    const byHeight = [...this.stops].sort((a, b) => b.at.y - a.at.y || a.index - b.index);
    this.high = byHeight[0]?.index ?? -1;
    this.low = byHeight[byHeight.length - 1]?.index ?? -1;
    this.last = this.stops[this.stops.length - 1]?.index ?? -1;
    this.far = Math.max(-1, ...this.stops.map((s) => s.index));
    points.forEach((_, i) => {
      const s = this.stops.find((one) => one.index === i);
      this.comes.push(s?.from ?? 0);
      this.middles.push(s ? (s.from + s.to) / 2 : 0);
    });
  }

  /** The line with its corners cut round. */
  private static round(line: readonly V3[], closed: boolean): V3[] {
    const out: V3[] = [];
    const n = line.length - 1;
    const bend = (a: V3, b: V3, c: V3): void => {
      const cut = (to: V3): V3 => b.clone().lerp(to, Math.min(0.5, 0.7 / Math.max(1e-6, b.distanceTo(to))));
      // Where only the slope changes there is nothing to cut.
      if (Math.abs(turnTo(0, Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z), 1)) < 0.05) { out.push(b.clone()); return; }
      const [p, q] = [cut(a), cut(c)];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const at = p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(q, t * t);
        // The stone is not round where a ramp begins.
        at.y = t < 0.5 ? lerp(p.y, b.y, t * 2) : lerp(b.y, q.y, t * 2 - 1);
        out.push(at);
      }
    };
    if (!closed) out.push(line[0]!.clone());
    for (let k = closed ? 0 : 1; k < n; k++) bend(line[k ? k - 1 : n - 1]!, line[k]!, line[k + 1]!);
    out.push(closed ? out[0]!.clone() : line[n]!.clone());
    return out;
  }

  /** Seconds from the start of the round to the middle of a stop. */
  halfway(index: number): number { return this.middles[index] ?? 0; }

  /** Seconds from the start of the round until he comes to a point with a stop. */
  arrival(index: number): number { return this.comes[index] ?? 0; }

  /** The place after `ground` metres of the round. */
  private point(ground: number, out: V3): void {
    const g = euclideanModulo(ground, this.length);
    let run = this.runs[0]!;
    for (let i = 1; i < this.runs.length; i++) if (g >= this.runs[i]!.ground) run = this.runs[i]!;
    run.course.at(g - run.ground, out);
  }

  /** The same for one who follows `behind` metres after him. */
  private follow(ground: number): void {
    const w = way;
    this.point(ground - 0.22, probe);
    const x = probe.x;
    const y = probe.y;
    const z = probe.z;
    this.point(ground + 0.22, probe);
    w.yaw = Math.atan2(probe.x - x, probe.z - z);
    w.grade = (probe.y - y) / Math.max(0.1, flat(probe.x - x, probe.z - z));
    w.turning = 0;
    w.steps = ground / this.pair;
    this.point(ground, w.at);
  }

  /** Write into `way` where he is at `t`. */
  at(t: number, behind = 0): void {
    const w = way;
    const time = w.time = euclideanModulo(t, this.period);
    w.stop = -1;
    w.turning = 0;
    for (let i = 0; i < this.stops.length; i++) {
      const s = this.stops[i]!;
      if (time < s.from || time >= s.to) continue;
      w.at.copy(s.at);
      w.stop = s.index; w.since = time - s.from; w.stay = s.to - s.from;
      w.go = 0; w.grade = 0;
      w.steps = this.runs[i]!.ground / this.pair;
      // If he has nothing to look at here, he has the whole stop to turn back.
      const turn = Math.min(TURN, s.face === s.come ? w.stay : w.stay / 2);
      const a = smoothstep(w.since, 0, turn);
      const b = smoothstep(w.since, w.stay - turn, w.stay);
      w.yaw = turnTo(turnTo(s.come, s.face, a), s.leave, b);
      w.turning = Math.abs(turnTo(0, s.face - s.come, 1)) > 0.2 ? Math.sin(a * Math.PI) : 0;
      if (Math.abs(turnTo(0, s.leave - s.face, 1)) > 0.2) w.turning = Math.max(w.turning, Math.sin(b * Math.PI));
      if (behind) this.follow(this.runs[i]!.ground - behind);
      return;
    }
    let run = this.runs[this.runs.length - 1]!;
    for (let i = 0; i < this.runs.length; i++) if (time >= this.runs[i]!.from && time < this.runs[i]!.to) run = this.runs[i]!;
    const { course, start } = run;
    const since = time - run.from;
    const left = run.to - time;
    const s = !start ? since * this.speed
      : since < start ? (this.speed * since * since) / (2 * start)
        : left < start ? course.length - (this.speed * left * left) / (2 * start) : this.speed * (since - start / 2);
    w.go = start ? clamp(Math.min(since, left) / start, 0, 1) : 1;
    if (behind) return this.follow(run.ground + s - behind);
    w.steps = (run.ground + s) / this.pair;
    w.yaw = course.at(s, w.at);
    course.at(s + 0.12, probe);
    const ahead = probe.y;
    const x = probe.x;
    const z = probe.z;
    course.at(s - 0.12, probe);
    w.grade = (ahead - probe.y) / Math.max(0.05, flat(x - probe.x, z - probe.z));
  }
}

// ---------------------------------------------------------------------------
// Things that they hold. Each has its own space, and the places of the two hands in it.
// ---------------------------------------------------------------------------

/** How a hand holds a thing: the middle of the grip, the way the fingers point, and the way the thumb points. */
interface Grip { readonly at: V3; readonly fingers: V3; readonly thumb: V3 }
type Metal = 'pureGold' | 'silverVessel' | 'corinthianBronze' | 'lebanonCedar';
interface Thing {
  readonly metal?: Metal;
  /** `plain`: for one who is seen from afar. */
  readonly solid?: (s: Sculpt, plain: boolean) => void;
  /** Parts in colours of their own. */
  readonly stuff?: (s: Sculpt) => void;
  /** What it holds. It can be full or empty. */
  readonly load?: (s: Sculpt) => void;
  readonly right?: Grip;
  readonly left?: Grip;
  readonly hands: readonly [right: PlainHand, left: PlainHand];
  /** Foot of the flame. */
  readonly fire?: V3;
}

const grip = (at: V3, fingers: V3, thumb: V3): Grip => ({ at, fingers, thumb });
const mirrored = ({ at, fingers, thumb }: Grip): Grip => {
  const flip = (p: V3): V3 => v3(-p.x, p.y, p.z);
  return { at: flip(at), fingers: flip(fingers), thumb: flip(thumb) };
};
const pairOf = (right: Grip): { right: Grip; left: Grip } => ({ right, left: mirrored(right) });
/** The palms lie against the two sides of a vessel, and a little under it. */
const cradle = (x: number, y: number, z = 0): { right: Grip; left: Grip } => pairOf(grip(v3(-x, y, z), v3(0.3, 0.05, 0.95), v3(-0.5, 0.85, 0.1)));
/** The palms are under it. */
const under = (x: number, y: number, z = 0): { right: Grip; left: Grip } => pairOf(grip(v3(-x, y, z), v3(0.25, 0.05, 0.96), v3(-0.97, 0.1, 0.25)));

const UP = new THREE.Matrix4();
const WOOD = linear(0x6b4a2d);
const COAL: RGB = [2.4, 0.42, 0.05];
const ASH = linear(0x8d8780);
const WINE: RGB = [0.16, 0.006, 0.018];
const BLOOD: RGB = [0.2, 0.004, 0.004];
const WATER: RGB = [0.2, 0.34, 0.38];
const barkOf = (c: RGB, seed: number) => (t: number, a: number): RGB => shade(c, 0.78 + 0.2 * Math.sin(a * 5 + seed) * Math.sin(t * 17 + a * 2 + seed));

/** A round heap of small pieces. */
function heap(s: Sculpt, seed: number, count: number, wide: number, deep: number, at: V3, size: number, color: (k: number) => RGB): void {
  const rand = randomFrom(seed);
  for (let i = 0; i < count; i++) {
    const [r, a] = [Math.sqrt((i + 0.5) / count), i * 2.4];
    const k = size * (0.7 + 0.6 * rand());
    s.blob(place(at.x + Math.cos(a) * r * wide, at.y + deep * (1 - r * r) * (0.5 + rand() * 0.5), at.z + Math.sin(a) * r * wide, k, k * 0.75, k), 5, color(rand()));
  }
}
const liquid = (s: Sculpt, r: number, y: number, color: RGB): void => { s.turned([[0.0001, y], [r * 0.6, y], [r, y]], 14, UP, { color: () => color }); };

/** A jug with its handle in the right hand, and its spout ahead. `k` is its size. */
const jug = (k: number, metal: Metal | null, content: RGB): Thing => {
  const at = (x: number, y: number, z: number): V3 => v3(x * k, y * k, z * k);
  const body = (s: Sculpt, clay?: RGB): void => {
    const color = clay ? (i: number): RGB => shade(clay, 0.82 + 0.05 * (i % 4)) : undefined;
    s.turned([[0.0001, -0.1], [0.036, -0.1], [0.042, -0.094], [0.068, -0.055], [0.074, -0.02], [0.064, 0.02], [0.036, 0.055], [0.027, 0.08], [0.034, 0.1], [0.027, 0.099], [0.02, 0.06], [0.0001, 0.05]].map(([r, y]) => [r! * k, y! * k] as const),
      16, place(0, 0, 0.1 * k), { color });
    const tint = clay ? (): RGB => shade(clay, 0.9) : undefined;
    s.tube(spline([at(0, 0.075, 0.075), at(0, 0.085, 0.03), at(0, 0.05, 0), at(0, -0.02, 0.005), at(0, -0.045, 0.04)], 10), () => 0.0075 * k ** 0.5, 6, { color: tint });
    s.tube(spline([at(0, 0.0, 0.16), at(0, 0.04, 0.195), at(0, 0.088, 0.215)], 6), (t) => lerp(0.014, 0.008, t) * k, 7, { color: tint });
  };
  return {
    metal: metal ?? undefined, solid: metal ? (s) => body(s) : undefined, stuff: metal ? undefined : (s) => body(s, linear(0xa8643c)),
    load: (s) => liquid(s, 0.02 * k, 0, content),
    right: grip(v3(0, 0.02 * k, 0), v3(0.55, 0, 0.83), v3(0, 1, 0)), left: grip(v3(0.01, -0.1 * k, 0.1 * k), v3(-0.7, 0.05, 0.7), v3(0.7, 0.05, 0.7)),
    hands: ['grip', 'support'],
  };
};

/** A basket of wicker, with what is brought in it. */
const basket = (load: (s: Sculpt) => void): Thing => ({
  stuff: (s) => {
    s.turned([[0.0001, 0.004], [0.085, 0], [0.1, 0.02], [0.118, 0.05], [0.122, 0.07], [0.135, 0.1], [0.145, 0.132], [0.136, 0.132], [0.125, 0.09], [0.0001, 0.08]], 20, UP, { color: (i, a) => shade(linear(0xb9874c), 0.75 + 0.3 * (Math.sin(a * 10 + i * 3.1) > 0 ? 1 : 0.2)) });
  },
  load,
  ...cradle(0.112, 0.05), hands: ['support', 'support'],
});
const FLOUR = linear(0xe9d8b2);
/** A smooth heap of flour. `oil`: where it has drunk the oil it is darker. Grains of frankincense lie on one side. */
const flour = (s: Sculpt, r: number, y: number, high: number, oil: boolean): void => {
  s.turned([[r, y], [r * 0.72, y + high * 0.55], [r * 0.36, y + high * 0.92], [0.0001, y + high]], 12, UP, {
    color: (i, a) => shade(FLOUR, (oil && i > 1 ? 0.8 : 0.96) + 0.05 * Math.sin(a * 5 + i * 2)),
  });
  for (let k = 0; k < 7; k++) {
    const g = r * 0.085;
    s.blob(place(r * (0.48 + 0.2 * Math.sin(k * 2.4)), y + high * 0.88, r * 0.22 * Math.cos(k * 2.4), g, g, g), 4, linear(0xf3ead4));
  }
};
/** A round log, its ends pale where it was cut. */
const billet = (s: Sculpt, thick: number, y: number, z: number, seed: number): void => {
  s.tube([v3(-0.3, y, z), v3(-0.1, y + 0.006, z), v3(0.12, y - 0.004, z), v3(0.3, y, z)], (_, a) => thick + 0.004 * Math.sin(a * 4 + seed), 9, {
    color: (t, a) => (t <= 0 || t >= 1 ? linear(0xb98a56) : barkOf(WOOD, seed)(t, a)), domeStart: false, domeEnd: false,
  });
};
/** A long handle of bronze, with what is at its end. He holds it at the origin and, before that, with his left hand. */
const tool = (head: (s: Sculpt) => void): Thing => ({
  metal: 'corinthianBronze',
  solid: (s) => {
    s.tube([v3(0, 0, -0.24), v3(0, 0, 0.3), v3(0, 0, 0.94)], () => 0.0115, 8, { domeStart: true });
    head(s);
  },
  right: grip(v3(0, 0, 0), v3(0.89, 0.05, 0.4), v3(-0.4, 0.1, 0.9)), left: grip(v3(0, 0, 0.34), v3(-0.75, 0.05, 0.65), v3(0.6, 0, 0.75)),
  hands: ['grip', 'grip'],
});

const kinnor = (strings: 7 | 8): Thing => ({
  metal: 'lebanonCedar',
  solid: (s) => {
    s.turned([[0.0001, -0.028], [0.11, -0.026], [0.13, -0.012], [0.13, 0.012], [0.11, 0.026], [0.0001, 0.028]], 18, new THREE.Matrix4().makeRotationX(Math.PI / 2).scale(v3(1, 1, 0.62)));
    for (const k of [-1, 1]) s.tube(spline([v3(k * 0.1, 0.03, 0), v3(k * 0.135, 0.15, 0.01), v3(k * 0.12, 0.29, 0.005), v3(k * 0.145, 0.38, 0)], 10), () => 0.0095, 7, { domeEnd: true });
    s.tube([v3(-0.165, 0.335, 0.008), v3(0, 0.34, 0.008), v3(0.165, 0.335, 0.008)], () => 0.009, 7, { domeStart: true, domeEnd: true });
  },
  stuff: (s) => {
    for (let i = 0; i < strings; i++) {
      const x = (i / (strings - 1) - 0.5) * 0.14;
      s.tube([v3(x * 0.8, 0, 0.03), v3(x, 0.335, 0.018)], () => 0.0012, 3, { color: () => linear(0xe6dcc0) });
    }
  },
  left: grip(v3(0.128, 0.14, 0.01), v3(-0.5, 0.1, 0.86), v3(0.1, 1, 0)), hands: ['relaxed', 'grip'],
});

const THINGS: Readonly<Record<Exclude<LivingProp, 'none'> | 'harp_of_eight' | 'taper' | 'esrog' | 'cymbal', Thing>> = {
  torch: {
    stuff: (s) => {
      // Carved wood shaft, dark bronze collar cup, and rounded charred tar-soaked rag head (no pointy cone tip).
      s.tube([v3(0, -0.22, 0), v3(0, 0.16, 0), v3(0, 0.42, 0)], (t) => 0.012 + 0.0045 * t, 8, { color: barkOf(WOOD, 1) });
      s.turned([[0.016, 0.39], [0.029, 0.405], [0.042, 0.44], [0.044, 0.455], [0.038, 0.458]], 10, UP, { color: () => [0.22, 0.14, 0.06] });
      s.turned([[0.026, 0.44], [0.036, 0.465], [0.039, 0.5], [0.031, 0.535], [0.016, 0.55], [0.0001, 0.555]], 10, UP, {
        color: (i) => (i >= 3 ? [0.78, 0.28, 0.03] : i === 2 ? [0.26, 0.09, 0.02] : [0.06, 0.04, 0.028]),
      });
    },
    right: grip(v3(0, 0, 0), v3(0.25, 0, 0.97), v3(0, 1, 0)), hands: ['grip', 'relaxed'], fire: v3(0, 0.515, 0),
  },
  taper: {
    stuff: (s) => { s.tube([v3(0, -0.06, 0), v3(0, 0.1, 0), v3(0, 0.24, 0)], () => 0.0045, 6, { color: () => linear(0xc9a44a) }); },
    right: grip(v3(0, 0, 0), v3(0.3, 0, 0.95), v3(0, 1, 0)), hands: ['grip', 'grip'], fire: v3(0, 0.235, 0),
  },
  staff: {
    stuff: (s) => {
      s.tube([v3(0, -1.06, 0), v3(0, -0.3, 0), v3(0, 0.46, 0)], (t) => 0.0125 + 0.003 * t, 8, { color: barkOf(WOOD, 4) });
      s.blob(place(0, 0.475, 0, 0.026, 0.026, 0.026), 8, shade(WOOD, 0.8));
    },
    right: grip(v3(0, 0, 0), v3(0.2, 0, 0.98), v3(0, 1, 0)), hands: ['grip', 'relaxed'],
  },
  machtah: {
    metal: 'silverVessel',
    solid: (s) => {
      s.tube([v3(0, 0, -0.1), v3(0, 0, 0.1), v3(0, 0.004, 0.31)], () => 0.0105, 8, { domeStart: true });
      s.turned([[0.0001, -0.02], [0.075, -0.02], [0.105, -0.004], [0.118, 0.034], [0.112, 0.034], [0.098, 0.002], [0.07, -0.012], [0.0001, -0.013]], 20, place(0, 0, 0.42));
    },
    load: (s) => heap(s, 7, 26, 0.078, 0.035, v3(0, 0.008, 0.42), 0.017, (k) => (k > 0.45 ? shade(COAL, 0.4 + k) : shade(ASH, 0.35 + k))),
    right: grip(v3(0, 0, 0), v3(0.89, 0.05, 0.4), v3(-0.4, 0.1, 0.9)), left: grip(v3(0, -0.012, 0.2), v3(-0.75, 0.05, 0.65), v3(0.6, 0, 0.75)),
    hands: ['grip', 'grip'],
  },
  mizrak: {
    metal: 'pureGold',
    solid: (s, plain) => { s.turned([[0.0001, 0.004], [0.012, 0], [0.03, 0.012], [0.07, 0.045], [0.102, 0.095], [0.112, 0.132], [0.106, 0.132], [0.095, 0.095], [0.062, 0.05], [0.0001, 0.018]], plain ? 12 : 22, UP); },
    load: (s) => liquid(s, 0.096, 0.1, BLOOD),
    ...cradle(0.083, 0.058), hands: ['support', 'support'],
  },
  ketores_bowl: {
    metal: 'pureGold',
    solid: (s) => {
      s.tube([v3(0, 0, -0.08), v3(0, 0, 0.04), v3(0, 0.006, 0.13)], () => 0.0085, 8, { domeStart: true });
      s.turned([[0.0001, -0.03], [0.03, -0.028], [0.058, -0.004], [0.066, 0.028], [0.061, 0.028], [0.05, 0], [0.0001, -0.018]], 18, place(0, 0, 0.19));
    },
    load: (s) => heap(s, 3, 22, 0.045, 0.022, v3(0, 0.014, 0.19), 0.011, (k) => shade(linear(0x6b3f1e), 0.7 + 0.7 * k)),
    right: grip(v3(0, 0, 0), v3(0.89, 0.05, 0.4), v3(-0.4, 0.1, 0.9)), left: grip(v3(0.01, -0.036, 0.19), v3(-0.8, 0.05, 0.6), v3(0.6, 0.05, 0.8)),
    hands: ['grip', 'support'],
  },
  kuz: jug(1, 'pureGold', linear(0xb59a2e)),
  tzelochis: jug(1.15, 'pureGold', WATER),
  water_jug: jug(1.55, null, WATER),
  trumpet: {
    metal: 'silverVessel',
    solid: (s) => { s.turned([[0.0001, 0], [0.011, 0], [0.012, 0.006], [0.0065, 0.02], [0.0068, 0.3], [0.0085, 0.42], [0.013, 0.48], [0.028, 0.52], [0.046, 0.535], [0.043, 0.535], [0.024, 0.515], [0.0001, 0.47]], 14, new THREE.Matrix4().makeRotationX(Math.PI / 2)); },
    right: grip(v3(0, 0, 0.14), v3(0.86, 0.48, 0.1), v3(0, 0, 1)), left: grip(v3(0, 0, 0.27), v3(-0.82, 0.5, 0.16), v3(0, 0, 1)), hands: ['grip', 'grip'],
  },
  shofar: {
    stuff: (s) => {
      s.tube(spline([v3(0, 0, 0), v3(0, -0.012, 0.12), v3(0, 0.005, 0.25), v3(0, 0.075, 0.36), v3(0, 0.17, 0.41)], 18), (t) => lerp(0.0085, 0.033, t ** 1.3), 10,
        { color: (t, a) => shade([lerp(0.5, 0.16, t), lerp(0.36, 0.1, t), lerp(0.2, 0.06, t)], 0.85 + 0.15 * Math.sin(a * 3 + t * 30)) });
    },
    right: grip(v3(0, -0.01, 0.11), v3(0.86, 0.48, 0.1), v3(0, 0, 1)), left: grip(v3(0, 0, 0.23), v3(-0.82, 0.5, 0.16), v3(0, 0, 1)), hands: ['grip', 'grip'],
  },
  // The Kinnor of the Mikdash has seven strings, and that of the days of Mashiach has eight. Arachin 13b.
  harp: kinnor(7),
  harp_of_eight: kinnor(8),
  // One cymbal. It faces +X, and the hand is behind it.
  cymbal: {
    metal: 'corinthianBronze',
    solid: (s) => {
      s.turned([[0.0001, -0.022], [0.02, -0.02], [0.032, -0.006], [0.065, -0.003], [0.09, 0.001], [0.091, 0.003], [0.065, 0], [0.032, -0.003], [0.0001, -0.018]], 20, new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
      s.tube(spline([v3(-0.016, 0.045, 0), v3(-0.045, 0.04, 0), v3(-0.052, 0, 0), v3(-0.045, -0.04, 0), v3(-0.016, -0.045, 0)], 10), () => 0.0065, 6);
    },
    // The one in the left hand is turned half round.
    right: grip(v3(-0.052, 0, 0), v3(0.15, 0.2, 0.97), v3(0, 1, 0)), left: grip(v3(-0.052, 0, 0), v3(0.15, 0.2, -0.97), v3(0, 1, 0)), hands: ['grip', 'grip'],
  },
  cymbals: { hands: ['grip', 'grip'] },
  lulav: {
    stuff: (s) => {
      const green = linear(0x5d7a35);
      s.tube([v3(0, -0.1, 0), v3(0, 0.3, 0), v3(0, 0.62, 0.005)], (t) => lerp(0.0125, 0.004, t ** 2), 7, { color: (t, a) => shade(green, 0.85 + 0.2 * Math.sin(a * 6) + 0.2 * t), domeEnd: true });
      const rand = randomFrom(12);
      // Three branches of myrtle on the right and two of willow on the left.
      for (const [x, z] of [[-0.013, 0.008], [-0.016, -0.004], [-0.008, -0.013], [0.015, 0.006], [0.016, -0.007]] as const) {
        const willow = x > 0;
        for (let i = 0; i < 9; i++) {
          const [y, a] = [0.06 + i * (willow ? 0.032 : 0.036), i * 2.1 + x * 90];
          const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)).setPosition(x * 1.5 + Math.sin(a) * -0.011, y + rand() * 0.01, z * 1.5 + Math.cos(a) * 0.011);
          s.blob(lean.scale(v3(0.005, willow ? 0.03 : 0.015, 0.0022)), 4, willow ? linear(0x7f9a5c) : linear(0x3f5f2c));
        }
      }
      for (const y of [0.01, 0.045]) s.tube(Array.from({ length: 9 }, (_, i) => v3(Math.cos((i / 8) * TAU) * 0.021, y, Math.sin((i / 8) * TAU) * 0.021)), () => 0.0035, 4, { color: () => linear(0xb7a760) });
    },
    right: grip(v3(0, -0.02, 0), v3(0.3, 0, 0.95), v3(0, 1, 0)), hands: ['grip', 'grip'],
  },
  esrog: {
    stuff: (s) => {
      s.turned([[0.0001, -0.05], [0.018, -0.046], [0.032, -0.02], [0.033, 0.01], [0.022, 0.036], [0.009, 0.048], [0.006, 0.058], [0.0001, 0.061]], 12, UP, { color: (i, a) => shade(linear(0xe2bd22), 0.88 + 0.12 * Math.sin(a * 5 + i * 2)) });
    },
    left: grip(v3(0, 0, 0), v3(-0.4, 0.1, 0.9), v3(0, 1, 0)), hands: ['grip', 'grip'],
  },
  wood_log: {
    stuff: (s) => { billet(s, 0.047, 0, -0.05, 1); billet(s, 0.047, 0, 0.055, 6); },
    ...under(0.17, -0.052), hands: ['support', 'support'],
  },
  one_log: {
    stuff: (s) => billet(s, 0.056, 0.006, 0, 3),
    ...under(0.17, -0.054), hands: ['support', 'support'],
  },
  magrefah: tool((s) => {
    // Flat, with a low wall behind and at the sides.
    s.turned([[0.0001, -0.014], [0.085, -0.014], [0.108, 0.002], [0.118, 0.034], [0.111, 0.034], [0.098, 0.006], [0.0001, -0.006]], 14, place(0, 0, 1.04, 1, 1, 1.2));
  }),
  tzinora: tool((s) => {
    s.tube([v3(-0.062, 0, 0.95), v3(0, 0, 0.935), v3(0.062, 0, 0.95)], () => 0.0095, 6, { domeStart: true, domeEnd: true });
    for (const x of [-0.06, 0, 0.06]) s.tube(spline([v3(x, 0, 0.945), v3(x, -0.012, 1.05), v3(x, 0.004, 1.15)], 5), (t) => lerp(0.0085, 0.004, t), 6, { domeEnd: true });
  }),
  /** Branches a little wider than his shoulders, tied with two cords. */
  wood_bundle: {
    stuff: (s) => {
      for (const [i, [y, z]] of ([[0, 0], [0.055, 0.03], [0.02, -0.06], [-0.05, 0.035], [-0.045, -0.035], [0.012, 0.075]] as const).entries()) {
        const [from, to] = [-0.45 - 0.03 * Math.sin(i * 2.1), 0.45 + 0.03 * Math.cos(i * 3.7)];
        s.tube([v3(from, y, z), v3(0, y * 0.9 + 0.008 * Math.sin(i * 5), z * 0.9), v3(to, y * 1.05, z * 1.05)], () => 0.034 - 0.003 * (i % 3), 6, {
          color: (t, a) => (t <= 0 || t >= 1 ? linear(0xb98a56) : barkOf(WOOD, i + 2)(t, a)), domeStart: false, domeEnd: false,
        });
      }
      for (const x of [-0.25, 0.25]) s.tube(Array.from({ length: 9 }, (_, i) => v3(x, Math.cos((i / 8) * TAU) * 0.096, 0.006 + Math.sin((i / 8) * TAU) * 0.108)), () => 0.008, 4, { color: () => linear(0xb59a63) });
    },
    ...under(0.2, -0.085), hands: ['support', 'support'],
  },
  omer_sheaf: {
    stuff: (s) => {
      const rand = randomFrom(41);
      for (let i = 0; i < 38; i++) {
        const [r, a] = [Math.sqrt((i + 0.5) / 38), i * 2.4];
        const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
        const tall = 0.27 + 0.05 * rand();
        const straw = shade(linear(0xcfa64e), 0.75 + 0.4 * rand());
        s.tube([v3(x * 0.075, -0.27, z * 0.075), v3(x * 0.035, 0, z * 0.035), v3(x * 0.085, tall, z * 0.085)], () => 0.0055, 4, { color: () => straw });
        s.blob(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(z * 0.5, 0, -x * 0.5)).setPosition(x * 0.1, tall + 0.035, z * 0.1).scale(v3(0.0095, 0.042, 0.0095)), 5, shade(straw, 1.15));
      }
      s.tube(Array.from({ length: 13 }, (_, i) => v3(Math.cos((i / 12) * TAU) * 0.046, 0, Math.sin((i / 12) * TAU) * 0.046)), () => 0.009, 5, { color: () => linear(0x9c7a34) });
    },
    ...pairOf(grip(v3(-0.052, -0.055, 0), v3(0.35, 0, 0.94), v3(0, 1, 0))), hands: ['support', 'support'],
  },
  omer_vessel: {
    metal: 'pureGold',
    solid: (s) => {
      s.turned([[0.0001, 0.01], [0.05, 0.01], [0.054, 0], [0.056, 0.012], [0.031, 0.027], [0.068, 0.045], [0.117, 0.088], [0.136, 0.13], [0.145, 0.136], [0.13, 0.127], [0.0001, 0.11]], 18, UP);
      for (const k of SIDES) s.tube(spline([v3(k * 0.122, 0.068, 0), v3(k * 0.166, 0.072, 0), v3(k * 0.184, 0.1, 0), v3(k * 0.17, 0.13, 0), v3(k * 0.138, 0.13, 0)], 10), () => 0.0075, 6);
    },
    load: (s) => flour(s, 0.131, 0.122, 0.044, true),
    ...pairOf(grip(v3(-0.18, 0.1, 0), v3(0.25, 0, 0.97), v3(0, 1, 0))), hands: ['grip', 'grip'],
  },
  bikkurim_basket: basket((s) => {
    const fruit = [0x6e1423, 0x3c1f4a, 0xc9972f, 0x8f2b1e, 0x74823a, 0x5c3a1c].map(linear);
    heap(s, 23, 30, 0.112, 0.065, v3(0, 0.115, 0), 0.024, (k) => fruit[Math.floor(k * 5.99)]!);
  }),
  mincha: basket((s) => flour(s, 0.13, 0.108, 0.05, true)),
  loaves: basket((s) => {
    const crust = [0xc68a45, 0xb9783a, 0xd29a55].map(linear);
    heap(s, 31, 13, 0.092, 0.06, v3(0, 0.112, 0), 0.044, (k) => crust[Math.floor(k * 2.99)]!);
  }),
  teni: {
    metal: 'pureGold',
    solid: (s) => {
      s.turned([[0.0001, 0.004], [0.085, 0], [0.1, 0.02], [0.118, 0.06], [0.128, 0.1], [0.145, 0.132], [0.136, 0.132], [0.12, 0.09], [0.0001, 0.07]], 20, UP, { radius: (i, a) => (i > 1 && i < 5 ? 1 + 0.025 * Math.sin(a * 12 + i * 3.1) : 1) });
      s.tube(Array.from({ length: 13 }, (_, i) => v3(Math.cos((i / 12) * Math.PI) * 0.136, 0.13 + Math.sin((i / 12) * Math.PI) * 0.1, 0)), () => 0.006, 6);
    },
    load: (s) => heap(s, 19, 34, 0.11, 0.03, v3(0, 0.1, 0), 0.02, (k) => shade(ASH, 0.45 + 0.7 * k)),
    ...cradle(0.112, 0.05), hands: ['support', 'support'],
  },
  keys: {
    metal: 'pureGold',
    solid: (s) => {
      s.tube(Array.from({ length: 25 }, (_, i) => v3(Math.sin((i / 24) * TAU) * 0.062, -0.062 + Math.cos((i / 24) * TAU) * 0.062, 0)), () => 0.0052, 6);
      for (const [x, z, lean, long] of [[-0.034, 0.008, -0.2, 0.2], [0, -0.008, 0.02, 0.24], [0.036, 0.006, 0.22, 0.18]] as const) {
        const at = (u: number, side = 0): V3 => v3(x + Math.sin(lean) * u + Math.cos(lean) * side, -0.112 - Math.cos(lean) * u, z);
        s.tube(Array.from({ length: 11 }, (_, i) => at(0.016 - Math.cos((i / 10) * TAU) * 0.02, Math.sin((i / 10) * TAU) * 0.02)), () => 0.004, 5);
        s.tube([at(0.036), at(long / 2), at(long)], () => 0.0058, 6, { domeEnd: true });
        for (const k of [0.72, 0.86, 0.98]) s.tube([at(long * k), at(long * k, 0.032)], () => 0.0046, 5, { domeEnd: true });
      }
    },
    right: grip(v3(0, -0.004, 0), v3(0.35, 0.05, 0.93), v3(0, 1, 0)), hands: ['grip', 'relaxed'],
  },
  limb: {
    stuff: (s) => {
      const meat = linear(0x8d3b30);
      const richMeat = linear(0x742a20);
      const fat = linear(0xeadfc2);
      const bone = linear(0xefe6d2);
      const salt = linear(0xfaf7f0);
      // Haunch with marbling & cream fat cap tapering into an exposed pale shank bone & knuckle.
      s.tube(spline([v3(-0.24, 0, 0), v3(-0.14, 0.018, 0.01), v3(0, 0.012, 0.02), v3(0.11, -0.004, 0)], 16), (t) => lerp(0.088, 0.036, smoothstep(t, 0.16, 0.92)), 12,
        { color: (t, a) => (Math.sin(a * 3 + t * 9) > 0.58 ? fat : shade(t < 0.45 ? richMeat : meat, 0.8 + 0.25 * Math.sin(a * 2 + t * 14))), domeStart: true, domeEnd: true });
      s.tube([v3(0.08, -0.004, 0), v3(0.21, 0, -0.015), v3(0.29, 0.004, -0.024)], (t) => lerp(0.021, 0.019, t), 9,
        { color: () => bone, domeEnd: true });
      s.blob(new THREE.Matrix4().makeTranslation(0.302, 0.004, -0.025).scale(v3(0.028, 0.022, 0.026)), 8, bone);
      // Fine white Melach Sedomis crystal flecks across the cut.
      for (const [fx, fy, fz] of [[-0.14, 0.068, 0.015], [-0.08, 0.072, -0.02], [-0.02, 0.062, 0.03], [0.04, 0.046, 0.01], [-0.18, 0.056, -0.018]] as const) {
        s.blob(new THREE.Matrix4().makeTranslation(fx, fy, fz).scale(v3(0.009, 0.008, 0.009)), 5, salt);
      }
    },
    ...under(0.13, -0.06), hands: ['support', 'support'],
  },
  sudar: {
    stuff: (s) => {
      s.tube([v3(0, -0.22, 0), v3(0, 0.3, 0), v3(0, 0.82, 0)], () => 0.0115, 7, { color: barkOf(WOOD, 2), domeEnd: true });
      for (const face of [1, -1]) {
        s.grid(10, 14, (i, j, o) => {
          const [v, u] = [i / 10, j / 14];
          o.x = 0.012 + u * 0.58;
          o.y = lerp(0.8, 0.34, v) - 0.1 * u * u;
          o.z = 0.055 * Math.sin(u * 7.5 + v * 2) * Math.min(1, u * 2) + face * 0.002;
          [o.r, o.g, o.b] = shade(LINEN, 0.9 + 0.1 * Math.cos(u * 7.5 + v * 2));
        }, { outward: v3(0, 0, face) });
      }
    },
    right: grip(v3(0, -0.02, 0), v3(0.3, 0, 0.95), v3(0, 1, 0)), left: grip(v3(0, -0.14, 0), v3(-0.5, 0, 0.87), v3(0, 1, 0)), hands: ['grip', 'grip'],
  },
  lechem_tray: {
    metal: 'pureGold',
    solid: (s) => {
      s.grid(1, 1, (i, j, o) => { o.x = (j - 0.5) * 0.5; o.z = (i - 0.5) * 0.3; o.y = 0; }, { outward: v3(0, 1, 0) });
      s.grid(1, 1, (i, j, o) => { o.x = (j - 0.5) * 0.5; o.z = (i - 0.5) * 0.3; o.y = -0.012; }, { outward: v3(0, -1, 0) });
      s.tube([v3(-0.25, 0, -0.15), v3(0.25, 0, -0.15), v3(0.25, 0, 0.15), v3(-0.25, 0, 0.15), v3(-0.25, 0, -0.15)], () => 0.009, 5);
    },
    // The loaves have walls that stand up at both ends. Menachos 94b.
    load: (s) => {
      for (let k = 0; k < 3; k++) {
        s.grid(14, 6, (i, j, o) => {
          const [u, w] = [(i / 14) * 2 - 1, (j / 6) * 2 - 1];
          const rise = smoothstep(Math.abs(u), 0.62, 0.95);
          o.x = u * lerp(0.23, 0.205, rise);
          o.y = 0.02 + k * 0.04 + rise * (0.11 - k * 0.02) + 0.008 * (1 - w * w);
          o.z = w * 0.12;
          [o.r, o.g, o.b] = shade(linear(0xc68a45), 0.8 + 0.2 * Math.sin(u * 9 + k) * Math.sin(w * 5) + 0.15 * (1 - w * w));
        }, { outward: v3(0, 1, 0) });
      }
    },
    ...under(0.22, -0.018), hands: ['support', 'support'],
  },
  /**
   * One of the two rows of the Shulchan: six loaves, one on the other, as large as those of the model. Each is "like an
   * open chest", with its two ends folded up. Menachos 94b.
   */
  lechem_row: {
    stuff: (s) => {
      const [wide, deep, high] = [0.84 * AMAH, AMAH, AMAH / 3];
      const [crust, toast, crumb, base] = [linear(0xe2b164), linear(0xc88d48), linear(0xf8e6bc), linear(0xe8c47e)];
      // The folded dough: thicker bevelled upper lip and warm wheat-bounce underside (vertex color floor >= 0.72).
      const outline: readonly (readonly [z: number, y: number, color: RGB])[] = [
        [0.495, 0.90, crust], [0.5, 0.5, crust], [0.47, 0.12, crust], [0.36, 0, base], [-0.36, 0, base], [-0.47, 0.12, crust],
        [-0.5, 0.5, crust], [-0.495, 0.90, crust], [-0.465, 1.0, toast], [-0.42, 0.97, crust], [-0.39, 0.48, crumb], [-0.33, 0.24, crumb], [0.33, 0.24, crumb], [0.39, 0.48, crumb], [0.42, 0.97, crust], [0.465, 1.0, toast],
      ];
      const n = outline.length;
      for (let k = 0; k < 6; k++) {
        const [x, y, tone] = [0.006 * Math.sin(k * 2.3), k * 0.345 * AMAH, 0.96 + 0.08 * ((k * 0.618) % 1)];
        const put = (o: { x: number; y: number; z: number; r: number; g: number; b: number }, side: number, [z, up, color]: readonly [number, number, RGB], dim = 1): void => {
          o.x = x + side * wide / 2; o.y = y + up * high; o.z = z * deep;
          [o.r, o.g, o.b] = shade(color, tone * dim);
        };
        s.grid(1, n, (i, j, o) => put(o, i * 2 - 1, outline[j % n]!), { closed: true });
        // The sides, where it is open: the thickness of the dough.
        for (const side of SIDES) {
          s.grid(1, 7, (i, j, o) => put(o, side, outline[i ? [15, 14, 13, 12, 11, 10, 9, 8][j]! : [0, 1, 2, 3, 4, 5, 6, 7][j]!]!, 0.94), { outward: v3(side, 0, 0) });
        }
      }
    },
    ...cradle(0.43 * AMAH, 0.032, -0.15), hands: ['support', 'support'],
  },
  /** One of the two golden bowls of frankincense. */
  bazich: {
    metal: 'pureGold',
    solid: (s) => { s.turned([[0.0001, 0], [0.056, 0], [0.056, 0.012], [0.024, 0.034], [0.034, 0.058], [0.086, 0.106], [0.096, 0.162], [0.088, 0.16], [0.074, 0.112], [0.0001, 0.085]], 14, UP); },
    load: (s) => { s.blob(place(0, 0.135, 0, 0.083, 0.052, 0.083), 10, linear(0xf3ead4)); },
    ...cradle(0.06, 0.07), hands: ['support', 'support'],
  },
};

// ---------------------------------------------------------------------------
// People. One geometry for each garment, face and shape of the hands.
// ---------------------------------------------------------------------------

const PELVIS = 0, SPINE = 1, HEAD = 2, ARM = 3, LEG = 9, BONES = 15;
const HIP = v3(0.088, 0.9, 0);
const ANKLE = 0.085;
const THIGH = 0.409, SHIN = 0.4085;
const SHOULDER = v3(...MAN.shoulder);
const SIDES = [-1, 1] as const;

const LINEN = linear(0xe9e3d3);
const TECHEILES = linear(0x1f4f95), ARGAMAN = linear(0x6b1f5c), TOLAAS = linear(0xa82530), GOLD = linear(0xd9a63a);
const SKINS = [0xc68f6c, 0xb9805c, 0xcf9c7b, 0xa87250, 0xbf8a68].map(linear);
const HAIRS = [0x1c120c, 0x3a2415, 0x261810, 0x8c857c, 0x50331f, 0xbdb8ae].map(linear);
const COATS = [0x8c4a3a, 0x5b7391, 0x73805a, 0xb98d45, 0x6f5a40, 0x7a3f52, 0x3f6a6a, 0xa56f3c].map(linear);
const MODERN_SUITS = [0x15161c, 0x17181f, 0x1b2842, 0x283446, 0x1e2028].map(linear);
const MODERN_TROUSERS = linear(0x14161e);
const MODERN_SHIRT = linear(0xf2efe6);
const MODERN_HAT = linear(0x121319);
const MODERN_FUR = linear(0x2d1e14);

/** Puts the points of one part on one to four bones. */
function bind(geometry: THREE.BufferGeometry, weigh: (x: number, y: number, z: number, set: (bone: number, weight: number) => void) => void, uvScale = 0): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const index = new Uint16Array(position.count * 4);
  const weight = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    let k = 0;
    let sum = 0;
    weigh(position.getX(i), position.getY(i), position.getZ(i), (bone, w) => {
      if (w <= 0.001) return;
      if (k === 4) throw new Error('Too many bones on one point');
      index[i * 4 + k] = bone; weight[i * 4 + k] = w;
      sum += w; k++;
    });
    for (let j = 0; j < k; j++) weight[i * 4 + j]! /= sum;
  }
  if (uvScale > 0 && geometry.hasAttribute('uv')) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
  } else {
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(position.count * 2), 2));
  }
  geometry.deleteAttribute('follow');
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  return geometry;
}

/** A robe goes with the trunk above the hips. Below them it hangs over both legs. */
const robed = (x: number, y: number, _z: number, set: (bone: number, weight: number) => void): void => {
  const trunk = smoothstep(y, 0.92, 1.14);
  if (trunk > 0) { set(SPINE, trunk); set(PELVIS, 1 - trunk); return; }
  const leg = smoothstep(0.92 - y, 0, 0.28);
  const shin = smoothstep(0.64 - y, 0, 0.3);
  const left = 0.5 + 0.4 * clamp(x / 0.12, -1, 1);
  set(PELVIS, 1 - leg);
  for (const side of [0, 1]) {
    const w = leg * (side ? left : 1 - left);
    set(LEG + side * 3, w * (1 - shin));
    set(LEG + side * 3 + 1, w * shin);
  }
};
const rigid = (bone: number) => (_x: number, _y: number, _z: number, set: (bone: number, weight: number) => void): void => set(bone, 1);

/** Heights of the upper and the lower edge of the sash. */
const SASH = { from: 1.175, to: 1.075 } as const;

/** The seven Torah-yarn bands of the Avnet (Shemos 28:39, 39:29; Yoma 71b–72b), from upper to lower edge. */
const AVNET_BANDS: readonly RGB[] = [TECHEILES, LINEN, ARGAMAN, LINEN, TOLAAS, LINEN, TECHEILES];
/** The six vertical stripes of the hanging Avnet ends. */
const AVNET_TAIL_STRIPES: readonly RGB[] = [LINEN, TECHEILES, LINEN, ARGAMAN, LINEN, TOLAAS];

/** A subtle tileable woven-linen roughness map (NoColorSpace; pixel 0,0 is neutral so smooth skin stays matte). */
let linenRoughnessTex: THREE.DataTexture | null = null;
function getLinenRoughnessMap(): THREE.DataTexture {
  if (linenRoughnessTex) return linenRoughnessTex;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // Diagonal tashbetz diamond weave + fine warp/weft thread grain
      const u = x / n;
      const v = y / n;
      const diamond = Math.abs(((u * 4 + v * 4) % 1) - 0.5) + Math.abs(((u * 4 - v * 4 + 4) % 1) - 0.5);
      const cell = diamond > 0.42 && diamond < 0.56 ? -18 : diamond > 0.85 ? -10 : 8;
      const warp = ((x & 1) === 0 ? 1 : -1) * 7 * ((y & 1) === 0 ? 1 : -1);
      const val = x === 0 && y === 0 ? 228 : clamp(Math.round(228 + cell + warp), 196, 250);
      const k = (y * n + x) * 4;
      data[k] = val;
      data[k + 1] = val;
      data[k + 2] = val;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  linenRoughnessTex = tex;
  return tex;
}

/** The place of the headgear among the parts that `plainHead` gives. */
const HEADGEAR = 3;

/** A Migba'as by itself, in the space of the bone of the head, for the one from whose head it is lifted. */
function sculptMigbaas(): THREE.BufferGeometry {
  const parts = plainHead({ skin: SKINS[0]!, hair: HAIRS[0]!, beard: 0, turban: 'migbaas', cloth: LINEN });
  const migbaas = parts[HEADGEAR]!;
  for (const part of parts) if (part !== migbaas) part.dispose();
  return bind(migbaas.translate(0, MAN.skull - MAN.neck, 0), rigid(HEAD));
}

/** `uncovered`: his headgear is a mesh of its own. With `detail` his clothes are cut from fewer rows, and his head, hands and feet lose the corners that nobody can see. */
function sculptPerson(role: LivingRole, seed: number, hands: readonly [PlainHand, PlainHand], detail: number, era?: TempleEraId, uncovered = false): THREE.BufferGeometry {
  const rand = randomFrom(seed * 977 + 13);
  const plainer = (part: THREE.BufferGeometry): THREE.BufferGeometry => {
    if (!detail) return part;
    const out = simplifyGeometry(part, detail);
    part.dispose();
    return out;
  };
  const modern = role === 'israelite' && era === 'bayis_shlishi';
  const modernStyle = modern ? (seed % 3 === 0 ? 'chabad' : seed % 3 === 1 ? 'chassidish' : 'sefardi') : null;
  const cut = detail ? { rows: 11, cols: 18 } : role === 'kohen' ? { rows: 16, cols: 26 } : {};
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const skin = pick(SKINS);
  const gadol = role === 'kohen_gadol' || role === 'kohen_gadol_lavan';
  const hair = gadol ? linear(0x9a948b) : pick(HAIRS);
  const coat = modern
    ? (modernStyle === 'chassidish' ? MODERN_SUITS[0]! : modernStyle === 'chabad' ? MODERN_SUITS[1]! : pick(MODERN_SUITS))
    : pick(COATS);
  const belt = modern ? MODERN_HAT : pick(COATS);
  const cloth: RGB = modern ? MODERN_TROUSERS : role === 'levi' ? linear(0xd6cbb0) : role === 'israelite' ? shade(linear(0xd8cdb4), 0.85 + 0.15 * rand()) : LINEN;
  const parts: THREE.BufferGeometry[] = [];

  const head = plainHead({
    skin, hair, beard: gadol ? 0.07 : 0.022 + 0.05 * rand(),
    turban: gadol ? 'mitznefes' : role === 'kohen' ? 'migbaas' : 'levi',
    cloth: role === 'israelite' ? pick([linear(0xe0d7c0), linear(0xc9b48d), linear(0xcdbb98), shade(coat, 1.15)]) : role === 'levi' ? linear(0xddd3ba) : LINEN,
    accent: role === 'levi' ? TECHEILES : undefined,
  });
  if (uncovered) head.splice(HEADGEAR, 1)[0]!.dispose();
  if (modern) {
    // Replace the ancient headwrap with contemporary Yom Tov headwear (fedora, shtreimel, or velvet kippah).
    head[HEADGEAR]!.dispose();
    const hat = new Sculpt();
    const hatZ = -0.008;
    if (modernStyle === 'chabad') {
      // Pinched dark Borsalino fedora: oval brim, ribbon band, and tapered crown.
      hat.turned([
        [0.08, 0.058], [0.145, 0.054], [0.148, 0.06], [0.098, 0.068],
        [0.096, 0.092], [0.088, 0.135], [0.076, 0.162], [0.001, 0.156],
      ], 18, UP, { color: (i) => (i === 4 ? shade(MODERN_HAT, 0.72) : MODERN_HAT) });
    } else if (modernStyle === 'chassidish') {
      // Fur shtreimel crown ring with dark velvet flat top.
      hat.turned([
        [0.075, 0.052], [0.13, 0.054], [0.142, 0.09], [0.138, 0.132], [0.118, 0.148],
        [0.07, 0.144], [0.001, 0.142],
      ], 20, UP, { color: (i, a) => (i >= 5 ? MODERN_HAT : shade(MODERN_FUR, 0.88 + 0.18 * Math.sin(a * 11 + i * 2))) });
    } else {
      // Snug dark velvet kippah seated cleanly on the crown.
      hat.turned([
        [0.076, 0.072], [0.078, 0.086], [0.066, 0.108], [0.04, 0.124], [0.001, 0.128],
      ], 16, UP, { color: () => MODERN_HAT });
    }
    const hatGeo = hat.build();
    hatGeo.scale(0.96, 1, 1.09);
    hatGeo.translate(0, 0, hatZ + (modernStyle === 'sefardi' ? -0.018 : 0));
    head[HEADGEAR] = hatGeo;
  }
  head.forEach((part, i) => {
    // The neck stays on the trunk up to the collar and only turns with the head where it enters the skull (the pivot is at 1.524),
    // so a bow cannot swing its lower back edge out through the robe. The face and turban follow the head from the chin up.
    const [from, to] = i === 2 ? [1.49, 1.545] : [1.45, 1.53];
    parts.push(bind(plainer(part.translate(0, MAN.skull, 0)), (_x, y, _z, set) => { const k = smoothstep(y, from, to); set(HEAD, k); set(SPINE, 1 - k); }));
  });

  const robe = (y: number, theta: number): RGB => {
    // Subtle woven tashbetz diamond linen shading so close cloth harmonizes with hero Kohanim.
    const warp = Math.sin(y * 220) * Math.cos(theta * 42);
    const diamond = Math.sin((y * 55 + theta * 10)) * Math.sin((y * 55 - theta * 10));
    const weave = 0.955 + 0.032 * warp + 0.025 * diamond;
    if (modern) {
      const front = Math.abs(theta > Math.PI ? theta - TAU : theta);
      const collarOpen = 0.34 - Math.max(0, 1.476 - y) * 1.15;
      if (y > 1.24 && front < collarOpen) return shade(MODERN_SHIRT, 0.96 + 0.03 * warp);
      const hemY = modernStyle === 'chassidish' ? 0.24 : 0.78;
      if (y < hemY) return shade(MODERN_TROUSERS, 0.94 + 0.04 * diamond);
      if (modernStyle === 'chassidish' && y > 1.07 && y < 1.14) return shade(MODERN_HAT, 0.85);
      return shade(coat, 0.94 + 0.04 * diamond);
    }
    if (role === 'levi') return (y > 0.15 && y < 0.185) || (y > 0.11 && y < 0.125) ? TECHEILES : shade(cloth, weave);
    // The people wear a coat over a tunic, in its own colour.
    if (role === 'israelite') return y < 0.3 ? shade(cloth, weave) : y < 0.34 ? shade(belt, 0.9) : shade(coat, weave);
    return shade(cloth, weave);
  };
  parts.push(bind(plainSheet({ ...cut, from: 1.476, to: 0.06, seed: seed % 5, tint: robe, edges: modern ? [modernStyle === 'chassidish' ? 0.24 : 0.78, 1.24] : role === 'levi' ? [0.185, 0.15, 0.125, 0.11] : role === 'israelite' ? [0.3, 0.34] : [] }), robed, role === 'kohen' || role === 'kohen_gadol_lavan' ? 10 : 6));
  if (role === 'kohen_gadol') {
    // The Me'il of techeiles with its bells, and the Ephod over it.
    parts.push(bind(plainSheet({ from: 1.462, to: 0.4, seed: 2, out: 0.016, rows: 10, edges: [0.425], tint: (y) => (y < 0.425 ? shade(TECHEILES, 0.7) : TECHEILES) }), robed));
    const hem = new Sculpt();
    // Bells and pomegranates by turns.
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const z = Math.cos(a);
      hem.blob(place(Math.sin(a) * 0.219, 0.397, z * (z > 0 ? 0.162 : 0.175), 0.0125, 0.017, 0.0125), 6, i % 2 ? shade(GOLD, 1.3) : [ARGAMAN, TECHEILES, TOLAAS][(i / 2) % 3]!);
    }
    parts.push(bind(hem.build(), robed));
    const woven = (y: number, theta: number): RGB => {
      // Gold among wool of three colours and linen. From a few steps away they run together.
      const c = [TECHEILES, ARGAMAN, TOLAAS, LINEN][euclideanModulo(Math.round(theta * 7), 4)]!;
      const k = 0.2 + 0.06 * Math.sin(y * 90);
      return [lerp(GOLD[0] * 0.8, c[0], k), lerp(GOLD[1] * 0.75, c[1], k), lerp(GOLD[2] * 0.9, c[2], k)];
    };
    parts.push(bind(plainSheet({ from: 1.16, to: 0.5, seed: 2, out: 0.026, theta: [0.62, TAU - 0.62], cols: 30, rows: 8, tint: woven }), robed));
    parts.push(bind(plainSheet({ from: 1.4, to: 1.12, seed: 1, out: 0.03, theta: [-0.75, 0.75], cols: 12, rows: 6, flat: true, tint: woven }), robed));
    const stones = new Sculpt();
    // The twelve stones of the Choshen, in their rows of three.
    const gems = [0xa3142a, 0x2f8f4a, 0xd8662b, 0x2c6b8f, 0x1f3f9c, 0xdfe6ea, 0xc98a2b, 0x7c8f9c, 0x6b2f9c, 0x2fa09a, 0x141414, 0x7fae4a].map(linear);
    for (let i = 0; i < 12; i++) stones.blob(place(0.056 - (i % 3) * 0.056, 1.345 - Math.floor(i / 3) * 0.045, 0.163 - Math.abs((i % 3) - 1) * 0.006, 0.019, 0.015, 0.008), 6, gems[i]!);
    for (const s of SIDES) stones.blob(place(s * 0.115, 1.435, 0.01, 0.026, 0.014, 0.026), 8, linear(0x23160f));
    parts.push(bind(stones.build(), rigid(SPINE)));
    const tzitz = new Sculpt();
    tzitz.tube(Array.from({ length: 15 }, (_, i) => { const a = lerp(-1.5, 1.5, i / 14); return v3(Math.sin(a) * 0.084, MAN.skull + 0.056, Math.cos(a) * 0.1 - 0.002); }), () => 0.0085, 5, { color: () => shade(GOLD, 1.25) });
    parts.push(bind(tzitz.build(), rigid(HEAD)));
  }
  // The sash, and its two ends that hang in front. The Avnet of the Kohen Gadol is girded over the Kesones and under the Me'il,
  // so in the golden garments it is hidden and only the belt of the Ephod shows. Vayikra 8:7.
  const sash = (y: number): RGB => (role === 'kohen_gadol_lavan' ? shade(LINEN, 0.94 - 0.08 * Math.max(0, Math.sin(y * 260)))
    : shade(role === 'levi' ? TECHEILES : belt, 0.85 + 0.15 * Math.sin(y * 260)));
  if (role === 'kohen') {
    // Discrete per-band geometry eliminates coarse vertex-color interpolation (no muddy mauve waist blur).
    const bandCount = AVNET_BANDS.length;
    const bandCols = detail ? 18 : 24;
    for (let bi = 0; bi < bandCount; bi++) {
      const top = lerp(SASH.from, SASH.to, bi / bandCount);
      const bot = lerp(SASH.from, SASH.to, (bi + 1) / bandCount);
      const bandColor = AVNET_BANDS[bi]!;
      const edgeRelief = bi === 0 || bi === bandCount - 1 ? 0.0135 : 0.016;
      parts.push(bind(plainSheet({
        from: top, to: bot, seed: 0, out: edgeRelief, rows: 1, cols: bandCols, flat: true,
        tint: (_y, theta) => shade(bandColor, 0.96 + 0.04 * Math.cos(theta * 28)),
      }), robed));
    }
    for (const [a, b, end] of [[-0.2, 0.02, 0.34], [0.06, 0.26, 0.4]] as const) {
      const sc = AVNET_TAIL_STRIPES.length;
      for (let si = 0; si < sc; si++) {
        const ta = lerp(a, b, si / sc);
        const tb = lerp(a, b, (si + 1) / sc);
        const stripe = AVNET_TAIL_STRIPES[si]!;
        parts.push(bind(plainSheet({
          from: 1.08, to: end, seed: 0, out: 0.029, theta: [ta, tb], cols: 1, rows: detail ? 3 : 6, flat: true,
          tint: (y) => shade(stripe, y < end + 0.04 ? 0.8 : 0.98),
        }), robed));
      }
    }
  } else if (role !== 'kohen_gadol' && !modern) {
    parts.push(bind(plainSheet({ ...SASH, seed: 0, out: 0.013, rows: detail ? 3 : 6, cols: detail ? 18 : 24, flat: true, tint: sash }), robed));
    for (const [a, b, end] of [[-0.2, 0.02, role === 'kohen_gadol_lavan' ? 0.34 : 0.62], [0.06, 0.26, role === 'kohen_gadol_lavan' ? 0.4 : 0.68]] as const) {
      parts.push(bind(plainSheet({ from: 1.08, to: end, seed: 0, out: 0.028, theta: [a, b], cols: 5, rows: detail ? 3 : 7, flat: true, tint: sash }), robed));
    }
  }

  SIDES.forEach((s, side) => {
    const [upper, fore] = [ARM + side * 3, ARM + side * 3 + 1];
    const long = MAN.upperArm + MAN.foreArm;
    const elbow = SHOULDER.y - MAN.upperArm;
    const sleeve = new Sculpt();
    const rings = detail ? 8 : 11;
    const line = Array.from({ length: rings + 1 }, (_, i) => v3(s * SHOULDER.x, SHOULDER.y + 0.012 - (i / rings) * (long + 0.016), SHOULDER.z));
    const arm: RGB = role === 'israelite' ? coat : role === 'kohen_gadol' ? LINEN : cloth;
    sleeve.domeRows = detail ? 2 : 3;
    sleeve.tube(line, (t, a) => plainSleeve(t) * (1 + 0.05 * Math.sin(a * 3 + t * 16 + s) * Math.sin(t * Math.PI)), detail ? 8 : 11, {
      domeStart: true, color: (t, a) => (modern && t > 0.92 ? MODERN_SHIRT : shade(arm, 0.9 + 0.1 * Math.sin(a * 2 + t * 21 + s) - 0.15 * smoothstep(t, 0.985, 1))),
    });
    parts.push(bind(sleeve.build(), (_x, y, _z, set) => {
      const low = smoothstep(elbow + 0.05 - y, 0, 0.1);
      const top = 0.45 * smoothstep(y, SHOULDER.y - 0.06, SHOULDER.y + 0.03);
      set(fore, low); set(upper, (1 - low) * (1 - top)); set(SPINE, (1 - low) * top);
    }, 6));
    // The hand is in the space of its own bone.
    parts.push(bind(plainer(plainHand(hands[side]!, side === 1, skin)), rigid(ARM + side * 3 + 2)));
    parts.push(bind(plainer(plainFoot(side === 1, skin).translate(s * HIP.x, 0, 0)), (_x, y, _z, set) => { const k = smoothstep(y, 0.08, 0.16); set(LEG + side * 3 + 1, k); set(LEG + side * 3 + 2, 1 - k); }));
  });
  const body = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  // Generous and fixed, so no frame has to measure him again.
  body.boundingSphere = new THREE.Sphere(v3(0, 1.1, 0.15), 1.5);
  return body;
}

/** The space of each bone in the upright man. */
const INVERSES: readonly THREE.Matrix4[] = (() => {
  const out = Array.from({ length: BONES }, () => new THREE.Matrix4());
  const set = (bone: number, x: number, y: number, z: number): void => { out[bone]!.makeTranslation(-x, -y, -z); };
  set(PELVIS, 0, MAN.hip, 0); set(SPINE, 0, MAN.hip, 0); set(HEAD, 0, MAN.neck, 0);
  SIDES.forEach((s, side) => {
    set(ARM + side * 3, s * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    set(ARM + side * 3 + 1, s * SHOULDER.x, SHOULDER.y - MAN.upperArm, SHOULDER.z);
    set(LEG + side * 3, s * HIP.x, HIP.y, HIP.z);
    set(LEG + side * 3 + 1, s * HIP.x, HIP.y - THIGH, HIP.z);
    set(LEG + side * 3 + 2, s * HIP.x, 0, 0);
  });
  return out;
})();

// ---------------------------------------------------------------------------
// Materials and the cache
// ---------------------------------------------------------------------------

/** Flames on cards that turn to the eye, and the light that they throw on the floor. Each actor's are one draw. */
function flameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'flames of the living Avodah', uniforms: { uTime: { value: 0 } }, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aSpot;
      attribute vec4 aFlame;
      varying vec2 vPlace;
      varying vec4 vFlame;
      void main() {
        vFlame = aFlame;
        vec3 centre = (modelMatrix * vec4(aSpot.xyz, 1.0)).xyz;
        vec3 toEye = normalize(cameraPosition - centre);
        vec3 right = normalize(vec3(toEye.z, 0.0, -toEye.x) + vec3(1e-5, 0.0, 0.0));
        vec3 up = normalize(vec3(0.0, 1.0, 0.0) - toEye * toEye.y * 0.7);
        vec2 p = position.xy * 4.2;
        if (aFlame.w > 0.5) { right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, 1.0); p = position.xy * 2.0; }
        else p.y += 0.45;
        vPlace = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(centre + (right * p.x + up * p.y) * aSpot.w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vPlace;
      varying vec4 vFlame;
      ${GLSL_NOISE}
      void main() {
        float seed = vFlame.x * 37.7;
        float t = uTime * 1.7 + seed;
        float beat = 0.88 + 0.24 * tbNoise2(vec2(t * 1.9, seed + 3.0));
        if (vFlame.w > 0.5) {
          float fall = 1.0 - smoothstep(0.0, 1.0, length(vPlace));
          float core = pow(fall, 1.35);
          float inner = pow(fall, 3.0);
          vec3 poolCol = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.62, 0.22), inner) * core * beat * vFlame.z;
          gl_FragColor = vec4(poolCol, 0.0);
        } else {
          float y = max(vPlace.y, 0.0);
          float x = vPlace.x;
          x += (tbNoise2(vec2(t * 0.6, seed)) - 0.5) * 0.45 * y * y;
          x += (tbNoise2(vec2(x * 2.1 + seed, y * 2.3 - t * 1.35)) - 0.5) * 0.36 * smoothstep(0.05, 0.85, y);
          float v = y / (0.82 + 0.24 * tbNoise2(vec2(seed + 9.0, t * 1.1)));
          // Warm organic teardrop envelope (amber-gold outer + orange-amber core, no flat white diamond).
          float profile = pow(sin(3.1416 * clamp(v, 0.0, 1.0)), 0.85) * (1.0 - 0.42 * v);
          float wide = vFlame.y * 0.26 * profile + 1e-4;
          float inside = 1.0 - abs(x) / wide;
          float tipFade = 1.0 - smoothstep(0.68, 1.02, v);
          float body = smoothstep(0.0, 0.55, inside) * tipFade * smoothstep(-0.02, 0.08, vPlace.y);
          float heat = clamp(inside * 1.05, 0.0, 1.0) * (1.0 - 0.65 * v);
          vec3 light = mix(vec3(0.95, 0.14, 0.01), vec3(1.0, 0.34, 0.03), smoothstep(0.04, 0.48, heat));
          light = mix(light, vec3(1.0, 0.64, 0.18), smoothstep(0.45, 0.96, heat)) * body * mix(0.80, 1.25, heat);
          float r = length(vec2(vPlace.x, vPlace.y - 0.42));
          float halo = (exp(-3.4 * r * r) * 0.22 + exp(-2.8 * r) * 0.10) * (1.0 - smoothstep(0.95, 1.85, r));
          gl_FragColor = vec4(light + vec3(1.0, 0.48, 0.12) * halo * beat * vFlame.z, body * 0.78);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** What the actors of one material library share. A piece goes when the last actor that uses it goes. */
class Stock {
  private static readonly all = new WeakMap<MaterialLibrary, Stock>();
  static for(library: MaterialLibrary): Stock {
    let stock = Stock.all.get(library);
    if (!stock) Stock.all.set(library, (stock = new Stock(library)));
    return stock;
  }

  private readonly kept = new Map<string, { item: THREE.BufferGeometry | THREE.Material; users: number }>();
  private constructor(readonly library: MaterialLibrary) {}

  private take<T extends THREE.BufferGeometry | THREE.Material>(key: string, owner: string[], make: () => T): T {
    let entry = this.kept.get(key);
    if (!entry) this.kept.set(key, (entry = { item: make(), users: 0 }));
    entry.users++;
    owner.push(key);
    return entry.item as T;
  }
  geometry(key: string, owner: string[], make: () => THREE.BufferGeometry): THREE.BufferGeometry { return this.take(`geometry ${key}`, owner, make); }
  material<T extends THREE.Material>(key: string, owner: string[], make: () => T): T { return this.take(`material ${key}`, owner, make); }
  release(owner: string[]): void {
    for (const key of owner) {
      const entry = this.kept.get(key);
      if (!entry || --entry.users > 0) continue;
      entry.item.dispose();
      this.kept.delete(key);
    }
    owner.length = 0;
  }

  /** The cloth and skin of a person. Near a fire they have warm firelight; otherwise soft moonlight at night. */
  cloth(owner: string[], warm: boolean): THREE.Material {
    return this.material(warm ? 'cloth by the fire' : 'cloth', owner, () => {
      const m = new THREE.MeshStandardMaterial({
        name: warm ? 'people by the fire' : 'people',
        vertexColors: true,
        roughness: 0.94,
        roughnessMap: getLinenRoughnessMap(),
        metalness: 0,
      });
      if (warm) {
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uNightWarm;')
            .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * max(uNightWarm * 1.26, vec3(0.10, 0.06, 0.02));`);
        };
        m.customProgramCacheKey = () => 'living-avodah-cloth-warm';
        m.userData.tsl = { uNightWarm: SHARED_NIGHT_WARM };
      } else {
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;')
            .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * uNightMoon;`);
        };
        m.customProgramCacheKey = () => 'living-avodah-cloth';
        m.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON };
      }
      return m;
    });
  }
  stuff(owner: string[]): THREE.Material {
    return this.material('stuff', owner, () => {
      const m = new THREE.MeshStandardMaterial({ name: 'things in their hands', vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
        shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;\nuniform vec3 uNightWarm;')
          .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * max(uNightMoon, uNightWarm * 0.45);`);
      };
      m.customProgramCacheKey = () => 'living-avodah-stuff';
      m.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM };
      return m;
    });
  }
  flame(owner: string[]): THREE.ShaderMaterial { return this.material('flame', owner, flameMaterial); }
  shadowCaster(owner: string[]): THREE.Material {
    return this.material('shadow-caster', owner, () => new THREE.MeshBasicMaterial({
      name: 'living-shadow-caster', colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.BackSide,
    }));
  }
}

// ---------------------------------------------------------------------------
// The pose of one man at one moment
// ---------------------------------------------------------------------------

interface HandPose { readonly at: V3; readonly fingers: V3; readonly thumb: V3; readonly pole: V3 }
interface FootPose { x: number; y: number; z: number; pitch: number; yaw: number }
const hand = (): HandPose => ({ at: v3(0, 0, 0), fingers: v3(0, 0, 1), thumb: v3(0, 1, 0), pole: v3(0, 0, 0) });
const foot = (): FootPose => ({ x: 0, y: 0, z: 0, pitch: 0, yaw: 0 });

/** What moves in one man at one moment, in radians and metres. One is enough for all, since each is set in turn. */
const pose = {
  /** His place and turn on the spot, against his station or his way. */
  x: 0, z: 0, face: 0,
  /** The trunk: forward, to his left, to his right. `crouch` and `side` move the hips down and to his left. */
  bow: 0, twist: 0, tilt: 0, crouch: 0, side: 0, rise: 0,
  pitch: 0, yaw: 0, roll: 0,
  hands: [hand(), hand()] as const,
  feet: [foot(), foot()] as const,
  /** Which hands hold the first thing. */
  holds: [false, false] as [boolean, boolean],
  /** Where the trunk is, after `stand`. */
  hip: new THREE.Vector3(), trunk: new THREE.Quaternion(),
};
const euler = new THREE.Euler();
const turned = new THREE.Quaternion();
const matrix = new THREE.Matrix4();
const [va, vb, vc, vd, ve] = [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)];

/** Sum of two slow waves, from −1 to 1. */
const drift = (t: number, rate: number, seed: number): number => 0.62 * Math.sin(t * rate + seed) + 0.38 * Math.sin(t * rate * 0.53 + seed * 2.3 + 1);
/** 0 → 1 between two moments, at an even pace. */
const part = (t: number, from: number, to: number): number => clamp((t - from) / (to - from), 0, 1);

/** A point of the upright man, where it goes with his trunk. */
function chest(x: number, y: number, z: number, out: V3): V3 {
  return out.set(x, y - MAN.hip, z).applyQuaternion(pose.trunk).add(pose.hip);
}

/** Set the hips and the trunk from the numbers of `pose`. The hips go down when the feet are far apart. */
function settle(): void {
  const p = pose;
  // Standing, his legs are all but straight.
  let low = MAN.hip + 0.01 - p.crouch + p.rise;
  const z = -0.10 * Math.sin(Math.max(0, p.bow));
  for (let side = 0; side < 2; side++) {
    const f = p.feet[side]!;
    const apart = flat(f.x - p.side - SIDES[side]! * HIP.x, f.z - z);
    low = Math.min(low, f.y + ANKLE + Math.sqrt(Math.max(0.01, (THIGH + SHIN - 0.0012) ** 2 - apart ** 2)) + MAN.hip - HIP.y);
  }
  p.hip.set(p.side, low, z);
  p.trunk.setFromEuler(euler.set(p.bow, p.twist, p.tilt));
}

/** Move a hand to a place in the space of the man. `share` mixes it with where the hand was. */
function aim(side: number, at: V3, fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, share = 1): void {
  const h = pose.hands[side]!;
  if (share === 1) {
    // Nothing is left of the man who was set before him, not even in the last decimal.
    h.at.copy(at); h.fingers.set(fx, fy, fz).normalize(); h.thumb.set(tx, ty, tz).normalize();
    h.pole.set(SIDES[side]! * 0.5, -0.75, -0.35);
    return;
  }
  h.at.lerp(at, share);
  h.fingers.lerp(ve.set(fx, fy, fz), share).normalize();
  h.thumb.lerp(ve.set(tx, ty, tz), share).normalize();
  // The elbow is out, down and back.
  h.pole.lerp(ve.set(SIDES[side]! * 0.5, -0.75, -0.35), share);
}

/** The arm hangs at his side. `swing` is how far the hand is forward, in metres. */
function hang(side: number, swing = 0): void {
  const s = SIDES[side]!;
  chest(s * 0.235, 0.815 + swing * swing * 0.8, 0.035 + swing, va);
  aim(side, va, 0, -1, 0.18 + swing, 0, 0.2, 1);
  pose.hands[side]!.pole.set(s * 0.35, -0.25, -0.9);
}

/** The palms lie on each other before the sash. */
function folded(): void {
  aim(0, chest(-0.015, 1.06, 0.2, va), 0.93, -0.1, 0.3, 0.1, 0.97, 0.2);
  aim(1, chest(0.02, 1.055, 0.222, va), -0.93, -0.1, 0.3, -0.1, 0.97, 0.2);
}

// ---------------------------------------------------------------------------
// One man
// ---------------------------------------------------------------------------

/** A thing in his hands. Its place is in the space of the man. */
class Held {
  /** The hand that he holds it with, if it is only one. */
  single = -1;
  /** He has put it somewhere at this moment. */
  placed = false;
  readonly group = new THREE.Group();
  readonly load: THREE.Mesh | null = null;
  constructor(readonly thing: Thing, name: string, stock: Stock, owner: string[], metal = thing.metal, plain = false) {
    this.group.name = name;
    const add = (key: string, draw: (s: Sculpt) => void, material: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(stock.geometry(`${name} ${key}`, owner, () => {
        const s = new Sculpt();
        draw(s);
        return s.build();
      }), material);
      mesh.name = `${name}: ${key}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const { solid } = thing;
    if (solid && metal) add(plain ? 'body seen from afar' : 'body', (s) => solid(s, plain), stock.library[metal]);
    if (thing.stuff) add('parts', thing.stuff, stock.stuff(owner));
    if (thing.load) {
      this.load = add('contents', thing.load, stock.stuff(owner));
      this.load.castShadow = false;
    }
  }

  /** Put it somewhere in the space of the man. With `trunk` the place and the turn go with his trunk. */
  put(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, trunk = true): void {
    const { position, quaternion } = this.group;
    this.placed = true;
    quaternion.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    euler.order = 'XYZ';
    if (trunk) { chest(x, y, z, position); quaternion.premultiply(pose.trunk); } else position.set(x, y, z);
  }

  /** The Esrog beside the Lulav, or the left one of the cymbals by the right one, where the action says nothing of it. */
  beside(first: Held): void {
    const { position, quaternion } = this.group;
    const pair = this.thing === first.thing;
    quaternion.copy(first.group.quaternion);
    position.set(pair ? 0.007 : 0.085, 0, 0).applyQuaternion(quaternion).add(first.group.position);
    if (pair) quaternion.multiply(turned.setFromAxisAngle(UPWARDS, Math.PI));
    if (this.group.visible) this.take(1);
  }

  /** Take it with one hand. `side`: 0 = right. With `other` the left hand holds it as the right one would. */
  take(side: number, share = 1, other = false): void {
    const g = side && !other ? this.thing.left : this.thing.right;
    if (!g) return;
    const q = this.group.quaternion;
    const k = other ? -1 : 1;
    vb.copy(g.at).applyQuaternion(q).add(this.group.position);
    vc.set(g.fingers.x * k, g.fingers.y, g.fingers.z).applyQuaternion(q);
    vd.set(g.thumb.x * k, g.thumb.y, g.thumb.z).applyQuaternion(q);
    aim(side, vb, vc.x, vc.y, vc.z, vd.x, vd.y, vd.z, share);
    if (this.single === side || this.single < 0) pose.holds[side] = true;
  }
}

/** A part of the scene that belongs to two men together: the leaves of a gate with its bar. */
interface Stage { readonly leaf: THREE.Object3D; readonly bar: THREE.Object3D | null }

/** From the wrist to the middle of the grip, in the space of the hand. */
const gripOf = (shape: PlainHand): V3 => v3(0, shape === 'grip' ? -0.024 : -0.0145, MAN.grip - (shape === 'grip' ? 0 : 0.008));

/** Width of the fixed panel beside each leaf of a gate. */
const WING = 0.53;

class Person implements LivingActor {
  readonly group = new THREE.Group();
  readonly mover = new THREE.Group();
  readonly period: number;
  readonly round: Round | null;
  readonly seed: number;
  readonly held: Held | null = null;
  readonly second: Held | null = null;
  readonly stream: THREE.Mesh | null = null;
  readonly torches: THREE.InstancedMesh | null = null;
  readonly stage: Stage | null = null;
  /** The Migba'as of the one from whom the count of the Payis starts, and how far it is above its place on his head, in his own metres. */
  private readonly migbaas: THREE.Mesh | null = null;
  lifted = 0;
  private readonly body: THREE.SkinnedMesh;
  private readonly bones: THREE.Bone[];
  private readonly palms: readonly [V3, V3];
  private readonly fire: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private readonly spots: THREE.InstancedBufferAttribute | null = null;
  private readonly owner: string[] = [];
  private readonly box = new THREE.Box3();
  private readonly act: Act;
  /** His size against the model. */
  readonly scale: number;
  private readonly stock: Stock;
  private boxTime = NaN;
  /** The far corner of the box that `measure` keeps, from his feet. */
  get reach(): number { return Math.hypot(this.act.wide * Math.SQRT2, this.act.tall); }

  constructor(readonly spec: LivingActorSpec, library: MaterialLibrary) {
    const { role, action } = spec;
    const stock = this.stock = Stock.for(library);
    const { owner } = this;
    this.act = ACTS[action];
    const seed = this.seed = spec.seed ?? 0;
    const prop = spec.prop ?? this.act.prop ?? 'none';
    const warm = prop === 'torch' || action === 'warm_hands' || action === 'juggle_torches';
    this.group.name = spec.name ?? `${role}: ${action}`;
    this.mover.name = 'man';
    this.group.add(this.mover);
    const source = spec.source ?? ({ kohen: 'kohen_hedyot', levi: 'leviim_choir', israelite: 'semichah_yisrael', kohen_gadol: 'kohen_gadol', kohen_gadol_lavan: 'kohen_gadol' } as const)[role];
    if (source) tagSource(this.group, source);

    // What he holds.
    const bare = action === 'juggle_torches';
    const hold = (name: keyof typeof THINGS, metal?: Metal): Held => {
      const held = new Held(THINGS[name], name, stock, owner, metal, Boolean(spec.detail));
      this.mover.add(held.group);
      return held;
    };
    if (action === 'tend_menorah') {
      this.held = hold('taper');
      this.second = hold('kuz');
    } else if (prop === 'cymbals') {
      this.held = hold('cymbal');
      this.second = hold('cymbal');
    } else if (prop !== 'none' && !bare) {
      // The pan of the golden altar is of gold, and that of the outer one of silver.
      this.held = hold(prop === 'harp' && spec.era === 'bayis_shlishi' ? 'harp_of_eight' : prop, prop === 'machtah' && action === 'offer_ketores' ? 'pureGold' : spec.metal);
      if (prop === 'lulav') this.second = hold('esrog');
    }
    // The Memuneh counts with the finger of his right hand, and his left hand is open, for he lifts a Migba'as.
    const counts = action === 'lottery_count' && spec.path !== undefined;
    const shapes = counts ? (['finger', 'support'] as const) : this.act.hands ?? this.held?.thing.hands ?? (['relaxed', 'relaxed'] as const);
    this.palms = [gripOf(shapes[0]), gripOf(shapes[1])];

    this.bones = INVERSES.map((_, i) => {
      const bone = new THREE.Bone();
      bone.name = `bone ${i}`;
      return bone;
    });
    const { detail = 0 } = spec;
    const modernTag = role === 'israelite' && spec.era === 'bayis_shlishi' ? ' modern' : '';
    const uncovered = action === 'lottery_count' && spec.first === true;
    const key = `${role}${modernTag} ${seed} ${shapes.join(' ')} ${detail}${uncovered ? ' uncovered' : ''}`;
    const bodyGeo = stock.geometry(key, owner, () => sculptPerson(role, seed, shapes, detail, spec.era, uncovered));
    this.body = new THREE.SkinnedMesh(bodyGeo, stock.cloth(owner, warm));
    this.body.name = 'body';
    this.body.castShadow = false;
    this.body.receiveShadow = true;
    this.body.add(...this.bones);
    this.body.bind(new THREE.Skeleton(this.bones, INVERSES.map((m) => m.clone())), new THREE.Matrix4());
    this.body.boundingSphere = bodyGeo.boundingSphere!;
    this.mover.add(this.body);

    // Lightweight skinned silhouette shadow proxy (~350-450 tris vs ~6k tris) sharing the same skeleton.
    const shadowGeo = stock.geometry(`shadow ${key}`, owner, () => {
      const proxy = simplifyGeometry(bodyGeo, 0.085);
      proxy.deleteAttribute('normal');
      proxy.deleteAttribute('color');
      proxy.boundingSphere = bodyGeo.boundingSphere;
      return proxy;
    });
    const shadowProxy = new THREE.SkinnedMesh(shadowGeo, stock.shadowCaster(owner));
    shadowProxy.name = 'body-shadow';
    shadowProxy.castShadow = true;
    shadowProxy.receiveShadow = false;
    shadowProxy.bind(this.body.skeleton, new THREE.Matrix4());
    shadowProxy.boundingSphere = bodyGeo.boundingSphere!;
    markShadowOnly(shadowProxy);
    this.mover.add(shadowProxy);
    if (uncovered) {
      this.migbaas = new THREE.Mesh(stock.geometry('migbaas', owner, sculptMigbaas), stock.cloth(owner, warm));
      this.migbaas.name = 'migbaas';
      this.migbaas.castShadow = this.migbaas.receiveShadow = true;
      this.mover.add(this.migbaas);
    }
    this.scale = (role.startsWith('kohen_gadol') ? 1.78 : 1.72 * (0.97 + 0.06 * randomFrom(seed + 7)())) / MAN.height;
    this.mover.scale.setScalar(this.scale);

    if (action === 'pour_libation' || action === 'draw_water') {
      const content = action === 'draw_water' ? WATER : WINE;
      const geometry = stock.geometry(`stream ${content.join()}`, owner, () => {
        const s = new Sculpt();
        s.tube([v3(0, 0, 0), v3(0, -0.5, 0), v3(0, -1, 0)], (t, a) => 0.0065 * (1 - 0.35 * t) * (1 + 0.2 * Math.sin(a * 2 + t * 40)), 7, { color: () => shade(content, 1.6) });
        return s.build();
      });
      this.stream = new THREE.Mesh(geometry, stock.stuff(owner));
      this.stream.name = 'stream';
      this.group.add(this.stream);
    }
    if (bare) {
      const count = this.throws;
      const torch = THINGS.torch.stuff!;
      this.torches = new THREE.InstancedMesh(stock.geometry('torch parts', owner, () => { const s = new Sculpt(); torch(s); return s.build(); }), stock.stuff(owner), count);
      this.torches.name = 'torches';
      this.torches.castShadow = true;
      this.torches.boundingSphere = new THREE.Sphere(v3(0, 2.4, 0.3), 2.8);
      this.group.add(this.torches);
    }
    if (action === 'lock_gates') this.stage = this.gate(spec.index ?? 0);

    const flames = bare ? this.throws : this.held?.thing.fire ? 1 : 0;
    if (flames) {
      const small = action === 'tend_menorah';
      // The last one is the light on the floor.
      const count = flames + (small ? 0 : 1);
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
      geometry.setIndex([0, 1, 2, 0, 2, 3]);
      this.spots = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
      this.spots.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aSpot', this.spots);
      const floorGlow = bare ? (this.throws >= 8 ? 0.62 : 0.42) : 0.78;
      geometry.setAttribute('aFlame', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => [(i * 0.618 + seed * 0.37 + 0.17) % 1, 1, i < flames ? (small ? 0.4 : 0.7) : floorGlow, i < flames ? 0 : 1]).flat()), 4));
      geometry.instanceCount = count;
      geometry.boundingSphere = new THREE.Sphere(v3(0, 1.4, 0), bare ? 5.2 : 3.5);
      this.fire = new THREE.Mesh(geometry, stock.flame(owner));
      this.fire.name = 'flames';
      this.fire.renderOrder = 4;
      this.group.add(this.fire);
    }

    this.round = spec.path ? new Round(spec.path, spec.closed ?? false, spec.speed ?? 0.8) : null;
    this.period = this.round?.period ?? 0;
    if (!this.round) {
      this.group.position.set(...(spec.position ?? [0, 0, 0]));
      this.group.rotation.y = spec.yaw ?? 0;
    }
    // Whoever draws the shadows sees by this box that he moves.
    this.group.userData.worldBounds = this.box;
    this.group.userData.action = action;
    this.update(0);
  }

  private get throws(): number { return this.spec.count ?? 8; }

  /** His leaf of the gate. The first man brings the posts and the bar too. */
  private gate(index: number): Stage {
    const wide = (this.spec.gap ?? 2) / 2;
    // Two men and no more must be able to shut it.
    const tall = clamp(wide * 1.36, 2.15, 2.6);
    const { owner, stock } = this;
    const side = index % 2 ? 1 : -1;
    const add = (name: string, material: THREE.Material, draw: (s: Sculpt) => void): THREE.Mesh => {
      const mesh = new THREE.Mesh(stock.geometry(`gate ${name} ${wide}`, owner, () => { const s = new Sculpt(); draw(s); return s.build(); }), material);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const box = (s: Sculpt, x: number, y: number, z: number, w: number, h: number, d: number): void => {
      for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
        s.grid(1, 1, (i, j, o) => {
          const [a, b] = [i - 0.5, j - 0.5];
          o.x = x + w * (nx ? nx / 2 : a); o.y = y + h * (ny ? ny / 2 : nx ? a : b); o.z = z + d * (nz ? nz / 2 : b);
        }, { outward: v3(nx, ny, nz) });
      }
    };
    // The leaf turns about its own edge. It reaches from there towards the middle.
    const leaf = add(`leaf ${side}`, stock.library.corinthianBronze, (s) => {
      const w = wide - 0.012;
      box(s, -side * w / 2, tall / 2 + 0.015, 0, w, tall, 0.05);
      for (const y of [0.32, 0.98, 1.64]) for (const x of [0.28, 0.72]) box(s, -side * w * x, (y + 0.12) * (tall / 2.15), 0.03, w * 0.36, 0.5 * (tall / 2.15), 0.018);
      for (const y of [0.1, 0.75, 1.4, 2.05]) for (let i = 0; i < 5; i++) s.blob(place(-side * w * (0.1 + i * 0.2), y * (tall / 2.15), 0.03, 0.016, 0.016, 0.012), 6);
      s.tube(Array.from({ length: 13 }, (_, i) => v3(-side * w * 0.82 + Math.cos((i / 12) * TAU) * 0.05, 1.08 + Math.sin((i / 12) * TAU) * 0.05, 0.052)), () => 0.007, 5);
    });
    leaf.position.set(side * wide, 0, 0);
    if (index) return { leaf, bar: null };
    add('posts', stock.library.lebanonCedar, (s) => {
      for (const k of SIDES) {
        box(s, k * (wide + 0.08), tall / 2 + 0.03, 0, 0.16, tall + 0.06, 0.2);
        // A fixed panel on each side, for the men need room behind the open leaves.
        box(s, k * (wide + 0.16 + WING / 2), tall / 2 + 0.03, 0, WING, tall + 0.06, 0.08);
        for (const y of [0.25, 0.5, 0.75]) box(s, k * (wide + 0.16 + WING / 2), tall * y, 0.05, WING, 0.09, 0.05);
      }
      box(s, 0, tall + 0.14, 0, (wide + 0.16 + WING) * 2, 0.18, 0.2);
      // The bar lies in these at night.
      for (const k of SIDES) box(s, k * (wide + 0.02), 1.02, 0.145, 0.06, 0.05, 0.14);
    });
    const bar = add('bar', stock.stuff(owner), (s) => { s.tube([v3(-wide - 0.12, 0, 0), v3(0, 0, 0), v3(wide + 0.12, 0, 0)], () => 0.038, 8, { color: barkOf(WOOD, 3) }); });
    return { leaf, bar };
  }

  flame(i: number, at: V3, size: number): void { this.spots?.setXYZW(i, at.x, at.y, at.z, size); }

  update(elapsed: number): void {
    const { spec, mover, held, second } = this;
    const t = elapsed + (spec.phase ?? 0);
    const p = pose;
    const w = way;
    const own = this.seed * 1.7;
    // A man who stands: he breathes, and his weight goes from foot to foot.
    p.x = p.z = p.face = p.twist = p.yaw = p.crouch = p.rise = 0;
    p.bow = 0.02 + 0.006 * Math.sin(t * 1.4 + own);
    p.tilt = 0.012 * drift(t, 0.4, own);
    p.side = -0.02 * drift(t, 0.4, own);
    p.pitch = 0.04 + 0.03 * drift(t, 0.33, own + 1);
    p.roll = 0.02 * drift(t, 0.27, own + 4);
    p.yaw = 0.07 * drift(t, 0.35, own + 2);
    p.holds[0] = p.holds[1] = false;
    for (let side = 0; side < 2; side++) {
      const f = p.feet[side]!;
      f.x = SIDES[side]! * 0.1; f.z = side ? 0.015 : -0.01; f.y = 0; f.pitch = 0; f.yaw = SIDES[side]! * 0.16;
      p.hands[side]!.pole.set(SIDES[side]! * 0.55, -0.62, -0.5);
    }
    if (this.stream) this.stream.visible = false;
    if (held) { held.group.visible = true; if (held.load) held.load.visible = !spec.empty; }

    w.go = 0; w.stop = -1; w.grade = 0; w.turning = 0; w.steps = 0;
    if (this.round) {
      this.round.at(t, spec.behind);
      this.stride();
    }
    settle();
    hang(0, this.swingOf(0));
    hang(1, this.swingOf(1));
    if (second) { second.placed = false; second.group.visible = true; }
    this.act.play(this, t);
    if (held && second && !second.placed) second.beside(held);

    // His place. A step on the spot turns with him.
    if (this.round) {
      mover.position.copy(w.at);
      mover.rotation.y = w.yaw + p.face;
      mover.position.x += Math.sin(w.yaw) * p.z + Math.cos(w.yaw) * p.x;
      mover.position.z += Math.cos(w.yaw) * p.z - Math.sin(w.yaw) * p.x;
    } else {
      mover.position.set(p.x, 0, p.z);
      mover.rotation.y = p.face;
    }
    this.solve(held, second);
    if (this.stream?.visible) this.stream.position.applyAxisAngle(UPWARDS, mover.rotation.y).add(mover.position);

    if (this.fire) {
      this.fire.material.uniforms.uTime!.value = elapsed;
      const spots = this.spots!;
      if (this.torches) this.fire.geometry.boundingSphere!.center.copy(mover.position).y += 1.4;
      if (held?.thing.fire) {
        const small = spec.action === 'tend_menorah';
        va.copy(held.thing.fire).applyQuaternion(held.group.quaternion).add(held.group.position).multiplyScalar(this.scale).applyAxisAngle(UPWARDS, mover.rotation.y).add(mover.position);
        this.flame(0, va, small ? 0.075 : 0.3);
        if (!small) { va.copy(mover.position).y += 0.07; this.flame(1, va, 3.0); }
        this.fire.geometry.boundingSphere!.center.copy(mover.position).y += 1.4;
      }
      spots.needsUpdate = true;
    }
    this.measure(elapsed);
  }

  /** The feet of a walker, and how his body goes with them. */
  private stride(): void {
    const p = pose;
    const { go, steps, grade, turning } = way;
    for (let side = 0; side < 2; side++) {
      const f = p.feet[side]!;
      const { forward, up, pitch } = treadAt(steps / this.scale + side * 0.5);
      f.z = lerp(f.z, 0, go) + forward * HALF_STRIDE * go;
      f.yaw *= 1 - 0.6 * go;
      f.pitch = pitch * go - Math.atan(grade) * go;
      f.y = f.z * grade + (0.05 * up + toeLift(pitch)) * go;
      // He turns on the spot with small steps.
      if (turning > 0) f.y += 0.035 * turning * Math.max(0, Math.sin(way.since * 8 + side * Math.PI));
    }
    const beat = (steps / this.scale) * TAU;
    p.bow += (0.015 + 0.22 * Math.max(0, grade)) * go;
    p.twist += 0.05 * Math.sin(beat + 1.3) * go;
    p.tilt += 0.018 * Math.sin(beat + 0.4) * go;
    p.side += 0.016 * Math.sin(beat + 0.4) * go;
    p.rise += -0.008 * go + 0.008 * Math.cos(beat * 2 + 0.6) * go;
    p.yaw *= 1 - 0.5 * go;
    p.yaw -= p.twist * 0.6;
  }

  /** How far a hand swings forward with the foot of the other side. */
  swingOf(side: number): number {
    return 0.15 * way.go * treadAt(way.steps / this.scale + (1 - side) * 0.5 + 0.04).forward + 0.02 * way.go;
  }

  /** Bones from the pose, and then what he holds. */
  private solve(held: Held | null, second: Held | null): void {
    const p = pose;
    const { bones } = this;
    bones[PELVIS]!.position.copy(p.hip);
    bones[PELVIS]!.quaternion.setFromEuler(euler.set(p.bow * 0.22, p.twist * 0.3, p.tilt * 0.4));
    bones[SPINE]!.position.copy(p.hip);
    bones[SPINE]!.quaternion.copy(p.trunk);
    chest(0, MAN.neck, 0, bones[HEAD]!.position);
    bones[HEAD]!.quaternion.copy(p.trunk).multiply(turned.setFromEuler(euler.set(p.pitch, p.yaw, p.roll, 'YXZ')));
    euler.order = 'XYZ';
    if (this.migbaas) {
      this.migbaas.quaternion.copy(bones[HEAD]!.quaternion);
      this.migbaas.position.copy(bones[HEAD]!.position).y += this.lifted;
    }
    for (let side = 0; side < 2; side++) {
      const s = SIDES[side]!;
      const f = p.feet[side]!;
      const sole = bones[LEG + side * 3 + 2]!;
      sole.position.set(f.x, f.y, f.z);
      sole.quaternion.setFromEuler(euler.set(f.pitch, f.yaw, 0, 'YXZ'));
      euler.order = 'XYZ';
      va.set(0, ANKLE, 0).applyQuaternion(sole.quaternion).add(sole.position);
      vb.set(s * HIP.x, HIP.y - MAN.hip, HIP.z).applyQuaternion(bones[PELVIS]!.quaternion).add(p.hip);
      limb(bones[LEG + side * 3]!, bones[LEG + side * 3 + 1]!, vb, va, vc.set(s * 0.14 + Math.sin(f.yaw) * 0.6, 0, 1), THIGH, SHIN, 1);

      const h = p.hands[side]!;
      const wrist = bones[ARM + side * 3 + 2]!;
      // The space of a hand: fingers along +Z, and the thumb of the right hand along +X.
      vc.copy(h.fingers);
      va.copy(h.thumb).multiplyScalar(-s);
      va.addScaledVector(vc, -va.dot(vc)).normalize();
      vb.crossVectors(vc, va);
      wrist.quaternion.setFromRotationMatrix(matrix.makeBasis(va, vb, vc));
      vd.copy(this.palms[side]!).applyQuaternion(wrist.quaternion);
      va.copy(h.at).sub(vd);
      chest(s * SHOULDER.x, SHOULDER.y, SHOULDER.z, vb);
      vc.copy(h.pole).applyQuaternion(p.trunk);
      limb(bones[ARM + side * 3]!, bones[ARM + side * 3 + 1]!, vb, va, vc, MAN.upperArm, MAN.foreArm, -1);
      wrist.position.copy(va);
      // If the arm is too short, the thing comes to the hand.
      vd.add(va).sub(h.at);
      const thing = side === 0 ? (p.holds[0] ? held : null) : p.holds[1] && !p.holds[0] ? held : second;
      if (thing) thing.group.position.add(vd);
    }
  }

  /** The box of the man for this part of a second. */
  private measure(elapsed: number): void {
    const step = Math.floor(elapsed / 0.2);
    if (step === this.boxTime) return;
    this.boxTime = step;
    const { box, group, mover } = this;
    const { wide, tall } = this.act;
    group.updateWorldMatrix(true, false);
    va.copy(mover.position).applyMatrix4(group.matrixWorld);
    box.min.set(va.x - wide, va.y - 0.35, va.z - wide);
    box.max.set(va.x + wide, va.y + tall, va.z + wide);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.body.skeleton.dispose();
    this.torches?.dispose();
    this.fire?.geometry.dispose();
    this.stock.release(this.owner);
  }
}
const UPWARDS = v3(0, 1, 0);

/**
 * Two bones from `root` to `end`, with the joint between them towards `pole`. Each lies along −Y of its own space.
 * `end` becomes the point that they reach. `bend`: 1 for a knee, −1 for an elbow.
 */
function limb(a: THREE.Bone, b: THREE.Bone, root: V3, end: V3, pole: V3, la: number, lb: number, bend: number): void {
  const dir = X.subVectors(end, root);
  const far = dir.length();
  const l = clamp(far, Math.abs(la - lb) + 0.02, la + lb - 0.0004);
  dir.divideScalar(far || 1);
  end.copy(root).addScaledVector(dir, l);
  const side = Y.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (side.lengthSq() < 1e-8) side.set(dir.y, -dir.x, 0.01);
  side.normalize();
  const along = (la * la - lb * lb + l * l) / (2 * l);
  const mid = M.copy(root).addScaledVector(dir, along).addScaledVector(side, Math.sqrt(Math.max(0, la * la - along * along)));
  const hinge = Z.crossVectors(side, dir).multiplyScalar(bend).normalize();
  a.position.copy(root);
  bone(a, root, mid, hinge);
  b.position.copy(mid);
  bone(b, mid, end, hinge);
}
const [X, Y, Z, B, M] = [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)];
function bone(b: THREE.Bone, from: V3, to: V3, hinge: V3): void {
  const up = X.subVectors(from, to).normalize();
  b.quaternion.setFromRotationMatrix(matrix.makeBasis(hinge, up, B.crossVectors(hinge, up)));
}

// ---------------------------------------------------------------------------
// What they do
// ---------------------------------------------------------------------------

interface Act {
  /** Set `pose` for one man at `t`. */
  readonly play: (man: Person, t: number) => void;
  /** What he holds if nothing else is asked for. */
  readonly prop?: LivingProp;
  /** Shape of his hands, where the thing does not give it. */
  readonly hands?: readonly [PlainHand, PlainHand];
  /** Half the width, and the height, of the box that he moves in. */
  readonly wide: number;
  readonly tall: number;
}

/**
 * The start of the Payis, in metres and seconds: how far the Memuneh stands from the first man, the height of the middle of
 * the Migba'as, how high he lifts it, and how long he stays there.
 */
const PAYIS_LIFT = { near: 0.48, side: 1.67, high: 0.16, stay: 4.6 } as const;
/** How far the Migba'as is above the head, so many seconds after he came. */
const migbaasLift = (since: number): number => PAYIS_LIFT.high * smoothstep(since, 1.4, 2.2) * (1 - smoothstep(since, 2.7, 3.5));

/** He goes in short steps from one place to another on his station. `share` of the way is behind him. */
function glide(x0: number, z0: number, x1: number, z1: number, share: number): void {
  const p = pose;
  const far = flat(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.ceil(far / 0.26));
  const f = share * count;
  const k = Math.min(count - 1, Math.floor(f));
  const g = f - k;
  const body = (k + smoothstep(g, 0, 1)) / count;
  p.x += lerp(x0, x1, body);
  p.z += lerp(z0, z1, body);
  // The foot on the side that he goes to steps first.
  const lead = x1 - x0 > 0.02 ? 1 : 0;
  for (let side = 0; side < 2; side++) {
    const own = side === lead ? smoothstep(g, 0, 0.55) : smoothstep(g, 0.45, 1);
    const at = (k + own) / count - body;
    p.feet[side]!.x += (x1 - x0) * at;
    p.feet[side]!.z += (z1 - z0) * at;
    p.feet[side]!.y += 0.03 * Math.sin(own * Math.PI) * Math.min(1, far * 8);
  }
}

/** He turns where he stands, with small steps. */
function turn(from: number, to: number, share: number, t: number): void {
  pose.face += lerp(from, to, smoothstep(share, 0, 1));
  if (share <= 0 || share >= 1) return;
  for (let side = 0; side < 2; side++) pose.feet[side]!.y += 0.03 * Math.max(0, Math.sin(t * 9 + side * Math.PI)) * Math.sin(share * Math.PI);
}

/** Both hands hold the thing before him, as one carries a vessel. */
function bear(held: Held | null, y = 1.1, z = 0.3, rx = 0, ry = 0, rz = 0, x = 0): void {
  if (!held) return folded();
  held.put(x, y, z, rx, ry, rz);
  held.take(0);
  held.take(1);
}

/** What would fall out if he tipped it. */
const LEVEL: ReadonlySet<Thing> = new Set([THINGS.lechem_tray, THINGS.omer_vessel, THINGS.mincha, THINGS.loaves]);
const TOOLS: ReadonlySet<Thing> = new Set([THINGS.magrefah, THINGS.tzinora]);
/** A shovel or a fork, slantwise before him. `on`: how far he has put it to the floor, and `stroke`: how far he pushes it there. */
function wield(held: Held, on = 0, stroke = 0): void {
  held.put(lerp(-0.14, -0.03, on), lerp(0.98, 0.84, on), lerp(0.26, 0.22, on) + 0.11 * stroke, lerp(-1, 0.75, on), lerp(0.55, 0.06, on), 0, on < 0.001);
  held.take(0);
  held.take(1);
}
/** Where a one-handed thing is carried: a handle in the right hand, and what it holds ahead of him. */
const ahead = (held: Held | null): boolean => held?.thing === THINGS.machtah || held?.thing === THINGS.ketores_bowl;

// Seconds and shares of the movements.
const LAMP_ORDER = [0, 1, 2, 3, 4, 5, 6] as const;
const LAMP_SECONDS = 4.4;
const KETORES_WALK: Track = [0, 0, 1, 0, 3, 1, 10.5, 1, 15.5, 0, 17, 0];
const KETORES_LIFT: Track = [0, 0, 3, 0, 4.6, 1, 6, 1, 7, 0.35, 9.4, 0.35, 10.5, 0, 17, 0];
const KETORES_TIP: Track = [0, 0, 6.2, 0, 7.4, 1, 9, 1, 9.8, 0, 17, 0];
const KETORES_BOW: Track = [0, 0, 6, 0, 7.2, 0.2, 9.4, 0.2, 10.5, 0.1, 12.4, 0.55, 14.4, 0.55, 16.2, 0, 17, 0];
const DASH_STEP: Track = [0, 0, 1.2, 0, 2.2, 1, 4, 1, 5.4, 0, 7, 0];
const DASH_SWING: Track = [0, 0, 1.6, 0, 2.4, -0.7, 2.95, 1, 3.5, 1, 4.6, 0, 7, 0];
/** The hands stay up through the whole blessing, so the head alone bows a little between one verse and the next. */
const BLESSING_BOW: Track = [0, 0, 15, 0, 16.6, 0.06, 18, 0.06, 19.6, 0, 20, 0];
const POUR_LIFT: Track = [0, 0, 1, 0, 3, 1, 9, 1, 11, 0, 12, 0];
const POUR_TIP: Track = [0, 0, 3, 0, 4, 1, 8, 1, 9, 0, 12, 0];
const BLOW_LIFT: Track = [0, 0, 0.8, 0, 2, 1, 11, 1, 12.4, 0, 14, 0];
const BLOW_AIR: Track = [0, 0, 2.1, 0, 2.4, 1, 4.6, 1, 4.9, 0, 5.2, 1, 7.4, 1, 7.7, 0, 8, 1, 10.6, 1, 10.9, 0, 14, 0];
// Forward, back, to the right, to the left, up, down.
const WAVE_Z: Track = [0, 0, 1, 1, 2, 0, 3, -0.55, 3.8, 0, 12.4, 0];
const WAVE_X: Track = [0, 0, 3.8, 0, 4.7, -1, 5.6, 0, 6.5, 1, 7.4, 0, 12.4, 0];
const WAVE_Y: Track = [0, 0, 7.4, 0, 8.5, 1, 9.5, 0, 10.4, -0.7, 11.4, 0, 12.4, 0];
const DRAW_BEND: Track = [0, 0, 0.8, 0, 2.2, 1, 4, 1, 5.4, 0, 12, 0];
const DRAW_LIFT: Track = [0, 0, 4.6, 0, 6.6, 1, 10, 1, 11.4, 0, 12, 0];
/** How far the men at the Shulchan stand from its middle, and how far back they step. */
const SWAP_SECONDS = 20, SWAP_REACH = 0.62, SWAP_STEP = 0.38;
const WASH: Track = [0, 0, 1.2, 1, 6.4, 1, 7.6, 0, 8.4, 0];
/** Seconds that a bowl is with one man, there and back. */
export const PASS_SECONDS = 2.6;

const ACTS: Readonly<Record<LivingAction, Act>> = {
  stand: {
    wide: 1.0, tall: 2.4,
    play: (man, t) => {
      const p = pose;
      p.yaw += 0.3 * Math.sin(t * 0.21 + man.seed) * Math.sin(t * 0.13 + man.seed * 2);
      if (man.held?.thing === THINGS.staff) lean(man.held, t);
      else if (man.held?.thing === THINGS.torch) light(man.held, t, man.seed, 0);
      else if (ahead(man.held)) bear(man.held, 1.06, 0.2);
      else if (man.held && TOOLS.has(man.held.thing)) wield(man.held);
      else bear(man.held, 1.06 + 0.01 * Math.sin(t * 1.4), 0.27);
    },
  },

  patrol_torch: {
    prop: 'torch', wide: 1.0, tall: 2.9,
    play: (man, t) => {
      const p = pose;
      // At a post, and when he keeps watch, he looks to one side and then to the other.
      const share = man.round ? (way.stop >= 0 ? way.since / way.stay : -1) : euclideanModulo(t / 11 + man.seed * 0.37, 1);
      const look = share >= 0 ? Math.sin(share * TAU) * Math.sin(share * Math.PI) ** 0.5 : 0;
      p.yaw += 0.85 * look;
      p.twist += 0.35 * look;
      p.pitch -= 0.05 * Math.abs(look);
      settle();
      hang(0, man.swingOf(0));
      hang(1, man.swingOf(1));
      if (man.held?.thing === THINGS.staff) lean(man.held, t);
      else if (man.held?.thing === THINGS.torch) light(man.held, t, man.seed, Math.max(0, share >= 0 ? Math.sin(share * Math.PI) : 0));
      else if (man.held) {
        // He lifts the ring of keys and looks at them, and lowers it again.
        const up = Math.max(0, Math.sin(t * 0.45 + man.seed)) ** 0.7;
        man.held.single = 0;
        man.held.put(-0.17, 1.16 + 0.16 * up, 0.34 + 0.03 * up, 0.05 * Math.sin(t * 2.7), 0.25, 0.1 * Math.sin(t * 2.1 + 1));
        man.held.take(0);
        p.pitch += 0.12 * up;
        p.yaw = lerp(p.yaw, -0.28, up * 0.8);
      }
    },
  },

  warm_hands: {
    hands: ['rest', 'rest'], wide: 1.0, tall: 2.1,
    play: (man, t) => {
      const p = pose;
      const u = euclideanModulo(t + man.seed * 2.3, 11);
      // He rubs his hands, and then holds them out to the fire.
      const out = smoothstep(u, 4, 5) * (1 - smoothstep(u, 9.6, 10.8));
      const rub = Math.sin(t * 9) * (1 - out);
      p.crouch = 0.05 + 0.02 * out + 0.01 * Math.sin(t * 1.1 + man.seed);
      p.bow = 0.24 + 0.08 * out + 0.02 * Math.sin(t * 0.9);
      p.pitch = -0.02 + 0.08 * out + 0.03 * drift(t, 0.5, man.seed);
      p.yaw *= 2;
      settle();
      const turned = 0.12 * Math.sin(t * 1.9) * out;
      for (let side = 0; side < 2; side++) {
        const s = SIDES[side]!;
        chest(s * lerp(0.025, 0.13, out), lerp(1.14, 1.09, out) + turned * s * 0.1, lerp(0.32, 0.42, out) + 0.035 * rub * s, va);
        aim(side, va, -s * lerp(0.3, 0.1, out), lerp(0.1, 0.35, out), 0.94, -s * lerp(0, 0.95, out), lerp(1, 0.1 + turned, out), 0);
      }
    },
  },

  carry_ramp: {
    prop: 'wood_log', wide: 1.4, tall: 2.3,
    play: (man) => {
      const p = pose;
      const { held, round } = man;
      if (!held) return;
      if (TOOLS.has(held.thing)) {
        // At the top he pushes it over the floor of the altar and draws it back.
        const on = round && way.stop === round.high ? smoothstep(way.since, 0.2, 1.3) * (1 - smoothstep(way.since, way.stay - 1.4, way.stay - 0.3)) : 0;
        const stroke = Math.sin(way.since * 2.7) * on;
        p.bow += 0.44 * on + 0.07 * stroke;
        p.crouch += 0.08 * on;
        p.twist += 0.1 * on;
        p.pitch += 0.06 * on - (way.grade > 0.05 ? 0.12 : 0);
        for (let side = 0; side < 2; side++) p.feet[side]!.z += (side ? 0.13 : -0.11) * on;
        settle();
        wield(held, on, stroke);
        return;
      }
      // He has it until he lays it down at the top, and takes another at the bottom.
      const up = round ? euclideanModulo(way.time - round.arrival(round.low), round.period) : 0;
      const top = round ? euclideanModulo(round.arrival(round.high) - round.arrival(round.low), round.period) : 1;
      let deep = 0;
      let full = !round || up < top;
      if (round && way.stop === round.high) {
        deep = Math.sin(Math.PI * part(way.since, 0.4, way.stay - 0.4));
        full = way.since < way.stay / 2;
      } else if (round && way.stop === round.low) {
        deep = Math.sin(Math.PI * part(way.since, 0.4, way.stay - 0.4));
        full = way.since > way.stay / 2;
      }
      const down = smoothstep(way.stop === round?.low ? 0.8 * deep : deep, 0, 1);
      p.bow += 0.95 * down;
      p.crouch += 0.1 * down;
      p.pitch -= 0.1 * down + (way.grade > 0.05 ? 0.12 : 0);
      settle();
      hang(0, man.swingOf(0));
      hang(1, man.swingOf(1));
      const bundle = held.thing === THINGS.wood_bundle;
      const wood = bundle || held.thing === THINGS.wood_log || held.thing === THINGS.one_log;
      // Wood goes on the right shoulder. For the last steps he takes it in both hands.
      const high = wood && (way.go > 0 || down > 0) ? 1 - smoothstep(down, 0, 0.5) : wood ? 1 : 0;
      const isLimb = held.thing === THINGS.limb;
      const placeLimb = isLimb && round && way.stop === round.high ? smoothstep(way.since, 0.35, way.stay * 0.45) : 0;
      const held1 = full ? 1 : smoothstep(deep, 0.75, 1);
      held.group.visible = full;
      if (man.second) man.second.group.visible = full;
      held.put(
        lerp(0, bundle ? -0.2 : -0.165, high),
        lerp(wood ? 1.05 : 1.08, bundle ? 1.49 : 1.452, high) - placeLimb * 0.18,
        lerp(wood ? 0.33 : 0.3, 0.03, high) + placeLimb * 0.24,
        -placeLimb * 0.35,
        (Math.PI / 2 - 0.12) * high,
        0,
      );
      if (down > 0.4) held.group.position.y -= 0.1 * smoothstep(down, 0.4, 1);
      if (high > 0.02 && held1) {
        // His right hand lies on top of the wood.
        aim(0, chest(-0.2, bundle ? 1.6 : 1.535, 0.15, va), 0.65, 0.35, -0.66, 0.2, -0.15, -0.96, high * held1);
        p.hands[0]!.pole.set(-0.75, -0.25, 0.6);
      }
      if (high < 0.98) { held.take(0, held1 * (1 - high)); held.take(1, held1 * (1 - high)); }
      p.holds[0] = p.holds[1] = false;
    },
  },

  scoop_ashes: {
    prop: 'machtah', wide: 1.2, tall: 2.2,
    play: (man, t) => {
      const { held, round } = man;
      if (!held) return;
      const p = pose;
      let scoop = 0;
      let tip = 0;
      let full: boolean;
      if (round) {
        const up = euclideanModulo(way.time - round.arrival(round.high), round.period);
        const low = euclideanModulo(round.arrival(round.low) - round.arrival(round.high), round.period);
        full = up < low;
        if (way.stop === round.high) { scoop = part(way.since, 0.5, way.stay - 0.7); full = scoop > 0.5; }
        // After he has emptied it he may stay there for a long time.
        if (way.stop === round.low) { tip = part(way.since, 0.5, Math.min(way.stay - 0.7, 5.7)); full = tip < 0.45; }
      } else {
        // On one spot: he fills the pan, turns, empties it beside him and turns back.
        const u = euclideanModulo(t, 14);
        scoop = part(u, 0.3, 4.8);
        tip = part(u, 6.6, 11.2);
        full = scoop > 0.5 && tip < 0.45;
        turn(0, -1.5, part(u, 5, 6.6) - part(u, 11.4, 13), t);
      }
      // Into the coals, forward through them, and up.
      const low = smoothstep(scoop, 0, 0.35) * (1 - smoothstep(scoop, 0.62, 1));
      const push = smoothstep(scoop, 0.3, 0.6) * (1 - smoothstep(scoop, 0.7, 1));
      const pour = smoothstep(tip, 0, 0.3) * (1 - smoothstep(tip, 0.75, 1));
      const spill = smoothstep(tip, 0.25, 0.45) * (1 - smoothstep(tip, 0.65, 0.85));
      p.bow += 0.85 * low + 0.5 * pour;
      p.crouch += 0.26 * low + 0.1 * pour;
      p.pitch += 0.05 * low - 0.1 * (low + pour);
      for (let side = 0; side < 2; side++) p.feet[side]!.z += (side ? 0.12 : -0.1) * (low + 0.6 * pour);
      settle();
      held.load!.visible = full && !man.spec.empty;
      const shake = spill * 0.05 * Math.sin(t * 13);
      held.put(0.02, lerp(1.03, 0.28, low) - 0.42 * pour, lerp(0.16, 0.34, low) + 0.16 * push + 0.12 * pour, 0.12 * low - 0.25 * push + 0.2 * pour, 0.05, 2.0 * spill + shake, low + pour < 0.001);
      held.take(0);
      held.take(1);
    },
  },

  lottery_count: {
    hands: ['finger', 'finger'], wide: 1.1, tall: 2.4,
    play: (man, t) => {
      const p = pose;
      const { spec, round } = man;
      if (round) {
        // The Memuneh. He lifts the Migba'as of one of them and puts it back, and starts the count from him. The finger
        // that he comes to when the number is complete is that of the winner. Yoma 25a, Rambam, Temidin 4:1, 4:3.
        const at = way.stop;
        const lifts = at === 0;
        const share = at >= 0 ? way.since / way.stay : 0;
        const point = at > 0 ? smoothstep(Math.sin(Math.PI * clamp(share * 1.1, 0, 1)), 0, 0.75) : 0;
        p.yaw *= 0.4;
        p.bow += 0.05 * point;
        p.pitch += 0.05 * Math.sin(share * TAU) * point;
        const holds = lifts ? smoothstep(way.since, 0.7, 1.3) * (1 - smoothstep(way.since, 3.5, 4.1)) : 0;
        p.bow += 0.1 * holds;
        settle();
        hang(0, man.swingOf(0));
        aim(1, chest(0.1, 1.07, 0.2, va), -0.85, 0.05, 0.5, 0, 1, 0.1);
        if (lifts) {
          // One hand on each side of the Migba'as.
          const y = (PAYIS_LIFT.side + migbaasLift(way.since)) / man.scale;
          for (let side = 0; side < 2; side++) {
            const s = SIDES[side]!;
            aim(side, va.set(s * 0.112, y, PAYIS_LIFT.near / man.scale - 0.03), -s * 0.1, 0.3, 0.95, -s * 0.1, 1, -0.3, holds);
          }
        } else aim(0, chest(-0.1, 1.33 + 0.04 * Math.sin(share * TAU * 2), 0.44, va), 0.1, 0.05 + 0.25 * Math.sin(share * TAU), 1, 0.9, 0.3, 0, point);
        return;
      }
      // One of the circle. They put out their fingers when the Migba'as is back on the head of the first one, and each lifts
      // his own when it is his turn.
      const cycle = spec.period ?? 24;
      const u = euclideanModulo(t, cycle);
      /** Seconds since the Memuneh came to the first one to lift his Migba'as. */
      const whole = euclideanModulo(t - (spec.phase ?? 0), cycle);
      const out = smoothstep(whole, PAYIS_LIFT.stay, PAYIS_LIFT.stay + 0.8) * (1 - smoothstep(whole, cycle - 1.3, cycle - 0.4));
      const mine = smoothstep(u, 0, 0.5) * (1 - smoothstep(u, 1.5, 2.2));
      if (spec.first) man.lifted = migbaasLift(whole) / man.scale;
      const way1 = euclideanModulo(u / cycle + 0.5, 1) - 0.5;
      // They follow him with their eyes as he goes round.
      p.yaw = clamp(-way1 * 5, -1, 1) * 0.7 * (1 - mine) + 0.04 * drift(t, 0.4, man.seed);
      // The one whose Migba'as is lifted keeps his head still.
      if (spec.first) p.yaw *= out;
      p.pitch += spec.chosen ? 0.18 * mine : 0.03 * mine;
      settle();
      const high = 0.06 * mine + 0.015 * Math.sin(t * 1.3 + man.seed);
      // Until then his right hand lies on his left one.
      aim(0, chest(-0.05, 1.09, 0.215, va), 0.88, 0.05, 0.45, 0, 1, 0.1);
      aim(0, chest(-0.13, 1.2 + high, 0.4 + 0.05 * mine, va), 0.2, 0.35, 0.92, 0.9, 0.2, -0.25, out);
      aim(1, chest(0.04, 1.06, 0.2, va), -0.9, 0, 0.4, 0, 1, 0.1);
      // Each puts out one finger or two, and never the thumb. The second one here is of the other hand. Yoma 23a, Rambam, Temidin 4:3.
      if (man.seed % 3 === 1) aim(1, chest(0.1, 1.17 + high, 0.36, va), -0.2, 0.35, 0.92, -0.9, 0.2, -0.25, out);
    },
  },

  slaughter_dash: {
    prop: 'mizrak', wide: 1.5, tall: 2.2,
    play: (man, t) => {
      const p = pose;
      const { held, round, spec } = man;
      // With a way he receives the blood at the first stop, and dashes it at every other one.
      const u = !round ? euclideanModulo(t, 7) : way.stop > 0 ? Math.min(6.99, way.since) : 0;
      const taking = round && way.stop === 0 ? Math.sin(Math.PI * part(way.since, 0.2, way.stay - 0.2)) : 0;
      const step = play(DASH_STEP, u);
      const swing = play(DASH_SWING, u);
      const forth = u < 3.1 ? part(u, 1.2, 2.2) : 1 - part(u, 4, 5.4);
      glide(0, 0, 0, 0.5, forth);
      // He draws the bowl back on his right, and throws the blood in a wide arc.
      const back = Math.max(0, -swing);
      const out = Math.max(0, swing);
      p.twist += -0.75 * back + 0.5 * out;
      p.bow += 0.12 * step + 0.22 * out;
      p.crouch += 0.05 * out + 0.04 * back;
      p.yaw += 0.6 * back - 0.4 * out;
      p.pitch += 0.12 * step + 0.1 * taking;
      p.bow += 0.35 * taking;
      settle();
      if (held?.load) held.load.visible = !spec.empty && (round ? way.time > round.halfway(0) && way.time < round.arrival(round.far) + 2.8 : u < 2.8 || u > 6);
      // He keeps the blood moving, so that it does not set.
      const stir = (1 - step) * 0.07;
      bear(held, 1.08 - 0.1 * back + 0.06 * out - 0.16 * taking, 0.29 + 0.16 * out + 0.08 * taking, 1.15 * out + stir * Math.sin(t * 4.4), 0, stir * Math.cos(t * 4.4) - 0.25 * back);
    },
  },

  pass_bowl: {
    prop: 'mizrak', wide: 1.2, tall: 2.3,
    play: (man, t) => {
      const p = pose;
      const { held, spec, scale } = man;
      const half = (spec.gap ?? 0.95) / 2;
      const index = spec.index ?? 0;
      const first = index === 0;
      const last = index === (spec.count ?? 1) - 1;
      // Each man is half a round behind the one on his right, so they meet, and the bowl goes from hand to hand.
      const f = euclideanModulo(t / PASS_SECONDS - index / 2, 1);
      const out = f < 0.5;
      const across = out ? smoothstep(f * 2, 0, 1) : 1 - smoothstep(f * 2 - 1, 0, 1);
      const side = across * 2 - 1;
      // The full bowl goes above and the empty one comes back below it. At the two ends of the row it is one bowl:
      // the last man dashes the blood on the altar, and the first one receives it.
      const give = smoothstep(f, 0.4, 0.6);
      const dash = last && !spec.empty ? Math.sin(Math.PI * part(f, 0.34, 0.66)) : 0;
      const low = (last ? give : out ? 0 : 1) + (first ? (out ? 0.5 * (1 - smoothstep(f, 0, 0.12)) : -0.5 * smoothstep(f, 0.88, 1)) : 0);
      // One hand lets go before the other.
      const right = first ? low + (out && !last ? smoothstep(f, 0.4, 0.5) : 0) : out ? 1 - smoothstep(f, 0, 0.1) + (last ? give : smoothstep(f, 0.4, 0.5)) : last ? give : 1;
      const left = (last ? give : out ? 0 : smoothstep(f, 0.5, 0.6)) + (first ? low - (last ? give : out ? 0 : 1) : -smoothstep(f, 0.9, 1));
      p.twist += 0.55 * side;
      p.tilt -= 0.07 * side;
      p.side += 0.05 * side;
      p.yaw += 0.35 * side;
      p.bow += 0.05 + 0.04 * Math.abs(side) + 0.1 * dash;
      p.pitch += 0.08;
      settle();
      if (!held) return;
      const x = (side * half) / scale;
      const z = lerp(0.4, 0.35, Math.abs(side)) / scale + 0.12 * dash;
      const lift = 0.04 * Math.sin(across * Math.PI);
      held.put(x, (lerp(1.18, 1.0, right) + lift) / scale, z, 0, 0.2 * side, -1.1 * dash, false);
      held.take(0);
      held.put(x, (lerp(1.18, 1.0, left) + lift) / scale, z, 0, 0.2 * side, -1.1 * dash, false);
      held.take(1);
      held.put(x, (lerp(1.18, 1.0, low) + lift) / scale, z, 0, 0.2 * side, -1.1 * dash, false);
      if (held.load) held.load.visible = out && !spec.empty;
      p.holds[0] = p.holds[1] = false;
    },
  },

  tend_menorah: {
    wide: 1.6, tall: 2.2,
    play: (man, t) => {
      const p = pose;
      const { held, second, spec } = man;
      const gap = spec.gap ?? Math.abs(MENORAH.lamps[1]![2] - MENORAH.lamps[0]![2]) * AMAH;
      const dy = ((spec.table ?? MENORAH.height * AMAH) - MENORAH.height * AMAH) / man.scale;
      const turns = t / LAMP_SECONDS;
      const k = Math.floor(turns);
      const g = (turns - k) * LAMP_SECONDS;
      // From his right to his left, and back with longer steps.
      const from = LAMP_ORDER[euclideanModulo(k - 1, 7)]!;
      const to = LAMP_ORDER[euclideanModulo(k, 7)]!;
      const step = part(g, 0, to < from ? 1.9 : 1.1);
      glide((from - 3) * gap * 0.65, 0, (to - 3) * gap * 0.65, 0, step);
      const lamp = (lerp(from, to, smoothstep(step, 0, 1)) - 3) * gap;
      const x = (lamp / man.scale) - p.x / man.scale;
      const at = smoothstep(g, 1.3, 2) * (1 - smoothstep(g, 3.9, LAMP_SECONDS));
      const trim = smoothstep(g, 1.9, 2.1) * (1 - smoothstep(g, 2.9, 3.1));
      const oil = smoothstep(g, 2.9, 3.3) * (1 - smoothstep(g, 3.8, 4.2));
      p.bow += 0.09 * at + 0.05 * oil;
      p.twist += 0.16 * at - 0.2 * oil;
      p.yaw = 0.35 * x + 0.04 * Math.sin(t * 0.7);
      p.pitch += 0.02 - 0.06 * (1 - at);
      settle();
      held?.put(lerp(-0.2, x - 0.05, at) + 0.012 * trim * Math.sin(t * 11), lerp(1.3, 1.36, at) + dy + 0.01 * trim * Math.sin(t * 7), lerp(0.28, 0.42, at), 0.55 + 0.15 * trim * Math.sin(t * 11), 0.2, -0.25, false);
      held?.take(0);
      second?.put(lerp(0.2, x + 0.09, oil), lerp(1.1, 1.5, oil) + dy, lerp(0.2, 0.26, oil), 0.75 * oil, -0.5, 0, false);
      second?.take(1, 1, true);
      p.holds[1] = false;
    },
  },

  offer_ketores: {
    prop: 'ketores_bowl', wide: 1.5, tall: 2.2,
    play: (man, t) => {
      const p = pose;
      const { held, round, spec } = man;
      const u = euclideanModulo(t, 17);
      let lift = play(KETORES_LIFT, t);
      let tip = play(KETORES_TIP, t);
      let bow = play(KETORES_BOW, t);
      if (round) { lift = tip = 0; bow = way.stop >= 0 ? (way.stop ? 0.1 : 0.5) * Math.sin(Math.PI * part(way.since, 0.3, way.stay - 0.3)) : 0; }
      else {
        // He goes back with his face to the Kodesh, and bows as he goes.
        const there = play(KETORES_WALK, t);
        glide(0, 0, 0, 0.62, u < 6 ? part(u, 1, 3) : there > 0 ? 1 - part(u, 10.5, 15.5) : 0);
      }
      p.bow += bow;
      p.pitch += 0.1 * tip + 0.18 * bow - 0.1 * lift;
      p.yaw *= 0.3;
      settle();
      if (!held) return folded();
      if (held.load) held.load.visible = !spec.empty && (Boolean(round) || u < 8.2 || u > 16);
      if (!ahead(held)) return bear(held, 1.06 + 0.17 * lift, 0.27);
      held.put(0.02, 1.06 + 0.17 * lift, 0.18 + 0.1 * tip, 0.1 * tip, 0, 1.35 * tip + 0.06 * tip * Math.sin(t * 9));
      held.take(0);
      held.take(1);
    },
  },

  // In the Mikdash the Kohanim lift their hands above their heads, and the Kohen Gadol not above the Tzitz (Tamid 7:2, Sotah 38a).
  birchas_kohanim: {
    hands: ['blessing', 'blessing'], wide: 1.0, tall: 2.6,
    play: (man, t) => {
      const p = pose;
      const { role } = man.spec;
      const belowTzitz = role === 'kohen_gadol' || role === 'kohen_gadol_lavan';
      const bow = play(BLESSING_BOW, t);
      // All turn to the right, to the middle and to the left as one.
      const sway = Math.sin(t * 0.9) * (1 - bow * 4);
      p.side = 0.05 * sway;
      p.tilt = -0.045 * sway;
      p.twist = 0.12 * sway;
      p.bow = 0.02 + bow;
      p.yaw = 0.05 * sway;
      p.pitch = 0.16 + 2 * bow;
      p.roll = -0.03 * sway;
      settle();
      const own = 0.01 * Math.sin(t * 1.9 + man.seed);
      for (let side = 0; side < 2; side++) {
        const s = SIDES[side]!;
        if (belowTzitz) chest(s * 0.175, 1.415 + own, 0.37, va);
        else chest(s * 0.15, 1.865 + own, 0.25, va);
        // The fingers point up, and the palms look at the people.
        aim(side, va, s * 0.05, 1, belowTzitz ? 0.2 : 0.1, -s * 0.97, 0.08, 0.12);
        // The elbows are bent before the shoulders and a little apart, never out to the sides.
        p.hands[side]!.pole.set(s * 0.5, -0.7, belowTzitz ? 0.05 : 0.5);
      }
    },
  },

  pour_libation: {
    prop: 'kuz', wide: 1.3, tall: 2.4,
    play: (man, t) => {
      const p = pose;
      const { held, stream, spec } = man;
      const lift = play(POUR_LIFT, t);
      const tip = play(POUR_TIP, t);
      p.bow += 0.03 * lift - 0.05 * lift;
      p.pitch += -0.1 * lift + 0.22 * tip;
      p.yaw *= 0.3;
      for (let side = 0; side < 2; side++) p.feet[side]!.z += (side ? 0.1 : -0.08);
      settle();
      if (!held) return;
      held.put(0, lerp(1.08, 1.5, lift), lerp(0.18, 0.3, lift), 1.2 * tip, 0, 0);
      held.take(0);
      held.take(1, 1);
      if (stream && tip > 0.55) fall(man, stream, held, t, spec.table ?? 0.95);
    },
  },

  blow_trumpet: {
    prop: 'trumpet', wide: 1.2, tall: 2.3,
    play: (man, t) => {
      const p = pose;
      const { held } = man;
      const up = play(BLOW_LIFT, t);
      const air = play(BLOW_AIR, t);
      const u = euclideanModulo(t, 14);
      // The middle one of the three is broken.
      const broken = u > 5.2 && u < 7.4 ? 0.5 + 0.5 * Math.sin(u * 17) : 1;
      p.yaw *= 1 - up;
      p.roll *= 1 - up;
      p.bow = 0.02 - 0.02 * up - 0.07 * air * (0.7 + 0.3 * broken);
      p.pitch = lerp(p.pitch, -0.1 - 0.05 * air, up);
      settle();
      if (!held) return;
      // The lips, in the space of the man.
      euler.set(p.pitch, p.yaw, p.roll, 'YXZ');
      turned.setFromEuler(euler);
      euler.order = 'XYZ';
      vb.set(0, MAN.skull - MAN.neck - 0.066, 0.098).applyQuaternion(turned).applyQuaternion(p.trunk);
      const mouth = chest(0, MAN.neck, 0, vc).add(vb);
      const mx = mouth.x;
      const my = mouth.y;
      const mz = mouth.z;
      held.put(0.02, 1.17, 0.2, 0.6, 0.3, 0);
      const g = held.group;
      g.position.lerp(va.set(mx, my, mz), up);
      g.quaternion.slerp(turned.setFromEuler(euler.set(-0.12 - 0.1 * air, 0, 0)), up);
      held.take(0);
      held.take(1);
      p.holds[0] = p.holds[1] = false;
    },
  },

  play_music: {
    prop: 'harp', wide: 1.1, tall: 2.2,
    play: (man, t) => {
      const p = pose;
      const { held, second } = man;
      // All keep one beat.
      const beat = t * 2.6;
      const sway = Math.sin(beat * 0.5);
      p.side = 0.035 * sway;
      p.tilt = -0.055 * sway;
      p.twist = 0.12 * Math.sin(beat * 0.5 - 0.4);
      p.rise = -0.012 + 0.012 * Math.cos(beat);
      p.roll = -0.08 * sway;
      p.yaw = 0.15 * sway;
      p.pitch = 0.02 - 0.1 * (0.5 + 0.5 * Math.sin(beat * 0.25 + man.seed));
      p.feet[sway > 0 ? 0 : 1]!.y = 0.018 * Math.abs(sway);
      settle();
      if (held && second && held.thing === THINGS.cymbal) {
        const f = euclideanModulo(beat / TAU, 1);
        const open = smoothstep(f, 0.02, 0.4) * (1 - smoothstep(f, 0.78, 0.99));
        const high = 0.1 * open * (0.5 + 0.5 * sway);
        held.put(-0.0035 - 0.2 * open, 1.2 + high, 0.36 - 0.05 * open, 0, 0.35 * open, 0.2 * open);
        second.put(0.0035 + 0.2 * open, 1.2 + high * 0.6, 0.36 - 0.05 * open, 0, Math.PI - 0.35 * open, 0.2 * open);
        held.take(0);
        second.take(1);
        return;
      }
      if (held?.thing !== THINGS.harp && held?.thing !== THINGS.harp_of_eight) return bear(held);
      held.put(0.1, 1.13, 0.23, -0.12, -0.25, 0.12);
      held.take(1);
      p.holds[0] = false;
      // The right hand goes over the strings and plucks.
      const sweep = Math.sin(beat);
      const pluck = Math.max(0, Math.sin(beat * 4)) ** 2;
      vb.set(0.015 + 0.065 * sweep, 0.17 + 0.03 * Math.sin(beat * 2), 0.05 + 0.02 * pluck).applyQuaternion(held.group.quaternion).add(held.group.position);
      va.copy(vb);
      aim(0, va, 0.85, 0.15, -0.25 + 0.35 * pluck, -0.1, 0.95, 0.3);
    },
  },

  juggle_torches: {
    hands: ['grip', 'grip'], wide: 1.4, tall: 4.6,
    play: (man, t) => {
      const p = pose;
      const { torches } = man;
      const beat = t * 4.2;
      const sway = Math.sin(beat * 0.5);
      // He dances: a step to each side, and a spring in every beat.
      p.x = 0.16 * Math.sin(beat * 0.25);
      p.side = 0.04 * sway;
      p.crouch = 0.06 + 0.035 * Math.cos(beat);
      p.twist = 0.16 * sway;
      p.tilt = -0.05 * sway;
      p.face = 0.35 * Math.sin(beat * 0.125);
      for (let side = 0; side < 2; side++) {
        const lift = Math.max(0, Math.sin(beat * 0.5 + (side ? 0 : Math.PI)));
        p.feet[side]!.y = 0.1 * lift ** 2;
        p.feet[side]!.z += 0.06 * lift;
        p.feet[side]!.pitch = 0.35 * lift;
      }
      p.pitch = -0.42;
      p.yaw = 0.1 * sway;
      settle();
      const count = torches!.count;
      const each = Math.ceil(count / 2);
      // The torches go with him, if he dances along a way.
      const ground = man.round ? way.at : HERE;
      const course = man.round ? way.yaw : 0;
      // Every hand has its own torches. It throws each one up on the inside, and catches it on the outside.
      const hold = 0.22;
      const pace = 0.46;
      const round = each * pace;
      const air = round - hold;
      for (let side = 0; side < 2; side++) {
        const s = SIDES[side]!;
        const shift = side * pace * 0.5;
        const own = euclideanModulo(t + shift, pace);
        // The hand goes down with the torch that it caught, and comes up inside to throw it.
        const down = own < hold ? own / hold : 1 - (own - hold) / (pace - hold);
        const inner = own < hold ? smoothstep(own / hold, 0, 1) : 1 - smoothstep((own - hold) / (pace - hold), 0, 1);
        const dip = own < hold ? Math.sin(down * Math.PI) : 0.3 * Math.sin(down * Math.PI);
        const handX = s * lerp(0.4, 0.16, inner);
        const handY = 1.2 - 0.1 * dip;
        aim(side, va.set(handX, handY, 0.4), s * -0.2, 0.1, 0.97, 0, 1, 0);
        for (let i = side; i < count; i += 2) {
          const u = euclideanModulo(t + shift - ((i - side) / 2) * pace, round);
          let x = handX;
          let y = handY;
          let z = 0.4;
          let spin = 0.25;
          if (u >= hold) {
            const f = (u - hold) / air;
            x = s * lerp(0.16, 0.4, f);
            y = 1.2 + 4.9 * air * air * f * (1 - f);
            z = 0.4 + 0.1 * Math.sin(f * Math.PI);
            // Two turns in the air.
            spin = 0.25 + TAU * 2 * f;
          }
          turned.setFromEuler(euler.set(spin, 0, 0));
          va.set(x, y, z).multiplyScalar(man.scale).applyAxisAngle(UPWARDS, p.face);
          va.x += p.x;
          va.applyAxisAngle(UPWARDS, course).add(ground);
          vb.setScalar(1);
          turned.premultiply(ROUND.setFromAxisAngle(UPWARDS, p.face + course));
          torches!.setMatrixAt(i, matrix.compose(va, turned, vb));
          man.flame(i, va.add(vb.set(0, 0.5, 0).applyQuaternion(turned)), 0.3);
        }
      }
      man.flame(count, va.set(p.x, 0.07, 0.1).applyAxisAngle(UPWARDS, course).add(ground), 3.8);
      torches!.instanceMatrix.needsUpdate = true;
      torches!.boundingSphere!.center.copy(ground).y += 2.4;
    },
  },

  draw_water: {
    prop: 'tzelochis', wide: 1.4, tall: 2.5,
    play: (man, t) => {
      const p = pose;
      const { held, round, stream, spec } = man;
      if (!held) return;
      const u = euclideanModulo(t, 12);
      let bend = play(DRAW_BEND, t);
      let lift = play(DRAW_LIFT, t);
      let full = u > 3;
      let leave = u > 4 && u < 7;
      if (round) {
        // He fills it at the first stop of his way, and carries it high from there on.
        const at = way.stop === 0;
        bend = at ? Math.min(1, 1.6 * Math.sin(Math.PI * part(way.since, 0.7, way.stay * 0.75))) : 0;
        bend = smoothstep(bend, 0, 1);
        lift = at ? smoothstep(way.since, way.stay * 0.72, way.stay) : way.stop > 0 ? 0.6 : euclideanModulo(way.time, round.period) > round.period / 2 && !spec.closed ? 0 : 1;
        full = !at || way.since > way.stay * 0.4;
        leave = at && way.since > way.stay * 0.6;
      }
      p.bow += 1.0 * bend;
      p.crouch += 0.32 * bend;
      p.pitch += -0.15 * bend - 0.12 * lift;
      for (let side = 0; side < 2; side++) p.feet[side]!.z += (side ? 0.14 : -0.12) * bend;
      settle();
      if (held.load) held.load.visible = full && !spec.empty;
      const swing = 0.02 * way.go * Math.sin((way.steps / man.scale) * TAU * 2);
      held.put(0, lerp(lerp(1.06, 1.62, lift), 0.1, bend) + swing, lerp(lerp(0.2, 0.26, lift), 0.62, bend), 0.9 * bend, 0, 0, bend < 0.001);
      held.take(0);
      held.take(1);
      // Drops run off it as it comes out of the pool.
      if (stream && leave && bend < 0.8 && bend > 0.02) {
        fall(man, stream, held, t, 0);
        stream.scale.y = Math.min(stream.scale.y, 0.34 * Math.sin(bend * Math.PI) ** 0.5);
      }
    },
  },

  wave_tenufah: {
    prop: 'omer_sheaf', wide: 1.3, tall: 2.6,
    play: (man, t) => {
      const p = pose;
      const { held, second } = man;
      const x = play(WAVE_X, t);
      const y = play(WAVE_Y, t);
      const z = play(WAVE_Z, t);
      // Flour and loaves stay level.
      const tray = held !== null && LEVEL.has(held.thing);
      p.bow += 0.16 * Math.max(0, z) - 0.08 * Math.max(0, y) + 0.06 * Math.max(0, -y);
      p.twist += 0.5 * x;
      p.yaw = 0.25 * x;
      p.pitch += -0.3 * Math.max(0, y) + 0.1 * Math.max(0, -y);
      p.crouch += 0.07 * Math.max(0, -y);
      glide(0, 0, 0, 0.12, Math.max(0, z));
      settle();
      if (!held) return;
      const rustle = 0.05 * Math.sin(t * 15) * Math.min(1, Math.abs(x) + Math.abs(y) + Math.abs(z));
      held.put(second ? -0.045 : 0, 1.14 + 0.36 * y, 0.34 + 0.13 * z, (tray ? 0 : 0.35 * z) + rustle, 0, tray ? 0 : -0.3 * x);
      held.take(0);
      if (second) {
        second.put(0.04, 1.13 + 0.36 * y, 0.345 + 0.13 * z, 0.35 * z, 0, -0.3 * x);
        second.take(1);
      } else held.take(1);
    },
  },

  swap_lechem: {
    prop: 'lechem_tray', wide: 1.5, tall: 2.1,
    play: (man, t) => {
      const p = pose;
      const { held, spec, scale } = man;
      const { gap: deep = 0.3, table = 1.02 } = spec;
      const brings = (spec.index ?? 0) < (spec.count ?? 4) / 2;
      const u = euclideanModulo(t, SWAP_SECONDS);
      // "These draw and those lay down, and the handbreadth of the one is beside the handbreadth of the other."
      // So both rows move as one, a handbreadth at a time, and the table is never empty.
      const on = part(u, 1.5, 8.1) * 6;
      const k = Math.min(5, Math.floor(on));
      const push = (k + lerp(on - k, smoothstep(on - k, 0, 1), 0.7)) / 6;
      // The next round begins with the row that lies there, in the hands of those who take it away.
      const next = u > SWAP_SECONDS - 1.5;
      // How far the middle of his row is from the middle of the table, on his own side of it.
      const off = brings ? (next ? deep + 0.1 : deep * (1 - push) + 0.1 * (1 - part(u, 0.3, 1.5))) : next ? 0 : deep * push + 0.1 * part(u, 8.1, 9.2);
      // Those who bring step up to the table, and those who take away step back from it. Then they go back to their places.
      if (brings) glide(0, -SWAP_STEP, 0, 0, u < 9 ? part(u, 1, 6) : 1 - part(u, 10.6, 12.6));
      else glide(0, 0, 0, -SWAP_STEP, u < 12 ? part(u, 2.5, 8.5) : 1 - part(u, 15.8, 18));
      const reach = SWAP_REACH - off - p.z;
      const free = brings ? smoothstep(u, 9, 10) * (1 - smoothstep(u, SWAP_SECONDS - 2.2, SWAP_SECONDS - 1.5)) : smoothstep(u, 15, 15.7) * (1 - smoothstep(u, SWAP_SECONDS - 1.5, SWAP_SECONDS - 0.4));
      const far = part(reach, 0.4, SWAP_REACH) * (1 - free);
      p.bow += 0.1 * (1 - free) + 0.34 * far;
      p.pitch += 0.12;
      p.yaw *= 0.2;
      settle();
      if (!held) return;
      held.group.visible = brings || u < 15 || next;
      held.put(0, (table + 0.1 * part(off, deep, deep + 0.1)) / scale, reach / scale, 0, 0, 0, false);
      held.take(0, 1 - free);
      held.take(1, 1 - free);
      // The row stays on the table, also where an arm is a little too short for it.
      p.holds[0] = p.holds[1] = false;
    },
  },

  lock_gates: {
    hands: ['rest', 'rest'], wide: 2.1, tall: 2.7,
    play: (man, t) => {
      const p = pose;
      const { stage, spec, scale } = man;
      if (!stage) return;
      const s = (spec.index ?? 0) % 2 ? 1 : -1;
      const wide = (spec.gap ?? 2) / 2;
      // All of it runs back the same way, for the morning.
      const u = euclideanModulo(t, 34);
      const c = u < 19 ? u : Math.max(0, 19 - (u - 19) * 1.27);
      const shut = smoothstep(part(c, 1, 8.5), 0, 1);
      const angle = 1.3 * (1 - shut);
      stage.leaf.rotation.y = s * angle;
      // He has both hands on the inner face of the leaf and walks round with it.
      const r = wide * 0.66;
      const lx = s * (wide - r * Math.cos(angle));
      const lz = r * Math.sin(angle);
      const nx = s * Math.sin(angle);
      const nz = Math.cos(angle);
      const stand = 0.5;
      const gx = lx + nx * stand;
      const gz = lz + nz * stand;
      // Then he takes his end of the bar from the floor, lifts it and lays it across both leaves.
      const over = smoothstep(part(c, 8.8, 10.4), 0, 1);
      const raise = smoothstep(part(c, 11.4, 14.4), 0, 1);
      const off = smoothstep(part(c, 15.2, 17), 0, 1);
      const bx = s * wide * 0.5;
      const bz = 0.62 + 0.3 * off;
      p.x = lerp(gx, bx, over);
      p.z = lerp(gz, bz, over);
      p.face = turnTo(Math.atan2(-nx, -nz), Math.PI, over);
      const busy = Math.max(Math.sin(shut * Math.PI), Math.sin(over * Math.PI), Math.sin(off * Math.PI));
      const steps = (shut * 1.3 * (r + stand)) / 0.5 + over * 0.8 + off * 0.8;
      for (let side = 0; side < 2; side++) {
        const { forward, up } = treadAt(steps + side * 0.5);
        p.feet[side]!.z += 0.13 * forward * busy;
        p.feet[side]!.y = 0.04 * up * busy;
      }
      const push = Math.sin(shut * Math.PI) ** 0.5;
      const pick = smoothstep(part(c, 10.2, 11.4), 0, 1) * (1 - raise);
      p.bow += 0.22 * push * (1 - over) + 0.58 * pick;
      p.crouch += 0.03 * push * (1 - over) + 0.16 * pick;
      p.pitch += -0.12 * push * (1 - over) + 0.05;
      p.yaw *= 0.4;
      settle();
      hang(0);
      hang(1);
      if (stage.bar) stage.bar.position.set(0, lerp(0.2, 1.085, raise), lerp(0.3, 0.16, raise));
      const barY = lerp(0.2, 1.085, raise) / scale;
      const barZ = (p.z - lerp(0.3, 0.16, raise)) / scale;
      const onLeaf = smoothstep(c, 0.2, 1) * (1 - smoothstep(c, 8.5, 9.1));
      const onBar = smoothstep(c, 10.4, 11.3) * (1 - smoothstep(c, 14.5, 15.2));
      for (let side = 0; side < 2; side++) {
        const k = SIDES[side]!;
        aim(side, va.set(k * 0.15, 1.2, (stand - 0.045) / scale), -k * 0.1, 0.98, 0.12, -k, 0.1, 0.05, onLeaf);
        aim(side, va.set(k * 0.16, barY - 0.03, barZ - 0.01), -k * 0.2, 0.05, 0.97, k * 0.97, 0.05, 0.1, onBar);
      }
    },
  },

  wash_hands: {
    hands: ['support', 'support'], wide: 1.1, tall: 2.1,
    play: (man, t) => {
      const p = pose;
      const share = man.round ? (way.stop >= 0 ? Math.min(1, way.since, way.stay - way.since) : 0) : play(WASH, t);
      const rub = Math.sin(t * 6.4);
      p.bow += 0.62 * share;
      p.crouch += 0.1 * share;
      p.pitch += 0.12 * share;
      settle();
      hang(0, man.swingOf(0));
      hang(1, man.swingOf(1));
      for (let side = 0; side < 2; side++) {
        const s = SIDES[side]!;
        va.set(s * (0.045 + 0.02 * rub * s), 0.86 + 0.015 * rub * s, 0.47 + 0.03 * rub * s);
        aim(side, va, -s * 0.35, 0.02, 0.94, s * 0.85, 0.5 * rub * s, 0.3, share);
      }
    },
  },
};
const ROUND = new THREE.Quaternion();
const HERE: Readonly<V3> = v3(0, 0, 0);

/** A torch in the right hand, up and a little ahead. It wavers as he moves. */
function light(held: Held, t: number, seed: number, high: number): void {
  held.single = 0;
  held.put(-0.27, 1.34 + 0.1 * high + 0.012 * Math.sin(way.steps * TAU * 2), 0.33 + 0.03 * high, 0.16 + 0.03 * drift(t, 1.3, seed), 0, 0.1 + 0.03 * drift(t, 1.1, seed + 2));
  held.take(0);
}

/** A staff in the right hand. It stands on the ground, and goes forward with the left foot. */
function lean(held: Held, t: number): void {
  held.single = 0;
  const tread = treadAt(way.steps + 0.5);
  const { go, grade } = way;
  const z = 0.3 + 0.13 * tread.forward * go;
  held.put(-0.31, 1.06 + z * grade + 0.05 * tread.up * go, z, -0.12 * tread.forward * go + 0.04, 0, 0.05 + 0.01 * Math.sin(t * 0.8), false);
  held.take(0);
}

/** A stream from the spout of the jug down to `floor` metres above the ground. */
function fall(man: Person, stream: THREE.Mesh, held: Held, t: number, floor: number): void {
  // The spout, in the space of the jug.
  const k = held.thing === THINGS.kuz ? 1 : held.thing === THINGS.tzelochis ? 1.15 : 1.55;
  // In the space of the man. `update` brings it to where he is.
  stream.position.set(0, 0.088 * k, 0.215 * k).applyQuaternion(held.group.quaternion).add(held.group.position).multiplyScalar(man.scale);
  const wide = 1 + 0.15 * Math.sin(t * 23);
  stream.scale.set(wide, Math.max(0.02, stream.position.y - floor), wide);
  stream.visible = true;
}

/** Make one person. Call `update` in every frame in which he is seen. */
export const createLivingActor = (spec: LivingActorSpec, materials: MaterialLibrary): LivingActor => new Person(spec, materials);

// ---------------------------------------------------------------------------
// Where the service of the day takes place, in amos
// ---------------------------------------------------------------------------

type Amos = readonly [x: number, y: number, z: number];

/** A place and the way it faces. Beside it, +z is the way it faces and +x is to its left, as with a man. */
export interface AvodahAnchor {
  readonly pos: Amos;
  readonly yaw: number;
}

interface TamidLines { readonly row: number; readonly way: number }

/** All that a cast needs to know about a Beis HaMikdash. `avodahAnchorsFor` fills it in for the six eras. Numbers are in amos, and every height is that of the floor where a man stands. */
export interface AvodahAnchors {
  /** Which era these anchors belong to (used for era-specific Azarah patrol clearances). */
  readonly era?: TempleEraId;
  /** The court of the Mishkan and of Shiloh: a small altar, and a narrow Kodesh with room for one man more. */
  readonly tent: boolean;
  /** The Third House. */
  readonly third: boolean;
  /** The pavement of the Azarah. */
  readonly floorY: number;
  /** `half` is half the width of its base. */
  readonly altar: { readonly center: Amos; readonly topY: number; readonly half: number };
  /**
   * The middle of the Kevesh at its foot and at its head. They go up `lane` amos to the east of it, and come down as far to the west.
   * `rim`: points between the foot and the head where the stone does not rise evenly.
   */
  readonly ramp: { readonly start: Amos; readonly end: Amos; readonly lane: number; readonly rim: readonly Amos[]; readonly east?: boolean };
  /** The great Ma'arachah, where one stands to lay wood on it, and where those with the shovels draw the ashes together. */
  readonly fire: { readonly center: Amos; readonly stand: Amos; readonly shovels: AvodahAnchor };
  /** North of the altar: the place of the morning Tamid, and that of the afternoon. */
  readonly azarahNorth: AvodahAnchor;
  readonly azarahNorthLate: AvodahAnchor;
  /** How far behind each lamb the row with the bowls stands, and the way to the altar runs, clear of the men of the model. */
  readonly tamid: { readonly morning: TamidLines; readonly late: TamidLines };
  /** The circle of the lottery, and the place of the offerings of the people. */
  readonly payis: AvodahAnchor;
  readonly midday: AvodahAnchor;
  /** Where the two groups of the watch meet, and the fire of Beis HaMoked. The men stand `reach` amos from its middle. */
  readonly watch: AvodahAnchor;
  readonly firePit: AvodahAnchor & { readonly reach: number };
  /** The heap of the Terumas HaDeshen, beside the ramp. `round`: so far to the east he goes past a guard who stands on his way. */
  readonly ashes: AvodahAnchor & { readonly round: number };
  /** Each man faces his spout. Behind him there are three amos of free floor. */
  readonly laver: { readonly place: AvodahAnchor; readonly spouts: readonly AvodahAnchor[] };
  /** Where the Kohanim bless the people, with the places in the row. */
  readonly ulamSteps: AvodahAnchor & { readonly row: readonly number[] };
  /** Below the steps: the trumpets. */
  readonly signals: AvodahAnchor;
  /** At the edge of the Duchan, beside the Levi'im who sing: Ben Arza with the cymbals. In the tents, where there is no Duchan, east of the altar. Tamid 7:3, Rambam, Temidin UMusafin 6:6-7. */
  readonly duchan: AvodahAnchor;
  /** Where the Levi'im keep watch, outside the Azarah. Middos 1:1, Rambam, Beis HaBechirah 8:4. */
  readonly leviteWatch: AvodahAnchor;
  /** Where the wine is poured. */
  readonly wine: AvodahAnchor;
  /** In the Kodesh, one who comes to the Menorah or to the golden altar stops at the first point. He comes from the second one and goes back there. `late` is the way in the afternoon. */
  readonly menorah: { readonly base: Amos; readonly way: readonly [Amos, Amos]; readonly late: readonly [Amos, Amos]; readonly stand: AvodahAnchor; /** A Kohen of the model already tends the lamps. */ readonly tended: boolean };
  readonly ketores: { readonly smoke: Amos; readonly rise: number; readonly way: readonly [Amos, Amos] };
  /** The gate at evening. `leaves` is the width of the gate that two men shut, and 0 where there is no passage for one. */
  readonly gate: AvodahAnchor & {
    /**
     * The middle of the flames where the Kohanim of the watch warm themselves at evening, or null. Middos 1:8, Tamid 1:1. In Bayis Sheni this is the
     * hearth of Beis HaMoked, and in the tents the fire of the camp outside the court. In Ezra's House the chamber has a fire only in the night scene of
     * Rosh Chodesh. No source tells of such a chamber in the First or the Third House. No fire burns on the open pavement of the Azarah.
     */
    readonly fire: Amos | null;
    readonly leaves: number;
  };
}

/** The edge of the Duchan in each era, clear of those of the model who sing there. He faces the altar. */
const DUCHAN_EDGE: Readonly<Record<TempleEraId, Amos>> = {
  mishkan: [-53, 0.04, -4.5], shiloh: [-53, 0.04, -4.5], givon: [-53, 0.04, -4.5],
  bayis_rishon: [18.8, 1.53, -10.7],
  bayis_sheni_ezra: [13.5, 14.5, -3], bayis_sheni: [13.5, 14.5, -3],
  bayis_shlishi: [33, 5.5, -7],
};

/** A point `a` amos to the left of a place and `c` before it. */
const beside = ({ pos: [x, y, z], yaw }: AvodahAnchor, a: number, c: number, b = 0): Amos =>
  [x + a * Math.cos(yaw) + c * Math.sin(yaw), y + b, z - a * Math.sin(yaw) + c * Math.cos(yaw)];
const towards = (from: Amos, to: Amos): number => Math.atan2(to[0] - from[0], to[2] - from[2]);
const EAST = Math.PI / 2;

/** The places of one era, from the same tables that the cameras and the vessels of `sequences.ts` use. */
export function avodahAnchorsFor(era: TempleEraId, eastKevesh = false): AvodahAnchors {
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  const third = era === 'bayis_shlishi';
  const rishon = era === 'bayis_rishon';
  const eastRamp = third && eastKevesh;
  const at = (place: RitePlace): AvodahAnchor => getEraRitePlaceAmos(place, era);
  const [altarX, , altarZ] = tent ? ERA_LAYOUT.mishkan.altar : ERA_LAYOUT[era].altar;
  const floorY = at('signals').pos[1];
  // The field stones on the altar of Shiloh are not even, and some lie a little lower.
  const topY = third ? MIZBEACH_HAOLAH.topY : getEraKohenGadolSpotAmos('mizbeach_top', era).pos[1] - (era === 'shiloh' ? 0.02 : 0);
  // Length of the ramp on the ground, its head, and the great fire, from the middle of the altar.
  const [head, length, lane, half] = tent ? [2.5, 9, 0.75, 2.9] : rishon ? [14, 30, 3.6, 14] : [third ? KEVESH.head[2] : 14, 32, 5.6, 16];
  const [fire, stand, shovels]: readonly [Amos, Amos, Amos] = tent ? [[0, 0, 0], [0, 0, 2.15], [0, 0, 2.15]]
    : rishon ? [[0, 0, 2.2], [1.6, 0, 7.2], [-1.4, 0, 7.3]] : third ? [[7, 0, 0], [3.3, 0, 4.1], [0.6, 0, 4.5]] : [[2, 0, 6.6], [4.6, 0, 11.2], [1.4, 0, 12.9]];
  const top = ([x, , z]: Amos): Amos => [altarX + x, topY, altarZ + z];
  const place = at('laver');
  // Two spouts stay free beside the men of the model. In the court of Shlomo there is a bowl, for the Yam stands too high.
  const [bowlX, , bowlZ] = tent ? [...ERA_LAYOUT.mishkan.kiyor] : third ? KIYOR.position : rishon ? place.pos : ERA_LAYOUT[era as 'bayis_sheni'].kiyor;
  const spout = (angle: number, reach: number): AvodahAnchor => {
    const pos: Amos = [bowlX + Math.sin(angle) * reach, place.pos[1], bowlZ + Math.cos(angle) * reach];
    return { pos, yaw: towards(pos, [bowlX, 0, bowlZ]) };
  };
  const spouts = rishon
    ? [{ pos: beside(place, -0.15, -0.6), yaw: place.yaw }, { pos: beside(place, -0.15, 2.1), yaw: place.yaw + Math.PI }]
    : tent ? [spout(0, 2.95), spout(0.8, 2.95)] : [spout(EAST / 2, 3.3), spout(EAST * 1.5, 3.3)];
  const inner = at('lamps').pos[1];
  const way = (a: readonly [number, number], b: readonly [number, number]): readonly [Amos, Amos] => [[a[0], inner, a[1]], [b[0], inner, b[1]]];
  // The Menorah of Moshe stands in the south at `vesselsX` in the tents (2½ amos clear of the south wall), and between the two rows of Shlomo's ten.
  const { mishkan: tentLayout, bayis_rishon: firstLayout } = ERA_LAYOUT;
  const [lampsX, lampsZ] = tent ? [tentLayout.vesselsX, tentLayout.menorahZ] : rishon ? [firstLayout.vesselsX, firstLayout.menorahZ] : [-100, ERA_LAYOUT.bayis_sheni.menorahZ];
  const gate = at('gate');
  // In the House of Shlomo he goes along the aisle between the rows of lamps, which is 0.8 amah wide.
  const lamps = tent ? way([lampsX - 1.4, 0.2], [lampsX - 4.0, 0.2])
    : rishon ? way([lampsX - 2, lampsZ], [firstLayout.rowsX[0] - 1, lampsZ])
      : third ? way([-97.6, 4.4], [-86, 4.4]) : way([-101.6, 4.4], [-110, 4.4]);
  const menorahStand: AvodahAnchor = third
    ? { pos: [MENORAH.position[0] + 1, MENORAH.evenHamaalos[0]!.y[1], MENORAH.position[2]], yaw: -EAST }
    : era === 'bayis_sheni'
      ? { pos: [lampsX + 1, inner + 0.9, lampsZ], yaw: -EAST }
      : era === 'bayis_sheni_ezra'
        ? { pos: [lampsX - 1, inner + 0.9, lampsZ], yaw: EAST }
        : { pos: [lampsX + 0.95, inner, lampsZ], yaw: -EAST };
  const hearth = { ...at('hearth'), reach: era === 'bayis_sheni' ? 3.5 : 1.85 };
  return {
    era, tent, third, floorY,
    altar: { center: [altarX, floorY, altarZ], topY, half },
    ramp: eastRamp
      ? {
          start: [altarX + head + length, floorY, altarZ],
          end: [altarX + head, topY, altarZ],
          lane: 3.8,
          rim: [],
          east: true,
        }
      : {
          start: [altarX, floorY, altarZ + head + length], end: [altarX, tent ? 3 : rishon ? 9.05 : topY, altarZ + head], lane,
          rim: [],
        },
    // In the Third House they stand at the Tapuach, the heap of ashes in the middle of the altar. Tamid 2:2.
    fire: { center: top(fire), stand: top(stand), shovels: { pos: top(shovels), yaw: towards(shovels, third ? [0, 0, 0] : fire) } },
    azarahNorth: at('lamb'), azarahNorthLate: at('lambLate'),
    tamid: tent ? { morning: { row: -3, way: 0 }, late: { row: -3, way: 0 } }
      : { morning: { row: -3.4, way: rishon ? -7.1 : -6.1 }, late: { row: rishon ? -3.4 : -4.8, way: -7.5 } },
    payis: at('payis'), midday: at('midday'),
    // The hearth in Beis HaMoked of Bayis Sheni is the great one of the model.
    watch: at('watch'), firePit: hearth,
    // A Kohen of the night watch stands in the Third House between the heap and the foot of the ramp.
    ashes: eastRamp ? { pos: [29.5, floorY, -7.2], yaw: Math.PI, round: 0 } : { ...at('ashes'), round: third ? 2 : 0 },
    laver: { place, spouts },
    // The stream of the Third House runs down between the first two and the others. In the court of the tent there is room for Aharon and his sons alone.
    ulamSteps: { ...at('blessing'), row: tent ? [-3.2, -1.6, 0, 1.6, 3.2] : [-8, -5.4, -0.6, 2, 4.6, 7.2] },
    signals: at('signals'), wine: at('wine'),
    duchan: { pos: DUCHAN_EDGE[era], yaw: -EAST }, leviteWatch: getLeviteWatchPostAmos(era),
    menorah: {
      base: third ? MENORAH.position : [lampsX, inner, lampsZ],
      way: lamps, late: tent || third || rishon ? lamps : way([-101.6, 4.4], [-90, 4.5]),
      stand: menorahStand, tended: true,
    },
    ketores: {
      smoke: [tent ? tentLayout.incenseX : rishon ? firstLayout.incenseX : MIZBEACH_HAZAHAV.position[0], inner + 2.15, 0],
      rise: tent ? 7 : rishon ? 26 : 36,
      // On the side where the viewer sees past the Kohen Gadol.
      // The golden altar stands at `incenseX`. In the tents and in the House of Shlomo the aisle on the axis, between the Menorah and the Shulchan, is free.
      way: tent ? way([tentLayout.incenseX - 1.6, -0.85], [tentLayout.incenseX - 5, -0.85])
        : rishon ? way([firstLayout.incenseX - 2, -1.2], [firstLayout.incenseX - 6, -1.2])
          : third ? way([-91.6, 2.2], [-82, 2.2]) : way([-98, -2.4], [-96.6, -7.6]),
    },
    // Only the Third House has a passage here, with a wall on each side.
    gate: {
      ...gate, leaves: third ? 7.3 : 0,
      // The flames of the great hearth stand a little higher than those of a fire on the ground.
      fire: era === 'bayis_sheni' ? [hearth.pos[0], hearth.pos[1] + 0.33, hearth.pos[2]] : tent ? hearth.pos : null,
    },
  };
}

// ---------------------------------------------------------------------------
// Who serves in each part of the day
// ---------------------------------------------------------------------------

const metres = ([x, y, z]: Amos): [number, number, number] => [x * AMAH, y * AMAH, z * AMAH];
/** A point of a way, from amos. */
const point = ([x, y, z]: Amos, pause?: number, face?: number): LivingWaypoint => ({ x: x * AMAH, y: y * AMAH, z: z * AMAH, pause, face });
/** One who stays in his place, with a turn against the way that it faces. */
const standing = (place: AvodahAnchor, a: number, c: number, turn = 0): { position: [number, number, number]; yaw: number } =>
  ({ position: metres(beside(place, a, c)), yaw: place.yaw + turn });

/** In the Mishkan and in Shiloh the pans and the bowls of the altar were of bronze. Shmos 27:3, 38:3. */
const ofTheAltar = ({ tent }: Pick<AvodahAnchors, 'tent'>): Pick<LivingActorSpec, 'metal'> => (tent ? { metal: 'corinthianBronze' } : {});

/** The slope of the ramp from its foot to its head, `offset` amos to the right of its middle as one climbs. */
const slope = ({ start, end, rim, east }: AvodahAnchors['ramp'], offset: number): LivingWaypoint[] =>
  [start, ...rim, end].map(([ax, y, z]) => point(east ? [ax, y, z - offset] : [ax + offset, y, z]));

/** Up on the right side of the ramp with a load, to the fire, and down on the left side. Zevachim 6:3. */
function climbers({ ramp, fire, tent }: AvodahAnchors, props: readonly LivingProp[], seed: number, source = 'avodah_mizbeach'): LivingActorSpec[] {
  const { start: [x, y, z], end: [headX, , headZ], lane, east } = ramp;
  const topY = fire.stand[1];
  // He turns on the flat stone, at both ends of the slope.
  const path: LivingWaypoint[] = east
    ? [
        point([x + 1.7, y, z], 3), point([x + 1.7, y, z - lane]), ...slope(ramp, lane), point([headX - 1.1, topY, z - lane]),
        point(fire.stand, 4.6, towards(fire.stand, fire.center)),
        point([headX - 1.1, topY, z + lane]), ...slope(ramp, -lane).reverse(), point([x + 1.7, y, z + lane]),
      ]
    : (() => {
        const below = z + 1.7;
        const above = Math.max(fire.stand[2], headZ - 1.1);
        return [
          // The ramp of the tent is narrow, and there he needs no more than one corner.
          ...(tent ? [point([x + lane, y, below], 3)] : [point([x, y, below], 3), point([x + lane, y, below])]), ...slope(ramp, lane), point([x + lane, topY, above]),
          point(fire.stand, 4.6, towards(fire.stand, fire.center)),
          point([x - lane, topY, above]), ...slope(ramp, -lane).reverse(), point([x - lane, y, below]),
        ];
      })();
  const { period } = new Round(path, true, 0.85);
  return props.map((prop, i) => ({ role: 'kohen', action: 'carry_ramp', prop, path, closed: true, speed: 0.85, phase: (period * (i + 0.45)) / props.length, seed: seed + i, empty: prop === 'mizrak', source }));
}

/**
 * The wine of the Tamid. All who go up on the altar go round it from the east side of the ramp to the west side, but not one who brings wine: he turns
 * left at the head of the ramp to the south-western corner, and goes back on his heel by the way that he came. Zevachim 6:3, Sukkah 48b.
 * He keeps between the line of those who go up and that of those who come down.
 */
function wineBearer({ ramp, fire, altar, era }: AvodahAnchors, seed: number, period: number): LivingActorSpec {
  const { start: [x, y, z], end: [headX, , headZ], east } = ramp;
  const topY = fire.stand[1];
  const [middleX, , middleZ] = altar.center;
  // The altar of Shlomo is narrower at its top.
  const [reachX, reachZ] = era === 'bayis_rishon' ? [8.9, 10] : [11.4, 11.4];
  const corner: Amos = [middleX - reachX, topY, middleZ + reachZ];
  const face = -EAST / 2;
  const way = (wait: number): LivingWaypoint[] => east
    ? [point([x + 3.4, y, z + 1.2], wait), ...slope(ramp, -1.2), point([headX - 1.6, topY, z + 1.2]), point([headX - 2.6, topY, middleZ + reachZ]), point(corner, 5.2, face)]
    : [point([x - 1.2, y, z + 3.4], wait), ...slope(ramp, -1.2), point([x - 1.2, topY, Math.min(headZ - 1.1, middleZ + reachZ + 0.8)]), point(corner, 5.2, face)];
  // He waits below for so long that his round takes as long as that of the others, and he crosses their way when it is free.
  const wait = 1 + period - new Round(way(1), false, 0.85).period;
  return { role: 'kohen', action: 'carry_ramp', prop: 'kuz', path: way(wait), speed: 0.85, phase: period * WINE_PHASE, seed, source: 'avodah_mizbeach' };
}
/** The share of the round by which he is ahead of the first of the others. With it nobody comes nearer to him than 1.1 m in any era. */
const WINE_PHASE = 0.35;

/**
 * The lamb of the Tamid: one Kohen receives the blood in a Mizrak and carries it round the altar. There is no row that hands
 * the bowls on; that was only for the Korban Pesach (Pesachim 5:5-6, festivalStaging). Tamid 3:4 speaks only of fetching the 93 vessels.
 * Tamid 4:1; Rambam, Temidin UMusafin 1:9, 6:4. He receives the blood north of the altar and dashes it at the north-eastern corner, which
 * covers the east and the north. He then walks round the north and the west of the altar, never over its body, and dashes it at the
 * south-western corner, which covers the west and the south. The rest of the blood he pours at the south side of the Yesod, west of the ramp.
 */
function tamid(a: AvodahAnchors, place: AvodahAnchor, seed: number, { way: line }: TamidLines): LivingActorSpec[] {
  const { altar, tent } = a;
  const metal = ofTheAltar(a);
  // This place faces west, so its left is the south, where the altar is: `a` runs south and `c` runs west.
  const edge = altar.center[2] - altar.half - place.pos[2];
  // The first of the two dashes is at the north-eastern corner. Tamid 4:1.
  const corner = place.pos[0] - (altar.center[0] + altar.half - 1);
  const [near, far] = [edge - 2.2, line - 2.2];
  // The second is at the south-western corner. A man who goes round keeps 2.2 amos from the foot of the altar.
  const west = place.pos[0] - (altar.center[0] - altar.half - 2.2);
  const [south, southWest] = [edge + 2 * altar.half + 2.2, edge + 2 * altar.half - 1];
  // The Yesod on the south, at its west end. The little ramp to the Yesod and the Kevesh stand east of this place, and so does the ramp of the tent.
  const pour = place.pos[0] - (altar.center[0] - altar.half + (tent ? 0.5 : -1.2));
  // The way back keeps 2.2 amos further out on the north, clear of the rings on the floor.
  const home = tent ? -2.6 : -3;
  // Out by one line and back by another, clear of the rings on the floor. The last number is his turn at a stop.
  const ways: readonly (readonly [a: number, c: number, pause?: number, face?: number])[] = [
    ...(tent
      // Round the table on the west, and between it and the altar.
      ? [[-2.6, 0.5, 2.8, 1.2], [-1.8, 2.6], [3.5, 2.6], [3.5, corner + 1.4], [near, corner, 5.6, EAST]] as const
      : corner < line - 1
        // The corner lies further east than his line.
        ? [[-3, -0.3, 2.8, 1.6], [-3, line], [near, line], [near, corner, 5.6, EAST]] as const
        // It lies between the lamb and his line, so he goes out by the outer one.
        : [[-3, -0.3, 2.8, 1.6], [-3, 1], [-6.8, 1], [-6.8, far], [near, far], [near, corner, 5.6, EAST]] as const),
    // West along the north of the altar, south along its west, and east along the south to the Yesod.
    [near, west], [southWest, west, 5.6, Math.PI], [south, west], [south, pour, 4.2, -EAST],
    // And back: past the west corner without a stop, round the north, home.
    [south, west], [near - 2.2, west], [home, west], ...(tent ? [] : [[-3, 1] as const]),
  ];
  const path = ways.map(([a, c, pause, face]) => point(beside(place, a, c), pause, face === undefined ? undefined : place.yaw + face));
  const { period } = new Round(path, true, 0.9);
  return [{ role: 'kohen', action: 'slaughter_dash', path, closed: true, speed: 0.9, phase: period * 0, ...metal, seed: seed + 6, source: 'avodah_mizbeach' }];
}

/**
 * A round with an officer who has a staff, and men with torches (weekdays only) before and behind him. Middos 1:2, Tamid 1:3.
 * They are Levi'im, so they go behind the post of a Levi, outside the Azarah. Middos 1:1, Rambam, Beis HaBechirah 8:4.
 */
function patrol(post: AvodahAnchor, seed: number, shabbos: boolean, tent: boolean): LivingActorSpec[] {
  // In the camp a fence stands south of the post, so there they go round further to the north.
  const [south, north] = tent ? [-1.9, 6.5] : [-4.4, 4];
  // At the post he turns to the man who keeps watch there.
  const path = ([[south, -2], [-0.3, -2], [north, -2], [north, -4.5], [south, -4.5]] as const)
    .map(([a, c], i) => point(beside(post, a, c), i === 1 ? 4.2 : undefined, i === 1 ? post.yaw : undefined));
  // When the stage opens they have just greeted him, and go on along the line.
  const walk = { action: 'patrol_torch', path, closed: true, speed: 0.75, phase: 15.5, source: 'avodah_guards' } as const;
  return [
    { ...walk, role: 'levi', prop: 'staff', seed },
    { ...walk, role: 'levi', prop: shabbos ? 'none' : 'torch', behind: -1.05, seed: seed + 1 },
    { ...walk, role: 'levi', prop: shabbos ? 'none' : 'torch', behind: 1.05, seed: seed + 2 },
    { role: 'levi', action: 'stand', prop: 'staff', ...standing(post, -0.3, 0, Math.PI), seed: seed + 3, source: 'avodah_guards' },
  ];
}

/**
 * Broad, obstacle-checked Azarah perimeter inspection circuits matching Tamid 1:3.
 * Each group patrols out along open courtyard paving, turns along the outer lane,
 * and meets the opposite group face-to-face at index 1 (`4.6 s` "Shalom, hakol shalom!" pause).
 * Coordinates verified clear of the Altar, Ulam steps, Beis HaMitbachayim rings/tables/Nanasim,
 * Solomon's bronze lavers (Meichonos), Nikanor leaves, and flanking chambers.
 */
const AZARAH_INSPECTION_LOOPS: Readonly<Partial<Record<TempleEraId, Readonly<Record<'1' | '-1', { readonly corners: readonly (readonly [number, number])[]; readonly face: number }>>>>> = {
  // Open NW Azarah x ∈ [-48.5, -17.5], z ∈ [-39.5, -13.5] (clear of Nanasim x=-15.95, Chambers z=-41, Ulam z=-12, House x=-50).
  bayis_shlishi: {
    '1': { corners: [[-25, -17.5], [-25, -26.8], [-40.5, -26.8], [-40.5, -17.5]], face: Math.PI },
    '-1': { corners: [[-25, -38.5], [-25, -29.2], [-40.5, -29.2], [-40.5, -38.5]], face: 0 },
  },
  // Open north court clear of Solomon's Meichonos (x=-40±2.4, -55±2.4 at z∈[-30.5,-25.5]) and Altar (x∈[-23.3,-2.7]).
  bayis_rishon: {
    '1': { corners: [[-26, -34], [-34.8, -34], [-34.8, -46], [-26, -46]], face: -EAST },
    '-1': { corners: [[-50.5, -34], [-37.2, -34], [-37.2, -46], [-50.5, -46]], face: EAST },
  },
  // Open NW court east of Heichal (x=-51, |z|≤30.6) and west of Altar (x=-29, |z|≤16).
  bayis_sheni_ezra: {
    '1': { corners: [[-38, -19], [-38, -29.8], [-48, -29.8], [-48, -19]], face: Math.PI },
    '-1': { corners: [[-38, -44.2], [-38, -32.6], [-52, -32.6], [-52, -44.2]], face: 0 },
  },
  // Ezras Yisrael narrows between Duchan step (x=14.8), Nikanor leaves (x=19.6, z=±4.8), and chambers (x≥17, |z|≥13).
  bayis_sheni: {
    '1': { corners: [[23.2, 8.4], [17.8, 8.4], [17.8, 11.8], [23.2, 11.8]], face: Math.PI },
    '-1': { corners: [[17.8, -10.8], [17.8, 5.8], [16.2, 5.8], [16.2, -10.8]], face: 0 },
  },
};

/** One of the two groups of Kohanim who go round the Azarah before dawn, with a torch on weekdays. They meet the others, greet them, and go on. `side`: 1 = the group on the left of the place. Tamid 1:3. */
function inspection(place: AvodahAnchor, side: 1 | -1, followers: number, seed: number, shabbos: boolean, era?: TempleEraId): LivingActorSpec[] {
  const custom = era ? AZARAH_INSPECTION_LOOPS[era]?.[side === 1 ? '1' : '-1'] : undefined;
  const path = custom
    ? custom.corners.map(([x, z], i) => point([x, place.pos[1], z], i === 1 ? 4.6 : undefined, i === 1 ? custom.face : undefined))
    : ([[6.5, 0.6], [1.1, 0.6], [1.1, 4.1], [6.5, 4.1]] as const)
        .map(([a, c], i) => point(beside(place, side * a, c), i === 1 ? 4.6 : undefined, i === 1 ? place.yaw - side * EAST : undefined));
  // When the stage opens they come towards each other across the courtyard.
  const walk = { role: 'kohen', action: 'patrol_torch', path, closed: true, speed: 0.75, phase: -4, source: 'avodah_guards' } as const;
  return [
    { ...walk, prop: shabbos ? 'none' : 'torch', seed },
    ...[1.05, 2.1].slice(0, followers).map((behind, i): LivingActorSpec => ({ ...walk, prop: 'none', behind, seed: seed + 1 + i })),
  ];
}

const around = (fire: Amos, angle: number, reach = 1.85): { position: [number, number, number]; yaw: number } => {
  const pos: Amos = [fire[0] + Math.sin(angle) * reach, fire[1], fire[2] + Math.cos(angle) * reach];
  return { position: metres(pos), yaw: towards(pos, fire) };
};

const CASTS: Readonly<Record<AmbientAvodahSlotId, (a: AvodahAnchors, shabbos: boolean, preDawn?: boolean) => LivingActorSpec[]>> = {
  // Tamid 1:3: shortly before dawn (03:45–04:29 Jerusalem time, or guided Tamid Stage 1), two groups of Kohanim inspect the Azarah
  // with handheld torches on weekdays (torchless on Shabbos), saying: "Shalom, hakol shalom".
  // During the main night (20:00–03:44 in Live Now), the Azarah remains tranquil under the 24 watch posts, perpetual Altar fire & Menorah.
  daily_night_watch: ({ watch, firePit, tent, era }, shabbos, preDawn = true) => [
    ...(preDawn ? [...inspection(watch, 1, tent ? 1 : 2, 2, shabbos, era), ...inspection(watch, -1, tent ? 1 : 2, 5, shabbos, era)] : []),
    // Only the tents have a fire here, and it burns in the camp outside the court. None burns on the pavement of the Azarah in any House. No source was found
    // for a Beis HaMoked in the Third House, so the model does not show one.
    ...(tent ? [0.9, 2.1, -1.4] : []).map((angle, i): LivingActorSpec => ({ role: 'kohen', action: 'warm_hands', ...around(firePit.pos, firePit.yaw + angle, firePit.reach), seed: 9 + i, detail: 0.02, source: 'avodah_guards' })),
  ],

  // Tamid 1:4: no man goes in with him, and he has no lamp. When his brothers see that he has come down they run, and go up with shovels and forks. Tamid 2:1.
  daily_terumas_hadeshen: (a) => {
    const { ashes, ramp, fire, laver, tent } = a;
    const { start: [x, y, z], end: [headX, , headZ], lane, east } = ramp;
    const topY = fire.stand[1];
    const heap = beside(ashes, -1.75, 0);
    const above = Math.max(fire.stand[2], headZ - 1.1);
    const aboveX = headX - 1.1;
    /** `stay`: seconds from when he comes down to the heap until he goes up again. */
    const his = (stay: number): LivingWaypoint[] => east
      ? [
          point(heap, stay, towards(heap, ashes.pos)),
          point([heap[0], y, -22.5]), point([x + 1.7, y, -22.5]), point([x + 1.7, y, z - lane]),
          ...slope(ramp, lane), point([aboveX, topY, z - lane]), point(fire.stand, 5.6, towards(fire.stand, fire.center)),
        ]
      : [
          point(heap, stay, towards(heap, ashes.pos)), ...(ashes.round ? [point([heap[0] + ashes.round, y, heap[2] + 3])] : []),
          point([heap[0] + ashes.round, y, z + 1.7]), point([x + lane, y, z + 1.7]),
          ...slope(ramp, lane), point([x + lane, topY, above]), point(fire.stand, 5.6, towards(fire.stand, fire.center)),
        ];
    const [pace, run] = [1.15, 1.3];
    const him = (stay: number): LivingActorSpec => ({ role: 'kohen', action: 'scoop_ashes', path: his(stay), speed: pace, ...ofTheAltar(a), seed: 1, source: 'avodah_mizbeach' });
    const washing = washers(laver.spouts, 12);
    // In the court of the tent the whole ramp is in view, and Aharon has no others with him than his sons.
    if (tent) return [him(6.4), ...washing];
    // Three go past the heap, up the ramp, and down by its opposite side. The first goes furthest along the fire, so that none has to pass another. Tamid 2:1-2.
    const [near, far] = [ashes.pos[0] + 2.7 + ashes.round * 0.9, ashes.pos[0] + 9 + ashes.round * 0.5];
    const { pos: middle, yaw } = fire.shovels;
    const focus: Amos = [middle[0] + 5 * Math.sin(yaw), topY, middle[2] + 5 * Math.cos(yaw)];
    const west: Amos = [middle[0] - 2.4, topY, middle[2] + 0.1];
    const places = [{ pos: west, yaw: towards(west, focus), prop: 'magrefah' }, { pos: middle, yaw, prop: 'magrefah' }, { pos: fire.stand, yaw: towards(fire.stand, fire.center), prop: 'tzinora' }] as const;
    const WORK = 7;
    /** From the place where he waits, beyond the heap, until he is down from the ramp again. Then the way back. */
    const round = (i: number): readonly [LivingWaypoint[], LivingWaypoint[]] => {
      if (east) {
        const waitX = ashes.pos[0] - 8 - 1.6 * i;
        const nearZ = -23.0;
        const farZ = -27.5;
        return [[
          point([waitX, y, nearZ - 2]), point([waitX, y, nearZ]), point([x + 1.6, y, nearZ]), point([x + 1.6, y, z - lane]), ...slope(ramp, lane), point([aboveX, topY, z - lane]),
          point(places[i]!.pos, WORK, places[i]!.yaw), point([aboveX, topY, z + lane]), ...slope(ramp, -lane).reverse(),
        ], [point([x + 1.6, y, z + lane]), point([x + 3.2, y, z + 1]), point([x + 3.2, y, farZ]), point([waitX, y, farZ])]];
      }
      const north = ashes.pos[2] - 12 - 1.6 * i;
      return [[
        point([near + 2, y, north]), point([near, y, north]), point([near, y, z + 1.6]), point([x + lane, y, z + 1.6]), ...slope(ramp, lane), point([x + lane, topY, above]),
        point(places[i]!.pos, WORK, places[i]!.yaw), point([x - lane, topY, above]), ...slope(ramp, -lane).reverse(),
      ], [point([x - lane, y, z + 1.6]), point([x - 1, y, z + 3.2]), point([far, y, z + 3.2]), point([far, y, north])]];
    };
    const seconds = (points: readonly LivingWaypoint[]): number =>
      points.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y, p.z - points[i - 1]!.z) / run : 0), 0);
    // They start while he pours out the ashes, one after another. He goes up again when the last of them is down.
    const leaves = (i: number): number => 4 + 2.6 * i;
    const stay = Math.max(...places.map((_, i) => leaves(i) + seconds(round(i)[0]) + WORK + 2));
    const { period } = new Round(his(stay), false, pace);
    const brothers = places.map(({ prop }, i): LivingActorSpec => {
      const [out, back] = round(i);
      const way = (wait: number): LivingWaypoint[] => [{ ...out[0]!, pause: wait }, ...out.slice(1), ...back];
      // Each waits for so long that all have one round.
      const wait = 1 + period - new Round(way(1), true, run).period;
      return { role: 'kohen', action: 'carry_ramp', prop, path: way(wait), closed: true, speed: run, phase: wait - leaves(i), seed: 17 + i, source: 'avodah_mizbeach' };
    });
    return [him(stay), ...washing, ...brothers];
  },

  // Tamid 1:4, 2:1-3: they wash their hands and feet, and bring up logs for the Ma'arachah.
  daily_maarachah_kiyor: (a) => [
    ...washers(a.laver.spouts, 3),
    { role: 'kohen', action: 'carry_ramp', path: [point(beside(a.laver.place, -7, 3.6), 3.2), point(beside(a.laver.place, -2.4, 2.7), 3.2)], speed: 0.8, seed: 7, source: 'avodah_mizbeach' },
    ...climbers(a, ['wood_log', 'wood_log', 'wood_log'], 14),
  ],

  daily_morning_tamid_slaughter: (a) => tamid(a, a.azarahNorth, 20, a.tamid.morning),

  // Tamid 3:9: the one who has the Teni and the one who has the Kuz go in, and bow when they leave.
  daily_menorah_dishun: (a) => inTheKodesh(a, a.menorah.way, ['kuz', 'teni'], 30, 'menorah'),

  // Yoma 2:1, 22a, 25a: they stand round, each puts out a finger, and the Memuneh counts. The Payis was in Lishkas HaGazis.
  // It is staged here in the open court beside it, so that the viewer sees the whole circle.
  daily_shema_ketores_payis: ({ payis }) => {
    const angles = [-2.35, -1.83, -1.31, -0.8, 0, 0.98, 1.42, 1.86, 2.33];
    const chosen = angles.indexOf(0);
    // He begins after the one who will be chosen, and ends with him.
    const turns = angles.map((_, i) => (chosen + 1 + i) % angles.length);
    const on = (i: number, reach: number): readonly [number, number] => [Math.sin(Math.PI - angles[i]!) * reach, Math.cos(Math.PI - angles[i]!) * reach];
    const facing = (i: number): number => payis.yaw - angles[i]!;
    const first: AvodahAnchor = { pos: beside(payis, ...on(turns[0]!, 3.15)), yaw: facing(turns[0]!) };
    // Where he lifts the Migba'as he stands close to the first one, on the side where no other man is next to him.
    const near = beside(first, (-0.4 * PAYIS_LIFT.near) / 0.4826 / AMAH, (0.27 * PAYIS_LIFT.near) / 0.4826 / AMAH);
    const path = [
      point(near, PAYIS_LIFT.stay, towards(near, first.pos)),
      ...turns.map((i) => point(beside(payis, ...on(i, 1.3)), i === chosen ? 3.4 : 1.1, facing(i) + Math.PI)),
    ];
    const round = new Round(path, true, 0.6);
    return [
      { role: 'kohen', action: 'lottery_count', path, closed: true, speed: 0.6, seed: 5, source: 'kohen_hedyot' },
      ...turns.map((i, k): LivingActorSpec => {
        const [a, c] = on(i, 3.15);
        return { role: 'kohen', action: 'lottery_count', ...standing(payis, a, c, -angles[i]!), period: round.period, phase: -round.arrival(k + 1), first: k === 0, chosen: i === chosen, seed: 40 + i, source: 'kohen_hedyot' };
      }),
    ];
  },

  // Tamid 5:4-6:3: those with the Kaf and the pan of coals go in and bow. Others bring the limbs, the flour and the wine up the ramp. Tamid 4:3.
  daily_morning_ketores_eivarim: (a) => {
    const up = climbers(a, a.tent ? ['limb', 'limb'] : ['limb', 'limb', 'mizrak'], 54);
    return [
      ...inTheKodesh(a, a.ketores.way, ['machtah', 'ketores_bowl'], 50, 'avodah_ketores'), ...up,
      ...(a.tent ? [] : [wineBearer(a, 57, new Round(up[0]!.path!, true, 0.85).period)]),
    ];
  },

  // Tamid 7:2-3: they bless the people from the steps. Then comes the wine, the trumpets, the cloth of the Segan and the cymbals.
  daily_birkas_kohanim_shir: ({ ulamSteps, signals, duchan, wine, tent }) => [
    ...ulamSteps.row.map((x, i): LivingActorSpec => ({ role: 'kohen', action: 'birchas_kohanim', ...standing(ulamSteps, x, 0), seed: 60 + i, source: 'avodah_birchas_kohanim' })),
    // Two Kohanim sound the silver trumpets in the court of the Kohanim, before they go to stand on both sides of Ben Arza. Bamidbar 10:8, Tamid 7:3.
    { role: 'kohen', action: 'blow_trumpet', ...standing(signals, -4.3, 1.1, 0.55), seed: 69, source: 'musical_instruments' },
    { role: 'kohen', action: 'blow_trumpet', ...standing(signals, -1.1, 0.5, 0.55), seed: 70, source: 'musical_instruments' },
    // Ben Arza is a Levi. He strikes the cymbals with those who sing on the Duchan, and does not come between the Ulam and the altar. Keilim 1:8-9, Shekalim 5:1.
    { role: 'levi', action: 'play_music', prop: 'cymbals', ...standing(duchan, 0, 0), seed: 68, source: 'musical_instruments' },
    // The wine is poured at the south-western corner of the altar, and the Segan waves the cloth beside it.
    { role: 'kohen', action: 'pour_libation', ...standing(wine, 0, -1.35), seed: 71, source: 'service_vessels_93' },
    { role: 'kohen', action: 'wave_tenufah', prop: 'sudar', ...standing(wine, 2.2, -1.5, -0.5), seed: 67, source: 'musical_instruments' },
    // Below the steps another has the Kuz in which wine is brought.
    { role: 'kohen', action: 'stand', prop: 'kuz', ...(tent ? standing(signals, 1.1, 1.97) : standing(signals, 2.6, 0.6, 0.3)), seed: 72, source: 'service_vessels_93' },
  ],

  // The offerings of the people: one Kohen tends the vessels at the table, and another brings the blood straight to the altar in his Mizrak; the bowls are not passed down a row, as they were only for the Korban Pesach. Pesachim 5:5-6, Rambam, Korban Pesach 1:13-14. A Yisrael enters Ezras Kohanim only for his Semichah, Shechitah and Tenufah, so the one who leans on his lamb is drawn with the set. Every other actor here is a Kohen: the Minchah is brought near, and the loaves of a Todah are held and waved, by Kohanim. Keilim 1:8, Menachos 5:5-6.
  daily_midday_korbanos: (anchors, shabbos) => {
    // Shabbos 132b / Beitzah 19a: no private Korban Yachid, Todah loaves, or Minchah on Shabbos or Yom Tov.
    if (shabbos) return [];
    const { midday, tent } = anchors;
    const metal = ofTheAltar(anchors);
    const walk = (points: readonly (readonly [number, number])[], pause: number): LivingWaypoint[] => points.map(([a, c], i) => point(beside(midday, a, c), i === 0 ? 3.5 : i === points.length - 1 ? pause : undefined));
    return [
      { role: 'kohen', action: 'stand', prop: 'mizrak', ...metal, ...standing(midday, 1.7, -3.3), seed: 80, source: 'beis_hamitbachayim' },
      { role: 'kohen', action: 'slaughter_dash', path: walk([[-2.6, -3.6], [-1.2, -8.6]], 5.6), speed: 0.85, ...metal, seed: 85, source: 'beis_hamitbachayim' },
      { role: 'kohen', action: 'offer_ketores', prop: 'mincha', path: walk([[1.5, 1.1], [2.4, 6.8]], 3), speed: 0.75, seed: 86, source: 'service_vessels_93' },
      { role: 'kohen', action: 'stand', prop: 'loaves', ...standing(midday, tent ? 5.6 : 3.4, tent ? 2.6 : 3.2, -2.2), seed: 87, source: 'beis_hamitbachayim' },
      { role: 'kohen', action: 'wave_tenufah', prop: 'loaves', ...standing(midday, 3.5, 0.6, -0.6), seed: 88, source: 'beis_hamitbachayim' },
    ];
  },

  // The lamb of the afternoon, with two logs that two Kohanim bring, one each, the Ketores and the lamps. Yoma 2:5, Shemos 30:8.
  daily_afternoon_tamid_menorah: (a) => [
    ...tamid(a, a.azarahNorthLate, 90, a.tamid.late),
    ...climbers(a, ['one_log', 'one_log'], 98),
    ...inTheKodesh(a, a.menorah.late, ['kuz'], 100, 'menorah'),
    ...(a.menorah.tended ? [] : [{ role: 'kohen', action: 'tend_menorah', position: metres(a.menorah.stand.pos), yaw: a.menorah.stand.yaw, table: (a.menorah.base[1] + MENORAH.height - a.menorah.stand.pos[1]) * AMAH, seed: 102, source: 'menorah' } as const]),
  ],

  // Bein HaArbayim Aharon lights the lamps (Shemos 30:8): one Kohen trims and lights the seven lamps, and in the Heichal
  // another brings the Kuz of oil. The limbs and fats of the day go up to the fire, which burns all night (Vayikra 6:2),
  // and those who serve wash first at the Kiyor (Shemos 30:19-20). In the narrow Kodesh of the tent only the one at the lamps goes in.
  // He takes the place of the Kohen of the model at the Menorah, see `ambientSupersededStations`.
  daily_evening_lamps: (a) => {
    const [inner, outer] = a.menorah.late;
    const men: LivingActorSpec[] = [
      { role: 'kohen', action: 'tend_menorah', position: metres(a.menorah.stand.pos), yaw: a.menorah.stand.yaw, table: (a.menorah.base[1] + MENORAH.height - a.menorah.stand.pos[1]) * AMAH, seed: 120, source: 'menorah' },
    ];
    if (!a.tent) men.push({ role: 'kohen', action: 'stand', prop: 'kuz', path: [point(inner, 5.2), point(outer, 2.4)], speed: 0.62, phase: 1.2, seed: 121, source: 'menorah' });
    return [...men, ...climbers(a, ['limb', 'limb'], 122), ...washers(a.laver.spouts, 125)];
  },

  // The gates are shut and the limbs of the day go up for the night. The Levi'im go round outside the Azarah, and the Kohanim of the
  // watch have their fire in Beis HaMoked. He stands in its northern half, which is not part of the Azarah. Tamid 1:1, Middos 1:1-2, 1:8-9, Berachos 1:1.
  daily_evening_neilah: (a, shabbos) => {
    const { gate, firePit, leviteWatch } = a;
    const shift = gate.leaves ? 1.1 : 0;
    const men: LivingActorSpec[] = [
      { role: 'kohen', action: 'patrol_torch', prop: 'keys', ...standing(gate, -0.4, shift), seed: 110, source: 'avodah_guards' },
      ...(gate.fire ? [{ role: 'kohen', action: 'warm_hands', ...around(firePit.pos, firePit.yaw + 2.1, firePit.reach), seed: 111, source: 'avodah_guards' } as const] : []),
      ...climbers(a, ['limb', 'limb'], 112),
    ];
    if (gate.leaves) {
      const { position, yaw } = standing(gate, 0, -3.5);
      for (const index of [0, 1]) men.push({ role: 'kohen', action: 'lock_gates', index, count: 2, gap: gate.leaves * AMAH, position, yaw, seed: 115 + index, source: 'avodah_guards' });
      men.push({ role: 'levi', action: 'patrol_torch', prop: shabbos ? 'none' : 'torch', ...standing(gate, -1.9, shift + 0.3, 0.4), seed: 118, source: 'avodah_guards' });
    } else men.push(...patrol(leviteWatch, 116, shabbos, a.tent));
    return men;
  },
};

/** They come to the spout, wash, and step back to make room. Shemos 30:19, Zevachim 19b. */
function washers(spouts: readonly AvodahAnchor[], seed: number): LivingActorSpec[] {
  return spouts.map((spout, i) => ({
    role: 'kohen', action: 'wash_hands', path: [point(beside(spout, 0, -3), 3.2), point(spout.pos, 8)], speed: 0.8, phase: 4 + i * 7, seed: seed + i, source: 'avodah_kiyor',
  }));
}

/** One after another they come in, bow, and go out again. In the tent there is room for one. */
function inTheKodesh({ tent }: AvodahAnchors, [inner, outer]: readonly [Amos, Amos], props: readonly LivingProp[], seed: number, source: string): LivingActorSpec[] {
  // The second one goes on a line of his own, north or east of the first, and stops a little behind him.
  const [dx, dz] = [outer[0] - inner[0], outer[2] - inner[2]];
  const side = (1.5 / Math.hypot(dx, dz)) * (dz + dx > 0 ? 1 : -1);
  return props.slice(0, tent ? 1 : undefined).map((prop, i) => {
    const at = (p: Amos, k: number): Amos => [lerp(p[0], outer[0], k) + dz * side * i, p[1], lerp(p[2], outer[2], k) - dx * side * i];
    return { role: 'kohen', action: 'offer_ketores', prop, path: [point(at(inner, i * 0.16), 5.2), point(at(outer, 0), 2.4)], speed: 0.62, phase: 1.2 + i * 7.5, seed: seed + i, source };
  });
}

/** One group of men, moved as one, with 1 shared instanced contact shadow layer. */
function gather(name: string, specs: readonly LivingActorSpec[], materials: MaterialLibrary): LivingCast {
  const group = new THREE.Group();
  group.name = name;
  const actors = specs.map((spec) => createLivingActor(spec, materials));
  for (const actor of actors) group.add(actor.group);
  let shadows: THREE.InstancedMesh | undefined;
  let shadowGeo: THREE.BufferGeometry | undefined;
  let shadowMat: THREE.MeshBasicMaterial | undefined;
  let shadowTex: THREE.Texture | undefined;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  if (actors.length > 0) {
    shadowGeo = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
    const sz = 48;
    const px = new Uint8Array(sz * sz * 4);
    for (let y = 0; y < sz; y++) {
      const ny = (y + 0.5) / sz * 2 - 1;
      for (let x = 0; x < sz; x++) {
        const nx = (x + 0.5) / sz * 2 - 1;
        const d = Math.min(1, Math.hypot(nx, ny));
        const f = 1 - d * d;
        const o = (y * sz + x) * 4;
        px[o] = 16; px[o + 1] = 12; px[o + 2] = 8;
        px[o + 3] = Math.round(Math.max(0, f * f) * 255);
      }
    }
    shadowTex = typeof document !== 'undefined'
      ? (() => {
        const c = document.createElement('canvas');
        c.width = c.height = sz;
        c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), sz, sz), 0, 0);
        return new THREE.CanvasTexture(c);
      })()
      : new THREE.DataTexture(px, sz, sz, THREE.RGBAFormat);
    shadowTex.wrapS = shadowTex.wrapT = THREE.ClampToEdgeWrapping;
    shadowTex.needsUpdate = true;
    shadowMat = new THREE.MeshBasicMaterial({
      name: 'living-contact-shadow',
      map: shadowTex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, actors.length);
    shadows.name = 'living-contact-shadows';
    shadows.castShadow = false;
    shadows.receiveShadow = false;
    shadows.frustumCulled = false;
    shadows.renderOrder = 1;
    group.add(shadows);
  }
  // The last placement written for each man: x, y, z, and 1 when he is shown. NaN makes the first write happen.
  const shadowSeen = new Float64Array(actors.length * 4).fill(NaN);
  const syncShadows = (): void => {
    if (!shadows) return;
    let moved = false;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]!;
      const o = i * 4;
      const shown = a.group.visible ? 1 : 0;
      if (shown) {
        a.group.updateMatrix();
        p.copy(a.mover.position).applyMatrix4(a.group.matrix);
        p.y += 0.008;
        if (shadowSeen[o + 3] === 1 && shadowSeen[o] === p.x && shadowSeen[o + 1] === p.y && shadowSeen[o + 2] === p.z) continue;
        shadowSeen[o] = p.x;
        shadowSeen[o + 1] = p.y;
        shadowSeen[o + 2] = p.z;
        sc.set(0.32, 1, 0.26);
        m.compose(p, q, sc);
      } else {
        if (shadowSeen[o + 3] === 0) continue;
        m.makeScale(0, 0, 0);
      }
      shadowSeen[o + 3] = shown;
      shadows.setMatrixAt(i, m);
      moved = true;
    }
    // A man who stands still, or one who is not posed in this frame, uploads nothing.
    if (moved) shadows.instanceMatrix.needsUpdate = true;
  };
  syncShadows();

  // With a view, a man is posed in every frame while a sphere around him, or the path of its shadow, touches the frustum.
  // The sphere has room for the way he can go before he is looked at again, and that is at most `REST` seconds later. So
  // he is posed for the same moment as before in every frame in which he, or his shadow, can be seen.
  /** A man out of sight is still posed this often, in seconds, so that the sphere around him stays true. */
  const REST = 0.25;
  /** Room in metres for the way that he goes in `REST` seconds. Nobody in the Mikdash goes 10 m in a second. */
  const ROOM = 2.5;
  /** A shadow can land this far below his feet, in metres: from the wall of Har HaBayis down to the valley. */
  const DROP = 60;
  const posedAt = new Float64Array(actors.length).fill(NaN);
  const feet = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const round = new THREE.Sphere();
  /** Whether the sphere, swept from `feet` to `tip`, can touch the frustum. It never says no when it does. */
  const sweepSeen = (frustum: THREE.Frustum, radius: number): boolean => {
    const { planes } = frustum;
    for (let k = 0; k < 6; k++) {
      const plane = planes[k]!;
      if (plane.distanceToPoint(feet) < -radius && plane.distanceToPoint(tip) < -radius) return false;
    }
    return true;
  };
  const seen = (i: number, elapsed: number, view: LivingView): boolean => {
    // Never posed, a jump in time, or his time to be looked at again.
    if (!(Math.abs(elapsed - posedAt[i]!) < REST)) return true;
    const a = actors[i]!;
    // Renewed here, because this can run before the first frame is drawn.
    a.group.updateWorldMatrix(true, false);
    const world = a.group.matrixWorld;
    const radius = ((a.reach ?? 4) + ROOM) * world.getMaxScaleOnAxis();
    feet.copy(a.mover.position).applyMatrix4(world);
    round.center.copy(feet);
    round.radius = radius;
    if (view.frustum.intersectsSphere(round)) return true;
    if (view.shadows === false) return false;
    const { sun } = view;
    // Without the direction of the light nobody can say where his shadow falls.
    if (!sun) return true;
    // Under a low sun the shadow is long. Below the horizon the light of the scene comes from elsewhere, so he is posed.
    if (!(sun.y > 0.02)) return true;
    tip.copy(feet).addScaledVector(sun, -(radius + DROP) / sun.y);
    return sweepSeen(view.frustum, radius);
  };
  return {
    group, actors,
    update(elapsed, view) {
      if (!view) {
        for (let i = 0; i < actors.length; i++) actors[i]!.update(elapsed);
      } else {
        for (let i = 0; i < actors.length; i++) {
          if (!seen(i, elapsed, view)) continue;
          actors[i]!.update(elapsed);
          posedAt[i] = elapsed;
        }
      }
      syncShadows();
    },
    dispose() {
      for (const actor of actors) actor.dispose();
      shadows?.dispose();
      shadowGeo?.dispose();
      shadowMat?.dispose();
      shadowTex?.dispose();
      group.removeFromParent();
    },
  };
}

/**
 * The people of one part of the day. The group stays at the origin of the world, in metres. Show it only at its own
 * stage, and call `update` with the running time.
 */
const HOLY_DAY_GUARDED_SLOTS = new Set<AmbientAvodahSlotId>(['daily_night_watch', 'daily_evening_neilah', 'daily_midday_korbanos']);

export function isPreDawnNow(now: Date = new Date(), timeZone: LiveTimeZone = 'Asia/Jerusalem'): boolean {
  const minuteOfDay = timeZone === 'local'
    ? now.getHours() * 60 + now.getMinutes()
    : jerusalemWallParts(now).minuteOfDay;
  return minuteOfDay >= 225 && minuteOfDay <= 269; // 03:45–04:29
}

export function buildDailyAvodahCast(
  stageId: AmbientAvodahSlotId,
  anchors: AvodahAnchors,
  materials: MaterialLibrary,
  shabbos = HOLY_DAY_GUARDED_SLOTS.has(stageId) && isHolyDayNow(),
  preDawn = stageId === 'daily_night_watch' ? isPreDawnNow(new Date(), 'local') : true,
): LivingCast {
  const cast = gather(`living: ${stageId}`, CASTS[stageId](anchors, shabbos, preDawn), materials);
  const fx = dailyEffect(stageId, anchors);
  if (!fx) return cast;
  cast.group.add(fx.mesh);
  return {
    group: cast.group, actors: cast.actors,
    update(elapsed, view) { cast.update(elapsed, view); fx.update(elapsed); },
    dispose() { fx.dispose(); cast.dispose(); },
  };
}

function dailyEffect(stage: AmbientAvodahSlotId, a: AvodahAnchors) {
  switch (stage) {
    case 'daily_morning_ketores_eivarim':
    case 'daily_afternoon_tamid_menorah':
      return createKetoresPlume(a.ketores.smoke, a.ketores.rise);
    case 'daily_evening_lamps':
      return createLampGlows(a.menorah.base);
    case 'daily_night_watch': {
      // The embers glow where there is a hearth, and never on the open pavement of the Azarah.
      if (!a.gate.fire) return null;
      const fires = a.tent ? [a.gate.fire, a.firePit.pos] : [a.gate.fire];
      // In the camp both are one fire.
      return createHearthGlow(fires.filter((fire, i) => fires.indexOf(fire) === i));
    }
    default:
      return null;
  }
}

/** People for a scene of a festival. Their places are in the space of the group, in metres, so the whole group can be put anywhere. */
export function buildFestivalActors(specs: readonly LivingActorSpec[], materials: MaterialLibrary): LivingCast {
  return gather('living: festival', specs, materials);
}

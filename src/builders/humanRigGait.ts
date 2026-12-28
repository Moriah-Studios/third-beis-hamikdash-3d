/**
 * Procedural movement of the rigged people (`hero_*_sculpt`, authored in `scripts/baku/author-hero-humans.mjs`).
 *
 * - `idle`: slow breath, the weight goes from one leg to the other, a calm look around.
 * - `walk`: arms and legs in turn, with a bent knee and a foot that rolls from the heel to the toes. The legs are solved from the ground up:
 *   the foot that carries the weight stays on the ground and does not slide, also on a slope (`ground`).
 * - `semichah`: both arms forward, the palms rest on the head of the animal (Vayikra 1:4; both hands, Menachos 93a).
 * - `avodah_hold`: both hands raised before the chest, as one holds a vessel of the service.
 * - `prayer_bow`: a small bow from the hips, the arms hang down.
 * - `blessing`: Birchas Kohanim in the Mikdash. The hands are lifted above the head, those of the Kohen Gadol to his shoulders and not above the
 *   Tzitz (`belowTzitz`). Tamid 7:2, Sotah 38a. The palms look at the people, and the elbows are bent before the shoulders.
 *
 * `reach` puts a palm at a place that the scene knows, such as the grip of a knife, whatever the mode. Every mode passes into the next one.
 *
 * Works in the metres of the sculpt, which looks to +Z with its feet on y = 0 and its left hand toward +X. `update` allocates nothing, and
 * nothing here has to be freed: the skeletons belong to whoever made the clone.
 */
import * as THREE from 'three';

/** `auto` walks or stands by the speed. */
export type HumanGaitMode = 'auto' | 'idle' | 'walk' | 'semichah' | 'avodah_hold' | 'prayer_bow' | 'blessing';
export type HumanSide = 'left' | 'right';
/**
 * How the palm turns at the place that it reaches: on top of it, beneath it as one bears a tray, at its side as one holds a handle, or both
 * at its side and beneath it as one holds a bowl. With `wrist` the wrist itself goes there, for a hand that the scene draws.
 */
export type HumanPalm = 'down' | 'up' | 'in' | 'cup' | 'wrist';
/** Height of the ground at a place, all in the frame of the sculpt. */
export type HumanGround = (x: number, z: number) => number;

/** How the two soles roll over their toes and their heels. */
export interface HumanSoles { readonly left: SoleRoll; readonly right: SoleRoll }
/**
 * For each pitch of the foot, from `PITCH_FROM` to `PITCH_TO`: how far the ankle moves so that the sole stays on the ground and does not slide.
 * `touch`: the points of the sole that can touch the ground, three numbers each, from the ankle.
 */
interface SoleRoll { readonly up: Float64Array; readonly forward: Float64Array; readonly touch: Float64Array }

export interface HumanGaitOptions {
  /** Shifts all cycles. Any number: give each person their own. */
  readonly phase?: number;
  /** From 0 (free) to 1: how still the head stays. */
  readonly calm?: number;
  /** The whole body leans forward from the ankles, in radians, as one does who puts his weight on his hands. The soles stay flat. */
  readonly lean?: number;
  /** A bow from the hips, in radians, for work that lies low. */
  readonly bend?: number;
  /** From 0 to 1: how far the foot rolls. A gown that touches the ground hides it, and its hem must stay level. */
  readonly roll?: number;
  /** The Kohen Gadol does not lift his hands above the Tzitz when he blesses the people (Tamid 7:2). */
  readonly belowTzitz?: boolean;
  readonly ground?: HumanGround;
  /** From `measureSoles`, when many clones share one model. */
  readonly soles?: HumanSoles;
  /** From `measureHang`, when many clones share one model. */
  readonly hang?: number;
}

export interface HumanGait {
  /** Share of the walking pose at this moment, from 0 to 1. */
  readonly stride: number;
  update(elapsed: number, dt: number, speedMps: number, mode?: HumanGaitMode): void;
  /** From now on this palm is at `place`, in the frame of the sculpt, as far as the arm goes. Null gives the arm back to the mode. The numbers are copied. */
  reach(side: HumanSide, place: THREE.Vector3 | null, palm?: HumanPalm): void;
  /** The eyes follow this place in the frame of the sculpt, as far as the neck turns. Null looks around freely. */
  look(place: THREE.Vector3 | null): void;
  /** Changes how far the body leans and bows (`HumanGaitOptions`). */
  posture(lean: number, bend: number): void;
  /** Back to the sculpted pose. */
  reset(): void;
}

const TAU = Math.PI * 2;
const WALK_FROM_MPS = 0.05;
/** Nobody hurries in the Azarah: a faster figure slides a little rather than run. */
/** The longest part of a second in which a foot moves at once. */
const LONGEST_STEP = 0.034;
const MAX_STRIDES_PER_SECOND = 1.7;
/** The longest way that the body goes on over one foot, in metres. */
const MAX_SWEEP = 0.62;
/** Share of a stride during which a foot carries weight. */
const DUTY = 0.64;
/** Metres by which a foot clears the ground, and seconds for the step that sets it beside the other one. */
const LIFT = 0.035;
const NARROW = 0.78;
const CLOSING_STEP = 0.42;
/** The pitch of a foot, in radians. Positive lifts the heel. */
const PITCH_FROM = -0.36;
const PITCH_TO = 0.6;
const PITCH_STEPS = 96;
/** From the wrist to the middle of the palm: along the fingers, and out of the palm. Metres of a man of 1.75 m. */
const PALM_ALONG = 0.078;
const PALM_OUT = 0.017;
/** How far a hanging arm leans out from the shoulder at the least, in radians, and how much farther out than the wrist the garment beside it may go, in metres: the hand lies that far out. */
const HANG = 0.05;
const BESIDE_HAND = 0.016;
/** An arm never locks, and a knee never locks. */
const STRETCH = 0.9985;
/** How far a knee and an elbow bend at the most, in radians. They bend one way only. */
const MOST_BENT = 2.45;
/** How far a wrist bends, how far the head turns and nods from the chest, and how far behind the shoulder an elbow goes, in radians. */
const MOST_WRIST = 1.15;
const MOST_TURN = 0.95;
const MOST_BEHIND = 0.7;
/** An arm swings from the shoulder. The forearm and then the hand follow it, each later by this share of a stride. */
const ELBOW_LATE = 0.055;
const WRIST_LATE = 0.12;
/** Metres by which the hips sink while a leg takes the weight, which bends its knee, and the seconds in a stride at which that is over. */
const LOADING = 0.008;
const LOADED = 0.5;
/** How early the hips begin to come down for the leg that needs it, in metres. In a walk down a slope they would drop without it. */
const WALKING_ROUND = 0.032;
/** Forward lean of the trunk at rest pace and for each metre per second, in radians. */
const LEAN = 0.012;
const LEAN_PER_MPS = 0.028;
/** How quickly a late step catches up, in shares per second. */
const CATCH_UP = 7;
/** The first step begins a little earlier in the stride, so that the foot has the time to come forward. */
const FIRST_STEP = 0.04;
/** Half of the distance over which a foot measures the slope across it, and how far its heel and its ball are from the ankle. */
const FOOT_HALF = 0.04;
const HEEL = -0.05;
const BALL = 0.15;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// Scratch objects. One person is posed at a time.
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();
const m0 = new THREE.Matrix4();
const direction = new THREE.Vector3();
const middle = new THREE.Vector3();
const normal = new THREE.Vector3();
const pole = new THREE.Vector3();
const wrist = new THREE.Vector3();
const place = new THREE.Vector3();
const palmWay = new THREE.Vector3();
const fingers = new THREE.Vector3();
const thumbs = new THREE.Vector3();
const upperTurn = new THREE.Quaternion();
const lowerTurn = new THREE.Quaternion();
const endTurn = new THREE.Quaternion();
const hang = new THREE.Quaternion();

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const wave = (cycles: number): number => Math.sin(cycles * TAU);
/** A number from 0 to 1 that depends on `n` and the seed only. */
const chance = (n: number, seed: number): number => {
  const h = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** A value that rests for a while and then moves slowly to the next one. From -1 to 1. */
const glance = (t: number, every: number, move: number, seed: number): number => {
  const n = Math.floor(t / every);
  return lerp(chance(n - 1, seed), chance(n, seed), smoothstep(t - n * every, 0, move)) * 2 - 1;
};
/** The smaller of the two, rounded where they meet, and never above either of them. */
const softMin = (a: number, b: number, round: number): number => {
  const h = Math.max(0, round - Math.abs(a - b)) / round;
  return Math.min(a, b) - h * h * round * 0.25;
};

/** A bone with what is needed to turn it about the axes of the sculpt, whatever way the bone itself points. */
interface Joint {
  readonly bone: THREE.Bone;
  /** Where the joint is at rest, in the sculpt. */
  readonly at: THREE.Vector3;
  readonly position: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  readonly before: THREE.Quaternion;
  readonly after: THREE.Quaternion;
  /** Where the joint is now, and how it is turned from its rest, both in the sculpt. */
  readonly now: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}

/** Two bones and the hand or the foot at their end. */
interface Limb {
  readonly side: 1 | -1;
  readonly upper: Joint;
  readonly lower: Joint;
  readonly end: Joint;
  readonly a: number;
  readonly b: number;
  /** Bring a line down the bone, with the plane in which the limb bends, back to the axes. */
  readonly upperRest: THREE.Quaternion;
  readonly lowerRest: THREE.Quaternion;
  /** The way of the lower bone at rest. */
  readonly along: THREE.Vector3;
  /** From the first joint to the last one when the limb is bent as far as it goes. */
  readonly near: number;
}

interface Arm extends Limb {
  readonly clavicle: Joint;
  /** Brings the hand at rest back to the axes: the fingers along Y, the back of the hand along Z. */
  readonly handRest: THREE.Quaternion;
  readonly grip: THREE.Vector3;
  /** Set by `reach`. */
  readonly asked: THREE.Vector3;
  isAsked: boolean;
  askedPalm: HumanPalm;
  /** How much the hand is where a mode or the scene wants it, instead of hanging. */
  hold: number;
  /** The place of the palm and the way it looks, which pass slowly from one mode to the next. */
  readonly palmAt: THREE.Vector3;
  readonly palmTo: THREE.Vector3;
}

interface Leg extends Limb {
  readonly sole: SoleRoll;
  /** Where the ankle has to be, and how the foot is pitched there. */
  readonly ankle: THREE.Vector3;
  readonly foot: THREE.Quaternion;
  /** How far the foot is in front of its place at rest. While it stands, only the way of the body changes this, so it cannot slide. */
  ahead: number;
  /** Its distance from the middle, as a share of that at rest. People who walk set their feet nearer to the middle. */
  aside: number;
  pitch: number;
  /** Part of the step, from 0 (it leaves the ground) to 1 (it comes down). Less than 0 while the foot stands. */
  step: number;
  /** Where the step began, and at which part of the stride. */
  from: number;
  fromAside: number;
  since: number;
}

/** Turns the axes so that Y runs along `d`, and X along what is left of `side` beside it. */
const frameAlong = (out: THREE.Quaternion, d: THREE.Vector3, side: THREE.Vector3): THREE.Quaternion => {
  normal.copy(side).addScaledVector(d, -side.dot(d)).normalize();
  v0.crossVectors(normal, d);
  return out.setFromRotationMatrix(m0.makeBasis(normal, d, v0));
};

const SOLE_MESH = /skin|stocking/i;
const ANKLE_HEIGHT = 0.1;

/**
 * Rolls both soles over the ground and writes down where the ankle goes. The points of the soles are the vertices of the skin or the stockings
 * that hang on the bones of the feet alone. Call it on a model at rest.
 */
export function measureSoles(root: THREE.Object3D): HumanSoles | null {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const points: Record<HumanSide, [y: number, z: number, x: number][]> = { left: [], right: [] };
  const ankles: Partial<Record<HumanSide, THREE.Vector3>> = {};
  const toSculpt = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  root.traverse((mesh) => {
    if (mesh instanceof THREE.Bone && (mesh.name === 'footL' || mesh.name === 'footR')) {
      ankles[mesh.name === 'footL' ? 'left' : 'right'] = vertex.clone().setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(toRoot);
    }
    if (!(mesh instanceof THREE.SkinnedMesh) || !SOLE_MESH.test(mesh.name)) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    toSculpt.multiplyMatrices(toRoot, mesh.matrixWorld);
    for (let i = 0; i < position!.count; i++) {
      let [left, right] = [0, 0];
      for (let k = 0; k < 4; k++) {
        const name = mesh.skeleton.bones[skinIndex!.getComponent(i, k)]?.name;
        if (name === 'footL') left += skinWeight!.getComponent(i, k);
        else if (name === 'footR') right += skinWeight!.getComponent(i, k);
      }
      if (Math.max(left, right) < 0.9) continue;
      mesh.getVertexPosition(i, vertex).applyMatrix4(toSculpt);
      if (vertex.y < ANKLE_HEIGHT) points[left > right ? 'left' : 'right'].push([vertex.y, vertex.z, vertex.x]);
    }
  });
  /** The points of a sole that lie lowest, in each part of it and at each turn of the foot. */
  const touchOf = (sole: readonly [y: number, z: number, x: number][], ankle: THREE.Vector3): Float64Array => {
    const kept = new Set<readonly [number, number, number]>();
    const lowest = (of: typeof sole, height: (p: readonly [number, number, number]) => number): void => {
      if (of.length) kept.add(of.reduce((best, p) => (height(p) < height(best) ? p : best)));
    };
    for (const pitch of [-0.36, -0.18, 0, 0.15, 0.3, 0.45, 0.6]) for (const tilt of [-0.3, 0, 0.3]) lowest(sole, ([y, z, x]) => y - z * Math.tan(pitch) + x * Math.tan(tilt));
    const [back, front, near, far] = [1, 1, 2, 2].map((k, i) => (i % 2 ? Math.max : Math.min)(...sole.map((p) => p[k]!))) as [number, number, number, number];
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 3; j++) {
        lowest(sole.filter(([, z, x]) => Math.min(8, Math.floor(((z - back) / (front - back)) * 9)) === i && Math.min(2, Math.floor(((x - near) / (far - near)) * 3)) === j), ([y]) => y);
      }
    }
    return Float64Array.from([...kept].flatMap(([y, z, x]) => [x - ankle.x, y - ankle.y, z - ankle.z]));
  };
  const rollOf = (side: HumanSide): SoleRoll | null => {
    const ankle = ankles[side];
    const sole = points[side];
    if (!ankle || sole.length < 8) return null;
    const up = new Float64Array(PITCH_STEPS + 1);
    const forward = new Float64Array(PITCH_STEPS + 1);
    const pitchAt = (n: number): number => PITCH_FROM + ((PITCH_TO - PITCH_FROM) * n) / PITCH_STEPS;
    /** The point that is lowest at this pitch, measured from the ankle. */
    const touching = (pitch: number): { y: number; z: number; of: readonly number[] } => {
      const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
      let best: { y: number; z: number; of: readonly number[] } = { y: Infinity, z: 0, of: sole[0]! };
      for (const of of sole) {
        const [py, pz] = [of[0] - ankle.y, of[1] - ankle.z];
        const y = py * c - pz * s;
        if (y < best.y) best = { y, z: py * s + pz * c, of };
      }
      return best;
    };
    const flat = Math.round((-PITCH_FROM / (PITCH_TO - PITCH_FROM)) * PITCH_STEPS);
    for (const way of [1, -1]) {
      let z = 0;
      for (let n = flat; n >= 0 && n <= PITCH_STEPS; n += way) {
        const here = touching(pitchAt(n));
        up[n] = -here.y - ankle.y;
        forward[n] = z;
        // The point that touches now stays where it is while the foot turns on.
        const next = pitchAt(n + way);
        const [py, pz] = [here.of[0]! - ankle.y, here.of[1]! - ankle.z];
        z += here.z - (py * Math.sin(next) + pz * Math.cos(next));
      }
    }
    // At rest the sculpt stands as it is.
    const stand = up[flat]!;
    for (let n = 0; n <= PITCH_STEPS; n++) up[n]! -= Math.abs(stand) < 0.002 ? 0 : stand;
    return { up, forward, touch: touchOf(sole, ankle) };
  };
  const [left, right] = [rollOf('left'), rollOf('right')];
  return left && right ? { left, right } : null;
}

const ARM_BONE = /^(?:shoulder|upperArm|forearm|hand)L/;
/** How far the arms lean out from the shoulders, in radians, so that the hands hang beside the garment and not in it. Call it on a model at rest. */
export function measureHang(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const placeOf = (name: string): THREE.Vector3 | null => {
    const bone = root.getObjectByName(name);
    return bone ? new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toRoot) : null;
  };
  const [shoulder, hand] = [placeOf('upperArmL'), placeOf('handL')];
  let most = HANG;
  if (!shoulder || !hand) return most;
  const toSculpt = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !/cloth|meil|trim/i.test(mesh.name)) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    toSculpt.multiplyMatrices(toRoot, mesh.matrixWorld);
    for (let i = 0; i < position!.count; i++) {
      mesh.getVertexPosition(i, vertex).applyMatrix4(toSculpt);
      // Beside the hand, from the wrist to a hand's breadth below the fingers.
      if (vertex.x < 0 || vertex.y > hand.y || vertex.y < hand.y - 0.28 || Math.abs(vertex.z - shoulder.z - 0.05) > 0.12) continue;
      let ofArm = false;
      for (let k = 0; k < 4; k++) if (skinWeight!.getComponent(i, k) > 0 && ARM_BONE.test(mesh.skeleton.bones[skinIndex!.getComponent(i, k)]?.name ?? '')) ofArm = true;
      if (!ofArm) most = Math.max(most, Math.atan2(vertex.x - BESIDE_HAND - shoulder.x, shoulder.y - vertex.y));
    }
  });
  return Math.min(most, 0.2);
}

const NO_ROLL: SoleRoll = { up: new Float64Array(PITCH_STEPS + 1), forward: new Float64Array(PITCH_STEPS + 1), touch: new Float64Array(0) };
const rolled = (table: Float64Array, pitch: number): number => {
  const n = clamp((pitch - PITCH_FROM) / (PITCH_TO - PITCH_FROM), 0, 1) * PITCH_STEPS;
  const low = Math.min(PITCH_STEPS - 1, Math.floor(n));
  return lerp(table[low]!, table[low + 1]!, n - low);
};

/**
 * Finds the rig below `root` and drives it. Returns null for a model without these bones, which then simply stands.
 * Call it on a fresh clone, while its bones are at rest.
 */
export function createHumanGait(root: THREE.Object3D, options: HumanGaitOptions = {}): HumanGait | null {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const joints: Joint[] = [];
  const byName = new Map<string, Joint>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Bone) || byName.has(node.name)) return;
    const local = toRoot.clone().multiply(node.matrixWorld);
    const rest = new THREE.Quaternion();
    const at = new THREE.Vector3();
    local.decompose(at, rest, new THREE.Vector3());
    const joint: Joint = {
      bone: node, at,
      position: node.position.clone(), quaternion: node.quaternion.clone(),
      before: node.quaternion.clone().multiply(rest.clone().invert()), after: rest,
      now: at.clone(), turn: new THREE.Quaternion(),
    };
    joints.push(joint);
    byName.set(node.name, joint);
  });
  const [pelvis, spine, chest, neck, head] = ['pelvis', 'spine', 'chest', 'neck', 'head'].map((n) => byName.get(n));
  if (!pelvis || !spine || !chest || !neck || !head) return null;

  const limb = (names: readonly [string, string, string], side: 1 | -1, bendsTo: THREE.Vector3): Limb | null => {
    const [upper, lower, end] = names.map((n) => byName.get(n));
    if (!upper || !lower || !end) return null;
    const first = lower.at.clone().sub(upper.at);
    const second = end.at.clone().sub(lower.at);
    const [a, b] = [first.length(), second.length()];
    first.divideScalar(a);
    second.divideScalar(b);
    const hinge = new THREE.Vector3().crossVectors(new THREE.Vector3(0, -1, 0), bendsTo);
    return {
      side, upper, lower, end, a, b, near: Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(MOST_BENT)),
      upperRest: frameAlong(new THREE.Quaternion(), first, hinge).invert(), lowerRest: frameAlong(new THREE.Quaternion(), second, hinge).invert(), along: second,
    };
  };
  const soles = options.soles ?? measureSoles(root);
  const hangsOut = options.hang ?? measureHang(root);
  const tall = head.at.y / 1.552;
  const arms: Arm[] = [];
  const legs: Leg[] = [];
  for (const [name, side] of [['L', 1], ['R', -1]] as const) {
    const arm = limb([`upperArm${name}`, `forearm${name}`, `hand${name}`], side, new THREE.Vector3(0, 0, -1));
    const leg = limb([`thigh${name}`, `shin${name}`, `foot${name}`], side, Z);
    const clavicle = byName.get(`shoulder${name}`);
    if (!arm || !leg || !clavicle) return null;
    // At rest the fingers point down and a little forward, and the palm looks at the thigh.
    const down = new THREE.Vector3(side * 0.03, -0.965, 0.2).normalize();
    const back = new THREE.Vector3(side, 0, 0).addScaledVector(down, -side * down.x).normalize();
    const across = new THREE.Vector3().crossVectors(down, back);
    arms.push({
      ...arm, clavicle,
      handRest: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, down, back)).invert(),
      grip: down.clone().multiplyScalar(PALM_ALONG * tall).addScaledVector(back, -PALM_OUT * tall),
      asked: new THREE.Vector3(), isAsked: false, askedPalm: 'in', hold: 0, palmAt: new THREE.Vector3(), palmTo: new THREE.Vector3(0, -1, 0),
    });
    legs.push({ ...leg, sole: soles?.[side > 0 ? 'left' : 'right'] ?? NO_ROLL, ankle: new THREE.Vector3(), foot: new THREE.Quaternion(), ahead: 0, aside: 1, pitch: 0, step: -1, from: 0, fromAside: 1, since: 0 });
  }

  const phase = options.phase ?? 0;
  const seed = 1 + Math.abs(phase * 7.31) % 97;
  const free = 1 - clamp(options.calm ?? 0, 0, 1);
  const roll = options.roll ?? 1;
  const { ground } = options;
  const legLength = legs[0]!.a + legs[0]!.b;
  const looksAt = new THREE.Vector3();
  let isLooking = false;
  let lean = options.lean ?? 0;
  let bend = options.bend ?? 0;
  let cycle = chance(1, seed);
  /** A walk that begins again before the last one has died away takes up another moment of the stride. The arms and the trunk come over to it from this far. */
  let drift = 0;
  let lastSpeed = 0;
  /** Share of each pose at this moment. */
  let walk = 0;
  let press = 0;
  let raise = 0;
  let bow = 0;
  let bless = 0;
  /** How fast each of the last four changes now. */
  const pulls = [0, 0, 0, 0];
  /** The pace that the trunk and the arms know of. */
  let brisk = 0;
  let wasWalking = false;
  /** The first pose after a rest is taken at once. */
  let fresh = true;

  /** The pelvis hangs on nodes that do not move, so its place in their frame is fixed by the rest. */
  const holder = pelvis.bone.parent ? toRoot.clone().multiply(pelvis.bone.parent.matrixWorld).invert() : new THREE.Matrix4();

  /** Seats a joint whose turn is known, and says where it is. `of` is the joint that carries it. */
  const seat = (joint: Joint, of: Joint, turn: THREE.Quaternion): void => {
    joint.turn.copy(turn);
    joint.now.copy(joint.at).sub(of.at).applyQuaternion(of.turn).add(of.now);
    joint.bone.quaternion.copy(joint.before).multiply(q0.copy(of.turn).invert().multiply(turn)).multiply(joint.after);
  };

  /**
   * Finds the turns of the two bones between `from` and `to`, bent toward `pole`, and leaves them in `upperTurn` and `lowerTurn`. When `to`
   * is too far, the limb stretches toward it.
   */
  const solve = (part: Limb, from: THREE.Vector3, to: THREE.Vector3): void => {
    direction.copy(to).sub(from);
    const far = Math.max(direction.length(), 1e-5);
    direction.divideScalar(far);
    const { a, b } = part;
    const d = clamp(far, part.near, (a + b) * STRETCH);
    pole.addScaledVector(direction, -pole.dot(direction)).normalize();
    const along = (d * d + a * a - b * b) / (2 * d);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    // The axis of the hinge: square to the plane in which the limb bends.
    thumbs.crossVectors(direction, pole);
    middle.copy(direction).multiplyScalar(along).addScaledVector(pole, out);
    v1.copy(direction).multiplyScalar(d).sub(middle).divideScalar(b);
    middle.divideScalar(a);
    frameAlong(upperTurn, middle, thumbs).multiply(part.upperRest);
    frameAlong(lowerTurn, v1, thumbs).multiply(part.lowerRest);
  };

  // ---- Legs -------------------------------------------------------------------
  const isAway = (leg: Leg): boolean => Math.abs(leg.ahead) > 0.006 || leg.aside < 0.97;
  /**
   * How much of a stride a standing foot is behind its time. In an even walk that is nothing. Who goes off quickly out of a slow step has
   * his foot too far behind him, and makes the next steps sooner.
   */
  const lateBy = (leg: Leg, sweep: number): number => {
    const part = (cycle + (leg.side > 0 ? 0 : 0.5)) % 1;
    return leg.step >= 0 || part >= DUTY ? 0 : Math.max(0, DUTY * (0.5 - leg.ahead / sweep) - part);
  };
  /**
   * Moves one foot on by `dt`. A foot that stands stays where it is in the world: the body goes on by `way`, and the foot falls behind by as
   * much. It leaves the ground when its part of the stride has come, or, when the person has stopped, to stand beside the other one.
   */
  const moveFoot = (leg: Leg, other: Leg, way: number, dt: number, walking: boolean, sweep: number): void => {
    const p = cycle + (leg.side > 0 ? 0 : 0.5);
    const part = p - Math.floor(p);
    const interrupted = walking && leg.step >= 0 && part >= 0.08 && part < DUTY;
    if (leg.step < 0) {
      leg.ahead -= way;
      // In the walk the time decides, and at rest the foot that is farther from its place goes first.
      const leaves = walking ? part >= DUTY : dt > 0 && other.step < 0 && isAway(leg) && (Math.abs(leg.ahead) >= Math.abs(other.ahead) || !isAway(other));
      if (leaves) { leg.step = 0; leg.from = leg.ahead; leg.fromAside = leg.aside; leg.since = Math.max(part, DUTY); }
    } else if (walking) {
      // The way of the body does not carry a foot that is in the air. It goes to where the next step begins.
      const to = interrupted ? leg.step + dt / CLOSING_STEP : part >= DUTY ? (part - leg.since) / (1 - leg.since) : 1;
      leg.step = Math.min(1, Math.max(leg.step, to));
    } else leg.step += dt / CLOSING_STEP;
    let pitch = 0;
    if (leg.step >= 1) { leg.step = -1; leg.ahead = walking ? sweep * 0.5 - (!interrupted && part < DUTY ? (part / DUTY) * sweep : 0) : 0; leg.aside = walking ? NARROW : 1; }
    if (leg.step >= 0) {
      leg.ahead = lerp(leg.from, walking ? sweep * 0.5 : 0, smoothstep(leg.step, 0, 1));
      leg.aside = lerp(leg.fromAside, walking ? NARROW : 1, smoothstep(leg.step, 0, 1));
      pitch = walking ? lerp(0.42, -0.2, smoothstep(leg.step, 0.05, 0.9)) : 0;
    } else if (walking) {
      // The heel comes down first, and leaves first.
      const s = part / DUTY;
      pitch = -0.2 * (1 - smoothstep(s, 0, 0.16)) + 0.42 * smoothstep(s, 0.68, 1);
    }
    leg.pitch += (pitch * roll * walk - leg.pitch) * (fresh ? 1 : 1 - Math.exp(-dt * 20));
  };
  /** A walk begins or ends while the foot is in the air: it goes to its new goal from where it is. Late in its step it takes the rest of it more slowly, from the same height. */
  const turnFoot = (leg: Leg, walking: boolean, sweep: number): void => {
    if (leg.step < 0) return;
    leg.step = Math.min(leg.step, 1 - leg.step);
    const part = (cycle + (leg.side > 0 ? 0 : 0.5)) % 1, done = smoothstep(leg.step, 0, 1);
    const start = (now: number, to: number): number => (now - to * done) / (1 - done);
    leg.from = start(leg.ahead, walking ? sweep * 0.5 : 0);
    leg.fromAside = start(leg.aside, walking ? NARROW : 1);
    leg.since = (part - leg.step) / (1 - leg.step);
  };
  /** Where the ankle is above a foot that stands, or is in its step, `ahead` of its place, on ground that may rise. */
  const placeFoot = (leg: Leg): void => {
    const { at } = leg.end;
    const x = at.x * leg.aside;
    const forward = at.z + leg.ahead;
    const lift = leg.step > 0 ? LIFT * Math.sin(leg.step * Math.PI) ** 1.3 * (0.35 + 0.65 * walk) : 0;
    const up = at.y + rolled(leg.sole.up, leg.pitch) + lift;
    const on = rolled(leg.sole.forward, leg.pitch);
    leg.foot.setFromAxisAngle(X, leg.pitch);
    if (!ground) { leg.ankle.set(x, up, forward + on); return; }
    // The foot lies along the line from its heel to its ball, and across, and so it goes round a bend of the ground.
    v0.set(ground(x - FOOT_HALF, forward) - ground(x + FOOT_HALF, forward), 0, (ground(x, forward + HEEL) - ground(x, forward + BALL)) * ((2 * FOOT_HALF) / (BALL - HEEL)));
    v0.y = 2 * FOOT_HALF;
    q1.setFromUnitVectors(Y, v0.normalize());
    leg.foot.premultiply(q1);
    leg.ankle.set(0, up, on).applyQuaternion(q1);
    leg.ankle.x += x;
    leg.ankle.y += ground(x, forward);
    leg.ankle.z += forward;
    // Then the lowest point of the sole comes to lie exactly on the ground, or as high above it as the step lifts it.
    const { touch } = leg.sole;
    let gap = Infinity;
    for (let i = 0; i < touch.length; i += 3) {
      v0.set(touch[i]!, touch[i + 1]!, touch[i + 2]!).applyQuaternion(leg.foot).add(leg.ankle);
      gap = Math.min(gap, v0.y - ground(v0.x, v0.z));
    }
    if (gap < Infinity) leg.ankle.y += lift - gap;
  };

  // ---- Arms -------------------------------------------------------------------
  /** Where a mode wants the palm, in the frame of the chest at rest, and which way it looks. */
  const modePalm = (arm: Arm, t: number, seen: THREE.Vector3, looks: THREE.Vector3): void => {
    const { side } = arm;
    const breath = 0.0035 * wave(t * 0.24);
    seen.set(0, 0, 0);
    looks.set(0, 0, 0);
    // From one task to the next the hands go straight over, with no moment at which the one goal takes the place of the other. With no task
    // left it is that of the hands that press.
    const share = (of: number, x: number, y: number, z: number, lookX: number, lookY: number, lookZ: number): void => {
      seen.addScaledVector(v0.set(side * x, y, z), of * tall);
      looks.addScaledVector(v0.set(side * lookX, lookY, lookZ).normalize(), of);
    };
    const [onHead, before, over] = [press + 1e-6, raise, bless], all = onHead + before + over;
    share(onHead / all, 0.085, 1.02, 0.5, -0.12, -1, -0.1);
    share(before / all, 0.125, 1.2 + breath, 0.36, -0.72, 0.62, 0.05);
    if (options.belowTzitz) share(over / all, 0.17, 1.43 + breath, 0.4, -0.1, -0.12, 1);
    else share(over / all, 0.155, 1.9 + breath, 0.25, -0.1, -0.05, 1);
    looks.normalize();
  };

  const poseArm = (arm: Arm, t: number, dt: number, turnY: number): void => {
    const { side, clavicle, upper, lower, end } = arm;
    const wanted = arm.isAsked ? 1 : Math.min(1, press + raise + bless);
    const blesses = arm.isAsked ? 0 : bless;
    // How far the fingers point forward.
    const forward = arm.isAsked ? 0.65 : lerp(0.2, 0.65, press > 0 ? press / (press + raise) : 0);
    // A hand that the scene leads is where the scene wants it, at once.
    arm.hold = arm.isAsked ? 1 : fresh ? wanted : wanted > arm.hold ? wanted : arm.hold + (wanted - arm.hold) * (1 - Math.exp(-dt * 6));
    if (arm.hold < 1e-3) arm.hold = 0;

    // The shoulder blade goes a little forward with a hand that reaches out.
    q1.setFromAxisAngle(Y, -side * 0.16 * arm.hold);
    endTurn.copy(chest!.turn).multiply(q1);
    seat(clavicle, chest!, endTurn);
    upper.now.copy(upper.at).sub(clavicle.at).applyQuaternion(clavicle.turn).add(clavicle.now);

    // Hanging: from the shoulder down, whatever the back does. In a stride the arm goes with the leg of the other side.
    const beat = cycle + drift + (side > 0 ? 0.21 : 0.71);
    const wide = walk * clamp(0.7 + 0.35 * brisk, 0.7, 1.1);
    const swing = wide * 0.3 * wave(beat);
    const idle = 0.012 * wave(t * 0.13 + side * 0.2);
    // The forearm and the hand follow later, each in its own time.
    const elbow = 0.1 + walk * 0.21 - wide * 0.09 * wave(beat - ELBOW_LATE) + bow * 0.12;
    const trail = wide * 0.1 * wave(beat - WRIST_LATE);
    hang.setFromAxisAngle(Y, turnY).multiply(q1.setFromAxisAngle(Z, side * (hangsOut + 0.02 * walk)));
    upperTurn.copy(hang).multiply(q1.setFromAxisAngle(X, swing + idle + 0.05));
    lowerTurn.copy(upperTurn).multiply(q1.setFromAxisAngle(X, -elbow));
    endTurn.copy(lowerTurn).multiply(q1.setFromAxisAngle(X, trail));
    if (arm.hold === 0) {
      q2.copy(endTurn);
      seat(upper, clavicle, upperTurn);
      seat(lower, upper, lowerTurn);
      seat(end, lower, q2);
      return;
    }
    const hangUpper = hangTurns[0]!.copy(upperTurn);
    const hangLower = hangTurns[1]!.copy(lowerTurn);
    const hangEnd = hangTurns[2]!.copy(endTurn);

    if (arm.isAsked) {
      place.copy(arm.asked);
      if (arm.askedPalm === 'down') palmWay.set(-side * 0.12, -1, -0.1);
      else if (arm.askedPalm === 'up') palmWay.set(-side * 0.45, 1, 0);
      else if (arm.askedPalm === 'cup') palmWay.set(-side * 0.87, 0.5, 0);
      else palmWay.set(-side, 0.12, 0.12);
      palmWay.normalize();
    } else {
      modePalm(arm, t, place, palmWay);
      // The hands go with the body.
      place.sub(chest!.at).applyQuaternion(chest!.turn).add(chest!.now);
    }
    // From one task to the next the hand takes its time. Asked places move by themselves.
    const pace = arm.isAsked || fresh || arm.palmAt.lengthSq() === 0 ? 1 : 1 - Math.exp(-dt * 7);
    arm.palmAt.lerp(place, pace);
    arm.palmTo.lerp(palmWay, fresh ? 1 : 1 - Math.exp(-dt * 7));
    place.copy(arm.palmAt);
    palmWay.copy(arm.palmTo);
    if (palmWay.lengthSq() < 1e-4) palmWay.set(-side, 0, 0);
    palmWay.normalize();

    // The hand continues the forearm, and the forearm depends on where the wrist is. Two rounds are enough.
    fingers.copy(place).sub(upper.now).normalize();
    for (let round = 0; round < 2; round++) {
      if (blesses > 0) fingers.lerp(Y, 0.7 * blesses);
      if (arm.askedPalm === 'down' || !arm.isAsked) fingers.lerp(Z, forward * (1 - blesses));
      // Out of the palm on one side and along the fingers on the other: what is left for the thumb is the third axis.
      fingers.addScaledVector(palmWay, -fingers.dot(palmWay)).normalize();
      v0.copy(palmWay).negate();
      thumbs.crossVectors(fingers, v0);
      endTurn.setFromRotationMatrix(m0.makeBasis(thumbs, fingers, v0)).multiply(arm.handRest);
      wrist.copy(place);
      if (!arm.isAsked || arm.askedPalm !== 'wrist') wrist.sub(v1.copy(arm.grip).applyQuaternion(endTurn));
      // The elbow points down and out, and a little back. Under lifted hands it is before the shoulder.
      pole.set(side * 0.5, -1, lerp(-0.45, options.belowTzitz ? 0 : 0.7, blesses)).applyQuaternion(chest!.turn);
      // A hand that has to go behind the back goes only as far as the shoulder turns.
      v0.copy(wrist).sub(upper.now).applyQuaternion(q2.copy(chest!.turn).invert());
      const behind = -Math.sin(MOST_BEHIND) * v0.length();
      if (v0.z < behind) { v0.z = behind; wrist.copy(v0.applyQuaternion(chest!.turn)).add(upper.now); }
      solve(arm, upper.now, wrist);
      fingers.copy(arm.along).applyQuaternion(lowerTurn);
    }
    // The two bones of the forearm share the turn of the hand, or the wrist would wring.
    q1.copy(lowerTurn).invert().multiply(endTurn);
    if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
    const twist = 2 * Math.atan2(q1.x * arm.along.x + q1.y * arm.along.y + q1.z * arm.along.z, q1.w);
    lowerTurn.multiply(q2.setFromAxisAngle(arm.along, twist * 0.55));
    // A wrist bends only so far.
    q1.copy(lowerTurn).invert().multiply(endTurn);
    const bent = 2 * Math.acos(clamp(Math.abs(q1.w), 0, 1));
    if (bent > MOST_WRIST) endTurn.slerp(lowerTurn, 1 - MOST_WRIST / bent);

    if (arm.hold < 1) {
      const k = arm.hold;
      // Each joint is mixed against the bone that carries it. In the world the hand of a hanging arm is just opposite to one that blesses, and the
      // shorter way from the one to the other changes from frame to frame.
      endTurn.premultiply(q1.copy(lowerTurn).invert());
      lowerTurn.premultiply(q1.copy(upperTurn).invert());
      upperTurn.premultiply(q1.copy(chest!.turn).invert());
      hangEnd.premultiply(q1.copy(hangLower).invert());
      hangLower.premultiply(q1.copy(hangUpper).invert());
      hangUpper.premultiply(q1.copy(chest!.turn).invert());
      upperTurn.slerp(hangUpper, 1 - k).premultiply(chest!.turn);
      lowerTurn.slerp(hangLower, 1 - k).premultiply(upperTurn);
      endTurn.slerp(hangEnd, 1 - k).premultiply(lowerTurn);
    }
    q2.copy(endTurn);
    seat(upper, clavicle, upperTurn);
    seat(lower, upper, lowerTurn);
    seat(end, lower, q2);
  };
  const hangTurns = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()] as const;

  const settle = (now: number, target: number, dt: number, rate: number): number => {
    const next = fresh ? target : now + (target - now) * (1 - Math.exp(-dt * rate));
    return Math.abs(next - target) < 1e-3 ? target : next;
  };

  /** Brings a share of the pose to its goal, from rest to rest, also when the goal changes on the way. */
  const glide = (which: number, now: number, target: number, dt: number, quick: number): number => {
    if (fresh) { pulls[which] = 0; return target; }
    const off = now - target, pull = pulls[which]! + quick * off, left = Math.exp(-quick * dt);
    const next = target + (off + pull * dt) * left, speed = (pulls[which]! - quick * pull * dt) * left;
    const there = Math.abs(next - target) < 1e-3 && Math.abs(speed) < 0.02;
    pulls[which] = there ? 0 : speed;
    return there ? target : clamp(next, 0, 1);
  };

  const trunk = new THREE.Quaternion();
  return {
    get stride() { return walk; },
    reach(side, at, palm = 'in') {
      const arm = arms[side === 'left' ? 0 : 1]!;
      arm.isAsked = at !== null;
      if (!at) return;
      arm.asked.copy(at);
      arm.askedPalm = palm;
    },
    look(at) {
      isLooking = at !== null;
      if (at) looksAt.copy(at);
    },
    posture(nextLean, nextBend) { lean = nextLean; bend = nextBend; },
    update(elapsed, dt, speedMps, mode = 'auto') {
      const step = clamp(dt, 0, 0.1);
      const t = elapsed + phase;
      const walking = mode === 'walk' || (mode === 'auto' && speedMps > WALK_FROM_MPS);
      if (walking) lastSpeed = Math.max(speedMps, mode === 'walk' && speedMps <= WALK_FROM_MPS ? 0.7 : 0);
      const lasts = !fresh && walk > 0;
      walk = settle(walk, walking ? 1 : 0, step, walking ? 7 : 6);
      press = glide(0, press, mode === 'semichah' ? 1 : 0, step, 5);
      raise = glide(1, raise, mode === 'avodah_hold' ? 1 : 0, step, 5);
      bow = glide(2, bow, mode === 'prayer_bow' ? 1 : 0, step, 4);
      bless = glide(3, bless, mode === 'blessing' ? 1 : 0, step, 3.6);
      if (walking) brisk = walk > 0.01 && !fresh ? brisk + (lastSpeed - brisk) * (1 - Math.exp(-step * 4)) : lastSpeed;

      // A quicker walk has longer and more steps.
      const pace = walking ? lastSpeed : 0;
      const length = clamp(0.98 * Math.sqrt(Math.max(lastSpeed, 0.05)) * (legLength / 0.813), 0.22, 0.95);
      const strides = Math.min(MAX_STRIDES_PER_SECOND, pace / length);
      const sweep = strides > 0 ? Math.min(MAX_SWEEP, (pace / strides) * DUTY) : 0;
      // A walk begins with one foot on the ground, at the moment of its stride that fits its place, and the other foot in the air. From two
      // feet side by side that is the middle of the stride.
      if (walking && !wasWalking && step > 0 && sweep > 0) {
        const first = legs[0]!.step >= 0 ? 1 : legs[1]!.step >= 0 ? 0 : chance(2, seed) < 0.5 ? 1 : 0;
        const stands = legs[first]!, inAir = legs[1 - first]!.step >= 0;
        const old = cycle + drift;
        // A foot that is in the air already has time to come down.
        cycle = (clamp(DUTY * (0.5 - stands.ahead / sweep) - FIRST_STEP, DUTY - 0.48, inAir ? 0.25 : 0.48) + (stands.side > 0 ? 0 : 0.5)) % 1;
        drift = lasts ? old - cycle - Math.round(old - cycle) : 0;
      }
      drift *= Math.exp(-step * 5);
      if (step > 0 && walking !== wasWalking) {
        for (const leg of legs) turnFoot(leg, walking, sweep);
        wasWalking = walking;
      }
      // On a slow computer a frame is long, and a foot would stay on the ground far behind the body. So a long frame goes in several steps.
      const rounds = Math.max(1, Math.ceil(step / LONGEST_STEP));
      const part = step / rounds;
      // Beyond the quickest walk the feet slide on a little, but the legs never fall behind the body.
      const way = Math.min((strides * part * sweep) / DUTY, sweep);
      for (let i = 0; i < rounds; i++) {
        const late = sweep > 0 ? Math.max(lateBy(legs[0]!, sweep), lateBy(legs[1]!, sweep)) : 0;
        cycle = (cycle + strides * part + late * Math.min(0.5, part * CATCH_UP)) % 1;
        moveFoot(legs[0]!, legs[1]!, way, part, walking, sweep);
        moveFoot(legs[1]!, legs[0]!, way, part, walking, sweep);
      }
      placeFoot(legs[0]!);
      placeFoot(legs[1]!);

      // ---- The trunk: over the foot that carries the weight, and forward with the work.
      const still = 1 - walk;
      const breath = wave(t * 0.24);
      const shiftX = still * 0.011 * (1 - 0.6 * Math.max(press, raise, bow, bless)) * Math.sin(1.4 * wave(t * 0.043 + 0.2)) + walk * 0.017 * wave(cycle + drift - 0.07);
      const pitch = lean + press * 0.05 + bow * 0.03;
      const hips = bend * 0.5 + bow * 0.26 + press * 0.07;
      const back = bend * 0.5 + bow * 0.2 + press * 0.08 + raise * 0.02 + walk * Math.min(0.055, LEAN + LEAN_PER_MPS * brisk);
      const yaw = walk * 0.055 * wave(cycle + drift + 0.25);
      trunk.setFromAxisAngle(X, pitch);
      pelvis.now.copy(pelvis.at).applyQuaternion(trunk);
      // Who bows sits back a little, so that he does not fall.
      pelvis.now.z -= 0.19 * Math.sin(hips) * tall;
      pelvis.now.x += shiftX;
      pelvis.turn.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(X, pitch + hips)).multiply(q1.setFromAxisAngle(Z, shiftX * 1.1));
      // The hips come down as far as the longer of the two legs needs.
      let high = pelvis.now.y;
      const limit = legLength * STRETCH * 0.9995;
      for (let i = 0; i < 2; i++) {
        const leg = legs[i]!;
        v0.copy(leg.upper.at).sub(pelvis.at).applyQuaternion(pelvis.turn);
        const dx = leg.ankle.x - pelvis.now.x - v0.x;
        const dz = leg.ankle.z - pelvis.now.z - v0.z;
        high = softMin(high, leg.ankle.y + Math.sqrt(Math.max(0.01, limit * limit - dx * dx - dz * dz)) - v0.y, lerp(0.012, lerp(0.02, WALKING_ROUND, roll), walk));
      }
      let loading = 0;
      for (let i = 0; i < 2; i++) {
        // Each knee gives way a little as its leg takes the weight, and is straight again when the body is above it.
        const s = (((cycle + i * 0.5) % 1) / DUTY) / LOADED;
        if (s < 1) loading += Math.sin(s * Math.PI) ** 2;
      }
      pelvis.now.y = high - walk * (0.006 + LOADING * tall * loading * lerp(0.3, 1, roll));
      pelvis.bone.position.copy(pelvis.now).applyMatrix4(holder);
      pelvis.bone.quaternion.copy(pelvis.before).multiply(pelvis.turn).multiply(pelvis.after);

      trunk.setFromAxisAngle(Y, yaw * 0.2).multiply(q1.setFromAxisAngle(X, pitch + hips + back * 0.5 + 0.004 * breath));
      seat(spine, pelvis, trunk);
      const turnY = -yaw * 0.9;
      const over = pitch + hips + back - 0.009 * breath;
      trunk.setFromAxisAngle(Y, turnY).multiply(q1.setFromAxisAngle(X, over)).multiply(q1.setFromAxisAngle(Z, -shiftX * 0.7));
      seat(chest, spine, trunk);

      for (let i = 0; i < 2; i++) {
        const leg = legs[i]!;
        leg.upper.now.copy(leg.upper.at).sub(pelvis.at).applyQuaternion(pelvis.turn).add(pelvis.now);
        // The knee looks where the foot looks.
        pole.set(leg.side * 0.06, 0, 1);
        solve(leg, leg.upper.now, leg.ankle);
        seat(leg.upper, pelvis, upperTurn);
        seat(leg.lower, leg.upper, lowerTurn);
        seat(leg.end, leg.lower, leg.foot);
      }
      for (let i = 0; i < 2; i++) poseArm(arms[i]!, t, step, turnY);

      // ---- The head: level by itself, and then to what the person looks at.
      const calm = free * (1 - 0.75 * Math.max(press, raise, bow, bless));
      let side = calm * still * 0.2 * glance(t, 6.1, 1.7, seed) + calm * 0.03 * wave(t * 0.061);
      let down = calm * 0.045 * glance(t, 7.3, 1.9, seed + 7) + press * 0.36 + raise * 0.24 + bow * 0.34 + bless * 0.14 + 0.02 * walk;
      if (isLooking) {
        v0.copy(head.at).sub(chest.at).applyQuaternion(chest.turn).add(chest.now);
        v0.y += 0.08 * tall;
        v1.copy(looksAt).sub(v0);
        side += Math.atan2(v1.x, Math.max(v1.z, 0.02));
        down = Math.atan2(-v1.y, Math.hypot(v1.x, v1.z)) * 0.62 + down * 0.2;
      }
      side = clamp(side, turnY - MOST_TURN, turnY + MOST_TURN);
      // The neck holds the face up against the bow of the back, but not without end.
      down = clamp(down, over - 0.75, over + 0.62);
      trunk.setFromAxisAngle(Y, lerp(turnY, side, 0.5)).multiply(q1.setFromAxisAngle(X, lerp(over, down, 0.5)));
      seat(neck, chest, trunk);
      trunk.setFromAxisAngle(Y, side).multiply(q1.setFromAxisAngle(X, down)).multiply(q1.setFromAxisAngle(Z, calm * still * 0.025 * glance(t, 6.1, 1.7, seed + 3)));
      seat(head, neck, trunk);
      fresh = false;
    },
    reset() {
      walk = press = raise = bow = bless = brisk = lastSpeed = drift = 0;
      fresh = true;
      wasWalking = false;
      for (const leg of legs) { leg.ahead = leg.pitch = leg.from = leg.since = 0; leg.aside = 1; leg.step = -1; }
      isLooking = false;
      for (const joint of joints) {
        joint.bone.position.copy(joint.position);
        joint.bone.quaternion.copy(joint.quaternion);
        joint.now.copy(joint.at);
        joint.turn.identity();
      }
      for (const arm of arms) { arm.hold = 0; arm.isAsked = false; arm.palmAt.set(0, 0, 0); }
    },
  };
}

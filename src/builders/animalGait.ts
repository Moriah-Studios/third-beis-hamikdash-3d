/**
 * Procedural movement of the rigged animals (`korban_*_sculpt`, `city_rooster_sculpt`).
 *
 * - Idle: slow breath, small movements of the head, a flick of an ear, a swish of the tail. A pure function of time and of the phase
 *   of the animal, so that two animals never move together, and a paused scene stands still.
 * - Quadrupeds: a walk of four beats (FL, BR, FR, BL) that turns into a trot of diagonal pairs as the speed grows. The legs are solved
 *   from the ground up: a hoof that carries weight stays on y = 0 and does not slide.
 * - Birds: the head holds still and then turns at once, pecks, a wing settles. A rooster walks on two legs. In the air the wings beat.
 *   A bird that is held in a hand keeps its wings and its neck still, and only breathes and turns its face a little.
 *
 * Works in the metres of the sculpt, which looks to +Z with its feet on y = 0. `update` allocates nothing, and nothing here has to be freed:
 * the skeletons belong to whoever made the clone.
 */
import * as THREE from 'three';

/** `auto` walks or stands by the speed. The rest is for scenes that know better. */
export type AnimalGaitMode = 'auto' | 'idle' | 'walk' | 'graze' | 'peck' | 'fly' | 'held';

export interface AnimalGaitOptions {
  /** Shifts all cycles. Any number: give each animal its own. */
  readonly phase?: number;
  /** Turn of the neck about its root, in radians, on top of the sculpted pose. Positive turns to the left of the animal (+X). */
  readonly headTurn?: number;
  /** From 0 (free) to 1: how still the head stays, for example under the hands of its owner at the Semichah. */
  readonly calm?: number;
}

export interface AnimalGait {
  readonly kind: 'quadruped' | 'bird';
  /** Share of the walking pose at this moment, from 0 to 1. */
  readonly stride: number;
  update(elapsed: number, dt: number, speedMps: number, mode?: AnimalGaitMode): void;
  /** Back to the sculpted pose. */
  reset(): void;
}

const TAU = Math.PI * 2;
const GRAVITY = 9.81;
const WALK_FROM_MPS = 0.05;
/** Beats of the wings in flight. */
export const WINGS_PER_SECOND = 5.2;
/** Legs that go round faster than this look like a machine. Above it the hooves slip a little. */
const MAX_STRIDES_PER_SECOND = 3.4;
/** From the fetlock forward to the tip of the hoof, as a share of the height of the fetlock. */
const TOE = 0.6;
/**
 * With its muzzle at the ground an animal looks no further to the side than this, in radians from straight ahead: its lasting turn and its glances
 * together. Beyond it the head would go through its own foreleg, or a horn through the chest.
 */
const GRAZE_LOOK = 1.15;
/** A pecking bird bends at the neck and holds its face back a little, so that the beak comes down first, and not the comb. */
const LIFT_CHIN = -0.38;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
// Scratch objects. One animal is posed at a time.
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion();
const v0 = new THREE.Vector3();
const spineTurn = new THREE.Quaternion();
const chestTurn = new THREE.Quaternion();
/** What the legs must undo, so that the body may roll above hooves that stand still. */
const foreFrame = new THREE.Quaternion();
const hindFrame = new THREE.Quaternion();

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const wave = (cycles: number): number => Math.sin(cycles * TAU);
/** A number from 0 to 1 that depends on `n` and the seed only. */
const chance = (n: number, seed: number): number => {
  const h = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** One soft bump of `length` seconds, at a time that differs in each window of `every` seconds. Zero for the rest of the window. */
const pulse = (t: number, every: number, length: number, seed: number): number => {
  const n = Math.floor(t / every);
  const at = (t - n * every - chance(n, seed) * (every - length)) / length;
  return at > 0 && at < 1 ? Math.sin(at * Math.PI) ** 2 : 0;
};
/** A value that rests for a while and then moves quickly to the next one, as the head of a bird does. From -1 to 1. */
const glance = (t: number, every: number, move: number, seed: number): number => {
  const n = Math.floor(t / every);
  return lerp(chance(n - 1, seed), chance(n, seed), smoothstep(t - n * every, 0, move)) * 2 - 1;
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
}

/** Turns a joint by `turn`, given in the axes of the sculpt as if the parents of the joint were at rest. */
const pose = (joint: Joint | undefined, turn: THREE.Quaternion): void => {
  if (joint) joint.bone.quaternion.copy(joint.before).multiply(turn).multiply(joint.after);
};
/** Yaw first, then pitch (positive looks down), then roll. */
const setTurn = (out: THREE.Quaternion, pitch: number, yaw = 0, roll = 0): THREE.Quaternion => {
  out.setFromAxisAngle(Y, yaw);
  if (pitch) out.multiply(q1.setFromAxisAngle(X, pitch));
  if (roll) out.multiply(q1.setFromAxisAngle(Z, roll));
  return out;
};
const turnJoint = (joint: Joint | undefined, pitch: number, yaw = 0, roll = 0): void => {
  if (joint) pose(joint, setTurn(q0, pitch, yaw, roll));
};

interface Leg {
  readonly upper: Joint;
  readonly lower: Joint;
  readonly hoof: Joint;
  readonly fore: boolean;
  /** Its place in the walk and in the trot, as a share of the cycle. */
  readonly walk: number;
  readonly trot: number;
  readonly upperLength: number;
  readonly lowerLength: number;
  readonly upperAngle: number;
  readonly lowerAngle: number;
  /** The knee points forward, the hock back. */
  readonly bend: 1 | -1;
}

/** Angle of a line in the plane of the walk. 0 points down, positive leans forward. */
const lean = (from: THREE.Vector3, to: THREE.Vector3): number => Math.atan2(to.z - from.z, from.y - to.y);
const span = (from: THREE.Vector3, to: THREE.Vector3): number => Math.hypot(to.z - from.z, to.y - from.y);

/**
 * Finds the rig below `root` and drives it. Returns null for a model without bones, which then simply stands.
 * Call it on a fresh clone, while its bones are at rest.
 */
export function createAnimalGait(root: THREE.Object3D, options: AnimalGaitOptions = {}): AnimalGait | null {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const joints = new Map<string, Joint>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Bone) || joints.has(node.name)) return;
    const local = toRoot.clone().multiply(node.matrixWorld);
    const rest = new THREE.Quaternion();
    local.decompose(new THREE.Vector3(), rest, new THREE.Vector3());
    const before = node.quaternion.clone().multiply(rest.clone().invert());
    joints.set(node.name, {
      bone: node,
      at: new THREE.Vector3().setFromMatrixPosition(local),
      position: node.position.clone(),
      quaternion: node.quaternion.clone(),
      before,
      after: rest,
    });
  });
  const [body, spine, neck, head, tail] = ['root', 'spine', 'neck', 'head', 'tail'].map((n) => joints.get(n));
  if (!body || !spine || !neck || !head) return null;

  const phase = options.phase ?? 0;
  const seed = 1 + Math.abs(phase * 7.31) % 97;
  const headTurn = options.headTurn ?? 0;
  const free = 1 - clamp(options.calm ?? 0, 0, 1);
  const chest = joints.get('chest');
  const isBird = joints.has('wing_L');

  let cycle = chance(1, seed);
  let blend = 0;
  let lastSpeed = 0;

  const rest = (): void => {
    for (const joint of joints.values()) {
      joint.bone.position.copy(joint.position);
      joint.bone.quaternion.copy(joint.quaternion);
      joint.bone.scale.setScalar(1);
    }
  };
  /** Moves the whole animal, in the axes of the sculpt. The root bone hangs on nodes that do not move. */
  const rootFrame = new THREE.Quaternion();
  if (body.bone.parent) rootFrame.setFromRotationMatrix(new THREE.Matrix4().extractRotation(toRoot.clone().multiply(body.bone.parent.matrixWorld))).invert();
  const rootScale = body.bone.parent ? new THREE.Vector3().setFromMatrixScale(toRoot.clone().multiply(body.bone.parent.matrixWorld)).x || 1 : 1;
  const shift = (y: number): void => {
    v0.set(0, y / rootScale, 0).applyQuaternion(rootFrame);
    body.bone.position.copy(body.position).add(v0);
  };
  const settle = (dt: number, target: number, rate: number): void => { blend += (target - blend) * (1 - Math.exp(-dt * rate)); };

  // ---- Birds ------------------------------------------------------------------
  const birdGait = (): AnimalGait => {
    const [bodyBone, trunk, throat, face] = [body!, spine!, neck!, head!];
    const [wingL, wingR, legL, legR] = ['wing_L', 'wing_R', 'leg_L', 'leg_R'].map((n) => joints.get(n));
    const tall = face.at.y;
    let open = 0;
    let dip = 0;

    // The beak ends about as far in front of the head joint as the skull is long. Find the bow that brings it to the ground.
    const beak = new THREE.Vector3(face.at.x, face.at.y + 0.01 * tall, face.at.z + (legL ? 0.062 : 0.049));
    const bow = (k: number, part: THREE.Vector3): number => {
      v0.copy(part).sub(face.at).applyAxisAngle(X, LIFT_CHIN * k).add(face.at);
      v0.sub(throat.at).applyAxisAngle(X, 0.95 * k).add(throat.at);
      return v0.sub(trunk.at).applyAxisAngle(X, 0.72 * k).y + trunk.at.y;
    };
    let [low, high] = [0, 1.5];
    for (let i = 0; i < 24; i++) { const k = (low + high) / 2; if (bow(k, beak) > 0.012 * tall) low = k; else high = k; }
    const deepest = low;

    // Points of the sole that may touch the ground, from the hip: the ball of the foot, the longest toe and the back toe.
    const hip = legL ? legL.at.y : 0;
    const stepLength = legL ? hip * 0.52 : tall * 0.3;
    const onGround = 0.6;
    const lowest = (angle: number): number => {
      const [s, c] = [Math.sin(angle), Math.cos(angle)];
      const y = -hip * c;
      return Math.min(y, y - (0.066 - legL!.at.z) * s, y + (0.026 + legL!.at.z) * s);
    };
    const stepAngle = Math.asin(clamp(stepLength / (2 * (hip || 1)), 0, 0.6));

    return {
      kind: 'bird',
      get stride() { return blend; },
      update(elapsed, dt, speedMps, mode = 'auto') {
        const step = clamp(dt, 0, 0.1);
        const t = elapsed + phase;
        const flying = mode === 'fly';
        const held = mode === 'held' ? 1 : 0;
        const walking = !flying && !held && (mode === 'walk' || (mode !== 'idle' && speedMps > WALK_FROM_MPS));
        if (walking) lastSpeed = Math.max(speedMps, mode === 'walk' ? 0.3 : 0);
        settle(step, walking ? 1 : 0, 9);
        if (blend < 1e-3) blend = 0;
        open += ((flying ? 1 : 0) - open) * (1 - Math.exp(-step * 9));
        if (open < 1e-3) open = 0;
        // Pecking: a few quick dips, then a look around. A bird that walks or flies does not peck.
        const hungry = mode === 'peck' ? 1 : 0;
        const bout = smoothstep(wave(t * 0.085 + chance(2, seed)), -0.15, 0.1);
        dip = hungry * bout * (1 - blend) * (1 - open) * (0.62 + 0.38 * smoothstep(wave(t * 1.25), 0.1, 0.9));
        const k = dip * deepest;

        if (walking) cycle = (cycle + Math.min(MAX_STRIDES_PER_SECOND, lastSpeed * onGround / stepLength) * step) % 1;
        const breath = 0.012 * wave(t * 0.6);
        // The head stays in place while the body moves on under it, and then catches up. Twice in a stride.
        const half = cycle * 2 - Math.floor(cycle * 2);
        const hold = blend * (half < 0.62 ? lerp(-1, 1, half / 0.62) : lerp(1, -1, smoothstep(half, 0.62, 1)));
        let ground = 0;
        if (legL && legR) {
          const stepOf = (joint: Joint, offset: number): number => {
            const p = cycle + offset;
            const part = p - Math.floor(p);
            const swing = part < onGround ? 0 : (part - onGround) / (1 - onGround);
            // Negative turns the leg forward. A foot on the ground moves back as fast as the body moves on.
            const at = part < onGround ? lerp(-1, 1, part / onGround) : lerp(1, -1, smoothstep(swing, 0, 1));
            const angle = blend * Math.asin(clamp(at * Math.sin(stepAngle), -1, 1));
            const up = blend * 0.13 * hip * Math.sin(swing * Math.PI);
            turnJoint(joint, angle);
            joint.bone.position.copy(joint.position);
            // A leg has one bone, so the thigh draws the foot up into the feathers.
            joint.bone.position.addScaledVector(v0.set(0, 1, 0).applyQuaternion(q0.copy(bodyBone.after).invert()), up);
            return part < onGround ? lowest(angle) : Infinity;
          };
          ground = Math.min(stepOf(legL, 0), stepOf(legR, 0.5));
          ground = Number.isFinite(ground) ? -hip - ground : 0;
        }
        shift(ground + (legL ? 0 : blend * 0.01 * tall * Math.abs(wave(cycle))));
        const settleWings = pulse(t, 8.3, 0.7, seed + 5) * (1 - open) * (1 - held);
        turnJoint(trunk, 0.72 * k + breath * 0.6 - open * 0.12 + blend * 0.03 * wave(cycle * 2), 0.03 * blend * wave(cycle), (1 - held) * 0.02 * wave(t * 0.09) + 0.045 * blend * wave(cycle + 0.25));
        const calmLook = free * (1 - open * 0.7) * (1 - Math.min(1, k * 2));
        turnJoint(throat, 0.95 * k + breath + hold * 0.16 + open * 0.3, headTurn + (1 - held) * calmLook * 0.22 * glance(t, 1.7, 0.16, seed));
        turnJoint(face, LIFT_CHIN * k - hold * 0.12 - open * 0.15 + calmLook * 0.12 * glance(t, 2.3, 0.14, seed + 7),
          calmLook * 0.5 * glance(t, 1.7, 0.13, seed), calmLook * 0.16 * glance(t, 2.3, 0.14, seed + 8));

        // Folded, a wing lies back along the body. To fly it opens to the side, turns its upper face up, and beats.
        const beatWing = open * (0.62 * wave(t * WINGS_PER_SECOND) + 0.12);
        const twist = open * (-1.42 + 0.22 * wave(t * WINGS_PER_SECOND + 0.25));
        const shrug = settleWings * 0.09 * wave(t * 3.1);
        for (let i = 0; i < 2; i++) {
          const wing = i ? wingR : wingL;
          if (!wing) continue;
          const side = i ? -1 : 1;
          q0.setFromAxisAngle(Z, side * (beatWing + 0.12 * settleWings + shrug));
          q0.multiply(q1.setFromAxisAngle(X, twist - breath * 0.4));
          q0.multiply(q1.setFromAxisAngle(Y, side * (-1.36 * open - 0.1 * settleWings)));
          pose(wing, q0);
        }
        turnJoint(tail, -0.25 * k + breath * 0.5 + open * 0.14 * wave(t * WINGS_PER_SECOND + 0.4) + (1 - held) * 0.12 * pulse(t, 6.1, 0.4, seed + 9) + blend * 0.05 * wave(cycle * 2), 0.05 * blend * wave(cycle));
      },
      reset() { blend = 0; lastSpeed = 0; open = 0; dip = 0; rest(); },
    };
  };
  if (isBird) return birdGait();

  // ---- Four legs --------------------------------------------------------------
  const legs: Leg[] = [];
  for (const [name, walk, trot] of [['FL', 0, 0], ['BR', 0.25, 0], ['FR', 0.5, 0.5], ['BL', 0.75, 0.5]] as const) {
    const [upper, lower, hoof] = ['upper', 'lower', 'hoof'].map((part) => joints.get(`leg_${name}_${part}`));
    if (!upper || !lower || !hoof) return null;
    const fore = name[0] === 'F';
    legs.push({
      upper, lower, hoof, fore, walk, trot,
      upperLength: span(upper.at, lower.at), lowerLength: span(lower.at, hoof.at),
      upperAngle: lean(upper.at, lower.at), lowerAngle: lean(lower.at, hoof.at),
      bend: fore ? 1 : -1,
    });
  }
  const height = legs[0]!.upper.at.y;
  const heavy = clamp((height - 0.45) / 0.5, 0, 1);
  const [earL, earR] = [joints.get('ear_L'), joints.get('ear_R')];
  // The sculpted head may look to a side. An animal that walks looks where it goes.
  const sculptedYaw = earL && earR ? Math.atan2(-(earL.at.z - earR.at.z), earL.at.x - earR.at.x) : 0;

  // An ear flicks down and back. One that hangs beside the neck, as the goat's does, flicks out and up, or it would strike the neck.
  const flap = earL && v0.set(0, 1, 0).applyQuaternion(earL.after).y < -0.65 ? 0.42 : -0.42;

  /** How far the hips must sink for this leg to reach both ends of a stride. */
  const crouchFor = (leg: Leg, sweep: number): number => {
    const far = Math.abs(leg.hoof.at.z - leg.upper.at.z) + sweep / 2;
    const reach = (leg.upperLength + leg.lowerLength) * 0.999;
    return leg.upper.at.y - leg.hoof.at.y - Math.sqrt(Math.max(0, reach * reach - far * far));
  };

  /** Seats one leg: from the hip, which moves with the body, to where its hoof belongs in this part of the stride. */
  const placeLeg = (leg: Leg, sweep: number, duty: number, lift: number, trotting: number, breath: number, drop: number): void => {
    const p = cycle - lerp(leg.walk, leg.trot, trotting);
    const part = p - Math.floor(p);
    let z: number;
    let y = 0;
    let toe: number;
    if (part < duty) {
      const s = part / duty;
      z = sweep * (0.5 - s);
      // The heel comes up just before the hoof leaves the ground.
      toe = 0.34 * smoothstep(s, 0.84, 1);
    } else {
      const u = (part - duty) / (1 - duty);
      z = sweep * (smoothstep(u, 0, 1) - 0.5);
      y = lift * Math.sin(u * Math.PI) ** 1.2;
      toe = lerp(0.34, 0, u) + (leg.fore ? 0.95 : 0.6) * Math.sin(u * Math.PI);
    }
    z *= blend;
    toe *= blend;
    y *= blend;
    // The hip: carried by the spine, and for the forelegs by the chest too.
    const { upper } = leg;
    if (leg.fore && chest) {
      v0.copy(upper.at).sub(chest.at).multiplyScalar(breath).applyQuaternion(chestTurn).add(chest.at);
      v0.sub(spine.at).applyQuaternion(spineTurn).add(spine.at);
    } else v0.copy(upper.at).sub(spine.at).applyQuaternion(spineTurn).add(spine.at);
    v0.y += drop;
    // The hoof turns over its toe, which lies in front of the fetlock by 0.6 of the height of the fetlock.
    const fetlock = leg.hoof.at;
    const [sin, cos] = [Math.sin(toe), Math.cos(toe)];
    const dz = fetlock.z + z + fetlock.y * (sin + TOE * (1 - cos)) - v0.z;
    const dy = v0.y - y - fetlock.y * (cos + TOE * sin);
    const a = leg.upperLength;
    const b = leg.lowerLength;
    const reach = clamp(Math.hypot(dz, dy), Math.abs(a - b) + 1e-4, (a + b) * 0.9998);
    const aim = Math.atan2(dz, dy);
    const upperAngle = aim + leg.bend * Math.acos(clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1));
    const lowerAngle = Math.atan2(reach * Math.sin(aim) - a * Math.sin(upperAngle), reach * Math.cos(aim) - a * Math.cos(upperAngle));
    // A turn about X is negative when the leg goes forward. The leg also leans, so that the hoof stays below its own place.
    const swingUpper = leg.upperAngle - upperAngle;
    const swingLower = leg.lowerAngle - lowerAngle;
    const tilt = (upper.at.x - v0.x) / upper.at.y;
    q0.copy(leg.fore ? foreFrame : hindFrame).multiply(q1.setFromAxisAngle(Z, tilt)).multiply(q1.setFromAxisAngle(X, swingUpper));
    pose(upper, q0);
    if (leg.fore) upper.bone.scale.setScalar(1 / breath);
    turnJoint(leg.lower, swingLower - swingUpper);
    q0.setFromAxisAngle(X, -swingLower).multiply(q1.setFromAxisAngle(Z, -tilt)).multiply(q1.setFromAxisAngle(X, toe));
    pose(leg.hoof, q0);
  };

  return {
    kind: 'quadruped',
    get stride() { return blend; },
    update(elapsed, dt, speedMps, mode = 'auto') {
      const step = clamp(dt, 0, 0.1);
      const walking = mode === 'walk' || (mode === 'auto' && speedMps > WALK_FROM_MPS);
      if (walking) lastSpeed = Math.max(speedMps, mode === 'walk' ? 0.35 * Math.sqrt(GRAVITY * height) * 0.8 : 0);
      settle(step, walking ? 1 : 0, walking ? 7 : 5);
      if (blend < 1e-3) blend = 0;
      const t = elapsed + phase;

      // How far a hoof swings and how long it stays down follow the speed for the length of the leg. A longer stride at the same speed is slower.
      const pace = lastSpeed / Math.sqrt(GRAVITY * height);
      const trotting = smoothstep(pace, 0.42, 0.68);
      const duty = lerp(0.66, 0.44, smoothstep(pace, 0.18, 0.7));
      const sweep = Math.min(2.4 * height * (pace * pace) ** 0.34 * duty, height * lerp(0.5, 0.64, trotting));
      const length = sweep / duty;
      if (walking && length > 0) cycle = (cycle + Math.min(MAX_STRIDES_PER_SECOND, (speedMps > WALK_FROM_MPS ? speedMps : lastSpeed) / length) * step) % 1;

      const breath = 1 + 0.011 * wave(t * 0.35);
      // Two beats of the body in each stride. The crouch keeps the far ends of the stride within the reach of the legs.
      let crouch = 0;
      for (let i = 0; i < legs.length; i++) crouch = Math.max(crouch, crouchFor(legs[i]!, sweep));
      const beat = 0.5 + 0.5 * wave(cycle * 2 + 0.12);
      const drop = -blend * (crouch + height * (0.018 + lerp(0.012, 0.03, trotting) * beat));
      const rock = blend * lerp(0.018, 0.008, trotting) * wave(cycle * 2 + 0.3);
      const sway = blend * lerp(0.03, 0.016, trotting) * wave(cycle + 0.1) + 0.006 * wave(t * 0.11);
      setTurn(spineTurn, rock, sway, blend * 0.022 * wave(cycle + 0.35) + 0.005 * wave(t * 0.083 + 0.4));
      setTurn(chestTurn, -rock * 0.7, -sway * 1.7, -blend * 0.03 * wave(cycle + 0.35));
      hindFrame.copy(spineTurn).invert();
      foreFrame.copy(spineTurn).multiply(chestTurn).invert();
      shift(drop);
      pose(spine, spineTurn);
      pose(chest, chestTurn);
      if (chest) chest.bone.scale.setScalar(breath);
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i]!;
        placeLeg(leg, sweep, duty, height * lerp(0.1, 0.17, trotting), trotting, breath, drop);
      }

      // Neck and head. In the walk they nod with the shoulders, and the face looks ahead.
      const graze = mode === 'graze' ? 1 : 0;
      const still = free * (1 - blend * 0.6);
      const look = still * (0.13 * glance(t, 5.3, 1.4, seed) + 0.025 * wave(t * 0.13));
      // The head of one that grazes is down already. Lower still, the beard of a goat would go into its chest.
      const nod = graze ? 0 : still * (0.03 * wave(t * 0.35 + 0.2) + 0.05 * pulse(t, 9.1, 1.6, seed + 3));
      const swing = blend * free * lerp(0.05, 0.025, trotting) * wave(cycle * 2 + 0.55);
      const ahead = -sculptedYaw * blend * free;
      // How far the head is turned for good, and how far it goes beyond that. One that is at the limit does not glance further to that side.
      const most = graze ? GRAZE_LOOK : Infinity;
      const turned = clamp(headTurn, -most - sculptedYaw, most - sculptedYaw);
      const aside = clamp(look + ahead, -most - sculptedYaw - turned, most - sculptedYaw - turned);
      turnJoint(neck, nod * 0.6 + swing + graze * (1.02 + 0.03 * wave(t * 0.21)), turned + aside * 0.55);
      neck.bone.scale.setScalar(1 / breath);
      turnJoint(head, nod * 0.7 - swing * 0.9 + graze * (0.12 + 0.05 * wave(t * 1.1)), aside * 0.45, (aside - ahead) * 0.12);
      // Each ear flicks by itself, and now and then both flick. The two do not add up, or the ear would go into the head.
      const both = 0.7 * pulse(t, 7.9, 0.26, seed + 12);
      const flickL = Math.max(pulse(t, 4.7, 0.34, seed + 11), both);
      const flickR = Math.max(pulse(t, 5.9, 0.34, seed + 13), both);
      turnJoint(earL, 0.1 * wave(t * 0.17), 0.32 * flickL, flap * flickL);
      turnJoint(earR, 0.1 * wave(t * 0.17 + 0.3), -0.32 * flickR, -flap * flickR);
      // A bull swings his tail at flies, a goat wags it in short bursts, and the fat tail of a sheep only follows its steps.
      const swish = pulse(t, 6.7, lerp(1.1, 2.6, heavy), seed + 21);
      turnJoint(tail, 0.04 * wave(t * 0.35 + 0.1) + blend * 0.05 * wave(cycle * 2), blend * 0.09 * wave(cycle + 0.2),
        lerp(0.1, 0.34, heavy) * swish * wave(t * lerp(2.6, 0.85, heavy)) + lerp(0.012, 0.05, heavy) * wave(t * 0.19));
    },
    reset() { blend = 0; lastSpeed = 0; rest(); },
  };
}

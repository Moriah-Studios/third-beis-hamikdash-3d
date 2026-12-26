/** Additive staging for the later Story Theater scenes. All world anchors are in amos. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, HEICHAL, ULAM, INNER_GATES, KIYOR, MIZBEACH_HAOLAH, OUTER_GATES, rampY, type Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, secondTempleUlamTopAt } from '../data/eras';
import { FESTIVAL_SITES } from '../data/events';
import { templeAmosToWorldMeters } from '../data/units';
import { GREAT_STREET, HERODIAN_AMOS, HERODIAN_WALLS_AMOS, lowerStreetRuns, type StreetRun } from '../data/herodianMount';
import type { BilingualText } from '../data/playthroughs';
import { drawnTerrainHeightAt, gradedTerrainHeightAt, shownMountHalf, terrainHeightAt } from '../engine/scene';
import { createVolumePlume } from '../materials/volumePlume';
import {
  applyProstrationPose, applySafeClothTint, buildDetailedHuman, getSharedHumanAssetBank, HIP_PIVOT_Y, MODERN_STYLES, type DetailedDress,
  type DetailedHumanRig,
} from './humanFigures';

type Role = 'pilgrim_herodian' | 'tanna_sage' | 'kohen_white' | 'levi_choir' | 'king_agrippas' | 'king_shlomo'
  | 'pilgrim_biblical' | 'woman_shiloh' | 'modern_frum' | 'woman_modern' | 'kohen_gadol_zahav' | 'kohen_gadol_lavan'
  | 'child_shmuel' | 'child_sheni' | 'child_modern';
type Action = 'idle' | 'walk' | 'seated_watch' | 'speak_joy' | 'prostrate' | 'blow_trumpet' | 'play_harp'
  | 'play_flute' | 'daven' | 'weep' | 'cheer' | 'pray_arms_up' | 'tenufah';
type Tick = (elapsed: number, sceneElapsed: number) => void;

export interface StoryStageLaterHost {
  place(
    role: Role, x: number, z: number, lookX: number, lookZ: number, action: Action,
    options?: { dress?: DetailedDress; elder?: boolean; label?: BilingualText; labelYOffsetM?: number; fixedY?: number; phase?: number; walkTo?: readonly [number, number]; walkDur?: number },
  ): DetailedHumanRig;
  putObj(object: THREE.Object3D, x: number, z: number, yaw?: number, fixedY?: number): Vec3;
  /** Called once with the effects pass. Run it after StoryStage poses and updates its actors. */
  onFrame(update: Tick): void;
  /** Call before clearing the stage. The callback releases the resources this module owns. */
  onDispose(dispose: () => void): void;
  /** Set when the active festival sequence already draws the Kidron crossing and its landing. */
  readonly existingParahCauseway?: boolean;
  readonly templeScale?: number;
  /** Temporarily hide fixed objects belonging to an era group (restored automatically on cleanup). */
  replaceFixed?(era: string, ...names: string[]): void;
  /** Temporarily hide a named object anywhere under the scene root (restored automatically on cleanup). */
  hideByName?(name: string): void;
}

const SHENI = ERA_LAYOUT.bayis_sheni;
const SITE = FESTIVAL_SITES.bayis_sheni;
const OUTER_EAST = OUTER_GATES[0]!;
const INNER_EAST = INNER_GATES[0]!;
const SIGNS = [-1, 1] as const;
const TAU = 2 * Math.PI;
const NASHIM_FLOOR = SHENI.levels.nashim + 0.04;
const NIKANOR_SILL = SHENI.levels.yisrael + 0.02;
const AZARAH_FLOOR = SHENI.levels.kohanim + 0.04;
const PAVEMENT = 0.035;
const GAZIS_FLOOR = SHENI.levels.kohanim + 0.05;
const GAZIS_X = SITE.sanhedrin[0];
const GAZIS_Z = SITE.sanhedrin[2];
const BIMAH_X = SITE.gathering[0];
const BIMAH_HEIGHT = SITE.bimah.height;
const lerp = THREE.MathUtils.lerp;
const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const world = ([x, y, z]: Vec3): THREE.Vector3 => new THREE.Vector3(x * AMAH, y * AMAH, z * AMAH);

const finishes = {
  oliveWood: [0xbb884c, .7, .06],
  odem: [0xbc1935, .18, .06],
  pitdah: [0xefd845, .18, .06],
  barekes: [0x20ab68, .18, .06],
  nofech: [0x29a4aa, .18, .06],
  sapir: [0x204399, .18, .06],
  yahalom: [0xedfaff, .18, .06],
  leshem: [0xef7b34, .18, .06],
  shevo: [0xa0968d, .18, .06],
  achlamah: [0x8a4ab6, .18, .06],
  tarshish: [0x70cee1, .18, .06],
  shoham: [0x171923, .18, .06],
  yashfeh: [0x719746, .18, .06],
  bronze: [0xad733e, 0.29, 0.70],
  relief: [0xc79755, 0.35, 0.58],
  gold: [0xe7ba59, 0.29, 0.72],
  silver: [0xcbd6e2, 0.29, 0.70],
  cedar: [0x865033, 0.82, 0.03],
  endgrain: [0xb47946, 0.86, 0.02],
  cord: [0xbd9c6a, 0.98, 0],
  stone: [0xcdb99b, 0.87, 0],
  stoneWarm: [0xbfaa8a, 0.90, 0],
  stonePale: [0xd9cab0, 0.85, 0],
  ash: [0xcfc9be, 0.98, 0],
  marble: [0xe4d7bf, 0.58, 0.02],
  parchment: [0xf0d8a4, 0.85, 0],
  ink: [0x574032, 0.93, 0],
  wool: [0x9f242d, 0.94, 0],
  hyssop: [0x536744, 0.97, 0],
  hide: [0x763722, 0.94, 0],
  muzzle: [0x592b1e, 0.90, 0],
  hoofDark: [0x2b2019, 0.78, 0.05],
  horn: [0x8c7054, 0.82, 0],
  bread: [0xc28a44, 0.92, 0],
  shofar: [0x80603f, 0.62, 0],
  earth: [0x9c8159, 0.98, 0],
  rubble: [0xb8a280, 0.95, 0],
  char: [0x2d251f, 0.97, 0],
  campcloth: [0x55493c, 0.96, 0],
  darkleather: [0x3d3026, 0.94, 0],
  banner: [0x6b2d24, 0.94, 0],
  ochre: [0xb4843d, 0.92, 0],
  linen: [0xe6dac2, 0.94, 0],
  woolCream: [0xfaf6ec, 0.96, 0],
  woolLinen: [0xebe3d3, 0.95, 0],
  techeiles: [0x244f82, 0.88, 0],
  argaman: [0x6b2248, 0.92, 0],
  bloodLiquid: [0x7c0e12, 0.12, 0.05],
  calfHide: [0xb47842, 0.92, 0],
  calfMuzzle: [0x6b472b, 0.90, 0],
  lipNick: [0x8c2f32, 0.85, 0],
  eyeFilm: [0xcfd4d8, 0.25, 0],
  water: [0x2a6988, 0.22, 0.08],
  wicker: [0xb98d50, 0.95, 0],
  clay: [0xa9643f, 0.9, 0],
  flour: [0xf1e6cd, 0.97, 0],
  sapphire: [0x2b5ea8, 0.34, 0.04],
  engraving: [0xbfd4ef, 0.6, 0],
  bark: [0x6a4a31, 0.95, 0],
  leafEmerald: [0x1f8c4e, 0.82, 0],
  leafDeep: [0x146a3b, 0.86, 0],
  leafSun: [0x4fae3f, 0.80, 0],
  figGold: [0xe2a92f, 0.52, 0],
  pomegranate: [0xb1112d, 0.46, 0.02],
  citron: [0xf2d443, 0.50, 0],
  caveRock: [0x8b755b, 0.95, 0],
  caveFloor: [0x74614b, 0.96, 0],
  desertSand: [0xb89c72, 0.96, 0],
  fawnCoat: [0xc99c66, 0.88, 0],
  fawnCream: [0xeadcc2, 0.90, 0],
  bayHorse: [0x5c3621, 0.86, 0.02],
} as const;
type Finish = keyof typeof finishes;

function standard(color: number, roughness: number, metalness: number, vertexColors = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors, side: THREE.FrontSide });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return mat;
}

/** One draw per finish, with transient component geometries discarded after the merge. */
class PropModel {
  private readonly parts = new Map<Finish, THREE.BufferGeometry[]>();
  /** Applied to all that is added while it is set. */
  lean: THREE.Matrix4 | null = null;

  add(finish: Finish, geometry: THREE.BufferGeometry): void {
    if (this.lean) geometry.applyMatrix4(this.lean);
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    for (const attribute of Object.keys(part.attributes)) {
      if (attribute !== 'position' && attribute !== 'normal') part.deleteAttribute(attribute);
    }
    const list = this.parts.get(finish);
    if (list) list.push(part);
    else this.parts.set(finish, [part]);
  }

  box(finish: Finish, size: Vec3, at: Vec3): void {
    this.add(finish, new THREE.BoxGeometry(...size).translate(...at));
  }

  rod(finish: Finish, from: Vec3, to: Vec3, radius: number, top = radius): void {
    const origin = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const delta = end.clone().sub(origin);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
    this.add(finish, new THREE.CylinderGeometry(top, radius, delta.length(), 8)
      .applyQuaternion(rotation).translate(...origin.lerp(end, 0.5).toArray()));
  }

  oval(finish: Finish, scale: Vec3, at: Vec3): void {
    this.add(finish, new THREE.SphereGeometry(1, 10, 7).scale(...scale).translate(...at));
  }

  finish(name: string): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [finish, parts] of this.parts) {
      const geometry = mergeGeometries(parts)!;
      for (const part of parts) part.dispose();
      const [color, roughness, metalness] = finishes[finish];
      const mesh = new THREE.Mesh(geometry, standard(color, roughness, metalness));
      mesh.userData.finish = finish;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

/** Standalone prop builders return caller-owned groups. Width/height arguments are in amos. */
export function buildBronzeDoorLeafProp(width = 4.94, height = 19.9): THREE.Group {
  const w = width * AMAH;
  const h = height * AMAH;
  const p = new PropModel();
  const frame = 0.065;
  p.box('bronze', [w, h, 0.14], [0, h / 2, 0]);
  for (const face of SIGNS) {
    for (const side of SIGNS) p.box('relief', [frame, h - frame, 0.026], [side * (w / 2 - frame), h / 2, face * 0.079]);
    for (let row = 0; row <= 5; row++) {
      const y = lerp(0.15, h - 0.15, row / 5);
      p.box('relief', [w - frame, frame, 0.034], [0, y, face * 0.08]);
      for (let i = 0; i < 7; i++) {
        p.oval('relief', [0.032, 0.032, 0.029], [lerp(-w / 2 + 0.13, w / 2 - 0.13, i / 6), y, face * 0.103]);
      }
      if (row === 5) continue;
      const panelY = y + (h - 0.3) / 10;
      p.box('relief', [w * 0.69, 0.034, 0.024], [0, panelY, face * 0.078]);
      for (let j = -2; j <= 2; j++) {
        const x = (j * w) / 8;
        p.add('relief', new THREE.TorusGeometry(0.07, 0.012, 5, 10)
          .scale(0.76, 1.48, 1).rotateZ(j * 0.19).translate(x, panelY, face * 0.093));
      }
    }
    p.add('relief', new THREE.TorusGeometry(0.116, 0.022, 6, 16).translate(w * 0.33, h * 0.29, face * 0.12));
  }
  return p.finish('Corinthian bronze leaf');
}

/** Two cedar shear legs stand on the same tread. Lifting lines are animated separately. */
export function buildTimberHoistProp(height = 24, span = 9.6): THREE.Group {
  const h = height * AMAH;
  const w = span * AMAH;
  const p = new PropModel();
  for (const side of SIGNS) {
    const z = side * w / 2;
    p.rod('cedar', [0, 0.06, z], [-0.31, h, z * 0.85], 0.14);
    p.rod('cedar', [0.28, 0.06, z - side * 0.2], [-0.26, h - 0.26, z * 0.85], 0.12);
    p.box('endgrain', [0.42, 0.12, 0.44], [0, 0.06, z]);
    p.box('endgrain', [0.34, 0.12, 0.34], [0.28, 0.06, z - side * 0.2]);
    for (let turn = 0; turn < 5; turn++) {
      p.add('cord', new THREE.TorusGeometry(0.19, 0.018, 5, 12).rotateX(Math.PI / 2)
        .translate(-0.3, h - 0.27 + turn * 0.046, z * 0.85));
    }
  }
  p.box('cedar', [0.26, 0.27, w + 0.25], [-0.35, h, 0]);
  for (const side of SIGNS) {
    p.add('bronze', new THREE.CylinderGeometry(0.15, 0.15, 0.11, 12).rotateX(Math.PI / 2)
      .translate(-0.35, h - 0.26, side * w * 0.25));
  }
  return p.finish('Cedar timber hoist');
}

/** `wing` elders sit on each side of the way to the outer door. With the Nasi in his chair there are seventy-one. */
const GAZIS_ROWS = [
  { inner: 5.1, rise: 0.9, wing: 9 },
  { inner: 6.3, rise: 1.65, wing: 12 },
  { inner: 7.5, rise: 2.4, wing: 14 },
] as const;
/** Half the width of the way that the benches leave open. */
const GAZIS_AISLE = 2;

/** The two parts of a half ring, on each side of the way. */
function halfRing(r0: number, r1: number, y: number, height: number): THREE.BufferGeometry[] {
  const [far, near] = [r1, r0].map((r) => Math.acos(GAZIS_AISLE / r)) as [number, number];
  return SIGNS.map((s) => {
    const shape = new THREE.Shape();
    const [a, b, c, d] = s < 0 ? [Math.PI, Math.PI + far, Math.PI + near, Math.PI] : [TAU - far, TAU, TAU, TAU - near];
    shape.absarc(0, 0, r1 * AMAH, a!, b!, false);
    shape.absarc(0, 0, r0 * AMAH, c!, d!, true);
    return new THREE.ExtrudeGeometry(shape, { depth: height * AMAH, bevelEnabled: false, curveSegments: 16 })
      .rotateX(-Math.PI / 2).translate(0, y * AMAH, 0);
  });
}

/** Origin is the dividing line of Lishkas HaGazis. Seat caps can dress the existing three tiers. */
export function buildSanhedrinAmphitheaterProp(existingBenches = false): THREE.Group {
  if (existingBenches) {
    // templeEras.ts gazis() already builds the grounded stone risers and marble seat caps; avoid overlapping duplicate geometry.
    const empty = new THREE.Group();
    empty.name = 'Semicircular stone benches of Lishkas HaGazis';
    return empty;
  }
  const p = new PropModel();
  for (const { inner, rise } of GAZIS_ROWS) {
    for (const part of halfRing(inner, inner + 1.2, 0, rise + 0.002)) p.add('stone', part);
    for (const part of halfRing(inner + 0.36, inner + 1.19, rise + 0.002, 0.21)) p.add('marble', part);
  }
  for (const side of SIGNS) {
    const x = side * 2.6 * AMAH;
    p.box('cedar', [0.67, 0.058, 0.43], [x, 1.81 * AMAH, -0.95 * AMAH]);
    for (const a of SIGNS) for (const b of SIGNS) {
      p.box('cedar', [0.054, 1.75 * AMAH, 0.054], [x + a * 0.27, 0.875 * AMAH, -0.95 * AMAH + b * 0.16]);
    }
  }
  return p.finish('Semicircular stone benches of Lishkas HaGazis');
}

/** Ezras Nashim dais with a solid eastern access stair and an open western reading edge. */
export function buildHakhelBimahProp(): THREE.Group {
  const p = new PropModel();
  const h = BIMAH_HEIGHT * AMAH;
  p.box('cedar', [4.6, 0.16, SITE.bimah.width * AMAH], [0, h - 0.08, 0]);
  for (const s of SIGNS) {
    for (const x of [-2, 0, 2]) {
      p.box('cedar', [0.25, h - 0.16, 0.25], [x, (h - 0.16) / 2, s * 1.92]);
      p.box('endgrain', [0.38, 0.14, 0.38], [x, 0.07, s * 1.92]);
      p.rod('cedar', [x - 0.11, h - 0.2, s * 1.92], [x - 0.66, 0.25, s * 1.92], 0.065);
    }
    p.box('endgrain', [4.44, 0.10, 0.12], [0, h - 0.19, s * 2.17]);
    p.box('cedar', [4.1, 0.08, 0.1], [0, h + 0.74, s * 2.05]);
    for (let i = 0; i < 10; i++) {
      const x = -1.95 + i * (3.9 / 9);
      p.rod('endgrain', [x, h, s * 2.05], [x, h + 0.74, s * 2.05], 0.035);
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.87 + 0.75 * i;
      p.add('endgrain', new THREE.TorusGeometry(0.11, 0.019, 6, 14).scale(1.25, 0.55, 1)
        .translate(x, h - 0.35, s * 2.224));
    }
  }
  for (let i = 0; i < 9; i++) {
    const step = h * (9 - i) / 9;
    p.box('cedar', [0.34, step, 1.78], [2.45 + i * 0.32, step / 2, 0]);
  }
  p.box('cedar', [0.38, 0.08, 0.96], [-0.99, h + 0.04, 0]);
  p.box('cedar', [0.16, 0.82, 0.82], [-0.99, h + 0.45, 0]);
  p.add('endgrain', new THREE.BoxGeometry(0.52, 0.06, 1.21).rotateZ(-0.22).translate(-0.99, h + 0.88, 0));
  return p.finish('Carved cedar Hakhel Bimah');
}

/** Local palm origin. Etzei chayim run vertically when closed and along the reading plane when open. */
export function buildSeferTorahProp(open = false): THREE.Group {
  const p = new PropModel();
  const separation = open ? 0.21 : 0.085;
  for (const s of SIGNS) {
    const x = s * separation;
    p.rod('cedar', [x, -0.30, 0], [x, 0.30, 0], 0.025);
    p.rod(open ? 'parchment' : 'wool', [x, -0.19, 0], [x, 0.19, 0], open ? 0.042 : 0.081);
    for (const end of SIGNS) {
      p.oval('gold', [0.056, 0.038, 0.054], [x, end * 0.27, 0]);
      p.oval('gold', [0.030, 0.022, 0.030], [x, end * 0.32, 0]);
    }
  }
  if (open) {
    p.box('parchment', [0.42, 0.37, 0.016], [0, 0, 0.005]);
    // Small irregular ink strokes suggest text from the story camera's reading distance.
    for (const side of SIGNS) for (let row = 0; row < 13; row++) {
      for (let word = 0; word < 4; word++) {
        const length = 0.012 + ((row + word * 3) % 5) * 0.003;
        p.box('ink', [length, 0.004, 0.002], [side * 0.091 + (word - 1.5) * 0.035, 0.145 - row * 0.024, 0.015]);
      }
    }
  } else {
    for (const y of [-0.17, 0, 0.17]) p.box('gold', [0.32, 0.04, 0.17], [0, y, 0]);
  }
  return p.finish(open ? 'Open Sefer Torah' : 'Gilded Sefer Torah');
}

/** Pivot groups rotate about their jambs; rotate both by equal and opposite angles to close. */
export function buildSealedGateLeavesProp(): { group: THREE.Group; north: THREE.Group; south: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'Outer East Gate closing leaves';
  const leaf = (side: number): THREE.Group => {
    const hinge = new THREE.Group();
    hinge.position.z = side * 4.99 * AMAH;
    const panel = buildBronzeDoorLeafProp(4.93, 14.1);
    panel.rotation.y = side * -Math.PI / 2;
    panel.position.z = side * -2.465 * AMAH;
    hinge.add(panel);
    group.add(hinge);
    return hinge;
  };
  return { group, north: leaf(-1), south: leaf(1) };
}

/**
 * Permanently seal the Outer East Gate per Yechezkel 44:1–2: closed bronze leaves, central astragal trim bar
 * closing the 0.12-amah seam, and a matching stone/bronze transom + semicircular tympanum closing y = 14.08..20.35.
 */
function sealOuterEastGate(stage: Staging): void {
  const at: Vec3 = [OUTER_EAST.face - 0.65, OUTER_EAST.floor + 0.012, 0];
  const { group, north, south } = buildSealedGateLeavesProp();
  north.rotation.y = 0;
  south.rotation.y = 0;
  const seal = new PropModel();
  // Central bronze astragal covering the 0.12-amah seam between closed leaves.
  seal.box('relief', [0.22 * AMAH, 14.1 * AMAH, 0.22 * AMAH], [0, 7.05 * AMAH, 0]);
  // Transom lintel closing the gap from door tops (14.1) to arch springline (15.2).
  seal.box('stone', [0.36 * AMAH, 1.18 * AMAH, 10.12 * AMAH], [0, 14.66 * AMAH, 0]);
  seal.box('bronze', [0.42 * AMAH, 0.24 * AMAH, 10.16 * AMAH], [0, 14.18 * AMAH, 0]);
  // Semicircular tympanum closing the arch vault (springline 15.2, radius 5.05 → crown 20.25).
  const tymp = new THREE.Shape();
  tymp.absarc(0, 0, 5.06 * AMAH, 0, Math.PI, false);
  tymp.closePath();
  seal.add('stone', new THREE.ExtrudeGeometry(tymp, { depth: 0.36 * AMAH, bevelEnabled: false, curveSegments: 24 })
    .translate(0, 0, -0.18 * AMAH).rotateY(Math.PI / 2).translate(0, 15.2 * AMAH, 0));
  const rim = new THREE.Shape();
  rim.absarc(0, 0, 5.06 * AMAH, 0, Math.PI, false);
  rim.absarc(0, 0, 4.78 * AMAH, Math.PI, 0, true);
  rim.closePath();
  seal.add('relief', new THREE.ExtrudeGeometry(rim, { depth: 0.42 * AMAH, bevelEnabled: false, curveSegments: 24 })
    .translate(0, 0, -0.21 * AMAH).rotateY(Math.PI / 2).translate(0, 15.2 * AMAH, 0));
  group.add(seal.finish('Outer East Gate masonry transom and tympanum seal'));
  stage.put(group, at);
}

/** Detect active optional `ezras_nashim_third` marble floor (0.07 amos vs base 0.0). */
function thirdOuterCourtY(stage: Staging): number {
  const probe = new THREE.Object3D();
  stage.put(probe, [0, 0, 0]);
  let root: THREE.Object3D = probe;
  while (root.parent) root = root.parent;
  const nashim = root.getObjectByName('ezras_nashim_third');
  return nashim?.visible ? 0.07 : 0;
}

/** A cedar, pine, cypress, and fig stack (Parah 3:8) with alternating air channels, based at ground level. */
export function buildParahPyreProp(): THREE.Group {
  const p = new PropModel();
  const woods: readonly Finish[] = ['cedar', 'oliveWood', 'bark', 'cedar'];
  for (let layer = 0; layer < 7; layer++) {
    const y = 0.123 + layer * 0.212;
    for (let i = -2; i <= 2; i++) {
      const span = 1.38 - layer * 0.06 + (i % 2) * 0.06;
      const offset = i * 0.43 + Math.sin(i * 3 + layer) * 0.08;
      const a: Vec3 = layer % 2 ? [-span, y, offset] : [offset, y, -span];
      const b: Vec3 = layer % 2 ? [span, y + 0.035, offset] : [offset, y + 0.035, span];
      p.rod(woods[(layer + i + 4) % woods.length]!, a, b, 0.104);
      const cap: Vec3 = layer % 2 ? [b[0] + 0.023, b[1], b[2]] : [b[0], b[1], b[2] + 0.023];
      p.rod('endgrain', b, cap, 0.091);
    }
  }
  // Irregular seeded limestone ring boulders with varied scales, yaws, tints & flattened undersides flush to terrace.
  const stoneTints: readonly Finish[] = ['stone', 'stoneWarm', 'stonePale'];
  for (let i = 0; i < 16; i++) {
    const h1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const h2 = Math.sin(i * 78.233 + 1.618) * 43758.5453;
    const h3 = Math.sin(i * 39.425 + 7.213) * 43758.5453;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    const a = (i + (r1 - 0.5) * 0.24) * TAU / 16;
    const rx = 0.21 + r1 * 0.14;
    const ry = 0.10 + r2 * 0.075;
    const rz = 0.19 + r3 * 0.12;
    const radX = 1.72 + (r2 - 0.5) * 0.26;
    const radZ = 1.58 + (r3 - 0.5) * 0.24;
    const geo = new THREE.SphereGeometry(1, 9, 6);
    geo.scale(rx, ry, rz);
    const pos = geo.getAttribute('position');
    for (let v = 0; v < pos.count; v++) {
      // Flatten underside flush against the terrace floor so stones never float like eggs.
      const vy = pos.getY(v);
      if (vy < 0) pos.setY(v, Math.max(0, vy * 0.15));
    }
    geo.computeVertexNormals();
    geo.rotateY(r1 * TAU);
    geo.translate(Math.cos(a) * radX, 0.005, Math.sin(a) * radZ);
    p.add(stoneTints[i % stoneTints.length]!, geo);
  }
  return p.finish('Cedarwood pyre');
}

type Causeway = NonNullable<typeof SITE.causeway>;
const BRIDGE = SITE.causeway!;
const bridgeY = (bridge: Causeway, x: number) => lerp(bridge.y0, bridge.y1, (x - bridge.x0) / (bridge.x1 - bridge.x0));
const terrainY = (x: number, z: number) => terrainHeightAt(x * AMAH, z * AMAH) / AMAH;

/** Build a subtle procedural Jerusalem ashlar limestone texture (staggered courses + warm stone variation). */
function makeAshlarTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 256, h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#9a876c';
  ctx.fillRect(0, 0, w, h);
  const rows = 8;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    const cols = 4;
    const colW = w / cols;
    for (let c = -1; c <= cols; c++) {
      const seed = Math.sin((r * 13.7 + c * 29.3) * 1.13) * 0.5 + 0.5;
      const lum = Math.round(196 + seed * 32);
      const red = Math.min(242, lum + 12);
      const grn = Math.min(226, lum - 2);
      const blu = Math.min(198, lum - 28);
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
      // Subtle chiselled margin highlight along top edge of each ashlar course
      ctx.fillStyle = 'rgba(255,248,232,0.22)';
      ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, 3);
      // Soft recessed shadow along lower edge
      ctx.fillStyle = 'rgba(72,56,38,0.16)';
      ctx.fillRect(c * colW + offset + 3, r * rowH + rowH - 5, colW - 6, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Generate world-scale box-projected UVs so ashlar courses never stretch across extruded arches or parapets. */
function applyBoxUvs(geo: THREE.BufferGeometry, tileMeters = 3.2): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x / tileMeters;
      uvs[i * 2 + 1] = z / tileMeters;
    } else if (nx >= nz) {
      uvs[i * 2] = z / tileMeters;
      uvs[i * 2 + 1] = y / tileMeters;
    } else {
      uvs[i * 2] = x / tileMeters;
      uvs[i * 2 + 1] = y / tileMeters;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/** Build a broad courtyard limestone flagstone texture for horizontal terrace decks (distinct from vertical wall ashlar). */
function makeFlagstoneTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 256, h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#927f66';
  ctx.fillRect(0, 0, w, h);
  const cols = 3, rows = 3;
  const cw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const xShift = (r % 2) * (cw * 0.48);
    for (let c = -1; c <= cols; c++) {
      const seed = Math.sin((r * 21.7 + c * 37.3) * 1.07) * 0.5 + 0.5;
      const lum = Math.round(188 + seed * 28);
      const red = Math.min(234, lum + 10);
      const grn = Math.min(220, lum - 1);
      const blu = Math.min(192, lum - 22);
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(c * cw + xShift + 3, r * rh + 3, cw - 6, rh - 6);
      ctx.fillStyle = 'rgba(255,248,230,0.12)';
      ctx.fillRect(c * cw + xShift + 4, r * rh + 4, cw - 8, 4);
      ctx.fillStyle = 'rgba(65,52,36,0.12)';
      ctx.fillRect(c * cw + xShift + 4, r * rh + rh - 7, cw - 8, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function applyAshlarFinish(group: THREE.Object3D, tileMeters = 3.2, colorMatch?: number): void {
  const ashlarTex = makeAshlarTexture();
  if (!ashlarTex) return;
  let used = false;
  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mat = child.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    if (colorMatch !== undefined && mat.color.getHex() !== colorMatch) return;
    applyBoxUvs(child.geometry, tileMeters);
    mat.map = ashlarTex;
    mat.needsUpdate = true;
    used = true;
  });
  if (!used) ashlarTex.dispose();
}

/** Hollow two-tier bridge with coursed ashlar limestone, parapet coping bevels, and staggered upper openings. */
export function buildCausewayArchProp(bridge: Causeway = BRIDGE): THREE.Group {
  const p = new PropModel();
  const span = bridge.x1 - bridge.x0;
  const bays = Math.max(1, Math.round(span / 24.8));
  const bay = span / bays;
  const r = bay * 0.35;
  const slope = (bridge.y1 - bridge.y0) / span;
  const shear = new THREE.Matrix4().set(1, 0, 0, 0, slope, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  const block = (finish: Finish, x: number, width: number, y0: number, y1: number, z: number, depth: number): void => {
    p.add(finish, new THREE.BoxGeometry(width * AMAH, (y1 - y0) * AMAH, depth * AMAH)
      .translate(x * AMAH, (y0 + y1) * AMAH / 2, z * AMAH).applyMatrix4(shear));
  };
  // Each extruded spandrel is cut open from below between its two legs.
  const arch = (x: number, top: number, a: number, b: number): void => {
    const spring = top - r - 1.7;
    const angle = (at: number) => Math.acos(THREE.MathUtils.clamp((at - x) / r, -1, 1));
    const shape = new THREE.Shape();
    shape.moveTo(a * AMAH, spring * AMAH);
    for (let i = 0; i <= 16; i++) {
      const t = lerp(angle(a), angle(b), i / 16);
      shape.lineTo((x + Math.cos(t) * r) * AMAH, (spring + Math.sin(t) * r) * AMAH);
    }
    shape.lineTo(b * AMAH, spring * AMAH);
    shape.lineTo(b * AMAH, top * AMAH);
    shape.lineTo(a * AMAH, top * AMAH);
    shape.closePath();
    p.add('stone', new THREE.ExtrudeGeometry(shape, { depth: 12 * AMAH, bevelEnabled: false })
      .translate(0, 0, -6 * AMAH).applyMatrix4(shear));
    // Projecting springline impost moulding flanking each arch pier
    const pierW = (b - a) - 2 * r;
    if (pierW > 0.5) {
      block('marble', a + pierW * 0.25, pierW * 0.5 + 0.35, spring - 0.38, spring + 0.08, 0, 12.55);
      block('marble', b - pierW * 0.25, pierW * 0.5 + 0.35, spring - 0.38, spring + 0.08, 0, 12.55);
    }
  };
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * bay;
    arch(x, -0.5, x - bay / 2, x + bay / 2);
    const ground = Math.min(...[-6, 0, 6].map(z => terrainY(bridge.x0 + x, bridge.z + z))) - bridgeY(bridge, bridge.x0 + x);
    if (ground < -20 - r - 1.7) block('stone', x, bay - 2 * r, ground - 3, -20 - r - 1.7, 0, 12);
  }
  for (let i = 0; i <= bays; i++) {
    const x = i * bay;
    arch(x, -20, Math.max(0, x - bay / 2), Math.min(span, x + bay / 2));
    const width = bay - 2 * r;
    if (i > 0 && i < bays) block('stone', x, width, -20, -0.5 - r - 1.7, 0, 12);
    else block('stone', x + (i === 0 ? width / 4 : -width / 4), width / 2, -20, -0.5 - r - 1.7, 0, 12);
  }
  // Deck cornice & dressed stone parapet walls with stepped beveled coping capstones
  block('marble', span / 2, span, -0.62, 0, 0, 12.65);
  for (const side of SIGNS) {
    block('stone', span / 2, span, 0, 1.04, side * 5.84, 0.52);
    block('marble', span / 2, span + 0.1, 1.04, 1.24, side * 5.84, 0.72);
    block('marble', span / 2, span + 0.08, 1.24, 1.34, side * 5.84, 0.52);
    // Low stone buttress pilasters along the outer parapet faces aligned with upper piers
    for (let i = 0; i <= bays; i++) {
      block('stone', i * bay, 1.25, -0.55, 1.24, side * 6.08, 0.24);
    }
  }
  const group = p.finish('Kidron arches upon arches');
  applyAshlarFinish(group, 3.2, finishes.stone[0]);
  return group;
}

class Staging {
  private readonly owned: THREE.Object3D[] = [];
  private readonly ticks: Tick[] = [];
  private readonly cleaners: (() => void)[] = [];

  constructor(readonly host: StoryStageLaterHost) {}

  /** With `land`, a group of `surveyed`, the object stands in there. The land releases it with all the rest. */
  put<T extends THREE.Object3D>(object: T, [x, y, z]: Vec3, yaw = 0, land?: THREE.Group): T {
    if (land) {
      object.position.set(x * AMAH, y * AMAH, z * AMAH);
      object.rotation.y = yaw;
      land.add(object);
      return object;
    }
    this.owned.push(object);
    this.host.putObj(object, x, z, yaw, y);
    return object;
  }

  /**
   * Ground outside of Har HaBayis. The story takes the scale of the Temple when the visitor chooses a longer amah, but the
   * hills and the walls of the city keep their size. The world matrix of this group stays the identity whatever the scale of
   * the story, so an amah inside of it is always `AMAH` metres and what stands on the hills stays on them.
   */
  surveyed(name: string): THREE.Group {
    const land = new THREE.Group();
    land.name = name;
    land.matrixWorldAutoUpdate = false;
    return this.put(land, [0, 0, 0]);
  }

  grip<T extends THREE.Object3D>(object: T, palm: THREE.Object3D): T {
    this.owned.push(object);
    palm.add(object);
    return object;
  }

  actor(role: Role, [x, y, z]: Vec3, [lookX, lookZ]: readonly [number, number], action: Action, label?: BilingualText, labelYOffsetM?: number): DetailedHumanRig {
    return this.host.place(role, x, z, lookX, lookZ, action, { label, labelYOffsetM, fixedY: y });
  }

  walk(role: Role, from: Vec3, to: Vec3, seconds: number, floor: (x: number, z: number) => number = () => from[1],
    label?: BilingualText, labelYOffsetM?: number): DetailedHumanRig {
    const a = this.host.place(role, from[0], from[2], to[0], to[2], 'walk', {
      label, labelYOffsetM, fixedY: from[1], walkTo: [to[0], to[2]], walkDur: seconds,
    });
    this.animate(() => { a.root.position.y = AMAH * floor(a.root.position.x / AMAH, a.root.position.z / AMAH); });
    return a;
  }

  animate(tick: Tick): void { this.ticks.push(tick); }

  cleanup(fn: () => void): void { this.cleaners.push(fn); }

  figure(dress: DetailedDress, at: Vec3, yaw: number): DetailedHumanRig {
    const bank = getSharedHumanAssetBank();
    const rig = buildDetailedHuman(bank, dress);
    rig.root.userData.storyActor = { role: dress, action: 'idle' };
    this.host.putObj(rig.root, at[0], at[2], yaw, at[1]);
    this.cleaners.push(() => {
      rig.root.removeFromParent();
      rig.skeleton?.dispose();
      bank.dispose();
    });
    return rig;
  }

  connect(): void {
    this.host.onDispose(() => this.dispose());
    const update: Tick = (elapsed, sceneElapsed) => {
      for (const tick of this.ticks) tick(elapsed, sceneElapsed);
    };
    update(0, 0);
    this.host.onFrame(update);
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    // Actors reparented into a `surveyed()` group belong to the shared human asset bank (`storyStage.ts`),
    // NOT to `this.owned`: skip their subtrees so shared human geometries/materials/textures are never disposed.
    // Owned props attached to actors via `stage.grip()` are tracked separately in `this.owned` and disposed directly.
    const visitOwned = (node: THREE.Object3D, isRoot: boolean): void => {
      if (!isRoot && node.userData?.storyActor) return;
      if (node instanceof THREE.Mesh && !(node instanceof THREE.SkinnedMesh)) {
        if (node instanceof THREE.BatchedMesh) node.dispose();
        else geometries.add(node.geometry);
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) materials.add(mat);
        if (node instanceof THREE.InstancedMesh) node.dispose();
      }
      for (let i = 0; i < node.children.length; i++) visitOwned(node.children[i]!, false);
    };
    for (const object of this.owned) {
      visitOwned(object, true);
      object.removeFromParent();
    }
    for (const g of geometries) g.dispose();
    const textures = new Set<THREE.Texture>();
    for (const m of materials) {
      if (m instanceof THREE.MeshBasicMaterial && m.alphaMap) textures.add(m.alphaMap);
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.map) textures.add(m.map);
        if (m.normalMap) textures.add(m.normalMap);
        if (m.bumpMap) textures.add(m.bumpMap);
      }
      m.dispose();
    }
    for (const tex of textures) tex.dispose();
    for (const clear of this.cleaners) clear();
    this.owned.length = 0;
    this.ticks.length = 0;
    this.cleaners.length = 0;
  }
}

function leftPalm(rig: DetailedHumanRig): THREE.Group {
  const palm = new THREE.Group();
  palm.position.copy(rig.handHold.position);
  rig.leftForearm.add(palm);
  return palm;
}

type CrowdDress = 'elder' | 'herodian' | 'woman_sheni' | 'child_sheni' | 'modern_frum' | 'woman_modern' | 'child_modern' | 'returning_exile' | 'rishon_elder';
type CrowdSpot = { at: Vec3; yaw: number; width?: number; scale?: number; variant?: number };
const crowdDress: Record<CrowdDress, DetailedDress> = {
  elder: 'tanna_sage',
  herodian: 'civilian_sheni',
  woman_sheni: 'woman_sheni',
  child_sheni: 'child_sheni',
  modern_frum: 'civilian_shlishi_frum',
  woman_modern: 'woman_modern',
  child_modern: 'child_modern',
  returning_exile: 'civilian_ezra',
  rishon_elder: 'civilian_rishon',
};

/** Bake the shared skinned human into reusable instanced poses. Normals follow the same bones. */
function bakePose(mesh: THREE.SkinnedMesh): { position: THREE.BufferAttribute; normal: THREE.BufferAttribute } {
  mesh.updateWorldMatrix(true, false);
  mesh.skeleton.update();
  const { position, normal } = mesh.geometry.attributes;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const positions = new Float32Array(position.count * 3);
  const normals = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i).add(p);
    mesh.applyBoneTransform(i, p).toArray(positions, i * 3);
    mesh.applyBoneTransform(i, n).sub(p).normalize().toArray(normals, i * 3);
  }
  return { position: new THREE.BufferAttribute(positions, 3), normal: new THREE.BufferAttribute(normals, 3) };
}

function poseCrowd(rig: DetailedHumanRig, seated: boolean, raised: boolean): void {
  rig.torso.rotation.x = seated ? 0.06 : 0;
  rig.head.rotation.x = seated ? 0.08 : 0.024;
  rig.leftArm.rotation.set(raised ? -2.35 : seated ? 0.06 : -0.17, 0, raised ? 0.37 : seated ? 0.08 : 0.12);
  rig.rightArm.rotation.set(raised ? -2.16 : seated ? 0.05 : -0.24, 0, raised ? -0.34 : seated ? -0.08 : -0.12);
  rig.leftForearm.rotation.set(raised ? -0.25 : seated ? -1.18 : -0.12, 0, !raised && seated ? -0.22 : 0);
  rig.rightForearm.rotation.set(raised ? -0.42 : seated ? -1.16 : -0.23, 0, !raised && seated ? 0.22 : 0);
  rig.root.updateMatrixWorld(true);
}

function crowd(stage: Staging, dress: CrowdDress, spots: CrowdSpot[], seated = false, wave = false, waveStart = 0.65): void {
  const variants = new Map<number, CrowdSpot[]>();
  for (const spot of spots) {
    const variant = spot.variant ?? 0;
    const sameDress = variants.get(variant);
    if (sameDress) sameDress.push(spot);
    else variants.set(variant, [spot]);
  }
  const bank = getSharedHumanAssetBank();
  try {
    for (const [variant, batch] of variants) {
      const rig = buildDetailedHuman(bank, crowdDress[dress], {
        seed: variant, seated, beardShade: dress === 'elder' || (dress === 'rishon_elder' && variant % 2 === 0) ? 'grey' : variant % 2 ? 'brown' : 'dark',
        modernStyle: MODERN_STYLES[variant % MODERN_STYLES.length],
      });
      for (const child of rig.root.children) {
        if (!(child instanceof THREE.SkinnedMesh)) continue;
        poseCrowd(rig, seated, false);
        const geometry = child.geometry.clone();
        const rest = bakePose(child);
        geometry.setAttribute('position', rest.position);
        geometry.setAttribute('normal', rest.normal);
        geometry.deleteAttribute('skinIndex');
        geometry.deleteAttribute('skinWeight');
        if (wave) {
          poseCrowd(rig, seated, true);
          const raised = bakePose(child);
          geometry.morphAttributes.position = [raised.position];
          geometry.morphAttributes.normal = [raised.normal];
        }
        geometry.computeBoundingSphere();
        const material = child.material === bank.goldMat ? standard(0xffffff, 0.27, 0.73, true) : standard(0xffffff, 0.86, 0.03, true);
        const inst = new THREE.InstancedMesh(geometry, material, batch.length);
        inst.name = dress === 'elder' ? 'Seated elders' : `Crowd: ${dress}`;
        inst.userData.storyActor = { role: crowdDress[dress], action: seated ? 'seated_watch' : 'idle' };
        const transform = new THREE.Object3D();
        // One shared pose per crowd section, distributed by row as a wave of raised arms.
        // Dress variety for woman_modern comes from WOMAN_MODERN_PALETTES per variant without tinting faces/hair.
        const pose = new THREE.Mesh(geometry, material);
        batch.forEach(({ at, yaw, scale = 1, width = 1 }, i) => {
          transform.position.copy(world(at));
          transform.rotation.y = yaw;
          transform.scale.set(scale * width, scale, scale);
          transform.updateMatrix();
          inst.setMatrixAt(i, transform.matrix);
          if (wave) inst.setMorphAt(i, pose);
        });
        stage.put(inst, [0, 0, 0]);
        if (wave) {
          stage.animate((elapsed, time) => {
            batch.forEach((spot, i) => {
              pose.morphTargetInfluences![0] = ease((time - waveStart - (Math.abs(spot.at[0]) % 4 + i % 5) * 0.1) * 1.3)
                * (0.72 + 0.28 * Math.sin(elapsed * 2.4 - spot.at[2] * 0.14));
              inst.setMorphAt(i, pose);
            });
            inst.morphTexture!.needsUpdate = true;
          });
        }
      }
      rig.skeleton?.dispose();
    }
  } finally {
    bank.dispose();
  }
}

const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

function setWorldPosition(object: THREE.Object3D, position: THREE.Vector3): void {
  object.position.copy(position);
  object.parent?.worldToLocal(object.position);
}

function playTrumpet(): THREE.Group {
  const p = new PropModel();
  // The right hand grips the shaft, just forward of the mouthpiece.
  p.rod('silver', [0, -0.12, -0.015], [0, 0.38, 0.04], 0.013, 0.026);
  p.rod('silver', [0, 0.38, 0.04], [0, 0.50, 0.056], 0.025, 0.084);
  p.add('silver', new THREE.TorusGeometry(0.079, 0.008, 6, 14).rotateX(Math.PI / 2).translate(0, 0.50, 0.056));
  return p.finish('Hammered silver trumpet');
}

function playLyre(): THREE.Group {
  const p = new PropModel();
  p.oval('cedar', [0.26, 0.135, 0.064], [0, -0.04, 0.02]);
  for (const s of SIGNS) {
    p.rod('cedar', [s * 0.15, 0, 0.02], [s * 0.25, 0.43, 0.02], 0.027, 0.019);
    p.oval('relief', [0.052, 0.040, 0.041], [s * 0.25, 0.43, 0.02]);
  }
  p.rod('cedar', [-0.25, 0.40, 0.02], [0.25, 0.40, 0.02], 0.025);
  for (let i = -3; i <= 3; i++) p.rod('gold', [i * 0.041, 0, 0.077], [i * 0.055, 0.40, 0.047], 0.0028);
  return p.finish('Seven-string cedar lyre');
}

function musicOnSteps(stage: Staging, role: 'kohen_white' | 'levi_choir', mixed: boolean): void {
  const gateX = SHENI.nashim.x0;
  // The rim is 0.05 amah proud of the cylinder. The actors stand just inside
  // that rim, with the staircase dropping away in front of them to the east.
  if (mixed) {
    // Levi'im play lyres, harps, and bronze cymbals on symmetric Step-5 angles clear of the axial doorway.
    for (const [j, angle] of [-68, -44, -22, 22, 44, 68].entries()) {
      const a = THREE.MathUtils.degToRad(angle);
      const r = 6 + 0.5 * (15 - 5) - 0.19;
      const x = gateX + r * Math.cos(a);
      const z = r * Math.sin(a);
      const player = stage.actor('levi_choir', [x, SHENI.levels.nashim + 5 * 0.5, z], [x + 8, z], 'play_harp');
      if (j % 3 === 2) {
        const cymbals = stage.grip(cymbalPair(), player.torso);
        cymbals.position.set(0, 0.31, 0.43);
        const [leftDisc, rightDisc] = cymbals.children;
        stage.animate((elapsed) => {
          const strike = Math.abs(Math.sin(elapsed * 3.1 + j));
          const gap = 0.03 + 0.11 * strike;
          if (leftDisc) leftDisc.position.x = -gap;
          if (rightDisc) rightDisc.position.x = gap;
          player.leftArm.rotation.set(-0.56, 0, 0.12 + 0.14 * strike);
          player.rightArm.rotation.set(-0.56, 0, -0.12 - 0.14 * strike);
          player.leftForearm.rotation.set(-0.92, 0, -0.18);
          player.rightForearm.rotation.set(-0.92, 0, 0.18);
        });
      } else {
        const instrument = stage.grip(j % 3 === 0 ? playLyre() : goldHarp(), leftPalm(player));
        instrument.rotation.x = 1.33;
        stage.animate((elapsed) => {
          player.rightArm.rotation.set(-0.54, 0, 0.25);
          player.rightForearm.rotation.set(-0.98 + 0.08 * Math.sin(elapsed * 4.5 + j), 0, 0.35);
        });
      }
    }
    // Silver Chatzotzros belong strictly to Kohanim (Bamidbar 10:8), flanking the Upper Gate.
    for (const side of SIGNS) {
      const kohen = stage.actor('kohen_white', [gateX + 2.6, NIKANOR_SILL, side * 3.6], [gateX + 12, side * 3.6], 'blow_trumpet');
      const horn = stage.grip(playTrumpet(), kohen.handHold);
      horn.rotation.x = -2.62;
      stage.animate((_, time) => {
        const beat = Math.min(6, Math.floor(time / 1.8));
        const breath = ease((time - beat * 1.8) / 0.18) * (1 - ease((time - beat * 1.8 - 0.82) / 0.38));
        kohen.rightArm.rotation.set(lerp(-1.12, -1.48, breath), 0, -0.22);
        kohen.rightForearm.rotation.set(lerp(-1.05, -1.45, breath), 0, 0.65);
        kohen.leftArm.rotation.set(lerp(-1.18, -1.74, breath), 0, 0);
        kohen.leftForearm.rotation.set(lerp(-0.82, -0.42, breath), 0, -0.40);
      });
    }
    return;
  }
  for (const [tread, angle] of [[5, -68], [5, -42], [5, -20], [5, 0], [5, 20], [5, 42], [5, 68]] as const) {
    const a = THREE.MathUtils.degToRad(angle);
    const r = 6 + 0.5 * (15 - tread) - 0.19;
    const x = gateX + r * Math.cos(a);
    const z = r * Math.sin(a);
    const player = stage.actor(role, [x, SHENI.levels.nashim + tread * 0.5, z], [x + 8, z], 'blow_trumpet');
    const instrument = stage.grip(playTrumpet(), player.handHold);
    instrument.rotation.x = -2.62;
    stage.animate((_, time) => {
      // Seven breaths punctuate the finale without setting an audio clock.
      const beat = Math.min(6, Math.floor(time / 1.8));
      const breath = ease((time - beat * 1.8) / 0.18) * (1 - ease((time - beat * 1.8 - 0.82) / 0.38));
      player.rightArm.rotation.set(lerp(-1.12, -1.48, breath), 0, -0.22);
      player.rightForearm.rotation.set(lerp(-1.05, -1.45, breath), 0, 0.65);
      player.leftArm.rotation.set(lerp(-1.18, -1.74, breath), 0, 0);
      player.leftForearm.rotation.set(lerp(-0.82, -0.42, breath), 0, -0.40);
    });
  }
}

function doorGleam(stage: Staging, leaves: readonly THREE.Group[] | undefined, x: number, y: number): void {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd888, transparent: true, opacity: 0.25,
    depthWrite: false, blending: THREE.AdditiveBlending });
  const gleam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), mat, 14);
  gleam.frustumCulled = false;
  stage.put(gleam, [x, y, 0]);
  const transform = new THREE.Object3D();
  const origin = new THREE.Vector3();
  stage.animate((elapsed) => {
    for (let i = 0; i < 14; i++) {
      const s = i < 7 ? -1 : 1;
      const progress = (elapsed * 0.30 + (i % 7) * 0.13) % 1;
      const y = (1.2 + (i % 7) * 2.75) * AMAH;
      const leaf = leaves?.[i < 7 ? 0 : 1];
      if (leaf) {
        origin.set((progress - 0.5) * 2.0, y, 0.14);
        gleam.worldToLocal(leaf.localToWorld(origin));
        transform.position.copy(origin);
      } else {
        transform.position.set((-3.4 - progress * 4.65) * AMAH, y, s * 4.52 * AMAH);
      }
      const shimmer = Math.sin(progress * Math.PI);
      transform.scale.set(0.26 * shimmer, 0.019 + 0.025 * shimmer, 0.023);
      transform.updateMatrix();
      gleam.setMatrixAt(i, transform.matrix);
    }
    gleam.instanceMatrix.needsUpdate = true;
    mat.opacity = 0.22 + 0.15 * Math.sin(elapsed * 1.9);
  });
}

const HARBOR_SEA_Y = 100;

function nikanorHarbor(stage: Staging): void {
  // Elevated open Mediterranean horizon (48 m, well above far hills) paired with hideTemple: true.
  const seaGeo = new THREE.PlaneGeometry(1800, 1800, 48, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const baseY = new Float32Array(seaGeo.attributes.position.count);
  for (let i = 0; i < baseY.length; i++) baseY[i] = seaGeo.attributes.position.getY(i);
  const seaMat = standard(0x165178, 0.24, 0.12);
  const sea = stage.put(new THREE.Mesh(seaGeo, seaMat), [0, HARBOR_SEA_Y, 0]);
  sea.name = 'Mediterranean sea';

  // Stone Akko harbor quay rising north-west of the ship with grounded ashlar substructure, bollards, rope, and amphorae.
  const quay = new PropModel();
  quay.box('stone', [28, 3.6, 12], [0, -0.55, 0]);
  quay.box('stonePale', [28.2, 0.24, 12.2], [0, 1.32, 0]);
  for (let i = -3; i <= 3; i++) quay.box('stoneWarm', [0.55, 0.55, 0.55], [i * 3.8, 1.68, 5.4]);
  for (const bx of [-7.5, 4.5]) {
    quay.add('cedar', new THREE.CylinderGeometry(0.24, 0.27, 0.85, 10).translate(bx, 1.82, 4.9));
    quay.add('cord', new THREE.TorusGeometry(0.28, 0.045, 6, 14).rotateX(Math.PI / 2).translate(bx, 1.62, 4.9));
  }
  for (const [ax, az] of [[-1.5, 2.5], [-0.4, 2.9], [0.6, 2.4]]) {
    quay.add('clay', new THREE.LatheGeometry([
      [0, 0], [0.14, 0.04], [0.24, 0.34], [0.14, 0.62], [0.10, 0.72], [0.14, 0.78], [0.09, 0.78],
    ].map(([r, y]) => new THREE.Vector2(r, y)), 12).translate(ax, 1.44, az));
  }
  stage.put(quay.finish('Akko stone harbor quay'), [-10, HARBOR_SEA_Y, -21], 0.14);
  for (const [dx, dz, tint] of [[-14, -18.5, 0xcabca4], [-6, -19.2, 0xb2bcc4]] as const) {
    const dockhand = stage.actor('pilgrim_herodian', [dx, HARBOR_SEA_Y + 3.0, dz], [2, 2], 'idle');
    tintActorGarment(stage, dockhand, tint);
  }

  // Pitching wooden Mediterranean merchant vessel carrying one Corinthian bronze door leaf on deck.
  const ship = new THREE.Group();
  ship.name = 'Merchant ship from Alexandria';
  const hull = new PropModel();
  // Keel & curved planked hull sides
  hull.box('bark', [11.6, 0.55, 0.55], [0, -0.75, 0]);
  hull.add('cedar', new THREE.BoxGeometry(11.0, 1.9, 3.8).translate(0, 0.35, 0));
  for (const s of SIGNS) {
    hull.rod('bark', [s * 5.2, -0.65, 0], [s * 6.9, 1.85, 0], 0.24, 0.14);
    hull.box('cedar', [11.2, 0.52, 0.22], [0, 1.48, s * 1.96]);
    hull.box('endgrain', [11.3, 0.14, 0.28], [0, 1.76, s * 1.96]);
    for (let i = -2; i <= 2; i++) hull.box('bark', [0.22, 0.7, 0.12], [i * 2.1, 1.45, s * 1.82]);
  }
  hull.box('endgrain', [10.6, 0.16, 3.55], [0, 1.24, 0]);
  // Mast, yardarm, billowing linen sail & aft steering oar
  hull.rod('cedar', [-0.4, 1.25, 0], [-0.4, 9.2, 0], 0.22, 0.13);
  hull.rod('cedar', [-0.25, 7.6, -3.4], [-0.25, 7.6, 3.4], 0.10, 0.08);
  hull.add('linen', new THREE.CylinderGeometry(3.2, 3.2, 5.2, 12, 1, false, -0.58, 1.16)
    .rotateY(Math.PI / 2).scale(0.32, 1, 1).translate(0.9, 4.9, 0));
  hull.rod('bark', [-5.3, 1.3, 1.85], [-7.4, -0.5, 2.35], 0.09, 0.06);
  for (const s of SIGNS) hull.rod('cord', [-0.4, 8.8, 0], [5.8, 1.8, s * 1.4], 0.025);
  for (const s of SIGNS) hull.rod('cord', [-0.4, 8.8, 0], [-5.2, 1.7, s * 1.6], 0.025);
  ship.add(hull.finish('Alexandrian merchant vessel'));

  // Mooring line from bow to quay bollard
  ship.updateMatrixWorld(true);
  stage.put(ship, [0, HARBOR_SEA_Y, 0], 0.22);

  // First Corinthian bronze door resting diagonally on the ship deck, guarded by Nikanor clinging to it.
  const deckDoor = buildBronzeDoorLeafProp(4.0, 13.0);
  deckDoor.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0),
  ));
  deckDoor.position.set(-2.9, 1.48, 0.35);
  ship.add(deckDoor);

  const nikanor = stage.actor('pilgrim_herodian', [-0.4, HARBOR_SEA_Y + 2.9, 1.2], [6, 8], 'idle',
    { en: 'Nikanor · “Throw me in with it!”', he: 'ניקנור · ״הטילוני עמה!״' });
  tintActorGarment(stage, nikanor, 0xc8b290);
  const nikanorLocal = new THREE.Vector3(-0.2, 1.32, 1.05);
  const nikanorLocalQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.35);

  const sailors: { rig: DetailedHumanRig; localPos: THREE.Vector3; localQ: THREE.Quaternion }[] = [];
  for (const [idx, [sx, sz, tint]] of [[2.8, -0.9, 0x9aa8b4], [3.6, 0.9, 0xbab0a0], [-3.8, -0.6, 0xa89b88]].entries()) {
    const sailor = stage.actor('pilgrim_herodian', [0, HARBOR_SEA_Y + 2.9, 0], [5, 0], 'idle');
    tintActorGarment(stage, sailor, tint);
    sailors.push({
      rig: sailor,
      localPos: new THREE.Vector3(sx, 1.32, sz),
      localQ: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), idx === 2 ? 1.1 : -1.2),
    });
  }
  const deckPos = new THREE.Vector3();
  const shipQ = new THREE.Quaternion();

  // Second Corinthian bronze door leaf rising miraculously beneath the hull beside the ship.
  const risingDoor = stage.put(buildBronzeDoorLeafProp(4.2, 13.5), [5.8, HARBOR_SEA_Y - 7.8, 6.2], -0.42);
  const foamRingGeo = new THREE.TorusGeometry(2.1, 0.14, 6, 32).rotateX(Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.68, depthWrite: false });
  const foamRings = [0, 1, 2].map(() => stage.put(new THREE.Mesh(foamRingGeo, foamMat), [5.8, HARBOR_SEA_Y + 0.12, 6.2]));

  // Storm rain sheets calming between t = 4.5..7.5 s as the sea subsides.
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xd0e8ff, transparent: true, opacity: 0.56, depthWrite: false });
  const rain = stage.put(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.006, 0.95, 4), rainMat, 360),
    [2, HARBOR_SEA_Y, 2]);
  rain.frustumCulled = false;
  rain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose = new THREE.Object3D();

  stage.animate((elapsed, time) => {
    const calm = ease((time - 4.5) / 3.0);
    const storm = 1 - calm * 0.82;
    ship.rotation.z = Math.sin(elapsed * 1.4) * 0.085 * storm;
    ship.rotation.x = Math.cos(elapsed * 1.1) * 0.055 * storm;
    ship.position.y = HARBOR_SEA_Y * AMAH + Math.sin(elapsed * 1.55) * 0.42 * storm;
    ship.updateMatrixWorld(true);
    ship.getWorldQuaternion(shipQ);
    deckPos.copy(nikanorLocal);
    ship.localToWorld(deckPos);
    nikanor.root.position.copy(deckPos);
    nikanor.root.quaternion.copy(shipQ).multiply(nikanorLocalQ);

    const pos = seaGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i);
      const wave = (Math.sin(vx * 0.08 + elapsed * 1.9) * 0.42 + Math.cos(vz * 0.11 + elapsed * 1.4) * 0.30) * storm;
      pos.setY(i, baseY[i]! + wave);
    }
    pos.needsUpdate = true;
    seaGeo.computeVertexNormals();

    nikanor.torso.rotation.x = 0.28 + 0.04 * Math.sin(elapsed * 2.2);
    nikanor.leftArm.rotation.set(-1.12, 0, 0.16);
    nikanor.rightArm.rotation.set(-1.12, 0, -0.16);
    nikanor.leftForearm.rotation.x = nikanor.rightForearm.rotation.x = -0.68;
    for (const [i, { rig: sailor, localPos, localQ }] of sailors.entries()) {
      deckPos.copy(localPos);
      ship.localToWorld(deckPos);
      sailor.root.position.copy(deckPos);
      sailor.root.quaternion.copy(shipQ).multiply(localQ);
      sailor.torso.rotation.x = 0.18 + 0.05 * Math.sin(elapsed * 2.0 + i);
      sailor.rightArm.rotation.x = -0.82 + 0.18 * Math.sin(elapsed * 2.6 + i);
      sailor.leftArm.rotation.x = -0.64;
    }

    // Partially breaching at t = 0 so still frames read immediately, lifting proudly as the storm calms.
    const rise = ease((time - 0.6) / 7.2);
    risingDoor.position.y = (HARBOR_SEA_Y - 7.8 + rise * 6.8) * AMAH;
    risingDoor.rotation.z = Math.sin(elapsed * 1.2) * 0.04 * (1 - rise * 0.6);

    foamRings.forEach((ring, i) => {
      const u = (elapsed * 0.42 + i / 3) % 1;
      ring.scale.setScalar(0.65 + u * 1.65);
      ring.position.y = (HARBOR_SEA_Y + 0.16) * AMAH;
    });
    foamMat.opacity = (0.72 - calm * 0.28);

    rainMat.opacity = 0.56 * (1 - calm * 0.92);
    pose.rotation.z = 0.28 * storm;
    for (let i = 0; i < rain.count; i++) {
      const ry = 18 * (1 - (i * 0.618034 + elapsed * 1.45) % 1);
      pose.position.set(34 * ((i * 0.75488) % 1) - 17 + (9 - ry) * 0.28, ry, 28 * ((i * 0.41421) % 1) - 14);
      pose.updateMatrix();
      rain.setMatrixAt(i, pose.matrix);
    }
    rain.instanceMatrix.needsUpdate = true;
  });
}

function rope(stage: Staging): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 7), standard(0xc4a16d, 0.97, 0));
  return stage.put(mesh, [0, 0, 0]);
}

const MOURNING_DYES: readonly (readonly [number, number, number])[] = [
  [0.52, 0.50, 0.48], // ash grey
  [0.42, 0.46, 0.52], // slate blue-grey
  [0.46, 0.37, 0.30], // dark umber
  [0.48, 0.50, 0.40], // muted olive
  [0.68, 0.63, 0.55], // dusty cream-taupe
  [0.34, 0.33, 0.32], // charcoal
  [0.60, 0.55, 0.46], // weathered flax
  [0.44, 0.40, 0.36], // warm peat
];

/** Remap garment & crimson/argaman-panel vertex colors on cloned mourning rigs so rows read as varied ash/umber wool (disposed on teardown). */
function dyeMourningGarment(stage: Staging, rig: DetailedHumanRig, idx: number): void {
  const tint = MOURNING_DYES[idx % MOURNING_DYES.length]!;
  const bank = getSharedHumanAssetBank();
  stage.cleanup(() => bank.dispose());
  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh) || obj.material !== bank.clothMat) return;
    const colorAttr = obj.geometry.getAttribute('color');
    if (!colorAttr) return;
    const cloned = obj.geometry.clone();
    const c = cloned.getAttribute('color') as THREE.BufferAttribute;
    for (let k = 0; k < c.count; k++) {
      const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
      // Remap shaded ROYAL_CRIMSON/ARGAMAN/TOLAAS panels, cream/linen robes, and bright OCHRE turbans/trim into muted mourning wool.
      const isCrimsonOrArgaman = r > 0.05 && r - g > 0.04 && r > g * 1.8;
      const isOchreOrGold = r > 0.28 && g > 0.14 && g < 0.42 && b < 0.18 && r > g * 1.25;
      const isCreamRobe = r > 0.30 && g > 0.26 && b > 0.18;
      if (isCrimsonOrArgaman) {
        const lum = Math.max(0.45, Math.min(1.0, 0.30 * r + 0.58 * g + 0.12 * b));
        c.setXYZ(k, lum * tint[0] * 0.92, lum * tint[1] * 0.92, lum * tint[2] * 0.92);
      } else if (isOchreOrGold) {
        const lum = Math.max(0.45, Math.min(0.95, 0.30 * r + 0.58 * g + 0.12 * b));
        c.setXYZ(k, lum * (tint[0] * 0.65 + 0.36 * 0.35), lum * (tint[1] * 0.65 + 0.34 * 0.35), lum * (tint[2] * 0.65 + 0.30 * 0.35));
      } else if (isCreamRobe) {
        const lum = Math.max(0.55, Math.min(1.02, 0.30 * r + 0.58 * g + 0.12 * b));
        const mr = tint[0] * 0.58 + 0.72 * 0.42;
        const mg = tint[1] * 0.58 + 0.68 * 0.42;
        const mb = tint[2] * 0.58 + 0.60 * 0.42;
        c.setXYZ(k, lum * mr, lum * mg, lum * mb);
      }
    }
    c.needsUpdate = true;
    stage.cleanup(() => cloned.dispose());
    obj.geometry = cloned;
  });
}
const DEFENDER_TUNICS = [0xe0d8c8, 0xc6beb0, 0xb4bec8, 0xd4be9c, 0xc0baa8, 0xd0c2b2, 0xbab8aa, 0xd8cab4] as const;

/** Safely tint only a rig's cloth vertices (`aSurf < 0.1`), never skin, faces, hair, beards, or dyed stripes. */
const safeClothDyeCache = new WeakMap<Staging, Map<string, THREE.BufferGeometry>>();
function tintActorGarment(stage: Staging, rig: DetailedHumanRig, tintHex: number): void {
  let cache = safeClothDyeCache.get(stage);
  if (!cache) {
    cache = new Map();
    safeClothDyeCache.set(stage, cache);
  }
  const bank = getSharedHumanAssetBank();
  stage.cleanup(() => bank.dispose());
  applySafeClothTint(rig.root, bank.clothMat, tintHex, cache, (geo) => stage.cleanup(() => geo.dispose()), 'multiply');
}

function nikanorHoist(stage: Staging): void {
  // Hide static open Corinthian bronze Nikanor door leaves and step musicians while hoisting the animated leaves.
  stage.host.hideByName?.('sheni_nikanor_open_leaves');
  hideStepMusicians(stage);
  // Nudge gantry +0.6 amos east so the right beam clears the top-step Levi'im.
  const x = SHENI.nashim.x0 + 3.15;
  const hoist = stage.put(buildTimberHoistProp(), [x, SHENI.levels.yisrael, 0]);
  const crew = SIGNS.map((s, i) => {
    const worker = stage.actor('pilgrim_herodian', [x + 1.7, SHENI.levels.yisrael, s * 2.6], [x, s * 2.4], 'idle');
    tintActorGarment(stage, worker, DEFENDER_TUNICS[i % DEFENDER_TUNICS.length]!);
    return worker;
  });
  const leafTop = new THREE.Vector3();
  const pulley = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const drawRope = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void => {
    setWorldPosition(mesh, from.clone().lerp(to, 0.5));
    mesh.scale.y = from.distanceTo(to);
    mesh.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
  };
  const leaves = SIGNS.map((side, i) => {
    const z = side * 2.48;
    const leaf = stage.put(buildBronzeDoorLeafProp(), [x - 0.9, NIKANOR_SILL, z], Math.PI / 2);
    const lift = rope(stage);
    const pull = rope(stage);
    const worker = crew[i]!;
    stage.animate((elapsed, time) => {
      const raise = ease((time - 0.4) / 4.8);
      const lower = ease((time - 5.4) / 2.2);
      const seat = ease((time - 7.6) / 2.2);
      // Lower to lintel clearance before sliding the bronze leaf into the jamb.
      leaf.position.set(lerp(x - 0.9, SHENI.nashim.x0 - 0.35, seat) * AMAH,
        (NIKANOR_SILL + raise * 1.25 - lower * 1.25) * AMAH, z * AMAH);
      const heave = Math.sin(elapsed * 3.7);
      worker.rightArm.rotation.x = -0.95 - 0.34 * heave;
      worker.rightForearm.rotation.x = -0.77 + 0.25 * heave;
      worker.leftArm.rotation.x = -0.85 + 0.30 * heave;
      worker.leftForearm.rotation.x = -0.82 - 0.22 * heave;
      worker.handHold.getWorldPosition(hand);
      hoist.localToWorld(pulley.set(-0.35, 24 * AMAH - 0.26, side * 9.6 * AMAH * 0.25));
      leaf.localToWorld(leafTop.set(0, 19.9 * AMAH, 0));
      drawRope(lift, leafTop, pulley);
      drawRope(pull, pulley, hand);
    });
    return leaf;
  });
  doorGleam(stage, leaves, x, NIKANOR_SILL);
}

function nikanorSages(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Sheni', 'silver--1', 'silver-1', 'entry--1', 'entry-1');
  const floor = SHENI.levels.yisrael + 0.04;
  // Spread the four sages east of the bronze door threshold, angled inward toward one another in discussion.
  for (const [x, z, aimX, aimZ] of [[19.2, -3.2, 23.0, -0.4], [20.8, 1.4, 23.4, -0.8], [19.0, 5.2, 22.8, 0.8], [18.8, -5.2, 22.5, -1.0]]) {
    stage.actor('tanna_sage', [x, floor, z], [aimX, aimZ], 'speak_joy');
  }
  doorGleam(stage, undefined, SHENI.nashim.x0, NIKANOR_SILL);
}

function hideStepMusicians(stage: Staging): void {
  const names = [
    'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
    'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
  ];
  stage.host.replaceFixed?.('Bayis Sheni', ...names);
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...names);
}

function nikanorGleam(stage: Staging): void {
  hideStepMusicians(stage);
  doorGleam(stage, undefined, SHENI.nashim.x0, NIKANOR_SILL);
  musicOnSteps(stage, 'levi_choir', true);
}

function gazisAscent(stage: Staging): void {
  // Court #1 meets outside the Soreg (Level 3, sitting permitted).
  // Court #2 meets in Ezras Nashim outside Sha'ar Nikanor (Level 5, sitting permitted — zero sitting in Ezras Yisrael!).
  for (const [cx, cy, cz, lookX, lookZ] of [
    [211, PAVEMENT, -25, 221, -25],
    [58, NASHIM_FLOOR, 16, 48, 16],
  ] as const) {
    const yaw0 = facing(cx, cz, lookX, lookZ);
    const benchP = new PropModel();
    const spots: CrowdSpot[] = [];
    for (const [r, count] of [[6.2, 11], [8.1, 12]] as const) {
      const arc = new THREE.Shape();
      arc.absarc(0, 0, (r + 0.42) * AMAH, -Math.PI * 0.48, Math.PI * 0.48, false);
      arc.absarc(0, 0, (r - 0.42) * AMAH, Math.PI * 0.48, -Math.PI * 0.48, true);
      benchP.add('stone', new THREE.ExtrudeGeometry(arc, { depth: 0.44, bevelEnabled: false, curveSegments: 20 })
        .rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, 0));
      benchP.add('marble', new THREE.ExtrudeGeometry(arc.clone(), { depth: 0.08, bevelEnabled: false, curveSegments: 20 })
        .rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.44, 0));
      for (let i = 0; i < count; i++) {
        const a = lerp(-Math.PI * 0.42, Math.PI * 0.42, i / (count - 1));
        const px = cx - Math.cos(a) * r * Math.sin(yaw0) + Math.sin(a) * r * Math.cos(yaw0);
        const pz = cz - Math.cos(a) * r * Math.cos(yaw0) - Math.sin(a) * r * Math.sin(yaw0);
        spots.push({ at: [px, cy, pz], yaw: facing(px, pz, cx, cz), width: 0.92, variant: i % 3 });
      }
    }
    stage.put(benchP.finish('Court of Twenty-Three stone bench'), [cx, cy, cz], yaw0);
    crowd(stage, 'elder', spots, true);
  }
  const scholar = stage.actor('tanna_sage', [221, PAVEMENT, -22], [211, -25], 'idle',
    { en: 'Visiting scholar', he: 'תלמיד חכם הבא לבקר' });
  const routes: readonly (readonly [Vec3, Vec3])[] = [
    [[221, PAVEMENT, -22], [211, PAVEMENT, -22]],
    [[64, NASHIM_FLOOR, 16], [56, NASHIM_FLOOR, 16]],
    [[15.2, SHENI.levels.yisrael + 0.04, 42], [15.2, SHENI.levels.yisrael + 0.04, GAZIS_Z - 13.7]],
  ];
  stage.animate((elapsed, time) => {
    const segment = Math.min(routes.length - 1, Math.floor(time / 3.5));
    const [from, to] = routes[segment]!;
    const step = Math.min(1, (time - segment * 3.5) / 3.1);
    scholar.root.visible = step < 1 || segment === routes.length - 1;
    scholar.root.position.set(lerp(from[0], to[0], step) * AMAH, from[1] * AMAH, lerp(from[2], to[2], step) * AMAH);
    scholar.root.rotation.y = facing(from[0], from[2], to[0], to[2]);
    const swing = step < 1 ? Math.sin(elapsed * 6.2) * 0.38 : 0;
    scholar.leftLeg.rotation.x = swing;
    scholar.rightLeg.rotation.x = -swing;
    scholar.leftArm.rotation.x = -swing * 0.7;
    scholar.rightArm.rotation.x = swing * 0.7;
  });
}

function documentProp(): THREE.Group {
  const p = new PropModel();
  p.rod('parchment', [-0.15, 0, 0], [0.15, 0, 0], 0.039);
  p.rod('cord', [-0.015, 0, 0], [0.015, 0, 0], 0.043);
  p.oval('wool', [0.023, 0.015, 0.022], [0, 0.042, 0]);
  return p.finish('Sealed written ruling');
}

function writingTableDress(): THREE.Group {
  const p = new PropModel();
  p.box('parchment', [0.39, 0.012, 0.32], [0, 0.007, 0]);
  for (let i = 0; i < 7; i++) p.box('ink', [0.18 + (i % 3) * 0.047, 0.002, 0.006], [0.02, 0.014, -0.105 + i * 0.033]);
  // Inkwell sits on the scribe's RIGHT side (-X when facing south +Z).
  p.oval('ink', [0.048, 0.029, 0.039], [-0.25, 0.029, -0.11]);
  return p.finish('Scribe’s parchment and inkwell');
}

function gazisCourt(stage: Staging, approval: boolean): void {
  stage.put(buildSanhedrinAmphitheaterProp(true), [GAZIS_X, SHENI.levels.kohanim, GAZIS_Z]);
  const elders: CrowdSpot[] = [];
  // Scale 0.82 thigh underside sits 0.526 * 0.82 / AMAH = 0.90 amos above root; lower root onto marble top (rise + 0.20).
  const seat = (angle: number, radius: number, seatTop: number): void => {
    const x = GAZIS_X + Math.cos(angle) * radius;
    const z = GAZIS_Z + Math.sin(angle) * radius;
    elders.push({ at: [x, SHENI.levels.kohanim + seatTop - 0.90, z], yaw: facing(x, z, GAZIS_X, GAZIS_Z - 2), scale: 0.82, variant: elders.length % 4 });
  };
  // Nasi chair seat top sits at 1.25 amos above floor in templeEras.ts gazis().
  seat(Math.PI / 2, 5.34, 1.25);
  for (const { inner, rise, wing } of GAZIS_ROWS) {
    const radius = inner + 0.82;
    const edge = Math.acos((GAZIS_AISLE + 0.42) / radius);
    for (let i = 0; i < wing; i++) {
      // Minimum wing angle 0.24 keeps seated knees strictly inside the Chol half (z >= 67.94 > 67.5).
      const angle = lerp(0.24, edge, i / (wing - 1));
      seat(angle, radius, rise + 0.20);
      seat(Math.PI - angle, radius, rise + 0.20);
    }
  }
  crowd(stage, 'elder', elders, true, approval, approval ? 4.8 : 0.65);

  // Two scribes STANDING inside the Chol half (z = 71.15 >= 67.5; Mishnah Sanhedrin 4:3 "עומדים לפניהם"), zero stools.
  for (const s of SIGNS) {
    const x = GAZIS_X + s * 2.4;
    const sz = GAZIS_Z + 3.65; // z = 71.15 (Chol half, r = 4.38 < 5.10)
    const scribe = stage.actor('pilgrim_herodian', [x, GAZIS_FLOOR, sz], [x, GAZIS_Z + 5.2], 'idle',
      s === -1 ? { en: 'Scribes of the court', he: 'סופרי הדיינים' } : undefined,
      s === -1 ? 1.62 : undefined);
    const desk = new PropModel();
    desk.box('cedar', [0.58, 0.04, 0.42], [0, 0.98, 0]);
    for (const a of SIGNS) for (const b of SIGNS) {
      desk.box('cedar', [0.045, 0.96, 0.045], [a * 0.24, 0.48, b * 0.16]);
    }
    stage.put(desk.finish('Standing scribe desk'), [x, GAZIS_FLOOR, sz + 0.45]);
    stage.put(writingTableDress(), [x, GAZIS_FLOOR + 1.0 / AMAH, sz + 0.45]);
    const p = new PropModel();
    p.rod('cedar', [0, -0.14, 0], [0, 0.075, 0], 0.005);
    const pen = stage.grip(p.finish('Reed pen'), scribe.handHold);
    pen.rotation.x = 0.72;
    stage.animate((elapsed) => {
      scribe.head.rotation.set(0.32, 0, 0);
      scribe.rightArm.rotation.set(-0.62, 0.08 * Math.sin(elapsed * 2.4 + s), -0.05);
      scribe.rightForearm.rotation.set(-0.98, 0.12 * Math.sin(elapsed * 3.8 + s), 0);
    });
  }

  // ALL 24 disciples (3 rows x 8) seated STRICTLY inside the Chol half (z >= 67.55, r_max = 4.84 < 5.10).
  const rowZs = [GAZIS_Z + 0.52, GAZIS_Z + 1.56, GAZIS_Z + 2.60] as const;
  const wingDxs = [0.95, 1.75, 2.55, 3.35] as const;
  const disciples: CrowdSpot[] = [];
  for (const [row, z] of rowZs.entries()) {
    for (const s of SIGNS) for (const [k, dx] of wingDxs.entries()) {
      const x = GAZIS_X + s * dx;
      disciples.push({ at: [x, GAZIS_FLOOR, z], yaw: facing(x, z, GAZIS_X, GAZIS_Z + 5.5), scale: 0.87, variant: (row + k) % 4 });
    }
  }
  {
    const benches = new PropModel();
    const benchTopM = 0.45; // Matches scaled (0.87) seated disciple thigh underside (~0.458 m).
    const baseH = 0.37;
    const capH = benchTopM - baseH;
    const wingLen = (3.35 - 0.95 + 0.72) * AMAH;
    const midDx = (0.95 + 3.35) / 2;
    for (const z of rowZs) {
      const zOff = (z - GAZIS_Z) * AMAH;
      for (const s of SIGNS) {
        const cx = s * midDx * AMAH;
        benches.box('stone', [wingLen, baseH, 0.38], [cx, baseH / 2, zOff]);
        benches.box('marble', [wingLen + 0.06, capH, 0.44], [cx, baseH + capH / 2, zOff]);
      }
    }
    stage.put(benches.finish('Stone benches for seated disciples (Chol half)'), [GAZIS_X, GAZIS_FLOOR, GAZIS_Z]);
  }
  crowd(stage, 'herodian', disciples, true);
  if (approval) {
    // Candidate Kohen enters standing from inner Azarah doorway and stops respectfully north of the Chol dividing line.
    const candidate = stage.walk('kohen_white', [GAZIS_X, GAZIS_FLOOR, GAZIS_Z - 9], [GAZIS_X, GAZIS_FLOOR, GAZIS_Z - 0.5], 4,
      undefined, { en: 'Kohen in white garments', he: 'כהן בבגדי לבן' });
    stage.animate((_, time) => {
      const bow = ease((time - 4.5) / 1.3) * (1 - ease((time - 8) / 1.6));
      candidate.head.rotation.x = 0.34 * bow;
      candidate.torso.rotation.x = 0.19 * bow;
    });
  }
}

/** The stair outside Lishkas HaGazis, as `gazisStairs` in templeEras.ts builds it: a landing 4 amos wide, and 20 steps on each side along the wall. */
const gazisStairTop = (x: number): number =>
  SHENI.levels.kohanim - 0.5 * THREE.MathUtils.clamp(Math.ceil((Math.abs(x - GAZIS_X) - 2) * 2), 0, 20);

function gazisTorah(stage: Staging): void {
  gazisCourt(stage, false);
  // Messengers walk south along the open central Chol aisle (x = ±0.45), sidestep past the Nasi chair, and descend the Chel stairs.
  const landing = GAZIS_Z + 10.4;
  for (const [side, delay] of [[1, 0], [-1, 0.9], [1, 1.8]] as const) {
    const way = [
      [GAZIS_X + side * 0.45, GAZIS_Z + 0.2],
      [GAZIS_X + side * 0.45, GAZIS_Z + 3.6],
      [GAZIS_X + side * 1.55, GAZIS_Z + 4.3],
      [GAZIS_X + side * 1.55, landing],
      [GAZIS_X + side * 12.6, landing],
    ] as const;
    const legs = way.slice(1).map(([bx, bz], i) => Math.hypot(bx - way[i]![0], bz - way[i]![1]));
    const cum = legs.reduce<number[]>((acc, l) => [...acc, (acc.at(-1) ?? 0) + l], []);
    const total = cum.at(-1)!;
    const courier = stage.actor('pilgrim_herodian', [way[0][0], GAZIS_FLOOR, way[0][1]], [way[1][0], way[1][1]], 'walk');
    stage.grip(documentProp(), courier.handHold);
    stage.animate((elapsed, time) => {
      const gone = Math.min(total, Math.max(0, time - delay) * 2.6);
      const leg = Math.min(legs.length - 1, cum.findIndex(c => gone <= c) < 0 ? legs.length - 1 : cum.findIndex(c => gone <= c));
      const prev = leg > 0 ? cum[leg - 1]! : 0;
      const k = legs[leg]! > 0 ? (gone - prev) / legs[leg]! : 1;
      const [a, b] = [way[leg]!, way[leg + 1]!];
      const px = lerp(a[0], b[0], k), pz = lerp(a[1], b[1], k);
      const out = pz > GAZIS_Z + 9;
      courier.root.position.set(px * AMAH, (out ? gazisStairTop(px) : GAZIS_FLOOR) * AMAH, pz * AMAH);
      courier.root.rotation.y = facing(a[0], a[1], b[0], b[1]);
      const walking = time > delay && gone < total;
      const swing = walking ? Math.sin(elapsed * 6.2 + delay) * 0.38 : 0;
      courier.leftLeg.rotation.x = swing;
      courier.rightLeg.rotation.x = -swing;
      courier.leftArm.rotation.x = -swing * 0.7;
      courier.rightArm.rotation.set(-0.55, 0, -0.18);
      courier.rightForearm.rotation.x = -1.45;
    });
  }
  const people: CrowdSpot[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 10; i++) {
    const x = GAZIS_X - 20 + i * 4.5 + row * 0.6;
    const z = 85 + row * 4.6 + Math.sin(i) * 0.7;
    people.push({ at: [x, PAVEMENT, z], yaw: facing(x, z, GAZIS_X, 76), variant: (i + row) % 4 });
  }
  crowd(stage, 'herodian', people);
}

function heiferBody(opts: { calf?: boolean; hideFinish?: Finish; muzzleFinish?: Finish; blemish?: boolean } = {}): { group: THREE.Group; head: THREE.Group; legs: THREE.Group[] } {
  const { calf = false, hideFinish = 'hide', muzzleFinish = 'muzzle', blemish = false } = opts;
  // Organic sculpted matte reddish-chestnut heifer (not a glossy capsule): tapered barrel,
  // deep brisket, muscular haunches/shoulders, contoured legs & fewer draw calls.
  const p = new PropModel();
  const barrelProfile = [
    [0.01, -0.78], [0.21, -0.72], [0.32, -0.52], [0.35, -0.22],
    [0.37, 0.14], [0.38, 0.44], [0.31, 0.66], [0.16, 0.80], [0.01, 0.83],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  p.add(hideFinish, new THREE.LatheGeometry(barrelProfile, 14).rotateX(Math.PI / 2).scale(0.92, 1.06, 1.0).translate(0, 1.03, 0));
  // Shoulder hump & broad chest/brisket + neck rising cleanly into the head
  p.oval(hideFinish, [0.31, 0.37, 0.34], [0, 1.08, 0.44]);
  p.oval(hideFinish, [0.28, 0.32, 0.28], [0, 1.02, -0.44]);
  p.rod(hideFinish, [0, 1.12, 0.48], [0, 1.24, 0.72], 0.22, 0.17);
  p.oval(hideFinish, [0.10, 0.17, 0.20], [0, 0.90, 0.62]); // dewlap
  // Flowing tail with matching tuft
  p.rod(hideFinish, [0, 1.16, -0.70], [0.02, 0.88, -0.84], 0.038, 0.028);
  p.rod(hideFinish, [0.02, 0.88, -0.84], [0.03, 0.60, -0.90], 0.028, 0.018);
  p.oval(muzzleFinish, [0.045, 0.095, 0.042], [0.032, 0.56, -0.91]);
  const group = p.finish(calf ? 'Imperial calf' : 'Red heifer');

  const h = new PropModel();
  // Elongated bovine skull, brow ridge, broad muzzle, dual nostrils & gentle swept ears
  h.oval(hideFinish, [0.175, 0.195, 0.28], [0, -0.08, 0.15]);
  h.oval(hideFinish, [0.135, 0.125, 0.14], [0, -0.14, 0.31]);
  h.oval(muzzleFinish, [0.118, 0.092, 0.11], [0, -0.18, 0.41]);
  for (const s of SIGNS) {
    h.oval(hideFinish, [0.125, 0.038, 0.058], [s * 0.205, 0.012, 0.05]);
    h.oval('ink', [0.017, 0.022, 0.016], [s * 0.146, -0.06, 0.245]);
    // Dual dark bovine nostrils
    h.oval('ink', [0.018, 0.022, 0.014], [s * 0.044, -0.172, 0.506]);
    if (calf) {
      h.rod('horn', [s * 0.095, 0.048, 0.052], [s * 0.125, 0.088, 0.042], 0.022, 0.012);
    } else {
      h.rod('horn', [s * 0.098, 0.052, 0.052], [s * 0.162, 0.138, 0.025], 0.028, 0.020);
      h.rod('horn', [s * 0.162, 0.138, 0.025], [s * 0.208, 0.195, 0.058], 0.019, 0.004);
    }
  }
  if (blemish) {
    // Subtle niv sefasayim upper-lip notch & faint pale dokin film over right eye (Gittin 56a).
    h.oval('lipNick', [0.022, 0.012, 0.018], [0.018, -0.205, 0.514]);
    h.oval('eyeFilm', [0.015, 0.019, 0.012], [-0.153, -0.058, 0.252]);
  }
  const head = h.finish(calf ? 'Imperial calf head' : 'Red heifer head');
  head.position.set(0, 1.24, 0.64);
  group.add(head);

  // Soft ground contact shadow disc beneath the heifer
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x160f0a, transparent: true, opacity: 0.30, depthWrite: false }),
  );
  shadow.scale.set(0.72, 1, 1.28);
  shadow.position.set(0, 0.018, 0.02);
  group.add(shadow);

  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.225, 0.44], [0.225, 0.44], [-0.225, -0.44], [0.225, -0.44]]) {
    const l = new PropModel();
    const hind = z < 0;
    // Upper muscular thigh/forearm tapering into hock/knee, cannon bone, and tapered dark hoof
    l.rod(hideFinish, [0, 0.04, 0], [0, -0.34, hind ? -0.04 : 0.01], hind ? 0.105 : 0.092, 0.058);
    l.rod(hideFinish, [0, -0.34, hind ? -0.04 : 0.01], [0, -0.67, hind ? -0.01 : -0.015], 0.054, 0.042);
    l.rod('hoofDark', [0, -0.66, hind ? -0.005 : -0.005], [0, -0.755, 0.012], 0.044, 0.062);
    const leg = l.finish('Heifer leg');
    leg.position.set(x, 0.76, z);
    group.add(leg);
    legs.push(leg);
  }
  return { group, head, legs };
}

type ProcessionRoute = {
  from: number;
  to: number;
  duration: number;
  floor: (x: number, z: number) => number;
};

function parahProcession(stage: Staging, crossing: ProcessionRoute, departure?: ProcessionRoute): void {
  const first = departure ?? crossing;
  const heifer = heiferBody();
  heifer.group.scale.setScalar(0.92); // 2–3 yr young heifer per Parah 1:1.
  stage.put(heifer.group, [first.from, first.floor(first.from, 0), 0], Math.PI / 2);
  const kohen = stage.actor('kohen_gadol_lavan', [first.from + 4.4, first.floor(first.from + 4.4, 1.6), 1.6], [first.from + 12, 1.6], 'idle',
    label('Kohen Gadol', 'כהן גדול'));
  // Elders walk ahead on foot (Parah 3:7); mes'adim helpers follow behind carrying cedarwood (Parah 3:6; zero yoke, Bamidbar 19:2).
  const eldersAhead = [[7.4, -2.4], [9.2, 2.0], [10.6, -0.4]].map(([dx, z], i) => ({
    dx, z, rig: stage.actor('tanna_sage', [first.from + dx, first.floor(first.from + dx, z), z], [first.from + dx + 1, z], 'idle',
      i === 0 ? label('Elders of Israel', 'זקני ישראל') : undefined),
  }));
  const helpers = [[-5.0, -2.1], [-6.8, 2.2]].map(([dx, z]) => {
    const rig = stage.actor('pilgrim_herodian', [first.from + dx, first.floor(first.from + dx, z), z], [first.from + dx + 1, z], 'idle');
    carryWood(stage, rig);
    return { dx, z, rig };
  });
  stage.animate((elapsed, time) => {
    const offset = departure?.duration ?? 0;
    const inAzarah = departure && time < offset;
    const { from, to, floor, duration } = inAzarah ? departure : crossing;
    const progress = THREE.MathUtils.clamp((inAzarah ? time : time - offset) / duration, 0, 1);
    const x = lerp(from, to, progress);
    setWorldPosition(heifer.group, world([x, floor(x, 0), 0]));
    heifer.head.rotation.set(0.08 * Math.sin(elapsed * 2.7), 0.10 * Math.sin(elapsed * 1.6), 0);
    const speed = (1 - ease((progress - 0.95) / 0.05)) * ease(progress * 17);
    heifer.legs.forEach((leg, i) => { leg.rotation.x = (i === 0 || i === 3 ? 1 : -1) * speed * Math.sin(elapsed * 5) * 0.24; });
    const march = (rig: DetailedHumanRig, dx: number, z: number, phase: number, carryArms = false) => {
      const px = x + dx;
      setWorldPosition(rig.root, world([px, floor(px, z), z]));
      const swing = Math.sin(elapsed * 5.2 + phase) * speed * 0.35;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      if (!carryArms) {
        rig.leftArm.rotation.x = -swing * 0.64;
        rig.rightArm.rotation.x = swing * 0.64;
      }
    };
    march(kohen, 4.4, 1.6, 0);
    eldersAhead.forEach(({ rig, dx, z }, i) => march(rig, dx, z, i * 0.8));
    helpers.forEach(({ rig, dx, z }, i) => march(rig, dx, z, (i + 3) * 0.8, true));
  });
}

function parahHeifer(stage: Staging): void {
  mountTerrace(stage);
  const shushan = HERODIAN_AMOS.shushan[0];
  parahProcession(stage,
    {
      from: shushan - 22, to: shushan - 0.8, duration: 10.6,
      // Honor the 0.09-amah limestone curb across x ∈ [249.1, 250.9].
      floor: (x) => Math.abs(x - 250) <= 0.9 ? 0.09 : x < 250 ? PAVEMENT : x < shushan - 6.4 ? 0.015 : x > shushan + 0.7 ? 0.02 : 0,
    });
}

function mountTerrace(stage: Staging): void {
  if (stage.host.existingParahCauseway) return;
  // This matches the event's deck and pyre datum. The retaining skirt
  // reaches below the valley-facing hillside instead of hanging in midair.
  const [gateX] = templeAmosToWorldMeters(BRIDGE.x0, 0, BRIDGE.z, stage.host.templeScale);
  const bridge = { ...BRIDGE, x0: gateX / AMAH };
  stage.put(buildCausewayArchProp(bridge), [bridge.x0, bridge.y0, bridge.z]);
  const [x, y, z] = SITE.pyre;
  const west = BRIDGE.x1;
  const east = x + 13;
  const bottom = Math.min(...[west, east].flatMap(px => [-14, 0, 16].map(pz => terrainY(px, pz)))) - 2;
  const p = new PropModel();
  p.box('stone', [(east - west) * AMAH, (y - bottom) * AMAH, 30 * AMAH],
    [((west + east) / 2 - x) * AMAH, (bottom - y) * AMAH / 2, AMAH]);
  for (const side of SIGNS) {
    p.box('marble', [(east - west) * AMAH, 0.32, 0.34], [((west + east) / 2 - x) * AMAH, 0.16, (1 + side * 14.8) * AMAH]);
  }
  const terrace = p.finish('Har HaMishchah ritual terrace');
  applyAshlarFinish(terrace, 3.2, finishes.stone[0]);
  // Separate horizontal courtyard flagstone cap slab so wall-course ashlar never runs across the terrace floor.
  const deckGeo = new THREE.PlaneGeometry((east - west) * AMAH, 29.4 * AMAH).rotateX(-Math.PI / 2);
  applyBoxUvs(deckGeo, 4.6);
  const deckMat = standard(0xd8cab2, 0.86, 0);
  const flagstoneTex = makeFlagstoneTexture();
  if (flagstoneTex) deckMat.map = flagstoneTex;
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(((west + east) / 2 - x) * AMAH, 0.008, AMAH);
  terrace.add(deck);
  stage.put(terrace, [x, y, z]);
}

function parahCauseway(stage: Staging): void {
  mountTerrace(stage);
  // Start at BRIDGE.x0 + 13.5 so trailing mes'adim (dx = -6.8) spawn safely east of the x = 282.2 Shushan landing face.
  parahProcession(stage, {
    from: BRIDGE.x0 + 13.5, to: BRIDGE.x0 + 46.6, duration: 11.7,
    floor: (x) => bridgeY(BRIDGE, x),
  });
}

function parahSightline(stage: Staging): void {
  mountTerrace(stage);
  const [x, y] = SITE.pyre;
  // Stage pyre & watching elders beside the Kohen Gadol (west of him so he faces West toward the Sanctuary).
  stage.put(buildParahPyreProp(), [x - 4.5, y, 0]);
  for (const s of SIGNS) stage.actor('tanna_sage', [x + 3.0, y, s * 5.8], [x - 4.5, 0], 'idle');
  const kohen = stage.actor('kohen_gadol_lavan', [x, y, 0], [x - 20, 0], 'idle', label('Kohen Gadol', 'כהן גדול'));
  // Per Mishnah Parah 3:9 / Rambam Parah Adumah 3:2, blood is held directly in the Kohen's bare left palm (no silver vessel).
  const palmPool = new PropModel();
  palmPool.oval('bloodLiquid', [0.036, 0.008, 0.042], [0, 0.004, 0.01]);
  const pool = stage.grip(palmPool.finish('Blood in bare left palm'), leftPalm(kohen));
  pool.rotation.x = 1.53;

  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.021, 6, 5),
    new THREE.MeshBasicMaterial({ color: 0x9f2820 }), 7);
  drops.frustumCulled = false;
  stage.put(drops, [x, y, 0]);
  const palm = new THREE.Vector3();
  const transform = new THREE.Object3D();
  stage.animate((_, time) => {
    const pulse = (time - 1.2) / 1.52;
    const fraction = pulse - Math.floor(pulse);
    const active = pulse >= 0 && pulse < 7;
    const flick = active ? ease(fraction * 5.0) * (1 - ease((fraction - 0.28) * 2.1)) : 0;
    kohen.leftArm.rotation.set(-0.55, 0, 0.21);
    kohen.leftForearm.rotation.set(-1.05, 2.35, 0);
    kohen.rightArm.rotation.set(lerp(-0.6, -1.58, flick), 0.12, lerp(0.29, -0.27, flick));
    kohen.rightForearm.rotation.x = lerp(-1.45, -0.30, flick);
    kohen.head.rotation.x = -0.10 - 0.08 * flick;
    drops.worldToLocal(kohen.handHold.getWorldPosition(palm));
    drops.count = active ? 7 : 0;
    for (let i = 0; i < 7; i++) {
      const flight = (fraction - 0.19 - i * 0.009) / 0.33;
      transform.position.set(palm.x - Math.max(0, flight) * (1.65 + i * 0.06),
        palm.y + Math.sin(flight * Math.PI) * 0.18 - 0.42 * flight ** 2, palm.z + flight * (i - 3) * 0.038);
      transform.scale.setScalar(active && flight >= 0 && flight <= 1 ? 1 : 0);
      transform.updateMatrix();
      drops.setMatrixAt(i, transform.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  });
}

/** Soft translucent camera-facing billboard lobes with radial Gaussian alpha and zero cross seams. */
function veil(stage: Staging, name: string, count: number, tint: number, blend: THREE.Blending, at: Vec3, side: THREE.Side = THREE.DoubleSide, land?: THREE.Group) {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) / size * 2 - 1;
      const y = (j + 0.5) / size * 2 - 1;
      const r2 = x * x + y * y;
      const r = Math.sqrt(r2);
      const gauss = Math.exp(-r2 * 3.8);
      const wisp = 0.80
        + 0.14 * Math.sin(x * 7.2 + y * 4.5) * Math.cos(y * 6.4 - x * 3.1)
        + 0.06 * Math.sin((x + y) * 11.5);
      const rimFade = 1 - THREE.MathUtils.smoothstep(r, 0.52, 0.90);
      const v = Math.round(255 * THREE.MathUtils.clamp(gauss * wisp * rimFade, 0, 1));
      pixels.fill(v, (j * size + i) * 4, (j * size + i + 1) * 4);
    }
  }
  const alphaMap = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  alphaMap.minFilter = THREE.LinearFilter;
  alphaMap.magFilter = THREE.LinearFilter;
  alphaMap.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({
    color: tint, alphaMap, transparent: true, blending: blend, depthWrite: false,
    side, forceSinglePass: true,
  });
  material.customProgramCacheKey = () => 'tb-billboard-veil';
  material.userData.tsl = { kind: 'tb-billboard-veil' };
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAlpha;\nvarying float vVeilAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeilAlpha = aAlpha;')
      .replace('#include <project_vertex>', /* glsl */ `
        vec4 mvPosition;
        #ifdef USE_INSTANCING
          vec4 veilCenterLocal = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mat4 veilMV = modelViewMatrix * instanceMatrix;
          float veilSx = length(veilMV[0].xyz);
          float veilSy = length(veilMV[1].xyz);
          mvPosition = modelViewMatrix * veilCenterLocal;
        #else
          float veilSx = length(modelViewMatrix[0].xyz);
          float veilSy = length(modelViewMatrix[1].xyz);
          mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        mvPosition.xy += transformed.xy * vec2(veilSx, veilSy);
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vVeilAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vVeilAlpha;');
  };
  const geometry = new THREE.PlaneGeometry(2, 2);
  const alphas = new Float32Array(count);
  const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aAlpha', alphaAttr);
  const batch = new THREE.InstancedMesh(geometry, material, count);
  batch.name = name;
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  stage.put(batch, at, 0, land);
  const transform = new THREE.Object3D();
  return {
    set(index: number, x: number, y: number, z: number, rx: number, ry: number, opacity: number) {
      transform.position.set(x, y, z);
      transform.rotation.set(0, 0, 0);
      transform.scale.set(rx, ry, rx);
      transform.updateMatrix();
      batch.setMatrixAt(index, transform.matrix);
      batch.instanceMatrix.needsUpdate = true;
      alphaAttr.setX(index, opacity * 0.82);
      alphaAttr.needsUpdate = true;
    },
  };
}

function parahAshes(stage: Staging): void {
  mountTerrace(stage);
  const [x, y, z] = SITE.pyre;
  stage.put(buildParahPyreProp(), SITE.pyre);
  const kit = new PropModel();
  for (let i = 0; i < 3; i++) {
    const px = (i - 1) * 0.64;
    kit.add('marble', new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.21, 0.10], [0.22, 0.24],
      [0.145, 0.43], [0.17, 0.49], [0.128, 0.49], [0.116, 0.35], [0.05, 0.13], [0, 0.13]]
      .map(([r, h]) => new THREE.Vector2(r, h)), 14).translate(px, 0, 0.37));
    // Pale grey-white sacred ash mound heaped softly inside the rim of each marble urn; loose lid rests beside it.
    kit.oval('ash', [0.118, 0.042, 0.118], [px, 0.435, 0.37]);
    kit.oval('ash', [0.072, 0.028, 0.072], [px + (i - 1) * 0.015, 0.468, 0.368]);
    kit.rod('marble', [px, 0.01, 0.72], [px, 0.045, 0.72], 0.15, 0.14);
  }
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * 0.028;
    // Offset hyssop bundle atop the cedar log so stems never clip into timber.
    kit.rod('hyssop', [dx, 0.098, -0.23], [dx * 2.7, 0.105 + i * 0.009, -0.56 - (i % 2) * 0.08], 0.009, 0.005);
    kit.oval('hyssop', [0.043, 0.028, 0.055], [dx * 2.7, 0.105 + i * 0.009, -0.57]);
  }
  kit.rod('cedar', [-0.55, 0.05, -0.24], [0.46, 0.07, -0.24], 0.041);
  kit.oval('wool', [0.12, 0.052, 0.087], [0.38, 0.05, -0.47]);
  for (let i = 0; i < 5; i++) {
    kit.add('wool', new THREE.TorusGeometry(0.062, 0.008, 6, 12).rotateY(Math.PI / 2)
      .translate(0.035 * i, 0.055, -0.24));
  }
  const urnGroup = kit.finish('Ash urns, cedar, hyssop and crimson wool');
  // Soft contact AO shadow discs under each of the 3 ash urns so they ground cleanly onto the flagstones
  const urnAoMat = new THREE.MeshBasicMaterial({ color: 0x16110d, transparent: true, opacity: 0.34, depthWrite: false });
  const urnAoGeo = new THREE.CircleGeometry(0.24, 14).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const ao = new THREE.Mesh(urnAoGeo, urnAoMat);
    ao.position.set((i - 1) * 0.64, 0.012, 0.37);
    urnGroup.add(ao);
  }
  stage.put(urnGroup, [x + 6.5, y, z + 3.2], -0.27);
  stage.actor('kohen_gadol_lavan', [x + 6.8, y, z - 2.7], [x, z], 'speak_joy', label('Kohen Gadol', 'כהן גדול'));
  stage.actor('tanna_sage', [x + 4.4, y, z + 6.9], [x, z], 'idle');
  stage.actor('tanna_sage', [x - 6.2, y, z + 4.3], [x, z], 'idle');
  const flame = veil(stage, 'Amber flame', 24, 0xff691a, THREE.AdditiveBlending, SITE.pyre);
  const core = veil(stage, 'Yellow-white flame cores', 12, 0xffda73, THREE.AdditiveBlending, SITE.pyre);
  // It leaves the flames two metres up, leans east with the wind and opens as it cools.
  const smoke = createVolumePlume({
    mode: 'siege_smoke', name: 'Rising wood smoke', size: [7.4, 11, 5.2], base: [0, 1.7, 0], radius: [0.06, 0.25], curveBend: [0.45, -0.09],
    colorA: 0x9a8a7c, colorB: 0x3d342e, glow: 0x8a3510, density: 14, rise: 0.17,
  });
  const rising = new THREE.Group();
  rising.name = 'Wood smoke of the pyre';
  rising.add(smoke.mesh);
  stage.put(rising, SITE.pyre);
  stage.cleanup(() => smoke.dispose());
  stage.animate((elapsed) => {
    for (let i = 0; i < 24; i++) {
      const age = (elapsed * (0.52 + (i % 3) * 0.14) + i * 0.618) % 1;
      const sway = Math.sin(elapsed * 3.1 + i * 1.9) * age * 0.22;
      const x = Math.cos(i * 1.76) * (0.18 + (i % 4) * 0.20) * (1 - age * 0.72);
      const z = Math.sin(i * 1.76) * (0.18 + (i % 4) * 0.17) * (1 - age * 0.45);
      // Taper upper flame radius & alpha smoothly (pow(1 - age, 1.4)) to avoid any flat top cutoff bar.
      const riseIn = Math.sin(Math.min(age / 0.16, 1) * Math.PI * 0.5);
      const alpha = riseIn * Math.pow(1 - age, 1.4);
      const heightBoost = (i % 5) * 0.18;
      flame.set(
        i,
        x + 0.18 * age + sway,
        0.82 + age * (2.05 + heightBoost),
        z,
        lerp(0.58, 0.14, Math.pow(age, 0.85)),
        lerp(0.76, 0.42, age) + 0.22 * alpha,
        0.88 * alpha,
      );
      if (i < 12) {
        core.set(
          i,
          x * 0.75 + sway * 0.5,
          0.91 + age * 1.24,
          z * 0.75,
          lerp(0.24, 0.08, age),
          lerp(0.54, 0.26, age),
          0.74 * alpha,
        );
      }
    }
    smoke.update(elapsed);
  });
}

/** Shared Ezras Nashim Tikkun Gadol women's gallery population, skipping doorWest/doorEast step cutouts. */
function galleryWomen(stage: Staging, cheering: boolean, lookX = BIMAH_X): void {
  const spots: CrowdSpot[] = [];
  const boards = SHENI.levels.nashim + 12.45;
  const gallery = SHENI.nashim.halfWidth - 5.4;
  const nsX0 = SHENI.nashim.x0 + 42.5;
  const nsX1 = SHENI.nashim.x1 - 42.5;
  const gateCenterX = (SHENI.nashim.x0 + SHENI.nashim.x1) / 2;
  const nsSpans: readonly [number, number][] = [
    [nsX0, gateCenterX - 7.5],
    [gateCenterX + 7.5, nsX1],
  ];
  for (const s of SIGNS) {
    let idx = 0;
    for (const [xa, xb] of nsSpans) for (let i = 0; i < 7; i++) {
      const x = lerp(xa, xb, i / 6);
      // Skip doorWest (76.5 ± 2.6) and doorEast (114.5 ± 2.6) gallery aisle cutouts so zero women float or block entries.
      if (Math.abs(x - (gateCenterX - 19)) < 2.6 || Math.abs(x - (gateCenterX + 19)) < 2.6) { idx++; continue; }
      const z = s * gallery;
      const depth = idx % 2 === 0 ? 0 : 1.6;
      const stand = z + s * depth;
      const floor = boards + (depth ? 0.60 : 0);
      spots.push({ at: [x, floor, stand], yaw: facing(x, stand, lookX, 0), variant: idx % 4 });
      idx++;
    }
  }
  const eastX = SHENI.nashim.x1 - 5.4;
  for (const s of SIGNS) for (const oz of [11.0, 21.5]) {
    const z = s * oz;
    spots.push({ at: [eastX, boards, z], yaw: facing(eastX, z, lookX, 0), variant: oz > 15 ? 1 : 0 });
  }
  for (const s of SIGNS) {
    for (const [k, oz] of ([14.2, 17.8, 24.0] as const).entries()) {
      const z = s * oz;
      const depth = k % 2 === 0 ? 1.5 : 0;
      const standX = eastX + depth;
      const floor = boards + (depth ? 0.60 : 0);
      spots.push({ at: [standX, floor, z], yaw: facing(standX, z, lookX, 0), variant: (k + 2) % 4 });
    }
  }
  crowd(stage, 'woman_sheni', spots, false, cheering);
}

function hakhelAudience(stage: Staging, cheering: boolean, dense: boolean): void {
  // Men & boys fill Ezras Nashim floor; women fill the elevated Tikkun Gadol galleries above (Sukkah 51b).
  const people: Record<'herodian' | 'child_sheni', CrowdSpot[]> = { herodian: [], child_sheni: [] };
  const rows = dense ? 6 : 5;
  const cols = dense ? 13 : 11;
  for (const s of SIGNS) for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const x = BIMAH_X - 30 + col * 5.0 + Math.sin(i * 2.4) * 0.9;
      const z = s * (7.7 + row * 3.5 + Math.cos(i * 1.3) * 0.7);
      const isBoy = i % 7 === 5;
      people[isBoy ? 'child_sheni' : 'herodian'].push({
        at: [x, NASHIM_FLOOR, z], yaw: facing(x, z, BIMAH_X, 0),
        scale: isBoy ? 0.88 : 0.92 + (i % 5) * 0.028,
        variant: i % 4,
      });
    }
  }
  crowd(stage, 'herodian', people.herodian, false, cheering);
  crowd(stage, 'child_sheni', people.child_sheni, false, cheering);
  galleryWomen(stage, cheering, BIMAH_X);
}

function hakhelDais(stage: Staging): void {
  stage.put(buildHakhelBimahProp(), [BIMAH_X, NASHIM_FLOOR, 0]);
}

function hakhelRelay(stage: Staging): void {
  hakhelDais(stage);
  hakhelAudience(stage, false, false);
  // Five palms form a visible chain from the foot to the top of the eastern stair.
  const chain = [
    { role: 'pilgrim_herodian', dx: 12.0, z: 0.55, dy: 0, title: { en: 'Chazzan HaKnesses', he: 'חזן הכנסת' } },
    { role: 'tanna_sage', dx: 10.43, z: -0.48, dy: BIMAH_HEIGHT / 9, title: { en: 'Rosh HaKnesses', he: 'ראש הכנסת' } },
    { role: 'kohen_white', dx: 8.43, z: 0.48, dy: BIMAH_HEIGHT * 4 / 9, title: { en: 'Segan', he: 'סגן הכהנים' } },
    { role: 'kohen_gadol_zahav', dx: 6.43, z: -0.46, dy: BIMAH_HEIGHT * 7 / 9, title: { en: 'Kohen Gadol', he: 'כהן גדול' } },
    { role: 'king_agrippas', dx: 4.12, z: 0.20, dy: BIMAH_HEIGHT, title: { en: 'King Agrippas', he: 'אגריפס המלך' } },
  ] as const;
  const actors = chain.map(({ role, dx, z, dy, title }, i) => {
    const next = chain[i + 1] ?? chain[i - 1]!;
    const at: Vec3 = [BIMAH_X + dx, NASHIM_FLOOR + dy, z];
    return stage.actor(role, at, [BIMAH_X + next.dx, next.z], 'idle', title);
  });
  const scroll = stage.grip(buildSeferTorahProp(), actors[0]!.handHold);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  stage.animate((elapsed, time) => {
    const beat = Math.min(4, Math.max(0, (time - 0.55) / 2.20));
    const current = Math.floor(beat);
    const next = Math.min(4, current + 1);
    const handover = ease((beat % 1 - 0.55) / 0.45);
    actors.forEach((rig, i) => {
      const a = chain[i]!;
      const receiver = i === current && i > 0 && beat % 1 < 0.30;
      const other = chain[receiver || i === next ? Math.max(0, i - 1) : Math.min(4, i + 1)]!;
      if (other !== a) rig.root.rotation.y = facing(a.dx, a.z, other.dx, other.z);
      const holding = i === current || i === next;
      rig.rightArm.rotation.set(holding ? -0.91 : -0.29, 0, holding ? 0.14 : -0.14);
      rig.rightForearm.rotation.x = holding ? -0.94 - 0.14 * Math.sin(elapsed * 2.5) : -0.65;
      rig.leftArm.rotation.x = holding ? -0.61 : -0.15;
      rig.leftForearm.rotation.x = holding ? -1.13 : -0.38;
      rig.root.updateMatrixWorld(true);
    });
    const palm = actors[current]!.handHold;
    if (scroll.parent !== palm) palm.add(scroll);
    palm.getWorldPosition(from);
    actors[next]!.handHold.getWorldPosition(to);
    from.lerp(to, handover);
    from.y += 0.075 * Math.sin(Math.PI * handover);
    scroll.position.copy(palm.worldToLocal(from));
    scroll.rotation.set(1.02 - handover * 0.42, 0, 0.18 + handover * 0.20);
  });
}

function hakhelBrother(stage: Staging): void {
  hakhelDais(stage);
  hakhelAudience(stage, true, true);
  const king = stage.actor('king_agrippas', [BIMAH_X - 0.70, NASHIM_FLOOR + BIMAH_HEIGHT, 0], [BIMAH_X - 18, 0], 'idle',
    { en: 'King Agrippas', he: 'אגריפס המלך' });
  // Mount open Sefer Torah on torso rotated (0.78, Math.PI, 0) so the +Z ink face points upward toward Agrippas's eyes.
  const scroll = stage.grip(buildSeferTorahProp(true), king.torso);
  scroll.position.set(0, 0.22, 0.46);
  scroll.rotation.set(0.78, Math.PI, 0);
  stage.animate((elapsed, time) => {
    const emotion = ease((time - 2.0) / 3);
    king.head.rotation.x = 0.26 + emotion * 0.26 + 0.03 * Math.sin(elapsed * 1.6);
    king.torso.rotation.x = emotion * 0.19;
    king.rightArm.rotation.set(-0.78, 0, -0.10);
    king.rightForearm.rotation.x = -0.96;
    king.leftArm.rotation.set(-0.78, 0, 0.10);
    king.leftForearm.rotation.x = -0.96;
  });
}

function hakhelTrumpets(stage: Staging): void {
  hideStepMusicians(stage);
  hakhelDais(stage);
  hakhelAudience(stage, false, true);
  stage.actor('king_agrippas', [BIMAH_X, NASHIM_FLOOR + BIMAH_HEIGHT, 0], [SHENI.nashim.x0, 0], 'speak_joy',
    { en: 'The King', he: 'המלך' });
  musicOnSteps(stage, 'kohen_white', false);
}

type CloudStop = { time: number; x: number; y: number; width: number; height: number; alpha?: number };

function shechinahCloud(stage: Staging, stops: readonly CloudStop[]): void {
  const mantle = veil(stage, 'Billowing golden veil', 36, 0xffb74c, THREE.AdditiveBlending, [0, 0, 0]);
  const interior = veil(stage, 'Radiant inner cloud', 19, 0xffe7b1, THREE.AdditiveBlending, [0, 0, 0]);
  stage.animate((elapsed, time) => {
    const index = stops.findIndex(stop => time < stop.time);
    const end = index < 0 ? stops.at(-1)! : stops[index]!;
    const start = stops[Math.max(0, (index < 0 ? stops.length : index) - 1)]!;
    const u = end === start ? 0 : (time - start.time) / (end.time - start.time);
    const x = lerp(start.x, end.x, u) * AMAH;
    const y = lerp(start.y, end.y, u) * AMAH;
    const width = lerp(start.width, end.width, ease(u)) * AMAH;
    const height = lerp(start.height, end.height, ease(u)) * AMAH;
    const glow = lerp(start.alpha ?? 1, end.alpha ?? 1, ease(u));
    for (let i = 0; i < 36; i++) {
      const phase = i * 2.399963 + elapsed * 0.20;
      const swell = 0.88 + 0.16 * Math.sin(elapsed * 1.1 + i * 0.81);
      const fringe = 0.23 + 0.77 * (i % 11) / 10;
      mantle.set(i, x + width * Math.cos(i * 1.7 + elapsed * 0.42) * fringe,
        y + height * 0.47 * Math.sin(phase * 1.9) * fringe,
        width * 0.50 * Math.sin(phase) * fringe,
        width * (0.40 + (i % 5) * 0.033) * swell, height * 0.73 * swell, 0.075 * glow * swell);
      if (i < 19) {
        interior.set(i, x + width * 0.5 * Math.sin(phase * 1.3), y + height * 0.23 * Math.sin(phase),
          width * Math.cos(phase) * 0.30, width * 0.29 * swell, height * 0.46 * swell, 0.10 * glow);
      }
    }
  });
}

function shechinahEast(stage: Staging): void {
  const prophet = stage.host.place('pilgrim_biblical', OUTER_EAST.face + 11, -8.5, 420, 0, 'idle',
    { fixedY: -3.5, elder: true, label: { en: 'Yechezkel', he: 'יחזקאל' } });
  tintActorGarment(stage, prophet, 0xc8c0ae);
  // Start the radiant cloud visible ahead of the approaching camera from t = 0 through the t = 14 handoff.
  shechinahCloud(stage, [
    { time: 0, x: 405, y: 31, width: 34, height: 17, alpha: 0.65 },
    { time: 5, x: 325, y: 21, width: 24, height: 13 },
    { time: 10, x: 280, y: 13, width: 12, height: 8 },
    { time: 14, x: OUTER_EAST.face + 11, y: OUTER_EAST.floor + 8.8, width: 6.7, height: 5.6 },
  ]);
}

function shechinahEnters(stage: Staging): void {
  const ox = OUTER_EAST.face;
  const ix = INNER_EAST.face;
  const prophet = stage.host.place('pilgrim_biblical', ix + 26, -9.5, ix - 4, 0, 'prostrate',
    { fixedY: 0, elder: true, label: { en: 'Yechezkel', he: 'יחזקאל' } });
  tintActorGarment(stage, prophet, 0xc8c0ae);
  stage.animate((_, time) => {
    const fall = ease((time - 2.6) / 1.8);
    // Yechezkel 43:3: he falls upon his face. The whole body stretches out on the paving, the forehead toward the stone.
    applyProstrationPose(prophet, fall);
  });
  const heichal = HEICHAL.interior;
  shechinahCloud(stage, [
    { time: 0, x: ox + 11, y: OUTER_EAST.floor + 8.8, width: 6.7, height: 5.6 },
    { time: 2.4, x: ox - 47, y: OUTER_EAST.floor + 9.3, width: 5.1, height: 4.8 },
    { time: 4.3, x: 158, y: 11, width: 15, height: 5.6 },
    { time: 6.0, x: ix + 5, y: INNER_EAST.floor + 9.8, width: 5.4, height: 4.8 },
    { time: 8.1, x: ix - 47, y: INNER_EAST.floor + 10.3, width: 4.7, height: 4.5 },
    { time: 10.1, x: 7, y: 23, width: 11, height: 5.6 },
    { time: 12.8, x: HEICHAL.doorway.x[1] + 1, y: heichal.y[0] + 8.6, width: 4.5, height: 5.6 },
    { time: 15.5, x: heichal.x[1] - 18, y: heichal.y[0] + 10.8, width: 7.6, height: 7.3 },
  ]);
}

function shechinahSealed(stage: Staging): void {
  sealOuterEastGate(stage);
  const prophet = stage.host.place('pilgrim_biblical', OUTER_EAST.face + 9, -5.2, OUTER_EAST.face, 0, 'idle',
    { fixedY: -3.5, elder: true, label: { en: 'Yechezkel', he: 'יחזקאל' } });
  tintActorGarment(stage, prophet, 0xc8c0ae);
  // Doors stand shut from t = 0 to fulfill Yechezkel 44:1–2 immediately as the golden seal cloud settles over them.
  shechinahCloud(stage, [
    { time: 0, x: OUTER_EAST.face + 2.8, y: OUTER_EAST.floor + 8.0, width: 7.5, height: 5.7, alpha: 0.48 },
    { time: 6.5, x: OUTER_EAST.face + 0.8, y: OUTER_EAST.floor + 7.9, width: 5.8, height: 5.1, alpha: 0.34 },
    { time: 11.5, x: OUTER_EAST.face - 0.1, y: OUTER_EAST.floor + 7.7, width: 5.2, height: 4.5, alpha: 0.14 },
  ]);
}

function shechinahNasi(stage: Staging): void {
  sealOuterEastGate(stage);
  // The court-facing vestibule of the Outer East Gate is at x=200–207.
  // Its west-facing aisle is clear of the gatehouses' piers and the water slot.
  const x = OUTER_EAST.passage.x[0] + 6.5;
  const z = -1.6;
  const y = OUTER_EAST.floor;
  const king = stage.actor('king_agrippas', [x, y, z], [x - 6, z], 'seated_watch', { en: 'The Nasi', he: 'הנשיא' });
  // Reuse the 'kotel-warm-bounce' hook (zero extra PointLights, full WebGPU TSL parity) so the Nasi & furniture read crisply inside the vestibule.
  const nasiWarmSeen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  stage.cleanup(() => {
    for (const copy of nasiWarmSeen.values()) copy.dispose();
    nasiWarmSeen.clear();
  });
  const applyNasiWarm = (root: THREE.Object3D): void => {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.Sprite) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      const next = list.map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        let copy = nasiWarmSeen.get(mat);
        if (!copy) {
          copy = mat.clone();
          copy.emissive.setHex(0x000000);
          copy.emissiveIntensity = 0;
          copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
          copy.customProgramCacheKey = () => 'kotel-warm-bounce';
          copy.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.15, 0.07);`,
            );
          };
          nasiWarmSeen.set(mat, copy);
        }
        return copy;
      });
      obj.material = Array.isArray(obj.material) ? next : next[0]!;
    });
  };
  applyNasiWarm(king.root);
  stage.animate((elapsed) => {
    king.torso.rotation.x = 0.14;
    king.head.rotation.set(0.14 + 0.036 * Math.sin(elapsed * 1.8), 0.015, 0);
    king.rightArm.rotation.set(-0.82, 0, -0.10);
    king.rightForearm.rotation.x = -0.52 + 0.07 * Math.sin(elapsed * 2.1);
  });

  const table = new PropModel();
  table.box('cedar', [0.63, 0.066, 1.20], [0, 0.72, 0]);
  for (const a of SIGNS) for (const b of SIGNS) {
    table.box('cedar', [0.061, 0.69, 0.061], [a * 0.25, 0.345, b * 0.51]);
  }
  table.add('silver', new THREE.CylinderGeometry(0.215, 0.16, 0.035, 20).translate(0.025, 0.766, -0.04));
  for (const a of SIGNS) {
    table.oval('bread', [0.17, 0.064, 0.084], [0.016, 0.833, -0.04 + a * 0.095]);
    table.rod('silver', [-0.076, 0.752, -0.04 + a * 0.46], [-0.076, 0.91, -0.04 + a * 0.46], 0.05, 0.082);
  }
  applyNasiWarm(stage.put(table.finish('Ceremonial bread and vessels'), [x - 1.68, y, z]));
  const seat = new PropModel();
  // Match SEATED_TORSO_Y (0.54 m) flush with zero air gap and support the golden armrests with front cedar posts.
  seat.box('cedar', [0.28, 0.52, 0.54], [0.08, 0.26, 0]);
  seat.box('endgrain', [0.12, 0.98, 0.58], [0.25, 0.49, 0]);
  for (const s of SIGNS) {
    seat.box('gold', [0.31, 0.055, 0.044], [0.075, 0.62, s * 0.28]);
    seat.box('cedar', [0.05, 0.62, 0.044], [-0.06, 0.31, s * 0.28]);
  }
  applyNasiWarm(stage.put(seat.finish('Nasi’s cedar seat'), [x, y, z]));

  // Separate men (south, +Z) and women (north, -Z) across the Outer Court (Sukkah 51b / Middos 2:5).
  const courtY = thirdOuterCourtY(stage);
  const men: CrowdSpot[] = [];
  const women: CrowdSpot[] = [];
  for (const s of SIGNS) for (let row = 0; row < 5; row++) for (let i = 0; i < 12; i++) {
    const px = 139 + i * 4.75 + Math.sin(i * 1.5 + row) * 1.2;
    const pz = s * (7.6 + row * 4.8 + Math.cos(i * 2.8 + row) * 0.7);
    const spot: CrowdSpot = { at: [px, courtY, pz], yaw: facing(px, pz, x, z), scale: 0.91 + (i % 5) * 0.034 };
    if (s < 0) women.push({ ...spot, variant: (i + row) % 5 });
    else men.push({ ...spot, variant: (i + row * 2) % MODERN_STYLES.length });
  }
  crowd(stage, 'modern_frum', men);
  crowd(stage, 'woman_modern', women);
}

// ---------------------------------------------------------------------------
// The four fast days (Zecharyah 8:19). No scene shows a foe, a wound or an idol.
// ---------------------------------------------------------------------------

type Plume = { at: Vec3; height: number; radius: number };

/**
 * Slow drifting smoke: one ray-marched box for each plume, and one draw for every plume of a scene. Plume sizes are in
 * amos. More `lobes` give finer billows. The smoke leans east and opens as it rises.
 */
function smoke(stage: Staging, plumes: readonly Plume[], lobes: number, tint: number, opacity: number, land?: THREE.Group): void {
  if (!plumes.length) return;
  const boxes = plumes.map(({ at, height, radius }) => {
    const r = radius * AMAH;
    return { base: [at[0] * AMAH, at[1] * AMAH, at[2] * AMAH] as Vec3, size: [r * 4.5, height * AMAH, r * 3.1] as Vec3 };
  });
  const lit = new THREE.Color(tint);
  const volume = createVolumePlume({
    mode: 'siege_smoke', name: 'Drifting smoke', size: boxes[0]!.size, plumes: boxes,
    radius: [0.085, 0.31], curveBend: [0.42, 0.04], fog: true,
    colorA: lit.clone().multiplyScalar(1.45), colorB: lit.clone().multiplyScalar(0.42),
    density: 22 * opacity, rise: 0.045, billow: THREE.MathUtils.clamp(0.7 + lobes * 0.025, 0.8, 1.2),
  });
  stage.put(volume.mesh, [0, 0, 0], 0, land);
  stage.cleanup(() => volume.dispose());
  stage.animate((elapsed) => volume.update(elapsed));
}

/** Low embers or a watchfire: soft light in the air, and no lamp in the scene. `strength` follows the scene clock. */
function embers(stage: Staging, spots: readonly { at: Vec3; radius: number }[], strength: (time: number) => number = () => 1,
  land?: THREE.Group): void {
  const glow = veil(stage, 'Ember glow', spots.length * 3, 0xff7a2a, THREE.AdditiveBlending, [0, 0, 0], undefined, land);
  stage.animate((elapsed, time) => {
    const power = strength(time);
    spots.forEach(({ at, radius }, s) => {
      for (let i = 0; i < 3; i++) {
        const flicker = 0.82 + 0.18 * Math.sin(elapsed * (2.1 + i * 0.7) + s * 1.9 + i);
        const r = radius * AMAH * (0.5 + 0.3 * i) * flicker;
        glow.set(s * 3 + i, at[0] * AMAH, at[1] * AMAH + r * 0.5, at[2] * AMAH, r, r * 0.8, (0.62 - 0.17 * i) * flicker * power);
      }
    });
  });
}

/** A ram's horn. Its mouthpiece lies 0.33 m below the grasp, so it can be aimed back to the lips. */
function buildShofarProp(): THREE.Group {
  const p = new PropModel();
  const points: Vec3[] = [[0, -0.33, 0], [0, -0.12, 0], [0, 0.08, 0.012], [0, 0.22, 0.055], [0, 0.32, 0.135], [0, 0.38, 0.235]];
  const radii = [0.011, 0.016, 0.023, 0.032, 0.042, 0.058];
  for (let i = 0; i < points.length - 1; i++) {
    p.rod('shofar', points[i]!, points[i + 1]!, radii[i]!, radii[i + 1]!);
    if (i) p.oval('shofar', [radii[i]!, radii[i]!, radii[i]!], points[i]!);
  }
  return p.finish('Ram’s horn shofar');
}

function soundShofar(stage: Staging, rig: DetailedHumanRig): void {
  const horn = stage.grip(buildShofarProp(), rig.handHold);
  const mouth = new THREE.Vector3();
  const forward = new THREE.Vector3(0, 1, 0);
  stage.animate(() => {
    rig.root.updateMatrixWorld(true);
    rig.handHold.worldToLocal(rig.head.localToWorld(mouth.set(0, 0.034, 0.109)));
    horn.scale.y = THREE.MathUtils.clamp(mouth.length() / 0.33, 0.75, 1.25);
    horn.quaternion.setFromUnitVectors(forward, mouth.normalize().negate());
  });
}

interface SiegeOptions {
  smokeColor?: number;
  smokeOpacity?: number;
  smokeHeight?: number;
  smokeRadius?: number;
  fireRadius?: number;
  tentScale?: number;
  /** Length in amos of one piece of the bank. */
  bankStep?: number;
}

/** Rough-stone pedestal brazier filled with dark char embers. Glow is added separately via `embers()`. */
function watchBrazier(metal = false): THREE.Group {
  const p = new PropModel();
  const body: Finish = metal ? 'bronze' : 'stone';
  p.add(body, new THREE.CylinderGeometry(0.32, 0.42, 0.72, 8).translate(0, 0.36, 0));
  p.add(metal ? 'relief' : 'stone', new THREE.CylinderGeometry(0.50, 0.34, 0.32, 8).translate(0, 0.86, 0));
  p.add('char', new THREE.CylinderGeometry(0.40, 0.30, 0.14, 8).translate(0, 0.98, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    p.oval('char', [0.09, 0.06, 0.08], [Math.cos(a) * 0.18, 1.06 + (i % 2) * 0.03, Math.sin(a) * 0.18]);
  }
  return p.finish(metal ? 'Bronze festival brazier' : 'Stone watch-brazier');
}

/** First Temple rough-stone rampart merlons seated cleanly on top of a wall face. */
function rampartMerlons(
  p: PropModel,
  from: number,
  to: number,
  fixed: number,
  topY: number,
  alongX: boolean,
  step = 3.6,
  topFn?: (coord: number) => number,
): void {
  const count = Math.max(1, Math.floor((to - from) / step));
  for (let i = 0; i <= count; i++) {
    const c = lerp(from, to, i / count);
    const y = topFn ? topFn(c) : topY;
    const w = 1.65 * AMAH, h = 1.05 * AMAH, d = 0.85 * AMAH;
    const size: Vec3 = alongX ? [w, h, d] : [d, h, w];
    const at: Vec3 = alongX ? [c * AMAH, y * AMAH + h / 2 - 0.04, fixed * AMAH] : [fixed * AMAH, y * AMAH + h / 2 - 0.04, c * AMAH];
    p.box('stone', size, at);
    const cap: Vec3 = alongX ? [w * 1.08, h * 0.22, d * 1.1] : [d * 1.1, h * 0.22, w * 1.08];
    p.box('rubble', cap, [at[0], at[1] + h * 0.45, at[2]]);
  }
}

/** Sculpted pitched/ridge Babylonian siege pavilion (plain cloth & leather, zero emblems). */
function addRidgeTent(p: PropModel, tx: number, ty: number, tz: number, yaw: number, scale: number, cloth: Finish): void {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const place = (lx: number, ly: number, lz: number): Vec3 => [
    tx + (lx * cos + lz * sin) * scale,
    ty + ly * scale,
    tz + (-lx * sin + lz * cos) * scale,
  ];
  const halfL = 2.15, halfW = 1.65, ridgeH = 2.35, eaveH = 0.55;
  // Two angled roof planes via extruded triangular prism shell
  const tentShape = new THREE.Shape();
  tentShape.moveTo(-halfW * scale, 0);
  tentShape.lineTo(-halfW * scale, eaveH * scale);
  tentShape.lineTo(0, ridgeH * scale);
  tentShape.lineTo(halfW * scale, eaveH * scale);
  tentShape.lineTo(halfW * scale, 0);
  tentShape.closePath();
  p.add(cloth, new THREE.ExtrudeGeometry(tentShape, { depth: halfL * 2 * scale, bevelEnabled: false })
    .translate(0, 0, -halfL * scale).rotateY(yaw).translate(tx, ty - 0.15, tz));
  // Darkened recessed front opening
  p.add('char', new THREE.BoxGeometry(0.95 * scale, 1.35 * scale, 0.18 * scale)
    .rotateY(yaw).translate(...place(0, 0.65, halfL - 0.02)));
  // Ridge pole, corner stakes, and guy-ropes
  p.rod('cedar', place(0, ridgeH + 0.08, -halfL - 0.15), place(0, ridgeH + 0.08, halfL + 0.15), 0.08 * scale);
  for (const s of SIGNS) {
    p.rod('cedar', place(0, -0.1, s * (halfL + 0.06)), place(0, ridgeH + 0.25, s * (halfL + 0.06)), 0.075 * scale);
    for (const side of SIGNS) {
      p.rod('cord', place(side * halfW, eaveH, s * halfL), place(side * (halfW + 1.05), -0.1, s * (halfL + 0.45)), 0.026 * scale);
    }
  }
}

/** Height in amos of the ground that is drawn, at a place in amos on `surveyed` ground. */
const drawnY = (x: number, z: number): number => drawnTerrainHeightAt(x * AMAH, z * AMAH) / AMAH;

/** Leans what is built on level ground to the slope round (x, z), all in metres. Upright edges stay upright. */
function slopeAt(x: number, z: number, reach: number): THREE.Matrix4 {
  const gx = (drawnTerrainHeightAt(x + reach, z) - drawnTerrainHeightAt(x - reach, z)) / (2 * reach);
  const gz = (drawnTerrainHeightAt(x, z + reach) - drawnTerrainHeightAt(x, z - reach)) / (2 * reach);
  return new THREE.Matrix4().set(1, 0, 0, 0, gx, 1, gz, -gx * x - gz * z, 0, 0, 1, 0, 0, 0, 0, 1);
}

/** Half width and height over the ground in metres, from the inner foot of the siege bank over its crest to the outer foot. */
const BANK_PROFILE = [[-2.7, -0.9], [-1.15, 1.9], [1.15, 1.9], [2.7, -0.9]] as const;

/** One unbroken bank of earth along `line`, in metres. Each corner of it stands on the ground under that corner. */
function earthBank(line: readonly (readonly [x: number, z: number])[]): THREE.BufferGeometry {
  const rows = line.map(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)]!, [bx, bz] = line[Math.min(line.length - 1, i + 1)]!;
    const length = Math.hypot(bx - ax, bz - az);
    return BANK_PROFILE.map(([out, up]) => {
      const px = x + (out * (bz - az)) / length, pz = z - (out * (bx - ax)) / length;
      return [px, drawnTerrainHeightAt(px, pz) + up, pz] as const;
    });
  });
  const at: number[] = [];
  const face = (...corners: (readonly [number, number, number])[]): void => {
    for (const k of [0, 1, 2, 0, 2, 3]) at.push(...corners[k]!);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const [here, next] = [rows[i]!, rows[i + 1]!];
    for (let j = 0; j < 3; j++) face(here[j]!, next[j]!, next[j + 1]!, here[j + 1]!);
  }
  const [first, last] = [rows[0]!, rows.at(-1)!];
  face(first[0]!, first[1]!, first[2]!, first[3]!);
  face(last[3]!, last[2]!, last[1]!, last[0]!);
  const bank = new THREE.BufferGeometry();
  bank.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  bank.computeVertexNormals();
  return bank;
}

/** Camps and an earth bank on the ridges. `ring` gives plan positions in amos of 0.48 m. Everything stands on `surveyed` ground. */
function siegeLines(
  stage: Staging,
  ring: readonly (readonly [number, number])[],
  opts: SiegeOptions = {},
): void {
  const {
    smokeColor = 0x564b42,
    smokeOpacity = 0.44,
    smokeHeight = 76,
    smokeRadius = 10,
    fireRadius = 8.5,
    tentScale = 1.25,
    bankStep = 6.5,
  } = opts;
  const land = stage.surveyed('Ground of the siege');
  const p = new PropModel();
  const fires: { at: Vec3; radius: number }[] = [];
  const haze: Plume[] = [];
  const bank: [number, number][] = [];
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[i + 1] ?? ring[i - 1] ?? [x + 1, z];
    const segLen = Math.hypot(nx - x, nz - z) || 1;
    const txDir = (nx - x) / segLen;
    const tzDir = (nz - z) / segLen;
    // Outward normal pointing roughly away from Jerusalem center (0, 0).
    let outX = -tzDir, outZ = txDir;
    if (outX * x + outZ * z < 0) { outX = -outX; outZ = -outZ; }

    // The dayek: a continuous beveled earthwork embankment with slanted sharpened timber stakes (Melachim II 25:1).
    const steps = i < ring.length - 1 ? Math.max(2, Math.ceil(segLen / bankStep)) : 0;
    bank.push([x * AMAH, z * AMAH]);
    for (let j = 0; j < steps; j++) {
      const u = (j + 0.5) / steps;
      const bx = lerp(x, nx, u), bz = lerp(z, nz, u);
      if (j) bank.push([lerp(x, nx, j / steps) * AMAH, lerp(z, nz, j / steps) * AMAH]);
      for (const offset of [-0.3, 0.3]) {
        const sx = bx + txDir * offset * 5.2, sz = bz + tzDir * offset * 5.2;
        const sy = drawnY(sx, sz);
        p.rod('cedar',
          [(sx + outX * 0.4) * AMAH, sy * AMAH + 1.0, (sz + outZ * 0.4) * AMAH],
          [(sx - outX * 2.1) * AMAH, sy * AMAH + 4.3, (sz - outZ * 2.1) * AMAH],
          0.16, 0.04);
      }
    }

    // Sculpted pitched siege pavilions behind the embankment (zero emblems/iconography).
    // The camp is as deep on a far ring as on a near one.
    const depth = Math.min(1, 720 / Math.hypot(x, z));
    for (let t = 0; t < 3; t++) {
      const out = 1 + (0.032 + t * 0.028) * depth;
      const tpx = x * out + 5.5 * Math.sin(i * 2.1 + t);
      const tpz = z * out + 8.5 * Math.cos(i * 1.3 + t * 2);
      const tpy = drawnY(tpx, tpz) * AMAH;
      p.lean = slopeAt(tpx * AMAH, tpz * AMAH, 2.5 * tentScale);
      addRidgeTent(p, tpx * AMAH, tpy, tpz * AMAH, i * 0.8 + t * 0.45, tentScale * (t === 1 ? 1.18 : 0.92), t % 2 ? 'darkleather' : 'campcloth');
      p.lean = null;
      if (t === 1) {
        // Plain woven cloth standard: zero device or emblem on any banner.
        const poleX = tpx * AMAH, poleZ = tpz * AMAH;
        p.rod('cedar', [poleX, tpy + 1.2, poleZ], [poleX, tpy + 11.0 * tentScale * 0.82, poleZ], 0.11, 0.06);
        const topH = tpy + 10.6 * tentScale * 0.82;
        p.box(i % 2 ? 'banner' : 'ochre', [0.09, 2.2, 3.6], [poleX, topH - 1.2, poleZ + 1.85]);
      }
    }

    // Ringed firepit stones and glowing campfire embers.
    const fx = x * (1 + 0.016 * depth), fz = z * (1 + 0.016 * depth), fy = drawnY(fx, fz);
    p.lean = slopeAt(fx * AMAH, fz * AMAH, 1.2);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * TAU;
      p.oval('stone', [0.42, 0.25, 0.36], [fx * AMAH + Math.cos(a) * 1.15, fy * AMAH + 0.12, fz * AMAH + Math.sin(a) * 1.15]);
    }
    p.add('char', new THREE.CylinderGeometry(0.95, 1.1, 0.28, 7).translate(fx * AMAH, fy * AMAH + 0.12, fz * AMAH));
    p.lean = null;
    fires.push({ at: [fx, fy + 1.4, fz], radius: fireRadius });
    if (i % 2 === 0) haze.push({ at: [fx, fy + 3.2, fz], height: smokeHeight, radius: smokeRadius });
  });
  p.add('earth', earthBank(bank));
  stage.put(p.finish('Siege bank, ridge tents and plain banners'), [0, 0, 0], 0, land);
  // Bright emissive coal/flame cores make distant Kidron siege campfires legible at night with zero extra PointLights.
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa840, transparent: true, opacity: 0.96, depthWrite: false, fog: false });
  const flameGeo = new THREE.ConeGeometry(1.6, 4.5, 6);
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, fires.length);
  flames.name = 'Siege campfire cores';
  flames.castShadow = false;
  const fm = new THREE.Matrix4();
  fires.forEach(({ at }, idx) => {
    flames.setMatrixAt(idx, fm.makeScale(1.15, 1.1 + (idx % 3) * 0.25, 1.15).setPosition(at[0] * AMAH, (at[1] + 1.6) * AMAH, at[2] * AMAH));
  });
  flames.instanceMatrix.needsUpdate = true;
  stage.put(flames, [0, 0, 0], 0, land);
  stage.animate((elapsed) => {
    flameMat.opacity = 0.84 + 0.14 * Math.sin(elapsed * 5.2);
  });
  embers(stage, fires, undefined, land);
  smoke(stage, haze, 10, smokeColor, smokeOpacity, land);
}

const RISHON_RAMPART = 4.2; // Top of the dry-stone wall round Har HaBayis in `hillOfMoriah()`.
const BROAD_WALL_CX_M = -390.8;
const BROAD_WALL_CZ_M = 222.3;
const BROAD_WALL_WEST_M = BROAD_WALL_CX_M - 32.5;
const BROAD_WALL_Z = BROAD_WALL_CZ_M / AMAH;

/** Exact top elevation (in amos) of the 2.5 m stepped Broad Wall courses in `buildRishonBroadWall()`. */
function broadWallTopY(xAmos: number): number {
  const xm = xAmos * AMAH;
  const i = THREE.MathUtils.clamp(Math.floor((xm - BROAD_WALL_WEST_M) / 2.5), 0, 25);
  const segX = BROAD_WALL_WEST_M + i * 2.5 + 1.25;
  return (terrainHeightAt(segX, BROAD_WALL_CZ_M) + 4.0) / AMAH;
}

function tevesSiegeRings(stage: Staging): void {
  // East Har HaBayis wall stands at x 246.5 to 249.5. Add stone merlons and watch-braziers framing the East Gate.
  const wallDress = new PropModel();
  rampartMerlons(wallDress, -26, -9.5, 248.8, RISHON_RAMPART, false, 3.3);
  rampartMerlons(wallDress, 9.5, 52, 248.8, RISHON_RAMPART, false, 3.4);
  stage.put(wallDress.finish('East rampart merlons'), [0, 0, 0]);

  const brazierSpots: { at: Vec3; radius: number }[] = [];
  for (const bz of [-9.4, 9.4, 28]) {
    stage.put(watchBrazier(false), [247.65, RISHON_RAMPART, bz]);
    brazierSpots.push({ at: [247.65, RISHON_RAMPART + 2.35, bz], radius: 3.1 });
  }
  embers(stage, brazierSpots);
  smoke(stage, brazierSpots.map(({ at }) => ({ at: [at[0], at[1] + 0.6, at[2]] as Vec3, height: 14, radius: 1.9 })), 5, 0x3f3630, 0.32);

  // Watchers look east over Nachal Kidron, sounding shofars.
  const posts = [-15, 12.5, 20, 32, 44] as const;
  posts.forEach((z, i) => {
    const alarm = i !== 2;
    const watcher = stage.actor('pilgrim_biblical', [247.8, RISHON_RAMPART, z], [560, z * 2], alarm ? 'blow_trumpet' : 'idle',
      i === 1 ? { en: 'Watchers sound the shofar', he: 'הצופים תוקעים בשופר' } : undefined);
    if (alarm) soundShofar(stage, watcher);
    else stage.animate(() => { watcher.rightArm.rotation.x = -0.58; watcher.rightForearm.rotation.x = -0.72; });
  });
  // Ground-level praying citizens seated flush on openMount (y = 0.02) and inward above the Story Theater card.
  for (const [x, z] of [[237, 10], [239, 15], [236, 19], [238, 24]] as const) {
    stage.actor(z === 19 ? 'woman_shiloh' : 'pilgrim_biblical', [x, 0.02, z], [600, z], z === 15 ? 'pray_arms_up' : 'daven');
  }
  const ring: [number, number][] = [];
  for (let i = 0; i <= 13; i++) {
    const a = -0.72 + i * 0.125;
    const r = 655 + 34 * Math.sin(i * 1.7);
    ring.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  siegeLines(stage, ring, {
    smokeColor: 0x3b322c,
    smokeOpacity: 0.54,
    smokeHeight: 92,
    smokeRadius: 12,
    fireRadius: 18.5,
    tentScale: 1.45,
  });
}

function propheticScroll(): THREE.Group {
  const p = new PropModel();
  p.rod('parchment', [0, -0.18, 0], [0, 0.18, 0], 0.036);
  for (const end of SIGNS) {
    p.rod('cedar', [0, end * 0.18, 0], [0, end * 0.24, 0], 0.014);
    p.oval('endgrain', [0.028, 0.018, 0.028], [0, end * 0.24, 0]);
  }
  p.rod('cord', [0, -0.012, 0], [0, 0.012, 0], 0.041);
  return p.finish('Prophetic parchment scroll');
}

function tevesYirmiyahuTeshuvah(stage: Staging): void {
  // Right outside the eastern outer gate of Bayis Rishon (oc.x1 = 85, piers to x = 89.5, plinth to 89.8, doorway z ∈ [-8, +8]).
  // Butt the two threshold slabs cleanly without coplanar z-fighting.
  const threshold = new PropModel();
  threshold.box('stone', [3.0 * AMAH, 0.35 * AMAH, 10.5 * AMAH], [-1.2 * AMAH, 0.175 * AMAH, 0]);
  threshold.box('marble', [2.6 * AMAH, 0.175 * AMAH, 9.0 * AMAH], [1.6 * AMAH, 0.0875 * AMAH, 0]);
  stage.put(threshold.finish('Eastern gate threshold steps'), [92.5, 0, 0]);

  const gateBraziers: { at: Vec3; radius: number }[] = [];
  for (const bz of [-9.8, 9.8]) {
    stage.put(watchBrazier(true), [92, 0.03, bz]);
    gateBraziers.push({ at: [92.0, 2.35, bz], radius: 2.8 });
  }
  embers(stage, gateBraziers);

  // Yirmiyahu HaNavi (a Kohen from Anathoth, Yirmiyahu 1:1) dressed distinctly in plain linen, holding a rolled scroll.
  const yirmiyahu = stage.host.place('kohen_white', 92.5, 0, 116, 0, 'speak_joy',
    { elder: true, fixedY: 0.35, label: { en: 'Yirmiyahu HaNavi at the Gate', he: 'ירמיהו הנביא בשער בית ה׳' }, labelYOffsetM: 0.22 });
  stage.grip(propheticScroll(), yirmiyahu.handHold).rotation.z = 0.25;
  stage.animate((elapsed) => {
    yirmiyahu.leftArm.rotation.set(-0.92 + 0.09 * Math.sin(elapsed * 2.0), 0, 0.25);
    yirmiyahu.leftForearm.rotation.x = -0.58 + 0.06 * Math.sin(elapsed * 2.4);
  });

  // King Tzidkiyahu's emissaries (Pashchur & Tzefanyah, Yirmiyahu 21:1) listening just before the threshold.
  stage.actor('pilgrim_biblical', [98.5, 0.03, -2.6], [92.5, 0], 'idle',
    { en: 'Emissaries of King Tzidkiyahu', he: 'שלוחי המלך צדקיהו' }, 0.2);
  stage.actor('pilgrim_biblical', [98.5, 0.03, 2.6], [92.5, 0], 'idle');

  // Citizens of Yehudah gathered in an attentive semicircle east of the gate, turning hearts in teshuvah.
  const listeners: readonly (readonly [Role, number, number, Action])[] = [
    ['pilgrim_biblical', 103.5, -7.8, 'daven'],
    ['woman_shiloh', 105.0, -11.5, 'pray_arms_up'],
    ['pilgrim_biblical', 107.2, -4.6, 'pray_arms_up'],
    ['pilgrim_biblical', 108.5, 0.5, 'daven'],
    ['pilgrim_biblical', 106.8, 5.4, 'idle'],
    ['woman_shiloh', 104.2, 8.8, 'daven'],
    ['woman_shiloh', 109.6, 9.6, 'pray_arms_up'],
    ['pilgrim_biblical', 111.8, -6.2, 'idle'],
    ['pilgrim_biblical', 112.6, 3.2, 'daven'],
    ['woman_shiloh', 113.8, -2.4, 'daven'],
    ['pilgrim_biblical', 115.2, 6.8, 'pray_arms_up'],
    ['woman_shiloh', 114.4, -10.2, 'idle'],
  ];
  for (const [role, x, z, action] of listeners) {
    stage.actor(role, [x, 0.03, z], [92.5, 0], action);
  }
}

function woodBundle(): THREE.Group {
  const p = new PropModel();
  for (let i = 0; i < 7; i++) {
    const y = 0.05 + Math.floor(i / 3) * 0.085, z = ((i % 3) - 1) * 0.09;
    p.rod(i % 2 ? 'cedar' : 'endgrain', [-0.46, y, z], [0.46, y + 0.012, z], 0.043);
  }
  for (const x of SIGNS) p.box('cord', [0.03, 0.27, 0.3], [x * 0.25, 0.13, 0]);
  return p.finish('Bundle of altar wood');
}

/** Poses a man holding something before him in both hands. Runs after the stage's own walk pose. */
function offerBeforeHim(stage: Staging, rig: DetailedHumanRig, low = false): void {
  stage.animate(() => {
    rig.leftArm.rotation.set(low ? -0.45 : -0.72, 0, low ? 0.08 : -0.1);
    rig.rightArm.rotation.set(low ? -0.45 : -0.72, 0, low ? -0.08 : 0.1);
    rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = low ? -1.00 : -0.86;
  });
}

function carryWood(stage: Staging, rig: DetailedHumanRig): void {
  const wood = woodBundle();
  stage.grip(wood, rig.torso);
  wood.position.set(0, 0.16, 0.42);
  offerBeforeHim(stage, rig, true);
}

function basin(finish: Finish, filled?: Finish, rounded = false): THREE.Group {
  const p = new PropModel();
  // Pesach bezichin have rounded/pointed bottoms with zero flat base so blood cannot be set down and congeal (Pesachim 5:5).
  const profile = rounded
    ? [[0, 0], [0.03, 0.008], [0.08, 0.03], [0.145, 0.095], [0.165, 0.13], [0.15, 0.13], [0.07, 0.04], [0, 0.025]]
    : [[0, 0], [0.07, 0], [0.085, 0.02], [0.15, 0.1], [0.165, 0.13], [0.15, 0.13], [0.07, 0.035], [0, 0.03]];
  p.add(finish, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 18));
  if (filled) p.oval(filled, [0.14, 0.055, 0.14], [0, 0.11, 0]);
  return p.finish(rounded ? 'Pointed-bottom Pesach bazach' : 'Shallow bowl');
}

function tevesTamidEndures(stage: Staging): void {
  // Kevesh of Shlomo's 28 × 28 stepped stone altar: z 44 at the paving to z 14 at the top, 9.05 amos high, x ∈ [ax - 5, ax + 5].
  // Ascend EAST (+3.4, facing north) and descend WEST (-3.4, facing south) per Zevachim 62b, clear of permanent ramp Kohanim at ax ± 1.7.
  const [ax] = ERA_LAYOUT.bayis_rishon.altar;
  const ramp = (_: number, z: number) => THREE.MathUtils.clamp((9.05 * (44 - z)) / 30, 0.06, 9.05);
  [[3.4, 35, 21.5], [-3.4, 18.5, 33]].forEach(([dx, from, to], i) => {
    const kohen = stage.walk('kohen_white', [ax + dx!, ramp(0, from!), from!], [ax + dx!, ramp(0, to!), to!], 12, ramp,
      !i ? { en: 'Kohanim keep the altar fire', he: 'הכהנים שומרים על אש המזבח' } : undefined,
      !i ? 1.65 : undefined);
    if (!i) carryWood(stage, kohen);
  });
  // Perimeter walkway fire tender (clear of the 20×20 burning ash hearth) and tenufah Kohen on the Azarah floor east of the altar (Menachos 61a).
  stage.actor('kohen_white', [ax - 10.6, 9.05, 7.6], [ax, 2], 'idle');
  stage.actor('kohen_white', [2.5, 0.06, 5.5], [ax, 0], 'tenufah');
  // Silver-bowl Kohanim positioned cleanly in the midground, clear of the permanent silver Kohanim at [13, ±7] and Story card.
  for (const [x, z] of [[5.5, 11], [8.5, 13.5], [11.5, 10]] as const) {
    const kohen = stage.actor('kohen_white', [x, 0.06, z], [ax, 4], 'idle');
    const bowl = stage.grip(basin('silver'), kohen.torso);
    bowl.position.set(0, 0.24, 0.43);
    offerBeforeHim(stage, kohen, true);
  }
  // Levi'im choir aligned alongside the Bayis Rishon Duchan (clear of permanent singers at x = 19.9).
  for (const z of [-14, -17, -20]) stage.actor('levi_choir', [15.5, 0.06, z], [ax, 0], 'daven');

  // Distant dark eastern siege smoke rising beyond the Eastern Wall — uniting Bavel's siege with the enduring Tamid.
  // Higher lobe density & softer opacity keep the plumes blended smoothly below the upper sky edge.
  smoke(stage, [
    { at: [295, 12, -32], height: 112, radius: 22 },
    { at: [322, 10, -4], height: 126, radius: 26 },
    { at: [308, 11, 28], height: 116, radius: 23 },
    { at: [345, 8, 52], height: 108, radius: 24 },
  ], 22, 0x5c4f45, 0.26);
}

function waterJar(): THREE.Group {
  const p = new PropModel();
  p.add('clay', new THREE.LatheGeometry([[0, 0], [0.07, 0.01], [0.15, 0.13], [0.165, 0.27], [0.1, 0.4], [0.065, 0.46], [0.09, 0.51], [0.075, 0.51], [0.05, 0.45], [0, 0.42]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 16));
  for (const s of SIGNS) p.add('clay', new THREE.TorusGeometry(0.062, 0.013, 6, 12).translate(s * 0.13, 0.38, 0));
  return p.finish('Clay water jar');
}

/** Cut-stone water cistern fed from the Gichon spring, with blue water plane, pulley frame & clay pithoi. */
function chizkiyahuCistern(): THREE.Group {
  const p = new PropModel();
  // Stepped circular cut-stone base and thick cistern rim (sized ~3.2 m across to fit courtyard & carriers cleanly).
  p.add('stone', new THREE.CylinderGeometry(1.52, 1.68, 0.24, 16).translate(0, 0.12, 0));
  const rimShape = new THREE.Shape();
  rimShape.absarc(0, 0, 1.32, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.98, 0, TAU, true);
  rimShape.holes.push(hole);
  p.add('stone', new THREE.ExtrudeGeometry(rimShape, { depth: 0.72, bevelEnabled: false, curveSegments: 16 })
    .rotateX(-Math.PI / 2).translate(0, 0.22, 0));
  // Recessed dark lining & reflective blue water surface.
  p.add('char', new THREE.CylinderGeometry(0.97, 0.97, 0.34, 16).translate(0, 0.38, 0));
  p.add('water', new THREE.CylinderGeometry(0.96, 0.96, 0.05, 16).translate(0, 0.70, 0));
  // Carved limestone inlet channel feeding from the east.
  p.box('stone', [1.45, 0.32, 0.56], [1.82, 0.16, 0]);
  p.box('water', [1.22, 0.06, 0.26], [1.78, 0.31, 0]);
  // Timber pulley posts, crossbeam, rope, and suspended ceramic bucket.
  for (const s of SIGNS) {
    p.rod('cedar', [s * 1.18, 0.22, 0], [s * 1.18, 2.25, 0], 0.08, 0.068);
  }
  p.rod('cedar', [-1.32, 2.18, 0], [1.32, 2.18, 0], 0.075);
  p.add('cord', new THREE.TorusGeometry(0.12, 0.022, 6, 14).rotateX(Math.PI / 2).translate(0, 2.18, 0));
  p.rod('cord', [0, 2.15, 0], [0, 1.18, 0], 0.017);
  p.add('clay', new THREE.CylinderGeometry(0.16, 0.11, 0.26, 12).translate(0, 1.05, 0));
  p.add('water', new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12).translate(0, 1.16, 0));
  // Flanking stone-seated clay pithoi (kadei mayim).
  for (const [px, pz, scale] of [[-1.65, 0.75, 1.08], [-1.52, -0.82, 0.94], [1.22, 1.38, 0.98]] as const) {
    p.add('stone', new THREE.CylinderGeometry(0.26 * scale, 0.30 * scale, 0.13, 10).translate(px, 0.065, pz));
    p.add('clay', new THREE.LatheGeometry([
      [0, 0], [0.10, 0.02], [0.20, 0.18], [0.22, 0.36], [0.13, 0.52], [0.08, 0.60], [0.12, 0.66], [0.09, 0.66], [0.06, 0.58], [0, 0.53],
    ].map(([r, y]) => new THREE.Vector2(r! * scale, y! * scale)), 14).translate(px, 0.12, pz));
  }
  return p.finish('Chizkiyahu cistern and kadei mayim');
}

/** Cedar-post plain woven linen shade awning over the rationing table with wicker grain baskets & loaves. */
function rationCanopy(): THREE.Group {
  const p = new PropModel();
  // Rationing table
  p.box('cedar', [3.0, 0.08, 0.96], [0, 0.72, 0]);
  for (const x of SIGNS) for (const z of SIGNS) p.box('cedar', [0.09, 0.7, 0.09], [x * 1.35, 0.35, z * 0.36]);
  // Short row of barley loaves: bread is dwindling.
  for (let i = 0; i < 4; i++) p.oval('bread', [0.16, 0.065, 0.125], [-1.14 + i * 0.38, 0.82, 0.04]);
  // Measuring cup & clay bowls
  p.add('clay', new THREE.CylinderGeometry(0.21, 0.13, 0.16, 14, 1).translate(0.95, 0.83, 0.05));
  p.add('clay', new THREE.CylinderGeometry(0.11, 0.08, 0.18, 12).translate(0.54, 0.84, -0.18));
  // Woven wicker grain baskets under and beside the table
  for (const [bx, bz, r] of [[-0.95, -0.82, 0.32], [0.15, -0.88, 0.28], [1.95, 0.25, 0.34]] as const) {
    p.add('wicker', new THREE.CylinderGeometry(r, r * 0.78, 0.36, 12).translate(bx, 0.18, bz));
    p.oval('flour', [r * 0.88, 0.10, r * 0.88], [bx, 0.35, bz]);
  }
  // Cedar-post plain woven linen awning (zero symbols)
  for (const x of SIGNS) for (const z of SIGNS) {
    p.rod('cedar', [x * 1.85, 0, z * 1.32], [x * 1.85, 2.35 + (z < 0 ? 0.22 : 0), z * 1.32], 0.065);
  }
  p.rod('cedar', [-1.95, 2.55, -1.32], [1.95, 2.55, -1.32], 0.055);
  p.rod('cedar', [-1.95, 2.34, 1.32], [1.95, 2.34, 1.32], 0.055);
  p.add('linen', new THREE.BoxGeometry(4.1, 0.05, 3.05).rotateX(0.08).translate(0, 2.47, 0));
  return p.finish('Shaded rationing table and wicker grain baskets');
}

/**
 * "They built a siege wall against it round about" (Melachim II 25:1). The bank and the camps stand outside the city, in
 * metres: on the slope across Nachal Kidron, south of the tip of Ir David, and across Gei Ben Hinnom south and south-west of
 * the Broad Wall. It passes between Ir David and the reservoir of the Siloam dam (z 842 to 878), which `firstTempleArchaeology.ts`
 * draws, so the city is cut off from that water. `jerusalemWalls.ts` has the lines of the walls.
 */
const TEVES_SIEGE_RING: readonly (readonly [x: number, z: number])[] = [
  [318, 400], [312, 485], [300, 570], [280, 650], [250, 725], [190, 772], [112, 787], [21, 768],
  [-75, 752], [-160, 746], [-245, 722], [-325, 670], [-400, 610], [-470, 540], [-530, 460],
];

function tevesWaterRation(stage: Staging): void {
  // Rainwater cistern (bor, Middos 5:4) clearly separated from both carriers (x ≤ 0.2) and rationing canopy (x ≥ 10.7).
  stage.put(chizkiyahuCistern(), [6.8, 0.03, 219.8], 0.32);
  stage.put(rationCanopy(), [13.8, 0.03, 226.2], Math.PI / 2);
  // Watch-brazier placed clear outside the south edge of the linen rationing awning (z > 230.26).
  stage.put(watchBrazier(false), [13.6, 0.03, 231.6]);
  const rationGlow: { at: Vec3; radius: number }[] = [{ at: [13.6, 2.42, 231.6], radius: 2.3 }];

  // Carriers cradle their clay water jars cleanly against the right hip/shoulder (-X matches rig.rightArm!).
  const carriers: readonly (readonly [Role, number, number, number])[] = [
    ['woman_shiloh', -4.8, 236, 218], ['woman_shiloh', -2.0, 241, 222.5], ['pilgrim_biblical', 0.4, 232, 214],
  ];
  carriers.forEach(([role, x, from, to], i) => {
    const rig = stage.walk(role, [x, 0.03, from], [x, 0.03, to], 13, undefined,
      i === 0 ? { en: 'Water for the besieged city', he: 'מים לעיר הנצורה' } : undefined,
      i === 0 ? 1.65 : undefined);
    const jar = stage.grip(waterJar(), rig.torso);
    jar.position.set(-0.24, 0.16, 0.16);
    jar.rotation.set(0.18, 0, 0.14);
    stage.animate(() => {
      rig.rightArm.rotation.set(-0.92, 0, 0.24);
      rig.rightForearm.rotation.set(-1.32, 0, 0.18);
    });
  });

  // Extra kadei mayim jars beside the rationing station
  for (let i = 0; i < 4; i++) stage.put(waterJar(), [17.4 + (i % 2) * 0.9, 0.03, 222.8 + i * 1.45]);
  stage.actor('pilgrim_biblical', [15.5, 0.03, 226.2], [8, 226], 'tenufah', { en: 'Sharing out the bread', he: 'חלוקת הלחם במידה' });
  for (const [role, x, z] of [['woman_shiloh', 10.6, 224.2], ['pilgrim_biblical', 9.9, 227.6], ['woman_shiloh', 8.9, 230.6]] as const) {
    stage.actor(role, [x, 0.03, z], [15.5, 226], 'idle');
  }

  // Rough-stone rampart merlons and flanking watch-braziers along the South Wall (leaving South Gate [-8, +8] clear).
  const southDress = new PropModel();
  rampartMerlons(southDress, -34, -9.5, 248.8, RISHON_RAMPART, true, 3.4);
  rampartMerlons(southDress, 9.5, 34, 248.8, RISHON_RAMPART, true, 3.4);
  stage.put(southDress.finish('South rampart merlons'), [0, 0, 0]);
  for (const bx of [-9.5, 9.5]) {
    stage.put(watchBrazier(false), [bx, RISHON_RAMPART, 247.65]);
    rationGlow.push({ at: [bx, RISHON_RAMPART + 2.35, 247.65], radius: 2.9 });
  }
  embers(stage, rationGlow);

  // Pull defenders inward so all 4 stand clearly visible against the distant southern siege ridge.
  for (const x of [-25, -15, 15, 25]) {
    stage.actor('pilgrim_biblical', [x, RISHON_RAMPART, 247.6], [x * 1.2, 650], x === 15 ? 'daven' : 'idle',
      x === -15 ? { en: 'Defenders on the wall', he: 'המגינים על החומה' } : undefined);
  }
  siegeLines(stage, TEVES_SIEGE_RING.map(([x, z]) => [x / AMAH, z / AMAH] as const), {
    smokeColor: 0x3e3530,
    smokeOpacity: 0.50,
    smokeHeight: 230,
    smokeRadius: 24,
    fireRadius: 14,
    tentScale: 1.45,
    bankStep: 12,
  });
}

function tevesBroadWallWatch(stage: Staging): void {
  // Exact world coordinates matching `buildRishonBroadWall()` in `src/builders/jerusalemCity.ts`.
  // Broad Wall spans x ∈ [-423.3, -358.3] m ([-881.88, -746.46] amos), z = 222.3 m (463.13 amos), thickness 6.8–7.0 m.
  const wallDress = new PropModel();
  rampartMerlons(wallDress, -877, -752, BROAD_WALL_Z - 5.9, 0, true, 4.4, (x) => broadWallTopY(x));
  stage.put(wallDress.finish('Broad Wall rampart merlons'), [0, 0, 0]);

  const braziers: { at: Vec3; radius: number }[] = [];
  for (const bx of [-864, -817, -770]) {
    const by = broadWallTopY(bx);
    stage.put(watchBrazier(false), [bx, by, BROAD_WALL_Z - 3.6]);
    braziers.push({ at: [bx, by + 2.35, BROAD_WALL_Z - 3.6], radius: 3.4 });
  }
  embers(stage, braziers);
  smoke(stage, braziers.map(({ at }) => ({ at: [at[0], at[1] + 0.5, at[2]] as Vec3, height: 10.5, radius: 3.4 })), 7, 0x5d5146, 0.16);

  // Defenders and shofar watchmen standing flush on the exact stepped courses of the Broad Wall.
  const watchPosts: readonly (readonly [number, boolean, Action])[] = [
    [-868, false, 'daven'],
    [-850, true, 'blow_trumpet'],
    [-830, false, 'idle'],
    [-810, false, 'pray_arms_up'],
    [-790, true, 'blow_trumpet'],
    [-768, false, 'idle'],
  ];
  watchPosts.forEach(([x, horn, action]) => {
    const y = broadWallTopY(x);
    // Offset label onto the western watchman & lift it cleanly above the middle defender/brazier silhouette.
    const label = x === -850 ? { en: 'Defenders on the Broad Wall', he: 'המגינים על החומה הרחבה' } : undefined;
    const defender = stage.actor('pilgrim_biblical', [x, y, BROAD_WALL_Z - 1.2], [x - 80, 220], action, label, label ? 1.55 : undefined);
    if (horn) soundShofar(stage, defender);
    else if (x === -830) stage.animate(() => { defender.rightArm.rotation.x = -1.45; defender.rightForearm.rotation.x = -0.1; });
  });

  // Compacted-earth roofs, cedar beam ends & shadowed doorways matched cleanly to the exact Mishneh house instances.
  const roofAnchor = new THREE.Group();
  roofAnchor.name = 'Mishneh compacted-earth roofs anchor';
  stage.put(roofAnchor, [0, 0, 0]);
  let roofsBuilt = false;
  stage.animate(() => {
    if (roofsBuilt) return;
    const homes = roofAnchor.parent?.parent?.getObjectByName('mishneh-four-room-houses');
    if (!(homes instanceof THREE.InstancedMesh) || homes.count === 0) return;
    roofsBuilt = true;
    const parts: THREE.BufferGeometry[] = [];
    const paintBox = (sx: number, sy: number, sz: number, tx: number, ty: number, tz: number, hex: number): void => {
      const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
      g.translate(tx, ty, tz);
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
      }
      const n = g.getAttribute('position').count;
      const c = new THREE.Color(hex);
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(g);
    };
    // Transverse room packed-earth roof + two side-room flat earth roofs + cedar beams + recessed doorway lintel
    paintBox(9.85, 0.14, 2.95, 0, 3.85, -4.25, 0x9c8260);
    for (const s of SIGNS) {
      paintBox(2.68, 0.12, 8.55, s * 3.35, 3.29, 1.65, 0x937a59);
      for (const bz of [-1.8, 0.4, 2.6, 4.8]) {
        paintBox(0.32, 0.14, 0.14, s * 1.92, 3.12, bz, 0x5c3e26);
      }
    }
    paintBox(1.75, 1.70, 0.16, 0, 0.85, 5.95, 0x3b2a1d);
    paintBox(2.1, 0.18, 0.28, 0, 1.84, 5.95, 0x6c4a2e);
    const roofGeo = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    const roofMat = standard(0xffffff, 0.94, 0.0, true);
    const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, homes.count);
    roofInst.name = 'Mishneh compacted-earth roofs';
    roofInst.castShadow = false;
    roofInst.receiveShadow = true;
    const mat4 = new THREE.Matrix4();
    homes.updateWorldMatrix(true, false);
    roofAnchor.updateWorldMatrix(true, false);
    const invParent = new THREE.Matrix4().copy(roofAnchor.matrixWorld).invert();
    for (let i = 0; i < homes.count; i++) {
      homes.getMatrixAt(i, mat4);
      mat4.premultiply(homes.matrixWorld).premultiply(invParent);
      roofInst.setMatrixAt(i, mat4);
    }
    roofInst.instanceMatrix.needsUpdate = true;
    roofAnchor.add(roofInst);
  });

  // Distant Babylonian siege line across the rising western/northern hillside ridges beyond the valley.
  const ridgeArc: [number, number][] = [
    [-1125, 438],
    [-1063, 323],
    [-979, 240],
    [-875, 198],
    [-760, 198],
    [-656, 240],
  ];
  siegeLines(stage, ridgeArc, {
    smokeColor: 0x3b322c,
    smokeOpacity: 0.54,
    smokeHeight: 96,
    smokeRadius: 13,
    fireRadius: 11,
    tentScale: 1.55,
  });
}

/** Yom Tov families in the outer court of Bayis Shlishi, in rows on both sides of a clear aisle. `at` maps row and place to the paving. */
function festiveFamilies(stage: Staging, rows: number, places: number, at: (side: number, row: number, i: number) => Vec3,
  look: readonly [number, number], rejoice: boolean): void {
  const people: Record<'modern_frum' | 'woman_modern' | 'child_modern', CrowdSpot[]> = { modern_frum: [], woman_modern: [], child_modern: [] };
  for (const s of SIGNS) for (let row = 0; row < rows; row++) for (let i = 0; i < places; i++) {
    const spot = at(s, row, i);
    const child = (i * 3 + row) % 7 === 2;
    // Men stand on the one side and women on the other, with children beside both.
    const kind = child ? 'child_modern' : s > 0 ? 'modern_frum' : 'woman_modern';
    people[kind].push({ at: spot, yaw: facing(spot[0], spot[2], look[0], look[1]), scale: 0.93 + ((i * 5 + row) % 6) * 0.024,
      variant: kind === 'modern_frum' ? (i + row * 2) % MODERN_STYLES.length : kind === 'woman_modern' ? (i + row) % 4 : 0 });
  }
  for (const [dress, spots] of Object.entries(people) as [CrowdDress, CrowdSpot[]][]) crowd(stage, dress, spots, false, rejoice);
}

function trumpetPair(stage: Staging, at: readonly Vec3[], look: readonly [number, number], label?: BilingualText): void {
  at.forEach((spot, i) => {
    const kohen = stage.actor('kohen_white', spot, look, 'blow_trumpet', i ? undefined : label);
    stage.grip(playTrumpet(), kohen.handHold).rotation.x = -2.62;
  });
}

function lyrePlayers(stage: Staging, at: readonly Vec3[], look: readonly [number, number], label?: BilingualText): void {
  at.forEach((spot, i) => {
    const levi = stage.actor('levi_choir', spot, look, 'play_harp', i ? undefined : label);
    stage.grip(playLyre(), leftPalm(levi)).rotation.x = 1.33;
  });
}

/** Plain woven festive standard (gold, white linen, or techeiles — zero emblems/iconography). */
function festiveBanner(cloth: 'gold' | 'linen' | 'techeiles'): THREE.Group {
  const p = new PropModel();
  p.add('stone', new THREE.CylinderGeometry(0.28, 0.34, 0.22, 8).translate(0, 0.11, 0));
  p.rod('cedar', [0, 0.2, 0], [0, 4.35, 0], 0.055, 0.04);
  p.oval('bronze', [0.09, 0.11, 0.09], [0, 4.42, 0]);
  p.rod('bronze', [0, 4.05, 0], [0.98, 4.05, 0], 0.026);
  p.box(cloth, [0.92, 1.85, 0.035], [0.49, 3.08, 0]);
  return p.finish('Plain festive woven standard');
}

function tevesJoy(stage: Staging): void {
  // Respect active optional ezras_nashim_third floor and hide crossing ambient circuit during the festival gathering.
  const courtY = thirdOuterCourtY(stage);
  stage.host.hideByName?.('har_hakafah_pilgrims');
  // Organic semicircular clusters of contemporary Yom Tov families clearing ezrasNashimThird steps (ending x=120.5),
  // corner Lishkos (|z| ∈ [43, 65]), and east wall (x = 183.5).
  festiveFamilies(stage, 4, 9, (s, row, i) => {
    const arc = Math.sin((i / 8) * Math.PI) * 3.8;
    const x = 133 + i * 4.75 + Math.sin(i * 1.7 + row * 1.3) * 1.25;
    const z = s * (8.6 + row * 4.35 + arc + Math.cos(i * 2.4 + row) * 0.7);
    return [x, courtY, z];
  }, [INNER_EAST.face, 0], true);

  // Silver trumpeters clearly east of the 15 semicircular steps (safe against ezrasNashimThird).
  trumpetPair(stage, [[127, courtY, 8.5], [127, courtY, -8.5]], [195, 0],
    { en: 'Silver trumpets greet the dawn', he: 'חצוצרות הכסף מקדמות את השחר' });

  // Levi'im orchestra arc flanking the trumpeters with gleaming cedar & gold lyres.
  lyrePlayers(stage, [
    [124.5, courtY, 14], [126.5, courtY, 18], [128.5, courtY, 22],
    [124.5, courtY, -14], [126.5, courtY, -18], [128.5, courtY, -22],
  ], [190, 0], { en: 'Levi’im play in rejoicing', he: 'שירת הלוויים בשמחה' });

  // Plain gold, white linen & techeiles festive standards + warm festival bronze braziers (zero PointLights).
  const palette = ['gold', 'linen', 'techeiles', 'gold'] as const;
  [135, 144, 153, 162].forEach((bx, idx) => {
    for (const s of SIGNS) {
      stage.put(festiveBanner(palette[idx]!), [bx, courtY, s * 6.2], s > 0 ? Math.PI : 0);
    }
  });
  const festGlow: { at: Vec3; radius: number }[] = [];
  for (const bx of [130.5, 148.5, 166.5]) {
    for (const s of SIGNS) {
      stage.put(watchBrazier(true), [bx, courtY, s * 6.2]);
      festGlow.push({ at: [bx, courtY + 2.38, s * 6.2], radius: 2.5 });
    }
  }
  embers(stage, festGlow);
}

/** Square sapphire Luchos, a cubic pair as in Bava Basra 14a: six tefachim high and wide, three thick. */
function buildLuchosRemembranceProp(): THREE.Group {
  const p = new PropModel();
  const t = AMAH / 6;
  // Linen-draped teaching table with subtle gold edge trim (avoids bare wood inside Kodesh HaKodashim).
  p.box('linen', [2.05, 0.1, 0.78], [0, 0.24, 0]);
  p.box('gold', [2.07, 0.025, 0.80], [0, 0.20, 0]);
  for (const x of SIGNS) for (const z of SIGNS) p.box('gold', [0.08, 0.2, 0.08], [x * 0.90, 0.1, z * 0.28]);
  p.box('marble', [1.96, 0.02, 0.7], [0, 0.3, 0]);
  for (const s of SIGNS) {
    const x = -0.56 + s * 0.26;
    p.box('sapphire', [6 * t, 6 * t, 3 * t], [x, 0.31 + 3 * t, 0]);
    // Written on both faces ("mizeh umizeh hem kesuvim", Shemos 32:15; Shabbos 104a).
    for (const face of SIGNS) {
      for (let line = 0; line < 5; line++) {
        p.box('engraving', [4.4 * t, 0.016, 0.008], [x, 0.31 + (1.1 + line * 0.95) * t, face * (1.5 * t + 0.003)]);
      }
    }
  }
  // Fragments of the first Luchos matching the 3-tefach thickness (~0.22 m) of the whole tablets, resting flush.
  const shards: readonly (readonly [number, number, number, number, number])[] = [
    [0.18, 0.18, 0.14, 0.15, 0.2], [0.40, 0.21, 0.19, 0.13, -0.3], [0.62, 0.16, 0.13, 0.17, 0.7],
    [0.82, 0.18, 0.16, 0.13, 0.1], [0.28, 0.13, 0.11, -0.12, 0.9], [0.52, 0.19, 0.14, -0.13, 0.35], [0.76, 0.15, 0.12, -0.14, -0.6],
  ];
  shards.forEach(([x, w, h, z, turn]) => {
    const shape = new THREE.Shape([[-w, -0.06], [w * 0.7, -h * 0.8], [w, h * 0.35], [w * 0.1, h], [-w * 0.8, h * 0.45]]
      .map(([a, b]) => new THREE.Vector2(a! * 0.62, b! * 0.62)));
    p.add('sapphire', new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1 })
      .rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.318, z));
  });
  return p.finish('Luchos and their fragments');
}

function tammuzLuchos(stage: Staging): void {
  // The stand is a teaching aid beside the Aron resting flush on the 0.052 mishkan floor (Berachos 8b; Bava Basra 14b).
  const luchos = stage.put(buildLuchosRemembranceProp(), [-121.7, 0.052, -3.25], 0.25);
  // Subtle glow strictly on sapphire stones and engravings (not on marble/linen/gold support).
  const sapHex = finishes.sapphire[0];
  const engHex = finishes.engraving[0];
  luchos.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      const hex = object.material.color.getHex();
      if (hex === sapHex || hex === engHex) {
        object.material.emissive.copy(object.material.color);
        object.material.emissiveIntensity = 0.34;
      }
    }
  });
}

/** The line of the north wall of Har HaBayis, its outer face, at x. */
const northWallZ = (x: number) => {
  const { nw, ne } = HERODIAN_AMOS;
  return lerp(nw[1], ne[1], (x - nw[0]) / (ne[0] - nw[0]));
};

function tammuzWallBreach(stage: Staging): void {
  // The wall of the city runs outside Har HaBayis. Its broken stretch lies beyond the northern stoa.
  const p = new PropModel();
  const top = 16;
  for (let i = 0; i < 40; i++) {
    const x = -110 + i * 8;
    const open = Math.abs(x - 62);
    const z = northWallZ(x) - 92;
    const ground = Math.min(terrainY(x - 4, z), terrainY(x + 4, z)) - 3;
    if (open < 13) {
      // Staggered low broken sill across the breach base instead of a clean sheer rectangular gap.
      const sill = ground + 3.2 + (i % 3) * 1.6;
      p.box('rubble', [8.08 * AMAH, (sill - ground) * AMAH, 6.2 * AMAH], [x * AMAH, (sill + ground) / 2 * AMAH, z * AMAH]);
      continue;
    }
    const crest = open < 42 ? lerp(-6, top, (open - 13) / 29) + ((i * 3) % 4) * 1.45 - 1.2 : top;
    p.box('rubble', [8.04 * AMAH, (crest - ground) * AMAH, 6 * AMAH], [x * AMAH, (crest + ground) / 2 * AMAH, z * AMAH]);
    if (open >= 42) {
      p.box('rubble', [4 * AMAH, 2.4 * AMAH, 2 * AMAH], [x * AMAH, (crest + 1.2) * AMAH, (z - 2) * AMAH]);
    } else if (open >= 15) {
      // Broken jagged merlon teeth stepping down both breach shoulders.
      const toothH = lerp(1.0, 2.5, (open - 15) / 27) * (i % 2 ? 1.15 : 0.72);
      p.box(i % 3 ? 'stone' : 'rubble', [(2.4 + (i % 2) * 1.6) * AMAH, toothH * AMAH, 2.2 * AMAH],
        [(x + (x < 62 ? -1.4 : 1.4)) * AMAH, (crest + toothH * 0.5) * AMAH, (z - 1.2) * AMAH]);
    }
  }
  // Sloped mound of drafted limestone ashlar rubble scaled cleanly in amos directly before the breach.
  for (let i = 0; i < 88; i++) {
    const spread = ((i * 0.618) % 1) - 0.5;
    const depth = ((i * 0.414) % 1) - 0.42;
    const x = 62 + spread * 42;
    const z = northWallZ(62) - 92 + depth * 28;
    const dist = Math.hypot((x - 62) / 18, (z - (northWallZ(62) - 92)) / 12);
    const mound = Math.max(0, 1 - dist * 0.68) * 7.5 * AMAH;
    const s = 0.65 + (i % 4) * 0.22;
    p.add(i % 3 ? 'rubble' : 'stone', new THREE.BoxGeometry(1.5 * s, 0.9 * s, 1.05 * s).rotateY(i * 1.17).rotateZ(((i % 5) - 2) * 0.14)
      .translate(x * AMAH, terrainY(x, z) * AMAH + mound + (0.28 + (i % 3) * 0.25) * AMAH, z * AMAH));
  }
  stage.put(p.finish('Breached wall of the city'), [0, 0, 0]);
  smoke(stage, [[30, 6], [62, 0], [92, 8], [-40, 18], [138, 16]].map(([x, back], i): Plume => {
    const z = northWallZ(x!) - 96 - back!;
    return { at: [x!, terrainY(x!, z) + 8, z], height: 92 + (i % 3) * 18, radius: 28 };
  }), 12, 0x5c534b, 0.46);
  // Defenders on the flat roof of the northern stoa, behind its outer parapet (`stoas()` in templeEras.ts: 18 + 2.7),
  // and a ground line flush on the finished esplanade flagstone top (0.015 amos) inside the camera frustum.
  [28, 37, 47, 57, 68, 80].forEach((x, idx) => {
    const def = stage.actor('pilgrim_herodian', [x, 20.7, northWallZ(x) + 9], [x, -700], x === 47 ? 'pray_arms_up' : 'idle',
      x === 37 ? { en: 'Defenders on the northern rampart', he: 'המגינים על החומה הצפונית' } : undefined);
    tintActorGarment(stage, def, DEFENDER_TUNICS[idx % DEFENDER_TUNICS.length]!);
  });
  for (let i = 0; i < 12; i++) {
    const x = 16 + i * 5.6;
    const def = stage.actor(i % 4 === 1 ? 'tanna_sage' : 'pilgrim_herodian', [x, 0.015, -460 + (i % 2) * 4], [58, -560], i % 4 === 1 ? 'daven' : 'idle');
    if (i % 4 !== 1) tintActorGarment(stage, def, DEFENDER_TUNICS[(i + 3) % DEFENDER_TUNICS.length]!);
  }
}

function wickerBasket(ground = false): THREE.Group {
  const p = new PropModel();
  p.add('wicker', new THREE.LatheGeometry([[0, 0.02], [0.4, 0.02], [0.56, 0.62], [0.6, 0.66], [0.56, 0.7], [0.5, 0.63], [0.36, 0.08], [0, 0.08]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 20));
  for (let ring = 0; ring < 5; ring++) {
    p.add('cord', new THREE.TorusGeometry(0.425 + ring * 0.034, 0.018, 5, 20).rotateX(Math.PI / 2).translate(0, 0.12 + ring * 0.12, 0));
  }
  if (ground) {
    for (const s of SIGNS) {
      p.add('cord', new THREE.TorusGeometry(0.11, 0.016, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(s * 0.56, 0.70, 0));
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      p.rod('cord', [0.55 * Math.cos(a), 0.66, 0.55 * Math.sin(a)], [0, 1.6, 0], 0.014);
    }
  }
  return p.finish('Empty wicker basket');
}

function tammuzTamidCeases(stage: Staging): void {
  // Suppress all active ambient attendants so the Kohanim truly bow in silence after the Tamid ceases.
  stage.host.replaceFixed?.(
    'Bayis Sheni',
    'silver-1', 'silver--1', 'service-1', 'service--1', 'north-1', 'north--1',
    'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'ramp-3',
    'wash-east', 'wash-south', 'blessing-1', 'blessing--1', 'entry-1', 'entry--1',
  );
  // Mount hanging baskets south of Lishkas HaMelach's exposed front wall (z = -55.5, clear of doorway x ∈ [11, 15] & HaParvah x <= 3).
  const beam = 28.6, face = -54.0;
  [[6.0, 21.0], [9.3, 23.6]].forEach(([x, y], i) => {
    const gear = new PropModel();
    // Timber wall beam + angled support corbel anchored to the front parapet (z = -55.5), anchor rope tied to floor stone cleat.
    gear.rod('cedar', [0, beam * AMAH, -1.6], [0, (beam + 0.45) * AMAH, 0.25], 0.14);
    gear.rod('cedar', [0, (beam - 1.8) * AMAH, -1.55], [0, beam * AMAH, -0.15], 0.09);
    gear.rod('cord', [0, y! * AMAH + 1.58, 0], [0, (beam + 0.42) * AMAH, 0.06], 0.024);
    gear.rod('cord', [0.1, AZARAH_FLOOR * AMAH + 0.14, -0.45], [0.1, (beam + 0.42) * AMAH, 0.14], 0.02);
    gear.box('stone', [0.36, 0.22, 0.36], [0.1, AZARAH_FLOOR * AMAH + 0.11, -0.45]);
    stage.put(gear.finish('Beam and ropes'), [x!, 0, face]);
    const basket = stage.put(wickerBasket(), [x!, y!, face], i);
    stage.animate((elapsed) => {
      basket.rotation.y = i + 0.35 * Math.sin(elapsed * 0.5 + i);
      basket.rotation.z = 0.03 * Math.sin(elapsed * 0.8 + i * 2);
    });
  });
  const basketAoMat = new THREE.MeshBasicMaterial({ color: 0x16110d, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.FrontSide });
  const basketAoGeo = new THREE.CircleGeometry(0.56, 18).rotateX(-Math.PI / 2);
  stage.host.onDispose(() => { basketAoMat.dispose(); basketAoGeo.dispose(); });
  // Place both empty baskets fully onto flat Ezras Kohanim pavement (x <= 9.0, y = AZARAH_FLOOR = 16.04).
  for (const [x, z, yaw] of [[8.6, -21.2, 0.2], [7.2, -23.6, 1.4]] as const) {
    const basket = wickerBasket();
    const ao = new THREE.Mesh(basketAoGeo, basketAoMat);
    ao.position.set(0, 0.012, 0);
    ao.castShadow = false;
    ao.receiveShadow = false;
    basket.add(ao);
    stage.put(basket, [x, AZARAH_FLOOR, z], yaw);
  }
  const mourners: readonly (readonly [number, number])[] = [[6.5, -12], [8.6, -15.4], [6.6, -18.6], [9.4, -9.2], [4.8, -21.6]];
  const mournerRigs = mourners.map(([x, z], i) =>
    stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-13, z * 0.5], i % 2 ? 'daven' : 'weep',
      i === 1 ? { en: 'The Tamid has ceased', he: 'בטל התמיד' } : undefined),
  );
  // Soften mourner postures into quiet bowed stillness toward the Mizbeach (hands low, clear of foreground baskets).
  stage.animate((elapsed) => {
    mournerRigs.forEach((rig, i) => {
      const sway = Math.sin(elapsed * 1.15 + i * 0.9) * 0.03;
      rig.torso.rotation.x = 0.26 + sway;
      rig.head.rotation.x = 0.30 + sway * 0.8;
      rig.leftArm.rotation.set(-0.32, 0, -0.14);
      rig.rightArm.rotation.set(-0.34, 0, 0.14);
      rig.leftForearm.rotation.set(-0.62, 0, 0);
      rig.rightForearm.rotation.set(-0.62, 0, 0);
    });
  });
  stage.actor('kohen_white', [7.4, AZARAH_FLOOR, -4.6], [-13, -4.6], 'prostrate');
}

function tammuzJoy(stage: Staging): void {
  sealOuterEastGate(stage);
  const courtY = thirdOuterCourtY(stage);
  festiveFamilies(stage, 5, 6, (s, row, i) => [127 + i * 5.4 + Math.cos(row + i) * 0.8, courtY, s * (8.6 + row * 4.1 + Math.sin(i * 1.9) * 0.5)],
    [INNER_EAST.face, 0], true);
  trumpetPair(stage, [[121, courtY, 8.4], [121, courtY, -8.4]], [165, 0]);
  lyrePlayers(stage, [[121, courtY, 12.4], [121, courtY, 16], [121, courtY, -12.4], [121, courtY, -16]], [165, 0],
    { en: 'Levi’im & Kohanim proclaim the restored Tamid', he: 'הלוויים והכהנים מבשרים את שמחת התמיד המחודש' });
}

function avFirstTempleDusk(stage: Staging): void {
  const { house } = ERA_LAYOUT.bayis_rishon;
  // Smoke and a low red light above the roof. The burning itself is not shown.
  smoke(stage, [[-76, -8], [-90, 7], [-104, -6], [-118, 8], [-130, -3]].map(([x, z], i): Plume => (
    { at: [x!, house.height - 5, z!], height: 80 + (i % 3) * 13, radius: 11 })), 13, 0x40383a, 0.62);
  embers(stage, [-72, -86, -100, -114, -128].map((x, i) => ({ at: [x, house.height + 1.4, (i % 2 ? 1 : -1) * 8] as Vec3, radius: 9 })),
    (time) => 0.45 + 0.35 * ease(time / 10));
  const mourners: readonly (readonly [Role, number, number, Action])[] = [
    ['pilgrim_biblical', 42, 13, 'weep'], ['pilgrim_biblical', 45.5, 17, 'daven'], ['pilgrim_biblical', 41, 20.5, 'prostrate'],
    ['woman_shiloh', 43, -15, 'weep'], ['woman_shiloh', 46, -19, 'daven'], ['pilgrim_biblical', 41, -11, 'weep'],
    ['kohen_white', 37, 8.5, 'weep'], ['kohen_white', 37.5, -7.5, 'daven'],
  ];
  mourners.forEach(([role, x, z, action]) => {
    stage.actor(role, [x, 0.03, z], [-68, 0], action);
  });
  // Anchor the callout in the open Azarah foreground before the burning Sanctuary rather than over the outer wall.
  stage.actor('kohen_white', [-40, 0.06, 16], [-68, 0], 'weep', { en: 'The eve of the tenth of Av', he: 'ליל עשרה באב' });
}

function sanctuaryKey(): THREE.Group {
  const p = new PropModel();
  p.add('gold', new THREE.TorusGeometry(0.095, 0.021, 8, 20).translate(0, -0.1, 0));
  p.rod('gold', [0, 0, 0], [0, 0.46, 0], 0.021);
  for (const y of [0.04, 0.09]) p.add('gold', new THREE.TorusGeometry(0.026, 0.011, 6, 14).rotateX(Math.PI / 2).translate(0, y, 0));
  // An ancient elbow bit with three teeth.
  p.rod('gold', [0, 0.45, 0], [0.16, 0.45, 0], 0.018);
  for (let i = 0; i < 3; i++) p.box('gold', [0.022, 0.085, 0.026], [0.06 + i * 0.047, 0.405, 0]);
  return p.finish('Golden key of the Heichal');
}

const SHENI_ROOF = 112.0; // Exact `top100` Ulam lime deck in `buildSheni()`.

function avKeysHeavenward(stage: Staging): void {
  const spots: readonly (readonly [number, number])[] = [[-57, 0], [-58.8, 5.2], [-58.8, -5.2], [-61.5, 9.6], [-61.5, -9.6], [-64.2, 3.2], [-64.2, -3.2]];
  const keys = spots.map(([x, z], i) => {
    const kohen = stage.actor('kohen_white', [x, SHENI_ROOF, z], [-30, z * 0.6], 'idle',
      i === 0 ? { en: 'Young Kohanim return the keys', he: 'פרחי כהונה משיבים את המפתחות' } : undefined,
      i === 0 ? 2.85 : undefined);
    // Youthful scale representing pirchei kehunah (Taanis 29a).
    kohen.root.scale.setScalar(0.93);
    stage.animate((elapsed, time) => {
      const lift = 0.72 + 0.28 * ease((time - 0.3 - i * 0.14) / 1.8);
      kohen.leftArm.rotation.set(-2.5 * lift, 0, 0.28 * lift);
      kohen.rightArm.rotation.set(-2.6 * lift, 0, -0.24 * lift);
      kohen.leftForearm.rotation.x = kohen.rightForearm.rotation.x = lerp(-0.7, -0.16, lift);
      kohen.head.rotation.x = -0.36 * lift + 0.02 * Math.sin(elapsed + i);
    });
    return { kohen, key: stage.put(sanctuaryKey(), [x, SHENI_ROOF + 3, z]), x, z, start: 1.2 + i * 0.22 };
  });
  const palm = new THREE.Vector3();
  stage.animate((elapsed, time) => {
    keys.forEach(({ kohen, key, start }, i) => {
      kohen.root.updateMatrixWorld(true);
      setWorldPosition(key, kohen.handHold.getWorldPosition(palm));
      const flight = Math.max(0, time - start);
      // Seat each key cleanly in the palm prior to release, then glide upward visibly before fading.
      const release = Math.min(1, flight * 4);
      key.position.y += 0.04 * (1 - release) + Math.max(0, 1.6 * flight - 0.04 * flight * flight);
      key.position.x += 0.08 * Math.sin(i * 2.2) * flight;
      key.rotation.set(-0.35 + 0.55 * Math.min(1, flight), elapsed * 0.4 + i + flight * 0.9, 0.12);
      key.scale.setScalar(Math.max(0.0001, 0.95 * (1 - ease((flight - 6.8) / 2.6))));
    });
  });
  const rising = veil(stage, 'Light about the rising keys', keys.length * 2, 0xffd27a, THREE.AdditiveBlending, [0, 0, 0]);
  stage.animate((elapsed, time) => {
    keys.forEach(({ key, start }, i) => {
      const bright = (0.35 + 0.65 * ease((time - start + 0.4) / 1.2)) * (1 - ease((time - start - 6.8) / 2.6));
      for (let j = 0; j < 2; j++) {
        const r = (0.48 + j * 0.36) * (0.92 + 0.08 * Math.sin(elapsed * 2 + i));
        rising.set(i * 2 + j, key.position.x, key.position.y + 0.16, key.position.z, r, r, (0.5 - j * 0.25) * bright);
      }
    });
  });
  smoke(stage, [[-92, -24], [-112, 20], [-134, -12], [-84, 24]].map(([x, z]): Plume => (
    { at: [x!, SHENI_ROOF + 1, z!], height: 48, radius: 17 })), 14, 0x5c504b, 0.28);
}

let kotelRuns: readonly StreetRun[] | undefined;
/** A place on the Great Street under the Kotel in amos, `u` south of Robinson's Arch and `d` out from the wall, on the paving as `templeEras.ts` lays it. */
const kotelStreet = (u: number, d: number): Vec3 => {
  const { north, east, west, curb, curbWidth, sidewalk, carriageway } = GREAT_STREET;
  kotelRuns ??= lowerStreetRuns(terrainHeightAt);
  const { y } = kotelRuns[THREE.MathUtils.clamp(Math.floor((u - north) / 2), 0, kotelRuns.length - 1)]!;
  const paving = d >= east && d <= west ? carriageway : d >= east - curbWidth && d <= west + curbWidth ? curb : sidewalk;
  const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
  const [x, z] = HERODIAN_AMOS.robinson;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return [x + u * cos + d * sin, y + paving, z - u * sin + d * cos];
};

function makeHerodianRubbleTextures(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const col = document.createElement('canvas');
  col.width = col.height = size;
  const ctx = col.getContext('2d');
  const nrm = document.createElement('canvas');
  nrm.width = nrm.height = size;
  const nctx = nrm.getContext('2d');
  if (!ctx || !nctx) return null;

  // Dressed Herodian limestone base with warm golden-cream variation & drafted margin border.
  ctx.fillStyle = '#c8b392';
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(244, 226, 194, 0.28)');
  grad.addColorStop(0.5, 'rgba(182, 156, 118, 0.14)');
  grad.addColorStop(1, 'rgba(128, 106, 78, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  // Subtle comb-chisel grain & limestone pitting
  let seed = 7070;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 5;
    const h = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? `rgba(250, 236, 208, ${0.08 + rand() * 0.08})` : `rgba(98, 80, 58, ${0.07 + rand() * 0.09})`;
    ctx.fillRect(x, y, w, h);
  }
  // Recessed drafted Herodian ashlar margin + subtle joint shadow
  ctx.strokeStyle = 'rgba(110, 90, 64, 0.48)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  ctx.strokeStyle = 'rgba(240, 224, 196, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.strokeStyle = 'rgba(84, 68, 48, 0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  // Matching tangent-space normal map accentuating the Herodian drafted border & dressed face
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const nx = Math.round(118 + rand() * 20);
    const ny = Math.round(118 + rand() * 20);
    nctx.fillStyle = `rgb(${nx},${ny},250)`;
    nctx.fillRect(x, y, 3, 2);
  }
  // Beveled inner margin normals
  nctx.fillStyle = 'rgb(128,76,232)';
  nctx.fillRect(14, 14, size - 28, 12);
  nctx.fillStyle = 'rgb(128,180,232)';
  nctx.fillRect(14, size - 26, size - 28, 12);
  nctx.fillStyle = 'rgb(76,128,232)';
  nctx.fillRect(14, 14, 12, size - 28);
  nctx.fillStyle = 'rgb(180,128,232)';
  nctx.fillRect(size - 26, 14, 12, size - 28);

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const normalMap = new THREE.CanvasTexture(nrm);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}

/**
 * The fallen stones: place in metres north and east of the middle of the pile, turn, and size. The first ones lie on the street,
 * each within one of its terraces. The last five lie across those.
 */
const FALLEN_STONES: readonly (readonly [x: number, z: number, yaw: number, size: number])[] = [
  [-4.3, -1.73, 1.96, 0.8], [2.65, 0.24, 1.21, 1.05], [-2.01, -2.32, 1.21, 1.3], [-0.29, 2.06, 1.23, 1.18], [-4.04, -3.07, 2.77, 0.8],
  [3.43, 1.49, 1.09, 1.05], [4.84, -2.65, 1.39, 0.93], [1.71, 2.19, 1.24, 1.18], [-2.41, -0.11, 1.18, 0.8], [-0.74, -1.62, 1.18, 1.3],
  [-4.25, 0.35, 1.91, 0.93], [3.14, -2.8, 2.78, 1.18], [4.4, 2.16, 1.11, 1.05], [1.83, -1.33, 1.22, 1.3], [-4.02, 2.16, 1.94, 0.93],
  [-1.5, 0.18, 1.17, 0.8], [4.58, -0.17, 1.98, 1.05],
  [-1.37, -1.97, 2.85, 1.22], [2.24, -0.55, 2.2, 1.12], [3.92, 1.82, 2.75, 1], [-1.95, 0.04, 2.6, 0.95], [-4.17, -2.4, 1.1, 0.9],
];
/** Every stone is let into what it lies on by 0.04 amah, so that no light shows under it. */
const STONE_SEAT = 0.04 * AMAH;

/** `surface` is the height of the ground under a point of the pile. Everything is in metres. */
function buildHerodianRubblePile(stones: typeof FALLEN_STONES, surface: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Fallen Herodian stones';
  const tex = makeHerodianRubbleTextures();
  const makeMat = (color: number, roughness: number): THREE.MeshStandardMaterial => {
    const mat = standard(color, roughness, 0);
    if (tex) {
      mat.map = tex.map;
      mat.normalMap = tex.normalMap;
      mat.normalScale.set(1.15, 1.15);
    }
    // Keep emissive subtle and modulated by the drafted Herodian stone texture so margins stay crisp.
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
    mat.customProgramCacheKey = () => 'herodian-rubble-warm';
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.14, 0.09, 0.04);`,
      );
    };
    return mat;
  };
  const stoneMat = makeMat(0xcbb391, 0.86);
  const paleMat = makeMat(0xdccbaf, 0.78);
  const stoneGeos: THREE.BufferGeometry[] = [];
  const paleGeos: THREE.BufferGeometry[] = [];
  const laid: ((x: number, z: number) => number)[] = [];
  stones.forEach(([x, z, yaw, s], i) => {
    const w = s * 1.78, h = s * 0.84, d = s * 1.04;
    const bevel = Math.min(0.08, s * 0.06);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // What bears it along its length: the ground, and the stones that already lie there.
    const bearing = Array.from({ length: 25 }, (_, k) => {
      const along = (k / 24 - 0.5) * w * 0.98;
      const heights = [-0.49, -0.25, 0, 0.25, 0.49].map((v) => {
        const [px, pz] = [x + along * cos + v * d * sin, z - along * sin + v * d * cos];
        return laid.reduce((top, stone) => Math.max(top, stone(px, pz)), surface(px, pz));
      });
      return [along, Math.max(...heights)] as const;
    });
    // It comes to rest on one point on either side of its middle.
    let [rest, slope] = [-Infinity, 0];
    for (const [a, ya] of bearing) for (const [b, yb] of bearing) {
      if (a >= 0 || b < 0) continue;
      const y = ya - (a * (yb - ya)) / (b - a);
      if (y > rest) [rest, slope] = [y, (yb - ya) / (b - a)];
    }
    const pitch = Math.atan(slope);
    const lay = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.translate(0, h / 2, 0).rotateZ(pitch).rotateY(yaw).translate(x, rest - STONE_SEAT, z);
    laid.push((px, pz) => {
      const along = (px - x) * cos - (pz - z) * sin, across = (px - x) * sin + (pz - z) * cos;
      return Math.abs(along) <= w / 2 && Math.abs(across) <= d / 2 ? rest - STONE_SEAT + slope * along + h / Math.cos(pitch) : -Infinity;
    });
    const target = i % 3 ? stoneGeos : paleGeos;
    // Chamfered core + raised Herodian dressed boss slab so each fallen block catches twilight highlights cleanly.
    for (const box of [new THREE.BoxGeometry(w, h, d), new THREE.BoxGeometry(w - bevel * 2.4, h - bevel * 2.1, d + bevel * 0.45)]) {
      target.push(lay(box).toNonIndexed());
      box.dispose();
    }
  });
  if (stoneGeos.length) {
    const m = mergeGeometries(stoneGeos, false)!;
    for (const g of stoneGeos) g.dispose();
    group.add(new THREE.Mesh(m, stoneMat));
  }
  if (paleGeos.length) {
    const m = mergeGeometries(paleGeos, false)!;
    for (const g of paleGeos) g.dispose();
    group.add(new THREE.Mesh(m, paleMat));
  }
  return group;
}

function avKotelEndures(stage: Staging): void {
  const warmSeen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  stage.cleanup(() => {
    for (const copy of warmSeen.values()) copy.dispose();
    warmSeen.clear();
  });
  // Scale subtle twilight bounce by diffuseColor so vertex-colored faces, beards, and garments stay crisp.
  const warmBounce = (root: THREE.Object3D): void => {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.Sprite) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      const next = list.map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        let copy = warmSeen.get(mat);
        if (!copy) {
          copy = mat.clone();
          copy.emissive.setHex(0x000000);
          copy.emissiveIntensity = 0;
          copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
          copy.customProgramCacheKey = () => 'kotel-warm-bounce';
          copy.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.15, 0.07);`,
            );
          };
          warmSeen.set(mat, copy);
        }
        return copy;
      });
      obj.material = Array.isArray(obj.material) ? next : next[0]!;
    });
  };
  // Between the stair to Barclay's Gate and Robinson's Arch, by the fallen stones. Here the paving lies above the hillside at every
  // size of the amah. North and south of this stretch a larger amah lets the street sink into the hill, which stays as it is.
  const worshippers: readonly (readonly [Role, number, number, Action, number, number])[] = [
    ['pilgrim_herodian', -111, 2.0, 'daven', 0.96, 0.18],
    ['tanna_sage', -106.2, 2.9, 'weep', 1.03, 0.26],
    ['pilgrim_herodian', -102.9, 1.9, 'daven', 0.94, 0.08],
    ['pilgrim_herodian', -98.1, 3.6, 'idle', 1.05, 0.12],
    ['tanna_sage', -94.6, 2.1, 'daven', 0.98, 0.30],
    ['pilgrim_herodian', -104.8, 5.8, 'weep', 1.02, 0.22],
    ['pilgrim_herodian', -96.9, 6.2, 'daven', 0.93, 0.14],
    ['tanna_sage', -90.6, 4.9, 'daven', 1.01, 0.20],
  ];
  worshippers.forEach(([role, u, d, action, scale, bowBias], i) => {
    const wall = kotelStreet(u, 0);
    const rig = stage.actor(role, kotelStreet(u, d), [wall[0], wall[2]], action,
      i === 1 ? { en: 'Prayer at the Western Wall', he: 'תפילה אל מול הכותל המערבי' } : undefined);
    rig.root.scale.setScalar(scale);
    warmBounce(rig.root);
    const freq = 1.65 + (i % 4) * 0.38;
    const phase = i * 1.43;
    stage.animate((elapsed) => {
      const sway = Math.sin(elapsed * freq + phase);
      if (action === 'daven') {
        rig.torso.rotation.x = bowBias + 0.10 * sway;
        rig.head.rotation.x = 0.08 + 0.06 * sway;
      } else if (action === 'weep') {
        rig.torso.rotation.x = bowBias + 0.05 * sway;
        rig.head.rotation.x = 0.28 + 0.04 * sway;
      } else {
        rig.torso.rotation.x = bowBias + 0.03 * sway;
        rig.head.rotation.x = -0.06 + 0.03 * sway;
      }
    });
  });
  [-85.4, -82.5, -79.9, -77.1].forEach((u, i) => {
    const at = kotelStreet(u, 2.4 + (i % 2) * 1.5);
    const wall = kotelStreet(u, 0);
    const action: Action = i % 2 ? 'weep' : 'daven';
    const rig = stage.host.place('pilgrim_herodian', at[0], at[2], wall[0], wall[2], action, {
      dress: 'woman_sheni', fixedY: at[1],
    });
    warmBounce(rig.root);
    const freq = 1.6 + (i % 3) * 0.35;
    const phase = 2.1 + i * 1.17;
    stage.animate((elapsed) => {
      const sway = Math.sin(elapsed * freq + phase);
      rig.torso.rotation.x = (action === 'daven' ? 0.16 : 0.22) + (action === 'daven' ? 0.09 : 0.04) * sway;
      rig.head.rotation.x = (action === 'daven' ? 0.08 : 0.28) + 0.05 * sway;
    });
  });
  // Great fallen Herodian stones, each flush on the terrace of the street under it.
  const [pileU, pileD] = [-88.5, 16.5];
  const pile = kotelStreet(pileU, pileD);
  const street = (x: number, z: number): number => (kotelStreet(pileU - x / AMAH, pileD - z / AMAH)[1] - pile[1]) * AMAH;
  stage.put(buildHerodianRubblePile(FALLEN_STONES, street), pile, HERODIAN_WALLS_AMOS.westLowerYaw);
}

function avJoy(stage: Staging): void {
  // Two circles of men (with an inner children's circle) on the south, and two circles of women (with an inner children's circle) on the north.
  const courtY = thirdOuterCourtY(stage);
  const people: Record<'modern_frum' | 'woman_modern' | 'child_modern', CrowdSpot[]> = { modern_frum: [], woman_modern: [], child_modern: [] };
  const circle = (dress: keyof typeof people, cx: number, cz: number, r: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU;
      const x = cx + r * Math.cos(a), z = cz + r * Math.sin(a);
      people[dress].push({ at: [x, courtY, z], yaw: facing(x, z, cx, cz), scale: 0.95 + (i % 4) * 0.025,
        variant: dress === 'modern_frum' ? i % MODERN_STYLES.length : dress === 'woman_modern' ? i % 5 : 0 });
    }
  };
  circle('modern_frum', 150, 22, 9, 22);
  circle('child_modern', 150, 22, 4.2, 9);
  circle('modern_frum', 127, 20, 7, 17);
  circle('woman_modern', 150, -21, 9, 22);
  circle('child_modern', 150, -21, 4.2, 9);
  circle('woman_modern', 127, -20, 7, 17);
  for (const [dress, spots] of Object.entries(people) as [CrowdDress, CrowdSpot[]][]) crowd(stage, dress, spots, false, true);
  trumpetPair(stage, [[162, courtY, 12], [162, courtY, -12]], [230, 0],
    { en: 'The joy of Yerushalayim', he: 'שמחתה של ירושלים' });
}

const RUIN_FLOOR = 0.06; // Level of the Azarah paving in `buildRishon()`.

/** Har HaBayis after the first Churban: broken paving, the footing of the altar, and the fallen House beyond it. */
function ruinedMount(stage: Staging): void {
  const p = new PropModel();
  const A = AMAH;
  p.box('earth', [420 * A, 16 * A, 400 * A], [0, -8 * A + 0.02, 0]);
  // Long slabs in broken courses. Bare earth shows where a slab is gone.
  for (let j = 0; j < 42; j++) for (let i = 0; i < 26; i++) {
    const n = (i * 37 + j * 53 + i * j * 7) % 19;
    if (n < 4) continue;
    const x = -90 + i * 4.6 + (j % 3) * 1.5;
    p.box(n === 11 ? 'stone' : 'rubble', [4.5 * A, 0.3 * A, 2.4 * A], [x * A, (RUIN_FLOOR - 0.15 - (n % 4) * 0.012) * A, (-51 + j * 2.5) * A]);
  }
  const block = (x: number, z: number, s: number, i: number, y = 0): void => {
    const w = (1.35 + ((i * 7) % 5) * 0.24) * s * A;
    const h = (0.48 + ((i * 3) % 4) * 0.22) * s * A;
    const d = (0.85 + ((i * 5) % 4) * 0.22) * s * A;
    const rx = (((i * 11) % 7) - 3) * 0.07;
    const rz = (((i * 13) % 9) - 4) * 0.08;
    p.add(i % 3 ? 'rubble' : 'stone',
      new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(i * 1.7)
        .translate(x * A, (RUIN_FLOOR + y + h * 0.36 / A) * A, z * A));
  };
  // The altar keeps its place: a broken outline twenty amos square (Divrei HaYamim II 4:1).
  for (let i = 0; i < 56; i++) {
    const u = (i % 14) * 1.5 - 9.75, side = Math.floor(i / 14);
    const [dx, dz] = side === 0 ? [u, -10] : side === 1 ? [u, 10] : side === 2 ? [-10, u] : [10, u];
    if ((i * 5) % 11 < 3) continue;
    block(-13 + dx!, dz!, 0.92 + (i % 3) * 0.16, i);
    if (i % 4 === 0) block(-13 + dx!, dz!, 0.8, i + 3, 0.95);
  }
  // Stubs of the House of Shlomo, with charred cedar between them.
  for (const s of SIGNS) for (let i = 0; i < 9; i++) {
    const high = 2.2 + ((i * 5 + (s > 0 ? 2 : 0)) % 7) * 1.15;
    p.box(i % 2 ? 'stone' : 'rubble', [4.05 * A, high * A, 3 * A], [(-58 - i * 4) * A, (RUIN_FLOOR + high / 2) * A, s * 11.5 * A]);
  }
  for (let i = 0; i < 46; i++) block(-56 - (i * 0.618 % 1) * 36, ((i * 0.414) % 1 - 0.5) * 26, 1 + (i % 4) * 0.35, i, i % 6 === 0 ? 1 : 0);
  for (let i = 0; i < 9; i++) {
    const x = -53 - i * 4.1, z = ((i * 0.73) % 1 - 0.5) * 18;
    p.rod('char', [(x - 4) * A, 0.5, (z - 2) * A], [(x + 4) * A, 0.5 + (i % 3) * 0.8, (z + 2.4) * A], 0.2, 0.15);
  }
  for (const [x, z, i] of [[14, -30, 1], [17, 24, 2], [2, 27, 3], [-3, -24, 4], [19, -36, 5], [-30, 20, 6], [-32, -19, 7]] as const) {
    block(x, z, 1.25, i); block(x + 2.3, z + 1.2, 0.85, i + 2);
  }
  // Transitional rubble/dust stone berm along the outer rim of the fallen floor slabs so the ruins feather into bare earth.
  for (let i = 0; i < 44; i++) {
    const edge = i % 3;
    const x = edge === 0 ? 29 + (i % 5) * 2.2 : -84 + ((i * 2.6) % 116);
    const z = edge === 0 ? -48 + ((i * 4.3) % 98) : (edge === 1 ? -51.5 : 51.5) + (edge === 1 ? -1 : 1) * ((i % 4) * 1.6);
    const s = 0.72 + (i % 4) * 0.28;
    p.add(i % 3 === 0 ? 'earth' : 'rubble', new THREE.BoxGeometry(2.6 * s * A, 0.42 * s * A, 1.7 * s * A)
      .rotateY(i * 1.3).rotateZ(((i % 5) - 2) * 0.06)
      .translate(x * A, (RUIN_FLOOR - 0.05) * A, z * A));
  }
  stage.put(p.finish('Har HaBayis after the first Churban'), [0, 0, 0]);
}

function buildLevonahBox(): THREE.Group {
  const p = new PropModel();
  p.box('cedar', [0.2, 0.1, 0.14], [0, 0.05, 0]);
  for (let i = 0; i < 9; i++) p.oval('flour', [0.026, 0.022, 0.024], [-0.065 + (i % 3) * 0.065, 0.11, -0.04 + Math.floor(i / 3) * 0.04]);
  return p.finish('Levonah');
}

function gedalyahPilgrims(stage: Staging): void {
  ruinedMount(stage);
  // They come from the north: Shechem, Shiloh and Shomron. Their signs of mourning are named in the verse and not drawn.
  for (let i = 0; i < 8; i++) {
    const x = 6.2 + (i % 2) * 3.1 + Math.sin(i) * 0.3;
    const z = -15 - i * 3.5;
    const rig = stage.walk('pilgrim_biblical', [x, RUIN_FLOOR, z], [x - 0.8, RUIN_FLOOR, z + 14.5], 13, undefined,
      i === 1 ? { en: 'Pilgrims with Minchah and Levonah', he: 'עולים ובידם מנחה ולבונה' } : undefined);
    dyeMourningGarment(stage, rig, i);
    const gift = stage.grip(i % 3 === 2 ? buildLevonahBox() : basin('clay', 'flour'), rig.torso);
    gift.position.set(0, 0.22, 0.43);
    offerBeforeHim(stage, rig, true);
    stage.animate(() => { rig.head.rotation.x = 0.2; });
  }
  smoke(stage, [{ at: [-70, 3, 3], height: 24, radius: 4 }, { at: [-84, 3, -6], height: 28, radius: 5 }], 8, 0x75695e, 0.24);
}

function gedalyahEmberOut(stage: Staging): void {
  ruinedMount(stage);
  const at: Vec3 = [8, RUIN_FLOOR, 0];
  const hearth = new PropModel();
  // Sculpted uneven ring of dressed & fractured limestone hearth stones
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (i % 2) * 0.09;
    const rad = 0.56 + (i % 3) * 0.06;
    const w = 0.22 + (i % 3) * 0.06;
    const h = 0.14 + (i % 2) * 0.07;
    const d = 0.20 + ((i + 1) % 3) * 0.04;
    hearth.add(i % 3 ? 'rubble' : 'stone', new THREE.BoxGeometry(w, h, d)
      .rotateY(-a + ((i % 5) - 2) * 0.12)
      .rotateZ(((i % 3) - 1) * 0.08)
      .translate(rad * Math.cos(a), h * 0.45, rad * Math.sin(a)));
  }
  // Ash bed & fractured fallen timber embers inside the stone ring
  hearth.add('char', new THREE.CylinderGeometry(0.42, 0.48, 0.08, 12).translate(0, 0.04, 0));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.2;
    const len = 0.44 + (i % 3) * 0.11;
    const lift = 0.12 + (i % 2) * 0.09;
    hearth.rod('char', [0.36 * Math.cos(a), 0.08, 0.36 * Math.sin(a)],
      [-0.14 * Math.cos(a) + (len - 0.44) * 0.3, lift, -0.14 * Math.sin(a)], 0.052, 0.032);
  }
  // Scattered fractured rubble & fallen charred beam beside the hearth for strong ruin silhouette
  for (const [bx, bz, s, ry] of [[-1.6, 1.1, 0.42, 0.4], [-1.15, 1.35, 0.28, 1.1], [1.45, -1.2, 0.38, -0.6]] as const) {
    hearth.add('rubble', new THREE.BoxGeometry(s * 1.4, s * 0.65, s * 0.9)
      .rotateY(ry).rotateZ(0.08).translate(bx, s * 0.30, bz));
  }
  hearth.rod('char', [-2.2, 0.12, -1.6], [-0.95, 0.22, -0.9], 0.10, 0.075);
  hearth.rod('char', [1.1, 0.09, 1.4], [2.15, 0.18, 0.95], 0.085, 0.065);
  stage.put(hearth.finish('The last ember'), at);
  // “The ember of Israel that remained was put out” (Rambam, Taaniyos 5:2).
  embers(stage, [{ at: [at[0], at[1] + 0.25, at[2]], radius: 2.6 }, { at: [at[0] + 0.3, at[1] + 0.2, at[2] - 0.2], radius: 1.2 }],
    (time) => 0.04 + 0.96 * (1 - ease((time - 1.5) / 7.5)));
  smoke(stage, [{ at: [at[0], at[1] + 0.8, at[2]], height: 15, radius: 1.1 }], 14, 0x81776e, 0.3);
  const remnant: readonly (readonly [Role, number, number, Action])[] = [
    ['pilgrim_biblical', 4.3, 2.2, 'weep'], ['pilgrim_biblical', 4, -1.4, 'daven'], ['pilgrim_biblical', 5.4, -4.2, 'weep'],
    ['woman_shiloh', 9.4, -5.6, 'weep'], ['woman_shiloh', 12.2, -4.4, 'daven'], ['pilgrim_biblical', 5.6, 5.2, 'idle'],
  ];
  remnant.forEach(([role, x, z, action], i) => {
    const rig = stage.actor(role, [x, RUIN_FLOOR, z], [at[0], at[2]], action,
      i === 0 ? { en: 'The remnant of Yehudah', he: 'שארית יהודה' } : undefined);
    dyeMourningGarment(stage, rig, i);
    if (action === 'idle') stage.animate(() => { rig.head.rotation.x = 0.42; rig.torso.rotation.x = 0.12; });
  });
}

function firePan(): THREE.Group {
  const p = new PropModel();
  p.box('bronze', [0.34, 0.03, 0.34], [0, 0, 0]);
  for (const s of SIGNS) {
    p.box('bronze', [0.02, 0.09, 0.34], [s * 0.17, 0.04, 0]);
    p.box('bronze', [0.34, 0.09, 0.02], [0, 0.04, s * 0.17]);
  }
  for (let i = 0; i < 8; i++) p.oval('char', [0.055, 0.045, 0.05], [-0.1 + (i % 3) * 0.1, 0.05 + (i % 2) * 0.02, -0.1 + Math.floor(i / 3) * 0.1]);
  return p.finish('Pan of coals');
}

function gedalyahEzraAltar(stage: Staging): void {
  // Suppress permanent roaring-altar attendants & Ezra 3:10 foundation-laying musicians during Ezra 3:1–6.
  stage.host.replaceFixed?.(
    'Bayis Sheni before Herod',
    'ramp-0', 'ramp-1', 'ramp-2', 'wood', 'embers', 'watch-fire',
    'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
    'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
  );
  const { altar: [ax], altarTopY, levels } = ERA_LAYOUT.bayis_sheni_ezra;
  const base = levels.kohanim;
  const floor = base + 0.04;
  const scale = (altarTopY - base) / (MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1]);
  // The same Kevesh as `secondTempleAltar()` in flythrough.ts, with +0.14 amah uphill toe-lift (templeEras.ts).
  const kevesh = (_: number, z: number) => THREE.MathUtils.clamp(base + (rampY(z) - MIZBEACH_HAOLAH.position[1]) * scale + 0.14, floor, altarTopY);
  const bearer = stage.walk('kohen_white', [ax + 3.2, kevesh(0, 36), 36], [ax + 3.2, kevesh(0, 21), 21], 12, kevesh,
    { en: 'Fire for the rebuilt altar', he: 'אש למזבח שנבנה על מכונו' });
  const pan = stage.grip(firePan(), bearer.torso);
  pan.position.set(0, 0.24, 0.44);
  offerBeforeHim(stage, bearer, true);
  const glow = veil(stage, 'Glow of the renewed coals', 2, 0xff8a35, THREE.AdditiveBlending, [0, 0, 0]);
  const coals = new THREE.Vector3();
  stage.animate((elapsed) => {
    bearer.root.updateMatrixWorld(true);
    pan.getWorldPosition(coals);
    for (let i = 0; i < 2; i++) {
      const r = (0.2 + i * 0.2) * (0.9 + 0.1 * Math.sin(elapsed * 5 + i));
      glow.set(i, coals.x, coals.y + 0.1, coals.z, r, r, 0.6 - i * 0.28);
    }
  });
  // Both uphill bearers ascend the EAST side of the Kevesh per Zevachim 62b (staggered behind the fire bearer).
  carryWood(stage, stage.walk('kohen_white', [ax + 3.2, kevesh(0, 43), 43], [ax + 3.2, kevesh(0, 28), 28], 12, kevesh));
  // Small newly kindled ember glow on the altar top.
  embers(stage, [{ at: [ax + 1.5, altarTopY + 0.35, 3.5], radius: 1.8 }], (time) => 0.35 + 0.45 * ease(time / 8));
  stage.actor('kohen_gadol_zahav', [7.4, floor, 19], [ax, 4], 'pray_arms_up', { en: 'Yeshua ben Yotzadak', he: 'ישוע בן יוצדק' });
  stage.host.place('pilgrim_herodian', 16.6, 15.5, ax, 4, 'daven', {
    dress: 'civilian_ezra', fixedY: levels.yisrael + 0.04,
    label: { en: 'Zerubavel ben Shealtiel', he: 'זרובבל בן שאלתיאל' },
  });
  // Tightened returning-exile grid on Ezras Yisrael so all 27 exiles & Zerubavel frame clearly in Scene 3.
  const exiles: CrowdSpot[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = 15.8 + row * 2.7, z = 16.5 + i * 2.0 + row * 0.6;
    exiles.push({ at: [x, levels.yisrael + 0.04, z], yaw: facing(x, z, ax, 8), variant: (i + row) % 3, scale: 0.95 + (i % 4) * 0.025 });
  }
  crowd(stage, 'returning_exile', exiles, false, true);
}

function gedalyahJoy(stage: Staging): void {
  // The outer court before the inner south gate, whose way to the altar stays clear.
  festiveFamilies(stage, 5, 6, (s, row, i) => [s * (11 + i * 3.7 + Math.sin(row * 2 + i) * 0.5), 0, 121 + row * 4.3 + Math.cos(i * 1.7) * 0.6],
    [0, 60], true);
  lyrePlayers(stage, [[-8.6, 0, 114], [8.6, 0, 114], [-12.6, 0, 114], [12.6, 0, 114]], [0, 160],
    { en: '“Love truth and peace”', he: 'והאמת והשלום אהבו' });
}

// ---------------------------------------------------------------------------
// Pass #84 — Bayis Rishon: Expansion of Jerusalem & Urim veTumim Inquiry
// ---------------------------------------------------------------------------

const RISHON_OUTER_FLOOR = 0.03;

/** Carved cedar staff held upright by a First Temple prophet or elder. */
function prophetStaff(): THREE.Group {
  const p = new PropModel();
  p.rod('cedar', [0, 0, 0], [0, 1.48, 0], 0.022, 0.017);
  p.oval('endgrain', [0.036, 0.044, 0.036], [0, 1.50, 0]);
  return p.finish('Prophet cedar staff');
}

/** Sculpted gold or bronze tray lined with folded white linen holding a single Todah thanksgiving loaf (Shevuos 15b). */
function todahLoafTray(inner: boolean): THREE.Group {
  const p = new PropModel();
  const rim = inner ? 'gold' : 'bronze';
  p.add(rim, new THREE.CylinderGeometry(0.24, 0.19, 0.045, 16).translate(0, 0.0225, 0));
  p.add(rim, new THREE.TorusGeometry(0.235, 0.015, 7, 18).rotateX(Math.PI / 2).translate(0, 0.048, 0));
  // Folded white linen cloth lining beneath both loaves.
  p.oval('linen', [0.195, 0.014, 0.195], [0, 0.048, 0]);
  // Sculpted golden-crust braided oval Todah loaf.
  p.oval('bread', [0.165, 0.068, 0.122], [0, 0.095, 0]);
  p.oval('ochre', [0.132, 0.036, 0.088], [0, 0.132, 0]);
  for (const offset of [-0.042, 0, 0.042]) {
    p.oval('ochre', [0.052, 0.022, 0.096], [offset, 0.118, 0]);
  }
  return p.finish(inner ? 'Inner Todah loaf tray' : 'Outer Todah loaf tray');
}

/** Low curved limestone bench arc for the Great Sanhedrin seated outside the inner court (0.47 m top matches SEATED_STATIONS). */
function expansionBenchArc(radius: number, startRad: number, endRad: number): THREE.Group {
  const p = new PropModel();
  const shape = new THREE.Shape();
  const r0 = radius - 0.55;
  const r1 = radius + 0.55;
  shape.absarc(0, 0, r1 * AMAH, startRad, endRad, false);
  shape.absarc(0, 0, r0 * AMAH, endRad, startRad, true);
  p.add('stone', new THREE.ExtrudeGeometry(shape, { depth: 0.39, bevelEnabled: false, curveSegments: 24 })
    .rotateX(-Math.PI / 2));
  p.add('marble', new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 24 })
    .rotateX(-Math.PI / 2).translate(0, 0.39, 0));
  return p.finish('Sanhedrin curved stone bench');
}

/** Hold the prophet's cedar staff strictly plumb vertical and grounded flush on the stone floor beside the right hand. */
function groundProphetStaff(stage: Staging, prophet: DetailedHumanRig, staff: THREE.Group, floorY: number): void {
  const handPos = new THREE.Vector3();
  const handQ = new THREE.Quaternion();
  const worldPos = new THREE.Vector3();
  const baseOffset = new THREE.Vector3(0.06, 0, 0);
  stage.animate(() => {
    prophet.rightArm.rotation.set(-0.38, 0, -0.06);
    prophet.rightForearm.rotation.set(-0.98, 0, 0);
    prophet.root.updateMatrixWorld(true);
    prophet.handHold.getWorldPosition(handPos);
    prophet.handHold.getWorldQuaternion(handQ);
    staff.quaternion.copy(handQ).invert();
    worldPos.copy(handPos).add(baseOffset);
    worldPos.y = floorY * AMAH + 0.0144;
    prophet.handHold.worldToLocal(worldPos);
    staff.position.copy(worldPos);
  });
}

/** Pose King Shlomo in calm, humble stillness facing forward (optional subtle bow). */
function poseRoyalStillness(stage: Staging, rig: DetailedHumanRig, bow = 0): void {
  stage.animate((elapsed) => {
    rig.torso.rotation.x = bow + Math.sin(elapsed * 1.4) * 0.012;
    rig.head.rotation.x = bow * 1.15 + Math.sin(elapsed * 1.1) * 0.015;
    rig.leftArm.rotation.set(-0.26, 0, 0.12);
    rig.rightArm.rotation.set(-0.26, 0, -0.12);
    rig.leftForearm.rotation.set(-0.88, 0, -0.18);
    rig.rightForearm.rotation.set(-0.88, 0, 0.18);
  });
}

function expansionAssembly(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'usher--1', 'usher-1');
  // Open First Temple outer court east of the inner gate (x > 28), floor y = 0.03 amos.
  const cx = 44;
  const cz = 0;
  // Curved stone bench semicircle opening west toward the Sanctuary & King/Prophet/Kohen Gadol.
  // In THREE.Shape rotated -PI/2 around X, angle 0 = +X (east), +PI/2 = -Z (north), -PI/2 = +Z (south).
  stage.put(expansionBenchArc(10.5, -Math.PI * 0.44, Math.PI * 0.44), [cx, RISHON_OUTER_FLOOR, cz]);
  stage.put(expansionBenchArc(12.6, -Math.PI * 0.42, Math.PI * 0.42), [cx, RISHON_OUTER_FLOOR, cz]);

  const elders: CrowdSpot[] = [];
  for (let i = 0; i < 9; i++) {
    const a = lerp(-Math.PI * 0.39, Math.PI * 0.39, i / 8);
    const x = cx + Math.cos(a) * 10.5;
    const z = cz - Math.sin(a) * 10.5;
    elders.push({ at: [x, RISHON_OUTER_FLOOR, z], yaw: facing(x, z, 38, 0), variant: i % 3, scale: 0.90 });
  }
  for (let i = 0; i < 11; i++) {
    const a = lerp(-Math.PI * 0.39, Math.PI * 0.39, i / 10);
    const x = cx + Math.cos(a) * 12.6;
    const z = cz - Math.sin(a) * 12.6;
    elders.push({ at: [x, RISHON_OUTER_FLOOR, z], yaw: facing(x, z, 38, 0), variant: (i + 1) % 3, scale: 0.90 });
  }
  crowd(stage, 'rishon_elder', elders, true);

  // Ceremonial cedar table bearing the two Todah loaves in the center of the assembly (widened so trays never touch).
  const table = new PropModel();
  table.box('cedar', [1.15, 0.08, 1.18], [0, 0.78, 0]);
  for (const sx of SIGNS) for (const sz of SIGNS) {
    table.box('cedar', [0.09, 0.76, 0.09], [sx * 0.48, 0.38, sz * 0.49]);
  }
  stage.put(table.finish('Todah ceremony table'), [45.0, RISHON_OUTER_FLOOR, 0]);
  stage.put(todahLoafTray(true), [45.0, RISHON_OUTER_FLOOR + 0.82 / AMAH, -0.59]);
  stage.put(todahLoafTray(false), [45.0, RISHON_OUTER_FLOOR + 0.82 / AMAH, 0.59]);

  // Kohen Gadol wearing Choshen/Urim veTumim, flanked by the King (north) and Prophet (south).
  stage.actor('kohen_gadol_zahav', [39.8, RISHON_OUTER_FLOOR, 0], [52, 0], 'idle',
    { en: 'Kohen Gadol · Urim veTumim', he: 'כהן גדול · אורים ותומים' });
  const king = stage.figure('king_shlomo', [41.2, RISHON_OUTER_FLOOR, -3.0], facing(41.2, -3.0, 52, 0));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [41.2, RISHON_OUTER_FLOOR, 3.0], facing(41.2, 3.0, 52, 0));
  tintActorGarment(stage, prophet, 0xb8a384);
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  groundProphetStaff(stage, prophet, staff, RISHON_OUTER_FLOOR);
  stage.animate((elapsed) => {
    prophet.torso.rotation.x = Math.sin(elapsed * 1.3) * 0.015;
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
  });

  // Two silver trumpeters flanking the inner court gate opening.
  trumpetPair(stage, [[32.5, RISHON_OUTER_FLOOR, -5.0], [32.5, RISHON_OUTER_FLOOR, 5.0]], [50, 0],
    { en: 'Silver trumpets summon the court', he: 'חצוצרות הכסף מכנסות את המעמד' });
}

function expansionTodahProcession(stage: Staging): void {
  // Chalked limestone boundary line bollards connected by braided cord along z = 31 (outer court).
  const line = new PropModel();
  for (let i = 0; i <= 6; i++) {
    const bx = 38 + i * 6;
    line.add('stonePale', new THREE.CylinderGeometry(0.14, 0.18, 0.56, 10).translate(bx * AMAH, 0.28, 31 * AMAH));
    line.oval('stonePale', [0.16, 0.07, 0.16], [bx * AMAH, 0.57, 31 * AMAH]);
    if (i < 6) {
      line.rod('cord', [bx * AMAH, 0.44, 31 * AMAH], [(bx + 6) * AMAH, 0.44, 31 * AMAH], 0.018);
    }
  }
  stage.put(line.finish('New boundary line markers'), [0, RISHON_OUTER_FLOOR, 0]);

  // Small stone hearth/brazier marker east of the procession where the trailing outer loaf is burned as the rite concludes.
  const hearth = new PropModel();
  hearth.add('stone', new THREE.CylinderGeometry(0.46, 0.54, 0.48, 12).translate(0, 0.24, 0));
  hearth.add('char', new THREE.CylinderGeometry(0.36, 0.38, 0.06, 12).translate(0, 0.49, 0));
  stage.put(hearth.finish('Burning hearth for outer loaf'), [63.0, RISHON_OUTER_FLOOR, 41.2]);
  embers(stage, [{ at: [63.0, RISHON_OUTER_FLOOR + 1.25, 41.2], radius: 0.9 }], (time) => 0.18 + 0.82 * ease((time - 8.0) / 4.0));

  // Inner Kohen bearing the first Todah loaf aloft (eaten inside the new boundary to seal sanctity).
  const innerBearer = stage.walk('kohen_white', [46, RISHON_OUTER_FLOOR, 34], [61, RISHON_OUTER_FLOOR, 34], 12,
    undefined, { en: 'Inner Todah Loaf (eaten)', he: 'חלת תודה פנימית (נאכלת)' }, 0.35);
  const innerTray = stage.grip(todahLoafTray(true), innerBearer.torso);
  innerTray.position.set(0, 0.525, 0.55);
  stage.animate((elapsed) => {
    const lift = Math.sin(elapsed * 1.8) * 0.025;
    innerBearer.leftArm.rotation.set(-1.25 + lift, 0, 0.16);
    innerBearer.rightArm.rotation.set(-1.25 + lift, 0, -0.16);
    innerBearer.leftForearm.rotation.x = innerBearer.rightForearm.rotation.x = -0.35;
  });

  // Outer Kohen following slightly behind with the second loaf (burned after completion).
  const outerBearer = stage.walk('kohen_white', [42, RISHON_OUTER_FLOOR, 39], [57, RISHON_OUTER_FLOOR, 39], 12,
    undefined, { en: 'Outer Todah Loaf (burned)', he: 'חלת תודה חיצונית (נשרפת)' }, 0.25);
  const outerTray = stage.grip(todahLoafTray(false), outerBearer.torso);
  outerTray.position.set(0, 0.305, 0.43);
  stage.animate(() => {
    outerBearer.leftArm.rotation.set(-0.45, 0, 0.18);
    outerBearer.rightArm.rotation.set(-0.45, 0, -0.18);
    outerBearer.leftForearm.rotation.x = outerBearer.rightForearm.rotation.x = -1.00;
  });

  // Kohen Gadol, King, and Prophet walking steadily behind the two loaves.
  stage.walk('kohen_gadol_zahav', [37.5, RISHON_OUTER_FLOOR, 36.2], [51.5, RISHON_OUTER_FLOOR, 36.2], 12);
  const king = stage.figure('king_shlomo', [35.0, RISHON_OUTER_FLOOR, 34.4], facing(35.0, 34.4, 58, 34.4));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [35.0, RISHON_OUTER_FLOOR, 38.0], facing(35.0, 38.0, 58, 38.0));
  tintActorGarment(stage, prophet, 0xb8a384);
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  groundProphetStaff(stage, prophet, staff, RISHON_OUTER_FLOOR);
  stage.animate((elapsed, time) => {
    const u = ease(time / 12);
    const gait = Math.sin(elapsed * 4.4) * 0.28;
    king.root.position.x = lerp(35.0, 49.0, u) * AMAH;
    king.leftLeg.rotation.x = gait;
    king.rightLeg.rotation.x = -gait;
    prophet.root.position.x = lerp(35.0, 49.0, u) * AMAH;
    prophet.leftLeg.rotation.x = -gait;
    prophet.rightLeg.rotation.x = gait;
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
  });

  // Accompanying Sanhedrin elders walking behind the leaders.
  for (let i = 0; i < 6; i++) {
    const x = 31.0 - (i % 2) * 2.2;
    const z = 32.8 + Math.floor(i / 2) * 3.4;
    const escortElder = stage.walk('pilgrim_biblical', [x, RISHON_OUTER_FLOOR, z], [x + 14.0, RISHON_OUTER_FLOOR, z], 12);
    tintActorGarment(stage, escortElder, DEFENDER_TUNICS[(i + 2) % DEFENDER_TUNICS.length]!);
  }
}

function expansionTehillimCorner(stage: Staging): void {
  // True outer southeast corner beside the inner courtyard eastern wall (x = 28.0) and slab edge.
  const cx = 30.2, cz = 72.2;
  const corner = new PropModel();
  corner.box('stone', [1.45, 0.72, 1.45], [0, 0.36, 0]);
  corner.box('marble', [1.60, 0.14, 1.60], [0, 0.79, 0]);
  corner.box('stonePale', [0.85, 0.22, 0.85], [0, 0.97, 0]);
  stage.put(corner.finish('Consecrated courtyard cornerstone'), [cx, RISHON_OUTER_FLOOR, cz]);

  stage.put(festiveBanner('gold'), [cx - 0.4, RISHON_OUTER_FLOOR, cz - 4.4], 0.35);
  stage.put(festiveBanner('linen'), [cx + 1.4, RISHON_OUTER_FLOOR, cz + 3.4], -0.45);

  // Levitical choir with mix of cedar lyres, golden harps, and bronze cymbals singing Tehillim 30 & 91.
  const choirSpots: readonly Vec3[] = [
    [35.6, RISHON_OUTER_FLOOR, 62.6],
    [37.8, RISHON_OUTER_FLOOR, 65.2],
    [39.2, RISHON_OUTER_FLOOR, 68.4],
    [38.4, RISHON_OUTER_FLOOR, 71.6],
    [36.0, RISHON_OUTER_FLOOR, 74.0],
  ];
  choirSpots.forEach((at, i) => {
    const levi = stage.actor('levi_choir', at, [cx, cz - 0.4], 'play_harp',
      i === 0 ? { en: 'Levi’im singing Tehillim 30', he: 'הלויים שרים מזמור שיר חנוכת הבית' } : undefined);
    if (i === 4) {
      const cymbals = stage.grip(cymbalPair(), levi.torso);
      cymbals.position.set(0, 0.31, 0.43);
      const [leftDisc, rightDisc] = cymbals.children;
      stage.animate((elapsed) => {
        const strike = Math.abs(Math.sin(elapsed * 3.1));
        const gap = 0.03 + 0.11 * strike;
        if (leftDisc) leftDisc.position.x = -gap;
        if (rightDisc) rightDisc.position.x = gap;
        levi.leftArm.rotation.set(-0.56, 0, 0.12 + 0.14 * strike);
        levi.rightArm.rotation.set(-0.56, 0, -0.12 - 0.14 * strike);
        levi.leftForearm.rotation.set(-0.92, 0, -0.18);
        levi.rightForearm.rotation.set(-0.92, 0, 0.18);
      });
    } else {
      const inst = stage.grip(i % 2 === 0 ? playLyre() : goldHarp(), leftPalm(levi));
      inst.rotation.x = 1.33;
      stage.animate((elapsed) => {
        levi.rightArm.rotation.set(-0.54, 0, 0.25);
        levi.rightForearm.rotation.set(-0.98 + 0.08 * Math.sin(elapsed * 4.5 + i), 0, 0.35);
      });
    }
  });

  trumpetPair(stage, [[33.4, RISHON_OUTER_FLOOR, 60.0], [34.8, RISHON_OUTER_FLOOR, 72.0]], [cx, cz - 0.4]);

  // Kohen Gadol, King, and Prophet presiding beside the cornerstone (clear of 1.60 m plinth).
  stage.actor('kohen_gadol_zahav', [33.0, RISHON_OUTER_FLOOR, 69.2], [cx, cz], 'pray_arms_up');
  const king = stage.figure('king_shlomo', [33.6, RISHON_OUTER_FLOOR, 66.2], facing(33.6, 66.2, cx, cz));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [33.8, RISHON_OUTER_FLOOR, 72.8], facing(33.8, 72.8, cx, cz));
  tintActorGarment(stage, prophet, 0xb8a384);
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  groundProphetStaff(stage, prophet, staff, RISHON_OUTER_FLOOR);
  stage.animate(() => {
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
  });

  // Joyful Biblical-era onlookers behind the choir.
  const onlookers: CrowdSpot[] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const x = 42.4 + row * 3.4 + (i % 2) * 0.6;
    const z = 60.6 + i * 2.7 + row * 0.7;
    onlookers.push({ at: [x, RISHON_OUTER_FLOOR, z], yaw: facing(x, z, cx - 1, cz - 2), variant: (i + row) % 3, scale: 0.96 });
  }
  crowd(stage, 'rishon_elder', onlookers, false, true);
}

// Traditional 12-stone Choshen engraving (Yoma 73b): 12 tribe names (50 letters with בנימן) + אברהם/יצחק/יעקב/שבטי/ישרון (22 letters) = 72 Hebrew letters total.
const CHOSHEN_STONE_TEXT: readonly (readonly [string, string])[] = [
  ['אברהם', 'ראובן'],
  ['יצחק', 'שמעון'],
  ['יעקב', 'לוי'],
  ['שבטי', 'יהודה'],
  ['ישרון', 'דן'],
  ['', 'נפתלי'],
  ['', 'גד'],
  ['', 'אשר'],
  ['', 'יששכר'],
  ['', 'זבולון'],
  ['', 'יוסף'],
  ['', 'בנימן'],
];
// Rashi, Yoma 73b: the letters forming the answer "עלה" shine across Shimon (1: ע), Levi (2: ל), and Yehudah (3: ה).
const CHOSHEN_ANSWER_HIGHLIGHT: Readonly<Record<number, string>> = { 1: 'ע', 2: 'ל', 3: 'ה' };

function makeChoshenStoneTexture(topLine: string, bottomLine: string, litChar?: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px serif';
  if (topLine) {
    ctx.fillStyle = 'rgba(255, 240, 195, 0.85)';
    ctx.fillText(topLine, 64, 30);
  }
  if (bottomLine) {
    const chars = Array.from(bottomLine);
    const step = Math.min(24, 108 / Math.max(1, chars.length));
    const startX = 64 + ((chars.length - 1) * step) / 2;
    chars.forEach((ch, idx) => {
      const cx = startX - idx * step;
      const isLit = litChar !== undefined && ch === litChar;
      ctx.fillStyle = isLit ? 'rgba(255, 244, 160, 1.0)' : 'rgba(255, 232, 175, 0.82)';
      ctx.font = isLit ? 'bold 38px serif' : 'bold 30px serif';
      ctx.fillText(ch, cx, topLine ? 72 : 52);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Twelve transparent Hebrew letter decals over the Choshen gemstones (Yoma 73b), matched to `humanFigures.ts` torso space. */
function attachChoshenGlow(stage: Staging, rig: DetailedHumanRig, animateLetters: boolean): void {
  const TORSO_Y = 0.82;
  const gemsGroup = new THREE.Group();
  gemsGroup.name = 'Choshen Urim veTumim letters';
  const decalGeo = new THREE.PlaneGeometry(0.036, 0.030);
  const stones: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseZ: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.056 - col * 0.056;
    const y = 1.326 - row * 0.047 - TORSO_Y;
    const baseZ = 0.172 - Math.abs(col - 1) * 0.005 + 0.011;
    const [topLine, bottomLine] = CHOSHEN_STONE_TEXT[i]!;
    const litChar = animateLetters ? CHOSHEN_ANSWER_HIGHLIGHT[i] : undefined;
    const tex = makeChoshenStoneTexture(topLine, bottomLine, litChar);
    if (tex) stage.cleanup(() => tex.dispose());
    const mat = new THREE.MeshBasicMaterial({
      map: tex ?? undefined,
      color: litChar ? 0xffe880 : 0xf4dca0,
      transparent: true,
      opacity: litChar ? 0.55 : 0.42,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(decalGeo, mat);
    mesh.position.set(x, y, baseZ);
    gemsGroup.add(mesh);
    stones.push({ mesh, mat, baseZ });
  }
  stage.grip(gemsGroup, rig.torso);

  // Subtle golden radiance veil anchored directly in front of the Choshen using facing direction.
  const halo = veil(stage, 'Choshen golden aura', 1, 0xffd166, THREE.AdditiveBlending, [0, 0, 0]);
  const choshenWorld = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const centerStone = stones[4]!.mesh;
  // Rashi, Yoma 73b: ע (Shimon, 1), ל (Levi, 2), ה (Yehudah, 3) illuminate in sequence to spell "עלה".
  const activeSequence = [1, 2, 3] as const;

  stage.animate((elapsed, sceneElapsed) => {
    let totalGlow = 0;
    stones.forEach(({ mesh, mat, baseZ }, i) => {
      if (!animateLetters) {
        mat.opacity = 0.34 + 0.08 * Math.sin(elapsed * 1.8 + i * 0.5);
        mesh.position.z = baseZ;
        return;
      }
      const seqIdx = activeSequence.indexOf(i as typeof activeSequence[number]);
      if (seqIdx < 0) {
        mat.opacity = 0.28 + 0.05 * Math.sin(elapsed * 1.4 + i);
        mesh.position.z = baseZ;
        return;
      }
      const reveal = ease((sceneElapsed - (1.0 + seqIdx * 2.1)) / 1.4);
      const shimmer = 0.88 + 0.12 * Math.sin(elapsed * 4.0 + seqIdx * 1.2);
      mat.opacity = 0.42 + reveal * 0.58 * shimmer;
      mesh.position.z = baseZ + reveal * 0.008;
      totalGlow += reveal * shimmer;
    });
    rig.root.updateMatrixWorld(true);
    rig.root.getWorldDirection(forward);
    centerStone.getWorldPosition(choshenWorld);
    choshenWorld.addScaledVector(forward, 0.045);
    const radius = animateLetters ? 0.11 + Math.min(1, totalGlow * 0.35) * 0.06 : 0.10;
    const opacity = animateLetters ? 0.06 + Math.min(1, totalGlow * 0.35) * 0.12 : 0.05;
    halo.set(0, choshenWorld.x, choshenWorld.y, choshenWorld.z, radius, radius * 1.05, opacity);
  });
}

function urimApproach(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1', 'usher-1', 'usher--1');
  const kg = stage.actor('kohen_gadol_zahav', [12.5, 0.06, 0], [-124, 0], 'idle',
    { en: 'Kohen Gadol · Bigdei Zahav', he: 'כהן גדול בבגדי זהב' });
  attachChoshenGlow(stage, kg, false);

  const king = stage.figure('king_shlomo', [19.5, 0.06, 0], facing(19.5, 0, -124, 0));
  poseRoyalStillness(stage, king, 0.05);
  stage.animate((elapsed, sceneElapsed) => {
    const t = ease(sceneElapsed / 9.5);
    const walking = sceneElapsed < 9.5 ? Math.sin(elapsed * 4.6) * 0.32 * (1 - t * 0.4) : 0;
    king.root.position.x = lerp(19.5, 16.0, t) * AMAH;
    king.leftLeg.rotation.x = walking;
    king.rightLeg.rotation.x = -walking;
    king.leftArm.rotation.x = -0.26 - walking * 0.45;
    king.rightArm.rotation.x = -0.26 + walking * 0.45;
  });

  const beisDin = stage.host.place('pilgrim_biblical', 17.8, -1.5, -124, 0, 'idle',
    { elder: true, fixedY: 0.06, label: { en: 'Elder of the Great Beis Din', he: 'זקן מבית דין הגדול' } });
  tintActorGarment(stage, beisDin, 0xd8cdb8);
  stage.animate((elapsed) => {
    beisDin.torso.rotation.x = 0.04 + Math.sin(elapsed * 1.2) * 0.01;
    beisDin.head.rotation.x = 0.06;
  });
}

function urimQuestion(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1', 'usher-1', 'usher--1');
  const kg = stage.actor('kohen_gadol_zahav', [12.5, 0.06, 0], [-124, 0], 'idle',
    { en: 'Facing the Aron & Shechinah', he: 'פניו למערב כלפי השכינה' });
  stage.animate(() => { kg.torso.rotation.x = 0.04; });
  attachChoshenGlow(stage, kg, false);

  const king = stage.figure('king_shlomo', [16.0, 0.06, 0], facing(16.0, 0, -124, 0));
  poseRoyalStillness(stage, king, 0.12);

  const beisDin = stage.host.place('pilgrim_biblical', 17.8, -1.5, -124, 0, 'idle',
    { elder: true, fixedY: 0.06, label: { en: 'Elder of the Great Beis Din', he: 'זקן מבית דין הגדול' } });
  tintActorGarment(stage, beisDin, 0xd8cdb8);
  stage.animate((elapsed) => {
    beisDin.torso.rotation.x = 0.07 + Math.sin(elapsed * 1.3) * 0.01;
    beisDin.head.rotation.x = 0.10;
  });
}

function urimLettersAnswer(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1', 'usher-1', 'usher--1');
  const kg = stage.actor('kohen_gadol_zahav', [12.5, 0.06, 0], [-124, 0], 'idle',
    { en: 'Illuminated Choshen Letters', he: 'אותיות החושן מאירות' }, -0.05);
  stage.animate(() => {
    kg.head.rotation.x = 0.44;
    kg.torso.rotation.x = 0.04;
    kg.leftArm.rotation.set(-0.22, 0, 0.10);
    kg.rightArm.rotation.set(-0.22, 0, -0.10);
    kg.leftForearm.rotation.set(-0.42, 0, 0);
    kg.rightForearm.rotation.set(-0.42, 0, 0);
  });
  attachChoshenGlow(stage, kg, true);

  const king = stage.figure('king_shlomo', [16.0, 0.06, 0], facing(16.0, 0, -124, 0));
  poseRoyalStillness(stage, king, 0.10);

  const beisDin = stage.host.place('pilgrim_biblical', 17.8, -1.5, -124, 0, 'idle',
    { elder: true, fixedY: 0.06, label: { en: 'Elder of the Great Beis Din', he: 'זקן מבית דין הגדול' } });
  tintActorGarment(stage, beisDin, 0xd8cdb8);
}

const YISRAEL_FLOOR = SHENI.levels.yisrael + 0.04;
const beseira = { en: 'Elders of B’nei Beseira', he: 'זקני בני בתירה' };
const hillel = { en: 'Hillel HaZaken', he: 'הלל הזקן' };

function elder(stage: Staging, [x, fixedY, z]: Vec3, [tx, tz]: readonly [number, number], label?: BilingualText, speaking = false, dress?: DetailedDress) {
  return stage.host.place(dress ? 'pilgrim_herodian' : 'tanna_sage', x, z, tx, tz, speaking ? 'speak_joy' : 'idle', { dress, fixedY, elder: true, label });
}

// Local +Z is the animal's nose. The blade lies lengthwise in the fleece (Pesachim 66a).
function pesachLamb(knife: boolean, creamy = false) {
  const p = new PropModel();
  const pairs = [new PropModel(), new PropModel()];
  const bodyFin: Finish = creamy ? 'woolLinen' : 'linen';
  const fleeceFin: Finish = creamy ? 'woolCream' : 'flour';
  p.oval(bodyFin, [0.20, 0.22, 0.39], [0, 0.46, 0]);
  // Broad alyah tail (Vayikra 3:9).
  p.oval(fleeceFin, [0.082, 0.095, 0.11], [0, 0.43, -0.40]);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const angle = j * 0.85 + (i % 2) * 0.12;
      const r = 0.156 - 0.013 * i * i;
      p.oval(fleeceFin, [0.088, 0.092, 0.113], [r * Math.sin(angle), 0.46 + r * Math.cos(angle), i * 0.137]);
    }
  }
  p.oval(bodyFin, [0.126, 0.18, 0.125], [0, 0.59, 0.31]);
  p.oval('stonePale', [0.104, 0.116, 0.163], [0, 0.69, 0.416]);
  p.oval(fleeceFin, [0.11, 0.06, 0.105], [0, 0.78, 0.39]);
  p.oval('muzzle', [0.053, 0.034, 0.032], [0, 0.65, 0.561]);
  for (const s of SIGNS) {
    p.oval('hoofDark', [0.013, 0.014, 0.014], [s * 0.085, 0.716, 0.492]);
    p.oval(bodyFin, [0.09, 0.029, 0.043], [s * 0.137, 0.733, 0.377]);
    for (const end of SIGNS) {
      const legs = knife ? pairs[s === end ? 0 : 1] : p;
      legs.rod('stonePale', [s * 0.11, 0.045, end * 0.25], [s * 0.11, 0.42, end * 0.22], 0.024, 0.054);
      legs.oval('hoofDark', [0.035, 0.034, 0.046], [s * 0.11, 0.034, end * 0.25 + 0.01]);
    }
  }
  if (knife) {
    p.box('silver', [0.012, 0.056, 0.217], [0, 0.703, 0.02]);
    p.rod('cedar', [0, 0.712, -0.22], [0, 0.712, -0.086], 0.017);
    p.rod('silver', [0, 0.712, -0.105], [0, 0.712, -0.085], 0.022);
  }
  const body = p.finish(knife ? 'Knife tucked in fleece' : 'Pesach lamb');
  if (knife) {
    for (const [idx, model] of pairs.entries()) {
      const legGroup = model.finish(idx === 0 ? 'First diagonal' : 'Second diagonal');
      // Shift leg group pivot to hip/shoulder (y = 0.42 m) so legs swing naturally without sliding.
      legGroup.position.y = 0.42;
      for (const child of legGroup.children) {
        if (child instanceof THREE.Mesh) child.geometry.translate(0, -0.42, 0);
      }
      body.add(legGroup);
    }
  }
  return body;
}

/** Young goat kid with curved horns and blunt chalaf tucked between the horns (Pesachim 66a). */
function pesachKid(knife: boolean) {
  const p = new PropModel();
  const pairs = [new PropModel(), new PropModel()];
  p.oval('stoneWarm', [0.16, 0.18, 0.34], [0, 0.46, 0]);
  p.oval('darkleather', [0.042, 0.075, 0.042], [0, 0.50, -0.35]);
  p.rod('stoneWarm', [0, 0.44, 0.20], [0, 0.74, 0.34], 0.11, 0.078);
  p.oval('stoneWarm', [0.095, 0.105, 0.145], [0, 0.74, 0.39]);
  p.oval('muzzle', [0.052, 0.036, 0.042], [0, 0.69, 0.52]);
  for (const s of SIGNS) {
    p.oval('hoofDark', [0.012, 0.013, 0.013], [s * 0.078, 0.76, 0.46]);
    p.rod('stoneWarm', [s * 0.09, 0.78, 0.35], [s * 0.13, 0.87, 0.30], 0.022, 0.012);
    p.rod('horn', [s * 0.045, 0.82, 0.36], [s * 0.072, 0.96, 0.28], 0.024, 0.011);
    for (const end of SIGNS) {
      const legs = knife ? pairs[s === end ? 0 : 1] : p;
      legs.rod('stoneWarm', [s * 0.095, 0.045, end * 0.23], [s * 0.095, 0.42, end * 0.20], 0.021, 0.048);
      legs.oval('hoofDark', [0.031, 0.034, 0.042], [s * 0.095, 0.034, end * 0.23 + 0.01]);
    }
  }
  if (knife) {
    p.box('silver', [0.010, 0.046, 0.18], [0, 0.89, 0.33]);
    p.rod('cedar', [0, 0.89, 0.14], [0, 0.89, 0.24], 0.014);
  }
  const body = p.finish(knife ? 'Kid with knife between horns' : 'Pesach kid');
  if (knife) {
    for (const [idx, model] of pairs.entries()) {
      const legGroup = model.finish(idx === 0 ? 'First diagonal' : 'Second diagonal');
      legGroup.position.y = 0.42;
      for (const child of legGroup.children) {
        if (child instanceof THREE.Mesh) child.geometry.translate(0, -0.42, 0);
      }
      body.add(legGroup);
    }
  }
  return body;
}

function hillelQuestion(stage: Staging) {
  hideStepMusicians(stage);
  const lamb = pesachLamb(false);
  for (const s of SIGNS) {
    const sage = elder(stage, [58, NASHIM_FLOOR, s * 2], [56, -s * 2], s < 0 ? beseira : undefined);
    stage.animate(t => { sage.head.rotation.y = 0.21 * Math.sin(t + s); });
    for (let i = 0; i < 6; i++) {
      const x = 61 + i * 2.1, z = s * (8.4 - i * 1.33);
      stage.actor('pilgrim_herodian', [x, NASHIM_FLOOR, z], [58, 0], 'idle');
      if (i % 2 === 0) stage.put(lamb.clone(), [x - 1.5, NASHIM_FLOOR, z - s * 1.8], -1.55 + s * 0.23);
    }
  }
}

function hillelProofs(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni before Herod', 'entry--1', 'entry-1');
  stage.host.replaceFixed?.('Bayis Sheni', 'entry--1', 'entry-1');
  elder(stage, [20.5, YISRAEL_FLOOR, 0], [16, 0], hillel, true);
  for (const s of SIGNS) {
    for (let i = 0; i < 3; i++) {
      elder(stage, [19.0 + 0.65 * i * i, YISRAEL_FLOOR, s * (3 + 2.4 * i)], [20.5, 0], s < 0 && i === 0 ? beseira : undefined);
      stage.actor('kohen_white', [9.5, AZARAH_FLOOR, s * (1 + 2.5 * i)], [17, s * 2], 'idle');
    }
  }
}

function hillelFleece(stage: Staging) {
  hideStepMusicians(stage);
  elder(stage, [55, NASHIM_FLOOR, 0], [62, 0], hillel);
  const lamb = pesachLamb(true);
  const kid = pesachKid(true);
  for (const s of SIGNS) {
    elder(stage, [56, NASHIM_FLOOR, s * 3], [62, 0], s < 0 ? beseira : undefined);
    for (let i = 0; i < 3; i++) {
      const x = 64 + i, z = s * (1.4 + 2.75 * i);
      const leader = stage.walk('pilgrim_herodian', [x - 2, NASHIM_FLOOR, z], [x - 6, NASHIM_FLOOR, z], 6);
      const animal = stage.put((i === 1 ? kid : lamb).clone(), [x, NASHIM_FLOOR, z], -Math.PI / 2);
      const ropeP = new PropModel();
      ropeP.rod('cord', [0, 0.72, 0.35], [0, 0.85, 0.96], 0.008);
      animal.add(ropeP.finish('Lead cord'));
      const legs = [animal.getObjectByName('First diagonal')!, animal.getObjectByName('Second diagonal')!];
      stage.animate((_, t) => {
        animal.position.x = leader.root.position.x + 2 * AMAH;
        const swing = 0.22 * Math.sin(5 * t + i + s) * (1 - ease(t - 5));
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
      });
    }
  }
}

function hillelNasi(stage: Staging) {
  const suppress = ['entry--1', 'entry-1', 'silver--1', 'silver-1'];
  stage.host.replaceFixed?.('Bayis Sheni', ...suppress);
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...suppress);
  elder(stage, [22, YISRAEL_FLOOR, 0], [28, 0], { en: 'Hillel the Nasi', he: 'הלל הנשיא' });
  // Silver trumpets sounded by Kohanim inside Ezras Kohanim (clear of B'nei Beseira elders).
  trumpetPair(stage, SIGNS.map(s => [10.5, AZARAH_FLOOR, s * 4.5]), [22, 0]);
  for (const s of SIGNS) {
    elder(stage, [22, YISRAEL_FLOOR, s * 3.2], [22, 0], s < 0 ? beseira : undefined);
    // Single-metal rows of rounded-bottom bezichin (Pesachim 5:5), running E–W toward the Mizbeach.
    const bowl = basin(s < 0 ? 'gold' : 'silver', undefined, true);
    for (let i = 0; i < 6; i++) {
      // Six in a row on the floor of the Azarah, between the Mizbeach and the Duchan seam at x = 11.5.
      const priest = stage.actor('kohen_white', [4.6 + 1.28 * i, AZARAH_FLOOR, s * 12], [-13, s * 12], 'idle');
      offerBeforeHim(stage, priest);
      stage.grip(bowl.clone(), priest.torso).position.set(0, 0.37, 0.49);
    }
    // Vocal Hallel choir Levi'im on the Duchan step (x = 12.25, y = 15.54) facing inward/east.
    for (let i = 0; i < 4; i++) {
      stage.actor('levi_choir', [12.25, SHENI.levels.yisrael + 2.04, s * (2 + 2.4 * i)], [24, 0], 'speak_joy');
    }
  }
}

// Soft camera-facing falloff around a world-space anchor. No additional light sources.
function radiance(stage: Staging, at: Vec3, width: number, height: number, strength: number) {
  const glow = veil(stage, 'Golden radiance', 2, 0xffc567, THREE.AdditiveBlending, at, THREE.FrontSide);
  stage.animate(t => {
    const pulse = strength * (0.88 + 0.12 * Math.sin(1.6 * t));
    glow.set(0, 0, 0, 0, width, height, pulse);
    glow.set(1, 0, 0, 0, width * 0.34, height * 0.86, pulse * 0.8);
  });
}

function kamtzaCalf(stage: Staging) {
  // Seated flat on AZARAH_FLOOR (16.04), well west of the x = 11.5 Duchan seam, facing Bar Kamtza & Ezras Yisrael.
  const { group, head } = heiferBody({ calf: true, hideFinish: 'calfHide', muzzleFinish: 'calfMuzzle', blemish: true });
  group.scale.setScalar(0.64);
  stage.put(group, [6.2, AZARAH_FLOOR, -18.5], 1.32);
  stage.animate(t => { head.rotation.x = 0.12 + 0.08 * Math.sin(t); });
  const inspectors: readonly [number, number][] = [[7.7, -17.4], [7.5, -19.6], [4.9, -19.4]];
  inspectors.forEach(([x, z], idx) => {
    const priest = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [6.8, -18.3], 'idle',
      idx === 0 ? { en: 'Inspecting Kohanim', he: 'כהנים בודקי מומין' } : undefined);
    stage.animate(t => {
      priest.torso.rotation.x = 0.28 + 0.02 * Math.sin(t + idx);
      priest.head.rotation.x = 0.22;
      priest.rightArm.rotation.set(-0.78, 0, -0.14);
      priest.rightForearm.rotation.x = -0.62;
    });
  });
  // Bar Kamtza waits grounded on Ezras Yisrael (13.54) wearing a safely tinted garment (skin/eyes/stripes untouched).
  const envoy = stage.actor('pilgrim_herodian', [15.2, YISRAEL_FLOOR, -16.5], [6.2, -18.5], 'idle',
    { en: 'Bar Kamtza', he: 'בר קמצא' });
  tintActorGarment(stage, envoy, 0x923c32);
}

function kamtzaDebate(stage: Staging) {
  for (const s of SIGNS) {
    for (let i = -2; i <= 2; i++) {
      const lbl = s < 0 && i === 0 ? { en: 'R. Zechariah ben Avkulas', he: 'רבי זכריה בן אבקולס' } : undefined;
      const sage = elder(stage, [20.5 + s * (2.5 - 0.29 * i * i), YISRAEL_FLOOR, 50 + 2 * i], [20.5, 50], lbl);
      stage.animate(t => {
        sage.head.rotation.y += 0.14 * Math.sin(0.8 * t + i + s);
        if (i === s) {
          sage.rightArm.rotation.x = -0.58 + 0.06 * Math.sin(1.4 * t + s);
          sage.rightForearm.rotation.x = -0.92;
        }
      });
    }
    stage.actor('kohen_white', [15, YISRAEL_FLOOR, 50 + s * 2], [20.5, 50], 'idle');
  }
}

function kamtzaPause(stage: Staging) {
  const rabbi = elder(stage, [20.5, YISRAEL_FLOOR, 50], [23.5, 44.5],
    { en: 'R. Zechariah ben Avkulas', he: 'רבי זכריה בן אבקולס' });
  // Leave the NNE arc (toward Bar Kamtza at 23.5, 44.5) clear so no elder blocks Rabbi Zechariah's sightline.
  for (let i = 0; i < 8; i++) {
    const a = lerp(0.18, TAU - 1.38, i / 7);
    elder(stage, [20.5 + 2.5 * Math.cos(a), YISRAEL_FLOOR, 50 + 4 * Math.sin(a)], [20.5, 50]);
  }
  for (const s of SIGNS) stage.actor('kohen_white', [15.5, YISRAEL_FLOOR, 50 + s * 3.2], [20.5, 50], 'idle');
  const bar = stage.actor('pilgrim_herodian', [23.5, YISRAEL_FLOOR, 44.5], [20.5, 50], 'idle',
    { en: 'Bar Kamtza', he: 'בר קמצא' });
  tintActorGarment(stage, bar, 0x923c32);
  const yaw = bar.root.rotation.y;
  stage.animate((_, t) => {
    rabbi.head.rotation.x += 0.20;
    // Bar Kamtza turns north (-Z, yaw = PI) toward Sha'ar Nikanor to depart rather than staring into the east wall.
    bar.root.rotation.y = lerp(yaw, Math.PI, ease((t - 1) / 3));
  });
}

function kamtzaUnity(stage: Staging) {
  const spots: Record<'herodian' | 'woman_sheni' | 'child_sheni', CrowdSpot[]> = { herodian: [], woman_sheni: [], child_sheni: [] };
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    const x = 190 + 3.1 * Math.cos(a), z = 3.1 * Math.sin(a);
    const kind = i % 4 === 1 ? 'woman_sheni' : i % 6 === 2 ? 'child_sheni' : 'herodian';
    spots[kind].push({ at: [x, PAVEMENT, z], yaw: facing(x, z, 190, 0), scale: kind === 'child_sheni' ? 0.90 : 0.94 + (i % 3) * 0.03, variant: i % 4 });
  }
  crowd(stage, 'herodian', spots.herodian);
  crowd(stage, 'woman_sheni', spots.woman_sheni);
  crowd(stage, 'child_sheni', spots.child_sheni);
  radiance(stage, [190, 3.8, 0], 2.6, 1.8, 0.16);
}

// Corner chambers inside templeEras.ts lishkos() sit at nashim + 0.06 (6.06), 9.6 mm above NASHIM_FLOOR (6.04).
const DIR_FLOOR = SHENI.levels.nashim + 0.06;
const tileAt: Vec3 = [143.2, DIR_FLOOR, -37.2];

function splitLog(p: PropModel, x: number, y: number, z: number, length: number, bark: Finish) {
  // Half-round bark with a flat split face and a lighter cross-section at either end.
  const section = new THREE.Shape();
  section.absarc(0, 0, 0.084, 0, Math.PI, false);
  section.closePath();
  p.add(bark, new THREE.ExtrudeGeometry(section, { depth: length, bevelEnabled: false, curveSegments: 8 })
    .translate(x, y, z - length / 2));
  p.box('endgrain', [0.16, 0.005, length], [x, y, z]);
  for (const s of SIGNS) {
    p.add('endgrain', new THREE.ExtrudeGeometry(section, { depth: 0.003, bevelEnabled: false, curveSegments: 8 })
      .translate(x, y, z + s * length / 2 - 0.0015));
  }
}

function woodCords(stage: Staging) {
  const goodBarks: readonly Finish[] = ['cedar', 'oliveWood', 'bark'];
  for (const s of SIGNS) {
    const p = new PropModel();
    const rows = s < 0 ? 8 : 5;
    for (let row = 0; row < rows; row++) {
      const count = 9 - Math.floor(row / 2);
      for (let i = 0; i < count; i++) {
        const bark: Finish = s < 0 ? goodBarks[(i + row) % goodBarks.length]! : (i + row) % 2 ? 'ink' : 'char';
        const jitter = s < 0 ? 0.015 * Math.cos(i + row) : 0.045 * Math.sin(i * 2.7 + row);
        splitLog(p, (i - (count - 1) / 2) * 0.17, 0.003 + row * 0.086, jitter,
          0.68 + 0.05 * Math.sin(i * 4 + row), bark);
      }
    }
    stage.put(p.finish(s < 0 ? 'Fig and walnut wood for the altar' : 'Wood set aside'),
      [143 + s * 6, DIR_FLOOR, s < 0 ? -39.5 : -40.5]);
  }
}

function placeDirTile(stage: Staging, withSeam: boolean) {
  const p = new PropModel();
  const outline = new THREE.Shape();
  const r = 0.561;
  outline.moveTo(-r, -r).lineTo(r, -r).lineTo(r, r).lineTo(-r, r).closePath();
  p.add('stonePale', new THREE.ExtrudeGeometry(outline, {
    depth: 0.062, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 1,
  }).rotateX(-Math.PI / 2).translate(0, -0.031, 0));
  p.box('ink', [1.18, 0.004, 1.18], [0, 0.001, 0]);
  stage.put(p.finish('Raised limestone flagstone'), tileAt);
  if (withSeam) {
    const seam = new PropModel();
    for (const s of SIGNS) {
      seam.box('gold', [1.12, 0.005, 0.008], [0, 0.047, s * 0.56]);
      seam.box('gold', [0.008, 0.005, 1.12], [s * 0.56, 0.047, 0]);
    }
    pulseGold(stage, seam, 'Gilded hairline of light', tileAt);
    radiance(stage, [143.2, DIR_FLOOR + 0.18, -37.2], 1.15, 0.36, 0.32);
  }
}

function dirSorting(stage: Staging) {
  woodCords(stage);
  placeDirTile(stage, false);
  const stoolYaw = facing(144.2, -36, 143, -39.5);
  const stool = new PropModel();
  stool.box('endgrain', [0.68, 0.07, 0.4], [0, 0.47, 0]);
  for (const s of SIGNS) {
    stool.box('cedar', [0.07, 0.44, 0.34], [s * 0.25, 0.22, 0]);
  }
  stool.box('cedar', [0.5, 0.06, 0.055], [0, 0.18, 0]);
  stage.put(stool.finish('Low sorting bench'), [144.2, DIR_FLOOR, -36], stoolYaw);
  for (const [x, z] of [[144.2, -36], [137, -34.5], [149, -35]]) {
    const seated = x === 144.2;
    const priest = stage.actor('kohen_white', [x, DIR_FLOOR, z], [143, -39.5], seated ? 'seated_watch' : 'idle',
      seated ? { en: 'Kohen Sorting Wood', he: 'כהן בודק עצים' } : undefined, 1.62);
    const p = new PropModel();
    splitLog(p, 0, 0, 0, 0.62, 'cedar');
    // Seat split face directly on offerBeforeHim() palms (y = 0.328 m, z = 0.50 m).
    const log = stage.grip(p.finish('Split fig log'), priest.torso);
    log.position.set(0, 0.331, 0.50);
    log.rotation.y = Math.PI / 2;
    offerBeforeHim(stage, priest);
    stage.animate(t => {
      const rock = Math.sin(1.5 * t + x);
      log.rotation.x = 0.10 * rock;
      priest.leftForearm.rotation.x = -0.86 + 0.05 * rock;
      priest.rightForearm.rotation.x = -0.86 - 0.05 * rock;
      priest.head.rotation.x = 0.32;
      priest.head.rotation.y = 0.16 * Math.cos(t + x);
    });
  }
}

function pulseGold(stage: Staging, p: PropModel, name: string, at: Vec3) {
  const lines = stage.put(p.finish(name), at);
  for (const mesh of lines.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.emissive.setHex(0xffb830);
    mat.transparent = true;
    mat.depthWrite = false;
    stage.animate(t => {
      mat.opacity = 0.72 + 0.16 * Math.sin(1.6 * t);
      mat.emissiveIntensity = 1.6 * mat.opacity;
    });
  }
  return lines;
}

function dirTile(stage: Staging, moment: 'inspect' | 'turn' | 'memory') {
  woodCords(stage);
  placeDirTile(stage, moment !== 'inspect');
  if (moment === 'memory') {
    radiance(stage, [143.2, DIR_FLOOR + 1.8, -37.2], 0.98, 1.8, 0.52);
    return;
  }
  const turn = moment === 'turn';
  const priest = stage.actor('kohen_white', [141.6, DIR_FLOOR, -36.4], [143.2, -37.2], 'idle',
    { en: 'Kohen Sorting Wood', he: 'כהן בודק עצים' });
  const yaw = priest.root.rotation.y;
  const fellow = turn ? stage.actor('kohen_white', [148.5, DIR_FLOOR, -34.5], [142.2, -36.6], 'idle',
    { en: 'Fellow Kohen', he: 'חברו הכהן' }) : undefined;
  stage.animate((_, t) => {
    const u = turn ? ease((t - 1) / 3) : 0;
    const v = turn ? ease((t - 4.5) / 3.0) : 0;
    priest.root.rotation.y = yaw - 0.50 * u;
    priest.torso.rotation.x = 0.42 - 0.32 * u + 0.24 * v;
    priest.head.rotation.set(0.48 - 0.44 * u + 0.34 * v, -0.48 * u * (1 - 0.5 * v), 0);
    priest.rightArm.rotation.set(-0.66 * u * (1 - v), 0, -0.32 * u * (1 - v));
    if (fellow) fellow.head.rotation.x = 0.22 * v;
  });
}

interface YechezkelPath {
  look?: readonly [number, number];
  walkTo?: readonly [number, number];
  walkDur?: number;
  /** Head pitch in radians; positive looks down. */
  gaze?: number;
}

function yechezkel(stage: Staging, [x, fixedY, z]: Vec3, writing = false, following = false, path: YechezkelPath = {}) {
  const [lookX, lookZ] = path.look ?? [fixedY === 4 ? 32 : x - 5, following ? z : 0];
  const prophet = stage.host.place('pilgrim_biblical', x, z, lookX, lookZ, following ? 'walk' : 'idle', {
    fixedY, elder: true, label: { en: 'Yechezkel HaNavi', he: 'יחזקאל הנביא' },
    walkTo: following ? (path.walkTo ?? [208, z]) : undefined, walkDur: path.walkDur ?? 12,
  });
  // Soften the bright crimson tunic into a muted prophetic tone distinct from King Shlomo's royal robe.
  tintActorGarment(stage, prophet, 0xc8c0ae);
  const scroll = propheticScroll();
  if (writing) {
    const sheet = new PropModel();
    sheet.box('parchment', [0.36, 0.34, 0.004], [-0.18, 0, 0]);
    sheet.rod('parchment', [-0.36, -0.18, 0], [-0.36, 0.18, 0], 0.025);
    scroll.add(sheet.finish('Open parchment'));
    // Tilt open scroll toward the prophet's eyes so the stylus touches its inner face without piercing through.
    scroll.rotation.x = -0.45;
  }
  stage.grip(scroll, prophet.torso).position.set(0.11, writing ? 0.39 : 0.41, writing ? 0.55 : 0.51);
  // Only attach the reed stylus when writing (Yechezkel 43:11).
  if (writing) {
    const pen = new PropModel();
    pen.rod('wicker', [0, -0.13, 0], [0, 0.09, 0], 0.004, 0.009);
    pen.rod('ink', [0, -0.15, 0], [0, -0.13, 0], 0.001, 0.004);
    const stylus = stage.grip(pen.finish('Reed stylus'), prophet.handHold);
    stylus.rotation.set(Math.PI * 0.35, 0, -0.25);
  }
  offerBeforeHim(stage, prophet);
  stage.animate(t => {
    prophet.head.rotation.x = writing ? 0.34 : (path.gaze ?? -0.12);
    if (writing) {
      prophet.rightForearm.rotation.x = -1.08 + 0.08 * Math.sin(4 * t);
      prophet.rightForearm.rotation.z = 0.10 + 0.11 * Math.sin(2.5 * t);
    }
  });
  return prophet;
}

/** `glide` is the travel in amos along x over `duration` seconds; `true` is the 32-amah westward walk of the gate scene. */
function measuringReed(stage: Staging, at: Vec3, glide: boolean | number = false, duration = 12, floorY?: number, yAt?: (x: number, z: number) => number) {
  const travel = glide === true ? -32 : glide || 0;
  const p = new PropModel();
  const half = 3 * AMAH;
  p.rod('gold', [-half, 0, 0], [half, 0, 0], 0.035, 0.03);
  for (let i = 0; i <= 6; i++) {
    const x = i * AMAH - half;
    const x0 = i === 0 ? x : x - 0.039;
    const x1 = i === 0 ? x + 0.039 : x;
    const mid = (x0 + x1) * 0.5;
    p.rod('bronze', [x0, 0, 0], [x1, 0, 0], 0.041);
    p.rod('silver', [mid - 0.010, 0, 0], [mid + 0.010, 0, 0], 0.046);
  }
  const reed = stage.put(p.finish('Six-amah measuring reed'), at);
  // Ground the additive glow cleanly on floorY (total height 3.7 m = 7.7 amos, zero underground plunge).
  const glowHalfH = 1.85;
  const baseFloor = floorY ?? at[1];
  const glowOffsetY = (baseFloor - at[1]) * AMAH + glowHalfH;
  const glow = veil(stage, 'Measuring light', 1, 0xffd775, THREE.AdditiveBlending, at, THREE.FrontSide);
  stage.animate((t, seconds) => {
    const dx = travel ? travel * AMAH * Math.min(1, seconds / duration) : 0.12 * Math.sin(0.7 * t);
    const dy = 0.055 * Math.sin(1.4 * t);
    const wxAmos = at[0] + dx / AMAH;
    const wzAmos = at[2];
    const wyAmos = yAt ? yAt(wxAmos, wzAmos) : at[1];
    const yShift = (wyAmos - at[1]) * AMAH + dy;
    reed.position.set(at[0] * AMAH + dx, wyAmos * AMAH + dy, at[2] * AMAH);
    glow.set(0, dx, glowOffsetY + yShift, 0, 0.84, glowHalfH, 0.68);
  });
}

function yechezkelReed(stage: Staging) {
  // North of the angled stream kerb (z >= 4.90) and clear of the Herodian sluice (z = 7.8..12.6).
  yechezkel(stage, [261, -3.5, -2.4]);
  measuringReed(stage, [256, 0.4, 0], false, 12, -3.0);
  const flax = new PropModel();
  const path = Array.from({ length: 151 }, (_, i) => {
    const r = 0.09 + 0.0013 * i, angle = i * TAU / 25;
    return new THREE.Vector3(r * Math.cos(angle), 0.016, r * Math.sin(angle));
  });
  flax.add('cord', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 160, 0.014, 6, false));
  flax.rod('cord', [0.285, 0.016, 0], [0.55, 0.016, 0.38], 0.014);
  // Placed visibly on the dry outer approach terrace east of the steps (clear of the stream and south jamb).
  stage.put(flax.finish('Coiled flax measuring cord'), [259.2, -3.5, 1.4]);
}

function yechezkelGate(stage: Staging) {
  // Dry north side of the Outer East Gate passage (clear of north stream kerb z=1.56 and plinth z=-5.08).
  yechezkel(stage, [240, 0, -2.4], false, true, { walkTo: [208, -2.4] });
  measuringReed(stage, [238, 2.9, 0], true, 12, 0);
  // Guardroom doorway centers (x = 241, 230, 219) just inside the open passage edge (|z| = 4.98, clear of stream kerb <= 4.44).
  const posts = new PropModel();
  for (const x of [241, 230, 219]) for (const s of SIGNS) {
    const z = 4.98 * s * AMAH;
    posts.rod('gold', [x * AMAH, 0, z], [x * AMAH, 6 * AMAH, z], 0.023);
    for (let i = 1; i <= 6; i++) posts.box('gold', [i === 6 ? 0.48 : 0.24, 0.035, 0.045], [x * AMAH, i * AMAH, z]);
    // 6-amah horizontal doorway span marker (each guardroom is 1 reed wide).
    posts.rod('gold', [(x - 3) * AMAH, 0.08 * AMAH, z], [(x + 3) * AMAH, 0.08 * AMAH, z], 0.022);
  }
  pulseGold(stage, posts, 'Guard chamber measurements', [0, 0, 0]);
}

function yechezkelCourt(stage: Staging) {
  // Inside the open Inner Court (x = 43 < 50), visible after entering through the Inner East Gate.
  yechezkel(stage, [43, 4, 4.5]);
  measuringReed(stage, [32, 7, 0], false, 12, 4);
  const rays = new PropModel();
  for (const s of SIGNS) {
    const z = s * 16 * AMAH;
    // Step south base line around the Kevesh junction & SE missing Yesod corner.
    if (s < 0) rays.rod('gold', [16 * AMAH, 0, z], [-16 * AMAH, 0, z], 0.045);
    else rays.rod('gold', [-8 * AMAH, 0, z], [-16 * AMAH, 0, z], 0.045);
    rays.rod('gold', [16 * AMAH, 0, z], [16 * AMAH, 10 * AMAH, z], 0.045);
    // Horizontal elevation lines at Ulam threshold height (y = 10.2 → local 6.06) clearing the Kiyor (z >= 13.92) and 12 Ulam steps.
    rays.rod('gold', [-16 * AMAH, 6.06 * AMAH, z * 0.55], [-50 * AMAH, 6.06 * AMAH, s * 7 * AMAH], 0.042);
    rays.rod('gold', [-50 * AMAH, 6.06 * AMAH, s * 7 * AMAH], [-50 * AMAH, 46 * AMAH, s * 7 * AMAH], 0.065);
  }
  rays.box('gold', [0.1, 0.1, 14 * AMAH], [-50 * AMAH, 46 * AMAH, 0]);
  pulseGold(stage, rays, 'Altar and Ulam measurements', [0, 4.14, 0]);
}

function yechezkelDesign(stage: Staging) {
  // Open Azarah pavement so the writing prophet is clearly visible from the opening close-up before the aerial pullback.
  yechezkel(stage, [42, 4, 8.5], true, false, { look: [32, 0] });
  const ribbons = new PropModel();
  const corners = veil(stage, 'Court corner beacons', 8, 0xffcb56, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  let index = 0;
  for (const half of [250, 50]) {
    // Ride cleanly atop the outer wall crest (6.15) and inner wall crest (16.15).
    const r = half * AMAH, y = (half === 250 ? 6.15 : 16.15) * AMAH;
    for (const s of SIGNS) {
      ribbons.box('gold', [2 * r, 0.12, 0.85], [0, y, s * r]);
      ribbons.box('gold', [0.85, 0.12, 2 * r], [s * r, y, 0]);
      for (const d of SIGNS) {
        const i = index++;
        ribbons.rod('gold', [s * r, y, d * r], [s * r, y + 15, d * r], 0.32, 0.08);
        stage.animate(t => corners.set(i, s * r, y + 7, d * r, 4, 16, 0.68 + 0.14 * Math.sin(t)));
      }
    }
  }
  pulseGold(stage, ribbons, 'Five hundred and one hundred amah squares', [0, 0, 0]);
}

// ---------------------------------------------------------------------------
// Yechezkel 47:1–12 — the river from beneath the threshold, and the trees on its banks
// ---------------------------------------------------------------------------

/** Centre line of the valley river below the Eastern Wall, from `WATER_PATH` and the Catmull-Rom spine in `buildStream()`. */
const RIVER_SPINE: readonly (readonly [number, number])[] = [[265.5, 10.2], [295, 10.6], [350, 13], [425, 26], [468, 42]];
const RIVER_WIDTHS: readonly (readonly [number, number])[] = [[276, 1.3], [300, 2.6], [425, 6.4], [600, 7.5]];
/** No fruit tree stands inside Har HaBayis (Devarim 16:21; Rambam, Avodas Kochavim 6:9): the orchards begin well outside its Eastern Wall. */
const ORCHARD_MIN_X = 282;
const RIVER_CURVE = new THREE.CatmullRomCurve3(
  RIVER_SPINE.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false, 'centripetal',
);

function piecewise(table: readonly (readonly [number, number])[], x: number): number {
  if (x <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [x1, v1] = table[i]!;
    const [x0, v0] = table[i - 1]!;
    if (x <= x1) return lerp(v0, v1, (x - x0) / (x1 - x0));
  }
  return table.at(-1)![1];
}
const riverZ = (x: number): number => {
  const x0 = RIVER_SPINE[0]![0], x1 = RIVER_SPINE.at(-1)![0];
  if (x <= x0) return RIVER_SPINE[0]![1];
  if (x >= x1) return RIVER_SPINE.at(-1)![1];
  return RIVER_CURVE.getPoint((x - x0) / (x1 - x0)).z;
};
const riverHalf = (x: number) => piecewise(RIVER_WIDTHS, x);
/** Ground height in metres at amos coordinates; the lower of the smooth terrain and the graded mesh, so a trunk never floats. */
const valleyGround = (x: number, z: number) => Math.min(terrainHeightAt(x * AMAH, z * AMAH), gradedTerrainHeightAt(x * AMAH, z * AMAH));
/** Surface height of `buildStream()` (+0.24 m above max 5-sample gradedTerrainHeightAt) plus 0.06 m clearance for shimmer ribbons. */
const riverRibbonY = (x: number, zc: number, w: number): number => {
  let top = -Infinity;
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    top = Math.max(top, gradedTerrainHeightAt(x * AMAH, (zc + t * w) * AMAH));
  }
  return top + 0.30;
};

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lowOval(p: PropModel, finish: Finish, [rx, ry, rz]: Vec3, at: Vec3, width = 8, height = 5): void {
  p.add(finish, new THREE.SphereGeometry(1, width, height).scale(rx, ry, rz).translate(...at));
}

type FruitTree = 'fig' | 'pomegranate' | 'citron';
const FRUIT_TREES: Record<FruitTree, { fruit: Finish; r: number; stretch: number; height: number; spread: number }> = {
  fig: { fruit: 'figGold', r: 0.105, stretch: 1.15, height: 3.3, spread: 1.9 },
  pomegranate: { fruit: 'pomegranate', r: 0.12, stretch: 1, height: 2.7, spread: 1.45 },
  citron: { fruit: 'citron', r: 0.1, stretch: 1.4, height: 3.1, spread: 1.55 },
};
const FOLIAGE: readonly Finish[] = ['leafEmerald', 'leafDeep', 'leafSun'];

/** One gnarled fruit tree in world metres with its foot at `y` (the ground), merged into `p`. */
function plantFruitTree(p: PropModel, rnd: () => number, [x, y, z]: Vec3, kind: FruitTree, scale: number): void {
  const k = FRUIT_TREES[kind];
  const h = k.height * scale;
  const reach = k.spread * scale;
  const lean: [number, number] = [(rnd() - 0.5) * 0.5 * scale, (rnd() - 0.5) * 0.5 * scale];
  const fork: Vec3 = [x + lean[0], y + h * 0.5, z + lean[1]];
  p.rod('bark', [x, y - 0.35, z], [x, y + 0.45 * scale, z], 0.36 * scale, 0.22 * scale);
  p.rod('bark', [x, y + 0.3 * scale, z], fork, 0.21 * scale, 0.12 * scale);
  const turn = rnd() * TAU;
  const lobes = 4;
  for (let i = 0; i < lobes; i++) {
    const a = turn + i * TAU / lobes + (rnd() - 0.5) * 0.5;
    const out = reach * (0.5 + 0.2 * rnd());
    const centre: Vec3 = [fork[0] + Math.cos(a) * out, y + h * (0.8 + 0.14 * rnd() - (i % 2) * 0.09), fork[2] + Math.sin(a) * out];
    p.rod('bark', fork, [lerp(fork[0], centre[0], 0.8), lerp(fork[1], centre[1], 0.8) - 0.05, lerp(fork[2], centre[2], 0.8)], 0.1 * scale, 0.05 * scale);
    const size: Vec3 = [reach * 0.62, reach * 0.5, reach * 0.62];
    lowOval(p, FOLIAGE[(i + Math.floor(rnd() * 3)) % 3]!, size, centre);
    for (let f = 0; f < 3; f++) {
      const polar = 0.45 + rnd() * 1.4;
      const az = rnd() * TAU;
      const r = k.r * scale * (0.9 + 0.3 * rnd());
      lowOval(p, k.fruit, [r, r * k.stretch, r], [
        centre[0] + size[0] * 0.95 * Math.sin(polar) * Math.cos(az),
        centre[1] + size[1] * 0.95 * Math.cos(polar),
        centre[2] + size[2] * 0.95 * Math.sin(polar) * Math.sin(az),
      ], 5, 3);
    }
  }
  lowOval(p, FOLIAGE[Math.floor(rnd() * 3)]!, [reach * 0.55, reach * 0.42, reach * 0.55], [fork[0], y + h * 1.0, fork[2]]);
}

/** Two rows of fruit trees on both banks of the valley river between `x0` and `x1` (amos), seated on the valley earth. */
function healingGrove(stage: Staging, name: string, x0: number, x1: number, columns: number, seed: number, grow: number): number {
  const rnd = seededRandom(seed);
  const trees = new PropModel();
  const kinds: readonly FruitTree[] = ['fig', 'pomegranate', 'citron', 'citron', 'fig', 'pomegranate'];
  let count = 0;
  for (let c = 0; c < columns; c++) {
    for (const bank of SIGNS) {
      const x = Math.max(ORCHARD_MIN_X, lerp(x0, x1, (c + 0.5) / columns) + (rnd() - 0.5) * 3 + (bank > 0 ? 2.5 : 0));
      const z = riverZ(x) + bank * (riverHalf(x) * 1.45 + 2.6 + rnd() * 2.4 * grow);
      const scale = (0.85 + 0.35 * rnd()) * grow;
      // When the visitor has chosen Har HaBayis of 3,000 amos, this bank lies on the mount, and no tree stands there.
      if (Math.max(Math.abs(x), Math.abs(z)) < shownMountHalf()) continue;
      plantFruitTree(trees, rnd, [x * AMAH, valleyGround(x, z), z * AMAH], kinds[(c * 2 + (bank > 0 ? 1 : 0) + Math.floor(rnd() * 2)) % kinds.length]!, scale);
      count++;
    }
  }
  if (count) stage.put(trees.finish(name), [0, 0, 0]);
  return count;
}

/** A shimmering turquoise-emerald ribbon laid just above the valley river, with no lights of its own. */
function healingRibbon(stage: Staging, x0: number, x1: number): void {
  const rows = Math.ceil((x1 - x0) / 4);
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const x = lerp(x0, x1, j / rows);
    const zc = riverZ(x);
    const w = riverHalf(x) * 0.82;
    const zs = [zc - w, zc, zc + w];
    const y = riverRibbonY(x, zc, w);
    for (const z of zs) position.push(x * AMAH, y, z * AMAH);
    if (j === 0) continue;
    for (const cell of [0, 1]) {
      const a = 3 * (j - 1) + cell, b = a + 1, c = 3 * j + cell, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: 0x19b9a2, emissive: 0x10a58e, emissiveIntensity: 0.6, roughness: 0.14, metalness: 0.1,
    transparent: true, opacity: 0.42, depthWrite: false, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2,
  });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.name = 'Healing river shimmer';
  ribbon.renderOrder = 6;
  stage.put(ribbon, [0, 0, 0]);
  stage.animate(t => {
    material.opacity = 0.4 + 0.07 * Math.sin(1.3 * t);
    material.emissiveIntensity = 0.62 + 0.22 * Math.sin(1.1 * t + 1);
  });
}

/** Soft golden columns of light standing over the river at the given x positions (amos). */
function healingShafts(stage: Staging, xs: readonly number[], strength: number): void {
  const glow = veil(stage, 'Healing light shafts', xs.length, 0xffd98a, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  const half = 7;
  stage.animate(t => xs.forEach((x, i) => {
    const z = riverZ(x);
    glow.set(i, x * AMAH, valleyGround(x, z) + half, z * AMAH, 2.4, half, strength * (0.85 + 0.15 * Math.sin(1.1 * t + 1.7 * i)));
  }));
}

/** Where the prophet stands on the terrace at the Eastern Wall, above the valley. */
const RIVER_TERRACE: Vec3 = [264, -3.5, -1.5];

function riverThreshold(stage: Staging) {
  // Exact buildUlam floor in bayis_shlishi (10.00 amos); Ulam water sheet sits at 9.92 amos.
  const floor = 10.0;
  yechezkel(stage, [-54, floor, -2.5], false, false, { look: [-54, 3], gaze: 0.42 });
  measuringReed(stage, [-57.5, floor + 2.6, 0.9], false, 12, floor);
  radiance(stage, [-60, floor + 1.0, 3], 0.8, 1.0, 0.3);
  // Turquoise glints drift flush on the 9.92-amah threshold water sheet.
  const glints = veil(stage, 'Spring shimmer', 10, 0x70f0e6, THREE.AdditiveBlending, [0, 9.92, 0], THREE.FrontSide);
  stage.animate(t => {
    for (let i = 0; i < 10; i++) {
      const x = -66 + 16 * ((i / 10 + 0.045 * t) % 1);
      const twinkle = Math.max(0, Math.sin(3.1 * t + 1.9 * i));
      glints.set(i, x * AMAH, 0.03 + 0.02 * Math.sin(2 * t + i), (3 + 0.25 * Math.sin(1.7 * i)) * AMAH, 0.07 + 0.09 * twinkle, 0.07 + 0.09 * twinkle, 0.25 + 0.75 * twinkle);
    }
  });
}

function riverDepths(stage: Staging) {
  // Four stations east of the Outer East Gate along the Kidron valley river (Yechezkel 47:2–5: ankles, knees, waist, impassable river).
  const stations = [292, 326, 360, 394];
  const bankFloor = (ax: number, az: number) => gradedTerrainHeightAt(ax * AMAH, az * AMAH) / AMAH;
  const prophet = yechezkel(stage, [284, bankFloor(284, 7.2), 7.2], false, true, {
    look: [292, 10.6], gaze: 0.30, walkTo: [368, 9.2], walkDur: 13,
  });
  // Keep Yechezkel grounded flush on the sloping valley bank throughout his eastward walk.
  stage.animate(() => {
    prophet.root.position.y = AMAH * bankFloor(prophet.root.position.x / AMAH, prophet.root.position.z / AMAH);
  });
  measuringReed(stage, [288, bankFloor(288, 10.5) + 3.2, 10.5], 74, 13, undefined,
    (wx, wz) => bankFloor(wx, wz) + 3.2);
  healingRibbon(stage, 276, 408);
  // Posts seated flush into both banks (-0.25 m root embed) with 1/2/3 bands and a taller 4th impassable-river marker.
  const posts = new PropModel();
  stations.forEach((x, k) => {
    const zc = riverZ(x);
    const edge = riverHalf(x) + 1.0;
    const h = k === 3 ? 2.8 : 1.7;
    let topY = -Infinity;
    for (const s of SIGNS) {
      const zAmos = zc + s * edge;
      const gy = valleyGround(x, zAmos);
      topY = Math.max(topY, gy + h);
      posts.rod('gold', [x * AMAH, gy - 0.25, zAmos * AMAH], [x * AMAH, gy + h, zAmos * AMAH], 0.045, 0.036);
      const bands = Math.min(k + 1, 3);
      for (let band = 0; band < bands; band++) {
        posts.box('gold', [0.18, 0.06, 0.18], [x * AMAH, gy + [0.22, 0.60, 1.08][band]!, zAmos * AMAH]);
      }
    }
    posts.box('gold', [0.08, 0.07, 2 * edge * AMAH], [x * AMAH, topY, zc * AMAH]);
  });
  pulseGold(stage, posts, 'Depth measuring stations', [0, 0, 0]);
  const light = veil(stage, 'Station light', stations.length, 0xffd775, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  stage.animate(t => stations.forEach((x, i) => {
    const zc = riverZ(x);
    light.set(i, x * AMAH, valleyGround(x, zc) + 2.4, zc * AMAH, 0.7, 2.4, 0.4 + 0.12 * Math.sin(1.5 * t + i));
  }));
}

function riverOrchards(stage: Staging) {
  yechezkel(stage, RIVER_TERRACE, false, false, { look: [330, 14], gaze: 0.16 });
  healingGrove(stage, 'Healing river fruit trees', 286, 374, 10, 4701, 1);
  healingRibbon(stage, 276, 382);
  healingShafts(stage, [305, 345], 0.3);
}

function riverHealed(stage: Staging) {
  yechezkel(stage, RIVER_TERRACE, false, false, { look: [400, 20], gaze: 0.1 });
  healingGrove(stage, 'Healed valley fruit trees', 292, 438, 12, 4712, 1.25);
  healingRibbon(stage, 276, 442);
  healingShafts(stage, [320, 362, 404, 438], 0.34);
  // Subtle distant healed-Salt-Sea horizon shimmer beyond the eastern valley bend (zero extra PointLights).
  const seaMat = new THREE.MeshBasicMaterial({ color: 0x2aa8a0, transparent: true, opacity: 0.36, depthWrite: false });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 190).rotateX(-Math.PI / 2), seaMat);
  sea.name = 'Distant healed Salt Sea horizon';
  stage.put(sea, [680, -124, 90]);
  // Instanced silver-teal fish glints drifting along the lower healing valley channel (Yechezkel 47:9).
  const fishGeo = new THREE.OctahedronGeometry(0.16).scale(1.8, 0.35, 0.55);
  const fishMat = new THREE.MeshBasicMaterial({ color: 0xbef5ee, transparent: true, opacity: 0.72, depthWrite: false });
  movingInstances(stage, [0, 0, 0], 'Healing river fish glints', 18, fishGeo, fishMat, (pose, i, t) => {
    const fx = 390 + ((i * 7.3 + t * 2.8) % 52);
    const zc = riverZ(fx);
    const fz = zc + Math.sin(i * 2.1 + t * 1.4) * (riverHalf(fx) * 0.45);
    const fy = riverRibbonY(fx, zc, riverHalf(fx) * 0.5) + 0.04;
    pose.position.set(fx * AMAH, fy, fz * AMAH);
    pose.rotation.set(0, Math.sin(t * 2.5 + i) * 0.28, 0);
  });
}

// ---------------------------------------------------------------------------
// Hillel HaZaken at Simchas Beis HaShoevah. Sukkah 5:2–4 and 53a, Avos 2:6.
// Four golden candelabra of fifty amos stand in Ezras Nashim. Their bowls and the
// torches in the dancers' hands are drawn as instanced flames, with no scene lights.
// ---------------------------------------------------------------------------

const SHOEVAH_LAMP_AMOS = 50;
// Centered inside the open 55×55 court between the corner Lishkos and gallery columns (ladders clear X∈[78.7,112.3], |Z|∈[12.7,23.3]).
const SHOEVAH_LAMPS: readonly (readonly [number, number])[] = [[84, -18], [84, 18], [107, -18], [107, 18]];
const SHOEVAH_BOWL_ARMS = [0, 1, 2, 3].map(i => Math.PI / 4 + (i * Math.PI) / 2);
const SHOEVAH_ARM = 1.7;
const shoevahDancers = { en: 'Elders and men of deeds dancing with torches', he: 'זקנים ואנשי מעשה מרקדים באבוקות' };
const shoevahSages = { en: 'Sages with torches', he: 'חכמים נושאי אבוקות' };
const shoevahDisciples = { en: 'Disciples around Hillel', he: 'תלמידים וחכמים סביב הלל' };
const shoevahLevites = { en: 'Levi’im on the fifteen steps', he: 'הלויים על חמש עשרה המעלות' };

/** One candelabrum: a stepped foot, a tapering shaft with knops, four arms with golden bowls and four leaning ladders. */
function shoevahCandelabrum(): THREE.Group {
  const p = new PropModel();
  const h = SHOEVAH_LAMP_AMOS * AMAH;
  p.rod('gold', [0, 0, 0], [0, 0.34, 0], 1.25, 1.15);
  p.rod('gold', [0, 0.34, 0], [0, 0.78, 0], 0.8, 0.62);
  p.rod('gold', [0, 0.78, 0], [0, h, 0], 0.34, 0.15);
  for (let i = 1; i <= 9; i++) {
    const y = (h * i) / 10;
    p.oval('gold', [0.4 - i * 0.021, 0.2, 0.4 - i * 0.021], [0, y, 0]);
  }
  p.oval('gold', [0.36, 0.3, 0.36], [0, h + 0.16, 0]);
  for (const a of SHOEVAH_BOWL_ARMS) {
    const bx = Math.cos(a) * SHOEVAH_ARM;
    const bz = Math.sin(a) * SHOEVAH_ARM;
    p.rod('gold', [0, h - 0.1, 0], [bx, h + 0.28, bz], 0.07);
    p.rod('gold', [bx, h + 0.28, bz], [bx, h + 0.44, bz], 0.2, 0.38);
    p.oval('gold', [0.52, 0.26, 0.52], [bx, h + 0.46, bz]);
    // Oil standing in the bowl, braided linen wick nub (Sukkah 52b), and ladder leaning from pavement.
    p.oval('ochre', [0.4, 0.07, 0.4], [bx, h + 0.66, bz]);
    p.rod('linen', [bx, h + 0.66, bz], [bx, h + 0.78, bz], 0.032, 0.022);
    const foot = new THREE.Vector3(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6);
    const head = new THREE.Vector3(bx * 1.12, h + 0.32, bz * 1.12);
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.27);
    for (const s of SIGNS) {
      p.rod('cedar', foot.clone().addScaledVector(side, s).toArray() as Vec3, head.clone().addScaledVector(side, s).toArray() as Vec3, 0.032);
    }
    for (let k = 1; k < 70; k++) {
      const c = foot.clone().lerp(head, k / 70);
      p.rod('cedar', c.clone().sub(side).toArray() as Vec3, c.clone().add(side).toArray() as Vec3, 0.014);
    }
  }
  return p.finish('Golden candelabrum of fifty amos');
}

/** A wooden torch with a bronze cup. Its flame belongs to `flameField`. The origin is the grip. */
function shoevahTorch(): THREE.Group {
  const p = new PropModel();
  p.rod('cedar', [0, -0.14, 0], [0, 0.40, 0], 0.024, 0.018);
  p.rod('bronze', [0, 0.38, 0], [0, 0.47, 0], 0.03, 0.058);
  p.oval('char', [0.05, 0.04, 0.05], [0, 0.49, 0]);
  return p.finish('Torch');
}

function goldHarp(): THREE.Group {
  const p = new PropModel();
  p.oval('gold', [0.26, 0.135, 0.064], [0, -0.04, 0.02]);
  for (const s of SIGNS) {
    p.rod('gold', [s * 0.15, 0, 0.02], [s * 0.25, 0.43, 0.02], 0.027, 0.019);
    p.oval('relief', [0.052, 0.04, 0.041], [s * 0.25, 0.43, 0.02]);
  }
  p.rod('gold', [-0.25, 0.4, 0.02], [0.25, 0.4, 0.02], 0.025);
  for (let i = -3; i <= 3; i++) p.rod('silver', [i * 0.041, 0, 0.077], [i * 0.055, 0.4, 0.047], 0.0028);
  return p.finish('Golden harp');
}

function leviteFlute(): THREE.Group {
  const p = new PropModel();
  // Aligned straight along local +Z so head-mounted flute points cleanly forward from lips with finger holes.
  p.rod('cedar', [0, 0, 0], [0, 0, 0.44], 0.015, 0.017);
  p.rod('gold', [0, 0, 0.01], [0, 0, 0.035], 0.018);
  for (const z of [0.14, 0.24, 0.34]) p.rod('gold', [0, 0, z], [0, 0, z + 0.016], 0.019);
  for (let i = 0; i < 6; i++) p.oval('ink', [0.005, 0.006, 0.006], [0, 0.016, 0.17 + i * 0.034]);
  return p.finish('Flute');
}

function cymbalDisc(side: number): THREE.Group {
  const p = new PropModel();
  p.add('bronze', new THREE.CylinderGeometry(0.14, 0.14, 0.012, 16).rotateZ(Math.PI / 2));
  p.oval('relief', [0.02, 0.04, 0.04], [side * 0.012, 0, 0]);
  return p.finish(side < 0 ? 'Left cymbal' : 'Right cymbal');
}

function cymbalPair(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Bronze cymbals';
  for (const s of SIGNS) {
    const p = new PropModel();
    p.add('bronze', new THREE.CylinderGeometry(0.15, 0.15, 0.012, 16).rotateZ(Math.PI / 2));
    p.oval('relief', [0.02, 0.04, 0.04], [s * 0.012, 0, 0]);
    const disc = p.finish(s < 0 ? 'Left cymbal' : 'Right cymbal');
    disc.position.set(s * 0.08, 0.06, 0);
    group.add(disc);
  }
  return group;
}

/** Keep a gripped prop upright in the world whatever the pose of the hand. */
function holdUpright(stage: Staging, rig: DetailedHumanRig, prop: THREE.Object3D): void {
  const q = new THREE.Quaternion();
  stage.grip(prop, rig.handHold);
  stage.animate(() => {
    rig.handHold.updateWorldMatrix(true, false);
    rig.handHold.getWorldQuaternion(q);
    prop.quaternion.copy(q).invert();
  });
}

interface FlameSource {
  size: number;
  /** Writes the base of the flame in the local space of `field`. */
  at(out: THREE.Vector3, field: THREE.Object3D): void;
}

/** Every flame of a scene in two instanced draws: an amber body and a pale core. Nothing here lights the scene. */
function flameField(stage: Staging, sources: readonly FlameSource[]): void {
  const tint = (color: number, opacity: number) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.FrontSide,
  });
  const make = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, sources.length);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stage.put(mesh, [0, 0, 0]);
    return mesh;
  };
  const body = make('Amber flames', new THREE.ConeGeometry(0.07, 0.3, 7).translate(0, 0.15, 0), tint(0xff8a2a, 0.86));
  const core = make('Flame cores', new THREE.ConeGeometry(0.04, 0.17, 6).translate(0, 0.085, 0), tint(0xfff0b0, 0.95));
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  stage.animate(t => {
    body.updateWorldMatrix(true, false);
    sources.forEach((source, i) => {
      source.at(position, body);
      const lick = 0.88 + 0.16 * Math.sin(9 * t + i * 1.9) + 0.07 * Math.sin(13.7 * t + i * 0.7);
      scale.set(source.size * (0.92 + 0.1 * Math.cos(7.3 * t + i)), source.size * lick, source.size * (0.92 + 0.1 * Math.sin(8.1 * t + i)));
      matrix.compose(position, turn, scale);
      body.setMatrixAt(i, matrix);
      core.setMatrixAt(i, matrix);
    });
    body.instanceMatrix.needsUpdate = true;
    core.instanceMatrix.needsUpdate = true;
  });
}

/** Puts a torch in the right hand and returns its flame. */
function holdTorch(stage: Staging, rig: DetailedHumanRig, proto: THREE.Group): FlameSource {
  holdUpright(stage, rig, proto.clone());
  return {
    size: 1,
    at(out, field) {
      rig.handHold.updateWorldMatrix(true, false);
      rig.handHold.getWorldPosition(out);
      out.y += 0.5;
      field.worldToLocal(out);
    },
  };
}

/** The four candelabra with a halo above each. Returns the flames of the sixteen bowls. */
function shoevahLamps(stage: Staging): FlameSource[] {
  const lamp = shoevahCandelabrum();
  const sources: FlameSource[] = [];
  for (const [x, z] of SHOEVAH_LAMPS) {
    stage.put(lamp.clone(), [x, NASHIM_FLOOR, z]);
    for (const a of SHOEVAH_BOWL_ARMS) {
      sources.push({
        size: 3.4,
        at: out => out.set(x * AMAH + Math.cos(a) * SHOEVAH_ARM, NASHIM_FLOOR * AMAH + SHOEVAH_LAMP_AMOS * AMAH + 0.7, z * AMAH + Math.sin(a) * SHOEVAH_ARM),
      });
    }
    radiance(stage, [x, NASHIM_FLOOR + SHOEVAH_LAMP_AMOS + 1.6, z], 8, 7, 0.5);
  }
  return sources;
}

/** Dancers go round an ellipse while they hold their torches. */
function torchDancers(stage: Staging, proto: THREE.Group, count: number, [cx, cz]: readonly [number, number], rx: number, rz: number,
  label: BilingualText, speed = 0.2): FlameSource[] {
  const sources: FlameSource[] = [];
  const dir = speed < 0 ? -1 : 1;
  for (let i = 0; i < count; i++) {
    const start = (i / count) * TAU;
    const rig = stage.host.place(i % 3 === 1 ? 'tanna_sage' : 'pilgrim_herodian', cx + rx * Math.cos(start), cz + rz * Math.sin(start), cx, cz,
      i % 2 ? 'cheer' : 'speak_joy', { fixedY: NASHIM_FLOOR, elder: i % 3 !== 2, phase: i * 0.9, label: i === 0 ? label : undefined });
    sources.push(holdTorch(stage, rig, proto));
    stage.animate((elapsed, t) => {
      const a = start + speed * t;
      rig.root.position.x = (cx + rx * Math.cos(a)) * AMAH;
      rig.root.position.z = (cz + rz * Math.sin(a)) * AMAH;
      rig.root.rotation.y = Math.atan2(-dir * rx * Math.sin(a), dir * rz * Math.cos(a));
      const step = Math.sin(elapsed * 6.0 + i) * 0.28;
      rig.leftLeg.rotation.x = step;
      rig.rightLeg.rotation.x = -step;
      rig.torso.position.y = 0.82 + 0.022 * Math.abs(step);
    });
  }
  return sources;
}

/** Torch-bearers stand in arcs round `centre` and look at it, holding lit torches safely above shoulder height. */
function torchArcs(stage: Staging, proto: THREE.Group, centre: readonly [number, number],
  rows: readonly { radius: number; spread: number; count: number }[], label: BilingualText, sway = true): FlameSource[] {
  const sources: FlameSource[] = [];
  let n = 0;
  for (const { radius, spread, count } of rows) {
    for (let i = 0; i < count; i++) {
      const a = THREE.MathUtils.degToRad(count > 1 ? -spread + (2 * spread * i) / (count - 1) : 0);
      const x = centre[0] + radius * Math.cos(a);
      const z = centre[1] + radius * Math.sin(a);
      const rig = stage.host.place(n % 2 ? 'tanna_sage' : 'pilgrim_herodian', x, z, centre[0], centre[1], n % 4 === 3 ? 'speak_joy' : 'idle',
        { fixedY: NASHIM_FLOOR, elder: n % 3 !== 2, phase: n * 0.7, label: n === 0 ? label : undefined });
      sources.push(holdTorch(stage, rig, proto));
      const seed = n;
      stage.animate(t => {
        rig.rightArm.rotation.set(-1.35 + 0.06 * Math.sin(t + seed), 0, -0.18);
        rig.rightForearm.rotation.set(-0.55, 0, 0);
        if (sway) rig.head.rotation.y = 0.18 * Math.sin(0.9 * t + seed);
      });
      n++;
    }
  }
  return sources;
}

function hillelLampsGlow(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const dancers = torchDancers(stage, shoevahTorch(), 14, [95.5, 0], 12, 10, shoevahDancers);
  galleryWomen(stage, true, 95.5);
  radiance(stage, [95.5, NASHIM_FLOOR + 1.5, 0], 26, 3.4, 0.16);
  flameField(stage, [...flames, ...dancers]);
}

function hillelImAniKan(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const sage = elder(stage, [56, NASHIM_FLOOR, 0], [72, 6], hillel, true);
  stage.animate(t => { sage.head.rotation.y = 0.14 * Math.sin(0.8 * t); });
  const torches = torchArcs(stage, shoevahTorch(), [56, 0], [
    { radius: 7.5, spread: 48, count: 5 },
    { radius: 13, spread: 44, count: 5 },
  ], shoevahSages);
  galleryWomen(stage, true, 56);
  radiance(stage, [56, NASHIM_FLOOR + 1.6, 0], 4.2, 2.8, 0.22);
  radiance(stage, [64, NASHIM_FLOOR + 1.2, 0], 14, 2.4, 0.14);
  flameField(stage, [...flames, ...torches]);
}

function hillelHeartFeet(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const sage = elder(stage, [62, NASHIM_FLOOR, 0], [68, 5], hillel, true);
  stage.animate(t => { sage.head.rotation.y = 0.16 * Math.sin(0.7 * t + 1); });
  const torches = torchArcs(stage, shoevahTorch(), [62, 0], [
    { radius: 5, spread: 50, count: 4 },
    { radius: 9, spread: 60, count: 6 },
  ], shoevahDisciples);
  galleryWomen(stage, false, 62);
  // Warm light runs over the paving towards Sha’ar Nikanor.
  radiance(stage, [62, NASHIM_FLOOR + 1.6, 0], 4.2, 2.8, 0.2);
  radiance(stage, [52, NASHIM_FLOOR + 0.6, 0], 18, 1.7, 0.18);
  radiance(stage, [44, NASHIM_FLOOR + 0.6, 0], 12, 1.5, 0.14);
  flameField(stage, [...flames, ...torches]);
}

type LeviteTool = 'harp' | 'flute' | 'cymbals';

function hillelLeviteSongs(stage: Staging): void {
  hideStepMusicians(stage);
  const flames = shoevahLamps(stage);
  const gateX = SHENI.nashim.x0;
  const tools: readonly LeviteTool[] = ['harp', 'flute', 'cymbals'];
  const harp = goldHarp();
  const flute = leviteFlute();
  const leftCym = cymbalDisc(-1);
  const rightCym = cymbalDisc(1);
  // Mirror-symmetric split (tools[k % 3]): 3 harps / 2 flutes / 2 cymbals per wing.
  for (let j = 0; j < 14; j++) {
    const side = j < 7 ? -1 : 1;
    const k = j % 7;
    const tread = 14 - 2 * k;
    const a = THREE.MathUtils.degToRad(side * (14 + 7 * k));
    const r = 6 + 0.5 * (15 - tread) - 0.19;
    const x = gateX + r * Math.cos(a);
    const z = r * Math.sin(a);
    const tool = tools[k % 3]!;
    const y = SHENI.levels.nashim + tread * 0.5;
    const player = stage.actor('levi_choir', [x, y, z], [x + 8, z], tool === 'harp' ? 'play_harp' : tool === 'flute' ? 'play_flute' : 'tenufah',
      j === 0 ? shoevahLevites : undefined);
    if (tool === 'harp') {
      const h = stage.grip(harp.clone(), leftPalm(player));
      h.position.x = -0.09;
      h.rotation.x = 1.33;
      stage.animate(t => {
        player.rightArm.rotation.z = 0.24;
        player.rightForearm.rotation.x = -0.95 + 0.14 * Math.sin(t * 6.5 + j);
      });
    } else if (tool === 'flute') {
      const f = stage.grip(flute.clone(), player.head);
      f.position.set(0, 0.01, 0.11);
      f.rotation.x = 0.08;
    } else {
      // One bronze cymbal gripped in each hand, clashing symmetrically before the chest.
      const lDisc = stage.grip(leftCym.clone(), leftPalm(player));
      const rDisc = stage.grip(rightCym.clone(), player.handHold);
      lDisc.rotation.z = 0.1;
      rDisc.rotation.z = -0.1;
      stage.animate(t => {
        const strike = 0.5 + 0.5 * Math.sin(6.5 * t + j);
        player.leftArm.rotation.set(-0.62, 0, -0.08 + 0.28 * strike);
        player.rightArm.rotation.set(-0.62, 0, 0.08 - 0.28 * strike);
        player.leftForearm.rotation.set(-1.12, 0, -0.22);
        player.rightForearm.rotation.set(-1.12, 0, 0.22);
      });
    }
  }
  galleryWomen(stage, true, 58);
  const sage = elder(stage, [58, NASHIM_FLOOR, 0], [gateX + 12, 0], hillel, true);
  stage.animate(t => { sage.head.rotation.y = 0.12 * Math.sin(0.8 * t); });
  const dancers = torchDancers(stage, shoevahTorch(), 12, [58, 0], 10, 10, shoevahDancers, -0.22);
  doorGleam(stage, undefined, gateX, NIKANOR_SILL);
  radiance(stage, [gateX + 12, NASHIM_FLOOR + 3.6, 0], 14, 4.6, 0.2);
  radiance(stage, [58, NASHIM_FLOOR + 1.5, 0], 22, 3, 0.14);
  flameField(stage, [...flames, ...dancers]);
}

const bava = { en: 'Bava ben Buta', he: 'בבא בן בוטא' };
const yochanan = { en: 'Yochanan Kohen Gadol', he: 'יוחנן כהן גדול' };
const yishmael = { en: 'Rabbi Yishmael ben Elisha', he: 'רבי ישמעאל בן אלישע' };
const rabban = { en: 'Rabban Yochanan ben Zakkai', he: 'רבן יוחנן בן זכאי' };
const SANCTUARY_FLOOR = SHENI.levels.ulam + 0.08;

function bavaDebate(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'entry--1', 'entry-1');
  elder(stage, [18.0, YISRAEL_FLOOR, 0], [21, 0], hillel, true);
  for (const s of SIGNS) for (let i = -2; i <= 2; i++) {
    const sage = elder(stage, [i === 2 ? 22.6 : 21 + 1.5 * i, YISRAEL_FLOOR, s * (i === 2 ? 3.4 : 7 - 0.68 * i * i)], [21, -s * 5],
      i ? undefined : s < 0 ? { en: 'Beis Shammai', he: 'בית שמאי' } : { en: 'Beis Hillel', he: 'בית הלל' }, true);
    stage.animate(t => {
      const beat = Math.sin(t * 2.3 + i + s);
      sage.head.rotation.set(0.08 + beat * 0.09, 0.19 * Math.sin(t + i), 0);
      sage.rightForearm.rotation.x = -1.1 + 0.34 * beat;
    });
  }
}

function kedarGoat() {
  const p = new PropModel();
  p.oval('darkleather', [0.17, 0.19, 0.37], [0, 0.48, 0]);
  p.oval('darkleather', [0.04, 0.06, 0.04], [0, 0.50, -0.37]);
  p.rod('darkleather', [0, 0.45, 0.22], [0, 0.79, 0.36], 0.14, 0.085);
  p.oval('char', [0.103, 0.115, 0.16], [0, 0.78, 0.42]);
  p.oval('muzzle', [0.068, 0.055, 0.08], [0, 0.73, 0.53]);
  p.rod('char', [0, 0.72, 0.52], [0, 0.57, 0.48], 0.04, 0.006);
  for (const s of SIGNS) {
    p.oval('ochre', [0.013, 0.012, 0.014], [s * 0.091, 0.8, 0.48]);
    p.oval('darkleather', [0.102, 0.03, 0.04], [s * 0.135, 0.79, 0.366]);
    p.rod('hoofDark', [s * 0.05, 0.84, 0.39], [s * 0.084, 1, 0.31], 0.039, 0.025);
    p.rod('hoofDark', [s * 0.084, 1, 0.31], [s * 0.13, 1.07, 0.16], 0.025, 0.003);
    for (const end of SIGNS) {
      p.rod('darkleather', [s * 0.1, 0.04, end * 0.24], [s * 0.1, 0.45, end * 0.21], 0.022, 0.056);
      p.oval('hoofDark', [0.036, 0.035, 0.05], [s * 0.1, 0.035, end * 0.24]);
    }
  }
  return p.finish('Goat of Kedar');
}

function bavaFlock(stage: Staging) {
  // Yerushalmi Beitzah 2:4 / Chagigah 2:3: outer Har HaBayis esplanade east of the Soreg.
  elder(stage, [188, PAVEMENT, 0], [208, 0], bava, true);
  // One instanced draw per finish, sharing the prototype buffers with the stage.
  for (const goat of [false, true]) {
    const model = goat ? kedarGoat() : pesachLamb(false, true);
    const spots = Array.from({ length: 120 }, (_, i) => i).filter(i => (i % 3 === 1) === goat);
    const pose = new THREE.Object3D();
    const batches = model.children.map(part => {
      const mesh = part as THREE.Mesh;
      const batch = new THREE.InstancedMesh(mesh.geometry, mesh.material, spots.length);
      batch.name = model.name;
      batch.frustumCulled = false;
      return stage.put(batch, [212, PAVEMENT, 0]);
    });
    stage.animate(t => {
      spots.forEach((i, j) => {
        const col = i % 12;
        const row = Math.floor(i / 12);
        const lx = ((col - 5.5) * 3.3 + 0.9 * Math.sin(i * 1.9)) * AMAH;
        const lz = ((row - 4.5) * 4.1 + 1.2 * Math.cos(i * 2.3)) * AMAH;
        pose.position.set(lx, 0, lz);
        pose.rotation.y = -1.57 + 0.55 * Math.cos(i * 1.3);
        const size = 0.94 + 0.10 * Math.sin(i * 3.6);
        pose.scale.set(size, size + 0.009 * Math.sin(2 * t + i), size);
        pose.updateMatrix();
        for (const batch of batches) batch.setMatrixAt(j, pose.matrix);
      });
      for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    });
  }
  // Three leaning pilgrims/attendants inspecting lead animals for blemishes.
  const inspectors: readonly (readonly [number, number, number, number])[] = [
    [192.2, -6.5, 194.2, -5.6],
    [192.6, 2.2, 194.6, 1.4],
    [193.2, 10.6, 195.2, 9.8],
  ];
  inspectors.forEach(([ix, iz, lx, lz], idx) => {
    const checker = stage.actor('pilgrim_herodian', [ix, PAVEMENT, iz], [lx, lz], 'idle');
    stage.animate(t => {
      checker.torso.rotation.x = 0.42 + 0.025 * Math.sin(t * 1.6 + idx);
      checker.head.rotation.x = 0.24;
      checker.rightArm.rotation.set(-0.62, 0, -0.14);
      checker.rightForearm.rotation.x = -0.58;
    });
  });
  for (const s of SIGNS) for (let i = 0; i < 3; i++) {
    const watcher = stage.actor('pilgrim_herodian', [191 + 9 * i, PAVEMENT, s * 23], [208, 0], 'idle');
    stage.animate(t => { watcher.head.rotation.y = s * 0.42 * Math.sin(t * 0.74 + i); });
  }
}

function bavaSemichah(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'entry--1', 'silver--1');
  // True halachic tzafon (z < -16) inside Beis HaMitbachayim, flat on AZARAH_FLOOR (off the Duchan seam).
  const sheep = pesachLamb(false, true);
  for (const z of [-20.0, -24.0, -28.0]) {
    stage.put(sheep.clone(), [1.5, AZARAH_FLOOR, z], -Math.PI / 2);
    // Owner stands alongside the south flank facing WNW toward the Heichal, hands resting flush atop the west-facing crown.
    const owner = stage.actor('pilgrim_herodian', [1.68, AZARAH_FLOOR, z + 0.66], [0.63, z], 'idle');
    stage.animate(t => {
      owner.torso.rotation.x = 0.44 + 0.012 * Math.sin(1.7 * t);
      owner.head.rotation.x = 0.24;
      owner.rightArm.rotation.set(-0.62, 0, 0.14);
      owner.leftArm.rotation.set(-0.62, 0, -0.14);
      owner.leftForearm.rotation.x = owner.rightForearm.rotation.x = -0.45;
    });
    stage.actor('kohen_white', [0.35, AZARAH_FLOOR, z - 1.55], [1.5, z], 'idle');
  }
  elder(stage, [15.5, YISRAEL_FLOOR, -22.5], [1.5, -24], hillel, true);
}

function bavaSimchah(stage: Staging) {
  hideStepMusicians(stage);
  elder(stage, [56, NASHIM_FLOOR, -2], [56, 2], bava, true);
  elder(stage, [56, NASHIM_FLOOR, 2], [56, -2], hillel, true);
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const at: Vec3 = i === 1 ? [56.7, NASHIM_FLOOR, s * 6.85] : [53 + 4 * i, NASHIM_FLOOR, s * (8 - 0.45 * i * i)];
    if (i % 2) elder(stage, at, [56, 0], undefined, true);
    else stage.actor('pilgrim_herodian', at, [56, 0], 'cheer');
  }
  // Yom Tov families (women and beardless children) + Shalmei Simchah provision baskets.
  for (const s of SIGNS) {
    stage.host.place('pilgrim_herodian', 59.5, s * 11.4, 56, 0, 'speak_joy', { dress: 'woman_sheni', fixedY: NASHIM_FLOOR });
    stage.host.place('pilgrim_herodian', 64.2, s * 12.6, 56, 0, 'cheer', { dress: 'woman_sheni', fixedY: NASHIM_FLOOR });
    stage.actor('child_sheni', [61.6, NASHIM_FLOOR, s * 11.8], [56, 0], 'cheer');
    stage.actor('child_sheni', [65.4, NASHIM_FLOOR, s * 14.0], [56, 0], 'idle');
    const basket = wickerBasket(true);
    basket.scale.setScalar(0.76);
    stage.put(basket, [58.0 + (s > 0 ? 1.8 : 0.6), NASHIM_FLOOR, s * 10.6], s * 0.4);
  }
  trumpetPair(stage, [[26.2, NIKANOR_SILL, 3.5], [26.2, NIKANOR_SILL, -3.5]], [56, 0]);
}

// The pan's origin is the centre of its base. The handle extends back toward the carrier.
function goldenVessel(ladle: boolean) {
  const p = new PropModel();
  const r = ladle ? 0.095 : 0.155;
  p.add('gold', new THREE.LatheGeometry([[0, 0], [r * 0.73, 0], [r, 0.09], [r - 0.012, 0.09],
    [r * 0.68, 0.015], [0, 0.015]].map(([x, y]) => new THREE.Vector2(x, y)), 24));
  p.add('relief', new THREE.TorusGeometry(r, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, 0.09, 0));
  p.rod('gold', [0, 0.065, -r * 0.85], [0, 0.065, -0.46], 0.018, 0.024);
  p.oval('relief', [0.03, 0.03, 0.036], [0, 0.065, -0.46]);
  p.oval(ladle ? 'ochre' : 'char', [r * 0.88, 0.034, r * 0.88], [0, 0.065, 0]);
  if (!ladle) for (let i = 0; i < 13; i++) {
    const d = 0.031 * Math.sqrt(i);
    p.oval('ochre', [0.026, 0.019, 0.022], [d * Math.sin(2.4 * i), 0.097 - d * 0.12, d * Math.cos(2.4 * i)]);
  }
  const vessel = p.finish(ladle ? 'Golden kaf' : 'Golden machtah');
  if (!ladle) {
    const coals = vessel.children.at(-1) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    coals.material.emissive.setHex(0xff490b);
  }
  return vessel;
}

function incensePan(stage: Staging, rig: DetailedHumanRig, action: 'carry' | 'set' | 'pour' | 'set_and_pour' | 'rest') {
  // The eastern lip of the Even HaShtiyah seats the golden machtah cleanly near x = -123.4.
  const seat: Vec3 = [-123.4, SHENI.stone[1], 0];
  const pan = stage.put(goldenVessel(false), seat, -Math.PI / 2);
  const target = world(seat);
  const grip = new THREE.Vector3();
  const mist = veil(stage, 'Rising ketores', 10, 0xffebcc, THREE.NormalBlending, [0, 0, 0], THREE.FrontSide);
  const cloud = action === 'pour' || action === 'set_and_pour'
    ? veil(stage, 'Billowing Devir ketores', 12, 0xf5e5cb, THREE.NormalBlending, [-123.2, SHENI.stone[1] + 0.6, 0], THREE.FrontSide)
    : undefined;
  const glow = veil(stage, 'Coals', 1, 0xff7224, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  const restingKaf = action === 'pour' || action === 'rest' || action === 'set_and_pour'
    ? stage.put(goldenVessel(true), [-123.6, SANCTUARY_FLOOR, 0.9], -1.2)
    : undefined;
  if (action === 'set_and_pour' && restingKaf) restingKaf.visible = false;
  let stream: THREE.Group | undefined;
  let mound: THREE.Group | undefined;
  if (action === 'pour' || action === 'set_and_pour') {
    const grains = new PropModel();
    for (let i = 0; i < 24; i++) {
      const u = i / 24;
      lowOval(grains, 'ochre', [0.006, 0.007, 0.006], [0.19 * u, 0.11 + 0.25 * u, 0.02 * Math.sin(i * 7)]);
    }
    stream = stage.put(grains.finish('Ketores from cupped hands'), seat);
    if (action === 'set_and_pour') {
      const heap = new PropModel();
      heap.oval('ochre', [0.11, 0.045, 0.11], [0, 0.088, 0]);
      mound = stage.put(heap.finish('Freshly poured ketores'), seat);
    }
  }
  const heldKaf = action === 'carry' || action === 'set_and_pour'
    ? stage.grip(goldenVessel(true), leftPalm(rig))
    : undefined;
  if (heldKaf) {
    heldKaf.position.set(0, -0.33, -0.065);
    heldKaf.rotation.x = Math.PI / 2;
  }
  stage.animate((t, time) => {
    const down = ease((time - 0.6) / 2.8);
    const rise = ease((time - 4) / 2.6);
    const bend = down - rise;
    if (action === 'carry' || action === 'set') {
      const k = action === 'set' ? bend : 0;
      rig.torso.rotation.x = 1.46 * k;
      if (action === 'set') rig.torso.position.y = 0.82 - 0.16 * k;
      rig.head.rotation.x = 0.14;
      rig.rightArm.rotation.set(-0.44 - 0.76 * k, 0, action === 'carry' ? -0.08 : 0.23 * k);
      rig.rightForearm.rotation.set(-Math.PI / 2 + 0.44 + 0.81 * k, 0, 0);
      if (action === 'carry') {
        rig.leftArm.rotation.set(-0.44, 0, 0.08);
        rig.leftForearm.rotation.copy(rig.rightForearm.rotation);
      }
      rig.handHold.getWorldPosition(grip);
      pan.parent?.worldToLocal(grip);
      grip.x -= 0.33;
      grip.y -= 0.065;
      pan.position.copy(grip).lerp(target, action === 'carry' ? 0 : ease((down - 0.85) / 0.15));
    }
    if (action === 'set_and_pour') {
      const setPan = ease((time - 0.4) / 2.4);
      const pourIn = ease((time - 3.6) / 0.5) * (1 - ease((time - 5.4) / 0.5));
      const straighten = ease((time - 5.6) / 2.2);
      const k = setPan * (1 - straighten * 0.72);
      rig.torso.rotation.x = 1.32 * k;
      rig.torso.position.y = 0.82 - 0.14 * k;
      rig.head.rotation.x = 0.16;
      rig.rightArm.rotation.set(-0.44 - 0.70 * setPan * (1 - straighten), 0, 0.12 * setPan);
      rig.rightForearm.rotation.set(-Math.PI / 2 + 0.44 + 0.76 * setPan * (1 - straighten), 0, 0);
      // Left hand carries the golden kaf and tilts it over the coals during 3.8..5.6s.
      rig.leftArm.rotation.set(-0.52 - 0.56 * setPan * (1 - straighten), 0, 0.12);
      rig.leftForearm.rotation.set(-1.18 + 0.48 * pourIn, -0.58 * pourIn, 0.52 * pourIn);
      if (heldKaf) {
        heldKaf.visible = time < 5.8;
        heldKaf.rotation.set(Math.PI / 2 + 0.45 * pourIn, 0, -0.55 * pourIn);
      }
      if (restingKaf) restingKaf.visible = time >= 5.8;
      rig.handHold.getWorldPosition(grip);
      pan.parent?.worldToLocal(grip);
      grip.x -= 0.33;
      grip.y -= 0.065;
      pan.position.copy(grip).lerp(target, ease((setPan - 0.80) / 0.20));
    }
    if (action === 'pour') {
      rig.torso.rotation.x = 1.27 * bend;
      rig.head.rotation.x = 0.18;
      rig.leftArm.rotation.set(-0.82 - 0.38 * bend, 0, -0.18);
      rig.rightArm.rotation.set(-0.82 - 0.38 * bend, 0, 0.18);
      rig.rightForearm.rotation.x = rig.leftForearm.rotation.x = -0.73 + 0.48 * bend;
    }
    if (stream) {
      stream.visible = action === 'set_and_pour'
        ? time >= 3.8 && time < 5.6
        : time >= 3.18 && time < 4.38;
      stream.position.y = target.y - 0.012 * ((t * 15) % 1);
    }
    if (mound) {
      const fill = ease((time - 3.6) / 2);
      mound.visible = fill > 0.02;
      mound.scale.set(0.6 + 0.4 * fill, fill, 0.6 + 0.4 * fill);
    }
    const { x, y, z } = pan.position;
    glow.set(0, x, y + 0.12, z, 0.41, 0.31, 0.64 + 0.08 * Math.sin(12 * t));
    const strength = action === 'carry' ? 0 : action === 'rest' ? 1
      : ease((time - (action === 'set_and_pour' ? 3.6 : 3)) / 2);
    for (let i = 0; i < 10; i++) {
      const u = (i / 10 + t * 0.24) % 1;
      const r = 0.085 + u * (0.12 + strength * 0.43);
      mist.set(i, x + r * 0.35 * Math.sin(t + u * 7), y + 0.13 + u * (0.56 + strength * 1.52),
        z + r * 0.26 * Math.cos(t + u * 9), r, 1.8 * r, (0.09 + strength * 0.18) * Math.sin(Math.PI * u));
    }
    if (cloud) {
      for (let i = 0; i < 12; i++) {
        const u = (i / 12 + t * 0.09) % 1;
        const spread = 0.9 + u * 2.6;
        cloud.set(i, Math.sin(i * 2.1 + t * 0.4) * spread * 0.6, u * 3.1,
          Math.cos(i * 1.7 + t * 0.35) * spread, 1.15 + u * 1.1, 0.95 + u * 0.7,
          0.085 * strength * Math.sin(Math.PI * u));
      }
    }
  });
}

function whiteLinen(stage: Staging, label: BilingualText, x: number) {
  const rig = stage.walk('kohen_gadol_lavan', [x, SANCTUARY_FLOOR, 2.4], [-108, SANCTUARY_FLOOR, 5.2], 10, undefined, label);
  incensePan(stage, rig, 'carry');
}

function devir(stage: Staging, label: BilingualText, scene: 'set' | 'pour' | 'set_and_pour' | 'voice' | 'veil' | 'bless') {
  const rig = stage.actor('kohen_gadol_lavan', [-121.7, SANCTUARY_FLOOR, 0], [-124, 0], 'idle', label);
  incensePan(stage, rig, scene === 'set' || scene === 'pour' || scene === 'set_and_pour' ? scene : 'rest');
  if (scene === 'voice') {
    const centre: Vec3 = [-124, SANCTUARY_FLOOR + 2.4, 0];
    radiance(stage, centre, 1.6, 1.65, 0.31);
    for (let i = 0; i < 3; i++) {
      const ring = stage.put(new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64),
        new THREE.MeshBasicMaterial({ color: 0xffda89, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
      centre, Math.PI / 2);
      stage.animate(t => {
        const u = (t / 5 + i / 3) % 1;
        ring.scale.setScalar(0.18 + u * 1.04);
        ring.material.opacity = 0.32 * Math.sin(Math.PI * u);
        rig.head.rotation.x = -0.19;
        rig.torso.rotation.x = 0.06;
        rig.leftArm.rotation.set(-0.42, 0, 0.14);
        rig.rightArm.rotation.set(-0.42, 0, -0.14);
        rig.leftForearm.rotation.set(-1.12, 0, -0.12);
        rig.rightForearm.rotation.set(-1.12, 0, 0.12);
      });
    }
  } else if (scene === 'veil' || scene === 'bless') {
    radiance(stage, [-124, SANCTUARY_FLOOR + 5.6, 0], 2.8, 2.8, scene === 'veil' ? 0.36 : 0.29);
    stage.animate(() => {
      rig.torso.rotation.x = scene === 'veil' ? 0 : 0.28;
      rig.head.rotation.x = scene === 'veil' ? -0.08 : 0.34;
      if (scene === 'bless') {
        rig.rightArm.rotation.set(-0.6, 0, -0.18);
        rig.leftArm.rotation.set(-0.6, 0, 0.18);
        rig.leftForearm.rotation.set(-1.22, 2.4, 0);
        rig.rightForearm.rotation.set(-1.22, -2.4, 0);
      }
    });
  }
}

function recordHour(stage: Staging) {
  // No writing on Yom Kippur: Yochanan recounts the Bas Kol and the Kohanim verbally mark the hour from the sun.
  stage.actor('kohen_gadol_zahav', ulamApproach(-34.5, 0), [-30, 0], 'speak_joy', yochanan);
  for (const s of SIGNS) {
    const witness = stage.actor('kohen_white', ulamApproach(-30.8, s * 2.8), [-34.5, 0], 'idle');
    stage.animate(t => {
      witness.head.rotation.x = -0.06 + 0.08 * Math.sin(t * 1.4 + s);
      witness.rightArm.rotation.set(-0.65, 0, -0.12);
      witness.rightForearm.rotation.set(-0.88, 0, 0.16);
    });
    for (const x of [-36.5, -33.5, -30.8]) {
      stage.actor('kohen_white', ulamApproach(x, s * 6), [-34.5, 0], 'idle');
    }
  }
}

function ulamApproach(x: number, z: number, evenTreads = false): Vec3 {
  const y = evenTreads
    ? (x >= -51 && x <= -39 ? 22 - Math.floor(x + 51) * 0.5 : null)
    : secondTempleUlamTopAt(x);
  return [x, (y ?? SHENI.levels.kohanim) + 0.04, z];
}

/** Gold-overlaid cedar Heichal door leaf (zero bare wood inside sanctum). Origin sits at the hinge jamb. */
function goldHeichalDoorLeaf(width = 4.95, height = 19.85, side: -1 | 1): THREE.Group {
  const w = width * AMAH;
  const h = height * AMAH;
  const cz = -side * (w / 2);
  const p = new PropModel();
  const frame = 0.095;
  p.box('gold', [0.18, h, w], [0, h / 2, cz]);
  for (const face of SIGNS) {
    const fx = face * 0.10;
    for (const edge of SIGNS) p.box('relief', [0.036, h - frame, frame], [fx, h / 2, cz + edge * (w / 2 - frame)]);
    for (let row = 0; row <= 5; row++) {
      const y = lerp(0.18, h - 0.18, row / 5);
      p.box('relief', [0.042, frame, w - frame], [fx, y, cz]);
      for (let i = 0; i < 6; i++) {
        p.oval('relief', [0.034, 0.038, 0.038], [fx + face * 0.02, y, cz + lerp(-w / 2 + 0.18, w / 2 - 0.18, i / 5)]);
      }
      if (row < 5) {
        const py = y + (h - 0.36) / 10;
        p.box('relief', [0.028, h * 0.11, w * 0.68], [fx, py, cz]);
      }
    }
    p.add('relief', new THREE.TorusGeometry(0.135, 0.026, 6, 16).rotateY(Math.PI / 2)
      .translate(fx + face * 0.036, h * 0.28, cz - side * w * 0.31));
  }
  return p.finish(side < 0 ? 'Gold-overlaid north Heichal leaf' : 'Gold-overlaid south Heichal leaf');
}

function doorsOpen(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'heichal-doors-tanna-kamma', 'heichal-doors-rabbi-yehudah');
  const north = stage.put(goldHeichalDoorLeaf(4.95, 19.85, -1), [-67.3, SANCTUARY_FLOOR, -4.95]);
  const south = stage.put(goldHeichalDoorLeaf(4.95, 19.85, 1), [-67.3, SANCTUARY_FLOOR, 4.95]);
  const torch = shoevahTorch();
  const flames: FlameSource[] = [];
  for (const s of SIGNS) for (let i = 0; i < 3; i++) {
    const guard = stage.actor('kohen_white', ulamApproach(-44.5 + 4 * i, s * (3 + i * 3)), [-70, 0], 'idle');
    stage.animate(t => {
      guard.head.rotation.x = -0.37 + 0.05 * Math.sin(1.7 * t + i);
      guard.rightArm.rotation.set(-0.76, 0, -0.22);
      guard.rightForearm.rotation.x = -1.21;
    });
    flames.push(holdTorch(stage, guard, torch));
  }
  flameField(stage, flames);
  const draft = veil(stage, 'Moonlit doorway', 4, 0xd8e0f0, THREE.AdditiveBlending, [-67, 28, 0], THREE.FrontSide);
  stage.animate((t, time) => {
    const angle = ease((time - 1.2) / 4.6) * (Math.PI / 2);
    north.rotation.y = -angle;
    south.rotation.y = angle;
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.16 + i / 4) % 1;
      draft.set(i, 5 * u, 1 - 2 * u, Math.sin(t + i), 2.4, 4.5, 0.15 * Math.sin(Math.PI * u));
    }
  });
  radiance(stage, [-73, 28, 0], 3.5, 6, 0.19);
}

function heichalRebuke(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'heichal-doors-tanna-kamma', 'heichal-doors-rabbi-yehudah');
  const north = stage.put(goldHeichalDoorLeaf(4.95, 19.85, -1), [-67.3, SANCTUARY_FLOOR, -4.95]);
  const south = stage.put(goldHeichalDoorLeaf(4.95, 19.85, 1), [-67.3, SANCTUARY_FLOOR, 4.95]);
  north.rotation.y = -Math.PI / 2;
  south.rotation.y = Math.PI / 2;
  // RYBZ wears kohen_white with elder beard on the Level 8 threshold (Rashi Shabbos 31a / Rambam Shekalim 1:4).
  const sage = stage.host.place('kohen_white', ...(() => { const p = ulamApproach(-42, 0); return [p[0], p[2]] as const; })(), -65, 0, 'idle',
    { elder: true, label: rabban, fixedY: ulamApproach(-42, 0)[1] });
  stage.animate(t => {
    sage.rightArm.rotation.set(-1.64 + 0.08 * Math.sin(t), 0, -0.21);
    sage.rightForearm.rotation.x = -0.57;
    sage.head.rotation.x = -0.19;
  });
  for (const s of SIGNS) {
    // Zero non-Kohanim in Level 8: attending figures are Kohanim.
    stage.actor('kohen_white', ulamApproach(-35.5, 5 * s), [-42, 0], 'idle');
    stage.actor('kohen_white', ulamApproach(-38.5, 5 * s), [-51, 0], 'idle');
  }
}

function yavnehRequest(stage: Staging) {
  // Restaged outside Jerusalem in Vespasian's siege camp (hideTemple: true in storiesExtraLater.ts).
  const camp = new PropModel();
  camp.box('earth', [60 * AMAH, 0.4, 45 * AMAH], [0, -0.2, 0]);
  for (const [bx, bz, s] of [[-18, -11, 0.55], [17, -12, 0.62], [-19, 10, 0.5], [19, 11, 0.58], [6, -13, 0.42]] as const) {
    camp.oval('stone', [s, s * 0.48, s * 0.85], [bx * AMAH, s * 0.14, bz * AMAH]);
  }
  addRidgeTent(camp, 10 * AMAH, 0, -10.5 * AMAH, -0.35, 1.15, 'campcloth');
  addRidgeTent(camp, 14 * AMAH, 0, 9.5 * AMAH, 2.75, 1.0, 'darkleather');
  addRidgeTent(camp, -12 * AMAH, 0, -11.5 * AMAH, 0.42, 0.98, 'campcloth');
  // Plain cloth standards only (zero pagan eagles or devices).
  for (const [px, pz, cloth] of [[8.5, -6.2, 'banner'], [10.5, 6.4, 'ochre']] as const) {
    camp.rod('cedar', [px * AMAH, 0, pz * AMAH], [px * AMAH, 3.8, pz * AMAH], 0.045, 0.032);
    camp.box(cloth, [0.04, 0.95, 1.45], [px * AMAH, 3.15, pz * AMAH + 0.75]);
  }
  stage.put(camp.finish('Siege camp clearing and tents'), [198, 0, 0]);
  stage.put(watchBrazier(false), [200.0, 0, 4.2]);
  embers(stage, [{ at: [200.0, 1.25, 4.2], radius: 2.2 }]);

  // Wooden bier (aron meis) carried out of besieged Jerusalem.
  const bier = new PropModel();
  bier.box('cedar', [0.76, 0.52, 1.92], [0, 0.36, 0]);
  bier.box('endgrain', [0.80, 0.06, 1.96], [0, 0.65, 0]);
  for (const s of SIGNS) {
    bier.rod('cedar', [s * 0.40, 0.24, -1.55], [s * 0.40, 0.24, 1.55], 0.035);
    for (const end of SIGNS) bier.box('endgrain', [0.08, 0.14, 0.08], [s * 0.30, 0.07, end * 0.80]);
  }
  stage.put(bier.finish('Wooden bier'), [195.5, 0, -2.6], Math.PI / 2);

  // Vespasian with muted crimson mantle and two sentries bearing plain spears and round wooden shields.
  const vespasian = stage.actor('pilgrim_herodian', [202.5, 0, 0], [196, 0], 'idle',
    label('Vespasian', 'אספסיאנוס'));
  tintActorGarment(stage, vespasian, 0x7d2e28);
  for (const s of SIGNS) {
    const sentry = stage.actor('pilgrim_herodian', [203.5, 0, s * 4.2], [197, 0], 'idle');
    const gear = new PropModel();
    gear.rod('cedar', [0, -0.55, 0], [0, 1.65, 0], 0.018);
    gear.rod('silver', [0, 1.65, 0], [0, 1.88, 0], 0.022, 0.002);
    stage.grip(gear.finish('Plain spear'), sentry.handHold);
    const shield = new PropModel();
    shield.add('darkleather', new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16).rotateX(Math.PI / 2));
    rim(shield, 'bronze', 0, 0, 0.02, 0.32, 0.018);
    stage.grip(shield.finish('Plain wooden shield'), leftPalm(sentry)).rotation.x = Math.PI / 2;
  }

  const sage = stage.host.place('tanna_sage', 197.5, 0, 202.5, 0, 'idle', { elder: true, label: rabban, fixedY: 0 });
  stage.grip(propheticScroll(), leftPalm(sage)).rotation.x = Math.PI / 2;
  stage.animate(() => {
    sage.leftArm.rotation.set(-0.35, 0, 0.22);
    sage.leftForearm.rotation.set(-1.12, -0.55, 0);
    sage.head.rotation.x = 0.08;
  });
  for (const s of SIGNS) {
    stage.host.place('tanna_sage', 195.2, s * 1.6, 202.5, 0, 'idle', {
      fixedY: 0, label: s < 0 ? label('R. Eliezer', 'רבי אליעזר') : label('R. Yehoshua', 'רבי יהושע'),
    });
  }
}

function torahRebuilds(stage: Staging) {
  const tablet = new PropModel();
  tablet.box('cedar', [0.4, 0.29, 0.028], [0, 0, 0]);
  tablet.box('parchment', [0.36, 0.25, 0.032], [0, 0, 0]);
  for (let i = 0; i < 7; i++) tablet.box('ink', [0.27 - i % 3 * 0.026, 0.006, 0.002], [0, i * 0.028 - 0.084, -0.017]);
  const books = [buildSeferTorahProp(true), tablet.finish('Study tablet')];
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    const isScroll = i % 2 === 0;
    const scholar = stage.host.place('modern_frum', 152 + 8 * Math.cos(a), 9 * Math.sin(a), 25, 0, 'idle',
      { elder: isScroll, fixedY: 0 });
    const book = stage.grip(books[i % 2]!.clone(), scholar.torso);
    book.position.set(0, 0.37, 0.44);
    if (isScroll) book.rotation.set(0.78, Math.PI, 0);
    else book.rotation.x = 0.78;
    stage.animate(t => {
      scholar.leftArm.rotation.set(-0.72, 0, 0.12);
      scholar.rightArm.rotation.set(-0.72, 0, -0.12);
      scholar.leftForearm.rotation.x = scholar.rightForearm.rotation.x = -0.86;
      scholar.head.rotation.x = -0.09 + 0.28 * Math.max(0, Math.sin(0.55 * t + i));
    });
  }
  radiance(stage, [140, 6, 0], 12, 6, 0.19);
}

// Terumas Hadeshen (Yoma 2:1–2). Reuse canonical rampY(z) shifted to Second Temple Azarah level.
const keveshHeight = (_x: number, z: number) => THREE.MathUtils.clamp(SHENI.levels.kohanim + (rampY(z) - 4), AZARAH_FLOOR, SHENI.altarTopY);
const memunehLabel = { en: 'The Memuneh', he: 'הממונה על הפייסות' };

function payisAscent(stage: Staging, race: boolean) {
  stage.host.replaceFixed?.('Bayis Sheni', 'ramp-0', 'ramp-1', 'ramp-2', 'ramp-3');
  if (!race) {
    // Peaceful post-payis Terumas HaDeshen: chosen Kohen ascends east lane, scoops coals, deposits east of Kevesh.
    const kohen = stage.walk('kohen_white', [-10.5, keveshHeight(-10.5, 36), 36], [-10.5, keveshHeight(-10.5, 19.5), 19.5],
      9.5, keveshHeight, { en: 'Chosen Kohen', he: 'הכהן הזוכה בפיס' });
    const p = new PropModel();
    p.rod('silver', [0, 0, -0.09], [0, 0, 0.31], 0.019);
    p.box('silver', [0.26, 0.012, 0.3], [0, -0.0365, 0.44]);
    for (const s of SIGNS) {
      p.box('silver', [0.012, 0.085, 0.3], [s * 0.125, 0, 0.44]);
      p.box('silver', [0.25, 0.085, 0.012], [0, 0, 0.44 + s * 0.145]);
    }
    const pan = stage.grip(p.finish('Silver machtah'), kohen.handHold);
    stage.animate(() => {
      kohen.rightArm.rotation.set(-0.54, 0, -0.1);
      kohen.rightForearm.rotation.x = -1.03;
      pan.rotation.x = 1.57;
    });
    const ashPile = new PropModel();
    ashPile.oval('ash', [0.46, 0.17, 0.44], [0, 0.085, 0]);
    ashPile.oval('char', [0.26, 0.10, 0.24], [0, 0.14, 0]);
    stage.put(ashPile.finish('Terumas HaDeshen embers'), [-4.5, AZARAH_FLOOR, 36]);
    embers(stage, [{ at: [-4.5, AZARAH_FLOOR + 0.35, 36], radius: 0.42 }], () => 0.72);
    return;
  }
  const torch = shoevahTorch();
  const flames: FlameSource[] = [];
  for (let i = 0; i < 4; i++) {
    const guard = stage.host.place('kohen_white', -4, 34 + 10 * i / 3, -13, 27, 'idle',
      { fixedY: AZARAH_FLOOR, elder: true });
    flames.push(holdTorch(stage, guard, torch));
    stage.animate(() => {
      guard.head.rotation.x = -0.29;
      guard.rightArm.rotation.set(-0.76, 0, -0.22);
      guard.rightForearm.rotation.x = -1.21;
    });
  }
  flameField(stage, flames);
  // The race ends four amos from the top (Yoma 2:1). The narration says so. No line lies on the ramp: none is mentioned.
  for (let i = 0; i < 6; i++) {
    const x = -16 + 1.2 * i;
    stage.walk('kohen_white', [x, keveshHeight(x, 44), 44], [x, keveshHeight(x, 17.5), 17.5],
      7.5 + ((i * 5) % 7) * 0.38, keveshHeight);
  }
}

/**
 * The Kohen who fell and broke his leg (Yoma 22a). He does not sit: nobody sits in the Azarah. Two others have him under the
 * arms and raise him. He stands on his left leg with a bent knee, and holds the broken leg off the ramp.
 */
function payisRampSlip(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'ramp-0', 'ramp-1', 'ramp-2', 'ramp-3');
  const y = keveshHeight(-13, 30);
  const hurt = stage.actor('kohen_white', [-13, y, 30], [-13, 48], 'idle');
  // His arms go round their backs, and each hand lies flat on the upper back beside the neck.
  const holds = SIGNS.map((side) => handReach(hurt, side > 0, [-0.4 * side, -0.2, -1]));
  const memuneh = stage.host.place('kohen_white', -13, 35.5, -13, 30, 'idle',
    { elder: true, fixedY: keveshHeight(-13, 35.5), label: memunehLabel });
  const apart = 0.44 / AMAH;
  const friends = SIGNS.map((side) => {
    const x = -13 + apart * side;
    const friend = stage.actor('kohen_white', [x, y, 30], [x - 3.2 * side, 38], 'idle');
    return { side, friend, under: handReach(friend, side < 0), across: handReach(friend, side > 0) };
  });
  const point = new THREE.Vector3();
  /** Moves a hand of `rig` to a point that is given in the torso of `other`. */
  const touch = (rig: DetailedHumanRig, reach: (x: number, y: number, z: number) => void, other: DetailedHumanRig, at: Vec3) => {
    other.torso.updateWorldMatrix(true, false);
    rig.torso.updateWorldMatrix(true, false);
    rig.torso.worldToLocal(other.torso.localToWorld(point.set(...at)));
    reach(point.x, point.y, point.z);
  };
  stage.animate((t, time) => {
    const raised = ease(time / 3.5);
    const sink = lerp(0.14, 0.07, raised) + 0.006 * Math.sin(t * 1.6);
    hurt.torso.position.y = HIP_PIVOT_Y - sink;
    hurt.torso.rotation.set(lerp(0.42, 0.2, raised), 0, 0.05);
    hurt.head.rotation.set(lerp(0.34, 0.2, raised), 0.12 * Math.sin(t * 0.5), -0.06);
    for (const leg of [hurt.leftLeg, hurt.rightLeg]) leg.position.y = HIP_PIVOT_Y - sink;
    // Thigh and shin are equally long, so equal and opposite angles keep the sole under the hip. The bent knee tips his toes down,
    // so the leg is drawn up a little more, and the toes stay out of the ramp.
    const bend = Math.acos(1 - (sink + 0.08) / HIP_PIVOT_Y);
    hurt.leftLeg.rotation.x = -bend;
    hurt.leftShin.rotation.x = 2 * bend;
    // The knee of the broken leg is drawn up, so that its foot stays over the ramp.
    hurt.rightLeg.rotation.x = -0.6;
    hurt.rightShin.rotation.x = lerp(1.92, 1.68, raised);
    for (const { side, friend, under, across } of friends) {
      friend.torso.rotation.set(lerp(0.2, 0.1, raised), 0, 0.05 * side);
      friend.head.rotation.set(0.24, -0.3 * side, 0);
      touch(friend, under, hurt, [side * 0.1, 0.33, -0.15]);
      touch(friend, across, hurt, [side * 0.13, 0.36, 0.16]);
    }
    // He leans to one side and straightens as they raise him, so the two hands are not equally far back.
    friends.forEach(({ side, friend }, i) => touch(hurt, holds[i]!, friend, [-0.065 * side, 0.545, lerp(-0.155, -0.127, raised) + 0.02 * side]));
    memuneh.rightArm.rotation.set(-1.1 - 0.94 * ease(time), 0, -0.22);
    memuneh.rightForearm.rotation.x = -0.87;
  });
}

function payisGazisCircle(stage: Staging) {
  const rigs: DetailedHumanRig[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const rig = stage.actor('kohen_white', [20.5 + 3.2 * Math.sin(a), YISRAEL_FLOOR, 51 + 3.2 * Math.cos(a)], [20.5, 51], 'idle');
    rigs.push(rig);
  }
  // Lifted linen turban (migba'as) marks the starting Kohen in the ring (Yoma 2:1–2).
  const turban = new PropModel();
  turban.add('linen', new THREE.TorusGeometry(0.115, 0.055, 8, 20).rotateX(Math.PI / 2));
  turban.oval('flour', [0.095, 0.065, 0.095], [0, 0.035, 0]);
  const liftedTurban = stage.put(turban.finish('Lifted migbaas'), [20.5, YISRAEL_FLOOR + 3.9, 54.2]);
  const counter = stage.host.place('kohen_white', 20.5, 52.35, 20.5, 54.2, 'walk',
    { elder: true, fixedY: YISRAEL_FLOOR, label: memunehLabel });
  stage.animate((elapsed, time) => {
    const step = time / 0.55;
    const capped = Math.min(17, step);
    const a = (Math.floor(capped) + ease((capped % 1) * 1.4)) * TAU / 12;
    const gait = step < 17 ? Math.sin(elapsed * 5.2) * 0.30 : 0;
    counter.root.position.set((20.5 + 1.35 * Math.sin(a)) * AMAH, YISRAEL_FLOOR * AMAH, (51 + 1.35 * Math.cos(a)) * AMAH);
    counter.root.rotation.y = a;
    counter.leftLeg.rotation.x = gait;
    counter.rightLeg.rotation.x = -gait;
    counter.head.rotation.x = 0.27;
    counter.rightArm.rotation.x = -0.85 + 0.12 * Math.cos(capped * TAU);
    counter.rightForearm.rotation.x = -0.68;
    liftedTurban.position.y = (YISRAEL_FLOOR + 3.95 + 0.18 * Math.sin(elapsed * 2.2)) * AMAH;
    rigs.forEach((rig, i) => {
      const winner = i === 5 && time > 9.35;
      rig.torso.rotation.x = winner ? 0.18 * ease((time - 9.35) / 1.0) : 0;
      rig.rightArm.rotation.set(-0.72, 0, -0.1);
      rig.rightForearm.rotation.x = -0.86;
      rig.leftArm.rotation.set(-0.1, 0, 0.12);
      rig.leftForearm.rotation.x = -0.25;
    });
  });
}

// Helene's gifts (Yoma 3:10). Metalwork faces east, with chains fixed at lintel height.
function nivreshes(stage: Staging, mode: 'hoist' | 'flash' | 'shine') {
  stage.host.replaceFixed?.('Bayis Sheni', 'sheni-standing-nivreshes');
  const at: Vec3 = [-50.2, 52, 0];
  const p = new PropModel();
  p.add('gold', new THREE.CylinderGeometry(0.83, 0.88, 0.09, 48).rotateZ(-Math.PI / 2));
  for (const r of [0.32, 0.86]) p.add('gold', new THREE.TorusGeometry(r, 0.04, 8, 48).rotateY(Math.PI / 2).translate(0.05, 0, 0));
  p.oval('gold', [0.19, 0.31, 0.31], [0.05, 0, 0]);
  for (let i = 0; i < 36; i++) {
    const a = TAU * i / 36;
    p.add('gold', new THREE.OctahedronGeometry(1).scale(0.08, 0.25, 0.065).translate(0.05, 0.58, 0).rotateX(a));
  }
  for (let i = -3; i <= 3; i++) {
    const z = i * 0.22, y = -Math.sqrt(0.86 ** 2 - z ** 2);
    p.rod('gold', [0, y, z], [0, y - 0.23, z], 0.012);
    p.add('gold', new THREE.OctahedronGeometry(1).scale(0.06, 0.18, 0.09).translate(0, y - 0.36, z));
    // Lower oil-cup brackets along the lower arc of the golden chandelier.
    p.add('relief', new THREE.CylinderGeometry(0.042, 0.025, 0.045, 10).translate(0.05, y - 0.10, z));
  }
  const disc = stage.put(p.finish('Fluted golden nivreshes'), at);
  const h = 10 * AMAH;
  for (const s of SIGNS) for (let i = 0; i < 48; i++) {
    p.add('gold', new THREE.TorusGeometry(0.034, 0.009, 5, 10).scale(1, 1.62, 1)
      .rotateY(i % 2 * Math.PI / 2).translate(0, -(i + 0.5) * (h - 0.69) / 48, s * 0.5));
  }
  const chains = stage.put(p.finish('Suspension chains'), [-50.2, 62, 0]);
  if (mode === 'hoist') {
    for (const s of SIGNS) {
      const hauler = stage.actor('kohen_white', [-48.5, SHENI.levels.ulam + 0.04, s * 4.5], [-50.2, 0], 'idle');
      const haulRope = rope(stage);
      const fromV = new THREE.Vector3();
      const toV = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      stage.animate((elapsed) => {
        hauler.rightArm.rotation.x = -1.2 + 0.18 * Math.sin(elapsed * 3.0 + s);
        hauler.leftArm.rotation.x = -1.0 - 0.18 * Math.sin(elapsed * 3.0 + s);
        hauler.handHold.getWorldPosition(fromV);
        disc.localToWorld(toV.set(0, 0.5, s * 0.5));
        setWorldPosition(haulRope, fromV.clone().lerp(toV, 0.5));
        haulRope.scale.y = fromV.distanceTo(toV);
        haulRope.quaternion.setFromUnitVectors(up, toV.clone().sub(fromV).normalize());
      });
    }
  }
  stage.animate((_, time) => {
    const drop = mode === 'hoist' ? 2.1 * (1 - ease(time / 7)) : 0;
    disc.position.y = at[1] * AMAH - drop;
    chains.scale.y = 1 + drop / (h - 0.69);
    disc.rotation.y = 0.045 * Math.sin(time * 1.8);
  });
  if (mode === 'hoist') return;
  radiance(stage, [-49.6, 52, 0], 6, 6, mode === 'flash' ? 1 : 0.45);
  if (mode !== 'flash') return;
  const light = new THREE.MeshBasicMaterial({ color: 0xffdf82, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const cone = new THREE.ConeGeometry(0.58, 1, 10).translate(0, -0.5, 0);
  for (const z of [-36, -24, 24, 36]) {
    const beam = stage.put(new THREE.Mesh(cone, light), at);
    const delta = world([74, -38.46, z]);
    beam.scale.y = delta.length();
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), delta.normalize());
  }
  stage.animate((_, time) => { light.opacity = 0.08 + 0.27 * Math.exp(-((time - 2) ** 2)); });
}

function heleneHoistDisc(stage: Staging) {
  nivreshes(stage, 'hoist');
  for (const s of SIGNS) for (const x of [-46.5, -42.5]) {
    const viewer = stage.actor('kohen_white', ulamApproach(x, 4 * s), [-50.2, 0], 'idle');
    stage.animate(t => { viewer.head.rotation.x = -0.85 + 0.04 * Math.sin(t + x); viewer.torso.rotation.x = -0.16; });
  }
}

/** Solve a two-link reach in torso space. The elbow points along `pole`: down and outside the robe, unless the caller says else. */
function handReach(rig: DetailedHumanRig, left = false, pole: Vec3 = [left ? 0.55 : -0.55, -1, 0.25]) {
  const arm = left ? rig.leftArm : rig.rightArm;
  const forearm = left ? rig.leftForearm : rig.rightForearm;
  const upper = forearm.position.length();
  const lower = rig.handHold.position.length();
  const down = new THREE.Vector3(0, -1, 0);
  const palm = rig.handHold.position.clone().normalize();
  const direction = new THREE.Vector3(), elbow = new THREE.Vector3(), wrist = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  return (x: number, y: number, z: number) => {
    direction.set(x, y, z).sub(arm.position);
    const distance = THREE.MathUtils.clamp(direction.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
    direction.normalize();
    const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
    elbow.set(...pole).projectOnPlane(direction).setLength(Math.sqrt(Math.max(0, upper ** 2 - along ** 2)))
      .addScaledVector(direction, along);
    wrist.copy(direction).multiplyScalar(distance).sub(elbow).normalize();
    arm.quaternion.setFromUnitVectors(down, elbow.normalize());
    wrist.applyQuaternion(inverse.copy(arm.quaternion).invert());
    forearm.quaternion.setFromUnitVectors(palm, wrist);
  };
}

function heleneSunriseFlash(stage: Staging) {
  nivreshes(stage, 'flash');
  const viewers: readonly [Role, number, number, number][] = [
    ['kohen_white', -24, AZARAH_FLOOR, -21],
    ['kohen_white', -19.4, AZARAH_FLOOR, -24],
    ['kohen_white', -24, AZARAH_FLOOR, 21],
    ['kohen_white', -24.2, AZARAH_FLOOR, 25.6],
    ['pilgrim_herodian', 18.2, YISRAEL_FLOOR, -11],
    ['pilgrim_herodian', 21.8, YISRAEL_FLOOR, -4],
    ['pilgrim_herodian', 18.6, YISRAEL_FLOOR, 4],
    ['pilgrim_herodian', 22.0, YISRAEL_FLOOR, 11],
  ];
  viewers.forEach(([role, x, y, z], i) => {
    const viewer = stage.actor(role, [x, y, z], [-50.2, 0], 'idle');
    const reach = handReach(viewer);
    stage.animate((_, time) => {
      const lift = ease((time - 0.12 * i) / 1.3);
      reach(lerp(-0.23, -0.02, lift), lerp(0.02, 0.79, lift), 0.15 + 0.28 * Math.sin(lift * Math.PI));
      viewer.head.rotation.x = -0.25 + 0.12 * lift;
    });
  });
}

function heleneSotahTablet(stage: Staging) {
  const p = new PropModel();
  for (const s of SIGNS) {
    p.box('cedar', [0.56, 0.06, 0.09], [0, 0.03, s * 0.24]);
    p.box('cedar', [0.07, 1.58, 0.065], [-0.055, 0.79, s * 0.24]);
    p.rod('cedar', [-0.25, 0.05, s * 0.24], [-0.06, 0.87, s * 0.24], 0.027);
  }
  p.box('cedar', [0.15, 0.055, 0.73], [0, 0.71, 0]);
  const plate = new THREE.Shape();
  plate.moveTo(-0.315, -0.45);
  plate.lineTo(0.315, -0.45);
  plate.lineTo(0.315, 0.45);
  plate.lineTo(-0.315, 0.45);
  plate.closePath();
  p.add('gold', new THREE.ExtrudeGeometry(plate, { depth: 0.02, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 })
    .rotateY(Math.PI / 2).translate(-0.01, 1.2, 0));
  // A raised border surrounds darker incised strokes (zero invented lettering).
  for (const s of SIGNS) {
    p.box('gold', [0.008, 0.83, 0.012], [0.023, 1.2, s * 0.28]);
    p.box('gold', [0.008, 0.012, 0.57], [0.023, 1.2 + s * 0.41, 0]);
  }
  for (let row = 0; row < 18; row++) for (let word = 0; word < 6; word++) {
    p.box('bronze', [0.004, 0.007, 0.048 + 0.006 * ((row + word * 2) % 5)],
      [0.0215, 1.55 - row * 0.041, -0.21 + word * 0.084]);
  }
  stage.put(p.finish('Golden Sotah tablet on cedar easel'), [-56.5, SANCTUARY_FLOOR, -4.5]);
  for (const s of SIGNS) {
    const reader = stage.actor('kohen_white', [-55.2, SANCTUARY_FLOOR, -4.5 + s * 1.9], [-56.5, -4.5], 'idle',
      s < 0 ? { en: 'Golden Sotah Tablet', he: 'טבלת סוטה של זהב' } : undefined);
    stage.animate(t => { reader.head.rotation.x = 0.3 + 0.09 * Math.sin(0.73 * t + s); });
  }
}

function heleneRememberedGood(stage: Staging) {
  nivreshes(stage, 'shine');
  const queen = stage.host.place('pilgrim_herodian', 58, 0, -51, 0, 'idle', {
    fixedY: NASHIM_FLOOR, dress: 'woman_sheni', label: { en: 'Queen Helene', he: 'הילני המלכה' },
  });
  tintActorGarment(stage, queen, 0x6a3d78);
  for (const s of SIGNS) {
    stage.host.place('pilgrim_herodian', 60, s * 2, -51, 0, 'idle', { fixedY: NASHIM_FLOOR, dress: 'woman_sheni' });
    stage.actor('pilgrim_herodian', [63, NASHIM_FLOOR, s * 12], [-51, 0], 'idle');
  }
  for (const [i, z] of [-1.5, 0, 1.5].entries()) {
    // They halt in Ezras Yisrael before the raised Duchan step (x = 13).
    stage.walk('kohen_white', [26 - i * 2.5, YISRAEL_FLOOR, z], [19.6 - i * 2.4, YISRAEL_FLOOR, z], 11);
  }
}

// Ben Katin (Yoma 3:10). Hide the permanent Muchni (and optionally Kiyor) when staging the active wheel.
function hideSheniMuchni(stage: Staging, includeKiyor = false) {
  if (includeKiyor) {
    stage.host.replaceFixed?.('Bayis Sheni', 'Muchni', 'Kiyor', 'Dadim', 'Kano', 'wash-south', 'wash-east');
  } else {
    stage.host.replaceFixed?.('Bayis Sheni', 'Muchni', 'wash-south', 'wash-east');
  }
}

function katinTwelveSpigots(stage: Staging) {
  hideSheniMuchni(stage);
  const drops = stage.put(new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.013),
    new THREE.MeshBasicMaterial({ color: 0xbceaff, transparent: true, opacity: 0.76, depthWrite: false }), 96),
    [-35, AZARAH_FLOOR, 16.5]);
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4();
  for (const [i, tap] of KIYOR.spigots.entries()) {
    const dx = (tap[0] - KIYOR.position[0]) / 2.08, dz = (tap[2] - KIYOR.position[2]) / 2.08;
    const rig = stage.actor('kohen_white', [-35 + 3.25 * dx, AZARAH_FLOOR, 16.5 + 3.25 * dz], [-35, 16.5], 'idle');
    stage.animate(t => {
      const wash = Math.sin(t * 2.3 + i);
      rig.torso.rotation.x = 0.94 + wash * 0.045;
      rig.head.rotation.x = 0.22;
      rig.rightLeg.rotation.x = -0.55 - wash * 0.04;
      rig.leftArm.rotation.set(-0.52, 0, -0.22);
      rig.rightArm.rotation.set(-0.52, 0, 0.22);
      rig.leftForearm.rotation.x = -0.25 + wash * 0.14;
      rig.rightForearm.rotation.x = -0.25 - wash * 0.14;
      for (let j = 0; j < 8; j++) {
        const u = (t * 1.8 + j / 8 + i * 0.07) % 1;
        const r = (2.08 + 0.54 * u) * AMAH;
        drops.setMatrixAt(i * 8 + j, matrix.makeScale(1, 1 + u, 1).setPosition(dx * r, (1.25 - 1.1 * u * u) * AMAH, dz * r));
      }
    });
  }
  stage.animate(() => { drops.instanceMatrix.needsUpdate = true; });
}

function katinLinahProblem(stage: Staging) {
  hideSheniMuchni(stage);
  const ben = stage.actor('kohen_gadol_zahav', [-31, AZARAH_FLOOR, 15], [-28, 11], 'idle',
    { en: 'Ben Katin', he: 'בן קטין' });
  const p = new PropModel();
  p.box('parchment', [0.49, 0.34, 0.008], [0, 0, 0]);
  for (const s of SIGNS) {
    p.rod('parchment', [s * 0.24, -0.17, 0], [s * 0.24, 0.17, 0], 0.016);
    p.rod('ink', [s * 0.17, -0.15, 0.005], [0, 0, 0.005], 0.004);
  }
  p.add('ink', new THREE.TorusGeometry(0.12, 0.005, 4, 24).translate(0, 0, 0.005));
  for (let i = 0; i < 8; i++) p.rod('ink', [0, 0, 0.005], [0.12 * Math.sin(i * TAU / 8), 0.12 * Math.cos(i * TAU / 8), 0.005], 0.003);
  stage.grip(p.finish('Wheel sketch'), ben.torso).position.set(0, 0.31, 0.41);
  offerBeforeHim(stage, ben);
  for (const [x, z] of [[-31, 12], [-30.6, 13.4], [-30.6, 16.8], [-31, 18], [-33.2, 14.0]]) {
    const listener = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-31, 15], 'idle');
    stage.animate(t => { listener.head.rotation.x = 0.22 + 0.05 * Math.sin(t + z); });
  }
  for (const s of SIGNS) p.box('cedar', [1.42, 0.13, 0.12], [0, 0.065, 0.1 * s]);
  p.add('bronze', new THREE.TorusGeometry(0.14, 0.045, 8, 18).rotateX(Math.PI / 2).translate(0, 0.18, 0));
  stage.put(p.finish('Windlass timbers and bronze hub'), [-32, AZARAH_FLOOR, 21]);
}

function katinMuchni(stage: Staging, raise: boolean) {
  hideSheniMuchni(stage, true);
  const at: Vec3 = [-35, AZARAH_FLOOR, 16.5];
  const p = new PropModel();
  const axle = 1.95;
  for (const s of SIGNS) {
    for (const end of SIGNS) p.rod('cedar', [s * 1.28, 0, end * 0.92], [s * 1.28, axle, 0], 0.085);
    p.box('endgrain', [0.22, 0.15, 1.38], [s * 1.28, 0.56, 0]);
    p.rod('bronze', [s * 1.15, axle, 0], [s * 1.40, axle, 0], 0.12);
  }
  for (let i = 0; i < 20; i++) {
    const block = new THREE.Shape();
    const a = i * TAU / 20, b = a + TAU / 20 - 0.006;
    block.absarc(0, 0, 1.28, a, b, false);
    block.absarc(0, 0, 1.08, b, a, true);
    block.closePath();
    p.add(i % 2 ? 'stone' : 'stonePale', new THREE.ExtrudeGeometry(block,
      { depth: 0.36, bevelEnabled: false, curveSegments: 3 }).rotateX(-Math.PI / 2));
  }
  p.add('stoneWarm', new THREE.TorusGeometry(1.18, 0.10, 8, 40).rotateX(Math.PI / 2).translate(0, 0.36, 0));
  const frame = stage.put(p.finish('Cedar A-frames and cistern'), at);
  const cisternWaterMat = standard(0x2d84ad, 0.16, 0.10);
  cisternWaterMat.transparent = true;
  cisternWaterMat.opacity = 0.78;
  const cisternWater = new THREE.Mesh(new THREE.CylinderGeometry(1.07, 1.07, 0.03, 36).translate(0, 0.27, 0), cisternWaterMat);
  frame.add(cisternWater);

  // Twelve-spoke 1.68 m Muchni wheel with paired crank handles.
  p.rod('cedar', [-1.52, 0, 0], [1.52, 0, 0], 0.085);
  for (let i = -5; i <= 5; i++) p.add('cord', new THREE.TorusGeometry(0.11, 0.015, 6, 16).rotateY(Math.PI / 2).translate(i * 0.028, 0, 0));
  for (const s of SIGNS) {
    p.rod('bronze', [1.48 * s, 0, 0], [1.48 * s, 0.26 * s, 0], 0.032);
    p.rod('endgrain', [1.48 * s, 0.26 * s, 0], [1.80 * s, 0.26 * s, 0], 0.034);
  }
  p.add('cedar', new THREE.TorusGeometry(0.84, 0.068, 8, 40).rotateY(Math.PI / 2).translate(1.38, 0, 0));
  for (let i = 0; i < 12; i++) p.rod('endgrain', [1.38, 0, 0], [1.38, 0.82 * Math.sin(i * TAU / 12), 0.82 * Math.cos(i * TAU / 12)], 0.028);
  const wheel = p.finish('Spoked muchni with paired cranks');
  frame.add(wheel);
  wheel.position.y = axle;

  p.rod('cord', [0, 0, 0], [0, -1, 0], 0.018);
  const ropeMesh = p.finish('Hemp line');
  frame.add(ropeMesh);
  ropeMesh.position.set(0, axle, 0.11);

  // Actual 4-amah-scale bronze Kiyor basin with 12 spigots suspended inside the immersion cradle.
  const kiyorR = 0.88;
  p.add('bronze', new THREE.LatheGeometry([
    [0, 0], [0.56, 0], [0.76, 0.22], [kiyorR, 0.56], [kiyorR - 0.04, 0.56], [0.68, 0.22], [0, 0.06],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 28));
  p.add('relief', new THREE.TorusGeometry(kiyorR, 0.032, 6, 32).rotateX(Math.PI / 2).translate(0, 0.56, 0));
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    p.rod('bronze', [0.74 * Math.cos(a), 0.26, 0.74 * Math.sin(a)], [0.96 * Math.cos(a), 0.24, 0.96 * Math.sin(a)], 0.024);
    if (i % 3 === 0) p.rod('cord', [0.85 * Math.cos(a), 0.56, 0.85 * Math.sin(a)], [0, 0.92, 0.11], 0.012);
  }
  const cradle = p.finish('Bronze Kiyor and twelve spigots');
  frame.add(cradle);
  stage.animate((_, time) => {
    const u = ease(time / 8);
    cradle.position.y = lerp(-0.18, 0.68, raise ? u : 1 - u);
    ropeMesh.scale.y = Math.max(0.05, axle - cradle.position.y - 0.92);
    wheel.rotation.x = (raise ? -1 : 1) * u * 0.86 / 0.11;
  });
  for (const s of SIGNS) {
    const rig = stage.actor('kohen_white', [-35 + s * 3.85, AZARAH_FLOOR, 16.5], [-35, 16.5], 'idle');
    const rightR = handReach(rig, false);
    const leftR = handReach(rig, true);
    const handle = new THREE.Vector3();
    stage.animate(() => {
      wheel.updateMatrixWorld(true);
      handle.set(s * 1.66, s * 0.26, 0);
      rig.torso.worldToLocal(wheel.localToWorld(handle));
      rightR(handle.x, handle.y, handle.z);
      leftR(handle.x + 0.16 * s, handle.y, handle.z);
    });
  }
  if (!raise) return;
  for (const [x, z] of [[-41, 20.4], [-39.0, 21.8], [-37.0, 20.8], [-35.0, 22.0], [-33.0, 20.8], [-31.0, 21.6]]) {
    stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-35, 16.5], 'idle');
  }
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.015), new THREE.MeshBasicMaterial({ color: 0xe4faff }), 36);
  frame.add(spray);
  spray.frustumCulled = false;
  const m = new THREE.Matrix4();
  stage.animate(t => {
    const height = Math.max(0, cradle.position.y - 0.27);
    spray.visible = height > 0;
    for (let i = 0; i < 36; i++) {
      const u = (i / 36 + 1.8 * t) % 1;
      spray.setMatrixAt(i, m.makeScale(1 - u, 1.5, 1 - u).setPosition(0.76 * Math.cos(i), cradle.position.y - height * u * u, 0.76 * Math.sin(i)));
    }
    spray.instanceMatrix.needsUpdate = true;
  });
}

// Yoma 3:9–11 and Ta'anis 19b–20a. Stage anchors are in amos, prop profiles in metres.
const gamlaLabel = { en: 'Yehoshua ben Gamla', he: 'יהושע בן גמלא' };
const nakdimonLabel = { en: 'Nakdimon ben Gurion', he: 'נקדימון בן גוריון' };
const HAR_HABAYIS_FLOOR = 0.04;

function turned(p: PropModel, finish: Finish, profile: number[][], x = 0, z = 0) {
  p.add(finish, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 24).translate(x, 0, z));
}

// Keep a tool upright while following the animated palm, including during the host's idle sway.
function carry(stage: Staging, rig: DetailedHumanRig, prop: THREE.Group, left = false) {
  const wrist = left ? rig.leftForearm : rig.rightForearm;
  stage.grip(prop, wrist);
  prop.position.copy(rig.handHold.position);
  const facing = new THREE.Quaternion();
  stage.animate(() => {
    rig.root.updateMatrixWorld(true);
    wrist.getWorldQuaternion(prop.quaternion).invert().multiply(rig.root.getWorldQuaternion(facing));
  });
}

function gamlaLots(stage: Staging, mode: 'wood' | 'gift' | 'draw') {
  stage.host.replaceFixed?.('Bayis Sheni', 'silver--1', 'silver-1');
  const cx = 8.0, cz = -17.5;
  const p = new PropModel();
  turned(p, 'stonePale', [[0, 0], [.38, 0], [.38, .09], [.23, .15], [.2, .59], [.34, .66], [.34, .71], [0, .71]]);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    p.rod('stone', [.22 * Math.cos(a), .15, .22 * Math.sin(a)], [.2 * Math.cos(a), .59, .2 * Math.sin(a)], .025);
  }
  // Narrow Kalpi mouth (inner r = 0.145 m) per Yoma 3:9 so only one hand dips inside at a time.
  turned(p, 'cedar', [[0, .71], [.23, .71], [.28, .88], [.19, 1.04], [.21, 1.08], [.145, 1.08], [.145, .89], [.13, .76], [0, .76]]);
  for (const h of [.87, 1.055]) p.add('endgrain', new THREE.TorusGeometry(h < 1 ? .273 : .198, .014, 6, 32).rotateX(Math.PI / 2).translate(0, h, 0));
  stage.put(p.finish('Carved pedestal and narrow-mouth Kalpi'), [cx, AZARAH_FLOOR, cz]);
  const gift = mode === 'gift';
  const priest = stage.actor(gift ? 'kohen_gadol_zahav' : 'kohen_gadol_lavan',
    [cx, AZARAH_FLOOR, cz - 1.2], [cx, cz], 'idle', gift ? gamlaLabel : undefined);
  for (const s of SIGNS) {
    stage.actor('kohen_white', [cx + s * 2.2, AZARAH_FLOOR, cz - 1.0], [cx, cz], 'idle',
      s < 0 ? { en: 'Segan', he: 'סגן' } : { en: 'Rosh Beis Av', he: 'ראש בית אב' });
    if (!gift) stage.put(kedarGoat(), [cx + s * 1.4, AZARAH_FLOOR, cz + 3.5], Math.PI + s * .17);
    if (mode !== 'wood') {
      stage.host.place('kohen_white', cx + s * 3.6, cz + 1.0, cx, cz, 'idle', { elder: gift, fixedY: AZARAH_FLOOR });
    }
    const tablet = new PropModel();
    tablet.box(mode === 'wood' ? 'oliveWood' : 'gold', [.14, .18, .03], [0, .05, 0]);
    for (let i = 0; i < (s < 0 ? 2 : 4); i++) {
      tablet.box('bronze', [.09 - i * .008, .009, .002], [0, .10 - .025 * i, .016]);
    }
    const lot = tablet.finish(mode === 'wood' ? 'Boxwood lot' : 'Engraved gold lot');
    if (mode === 'wood') {
      // Rest boxwood lots flat atop the outer stone pedestal ledge clear of the narrow urn mouth.
      stage.put(lot, [cx + s * .56, AZARAH_FLOOR + 0.725 / AMAH, cz]).rotation.x = -Math.PI / 2;
      continue;
    }
    const reach = handReach(priest, s > 0);
    stage.animate((_, time) => {
      const stir = !gift && time >= 1.1 && time < 2.1 ? Math.sin(time * 9.5 + s) * 0.04 : 0;
      const dip = gift ? 0 : ease(time / 1.1) - ease((time - 2.2) / 1.8);
      priest.torso.rotation.x = .34 * dip;
      reach(s * (.19 - .11 * dip) + stir, .93 - .61 * dip, .36 + .15 * dip);
      lot.visible = gift || time >= 2.1;
    });
    carry(stage, priest, lot, s > 0);
  }
  if (mode !== 'wood') radiance(stage, [cx, AZARAH_FLOOR + 3.65, cz - 0.4], 1.4, .74, .36);
}

function childListener(stage: Staging, x: number, z: number, tx: number, tz: number) {
  // child_sheni already applies scale 0.64 inside humanFigures.ts; do not double-scale.
  const child = stage.actor('child_sheni', [x, NASHIM_FLOOR, z], [tx, tz], 'idle');
  stage.animate(t => { child.head.rotation.x = -.12 + .05 * Math.sin(t + x); });
}

function cedarSeat(stage: Staging, x: number, z: number, yaw = 0) {
  // Seat plank top sits at 0.520 m so SEATED_STATIONS thighs (~0.526 m) rest flush with zero hover gap.
  const bench = new PropModel();
  bench.box('endgrain', [.83, .075, .38], [0, .4825, 0]);
  for (const s of SIGNS) bench.box('cedar', [.085, .445, .32], [s * .31, .2225, 0]);
  stage.put(bench.finish('Cedar bench'), [x, NASHIM_FLOOR, z], yaw);
}

function gamlaSchools(stage: Staging) {
  for (const i of [-1, 0, 1]) {
    const x = 78 + i * 2;
    cedarSeat(stage, x, 18);
    const teacher = stage.actor('tanna_sage', [x, NASHIM_FLOOR, 18], [x, 22], 'seated_watch', i ? undefined : gamlaLabel);
    const scroll = stage.grip(buildSeferTorahProp(true), teacher.torso);
    scroll.position.set(0, .22, .36);
    scroll.rotation.set(-1.35, Math.PI, 0, 'YXZ');
    stage.animate(t => { teacher.head.rotation.y = .29 * Math.sin(.8 * t + i); });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * .42;
    childListener(stage, 78 + 5 * Math.sin(a), 18 + 4 * Math.cos(a), 78, 18);
  }
  radiance(stage, [78, NASHIM_FLOOR + 4, 19], 6, 3, .12);
}

function showbread(p: PropModel, x: number, y: number, z: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-.18, .14);
  shape.quadraticCurveTo(-.20, 0, -.12, 0);
  shape.lineTo(.12, 0);
  shape.quadraticCurveTo(.20, 0, .18, .14);
  shape.lineTo(.14, .11);
  shape.quadraticCurveTo(.15, .042, .10, .042);
  shape.lineTo(-.10, .042);
  shape.quadraticCurveTo(-.15, .042, -.14, .11);
  shape.closePath();
  p.add('bread', new THREE.ExtrudeGeometry(shape, { depth: .30, bevelSize: .007, bevelThickness: .007, bevelSegments: 2 })
    .rotateY(Math.PI / 2).translate(x - .15, y + .007, z));
}

function bakery(stage: Staging, wages: boolean) {
  // The whole bakery stands west of x = 11.5, where the Azarah floor drops to the Duchan steps.
  const oven = new PropModel();
  turned(oven, 'stoneWarm', [[0, 0], [.83, 0], [.83, .55], [.88, .62], [0, .62]]);
  // Stagger the radial brick joints, leaving the mouth open on the south.
  for (let row = 0; row < 7; row++) {
    const a = row * Math.PI / 14;
    for (let i = 0; i < 18; i++) {
      const theta = (i + (row % 2) * .5) * TAU / 18;
      if (row < 3 && Math.cos(theta + Math.PI / 18) > .79) continue;
      oven.add((i + row) % 3 ? 'clay' : 'endgrain', new THREE.SphereGeometry(.82, 4, 3,
        Math.PI / 2 + theta, TAU / 18 - .006, Math.PI / 2 - a - Math.PI / 14, Math.PI / 14 - .004).translate(0, .62, 0));
    }
  }
  oven.oval('char', [.59, .04, .58], [0, .64, 0]);
  for (let i = -2; i <= 2; i++) oven.oval('ochre', [.09, .11, .14], [i * .16, .68, .25]);
  oven.box('endgrain', [.35, .032, .46], [0, .74, .67]);
  oven.rod('cedar', [0, .74, .86], [0, 1.03, 1.68], .029);
  stage.put(oven.finish('Domed brick oven and peel'), [5.8, AZARAH_FLOOR, 44]);
  radiance(stage, [5.8, AZARAH_FLOOR + 1.68, 45.1], 1.22, .74, .92);
  const table = new PropModel();
  for (const s of SIGNS) table.box('stone', [.15, .86, .72], [s * .68, .43, 0]);
  table.box('marble', [1.88, .1, .92], [0, .91, 0]);
  for (let i = -1; i <= 1; i++) for (const s of SIGNS) {
    showbread(table, i * .58, .96, s * .22);
    if (!wages && s > 0) table.box('gold', [.36, .04, .03], [i * .58, .98, .39]); // Defus mold frame beside row
  }
  stage.put(table.finish('Six loaves of Lechem HaPanim'), [9.6, AZARAH_FLOOR, 43.2]);
  if (!wages) {
    const baker = stage.actor('kohen_white', [5.3, AZARAH_FLOOR, 47.95], [5.3, 44], 'idle');
    const reach = handReach(baker);
    stage.animate(t => { reach(-.24, .22 + .025 * Math.sin(t), .22); });
    const inspector = stage.actor('kohen_white', [9.6, AZARAH_FLOOR, 45.7], [9.6, 43.2], 'idle');
    const loaf = new PropModel();
    showbread(loaf, .15, 0, 0);
    const lift = handReach(inspector);
    stage.animate(t => {
      lift(-.15, .29 + .075 * Math.sin(t), .39);
      inspector.leftArm.rotation.x = -.55;
      inspector.leftForearm.rotation.x = -1;
      inspector.head.rotation.x = .29;
    });
    carry(stage, inspector, loaf.finish('Unbroken loaf'));
    radiance(stage, [9.6, AZARAH_FLOOR + 2.55, 45.2], .85, .48, .25);
    stage.actor('kohen_white', [11.2, AZARAH_FLOOR, 45.4], [9.6, 43.2], 'idle');
    return;
  }
  // Sealed cedar-and-bronze spice chest (Avtinas) in place of an unenclosed outdoor mortar.
  const chest = new PropModel();
  chest.box('cedar', [.92, .48, .54], [0, .24, 0]);
  chest.box('endgrain', [.96, .08, .58], [0, .52, 0]);
  for (const s of SIGNS) chest.box('bronze', [.05, .52, .56], [s * .32, .26, 0]);
  chest.box('bronze', [.12, .10, .04], [0, .44, .28]);
  stage.put(chest.finish('Sealed Ketores spice chest'), [2.6, AZARAH_FLOOR, 44]);
  for (let i = -1; i <= 1; i++) {
    const sage = stage.host.place('kohen_white', 8.5 + i * 2, 50.3, 8.5, 48.3, 'idle',
      { elder: true, fixedY: AZARAH_FLOOR, label: i === 0 ? { en: 'Elders of the Court', he: 'זקני בית דין' } : undefined });
    if (i) continue;
    const tray = new PropModel();
    turned(tray, 'bronze', [[0, 0], [.23, 0], [.27, .06], [.24, .06], [.22, .024], [0, .024]]);
    for (const s of SIGNS) for (let c = 0; c < 6; c++) {
      tray.add('silver', new THREE.CylinderGeometry(.064, .064, .014, 16).translate(.1 * s, .031 + c * .0155, 0));
    }
    const offer = handReach(sage);
    stage.animate(t => offer(-.12, .25, .44 + .045 * Math.sin(t)));
    carry(stage, sage, tray.finish('Double silver wages'));
  }
  for (let i = 0; i < 4; i++) {
    const artisan = stage.host.place('kohen_white', 5.7 + i * 1.85, 48.3, 8.5, 50.3, 'idle',
      { fixedY: AZARAH_FLOOR, elder: true, label: i === 0 ? { en: 'Beis Avtinas', he: 'בית אבטינס' }
        : i === 3 ? { en: 'Beis Garmu', he: 'בית גרמו' } : undefined });
    stage.animate(t => {
      artisan.head.rotation.x = .22 + .07 * Math.sin(t + i);
      artisan.leftArm.rotation.x = artisan.rightArm.rotation.x = -.48;
      artisan.leftForearm.rotation.x = artisan.rightForearm.rotation.x = -1.48 + .14 * Math.sin(t + i);
      artisan.leftForearm.rotation.z = .42;
      artisan.rightForearm.rotation.z = -.42;
    });
  }
}

const AVTINAS_FLOOR = AZARAH_FLOOR + 21.3;

function avtinasChamber(stage: Staging) {
  const measurer = stage.actor('kohen_white', [-21.25, AVTINAS_FLOOR, 65.05], [-20.8, 63.5], 'idle');
  const grinder = stage.actor('kohen_white', [-17.4, AVTINAS_FLOOR, 65.2], [-17.4, 63.5], 'idle');
  const scoop = new PropModel();
  scoop.rod('bronze', [0, 0, 0], [0, 0, .18], .014);
  scoop.oval('bronze', [.076, .03, .1], [0, 0, .2]);
  scoop.oval('hyssop', [.065, .026, .09], [0, .02, .2]);
  const measure = handReach(measurer);
  const grind = handReach(grinder);
  const pestle = new PropModel();
  pestle.rod('bronze', [0, .1, -.08], [.07, -.25, .19], .034, .062);
  stage.animate(t => {
    measurer.head.rotation.x = grinder.head.rotation.x = .22;
    measure(-.13 + .16 * Math.sin(t), .59 + .08 * Math.cos(t * 2), .38);
    grinder.torso.rotation.x = .24;
    grind(.03 + .04 * Math.sin(4 * t), .72 + .055 * Math.cos(4 * t), .48);
  });
  carry(stage, measurer, scoop.finish('Measured herbs'));
  carry(stage, grinder, pestle.finish('Working pestle'));
  const bowl = new PropModel();
  turned(bowl, 'bronze', [[0, 0], [.22, 0], [.12, .11], [.11, .39], [.24, .55], [.21, .55], [0, .46]]);
  bowl.oval('ash', [.17, .045, .17], [0, .52, 0]);
  stage.put(bowl.finish('Test censer'), [-15.95, AVTINAS_FLOOR, 61.3]);
  // Multi-layer straight incense smoke column flaring gently against the chamber beam (Yoma 38a).
  const plume = veil(stage, 'Straight Maaleh Ashan', 16, 0xfff5dc, THREE.NormalBlending, [-15.95, AVTINAS_FLOOR + 1.15, 61.3], THREE.FrontSide);
  const riseH = (44.3 - (AVTINAS_FLOOR + 1.15)) * AMAH;
  stage.animate(t => {
    for (let i = 0; i < 16; i++) {
      const u = (i / 16 + t * 0.14) % 1;
      const flare = u > 0.84 ? 0.18 + (u - 0.84) * 4.5 : 0.16 + u * 0.05;
      plume.set(i, 0, u * riseH, 0, flare, 0.42, 0.34 * Math.sin(Math.PI * Math.min(0.95, u + 0.08)));
    }
  });
}

function artisansFamilies(stage: Staging) {
  for (const s of SIGNS) {
    const parent = stage.actor('pilgrim_herodian', [78 + s * 2.5, NASHIM_FLOOR, -18.0], [78, -15], 'idle');
    const basket = wickerBasket(true);
    basket.scale.setScalar(.42);
    const bread = new PropModel();
    for (let i = -1; i <= 1; i++) bread.oval('bread', [.14, .13, .33], [i * .28, .6, 0]);
    basket.add(bread.finish('Barley bread'));
    stage.put(basket, [78 + s * 2.5, NASHIM_FLOOR, -16.6]);
    const sage = elder(stage, [78 + s * 4.2, NASHIM_FLOOR, -15.6], [78, -18]);
    stage.animate(t => {
      parent.head.rotation.x = .22;
      sage.head.rotation.x = .16 + .13 * Math.sin(1.6 * t + s);
    });
  }
  const bride = stage.host.place('pilgrim_herodian', 78, -19.8, 78, -15, 'idle', {
    fixedY: NASHIM_FLOOR, dress: 'woman_sheni', label: { en: 'Bride of Beis Avtinas', he: 'כלה מבית אבטינס' },
  });
  tintActorGarment(stage, bride, 0xe8ded0);
  for (let i = -1; i <= 1; i++) childListener(stage, 78 + i * 1.4, -18.5, 78, -15);
  radiance(stage, [78, NASHIM_FLOOR + 4, -18], 6, 3, .13);
}

function studyLectern(stage: Staging, writing: boolean) {
  const x = writing ? 112 : 52, z = writing ? -22 : -12;
  const p = new PropModel();
  turned(p, 'cedar', [[0, 0], [.37, 0], [.37, .07], [.14, .14], [.08, .23], [.08, .81], [.24, .94], [0, .94]]);
  for (const h of [.23, .76]) p.add('endgrain', new THREE.TorusGeometry(.084, .022, 6, 20).rotateX(Math.PI / 2).translate(0, h, 0));
  p.add('cedar', new THREE.BoxGeometry(1, .065, .62).rotateX(-.21).translate(0, .97, 0));
  if (writing) {
    p.add('parchment', new THREE.BoxGeometry(.64, .006, .49).rotateX(-.21).translate(0, 1.008, 0));
    // Flat level side shelf supporting the bronze inkwell cleanly.
    p.box('cedar', [.18, .04, .22], [-.45, .95, -.11]);
    turned(p, 'bronze', [[0, .97], [.072, .97], [.054, 1.09], [.038, 1.09], [0, 1.05]], -.45, -.11);
    p.oval('ink', [.040, .009, .040], [-.45, 1.08, -.11]);
  }
  const desk = stage.put(p.finish('Carved cedar lectern'), [x, NASHIM_FLOOR, z], writing ? 0 : -Math.PI / 2);
  if (!writing) {
    // Cedar bottom ledge keeps the open Sefer Torah resting firmly on the sloped desk.
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.05), standard(finishes.endgrain[0], 0.86, 0.02));
    ledge.position.set(0, 0.96, 0.28);
    ledge.rotation.x = -0.21;
    desk.add(ledge);
    const scroll = buildSeferTorahProp(true);
    scroll.position.set(0, 1.044, 0.02);
    scroll.rotation.set(-Math.PI / 2 - .21, 0, 0);
    desk.add(scroll);
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * .47;
      const sx = x + 4 * Math.cos(a), sz = z + 5 * Math.sin(a);
      if (i % 2) cedarSeat(stage, sx, sz, Math.atan2(x - sx, z - sz));
      const sage = stage.actor('tanna_sage', [sx, NASHIM_FLOOR, sz], [x, z], i % 2 ? 'seated_watch' : 'speak_joy');
      if (i % 2) {
        const yawToDesk = Math.atan2(x - sx, z - sz) - sage.root.rotation.y;
        stage.animate(t => { sage.head.rotation.y = yawToDesk + 0.06 * Math.sin(t * 0.7 + i); });
      }
    }
    return;
  }
  const scribe = elder(stage, [112, NASHIM_FLOOR, -23.35], [112, -22], { en: 'Ben Kamtzar', he: 'בן קמצר' });
  // Four reed pens (kulmusim, zero feathers) spaced side-by-side in X drawing Hebrew right-to-left (Yoma 38a).
  const reeds = new PropModel();
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * .022;
    const nib: Vec3 = [dx, -.112, .10];
    reeds.rod('oliveWood', nib, [dx * 1.15, .28, -.06], .0045, .0065);
    reeds.oval('ink', [.005, .009, .005], nib);
  }
  const write = handReach(scribe);
  const target = new THREE.Vector3();
  const ink = new PropModel();
  for (let i = 0; i < 4; i++) ink.box('ink', [.36, .002, .005], [.18, 0, (i - 1.5) * .012]);
  const strokes = ink.finish('Four simultaneous Hebrew strokes');
  strokes.position.set(-.18, .9922, -.05);
  strokes.rotation.x = -.21;
  desk.add(strokes);
  stage.animate((_, t) => {
    scribe.torso.rotation.x = .26;
    scribe.head.rotation.x = .23;
    scribe.leftArm.rotation.x = -.89;
    scribe.leftForearm.rotation.set(-.92, 0, -.65);
    const u = ease((t - .5) / 3);
    strokes.scale.x = Math.max(.001, u);
    target.set(lerp(-.18, .18, u), 1.106 + .10 * ease((t - 3.5) / .6), -.16);
    scribe.torso.worldToLocal(desk.localToWorld(target));
    write(target.x, target.y, target.z);
  });
  carry(stage, scribe, reeds.finish('Four reed pens'));
  for (let i = -1; i <= 1; i++) stage.actor('tanna_sage', [112 + i * 2.6, NASHIM_FLOOR, -18.7 - Math.abs(i)], [112, -22], 'idle');
}

function pabiIntegrity(stage: Staging) {
  const p = new PropModel();
  p.box('cedar', [.75, .07, .48], [0, .035, 0]);
  p.rod('cedar', [0, 0, 0], [0, 1.54, 0], .047);
  p.rod('cedar', [-.46, 1.5, 0], [.46, 1.5, 0], .04);
  p.add('linen', new THREE.CylinderGeometry(.25, .37, 1.31, 32).scale(1, 1, .51).translate(0, .87, 0));
  p.add('linen', new THREE.TorusGeometry(.16, .03, 8, 24).rotateX(Math.PI / 2).translate(0, 1.52, 0));
  for (const s of SIGNS) p.rod('linen', [s * .19, 1.44, 0], [s * .53, .92, 0], .137, .11);
  for (let i = -3; i <= 3; i++) {
    const d = Math.sqrt(1 - (i / 4) ** 2);
    p.rod('linen', [i * .09, .22, .18 * d], [i * .06, 1.48, .12 * d], .023, .012);
  }
  stage.put(p.finish('100-Maneh linen tunic'), [18.5, YISRAEL_FLOOR, 33.5], Math.PI / 2);
  radiance(stage, [18.5, YISRAEL_FLOOR + 2, 33.5], 1.45, 2.1, .19);
  stage.actor('kohen_gadol_lavan', [18.5, YISRAEL_FLOOR, 35.8], [22.6, 34.0], 'idle',
    { en: '100-Maneh Tunic · Yishmael ben Pabi', he: 'כתונת של מאה מנה · ישמעאל בן פאבי' });
  for (let i = -2; i <= 2; i++) elder(stage, [22.6 - .25 * i * i, YISRAEL_FLOOR, 34.0 + 1.5 * i], [18.5, 34.0], undefined, i % 2 === 0);
}

function westernSun(stage: Staging, at: Vec3, span: number) {
  const rays = new PropModel();
  for (let i = -2; i <= 2; i++) {
    const end = new THREE.Vector3(i * .55, 0, i * 1.45);
    const start = new THREE.Vector3(-span, 8, i * .46);
    rays.rod('gold', end.toArray(), start.toArray(), i % 2 ? .42 : .92, .09);
  }
  const group = stage.put(rays.finish('Western sunlight'), at);
  for (const mesh of group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
    mesh.material.dispose();
    mesh.material = new THREE.MeshBasicMaterial({ color: 0xffdb82, transparent: true,
      opacity: .085, depthWrite: false, blending: THREE.AdditiveBlending });
  }
}

function zecherTzaddik(stage: Staging) {
  hideStepMusicians(stage);
  const gate = SHENI.nashim.x0;
  westernSun(stage, [54, NASHIM_FLOOR, 0], (54 - gate) * AMAH);
  radiance(stage, [gate, NIKANOR_SILL + 2, 0], 5, 4, .38);
  // Match the half-amah risers and projecting lips in templeEras.fifteenSteps.
  const floor = (x: number, z: number) => SHENI.levels.nashim +
    .5 * THREE.MathUtils.clamp(1 + Math.floor((13.05 - Math.hypot(x - gate, z)) * 2), 0, 15);
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const x = 39 + i * 4.8, z = s * (1.45 + i * .29);
    stage.walk(i % 2 ? 'pilgrim_herodian' : 'kohen_white', [x, floor(x, z), z], [x - 9, floor(x - 9, z), z], 9, floor);
  }
}

function cisternGrid(stage: Staging, wet: boolean) {
  const p = new PropModel();
  turned(p, 'stoneWarm', [[0, 0], [.95, 0], [.95, .08], [.87, .12], [.87, .47], [.68, .47], [.68, .04], [0, .04]]);
  for (let i = 0; i < 12; i++) {
    const sector = new THREE.Shape();
    const a = i * TAU / 12, b = a + TAU / 12 - .009;
    sector.absarc(0, 0, .95, a, b, false);
    sector.absarc(0, 0, .68, b, a, true);
    sector.closePath();
    p.add(i % 3 ? 'stonePale' : 'stone', new THREE.ExtrudeGeometry(sector, {
      depth: .13, bevelSize: .003, bevelThickness: .005, bevelSegments: 1, curveSegments: 24,
    }).rotateX(-Math.PI / 2).translate(0, .47, 0));
  }
  p.add('earth', new THREE.CylinderGeometry(.68, .68, .012, 32).translate(0, .05, 0));
  const rims = p.finish('Twelve limestone cisterns');
  const grid = stage.put(new THREE.Group(), [100, HAR_HABAYIS_FLOOR, 120]);
  const pose = new THREE.Object3D();
  function instances(mesh: THREE.Mesh) {
    const batch = new THREE.InstancedMesh(mesh.geometry, mesh.material, 12);
    grid.add(batch);
    return batch;
  }
  const stone = rims.children.map(part => instances(part as THREE.Mesh));
  function center(i: number) {
    pose.position.set((i % 4 - 1.5) * 4.8 * AMAH, 0, (Math.floor(i / 4) - 1) * 4.8 * AMAH);
  }
  for (let i = 0; i < 12; i++) {
    center(i);
    pose.updateMatrix();
    for (const batch of stone) batch.setMatrixAt(i, pose.matrix);
  }
  if (!wet) return;
  const water = instances(new THREE.Mesh(new THREE.CylinderGeometry(.676, .676, .024, 32), standard(0x368eb9, .14, .17)));
  const ripples = instances(new THREE.Mesh(new THREE.TorusGeometry(.58, .009, 5, 36).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xc0ecff, transparent: true, opacity: .61, depthWrite: false })));
  const spill = instances(new THREE.Mesh(new THREE.RingGeometry(.94, 1.18, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x5caed4, transparent: true, opacity: .45, depthWrite: false })));
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xd9ecff, transparent: true, opacity: .54, depthWrite: false });
  const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(.006, .003, .26, 4), rainMat, 520);
  grid.add(rain);
  const rays = new PropModel();
  for (let i = -2; i <= 2; i++) {
    rays.rod('gold', [i * .8, 0, i * 1.4], [-10, 9, i * .5], i % 2 ? .42 : .92, .09);
  }
  const sunGroup = stage.put(rays.finish('SW sunbreak rays'), [100, HAR_HABAYIS_FLOOR, 120]);
  const sunMats = (sunGroup.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]).map(mesh => {
    mesh.material.dispose();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffdb82, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    mesh.material = mat;
    return mat;
  });
  for (const batch of [water, ripples, spill, rain]) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
  }
  stage.animate((_, t) => {
    const fill = ease(t / 4.5);
    const rainFade = 1 - ease((t - 4.5) / 2.0);
    const sunFade = ease((t - 5.5) / 3.5);
    pose.rotation.z = 0;
    for (let i = 0; i < 12; i++) {
      center(i);
      pose.position.y = .48 + .125 * fill + .006 * Math.sin(3 * t + i);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      water.setMatrixAt(i, pose.matrix);
      pose.position.y += .015;
      pose.scale.setScalar(.12 + .88 * ((t * .81 + i * .37) % 1));
      pose.updateMatrix();
      ripples.setMatrixAt(i, pose.matrix);
      pose.position.y = .018;
      pose.scale.setScalar(ease((t - 3.6) / 2.2) * (1 + 0.08 * Math.sin(t * 2 + i)));
      pose.updateMatrix();
      spill.setMatrixAt(i, pose.matrix);
    }
    rainMat.opacity = .54 * rainFade;
    sunMats.forEach(mat => { mat.opacity = .095 * sunFade; });
    pose.rotation.z = .21;
    pose.scale.setScalar(1);
    for (let i = 0; i < rain.count; i++) {
      const y = 12 * (1 - (i * .618034 + t * 1.15) % 1);
      pose.position.set(14 * ((i * .75488) % 1) - 7 + (6 - y) * .21, y, 11 * ((i * .41421) % 1) - 5.5);
      pose.updateMatrix();
      rain.setMatrixAt(i, pose.matrix);
    }
    water.instanceMatrix.needsUpdate = ripples.instanceMatrix.needsUpdate = spill.instanceMatrix.needsUpdate = rain.instanceMatrix.needsUpdate = true;
  });
}

function nakdimonPlaza(stage: Staging, mode: 'dry' | 'deadline' | 'rain') {
  const wet = mode === 'rain', y = HAR_HABAYIS_FLOOR;
  cisternGrid(stage, wet);
  const nakdimon = elder(stage, [98, y, 126.5], [102, 126.5], nakdimonLabel, mode === 'dry');
  const creditor = stage.actor('pilgrim_herodian', [102, y, 126.5], [98, 126.5], 'idle',
    { en: 'Roman Official (Hegmon)', he: 'ההגמון' });
  tintActorGarment(stage, creditor, 0x827382);
  if (wet) {
    stage.animate(t => {
      nakdimon.head.rotation.x = -.31 + .06 * Math.sin(t);
      creditor.head.rotation.x = .26;
      creditor.torso.rotation.x = .08;
    });
  }
  if (mode === 'deadline') {
    for (const s of SIGNS) stage.actor('pilgrim_herodian', [106.5, y, 127.0 + s * 1.15], [98, 126.5], 'idle');
    const coffer = new PropModel();
    coffer.box('cedar', [.92, .28, .58], [0, .14, 0]);
    coffer.box('endgrain', [.92, .54, .055], [0, .55, -.26]);
    for (const s of SIGNS) {
      coffer.box('bronze', [.055, .28, .59], [s * .32, .14, 0]);
      coffer.box('bronze', [.06, .08, .06], [s * .28, .29, -.26]); // lid hinge
    }
    coffer.box('bronze', [.10, .09, .04], [0, .20, .30]); // front clasp
    for (let i = 0; i < 12; i++) coffer.rod('silver', [(i % 4 - 1.5) * .19, .28, (Math.floor(i / 4) - 1) * .16],
      [(i % 4 - 1.5) * .19, .38, (Math.floor(i / 4) - 1) * .16], .074);
    stage.put(coffer.finish('Coffer for twelve silver talents'), [103, y, 128.2]);
    stage.animate(t => {
      nakdimon.torso.rotation.x = .06;
      nakdimon.rightArm.rotation.x = -.62 + .06 * Math.sin(t * 2.2);
      creditor.rightArm.rotation.x = -1.89 + .08 * Math.sin(3 * t);
      creditor.rightForearm.rotation.x = -.09;
      creditor.head.rotation.x = -.23;
    });
    return;
  }
  for (const s of SIGNS) for (let i = 0; i < 5; i++) {
    const x = 100 + s * 10.6, z = 114 + 2.9 * i;
    const pilgrim = stage.actor('pilgrim_herodian', [x, y, z], [100, 120], wet ? 'cheer' : 'idle');
    tintActorGarment(stage, pilgrim, DEFENDER_TUNICS[(i + (s > 0 ? 3 : 0)) % DEFENDER_TUNICS.length]!);
    const jar = waterJar();
    jar.scale.setScalar(.75);
    if (wet) jar.add(new THREE.Mesh(new THREE.CylinderGeometry(.061, .061, .014, 16).translate(0, .484, 0), standard(0x389bc4, .18, .1)));
    const handle = new THREE.Group();
    jar.position.set(-.098, -.285, 0);
    handle.add(jar);
    const lift = handReach(pilgrim);
    stage.animate(t => {
      lift(-.31, (wet ? .78 : .21) + .055 * Math.sin(t * 2 + i), .37);
      pilgrim.head.rotation.x = wet ? -.2 : .24;
    });
    carry(stage, pilgrim, handle);
  }
}

function nakdimonPrayer(stage: Staging) {
  const man = elder(stage, [95, NASHIM_FLOOR, 14], [28, 0], nakdimonLabel);
  const shawl = new PropModel();
  shawl.oval('flour', [.276, .075, .175], [0, .54, 0]);
  shawl.box('flour', [.49, .63, .04], [0, .22, -.15]);
  for (const s of SIGNS) {
    shawl.box('flour', [.135, .72, .044], [s * .21, .19, .151]);
    for (const h of [-.13, -.09]) shawl.box('techeiles', [.136, .018, .047], [s * .21, h, .151]);
    for (let i = -2; i <= 2; i++) shawl.rod('flour', [s * .21 + i * .025, -.17, .15], [s * .21 + i * .025, -.25, .16], .004);
  }
  stage.grip(shawl.finish('White prayer mantle'), man.torso);
  stage.animate(t => {
    man.head.rotation.x = .37 + .025 * Math.sin(t);
    man.torso.rotation.x = .12;
    man.leftArm.rotation.x = man.rightArm.rotation.x = -.66 + .045 * Math.sin(t);
    man.leftForearm.rotation.x = man.rightForearm.rotation.x = -1.27;
  });
  // Soften sky-direction light shaft westward so it never reads as a crown halo.
  radiance(stage, [89, NASHIM_FLOOR + 8.0, 14], 6.5, 8.5, .14);
  for (const [px, pz] of [[104, 18.5], [107, 10.2], [101, 21.0]] as const) {
    const bystander = stage.actor('pilgrim_herodian', [px, NASHIM_FLOOR, pz], [95, 14], 'daven');
    tintActorGarment(stage, bystander, DEFENDER_TUNICS[Math.abs(px + Math.round(pz)) % DEFENDER_TUNICS.length]!);
  }
}

// Wave 11. World anchors use amos, local prop and particle coordinates use metres.
function movingInstances(stage: Staging, at: Vec3, name: string, count: number, geometry: THREE.BufferGeometry,
  material: THREE.Material, place: (pose: THREE.Object3D, i: number, t: number) => void) {
  const batch = stage.put(new THREE.InstancedMesh(geometry, material, count), at);
  batch.name = name;
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose = new THREE.Object3D();
  stage.animate((_, t) => {
    for (let i = 0; i < count; i++) {
      place(pose, i, t);
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
    }
    batch.instanceMatrix.needsUpdate = true;
  });
}

function airTint(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false });
}

function omerHarvest(stage: Staging) {
  // Nachal Kidron barley field outside Har HaBayis & Jerusalem (FESTIVAL_SITES.field = [524, -130.2, 25]).
  const [fx, , fz] = FESTIVAL_SITES.bayis_sheni.field;
  const fieldGroundY = drawnY;
  const y = fieldGroundY(fx, fz);
  const plot = new PropModel();
  plot.box('earth', [4.6, .08, 1.8], [0, .02, 0]);
  for (let i = -4; i <= 4; i++) plot.rod('bark', [-2.3, .06, i * .19], [2.3, .06, i * .19], .035);
  stage.put(plot.finish('Furrows'), [fx, y, fz]);
  const stalk = new PropModel();
  stalk.rod('ochre', [0, 0, 0], [0, .66, 0], .008, .005);
  for (const s of SIGNS) {
    stalk.rod('ochre', [0, .26, 0], [s * .09, .49, 0], .014, .001);
    for (let i = 0; i < 5; i++) {
      const h = .53 + i * .029;
      stalk.rod('ochre', [0, h, 0], [s * .024, h + .046, 0], .014, .006);
      stalk.rod('ochre', [s * .024, h + .046, 0], [s * .046, h + .16, 0], .003, .001);
    }
  }
  const ear = stalk.finish('Barley').children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  ear.material.color.setHex(0xe6b94e);
  movingInstances(stage, [fx, y, fz], 'Ripening barley', 288, ear.geometry, ear.material, (p, i, t) => {
    p.position.set((i % 32 - 15.5) * .14 + .03 * Math.sin(i), .08, (Math.floor(i / 32) - 4) * .18);
    p.rotation.set(.07 * Math.cos(i + t), i * 2.4, .14 * Math.sin(t * 2 + i * .18));
    p.scale.setScalar(.94 + .14 * Math.sin(i * 7));
  });
  // Grouped harvested barley sheaves (krichos) resting at the field edge.
  const sheaves = new PropModel();
  for (let i = -1; i <= 1; i++) {
    sheaves.rod('ochre', [i * .55, .14, -.28], [i * .55, .14, .34], .085, .055);
    sheaves.add('cord', new THREE.TorusGeometry(.082, .012, 5, 12).translate(i * .55, .14, .03));
  }
  stage.put(sheaves.finish('Harvested barley sheaves'), [fx - 3.6, fieldGroundY(fx - 3.6, fz + 2.8), fz + 2.8], 0.35);

  const tool = new PropModel();
  tool.rod('cedar', [0, -.1, 0], [0, .14, 0], .022);
  tool.add('bronze', new THREE.TorusGeometry(.16, .019, 6, 22, Math.PI * 1.22)
    .scale(1, 1, .35).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, .30, 0));
  const sickle = tool.finish('Bronze sickle');
  const basket = wickerBasket(true);
  basket.scale.setScalar(.4);
  const grain = new PropModel();
  grain.oval('figGold', [.44, .14, .44], [0, .54, 0]);
  basket.add(grain.finish('Fresh cut barley'));
  basket.children.forEach(mesh => { mesh.position.y = -1.60 * .4; });
  for (const i of [-1, 0, 1]) {
    const x = fx + i * 3, z = fz + 2.1;
    const man = stage.actor('pilgrim_herodian', [x, fieldGroundY(x, z), z], [x, fz], 'idle');
    tintActorGarment(stage, man, DEFENDER_TUNICS[(i + 2) % DEFENDER_TUNICS.length]!);
    carry(stage, man, sickle.clone());
    carry(stage, man, basket.clone(), true);
    stage.animate(t => {
      man.torso.rotation.x = .42 + .22 * Math.sin(t * 2 + i);
      man.rightArm.rotation.x = -.43 + .38 * Math.cos(t * 2 + i);
      man.leftArm.rotation.z = .43;
    });
  }
  const torch = shoevahTorch(), flames: FlameSource[] = [];
  for (const s of SIGNS) for (const dz of [-2.2, 2.2]) {
    const x = fx + s * 5.8, z = fz + dz;
    const ty = fieldGroundY(x, z);
    const man = stage.actor('pilgrim_herodian', [x, ty, z], [fx, fz], 'idle');
    stage.animate(() => { man.rightArm.rotation.x = -1.95; });
    flames.push(holdTorch(stage, man, torch));
    radiance(stage, [x, ty + 4.4, z], 1.25, 1.4, .45);
  }
  flameField(stage, flames);
  // Crowd of town elders and onlookers answering "Hin!" around the night field.
  for (let i = 0; i < 6; i++) {
    const x = fx - 4.5 + 1.8 * i, z = fz - 3.2;
    stage.actor('pilgrim_herodian', [x, fieldGroundY(x, z), z], [fx, fz + 1], 'cheer',
      i === 2 ? { en: 'Hin!', he: 'הין!' } : undefined);
  }
  const bystanders: CrowdSpot[] = [];
  for (let i = 0; i < 18; i++) {
    const a = lerp(-0.8, Math.PI + 0.8, i / 17);
    const r = i % 2 ? 9.5 : 12.0;
    const bx = fx + Math.cos(a) * r, bz = fz + Math.sin(a) * r * 0.65;
    bystanders.push({ at: [bx, fieldGroundY(bx, bz), bz], yaw: facing(bx, bz, fx, fz), variant: i % 3, scale: 0.96 });
  }
  crowd(stage, 'herodian', bystanders, false, true);
}

// Both palms follow the rim in torso space.
function offeringGrip(stage: Staging, man: DetailedHumanRig, dish: THREE.Group, radius: number) {
  stage.grip(dish, man.torso);
  const left = handReach(man, true), right = handReach(man);
  return (x: number, y: number, z: number) => {
    dish.position.set(x, y, z);
    left(x + radius, y, z);
    right(x - radius, y, z);
  };
}

function omerSieves(stage: Staging) {
  const p = new PropModel();
  p.box('cedar', [5.6, .08, 1.05], [0, .78, 0]);
  for (const s of SIGNS) for (const k of SIGNS)
    p.rod('cedar', [s * 2.4, 0, k * .48], [s * 2.4, .75, k * .28], .06);
  const makeSieve = (step: number) => {
    const rim = new PropModel();
    turned(rim, 'endgrain', [[.145, 0], [.16, 0], [.16, .065], [.145, .065], [.145, 0]]);
    for (let x = -0.14; x <= 0.1401; x += step) {
      const z = Math.sqrt(Math.max(0, .146 ** 2 - x ** 2));
      rim.rod('relief', [x, .01, -z], [x, .01, z], .0018);
      rim.rod('relief', [-z, .012, x], [z, .012, x], .0018);
    }
    return rim.finish('Brass mesh sieve');
  };
  const coarseSieve = makeSieve(.024);
  const fineSieve = makeSieve(.009);
  const table = p.finish('Cedar sifting trestle');
  for (let i = 0; i < 10; i++) {
    const rest = (i < 5 ? coarseSieve : fineSieve).clone();
    rest.position.set((i - 4.5) * .36, .82, .28);
    table.add(rest);
  }
  const pan = new PropModel();
  turned(pan, 'bronze', [[.17, 0], [.19, 0], [.2, .08], [.19, .08], [.17, 0]]);
  pan.rod('cedar', [0, .05, -.19], [0, .05, -.48], .023);
  for (let i = -7; i <= 7; i++) {
    const x = i * .023, z = Math.sqrt(.175 ** 2 - x ** 2);
    pan.box('bronze', [.017, .009, 2 * z], [x, .01, 0]);
    pan.box('bronze', [2 * z, .009, .017], [0, .02, x]);
  }
  const avuv = pan.finish('Perforated avuv'), bowl = basin('gold', 'flour');
  avuv.position.set(-2.35, .82, .12);
  bowl.position.set(2.35, .82, .12);
  bowl.scale.setScalar(1.6);
  // Central stone hand-mill, fire brazier, and parching barley patch beside the sifting trestle.
  const mill = new PropModel();
  turned(mill, 'stoneWarm', [[0, 0], [.24, 0], [.24, .18], [0, .18]]);
  turned(mill, 'stonePale', [[0, .18], [.21, .18], [.21, .28], [0, .28]]);
  mill.rod('cedar', [.12, .28, 0], [.12, .44, 0], .018);
  stage.put(mill.finish('Stone hand-mill'), [-38.8, AZARAH_FLOOR, 34]);
  const brazier = new PropModel();
  brazier.add('stone', new THREE.CylinderGeometry(.32, .38, .36, 12).translate(0, .18, 0));
  brazier.add('char', new THREE.CylinderGeometry(.25, .26, .04, 12).translate(0, .37, 0));
  brazier.oval('figGold', [.22, .035, .22], [0, .40, 0]);
  stage.put(brazier.finish('Parching fire brazier'), [-29.0, AZARAH_FLOOR, 34]);
  embers(stage, [{ at: [-29.0, AZARAH_FLOOR + 0.9, 34], radius: 0.48 }], () => 0.65);

  table.add(avuv, bowl);
  stage.put(table, [-34, AZARAH_FLOOR, 34]);
  // One central golden issaron cup receiving the twice-sifted fine barley flour.
  const centralCup = basin('gold', 'flour');
  centralCup.position.set(0, .82, .48 - 1.45 * AMAH);
  table.add(centralCup);
  for (const i of [-1, 0, 1]) {
    const x = -34 + 3 * i;
    const man = stage.actor('kohen_white', [x, AZARAH_FLOOR, 32.55], [x, 34], 'idle');
    const sift = offeringGrip(stage, man, (i === 0 ? fineSieve : coarseSieve).clone(), .16);
    stage.animate(t => sift(.068 * Math.sin(t * 5 + i), .32, .48));
    movingInstances(stage, [x, AZARAH_FLOOR, 32.55], 'Flour falling into issaron', 55,
      new THREE.OctahedronGeometry(.004), airTint(0xfff4dd, .8), (p, j, t) => {
        const k = (j * .618 + t * 1.8) % 1;
        p.position.set(lerp(.058 * Math.sin(j + t), -3 * i * AMAH * 0.4, k), 1.17 - k * .23, .48 + .065 * Math.cos(j));
      });
  }
}

function omerWave(stage: Staging, bread: boolean) {
  // Both Omer & Shtei HaLechem tenufah waving occur east of the Mizbeach facing west (Menachos 5:6, Temidin 7:12).
  const x = 6, z = bread ? 18 : 14;
  const man = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-13, 0], 'tenufah');
  const p = new PropModel();
  const lambs: THREE.Group[] = [];
  if (bread) {
    p.box('gold', [.56, .032, .36], [0, 0, 0]);
    const lamb = pesachLamb(false);
    for (const s of SIGNS) {
      p.box('bread', [.22, .085, .30], [s * .13, .055, 0]);
      p.oval('bread', [.11, .050, .15], [s * .13, .092, 0]);
      for (const a of SIGNS) for (const b of SIGNS)
        p.rod('bread', [s * .13 + a * .085, .075, b * .125], [s * .13 + a * .10, .165, b * .145], .028, .012);
      const liveLamb = lamb.clone();
      stage.put(liveLamb, [x + 2.1 * s, AZARAH_FLOOR, z + .5], -1.9);
      lambs.push(liveLamb);
    }
  } else {
    turned(p, 'gold', [[0, 0], [.14, 0], [.25, .09], [.24, .105], [.13, .035], [0, .035]]);
    p.oval('flour', [.224, .076, .224], [0, .082, 0]);
    p.oval('figGold', [.075, .012, .06], [0, .153, 0]);
    for (let i = 0; i < 8; i++) p.oval('linen', [.014, .016, .014], [.106 * Math.cos(i), .15, .106 * Math.sin(i)]);
    stage.put(pesachLamb(false), [x - 2.1, AZARAH_FLOOR, z + 0.4], -1.65);
  }
  const wave = offeringGrip(stage, man, p.finish(bread ? 'Shtei HaLechem' : 'Omer offering'), bread ? .28 : .23);
  stage.animate((_, t) => {
    const phase = t % 6;
    const lift = Math.sin(Math.max(0, phase - 3) * Math.PI / 3) ** 2;
    wave(0, .32 + .24 * lift, .28 + .16 * Math.sin(Math.min(3, phase) * Math.PI / 3) ** 2);
    lambs.forEach(l => { l.position.y = AZARAH_FLOOR * AMAH + lift * 0.08; });
  });
  radiance(stage, [x, AZARAH_FLOOR + 2.9, z - 1], 1.3, .9, .26);
  for (let i = 0; i < (bread ? 4 : 3); i++) {
    stage.actor('kohen_white', [x + (i - (bread ? 1.5 : 1)) * 1.95, AZARAH_FLOOR, z + 2.8], [x, z], bread ? 'speak_joy' : 'idle');
  }
}

function blessingRain(stage: Staging, courtyard: boolean) {
  const at: Vec3 = courtyard ? [-13, AZARAH_FLOOR, 0] : [85, HAR_HABAYIS_FLOOR, 112];
  const span = courtyard ? 24 : 30, height = courtyard ? 14 : 12;
  const mat = airTint(0xd4edff, .58);
  movingInstances(stage, at, 'Silver rain', courtyard ? 1050 : 620,
    new THREE.CylinderGeometry(.005, .002, .26, 4), mat, (p, i, t) => {
      const phase = courtyard ? 0 : ease((t - 2.5) / 3.0);
      const fury = courtyard ? 0 : Math.sin(Math.min(Math.PI, Math.max(0, t - 2.0) * Math.PI / 4.0));
      const lean = lerp(.08, .34, courtyard ? 1 : fury);
      const y = height * (1 - (i * .618034 + t * 8 / height) % 1);
      p.position.set(span * ((i * .75488) % 1 - .5) + (height / 2 - y) * lean, y, span * ((i * .41421) % 1 - .5));
      p.rotation.z = Math.atan(lean);
      p.scale.set(1, lerp(.55, 1.45, courtyard ? 1 : lerp(.25, 1.0, phase + fury * 0.4)), 1);
    });
}

function renewedHearth(stage: Staging, allThree = false) {
  const sites: readonly Vec3[] = allThree
    ? [[-11, 24.85, 6.6], [-21, 24.85, 8], [-20, 24.85, -7.4]]
    : [[-11, 24.85, 4.9]];
  const flames: FlameSource[] = [];
  for (const spot of sites) {
    for (let i = 0; i < (allThree ? 14 : 20); i++) {
      const r = .29 * Math.sqrt(i);
      const base = world(spot);
      base.x += r * Math.cos(i * 2.4);
      base.z += r * Math.sin(i * 2.4);
      flames.push({ size: 8.5 - 2.8 * r, at: out => out.copy(base) });
    }
    radiance(stage, [spot[0], spot[1] + 2.15, spot[2]], 3.8, 3.2, .72);
  }
  flameField(stage, flames);
}

function altarMiracle(stage: Staging, rain: boolean) {
  stage.host.replaceFixed?.('Bayis Sheni', 'silver--1', 'silver-1');
  for (const z of [-6.5, -2.2, 2.2, 6.5]) {
    const man = stage.actor('kohen_white', [8, AZARAH_FLOOR, z], [-13, 0], 'idle');
    stage.animate(t => { man.head.rotation.x = (rain ? -.32 : -.68) + .04 * Math.sin(t + z * 0.2); });
  }
  if (rain) {
    blessingRain(stage, true);
    renewedHearth(stage, true);
    return;
  }
  const base: Vec3 = [-11, 24.9, 6.6], height = (80 - base[1]) * AMAH;
  const column = veil(stage, 'Straight smoke', 42, 0xfff8e6, THREE.NormalBlending, base, THREE.FrontSide);
  stage.animate(t => {
    for (let i = 0; i < 42; i++) {
      const h = (i / 42 + t * .085) % 1;
      const sway = 0.55 * Math.pow(h, 1.4) * Math.sin(t * 0.9);
      column.set(i, sway, h * height, 0, .92 + .18 * h, 1.25, .42 * ease((1 - h) * 6));
    }
  });
  movingInstances(stage, base, 'Crosswind', 70, new THREE.CylinderGeometry(.009, .002, 2, 4),
    airTint(0xe5f6ff, .29), (p, i, t) => {
      const x = 21 * ((i * .618 + t * .42) % 1 - .5);
      p.rotation.z = -1.49;
      p.position.set(x, 1 + 8 * ((i * .75488) % 1) + .08 * x, 4 * Math.sin(i));
    });
}

function spaciousBowing(stage: Staging) {
  const ringGeo = new THREE.RingGeometry(1.15, 1.22, 48).rotateX(-Math.PI / 2);
  const ringMat = airTint(0xffda75, .52);
  for (let i = 0; i < 18; i++) {
    const row = Math.floor(i / 6) - 1, col = i % 6 - 2.5;
    const man = stage.actor('pilgrim_herodian', [68 + row * 1.6, NASHIM_FLOOR, 10 + col * 1.45], [0, 10 + col * 1.45], 'idle');
    const halo = stage.put(new THREE.Mesh(ringGeo, ringMat), [68, NASHIM_FLOOR + .02, 10]);
    stage.animate((_, t) => {
      const cycle = .5 - .5 * Math.cos(t * TAU / 10);
      const space = ease(cycle / .5), bow = ease((cycle - .34) / .52);
      man.root.position.x = (68 + row * lerp(1.6, 8.6, space)) * AMAH;
      man.root.position.z = (10 + col * lerp(1.45, 5.2, space)) * AMAH;
      halo.position.x = man.root.position.x - 0.25;
      halo.position.z = man.root.position.z;
      applyProstrationPose(man, bow);
    });
  }
  stage.animate((_, t) => {
    const cycle = .5 - .5 * Math.cos(t * TAU / 10);
    ringMat.opacity = ease((cycle - .34) / .52) * .62;
  });
}

function spotlessTables(stage: Staging) {
  // Station Kohanim directly beside the real architectural BEIS_HAMITBACHAYIM marble tables (z = -34).
  stage.host.replaceFixed?.('Bayis Sheni', 'service-1');
  const realXs = [-9.9, -7.7, -1.5, 0.7] as const;
  realXs.forEach((tx, idx) => {
    const side = idx % 2 ? 1 : -1;
    stage.put(basin(idx % 2 ? 'silver' : 'bronze'), [tx, AZARAH_FLOOR + 1.56, -34]);
    stage.put(basin('marble', 'water'), [tx + 0.45 * side, AZARAH_FLOOR + 1.56, -34]);
    const man = stage.actor('kohen_white', [tx, AZARAH_FLOOR, -34 + side * 2.2], [tx, -34], 'idle');
    stage.animate(t => { man.head.rotation.x = .42; man.head.rotation.y = .32 * Math.sin(t + idx); });
  });
  westernSun(stage, [-4.5, AZARAH_FLOOR, -34], 8);
}

const choniName = { en: 'Choni HaMe’agel', he: 'חוני המעגל' };

function bullBody(): { group: THREE.Group; head: THREE.Group; legs: THREE.Group[] } {
  const res = heiferBody();
  res.group.name = 'Thanksgiving bull';
  res.group.scale.set(1.16, 1.16, 1.16);
  const halter = new PropModel();
  halter.add('cord', new THREE.TorusGeometry(.16, .016, 6, 18).rotateX(Math.PI / 2).translate(0, -.12, .26));
  halter.rod('cord', [.16, -.12, .26], [.22, -.24, -.04], .014);
  halter.rod('cord', [-.16, -.12, .26], [-.22, -.24, -.04], .014);
  res.head.add(halter.finish('Braided cord halter'));
  res.group.traverse(child => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial
      && child.material.color.getHex() === finishes.hide[0]) {
      child.material.color.setHex(0x6b4328);
    }
  });
  return res;
}

function choniPrayer(stage: Staging, mode: 'dry' | 'circle' | 'rain') {
  const y = HAR_HABAYIS_FLOOR, wet = mode === 'rain';
  const choni = elder(stage, [85, y, 112], [-124, 0], choniName);
  stage.animate(t => {
    choni.head.rotation.x = -.46 + .04 * Math.sin(t);
    if (mode !== 'circle') {
      choni.leftArm.rotation.x = choni.rightArm.rotation.x = -1.75 + .1 * Math.sin(t);
      choni.leftForearm.rotation.x = choni.rightForearm.rotation.x = -.61;
    }
  });
  if (mode !== 'dry') {
    const chalkMat = standard(0xf0ead8, 0.96, 0);
    chalkMat.polygonOffset = true;
    chalkMat.polygonOffsetFactor = -2;
    const chalkRing = stage.put(new THREE.Mesh(new THREE.RingGeometry(1.52 * AMAH, 1.66 * AMAH, 80, 1, 0, TAU).rotateX(-Math.PI / 2),
      chalkMat), [85, y + .022, 112]);
    // Keep tapered cedar staff in Choni's hand throughout both circle drawing and rain scenes.
    const staff = new PropModel();
    staff.rod('cedar', [0, 0, 0], [0, 1.64, 0], .025, .018);
    const stick = stage.grip(staff.finish('Cedar staff'), choni.root);
    stick.position.set(-.29, 0, .36);
    const reach = handReach(choni);
    stage.animate((_, time) => {
      const draw = mode === 'circle' ? ease(time / 3.0) : 1;
      chalkRing.geometry.setDrawRange(0, Math.floor(80 * 6 * draw));
      if (mode === 'circle') reach(-.29, .22 + (0.82 - choni.torso.position.y), .36);
    });
    if (wet) {
      blessingRain(stage, false);
      const poolRadii = [1.25, 2.35, 3.05] as const;
      movingInstances(stage, [85, y + .018, 112], 'Rain pools', 13, new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
        airTint(0x96c5df, .54), (p, i, t) => {
          const r = poolRadii[i % 3]!, size = .42 * ease((t - 1.2) / 3.5) * (1 + .06 * Math.sin(i + t * 2.5));
          p.position.set(r * Math.cos(i * 2.4), 0, r * Math.sin(i * 2.4));
          p.scale.set(size, 1, size * .64);
        });
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8;
    const man = stage.host.place('pilgrim_herodian', 85 + 4 * Math.cos(a), 112 + 4 * Math.sin(a), 85, 112,
      wet ? 'cheer' : mode === 'dry' ? 'pray_arms_up' : 'idle', { fixedY: y, elder: i % 3 === 0 });
    if (mode !== 'circle') stage.animate(t => { man.head.rotation.x = -.54 + .08 * Math.sin(t + i); });
  }
}

function choniThanks(stage: Staging) {
  // Bull of thanksgiving (par hoda'ah) brought to the Ezras Kohanim / Ezras Yisrael border (Ta'anis 23a).
  stage.host.replaceFixed?.('Bayis Sheni before Herod', 'silver--1', 'silver-1');
  const { group, head } = bullBody();
  stage.put(group, [6.4, AZARAH_FLOOR, 0], -Math.PI / 2);
  stage.animate(t => { head.rotation.x = .07 * Math.sin(t); });

  // Choni stands behind the bull facing west, leaning both hands onto its crown (semichah).
  const choni = elder(stage, [7.9, AZARAH_FLOOR, 0.25], [-124, 0], choniName, false);
  stage.animate(t => {
    choni.torso.rotation.x = .24 + .03 * Math.sin(t);
    choni.head.rotation.x = -.08;
    choni.leftArm.rotation.set(-1.12, 0, .14);
    choni.rightArm.rotation.set(-1.12, 0, -.14);
    choni.leftForearm.rotation.x = choni.rightForearm.rotation.x = -.32;
  });

  // Messenger of Shimon ben Shetach delivers the letter from Ezras Yisrael.
  const messenger = elder(stage, [15.8, YISRAEL_FLOOR, -1.8], [7.9, 0.25],
    { en: 'Messenger of Shimon ben Shetach', he: 'שליח שמעון בן שטח' }, true);
  tintActorGarment(stage, messenger, 0xcab99f);
  const letter = new PropModel();
  letter.box('parchment', [.22, .16, .008], [0, .02, 0]);
  letter.rod('parchment', [-.11, .02, 0], [.11, .02, 0], .014);
  stage.grip(letter.finish('Letter from Shimon ben Shetach'), messenger.handHold);

  // Ten crowd pilgrims standing reverently inside Ezras Yisrael behind the messenger.
  for (let i = 0; i < 10; i++) {
    const px = 17.6 + (i % 2) * 2.4 + Math.sin(i) * 0.4;
    const pz = -8.2 + Math.floor(i / 2) * 4.1;
    stage.actor('pilgrim_herodian', [px, YISRAEL_FLOOR, pz], [6.4, 0], 'idle');
  }
  const sunRays = new PropModel();
  for (let i = -2; i <= 2; i++) sunRays.rod('gold', [i * .55, 0, i * 1.45], [-9, 8, i * .46], i % 2 ? .42 : .92, .09);
  const sunGroup = stage.put(sunRays.finish('Breaking western sunlight'), [8, AZARAH_FLOOR, 0]);
  const sunMats = (sunGroup.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]).map(mesh => {
    mesh.material.dispose();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffdb82, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    mesh.material = mat;
    return mat;
  });
  stage.animate((_, t) => {
    const shine = ease((t - 1.0) / 4.0);
    sunMats.forEach(mat => { mat.opacity = .085 * shine; });
  });
}

function altarBlock(p: PropModel, x: number, y: number, z: number, index: number, weathered = true) {
  const shape = new THREE.BoxGeometry(.48, .28, .38, 3, 2, 3);
  const points = shape.attributes.position;
  // Perturb by coordinate so coincident vertices on adjacent faces stay together.
  for (let i = 0; i < points.count; i++) {
    const a = points.getX(i), b = points.getY(i), c = points.getZ(i);
    const chip = .016 * Math.sin(53 * a + 27 * b + 38 * c + index);
    points.setXYZ(i, a + chip, b + .5 * chip, c - chip);
  }
  shape.computeVertexNormals();
  p.add(weathered ? (index % 2 ? 'stoneWarm' : 'earth') : (index % 2 ? 'stonePale' : 'stone'), shape.translate(x, y + .14, z));
}

const EZRA_ALTAR_STAFF = [
  'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2',
  'wash-east', 'wash-south', 'service--1', 'service-1',
  'silver--1', 'silver-1', 'entry--1', 'entry-1',
  'blessing--1', 'blessing-1',
  'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
  'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
] as const;

const EZRA_DEFILED_ALTAR_FIRE = [
  'altar-fire', 'era-altar hearth-core', 'altar-smoke-pillar',
] as const;

function stoneCouncil(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...EZRA_ALTAR_STAFF, ...EZRA_DEFILED_ALTAR_FIRE);
  const cx = -33, cz = -40;
  const stones = new PropModel();
  stones.box('linen', [1.86, .018, 1.16], [0, .009, 0]);
  for (let i = -17; i <= 17; i++) for (const s of SIGNS)
    stones.rod('cord', [i * .052, .01, .56 * s], [i * .052, .01, .66 * s], .006);
  for (let i = 0; i < 5; i++) altarBlock(stones, (i % 3 - (i < 3 ? 1 : .5)) * .54, .02, i < 3 ? -.23 : .23, i, true);
  stage.put(stones.finish('Dismantled altar stones on linen'), [cx, AZARAH_FLOOR, cz]);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    const at: Vec3 = [cx + 3.5 * Math.cos(a), AZARAH_FLOOR, cz + 3.0 * Math.sin(a)];
    const man = stage.host.place('kohen_white', at[0], at[2], cx, cz, 'idle',
      { fixedY: AZARAH_FLOOR, elder: i < 2, label: i === 0 ? { en: 'Defiled Altar Stones', he: 'אבני המזבח הפסולות' } : undefined });
    stage.animate(t => {
      const speak = Math.max(0, Math.cos(t * .56 - a)) ** 8;
      man.head.rotation.x = .47 - .37 * speak;
      man.rightForearm.rotation.x = -.32 - .89 * speak;
    });
  }
}

function stoneStorage(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...EZRA_ALTAR_STAFF, ...EZRA_DEFILED_ALTAR_FIRE);
  // Vaulted limestone NE chamber alcove backdrop around [-72, AZARAH_FLOOR, -52], open south and east.
  const alcove = new PropModel();
  alcove.box('stone', [5.6, 4.4, .45], [0, 2.2, -2.0]);
  alcove.box('stone', [.45, 4.4, 3.8], [-2.58, 2.2, -.3]);
  alcove.box('stoneWarm', [5.6, .42, 4.1], [0, 4.6, -.15]);
  stage.put(alcove.finish('Beis HaMoked NE chamber alcove'), [-72, AZARAH_FLOOR, -52]);

  const stack = new PropModel();
  for (let i = 0; i < 8; i++) altarBlock(stack, (i % 4 - 1.5) * .51, Math.floor(i / 4) * .29, -.58, i, true);
  stack.box('linen', [2.09, .023, .44], [0, .59, -.58]);
  stack.box('linen', [2.09, .19, .018], [0, .5, -.36]);
  stack.box('cedar', [2.65, .09, .08], [0, .82, -.93]);
  for (const s of SIGNS) stack.box('cedar', [.09, .9, .09], [1.2 * s, .45, -.93]);
  stage.put(stack.finish('Covered genizah'), [-72, AZARAH_FLOOR, -52]);
  for (const s of SIGNS) {
    const x = -72 + s * 1.95;
    const p = new PropModel();
    altarBlock(p, 0, 0, 0, s, true);
    const support = new PropModel();
    altarBlock(support, 0, 0, 0, 0, true);
    stage.put(support.finish('Lower course'), [x, AZARAH_FLOOR, -51]);
    const block = stage.put(p.finish('Stone carried in pairs'), [x, AZARAH_FLOOR, -51]);
    const pair = SIGNS.map(k => {
      const man = stage.actor('kohen_white', [x + k * 1.68, AZARAH_FLOOR, -51], [x, -51], 'idle');
      return { man, left: handReach(man, true), right: handReach(man) };
    });
    stage.animate((_, t) => {
      const down = ease((t - 0.8) / 5.7);
      const release = ease((t - 7.5) / 3.0);
      block.position.y = AZARAH_FLOOR * AMAH + lerp(.94, .30, down);
      for (const { man, left, right } of pair) {
        const squat = down * (1 - release);
        const bend = Math.min(0.60, squat * 0.65);
        man.torso.rotation.x = bend;
        man.torso.position.y = 0.82 - squat * 0.18;
        man.leftLeg.rotation.x = man.rightLeg.rotation.x = -squat * 0.35;
        const dy = block.position.y - man.root.position.y + .12 - man.torso.position.y;
        const dz = 1.68 * AMAH - .24;
        const h = lerp(dy * Math.cos(bend) + dz * Math.sin(bend), .18, release);
        const reach = lerp(dz * Math.cos(bend) - dy * Math.sin(bend), .22, release);
        left(.14, h, reach);
        right(-.14, h, reach);
      }
    });
  }
}

function wholeStones(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...EZRA_ALTAR_STAFF, ...EZRA_DEFILED_ALTAR_FIRE);
  const cx = 5.2, cz = 20;
  const sled = new PropModel();
  for (const s of SIGNS) sled.box('cedar', [2.76, .12, .14], [0, .06, s * .39]);
  for (let i = -5; i <= 5; i++) sled.box('endgrain', [.22, .055, 1.1], [i * .24, .148, 0]);
  for (let i = 0; i < 10; i++) altarBlock(sled, (i % 5 - 2) * .5, .175, i < 5 ? -.26 : .26, i + 20, false);
  stage.put(sled.finish('Whole fieldstones on timber sled'), [cx, AZARAH_FLOOR, cz]);
  const ruler = new PropModel();
  ruler.rod('cedar', [-.42, 0, 0], [.42, 0, 0], .018);
  for (let i = -4; i <= 4; i++) ruler.rod('cord', [i * .1, 0, 0], [i * .1 + .009, 0, 0], .02);
  const rod = ruler.finish('Wooden measuring rod');
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5;
    const at: Vec3 = [i === 0 ? 9.0 : cx + 4 * Math.cos(a), AZARAH_FLOOR, cz + 2.65 * Math.sin(a)];
    const man = stage.host.place('kohen_white', at[0], at[2], cx, cz, 'idle',
      { fixedY: AZARAH_FLOOR, elder: i < 2, label: i === 0 ? { en: 'Whole Stones (No Iron)', he: 'אבנים שלמות בלא ברזל' } : undefined });
    carry(stage, man, rod.clone());
    stage.animate(t => {
      man.head.rotation.x = .52;
      man.rightArm.rotation.x = -.63 + .14 * Math.sin(t + i);
      man.leftArm.rotation.x = -.58 - .10 * Math.sin(t + i);
    });
  }
}

function whitewashTamid(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni before Herod', ...EZRA_ALTAR_STAFF);
  renewedHearth(stage, false);
  // Stone lime trough seated beside the east Sovev face.
  const trough = new PropModel();
  trough.box('stone', [.86, .28, .54], [0, .14, 0]);
  trough.box('flour', [.72, .08, .40], [0, .26, 0]);
  stage.put(trough.finish('Lime-wash stone trough'), [5.4, AZARAH_FLOOR, 13.6]);
  // Translucent wet whitewash patch freshly laid across the east Sovev face.
  const washMat = standard(0xf5eedb, 0.90, 0);
  washMat.transparent = true;
  washMat.opacity = 0.72;
  const patch = stage.put(new THREE.Mesh(new THREE.BoxGeometry(.02, 1.4, 2.2), washMat), [2.16, AZARAH_FLOOR + 2.2, 13.6]);
  patch.name = 'Fresh lime whitewash patch';

  const brush = new PropModel();
  brush.rod('cedar', [0, 0, -.68], [0, 0, .92], .022);
  brush.box('flour', [.36, .16, .105], [0, 0, .92]);
  for (let i = -4; i <= 4; i++) brush.box('linen', [.027, .195, .11], [i * .038, 0, .92]);
  const pole = brush.finish('Linen lime-wash pole');
  for (const z of [12.7, 14.6]) {
    const man = stage.actor('kohen_white', [6, AZARAH_FLOOR, z], [3, z], 'idle',
      z < 13 ? { en: 'Linen Cloth (No Iron Trowel)', he: 'מפה לסיוד המזבח' } : undefined);
    const handle = stage.grip(pole.clone(), man.root);
    const rightR = handReach(man, false);
    const leftR = handReach(man, true);
    stage.animate(t => {
      const h = .40 + .16 * Math.sin(t * 2 + z);
      handle.position.set(0, man.torso.position.y + h, .49);
      rightR(-.12, h, .49);
      leftR(.12, h - .08, .22);
    });
  }
  trumpetPair(stage, [[6.2, AZARAH_FLOOR, 18.2], [6.2, AZARAH_FLOOR, 20.6]], [-13, 0]);
}

// Wave 12 — scene anchors use amos, hand props and display details use metres.
function label(en: string, he: string): BilingualText { return { en, he }; }
const healedCitizen = label('Healed Citizen', 'המיטהר');

function cedarStand(p: PropModel, width: number, depth: number, h = .82) {
  p.box('cedar', [width, .08, depth], [0, h - .04, 0]);
  for (const s of SIGNS) {
    p.box('endgrain', [width, .025, .018], [0, h - .04, s * depth / 2]);
    for (const t of SIGNS) {
      const x = s * (width / 2 - .075), z = t * (depth / 2 - .075);
      p.rod('cedar', [x, 0, z], [x, h - .08, z], .045, .063);
      for (const y of [.07, h - .14]) p.oval('endgrain', [.075, .04, .075], [x, y, z]);
    }
  }
}

function rim(p: PropModel, finish: Finish, x: number, y: number, z: number, radius: number, tube = .009) {
  p.add(finish, new THREE.TorusGeometry(radius, tube, 5, 24).rotateX(Math.PI / 2).translate(x, y, z));
}

// Realistic ~0.4 L golden log vessel for stand placement.
function goldenLog(): THREE.Group {
  const p = new PropModel();
  p.oval('gold', [.052, .072, .052], [0, .062, 0]);
  p.rod('gold', [0, .11, 0], [0, .16, 0], .024, .015);
  rim(p, 'gold', 0, .16, 0, .021, .006);
  p.add('gold', new THREE.TorusGeometry(.032, .006, 6, 16).translate(.044, .10, 0));
  return p.finish('Golden log of oil');
}

function metzoraChamberExit(stage: Staging) {
  // Start inside NW Lishkas HaMetzora'im doorway (south of bench z ∈ [-31.3, -29.7]) walking straight south onto NASHIM_FLOOR.
  const man = stage.walk('pilgrim_herodian', [48, DIR_FLOOR, -29.0], [48, NASHIM_FLOOR, -22.5], 7,
    (_x, z) => (z < -27.5 ? DIR_FLOOR : NASHIM_FLOOR), healedCitizen);
  stage.animate(t => {
    man.head.rotation.x = .06 + .04 * Math.sin(t * 1.4);
  });
  for (const s of SIGNS) {
    const guide = elder(stage, [48 + s * 3.0, NASHIM_FLOOR, -25.5], [48, -25.5], undefined, true);
    stage.animate(t => { guide.rightArm.rotation.x = -1.15 + .13 * Math.sin(t + s); });
  }
}

function metzoraFifteenSteps(stage: Staging) {
  hideStepMusicians(stage);
  const gate = SHENI.nashim.x0;
  const man = stage.walk('pilgrim_herodian', [48, NASHIM_FLOOR, -4], [gate, YISRAEL_FLOOR, 0], 10,
    (x, z) => {
      const r = Math.hypot(x - gate, z);
      if (r <= 6.05) return YISRAEL_FLOOR;
      if (r > 13.05) return NASHIM_FLOOR;
      const u = (13.05 - r) * 2;
      const k = Math.floor(u);
      return Math.max(NASHIM_FLOOR, SHENI.levels.nashim + 0.5 * (k + ease((u - k) * 3)));
    }, healedCitizen);
  stage.animate(() => { man.head.rotation.x = .22; });
  for (const s of SIGNS) {
    stage.actor('pilgrim_herodian', [gate + 14, NASHIM_FLOOR, -2 + s * 2.6], [gate, 0], 'idle');
    const levi = stage.actor('levi_choir', [36.73, 9.0, s * 5.45], [48, -4], 'idle');
    stage.animate(() => { levi.head.rotation.x = .26; });
  }
}

function metzoraNikanorRite(stage: Staging) {
  // Healed citizen stands on the Nikanor sill extending his right hand westward across the threshold.
  const man = stage.actor('pilgrim_herodian', [25.75, NIKANOR_SILL, 0], [23.75, 0], 'idle', healedCitizen);
  const priest = stage.actor('kohen_white', [23.75, YISRAEL_FLOOR, 0], [25.75, 0], 'idle');
  // Small pool of golden oil in the Kohen's left palm (Negaim 14:10); right forefinger dips, sprinkles 7x west, and anoints.
  const oil = new PropModel();
  oil.oval('gold', [.032, .004, .032], [0, .012, 0]);
  stage.grip(oil.finish('Oil in Kohen palm'), leftPalm(priest));
  stage.animate(t => {
    man.torso.rotation.x = .18;
    man.rightArm.rotation.set(-1.35, 0, -.03);
    man.rightForearm.rotation.set(-.25, 0, 0);
    priest.leftArm.rotation.set(-.44, 0, .24);
    priest.leftForearm.rotation.set(-1.12, .52, 0);
    const phase = (t * 0.9) % 2;
    const dip = phase < 0.7 ? Math.sin(phase / 0.7 * Math.PI) : 0;
    const sprinkle = phase >= 0.7 ? Math.sin((phase - 0.7) * 5.4) * 0.14 : 0;
    priest.rightArm.rotation.set(-1.05 - .28 * (1 - dip) + sprinkle, .36 * dip, -.18 * dip, 'YXZ');
    priest.rightForearm.rotation.set(-.62 - .45 * dip, 0, 0);
  });
  const stand = new PropModel();
  cedarStand(stand, .66, .48);
  stand.box('linen', [.24, .022, .18], [.16, .831, .02]);
  const vesselTable = stage.put(stand.finish('Cedar vessel stand'), [23.2, YISRAEL_FLOOR, -2.2]);
  const log = goldenLog();
  log.position.set(-.15, .82, 0);
  vesselTable.add(log);
  for (const s of SIGNS) stage.actor('kohen_white', [23.2 + s * 1.35, YISRAEL_FLOOR, -3.5], [25.75, 0], 'idle');
}

function metzoraRestoredFamily(stage: Staging) {
  stage.actor('pilgrim_herodian', [64, NASHIM_FLOOR, 18], [68, 18], 'speak_joy', healedCitizen);
  for (let i = -2; i <= 2; i++) {
    const x = 64 + 3 * Math.cos(i * .65), z = 18 + 3 * Math.sin(i * .65);
    const kin = Math.abs(i) === 1
      ? stage.actor('child_sheni', [x, NASHIM_FLOOR, z], [64, 18], 'speak_joy')
      : Math.abs(i) === 2
        ? stage.host.place('pilgrim_herodian', x, z, 64, 18, 'speak_joy', { dress: 'woman_sheni', fixedY: NASHIM_FLOOR })
        : stage.actor('pilgrim_herodian', [x, NASHIM_FLOOR, z], [64, 18], 'speak_joy');
    stage.animate(t => {
      const lift = -1.12 + .12 * Math.sin(t + i);
      kin.leftArm.rotation.set(lift, 0, .53);
      kin.rightArm.rotation.set(lift, 0, -.53);
      kin.leftForearm.rotation.x = kin.rightForearm.rotation.x = -0.6;
    });
  }
  radiance(stage, [65, NASHIM_FLOOR + 4, 18], 4, 2.4, .3);
}

const vestmentSite: Vec3 = [8, AZARAH_FLOOR, 34];
const stones = ['odem', 'pitdah', 'barekes', 'nofech', 'sapir', 'yahalom',
  'leshem', 'shevo', 'achlamah', 'tarshish', 'shoham', 'yashfeh'] as const;

function breastplateDisplay() {
  const p = new PropModel();
  // Choshen doubled pocket backing (Shemos 28:16) with folded side seam & Ephod waist-belt (cheishev).
  p.box('techeiles', [.82, .82, .056], [0, 0, 0]);
  p.box('argaman', [.84, .036, .016], [0, -.01, -.042]);
  p.box('techeiles', [1.08, .12, .032], [0, -.36, -.058]);
  p.box('gold', [1.08, .022, .034], [0, -.31, -.058]);
  // Four rows read from the viewer's right.
  stones.forEach((stone, i) => {
    const x = (1 - i % 3) * .26, y = (1.5 - Math.floor(i / 3)) * .2;
    p.box('gold', [.235, .184, .046], [x, y, .045]);
    p.add(stone, new THREE.CylinderGeometry(.074, .092, .058, 8).rotateX(Math.PI / 2)
      .scale(1.16, .89, 1).translate(x, y, .093));
  });
  for (const s of SIGNS) {
    p.box('gold', [.024, .84, .08], [.41 * s, 0, 0]);
    p.box('gold', [.84, .024, .08], [0, .41 * s, 0]);
    p.box('techeiles', [.235, .45, .04], [.36 * s, .61, -.026]);
    p.oval('gold', [.125, .092, .047], [.36 * s, .75, .02]);
    p.oval('shoham', [.108, .078, .047], [.36 * s, .75, .04]);
    // Upper and lower gold corner rings + lower techeiles cords binding Choshen to Ephod cheishev belt.
    for (const ey of [-1, 1]) {
      p.add('gold', new THREE.TorusGeometry(.032, .007, 6, 12).translate(s * .39, ey * .36, .03));
    }
    p.rod('techeiles', [s * .39, -.36, .02], [s * .48, -.36, -.052], .009);
    for (let j = 0; j < 12; j++) {
      p.add('gold', new THREE.TorusGeometry(.022, .006, 6, 12).rotateY(j % 2 ? 1 : -.45)
        .translate(s * (.36 + .056 * Math.sin(Math.PI * j / 11)), .4 + j * .025, .055));
    }
  }
  return p.finish('Choshen and Ephod');
}

function vestmentsEightGarments(stage: Staging) {
  const p = new PropModel();
  cedarStand(p, 2.75, .96);
  // 1. Folded Me'il (techeiles) with alternating techeiles, argaman & tolaas shani pomegranates and gold bells.
  for (let i = 0; i < 3; i++) {
    p.box('techeiles', [.72, .057, .56], [-.82, .85 + i * .058, .03]);
    p.rod('techeiles', [-1.18, .85 + i * .058, .31], [-.46, .85 + i * .058, .31], .032);
  }
  const pomColors = ['techeiles', 'argaman', 'pomegranate'] as const;
  for (let i = 0; i < 18; i++) {
    const x = -1.16 + i * .04;
    if (i % 2) {
      p.oval(pomColors[Math.floor(i / 2) % 3]!, [.018, .024, .018], [x, .944, .353]);
    } else {
      p.oval('gold', [.016, .022, .016], [x, .944, .353]);
      p.oval('gold', [.008, .01, .008], [x, .92, .353]);
    }
  }
  // 2. Tzitz (authentic ~0.04 m / two-etzbaos band height).
  p.add('gold', new THREE.TorusGeometry(.134, .012, 8, 24, Math.PI).rotateX(Math.PI / 2)
    .scale(1, 1.67, 1).translate(.92, .848, -.20));
  // 3–6. The four white linen garments: folded Kesones, folded Michnasayim, striped Avnet, wrapped Mitznefes.
  for (let i = 0; i < 2; i++) p.box('linen', [.44, .045, .36], [.54, .842 + i * .046, -.22]); // Kesones
  p.box('linen', [.36, .042, .26], [.54, .841, .22]); // Michnasayim
  p.rod('linen', [.92, .855, .18], [1.18, .855, .18], .038); // Rolled Avnet core
  for (const [dx, col] of [[-.08, 'techeiles'], [0, 'argaman'], [.08, 'pomegranate']] as const) {
    p.add(col, new THREE.TorusGeometry(.039, .007, 6, 14).rotateY(Math.PI / 2).translate(1.05 + dx, .855, .18));
  }
  p.add('linen', new THREE.TorusGeometry(.088, .036, 8, 20).rotateX(Math.PI / 2).translate(1.06, .856, -.02)); // Mitznefes wrap
  p.oval('linen', [.078, .045, .078], [1.06, .878, -.02]);
  const table = stage.put(p.finish('Cedar vestment table'), vestmentSite, Math.PI / 2);
  // 7–8. Folded Choshen and Ephod placed upright Row 1 at the far edge.
  const folded = breastplateDisplay();
  folded.rotation.set(-Math.PI / 2, 0, Math.PI);
  folded.scale.setScalar(.61);
  folded.position.set(-.04, .844, .08);
  table.add(folded);
  // Inspecting Kohen Gadol wears white Bigdei Lavan (no duplicate Bigdei Zahav set).
  stage.actor('kohen_white', [6.3, AZARAH_FLOOR, 34], [12, 34], 'idle');
  for (const [x, z] of [[6.6, 31], [6.2, 36], [6.6, 37.6]] as const) stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [8, 34], 'idle');
}

function vestmentsChoshenEphod(stage: Staging) {
  const p = new PropModel();
  p.box('cedar', [.92, .1, .58], [0, .05, 0]);
  p.rod('cedar', [0, .1, -.075], [0, 1.86, -.075], .083, .045);
  p.box('cedar', [.91, .086, .066], [0, 1.86, -.075]);
  const stand = stage.put(p.finish('Choshen display stand'), vestmentSite, Math.PI / 2);
  const plate = breastplateDisplay();
  plate.position.y = 1.14;
  stand.add(plate);
  stage.actor('kohen_gadol_zahav', [8, AZARAH_FLOOR, 36], [12, 34], 'idle');
  radiance(stage, [8.3, AZARAH_FLOOR + 2.4, 34], 1.25, 1.4, .16);
}

function vestmentsTzitzForehead(stage: Staging) {
  const kg = stage.actor('kohen_gadol_zahav', vestmentSite, [15, 34], 'idle');
  for (const s of SIGNS) {
    const aide = stage.actor('kohen_white', [7.75, AZARAH_FLOOR, 34 + s * .96], [8, 34], 'idle');
    const cord = new PropModel();
    cord.rod('techeiles', [0, 0, 0], [s * .135, -.068, -.05], .004);
    const tie = stage.grip(cord.finish('Techeiles tie'), kg.head);
    tie.position.set(0, .118, -.104);
    stage.animate(t => {
      const pull = Math.sin(t * 1.9 + s * .35);
      tie.rotation.z = s * .26 * pull;
      aide.leftArm.rotation.set(-1.69, -.22, 0, 'YXZ');
      aide.rightArm.rotation.set(-1.69, .22, 0, 'YXZ');
      aide.leftForearm.rotation.x = aide.rightForearm.rotation.x = -.52 + .1 * pull;
    });
  }
  radiance(stage, [8.23, AZARAH_FLOOR + 3.45, 34], .22, .09, .42);
}

function vestmentsMeilBells(stage: Staging) {
  // Centered on landing 4 (-42.5) rather than the -44 step-drop seam.
  const kg = stage.actor('kohen_gadol_zahav', ulamApproach(-42.5, 0), [-60, 0], 'walk');
  stage.animate(t => {
    const step = Math.sin(t * 1.7);
    kg.leftLeg.rotation.x = .21 * step;
    kg.rightLeg.rotation.x = -.21 * step;
    kg.leftArm.rotation.x = -.16 * step;
    kg.rightArm.rotation.x = .16 * step;
    kg.torso.rotation.z = .032 * step;
    kg.torso.position.y = .82 + .028 * step ** 2;
  });
  for (const s of SIGNS) {
    const ring = new PropModel();
    rim(ring, 'gold', 0, 0, 0, .25, .003);
    const shimmer = stage.grip(ring.finish('Me’il bell shimmer'), kg.torso);
    shimmer.position.y = .396 - .82;
    shimmer.traverse(c => {
      if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshStandardMaterial) {
        c.material.transparent = true;
        c.material.opacity = 0.42;
      }
    });
    stage.animate(t => {
      const pulse = .5 + .5 * s * Math.cos(t * 3.4);
      shimmer.scale.set(1 + .14 * pulse, 1, .88 + .12 * pulse);
      shimmer.position.y = -.424 + .018 * s * pulse;
    });
    for (const x of [-42.5, -38.5]) {
      const kohen = stage.actor('kohen_white', ulamApproach(x, s * 6.0), [-42.5, 0], 'idle');
      stage.animate(t => { kohen.torso.rotation.x = .14 + .04 * Math.sin(t); });
    }
  }
}

function coinStack(p: PropModel, x: number, y: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    p.rod('silver', [x, y + i * .009, z], [x, y + i * .009 + .008, z], .023);
  }
}

function moneyTable() {
  const p = new PropModel();
  cedarStand(p, 1.6, .72);
  p.rod('relief', [0, .82, 0], [0, 1.42, 0], .032, .014);
  p.rod('relief', [-.36, 1.37, 0], [.36, 1.37, 0], .012);
  for (const s of SIGNS) {
    const x = s * .32;
    p.rod('relief', [x, 1, 0], [x, 1.04, 0], .05, .115);
    for (let i = 0; i < 3; i++) {
      const a = TAU * i / 3;
      p.rod('relief', [x, 1.37, 0], [x + .11 * Math.sin(a), 1.04, .11 * Math.cos(a)], .004);
    }
    for (let j = 0; j < 5; j++) coinStack(p, s * (.38 + j * .067), .82, .19, 3 + j % 4);
  }
  return p.finish('Moneychanger’s scales and half-shekels');
}

function hebrewPlaque(text: string): THREE.Mesh {
  const mat = standard(0xefe0be, 0.85, 0);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#efe0be';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#6c4d2d';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 56);
      ctx.fillStyle = '#332418';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      ctx.fillText(text, 128, 34);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mat.color.setHex(0xffffff);
      mat.map = tex;
    }
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.015), mat);
  mesh.name = 'Shofar inscription plaque';
  return mesh;
}

function shekelAdarProclamation(stage: Staging) {
  const table = moneyTable();
  for (const s of SIGNS) {
    stage.put(table.clone(), [82, NASHIM_FLOOR, -18 + s * 3], Math.PI / 2);
    cedarSeat(stage, 80.6, -18 + s * 3, facing(80.6, -18 + s * 3, 86, -18));
    stage.actor('pilgrim_herodian', [80.6, NASHIM_FLOOR, -18 + s * 3], [86, -18], 'seated_watch');
  }
  trumpetPair(stage, [[81.2, NASHIM_FLOOR, -18.7], [81.2, NASHIM_FLOOR, -17.3]], [90, -18]);
  const chests = new PropModel();
  const plaqueLabels = ['תקלין חדתין', 'תקלין עתיקין'] as const;
  for (let i = -6; i <= 6; i++) {
    const a = i * .156;
    const x = 12 * Math.cos(a), z = 12 * Math.sin(a);
    const profile = [[0, 0], [.33, 0], [.35, .12], [.32, .49], [.095, .88], [.075, 1.04],
      [.113, 1.11], [.094, 1.11], [.056, 1.04], [.074, .88], [0, .8]] as const;
    chests.add('bronze', new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 20)
      .translate(x * AMAH, 0, z * AMAH));
    rim(chests, 'relief', x * AMAH, 1.11, z * AMAH, .106);
    rim(chests, 'relief', x * AMAH, .12, z * AMAH, .35);
    // Cedar base box & bronze corner straps beneath each trumpet-shaped Shofar.
    chests.box('cedar', [.76, .08, .76], [x * AMAH, .04, z * AMAH]);
    for (const s of SIGNS) chests.box('bronze', [.05, .09, .78], [x * AMAH + s * .32, .04, z * AMAH]);
    const labelIdx = i + 6;
    if (labelIdx < plaqueLabels.length) {
      const plaque = hebrewPlaque(plaqueLabels[labelIdx]!);
      const yaw = Math.atan2(x, z);
      stage.put(plaque, [82 + x + Math.cos(a) * 0.72, NASHIM_FLOOR + 0.36 / AMAH, -18 + z + Math.sin(a) * 0.72], yaw);
    }
    if (i % 2 === 0) continue;
    const target: Vec3 = [82 + x, NASHIM_FLOOR, -18 + z];
    const pilgrim = stage.walk('pilgrim_herodian', [82 + 1.36 * x, NASHIM_FLOOR, -18 + 1.36 * z],
      [82 + 1.1 * x, NASHIM_FLOOR, -18 + 1.1 * z], 4);
    const coin = new PropModel();
    coinStack(coin, 0, 0, 0, 1);
    const gift = stage.put(coin.finish('Half-shekel'), target);
    const mouth = gift.position.clone();
    mouth.y += 1.11;
    stage.animate((_, time) => {
      const reach = ease((time - 3) / 1.4) * (1 - ease((time - 5.1) / 1.2));
      pilgrim.rightArm.rotation.set(-.4 - .59 * reach, .24 * reach, 0, 'YXZ');
      pilgrim.rightForearm.rotation.x = -.48 * Math.max(0.2, reach);
      const drop = ease((time - 4.4) / .55);
      pilgrim.handHold.getWorldPosition(gift.position);
      gift.position.lerp(mouth, ease(drop * 2));
      gift.position.y -= .17 * drop ** 2;
      gift.visible = drop < 1;
    });
  }
  stage.put(chests.finish('Thirteen Shofaros'), [82, NASHIM_FLOOR, -18]);
}

const treasurySite: Vec3 = [-16, AZARAH_FLOOR, 51];

function mountTreasury(stage: Staging, prop: THREE.Group, at: Vec3) {
  stage.put(prop, at, Math.PI / 2);
}

function shekelPocketlessEntry(stage: Staging) {
  const p = new PropModel();
  // Modest limestone ashlar wall bay with pilasters & lintel framing the sealed treasury doors (zero floating frame).
  p.box('stone', [1.95, 3.25, .42], [-2.05, 1.625, -.16]);
  p.box('stone', [1.95, 3.25, .42], [2.05, 1.625, -.16]);
  p.box('stone', [6.05, .86, .42], [0, 2.82, -.16]);
  p.box('stonePale', [2.62, .18, .48], [0, 2.50, -.04]);
  for (const s of SIGNS) p.box('stonePale', [.28, 2.50, .46], [s * 1.18, 1.25, -.04]);
  p.box('cedar', [2.34, .2, .3], [0, 2.41, 0]);
  for (const s of SIGNS) {
    p.box('cedar', [.2, 2.32, .3], [s * 1.06, 1.16, 0]);
    for (let j = 0; j < 5; j++) p.box('endgrain', [.188, 2.3, .1], [s * (.096 + j * .192), 1.15, 0]);
    p.box('bronze', [.58, .07, .05], [0, 1.17 + s * .16, .08]);
    p.oval('wool', [.061, .061, .026], [0, 1.17 + s * .16, .116]);
  }
  mountTreasury(stage, p.finish('Sealed treasury doors'), [-17.5, AZARAH_FLOOR, 51]);
  const appointed = stage.actor('kohen_white', treasurySite, [-12, 50.2], 'idle', label('Appointed Kohen', 'הכהן התורם'));
  stage.animate(t => {
    for (const s of SIGNS) {
      const arm = s > 0 ? appointed.leftArm : appointed.rightArm;
      const forearm = s > 0 ? appointed.leftForearm : appointed.rightForearm;
      arm.rotation.set(-.55, 0, .42 * s);
      forearm.rotation.set(-1.15 + .06 * Math.sin(t), s * .45, 0);
    }
  });
  for (const [i, iz] of [[-1, 49], [0, 52.0], [1, 53.2]] as const) {
    const inspector = stage.actor('kohen_white', [-13 + i * i, AZARAH_FLOOR, iz], [-16, 51], 'idle');
    stage.animate(() => { inspector.head.rotation.x = .24; });
  }
}

function shekelAlefBeisGimmel(stage: Staging) {
  const p = new PropModel();
  p.box('stone', [2.85, .46, .93], [0, .23, 0]);
  p.box('linen', [2.89, .032, .97], [0, .476, 0]);
  p.box('linen', [2.89, .24, .022], [0, .36, .48]);
  // Raised strokes of א, ב, ג on the outward face, right to left.
  const letters = [
    [[-5, 6, 5, -6], [1, -1, 5, 6], [-1, 1, -5, -6]],
    [[-5, 6, 4, 6], [4, 6, 4, -6], [-5, -6, 6, -6]],
    [[-3, 6, 2, 6], [2, 6, 4, -6], [3, 0, -5, -6]],
  ] as const;
  letters.forEach((strokes, i) => {
    const x = (1 - i) * .92;
    // Scaled closer to authentic three-se'ah kufos (r = 0.22..0.28 m, h = 0.36 m).
    p.rod('wicker', [x, .49, 0], [x, .85, 0], .22, .28);
    for (let j = 0; j < 12; j++) rim(p, 'cord', x, .50 + j * .031, 0, .22 + j * .005, .010);
    for (let j = 0; j < 20; j++) {
      const a = j * TAU / 20, dx = Math.sin(a), dz = Math.cos(a);
      p.rod('wicker', [x + .226 * dx, .49, .226 * dz], [x + .286 * dx, .85, .286 * dz], .009);
    }
    rim(p, 'gold', x, .85, 0, .283, .017);
    p.oval('silver', [.272, .042, .272], [x, .818, 0]);
    for (let j = 0; j < 42; j++) {
      const a = j * 2.4, r = .038 * Math.sqrt(j);
      coinStack(p, x + r * Math.cos(a), .845 - .34 * r * r, r * Math.sin(a), 2 + j % 3);
    }
    p.box('bronze', [.19, .165, .032], [x, .685, .272]);
    for (const [a, b, c, d] of strokes) {
      p.rod('gold', [x + .009 * a, .685 + .009 * b, .292], [x + .009 * c, .685 + .009 * d, .292], .011);
    }
    const z = 51 - x / AMAH;
    const priest = stage.actor('kohen_white', [-17.34, AZARAH_FLOOR, z], [-16, z], 'idle');
    if (i < 2) {
      // Draped tanned-leather katabliya mats cover kufos א and ב (Shekalim 3:3), leaving ג open.
      const mat = new PropModel();
      mat.oval('darkleather', [.31, .022, .31], [0, .014, 0]);
      for (const s of SIGNS) {
        mat.box('darkleather', [.58, .12, .018], [0, -.048, s * .288]);
        mat.box('darkleather', [.018, .12, .56], [s * .288, -.048, 0]);
      }
      const cover = stage.put(mat.finish('Leather katabliya cover'), [-16, AZARAH_FLOOR, z]);
      stage.animate((_, time) => {
        const lift = 0.04 * Math.sin(time * 0.9 + i);
        cover.position.y = AZARAH_FLOOR * AMAH + .87 + lift;
        priest.leftArm.rotation.x = priest.rightArm.rotation.x = -1.04 - lift * 0.8;
        priest.leftForearm.rotation.x = priest.rightForearm.rotation.x = -.44;
      });
    } else {
      stage.animate(t => {
        priest.leftArm.rotation.x = priest.rightArm.rotation.x = -.88 + .04 * Math.sin(t * 1.1);
        priest.leftForearm.rotation.x = priest.rightForearm.rotation.x = -.52;
      });
    }
  });
  mountTreasury(stage, p.finish('Three kufos with katabliya mats'), treasurySite);
}

function shekelEqualTamid(stage: Staging) {
  // Restaged north of the Mizbeach (Beis HaMitbachayim), cream fleece & natural features preserved.
  const lamb = pesachLamb(false, true);
  lamb.name = 'Tamid lamb';
  stage.put(lamb, [-4, AZARAH_FLOOR, -23.5], -Math.PI / 2);
  stage.animate((_, time) => {
    const step = ease(time / 3);
    lamb.position.set((-4 - 2 * step) * AMAH, AZARAH_FLOOR * AMAH, -23.5 * AMAH);
    lamb.rotation.z = .025 * Math.sin(step * TAU * 2);
  });
  const p = new PropModel();
  p.rod('stone', [0, 0, 0], [0, .78, 0], .21, .15);
  p.box('stonePale', [.5, .07, .5], [0, .815, 0]);
  p.rod('silver', [0, .85, 0], [0, .98, 0], .08, .19);
  rim(p, 'silver', 0, .98, 0, .19);
  for (let j = -2; j <= 2; j++) coinStack(p, j * .057, .98, 0, 3 - Math.abs(j));
  stage.put(p.finish('Communal half-shekels'), [1.5, AZARAH_FLOOR, -20.5]);
  for (const s of SIGNS) {
    const lead = stage.walk('kohen_white', [-4 + s * 1.3, AZARAH_FLOOR, -23.5 + s * 1.2],
      [-6 + s * 1.3, AZARAH_FLOOR, -23.5 + s * 1.2], 3);
    stage.animate(t => { lead.head.rotation.x = .15 + .05 * Math.sin(t); });
    for (const d of [0, 2.2]) stage.actor('kohen_white', [-1.8 + d, AZARAH_FLOOR, -23.5 + s * 2.8], [-5, -23.5], 'idle');
  }
  // Five barefoot Anshei Ma'amad standing in Ezras Yisrael representing the entire nation.
  for (let i = 0; i < 5; i++) {
    stage.actor('pilgrim_herodian', [20.4 + (i % 2) * 1.1, YISRAEL_FLOOR, -14 + i * 2.5], [-4, -23.5], 'idle');
  }
}

// Nechemyah 8. Props use metres locally, while the stage takes amos.
const plazaY = .04;
const innerY = 4.04;

function waterGate(stage: Staging, moment: 'read' | 'amen' | 'joy') {
  // Subtle fieldstone plaza paving slab beneath the Water Gate assembly ([134..168, 96..124]).
  const plazaSlab = new PropModel();
  plazaSlab.box('stone', [34 * AMAH, 0.02, 28 * AMAH], [0, -0.01, 0]);
  stage.put(plazaSlab.finish('Water Gate fieldstone square'), [151, plazaY - 0.002, 110]);

  const p = new PropModel();
  const deck = 1.8, top = plazaY + deck / AMAH;
  p.box('cedar', [3.2, .16, 7.8], [0, deck - .1, 0]);
  for (let i = -9; i <= 9; i++) p.box('endgrain', [3.2, .04, .37], [0, deck - .02, i * .4]);
  for (const side of SIGNS) {
    for (const end of SIGNS) p.box('cedar', [.16, 2.76, .16], [1.52 * end, 1.38, side * 3.8]);
    p.rod('cedar', [-1.52, .1, side * 3.8], [1.52, 1.68, side * 3.8], .075);
    for (const h of [2.22, 2.68]) {
      p.box('oliveWood', [3.14, .08, .09], [0, h, side * 3.8]);
      p.box('oliveWood', [.09, .08, 3.26], [-1.52, h, side * 2.17]);
      p.box('oliveWood', [.09, .08, 3.8], [1.52, h, side * 1.9]);
    }
    p.rod('cedar', [-4.3, .05, side * .5], [-1.6, 1.73, side * .5], .09);
  }
  for (let i = 0; i < 10; i++) p.box('endgrain', [.27, .09, 1.16], [-4.165 + i * .27, .135 + i * .18, 0]);
  p.box('cedar', [.15, 1, .18], [.64, deck + .5, 0]);
  p.add('oliveWood', new THREE.BoxGeometry(.65, .055, .82).rotateZ(.32).translate(.64, deck + 1, 0));
  stage.put(p.finish('Migdal etz'), [150, plazaY, 110]);
  const ezra = elder(stage, [150, top, 110], [164, 110], label('Ezra HaSofer', 'עזרא הסופר'), moment === 'joy', 'civilian_ezra');
  const scroll = buildSeferTorahProp(true);
  const holdScroll = offeringGrip(stage, ezra, scroll, .21);
  if (moment === 'amen') radiance(stage, [151, top + 4.8, 110], 2, 1.5, .32);
  stage.animate((_, t) => {
    const lift = moment === 'amen' ? ease(t / 2) : 0;
    holdScroll(0, lerp(.32, .94, lift), lerp(.49, .28, lift));
    scroll.rotation.set(lerp(-1.25, -0.15, lift), lerp(Math.PI, 0, lift), 0, 'YXZ');
  });
  // Six elders north and seven south flank Ezra on the widened Migdal etz (Nechemyah 8:4).
  if (moment === 'read' || moment === 'amen') {
    for (const z of [-6.8, -5.6, -4.4, -3.2, -2.0, -1.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0]) {
      elder(stage, [149.2, top, 110 + z], [164, 110], undefined, false, 'civilian_ezra');
    }
  }
  if (moment === 'joy') {
    elder(stage, [150, top, 107], [164, 110], label('Nechemyah', 'נחמיה'), true, 'civilian_ezra');
    const basket = wickerBasket(true), food = new PropModel();
    for (const side of SIGNS) food.oval('bread', [.34, .13, .14], [0, .68, side * .21]);
    for (let i = -2; i <= 2; i++) food.oval(i % 2 ? 'pomegranate' : 'figGold', [.092, .1, .09], [i * .18, .8, 0]);
    basket.add(food.finish('Gifts of bread and fruit'));
    for (const side of SIGNS) for (const x of [155, 159, 163]) stage.put(basket.clone(), [x, plazaY, 110 + side * 10]);
  }
  for (let i = 0; i < (moment === 'read' ? 14 : 16); i++) {
    const x = 155 + Math.floor(i / 4) * 2.65, z = 110 + (i % 4 - 1.5) * 3.3;
    const isChild = i % 5 === 0;
    const isWoman = !isChild && i % 3 === 1;
    const listener = stage.host.place(isChild ? 'child_sheni' : 'pilgrim_herodian', x, z, 150, 110,
      moment === 'joy' ? 'speak_joy' : 'idle',
      { fixedY: plazaY, dress: isChild ? 'child_sheni' : isWoman ? 'woman_sheni' : 'civilian_ezra' });
    stage.animate((_, t) => {
      if (moment === 'joy') {
        const weep = 1 - ease((t - 1.8) / 1.4);
        listener.torso.rotation.x = .24 * weep;
        listener.head.rotation.x = lerp(-.14, .44, weep);
      } else if (moment === 'amen') {
        const raise = ease((t - .8) / 2.2);
        const bow = ease((t - 4.0) / 2.2);
        listener.leftArm.rotation.x = listener.rightArm.rotation.x = -2.4 * raise * (1 - bow);
        listener.leftArm.rotation.z = .32 * raise * (1 - bow);
        listener.rightArm.rotation.z = -.32 * raise * (1 - bow);
        listener.head.rotation.x = -.22 * (1 - bow);
        applyProstrationPose(listener, bow);
      } else {
        listener.head.rotation.x = -.22;
      }
    });
  }
  if (moment === 'amen') for (const x of [156, 161]) for (const side of SIGNS)
    stage.actor('levi_choir', [x, plazaY, 110 + side * 7.6], [x, 110], 'speak_joy');
}

function waterGateBooths(stage: Staging) {
  const p = new PropModel(), rnd = seededRandom(110);
  for (const side of SIGNS) {
    for (const end of SIGNS) p.box('cedar', [.12, 2.45, .12], [side * 1.7, 1.225, end * 1.7]);
    for (let i = -5; i <= 5; i++) {
      p.box('oliveWood', [.055, 2.35, .06], [side * 1.7, 1.175, i * .3]);
      p.box('endgrain', [.07, .09, 3.4], [side * 1.7, 1.2 + i * .21, 0]);
    }
  }
  for (let i = -5; i <= 5; i++) {
    p.box('cedar', [3.4, .085, .07], [0, 1.2 + i * .21, -1.7]);
    p.rod('oliveWood', [i * .3, 2.36, -1.7], [i * .3, 2.36, 1.7], .04);
    p.rod('cedar', [-1.87, 2.42, i * .34], [1.87, 2.42, i * .34], .035);
    for (let j = -9; j <= 9; j++) for (const side of SIGNS) {
      const x = j * .19, z = i * .34, length = .21 + rnd() * .3;
      p.add(i % 3 ? 'leafDeep' : 'leafSun', new THREE.SphereGeometry(1, 5, 3)
        .scale(.085, .035, length).rotateX(.14).rotateY(side * .68)
        .translate(x, 2.46 + rnd() * .08, z + side * length * .55));
    }
  }
  const booth = p.finish('Leafy sukkah'), palm = new PropModel(), fruit = new PropModel();
  // Arba'as HaMinim: green lulav palm spine, 3 hadassim (myrtle), 2 aravos (willow), golden esrog with pitam.
  for (let i = -3; i <= 3; i++) palm.rod('leafEmerald', [0, -.12, 0], [i * .032, 1.08 - .14 * Math.abs(i), 0], .016, .003);
  for (let h = -1; h <= 1; h++) palm.rod('leafDeep', [h * .045, -.05, .035], [h * .085, .44, .04], .02, .008);
  for (const s of SIGNS) palm.rod('leafSun', [s * .05, -.06, -.035], [s * .09, .42, -.04], .016, .005);
  palm.rod('cord', [0, .07, 0], [0, .14, 0], .032);
  fruit.oval('citron', [.052, .078, .05], [0, .04, 0]);
  fruit.oval('ochre', [.012, .022, .012], [0, .122, 0]); // pitam
  const lulav = palm.finish('Lulav with hadassim and aravos'), esrog = fruit.finish('Esrog');
  for (const side of SIGNS) for (const col of [-1, 0, 1]) {
    const x = 150 + col * 9, z = 110 + side * 6;
    stage.put(booth.clone(), [x, plazaY, z], side === 1 ? Math.PI : 0);
    westernSun(stage, [x, .5, z], 3);
    for (const [idx, dx] of (col ? [-1.4, 1.4] : [-2, 0, 2]).entries()) {
      const man = stage.host.place('pilgrim_herodian', x + dx, z, x, 110, 'speak_joy',
        { fixedY: plazaY, dress: 'civilian_ezra' });
      offerBeforeHim(stage, man);
      // Lulav in RIGHT hand (handHold), Esrog upright in LEFT hand (leftPalm) per Sukkah 37b.
      holdUpright(stage, man, lulav.clone());
      const leftEsrog = esrog.clone();
      const lPalm = leftPalm(man);
      stage.grip(leftEsrog, lPalm);
      const q = new THREE.Quaternion();
      stage.animate((elapsed) => {
        const wave = Math.sin(elapsed * 2.1 + idx + col) * 0.08;
        man.rightArm.rotation.x = -0.72 + wave;
        man.leftArm.rotation.x = -0.72 + wave;
        lPalm.updateWorldMatrix(true, false);
        lPalm.getWorldQuaternion(q);
        leftEsrog.quaternion.copy(q).invert();
      });
    }
  }
}

function innerGateDoors(stage: Staging, open: boolean) {
  // Outer East Gate remains permanently sealed per Yechezkel 44:1–2.
  sealOuterEastGate(stage);
  // Match 14.1-amah base door height so leaves clear the 14.3 impost and 19.2 cornice cleanly.
  const leaf = buildBronzeDoorLeafProp(5, 14.1);
  for (const side of SIGNS) {
    stage.put(leaf.clone(), open ? [55, innerY, side * 4.75] : [52.5, innerY, side * 2.5],
      open ? 0 : side * Math.PI / 2);
    if (!open) stage.actor('kohen_white', [58, innerY, side < 0 ? -4.1 : 4.25], [52, 0], 'idle');
  }
  if (open) {
    westernSun(stage, [43, 4.5, 0], -7);
    radiance(stage, [52, 11, 0], 5, 9, .21);
  }
}

function nasiGate(stage: Staging, offering: boolean) {
  innerGateDoors(stage, true);
  // Unified Davidic royal attire for the Nasi across #70 and #72 (Radak on Yechezkel 44:3, 46:2).
  // Stand beside the north gatepost (50.6, -3.6) in Scene 2; prostrate upon the threshold (51.2, -1.2) in Scene 3.
  const nasi = stage.host.place('king_agrippas', offering ? 51.2 : 50.6, offering ? -1.2 : -3.6, 0, offering ? -1.2 : -3.6, 'idle',
    { fixedY: innerY, label: label('The Nasi', 'הנשיא') });
  if (!offering) {
    stage.animate(() => { nasi.head.rotation.x = .18; });
    trumpetPair(stage, [[31.5, innerY, -9.5], [31.5, innerY, 9.5]], [0, 0]);
    // Am Ha'aretz bowing outside the open Inner East Gate entrance (Yechezkel 46:3), clear of WATER_PATH (z=2.25..3.75).
    const outerY = thirdOuterCourtY(stage) + plazaY;
    for (let i = 0; i < 8; i++) {
      const mx = 111 + (i % 2) * 3.5;
      const mz = -7.5 + Math.floor(i / 2) * 4.0 + (i >= 4 ? 3.5 : 0);
      const m = stage.host.place('modern_frum', mx, mz > 1.5 && mz < 4.5 ? mz + 3.0 : mz, 50, 0, 'daven', { fixedY: outerY });
      stage.animate(t => { m.head.rotation.x = .24 + .03 * Math.sin(t + i); });
    }
    for (let i = 0; i < 4; i++) {
      const wx = 117.5 + (i % 2) * 3.0;
      const wz = -7.0 + i * 4.5 + (i >= 2 ? 4.0 : 0);
      stage.host.place(i === 3 ? 'child_modern' : 'woman_modern', wx, wz > 1.5 && wz < 4.5 ? wz + 3.0 : wz, 50, 0, 'daven', { fixedY: outerY });
    }
    return;
  }
  stage.animate((_, t) => applyProstrationPose(nasi, ease((t - .4) / 3.5)));
  const lamb = pesachLamb(false);
  for (let i = -3; i <= 3; i++) {
    const animal = stage.put(lamb.clone(), [32, innerY, 1.5 * i], -Math.PI / 2);
    if (i) continue;
    const horns = new PropModel();
    for (const side of SIGNS) horns.add('horn', new THREE.TorusGeometry(.105, .03, 7, 22, 5.3)
      .rotateY(side * Math.PI / 2).translate(side * .14, .75, .4));
    animal.add(horns.finish('Curled ram horns'));
    animal.scale.setScalar(1.28);
  }
  // Keep Kohen #4 at z = 4.65 (clear of WATER_PATH lip z = 4.09) and carry minchah bowls on the two inner Kohanim.
  ([[34, -4, false], [34, -1.4, true], [34, 1.4, true], [34.0, 4.65, false]] as const).forEach(([x, z, carries]) => {
    const k = stage.actor('kohen_white', [x, innerY, z], [32, z], 'idle');
    if (carries) {
      const bowl = stage.grip(basin('silver', 'flour'), k.torso);
      bowl.position.set(0, 0.22, 0.43);
      offerBeforeHim(stage, k, true);
    }
  });
}

function pilgrimageLanes(stage: Staging) {
  sealOuterEastGate(stage);
  const courtY = thirdOuterCourtY(stage);
  const py = courtY + 0.04;
  // Two low stone slab footbridges spanning the sunken WATER_PATH channel (z ∈ [1.8, 4.2]) at x = 136 and x = 144.
  const bridges = new PropModel();
  for (const bx of [136, 144]) {
    bridges.box('stonePale', [3.2 * AMAH, 0.14 * AMAH, 2.8 * AMAH], [bx * AMAH, 0.04 * AMAH, 3.0 * AMAH]);
  }
  stage.put(bridges.finish('Water channel stone footbridges'), [0, courtY, 0]);

  // The Nasi walks among the people per Yechezkel 46:10.
  stage.host.place('king_agrippas', 136, -7.5, 136, 16.5, 'walk', {
    fixedY: py, walkTo: [136, 16.5], walkDur: 14, label: label('The Nasi', 'הנשיא'),
  });

  const markers = new PropModel();
  for (const side of SIGNS) {
    const x = 140 - side * 4;
    for (let i = 0; i < 16; i++) {
      const z = side * (i * 2.5 - 30);
      if (side === 1 && Math.abs(z + 7.5) < 1.0) continue; // Keep space for the Nasi walker at z = -7.5.
      const role: Role = i % 6 === 5 ? 'child_modern' : side < 0 && i >= 10 ? 'woman_modern' : 'modern_frum';
      stage.walk(role, [x, py, z], [x, py, z + side * 24], 14);
    }
    for (let z = -32; z <= 32; z += 4) for (const edge of SIGNS)
      markers.box('stoneWarm', [.075, .012, .65], [(-4 * side + edge * 2) * AMAH, 0.006, z * AMAH]);
  }
  stage.put(markers.finish('Processional inlay'), [140, courtY, 0]);
}

function globalArrival(stage: Staging) {
  sealOuterEastGate(stage);
  const py = thirdOuterCourtY(stage) + 0.04;
  // Glow shifted west toward the Inner Court horizon; arrivals enter diagonally from North & South gates (Yechezkel 46:9).
  westernSun(stage, [159, 1, 0], 15);
  radiance(stage, [100, 14, 0], 20, 11, .22);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const col = Math.floor(i / 2);
    const x = 152 + (col % 4) * 6.5 + Math.sin(i);
    const zStart = side * (20 + Math.floor(col / 4) * 5.5 + (col % 3) * 1.6);
    const zEnd = side * 6;
    const xEnd = x - 18;
    // Authentic families: father (modern_frum), mother (woman_modern), and genuine child_modern (no shrunk bearded adults!).
    stage.walk('modern_frum', [x, py, zStart], [xEnd, py, zEnd], 15);
    stage.walk('woman_modern', [x + 1.4, py, zStart], [xEnd + 1.4, py, zEnd], 15);
    stage.walk('child_modern', [x + 0.7, py, zStart - side * 1.4], [xEnd + 0.7, py, zEnd - side * 1.4], 15);
  }
}

function duchanAscent(stage: Staging) {
  stage.host.replaceFixed?.('Kohanim and Leviim', 'blessing--1', 'blessing-1');
  // Smooth riser blending around tread edges so ascending Kohanim never snap abruptly by 0.5 amah.
  const floor = (x: number): number => {
    const s = ULAM.stairs.find(step => x >= step.x[0] && x < step.x[1]);
    if (!s) return x < -50 ? 10.04 : 4.04;
    const edge = s.x[1] - x;
    return (edge < 0.15 ? lerp(s.y[1] - 0.5, s.y[1], edge / 0.15) : s.y[1]) + 0.04;
  };
  // Two clear banks leaving >= 0.30 amah outside STAIR_SLOT + raised marble strings [2.28, 3.72].
  const zs = [-9.6, -7.8, -6.0, -4.2, -2.4, -0.6, 1.2, 4.2, 5.6, 7.0, 8.4, 9.8];
  zs.forEach((z, i) => {
    const rear = i % 2 === 0;
    const start = rear ? -32.0 : -30.5;
    const end = rear ? -48.5 : -45.5;
    const kohen = stage.host.place('kohen_white', start, z, end, z, 'walk', {
      fixedY: floor(start), elder: i % 4 === 0, walkTo: [end, z], walkDur: 9,
    });
    stage.animate((_, t) => {
      kohen.root.position.y = AMAH * floor(kohen.root.position.x / AMAH);
      kohen.root.rotation.y = lerp(-Math.PI / 2, Math.PI / 2, ease((t - 9) / 1.5));
    });
  });
}

function duchanBlessing(stage: Staging, finale: boolean) {
  stage.host.replaceFixed?.('Kohanim and Leviim', 'blessing--1', 'blessing-1');
  const py = thirdOuterCourtY(stage) + 0.04;
  // All Kohanim stand clear of STAIR_SLOT + strings [2.28, 3.72]; Scene 3 fits inside the |z| <= 7 Ulam opening.
  const kohenZs = finale
    ? [-9.6, -7.8, -6.0, -4.2, -2.4, -0.6, 1.2, 4.2, 5.6, 7.0, 8.4, 9.8]
    : [-6.2, -4.8, -3.4, -2.0, -0.6, 0.8, 1.9, 4.2, 5.3, 6.3];
  const kohanim = kohenZs.map((z, i) =>
    stage.host.place('kohen_white', -48.5, z, 0, z, finale ? 'idle' : 'pray_arms_up', {
      fixedY: 10.04, elder: i % 4 === 0,
    }),
  );
  // Authentic Birkas Kohanim posture (Tamid 7:2; Sotah 38a): hands raised straight above head, eyes downcast.
  if (!finale) {
    stage.animate((elapsed) => {
      kohanim.forEach((k, i) => {
        const sway = Math.sin(elapsed * 1.4 + i * 0.25) * 0.03;
        k.leftArm.rotation.set(-2.95 + sway, 0, -0.06);
        k.rightArm.rotation.set(-2.95 + sway, 0, 0.06);
        k.leftForearm.rotation.set(-0.18, 0, 0);
        k.rightForearm.rotation.set(-0.18, 0, 0);
        k.head.rotation.x = 0.22;
      });
    });
  }
  radiance(stage, [-49.7, 16, 0], 16, 10, .27);
  // ALL inner-court Yisraelim strictly inside Ezras Yisrael (x >= 40.5 > 39)! Zero unauthorized Yisraelim in Ezras Kohanim.
  // They fill the open floor between the Duchan and the east gate; beyond |z| = 18 the gate chambers are solid.
  const ezrasRows = [[43.4, 5.0, 11.0], [46.0, 8.0, 14.5], [48.4, 5.0, 11.0]] as const;
  for (const s of SIGNS) {
    ezrasRows.forEach(([x, near, far]) => {
      for (const zz of [s * near, s * far]) {
        const man = stage.actor('modern_frum', [x, innerY, zz], [-48, 0], 'idle');
        stage.animate(t => {
          man.head.rotation.x = finale ? -0.06 + 0.02 * Math.sin(t + x) : 0.22 + 0.035 * Math.sin(t + x);
        });
      }
    });
  }
  // Women, children & outer-court congregation in the Outer Court (clear of 15 semicircular steps when ezrasNashim is on).
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const row = Math.floor(i / 2);
    const x = 122 + 12 * (row % 3);
    const z = side * (10 + 9 * Math.floor(row / 3));
    const role: Role = side < 0 ? (i % 4 === 1 ? 'child_modern' : 'woman_modern') : 'modern_frum';
    const fig = stage.actor(role, [x, py, z], [-48, 0], 'idle');
    stage.animate(t => {
      fig.head.rotation.x = finale ? -0.06 + 0.02 * Math.sin(t + i) : 0.22 + 0.035 * Math.sin(t + i);
    });
  }
  if (finale) {
    // Positive spans place afternoon sunbeams shining eastward from the WEST (-X) for tamid_afternoon.
    westernSun(stage, [-47, 110, 0], 32);
    westernSun(stage, [22, 6, 0], 28);
    radiance(stage, [-54, 113, 0], 68, 33, .39);
    radiance(stage, [21, 13, 0], 47, 14, .17);
    return;
  }
  // Cap expanding rings at 24 m so they fade smoothly before intersecting Inner Walls (|z| = 50) or Inner East Gate (x = 50).
  const ring = new THREE.RingGeometry(.989, 1, 96).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const wave = stage.put(new THREE.Mesh(ring, airTint(0xffd88a, 0)), [-48, 14.5, 0]);
    stage.animate((_, t) => {
      const u = (t / 10 + i / 3) % 1;
      wave.scale.setScalar(1 + u * 23);
      wave.material.opacity = .23 * Math.sin(Math.PI * u);
    });
  }
}

// ---------------------------------------------------------------------------
// King Tzidkiyahu’s Night Escape & Me’aras Tzidkiyahu
// (Melachim II 25:3–5; Yirmiyahu 39:2–5, 52:6–8; Nechemyah 3:15; Rashi 25:4;
//  Yechezkel 12:12–13; Eichah 4:20 per R. Yosef Kara, second commentary)
// ---------------------------------------------------------------------------

/** Keeps a held lantern or torch strictly upright in actor space (storyGrip tilt < 0.02 rad). */
function levelHold(
  stage: Staging,
  rig: DetailedHumanRig,
  item: THREE.Object3D,
  side: 'right' | 'left' = 'right',
  poseArm?: Tick,
): THREE.Group {
  const forearm = side === 'right' ? rig.rightForearm : rig.leftForearm;
  const grip = new THREE.Group();
  grip.userData.storyGrip = side;
  grip.position.set(0, -0.317, 0.015);
  grip.add(item);
  stage.grip(grip, forearm);
  const q = new THREE.Quaternion();
  stage.animate((elapsed, sceneElapsed) => {
    poseArm?.(elapsed, sceneElapsed);
    rig.root.updateMatrixWorld(true);
    forearm.getWorldQuaternion(grip.quaternion).invert().multiply(rig.root.getWorldQuaternion(q));
  });
  return grip;
}

/** First Temple shielded bronze/clay oil lamp with arched hood & glowing wick core (zero PointLights). */
function buildShieldedLampProp(lit = true): THREE.Group {
  const p = new PropModel();
  p.add('bronze', new THREE.CylinderGeometry(0.085, 0.068, 0.055, 12).translate(0, 0.028, 0));
  p.add('clay', new THREE.LatheGeometry([
    [0, 0.04], [0.072, 0.055], [0.064, 0.11], [0.042, 0.125],
  ].map(([r, y]) => new THREE.Vector2(r!, y!)), 12));
  // Shielded half-hood shrouding the flame during the nighttime flight
  p.add('bronze', new THREE.CylinderGeometry(0.072, 0.072, 0.11, 10, 1, true, Math.PI * 0.45, Math.PI * 1.1).translate(0, 0.12, 0));
  p.add('bronze', new THREE.TorusGeometry(0.068, 0.009, 6, 14, Math.PI).translate(0, 0.175, 0));
  p.rod('bronze', [0, 0.18, 0], [0, 0.25, 0], 0.008);
  const g = p.finish('Shielded First Temple oil lamp');
  if (lit) {
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc662, side: THREE.FrontSide });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 7).translate(0, 0.125, 0.03), flameMat);
    flame.name = 'Oil lamp flame';
    g.add(flame);
  }
  g.position.set(0, -0.22, 0.04);
  return g;
}

/** Resin-dipped cedar torch with charred head & flickering flame tip (zero PointLights). */
function buildCaveTorchProp(): THREE.Group {
  const p = new PropModel();
  p.rod('cedar', [0, -0.24, 0], [0, 0.44, 0], 0.022, 0.028);
  p.add('bronze', new THREE.CylinderGeometry(0.046, 0.032, 0.07, 10).translate(0, 0.44, 0));
  p.add('char', new THREE.CylinderGeometry(0.042, 0.036, 0.09, 10).translate(0, 0.51, 0));
  const g = p.finish('Cave resin torch');
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 0.88, side: THREE.FrontSide });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffe492, side: THREE.FrontSide });
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.22, 8).translate(0, 0.65, 0), outerMat);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 7).translate(0, 0.62, 0), innerMat);
  outer.name = 'Torch flame outer';
  inner.name = 'Torch flame core';
  g.add(outer, inner);
  return g;
}

/** Plain bronze-tipped cedar spear & plain round wooden shield (zero non-Torah emblems). */
function equipPlainGuard(stage: Staging, rig: DetailedHumanRig, withShield = true): void {
  const spear = new PropModel();
  spear.rod('cedar', [0, -0.58, 0], [0, 1.56, 0], 0.018);
  spear.rod('bronze', [0, 1.56, 0], [0, 1.82, 0], 0.024, 0.003);
  levelHold(stage, rig, spear.finish('Plain royal guard spear'), 'right');
  if (withShield) {
    const shield = new PropModel();
    shield.add('darkleather', new THREE.CylinderGeometry(0.31, 0.31, 0.04, 16).rotateX(Math.PI / 2));
    rim(shield, 'bronze', 0, 0, 0.02, 0.31, 0.017);
    stage.grip(shield.finish('Plain round shield'), leftPalm(rig)).rotation.x = Math.PI / 2;
  }
}

/** Sculpted Judean olive/fig/pomegranate/date-palm tree seated flush on its supporting surface (zero float/sink). */
function addGardenTree(
  p: PropModel,
  x: number,
  y: number,
  z: number,
  kind: 'olive' | 'fig' | 'palm',
  scale: number,
  seed: number,
): void {
  const yaw = seed * 1.37;
  const s = scale;
  if (kind === 'palm') {
    const h = 6.2 * s;
    p.rod('bark', [x, y - 0.08, z], [x + Math.sin(yaw) * 0.35 * s, y + h, z + Math.cos(yaw) * 0.35 * s], 0.28 * s, 0.18 * s);
    const topX = x + Math.sin(yaw) * 0.35 * s;
    const topY = y + h;
    const topZ = z + Math.cos(yaw) * 0.35 * s;
    for (let i = 0; i < 8; i++) {
      const a = yaw + (i / 8) * TAU;
      const arch = 2.1 * s;
      const midX = topX + Math.cos(a) * arch * 0.52;
      const midZ = topZ + Math.sin(a) * arch * 0.52;
      const tipX = topX + Math.cos(a) * arch;
      const tipZ = topZ + Math.sin(a) * arch;
      p.rod('leafDeep', [topX, topY, topZ], [midX, topY + 0.55 * s, midZ], 0.14 * s, 0.10 * s);
      p.rod('leafEmerald', [midX, topY + 0.55 * s, midZ], [tipX, topY - 0.55 * s, tipZ], 0.11 * s, 0.03 * s);
    }
    return;
  }
  const trunkH = (kind === 'olive' ? 2.4 : 2.0) * s;
  p.rod('bark', [x, y - 0.08, z], [x + 0.12 * s * Math.sin(yaw), y + trunkH, z + 0.12 * s * Math.cos(yaw)], 0.24 * s, 0.17 * s);
  for (let b = 0; b < 3; b++) {
    const a = yaw + (b * TAU) / 3;
    const bx = x + Math.cos(a) * 0.85 * s;
    const bz = z + Math.sin(a) * 0.85 * s;
    const by = y + trunkH + 0.85 * s;
    p.rod('bark', [x, y + trunkH * 0.85, z], [bx, by, bz], 0.12 * s, 0.07 * s);
    p.oval(b === 1 ? 'leafEmerald' : 'leafDeep', [1.15 * s, 0.78 * s, 1.05 * s], [bx, by + 0.32 * s, bz]);
    if (kind === 'fig') {
      p.oval(b % 2 ? 'pomegranate' : 'figGold', [0.09 * s, 0.09 * s, 0.09 * s], [bx + Math.cos(a) * 0.6 * s, by - 0.1 * s, bz + Math.sin(a) * 0.6 * s]);
    }
  }
  p.oval('leafDeep', [1.35 * s, 0.92 * s, 1.25 * s], [x, y + trunkH + 1.45 * s, z]);
}

/**
 * Sculpted mountain gazelle / tzvi (Rashi on II Melachim 25:4),
 * grounded cleanly at y = 0 with a separately animated alert neck & head group.
 */
function buildTzviDeer(): { group: THREE.Group; headPivot: THREE.Group } {
  const body = new PropModel();
  // Slender torso (tawny coat above, pale moonlit cream belly & rump)
  body.oval('fawnCoat', [0.23, 0.25, 0.58], [0, 0.88, 0]);
  body.oval('fawnCream', [0.19, 0.16, 0.46], [0, 0.76, 0.02]);
  body.oval('fawnCoat', [0.21, 0.23, 0.24], [0, 0.90, 0.36]);
  body.oval('fawnCoat', [0.22, 0.24, 0.26], [0, 0.91, -0.34]);
  // Short pale alert tail
  body.oval('fawnCream', [0.055, 0.065, 0.11], [0, 0.98, -0.56]);
  // Four slender tapered legs with dark hooves seated flush at y = 0
  const legs: readonly (readonly [number, number, number])[] = [
    [-0.12, 0.36, 0.04],
    [0.12, 0.36, -0.02],
    [-0.13, -0.36, -0.04],
    [0.13, -0.36, 0.03],
  ];
  for (const [lx, lz, stride] of legs) {
    body.rod('fawnCoat', [lx, 0.84, lz], [lx, 0.44, lz + stride * 0.5], 0.058, 0.040);
    body.rod('fawnCream', [lx, 0.44, lz + stride * 0.5], [lx, 0.05, lz + stride], 0.034, 0.022);
    body.add('hoofDark', new THREE.CylinderGeometry(0.024, 0.030, 0.055, 7).translate(lx, 0.028, lz + stride));
  }
  const group = body.finish('Sculpted deer (tzvi)');

  // Separately pivoted graceful arched neck, head, alert ears & curved lyre horns
  const headPivot = new THREE.Group();
  headPivot.name = 'Tzvi alert head';
  headPivot.position.set(0, 0.96, 0.44);
  const headModel = new PropModel();
  headModel.rod('fawnCoat', [0, 0, 0], [0, 0.44, 0.18], 0.095, 0.068);
  headModel.rod('fawnCream', [0, 0.02, 0.05], [0, 0.38, 0.21], 0.060, 0.045);
  // Cranium & tapered muzzle
  headModel.oval('fawnCoat', [0.088, 0.095, 0.14], [0, 0.48, 0.24]);
  headModel.oval('fawnCream', [0.055, 0.058, 0.13], [0, 0.44, 0.35]);
  headModel.oval('muzzle', [0.038, 0.034, 0.045], [0, 0.435, 0.45]);
  // Alert ears & slender curved lyre horns
  for (const s of SIGNS) {
    headModel.rod('fawnCoat', [s * 0.065, 0.54, 0.21], [s * 0.145, 0.68, 0.16], 0.028, 0.010);
    headModel.rod('horn', [s * 0.042, 0.56, 0.24], [s * 0.085, 0.74, 0.17], 0.015, 0.011);
    headModel.rod('horn', [s * 0.085, 0.74, 0.17], [s * 0.070, 0.90, 0.23], 0.011, 0.004);
  }
  headPivot.add(headModel.finish('Tzvi neck and horns'));
  group.add(headPivot);
  return { group, headPivot };
}

/** Sculpted bay cavalry mount with sleek rideable mid-barrel, plain dark-leather saddlecloth & bridle (zero pagan devices). */
function buildDesertHorse(): THREE.Group {
  const p = new PropModel();
  // Sleek mid-barrel (half-width 0.27 m so a mounted rider's straddling thighs & shins clear the flanks cleanly!)
  p.oval('bayHorse', [0.27, 0.35, 0.94], [0, 1.28, 0]);
  p.oval('bayHorse', [0.31, 0.36, 0.40], [0, 1.33, 0.56]);
  p.oval('bayHorse', [0.32, 0.38, 0.44], [0, 1.32, -0.56]);
  // Plain woven dark-leather saddlecloth seated atop the back (top y = 1.63 m, width ±0.29 m, zero emblems)
  p.oval('darkleather', [0.29, 0.18, 0.42], [0, 1.46, -0.02]);
  // Arched neck, mane & head
  p.rod('bayHorse', [0, 1.42, 0.66], [0, 1.96, 1.02], 0.17, 0.125);
  p.rod('char', [0, 1.54, 0.54], [0, 2.02, 0.90], 0.062, 0.052);
  p.oval('bayHorse', [0.125, 0.145, 0.23], [0, 2.00, 1.12]);
  p.oval('bayHorse', [0.088, 0.098, 0.21], [0, 1.88, 1.30]);
  p.oval('hoofDark', [0.072, 0.068, 0.078], [0, 1.83, 1.43]);
  for (const s of SIGNS) {
    p.rod('bayHorse', [s * 0.078, 2.10, 1.06], [s * 0.098, 2.24, 1.03], 0.026, 0.010);
    // Plain leather bridle rein
    p.rod('darkleather', [s * 0.095, 1.84, 1.36], [s * 0.16, 1.70, 0.40], 0.011);
  }
  // Flowing tail & four grounded legs
  p.rod('char', [0, 1.38, -0.90], [0, 0.76, -1.14], 0.062, 0.038);
  const legPos: readonly (readonly [number, number, number])[] = [
    [-0.19, 0.58, 0.05], [0.19, 0.58, -0.06],
    [-0.20, -0.60, -0.05], [0.20, -0.60, 0.06],
  ];
  for (const [lx, lz, st] of legPos) {
    p.rod('bayHorse', [lx, 1.22, lz], [lx, 0.64, lz + st * 0.5], 0.098, 0.066);
    p.rod('bayHorse', [lx, 0.64, lz + st * 0.5], [lx, 0.08, lz + st], 0.058, 0.042);
    p.add('hoofDark', new THREE.CylinderGeometry(0.050, 0.062, 0.085, 8).translate(lx, 0.042, lz + st));
  }
  return p.finish('Desert cavalry mount');
}

/**
 * Scene 1: Nightfall on the Ninth of Tammuz (II Melachim 25:3–4; Yirmeyahu 39:2–4).
 * King Tzidkiyahu & royal guards assemble in the Ophel Royal Quarter courtyard (strictly outside Har HaBayis)
 * while distant Babylonian watchfires burn across the Kidron ridge on unscaled `surveyed` terrain.
 */
function tzidkiyahuBreachNight(stage: Staging): void {
  const land = stage.surveyed('Ophel Royal Quarter courtyard');
  const cx = 46;
  const cz = 158;
  const floorM = -23.0;
  const floorA = floorM / AMAH;

  // Paved royal courtyard terrace grounded deeply into the Ophel slope across all 3 Amah scales
  const court = new PropModel();
  // Deep dressed-ashlar retaining podium (-34 m .. -23.16 m) + warm ashlar courtyard paving
  court.box('stone', [24.0, 10.84, 20.0], [cx, -28.58, cz]);
  court.box('stone', [23.4, 0.16, 19.4], [cx, floorM - 0.08, cz]);
  // Subtle warm torchlit hearth stone runner between the braziers
  court.box('stoneWarm', [15.0, 0.03, 10.5], [cx + 1.5, floorM + 0.005, cz]);
  // North & East ashlar parapet walls with battlements (south & west kept open for camera sightline)
  court.box('stone', [24.0, 1.22, 0.90], [cx, floorM + 0.61, cz - 9.55]);
  court.box('stone', [0.90, 1.22, 20.0], [cx + 11.55, floorM + 0.61, cz]);
  // Low stone curbs on south & west edges
  court.box('stoneWarm', [24.0, 0.34, 0.55], [cx, floorM + 0.17, cz + 9.72]);
  court.box('stoneWarm', [0.55, 0.34, 19.2], [cx - 11.72, floorM + 0.17, cz]);
  // Battlement merlons along the east parapet overlooking Nachal Kidron
  for (let i = 0; i < 6; i++) {
    const mz = cz - 7.8 + i * 3.1;
    court.box('stone', [0.92, 0.72, 1.35], [cx + 11.55, floorM + 1.56, mz]);
    court.box('stonePale', [1.02, 0.16, 1.48], [cx + 11.55, floorM + 1.98, mz]);
  }
  // Royal cedar portico arcade along the north-northwest edge of the courtyard
  for (let i = 0; i < 4; i++) {
    const px = cx - 9.6 + i * 3.1;
    court.box('stonePale', [0.64, 0.24, 0.64], [px, floorM + 0.12, cz - 6.6]);
    court.rod('cedar', [px, floorM + 0.24, cz - 6.6], [px, floorM + 3.9, cz - 6.6], 0.19, 0.17);
  }
  court.box('cedar', [10.4, 0.42, 3.6], [cx - 5.0, floorM + 4.08, cz - 8.1]);
  court.box('stoneWarm', [10.6, 0.55, 3.8], [cx - 5.0, floorM + 4.55, cz - 8.1]);

  const courtGroup = court.finish('Ophel Royal Quarter courtyard masonry');
  applyAshlarFinish(courtGroup, 2.8, finishes.stone[0]);
  applyAshlarFinish(courtGroup, 2.4, finishes.stoneWarm[0]);
  stage.put(courtGroup, [0, 0, 0], 0, land);

  // Four bronze watch-braziers casting warm amber firelight across the courtyard (zero PointLights)
  const brazierPts: { at: Vec3; radius: number }[] = [];
  for (const [bx, bz] of [[41.2, 154.0], [52.2, 153.8], [55.4, 161.6], [44.2, 163.2]] as const) {
    stage.put(watchBrazier(true), [bx / AMAH, floorA, bz / AMAH], 0, land);
    brazierPts.push({ at: [bx / AMAH, (floorM + 1.15) / AMAH, bz / AMAH], radius: 3.1 });
  }
  embers(stage, brazierPts, undefined, land);

  // Actors parented inside `land` so they remain 100% grounded on the Ophel courtyard at 48 / 54 / 57.6 cm
  const placeInLand = (
    role: Role,
    xm: number,
    zm: number,
    lookXm: number,
    lookZm: number,
    action: Action,
    lbl?: BilingualText,
    tint?: number,
  ): DetailedHumanRig => {
    const rig = stage.actor(role, [xm / AMAH, floorA, zm / AMAH], [lookXm / AMAH, lookZm / AMAH], action, lbl);
    if (tint !== undefined) tintActorGarment(stage, rig, tint);
    land.add(rig.root);
    return rig;
  };

  // Three-quarter front staging so King Tzidkiyahu's crown, royal mantle & shielded lamp read clearly
  const king = placeInLand('king_shlomo', 46.8, 157.0, 44.2, 161.0, 'speak_joy',
    { en: 'King Tzidkiyahu', he: 'צדקיהו המלך' });
  levelHold(stage, king, buildShieldedLampProp(true), 'right');

  const officer1 = placeInLand('pilgrim_biblical', 49.8, 156.4, 46.2, 158.0, 'idle',
    { en: 'Royal Guard', he: 'משמר המלך' }, 0x3b485e);
  equipPlainGuard(stage, officer1, true);

  const officer2 = placeInLand('pilgrim_biblical', 49.4, 159.4, 46.5, 157.2, 'idle', undefined, 0x4b3f36);
  equipPlainGuard(stage, officer2, true);

  const retainer1 = placeInLand('pilgrim_biblical', 45.9, 157.8, 46.8, 158.2, 'idle', undefined, 0x36443d);
  levelHold(stage, retainer1, buildShieldedLampProp(true), 'right', () => {
    retainer1.rightArm.rotation.x = -0.58;
    retainer1.rightForearm.rotation.x = -0.78;
  });

  const retainer2 = placeInLand('pilgrim_biblical', 45.6, 159.6, 46.8, 157.4, 'idle', undefined, 0x52453a);
  const pack = new PropModel();
  pack.oval('campcloth', [0.18, 0.22, 0.14], [0, -0.05, 0.04]);
  pack.rod('cord', [-0.15, 0.02, 0.04], [0.15, 0.02, 0.04], 0.015);
  stage.grip(pack.finish('Travel pack'), leftPalm(retainer2));

  const watchman = placeInLand('pilgrim_biblical', 54.6, 156.8, 490.0, 40.0, 'idle', undefined, 0x3f4954);
  equipPlainGuard(stage, watchman, false);

  // Distant Babylonian watchfires & earthwork siege line across the visible upper Mount of Olives ridge
  // (x = 475..520 m, y = -9..+12 m — rising clearly above the east battlements, strictly outside all city walls!)
  const babylonRidge: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const zm = -150 + i * 31;
    const xm = 492 + 18 * Math.sin(i * 0.65);
    babylonRidge.push([xm / AMAH, zm / AMAH]);
  }
  siegeLines(stage, babylonRidge, {
    smokeColor: 0x3a2c22,
    smokeOpacity: 0.52,
    smokeHeight: 96,
    smokeRadius: 15,
    fireRadius: 28,
    tentScale: 1.55,
  });
}

/**
 * Scene 2: Sha'ar Bein HaChomosayim asher al Gan HaMelech (II Melachim 25:4; Nechemyah 3:15).
 * Integrated directly along the tower-free flat curtain span of the standing First Temple southern city wall
 * (`RISHON_WALLS[0]` `[-48, 680] -> [30, 661.4]`, cleanly >= 8 m clear of BOTH the SE corner tower at `(30, 661.4)`
 * and SW corner tower at `(-48, 680)` and strictly outside the `d = 1.40 m` outer curtain face).
 * Every actor, plinth-mounted brazier, and level-0 Gan HaMelech tree sits flush with 0.00 m float across 48/54/57.6 cm.
 */
function tzidkiyahuTwoWallsGate(stage: Staging): void {
  const land = stage.surveyed('Gate Between the Two Walls and Gan HaMelech');

  // Local frame aligned flush to the standing First Temple southern city wall `[-48, 680] -> [30, 661.4]`
  const ax = -48, az = 680, bx = 30, bz = 661.4;
  const wallLen = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / wallLen; // east-northeast along wall (+0.9727)
  const uz = (bz - az) / wallLen; // (-0.2320)
  const nx = -uz;                 // south-southeast outward normal (+0.2320)
  const nz = ux;                  // (+0.9727)
  const wallYaw = Math.atan2(-uz, ux);
  // Start local s at 2.0 m from the SW corner, on the level crest of Ir David. The SE corner tower sits at s = 78.2 m, down the slope.
  // All Scene 2 structures, braziers & actors stay within s ∈ [8, 45] (>= 6 m clear of the SW tower and >= 29 m of the SE tower).
  const sOrigin = 2.0;
  const toWorld = (s: number, d: number): readonly [number, number] => [
    ax + ux * (sOrigin + s) + nx * d,
    az + uz * (sOrigin + s) + nz * d,
  ];
  const worldToS = (x: number, z: number): number =>
    (x - ax) * ux + (z - az) * uz - sOrigin;

  // Piecewise-linear smooth walkway height sampled along corridor centerline (d = 4.2) so BOTH the
  // rendered continuous sloped ashlar pavement AND every actor share one exact surface height (`0.000 m` gap!)
  const sMin = 8.0;
  const sMax = 45.0;
  const sSamples = 18;
  const sampleYs: number[] = [];
  for (let i = 0; i <= sSamples; i++) {
    const s = lerp(sMin, sMax, i / sSamples);
    const [wx, wz] = toWorld(s, 4.2);
    sampleYs.push(drawnTerrainHeightAt(wx, wz) + 0.30);
  }
  const pavingTopY = (s: number): number => {
    const u = THREE.MathUtils.clamp((s - sMin) / (sMax - sMin), 0, 1) * sSamples;
    const i0 = Math.min(sSamples - 1, Math.floor(u));
    const f = u - i0;
    return lerp(sampleYs[i0]!, sampleYs[i0 + 1]!, f);
  };

  // Continuous smooth sloped ashlar flagstone walkway slab (`d ∈ [1.55, 6.85]`, cleanly clear of standing RISHON_WALLS[0] outer face at `d = 1.40`)
  const buildWalkwayMesh = (): THREE.Mesh => {
    const d0 = 1.55;
    const d1 = 6.85;
    const positions: number[] = [];
    const indices: number[] = [];
    const pushV = (x: number, y: number, z: number): number => {
      const id = positions.length / 3;
      positions.push(x, y, z);
      return id;
    };
    const topL: number[] = [], topR: number[] = [], botL: number[] = [], botR: number[] = [];
    for (let i = 0; i <= sSamples; i++) {
      const s = lerp(sMin, sMax, i / sSamples);
      const yTop = sampleYs[i]!;
      const [lx, lz] = toWorld(s, d0);
      const [rx, rz] = toWorld(s, d1);
      const yBot = Math.min(drawnTerrainHeightAt(lx, lz), drawnTerrainHeightAt(rx, rz)) - 3.6;
      topL.push(pushV(lx, yTop, lz));
      topR.push(pushV(rx, yTop, rz));
      botL.push(pushV(lx, yBot, lz));
      botR.push(pushV(rx, yBot, rz));
    }
    for (let i = 0; i < sSamples; i++) {
      indices.push(topL[i]!, topR[i]!, topR[i + 1]!, topL[i]!, topR[i + 1]!, topL[i + 1]!);
      indices.push(botR[i]!, botR[i + 1]!, topR[i + 1]!, botR[i]!, topR[i + 1]!, topR[i]!);
      indices.push(botL[i]!, topL[i]!, topL[i + 1]!, botL[i]!, topL[i + 1]!, botL[i + 1]!);
    }
    indices.push(botL[sSamples]!, topL[sSamples]!, topR[sSamples]!, botL[sSamples]!, topR[sSamples]!, botR[sSamples]!);
    indices.push(botR[0]!, topR[0]!, topL[0]!, botR[0]!, topL[0]!, botL[0]!);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, standard(finishes.stone[0], finishes.stone[1], finishes.stone[2]));
    mesh.name = 'Sha’ar Bein HaChomosayim paved walkway';
    mesh.receiveShadow = true;
    applyAshlarFinish(mesh, 2.6, finishes.stone[0]);
    return mesh;
  };
  stage.put(buildWalkwayMesh(), [0, 0, 0], 0, land);

  // Build wall-aligned double-wall masonry strictly clear of both curtain face (`d >= 1.50`) and SE corner tower
  const wallAligned = new THREE.Group();
  wallAligned.name = 'Sha’ar Bein HaChomosayim wall-aligned group';
  const [ox, oz] = toWorld(0, 0);
  wallAligned.position.set(ox, 0, oz);
  wallAligned.rotation.y = wallYaw;
  land.add(wallAligned);

  const arch = new PropModel();
  // Outer parallel fortification wall at d = 7.80 stopping cleanly at the gatehouse (`s = 32.0`)
  for (let i = 0; i < 8; i++) {
    const s0 = 8.4 + i * 2.95;
    const s1 = s0 + 3.03;
    const sm = (s0 + s1) * 0.5;
    const [wx, wz] = toWorld(sm, 7.80);
    const gY = drawnTerrainHeightAt(wx, wz);
    const topY = Math.max(gY, pavingTopY(sm)) + 5.1;
    const footY = gY - 5.5;
    arch.box('stone', [s1 - s0, topY - footY, 1.9], [sm, (topY + footY) * 0.5, 7.80]);
    if (i % 2 === 0) {
      arch.box('stone', [1.4, 0.76, 1.12], [sm, topY + 0.38, 8.10]);
      arch.box('stonePale', [1.5, 0.16, 1.22], [sm, topY + 0.82, 8.10]);
    }
  }
  // Inner-wall stone buttress facing cleanly outside `RISHON_WALLS[0]` (`d = 1.72`, `width = 0.44` -> `d ∈ [1.50, 1.94]`)
  for (let i = 0; i < 8; i++) {
    const s0 = 8.4 + i * 2.95;
    const s1 = s0 + 3.03;
    const sm = (s0 + s1) * 0.5;
    const [wx, wz] = toWorld(sm, 1.72);
    const gY = drawnTerrainHeightAt(wx, wz);
    const topY = Math.max(gY, pavingTopY(sm)) + 6.3;
    const footY = gY - 5.5;
    arch.box('stone', [s1 - s0, topY - footY, 0.44], [sm, (topY + footY) * 0.5, 1.72]);
  }

  // Eastern double-wall stone gatehouse portal at s = 32.0 (46 m clear of the SE corner tower at s = 78.2)
  const gateS = 32.0;
  const gateFloor = pavingTopY(gateS);
  const [gx, gz] = toWorld(gateS, 4.2);
  const gateFoot = drawnTerrainHeightAt(gx, gz) - 5.5;
  // North pier (`d ∈ [1.55, 2.75]`) stays strictly outside `RISHON_WALLS[0]` (`d = 1.40`); south pier (`d ∈ [6.65, 8.30]`).
  // Open cedar gate leaves & bronze bands swing wide parallel to the inner jambs (`leafYaw = ±0.14 rad`) so BOTH stay > 1.30 m strictly clear of `ir-david-rishon-stone`!
  for (const [pierD, pierW, doorSign] of [[2.15, 1.20, -1], [7.48, 1.65, 1]] as const) {
    arch.box('stone', [3.0, gateFloor + 7.2 - gateFoot, pierW], [gateS, (gateFloor + 7.2 + gateFoot) * 0.5, pierD]);
    arch.box('stonePale', [3.2, 0.26, pierW + 0.18], [gateS, gateFloor + 7.32, pierD]);
    const leafYaw = doorSign * 0.14;
    const lx = gateS - 0.12;
    const lz = doorSign < 0 ? 2.94 : 6.46;
    arch.add('cedar', new THREE.BoxGeometry(1.55, 4.15, 0.18).rotateY(leafYaw).translate(lx, gateFloor + 2.08, lz));
    arch.add('bronze', new THREE.BoxGeometry(1.58, 0.12, 0.22).rotateY(leafYaw).translate(lx, gateFloor + 1.05, lz));
    arch.add('bronze', new THREE.BoxGeometry(1.58, 0.12, 0.22).rotateY(leafYaw).translate(lx, gateFloor + 3.05, lz));
  }
  // Overhead cedar lintel beam & ashlar gatehouse parapet spanning cleanly between the two piers (`d ∈ [1.55, 8.30]`)
  arch.box('cedar', [3.1, 0.54, 6.5], [gateS, gateFloor + 4.85, 4.90]);
  arch.box('stone', [3.0, 2.05, 6.3], [gateS, gateFloor + 6.12, 4.90]);
  arch.box('stonePale', [3.2, 0.24, 6.5], [gateS, gateFloor + 7.24, 4.90]);

  // Level dressed-ashlar stone plinth blocks (0.94×0.94 m, flush under the 0.84 m brazier base) embedded into the sloped
  // walkway, leaving a 2.41 m open central lane (`d ∈ [3.42, 5.83]`) so all actors clear every brazier & plinth by >= 30 cm!
  const brazierSpecs: readonly (readonly [number, number])[] = [
    [gateS + 2.4, 2.95],
    [gateS + 2.4, 6.30],
    [gateS + 9.2, 2.95],
    [gateS + 9.2, 6.30],
  ];
  const brazierPlinthTops: number[] = [];
  for (const [bs, bd] of brazierSpecs) {
    const topY = pavingTopY(bs) + 0.08;
    const plinthH = 0.52;
    arch.box('stonePale', [0.94, plinthH, 0.94], [bs, topY - plinthH * 0.5, bd]);
    brazierPlinthTops.push(topY);
  }

  const gateGroup = arch.finish('Sha’ar Bein HaChomosayim double-walled gatehouse');
  applyAshlarFinish(gateGroup, 2.8, finishes.stone[0]);
  wallAligned.add(gateGroup);

  // Terraced Gan HaMelech (King's Garden) strictly outside walled Jerusalem (`level === 0`) on the southern crest over the Kidron!
  const garden = new PropModel();
  const terraceDefs: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
    { x0: -30.0, x1: -13.5, z0: 709.5, z1: 717.5 },
    { x0: -11.0, x1: 3.5, z0: 704.5, z1: 715.5 },
  ];
  const terraceTops: { x0: number; x1: number; z0: number; z1: number; surfaceY: number }[] = [];
  for (const t of terraceDefs) {
    const mx = (t.x0 + t.x1) * 0.5;
    const mz = (t.z0 + t.z1) * 0.5;
    const topY = Math.max(
      drawnTerrainHeightAt(t.x0, t.z0),
      drawnTerrainHeightAt(t.x1, t.z0),
      drawnTerrainHeightAt(t.x0, t.z1),
      drawnTerrainHeightAt(t.x1, t.z1),
      drawnTerrainHeightAt(mx, mz),
    ) + 0.14;
    const footY = Math.min(
      drawnTerrainHeightAt(t.x0, t.z0),
      drawnTerrainHeightAt(t.x1, t.z1),
      drawnTerrainHeightAt(t.x0, t.z1),
    ) - 4.4;
    garden.box('stoneWarm', [t.x1 - t.x0, topY - footY, t.z1 - t.z0], [mx, (topY + footY) * 0.5, mz]);
    const earthTopY = topY + 0.11;
    garden.box('earth', [t.x1 - t.x0 - 0.8, 0.12, t.z1 - t.z0 - 0.8], [mx, topY + 0.05, mz]);
    terraceTops.push({ ...t, surfaceY: earthTopY });
  }
  const gardenSurfaceAt = (x: number, z: number): number => {
    for (const t of terraceTops) {
      if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1) return t.surfaceY;
    }
    return drawnTerrainHeightAt(x, z);
  };

  // Lush dark Judean olive, fig & date-palm trees — 100% strictly in `level === 0` (`outside`),
  // each rooted flush onto its exact rendered terrace topsoil surface (`0.00 m` float/sink)!
  const gardenTrees: readonly (readonly [number, number, 'olive' | 'fig' | 'palm', number])[] = [
    [-26.5, 713.5, 'olive', 1.04],
    [-21.3, 712.2, 'fig', 1.00],
    [-16.5, 713.0, 'olive', 1.02],
    [-2.0, 706.8, 'olive', 1.05],
    [1.0, 711.0, 'palm', 1.02],
    [-3.7, 712.6, 'fig', 0.98],
    [-8.3, 709.0, 'palm', 1.00],
  ];
  const treeMeta: { x: number; y: number; z: number }[] = [];
  gardenTrees.forEach(([tx, tz, kind, scale], idx) => {
    const ty = gardenSurfaceAt(tx, tz);
    addGardenTree(garden, tx, ty, tz, kind, scale, idx + 1);
    treeMeta.push({ x: tx, y: ty, z: tz });
  });
  const gardenGroup = garden.finish('Gan HaMelech terraced grove');
  gardenGroup.userData.ganTrees = treeMeta;
  stage.put(gardenGroup, [0, 0, 0], 0, land);

  // Warm torch braziers seated flush atop their level stone plinths (`0.000 m` float around entire 360° rim!)
  const gateGlows: { at: Vec3; radius: number }[] = [];
  brazierSpecs.forEach(([bs, bd], idx) => {
    const [bx, bz] = toWorld(bs, bd);
    const by = brazierPlinthTops[idx]!;
    const brazier = watchBrazier(false);
    brazier.userData.storyBrazier = { x: bx, y: by, z: bz };
    stage.put(brazier, [bx / AMAH, by / AMAH, bz / AMAH], 0, land);
    gateGlows.push({ at: [bx / AMAH, (by + 1.22) / AMAH, bz / AMAH], radius: 2.4 });
  });
  embers(stage, gateGlows, undefined, land);

  // King Tzidkiyahu & faithful retinue emerging east-northeast straight out of the double-walled gatehouse
  // (strictly along s ∈ [28.4, 42.4] -> >= 26 m clear of BOTH city corner towers)
  const walkInLand = (
    role: Role,
    s0: number,
    s1: number,
    d: number,
    lbl?: BilingualText,
    tint?: number,
  ): DetailedHumanRig => {
    const [x0, z0] = toWorld(s0, d);
    const [x1, z1] = toWorld(s1, d);
    const rig = stage.walk(
      role,
      [x0 / AMAH, pavingTopY(s0) / AMAH, z0 / AMAH],
      [x1 / AMAH, pavingTopY(s1) / AMAH, z1 / AMAH],
      12.5,
      (xa, za) => pavingTopY(worldToS(xa * AMAH, za * AMAH)) / AMAH,
      lbl,
    );
    if (tint !== undefined) tintActorGarment(stage, rig, tint);
    land.add(rig.root);
    return rig;
  };

  const scout = walkInLand('pilgrim_biblical', 36.2, 42.4, 4.05, undefined, 0x2f3b4d);
  levelHold(stage, scout, buildShieldedLampProp(true), 'right', () => {
    scout.rightArm.rotation.x = -0.58;
    scout.rightForearm.rotation.x = -0.78;
  });

  const king = walkInLand('king_shlomo', 33.8, 40.0, 4.62, { en: 'King Tzidkiyahu', he: 'צדקיהו המלך' });
  levelHold(stage, king, buildShieldedLampProp(true), 'right', () => {
    king.rightArm.rotation.x = -0.56;
    king.rightForearm.rotation.x = -0.82;
  });

  const guard1 = walkInLand('pilgrim_biblical', 31.4, 37.6, 5.20, { en: 'Royal Retinue', he: 'אנשי המלך' }, 0x443930);
  equipPlainGuard(stage, guard1, false);

  const guard2 = walkInLand('pilgrim_biblical', 30.8, 37.0, 4.02, undefined, 0x38433c);
  levelHold(stage, guard2, buildShieldedLampProp(true), 'right', () => {
    guard2.rightArm.rotation.x = -0.54;
    guard2.rightForearm.rotation.x = -0.76;
  });

  const companion = walkInLand('pilgrim_biblical', 28.4, 34.6, 4.68, undefined, 0x4c4036);
  const bag = new PropModel();
  bag.oval('campcloth', [0.18, 0.21, 0.14], [0, -0.05, 0.04]);
  stage.grip(bag.finish('Retinue bundle'), leftPalm(companion));
}

/**
 * Scene 3: Inside Me'aras Tzidkiyahu (Rashi on II Melachim 25:4 — illustrative 3D reconstruction).
 * Self-contained (`hideTemple: true`) dry, dusty rock-cut Judean limestone karst cave corridor —
 * unmistakably distinct from Chizkiyahu's wet water tunnel — illuminated by warm baked per-vertex
 * torch bounce + rock-embedded wall sconces & carried torches (ZERO PointLights, `FrontSide`, indexed mesh).
 */
function tzidkiyahuCavePassage(stage: Staging): void {
  const xMin = -24;
  const xMax = 38;
  const xSegs = 64;
  const rSegs = 26;

  // Single parametric cave wall function shared by BOTH the vault mesh AND every wall lamp ledge (0.00 m gap!)
  const caveSurfaceAt = (x: number, a: number): { y: number; z: number; rockBump: number } => {
    const u = (x - xMin) / (xMax - xMin);
    const bendZ = Math.sin(u * Math.PI * 1.65) * 0.42;
    const ribPinch = 0.24 * Math.pow(Math.max(0, Math.sin(x * 0.58)), 3);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rockBump =
      0.26 * Math.sin(x * 0.47 + a * 3.0) +
      0.18 * Math.cos(x * 0.93 - a * 5.0) +
      0.11 * Math.sin(x * 1.75 + a * 7.0) +
      0.08 * Math.cos(x * 2.40 + a * 4.0);
    const halfW = 2.55 - ribPinch * 0.6 + (sa > -0.25 ? rockBump : rockBump * 0.22);
    const rawY = sa < -0.22 ? 0.0 : 1.78 + sa * (2.22 - ribPinch + rockBump * 0.72);
    return { y: Math.max(0.0, rawY), z: bendZ + ca * halfW, rockBump };
  };

  // Compute exact vault wall attachment points for all 6 oil-lamp niches directly from `caveSurfaceAt`
  const torchDefs: readonly (readonly [number, -1 | 1])[] = [
    [-10, -1], [-2, 1], [6, -1], [14, 1], [22, -1], [30, 1],
  ];
  const torchStations = torchDefs.map(([tx, side]) => {
    const surf = caveSurfaceAt(tx, side > 0 ? 0 : Math.PI);
    return { x: tx, y: surf.y, wallZ: surf.z, lampZ: surf.z - side * 0.16, side };
  });

  const ringCount = xSegs + 1;
  const ringVerts = rSegs + 1;
  const vCount = ringCount * ringVerts;
  const positions = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);
  const indices: number[] = [];

  for (let ix = 0; ix <= xSegs; ix++) {
    const u = ix / xSegs;
    const x = lerp(xMin, xMax, u);
    for (let ir = 0; ir <= rSegs; ir++) {
      const a = (ir / rSegs) * TAU; // 0 = +Z right wall, PI/2 = ceiling, PI = -Z left wall, 3PI/2 = floor
      const { y, z, rockBump } = caveSurfaceAt(x, a);
      const vi = ix * ringVerts + ir;
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = z;

      // Warm dry chalkstone & desert ochre karst base + radial torchlight bounce (ZERO cool/wet tints!)
      let light = 0.28;
      for (const st of torchStations) {
        const d2 = (x - st.x) ** 2 + (y - st.y) ** 2 + (z - st.lampZ) ** 2;
        light += 0.96 / (1 + d2 * 0.075);
      }
      const isFloor = y < 0.14;
      const strata = 0.86 + 0.14 * Math.sin(y * 6.4 + x * 0.22 + rockBump * 2.5);
      const crevice = 0.90 + 0.10 * Math.tanh(rockBump * 3.0);
      colors[vi * 3] = Math.min(1.0, (isFloor ? 0.44 + 0.44 * light : 0.36 + 0.56 * light) * strata * crevice);
      colors[vi * 3 + 1] = Math.min(1.0, (isFloor ? 0.34 + 0.32 * light : 0.28 + 0.40 * light) * strata * crevice);
      colors[vi * 3 + 2] = Math.min(1.0, (isFloor ? 0.22 + 0.17 * light : 0.19 + 0.20 * light) * strata * crevice);
    }
  }

  for (let ix = 0; ix < xSegs; ix++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = ix * ringVerts + ir;
      const b = (ix + 1) * ringVerts + ir;
      const c = (ix + 1) * ringVerts + (ir + 1);
      const d = ix * ringVerts + (ir + 1);
      // Inward-facing CCW winding so `THREE.FrontSide` renders the interior walls & vault cleanly!
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const caveGeo = new THREE.BufferGeometry();
  caveGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  caveGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  caveGeo.setIndex(indices);
  caveGeo.computeVertexNormals();

  const caveMat = standard(0xffffff, 0.96, 0.0, true);
  caveMat.emissive.setHex(0x311e0e);
  caveMat.emissiveIntensity = 0.44;
  const caveMesh = new THREE.Mesh(caveGeo, caveMat);
  caveMesh.name = 'Me’aras Tzidkiyahu dry karst cave vault';
  caveMesh.castShadow = false;
  caveMesh.receiveShadow = true;
  stage.put(caveMesh, [0, 0, 0]);

  // Closed dark rock end-caps + angular fractured limestone scree chunks & wall-embedded oil-lamp ledges
  const detail = new PropModel();
  detail.box('char', [0.8, 5.2, 7.2], [xMin + 0.3, 2.2, 0]);
  detail.box('char', [0.8, 5.2, 7.2], [xMax - 0.3, 2.2, 0]);
  for (let i = 0; i < 24; i++) {
    const sx = xMin + 3 + i * 2.45;
    const side = i % 2 ? 1 : -1;
    const wallAtFloor = caveSurfaceAt(sx, side > 0 ? -0.2 : Math.PI + 0.2).z;
    const sz = wallAtFloor - side * (0.28 + (i % 3) * 0.08);
    const rx = 0.24 + (i % 4) * 0.07;
    const ry = 0.13 + (i % 3) * 0.05;
    const rz = 0.20 + ((i + 1) % 3) * 0.06;
    detail.add(
      i % 2 ? 'caveRock' : 'stoneWarm',
      new THREE.DodecahedronGeometry(1, 0)
        .rotateY(i * 0.87)
        .rotateZ((i % 3) * 0.25)
        .scale(rx, ry, rz)
        .translate(sx, ry * 0.45, sz),
    );
  }
  // Rock-cut wall ledges keyed 38 cm deep INTO the actual generated cave wall (`0.00 m` gap!)
  const wallEmbers: { at: Vec3; radius: number }[] = [];
  const ledgeMeta: { x: number; y: number; wallZ: number; lampZ: number; side: number }[] = [];
  for (const st of torchStations) {
    // Shelf spans from `wallZ + side * 0.38` (embedded inside vault rock) to `wallZ - side * 0.32` (32 cm shelf)
    const shelfCenterZ = st.wallZ + st.side * 0.03;
    detail.box('caveRock', [0.56, 0.16, 0.70], [st.x, st.y - 0.16, shelfCenterZ]);
    detail.add('caveRock', new THREE.DodecahedronGeometry(1, 0).scale(0.32, 0.13, 0.34).translate(st.x, st.y - 0.22, st.wallZ + st.side * 0.06));
    detail.add('clay', new THREE.CylinderGeometry(0.11, 0.075, 0.10, 10).translate(st.x, st.y - 0.03, st.lampZ));
    wallEmbers.push({ at: [st.x / AMAH, (st.y + 0.09) / AMAH, st.lampZ / AMAH], radius: 1.75 });
    ledgeMeta.push({ x: st.x, y: st.y, wallZ: st.wallZ, lampZ: st.lampZ, side: st.side });
  }
  const caveProps = detail.finish('Dry karst rubble and oil-lamp ledges');
  caveProps.userData.caveLedges = ledgeMeta;
  stage.put(caveProps, [0, 0, 0]);
  embers(stage, wallEmbers);

  // Actors walking eastward (+X) through the dry subterranean passage by torchlight
  const scout = stage.walk('pilgrim_biblical', [-1.5, 0.02, -1.7], [21.5, 0.02, -1.7], 12.5);
  tintActorGarment(stage, scout, 0x3b4452);
  const scoutTorch = buildCaveTorchProp();
  levelHold(stage, scout, scoutTorch, 'right', () => {
    scout.rightArm.rotation.set(-0.46, 0, -0.34);
    scout.rightForearm.rotation.set(-0.62, 0, 0.18);
  });

  const king = stage.walk('king_shlomo', [-7.5, 0.02, 0.0], [15.5, 0.02, 0.0], 12.5, undefined,
    { en: 'King Tzidkiyahu', he: 'צדקיהו המלך' });
  levelHold(stage, king, buildShieldedLampProp(true), 'right', () => {
    king.rightArm.rotation.x = -0.58;
    king.rightForearm.rotation.x = -0.82;
  });

  const guard1 = stage.walk('pilgrim_biblical', [-12.0, 0.02, 1.7], [11.0, 0.02, 1.7], 12.5, undefined,
    { en: 'Royal Retinue', he: 'אנשי המלך' });
  tintActorGarment(stage, guard1, 0x4c4034);
  levelHold(stage, guard1, buildShieldedLampProp(true), 'right', () => {
    guard1.rightArm.rotation.x = -0.56;
    guard1.rightForearm.rotation.x = -0.78;
  });

  const guard2 = stage.walk('pilgrim_biblical', [-16.5, 0.02, -1.4], [6.5, 0.02, -1.4], 12.5);
  tintActorGarment(stage, guard2, 0x3a463c);
  equipPlainGuard(stage, guard2, false);

  const guard3 = stage.walk('pilgrim_biblical', [-20.5, 0.02, 1.2], [2.5, 0.02, 1.2], 12.5);
  tintActorGarment(stage, guard3, 0x52463d);
  levelHold(stage, guard3, buildShieldedLampProp(true), 'right', () => {
    guard3.rightArm.rotation.x = -0.56;
    guard3.rightForearm.rotation.x = -0.78;
  });

  // Soft moving warm halo tracking the lead scout's torch & King Tzidkiyahu's lamp
  const movingGlow = veil(stage, 'Cave torch aura', 4, 0xff9a38, THREE.AdditiveBlending, [0, 0, 0]);
  const tipPos = new THREE.Vector3();
  stage.animate((elapsed) => {
    scoutTorch.getWorldPosition(tipPos);
    const f1 = 0.86 + 0.14 * Math.sin(elapsed * 6.2);
    movingGlow.set(0, tipPos.x, tipPos.y + 0.62, tipPos.z, 0.72 * f1, 0.78 * f1, 0.68 * f1);
    movingGlow.set(1, tipPos.x, tipPos.y + 0.58, tipPos.z, 1.45 * f1, 1.25 * f1, 0.30 * f1);
    king.handHold.getWorldPosition(tipPos);
    const f2 = 0.88 + 0.12 * Math.sin(elapsed * 4.8 + 1.2);
    movingGlow.set(2, tipPos.x, tipPos.y - 0.05, tipPos.z, 0.52 * f2, 0.52 * f2, 0.56 * f2);
    movingGlow.set(3, tipPos.x, tipPos.y - 0.05, tipPos.z, 1.05 * f2, 0.90 * f2, 0.22 * f2);
  });
}

/**
 * Builds an indexed, sculpted craggy Judean desert limestone escarpment with a natural cave recess
 * and a prominent, unobstructed upper rocky table directly above the cave opening (`x ∈ [-9.0, -5.1], z ∈ [-2.4, +1.8], y = 5.60 m`)
 * while sloping the foreground cliff (`z > +1.8`) cleanly lower so all four hooves & the entire silhouette of the deer (tzvi)
 * stand flush on rock (`0.00 m` gap!) against the twilight sky from every camera angle.
 */
function buildArvosCliffMesh(): THREE.Mesh {
  const zSegs = 48;
  const hSegs = 26;
  const zMin = -20;
  const zMax = 20;
  const SHELF_Y = 5.60;
  const vCount = (zSegs + 1) * (hSegs + 1);
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx: number[] = [];

  for (let iz = 0; iz <= zSegs; iz++) {
    const uz = iz / zSegs;
    const z = lerp(zMin, zMax, uz);
    // Exact flat shelf plateau (`shelfFlat === 1`) across z ∈ [-2.4, +1.8]; foreground (`z > 1.8`) stays well below SHELF_Y!
    const zDist = Math.max(0, Math.abs(z + 0.3) - 2.1);
    const shelfFlat = 1 - THREE.MathUtils.smoothstep(zDist, 0, 2.6);
    const endTaper = Math.sin(uz * Math.PI);
    const northRise = z < -1.8 ? 1.10 * Math.pow(Math.min(1, (-z - 1.8) / 10), 0.72) : 0;
    const southDrop = z > 1.8 ? -1.40 * THREE.MathUtils.smoothstep(z, 1.8, 12.0) : 0;
    const naturalRidge = 1.65 + 3.20 * Math.pow(endTaper, 0.65) + northRise + southDrop + 0.32 * Math.sin(z * 0.34);
    const ridgeH = lerp(naturalRidge, SHELF_Y, shelfFlat);

    for (let ih = 0; ih <= hSegs; ih++) {
      const vh = ih / hSegs; // 0..0.58 = steep cliff face; 0.58..0.82 = flat horizontal deer table; 0.82..1.0 = back slope
      let y: number;
      let baseX: number;
      let onTable = false;
      if (vh <= 0.58) {
        const t = vh / 0.58;
        y = lerp(-0.35, ridgeH, t);
        baseX = lerp(-3.6, -5.1, Math.pow(t, 0.85)) - 2.4 * (1 - endTaper) * (1 - shelfFlat);
      } else if (vh <= 0.82) {
        const t = (vh - 0.58) / 0.24;
        onTable = true;
        // Strictly level rock table (`y === SHELF_Y` everywhere on the deer shelf from x = -5.1 back to x = -9.0!)
        y = lerp(ridgeH - t * 0.35, SHELF_Y, shelfFlat);
        baseX = lerp(-5.1, -9.0, t) - 2.4 * (1 - endTaper) * (1 - shelfFlat);
      } else {
        const t = (vh - 0.82) / 0.18;
        y = lerp(ridgeH - 0.35, SHELF_Y, shelfFlat) - t * 1.4;
        baseX = lerp(-9.0, -16.5, t) - 2.4 * (1 - endTaper) * (1 - shelfFlat);
      }

      // Natural arched cave recess carved deep into the cliff face around z = 0, y ∈ [0, 3.35]
      const caveZ = z / 2.25;
      const caveY = Math.max(0, y) / 3.35;
      const archR2 = caveZ * caveZ + caveY * caveY;
      const inCave = vh < 0.52 && y < 3.45 && archR2 < 1.15 ? Math.max(0, 1 - archR2 / 1.15) : 0;
      const recessDepth = inCave * inCave * 5.6;

      // Craggy stratified Judean limestone outcrops (strictly 0 on the flat deer table so hooves rest at exact SHELF_Y!)
      const cragAmp = (onTable && shelfFlat > 0.01 ? 1 - shelfFlat : 1 - shelfFlat * (vh > 0.50 ? 0.92 : 0.25)) * (1 - inCave * 0.7);
      const crag = cragAmp * (
        0.56 * Math.sin(z * 0.52 + y * 0.78) +
        0.32 * Math.cos(z * 1.15 - y * 1.35) +
        0.20 * Math.sin(z * 2.10 + y * 2.45)
      );
      const strataLedge = 0.24 * Math.sin(y * 3.8 + z * 0.14) * cragAmp;
      const x = baseX - recessDepth + crag + strataLedge;

      const vi = iz * (hSegs + 1) + ih;
      pos[vi * 3] = x;
      pos[vi * 3 + 1] = y;
      pos[vi * 3 + 2] = z;

      const strataBand = 0.82 + 0.18 * Math.sin(y * 4.6 + z * 0.18 + crag);
      const heightLight = 0.72 + 0.34 * THREE.MathUtils.clamp(y / 6.5, 0, 1);
      const caveDark = 1 - Math.min(0.88, inCave * 1.35);
      const rimMoon = vh >= 0.55 && vh <= 0.82 ? 1.12 : 1.0;
      col[vi * 3] = Math.min(1, 0.58 * strataBand * heightLight * caveDark * rimMoon);
      col[vi * 3 + 1] = Math.min(1, 0.49 * strataBand * heightLight * caveDark * rimMoon);
      col[vi * 3 + 2] = Math.min(1, 0.38 * strataBand * heightLight * caveDark * rimMoon);
    }
  }

  for (let iz = 0; iz < zSegs; iz++) {
    for (let ih = 0; ih < hSegs; ih++) {
      const a = iz * (hSegs + 1) + ih;
      const b = (iz + 1) * (hSegs + 1) + ih;
      const c = (iz + 1) * (hSegs + 1) + (ih + 1);
      const d = iz * (hSegs + 1) + (ih + 1);
      idx.push(a, d, b);
      idx.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = standard(0xffffff, 0.96, 0.0, true);
  mat.emissive.setHex(0x18130d);
  mat.emissiveIntensity = 0.35;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Arvos Yericho desert escarpment and cave mouth';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Scene 4: Moonlit Arvos Yericho & the Deer Above the Cave Mouth
 * (II Melachim 25:5; Rashi on 25:4; Yechezkel 12:12–13; Eichah 4:20 per R. Yosef Kara).
 * Self-contained (`hideTemple: true`), reverent & dignified (zero violence/gore, zero non-Torah iconography).
 */
function tzidkiyahuArvosYericho(stage: Staging): void {
  // Sculpted natural craggy Judean desert cliffside & recessed arched cave mouth
  const cliffMesh = buildArvosCliffMesh();
  stage.put(cliffMesh, [0, 0, 0]);

  const terrain = new PropModel();
  // Broad moonlit desert plain of Arvos Yericho
  terrain.box('desertSand', [120, 0.6, 110], [8, -0.3, 0]);
  // Dark floor & deep shadow plug inside the arched cave mouth
  terrain.box('char', [2.8, 3.1, 3.6], [-8.8, 1.55, 0]);
  terrain.box('caveFloor', [5.2, 0.14, 3.6], [-5.2, 0.04, 0]);
  // Raised rocky desert ridge embankment on the north-northeast (`x = 2..8, z = -11..-15`)
  // keeping pursuers >= 12 m from Tzidkiyahu while framing ALL 4 subjects inside 390x844 mobile portrait AND desktop!
  terrain.add('desertSand', new THREE.CylinderGeometry(6.8, 11.2, 1.45, 14).scale(1.15, 1, 0.72).translate(3.2, 0.72, -13.0));
  terrain.add('earth', new THREE.CylinderGeometry(5.6, 8.2, 0.14, 12).scale(1.12, 1, 0.68).translate(3.2, 1.42, -13.0));

  // Angular faceted limestone outcrops & dry desert scrub flanking the cave mouth & desert plain (zero smooth ovals!)
  const crags: readonly (readonly [number, number, number, number])[] = [
    [-3.1, 3.4, 1.15, 0.55], [-2.8, -3.5, 1.05, 0.48], [-1.2, 6.2, 0.92, 0.42],
    [2.6, 5.2, 0.68, 0.34], [5.4, 4.1, 0.58, 0.28], [0.4, -6.4, 0.72, 0.34],
    [11.5, -5.2, 0.85, 0.38], [14.8, -14.2, 1.25, 0.62], [-2.5, -10.5, 1.35, 0.66],
    [-3.2, 10.4, 1.25, 0.58], [7.8, 7.6, 0.72, 0.32],
  ];
  crags.forEach(([bx, bz, s, h], i) => {
    terrain.add(
      i % 2 ? 'caveRock' : 'stoneWarm',
      new THREE.DodecahedronGeometry(1, 0)
        .rotateY(i * 1.12)
        .rotateX((i % 3) * 0.22)
        .scale(s * 1.2, h, s * 0.92)
        .translate(bx, h * 0.42, bz),
    );
  });
  for (const [sx, sz, sc] of [[-2.0, 4.5, 0.55], [1.2, -5.0, 0.48], [4.2, 3.2, 0.44], [8.8, -6.2, 0.52]] as const) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + sx;
      terrain.rod('hyssop', [sx, 0, sz], [sx + Math.cos(a) * 0.42 * sc, 0.48 * sc, sz + Math.sin(a) * 0.42 * sc], 0.032, 0.014);
    }
  }
  const jerichoPalms: readonly (readonly [number, number, number])[] = [
    [24, -18, 1.05], [29, -13, 0.95], [32, -7, 1.10], [30, 1, 0.92], [35, 6, 1.02],
  ];
  for (let i = 0; i < jerichoPalms.length; i++) {
    const [px, pz, sc] = jerichoPalms[i]!;
    addGardenTree(terrain, px, 0, pz, 'palm', sc, i + 10);
  }
  stage.put(terrain.finish('Arvos Yericho desert plain and outcrops'), [0, 0, 0]);

  // Sculpted Deer (Tzvi — Rashi on II Melachim 25:4) seated flush (`0.000 m` gap!) near the crisp front brow
  // of the flat rock table (`x = -6.00, z = -0.25, y = 5.60 m`, table spans x ∈ [-9.0, -5.1], z ∈ [-2.4, +1.8])
  // so ALL 4 hooves remain 100% unobstructed through t = 14 s!
  const { group: deerGroup, headPivot: deerHead } = buildTzviDeer();
  deerGroup.scale.setScalar(1.26);
  stage.put(deerGroup, [-6.00 / AMAH, 5.60 / AMAH, -0.25 / AMAH], 1.18);
  stage.animate((elapsed) => {
    deerHead.rotation.y = Math.sin(elapsed * 0.85) * 0.24 - 0.12;
    deerHead.rotation.x = 0.08 + Math.sin(elapsed * 1.3) * 0.05;
  });

  // King Tzidkiyahu pausing in dignified royal stillness at the threshold of the rocky cave mouth
  const king = stage.actor('king_shlomo', [-2.0 / AMAH, 0.02, 0.4 / AMAH], [3.2 / AMAH, -12.8 / AMAH], 'idle',
    { en: 'King Tzidkiyahu', he: 'צדקיהו המלך' });
  levelHold(stage, king, buildShieldedLampProp(true), 'right', (elapsed) => {
    king.head.rotation.x = -0.14 + Math.sin(elapsed * 0.7) * 0.03;
    king.rightArm.rotation.x = -0.48;
    king.rightForearm.rotation.x = -0.82;
  });

  // Two faithful companions standing quietly beside the rocky threshold
  const comp1 = stage.actor('pilgrim_biblical', [-3.4 / AMAH, 0.02, -1.2 / AMAH], [3.2 / AMAH, -12.8 / AMAH], 'idle');
  tintActorGarment(stage, comp1, 0x3e4752);
  const comp2 = stage.actor('pilgrim_biblical', [-3.2 / AMAH, 0.02, 1.8 / AMAH], [3.2 / AMAH, -12.8 / AMAH], 'idle');
  tintActorGarment(stage, comp2, 0x4c4036);

  // Babylonian cavalry & torch-bearing pursuers cresting the raised desert ridge (`y = 1.46 m`, >= 12.6 m away).
  // H-B: Dedicated mounted short riding tunic (standing skirt trimmed cleanly at waist y >= 0.78 on an owned geometry
  // clone), sculpted rear-draped cloak over the horse rump, and straddling armored riding legs/boots clearing the
  // 0.27 m horse barrel completely (`0` garment or leg vertices inside horse barrel or hanging below horse belly!).
  const ridgeY = 1.46;
  const horseX = 2.6;
  const horseZ = -12.8;
  const horseGroup = buildDesertHorse();
  stage.put(horseGroup, [horseX / AMAH, ridgeY / AMAH, horseZ / AMAH], facing(horseX, horseZ, -6.7, -0.3));
  const rider = stage.actor('pilgrim_biblical', [horseX / AMAH, (ridgeY + 0.90) / AMAH, horseZ / AMAH], [-6.7 / AMAH, -0.3 / AMAH], 'idle',
    { en: 'Babylonian Pursuers', he: 'חיל הכשדים' }, 2.15);
  rider.root.name = 'Babylonian mounted cavalry rider';
  tintActorGarment(stage, rider, 0x352e2a);

  // Trim the standing lower skirt (`bone === 1` and `y < 0.78`) off a dedicated geometry clone so ZERO tunic
  // vertices penetrate the horse barrel or hang below the horse belly (leaving shared HumanAssetBank untouched!).
  rider.root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh) || obj.name === 'proc-head-cloth') return;
    const srcGeo = obj.geometry;
    const posAttr = srcGeo.getAttribute('position');
    const siAttr = srcGeo.getAttribute('skinIndex');
    if (!posAttr || !siAttr) return;
    const isTrimmedVertex = (vi: number): boolean => siAttr.getX(vi) === 1 && posAttr.getY(vi) < 0.78;
    const cloneGeo = srcGeo.clone();
    if (cloneGeo.index) {
      const srcIdx = cloneGeo.index.array;
      const kept: number[] = [];
      for (let i = 0; i < srcIdx.length; i += 3) {
        const a = srcIdx[i]!;
        const b = srcIdx[i + 1]!;
        const c = srcIdx[i + 2]!;
        if (isTrimmedVertex(a) || isTrimmedVertex(b) || isTrimmedVertex(c)) continue;
        kept.push(a, b, c);
      }
      cloneGeo.setIndex(kept);
    }
    obj.geometry = cloneGeo;
    stage.cleanup(() => cloneGeo.dispose());
  });

  // Sculpted mounted cuirass waist belt + sleek sloped soldier cloak hugging back down onto saddle cantle (strictly above horse rump!)
  const riderTack = new PropModel();
  riderTack.add('darkleather', new THREE.CylinderGeometry(0.185, 0.205, 0.14, 14).scale(1.06, 1, 0.82).translate(0, 0.04, 0));
  riderTack.add('darkleather', new THREE.BoxGeometry(0.32, 0.44, 0.055).rotateX(0.28).translate(0, 0.24, -0.19));
  riderTack.box('bronze', [0.30, 0.05, 0.04], [0, 0.06, 0.16]);
  stage.grip(riderTack.finish('Mounted cuirass belt and rear cloak'), rider.torso);

  // Sculpted riding breeches & leather riding boots mounted on the straddling leg & shin bones (cleanly outside horse barrel!)
  for (const [legBone, shinBone, labelSide] of [
    [rider.leftLeg, rider.leftShin, 'left'],
    [rider.rightLeg, rider.rightShin, 'right'],
  ] as const) {
    const thighProp = new PropModel();
    thighProp.rod('darkleather', [0, -0.02, 0], [0, -0.40, 0], 0.072, 0.058);
    stage.grip(thighProp.finish(`Mounted riding thigh (${labelSide})`), legBone);

    const bootProp = new PropModel();
    bootProp.rod('char', [0, 0.02, 0], [0, -0.34, 0], 0.055, 0.044);
    bootProp.box('char', [0.085, 0.065, 0.17], [0, -0.36, 0.045]);
    stage.grip(bootProp.finish(`Mounted riding boot (${labelSide})`), shinBone);
  }

  const riderTorch = buildCaveTorchProp();
  levelHold(stage, rider, riderTorch, 'right', () => {
    // Seated straddle pose: hips atop saddlecloth (`y_world = ridgeY + 1.70 m`), thighs & boots strictly outside 0.27 m horse barrel & above 0.93 m belly
    rider.leftLeg.position.set(0.28, 0.80, 0.04);
    rider.rightLeg.position.set(-0.28, 0.80, 0.04);
    rider.leftLeg.rotation.set(-0.46, 0, 0.40);
    rider.rightLeg.rotation.set(-0.46, 0, -0.40);
    rider.leftShin.rotation.set(0.54, 0, -0.36);
    rider.rightShin.rotation.set(0.54, 0, 0.36);
    rider.torso.rotation.x = 0.08;
    rider.rightArm.rotation.set(-1.12, 0, -0.25);
    rider.rightForearm.rotation.set(-0.42, 0, 0.12);
    rider.leftArm.rotation.x = -0.68;
    rider.leftForearm.rotation.x = -0.62;
  });

  const pursuerSpots: readonly (readonly [number, number, number, number, boolean, number])[] = [
    [1.1, -11.8, 0.4, -10.8, true, 0x3a3530],
    [2.2, -14.2, 1.5, -13.2, false, 0x473a31],
    [4.4, -12.0, 3.6, -11.0, true, 0x2f363c],
    [5.6, -13.8, 4.6, -12.8, false, 0x423830],
    [3.8, -10.6, 3.0, -9.8, true, 0x38322e],
  ];
  const heldTorches: THREE.Object3D[] = [riderTorch];
  for (const [x0, z0, x1, z1, hasTorch, tint] of pursuerSpots) {
    const soldier = stage.walk('pilgrim_biblical', [x0 / AMAH, ridgeY / AMAH, z0 / AMAH], [x1 / AMAH, ridgeY / AMAH, z1 / AMAH], 13.5);
    tintActorGarment(stage, soldier, tint);
    if (hasTorch) {
      const tProp = buildCaveTorchProp();
      levelHold(stage, soldier, tProp, 'right', () => {
        soldier.rightArm.rotation.set(-0.98, 0, -0.24);
        soldier.rightForearm.rotation.set(-0.48, 0, 0.14);
      });
      heldTorches.push(tProp);
    } else {
      equipPlainGuard(stage, soldier, true);
    }
  }

  // Flickering torch halos following the Babylonian pursuers across the moonlit plain
  const torchGlow = veil(stage, 'Pursuer torch glow', heldTorches.length * 2, 0xff9230, THREE.AdditiveBlending, [0, 0, 0]);
  const wp = new THREE.Vector3();
  stage.animate((elapsed) => {
    heldTorches.forEach((tr, idx) => {
      tr.getWorldPosition(wp);
      const fl = 0.85 + 0.15 * Math.sin(elapsed * 5.8 + idx * 1.4);
      torchGlow.set(idx * 2, wp.x, wp.y + 0.62, wp.z, 0.72 * fl, 0.78 * fl, 0.76 * fl);
      torchGlow.set(idx * 2 + 1, wp.x, wp.y + 0.56, wp.z, 1.55 * fl, 1.35 * fl, 0.34 * fl);
    });
  });
}

const scenes = {
  tzidkiyahu_breach_night: tzidkiyahuBreachNight,
  tzidkiyahu_two_walls_gate: tzidkiyahuTwoWallsGate,
  tzidkiyahu_cave_passage: tzidkiyahuCavePassage,
  tzidkiyahu_arvos_yericho: tzidkiyahuArvosYericho,
  ezra_wooden_tower: stage => waterGate(stage, 'read'),
  ezra_amen_translation: stage => waterGate(stage, 'amen'),
  ezra_chedvas_hashem: stage => waterGate(stage, 'joy'),
  ezra_sukkos_booths: waterGateBooths,
  nasi_weekday_shut_gate: stage => innerGateDoors(stage, false),
  nasi_shabbos_east_open: stage => nasiGate(stage, false),
  nasi_threshold_offering: stage => nasiGate(stage, true),
  nasi_north_south_pilgrims: pilgrimageLanes,
  kibbutz_global_arrival: globalArrival,
  kibbutz_kohanim_duchan: duchanAscent,
  kibbutz_birkas_kohanim: stage => duchanBlessing(stage, false),
  kibbutz_house_of_prayer: stage => duchanBlessing(stage, true),
  metzora_chamber_exit: metzoraChamberExit,
  metzora_fifteen_steps: metzoraFifteenSteps,
  metzora_nikanor_rite: metzoraNikanorRite,
  metzora_restored_family: metzoraRestoredFamily,
  vestments_eight_garments: vestmentsEightGarments,
  vestments_choshen_ephod: vestmentsChoshenEphod,
  vestments_tzitz_forehead: vestmentsTzitzForehead,
  vestments_meil_bells: vestmentsMeilBells,
  shekel_adar_proclamation: shekelAdarProclamation,
  shekel_pocketless_entry: shekelPocketlessEntry,
  shekel_alef_beis_gimmel: shekelAlefBeisGimmel,
  shekel_equal_tamid: shekelEqualTamid,
  omer_kidron_reaping: omerHarvest,
  omer_thirteen_sieves: omerSieves,
  omer_tenufah_waving: stage => omerWave(stage, false),
  omer_shtei_halechem: stage => omerWave(stage, true),
  miracle_straight_smoke: stage => altarMiracle(stage, false),
  miracle_rain_altar_fire: stage => altarMiracle(stage, true),
  miracle_standing_prostrating: spaciousBowing,
  miracle_spotless_azarah: spotlessTables,
  choni_adar_drought: stage => choniPrayer(stage, 'dry'),
  choni_chalk_circle: stage => choniPrayer(stage, 'circle'),
  choni_rain_of_blessing: stage => choniPrayer(stage, 'rain'),
  choni_thanksgiving_mount: choniThanks,
  chashmonaim_stone_council: stoneCouncil,
  chashmonaim_moked_storage: stoneStorage,
  chashmonaim_new_whole_stones: wholeStones,
  chashmonaim_whitewash_tamid: whitewashTamid,
  gamla_boxwood_lots: stage => gamlaLots(stage, 'wood'),
  gamla_golden_lots: stage => gamlaLots(stage, 'gift'),
  gamla_yom_kippur_draw: stage => gamlaLots(stage, 'draw'),
  gamla_torah_schools: gamlaSchools,
  garmu_lechem_bakery: stage => bakery(stage, false),
  avtinas_ketores_chamber: avtinasChamber,
  artisans_return_humility: stage => bakery(stage, true),
  artisans_pure_children: artisansFamilies,
  kamtzar_four_quills: stage => studyLectern(stage, true),
  pabi_avodah_integrity: pabiIntegrity,
  sages_measure_legacy: stage => studyLectern(stage, false),
  zecher_tzaddik_livrachah: zecherTzaddik,
  nakdimon_parched_pilgrims: stage => nakdimonPlaza(stage, 'dry'),
  nakdimon_creditor_deadline: stage => nakdimonPlaza(stage, 'deadline'),
  nakdimon_mikdash_prayer: nakdimonPrayer,
  nakdimon_rain_and_sun: stage => nakdimonPlaza(stage, 'rain'),
  payis_predawn_race: (stage: Staging) => payisAscent(stage, true),
  payis_ramp_slip: payisRampSlip,
  payis_gazis_circle: payisGazisCircle,
  payis_peaceful_service: (stage: Staging) => payisAscent(stage, false),
  helene_hoist_disc: heleneHoistDisc,
  helene_sunrise_flash: heleneSunriseFlash,
  helene_sotah_tablet: heleneSotahTablet,
  helene_remembered_good: heleneRememberedGood,
  katin_twelve_spigots: katinTwelveSpigots,
  katin_linah_problem: katinLinahProblem,
  katin_muchni_dusk: (stage: Staging) => katinMuchni(stage, false),
  katin_dawn_raise: (stage: Staging) => katinMuchni(stage, true),
  bava_debate_yom_tov: bavaDebate,
  bava_three_thousand: bavaFlock,
  bava_hillel_semichah: bavaSemichah,
  bava_shalmei_simchah: bavaSimchah,
  yochanan_enters_kodesh: (stage: Staging) => whiteLinen(stage, yochanan, -92),
  yochanan_traksin_hush: (stage: Staging) => devir(stage, yochanan, 'pour'),
  yochanan_bas_kol_voice: (stage: Staging) => devir(stage, yochanan, 'voice'),
  yochanan_records_hour: recordHour,
  yishmael_white_linen: (stage: Staging) => whiteLinen(stage, yishmael, -100),
  yishmael_ketores_devir: (stage: Staging) => devir(stage, yishmael, 'set_and_pour'),
  yishmael_barcheni: (stage: Staging) => devir(stage, yishmael, 'veil'),
  yishmael_mercy_blessing: (stage: Staging) => devir(stage, yishmael, 'bless'),
  rybz_doors_open: doorsOpen,
  rybz_heichal_rebuke: heichalRebuke,
  rybz_yavneh_request: yavnehRequest,
  rybz_torah_rebuilds: torahRebuilds,
  hillel_shabbos_question: hillelQuestion,
  hillel_three_proofs: hillelProofs,
  hillel_knife_fleece: hillelFleece,
  hillel_crowned_nasi: hillelNasi,
  kamtza_blemish_found: kamtzaCalf,
  kamtza_sages_dilemma: kamtzaDebate,
  kamtza_zechariah_pause: kamtzaPause,
  kamtza_ahavas_yisrael: kamtzaUnity,
  dir_sorting_wood: dirSorting,
  dir_raised_tile: stage => dirTile(stage, 'inspect'),
  dir_silent_secret: stage => dirTile(stage, 'turn'),
  dir_hidden_matmoniyos: stage => dirTile(stage, 'memory'),
  yechezkel_six_amah_reed: yechezkelReed,
  yechezkel_gate_chambers: yechezkelGate,
  yechezkel_inner_court: yechezkelCourt,
  yechezkel_write_design: yechezkelDesign,
  river_threshold_trickle: riverThreshold,
  river_ankle_to_waist: riverDepths,
  river_healing_orchards: riverOrchards,
  river_dead_sea_healed: riverHealed,
  nikanor_harbor: nikanorHarbor,
  nikanor_hoist: nikanorHoist,
  nikanor_sages: nikanorSages,
  nikanor_gleam: nikanorGleam,
  gazis_ascent: gazisAscent,
  gazis_semicircle: (stage: Staging) => gazisCourt(stage, false),
  gazis_lineage: (stage: Staging) => gazisCourt(stage, true),
  gazis_torah: gazisTorah,
  parah_heifer: parahHeifer,
  parah_causeway: parahCauseway,
  parah_sightline: parahSightline,
  parah_ashes: parahAshes,
  hakhel_galleries: (stage: Staging) => {
    hakhelDais(stage);
    hakhelAudience(stage, false, true);
  },
  hakhel_relay: hakhelRelay,
  hakhel_brother: hakhelBrother,
  hakhel_trumpets: hakhelTrumpets,
  shechinah_east: shechinahEast,
  shechinah_enters: shechinahEnters,
  shechinah_sealed: shechinahSealed,
  shechinah_nasi: shechinahNasi,
  teves_siege_rings: tevesSiegeRings,
  teves_yirmiyahu_teshuvah: tevesYirmiyahuTeshuvah,
  teves_yechezkel_day: tevesTamidEndures,
  teves_water_ration: tevesWaterRation,
  teves_broad_wall_watch: tevesBroadWallWatch,
  teves_zechariah_joy: tevesJoy,
  tammuz_luchos: tammuzLuchos,
  tammuz_wall_breach: tammuzWallBreach,
  tammuz_tamid_ceases: tammuzTamidCeases,
  tammuz_fourth_joy: tammuzJoy,
  av_first_temple_dusk: avFirstTempleDusk,
  av_keys_heavenward: avKeysHeavenward,
  av_kotel_endures: avKotelEndures,
  av_fifth_joy: avJoy,
  gedalyah_pilgrims: gedalyahPilgrims,
  gedalyah_ember_out: gedalyahEmberOut,
  gedalyah_ezra_altar: gedalyahEzraAltar,
  gedalyah_seventh_joy: gedalyahJoy,
  expansion_assembly: expansionAssembly,
  expansion_todah_procession: expansionTodahProcession,
  expansion_tehillim_corner: expansionTehillimCorner,
  urim_approach: urimApproach,
  urim_question: urimQuestion,
  urim_letters_answer: urimLettersAnswer,
  hillel_lamps_glow: hillelLampsGlow,
  hillel_im_ani_kan: hillelImAniKan,
  hillel_heart_feet: hillelHeartFeet,
  hillel_levite_songs: hillelLeviteSongs,
} satisfies Record<string, (stage: Staging) => void>;

export const LATER_EXTRA_SCENE_IDS: ReadonlySet<string> = new Set(Object.keys(scenes));

export function setupLaterExtraScene(sceneId: string, host: StoryStageLaterHost): boolean {
  if (!LATER_EXTRA_SCENE_IDS.has(sceneId)) return false;
  const stage = new Staging(host);
  try {
    scenes[sceneId as keyof typeof scenes](stage);
    stage.connect();
    return true;
  } catch (error) {
    stage.dispose();
    throw error;
  }
}

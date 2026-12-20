/** Additive staging for the later Story Theater scenes. All world anchors are in amos. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, HEICHAL, ULAM, INNER_GATES, KIYOR, MIZBEACH_HAOLAH, OUTER_GATES, rampY, type Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, secondTempleUlamTopAt } from '../data/eras';
import { FESTIVAL_SITES } from '../data/events';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import type { BilingualText } from '../data/playthroughs';
import { gradedTerrainHeightAt, terrainHeightAt } from '../engine/scene';
import { createVolumePlume } from '../materials/volumePlume';
import {
  applyProstrationPose, buildDetailedHuman, getSharedHumanAssetBank, MODERN_STYLES, type DetailedDress, type DetailedHumanRig,
} from './humanFigures';

type Role = 'pilgrim_herodian' | 'tanna_sage' | 'kohen_white' | 'levi_choir' | 'king_agrippas'
  | 'pilgrim_biblical' | 'woman_shiloh' | 'modern_frum' | 'woman_modern' | 'kohen_gadol_zahav' | 'kohen_gadol_lavan';
type Action = 'idle' | 'walk' | 'seated_watch' | 'speak_joy' | 'prostrate' | 'blow_trumpet' | 'play_harp'
  | 'daven' | 'weep' | 'cheer' | 'pray_arms_up' | 'tenufah';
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
  techeiles: [0x244f82, 0.88, 0],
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

  add(finish: Finish, geometry: THREE.BufferGeometry): void {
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
      group.add(new THREE.Mesh(geometry, standard(color, roughness, metalness)));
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
        p.oval('gold', [0.032, 0.032, 0.029], [lerp(-w / 2 + 0.13, w / 2 - 0.13, i / 6), y, face * 0.103]);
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
    p.add('gold', new THREE.TorusGeometry(0.116, 0.022, 6, 16).translate(w * 0.33, h * 0.29, face * 0.12));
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
    p.rod('cedar', [0.68, 0.06, z - side * 0.2], [-0.26, h - 0.26, z * 0.85], 0.12);
    p.box('endgrain', [0.42, 0.12, 0.44], [0, 0.06, z]);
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
  const p = new PropModel();
  for (const { inner, rise } of GAZIS_ROWS) {
    // Always include solid grounded stone bench risers under the marble slabs so elders never appear to float.
    const r0 = existingBenches ? inner + 0.36 : inner;
    for (const part of halfRing(r0, inner + 1.2, 0, rise + 0.002)) p.add('stone', part);
    for (const part of halfRing(inner + 0.36, inner + 1.19, rise + 0.002, 0.21)) p.add('marble', part);
  }
  if (!existingBenches) {
    for (const side of SIGNS) {
      const x = side * 2.6 * AMAH;
      p.box('cedar', [0.67, 0.058, 0.43], [x, 1.81 * AMAH, -0.95 * AMAH]);
      for (const a of SIGNS) for (const b of SIGNS) {
        p.box('cedar', [0.054, 1.75 * AMAH, 0.054], [x + a * 0.27, 0.875 * AMAH, -0.95 * AMAH + b * 0.16]);
      }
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
  p.box('cedar', [0.50, 0.84, 0.16], [-0.99, h + 0.42, 0]);
  p.box('endgrain', [0.52, 0.065, 1.21], [-0.99, h + 0.85, 0]);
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

/** A cedar stack with alternating air channels, based at ground level. */
export function buildParahPyreProp(): THREE.Group {
  const p = new PropModel();
  for (let layer = 0; layer < 7; layer++) {
    const y = 0.123 + layer * 0.212;
    for (let i = -2; i <= 2; i++) {
      const span = 1.38 - layer * 0.06 + (i % 2) * 0.06;
      const offset = i * 0.43 + Math.sin(i * 3 + layer) * 0.08;
      const a: Vec3 = layer % 2 ? [-span, y, offset] : [offset, y, -span];
      const b: Vec3 = layer % 2 ? [span, y + 0.035, offset] : [offset, y + 0.035, span];
      p.rod('cedar', a, b, 0.104);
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
  applyAshlarFinish(group, 3.2);
  return group;
}

class Staging {
  private readonly owned: THREE.Object3D[] = [];
  private readonly ticks: Tick[] = [];
  private readonly cleaners: (() => void)[] = [];

  constructor(readonly host: StoryStageLaterHost) {}

  put<T extends THREE.Object3D>(object: T, [x, y, z]: Vec3, yaw = 0): T {
    this.owned.push(object);
    this.host.putObj(object, x, z, yaw, y);
    return object;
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
    for (const object of this.owned) {
      object.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        if (child instanceof THREE.BatchedMesh) child.dispose();
        else geometries.add(child.geometry);
        for (const mat of Array.isArray(child.material) ? child.material : [child.material]) materials.add(mat);
        if (child instanceof THREE.InstancedMesh) child.dispose();
      });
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
  child_sheni: 'civilian_sheni',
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

function crowd(stage: Staging, dress: CrowdDress, spots: CrowdSpot[], seated = false, wave = false): void {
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
        seed: variant, seated, beardShade: dress === 'elder' ? 'grey' : variant % 2 ? 'brown' : 'dark',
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
        const transform = new THREE.Object3D();
        // One shared pose per crowd section, distributed by row as a wave of raised arms.
        const pose = new THREE.Mesh(geometry, material);
        const womanHues = dress === 'woman_modern'
          ? [0xc6d1df, 0xd8d0c2, 0xbec9b8, 0xd4bfd0, 0xbbc9cf, 0xc3ccdb].map((h) => new THREE.Color(h))
          : null;
        batch.forEach(({ at, yaw, scale = 1, width = 1 }, i) => {
          transform.position.copy(world(at));
          transform.rotation.y = yaw;
          transform.scale.set(scale * width, scale, scale);
          transform.updateMatrix();
          inst.setMatrixAt(i, transform.matrix);
          if (womanHues) inst.setColorAt(i, womanHues[(i + variant) % womanHues.length]!);
          if (wave) inst.setMorphAt(i, pose);
        });
        if (womanHues && inst.instanceColor) inst.instanceColor.needsUpdate = true;
        stage.put(inst, [0, 0, 0]);
        if (wave) {
          stage.animate((elapsed, time) => {
            batch.forEach((spot, i) => {
              pose.morphTargetInfluences![0] = ease((time - 0.65 - (spot.at[0] % 4 + i % 5) * 0.1) * 1.3)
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
  for (const [j, [tread, angle]] of [[5, -68], [5, -42], [5, -20], [5, 0], [5, 20], [5, 42], [5, 68]].entries()) {
    const a = THREE.MathUtils.degToRad(angle);
    const r = 6 + 0.5 * (15 - tread) - 0.19;
    const x = gateX + r * Math.cos(a);
    const z = r * Math.sin(a);
    const harp = mixed && j % 2 === 0;
    const player = stage.actor(role, [x, SHENI.levels.nashim + tread * 0.5, z], [x + 8, z],
      harp ? 'play_harp' : 'blow_trumpet');
    const instrument = stage.grip(harp ? playLyre() : playTrumpet(), harp ? leftPalm(player) : player.handHold);
    instrument.rotation.x = harp ? 1.33 : -2.62;
    if (!mixed) {
      stage.animate((_, time) => {
        // Seven breaths punctuate the finale without setting an audio clock.
        const beat = Math.min(6, Math.floor(time / 1.8));
        const breath = ease((time - beat * 1.8) / 0.18) * (1 - ease((time - beat * 1.8 - 0.82) / 0.38));
        player.rightArm.rotation.x = lerp(-0.48, -1.05, breath);
        player.rightForearm.rotation.x = lerp(-0.74, -1.05, breath);
      });
    }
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
        transform.position.set((-3.0 - progress * 4.65) * AMAH, y, s * 4.52 * AMAH);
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

function nikanorHarbor(stage: Staging): void {
  const start = 230;
  stage.walk('pilgrim_herodian', [start - 2.0, PAVEMENT, 0], [start - 22.0, PAVEMENT, 0], 11, undefined,
    { en: 'Nikanor', he: 'ניקנור' }, 1.55);
  for (const side of SIGNS) {
    const z = side * 5.1;
    const p = new PropModel();
    for (const rail of SIGNS) {
      p.box('cedar', [11.85, 0.23, 0.23], [0, -0.102, rail * 0.78]);
      for (const x of [-5.63, -1.1, 1.1, 5.63]) p.box('cord', [0.125, 0.245, 0.25], [x, -0.102, rail * 0.78]);
    }
    for (const x of [-4.66, -1.4, 1.4, 4.66]) p.box('endgrain', [0.21, 0.16, 1.9], [x, 0.04, 0]);
    const load = stage.put(p.finish('Cedar carrying frame'), [start, PAVEMENT, z]);
    const leaf = buildBronzeDoorLeafProp();
    // Local +Y runs down the long timber, local +Z faces the sky.
    leaf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0),
    ));
    leaf.position.set(-19.9 * AMAH / 2, 0.20, 0);
    load.add(leaf);
    const bearers: DetailedHumanRig[] = [];
    for (const x of [-11.2, -3.6, 3.6, 11.2]) {
      for (const dz of [-2.3, 2.3]) {
        const bearer = stage.walk('pilgrim_herodian', [start + x, PAVEMENT, z + dz], [start + x - 20, PAVEMENT, z + dz], 11);
        bearers.push(bearer);
      }
    }
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const hand = leftPalm(bearers[0]!);
    stage.animate((elapsed) => {
      for (const [i, actor] of bearers.entries()) {
        const arm = i % 2 ? actor.rightArm : actor.leftArm;
        const forearm = i % 2 ? actor.rightForearm : actor.leftForearm;
        arm.rotation.set(-0.42, 0, i % 2 ? -0.56 : 0.56);
        forearm.rotation.x = -1.34 + 0.04 * Math.sin(elapsed * 5.2);
      }
      bearers[1]!.handHold.getWorldPosition(a);
      hand.getWorldPosition(b);
      a.add(b).multiplyScalar(0.5);
      // The front two palms determine the bearer frame's travel and height; seat the cedar rails flush on the forearms.
      a.x = (bearers[0]!.root.position.x + bearers[6]!.root.position.x) / 2;
      a.y += 0.06;
      setWorldPosition(load, a);
    });
  }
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
  const clothMat = getSharedHumanAssetBank().clothMat;
  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh) || obj.material !== clothMat) return;
    const colorAttr = obj.geometry.getAttribute('color');
    if (!colorAttr) return;
    const cloned = obj.geometry.clone();
    const c = cloned.getAttribute('color') as THREE.BufferAttribute;
    for (let k = 0; k < c.count; k++) {
      const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
      // Remap shaded ROYAL_CRIMSON/ARGAMAN/TOLAAS panels (linear r ~ 0.10-0.44, g ~ 0.01-0.06) and cream/linen robes into muted mourning wool.
      const isCrimsonOrArgaman = r > 0.05 && r - g > 0.04 && r > g * 1.8;
      const isCreamRobe = r > 0.30 && g > 0.26 && b > 0.18;
      if (isCrimsonOrArgaman) {
        const lum = Math.max(0.45, Math.min(1.0, 0.30 * r + 0.58 * g + 0.12 * b));
        c.setXYZ(k, lum * tint[0] * 0.92, lum * tint[1] * 0.92, lum * tint[2] * 0.92);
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

/** Gently tint a rig's garment material so rows of identical roles wear natural muted variety (disposed on teardown). */
function tintActorGarment(stage: Staging, rig: DetailedHumanRig, tintHex: number): void {
  const seen = new Map<THREE.Material, THREE.Material>();
  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
    let copy = seen.get(obj.material);
    if (!copy) {
      const cloned = obj.material.clone();
      cloned.color.multiply(new THREE.Color(tintHex));
      stage.cleanup(() => cloned.dispose());
      seen.set(obj.material, cloned);
      copy = cloned;
    }
    obj.material = copy;
  });
}

function nikanorHoist(stage: Staging): void {
  // Hide static open gold Nikanor door leaves while the timber gantry hoists the animated leaves.
  stage.host.hideByName?.('sheni_nikanor_open_leaves');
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
      const raise = ease((time - 0.7) / 8.0);
      const lower = ease((time - 8.1) / 2.1);
      const seat = ease((time - 10.2) / 1.7);
      // Lower to lintel clearance before sliding the plate into the jamb.
      leaf.position.set(lerp(x - 0.9, SHENI.nashim.x0 + 0.41, seat) * AMAH,
        (NIKANOR_SILL + raise * 1.25 - lower * 1.25) * AMAH, z * AMAH);
      worker.rightArm.rotation.x = -0.95 - 0.34 * Math.sin(elapsed * 3.7);
      worker.rightForearm.rotation.x = -0.77 + 0.25 * Math.sin(elapsed * 3.7);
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
  stage.host.replaceFixed?.('Bayis Sheni', 'silver--1', 'silver-1');
  const floor = SHENI.levels.yisrael + 0.04;
  // Spread the sages slightly east of the narrow bronze door jamb threshold so their faces read clearly past the open leaves.
  for (const [x, z, aimX, aimZ] of [[19.2, -3.2, 24.5, -1.6], [20.8, 1.4, 26.0, 2.2], [19.0, 5.2, 24.0, 1.8], [18.8, -5.2, 23.8, -2.6]]) {
    stage.actor('tanna_sage', [x, floor, z], [aimX, aimZ], 'speak_joy');
  }
  // A second pair is framed by the gilded southern gate on the higher court floor.
  stage.actor('tanna_sage', [-20.8, AZARAH_FLOOR, 62.3], [-20, 67.5], 'speak_joy');
  stage.actor('tanna_sage', [-17.6, AZARAH_FLOOR, 63.5], [-20.8, 62.3], 'idle');
  doorGleam(stage, undefined, SHENI.nashim.x0, NIKANOR_SILL);
}

function hideStepMusicians(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Sheni', 'music--1-0', 'music--1-1', 'music--1-2', 'music-1-0', 'music-1-1', 'music-1-2');
}

function nikanorGleam(stage: Staging): void {
  hideStepMusicians(stage);
  doorGleam(stage, undefined, SHENI.nashim.x0, NIKANOR_SILL);
  musicOnSteps(stage, 'levi_choir', true);
}

function gazisAscent(stage: Staging): void {
  // The first court meets outside the Soreg. The second meets on the Azarah
  // side of Nikanor, north of the axial aisle and east of the Duchan.
  for (const [x, y, z, spacing] of [[211, PAVEMENT, -25, 2.4], [19.8, SHENI.levels.yisrael + 0.04, -9.3, 1.8]]) {
    // Leave room at the Pinchas wall and the outer court entrance.
    const seats: Record<number, [number, number]> = x === 211
      ? { 14: [213.45, -28.5] }
      : { 7: [19.65, -11.85], 19: [18.91, -12], 20: [18.2, -11.15] };
    const court = Array.from({ length: 23 }, (_, i) => {
      const a = 0.15 + ((i % 12) / 11) * 2.84;
      const r = (i < 12 ? 1.9 : 2.85) * spacing;
      const [px, pz] = seats[i] ?? [x + Math.cos(a) * r * 0.46, z - Math.sin(a) * r];
      return { at: [px, y, pz] as Vec3, yaw: facing(px, pz, x, z + 1), width: 0.9 };
    });
    crowd(stage, 'elder', court, true);
  }
  const scholar = stage.actor('tanna_sage', [221, PAVEMENT, -22], [201, -22], 'idle',
    { en: 'Visiting scholar', he: 'תלמיד חכם הבא לבקר' });
  // Breathing room for three views of the pilgrimage. Covered travel between
  // the courts is represented by a brief exit and re-entry of the scholar.
  const routes: readonly (readonly [Vec3, Vec3])[] = [
    [[221, PAVEMENT, -22], [201, PAVEMENT, -22]],
    [[21.8, SHENI.levels.yisrael + 0.04, -3], [15.5, SHENI.levels.yisrael + 0.04, -3]],
    // South through Ezras Yisrael, to the foot of the steps before the door of HaGazis.
    [[15.2, SHENI.levels.yisrael + 0.04, 34], [15.2, SHENI.levels.yisrael + 0.04, GAZIS_Z - 13.7]],
  ];
  stage.animate((elapsed, time) => {
    const segment = Math.min(routes.length - 1, Math.floor(time / 4.8));
    const [from, to] = routes[segment]!;
    const step = Math.min(1, (time - segment * 4.8) / 4.35);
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
  p.oval('ink', [0.048, 0.029, 0.039], [0.25, 0.029, -0.11]);
  return p.finish('Scribe’s parchment and inkwell');
}

function gazisCourt(stage: Staging, approval: boolean): void {
  stage.put(buildSanhedrinAmphitheaterProp(true), [GAZIS_X, SHENI.levels.kohanim, GAZIS_Z]);
  const elders: CrowdSpot[] = [];
  const seat = (angle: number, radius: number, rise: number): void => {
    const x = GAZIS_X + Math.cos(angle) * radius;
    const z = GAZIS_Z + Math.sin(angle) * radius;
    elders.push({ at: [x, SHENI.levels.kohanim + rise, z], yaw: facing(x, z, GAZIS_X, GAZIS_Z - 2), scale: 0.82 });
  };
  // The Nasi has the chair in the middle of the way.
  seat(Math.PI / 2, 5.34, 1.04);
  for (const { inner, rise, wing } of GAZIS_ROWS) {
    const radius = inner + 0.82;
    const edge = Math.acos((GAZIS_AISLE + 0.42) / radius);
    for (let i = 0; i < wing; i++) {
      const angle = lerp(0.10, edge, i / (wing - 1));
      seat(angle, radius, rise);
      seat(Math.PI - angle, radius, rise);
    }
  }
  crowd(stage, 'elder', elders, true, approval);

  for (const s of SIGNS) {
    const x = GAZIS_X + s * 2.6;
    const scribe = stage.actor('pilgrim_herodian', [x, GAZIS_FLOOR, GAZIS_Z - 2.64], [x, GAZIS_Z], 'seated_watch',
      s === -1 ? { en: 'Scribes of the court', he: 'סופרי הדיינים' } : undefined,
      s === -1 ? 1.62 : undefined);
    // Grounded cedar-and-marble stool seated cleanly on GAZIS_FLOOR beneath each scribe.
    const stool = new PropModel();
    stool.box('marble', [0.48, 0.06, 0.38], [0, 0.49, 0]);
    stool.box('cedar', [0.44, 0.04, 0.34], [0, 0.44, 0]);
    for (const a of SIGNS) for (const b of SIGNS) {
      stool.box('cedar', [0.05, 0.44, 0.05], [a * 0.17, 0.22, b * 0.12]);
    }
    stool.box('endgrain', [0.34, 0.035, 0.035], [0, 0.16, 0]);
    stool.box('endgrain', [0.035, 0.035, 0.24], [0, 0.16, 0]);
    stage.put(stool.finish('Scribe’s stone-topped cedar stool'), [x, GAZIS_FLOOR, GAZIS_Z - 2.64]);
    stage.put(writingTableDress(), [x, SHENI.levels.kohanim + 1.87, GAZIS_Z - 0.95]);
    const p = new PropModel();
    p.rod('cedar', [0, -0.14, 0], [0, 0.075, 0], 0.005);
    stage.grip(p.finish('Reed pen'), scribe.handHold);
    stage.animate((elapsed) => {
      scribe.head.rotation.set(0.40, 0, 0);
      scribe.rightArm.rotation.x = -0.66;
      scribe.rightForearm.rotation.x = -0.91 + 0.13 * Math.sin(elapsed * 4 + s);
      scribe.rightForearm.rotation.z = 0.10 * Math.sin(elapsed * 3.3 + s);
    });
  }

  const disciples: CrowdSpot[] = [];
  for (let row = 0; row < 3; row++) {
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const x = GAZIS_X + i * 1.56;
      const z = GAZIS_Z - 4.6 - row * 2.48;
      disciples.push({ at: [x, GAZIS_FLOOR, z], yaw: facing(x, z, GAZIS_X, GAZIS_Z), scale: 0.87 });
    }
  }
  // Grounded stone-and-marble benches seated on GAZIS_FLOOR underneath all 3 disciple rows (split around the central aisle).
  {
    const benches = new PropModel();
    const benchTopM = 0.45; // Matches scaled (0.87) seated disciple thigh underside (~0.458 m).
    const baseH = 0.37;
    const capH = benchTopM - baseH;
    const wingLen = (3 * 1.56 + 1.15) * AMAH;
    for (let row = 0; row < 3; row++) {
      const zOff = (-4.6 - row * 2.48) * AMAH + 0.08;
      for (const s of SIGNS) {
        const cx = s * 2.5 * 1.56 * AMAH;
        benches.box('stone', [wingLen, baseH, 0.54], [cx, baseH / 2, zOff]);
        benches.box('marble', [wingLen + 0.08, capH, 0.64], [cx, baseH + capH / 2, zOff]);
      }
    }
    stage.put(benches.finish('Stone benches for seated disciples'), [GAZIS_X, GAZIS_FLOOR, GAZIS_Z]);
  }
  crowd(stage, 'herodian', disciples, true);
  if (approval) {
    const candidate = stage.walk('kohen_white', [GAZIS_X, GAZIS_FLOOR, GAZIS_Z - 9], [GAZIS_X, GAZIS_FLOOR, GAZIS_Z - 2.5], 4,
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
  // The messengers pass beside the chair of the Nasi, go out by the door to the Chel, and then down the stair on either side.
  const landing = GAZIS_Z + 10.4;
  for (const [side, delay] of [[1, 0], [-1, 1.2], [1, 2.6]] as const) {
    const x = GAZIS_X + side * 1.4;
    const way = [[x, GAZIS_Z + 1.4], [x, landing], [GAZIS_X + side * 12.6, landing]] as const;
    const legs = way.slice(1).map(([bx, bz], i) => Math.hypot(bx - way[i]![0], bz - way[i]![1]));
    const courier = stage.actor('pilgrim_herodian', [x, GAZIS_FLOOR, way[0][1]], [x, landing], 'walk');
    stage.grip(documentProp(), courier.handHold);
    stage.animate((elapsed, time) => {
      let gone = Math.min(legs[0]! + legs[1]!, Math.max(0, time - delay) * 2.4);
      const leg = gone > legs[0]! ? 1 : 0;
      if (leg) gone -= legs[0]!;
      const [a, b] = [way[leg]!, way[leg + 1]!];
      const k = gone / legs[leg]!;
      const px = lerp(a[0], b[0], k), pz = lerp(a[1], b[1], k);
      const out = pz > GAZIS_Z + 9;
      courier.root.position.set(px * AMAH, (out ? gazisStairTop(px) : GAZIS_FLOOR) * AMAH, pz * AMAH);
      courier.root.rotation.y = facing(a[0], a[1], b[0], b[1]);
      const walking = time > delay && !(leg && k >= 1);
      const swing = walking ? Math.sin(elapsed * 6.2 + delay) * 0.38 : 0;
      courier.leftLeg.rotation.x = swing;
      courier.rightLeg.rotation.x = -swing;
      courier.leftArm.rotation.x = -swing * 0.7;
      courier.rightArm.rotation.set(-0.55, 0, -0.18);
      courier.rightForearm.rotation.x = -1.45;
    });
  }
  // Those who wait for the ruling stand outside the Soreg, opposite the stair.
  const people: CrowdSpot[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 10; i++) {
    const x = GAZIS_X - 20 + i * 4.5 + row * 0.6;
    const z = 85 + row * 4.6 + Math.sin(i) * 0.7;
    people.push({ at: [x, PAVEMENT, z], yaw: facing(x, z, GAZIS_X, 76) });
  }
  crowd(stage, 'herodian', people);
}

function heiferBody(): { group: THREE.Group; head: THREE.Group; legs: THREE.Group[] } {
  // Organic sculpted matte reddish-chestnut heifer (not a glossy capsule): tapered barrel,
  // deep brisket, muscular haunches/shoulders, contoured legs & fewer draw calls.
  const p = new PropModel();
  const barrelProfile = [
    [0.01, -0.78], [0.21, -0.72], [0.32, -0.52], [0.35, -0.22],
    [0.37, 0.14], [0.38, 0.44], [0.31, 0.66], [0.16, 0.80], [0.01, 0.83],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  p.add('hide', new THREE.LatheGeometry(barrelProfile, 14).rotateX(Math.PI / 2).scale(0.92, 1.06, 1.0).translate(0, 1.03, 0));
  // Shoulder hump & broad chest/brisket + neck rising cleanly into the head
  p.oval('hide', [0.31, 0.37, 0.34], [0, 1.08, 0.44]);
  p.oval('hide', [0.28, 0.32, 0.28], [0, 1.02, -0.44]);
  p.rod('hide', [0, 1.12, 0.48], [0, 1.24, 0.72], 0.22, 0.17);
  p.oval('hide', [0.10, 0.17, 0.20], [0, 0.90, 0.62]); // dewlap
  // Flowing tail with chestnut tuft
  p.rod('hide', [0, 1.16, -0.70], [0.02, 0.88, -0.84], 0.038, 0.028);
  p.rod('hide', [0.02, 0.88, -0.84], [0.03, 0.60, -0.90], 0.028, 0.018);
  p.oval('muzzle', [0.045, 0.095, 0.042], [0.032, 0.56, -0.91]);
  const group = p.finish('Red heifer');

  const h = new PropModel();
  // Elongated bovine skull, brow ridge, broad muzzle, dual nostrils & gentle swept ears
  h.oval('hide', [0.175, 0.195, 0.28], [0, -0.08, 0.15]);
  h.oval('hide', [0.135, 0.125, 0.14], [0, -0.14, 0.31]);
  h.oval('muzzle', [0.118, 0.092, 0.11], [0, -0.18, 0.41]);
  for (const s of SIGNS) {
    h.oval('hide', [0.125, 0.038, 0.058], [s * 0.205, 0.012, 0.05]);
    h.oval('ink', [0.017, 0.022, 0.016], [s * 0.146, -0.06, 0.245]);
    // Dual dark bovine nostrils
    h.oval('ink', [0.018, 0.022, 0.014], [s * 0.044, -0.172, 0.506]);
    h.rod('horn', [s * 0.098, 0.052, 0.052], [s * 0.162, 0.138, 0.025], 0.028, 0.020);
    h.rod('horn', [s * 0.162, 0.138, 0.025], [s * 0.208, 0.195, 0.058], 0.019, 0.004);
  }
  const head = h.finish('Red heifer head');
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
    l.rod('hide', [0, 0.04, 0], [0, -0.34, hind ? -0.04 : 0.01], hind ? 0.105 : 0.092, 0.058);
    l.rod('hide', [0, -0.34, hind ? -0.04 : 0.01], [0, -0.67, hind ? -0.01 : -0.015], 0.054, 0.042);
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
  stage.put(heifer.group, [first.from, first.floor(first.from, 0), 0], Math.PI / 2);
  const kohen = stage.figure('kohen_gadol_lavan', [first.from + 5.6, first.floor(first.from + 5.6, 1.6), 1.6], Math.PI / 2);
  const escort = [[8.5, -2.4], [10.7, 1.9], [-5.4, -2.5], [-7.4, 2.7]].map(([dx, z]) => ({
    dx, z, rig: stage.actor('tanna_sage', [first.from + dx, first.floor(first.from + dx, z), z], [first.from + dx + 1, z], 'idle'),
  }));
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
    const march = (rig: DetailedHumanRig, dx: number, z: number, phase: number) => {
      const px = x + dx;
      setWorldPosition(rig.root, world([px, floor(px, z), z]));
      const swing = Math.sin(elapsed * 5.2 + phase) * speed * 0.35;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.64;
      rig.rightArm.rotation.x = swing * 0.64;
    };
    march(kohen, 5.6, 1.6, 0);
    escort.forEach(({ rig, dx, z }, i) => march(rig, dx, z, i * 0.8));
  });
}

function parahHeifer(stage: Staging): void {
  const shushan = HERODIAN_AMOS.shushan[0];
  // Start the Red Heifer, Kohen Gadol Lavan, and escort visibly emerging across the eastern esplanade
  // toward Sha'ar Shushan from t = 0 so the hero subject is unmistakably framed immediately on open.
  parahProcession(stage,
    {
      from: shushan - 22, to: shushan - 0.8, duration: 10.6,
      floor: (x) => x < 250 ? PAVEMENT : x < shushan - 6.4 ? 0.015 : x > shushan + 0.7 ? 0.02 : 0,
    });
}

function mountTerrace(stage: Staging): void {
  if (stage.host.existingParahCauseway) return;
  // This matches the event's deck and pyre datum. The retaining skirt
  // reaches below the valley-facing hillside instead of hanging in midair.
  stage.put(buildCausewayArchProp(), [BRIDGE.x0, BRIDGE.y0, BRIDGE.z]);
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
  parahProcession(stage, {
    from: BRIDGE.x0 + 7.9, to: BRIDGE.x0 + 41, duration: 11.7,
    floor: (x) => bridgeY(BRIDGE, x),
  });
}

function parahSightline(stage: Staging): void {
  mountTerrace(stage);
  const [x, y] = SITE.pyre;
  const kohen = stage.figure('kohen_gadol_lavan', [x, y, 0], -Math.PI / 2);
  const dish = new PropModel();
  dish.add('silver', new THREE.LatheGeometry([[0.0, 0], [0.073, 0], [0.16, 0.073], [0.155, 0.078], [0.072, 0.016], [0, 0.015]]
    .map(([r, h]) => new THREE.Vector2(r, h)), 16));
  dish.oval('wool', [0.108, 0.012, 0.108], [0, 0.034, 0]);
  const bowl = stage.grip(dish.finish('Sprinkling basin'), leftPalm(kohen));
  bowl.rotation.x = 1.53;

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
    kohen.leftForearm.rotation.x = -1.05;
    kohen.rightArm.rotation.set(lerp(-0.6, -1.58, flick), 0.12, lerp(0.29, -0.27, flick));
    kohen.rightForearm.rotation.x = lerp(-1.45, -0.30, flick);
    kohen.head.rotation.x = -0.10 - 0.08 * flick;
    drops.worldToLocal(kohen.handHold.getWorldPosition(palm));
    for (let i = 0; i < 7; i++) {
      const flight = (fraction - 0.19 - i * 0.009) / 0.33;
      drops.count = active ? 7 : 0;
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
function veil(stage: Staging, name: string, count: number, tint: number, blend: THREE.Blending, at: Vec3, side: THREE.Side = THREE.DoubleSide) {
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
  stage.put(batch, at);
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
    // Pale grey-white sacred ash mound heaped softly inside the rim of each marble urn
    kit.oval('ash', [0.118, 0.042, 0.118], [px, 0.435, 0.37]);
    kit.oval('ash', [0.072, 0.028, 0.072], [px + (i - 1) * 0.015, 0.468, 0.368]);
  }
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * 0.028;
    kit.rod('hyssop', [dx, 0.043, -0.23], [dx * 2.7, 0.06 + i * 0.009, -0.56 - (i % 2) * 0.08], 0.009, 0.005);
    kit.oval('hyssop', [0.043, 0.028, 0.055], [dx * 2.7, 0.06 + i * 0.009, -0.57]);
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
  stage.actor('kohen_white', [x + 6.8, y, z - 2.7], [x, z], 'speak_joy');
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

function hakhelAudience(stage: Staging, cheering: boolean, dense: boolean): void {
  const people: Record<'herodian' | 'woman_sheni' | 'child_sheni', CrowdSpot[]> = { herodian: [], woman_sheni: [], child_sheni: [] };
  // Split floor blocks leave the Temple axis and the Bimah's eastern stair clear.
  // All floor rows (including the outer perimeter) reuse the existing instanced Second Temple rigs (zero extra draw calls).
  const rows = dense ? 6 : 5;
  const cols = dense ? 13 : 11;
  for (const s of SIGNS) for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const x = BIMAH_X - 30 + col * 5.0 + Math.sin(i * 2.4) * 0.9;
      const z = s * (7.7 + row * 3.5 + Math.cos(i * 1.3) * 0.7);
      const spot: CrowdSpot = {
        at: [x, NASHIM_FLOOR, z], yaw: facing(x, z, BIMAH_X, 0),
        scale: (i % 7 === 5 ? 0.68 : 0.92 + (i % 5) * 0.028),
        variant: i % 4,
      };
      const kind = i % 7 === 5 ? 'child_sheni' : i % 3 === 0 ? 'woman_sheni' : 'herodian';
      people[kind].push(spot);
    }
  }
  // Exact cedar floorboards inside templeEras.galleries(): exclude all four 40-amah unroofed corner Lishkos
  // AND the 10-amah North, South, and East Gate doorway openings.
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
      const z = s * gallery;
      const depth = idx % 2 === 0 ? 0 : 1.6;
      const stand = z + s * depth;
      const floor = boards + (depth ? 0.60 : 0);
      people.woman_sheni.push({ at: [x, floor, stand], yaw: facing(x, stand, BIMAH_X, 0), variant: idx % 4 });
      idx++;
    }
  }
  // East gallery split north and south of the East Gate opening (valid span: |z| ∈ [9.5, 25.0]).
  const eastX = SHENI.nashim.x1 - 5.4;
  for (const s of SIGNS) for (const oz of [11.0, 21.5]) {
    const z = s * oz;
    people.woman_sheni.push({ at: [eastX, boards, z], yaw: facing(eastX, z, BIMAH_X, 0), variant: oz > 15 ? 1 : 0 });
  }
  for (const s of SIGNS) {
    for (const [k, oz] of ([14.2, 17.8, 24.0] as const).entries()) {
      const z = s * oz;
      const depth = k % 2 === 0 ? 1.5 : 0;
      const standX = eastX + depth;
      const floor = boards + (depth ? 0.60 : 0);
      people.woman_sheni.push({ at: [standX, floor, z], yaw: facing(standX, z, BIMAH_X, 0), variant: (k + 2) % 4 });
    }
  }
  crowd(stage, 'herodian', people.herodian, false, cheering);
  crowd(stage, 'woman_sheni', people.woman_sheni, false, cheering);
  crowd(stage, 'child_sheni', people.child_sheni, false, cheering);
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
    { role: 'kohen_white', dx: 6.43, z: -0.46, dy: BIMAH_HEIGHT * 7 / 9, title: { en: 'Kohen Gadol', he: 'כהן גדול' } },
    { role: 'king_agrippas', dx: 4.12, z: 0.20, dy: BIMAH_HEIGHT, title: { en: 'King Agrippas', he: 'אגריפס המלך' } },
  ] as const;
  const actors = chain.map(({ role, dx, z, dy, title }, i) => {
    const next = chain[i + 1] ?? chain[i - 1]!;
    const at: Vec3 = [BIMAH_X + dx, NASHIM_FLOOR + dy, z];
    if (i === 3) {
      return stage.figure('kohen_gadol_zahav', at, facing(at[0], z, BIMAH_X + next.dx, next.z));
    }
    return stage.actor(role, at, [BIMAH_X + next.dx, next.z], 'idle', title);
  });
  const scroll = stage.grip(buildSeferTorahProp(), actors[0]!.handHold);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  stage.animate((elapsed, time) => {
    const beat = Math.min(4, Math.max(0, (time - 0.55) / 2.65));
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
  const scroll = stage.grip(buildSeferTorahProp(true), king.handHold);
  scroll.position.x = 0.157;
  scroll.rotation.set(1.25, 0, 0.13);
  stage.animate((elapsed, time) => {
    const emotion = ease((time - 2.0) / 3);
    king.head.rotation.x = 0.26 + emotion * 0.26 + 0.03 * Math.sin(elapsed * 1.6);
    king.torso.rotation.x = emotion * 0.19;
    king.rightArm.rotation.set(-0.86, 0, 0);
    king.rightForearm.rotation.x = -1.16;
    king.leftArm.rotation.set(-0.86, 0, -0.10);
    king.leftForearm.rotation.x = -1.16;
  });
}

function hakhelTrumpets(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Sheni', 'music--1-0', 'music--1-1', 'music--1-2', 'music-1-0', 'music-1-1', 'music-1-2');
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
  const origin = SITE.pyre[0];
  shechinahCloud(stage, [
    { time: 0, x: origin + 38, y: Math.max(52, terrainY(origin + 38, 0) + 34), width: 53, height: 23, alpha: 0.65 },
    { time: 4, x: 685, y: 38, width: 47, height: 22 },
    { time: 9, x: 390, y: 31, width: 33, height: 17 },
    { time: 14, x: OUTER_EAST.face + 11, y: OUTER_EAST.floor + 8.8, width: 6.7, height: 5.6 },
  ]);
}

function shechinahEnters(stage: Staging): void {
  const ox = OUTER_EAST.face;
  const ix = INNER_EAST.face;
  const prophet = stage.actor('tanna_sage', [ix + 12, 0, -8.5], [ix - 4, 0], 'prostrate',
    { en: 'Yechezkel', he: 'יחזקאל' });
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
  const at: Vec3 = [OUTER_EAST.face - 0.65, OUTER_EAST.floor + 0.012, 0];
  const { group, north, south } = buildSealedGateLeavesProp();
  north.rotation.y = 0;
  south.rotation.y = 0;
  stage.put(group, at);
  // Doors stand shut from t = 0 to fulfill Yechezkel 44:1–2 immediately as the golden seal cloud settles over them.
  shechinahCloud(stage, [
    { time: 0, x: OUTER_EAST.face + 2.8, y: OUTER_EAST.floor + 8.0, width: 7.5, height: 5.7, alpha: 0.48 },
    { time: 6.5, x: OUTER_EAST.face + 0.8, y: OUTER_EAST.floor + 7.9, width: 5.8, height: 5.1, alpha: 0.34 },
    { time: 11.5, x: OUTER_EAST.face - 0.1, y: OUTER_EAST.floor + 7.7, width: 5.2, height: 4.5, alpha: 0.14 },
  ]);
}

function shechinahNasi(stage: Staging): void {
  // The court-facing vestibule of the Outer East Gate is at x=200–207.
  // Its west-facing aisle is clear of the gatehouses' piers and the water slot.
  const x = OUTER_EAST.passage.x[0] + 6.5;
  const z = -1.6;
  const y = OUTER_EAST.floor;
  const king = stage.actor('king_agrippas', [x, y, z], [x - 6, z], 'seated_watch', { en: 'The Nasi', he: 'הנשיא' });
  // Reuse the 'kotel-warm-bounce' hook (zero extra PointLights, full WebGPU TSL parity) so the Nasi reads crisply inside the vestibule.
  const nasiWarmSeen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  stage.cleanup(() => {
    for (const copy of nasiWarmSeen.values()) copy.dispose();
    nasiWarmSeen.clear();
  });
  king.root.traverse((obj) => {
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
  stage.animate((elapsed) => {
    king.head.rotation.set(0.14 + 0.036 * Math.sin(elapsed * 1.8), 0.015, 0);
    king.rightArm.rotation.set(-0.55, 0, -0.16);
    king.rightForearm.rotation.x = -0.97 + 0.09 * Math.sin(elapsed * 2.1);
  });

  const table = new PropModel();
  table.box('cedar', [0.63, 0.066, 1.20], [0, 0.72, 0]);
  for (const a of SIGNS) for (const b of SIGNS) {
    table.box('cedar', [0.061, 0.69, 0.061], [a * 0.25, 0.345, b * 0.51]);
  }
  table.add('silver', new THREE.CylinderGeometry(0.215, 0.16, 0.035, 20).translate(0.025, 0.766, 0.10));
  for (const a of SIGNS) {
    table.oval('bread', [0.17, 0.064, 0.084], [0.016, 0.833, 0.10 + a * 0.083]);
    table.rod('silver', [-0.076, 0.755, 0.10 + a * 0.46], [-0.076, 0.91, 0.10 + a * 0.46], 0.05, 0.082);
  }
  stage.put(table.finish('Ceremonial bread and vessels'), [x - 1.68, y, z]);
  const seat = new PropModel();
  seat.box('cedar', [0.28, 0.37, 0.54], [0.08, 0.185, 0]);
  seat.box('endgrain', [0.12, 0.93, 0.58], [0.25, 0.465, 0]);
  for (const s of SIGNS) {
    seat.box('gold', [0.31, 0.055, 0.044], [0.075, 0.44, s * 0.28]);
  }
  stage.put(seat.finish('Nasi’s cedar seat'), [x, y, z]);

  const men: CrowdSpot[] = [];
  const women: CrowdSpot[] = [];
  for (const s of SIGNS) for (let row = 0; row < 5; row++) for (let i = 0; i < 12; i++) {
    const px = 139 + i * 4.75 + Math.sin(i * 1.5 + row) * 1.2;
    const pz = s * (7.6 + row * 4.8 + Math.cos(i * 2.8 + row) * 0.7);
    const spot: CrowdSpot = { at: [px, 0, pz], yaw: facing(px, pz, x, z), scale: 0.91 + (i % 5) * 0.034 };
    if ((i + row) % 3 === 0) women.push({ ...spot, variant: (i + row * 2) % 4 });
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
function smoke(stage: Staging, plumes: readonly Plume[], lobes: number, tint: number, opacity: number): void {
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
  stage.put(volume.mesh, [0, 0, 0]);
  stage.cleanup(() => volume.dispose());
  stage.animate((elapsed) => volume.update(elapsed));
}

/** Low embers or a watchfire: soft light in the air, and no lamp in the scene. `strength` follows the scene clock. */
function embers(stage: Staging, spots: readonly { at: Vec3; radius: number }[], strength: (time: number) => number = () => 1): void {
  const glow = veil(stage, 'Ember glow', spots.length * 3, 0xff7a2a, THREE.AdditiveBlending, [0, 0, 0]);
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

/** Camps and an earth bank on the ridges. `ring` gives plan positions; everything follows the real terrain. */
function siegeLines(
  stage: Staging,
  ring: readonly (readonly [number, number])[],
  ground: (x: number, z: number) => number = terrainY,
  opts: SiegeOptions = {},
): void {
  const {
    smokeColor = 0x564b42,
    smokeOpacity = 0.44,
    smokeHeight = 76,
    smokeRadius = 10,
    fireRadius = 8.5,
    tentScale = 1.25,
  } = opts;
  const p = new PropModel();
  const fires: { at: Vec3; radius: number }[] = [];
  const haze: Plume[] = [];
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[i + 1] ?? ring[i - 1] ?? [x + 1, z];
    const segLen = Math.hypot(nx - x, nz - z) || 1;
    const txDir = (nx - x) / segLen;
    const tzDir = (nz - z) / segLen;
    const yaw = Math.atan2(nx - x, nz - z);
    // Outward normal pointing roughly away from Jerusalem center (0, 0).
    let outX = -tzDir, outZ = txDir;
    if (outX * x + outZ * z < 0) { outX = -outX; outZ = -outZ; }

    // The dayek: continuous beveled earthwork embankment with slanted sharpened timber stakes (Melachim II 25:1).
    const steps = i < ring.length - 1 ? Math.max(2, Math.ceil(segLen / 6.5)) : 0;
    for (let j = 0; j < steps; j++) {
      const u = (j + 0.5) / steps;
      const bx = lerp(x, nx, u), bz = lerp(z, nz, u), by = ground(bx, bz);
      const bankLen = (segLen / steps) * AMAH * 1.18;
      const berm = new THREE.Shape();
      berm.moveTo(-2.7, -0.9);
      berm.lineTo(2.7, -0.9);
      berm.lineTo(1.15, 1.9);
      berm.lineTo(-1.15, 1.9);
      berm.closePath();
      p.add('earth', new THREE.ExtrudeGeometry(berm, { depth: bankLen, bevelEnabled: false })
        .translate(0, 0, -bankLen / 2).rotateY(yaw).translate(bx * AMAH, by * AMAH, bz * AMAH));
      for (const offset of [-0.3, 0.3]) {
        const sx = bx + txDir * offset * 5.2, sz = bz + tzDir * offset * 5.2;
        const sy = ground(sx, sz);
        p.rod('cedar',
          [(sx + outX * 0.4) * AMAH, sy * AMAH + 1.0, (sz + outZ * 0.4) * AMAH],
          [(sx - outX * 2.1) * AMAH, sy * AMAH + 4.3, (sz - outZ * 2.1) * AMAH],
          0.16, 0.04);
      }
    }

    // Sculpted pitched siege pavilions behind the embankment (zero emblems/iconography).
    for (let t = 0; t < 3; t++) {
      const out = 1.032 + t * 0.028;
      const tpx = x * out + 5.5 * Math.sin(i * 2.1 + t);
      const tpz = z * out + 8.5 * Math.cos(i * 1.3 + t * 2);
      const tpy = ground(tpx, tpz) * AMAH;
      addRidgeTent(p, tpx * AMAH, tpy, tpz * AMAH, i * 0.8 + t * 0.45, tentScale * (t === 1 ? 1.18 : 0.92), t % 2 ? 'darkleather' : 'campcloth');
      if (t === 1) {
        // Plain woven cloth standard: zero device or emblem on any banner.
        const poleX = tpx * AMAH, poleZ = tpz * AMAH;
        p.rod('cedar', [poleX, tpy + 1.2, poleZ], [poleX, tpy + 11.0 * tentScale * 0.82, poleZ], 0.11, 0.06);
        const topH = tpy + 10.6 * tentScale * 0.82;
        p.box(i % 2 ? 'banner' : 'ochre', [0.09, 2.2, 3.6], [poleX, topH - 1.2, poleZ + 1.85]);
      }
    }

    // Ringed firepit stones and glowing campfire embers.
    const fx = x * 1.016, fz = z * 1.016, fy = ground(fx, fz);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * TAU;
      p.oval('stone', [0.42, 0.25, 0.36], [fx * AMAH + Math.cos(a) * 1.15, fy * AMAH + 0.12, fz * AMAH + Math.sin(a) * 1.15]);
    }
    p.add('char', new THREE.CylinderGeometry(0.95, 1.1, 0.28, 7).translate(fx * AMAH, fy * AMAH + 0.12, fz * AMAH));
    fires.push({ at: [fx, fy + 1.4, fz], radius: fireRadius });
    if (i % 2 === 0) haze.push({ at: [fx, fy + 3.2, fz], height: smokeHeight, radius: smokeRadius });
  });
  stage.put(p.finish('Siege bank, ridge tents and plain banners'), [0, 0, 0]);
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
  stage.put(flames, [0, 0, 0]);
  stage.animate((elapsed) => {
    flameMat.opacity = 0.84 + 0.14 * Math.sin(elapsed * 5.2);
  });
  embers(stage, fires);
  smoke(stage, haze, 10, smokeColor, smokeOpacity);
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
    stage.put(watchBrazier(false), [248.0, RISHON_RAMPART, bz]);
    brazierSpots.push({ at: [248.0, RISHON_RAMPART + 2.35, bz], radius: 3.1 });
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
  // Ground-level praying citizens kept clearly north/inward above the Story Theater card.
  for (const [x, z] of [[237, 10], [239, 15], [236, 19], [238, 24]] as const) {
    stage.actor(z === 19 ? 'woman_shiloh' : 'pilgrim_biblical', [x, 0, z], [600, z], z === 15 ? 'pray_arms_up' : 'daven');
  }
  const ring: [number, number][] = [];
  for (let i = 0; i <= 13; i++) {
    const a = -0.72 + i * 0.125;
    const r = 655 + 34 * Math.sin(i * 1.7);
    ring.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  siegeLines(stage, ring, terrainY, {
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
  // Right outside the eastern outer gate of Bayis Rishon (oc.x1 = 85, piers to x = 89.5, doorway z ∈ [-8, +8]).
  const threshold = new PropModel();
  threshold.box('stone', [4.2 * AMAH, 0.35 * AMAH, 10.5 * AMAH], [0, 0.175 * AMAH, 0]);
  threshold.box('marble', [2.6 * AMAH, 0.35 * AMAH, 9.0 * AMAH], [1.6 * AMAH, 0.175 * AMAH, 0]);
  stage.put(threshold.finish('Eastern gate threshold steps'), [92.5, 0, 0]);

  const gateBraziers: { at: Vec3; radius: number }[] = [];
  for (const bz of [-9.8, 9.8]) {
    stage.put(watchBrazier(true), [92, 0.03, bz]);
    gateBraziers.push({ at: [90.2, 2.35, bz], radius: 2.8 });
  }
  embers(stage, gateBraziers);

  // Yirmiyahu HaNavi standing in the gate of the House of Hashem, holding a rolled scroll.
  const yirmiyahu = stage.actor('pilgrim_biblical', [92.5, 0.35, 0], [116, 0], 'speak_joy',
    { en: 'Yirmiyahu HaNavi at the Gate', he: 'ירמיהו הנביא בשער בית ה׳' }, 0.22);
  stage.grip(propheticScroll(), yirmiyahu.handHold).rotation.z = 0.25;
  stage.animate((elapsed) => {
    yirmiyahu.leftArm.rotation.set(-0.92 + 0.09 * Math.sin(elapsed * 2.0), 0, -0.25);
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
function offerBeforeHim(stage: Staging, rig: DetailedHumanRig): void {
  stage.animate(() => {
    rig.leftArm.rotation.set(-0.72, 0, -0.1);
    rig.rightArm.rotation.set(-0.72, 0, 0.1);
    rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -0.86;
  });
}

function carryWood(stage: Staging, rig: DetailedHumanRig): void {
  const wood = woodBundle();
  stage.grip(wood, rig.torso);
  wood.position.set(0, 0.16, 0.42);
  offerBeforeHim(stage, rig);
}

function basin(finish: Finish, filled?: Finish): THREE.Group {
  const p = new PropModel();
  p.add(finish, new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.085, 0.02], [0.15, 0.1], [0.165, 0.13], [0.15, 0.13], [0.07, 0.035], [0, 0.03]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 18));
  if (filled) p.oval(filled, [0.14, 0.055, 0.14], [0, 0.11, 0]);
  return p.finish('Shallow bowl');
}

function tevesTamidEndures(stage: Staging): void {
  // Kevesh of Shlomo's 28 × 28 stepped stone altar: z 44 at the paving to z 14 at the top, 9.05 amos high, x ∈ [ax - 5, ax + 5].
  // Permanent `bayis_rishon` ramp Kohanim stand at ax ± 1.7; offset laterally to ±3.4 and stay clear on the slope.
  const [ax] = ERA_LAYOUT.bayis_rishon.altar;
  const ramp = (_: number, z: number) => THREE.MathUtils.clamp((9.05 * (44 - z)) / 30, 0.06, 9.05);
  [[-3.4, 33, 18.5], [3.4, 35, 21.5]].forEach(([dx, from, to], i) => {
    const kohen = stage.walk('kohen_white', [ax + dx!, ramp(0, from!), from!], [ax + dx!, ramp(0, to!), to!], 12, ramp,
      !i ? { en: 'Kohanim keep the altar fire', he: 'הכהנים שומרים על אש המזבח' } : undefined,
      !i ? 1.65 : undefined);
    carryWood(stage, kohen);
  });
  for (const [x, z, action] of [[ax + 7.2, 7.4, 'tenufah'], [ax - 7, 7.6, 'idle']] as const) {
    stage.actor('kohen_white', [x, 9.05, z], [ax, 2], action);
  }
  // Silver-bowl Kohanim positioned cleanly in the midground, clear of the permanent silver Kohanim at [13, ±7] and Story card.
  for (const [x, z] of [[5.5, 11], [8.5, 13.5], [11.5, 10]] as const) {
    const kohen = stage.actor('kohen_white', [x, 0.06, z], [ax, 4], 'idle');
    const bowl = stage.grip(basin('silver'), kohen.torso);
    bowl.position.set(0, 0.17, 0.43);
    offerBeforeHim(stage, kohen);
  }
  for (const z of [-19, -22.5, -26]) stage.actor('levi_choir', [12, 0.06, z], [ax, 0], 'daven');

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

function tevesWaterRation(stage: Staging): void {
  // Cistern fed from Gichon clearly separated from both carriers (x ≤ 0.2) and rationing canopy (x ≥ 10.7).
  stage.put(chizkiyahuCistern(), [6.8, 0.03, 219.8], 0.32);
  stage.put(rationCanopy(), [13.8, 0.03, 226.2], Math.PI / 2);
  stage.put(watchBrazier(false), [13.6, 0.03, 229.6]);
  const rationGlow: { at: Vec3; radius: number }[] = [{ at: [13.6, 2.42, 229.6], radius: 2.3 }];

  // Carriers cradle their clay water jars cleanly against the right hip/shoulder (no floating beside ear).
  const carriers: readonly (readonly [Role, number, number, number])[] = [
    ['woman_shiloh', -4.8, 236, 218], ['woman_shiloh', -2.0, 241, 222.5], ['pilgrim_biblical', 0.4, 232, 214],
  ];
  carriers.forEach(([role, x, from, to], i) => {
    const rig = stage.walk(role, [x, 0.03, from], [x, 0.03, to], 13, undefined,
      i === 0 ? { en: 'Water for the besieged city', he: 'מים לעיר הנצורה' } : undefined,
      i === 0 ? 1.65 : undefined);
    const jar = stage.grip(waterJar(), rig.torso);
    jar.position.set(0.24, 0.16, 0.16);
    jar.rotation.set(0.18, 0, -0.14);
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
    stage.put(watchBrazier(false), [bx, RISHON_RAMPART, 248.0]);
    rationGlow.push({ at: [bx, RISHON_RAMPART + 2.35, 248.0], radius: 2.9 });
  }
  embers(stage, rationGlow);

  // Pull defenders inward so all 4 stand clearly visible against the distant southern siege ridge.
  for (const x of [-25, -15, 15, 25]) {
    stage.actor('pilgrim_biblical', [x, RISHON_RAMPART, 247.6], [x * 1.2, 650], x === 15 ? 'daven' : 'idle',
      x === -15 ? { en: 'Defenders on the wall', he: 'המגינים על החומה' } : undefined);
  }
  // Closer southern dayek siege ring (r ≈ 510–560 amos) with tall dark smoke visible over the South Wall.
  const ring: [number, number][] = [];
  for (let i = 0; i <= 11; i++) {
    const a = 0.92 + i * 0.125;
    const r = 525 + 30 * Math.sin(i * 2.1);
    ring.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  siegeLines(stage, ring, terrainY, {
    smokeColor: 0x3e3530,
    smokeOpacity: 0.50,
    smokeHeight: 132,
    smokeRadius: 13,
    fireRadius: 10.5,
    tentScale: 1.45,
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
    paintBox(1.75, 2.05, 0.16, 0, 1.02, 5.95, 0x3b2a1d);
    paintBox(2.1, 0.22, 0.28, 0, 2.12, 5.95, 0x6c4a2e);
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
  siegeLines(stage, ridgeArc, terrainY, {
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
  // Organic semicircular clusters of contemporary Yom Tov families clearing ezrasNashimThird steps (ending x=120.5),
  // corner Lishkos (|z| ∈ [43, 65]), and east wall (x = 183.5).
  festiveFamilies(stage, 4, 9, (s, row, i) => {
    const arc = Math.sin((i / 8) * Math.PI) * 3.8;
    const x = 133 + i * 4.75 + Math.sin(i * 1.7 + row * 1.3) * 1.25;
    const z = s * (8.6 + row * 4.35 + arc + Math.cos(i * 2.4 + row) * 0.7);
    return [x, 0, z];
  }, [INNER_EAST.face, 0], true);

  // Silver trumpeters clearly east of the 15 semicircular steps (safe against ezrasNashimThird).
  trumpetPair(stage, [[127, 0, 8.5], [127, 0, -8.5]], [195, 0],
    { en: 'Silver trumpets greet the dawn', he: 'חצוצרות הכסף מקדמות את השחר' });

  // Levi'im orchestra arc flanking the trumpeters with gleaming cedar & gold lyres.
  lyrePlayers(stage, [
    [124.5, 0, 14], [126.5, 0, 18], [128.5, 0, 22],
    [124.5, 0, -14], [126.5, 0, -18], [128.5, 0, -22],
  ], [190, 0], { en: 'Levi’im play in rejoicing', he: 'שירת הלוויים בשמחה' });

  // Plain gold, white linen & techeiles festive standards + warm festival bronze braziers (zero PointLights).
  const palette = ['gold', 'linen', 'techeiles', 'gold'] as const;
  [135, 144, 153, 162].forEach((bx, idx) => {
    for (const s of SIGNS) {
      stage.put(festiveBanner(palette[idx]!), [bx, 0, s * 6.2], s > 0 ? Math.PI : 0);
    }
  });
  const festGlow: { at: Vec3; radius: number }[] = [];
  for (const bx of [130.5, 148.5, 166.5]) {
    for (const s of SIGNS) {
      stage.put(watchBrazier(true), [bx, 0, s * 6.2]);
      festGlow.push({ at: [bx, 2.38, s * 6.2], radius: 2.5 });
    }
  }
  embers(stage, festGlow);
}

/** Square sapphire Luchos, a cubic pair as in Bava Basra 14a: six tefachim high and wide, three thick. */
function buildLuchosRemembranceProp(): THREE.Group {
  const p = new PropModel();
  const t = AMAH / 6;
  p.box('cedar', [2.3, 0.1, 0.78], [0, 0.24, 0]);
  for (const x of SIGNS) for (const z of SIGNS) p.box('cedar', [0.09, 0.2, 0.09], [x * 1.02, 0.1, z * 0.28]);
  p.box('marble', [2.2, 0.02, 0.7], [0, 0.3, 0]);
  for (const s of SIGNS) {
    const x = -0.62 + s * 0.26;
    p.box('sapphire', [6 * t, 6 * t, 3 * t], [x, 0.31 + 3 * t, 0]);
    for (let line = 0; line < 5; line++) p.box('engraving', [4.4 * t, 0.016, 0.008], [x, 0.31 + (1.1 + line * 0.95) * t, 1.5 * t + 0.003]);
  }
  // The fragments of the first Luchos, laid side by side with the same care.
  const shards: readonly (readonly [number, number, number, number, number])[] = [
    [0.24, 0.19, 0.15, 0.16, 0.2], [0.47, 0.23, 0.2, 0.13, -0.3], [0.71, 0.17, 0.13, 0.18, 0.7],
    [0.9, 0.2, 0.17, 0.14, 0.1], [0.35, 0.13, 0.11, -0.12, 0.9], [0.6, 0.2, 0.14, -0.13, 0.35], [0.84, 0.16, 0.12, -0.14, -0.6],
  ];
  shards.forEach(([x, w, h, z, turn], i) => {
    const shape = new THREE.Shape([[-w, -0.06], [w * 0.7, -h * 0.8], [w, h * 0.35], [w * 0.1, h], [-w * 0.8, h * 0.45]]
      .map(([a, b]) => new THREE.Vector2(a! * 0.62, b! * 0.62)));
    p.add('sapphire', new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: false }).rotateX(-Math.PI / 2 - 0.06 * (i % 3))
      .rotateY(turn).translate(x, 0.32, z));
  });
  return p.finish('Luchos and their fragments');
}

function tammuzLuchos(stage: Staging): void {
  // The stand is a teaching aid beside the Aron. In truth both sets rest inside it (Berachos 8b; Bava Basra 14b).
  const luchos = stage.put(buildLuchosRemembranceProp(), [-121.6, 0.1, -3.15], 0.35);
  // Little light reaches this corner of the Kodesh HaKodashim, so the stones carry a low light of their own.
  luchos.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      object.material.emissive.copy(object.material.color);
      object.material.emissiveIntensity = 0.34;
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
  const top = 9;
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
    const crest = open < 42 ? lerp(-9, top, (open - 13) / 29) + ((i * 3) % 4) * 1.45 - 1.2 : top;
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
  // Taller sloped mound of drafted limestone ashlar rubble fanned directly in front of the breach (kept clear north of the water pool).
  for (let i = 0; i < 88; i++) {
    const spread = ((i * 0.618) % 1) - 0.5;
    const depth = ((i * 0.414) % 1) - 0.42;
    const x = 62 + spread * 42;
    const z = northWallZ(62) - 92 + depth * 28;
    const dist = Math.hypot((x - 62) / 18, (z - (northWallZ(62) - 92)) / 12);
    const mound = Math.max(0, 1 - dist * 0.68) * 5.2;
    const s = 1.05 + (i % 4) * 0.34;
    p.add(i % 3 ? 'rubble' : 'stone', new THREE.BoxGeometry(1.75 * s, 1.05 * s, 1.2 * s).rotateY(i * 1.17).rotateZ(((i % 5) - 2) * 0.14)
      .translate(x * AMAH, terrainY(x, z) * AMAH + mound + 0.45 + (i % 3) * 0.55, z * AMAH));
  }
  stage.put(p.finish('Breached wall of the city'), [0, 0, 0]);
  smoke(stage, [[30, 6], [62, 0], [92, 8], [-40, 18], [138, 16]].map(([x, back], i): Plume => {
    const z = northWallZ(x!) - 96 - back!;
    return { at: [x!, terrainY(x!, z) + 8, z], height: 92 + (i % 3) * 18, radius: 28 };
  }), 12, 0x5c534b, 0.46);
  // Defenders on the flat roof of the northern stoa, behind its outer parapet (`stoas()` in templeEras.ts: 18 + 2.7),
  // and a line that stands in the court below. Nobody turns away.
  [28, 37, 47, 57, 68, 80].forEach((x, idx) => {
    const def = stage.actor('pilgrim_herodian', [x, 20.7, northWallZ(x) + 9], [x, -700], x === 47 ? 'pray_arms_up' : 'idle',
      x === 37 ? { en: 'Defenders on the northern rampart', he: 'המגינים על החומה הצפונית' } : undefined);
    tintActorGarment(stage, def, DEFENDER_TUNICS[idx % DEFENDER_TUNICS.length]!);
  });
  for (let i = 0; i < 12; i++) {
    const x = 16 + i * 5.6;
    const def = stage.actor(i % 4 === 1 ? 'tanna_sage' : 'pilgrim_herodian', [x, -0.48, -436 + (i % 2) * 5], [58, -560], i % 4 === 1 ? 'daven' : 'idle');
    if (i % 4 !== 1) tintActorGarment(stage, def, DEFENDER_TUNICS[(i + 3) % DEFENDER_TUNICS.length]!);
  }
}

function wickerBasket(): THREE.Group {
  const p = new PropModel();
  p.add('wicker', new THREE.LatheGeometry([[0, 0.02], [0.4, 0.02], [0.56, 0.62], [0.6, 0.66], [0.56, 0.7], [0.5, 0.63], [0.36, 0.08], [0, 0.08]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 20));
  for (let ring = 0; ring < 5; ring++) {
    p.add('cord', new THREE.TorusGeometry(0.425 + ring * 0.034, 0.018, 5, 20).rotateX(Math.PI / 2).translate(0, 0.12 + ring * 0.12, 0));
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    p.rod('cord', [0.55 * Math.cos(a), 0.66, 0.55 * Math.sin(a)], [0, 1.6, 0], 0.014);
  }
  return p.finish('Empty wicker basket');
}

function tammuzTamidCeases(stage: Staging): void {
  // Suppress live ambient trumpeters & slaughter attendants so the Kohanim truly bow in silence.
  stage.host.replaceFixed?.('Bayis Sheni', 'silver-1', 'silver--1', 'service-1', 'service--1', 'north-1', 'north--1');
  // Two ropes run over visible timber cantilever beams anchored inside the north wall crest so ropes terminate cleanly in-frame.
  const beam = 34.5, face = -64.4;
  [[7.5, 20.5], [13, 23.0]].forEach(([x, y], i) => {
    const gear = new PropModel();
    // Timber wall beam + angled support corbel bracket visibly anchored to the north wall face
    gear.rod('cedar', [0, beam * AMAH, -2.1], [0, (beam + 0.5) * AMAH, 0.25], 0.14);
    gear.rod('cedar', [0, (beam - 1.8) * AMAH, -1.6], [0, beam * AMAH, -0.15], 0.09);
    gear.rod('cord', [0, y! * AMAH + 1.58, 0], [0, (beam + 0.42) * AMAH, 0.06], 0.024);
    gear.rod('cord', [0.1, AZARAH_FLOOR * AMAH + 1.2, 0.2], [0.1, (beam + 0.42) * AMAH, 0.14], 0.02);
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
  // Set empty baskets slightly aside so they never crowd the kneeling mourners' arms.
  for (const [x, z, yaw] of [[11.8, -21.2, 0.2], [14.2, -23.8, 1.4]] as const) {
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
  festiveFamilies(stage, 5, 6, (s, row, i) => [127 + i * 5.4 + Math.cos(row + i) * 0.8, 0, s * (8.6 + row * 4.1 + Math.sin(i * 1.9) * 0.5)],
    [INNER_EAST.face, 0], false);
  trumpetPair(stage, [[121, 0, 8.4], [121, 0, -8.4]], [200, 0]);
  lyrePlayers(stage, [[121, 0, 12.4], [121, 0, 16], [121, 0, -12.4], [121, 0, -16]], [190, 0],
    { en: 'Levi’im sing over the daily Tamid', he: 'הלוויים בשירם על קרבן התמיד' });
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
    ['woman_shiloh', 47, 25, 'weep'], ['woman_shiloh', 43.5, 28.5, 'daven'], ['pilgrim_biblical', 41, -11, 'weep'],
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

const SHENI_ROOF = 112.06; // `top100` in `buildSheni()`, with its lime plaster.

function avKeysHeavenward(stage: Staging): void {
  const spots: readonly (readonly [number, number])[] = [[-57, 0], [-58.8, 5.2], [-58.8, -5.2], [-61.5, 9.6], [-61.5, -9.6], [-64.2, 3.2], [-64.2, -3.2]];
  const keys = spots.map(([x, z], i) => {
    const kohen = stage.actor('kohen_white', [x, SHENI_ROOF, z], [-30, z * 0.6], 'idle',
      i === 0 ? { en: 'Young Kohanim return the keys', he: 'פרחי כהונה משיבים את המפתחות' } : undefined,
      i === 0 ? 2.85 : undefined);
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
      // They rise and pass from sight. The Gemara's account of what received them stays in the text.
      key.position.y += 0.24 + 1.05 * flight + 0.16 * flight * flight;
      key.position.x += 0.1 * Math.sin(i * 2.2) * flight;
      key.rotation.set(-0.35 + 0.55 * Math.min(1, flight), elapsed * 0.4 + i + flight * 0.9, 0.12);
      key.scale.setScalar(Math.max(0.0001, 0.95 * (1 - ease((flight - 5.2) / 2.4))));
    });
  });
  const rising = veil(stage, 'Light about the rising keys', keys.length * 2, 0xffd27a, THREE.AdditiveBlending, [0, 0, 0]);
  stage.animate((elapsed, time) => {
    keys.forEach(({ key, start }, i) => {
      const bright = (0.35 + 0.65 * ease((time - start + 0.4) / 1.2)) * (1 - ease((time - start - 5.2) / 2.4));
      for (let j = 0; j < 2; j++) {
        const r = (0.48 + j * 0.36) * (0.92 + 0.08 * Math.sin(elapsed * 2 + i));
        rising.set(i * 2 + j, key.position.x, key.position.y + 0.16, key.position.z, r, r, (0.5 - j * 0.25) * bright);
      }
    });
  });
  smoke(stage, [[-92, -24], [-112, 20], [-134, -12], [-84, 24]].map(([x, z]): Plume => (
    { at: [x!, SHENI_ROOF + 1, z!], height: 48, radius: 17 })), 14, 0x5c504b, 0.28);
}

/** The paved street below the Kotel, as `robinsonsArch()` lays it: `u` runs south from Robinson's Arch, `d` west from the wall. */
const kotelStreet = (u: number, d: number): Vec3 => {
  const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
  const [x, z] = HERODIAN_AMOS.robinson;
  // The paving climbs 0.54 amah every four amos north of u = -38. The kerbed walk beside the wall is 0.4 higher.
  const course = -244 + Math.floor((u + 244) / 2) * 2;
  const y = -63 + Math.ceil((-38 - course) / 4) * 0.54 + (d < 8.8 ? 0.4 : 0);
  return [x + u * Math.cos(yaw) + d * Math.sin(yaw), d < 8.8 ? Math.max(y, -43.15) : y, z - u * Math.sin(yaw) + d * Math.cos(yaw)];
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

function buildHerodianRubblePile(count: number, wide: number, deep: number, size: number): THREE.Group {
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
  for (let i = 0; i < count; i++) {
    const u = (i * 0.618034) % 1, v = (i * 0.414214 + 0.21) % 1;
    const s = size * (0.72 + ((i * 7) % 5) * 0.13);
    const lift = i % 4 === 3 ? s * 0.86 : 0;
    const w = s * 1.78, h = s * 0.84, d = s * 1.04;
    const bevel = Math.min(0.08, s * 0.06);
    const rx = ((i % 3) - 1) * 0.04;
    const ry = i * 1.9;
    const rz = ((i % 5) - 2) * 0.095;
    const tx = (u - 0.5) * wide;
    const ty = h * 0.45 + lift;
    const tz = (v - 0.5) * deep;
    const target = i % 3 ? stoneGeos : paleGeos;
    // Chamfered core + raised Herodian dressed boss slab so each fallen block catches twilight highlights cleanly.
    const core = new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(tx, ty, tz);
    const coreOut = core.index ? core.toNonIndexed() : core;
    if (coreOut !== core) core.dispose();
    target.push(coreOut);
    const boss = new THREE.BoxGeometry(w - bevel * 2.4, h - bevel * 2.1, d + bevel * 0.45).rotateX(rx).rotateY(ry).rotateZ(rz).translate(tx, ty, tz);
    const bossOut = boss.index ? boss.toNonIndexed() : boss;
    if (bossOut !== boss) boss.dispose();
    target.push(bossOut);
  }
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
  const worshippers: readonly (readonly [Role, number, number, Action, number, number])[] = [
    ['pilgrim_herodian', -164.2, 2.0, 'daven', 0.96, 0.18],
    ['tanna_sage', -159.4, 2.9, 'weep', 1.03, 0.26],
    ['pilgrim_herodian', -156.1, 1.9, 'daven', 0.94, 0.08],
    ['pilgrim_herodian', -151.3, 3.6, 'idle', 1.05, 0.12],
    ['tanna_sage', -147.8, 2.1, 'daven', 0.98, 0.30],
    ['pilgrim_herodian', -158.0, 5.8, 'weep', 1.02, 0.22],
    ['pilgrim_herodian', -150.1, 6.2, 'daven', 0.93, 0.14],
    ['tanna_sage', -143.8, 4.9, 'daven', 1.01, 0.20],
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
  const women: CrowdSpot[] = [-136, -133, -130.4, -127.5].map((u, i) => {
    const at = kotelStreet(u, 2.4 + (i % 2) * 1.5);
    const wall = kotelStreet(u, 0);
    return { at, yaw: facing(at[0], at[2], wall[0], wall[2]), variant: i % 3 };
  });
  crowd(stage, 'woman_sheni', women);
  // The great fallen stones of the year 70 still lie on the Herodian street farther south.
  stage.put(buildHerodianRubblePile(22, 11, 4.6, 1.25), kotelStreet(-137, 16.5), HERODIAN_WALLS_AMOS.westLowerYaw);
}

function avJoy(stage: Staging): void {
  // Three circles of men in the south-east of the outer court, and women and children in their own circle beside them.
  const people: Record<'modern_frum' | 'woman_modern' | 'child_modern', CrowdSpot[]> = { modern_frum: [], woman_modern: [], child_modern: [] };
  const circle = (dress: keyof typeof people, cx: number, cz: number, r: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU;
      const x = cx + r * Math.cos(a), z = cz + r * Math.sin(a);
      people[dress].push({ at: [x, 0, z], yaw: facing(x, z, cx, cz), scale: 0.95 + (i % 4) * 0.025,
        variant: dress === 'modern_frum' ? i % MODERN_STYLES.length : dress === 'woman_modern' ? i % 4 : 0 });
    }
  };
  circle('modern_frum', 150, 22, 9, 22);
  circle('child_modern', 150, 22, 4.2, 9);
  circle('modern_frum', 127, 20, 7, 17);
  circle('woman_modern', 150, -21, 9, 22);
  circle('child_modern', 150, -21, 4.2, 9);
  circle('woman_modern', 127, -20, 7, 17);
  for (const [dress, spots] of Object.entries(people) as [CrowdDress, CrowdSpot[]][]) crowd(stage, dress, spots, false, true);
  trumpetPair(stage, [[162, 0, 12], [162, 0, -12]], [230, 0],
    { en: 'The joy of Yerushalayim', he: 'שמחתה של ירושלים' });
}

const RUIN_FLOOR = 0.06; // Level of the Azarah paving in `buildRishon()`.

/** Har HaBayis after the first Churban: broken paving, the footing of the altar, and the fallen House beyond it. */
function ruinedMount(stage: Staging): void {
  const p = new PropModel();
  const A = AMAH;
  p.box('earth', [420 * A, 16 * A, 400 * A], [0, -8 * A - 0.02, 0]);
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
  for (const [x, z, i] of [[10, -30, 1], [17, 24, 2], [2, 27, 3], [-3, -24, 4], [19, -36, 5], [-30, 20, 6], [-32, -19, 7]] as const) {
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
    gift.position.set(0, 0.17, 0.42);
    offerBeforeHim(stage, rig);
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
  stage.host.replaceFixed?.('Bayis Sheni before Herod', 'ramp-0', 'ramp-1', 'ramp-2');
  const { altar: [ax], altarTopY, levels } = ERA_LAYOUT.bayis_sheni_ezra;
  const base = levels.kohanim;
  const floor = base + 0.04;
  const scale = (altarTopY - base) / (MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1]);
  // The same Kevesh as `secondTempleAltar()` in flythrough.ts.
  const kevesh = (_: number, z: number) => THREE.MathUtils.clamp(base + (rampY(z) - MIZBEACH_HAOLAH.position[1]) * scale, floor, altarTopY);
  const bearer = stage.walk('kohen_white', [ax + 3.2, kevesh(0, 36), 36], [ax + 3.2, kevesh(0, 21), 21], 12, kevesh,
    { en: 'Fire for the rebuilt altar', he: 'אש למזבח שנבנה על מכונו' });
  const pan = stage.grip(firePan(), bearer.torso);
  pan.position.set(0, 0.18, 0.46);
  offerBeforeHim(stage, bearer);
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
  carryWood(stage, stage.walk('kohen_white', [ax - 3.2, kevesh(0, 41), 41], [ax - 3.2, kevesh(0, 26), 26], 12, kevesh));
  stage.actor('kohen_gadol_zahav', [7.4, floor, 19], [ax, 4], 'pray_arms_up', { en: 'Yeshua ben Yotzadak', he: 'ישוע בן יוצדק' });
  stage.figure('civilian_ezra', [16.6, levels.yisrael + 0.04, 15.5], facing(16.6, 15.5, ax, 4));
  const exiles: CrowdSpot[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = 16.4 + row * 2.7, z = 18.6 + i * 2.5 + row * 0.8;
    exiles.push({ at: [x, levels.yisrael + 0.04, z], yaw: facing(x, z, ax, 8), variant: (i + row) % 3, scale: 0.95 + (i % 4) * 0.025 });
  }
  crowd(stage, 'returning_exile', exiles, false, true);
}

function gedalyahJoy(stage: Staging): void {
  // The outer court before the inner south gate, whose way to the altar stays clear.
  festiveFamilies(stage, 5, 6, (s, row, i) => [s * (11 + i * 3.7 + Math.sin(row * 2 + i) * 0.5), 0, 121 + row * 4.3 + Math.cos(i * 1.7) * 0.6],
    [0, 60], true);
  lyrePlayers(stage, [[-8.6, 0, 114], [8.6, 0, 114], [-12.6, 0, 114], [12.6, 0, 114]], [0, 160],
    { en: 'Love truth and peace', he: 'האמת והשלום אהבו' });
}

// ---------------------------------------------------------------------------
// Pass #84 — Bayis Rishon: Expansion of Jerusalem & Urim veTumim Inquiry
// ---------------------------------------------------------------------------

const RISHON_OUTER_FLOOR = 0.03;
const RISHON_ULAM_FLOOR = 0.12;

/** Carved cedar staff held upright by a First Temple prophet or elder. */
function prophetStaff(): THREE.Group {
  const p = new PropModel();
  p.rod('cedar', [0, 0, 0], [0, 1.48, 0], 0.022, 0.017);
  p.oval('endgrain', [0.036, 0.044, 0.036], [0, 1.50, 0]);
  return p.finish('Prophet cedar staff');
}

/** Sculpted gold tray lined with folded linen holding a single golden-crust Todah thanksgiving loaf (Shevuos 15b). */
function todahLoafTray(inner: boolean): THREE.Group {
  const p = new PropModel();
  p.add('gold', new THREE.CylinderGeometry(0.24, 0.19, 0.045, 16).translate(0, 0.0225, 0));
  p.add('gold', new THREE.TorusGeometry(0.235, 0.015, 7, 18).rotateX(Math.PI / 2).translate(0, 0.048, 0));
  // Folded white linen cloth lining beneath the loaf.
  p.oval(inner ? 'linen' : 'stonePale', [0.195, 0.014, 0.195], [0, 0.048, 0]);
  // Sculpted golden-crust braided oval Todah loaf.
  p.oval('bread', [0.165, 0.068, 0.122], [0, 0.095, 0]);
  p.oval('ochre', [0.132, 0.036, 0.088], [0, 0.132, 0]);
  for (const offset of [-0.042, 0, 0.042]) {
    p.oval('ochre', [0.052, 0.022, 0.096], [offset, 0.118, 0]);
  }
  return p.finish(inner ? 'Inner Todah loaf tray' : 'Outer Todah loaf tray');
}

/** Low curved limestone bench arc for the Great Sanhedrin seated outside the inner court. */
function expansionBenchArc(radius: number, startRad: number, endRad: number): THREE.Group {
  const p = new PropModel();
  const shape = new THREE.Shape();
  const r0 = radius - 0.55;
  const r1 = radius + 0.55;
  shape.absarc(0, 0, r1 * AMAH, startRad, endRad, false);
  shape.absarc(0, 0, r0 * AMAH, endRad, startRad, true);
  p.add('stone', new THREE.ExtrudeGeometry(shape, { depth: 0.72 * AMAH, bevelEnabled: false, curveSegments: 24 })
    .rotateX(-Math.PI / 2));
  p.add('marble', new THREE.ExtrudeGeometry(shape, { depth: 0.14 * AMAH, bevelEnabled: false, curveSegments: 24 })
    .rotateX(-Math.PI / 2).translate(0, 0.72 * AMAH, 0));
  return p.finish('Sanhedrin curved stone bench');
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
    elders.push({ at: [x, RISHON_OUTER_FLOOR + 0.65, z], yaw: facing(x, z, 38, 0), variant: i % 3, scale: 0.90 });
  }
  for (let i = 0; i < 11; i++) {
    const a = lerp(-Math.PI * 0.39, Math.PI * 0.39, i / 10);
    const x = cx + Math.cos(a) * 12.6;
    const z = cz - Math.sin(a) * 12.6;
    elders.push({ at: [x, RISHON_OUTER_FLOOR + 0.65, z], yaw: facing(x, z, 38, 0), variant: (i + 1) % 3, scale: 0.90 });
  }
  crowd(stage, 'rishon_elder', elders, true);

  // Ceremonial cedar table bearing the two Todah loaves in the center of the assembly (sized so both gold trays seat cleanly).
  const table = new PropModel();
  table.box('cedar', [1.15, 0.08, 1.04], [0, 0.78, 0]);
  for (const sx of SIGNS) for (const sz of SIGNS) {
    table.box('cedar', [0.09, 0.76, 0.09], [sx * 0.48, 0.38, sz * 0.42]);
  }
  stage.put(table.finish('Todah ceremony table'), [45.0, RISHON_OUTER_FLOOR, 0]);
  stage.put(todahLoafTray(true), [45.0, RISHON_OUTER_FLOOR + 0.82 / AMAH, -0.52]);
  stage.put(todahLoafTray(false), [45.0, RISHON_OUTER_FLOOR + 0.82 / AMAH, 0.52]);

  // Kohen Gadol wearing Choshen/Urim veTumim, flanked by the King (north) and Prophet (south).
  stage.actor('kohen_gadol_zahav', [39.8, RISHON_OUTER_FLOOR, 0], [52, 0], 'idle',
    { en: 'Kohen Gadol · Urim veTumim', he: 'כהן גדול · אורים ותומים' });
  const king = stage.figure('king_shlomo', [41.2, RISHON_OUTER_FLOOR, -3.0], facing(41.2, -3.0, 52, 0));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [41.2, RISHON_OUTER_FLOOR, 3.0], facing(41.2, 3.0, 52, 0));
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  staff.position.set(0, -0.68, 0.02);
  stage.animate((elapsed) => {
    prophet.torso.rotation.x = Math.sin(elapsed * 1.3) * 0.015;
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
    prophet.rightArm.rotation.set(-0.22, 0, -0.10);
    prophet.rightForearm.rotation.set(-0.35, 0, 0);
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

  // Small stone hearth/brazier marker east of the procession where the trailing outer loaf is burned.
  const hearth = new PropModel();
  hearth.add('stone', new THREE.CylinderGeometry(0.46, 0.54, 0.48, 12).translate(0, 0.24, 0));
  hearth.add('char', new THREE.CylinderGeometry(0.36, 0.38, 0.06, 12).translate(0, 0.49, 0));
  stage.put(hearth.finish('Burning hearth for outer loaf'), [64.2, RISHON_OUTER_FLOOR, 39.0]);
  embers(stage, [{ at: [64.2, RISHON_OUTER_FLOOR + 1.25, 39.0], radius: 0.9 }], () => 0.72);

  // Inner Kohen bearing the first Todah loaf aloft (eaten at the boundary to seal sanctity).
  const innerBearer = stage.walk('kohen_white', [46, RISHON_OUTER_FLOOR, 34], [61, RISHON_OUTER_FLOOR, 34], 12,
    undefined, { en: 'Inner Todah Loaf (eaten)', he: 'חלת תודה פנימית (נאכלת)' }, 0.35);
  const innerTray = stage.grip(todahLoafTray(true), innerBearer.torso);
  innerTray.position.set(0, 0.38, 0.40);
  stage.animate((elapsed) => {
    const lift = Math.sin(elapsed * 1.8) * 0.035;
    innerBearer.leftArm.rotation.set(-1.35 + lift, 0, -0.08);
    innerBearer.rightArm.rotation.set(-1.35 + lift, 0, 0.08);
    innerBearer.leftForearm.rotation.x = innerBearer.rightForearm.rotation.x = -0.35;
  });

  // Outer Kohen following slightly behind with the second loaf (burned after completion).
  const outerBearer = stage.walk('kohen_white', [42, RISHON_OUTER_FLOOR, 39], [57, RISHON_OUTER_FLOOR, 39], 12,
    undefined, { en: 'Outer Todah Loaf (burned)', he: 'חלת תודה חיצונית (נשרפת)' }, 0.25);
  const outerTray = stage.grip(todahLoafTray(false), outerBearer.torso);
  outerTray.position.set(0, 0.16, 0.42);
  offerBeforeHim(stage, outerBearer);

  // Kohen Gadol, King, and Prophet accompanying behind the two loaves.
  stage.walk('kohen_gadol_zahav', [37.5, RISHON_OUTER_FLOOR, 36.2], [51.5, RISHON_OUTER_FLOOR, 36.2], 12);
  const king = stage.figure('king_shlomo', [35.0, RISHON_OUTER_FLOOR, 34.4], facing(35.0, 34.4, 58, 34.4));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [35.0, RISHON_OUTER_FLOOR, 38.0], facing(35.0, 38.0, 58, 38.0));
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  staff.position.set(0, -0.68, 0.02);
  stage.animate(() => {
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
  });

  // Accompanying Sanhedrin elders walking behind the leaders.
  const escort: CrowdSpot[] = [];
  for (let i = 0; i < 6; i++) {
    const x = 31.0 - (i % 2) * 2.2;
    const z = 32.8 + Math.floor(i / 2) * 3.4;
    escort.push({ at: [x, RISHON_OUTER_FLOOR, z], yaw: facing(x, z, 60, z), variant: i % 3, scale: 0.96 });
  }
  crowd(stage, 'rishon_elder', escort);
}

function expansionTehillimCorner(stage: Staging): void {
  // Southeast outer corner clear of the inner courtyard eastern wall face (x = 28.0) and slab (y = 0.06 inside x <= 28).
  const corner = new PropModel();
  corner.box('stone', [1.45, 0.72, 1.45], [0, 0.36, 0]);
  corner.box('marble', [1.60, 0.14, 1.60], [0, 0.79, 0]);
  corner.box('stonePale', [0.85, 0.22, 0.85], [0, 0.97, 0]);
  stage.put(corner.finish('Consecrated courtyard cornerstone'), [29.8, RISHON_OUTER_FLOOR, 66.0]);

  stage.put(festiveBanner('gold'), [29.6, RISHON_OUTER_FLOOR, 61.8], 0.35);
  stage.put(festiveBanner('linen'), [31.2, RISHON_OUTER_FLOOR, 69.4], -0.45);

  // Levitical choir with cedar lyres singing Tehillim 30 & 91 toward the corner.
  lyrePlayers(stage, [
    [35.2, RISHON_OUTER_FLOOR, 56.5],
    [37.4, RISHON_OUTER_FLOOR, 59.0],
    [38.8, RISHON_OUTER_FLOOR, 62.2],
    [38.0, RISHON_OUTER_FLOOR, 65.4],
    [35.6, RISHON_OUTER_FLOOR, 67.8],
  ], [29.8, 65.5], { en: 'Levi’im singing Tehillim 30', he: 'הלויים שרים מזמור שיר חנוכת הבית' });

  trumpetPair(stage, [[32.8, RISHON_OUTER_FLOOR, 53.8], [33.2, RISHON_OUTER_FLOOR, 70.4]], [29.8, 65.5]);

  // Kohen Gadol, King, and Prophet presiding beside the cornerstone (clear of 1.60 m plinth).
  stage.actor('kohen_gadol_zahav', [32.6, RISHON_OUTER_FLOOR, 63.0], [29.8, 66.0], 'pray_arms_up');
  const king = stage.figure('king_shlomo', [33.2, RISHON_OUTER_FLOOR, 60.2], facing(33.2, 60.2, 29.8, 66.0));
  poseRoyalStillness(stage, king, 0);
  const prophet = stage.figure('civilian_rishon', [33.4, RISHON_OUTER_FLOOR, 66.6], facing(33.4, 66.6, 29.8, 66.0));
  const staff = stage.grip(prophetStaff(), prophet.handHold);
  staff.position.set(0, -0.68, 0.02);
  stage.animate(() => {
    prophet.leftArm.rotation.set(-0.62, 0, 0.10);
    prophet.leftForearm.rotation.set(-0.66, 0, 0);
  });

  // Joyful Biblical-era onlookers behind the choir.
  const onlookers: CrowdSpot[] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const x = 42.0 + row * 3.4 + (i % 2) * 0.6;
    const z = 54.5 + i * 2.7 + row * 0.7;
    onlookers.push({ at: [x, RISHON_OUTER_FLOOR, z], yaw: facing(x, z, 28.8, 64.0), variant: (i + row) % 3, scale: 0.96 });
  }
  crowd(stage, 'rishon_elder', onlookers, false, true);
}

/** Twelve illuminated Choshen gemstone overlays matched verbatim to `humanFigures.ts` torso-local coordinates. */
function attachChoshenGlow(stage: Staging, rig: DetailedHumanRig, animateLetters: boolean): void {
  const TORSO_Y = 0.82;
  const gemsGroup = new THREE.Group();
  gemsGroup.name = 'Choshen Urim veTumim glow';
  const stoneGeo = new THREE.BoxGeometry(0.036, 0.030, 0.014);
  const stoneMatBase = new THREE.MeshStandardMaterial({
    color: 0xffdf80,
    emissive: 0xffb830,
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.15,
    side: THREE.FrontSide,
  });
  stoneMatBase.defines = { ...stoneMatBase.defines, TB_NO_POINT_LIGHTS: '' };

  const stones: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseZ: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.056 - col * 0.056;
    const y = 1.326 - row * 0.047 - TORSO_Y;
    const baseZ = 0.172 - Math.abs(col - 1) * 0.005 + 0.005;
    const mat = stoneMatBase.clone();
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    const mesh = new THREE.Mesh(stoneGeo, mat);
    mesh.position.set(x, y, baseZ);
    gemsGroup.add(mesh);
    stones.push({ mesh, mat, baseZ });
  }
  stoneMatBase.dispose();
  stage.grip(gemsGroup, rig.torso);

  // Delicate translucent golden halo veil anchored directly in front of the Choshen (world origin batch).
  const halo = veil(stage, 'Choshen golden aura', 1, 0xffd166, THREE.AdditiveBlending, [0, 0, 0]);
  const choshenWorld = new THREE.Vector3();
  const centerStone = stones[4]!.mesh;
  // Five stones illuminate sequentially to suggest protruding letters forming an answer (Yoma 73b).
  const activeSequence = [1, 4, 3, 7, 10] as const;

  stage.animate((elapsed, sceneElapsed) => {
    let totalGlow = 0;
    stones.forEach(({ mesh, mat, baseZ }, i) => {
      if (!animateLetters) {
        const pulse = 0.16 + 0.10 * Math.sin(elapsed * 2.0 + i * 0.5);
        mat.emissiveIntensity = pulse;
        mesh.position.z = baseZ;
        totalGlow += pulse;
        return;
      }
      const seqIdx = activeSequence.indexOf(i as typeof activeSequence[number]);
      if (seqIdx < 0) {
        mat.emissiveIntensity = 0.12 + 0.05 * Math.sin(elapsed * 1.4 + i);
        mesh.position.z = baseZ;
        return;
      }
      const reveal = ease((sceneElapsed - (1.0 + seqIdx * 1.6)) / 1.4);
      const shimmer = 0.85 + 0.15 * Math.sin(elapsed * 4.2 + seqIdx * 1.1);
      const intensity = 0.18 + reveal * 2.15 * shimmer;
      mat.emissiveIntensity = intensity;
      mesh.position.z = baseZ + reveal * 0.011;
      totalGlow += reveal * shimmer;
    });
    rig.root.updateMatrixWorld(true);
    centerStone.getWorldPosition(choshenWorld);
    const radius = animateLetters ? 0.16 + Math.min(1, totalGlow * 0.22) * 0.14 : 0.14;
    const opacity = animateLetters ? 0.10 + Math.min(1, totalGlow * 0.22) * 0.34 : 0.09;
    halo.set(0, choshenWorld.x - 0.03, choshenWorld.y - 0.03, choshenWorld.z, radius, radius * 1.05, opacity);
  });
}

function urimApproach(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1');
  const kg = stage.actor('kohen_gadol_zahav', [-65.2, RISHON_ULAM_FLOOR, 0], [-124, 0], 'idle',
    { en: 'Kohen Gadol · Bigdei Zahav', he: 'כהן גדול בבגדי זהב' });
  attachChoshenGlow(stage, kg, false);

  const king = stage.figure('king_shlomo', [-57.8, RISHON_ULAM_FLOOR, 0.2], facing(-57.8, 0.2, -124, 0));
  poseRoyalStillness(stage, king, 0.05);
  stage.animate((_elapsed, sceneElapsed) => {
    const t = ease(sceneElapsed / 9.5);
    king.root.position.x = lerp(-57.8, -61.4, t) * AMAH;
  });

  const avBeisDin = stage.figure('civilian_rishon', [-59.8, RISHON_ULAM_FLOOR, -2.5], facing(-59.8, -2.5, -124, 0));
  stage.animate((elapsed) => {
    avBeisDin.torso.rotation.x = 0.04 + Math.sin(elapsed * 1.2) * 0.01;
    avBeisDin.head.rotation.x = 0.06;
  });
}

function urimQuestion(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1');
  const kg = stage.actor('kohen_gadol_zahav', [-65.2, RISHON_ULAM_FLOOR, 0], [-124, 0], 'daven',
    { en: 'Facing the Aron & Shechinah', he: 'פניו למערב כלפי השכינה' });
  attachChoshenGlow(stage, kg, false);

  const king = stage.figure('king_shlomo', [-61.6, RISHON_ULAM_FLOOR, 0.0], facing(-61.6, 0.0, -124, 0));
  poseRoyalStillness(stage, king, 0.12);

  const avBeisDin = stage.figure('civilian_rishon', [-59.6, RISHON_ULAM_FLOOR, 2.4], facing(-59.6, 2.4, -124, 0));
  stage.animate((elapsed) => {
    avBeisDin.torso.rotation.x = 0.07 + Math.sin(elapsed * 1.3) * 0.01;
    avBeisDin.head.rotation.x = 0.10;
  });
}

function urimLettersAnswer(stage: Staging): void {
  stage.host.replaceFixed?.('Bayis Rishon', 'blessing-1', 'blessing--1');
  const kg = stage.actor('kohen_gadol_zahav', [-65.2, RISHON_ULAM_FLOOR, 0], [-124, 0], 'idle',
    { en: 'Illuminated Choshen Letters', he: 'אותיות החושן מאירות' }, -0.05);
  stage.animate(() => {
    kg.head.rotation.x = 0.22;
    kg.torso.rotation.x = 0.04;
    kg.leftArm.rotation.set(-0.22, 0, 0.10);
    kg.rightArm.rotation.set(-0.22, 0, -0.10);
    kg.leftForearm.rotation.set(-0.42, 0, 0);
    kg.rightForearm.rotation.set(-0.42, 0, 0);
  });
  attachChoshenGlow(stage, kg, true);

  const king = stage.figure('king_shlomo', [-61.5, RISHON_ULAM_FLOOR, 0.0], facing(-61.5, 0.0, -124, 0));
  poseRoyalStillness(stage, king, 0.10);
}

const YISRAEL_FLOOR = SHENI.levels.yisrael + 0.04;
const beseira = { en: 'Elders of B’nei Beseira', he: 'זקני בני בתירה' };
const hillel = { en: 'Hillel HaZaken', he: 'הלל הזקן' };

function elder(stage: Staging, [x, fixedY, z]: Vec3, [tx, tz]: readonly [number, number], label?: BilingualText, speaking = false) {
  return stage.host.place('pilgrim_herodian', x, z, tx, tz, speaking ? 'speak_joy' : 'idle', { fixedY, elder: true, label });
}

// Local +Z is the animal's nose. The blade lies lengthwise in the fleece (Pesachim 66a).
function pesachLamb(knife: boolean) {
  const p = new PropModel();
  const pairs = [new PropModel(), new PropModel()];
  p.oval('linen', [0.20, 0.22, 0.39], [0, 0.46, 0]);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const angle = j * 0.85 + (i % 2) * 0.12;
      const r = 0.156 - 0.013 * i * i;
      p.oval('flour', [0.088, 0.092, 0.113], [r * Math.sin(angle), 0.46 + r * Math.cos(angle), i * 0.137]);
    }
  }
  p.oval('linen', [0.126, 0.18, 0.125], [0, 0.59, 0.31]);
  p.oval('stonePale', [0.104, 0.116, 0.163], [0, 0.69, 0.416]);
  p.oval('flour', [0.11, 0.06, 0.105], [0, 0.78, 0.39]);
  p.oval('muzzle', [0.053, 0.034, 0.032], [0, 0.65, 0.561]);
  for (const s of SIGNS) {
    p.oval('hoofDark', [0.013, 0.014, 0.014], [s * 0.085, 0.716, 0.492]);
    p.oval('linen', [0.09, 0.029, 0.043], [s * 0.137, 0.733, 0.377]);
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
  if (knife) body.add(pairs[0].finish('First diagonal'), pairs[1].finish('Second diagonal'));
  return body;
}

function hillelQuestion(stage: Staging) {
  const lamb = pesachLamb(false);
  for (const s of SIGNS) {
    const sage = elder(stage, [58, NASHIM_FLOOR, s * 2], [56, -s * 2], beseira);
    stage.animate(t => { sage.head.rotation.y = 0.21 * Math.sin(t + s); });
    for (let i = 0; i < 6; i++) {
      const x = 61 + i * 2.1, z = s * (8.4 - i * 1.33);
      stage.actor('pilgrim_herodian', [x, NASHIM_FLOOR, z], [58, 0], 'idle');
      if (i % 2 === 0) stage.put(lamb.clone(), [x - 1.5, NASHIM_FLOOR, z - s * 1.8], -1.55 + s * 0.23);
    }
  }
}

function hillelProofs(stage: Staging) {
  elder(stage, [20.5, YISRAEL_FLOOR, 0], [12, 0], hillel, true);
  for (const s of SIGNS) {
    for (let i = 0; i < 3; i++) {
      elder(stage, [19.5 + 0.75 * i * i, YISRAEL_FLOOR, s * (3 + 2.4 * i)], [20.5, 0], i ? undefined : beseira);
      stage.actor('kohen_white', [9.5, AZARAH_FLOOR, s * (1 + 2.5 * i)], [20.5, 0], 'idle');
    }
  }
}

function hillelFleece(stage: Staging) {
  elder(stage, [55, NASHIM_FLOOR, 0], [62, 0], hillel);
  const lamb = pesachLamb(true);
  for (const s of SIGNS) {
    elder(stage, [56, NASHIM_FLOOR, s * 3], [62, 0], beseira);
    for (let i = 0; i < 3; i++) {
      const x = 64 + i, z = s * (1.4 + 2.75 * i);
      const leader = stage.walk('pilgrim_herodian', [x - 2, NASHIM_FLOOR, z], [x - 6, NASHIM_FLOOR, z], 6);
      const animal = stage.put(lamb.clone(), [x, NASHIM_FLOOR, z], -Math.PI / 2);
      const legs = [animal.getObjectByName('First diagonal')!, animal.getObjectByName('Second diagonal')!];
      stage.animate((_, t) => {
        animal.position.x = leader.root.position.x + 2 * AMAH;
        const stride = 0.064 * Math.sin(5 * t + i + s) * (1 - ease(t - 5));
        legs[0].position.z = stride;
        legs[1].position.z = -stride;
      });
    }
  }
}

function hillelNasi(stage: Staging) {
  stage.host.replaceFixed?.('Bayis Sheni', 'entry--1', 'entry-1');
  elder(stage, [22, YISRAEL_FLOOR, 0], [26, 0], { en: 'Hillel the Nasi', he: 'הלל הנשיא' });
  trumpetPair(stage, SIGNS.map(s => [22, YISRAEL_FLOOR, s * 4]), [32, 0]);
  for (const s of SIGNS) {
    elder(stage, [22, YISRAEL_FLOOR, s * 3.2], [22, 0], beseira);
    const bowl = basin(s < 0 ? 'gold' : 'silver');
    for (let i = -4; i <= 4; i++) {
      const priest = stage.actor('kohen_white', [8.5 + s, AZARAH_FLOOR, 2.4 * i], [8.5 + s, s * 14], 'idle');
      offerBeforeHim(stage, priest);
      stage.grip(bowl.clone(), priest.torso).position.set(0, 0.37, 0.49);
    }
    for (let i = 0; i < 4; i++) {
      stage.actor('levi_choir', [18.5, YISRAEL_FLOOR, s * (2 + 2.4 * i)], [24, 0], 'speak_joy');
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
  const { group, head } = heiferBody();
  group.name = 'Imperial calf';
  group.scale.setScalar(0.64);
  group.traverse(child => {
    if (child instanceof THREE.Mesh && child.material.color.getHex() === finishes.hide[0]) child.material.color.setHex(0xb47842);
  });
  stage.put(group, [11.0, AZARAH_FLOOR, -18], 1.32);
  stage.animate(t => { head.rotation.x = 0.12 + 0.08 * Math.sin(t); });
  for (const [x, z] of [[8.6, -16.4], [11.0, -15.6], [9.2, -19.5]]) {
    const priest = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [11.0, -18], 'idle',
      { en: 'Inspecting Kohanim', he: 'כהנים בודקי מומין' });
    poseRoyalStillness(stage, priest, 0.26);
  }
  // Per Gittin 56a & Keilim 1:8, Bar Kamtza (a Jerusalemite) brought Caesar's calf and waits grounded on Ezras Yisrael (13.54).
  const envoy = stage.actor('pilgrim_herodian', [16.5, YISRAEL_FLOOR, -16], [11.0, -18], 'idle',
    { en: 'Bar Kamtza', he: 'בר קמצא' });
  tintActorGarment(stage, envoy, 0x923c32);
}

function kamtzaDebate(stage: Staging) {
  for (const s of SIGNS) {
    for (let i = -2; i <= 2; i++) {
      const sage = elder(stage, [20.5 + s * (2.5 - 0.29 * i * i), YISRAEL_FLOOR, 50 + 2 * i], [20.5, 50], undefined, i === s);
      stage.animate(t => { sage.head.rotation.y = 0.15 * Math.sin(0.8 * t + i + s); });
    }
    stage.actor('kohen_white', [15, YISRAEL_FLOOR, 50 + s * 2], [20.5, 50], 'idle');
  }
}

function kamtzaPause(stage: Staging) {
  const rabbi = elder(stage, [20.5, YISRAEL_FLOOR, 50], [23.5, 44.5],
    { en: 'R. Zechariah ben Avkulas', he: 'רבי זכריה בן אבקולס' });
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8;
    elder(stage, [20.5 + 2.5 * Math.cos(a), YISRAEL_FLOOR, 50 + 4 * Math.sin(a)], [20.5, 50]);
  }
  const bar = stage.actor('pilgrim_herodian', [23.5, YISRAEL_FLOOR, 44.5], [20.5, 50], 'idle',
    { en: 'Bar Kamtza', he: 'בר קמצא' });
  const yaw = bar.root.rotation.y;
  stage.animate((_, t) => {
    rabbi.head.rotation.x = 0.25;
    bar.root.rotation.y = lerp(yaw, Math.PI / 2, ease((t - 1) / 3));
  });
}

function kamtzaUnity(stage: Staging) {
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    stage.host.place('pilgrim_herodian', 190 + 3.1 * Math.cos(a), 3.1 * Math.sin(a), 188, 0, 'idle',
      { elder: i % 3 === 0, fixedY: PAVEMENT });
  }
  radiance(stage, [190, 2.6, 0], 5, 3.5, 0.28);
}

const tileAt: Vec3 = [143.2, NASHIM_FLOOR, -37.2];

function splitLog(p: PropModel, x: number, y: number, z: number, length: number, bark: Finish) {
  // Half-round bark with a flat split face and a lighter cross-section at either end.
  const section = new THREE.Shape();
  section.absarc(0, 0, 0.084, 0, Math.PI, false);
  section.closePath();
  p.add(bark, new THREE.ExtrudeGeometry(section, { depth: length, bevelEnabled: false, curveSegments: 4 })
    .translate(x, y, z - length / 2));
  p.box('endgrain', [0.16, 0.005, length], [x, y, z]);
  for (const s of SIGNS) {
    p.add('endgrain', new THREE.ExtrudeGeometry(section, { depth: 0.003, bevelEnabled: false, curveSegments: 4 })
      .translate(x, y, z + s * length / 2 - 0.0015));
  }
}

function woodCords(stage: Staging, sorting = false) {
  for (const s of SIGNS) {
    const p = new PropModel();
    for (let row = 0; row < (s < 0 ? 8 : 5); row++) {
      const count = 9 - Math.floor(row / 2);
      for (let i = 0; i < count; i++) {
        splitLog(p, (i - (count - 1) / 2) * 0.17, 0.003 + row * 0.086, 0.02 * Math.cos(i + row),
          0.68 + 0.05 * Math.sin(i * 4 + row), (i + row) % 3 ? 'cedar' : 'ink');
      }
    }
    stage.put(p.finish(s < 0 ? 'Fig and walnut wood for the altar' : 'Wood set aside'),
      [143 + s * (sorting ? 5 : 6), NASHIM_FLOOR, s < 0 ? -39.5 : -40.5]);
  }
}

function dirSorting(stage: Staging) {
  woodCords(stage, true);
  const stool = new PropModel();
  stool.box('endgrain', [0.68, 0.07, 0.4], [0, 0.47, 0]);
  for (const s of SIGNS) {
    stool.box('cedar', [0.07, 0.44, 0.34], [s * 0.25, 0.22, 0]);
  }
  stool.box('cedar', [0.5, 0.06, 0.055], [0, 0.18, 0]);
  stage.put(stool.finish('Low sorting bench'), [144.2, NASHIM_FLOOR, -36]);
  for (const [x, z] of [[144.2, -36], [137, -34.5], [149, -35]]) {
    const seated = x === 144.2;
    const priest = stage.actor('kohen_white', [x, NASHIM_FLOOR, z], [143, -39.5], seated ? 'seated_watch' : 'idle',
      seated ? { en: 'Kohen Sorting Wood', he: 'כהן בודק עצים' } : undefined, 1.62);
    const p = new PropModel();
    splitLog(p, 0, 0, 0, 0.62, 'cedar');
    const log = stage.grip(p.finish('Split fig log'), priest.torso);
    log.position.set(0, 0.415, 0.49);
    log.rotation.y = Math.PI / 2;
    offerBeforeHim(stage, priest);
    stage.animate(t => {
      log.rotation.x = 0.22 * Math.sin(1.5 * t + x);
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
  const p = new PropModel();
  const outline = new THREE.Shape();
  const r = 0.561;
  outline.moveTo(-r, -r).lineTo(r, -r).lineTo(r, r).lineTo(-r, r).closePath();
  // 14 mm bevel on each face gives 1.15 m overall and 45 mm above the paving.
  p.add('stonePale', new THREE.ExtrudeGeometry(outline, {
    depth: 0.062, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 1,
  }).rotateX(-Math.PI / 2).translate(0, -0.031, 0));
  p.box('ink', [1.18, 0.004, 1.18], [0, 0.001, 0]);
  stage.put(p.finish('Raised limestone flagstone'), tileAt);
  if (moment !== 'inspect') {
    const seam = new PropModel();
    for (const s of SIGNS) {
      seam.box('gold', [1.12, 0.005, 0.008], [0, 0.047, s * 0.56]);
      seam.box('gold', [0.008, 0.005, 1.12], [s * 0.56, 0.047, 0]);
    }
    pulseGold(stage, seam, 'Gilded hairline of light', tileAt);
    radiance(stage, [143.2, NASHIM_FLOOR + 0.18, -37.2], 1.15, 0.36, 0.32);
  }
  if (moment === 'memory') {
    radiance(stage, [143.2, NASHIM_FLOOR + 3, -37.2], 0.98, 3.6, 0.52);
    return;
  }
  const turn = moment === 'turn';
  const priest = stage.actor('kohen_white', turn ? [141.95, NASHIM_FLOOR, -35.5] : [141.6, NASHIM_FLOOR, -36.4],
    [143.2, -37.2], 'idle');
  const yaw = priest.root.rotation.y;
  if (turn) stage.actor('kohen_white', [148.5, NASHIM_FLOOR, -34.5], [142.2, -36.6], 'idle',
    { en: 'Fellow Kohen', he: 'חברו הכהן' });
  stage.animate((_, t) => {
    const u = turn ? ease((t - 1) / 3) : 0;
    priest.root.rotation.y = yaw - 0.50 * u;
    priest.torso.rotation.x = 0.42 - 0.32 * u;
    priest.head.rotation.set(0.48 - 0.44 * u, -0.48 * u, 0);
    priest.rightArm.rotation.set(-0.66 * u, 0, -0.32 * u);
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
  const scroll = propheticScroll();
  if (writing) {
    const sheet = new PropModel();
    sheet.box('parchment', [0.36, 0.34, 0.004], [-0.18, 0, 0]);
    sheet.rod('parchment', [-0.36, -0.18, 0], [-0.36, 0.18, 0], 0.025);
    scroll.add(sheet.finish('Open parchment'));
  }
  stage.grip(scroll, prophet.torso).position.set(0.11, 0.41, 0.51);
  const pen = new PropModel();
  pen.rod('wicker', [0, -0.13, 0], [0, 0.09, 0], 0.004, 0.009);
  pen.rod('ink', [0, -0.15, 0], [0, -0.13, 0], 0.001, 0.004);
  stage.grip(pen.finish('Reed stylus'), prophet.handHold);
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
function measuringReed(stage: Staging, at: Vec3, glide: boolean | number = false, duration = 12) {
  const travel = glide === true ? -32 : glide || 0;
  const p = new PropModel();
  const half = 3 * AMAH;
  p.rod('gold', [-half, 0, 0], [half, 0, 0], 0.035, 0.03);
  for (let i = 1; i <= 6; i++) {
    const x = i * AMAH - half;
    p.rod('bronze', [x - 0.039, 0, 0], [x, 0, 0], 0.041);
    p.rod('silver', [x - 0.028, 0, 0], [x - 0.008, 0, 0], 0.046);
  }
  const reed = stage.put(p.finish('Six-amah measuring reed'), at);
  const glow = veil(stage, 'Measuring light', 1, 0xffd775, THREE.AdditiveBlending, at, THREE.FrontSide);
  stage.animate((t, seconds) => {
    const dx = travel ? travel * AMAH * Math.min(1, seconds / duration) : 0.12 * Math.sin(0.7 * t);
    const dy = 0.055 * Math.sin(1.4 * t);
    reed.position.set(at[0] * AMAH + dx, at[1] * AMAH + dy, at[2] * AMAH);
    glow.set(0, dx, dy, 0, 0.84, 3.7, 0.68);
  });
}

function yechezkelReed(stage: Staging) {
  yechezkel(stage, [261, -3.5, 4.5]);
  measuringReed(stage, [256, 0.4, 0]);
  radiance(stage, [256, -2.5, 0], 1.15, 1.25, 0.42);
  const flax = new PropModel();
  const path = Array.from({ length: 151 }, (_, i) => {
    const r = 0.09 + 0.0013 * i, angle = i * TAU / 25;
    return new THREE.Vector3(r * Math.cos(angle), 0.016, r * Math.sin(angle));
  });
  flax.add('cord', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 160, 0.014, 6, false));
  flax.rod('cord', [0.285, 0.016, 0], [0.55, 0.016, 0.38], 0.014);
  stage.put(flax.finish('Coiled flax measuring cord'), [245, 0, 4.15]);
}

function yechezkelGate(stage: Staging) {
  yechezkel(stage, [240, 0, 2.5], false, true);
  measuringReed(stage, [238, 2.9, 0], true);
  const posts = new PropModel();
  for (const x of [236, 224, 212]) for (const s of SIGNS) {
    const z = 6.2 * s * AMAH;
    posts.rod('gold', [x * AMAH, 0, z], [x * AMAH, 6 * AMAH, z], 0.023);
    for (let i = 1; i <= 6; i++) posts.box('gold', [i === 6 ? 0.48 : 0.24, 0.035, 0.045], [x * AMAH, i * AMAH, z]);
  }
  pulseGold(stage, posts, 'Guard chamber measurements', [0, 0, 0]);
}

function yechezkelCourt(stage: Staging) {
  yechezkel(stage, [64, 4, 4.5]);
  measuringReed(stage, [32, 7, 0]);
  const rays = new PropModel();
  for (const s of SIGNS) {
    const z = s * 16 * AMAH;
    rays.rod('gold', [16 * AMAH, 0, z], [-16 * AMAH, 0, z], 0.045);
    rays.rod('gold', [16 * AMAH, 0, z], [16 * AMAH, 10 * AMAH, z], 0.045);
    rays.rod('gold', [-16 * AMAH, 0, z], [-50 * AMAH, 6 * AMAH, s * 7 * AMAH], 0.045);
    rays.rod('gold', [-50 * AMAH, 6 * AMAH, s * 7 * AMAH], [-50 * AMAH, 46 * AMAH, s * 7 * AMAH], 0.065);
  }
  rays.box('gold', [0.1, 0.1, 14 * AMAH], [-50 * AMAH, 46 * AMAH, 0]);
  pulseGold(stage, rays, 'Altar and Ulam measurements', [0, 4.14, 0]);
}

function yechezkelDesign(stage: Staging) {
  yechezkel(stage, [64, 4, 4.5], true);
  const ribbons = new PropModel();
  const corners = veil(stage, 'Court corner beacons', 8, 0xffcb56, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  let index = 0;
  for (const half of [250, 50]) {
    const r = half * AMAH, y = (half === 250 ? 0.2 : 4.2) * AMAH;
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
/** No fruit tree stands inside Har HaBayis (Devarim 16:21; Rambam, Beis HaBechirah 1:9): the orchards begin well outside its Eastern Wall. */
const ORCHARD_MIN_X = 282;

function piecewise(table: readonly (readonly [number, number])[], x: number): number {
  if (x <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [x1, v1] = table[i]!;
    const [x0, v0] = table[i - 1]!;
    if (x <= x1) return lerp(v0, v1, (x - x0) / (x1 - x0));
  }
  return table.at(-1)![1];
}
const riverZ = (x: number) => piecewise(RIVER_SPINE, x);
const riverHalf = (x: number) => piecewise(RIVER_WIDTHS, x);
/** Ground height in metres at amos coordinates; the lower of the smooth terrain and the graded mesh, so a trunk never floats. */
const valleyGround = (x: number, z: number) => Math.min(terrainHeightAt(x * AMAH, z * AMAH), gradedTerrainHeightAt(x * AMAH, z * AMAH));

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
      plantFruitTree(trees, rnd, [x * AMAH, valleyGround(x, z), z * AMAH], kinds[(c * 2 + (bank > 0 ? 1 : 0) + Math.floor(rnd() * 2)) % kinds.length]!, scale);
      count++;
    }
  }
  stage.put(trees.finish(name), [0, 0, 0]);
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
    const y = Math.max(...zs.map(z => valleyGround(x, z))) + 0.31;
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
  const floor = 10.08;
  yechezkel(stage, [-54, floor, -2.5], false, false, { look: [-54, 3], gaze: 0.42 });
  measuringReed(stage, [-57.5, floor + 2.6, 0.9]);
  radiance(stage, [-60, floor + 1.0, 3], 0.8, 1.0, 0.3);
  // Turquoise glints drift down the hairline stream that comes out from under the threshold.
  const glints = veil(stage, 'Spring shimmer', 10, 0x70f0e6, THREE.AdditiveBlending, [0, floor, 0], THREE.FrontSide);
  stage.animate(t => {
    for (let i = 0; i < 10; i++) {
      const x = -66 + 16 * ((i / 10 + 0.045 * t) % 1);
      const twinkle = Math.max(0, Math.sin(3.1 * t + 1.9 * i));
      glints.set(i, x * AMAH, 0.1 + 0.05 * Math.sin(2 * t + i), (3 + 0.25 * Math.sin(1.7 * i)) * AMAH, 0.07 + 0.09 * twinkle, 0.07 + 0.09 * twinkle, 0.25 + 0.75 * twinkle);
    }
  });
}

function riverDepths(stage: Staging) {
  const stations = [170, 195, 220];
  yechezkel(stage, [155, 0, 0.4], false, true, { look: [160, 0.4], walkTo: [230, 0.4], walkDur: 28 });
  measuringReed(stage, [160, 2.4, 5.6], 72, 28);
  // Posts on both kerbs at each station, with one band for the ankle, two with the knee, three with the loins (Yechezkel 47:3–5).
  const posts = new PropModel();
  stations.forEach((x, k) => {
    const edge = riverHalf(x) + 0.6;
    for (const s of SIGNS) {
      const z = (3 + s * edge) * AMAH;
      posts.rod('gold', [x * AMAH, 0.06, z], [x * AMAH, 1.7, z], 0.03, 0.024);
      for (let band = 0; band <= k; band++) posts.box('gold', [0.12, 0.04, 0.12], [x * AMAH, [0.2, 0.55, 1.0][band]!, z]);
    }
    posts.box('gold', [0.05, 0.04, 2 * edge * AMAH], [x * AMAH, 1.7, 3 * AMAH]);
  });
  pulseGold(stage, posts, 'Depth measuring stations', [0, 0, 0]);
  const light = veil(stage, 'Station light', stations.length, 0xffd775, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  stage.animate(t => stations.forEach((x, i) => light.set(i, x * AMAH, 1.8, 3 * AMAH, 0.35, 1.8, 0.4 + 0.12 * Math.sin(1.5 * t + i))));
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
}

// ---------------------------------------------------------------------------
// Hillel HaZaken at Simchas Beis HaShoevah. Sukkah 5:2–4 and 53a, Avos 2:6.
// Four golden candelabra of fifty amos stand in Ezras Nashim. Their bowls and the
// torches in the dancers' hands are drawn as instanced flames, with no scene lights.
// ---------------------------------------------------------------------------

const SHOEVAH_LAMP_AMOS = 50;
const SHOEVAH_LAMPS: readonly (readonly [number, number])[] = [[68, -22], [68, 22], [108, -22], [108, 22]];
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
    // Oil standing in the bowl, and the lip of the wick.
    p.oval('ochre', [0.4, 0.07, 0.4], [bx, h + 0.66, bz]);
    // The ladder leans from the pavement against the bowl of its lamp.
    const foot = new THREE.Vector3(Math.cos(a) * 5.4, 0, Math.sin(a) * 5.4);
    const head = new THREE.Vector3(bx * 1.12, h + 0.32, bz * 1.12);
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.27);
    for (const s of SIGNS) {
      p.rod('cedar', foot.clone().addScaledVector(side, s).toArray() as Vec3, head.clone().addScaledVector(side, s).toArray() as Vec3, 0.032);
    }
    for (let k = 1; k < 34; k++) {
      const c = foot.clone().lerp(head, k / 34);
      p.rod('cedar', c.clone().sub(side).toArray() as Vec3, c.clone().add(side).toArray() as Vec3, 0.016);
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
  p.rod('cedar', [0, -0.2, -0.015], [0, 0.4, 0.04], 0.016);
  for (const y of [0.08, 0.2, 0.32]) p.rod('gold', [0, y, 0.002 + y * 0.09], [0, y + 0.02, 0.004 + y * 0.09], 0.021);
  return p.finish('Flute');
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
  for (let i = 0; i < count; i++) {
    const start = (i / count) * TAU;
    const rig = stage.host.place(i % 3 === 1 ? 'tanna_sage' : 'pilgrim_herodian', cx + rx * Math.cos(start), cz + rz * Math.sin(start), cx, cz,
      i % 2 ? 'cheer' : 'speak_joy', { fixedY: NASHIM_FLOOR, elder: i % 3 !== 2, phase: i * 0.9, label: i === 0 ? label : undefined });
    sources.push(holdTorch(stage, rig, proto));
    stage.animate((_, t) => {
      const a = start + speed * t;
      rig.root.position.x = (cx + rx * Math.cos(a)) * AMAH;
      rig.root.position.z = (cz + rz * Math.sin(a)) * AMAH;
      rig.root.rotation.y = Math.atan2(-rx * Math.sin(a), rz * Math.cos(a));
    });
  }
  return sources;
}

/** Torch-bearers stand in arcs round `centre` and look at it. */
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
      if (sway) {
        const seed = n;
        stage.animate(t => { rig.head.rotation.y = 0.18 * Math.sin(0.9 * t + seed); });
      }
      n++;
    }
  }
  return sources;
}

function hillelLampsGlow(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const dancers = torchDancers(stage, shoevahTorch(), 14, [71, 0], 15, 13, shoevahDancers);
  radiance(stage, [71, NASHIM_FLOOR + 1.5, 0], 26, 3.4, 0.16);
  flameField(stage, [...flames, ...dancers]);
}

function hillelImAniKan(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const sage = elder(stage, [56, NASHIM_FLOOR, 0], [72, 0], hillel, true);
  stage.animate(t => { sage.head.rotation.y = 0.14 * Math.sin(0.8 * t); });
  const torches = torchArcs(stage, shoevahTorch(), [56, 0], [
    { radius: 7.5, spread: 48, count: 5 },
    { radius: 13, spread: 44, count: 5 },
  ], shoevahSages);
  radiance(stage, [56, NASHIM_FLOOR + 1.6, 0], 4.2, 2.8, 0.22);
  radiance(stage, [64, NASHIM_FLOOR + 1.2, 0], 14, 2.4, 0.14);
  flameField(stage, [...flames, ...torches]);
}

function hillelHeartFeet(stage: Staging): void {
  const flames = shoevahLamps(stage);
  const sage = elder(stage, [62, NASHIM_FLOOR, 0], [68, 0], hillel, true);
  stage.animate(t => { sage.head.rotation.y = 0.16 * Math.sin(0.7 * t + 1); });
  const torches = torchArcs(stage, shoevahTorch(), [62, 0], [
    { radius: 5, spread: 50, count: 4 },
    { radius: 9, spread: 60, count: 6 },
  ], shoevahDisciples);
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
  const cymbals = cymbalPair();
  // The fifteen treads are half rings. Tread t rises to nashim + t/2 amos, and its outer rim is at 6 + (15 - t)/2 amos.
  for (let j = 0; j < 14; j++) {
    const side = j < 7 ? -1 : 1;
    const k = j % 7;
    const tread = 14 - 2 * k;
    const a = THREE.MathUtils.degToRad(side * (14 + 7 * k));
    const r = 6 + 0.5 * (15 - tread) - 0.19;
    const x = gateX + r * Math.cos(a);
    const z = r * Math.sin(a);
    const tool = tools[(j + k) % 3]!;
    const y = SHENI.levels.nashim + tread * 0.5;
    const player = stage.actor('levi_choir', [x, y, z], [x + 8, z], tool === 'harp' ? 'play_harp' : tool === 'flute' ? 'blow_trumpet' : 'cheer',
      j === 0 ? shoevahLevites : undefined);
    if (tool === 'harp') {
      stage.grip(harp.clone(), leftPalm(player)).rotation.x = 1.33;
    } else if (tool === 'flute') {
      stage.grip(flute.clone(), player.handHold).rotation.x = -2.62;
    } else {
      const pair = cymbals.clone();
      holdUpright(stage, player, pair);
      stage.animate(t => {
        const clash = 0.5 + 0.5 * Math.sin(6.5 * t + j);
        pair.children[0]!.position.x = -(0.03 + 0.06 * clash);
        pair.children[1]!.position.x = 0.03 + 0.06 * clash;
      });
    }
  }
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
  elder(stage, [20, YISRAEL_FLOOR, -2], [20, 4], hillel, true);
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
  elder(stage, [60, NASHIM_FLOOR, 0], [74, 0], bava, true);
  // One instanced draw per finish, sharing the prototype buffers with the stage.
  for (const goat of [false, true]) {
    const model = goat ? kedarGoat() : pesachLamb(false);
    const spots = Array.from({ length: 18 }, (_, i) => i).filter(i => (i % 3 === 1) === goat);
    const pose = new THREE.Object3D();
    const batches = model.children.map(part => {
      const mesh = part as THREE.Mesh;
      const batch = new THREE.InstancedMesh(mesh.geometry, mesh.material, spots.length);
      batch.name = model.name;
      batch.frustumCulled = false;
      return stage.put(batch, [78, NASHIM_FLOOR, 0]);
    });
    stage.animate(t => spots.forEach((i, j) => {
      pose.position.set((5 * (i % 6) - 12.5 + Math.sin(i)) * AMAH, 0, (11 * (Math.floor(i / 6) - 1) + 4 * Math.cos(i * 2)) * AMAH);
      pose.rotation.y = -1.57 + 0.65 * Math.cos(i);
      const size = 0.95 + 0.09 * Math.sin(i * 3.6);
      pose.scale.set(size, size + 0.009 * Math.sin(2 * t + i), size);
      pose.updateMatrix();
      for (const batch of batches) {
        batch.setMatrixAt(j, pose.matrix);
        batch.instanceMatrix.needsUpdate = true;
      }
    }));
  }
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const watcher = stage.actor('pilgrim_herodian', [62 + 8 * i, NASHIM_FLOOR, s * (i ? 19 : 7)], [60, 0], 'idle');
    stage.animate(t => { watcher.head.rotation.y = s * 0.42 * Math.sin(t * 0.74 + i); });
  }
}

function bavaSemichah(stage: Staging) {
  const sheep = pesachLamb(false);
  for (const z of [-14, -10, -7]) {
    const facing = z === -7 ? 1 : -1;
    stage.put(sheep.clone(), [11.5, AZARAH_FLOOR, z], facing > 0 ? 0 : Math.PI);
    const owner = stage.actor('pilgrim_herodian', [11.5, AZARAH_FLOOR, z + facing * 2.02], [11.5, z], 'idle');
    stage.animate(t => {
      owner.torso.rotation.x = 0.55 + 0.012 * Math.sin(1.7 * t);
      owner.head.rotation.x = 0.26;
      owner.rightArm.rotation.set(-0.69, 0, 0.15);
      owner.leftArm.rotation.set(-0.69, 0, -0.15);
      owner.leftForearm.rotation.x = owner.rightForearm.rotation.x = -0.55;
    });
    stage.actor('kohen_white', [10.1, AZARAH_FLOOR, z], [11.5, z], 'idle');
  }
  elder(stage, [18.5, YISRAEL_FLOOR, -10.5], [11.5, -10], hillel);
}

function bavaSimchah(stage: Staging) {
  elder(stage, [56, NASHIM_FLOOR, -2], [56, 2], bava, true);
  elder(stage, [56, NASHIM_FLOOR, 2], [56, -2], hillel);
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const at: Vec3 = i === 1 ? [56.7, NASHIM_FLOOR, s * 6.85] : [53 + 4 * i, NASHIM_FLOOR, s * (8 - 0.45 * i * i)];
    if (i % 2) elder(stage, at, [56, 0], undefined, true);
    else stage.actor('pilgrim_herodian', at, [56, 0], 'cheer');
  }
  trumpetPair(stage, [[26.4, NIKANOR_SILL, 3.2], [25.85, NIKANOR_SILL, -4.05]], [56, 0]);
  radiance(stage, [52, 10, 0], 9, 4, 0.14);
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

function incensePan(stage: Staging, rig: DetailedHumanRig, action: 'carry' | 'set' | 'pour' | 'rest') {
  // The eastern lip of the stone extends past x=-123.1.
  const seat: Vec3 = [-123.1, SHENI.stone[1], 0];
  const pan = stage.put(goldenVessel(false), seat, -Math.PI / 2);
  const target = world(seat);
  const grip = new THREE.Vector3();
  const mist = veil(stage, 'Rising ketores', 10, 0xffebcc, THREE.NormalBlending, [0, 0, 0], THREE.FrontSide);
  const glow = veil(stage, 'Coals', 1, 0xff7224, THREE.AdditiveBlending, [0, 0, 0], THREE.FrontSide);
  if (action === 'pour') {
    const grains = new PropModel();
    for (let i = 0; i < 24; i++) {
      const u = i / 24;
      lowOval(grains, 'ochre', [0.006, 0.007, 0.006], [0.19 * u, 0.11 + 0.25 * u, 0.02 * Math.sin(i * 7)]);
    }
    const stream = stage.put(grains.finish('Ketores from cupped hands'), seat);
    stage.animate((t, time) => {
      stream.visible = time >= 3.18 && time < 4.38;
      stream.position.y = target.y - 0.012 * ((t * 15) % 1);
    });
  }
  if (action === 'carry') {
    const kaf = stage.grip(goldenVessel(true), leftPalm(rig));
    kaf.position.set(0, -0.33, -0.065);
    kaf.rotation.x = Math.PI / 2;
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
      rig.rightArm.rotation.set(-0.44 - 0.76 * k, 0, 0.23 * k);
      rig.rightForearm.rotation.set(-Math.PI / 2 + 0.44 + 0.81 * k, 0, 0);
      if (action === 'carry') {
        rig.leftArm.rotation.copy(rig.rightArm.rotation);
        rig.leftForearm.rotation.copy(rig.rightForearm.rotation);
      }
      rig.handHold.getWorldPosition(grip);
      pan.parent?.worldToLocal(grip);
      grip.x -= 0.33;
      grip.y -= 0.065;
      pan.position.copy(grip).lerp(target, action === 'carry' ? 0 : ease((down - 0.85) / 0.15));
    }
    if (action === 'pour') {
      rig.torso.rotation.x = 1.27 * bend;
      rig.head.rotation.x = 0.18;
      rig.leftArm.rotation.set(-0.82 - 0.38 * bend, 0, -0.18);
      rig.rightArm.rotation.set(-0.82 - 0.38 * bend, 0, 0.18);
      rig.rightForearm.rotation.x = rig.leftForearm.rotation.x = -0.73 + 0.48 * bend;
    }
    const { x, y, z } = pan.position;
    glow.set(0, x, y + 0.12, z, 0.41, 0.31, 0.64 + 0.08 * Math.sin(12 * t));
    const strength = action === 'carry' ? 0 : action === 'rest' ? 1 : ease((time - 3) / 2);
    for (let i = 0; i < 10; i++) {
      const u = (i / 10 + t * 0.24) % 1;
      const r = 0.085 + u * (0.12 + strength * 0.43);
      mist.set(i, x + r * 0.35 * Math.sin(t + u * 7), y + 0.13 + u * (0.56 + strength * 1.52),
        z + r * 0.26 * Math.cos(t + u * 9), r, 1.8 * r, (0.09 + strength * 0.18) * Math.sin(Math.PI * u));
    }
  });
}

function whiteLinen(stage: Staging, label: BilingualText, x: number) {
  const rig = stage.walk('kohen_gadol_lavan', [x, SANCTUARY_FLOOR, 2.4], [-108, SANCTUARY_FLOOR, 2.4], 12, undefined, label);
  incensePan(stage, rig, 'carry');
}

function devir(stage: Staging, label: BilingualText, scene: 'set' | 'pour' | 'voice' | 'veil' | 'bless') {
  const rig = stage.actor('kohen_gadol_lavan', [-121.4, SANCTUARY_FLOOR, 0], [-124, 0], 'idle', label);
  incensePan(stage, rig, scene === 'set' || scene === 'pour' ? scene : 'rest');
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
      });
    }
  } else if (scene === 'veil' || scene === 'bless') {
    radiance(stage, [-124, SANCTUARY_FLOOR + 3.2, 0], 2.8, 4.8, scene === 'veil' ? 0.36 : 0.29);
    stage.animate(() => {
      rig.torso.rotation.x = scene === 'veil' ? 0 : 0.28;
      rig.head.rotation.x = scene === 'veil' ? -0.08 : 0.34;
      if (scene === 'bless') {
        rig.rightArm.rotation.set(-0.6, 0, -0.18);
        rig.leftArm.rotation.set(-0.6, 0, 0.18);
        rig.leftForearm.rotation.set(-1.22, 0.72, 0);
        rig.rightForearm.rotation.set(-1.22, -0.72, 0);
      }
    });
  }
}

function recordHour(stage: Staging) {
  stage.actor('kohen_gadol_zahav', ulamApproach(-34, 0), [-30, 0], 'speak_joy', yochanan);
  for (const s of SIGNS) {
    const writer = stage.actor('kohen_white', [-30, AZARAH_FLOOR, s * 2.8], [-34, 0], 'idle');
    const sheet = new PropModel();
    sheet.box('parchment', [0.34, 0.28, 0.005], [-0.17, 0, 0]);
    for (const x of [0, -0.34]) sheet.rod('parchment', [x, -0.16, 0], [x, 0.16, 0], 0.022);
    stage.grip(sheet.finish('Record of the hour'), leftPalm(writer)).rotation.x = 2.3;
    const pen = new PropModel();
    pen.rod('wicker', [0, 0.1, 0], [0, -0.11, 0], 0.008, 0.004);
    pen.rod('ink', [0, -0.11, 0], [0, -0.14, 0], 0.004, 0.001);
    stage.grip(pen.finish('Reed stylus'), writer.handHold).rotation.x = -0.52;
    offerBeforeHim(stage, writer);
    stage.animate(t => {
      writer.head.rotation.x = 0.32;
      writer.rightForearm.rotation.set(-0.84 + 0.07 * Math.sin(5 * t + s), 0, 0.22 + 0.18 * Math.sin(t * 2));
    });
    for (const x of [-36, -33, -30]) stage.actor('kohen_white', ulamApproach(x, s * 6), [-34, 0], 'idle');
  }
}

function ulamApproach(x: number, z: number): Vec3 {
  return [x, (secondTempleUlamTopAt(x) ?? SHENI.levels.kohanim) + 0.04, z];
}

function doorsOpen(stage: Staging) {
  const torch = shoevahTorch();
  const flames: FlameSource[] = [];
  for (const s of SIGNS) for (let i = 0; i < 3; i++) {
    const guard = stage.actor('kohen_white', ulamApproach(-44.5 + 4 * i, s * (3 + i * 3)), [-59, 0], 'idle');
    stage.animate(t => {
      guard.head.rotation.x = -0.37 + 0.05 * Math.sin(1.7 * t + i);
      guard.rightArm.rotation.set(-0.76, 0, -0.22);
      guard.rightForearm.rotation.x = -1.21;
    });
    flames.push(holdTorch(stage, guard, torch));
  }
  flameField(stage, flames);
  const draft = veil(stage, 'Moonlit doorway', 4, 0xb7dcff, THREE.AdditiveBlending, [-51, 26, 0], THREE.FrontSide);
  stage.animate(t => {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.16 + i / 4) % 1;
      draft.set(i, 5 * u, 1 - 2 * u, Math.sin(t + i), 2.4, 4.5, 0.15 * Math.sin(Math.PI * u));
    }
  });
  radiance(stage, [-57, 26, 0], 3.5, 6, 0.19);
}

function heichalRebuke(stage: Staging) {
  const sage = elder(stage, ulamApproach(-42, 0), [-65, 0], rabban, true);
  stage.animate(t => {
    sage.rightArm.rotation.set(-1.64 + 0.08 * Math.sin(t), 0, -0.21);
    sage.rightForearm.rotation.x = -0.57;
    sage.head.rotation.x = -0.19;
  });
  for (const s of SIGNS) {
    stage.actor('pilgrim_herodian', ulamApproach(-35.5, 5 * s), [-42, 0], 'idle');
    stage.actor('kohen_white', ulamApproach(-38.5, 5 * s), [-51, 0], 'idle');
  }
}

function yavnehRequest(stage: Staging) {
  const sage = stage.host.place('pilgrim_herodian', 196, 0, 208, 0, 'walk',
    { elder: true, label: rabban, fixedY: PAVEMENT, walkTo: [208, 0], walkDur: 14 });
  stage.grip(propheticScroll(), sage.torso).position.set(0.18, 0.24, 0.14);
  stage.animate(() => {
    sage.leftArm.rotation.set(-0.25, 0, 0.23);
    sage.leftForearm.rotation.set(-1.28, -0.82, 0);
    sage.head.rotation.x = 0.17;
  });
  for (const s of SIGNS) stage.walk('pilgrim_herodian', [194, PAVEMENT, s * 2.5], [206, PAVEMENT, s * 2.5], 14, undefined,
    s < 0 ? { en: 'R. Eliezer', he: 'רבי אליעזר' } : { en: 'R. Yehoshua', he: 'רבי יהושע' });
}

function torahRebuilds(stage: Staging) {
  const tablet = new PropModel();
  tablet.box('cedar', [0.4, 0.29, 0.028], [0, 0, 0]);
  tablet.box('parchment', [0.36, 0.25, 0.032], [0, 0, 0]);
  for (let i = 0; i < 7; i++) tablet.box('ink', [0.27 - i % 3 * 0.026, 0.006, 0.002], [0, i * 0.028 - 0.084, -0.017]);
  const books = [buildSeferTorahProp(true), tablet.finish('Study tablet')];
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    const scholar = stage.host.place('modern_frum', 152 + 8 * Math.cos(a), 9 * Math.sin(a), 25, 0, 'idle', { elder: true, fixedY: 0 });
    const book = stage.grip(books[i % 2].clone(), scholar.torso);
    book.position.set(0, 0.37, 0.44);
    book.rotation.x = 0.78;
    offerBeforeHim(stage, scholar);
    stage.animate(t => { scholar.head.rotation.x = -0.09 + 0.28 * Math.max(0, Math.sin(0.55 * t + i)); });
  }
  radiance(stage, [140, 6, 0], 12, 6, 0.19);
}

// Terumas Hadeshen (Yoma 2:1–2). Follow the actual Z of each walker, including at rest.
const keveshHeight = (_x: number, z: number) => lerp(AZARAH_FLOOR, 24.83, THREE.MathUtils.clamp((46.25 - z) / 31.85, 0, 1));
const memunehLabel = { en: 'The Memuneh', he: 'הממונה על הפייסות' };

function payisAscent(stage: Staging, race: boolean) {
  const start = race ? 44 : 36;
  const torch = race ? shoevahTorch() : undefined;
  const flames: FlameSource[] = [];
  for (let i = 0; i < 4; i++) {
    const guard = stage.host.place('kohen_white', -4, 34 + 10 * i / 3, -13, 27, 'idle',
      { fixedY: AZARAH_FLOOR, elder: true });
    if (torch) flames.push(holdTorch(stage, guard, torch));
    stage.animate(() => {
      guard.head.rotation.x = -0.29;
      if (torch) {
        guard.rightArm.rotation.set(-0.76, 0, -0.22);
        guard.rightForearm.rotation.x = -1.21;
      }
    });
  }
  if (torch) flameField(stage, flames);
  for (let i = 0; i < (race ? 6 : 1); i++) {
    const x = race ? -16 + 1.2 * i : -13;
    const rig = stage.walk('kohen_white', [x, keveshHeight(x, start), start], [x, keveshHeight(x, 22), 22],
      race ? 4.6 + ((i * 5) % 7) * 0.29 : 10, keveshHeight,
      race ? undefined : { en: 'Chosen Kohen', he: 'הכהן הזוכה בפיס' });
    if (race) continue;
    const p = new PropModel();
    p.rod('silver', [0, 0, -0.09], [0, 0, 0.31], 0.019);
    p.box('silver', [0.26, 0.012, 0.3], [0, -0.035, 0.44]);
    for (const s of SIGNS) {
      p.box('silver', [0.012, 0.085, 0.3], [s * 0.125, 0, 0.44]);
      p.box('silver', [0.25, 0.085, 0.012], [0, 0, 0.44 + s * 0.145]);
    }
    const pan = stage.grip(p.finish('Silver machtah'), rig.handHold);
    stage.animate(() => {
      rig.rightArm.rotation.set(-0.54, 0, -0.1);
      rig.rightForearm.rotation.x = -1.03;
      pan.rotation.x = 1.57;
    });
  }
}

function payisRampSlip(stage: Staging) {
  const seated = stage.actor('kohen_white', [-13, keveshHeight(-13, 30), 30], [-13, 48], 'seated_watch');
  const elder = stage.host.place('kohen_white', -13, 49, -13, 30, 'idle',
    { elder: true, fixedY: AZARAH_FLOOR, label: memunehLabel });
  for (const s of SIGNS) {
    const x = -13 + 2 * s, z = 30 - s;
    const friend = stage.actor('kohen_white', [x, keveshHeight(x, z), z], [-13, 30], 'idle');
    stage.animate(() => { friend.head.rotation.x = 0.42; friend.torso.rotation.x = 0.16; });
  }
  stage.animate((t, time) => {
    seated.torso.rotation.x = 0.95 + 0.02 * Math.sin(t);
    seated.head.rotation.set(0.26, 0, 0);
    seated.leftArm.rotation.set(0.78, 0, -0.36);
    seated.rightArm.rotation.set(0.78, 0, 0.05);
    seated.leftForearm.rotation.x = seated.rightForearm.rotation.x = -0.24;
    elder.rightArm.rotation.set(-1.1 - 0.94 * ease(time), 0, -0.22);
    elder.rightForearm.rotation.x = -0.87;
  });
}

function payisGazisCircle(stage: Staging) {
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const rig = stage.actor('kohen_white', [20.5 + 3.2 * Math.sin(a), YISRAEL_FLOOR, 51 + 3.2 * Math.cos(a)], [20.5, 51], 'idle');
    offerBeforeHim(stage, rig);
    stage.animate(() => { rig.leftArm.rotation.set(-0.1, 0, 0.12); rig.leftForearm.rotation.x = -0.25; });
  }
  const counter = stage.host.place('kohen_white', 20.5, 52.35, 20.5, 54.2, 'walk',
    { elder: true, fixedY: YISRAEL_FLOOR, label: memunehLabel });
  stage.animate((_, time) => {
    const step = time / 0.94;
    const a = (Math.floor(step) + ease((step % 1) * 1.4)) * TAU / 12;
    counter.root.position.set((20.5 + 1.35 * Math.sin(a)) * AMAH, YISRAEL_FLOOR * AMAH, (51 + 1.35 * Math.cos(a)) * AMAH);
    counter.root.rotation.y = a;
    counter.head.rotation.x = 0.27;
    counter.rightArm.rotation.x = -0.85 + 0.12 * Math.cos(step * TAU);
    counter.rightForearm.rotation.x = -0.68;
  });
}

// Helene's gifts (Yoma 3:10). Metalwork faces east, with chains fixed at lintel height.
function nivreshes(stage: Staging, mode: 'hoist' | 'flash' | 'shine') {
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
  }
  const disc = stage.put(p.finish('Fluted golden nivreshes'), at);
  const h = 10 * AMAH;
  for (const s of SIGNS) for (let i = 0; i < 48; i++) {
    p.add('gold', new THREE.TorusGeometry(0.034, 0.009, 5, 10).scale(1, 1.62, 1)
      .rotateY(i % 2 * Math.PI / 2).translate(0, -(i + 0.5) * (h - 0.69) / 48, s * 0.5));
  }
  const chains = stage.put(p.finish('Suspension chains'), [-50.2, 62, 0]);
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
  for (const z of [-33, -21, 21, 33]) {
    const beam = stage.put(new THREE.Mesh(cone, light), at);
    const delta = world([72, -36, z]);
    beam.scale.y = delta.length();
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), delta.normalize());
  }
  stage.animate((_, time) => { light.opacity = 0.08 + 0.27 * Math.exp(-((time - 2) ** 2)); });
}

function heleneHoistDisc(stage: Staging) {
  nivreshes(stage, 'hoist');
  for (const s of SIGNS) for (const x of [-46, -42]) {
    const viewer = stage.actor(x === -46 ? 'kohen_white' : 'pilgrim_herodian', ulamApproach(x, 4 * s), [-50.2, 0], 'idle');
    stage.animate(t => { viewer.head.rotation.x = -0.85 + 0.04 * Math.sin(t + x); viewer.torso.rotation.x = -0.16; });
  }
}

/** Solve a two-link reach in torso space, keeping the elbow down and outside the robe. */
function handReach(rig: DetailedHumanRig, left = false) {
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
    elbow.set(left ? 0.55 : -0.55, -1, 0.25).projectOnPlane(direction).setLength(Math.sqrt(Math.max(0, upper ** 2 - along ** 2)))
      .addScaledVector(direction, along);
    wrist.copy(direction).multiplyScalar(distance).sub(elbow).normalize();
    arm.quaternion.setFromUnitVectors(down, elbow.normalize());
    wrist.applyQuaternion(inverse.copy(arm.quaternion).invert());
    forearm.quaternion.setFromUnitVectors(palm, wrist);
  };
}

function heleneSunriseFlash(stage: Staging) {
  nivreshes(stage, 'flash');
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const [x, z] = s > 0 && i > 0 ? [[5.5, 0], [5.5, 6], [8, 3]][i - 1]! : [-24 + 4.6 * i, s * (21 + i % 2 * 3)];
    const viewer = stage.actor(i % 2 ? 'pilgrim_herodian' : 'kohen_white', [x, AZARAH_FLOOR, z], [30, z], 'idle');
    const reach = handReach(viewer);
    stage.animate((_, time) => {
      const lift = ease((time - 0.12 * i) / 1.3);
      reach(lerp(-0.23, -0.02, lift), lerp(0.02, 0.79, lift), 0.15 + 0.28 * Math.sin(lift * Math.PI));
      viewer.head.rotation.x = 0.12 * lift;
    });
  }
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
  // A raised border surrounds the darker incised strokes. No invented lettering.
  for (const s of SIGNS) {
    p.box('gold', [0.008, 0.83, 0.012], [0.023, 1.2, s * 0.28]);
    p.box('gold', [0.008, 0.012, 0.57], [0.023, 1.2 + s * 0.41, 0]);
  }
  for (let row = 0; row < 18; row++) for (let word = 0; word < 6; word++) {
    p.box('bronze', [0.002, 0.007, 0.048 + 0.006 * ((row + word * 2) % 5)],
      [0.0202, 1.55 - row * 0.041, -0.21 + word * 0.084]);
  }
  stage.put(p.finish('Golden Sotah tablet on cedar easel'), [-56.5, SANCTUARY_FLOOR, -4.5]);
  for (const s of SIGNS) {
    const reader = stage.actor('kohen_white', [-55.2, SANCTUARY_FLOOR, -4.5 + s * 1.3], [-56.5, -4.5], 'idle',
      s > 0 ? { en: 'Golden Sotah Tablet', he: 'טבלת סוטה של זהב' } : undefined);
    stage.animate(t => { reader.head.rotation.x = 0.3 + 0.09 * Math.sin(0.73 * t + s); });
  }
}

function heleneRememberedGood(stage: Staging) {
  nivreshes(stage, 'shine');
  stage.host.place('pilgrim_herodian', 58, 0, -51, 0, 'idle', {
    fixedY: NASHIM_FLOOR, dress: 'woman_sheni', label: { en: 'Queen Helene', he: 'הילני המלכה' },
  });
  for (const s of SIGNS) {
    stage.host.place('pilgrim_herodian', 60, s * 2, -51, 0, 'idle', { fixedY: NASHIM_FLOOR, dress: 'woman_sheni' });
    stage.actor('pilgrim_herodian', [61, NASHIM_FLOOR, s * 4], [-51, 0], 'idle');
  }
  for (let i = 0; i < 3; i++) {
    stage.walk('kohen_white', [-8 - i * 4, AZARAH_FLOOR, -22], [-19 - i * 4, AZARAH_FLOOR, -22], 11);
  }
}

// Ben Katin (Yoma 3:10). The permanent exhibit already supplies the twelve bronze outlets.
function hideSheniMuchni(stage: Staging) {
  // The scene-wide Muchni lookup finds the original in Keilim before the Sheni exhibit.
  stage.host.replaceFixed?.('copy: Kano', 'Muchni');
}

function katinTwelveSpigots(stage: Staging) {
  hideSheniMuchni(stage);
  stage.host.replaceFixed?.('Bayis Sheni', 'wash-south', 'wash-east');
  const drops = stage.put(new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.013),
    new THREE.MeshBasicMaterial({ color: 0xbceaff, transparent: true, opacity: 0.76, depthWrite: false }), 96),
    [-35, AZARAH_FLOOR, 16.5]);
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4();
  for (const [i, tap] of KIYOR.spigots.entries()) {
    const dx = (tap[0] - KIYOR.position[0]) / 2.08, dz = (tap[2] - KIYOR.position[2]) / 2.08;
    const rig = stage.actor('kohen_white', [-35 + 3.8 * dx, AZARAH_FLOOR, 16.5 + 3.8 * dz], [-35, 16.5], 'idle');
    stage.animate(t => {
      const wash = Math.sin(t * 2.3 + i);
      rig.torso.rotation.x = 0.66 + wash * 0.045;
      rig.head.rotation.x = 0.22;
      rig.rightLeg.rotation.x = -0.55 - wash * 0.04;
      rig.leftArm.rotation.set(-1.04, 0, -0.25);
      rig.rightArm.rotation.set(-1.04, 0, 0.25);
      rig.leftForearm.rotation.x = -0.38 + wash * 0.14;
      rig.rightForearm.rotation.x = -0.38 - wash * 0.14;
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
  const ben = stage.host.place('kohen_white', -31, 15, -29, 16, 'idle',
    { fixedY: AZARAH_FLOOR, elder: true, label: { en: 'Ben Katin', he: 'בן קטין' } });
  const p = new PropModel();
  p.box('parchment', [0.49, 0.34, 0.008], [0, 0, 0]);
  for (const s of SIGNS) {
    p.rod('parchment', [s * 0.24, -0.17, 0], [s * 0.24, 0.17, 0], 0.016);
    p.rod('ink', [s * 0.17, -0.15, 0.005], [0, 0, 0.005], 0.004);
  }
  p.add('ink', new THREE.TorusGeometry(0.12, 0.005, 4, 24).translate(0, 0, 0.005));
  for (let i = 0; i < 8; i++) p.rod('ink', [0, 0, 0.005], [0.12 * Math.sin(i * TAU / 8), 0.12 * Math.cos(i * TAU / 8), 0.005], 0.003);
  stage.grip(p.finish('Wheel sketch'), ben.torso).position.set(0, 0.31, 0.46);
  offerBeforeHim(stage, ben);
  for (const [x, z] of [[-31, 12], [-30, 13.4], [-30, 16.8], [-31, 18], [-32.5, 19]]) {
    const listener = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-31, 15], 'idle');
    stage.animate(t => { listener.head.rotation.x = 0.22 + 0.05 * Math.sin(t + z); });
  }
  for (const s of SIGNS) p.box('cedar', [1.42, 0.13, 0.12], [0, 0.065, 0.1 * s]);
  p.add('bronze', new THREE.TorusGeometry(0.14, 0.045, 8, 18).rotateX(Math.PI / 2).translate(0, 0.18, 0));
  stage.put(p.finish('Windlass timbers and bronze hub'), [-32, AZARAH_FLOOR, 21]);
}

function katinMuchni(stage: Staging, raise: boolean) {
  hideSheniMuchni(stage);
  const at: Vec3 = [-35, AZARAH_FLOOR, 22.8];
  const p = new PropModel();
  const axle = 1.25;
  for (const s of SIGNS) {
    for (const end of SIGNS) p.rod('cedar', [s * 0.66, 0, end * 0.5], [s * 0.66, axle, 0], 0.063);
    p.box('endgrain', [0.16, 0.12, 0.78], [s * 0.66, 0.4, 0]);
    p.rod('bronze', [s * 0.57, axle, 0], [s * 0.76, axle, 0], 0.105);
  }
  for (let i = 0; i < 16; i++) {
    const block = new THREE.Shape();
    const a = i * TAU / 16, b = a + TAU / 16 - 0.008;
    block.absarc(0, 0, 0.59, a, b, false);
    block.absarc(0, 0, 0.42, b, a, true);
    block.closePath();
    p.add(i % 2 ? 'stone' : 'stonePale', new THREE.ExtrudeGeometry(block,
      { depth: 0.31, bevelEnabled: false, curveSegments: 3 }).rotateX(-Math.PI / 2));
  }
  p.add('stoneWarm', new THREE.TorusGeometry(0.51, 0.09, 8, 32).rotateX(Math.PI / 2).translate(0, 0.31, 0));
  p.add('water', new THREE.CylinderGeometry(0.5, 0.5, 0.02, 32).translate(0, 0.24, 0));
  const frame = stage.put(p.finish('Cedar A-frames and cistern'), at);
  p.rod('cedar', [-0.91, 0, 0], [0.91, 0, 0], 0.07);
  for (let i = -5; i <= 5; i++) p.add('cord', new THREE.TorusGeometry(0.09, 0.012, 6, 16).rotateY(Math.PI / 2).translate(i * 0.023, 0, 0));
  for (const s of SIGNS) {
    p.rod('bronze', [0.89 * s, 0, 0], [0.89 * s, 0.2 * s, 0], 0.028);
    p.rod('endgrain', [0.89 * s, 0.2 * s, 0], [1.18 * s, 0.2 * s, 0], 0.031);
  }
  p.add('cedar', new THREE.TorusGeometry(0.5, 0.054, 8, 32).rotateY(Math.PI / 2).translate(0.82, 0, 0));
  for (let i = 0; i < 10; i++) p.rod('endgrain', [0.82, 0, 0], [0.82, 0.49 * Math.sin(i * TAU / 10), 0.49 * Math.cos(i * TAU / 10)], 0.026);
  const wheel = p.finish('Spoked muchni with paired cranks');
  frame.add(wheel);
  wheel.position.y = axle;
  p.rod('cord', [0, 0, 0], [0, -1, 0], 0.014);
  const rope = p.finish('Hemp line');
  frame.add(rope);
  rope.position.set(0, axle, 0.09);
  for (const y of [0, 0.2]) p.add('bronze', new THREE.TorusGeometry(0.31, 0.025, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let i = 0; i < 8; i++) {
    const x = 0.31 * Math.cos(i * TAU / 8), z = 0.31 * Math.sin(i * TAU / 8);
    p.rod('bronze', [x, 0, z], [x, 0.2, z], 0.02);
    if (i % 2 === 0) p.rod('cord', [x, 0.2, z], [0, 0.42, 0.09], 0.009);
  }
  const cradle = p.finish('Bronze immersion cradle');
  frame.add(cradle);
  stage.animate((_, time) => {
    const u = ease(time / 8);
    cradle.position.y = lerp(-0.02, 0.71, raise ? u : 1 - u);
    rope.scale.y = axle - cradle.position.y - 0.42;
    wheel.rotation.x = (raise ? 1 : -1) * u * 0.73 / 0.09;
  });
  for (const s of SIGNS) {
    const rig = stage.actor('kohen_white', [-35 + s * 3.25, AZARAH_FLOOR, 22.8], [-35, 22.8], 'idle');
    const reach = handReach(rig);
    const handle = new THREE.Vector3();
    stage.animate(() => {
      // Transform the handle into the actor's space after the wheel and idle pose have updated.
      handle.set(s * 1.13, s * 0.2, 0);
      rig.torso.worldToLocal(wheel.localToWorld(handle));
      reach(handle.x, handle.y, handle.z);
    });
  }
  if (!raise) return;
  for (const [x, z] of [[-41, 26], [-39.25, 27], [-37.5, 26], [-35.75, 27], [-34, 26], [-32.6, 25.2], [-30.4, 26.1]]) {
    stage.actor('kohen_white', [x, AZARAH_FLOOR, z], [-35, 22.8], 'idle');
  }
  radiance(stage, [-35, AZARAH_FLOOR + 1.45, 22.8], 1.2, 0.68, 0.38);
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.012), new THREE.MeshBasicMaterial({ color: 0xe4faff }), 24);
  frame.add(spray);
  spray.frustumCulled = false;
  const m = new THREE.Matrix4();
  stage.animate(t => {
    const height = Math.max(0, cradle.position.y - 0.24);
    spray.visible = height > 0;
    for (let i = 0; i < 24; i++) {
      const u = (i / 24 + 1.8 * t) % 1;
      spray.setMatrixAt(i, m.makeScale(1 - u, 1.5, 1 - u).setPosition(0.31 * Math.cos(i), cradle.position.y - height * u * u, 0.31 * Math.sin(i)));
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
    wrist.getWorldQuaternion(prop.quaternion).invert().multiply(rig.root.getWorldQuaternion(facing));
  });
}

function gamlaLots(stage: Staging, mode: 'wood' | 'gift' | 'draw') {
  const p = new PropModel();
  turned(p, 'stonePale', [[0, 0], [.38, 0], [.38, .09], [.23, .15], [.2, .59], [.34, .66], [.34, .71], [0, .71]]);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    p.rod('stone', [.22 * Math.cos(a), .15, .22 * Math.sin(a)], [.2 * Math.cos(a), .59, .2 * Math.sin(a)], .025);
  }
  turned(p, 'cedar', [[0, .71], [.23, .71], [.34, .88], [.32, 1.04], [.35, 1.08], [.30, 1.08], [.28, .89], [.2, .76], [0, .76]]);
  for (const h of [.87, 1.055]) p.add('endgrain', new THREE.TorusGeometry(.333, .014, 6, 32).rotateX(Math.PI / 2).translate(0, h, 0));
  stage.put(p.finish('Carved pedestal and open Kalpi'), [6.5, AZARAH_FLOOR, -15]);
  const gift = mode === 'gift';
  const priest = stage.actor(gift ? 'kohen_gadol_zahav' : 'kohen_gadol_lavan',
    [6.5, AZARAH_FLOOR, -16.2], [6.5, -15], 'idle', gift ? gamlaLabel : undefined);
  for (const s of SIGNS) {
    stage.actor('kohen_white', [6.5 + s * 2.2, AZARAH_FLOOR, -16], [6.5, -15], 'idle',
      s < 0 ? { en: 'Segan', he: 'סגן' } : { en: 'Rosh Beis Av', he: 'ראש בית אב' });
    if (!gift) stage.put(kedarGoat(), [s < 0 ? 6.5 : 9, AZARAH_FLOOR, -11.5], Math.PI + s * .17);
    if (mode !== 'wood') {
      stage.host.place('kohen_white', 6.5 + s * 3.6, -14, 6.5, -15, 'idle', { elder: gift, fixedY: AZARAH_FLOOR });
    }
    const tablet = new PropModel();
    tablet.box(mode === 'wood' ? 'parchment' : 'gold', [.15, .19, .037], [0, .05, 0]);
    for (let i = 0; i < (s < 0 ? 2 : 4); i++) {
      tablet.box('bronze', [.095 - i * .009, .009, .002], [0, .105 - .026 * i, .019]);
    }
    const lot = tablet.finish(mode === 'wood' ? 'Boxwood lot' : 'Engraved gold lot');
    if (mode === 'wood') {
      stage.put(lot, [6.5 + s * .32, AZARAH_FLOOR + 1.99, -15.43]).rotation.x = -.42;
      continue;
    }
    const reach = handReach(priest, s > 0);
    stage.animate((_, time) => {
      const dip = gift ? 0 : ease(time / 1.6) - ease((time - 2) / 2.2);
      priest.torso.rotation.x = .34 * dip;
      reach(s * (.19 - .07 * dip), .93 - .61 * dip, .36 + .15 * dip);
      lot.visible = gift || time >= 1.65;
    });
    carry(stage, priest, lot, s > 0);
  }
  if (mode !== 'wood') radiance(stage, [6.5, AZARAH_FLOOR + 3.65, -15.4], 1.4, .74, .36);
}

function childListener(stage: Staging, x: number, z: number, tx: number, tz: number) {
  const child = stage.actor('pilgrim_herodian', [x, NASHIM_FLOOR, z], [tx, tz], 'idle');
  child.root.scale.setScalar(.72);
  stage.animate(t => { child.head.rotation.x = -.12 + .05 * Math.sin(t + x); });
}

function cedarSeat(stage: Staging, x: number, z: number, yaw = 0) {
  const bench = new PropModel();
  bench.box('endgrain', [.83, .075, .38], [0, .405, 0]);
  for (const s of SIGNS) bench.box('cedar', [.085, .37, .32], [s * .31, .185, 0]);
  stage.put(bench.finish('Cedar bench'), [x, NASHIM_FLOOR, z], yaw);
}

function gamlaSchools(stage: Staging) {
  for (const i of [-1, 0, 1]) {
    const x = 78 + i * 2;
    cedarSeat(stage, x, 18);
    const teacher = stage.actor('tanna_sage', [x, NASHIM_FLOOR, 18], [x, 22], 'seated_watch', i ? undefined : gamlaLabel);
    const scroll = stage.grip(buildSeferTorahProp(true), teacher.torso);
    scroll.position.set(0, .15, .39);
    scroll.rotation.x = -1.22;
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
  shape.moveTo(-.21, .22);
  shape.quadraticCurveTo(-.24, 0, -.15, 0);
  shape.lineTo(.15, 0);
  shape.quadraticCurveTo(.24, 0, .21, .22);
  shape.lineTo(.16, .18);
  shape.quadraticCurveTo(.17, .055, .12, .055);
  shape.lineTo(-.12, .055);
  shape.quadraticCurveTo(-.17, .055, -.16, .18);
  shape.closePath();
  p.add('bread', new THREE.ExtrudeGeometry(shape, { depth: .23, bevelSize: .009, bevelThickness: .009, bevelSegments: 2 })
    .translate(x, y + .009, z - .115));
}

function bakery(stage: Staging, wages: boolean) {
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
  stage.put(oven.finish('Domed brick oven and peel'), [8, AZARAH_FLOOR, 44]);
  radiance(stage, [8, AZARAH_FLOOR + 1.68, 45.1], 1.22, .74, .92);
  const table = new PropModel();
  for (const s of SIGNS) table.box('stone', [.15, .86, .72], [s * .61, .43, 0]);
  table.box('marble', [1.75, .1, .88], [0, .91, 0]);
  for (let i = -1; i <= 1; i++) for (const s of SIGNS) showbread(table, i * .55, .96, s * .2);
  stage.put(table.finish('Six loaves of Lechem HaPanim'), [9.4, AZARAH_FLOOR, 43.2]);
  if (!wages) {
    const baker = stage.actor('kohen_white', [7.5, AZARAH_FLOOR, 47.95], [7.5, 44], 'idle');
    const reach = handReach(baker);
    stage.animate(t => { reach(-.24, .22 + .025 * Math.sin(t), .22); });
    const inspector = stage.actor('kohen_white', [9.4, AZARAH_FLOOR, 46.6], [9.4, 43.2], 'idle');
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
    radiance(stage, [9.4, AZARAH_FLOOR + 2.55, 45.8], .85, .48, .25);
    stage.actor('kohen_white', [9.4, AZARAH_FLOOR, 45.4], [9.4, 43.2], 'idle');
    return;
  }
  const stand = new PropModel();
  turned(stand, 'stone', [[0, 0], [.39, 0], [.21, .15], [.21, .82], [.38, .9], [0, .9]]);
  turned(stand, 'bronze', [[0, .9], [.19, .9], [.32, 1.26], [.27, 1.26], [.13, .99], [0, .99]]);
  stand.rod('bronze', [0, 1, 0], [.31, 1.52, 0], .05);
  stage.put(stand.finish('Incense mortar'), [4.8, AZARAH_FLOOR, 44]);
  for (let i = -1; i <= 1; i++) {
    const sage = stage.host.place('kohen_white', 8.5 + i * 2, 49.8, 8.5, 47, 'idle', { elder: true, fixedY: AZARAH_FLOOR });
    if (i) continue;
    const tray = new PropModel();
    turned(tray, 'bronze', [[0, 0], [.23, 0], [.27, .06], [.24, .06], [.22, .024], [0, .024]]);
    for (const s of SIGNS) tray.rod('silver', [.1 * s, .024, 0], [.1 * s, .115, 0], .067);
    const offer = handReach(sage);
    stage.animate(t => offer(-.12, .25, .47 + .055 * Math.sin(t)));
    carry(stage, sage, tray.finish('Double wages'));
  }
  for (let i = 0; i < 4; i++) {
    const artisan = stage.host.place('kohen_white', 5.7 + i * 1.85, 47.8, 8.5, 49.8, 'idle',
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

function avtinasChamber(stage: Staging) {
  const measurer = stage.actor('kohen_white', [-21.25, 37.3, 65.4], [-20.8, 63.5], 'idle');
  const grinder = stage.actor('kohen_white', [-17.4, 37.3, 65.2], [-17.4, 63.5], 'idle');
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
  turned(bowl, 'bronze', [[0, 0], [.25, 0], [.13, .11], [.12, .39], [.32, .55], [.29, .55], [0, .46]]);
  bowl.oval('ash', [.21, .045, .21], [0, .52, 0]);
  const censer = stage.put(bowl.finish('Test censer'), [-15.7, 37.3, 62.6]);
  const height = 5.7 * AMAH - .54;
  const smoke = new THREE.Mesh(new THREE.CylinderGeometry(.065, .054, height, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: .48, depthWrite: false }));
  smoke.position.y = .54 + height / 2;
  censer.add(smoke);
  stage.animate(t => { smoke.material.opacity = .48 + .07 * Math.sin(t * 2); });
}

function artisansFamilies(stage: Staging) {
  for (const s of SIGNS) {
    const parent = stage.actor('pilgrim_herodian', [78 + s * 2.2, NASHIM_FLOOR, -19], [78, -16], 'idle');
    const basket = wickerBasket();
    basket.scale.setScalar(.42);
    const bread = new PropModel();
    for (let i = -1; i <= 1; i++) bread.oval('bread', [.14, .13, .33], [i * .28, .6, 0]);
    basket.add(bread.finish('Barley bread'));
    stage.put(basket, [78 + s * 2.2, NASHIM_FLOOR, -17.55]);
    const sage = elder(stage, [78 + s * 4, NASHIM_FLOOR, -16], [78, -18]);
    stage.animate(t => {
      parent.head.rotation.x = .22;
      sage.head.rotation.x = .16 + .13 * Math.sin(1.6 * t + s);
    });
  }
  for (let i = -1; i <= 1; i++) childListener(stage, 78 + i * 1.4, -16, 78, -19);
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
    turned(p, 'bronze', [[0, .97], [.079, .97], [.06, 1.1], [.042, 1.1], [0, 1.06]], -.4, -.11);
    p.oval('ink', [.043, .009, .043], [-.4, 1.09, -.11]);
  }
  const desk = stage.put(p.finish('Carved cedar lectern'), [x, NASHIM_FLOOR, z], writing ? 0 : -Math.PI / 2);
  if (!writing) {
    const scroll = buildSeferTorahProp(true);
    scroll.position.y = 1.07;
    scroll.rotation.x = -Math.PI / 2 - .21;
    desk.add(scroll);
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * .47;
      const sx = x + 4 * Math.cos(a), sz = z + 5 * Math.sin(a);
      if (i % 2) cedarSeat(stage, sx, sz, Math.atan2(x - sx, z - sz));
      stage.actor('tanna_sage', [sx, NASHIM_FLOOR, sz], [x, z], i % 2 ? 'seated_watch' : 'speak_joy');
    }
    return;
  }
  const scribe = elder(stage, [112, NASHIM_FLOOR, -23.35], [112, -22], { en: 'Ben Kamtzar', he: 'בן קמצר' });
  const quills = new PropModel();
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * .036;
    const nib: Vec3 = [0, -.115 + i * .00255, .1 + i * .012];
    quills.rod('endgrain', nib, [dx * 2, .31, -.075], .004, .009);
    quills.add('linen', new THREE.SphereGeometry(1, 8, 6).scale(.024, .128, .009)
      .rotateX(-.39).rotateZ(-dx * 3).translate(dx * 1.8, .215, -.035));
    quills.oval('ink', [.006, .01, .006], nib);
  }
  const write = handReach(scribe);
  const target = new THREE.Vector3();
  // Keep the four nibs on the sloped sheet as the torso leans and breathes.
  const ink = new PropModel();
  for (let i = 0; i < 4; i++) ink.box('ink', [.36, .002, .005], [-.18, 0, i * .012]);
  const strokes = ink.finish('Four parallel ink marks');
  strokes.position.set(.13, .995, -.09);
  strokes.rotation.x = -.21;
  desk.add(strokes);
  stage.animate((_, t) => {
    scribe.torso.rotation.x = .26;
    scribe.head.rotation.x = .23;
    scribe.leftArm.rotation.x = -.89;
    scribe.leftForearm.rotation.set(-.92, 0, -.65);
    const u = ease((t - .5) / 3);
    strokes.scale.x = Math.max(.001, u);
    target.set(.13 - .36 * u, 1.108 + .11 * ease((t - 3.5) / .6), -.19);
    scribe.torso.worldToLocal(desk.localToWorld(target));
    write(target.x, target.y, target.z);
  });
  carry(stage, scribe, quills.finish('Four quills'));
  for (let i = -1; i <= 1; i++) elder(stage, [112 + i * 2.6, NASHIM_FLOOR, -18.7 - Math.abs(i)], [112, -22]);
}

function pabiIntegrity(stage: Staging) {
  const p = new PropModel();
  p.box('cedar', [.75, .07, .48], [0, .035, 0]);
  p.rod('cedar', [0, 0, 0], [0, 1.54, 0], .047);
  p.rod('cedar', [-.46, 1.5, 0], [.46, 1.5, 0], .04);
  p.add('flour', new THREE.CylinderGeometry(.25, .37, 1.31, 32).scale(1, 1, .51).translate(0, .87, 0));
  for (const s of SIGNS) p.rod('flour', [s * .19, 1.44, 0], [s * .53, .92, 0], .137, .11);
  for (let i = -3; i <= 3; i++) {
    const d = Math.sqrt(1 - (i / 4) ** 2);
    p.rod('flour', [i * .09, .22, .18 * d], [i * .06, 1.48, .12 * d], .023, .012);
  }
  stage.put(p.finish('Fine linen tunic'), [18.5, YISRAEL_FLOOR, 33.5], Math.PI / 2);
  radiance(stage, [18.5, YISRAEL_FLOOR + 2, 33.5], 1.45, 2.1, .19);
  stage.actor('kohen_gadol_lavan', [18.5, YISRAEL_FLOOR, 35.8], [22.6, 34.0], 'idle',
    { en: 'Yishmael ben Pabi', he: 'ישמעאל בן פאבי' });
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
  const gate = SHENI.nashim.x0;
  westernSun(stage, [54, NASHIM_FLOOR, 0], (54 - gate) * AMAH);
  radiance(stage, [gate, NIKANOR_SILL + 2, 0], 5, 4, .38);
  // Match the half-amah risers and projecting lips in templeEras.fifteenSteps.
  const floor = (x: number, z: number) => NASHIM_FLOOR +
    .5 * THREE.MathUtils.clamp(1 + Math.floor((13.05 - Math.hypot(x - gate, z)) * 2), 0, 15);
  for (const s of SIGNS) for (let i = 0; i < 4; i++) {
    const x = 39 + i * 4.8, z = s * (1.45 + i * .29);
    stage.walk(i % 2 ? 'pilgrim_herodian' : 'kohen_white', [x, floor(x, z), z], [x - 9, floor(x - 9, z), z], 9, floor);
  }
}

function cisternGrid(stage: Staging, wet: boolean) {
  const p = new PropModel();
  turned(p, 'stoneWarm', [[0, 0], [.69, 0], [.69, .07], [.63, .1], [.63, .47], [.46, .47], [.46, .04], [0, .04]]);
  for (let i = 0; i < 12; i++) {
    const sector = new THREE.Shape();
    const a = i * TAU / 12, b = a + TAU / 12 - .009;
    sector.absarc(0, 0, .69, a, b, false);
    sector.absarc(0, 0, .45, b, a, true);
    sector.closePath();
    p.add(i % 3 ? 'stonePale' : 'stone', new THREE.ExtrudeGeometry(sector, {
      depth: .13, bevelSize: .003, bevelThickness: .005, bevelSegments: 1, curveSegments: 24,
    }).rotateX(-Math.PI / 2).translate(0, .47, 0));
  }
  p.add('earth', new THREE.CylinderGeometry(.46, .46, .012, 32).translate(0, .05, 0));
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
    pose.position.set((i % 4 - 1.5) * 3.8 * AMAH, 0, (Math.floor(i / 4) - 1) * 3.8 * AMAH);
  }
  for (let i = 0; i < 12; i++) {
    center(i);
    pose.updateMatrix();
    for (const batch of stone) batch.setMatrixAt(i, pose.matrix);
  }
  if (!wet) return;
  const water = instances(new THREE.Mesh(new THREE.CylinderGeometry(.457, .457, .024, 32), standard(0x368eb9, .14, .17)));
  const ripples = instances(new THREE.Mesh(new THREE.TorusGeometry(.42, .007, 5, 36).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xc0ecff, transparent: true, opacity: .61, depthWrite: false })));
  const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(.006, .003, .23, 4),
    new THREE.MeshBasicMaterial({ color: 0xd9ecff, transparent: true, opacity: .54, depthWrite: false }), 420);
  grid.add(rain);
  for (const batch of [water, ripples, rain]) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
  }
  stage.animate((_, t) => {
    pose.rotation.z = 0;
    for (let i = 0; i < 12; i++) {
      center(i);
      pose.position.y = .52 + .047 * ease(t / 3) + .006 * Math.sin(3 * t + i);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      water.setMatrixAt(i, pose.matrix);
      pose.position.y += .014;
      pose.scale.setScalar(.1 + .88 * ((t * .81 + i * .37) % 1));
      pose.updateMatrix();
      ripples.setMatrixAt(i, pose.matrix);
    }
    pose.rotation.z = .21;
    pose.scale.setScalar(1);
    for (let i = 0; i < rain.count; i++) {
      const y = 6 * (1 - (i * .618034 + t * 1.33) % 1);
      pose.position.set(10 * ((i * .75488) % 1) - 5 + (3 - y) * .21, y, 8 * ((i * .41421) % 1) - 4);
      pose.updateMatrix();
      rain.setMatrixAt(i, pose.matrix);
    }
    water.instanceMatrix.needsUpdate = ripples.instanceMatrix.needsUpdate = rain.instanceMatrix.needsUpdate = true;
  });
  westernSun(stage, [100, HAR_HABAYIS_FLOOR, 120], 10);
}

function nakdimonPlaza(stage: Staging, mode: 'dry' | 'deadline' | 'rain') {
  const wet = mode === 'rain', y = HAR_HABAYIS_FLOOR;
  cisternGrid(stage, wet);
  const nakdimon = elder(stage, [98, y, 126.5], [102, 126.5], nakdimonLabel, mode === 'dry');
  const creditor = stage.actor('pilgrim_herodian', [102, y, 126.5], [98, 126.5], wet ? 'cheer' : 'idle');
  tintActorGarment(stage, creditor, 0x827382);
  if (wet) stage.animate(t => { nakdimon.head.rotation.x = -.31 + .06 * Math.sin(t); });
  if (mode === 'deadline') {
    for (const s of SIGNS) stage.actor('pilgrim_herodian', [105, y, 126.8 + s * 1.12], [98, 126.5], 'idle');
    const coffer = new PropModel();
    coffer.box('cedar', [.8, .25, .5], [0, .125, 0]);
    coffer.box('endgrain', [.8, .48, .05], [0, .49, -.225]);
    for (const s of SIGNS) coffer.box('bronze', [.053, .25, .51], [s * .27, .125, 0]);
    for (let i = 0; i < 12; i++) coffer.rod('silver', [(i % 4 - 1.5) * .17, .25, (Math.floor(i / 4) - 1) * .15],
      [(i % 4 - 1.5) * .17, .32, (Math.floor(i / 4) - 1) * .15], .065);
    stage.put(coffer.finish('Coffer for twelve silver talents'), [103, y, 128.2]);
    stage.animate(t => {
      creditor.rightArm.rotation.x = -1.89 + .08 * Math.sin(3 * t);
      creditor.rightForearm.rotation.x = -.09;
      creditor.head.rotation.x = -.23;
    });
    return;
  }
  for (const s of SIGNS) for (let i = 0; i < 5; i++) {
    const x = 100 + s * 8.45, z = 114 + 2.9 * i;
    const pilgrim = stage.actor('pilgrim_herodian', [x, y, z], [100, 120], wet ? 'cheer' : 'idle');
    const jar = waterJar();
    jar.scale.setScalar(.75);
    if (wet) jar.add(new THREE.Mesh(new THREE.CylinderGeometry(.061, .061, .014, 16).translate(0, .484, 0), standard(0x389bc4, .18, .1)));
    const handle = new THREE.Group();
    jar.position.set(-.098, -.285, 0);
    handle.add(jar);
    const lift = handReach(pilgrim);
    stage.animate(t => {
      lift(-.31, (wet ? .92 : .21) + .065 * Math.sin(t * 2 + i), .37);
      pilgrim.head.rotation.x = wet ? -.2 : .24;
    });
    carry(stage, pilgrim, handle);
  }
}

function nakdimonPrayer(stage: Staging) {
  const man = elder(stage, [95, NASHIM_FLOOR, 14], [28, 14], nakdimonLabel);
  const shawl = new PropModel();
  shawl.oval('flour', [.276, .075, .175], [0, .54, 0]);
  shawl.box('flour', [.49, .63, .04], [0, .22, -.15]);
  for (const s of SIGNS) {
    shawl.box('flour', [.125, .72, .044], [s * .14, .19, .151]);
    for (const h of [-.13, -.09]) shawl.box('cord', [.126, .013, .046], [s * .14, h, .151]);
    for (let i = -2; i <= 2; i++) shawl.rod('flour', [s * .14 + i * .025, -.17, .15], [s * .14 + i * .025, -.25, .16], .004);
  }
  stage.grip(shawl.finish('White prayer mantle'), man.torso);
  stage.animate(t => {
    man.head.rotation.x = .37 + .025 * Math.sin(t);
    man.torso.rotation.x = .12;
    man.leftArm.rotation.x = man.rightArm.rotation.x = -.66 + .045 * Math.sin(t);
    man.leftForearm.rotation.x = man.rightForearm.rotation.x = -1.27;
  });
  radiance(stage, [95, NASHIM_FLOOR + 4.6, 14], 3, 2, .25);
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
  const y = HAR_HABAYIS_FLOOR;
  const plot = new PropModel();
  plot.box('earth', [4.6, .06, 1.56], [0, .03, 0]);
  for (let i = -4; i <= 4; i++) plot.rod('bark', [-2.3, .06, i * .17], [2.3, .06, i * .17], .035);
  stage.put(plot.finish('Furrows'), [205, y, 14]);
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
  movingInstances(stage, [205, y, 14], 'Ripening barley', 288, ear.geometry, ear.material, (p, i, t) => {
    p.position.set((i % 32 - 15.5) * .14 + .03 * Math.sin(i), .08, (Math.floor(i / 32) - 4) * .17);
    p.rotation.set(.07 * Math.cos(i + t), i * 2.4, .14 * Math.sin(t * 2 + i * .18));
    p.scale.setScalar(.94 + .14 * Math.sin(i * 7));
  });
  const tool = new PropModel();
  tool.rod('cedar', [0, -.1, 0], [0, .14, 0], .022);
  tool.add('bronze', new THREE.TorusGeometry(.16, .023, 6, 22, Math.PI * 1.22)
    .rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, .30, 0));
  const sickle = tool.finish('Bronze sickle'), basket = wickerBasket();
  basket.scale.setScalar(.4);
  basket.children.forEach(mesh => mesh.position.y = -.64);
  for (const i of [-1, 0, 1]) {
    const x = 205 + i * 3;
    const man = stage.actor('pilgrim_herodian', [x, y, 16.1], [x, 14], 'idle');
    carry(stage, man, sickle.clone());
    carry(stage, man, basket.clone(), true);
    stage.animate(t => {
      man.torso.rotation.x = .4 + .22 * Math.sin(t * 2 + i);
      man.rightArm.rotation.x = -.43 + .38 * Math.cos(t * 2 + i);
      man.leftArm.rotation.z = .43;
    });
  }
  const torch = shoevahTorch(), flames: FlameSource[] = [];
  for (const s of SIGNS) for (const z of [12, 16]) {
    const x = 205 + s * 5.8;
    const man = stage.actor('pilgrim_herodian', [x, y, z], [205, 14], 'idle');
    stage.animate(() => { man.rightArm.rotation.x = -1.95; });
    flames.push(holdTorch(stage, man, torch));
    radiance(stage, [x - s, y + 4.7, z], 1.3, 1.5, .5);
  }
  flameField(stage, flames);
  for (let i = 0; i < 6; i++) stage.actor('pilgrim_herodian', [200.5 + 1.8 * i, y, 10.8], [205, 15], 'cheer',
    i === 2 ? { en: 'Hin!', he: 'הין!' } : undefined);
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
  p.box('cedar', [4.9, .08, 1.05], [0, .78, 0]);
  for (const s of SIGNS) for (const k of SIGNS)
    p.rod('cedar', [s * 2, 0, k * .48], [s * 2, .75, k * .28], .06);
  const rim = new PropModel();
  turned(rim, 'endgrain', [[.145, 0], [.16, 0], [.16, .065], [.145, .065], [.145, 0]]);
  for (let i = -9; i <= 9; i++) {
    const x = i * .015, z = Math.sqrt(.146 ** 2 - x ** 2);
    rim.rod('relief', [x, .01, -z], [x, .01, z], .0018);
    rim.rod('relief', [-z, .012, x], [z, .012, x], .0018);
  }
  const sieve = rim.finish('Brass mesh sieve');
  const table = p.finish('Cedar sifting trestle');
  for (let i = 0; i < 10; i++) {
    const rest = sieve.clone();
    rest.position.set((i - 4.5) * .36, .82, .28);
    table.add(rest);
  }
  const pan = new PropModel();
  turned(pan, 'bronze', [[.17, 0], [.19, 0], [.2, .08], [.19, .08], [.17, 0]]);
  pan.rod('cedar', [0, .05, 0], [0, .05, -.36], .023);
  for (let i = -7; i <= 7; i++) {
    const x = i * .023, z = Math.sqrt(.175 ** 2 - x ** 2);
    pan.box('bronze', [.017, .009, 2 * z], [x, .01, 0]);
    pan.box('bronze', [2 * z, .009, .017], [0, .02, x]);
  }
  const avuv = pan.finish('Perforated avuv'), bowl = basin('gold', 'flour');
  avuv.position.set(-2.11, .82, .12);
  bowl.position.set(2.11, .82, .12);
  bowl.scale.setScalar(1.6);
  table.add(avuv, bowl);
  stage.put(table, [-34, AZARAH_FLOOR, 34]);
  for (const i of [-1, 0, 1]) {
    const x = -34 + 3 * i;
    const man = stage.actor('kohen_white', [x, AZARAH_FLOOR, 32.55], [x, 34], 'idle');
    const sift = offeringGrip(stage, man, sieve.clone(), .16);
    stage.animate(t => sift(.068 * Math.sin(t * 5 + i), .32, .48));
    const cup = basin('gold', 'flour');
    cup.position.set(3 * i * AMAH, .82, .48 - 1.45 * AMAH);
    table.add(cup);
    movingInstances(stage, [x, AZARAH_FLOOR, 32.55], 'Flour falling into issaron', 65,
      new THREE.OctahedronGeometry(.004), airTint(0xfff4dd, .8), (p, j, t) => {
        const k = (j * .618 + t * 1.8) % 1;
        p.position.set(.058 * Math.sin(j + t) + .045 * Math.sin(t * 5 + i - k), 1.17 - k * .23, .48 + .065 * Math.cos(j));
      });
  }
}

function omerWave(stage: Staging, bread: boolean) {
  const x = bread ? 6 : -28, z = bread ? 18 : 24;
  const man = stage.actor('kohen_white', [x, AZARAH_FLOOR, z], bread ? [-13, 0] : [-27, 15], 'tenufah');
  const p = new PropModel();
  if (bread) {
    p.box('gold', [.65, .032, .43], [0, 0, 0]);
    const lamb = pesachLamb(false);
    for (const s of SIGNS) {
      p.box('bread', [.26, .085, .35], [s * .15, .06, 0]);
      p.oval('bread', [.132, .057, .18], [s * .15, .098, 0]);
      for (const a of SIGNS) for (const b of SIGNS)
        p.rod('bread', [s * .15 + a * .10, .08, b * .15], [s * .15 + a * .12, .19, b * .17], .032, .014);
      stage.put(lamb.clone(), [x + 2.1 * s, AZARAH_FLOOR, z + .5], -1.9);
    }
  } else {
    turned(p, 'gold', [[0, 0], [.14, 0], [.25, .09], [.24, .105], [.13, .035], [0, .035]]);
    p.oval('flour', [.224, .076, .224], [0, .082, 0]);
    p.oval('figGold', [.075, .012, .06], [0, .153, 0]);
    for (let i = 0; i < 8; i++) p.oval('linen', [.014, .016, .014], [.106 * Math.cos(i), .15, .106 * Math.sin(i)]);
  }
  const wave = offeringGrip(stage, man, p.finish(bread ? 'Shtei HaLechem' : 'Omer offering'), bread ? .31 : .23);
  stage.animate((_, t) => {
    const phase = t % 6;
    wave(0, .25 + .35 * Math.sin(Math.max(0, phase - 3) * Math.PI / 3) ** 2,
      .31 + .25 * Math.sin(Math.min(3, phase) * Math.PI / 3) ** 2);
  });
  radiance(stage, [x, AZARAH_FLOOR + 2.9, z - 1], 1.3, .9, .26);
  for (let i = 0; i < (bread ? 4 : 3); i++)
    stage.actor('kohen_white', !bread && i === 2 ? [-26.75, AZARAH_FLOOR, 27.1] : [x + (i - (bread ? 1.5 : 1)) * 1.95, AZARAH_FLOOR, z + 2.8], [x, z], bread ? 'cheer' : 'idle');
}

function blessingRain(stage: Staging, courtyard: boolean) {
  const at: Vec3 = courtyard ? [-13, AZARAH_FLOOR, 0] : [85, HAR_HABAYIS_FLOOR, 112];
  const span = courtyard ? 24 : 9, height = courtyard ? 14 : 7;
  movingInstances(stage, at, 'Silver rain', courtyard ? 1050 : 460,
    new THREE.CylinderGeometry(.005, .002, .26, 4), airTint(0xd4edff, .58), (p, i, t) => {
      const settle = courtyard ? 0 : ease(t / 4);
      const lean = lerp(.35, .075, settle);
      const y = height * (1 - (i * .618034 + t * 8 / height) % 1);
      p.position.set(span * ((i * .75488) % 1 - .5) + (height / 2 - y) * lean, y, span * ((i * .41421) % 1 - .5));
      p.rotation.z = Math.atan(lean);
      p.scale.set(1, lerp(1.45, .58, settle), 1);
    });
}

function renewedHearth(stage: Staging) {
  flameField(stage, Array.from({ length: 27 }, (_, i) => {
    const r = .29 * Math.sqrt(i);
    const base = world([-11, 24.85, 6.6]);
    base.x += r * Math.cos(i * 2.4);
    base.z += r * Math.sin(i * 2.4);
    return { size: 9 - 3 * r, at: out => out.copy(base) };
  }));
  radiance(stage, [-11, 27, 6.6], 4.6, 3.8, .8);
}

function altarMiracle(stage: Staging, rain: boolean) {
  for (const k of [-1, -.33, .33, 1]) {
    const man = stage.actor('kohen_white', [8, AZARAH_FLOOR, k * (rain ? 8 : 10)], [-13, 0], 'idle');
    stage.animate(t => { man.head.rotation.x = (rain ? -.32 : -.68) + .04 * Math.sin(t + k); });
  }
  if (rain) {
    blessingRain(stage, true);
    renewedHearth(stage);
    return;
  }
  const base: Vec3 = [-11, 24.9, 6.6], height = (44 - base[1]) * AMAH;
  stage.put(new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, height, 24).translate(0, height / 2, 0),
    airTint(0xfff6de, .48)), base);
  const column = veil(stage, 'Straight smoke', 36, 0xfff9eb, THREE.NormalBlending, base, THREE.FrontSide);
  stage.animate(t => {
    for (let i = 0; i < 36; i++) {
      const h = (i / 36 + t * .105) % 1;
      column.set(i, 0, h * height, 0, .91 + .08 * Math.sin(i * 4 + t), .87, .7 * ease((1 - h) * 8));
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
  const ring = new THREE.Mesh(new THREE.RingGeometry(.51, .55, 48).rotateX(-Math.PI / 2), airTint(0xffda75, .5));
  for (let i = 0; i < 18; i++) {
    const row = Math.floor(i / 6) - 1, col = i % 6 - 2.5;
    const man = stage.actor('pilgrim_herodian', [68 + row * 1.6, NASHIM_FLOOR, 10 + col * 1.45], [0, 10 + col * 1.45], 'idle');
    const halo = stage.put(ring.clone(), [68, NASHIM_FLOOR + .02, 10]);
    stage.animate((_, t) => {
      const cycle = .5 - .5 * Math.cos(t * TAU / 10);
      const space = ease(cycle / .5), bow = ease((cycle - .34) / .52);
      man.root.position.x = halo.position.x = (68 + row * lerp(1.6, 5.4, space)) * AMAH;
      man.root.position.z = halo.position.z = (10 + col * lerp(1.45, 2.6, space)) * AMAH;
      halo.material.opacity = bow * .76;
      applyProstrationPose(man, bow);
    });
  }
}

function spotlessTables(stage: Staging) {
  for (const s of SIGNS) {
    const x = 5.5 + s * 2;
    const p = new PropModel();
    p.box('marble', [1.54, .12, .74], [0, .85, 0]);
    for (const k of SIGNS) {
      p.box('marble', [.17, .79, .65], [.57 * k, .395, 0]);
      stage.put(basin('gold'), [x + k * .75, AZARAH_FLOOR + .91 / AMAH, -36]);
      const man = stage.actor('kohen_white', [x, AZARAH_FLOOR, -36 + k * 1.65], [x, -36], 'idle');
      stage.animate(t => { man.head.rotation.x = .48; man.head.rotation.y = .35 * Math.sin(t + k); });
    }
    stage.put(p.finish('Marble inspection table'), [x, AZARAH_FLOOR, -36]);
  }
  westernSun(stage, [5.5, AZARAH_FLOOR, -36], 7);
  movingInstances(stage, [5.5, AZARAH_FLOOR, -36], 'Sunlit motes', 95, new THREE.OctahedronGeometry(.009),
    airTint(0xfff2ba, .67), (p, i, t) => p.position.set(6 * ((i * .618 + t * .025) % 1 - .5),
      1.5 + Math.sin(i * 2 + .35 * t), 2 * Math.cos(i + t * .13)));
}

const choniName = { en: 'Choni HaMe’agel', he: 'חוני המעגל' };

function choniPrayer(stage: Staging, mode: 'dry' | 'circle' | 'rain') {
  const y = HAR_HABAYIS_FLOOR, wet = mode === 'rain';
  const choni = elder(stage, [85, y, 112], [82, 113], choniName);
  stage.animate(t => {
    choni.head.rotation.x = -.46 + .04 * Math.sin(t);
    if (mode !== 'circle') {
      choni.leftArm.rotation.x = choni.rightArm.rotation.x = -1.75 + .1 * Math.sin(t);
      choni.leftForearm.rotation.x = choni.rightForearm.rotation.x = -.61;
    }
  });
  if (mode === 'dry') {
    const dust = new PropModel();
    dust.add('earth', new THREE.CylinderGeometry(2.6, 2.65, .015, 40));
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const x = Math.sin(a), z = Math.cos(a);
      dust.rod('bark', [x * .35, .01, z * .35], [x + .15, .01, z], .009);
      dust.rod('bark', [x + .15, .01, z], [x * 2.4, .01, z * 2.4], .009, .002);
      dust.rod('bark', [x + .15, .01, z], [x * 1.4 + .43, .01, z * 1.4], .007, .001);
    }
    stage.put(dust.finish('Parched earth'), [85, y, 112]);
  } else {
    stage.put(new THREE.Mesh(new THREE.RingGeometry(1.55 * AMAH, 1.65 * AMAH, 80).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff })), [85, y + .02, 112]);
    radiance(stage, [85, y + .45, 112], 1.12, .74, .35);
    if (wet) {
      blessingRain(stage, false);
      movingInstances(stage, [85, y + .015, 112], 'Rain pools', 13, new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
        airTint(0x96c5df, .58), (p, i, t) => {
          const r = 1.36 + i % 3 * .57, size = .38 * ease(t / 4) * (1 + .07 * Math.sin(i + t * 3));
          p.position.set(r * Math.cos(i * 2.4), 0, r * Math.sin(i * 2.4));
          p.scale.set(size, 1, size * .61);
        });
    } else {
      const staff = new PropModel();
      staff.rod('cedar', [0, 0, 0], [0, 1.64, 0], .025);
      const stick = stage.grip(staff.finish('Cedar staff'), choni.root);
      stick.position.set(-.29, 0, .36);
      const reach = handReach(choni);
      stage.animate(() => reach(-.29, .22, .36));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8;
    const man = stage.host.place('pilgrim_herodian', 85 + 4 * Math.cos(a), 112 + 4 * Math.sin(a), 85, 112,
      wet ? 'cheer' : mode === 'dry' ? 'pray_arms_up' : 'idle', { fixedY: y, elder: mode !== 'dry' || i % 2 === 0 });
    if (mode !== 'circle') stage.animate(t => { man.head.rotation.x = -.54 + .08 * Math.sin(t + i); });
  }
}

function choniThanks(stage: Staging) {
  const y = HAR_HABAYIS_FLOOR;
  const { group, head } = heiferBody();
  group.name = 'Thanksgiving bull';
  const markings = new PropModel();
  for (const s of SIGNS) markings.oval('linen', [.068, .21, .26], [s * .29, 1.06, -.14]);
  group.add(markings.finish('White markings'));
  stage.put(group, [72, y, 92.8], -1.3);
  stage.animate(t => { head.rotation.x = .09 * Math.sin(t); });
  for (const s of SIGNS) {
    const sage = elder(stage, [72 + s * 1.25, y, 96], [72, 96],
      s < 0 ? choniName : { en: 'Messenger of Shimon ben Shetach', he: 'שליח שמעון בן שטח' }, true);
    stage.animate(t => { sage.torso.rotation.x = .12 + .09 * Math.cos(t + s * .4); });
  }
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    stage.actor('pilgrim_herodian', [72 + 6 * Math.cos(a), y, 96 + 5.5 * Math.sin(a)], [72, 96], 'cheer');
  }
}

function altarBlock(p: PropModel, x: number, y: number, z: number, index: number) {
  const shape = new THREE.BoxGeometry(.48, .28, .38, 3, 2, 3);
  const points = shape.attributes.position;
  // Perturb by coordinate so coincident vertices on adjacent faces stay together.
  for (let i = 0; i < points.count; i++) {
    const a = points.getX(i), b = points.getY(i), c = points.getZ(i);
    const chip = .013 * Math.sin(53 * a + 27 * b + 38 * c + index);
    points.setXYZ(i, a + chip, b + .5 * chip, c - chip);
  }
  shape.computeVertexNormals();
  p.add(index % 2 ? 'stone' : 'stonePale', shape.translate(x, y + .14, z));
}

function stoneCouncil(stage: Staging) {
  const stones = new PropModel();
  stones.box('linen', [1.86, .018, 1.16], [0, .009, 0]);
  for (let i = -17; i <= 17; i++) for (const s of SIGNS)
    stones.rod('cord', [i * .052, .01, .56 * s], [i * .052, .01, .66 * s], .006);
  for (let i = 0; i < 5; i++) altarBlock(stones, (i % 3 - (i < 3 ? 1 : .5)) * .54, .02, i < 3 ? -.23 : .23, i);
  stage.put(stones.finish('Dismantled altar stones on linen'), [-30, AZARAH_FLOOR, -36]);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    const at: Vec3 = i === 1 ? [-27.85, AZARAH_FLOOR, -32.8] : [-30 + 3.5 * Math.cos(a), AZARAH_FLOOR, -36 + 3 * Math.sin(a)];
    const man = stage.actor('kohen_white', at, [-30, -36], 'idle');
    stage.animate(t => {
      const speak = Math.max(0, Math.cos(t * .56 - a)) ** 8;
      man.head.rotation.x = .47 - .37 * speak;
      man.rightForearm.rotation.x = -.32 - .89 * speak;
    });
  }
}

function stoneStorage(stage: Staging) {
  const stack = new PropModel();
  for (let i = 0; i < 8; i++) altarBlock(stack, (i % 4 - 1.5) * .51, Math.floor(i / 4) * .29, -.58, i);
  stack.box('linen', [2.09, .023, .44], [0, .59, -.58]);
  stack.box('linen', [2.09, .19, .018], [0, .5, -.36]);
  stack.box('cedar', [2.65, .09, .08], [0, .82, -.93]);
  for (const s of SIGNS) stack.box('cedar', [.09, .9, .09], [1.2 * s, .45, -.93]);
  stage.put(stack.finish('Covered genizah'), [-72, AZARAH_FLOOR, -52]);
  for (const s of SIGNS) {
    const x = -72 + s * 1.95;
    const p = new PropModel();
    altarBlock(p, 0, 0, 0, s);
    const support = new PropModel();
    altarBlock(support, 0, 0, 0, 0);
    stage.put(support.finish('Lower course'), [x, AZARAH_FLOOR, -51]);
    const block = stage.put(p.finish('Stone carried in pairs'), [x, AZARAH_FLOOR, -51]);
    const pair = SIGNS.map(k => {
      const man = stage.actor('kohen_white', [x + k * 1.28, AZARAH_FLOOR, -51], [x, -51], 'idle');
      return { man, left: handReach(man, true), right: handReach(man) };
    });
    stage.animate((_, t) => {
      const down = ease((t - 1.3 - s * .6) / 4);
      block.position.y = AZARAH_FLOOR * AMAH + lerp(.94, .29, down);
      for (const { man, left, right } of pair) {
        const bend = down * 1.38;
        man.torso.rotation.x = bend;
        const dy = block.position.y - man.root.position.y + .12 - man.torso.position.y;
        const dz = 1.28 * AMAH - .24;
        const h = dy * Math.cos(bend) + dz * Math.sin(bend);
        const reach = dz * Math.cos(bend) - dy * Math.sin(bend);
        left(.14, h, reach);
        right(-.14, h, reach);
      }
    });
  }
}

function wholeStones(stage: Staging) {
  const sled = new PropModel();
  for (const s of SIGNS) sled.box('cedar', [2.76, .12, .14], [0, .06, s * .39]);
  for (let i = -5; i <= 5; i++) sled.box('endgrain', [.22, .055, 1.1], [i * .24, .148, 0]);
  for (let i = 0; i < 10; i++) {
    const h = .15 + .046 * Math.cos(i);
    sled.oval(i % 2 ? 'stonePale' : 'stone', [.225, h, .19 + .03 * Math.sin(i)],
      [(i % 5 - 2) * .5, .175 + h, i < 5 ? -.26 : .26]);
  }
  stage.put(sled.finish('Whole fieldstones on timber sled'), [6, AZARAH_FLOOR, 20]);
  const ruler = new PropModel();
  ruler.rod('cedar', [0, -.8, 0], [0, .36, 0], .018);
  for (let i = -8; i <= 3; i++) ruler.rod('cord', [0, i * .1, 0], [0, i * .1 + .009, 0], .02);
  const rod = ruler.finish('Wooden measuring rod');
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5;
    const man = stage.actor('kohen_white', [i === 0 ? 8.6 : 6 + 4 * Math.cos(a), AZARAH_FLOOR, 20 + 2.65 * Math.sin(a)], [6, 20], 'idle');
    carry(stage, man, rod.clone());
    stage.animate(t => { man.head.rotation.x = .55; man.rightArm.rotation.x = -.63 + .17 * Math.sin(t + i); });
  }
}

function whitewashTamid(stage: Staging) {
  renewedHearth(stage);
  const brush = new PropModel();
  brush.rod('cedar', [0, -.24, -.34], [0, .42, 1.30], .022);
  brush.box('flour', [.36, .16, .105], [0, .42, 1.30]);
  for (let i = -4; i <= 4; i++) brush.box('linen', [.027, .195, .11], [i * .038, .42, 1.30]);
  const pole = brush.finish('Linen lime-wash pole');
  for (const z of [12.7, 14.6]) {
    const man = stage.actor('kohen_white', [6, AZARAH_FLOOR, z], [3, z], 'idle');
    // Keep the cloth against the east face of the Sovev throughout each stroke.
    const handle = stage.grip(pole.clone(), man.root);
    const reach = handReach(man);
    stage.animate(t => {
      const h = .38 + .23 * Math.sin(t * 2 + z);
      handle.position.set(-.19, man.torso.position.y + h, .49);
      reach(-.19, h, .49);
    });
  }
  radiance(stage, [3.2, AZARAH_FLOOR + 1.8, 14], 2.2, 2, .25);
  trumpetPair(stage, Array.from({ length: 6 }, (_, i): Vec3 => [6 + i % 3 * 1.3, AZARAH_FLOOR, 18 + Math.floor(i / 3) * 2.5]), [-13, 0]);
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

// Keep open vessels level as the elbow flexes.
function carryVessel(stage: Staging, palm: THREE.Object3D, kind: 'olive' | 'log' | 'basin') {
  const p = new PropModel();
  if (kind === 'log') {
    p.oval('gold', [.084, .113, .084], [0, .06, 0]);
    p.rod('gold', [0, .14, 0], [0, .235, 0], .04, .025);
    rim(p, 'gold', 0, .235, 0, .033);
    p.add('gold', new THREE.TorusGeometry(.052, .009, 6, 16).translate(.064, .131, 0));
  } else {
    const finish = kind === 'olive' ? 'oliveWood' : 'silver';
    p.rod(finish, [0, .01, 0], [0, .097, 0], .05, .119);
    rim(p, finish, 0, .1, 0, .119);
    if (kind === 'basin') p.oval('wool', [.11, .005, .11], [0, .098, 0]);
  }
  const vessel = stage.grip(p.finish(kind), palm);
  stage.animate(() => palm.getWorldQuaternion(vessel.quaternion).invert());
}

function metzoraChamberExit(stage: Staging) {
  const man = stage.walk('pilgrim_herodian', [56, NASHIM_FLOOR, -26.2], [52, NASHIM_FLOOR, -25], 7, undefined, healedCitizen);
  stage.animate(() => {
    // Curve out into the court around the guide at (54.5, -25.6).
    const progress = THREE.MathUtils.clamp((56 - man.root.position.x / AMAH) / 4, 0, 1);
    man.root.position.z = AMAH * (lerp(-26.2, -25, progress) + 1.65 * Math.sin(Math.PI * progress));
    man.leftArm.rotation.set(-.38, 0, .18);
    man.rightArm.rotation.set(-.38, 0, -.18);
    man.leftForearm.rotation.x = man.rightForearm.rotation.x = -1.14;
  });
  carryVessel(stage, man.handHold, 'olive');
  carryVessel(stage, leftPalm(man), 'olive');
  for (const s of SIGNS) {
    const guide = elder(stage, s > 0 ? [54.5, NASHIM_FLOOR, -25.6] : [51.25, NASHIM_FLOOR, -27], [30, 0], undefined, true);
    stage.animate(t => { guide.rightArm.rotation.x = -1.15 + .13 * Math.sin(t + s); });
  }
}

function metzoraFifteenSteps(stage: Staging) {
  const gate = SHENI.nashim.x0;
  const man = stage.walk('pilgrim_herodian', [48, NASHIM_FLOOR, -4], [gate, YISRAEL_FLOOR, 0], 13,
    x => {
      const tread = THREE.MathUtils.clamp(gate + 15 - x, 0, 15);
      return NASHIM_FLOOR + .5 * (Math.floor(tread) + ease((tread % 1) * 3));
    }, healedCitizen);
  stage.animate(() => { man.head.rotation.x = .22; });
  for (const s of SIGNS) {
    stage.actor('pilgrim_herodian', [gate + 14, NASHIM_FLOOR, -2 + s * 2.6], [gate, 0], 'idle');
    const levi = stage.actor('levi_choir', [36.9, 9, s * 5.55], [48, -4], 'idle');
    stage.animate(() => { levi.head.rotation.x = .26; });
  }
}

function metzoraNikanorRite(stage: Staging) {
  const man = stage.actor('pilgrim_herodian', [26.4, YISRAEL_FLOOR, 0], [24.0, 0], 'idle', healedCitizen);
  const priest = stage.actor('kohen_white', [24.0, YISRAEL_FLOOR, 0], [26.4, 0], 'idle');
  stage.animate(t => {
    man.rightArm.rotation.set(-1.28, 0, -.03);
    man.rightForearm.rotation.set(-.37, 0, 0);
    priest.leftArm.rotation.set(-.44, 0, .26);
    priest.leftForearm.rotation.set(-1.1, 0, 0);
    priest.rightArm.rotation.set(-1.22 + .14 * Math.cos(1.5 * t), .49, 0, 'YXZ');
    priest.rightForearm.rotation.set(-.49, 0, 0);
  });
  carryVessel(stage, priest.handHold, 'log');
  carryVessel(stage, leftPalm(priest), 'basin');
  const stand = new PropModel();
  cedarStand(stand, .66, .48);
  stage.put(stand.finish('Cedar vessel stand'), [23.2, YISRAEL_FLOOR, -2.2]);
  for (const s of SIGNS) stage.actor('kohen_white', [23.2 + s * 1.35, YISRAEL_FLOOR, -3.5], [26.4, 0], 'idle');
}

function metzoraRestoredFamily(stage: Staging) {
  stage.actor('pilgrim_herodian', [64, NASHIM_FLOOR, 18], [68, 18], 'speak_joy', healedCitizen);
  for (let i = -2; i <= 2; i++) {
    const kin = stage.actor('pilgrim_herodian', [64 + 3 * Math.cos(i * .65), NASHIM_FLOOR, 18 + 3 * Math.sin(i * .65)], [64, 18], 'speak_joy');
    if (Math.abs(i) === 1) kin.root.scale.setScalar(.72);
    stage.animate(t => {
      const lift = -1.12 + .12 * Math.sin(t + i);
      kin.leftArm.rotation.set(lift, 0, .53);
      kin.rightArm.rotation.set(lift, 0, -.53);
    });
  }
  radiance(stage, [65, NASHIM_FLOOR + 4, 18], 4, 2.4, .3);
}

const vestmentSite: Vec3 = [8, AZARAH_FLOOR, 34];
const stones = ['odem', 'pitdah', 'barekes', 'nofech', 'sapir', 'yahalom',
  'leshem', 'shevo', 'achlamah', 'tarshish', 'shoham', 'yashfeh'] as const;

function breastplateDisplay() {
  const p = new PropModel();
  p.box('techeiles', [.82, .82, .056], [0, 0, 0]);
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
    for (let j = 0; j < 12; j++) {
      p.add('gold', new THREE.TorusGeometry(.022, .006, 6, 12).rotateY(j % 2 ? 1 : -.45)
        .translate(s * (.36 + .056 * Math.sin(Math.PI * j / 11)), .4 + j * .025, .055));
    }
  }
  return p.finish('Choshen and Ephod');
}

function vestmentsEightGarments(stage: Staging) {
  const p = new PropModel();
  cedarStand(p, 2.18, .91);
  for (let i = 0; i < 3; i++) {
    p.box('techeiles', [.72, .057, .56], [-.58, .85 + i * .058, .03]);
    p.rod('techeiles', [-.94, .85 + i * .058, .31], [-.22, .85 + i * .058, .31], .032);
  }
  for (let i = 0; i < 18; i++) {
    const x = -.923 + i * .04;
    p.oval(i % 2 ? 'pomegranate' : 'gold', [.018, .024, .018], [x, .944, .353]);
    if (!(i % 2)) p.oval('gold', [.008, .01, .008], [x, .92, .353]);
  }
  p.add('gold', new THREE.TorusGeometry(.134, .012, 8, 24, Math.PI).rotateX(Math.PI / 2)
    .scale(1, 2.8, 1).translate(.78, .856, -.07));
  const table = stage.put(p.finish('Cedar vestment table'), vestmentSite, Math.PI / 2);
  const folded = breastplateDisplay();
  folded.rotation.x = -Math.PI / 2;
  folded.scale.setScalar(.61);
  folded.position.set(.16, .855, .13);
  table.add(folded);
  stage.actor('kohen_gadol_zahav', [6.3, AZARAH_FLOOR, 34], [12, 34], 'idle');
  for (const z of [31, 36, 37.6]) stage.actor('kohen_white', [6.6, AZARAH_FLOOR, z], [8, 34], 'idle');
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
    const aide = stage.actor('kohen_white', [7.6, AZARAH_FLOOR, 34 + s * 1.32], [8, 34], 'idle');
    const cord = new PropModel();
    cord.rod('techeiles', [0, 0, 0], [s * .135, -.068, -.05], .004);
    const tie = stage.grip(cord.finish('Techeiles tie'), kg.head);
    tie.position.set(0, .04, -.108);
    stage.animate(t => {
      const pull = Math.sin(t * 1.9 + s * .35);
      tie.rotation.z = s * .26 * pull;
      aide.leftArm.rotation.set(-1.69, -.22, 0, 'YXZ');
      aide.rightArm.rotation.set(-1.69, .22, 0, 'YXZ');
      aide.leftForearm.rotation.x = aide.rightForearm.rotation.x = -.52 + .1 * pull;
    });
  }
  radiance(stage, [8.23, AZARAH_FLOOR + 3.3, 34], .37, .17, .42);
}

function vestmentsMeilBells(stage: Staging) {
  // At x = -44 the flight already rises above the court pavement.
  const kg = stage.actor('kohen_gadol_zahav', ulamApproach(-44, 0), [-60, 0], 'walk');
  stage.animate(t => {
    const step = Math.sin(t * 1.7);
    kg.leftLeg.rotation.x = .21 * step;
    kg.rightLeg.rotation.x = -.21 * step;
    kg.torso.rotation.z = .032 * step;
    kg.torso.position.y = .82 + .028 * step ** 2;
  });
  for (const s of SIGNS) {
    const ring = new PropModel();
    rim(ring, 'gold', 0, 0, 0, .25, .003);
    const shimmer = stage.grip(ring.finish('Me’il bell shimmer'), kg.torso);
    shimmer.position.y = .396 - .82;
    stage.animate(t => {
      const pulse = .5 + .5 * s * Math.cos(t * 3.4);
      shimmer.scale.set(1 + .25 * pulse, 1, .82 + .22 * pulse);
      shimmer.position.y = -.424 + .025 * s * pulse;
    });
    for (const x of [-44, -41]) {
      const kohen = stage.actor('kohen_white', ulamApproach(x, s * 4.5), [-44, 0], 'idle');
      stage.animate(t => { kohen.torso.rotation.x = .16 + .055 * Math.sin(t); });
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

function shekelAdarProclamation(stage: Staging) {
  const table = moneyTable();
  for (const s of SIGNS) {
    stage.put(table.clone(), [82, NASHIM_FLOOR, -18 + s * 3], Math.PI / 2);
    stage.actor('pilgrim_herodian', [80.6, NASHIM_FLOOR, -18 + s * 3], [86, -18], 'speak_joy');
  }
  trumpetPair(stage, [[82, NASHIM_FLOOR, -18]], [90, -18]);
  const chests = new PropModel();
  for (let i = -6; i <= 6; i++) {
    const a = i * .156;
    const x = 12 * Math.cos(a), z = 12 * Math.sin(a);
    const profile = [[0, 0], [.33, 0], [.35, .12], [.32, .49], [.095, .88], [.075, 1.04],
      [.113, 1.11], [.094, 1.11], [.056, 1.04], [.074, .88], [0, .8]] as const;
    chests.add('bronze', new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 20)
      .translate(x * AMAH, 0, z * AMAH));
    rim(chests, 'relief', x * AMAH, 1.11, z * AMAH, .106);
    rim(chests, 'relief', x * AMAH, .12, z * AMAH, .35);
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
      const reach = ease((time - 3) / 1.4);
      pilgrim.rightArm.rotation.set(-.4 - .59 * reach, .24 * reach, 0, 'YXZ');
      pilgrim.rightForearm.rotation.x = -.48;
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
  p.box('cedar', [2.34, .2, .3], [0, 2.41, 0]);
  for (const s of SIGNS) {
    p.box('cedar', [.2, 2.32, .3], [s * 1.06, 1.16, 0]);
    for (let j = 0; j < 5; j++) p.box('endgrain', [.188, 2.3, .1], [s * (.096 + j * .192), 1.15, 0]);
    p.box('bronze', [.58, .07, .05], [0, 1.17 + s * .16, .08]);
    p.oval('wool', [.061, .061, .026], [0, 1.17 + s * .16, .116]);
  }
  mountTreasury(stage, p.finish('Sealed treasury doors'), [-17.5, AZARAH_FLOOR, 51]);
  const appointed = stage.actor('kohen_white', treasurySite, [-12, 51], 'idle', label('Appointed Kohen', 'הכהן התורם'));
  stage.animate(t => {
    for (const s of SIGNS) {
      const arm = s > 0 ? appointed.leftArm : appointed.rightArm;
      const forearm = s > 0 ? appointed.leftForearm : appointed.rightForearm;
      arm.rotation.set(-.32, 0, .32 * s);
      forearm.rotation.set(-1.38 + .06 * Math.sin(t), s * 1.55, 0);
    }
  });
  for (const i of [-1, 0, 1]) {
    const inspector = stage.actor('kohen_white', [-13 + i * i, AZARAH_FLOOR, 51 + i * 2], [-16, 51], 'idle');
    stage.animate(() => { inspector.head.rotation.x = .28; });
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
    p.rod('wicker', [x, .49, 0], [x, 1.02, 0], .27, .36);
    for (let j = 0; j < 17; j++) rim(p, 'cord', x, .5 + j * .031, 0, .27 + j * .0053, .012);
    for (let j = 0; j < 24; j++) {
      const a = j * TAU / 24, dx = Math.sin(a), dz = Math.cos(a);
      p.rod('wicker', [x + .28 * dx, .49, .28 * dz], [x + .367 * dx, 1.02, .367 * dz], .011);
    }
    rim(p, 'gold', x, 1.02, 0, .363, .02);
    p.oval('silver', [.35, .052, .35], [x, .972, 0]);
    for (let j = 0; j < 58; j++) {
      const a = j * 2.4, r = .041 * Math.sqrt(j);
      coinStack(p, x + r * Math.cos(a), 1.012 - .34 * r * r, r * Math.sin(a), 2 + j % 3);
    }
    p.box('bronze', [.21, .178, .035], [x, .776, .344]);
    for (const [a, b, c, d] of strokes) {
      p.rod('gold', [x + .01 * a, .776 + .01 * b, .365], [x + .01 * c, .776 + .01 * d, .365], .012);
    }
    const lid = new PropModel();
    lid.rod('wicker', [0, .014, 0], [0, .066, 0], .38, .36);
    rim(lid, 'gold', 0, .026, 0, .373, .013);
    lid.add('gold', new THREE.TorusGeometry(.065, .011, 6, 16).translate(0, .058, 0));
    const z = 51 - x / AMAH;
    const cover = stage.put(lid.finish('Kufah cover'), [-16, AZARAH_FLOOR, z]);
    const priest = stage.actor('kohen_white', [-17.34, AZARAH_FLOOR, z], [-16, z], 'idle');
    stage.animate((_, time) => {
      const t = time - i * .6;
      const lift = ease(t / 2) * (1 - ease((t - 4) / 2));
      cover.position.y = AZARAH_FLOOR * AMAH + 1.043 + lift * .4;
      priest.leftArm.rotation.x = priest.rightArm.rotation.x = -1.04 - lift * .65;
      priest.leftForearm.rotation.x = priest.rightForearm.rotation.x = -.42;
    });
  });
  mountTreasury(stage, p.finish('Three covered kufos'), treasurySite);
}

function shekelEqualTamid(stage: Staging) {
  const lamb = pesachLamb(false);
  lamb.name = 'Tamid lamb';
  for (const child of lamb.children) {
    if (child instanceof THREE.Mesh && child.material.color.r > .6) child.material.color.setHex(0xffffff);
  }
  stage.put(lamb, [6, AZARAH_FLOOR, 14], -Math.PI * .75);
  stage.animate((_, time) => {
    const step = ease(time / 3);
    lamb.position.set((6 - .5 * step) * AMAH, AZARAH_FLOOR * AMAH, (14 - .5 * step) * AMAH);
    lamb.rotation.z = .025 * Math.sin(step * TAU * 2);
  });
  const p = new PropModel();
  p.rod('stone', [0, 0, 0], [0, .78, 0], .21, .15);
  p.box('stonePale', [.5, .07, .5], [0, .815, 0]);
  p.rod('silver', [0, .85, 0], [0, .98, 0], .08, .19);
  rim(p, 'silver', 0, .98, 0, .19);
  for (let j = -2; j <= 2; j++) coinStack(p, j * .057, .98, 0, 3 - Math.abs(j));
  stage.put(p.finish('Communal half-shekels'), [8, AZARAH_FLOOR, 16]);
  for (const s of SIGNS) {
    const lead = stage.walk('kohen_white', [5.1 + s, AZARAH_FLOOR, 13.1 - s],
      [4.6 + s, AZARAH_FLOOR, 12.6 - s], 3);
    stage.animate(t => { lead.head.rotation.x = .15 + .05 * Math.sin(t); });
    for (const d of [0, 2]) stage.actor('kohen_white', [6 + s * 2.5 + d, AZARAH_FLOOR, 14 - s * 3 + d], [-10, 0], 'idle');
  }
}

// Nechemyah 8. Props use metres locally, while the stage takes amos.
const plazaY = .04;
const innerY = 4.04;

function waterGate(stage: Staging, moment: 'read' | 'amen' | 'joy') {
  const p = new PropModel();
  const deck = 1.8, top = plazaY + deck / AMAH;
  p.box('cedar', [2.6, .16, 5.6], [0, deck - .1, 0]);
  for (let i = -6; i <= 6; i++) p.box('endgrain', [2.6, .04, .393], [0, deck - .02, i * .4]);
  for (const side of SIGNS) {
    for (const end of SIGNS) p.box('cedar', [.16, 2.76, .16], [1.22 * end, 1.38, side * 2.7]);
    p.rod('cedar', [-1.22, .1, side * 2.7], [1.22, 1.68, side * 2.7], .075);
    for (const h of [2.22, 2.68]) {
      p.box('oliveWood', [2.54, .08, .09], [0, h, side * 2.7]);
      p.box('oliveWood', [.09, .08, 2.16], [-1.22, h, side * 1.62]);
      p.box('oliveWood', [.09, .08, 5.4 / 2], [1.22, h, side * 1.35]);
    }
    p.rod('cedar', [-4, .05, side * .5], [-1.3, 1.73, side * .5], .09);
  }
  for (let i = 0; i < 10; i++) p.box('endgrain', [.27, .09, 1.16], [-3.865 + i * .27, .135 + i * .18, 0]);
  p.box('cedar', [.15, 1, .18], [.64, deck + .5, 0]);
  p.add('oliveWood', new THREE.BoxGeometry(.65, .055, .82).rotateZ(.32).translate(.64, deck + 1, 0));
  stage.put(p.finish('Migdal etz'), [150, plazaY, 110]);
  const ezra = elder(stage, [150, top, 110], [164, 110], label('Ezra HaSofer', 'עזרא הסופר'), moment === 'joy');
  const scroll = buildSeferTorahProp(true);
  const holdScroll = offeringGrip(stage, ezra, scroll, .21);
  if (moment === 'amen') radiance(stage, [151, top + 4.8, 110], 2, 1.5, .32);
  stage.animate((_, t) => {
    const lift = moment === 'amen' ? ease(t / 2) : 0;
    // Follow both rollers from the sloped reading board to the raised position.
    holdScroll(0, lerp(.26, 1.08, lift), lerp(.61, .3, lift));
    scroll.rotation.set(lerp(-1.25, 0, lift), Math.PI, 0, 'YXZ');
  });
  if (moment === 'read') for (const z of [-4.3, -2.1, 2.1, 4.3]) elder(stage, [149, top, 110 + z], [164, 110]);
  if (moment === 'joy') {
    const leader = elder(stage, [150, top, 107], [164, 110], label('Nechemyah', 'נחמיה'), true);
    offerBeforeHim(stage, leader);
    const basket = wickerBasket(), food = new PropModel();
    for (const side of SIGNS) food.oval('bread', [.34, .13, .14], [0, .68, side * .21]);
    for (let i = -2; i <= 2; i++) food.oval(i % 2 ? 'pomegranate' : 'figGold', [.092, .1, .09], [i * .18, .8, 0]);
    basket.add(food.finish('Gifts of bread and fruit'));
    for (const side of SIGNS) for (const x of [155, 159, 163]) stage.put(basket.clone(), [x, plazaY, 110 + side * 10]);
  }
  for (let i = 0; i < (moment === 'read' ? 14 : 16); i++) {
    const x = 155 + Math.floor(i / 4) * 2.65, z = 110 + (i % 4 - 1.5) * 3.3;
    const listener = stage.actor('pilgrim_herodian', [x, plazaY, z], [150, 110], moment === 'joy' ? 'speak_joy' : 'idle');
    if (i % 5 === 0) listener.root.scale.multiplyScalar(.72);
    stage.animate((_, t) => {
      listener.head.rotation.x = moment === 'joy' ? .48 - .65 * ease((t - i * .09) / 3) : -.22;
      if (moment === 'amen') {
        const raise = ease((t - .8) / 1.3);
        listener.leftArm.rotation.x = listener.rightArm.rotation.x = -2.4 * raise;
        listener.leftArm.rotation.z = .32 * raise;
        listener.rightArm.rotation.z = -.32 * raise;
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
  for (let i = -3; i <= 3; i++) palm.rod('hyssop', [0, -.12, 0], [i * .035, 1.1 - .16 * Math.abs(i), 0], .016, .003);
  palm.rod('cord', [0, .07, 0], [0, .14, 0], .032);
  fruit.oval('citron', [.052, .078, .05], [0, .04, 0]);
  const lulav = palm.finish('Lulav'), esrog = fruit.finish('Esrog');
  for (const side of SIGNS) for (const col of [-1, 0, 1]) {
    const x = 150 + col * 9, z = 110 + side * 6;
    stage.put(booth.clone(), [x, plazaY, z], side === 1 ? Math.PI : 0);
    westernSun(stage, [x, .5, z], -3);
    for (const dx of col ? [-1.4, 1.4] : [-2, 0, 2]) {
      const man = stage.actor('pilgrim_herodian', [x + dx, plazaY, z], [x, 110], 'speak_joy');
      offerBeforeHim(stage, man);
      holdUpright(stage, man, lulav.clone());
      stage.grip(esrog.clone(), leftPalm(man));
    }
  }
}

function innerGateDoors(stage: Staging, open: boolean) {
  const leaf = buildBronzeDoorLeafProp(5), wood = new PropModel();
  for (const side of SIGNS) for (let i = 0; i < 5; i++)
    wood.box('cedar', [2.16, 1.65, .012], [0, .075 + (i + .5) * (19.9 * AMAH - .15) / 5, side * .076]);
  leaf.add(wood.finish('Cedar infill'));
  for (const side of SIGNS) {
    stage.put(leaf.clone(), open ? [55, innerY, side * 4.75] : [52.5, innerY, side * 2.5],
      open ? 0 : side * Math.PI / 2);
    if (!open) stage.actor('kohen_white', [58, innerY, side * 4.5], [75, 0], 'idle');
  }
  if (open) {
    westernSun(stage, [43, 4.5, 0], -7);
    radiance(stage, [52, 11, 0], 5, 9, .21);
  }
}

function nasiGate(stage: Staging, offering: boolean) {
  innerGateDoors(stage, true);
  const nasi = stage.host.place('modern_frum', offering ? 47 : 48.5, offering ? -2.5 : -1.8, 0, 0, 'idle',
    { elder: true, fixedY: innerY, label: label('The Nasi', 'הנשיא') });
  if (!offering) {
    stage.animate(() => { nasi.head.rotation.x = .18; });
    trumpetPair(stage, [[46, innerY, -4.6], [50.5, innerY, -.8]], [0, 0]);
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
  for (const [x, z] of [[34, -4], [34, -1.4], [34, 1.4], [34.25, 4.1]]) offerBeforeHim(stage, stage.actor('kohen_white', [x, innerY, z], [32, z], 'idle'));
}

function pilgrimageLanes(stage: Staging) {
  const markers = new PropModel();
  for (const side of SIGNS) {
    const x = 140 - side * 4;
    for (let i = 0; i < 16; i++) {
      const z = side * (i * 2.5 - 30);
      stage.walk('modern_frum', [x, plazaY, z], [x, plazaY, z + side * 24], 14);
    }
    for (let z = -32; z <= 32; z += 4) for (const edge of SIGNS)
      markers.box('stoneWarm', [.075, .012, .65], [(-4 * side + edge * 2) * AMAH, 0, z * AMAH]);
  }
  stage.put(markers.finish('Processional inlay'), [140, plazaY, 0]);
}

function globalArrival(stage: Staging) {
  westernSun(stage, [159, 1, 0], -15);
  radiance(stage, [180, 11, 0], 23, 11, .24);
  for (let i = 0; i < 20; i++) {
    const x = 166 + Math.floor(i / 5) * 5 + Math.sin(i), z = (i % 5 - 2) * 6;
    for (const offset of SIGNS) {
      const lane = z + offset;
      const walker = stage.walk(offset === 1 && i % 2 ? 'woman_modern' : 'modern_frum',
        [x, plazaY, lane], [x - 24, plazaY, lane], 15);
      if (offset === -1) walker.root.scale.multiplyScalar(.72);
    }
  }
}

function duchanAscent(stage: Staging) {
  stage.host.replaceFixed?.('Kohanim and Leviim', 'blessing--1', 'blessing-1');
  const floor = (x: number) => (ULAM.stairs.find(step => x >= step.x[0] && x < step.x[1])?.y[1] ?? 4) + .04;
  for (let i = 0; i < 14; i++) {
    const rear = i % 2 === 0, start = rear ? -38.5 : -34.5, end = rear ? -48.5 : -45.5;
    const z = (i - 6.5) * 1.55;
    const kohen = stage.walk('kohen_white', [start, floor(start), z], [end, floor(end), z], 8, floor);
    stage.animate((_, t) => { kohen.root.rotation.y = lerp(-Math.PI / 2, Math.PI / 2, ease((t - 8) / 1.5)); });
  }
}

function duchanBlessing(stage: Staging, finale: boolean) {
  stage.host.replaceFixed?.('Kohanim and Leviim', 'blessing--1', 'blessing-1');
  const count = finale ? 12 : 10;
  for (let i = 0; i < count; i++) {
    const [x, z] = finale && i === 7 ? [-48.65, 2.5] : !finale && i === 6 ? [-48.25, 3.45] : [-48.5, -10 + i * 20 / (count - 1)];
    stage.actor('kohen_white', [x, 10.04, z], [0, z], finale ? 'idle' : 'pray_arms_up');
  }
  radiance(stage, [-49.7, 16, 0], 16, 10, .27);
  for (let i = 0; i < (finale ? 24 : 16); i++) {
    const outer = finale && i >= 12;
    const idx = outer ? i - 12 : i;
    const side = idx % 2 === 0 ? -1 : 1;
    const row = Math.floor(idx / 2);
    const x = outer ? 120 + 14 * (row % 3) : 20 + (finale ? 10 * (row % 3) : 6.5 * (row % 4));
    const z = outer ? side * (10 + 10 * Math.floor(row / 3)) : side * (25 + 6.5 * Math.floor(row / (finale ? 3 : 4)));
    const man = stage.actor('modern_frum', [x, outer ? plazaY : innerY, z], [-48, 0], 'idle');
    stage.animate(t => { man.head.rotation.x = .22 + .035 * Math.sin(t + i); });
  }
  if (finale) {
    westernSun(stage, [-47, 110, 0], -32);
    westernSun(stage, [22, 6, 0], -28);
    radiance(stage, [-54, 113, 0], 68, 33, .39);
    radiance(stage, [21, 13, 0], 47, 14, .17);
    return;
  }
  const ring = new THREE.RingGeometry(.989, 1, 96).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const wave = stage.put(new THREE.Mesh(ring, airTint(0xffd88a, 0)), [-48, 14.5, 0]);
    stage.animate((_, t) => {
      const u = (t / 10 + i / 3) % 1;
      wave.scale.setScalar(1 + u * 41);
      wave.material.opacity = .23 * Math.sin(Math.PI * u);
    });
  }
}

const scenes = {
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
  yishmael_ketores_devir: (stage: Staging) => devir(stage, yishmael, 'set'),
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

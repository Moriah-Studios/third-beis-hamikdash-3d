import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH,
  TEFACH,
  ARON,
  BEIS_HAMITBACHAYIM,
  COLORS,
  INSTRUMENTS,
  KEVESH,
  KIYOR,
  KOHANIM_CHAMBERS,
  MENORAH,
  MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV,
  NORTH_GATE_SERVICE,
  SHULCHAN,
  ULAM_TABLES,
  amah,
  meters,
  type Bounds,
  type Item,
  type Vec3,
} from '../data/dimensions';
import { tagSource } from '../engine/sourceTags';
import { detailLevels, simplifyGeometry } from '../engine/visibility';
import { applyBoxUV, type MaterialLibrary } from '../materials/textures';
import {
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  seededRandom,
  type AnimatedEffect,
  type AtmosphereState,
} from '../materials/shaders';

export interface BuiltVessels {
  group: THREE.Group;
  update: (elapsed: number) => void;
  /** Light of the hour for every fire, flame and incense cloud. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
}

type Group = THREE.Group;
type Mat = THREE.Material;
type Profile = readonly (readonly [number, number])[];
const sides = [-1, 1];
const tau = 2 * Math.PI;
const hand = TEFACH / AMAH;
const fluteDepth = 0.048;
const origin: Vec3 = [0, 0, 0];
const up = new THREE.Vector3(0, 1, 0);
const vec = (p: Vec3) => new THREE.Vector3(...p);
const mid = (a: number, b: number) => (a + b) / 2;
const finish = (color: THREE.ColorRepresentation, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, roughness });

function at(parent: Group, p: Vec3, name = '') {
  const node = new THREE.Group();
  node.position.set(...p);
  node.name = name;
  parent.add(node);
  return node;
}

function mesh(parent: Group, mat: Mat, geo: THREE.BufferGeometry, p: Vec3 = origin) {
  const part = new THREE.Mesh(geo, mat);
  part.position.set(...p);
  part.castShadow = !mat.transparent;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

// Work in amos until the assembly reaches the scene. Project textures at their
// physical tile size, including the offset between adjoining masonry sections.
function mapped(g: THREE.BufferGeometry, m: Mat, p: Vec3) {
  const tile = m.userData.tileMeters;
  return tile ? applyBoxUV(g, [tile[0] / AMAH, tile[1] / AMAH], p) : g;
}

function box(parent: Group, mat: Mat, p: Vec3, size: Vec3, bevel = 0) {
  const geometry = bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new THREE.BoxGeometry(...size);
  return mesh(parent, mat, mapped(geometry, mat, p), p);
}

function slab(parent: Group, mat: Mat, { x, y, z }: Bounds, bevel = 0) {
  box(parent, mat, [mid(...x), mid(...y), mid(...z)], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], bevel);
}

function oval(parent: Group, mat: Mat, p: Vec3, radii: Vec3, n = 12) {
  return mesh(parent, mat, new THREE.SphereGeometry(1, n, Math.max(6, n / 2)).scale(...radii), p);
}

function rod(parent: Group, mat: Mat, a: Vec3, b: Vec3, r: number, tip = r, n = 12) {
  const d = vec(b).sub(vec(a));
  const part = mesh(parent, mat, new THREE.CylinderGeometry(tip, r, d.length(), n));
  part.position.lerpVectors(vec(a), vec(b), 0.5);
  part.quaternion.setFromUnitVectors(up, d.normalize());
  return part;
}

function tube(parent: Group, mat: Mat, path: Vec3[], r: number, steps = 16) {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  return mesh(parent, mat, new THREE.TubeGeometry(curve, steps, r, 8));
}

function ring(parent: Group, mat: Mat, p: Vec3, r: number, wire: number, axis: 'x' | 'y' | 'z' = 'y') {
  const part = mesh(parent, mat, new THREE.TorusGeometry(r, wire, 8, r > 0.8 ? 64 : 24), p);
  if (axis === 'x') part.rotateY(Math.PI / 2);
  if (axis === 'y') part.rotateX(Math.PI / 2);
  return part;
}

// Rebuild highlights across a deformed surface's UV seam, including the
// duplicate vertices that meet at each pole but have separate UVs.
function radialNormals(g: THREE.BufferGeometry, segments: number, lathe = false) {
  g.computeVertexNormals();
  const normals = g.getAttribute('normal');
  const pos = g.getAttribute('position');
  const rings = pos.count / (segments + 1);
  const sum = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const stride = lathe ? rings : 1;
  for (let i = 0; i < rings; i++) {
    const first = lathe ? i : i * (segments + 1);
    const pole =
      sum.fromBufferAttribute(pos, first).distanceToSquared(tmp.fromBufferAttribute(pos, first + stride)) < 1e-14;
    const step = pole ? 1 : segments;
    sum.setScalar(0);
    for (let j = 0; j <= segments; j += step) sum.add(tmp.fromBufferAttribute(normals, first + j * stride));
    sum.normalize();
    for (let j = 0; j <= segments; j += step) normals.setXYZ(first + j * stride, sum.x, sum.y, sum.z);
  }
}

// Radial fluting follows the profile itself, so even shallow chasing catches the light.
function turned(parent: Group, mat: Mat, p: Vec3, profile: Profile, segments = 48, flutes = 0) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  if (flutes) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      const swell = 1 + fluteDepth * Math.cos(flutes * Math.atan2(x, z));
      pos.setXYZ(i, x * swell, pos.getY(i), z * swell);
    }
    radialNormals(g, segments, true);
  }
  return mesh(parent, mat, g, p);
}

function around(parent: Group, count: number, make: (node: Group, i: number) => void) {
  for (let i = 0; i < count; i++) {
    const node = at(parent, origin);
    node.rotation.y = (tau * i) / count;
    make(node, i);
  }
}

// Copies of a batch for a distance: corners within each cell (in amos) merge.
// Keep a copy only when it saves at least a third of the previous one.
function coarser(full: THREE.Mesh) {
  const list: { copy: THREE.Mesh; error: number }[] = [];
  let last = full.geometry.index!.count;
  for (const cell of [0.012, 0.03, 0.07, 0.15, 0.32]) {
    if (last < 2400) break;
    const geometry = simplifyGeometry(full.geometry, cell);
    if (geometry.index!.count > last * 0.66) continue;
    last = geometry.index!.count;
    const copy = full.clone();
    copy.geometry = geometry;
    list.push({ copy, error: cell * 0.6 * AMAH });
  }
  return list;
}

// Bake small fittings into material batches within each landmark, retaining
// independent frustum culling between rooms. Each part owns its geometry.
function batch(section: Group) {
  const bins = new Map<Mat, THREE.BufferGeometry[]>();
  section.updateMatrixWorld(true);
  const inverse = section.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  section.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = part.geometry;
    g.applyMatrix4(matrix.multiplyMatrices(inverse, part.matrixWorld));
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    if (!bins.has(part.material)) bins.set(part.material, []);
    bins.get(part.material)!.push(g);
  });
  section.clear();
  for (const [mat, parts] of bins) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    const full = mesh(section, mat, geometry);
    full.name = mat.name || section.name;
    const coarse = mat instanceof THREE.MeshStandardMaterial && !mat.transparent ? coarser(full) : [];
    if (coarse.length) section.add(detailLevels([full, ...coarse.map((c) => c.copy)], [0, ...coarse.map((c) => c.error)]));
  }
}

interface Workshop {
  m: MaterialLibrary;
  /** A landmark of its own, linked to a Torah source entry. `batch` keeps the group and merges what is inside. */
  section: (name: string, source: string, p?: Vec3) => Group;
  animate: (effect: { update(elapsed: number): void }) => void;
  effect: (effect: AnimatedEffect, p: Vec3, range: number) => void;
}

// A rectangular moulding with open centre.
function frame(g: Group, m: Mat, y: number, w: number, d: number, h: number, t: number) {
  for (const s of sides) {
    box(g, m, [(s * (w - t)) / 2, y, 0], [t, h, d], t / 5);
    box(g, m, [0, y, (s * (d - t)) / 2], [w - 2 * t, h, t], t / 5);
  }
}

function crown(g: Group, gold: Mat, y: number, w: number, d: number, h: number) {
  frame(g, gold, y + h * 0.2, w, d, h * 0.4, h * 0.36);
  frame(g, gold, y + h * 0.56, w + 0.022, d + 0.022, h * 0.32, h * 0.48);
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const count = Math.round(span / (h * 1.15));
      for (let i = 0; i < count; i++) {
        const u = span * ((i + 0.5) / count - 0.5);
        const p: Vec3 = across ? [u, y + h * 0.73, s * (d / 2 - 0.01)] : [s * (w / 2 - 0.01), y + h * 0.73, u];
        oval(g, gold, p, [h * 0.29, h * 0.27, h * 0.29], 8);
      }
    }
  }
}

function panels(g: Group, gold: Mat, w: number, h: number, d: number) {
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const face = at(g, across ? [0, h / 2, (s * d) / 2] : [(s * w) / 2, h / 2, 0]);
      face.rotation.y = across ? (s === 1 ? 0 : Math.PI) : (s * Math.PI) / 2;
      const count = Math.max(1, Math.round(span / 0.84));
      const width = (span - 0.1) / count;
      for (let j = 0; j < count; j++) {
        const field = at(face, [(j - (count - 1) / 2) * width, 0, 0]);
        box(field, gold, origin, [width - 0.036, h - 0.26, 0.053], 0.024);
        box(field, gold, [0, 0, 0.022], [width - 0.104, h - 0.34, 0.038], 0.018);
        const r = width * 0.23;
        ring(field, gold, [0, 0, 0.044], r, 0.012, 'z');
        const rosette = at(field, [0, 0, 0.045]);
        rosette.rotation.x = Math.PI / 2;
        around(rosette, 8, (petal) => {
          oval(petal, gold, [0, 0, r * 0.47], [r * 0.16, 0.022, r * 0.44], 8);
        });
        for (const k of sides) {
          const sprig = at(field, [0, k * (r + 0.024), 0.044]);
          sprig.rotation.z = k === 1 ? 0 : Math.PI;
          const l = h / 2 - 0.25 - r;
          tube(
            sprig,
            gold,
            [
              [0, 0, 0],
              [0, l * 0.5, 0],
              [0, l, 0],
            ],
            0.007,
            6,
          );
          for (const j of sides)
            for (let i = 0; i < 3; i++) {
              oval(
                sprig,
                gold,
                [j * r * (0.44 - 0.09 * i), l * (0.23 + i * 0.26), 0],
                [0.027, 0.12 * l + 0.03, 0.013],
                8,
              ).rotateZ(-j * 0.75);
            }
        }
        oval(field, gold, [0, 0, 0.06], [0.045, 0.045, 0.018]);
      }
    }
  }
}

function poles(g: Group, gold: Mat, x: number, y: number, z: number, length: number, radius: number, offset = 0) {
  for (const s of sides) {
    rod(g, gold, [offset - length / 2, y, s * z], [offset + length / 2, y, s * z], radius, radius, 24);
    for (const end of sides) {
      ring(g, gold, [end * x, y, s * z], radius * 1.48, radius * 0.39, 'x');
      oval(g, gold, [end * x, y, s * (z - radius * 1.65)], [radius * 1.2, radius * 1.4, radius]);
      ring(g, gold, [offset + end * (length / 2 - radius), y, s * z], radius, radius * 0.22, 'x');
    }
  }
}

// Taper a curved pinion from its shoulder to the quill tip. The broad axis
// lies in the wing plane and a raised rachis runs down the exposed face.
function feather(g: Group, gold: Mat, a: Vec3, b: Vec3, width: number, normal: Vec3) {
  const delta = vec(b).sub(vec(a));
  const side = delta.clone().cross(vec(normal)).normalize();
  const face = side.clone().cross(delta).normalize();
  const geo = new THREE.SphereGeometry(1, 8, 8);
  const pos = geo.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const f = (pos.getY(i) + 1) * 0.5;
    p.set(...a)
      .addScaledVector(delta, f)
      .addScaledVector(side, width * pos.getX(i) * (1.3 - 0.7 * f))
      .addScaledVector(face, width * (pos.getZ(i) * 0.32 + Math.sin(f * Math.PI) * 0.58));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  radialNormals(geo, 8);
  mesh(g, gold, geo);
  const spine = [0.06, 0.46, 0.94].map((f) =>
    vec(a)
      .addScaledVector(delta, f)
      .addScaledVector(face, width * 0.87 * Math.sin(Math.PI * f))
      .toArray(),
  );
  tube(g, gold, spine, width * 0.045, 7);
}

// Both sizes use the same carved figure in unit height, facing local +Z.
function figure(g: Group, gold: Mat, height: number, yaw: number, bow: number) {
  const body = at(g, origin);
  body.scale.setScalar(height);
  body.rotation.y = yaw;
  for (const s of sides) {
    oval(body, gold, [s * 0.053, 0.026, 0.022], [0.048, 0.026, 0.085]);
    rod(body, gold, [s * 0.052, 0.034, 0], [s * 0.047, 0.32, 0], 0.036, 0.043);
  }
  turned(
    body,
    gold,
    origin,
    [
      [0, 0.094],
      [0.126, 0.094],
      [0.132, 0.104],
      [0.12, 0.14],
      [0.092, 0.39],
      [0.084, 0.49],
      [0.116, 0.652],
      [0.109, 0.715],
      [0.051, 0.754],
      [0, 0.754],
    ],
    64,
    16,
  ).scale.z = 0.76;
  for (const y of [0.47, 0.49, 0.505, 0.722])
    ring(body, gold, [0, y, 0], y > 0.7 ? 0.103 : 0.09, 0.007).scale.y = 0.77;
  rod(body, gold, [0, 0.71, 0], [0, 0.84, 0], 0.05);
  for (const s of sides) {
    const elbow: Vec3 = [s * 0.128, 0.543, 0.064];
    oval(body, gold, [s * 0.11, 0.674, 0], [0.054, 0.064, 0.061]);
    rod(body, gold, [s * 0.114, 0.673, 0], elbow, 0.048, 0.034);
    oval(body, gold, elbow, [0.035, 0.035, 0.035]);
    rod(body, gold, elbow, [s * 0.028, 0.607, 0.116], 0.034, 0.021);
    oval(body, gold, [s * 0.019, 0.619, 0.116], [0.019, 0.04, 0.021]).rotateZ(s * 0.45);
    for (let i = 0; i < 4; i++) {
      const z = 0.105 + i * 0.008;
      rod(body, gold, [s * 0.017, 0.627, z], [s * 0.005, 0.659 - i * 0.003, z], 0.005, 0.003, 8);
    }
    tube(
      body,
      gold,
      [
        [s * 0.084, 0.718, 0.055],
        [s * 0.044, 0.677, 0.084],
        [0, 0.669, 0.089],
      ],
      0.006,
      10,
    );
    for (let i = 0; i < 4; i++) {
      const x = s * (0.011 + i * 0.021);
      const z = Math.sqrt(0.0081 - x * x) * 0.79;
      tube(
        body,
        gold,
        [
          [x, 0.49, z],
          [x * 1.16, 0.37, z * 1.12],
          [x * 1.35, 0.25, z * 1.31],
          [x * 1.45, 0.108, z * 1.45],
        ],
        0.004,
        10,
      );
    }
  }
  const head = at(body, [0, 0.864, 0.01]);
  head.rotation.x = bow;
  oval(head, gold, origin, [0.102, 0.125, 0.107], 28);
  oval(head, gold, [0, -0.048, 0.04], [0.081, 0.078, 0.075], 20);
  oval(head, gold, [0, -0.034, 0.107], [0.014, 0.032, 0.019]);
  oval(head, gold, [0, -0.051, 0.113], [0.02, 0.011, 0.013]);
  tube(
    head,
    gold,
    [
      [-0.024, -0.075, 0.104],
      [0, -0.072, 0.11],
      [0.024, -0.075, 0.104],
    ],
    0.003,
    8,
  );
  for (const s of sides) {
    oval(head, gold, [s * 0.101, -0.013, 0], [0.017, 0.031, 0.019]);
    oval(head, gold, [s * 0.041, -0.01, 0.09], [0.026, 0.013, 0.012]).rotateY(s * 0.38);
    tube(
      head,
      gold,
      [
        [s * 0.017, -0.015, 0.105],
        [s * 0.04, -0.022, 0.101],
        [s * 0.064, -0.012, 0.083],
      ],
      0.004,
      8,
    );
    tube(
      head,
      gold,
      [
        [s * 0.015, 0.008, 0.103],
        [s * 0.041, 0.014, 0.1],
        [s * 0.072, 0.003, 0.075],
      ],
      0.005,
      8,
    );
  }
  oval(head, gold, [0, 0.041, -0.016], [0.109, 0.095, 0.111], 20);
  around(head, 18, (lock) => {
    const y = 0.008 + 0.057 * Math.cos(lock.rotation.y) + 0.009 * Math.cos(4 * lock.rotation.y);
    oval(lock, gold, [0, y, 0.096], [0.024, 0.036, 0.024]).rotateZ(0.32);
    oval(lock, gold, [0, 0.08, 0.071], [0.025, 0.04, 0.027]).rotateZ(0.61);
    tube(
      lock,
      gold,
      [
        [-0.019, y + 0.012, 0.108],
        [0, y - 0.018, 0.117],
        [0.015, y - 0.006, 0.11],
        [0.002, y, 0.12],
      ],
      0.005,
      10,
    );
  });
}

function cheruvim({ m, section }: Workshop) {
  const gold = m.pureGold;
  for (const c of ARON.cheruvim) {
    const g = section('Kapores cheruv', 'aron_habris', c.position);
    const s = -Math.sign(c.position[2]);
    figure(g, gold, c.size[1], s > 0 ? 0 : Math.PI, 0.55);
    for (const k of sides) {
      tube(
        g,
        gold,
        [
          [k * 0.12, 1, -s * 0.06],
          [k * 0.27, 1.42, -s * 0.185],
          [k * 0.27, 1.67, s * 0.22],
          [k * 0.19, 1.68, s * 0.88],
        ],
        0.035,
      );
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 11; i++) {
          const f = i / 10;
          feather(
            g,
            gold,
            [k * (0.14 + 0.115 * f), 1 + f * 0.56, -s * (0.06 + 0.14 * Math.sin(f * Math.PI))],
            [
              k * (0.313 - 0.12 * f + row * 0.018),
              1.16 + 0.53 * Math.sin(f * 1.65) - row * 0.014,
              s * (-0.251 + 1.144 * f * f) * (1 - row * 0.19),
            ],
            0.073 - row * 0.009,
            [k, 0, 0],
          );
        }
      }
    }
  }
  for (const c of ARON.solomonCheruvim) {
    const g = section('Olivewood cheruv', 'solomon_cheruvim', c.position);
    figure(g, gold, c.size[1], Math.PI / 2, 0);
    for (const target of c.wingTips) {
      const [dx, dy, dz] = vec(target).sub(vec(c.position)).toArray();
      const s = Math.sign(dz);
      tube(
        g,
        gold,
        [
          [0, 6.7, s * 0.78],
          [0.3, 8.32, s * 1.8],
          [1.19, 8.26, s * 3.6],
          [dx - 0.09, dy, s * (c.wingLength - 0.09)],
        ],
        0.09,
        30,
      );
      for (let i = 0; i < 12; i++) {
        const f = i / 11;
        feather(
          g,
          gold,
          [0.26, 7.1 + f * 1.03, s * (1 + f * 0.48)],
          [dx * (0.23 + 0.69 * f), 7.23 + 0.99 * f + 0.58 * Math.sin(f * Math.PI), s * (1.3 + 3.36 * f)],
          0.28,
          [1, 0, 0],
        );
      }
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 18; i++) {
          const f = i / 17;
          const reach = (0.25 + 0.75 * f) * (1 - layer * 0.18);
          feather(
            g,
            gold,
            [0.22 * f + 0.06 * layer, 6.45 + 1.72 * f, s * (0.66 + 1.12 * f)],
            [
              dx * reach + 0.16 * layer,
              dy - 3.45 * (1 - f) + Math.sin(f * Math.PI) * 1.23 + layer * 0.51 * (1 - f),
              dz * reach,
            ],
            0.32 - layer * 0.05,
            [1, 0, 0],
          );
        }
      }
    }
  }
}

function ark(w: Workshop) {
  const { m, section } = w;
  const gold = m.pureGold;
  const g = section('Aron HaBris', 'aron_habris', ARON.position);
  const [x, y, z] = ARON.size;
  const acacia = m.lebanonCedar.clone();
  acacia.name = 'Acacia core';
  acacia.color.set(COLORS.acacia);
  box(g, gold, [0, 0.06, 0], [x, 0.12, z], 0.018);
  for (const [i, mat] of [gold, acacia, gold].entries()) {
    frame(g, mat, mid(0.12, y), x - i * 0.032, z - i * 0.032, y - 0.12, 0.016);
  }
  panels(g, gold, x, y, z);
  poles(
    g,
    gold,
    0.61,
    ARON.poles[0].position[1] - ARON.position[1] + 0.05,
    Math.abs(ARON.poles[0].position[2]),
    ARON.poles[0].size[0],
    0.05,
    ARON.poles[0].position[0] - ARON.position[0],
  );
  crown(g, gold, y - 0.06, x + 0.09, z + 0.09, 0.108);
  const lid = section('Kapores', 'aron_habris', ARON.kapores.position);
  box(lid, gold, [0, hand / 2, 0], ARON.kapores.size, 0.026);
  frame(lid, gold, 0.11, x + 0.012, z + 0.012, 0.025, 0.018);
  cheruvim(w);

  // The chosen inside-scroll reading places the ledge beside the Luchos.
  const contents = section('Luchos and Sefer Torah', 'aron_habris');
  for (const tablet of ARON.luchos) {
    const [a, b, c] = tablet.position;
    box(contents, m.jerusalemLimestone, [a, b + tablet.size[1] / 2, c], tablet.size, 0.014);
  }
  const scroll = at(contents, ARON.seferTorah.position);
  box(scroll, gold, [0, 0.012, 0], [0.3, 0.024, 1.17], 0.006);
  const vellum = finish(0xffe9bf);
  box(scroll, vellum, [0, 0.114, 0], [0.16, 0.008, 0.87]);
  for (const s of sides) {
    const a = s * 0.073;
    rod(scroll, acacia, [a, 0.11, -0.575], [a, 0.11, 0.575], 0.018);
    rod(scroll, vellum, [a, 0.11, -0.432], [a, 0.11, 0.432], 0.069, 0.069, 32);
    for (const k of sides) {
      rod(scroll, gold, [a, 0.11, k * 0.433], [a, 0.11, k * 0.46], 0.076, 0.076, 24);
      oval(scroll, gold, [a, 0.11, k * 0.55], [0.032, 0.032, 0.025]);
    }
  }
  const jar = section('Tzintzenes HaMan', 'aron_habris', ARON.tzintzenesHaMan.position);
  turned(
    jar,
    gold,
    origin,
    [
      [0, 0],
      [0.21, 0],
      [0.23, 0.045],
      [0.16, 0.106],
      [0.26, 0.21],
      [0.285, 0.41],
      [0.26, 0.55],
      [0.151, 0.68],
      [0.17, 0.74],
      [0.19, 0.78],
      [0, 0.78],
    ],
    72,
    16,
  );
  turned(
    jar,
    gold,
    [0, 0.78, 0],
    [
      [0, 0],
      [0.208, 0],
      [0.2, 0.032],
      [0.1, 0.102],
      [0.04, 0.11],
      [0.05, 0.15],
      [0, 0.17],
    ],
  );
  for (const s of sides) ring(jar, gold, [s * 0.241, 0.59, 0], 0.089, 0.014, 'z');
  const staff = section('Mateh Aharon', 'aron_habris', ARON.matehAharon.position);
  const wood = finish(COLORS.olivewood),
    pink = finish(0xffd9d4);
  tube(
    staff,
    wood,
    [
      [-1.7, 0.05, 0],
      [-0.38, 0.05, -0.036],
      [0.8, 0.06, 0],
      [1.68, 0.085, 0.022],
    ],
    0.049,
  );
  for (let i = 0; i < 6; i++) {
    const a = 0.22 + i * 0.235,
      b = sides[i % 2] * 0.15;
    const sprig = at(staff, [a, 0.06, 0]);
    tube(sprig, wood, [origin, [0.09, 0.05, b * 0.42], [0.23, 0.136, b]], 0.011, 8);
    oval(sprig, wood, [0.129, 0.056, b * 0.64], [0.036, 0.072, 0.031]).rotateZ(-0.42);
    const bloom = at(sprig, [0.23, 0.136, b]);
    around(bloom, 5, (petal) => oval(petal, pink, [0, 0, 0.046], [0.034, 0.015, 0.051]).rotateX(-0.4));
    oval(bloom, gold, origin, [0.022, 0.023, 0.022]);
  }
}

function scoop(g: Group, gold: Mat, length: number, width: number) {
  const l = length * 0.44;
  box(g, gold, [0, 0.012, (l - length) / 2], [width, 0.024, l], 0.009);
  for (const s of sides) box(g, gold, [s * (width / 2 - 0.008), 0.044, (l - length) / 2], [0.016, 0.088, l], 0.006);
  box(g, gold, [0, 0.044, l - length / 2], [width, 0.088, 0.018], 0.005);
  rod(g, gold, [0, 0.044, l - length / 2], [0, 0.044, length / 2], 0.021, 0.016);
  ring(g, gold, [0, 0.044, length / 2 - 0.022], 0.024, 0.008);
}

function menorah({ m, section, effect }: Workshop) {
  const gold = m.pureGold;
  const g = section('Menorah', 'menorah', MENORAH.position);
  const base = 3 * hand;
  around(g, 3, (leg) => {
    tube(
      leg,
      gold,
      [
        [0, 0.285, 0],
        [0, 0.22, 0.185],
        [0, 0.081, 0.27],
        [0, 0.062, 0.32],
      ],
      0.061,
    );
    oval(leg, gold, [0, 0.068, 0.316], [0.085, 0.062, 0.071]);
    for (const i of [-1, 0, 1]) oval(leg, gold, [0.043 * i, 0.032, 0.361], [0.026, 0.032, 0.038]);
  });
  turned(
    g,
    gold,
    origin,
    [
      [0, 0.14],
      [0.175, 0.164],
      [0.24, 0.223],
      [0.25, 0.252],
      [0.178, 0.31],
      [0.092, 0.363],
      [0.064, 0.45],
      [0.049, base],
      [0, base],
    ],
    72,
    12,
  );
  rod(g, gold, [0, base, 0], [0, MENORAH.height, 0], 0.043, 0.033, 28);
  const stems = section('Straight branches', 'menorah');
  for (const arm of MENORAH.branches) {
    const stem = rod(stems, gold, arm.start, arm.end, 0.033, 0.026, 24);
    // Cut the diagonal's top end level with its lamp seat.
    const pos = stem.geometry.getAttribute('position');
    const angle = Math.atan2(arm.end[2] - arm.start[2], arm.end[1] - arm.start[1]);
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setY(i, pos.getY(i) + pos.getZ(i) * Math.tan(angle));
    }
    stem.geometry.computeVertexNormals();
  }
  // The three rings of six cup positions are in branch order. The central
  // ornaments precede them. Incline each fitting along its own straight stem.
  function socket(group: Group, p: Vec3, i: number) {
    const seat = at(group, p);
    if (i >= 0) {
      const arm = MENORAH.branches[i % MENORAH.branches.length];
      seat.quaternion.setFromUnitVectors(up, vec(arm.end).sub(vec(arm.start)).normalize());
    }
    return seat;
  }
  const cups = section('Gevi’im', 'menorah');
  MENORAH.goblets.forEach((p, i) => {
    const cup = socket(cups, p, i - 4);
    if (!i) cup.scale.y = 0.53;
    turned(
      cup,
      gold,
      origin,
      [
        [0.028, -0.046],
        [0.078, -0.046],
        [0.082, -0.037],
        [0.078, -0.03],
        [0.061, -0.009],
        [0.047, 0.025],
        [0.04, 0.048],
        [0.025, 0.048],
      ],
      48,
      12,
    );
  });
  const knobs = section('Kaftorim', 'menorah');
  MENORAH.knops.forEach((p, i) => {
    const knob = socket(knobs, p, i - 5);
    const r = i < 5 ? 0.082 : 0.062;
    if (!i) knob.scale.y = 0.39;
    oval(knob, gold, origin, [r, r, r], 24);
    ring(knob, gold, origin, r, 0.005);
  });
  const flowers = section('Perachim', 'menorah');
  MENORAH.flowers.forEach((p, i) => {
    const calyx = socket(flowers, p, i - 3);
    if (i === 0) calyx.scale.setScalar(1.54);
    if (i === 1) calyx.scale.y = 0.4;
    turned(
      calyx,
      gold,
      origin,
      [
        [0.031, -0.054],
        [0.056, -0.025],
        [0.065, 0.014],
        [0.032, 0.032],
      ],
      24,
    );
    around(calyx, 6, (petal) => {
      oval(petal, gold, [0, 0.006, 0.059], [0.029, 0.066, 0.014]).rotateX(0.62);
      oval(petal, gold, [0, 0.057, 0.093], [0.02, 0.031, 0.01]).rotateX(1.16);
    });
    // Fit the tilted petals under the horizontal seat without moving their centres.
    if (i >= 2) {
      const reach = new THREE.Box3().setFromObject(calyx, true).max.y - p[1];
      const clearance = MENORAH.position[1] + MENORAH.height - p[1];
      calyx.scale.setScalar(Math.min(1, clearance / reach));
    }
  });
  const oil = new THREE.MeshPhysicalMaterial({
    color: 0xffb329,
    transparent: true,
    opacity: 0.81,
    roughness: 0.085,
    clearcoat: 1,
    ior: 1.47,
  });
  const wick = finish(0x31201a);
  MENORAH.lamps.forEach((p, i) => {
    const lamp = section('Ner ' + (i + 1), 'menorah', p);
    const dz = Math.sign(3 - i),
      dx = dz ? 0 : -1;
    lamp.rotation.y = Math.atan2(dx, dz);
    turned(
      lamp,
      gold,
      origin,
      [
        [0, -0.022],
        [0.073, -0.022],
        [0.082, 0],
        [0.082, 0.019],
        [0.128, 0.046],
        [0.149, 0.096],
        [0.15, 0.123],
        [0.139, 0.124],
        [0.131, 0.077],
        [0.083, 0.041],
        [0, 0.041],
      ],
      56,
    );
    ring(lamp, gold, [0, 0.119, 0], 0.147, 0.009);
    oval(lamp, oil, [0, 0.103, 0], [0.138, 0.012, 0.138], 24);
    for (const s of sides)
      tube(
        lamp,
        gold,
        [
          [s * 0.063, 0.08, 0.105],
          [s * 0.042, 0.109, 0.158],
          [s * 0.015, 0.14, 0.186],
        ],
        0.018,
        10,
      );
    tube(
      lamp,
      wick,
      [
        [0, 0.109, 0.06],
        [0, 0.138, 0.14],
        [0, 0.178, 0.18],
      ],
      0.011,
      10,
    );
    const flame = createMenorahFlame(0.86, { seed: i + 1, light: true, lean: [dx * 0.12, dz * 0.12] });
    effect(flame, [p[0] + dx * 0.18, p[1] + 0.178, p[2] + dz * 0.18], 3.4);
  });

  const stairs = section('Even HaMa’alos', 'menorah');
  MENORAH.evenHamaalos.forEach((step) => slab(stairs, m.avneiShish, step, 0.014));
  const tongs = at(stairs, MENORAH.tongs.position);
  for (const s of sides) {
    tube(
      tongs,
      gold,
      [
        [s * 0.058, 0.02, -0.32],
        [s * 0.04, 0.03, -0.25],
        [0, 0.04, -0.04],
        [-s * 0.036, 0.033, 0.23],
      ],
      0.011,
    );
    ring(tongs, gold, [-s * 0.036, 0.033, 0.273], 0.032, 0.008);
  }
  rod(tongs, gold, [0, 0.018, -0.04], [0, 0.064, -0.04], 0.017);
  scoop(at(stairs, MENORAH.scoop.position), gold, 0.55, 0.22);
  const kuz = at(stairs, [-97.25, 9.9, 6.69]);
  turned(
    kuz,
    gold,
    origin,
    [
      [0, 0],
      [0.11, 0],
      [0.12, 0.025],
      [0.155, 0.17],
      [0.145, 0.241],
      [0.063, 0.322],
      [0.062, 0.42],
      [0.092, 0.443],
      [0.082, 0.46],
      [0.052, 0.435],
      [0.046, 0.32],
      [0, 0.317],
    ],
    56,
    8,
  );
  tube(
    kuz,
    gold,
    [
      [0, 0.36, -0.05],
      [0, 0.38, -0.15],
      [0, 0.27, -0.203],
      [0, 0.16, -0.14],
    ],
    0.018,
  );
  tube(
    kuz,
    gold,
    [
      [0, 0.19, 0.124],
      [0, 0.232, 0.181],
      [0, 0.379, 0.24],
    ],
    0.035,
  );
}

function table(parent: Group, mat: Mat, item: Item, turnedLegs: boolean, drain = false) {
  const g = at(parent, item.position);
  const [w, h, d] = item.size;
  const top = drain ? h - 0.045 : h;
  box(g, mat, [0, top - 0.081, 0], [w, 0.162, d], 0.023);
  frame(g, mat, top - 0.16 - hand / 2, w - 0.086, d - 0.086, hand, 0.072);
  if (drain) {
    box(g, mat, [0, h - 0.028, -d / 2 + 0.04], [w - 0.16, 0.056, 0.07], 0.016);
    for (const s of sides) {
      box(g, mat, [s * (w / 2 - 0.043), h - 0.028, 0], [0.074, 0.056, d], 0.016);
      box(g, mat, [s * w * 0.251, h - 0.028, d / 2 - 0.04], [w / 2 - 0.165, 0.056, 0.07], 0.016);
    }
  }
  for (const i of sides)
    for (const j of sides) {
      const foot: Vec3 = [i * (w / 2 - 0.132), 0, j * (d / 2 - 0.132)];
      if (turnedLegs) {
        turned(
          g,
          mat,
          foot,
          [
            [0, 0],
            [0.102, 0],
            [0.11, 0.046],
            [0.067, 0.105],
            [0.085, 0.153],
            [0.063, 0.232],
            [0.052, h - 0.54],
            [0.081, h - 0.48],
            [0.088, h - 0.42],
            [0.067, h - 0.36],
            [0.103, h - 0.31],
            [0.1, top - 0.16],
            [0, top - 0.16],
          ],
          24,
        );
      } else {
        box(g, mat, [foot[0], (top - 0.16) / 2, foot[2]], [0.229, top - 0.16, 0.229], 0.018);
        box(g, mat, [foot[0], 0.058, foot[2]], [0.26, 0.116, 0.26], 0.012);
      }
    }
  return g;
}

// The broad browning is vertex colour. Add fine blisters and darker pits in
// a repeatable tile so that the cut edges hold up in the close pass.
function crustMaterial() {
  const n = 128;
  const rng = seededRandom(467);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x * tau) / n,
        v = (y * tau) / n;
      const grain = Math.sin(7 * u + 1.8 * Math.cos(5 * v)) * Math.cos(11 * v + 1.4 * Math.sin(4 * u));
      const pit = rng() < 0.049 ? rng() * 0.47 : 0;
      const toast = 0.13 + 0.105 * grain + 0.1 * (rng() - 0.5) + pit;
      data.set([255 - 67 * toast, 255 - 186 * toast, 255 - 237 * toast, 255], 4 * (x + y * n));
    }
  const crust = new THREE.DataTexture(data, n, n);
  crust.wrapS = crust.wrapT = THREE.RepeatWrapping;
  crust.minFilter = THREE.LinearMipmapLinearFilter;
  crust.magFilter = THREE.LinearFilter;
  crust.generateMipmaps = true;
  crust.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: 'Baked crust',
    color: COLORS.bread,
    roughness: 0.75,
    vertexColors: true,
    map: crust,
    bumpMap: crust,
    bumpScale: 0.0014,
  });
}

function showbread({ m, section }: Workshop) {
  const gold = m.pureGold;
  const g = table(section('Shulchan', 'shulchan'), gold, SHULCHAN, true);
  const [w, h, d] = SHULCHAN.size;
  crown(g, gold, h - 0.086, w + 0.055, d + 0.055, 0.083);
  poles(g, gold, 0.864, h - 0.22, 0.574, 3.5, 0.043);
  const stands = section('Senifim', 'shulchan');
  for (const { position, size } of SHULCHAN.senifim) {
    const stand = at(stands, position);
    rod(stand, gold, [0, -0.11, 0], [0, size[1], 0], size[0] / 2);
    const s = Math.sign(position[2] - SHULCHAN.position[2]);
    for (let i = 0; i < 5; i++) {
      const y = 1 / 3 + i * 0.4;
      const spread = i === 4 ? 0.14 : 0.28;
      for (const k of sides)
        tube(
          stand,
          gold,
          [
            [0, y - 0.19, 0],
            [k * spread * 0.62, y - 0.13, 0],
            [k * spread, y - 0.018, 0],
            [k * spread, y + 0.016, -s * 0.058],
          ],
          0.018,
          10,
        );
      rod(stand, gold, [-spread, y, 0], [spread, y, 0], 0.017);
    }
    oval(stand, gold, [0, size[1] - 0.04, 0], [0.052, 0.04, 0.052]);
  }
  const tubes = section('Kanim', 'shulchan');
  for (const { position, size } of SHULCHAN.kanim) {
    const [x, y, z] = position;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.03, Math.PI, tau, false);
    shape.absarc(0, 0, 0.023, tau, Math.PI, true);
    shape.closePath();
    const channel = new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: false, curveSegments: 8 });
    channel.scale(1, size[1] / 0.03, 1);
    mesh(tubes, gold, channel, [x, y + size[1], z - size[2] / 2]);
  }
  const bread = crustMaterial();
  const rng = seededRandom(183);
  const loaves = section('Lechem HaPanim', 'shulchan');
  for (const { position, size } of SHULCHAN.loaves) {
    const [width, height, depth] = size;
    const b = depth / 2 - 0.016,
      t = height - 0.032;
    const shape = new THREE.Shape();
    shape.moveTo(-b, t);
    shape.lineTo(-b, 0.082).quadraticCurveTo(-b, 0, -b + 0.098, 0);
    shape.lineTo(b - 0.098, 0).quadraticCurveTo(b, 0, b, 0.082);
    shape
      .lineTo(b, t)
      .lineTo(b - 0.066, t)
      .lineTo(b - 0.073, 0.156);
    shape.quadraticCurveTo(b - 0.081, 0.074, b - 0.19, 0.074).lineTo(-b + 0.19, 0.074);
    shape
      .quadraticCurveTo(-b + 0.081, 0.074, -b + 0.073, 0.156)
      .lineTo(-b + 0.066, t)
      .closePath();
    const loaf = new THREE.ExtrudeGeometry(shape, {
      depth: width - 0.032,
      steps: 12,
      curveSegments: 8,
      bevelSegments: 3,
      bevelThickness: 0.016,
      bevelSize: 0.016,
    });
    loaf.translate(0, 0.016, -width / 2 + 0.016).rotateY(Math.PI / 2);
    const pos = loaf.getAttribute('position');
    const uv = loaf.getAttribute('uv');
    const colors = [];
    const seed = rng() * tau;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const fleck = Math.sin(27 * x + seed) * Math.cos(31 * z + 17 * y) + 0.36 * Math.cos(81 * x - 57 * z + seed);
      const crust = Math.min(1, y / height + 0.18 * fleck);
      uv.setXY(i, uv.getX(i) + seed, uv.getY(i) + seed * 0.39);
      pos.setY(i, y + 0.008 * fleck * Math.sin((Math.PI * y) / height));
      colors.push(1.12 - 0.32 * crust, 1.04 - 0.58 * crust, 0.9 - 0.55 * crust);
    }
    loaf.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    loaf.computeVertexNormals();
    mesh(loaves, bread, loaf, position);
  }
  const resin = finish(0xffefca, 0.49);
  const bowls = section('Bazichei Levonah', 'shulchan');
  for (const { position } of SHULCHAN.bazichim) {
    const cup = at(bowls, position);
    turned(cup, gold, origin, [
      [0, 0],
      [0.078, 0],
      [0.075, 0.023],
      [0.036, 0.045],
      [0.035, 0.089],
      [0.081, 0.14],
      [0.09, 0.235],
      [0.078, 0.25],
      [0.073, 0.216],
      [0, 0.19],
    ]);
    for (let i = 0; i < 36; i++) {
      const r = 0.068 * Math.sqrt(i / 36),
        a = 2.4 * i;
      oval(
        cup,
        resin,
        [r * Math.cos(a), 0.257 - r * 0.38 + rng() * 0.016, r * Math.sin(a)],
        [0.014, 0.017, 0.015],
        8,
      );
    }
  }
}

function incense({ m, section, effect, animate }: Workshop) {
  const gold = m.pureGold;
  const a = MIZBEACH_HAZAHAV;
  const [w, h, d] = a.size;
  const g = section('Mizbeach HaZahav', 'mizbeach_hazahav', a.position);
  box(g, gold, [0, (h - 0.055) / 2, 0], [w, h - 0.055, d], 0.021);
  panels(g, gold, w, h, d);
  for (const y of [0.054, 0.134, h - 0.145]) frame(g, gold, y, w + 0.064, d + 0.064, 0.079, 0.059);
  crown(g, gold, a.zerZahav.y - a.position[1] - 0.067, w + 0.025, d + 0.025, a.zerZahav.height);
  poles(g, gold, 0.379, 1.61, 0.586, 2.15, 0.044);
  const hearth = section('Karnos and hearth', 'mizbeach_hazahav');
  for (const p of a.horns) {
    const horn = at(hearth, p);
    const [x, y, z] = a.hornSize;
    box(horn, gold, [0, 0.014, 0], [x, 0.116, z], 0.017);
    turned(
      horn,
      gold,
      origin,
      [
        [0, 0.04],
        [0.077, 0.04],
        [0.062, 0.142],
        [0.078, y - 0.032],
        [0.075, y],
        [0.046, y],
        [0.043, y - 0.064],
        [0, y - 0.064],
      ],
      32,
      8,
    );
  }
  const coals = at(hearth, a.coals);
  frame(coals, gold, -0.024, 1, 1, 0.054, 0.092);
  turned(
    coals,
    gold,
    origin,
    [
      [0, -0.056],
      [0.37, -0.056],
      [0.41, 0],
      [0.39, 0.019],
      [0.361, -0.016],
      [0, -0.016],
    ],
    64,
  );
  const ember = new THREE.MeshStandardMaterial({ color: COLORS.coal, emissive: 0xff4400, emissiveIntensity: 1.7 });
  const coal = finish(0x361c1c);
  const rng = seededRandom(91);
  for (let i = 0; i < 64; i++) {
    const angle = 2.4 * i,
      r = Math.sqrt(i / 64) * 0.314;
    const stone = new THREE.DodecahedronGeometry(0.05 + 0.028 * rng());
    mesh(coals, rng() < 0.5 ? ember : coal, stone, [
      r * Math.cos(angle),
      0.099 + 0.04 * rng() - 0.22 * r,
      r * Math.sin(angle),
    ]).rotateY(angle);
  }
  const glow = new THREE.PointLight(0xff7939, 0.6, 1.8);
  // Keep the light outside static batching.
  const incenseFX = createKetoresIncenseSystem();
  // The factory includes a hemispherical coal bed at its local origin.
  // Seat that bed on the plate, leaving the wisps at the higher smoke datum.
  for (const child of incenseFX.object.children) {
    if (child instanceof THREE.Mesh && child.geometry instanceof THREE.SphereGeometry) {
      child.position.y = amah(a.coals[1] - a.smoke[1]);
    }
  }
  incenseFX.object.add(glow);
  glow.position.y = amah(0.19);
  animate({
    update(t) {
      glow.intensity = 0.58 + 0.11 * Math.sin(7 * t) + 0.038 * Math.sin(13.24 * t);
    },
  });
  effect(incenseFX, a.smoke, 0);
}

function kevesh({ m, section }: Workshop) {
  const g = section('Kevesh', 'kevesh');
  const lime = m.altarWhitewash;
  const { width, profile, foot, head } = KEVESH;
  // Extrude from east to west. The last course has a through-hole backed
  // by the main solid, leaving the Ravuvah open only toward the west.
  const cross = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  function extrude(x: number, depth: number) {
    const geo = new THREE.ExtrudeGeometry(cross, { depth, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2).translate(x, 0, 0);
    mesh(g, lime, mapped(geo, lime, origin));
  }
  extrude(width / 2, width - 0.48);
  const niche = new THREE.Path();
  niche.moveTo(23, 5.28).lineTo(25, 5.28).lineTo(25, 6.45).quadraticCurveTo(24, 7.02, 23, 6.45).closePath();
  cross.holes.push(niche);
  extrude(-width / 2 + 0.48, 0.48);
  box(g, m.avneiShish, [-7.83, 5.29, 24], [0.54, 0.064, 2.13], 0.018);
  for (const s of sides) {
    const x = s * (width / 2 - 0.072);
    const rise = head[1] - foot[1];
    const curb = box(
      g,
      lime,
      [x, mid(head[1], foot[1]) + 0.042, mid(head[2], foot[2])],
      [0.142, 0.094, Math.hypot(KEVESH.length, rise) - 0.032],
      0.014,
    );
    curb.rotateX(Math.atan2(rise, KEVESH.length));
  }
  for (const ramp of KEVESH.sideRamps) {
    const a = vec(ramp.foot),
      b = vec(ramp.head);
    const delta = b.clone().sub(a);
    const run = -delta.z;
    const branch = at(g, ramp.foot);
    const incline = new THREE.Shape();
    incline
      .moveTo(0, 0)
      .lineTo(run, delta.y)
      .lineTo(run, delta.y - 0.21)
      .lineTo(0, -0.21)
      .closePath();
    const geo = new THREE.ExtrudeGeometry(incline, { depth: ramp.width, bevelEnabled: false });
    // Shear across X so the entire landing, including its corners, ends
    // at the specified Z gap with no intrusion into the altar.
    geo.rotateY(Math.PI / 2).translate(-ramp.width / 2, 0, 0);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) - (delta.x * pos.getZ(i)) / run);
    geo.computeVertexNormals();
    mesh(branch, lime, mapped(geo, lime, origin));
    for (let i = 1; i <= 5; i++) {
      const f = i / 6,
        h = a.y + delta.y * f - foot[1] - 0.19;
      box(branch, lime, [delta.x * f, foot[1] + h / 2 - a.y, -run * f], [ramp.width * 0.76, h, 0.51], 0.022);
    }
  }
}

function exteriorAltar(w: Workshop) {
  const { m, section, effect } = w;
  const a = MIZBEACH_HAOLAH;
  const lime = m.altarWhitewash;
  const base = section('Yesod', 'mizbeach_haolah');
  // The south-west return contains both drains. Cut through the entire stone.
  for (const bounds of a.yesod.slice(0, -1)) slab(base, lime, bounds);
  const sw = a.yesod[a.yesod.length - 1];
  const drain = new THREE.Shape();
  drain
    .moveTo(sw.x[0], -sw.z[0])
    .lineTo(sw.x[1], -sw.z[0])
    .lineTo(sw.x[1], -sw.z[1])
    .lineTo(sw.x[0], -sw.z[1])
    .closePath();
  const shadow = finish(0x261f1c);
  for (const [x, y, z] of a.shitin) {
    const hole = new THREE.Path();
    hole.absarc(x, -z, 0.185, 0, tau, false);
    drain.holes.push(hole);
    rod(base, shadow, [x, y - 0.36, z], [x, y - 0.35, z], 0.185);
    ring(base, m.avneiShish, [x, y, z], 0.188, 0.033);
    for (let j = -2; j <= 2; j++) {
      const length = 2 * Math.sqrt(0.19 ** 2 - (j * 0.062) ** 2);
      box(base, m.avneiShish, [x, y - 0.009, z + j * 0.062], [length, 0.049, 0.03], 0.007);
    }
  }
  const block = new THREE.ExtrudeGeometry(drain, { depth: sw.y[1] - sw.y[0], bevelEnabled: false });
  block.rotateX(-Math.PI / 2).translate(0, sw.y[0], 0);
  mesh(base, lime, mapped(block, lime, origin));
  const tiers = section('Sovev and Makom HaMa’arachah', 'mizbeach_haolah');
  slab(tiers, lime, a.sovev, 0.029);
  slab(tiers, lime, a.top, 0.023);
  frame(
    tiers,
    m.chutHaSikra,
    a.chutHasikra.y,
    a.widths[1] + 0.022,
    a.widths[1] + 0.022,
    a.chutHasikra.height,
    0.018,
  );
  for (const { position, size } of a.karnos) {
    const horn = at(tiers, position);
    frame(horn, lime, size[1] / 2, size[0], size[2], size[1], 0.204);
    box(horn, lime, [0, 0.19, 0], [0.61, 0.38, 0.61]);
  }
  const ash = finish(COLORS.ash, 0.97);
  const mound = section('Tapuach', 'mizbeach_haolah', a.tapuach.position);
  const ashRadius = a.tapuach.size[0] / 2 / (1 + fluteDepth);
  turned(
    mound,
    ash,
    origin,
    [
      [0, 0],
      [ashRadius, 0],
      [2.24, 0.13],
      [1.64, 0.58],
      [0.63, 1.52],
      [0.31, 1.745],
      [0, a.tapuach.size[1]],
    ],
    72,
    9,
  );
  const rng = seededRandom(340);
  for (let i = 0; i < 143; i++) {
    const r = 2.32 * Math.sqrt(rng()),
      angle = i * 2.4;
    const y = Math.min(1.64, 1.8 * (1 - r / 2.44));
    mesh(mound, i % 7 ? ash : shadow, new THREE.DodecahedronGeometry(0.042 + rng() * 0.098), [
      r * Math.cos(angle),
      y,
      r * Math.sin(angle),
    ]).rotateX(angle);
  }
  a.maarachos.forEach(({ position, radius }, i) => {
    const fire = createAltarFireSystem(amah(radius), { smoke: i === 0, logs: true, light: true, seed: 81 + i });
    const pillar = fire.object.getObjectByName('altar-smoke-pillar');
    if (pillar) pillar.position.y = amah(a.smoke.origin[1] - position[1]);
    effect(fire, position, amah(radius * 6));
    // Fresh billets above the animated bed and four crossed layers of coals.
    const wood = section('Ma’arachah ' + (i + 1), 'mizbeach_haolah', position);
    for (const s of sides) {
      const z = s * radius * 0.32;
      rod(
        wood,
        m.lebanonCedar,
        [-0.67 * radius, 0.81 * radius, z],
        [0.71 * radius, 0.807 * radius, z],
        radius * 0.088,
        radius * 0.075,
        14,
      );
    }
  });
  kevesh(w);
}

function basin({ m, section, animate }: Workshop) {
  const bronze = m.corinthianBronze;
  const stand = section('Kano', 'kiyor', KIYOR.kano.position);
  turned(
    stand,
    bronze,
    origin,
    [
      [0, 0],
      [1.47, 0],
      [1.5, 0.08],
      [1.48, 0.16],
      [1.29, 0.23],
      [1.26, 0.3],
      [1.12, 0.33],
      [0.85, 0.42],
      [0.68, 0.55],
      [0.66, 0.63],
      [0.75, 0.76],
      [1.04, 0.86],
      [1.13, 0.98],
      [1.12, 1],
      [0, 1],
    ],
    96,
  );
  for (const [r, y] of [
    [1.32, 0.226],
    [1.13, 0.33],
    [0.69, 0.58],
    [0.92, 0.83],
  ])
    ring(stand, bronze, [0, y, 0], r, 0.043);
  const bowl = section('Kiyor', 'kiyor', KIYOR.position);
  turned(
    bowl,
    bronze,
    origin,
    [
      [0, 0],
      [1.01, 0],
      [1.21, 0.08],
      [1.42, 0.28],
      [1.61, 0.57],
      [1.76, 0.94],
      [1.82, 1.23],
      [1.855, 1.58],
      [1.92, 1.82],
      [1.997, 1.91],
      [1.98, 1.97],
      [1.912, 2],
      [1.86, 1.96],
      [1.81, 1.79],
      [1.72, 1.29],
      [1.64, 1],
      [1.48, 0.64],
      [1.22, 0.29],
      [0.96, 0.15],
      [0, 0.15],
    ],
    128,
  );
  for (const [r, y] of [
    [1.76, 0.95],
    [1.835, 1.31],
    [1.854, 1.55],
    [1.936, 1.85],
  ])
    ring(bowl, bronze, [0, y, 0], r, 0.033);
  around(bowl, 48, (rib) => {
    tube(
      rib,
      bronze,
      [
        [0, 0.054, 1.12],
        [0, 0.28, 1.417],
        [0, 0.61, 1.645],
        [0, 0.965, 1.748],
      ],
      0.033,
      12,
    );
    oval(rib, bronze, [0, 1.435, 1.845], [0.068, 0.108, 0.029]).rotateZ(0.51);
  });
  const pool = createPropheticWaterMaterial({
    mapping: 'world',
    scale: [3.2, 3.2],
    flow: [0.04, 0.06],
    clarity: 0.78,
  });
  const streams = createPropheticWaterMaterial({
    scale: [13, 2],
    flow: [0.87, 0],
    ripple: 0.23,
    foam: 0.22,
    clarity: 0.58,
  });
  animate(pool);
  animate(streams);
  mesh(bowl, pool, new THREE.CircleGeometry(1.813, 96).rotateX(-Math.PI / 2), [0, 1.756, 0]);
  turned(
    stand,
    m.avneiShish,
    origin,
    [
      [1.95, 0],
      [2.681, 0],
      [2.693, 0.154],
      [2.668, 0.186],
      [2.585, 0.188],
      [2.54, 0.07],
      [2.13, 0.07],
      [2.075, 0.174],
      [1.97, 0.174],
      [1.95, 0],
    ],
    96,
  );
  mesh(stand, pool, new THREE.RingGeometry(2.108, 2.575, 96).rotateX(-Math.PI / 2), [0, 0.124, 0]);
  const taps = section('Dadim', 'kiyor');
  for (const p of KIYOR.spigots) {
    const tap = at(taps, p);
    tap.rotation.y = Math.atan2(p[0] - KIYOR.position[0], p[2] - KIYOR.position[2]);
    // Cast lion escutcheon and curved spout. The outlet is exactly the datum.
    oval(tap, bronze, [0, 0.209, -0.522], [0.204, 0.241, 0.12], 20);
    for (const s of sides) {
      oval(tap, bronze, [s * 0.123, 0.36, -0.497], [0.083, 0.082, 0.06]);
      oval(tap, bronze, [s * 0.075, 0.263, -0.413], [0.042, 0.022, 0.019]).rotateZ(-s * 0.32);
      oval(tap, bronze, [s * 0.061, 0.162, -0.414], [0.082, 0.067, 0.056]);
    }
    oval(tap, bronze, [0, 0.208, -0.36], [0.061, 0.047, 0.034]);
    tube(tap, bronze, [[0, 0.124, -0.49], [0, 0.122, -0.184], [0, 0.099, -0.034], origin], 0.069);
    ring(tap, bronze, [0, 0.014, 0], 0.066, 0.018);
    rod(tap, bronze, [0, 0.151, -0.206], [0, 0.291, -0.206], 0.032);
    rod(tap, bronze, [-0.116, 0.291, -0.206], [0.116, 0.291, -0.206], 0.026);
    const drop = p[1] - KIYOR.kano.position[1] - 0.124;
    tube(tap, streams, [origin, [0, -0.24, 0.023], [0, -0.68, 0.043], [0, -drop, 0.062]], 0.042);
    for (const r of [0.077, 0.145]) ring(tap, pool, [0, -drop + 0.005, 0.062], r, 0.012);
  }
  const wheel = section('Muchni', 'kiyor', KIYOR.muchni.position);
  const r = KIYOR.muchni.size[1] / 2;
  ring(wheel, bronze, [0, r, 0], r - 0.085, 0.085, 'x');
  ring(wheel, bronze, [0, r, 0], r - 0.24, 0.039, 'x');
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    rod(wheel, bronze, [0, r, 0], [0, r + (r - 0.1) * Math.cos(a), (r - 0.1) * Math.sin(a)], 0.051, 0.037);
  }
  rod(wheel, bronze, [-1.85, r, 0], [0.235, r, 0], 0.13, 0.13, 24);
  for (const x of [-1.75, -0.36]) {
    for (const s of sides) rod(wheel, bronze, [x, 0.029, s * 0.58], [x, r, 0], 0.092);
  }
  const well = at(wheel, [-1.055, 0, 0]);
  turned(
    well,
    m.avneiShish,
    origin,
    [
      [0.58, 0],
      [0.76, 0],
      [0.76, 0.58],
      [0.806, 0.633],
      [0.806, 0.754],
      [0.573, 0.754],
      [0.573, 0],
    ],
    64,
  );
  mesh(well, pool, new THREE.CircleGeometry(0.575, 48).rotateX(-Math.PI / 2), [0, 0.074, 0]);
  rod(well, bronze, [-0.23, r, 0], [0.23, r, 0], 0.234, 0.234, 24);
  for (const s of sides) {
    ring(well, bronze, [s * 0.21, r, 0], 0.269, 0.042, 'x');
    for (let i = 0; i < 24; i++) {
      const link = ring(well, bronze, [0, r - i * 0.072, s * 0.247], 0.032, 0.008, i % 2 ? 'x' : 'z');
      link.scale.y = 1.62;
    }
  }
}

function serviceAreas({ m, section }: Workshop) {
  const bronze = m.corinthianBronze;
  const marble = m.avneiShish;
  const rings = section('Taba’os', 'beis_hamitbachayim');
  for (const { position, size } of BEIS_HAMITBACHAYIM.rings) {
    const socket = at(rings, position);
    ring(socket, bronze, [0, size[1] / 2, 0], (size[0] - size[1]) / 2, size[1] / 2);
    box(socket, bronze, [0, 0.042, -0.386], [0.26, 0.084, 0.226], 0.018);
    rod(socket, bronze, [-0.125, 0.086, -0.42], [0.125, 0.086, -0.42], 0.064);
  }
  const posts = section('Nanasim and Ankalios', 'beis_hamitbachayim');
  function hook(parent: Group, p: Vec3, length: number, angle = 0) {
    const fitting = at(parent, p);
    fitting.rotation.y = angle;
    fitting.scale.setScalar(length);
    ring(fitting, bronze, origin, 0.22, 0.091, 'z');
    tube(
      fitting,
      bronze,
      [
        [0, 0, -0.28],
        [0, 0, 0.39],
        [0, -0.78, 0.58],
        [0, -0.9, 1.01],
        [0, -0.45, 1.16],
      ],
      0.094,
      12,
    );
  }
  for (const post of BEIS_HAMITBACHAYIM.nanasim) {
    const pier = at(posts, post.position);
    const [x, h, z] = post.size;
    box(pier, marble, [0, (h - 0.39) / 2, 0], [x, h - 0.39, z], 0.045);
    box(pier, marble, [0, 0.16, 0], [x + 0.13, 0.32, z + 0.13], 0.026);
    box(pier, m.lebanonCedar, [0, h - 0.2, 0], [x + 0.24, 0.4, z + 0.24], 0.038);
    for (const y of [h - 0.32, h - 0.084]) frame(pier, bronze, y, x + 0.275, z + 0.275, 0.04, 0.034);
    for (const p of post.hooks) {
      box(posts, bronze, p, [0.57, 0.15, 0.108], 0.018);
      for (const dx of [-0.18, 0, 0.18]) hook(posts, [p[0] + dx, p[1], p[2] + 0.06], 0.254);
    }
  }
  const washing = section('Rinsing tables', 'beis_hamitbachayim');
  for (const item of BEIS_HAMITBACHAYIM.tables) table(washing, marble, item, false, true);
  const gate = section('North inner gate service', 'north_inner_gate_porch');
  for (const item of NORTH_GATE_SERVICE.tables) table(gate, m.jerusalemLimestone, item, false, true);
  for (const p of NORTH_GATE_SERVICE.hooks) {
    const s = Math.sign(p[0]);
    box(gate, bronze, [p[0] + s * 0.047, p[1], p[2]], [0.105, 0.25, 0.28], 0.023);
    hook(gate, p, NORTH_GATE_SERVICE.hookLength, (-s * Math.PI) / 2);
  }
  const porch = section('Ulam bread tables', 'ulam_tables');
  for (const item of ULAM_TABLES) table(porch, item.material === 'gold' ? m.pureGold : marble, item, true);
}

function serviceVessels({ m, section }: Workshop) {
  const silver = m.silverVessel,
    gold = m.pureGold;
  const tables = section('Kevesh offering tables', 'kevesh');
  for (const item of KEVESH.tables) table(tables, item.material === 'silver' ? silver : m.avneiShish, item, true);
  function mizrak(g: Group, mat: Mat, p: Vec3, scale: number) {
    const cup = at(g, p);
    cup.scale.setScalar(scale);
    turned(
      cup,
      mat,
      origin,
      [
        [0, 0],
        [0.066, 0.052],
        [0.16, 0.123],
        [0.293, 0.229],
        [0.359, 0.325],
        [0.375, 0.397],
        [0.351, 0.4],
        [0.338, 0.33],
        [0.276, 0.248],
        [0.141, 0.14],
        [0, 0.041],
      ],
      32,
    );
    ring(cup, mat, [0, 0.368, 0], 0.36, 0.011);
    // A cradle supports the pointed base while the vessel is at rest.
    turned(
      cup,
      silver,
      origin,
      [
        [0.194, 0],
        [0.216, 0],
        [0.211, 0.022],
        [0.142, 0.102],
        [0.124, 0.102],
        [0.194, 0],
      ],
      20,
    );
  }
  // Five of the 93 service vessels rest on the silver table.
  const inService = section('Vessels in service', 'service_vessels_93');
  for (const item of INSTRUMENTS.mizrakim) mizrak(inService, silver, item.position, 1);
  const [x, y, z] = KEVESH.tables[1].position;
  const top = y + KEVESH.tables[1].size[1];
  mizrak(inService, gold, [x, top, z], 0.52);
  for (const s of sides) scoop(at(inService, [x + s * 0.92, top, z]), gold, 0.816, 0.133);

  // Five in service, 88 stored. This display along the southern frontage
  // of the northern chamber is a staging choice, outside the central aisle.
  const chamber = KOHANIM_CHAMBERS[0];
  const shelf = section('Lishkas HaKeilim', 'service_vessels_93', [mid(...chamber.x), chamber.y[0], chamber.z[1] + 0.5]);
  for (const a of [-8.8, 0, 8.8]) box(shelf, m.lebanonCedar, [a, 2, 0], [0.127, 4, 0.836], 0.02);
  for (let level = 0; level < 4; level++) {
    const h = 0.47 + 0.963 * level;
    box(shelf, m.lebanonCedar, [0, h - 0.062, 0], [17.85, 0.124, 0.942], 0.017);
    box(shelf, m.corinthianBronze, [0, h - 0.057, 0.475], [17.85, 0.034, 0.017]);
    for (let col = 0; col < 22; col++) {
      const a = (col - 10.5) * 0.784;
      const metal = (col + level) % 3 === 0 ? gold : silver;
      if (level === 0 || level === 2) mizrak(shelf, metal, [a, h, 0], level ? 0.81 : 0.92);
      else if (level === 1) scoop(at(shelf, [a, h, 0]), metal, 0.782, 0.361);
      else
        turned(
          shelf,
          metal,
          [a, h, 0],
          [
            [0, 0],
            [0.209, 0],
            [0.219, 0.051],
            [0.092, 0.135],
            [0.078, 0.25],
            [0.212, 0.334],
            [0.267, 0.536],
            [0.241, 0.543],
            [0.197, 0.352],
            [0, 0.31],
          ],
          24,
          6,
        );
    }
  }
}

function music({ m, section }: Workshop) {
  const gold = m.pureGold,
    cedar = m.lebanonCedar;
  // The Levi’im and the Kohanim hold the harps, lyres and silver trumpets. See kohanim.ts.
  const rake = section('Magrefah', 'magrefah', INSTRUMENTS.magrefah.position);
  const bronze = m.corinthianBronze;
  box(rake, bronze, [0, 0.099, 0.195], [2, 0.198, 0.557], 0.039);
  rod(rake, cedar, [0, 0.081, 0.151], [0, 0.081, -0.5], 0.061);
  for (let i = 0; i < 10; i++) {
    const height = 0.387 + 0.023 * i;
    const p: Vec3 = [(i - 4.5) * 0.194, 0, 0.16];
    turned(
      rake,
      bronze,
      p,
      [
        [0.07, 0.188],
        [0.07, height - 0.04],
        [0.087, height],
        [0.069, height],
        [0.057, height - 0.04],
        [0.057, 0.19],
      ],
      20,
    );
  }
  const horn = finish(0xbd9466, 0.38);
  horn.side = THREE.DoubleSide;
  for (const s of sides) {
    const shofar = section('Shofar', 'musical_instruments', [36.3, 5.5, s * 18.8]);
    const curve = new THREE.CatmullRomCurve3(
      [
        [-0.73, 0.053, 0],
        [-0.24, 0.075, 0.094],
        [0.09, 0.094, 0.056],
        [0.362, 0.146, -0.183],
        [0.598, 0.217, -0.246],
      ].map((p) => new THREE.Vector3(...p)),
    );
    const geo = new THREE.TubeGeometry(curve, 40, 1, 16);
    const pos = geo.getAttribute('position');
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const f = Math.floor(i / 17) / 40;
      const center = curve.getPointAt(f);
      const r = (0.034 + 0.132 * f * f) * (1 + 0.051 * Math.cos(f * 98));
      p.fromBufferAttribute(pos, i).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    radialNormals(geo, 16);
    // It lies on the platform, turned so that the court sees it from the side.
    shofar.rotation.set(0, s * 0.7, 0);
    geo.computeBoundingBox();
    shofar.position.y -= geo.boundingBox!.min.y;
    mesh(shofar, horn, geo);
    ring(shofar, gold, curve.getPointAt(0.96).toArray(), 0.151, 0.013, 'z').quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      curve.getTangentAt(0.96),
    );
  }
}

export function buildSacredVessels(materials: MaterialLibrary): BuiltVessels {
  const group = new THREE.Group();
  group.name = 'Keilim';
  const solids = at(group, origin, 'Sacred vessels');
  const updates: { update(elapsed: number): void }[] = [];
  const effects: AnimatedEffect[] = [];
  const workshop: Workshop = {
    m: materials,
    section: (name, source, p = origin) => tagSource(at(solids, p, name), source),
    animate: (animation) => updates.push(animation),
    effect(fx, p, range) {
      // The shader factories already work in metres, including their lights.
      fx.object.position.set(...meters(p));
      if (fx.light) fx.light.distance = range;
      group.add(fx.object);
      updates.push(fx);
      effects.push(fx);
    },
  };
  ark(workshop);
  menorah(workshop);
  showbread(workshop);
  incense(workshop);
  exteriorAltar(workshop);
  basin(workshop);
  serviceAreas(workshop);
  serviceVessels(workshop);
  music(workshop);
  for (const section of solids.children) batch(section as Group);
  solids.scale.setScalar(AMAH);
  return {
    group,
    update(elapsed) {
      for (const animation of updates) animation.update(elapsed);
    },
    setAtmosphere(state) {
      for (const fx of effects) fx.setAtmosphere(state);
    },
  };
}

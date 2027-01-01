import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TempleEraId } from '../data/eras';
import {
  CHIZKIYAHU_TUNNEL_POINTS as points, CHANNEL_HALF, INLET_HALF, INLET_WALK, GIHON, OUTLETS, RUNNEL_LENGTH, SHILOACH, SHILOACH_FOOT, SHILOACH_INLET, SHILOACH_RUNNEL, SPRING_COPING, SPRING_POOL, SPRING_RIM,
  SPRING_STEP_HALF, TUNNEL_INTERVALS, TUNNEL_LENGTH, WATER_DEPTH, hasChizkiyahuTunnel, outletKey, springSteps, vaultHeight,
} from '../data/chizkiyahuTunnel';
import { tagSource } from '../engine/sourceTags';
import { drain } from '../engine/steps';
import { indexGeometry } from '../engine/visibility';
import { applyBoxUV } from '../materials/textures';
import { Carving, KTAV_IVRI, SHILOACH_LINES, fbm2, limestoneTone } from './stoneCarving';

export { CHIZKIYAHU_TUNNEL_POINTS } from '../data/chizkiyahuTunnel';

const pitch = TUNNEL_LENGTH / TUNNEL_INTERVALS;
const firstLamp = TUNNEL_INTERVALS - 10;
const lampSpacing = 81;
type XYZ = [number, number, number];

// Tileable, oblique pick marks and mineral bands. Water UVs run along
// chainage instead of world Z, so ripples turn with each bend.
function surfaceMap(water: boolean) {
  const n = water ? 128 : 256;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n;
    const wave = (a: number, b: number) => Math.sin(Math.PI * 2 * (a * u + b * v));
    const grain = fbm2(i * 0.17, j * 0.24, 91);
    const strata = fbm2(i * 0.08, j * 0.021, 29);
    const chisel = Math.sin((u * 31 + v * 15) * 2 * Math.PI + 2 * wave(1, 4) + 8 * strata + grain);
    const ripples = Math.sin(v * 52 * Math.PI + 2 * wave(2, 3) + wave(1, 7) + grain);
    const k = water ? 135 + 25 * wave(2, 5) + 90 * ripples ** 10
      : Math.min(255, 201 + 59 * grain + 42 * strata - 28 * Math.max(0, chisel) ** 8);
    data.set([k, k, k, 255], 4 * (j * n + i));
  }
  const map = new THREE.DataTexture(data, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function strip() {
  const vertices: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  return {
    point(p: XYZ, u: number, v: number, color?: XYZ) {
      vertices.push(...p);
      uv.push(u, v);
      if (color) colors.push(...color);
    },
    geometry(cols: number) {
      for (let i = 0; i < vertices.length / 3 - cols; i++) {
        if ((i + 1) % cols) indices.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(indices);
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (colors.length) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return g;
    },
  };
}

export const buildChizkiyahuTunnel = () => drain(buildChizkiyahuTunnelSteps());

/** The same tunnel, built one part at a time. */
export function* buildChizkiyahuTunnelSteps() {
  const group = tagSource(new THREE.Group(), 'chizkiyahu_tunnel');
  group.name = 'Chizkiyahu’s Tunnel';
  const owned = new Set<{ dispose(): void }>();
  const own = <T extends { dispose(): void }>(item: T) => { owned.add(item); return item; };
  const add = <T extends THREE.Mesh>(parent: THREE.Group, name: string, mesh: T) => {
    mesh.name = name;
    mesh.userData.neverCastsShadow = true;
    mesh.castShadow = false;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    parent.add(mesh);
    own(mesh.geometry);
    if (mesh instanceof THREE.InstancedMesh) own(mesh);
    return mesh;
  };
  const standard = (name: string, options: THREE.MeshStandardMaterialParameters) => {
    const m = own(new THREE.MeshStandardMaterial(options));
    m.name = name;
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  // Baked diffuse with local, warm falloff. Native Three materials use the
  // same vertex colours and texture transforms in both renderers.
  const stoneMap = own(surfaceMap(false));
  yield;
  const flow = own(surfaceMap(true));
  yield;
  const rock = own(new THREE.MeshBasicMaterial({ name: 'Hewn limestone', map: stoneMap, vertexColors: true }));
  const water = own(new THREE.MeshBasicMaterial({
    name: 'Flowing Gihon', map: flow, color: 0x66d9dc, transparent: true, opacity: 0.56, depthWrite: false,
  }));
  const stone = standard('Tunnel threshold limestone', { map: stoneMap, color: 0xc7ab87, roughness: 0.93, emissive: 0x443222 });
  const dressed = standard('Dressed inlet limestone', { color: 0xe2ccb0, bumpMap: stoneMap, bumpScale: 0.002, roughness: 0.92 });
  const clay = standard('Oil lamp clay', { color: 0x984e22, emissive: 0x81340d, roughness: 0.76 });
  const flame = standard('Olive oil flame', { color: 0xffe58b, emissive: 0xffad35, emissiveIntensity: 3 });
  const unit = own(new THREE.BoxGeometry());
  const lamps: XYZ[] = [];
  const ledges: XYZ[] = [];
  // Everything built from boxes on the way is a reconstruction: the pool with its steps, the jambs and the lamps. The Certainty Lens goes up
  // from a mesh and reads the mark, so only the rock-cut tunnel, its water and the inscription show as excavated. The mark is on
  // a group, because a mesh with `cityLayer` counts as a part of a `CityExpansion`.
  const boxes = (parent: THREE.Group, name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const transforms: THREE.Matrix4[] = [];
    return {
      put(x: number, y: number, z: number, w: number, h: number, d: number) {
        transforms.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      },
      flush() {
        const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
        transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
        const estimate = new THREE.Group();
        estimate.userData.cityLayer = 'estimated';
        parent.add(estimate);
        add(estimate, name, mesh);
      },
    };
  };

  // Ring order along the inward face: west to east across the bed, up
  // the east wall, over the crown and down the west. Share boundary rings
  // exactly across short batches for frustum culling.
  // From 320 m on the vault is tall, and its walls have three more rows. The first of those rings keeps the straight edge of
  // its neighbour, so no gap opens between them.
  const tallFrom = 800;
  for (let start = 0; start < TUNNEL_INTERVALS; start += 100) {
    const wall = strip(), surface = strip();
    let count = 0;
    for (let i = start; i <= Math.min(start + 100, TUNNEL_INTERVALS); i++) {
      const [x, y, z] = points[i]!;
      const a = points[Math.max(0, i - 1)]!, b = points[Math.min(TUNNEL_INTERVALS, i + 1)]!;
      const len = Math.hypot(b[2] - a[2], b[0] - a[0]);
      const endRing = i === 0 || i === TUNNEL_INTERVALS;
      // The first ring is square to the mouth in the west side of the pool, and the last to the outlet, which looks south.
      const [nx, nz] = i === 0 ? [0, 1] : endRing ? [1, 0] : [(b[2] - a[2]) / len, (a[0] - b[0]) / len];
      const at = (r: number, h: number): XYZ => [x + r * nx, y + h, z + r * nz];
      const d = i * pitch, height = vaultHeight(d);
      const lamp = Math.round((firstLamp - i) / lampSpacing);
      const delta = i - (firstLamp - lamp * lampSpacing);
      const side = lamp % 2 ? 1 : -1;
      const alcove = Math.abs(delta) < 1;
      if (alcove && (i !== start || !start)) {
        lamps.push(at(side * 0.55, 1.19));
        ledges.push(at(side * 0.65, 1.10));
      }
      const ring: [number, number][] = [[-0.56, 0], [0, 0], [0.56, 0]];
      for (const s of [1, -1]) {
        const ys = [0.29, 0.52, 0.9, 1.12, 1.16, 1.4, 1.5, 1.58,
          ...(start >= tallFrom ? [0.25, 0.5, 0.75].map((t) => THREE.MathUtils.lerp(1.58, height - 0.46, t)) : []), height - 0.46];
        for (const h of s > 0 ? ys : ys.reverse()) ring.push([0.56 * s, h]);
        if (s === 1) for (let j = 1; j < 8; j++) {
          ring.push([0.56 * Math.cos(j * Math.PI / 8), height - 0.46 + 0.46 * Math.sin(j * Math.PI / 8)]);
        }
      }
      ring.push(ring[0]!);
      count = ring.length;
      let u = 0;
      for (let j = 0; j < count; j++) {
        const [r, h] = ring[j]!;
        const roughness = (y: number) => fbm2(d * 3.8, y * 4.5, r > 0 ? 13 : 21);
        const along = (h - 1.58) / (height - 0.46 - 1.58);
        const n = i === tallFrom && start === tallFrom && along > 0 && along < 1
          ? THREE.MathUtils.lerp(roughness(1.58), roughness(height - 0.46), along) : roughness(h);
        // Dress a flat panel directly in the east wall. The surrounding
        // rings form its bevel, with the lettering just inside this plane.
        const niche = r > 0 && Math.abs(SHILOACH.z - z - 7) < 1.1 && h >= 0.9 && h <= 1.58;
        const recess = alcove && r * side > 0 && h >= 1.16 && h <= 1.5 ? 0.26 : 0;
        const R = niche ? 0.68 : endRing ? r : r + Math.sign(r) * (n * 0.065 + recess);
        const glow = 1 / (1 + (delta * pitch) ** 2 + 2 * (r - 0.56 * side) ** 2 + 3 * (h - 1.31) ** 2);
        const wet = h < 0.31 ? 0.42 : 1;
        const k = wet * (0.77 + 0.32 * n + 0.14 * Math.sin(5 * d + h * 3)) * (1 - 0.13 * h / height);
        if (j) u += Math.hypot(r - ring[j - 1]![0], h - ring[j - 1]![1]);
        wall.point(at(R, h + (!endRing && h > height - 0.5 ? n * 0.055 : 0)), u / 1.7, d / 1.7,
          [k * (0.3 + glow * 2.9), k * (0.24 + glow * 1.17), k * (0.17 + glow * 0.32)]);
      }
      surface.point(at(endRing ? -CHANNEL_HALF : -0.62, WATER_DEPTH), 0, d / 2);
      surface.point(at(endRing ? CHANNEL_HALF : 0.62, WATER_DEPTH), 1, d / 2);
    }
    add(group, 'Rock-cut vault', new THREE.Mesh(wall.geometry(count), rock));
    add(group, 'Gihon water', new THREE.Mesh(surface.geometry(2), water));
    yield;
  }
  // Fill the spandrels between the arched rings and the rectangular
  // threshold stones. These strips face out of the passage at each end.
  for (const spring of [true, false]) {
    const { x, z, bed } = spring ? GIHON : SHILOACH;
    const height = vaultHeight(spring ? 0 : TUNNEL_LENGTH);
    const arch = strip();
    for (const upper of [true, false]) for (let j = 0; j <= 8; j++) {
      const theta = (8 - j) * Math.PI / 8;
      const across = 0.56 * Math.cos(theta);
      const h = upper ? height + 0.25 : height - 0.46 + 0.46 * Math.sin(theta);
      arch.point(spring ? [x, bed + h, z - across] : [x + across, bed + h, z], across, h);
    }
    add(group, 'Rock-cut threshold', new THREE.Mesh(arch.geometry(9), stone));
  }
  // The pool, one sheet with the water of the tunnel.
  const pool = strip();
  for (const x of [SPRING_POOL.x1, SPRING_POOL.x0]) for (const z of [SPRING_POOL.z0, SPRING_POOL.z1]) {
    pool.point([x, SPRING_POOL.water, z], (z - SPRING_POOL.z0) / 1.12, (GIHON.x - x) / 2);
  }
  add(group, 'Gihon water', new THREE.Mesh(pool.geometry(2), water));
  const bowls = boxes(group, 'Recessed olive oil lamps', new THREE.SphereGeometry(1, 12, 6), clay);
  const flames = boxes(group, 'Wicks', new THREE.SphereGeometry(1, 8, 6), flame);
  for (const [x, y, z] of lamps) {
    bowls.put(x, y, z, 0.103, 0.049, 0.103);
    flames.put(x, y + 0.099, z, 0.025, 0.062, 0.025);
  }
  bowls.flush();
  flames.flush();

  // Same surviving letters and lacunae as the museum view. +Z rotated
  // towards -X puts the carved face on the east, read from inside.
  yield;
  const carving = new Carving(832, 358);
  carving.text(SHILOACH_LINES, { glyphs: KTAV_IVRI, rtl: true, margin: 16, aspect: 1.25, pen: 0.32,
    tracking: 1.1, ascent: 6.6, descent: 1.2, leading: 1.2, seed: 5 });
  yield;
  const { map, bump } = yield* carving.texturesSteps({ tone: limestoneTone([0.76, 0.68, 0.56], 12, 0.04), groove: [0.25, 0.19, 0.13], feather: true });
  const tablet = standard('Ktav Ivri', { map: own(map), bumpMap: own(bump), bumpScale: 0.006,
    transparent: true, depthWrite: false, emissiveMap: map, emissive: 0xffd6a2, emissiveIntensity: 0.56, roughness: 0.94 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.49), tablet);
  face.rotation.y = -Math.PI / 2;
  face.position.set(SHILOACH.x + 0.678, SHILOACH.bed + 1.24, SHILOACH.z - 7);
  tagSource(add(group, 'Shiloach inscription', face), 'shiloach_inscription');

  yield;
  const masonry = boxes(group, 'Shiloach portal jambs', unit, stone);
  const shelves = boxes(group, 'Hewn lamp ledges', unit, stone);
  for (const [x, y, z] of ledges) shelves.put(x, y, z, 0.30, 0.10, 0.30);
  shelves.flush();
  // Fill the head of the cut and its reveals, entirely behind the cliff.
  const crown = vaultHeight(TUNNEL_LENGTH) + 0.25;
  for (const side of [-1, 1]) {
    // 1 mm behind the widest place of the hewn wall, so the two do not lie in one plane.
    masonry.put(SHILOACH.x + side * 0.731, SHILOACH.bed + crown / 2, SHILOACH.z - 0.2, 0.34, crown, 0.4);
  }
  masonry.put(SHILOACH.x, SHILOACH.bed + crown + 0.373, SHILOACH.z - 0.2, 1.8, 0.746, 0.4);
  masonry.flush();

  // The mouth at the spring: masonry on both sides and over the vault, as far back as the slope covers it. These blocks are
  // large, so each has its own faces, with the pattern of the stone in metres.
  const large = (name: string, mat: THREE.Material, boxes: readonly (readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number])[]) => {
    const parts = boxes.map(([x0, x1, y0, y1, z0, z1]) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    const merged = indexGeometry(applyBoxUV(mergeGeometries(parts)!, [1.7, 1.7]));
    for (const part of parts) part.dispose();
    const estimate = new THREE.Group();
    estimate.userData.cityLayer = 'estimated';
    group.add(estimate);
    add(estimate, name, new THREE.Mesh(merged, mat));
  };
  const [foot, head, mouth] = [GIHON.bed - 2.6, GIHON.bed + 5.4, 0.72];
  large('Gihon springhouse walls', stone, [
    [GIHON.x - 13, GIHON.x, foot, head, GIHON.z - 5.4, GIHON.z - mouth],
    [GIHON.x - 13, GIHON.x, foot, head, GIHON.z + mouth, GIHON.z + 5.4],
    [GIHON.x - 13, GIHON.x, GIHON.bed + vaultHeight(0) + 0.25, head, GIHON.z - mouth, GIHON.z + mouth],
  ]);
  // The pool: a floor level with the bed, a coping round it and the steps to the valley.
  const { x0, z0, z1 } = SPRING_POOL;
  large('Gihon pool and steps', dressed, [
    [x0, springSteps[0].x0, foot, GIHON.bed, z0, z1],
    [x0, SPRING_COPING.x1, foot, SPRING_RIM, SPRING_COPING.z0, z0],
    [x0, SPRING_COPING.x1, foot, SPRING_RIM, z1, SPRING_COPING.z1],
    ...springSteps.map((step, i) => {
      const half = i < 2 ? z1 - GIHON.z : SPRING_STEP_HALF;
      return [step.x0, step.x1, foot, step.y, GIHON.z - half, GIHON.z + half] as const;
    }),
  ]);

  // The open channel from the mouth to the great pool: three level stretches, a kerb on each side and a walk outside it.
  // Where one stretch turns into the next, the outer side runs round the corner and the inner side stops short of it.
  {
    const channel = new THREE.Group();
    channel.userData.cityLayer = 'estimated';
    group.add(channel);
    const paving = boxes(channel, 'Shiloach channel', unit, dressed);
    const [[west, north], , [east, middle], [, south]] = SHILOACH_RUNNEL;
    const [c, k, w] = [CHANNEL_HALF, INLET_HALF, INLET_HALF + INLET_WALK];
    const lay = (x0: number, x1: number, z0: number, z1: number, top: number) =>
      paving.put((x0 + x1) / 2, (SHILOACH_FOOT + top) / 2, (z0 + z1) / 2, x1 - x0, top - SHILOACH_FOOT, z1 - z0);
    lay(west - c, west + c, north, middle - c, SHILOACH.bed);
    lay(west - c, east + c, middle - c, middle + c, SHILOACH.bed);
    lay(east - c, east + c, middle + c, south, SHILOACH.bed);
    for (const [a, b, top] of [[c, k, SHILOACH.rim + 0.045], [k, w, SHILOACH.rim]] as const) {
      lay(west - b, west - a, north, middle + b, top);
      lay(west - a, east - a, middle + a, middle + b, top);
      lay(east - b, east - a, middle + b, south, top);
      lay(west + a, west + b, north, middle - b, top);
      lay(west + a, east + a, middle - b, middle - a, top);
      lay(east + a, east + b, middle - b, south, top);
    }
    paving.flush();
    // One sheet of water, mitred at the two bends.
    const sheet = strip();
    let along = 0;
    for (const [i, [x, z]] of SHILOACH_RUNNEL.entries()) {
      if (i) along += Math.abs(x - SHILOACH_RUNNEL[i - 1]![0]) + Math.abs(z - SHILOACH_RUNNEL[i - 1]![1]);
      for (const side of [-1, 1]) sheet.point([x + side * c, SHILOACH.bed + WATER_DEPTH, i % 3 ? z - side * c : z], (side + 1) / 2, (TUNNEL_LENGTH + along) / 2);
    }
    add(channel, 'Shiloach channel water', new THREE.Mesh(sheet.geometry(2), water));
  }

  const exits = new Map<string, THREE.Group>();
  for (const [key, treads] of Object.entries(OUTLETS)) {
    const exit = new THREE.Group();
    exits.set(key, exit);
    group.add(exit);
    const coping = boxes(exit, 'Shiloach outlet steps', unit, dressed);
    const runnel = strip();
    const width = INLET_HALF - CHANNEL_HALF;
    const depth = SHILOACH.rim - SHILOACH.bed;
    for (const [i, { z, end, y }] of treads.entries()) {
      // In Bayis Sheni the steps rest on the floor of the great pool.
      const bottom = key === 'bayis_sheni' ? SHILOACH.rim - 5.8 : SHILOACH_FOOT;
      const mid = (z + end) / 2;
      const top = key === 'bayis_sheni' && i === treads.length - 1 ? y + WATER_DEPTH : y + depth;
      coping.put(SHILOACH_INLET.x, (bottom + y) / 2, mid, CHANNEL_HALF * 2, y - bottom, end - z);
      // The earlier feeders have no surrounding Herodian pavement. Seat
      // their flanking walks on the descending terraces of the lower basin.
      if (key !== 'bayis_sheni') {
        for (const side of [-1, 1]) {
          coping.put(SHILOACH_INLET.x + side * (INLET_HALF + INLET_WALK / 2), (bottom + top) / 2,
            mid, INLET_WALK, top - bottom, end - z);
        }
      }
      for (const side of [-1, 1]) {
        const kerb = (from: number, to: number, h: number) => {
          coping.put(SHILOACH_INLET.x + side * (CHANNEL_HALF + width / 2), (h + bottom) / 2, (from + to) / 2,
            width, h - bottom, to - from);
        };
        if (side < 0 && !i) {
          kerb(z, z + 0.8, top + 0.045);
          kerb(z + 0.8, z + 3.2, (top + y) / 2);
          kerb(z + 3.2, end, top + 0.045);
        } else kerb(z, end, top + 0.045);
      }
      // A continuous sheet between the kerbs, descending over each sill
      // and meeting the pool at its water level without a second surface.
      for (const side of [-1, 1]) {
        runnel.point([SHILOACH_INLET.x + side * CHANNEL_HALF, y + WATER_DEPTH, z],
          (side + 1) / 2, (TUNNEL_LENGTH + RUNNEL_LENGTH + z - SHILOACH_INLET.z) / 2);
      }
    }
    const last = treads.at(-1)!;
    for (const side of [-1, 1]) runnel.point([SHILOACH_INLET.x + side * CHANNEL_HALF, last.y + WATER_DEPTH, last.end],
      (side + 1) / 2, (TUNNEL_LENGTH + RUNNEL_LENGTH + last.end - SHILOACH_INLET.z) / 2);
    coping.flush();
    add(exit, 'Shiloach runnel', new THREE.Mesh(runnel.geometry(2), water));
  }
  return {
    group,
    setEra(era: TempleEraId) {
      group.visible = hasChizkiyahuTunnel(era);
      for (const [key, exit] of exits) exit.visible = key === outletKey(era);
    },
    update(elapsed: number) {
      flow.offset.y = -(elapsed * 0.19 % 1);
      flame.emissiveIntensity = 2.9 + 0.28 * Math.sin(elapsed * 13) + 0.19 * Math.sin(elapsed * 19);
    },
    dispose() {
      group.removeFromParent();
      for (const item of owned) item.dispose();
      owned.clear();
    },
  };
}

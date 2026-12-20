import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import type { MarketBay } from './secondTempleArchaeology';
import type { MaterialLibrary } from '../materials/textures';

/** Exact top and mitred ends of one addRoadStrip paving course, in metres. */
export interface PilgrimTread {
  mx: number; mz: number; yaw: number; len: number; y: number; start: number; end: number;
}

const linen = 0xf6eed9, cedar = 0x815032, stone = 0xdcc9ab, brass = 0xe5b350;
const skin = 0xb77852, ink = 0x242330, wool = 0xfff7e4, reed = 0xc28a44;
type Part = { frame: THREE.Matrix4; local: THREE.Matrix4; color: number };
type Batch = { mesh: THREE.InstancedMesh; parts: Part[] };

function place(x: number, y: number, z: number, yaw = 0) {
  return new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}

/** Reproduce templeEras' Face transform, converting its local amos only once. */
function face(anchor: readonly number[], yaw: number, u: number, y: number, d: number) {
  return place(anchor[0] * AMAH, 0, anchor[1] * AMAH, yaw)
    .multiply(place(u * AMAH, y * AMAH, d * AMAH));
}

// Lane endpoints share the same miter as the stone. Each lane has its own
// cumulative distance so walkers never cut a corner or interpolate the grade.
function walker(road: PilgrimTread[], lane: number, offset: number, reverse: boolean, size: number) {
  const frame = new THREE.Matrix4();
  let length = 0;
  const path = road.map(t => {
    const start = -t.len / 2 + lane * t.start;
    length += t.len / 2 + lane * t.end - start;
    return { t, end: length, cos: Math.cos(t.yaw), sin: Math.sin(t.yaw) };
  });
  const scale = new THREE.Vector3();
  return { frame, move(time: number) {
    const distance = (offset + time * 0.78) % (length - 6) + 3;
    const at = reverse ? length - distance : distance;
    let i = 0;
    while (path[i].end < at) i++;
    const { t, end, cos, sin } = path[i];
    const x = at - end + t.len / 2 + lane * t.end;
    // A small compression through the stride keeps the soles on the tread.
    frame.makeRotationY(t.yaw + (reverse ? -1 : 1) * Math.PI / 2)
      .scale(scale.set(size, size * (1 + 0.009 * Math.sin(time * 9 + offset)), size))
      .setPosition(t.mx + x * cos + lane * sin, t.y, t.mz - x * sin + lane * cos);
  } };
}

export function buildJerusalemPilgrims(
  _materials: MaterialLibrary,
  terrain: (x: number, z: number) => number,
  roads: { ezra: PilgrimTread[]; herodian: PilgrimTread[]; spur: PilgrimTread[]; markets: MarketBay[] },
) {
  const group = new THREE.Group();
  group.name = 'jerusalem-pilgrims';
  group.visible = false;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.FrontSide });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  const staticMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.FrontSide, vertexColors: true });
  staticMaterial.defines = { ...staticMaterial.defines, TB_NO_POINT_LIGHTS: '' };
  const shapes = [
    new THREE.BoxGeometry(),
    new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    new THREE.SphereGeometry(0.5, 5, 4),
    new THREE.CylinderGeometry(0.34, 0.5, 1, 6),
  ];
  const staticShapes = shapes.map((s) => (s.index ? s.toNonIndexed() : s.clone()));
  const batches: Batch[] = [];
  const staticGeos: THREE.BufferGeometry[] = [];
  const walkers: ReturnType<typeof walker>[] = [];
  const scratch = new THREE.Matrix4();
  let era: TempleEraId | undefined;
  let aerial = false;
  let disposed = false;

  function clear() {
    for (const { mesh } of batches) mesh.dispose();
    for (const g of staticGeos) g.dispose();
    group.clear();
    batches.length = staticGeos.length = walkers.length = 0;
  }

  function upload({ mesh, parts }: Batch) {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      mesh.setMatrixAt(i, scratch.multiplyMatrices(p.frame, p.local));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function update(time: number) {
    if (!group.visible) return;
    for (const w of walkers) w.move(time);
    for (const batch of batches) if (batch.mesh.instanceMatrix.usage === THREE.DynamicDrawUsage) upload(batch);
  }

  function build(road: PilgrimTread[]) {
    const modern = era === 'bayis_shlishi';
    const ezra = era === 'bayis_sheni_ezra';
    const parts: Part[][] = shapes.map(() => []);
    let frame = new THREE.Matrix4();
    const shape = (index: number) => (color: number, x: number, y: number, z: number,
      width: number, height: number, depth: number) => {
      const local = new THREE.Matrix4().makeScale(width, height, depth).setPosition(x, y, z);
      parts[index].push({ frame, local, color });
    };
    const box = shape(0), drum = shape(1), oval = shape(2), flare = shape(3);
    function flush(name: string, moving = false, maxDistance = 0) {
      const created: THREE.Object3D[] = [];
      if (!moving) {
        // Coalesce static shape InstancedMeshes sharing the same material into 1 vertex-colored Mesh (-3 calls per group).
        const mergedParts: THREE.BufferGeometry[] = [];
        const tmpColor = new THREE.Color();
        parts.forEach((list, index) => {
          if (!list.length) return;
          const base = staticShapes[index]!;
          for (const p of list) {
            const g = base.clone();
            g.applyMatrix4(scratch.multiplyMatrices(p.frame, p.local));
            tmpColor.setHex(p.color);
            const vCount = g.getAttribute('position').count;
            const cols = new Float32Array(vCount * 3);
            for (let v = 0; v < vCount; v++) {
              cols[v * 3] = tmpColor.r;
              cols[v * 3 + 1] = tmpColor.g;
              cols[v * 3 + 2] = tmpColor.b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
            mergedParts.push(g);
          }
          parts[index] = [];
        });
        if (mergedParts.length) {
          const merged = mergeGeometries(mergedParts, false);
          for (const p of mergedParts) p.dispose();
          if (merged) {
            merged.computeBoundingBox();
            merged.computeBoundingSphere();
            staticGeos.push(merged);
            const mesh = new THREE.Mesh(merged, staticMaterial);
            mesh.name = `${name}-merged`;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            created.push(mesh);
          }
        }
      } else {
        parts.forEach((list, index) => {
          if (!list.length) return;
          const mesh = new THREE.InstancedMesh(shapes[index], material, list.length);
          mesh.name = name + '-' + index;
          const batch = { mesh, parts: list };
          const color = new THREE.Color();
          list.forEach((p, i) => mesh.setColorAt(i, color.setHex(p.color)));
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          // Conservative bounds cover the full 1-to-1 600 m Pilgrimage Road & Shiloach Pool.
          mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-95, -58, 545), 385);
          batches.push(batch);
          created.push(mesh);
          parts[index] = [];
        });
      }
      if (maxDistance > 0 && created.length) {
        const bounds = new THREE.Box3();
        for (const obj of created) {
          if (obj instanceof THREE.InstancedMesh) {
            obj.computeBoundingBox();
            if (obj.boundingBox) bounds.union(obj.boundingBox);
          } else if (obj instanceof THREE.Mesh && obj.geometry.boundingBox) {
            bounds.union(obj.geometry.boundingBox);
          }
        }
        const center = bounds.getCenter(new THREE.Vector3());
        const lod = new THREE.LOD();
        lod.name = name + '-lod';
        lod.position.copy(center);
        const near = new THREE.Group();
        near.name = name + '-near';
        for (const obj of created) {
          obj.position.set(-center.x, -center.y, -center.z);
          near.add(obj);
        }
        const far = new THREE.Group();
        far.name = name + '-far-hidden';
        lod.addLevel(near, 0);
        lod.addLevel(far, maxDistance);
        group.add(lod);
      } else {
        for (const obj of created) group.add(obj);
      }
    }

    function person(i: number, barefoot = false, seated = false) {
      const dress = !seated && i % 4 === 1;
      const coat = modern ? (dress ? [0x66354a, 0x294e50][(i >> 2) % 2] : [ink, 0x22304a, linen, 0x343740][i % 4])
        : [0x847158, 0x547383, 0xa86042, 0x947948, 0xc5b48f][i % 5];
      const waist = seated ? 0.48 : 0.9;
      for (const s of [-1, 1]) {
        const x = s * 0.105, z = seated ? 0.32 : s * 0.055;
        oval(barefoot ? skin : 0x38291f, x, 0.055, z + 0.04, 0.14, 0.11, 0.255);
        drum(modern && !dress ? ink : skin, x, (waist + 0.05) / 2, z, 0.143, waist - 0.05, 0.16);
        if (seated) box(coat, x, waist, 0.15, 0.21, 0.18, 0.45);
        oval(coat, s * 0.237, waist + 0.27, 0.035, 0.15, 0.55, 0.19);
        oval(skin, s * 0.237, waist + 0.015, 0.08, 0.11, 0.17, 0.115);
      }
      if (!seated && (!modern || dress)) flare(coat, 0, 0.58, 0, 0.59, 0.84, 0.46);
      drum(coat, 0, waist + 0.22, 0, 0.45, 0.59, 0.32);
      drum(skin, 0, waist + 0.54, 0, 0.14, 0.16, 0.14);
      oval(skin, 0, waist + 0.71, 0.02, 0.274, 0.35, 0.29);
      oval(skin, 0, waist + 0.69, 0.159, 0.054, 0.074, 0.059);
      oval(dress ? coat : cedar, 0, waist + 0.75, -0.039, 0.295, 0.32, 0.25);
      if (!modern) {
        drum(cedar, 0, waist + 0.035, 0, 0.46, 0.07, 0.34);
        flare(linen, 0, waist + 0.30, -0.135, 0.39, 0.42, 0.06);
        for (const s of [-1, 1]) {
          flare(linen, s * 0.155, waist + 0.31, 0.04, 0.135, 0.44, 0.26);
          box(ink, s * 0.155, waist + 0.14, 0.168, 0.118, 0.024, 0.01);
        }
        drum(linen, 0, waist + 0.852, 0, 0.316, 0.115, 0.316);
      } else if (!dress) {
        box(wool, 0, 1.26, 0.16, 0.103, 0.28, 0.02);
        if (i % 3 === 0) {
          drum(ink, 0, 1.738, 0, 0.45, 0.026, 0.45);
          flare(ink, 0, 1.81, 0, 0.31, 0.145, 0.32);
        } else oval(ink, 0, 1.764, -0.025, 0.26, 0.118, 0.26);
      } else oval(coat, 0, 1.733, -0.04, 0.33, 0.19, 0.32);
    }

    function basket(x: number, y: number, z: number) {
      drum(reed, x, y + 0.12, z, 0.38, 0.24, 0.38);
      for (let j = 0; j < 4; j++) drum(cedar, x, y + 0.035 + j * 0.065, z, 0.395, 0.015, 0.395);
      for (let j = 0; j < 6; j++) oval(j % 2 ? 0xa22f29 : 0x829344,
        x + 0.113 * Math.sin(j), y + 0.253, z + 0.113 * Math.cos(j), 0.115, 0.12, 0.115);
    }

    // Bikkurim 3:2–4. Walk in small family groups with space between parties.
    const run = road.reduce((sum, t) => sum + t.len, 0) - 6;
    for (let i = 0; i < 28; i++) {
      // Keep to the western half past the junction with the Ophel spur.
      const lane = ezra ? (i % 4 - 1.5) * 1.12 : -3.32 + (i % 4) * 0.89;
      const offset = Math.floor(i / 4) * run / 7 + [1, 2.7, 0, 1.8][i % 4];
      const w = walker(road, lane, offset, ezra, i % 7 === 3 ? 0.73 : 0.96 + i % 3 * 0.035);
      walkers.push(w);
      frame = w.frame;
      person(i);
      if (i % 3 === 0) basket(0.404, 0.66, 0.127);
      if (i % 3 === 1) {
        oval(linen, -0.343, 0.76, 0.084, 0.31, 0.31, 0.43);
        drum(cedar, -0.343, 0.882, 0.084, 0.19, 0.032, 0.19);
      }
      if (i % 4 === 2) {
        const lamb = walker(road, lane, offset + 1.16, ezra, 1);
        walkers.push(lamb);
        frame = lamb.frame;
        oval(wool, 0, 0.425, 0, 0.4, 0.426, 0.71);
        oval(linen, 0, 0.587, 0.335, 0.25, 0.283, 0.3);
        oval(ink, 0, 0.55, 0.475, 0.097, 0.061, 0.044);
        for (const s of [-1, 1]) {
          oval(linen, s * 0.14, 0.63, 0.32, 0.159, 0.074, 0.093);
          for (const z of [-0.19, 0.19]) drum(linen, s * 0.1, 0.17, z, 0.066, 0.34, 0.066);
        }
      }
    }
    if (!ezra) {
      // Beyond the intersecting curbs, follow the spur towards Chuldah.
      // Stop before it turns across the excavated Ophel plaza.
      const spur = roads.spur.filter(t => t.mx > -136 && t.mx < -68);
      if (spur.length) for (let i = 0; i < 4; i++) {
        const w = walker(spur, i % 2 ? 0.89 : -0.89, 2 + i * 14, false, 1);
        walkers.push(w);
        frame = w.frame;
        person(28 + i);
      }
    }
    flush('aliyah-laregel', true);
    if (ezra) return;

    const { southMid, southYaw, westLowerYaw } = HERODIAN_WALLS_AMOS;
    const west = westLowerYaw + Math.PI;
    const { doubleGate, tripleGate, robinson } = HERODIAN_AMOS;
    function bench() {
      for (const x of [-0.5, 0.5]) box(stone, x, 0.18, 0, 0.17, 0.36, 0.36);
      box(stone, 0, 0.4, 0, 1.39, 0.1, 0.4);
      box(linen, 0.18, 0.47, 0, 0.48, 0.04, 0.43);
      box(linen, 0.18, 0.33, 0.215, 0.48, 0.29, 0.038);
      box(0x58677d, 0.18, 0.23, 0.236, 0.48, 0.018, 0.01);
    }

    if (modern) {
      // First two dry treads north of the water, on opposite sides of the divider.
      [-50, -33, -16, 4, 20, 32].forEach((x, i) => {
        frame = place(x, -46.2, 289.35);
        bench();
        for (const side of [-1, 1]) {
          const step = side < 0 ? 0 : 1;
          frame = place(x + side * 1.48, -46.2 + 0.55 - 0.28 - step * 0.2,
            290.96 + step * 1.15 + 0.61, step * Math.PI);
          person(2 * i + step);
        }
      });
    } else {
      // Match the 11 × 13 survey grid and terrace lip in templeEras.buildMikveh.
      function bath(anchor: readonly number[], yaw: number, u: number, d: number, width: number, depth: number) {
        const base = face(anchor, yaw, u, 0, d);
        const p = new THREE.Vector3();
        const center = new THREE.Vector3(0, 0, 0).applyMatrix4(base);
        const centerY = terrain(center.x, center.z);
        let high = -Infinity;
        for (let row = 0; row <= 12; row++) for (let col = 0; col <= 10; col++) {
          p.set((col / 5 - 1) * (width / 2 + 1.75) * AMAH, 0,
            (row / 6 - 1) * (depth / 2 + 1.75) * AMAH).applyMatrix4(base);
          high = Math.max(high, terrain(p.x, p.z));
        }
        // Keep the stone bench flush on the outer terrace lip matching templeEras.buildMikveh.
        frame = base.clone().multiply(place(1.85 * AMAH, high + 3.6 * AMAH, (depth / 2 + 0.94) * AMAH));
        bench();
        // Seat bathers down on submerged inner steps (indices 3 & 4) of the mikveh pit and clamp
        // against parapet/slope outliers so they wade naturally inside the curb rather than
        // towering above the eastern Southern Steps wall.
        const pitHigh = Math.min(high, centerY + 1.35 * AMAH);
        for (const [k, stepIdx] of ([3, 4] as const).entries()) {
          frame = base.clone().multiply(place(k ? 0.69 : -0.69,
            pitHigh + (3.55 - (stepIdx + 1) * 2.95 / 6) * AMAH,
            depth * (0.5 - (stepIdx + 0.5) * 0.11) * AMAH, k ? 0 : Math.PI));
          person(Math.abs(u) + k);
        }
      }
      bath(doubleGate, southYaw, -38, 48, 6.2, 9.2);
      bath(doubleGate, southYaw, 18, 48, 6.2, 9.2);
      bath(tripleGate, southYaw, 15, 49, 6.2, 9.2);
      for (const u of [-44, -89, -158]) bath(robinson, west, u, 41, 8, 11);
    }
    flush('mikvaos');
    if (modern) return;

    // The four existing limestone counters in robinsonsArch end at y=shopFloor+1.95.
    // Kerisos 1:7 and Shekalim 5:3–4 inspire the wares. Bay assignments are illustrative.
    [-31, -17, 25, 39].forEach((u, i) => {
      frame = face(robinson, west, u - 1, -62.6, 4.23);
      person(i);
      frame = face(robinson, west, u, -63, 10.45).multiply(place(0, 0, 0, Math.PI));
      person(i + 4);
      frame = face(robinson, west, u, -62.6, 8.05);
      for (const side of [-1, 1]) box(cedar, side * 1.48, 1.18, 0, 0.075, 2.36, 0.075);
      // Merged awning canopy & valance (avoids 18 sub-pixel stripe boxes per stall).
      box(linen, 0, 2.36, 0.71, 3.24, 0.055, 1.47);
      box(0xd49a45, 0, 2.28, 1.43, 3.24, 0.16, 0.049);
      frame = face(robinson, west, u - 1.17, -62.6 + 1.95, 6.3);
      basket(-0.81, 0, 0);
      stock(i);
    });

    function stock(i: number) {
      for (const x of [0.53, 0.89]) {
        oval(0xb65e39, x, 0.207, 0, 0.31, 0.414, 0.31);
        drum(0xad5531, x, 0.42, 0, 0.114, 0.18, 0.114);
        drum(0xcf895e, x, 0.507, 0, 0.162, 0.045, 0.162);
        for (const s of [-1, 1]) oval(0xb96438, x + s * 0.095, 0.379, 0, 0.076, 0.172, 0.06);
      }
      if (i % 3 === 0) {
        // Turned chalkstone cups and bowls (Kelim 10:1). Recessed lips
        // distinguish these from the red clay amphorae.
        for (const x of [-0.39, -0.12, 0.17]) {
          const h = x < 0 ? 0.19 : 0.115;
          drum(0xfdf8e9, x, h / 2, 0, 0.225, h, 0.225);
          drum(0xfffdf3, x, h, 0, 0.25, 0.036, 0.25);
          drum(0xb5a792, x, h + 0.019, 0, 0.196, 0.005, 0.196);
        }
      } else if (i % 3 === 1) {
        box(cedar, -0.105, 0.035, 0, 0.74, 0.07, 0.38);
        for (let j = 0; j < 4; j++) drum(0xc37648, -0.365 + j * 0.17, 0.107, 0, 0.125, 0.074, 0.125);
      } else {
        for (const y of [0.025, 0.422]) box(cedar, -0.08, y, 0, 0.81, 0.05, 0.45);
        for (const s of [-1, 1]) {
          // Single slatted reed panel per side instead of 9 sub-pixel vertical bars.
          box(reed, -0.08, 0.22, s * 0.21, 0.78, 0.38, 0.018);
          box(reed, -0.08 + s * 0.38, 0.22, 0, 0.018, 0.4, 0.41);
          oval(wool, -0.08 + s * 0.17, 0.146, 0, 0.18, 0.192, 0.285);
          oval(wool, -0.08 + s * 0.17, 0.247, 0.087, 0.119, 0.126, 0.119);
        }
      }
    }

    // Keep static vendors in the counter batches. Local +Z faces the
    // customer and the nearest edge of the linen stays behind the curb.
    roads.markets.forEach(({ frame: bay }, i) => {
      frame = bay;
      const band = [0x9d5238, 0xc49856, 0x557983, 0x917444][i % 4];
      for (const side of [-1, 1]) box(cedar, side * 1.8, 1.23, 1.51, 0.085, 2.46, 0.085);
      box(cedar, 0, 2.43, 1.51, 3.86, 0.105, 0.105);
      box(cedar, 0, 2.85, -0.61, 3.86, 0.105, 0.105);
      const tilt = bay.clone().multiply(place(0, 2.7, 0.49)).multiply(new THREE.Matrix4().makeRotationX(0.18));
      // Collapsed canopy & valance (avoids 22 sub-pixel stripe boxes per market bay).
      box(band, 0, 2.4, 1.61, 3.96, 0.21, 0.055);
      frame = tilt;
      box(linen, 0, 0, 0, 3.96, 0.045, 2.3);
      frame = bay;
      frame = bay.clone().multiply(place(0, 0.89, 0));
      stock(i);
      for (const side of [-1, 1]) {
        const x = side * 1.24;
        drum(reed, x, 0.14, 0, 0.43, 0.28, 0.43);
        for (const y of [0.04, 0.14, 0.26]) drum(cedar, x, y, 0, 0.45, 0.025, 0.45);
        oval(side === 1 ? 0xf4dfbb : 0xe1b354, x, 0.27, 0, 0.415, 0.145, 0.415);
      }
      frame = bay.clone().multiply(place(i % 2 ? -0.64 : 0.65, 0, -0.93, i % 2 ? 0.24 : -0.32));
      person(i);
      if (i % 3 !== 1) {
        frame = bay.clone().multiply(place(-0.23, 0, 1.13, Math.PI + (i % 2 ? 0.28 : -0.46)));
        person(i + 3);
      }
    });
    // Standing pilgrims on the dry coping of the 1-to-1 open-air Shiloach Pool (y = -86.2 m),
    // clear of the north road landing (x=-96.4) and NE Gihon outlet (x=-66).
    for (const [i, [x, z, yaw]] of [[-108, 811.2, 0.2], [-106.5, 811.2, -0.7], [-82, 811.2, 0],
      [-56.0, 835, -1.4], [-56.0, 836.5, -2.1], [-114.0, 848, 1.5]].entries()) {
      frame = place(x, -86.2, z, yaw);
      person(i);
      if (i % 2) basket(0.4, 0, 0.14);
    }

    // Shekalim 1:3. Illustrative Adar tables on the opus sectile centre aisle,
    // midway between column axes (u multiples of eight, d=18 and 28).
    for (const u of [148, 156, 164, 172]) {
      const aisle = face(southMid, southYaw + Math.PI, u, 0.05 + 0.015 / AMAH, 6.2 + 23);
      frame = aisle;
      for (const x of [-0.63, 0.63]) box(stone, x, 0.36, 0, 0.18, 0.72, 0.58);
      box(cedar, 0, 0.765, 0, 1.68, 0.09, 0.69);
      drum(brass, -0.29, 1.09, 0, 0.04, 0.56, 0.04);
      box(brass, -0.29, 1.35, 0, 0.64, 0.035, 0.035);
      for (const x of [-0.58, 0]) {
        drum(brass, x, 1.19, 0, 0.012, 0.32, 0.012);
        drum(brass, x, 1.03, 0, 0.24, 0.035, 0.24);
      }
      for (let j = 0; j < 4; j++) {
        const h = (j + 3) * 0.014;
        drum(j % 2 ? 0xcbd1d6 : 0xe6ebef, 0.3 + j * 0.097, 0.81 + h / 2, 0.08, 0.071, h, 0.071);
      }
      frame = aisle.clone().multiply(place(0, 0, -0.78));
      drum(cedar, 0, 0.2, 0, 0.399, 0.4, 0.399);
      person(u, true, true);
      for (const z of [0.72, 1.43]) {
        frame = aisle.clone().multiply(place(0, 0, z, Math.PI));
        person(z < 1 ? 1 : 3, true);
      }
    }
    // Gate tabernae & shulchanim out beyond 220 m so overview renders incur zero sub-pixel draw calls.
    flush('tabernae-and-shulchanim', false, 220);
  }

  function sync() {
    const road = era === 'bayis_sheni_ezra' ? roads.ezra :
      era === 'bayis_sheni' || era === 'bayis_shlishi' ? roads.herodian : undefined;
    group.visible = !disposed && !aerial && !!road?.length;
    if (group.visible && road && !batches.length) {
      build(road);
      update(0);
    }
  }

  return {
    group, update,
    setEra(next: TempleEraId) {
      if (era !== next) clear();
      era = next;
      sync();
    },
    setModernAerialVisible(active: boolean) {
      aerial = active;
      sync();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.visible = false;
      clear();
      for (const shape of shapes) shape.dispose();
      for (const shape of staticShapes) shape.dispose();
      material.dispose();
      staticMaterial.dispose();
      group.removeFromParent();
    },
  };
}

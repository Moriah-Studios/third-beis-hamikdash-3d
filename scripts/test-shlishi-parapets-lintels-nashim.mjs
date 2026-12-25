#!/usr/bin/env node
/**
 * Regression checks for the Third House: smooth ma'akeh parapets instead of battlements, flat stepped lintels on the six
 * gatehouses, ma'akehs that stand on their roofs, and the Ezras Nashim reading with its closed side walls, unbroken galleries, spring conduit and court of 23.
 *
 * It builds the real geometry through Vite SSR and measures that, together with the walkers and the walk colliders.
 * Usage: node scripts/test-shlishi-parapets-lintels-nashim.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vite = await createServer({
  root: ROOT, server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'silent',
});

const stubRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } };
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
const before = ['document', 'ImageData'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
Object.defineProperty(globalThis, 'document', {
  configurable: true, value: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) },
});
globalThis.ImageData ??= class ImageData { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

/** Whether an object is drawn, and not only a caster of shadows or a coarser version of its neighbour. */
const drawn = (object) => {
  for (let o = object; o; o = o.parent) {
    if (o.userData.shadowOnly || !o.visible || (o.parent?.userData.detailErrors && o.parent.children[0] !== o)) return false;
  }
  return true;
};

/** Every drawn triangle that meets the box (in amos), as nine numbers in amos and the name of its mesh. */
function trianglesIn(roots, [x0, x1, y0, y1, z0, z1], amah, skip = () => false) {
  const region = new THREE.Box3(new THREE.Vector3(x0, y0, z0).multiplyScalar(amah), new THREE.Vector3(x1, y1, z1).multiplyScalar(amah));
  const found = [];
  const [matrix, local, bounds, triangle] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Box3(), new THREE.Triangle()];
  for (const root of roots) {
    root.traverse((mesh) => {
      if (!mesh.isMesh || !drawn(mesh) || skip(mesh)) return;
      const { geometry } = mesh;
      const position = geometry.getAttribute('position');
      if (!position) return;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { index, drawRange } = geometry;
      const count = Math.min(index ? index.count : position.count, drawRange.start + drawRange.count);
      for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
        matrix.copy(mesh.matrixWorld);
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, local); matrix.multiply(local); }
        if (!bounds.copy(geometry.boundingBox).applyMatrix4(matrix).intersectsBox(region)) continue;
        for (let t = drawRange.start; t + 2 < count; t += 3) {
          for (const [k, corner] of [[0, triangle.a], [1, triangle.b], [2, triangle.c]]) {
            corner.fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(matrix);
          }
          if (!region.intersectsTriangle(triangle)) continue;
          found.push({ name: `${mesh.name} (${mesh.material.name})`, p: [...triangle.a, ...triangle.b, ...triangle.c].map((v) => v / amah) });
        }
      }
    });
  }
  return found;
}

/** Heights at which the vertical line through (x, z) passes the triangles, from the top down. */
function heightsAt(triangles, x, z) {
  const heights = [];
  for (const { p: [ax, ay, az, bx, by, bz, cx, cy, cz] } of triangles) {
    const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) heights.push(u * ay + v * by + (1 - u - v) * cy);
  }
  return heights.sort((a, b) => b - a);
}

const names = (triangles) => [...new Set(triangles.map(({ name }) => name))].join(', ');
const pass = (text) => console.log(`  PASS  ${text}`);

try {
  const load = (file) => vite.ssrLoadModule(file);
  const { AMAH, GATES, KOHANIM_STATIONS, TEFACH, validateBlueprint } = await load('/src/data/dimensions.ts');
  const { DEFAULT_SHITTAH } = await load('/src/data/shittos.ts');
  const { EZRAS_NASHIM_THIRD, NASHIM_STEPS } = await load('/src/specs/shittos.ts');
  const { HAR_HABAYIS_STATIONS } = await load('/src/data/harHabayisLife.ts');
  const { createMaterialLibrary } = await load('/src/materials/textures.ts');
  const { Kit, buildTempleArchitecture } = await load('/src/builders/templeArchitecture.ts');
  const { buildSacredVessels } = await load('/src/builders/sacredVessels.ts');
  const { buildShittahVisuals } = await load('/src/builders/shittahVisuals.ts');
  const { buildHarHabayisLife, createFirelight } = await load('/src/builders/harHabayisLife.ts');
  const { WalkGround } = await load('/src/cinematic/flythrough.ts');

  // Note where every parapet around a roof is built, so that all of them can be measured, and not only a few.
  const parapets = [];
  const buildParapet = Kit.prototype.parapet;
  Kit.prototype.parapet = function parapet(mat, rect, y, tall, thickness = 0.9, ...rest) {
    parapets.push({ rect, y, tall, thickness, frame: this.frame?.clone() ?? new THREE.Matrix4(), group: this.group, source: this.source });
    return buildParapet.call(this, mat, rect, y, tall, thickness, ...rest);
  };

  const materials = createMaterialLibrary(stubRenderer, 'low');
  const arch = buildTempleArchitecture(materials);
  const vessels = buildSacredVessels(materials);
  const kohanim = new THREE.Group();
  for (const { id } of KOHANIM_STATIONS) kohanim.add(Object.assign(new THREE.Group(), { name: id }));
  const visuals = buildShittahVisuals(materials, { architecture: arch.group, vessels: vessels.group, kohanim });
  const read = (options = {}) => {
    visuals.apply({ ...DEFAULT_SHITTAH, ...options });
    for (const root of [arch.group, visuals.group]) root.updateMatrixWorld(true);
  };
  const roots = [arch.group, visuals.group];
  const inBox = (box, skip) => trianglesIn(roots, box, AMAH, skip);
  const TEN_TEFACHIM = (10 * TEFACH) / AMAH;

  // ── 1. No battlements: every parapet keeps one height from end to end ─────────────────────────────────────────
  console.log('1. Smooth parapets...');
  for (const file of ['templeArchitecture.ts', 'shittahVisuals.ts']) {
    assert.ok(!/\bcrenels\s*\(/.test(fs.readFileSync(path.join(ROOT, 'src/builders', file), 'utf8')), `${file} must not build crenels`);
  }
  /** The top of the wall along a line in x and z must not rise or fall. Returns that height. */
  const levelTop = (label, line, low, high) => {
    const xs = line.map(([x]) => x), zs = line.map(([, z]) => z);
    const triangles = inBox([Math.min(...xs) - 0.1, Math.max(...xs) + 0.1, low, high, Math.min(...zs) - 0.1, Math.max(...zs) + 0.1]);
    let [least, most, where] = [Infinity, -Infinity, ''];
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i], line[i + 1]];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
      for (let k = 0; k <= n; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
        const top = heightsAt(triangles, x, z)[0] ?? -Infinity;
        assert.ok(top > low, `${label}: gap in the parapet at (${x.toFixed(2)}, ${z.toFixed(2)})`);
        if (top > most) where = `(${x.toFixed(2)}, ${z.toFixed(2)})`;
        [least, most] = [Math.min(least, top), Math.max(most, top)];
      }
    }
    assert.ok(most - least < 0.01, `${label}: the top runs from ${least.toFixed(3)} to ${most.toFixed(3)} at ${where}: ${names(triangles.filter(({ p }) => Math.max(p[1], p[4], p[7]) > least + 0.1))}`);
    return most;
  };
  /** The middle line of a parapet around a rectangle. */
  const round = ([x0, x1, z0, z1], t) => {
    const [a, b, c, d] = [x0 + t / 2, x1 - t / 2, z0 + t / 2, z1 - t / 2];
    return [[a, c], [b, c], [b, d], [a, d], [a, c]];
  };
  read();
  for (const { id, roof: { x, z, y } } of GATES) {
    const top = levelTop(`${id} gatehouse`, round([...x, ...z], 0.9), y[1] - 2.7, y[1] + 2);
    assert.ok(Math.abs(top - y[1]) < 0.02, `${id} gatehouse must keep its height of ${y[1]}, got ${top}`);
    const middle = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];
    const deck = heightsAt(inBox([middle[0] - 0.1, middle[0] + 0.1, y[1] - 4, y[1] + 2, middle[1] - 0.1, middle[1] + 0.1]), ...middle)[0];
    assert.ok(top - deck >= TEN_TEFACHIM - 1e-3, `${id} gatehouse: the ma'akeh stands ${(top - deck).toFixed(2)} amos above the roof`);
  }
  for (const s of [-1, 1]) {
    for (const line of [53.55, 50.45]) {
      const at = `inner court wall ${s < 0 ? 'north' : 'south'} at ${line}`;
      const top = levelTop(at, [[13.6, s * line], [line, s * line], [line, s * 13.6]], 16.5, 22);
      assert.ok(top - 16 >= TEN_TEFACHIM, `${at}: ${top - 16} amos above the walk`);
      levelTop(at, [[-48.8, s * line], [-13.6, s * line]], 16.5, 22);
    }
  }
  read({ ezrasNashim: 'included' });
  const { x: [courtWest, courtEast], half, wall, height, floor, deck, westOpening } = EZRAS_NASHIM_THIRD;
  const mid = wall / 2;
  const nashimTop = levelTop('Ezras Nashim wall', [
    [courtWest + mid, -westOpening - 0.1], [courtWest + mid, -half + mid], [courtEast - mid, -half + mid],
    [courtEast - mid, half - mid], [courtWest + mid, half - mid], [courtWest + mid, westOpening + 0.1]], height + 0.5, height + 5);
  assert.ok(nashimTop - height >= TEN_TEFACHIM - 1e-3, 'Ezras Nashim: the ma\'akeh must rise ten tefachim above its wall');
  pass('Six gatehouses, the inner court walls and the Ezras Nashim walls have one unbroken level coping');

  // Every ma'akeh around a roof stands on that roof, and rises ten tefachim above what one sees there as its floor.
  const measured = new Map();
  const shown = (group) => { for (let o = group; o; o = o.parent) { if (!o.visible) return false; if (roots.includes(o)) return true; } return false; };
  for (const options of [{}, { lishkosHakodesh: 'malbim_stepped_setbacks' }, { lishkosHakodesh: 'ramchal_pillars' }]) {
    read(options);
    for (const one of parapets) {
      const { rect: [x0, x1, z0, z1], y, tall, thickness, frame, group, source } = one;
      // Around the open court of a corner kitchen it crowns a wall, and there is no roof behind it.
      if (source === 'corner_kitchens' || measured.has(one) || !shown(group)) continue;
      const place = (x, z) => new THREE.Vector3(x, y, z).applyMatrix4(frame);
      const crest = place(0, 0).y + tall;
      const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      for (const [x, z, dx, dz] of [[x0, mz, 1, 0], [x1, mz, -1, 0], [mx, z0, 0, 1], [mx, z1, 0, -1]]) {
        for (const along of [-0.31, 0.02, 0.29]) {
          const [px, pz] = dx ? [x, z + along * (z1 - z0)] : [x + along * (x1 - x0), z];
          const wallAt = place(px + (dx * thickness) / 2, pz + (dz * thickness) / 2);
          const top = heightsAt(inBox([wallAt.x - 0.05, wallAt.x + 0.05, crest - 1, crest + 6, wallAt.z - 0.05, wallAt.z + 0.05]), wallAt.x, wallAt.z)[0];
          const at = `${group.name}, ${source} at (${wallAt.x.toFixed(1)}, ${wallAt.z.toFixed(1)})`;
          assert.ok(top > crest - 0.02, `${at}: the parapet ends at ${top?.toFixed(2)}, not at ${crest.toFixed(2)}`);
          const floorAt = place(px + dx * (thickness + 0.4), pz + dz * (thickness + 0.4));
          const deck = heightsAt(inBox([floorAt.x - 0.05, floorAt.x + 0.05, crest - 9, crest + 9, floorAt.z - 0.05, floorAt.z + 0.05]), floorAt.x, floorAt.z)[0];
          assert.ok(crest - deck >= TEN_TEFACHIM, `${at}: the ma'akeh rises only ${(crest - deck).toFixed(3)} amos above the roof`);
          // A thin box across its inner face, just above that floor, must meet the wall.
          const face = place(px + dx * thickness, pz + dz * thickness);
          const seat = inBox([face.x - 0.04, face.x + 0.04, deck + 0.02, deck + 0.05, face.z - 0.04, face.z + 0.04]);
          assert.ok(seat.length > 0, `${at}: the ma'akeh hangs above the roof`);
        }
      }
      measured.set(one, source);
    }
  }
  const count = (source) => [...measured.values()].filter((id) => id === source).length;
  assert.equal(count('outer_lishkos'), 30, `${count('outer_lishkos')} of the thirty chambers were measured`);
  assert.equal(count('kohanim_chambers') + count('north_inner_gate_porch'), 3, 'the two chambers of the Kohanim and the wash room were not all measured');
  assert.ok(count('priestly_kitchens') >= 4 && count('outer_wall') === 4 && count('outer_gates') === 3 && count('inner_gates') === 3, `only these were measured: ${[...measured.values()].join(', ')}`);
  pass(`On ${measured.size} roofs, with the thirty chambers and the kitchens of the Kohanim, the ma'akeh stands on the roof and rises ten tefachim above it`);

  // The mouldings that follow an open line are whole bodies with every face outward, their two ends as well.
  const body = (method, ...args) => {
    const kit = new Kit('probe', 'har_habayis', {}, () => []);
    const made = [];
    kit.add = (mat, geometry) => made.push(geometry);
    kit[method]('limestone', ...args);
    return made.map(({ attributes: { position } }) => Array.from({ length: position.count / 3 }, (_, t) => {
      const corners = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, t * 3 + k));
      return { corners, normal: new THREE.Triangle(...corners).getNormal(new THREE.Vector3()) };
    }));
  };
  const profile = [[0.5, 0], [0.5, 2], [-0.5, 2], [-0.5, 0]];
  for (const [axis, line] of [['x', [[-3, 7], [9, 7]]], ['x', [[9, 7], [-3, 7]]], ['z', [[7, -3], [7, 9]]], ['z', [[7, 9], [7, -3]]]]) {
    for (const triangles of [...body('course', line, 5, profile), ...body('maakeh', line, 5, 1.7)]) {
      for (const [end, out] of [[-3, -1], [9, 1]]) {
        const cap = triangles.filter(({ corners }) => corners.every((c) => Math.abs(c[axis] - end) < 0.05));
        assert.ok(cap.length >= 2, `a course along ${axis} has no end at ${end}`);
        for (const { normal } of cap) assert.ok(normal[axis] * out > 0.999, `the end of a course at ${axis} = ${end} looks inward: ${normal.toArray()}`);
      }
    }
  }
  for (const line of [[[0, 0], [10, 0], [10, 10]], [[0, 0], [0, 10], [-10, 10], [-10, 3]]]) {
    for (const triangles of [...body('course', line, 5, profile), ...body('maakeh', line, 5, 1.7)]) {
      // Each edge is walked once in each direction, so no face is turned against its neighbours.
      const edges = new Map();
      const id = (c) => c.toArray().map((v) => v.toFixed(3)).join();
      for (const { corners } of triangles) for (let k = 0; k < 3; k++) {
        const [a, b] = [id(corners[k]), id(corners[(k + 1) % 3])];
        edges.set(`${a} ${b}`, (edges.get(`${a} ${b}`) ?? 0) + 1);
      }
      for (const [edge, n] of edges) assert.equal(edges.get(edge.split(' ').reverse().join(' ')), n, `a course with corners is not closed at ${edge}`);
      assert.ok(triangles.reduce((sum, { corners: [a, b, c] }) => sum + a.dot(b.clone().cross(c)), 0) > 0, 'a course with corners is inside out');
    }
  }
  pass('A course and a ma\'akeh along an open line are closed bodies, with both ends facing outward');

  // ── 2. Flat lintels, and nothing in the clear passage of 10 × 20 amos ─────────────────────────────────────────
  console.log('2. Gatehouse portals...');
  const inGate = ({ side, face, floor: y }, [d0, d1], [y0, y1], [w0, w1]) => {
    const sign = side === 'north' ? -1 : 1;
    const depth = [sign * (face - d1), sign * (face - d0)].sort((a, b) => a - b);
    const width = [w0, w1];
    return side === 'east' ? [...depth, y + y0, y + y1, ...width] : [...width, y + y0, y + y1, ...depth];
  };
  const isWater = (mesh) => /water|stream|ribbon/i.test(`${mesh.name} ${mesh.material.name}`);
  for (const gateEilim of ['gatehouse', 'sixty_amos']) {
    read({ gateEilim });
    for (const gate of GATES) {
      // The kerbs of the stream, up to 0.38 amos high, run through the eastern gates, and the cheeks of the steps end at 4.95.
      const inside = inBox(inGate(gate, [-1.1, 51.1], [0.42, 19.97], [-4.94, 4.94]), isWater);
      assert.equal(inside.length, 0, `${gateEilim}, ${gate.id}: ${inside.length} triangles in the passage: ${names(inside)}`);
      // The underside of the lintel, close behind each front, is as high at the jamb as in the middle. Under an arch it is not.
      for (const depth of [-0.2, 0.6, 49.4, 50.2]) {
        const slab = inBox(inGate(gate, [depth - 0.05, depth + 0.05], [5, 22], [-4.95, 4.95]));
        const at = gate.side === 'north' ? -(gate.face - depth) : gate.face - depth;
        for (const w of [-4.9, -2.5, 0.05, 2.5, 4.9]) {
          const soffit = heightsAt(slab, ...(gate.side === 'east' ? [at, w] : [w, at])).at(-1) - gate.floor;
          assert.ok(Math.abs(soffit - 20) < 0.03, `${gateEilim}, ${gate.id}: the lintel is ${soffit?.toFixed(2)} amos high at depth ${depth}, ${w} from the middle`);
        }
      }
      // The shafts of the pillars of sixty amos end 0.86 before the front. No course of the lintel stands out past them.
      for (const front of [[-1.6, -0.87], [50.87, 51.6]]) {
        const proud = inBox(inGate(gate, front, [19.95, 22.15], [-8.7, 8.7]), (mesh) => /palm/.test(mesh.name));
        assert.equal(proud.length, 0, `${gateEilim}, ${gate.id}: ${names(proud)} stands out before the Eilim at the height of the lintel`);
      }
    }
  }
  read();
  // Each course of the lintel is longer than the one below it by an amah on either side.
  for (const gate of GATES) {
    for (const [y, reach] of [[20.44, 6.05], [21, 7.05], [21.95, 8.05]]) {
      const course = inBox(inGate(gate, [-0.7, -0.45], [y - 0.02, y + 0.02], [0, 12.4]));
      const across = gate.side === 'east' ? 2 : 0;
      const far = Math.max(...course.flatMap(({ p }) => [p[across], p[across + 3], p[across + 6]]).filter((v) => v < 9));
      assert.ok(Math.abs(far - reach) < 0.12, `${gate.id}: the lintel course at ${y} reaches ${far.toFixed(2)}, not ${reach}`);
    }
  }
  pass('Six gates, both fronts: flat lintel at exactly 20 amos in three stepped courses, passage clear in both Eilim readings');

  // ── 3. Side walls and galleries of Ezras Nashim ───────────────────────────────────────────────────────────────
  console.log('3. Ezras Nashim walls and galleries...');
  read({ ezrasNashim: 'included' });
  for (const s of [-1, 1]) {
    const name = s < 0 ? 'north' : 'south';
    const z = (a, b) => [s * a, s * b].sort((p, q) => p - q);
    // The inner and the outer face of the wall, looked at square on: turn the triangles so that z becomes the height.
    const faces = inBox([102.6, 183.4, 0.2, 13.9, ...z(64.9, 67.6)]).map(({ p, ...rest }) => ({ ...rest, p: [p[0], p[2], p[1], p[3], p[5], p[4], p[6], p[8], p[7]] }));
    for (let x = 103; x < 183.4; x += 0.8) {
      for (const y of [0.6, 3, 5.6, 7.4, 9.6, 12]) {
        const hits = heightsAt(faces, x + 0.013, y + 0.017).map(Math.abs);
        assert.ok(hits.some((v) => v > 67.4) && hits.some((v) => v < 65.1), `${name} wall is open at (${x.toFixed(1)}, ${y})`);
      }
    }
    // The floor of the gallery, and a rail of ten tefachim along its edge and across both ends.
    const gallery = inBox([124.5, 161.5, deck - 0.2, 10, ...z(60.8, 65.2)]);
    const topAt = (x, depth) => heightsAt(gallery, x, s * depth).find((v) => v < 9.5) ?? -Infinity;
    let rail = Infinity;
    for (let x = 125.6; x < 160.5; x += 0.25) {
      const step = topAt(x, 63);
      assert.ok(Math.abs(step - 6.6) < 0.01, `${name} gallery: floor at ${step} at x = ${x}`);
      rail = Math.min(rail, topAt(x, 61.18) - step);
    }
    for (const x of [125.22, 160.78]) for (let depth = 61.6; depth < 64.9; depth += 0.3) rail = Math.min(rail, topAt(x, depth) - 6.6);
    assert.ok(rail >= TEN_TEFACHIM, `${name} gallery: the rail is only ${rail.toFixed(2)} amos high`);
  }
  pass('North and south walls are closed, and each gallery runs unbroken from x = 125 to 161 behind a rail of over ten tefachim');

  // ── 4. The spring below the fifteen steps ─────────────────────────────────────────────────────────────────────
  console.log('4. Spring conduit...');
  const drum = (x, z) => {
    const r = Math.hypot(x - courtWest, z);
    return x >= courtWest ? NASHIM_STEPS.treads.find(({ radius }) => r <= radius)?.top : undefined;
  };
  for (const [stream, y0, halfWidth] of [['thread_to_river', 0.1, 0.56], ['devir_origin_wide', 0.3, 1.45]]) {
    const options = { ezrasNashim: 'included', ...(stream === 'devir_origin_wide' ? { yechezkel47Stream: stream } : {}) };
    for (const nikanorStepsCurve of [DEFAULT_SHITTAH.nikanorStepsCurve, 'tiferes_full_width']) {
      read({ ...options, nikanorStepsCurve });
      const blocked = inBox([113, 124, y0, 0.45, 3 - halfWidth, 3 + halfWidth], isWater);
      assert.equal(blocked.length, 0, `${stream}: ${blocked.length} triangles in the way of the water: ${names(blocked)}`);
      const open = inBox([113, 121.5, 0.42, 0.85, 2.3, 3.7], isWater);
      assert.equal(open.length, 0, `${stream}: the vault is closed: ${names(open)}`);
      // And on through the east gate of the court.
      const gate = inBox([180, 190, y0, 5, 3 - halfWidth, 3 + halfWidth], isWater);
      assert.equal(gate.length, 0, `${stream}: ${names(gate)} in the east gate`);
      // The water is there, all the way out of the vault.
      const water = trianglesIn(roots, [113, 124, 0.05, 0.4, 2.5, 3.5], AMAH, (mesh) => !isWater(mesh));
      for (let x = 113.5; x < 124; x += 0.5) assert.ok(heightsAt(water, x, 3).length, `${stream}: no water at x = ${x}`);
      // Nothing of the raised banks stands up through the landing.
      const landing = inBox([100.6, 110.5, 4.1, 5.5, 1, 5]);
      assert.equal(landing.length, 0, `${stream}: ${names(landing)} above the landing`);
    }
    read(options);
    // The steps beside the vault are whole, and the bridge over it is level with the eleventh.
    const steps = inBox([100, 121.5, 0.2, 5, -21, 21]);
    for (const z of [-15, -8, -2, 0.3, 5.7, 9, 16]) {
      for (let x = 100.8; drum(x, z); x += 0.31) {
        const top = heightsAt(steps, x, z)[0];
        const [low, high] = [drum(x + 0.05, z) ?? 0, drum(Math.max(100, x - 0.05), z)];
        assert.ok(top > low - 0.02 && top < high + 0.03, `step at (${x.toFixed(2)}, ${z}): ${top?.toFixed(2)}, expected ${low.toFixed(2)} to ${high.toFixed(2)}`);
      }
    }
    for (const z of [1, 2, 3, 4, 5]) assert.ok(Math.abs(heightsAt(steps, 119.5, z)[0] - 1.312) < 0.02, `no bridge over the water at z = ${z}`);
  }
  read({ yechezkel47Stream: 'devir_origin_wide' });
  assert.ok(inBox([102, 106, 4.1, 4.4, 1, 5]).length > 0, 'without Ezras Nashim the banks of the wide stream stay on the gate steps');
  pass('The water runs through an open vault under the steps and out of the east gate, in both widths of the stream');

  // ── 5. The courts, and everybody who sits, stands or walks in Ezras Nashim ────────────────────────────────────
  console.log('5. Courts and walkers...');
  const life = buildHarHabayisLife(materials);
  life.setEra('bayis_shlishi');
  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  walk.setShittah({ ...DEFAULT_SHITTAH, ezrasNashim: 'included' });
  life.setEzrasNashim(true);
  const eye = new THREE.Vector3(0, 1e4, 0); // far from everybody, so that nobody turns aside for the viewer
  const LAST = 1200;
  const listed = () => {
    const keys = ['persona:arc_ascending_judge:0', 'persona:arc_pilgrim_errand:0', ...HAR_HABAYIS_STATIONS.flatMap(({ id }) => Array.from({ length: LAST }, (_, i) => `${id}:${i}`))];
    return keys.filter((key) => life.getPersonWorldState(key));
  };
  const chambers = [[102.5, 124.5], [161.5, 183.5]];
  const inChamber = (x, z, margin) => Math.abs(z) > 43 - margin && Math.abs(z) < 65 + margin && chambers.some(([a, b]) => x > a - margin && x < b + margin);
  const troubles = new Map();
  let samples = 0;
  for (const [preset, holy] of [['midday', false], ['twilight', false], ['midday', true]]) {
    life.setTimeOfDay(preset);
    life.setHolyDay(holy);
    const people = listed();
    assert.ok(people.length > (preset === 'twilight' ? 20 : 100) && !people.some((key) => key.endsWith(`:${LAST - 1}`)), `${preset}: ${people.length} people found`);
    for (const key of people) {
      let still = 0, last = null;
      const round = key.startsWith('persona:') ? 1500 : 420; // long enough for each to come round again
      for (let t = 0; t < round && still < 6; t += 1.7) {
        const { x: wx, y: wy, z: wz, stationId } = life.getPersonWorldState(key, t, eye);
        const [x, y, z] = [wx / AMAH, wy / AMAH, wz / AMAH];
        samples++;
        still = last && Math.hypot(last[0] - x, last[1] - z) < 0.01 ? still + 1 : 0;
        last = [x, z];
        const note = (what) => { if (!troubles.has(`${key} ${what}`)) troubles.set(`${key} ${what}`, `${preset}${holy ? ' (Yom Tov)' : ''}, ${key} at (${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}), t = ${t.toFixed(0)}: ${what}`); };
        if (x < courtWest || x > courtEast || Math.abs(z) > half) continue;
        const step = drum(x, z);
        if (step !== undefined && (y < step - 0.3 || y > step + 0.6)) note(`feet at ${y.toFixed(2)} on a step at ${step.toFixed(2)}`);
        if (step === undefined && Math.abs(y - floor) > 0.6) note(`feet at ${y.toFixed(2)} above the pavement`);
        if (Math.abs(z) > half - wall) note('in the closed side wall');
        if (Math.abs(z) < westOpening || x > courtWest + wall) { if (walk.blocked(x, z, Math.max(y, step ?? floor))) note('in a wall or a post'); }
        else note('in the west wall');
        if (stationId === 'har_courts_23' && !key.startsWith('persona:') && (inChamber(x, z, 1) || step !== undefined)) note('a judge in a chamber or on the steps');
      }
    }
  }
  assert.equal(troubles.size, 0, `${troubles.size} people out of place in Ezras Nashim:\n    ${[...troubles.values()].slice(0, 40).join('\n    ')}`);

  // The canopy over the court that sits in the open: every rod lies on the caps of its stone posts, and none is elsewhere.
  const post = { bays: 6, rows: [[6.7, 5], [9.2, 5.5]] };
  for (const [nashim, [cx, cy, cz], turn] of [[false, [108, 0, -31], -Math.PI / 2], [true, [143, 0.07, -49.6], Math.PI]]) {
    life.setEra('bayis_shlishi');
    life.setEzrasNashim(nashim);
    life.setTimeOfDay('midday');
    life.setHolyDay(false);
    life.update(1);
    life.group.updateMatrixWorld(true);
    const at = `the canopy${nashim ? ' with Ezras Nashim' : ''}`;
    const [bronze, stone] = ['bronze', 'stone'].map((name) => life.group.getObjectByName(`har-habayis: ${name}`));
    assert.ok(bronze?.material === materials.corinthianBronze && bronze.visible && stone?.visible, `${at}: no bronze or no stone is drawn`);
    const { position } = bronze.geometry.attributes;
    const metal = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(bronze.matrixWorld).divideScalar(AMAH));
    // The Mizbeach stands at the middle of the world. The rods once lay there.
    assert.equal(metal.filter(({ x, z }) => Math.hypot(x, z) < 20).length, 0, `${at}: bronze of Har HaBayis at the Mizbeach`);
    const near = metal.filter(({ x, y, z }) => Math.hypot(x - cx, z - cz) < 9.6 && y > cy + 4.5);
    const posts = [];
    for (const [r, y] of post.rows) for (let i = 0; i <= post.bays; i++) {
      const [lx, lz] = [r * Math.cos((i / post.bays) * Math.PI), r * Math.sin((i / post.bays) * Math.PI)];
      posts.push([cx + lx * Math.cos(turn) + lz * Math.sin(turn), cy + y, cz - lx * Math.sin(turn) + lz * Math.cos(turn)]);
    }
    assert.ok(near.every(({ x, y, z }) => y < cy + 5.6 && Math.hypot(x - cx, z - cz) < 9.3), `${at}: a rod stands out from it`);
    for (const [x, y, z] of posts) {
      const cap = heightsAt(trianglesIn([stone], [x - 0.05, x + 0.05, y - 1, y + 1, z - 0.05, z + 0.05], AMAH), x + 0.013, z + 0.017)[0];
      const ends = near.filter((v) => Math.hypot(v.x - x, v.z - z) < 0.09);
      const low = Math.min(...ends.map((v) => v.y));
      assert.ok(ends.length >= 15 && low <= cap + 1e-3 && low > cap - 0.05, `${at}: over the post at (${x.toFixed(1)}, ${z.toFixed(1)}), whose cap ends at ${cap?.toFixed(3)}, the rods begin at ${low.toFixed(3)}`);
    }
  }
  pass('In both plans the bronze rods of the canopy lie on the caps of its fourteen posts, and no bronze is left at the Mizbeach');

  // The seats of all three courts: whole half rings, clear of the steps, the chambers and the walls.
  life.setTimeOfDay('midday');
  life.setHolyDay(false);
  for (const nashim of [false, true]) {
    life.setEzrasNashim(nashim);
    walk.setShittah({ ...DEFAULT_SHITTAH, ...(nashim ? { ezrasNashim: 'included' } : {}) });
    for (const station of ['har_courts_23', 'har_sanhedrin_71']) {
      const seats = Array.from({ length: LAST }, (_, i) => life.getPersonWorldState(`${station}:${i}`)).filter(Boolean).map(({ x, y, z }) => [x / AMAH, y / AMAH, z / AMAH]);
      assert.ok(seats.length >= (station === 'har_courts_23' ? 46 : 71), `${station}: only ${seats.length} seats`);
      for (const [x, y, z] of seats) {
        const at = `${station}${nashim ? ' with Ezras Nashim' : ''}: (${x.toFixed(1)}, ${z.toFixed(1)})`;
        assert.ok(!walk.blocked(x, z, y), `${at} is in a wall`);
        if (!nashim) continue;
        assert.ok(Math.hypot(x - courtWest, z) > 20.5 + 3 || x < courtWest, `${at} is by the fifteen steps`);
        assert.ok(!inChamber(x, z, 2), `${at} is in a corner chamber`);
      }
      if (nashim && station === 'har_courts_23') {
        const court = seats.filter(([x]) => x > courtWest && x < courtEast);
        assert.ok(court.length >= 26, `the court of the Azarah has ${court.length} people inside Ezras Nashim`);
      }
    }
  }
  pass(`Nobody stands in a wall, a post or a step (${samples} places of all walkers), and the courts of 23 and of 71 are clear`);

  // ── 6. The watch at night: each torch lights the one who carries it ────────────────────────────────────────────
  console.log('6. Torches of the watch...');
  const fire = life.group.getObjectByName('har-habayis-firelight');
  assert.ok(fire, 'there is no firelight on the watch');
  life.group.traverse((o) => assert.ok(!o.isLight, `${o.name}: the watch has a lamp of its own`));
  // A stock material needs no TSL twin, so WebGPU draws it as WebGL2 does.
  assert.ok(fire.material.isMeshBasicMaterial && fire.material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile, 'the firelight has a shader of its own');
  assert.equal(fire.material.blending, THREE.AdditiveBlending);
  /** Light on the watchman who stands at a place, over his whole height: on the side of his torch, on the other side, and in all. */
  const lightOn = ({ x: wx, y: wy, z: wz, yaw }) => {
    const [x0, y0, z0] = [wx / AMAH, wy / AMAH, wz / AMAH];
    const { position, color } = fire.geometry.attributes;
    const got = { torchSide: 0, farSide: 0, chest: 0, hem: 0, r: 0, g: 0, b: 0 };
    for (const i of new Set(fire.geometry.index.array.subarray(0, fire.geometry.drawRange.count))) {
      const [dx, y, dz] = [position.getX(i) - x0, position.getY(i) - y0, position.getZ(i) - z0];
      if (Math.hypot(dx, dz) > 1.1 || y < -0.5 || y > 5) continue;
      const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)];
      const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      // Two of the patrol walk side by side, so only the two sides of the head itself are read.
      if (y > 2.9 && Math.hypot(dx, dz) < 0.45 && Math.abs(side) > 0.12) got[side < 0 ? 'torchSide' : 'farSide'] = Math.max(got[side < 0 ? 'torchSide' : 'farSide'], r);
      if (y > 1.8 && y < 2.8) got.chest = Math.max(got.chest, r);
      if (y < 0.5) got.hem = Math.max(got.hem, r);
      got.r += r; got.g += g; got.b += b;
    }
    return got;
  };
  let bearers = 0;
  for (const [era, nashim] of [['bayis_shlishi', false], ['bayis_shlishi', true], ['bayis_sheni', false]]) {
    life.setEra(era);
    life.setEzrasNashim(nashim);
    life.setTimeOfDay('twilight');
    life.setHolyDay(false);
    life.update(40);
    assert.ok(fire.visible, `${era}: no light falls on the watch at night`);
    if (era === 'bayis_shlishi') {
      // At the east gate the first Levite dozes and the second holds his torch high.
      // Read the actual instance transforms, ignoring the collapsed singeing effect.
      const atPost = (part, state) => {
        const mesh = life.group.getObjectByName(`har-habayis: ${part}`);
        const matrix = new THREE.Matrix4();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          const e = matrix.elements;
          if (Math.hypot(e[0], e[2]) > 0 && Math.hypot(e[12] - state.x / AMAH, e[14] - state.z / AMAH) < 1.5) return e;
        }
        assert.fail(`missing ${part} at the east gate`);
      };
      const sleepy = life.getPersonWorldState('har_watch_24_posts:3');
      const alert = life.getPersonWorldState('har_watch_24_posts:4');
      const body = atPost('sacredRobe', sleepy);
      const head = atPost('sacredHead', sleepy);
      assert.ok(Math.hypot(body[4], body[6]) / body[5] < 0.1, 'sleeping guard tips over from his ankles');
      assert.ok(head[9] < -0.45, 'sleeping guard should bow his head');
      const flame = atPost('flame', alert);
      assert.ok(Math.hypot(flame[12] - alert.x / AMAH, flame[14] - alert.z / AMAH) > 0.9, 'raised torch too close to the face');
      for (const post of [sleepy, alert]) {
        assert.ok(atPost('glow', post)[13] > post.y / AMAH + 0.12, 'torch pool clips the paving trim');
      }
    }
    let asleep = 0;
    for (let i = 0; i < 27; i++) {
      const at = `${era}${nashim ? ' with Ezras Nashim' : ''}, watchman ${i}`;
      const state = life.getPersonWorldState(`har_watch_24_posts:${i}`) ?? (i === 0 ? life.getPersonWorldState('persona:ish_har_habayis') : null);
      assert.ok(state, `${at} is missing`);
      const { torchSide, farSide, chest, hem, r, g, b } = lightOn(state);
      assert.ok(chest > 0.04, `${at} stands in the dark: ${chest.toFixed(3)} on his chest`);
      assert.ok(r > g && g > b, `${at}: the light is not warm`);
      bearers++;
      // The one who sleeps lets his head and his torch hang down. The Ish Har HaBayis has the flames before him.
      if (torchSide < 0.04 || hem > chest) asleep++;
      else if (i) assert.ok(torchSide > farSide, `${at}: the side of the torch is not the brighter one`);
    }
    assert.ok(asleep <= 1, `${era}: ${asleep} watchmen have no light on their faces`);
    const now = fire.geometry.attributes.color.array.slice(0, 3000);
    life.update(40.17);
    assert.ok(now.some((v, i) => Math.abs(v - fire.geometry.attributes.color.array[i]) > 1e-3), `${era}: the light does not flicker`);
    life.setHolyDay(true);
    life.update(41);
    assert.ok(!fire.visible, `${era}: torchlight on a holy night, when no torch is carried`);
    life.setHolyDay(false);
    life.setTimeOfDay('midday');
    life.update(42);
    assert.ok(!fire.visible, `${era}: torchlight by day`);
  }
  // The sculpted figure that takes the place of a watchman near the viewer. A stand-in with one bone will do.
  {
    const mount = new THREE.Group();
    const heroes = Object.assign(new THREE.Group(), { name: 'har-habayis-near-heroes' });
    const figure = new THREE.Group();
    figure.userData.personKey = 'watchman';
    const body = new THREE.CylinderGeometry(0.4, 0.4, 3.6, 16, 12).translate(0, 1.8, 0);
    const corners = body.attributes.position.count;
    body.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(corners * 4), 4));
    body.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: corners * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const robe = new THREE.SkinnedMesh(body, new THREE.MeshStandardMaterial({ color: 0x8090c0 }));
    const bone = new THREE.Bone();
    robe.add(bone);
    robe.bind(new THREE.Skeleton([bone]));
    mount.add(heroes);
    heroes.add(figure);
    figure.add(robe);
    figure.position.set(20, 0, -7);
    const light = createFirelight(mount);
    // The WebGPU bridge draws a shape in plain white if it has no colours when it first meets it.
    assert.ok(mount.getObjectByName('har-habayis-firelight').geometry.hasAttribute('color'), 'the firelight has no colours before the first night');
    const torch = { own: true, seed: 1, power: 1, flames: new Float64Array([20 - 0.55, 3.48, -7 + 0.69]) };
    light.begin(1);
    light.hero('watchman', torch, true);
    light.end();
    const skin = robe.children.find((o) => o.isSkinnedMesh);
    assert.ok(skin?.visible && skin.skeleton === robe.skeleton && skin.geometry.attributes.position === body.attributes.position, 'no light on the sculpted watchman');
    assert.ok(skin.material.isMeshBasicMaterial && skin.material.color.r > skin.material.color.b, 'the light on the sculpted watchman is not warm');
    const { position, normal } = body.attributes;
    const { color } = skin.geometry.attributes;
    const best = { near: 0, away: 0, low: 0 };
    for (let i = 0; i < corners; i++) {
      const toFlame = normal.getX(i) * -0.55 + normal.getZ(i) * 0.69;
      const where = position.getY(i) < 0.4 ? 'low' : toFlame > 0.4 ? 'near' : toFlame < -0.4 ? 'away' : null;
      if (where) best[where] = Math.max(best[where], color.getX(i));
    }
    assert.ok(best.near > 0.4 && best.low < best.near / 3 && best.away < best.near / 6, `light on the sculpted watchman: ${JSON.stringify(best)}`);
    // A new person gets another hat, beard or staff. The light on the old one goes with it, also if it hangs in a group.
    const beard = new THREE.Group();
    const hair = new THREE.Mesh(body, new THREE.MeshStandardMaterial());
    figure.add(beard.add(hair));
    light.begin(1.5);
    light.hero('watchman', torch, true);
    const glow = hair.children[0];
    assert.ok(glow?.visible && skin.visible, 'no light on the beard of the sculpted watchman');
    let freed = 0;
    glow.material.addEventListener('dispose', () => { freed++; });
    beard.removeFromParent();
    light.begin(2);
    light.end();
    assert.ok(freed === 1 && !glow.parent && hair.children.length === 0, 'the light on a beard that was taken off is kept');
    assert.ok(robe.children.includes(skin), 'the light on the robe was thrown away with the beard');
    assert.ok(!skin.visible, 'the light stays on a figure that carries no torch');
    // Parts that are drawn many times have both masks. The hair and the trim take their own colour in this light, each by its mask.
    const plain = (hairMask, trimMask) => {
      const part = new THREE.SphereGeometry(0.4, 8, 6);
      const n = part.attributes.position.count;
      for (const [name, value, size] of [['color', 1, 3], ['aDye', 0, 1], ['aHairMask', hairMask, 1], ['aTrimMask', trimMask, 1]]) part.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(n * size).fill(value), size));
      part.setAttribute('aAltColor', new THREE.InstancedBufferAttribute(new Float32Array([0.1, 0.1, 0.1]), 3));
      light.begin(3);
      light.part(part, new THREE.Matrix4().makeTranslation(20, 3, -7).elements, 0, null, torch);
      light.end();
      const { color, position } = mount.getObjectByName('har-habayis-firelight').geometry.attributes;
      for (const { array } of [color, position]) assert.equal(array.length % 3, 0, 'a buffer of the firelight ends in the middle of a corner');
      return Math.max(...color.array.slice(0, n * 3));
    };
    const [bare, dark, trimmed] = [plain(0, 0), plain(1, 0), plain(0, 1)];
    assert.ok(bare > 0.05 && Math.abs(dark / bare - 0.1) < 1e-3 && Math.abs(trimmed / bare - 0.1) < 1e-3, `light on bare, on hair and on trim: ${[bare, dark, trimmed]}`);
    light.dispose();
    assert.ok(!robe.children.includes(skin) && body.attributes.position, 'the light was not taken off');
  }
  pass(`${bearers} watchmen in three plans, with the Ish Har HaBayis, stand in warm light from their torches, without a lamp or a shader`);

  // ── 7. The plan itself ────────────────────────────────────────────────────────────────────────────────────────
  assert.deepEqual(validateBlueprint(240), [], 'validateBlueprint(240)');
  pass('validateBlueprint(240) = []');

  life.dispose();
  visuals.dispose();
  vessels.dispose();
  arch.dispose();
  console.log('\nALL PARAPET, LINTEL AND EZRAS NASHIM CHECKS PASSED.');
} finally {
  for (const [name, descriptor] of before) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
  await vite.close();
}

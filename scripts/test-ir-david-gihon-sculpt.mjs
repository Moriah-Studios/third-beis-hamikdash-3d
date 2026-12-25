/**
 * Ir David, the Kidron slope and the spring: each find at its surveyed place and height, on ground that was cut for it, while
 * Har HaBayis and the Southern Steps stay exactly where they were.
 *
 * It builds the city, the tunnel, the ground and the drawing of water at the Shiloach in the four eras of Yerushalayim, and
 * measures them. The last part, and the houses of cityErasJerusalem.ts, need the edits to other files that go with this change.
 * While those are missing, it prints SKIP.
 *
 *   node scripts/test-ir-david-gihon-sculpt.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createServer, parseAst, transformWithOxc } from 'vite';
import { findCoplanarOverlaps } from './audit-coplanar.mjs';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
// Without a browser the photograph of today's city and the pictures of the materials cannot load. Only those messages are expected.
const warn = console.warn;
console.warn = (...words) => { if (!/^Modern aerial Jerusalem failed|^Texture .* did not load/.test(String(words[0]))) warn(...words); };

const ERAS = ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
const failures = [];
const check = async (name, run) => {
  try {
    const note = await run();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 8).join('\n        ')}`);
  }
};

// ---------------------------------------------------------------------------
// The survey. The Even HaShtiyah is at 31.77808° N, 35.23539° E and stands at x = -59.52, z = 0. `y = 0` is 743 m above the sea.
// ---------------------------------------------------------------------------
const world = (north, east) => [
  -59.52 + (east - 35.23539) * 111320 * Math.cos((31.77808 * Math.PI) / 180),
  (31.77808 - north) * 110870,
];
const SEA = 743;
const SURVEY = {
  // Published plans of the spring differ by up to 25 m.
  gihon: { at: world(31.7731, 35.2366), reach: 30, above: 636 },
  steppedStone: { at: world(31.7738, 35.236), reach: 25 },
  // The mouth, from the map of today's city. The map is good to about 10 m.
  siloam: { at: world(31.7709, 35.2346), reach: 12, above: 635.7 },
  // Three published places of the great stepped pool.
  pool: { at: [world(31.7706, 35.2351), world(31.77056, 35.235), world(31.7704, 35.23512)], reach: 12 },
};

/** Heights in millimetres of the commit before this change (651a62cf): the smooth curve, the fine net and the coarse net. */
const BASE = {
  mount: `
    -16614 -16592 -15601 -440 -554 -896 -3054 -3074 -3423 -5637 -5633 -5631 -6385 -6376 -6353 -8455 -8485 -8494 -15859 -15858 -15846 -22821 -22767
    -22749 -23511 -23471 -23419 -21347 -21344 -21332 -21429 -21434 -21461 -22978 -22985 -23030 -24304 -24302 -24297 -23133 -23138 -23188 -24388 -24403
    -24430 -29649 -29676 -29734 -38306 -38297 -38293 -45552 -45456 -45331 -28616 -28445 -29340 -26299 -25984 -25500 -25632 -25193 -24654 -24351 -23996
    -23456 -34156 -34128 -33974 -32029 -32009 -32173 -28822 -28554 -29533 -22060 -22055 -22056 -19222 -19195 -19169 -17931 -17905 -17799 -16963 -16965
    -16969 -16369 -16375 -16387 -16512 -16512 -16513 -16546 -16535 -16461 -16242 -16233 -16164 -16197 -16182 -16058 -5733 -5592 -5446 -10607 -10579
    -10546 -11465 -11473 -11902 -11596 -11586 -11566 -11803 -11804 -11807 -13012 -13012 -13015 -15887 -15881 -15873 -19681 -19685 -19696 -6158 -5913
    -5684 -9844 -9842 -9848 -9903 -9900 -9899 -9803 -9803 -9801 -10243 -10243 -10243 -11344 -11344 -11344 -14033 -14035 -14037 -17930 -17933 -17958
    -6374 -6372 -6370 -8823 -8807 -8787 -8844 -8864 -8887 -9277 -9277 -9277 -10230 -10230 -10230 -13452 -13452 -13452 -17161 -17161 -17161 -18576
    -18579 -18596 -6756 -6757 -6778 -8135 -8146 -8185 -8339 -8347 -8363 -8404 -8404 -8404 -8782 -8782 -8782 -18798 -18798 -18798 -18168 -18168 -18168
    -19696 -19697 -19697 -9607 -9608 -9693 -10596 -10599 -10636 -10788 -10787 -10801 -12700 -12700 -12700 -19837 -19837 -19837 -21140 -21140 -21140
    -19118 -19118 -19118 -20546 -20549 -20558 -17401 -17395 -17384 -17120 -17133 -17126 -15474 -15472 -15469 -16914 -16918 -16926 -21166 -21166 -21166
    -21322 -21322 -21322 -19995 -19995 -19999 -23979 -23983 -23987`,
  doubleGate: `
    -24863 -24283 -24027 -23673 -23681 -24371 -20845 -20909 -23187 -21392 -21722 -22489 -22659 -22947 -24659 -24329 -24947 -28138 -24975 -24737 -22853
    -23841 -23356 -23044 -21108 -22100 -23104 -21831 -21833 -23086 -23280 -23371 -23561 -24962 -25567 -27872 -25640 -25325 -23563 -24452 -23929 -22711
    -21653 -22367 -22640 -22290 -22273 -23309 -23663 -23632 -23964 -25257 -26272 -27501 -25742 -25236 -24308 -24610 -24473 -22955 -21815 -21990 -22047
    -22389 -22550 -23074 -23731 -23741 -24059 -25307 -26281 -26939`,
  tripleGate: `
    -26146 -25629 -25239 -24969 -24990 -23632 -21950 -22159 -22021 -22329 -22549 -22818 -23658 -23690 -23932 -25211 -25840 -26146 -26256 -25814 -25366
    -25174 -25189 -23880 -22333 -22482 -22395 -22829 -22996 -23201 -24084 -24094 -24261 -25442 -26089 -26472 -26732 -26288 -25461 -25781 -25640 -24255
    -23046 -23154 -23173 -23530 -23670 -24007 -24681 -24676 -24828 -25860 -26636 -27430 -27415 -27119 -25774 -26412 -25952 -24870 -23672 -24205 -24453
    -24169 -24153 -24885 -25330 -25329 -25403 -26474 -27005 -28436`,
  saddle: `
    -31977 -31955 -32186 -33788 -33797 -33745 -27860 -27475 -27712 -25395 -24900 -23204 -25851 -25353 -24005 -26357 -26223 -24593 -27475 -27056 -26560
    -42811 -42698 -42256 -48074 -48073 -48056 -50396 -50383 -50423 -52894 -52835 -52782 -34238 -34244 -34256 -38104 -38143 -38187 -25488 -25575 -28099
    -23842 -23891 -23851 -24030 -24052 -24224 -24930 -24937 -25006 -26578 -27370 -28819 -47197 -47048 -46067 -50858 -50830 -50751 -51541 -51561 -51591
    -52383 -52398 -52394 -38454 -38443 -38435 -42642 -42662 -42632 -42495 -42259 -40793 -42383 -41746 -40954 -43349 -42980 -42590 -43490 -43048 -42689
    -44818 -44716 -43786 -52291 -52037 -51930 -52905 -52900 -52829 -52773 -52800 -52813 -53087 -52973 -52910 -41624 -41655 -41834 -46504 -46466 -46436
    -50523 -50454 -49714 -52351 -51980 -51728 -53550 -53287 -53088 -53500 -53248 -53197 -54457 -54294 -53479 -55324 -55307 -54782 -54728 -54706 -54688
    -54186 -54202 -54271 -53845 -53820 -53552`,
};
function places({ perimeter, ...gates }, yaw) {
  const out = { mount: [], doubleGate: [], tripleGate: [], saddle: [] };
  perimeter.forEach(([ax, az], i) => {
    const [bx, bz] = perimeter[(i + 1) % perimeter.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 45));
    for (let k = 0; k < n; k++) out.mount.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  });
  for (let x = -140; x <= 100; x += 48) for (let z = -220; z <= 130; z += 50) out.mount.push([x, z]);
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  // `u` metres across and `d` metres out from the middle of each gate, over the whole flight and the ground below it.
  for (const gate of ['doubleGate', 'tripleGate']) for (const u of [-24, -8, 8, 24]) for (const d of [1, 9, 17, 25, 33, 41]) {
    out[gate].push([gates[gate][0] + u * cos + d * sin, gates[gate][1] - u * sin + d * cos]);
  }
  for (const z of [250, 280, 310, 336]) for (let x = -160; x <= 220; x += 38) out.saddle.push([x, z]);
  return out;
}

let city;
const kept = [];
try {
  const scene = await load('engine/scene');
  const { terrainHeightAt, drawnTerrainHeightAt } = scene;
  const mount = await load('data/herodianMount');
  const tunnelData = await load('data/chizkiyahuTunnel');
  const { CHIZKIYAHU_TUNNEL_POINTS: path, GIHON, POOLSIDE, SHILOACH, SHILOACH_INLET, SHILOACH_POOL, SHILOACH_RUNNEL, SPRING_POOL, TUNNEL_LENGTH,
    springSteps, vaultHeight, chizkiyahuTunnelInfo, earlyBasinHeight } = tunnelData;
  const { buildChizkiyahuTunnel } = await load('builders/chizkiyahuTunnel');
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const { COMPASS_ROWS, ERA_PINS } = await load('builders/contextPinsAndHorizon');
  const { EZRA_WALL, FIRST_WALL, RISHON_WALLS, insideCityWalls } = await load('builders/jerusalemWalls');
  const { sourceIdOf } = await load('engine/sourceTags');
  const { AMAH } = await load('data/dimensions');
  const { AMAH_STANDARDS } = await load('data/units');
  const SIZES = Object.values(AMAH_STANDARDS).map(({ meters }) => meters);
  const patched = insideCityWalls('bayis_rishon', 10, 600) && !insideCityWalls('bayis_rishon', 60, 600);
  // cityErasJerusalem.ts builds these houses. The patch moves them away from the spring.
  const PATCH_HOUSES = /^(rishon|ezra)-/;
  const placedOf = (meshes) => (patched ? meshes : meshes.filter(({ name }) => !PATCH_HOUSES.test(name)));
  const GROUNDS = { smooth: terrainHeightAt, fine: (x, z) => drawnTerrainHeightAt(x, z, false), coarse: (x, z) => drawnTerrainHeightAt(x, z, true) };

  const paints = new Map();
  const materials = new Proxy({}, { get(_, key) {
    if (key === 'linkClone') return () => () => {};
    if (typeof key !== 'string' || key === 'then') return undefined;
    if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ name: key }));
    return paints.get(key);
  } });
  city = buildJerusalemCity(materials, {});
  city.setExistingPlatform(false);
  city.setQuality('high');
  const tunnel = buildChizkiyahuTunnel();
  kept.push(tunnel);
  tunnel.group.updateMatrixWorld(true);
  const tunnelMeshes = () => {
    const found = [];
    tunnel.group.traverseVisible((o) => { if (o.isMesh) found.push(o); });
    return found;
  };
  const visit = async (era) => {
    city.setEra(era);
    tunnel.setEra(era);
    await city.ready;
    city.group.updateMatrixWorld(true);
    const found = [];
    city.group.traverseVisible((o) => { if (o.isMesh && o.geometry.getAttribute('position')) found.push(o); });
    return found;
  };
  const boxOf = (mesh) => new THREE.Box3().setFromObject(mesh);
  const middle = (mesh) => { const { x, z } = boxOf(mesh).getCenter(new THREE.Vector3()); return [x, z]; };
  const away = ([x, z], [px, pz]) => Math.hypot(x - px, z - pz);
  const down = new THREE.Raycaster();
  const hits = (meshes, x, z, from = 0) => {
    down.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
    return down.intersectObjects(meshes, false);
  };
  const estimated = (mesh) => { for (let o = mesh; o; o = o.parent) if (o.userData.cityLayer) return o.userData.cityLayer === 'estimated'; return false; };

  // -------------------------------------------------------------------------
  console.log('\nHar HaBayis and the way up to it');
  const spots = places(mount.HERODIAN_WORLD_METERS, mount.HERODIAN_WALLS_AMOS.southYaw);
  for (const [part, title] of [['mount', 'the walls and the ground inside of them'], ['doubleGate', 'the steps of the Double Gate'], ['tripleGate', 'the steps of the Triple Gate'], ['saddle', 'the Ophel saddle down to z = 336']]) {
    await check(`No point has moved: ${title}`, () => {
      const old = BASE[part].trim().split(/\s+/).map(Number);
      assert.equal(old.length, spots[part].length * 3);
      spots[part].forEach(([x, z], i) => Object.entries(GROUNDS).forEach(([net, ground], k) => {
        const [was, now] = [old[i * 3 + k], ground(x, z) * 1000];
        assert.ok(Math.abs(was - now) <= 1, `The ${net} ground at (${x.toFixed(1)}, ${z.toFixed(1)}) moved from ${was} to ${now.toFixed(1)} mm`);
      }));
      return `${spots[part].length} places on three grounds`;
    });
  }

  // -------------------------------------------------------------------------
  console.log('\nThe survey');
  await check('The Gichon', () => {
    const off = away([GIHON.x, GIHON.z], SURVEY.gihon.at);
    assert.ok(off <= SURVEY.gihon.reach, `It lies ${off.toFixed(1)} m from its surveyed place`);
    assert.ok(Math.abs(SEA + GIHON.bed - SURVEY.gihon.above) <= 1, `Its bed is ${SEA + GIHON.bed} m above the sea`);
    for (const [net, ground] of Object.entries(GROUNDS)) {
      const y = ground(GIHON.x + 3, GIHON.z);
      assert.ok(y < GIHON.bed && y > GIHON.bed - 1, `The ${net} ground under the pool lies at ${y.toFixed(2)}`);
    }
    return `${off.toFixed(1)} m from the survey, ${(-GIHON.bed).toFixed(1)} m below the Even HaShtiyah`;
  });
  await check('The mouth of the tunnel at the Shiloach', () => {
    const [x, y, z] = path.at(-1);
    const off = away([x, z], SURVEY.siloam.at);
    assert.ok(off <= SURVEY.siloam.reach, `It lies ${off.toFixed(1)} m from its true place`);
    assert.ok(Math.abs(SEA + y - SURVEY.siloam.above) <= 1, `Its bed is ${SEA + y} m above the sea`);
    assert.ok(Math.abs(x - SHILOACH.x) < 1e-6 && Math.abs(z - SHILOACH.z) < 1e-6);
    return `${off.toFixed(1)} m from the survey`;
  });
  await check('The great stepped pool of the Shiloach', () => {
    const { x, z, x0, x1, z0, z1 } = SHILOACH_POOL;
    for (const [px, pz] of SURVEY.pool.at) assert.ok(px > x0 && px < x1 && pz > z0 && pz < z1, `The published place (${px.toFixed(1)}, ${pz.toFixed(1)}) is not in the pool`);
    const mean = [0, 1].map((axis) => SURVEY.pool.at.reduce((sum, at) => sum + at[axis], 0) / SURVEY.pool.at.length);
    const off = away([x, z], mean);
    assert.ok(off <= SURVEY.pool.reach, `Its middle lies ${off.toFixed(1)} m from the middle of the published places`);
    assert.ok(SHILOACH_POOL.rim === SHILOACH.rim && SHILOACH_INLET.x > x0 && SHILOACH_INLET.x < x1);
    return `its middle ${off.toFixed(1)} m from the middle of three published places`;
  });
  await check('The tunnel: length, fall and the high vault before the Shiloach', () => {
    const length = path.slice(1).reduce((sum, [x, y, z], i) => sum + Math.hypot(x - path[i][0], y - path[i][1], z - path[i][2]), 0);
    assert.ok(Math.abs(length - 533) < 0.05 && TUNNEL_LENGTH === 533, `It is ${length.toFixed(2)} m long`);
    const fall = path[0][1] - path.at(-1)[1];
    assert.ok(fall > 0.25 && fall < 0.4, `It falls ${fall.toFixed(2)} m`);
    const high = Math.max(...Array.from({ length: 534 }, (_, d) => vaultHeight(d)));
    assert.ok(high >= 4.85 && high <= 5, `The vault is ${high.toFixed(2)} m high`);
    for (let i = 0; i < path.length; i += 4) for (let j = i + 60; j < path.length; j += 4) {
      assert.ok(away([path[i][0], path[i][2]], [path[j][0], path[j][2]]) > 3.5, 'Two legs of the tunnel run into each other');
    }
    return `${length.toFixed(1)} m, ${high.toFixed(2)} m`;
  });
  await check('No stair of 150 steps: the tunnel starts at the pool of the spring', () => {
    assert.deepEqual(path[0], [GIHON.x, GIHON.bed, GIHON.z]);
    assert.ok(springSteps.length <= 8 && springSteps.every(({ y }) => Math.abs(y - GIHON.bed) <= 0.8), 'Only the few low steps of the pool may remain');
    assert.ok(tunnelData.OPEN_STAIRS * tunnelData.stairRun <= 1);
    tunnel.group.traverse((o) => {
      if (!o.isMesh || !/stair|step|tread/i.test(o.name) || /Shiloach/.test(o.name)) return;
      const { min, max } = boxOf(o);
      assert.ok(max.y - min.y < 4 && (!o.isInstancedMesh || o.count < 20), `${o.name} is a stair of ${(max.y - min.y).toFixed(0)} m`);
    });
    assert.equal(chizkiyahuTunnelInfo(148, 450, 'bayis_rishon', -70), null, 'The old stair is still open');
    for (const pin of Object.values(ERA_PINS).flat()) assert.doesNotMatch(`${pin.desc?.en ?? ''} ${pin.desc?.he ?? ''}`, /\b150\b/, `${pin.id} still speaks of 150 steps`);
  });
  await check('The slope: crest, spring and stream', () => {
    const crest = terrainHeightAt(4, 547), stream = terrainHeightAt(92, 547);
    assert.ok(crest - GIHON.bed > 35 && crest - GIHON.bed < 48, `The crest stands ${(crest - GIHON.bed).toFixed(1)} m over the spring`);
    assert.ok(stream < GIHON.bed - 0.5 && stream > GIHON.bed - 6, `The Kidron runs at ${stream.toFixed(1)}`);
    for (let z = 440; z <= 1300; z += 20) assert.ok(Math.min(...Array.from({ length: 80 }, (_, i) => terrainHeightAt(-120 + i * 4, z + 20))) < Math.min(...Array.from({ length: 80 }, (_, i) => terrainHeightAt(-120 + i * 4, z))) + 1.5, `The valley climbs southward at z = ${z}`);
    return `${(crest - GIHON.bed).toFixed(1)} m of slope`;
  });
  await check('The drawn ground follows the exact ground on the crest and in the valleys', () => {
    const notes = [];
    for (const [net, most, share] of [['fine', 4, 0.97], ['coarse', 7, 0.94]]) {
      let [worst, near, all] = [[0], 0, 0];
      for (let x = -170; x <= 230; x += 8) for (let z = 350; z <= 990; z += 8) {
        // The sides of the pool stand upright.
        if (x > -130 && x < -40 && z > 790 && z < 905) continue;
        const off = Math.abs(terrainHeightAt(x, z) - GROUNDS[net](x, z));
        if (off > worst[0]) worst = [off, x, z];
        all++;
        if (off < 1) near++;
      }
      assert.ok(worst[0] < most, `The ${net} ground is ${worst[0].toFixed(1)} m off at (${worst.slice(1)})`);
      assert.ok(near / all > share, `Only ${((100 * near) / all).toFixed(0)}% of the ${net} ground is within 1 m`);
      notes.push(`${net} ${((100 * near) / all).toFixed(1)}% within 1 m, at most ${worst[0].toFixed(1)} m`);
    }
    return notes.join('; ');
  });

  // -------------------------------------------------------------------------
  console.log('\nThe tunnel');
  await check('Rock covers the vault, on every ground', () => {
    const [v, matrix] = [new THREE.Vector3(), new THREE.Matrix4()];
    let least = Infinity;
    for (const mesh of tunnelMeshes().filter(({ name }) => name === 'Rock-cut vault')) {
      const at = mesh.geometry.getAttribute('position');
      for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i);
        if (mesh.isInstancedMesh) v.applyMatrix4((mesh.getMatrixAt(k, matrix), matrix));
        v.applyMatrix4(mesh.matrixWorld);
        // The first 13 m stand inside the masonry over the spring.
        if (v.x > GIHON.x - 13 && Math.abs(v.z - GIHON.z) < 3.01) continue;
        for (const ground of Object.values(GROUNDS)) least = Math.min(least, ground(v.x, v.z) - v.y);
      }
    }
    assert.ok(least > 0.8 && least < Infinity, `Only ${least.toFixed(2)} m of rock is left over the vault`);
    return `${least.toFixed(2)} m or more`;
  });
  for (const era of ERAS) await check(`${era}: a walker sees his way through the whole tunnel`, async () => {
    const meshes = placedOf([...await visit(era), ...tunnelMeshes()]).filter(({ name }) => name !== 'Gihon water');
    const near = meshes.filter((mesh) => { const { min, max } = boxOf(mesh.isInstancedMesh ? (mesh.computeBoundingBox(), mesh) : mesh); return min.y < -60 && max.x > -150 && min.x < 65 && max.z > 545 && min.z < 815; });
    // From each station to the one 1.2 m on, at three heights.
    let rays = 0;
    for (let i = 0; i + 3 < path.length; i += 12) for (const eye of [0.6, 1.1, 1.62]) {
      const [from, to] = [path[i], path[i + 3]].map(([x, y, z]) => new THREE.Vector3(x, y + eye, z));
      const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to));
      const hit = ray.intersectObjects(near, false)[0];
      assert.ok(!hit, `${hit?.object.name} blocks the tunnel at ${hit?.point.toArray().map((n) => n.toFixed(1))}`);
      rays++;
    }
    // From the valley over the pool into the tunnel, and out at the Shiloach.
    for (const [a, b] of [[[62, GIHON.bed + 1.62, GIHON.z], [40, GIHON.bed + 1.62, GIHON.z]], [[SHILOACH.x, SHILOACH.bed + 1.5, 790], [SHILOACH.x, SHILOACH.bed + 1.5, SHILOACH.z + 3]]]) {
      const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
      const hit = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to)).intersectObjects(near, false)[0];
      assert.ok(!hit, `${hit?.object.name} blocks the way at ${hit?.point.toArray().map((n) => n.toFixed(1))}`);
    }
    return `${rays} lines of sight`;
  });

  // -------------------------------------------------------------------------
  console.log('\nThe finds');
  const LAND = /^(ir-david|gihon|nehemiah|givati|area-g)/;
  const PEOPLE = /aliyah|pilgrim|modern/;
  for (const era of ERAS) {
    const meshes = await visit(era);
    const named = (name) => meshes.filter((mesh) => mesh.name === name);
    if (era === 'bayis_rishon') {
      await check('One Stepped Stone Structure on the crest of Area G, a find', () => {
        const [glacis, ...more] = named('ir-david-rishon-area-g-stone');
        assert.ok(glacis && !more.length);
        const off = away(middle(glacis), SURVEY.steppedStone.at);
        assert.ok(off <= SURVEY.steppedStone.reach, `It stands ${off.toFixed(0)} m from the dig`);
        assert.ok(!estimated(glacis) && sourceIdOf(glacis) === 'area_g_house_of_bullae');
        const { min, max } = boxOf(glacis);
        assert.ok(max.y - min.y > 15, `It is ${(max.y - min.y).toFixed(1)} m high`);
        return `${off.toFixed(1)} m from the survey, ${(max.y - min.y).toFixed(0)} m high`;
      });
      await check('One Spring Tower over the spring, a find', () => {
        const [tower, ...more] = named('ir-david-gihon-spring-tower');
        assert.ok(tower && !more.length && !estimated(tower));
        const top = hits([tower], GIHON.x - 8, GIHON.z)[0]?.point.y;
        assert.ok(top > GIHON.bed + 8 && top < GIHON.bed + 20, `Its top stands at ${top}`);
        return `${(top - GIHON.bed).toFixed(1)} m over the bed`;
      });
      await check('Warren’s Shaft beside the first bend, under the ground, and an estimated house over its steps', () => {
        const [shaft] = named('ir-david-warrens-shaft'), [house] = named('ir-david-warrens-shaft-entrance-stone');
        assert.ok(shaft && house && !estimated(shaft) && estimated(house));
        const { min, max } = boxOf(shaft);
        assert.ok(min.x > -2 && max.x < 30 && min.z > 530 && max.z < 562, 'It is not between the crest and the spring');
        const beside = Math.min(...path.map(([x, , z]) => away([x, z], [22, 557.6])));
        assert.ok(beside > 1.9 && beside < 6, `The shaft is ${beside.toFixed(1)} m from the line of the tunnel`);
        assert.ok(max.y - min.y > 35, 'The steps do not reach the slope inside the wall');
      });
      await check('Warren’s Shaft: one tread follows the other from the door to the shaft, with room to walk', () => {
        const [shaft] = named('ir-david-warrens-shaft');
        // South down the first leg, round the landing and east to the opening in the rock.
        const [top, turn, end] = [[1.5, 533.02], [1.5, 557.6], [20.72, 557.6]];
        const way = [[top, turn], [turn, end]].flatMap(([[ax, az], [bx, bz]]) => {
          const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.03);
          return Array.from({ length: n }, (_, i) => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, bx > ax ? [0, 1] : [1, 0]]);
        });
        const notes = [];
        for (const side of [-0.7, 0, 0.7]) {
          let last = null, treads = 0, room = Infinity;
          for (const [px, pz, [sx, sz]] of way) {
            // At the turn, the files at the side leave the first leg for the second one.
            const [x, z] = [px + sx * side, pz + sz * side];
            const y = hits([shaft], x, z, last === null ? terrainHeightAt(x, z) + 1.5 : last + 1.2)[0]?.point.y;
            assert.ok(y !== undefined, `There is no tread at (${x.toFixed(2)}, ${z.toFixed(2)})`);
            if (last !== null && Math.abs(y - last) > 1e-4) {
              assert.ok(y < last && last - y < 0.45, `A step of ${(last - y).toFixed(2)} m at (${x.toFixed(2)}, ${z.toFixed(2)})`);
              treads++;
            }
            last = y;
            const roof = new THREE.Raycaster(new THREE.Vector3(x, y + 0.05, z), new THREE.Vector3(0, 1, 0)).intersectObject(shaft, false)[0]?.distance ?? Infinity;
            room = Math.min(room, roof);
          }
          assert.ok(Math.abs(last - (GIHON.bed + 12.5)) < 0.02, `The last tread lies at ${last.toFixed(2)}, not at the top of the shaft`);
          assert.ok(room > 1.7, `The roof is ${room.toFixed(2)} m over the steps`);
          notes.push(`${treads} steps`);
        }
        return notes.join(', ');
      });
    } else {
      await check(`${era}: no tower, glacis or shaft of Bayis Rishon is left`, () => {
        assert.deepEqual(meshes.filter(({ name }) => /rishon|spring-tower|area-g|channel-ii|warrens/.test(name)).map(({ name }) => name), []);
      });
    }
    await check(`${era}: nothing is drawn twice, and nothing lies in the plane of something else`, () => {
      // The city holds the tunnel too. `audit-coplanar.mjs` itself builds only the Beis HaMikdash, so the city is measured here.
      const own = meshes.filter((mesh) => { const { min, max } = boxOf(mesh); return max.x > -230 && min.x < 330 && max.z > 340 && min.z < 1000; });
      const tunnelNames = tunnelMeshes().map(({ name }) => name);
      const count = (names, name) => names.filter((other) => other === name).length;
      for (const name of new Set(tunnelNames)) assert.equal(count(own.map((mesh) => mesh.name), name), count(tunnelNames, name), `The city does not hold one tunnel: ${name}`);
      assert.ok(own.some(({ name }) => LAND.test(name)));
      const seen = new Map();
      for (const mesh of own.filter(({ name }) => !PEOPLE.test(name))) {
        const { min, max } = boxOf(mesh);
        const key = [mesh.name.replace(/@.*/, ''), ...min.toArray(), ...max.toArray()].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join();
        assert.ok(!seen.has(key), `${mesh.name} is there twice`);
        seen.set(key, mesh);
      }
      const sites = findCoplanarOverlaps(own.filter(({ name }) => !PEOPLE.test(name))).sites.filter(({ at: [x, , z] }) => x > -230 && x < 330 && z > 340 && z < 1000);
      assert.deepEqual(sites.map(({ area, meshes: [a, b], plane }) => `${a.name} and ${b.name}, ${(area * 1e4).toFixed(0)} cm² at ${plane}`), []);
      return `${own.length} meshes`;
    });
    await check(`${era}: no house stands in the pool, on the way to it or in the bed of the Kidron`, () => {
      const [matrix, p] = [new THREE.Matrix4(), new THREE.Vector3()];
      const placed = placedOf(meshes);
      for (const mesh of placed) if (mesh.isInstancedMesh && /house|dome|villa|roof/.test(mesh.name)) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        p.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
        assert.ok(!(p.x > 40 && p.x < 80 && p.z > 535 && p.z < 575), `${mesh.name} stands at the spring, at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
      }
      for (const [x, z] of [[55, 550], [55, 554], [59, 552], [61.2, 552]]) {
        const top = hits(placed, x, z, -60)[0]?.point.y ?? -Infinity;
        assert.ok(top < GIHON.bed + 0.6, `Something stands in the pool at (${x}, ${z}), up to ${top.toFixed(2)}`);
      }
      assert.ok(SPRING_POOL.water < GIHON.bed + 0.5);
    });
    if (!patched && meshes.some(({ name }) => PATCH_HOUSES.test(name))) console.log(`  SKIP  ${era}: the houses of cityErasJerusalem.ts, because the patch is not applied`);
    if (era === 'bayis_sheni') await check('The stalls on the street stand beside each other, not in each other', () => {
      const stalls = named('herodian-tabernae');
      const [at, frame] = [[], new THREE.Matrix4()];
      for (const mesh of stalls) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, frame);
        at.push(new THREE.Vector3().setFromMatrixPosition(frame).applyMatrix4(mesh.matrixWorld));
      }
      assert.ok(at.length >= 20, `There are ${at.length} stalls`);
      const least = Math.min(...at.flatMap((p, i) => at.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
      assert.ok(least > 4.75, `Two stalls of 4.8 m stand ${least.toFixed(2)} m apart`);
      return `${at.length} stalls, at least ${least.toFixed(2)} m apart`;
    });
    if (era === 'bayis_sheni') await check('The street under Wilson’s Arch is clear of the estimated First Wall', () => {
      const [walls] = named('herodian-estimated-walls');
      assert.ok(walls);
      const [box, part] = [new THREE.Box3(new THREE.Vector3(-206, -Infinity, -70), new THREE.Vector3(-100, Infinity, 140)), new THREE.Box3()];
      const { index, attributes: { position } } = walls.geometry;
      const corners = [0, 1, 2].map(() => new THREE.Vector3());
      for (let i = 0; i < (index ?? position).count; i += 3) {
        corners.forEach((p, k) => p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(walls.matrixWorld));
        assert.ok(!part.setFromPoints(corners).intersectsBox(box), `The wall crosses it at ${corners[0].toArray().map((n) => n.toFixed(0))}`);
      }
    });
  }

  // -------------------------------------------------------------------------
  console.log('\nThe ground at the spring and the way out at the Shiloach');
  const paint = new THREE.MeshStandardMaterial();
  const land = scene.buildJerusalemTerrain(new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) }),
    new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) }), {});
  kept.push(land);
  const ground = land.group.getObjectByName('ground');
  ground.updateMatrixWorld(true);
  await check('The drawn ground stays under the bed at the way in from the spring, near and far', () => {
    const stone = tunnelMeshes();
    land.setTunnelOpenings(true, 'bayis_rishon');
    let least = Infinity;
    for (const coarse of [true, false]) {
      land.setCoarse(coarse);
      for (const x of [46.5, 47.2, 47.7, 48.05, 48.3, 48.7, 49.2, 50, 51, 52.5, 54, 57]) for (const z of [-0.5, -0.27, 0, 0.27, 0.5].map((d) => GIHON.z + d)) {
        const earth = hits([ground], x, z, GIHON.bed + 2)[0]?.point.y ?? -Infinity;
        assert.ok(earth < GIHON.bed - 0.1, `The ${coarse ? 'coarse' : 'fine'} ground comes ${(100 * (earth - GIHON.bed)).toFixed(0)} cm over the bed at (${x}, ${z})`);
        least = Math.min(least, GIHON.bed - earth);
        // Where the ground is cut away, the stone of the passage closes the hole.
        assert.ok(Math.abs(hits(stone.filter(({ name }) => !/water/i.test(name)), x, z, GIHON.bed + 0.4)[0]?.point.y - GIHON.bed) < 0.06, `There is no bed at (${x}, ${z})`);
      }
    }
    return `${(100 * least).toFixed(0)} cm or more under it`;
  });
  for (const era of ERAS) await check(`${era}: the open channel${era === 'bayis_sheni' ? ', the court and the coping are' : ' is'} drawn where the walker stands`, async () => {
    const stone = (await visit(era)).filter((mesh) => { const { min, max } = boxOf(mesh); return max.z > 780 && min.z < 880 && max.x > -150 && min.x < -40 && !/water|pilgrims|aliyah/i.test(mesh.name); });
    const [from, bend, turn, to] = SHILOACH_RUNNEL;
    land.setTunnelOpenings(true, era);
    const earths = [ground, land.group.getObjectByName('Ir David slope to the dam')];
    assert.equal(earths[1].visible, era === 'bayis_rishon' || era === 'bayis_sheni_ezra');
    if (!earths[1].visible) earths.pop();
    const line = (a, b, y, name) => Array.from({ length: 13 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 12, a[1] + ((b[1] - a[1]) * i) / 12, y, name]);
    const { rim } = SHILOACH;
    for (const [x, z, y, name] of [
      ...[-0.5, 0, 0.5].flatMap((side) => [
        ...line([from[0] + side, from[1] + 0.05], [bend[0] + side, bend[1]], SHILOACH.bed, 'the channel'),
        ...line([bend[0], bend[1] + side], [turn[0], turn[1] + side], SHILOACH.bed, 'the channel'),
        ...line([turn[0] + side, turn[1]], [to[0] + side, to[1] - 0.05], SHILOACH.bed, 'the channel'),
      ]),
      // The kerbs and the walks beside it.
      ...[-1.6, 1.6].flatMap((side) => [
        ...line([from[0] + side, from[1] + 0.3], [bend[0] + side, bend[1] - 2.4], rim, 'the walk'),
        ...line([bend[0] + 2.4, bend[1] + side], [turn[0] - 2.4, turn[1] + side], rim, 'the walk'),
        ...line([turn[0] + side, turn[1] + 1.2], [to[0] + side, to[1] - 0.05], rim, 'the walk'),
      ]),
      ...(era !== 'bayis_sheni' ? [] : [
      ...line([-120, 811.6], [-104, 811.6], rim, 'the way from the kerb to the court'), ...line([-120, 811.6], [-120, 820], rim, 'the court'),
      ...line([SHILOACH_POOL.x0 - 1.4, 815], [SHILOACH_POOL.x0 - 1.4, 864], rim, 'the western coping'),
      ...POOLSIDE.map(([px, pz]) => [px, pz, rim, 'the place of a visitor']),
      ]),
    ]) {
      const top = hits(stone, x, z, rim + 1.4)[0]?.point.y ?? -Infinity;
      assert.ok(Math.abs(top - y) < 0.02, `${name}: the stone lies at ${top.toFixed(2)} at (${x.toFixed(1)}, ${z.toFixed(1)}), not at ${y.toFixed(2)}`);
      for (const coarse of [true, false]) {
        land.setCoarse(coarse);
        const earth = hits(earths, x, z, rim + 1.4)[0]?.point.y ?? -Infinity;
        assert.ok(earth < y - 0.05, `${name}: the ${coarse ? 'coarse' : 'fine'} ground lies ${(earth - y).toFixed(2)} m over the stone at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
  });

  /**
   * The foundations go down into the earth, so that nobody sees under the stone. Every underside is looked at from below, on
   * its edges and in its middle, against both nets of the ground. Returns how deep the shallowest one lies in the earth.
   */
  const grounded = (stone) => {
    const [a, b, c, normal, centre, at] = Array.from({ length: 6 }, () => new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0);
    let least = Infinity;
    const places = stone.flatMap((mesh) => Array.from({ length: mesh.isInstancedMesh ? mesh.count : 1 }, (_, k) => {
      const place = new THREE.Matrix4();
      if (mesh.isInstancedMesh) mesh.getMatrixAt(k, place);
      return [mesh, place.premultiply(mesh.matrixWorld)];
    }));
    for (const [mesh, place] of places) {
      const { index, attributes: { position } } = mesh.geometry;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(place));
        normal.crossVectors(at.subVectors(b, a), centre.subVectors(c, a));
        if (normal.y > -0.9 * normal.length() || !normal.length()) continue;
        centre.copy(a).add(b).add(c).divideScalar(3);
        const points = [centre.clone()];
        for (const [from, to] of [[a, b], [b, c], [c, a]]) {
          const n = Math.ceil(from.distanceTo(to));
          for (let k = 0; k < n; k++) points.push(from.clone().lerp(to, k / n).lerp(centre, Math.min(0.5, 0.01 / Math.max(0.02, from.distanceTo(centre)))));
        }
        for (const { x, z } of points) {
          if (z < SHILOACH.z || z > 880 || x < -150 || x > -40) continue;
          down.set(at.set(x, -200, z), up);
          const foot = down.intersectObjects(stone, false)[0];
          for (const [net, earth] of [['fine', GROUNDS.fine(x, z)], ['coarse', GROUNDS.coarse(x, z)]]) {
            assert.ok(foot.point.y < earth - 0.3, `${foot.object.name} ends ${(foot.point.y - earth).toFixed(2)} m over the ${net} ground at (${x.toFixed(2)}, ${z.toFixed(2)})`);
            least = Math.min(least, earth - foot.point.y);
          }
        }
      }
    }
    assert.ok(least < Infinity, 'No underside was found');
    return `${least.toFixed(2)} m or more in the earth`;
  };
  const AT_THE_POOL = /^(Shiloach channel|Shiloach outlet steps|shiloach-paved-court|ir-david-shiloach|ir-david-herodian|pool of the Shiloach|ezra-lower-basin)/;
  // The patch moves the lower end of the Stepped Road, which is part of the same stone in Bayis Sheni.
  if (!patched) console.log('  SKIP  bayis_sheni: the stone at the Shiloach in the earth, because the patch is not applied');
  for (const era of ERAS.filter((name) => patched || name !== 'bayis_sheni')) await check(`${era}: the stone at the Shiloach goes down into the earth, near and far`, async () => {
    const stone = (await visit(era)).filter(({ name }) => AT_THE_POOL.test(name) && !/water|first/.test(name));
    for (const name of ['Shiloach channel', 'Shiloach outlet steps', ...(era === 'bayis_sheni' ? ['shiloach-paved-court'] : [])]) assert.ok(stone.some((mesh) => mesh.name.startsWith(name)), `There is no ${name}`);
    return grounded(stone);
  });

  // -------------------------------------------------------------------------
  console.log('\nThe interface and the built app');
  await check('The rows of the Horizon Compass do not touch', () => {
    const { height, line, directions, landmarks, degrees } = COMPASS_ROWS;
    const rows = [directions, landmarks, degrees];
    assert.ok(line >= 12, 'Letters of 11 px need a line of 12 px');
    // The border takes 1 px above and below.
    assert.ok(directions >= 0 && degrees + line <= height - 2, 'A row leaves the compass');
    rows.slice(1).forEach((top, i) => assert.ok(top >= rows[i] + line, `Row ${i + 2} begins ${rows[i] + line - top} px inside row ${i + 1}`));
    const source = readFileSync(new URL('../src/builders/contextPinsAndHorizon.ts', import.meta.url), 'utf8');
    const rule = (name) => source.match(new RegExp(`\\n\\.${name} \\{([^}]*(?:\\$\\{[^}]*\\}[^}]*)*)\\n\\}`))?.[1] ?? '';
    for (const [name, row] of [['vc-compass-deg', 'degrees'], ['vc-compass-tick', 'directions'], ['vc-compass-mark', 'landmarks']]) {
      assert.match(rule(name), new RegExp(`top: \\$\\{COMPASS_ROWS\\.${row}\\b`), `.${name} does not take its place from COMPASS_ROWS`);
      assert.match(rule(name), /line-height: \$\{COMPASS_ROWS\.line\}px/, `.${name} does not take its height from COMPASS_ROWS`);
      assert.match(rule(name), /white-space: nowrap|font-variant-numeric/, `.${name} can break into two lines`);
    }
    // The script moves the names sideways only, so the same rows hold in English and in right-to-left Hebrew.
    const moves = [...source.matchAll(/node\.el\.style\.transform = `translate3d\(([^`]*)\)/g)].map(([, move]) => move);
    assert.ok(moves.length === 2 && moves.every((move) => /px, 0, 0/.test(move)), 'The script moves a name up or down');
  });
  await check('scene.ts reads the heights of the tunnel only inside functions', async () => {
    // In the built app scene.ts can run before chizkiyahuTunnel.ts. A constant at the top of the file would then be undefined.
    const { code } = await transformWithOxc(readFileSync(new URL('../src/engine/scene.ts', import.meta.url), 'utf8'), 'scene.ts');
    const names = new Set();
    const early = [];
    const look = (node) => {
      if (Array.isArray(node)) node.forEach(look);
      if (!node?.type || /Function/.test(node.type)) return;
      if (node.type === 'Identifier' && names.has(node.name)) early.push(`${node.name} in: ${code.slice(node.start - 60, node.end + 20).replace(/\s+/g, ' ')}`);
      for (const [key, part] of Object.entries(node)) if (part && typeof part === 'object' && key !== 'loc') look(part);
    };
    const { body } = parseAst(code);
    for (const { type, source, specifiers } of body) if (type === 'ImportDeclaration' && /chizkiyahuTunnel$/.test(source.value)) for (const { local } of specifiers) names.add(local.name);
    assert.ok(names.has('SHILOACH_DROP'));
    look(body.filter(({ type }) => type !== 'ImportDeclaration'));
    assert.deepEqual(early, []);
  });

  // -------------------------------------------------------------------------
  console.log('\nThe edits that go with this change (followup-ir-david-v3.patch)');
  if (!patched) {
    console.log('  SKIP  the walls, the walker, the cameras and the people at the Shiloach: the patch is not applied');
  } else {
    await check('The walls stand on the slope over the spring, and the spring lies outside of them', () => {
      for (const era of ERAS.slice(0, 3)) assert.ok(!insideCityWalls(era, GIHON.x + 5, GIHON.z) && insideCityWalls(era, 0, 600), `${era}: the wall is not between the crest and the pool`);
      for (const line of [RISHON_WALLS[0], EZRA_WALL, FIRST_WALL.east]) for (const [x, z] of line) if (z > 440 && z < 660 && x > 0) {
        assert.ok(terrainHeightAt(x, z) > GIHON.bed + 6, `A wall stands on the floor of the valley at (${x}, ${z})`);
      }
    });
    const { CinematicFlythrough, WalkGround } = await load('cinematic/flythrough');
    for (const era of ERAS) await check(`${era}: the walk from the valley through the tunnel to the Shiloach, and back`, () => {
      const walk = new WalkGround();
      walk.setEra(era);
      for (const unit of SIZES) {
        walk.setAmahMeters(unit);
        const route = [[63.2, terrainHeightAt(63.2, GIHON.z), GIHON.z], ...springSteps.toReversed().map(({ x0, x1, y }) => [(x0 + x1) / 2, y, GIHON.z]), [55, GIHON.bed, GIHON.z], ...path,
          ...SHILOACH_RUNNEL.slice(1).map(([x, z]) => [x, SHILOACH.bed, z])];
        for (const way of [route, route.toReversed()]) {
          let at = [walk.amosX(way[0][0]), way[0][1] / unit, way[0][2] / unit];
          for (const [x, y, z] of way) {
            at = walk.step(at, walk.amosX(x) - at[0], z / unit - at[2]);
            const off = Math.hypot(walk.worldX(at[0]) - x, at[1] * unit - y, at[2] * unit - z);
            assert.ok(off < 1e-5, `An amah of ${unit} m: he is ${off.toFixed(2)} m off the way at (${x.toFixed(1)}, ${z.toFixed(1)})`);
          }
        }
        // Nothing solid is left where the head of the old stair stood.
        for (const [x, z] of [[146, 426], [150, 428]]) assert.ok(!walk.blocked(walk.amosX(x), z / unit, terrainHeightAt(x, z) / unit), 'An unseen wall stands at the old stair');
      }
    });
    for (const era of ERAS) await check(`${era}: the free camera goes through the tunnel and out over the pool of the spring, both ways`, () => {
      for (const unit of SIZES) {
        const ground = new WalkGround();
        ground.setEra(era);
        ground.setAmahMeters(unit);
        const film = Object.assign(Object.create(CinematicFlythrough.prototype), {
          ground, era, existingPlatformOn: false, lastClampEra: null, lastClampPlatform: false, lastClampCam: new THREE.Vector3(), lastClampTarget: new THREE.Vector3(),
          engine: { camera: new THREE.PerspectiveCamera(), renderer: { xr: { isPresenting: false } } }, controls: { target: new THREE.Vector3() },
          modelPoint: new THREE.Vector3(), explorePrevCam: new THREE.Vector3(), hasExplorePrevCam: false,
        });
        const eye = film.engine.camera.position;
        // One frame: the hand asks for a place, and the eye goes there as far as the rock allows.
        const ask = (x, z, y = GIHON.bed + 1.6) => {
          eye.set(x, y, z);
          film.controls.target.set(x, y, z - 1);
          film.clampCameraAboveGround();
          film.explorePrevCam.copy(eye);
          film.hasExplorePrevCam = true;
          return eye;
        };
        const pool = [52.2, 52.6, 53, 54, 55, 56, 57].map((x) => [x, GIHON.z]);
        const inside = path.map(([x, , z]) => [x, z]);
        const out = [...inside.toReversed(), ...pool];
        for (const [name, way] of [['out at the spring', out], ['in at the spring', out.toReversed()]]) {
          film.hasExplorePrevCam = false;
          let last = null;
          for (const [x, z] of way) {
            const at = ask(x, z);
            assert.ok(Math.hypot(at.x - x, at.z - z) < 0.02, `An amah of ${unit} m, ${name}: the eye stays at (${at.x.toFixed(2)}, ${at.z.toFixed(2)}) and does not reach (${x.toFixed(2)}, ${z.toFixed(2)})`);
            assert.ok(at.y > GIHON.bed + 0.2 && at.y < GIHON.bed + 2.4, `An amah of ${unit} m, ${name}: the eye rises to ${at.y.toFixed(2)}`);
            assert.ok(last === null || Math.abs(at.y - last) < 0.12, `An amah of ${unit} m, ${name}: the eye jumps ${Math.abs(at.y - last).toFixed(2)} m at (${x.toFixed(2)}, ${z.toFixed(2)})`);
            last = at.y;
          }
        }
        // Only the pool lets it out. Elsewhere it stays in the passage, also after one large movement of the hand.
        for (const [from, x, z] of [[2, GIHON.x + 1, GIHON.z + 6], [2, GIHON.x + 40, GIHON.z], [2, GIHON.x - 1, GIHON.z - 3], [40, GIHON.x + 2, GIHON.z], [600, inside[600][0] + 9, inside[600][1]]]) {
          film.hasExplorePrevCam = false;
          ask(...inside[from]);
          const at = ask(x, z);
          assert.ok(chizkiyahuTunnelInfo(at.x, at.z, era, at.y)?.offset < 0.4, `An amah of ${unit} m: the eye leaves the rock at (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
        }
      }
    });
    await check('The camera of the source card looks along the tunnel', async () => {
      const { SOURCE_MAP } = await load('data/sources');
      const { pos, target } = SOURCE_MAP.chizkiyahu_tunnel.focusAmos;
      const [eye, aim] = [pos, target].map((p) => new THREE.Vector3(...p).multiplyScalar(AMAH));
      for (const era of ERAS) {
        for (const p of [eye, aim]) {
          const room = chizkiyahuTunnelInfo(p.x, p.z, era, p.y);
          assert.ok(room && room.offset < 0.4 && p.y > room.floor + 0.4 && p.y < room.ceiling - 0.1, `${era}: (${p.toArray().map((n) => n.toFixed(1))}) is not in the tunnel`);
        }
        const meshes = [...await visit(era), ...tunnelMeshes()].filter((mesh) => { const { min, max } = boxOf(mesh); return min.y < -90 && min.z < 815 && max.z > 795; });
        const hit = new THREE.Raycaster(eye, aim.clone().sub(eye).normalize(), 0, eye.distanceTo(aim)).intersectObjects(meshes, false)[0];
        assert.ok(!hit, `${era}: ${hit?.object.name} stands in the picture`);
      }
    });

    // The Simchas Beis HaSho'evah: "he filled a golden flask of three log from the Shiloach" (Sukkah 4:9).
    const { buildFestivalStaging } = await load('builders/festivalStaging');
    const { createMaterialLibrary } = await load('materials/textures');
    const { getEventForEra } = await load('data/events');
    const { SCALE_PIVOT_METERS, storyGlideToWorldMeters } = await load('data/units');
    const temples = new THREE.Group();
    const festival = buildFestivalStaging(createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low'), temples);
    kept.push(festival);
    temples.add(festival.group);
    const [matrix, foot, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
    for (const era of ERAS) await check(`${era}: everyone at the drawing of water stands on stone or earth, and the camera sees it, at every amah`, async () => {
      const great = era === 'bayis_sheni' || era === 'bayis_shlishi';
      const stone = (await visit(era)).filter((mesh) => { const { min, max } = boxOf(mesh); return max.z > 740 && min.z < 880 && max.x > -170 && min.x < -40 && !/water|pilgrims|aliyah|modern/i.test(mesh.name); });
      const seen = new Map();
      let [low, high, count] = [Infinity, -Infinity, 0];
      for (const unit of SIZES) {
        const scale = unit / AMAH;
        temples.scale.setScalar(scale);
        temples.position.set(...SCALE_PIVOT_METERS.map((v) => v * (1 - scale)));
        festival.setStage('sukkos', 'sukkos_shiloach_drawing', era);
        for (const [time, coarse] of [[1, false], [9.4, true], [17.3, false], [25.7, true]]) {
          land.setCoarse(coarse);
          festival.update(time);
          temples.updateMatrixWorld(true);
          const [people, own] = [[], []];
          festival.group.traverseVisible((o) => {
            if (o.isInstancedMesh && /pilgrims by the pool|people who go up/.test(o.name)) people.push(o);
            else if (o.isMesh && o.name === 'pool of the Shiloach') own.push(o);
          });
          assert.equal(own.length > 0, era === 'bayis_shlishi', 'The basin is drawn twice, or not at all');
          assert.ok(people.length >= 2, 'Nobody has come to the pool');
          for (const [group, crowd] of people.entries()) for (let i = 0; i < crowd.count; i++) {
            crowd.getMatrixAt(i, matrix);
            matrix.premultiply(crowd.matrixWorld);
            // Those who have gone out of sight are drawn without a size.
            if (matrix.getMaxScaleOnAxis() < 0.3) continue;
            foot.setFromMatrixPosition(matrix);
            const { x, y, z } = foot;
            const slab = hits([...stone, ...own], x, z, y + 0.6)[0]?.point.y ?? -Infinity;
            const shelf = great ? -Infinity : earlyBasinHeight(x, z);
            const who = `an amah of ${unit} m, ${crowd.name} at (${x.toFixed(1)}, ${z.toFixed(1)})`;
            const off = y - Math.max(slab, shelf, drawnTerrainHeightAt(x, z, coarse));
            // The soles touch the stone, or the slope to the dam within 2 cm. Whoever walks lifts his feet by up to 3 cm.
            const reach = crowd.name === 'people who go up' ? 0.05 : great ? 0.005 : 0.02;
            assert.ok(Math.abs(off) <= reach, `${who}: ${off.toFixed(3)} m over the ${coarse ? 'coarse' : 'fine'} ground`);
            [low, high] = [Math.min(low, off), Math.max(high, off)];
            if (great && crowd.name !== 'people who go up') assert.ok(slab > SHILOACH_POOL.water, `${who}: not on dry stone`);
            const key = `${group} ${i} ${time}`;
            if (!seen.has(key)) seen.set(key, foot.clone());
            else assert.ok(seen.get(key).distanceTo(foot) < 0.002, `${who}: he stands elsewhere than at 48 cm`);
            count++;
          }
        }
        const stage = getEventForEra('sukkos', era).stages.find(({ id }) => id === 'sukkos_shiloach_drawing');
        const [eye, aim] = [stage.cameraAmos.pos, stage.cameraAmos.target].map((p) => new THREE.Vector3(...storyGlideToWorldMeters(p, scale, stage.surveyedCamera)));
        for (const [name, point] of [['eye', eye], ['aim', aim]]) {
          if (!seen.has(name)) seen.set(name, point);
          assert.ok(seen.get(name).distanceTo(point) < 0.002, `An amah of ${unit} m moves the ${name} of the camera`);
        }
        const under = Math.max(hits(stone, eye.x, eye.z, eye.y)[0]?.point.y ?? -Infinity, drawnTerrainHeightAt(eye.x, eye.z, false), drawnTerrainHeightAt(eye.x, eye.z, true));
        assert.ok(eye.y - under > 1.6, `The camera stands ${(eye.y - under).toFixed(1)} m over the ground`);
        const block = new THREE.Raycaster(eye, aim.clone().sub(eye).normalize(), 0, eye.distanceTo(aim) - 1.5).intersectObjects(stone, false)[0];
        assert.ok(!block, `${block?.object.name} stands before the camera`);
      }
      return `${count} pairs of feet, ${low.toFixed(3)} to ${high.toFixed(3)} m over it`;
    });
    await check('bayis_shlishi: the pool of the drawing of water goes down into the earth, and no face of it lies in another, at every amah', async () => {
      const meshes = (await visit('bayis_shlishi')).filter((mesh) => { const { min, max } = boxOf(mesh); return !PEOPLE.test(mesh.name) && max.z > 740 && min.z < 880 && max.x > -170 && min.x < -40; });
      let note = '';
      for (const unit of SIZES) {
        const scale = unit / AMAH;
        temples.scale.setScalar(scale);
        temples.position.set(...SCALE_PIVOT_METERS.map((v) => v * (1 - scale)));
        festival.setStage('sukkos', 'sukkos_shiloach_drawing', 'bayis_shlishi');
        festival.update(1);
        temples.updateMatrixWorld(true);
        const own = [];
        festival.group.traverseVisible((o) => { if (o.isMesh && /of the Shiloach$/.test(o.name)) own.push(o); });
        assert.deepEqual(own.map(({ name }) => name).sort(), ['pool of the Shiloach', 'water of the Shiloach']);
        const { sites } = findCoplanarOverlaps([...meshes, ...own]);
        assert.deepEqual(sites.map(({ area, meshes: [a, b], plane, at }) => `an amah of ${unit} m: ${a.name} and ${b.name}, ${(area * 1e4).toFixed(0)} cm² at ${plane}, ${at.map((v) => v.toFixed(1))}`), []);
        note = grounded([...meshes, ...own].filter(({ name }) => AT_THE_POOL.test(name) && !/water|first/.test(name)));
      }
      return note;
    });
    await check('bayis_sheni: the daily visitors of the pool stand on its coping, and their baskets too', async () => {
      const meshes = (await visit('bayis_sheni')).filter(({ name }) => PEOPLE.test(name) || /tabernae-and-shulchanim/.test(name));
      const p = new THREE.Vector3();
      const lowest = POOLSIDE.map(() => Infinity);
      for (const mesh of meshes) {
        if (mesh.isInstancedMesh) continue;
        const at = mesh.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
          if (p.y > SHILOACH.rim + 1 || p.y < SHILOACH.rim - 2) continue;
          POOLSIDE.forEach(([x, z], k) => { if (Math.hypot(p.x - x, p.z - z) < 0.6) lowest[k] = Math.min(lowest[k], p.y); });
        }
      }
      lowest.forEach((y, k) => assert.ok(Math.abs(y - SHILOACH_POOL.rim) < 0.02, `Visitor ${k + 1} stands ${(y - SHILOACH_POOL.rim).toFixed(2)} m over the coping`));
    });
  }
} finally {
  for (const item of kept) item.dispose();
  city?.dispose();
  await vite.close();
}
if (failures.length) {
  console.log(`\n${failures.length} CHECKS FAILED: ${failures.join('; ')}`);
  process.exitCode = 1;
} else console.log('\nALL CHECKS OF IR DAVID AND THE GICHON PASSED');

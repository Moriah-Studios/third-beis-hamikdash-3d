/**
 * The twelve-band sky, the light from the paving, and the sharpening of the WebGPU back end.
 *
 *   node scripts/test-webgpu-mote-upgrade.mjs            every check (run `npm run build` first)
 *   node scripts/test-webgpu-mote-upgrade.mjs --math     no browser: constants, emitted WGSL and teardown (seconds)
 *   node scripts/test-webgpu-mote-upgrade.mjs --live     only the checks in Chromium
 *   ... --keep=<dir>                                     also write the pictures there, to look at them
 *
 * The browser is found as in test-visual.mjs (Playwright, CHROMIUM_EXECUTABLE_PATH). It draws on the software Vulkan
 * device, so it needs no GPU: what passes here is the picture and the validity of the shaders, not the speed.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: { math: { type: 'boolean', default: false }, live: { type: 'boolean', default: false }, keep: { type: 'string' } },
});
const keep = args.keep ? resolve(args.keep) : null;
const started = Date.now();
const pass = (text) => console.log(`  PASS  ${text}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);

const { createServer } = await import('vite');
const vite = await createServer({
  configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const { SPECTRAL_AIR_WGSL, createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Read a table of twelve bands out of the shader itself, so the checks cannot drift away from it. */
function bands(name) {
  const body = SPECTRAL_AIR_WGSL.match(new RegExp(`const ${name} = array<vec4f, 3>\\(([\\s\\S]*?)\\);`))?.[1];
  assert.ok(body, `${name} is missing`);
  const numbers = [...body.matchAll(/vec4f\(([^)]*)\)/g)].flatMap((m) => m[1].split(',').map(Number));
  assert.equal(numbers.length, 12, `${name} must have twelve bands`);
  assert.ok(numbers.every(Number.isFinite), name);
  return numbers;
}
const SIG_R = bands('tbSIG_R'), VAR_R = bands('tbVAR_R'), SIG_O = bands('tbSIG_O'), SIG_M = bands('tbSIG_M');
const WEIGHTS = ['tbW_R', 'tbW_G', 'tbW_B'].map(bands);

/* ------------------------------------------------------------------------------------------------------------------ */

async function checkMath() {
  console.log('\nTables and emitted WGSL (no device)');
  for (const [i, weights] of WEIGHTS.entries()) {
    const sum = weights.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-5, `equal light in every band must be white, channel ${i} sums to ${sum}`);
  }
  for (let i = 1; i < 12; i++) {
    assert.ok(SIG_R[i] < SIG_R[i - 1] && SIG_M[i] < SIG_M[i - 1], 'gas and dust scatter less towards the red');
  }
  // Rayleigh scattering goes nearly with the fourth power of the wavelength (bands of 30 nm from 380).
  const slope = Math.log(SIG_R[0] / SIG_R[11]) / Math.log(725 / 395);
  assert.ok(slope > 3.8 && slope < 4.4, `Rayleigh exponent ${slope.toFixed(2)}`);
  const peak = SIG_O.indexOf(Math.max(...SIG_O));
  assert.ok(peak === 6 || peak === 7, 'the Chappuis bands of ozone lie at 560–620 nm');
  pass(`twelve bands: white is white, Rayleigh λ^-${slope.toFixed(2)}, ozone peaks at ${395 + 30 * peak} nm`);

  // Emit the real WGSL without a device, as checkPass147 in test.mjs does.
  const T = await import('three/webgpu');
  const { createPostProcessing } = await vite.ssrLoadModule('/src/engine/webgpuRuntime.ts');
  const renderer = new T.WebGPURenderer({ canvas: { width: 32, height: 16 } });
  renderer._bindings = { getSharedBindGroup: (group) => group };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(), plane = new T.PlaneGeometry();
  const emit = (fragmentNode, own = new T.NodeMaterial()) => {
    if (fragmentNode) own.fragmentNode = fragmentNode;
    const builder = renderer.backend.createNodeBuilder(new T.Mesh(plane, own), renderer);
    builder.scene = scene;
    builder.camera = camera;
    builder.build();
    return builder;
  };
  const bridge = createTslSceneBridge({ skyUniforms: {} });
  for (const visible of [true, false]) {
    const material = bridge.createSkyDomeMaterial({}, visible);
    const dome = emit(null, material);
    const map = dome.updateBeforeNodes.find((node) => node.isRTTNode);
    assert.equal(Boolean(map), visible, 'only the visible dome keeps a panorama');
    const code = (map ? emit(map.node) : dome).fragmentShader;
    for (const fn of ['tbSpectralSkyGrade', 'tbSpectralSun', 'tbSpectralDustPhase']) {
      assert.match(code, new RegExp(`= [^;]*\\b${fn}\\(`), `${fn} must be called in the ${visible ? 'visible sky' : 'bake'}`);
    }
    assert.ok(!material.userData.tslFallback);
    material.dispose();
  }
  bridge.dispose();
  pass('the visible sky and the environment bake both call the twelve-band model, 0 tslFallback');

  const live = new Set(), all = new Set();
  const { setSize } = T.RenderTarget.prototype;
  const { render } = T.RenderPipeline.prototype;
  // Every target announces itself when it is freed.
  const watch = (target) => {
    if (!target || all.has(target)) return;
    all.add(target);
    live.add(target);
    target.addEventListener('dispose', () => live.delete(target));
  };
  let seen = null;
  T.RenderPipeline.prototype.render = function look() {
    seen = { finish: this.outputNode };
    const visited = new Set();
    this.outputNode.traverse((node) => {
      if (visited.has(node)) return;
      visited.add(node);
      for (const value of Object.values(node).flat()) if (value?.isRenderTarget) watch(value);
    });
  };
  T.RenderTarget.prototype.setSize = function size(...a) { watch(this); return setSize.apply(this, a); };
  const post = createPostProcessing(renderer, scene, camera, new T.Box3());
  const mode = (name) => {
    const contact = name === 'high' || name === 'ultra';
    post.setEffects({
      bloom: { enabled: contact || name === 'medium', strength: 1, radius: 1, threshold: 1 }, grade: name !== 'low',
      contactShade: { enabled: contact, samples: 4, resolutionScale: 0.5 }, ssgi: { enabled: name === 'ultra' },
      sunDirection: new T.Vector3(0.3, 0.8, 0.5).normalize(), moon: 0, interior: 0,
    });
    seen = null;
    if (name !== 'low') post.render();
    return seen;
  };
  try {
    for (const name of ['medium', 'high', 'ultra']) {
      const { finish } = mode(name);
      const last = emit(finish);
      const smoothed = last.updateBeforeNodes.find((node) => node.isRTTNode && node.name === 'smoothedPicture');
      assert.ok(smoothed, `${name}: the last pass must schedule the picture that it sharpens`);
      assert.ok(emit(smoothed.node).updateBeforeNodes.some((node) => node.constructor.name === 'FXAANode'), `${name}: sharpen after the edges are smoothed`);
      assert.equal(smoothed.renderTarget.texture.type, T.HalfFloatType, '8 bits would cut the steps in before the grain');
      assert.equal(smoothed.renderTarget.depthBuffer, false);
      assert.match(last.fragmentShader, /max\(\s*-0\.1875,/, 'the lobe stays above -(1/4 - 1/16)');
      assert.match(last.fragmentShader, /\/\s*255\.0/, 'the grain is one step of an 8-bit screen');
      if (name === 'medium') { mode('low'); continue; }
      const composite = emit(finish.textureNode.node);
      const terms = composite.updateBeforeNodes.find((node) => node.name === 'contactShadeTerms');
      assert.equal(terms?.getResolutionScale(), 0.5, `${name}: shade and bounce share one small target`);
      assert.match(composite.fragmentShader, /1\.296[\s\S]*0\.962[\s\S]*0\.504/, `${name}: the tint of the paving`);
      // Nothing is drawn here, so a pipeline cannot shrink to wait for its next turn. The checks in Chromium do that.
      mode('low');
    }
    const hot = mode('grade').finish;
    assert.ok(!emit(hot).updateBeforeNodes.some((node) => node.name === 'smoothedPicture'), 'a hot device draws no extra pass');
    mode('low');
    for (let i = 0; i < 3; i++) for (const name of ['high', 'ultra', 'medium']) { mode(name); mode('low'); }
    assert.ok(all.size > 40, `only ${all.size} targets were seen`);
    mode('ultra');
    post.dispose();
    assert.equal(live.size, 0, `${live.size} of ${all.size} targets are still alive after teardown`);
    pass(`sharpening, grain and bounce in medium, high and ultra; all ${all.size} targets of 14 pipelines are freed`);
  } finally {
    T.RenderPipeline.prototype.render = render;
    T.RenderTarget.prototype.setSize = setSize;
    post.dispose();
    plane.dispose();
    await renderer.dispose();
  }
}

/* ------------------------------------------------------------------------------------------------------------------ */

const RAD = Math.PI / 180;
const toward = (elevation, bearing) => [
  Math.cos(elevation * RAD) * Math.cos(bearing * RAD), Math.sin(elevation * RAD), Math.cos(elevation * RAD) * Math.sin(bearing * RAD),
];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const SEA = 6371, AIR = 100, HOME = 0.75;

/** Scaled complementary error function from its integral, 2/√π ∫ exp(-t² - 2zt) dt. */
function erfcxExact(z) {
  const n = 20000, top = 8, dt = top / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * dt;
    sum += (i === 0 || i === n ? 0.5 : 1) * Math.exp(-t * t - 2 * z * t);
  }
  return (2 / Math.sqrt(Math.PI)) * sum * dt;
}
/** Columns of gas, dust and ozone by plain summing, with no closed form. Null when the ray meets the ground. */
function columnsExact(point, dir, steps) {
  const r = Math.hypot(...point), b = dot3(point, dir);
  const low = r * r - b * b;
  if (b < 0 && low < SEA * SEA) return null;
  const end = -b + Math.sqrt(b * b - r * r + (SEA + AIR) ** 2);
  const out = [0, 0, 0];
  for (let i = 0; i < steps; i++) {
    const t = end * (i + 0.5) / steps;
    const h = Math.sqrt(r * r + 2 * b * t + t * t) - SEA;
    out[0] += Math.exp(-h / 8);
    out[1] += Math.exp(-h / 1.2) + 0.025 * Math.exp(-h / 14);
    out[2] += Math.max(0, 1 - Math.abs(h - 25) / 15);
  }
  return out.map((sum) => sum * end / steps);
}
const toRgb = (spectrum) => {
  const rgb = WEIGHTS.map((weights) => weights.reduce((sum, w, i) => sum + w * spectrum[i], 0));
  const least = Math.min(...rgb), y = Math.max(luma(rgb), 0);
  return least >= 0 ? rgb : rgb.map((v) => Math.max(0, y + y / (y - least) * (v - y)));
};
/** The march that the shader shortens to ten steps, with 2000 steps and summed columns. */
function skyExact(d, sun) {
  const eye = [0, SEA + HOME, 0], nu = dot3(d, sun);
  const b = dot3(eye, d), end = -b + Math.sqrt(b * b - eye[1] ** 2 + (SEA + AIR) ** 2);
  const hg = (g) => (1 - g * g) / (4 * Math.PI * (1 + g * g - 2 * g * nu) ** 1.5);
  const dust = 0.65 * hg(0.82) + 0.35 * hg(0.55) * (1 + nu * nu) / (1 + (1 + 2 * 0.55 ** 2) / 3);
  const rayleigh = 3 / (16 * Math.PI) * (1 + nu * nu);
  const full = new Array(12).fill(0), bare = new Array(12).fill(0), way = [0, 0, 0];
  const steps = 2000;
  for (let i = 0; i < steps; i++) {
    const t = end * ((i + 0.5) / steps) ** 2, dt = end * (2 * i + 1) / steps ** 2;
    const at = eye.map((v, k) => v + d[k] * t), h = Math.hypot(...at) - SEA;
    const here = [Math.exp(-h / 8), Math.exp(-h / 1.2) + 0.025 * Math.exp(-h / 14), Math.max(0, 1 - Math.abs(h - 25) / 15)];
    const toSun = columnsExact(at, sun, 240);
    if (toSun) {
      const [gas, haze, ozone] = way.map((v, k) => v + here[k] * dt / 2 + toSun[k]);
      for (let k = 0; k < 12; k++) {
        const again = Math.min(1, SIG_R[k] * 12.8) / (4 * Math.PI);
        const light = (here[0] * SIG_R[k] * (rayleigh + again) + here[1] * SIG_M[k] * (dust + again)) * dt
          * Math.exp(Math.min(0.5 * gas * gas * VAR_R[k], 0.25 * gas * SIG_R[k]) - gas * SIG_R[k] - haze * 1.11 * SIG_M[k]);
        bare[k] += light;
        full[k] += light * Math.exp(-ozone * SIG_O[k]);
      }
    }
    for (let k = 0; k < 3; k++) way[k] += here[k] * dt;
  }
  return { full: toRgb(full), bare: toRgb(bare) };
}

/** Run `lines` of WGSL once for each row of numbers, and return four numbers for each. */
async function compute(page, lines, rows) {
  const width = rows[0].length;
  const result = await page.evaluate(async ({ air, lines, data, count, width }) => {
    const adapter = await navigator.gpu.requestAdapter();
    const device = await adapter.requestDevice();
    const problems = [];
    device.addEventListener('uncapturederror', (event) => problems.push(event.error.message));
    const module = device.createShaderModule({ code: `${air}
      @group(0) @binding(0) var<storage, read> rows: array<f32>;
      @group(0) @binding(1) var<storage, read_write> out: array<vec4f>;
      fn cell(row: u32, i: u32) -> f32 { return rows[row * ${width}u + i]; }
      fn three(row: u32, i: u32) -> vec3f { return vec3f(cell(row, i), cell(row, i + 1u), cell(row, i + 2u)); }
      @compute @workgroup_size(8) fn main(@builtin(global_invocation_id) id: vec3u) {
        let row = id.x;
        if (row >= ${count}u) { return; }
        ${lines}
      }` });
    problems.push(...(await module.getCompilationInfo()).messages.map((m) => `${m.type}: ${m.message}`));
    const input = device.createBuffer({ size: data.length * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(input, 0, new Float32Array(data));
    const output = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });
    const encoder = device.createCommandEncoder();
    const work = encoder.beginComputePass();
    work.setPipeline(pipeline);
    work.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [input, output].map((buffer, binding) => ({ binding, resource: { buffer } })) }));
    work.dispatchWorkgroups(Math.ceil(count / 8));
    work.end();
    encoder.copyBufferToBuffer(output, 0, read, 0, count * 16);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const values = [...new Float32Array(read.getMappedRange())];
    device.destroy();
    return { values, problems };
  }, { air: SPECTRAL_AIR_WGSL, lines, data: rows.flat(), count: rows.length, width });
  assert.deepEqual(result.problems, []);
  assert.ok(result.values.every(Number.isFinite), 'the shader must give no NaN and no infinity');
  return rows.map((_, i) => result.values.slice(i * 4, i * 4 + 4));
}

async function checkAir(page) {
  console.log('\nThe WGSL of the air, run on the device against sums that use no closed form');
  const zs = Array.from({ length: 120 }, (_, i) => (i / 119) ** 2 * 60);
  const worst = Math.max(...(await compute(page, 'out[row] = vec4f(tbErfcx(cell(row, 0u)));', zs.map((z) => [z])))
    .map(([got], i) => Math.abs(got / erfcxExact(zs[i]) - 1)));
  assert.ok(worst < 0.005, `erfcx is off by ${(worst * 100).toFixed(2)} %`);

  // The column of air towards any angle, also down past the lowest point and up again.
  const columnCases = [0.75, 5, 12, 25, 40, 60].flatMap((h) => [90, 45, 20, 8, 2, 0.5, 0, -0.5, -2, -4]
    .map((elevation) => [h, Math.sin(elevation * RAD)])
    .filter(([h_, mu]) => mu >= 0 || (SEA + h_) * Math.sqrt(1 - mu * mu) - SEA > 0.5));
  const columns = await compute(page, 'out[row] = vec4f(tbColumns(cell(row, 0u), cell(row, 1u)), 1.0);', columnCases);
  // Gas and dust have a closed form. Four points across the pointed ozone layer are rougher on a long, level way, and the
  // next check shows how little of that is left in the sky.
  const limits = [0.005, 0.005, 0.045];
  const off = [0, 0, 0];
  for (const [i, [h, mu]] of columnCases.entries()) {
    const exact = columnsExact([0, SEA + h, 0], [Math.sqrt(1 - mu * mu), mu, 0], 40000);
    for (let k = 0; k < 3; k++) {
      // Above 60 km there is a millionth of the air left. What counts there is the effect, not the ratio.
      const most = Math.max(...[SIG_R, SIG_M, SIG_O][k]);
      const error = Math.abs(Math.exp(-most * columns[i][k]) - Math.exp(-most * exact[k]));
      assert.ok(error < limits[k], `column ${'gas dust ozone'.split(' ')[k]} at ${h} km, mu ${mu.toFixed(3)}: ${columns[i][k].toFixed(2)} against ${exact[k].toFixed(2)}`);
      off[k] = Math.max(off[k], error);
    }
  }
  pass(`erfcx within ${(worst * 100).toFixed(2)} %, light through ${columnCases.length} columns of air within ${off.map((v) => v.toFixed(4)).join(', ')} (gas, dust, ozone)`);

  // Ten steps against two thousand, from noon until the sun is 5° down.
  const cases = [62, 24, 6, 1, -2, -5].flatMap((sun) => [[90, 0], [45, 90], [30, 180], [15, 20]]
    .map(([elevation, bearing]) => ({ sun, d: toward(elevation, bearing), s: toward(sun, 0) })));
  const rows = cases.map(({ d, s }) => [...d, ...s]);
  const full = await compute(page, 'out[row] = vec4f(tbSkyLightAlong(three(row, 0u), three(row, 3u)).full, 1.0);', rows);
  const bare = await compute(page, 'out[row] = vec4f(tbSkyLightAlong(three(row, 0u), three(row, 3u)).bare, 1.0);', rows);
  let chroma = 0, light = 0;
  for (const [i, { d, s, sun }] of cases.entries()) {
    const exact = skyExact(d, s);
    for (const [got, want] of [[full[i], exact.full], [bare[i], exact.bare]]) {
      const [y, yy] = [luma(got), luma(want)];
      light = Math.max(light, Math.abs(y / yy - 1));
      for (let k = 0; k < 3; k++) chroma = Math.max(chroma, Math.abs(got[k] / y - want[k] / yy));
      assert.ok(chroma < 0.02 && light < 0.03, `sun ${sun}°, view ${d.map((v) => v.toFixed(2))}: chroma ${chroma.toFixed(3)}, light ${light.toFixed(3)}`);
    }
  }
  pass(`ten steps against 2000: chroma within ${chroma.toFixed(4)}, light within ${(light * 100).toFixed(1)} %`);

  const phase = await compute(page, 'out[row] = vec4f(tbDustPhase(cell(row, 0u)));', Array.from({ length: 4000 }, (_, i) => [(i + 0.5) / 2000 - 1]));
  const total = phase.reduce((sum, [v]) => sum + v, 0) / 2000 * 2 * Math.PI;
  assert.ok(Math.abs(total - 1) < 0.01, `the dust must scatter all the light once, got ${total}`);

  // The grade: all directions, through the day, with the palettes of scene.ts.
  const palettes = [
    { name: 'noon', sun: 62, zenith: [0.024, 0.112, 0.40], stars: 0, afterglow: 1 },
    { name: 'golden hour', sun: 6, zenith: [0.025, 0.081, 0.26], stars: 0, afterglow: 1 },
    { name: 'dusk', sun: 1, zenith: [0.0070, 0.020, 0.082], stars: 1, afterglow: 1 },
    { name: 'night', sun: 1, zenith: [0.0028, 0.0072, 0.028], stars: 1, afterglow: 0 },
  ];
  const views = [...Array.from({ length: 200 }, (_, i) => {
    const y = 1 - (2 * i + 1) / 200, turn = i * 2.39996323;
    return [Math.sqrt(1 - y * y) * Math.cos(turn), y, Math.sqrt(1 - y * y) * Math.sin(turn)];
  }), [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];
  const grade = 'out[row] = vec4f(tbGradeSky(three(row, 0u), three(row, 3u), three(row, 6u), cell(row, 9u), cell(row, 10u), cell(row, 11u)), 1.0);';
  const overhead = {};
  for (const { name, sun, zenith, stars, afterglow } of palettes) {
    const row = (d, share = 1) => [...zenith, ...d, ...toward(sun, 0), stars, afterglow, share];
    const out = await compute(page, grade, views.map((d) => row(d)));
    for (const [i, rgb] of out.entries()) {
      assert.ok(Math.min(...rgb) >= 0, `${name}: no negative light`);
      assert.ok(Math.abs(luma(rgb) / luma(zenith) - 1) < 2e-3, `${name}: exposure depends on the light of the grade, so that must stay`);
      if (views[i][1] <= 0.02) assert.ok(rgb.slice(0, 3).every((v, k) => Math.abs(v - zenith[k]) < 1e-6), `${name}: the horizon belongs to the far city too`);
    }
    const [[seen], [stone]] = [await compute(page, grade, [row([0, 1, 0])]), await compute(page, grade, [row([0, 1, 0], 0.52)])];
    overhead[name] = seen.slice(0, 3).map((v) => v / luma(seen));
    const change = (rgb) => Math.max(...[0, 1, 2].map((k) => Math.abs(rgb[k] - zenith[k]) / luma(zenith)));
    if (stars) assert.ok(change(stone) < change(seen), `${name}: light for the stone keeps less of the colour`);
  }
  const before = palettes[2].zenith.map((v) => v / luma(palettes[2].zenith));
  assert.ok(overhead.dusk[2] > before[2] && overhead.dusk[0] < before[0], 'ozone must turn the dusk overhead to indigo: more blue, less red');
  pass(`light of the grade kept for ${views.length} directions at 4 hours; dusk overhead ${before.map((v) => v.toFixed(2))} → ${overhead.dusk.map((v) => v.toFixed(2))}`);
}

/* ------------------------------------------------------------------------------------------------------------------ */

async function checkScene(page, url) {
  console.log('\nThe Mikdash in Chromium on WebGPU');
  const { default: sharp } = await import('sharp');
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || /WGSL|GPUValidation|\[Invalid|uncaptured/i.test(message.text())) errors.push(message.text().slice(0, 800));
  });
  await page.addInitScript(() => {
    // Count what the device holds, and note which of the new or Ultra parts were made: a shader or a named texture.
    const gpu = window.__GPU__ = { textures: 0, texels: 0, made: [] };
    const note = (text) => { for (const name of ['smoothedPicture', 'contactShadeTerms', 'tbGradeSky', 'metalRough']) if (text.includes(name) && !gpu.made.includes(name)) gpu.made.push(name); };
    const { createTexture, createShaderModule } = GPUDevice.prototype;
    const { destroy } = GPUTexture.prototype;
    const alive = new WeakMap();
    GPUDevice.prototype.createTexture = function make(...a) {
      const texture = createTexture.apply(this, a);
      const texels = texture.width * texture.height * texture.depthOrArrayLayers * texture.sampleCount;
      note(texture.label);
      alive.set(texture, texels);
      gpu.textures++;
      gpu.texels += texels;
      return texture;
    };
    GPUTexture.prototype.destroy = function free() {
      if (alive.has(this)) { gpu.textures--; gpu.texels -= alive.get(this); alive.delete(this); }
      return destroy.call(this);
    };
    GPUDevice.prototype.createShaderModule = function compile(d) {
      note(d.code);
      return createShaderModule.call(this, d);
    };
  });
  await page.goto(`${url}?renderer=webgpu&force_sw_webgpu=1&deterministic=1&autoplay=0&hud=hidden&quality=high`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
  await page.evaluate(() => window.__TEMPLE_APP__.ready);

  /**
   * Draw one view. Three redraws the scene and its shadow map once per frame of the browser, so one of those must pass
   * between two drawings: without it the second shows the old view, or draws with a shadow map that is already freed.
   */
  const shoot = async (name, { hour = 12, quality = 'high', camera = COURT } = {}) => {
    await page.evaluate(async ({ hour, quality, camera }) => {
      const app = window.__TEMPLE_APP__;
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      app.setQuality(quality);
      app.seek(30);
      app.setSolarHour(hour);
      app.setCamera(...camera);
      await frame();
      await app.renderFrame();
      await frame();
    }, { hour, quality, camera });
    const png = await page.screenshot({ type: 'png' });
    if (keep) await writeFile(join(keep, `${name}.png`), png);
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { name, data, width: info.width, height: info.height };
  };
  /** 'low' frees the pipelines, and the next one reads the address again. Returns what the device holds in between. */
  const rounds = [];
  const start = async (query = {}) => {
    await page.evaluate((query) => {
      const address = new URL(location.href);
      for (const key of ['rcas', 'bounce']) address.searchParams.delete(key);
      for (const [key, value] of Object.entries(query)) address.searchParams.set(key, value);
      history.replaceState(null, '', address);
    }, query);
    const low = await shoot(`low-${rounds.length}`, { quality: 'low' });
    const { textures, texels } = await page.evaluate(() => window.__GPU__);
    assert.deepEqual(errors, [], 'back to low');
    rounds.push({ textures, texels });
    return low;
  };
  const mean = ({ data, width }, x0, y0, x1, y1) => {
    const sum = [0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k] += data[(y * width + x) * 3 + k];
    return sum.map((v) => v / ((x1 - x0) * (y1 - y0)));
  };
  const difference = (a, b) => {
    let sum = 0, most = 0;
    for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); sum += d; most = Math.max(most, d); }
    return { mean: sum / a.data.length, most };
  };
  const tidy = (rgb) => rgb.map((v) => Math.round(v)).join('/');

  const hours = { noon: 12, sunset: 18.2, night: 19.4 };
  let noon;
  for (const quality of ['high', 'ultra']) {
    const skies = {};
    for (const [name, hour] of Object.entries(hours)) {
      const shot = await shoot(`${quality}-${name}`, { hour, quality });
      assert.deepEqual(errors, [], `${quality} ${name}`);
      const { width, height, data } = shot;
      // The upper corners hold sky and cloud, and no building.
      const sky = mean(shot, 0, 0, Math.round(width * 0.3), Math.round(height * 0.35));
      let clipped = 0, black = 0;
      for (let i = 0; i < data.length; i += 3) {
        if (data[i] > 253 && data[i + 1] > 253 && data[i + 2] > 253) clipped++;
        if (data[i] + data[i + 1] + data[i + 2] < 3) black++;
      }
      const pixels = data.length / 3;
      assert.ok(clipped / pixels < 0.02, `${quality} ${name}: ${(100 * clipped / pixels).toFixed(1)} % is blown out`);
      assert.ok(black / pixels < 0.2, `${quality} ${name}: ${(100 * black / pixels).toFixed(1)} % is black`);
      assert.ok(Math.max(...sky) > 4, `${quality} ${name}: the sky is black`);
      assert.ok(sky[2] > sky[0], `${quality} ${name}: the sky away from the sun is blue`);
      skies[name] = { shot, sky, share: sky.map((v) => v / (sky[0] + sky[1] + sky[2])) };
    }
    const apart = (a, b) => Math.hypot(...a.share.map((v, k) => v - b.share[k]));
    for (const [a, b] of [['noon', 'sunset'], ['noon', 'night']]) {
      assert.ok(apart(skies[a], skies[b]) > 0.05, `${quality}: ${a} and ${b} have the same colour of sky`);
    }
    assert.ok(luma(skies.noon.sky) > 2 * luma(skies.sunset.sky) && luma(skies.sunset.sky) > 1.3 * luma(skies.night.sky), `${quality}: the sky must darken towards night`);
    if (quality === 'high') noon = skies.noon.shot;
    pass(`${quality}: sky at noon ${tidy(skies.noon.sky)}, sunset ${tidy(skies.sunset.sky)}, night ${tidy(skies.night.sky)}`);
  }

  // From here on 'low' stands between the drawings, so each step also builds the pipelines and frees them. All of them
  // show one view after one other view, because the shadow map keeps a little of the view and the hour before. It is the
  // gate and not the court: there, the far hills are at times drawn finer and at times coarser.
  const low = await start({ bounce: 0 });
  const unlit = await shoot('gate-bounce-0', { camera: GATE });
  await start({ rcas: 0 });
  const soft = await shoot('gate-rcas-0', { camera: GATE });
  await start({ rcas: 1 });
  const hard = await shoot('gate-rcas-1', { camera: GATE });
  await start();
  const plain = await shoot('gate', { camera: GATE });
  const again = await shoot('gate-again', { camera: GATE });
  await shoot('gate-ultra', { quality: 'ultra', camera: GATE });
  await start();

  // Light from the paving: there under the ceiling of a gate at noon.
  const [lit, bare] = [plain, unlit];
  let up = 0, down = 0, gain = 0, warm = 0;
  const [shade, sunlit] = [{ sum: 0, count: 0 }, { sum: 0, count: 0 }];
  for (let i = 0; i < lit.data.length; i += 3) {
    const [r, g, b] = [0, 1, 2].map((k) => lit.data[i + k] - bare.data[i + k]);
    const change = luma([r, g, b]);
    const without = luma(bare.data.subarray(i, i + 3));
    const kind = without >= 160 ? sunlit : without >= 48 && without < 128 ? shade : null;
    if (kind) { kind.sum += change; kind.count++; }
    gain = Math.max(gain, change);
    if (change > 2) { up++; if (r >= b) warm++; }
    if (change < -2) down++;
  }
  const [inShade, inSun] = [shade, sunlit].map(({ sum, count }) => sum / count);
  assert.ok(shade.count > 1000 && sunlit.count > 200, 'the view must hold shade and daylight');
  assert.ok(inShade > 2 && inShade < 12, `the paving must light the shade a little, not wash it out: ${inShade.toFixed(1)} of 255`);
  assert.ok(Math.abs(inSun) < 1, `what is already bright must stay: ${inSun.toFixed(1)} of 255`);
  assert.ok(down / (lit.data.length / 3) < 0.002, 'the paving must not take light away');
  assert.ok(warm > 0.95 * up, 'the light of the paving is warm');
  assert.ok(gain < 48, `the paving is too bright: +${gain.toFixed(0)} of 255`);
  pass(`paving: shaded stone +${inShade.toFixed(1)} of 255, at most +${gain.toFixed(0)}, bright surfaces +${inSun.toFixed(1)}`);

  // Sharpening: more contrast between neighbours, and never outside the range of the five pixels it reads.
  const contrast = ({ data, width, height }) => {
    let sum = 0;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 3 + 1;
      sum += Math.abs(4 * data[i] - data[i - 3] - data[i + 3] - data[i - width * 3] - data[i + width * 3]);
    }
    return sum / (width * height);
  };
  let halo = 0;
  for (const shot of [hard, plain]) for (let y = 1; y < soft.height - 1; y++) for (let x = 1; x < soft.width - 1; x++) for (let k = 0; k < 3; k++) {
    const i = (y * soft.width + x) * 3 + k;
    const five = [i, i - 3, i + 3, i - soft.width * 3, i + soft.width * 3].map((at) => soft.data[at]);
    halo = Math.max(halo, shot.data[i] - Math.max(...five), Math.min(...five) - shot.data[i]);
  }
  const [c0, c1, c2] = [soft, plain, hard].map(contrast);
  assert.ok(halo <= 2, `sharpening leaves the range of its neighbours by ${halo} of 255: a halo`);
  assert.ok(c1 > c0 * 1.02 && c2 > c1 * 1.02, `sharpening does nothing: ${c0.toFixed(2)}, ${c1.toFixed(2)}, ${c2.toFixed(2)}`);
  pass(`sharpening: local contrast ${c0.toFixed(2)} → ${c1.toFixed(2)} (0.32) → ${c2.toFixed(2)} (1), at most ${halo} of 255 outside the neighbours (grain and rounding)`);

  // The grain stays where it is from one drawing to the next, and switching leaves nothing behind.
  // Compared on the sky in the opening of the gate, because the shadow map settles only in the frame after a move.
  const opening = [0.47, 0.46, 0.53, 0.54].map((share, i) => Math.round(share * (i % 2 ? plain.height : plain.width)));
  const patch = (shot) => {
    const [x0, y0, x1, y1] = opening;
    const rows = Array.from({ length: y1 - y0 }, (_, y) => shot.data.subarray(((y0 + y) * shot.width + x0) * 3, ((y0 + y) * shot.width + x1) * 3));
    return { data: Buffer.concat(rows) };
  };
  const [blue, change] = [mean(plain, ...opening), difference(patch(plain), patch(again))];
  assert.ok(blue[2] > blue[0] + 10, `the opening must show the sky, not ${tidy(blue)}`);
  assert.ok(change.most <= 1, `one moment gives two skies, ${change.mean.toFixed(3)} apart, ${change.most} at most`);
  assert.ok(difference(noon, low).mean > 0.5, 'low and high must differ, or the effects are not drawn');
  const [last, before] = [rounds.at(-1), rounds.at(-2)];
  assert.deepEqual(last, before, 'a round of high, ultra and low must free every texture');
  const { made } = await page.evaluate(() => window.__GPU__);
  assert.deepEqual([...made].sort(), ['contactShadeTerms', 'metalRough', 'smoothedPicture', 'tbGradeSky'], 'a part of the pipelines was never made');
  const report = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
  assert.equal(report.activeBackend, 'webgpu', report.fallbackReason ?? '');
  assert.equal(report.sceneShaderAudit?.tslFallbackMaterials, 0);
  assert.deepEqual(errors, []);
  pass(`${rounds.length} times back to low: ${rounds.map((r) => r.textures).join(', ')} textures held, 0 errors, 0 of ${report.sceneShaderAudit.totalMaterials} materials on a fallback`);
}

/** Over the court, looking west to the House and up at the sky. */
const COURT = [[60, 12, 0], [-60, 45, 0], 70];
/** In the passage of the eastern gate, looking up at its ceiling of stone panels. */
const GATE = [[101, 2, 2], [120, 7, 0], 70];

try {
  if (!args.live) await checkMath();
  if (!args.math) {
    if (keep) await mkdir(keep, { recursive: true });
    const { withServer } = await import('./render-stills.mjs');
    await withServer(async ({ chromium, url }) => {
      const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, headless: true,
        args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--use-angle=vulkan',
          '--disable-gpu-watchdog', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-gpu-sandbox'],
      });
      try {
        const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
        page.setDefaultTimeout(240_000);
        await page.route('**/blank', (route) => route.fulfill({ contentType: 'text/html', body: '<title>blank</title>' }));
        await page.goto(`${url}blank`);
        await checkAir(page);
        await checkScene(page, url);
      } finally {
        await browser.close();
      }
    });
  }
  console.log(`\nAll checks passed in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
} finally {
  await vite.close();
}

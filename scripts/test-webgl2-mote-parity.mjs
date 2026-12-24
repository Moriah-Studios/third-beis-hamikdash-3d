/**
 * The twelve-band sky, the light from the paving, and the sharpening of the WebGL2 back end, against the WebGPU one.
 *
 *   node scripts/test-webgl2-mote-parity.mjs            every check (run `npm run build` first)
 *   node scripts/test-webgl2-mote-parity.mjs --math     no browser: tables, constants and wiring (seconds)
 *   node scripts/test-webgl2-mote-parity.mjs --shaders  only the shaders alone on a blank page: GLSL against WGSL
 *   node scripts/test-webgl2-mote-parity.mjs --tiers    only the Mikdash in Chromium: the sky of three tiers at three hours
 *   node scripts/test-webgl2-mote-parity.mjs --passes   only the Mikdash in Chromium: zenith, paving light, sharpening, targets
 *   ... --keep=<dir>                                    also write the pictures there, to look at them
 *
 * The browser is found as in test-visual.mjs (Playwright, CHROMIUM_EXECUTABLE_PATH). It draws in software, so it needs no
 * GPU: what passes here is the picture and the validity of the shaders, not the speed. Each part has a browser of its own,
 * so on a machine with 8 GB free the parts can run at the same time.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    math: { type: 'boolean', default: false }, shaders: { type: 'boolean', default: false },
    tiers: { type: 'boolean', default: false }, passes: { type: 'boolean', default: false },
    keep: { type: 'string' },
  },
});
const all = !args.math && !args.shaders && !args.tiers && !args.passes;
const keep = args.keep ? resolve(args.keep) : null;
const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFile(join(ROOT, path), 'utf8');
const started = Date.now();
const pass = (text) => console.log(`  PASS  ${text}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);

const { createServer } = await import('vite');
const vite = await createServer({
  configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const { SPECTRAL_AIR_WGSL } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
const { GLSL_SKY_GRADE, GLSL_SPECTRAL_AIR, SHARPNESS, STONE_BOUNCE, sharpenPeak } = await vite.ssrLoadModule('/src/materials/shaders.ts');
const { SKY_BAKE_FRAGMENT, SKY_BAKE_GRID, SKY_BAKE_VERTEX, finishFragment } = await vite.ssrLoadModule('/src/engine/scene.ts');
const { FXAAShader } = await import('three/addons/shaders/FXAAShader.js');
/** The whole air in GLSL, and the grade with the arguments that it has in WGSL. */
const AIR_GLSL = `${GLSL_SKY_GRADE}${GLSL_SPECTRAL_AIR}
  vec3 tbGradeSky(vec3 base, vec3 d, vec3 glowDir, float stars, float afterglow, float keep) {
    vec3 day, ozone;
    tbAirTints(d, glowDir, stars, day, ozone);
    return tbGradeSky(base, d, day, ozone, stars, afterglow, keep);
  }`;
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* ------------------------------------------------------------------------------------------------------------------ */

async function checkMath() {
  console.log('\nTables, constants and wiring (no browser)');
  // Read the numbers out of both shaders, so the check cannot drift away from what the devices run.
  const table = (code, pattern) => {
    const body = code.match(pattern)?.[1];
    assert.ok(body, `${pattern} is missing`);
    return [...body.matchAll(/vec4f?\(([^)]*)\)/g)].flatMap((m) => m[1].split(',').map(Number));
  };
  const names = ['tbSIG_R', 'tbVAR_R', 'tbSIG_O', 'tbSIG_M', 'tbW_R', 'tbW_G', 'tbW_B'];
  for (const name of names) {
    const wgsl = table(SPECTRAL_AIR_WGSL, new RegExp(`const ${name} = array<vec4f, 3>\\(([\\s\\S]*?)\\);`));
    const glsl = table(GLSL_SPECTRAL_AIR, new RegExp(`const vec4 ${name}\\[3\\] = vec4\\[3\\]\\(([\\s\\S]*?)\\);`));
    assert.equal(glsl.length, 12, `${name} must have twelve bands`);
    assert.deepEqual(glsl, wgsl, `${name} differs between the back ends`);
  }
  for (const name of ['tbSEA', 'tbAIR', 'tbHOME', 'tbPI', 'tbVEIL']) {
    const [wgsl, glsl] = [SPECTRAL_AIR_WGSL, AIR_GLSL].map((code) => Number(code.match(new RegExp(`${name} = ([\\d.]+);`))?.[1]));
    assert.ok(glsl > 0 && glsl === wgsl, `${name}: ${glsl} against ${wgsl}`);
  }
  pass(`${names.length} tables of twelve bands and 5 constants are the same in GLSL and WGSL`);

  const webgpu = await read('src/engine/webgpuRuntime.ts');
  const tint = webgpu.match(/STONE_BOUNCE = \{ tint: \[([^\]]*)\], most: ([\d.]+) \}/);
  assert.deepEqual([...STONE_BOUNCE.tint], tint?.[1].split(',').map(Number), 'the colour of the paving differs between the back ends');
  assert.equal(STONE_BOUNCE.most, Number(tint[2]));
  assert.equal(SHARPNESS, Number(webgpu.match(/const SHARPNESS = ([\d.]+);/)?.[1]), 'the sharpness differs between the back ends');
  assert.deepEqual([0, 0.5, 1].map(sharpenPeak), [0, 0.5, 1], '0 is off and 1 is the full lobe');

  // The corners of the grid work out the air, and the pixels only blend it in.
  assert.ok(SKY_BAKE_VERTEX.includes(GLSL_SPECTRAL_AIR) && !SKY_BAKE_FRAGMENT.includes('tbSkyLightAlong'), 'no march of the air for each pixel');
  for (const [code, calls] of [[SKY_BAKE_VERTEX, ['tbAirTints(', 'tbSunThroughAir(']], [SKY_BAKE_FRAGMENT, ['tbGradeSky(', 'tbDustPhase(']]]) {
    const main = code.slice(code.indexOf('void main()'));
    for (const call of calls) assert.ok(main.includes(call), `the sky must call ${call})`);
  }
  assert.equal(SKY_BAKE_GRID[1] % 2, 0, 'the horizon must be a line of the grid');
  assert.throws(() => finishFragment('void main() {}'), /FXAAShader/, 'an FXAA shader of another shape must not pass in silence');
  assert.equal(finishFragment(FXAAShader.fragmentShader).split('tbFinish(').length, 3, 'one definition and one call');

  const { metrics } = JSON.parse(execFileSync(process.execPath, [join(ROOT, 'scripts/ratchet.mjs'), '--json'], { encoding: 'utf8' }));
  const sites = metrics.find(({ name }) => name === 'rawShaderMaterials');
  assert.ok(sites && sites.current <= sites.ceiling, `new ShaderMaterial sites: ${JSON.stringify(sites)}`);
  pass(`same paving and sharpness as WebGPU, sky and FXAA wired, ${sites.current} of ${sites.ceiling} ShaderMaterial sites`);
}

/* ------------------------------------------------------------------------------------------------------------------ */

const RAD = Math.PI / 180;
const toward = (elevation, bearing) => [
  Math.cos(elevation * RAD) * Math.cos(bearing * RAD), Math.sin(elevation * RAD), Math.cos(elevation * RAD) * Math.sin(bearing * RAD),
];

/** Work out one expression for each row of numbers, once in GLSL on WebGL2 and once in WGSL on WebGPU. */
async function onBoth(page, expression, rows) {
  const width = rows[0].length;
  const result = await page.evaluate(async ({ glsl, wgsl, expression, data, count, width }) => {
    const problems = [];
    // WebGL2: one pixel for each row, read back as 32-bit floats.
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float target');
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }'],
      [gl.FRAGMENT_SHADER, `#define vec4f vec4
        ${glsl}
        uniform highp sampler2D rows;
        out vec4 result;
        float cell(uint row, uint i) { return texelFetch(rows, ivec2(i, row), 0).r; }
        vec3 three(uint row, uint i) { return vec3(cell(row, i), cell(row, i + 1u), cell(row, i + 2u)); }
        void main() { uint row = uint(gl_FragCoord.x); result = ${expression}; }`],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float; precision highp int;\n${code}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) problems.push(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) problems.push(gl.getProgramInfoLog(program));
    const texture = (internal, w, h, format, values) => {
      const made = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.FLOAT, values);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return made;
    };
    const target = texture(gl.RGBA32F, count, 1, gl.RGBA, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    texture(gl.R32F, width, count, gl.RED, new Float32Array(data));
    gl.viewport(0, 0, count, 1);
    gl.useProgram(program);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const seen = new Float32Array(count * 4);
    gl.readPixels(0, 0, count, 1, gl.RGBA, gl.FLOAT, seen);
    if (gl.getError()) problems.push('WebGL2 reports an error');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const device = await (await navigator.gpu.requestAdapter()).requestDevice();
    device.addEventListener('uncapturederror', (event) => problems.push(event.error.message));
    const module = device.createShaderModule({ code: `${wgsl}
      @group(0) @binding(0) var<storage, read> rows: array<f32>;
      @group(0) @binding(1) var<storage, read_write> result: array<vec4f>;
      fn cell(row: u32, i: u32) -> f32 { return rows[row * ${width}u + i]; }
      fn three(row: u32, i: u32) -> vec3f { return vec3f(cell(row, i), cell(row, i + 1u), cell(row, i + 2u)); }
      @compute @workgroup_size(8) fn main(@builtin(global_invocation_id) id: vec3u) {
        let row = id.x;
        if (row >= ${count}u) { return; }
        result[row] = ${expression};
      }` });
    const input = device.createBuffer({ size: data.length * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(input, 0, new Float32Array(data));
    const output = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const back = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });
    const encoder = device.createCommandEncoder();
    const work = encoder.beginComputePass();
    work.setPipeline(pipeline);
    work.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [input, output].map((buffer, binding) => ({ binding, resource: { buffer } })) }));
    work.dispatchWorkgroups(Math.ceil(count / 8));
    work.end();
    encoder.copyBufferToBuffer(output, 0, back, 0, count * 16);
    device.queue.submit([encoder.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const wanted = [...new Float32Array(back.getMappedRange())];
    device.destroy();
    return { seen: [...seen], wanted, problems };
  }, { glsl: AIR_GLSL, wgsl: SPECTRAL_AIR_WGSL, expression, data: rows.flat(), count: rows.length, width });
  assert.deepEqual(result.problems, [], expression);
  assert.ok(result.seen.every(Number.isFinite), `${expression}: no NaN and no infinity`);
  const split = (values) => rows.map((_, i) => values.slice(i * 4, i * 4 + 4));
  return { seen: split(result.seen), wanted: split(result.wanted) };
}

/** The largest difference between the back ends, as a share of the largest of the three numbers in its row. */
const apart = ({ seen, wanted }) => Math.max(...seen.flatMap((row, i) => {
  const size = Math.max(...wanted[i].slice(0, 3).map(Math.abs), 1e-6);
  return row.slice(0, 3).map((v, k) => Math.abs(v - wanted[i][k]) / size);
}));

async function checkAir(page) {
  console.log('\nThe GLSL of the air on WebGL2 against the WGSL on WebGPU (which test-webgpu-mote-upgrade.mjs checks against sums)');
  const erfcx = await onBoth(page, 'vec4f(tbErfcx(cell(row, 0u)))', [0, 1, 10, 0.01, 0.3, 3, 40].map((z) => [z]));
  for (const [i, exact] of [1, 0.4275836, 0.0561410].entries()) {
    assert.ok(Math.abs(erfcx.seen[i][0] / exact - 1) < 0.005, `erfcx: ${erfcx.seen[i][0]} against ${exact}`);
  }
  // From the ground to the top of the air, up, level, and down past the lowest point.
  const ways = [0, 0.75, 5, 12, 25, 39, 60].flatMap((h) => [90, 45, 8, 2, 0.5, 0, -0.5, -2, -8].map((elevation) => [h, Math.sin(elevation * RAD)]));
  const columns = apart(await onBoth(page, 'vec4f(tbColumns(cell(row, 0u), cell(row, 1u)), 1.0)', ways));

  // Noon until the sun is 5 degrees down, all around: the choice between the lit and the shaded part of the ray counts.
  const rays = [62, 24, 6, 1, 0, -2, -5].flatMap((sun) => [90, 60, 30, 15, 4, 0].flatMap((elevation) => [0, 90, 180, 250]
    .map((bearing) => [...toward(elevation, bearing), ...toward(sun, 0)])));
  const full = apart(await onBoth(page, 'vec4f(tbSkyLightAlong(three(row, 0u), three(row, 3u)).full, 1.0)', rays));
  const bare = apart(await onBoth(page, 'vec4f(tbSkyLightAlong(three(row, 0u), three(row, 3u)).bare, 1.0)', rays));
  const suns = apart(await onBoth(page, 'vec4f(tbSunThroughAir(cell(row, 0u)), 1.0)', [90, 40, 10, 3, 1, 0, -3].map((e) => [Math.sin(e * RAD)])));
  const dust = apart(await onBoth(page, 'vec4f(tbDustPhase(cell(row, 0u)))', Array.from({ length: 101 }, (_, i) => [i / 50 - 1])));
  const worst = { erfcx: apart(erfcx), columns, full, bare, suns, dust };
  for (const [name, value] of Object.entries(worst)) assert.ok(value < 2e-3, `${name}: ${value} apart`);
  pass(`${ways.length} columns and ${rays.length} rays agree with WebGPU within a share of ${Math.max(...Object.values(worst)).toExponential(1)}`);

  // The grade, with the palettes of scene.ts.
  const palettes = [
    { name: 'noon', sun: 62, zenith: [0.024, 0.112, 0.40], stars: 0, afterglow: 1 },
    { name: 'golden hour', sun: 6, zenith: [0.025, 0.081, 0.26], stars: 0, afterglow: 1 },
    { name: 'dusk', sun: 1, zenith: [0.0070, 0.020, 0.082], stars: 1, afterglow: 1 },
    { name: 'night', sun: 1, zenith: [0.0028, 0.0072, 0.028], stars: 1, afterglow: 0 },
  ];
  const views = [[0, 1, 0], [0, -1, 0], [1, 0, 0], ...Array.from({ length: 97 }, (_, i) => {
    const y = 1 - (2 * i + 1) / 97, turn = i * 2.39996323;
    return [Math.sqrt(1 - y * y) * Math.cos(turn), y, Math.sqrt(1 - y * y) * Math.sin(turn)];
  })];
  const cases = palettes.flatMap((p) => [1, 0.52].flatMap((share) => views.map((d) => ({ ...p, share, d }))));
  const grade = await onBoth(page, 'vec4f(tbGradeSky(three(row, 0u), three(row, 3u), three(row, 6u), cell(row, 9u), cell(row, 10u), cell(row, 11u)), 1.0)',
    cases.map(({ zenith, d, sun, stars, afterglow, share }) => [...zenith, ...d, ...toward(sun, 0), stars, afterglow, share]));
  assert.ok(apart(grade) < 2e-3, `the grade is ${apart(grade)} apart`);
  const overhead = {};
  for (const [i, { name, zenith, d, share }] of cases.entries()) {
    const rgb = grade.seen[i].slice(0, 3);
    assert.ok(Math.min(...rgb) >= 0, `${name}: no negative light`);
    assert.ok(Math.abs(luma(rgb) / luma(zenith) - 1) < 2e-3, `${name}: exposure depends on the light of the grade, so that must stay`);
    if (d[1] <= 0.02) assert.ok(rgb.every((v, k) => Math.abs(v - zenith[k]) < 1e-6), `${name}: the horizon belongs to the far city too`);
    if (d[1] === 1) overhead[`${name} ${share}`] = rgb.map((v) => v / luma(rgb));
  }
  const before = palettes[2].zenith.map((v) => v / luma(palettes[2].zenith));
  const after = overhead['dusk 1'];
  assert.ok(after[2] > before[2] * 1.02 && after[0] < before[0], 'ozone must turn the dusk overhead to indigo: more blue, less red');
  assert.ok(Math.abs(overhead['dusk 0.52'][2] - before[2]) < Math.abs(after[2] - before[2]), 'light for the stone keeps less of the colour');
  pass(`light of the grade kept in ${cases.length} cases; dusk overhead ${before.map((v) => v.toFixed(2))} → ${after.map((v) => v.toFixed(2))}`);

  const middles = { noon: [0.106, 0.29, 0.65], 'golden hour': [0.17, 0.235, 0.42], dusk: [0.021, 0.056, 0.185], night: [0.0085, 0.021, 0.068] };
  const drawn = await gridError(page, palettes.flatMap((p) => (p.stars ? [p.sun] : [p.sun, 35, 14, 3]).map((sun) => ({
    ...p, name: `${p.name}, sun ${sun}°`, glow: toward(sun, 0), middle: middles[p.name],
  }))));
  const coarse = drawn.reduce((a, b) => (b.gap > a.gap ? b : a));
  assert.ok(coarse.gap < 1, `the grid of the sky bake is too coarse: ${JSON.stringify(coarse)}`);
  assert.ok(drawn.every(({ sun }) => sun < 1e-4), 'the colour of the sun is one for the whole sky');
  pass(`the grid of ${SKY_BAKE_GRID.join(' × ')} cells is at most ${coarse.gap.toFixed(2)} of an 8-bit step from the air of each texel (${coarse.name})`);
}

/**
 * The sky bake works the air out at the corners of a grid and blends. Draw that grid with the real vertex shader, grade once
 * with what it hands over and once with the air of each texel, and return the largest difference in steps of an 8-bit screen.
 */
async function gridError(page, palettes) {
  const { worst, problems } = await page.evaluate(({ vertex, air, grid: [across, up], palettes }) => {
    const problems = [];
    const [width, height] = [1024, 512];
    const gl = document.createElement('canvas').getContext('webgl2');
    gl.getExtension('EXT_color_buffer_float');
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, `#define attribute in\n#define varying out\nin vec3 position; in vec2 uv;\n${vertex}`],
      [gl.FRAGMENT_SHADER, `in vec2 vUv; in vec3 vAirDay, vAirOzone, vSunTrans;
        uniform vec3 uGlowDirection, uMiddle, uZenith;
        uniform float uStars, uAfterglow;
        out vec4 result;
        ${air}
        vec3 onScreen(vec3 c) { return 255.0 * mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        void main() {
          float phi = (vUv.x - 0.5) * 6.28318530718, theta = (vUv.y - 0.5) * 3.14159265359;
          vec3 d = vec3(cos(phi) * cos(theta), sin(theta), sin(phi) * cos(theta));
          vec3 base = mix(uMiddle, uZenith, sqrt(max(d.y, 0.0)));
          vec3 gap = abs(onScreen(tbGradeSky(base, d, vAirDay, vAirOzone, uStars, uAfterglow, 1.0)) - onScreen(tbGradeSky(base, d, uGlowDirection, uStars, uAfterglow, 1.0)));
          vec3 sun = abs(vSunTrans - tbSunThroughAir(uGlowDirection.y));
          result = vec4(max(gap.r, max(gap.g, gap.b)), max(sun.r, max(sun.g, sun.b)), theta, phi);
        }`],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float; precision highp int;\n${code}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) problems.push(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return { problems: [...problems, gl.getProgramInfoLog(program)], worst: [] };
    // The corners and triangles of THREE.PlaneGeometry(2, 2, across, up).
    const corners = [], faces = [];
    for (let y = 0; y <= up; y++) for (let x = 0; x <= across; x++) corners.push(2 * x / across - 1, 1 - 2 * y / up, 0, x / across, 1 - y / up);
    for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
      const [a, b] = [y * (across + 1) + x, (y + 1) * (across + 1) + x];
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
    for (const [name, size, at] of [['position', 3, 0], ['uv', 2, 12]]) {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 20, at);
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    const at = (name) => gl.getUniformLocation(program, name);
    const worst = palettes.map(({ name, glow, middle, zenith, stars, afterglow }) => {
      gl.uniform3fv(at('uGlowDirection'), glow);
      gl.uniform3fv(at('uMiddle'), middle);
      gl.uniform3fv(at('uZenith'), zenith);
      gl.uniform1f(at('uStars'), stars);
      gl.uniform1f(at('uAfterglow'), afterglow);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      const seen = new Float32Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, seen);
      const most = { name, gap: -1, sun: 0, mean: 0 };
      for (let i = 0; i < seen.length; i += 4) {
        most.sun = Math.max(most.sun, seen[i + 1]);
        most.mean += seen[i] / (width * height / 2);
        if (!(seen[i] <= most.gap)) [most.gap, most.elevation, most.bearing] = [seen[i], seen[i + 2] * 57.3, seen[i + 3] * 57.3];
      }
      return most;
    });
    if (gl.getError()) problems.push('WebGL2 reports an error');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { worst, problems };
  }, { vertex: SKY_BAKE_VERTEX, air: AIR_GLSL, grid: SKY_BAKE_GRID, palettes });
  assert.deepEqual(problems, []);
  return worst;
}

/** The noise of three's TSL `hash`, as the grain uses it, in steps of an 8-bit screen. */
function grainAt(x, y) {
  const state = (Math.imul(x + y * 16384, 747796405) + 2891336453) >>> 0;
  const word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0;
  return (((word >>> 22) ^ word) >>> 0) / 2 ** 32 - 0.5;
}

/** Run the last pass alone on a made-up picture (0..1, rows from the bottom) that lies in a ten-bit texture, as in the app. */
async function finish(page, width, height, picture, peaks) {
  const { pictures, problems } = await page.evaluate(({ code, width, height, data, peaks }) => {
    const problems = [];
    const gl = document.createElement('canvas').getContext('webgl2');
    gl.getExtension('EXT_color_buffer_float');
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, 'out vec2 vUv; void main() { vec2 at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; vUv = at; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }'],
      [gl.FRAGMENT_SHADER, `#define varying in\n#define gl_FragColor result\nout vec4 result;\n${code}`],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float; precision highp int;\n${text}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) problems.push(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    const target = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, width, height, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, new Uint32Array(data));
    for (const [name, value] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl[value]);
    }
    gl.useProgram(program);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(gl.getUniformLocation(program, 'resolution'), 1 / width, 1 / height);
    const pictures = peaks.map((peak) => {
      gl.uniform1f(gl.getUniformLocation(program, 'uSharpenPeak'), peak);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const seen = new Float32Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, seen);
      return [...seen];
    });
    if (gl.getError()) problems.push('WebGL2 reports an error');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { pictures, problems };
  }, {
    code: finishFragment(FXAAShader.fragmentShader), width, height, peaks,
    data: Array.from({ length: width * height }, (_, i) => ([0, 1, 2].reduce((bits, k) => bits + Math.round(picture[i * 3 + k] * 1023) * 2 ** (10 * k), 0) + 3 * 2 ** 30) >>> 0),
  });
  assert.deepEqual(problems, []);
  // Without the grain, in steps of an 8-bit screen.
  return pictures.map((seen) => Float64Array.from({ length: width * height * 3 }, (_, at) => {
    const i = Math.floor(at / 3);
    return seen[i * 4 + at % 3] * 255 - grainAt(i % width, Math.floor(i / width));
  }));
}

async function checkFinish(page) {
  console.log('\nThe last pass alone: FXAA, sharpening and grain in one draw');
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [width, height] = [64, 48];
  const cell = (x, y, k) => (y * width + x) * 3 + k;
  const paint = (colour) => Float64Array.from({ length: width * height * 3 }, (_, i) => colour(Math.floor(i / 3) % width, Math.floor(i / 3 / width), i % 3));
  /** RCAS as a pass of its own over a finished picture (0..255), as on WebGPU. Written from ffx_fsr1.h. */
  const rcas = (from, peak) => paint((x, y, k) => {
    if (x < 1 || y < 1 || x > width - 2 || y > height - 2) return from[cell(x, y, k)];
    const at = (u, v) => [0, 1, 2].map((c) => from[cell(x + u, y + v, c)] / 255);
    const e = at(0, 0), ring = [at(0, -1), at(-1, 0), at(1, 0), at(0, 1)];
    const least = [0, 1, 2].map((c) => Math.min(...ring.map((v) => v[c]))), most = [0, 1, 2].map((c) => Math.max(...ring.map((v) => v[c])));
    const luma2 = (v) => 0.5 * v[0] + v[1] + 0.5 * v[2];
    const lower = Math.min(1, luma2(e) / Math.min(...ring.map(luma2)));
    const lobes = [0, 1, 2].map((c) => Math.max(-least[c] * lower / (4 * most[c]), (1 - most[c]) / (4 * least[c] - 4)));
    const lobe = Math.max(-0.1875, Math.min(Math.max(...lobes), 0)) * peak;
    const sharp = (ring.reduce((sum, v) => sum + v[k], 0) * lobe + e[k]) / (4 * lobe + 1);
    return 255 * Math.min(Math.max(sharp, Math.min(least[k], e[k])), Math.max(most[k], e[k]));
  });
  /** Mean and largest difference of two pictures, three pixels away from the border. */
  const between = (a, b) => {
    let sum = 0, count = 0, most = 0;
    for (let y = 3; y < height - 3; y++) for (let x = 3; x < width - 3; x++) for (let k = 0; k < 3; k++) {
      const d = Math.abs(a[cell(x, y, k)] - b[cell(x, y, k)]);
      sum += d;
      count++;
      most = Math.max(most, d);
    }
    return { mean: sum / count, most };
  };
  const peaks = [0, sharpenPeak(SHARPNESS), 1];

  // Contrast so low that FXAA leaves every pixel alone: the result must be RCAS and nothing else.
  const faint = await finish(page, width, height, paint(() => 0.5 + 0.012 * random()), peaks);
  const off = Math.max(...[1, 2].map((n) => between(faint[n], rcas(faint[0], peaks[n])).most));
  assert.ok(between(faint[2], faint[0]).mean > 0.1, 'the full strength must show');
  assert.ok(off < 0.01, `the sharpening differs from RCAS by ${off.toFixed(4)} of 255`);

  // Edges, where FXAA moves its read. WebGPU smooths the whole picture first, and one draw has to come close to that. The
  // blocks are the worst case: small patches of strong colour, where nearly every pixel lies on an edge.
  const levels = Array.from({ length: 40 }, () => [random(), random(), random()]);
  const pictures = {
    step: paint((x, y) => (y > 20 + x / 9 ? 0.62 : 0.36)),
    steep: paint((x, y) => (x > 20 + y / 5 ? 0.8 : 0.3)),
    blocks: paint((x, y, k) => levels[(Math.floor((x + y * 0.31) / 7) + 5 * Math.floor((y - x * 0.17 + 20) / 6)) % 40][k]),
  };
  let halo = 0, share = 0;
  for (const [name, picture] of Object.entries(pictures)) {
    const seen = await finish(page, width, height, picture, peaks);
    for (const n of [1, 2]) {
      const [gap, effect] = [between(seen[n], rcas(seen[0], peaks[n])), between(seen[n], seen[0])];
      if (name !== 'blocks') share = Math.max(share, gap.mean / effect.mean);
      if (n === 1) assert.ok(gap.mean < 0.3 && gap.most < 10, `${name}: ${gap.mean.toFixed(2)} of 255 from sharpening in a pass of its own, ${gap.most.toFixed(1)} at most`);
    }
    // Its reads reach two pixels, and no result may leave their range.
    for (const shot of seen) for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) for (let k = 0; k < 3; k++) {
      let least = Infinity, most = -Infinity;
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
        const value = Math.round(picture[cell(x + u, y + v, k)] * 1023) / 1023 * 255;
        least = Math.min(least, value);
        most = Math.max(most, value);
      }
      halo = Math.max(halo, least - shot[cell(x, y, k)], shot[cell(x, y, k)] - most);
    }
  }
  assert.ok(share < 0.35, `on an edge one draw misses ${(100 * share).toFixed(0)} % of the effect of two`);
  assert.ok(halo < 0.02, `a ring: ${halo.toFixed(3)} of 255 outside of the pixels around`);
  pass(`RCAS within ${off.toFixed(4)} of 255 of the formula; on an edge within ${(100 * share).toFixed(0)} % of a pass of its own, and no ring (${halo.toFixed(3)})`);

  // A sky that gains three steps of an 8-bit screen over the width. Without grain each block sits up to half a step off.
  const ramp = Float64Array.from({ length: 256 * 64 * 3 }, (_, i) => (40 + 3 * (Math.floor(i / 3) % 256) / 256) / 255);
  const [slow] = await finish(page, 256, 64, ramp, [peaks[1]]);
  let banded = 0, grained = 0;
  for (let x = 8; x < 248; x += 8) {
    let [bare, shown, want] = [0, 0, 0];
    for (let y = 0; y < 64; y++) for (let u = x; u < x + 8; u++) {
      const i = (y * 256 + u) * 3;
      want += ramp[i] * 255;
      bare += Math.round(ramp[i] * 255);
      shown += Math.round(slow[i] + grainAt(u, y));
    }
    banded = Math.max(banded, Math.abs(bare - want) / 512);
    grained = Math.max(grained, Math.abs(shown - want) / 512);
  }
  assert.ok(grained < 0.2 && grained < banded / 2, `the grain leaves bands: ${grained.toFixed(3)} of a step, ${banded.toFixed(3)} without it`);
  pass(`a slow gradient on an 8-bit screen is off by ${grained.toFixed(2)} of a step at most, and by ${banded.toFixed(2)} without the grain`);
}

/* ------------------------------------------------------------------------------------------------------------------ */

/** Over the court, looking west to the House and up at the sky. */
const COURT = [[60, 12, 0], [-60, 45, 0], 70];
/** In the passage of the eastern gate, looking up at its ceiling of stone panels. */
const GATE = [[101, 2, 2], [120, 7, 0], 70];
/** In the Heichal, looking west to the Paroches. */
const HEICHAL = [[-45, 6, 0], [-60, 12, 3], 70];
/** From the court, up into the sky away from the sun. */
const ZENITH = [[60, 12, 0], [45, 60, 0], 60];

const HOURS = { noon: 12, sunset: 18.2, dusk: 19.4 };
const mean = ({ data, width, height }, x0, y0, x1, y1) => {
  const [l, t, r, b] = [x0 * width, y0 * height, x1 * width, y1 * height].map(Math.round);
  const sum = [0, 0, 0];
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) for (let k = 0; k < 3; k++) sum[k] += data[(y * width + x) * 3 + k];
  return sum.map((v) => v / ((r - l) * (b - t)));
};
const tidy = (rgb) => rgb.map((v) => Math.round(v)).join('/');

/** Start the app at 'low' on WebGL2, and keep a record of its shaders, its targets and every error. */
async function openScene(page, url) {
  const { default: sharp } = await import('sharp');
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || /GL_INVALID|INVALID_|Shader Error|not compiled|context lost/i.test(message.text())) errors.push(message.text().slice(0, 800));
  });
  let loading = 0, lastLoad = Date.now();
  page.on('request', () => { loading++; });
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, () => { loading--; lastLoad = Date.now(); });
  await page.addInitScript(() => {
    // Which of the parts were compiled, what the compiler said, and which targets the device holds.
    const seen = window.__GL__ = { made: [], failed: [], targets: {}, samples: {} };
    const programs = {};
    /** What a uniform of the last pass that has it holds now. */
    window.__UNIFORM__ = (name) => {
      const { gl, program } = programs[name];
      return gl.getUniform(program, gl.getUniformLocation(program, name));
    };
    /** Change it behind the back of three.js, which sends a number again only when its own value changes. */
    window.__FORCE__ = (name, value) => {
      const { gl, program } = programs[name];
      const current = gl.getParameter(gl.CURRENT_PROGRAM);
      gl.useProgram(program);
      gl.uniform1f(gl.getUniformLocation(program, name), value);
      gl.useProgram(current);
    };
    const parts = { sky: 'tbGradeSky', finish: 'tbFinish', contact: 'uBounceGain', bloom: 'karis', shade: 'TB_AO_HALF_RES' };
    const proto = WebGL2RenderingContext.prototype;
    const { shaderSource, linkProgram, texImage2D, texStorage2D, renderbufferStorageMultisample } = proto;
    proto.shaderSource = function source(shader, code) {
      for (const [name, text] of Object.entries(parts)) if (code.includes(text) && !seen.made.includes(name)) seen.made.push(name);
      return shaderSource.call(this, shader, code);
    };
    proto.linkProgram = function link(program) {
      linkProgram.call(this, program);
      // Asking at once would wait for the compiler each time, so only the programs of this change are asked.
      const mine = this.getAttachedShaders(program).filter((shader) => /tbGradeSky|tbFinish|uBounceGain/.test(this.getShaderSource(shader)));
      if (mine.length && !this.getProgramParameter(program, this.LINK_STATUS)) {
        seen.failed.push(this.getProgramInfoLog(program), ...mine.map((shader) => this.getShaderInfoLog(shader)));
      }
      for (const name of mine.length ? ['uBounceGain', 'uSharpenPeak'] : []) if (this.getUniformLocation(program, name)) programs[name] = { gl: this, program };
    };
    proto.texImage2D = function image(...a) {
      // An empty picture is a target. Count the formats of those that have the size of the canvas.
      if (a.length === 9 && a[8] === null && a[3] === this.canvas.width && a[4] === this.canvas.height) seen.targets[a[2]] = (seen.targets[a[2]] ?? 0) + 1;
      return texImage2D.apply(this, a);
    };
    proto.texStorage2D = function storage(...a) {
      // Depth textures. A loaded picture never has the size of the canvas.
      if (a[3] === this.canvas.width && a[4] === this.canvas.height) seen.targets[a[2]] = (seen.targets[a[2]] ?? 0) + 1;
      return texStorage2D.apply(this, a);
    };
    proto.renderbufferStorageMultisample = function samples(...a) {
      if (a[3] === this.canvas.width) seen.samples[a[2]] = (seen.samples[a[2]] ?? 0) + 1;
      return renderbufferStorageMultisample.apply(this, a);
    };
  });
  await page.goto(`${url}?renderer=webgl&deterministic=1&autoplay=0&hud=hidden&quality=low`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
  await page.evaluate(() => window.__TEMPLE_APP__.ready);
  pass('the page is up at low');

  /** Draw one view and read the canvas, which keeps its picture with `deterministic=1`. Without a view, draw the last one again. */
  const draw = async (name, view) => {
    const drawn = await page.evaluate(async (view) => {
      const app = window.__TEMPLE_APP__;
      if (view) {
        app.setQuality(view.quality);
        app.seek(30);
        app.setSolarHour(view.hour);
        app.setCamera(...view.camera);
      }
      await app.renderFrame();
      const canvas = document.querySelector('#app canvas');
      const glError = canvas.getContext('webgl2').getError();
      const uniforms = window.__GL__.made.includes('contact') ? { gain: window.__UNIFORM__('uBounceGain'), peak: window.__UNIFORM__('uSharpenPeak') } : null;
      return { glError, uniforms, png: canvas.toDataURL('image/png').split(',')[1] };
    }, view);
    assert.equal(drawn.glError, 0, `${name}: WebGL2 reports error ${drawn.glError}`);
    assert.deepEqual(errors, [], name);
    return drawn;
  };
  /**
   * Trees and larger textures of a tier load after its first picture, and renderFrame() does not wait for them. With `rest`,
   * draw until nothing loads any more and two pictures are equal to the last bit, so that two shots can be compared.
   */
  const shoot = async (name, { rest = false, ...view } = {}) => {
    let { png, uniforms } = await draw(name, Object.keys(view).length ? { hour: 12, quality: 'high', camera: COURT, ...view } : undefined);
    for (let equal = 0, tries = 0; rest && equal < 1; tries++) {
      assert.ok(tries < 12, `${name}: the picture does not come to rest`);
      while (loading > 0 || Date.now() - lastLoad < 1500) await new Promise((done) => setTimeout(done, 100));
      const next = await draw(name);
      equal = next.png === png ? equal + 1 : 0;
      ({ png, uniforms } = next);
    }
    const bytes = Buffer.from(png, 'base64');
    if (keep) await writeFile(join(keep, `${name}.png`), bytes);
    const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { name, data, width: info.width, height: info.height, ...uniforms };
  };
  const seen = () => page.evaluate(() => window.__GL__);
  /** 'low' puts the passes to sleep, and they read the address again when they come back. */
  const start = async (query = {}) => {
    await page.evaluate((query) => {
      const address = new URL(location.href);
      for (const key of ['rcas', 'bounce']) address.searchParams.delete(key);
      for (const [key, value] of Object.entries(query)) address.searchParams.set(key, value);
      history.replaceState(null, '', address);
      window.__TEMPLE_APP__.setQuality('low');
    }, query);
  };
  /** At the end: every shader of this change links, the back end is WebGL2, and nothing reported an error. */
  const finishUp = async () => {
    const record = await seen();
    assert.deepEqual(record.failed, [], 'a shader of this change does not link');
    const report = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
    assert.equal(report.activeBackend, 'webgl2', JSON.stringify(report));
    assert.deepEqual(errors, []);
    return record;
  };
  return { shoot, seen, start, finishUp };
}

async function checkTiers(page, url) {
  console.log('\nThe Mikdash in Chromium on WebGL2: three tiers at three hours');
  const { shoot, seen, finishUp } = await openScene(page, url);
  for (const quality of ['low', 'medium', 'high']) {
    const skies = {};
    for (const [name, hour] of Object.entries(HOURS)) {
      const shot = await shoot(`${quality}-${name}`, { hour, quality });
      const { data } = shot;
      // The upper corners hold sky and cloud, and no building.
      const sky = mean(shot, 0, 0, 0.3, 0.35);
      const pixels = data.length / 3;
      let clipped = 0, black = 0;
      for (let i = 0; i < data.length; i += 3) {
        if (data[i] > 253 && data[i + 1] > 253 && data[i + 2] > 253) clipped++;
        if (data[i] + data[i + 1] + data[i + 2] < 3) black++;
      }
      assert.ok(clipped / pixels < 0.02, `${quality} ${name}: ${(100 * clipped / pixels).toFixed(1)} % is blown out`);
      assert.ok(black / pixels < 0.2, `${quality} ${name}: ${(100 * black / pixels).toFixed(1)} % is black`);
      assert.ok(sky[2] > 4 && sky[2] > sky[0], `${quality} ${name}: the sky away from the sun is blue, not ${tidy(sky)}`);
      skies[name] = sky;
    }
    assert.ok(luma(skies.noon) > 2 * luma(skies.sunset) && luma(skies.sunset) > 1.3 * luma(skies.dusk), `${quality}: the sky must darken towards night`);
    const { made, samples, targets } = await seen();
    if (quality === 'low') {
      assert.deepEqual(made, ['sky'], 'low must compile no pass over the picture');
      assert.deepEqual([samples, targets], [{}, {}], 'low must hold no target of the size of the picture');
    }
    pass(`${quality}: sky at noon ${tidy(skies.noon)}, sunset ${tidy(skies.sunset)}, dusk ${tidy(skies.dusk)}${quality === 'low' ? ', no pass over the picture' : ''}`);
  }
  await finishUp();
  pass('0 errors');
}

async function checkPasses(page, url) {
  console.log('\nThe Mikdash in Chromium on WebGL2: zenith, paving light, sharpening and targets at high');
  const { shoot, start, finishUp } = await openScene(page, url);
  // Overhead at dusk: indigo, so blue leads by far and red stays under it, but the sky is not grey and not black.
  const zeniths = { dusk: await shoot('zenith-dusk', { camera: ZENITH, hour: HOURS.dusk }) };
  await start({ bounce: 0 });
  zeniths.noon = await shoot('zenith-noon', { camera: ZENITH });
  const [day, dusk] = [zeniths.noon, zeniths.dusk].map((shot) => mean(shot, 0.35, 0.1, 0.65, 0.5));
  const share = (rgb) => rgb.map((v) => v / (rgb[0] + rgb[1] + rgb[2]));
  assert.ok(dusk[2] > 1.5 * dusk[1] && dusk[2] > 1.5 * dusk[0], `the zenith at dusk must be indigo, not ${tidy(dusk)}`);
  assert.ok(share(dusk)[2] > share(day)[2] + 0.03 && share(dusk)[1] < share(day)[1], `dusk ${tidy(dusk)} must have a colour of its own beside noon ${tidy(day)}`);
  pass(`zenith: noon ${tidy(day)}, dusk ${tidy(dusk)}`);

  // Each of these comes to rest only if the grain stays where it is from one picture to the next.
  await start({ rcas: 0 });
  const soft = await shoot('gate-rcas-0', { camera: GATE, rest: true });
  // The same scene with the light of the paving off, and no change besides.
  await page.evaluate(() => window.__FORCE__('uBounceGain', 0));
  const unlit = await shoot('gate-bounce-0');
  await page.evaluate((gain) => window.__FORCE__('uBounceGain', gain), soft.gain);
  assert.ok((await shoot('gate-rcas-0')).data.equals(soft.data), 'only the light of the paving may differ');
  await start({ rcas: 1 });
  const hard = await shoot('gate-rcas-1', { camera: GATE, rest: true });
  await start();
  const plain = await shoot('gate', { camera: GATE, rest: true });

  const near = (a, b) => Math.abs(a - b) < 1e-6;
  assert.ok(zeniths.noon.gain === 0 && unlit.gain === 0 && [soft, hard, plain].every(({ gain }) => near(gain, STONE_BOUNCE.most)), `?bounce: ${zeniths.noon.gain}, ${plain.gain}`);
  assert.ok(unlit.peak === 0 && soft.peak === 0 && near(plain.peak, sharpenPeak(SHARPNESS)) && hard.peak === 1, `?rcas: ${soft.peak}, ${plain.peak}, ${hard.peak}`);

  // Light from the paving: there under the ceiling of a gate at noon.
  let up = 0, down = 0, gain = 0, warm = 0;
  const [shade, sunlit] = [{ sum: 0, count: 0 }, { sum: 0, count: 0 }];
  for (let i = 0; i < soft.data.length; i += 3) {
    const [r, g, b] = [0, 1, 2].map((k) => soft.data[i + k] - unlit.data[i + k]);
    const change = luma([r, g, b]);
    const without = luma(unlit.data.subarray(i, i + 3));
    const kind = without >= 160 ? sunlit : without >= 48 && without < 128 ? shade : null;
    if (kind) { kind.sum += change; kind.count++; }
    gain = Math.max(gain, change);
    if (change > 2) { up++; if (r >= b) warm++; }
    if (change < -2) down++;
  }
  const [inShade, inSun] = [shade, sunlit].map(({ sum, count }) => sum / count);
  assert.ok(shade.count > 1000 && sunlit.count > 200, `the view must hold shade and daylight: ${shade.count}, ${sunlit.count}`);
  assert.ok(inShade > 2 && inShade < 12, `the paving must light the shade a little, not wash it out: ${inShade.toFixed(1)} of 255`);
  assert.ok(Math.abs(inSun) < 1, `what is already bright must stay: ${inSun.toFixed(1)} of 255`);
  const darker = down / (soft.data.length / 3);
  assert.ok(darker < 0.002, `the paving must not take light away: ${(100 * darker).toFixed(2)} % is darker`);
  assert.ok(warm > 0.95 * up, 'the light of the paving is warm');
  assert.ok(gain < 48, `the paving is too bright: +${gain.toFixed(0)} of 255`);
  pass(`paving: shaded stone +${inShade.toFixed(1)} of 255, at most +${gain.toFixed(0)}, bright surfaces +${inSun.toFixed(1)}, ${(100 * darker).toFixed(2)} % darker`);

  // Inside the House the baked radiosity does this work, and by night the paving is dark: the gain is 0 and not only small.
  const room = await shoot('heichal', { camera: HEICHAL });
  assert.ok(mean(room, 0, 0, 1, 1)[0] > 8, 'the room must be in view');
  assert.equal(room.gain, 0, 'no light from the paving in the Heichal');
  assert.equal(zeniths.dusk.gain, 0, 'no light from the paving by night');

  // Sharpening: more contrast between neighbours, in the same picture.
  const contrast = ({ data, width, height }) => {
    let sum = 0;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 3 + 1;
      sum += Math.abs(4 * data[i] - data[i - 3] - data[i + 3] - data[i - width * 3] - data[i + width * 3]);
    }
    return sum / (width * height);
  };
  const [c0, c1, c2] = [soft, plain, hard].map(contrast);
  assert.ok(c1 > c0 * 1.02 && c2 > c1 * 1.02, `sharpening does nothing: ${c0.toFixed(2)}, ${c1.toFixed(2)}, ${c2.toFixed(2)}`);
  // The four reads are of the picture before its edges are smoothed. So a thin detail can win back a part of what the smoothing
  // took: next to nowhere at the default strength, and at 1 for a small share. checkFinish proves that nothing leaves the
  // range of the picture that goes in, which is what a halo would do.
  const beyond = [plain, hard].map((shot) => ({ shot, most: 0, over2: 0, over5: 0 }));
  for (const row of beyond) for (let y = 2; y < soft.height - 2; y++) for (let x = 2; x < soft.width - 2; x++) for (let k = 0; k < 3; k++) {
    let least = 255, most = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
      const value = soft.data[((y + v) * soft.width + x + u) * 3 + k];
      least = Math.min(least, value);
      most = Math.max(most, value);
    }
    const value = row.shot.data[(y * soft.width + x) * 3 + k];
    const out = Math.max(value - most, least - value);
    row.most = Math.max(row.most, out);
    if (out > 2) row.over2 += 1 / soft.data.length;
    if (out > 5) row.over5 += 1 / soft.data.length;
  }
  const [usual, full] = beyond;
  assert.ok(usual.over5 < 1e-4 && usual.over2 < 0.005 && usual.most < 10, `the default sharpening leaves the range of the smoothed pixels around: ${JSON.stringify({ ...usual, shot: 0 })}`);
  assert.ok(full.over2 < 0.03 && full.most < 32, `the full sharpening leaves the range of the smoothed pixels around: ${JSON.stringify({ ...full, shot: 0 })}`);
  pass(`no light from the paving in the Heichal and at dusk; local contrast ${c0.toFixed(2)} → ${c1.toFixed(2)} (0.32) → ${c2.toFixed(2)} (1)`);
  pass(`beyond the smoothed pixels around: ${usual.most} of 255 at most and ${(100 * usual.over2).toFixed(2)} % by more than 2 (0.32); ${full.most} and ${(100 * full.over2).toFixed(2)} % (1)`);

  const { made, samples, targets } = await finishUp();
  assert.deepEqual([...made].sort(), ['bloom', 'contact', 'finish', 'shade', 'sky'], 'a part was never compiled');
  // One multisampled target, for the scene: its colour and its depth. The composer adds none and has no depth of its own.
  const { RGBA16F, DEPTH, RGB10_A2, RGBA8, R8 } = { RGBA16F: 0x881A, DEPTH: 0x81A6, RGB10_A2: 0x8059, RGBA8: 0x8058, R8: 0x8229 };
  assert.deepEqual(Object.keys(samples).map(Number).sort(), [DEPTH, RGBA16F].sort(), `multisampled: ${JSON.stringify(samples)}`);
  assert.equal(samples[RGBA16F], samples[DEPTH], 'colour and depth of one target');
  // The passes hold what they held before this change. For each time that they come into use: three half-float pictures (the
  // scene and the two of the composer), the graded picture and the depth of the scene. With smoke in view the scene also
  // keeps a copy of its depth, which is a depth texture with an empty one-byte picture.
  const uses = targets[RGB10_A2];
  assert.ok(uses > 0 && targets[RGBA16F] === 3 * uses && targets[DEPTH] === uses + (targets[R8] ?? 0) && !targets[RGBA8], `targets of the size of the picture: ${JSON.stringify(targets)}`);
  pass('0 errors; only the scene is multisampled, and the passes hold the same targets as before');
}

/** Check one part on a page of a new browser, so that the parts do not share memory. */
async function inBrowser(part) {
  const { withServer } = await import('./render-stills.mjs');
  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, headless: true,
      // WebGL2 as in render-stills.mjs, and WebGPU beside it to compare the numbers.
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--disable-gpu-watchdog', '--disable-dev-shm-usage'],
    });
    try {
      const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
      page.setDefaultTimeout(240_000);
      await part(page, url);
    } finally {
      await browser.close();
    }
  });
}

try {
  if (keep) await mkdir(keep, { recursive: true });
  if (all || args.math) await checkMath();
  if (all || args.shaders) {
    await inBrowser(async (page, url) => {
      await page.route('**/blank', (route) => route.fulfill({ contentType: 'text/html', body: '<title>blank</title>' }));
      await page.goto(`${url}blank`);
      await checkAir(page);
      await checkFinish(page);
    });
  }
  if (all || args.tiers) await inBrowser(checkTiers);
  if (all || args.passes) await inBrowser(checkPasses);
  console.log(`\nAll checks passed in ${((Date.now() - started) / 1000).toFixed(0)} s.`);
} finally {
  await vite.close();
}

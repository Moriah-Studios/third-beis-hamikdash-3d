/**
 * The coloured air over the hills, the look of the fast tiers, the shade in the joints of the stone, and TRAA.
 *
 *   node scripts/test-render-polish-traa.mjs             every check (run `npm run build` first)
 *   node scripts/test-render-polish-traa.mjs --math      no browser: constants, emitted shaders, teardown (seconds)
 *   node scripts/test-render-polish-traa.mjs --live      only the checks in Chromium
 *   ... --eras=all                                       also draw every era with TRAA (some minutes more)
 *   ... --keep=<dir>                                     also write the pictures there, to look at them
 *
 * The browser draws on the software Vulkan device, so what passes here is the picture and the validity of the shaders,
 * not the speed.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    math: { type: 'boolean', default: false }, live: { type: 'boolean', default: false },
    eras: { type: 'string', default: 'some' }, keep: { type: 'string' },
  },
});
const keep = args.keep ? resolve(args.keep) : null;
const started = Date.now();
const pass = (text) => console.log(`  PASS  ${text}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** WebGPU promises 16 vertex attributes and 8 vertex buffers, and no more. */
const MAX_ATTRIBUTES = 16;
const MAX_BUFFERS = 8;

/* ------------------------------------------------------------------------------------------------------------------ */

async function checkMath() {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  try {
    const shaders = await vite.ssrLoadModule('/src/materials/shaders.ts');
    const textures = await vite.ssrLoadModule('/src/materials/textures.ts');
    const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
    await vite.ssrLoadModule('/src/engine/scene.ts');
    const { createPostProcessing } = await vite.ssrLoadModule('/src/engine/webgpuRuntime.ts');
    const T = await import('three/webgpu');
    const { mrt, output, velocity } = await import('three/tsl');
    const { AERIAL_LIGHT, ACES_LOOK } = shaders;

    console.log('\nThe air between the eye and the hills');
    // The same steps as `tbAerial` and `tbAirDepth`, to look at what they do to a colour.
    const air = (toSun, reach, seen, light) => {
      const optical = reach * reach + AERIAL_LIGHT.near * Math.max(reach - AERIAL_LIGHT.clear, 0);
      const day = smooth(...AERIAL_LIGHT.day, luma(light));
      const left = seen.map((_, k) => Math.exp(-optical * (AERIAL_LIGHT.away[k] + (AERIAL_LIGHT.toward[k] - AERIAL_LIGHT.away[k]) * toSun)));
      return seen.map((v, k) => {
        const tint = AERIAL_LIGHT.slate[k] + (AERIAL_LIGHT.gold[k] - AERIAL_LIGHT.slate[k]) * toSun;
        const lit = light[k] * (1 + (tint - 1) * left[1] * day * AERIAL_LIGHT.tint);
        return lit + (v - lit) * left[k];
      });
    };
    const noon = [0.62, 0.73, 0.855], night = [0.012, 0.018, 0.04], hill = [0.36, 0.31, 0.2];
    const warmth = ([r, , b]) => r / b;
    for (const toSun of [0, 0.5, 1]) {
      assert.ok(air(toSun, 0.01, hill, noon).every((v, k) => Math.abs(v - hill[k]) < 1e-3), 'a stone court close by has no air in front of it');
      const last = air(toSun, 3.2, hill, noon);
      assert.ok(last.every((v, k) => Math.abs(v - noon[k]) < 0.012), `the last hills must meet the sky without a line: ${last}`);
      let before = Infinity;
      for (let reach = 0; reach < 3; reach += 0.02) {
        const gap = Math.abs(luma(air(toSun, reach, hill, noon)) - luma(noon));
        assert.ok(gap <= before + 1e-3, 'each ridge must stand nearer to the colour of the sky than the one before it');
        before = gap;
      }
    }
    // Half a kilometre to two, at the fog density of noon.
    for (const reach of [0.16, 0.32, 0.64]) {
      const [away, toward] = [air(0, reach, hill, noon), air(1, reach, hill, noon)];
      assert.ok(warmth(toward) > 1.05 * warmth(away), `at ${reach} the hills towards the sun must be warmer`);
    }
    const [dark, darker] = [air(0, 0.5, hill.map((v) => v * 0.03), night), air(1, 0.5, hill.map((v) => v * 0.03), night)];
    assert.ok(Math.abs(warmth(dark) - warmth(darker)) < 0.35, 'at night the air has no gold and no slate');
    pass(`at 1 km red to blue is ${warmth(air(0, 0.32, hill, noon)).toFixed(2)} away from the sun and ${warmth(air(1, 0.32, hill, noon)).toFixed(2)} towards it; no seam at the horizon`);

    // Emit the real WGSL without a device, as checkPass147 in test.mjs does, and look for the shared numbers in both.
    const renderer = new T.WebGPURenderer({ canvas: { width: 32, height: 16 } });
    renderer._bindings = { getSharedBindGroup: (group) => group };
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(), sun = new T.DirectionalLight();
    scene.fog = new T.FogExp2(0xffffff, 0.0003);
    const bridge = createTslSceneBridge({ skyUniforms: {} });
    const emit = (mesh, targets = null) => {
      renderer.setMRT(targets);
      const builder = renderer.backend.createNodeBuilder(mesh, renderer);
      builder.scene = scene;
      builder.camera = camera;
      builder.fogNode = {};
      builder.getUniformBufferLimit = () => 65536;
      builder.lightsNode = new T.LightsNode().setLights([sun]);
      builder.build();
      renderer.setMRT(null);
      return builder;
    };
    // GLSL writes 1.420 and WGSL 1.42, so compare numbers.
    const numbers = (code) => new Set([...code.matchAll(/(?<![\w.])\d+\.\d+/g)].map((m) => Number(m[0])));
    const holds = (code, values, what) => {
      const found = numbers(code);
      for (const value of values) assert.ok(found.has(value), `${what} does not use ${value}`);
    };
    const airNumbers = [AERIAL_LIGHT.away[0], AERIAL_LIGHT.away[2], AERIAL_LIGHT.toward[0], AERIAL_LIGHT.toward[2],
      AERIAL_LIGHT.slate[2], AERIAL_LIGHT.gold[0], AERIAL_LIGHT.near, AERIAL_LIGHT.clear, AERIAL_LIGHT.tint, ...AERIAL_LIGHT.day];
    holds(shaders.GLSL_HORIZON, airNumbers, 'GLSL_HORIZON');

    const wall = new T.MeshStandardMaterial();
    textures.addMacroVariation(wall, 0.12, 11, { stones: true, polish: 0.8 });
    wall.aoMap = new T.DataTexture(new Uint8Array(4).fill(200), 1, 1);
    const { ShaderLib, ShaderChunk } = await import('three');
    const lit = () => ({ uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader });
    const program = lit();
    wall.onBeforeCompile(program);
    const stoneMesh = new T.Mesh(new T.BoxGeometry(), wall);
    bridge.upgradeObject(stoneMesh);
    assert.ok(!stoneMesh.material.userData.tslFallback);
    const wgsl = emit(stoneMesh).fragmentShader;
    const { DRY_POLISH, STONE_TONES, CREVICE_SHADE } = textures;
    for (const [name, code] of [['the WebGL2 stone', program.fragmentShader], ['the WebGPU stone', wgsl]]) {
      holds(code, [...airNumbers, DRY_POLISH.floor, DRY_POLISH.share, STONE_TONES.depth, ...STONE_TONES.pale, STONE_TONES.relief, STONE_TONES.light], name);
    }
    holds(program.fragmentShader, [CREVICE_SHADE], 'the WebGL2 stone');
    assert.ok(stoneMesh.material.tbCrevice, 'the WebGPU sun needs the shade in the joints');
    assert.equal(program.uniforms.uTbPolish.value, 0.8);
    assert.ok(DRY_POLISH.floor >= 0.3, 'dry stone must not shine like wet stone');
    const gold = new T.MeshStandardMaterial(), golden = lit();
    textures.addMacroVariation(gold, 0.05, 8, { isGold: true, polish: 1 });
    gold.onBeforeCompile(golden);
    assert.ok(!('uTbPolish' in golden.uniforms) && !golden.fragmentShader.includes('tbCrevice'), 'gold keeps its own patina rules');
    // The carved gold of the walls: one set of numbers, and plain gold has none of it.
    const { CARVED_GOLD } = textures;
    assert.equal(golden.uniforms.uTbBurnish.value, 0, 'plain gold is not burnished');
    const relief = new T.MeshStandardMaterial(), carved = lit();
    textures.addMacroVariation(relief, 0.04, 8, { isGold: true, burnish: 1 });
    relief.onBeforeCompile(carved);
    const goldWall = new T.Mesh(new T.BoxGeometry(), relief);
    bridge.upgradeObject(goldWall);
    const goldNumbers = Object.values(CARVED_GOLD);
    holds(carved.fragmentShader, goldNumbers, 'the WebGL2 carved gold');
    holds(emit(goldWall).fragmentShader, goldNumbers, 'the WebGPU carved gold');
    const throwsBack = (l) => l * Math.min(CARVED_GOLD.gain * (l / CARVED_GOLD.mean) ** CARVED_GOLD.power, CARVED_GOLD.most / l);
    assert.ok(throwsBack(0.75) <= 0.8 && throwsBack(0.43) > 0.5 && throwsBack(0.19) < 0.19, 'raised gold shines like gold, and the hollows stay dark');
    pass('the stone and the carved gold hold the same numbers in GLSL and in WGSL; plain gold is left alone');

    // Haze is light of the scene, so it goes in before the tone map. Plain fog is encoded already and stays behind it.
    for (const name of ['standard', 'physical']) {
      const code = ShaderLib[name].fragmentShader;
      const [haze, tone, plain] = ['#include <fog_fragment>', '#include <tonemapping_fragment>', '#ifdef TB_PLAIN_FOG'].map((text) => code.indexOf(text));
      assert.ok(haze > 0 && haze < tone && tone < plain, `${name}: haze, then the tone map, then plain fog`);
      assert.equal(code.split('#include <fog_fragment>').length, 2, `${name}: one place for a haze`);
    }
    assert.match(ShaderChunk.fog_fragment, /^#ifdef TB_LIT_FOG\s+#define TB_PLAIN_FOG\s+#else/, 'a material without a haze must ask for plain fog, once');
    assert.ok(program.fragmentShader.indexOf('tbAerial(gl_FragColor') < program.fragmentShader.indexOf('#include <tonemapping_fragment>'));
    pass('WebGL2 mixes the haze in before the tone map, as WebGPU does, and leaves plain fog where three has it');

    // The look of the fast tiers: whites stay, shade deepens but stays open, greys stay grey, pale stone gets colour.
    const look = (c) => {
      const gain = ((luma(c) + ACES_LOOK.toe) / (ACES_LOOK.pivot + ACES_LOOK.toe)) ** ACES_LOOK.contrast;
      const deep = c.map((v) => v * gain);
      const pale = Math.min(...deep) / Math.max(...deep, 1e-4);
      return deep.map((v) => Math.max(0, luma(deep) + (v - luma(deep)) * (1 + ACES_LOOK.depth * pale * pale)));
    };
    const tone = ShaderChunk.tonemapping_pars_fragment;
    holds(tone, [ACES_LOOK.contrast, ACES_LOOK.toe, ACES_LOOK.depth, Number((ACES_LOOK.pivot + ACES_LOOK.toe).toFixed(3))], 'the ACES chunk');
    assert.ok(luma(look([0.8, 0.8, 0.8])) >= 0.8 && Math.max(...look([0.95, 0.95, 0.95])) < 1.02, 'white marble stays white');
    assert.ok(luma(look([0.02, 0.02, 0.02])) > 0.5 * 0.02, 'the darkest shade stays open');
    const grey = look([0.3, 0.3, 0.3]);
    assert.ok(Math.max(...grey) - Math.min(...grey) < 1e-9, 'grey must stay grey');
    let last = -1;
    for (let v = 0; v <= 1; v += 0.01) { const now = luma(look([v, v * 0.92, v * 0.8])); assert.ok(now > last); last = now; }
    const spread = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
    assert.ok(spread(look([0.7, 0.62, 0.5])) > 1.15 * spread([0.7, 0.62, 0.5]), 'limestone must gain colour');
    assert.ok(spread(look([0.02, 0.09, 0.42])) < 1.03 * spread([0.02, 0.09, 0.42]), 'the deep sky must not turn to neon');
    pass('the look of the fast tiers keeps white, grey and the deep sky, and gives pale limestone its colour');

    console.log('\nTRAA');
    // Foliage carries the most vertex data: position, normal, leaf, two colours, and the matrices of now and before.
    const count = 4;
    const leaf = new T.MeshStandardMaterial({ vertexColors: true });
    leaf.name = 'hillside-detail';
    leaf.customProgramCacheKey = () => 'tb-foliage';
    leaf.onBeforeCompile = () => {};
    const geometry = new T.BoxGeometry();
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
    geometry.setAttribute('aLeaf', new T.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
    const trees = new T.InstancedMesh(geometry, leaf, count);
    for (let i = 0; i < count; i++) trees.setColorAt(i, new T.Color(1, 1, 1));
    bridge.upgradeObject(trees);
    assert.ok(trees.material.positionNode, 'the trees must get their own TSL material');
    const layout = (targets) => {
      const attributes = emit(trees, targets).getAttributesArray();
      return attributes.reduce((sum, a) => sum + (a.type === 'mat4' ? 4 : 1), 0);
    };
    const [plain, moving] = [layout(null), layout(mrt({ output, velocity }))];
    assert.ok(plain >= 10, `the trees of this check must be as rich as the real ones, not ${plain} attributes`);
    assert.ok(moving > plain, 'the velocity target must bring the matrices of the frame before, or this proves nothing');
    assert.ok(moving <= MAX_ATTRIBUTES, `trees with TRAA read ${moving} vertex attributes of ${MAX_ATTRIBUTES}`);
    pass(`trees read ${plain} vertex attributes, and ${moving} with TRAA, of ${MAX_ATTRIBUTES}`);

    // A crowd gets longer lists when another era needs more people. three.js ties a mesh with this many vertex buffers to
    // the lists of the first draw, and its copy of the matrices for the motion vectors keeps the first length.
    const cloth = new T.MeshStandardMaterial({ vertexColors: true, fog: false });
    cloth.name = 'crowd';
    const figure = new T.BoxGeometry();
    for (const [name, size] of [['color', 3], ['aDye', 1], ['aHairMask', 1], ['aTrimMask', 1], ['aAltColor', 3]]) {
      figure.setAttribute(name, new T.BufferAttribute(new Float32Array(figure.attributes.position.count * size), size));
    }
    const crowd = new T.InstancedMesh(figure, cloth, 3);
    crowd.setColorAt(0, new T.Color(1, 1, 1));
    bridge.upgradeObject(crowd);
    const frame = () => {
      const { updateAfterNodes, vertexShader } = emit(crowd, mrt({ output, velocity }));
      const events = updateAfterNodes.filter((node) => node.constructor.type === 'EventNode');
      for (const event of events) event.updateAfter({ object: crowd });
      return { events: events.length, vertexShader };
    };
    assert.ok(frame().events > 0, 'three.js must copy the matrices of the crowd, or this proves nothing');
    let dropped = 0;
    crowd.addEventListener('dispose', () => { dropped++; });
    bridge.syncFrame();
    assert.equal(dropped, 0, 'a crowd that keeps its lists keeps its build');
    crowd.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(7 * 16), 16);
    crowd.instanceColor = new T.InstancedBufferAttribute(new Float32Array(7 * 3), 3);
    bridge.syncFrame();
    assert.equal(dropped, 1, 'a crowd with longer lists needs a new build, or WebGPU refuses the frame');
    const grown = frame();
    assert.match(grown.vertexShader, /positionPrevious = positionLocal/, 'a crowd that has grown stands still for the motion vectors');
    bridge.syncFrame();
    assert.equal(dropped, 1, 'one new build is enough');
    pass('a crowd that grows gets a new build, and does not outrun the copy of its matrices');

    // Every render target announces itself when it is freed.
    const live = new Set(), all = new Set(), names = new Set();
    const { setSize } = T.RenderTarget.prototype;
    const { render } = T.RenderPipeline.prototype;
    const watch = (target) => {
      if (!target || all.has(target)) return;
      all.add(target);
      live.add(target);
      target.addEventListener('dispose', () => live.delete(target));
    };
    T.RenderPipeline.prototype.render = function look() {
      const visited = new Set();
      this.outputNode.traverse((node) => {
        if (visited.has(node)) return;
        visited.add(node);
        names.add(node.constructor.name);
        for (const value of Object.values(node).flat()) if (value?.isRenderTarget) watch(value);
      });
    };
    T.RenderTarget.prototype.setSize = function size(...a) { watch(this); return setSize.apply(this, a); };
    const { location } = globalThis;
    globalThis.location = { search: '?traa=1' };
    let post;
    try {
      post = createPostProcessing(renderer, scene, camera, new T.Box3(), sun);
      // Nothing is drawn here, so a pipeline cannot shrink to wait for its next turn. Go through 'low', which frees it.
      for (const name of ['ultra', 'low', 'high', 'low', 'ultra', 'low', 'medium', 'low', 'ultra']) {
        const contact = name === 'high' || name === 'ultra';
        post.setEffects({
          bloom: { enabled: name !== 'low', strength: 1, radius: 1, threshold: 1 }, grade: name !== 'low',
          contactShade: { enabled: contact, samples: 4, resolutionScale: 0.5 }, ssgi: { enabled: name === 'ultra' },
          sunDirection: new T.Vector3(0.3, 0.8, 0.5).normalize(), moon: 0, interior: 0,
        });
        names.clear();
        if (name !== 'low') post.render();
        assert.equal(names.has('TRAANode'), name === 'ultra', `${name}: TRAA belongs to Ultra alone`);
      }
      post.dispose();
      post = null;
      assert.ok(all.size > 10, `only ${all.size} targets were seen`);
      assert.equal(live.size, 0, `${live.size} of ${all.size} targets are still alive after teardown`);
    } finally {
      globalThis.location = location;
      T.RenderPipeline.prototype.render = render;
      T.RenderTarget.prototype.setSize = setSize;
      post?.dispose();
      bridge.dispose();
      await renderer.dispose();
    }
    pass(`TRAA runs in Ultra alone, and all ${all.size} targets of its pipelines are freed`);
  } finally {
    await vite.close();
  }
}

/* ------------------------------------------------------------------------------------------------------------------ */

const GPU = ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--use-angle=vulkan',
  '--disable-gpu-watchdog', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-gpu-sandbox'];
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];

/** Note each render pipeline that the page asks for, its vertex layout, and what the device says against it. */
const watchPipelines = () => {
  if (typeof GPUDevice === 'undefined') return;
  const seen = window.__PIPES__ = { list: [], problems: [], pending: [], lost: null, targets: 0 };
  const { requestDevice } = GPUAdapter.prototype;
  GPUAdapter.prototype.requestDevice = async function request(d) {
    const device = await requestDevice.call(this, d);
    void device.lost.then((info) => { seen.lost = `${info.reason}: ${info.message}`; });
    device.addEventListener('uncapturederror', (event) => seen.problems.push(event.error.message.slice(0, 800)));
    return device;
  };
  for (const name of ['createRenderPipeline', 'createRenderPipelineAsync']) {
    const make = GPUDevice.prototype[name];
    GPUDevice.prototype[name] = function pipeline(d) {
      const buffers = [...(d.vertex.buffers ?? [])].filter(Boolean);
      seen.list.push({
        label: d.label, targets: d.fragment?.targets?.length ?? 0, buffers: buffers.length,
        attributes: buffers.reduce((sum, b) => sum + [...b.attributes].length, 0),
      });
      this.pushErrorScope('validation');
      const made = make.call(this, d);
      seen.pending.push(this.popErrorScope().then((error) => { if (error) seen.problems.push(`${d.label}: ${error.message.slice(0, 800)}`); },
        () => { seen.dropped = (seen.dropped ?? 0) + 1; }));
      if (made?.then) seen.pending.push(made.then(() => {}, (error) => { seen.problems.push(`${d.label}: ${error.message.slice(0, 800)}`); }));
      return made;
    };
  }
  // Textures in the shape of the picture are the targets of the passes. The others belong to figures and stone, which go
  // on loading while the test runs and stay for good, so their number says nothing about a pass.
  const alive = new WeakSet();
  const { createTexture } = GPUDevice.prototype;
  const { destroy } = GPUTexture.prototype;
  GPUDevice.prototype.createTexture = function texture(d) {
    const made = createTexture.call(this, d);
    if (made.height > 8 && Math.abs(made.width / made.height - innerWidth / innerHeight) < 0.12) {
      alive.add(made);
      seen.targets++;
    }
    return made;
  };
  GPUTexture.prototype.destroy = function free() {
    if (alive.delete(this)) seen.targets--;
    return destroy.call(this);
  };
};

async function open(chromium, url, { gpu, size, query }) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, headless: true, args: gpu ? GPU : GL });
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(400_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || /WGSL|GPUValidation|\[Invalid|uncaptured/i.test(message.text())) errors.push(message.text().slice(0, 800));
  });
  if (gpu) await page.addInitScript(watchPipelines);
  const search = new URLSearchParams({ hud: 'hidden', deterministic: 1, autoplay: 0, ...(gpu ? { renderer: 'webgpu', force_sw_webgpu: 1 } : {}), ...query });
  await page.goto(`${url}?${search}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
  await page.evaluate(() => window.__TEMPLE_APP__.ready);
  const shoot = async (name, { hour = 12, camera, frames = 2 } = {}) => {
    await page.evaluate(async ({ hour, camera, frames }) => {
      const app = window.__TEMPLE_APP__;
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      app.setSolarHour(hour);
      if (camera) app.setCamera(...camera);
      for (let i = 0; i < frames; i++) { await app.renderFrame(); await frame(); }
    }, { hour, camera, frames });
    const png = await page.screenshot({ type: 'png' });
    if (keep) await writeFile(join(keep, `${name}.png`), png);
    const { default: sharp } = await import('sharp');
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  };
  return { page, browser, errors, shoot };
}

const mean = ({ data, width, height }, x0, y0, x1, y1) => {
  const [a, b, c, d] = [x0 * width, y0 * height, x1 * width, y1 * height].map(Math.round);
  const sum = [0, 0, 0];
  for (let y = b; y < d; y++) for (let x = a; x < c; x++) for (let k = 0; k < 3; k++) sum[k] += data[(y * width + x) * 3 + k];
  return sum.map((v) => v / ((c - a) * (d - b)));
};
const tidy = (rgb) => rgb.map((v) => Math.round(v)).join('/');

/** Over the hills of Givon, where nothing but land and air fills the middle of the picture: west, then south to the sun. */
const HILLS = { west: [[6, 60, 46], [-600, -30, 0], 50], south: [[6, 60, 46], [0, -30, 700], 50] };

async function checkBothBackEnds(chromium, url) {
  console.log('\nThe same hills on WebGL2 and on WebGPU, on the tier of a phone');
  const shots = {};
  for (const gpu of [false, true]) {
    const view = await open(chromium, url, { gpu, size: [240, 320], query: { quality: 'low', era: 'givon' } });
    try {
      for (const [side, camera] of Object.entries(HILLS)) {
        (shots[side] ??= []).push(await view.shoot(`air-${gpu ? 'webgpu' : 'webgl2'}-${side}`, { hour: 15.5, camera }));
      }
      const report = await view.page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
      assert.equal(report.activeBackend, gpu ? 'webgpu' : 'webgl2', report.fallbackReason ?? '');
      if (gpu) assert.equal(report.sceneShaderAudit?.tslFallbackMaterials, 0);
      assert.deepEqual(view.errors, []);
    } finally {
      await view.browser.close();
    }
  }
  for (const [side, [gl, gpu]] of Object.entries(shots)) {
    // The far hills, and the land before them.
    for (const [what, box] of [['far', [0, 0.42, 1, 0.52]], ['near', [0, 0.55, 1, 0.75]]]) {
      const [a, b] = [mean(gl, ...box), mean(gpu, ...box)];
      const apart = Math.max(...a.map((v, k) => Math.abs(v - b[k])));
      assert.ok(apart < 14, `${side}, ${what}: WebGL2 ${tidy(a)}, WebGPU ${tidy(b)}`);
      pass(`${side}, ${what} land: WebGL2 ${tidy(a)}, WebGPU ${tidy(b)}`);
    }
  }
}

const VIEWS = {
  bayis_shlishi: [[110, 34, 84], [-30, 6, -14], 46],
  bayis_sheni: [[70, 40, -90], [-20, 2, 90], 62],
  bayis_sheni_ezra: [[70, 40, -90], [-20, 2, 90], 62],
  bayis_rishon: [[70, 40, -90], [-20, 2, 90], 62],
  givon: [[6, 26, 46], [-60, -2, -40], 58],
  shiloh: [[6, 26, 46], [-60, -2, -40], 58],
  mishkan: [[6, 26, 46], [-60, -2, -40], 58],
};
const HOUSE = [[-34, 6.2, 1.6], [-50, 5.2, -0.6], 58];

async function checkTraa(chromium, url) {
  console.log('\n?renderer=webgpu&traa=1 on Ultra');
  const view = await open(chromium, url, { gpu: true, size: [320, 180], query: { quality: 'ultra', traa: 1 } });
  const { page, errors, shoot } = view;
  /** Wait until the device has answered for every pipeline, then read what it said. */
  const settle = () => page.evaluate(async () => {
    const seen = window.__PIPES__;
    for (let n = -1; n !== seen.pending.length;) { n = seen.pending.length; await Promise.all(seen.pending); await new Promise((done) => setTimeout(done, 300)); }
    const { list, problems, lost, dropped = 0, targets } = seen;
    return { list, problems, lost, dropped, targets };
  });
  const check = async (what) => {
    const { list, problems, lost, dropped } = await settle();
    assert.equal(lost, null, `${what}: the device is gone, so its silence proves nothing`);
    assert.equal(dropped, 0, `${what}: ${dropped} pipelines got no verdict`);
    assert.deepEqual(problems, [], what);
    assert.deepEqual(errors, [], what);
    const attributes = Math.max(...list.map((p) => p.attributes)), buffers = Math.max(...list.map((p) => p.buffers));
    const widest = list.find((p) => p.attributes === attributes);
    assert.ok(attributes <= MAX_ATTRIBUTES, `${what}: ${widest.label} reads ${attributes} vertex attributes of ${MAX_ATTRIBUTES}`);
    assert.ok(buffers <= MAX_BUFFERS, `${what}: ${buffers} vertex buffers of ${MAX_BUFFERS}`);
    return { list, attributes, buffers };
  };
  const drawn = ({ data }, what) => {
    let sum = 0, square = 0;
    for (const v of data) { sum += v; square += v * v; }
    const middle = sum / data.length;
    assert.ok(middle > 25 && middle < 235 && Math.sqrt(square / data.length - middle * middle) > 15, `${what}: the picture is empty, mean ${middle.toFixed(0)}`);
  };
  try {
    const mountShot = await shoot('traa-bayis_shlishi', { hour: 15.5, camera: VIEWS.bayis_shlishi, frames: 3 });
    const mount = await check('the Mount');
    drawn(mountShot, 'the Mount');
    // Colour, motion, normal, and metal with roughness.
    assert.ok(mount.list.some((p) => p.targets === 4), 'no pipeline writes motion, so TRAA is not on');
    pass(`the Mount: ${mount.list.length} pipelines, at most ${mount.attributes} attributes and ${mount.buffers} buffers`);
    const insideShot = await shoot('traa-heichal', { hour: 15.5, camera: HOUSE, frames: 3 });
    const inside = await check('the Heichal');
    drawn(insideShot, 'the Heichal');
    pass(`the Heichal: ${inside.list.length} pipelines, at most ${inside.attributes} attributes`);
    if (args.eras === 'all') for (const [era, camera] of Object.entries(VIEWS).slice(1)) {
      await page.evaluate((next) => window.__TEMPLE_APP__.setEra(next), era);
      // A dark cover hides the change of era, and fades once the new one stands.
      await page.waitForFunction(() => document.getElementById('era-veil')?.hidden !== false);
      const shot = await shoot(`traa-${era}`, { hour: 15.5, camera, frames: 3 });
      const seen = await check(era);
      drawn(shot, era);
      pass(`${era}: ${seen.list.length} pipelines so far, at most ${seen.attributes} attributes and ${seen.buffers} buffers`);
    }
    const report = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
    assert.equal(report.activeBackend, 'webgpu', report.fallbackReason ?? '');
    assert.equal(report.sceneShaderAudit?.tslFallbackMaterials, 0);
    // Low has no pipeline of its own, so going there frees the targets of TRAA. Coming back must not add to them.
    const held = [];
    for (const quality of ['low', 'ultra', 'low']) {
      await page.evaluate((tier) => window.__TEMPLE_APP__.setQuality(tier), quality);
      await shoot(`traa-round-${held.length}`, { hour: 15.5, camera: HOUSE });
      held.push((await settle()).targets);
    }
    await check('Ultra to low and back');
    assert.ok(held[1] > held[0], 'Ultra must hold targets that low does not');
    assert.ok(held[2] <= held[0], `a round through Ultra leaves ${held[2] - held[0]} targets behind`);
    pass(`low, Ultra, low hold ${held.join(', ')} targets; 0 errors, 0 of ${report.sceneShaderAudit.totalMaterials} materials on a fallback`);
  } finally {
    await view.browser.close();
  }
}

if (!args.live) await checkMath();
if (!args.math) {
  if (keep) await mkdir(keep, { recursive: true });
  const { withServer } = await import('./render-stills.mjs');
  await withServer(async ({ chromium, url }) => {
    await checkBothBackEnds(chromium, url);
    await checkTraa(chromium, url);
  });
}
console.log(`\nAll checks passed in ${((Date.now() - started) / 1000).toFixed(0)} s.`);

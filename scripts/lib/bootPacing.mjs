/**
 * Checks that need no browser for what follows the first frame: the long builds take turns and stand back for the visitor, and
 * nothing bakes the mirrors of the Sanctuary while the visitor is outdoors. `npm test` runs them, and so does
 * `scripts/test-cycle23-boot-zero-freeze.mjs`, which also opens the app. Each check is tried on the old behaviour as well, and
 * has to find fault with it.
 */
import assert from 'node:assert/strict';
import { parseAst } from 'vite';

const tasks = () => new Promise((resolve) => setImmediate(resolve));

/** A page with a clock of its own. Nothing happens in it but what `frame` and `spend` do. */
function makePage(createPacer) {
  let now = 0, pending = false, queue = [];
  const pacer = createPacer({ now: () => now, frame: (run) => queue.push(run), inputPending: () => pending });
  return {
    pacer,
    now: () => now,
    spend: (ms) => { now += ms; },
    hold: (value) => { pending = value; },
    /** One frame of 60 in a second, or a later one when the work of the last took longer. Gives the time that its work took. */
    async frame() {
      now = (Math.floor(now / 16) + 1) * 16;
      const from = now, due = queue;
      queue = [];
      for (const run of due) run();
      await tasks();
      return now - from;
    },
  };
}

/** A build of `count` parts that take `cost` ms each. It notes when each part was made. */
function* building(page, log, who, count, cost) {
  for (let part = 0; part < count; part++) {
    log.push({ who, part, at: page.now() });
    page.spend(cost);
    yield;
  }
  return who;
}

/** Run three builds side by side, and give the longest work in one frame and the frames that two builds worked in. */
async function raceBuilds(createPacer, run) {
  const page = makePage(createPacer), log = [], done = [];
  for (const who of ['vessels', 'people', 'city']) void Promise.resolve(run(page.pacer, building(page, log, who, 40, 6))).then((result) => done.push(result));
  let longest = page.now(), shared = 0;
  for (let i = 0; i < 400 && done.length < 3; i++) {
    const from = log.length;
    longest = Math.max(longest, await page.frame());
    if (new Set(log.slice(from).map(({ who }) => who)).size > 1) shared++;
  }
  return { longest, shared, log, done };
}

/** The builds share the frames: one short turn for one build in each, and input holds all of them back. */
export async function checkPacer({ createPacer, createPagePacer, REST }, { drain }) {
  const paced = await raceBuilds(createPacer, (pacer, steps) => pacer.run(steps));
  assert.deepEqual([...paced.done].sort(), ['city', 'people', 'vessels'], 'every build ends, and gives its result');
  assert.equal(paced.shared, 0, 'two builds never work in the same frame');
  // A turn ends with the part that uses up its 10 ms.
  assert.ok(paced.longest <= 16, `the work in one frame takes ${paced.longest} ms`);
  for (const who of ['vessels', 'people', 'city']) {
    assert.deepEqual(paced.log.filter((one) => one.who === who).map(({ part }) => part), Array.from({ length: 40 }, (_, i) => i), `${who}: each part once, in order`);
  }
  // The builds as they were: each to its end in one go.
  const old = await raceBuilds(createPacer, async (_, steps) => drain(steps));
  assert.ok(old.longest >= 700 && old.longest > 16, 'this check finds builds that do not share the frames');

  // ---- The visitor does something in the middle of a build ----
  {
    const page = makePage(createPacer), log = [];
    void page.pacer.run(building(page, log, 'city', 400, 6));
    for (let i = 0; i < 5; i++) await page.frame();
    assert.ok(log.length >= 5, 'the build is on its way');
    const clicked = page.now();
    page.pacer.noteInput();
    const made = log.length;
    while (page.now() < clicked + 184) await page.frame();
    assert.equal(log.length, made, 'nothing is built for 200 ms after a click');
    while (log.length === made && page.now() < clicked + 2000) await page.frame();
    const wait = log[made].at - clicked;
    assert.ok(wait >= 150 && wait <= 250, `the build goes on ${wait} ms after the click`);
    // Input that waits in the browser ends the turn before its time is up.
    page.hold(true);
    const held = log.length;
    for (let i = 0; i < 20; i++) await page.frame();
    assert.ok(log.length <= held + 1, 'a turn ends at once when input waits');
    page.hold(false);
  }
  // ---- Input that does not end, such as a long drag, slows the builds down and does not stop them ----
  {
    const page = makePage(createPacer), log = [];
    void page.pacer.run(building(page, log, 'city', 100, 6));
    let longest = 0;
    while (page.now() < 12_000 && log.length < 100) { page.pacer.noteInput(); longest = Math.max(longest, await page.frame()); }
    assert.equal(log.length, 100, 'a visitor who never lets go still gets the city');
    assert.ok(log[0].at >= 2500 && longest <= 16, `it starts after ${log[0].at} ms, in turns of ${longest} ms`);
  }
  // ---- Who waits for a part does not wait for the visitor to rest ----
  {
    const page = makePage(createPacer), log = [];
    let ready = false;
    page.pacer.noteInput();
    void page.pacer.hurry(page.pacer.run(building(page, log, 'vessels', 10, 6))).then(() => { ready = true; });
    for (let i = 0; i < 12 && !ready; i++) { page.pacer.noteInput(); await page.frame(); }
    assert.ok(ready, 'the vessels that a story waits for are built under the hand of the visitor');
  }
  // ---- A step that waits for the GPU gives its turn away ----
  {
    const page = makePage(createPacer);
    let asked = 0;
    void page.pacer.run((function* () { for (; asked < 5; asked++) yield REST; }()));
    for (let i = 0; i < 3; i++) await page.frame();
    assert.ok(asked <= 3, `the GPU is asked ${asked} times in 3 frames`);
  }
  // ---- The pacer of the page hears every kind of input ----
  {
    const kept = Object.fromEntries(['window', 'navigator', 'requestAnimationFrame'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    const heard = new Map();
    const set = (key, value) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    set('window', { addEventListener: (type, hear, options) => { assert.ok(options.capture && options.passive, type); heard.set(type, hear); } });
    set('navigator', {});
    set('requestAnimationFrame', (run) => setTimeout(run, 2));
    /** How long the first turn takes to come, after an input of this type or after none. */
    const waitFor = async (type) => {
      heard.clear();
      const pacer = createPagePacer(), from = performance.now();
      if (type) heard.get(type)({});
      await pacer.turn();
      return performance.now() - from;
    };
    try {
      for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
        const wait = await waitFor(type);
        assert.ok(wait >= 190, `${type} holds the builds back for only ${Math.round(wait)} ms`);
      }
      const free = Math.min(await waitFor(), await waitFor(), await waitFor());
      assert.ok(free < 150, `without input the turn takes ${Math.round(free)} ms`);
      // On a slow GPU a frame takes a second or more, and a page in the background draws none. The turns still come.
      set('requestAnimationFrame', () => {});
      const blind = Math.min(await waitFor(), await waitFor(), await waitFor());
      assert.ok(blind < 150, `without frames the turn takes ${Math.round(blind)} ms`);
    } finally {
      for (const [key, was] of Object.entries(kept)) if (was) Object.defineProperty(globalThis, key, was); else delete globalThis[key];
    }
  }
  return `the longest work in a frame is ${paced.longest} ms, where the same builds in one go take ${old.longest} ms`;
}

/**
 * New parts are shown with their shaders linked, and nobody waits for that. The GPU here takes 150 ms for a link and 60 for a frame, one
 * after the other. A call that asks a shader for its uniforms stops the page until all of that is done, so it may come only when nothing
 * is left. The picture keeps moving meanwhile, also when the visitor does something and the builds stand still.
 */
export async function checkWarmUp({ warmUp }) {
  const [LINK, FRAME] = [150, 60];
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const makeHost = () => {
    const host = { activeBackend: 'webgl2', free: 0, asked: 0, stopped: 0, drawn: 0, deepest: 0, programs: [], ends: [] };
    const work = (ms) => { host.free = Math.max(performance.now(), host.free) + ms; return host.free; };
    const gl = {
      SIGNALED: 1, getExtension: () => null, flush() {}, isContextLost: () => false, deleteSync() {},
      fenceSync: () => ({ at: host.free }), getSyncParameter: (fence) => (performance.now() >= fence.at ? 1 : 0),
    };
    host.renderer = { getContext: () => gl, info: { programs: host.programs } };
    host.linkShaders = () => {
      work(LINK);
      host.programs.push({ isReady: () => true, getUniforms() { host.asked++; host.stopped = Math.max(host.stopped, host.free - performance.now()); }, getAttributes() {} });
      return Promise.resolve();
    };
    host.draw = () => {
      if (host.frames?.full) return;
      host.ends = [...host.ends.filter((end) => end > performance.now()), work(FRAME)];
      host.deepest = Math.max(host.deepest, host.ends.length);
      host.frames?.note();
      host.drawn++;
    };
    return host;
  };
  const part = (uuid) => ({ type: 'Mesh', geometry: { attributes: {}, morphAttributes: {} }, material: { uuid } });
  const host = makeHost();
  const moments = new Set();
  for (const _ of warmUp(host, [{ traverse: (visit) => ['gold', 'copper', 'gold'].map(part).forEach(visit) }])) {
    host.draw();
    await sleep(4);
    // The visitor drags the view: once while a link is under way, and once while the page waits for its last frames.
    const moment = host.frames?.full && (host.frames.waiting > 1 ? 'link' : 'last frames');
    if (!moment || moments.has(moment)) continue;
    moments.add(moment);
    const before = host.drawn;
    for (const from = performance.now(); performance.now() - from < 500; await sleep(4)) host.draw();
    assert.ok(host.drawn >= before + 2, `${moment}: the picture stands still under the hand of the visitor`);
  }
  assert.deepEqual([...moments], ['link', 'last frames'], 'the visitor came at both moments');
  assert.deepEqual([host.programs.length, host.asked], [2, 2], 'each shader is linked once, and asked for its uniforms');
  assert.ok(host.stopped <= 1, `the page stops for ${Math.round(host.stopped)} ms for a shader`);
  // Two, and the one that was on its way when the first part came.
  assert.ok(host.deepest <= 3, `${host.deepest} frames wait in front of a shader`);
  assert.equal(host.frames.full, false, 'the frames go on afterwards');
  const old = makeHost();
  old.linkShaders();
  for (let i = 0; i < 5; i++) old.draw();
  old.programs[0].getUniforms();
  assert.ok(old.stopped > LINK && old.deepest > 3, 'this check finds a page that waits for the GPU');
}

/** Outdoors a bake only leaves a mark for later. Inside the House it is made. */
export function checkLazyBake(TempleEngine) {
  const at = (interior) => {
    const made = [];
    const engine = Object.assign(Object.create(TempleEngine.prototype), {
      pmrem: {}, qualityPreset: 'high', interior, interiorProbeDirty: false,
      visibility: { getSanctuaryProbePositions() { made.push('bake'); throw new Error('the bake has begun'); } },
    });
    return { engine, made };
  };
  const outdoors = at(0);
  assert.equal(outdoors.engine.bakeInteriorReflection(), false, 'outdoors nothing is baked');
  assert.deepEqual(outdoors.made, [], 'outdoors no face of a probe is drawn');
  assert.equal(outdoors.engine.interiorProbeDirty, true, 'the first frame inside the House makes up for it');
  outdoors.engine.interiorProbeDirty = false;
  outdoors.engine.invalidateInteriorReflection(true);
  assert.ok(outdoors.engine.interiorProbeDirty && outdoors.made.length === 0, 'a change outdoors only asks for a later bake');
  const indoors = at(1);
  assert.throws(() => indoors.engine.bakeInteriorReflection(), /the bake has begun/, 'inside the House the same call bakes');
}

/** The calls of `method`, and whether the live app that opens outdoors reaches them. `known` has the values of that start. */
function callsReached(source, method, known) {
  /** True, false, or undefined when it depends on something else. */
  const valueOf = (node) => {
    if (node.type === 'Identifier') return known[node.name];
    if (node.type === 'UnaryExpression' && node.operator === '!') { const v = valueOf(node.argument); return v === undefined ? v : !v; }
    if (node.type !== 'LogicalExpression') return undefined;
    const [a, b] = [valueOf(node.left), valueOf(node.right)], ends = node.operator === '||';
    if (a === ends || b === ends) return ends;
    return a === undefined || b === undefined ? undefined : !ends;
  };
  const calls = [];
  const visit = (node, reached) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const one of node) visit(one, reached); return; }
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.property.name === method) {
      calls.push({ line: source.slice(0, node.start).split('\n').length, reached });
    }
    if (node.type === 'IfStatement' || node.type === 'ConditionalExpression') {
      const taken = valueOf(node.test);
      visit(node.test, reached);
      visit(node.consequent, reached && taken !== false);
      visit(node.alternate, reached && taken !== true);
      return;
    }
    for (const [key, value] of Object.entries(node)) if (key !== 'type') visit(value, reached);
  };
  visit(parseAst(source, { lang: 'ts' }).body, true);
  return calls;
}

/** main.ts asks for a bake in one go only for exact capture and for a start inside the House. */
export function checkBakeCalls(mainSource) {
  const live = { deterministic: false, deferInterior: true };
  const calls = callsReached(mainSource, 'bakeInteriorReflection', live);
  assert.ok(calls.length > 0, 'main.ts bakes before the first frame when it opens inside the House');
  assert.deepEqual(calls.filter(({ reached }) => reached).map(({ line }) => `main.ts:${line}`), [], 'outdoors the live app must not bake the Sanctuary. Call invalidateInteriorReflection() there');
  assert.ok(callsReached(mainSource, 'bakeInteriorReflection', { deterministic: false, deferInterior: false }).some(({ reached }) => reached), 'a start inside the House bakes');
  for (const old of ['if (deferInterior) engine.bakeInteriorReflection();', "if (quality !== 'low' && (reloaded || wasFast)) { engine.bakeInteriorReflection(); refresh(); }"]) {
    assert.ok(callsReached(old, 'bakeInteriorReflection', live)[0].reached, 'this check finds the calls as they were');
  }
}

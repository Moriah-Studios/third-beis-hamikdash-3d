/**
 * Checks that need no browser for what follows the first frame: the long builds take turns and stand back for the visitor, and
 * nothing bakes the mirrors of the Sanctuary while the visitor is outdoors. `npm test` runs them, and so does
 * `scripts/test-cycle23-boot-zero-freeze.mjs`, which also opens the app. Each check is tried on the old behaviour as well, and
 * has to find fault with it.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { parseAst } from 'vite';
import { withGlobals } from '../test-native-app.mjs';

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

/**
 * Input that comes up while a turn is under way ends that turn after the part that is being built. The parts are so short here
 * that the turn has time for five of them. `seen` is what the pacer hears when it asks the browser for waiting input.
 */
async function checkMidTurn(createPacer, seen = (pending) => pending) {
  let built = 0, building = false, inputAt = Infinity;
  const page = makePage((env) => createPacer({ ...env, inputPending: () => seen(env.inputPending(), building) }));
  const frame = async () => {
    const work = await page.frame();
    building = false;
    return work;
  };
  void page.pacer.run((function* () {
    while (built < 60) {
      building = true;
      page.spend(2);
      if (++built === inputAt) page.hold(true);
      yield;
    }
  }()));
  await tasks();
  await frame();
  assert.equal(built, 5, 'a turn without input has time for five parts');
  inputAt = 6;
  const work = await frame();
  assert.deepEqual([built, work], [6, 2], 'the turn ends with the part in which the input came up');
  for (let i = 0; i < 5; i++) await frame();
  assert.equal(built, 6, 'nothing is built while the input waits');
  page.hold(false);
  for (let i = 0; i < 20; i++) await frame();
  assert.ok(built > 12, 'the build goes on afterwards');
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
  // ---- Input comes up in the middle of a turn ----
  await checkMidTurn(createPacer);
  await assert.rejects(checkMidTurn(createPacer, (pending, building) => pending && !building), /the turn ends with the part/,
    'this check finds a pacer that looks for input only between its turns');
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
export async function checkWarmUp({ warmUp }, otherThree = THREE) {
  const wrapped = [...new Set([THREE, otherThree])].filter(({ Texture }) => Symbol.for('temple.freed') in Texture.prototype);
  assert.equal(wrapped.length, 1, 'one copy of three.js notes what is freed');
  [appThree] = wrapped;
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
  const host = makeHost(), shape = new THREE.BufferGeometry(), [gold, copper] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
  const moments = new Set();
  for (const _ of warmUp(host, [new THREE.Group().add(...[gold, copper, gold].map((material) => new THREE.Mesh(shape, material)))])) {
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
  await checkTextures(warmUp);
  // The textures were noted before the shaders were linked, and sent afterwards.
  await assert.rejects(checkTextures(function* (host, [root]) {
    const noted = root.children.map(({ material }) => material.map);
    yield;
    for (const texture of noted) { host.uploadTexture(texture); yield; }
  }), /the textures that are in use/, 'this check finds a warm-up that sends what it noted before');
  await checkReplacements(warmUp);
  await checkScans(warmUp);
  // This one looks at every material in each step and listens to what is new. It is too late for what is freed before the next step.
  const perStep = function* (host, [root]) {
    const gone = new Set(), watched = new Set(), note = ({ target }) => gone.add(target);
    const watch = () => {
      for (const { material } of root.children) for (const one of [material, ...Object.values(material)]) {
        if ((!one?.isTexture && !one?.isMaterial) || watched.has(one)) continue;
        watched.add(one);
        one.addEventListener('dispose', note);
      }
    };
    watch();
    yield;
    for (const part of root.children) { watch(); host.linkShaders(part); yield; }
    for (const part of root.children) {
      watch();
      if (gone.has(part.material) || gone.has(part.material.map)) continue;
      host.uploadTexture(part.material.map);
      yield;
    }
    for (const resource of watched) resource.removeEventListener('dispose', note);
  };
  await assert.rejects(checkReplacements(perStep), /freed in the turn in which it came/, 'this check finds a warm-up that listens from the next step on');
  await assert.rejects(checkScans(perStep), /times/, 'this check finds a warm-up that looks at every material in each step');
  await checkSlots(warmUp);
  await assert.rejects(checkSlots(function* (host, [root]) {
    yield;
    for (const { material } of root.children) for (const one of [material].flat()) for (const key of ['map', 'normalMap']) if (one[key]) {
      host.uploadTexture(one[key]);
      yield;
    }
  }), /in a place that was done/, 'this check finds a warm-up that goes through the parts once');
  await checkRestoredWarmUp(warmUp);
  await assert.rejects(checkRestoredWarmUp(function* (host, [root]) {
    for (const part of root.children) { host.linkShaders(part); yield; }
    for (const program of [...host.renderer.info.programs]) { program.isReady(); program.getUniforms(); yield; }
    for (const { material } of root.children) { host.uploadTexture(material.map); yield; }
  }), /calls with what is gone/, 'this check finds a warm-up that goes on with the shaders of a lost context');
  await checkFailedLink(warmUp);
  await assert.rejects(checkFailedLink(function* (host, [root]) {
    for (const part of root.children) {
      void host.linkShaders(part).catch(() => {});
      yield;
    }
  }), /a failed link is reported/, 'this check finds a warm-up that says nothing of a failed link');
}

/** A backend that links at once. It notes what is sent to the GPU, and what is asked to be linked. */
const makeQuietHost = (link = () => Promise.resolve()) => {
  const sent = [], linked = [];
  return { sent, linked, activeBackend: 'webgpu', renderer: {}, linkShaders: (part) => { linked.push(part.name); return link(part); }, uploadTexture: (texture) => sent.push(texture.name) };
};

/** While the shaders are linked, other photos arrive and a part is taken down. Only what is in use then goes to the GPU. */
async function checkTextures(warmUp) {
  const part = (name) => mesh(name, paint(`${name}: first`));
  const [kept, changed, filled, late, gone] = ['kept', 'changed', 'filled', 'late', 'gone'].map(part);
  const replace = ({ material, name }) => { material.map.dispose(); material.map = picture(`${name}: second`); };
  // This was freed before the warm-up is asked for, and the part still has it. The next frame would send it again.
  kept.material.map.dispose();
  kept.material.dispose();
  const host = makeQuietHost(), steps = warmUp(host, [new THREE.Group().add(kept, changed, filled, late, gone)]);
  for (let turn = 0; !steps.next().done; turn++) {
    await tasks();
    if (turn === 0) {
      replace(changed);
      // The same texture with new pixels, as a photo of another size comes.
      filled.material.map.dispose();
      filled.material.map.needsUpdate = true;
      gone.material.map.dispose();
      gone.material.dispose();
    }
    // Between two textures too.
    if (host.sent.length === 1 && late.material.map.name.endsWith('first')) replace(late);
  }
  assert.deepEqual(host.sent, ['kept: first', 'changed: second', 'filled: first', 'late: second'], 'only the textures that are in use go to the GPU');
}

/**
 * A suite that loads three.js through Vite holds two copies of it. The textures and materials here are of the one that the app under test
 * uses, because it notes only what is freed there. The built site has one copy.
 */
let appThree = THREE;
const listeners = (resource) => resource._listeners?.dispose?.length ?? 0;
const picture = (name) => Object.assign(new appThree.DataTexture(new Uint8Array(4), 1, 1), { name, needsUpdate: true });
const paint = (name) => new appThree.MeshBasicMaterial({ map: picture(name) });
const mesh = (name, material) => Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), material), { name });

/**
 * Between two turns one part gets another photo and another part a whole new material. Both are freed before they are sent: before the
 * warm-up goes on, or a turn later. They stay off the GPU then, and those that are kept go there. This happens while the shaders are
 * linked, and again while the textures are sent.
 */
async function checkReplacements(warmUp) {
  for (const [stage, at] of [['linked', 0], ['sent', 1]]) for (const later of [0, 1]) {
    const names = ['first', 'second', 'freed photo', 'freed material', 'kept photo', 'kept material'];
    const parts = names.map((name) => mesh(name, paint(`${name}: old`)));
    const [, , freedPhoto, freedMaterial, keptPhoto, keptMaterial] = parts;
    const used = new Set(), note = () => { for (const { material } of parts) used.add(material).add(material.map); };
    note();
    const host = makeQuietHost(), steps = warmUp(host, [new THREE.Group().add(...parts)]);
    for (let turn = 0; !steps.next().done;) {
      await tasks();
      if (host[stage].length < at + turn) continue;
      if (turn === 0) {
        for (const part of [freedPhoto, keptPhoto]) part.material.map = picture(`${part.name}: new`);
        for (const part of [freedMaterial, keptMaterial]) part.material = paint(`${part.name}: new`);
        note();
        await tasks();
      }
      if (turn === later) {
        freedPhoto.material.map.dispose();
        // Its photo is not freed, and nobody shows it any more.
        freedMaterial.material.dispose();
      }
      turn++;
    }
    assert.deepEqual(host.sent, ['first: old', 'second: old', 'kept photo: new', 'kept material: new'], `${stage}: a replacement stays off the GPU when it was freed in the turn ${later ? 'after the one ' : ''}in which it came`);
    assert.deepEqual([...used].map(listeners), [...used].map(() => 0), `${stage}: the warm-up leaves no listener behind`);
  }
  // Who stops the warm-up half way finds no listener either, and neither does a replacement.
  const part = mesh('part', paint('old')), before = part.material, steps = warmUp(makeQuietHost(), [part]);
  steps.next();
  const after = part.material = paint('new');
  steps.next();
  steps.return();
  assert.deepEqual([before, before.map, after, after.map].map(listeners), [0, 0, 0, 0], 'a warm-up that is stopped leaves no listener behind');
}

/**
 * The warm-up looks through each material a few times and no more, however many there are, and however many photos each has. Every look at
 * all of its values is counted. These have three, as the stones do: the colour, the relief, and one for occlusion, roughness and metal.
 */
async function checkScans(warmUp) {
  for (const count of [20, 400]) {
    const looks = new Array(count).fill(0);
    const parts = looks.map((_, i) => {
      const [map, normalMap, orm] = ['colour', 'relief', 'orm'].map((name) => picture(`${name} ${i}`));
      const material = new appThree.MeshStandardMaterial({ map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm });
      Object.defineProperty(material, 'look', { enumerable: true, get() { looks[i]++; return null; } });
      return mesh(`part ${i}`, material);
    });
    const host = makeQuietHost();
    for (const _ of warmUp(host, [new THREE.Group().add(...parts)])) await tasks();
    assert.ok(Math.max(...looks) <= 3, `one of ${count} materials is looked through ${Math.max(...looks)} times`);
    assert.equal(new Set(host.sent).size, 3 * count, 'every photo is sent');
    assert.equal(host.sent.length, 3 * count, 'every photo is sent once');
  }
}

/** Another material or photo comes while the textures are sent, to a place that is done or to one that is next. It is sent if it is in use. */
async function checkSlots(warmUp) {
  const relief = (name) => new appThree.MeshStandardMaterial({ map: picture(`${name}: colour`), normalMap: picture(`${name}: relief`) });
  const run = async (material, at, change) => {
    const part = mesh('part', material), host = makeQuietHost();
    for (const _ of warmUp(host, [new THREE.Group().add(part, mesh('last', paint('last')))])) {
      await tasks();
      if (host.sent.length !== at) continue;
      change?.(part);
      change = null;
    }
    return host.sent;
  };
  const slots = () => [paint('slot 0'), paint('slot 1')];
  const live = (part) => { part.material[0] = paint('new slot 0'); };
  assert.deepEqual(await run(slots(), 2, live), ['slot 0', 'slot 1', 'last', 'new slot 0'], 'a new material in a place that was done is sent');
  for (const [what, free] of [['photo', ({ map }) => map.dispose()], ['material', (material) => material.dispose()]]) {
    assert.deepEqual(await run(slots(), 2, (part) => { live(part); free(part.material[0]); }), ['slot 0', 'slot 1', 'last'], `a new ${what} that was freed is not sent`);
  }
  assert.deepEqual(await run(paint('old'), 2, (part) => { part.material.map = picture('new'); }), ['old', 'last', 'new'], 'a new photo in a place that was done is sent');
  // The old relief is not freed, and nobody shows it any more.
  assert.deepEqual(await run(relief('old'), 1, (part) => { part.material.normalMap = picture('new: relief'); }), ['old: colour', 'new: relief', 'last'], 'the next photo of a material is the one that it has by then');
  assert.deepEqual(await run(relief('old'), 1, (part) => { part.material = relief('new'); }), ['old: colour', 'last', 'new: colour', 'new: relief'], 'a material that was replaced half way sends no more');
}

/**
 * The context is lost while the warm-up waits for its turn, at each thing that it does. It may come back before that turn. The warm-up ends
 * then, and does not give the next context anything of the old one: each such call is an error.
 */
async function checkRestoredWarmUp(warmUp) {
  for (const [stage, parallel, ready] of [['met', true, true], ['met', false, true], ['fences', false, true], ['waits', true, false], ['linked', true, true], ['sent', true, true]]) for (const back of [true, false]) {
    const gl = makeFenceGl(stage === 'fences' ? Infinity : 0), info = { programs: [] }, done = { linked: 0, waits: 0, met: 0, sent: 0 };
    gl.getExtension = () => (parallel ? {} : null);
    const host = {
      activeBackend: 'webgl2', renderer: { getContext: () => gl, info },
      linkShaders() {
        const { context } = gl, ask = (what) => { done[what]++; if (gl.lost || context !== gl.context) gl.errors++; };
        done.linked++;
        info.programs.push({ isReady: () => { ask('waits'); return ready; }, getUniforms: () => ask('met'), getAttributes() {} });
      },
      uploadTexture: () => { done.sent++; },
    };
    const steps = warmUp(host, [new THREE.Group().add(...['a', 'b', 'c'].map((name) => mesh(name, paint(name))))]);
    while (!(stage === 'fences' ? gl.made : done[stage])) assert.equal(steps.next().done, false, `${stage}: the warm-up gets there`);
    gl.lose();
    if (back) {
      gl.restore();
      info.programs = [];
    }
    const before = JSON.stringify(done);
    let more = 0;
    while (!steps.next().done) assert.ok(++more < 10, `${stage}: the warm-up goes on waiting for a context that is gone`);
    assert.equal(gl.errors, 0, `${stage}: ${gl.errors} calls with what is gone`);
    assert.equal(JSON.stringify(done), before, `${stage}: the rest is left to the first draw`);
  }
}

/** One shader of three does not link. The other two are prepared, and whoever started the warm-up hears of it. */
async function checkFailedLink(warmUp) {
  const part = (name) => Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), { name });
  const host = makeQuietHost(({ name }) => (name === 'broken' ? Promise.reject(new Error('the pipeline is not valid')) : Promise.resolve()));
  const steps = warmUp(host, [new THREE.Group().add(part('first'), part('broken'), part('last'))]);
  let heard = null;
  try {
    while (!steps.next().done) await tasks();
  } catch (error) {
    heard = error;
  }
  assert.deepEqual(host.linked, ['first', 'broken', 'last'], 'a failed link does not keep the other parts back');
  assert.match(String(heard?.cause ?? heard), /the pipeline is not valid/, 'a failed link is reported');
}

/**
 * A GPU that counts the fences that nobody has deleted. Each is passed `delay` frames after it was made. As in Chromium, a lost context
 * gives a fence as well, and a context takes a call with a fence of another one for an error.
 */
function makeFenceGl(delay) {
  const gl = {
    SIGNALED: 1, live: new Set(), made: 0, most: 0, errors: 0, frame: 0, context: 0, lost: false, flush() {}, isContextLost: () => gl.lost,
    lose() { gl.lost = true; },
    restore() { gl.lost = false; gl.context++; },
    fenceSync() {
      const fence = { at: gl.frame + delay, context: gl.lost ? null : gl.context };
      gl.live.add(fence);
      gl.made++;
      gl.most = Math.max(gl.most, gl.live.size);
      return fence;
    },
    getSyncParameter(fence) {
      if (fence.context === gl.context) return gl.frame >= fence.at ? gl.SIGNALED : 0;
      gl.errors++;
      return null;
    },
    deleteSync(fence) {
      if (!gl.lost && fence.context !== gl.context) gl.errors++;
      gl.live.delete(fence);
    },
  };
  return gl;
}

/**
 * A headset and an exact capture draw without asking whether the GPU keeps up. A minute and a half of that at 60 frames in a second
 * leaves a handful of fences, also when none of them is ever passed, and the end leaves none.
 */
export function checkFences({ FrameQueue }, { StaticShadowCache }) {
  const run = (Queue, delay) => {
    const gl = makeFenceGl(delay), frames = new Queue(gl);
    for (; gl.frame < 5400; gl.frame++) frames.note();
    return { gl, frames };
  };
  for (const delay of [0, 2, Infinity]) {
    const { gl, frames } = run(FrameQueue, delay);
    assert.ok(gl.most <= 10, `${gl.most} fences are kept when a frame takes ${delay} frames`);
    frames.dispose();
    assert.equal(gl.live.size, 0, 'the end of the queue frees its fences');
  }
  const old = run(class { constructor(gl) { this.gl = gl; this.sent = []; } note() { this.sent.push(this.gl.fenceSync()); } }, 0);
  assert.ok(old.gl.most > 5000, 'this check finds a queue that keeps the fence of every frame');

  const gl = makeFenceGl(Infinity), cache = new StaticShadowCache({});
  cache.install({ shadowMap: { render() {} }, getContext: () => gl });
  for (const end of ['release', 'dispose']) {
    assert.equal(cache.queueIsEmpty(gl), false);
    assert.equal(gl.live.size, 1, 'the shadow cache waits behind a fence');
    cache[end]();
    assert.equal(gl.live.size, 0, `${end}() of the shadow cache frees the fence`);
  }
}

/**
 * The context is lost while frames and the shadow cache wait for the GPU, the page goes on drawing, and the context comes back. All fences
 * are deleted at once, none is made before the context is back, and then each frame goes out as before.
 */
export function checkLostContext({ TempleEngine }, { FrameQueue }, { StaticShadowCache }) {
  const lose = (Queue) => {
    const gl = makeFenceGl(1), frames = new Queue(gl), staticShadowCache = new StaticShadowCache({}), told = [];
    staticShadowCache.install({ shadowMap: { render() {} }, getContext: () => gl });
    const engine = Object.assign(Object.create(TempleEngine.prototype), { frames, staticShadowCache, contextLostHandler: (lost) => told.push(lost) });
    const draw = () => {
      gl.frame++;
      if (frames.full) return false;
      staticShadowCache.queueIsEmpty(gl);
      frames.note();
      return true;
    };
    draw();
    assert.equal(gl.live.size, 2, 'a frame and the shadow cache wait behind a fence');
    gl.lose();
    const { made } = gl;
    // The page hears of it a little later, and draws until then.
    draw();
    engine.setContextLost(true);
    assert.equal(gl.live.size, 0, 'a lost context leaves no fence of the frames or of the shadow cache');
    for (let i = 0; i < 30; i++) draw();
    assert.equal(gl.made - made, 0, 'no fence is made in a lost context');
    gl.restore();
    frames.note();
    assert.equal(gl.made - made, 0, 'no fence is made before the engine knows that the context is back');
    engine.setContextLost(false);
    assert.deepEqual([engine.contextLost, told], [false, [true, false]], 'the visitor is told of both');
    assert.equal(staticShadowCache.queueIsEmpty(gl), false);
    let drawn = 0;
    for (let i = 0; i < 100; i++) if (draw()) drawn++;
    assert.deepEqual([drawn, gl.errors], [100, 0], 'the frames go out again, and no call has a fence of the old context');
    assert.equal(staticShadowCache.queueIsEmpty(gl), true, 'the shadow cache can take its copy');
  };
  lose(FrameQueue);
  // The queue before this rule. It is emptied when the context goes, and the frames after that fill it again.
  class Old extends FrameQueue {
    note() { this.sent.push(this.gl.fenceSync()); this.last = performance.now(); }
    setLost(lost) { if (lost) this.dispose(); }
  }
  assert.throws(() => lose(Old), /no fence is made in a lost context/, 'this check finds a queue that takes frames of a lost context');
}

/**
 * The visitor changes the quality while the photos of the Sanctuary are on their way. They come for the new quality, whichever of the
 * two loads ends first. They count as loaded from then on: nobody asks for them twice, and the next change of quality brings them along.
 */
export async function checkInteriorPhotos(photos, { createMaterialLibrary }, { SHARED_DETAIL_MAPS }) {
  const GOLD = /beaten-gold-detail-normal/, STONE = /stone-micro-detail-normal/;
  const renderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } };
  const asked = [], gates = new Map(), location = { search: '' };
  class Bitmap { width = 512; height = 512; closed = false; close() { this.closed = true; } }
  /** Keep the next file with this name back. Gives the call that lets it through. */
  const hold = (name) => { const gate = Promise.withResolvers(); gates.set(name, gate.promise); return gate.resolve; };
  const browser = {
    window: { location }, location, ImageBitmap: Bitmap,
    fetch: async (url) => {
      asked.push(url);
      const name = [...gates.keys()].find((one) => one.test(url)), open = gates.get(name);
      gates.delete(name);
      await open;
      return { ok: true, blob: async () => url };
    },
    createImageBitmap: async (url) => Object.assign(new Bitmap(), { url }),
  };
  const requests = (name) => asked.filter((url) => name.test(url)).length;
  const until = async (ready) => { for (let i = 0; !ready(); i++) { assert.ok(i < 2000, 'the photos do not come'); await tasks(); } };
  for (const first of ['the photos of the Sanctuary', 'the new quality']) await withGlobals(browser, async () => {
    asked.length = 0;
    const library = createMaterialLibrary(renderer, 'low');
    try {
      const maps = await photos.loadPhotorealisticTextures(library, renderer, { quality: 'low', progressiveExterior: true, deferInterior: true, deferCharacters: true });
      assert.equal(requests(GOLD), 0, 'the start does not wait for the photos of the Sanctuary');
      const openLow = hold(GOLD), interior = maps.loadInteriorPhotos();
      await until(() => requests(GOLD) === 1);
      const [stones, openStone] = [requests(STONE), hold(STONE)];
      const quality = photos.reloadPhotorealisticTextures(library, renderer, 'medium', maps);
      await until(() => requests(STONE) > stones);
      const openMedium = hold(GOLD);
      openLow();
      await until(() => requests(GOLD) === 2);
      const [one, other] = [[openMedium, interior], [openStone, quality]][first === 'the new quality' ? 'reverse' : 'slice']();
      for (const [open, load] of [one, other]) { open(); await load; }
      const inUse = (when) => {
        for (const [name, { image }] of Object.entries({ 'the relief of the gold': SHARED_DETAIL_MAPS.beatenGoldNormal.value, 'the gold of the Cheruvim': library.goldCheruvimRelief.map })) {
          assert.ok(image instanceof Bitmap && !image.closed, `${first} first: ${name} is lost ${when}`);
        }
      };
      inUse('after a change of quality');
      await maps.loadInteriorPhotos();
      assert.equal(requests(GOLD), 2, 'photos that are here are not loaded again');
      assert.equal(await photos.reloadPhotorealisticTextures(library, renderer, 'low', maps), true);
      assert.equal(requests(GOLD), 3, 'the next change of quality brings the photos of the Sanctuary along');
      inUse('after the next one');
    } finally {
      library.dispose();
      photos.disposeSharedDetailMaps();
    }
  });
}

/**
 * Note every geometry that is made while `run` works, in order, and all that a city takes into its care. `freed` has what was disposed.
 */
function noteResources(geometries, cities, run) {
  const made = new Set(), owned = new Set(), freed = new Set();
  const { setAttribute } = geometries, { own } = cities;
  geometries.setAttribute = function (...args) {
    made.add(this);
    return setAttribute.apply(this, args);
  };
  cities.own = function (resource) {
    if (!owned.has(resource)) {
      const { dispose } = resource;
      resource.dispose = function () { freed.add(resource); return dispose.call(this); };
    }
    owned.add(resource);
    return own.call(this, resource);
  };
  try {
    return { result: run(), made: [...made], owned, freed };
  } finally {
    geometries.setAttribute = setAttribute;
    cities.own = own;
  }
}

/**
 * A visitor leaves while the city of an era is built. `leave` ends the build after a part of its steps. All that the city has made by
 * then, and all of it that only the finished city would have taken into its care, has to be freed. Gives the most resources that were.
 */
function checkLeftCity(geometries, cities, start, leave) {
  const { result: count, made: all, owned } = noteResources(geometries, cities, () => {
    const steps = start();
    for (let n = 1; ; n++) if (steps.next().done) return n;
  });
  // The same build makes the same geometries in the same order.
  const places = new Set([...owned].map((one) => all.indexOf(one)).filter((place) => place >= 0));
  let most = 0;
  for (const share of [0.1, 0.35, 0.6, 0.85, 1]) {
    const part = noteResources(geometries, cities, () => {
      const steps = start();
      for (let n = 1; n < count * share; n++) assert.equal(steps.next().done, false);
      leave(steps);
    });
    const held = [...part.owned, ...part.made.filter((_, place) => places.has(place))];
    const left = held.filter((one) => !part.freed.has(one));
    assert.equal(left.length, 0, `${left.length} of ${held.length} resources are left after ${Math.round(share * 100)}% of the build: ${[...new Set(left.map((one) => one.type ?? one.constructor.name))].join()}`);
    most = Math.max(most, held.length);
  }
  return most;
}

/** The cities of all eras, each left at five moments of its build. `load` gives a module of `src`. */
export async function checkLeftCities(load) {
  const [kit, early, jerusalem] = [await load('builders/cityErasKit'), await load('builders/cityErasEarly'), await load('builders/cityErasJerusalem')];
  const plain = new THREE.MeshBasicMaterial(), mats = { stone: plain, cloth: plain, plain };
  const site = { clear: () => true, trees: [], scale: 1, mountHalf: 250 };
  const cities = {
    mishkan: () => early.buildMachanehYisraelSteps(mats), shiloh: () => early.buildShilohTownSteps(mats),
    ...Object.fromEntries(['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'].map((era) => [era, () => jerusalem.buildJerusalemEraSteps(era, mats, site)])),
  };
  // A suite can hold Three.js twice, so the class of the geometries comes from the builders.
  const made = [], { own } = kit.CityExpansion.prototype;
  kit.CityExpansion.prototype.own = function (resource) { made.push(resource); return own.call(this, resource); };
  const steps = cities.shiloh();
  while (!steps.next().done);
  kit.CityExpansion.prototype.own = own;
  let geometries = made.find(({ isBufferGeometry }) => isBufferGeometry);
  while (!Object.hasOwn(geometries, 'setAttribute')) geometries = Object.getPrototypeOf(geometries);

  const check = (era, leave) => checkLeftCity(geometries, kit.CityExpansion.prototype, cities[era], leave);
  const counts = Object.fromEntries(Object.keys(cities).map((era) => [era, check(era, (steps) => steps.return())]));
  // The trees at the river make all their meshes in the last step.
  for (const [era, count] of Object.entries(counts)) assert.ok(count > 3 || era === 'bayis_shlishi', `${era} had only ${count} resources`);
  assert.throws(() => check('bayis_sheni_ezra', () => {}), /resources are left/, 'this check finds a build that is only dropped');
  return `resources freed: ${JSON.stringify(counts)}`;
}

/** Outdoors a bake only leaves a mark for later. Inside the House it is made, and for who looks into it through the cutaway. */
export function checkLazyBake(TempleEngine) {
  const at = (interior, cutawayOpen = false) => {
    const made = [];
    const engine = Object.assign(Object.create(TempleEngine.prototype), {
      pmrem: {}, qualityPreset: 'high', interior, interiorProbeDirty: false,
      visibility: { cutawayOpen, getSanctuaryProbePositions() { made.push('bake'); throw new Error('the bake has begun'); } },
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
  for (const [where, { engine }] of Object.entries({ 'inside the House': at(1), 'through the open cutaway': at(0, true) })) {
    assert.throws(() => engine.bakeInteriorReflection(), /the bake has begun/, `${where} the same call bakes`);
  }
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

// Run directly with Node. The Vite SSR stage uses the same assets, bone hierarchy and colliders as the viewer.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import * as T from 'three';

const vite = await createServer({
  server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'silent',
});
const load = (id) => vite.ssrLoadModule('/src/' + id + '.ts');
const near = (actual, expected, tolerance = 1e-5) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be within ${tolerance} of ${expected}`);
const world = object => object.getWorldPosition(new T.Vector3());
const robe = actor => actor.children.find(o => o.isSkinnedMesh && o.geometry.name === 'nisuch-robe');
// Skin indices remain stable when an ankle or the hanging sash is added to the rig.
const bones = root => root.children.find(o => o.isSkinnedMesh).skeleton.bones;
const palm = (actor, right) => world(bones(actor)[right ? 6 : 4].children[0]);
const at = (mesh, i, offset = 0) => {
  const matrix = new T.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new T.Vector3(0, offset, 0).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
};
const pure = s => assert.doesNotMatch(s, /[A-Za-z]/);

// Sample the sculpted skin, not the actor's pivot. Either foot can support the weight,
// but neither can sink through the paving, and both must leave it in turn.
function checkStride(actor, amos, heightAt, frame) {
  assert.ok(!actor.getObjectByName('climbing-leg'));
  const cloth = robe(actor), pos = cloth.geometry.getAttribute('position');
  const soles = [[], []], raised = [false, false], v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.03) soles[Number(pos.getX(i) < 0)].push(i);
  }
  assert.ok(soles.every(s => s.length > 10));
  for (let k = 0; k <= 360; k++) {
    frame(k / 30);
    const gaps = soles.map(indices => {
      let gap = Infinity;
      for (const index of indices) {
        const [, y, z] = amos(cloth.getVertexPosition(index, v).applyMatrix4(cloth.matrixWorld));
        gap = Math.min(gap, y - heightAt(z));
      }
      return gap;
    });
    near(Math.min(...gaps), 0, 0.006);
    assert.ok(Math.max(...gaps) < 0.12, 'swing foot lifted too high');
    for (const i of [0, 1]) if (gaps[i] > 0.04) raised[i] = true;
  }
  assert.ok(raised.every(Boolean));
}

// The two tails keep their woven width. Include the join at the waistband so a
// single misplaced vertex cannot pull a thin triangle across the robe.
function checkSash(actor) {
  const cloth = robe(actor);
  const { index, attributes: { position, skinIndex } } = cloth.geometry;
  const a = new T.Vector3(), b = new T.Vector3();
  let edges = 0;
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const p = index.getX(i + j), q = index.getX(i + (j + 1) % 3);
      if (skinIndex.getX(p) !== 11 && skinIndex.getX(q) !== 11) continue;
      const length = a.fromBufferAttribute(position, p).distanceTo(b.fromBufferAttribute(position, q));
      near(cloth.getVertexPosition(p, a).distanceTo(cloth.getVertexPosition(q, b)) / length, 1, 0.15);
      edges++;
    }
  }
  assert.ok(edges > 100);
}

function checkFraming(glide, priests, focalPoint, t, amos) {
  const end = glide.findIndex(k => k.t >= t);
  const a = glide[end - 1], b = glide[end], f = (t - a.t) / (b.t - a.t);
  const sample = key => new T.CatmullRomCurve3(glide.map(k => new T.Vector3(...k[key])))
    .getPoint((end - 1 + f) / (glide.length - 1));
  const cam = new T.PerspectiveCamera(T.MathUtils.lerp(a.fov, b.fov, f), 16 / 9, 0.1, 100);
  cam.position.copy(sample('pos'));
  cam.lookAt(sample('target'));
  cam.updateMatrixWorld();
  const v = new T.Vector3();
  for (const actor of priests) {
    const head = actor.getObjectByName('proc-head-cloth');
    for (let i = 0; i < head.geometry.attributes.position.count; i++) {
      head.getVertexPosition(i, v).applyMatrix4(head.matrixWorld);
      v.fromArray(amos(v)).project(cam);
      assert.ok(Math.abs(v.x) < 0.95 && v.y < 0.94 && v.y > -0.64, 'cropped head at ' + t);
    }
  }
  v.fromArray(amos(focalPoint)).project(cam);
  assert.ok(Math.abs(v.x) < 0.95 && v.y > -0.64 && v.y < 0.94, 'action hidden by captions at ' + t);
}

function checkHebrew(data) {
  for (const [key, value] of Object.entries(data)) {
    if (key === 'he') pure(value);
    else if (value && typeof value === 'object') checkHebrew(value);
  }
}

// Record Web Audio scheduling without opening an AudioContext. Drive it from the same
// external scene clock as the viewer so we catch repeated motifs and early splashes.
function checkSound(createPlaythroughSfx, scene) {
  const frequencies = [], flows = [];
  const noop = () => {};
  const param = { linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, setValueAtTime: noop };
  const node = () => ({
    frequency: { ...param, setValueAtTime: (hz, t) => frequencies.push([hz, t]) }, Q: param,
    gain: { ...param, setTargetAtTime: (gain, t) => { if (gain > 0) flows.push(t); } },
    start: noop, stop: noop, connect: dest => dest, disconnect: noop,
  });
  const ctx = { state: 'running', currentTime: 0, addEventListener: noop, removeEventListener: noop,
    createGain: node, createBiquadFilter: node, createOscillator: node, createBufferSource: node };
  const audio = createPlaythroughSfx({ ctx, enabled: true, buses: { music: node() }, setDuck: noop,
    onChange: () => noop, trackTransient: () => true, pinkNoise: { duration: 6 }, whiteNoise: { duration: 2 } });
  audio.startStoryScene(scene.id, scene.audioCue);
  for (let i = 0; i <= scene.durationSec * 50; i++) {
    ctx.currentTime = i / 50;
    audio.updateStoryScene(scene.id, ctx.currentTime);
  }
  audio.dispose();
  const times = hz => frequencies.filter(([f]) => f === hz).map(([, t]) => t);
  if (scene.id === 'esrog_water_gate') {
    assert.equal(times(523.25).length, 11);
    assert.deepEqual(times(525), times(523.25));
    near(times(525)[9] - times(525)[1], 8 * 0.14);
  } else if (scene.id === 'esrog_kevesh_ascent') {
    assert.equal(times(370).length, 30);
  } else if (scene.id === 'esrog_pelted') {
    assert.deepEqual(times(140), [4.8]);
    near(times(1680)[0], 6.12);
  } else if (scene.id === 'esrog_salt_horn') {
    assert.deepEqual(times(2750), [2.5]);
    assert.equal(flows.length, 0);
  } else {
    near(flows[0], scene.id === 'esrog_feet_pour' ? 4.52 : 3.02);
    near(flows.at(-1), 12.98);
  }
}

try {
  const { TANACH_STORIES } = await load('data/stories');
  const { STORY_COMMENTARIES } = await load('data/storyCommentaries');
  const { SOURCE_ENTRIES } = await load('data/sources');
  const { ensureLocaleStories, getLocaleStories } = await load('data/i18n');
  const { storyCaptionCues } = await load('ui/storyTheater');
  const { AMAH, KEVESH, rampY } = await load('data/dimensions');
  const { ERA_LAYOUT } = await load('data/eras');
  const { templeAmosToWorldMeters, worldMetersToTempleAmos } = await load('data/units');
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const { WalkGround } = await load('cinematic/flythrough');
  const { createStoryStage } = await load('builders/storyStage');
  const { createPlaythroughSfx, ESROG_VOLLEY, ESROG_HORN_THROW } = await load('engine/playthroughSfx');
  const era = 'bayis_sheni_ezra';
  const deck = ERA_LAYOUT[era].altarTopY;
  const story = TANACH_STORIES.esrog_nisuch;
  const { scenes } = story;
  assert.equal(story.title.en, 'The Esrogim of Sukkos — Nisuch HaMayim');
  assert.deepEqual(scenes.map(s => s.id), ['esrog_water_gate', 'esrog_kevesh_ascent', 'esrog_feet_pour',
    'esrog_pelted', 'esrog_salt_horn', 'esrog_hagbah_yadecha']);
  assert.deepEqual(scenes.map(s => s.durationSec), [12, 12, 13, 13, 12, 13]);
  assert.ok(scenes.every(s => s.era === era && SOURCE_ENTRIES.some(e => e.id === s.sourceId)));
  for (const scene of scenes) checkSound(createPlaythroughSfx, scene);
  const notes = STORY_COMMENTARIES[story.id];
  checkHebrew([story, notes]);
  const refs = [...scenes.map(s => s.citation.en), ...notes.map(n => n.work.en)].join(' ');
  for (const ref of ['Sukkah 4:9', 'Sukkah 48b', 'Tosefta Sukkah 3:16', 'Chullin 18a', 'Zevachim 62b',
    'Zevachim 59a', '64a', '49a', 'Temidin UMusafin 10:6–8', 'Yeshayahu 12:3']) assert.ok(refs.includes(ref), ref);
  for (const name of ['Rashi', 'Rambam', 'Bartenura', 'Rebbe']) assert.ok(notes.some(n => n.commentator.en.includes(name)));
  assert.match(notes.map(n => n.explanation.en).join(' '), /plaster darkened by wine/);
  assert.doesNotMatch(JSON.stringify(scenes.slice(0, 5)), /raise your hand|הגבה ידך|Kohen Gadol|כהן גדול/i);
  assert.match(scenes[3].narration.en, /Rashi.*stones/);
  assert.match(scenes[4].narration.en, /unfit/);
  for (const lang of ['en', 'he', 'yi', 'fr', 'es', 'ru']) {
    await ensureLocaleStories(lang);
    const overlay = getLocaleStories(lang)?.[story.id];
    if (!['en', 'he'].includes(lang)) assert.deepEqual(Object.keys(overlay.scenes), scenes.map(s => s.id));
    if (lang === 'yi') pure(overlay.title + overlay.sourceBadge);
    for (const scene of scenes) {
      const text = overlay?.scenes[scene.id] ?? { title: scene.title[lang], narration: scene.narration[lang] };
      assert.ok(text.title && text.narration.length > 80, lang + ' ' + scene.id);
      if (lang === 'yi' || lang === 'he') pure(text.title + text.narration);
      const cues = storyCaptionCues(text.narration, lang, scene.durationSec);
      assert.equal(cues.map(c => c.text).join('').replace(/\s/g, ''), text.narration.replace(/\s/g, ''));
      let start = 0;
      for (const cue of cues) {
        assert.ok(cue.text.length / (cue.end - start) <= 24, lang + ' ' + scene.id);
        start = cue.end;
      }
      assert.ok(start >= scene.durationSec - 1e-6); // interactive reading time may extend the glide
    }
  }
  const ground = new WalkGround();
  ground.setEra(era);
  const stage = createStoryStage();
  const root = new T.Group(), ambient = new T.Group(), nested = new T.Group(), extra = new T.Group();
  ambient.name = 'Bayis Sheni before Herod';
  extra.name = 'ramp-1';
  root.add(ambient, stage.group);
  ambient.add(nested);
  nested.add(extra);
  const find = name => stage.group.getObjectByName(name);
  const sceneOwned = new Set();
  const watch = o => {
    if (!o || sceneOwned.has(o)) return;
    sceneOwned.add(o);
    o.addEventListener('dispose', () => sceneOwned.delete(o));
  };
  let samples = 0;
  for (const meters of [0.48, 0.54, 0.576]) {
    const scale = meters / AMAH;
    const unscale = () => {
      stage.group.position.setScalar(0);
      stage.group.scale.setScalar(1);
      stage.group.updateMatrixWorld(true);
    };
    const frame = t => {
      // Match main.ts overlayAtBase. The animation must depend on the scene clock even if film time is different.
      unscale();
      stage.update(t + 59, t);
      stage.group.position.fromArray(templeAmosToWorldMeters(0, 0, 0, scale));
      stage.group.scale.setScalar(scale);
      stage.group.updateMatrixWorld(true);
    };
    const amos = v => worldMetersToTempleAmos(v.x, v.y, v.z, scale);
    for (const scene of scenes) {
      const { id, durationSec, glide } = scene;
      unscale();
      stage.setScene(id, (x, z, y) => ground.stand(x, z, y) ?? [x, 0, z]);
      assert.ok(!extra.visible && extra.userData.storyHidden, id);
      const cast = stage.group.children.filter(o => o.userData.storyActor);
      const byRole = role => cast.filter(a => a.userData.storyActor.role === role);
      const priests = byRole('kohen_white'), pilgrims = byRole('pilgrim_ezra');
      const [water, wine] = priests;
      const fruit = find('nisuch-esrogim'), lulav = find('nisuch-lulavim');
      assert.equal(priests.length, id === 'esrog_water_gate' ? 3 : 2);
      assert.equal(pilgrims.length, /ascent|salt/.test(id) ? 0 : ESROG_VOLLEY.length);
      assert.equal(byRole('levi_choir').length, id === 'esrog_hagbah_yadecha' ? 4 : 0);
      assert.equal(!!find('nisuch-sefalim'), id !== 'esrog_water_gate');
      let robes = 0;
      stage.group.traverse(o => {
        if (o.isInstancedMesh) watch(o);
        if (!o.isMesh) return;
        if (o.isSkinnedMesh) {
          if (o.geometry.name === 'nisuch-robe') {
            watch(o.geometry);
            robes++;
          }
          return;
        }
        if (!o.parent?.userData.storyActor) watch(o.geometry);
        if (o.material.transparent) watch(o.material);
        if (o.geometry.type === 'CylinderGeometry' && o.material.transparent) {
          assert.equal(o.material.defines.TB_NO_POINT_LIGHTS, '');
        }
      });
      assert.ok(robes >= pilgrims.length + (id === 'esrog_water_gate' ? 1 : 2));
      for (let j = 0; j <= durationSec * 4; j++) {
        const t = j / 4;
        frame(t);
        for (const actor of cast) {
          const { role, action } = actor.userData.storyActor;
          const [x, y, z] = amos(world(actor));
          const zone = kedushahZoneAt(era, x, z, undefined, y);
          const msg = `${id} ${role} ${action} t=${t} @ ${x},${y},${z} ${zone.id}`;
          assert.doesNotMatch(action, /kneel|seated/);
          assert.ok(['pilgrim_ezra', 'kohen_white', 'levi_choir'].includes(role), msg);
          if (role === 'pilgrim_ezra') {
            assert.ok(zone.level === 6 && x >= 14.8 && x <= 23, msg);
            near(y, 13.54);
          } else if (role === 'levi_choir') {
            assert.ok(zone.level < 8 && x >= 11.5 && x < 14, msg);
            near(y, 15.5);
          } else if (id === 'esrog_water_gate') near(y, 16.04);
          else {
            assert.equal(zone.level, 7, msg);
            near(y, id === 'esrog_kevesh_ascent' && z > KEVESH.head[2] ? 12 + rampY(z) : deck);
          }
          // The open Water Gate is still a solid in WalkGround, as in the shared staging test.
          if (id !== 'esrog_water_gate') assert.ok(!ground.blocked(x, z, y), msg);
          if (process.env.ACTOR_TABLE && !j && meters === AMAH) console.log(msg, scene.citation.en);
          samples++;
        }
      }
      for (let i = 1; i < glide.length; i++) {
        const a = glide[i - 1], b = glide[i];
        assert.ok(b.t > a.t && b.t <= durationSec);
        for (let j = 0; j <= 20; j++) {
          const [x, y, z] = a.pos.map((v, k) => T.MathUtils.lerp(v, b.pos[k], j / 20));
          assert.ok(!ground.blocked(x, z, y) || !ground.blocked(x, z, y - 3.6), id);
        }
      }
      assert.equal(ground.rayWallClearFraction(...glide.at(-1).pos, ...glide.at(-1).target), 1);
      frame(0);
      for (const [i, a] of pilgrims.entries()) {
        near(at(fruit, i).distanceTo(palm(a, false)), 0, 0.002);
        near(at(lulav, i, 0.18).distanceTo(palm(a, true)), 0, 0.002);
      }
      const gold = find('nisuch-gold');
      const wb = bones(water);
      if (id === 'esrog_water_gate') {
        assert.equal(priests.filter(a => a.userData.storyActor.action === 'blow_trumpet').length, 2);
        assert.ok(amos(world(water))[2] > 67.5);
        checkStride(water, amos, () => 16.04, frame);
        frame(5);
        assert.ok(amos(world(water))[2] < 65);
        near(gold.rotation.x, 0);
        near(world(gold).distanceTo(palm(water, true)), 0, 0.002);
        assert.ok(new Set(pilgrims.map(a => bones(a)[5].rotation.x.toFixed(3))).size > 5);
      } else if (id === 'esrog_kevesh_ascent') {
        for (const a of priests) checkStride(a, amos, z => z > KEVESH.head[2] ? 12 + rampY(z) : deck, frame);
        let flex = 0;
        for (let t = 1; t < 8; t += 0.15) {
          frame(t);
          flex = Math.max(flex, wb[8].rotation.x, wb[10].rotation.x);
          assert.ok(Math.abs(water.rotation.y) > 3);
        }
        assert.ok(flex > 0.4);
        frame(10.4);
        for (const a of priests) assert.ok(Math.sin(a.rotation.y) < -0.9);
        frame(12);
        assert.ok(amos(world(water))[0] < amos(world(wine))[0]);
      } else if (id === 'esrog_feet_pour') {
        const stream = find('water-on-feet');
        const high = world(gold).y;
        const before = bones(pilgrims[0])[5].rotation.x;
        frame(4.49);
        assert.ok(!stream.visible && high - world(gold).y > 0.35);
        frame(6);
        assert.ok(stream.visible && gold.rotation.x > 2.5 && wb[2].rotation.x > 0.45);
        assert.ok(bones(pilgrims[0])[5].rotation.x > before);
        assert.ok(bones(wine)[2].rotation.y < -0.5);
        const p = stream.geometry.getAttribute('position');
        near(p.getY(0), gold.getObjectByName('spout-anchor').position.clone().applyQuaternion(gold.quaternion).y + gold.position.y);
        near(p.getY(p.count - 1), deck * AMAH + 0.01);
        assert.ok(p.getY(Math.floor(p.count / 2)) > (p.getY(0) + p.getY(p.count - 1)) / 2);
        for (const t of [4.5, 5, 6.2, 7, 8]) {
          frame(t);
          const feet = new T.Vector3().fromBufferAttribute(p, p.count - 1).applyMatrix4(stream.matrixWorld);
          checkFraming(glide, priests, feet, t, amos);
        }
      } else if (id === 'esrog_pelted') {
        const start = world(water);
        assert.equal(fruit.count, pilgrims.length);
        assert.ok(fruit.count >= 22 && fruit.count <= 26);
        assert.equal(new Set(ESROG_VOLLEY.map(f => f[0])).size, fruit.count);
        const settled = [];
        for (const [i, [release, flight]] of ESROG_VOLLEY.entries()) {
          const a = pilgrims[i], rig = bones(a);
          frame(release - 0.18);
          const twist = rig[1].rotation.y, arm = rig[5].rotation.x;
          near(at(fruit, i).distanceTo(palm(a, true)), 0, 0.002);
          near(at(lulav, i, 0.18).distanceTo(palm(a, false)), 0, 0.002);
          frame(release);
          near(at(fruit, i).distanceTo(palm(a, true)), 0, 0.002);
          assert.ok(rig[1].rotation.y - twist > 0.6 && rig[5].rotation.x - arm > 0.9);
          const from = at(fruit, i);
          frame(release + flight / 2);
          const mid = at(fruit, i);
          frame(release + flight);
          const hit = at(fruit, i);
          if ([0, 8, 17].includes(i)) {
            near(hit.distanceTo(wb[1].localToWorld(new T.Vector3(0.12, 0.43, 0.13))), 0, 0.002);
          }
          near(mid.x, (from.x + hit.x) / 2);
          near(mid.y - (from.y + hit.y) / 2, 9.81 * flight * flight / 8 * scale);
          frame(release + flight + 0.11);
          assert.ok(at(fruit, i).y > hit.y);
          if (i === ESROG_HORN_THROW) {
            near(release + flight, 4.8);
            near(amos(hit)[0], -26.833, 0.4);
            near(amos(hit)[2], 13.833, 0.4);
          }
          frame(13);
          near(at(lulav, i, 0.18).distanceTo(palm(a, true)), 0, 0.002);
          const rest = at(fruit, i);
          const [x, y, z] = amos(rest);
          const [sx, surface, sz] = ground.stand(x, z, y);
          near(sx, x);
          near(sz, z);
          near(y - surface, 0.084);
          for (const bx of [-25, -22.8]) assert.ok(Math.hypot(x - bx, z - 12.35) > 0.45);
          assert.ok(settled.every(other => rest.distanceTo(other) > 0.23 * meters));
          settled.push(rest);
          if (surface === deck) assert.ok(x >= -27.33 && z < 14.33);
          frame(17);
          near(at(fruit, i).distanceTo(rest), 0);
        }
        const chip = find('sw-horn-chip-recess').parent;
        frame(4.79);
        assert.ok(!chip.visible);
        frame(4.8);
        assert.ok(chip.visible);
        const stone = find('nisuch-horn-stone');
        assert.ok(stone.visible);
        near(world(stone).distanceTo(world(find('sw-horn-chip-recess'))), 0.05 * scale);
        assert.ok(world(stone).distanceTo(at(fruit, ESROG_HORN_THROW)) > 0.2);
        frame(5.6);
        const distance = world(water).distanceTo(start) / meters;
        assert.ok(distance >= 1.5 && distance <= 2.2 && wb[1].rotation.x > 0.3);
        near(world(gold).distanceTo(palm(water, true)), 0, 0.002);
        frame(7.5);
        const resting = world(gold);
        near(amos(resting)[1], deck + (0.125 + 0.04) * 0.58 / AMAH);
        frame(11);
        near(world(gold).distanceTo(resting), 0);
      } else if (id === 'esrog_salt_horn') {
        const salt = find('altar-salt-block'), chip = find('sw-horn-chip-recess');
        assert.equal(cast.length, 2);
        assert.ok(!gold && !find('nisuch-silver') && !find('water-to-west') && !find('wine-to-east'));
        frame(2.49);
        assert.ok(chip.visible);
        frame(2.5);
        assert.ok(!chip.visible && wb[1].rotation.x > 1);
        near(world(salt).distanceTo(palm(water, true)), 0, 0.11);
        near(world(salt).distanceTo(world(chip)), 0);
        for (const b of wb.slice(7, 11)) near(b.rotation.x, 0);
        checkSash(water);
        checkFraming(glide, priests, world(salt), 2.5, amos);
        frame(7);
        near(wb[1].rotation.x, 0);
        assert.ok(bones(wine)[1].rotation.x > 0.3, 'the elder leans over to inspect the salt');
        near(world(salt).distanceTo(world(chip)), 0);
      } else {
        assert.ok(!find('sw-horn-chip-recess') && !find('altar-salt-block'));
        const streams = [find('water-to-west'), find('wine-to-east')];
        frame(2.99);
        assert.ok(streams.every(s => !s.visible));
        frame(3);
        assert.ok(streams.every(s => s.visible));
        frame(8);
        for (const a of priests) for (const right of [true, false]) assert.ok(palm(a, right).y > world(bones(a)[2]).y);
        for (const [i, stream] of streams.entries()) {
          const pos = stream.geometry.getAttribute('position');
          near(pos.getX(pos.count - 1) / AMAH, i ? -22.8 : -25);
          near(pos.getY(pos.count - 1), deck * AMAH + 0.41 * 0.56);
          near(pos.getX(0), amos(world((i ? find('nisuch-silver') : gold).getObjectByName('spout-anchor')))[0] * AMAH);
        }
        frame(12.99);
        assert.ok(streams.every(s => s.visible));
        frame(16); // Longer localized captions continue after the vessels have emptied.
        assert.ok(streams.every(s => !s.visible));
        for (const a of priests) assert.ok(palm(a, true).y < world(bones(a)[2]).y);
        near(gold.rotation.x, 0);
      }
      stage.clear();
      assert.ok(extra.visible && !extra.userData.storyHidden && !stage.group.children.length);
    }
    console.log(`PASS 6 scenes, ${meters} m per amah`);
  }
  stage.dispose();
  assert.equal(sceneOwned.size, 0, 'all pooled props, dyed cloth, transient streams and instance buffers disposed');
  console.log(`PASS six locales, sources, framing, audio timing, ${samples} actor positions, stride contact, sash, gravity and disposal`);
} finally {
  await vite.close();
}

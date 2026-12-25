/**
 * Who may stand where, and how the Korbanos are done.
 *
 *   node scripts/test-kedushah-korbanos-fixes.mjs            every part
 *   node scripts/test-kedushah-korbanos-fixes.mjs daily      one part, by its name
 *
 * Each part calls the code that builds the scenes and measures where the people are. No place is copied into this file.
 *
 * The rule (Keilim 1:8-9; Rambam, Beis HaBechirah 7:15-22): a Yisrael who does not bring an offering stays out of Ezras Kohanim
 * (level 7), a Levi goes no further than the court of the Kohanim, a Kohen goes past the altar (level 8) and into the Heichal
 * (level 9) only for the Avodah, and only the Kohen Gadol enters the Devir (level 10).
 * In the Mishkan, Shiloh and Givon `kedushahZoneAt` gives the whole court level 7, because it is one Azarah. A Yisrael who comes
 * to the door of the tent stands inside that court (Vayikra 1:3), so the rows of the people may be there. Nobody else is exempt.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ERAS = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
const TENTS = new Set(['mishkan', 'shiloh', 'givon']);
const AMAH = 0.48;
const pass = (text) => console.log(`  PASS  ${text}`);

const vite = await createServer({
  root: ROOT, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const load = (name) => vite.ssrLoadModule(`/src/${name}.ts`);

const THREE = await vite.ssrLoadModule('three');
const { kedushahZoneAt } = await load('data/kedushahZones');
const { WalkGround } = await load('cinematic/flythrough');

/** Everyone is cut once for each part of the day: the store of shapes belongs to the library, and lives as long as somebody uses it. */
const LIBRARY = {};

const near = (a, b, tolerance, text) => assert.ok(Math.abs(a - b) <= tolerance, `${text}: ${a} is not ${b} ± ${tolerance}`);
const show = (p) => `[${p.map((v) => v.toFixed(2)).join(', ')}]`;

// ---------------------------------------------------------------------------
// The people who pray in the courts
// ---------------------------------------------------------------------------

async function worshippers() {
  const { prayerCourts, prayerRows } = await load('builders/avodahSequences');
  let people = 0;
  let priests = 0;
  for (const era of ERAS) {
    const walk = new WalkGround();
    walk.setEra(era);
    for (const court of prayerCourts(era)) {
      for (const pose of ['standing', 'bowing', 'maamad', 'blessing']) {
        for (const group of ['people', 'kohanim']) {
          const rows = prayerRows(era, court, pose, group);
          for (let i = 0; i < rows.count; i++) {
            const [x, y, z] = [12, 13, 14].map((k) => rows.matrices[i * 16 + k] / AMAH);
            const { id, level } = kedushahZoneAt(era, x, z);
            const where = `${era} ${pose} ${group} ${show([x, y, z])} in ${id}`;
            if (group === 'people') {
              people++;
              assert.ok(level < 7 || (id === 'chatzer' && TENTS.has(era)), `A worshipper who is not a Kohen stands in Ezras Kohanim: ${where}`);
              if (!TENTS.has(era) && level >= 6) assert.ok(!walk.blocked(x, z, y), `A worshipper stands in a wall: ${where}`);
            } else {
              priests++;
              assert.ok(level <= 8, `A bowing Kohen is inside the House: ${where}`);
              assert.ok(!walk.blocked(x, z, y), `A bowing Kohen stands in a wall: ${where}`);
            }
          }
        }
      }
    }
  }
  assert.ok(people > 10000 && priests > 40, `${people} worshippers and ${priests} Kohanim were measured`);
  pass(`worshippers: ${people} places of the people in 7 eras, none in Ezras Kohanim; ${priests} places of bowing Kohanim`);
}

// ---------------------------------------------------------------------------
// The living cast of the day
// ---------------------------------------------------------------------------

const SLOTS = [
  'daily_night_watch', 'daily_terumas_hadeshen', 'daily_maarachah_kiyor', 'daily_morning_tamid_slaughter', 'daily_menorah_dishun',
  'daily_shema_ketores_payis', 'daily_morning_ketores_eivarim', 'daily_birkas_kohanim_shir', 'daily_midday_korbanos',
  'daily_afternoon_tamid_menorah', 'daily_evening_lamps', 'daily_evening_neilah',
];
const MOST = { levi: 7, israelite: 6, kohen: 9 };

const spotOf = (actor, out = new THREE.Vector3()) => {
  actor.group.updateMatrixWorld(true);
  return actor.mover.getWorldPosition(out).divideScalar(AMAH);
};

async function daily() {
  const { avodahAnchorsFor, buildDailyAvodahCast } = await load('builders/livingAvodah');
  const { getLeviteWatchPostAmos } = await load('data/sequences');
  const at = new THREE.Vector3();
  let measured = 0;
  const grounds = new Map(ERAS.map((era) => { const walk = new WalkGround(); walk.setEra(era); return [era, walk]; }));
  for (const slot of SLOTS) {
    const casts = [];
    for (const era of ERAS) {
      const walk = grounds.get(era);
      for (const eastKevesh of era === 'bayis_shlishi' ? [false, true] : [false]) {
        const anchors = avodahAnchorsFor(era, eastKevesh);
        // Only these parts of the day differ on Shabbos.
        for (const shabbos of ['daily_night_watch', 'daily_midday_korbanos', 'daily_evening_neilah'].includes(slot) ? [false, true] : [false]) {
          const cast = buildDailyAvodahCast(slot, anchors, LIBRARY, shabbos, true);
          casts.push(cast);
          const levites = cast.actors.filter((a) => a.spec.role === 'levi');
          const patrol = levites.filter((a) => a.spec.action === 'patrol_torch' && a.period > 0);
          for (const actor of cast.actors) {
            const { role, action, prop } = actor.spec;
            const steps = actor.period ? Math.min(120, Math.ceil(actor.period / 0.5)) : 1;
            for (let i = 0; i < steps; i++) {
              actor.update((actor.period * i) / steps);
              const [x, y, z] = spotOf(actor, at);
              const { id, level } = kedushahZoneAt(era, x, z);
              const where = `${era} ${slot} ${role} ${action} ${prop ?? ''} ${show([x, y, z])} in ${id}`;
              measured++;
              assert.ok(level <= MOST[role], `Past the limit of a ${role}: ${where}`);
              if (patrol.includes(actor)) {
                assert.ok(level < 6, `The patrol of the Levi'im is inside the Azarah: ${where}`);
                assert.ok(!walk.blocked(x, z, y), `The patrol walks through a wall: ${where}`);
              }
            }
          }
          if (slot === 'daily_evening_neilah' && era !== 'bayis_shlishi') {
            assert.equal(patrol.length, 3, `${era}: an officer and two men go round`);
            const post = getLeviteWatchPostAmos(era).pos;
            for (const actor of patrol) assert.ok(actor.spec.path.every((p) => Math.hypot(p.x / AMAH - post[0], p.z / AMAH - post[2]) < 8), `${era}: the round goes past the post of the Levi`);
            assert.equal(patrol.filter((a) => a.spec.prop === 'torch').length, shabbos ? 0 : 2, `${era}: torches on weekdays and none on Shabbos`);
          }
          if (slot === 'daily_birkas_kohanim_shir') {
            const cymbals = cast.actors.filter((a) => a.spec.prop === 'cymbals');
            assert.equal(cymbals.length, 1);
            cymbals[0].update(0);
            const [x, y, z] = spotOf(cymbals[0], at);
            const { id, level } = kedushahZoneAt(era, x, z);
            assert.ok(level <= 7, `${era}: Ben Arza is in ${id}`);
            // On the steps of the Duchan the ground for walking is a slope, up to half a step from the tread.
            near(walk.floor(x, z, y), y, 0.26, `${era}: the floor under Ben Arza`);
            assert.ok(!walk.blocked(x, z, y), `${era}: Ben Arza stands in a wall`);
            assert.ok(cast.actors.every((a) => a.spec.action !== 'blow_trumpet' || a.spec.role === 'kohen'), 'Only Kohanim blow the trumpets. Bamidbar 10:8');
          }
          // The fire of the watch is in Beis HaMoked or in the camp, and never on the pavement of the Azarah. Middos 1:8.
          const warm = cast.actors.filter((a) => a.spec.action === 'warm_hands');
          for (const actor of warm) {
            actor.update(0);
            const [x, , z] = spotOf(actor, at);
            assert.ok(kedushahZoneAt(era, x, z).level < 6, `${era} ${slot}: a man warms his hands in the Azarah at ${show([x, z])}`);
          }
        }
        const { fire } = anchors.gate;
        if (fire) assert.ok(kedushahZoneAt(era, fire[0], fire[2]).level < 6, `${era}: the fire of the evening is in the Azarah`);
        assert.equal(Boolean(fire), TENTS.has(era) || era === 'bayis_sheni', `${era}: there is a fire only where a hearth is modelled`);
      }
    }
    for (const cast of casts) cast.dispose();
  }
  pass(`daily cast: ${measured} places in 7 eras and 12 parts of the day; the Levi'im patrol outside the Azarah and Ben Arza stands at the Duchan`);
}

/** The Memuneh lifts the Migba'as of the first man, puts it back, counts from him, and ends with the winner. Yoma 25a; Rambam, Temidin 4:1, 4:3. */
async function payis() {
  const { avodahAnchorsFor, buildDailyAvodahCast } = await load('builders/livingAvodah');
  const at = new THREE.Vector3();
  const casts = ERAS.map((era) => buildDailyAvodahCast('daily_shema_ketores_payis', avodahAnchorsFor(era), LIBRARY, false, true));
  for (const [i, cast] of casts.entries()) {
    const era = ERAS[i];
    const memuneh = cast.actors.find((a) => a.period > 0);
    const circle = cast.actors.filter((a) => a !== memuneh);
    const first = circle.filter((a) => a.spec.first);
    const winner = circle.filter((a) => a.spec.chosen);
    assert.equal(first.length, 1);
    assert.equal(winner.length, 1);
    assert.ok(first[0] !== winner[0], `${era}: the first man counted is not the winner`);
    assert.equal(first[0].spec.period, memuneh.period);
    const migbaas = first[0].mover.getObjectByName('migbaas');
    assert.ok(migbaas, `${era}: the Migba'as of the first man can be lifted`);
    assert.ok(circle.every((a) => a === first[0] || !a.mover.getObjectByName('migbaas')), `${era}: only one Migba'as is lifted`);
    // The men of the circle stay where they are.
    const places = circle.map((a) => { a.update(0); return { a, spot: spotOf(a) }; });
    // Nearest man of the circle at each moment, in the order of the round.
    const order = [];
    const before = new THREE.Vector3(Infinity, 0, 0);
    const rest = migbaas.position.y;
    let highest = 0;
    let liftedAt = -1;
    for (let t = 0; t < memuneh.period; t += 0.2) {
      memuneh.update(t);
      first[0].update(t);
      spotOf(memuneh, at);
      const gaps = places.map(({ a, spot }) => ({ a, d: at.distanceTo(spot) * AMAH })).sort((p, q) => p.d - q.d);
      assert.ok(gaps[0].d > 0.42, `${era}: the Memuneh walks into a man at ${t.toFixed(1)} s`);
      const stands = before.distanceTo(at) < 0.001;
      before.copy(at);
      if (stands && gaps[0].d < 0.95 && order[order.length - 1] !== gaps[0].a) order.push(gaps[0].a);
      const up = migbaas.position.y - rest;
      if (up > highest) { highest = up; liftedAt = t; }
      if (up > 0.03) assert.ok(gaps[0].a === first[0], `${era}: the Memuneh stands beside the man whose Migba'as is lifted`);
    }
    assert.ok(highest > 0.14 && liftedAt < 4, `${era}: the Migba'as is lifted ${highest.toFixed(2)} m at the start of the round (${liftedAt.toFixed(1)} s)`);
    first[0].update(memuneh.period * 0.5);
    near(migbaas.position.y, rest, 0.03, `${era}: the Migba'as is back on his head during the count`);
    assert.ok(order[0] === first[0], `${era}: the count starts with the man whose Migba'as was lifted, and not with number ${circle.indexOf(order[0])}`);
    assert.ok(order[order.length - 1] === winner[0], `${era}: the count ends with the winner, and not with number ${circle.indexOf(order[order.length - 1])}`);
    assert.equal(new Set(order).size, circle.length, `${era}: every man is counted`);
  }
  for (const cast of casts) cast.dispose();
  pass("Payis: the count starts with the man whose Migba'as the Memuneh lifted and put back, and ends with the winner");
}

/** One who brings wine goes to the south-western corner and returns on his heel. Zevachim 6:3. */
async function wine() {
  const { avodahAnchorsFor, buildDailyAvodahCast } = await load('builders/livingAvodah');
  const at = new THREE.Vector3();
  const other = new THREE.Vector3();
  for (const era of ERAS.filter((e) => !TENTS.has(e))) {
    for (const eastKevesh of era === 'bayis_shlishi' ? [false, true] : [false]) {
      const walk = new WalkGround();
      walk.setEra(era);
      if (eastKevesh) walk.setShittah({ keveshDirection: 'east' });
      const anchors = avodahAnchorsFor(era, eastKevesh);
      const cast = buildDailyAvodahCast('daily_morning_ketores_eivarim', anchors, LIBRARY, false, true);
      const him = cast.actors.find((a) => a.spec.prop === 'kuz' && a.spec.action === 'carry_ramp');
      const others = cast.actors.filter((a) => a !== him && a.spec.action === 'carry_ramp');
      assert.ok(him, `${era}: a Kohen brings the wine`);
      for (const one of others) near(one.period, him.period, 0.01, `${era}: all have one round`);
      const [cx, , cz] = anchors.altar.center;
      const { topY } = anchors.altar;
      let west = Infinity;
      let corner = null;
      let closest = Infinity;
      for (let t = 0; t < him.period; t += 0.25) {
        him.update(t);
        const [x, y, z] = spotOf(him, at);
        assert.ok(!walk.blocked(x, z, y), `${era}: the wine bearer walks through stone at ${show([x, y, z])}`);
        if (y > topY - 0.3) {
          if (!eastKevesh) assert.ok(x < cx + 0.5, `${era}: he goes round the altar at ${show([x, y, z])}`);
          assert.ok(z > cz + 5 || eastKevesh, `${era}: he leaves the south of the altar at ${show([x, y, z])}`);
          near(walk.floor(x, z, y), y, 0.35, `${era}: the top of the altar under him at ${show([x, y, z])}`);
        }
        if (x < west) { west = x; corner = [x, y, z]; }
        for (const one of others) { one.update(t); closest = Math.min(closest, at.distanceTo(spotOf(one, other)) * AMAH); }
      }
      assert.ok(corner[0] < cx - 8 && corner[2] > cz + 8, `${era}: he comes to the south-western corner, and not only to ${show(corner)}`);
      assert.ok(closest > 1, `${era}: he walks into another man (${closest.toFixed(2)} m)`);
      cast.dispose();
    }
  }
  pass('wine: he turns left to the south-western corner and returns on his heel, clear of those who go round');
}

// ---------------------------------------------------------------------------
// The playthroughs
// ---------------------------------------------------------------------------

/** The ground of one era as the app gives it to the playthrough: a place near by when there is no room at the one that is asked for. */
function ground(era) {
  const walk = new WalkGround();
  walk.setEra(era);
  walk.setExistingPlatform(true);
  return { walk, standAt: (x, z) => walk.stand(x, z) ?? [x, 0, z] };
}

async function playthroughs() {
  const { PLAYTHROUGHS, resolvePlaythroughStep } = await load('data/playthroughs');
  const data = await load('data/playthroughWorldData');
  const { createPlaythroughWorld, lechemPlaces, lyreStrings, planRoamers, roamerLimit } = await load('builders/playthroughWorld');
  const { SHULCHAN } = await load('data/dimensions');
  const { ERA_LAYOUT } = await load('data/eras');
  const grounds = new Map(ERAS.map((era) => [era, ground(era)]));

  // Those who walk about near a station.
  let [stations, roamers, points] = [0, 0, 0];
  const withRoamers = [];
  for (const id of Object.keys(PLAYTHROUGHS)) {
    for (const era of data.PLAYTHROUGH_META[id].availableEras) {
      const { walk, standAt } = grounds.get(era);
      PLAYTHROUGHS[id].steps.forEach((step, k) => {
        const layout = data.resolveStepLayout(id, k, era);
        const station = standAt(...layout.stationAmos);
        const { actorKind } = data.STEP_INTERACTIONS[id][k];
        const plans = planRoamers({ specId: id, era, role: data.playerRoleForStep(id, k), actorKind, station, standAt, blocked: (x, z, y) => walk.blocked(x, z, y) });
        const at = `${id}/${era}/${step.id}`;
        stations++;
        if (plans.length) withRoamers.push({ id, era, k });
        const { level } = kedushahZoneAt(era, station[0], station[2]);
        if (level >= 9) assert.equal(plans.length, 0, `${at}: nobody walks about inside the House`);
        if (id === 'yom_kippur_kohen_gadol') assert.equal(plans.length, 0, `${at}: nobody walks about on Yom Kippur`);
        for (const { dress, from, to } of plans) {
          roamers++;
          const limit = dress === 'kohen' ? 8 : 7;
          assert.equal(roamerLimit(dress), limit);
          const steps = Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.13);
          for (let i = 0; i <= steps; i++) {
            const [x, y, z] = from.map((v, j) => v + ((to[j] - v) * i) / steps);
            const zone = kedushahZoneAt(era, x, z);
            points++;
            assert.ok(zone.level < limit, `${at}: a ${dress} walks into ${zone.id} at ${show([x, y, z])}`);
            assert.ok(!walk.blocked(x, z, walk.floor(x, z, y + 0.6)), `${at}: a ${dress} walks through a wall at ${show([x, y, z])}`);
          }
        }
      });
    }
  }
  assert.ok(roamers > 60, `only ${roamers} people walk about`);
  pass(`roamers: ${roamers} at ${withRoamers.length} of ${stations} stations, ${points} points without a wall or a forbidden zone; none in the House or on Yom Kippur`);

  // The farmer and the Kohen with the Bikkurim: south of the altar, and never west of it. Rambam, Bikkurim 3:12.
  for (const era of data.PLAYTHROUGH_META.bikkurim_shavuos.availableEras) {
    const { walk, standAt } = grounds.get(era);
    const last = PLAYTHROUGHS.bikkurim_shavuos.steps.length - 1;
    const layout = data.resolveStepLayout('bikkurim_shavuos', last, era);
    const [x, y, z] = standAt(...layout.stationAmos);
    near(Math.hypot(x - layout.stationAmos[0], z - layout.stationAmos[1]), 0, 0.01, `${era}: there is room at the station of the Bikkurim`);
    const west = { bayis_sheni: -28.5, bayis_sheni_ezra: -28.5, bayis_shlishi: -15.5 }[era];
    for (const [px, pz] of [layout.stationAmos, layout.autoWalkVia.at(-1)]) {
      const { id, level } = kedushahZoneAt(era, px, pz);
      assert.ok(level <= 7 && !walk.blocked(px, pz, y), `${era}: the Bikkurim end at ${show([px, pz])} in ${id}`);
      if (west !== undefined) assert.ok(px >= west && pz > 16, `${era}: ${show([px, pz])} is not south of the altar`);
    }
    // The view of the story is where a visitor in VR stands, and the map names its zone.
    const [vx, , vz] = layout.storyCamera.pos;
    const seenFrom = kedushahZoneAt(era, vx, vz);
    assert.ok(seenFrom.level <= 7, `${era}: the Yisrael sees the Bikkurim from ${show([vx, vz])} in ${seenFrom.id}`);
  }
  pass('Bikkurim: the Kohen and the farmer stand south of the south-western corner');

  // The change of the Lechem HaPanim. Menachos 11:7.
  for (const era of ERAS) {
    const { walk } = grounds.get(era);
    const places = lechemPlaces(era);
    const [tableX, tableZ] = TENTS.has(era) ? [ERA_LAYOUT.mishkan.vesselsX, ERA_LAYOUT.mishkan.shulchanZ]
      : era === 'bayis_rishon' ? [ERA_LAYOUT.bayis_rishon.vesselsX, ERA_LAYOUT.bayis_rishon.shulchanZ] : [SHULCHAN.position[0], SHULCHAN.position[2]];
    assert.equal(places.length, 8, `${era}: eight Kohanim`);
    const floor = walk.stand(tableX, era === 'bayis_rishon' ? 0 : tableZ + 1.6)[1];
    for (const task of ['bring', 'remove']) {
      const four = places.filter((p) => p.task === task);
      assert.deepEqual(four.map((p) => p.holds).sort(), ['bazich', 'bazich', 'loaves', 'loaves'], `${era}: two with the loaves and two with the Bazichim ${task}`);
      for (const { at: [x, z], yaw } of four) {
        assert.ok(task === 'bring' ? z < tableZ : z > tableZ, `${era}: those who ${task} stand in the ${task === 'bring' ? 'north' : 'south'}`);
        assert.ok(Math.sign(Math.cos(yaw)) === (task === 'bring' ? 1 : -1), `${era}: they face the table`);
        assert.ok(!walk.blocked(x, z, floor) && Math.abs(x - tableX) < 3.2, `${era}: no room for a Kohen at ${show([x, z])}`);
        assert.equal(kedushahZoneAt(era, x, z).level, 9, `${era}: the table is in the Heichal`);
        // Nothing is between him and the bread: in the House of Shlomo ten more tables stand in rows on both sides of this one.
        const others = era === 'bayis_rishon' ? ERA_LAYOUT.bayis_rishon.shulchanRowsZ : [];
        assert.ok(Math.abs(z - tableZ) < 2 && others.every((row) => (row - z) * (row - tableZ) > 0), `${era}: he who stands at ${show([x, z])} reaches the table of Moshe`);
      }
    }
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 0.95, `${era}: two Kohanim stand in one place`);
  }
  pass('Lechem HaPanim: four bring from the north and four take away from the south, two and two');

  for (const era of ERAS) {
    assert.equal(lyreStrings('kinnor', era), era === 'bayis_shlishi' ? 8 : 7, `${era}: strings of the Kinnor. Arachin 13b`);
    assert.equal(lyreStrings('nevel', era), 10, `${era}: strings of the Nevel. Tehillim 33:2`);
  }

  // The Second Temple bystander who is said to be in Ezras Kohanim is there.
  let named = 0;
  for (const id of Object.keys(PLAYTHROUGHS)) for (const era of data.PLAYTHROUGH_META[id].availableEras) for (const b of data.getJourneyBystanders(id, era)) {
    const { id: zone, level } = kedushahZoneAt(era, ...b.posAmos);
    if (b.role.en === 'Ezras Kohanim') { named++; assert.equal(level, 7, `${id}/${era}: ${b.id} is in ${zone}`); }
    if (!['kohen', 'levi'].includes(b.kind)) assert.ok(level < 7 || (['tablet', 'shofar_chest', 'mikveh_pool'].includes(b.kind)) || TENTS.has(era), `${id}/${era}: ${b.id} is in ${zone}`);
  }
  assert.ok(named >= 2);

  // The real scenes: what is shown agrees with the plans, and everything that is made is freed again.
  const alive = new Set();
  let made = 0;
  const world = createPlaythroughWorld();
  const seen = new Set();
  const note = () => world.group.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); alive.add(o.geometry); made++; o.geometry.addEventListener('dispose', () => alive.delete(o.geometry)); }
  });
  const sync = (specId, era, stepIdx) => {
    world.sync({ specId, era, stepIdx, props: new Set(), completed: false }, grounds.get(era).standAt);
    note();
  };
  const count = (test) => { let n = 0; world.group.traverse((o) => { if (test(o)) n++; }); return n; };
  const screenStep = data.STEP_INTERACTIONS.yom_kippur_kohen_gadol.findIndex((s) => s.actorKind === 'yk_lavan_screen');
  assert.ok(screenStep >= 0);
  const screens = new Set();
  for (let i = 0; i < 4; i++) {
    sync('yom_kippur_kohen_gadol', 'bayis_sheni', screenStep);
    world.group.traverse((o) => { if (o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 1.8 && o.geometry.parameters.height === 2.02) screens.add(o.geometry); });
    assert.equal(count((o) => o.name.startsWith('roamer ')), 0, 'nobody walks about beside the linen screen');
    world.clear();
  }
  assert.equal(screens.size, 1, `the linen screen is made once, and not ${screens.size} times`);
  const table = data.STEP_INTERACTIONS.shabbos_watch_lechem.findIndex((s) => s.actorKind === 'lechem_kohanim');
  for (const era of ['bayis_sheni', 'bayis_shlishi']) {
    sync('shabbos_watch_lechem', era, table);
    assert.equal(count((o) => o.name.startsWith('lechem ')), 8, `${era}: eight Kohanim are shown at the table`);
  }
  sync('levi_duchan_watch', 'bayis_sheni', 0);
  assert.equal(data.STEP_INTERACTIONS.levi_duchan_watch[0].actorKind, 'gate_watch_officer', 'the officer of the night is the Ish Har HaBayis, and not a Kohen. Middos 1:2');
  for (const era of data.PLAYTHROUGH_META.levi_duchan_watch.availableEras) {
    const { en, he } = resolvePlaythroughStep('levi_duchan_watch', PLAYTHROUGHS.levi_duchan_watch.steps[0].id, era).interaction.actorName;
    const later = !TENTS.has(era) && era !== 'bayis_rishon';
    assert.ok(/Har HaBayis/.test(en) === later && /הר הבית/.test(he) === later, `${era}: the officer of the night is called ${en} / ${he}`);
  }
  for (const { id, era, k } of withRoamers.filter((_, i) => i % 23 === 0)) {
    sync(id, era, k);
    const shown = [];
    world.group.traverse((o) => { if (o.name.startsWith('roamer ')) shown.push(o); });
    assert.ok(shown.length > 0, `${id}/${era}/${k}: the planned people are shown`);
    for (let t = 0; t < 40; t += 2.5) {
      world.update(t, 2.5, { walking: false, perspective: 'first_person', feetAmos: [0, 0, 0], yaw: 0, speed: 0, stridePhase: 0 }, grounds.get(era).standAt);
      for (const o of shown) {
        const [x, z] = [o.position.x / AMAH, o.position.z / AMAH];
        const { id: zone, level } = kedushahZoneAt(era, x, z);
        assert.ok(level < (o.name === 'roamer kohen' ? 8 : 7), `${id}/${era}/${k}: ${o.name} is in ${zone} at ${show([x, z])}`);
      }
    }
  }
  world.dispose();
  const left = [...alive].filter((g) => !g.userData.shared && g.name !== 'shared');
  const screensLeft = [...screens].filter((g) => alive.has(g));
  assert.equal(screensLeft.length, 0, 'the linen screen is freed with the scene');
  pass(`playthrough scenes: ${made} geometries were made; the linen screen is one of the pool and is freed (${left.length} belong to the shared figures)`);
}

// ---------------------------------------------------------------------------
// The single Korbanos: what is done, where, and by whom
// ---------------------------------------------------------------------------

/** The eastern and western faces of the altar, from its size and its place (Middos 3:1; Melachim II 16; Shemos 27:1). */
const ALTAR_X = {
  mishkan: [-61.5, -56.5], shiloh: [-61.5, -56.5], givon: [-61.5, -56.5], bayis_rishon: [-27, 1],
  bayis_sheni_ezra: [-29, 3], bayis_sheni: [-29, 3], bayis_shlishi: [-16, 16],
};

/** The scenes paint a few small textures when they are built. No test looks at them, so a canvas that keeps nothing is enough. */
function blankCanvas() {
  const context = new Proxy({}, {
    get: (own, name) => own[name] ?? ({
      getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) }),
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      measureText: () => ({ width: 10 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }[name] ?? (() => undefined)),
    set: (own, name, value) => { own[name] = value; return true; },
  });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => context }) };
}

const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);

/** Plain materials in place of the library of the renderer. */
function plainLibrary() {
  const made = new Map();
  return new Proxy({}, {
    get: (_, name) => {
      if (typeof name !== 'string') return undefined;
      if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() }));
      return made.get(name);
    },
  });
}

/** The real scenes, with plain materials. */
async function korbanScenes() {
  blankCanvas();
  const { buildAvodahSequences } = await load('builders/avodahSequences');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await load('data/sequences');
  const materials = plainLibrary();
  const kohanim = new THREE.Group();
  const gadol = new THREE.Group();
  gadol.name = 'gadol';
  const body = new THREE.Group();
  body.name = 'body';
  gadol.add(body);
  kohanim.add(gadol);
  const skin = new Proxy({ normalFromAlbedo: plain }, {
    get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined),
  });
  const scenes = buildAvodahSequences(materials, skin, { kohanim });
  const root = new THREE.Group();
  root.add(scenes.group, scenes.eraGroup);
  const stages = INDIVIDUAL_KORBAN_SEQUENCE_IDS.flatMap((sequenceId) => getSequenceForEra(sequenceId, 'bayis_shlishi').stages
    .map(({ id }, stageIndex) => ({ sequenceId, stageIndex, id })));
  const open = ({ sequenceId, stageIndex }, era, realism) => {
    const { sceneState } = getSequenceForEra(sequenceId, era).stages[stageIndex];
    scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...sceneState, active: true, sequenceId, stageIndex, realism }, era);
    const stage = [];
    root.traverse((o) => { if (o.name === 'Seder HaKorbanos') stage.push(o); });
    assert.ok(stage.length === 1 && stage[0].visible, `${era}/${sequenceId}/${stageIndex}: the scene is shown`);
    return stage[0];
  };
  return { scenes, stages, open };
}

/** Everything that is drawn below `root`. */
const drawn = (root) => {
  const list = [];
  root.traverseVisible((o) => list.push(o));
  return list;
};
const isPerson = (o) => o.isGroup && (/^(kohen|owner|elder)$/.test(o.name) || /:walker$/.test(o.name));
const placeOf = (o) => {
  const p = new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  return p.setFromMatrixPosition(o.matrixWorld).divideScalar(AMAH);
};
/** The way a man faces, as a unit vector on the ground. */
const facingOf = (o) => {
  const d = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
  return d.setY(0).normalize();
};
/** All points of the meshes below `root` that are drawn, in metres in the world. */
const pointsOf = (root) => {
  const list = [];
  root.updateWorldMatrix(true, true);
  root.traverseVisible((o) => {
    const at = o.isMesh && o.geometry.getAttribute('position');
    if (!at || o.isInstancedMesh) return;
    for (let i = 0; i < at.count; i++) list.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld));
  });
  return list;
};

// ---------------------------------------------------------------------------
// The animals of the Semichah: how their necks bend, and who frees them
// ---------------------------------------------------------------------------

async function beasts() {
  blankCanvas();
  const { buildBeastGeometryForBake } = await load('builders/avodahSequences');
  const { buildKorbanosStage, turnHeadWest } = await load('builders/korbanosStage');

  // A bend that is too sharp for the thickness of the neck folds the hide over itself, and its normals point inward there. A small tetrahedron
  // at each point of the beast keeps the sign of its volume only where the bend does not fold.
  const tiny = 1e-5;
  for (const kind of ['bull', 'lamb']) {
    const straight = buildBeastGeometryForBake(kind);
    for (const [part, geometry] of Object.entries(straight)) {
      const at = geometry.getAttribute('position');
      const probes = new Float64Array(at.count * 12);
      for (let i = 0; i < at.count; i++) {
        for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) probes[i * 12 + k * 3 + c] = at.getComponent(i, c) + (k === c + 1 ? tiny : 0);
      }
      const probe = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(probes, 3));
      const root = new THREE.Group().add(new THREE.Mesh(probe));
      if (kind === 'lamb') root.scale.x = -1; // The lamb of the Semichah is mirrored.
      const [bent] = turnHeadWest(new THREE.Group().add(root), root, kind);
      const q = bent.getAttribute('position');
      const corner = (i) => new THREE.Vector3().fromBufferAttribute(q, i);
      let least = Infinity;
      for (let i = 0; i < q.count; i += 4) {
        const [o, a, b, c] = [0, 1, 2, 3].map((k) => corner(i + k));
        least = Math.min(least, a.sub(o).cross(b.sub(o)).dot(c.sub(o)) / tiny ** 3);
      }
      assert.ok(least > 0, `${kind}: the bend of the neck folds the ${part} (${least.toFixed(2)} of its volume is left)`);
      console.log(`        ${kind}, ${part}: at least ${least.toFixed(2)} of the volume is left inside the bend`);
      geometry.dispose();
    }
  }
  pass('beasts: the necks bend to the west without a fold');

  // The detailed sculpt on an animal shares its geometry with the asset library. The caller takes it back in `onClear`, so the stage must call
  // that before it frees what is below the animals.
  const events = [];
  const watched = (name) => {
    const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    geometry.addEventListener('dispose', () => events.push(name));
    return geometry;
  };
  const library = watched('library');
  const lent = [];
  const animal = () => {
    const root = new THREE.Group().add(new THREE.Mesh(watched('own')));
    const sculpt = new THREE.Mesh(library);
    root.add(sculpt);
    lent.push(sculpt);
    return root;
  };
  const stage = buildKorbanosStage(plainLibrary(), {
    bull: animal, lamb: animal,
    onClear: () => { events.push('onClear'); for (const sculpt of lent) sculpt.removeFromParent(); lent.length = 0; },
  });
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await load('data/sequences');
  const open = (id, era) => {
    for (const sequenceId of INDIVIDUAL_KORBAN_SEQUENCE_IDS) {
      const { stages } = getSequenceForEra(sequenceId, era);
      const stageIndex = stages.findIndex((s) => s.id === id);
      if (stageIndex >= 0) stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era, 'realistic');
    }
  };
  const freed = (what, animals) => {
    assert.equal(events[0], 'onClear', `${what}: the caller takes back its sculpts before anything is freed (${events.join(', ')})`);
    assert.deepEqual(events.slice(1), Array(animals).fill('own'), `${what}: each animal is freed once, and the library keeps its geometry`);
    events.length = 0;
  };
  open('olah_1_semichah', 'bayis_shlishi');
  open('asham_1_shechitah', 'bayis_shlishi');
  assert.equal(lent.length, 2, 'the bull and the ram are shown');
  events.length = 0;
  open('olah_1_semichah', 'bayis_sheni');
  freed('another era', 2);
  stage.dispose();
  freed('the end', 1);
  library.dispose();
  pass('beasts: the stage gives back the sculpts of the library before it frees its animals');
}

async function korbanos() {
  const { scenes, stages, open } = await korbanScenes();
  const grounds = new Map(ERAS.map((era) => { const walk = new WalkGround(); walk.setEra(era); return [era, walk]; }));
  const single = (id) => { const s = stages.find((stage) => stage.id === id); assert.ok(s, `the stage ${id}`); return s; };
  assert.equal(stages.length, 28, 'the ten sequences have 28 stages');

  // 1. In every stage, era and view: who stands where, over a whole round of the movement.
  let measured = 0;
  for (const era of ERAS) {
    const walk = grounds.get(era);
    const [west, east] = ALTAR_X[era];
    for (const stage of stages) {
      for (const realism of ['classroom', 'realistic']) {
        const korban = open(stage, era, realism);
        const moving = drawn(korban).some((o) => /:walker$/.test(o.name));
        for (let t = 0; t < (moving ? 22 : 9); t += moving ? 0.55 : 3) {
          scenes.update(t);
          const people = drawn(korban).filter(isPerson).map((o) => ({ name: o.name, at: placeOf(o) }));
          for (const { name, at } of people) {
            measured++;
            const { id, level } = kedushahZoneAt(era, at.x, at.z);
            const where = `${era}/${stage.id}/${realism} at ${t.toFixed(1)} s: ${name} ${show([at.x, at.y, at.z])} in ${id}`;
            // The owner comes into the court of the Kohanim for the Semichah, the slaughter and the Tenufah (Keilim 1:8), and no further.
            if (name === 'owner' || name === 'elder') assert.equal(level, 7, `The owner is not in Ezras Kohanim: ${where}`);
            else assert.ok(level <= 8 || stage.id === 'pnimis_2_heichal', `A Kohen is in the House without its Avodah: ${where}`);
            // Nobody walks or stands in the air: he is on the floor, or on the altar and its ramps.
            const floor = walk.floor(at.x, at.z, at.y + 0.4);
            if (at.y - floor > 0.35) {
              const onTop = at.x >= west - 0.6 && at.x <= east + 0.6 && Math.abs(at.z) <= (east - west) / 2 + 0.6;
              assert.ok(onTop, `A man is ${(at.y - floor).toFixed(2)} amos above the ground: ${where}`);
            }
          }
          for (let i = 0; i < people.length; i++) for (let j = 0; j < i; j++) {
            const apart = people[i].at.distanceTo(people[j].at) * AMAH;
            assert.ok(apart > 0.44, `${era}/${stage.id}/${realism} at ${t.toFixed(1)} s: two men stand in one place (${apart.toFixed(2)} m): ${people[i].name} ${show(people[i].at.toArray())}, ${people[j].name} ${show(people[j].at.toArray())}`);
          }
        }
      }
    }
  }
  pass(`korbanos: ${measured} places of the men of 28 stages in 7 eras and both views: in their courts, on the ground or the altar, and apart`);

  for (const era of ERAS) {
    const [west, east] = ALTAR_X[era];
    const people = (korban, name) => drawn(korban).filter((o) => o.isGroup && o.name === name);
    const animal = (korban, name) => {
      const found = drawn(korban).filter((o) => o.name === name);
      assert.equal(found.length, 1, `${era}: one ${name}`);
      return found[0];
    };

    // 2. The Semichah: the face of the beast to the west, and the owner east of its head with his face to the west (Yoma 36a).
    for (const [id, name, bull, place] of [
      ['olah_1_semichah', 'korban_olah', true, 'north'], ['chatas_1_shechitah', 'korban_nekevah', false, 'north'],
      ['pnimis_1_shechitah', 'korban_olah', true, 'north'], ['asham_1_shechitah', 'korban_asham_ayil', false, 'north'],
      ['shelamim_1_shechitah', 'korban_nekevah', false, 'east'], ['todah_1_shechitah', 'korban_nekevah', false, 'east'],
    ]) {
      const korban = open(single(id), era, 'realistic');
      scenes.update(0);
      const text = `${era}/${id}`;
      const beast = animal(korban, name);
      const sort = drawn(beast).map((o) => o.name).join(' ');
      assert.equal(/korban_olah_bull/.test(sort), bull, `${text}: a bull is brought only where the Torah asks for one`);
      const spot = placeOf(beast);
      if (place === 'north') assert.ok(spot.z < 0 && spot.x > west - 3 && spot.x < east + 3, `${text}: Kodshei Kodashim are slaughtered in the north`);
      else assert.ok(spot.x > east, `${text}: the place east of the altar`);
      const points = pointsOf(beast);
      const spine = spot.x * AMAH;
      const top = Math.max(...points.map((p) => p.y)) - spot.y * AMAH;
      // The head is the high part before the shoulder (the body looks south). Of a beast that looks straight ahead the middle of it is on the
      // spine, and as much of it is on one side as on the other. A horn may still stand out to the east when the face is to the west.
      const head = points.filter((p) => p.y > spot.y * AMAH + top * 0.55 && p.z > spot.z * AMAH + top * 0.24);
      const [westmost, eastmost] = [Math.min(...head.map((p) => p.x)), Math.max(...head.map((p) => p.x))];
      const middle = spine - head.reduce((sum, p) => sum + p.x, 0) / head.length;
      assert.ok(middle > 0.12 * top && spine - westmost > 1.4 * (eastmost - spine), `${text}: the face looks west (its middle is ${middle.toFixed(2)} m west of the spine; ${(spine - westmost).toFixed(2)} m to the west, ${(eastmost - spine).toFixed(2)} m to the east)`);
      const owners = people(korban, id === 'pnimis_1_shechitah' ? 'elder' : 'owner');
      assert.equal(owners.length, id === 'pnimis_1_shechitah' ? 3 : 1, `${text}: who leans`);
      const owner = owners[0];
      const at = placeOf(owner).multiplyScalar(AMAH);
      const crown = head.filter((p) => p.y > spot.y * AMAH + top * 0.78);
      const sampled = crown.filter((_, i) => i % 6 === 0); // The sculpted head has thousands of points a few millimetres apart.
      const crownX = crown.reduce((sum, p) => sum + p.x, 0) / crown.length;
      assert.ok(at.x > crownX + 0.25, `${text}: he stands east of the head`);
      assert.ok(facingOf(owner).x < -0.98, `${text}: his face is to the west`);
      // Both hands on the head: on his right and on his left a point of his is on the crown.
      const body = pointsOf(owner);
      for (const [side, sign] of [['right', -1], ['left', 1]]) {
        const reach = Math.min(...body.filter((p) => Math.sign(p.z - at.z) === sign && p.x < at.x - 0.3)
          .map((p) => Math.min(...sampled.map((q) => q.distanceTo(p)))));
        assert.ok(reach < 0.09, `${text}: his ${side} hand is on the head (${reach.toFixed(2)} m away)`);
      }
    }

    // 3. The Tenufah: in the east, with the hands of the Kohen under the hands of the owner (Menachos 5:6, 61b).
    for (const [id, bread] of [['shelamim_3_tenufah_eating', 0], ['todah_3_loaves_feast', 4]]) {
      const korban = open(single(id), era, 'realistic');
      for (let t = 0; t < 9; t += 0.75) {
        scenes.update(t);
        const hand = (who) => drawn(korban).filter((o) => o.name === `tenufah:${who}:hand`).map((o) => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); }).sort((a, b) => a.x - b.x);
        const [owner, kohen] = [hand('owner'), hand('kohen')];
        assert.ok(owner.length === 2 && kohen.length === 2, `${era}/${id}: four hands`);
        for (let i = 0; i < 2; i++) {
          assert.ok(owner[i].y - kohen[i].y > 0.03 && owner[i].y - kohen[i].y < 0.08, `${era}/${id}: the hand of the Kohen is under the hand of the owner`);
          assert.ok(Math.hypot(owner[i].x - kohen[i].x, owner[i].z - kohen[i].z) < 0.06, `${era}/${id}: at the same end of the tray`);
        }
      }
      for (const who of [...people(korban, 'owner'), ...people(korban, 'kohen')]) assert.ok(placeOf(who).x > east, `${era}/${id}: the Tenufah is east of the altar`);
      const kinds = new Set(drawn(korban).filter((o) => o.isMesh && o.name === 'tenufah').map((o) => o.material.name));
      const loaves = ['challos', 'matzah rekikin', 'revuchah', 'lechem chametz'].filter((name) => kinds.has(name)).length;
      assert.equal(loaves, bread, `${era}/${id}: one loaf of each kind is waved with the parts of the Todah, and none with the Shelamim`);
    }

    // 4. The forty loaves of the Todah: ten of each kind, of which one of each is for the Kohen (Menachos 7:1-2).
    for (const id of ['todah_1_shechitah', 'todah_3_loaves_feast']) {
      const korban = open(single(id), era, 'classroom');
      const counts = drawn(korban).map((o) => o.userData.loaves).filter(Boolean);
      assert.equal(counts.length, 1, `${era}/${id}: the loaves are there`);
      const { baskets, apart } = counts[0];
      for (const kind of ['challos', 'rekikin', 'revuchah', 'chametz']) {
        assert.equal(baskets[kind], 9, `${era}/${id}: nine ${kind} in the basket`);
        assert.equal(apart[kind], 1, `${era}/${id}: one of the ${kind} apart`);
      }
      assert.equal([...Object.values(baskets), ...Object.values(apart)].reduce((a, b) => a + b, 0), 40, `${era}/${id}: forty loaves`);
    }

    // 5. The slaughter of Shelamim and Todah is not the Tenufah, and the eating of Chatas and Asham is not the burning of limbs.
    for (const id of ['shelamim_1_shechitah', 'todah_1_shechitah']) {
      assert.equal(drawn(open(single(id), era, 'classroom')).filter((o) => o.name.startsWith('tenufah')).length, 0, `${era}/${id}: nothing is waved before the slaughter`);
    }
    for (const id of ['chatas_3_eating', 'asham_3_eating']) {
      for (const realism of ['classroom', 'realistic']) {
        const korban = open(single(id), era, realism);
        assert.equal(drawn(korban).filter((o) => /:walker$|tossed|korban_/.test(o.name)).length, 0, `${era}/${id}: no limb is carried to the fire`);
        assert.equal(people(korban, 'owner').length, 0, `${era}/${id}: only Kohanim eat of it`);
        const eaters = people(korban, 'kohen');
        assert.ok(eaters.length >= 3, `${era}/${id}: Kohanim eat together`);
        for (const man of eaters) {
          const at = placeOf(man);
          assert.equal(kedushahZoneAt(era, at.x, at.z).level, 7, `${era}/${id}: it is eaten in the Azarah`);
        }
      }
    }
    for (const realism of ['classroom', 'realistic']) {
      const korban = open(single('pnimis_3_burning'), era, realism);
      const kohen = people(korban, 'kohen');
      assert.equal(kohen.length, 1, `${era}/pnimis_3_burning: one Kohen pours the rest`);
      const at = placeOf(kohen[0]);
      assert.ok(at.x < west && at.x > west - 4 && Math.abs(at.z) < 4 && facingOf(kohen[0]).x > 0.9, `${era}/pnimis_3_burning: at the western Yesod, with his face to it`);
      assert.equal(drawn(korban).filter((o) => /zerikah/.test(o.name)).length, 0, `${era}/pnimis_3_burning: no blood is thrown at the corners`);
    }

    // 6. The Minchah: the Kometz is in the right hand, and no Levonah is near it (Menachos 1:2; Zevachim 2:1).
    const minchah = open(single('menachos_2_hagashah_kemitzah'), era, 'realistic');
    const grip = drawn(minchah).filter((o) => o.name === 'menachos:kometz' || o.name === 'menachos:gripR').length;
    assert.ok(grip >= 1, `${era}: the hand of the Kemitzah`);
    let taken = 0;
    for (let t = 0; t < 9; t += 0.3) {
      scenes.update(t);
      const kometz = drawn(minchah).find((o) => o.name === 'menachos:kometz');
      if (!kometz) continue;
      taken++;
      assert.equal(kometz.parent.name, 'menachos:gripR', `${era}: the Kometz is in the right hand`);
      const man = kometz.parent.parent;
      const mine = man.worldToLocal(kometz.getWorldPosition(new THREE.Vector3()));
      const pan = drawn(minchah).find((o) => o.name === 'menachos:gripL');
      assert.ok(mine.x < man.worldToLocal(pan.getWorldPosition(new THREE.Vector3())).x, `${era}: the right hand is on his right`);
      const flour = pointsOf(kometz);
      const grains = pointsOf(drawn(minchah).find((o) => o.name === 'menachos:levonah'));
      const gap = Math.min(...grains.map((g) => Math.min(...flour.map((p) => p.distanceTo(g)))));
      assert.ok(gap > 0.03, `${era}: a grain of Levonah is ${gap.toFixed(3)} m from the Kometz`);
    }
    assert.ok(taken > 5, `${era}: the Kometz is seen`);

    // 7. The Melikah is done with one hand (Zevachim 64b): the left hand is not at the bird. The hand and the bird are not inside the wall,
    // which is where the marks of the blood are.
    for (const id of ['olas_haof_1_melikah', 'chatas_haof_1_melikah']) {
      const korban = open(single(id), era, 'realistic');
      const marks = drawn(korban).filter((o) => o.isMesh && /splat/.test(o.material.name)).flatMap(pointsOf);
      const wall = Math.max(...marks.map((p) => p.x));
      for (const man of people(korban, 'kohen')) {
        const inHisFrame = (p) => man.worldToLocal(p.clone());
        const raised = pointsOf(man).filter((p) => { const mine = inHisFrame(p); return mine.y > 1.1 && mine.y < 1.46 && mine.z > 0.26; });
        assert.ok(raised.length > 0, `${era}/${id}: the bird in his hand`);
        // His left hand hangs at his side: bare skin between the knee and the belt, on his left.
        const skin = drawn(man).filter((o) => o.isMesh && /skin/.test(o.material.name)).flatMap(pointsOf).map(inHisFrame);
        const [left, right] = [1, -1].map((side) => skin.some((p) => p.y > 0.55 && p.y < 1 && p.x * side > 0.12));
        assert.ok(left && !right, `${era}/${id}: only the right hand holds the bird`);
        const at = placeOf(man);
        if (at.x > (west + east) / 2) assert.ok(Math.min(...raised.map((p) => p.x)) > wall - 0.03 || at.x * AMAH - wall > 0.6, `${era}/${id}: the bird is outside the wall of the altar`);
      }
    }
  }
  pass('korbanos: Semichah from the east with the face to the west; Tenufah in the east over the hands of the Kohen; 40 loaves; the meat eaten in the Azarah');
  pass('korbanos: the Kometz in the right hand and the Levonah apart; Melikah with one hand; the rest of the inner blood at the western Yesod');
  scenes.dispose();
}

/** What belongs only to the later House, or to a place of eating of another time. */
const LATER_HOUSE = {
  en: /marble|iron|hooks?\b|red line|sikra|sovev|kidron|mitbachayim|bayis sheni|second (house|temple)|\brings?\b|two holes|drain hole|channel/i,
  he: /(?<![א-ת])[ובהלמש]?שיש(?![א-ת])|אונקל|ברזל|(?<![א-ת])[ובהלמש]*חוט(?![א-ת])|סובב|קדרון|מטבחיים|בית שני|הבית השני|הבית המאוחר|טבעות|נקבים|אמת המים/,
};
const LATER_THAN_THE_TENTS = {
  en: /jerusalem|yerushalayim|azarah|heichal|devir|temple|beis hadeshen|great pyre|shlomo/i,
  he: /ירושלים|עזרה|היכל|דביר|בית הדשן|שלמה/,
};
/** Where Kodashim Kalim are eaten: Zevachim 14:4 (the desert), 14:6 (Shiloh), 14:7 (Nov and Givon), 14:8 (Jerusalem). */
const EATEN = {
  mishkan: [/in the camp of Israel/, /בכל מחנה ישראל/, /14:4/, /יד, ד/],
  shiloh: [/within sight of Shiloh/, /הרואה את שילה/, /14:6/, /יד, ו/],
  givon: [/in any town of Israel/, /בכל ערי ישראל/, /14:7/, /יד, ז/],
  bayis_rishon: [/Jerusalem/, /ירושלים/, /./, /./],
  bayis_sheni_ezra: [/Jerusalem/, /ירושלים/, /./, /./],
  bayis_sheni: [/Jerusalem/, /ירושלים/, /./, /./],
  bayis_shlishi: [/Jerusalem/, /ירושלים/, /./, /./],
};

/** The words of `korbanos.ts`: each era reads only of its own altar, court and place of eating, in English and in pure Hebrew. */
async function texts() {
  const korbanos = await load('data/korbanos');
  const { INDIVIDUAL_KORBAN_SEQUENCE_IDS: ids } = await load('data/sequences');
  const { TEMPLE_ERA_MAP } = await load('data/eras');
  const wordsOf = (o) => [o.title, o.subtitle, o.overview, o.narration, ...(o.citations ?? []).flatMap((c) => [c.work, c.ref, c.note])].filter(Boolean);
  let read = 0;
  for (const era of ERAS) {
    const tent = ['mishkan', 'shiloh', 'givon'].includes(era);
    const earlier = tent || era === 'bayis_rishon';
    const sequences = [korbanos.getKorbanosSequenceForEra(era), ...ids.map((id) => korbanos.getIndividualKorbanSequenceForEra(id, era))];
    for (const sequence of sequences) {
      for (const [where, item] of [[`${era}/${sequence.id}`, sequence], ...sequence.stages.map((stage) => [`${era}/${sequence.id}/${stage.id}`, stage])]) {
        for (const lang of ['en', 'he']) {
          for (const text of wordsOf(item[lang])) {
            read++;
            assert.ok(text.trim() && !/undefined|\[object|\$\{/.test(text), `${where}.${lang}: a whole text: ${text}`);
            if (lang === 'he') assert.doesNotMatch(text, /[A-Za-z]/, `${where}.he: pure Hebrew`);
            else assert.doesNotMatch(text, /[\u0590-\u05ff]/, `${where}.en: English`);
            assert.doesNotMatch(text, /sefaria|septuagint|ספריא/i, where);
            // The name of the era itself is no claim about the altar.
            const own = text.replace(TEMPLE_ERA_MAP[era][lang].name, '');
            if (earlier) assert.doesNotMatch(own, LATER_HOUSE[lang], `${where}.${lang} speaks of the later House: ${own}`);
            if (tent) assert.doesNotMatch(own, LATER_THAN_THE_TENTS[lang], `${where}.${lang} speaks of a later time: ${own}`);
          }
        }
        if (item.stages) continue;
        assert.ok(item.en.citations.length >= 2 && item.en.citations.length === item.he.citations.length, `${where}: two sources or more, the same number in both languages`);
      }
    }

    const single = (id) => sequences.flatMap((s) => s.stages).find((stage) => stage.id === id);
    const both = (id, en, he, what) => { assert.match(single(id).en.narration, en, `${era}/${id}: ${what}`); assert.match(single(id).he.narration, he, `${era}/${id}: ${what}`); };
    const [en, he, ref, refHe] = EATEN[era];
    for (const id of ['shelamim_3_tenufah_eating', 'todah_3_loaves_feast', 'bechor_2_pouring_eating']) {
      both(id, en, he, 'Kodashim Kalim are eaten in the place of this time');
      assert.ok(single(id).en.citations.some((c) => ref.test(c.ref)) && single(id).he.citations.some((c) => refHe.test(c.ref)), `${era}/${id}: the source of that place`);
    }
    // Kodshei Kodashim are eaten within the curtains in every era, by male Kohanim (Zevachim 5:3, 5:5, 14:4-8).
    for (const id of ['chatas_3_eating', 'asham_3_eating']) both(id, /male Kohanim|Kohanim eat/i, /זכרי כהונה/, 'eaten by male Kohanim');
    // The grating of the altar of Moshe divides the upper from the lower blood (Shmos 27:5; Zevachim 53a).
    if (tent) for (const id of ['olah_2_zerikah', 'chatas_2_karnos', 'asham_2_zerikah', 'shelamim_2_zerikah', 'todah_2_zerikah', 'olas_haof_1_melikah', 'chatas_haof_1_melikah', 'korban_olah_zerikah', 'korban_haof']) {
      both(id, /grating/, /מכבר/, 'the grating divides the blood');
      assert.ok(single(id).en.citations.some((c) => /27:5/.test(c.work) && c.ref === '53a') && single(id).he.citations.some((c) => /כז, ה/.test(c.work)), `${era}/${id}: Shmos 27:5 and Zevachim 53a`);
    }
    // The bull for an error of the community (Menachos 9:7; Rambam, Ma'aseh HaKorbanos 3:10).
    both('pnimis_1_shechitah', /Rambam rules that only two offerings of the community.*Rabbi Shimon adds/s, /הרמב״ם פוסק שרק שני קרבנות ציבור.*רבי שמעון מוסיף/s, 'both opinions about the Semichah of the community');
    assert.ok(single('pnimis_1_shechitah').en.citations.some((c) => c.ref === '9:7') && single('pnimis_1_shechitah').en.citations.some((c) => c.ref === '3:10'), `${era}: the sources of the two opinions`);
    both('todah_3_loaves_feast', /four in all, is laid with the breast and the right thigh and waved/, /מונחת עם החזה ושוק הימין ומונפת/, 'the four loaves are waved');
  }

  // The notes of the two views stand under every era.
  for (const [kind, info] of Object.entries(korbanos.KORBAN_STAGE_INFO)) {
    for (const note of [info.realisticNote, info.classroomNote]) {
      for (const lang of ['en', 'he']) {
        assert.doesNotMatch(note[lang], LATER_HOUSE[lang], `The note of ${kind} is shown in every era`);
        assert.doesNotMatch(note[lang], LATER_THAN_THE_TENTS[lang], `The note of ${kind} is shown in every era`);
      }
      assert.doesNotMatch(note.he, /[A-Za-z]/, `The note of ${kind}: pure Hebrew`);
    }
  }
  pass(`texts: ${read} texts of the Korbanos in 7 eras: each speaks of its own altar, court and place of eating, with sources in English and pure Hebrew`);
}

const PARTS = { worshippers, daily, payis, wine, playthroughs, beasts, korbanos, texts };

const asked = process.argv.slice(2);
for (const name of asked) assert.ok(PARTS[name], `No part "${name}". The parts are ${Object.keys(PARTS).join(', ')}.`);
let failed = 0;
try {
  for (const [name, run] of Object.entries(PARTS)) {
    if (asked.length && !asked.includes(name)) continue;
    try { await run(); } catch (error) { failed++; console.error(`  FAIL  ${name}: ${error.message}\n${String(error.stack).split('\n').slice(1, 4).join('\n')}`); }
  }
} finally {
  await vite.close();
}
if (failed) { console.error(`${failed} part(s) failed`); process.exitCode = 1; } else console.log('KEDUSHAH AND KORBANOS CHECKS PASSED');

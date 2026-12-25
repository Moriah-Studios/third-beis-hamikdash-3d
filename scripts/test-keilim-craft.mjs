#!/usr/bin/env node
/**
 * Keilim 3D Studio craft check: builds every hero vessel without a browser, under each Shittah that changes its shape.
 *
 * For each build it checks the solids (finite corners, unit normals, faces that agree with their normals, no new flat triangles),
 * the triangle budget, the names of the parts, their measures, and that a click finds each part in view. It reads the names cut in
 * the stones of the Choshen and the Ephod off a canvas that only notes what is drawn, and looks at single threads of the dyed cloth.
 * It then switches between the vessels and closes the studio, and checks that everything that reached the scene was freed.
 *
 * Usage: node scripts/test-keilim-craft.mjs [--report]
 */
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';

const REPORT = process.argv.includes('--report');
const vite = await createServer({
  root: resolve(import.meta.dirname, '..'), configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
});

const PARTS = {
  aron_habris: 'outer_gold acacia_core inner_gold poles luchos sefer_torah kapores cheruvim tzintzenes_haman mateh_aharon shemen_hamishchah_flask argaz_plishtim',
};
const has = (sizes, count) => [...sizes.values()].includes(count);
const poles = (length) => ({ name, size }) => check(close(size('poles', 0), length) || close(size('poles', 2), length), `${name}: the poles are not ${length} amos long`);
/** Two sizes of hanging pieces around the hem: their number, and that no two neighbours touch. */
const hem = (pairs, inside) => ({ name, roots }) => {
  const sets = [];
  roots.meil.traverse((node) => { if (node.isInstancedMesh) sets.push(node); });
  check(sets.length === 2 && sets.every((set) => set.count === pairs), `${name}: the hem has ${sets.map((set) => set.count).join(' and ')} pieces, not ${pairs} and ${pairs}`);
  const [m, p, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const hung = sets.flatMap((set, k) => {
    set.geometry.computeBoundingBox();
    const { min, max } = set.geometry.boundingBox;
    return Array.from({ length: set.count }, (_, i) => {
      set.getMatrixAt(i, m);
      p.setFromMatrixPosition(m); scale.setFromMatrixScale(m);
      return { k, x: p.x, z: p.z, turn: Math.atan2(p.x / 0.548, p.z / 0.385), half: (Math.max(max.x, -min.x) * scale.x) };
    });
  }).filter(({ k }) => !inside || k === 1).sort((a, b) => a.turn - b.turn);
  const tight = hung.filter((a, i) => { const b = hung[(i + 1) % hung.length]; return Math.hypot(a.x - b.x, a.z - b.z) < a.half + b.half; });
  check(!tight.length, `${name}: ${tight.length} pieces of the hem touch their neighbours`);
};

/** Two readings of the Choshen, independent of the two Avnei Shoham of the Ephod. */
const ON_CHOSHEN = {
  rambam_birth_order: 'ראובן שמעון לוי יהודה דן נפתלי גד אשר יששכר זבולן יוסף בנימין',
  midrash_leah_first: 'ראובן שמעון לוי יהודה יששכר זבולן דן נפתלי גד אשר יוסף בנימין',
};
const ENDING = { rambam_yah_bulging: 'שבטי יה', rashi_yeshurun_glow: 'שבטי ישורון' };
let mineralColors;
const ON_SHOHAM = [['ראובן', 'לוי', 'יששכר', 'נפתלי', 'גד', 'יהוסף'], ['שמעון', 'יהודה', 'זבולן', 'דן', 'אשר', 'בנימן']];

/** A page without a screen: its canvases note the letters and the colours, and its font arrives when the test says so. */
const canvases = [];
let fontArrives = [];
const page = {
  createElement(kind) {
    assert.equal(kind, 'canvas', 'only canvases are drawn on here');
    const canvas = { width: 0, height: 0, letters: [], boxes: [], rims: [], getContext: () => pen };
    const state = { fillStyle: '#000000', font: '10px x', wide: 1 };
    const fontSize = () => Number(/([\d.]+)px/.exec(state.font)[1]);
    const measureText = (text) => {
      const px = fontSize(), width = text.length * 0.55 * px;
      return {
        width, actualBoundingBoxLeft: width / 2, actualBoundingBoxRight: width / 2,
        actualBoundingBoxAscent: px * (text.includes('ל') ? 0.73 : 0.56), actualBoundingBoxDescent: /[ןק]/.test(text) ? px * 0.17 : 0,
      };
    };
    const own = {
      canvas,
      fillText: (text, x, y) => {
        const { width, actualBoundingBoxAscent, actualBoundingBoxDescent } = measureText(text);
        const edge = fontSize() * 0.025;
        canvas.letters.push({
          text, x: x * state.wide, y, ink: state.fillStyle, direction: state.direction, blur: state.shadowBlur, halo: state.shadowColor,
          halfWidth: (width / 2 + edge) * state.wide, top: y - actualBoundingBoxAscent - edge, bottom: y + actualBoundingBoxDescent + edge,
        });
      },
      strokeText: (text, x, y) => canvas.rims.push({ text, x: x * state.wide, y, ink: state.strokeStyle, width: state.lineWidth }),
      fillRect: (x, y, w, h) => canvas.boxes.push({ x, y, w, h, ink: state.fillStyle }),
      setTransform: (a) => { state.wide = a; },
      measureText,
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    };
    const pen = new Proxy(own, {
      get: (_, key) => own[key] ?? state[key] ?? (() => ({ addColorStop() {} })),
      set: (_, key, value) => { state[key] = value; return true; },
    });
    canvases.push(canvas);
    return canvas;
  },
  fonts: { load: () => new Promise((done) => { fontArrives.push(done); }) },
};
const onPage = (act) => {
  globalThis.document = page;
  try { return act(); } finally { delete globalThis.document; }
};

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const materialsOf = (root) => {
  const found = new Set();
  root.traverse((node) => { if (node.isMesh) found.add(node.material); });
  return [...found];
};

/** The names stand on the right stones, in order, the right way round, and can be read. */
const engraved = ({ name, roots, parts, options: { choshenTribeOrder, choshenUrimMode } }) => {
  const sheet = canvases.find(({ letters }) => letters.some(({ text }) => text === 'ראובן'));
  check(sheet, `${name}: no names are cut in the stones`);
  if (!sheet) return;
  // The shade, the light and the ink are laid on one after the other.
  const cut = sheet.letters.filter(({ ink }) => ink.startsWith('#'));
  const cells = sheet.boxes.slice(1);
  const inCell = ({ x, y, w, h }) => cut.filter((one) => one.x > x && one.x < x + w && one.y > y && one.y < y + h);
  check(cells.length === 14, `${name}: ${cells.length} stones are painted, not 14`);
  const read = cells.map((cell) => inCell(cell).sort((a, b) => a.y - b.y).map(({ text }) => text));
  const glow = choshenUrimMode === 'rashi_yeshurun_glow';
  const tribes = ON_CHOSHEN[choshenTribeOrder].split(' ');
  const expected = tribes.map((tribe) => [tribe]);
  expected[0].unshift('אברהם יצחק', 'ויעקב');
  expected[11].push(ENDING[choshenUrimMode]);
  assert.deepEqual(read.slice(0, 12), expected, `${name}: wrong inscription or stone order`);
  const alphabet = read.slice(0, 12).flat().join('').replaceAll('ם', 'מ').replaceAll('ן', 'נ');
  for (const letter of 'אבגדהוזחטיכלמנסעפצקרשת') check(alphabet.includes(letter), `${name}: missing ${letter}`);
  const colors = cells.map(({ ink }) => ink);
  mineralColors ??= colors;
  assert.deepEqual(colors, mineralColors, `${name}: a stone changed colour with its inscription`);
  const { detail, citation } = parts.find((part) => part.id === 'choshen');
  assert.deepEqual([...detail.he.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]), tribes, `${name}: wrong order on the Hebrew card`);
  check(detail.he.includes('אברהם יצחק ויעקב') && detail.he.includes(ENDING[choshenUrimMode]), `${name}: incomplete Hebrew inscription on the card`);
  check(detail.en.includes(glow ? 'Shivtei Yeshurun' : 'Shivtei Yah') && detail.en.includes(tribes[4] === 'דן' ? 'Sapir (Dan)' : 'Sapir (Yissachar)'), `${name}: English card disagrees with the stones`);
  check(citation.en.includes(tribes[4] === 'דן' ? 'Rashi on Shemos' : 'Shemos Rabbah 38:9') && citation.en.includes(glow ? 'Yoma 73b' : '10:11'), `${name}: wrong citations`);
  check(JSON.stringify(read.slice(12)) === JSON.stringify(ON_SHOHAM), `${name}: the Avnei Shoham read ${JSON.stringify(read.slice(12))}`);
  for (const list of read.slice(12)) check(list.join('').length === 25, `${name}: a Shoham stone has ${list.join('').length} letters, not 25 (Sotah 36a)`);
  check(cut.every(({ text, direction }) => direction === 'rtl' && /^[א-ת]+(?: [א-ת]+)*$/.test(text)), `${name}: an inscription is not Hebrew RTL`);
  cells.forEach((cell, i) => {
    const line = inCell(cell)[0];
    const rim = sheet.rims.find(({ x, y, width }) => x === line.x && y === line.y && width > 0);
    const [a, b] = [luminance(cell.ink), luminance(rim?.ink ?? line.ink)].sort((p, q) => q - p);
    check((a + 0.05) / (b + 0.05) >= 4.5, `${name}: ${read[i][0]} stands out by only ${((a + 0.05) / (b + 0.05)).toFixed(1)}:1`);
  });
  // Where the table of each stone lies in the world, by the cell that it takes its picture from.
  const tables = cells.map(() => ({ x: [], y: [], u: [], v: [] }));
  for (const part of ['choshen', 'ephod']) {
    roots[part].traverse((node) => {
      if (!node.isMesh || node.material.name !== 'Engraved stones') return;
      const { material, geometry: { index, attributes: { position, uv } } } = node;
      check(material.map && material.bumpMap && material.roughnessMap === material.bumpMap, `${name}: the stones of the ${part} lack a sheet`);
      const luminous = part === 'choshen' && glow;
      if (luminous) {
        const { emissiveMap: mask, emissiveIntensity, emissive } = material;
        assert.ok(mask?.isCanvasTexture && mask !== material.map && mask !== material.bumpMap, `${name}: missing dedicated letter mask`);
        assert.equal(mask.colorSpace, THREE.SRGBColorSpace);
        assert.equal(emissive.getHex(), 0xffffff);
        assert.ok(emissiveIntensity >= 0.75 && emissiveIntensity <= 1, `${name}: incorrect letter intensity`);
        const { boxes, letters } = mask.image;
        assert.deepEqual(boxes, [{ x: 0, y: 0, w: sheet.width, h: sheet.height, ink: '#000000' }], `${name}: glowing mineral background`);
        const strokes = ({ ink, blur, halo, ...line }) => line;
        assert.deepEqual(letters.map(strokes), cells.slice(0, 12).flatMap(inCell).map(strokes), `${name}: the glow must follow every Choshen inscription and no shoulder stones`);
        for (const { ink, text, blur, halo } of letters) {
          assert.ok(blur > 0 && halo && ink === '#ffe699', `${name}: missing golden halo on ${text}`);
          assert.ok((luminance(ink) * emissiveIntensity + 0.05) / (luminance(boxes[0].ink) + 0.05) > 10, `${name}: faint glow on ${text}`);
        }
      } else {
        check(!material.emissiveMap && material.emissive.getHex() === 0, `${name}: unexpected light on the ${part}`);
      }
      if (part === 'choshen') check(glow ? material.bumpScale > 0 : material.bumpScale < 0, `${name}: wrong direction of relief`);
      // The facets below the table sample just one spot in the stone's cell.
      const corners = new Set();
      for (let j = 0; j < index.count; j += 3) {
        const a = index.getX(j), b = index.getX(j + 1);
        if (uv.getX(a) === uv.getX(b) && uv.getY(a) === uv.getY(b)) continue;
        corners.add(a).add(b).add(index.getX(j + 2));
      }
      const p = new THREE.Vector3();
      for (const i of corners) {
        const [u, v] = [uv.getX(i) * sheet.width, (1 - uv.getY(i)) * sheet.height];
        const k = cells.findIndex(({ x, y, w, h }) => u > x && u < x + w && v > y && v < y + h);
        if (k < 0) continue;
        node.localToWorld(p.fromBufferAttribute(position, i));
        // The Shoham stones lie on the shoulders, so their letters run away from the viewer.
        tables[k].x.push(p.x); tables[k].y.push(k < 12 ? p.y : -p.z); tables[k].u.push(u); tables[k].v.push(v);
      }
    });
  }
  const middle = (list) => (Math.min(...list) + Math.max(...list)) / 2;
  const together = (a, b) => a.reduce((sum, v, i) => sum + (v - middle(a)) * (b[i] - middle(b)), 0) > 0;
  tables.forEach(({ x, y, u, v }, k) => {
    check(x.length === 8, `${name}: the table of ${read[k][0]} has ${x.length} corners in the scene`);
    check(together(x, u) && !together(y, v), `${name}: the name of ${read[k][0]} is mirrored or upside down`);
    // Fit the ink and bevel inside the actual eight-sided UV polygon, including the cropped corners.
    const angle = ([a, b]) => Math.atan2(b - middle(v), a - middle(u));
    const rim = u.map((a, i) => [a, v[i]]).sort((a, b) => angle(a) - angle(b));
    const lines = inCell(cells[k]).sort((a, b) => a.y - b.y);
    for (const [i, line] of lines.entries()) {
      check(close(line.x, middle(u)) && (!i || lines[i - 1].bottom < line.top), `${name}: ${line.text} off center or overlapping`);
      for (const a of [line.x - line.halfWidth, line.x + line.halfWidth]) for (const b of [line.top, line.bottom]) {
        check(rim.every(([p, q], j) => {
          const [r, s] = rim[(j + 1) % rim.length];
          return (r - p) * (b - q) > (s - q) * (a - p);
        }), `${name}: ${line.text} clips the stone at ${a}, ${b}`);
      }
    }
    if (k % 3 && k < 12) check(middle(tables[k - 1].x) > middle(x), `${name}: ${read[k][0]} is not to the left of ${read[k - 1][0]}`);
    if (k > 2 && k < 12) check(middle(tables[k - 3].y) > middle(y), `${name}: ${read[k][0]} is not below ${read[k - 3][0]}`);
  });
  // The Kohen looks along +Z, so his right shoulder is at -X.
  check(middle(tables[12].x) < 0 && middle(tables[13].x) > 0, `${name}: Reuven is not on the right shoulder`);
};

/** One thread of each dye, of gold and of linen. */
const THREADS = { argaman: [107, 30, 70], techeiles: [30, 90, 140], shani: [200, 40, 40], gold: [200, 160, 60], linen: [230, 230, 225] };
const hueOf = ([r, g, b]) => { const c = new THREE.Color(r / 255, g / 255, b / 255).getHSL({}); return c.h * 360; };
const dyed = (argaman, techeiles) => ({ name, roots }) => {
  for (const part of ['ephod', 'choshen', 'linen']) {
    const cloth = materialsOf(roots[part]).find(({ map }) => map?.image?.data?.length === Object.keys(THREADS).length * 4);
    check(cloth, `${name}: the ${part} has no woven cloth`);
    if (!cloth) continue;
    const now = Object.fromEntries(Object.keys(THREADS).map((key, i) => [key, [...cloth.map.image.data.slice(i * 4, i * 4 + 3)]]));
    const hue = hueOf(now.argaman);
    check(hue > argaman[0] && hue < argaman[1], `${name}: the Argaman of the ${part} has a hue of ${hue.toFixed()}`);
    check(techeiles ? now.techeiles.join() === THREADS.techeiles.join() : now.techeiles[2] < 110, `${name}: the Techeiles of the ${part} is ${now.techeiles}`);
    for (const key of ['shani', 'gold', 'linen']) check(now[key].join() === THREADS[key].join(), `${name}: the ${key} of the ${part} changed to ${now[key]}`);
  }
  // The pomegranates carry their wool in the colours of their corners.
  let wool = 0;
  roots.meil.traverse((node) => {
    const colours = node.isInstancedMesh && node.geometry.getAttribute('color');
    if (!colours) return;
    const c = new THREE.Color();
    for (let i = 0; i < colours.count; i++) {
      const hue = hueOf(c.fromBufferAttribute(colours, i).convertLinearToSRGB().toArray().map((v) => v * 255));
      if (hue > argaman[0] && hue < argaman[1]) wool++;
    }
  });
  check(wool > 20, `${name}: ${wool} corners of the pomegranates have the hue of Argaman`);
};
const strings = (kinnor) => ({ name, count }) => {
  // A string is a wire over the bridge, with 26 triangles.
  check(count('kinnor').get(26) === kinnor, `${name}: the Kinnor has ${count('kinnor').get(26)} strings, not ${kinnor}`);
  check(count('nevel').get(26) === 12, `${name}: the Nevel has ${count('nevel').get(26)} strings, not 12`);
};
const menorahWork = ({ name, count }) => {
  // Every goblet is one body, as is every knop and every flower, and each kind has its own number of triangles.
  const all = new Map();
  for (const part of ['menorah_base', 'menorah_shaft', 'menorah_branches']) for (const [tris, n] of count(part, 400)) all.set(tris, (all.get(tris) ?? 0) + n);
  check([22, 11, 9].every((n) => has(all, n)), `${name}: the Menorah does not have 22 goblets, 11 knops and 9 flowers: ${JSON.stringify([...all])}`);
  check(has(count('menorah_lamps', 300), 7), `${name}: the Menorah does not have seven lamps`);
};
/** How far up the outer branches are when they have gone four fifths of the way out: 0.8 for a straight branch and 0.4 for a quarter circle. */
const rise = ({ roots, rows }) => {
  const { min, max } = rows.menorah_branches;
  const p = new THREE.Vector3();
  let low = Infinity;
  roots.menorah_branches.children[0].traverse((node) => {
    if (!node.isMesh) return;
    const { position } = node.geometry.attributes;
    for (let i = 0; i < position.count; i++) if (node.localToWorld(p.fromBufferAttribute(position, i)).z > 0.8 * max[2]) low = Math.min(low, p.y);
  });
  return (low - min[1]) / (max[1] - min[1]);
};
const curved = (at) => { menorahWork(at); check(!/straight diagonal/.test(at.words) && /Maaseh Choshev/.test(at.words), `${at.name}: the card does not speak of curved branches`); check(rise(at) < 0.5, `${at.name}: the branches are not curved, as they have risen ${rise(at).toFixed(2)} of the way`); };

/** `most` caps the triangles of the solids, and `against` the few that face away from their normals in work shared with the Heichal. */
const CASES = [
  { id: 'aron_habris', most: 159000, against: 453, parts: PARTS.aron_habris, verify: (at) => {
    poles(4.6)(at);
    const [x, y, z] = [0, 1, 2].map((axis) => at.size('kapores', axis));
    check(close(x, 1.5) && close(y, 1 / 6) && close(z, 2.5), `the Kapores measures ${[x, y, z].map((v) => v.toFixed(3))}, not 1½ × 1 tefach × 2½`);
    check(has(at.count('outer_gold', 400), 4), 'the Aron does not have four rings');
  } },
  { id: 'aron_habris', tag: 'short poles, flush lip', shittah: { aronPoles: 'ramban_short', aronZerCrown: 'flush_lip_band' }, most: 159000, against: 453, parts: PARTS.aron_habris, verify: poles(5.4) },
  { id: 'solomon_cheruvim', most: 90300, against: 869 },
  { id: 'menorah', most: 60000, against: 340, verify: (at) => { menorahWork(at); check(rise(at) > 0.6, `${at.name}: the branches are not straight, as they have risen ${rise(at).toFixed(2)} of the way`); } },
  { id: 'menorah', tag: 'curved branches', shittah: { menorahBranches: 'curved' }, most: 60000, against: 340, click: true, verify: curved },
  { id: 'menorah', tag: 'curved, box base, upright cups', shittah: { menorahBranches: 'curved', menorahBase: 'rashi_box', menorahGoblets: 'upright' }, most: 60000, against: 340, verify: curved },
  { id: 'menorah', tag: 'box base, upright cups', shittah: { menorahBase: 'rashi_box', menorahGoblets: 'upright', nerMaaraviWicks: 'westernmost' }, most: 60000, against: 340 },
  { id: 'menorah', tag: 'plain emergency', shittah: { menorahEmergency: 'non_gold_hollow' }, most: 16000, verify: ({ name, count }) => {
    check(![...count('menorah_shaft', 400).keys()].length, `${name}: the plain Menorah has ornaments`);
  } },
  { id: 'shulchan', most: 60000, verify: ({ name, count }) => {
    check(has(count('kanim', 100), 28), `${name}: the table does not have 28 reeds`);
    check(has(count('lechem_hapanim', 100), 12), `${name}: the table does not have 12 loaves`);
    check(has(count('senifim', 600), 4), `${name}: the table does not have four uprights`);
    check(has(count('shulchan_frame', 400), 4), `${name}: the table does not have four rings`);
  } },
  { id: 'shulchan', tag: 'rim above, 10 x 5, boat', shittah: { shulchanMisgeres: 'rashi_above', shulchanDimensions: 'r_yehudah_10x5', lechemShape: 'rashi_boat' }, most: 60000, against: 16 },
  { id: 'shulchan', tag: 'rim above', shittah: { shulchanMisgeres: 'rashi_above' }, most: 60000 },
  { id: 'shulchan', tag: 'bowls on the stacks', shittah: { bazichimPlacement: 'rashi_atop' }, most: 60000, click: true, verify: ({ name, rows, words }) => {
    check(!/on the table beside the stacks/.test(words), `${name}: the card sets the bowls on the table`);
    const [bowls, bread] = [rows.bazichim, rows.lechem_hapanim];
    check(bowls.min[1] > bread.max[1] - 0.12 && bowls.max[1] > bread.max[1], `${name}: the bowls do not stand on the uppermost loaves`);
  } },
  { id: 'mizbeach_hazahav', most: 25000, verify: ({ name, count, size }) => {
    check(count('outer_gold').get(8 * 26 * 2) === 2, `${name}: the golden altar does not have two rings`);
    check(size('acacia_core', 0) < 1 && size('acacia_core', 2) < 1, `${name}: the core is wider than an amah`);
  } },
  { id: 'mizbeach_hazahav', tag: 'Yechezkel, 2 x 2 x 3', shittah: { incenseAltar: 'yechezkel_2x2x3' }, most: 40000, click: true, verify: ({ name, count, size, rows, words }) => {
    check(!/1 × 1 × 2|acacia wood/i.test(words), `${name}: the card speaks of the altar of the Torah`);
    check(!count('outer_gold').has(8 * 26 * 2), `${name}: this altar has rings`);
    const core = [0, 1, 2].map((axis) => size('acacia_core', axis));
    check([2, 3, 2].every((amos, axis) => core[axis] < amos && core[axis] > amos - 0.24), `${name}: the core measures ${core.map((v) => v.toFixed(2))}, not about 2 x 3 x 2`);
    check([0, 2].every((axis) => size('outer_gold', axis) >= 2 && size('outer_gold', axis) < 2.3), `${name}: the gold is not two amos wide`);
    check(close(size('outer_gold', 1), 3, 0.08), `${name}: the gold is ${size('outer_gold', 1).toFixed(2)} amos high, not 3`);
    // No wood is bare: the gold and the hearth reach past the core on every side.
    check([0, 1, 2].every((axis) => rows.outer_gold.min[axis] <= rows.acacia_core.min[axis]) && [0, 2].every((axis) => rows.outer_gold.max[axis] >= rows.acacia_core.max[axis]), `${name}: the wood reaches out of the gold`);
  } },
  { id: 'kiyor', most: 60000, verify: ({ name, count }) => {
    check(has(count('dadim', 250), 12), `${name}: the Kiyor does not have twelve spouts`);
    check(has(count('kiyor_basin', 50), 24), `${name}: the Kiyor does not have its twenty-four mirrors`);
  } },
  { id: 'kiyor', tag: 'column, holding tank', shittah: { kiyorPedestalShape: 'cylindrical_column', kiyorMuchni: 'rambam_holding_tank' }, most: 48000 },
  { id: 'kiyor', tag: 'two spouts', shittah: { kiyorSpigots: 'original_2' }, most: 60000, click: true, verify: ({ name, count, roots, words }) => {
    check(!/twelve bronze|12 (bronze )?sp|Wheel/.test(words), `${name}: the card speaks of twelve spouts or of the wheel`);
    check(has(count('dadim', 250), 2), `${name}: the first Kiyor does not have two spouts`);
    check(!Object.keys(roots).some((part) => part.includes('muchni')), `${name}: the Muchni of Ben Katin stands beside the first Kiyor`);
  } },
  { id: 'kiyor', tag: 'inverted bell', shittah: { kiyorPedestalShape: 'inverted_bell_rim' }, most: 60000 },
  { id: 'bigdei_kehunah', most: 84000, verify: (at) => { hem(72, false)(at); engraved(at); dyed([335, 350], true)(at); } },
  { id: 'bigdei_kehunah', tag: 'birth order, shining', shittah: { choshenUrimMode: 'rashi_yeshurun_glow' }, most: 84000, verify: engraved },
  { id: 'bigdei_kehunah', tag: 'Leah first, raised', shittah: { choshenTribeOrder: 'midrash_leah_first' }, most: 84000, verify: engraved },
  { id: 'bigdei_kehunah', tag: 'Leah first, shining', shittah: { choshenTribeOrder: 'midrash_leah_first', choshenUrimMode: 'rashi_yeshurun_glow' }, most: 84000, verify: engraved },
  { id: 'bigdei_kehunah', tag: 'purple Argaman, Radzyn', shittah: { argamanHue: 'raavad_purple', techeilesHue: 'radzyn_indigo' }, most: 84000, click: true, verify: (at) => { engraved(at); dyed([262, 290], false)(at); } },
  { id: 'bigdei_kehunah', tag: '36 bells, one line, vest', shittah: { meilBells: 'rashi_36', tzitzLines: 'one_line', ephodSilhouette: 'rambam_back_vest', tzitzCords: 'two_cords' }, most: 74000, verify: hem(36, false) },
  { id: 'bigdei_kehunah', tag: 'bells inside, pouch open', shittah: { meilBellsPlacement: 'inside_pomegranates', choshenPouchCutaway: 'urim_parchment_peek' }, most: 85000, verify: hem(72, true) },
  { id: 'chatzotzros_instruments', most: 48000, against: 19, click: true, verify: strings(7) },
  { id: 'chatzotzros_instruments', tag: 'eight strings', shittah: { kinnorStringsEra: 'eight_strings_mashiach' }, most: 48000, against: 19, verify: strings(8) },
  { id: 'chatzotzros_instruments', tag: 'ten strings', shittah: { kinnorStringsEra: 'ten_strings_asor' }, most: 48000, against: 19, click: true, verify: strings(10) },
  { id: 'ketores_machtah', most: 42000, against: 47, click: true, verify: ({ name, count, size }) => {
    check(!count('machtah').has(8 * 32 * 2), `${name}: the pan of every day has a loose ring (Yoma 44b)`);
    check(size('machtah', 0) < 2, `${name}: the handle of every day is not short`);
  } },
  { id: 'ketores_machtah', tag: 'Yom Kippur', shittah: { machtahGoldHue: 'zahav_parvayim_yk' }, most: 42000, against: 47, click: true, verify: ({ name, count, size }) => {
    check(count('machtah').get(8 * 32 * 2) === 1, `${name}: the pan of Yom Kippur has no loose ring (Yoma 44b)`);
    check(size('machtah', 0) > 2.1, `${name}: the handle of Yom Kippur is not long`);
  } },
];

/** The parts that a visitor cannot click from the first view, as they lie inside the vessel or behind its steps. All others must answer. */
const OUT_OF_REACH = {
  aron_habris: ['acacia_core', 'inner_gold', 'luchos', 'sefer_torah'],
  menorah: ['menorah_base'],
  shulchan: [],
  mizbeach_hazahav: ['acacia_core'],
  kiyor: [],
  bigdei_kehunah: ['urim', 'breeches'],
  chatzotzros_instruments: [],
  ketores_machtah: [],
};
const viewer = new THREE.PerspectiveCamera(40, 1.6, 0.01, 100);

const { createKeilimInspector, setKeilimStudioShittah } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
const { DEFAULT_SHITTAH, SHITTAH_CONTROLS } = await vite.ssrLoadModule('/src/data/shittos.ts');
const { ensureLocalePack, localizeShittahControl } = await vite.ssrLoadModule('/src/data/i18n.ts');
assert.equal(DEFAULT_SHITTAH.choshenTribeOrder, 'rambam_birth_order');
assert.equal(DEFAULT_SHITTAH.choshenUrimMode, 'rambam_yah_bulging');
for (const lang of ['he', 'yi', 'es', 'fr', 'ru']) {
  await ensureLocalePack(lang);
  for (const [key, variants] of Object.entries({ choshenTribeOrder: ON_CHOSHEN, choshenUrimMode: ENDING })) {
    const control = SHITTAH_CONTROLS.find((c) => c.key === key);
    assert.deepEqual(control.values, Object.keys(variants));
    const { title, options } = localizeShittahControl(lang, control);
    const lines = [title, ...options.flatMap(({ label, description, citation }) => [label, description, citation])];
    assert.ok(lines.every((line) => line.trim()), `${lang}: incomplete ${key}`);
    if (lang === 'he' || lang === 'yi') assert.doesNotMatch(lines.join(' '), /[A-Za-z]/, `${lang}: Latin in ${key}`);
  }
}
const library = new Map();
const materials = new Proxy({}, {
  get(_, key) {
    if (key === 'tiled') return () => materials.jerusalemLimestone;
    if (!library.has(key)) {
      const material = new THREE.MeshStandardMaterial({ name: String(key), metalness: /gold|bronze|silver/i.test(String(key)) ? 1 : 0 });
      if (key === 'ephodFabric' || key === 'avnetFabric') {
        const threads = Object.values(THREADS);
        material.map = new THREE.DataTexture(new Uint8Array(threads.flatMap((rgb) => [...rgb, 255])), threads.length, 1);
      }
      library.set(key, material);
    }
    return library.get(key);
  },
});

const stage = createKeilimInspector(materials, { localClippingEnabled: false });
const pivot = stage.group.getObjectByName('KeilimStudioPivot');
const report = {};

function measure(root) {
  const out = { tris: 0, fx: 0, flat: 0, against: 0, dull: 0, loose: 0, draws: 0, box: new THREE.Box3() };
  const [a, b, c, n, m] = Array.from({ length: 5 }, () => new THREE.Vector3());
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (!node.isMesh) return;
    const g = node.geometry;
    const { position, normal } = g.attributes;
    const index = g.index;
    const count = ((index?.count ?? position.count) / 3) * (node.isInstancedMesh ? node.count : 1);
    let solid = node;
    while (solid && solid.parent !== root) solid = solid.parent;
    // The first child of a part holds its solids. Flames, coals and smoke hang beside it.
    if (solid !== root.children[0]) { out.fx += count; return; }
    out.draws++;
    out.tris += count;
    if (!index) { out.loose++; return; }
    for (const value of position.array) assert.ok(Number.isFinite(value), `${root.name}: a corner is not finite`);
    for (let i = 0; i < normal.count; i++) {
      const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (!(Math.abs(length - 1) < 0.02)) out.dull++;
    }
    for (let i = 0; i < index.count; i += 3) {
      const at = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      assert.ok(Math.max(...at) < position.count, `${root.name}: an index is out of range`);
      a.fromBufferAttribute(position, at[0]); b.fromBufferAttribute(position, at[1]); c.fromBufferAttribute(position, at[2]);
      n.crossVectors(b.sub(a), c.sub(a));
      if (n.length() < 1e-10) { out.flat++; continue; }
      m.set(0, 0, 0);
      for (const k of at) m.add(a.fromBufferAttribute(normal, k));
      if (n.normalize().dot(m.normalize()) < -0.05) out.against++;
    }
  });
  if (root.children[0]) out.box.setFromObject(root.children[0], true);
  return out;
}

/** The separate bodies in a part, as a map from their size in triangles to how many there are of that size. */
function bodies(partRoot) {
  const sizes = new Map();
  const p = new THREE.Vector3();
  partRoot.updateMatrixWorld(true);
  partRoot.children[0].traverse((node) => {
    if (!node.isMesh || node.isInstancedMesh) return;
    const { position } = node.geometry.attributes;
    const { index } = node.geometry;
    // Corners at one place are one corner, so the seam of a turned body does not cut it open.
    const spots = new Map();
    const parent = [];
    const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const corner = Array.from({ length: position.count }, (_, i) => {
      p.fromBufferAttribute(position, i);
      const key = `${Math.round(p.x * 2e5)},${Math.round(p.y * 2e5)},${Math.round(p.z * 2e5)}`;
      if (!spots.has(key)) { spots.set(key, parent.length); parent.push(parent.length); }
      return spots.get(key);
    });
    for (let i = 0; i < index.count; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => find(corner[index.getX(i + k)]));
      parent[y] = x; parent[find(z)] = x;
    }
    const tris = new Map();
    for (let i = 0; i < index.count; i += 3) { const r = find(corner[index.getX(i)]); tris.set(r, (tris.get(r) ?? 0) + 1); }
    for (const size of tris.values()) sizes.set(size, (sizes.get(size) ?? 0) + 1);
  });
  return sizes;
}

/** Everything that reached the scene and has not been freed since. */
const live = new Map();
const watched = new WeakSet();
const shared = new Set();
function track(root, owner) {
  const note = (thing, kind) => {
    if (!thing || shared.has(thing)) return;
    live.set(thing, `${owner}: ${kind} ${thing.name || thing.type || ''}`);
    if (watched.has(thing)) return;
    watched.add(thing);
    thing.addEventListener('dispose', () => live.delete(thing));
  };
  root.traverse((node) => {
    if (!node.isMesh && !node.isLine && !node.isPoints) return;
    note(node.geometry, 'geometry');
    if (node.isInstancedMesh) note(node, 'instances');
    for (const material of [node.material].flat()) {
      note(material, 'material');
      for (const thing of Object.values(material)) if (thing?.isTexture) note(thing, 'texture');
    }
  });
}

const partRoots = () => pivot.children.filter((root) => root.name.startsWith('kli-part-'));
const caseName = ({ id, tag }) => (tag ? `${id} · ${tag}` : id);
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };
const close = (a, b, slack = 1.5e-3) => Math.abs(a - b) <= slack;
const AMAH = 0.48;

for (const entry of CASES) {
  const { id, shittah, most, against = 0, parts: names } = entry;
  const name = caseName(entry);
  const options = { ...DEFAULT_SHITTAH, ...shittah };
  setKeilimStudioShittah(options);
  canvases.length = 0;
  const { parts, camera, kli } = onPage(() => stage.load(id));
  const rows = {};
  const roots = Object.fromEntries(partRoots().map((root, i) => [parts[i].id, root]));
  for (const part of parts) {
    const { box, ...counts } = measure(roots[part.id]);
    rows[part.id] = { ...counts, min: box.min.toArray().map((v) => +v.toFixed(4)), max: box.max.toArray().map((v) => +v.toFixed(4)) };
  }
  report[name] = rows;
  const sum = (key) => Math.round(Object.values(rows).reduce((t, r) => t + r[key], 0));
  if (names) check(parts.map((part) => part.id).join(' ') === names, `${name}: the parts are ${parts.map((part) => part.id).join(' ')}`);
  for (const part of parts) check(roots[part.id]?.children[0]?.children.length, `${name}: ${part.id} is empty`);
  check(sum('tris') <= most, `${name}: ${sum('tris')} triangles, over the budget of ${most}`);
  check(sum('flat') === 0, `${name}: ${sum('flat')} triangles without a surface`);
  check(sum('dull') === 0, `${name}: ${sum('dull')} normals that are not of unit length`);
  check(sum('loose') === 0, `${name}: ${sum('loose')} solids without an index`);
  check(sum('against') <= against, `${name}: ${sum('against')} triangles face against their normals, over ${against}`);
  if ((!entry.tag || entry.click) && OUT_OF_REACH[id]) {
    viewer.position.copy(camera.pos);
    viewer.lookAt(camera.target);
    viewer.updateMatrixWorld(true);
    const answered = new Set();
    for (let x = -14; x <= 14; x++) for (let y = -14; y <= 14; y++) answered.add(stage.pickPart(x / 28, y / 18, viewer));
    const silent = parts.map((part) => part.id).filter((part) => !answered.has(part) && !OUT_OF_REACH[id].includes(part));
    check(!silent.length, `${name}: a click does not reach ${silent.join(', ')}`);
  }
  for (const text of [...Object.values(kli), ...parts.flatMap((part) => Object.values(part))].map((words) => words?.he).filter(Boolean)) {
    check(!/[A-Za-z]/.test(text), `${name}: a Hebrew text has a Latin letter: ${text}`);
  }
  entry.verify?.({ name, rows, roots, parts, options, words: JSON.stringify([kli, parts]), size: (part, axis) => (rows[part].max[axis] - rows[part].min[axis]) / AMAH, count: (part, few = 0) => new Map([...bodies(roots[part])].filter(([tris]) => tris > few)) });
}

for (const [name, rows] of REPORT ? Object.entries(report) : []) {
  const sum = (key) => Math.round(Object.values(rows).reduce((t, r) => t + r[key], 0));
  console.log(name.padEnd(52), 'solids', String(sum('tris')).padStart(7), 'effects', String(sum('fx')).padStart(6), 'flat', String(sum('flat')).padStart(5), 'against', String(sum('against')).padStart(5), 'dull', String(sum('dull')).padStart(5), 'loose', sum('loose'), 'draws', sum('draws'));
}
if (process.env.REPORT_FILE) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.REPORT_FILE, JSON.stringify(report, null, 1));
}

// The names are drawn again when the Hebrew font arrives, but not on a stone that has been freed.
{
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
  const settle = async () => { for (const done of fontArrives.splice(0)) done(); await new Promise((next) => setTimeout(next, 0)); };
  await settle();
  canvases.length = 0;
  onPage(() => stage.load('bigdei_kehunah'));
  const sheet = canvases.find(({ letters }) => letters.length);
  const first = sheet?.letters.length;
  await settle();
  check(sheet?.letters.length === 2 * first, 'the names are not drawn again when the font arrives');
  onPage(() => stage.load('bigdei_kehunah'));
  const freedSheet = canvases.filter(({ letters }) => letters.length)[0];
  onPage(() => stage.load('kiyor'));
  const before = canvases.map(({ letters }) => letters.length).join();
  await settle();
  check(freedSheet && canvases.map(({ letters }) => letters.length).join() === before, 'a font that arrives late draws on stones that were freed');
}

// A new reading rebuilds the vessel that it shapes, and only that one. The visitor's view stays as it was.
{
  const flag = (id) => stage.group.getObjectByName('KeilimStudioPivot').children.find((root) => root.name === `kli-part-${id}`);
  setKeilimStudioShittah(DEFAULT_SHITTAH);
  onPage(() => stage.load('bigdei_kehunah'));
  for (const patch of [{ choshenTribeOrder: 'midrash_leah_first' }, { choshenUrimMode: 'rashi_yeshurun_glow' }]) {
    const before = flag('choshen');
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...patch });
    check(!stage.holds('bigdei_kehunah'), 'the Studio kept the old Choshen engraving');
    onPage(() => stage.update(0.016, 0));
    check(flag('choshen') !== before && stage.holds('bigdei_kehunah'), 'the open Choshen did not follow the reading');
    setKeilimStudioShittah(DEFAULT_SHITTAH);
    onPage(() => stage.update(0.016, 0));
  }
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
  stage.load('menorah');
  stage.setCompare('kiyor');
  stage.setExplode(1);
  stage.setXray(true);
  for (let i = 0; i < 200; i++) stage.update(0.1, i / 10);
  const [shaft, high] = [flag('menorah_shaft'), new THREE.Box3().setFromObject(flag('menorah_lamps')).max.y];
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, kinnorStringsEra: 'ten_strings_asor' });
  check(stage.holds('menorah'), 'the strings of the Kinnor make the Menorah out of date');
  stage.update(0.016, 20);
  check(flag('menorah_shaft') === shaft, 'the strings of the Kinnor rebuild the Menorah');
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, menorahBranches: 'curved' });
  check(!stage.holds('menorah'), 'a parked Menorah with straight branches passes for one with curved branches');
  stage.update(0.016, 20);
  check(stage.holds('menorah') && flag('menorah_shaft') && flag('menorah_shaft') !== shaft, 'the open Menorah does not follow its branches');
  check(stage.compareId === 'kiyor', 'the comparison is lost when a reading changes');
  check(close(new THREE.Box3().setFromObject(flag('menorah_lamps')).max.y, high, 0.02), 'the exploded view is lost when a reading changes');
  const spouts = () => { let n = 0; stage.group.getObjectByName('KeilimComparePivot').traverse((node) => { if (node.isMesh) n += node.geometry.index?.count ?? 0; }); return n; };
  const twelve = spouts();
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, menorahBranches: 'curved', kiyorSpigots: 'original_2' });
  stage.update(0.016, 20);
  check(spouts() < twelve && stage.compareId === 'kiyor', 'the compared Kiyor does not follow its spouts');
  stage.setCompare(null);
}

// Every solid and material that reached the scene is freed when the next vessel comes, or when a comparison ends, on every round.
for (const material of library.values()) for (const thing of [material, material.map]) if (thing) shared.add(thing);
globalThis.document = page;
setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
const ids = [...new Set(CASES.map(({ id }) => id))];
let sheets = 0;
const comparePivot = stage.group.getObjectByName('KeilimComparePivot');
stage.load(ids.at(-1));
let freed = 0;
for (let round = 0; round < 2; round++) {
  ids.forEach((id, i) => {
    stage.load(id);
    check(!live.size, `round ${round + 1}: opening ${id} left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);
    live.clear();
    track(pivot, id);
    const primary = new Set(live.keys());
    stage.setCompare(ids[(i + 1) % ids.length]);
    track(comparePivot, `${ids[(i + 1) % ids.length]} (compared)`);
    freed += live.size;
    sheets += [...live.values()].filter((what) => what.includes('texture')).length;
    stage.setCompare(null);
    const left = [...live].filter(([thing]) => !primary.has(thing)).map(([, what]) => what);
    check(!left.length, `round ${round + 1}: ending the comparison beside ${id} left ${left.length} live, such as ${left.slice(0, 4).join('; ')}`);
    for (const thing of [...live.keys()]) if (!primary.has(thing)) live.delete(thing);
  });
}
check(sheets > 12, `only ${sheets} textures reached the scene`);
// The other readings come and go as well, on both sides of a comparison.
for (const { id, shittah, tag } of CASES) {
  if (!tag) continue;
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...shittah });
  stage.load(id);
  check(!live.size, `opening ${id} (${tag}) left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);
  live.clear();
  track(pivot, `${id} (${tag})`);
  const mask = materialsOf(pivot).find((m) => m.name === 'Engraved stones' && m.emissiveMap)?.emissiveMap;
  if (shittah.choshenUrimMode === 'rashi_yeshurun_glow') assert.ok(live.has(mask), `${tag}: letter texture not tracked`);
  const other = id === 'kiyor' ? 'bigdei_kehunah' : 'kiyor';
  stage.setCompare(other);
  track(comparePivot, `${other} (compared)`);
  freed += live.size;
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
  stage.update(0.016, 30);
  if (mask) assert.ok(!live.has(mask), `${tag}: switching readings did not dispose of the letter texture`);
  check(!live.size, `leaving ${tag} of ${id} left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);
  live.clear();
  track(pivot, id);
}
stage.dispose();
delete globalThis.document;
check(!live.size, `closing the studio left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);

await vite.close();
if (problems.length) {
  console.error(`FAIL  Keilim craft: ${problems.length} problems\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`PASS  Keilim craft: ${CASES.length} builds of ${ids.length} vessels (solids, budgets, parts, measures, clicks, names, dyes), and ${freed} solids, materials and textures freed over two rounds of switching and comparing`);
process.exit(0);

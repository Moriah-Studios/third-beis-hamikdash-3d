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
  documentElement: { dir: 'ltr' },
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
  { id: 'kiyor', tag: 'open box, holding tank', shittah: { kiyorPedestalShape: 'open_box_tosafos', kiyorMuchni: 'rambam_holding_tank' }, most: 48000 },
  { id: 'kiyor', tag: 'two spouts', shittah: { kiyorSpigots: 'original_2' }, most: 60000, click: true, verify: ({ name, count, roots, words }) => {
    check(!/twelve bronze|12 (bronze )?sp|Wheel/.test(words), `${name}: the card speaks of twelve spouts or of the wheel`);
    check(has(count('dadim', 250), 2), `${name}: the first Kiyor does not have two spouts`);
    check(!Object.keys(roots).some((part) => part.includes('muchni')), `${name}: the Muchni of Ben Katin stands beside the first Kiyor`);
  } },
  { id: 'kiyor', tag: 'overturned pot', shittah: { kiyorPedestalShape: 'overturned_pot_tosafos' }, most: 60000 },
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

const { createKeilimInspector, INSPECTABLE_KEILIM, setKeilimStudioShittah } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
const { DEFAULT_SHITTAH, SHITTAH_CONTROLS } = await vite.ssrLoadModule('/src/data/shittos.ts');
const { ensureLocalePack, localizeShittahControl } = await vite.ssrLoadModule('/src/data/i18n.ts');
const { KEVESH, MIZBEACH_HAOLAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
const { buildRamp, buildSacredVessels, createWorkshop } = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
const { ARCHAEOLOGY_KEILIM_IDS } = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeology.ts');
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
  const [shaft, high, stepDx] = [
    flag('menorah_shaft'),
    new THREE.Box3().setFromObject(flag('menorah_lamps')).max.y,
    flag('even_hamaalos').position.x - flag('menorah_base').position.x,
  ];
  check(stepDx > 0.35, `Menorah Even HaMa'alos failed to slide clear in exploded view (dx=${stepDx.toFixed(3)})`);
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, kinnorStringsEra: 'ten_strings_asor' });
  check(stage.holds('menorah'), 'the strings of the Kinnor make the Menorah out of date');
  stage.update(0.016, 20);
  check(flag('menorah_shaft') === shaft, 'the strings of the Kinnor rebuild the Menorah');
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, menorahBranches: 'curved' });
  check(!stage.holds('menorah'), 'a parked Menorah with straight branches passes for one with curved branches');
  stage.update(0.016, 20);
  check(stage.holds('menorah') && flag('menorah_shaft') && flag('menorah_shaft') !== shaft, 'the open Menorah does not follow its branches');
  check(stage.compareId === 'kiyor', 'the comparison is lost when a reading changes');
  check(close(new THREE.Box3().setFromObject(flag('menorah_lamps')).max.y, high, 0.02), 'the Menorah Mikshah lamps shifted when a reading changed');
  check(close(flag('even_hamaalos').position.x - flag('menorah_base').position.x, stepDx, 0.02), 'the exploded view is lost when a reading changes');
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
// ---------------------------------------------------------------------------
// Cycle 11A Behavioral Audit:
//   1. ALL 55 Studio exhibits + 21 Shittah variants (76 builds) at explode = 1:
//      0 moving-pair AABB overlaps AND 0 proper edge-vs-triangle surface crossings
//      (respecting indices, geometry.drawRange, and InstancedMesh transforms).
//   2. Halachic Mikshah / integral unity pairs stay locked across t in {0, 0.25, 0.5, 0.75, 1, 0}.
//   3. Exploded Aron HaBris camera framing fits all 8 stack corners on desktop (1.60) & mobile portrait (390/844).
//   4. Flush World & Studio Kevesh ramp edges (10%, 50%, 90% section rays) + flush altar top hearth.
//   5. Photo-mapped stone linear luminance >= 0.55 & non-mapless hero stone materials + P1 source-card accuracy.
// ---------------------------------------------------------------------------
{
  const BOX_EPS = 1e-7;
  const TRI_EPS = 1e-6;
  const _v0 = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _e1 = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _pvec = new THREE.Vector3();
  const _tvec = new THREE.Vector3();
  const _qvec = new THREE.Vector3();
  const _instMat = new THREE.Matrix4();
  const _worldMat = new THREE.Matrix4();

  function boxesOverlap(a, b) {
    return (
      a.min.x + BOX_EPS < b.max.x && b.min.x + BOX_EPS < a.max.x &&
      a.min.y + BOX_EPS < b.max.y && b.min.y + BOX_EPS < a.max.y &&
      a.min.z + BOX_EPS < b.max.z && b.min.z + BOX_EPS < a.max.z
    );
  }

  function segmentHitsTriInterior(p0, p1, a, b, c) {
    _dir.subVectors(p1, p0);
    _e1.subVectors(b, a);
    _e2.subVectors(c, a);
    _pvec.crossVectors(_dir, _e2);
    const det = _e1.dot(_pvec);
    if (Math.abs(det) < 1e-12) return null;
    const invDet = 1 / det;
    _tvec.subVectors(p0, a);
    const u = _tvec.dot(_pvec) * invDet;
    if (u <= TRI_EPS || u >= 1 - TRI_EPS) return null;
    _qvec.crossVectors(_tvec, _e1);
    const v = _dir.dot(_qvec) * invDet;
    if (v <= TRI_EPS || u + v >= 1 - TRI_EPS) return null;
    const t = _e2.dot(_qvec) * invDet;
    if (t <= TRI_EPS || t >= 1 - TRI_EPS) return null;
    return [p0.x + _dir.x * t, p0.y + _dir.y * t, p0.z + _dir.z * t];
  }

  function extractSolidTriangles(partRoot) {
    const solidsRoot = partRoot.children[0];
    const tris = [];
    const box = new THREE.Box3();
    if (!solidsRoot) return { box, tris };
    partRoot.updateMatrixWorld(true);
    solidsRoot.traverse((node) => {
      if (!node.isMesh || !node.visible) return;
      const mat = Array.isArray(node.material) ? node.material[0] : node.material;
      if (!mat || mat.isShaderMaterial || mat.userData?.tslFromShader) return;
      const g = node.geometry;
      const pos = g?.attributes?.position;
      if (!pos) return;
      const index = g.index;
      const totalVerts = index ? index.count : pos.count;
      const start = Math.max(0, g.drawRange?.start ?? 0);
      const rawCount = g.drawRange?.count ?? Infinity;
      const end = Math.min(totalVerts, Number.isFinite(rawCount) ? start + rawCount : totalVerts);
      const triEnd = start + Math.floor((end - start) / 3) * 3;
      const instCount = node.isInstancedMesh ? node.count : 1;
      for (let inst = 0; inst < instCount; inst++) {
        if (node.isInstancedMesh) {
          node.getMatrixAt(inst, _instMat);
          _worldMat.multiplyMatrices(node.matrixWorld, _instMat);
        } else {
          _worldMat.copy(node.matrixWorld);
        }
        for (let i = start; i < triEnd; i += 3) {
          const i0 = index ? index.getX(i) : i;
          const i1 = index ? index.getX(i + 1) : i + 1;
          const i2 = index ? index.getX(i + 2) : i + 2;
          const a = _v0.fromBufferAttribute(pos, i0).applyMatrix4(_worldMat).clone();
          const b = _v1.fromBufferAttribute(pos, i1).applyMatrix4(_worldMat).clone();
          const c = _v2.fromBufferAttribute(pos, i2).applyMatrix4(_worldMat).clone();
          box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
          const tb = new THREE.Box3().setFromPoints([a, b, c]);
          tris.push({ a, b, c, box: tb });
        }
      }
    });
    return { box, tris };
  }

  function findProperCrossing(trisA, trisB) {
    if (!trisA.length || !trisB.length) return null;
    // Spatial-hash broadphase over overlapping triangles so 100-step 1% sweeps stay fast without missing any crossing.
    const cell = 0.08;
    const grid = new Map();
    for (let j = 0; j < trisB.length; j++) {
      const tb = trisB[j].box;
      const x0 = Math.floor(tb.min.x / cell), x1 = Math.floor(tb.max.x / cell);
      const y0 = Math.floor(tb.min.y / cell), y1 = Math.floor(tb.max.y / cell);
      const z0 = Math.floor(tb.min.z / cell), z1 = Math.floor(tb.max.z / cell);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            const key = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
            let bucket = grid.get(key);
            if (!bucket) { bucket = []; grid.set(key, bucket); }
            bucket.push(j);
          }
        }
      }
    }
    const seen = new Int32Array(trisB.length);
    let stamp = 0;
    for (let i = 0; i < trisA.length; i++) {
      const ta = trisA[i];
      const ba = ta.box;
      stamp++;
      const x0 = Math.floor(ba.min.x / cell), x1 = Math.floor(ba.max.x / cell);
      const y0 = Math.floor(ba.min.y / cell), y1 = Math.floor(ba.max.y / cell);
      const z0 = Math.floor(ba.min.z / cell), z1 = Math.floor(ba.max.z / cell);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            const bucket = grid.get((x * 73856093) ^ (y * 19349663) ^ (z * 83492791));
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const j = bucket[k];
              if (seen[j] === stamp) continue;
              seen[j] = stamp;
              const tb = trisB[j];
              if (!boxesOverlap(ba, tb.box)) continue;
              const hit =
                segmentHitsTriInterior(ta.a, ta.b, tb.a, tb.b, tb.c) ||
                segmentHitsTriInterior(ta.b, ta.c, tb.a, tb.b, tb.c) ||
                segmentHitsTriInterior(ta.c, ta.a, tb.a, tb.b, tb.c) ||
                segmentHitsTriInterior(tb.a, tb.b, ta.a, ta.b, ta.c) ||
                segmentHitsTriInterior(tb.b, tb.c, ta.a, ta.b, ta.c) ||
                segmentHitsTriInterior(tb.c, tb.a, ta.a, ta.b, ta.c);
              if (hit) return hit;
            }
          }
        }
      }
    }
    return null;
  }

  // Adversarial self-test of our overlap & crossing detector (never silently passes broken geometry).
  {
    const tA = { a: new THREE.Vector3(-1, 0, 0), b: new THREE.Vector3(1, 0, 0), c: new THREE.Vector3(0, 0, 1) };
    tA.box = new THREE.Box3().setFromPoints([tA.a, tA.b, tA.c]);
    const tB = { a: new THREE.Vector3(0, -1, 0.3), b: new THREE.Vector3(0, 1, 0.3), c: new THREE.Vector3(0.5, 0, 0.3) };
    tB.box = new THREE.Box3().setFromPoints([tB.a, tB.b, tB.c]);
    assert.ok(boxesOverlap(tA.box, tB.box), 'Self-test failed: overlapping boxes must trigger boxesOverlap');
    assert.ok(findProperCrossing([tA], [tB]), 'Self-test failed: crossing triangles must produce a crossing witness');
  }

  const sameOffset = (a, b) =>
    Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] - b[2]) < 1e-6;

  // Build full 76-run matrix: all 55 default exhibits + all 21 Shittah variant runs from CASES.
  const explodeRuns = [
    ...INSPECTABLE_KEILIM.map((k) => ({ id: k.id, tag: '', shittah: {} })),
    ...CASES.filter((c) => Boolean(c.tag)).map((c) => ({ id: c.id, tag: c.tag, shittah: c.shittah ?? {} })),
  ];
  assert.equal(INSPECTABLE_KEILIM.length, 55, `Expected 55 Studio exhibits, got ${INSPECTABLE_KEILIM.length}`);
  assert.equal(explodeRuns.length, 76, `Expected 76 exploded-view runs (55 + 21 variants), got ${explodeRuns.length}`);

  function partRootsById(container) {
    const map = {};
    container.traverse((node) => {
      if (node.name && node.name.startsWith('kli-part-')) {
        map[node.name.slice('kli-part-'.length)] = node;
      }
    });
    return map;
  }

  let totalMovingPairs = 0;
  let totalOverlaps = 0;
  let totalCrossings = 0;
  for (const run of explodeRuns) {
    const label = run.tag ? `${run.id} · ${run.tag}` : run.id;
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...run.shittah });
    const loaded = onPage(() => stage.load(run.id));
    // Verify 100% pure Hebrew across every exhibit & variant card
    for (const text of [...Object.values(loaded.kli), ...loaded.parts.flatMap((part) => Object.values(part))].map((w) => w?.he).filter(Boolean)) {
      check(!/[A-Za-z]/.test(text), `${label}: Hebrew text contains Latin letter: ${text}`);
    }
    stage.setExplode(1);
    for (let s = 0; s < 22; s++) stage.update(0.1, s * 0.1);
    pivot.updateMatrixWorld(true);
    const byId = partRootsById(pivot);
    const entries = loaded.parts.map((info) => {
      const root = byId[info.id];
      assert.ok(root, `${label}: missing kli-part-${info.id} in scene graph`);
      const extracted = extractSolidTriangles(root);
      return { info, root, ...extracted };
    });
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const A = entries[i];
        const B = entries[j];
        if (sameOffset(A.info.explodeOffset, B.info.explodeOffset)) continue;
        totalMovingPairs++;
        if (A.box.isEmpty() || B.box.isEmpty()) continue;
        if (boxesOverlap(A.box, B.box)) {
          totalOverlaps++;
          const witness = findProperCrossing(A.tris, B.tris);
          if (witness) totalCrossings++;
          check(
            false,
            `${label}: exploded overlap between ${A.info.id} and ${B.info.id}` +
              (witness ? ` (surface crossing at [${witness.map((v) => v.toFixed(4)).join(', ')}])` : ' (AABB overlap)'),
          );
        }
      }
    }
  }
  check(totalMovingPairs > 700, `Expected >700 moving pairs checked across 76 runs, got ${totalMovingPairs}`);
  check(totalOverlaps === 0 && totalCrossings === 0, `Exploded Studio matrix had ${totalOverlaps} AABB overlaps and ${totalCrossings} crossings`);

  // Early + intermediate explosion sweeps across all hero exhibits & variants (0 solid triangle crossings):
  // - Full 1% sweep (t = 0.00..1.00, 101 steps) across ALL 5 Shulchan configurations (including combined raised-rim + 10×5 + boat).
  // - Early + full sweep (t in {0.01, 0.02, 0.05, 0.10, 0.15, 0.20, 0.25, 0.50, 0.75, 1.00}) across Aron, all 6 Menorah variants,
  //   Golden Altar (Shemos & Yechezkel), Mishkan Bronze Altar, and Mizbeach HaOlah.
  const SHULCHAN_FULL_1PCT_STEPS = Array.from({ length: 101 }, (_, i) => i / 100);
  const HERO_EARLY_SWEEP_STEPS = [0.01, 0.02, 0.05, 0.10, 0.15, 0.20, 0.25, 0.50, 0.75, 1.00];
  const INTERMEDIATE_HERO_RUNS = [
    { id: 'aron_habris', tag: 'rashi_long', shittah: {}, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'aron_habris', tag: 'ramban_short', shittah: { aronPoles: 'ramban_short', aronZerCrown: 'flush_lip_band' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'default', shittah: {}, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'curved', shittah: { menorahBranches: 'curved' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'rashi_box', shittah: { menorahBase: 'rashi_box' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'inverted_rambam', shittah: { menorahGoblets: 'inverted_rambam' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'emergency_non_gold', shittah: { menorahEmergency: 'non_gold_hollow' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'menorah', tag: 'emergency_wood', shittah: { menorahEmergency: 'wood_r_yose' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'shulchan', tag: 'default', shittah: {}, steps: SHULCHAN_FULL_1PCT_STEPS },
    { id: 'shulchan', tag: 'rashi_above', shittah: { shulchanMisgeres: 'rashi_above' }, steps: SHULCHAN_FULL_1PCT_STEPS },
    { id: 'shulchan', tag: 'r_yehudah_10x5_boat', shittah: { lechemShape: 'rashi_boat', shulchanDimensions: 'r_yehudah_10x5' }, steps: SHULCHAN_FULL_1PCT_STEPS },
    { id: 'shulchan', tag: 'bowls_on_stacks', shittah: { bazichimPlacement: 'rashi_atop' }, steps: SHULCHAN_FULL_1PCT_STEPS },
    { id: 'shulchan', tag: 'combined_rim_10x5_boat', shittah: { shulchanMisgeres: 'rashi_above', lechemShape: 'rashi_boat', shulchanDimensions: 'r_yehudah_10x5' }, steps: SHULCHAN_FULL_1PCT_STEPS },
    { id: 'mizbeach_hazahav', tag: 'shemos_1x1x2', shittah: {}, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'mizbeach_hazahav', tag: 'yechezkel_2x2x3', shittah: { incenseAltar: 'yechezkel_2x2x3' }, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'mishkan_bronze_altar', tag: 'default', shittah: {}, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'mizbeach_haolah', tag: 'default', shittah: {}, steps: HERO_EARLY_SWEEP_STEPS },
    { id: 'kiyor', tag: 'open_box_wheel', shittah: { kiyorPedestalShape: 'open_box_tosafos', kiyorMuchni: 'rashi_winch_wheel' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
    { id: 'kiyor', tag: 'open_box_holding_tank', shittah: { kiyorPedestalShape: 'open_box_tosafos', kiyorMuchni: 'rambam_holding_tank' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
    { id: 'kiyor', tag: 'overturned_pot_wheel', shittah: { kiyorPedestalShape: 'overturned_pot_tosafos', kiyorMuchni: 'rashi_winch_wheel' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
    { id: 'kiyor', tag: 'overturned_pot_holding_tank', shittah: { kiyorPedestalShape: 'overturned_pot_tosafos', kiyorMuchni: 'rambam_holding_tank' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
    { id: 'kiyor', tag: 'original_2_open_box', shittah: { kiyorSpigots: 'original_2', kiyorPedestalShape: 'open_box_tosafos' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
    { id: 'kiyor', tag: 'original_2_overturned_pot', shittah: { kiyorSpigots: 'original_2', kiyorPedestalShape: 'overturned_pot_tosafos' }, steps: [0, ...HERO_EARLY_SWEEP_STEPS] },
  ];
  let intermediateCrossings = 0;
  for (const run of INTERMEDIATE_HERO_RUNS) {
    const label = `${run.id} · ${run.tag}`;
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...run.shittah });
    const loaded = onPage(() => stage.load(run.id));
    for (const targetT of run.steps) {
      stage.setExplode(targetT);
      for (let s = 0; s < 35; s++) stage.update(0.1, s * 0.1);
      pivot.updateMatrixWorld(true);
      const byId = partRootsById(pivot);
      const entries = loaded.parts.map((info) => ({ info, root: byId[info.id], ...extractSolidTriangles(byId[info.id]) }));
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const A = entries[i];
          const B = entries[j];
          if (sameOffset(A.info.explodeOffset, B.info.explodeOffset)) continue;
          if (A.box.isEmpty() || B.box.isEmpty() || !boxesOverlap(A.box, B.box)) continue;
          const witness = findProperCrossing(A.tris, B.tris);
          if (witness) {
            intermediateCrossings++;
            check(
              false,
              `${label} at t=${targetT.toFixed(2)}: solid crossing between ${A.info.id} and ${B.info.id} at [${witness.map((v) => v.toFixed(4)).join(', ')}]`,
            );
          }
        }
      }
    }
  }
  check(intermediateCrossings === 0, `Intermediate hero explosion sweeps had ${intermediateCrossings} crossing pair-samples`);

  // H4 structural checks on mizbeach_hazahav (both Shemos 1x1x2 and Yechezkel 2x2x3):
  // - acacia_core strictly inside outer_gold (0 bottom/roof penetration)
  // - EACH of the 4 individual corner horns seated flush onto outer_gold roof (0 mm floating gap, probed inside horn footprint away from crown)
  // - hearth_ketores coal pan strictly clear of outer_gold & horns even at t = 0
  for (const spec of [
    { tag: 'shemos_1x1x2', shittah: {}, hAmos: 2, cornerAmos: 0.42, hornWAmos: 0.16, hornHAmos: 0.25 },
    { tag: 'yechezkel_2x2x3', shittah: { incenseAltar: 'yechezkel_2x2x3' }, hAmos: 3, cornerAmos: 0.835, hornWAmos: 0.27, hornHAmos: 0.42 },
  ]) {
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...spec.shittah });
    onPage(() => stage.load('mizbeach_hazahav'));
    stage.setExplode(0);
    for (let s = 0; s < 25; s++) stage.update(0.1, s * 0.1);
    pivot.updateMatrixWorld(true);
    const byId = partRootsById(pivot);
    const og = extractSolidTriangles(byId.outer_gold);
    const ac = extractSolidTriangles(byId.acacia_core);
    const zk = extractSolidTriangles(byId.zer_and_karnos);
    const hk = extractSolidTriangles(byId.hearth_ketores);
    const bottomSlabTop = 0.056 * AMAH;
    const roofSlabBottom = (spec.hAmos - 0.044) * AMAH;
    const roofTopY = spec.hAmos * AMAH;
    check(ac.box.min.y > bottomSlabTop + 1e-3, `mizbeach_hazahav (${spec.tag}) acacia_core minY=${ac.box.min.y.toFixed(4)} penetrates bottom gold slab ${bottomSlabTop.toFixed(4)}`);
    check(ac.box.max.y < roofSlabBottom - 1e-3, `mizbeach_hazahav (${spec.tag}) acacia_core maxY=${ac.box.max.y.toFixed(4)} penetrates roof gold slab ${roofSlabBottom.toFixed(4)}`);
    check(!findProperCrossing(og.tris, ac.tris), `mizbeach_hazahav (${spec.tag}) acacia_core crosses outer_gold`);
    // Probe each of the 4 individual corner horns strictly inside its inner-corner footprint (away from the perimeter Zer crown).
    const innerLo = (spec.cornerAmos - spec.hornWAmos * 0.52) * AMAH;
    const innerHi = (spec.cornerAmos - spec.hornWAmos * 0.05) * AMAH;
    for (const [sx, sz, qName] of [[1, 1, 'SE'], [1, -1, 'NE'], [-1, 1, 'SW'], [-1, -1, 'NW']]) {
      let hornMinY = Infinity;
      let hornMaxY = -Infinity;
      for (const tri of zk.tris) {
        for (const v of [tri.a, tri.b, tri.c]) {
          const ax = sx * v.x;
          const az = sz * v.z;
          if (ax >= innerLo && ax <= innerHi && az >= innerLo && az <= innerHi) {
            if (v.y < hornMinY) hornMinY = v.y;
            if (v.y > hornMaxY) hornMaxY = v.y;
          }
        }
      }
      check(
        Number.isFinite(hornMinY) && hornMinY <= roofTopY + 1e-4 && hornMaxY >= (spec.hAmos + spec.hornHAmos * 0.9) * AMAH,
        `mizbeach_hazahav (${spec.tag}) ${qName} horn seating invalid: y=[${hornMinY.toFixed(4)}, ${hornMaxY.toFixed(4)}] vs roof=${roofTopY.toFixed(4)}`,
      );
    }
    check(!findProperCrossing(og.tris, hk.tris), `mizbeach_hazahav (${spec.tag}) hearth_ketores crosses outer_gold at t=0`);
    check(!findProperCrossing(zk.tris, hk.tris), `mizbeach_hazahav (${spec.tag}) hearth_ketores crosses zer_and_karnos at t=0`);
  }

  // Halachic unity / integral co-motion invariants across t in {0, 0.25, 0.5, 0.75, 1.0, 0}
  const UNITY_SPECS = [
    { id: 'aron_habris', shittah: {}, groups: [['outer_gold', 'poles'], ['kapores', 'cheruvim']] },
    { id: 'aron_habris', shittah: { aronPoles: 'ramban_short', aronZerCrown: 'flush_lip_band' }, groups: [['outer_gold', 'poles'], ['kapores', 'cheruvim']] },
    { id: 'menorah', shittah: {}, groups: [['menorah_base', 'menorah_shaft', 'menorah_branches', 'menorah_lamps']] },
    { id: 'menorah', shittah: { menorahEmergency: 'non_gold_hollow' }, groups: [['menorah_base', 'menorah_shaft', 'menorah_branches', 'menorah_lamps']] },
    { id: 'mizbeach_hazahav', shittah: {}, groups: [['outer_gold', 'acacia_core', 'zer_and_karnos']] },
    { id: 'mizbeach_hazahav', shittah: { incenseAltar: 'yechezkel_2x2x3' }, groups: [['outer_gold', 'acacia_core', 'zer_and_karnos']] },
    { id: 'mishkan_bronze_altar', shittah: {}, groups: [['copper_plating', 'acacia_frame', 'michbar', 'hearth']] },
    { id: 'kiyor', shittah: {}, groups: [['kiyor_basin', 'dadim']] },
    { id: 'kiyor', shittah: { kiyorSpigots: 'original_2' }, groups: [['kiyor_basin', 'dadim']] },
    { id: 'yam_shel_shlomo', shittah: {}, groups: [['yam_basin', 'lily']] },
    { id: 'trumpeting_stone_studio', shittah: {}, groups: [['corner_ashlar', 'trumpeter_recess']] },
    { id: 'armon_hanatziv_capital', shittah: {}, groups: [['capital_body', 'volute_reliefs']] },
    { id: 'givon_jar_handle', shittah: {}, groups: [['inscribed_handle', 'broken_ends']] },
  ];
  for (const spec of UNITY_SPECS) {
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...spec.shittah });
    onPage(() => stage.load(spec.id));
    const rootById = partRootsById(pivot);
    for (const targetT of [0, 0.25, 0.5, 0.75, 1, 0]) {
      stage.setExplode(targetT);
      for (let s = 0; s < 30; s++) stage.update(0.1, s * 0.1);
      for (const grp of spec.groups) {
        assert.ok(rootById[grp[0]], `${spec.id}: missing unity anchor ${grp[0]}`);
        const anchor = rootById[grp[0]].position;
        for (const memberId of grp.slice(1)) {
          assert.ok(rootById[memberId], `${spec.id}: missing unity member ${memberId}`);
          const p = rootById[memberId].position;
          const dist = anchor.distanceTo(p);
          check(dist < 1e-5, `${spec.id} unity broken at t=${targetT}: ${grp[0]} vs ${memberId} drifted by ${dist.toFixed(6)} m`);
        }
      }
    }
  }

  // Exploded aron_habris camera framing & distance continuity check across t in {0, 0.01, 0.25, 0.5, 0.75, 1.0}
  // on BOTH desktop (1280×800) and mobile portrait (390×844 with 28% mobile dock) for Rashi & Ramban pole variants.
  for (const variant of [{ tag: 'rashi_long', shittah: {} }, { tag: 'ramban_short', shittah: { aronPoles: 'ramban_short', aronZerCrown: 'flush_lip_band' } }]) {
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...variant.shittah });
    for (const vp of [
      { label: 'desktop 1280x800', aspect: 1280 / 800, bottomFrac: 0, headerNdc: 1 - 2 * (180 / 800), dockNdc: -1 },
      { label: 'mobile 390x844', aspect: 390 / 844, bottomFrac: 0.28, headerNdc: 1 - 2 * (180 / 844), dockNdc: -1 + 2 * 0.28 },
    ]) {
      stage.setViewportBottomFraction(vp.bottomFrac);
      onPage(() => stage.load('aron_habris', vp.aspect));
      let prevDist = null;
      let distAt0 = null;
      for (const targetT of [0, 0.01, 0.25, 0.5, 0.75, 1.0]) {
        stage.setExplode(targetT);
        for (let s = 0; s < 35; s++) stage.update(0.1, s * 0.1);
        const camPreset = stage.getCameraPreset(vp.aspect, targetT);
        const dist = camPreset.pos.distanceTo(camPreset.target);
        check(dist <= 18, `aron_habris (${variant.tag}, ${vp.label}, t=${targetT}) camera distance ${dist.toFixed(2)} m exceeds OrbitControls maxDistance 18 m`);
        if (targetT === 0) distAt0 = dist;
        if (targetT === 0.01 && distAt0 !== null) {
          check(
            Math.abs(dist - distAt0) < 0.25,
            `aron_habris (${variant.tag}, ${vp.label}) camera distance jumped at t=0.01: ${distAt0.toFixed(3)} m -> ${dist.toFixed(3)} m`,
          );
        }
        if (prevDist !== null) {
          check(
            dist >= prevDist - 1e-3,
            `aron_habris (${variant.tag}, ${vp.label}) camera distance non-monotonic at t=${targetT}: ${prevDist.toFixed(3)} m -> ${dist.toFixed(3)} m`,
          );
        }
        prevDist = dist;
        const cam = new THREE.PerspectiveCamera(42, vp.aspect, 0.04, 160);
        cam.position.copy(camPreset.pos);
        cam.lookAt(camPreset.target);
        cam.updateMatrixWorld(true);
        cam.updateProjectionMatrix();
        pivot.updateMatrixWorld(true);
        const stackBox = new THREE.Box3();
        for (const r of partRoots()) stackBox.expandByObject(r);
        const p = new THREE.Vector3();
        let maxAbsX = 0;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const cx of [stackBox.min.x, stackBox.max.x]) {
          for (const cy of [stackBox.min.y, stackBox.max.y]) {
            for (const cz of [stackBox.min.z, stackBox.max.z]) {
              p.set(cx, cy, cz).project(cam);
              maxAbsX = Math.max(maxAbsX, Math.abs(p.x));
              minY = Math.min(minY, p.y);
              maxY = Math.max(maxY, p.y);
            }
          }
        }
        check(
          maxAbsX <= 0.96 && minY >= vp.dockNdc && maxY <= vp.headerNdc,
          `aron_habris (${variant.tag}, ${vp.label}, t=${targetT}) clips visible band: max|ndcX|=${maxAbsX.toFixed(3)}, ndcY=[${minY.toFixed(3)}, ${maxY.toFixed(3)}] vs [${vp.dockNdc.toFixed(3)}, ${vp.headerNdc.toFixed(3)}]`,
        );
      }
    }
  }
  stage.setViewportBottomFraction(0);

  // Flush Kevesh edges (10%, 50%, 90% section rays) + Flush Altar Top Hearth on BOTH World & Studio
  {
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const topHitY = (obj, x, z, fromY = 50) => {
      ray.set(new THREE.Vector3(x, fromY, z), down);
      const hits = ray.intersectObject(obj, true);
      if (!hits.length) return NaN;
      return Math.max(...hits.map((h) => h.point.y));
    };

    // World Kevesh (south & east) + World exteriorAltar (with live linkClone / syncLinked registry)
    const worldStoneTex = new THREE.DataTexture(new Uint8Array([235, 226, 210, 255]), 1, 1);
    const worldStoneTex2 = new THREE.DataTexture(new Uint8Array([248, 240, 226, 255]), 1, 1);
    const worldMatsCache = new Map();
    const linkedSubs = new Map();
    const worldMats = new Proxy({}, {
      get(_, key) {
        if (key === 'tiled') return () => worldMats.jerusalemLimestone;
        if (key === 'linkClone') {
          return (sourceName, clone, opts = {}) => {
            if (!linkedSubs.has(sourceName)) linkedSubs.set(sourceName, new Set());
            const entry = { clone, opts };
            linkedSubs.get(sourceName).add(entry);
            return () => linkedSubs.get(sourceName)?.delete(entry);
          };
        }
        if (key === 'syncLinked') {
          return (sourceName) => {
            const src = worldMats[sourceName];
            for (const { clone, opts } of linkedSubs.get(sourceName) ?? []) {
              clone.map = src.map;
              clone.normalMap = src.normalMap;
              clone.roughnessMap = src.roughnessMap;
              clone.aoMap = src.aoMap;
              if (!opts.preserveColor) clone.color.copy(src.color);
              opts.onSync?.(clone, src);
              clone.needsUpdate = true;
            }
          };
        }
        if (key === 'createLinkedVariant') {
          return (_b, opts = {}) => ({
            material: new THREE.MeshStandardMaterial({ name: opts.name ?? 'linked', map: worldStoneTex }),
            dispose() {},
          });
        }
        const name = String(key);
        if (!worldMatsCache.has(name)) {
          const isStone = /whitewash|limestone|shish|kachal|marmora|pavement|marble/i.test(name);
          worldMatsCache.set(name, new THREE.MeshStandardMaterial({
            name,
            color: name === 'altarWhitewash' ? 0xebe2d2 : 0xffffff,
            map: isStone ? worldStoneTex : null,
            roughness: isStone ? 0.86 : 0.4,
            metalness: /gold|bronze|silver/i.test(name) ? 0.9 : 0,
          }));
        }
        return worldMatsCache.get(name);
      },
    });

    // A. World kevesh_south & eastRamp flush edge check at 10%, 50%, 90% of run
    const { workshop: wSouth, finish: fSouth } = createWorkshop(worldMats, 'FlushSouthRamp');
    buildRamp(wSouth, { width: KEVESH.width, turn: 0, sideRamps: KEVESH.sideRamps, opening: 'ravuvah' });
    const southRampGroup = fSouth().group;
    southRampGroup.updateMatrixWorld(true);
    for (const frac of [0.1, 0.5, 0.9]) {
      const z = KEVESH.head[2] + frac * (KEVESH.foot[2] - KEVESH.head[2]);
      const edgeX = KEVESH.width / 2 - 0.072;
      const yL = topHitY(southRampGroup, -edgeX * AMAH, z * AMAH) / AMAH;
      const yC = topHitY(southRampGroup, 0, z * AMAH) / AMAH;
      const yR = topHitY(southRampGroup, edgeX * AMAH, z * AMAH) / AMAH;
      check(Number.isFinite(yL) && Number.isFinite(yC) && Number.isFinite(yR), `World kevesh_south missed ray at ${(frac * 100).toFixed(0)}%`);
      check(Math.abs(yL - yC) < 0.015 && Math.abs(yR - yC) < 0.015,
        `World kevesh_south has raised curb at ${(frac * 100).toFixed(0)}%: L=${yL.toFixed(4)} C=${yC.toFixed(4)} R=${yR.toFixed(4)}`);
    }
    // Verify auxiliary side ramps remain intact on world kevesh_south
    for (const sr of KEVESH.sideRamps) {
      const mx = (sr.foot[0] + sr.head[0]) * 0.5;
      const mz = (sr.foot[2] + sr.head[2]) * 0.5;
      const ySide = topHitY(southRampGroup, mx * AMAH, mz * AMAH) / AMAH;
      check(Number.isFinite(ySide) && ySide > KEVESH.foot[1] + 0.1, `World kevesh_south auxiliary side ramp missing at (${mx.toFixed(2)}, ${mz.toFixed(2)})`);
    }

    const { workshop: wEast, finish: fEast } = createWorkshop(worldMats, 'FlushEastRamp');
    buildRamp(wEast, { width: 11.6, turn: Math.PI / 2, sideRamps: [], opening: 'culvert' });
    const eastRampGroup = fEast().group;
    eastRampGroup.updateMatrixWorld(true);
    for (const frac of [0.1, 0.5, 0.9]) {
      const x = KEVESH.head[2] + frac * (KEVESH.foot[2] - KEVESH.head[2]);
      const edgeZ = 11.6 / 2 - 0.072;
      const yL = topHitY(eastRampGroup, x * AMAH, -edgeZ * AMAH) / AMAH;
      const yC = topHitY(eastRampGroup, x * AMAH, 0) / AMAH;
      const yR = topHitY(eastRampGroup, x * AMAH, edgeZ * AMAH) / AMAH;
      check(Number.isFinite(yL) && Number.isFinite(yC) && Number.isFinite(yR), `World eastRamp missed ray at ${(frac * 100).toFixed(0)}%`);
      check(Math.abs(yL - yC) < 0.015 && Math.abs(yR - yC) < 0.015,
        `World eastRamp has raised curb at ${(frac * 100).toFixed(0)}%: L=${yL.toFixed(4)} C=${yC.toFixed(4)} R=${yR.toFixed(4)}`);
    }

    // B. World exteriorAltar flush hearth (no raised kerb) + mapped stone linear luminance >= 0.55
    const builtWorld = buildSacredVessels(worldMats);
    builtWorld.group.updateMatrixWorld(true);
    const hearthTiers = builtWorld.group.getObjectByName('Sovev and Makom HaMa’arachah');
    assert.ok(hearthTiers, 'Missing Sovev and Makom HaMa’arachah in buildSacredVessels');
    const deckYWorld = MIZBEACH_HAOLAH.topY;
    const fxHalf = (MIZBEACH_HAOLAH.makomHamaarachah.x[1] - MIZBEACH_HAOLAH.makomHamaarachah.x[0]) * 0.5;
    for (const [px, pz] of [[0, fxHalf], [0, -fxHalf], [fxHalf, 0], [-fxHalf, 0], [8, 8], [-13.2, 0]]) {
      const hy = topHitY(hearthTiers, px * AMAH, pz * AMAH) / AMAH;
      check(Number.isFinite(hy) && Math.abs(hy - deckYWorld) < 0.015,
        `World altar Makom HaMa'arachah raised kerb detected at (${px.toFixed(2)}, ${pz.toFixed(2)}): hit=${hy.toFixed(4)} vs deck=${deckYWorld.toFixed(4)}`);
    }
    // Check world Shitin vault & Makom HaMa'arachah soot materials: mapped AND linear luminance >= 0.55
    const shitinVault = builtWorld.group.getObjectByName('Shitin Vault');
    assert.ok(shitinVault, 'Missing Shitin Vault in buildSacredVessels');
    let foundShitinStone = 0;
    let foundWorldSoot = 0;
    const linearYOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    shitinVault.traverse((n) => {
      if (n.isMesh && n.material?.name === 'Shitin vault limestone') {
        foundShitinStone++;
        check(Boolean(n.material.map), 'World Shitin vault limestone must carry a linked stone map');
        const y = linearYOf(n.material.color);
        check(y >= 0.55, `World Shitin vault limestone linear Y=${y.toFixed(4)} < 0.55`);
      }
    });
    hearthTiers.traverse((n) => {
      if (n.isMesh && n.material?.name === 'Makom HaMa’arachah soot') {
        foundWorldSoot++;
        check(Boolean(n.material.map), 'World Makom HaMa’arachah soot must carry linked whitewash map');
        const y = linearYOf(n.material.color);
        check(y >= 0.55, `World Makom HaMa’arachah soot linear Y=${y.toFixed(4)} < 0.55`);
      }
    });
    check(foundShitinStone > 0, 'Expected Shitin vault limestone mesh in buildSacredVessels');
    check(foundWorldSoot > 0, 'Expected Makom HaMa’arachah soot mesh in buildSacredVessels');
    builtWorld.dispose?.();

    // C. Studio mizbeach_haolah flush Kevesh (10%, 50%, 90%) + auxiliary side ramps + flush hearth + bright mapped soot
    const studioScale = AMAH * 0.145;
    const yOff = 4;
    const zOff = -8;
    const subsBeforeStudio = linkedSubs.get('altarWhitewash')?.size ?? 0;
    const stoneStage = createKeilimInspector(worldMats, { localClippingEnabled: false });
    const stonePivot = stoneStage.group.getObjectByName('KeilimStudioPivot');
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
    const altarLoaded = onPage(() => stoneStage.load('mizbeach_haolah'));
    stonePivot.updateMatrixWorld(true);
    const altarRoots = Object.fromEntries(
      stonePivot.children.filter((c) => c.name.startsWith('kli-part-')).map((r, i) => [altarLoaded.parts[i].id, r]),
    );
    for (const frac of [0.1, 0.5, 0.9]) {
      const z = KEVESH.head[2] + frac * (KEVESH.foot[2] - KEVESH.head[2]);
      const edgeX = KEVESH.width / 2 - 0.072;
      const yL = topHitY(altarRoots.kevesh, -edgeX * studioScale, (z + zOff) * studioScale) / studioScale + yOff;
      const yC = topHitY(altarRoots.kevesh, 0, (z + zOff) * studioScale) / studioScale + yOff;
      const yR = topHitY(altarRoots.kevesh, edgeX * studioScale, (z + zOff) * studioScale) / studioScale + yOff;
      check(Number.isFinite(yL) && Number.isFinite(yC) && Number.isFinite(yR), `Studio kevesh missed ray at ${(frac * 100).toFixed(0)}%`);
      check(Math.abs(yL - yC) < 0.015 && Math.abs(yR - yC) < 0.015,
        `Studio kevesh has raised curb at ${(frac * 100).toFixed(0)}%: L=${yL.toFixed(4)} C=${yC.toFixed(4)} R=${yR.toFixed(4)}`);
    }
    for (const sr of KEVESH.sideRamps) {
      const mx = (sr.foot[0] + sr.head[0]) * 0.5;
      const mz = (sr.foot[2] + sr.head[2]) * 0.5;
      const ySide = topHitY(altarRoots.kevesh, mx * studioScale, (mz + zOff) * studioScale) / studioScale + yOff;
      check(Number.isFinite(ySide) && ySide > KEVESH.foot[1] + 0.1, `Studio kevesh auxiliary side ramp missing at (${mx.toFixed(2)}, ${mz.toFixed(2)})`);
    }
    for (const [px, pz] of [[0, fxHalf], [0, -fxHalf], [fxHalf, 0], [-fxHalf, 0], [8, 8], [-13.2, 0]]) {
      const hy = topHitY(altarRoots.maarachah_karnos, px * studioScale, (pz + zOff) * studioScale) / studioScale + yOff;
      check(Number.isFinite(hy) && Math.abs(hy - deckYWorld) < 0.015,
        `Studio altar Makom HaMa'arachah raised kerb detected at (${px.toFixed(2)}, ${pz.toFixed(2)}): hit=${hy.toFixed(4)} vs deck=${deckYWorld.toFixed(4)}`);
    }
    let foundStudioSoot = 0;
    let liveStudioSootMat = null;
    altarRoots.maarachah_karnos.traverse((n) => {
      if (n.isMesh && n.material?.name === 'Makom HaMa’arachah soot') {
        foundStudioSoot++;
        liveStudioSootMat = n.material;
        check(Boolean(n.material.map), 'Studio Makom HaMa’arachah soot must carry linked whitewash map');
        const y = linearYOf(n.material.color);
        check(y >= 0.55, `Studio Makom HaMa’arachah soot linear Y=${y.toFixed(4)} < 0.55`);
      }
    });
    check(foundStudioSoot > 0, 'Expected Makom HaMa’arachah soot mesh in Studio mizbeach_haolah');
    // M2: Verify materials.syncLinked('altarWhitewash') updates the LIVE rendered isolated Studio soot clone directly.
    const prevWhitewashMap = worldMats.altarWhitewash.map;
    worldMats.altarWhitewash.map = worldStoneTex2;
    worldMats.syncLinked('altarWhitewash');
    check(liveStudioSootMat?.map === worldStoneTex2, 'M2: syncLinked(altarWhitewash) failed to update live Studio soot clone map');
    check(liveStudioSootMat && linearYOf(liveStudioSootMat.color) >= 0.55, 'M2: live Studio soot linear luminance dropped below 0.55 after syncLinked');
    worldMats.altarWhitewash.map = prevWhitewashMap;
    worldMats.syncLinked('altarWhitewash');

    // D. M1: Per-surface archaeology textured stone & plaster check across ALL 30 registered archaeology exhibits
    assert.equal(ARCHAEOLOGY_KEILIM_IDS.length, 30, `Expected 30 registered archaeology exhibits, got ${ARCHAEOLOGY_KEILIM_IDS.length}`);
    const REQUIRED_MAPPED_STONE_PARTS = [
      ['soreg_warning_stone', ['warning_stele', 'iliffe_fragment']],
      ['shiloach_inscription', ['tunnel_bedrock', 'smoothed_panel']],
      ['beqa_weight', ['beqa_dome']],
      ['trumpeting_stone_studio', ['corner_ashlar', 'trumpeter_recess', 'herodian_street']],
      ['upper_city_menorah_graffito', ['plaster_panel']],
      ['magdala_stone_studio', ['block', 'feet', 'menorah_relief', 'rosette', 'left_arcade', 'right_arcade']],
      ['tyropoeon_gold_bell', ['display_stand']],
      ['qeiyafa_limestone_shrine', ['shrine_box', 'recessed_portal', 'triglyph_frieze']],
      ['shiloh_limestone_altar_horn', ['horn_block']],
      ['armon_hanatziv_capital', ['capital_body', 'volute_reliefs']],
      ['qorban_chalk_vessel', ['qorban_sherd', 'companion_spal']],
      ['kelei_even_studio', ['qalal_krater', 'spal_mug', 'lathe_core_slug']],
      ['ophel_herodian_sundial', ['sundial_block', 'hour_line_dial', 'incised_menorah_back']],
      ['nikanor_ossuary', ['ossuary_chest', 'vaulted_lid']],
      ['simon_builder_ossuary', ['limestone_chest', 'flat_lid']],
      ['theodotus_inscription', ['limestone_slab']],
    ];
    for (const [archId, stoneParts] of REQUIRED_MAPPED_STONE_PARTS) {
      onPage(() => stoneStage.load(archId));
      const aRoots = partRootsById(stonePivot);
      for (const pid of stoneParts) {
        assert.ok(aRoots[pid], `${archId}: missing part ${pid}`);
        let stoneSurfaceCount = 0;
        aRoots[pid].traverse((n) => {
          if (!n.isMesh || !n.material?.isMeshStandardMaterial || n.material.metalness > 0.2) return;
          const y = linearYOf(n.material.color);
          // Skip dark display slate/shadows (< 0.14); assert EVERY limestone/plaster surface individually carries a map & Y >= 0.55.
          if (y < 0.14) return;
          stoneSurfaceCount++;
          check(
            Boolean(n.material.map) && y >= 0.55,
            `M1: ${archId}.${pid} surface #${n.material.color.getHexString()} failed per-surface check (map=${Boolean(n.material.map)}, Y=${y.toFixed(5)})`,
          );
        });
        check(stoneSurfaceCount > 0, `M1: ${archId}.${pid} must contain at least one mapped hero stone/plaster surface`);
      }
    }
    for (const archId of ARCHAEOLOGY_KEILIM_IDS) {
      const loadedArch = onPage(() => stoneStage.load(archId));
      const aRoots = partRootsById(stonePivot);
      for (const part of loadedArch.parts) {
        const root = aRoots[part.id];
        if (!root) continue;
        const seenMats = new Set();
        root.traverse((n) => {
          if (!n.isMesh || !n.material || seenMats.has(n.material)) return;
          seenMats.add(n.material);
          const mat = n.material;
          if (!mat.isMeshStandardMaterial || mat.metalness > 0.2) return;
          const y = linearYOf(mat.color);
          if (mat.map && y < 0.55) {
            check(false, `M1: ${archId}.${part.id} mapped stone/plaster #${mat.color.getHexString()} has linear Y=${y.toFixed(5)} < 0.55`);
          }
          // Catch borderline unmapped stone/plaster (like #d2c2a3 at Y=0.54930) that falls below 0.55 and loses its mineral grain map.
          if (!mat.map && y >= 0.40) {
            check(false, `M1: ${archId}.${part.id} light stone/plaster #${mat.color.getHexString()} (Y=${y.toFixed(5)}) is missing texture map`);
          }
        });
      }
    }

    // E. P1 / M4 / M5 / M6 / L1 / L2 Source-Card Accuracy Checks
    const graff = onPage(() => stoneStage.load('upper_city_menorah_graffito'));
    check(
      /Rashi \(Shemos 25:32\) and Rambam.*straight diagonal/i.test(graff.kli.summary.en)
        && !/Rashi Shemos 25:32 curved/i.test(graff.kli.summary.en)
        && /Rashi on Shemos 25:31 describes a box-like base with three descending legs/i.test(graff.kli.summary.en)
        && /רש״י \(שמות כ״ה, ל״ב\) וציור הרמב״ם.*ישרים באלכסון/.test(graff.kli.summary.he)
        && /כמין תיבה ושלוש רגליים יוצאות הימנה למטה/.test(graff.kli.summary.he)
        && !/רש״י שמות כ״ה, ל״ב: קנים מעוגלים/.test(graff.kli.summary.he),
      'P1-02/M4: upper_city_menorah_graffito must align Rashi & Rambam on diagonal branches and accurately note Rashi’s three descending legs (Shemos 25:31)',
    );
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
    const men = onPage(() => stoneStage.load('menorah'));
    const lampsCard = men.parts.find((p) => p.id === 'menorah_lamps');
    check(/Menachos 88b/.test(lampsCard.detail.en) && /Shimon HaTzaddik/.test(lampsCard.detail.en) && /Yoma 39a/.test(lampsCard.detail.en),
      'P1-02/P5-02: menorah_lamps card must cite Menachos 88b and qualify Ner HaMa’aravi per Yoma 39a (Shimon HaTzaddik)');
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH, menorahEmergency: 'non_gold_hollow' });
    const menEm = onPage(() => stoneStage.load('menorah'));
    const lampsEm = menEm.parts.find((p) => p.id === 'menorah_lamps');
    check(!/\bgolden\b/i.test(lampsEm.detail.en) && !/שבעה נרות זהב/.test(lampsEm.detail.he),
      'M4: emergency non_gold_hollow menorah_lamps must not call emergency-metal lamps golden');
    setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
    const aron = onPage(() => stoneStage.load('aron_habris'));
    const argazCard = aron.parts.find((p) => p.id === 'argaz_plishtim');
    const flaskCard = aron.parts.find((p) => p.id === 'shemen_hamishchah_flask');
    check(
      !/Beis HaBechirah 4:1/.test(argazCard.detail.en)
        && /Rashi on Yoma 52b/.test(argazCard.detail.en)
        && !/Rashi on I Shmuel 6:8/.test(argazCard.detail.en)
        && /רש״י יומא נ״ב ע״ב/.test(argazCard.detail.he)
        && /reconstruction/i.test(argazCard.detail.en)
        && /reconstruction/i.test(flaskCard.detail.en),
      'P1-06/L1: argaz_plishtim must cite Rashi on Yoma 52b (not I Shmuel 6:8 or BHB 4:1) and both accessories must label form as reconstruction',
    );
    const goldAltar = onPage(() => stoneStage.load('mizbeach_hazahav'));
    const goldHorns = goldAltar.parts.find((p) => p.id === 'zer_and_karnos');
    const goldHearth = goldAltar.parts.find((p) => p.id === 'hearth_ketores');
    check(/ממנו קרנתיו/.test(goldHorns.detail.he) && !/ממנו יהיו/.test(goldHorns.detail.he),
      'M6: mizbeach_hazahav must quote exact Shemos 30:2 ממנו קרנתיו');
    check(/קערת הגחלים/.test(goldHearth.name.he) && !/מערת הגחלים/.test(goldHearth.name.he) && /Tamid 6:2/.test(goldHearth.detail.en),
      'L2: mizbeach_hazahav hearth_ketores must read קערת הגחלים (not מערת) and label coal pan illustrative per Tamid 6:2');
    const bronzeAltar = onPage(() => stoneStage.load('mishkan_bronze_altar'));
    const bronzeHearth = bronzeAltar.parts.find((p) => p.id === 'hearth');
    check(/ממנו תהיין קרנתיו/.test(bronzeHearth.detail.he) && !/ממנו יהיו/.test(bronzeHearth.detail.he),
      'M6: mishkan_bronze_altar must quote exact Shemos 27:2 ממנו תהיין קרנתיו');
    const shemen = onPage(() => stoneStage.load('shemen_hamishchah'));
    const hinOil = shemen.parts.find((p) => p.id === 'hin_oil_amphora');
    check(!/first-press/i.test(hinOil.detail.en) && !/שמן זית זך/.test(hinOil.detail.he),
      'M5: hin_oil_amphora must not claim unsupported first-press/zach oil specificity for Shemen HaMishchah');
    const shofaros = onPage(() => stoneStage.load('thirteen_shofaros'));
    const shofarHorn = shofaros.parts.find((p) => p.id === 'shofar_horn');
    check(!/non-sacred treasury chests/i.test(shofarHorn.detail.en) && !/של חול/.test(shofarHorn.detail.he),
      'M5: thirteen_shofaros shofar_horn must not make an unsourced categorical non-sacred claim');
    const hearthCard = altarLoaded.parts.find((p) => p.id === 'maarachah_karnos');
    check(!/53 handbreadths \(rounded to 28/i.test(hearthCard.detail.en) && !/53 טפחים \(מעוגל ל־28/.test(hearthCard.detail.he),
      'P1-08: maarachah_karnos card must not confuse 53-tefach height with 28-amah plan width');
    check(!/whitewashed kerb/i.test(hearthCard.detail.en) && !/שפה נמוכה מסוידת/.test(hearthCard.detail.he),
      'P1-04: maarachah_karnos card must not claim a raised whitewashed kerb');

    stoneStage.dispose();
    check(
      (linkedSubs.get('altarWhitewash')?.size ?? 0) === subsBeforeStudio,
      `M2: disposing Studio must unlink all Studio linked soot subscriptions (before=${subsBeforeStudio}, after=${linkedSubs.get('altarWhitewash')?.size ?? 0})`,
    );
    worldStoneTex.dispose();
    worldStoneTex2.dispose();
    for (const mat of worldMatsCache.values()) mat.dispose();
  }
}

stage.dispose();
delete globalThis.document;
check(!live.size, `closing the studio left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);

await vite.close();
if (problems.length) {
  console.error(`FAIL  Keilim craft: ${problems.length} problems\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`PASS  Keilim craft: ${CASES.length} builds of ${ids.length} hero vessels + 76 exploded-view runs (0 overlaps, 0 crossings), unity invariants, Aron camera framing, flush Kevesh/hearth rays, luminance >= 0.55, and ${freed} solids, materials and textures freed over two rounds of switching and comparing`);
process.exit(0);

/**
 * Lishkos HaKodesh: only one building stands on the plot in each reading.
 *
 * The masonry of the default Lishkos lies in the pooled meshes of the outer mount. A reading with other chambers has to
 * take it out of the pool, or two buildings stand in the same place and their walls flicker. This checks that it goes,
 * and that it comes back exactly. `npm run audit:coplanar` counts the overlaps themselves.
 *
 *   node scripts/test-shlishi-coplanar.mjs
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
// The builders paint a few small canvases. What is on them does not matter here.
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };

try {
  const { createMaterialLibrary } = await vite.ssrLoadModule('/src/materials/textures.ts');
  const { buildTempleArchitecture } = await vite.ssrLoadModule('/src/builders/templeArchitecture.ts');
  const { buildSacredVessels } = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
  const { buildShittahVisuals } = await vite.ssrLoadModule('/src/builders/shittahVisuals.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');

  const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const architecture = buildTempleArchitecture(materials).group;
  const vessels = buildSacredVessels(materials).group;
  // The controller moves some Kohanim. Empty groups take their places, each made when it is first missed.
  const kohanim = new THREE.Group();
  const withPeople = (run) => {
    for (const asked = new Set(); ;) {
      try {
        return run();
      } catch (error) {
        const name = /^No figure is named "(.+)"$/.exec(error?.message)?.[1];
        if (!name || asked.has(name)) throw error;
        asked.add(name);
        kohanim.add(Object.assign(new THREE.Group(), { name }));
      }
    }
  };
  const variants = withPeople(() => buildShittahVisuals(materials, { architecture, vessels, kohanim }));
  const show = (options) => withPeople(() => variants.apply({ ...DEFAULT_SHITTAH, ...options }));

  const pool = [];
  for (const area of architecture.children) {
    if (area.name === 'Har HaBayis: outer-coalesced') area.traverse((object) => { if (object.isMesh) pool.push(object); });
  }
  assert.ok(pool.length > 0, 'The outer masonry must be pooled');

  /** Faces of the pool that are drawn, by source, over every level of detail. */
  const faces = () => {
    const found = {};
    for (const mesh of pool) {
      const switched = mesh.parent.userData.detailErrors ? mesh.parent : mesh;
      if (!switched.visible) continue;
      const { index, attributes: { position } } = mesh.geometry;
      const total = (index?.count ?? position.count) / 3;
      let face = 0;
      for (const { end, source } of mesh.spans ?? [{ end: total, source: mesh.userData.sourceId }]) {
        for (; face < end; face++) {
          if (!index || index.getX(face * 3) !== index.getX(face * 3 + 1)) found[source] = (found[source] ?? 0) + 1;
        }
      }
    }
    return found;
  };

  show({});
  const whole = faces();
  const geometries = pool.map((mesh) => mesh.geometry);
  assert.ok(whole.lishkos_hakodesh > 0 && whole.priestly_kitchens > 0, 'The default Lishkos and kitchens must be drawn');

  const { lishkos_hakodesh: _lishkos, priestly_kitchens: _kitchens, ...rest } = whole;
  for (const [lishkosHakodesh, name] of [['ramchal_pillars', 'lishkos_ramchal'], ['malbim_stepped_setbacks', 'lishkos_malbim_setbacks']]) {
    show({ lishkosHakodesh });
    assert.deepEqual(faces(), rest, `${lishkosHakodesh}: only the default Lishkos and kitchens may leave the pool`);
    assert.equal(variants.group.getObjectByName(name)?.visible, true, `${lishkosHakodesh}: its own chambers must stand`);
    show({ lishkosHakodesh, masterLayout: 'ramchal_334x329' });
    assert.equal(faces().lishkos_hakodesh, undefined, `${lishkosHakodesh} in the Ramchal layout: the default Lishkos must stay away`);
    show({});
    assert.ok(pool.every((mesh, i) => mesh.geometry === geometries[i]), `${lishkosHakodesh}: the default masonry must come back`);
    assert.deepEqual(faces(), whole, `${lishkosHakodesh}: every default face must be drawn again`);
  }
  console.log(`  PASS  The default Lishkos HaKodesh (${whole.lishkos_hakodesh} faces) leave the pool in the other readings and return`);
  variants.dispose?.();
} finally {
  await vite.close();
}

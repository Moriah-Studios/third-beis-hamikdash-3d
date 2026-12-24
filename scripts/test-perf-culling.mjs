// Exercise real architecture, portal masks and texture upgrades without a GPU or network.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';
import { withGlobals } from './test-native-app.mjs';

const renderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } };
const vite = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
});

async function checkViews(createMaterialLibrary) {
  const { buildTempleArchitecture } = await vite.ssrLoadModule('/src/builders/templeArchitecture.ts');
  const { VisibilitySet } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const { filmPose } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { SCALE_PIVOT_METERS } = await vite.ssrLoadModule('/src/data/units.ts');
  const library = createMaterialLibrary(renderer, 'medium');
  // Geometry and visibility are independent of the painted pixels.
  for (const mat of Object.values(library)) if (mat.isMaterial) {
    for (const key of ['map', 'normalMap', 'aoMap', 'metalnessMap', 'roughnessMap']) mat[key] = new THREE.Texture();
  }
  const temple = buildTempleArchitecture(library);
  const scene = new THREE.Scene();
  const root = temple.group;
  scene.add(root);
  scene.updateMatrixWorld(true);
  const visibility = new VisibilitySet(scene, renderer);
  visibility.exact = true;
  visibility.detailScale = 1.5;
  visibility.setEra('bayis_shlishi');
  visibility.setAmahScale(1, root);
  visibility.add(root);
  const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  const world = xyz => new THREE.Vector3(...xyz).applyMatrix4(root.matrixWorld);
  const view = ({ position, target, fov = 55 }) => {
    const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.14, 2000);
    camera.position.copy(world(position));
    camera.lookAt(world(target));
    camera.updateMatrixWorld();
    visibility.update(camera, sun, 0.1, 720);
    const draws = [];
    root.traverseVisible(o => {
      if (o.isMesh && o.layers.test(camera.layers)) draws.push(o);
    });
    return draws;
  };
  const outer = o => /outer-coalesced: (limestone|shish|gold)$/.test(o.name);
  const inner = o => /inner-coalesced: (limestone|shish|gold)$/.test(o.name);
  const lamps = draws => draws.reduce((sum, o) => sum + (o.name === 'oilLamp' ? o.count : 0), 0);
  const triangles = draws => draws.reduce((sum, o) => sum + (o.geometry.index ?? o.geometry.attributes.position).count / 3, 0);
  try {
    const full = [];
    root.traverse(o => {
      if (o.isMesh && outer(o) && (!o.parent.userData.detailErrors || o === o.parent.children[0])) full.push(o);
    });
    assert.equal(triangles(full), 277156, 'Retain every full-detail masonry triangle');
    for (const scale of [1, 1.2]) {
      root.scale.setScalar(scale);
      root.position.x = SCALE_PIVOT_METERS[0] * (1 - scale);
      root.updateMatrixWorld(true);
      visibility.setAmahScale(scale, root);
      const overview = view(filmPose(5));
      assert.equal(lamps(overview), 0);
      assert.ok(overview.filter(outer).length <= 16, 'Bound the number of wing draws');
      assert.ok(lamps(view({ ...filmPose(5), fov: 12 })) > 0, 'Keep lamps when zooming');
      const azarah = view(filmPose(25));
      const distant = triangles(azarah.filter(outer));
      assert.ok(distant > 0 && distant < 60000, 'Distant wings should use coarse geometry');
      assert.equal(lamps(azarah), 2 * 114, 'Keep all lamp bodies and flames');
      const ulam = triangles(view(filmPose(44)).filter(inner));
      assert.ok(ulam > 0 && ulam < 20000, 'Keep the shell and cull the distant court');
      for (const t of [53, 66, 68]) {
        const room = view(filmPose(t));
        assert.equal(lamps(room), 0);
        assert.ok(!room.some(o => o.name.includes('coalesced')), 'No court batches behind closed walls');
      }
      const curtain = view(filmPose(66)).filter(o => /: paroches(Back)?$/.test(o.name));
      assert.equal(curtain.length, 2);
      assert.ok(triangles(curtain) < 9000);
      for (const mesh of curtain) {
        const n = mesh.geometry.attributes.normal;
        const v = new THREE.Vector3();
        for (let i = 0; i < n.count; i++) assert.ok(Math.abs(v.fromBufferAttribute(n, i).length() - 1) < 1e-4);
      }
      assert.ok(view({ position: [-59, 7, 0], target: [-52, 7, 0] }).some(inner), 'Open doorway');
      for (const z of [-5, 5]) {
        assert.ok(view({ position: [-47, 6, 0], target: [-48, 20, z] }).some(inner), 'Clerestory');
      }
      visibility.setCutaway(true);
      assert.ok(view(filmPose(66)).some(inner), 'Respect the cutaway');
      visibility.setCutaway(false);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const near = view({ position: [90 * x, 4, 90 * z], target: [112 * x, 4, 112 * z] });
        assert.ok(near.some(o => full.includes(o) && o.parent.userData.detailErrors), 'Nearby wing retains LOD 0');
      }
      console.log('PASS  amah scale', scale, 'Azarah outer', distant, 'Ulam inner', ulam, 'curtain', triangles(curtain));
    }
  } finally {
    visibility.remove(root);
    temple.dispose();
    library.dispose();
  }
}

async function checkOpening(createMaterialLibrary) {
  const photos = await vite.ssrLoadModule('/src/materials/photoTextures.ts');
  const location = { search: '' };
  const decoded = [];
  class Bitmap {
    width = 512;
    height = 512;
    closes = 0;
    close() { this.closes++; }
  }
  const browser = {
    window: { location }, location, ImageBitmap: Bitmap,
    document: { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) },
    fetch: async url => ({ ok: true, blob: async () => url }),
    createImageBitmap: async url => {
      const bitmap = Object.assign(new Bitmap(), { url });
      decoded.push(bitmap);
      return bitmap;
    },
  };
  const count = key => decoded.filter(image => image.url.includes(key)).length;
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const options = { quality: 'medium', progressiveExterior: true, deferInterior: true, deferCharacters: true };
  await withGlobals(browser, async () => {
    const library = createMaterialLibrary(renderer, 'medium');
    let altar;
    try {
      photos.prefetchStage1ExteriorTextures('medium', true);
      const maps = await photos.loadPhotorealisticTextures(library, renderer, options);
      await maps.upgradeExteriorPhotos();
      assert.equal(decoded.length, 13);
      assert.equal(count('altar-whitewash') + count('tashbetz-linen'), 0);
      altar = library.altarWhitewash.clone();
      assert.ok(altar.map.image.data && altar.normalMap.image.data, 'Painted fallback while loading');
      await tick();
      assert.equal(count('altar-whitewash'), 3);
      assert.equal(count('tashbetz-linen'), 0);
      assert.match(altar.map.image.url, /altar-whitewash\.webp$/);
      assert.match(altar.normalMap.image.url, /altar-whitewash-normal\.webp$/);
      assert.match(altar.roughnessMap.image.url, /altar-whitewash-ormh\.webp$/);
      const linen = maps.tashbetzLinen, normal = maps.tashbetzNormal;
      assert.ok(linen.image.data && normal.image.data);
      await Promise.all([maps.loadCharacterPhotos(), maps.loadCharacterPhotos()]);
      assert.equal(count('tashbetz-linen'), 3);
      assert.equal(linen, maps.tashbetzLinen);
      assert.equal(normal, maps.tashbetzNormal);
      assert.match(linen.image.url, /tashbetz-linen\.webp$/);
      assert.match(normal.image.url, /tashbetz-linen-normal\.webp$/);
      assert.equal(new Set(decoded.map(image => image.url)).size, decoded.length);
    } finally {
      altar?.dispose();
      library.dispose();
      photos.disposeSharedDetailMaps();
    }
    const owned = image => /altar-whitewash|tashbetz-linen/.test(image.url);
    assert.ok(decoded.filter(owned).every(image => image.closes === 1), 'Release deferred images once');
    const late = createMaterialLibrary(renderer, 'medium');
    try {
      await photos.loadPhotorealisticTextures(late, renderer, options);
      const fallback = late.altarWhitewash.map;
      photos.disposeSharedDetailMaps();
      await tick();
      assert.equal(late.altarWhitewash.map, fallback);
      assert.ok(decoded.filter(owned).every(image => image.closes === 1), 'Discard late decodes');
    } finally {
      late.dispose();
    }
    console.log('PASS  13 opening maps, deferred altar and linen, linked clones, wardrobe identity and disposal');
  });
}

try {
  const { createMaterialLibrary } = await vite.ssrLoadModule('/src/materials/textures.ts');
  await checkViews(createMaterialLibrary);
  await checkOpening(createMaterialLibrary);
} finally {
  await vite.close();
}

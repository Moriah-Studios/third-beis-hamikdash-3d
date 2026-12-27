/**
 * Leaf cards for the sculpted hillside trees.
 *
 * A tree of the Mikdash Organic Forge (`scripts/baku/author-hero-botanicals-props.mjs`) carries its leaves on flat cards, and
 * the picture on a card says where a leaf is. This module turns such a model into the geometry that the hillside shader
 * reads, and gives the mesh two copies of its own material with that picture in them: one for the wood, which is solid and shows its
 * outer side alone, and one for the leaves, which are cut out and show both sides. Only the `high` and `ultra` tiers load it.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SculptedFoliagePalette } from './sculptedOrnamentLoader';

/** The shader cuts ragged holes in all that is above 0.5. The cards have real leaf edges, and need only the tone of a leaf. */
const LEAF_TONE = 0.49;
/** The leaves are where the red of the occlusion and roughness picture is above this. It is black between them. */
const CUT = 0.34;
/**
 * WebGPU takes the red of an alpha map and nothing else. WebGL multiplies its green with the alpha of the colour picture, which thins
 * the leaves, and more so the farther away they are. This line gives WebGL the same number.
 */
const LEAF_ALPHA = 'diffuseColor.a = opacity * texture2D(alphaMap, vAlphaMapUv).r;';
/** What the scene and the WebGPU port set on a material by hand. `clone()` does not know these fields. */
const BY_HAND = ['onBeforeRender', 'setupFog', 'tbLamps'] as const;

type Pair = [wood: THREE.Material, leaves: THREE.Material];
type Look = { readonly map: THREE.Texture; readonly mask: THREE.Texture; readonly normalMap: THREE.Texture | null; readonly made: Map<THREE.Material, Pair> };
const looks = new WeakMap<THREE.BufferGeometry, Look>();
/** The material that each mesh had before it got leaf cards. */
const plain = new WeakMap<THREE.Mesh, THREE.Material>();

const wide = (attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): THREE.BufferAttribute => {
  const out = new Float32Array(attr.count * size);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = attr.getComponent(i, k);
  return new THREE.BufferAttribute(out, size);
};

/** Returns null for a model without cut-out leaves. The first group of the geometry is the wood, and the second is the leaves. */
export function extractLeafCards(group: THREE.Group, palette: SculptedFoliagePalette): THREE.BufferGeometry | null {
  const meshes: (THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>)[] = [];
  group.updateMatrixWorld(true);
  group.traverse((object) => { if (object instanceof THREE.Mesh) meshes.push(object); });
  const leaves = meshes.find(({ material }) => material.alphaTest > 0 && material.map && material.roughnessMap);
  if (!leaves) return null;
  meshes.sort((a, b) => Number(a.material.alphaTest > 0) - Number(b.material.alphaTest > 0));

  const toRoot = group.matrixWorld.clone().invert();
  const place = new THREE.Matrix4();
  const parts = meshes.map((mesh) => {
    const { attributes: { position, normal, uv, color: shade }, index } = mesh.geometry;
    const part = new THREE.BufferGeometry();
    part.setAttribute('position', wide(position!, 3));
    part.setAttribute('normal', wide(normal!, 3));
    part.applyMatrix4(place.multiplyMatrices(toRoot, mesh.matrixWorld));
    part.setAttribute('uv', wide(uv!, 2));
    part.setIndex(index!.clone());
    part.computeBoundingBox();
    const { min, max } = part.boundingBox!;
    const leafy = mesh.material.alphaTest > 0;
    const [low, high] = leafy ? [palette.canopyLow, palette.canopyHigh] : [palette.barkLow, palette.barkHigh];
    // The picture has its own colour. Divide by its mean, so that the tree has the colour of its grove and of its far versions.
    const mean = (mesh.material.userData.meanColor as number[] | undefined) ?? [1, 1, 1];
    const at = part.getAttribute('position');
    const colors = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const t = (at.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
      const s = shade ? shade.getX(i) : 1;
      for (let k = 0; k < 3; k++) colors[i * 3 + k] = (s * (low[k]! + (high[k]! - low[k]!) * t)) / mean[k]!;
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    part.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(at.count).fill(leafy ? LEAF_TONE : 0), 1));
    return part;
  });
  const merged = mergeGeometries(parts, false);
  const wood = parts.reduce((sum, part, i) => sum + (meshes[i]!.material.alphaTest > 0 ? 0 : part.index!.count), 0);
  for (const part of parts) part.dispose();
  if (!merged) return null;
  merged.addGroup(0, wood, 0);
  merged.addGroup(wood, merged.index!.count - wood, 1);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  const { map, roughnessMap: mask, normalMap } = leaves.material;
  const look: Look = { map: map!, mask: mask!, normalMap, made: new Map() };
  looks.set(merged, look);
  merged.addEventListener('dispose', () => {
    // The pictures belong to the asset library. The copies of the hillside material are ours.
    for (const material of [...look.made.values()].flat()) material.dispose();
    look.made.clear();
  });
  return merged;
}

/**
 * A copy of `source` for the wood or for the leaves. `clone()` leaves out the fields in `BY_HAND`, the defines and the GLSL hooks, so
 * they are handed on here by name. Nothing else is: the listeners of `source` stay with `source`, or the end of a copy would count as
 * its end. The GLSL hooks are asked again at each compile, and a new version of `source` counts as a new version of the copy: the
 * overlay of today's courts changes both while it is on.
 */
function dressed(source: THREE.MeshStandardMaterial, { map, mask, normalMap }: Look, leafy: boolean): THREE.Material {
  const copy = source.clone();
  const given = source as Partial<Record<(typeof BY_HAND)[number], unknown>>;
  for (const key of BY_HAND) if (Object.hasOwn(source, key)) Object.assign(copy, { [key]: given[key] });
  // The overlay gives `source` a new `tsl` record when it comes on, so ask for it each time.
  const userData = Object.defineProperty({ ...source.userData }, 'tsl', { enumerable: true, get: () => source.userData.tsl });
  Object.assign(copy, {
    name: leafy ? 'leaf-cards' : 'leaf-cards-wood', userData, map, normalMap,
    // The define gives the leaves a program of their own.
    defines: leafy ? { ...source.defines, TB_LEAF_CARDS: '' } : { ...source.defines },
    // The material of the near trees shows both sides already.
    side: leafy ? source.side : THREE.FrontSide, alphaMap: leafy ? mask : null, alphaTest: leafy ? CUT : 0,
  });
  if ('isNodeMaterial' in source) {
    // Without this node the port reads the normals of the picture. The mask cuts only the simple trees of other tiers.
    Object.assign(copy, { normalNode: null, maskNode: null });
    return copy;
  }
  copy.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    if (leafy) shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>', LEAF_ALPHA);
  };
  copy.customProgramCacheKey = () => source.customProgramCacheKey();
  let own = 0;
  Object.defineProperty(copy, 'version', { get: () => own + source.version, set: (next: number) => { own = next - source.version; } });
  return copy;
}

/** Give a mesh the materials for the geometry that it now has: wood and leaf cards, or the one material from before. */
export function dressLeafCards(mesh: THREE.Mesh): void {
  const look = looks.get(mesh.geometry);
  const source = plain.get(mesh) ?? (mesh.material as THREE.Material);
  if (!look) {
    if (plain.delete(mesh)) mesh.material = source;
    return;
  }
  plain.set(mesh, source);
  let pair = look.made.get(source);
  if (!pair) {
    const standard = source as THREE.MeshStandardMaterial;
    look.made.set(source, pair = [dressed(standard, look, false), dressed(standard, look, true)]);
  }
  mesh.material = pair;
}

import * as THREE from 'three';
import type { BuiltModule } from '../builders/templeArchitecture';
import { MATERIAL_NAMES, type MaterialLibrary } from './textures';

/**
 * Remember the finish that the library has when the page opens, and give back a way to put a later House in it.
 *
 * A photograph brings the library new maps, and a roughness, a metalness and a tint to go with them. The stone of a House
 * that already stands follows the maps, but keeps the numbers that it was built with (`palette.sync` in templeArchitecture.ts).
 * A House that is built after the photographs would take the new numbers too, and its stone would shine more than the
 * stone that a visitor sees who opens on the Third Beis HaMikdash. Both visitors must see the same House.
 */
export function rememberOpeningFinish(library: MaterialLibrary): (built: BuiltModule) => void {
  const finishOf = ({ roughness, metalness, color }: THREE.MeshStandardMaterial) => ({ roughness, metalness, color: color.clone() });
  const wear = (material: THREE.MeshStandardMaterial, { roughness, metalness, color }: ReturnType<typeof finishOf>): void => {
    material.roughness = roughness;
    material.metalness = metalness;
    material.color.copy(color);
  };
  const sources = MATERIAL_NAMES.map((name) => ({ material: library[name], opening: finishOf(library[name]) }));
  return (built) => {
    const shared = new Set<THREE.Material>(sources.map(({ material }) => material));
    const maps = new Map<THREE.MeshStandardMaterial, THREE.Texture>();
    built.group.traverse((object) => {
      for (const material of [(object as Partial<THREE.Mesh>).material ?? []].flat()) {
        if (!(material instanceof THREE.MeshStandardMaterial) || shared.has(material) || !material.map) continue;
        maps.set(material, material.map);
      }
    });
    const now = sources.map(({ material }) => finishOf(material));
    try {
      for (const { material, opening } of sources) wear(material, opening);
      // A copy whose map is not the one in the library takes everything from the library again, as it did when it was made.
      for (const material of maps.keys()) material.map = null;
      built.syncMaterials();
    } finally {
      // What is still without its map does not follow the library.
      for (const [material, map] of maps) material.map ??= map;
      sources.forEach(({ material }, i) => wear(material, now[i]!));
    }
  };
}

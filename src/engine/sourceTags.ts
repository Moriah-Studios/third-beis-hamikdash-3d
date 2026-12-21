/**
 * Links between the 3D scene and the Torah source entries.
 *
 * A builder tags a group or mesh with `tagSource`. A pointer ray then walks up
 * from whatever it hits to the nearest tag, so a fitting may carry its own
 * entry (the Choshen) inside a larger one (the Kohen Gadol).
 */
import type * as THREE from 'three';
import { SOURCE_MAP } from '../data/sourcesIndex';

/** Tag an object. An id that is not in SOURCE_MAP stops the build of the scene, so no broken link can ship. */
export function tagSource<T extends THREE.Object3D>(object: T, id: string): T {
  if (!Object.hasOwn(SOURCE_MAP, id)) throw new Error(`Unknown Torah source id "${id}" on "${object.name}"`);
  object.userData.sourceId = id;
  return object;
}

/** The nearest tag at or above the object. */
export function sourceIdOf(object: THREE.Object3D | null): string | null {
  for (let at = object; at; at = at.parent) {
    const id: unknown = at.userData.sourceId;
    if (typeof id === 'string' && Object.hasOwn(SOURCE_MAP, id)) return id;
  }
  return null;
}

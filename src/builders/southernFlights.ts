import { polarGridMinHeightAt } from '../engine/scene';
import { southernSteps as stepsOnHill, type MountLayer } from './huldahInteriors';

/** The lowest ground that is drawn at a point of the world, in metres: at either quality, with or without the modern roads. */
const lowestDrawnGround = (x: number, z: number): number => Math.min(polarGridMinHeightAt(x, z, false), polarGridMinHeightAt(x, z, true));

/**
 * `southernSteps` of `huldahInteriors.ts`, carried on down to the ground that is drawn. The builders and the walker take their
 * flights from here.
 *
 * This stands apart because `huldahInteriors.ts` must not import the scene. The scene itself needs that file through
 * `engine/portalCells.ts`, and with such a circle of imports the built app does not start.
 */
export const southernSteps = (layer: MountLayer, bays: 2 | 3, terrain: (x: number, z: number) => number): ReturnType<typeof stepsOnHill> =>
  stepsOnHill(layer, bays, terrain, lowestDrawnGround);

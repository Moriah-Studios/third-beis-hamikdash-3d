// The places and heights of the Shiloach, in metres of the world. The events read them too, and the page of the HUD in the native
// app holds the events, so this file must not import `three`.
/**
 * The mouth of the tunnel at the Shiloach, 31.7709° N, 35.2346° E: the place of the small later pool that visitors see
 * today, some 65 m north-west of the great pool. It is known from the map to about 10 m. The channel is cut 44 cm below the coping. With 30 cm of
 * water that leaves 14 cm of freeboard, and two shallow steps onto the dry side.
 */
export const SHILOACH = { x: -134, z: 797, bed: -107.32, rim: -106.88 };
/**
 * The great stepped pool that Reich and Shukron dug from 2004 on: the edges of its water steps, and its heights. Its middle is
 * at about 31.7705° N, 35.2351° E. The real pool is turned about 40° to these axes, and only its north-eastern side is dug.
 */
export const SHILOACH_POOL = {
  x0: -112.6, x1: -57.6, z0: 812.6, z1: 868.6, x: -85.1, z: 840.6, coping: 3,
  rim: SHILOACH.rim, water: SHILOACH.rim - 3.6, floor: SHILOACH.rim - 5.8,
} as const;
/** Where the water crosses the northern coping of the great pool. */
export const SHILOACH_INLET = { x: -100, z: SHILOACH_POOL.z0 - SHILOACH_POOL.coping } as const;
/** The foundations at the Shiloach go down to here, at least 2.8 m below every net of the ground. */
export const SHILOACH_FOOT = -120;
/** Water level of the small basin behind the dam, before the great pool was cut. */
export const LOWER_BASIN_WATER = SHILOACH.rim - 1.4;

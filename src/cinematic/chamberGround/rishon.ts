/**
 * Where a walker stands or stops round the House of Shlomo: the Yatzi'a. The numbers are those of `builders/chambers/rishon.ts`.
 *
 * The solids come from `flythrough.ts`, which imports this file. So use its helpers only within functions, never while the module loads.
 */
import type { ShittahOptions } from '../../data/shittahDefaults';
import { body, drum } from '../flythrough';
import type { Solid } from '../flythrough';

/** The House wall with the three storeys of the Yatzi'a against it (I Melachim 6:5–10). `x0` and `x1` are the ends of the House. */
export function yatziaGround(x0: number, x1: number, stairs: ShittahOptions['rishonYatziaStairs']): Solid[] {
  return [
    // The stair of 6:8 stands out from the south wall: a round tower (Rashi), or a bay with openings in the floors (Radak).
    stairs === 'radak_arubah' ? body(-78, -70, 23, 25.3, 0, 15.4) : drum(-74, 23, 2.3, 0, 16.6),
    body(x0 - 7, -58, 10, 16, 0, 30), body(x0 - 7, -58, -16, -10, 0, 30),
    body(x0 - 7, x1, 16, 23, 0, 15), body(x0 - 7, x1, -23, -16, 0, 15), body(x0 - 7, -134, -10, 10, 0, 30),
  ];
}

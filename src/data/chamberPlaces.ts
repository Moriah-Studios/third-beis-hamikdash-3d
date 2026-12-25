/**
 * The places under the ground that portal culling must know when the page starts (`engine/portalCells.ts`, `engine/visibility.ts`).
 * `chamberCatalog.ts` builds its rows from the same boxes. That list is too long for the first download, so nothing
 * that is loaded at the start may import it. All numbers are amos, in the axes of the model.
 */
import type { Bounds } from './dimensions'
import { MOKED_TURN } from './eraLayout'
import { HERODIAN_AMOS } from './herodianMount'

type Pair = readonly [number, number]
const box = (x: Pair, y: Pair, z: Pair): Bounds => ({ x, y, z })

/** Kept with `MATMONIYOS_BOUNDS` in builders/matmoniyosCutaway.ts. */
export const MATMONIYOS: Bounds = box([-130.6, -109.5], [-12.4, -5.6], [-6.8, 13.5])

const [tadiX, tadiZ] = HERODIAN_AMOS.tadi
/** The way out of the passage under Beis HaMoked through the Tadi Gate (Middos 1:9). The last eight treads climb above the level vault. */
export const MOKED_TADI = {
  x: tadiX, end: tadiZ + 2, stairStart: tadiZ + 10, bend: -246, floor: -8.55, half: 1.8,
  steps: 8, tread: 0.9, rise: 0.65,
} as const

/** Beis HaMoked of the Second Temple. */
export const MOKED = {
  /** From the wall in the Chel to the wall in the Azarah. */
  hall: box([-89.8, -70.2], [16.05, 49], [-77.2, -59.2]),
  /** The corner room with the open stair down to the Tevilah. */
  stair: box([-89.8, -85], [MOKED_TURN.landing, 22], [-77.2, -71.2]),
  mesibah: [
    ...MOKED_TURN.holes.map(([west, east, north, south], i) => box([west, east], [i ? 2.85 : MOKED_TURN.landing, i ? MOKED_TURN.soffit : 23], [north, south])),
    box([-86.2, -73], [2.85, 14.8], [-79, -76.4]),
    box([-73, -70.4], [2.85, 8.8], [-79, -73.6]),
    box([-91, -73], [-8.55, 8.8], [-76.2, -73.6]),
    box([-98, -87.4], [-8.55, -2.2], [-99.6, -96]),
  ],
  tevilah: [box([-108, -96], [-8.55, -2.2], [-106, -92]), box([-106.5, -101.5], [-10.55, -8.55], [-101.5, -96.5])],
  kisei: box([-106, -103], [-8.55, -2.6], [-109.6, -106]),
  tadi: [
    box([-91, -87.4], [-8.55, -2.2], [-249.6, -76.2]),
    box([-87.4, tadiX + 1.8], [-8.55, -2.2], [-249.6, -246]),
    box([tadiX - 1.8, tadiX + 1.8], [-8.55, -2.2], [tadiZ + 2, -249.6]),
    box([tadiX - 1.8, tadiX + 1.8], [-8.55, 0.5], [MOKED_TADI.end, MOKED_TADI.stairStart]),
  ],
} as const satisfies Record<string, Bounds | readonly Bounds[]>

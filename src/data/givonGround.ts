import { AMAH } from './dimensions'
import { GIVON_DEM } from './earlyErasDem'

/**
 * The ground of Givon (el-Jib) in base amos of 48 cm, in world space. Only the Sanctuary takes the selected amah.
 *
 * The hill is the real one (`GIVON_DEM`), with its measured summit under the Chatzer and Nabi Samwil on the south-south-west skyline.
 * What people levelled is illustrative: the place of the court, the rock terrace of the pool, the floors of the houses and
 * the terraces of the fields. So is the place of the court on the summit: no source fixes it.
 */

/**
 * Pritchard (1957). Only the upper 10.8 m are open. The split of the 79
 * steps, angular sweep and bearing of the lower passage are illustrative.
 * All dimensions here stay in base amos, independent of the Temple scale.
 */
export const GIVON_POOL = {
  x: -115, z: 118, rim: -8.6, radius: 5.65 / AMAH, width: 1.5 / AMAH, rail: 0.5 / AMAH,
  steps: 79, spiralSteps: 35, depth: 10.8 / AMAH, waterDepth: 24.6 / AMAH,
  start: -3 * Math.PI / 4, tread: 0.48 / AMAH,
} as const
const pool = GIVON_POOL
const mouthAngle = Math.asin(pool.width / 2 / pool.radius)
const turn = (Math.PI / 2 - mouthAngle - pool.start) / (pool.spiralSteps - 1)
const mouth = Math.sqrt(pool.radius ** 2 - (pool.width / 2) ** 2)
const run = pool.steps - pool.spiralSteps
const startZ = pool.z + mouth
const endZ = startZ + run * pool.tread
/** The stair opens out into a dry drawing ledge. Beyond its lip the rock drops into the water. */
export const GIVON_TUNNEL = {
  startZ, endZ, clearance: 5.4, chamberHalf: 3.6, flare: 2, lipZ: endZ + 5, backZ: endZ + 10,
} as const

/** Clear half span through the splayed entrance to the chamber. */
export function givonTunnelHalf(z: number): number {
  const t = GIVON_TUNNEL
  const f = Math.min(1, Math.max(0, (z - t.endZ) / t.flare))
  return pool.width / 2 + f * (t.chamberHalf - pool.width / 2)
}

/** The roof slopes continuously over the steps, then rises over the water. */
export function givonVaultY(z: number): number {
  const t = GIVON_TUNNEL
  const drop = (pool.waterDepth - pool.depth) * Math.min(1, Math.max(0, (z - t.startZ) / (t.endZ - t.startZ)))
  return pool.rim - pool.depth - drop + t.clearance + Math.min(1, Math.max(0, (z - t.endZ) / t.flare))
}

/** The last wedge is a landing. Its outer chord is the tunnel threshold. */
export const givonStairAngle = (i: number): number =>
  i === pool.spiralSteps ? Math.PI / 2 + mouthAngle : pool.start + i * turn

export function givonStepY(i: number): number {
  const n = i + 1
  return pool.rim - (n <= pool.spiralSteps ? n * pool.depth / pool.spiralSteps
    : pool.depth + (n - pool.spiralSteps) * (pool.waterDepth - pool.depth) / run)
}

/** Tread centers in world-space base amos, indexed from zero. */
export function givonStepCenter(i: number): readonly [number, number, number] {
  if (i >= pool.spiralSteps) return [pool.x, givonStepY(i), GIVON_TUNNEL.startZ + (i - pool.spiralSteps + 0.5) * pool.tread]
  const a = (givonStairAngle(i) + givonStairAngle(i + 1)) / 2
  const r = pool.radius - pool.width / 2
  return [pool.x + r * Math.cos(a), givonStepY(i), pool.z + r * Math.sin(a)]
}

/** Select the underground level only below the roof. The town remains walkable overhead. */
export function givonTunnelFloor(x: number, z: number, height: number): number | null {
  const t = GIVON_TUNNEL
  if (z < t.startZ || z > t.lipZ || Math.abs(x - pool.x) > givonTunnelHalf(z)) return null
  const floor = givonStepY(Math.min(pool.steps - 1, pool.spiralSteps + Math.floor((z - t.startZ) / pool.tread)))
  return height <= givonVaultY(z) ? floor : null
}

type Point = readonly [x: number, z: number]
const stairApproach = (offset: number): Point => {
  const a = givonStairAngle(0.5)
  return [pool.x + (pool.radius + offset) * Math.cos(a), pool.z + (pool.radius + offset) * Math.sin(a)]
}

/** The beaten paths: from the gate of the Chatzer round to the head of the pool stairs, on into the town, and down the east slope. */
export const GIVON_PATHS: readonly (readonly Point[])[] = [
  [[-37, 0], [-8, 2], [16, 10], [31, 34], [22, 62], [-10, 84], [-50, 98], [-84, 111], [-101, 118],
    [-100, 106], [-112, 102], [-122, 102], stairApproach(3), stairApproach(0.1)],
  [[-101, 118], [-86, 138], [-104, 153], [-140, 155], [-168, 146], [-178, 122], [-200, 104]],
  [[-104, 153], [-108, 182], [-128, 214], [-120, 270]],
  [[16, 10], [48, 28], [80, 62], [112, 58], [140, 20], [196, 8], [262, 40], [340, 66]],
]

/** Houses of the lower town, with the turn about the upright axis. The door looks along local -X. `kind` and `size` choose the shape. */
export interface GivonHouse { readonly x: number; readonly z: number; readonly turn: number; readonly kind: 0 | 1 | 2; readonly size: number }
export const GIVON_HOUSES: readonly GivonHouse[] = [
  { x: -192, z: 128, turn: 3.0, kind: 1, size: 0.9 },
  { x: -186, z: 158, turn: 3.7, kind: 0, size: 0.86 },
  { x: -214, z: 150, turn: 3.3, kind: 2, size: 0.84 },
  { x: -221, z: 118, turn: 3.75, kind: 0, size: 0.8 },
  { x: -160, z: 176, turn: 4.75, kind: 0, size: 0.9 },
  { x: -134, z: 172, turn: 4.6, kind: 2, size: 0.84 },
  { x: -186, z: 186, turn: 3.95, kind: 1, size: 0.82 },
  { x: -156, z: 204, turn: 3.2, kind: 1, size: 0.86 },
  { x: -88, z: 170, turn: 5.5, kind: 1, size: 0.9 },
  { x: -84, z: 198, turn: 0.35, kind: 0, size: 0.84 },
  { x: -62, z: 150, turn: 0.6, kind: 2, size: 0.82 },
  { x: -58, z: 124, turn: 5.1, kind: 0, size: 0.84 },
  { x: -98, z: 224, turn: 0.2, kind: 2, size: 0.82 },
]

const smooth = (x: number, from: number, to: number): number => {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1)
  return t * t * (3 - 2 * t)
}
/** 1 on the edge of an oval with square shoulders, less inside it. */
const oval = (x: number, z: number, cx: number, cz: number, halfX: number, halfZ: number): number =>
  (((x - cx) / halfX) ** 4 + ((z - cz) / halfZ) ** 4) ** 0.25

/** At most 1 on the level summit, on which the court, those who come to it, and the pyre of the Parah Adumah east of it stand at every size of the amah. */
export const givonSummit = (x: number, z: number): number => oval(x, z, -50.5, 0, 122.5, 48)
/** At most 1 on the bare rock terrace with the pool, the cellars and the vats. */
export const givonRock = (x: number, z: number): number => oval(x, z, GIVON_POOL.x - 14, GIVON_POOL.z + 4, 37, 25)

/** Amos to the nearest beaten path. */
export function givonPathDistance(x: number, z: number): number {
  let least = Infinity
  for (const path of GIVON_PATHS) for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!, [bx, bz] = path[i]!
    const t = Math.min(Math.max(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0), 1)
    least = Math.min(least, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)))
  }
  return least
}

/** The top of el-Jib is 38 m west and 6 m north of the middle of the table. These metres bring it under the court. */
const [EAST, SOUTH] = [24, 10]
/** The hill before anyone built there. The table has a point every 75 m, so small swells are added between them. */
function bare(x: number, z: number): number {
  const swell = 0.9 * Math.sin(x / 23 + z / 41 + 1.3) * Math.sin(z / 19 - x / 67) + 0.5 * Math.sin(x / 11.3 - z / 14.7) * Math.sin(z / 9.1 + x / 31)
  const far = smooth(Math.hypot(x + 69, z), 260, 700)
  const spurs = far * (7 * Math.sin(x / 74 + z / 119) * Math.sin(z / 61 - x / 143 + 0.8) + 3 * Math.sin(x / 33 - z / 47))
  return GIVON_DEM.heightAt(x * AMAH - EAST, z * AMAH - SOUTH) / AMAH + swell + spurs
}

function levelled(x: number, z: number): number {
  const summit = smooth(givonSummit(x, z), 1, 1.7)
  const hill = summit === 0 ? 0.04 : summit === 1 ? bare(x, z) : 0.04 + (bare(x, z) - 0.04) * summit
  const rock = smooth(givonRock(x, z), 1, 1.75)
  return rock === 1 ? hill : GIVON_POOL.rim + (hill - GIVON_POOL.rim) * rock
}

let floors: readonly number[] | undefined
/** The surface of the hill, without the shaft of the pool and without the terraces of the fields. */
export function givonHillside(x: number, z: number): number {
  let y = levelled(x, z)
  if (x < -245 || x > -34 || z < 96 || z > 248) return y
  floors ??= GIVON_HOUSES.map((house) => levelled(house.x, house.z))
  for (let i = 0; i < GIVON_HOUSES.length; i++) {
    const house = GIVON_HOUSES[i]!
    const away = Math.hypot(x - house.x, z - house.z)
    if (away < 16) y += (floors[i]! - y) * (1 - smooth(away, 8.5, 16))
  }
  return y
}

/** Between two walls of the fields the hill falls this far, in amos. */
export const GIVON_TERRACE_STEP = 4.8
/** The wall of a field where the hill passes one of the levels: 0 where there is none, and up to 1.8 amos. It fades out along its line, so no wall stops short. */
export function givonTerraceWall(x: number, z: number): number {
  const reach = 1 - smooth(Math.hypot(x + 90, z - 60), 330, 420)
  if (reach === 0) return 0
  const kept = smooth(Math.sin(x / 47 + 0.7) * Math.sin(z / 53 - x / 130 + 1.9) + 0.35 * Math.sin(x / 19 + z / 27), -0.25, 0.1)
  if (kept === 0) return 0
  let near = 1
  if (x > -245 && x < -34 && z > 96 && z < 248) for (const house of GIVON_HOUSES) near = Math.min(near, smooth(Math.hypot(x - house.x, z - house.z), 17, 22))
  return 1.8 * reach * kept * near * smooth(givonSummit(x, z), 1.12, 1.3) * smooth(givonRock(x, z), 1.45, 1.75) * smooth(givonPathDistance(x, z), 4, 9)
}

// Keep a shoulder clear of the rock rail, solid shaft wall and tunnel jambs.
export function givonPoolBlocked(x: number, z: number, feet: number): boolean {
  const p = pool
  const dx = x - p.x, dz = z - p.z
  if (givonTunnelFloor(x, z, feet) !== null) return Math.abs(dx) > givonTunnelHalf(z) - 0.45
  const r = Math.hypot(dx, dz)
  if (r > p.radius + 1.55) return false
  if (r < p.radius - p.width + 0.45) return true
  const a = Math.atan2(dz, dx)
  if (r >= p.radius - 0.42) {
    if (Math.abs(a - givonStairAngle(0.5)) < 0.12 && feet >= p.rim - 1) return false
    if (Math.abs(dx) < p.width / 2 - 0.45 && dz > 0 && feet <= p.rim - p.depth + 0.7) return false
    return true
  }
  return a < p.start || a >= givonStairAngle(p.spiralSteps)
}

export function givonGround(x: number, z: number, height = Infinity): number {
  const underground = givonTunnelFloor(x, z, height)
  if (underground !== null) return underground
  const p = pool
  const dx = x - p.x, dz = z - p.z
  const r2 = dx * dx + dz * dz
  if (r2 < p.radius ** 2) {
    const angle = Math.atan2(dz, dx)
    if (r2 < (p.radius - p.width) ** 2 || angle < p.start || angle >= givonStairAngle(p.spiralSteps)) return p.rim - p.depth
    return givonStepY(Math.min(p.spiralSteps - 1, Math.floor((angle - p.start) / turn)))
  }
  const y = givonHillside(x, z)
  // Behind its wall a field is level until it meets the slope again.
  const foot = (Math.floor(y / GIVON_TERRACE_STEP - 0.5) + 0.5) * GIVON_TERRACE_STEP
  if (y - foot >= 1.8) return y
  return Math.max(y, foot + givonTerraceWall(x, z))
}

/** True where the walls of a house stand, widened by `margin` amos. */
export function insideGivonHouse(x: number, z: number, margin = 0): boolean {
  if (x < -245 || x > -34 || z < 96 || z > 248) return false
  return GIVON_HOUSES.some((house) => {
    const dx = x - house.x, dz = z - house.z
    const [c, s] = [Math.cos(house.turn), Math.sin(house.turn)]
    const [u, v] = [(dx * c - dz * s) / house.size, (dx * s + dz * c) / house.size]
    return Math.abs(u) < 7.4 + margin / house.size && Math.abs(v) < 8.6 + margin / house.size
  })
}

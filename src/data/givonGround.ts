import { AMAH } from './dimensions'

// Terrain uses the base 48 cm grid in world space. Only the Sanctuary takes the selected amah.
// Location relative to the Ohel is illustrative. The lower tunnel is outside the reconstruction.
export const GIVON_POOL = {
  x: -55, z: 55, rim: -2.96, radius: 5.65 / AMAH, width: 3.6, steps: 79, depth: 25 / AMAH,
} as const

/** One turn in plan, starting on the east. The last landing is separated from the first by a rock face. */
export function givonGround(x: number, z: number): number {
  const p = GIVON_POOL
  const dx = x - p.x, dz = z - p.z
  const r2 = dx * dx + dz * dz
  if (r2 < p.radius ** 2) {
    if (r2 < (p.radius - p.width) ** 2) return p.rim - p.depth
    const angle = Math.atan2(dz, dx)
    const step = Math.floor((angle < 0 ? angle + 2 * Math.PI : angle) * p.steps / (2 * Math.PI))
    return p.rim - (step + 1) * p.depth / p.steps
  }
  const side = Math.abs(z)
  const terrace = side < 37 ? 0.04 : side < 43 ? 0.04 - (Math.floor(side) - 36) * 0.5 : p.rim
  const distance = Math.max(Math.abs(x + 75) - 142, side - 85, 0)
  if (distance === 0) return terrace
  const slope = Math.min(distance / 190, 1)
  return terrace * (1 - slope) - 37 * slope + slope * (25 * Math.cos(x / 62 + z / 47) + 19 * Math.sin(z / 39)
    + 8 * Math.sin(x / 20 + z / 25) + 62 * Math.exp(-(((z - 430) / 142) ** 2)))
}

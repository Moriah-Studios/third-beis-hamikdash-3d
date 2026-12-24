/**
 * A square table of real ground heights, north up. `scripts/fetch-real-dem.mjs` writes the tables into
 * `jerusalemDem.ts` and `earlyErasDem.ts`. This module holds no heights, so any module may import it.
 */
export interface DemGrid {
  /** Metres from the middle to each edge. */
  readonly half: number
  /** Points along each side. */
  readonly size: number
  /** Decimetres above the datum of the place. Row 0 is the north edge (-Z), and column 0 the west edge (-X). */
  readonly decimetres: Int16Array
  /** Metres above the datum at `x` metres east and `z` metres south of the middle. The edge continues outside the table. */
  heightAt(x: number, z: number): number
}

/** The reverse of `encode` in `scripts/fetch-real-dem.mjs`. */
function decode(text: string, size: number): Int16Array {
  const bytes = atob(text)
  const count = size * size
  if (bytes.length !== count * 2) throw new Error(`A table of ${size} by ${size} heights has ${bytes.length} bytes`)
  const out = new Int16Array(count)
  for (let i = 0; i < count; i++) {
    const delta = bytes.charCodeAt(i) | bytes.charCodeAt(count + i) << 8
    out[i] = delta + (i % size ? out[i - 1]! : i ? out[i - size]! : 0)
  }
  return out
}

/** Catmull-Rom weights: the surface passes through every point of the table and has no creases between them. */
const cubic = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))

/** The text is read when the first height is asked for. */
export function demGrid(half: number, size: number, text: string): DemGrid {
  let table: Int16Array | null = null
  const last = size - 1
  const toCell = last / (2 * half)
  const along = (t: Int16Array, row: number, col: number, u: number): number => {
    const start = Math.min(Math.max(row, 0), last) * size
    return cubic(t[start + Math.max(col - 1, 0)]!, t[start + col]!, t[start + Math.min(col + 1, last)]!, t[start + Math.min(col + 2, last)]!, u)
  }
  return {
    half,
    size,
    get decimetres() { return table ??= decode(text, size) },
    heightAt(x, z) {
      const t = table ??= decode(text, size)
      const px = Math.min(Math.max((x + half) * toCell, 0), last)
      const pz = Math.min(Math.max((z + half) * toCell, 0), last)
      const col = Math.min(Math.floor(px), last - 1), row = Math.min(Math.floor(pz), last - 1)
      const u = px - col
      return cubic(along(t, row - 1, col, u), along(t, row, col, u), along(t, row + 1, col, u), along(t, row + 2, col, u), pz - row) / 10
    },
  }
}

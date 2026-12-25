import { GIHON, OPEN_STAIRS, SHILOACH, SHILOACH_INLET, SHILOACH_RUNNEL, stairRun } from '../data/chizkiyahuTunnel';

// The mouth of the tunnel opens in a cut face, at the foot of a shoulder of
// rock that covers the last 40 m of the vault. The polar grid alone is too
// coarse for both. Describe the shoulder and the face as planes. Intersect
// them with each LOD, so the height query and the drawn surface have exactly
// the same breaks, even at the lip over the mouth.
type Point = [number, number, number];
type Plane = (x: number, z: number) => number;
export const SHILOACH_OPENING_HALF = 0.64;
const faceHeight = -82.6, faceSlope = 52;
export const shiloachFaceZ = (y: number) => SHILOACH.z + (faceHeight - y) / faceSlope;
// In metres over the rim of the pool (-86.2 here), `east` and `north` of the mouth.
const plane = (up: number, east: number, north: number): Plane => (x, z) =>
  -86.2 + up + (x - SHILOACH.x) * east + (SHILOACH.z - z) * north;
const slopes: Plane[] = [
  // The lip over the mouth and the rise behind it, then the flat back of the shoulder.
  plane(2.82, -0.045, 0.2),
  plane(3.2, 0.03, 0.155),
  plane(6.5, -0.03, 0.01),
  // Its western flank ends short of the Stepped Road. The eastern one is longer and breaks once.
  plane(14.2, 2.4, 0.03),
  plane(8.1, -0.36, 0.02),
  plane(9.9, -0.52, -0.01),
  (_x, z) => faceHeight - (z - SHILOACH.z) * faceSlope,
];
const [WEST, EAST, NORTH, SOUTH] = [SHILOACH.x - 7, SHILOACH.x + 26, SHILOACH.z - 62, SHILOACH.z + 0.4];

export function shiloachTerrain(x: number, z: number, y: number) {
  if (z < NORTH || z > SOUTH || x < WEST || x > EAST) return y;
  let rock = Infinity;
  for (const plane of slopes) rock = Math.min(rock, plane(x, z));
  return Math.max(y, rock);
}

export function refinePoolRim(positions: Float32Array, layers: Uint32Array[][]) {
  const extra: number[] = [];
  const point = (i: number): Point => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
  // Split a convex polygon at a plane, preserving winding on both sides.
  function split(poly: Point[], distance: (x: number, y: number, z: number) => number) {
    const inside: Point[] = [], outside: Point[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
      const u = distance(...a), v = distance(...b);
      if (u >= 0) inside.push(a);
      if (u <= 0) outside.push(a);
      if (u * v < 0) {
        const t = u / (u - v);
        const p: Point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
        inside.push(p);
        outside.push(p);
      }
    }
    return [inside, outside] as const;
  }
  for (const tiles of layers) tiles.forEach((tile, k) => {
    const out: number[] = [];
    const emit = (poly: Point[], plane?: Plane) => {
      if (poly.length < 3) return;
      const base = (positions.length + extra.length) / 3;
      for (const [x, y, z] of poly) extra.push(x, plane ? plane(x, z) : y, z);
      for (let j = 2; j < poly.length; j++) out.push(base, base + j - 1, base + j);
    };
    let start = 0;
    for (let i = 0; i < tile.length; i += 3) {
      const a = tile[i]!, b = tile[i + 1]!, c = tile[i + 2]!;
      const za = positions[a * 3 + 2]!, zb = positions[b * 3 + 2]!, zc = positions[c * 3 + 2]!;
      if (Math.max(za, zb, zc) < NORTH || Math.min(za, zb, zc) > SOUTH) continue;
      const xa = positions[a * 3]!, xb = positions[b * 3]!, xc = positions[c * 3]!;
      if (Math.max(xa, xb, xc) < WEST || Math.min(xa, xb, xc) > EAST) continue;
      let low = [point(a), point(b), point(c)];
      const unchanged: Point[][] = [];
      for (const plane of slopes) {
        const [below, above] = split(low, (x, y, z) => plane(x, z) - y);
        unchanged.push(above);
        low = below;
      }
      if (low.length < 3) continue;
      out.push(...tile.subarray(start, i));
      start = i + 3;
      for (const poly of unchanged) emit(poly);
      // Only the lowest plane at each point forms the new ground.
      for (const plane of slopes) {
        let patch = low;
        for (const other of slopes) {
          if (other !== plane) patch = split(patch, (x, _, z) => other(x, z) - plane(x, z))[0];
        }
        emit(patch, plane);
      }
    }
    if (start) tiles[k] = Uint32Array.from(out.concat(Array.from(tile.subarray(start))));
  });
  const refined = new Float32Array(positions.length + extra.length);
  refined.set(positions);
  refined.set(extra, positions.length);
  return refined;
}

// The ground is level just below the rim there, which is higher than the bed of the open channel. So it is cut away under the
// whole channel, and the stone of the kerbs covers the edges of the cut.
const [, [, bendZ]] = SHILOACH_RUNNEL;
const openings = [
  [GIHON.x - 0.65, GIHON.x + 0.65, GIHON.entry, GIHON.entry + OPEN_STAIRS * stairRun],
  [SHILOACH.x - SHILOACH_OPENING_HALF, SHILOACH.x + SHILOACH_OPENING_HALF, SHILOACH.z, bendZ - SHILOACH_OPENING_HALF],
  [SHILOACH.x - SHILOACH_OPENING_HALF, SHILOACH_INLET.x + SHILOACH_OPENING_HALF, bendZ - SHILOACH_OPENING_HALF, bendZ + SHILOACH_OPENING_HALF],
  [SHILOACH_INLET.x - SHILOACH_OPENING_HALF, SHILOACH_INLET.x + SHILOACH_OPENING_HALF, bendZ + SHILOACH_OPENING_HALF, SHILOACH_INLET.z],
] as const;

/**
 * Subtract the stairwell and the open channel from the actual polar triangles. A vertex
 * mask would miss both on coarse ground. Keep the undisturbed tiles for eras
 * without the tunnel. New vertices interpolate the same edge on grade changes.
 */
export function cutTunnelOpenings(positions: Float32Array, fine: Uint32Array[], coarse: Uint32Array[]) {
  const extra: number[] = [];
  const edges: [number, number, number][] = [];
  const coord = (i: number) => i < positions.length ? positions[i]! : extra[i - positions.length]!;
  function intersect(a: number, b: number, t: number) {
    const id = (positions.length + extra.length) / 3;
    for (let k = 0; k < 3; k++) extra.push(coord(3 * a + k) * (1 - t) + coord(3 * b + k) * t);
    edges.push([a, b, t]);
    return id;
  }
  function cutTile(tile: Uint32Array): Uint32Array {
    let out: number[] | undefined;
    let start = 0;
    for (let i = 0; i < tile.length; i += 3) {
      const a = tile[i]!, b = tile[i + 1]!, c = tile[i + 2]!;
      const za = positions[3 * a + 2]!, zb = positions[3 * b + 2]!, zc = positions[3 * c + 2]!;
      if (Math.max(za, zb, zc) < GIHON.entry || Math.min(za, zb, zc) > SHILOACH_INLET.z) continue;
      const xa = positions[3 * a]!, xb = positions[3 * b]!, xc = positions[3 * c]!;
      // One large triangle can lie over two stretches of the channel. What the first cut leaves goes through the next.
      let parts: number[][] | undefined;
      for (const [left, right, north, south] of openings) {
        if (Math.max(xa, xb, xc) <= left || Math.min(xa, xb, xc) >= right ||
            Math.max(za, zb, zc) <= north || Math.min(za, zb, zc) >= south) continue;
        const kept: number[][] = [];
        for (let polygon of parts ?? [[a, b, c]]) {
          // Keep the outside half after each cut. Only the last inside polygon is discarded.
          for (const [axis, limit, sign] of [[0, left, 1], [0, right, -1], [2, north, 1], [2, south, -1]] as const) {
            const inside: number[] = [], outside: number[] = [];
            for (let j = 0; j < polygon.length; j++) {
              const p = polygon[j]!, q = polygon[(j + 1) % polygon.length]!;
              const u = sign * (coord(3 * p + axis) - limit), v = sign * (coord(3 * q + axis) - limit);
              if (u >= 0) inside.push(p);
              if (u <= 0) outside.push(p);
              if (u * v < 0) {
                const id = intersect(p, q, u / (u - v));
                inside.push(id);
                outside.push(id);
              }
            }
            if (outside.length > 2) kept.push(outside);
            polygon = inside;
            if (polygon.length < 3) break;
          }
        }
        parts = kept;
      }
      if (!parts) continue;
      out ??= [];
      out.push(...tile.subarray(start, i));
      start = i + 3;
      for (const polygon of parts) for (let j = 2; j < polygon.length; j++) out.push(polygon[0]!, polygon[j - 1]!, polygon[j]!);
    }
    return out ? Uint32Array.from(out.concat(Array.from(tile.subarray(start)))) : tile;
  }
  const tiles = fine.map(cutTile), coarseTiles = coarse.map(cutTile);
  const expanded = new Float32Array(positions.length + extra.length);
  expanded.set(positions);
  expanded.set(extra, positions.length);
  function refresh(values: Float32Array) {
    let i = positions.length;
    for (const [a, b, t] of edges) {
      for (let k = 0; k < 3; k++) values[i++] = values[3 * a + k]! * (1 - t) + values[3 * b + k]! * t;
    }
  }
  return { tiles, coarseTiles, expanded, refresh };
}

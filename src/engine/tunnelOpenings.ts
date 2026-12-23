import { COVER_START, GIHON, SHILOACH, stairRun } from '../data/chizkiyahuTunnel';

const openings = [
  [GIHON.x - 0.65, GIHON.x + 0.65, GIHON.entry, GIHON.entry + 20 * stairRun],
  [SHILOACH.x - 1.05, SHILOACH.x + 1.05, COVER_START, SHILOACH.z],
] as const;

/**
 * Subtract the stairwell and outlet from the actual polar triangles. A vertex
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
      if (Math.max(za, zb, zc) < GIHON.entry || Math.min(za, zb, zc) > SHILOACH.z) continue;
      const xa = positions[3 * a]!, xb = positions[3 * b]!, xc = positions[3 * c]!;
      for (const [left, right, north, south] of openings) {
        if (Math.max(xa, xb, xc) <= left || Math.min(xa, xb, xc) >= right ||
            Math.max(za, zb, zc) <= north || Math.min(za, zb, zc) >= south) continue;
        out ??= [];
        out.push(...tile.subarray(start, i));
        start = i + 3;
        // Emit the outside half after each cut. Only the last inside polygon is discarded.
        let polygon = [a, b, c];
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
          for (let j = 2; j < outside.length; j++) out.push(outside[0]!, outside[j - 1]!, outside[j]!);
          polygon = inside;
        }
        break;
      }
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

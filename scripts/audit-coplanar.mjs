#!/usr/bin/env node
/**
 * Offline audit of coplanar faces that fight for the same depth (Z-fighting).
 *
 * Builds the Third Beis HaMikdash, its vessels and the earlier eras through Vite SSR (no browser), and looks for two
 * drawn faces that lie in one plane, face the same way, overlap, and do not look the same. The depth test cannot
 * choose between such faces, so they flicker as the camera moves.
 *
 * It only reports. It never moves a vertex or a plane: the measures of the model come from the sources
 * (CONSTITUTION.md), and `weldIndexedGeometry` needs bit-exact seams. Repair a finding by hand in its builder.
 *
 * Usage:
 *   node scripts/audit-coplanar.mjs                  # every era, then each Shittah reading against the default
 *   node scripts/audit-coplanar.mjs --no-toggles     # the eras only
 *   node scripts/audit-coplanar.mjs --era=mishkan    # one era (repeat for more). Leaves out the ceiling of the readings
 *   node scripts/audit-coplanar.mjs --top=40         # longer tables
 *   node scripts/audit-coplanar.mjs --json=out.json  # every finding, with its place
 *   node scripts/audit-coplanar.mjs --lower          # lower the ceilings in ratchet.json (never raises them)
 *
 * What is not in the audit:
 *   - the terrain of the country round Yerushalayim, the present-day mount, people, plants, and the lazy overlays
 *   - coarser detail levels. The one drawn close to the eye stands for each `detailLevels` group and `THREE.LOD`
 *   - the reading `amahStandard`, which scales the whole model, and pairs of two readings that are not the default
 *   - triangles under 1 cm², seams narrower than 2 mm, and findings under 100 cm² in all
 *   - faces that nobody can see: inside solid parts, or on an underside with no floor below it
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');

// ---------------------------------------------------------------------------
// Which meshes are drawn, and how they look
// ---------------------------------------------------------------------------

// three.js constants. The detector takes objects of any copy of three.js, so it imports none.
const NORMAL_BLENDING = 1;
const NO_BLENDING = 0;
const BACK_SIDE = 1;
const DOUBLE_SIDE = 2;

/**
 * Whether the object and all above it are visible, and it is of the finest version of each thing with several. A
 * `THREE.LOD` shows and hides its versions itself as the camera moves, so whether one of them is visible now says nothing.
 */
export function isDrawn(object) {
  for (let o = object; o; o = o.parent) {
    if (o.userData?.shadowOnly) return false;
    if (o.parent?.isLOD) {
      if (o.parent.levels[0]?.object !== o) return false;
    } else if (!o.visible || (o.parent?.userData?.detailErrors && o.parent.children[0] !== o)) return false;
  }
  return true;
}

/** Whether the material writes a solid colour and depth at the true place of its faces. */
export function isSolid(material) {
  return Boolean(material) && material.visible !== false
    && material.colorWrite !== false && material.depthWrite !== false && material.depthTest !== false
    && !material.polygonOffset && !material.transparent && !(material.opacity < 1) && !(material.transmission > 0)
    && (material.blending === undefined || material.blending === NORMAL_BLENDING || material.blending === NO_BLENDING);
}

const MAP_SLOTS = ['map', 'normalMap', 'bumpMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];

/** The texture of a slot. The library paints its maps when they are first read, and the audit must not cause that. */
function textureOf(material, slot) {
  const own = Object.getOwnPropertyDescriptor(material, slot);
  if (own?.get) return { uuid: `unpainted ${material.uuid}` };
  return material[slot] ?? null;
}

/**
 * Two materials with the same text draw the same face in the same light. The base colour is left out, since it is
 * compared together with the colours of the corners and of the instance.
 */
function lookOf(material) {
  return JSON.stringify([
    material.type,
    MAP_SLOTS.map((slot) => textureOf(material, slot)?.uuid ?? 0),
    material.emissive?.getHex?.() ? [material.emissive.getHex(), material.emissiveIntensity] : 0,
    material.roughness, material.metalness, material.envMap?.uuid ?? 0, material.envMap ? material.envMapIntensity : 0,
    material.normalScale?.toArray?.() ?? 0, material.alphaTest || 0, Boolean(material.flatShading),
    material.defines ?? 0, material.customProgramCacheKey?.() ?? 0,
  ]);
}

/** A readable place in the scene: the nearest named groups above the mesh, and its own name. */
function pathOf(mesh) {
  const names = [];
  for (let o = mesh; o && names.length < 3; o = o.parent) {
    if (o.name && o.name !== names[0]) names.unshift(o.name);
  }
  return names.join(' / ') || mesh.type || 'mesh';
}

// ---------------------------------------------------------------------------
// Triangles in world space
// ---------------------------------------------------------------------------

/** Growing columns for the triangles of all meshes. Corners are in world metres. */
class Soup {
  constructor(capacity = 1 << 16) {
    this.count = 0;
    this.capacity = capacity;
    this.corners = new Float32Array(capacity * 9);
    this.normals = new Float32Array(capacity * 3);
    this.surface = new Uint32Array(capacity);
    this.face = new Uint32Array(capacity);
    this.instance = new Uint32Array(capacity);
  }

  add() {
    if (this.count === this.capacity) {
      this.capacity *= 2;
      for (const [key, size] of [['corners', 9], ['normals', 3], ['surface', 1], ['face', 1], ['instance', 1]]) {
        const old = this[key];
        this[key] = new old.constructor(this.capacity * size);
        this[key].set(old);
      }
    }
    return this.count++;
  }
}

/** The matrix of the world times that of instance `i`. */
function instanceMatrix(world, mesh, i, out) {
  if (!mesh.isInstancedMesh) {
    out.set(world);
    return;
  }
  const local = mesh.instanceMatrix.array;
  const o = i * 16;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = world[r] * local[o + c * 4] + world[4 + r] * local[o + c * 4 + 1]
        + world[8 + r] * local[o + c * 4 + 2] + world[12 + r] * local[o + c * 4 + 3];
    }
  }
}

/** Runs of the index that are drawn, each with its own material. */
function drawnRanges(mesh) {
  const { geometry, material } = mesh;
  const total = geometry.index ? geometry.index.count : geometry.getAttribute('position').count;
  const from = Math.max(0, geometry.drawRange?.start ?? 0);
  const to = Math.min(total, from + (geometry.drawRange?.count ?? Infinity));
  if (!Array.isArray(material)) return [{ start: from, end: to, material }];
  return geometry.groups.map(({ start, count, materialIndex }) => ({
    start: Math.max(start, from), end: Math.min(start + count, to), material: material[materialIndex ?? 0],
  }));
}

/** Add the triangles of one run. */
function addTriangles(soup, surface, surfaceId, minArea) {
  const { mesh, start, end, material } = surface;
  const { geometry } = mesh;
  const position = geometry.getAttribute('position');
  const index = geometry.index;
  const world = mesh.matrixWorld.elements;
  const m = new Float64Array(16);
  const p = new Float64Array(9);
  const instances = mesh.isInstancedMesh ? mesh.count : 1;
  for (let i = 0; i < instances; i++) {
    instanceMatrix(world, mesh, i, m);
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
    if (!det) continue; // An instance that a builder shrank to nothing.
    // three.js turns the winding with the sign of the matrix of the mesh alone. An instance that mirrors is drawn inside out.
    const meshDet = world[0] * (world[5] * world[10] - world[6] * world[9]) - world[4] * (world[1] * world[10] - world[2] * world[9]) + world[8] * (world[1] * world[6] - world[2] * world[5]);
    const turn = (meshDet < 0 ? -1 : 1) * (material.side === BACK_SIDE ? -1 : 1);
    for (let f = start; f + 2 < end; f += 3) {
      for (let c = 0; c < 3; c++) {
        const at = index ? index.getX(f + c) : f + c;
        const x = position.getX(at);
        const y = position.getY(at);
        const z = position.getZ(at);
        for (let k = 0; k < 3; k++) p[c * 3 + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
      }
      const ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2];
      const bx = p[6] - p[0], by = p[7] - p[1], bz = p[8] - p[2];
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz);
      if (!(len > minArea * 2)) continue;
      for (const side of material.side === DOUBLE_SIDE ? [1, -1] : [turn]) {
        const t = soup.add();
        soup.corners.set(p, t * 9);
        soup.normals[t * 3] = (nx / len) * side;
        soup.normals[t * 3 + 1] = (ny / len) * side;
        soup.normals[t * 3 + 2] = (nz / len) * side;
        soup.surface[t] = surfaceId;
        soup.face[t] = f;
        soup.instance[t] = i;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Which triangles lie near each other
// ---------------------------------------------------------------------------

const TRI_BITS = 22;
const TRI_LIMIT = 2 ** TRI_BITS;
const HASH_SHIFT = TRI_LIMIT;
/** A face that fills more square cells than this goes to the coarse cells, whose side is `COARSE` times as long. */
const GIANT_CELLS = 256;
const COARSE = 16;

/** A cell of space, for the triangles that face one of six ways, as a whole number of 31 bits. */
function cellHash(facing, x, y, z) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35) ^ Math.imul(facing + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 1;
}

/**
 * The way that a face looks most: 0–5 for +x, −x, +y, −y, +z, −z. The small weights settle faces at exactly 45°, which
 * rounding would else send either way.
 */
function facingOf(nx, ny, nz) {
  const x = Math.abs(nx), y = Math.abs(ny) * 1.003, z = Math.abs(nz) * 1.007;
  return x >= y && x >= z ? (nx > 0 ? 0 : 1) : y >= z ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
}

/**
 * Sorts triangles into cells of space, one set of cells for each facing. Distances from the origin of the world would be
 * a poor key for planes: over 200 m, the rounding in the normal of a small face moves them by centimetres.
 */
class Cells {
  constructor(soup, size, slack) {
    const n = soup.count;
    if (n >= TRI_LIMIT) throw new Error(`Too many triangles for one audit: ${n}`);
    this.soup = soup;
    this.size = size;
    this.facing = new Uint8Array(n);
    this.box = new Float32Array(n * 6);
    this.slack = slack;
    /** Large faces, such as those of the open country, which would fill thousands of cells: coarse cell to faces. */
    this.coarse = new Map();
    this.giant = new Uint8Array(n);
    this.giants = [];
    let entries = new Float64Array(Math.max(1024, n * 3));
    let used = 0;
    const { corners, normals } = soup;
    for (let t = 0; t < n; t++) {
      const facing = facingOf(normals[t * 3], normals[t * 3 + 1], normals[t * 3 + 2]);
      this.facing[t] = facing;
      const a = facing >> 1, u = (a + 1) % 3, v = (a + 2) % 3;
      const o = t * 9;
      for (let k = 0; k < 3; k++) {
        this.box[t * 6 + k] = Math.min(corners[o + k], corners[o + 3 + k], corners[o + 6 + k]);
        this.box[t * 6 + 3 + k] = Math.max(corners[o + k], corners[o + 3 + k], corners[o + 6 + k]);
      }
      const b = t * 6;
      if ((this.box[b + 3 + u] - this.box[b + u]) * (this.box[b + 3 + v] - this.box[b + v]) > GIANT_CELLS * size * size) {
        this.giants.push(t);
        this.giant[t] = 1;
        this.cellsOf(t, size * COARSE, (hash) => {
          const list = this.coarse.get(hash);
          if (!list) this.coarse.set(hash, [t]);
          else if (list.at(-1) !== t) list.push(t);
        });
        continue;
      }
      this.cellsOf(t, size, (hash) => {
        if (used === entries.length) {
          const more = new Float64Array(used * 2);
          more.set(entries);
          entries = more;
        }
        entries[used++] = hash * HASH_SHIFT + t;
      });
    }
    this.entries = entries.subarray(0, used).sort();
  }

  /** Calls `visit(hash)` for each cell of side `size` that triangle `t` may reach. */
  cellsOf(t, size, visit) {
    const { box, slack } = this;
    const { corners, normals } = this.soup;
    const facing = this.facing[t];
    const a = facing >> 1, u = (a + 1) % 3, v = (a + 2) % 3;
    const o = t * 9, b = t * 6;
    const u0 = box[b + u], u1 = box[b + 3 + u], v0 = box[b + v], v1 = box[b + 3 + v];
    const a0 = box[b + a] - slack, a1 = box[b + 3 + a] + slack;
    const na = normals[t * 3 + a];
    const su = -normals[t * 3 + u] / na, sv = -normals[t * 3 + v] / na;
    for (let i = Math.floor((u0 - slack) / size), i1 = Math.floor((u1 + slack) / size); i <= i1; i++) {
      const du0 = Math.max(u0, i * size) - corners[o + u], du1 = Math.min(u1, (i + 1) * size) - corners[o + u];
      for (let j = Math.floor((v0 - slack) / size), j1 = Math.floor((v1 + slack) / size); j <= j1; j++) {
        const dv0 = Math.max(v0, j * size) - corners[o + v], dv1 = Math.min(v1, (j + 1) * size) - corners[o + v];
        // How deep the plane runs over this square.
        const low = corners[o + a] + Math.min(su * du0, su * du1) + Math.min(sv * dv0, sv * dv1) - slack;
        const high = corners[o + a] + Math.max(su * du0, su * du1) + Math.max(sv * dv0, sv * dv1) + slack;
        const k1 = Math.floor(Math.min(a1, Math.max(high, a0)) / size);
        for (let k = Math.floor(Math.max(a0, Math.min(low, a1)) / size); k <= k1; k++) {
          visit(a === 0 ? cellHash(facing, k, i, j) : a === 1 ? cellHash(facing, j, k, i) : cellHash(facing, i, j, k));
        }
      }
    }
  }

  /** The faces from entry `from` on that share its hash, each once. */
  run(from) {
    const { entries } = this;
    const hash = Math.floor(entries[from] / HASH_SHIFT);
    const faces = [];
    for (let i = from; i < entries.length && Math.floor(entries[i] / HASH_SHIFT) === hash; i++) {
      if (i === from || entries[i] !== entries[i - 1]) faces.push(entries[i] - hash * HASH_SHIFT);
    }
    return faces;
  }

  /** Calls `visit(faces, hash)` for each cell. */
  each(visit) {
    const { entries } = this;
    for (let from = 0; from < entries.length;) {
      const hash = Math.floor(entries[from] / HASH_SHIFT);
      visit(this.run(from), hash);
      while (from < entries.length && Math.floor(entries[from] / HASH_SHIFT) === hash) from++;
    }
  }

  at(hash) {
    const from = this.find(hash);
    return from < 0 ? [] : this.run(from);
  }

  /** Where the entries of a hash begin, or −1. */
  find(hash) {
    if (!this.starts) {
      const { entries } = this;
      let distinct = 0;
      for (let i = 0, last = -1; i < entries.length; i++) {
        const h = Math.floor(entries[i] / HASH_SHIFT);
        if (h !== last) distinct++;
        last = h;
      }
      this.mask = 2 ** Math.ceil(Math.log2(Math.max(4, distinct * 2))) - 1;
      this.starts = new Int32Array(this.mask + 1).fill(-1);
      for (let i = 0, last = -1; i < entries.length; i++) {
        const h = Math.floor(entries[i] / HASH_SHIFT);
        if (h === last) continue;
        last = h;
        let slot = h & this.mask;
        while (this.starts[slot] !== -1) slot = (slot + 1) & this.mask;
        this.starts[slot] = i;
      }
    }
    for (let slot = hash & this.mask; ; slot = (slot + 1) & this.mask) {
      const at = this.starts[slot];
      if (at === -1 || Math.floor(this.entries[at] / HASH_SHIFT) === hash) return at;
    }
  }

  /** Adds to `hits` what a ray meets in one cell: [distance, 1 for the back of a face or −1 for its front]. */
  meet(cell, origin, ray, entered, leave, skip, hits) {
    const { entries, soup } = this;
    for (let facing = 0; facing < 6; facing++) {
      const hash = cellHash(facing, cell[0], cell[1], cell[2]);
      const from = this.find(hash);
      if (from < 0) continue;
      for (let i = from; i < entries.length && Math.floor(entries[i] / HASH_SHIFT) === hash; i++) {
        const t = entries[i] - hash * HASH_SHIFT;
        if ((i > from && entries[i] === entries[i - 1]) || skip?.(soup.surface[t])) continue;
        const at = rayTriangle(soup.corners, t * 9, origin, ray);
        // A face reaches into many cells. It counts in the one where the ray meets it.
        if (at < entered || at >= leave) continue;
        hits.push([at, this.wayOf(t, ray)]);
      }
    }
  }

  /** The same for the large faces in one coarse cell. */
  meetGiants(cell, origin, ray, entered, leave, skip, hits) {
    if (!this.giants.length) return;
    const { soup } = this;
    for (let facing = 0; facing < 6; facing++) {
      for (const t of this.coarse.get(cellHash(facing, cell[0], cell[1], cell[2])) ?? []) {
        if (skip?.(soup.surface[t])) continue;
        const at = rayTriangle(soup.corners, t * 9, origin, ray);
        if (at >= entered && at < leave) hits.push([at, this.wayOf(t, ray)]);
      }
    }
  }

  wayOf(t, ray) {
    const { normals } = this.soup;
    return ray[0] * normals[t * 3] + ray[1] * normals[t * 3 + 1] + ray[2] * normals[t * 3 + 2] < 0 ? -1 : 1;
  }
}

/** Calls `visit(cell, entered, leave)` for each cell of side `size` along the first `far` metres of a ray, until it returns true. */
function walk(size, origin, ray, far, visit) {
  const cell = origin.map((o) => Math.floor(o / size));
  const step = ray.map(Math.sign);
  const next = ray.map((d, k) => (d ? ((cell[k] + (d > 0 ? 1 : 0)) * size - origin[k]) / d : Infinity));
  const per = ray.map((d) => (d ? size / Math.abs(d) : Infinity));
  for (let entered = 0; entered <= far;) {
    const leave = Math.min(next[0], next[1], next[2]);
    if (visit(cell, entered, leave)) return true;
    const k = next.indexOf(leave);
    cell[k] += step[k];
    next[k] += per[k];
    entered = leave;
  }
  return false;
}

/**
 * Follows a ray for `far` metres through the cells of all `views`, and gives each hit to `visit` in the order of
 * distance, until it returns true. `origin` and `ray` are arrays of three numbers, and the ray has length 1.
 */
function follow(views, origin, ray, far, visit) {
  const { size } = views[0][0].cells;
  const giants = [];
  walk(size * COARSE, origin, ray, far, (cell, entered, leave) => {
    for (const [index, skip] of views) index.cells.meetGiants(cell, origin, ray, entered, leave, skip, giants);
  });
  return walk(size, origin, ray, far, (cell, entered, leave) => {
    const hits = giants.filter(([at]) => at >= entered && at < leave);
    for (const [index, skip] of views) index.cells.meet(cell, origin, ray, entered, leave, skip, hits);
    if (hits.length > 1) hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return hits.some(([at, way]) => at <= far && visit(way));
  });
}

/** Distance along the ray to a triangle, or Infinity. */
function rayTriangle(p, o, from, ray) {
  const e1x = p[o + 3] - p[o], e1y = p[o + 4] - p[o + 1], e1z = p[o + 5] - p[o + 2];
  const e2x = p[o + 6] - p[o], e2y = p[o + 7] - p[o + 1], e2z = p[o + 8] - p[o + 2];
  const px = ray[1] * e2z - ray[2] * e2y, py = ray[2] * e2x - ray[0] * e2z, pz = ray[0] * e2y - ray[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const tx = from[0] - p[o], ty = from[1] - p[o + 1], tz = from[2] - p[o + 2];
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < -1e-6 || u > 1 + 1e-6) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (ray[0] * qx + ray[1] * qy + ray[2] * qz) / det;
  if (v < -1e-6 || u + v > 1 + 1e-6) return Infinity;
  const at = (e2x * qx + e2y * qy + e2z * qz) / det;
  return at > 0 ? at : Infinity;
}

// ---------------------------------------------------------------------------
// The overlap of two triangles
// ---------------------------------------------------------------------------

const clipA = new Float64Array(32);
const clipB = new Float64Array(32);

/** Clip the triangle at `s` of `p` to that at `t` of `r`, seen along the third axis. Returns the number of corners, which are left in `clipA`. */
function clipTriangles(p, s, r, t, u, v) {
  let from = clipA;
  let to = clipB;
  for (let c = 0; c < 3; c++) {
    from[c * 2] = p[s + c * 3 + u];
    from[c * 2 + 1] = p[s + c * 3 + v];
  }
  let n = 3;
  const area = (r[t + 3 + u] - r[t + u]) * (r[t + 6 + v] - r[t + v]) - (r[t + 3 + v] - r[t + v]) * (r[t + 6 + u] - r[t + u]);
  const turn = area < 0 ? -1 : 1;
  for (let e = 0; e < 3 && n; e++) {
    const i = t + e * 3;
    const j = t + ((e + 1) % 3) * 3;
    const x = r[i + u], y = r[i + v];
    const dx = (r[j + u] - x) * turn, dy = (r[j + v] - y) * turn;
    let m = 0;
    let qx = from[n * 2 - 2], qy = from[n * 2 - 1];
    let q = dx * (qy - y) - dy * (qx - x);
    for (let c = 0; c < n; c++) {
      const nx = from[c * 2], ny = from[c * 2 + 1];
      const w = dx * (ny - y) - dy * (nx - x);
      if ((q < 0) !== (w < 0)) {
        const k = q / (q - w);
        to[m * 2] = qx + (nx - qx) * k;
        to[m * 2 + 1] = qy + (ny - qy) * k;
        m++;
      }
      if (w >= 0) {
        to[m * 2] = nx;
        to[m * 2 + 1] = ny;
        m++;
      }
      qx = nx; qy = ny; q = w;
    }
    n = m;
    [from, to] = [to, from];
  }
  if (from !== clipA) clipA.set(from);
  return n;
}

// ---------------------------------------------------------------------------
// How a face looks at a point
// ---------------------------------------------------------------------------

/** Reads the place on the texture and the colour of triangle `t` at a point of the plane of axes u and v. */
function sampleAt({ soup, surfaces }, t, x, y, u, v, out) {
  const p = soup.corners;
  const o = t * 9;
  const x0 = p[o + u], y0 = p[o + v];
  const ax = p[o + 3 + u] - x0, ay = p[o + 3 + v] - y0;
  const bx = p[o + 6 + u] - x0, by = p[o + 6 + v] - y0;
  const det = ax * by - ay * bx;
  const s = ((x - x0) * by - (y - y0) * bx) / det;
  const r = (ax * (y - y0) - ay * (x - x0)) / det;
  const weights = [1 - s - r, s, r];
  const { mesh, material, uvScale } = surfaces[soup.surface[t]];
  const { geometry } = mesh;
  const { index } = geometry;
  const f = soup.face[t];
  const uv = geometry.getAttribute('uv');
  const color = material.vertexColors ? geometry.getAttribute('color') : null;
  out.fill(0);
  for (let c = 0; c < 3; c++) {
    const at = index ? index.getX(f + c) : f + c;
    const w = weights[c];
    if (uv) {
      out[0] += uv.getX(at) * w * uvScale[0];
      out[1] += uv.getY(at) * w * uvScale[1];
    }
    out[2] += (color ? color.getX(at) : 1) * w;
    out[3] += (color ? color.getY(at) : 1) * w;
    out[4] += (color ? color.getZ(at) : 1) * w;
  }
  const i = soup.instance[t];
  const tint = mesh.isInstancedMesh ? mesh.instanceColor : null;
  const base = material.color;
  out[2] *= (base?.r ?? 1) * (tint ? tint.getX(i) : 1);
  out[3] *= (base?.g ?? 1) * (tint ? tint.getY(i) : 1);
  out[4] *= (base?.b ?? 1) * (tint ? tint.getZ(i) : 1);
}

const lookA = new Float64Array(5);
const lookB = new Float64Array(5);
/** How far two places lie apart on a texture that repeats. */
const tileGap = (a, b) => Math.abs(a - b - Math.round(a - b));

// ---------------------------------------------------------------------------
// The detector
// ---------------------------------------------------------------------------

/**
 * Rays for the test whether a point lies in a solid, about +z. They keep clear of the axes, along which edges and joints
 * of masonry run.
 */
const RAYS = [[0.127, 0.211, 1], [0.613, -0.347, 0.8], [-0.719, 0.283, 0.6], [0.171, 0.887, 0.4], [-0.391, -0.823, 0.3]]
  .map((ray) => ray.map((k) => k / Math.hypot(...ray)));

const DEFAULTS = {
  /** Largest gap between two faces that count as one plane, in metres. */
  planeTolerance: 5e-4,
  /** Smallest cosine between two normals that face the same way. */
  minDot: 0.99,
  /** Triangles below this area, in square metres, are left out. */
  minTriangleArea: 1e-4,
  /** A strip of overlap narrower than this, in metres, is a seam and not an overlap. */
  minWidth: 2e-3,
  /** A finding needs this much overlap in all, in square metres. */
  minSiteArea: 1e-2,
  colorTolerance: 8 / 255,
  /** In widths of the texture. */
  uvTolerance: 5e-3,
  /** Leave out overlaps that no camera can see: those inside solid parts, and undersides with no floor below them. */
  skipEnclosed: true,
  /** How far a ray looks for the way out of a solid, in metres. */
  sightRange: 30,
  /** How far below an underside a floor may lie, in metres. */
  floorRange: 60,
  cellSize: 1,
};

const looks = new Map();

/** All solid faces of the meshes that are drawn, sorted by place. */
class FaceIndex {
  constructor(meshes, o) {
    this.surfaces = [];
    this.soup = new Soup();
    for (const mesh of new Set(meshes)) {
      if (!mesh.isMesh || mesh.isSkinnedMesh || !mesh.geometry?.getAttribute('position') || !isDrawn(mesh)) continue;
      mesh.updateWorldMatrix(true, false);
      for (const range of drawnRanges(mesh)) {
        const { material } = range;
        if (!isSolid(material)) continue;
        const map = MAP_SLOTS.map((slot) => textureOf(material, slot)).find(Boolean);
        const look = lookOf(material);
        if (!looks.has(look)) looks.set(look, looks.size);
        const surface = { mesh, ...range, look: looks.get(look), textured: Boolean(map), uvScale: map?.repeat ? [map.repeat.x, map.repeat.y] : [1, 1] };
        addTriangles(this.soup, surface, this.surfaces.length, o.minTriangleArea);
        this.surfaces.push(surface);
      }
    }
    this.cells = new Cells(this.soup, o.cellSize, o.planeTolerance);
  }
}

/**
 * Finds coplanar faces that look the same way, overlap and differ in material, colour or place on the texture.
 *
 * `meshes` are three.js meshes with a place in a scene. The function decides which of them are drawn (`isDrawn`,
 * `isSolid`), and changes none of them. With `opts.background`, the `index` of an earlier result, it also compares them
 * with the faces there, less those of the meshes in `opts.gone`, and leaves out pairs of two faces of the background.
 *
 * Returns `sites`, one for each pair of surfaces and plane, largest first. `kind` is what differs: 'material', 'color'
 * or 'uv'. `duplicates` are the same but look alike, so they waste triangles and do not flicker. `enclosed` counts the
 * pairs that differ but that nobody can see.
 */
export function findCoplanarOverlaps(meshes, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const own = new FaceIndex(meshes, o);
  const back = o.background ?? null;
  const gone = back?.surfaces.map(({ mesh }) => Boolean(o.gone?.has(mesh)));
  const views = back ? [[own], [back, (surface) => gone[surface]]] : [[own]];
  const seen = new Set();
  const sites = new Map();
  const duplicates = new Map();
  const spots = new Map();
  let enclosed = 0;

  /** Compare face `s` of `own` with face `t` of `other`. */
  const compare = (s, other, t) => {
    // Most pairs end within a few lines, and there are millions, so this part makes no arrays.
    const p = own.soup, q = other.soup;
    const a = own.cells.facing[s] >> 1, u = (a + 1) % 3, v = (a + 2) % 3;
    const si = s * 3, ti = t * 3;
    if (p.normals[si] * q.normals[ti] + p.normals[si + 1] * q.normals[ti + 1] + p.normals[si + 2] * q.normals[ti + 2] < o.minDot) return;
    const n = clipTriangles(p.corners, s * 9, q.corners, t * 9, u, v);
    if (n < 3) return;
    let area = 0, edge = 0, cu = 0, cv = 0, cd = 0, gap = 0;
    const sa = p.normals[si + a], ta = q.normals[ti + a];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const x = clipA[i * 2], y = clipA[i * 2 + 1];
      area += clipA[j * 2] * y - x * clipA[j * 2 + 1];
      edge += Math.hypot(x - clipA[j * 2], y - clipA[j * 2 + 1]);
      const d = p.corners[s * 9 + a] - (p.normals[si + u] * (x - p.corners[s * 9 + u]) + p.normals[si + v] * (y - p.corners[s * 9 + v])) / sa;
      const e = q.corners[t * 9 + a] - (q.normals[ti + u] * (x - q.corners[t * 9 + u]) + q.normals[ti + v] * (y - q.corners[t * 9 + v])) / ta;
      gap = Math.max(gap, Math.abs(d - e));
      cu += x / n; cv += y / n; cd += d / n;
    }
    area = Math.abs(area) / 2;
    if (area * 2 < o.minWidth * edge || gap * Math.abs(sa) > o.planeTolerance) return;
    // A pair meets in each cell that both faces reach.
    const pair = other === own ? Math.min(s, t) * TRI_LIMIT + Math.max(s, t) : (s + TRI_LIMIT) * TRI_LIMIT + t;
    if (seen.has(pair)) return;
    seen.add(pair);
    area /= Math.abs(sa);

    const [first, second] = [own.surfaces[p.surface[s]], other.surfaces[q.surface[t]]];
    let kind = first.look === second.look ? null : 'material';
    if (!kind) {
      let [color, uv] = [0, 0];
      const pull = 1e-3; // From the edge towards the middle, away from the seams of the texture.
      for (let i = 0; i < n; i++) {
        const x = clipA[i * 2] + (cu - clipA[i * 2]) * pull;
        const y = clipA[i * 2 + 1] + (cv - clipA[i * 2 + 1]) * pull;
        sampleAt(own, s, x, y, u, v, lookA);
        sampleAt(other, t, x, y, u, v, lookB);
        for (let k = 2; k < 5; k++) color = Math.max(color, Math.abs(lookA[k] - lookB[k]));
        if (first.textured) uv = Math.max(uv, tileGap(lookA[0], lookB[0]), tileGap(lookA[1], lookB[1]));
      }
      if (color > o.colorTolerance) kind = 'color';
      else if (uv > o.uvTolerance) kind = 'uv';
    }
    const at = [0, 0, 0];
    at[a] = cd; at[u] = cu; at[v] = cv;
    const normal = [p.normals[si], p.normals[si + 1], p.normals[si + 2]];
    const flat = normal.map((k) => Math.round(k * 50) / 50 + 0);
    const reach = Math.round((at[0] * normal[0] + at[1] * normal[1] + at[2] * normal[2]) * 100) / 100 + 0;
    const plane = `${flat.join(',')}@${reach.toFixed(2)}`;
    const swap = other === own && p.surface[s] > q.surface[t];
    const ids = swap ? [q.surface[t], p.surface[s]] : [p.surface[s], q.surface[t]];
    const key = `${other === own ? '' : 'background '}${ids.join('|')}|${plane}`;
    if (kind && o.skipEnclosed) {
      // Rays are slow, so one answer serves a square of 25 cm.
      const spot = `${key}|${Math.floor(cu * 4)}|${Math.floor(cv * 4)}`;
      let shows = spots.get(spot);
      if (shows === undefined) spots.set(spot, shows = isSeen(views, at, normal, o));
      if (!shows) {
        enclosed++;
        return;
      }
    }
    const into = kind ? sites : duplicates;
    const pairOf = (one, two) => (swap ? [two, one] : [one, two]);
    let site = into.get(key);
    if (!site) {
      into.set(key, site = {
        kind: kind ?? 'none', area: 0, pairs: 0, plane, normal: flat, largest: 0,
        meshes: pairOf(first.mesh, second.mesh), materials: pairOf(first.material, second.material),
      });
    }
    site.area += area;
    site.pairs++;
    if (area > site.largest) Object.assign(site, { largest: area, at, faces: pairOf(p.face[s], q.face[t]) });
  };

  const { box } = own.cells;
  /** Compare the faces of one cell. All of them look the same way. `others` are sorted along the axis u. */
  const sweep = (list, other, others, u, v, a) => {
    const far = other.cells.box;
    let from = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const u0 = box[s * 6 + u] + o.minWidth, u1 = box[s * 6 + 3 + u] - o.minWidth;
      const v0 = box[s * 6 + v] + o.minWidth, v1 = box[s * 6 + 3 + v] - o.minWidth;
      const a0 = box[s * 6 + a] - o.planeTolerance, a1 = box[s * 6 + 3 + a] + o.planeTolerance;
      if (other === own) from = i + 1;
      for (let j = from; j < others.length; j++) {
        const t = others[j];
        const b = t * 6;
        if (far[b + u] > u1) break;
        if (far[b + 3 + u] < u0 || far[b + v] > v1 || far[b + 3 + v] < v0 || far[b + a] > a1 || far[b + 3 + a] < a0) continue;
        compare(s, other, t);
      }
    }
  };
  own.cells.each((list, hash) => {
    const facing = own.cells.facing[list[0]];
    const a = facing >> 1;
    const [u, v] = [(a + 1) % 3, (a + 2) % 3];
    // Two cells may share a hash. Their faces lie apart, but may look different ways.
    const along = (index, faces) => faces.filter((t) => index.cells.facing[t] === facing)
      .sort((s, t) => index.cells.box[s * 6 + u] - index.cells.box[t * 6 + u] || s - t);
    const mine = along(own, list);
    if (mine.length > 1) sweep(mine, own, mine, u, v, a);
    if (!back) return;
    const theirs = along(back, back.cells.at(hash)).filter((t) => !gone[back.soup.surface[t]]);
    if (theirs.length) sweep(mine, back, theirs, u, v, a);
  });

  /** Whether the boxes of two faces lie apart. */
  const apart = (one, s, two, t) => {
    const [near, far] = [one.cells.box, two.cells.box];
    for (let k = 0; k < 3; k++) {
      if (far[t * 6 + k] > near[s * 6 + 3 + k] + o.planeTolerance || far[t * 6 + 3 + k] < near[s * 6 + k] - o.planeTolerance) return true;
    }
    return false;
  };
  // The large faces: each face of `own` with those in its coarse cells, then the large ones of `own` with the small
  // ones of the background.
  for (const other of back ? [own, back] : [own]) {
    const { coarse, giants, facing } = other.cells;
    if (!giants.length) continue;
    for (let s = 0; s < own.soup.count; s++) {
      own.cells.cellsOf(s, o.cellSize * COARSE, (hash) => {
        for (const g of coarse.get(hash) ?? []) {
          if (facing[g] !== own.cells.facing[s] || (other === own ? g === s || (own.cells.giant[s] && g < s) : gone[back.soup.surface[g]])) continue;
          if (!apart(own, s, other, g)) compare(s, other, g);
        }
      });
    }
  }
  if (back) {
    for (const g of own.cells.giants) {
      for (let t = 0; t < back.soup.count; t++) {
        if (back.cells.giant[t] || back.cells.facing[t] !== own.cells.facing[g] || apart(own, g, back, t)) continue;
        if (!gone[back.soup.surface[t]]) compare(g, back, t);
      }
    }
  }

  const finish = (map) => [...map.values()].filter((site) => site.area >= o.minSiteArea)
    .sort((a, b) => b.area - a.area || (a.plane < b.plane ? -1 : 1));
  return { sites: finish(sites), duplicates: finish(duplicates), enclosed, triangles: own.soup.count, index: own };
}

/**
 * Whether a face can be seen: its front does not lie in a solid. A ray that starts outside enters each solid before it
 * leaves it. One that starts inside meets one more back than fronts at the way out. A few rays decide by majority, since
 * some parts of the model are open shells. A face that looks straight down also needs a floor below it, for nobody
 * stands under a foundation.
 */
function isSeen(views, at, normal, o) {
  const [x, y, z] = normal;
  const origin = at.map((k, i) => k + normal[i] * o.planeTolerance * 4);
  if (y < -0.99) {
    let floor = false;
    follow(views, origin, [0, -1, 0], o.floorRange, (way) => {
      floor = way < 0;
      return true;
    });
    if (!floor) return false;
  }
  // Two directions in the plane of the face.
  const flat = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y];
  const len = Math.hypot(...flat);
  const right = flat.map((k) => k / len);
  const up = [y * right[2] - z * right[1], z * right[0] - x * right[2], x * right[1] - y * right[0]];
  let within = 0;
  for (let i = 0; i < RAYS.length; i++) {
    const [r, s, t] = RAYS[i];
    const ray = [0, 1, 2].map((k) => right[k] * r + up[k] * s + normal[k] * t);
    let backs = 0;
    if (follow(views, origin, ray, o.sightRange, (way) => (backs += way) > 0)) within++;
    if (within * 2 > RAYS.length) return false;
    if ((i + 1 - within) * 2 > RAYS.length) return true;
  }
  return true;
}

// ---------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------

const ERAS = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'shiloh', 'mishkan'];

/** Materials of trees, vines, thorns and grass. Their leaves cross each other by the million, and they are not architecture. */
const PLANTS = new Set(['era-olive-leaves', 'era-bark', 'era-grass']);

/** The builders paint a few small canvases. What is on them does not matter here. */
function withCanvas(run) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData'
      ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });
  try {
    return run();
  } finally {
    if (had) Object.defineProperty(globalThis, 'document', had);
    else delete globalThis.document;
  }
}

/** Build all eras as main.ts does, without people. */
async function buildModel(vite) {
  const load = (path) => vite.ssrLoadModule(path);
  const THREE = await import('three');
  const { createMaterialLibrary } = await load('/src/materials/textures.ts');
  const { buildTempleArchitecture } = await load('/src/builders/templeArchitecture.ts');
  const vesselsModule = await load('/src/builders/sacredVessels.ts');
  const { buildTempleEras } = await load('/src/builders/templeEras.ts');
  const { buildShittahVisuals } = await load('/src/builders/shittahVisuals.ts');
  const { MEIL_HEMS } = await load('/src/builders/kohanim.ts');
  const { DEFAULT_SHITTAH, SHITTAH_CONTROLS } = await load('/src/data/shittos.ts');
  const { AMAH } = await load('/src/data/dimensions.ts');

  const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const [architecture, vessels] = withCanvas(() => [buildTempleArchitecture(materials), vesselsModule.buildSacredVessels(materials)]);
  const third = new THREE.Group();
  third.add(architecture.group, vessels.group);

  // The Shittah controller moves some Kohanim. Empty groups take their places, each made when it is first missed.
  const people = new THREE.Group();
  const stand = (name) => {
    const figure = new THREE.Group();
    figure.name = name;
    people.add(figure);
  };
  Object.values(MEIL_HEMS).forEach(stand);
  const withPeople = (run) => {
    for (const asked = new Set(); ;) {
      try {
        return run();
      } catch (error) {
        const name = /^No figure is named "(.+)"$/.exec(error?.message)?.[1];
        if (!name || asked.has(name)) throw error;
        asked.add(name);
        stand(name);
      }
    }
  };
  const variants = withPeople(() => buildShittahVisuals(materials, { architecture: architecture.group, vessels: vessels.group, kohanim: people }));
  third.add(variants.group);

  const world = new THREE.Group();
  const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
  world.add(third, eras.group);

  let shown;
  const apply = (era, options) => {
    vesselsModule.setCheruvimFacing(vessels.group, options.cheruvimFacing);
    vesselsModule.setLechemShape(vessels.group, options.lechemShape);
    vesselsModule.setAronPoles(vessels.group, options.aronPoles);
    vesselsModule.setMenorahBase(vessels.group, options.menorahBase);
    vesselsModule.setShulchanMisgeres(vessels.group, options.shulchanMisgeres);
    withPeople(() => variants.apply(options));
    if (eras.getEra() !== era) {
      eras.setEra(era);
      shown = eras.group.children.find((child) => child.visible);
    }
    eras.applyShittah(options);
    if (shown) variants.applyToEra(shown, era, options);
    // `setGoldenAltarSprinkling` shows the group that it is given, and so also an era that is out of view.
    for (const child of eras.group.children) child.visible = child === shown;
    world.updateMatrixWorld(true);
  };

  // The amah scales the whole Temple, and faces that share a plane still share it then.
  const readings = SHITTAH_CONTROLS.filter(({ key }) => key !== 'amahStandard').flatMap(({ key, values }) =>
    values.filter((value) => value !== DEFAULT_SHITTAH[key]).map((value) => ({
      name: `${key}=${value}`,
      // As in `applyShittah` of main.ts, the nested Ta'im come only with the tapered plan.
      options: { ...DEFAULT_SHITTAH, [key]: value, ...(value === 'rambam_nested' ? { lionFootprint: 'rambam_taper' } : {}) },
    })));
  const meshes = () => {
    const found = [];
    world.traverse((object) => { if (object.isMesh && !PLANTS.has(object.material.name) && isDrawn(object)) found.push(object); });
    return found;
  };
  return { apply, meshes, readings, defaults: DEFAULT_SHITTAH, amah: AMAH };
}

const sums = new WeakMap();

/** A number that stands for what an attribute holds. Some readings write the same places again, so its version tells too little. */
function sumOf(attribute) {
  if (!attribute) return 0;
  const known = sums.get(attribute);
  if (known?.version === attribute.version) return known.sum;
  const { buffer, byteOffset, byteLength } = attribute.array;
  const words = new Uint32Array(buffer, byteOffset, byteLength >> 2);
  let sum = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) sum = Math.imul(sum ^ words[i], 0x01000193);
  sums.set(attribute, { version: attribute.version, sum });
  return sum;
}

/** Text that changes when a mesh is drawn in another shape, place or colour. */
function stateOf(mesh) {
  const { geometry } = mesh;
  const materials = [mesh.material].flat().map((m) => `${lookOf(m)}${m.color?.getHex?.()}${isSolid(m)}`);
  return [
    geometry.uuid, geometry.index?.version, geometry.getAttribute('position')?.version, geometry.getAttribute('color')?.version,
    geometry.drawRange?.start, geometry.drawRange?.count, mesh.count, sumOf(mesh.instanceMatrix), sumOf(mesh.instanceColor),
    Array.from(mesh.matrixWorld.elements, (k) => k.toFixed(5)), materials,
  ].join('|');
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

/** The Torah source of a face in a batch of many parts (`Merged` in templeArchitecture.ts). */
function sourceOf(mesh, face) {
  const spans = mesh.spans;
  const source = Array.isArray(spans) ? spans.find(({ end }) => face / 3 < end)?.source : undefined;
  if (source) return source;
  for (let o = mesh; o; o = o.parent) if (o.userData?.sourceId) return o.userData.sourceId;
  return undefined;
}

/** A finding in plain data, with names that stay the same from run to run. */
function describe(site, amah) {
  const parts = site.meshes.map((mesh, i) => {
    return { mesh: `${pathOf(mesh)} [${site.materials[i].name || site.materials[i].type}]`, source: sourceOf(mesh, site.faces[i]) };
  });
  parts.sort((a, b) => (a.mesh === b.mesh ? 0 : a.mesh < b.mesh ? -1 : 1));
  return {
    kind: site.kind,
    areaM2: Number(site.area.toFixed(4)),
    trianglePairs: site.pairs,
    normal: site.normal,
    atAmos: site.at.map((k) => Number((k / amah).toFixed(2))),
    plane: site.plane,
    a: parts[0].mesh,
    sourceA: parts[0].source,
    b: parts[1].mesh,
    sourceB: parts[1].source,
  };
}
const nameOf = (row) => `${row.kind}|${row.plane}|${row.a}|${row.b}`;
const sourced = (mesh, source) => (source ? `${mesh} {${source}}` : mesh);

/** Findings of the same two surfaces on many planes, as one line. */
function byPair(rows) {
  const pairs = new Map();
  for (const row of rows) {
    const [a, b] = [sourced(row.a, row.sourceA), sourced(row.b, row.sourceB)];
    const key = `${a}\n${b}`;
    const pair = pairs.get(key) ?? { a, b, kinds: new Set(), sites: 0, areaM2: 0, atAmos: row.atAmos, normal: row.normal, largest: 0 };
    pair.kinds.add(row.kind);
    pair.sites++;
    pair.areaM2 += row.areaM2;
    if (row.areaM2 > pair.largest) Object.assign(pair, { largest: row.areaM2, atAmos: row.atAmos, normal: row.normal });
    pairs.set(key, pair);
  }
  return [...pairs.values()].sort((a, b) => b.areaM2 - a.areaM2);
}

function printPairs(rows, top) {
  const pairs = byPair(rows);
  for (const pair of pairs.slice(0, top)) {
    console.log(`  ${pair.areaM2.toFixed(2).padStart(9)} m²  ${String(pair.sites).padStart(4)}×  ${[...pair.kinds].join('+').padEnd(8)}  at (${pair.atAmos.join(', ')}) facing (${pair.normal.join(', ')})`);
    console.log(`                ${pair.a}\n                ${pair.b}`);
  }
  if (pairs.length > top) console.log(`  … and ${pairs.length - top} more pairs (--top=N or --json=FILE shows them)`);
}

/** Compare with the ceilings in ratchet.json. They may only go down. */
function checkCeilings(report, partial, lower) {
  const path = join(ROOT, 'ratchet.json');
  const config = JSON.parse(readFileSync(path, 'utf8'));
  const { ceilings } = config.coplanarOverlaps;
  const current = Object.fromEntries(Object.entries(report.eras).map(([era, { count }]) => [era, count]));
  if (!partial) current.shittahReadings = Object.values(report.toggles).reduce((n, { count }) => n + count, 0);
  let ok = true;
  let lowered = false;
  console.log('metric            | current | ceiling | status');
  console.log('------------------+---------+---------+-------');
  for (const [name, count] of Object.entries(current)) {
    const ceiling = ceilings[name];
    if (typeof ceiling !== 'number') throw new Error(`Missing numeric ceiling for '${name}' in ratchet.json`);
    const status = count > ceiling ? `FAIL (+${count - ceiling})` : count < ceiling ? `IMPROVED (${count - ceiling})` : 'OK';
    if (count > ceiling) ok = false;
    if (lower && count < ceiling) {
      ceilings[name] = count;
      lowered = true;
    }
    console.log(`${name.padEnd(17)} | ${String(count).padStart(7)} | ${String(ceiling).padStart(7)} | ${status}`);
  }
  if (lowered) {
    writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
    console.log('Lowered the ceilings in ratchet.json.');
  }
  if (!ok) console.error('\nAUDIT FAILED: more coplanar overlaps than the ceilings allow. Move the new part off the plane in its builder, or give a flat overlay `polygonOffset`.');
  return ok;
}

async function main() {
  const { values: flags } = parseArgs({
    options: {
      era: { type: 'string', multiple: true },
      'no-toggles': { type: 'boolean', default: false },
      top: { type: 'string', default: '8' },
      json: { type: 'string' },
      lower: { type: 'boolean', default: false },
    },
  });
  const wanted = flags.era ?? ERAS;
  for (const era of wanted) if (!ERAS.includes(era)) throw new Error(`Unknown era "${era}". Choose from: ${ERAS.join(', ')}`);
  const top = Number(flags.top);
  const started = performance.now();
  const seconds = () => `${((performance.now() - started) / 1000).toFixed(1)} s`;

  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'silent' });
  const report = { eras: {}, toggles: {} };
  try {
    for (const era of ERAS.filter((id) => wanted.includes(id))) {
      // Each era has a model of its own. Some readings leave a trace in the vessels, which an era copies when it is built.
      const model = await buildModel(vite);
      withCanvas(() => model.apply(era, model.defaults));
      const meshes = model.meshes();
      const found = findCoplanarOverlaps(meshes);
      const rows = found.sites.map((site) => describe(site, model.amah));
      report.eras[era] = { count: rows.length, duplicates: found.duplicates.length, enclosedPairs: found.enclosed, triangles: found.triangles, sites: rows };
      console.log(`${era}: ${rows.length} overlaps, ${rows.reduce((n, r) => n + r.areaM2, 0).toFixed(1)} m² · ${found.duplicates.length} doubled faces that look alike · ${found.triangles} triangles · ${seconds()}`);
      printPairs(rows, top);
      if (!flags['no-toggles']) {
        const known = new Set(rows.map(nameOf));
        const before = new Map(meshes.map((mesh) => [mesh, stateOf(mesh)]));
        let changes = 0;
        for (const { name, options } of model.readings) {
          withCanvas(() => model.apply(era, options));
          const now = model.meshes();
          const changed = now.filter((mesh) => before.get(mesh) !== stateOf(mesh));
          const still = new Set(now);
          const gone = new Set([...changed, ...meshes.filter((mesh) => !still.has(mesh))]);
          if (!gone.size) continue;
          changes++;
          const fresh = findCoplanarOverlaps(changed, { background: found.index, gone }).sites
            .map((site) => describe(site, model.amah)).filter((row) => !known.has(nameOf(row)));
          if (fresh.length) report.toggles[`${era} ${name}`] = { count: fresh.length, sites: fresh };
        }
        console.log(`  Compared ${model.readings.length} Shittah readings with the default, ${changes} with other meshes · ${seconds()}`);
      }
      console.log('');
    }
  } finally {
    await vite.close();
  }

  const toggles = Object.entries(report.toggles).sort(([, a], [, b]) => b.count - a.count);
  if (toggles.length) {
    console.log('Overlaps that one Shittah reading adds to the default:');
    for (const [name, { count, sites }] of toggles) {
      console.log(`\n${name}: ${count}`);
      printPairs(sites, Math.min(top, 3));
    }
    console.log('');
  }
  if (flags.json) writeFileSync(resolve(flags.json), `${JSON.stringify(report, null, 2)}\n`);
  const partial = Boolean(flags.era) || flags['no-toggles'];
  process.exitCode = checkCeilings(report, partial, flags.lower) ? 0 : 1;
  console.log(`Done in ${seconds()}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Loaders of textures that never come keep Node alive.
  await main().then(() => process.exit(), (error) => {
    console.error('audit-coplanar: the audit could not run:', error);
    process.exit(1);
  });
}

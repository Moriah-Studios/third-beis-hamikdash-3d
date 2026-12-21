/**
 * Exact Indexed Geometry Toolkit (`three@0.188.0`).
 *
 * Provides:
 *  - `weldIndexedGeometry`: exact bit-identical Float32 attribute-aware vertex
 *    deduplicator preserving ALL attributes (`position`, `normal`, `uv`, `uv1`,
 *    `color`, custom attributes, morph attributes) and original triangle order
 *    (required for deterministic source picking), emitting `Uint16Array`
 *    (`< 65536` vertices) or `Uint32Array` indices.
 *  - `IndexedTemplateCache`: reusable cache of indexed boxes, cylinders,
 *    toruses, spheres, and lathe profiles keyed by quantized dimensions/segments.
 *  - `IndexedGeometryBuilder`: zero-allocation growable `Float32Array` /
 *    `Uint32Array` builder that writes transformed templates directly without
 *    constructing temporary `BufferGeometry` objects.
 *
 * Node-headless safe (pure `three` math + TypedArrays, zero DOM/WebGL globals).
 */
import * as THREE from 'three';

type TypedArray =
  | Float32Array
  | Float64Array
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array;

type TypedArrayConstructor = {
  new (length: number): TypedArray;
};

interface AttributeWordView {
  readonly name: string;
  readonly attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  readonly itemSize: number;
  readonly words: Uint32Array;
  readonly tempBuffer: Float32Array | null;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

const nextPow2TableMask = (count: number): number => {
  const target = Math.max(8, count * 2);
  let size = 8;
  while (size < target) size <<= 1;
  return size - 1;
};

/**
 * Materialize an attribute's values as a dense `Uint32Array` of IEEE-754 Float32
 * bit patterns for exact bit-identical comparison and hashing.
 */
function buildWordView(
  name: string,
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  vertexCount: number,
): AttributeWordView {
  const { itemSize } = attr;
  const interleaved = (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  if (!interleaved && !attr.normalized && attr.array instanceof Float32Array) {
    const arr = attr.array;
    const words = new Uint32Array(arr.buffer, arr.byteOffset, vertexCount * itemSize);
    return { name, attr, itemSize, words, tempBuffer: null };
  }
  const f32 = new Float32Array(vertexCount * itemSize);
  for (let i = 0; i < vertexCount; i++) {
    const base = i * itemSize;
    for (let k = 0; k < itemSize; k++) {
      f32[base + k] = attr.getComponent(i, k);
    }
  }
  const words = new Uint32Array(f32.buffer, f32.byteOffset, f32.length);
  return { name, attr, itemSize, words, tempBuffer: f32 };
}

function copyVertexRange(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  firstVertices: Uint32Array,
  uniqueCount: number,
): THREE.BufferAttribute {
  const { itemSize, normalized } = attr;
  const interleaved = (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  if (!interleaved && attr.array && typeof attr.array.constructor === 'function') {
    const Ctor = attr.array.constructor as TypedArrayConstructor;
    const src = attr.array as TypedArray;
    const dst = new Ctor(uniqueCount * itemSize);
    for (let u = 0; u < uniqueCount; u++) {
      const srcBase = firstVertices[u]! * itemSize;
      const dstBase = u * itemSize;
      for (let k = 0; k < itemSize; k++) {
        dst[dstBase + k] = src[srcBase + k]!;
      }
    }
    const out = new THREE.BufferAttribute(dst, itemSize, normalized);
    out.name = attr.name;
    return out;
  }
  const dst = new Float32Array(uniqueCount * itemSize);
  for (let u = 0; u < uniqueCount; u++) {
    const srcVert = firstVertices[u]!;
    const dstBase = u * itemSize;
    for (let k = 0; k < itemSize; k++) {
      dst[dstBase + k] = attr.getComponent(srcVert, k);
    }
  }
  const out = new THREE.BufferAttribute(dst, itemSize, false);
  out.name = attr.name;
  return out;
}

/**
 * Exact bit-identical Float32 attribute-aware vertex deduplicator.
 *
 * Preserves:
 *  - Every attribute present on `geo` (`position`, `normal`, `uv`, `uv1`, `color`, custom attributes)
 *  - Morph target attributes (`morphAttributes`) if present
 *  - Original triangle & vertex emission order (preserving source-picking face indices)
 *  - `geo.groups`, `geo.name`, `geo.userData`
 *
 * Automatically selects `Uint16Array` when unique vertices `< 65536`, else `Uint32Array`.
 * Use `inPlace` only on owned, pre-upload buffers. Welding cannot enlarge the
 * bounds, so retain existing volumes and leave missing ones lazy in that case.
 */
export function weldIndexedGeometry(geo: THREE.BufferGeometry, inPlace = false): THREE.BufferGeometry {
  const posAttr = geo.getAttribute('position');
  if (!posAttr || posAttr.count === 0) {
    const empty = inPlace ? geo : geo.clone();
    if (!empty.index) empty.setIndex(new THREE.BufferAttribute(new Uint16Array(0), 1));
    return empty;
  }

  const vertexCount = posAttr.count;
  const srcIndex = geo.index;
  const indexCount = srcIndex ? srcIndex.count : vertexCount;

  const attrNames = Object.keys(geo.attributes);
  const views: AttributeWordView[] = attrNames.map((name) =>
    buildWordView(name, geo.attributes[name]!, vertexCount),
  );

  // Also include morph attributes in the identity check if any exist so distinct
  // morph deltas at the same base vertex are never accidentally welded together.
  type MorphKey = keyof typeof geo.morphAttributes;
  const morphMap = geo.morphAttributes as Record<
    string,
    (THREE.BufferAttribute | THREE.InterleavedBufferAttribute)[] | undefined
  >;
  const morphKeys = Object.keys(geo.morphAttributes) as MorphKey[];
  const morphViews: { key: string; idx: number; view: AttributeWordView }[] = [];
  for (const key of morphKeys) {
    const list = morphMap[key];
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      const mAttr = list[i];
      if (mAttr) {
        morphViews.push({ key, idx: i, view: buildWordView(`${key}:${i}`, mAttr, vertexCount) });
      }
    }
  }

  const allViews: AttributeWordView[] =
    morphViews.length > 0 ? [...views, ...morphViews.map((m) => m.view)] : views;

  const mask = nextPow2TableMask(vertexCount);
  const table = new Int32Array(mask + 1).fill(-1);
  const firstSrcVert = new Uint32Array(vertexCount);
  const outIndices = new Uint32Array(indexCount);

  let uniqueCount = 0;

  for (let t = 0; t < indexCount; t++) {
    const srcVert = srcIndex ? srcIndex.getX(t) : t;

    let hash = FNV_OFFSET;
    for (let v = 0; v < allViews.length; v++) {
      const view = allViews[v]!;
      const words = view.words;
      const base = srcVert * view.itemSize;
      for (let k = 0; k < view.itemSize; k++) {
        hash = Math.imul(hash ^ words[base + k]!, FNV_PRIME);
        hash ^= hash >>> 15;
      }
    }

    let slot = hash & mask;
    let found = -1;

    while (true) {
      const candidate = table[slot]!;
      if (candidate === -1) break;
      const candVert = firstSrcVert[candidate]!;
      let match = true;
      for (let v = 0; v < allViews.length; v++) {
        const view = allViews[v]!;
        const words = view.words;
        const aBase = candVert * view.itemSize;
        const bBase = srcVert * view.itemSize;
        for (let k = 0; k < view.itemSize; k++) {
          if (words[aBase + k] !== words[bBase + k]) {
            match = false;
            break;
          }
        }
        if (!match) break;
      }
      if (match) {
        found = candidate;
        break;
      }
      slot = (slot + 1) & mask;
    }

    if (found === -1) {
      found = uniqueCount++;
      firstSrcVert[found] = srcVert;
      table[slot] = found;
    }

    outIndices[t] = found;
  }

  const out = inPlace ? geo : new THREE.BufferGeometry();

  for (const view of views) {
    out.setAttribute(view.name, copyVertexRange(view.attr, firstSrcVert, uniqueCount));
  }

  if (morphViews.length > 0) {
    const outMorphMap = out.morphAttributes as Record<
      string,
      (THREE.BufferAttribute | THREE.InterleavedBufferAttribute)[] | undefined
    >;
    for (const { key, idx, view } of morphViews) {
      if (!outMorphMap[key]) outMorphMap[key] = [];
      outMorphMap[key]![idx] = copyVertexRange(view.attr, firstSrcVert, uniqueCount);
    }
  }

  const finalIndex = uniqueCount < 65536 ? new Uint16Array(outIndices) : outIndices;
  out.setIndex(new THREE.BufferAttribute(finalIndex, 1));
  if (inPlace) return out;

  out.name = geo.name;
  out.userData = { ...geo.userData };
  out.morphTargetsRelative = geo.morphTargetsRelative;
  for (const grp of geo.groups) {
    out.addGroup(grp.start, grp.count, grp.materialIndex);
  }
  out.setDrawRange(geo.drawRange.start, geo.drawRange.count);

  if (geo.boundingBox) out.boundingBox = geo.boundingBox.clone();
  else out.computeBoundingBox();

  if (geo.boundingSphere) out.boundingSphere = geo.boundingSphere.clone();
  else out.computeBoundingSphere();

  return out;
}

const quant = (n: number): number => Math.round(n * 1e5);

/**
 * Reusable cache of indexed primitive templates (boxes, cylinders, spheres,
 * toruses, and lathe profiles) keyed by quantized dimensions and segments.
 * Every cached template is welded via `weldIndexedGeometry` and bounds-ready.
 */
export class IndexedTemplateCache {
  private readonly cache = new Map<string, THREE.BufferGeometry>();

  get size(): number {
    return this.cache.size;
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  getOrCreate(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geo = this.cache.get(key);
    if (!geo) {
      const raw = factory();
      geo = weldIndexedGeometry(raw);
      if (raw !== geo) raw.dispose();
      this.cache.set(key, geo);
    }
    return geo;
  }

  getBox(
    width = 1,
    height = 1,
    depth = 1,
    widthSegments = 1,
    heightSegments = 1,
    depthSegments = 1,
  ): THREE.BufferGeometry {
    const key = `box:${quant(width)}:${quant(height)}:${quant(depth)}:${widthSegments}:${heightSegments}:${depthSegments}`;
    return this.getOrCreate(
      key,
      () => new THREE.BoxGeometry(width, height, depth, widthSegments, heightSegments, depthSegments),
    );
  }

  getCylinder(
    radiusTop = 1,
    radiusBottom = 1,
    height = 1,
    radialSegments = 16,
    heightSegments = 1,
    openEnded = false,
    thetaStart = 0,
    thetaLength = Math.PI * 2,
  ): THREE.BufferGeometry {
    const key = `cyl:${quant(radiusTop)}:${quant(radiusBottom)}:${quant(height)}:${radialSegments}:${heightSegments}:${openEnded ? 1 : 0}:${quant(thetaStart)}:${quant(thetaLength)}`;
    return this.getOrCreate(
      key,
      () =>
        new THREE.CylinderGeometry(
          radiusTop,
          radiusBottom,
          height,
          radialSegments,
          heightSegments,
          openEnded,
          thetaStart,
          thetaLength,
        ),
    );
  }

  getSphere(
    radius = 1,
    widthSegments = 16,
    heightSegments = 12,
    phiStart = 0,
    phiLength = Math.PI * 2,
    thetaStart = 0,
    thetaLength = Math.PI,
  ): THREE.BufferGeometry {
    const key = `sph:${quant(radius)}:${widthSegments}:${heightSegments}:${quant(phiStart)}:${quant(phiLength)}:${quant(thetaStart)}:${quant(thetaLength)}`;
    return this.getOrCreate(
      key,
      () =>
        new THREE.SphereGeometry(
          radius,
          widthSegments,
          heightSegments,
          phiStart,
          phiLength,
          thetaStart,
          thetaLength,
        ),
    );
  }

  getTorus(
    radius = 1,
    tube = 0.25,
    radialSegments = 12,
    tubularSegments = 24,
    arc = Math.PI * 2,
  ): THREE.BufferGeometry {
    const key = `tor:${quant(radius)}:${quant(tube)}:${radialSegments}:${tubularSegments}:${quant(arc)}`;
    return this.getOrCreate(
      key,
      () => new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc),
    );
  }

  getLathe(
    points: readonly (readonly [number, number])[] | readonly THREE.Vector2[],
    segments = 16,
    phiStart = 0,
    phiLength = Math.PI * 2,
  ): THREE.BufferGeometry {
    const ptsSig = points
      .map((p) => (Array.isArray(p) ? `${quant(p[0])},${quant(p[1])}` : `${quant((p as THREE.Vector2).x)},${quant((p as THREE.Vector2).y)}`))
      .join(';');
    const key = `lathe:${segments}:${quant(phiStart)}:${quant(phiLength)}:${ptsSig}`;
    return this.getOrCreate(key, () => {
      const vecs = points.map((p) =>
        Array.isArray(p) ? new THREE.Vector2(p[0], p[1]) : (p as THREE.Vector2),
      );
      return new THREE.LatheGeometry(vecs, segments, phiStart, phiLength);
    });
  }

  clear(): void {
    for (const geo of this.cache.values()) geo.dispose();
    this.cache.clear();
  }

  dispose(): void {
    this.clear();
  }
}

export interface IndexedBuilderOptions {
  readonly initialVertices?: number;
  readonly initialIndices?: number;
  readonly includeNormal?: boolean;
  readonly includeUv?: boolean;
  readonly includeUv1?: boolean;
  readonly includeColor?: boolean;
}

const IDENTITY_MATRIX = new THREE.Matrix4();

/**
 * Zero-allocation growable indexed geometry builder.
 *
 * Writes transformed templates directly into pre-allocated `Float32Array` /
 * `Uint32Array` buffers without instantiating intermediate `BufferGeometry` objects.
 * Reusing the builder via `.reset()` incurs zero heap allocations after warm-up.
 */
export class IndexedGeometryBuilder {
  private readonly includeNormal: boolean;
  private readonly includeUv: boolean;
  private readonly includeUv1: boolean;
  private readonly includeColor: boolean;

  private pos: Float32Array;
  private nrm: Float32Array | null;
  private uv: Float32Array | null;
  private uv1: Float32Array | null;
  private col: Float32Array | null;
  private idx: Uint32Array;

  private vCap: number;
  private iCap: number;
  private vCount = 0;
  private iCount = 0;

  private minX = Infinity;
  private minY = Infinity;
  private minZ = Infinity;
  private maxX = -Infinity;
  private maxY = -Infinity;
  private maxZ = -Infinity;

  private readonly normalMat = new THREE.Matrix3();

  constructor(options: IndexedBuilderOptions = {}) {
    this.includeNormal = options.includeNormal ?? true;
    this.includeUv = options.includeUv ?? true;
    this.includeUv1 = options.includeUv1 ?? false;
    this.includeColor = options.includeColor ?? false;

    this.vCap = Math.max(64, options.initialVertices ?? 1024);
    this.iCap = Math.max(128, options.initialIndices ?? 2048);

    this.pos = new Float32Array(this.vCap * 3);
    this.nrm = this.includeNormal ? new Float32Array(this.vCap * 3) : null;
    this.uv = this.includeUv ? new Float32Array(this.vCap * 2) : null;
    this.uv1 = this.includeUv1 ? new Float32Array(this.vCap * 2) : null;
    this.col = this.includeColor ? new Float32Array(this.vCap * 3) : null;
    this.idx = new Uint32Array(this.iCap);
  }

  get vertexCount(): number {
    return this.vCount;
  }

  get indexCount(): number {
    return this.iCount;
  }

  get capacityVertices(): number {
    return this.vCap;
  }

  get capacityIndices(): number {
    return this.iCap;
  }

  reset(): this {
    this.vCount = 0;
    this.iCount = 0;
    this.minX = Infinity;
    this.minY = Infinity;
    this.minZ = Infinity;
    this.maxX = -Infinity;
    this.maxY = -Infinity;
    this.maxZ = -Infinity;
    return this;
  }

  private ensureCapacity(extraVerts: number, extraIndices: number): void {
    const needV = this.vCount + extraVerts;
    if (needV > this.vCap) {
      const nextCap = Math.max(needV, Math.ceil(this.vCap * 1.5));
      this.pos = growFloat32(this.pos, nextCap * 3, this.vCount * 3);
      if (this.nrm) this.nrm = growFloat32(this.nrm, nextCap * 3, this.vCount * 3);
      if (this.uv) this.uv = growFloat32(this.uv, nextCap * 2, this.vCount * 2);
      if (this.uv1) this.uv1 = growFloat32(this.uv1, nextCap * 2, this.vCount * 2);
      if (this.col) this.col = growFloat32(this.col, nextCap * 3, this.vCount * 3);
      this.vCap = nextCap;
    }

    const needI = this.iCount + extraIndices;
    if (needI > this.iCap) {
      const nextICap = Math.max(needI, Math.ceil(this.iCap * 1.5));
      const nextIdx = new Uint32Array(nextICap);
      nextIdx.set(this.idx.subarray(0, this.iCount));
      this.idx = nextIdx;
      this.iCap = nextICap;
    }
  }

  /**
   * Append a transformed template directly into the builder's growing buffers.
   * Handles negative-determinant mirror transforms by flipping triangle winding.
   */
  addTemplate(
    template: THREE.BufferGeometry,
    matrix: THREE.Matrix4 = IDENTITY_MATRIX,
    color?: THREE.Color | readonly [number, number, number],
  ): this {
    const pAttr = template.getAttribute('position');
    if (!pAttr || pAttr.count === 0) return this;

    const tvCount = pAttr.count;
    const tIndex = template.index;
    const tiCount = tIndex ? tIndex.count : tvCount;

    this.ensureCapacity(tvCount, tiCount);

    const me = matrix.elements;
    const m0 = me[0]!, m1 = me[1]!, m2 = me[2]!;
    const m4 = me[4]!, m5 = me[5]!, m6 = me[6]!;
    const m8 = me[8]!, m9 = me[9]!, m10 = me[10]!;
    const m12 = me[12]!, m13 = me[13]!, m14 = me[14]!;

    const det3 =
      m0 * (m5 * m10 - m9 * m6) -
      m4 * (m1 * m10 - m9 * m2) +
      m8 * (m1 * m6 - m5 * m2);
    const flipWinding = det3 < 0;

    let nm0 = 1, nm1 = 0, nm2 = 0, nm3 = 0, nm4 = 1, nm5 = 0, nm6 = 0, nm7 = 0, nm8 = 1;
    if (this.nrm) {
      this.normalMat.getNormalMatrix(matrix);
      const ne = this.normalMat.elements;
      nm0 = ne[0]!; nm1 = ne[1]!; nm2 = ne[2]!;
      nm3 = ne[3]!; nm4 = ne[4]!; nm5 = ne[5]!;
      nm6 = ne[6]!; nm7 = ne[7]!; nm8 = ne[8]!;
    }

    const vBase = this.vCount;
    const pArr = !(pAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && pAttr.array instanceof Float32Array
      ? pAttr.array
      : null;

    const nAttr = this.nrm ? template.getAttribute('normal') : undefined;
    const nArr = nAttr && !(nAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && nAttr.array instanceof Float32Array
      ? nAttr.array
      : null;

    const uvAttr = this.uv ? template.getAttribute('uv') : undefined;
    const uvArr = uvAttr && !(uvAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && uvAttr.array instanceof Float32Array
      ? uvAttr.array
      : null;

    const uv1Attr = this.uv1 ? template.getAttribute('uv1') : undefined;
    const uv1Arr = uv1Attr && !(uv1Attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && uv1Attr.array instanceof Float32Array
      ? uv1Attr.array
      : null;

    const cAttr = this.col ? template.getAttribute('color') : undefined;
    const cArr = cAttr && !(cAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && cAttr.array instanceof Float32Array
      ? cAttr.array
      : null;
    const cItemSize = cAttr ? cAttr.itemSize : 0;

    let tintR = 1, tintG = 1, tintB = 1;
    if (color) {
      if (Array.isArray(color)) {
        tintR = color[0]; tintG = color[1]; tintB = color[2];
      } else {
        const c = color as THREE.Color;
        tintR = c.r; tintG = c.g; tintB = c.b;
      }
    }

    const outP = this.pos;
    const outN = this.nrm;
    const outUv = this.uv;
    const outUv1 = this.uv1;
    const outCol = this.col;

    for (let i = 0; i < tvCount; i++) {
      const i3 = i * 3;
      const o3 = (vBase + i) * 3;

      const px = pArr ? pArr[i3]! : pAttr.getX(i);
      const py = pArr ? pArr[i3 + 1]! : pAttr.getY(i);
      const pz = pArr ? pArr[i3 + 2]! : pAttr.getZ(i);

      const wx = m0 * px + m4 * py + m8 * pz + m12;
      const wy = m1 * px + m5 * py + m9 * pz + m13;
      const wz = m2 * px + m6 * py + m10 * pz + m14;

      outP[o3] = wx;
      outP[o3 + 1] = wy;
      outP[o3 + 2] = wz;

      if (wx < this.minX) this.minX = wx;
      if (wy < this.minY) this.minY = wy;
      if (wz < this.minZ) this.minZ = wz;
      if (wx > this.maxX) this.maxX = wx;
      if (wy > this.maxY) this.maxY = wy;
      if (wz > this.maxZ) this.maxZ = wz;

      if (outN) {
        if (nAttr) {
          const nx = nArr ? nArr[i3]! : nAttr.getX(i);
          const ny = nArr ? nArr[i3 + 1]! : nAttr.getY(i);
          const nz = nArr ? nArr[i3 + 2]! : nAttr.getZ(i);
          const tnx = nm0 * nx + nm3 * ny + nm6 * nz;
          const tny = nm1 * nx + nm4 * ny + nm7 * nz;
          const tnz = nm2 * nx + nm5 * ny + nm8 * nz;
          const len = Math.hypot(tnx, tny, tnz);
          const inv = len > 1e-12 ? 1 / len : 1;
          outN[o3] = tnx * inv;
          outN[o3 + 1] = tny * inv;
          outN[o3 + 2] = tnz * inv;
        } else {
          outN[o3] = 0;
          outN[o3 + 1] = 1;
          outN[o3 + 2] = 0;
        }
      }

      if (outUv) {
        const o2 = (vBase + i) * 2;
        if (uvAttr) {
          const i2 = i * 2;
          outUv[o2] = uvArr ? uvArr[i2]! : uvAttr.getX(i);
          outUv[o2 + 1] = uvArr ? uvArr[i2 + 1]! : uvAttr.getY(i);
        } else {
          outUv[o2] = 0;
          outUv[o2 + 1] = 0;
        }
      }

      if (outUv1) {
        const o2 = (vBase + i) * 2;
        if (uv1Attr) {
          const i2 = i * 2;
          outUv1[o2] = uv1Arr ? uv1Arr[i2]! : uv1Attr.getX(i);
          outUv1[o2 + 1] = uv1Arr ? uv1Arr[i2 + 1]! : uv1Attr.getY(i);
        } else {
          outUv1[o2] = 0;
          outUv1[o2 + 1] = 0;
        }
      }

      if (outCol) {
        if (cAttr) {
          const ci = i * cItemSize;
          const br = cArr ? cArr[ci]! : cAttr.getX(i);
          const bg = cArr ? cArr[ci + 1]! : cAttr.getY(i);
          const bb = cArr ? cArr[ci + 2]! : cAttr.getZ(i);
          outCol[o3] = br * tintR;
          outCol[o3 + 1] = bg * tintG;
          outCol[o3 + 2] = bb * tintB;
        } else {
          outCol[o3] = tintR;
          outCol[o3 + 1] = tintG;
          outCol[o3 + 2] = tintB;
        }
      }
    }

    const outI = this.idx;
    const iBase = this.iCount;
    if (tIndex) {
      const idxArr = tIndex.array;
      if (!flipWinding) {
        for (let i = 0; i < tiCount; i++) {
          outI[iBase + i] = (idxArr[i] as number) + vBase;
        }
      } else {
        for (let i = 0; i + 2 < tiCount; i += 3) {
          outI[iBase + i] = (idxArr[i] as number) + vBase;
          outI[iBase + i + 1] = (idxArr[i + 2] as number) + vBase;
          outI[iBase + i + 2] = (idxArr[i + 1] as number) + vBase;
        }
      }
    } else if (!flipWinding) {
      for (let i = 0; i < tiCount; i++) {
        outI[iBase + i] = i + vBase;
      }
    } else {
      for (let i = 0; i + 2 < tiCount; i += 3) {
        outI[iBase + i] = i + vBase;
        outI[iBase + i + 1] = i + 2 + vBase;
        outI[iBase + i + 2] = i + 1 + vBase;
      }
    }

    this.vCount += tvCount;
    this.iCount += tiCount;
    return this;
  }

  /**
   * Finalize an indexed `BufferGeometry`.
   * Emits `Uint16Array` when `vertexCount < 65536`, else `Uint32Array`.
   */
  build(options: { readonly weld?: boolean; readonly copy?: boolean } = {}): THREE.BufferGeometry {
    const { weld = false, copy = true } = options;
    const geo = new THREE.BufferGeometry();

    if (this.vCount === 0 || this.iCount === 0) {
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
      if (this.nrm) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(0), 3));
      if (this.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(0), 2));
      if (this.uv1) geo.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(0), 2));
      if (this.col) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(0), 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(0), 1));
      geo.boundingBox = new THREE.Box3();
      geo.boundingSphere = new THREE.Sphere();
      return geo;
    }

    const sliceF32 = (src: Float32Array, len: number): Float32Array =>
      copy ? src.slice(0, len) : src.subarray(0, len);

    geo.setAttribute('position', new THREE.BufferAttribute(sliceF32(this.pos, this.vCount * 3), 3));
    if (this.nrm) geo.setAttribute('normal', new THREE.BufferAttribute(sliceF32(this.nrm, this.vCount * 3), 3));
    if (this.uv) geo.setAttribute('uv', new THREE.BufferAttribute(sliceF32(this.uv, this.vCount * 2), 2));
    if (this.uv1) geo.setAttribute('uv1', new THREE.BufferAttribute(sliceF32(this.uv1, this.vCount * 2), 2));
    if (this.col) geo.setAttribute('color', new THREE.BufferAttribute(sliceF32(this.col, this.vCount * 3), 3));

    const idxSlice = this.idx.subarray(0, this.iCount);
    const outIdx = this.vCount < 65536
      ? new Uint16Array(idxSlice)
      : copy ? idxSlice.slice() : idxSlice;
    geo.setIndex(new THREE.BufferAttribute(outIdx, 1));

    geo.boundingBox = new THREE.Box3(
      new THREE.Vector3(this.minX, this.minY, this.minZ),
      new THREE.Vector3(this.maxX, this.maxY, this.maxZ),
    );
    geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());

    return weld ? weldIndexedGeometry(geo, true) : geo;
  }
}

function growFloat32(src: Float32Array, newLength: number, usedLength: number): Float32Array {
  const dst = new Float32Array(newLength);
  dst.set(src.subarray(0, usedLength));
  return dst;
}

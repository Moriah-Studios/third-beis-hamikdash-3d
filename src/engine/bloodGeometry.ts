/**
 * Phase 2 Blood WASM Geometry, Welding, LOD Simplification & Detailed Masonry Accelerator.
 *
 * Lazy-loaded standalone module (zero static imports from `src/main.ts` or `src/engine/scene.ts`).
 *
 * Memory & Buffer Safety Rules (AGENTS.md §4 Rule 4):
 * - Every Blood slice lowers to two wasm32 arguments: `(bytePtr, elementCount)`.
 * - NEVER pass `.subarray()` views of WASM linear memory into `THREE.BufferAttribute`.
 * - ALWAYS re-read `kernel.memory.buffer` after every allocation or WASM call because
 *   `memory.grow` detaches previous `ArrayBuffer` views.
 * - ALWAYS copy exact populated ranges via `.slice()` or `Uint16Array.from(...)` into
 *   standalone backing buffers, and free all WASM allocations in `finally`.
 */
import * as THREE from 'three';
import {
  BLOOD_BUCKETS,
  BLOOD_GROUP_NAME,
  bloodFlags,
  type BloodBuildOptions,
  type BloodBuildResult,
  type BloodWasmExports,
} from './bloodWasm';
import { weldIndexedGeometry } from './indexedGeometry';
import { simplifyGeometry } from './visibility';

/** Phase 2 Detailed Parametric Bayis Shlishi Masonry flag bit (pilasters, quoins, 4-wing fluted colonnades, arches, battlements, diagonal Soreg, 38 Tza'os, flat Sanctuary floor UVs). */
export const BLOOD_FLAG_DETAILED_MASONRY = 512 as const;

export interface BloodGeometryWasmExports extends BloodWasmExports {
  blood_weld_indexed(
    vCount: number, idxCount: number,
    posPtr: number, posLen: number,
    normPtr: number, normLen: number,
    uvPtr: number, uvLen: number,
    idxPtr: number, idxLen: number,
    outPosPtr: number, outPosLen: number,
    outNormPtr: number, outNormLen: number,
    outUvPtr: number, outUvLen: number,
    outIdxPtr: number, outIdxLen: number,
    outCountsPtr: number, outCountsLen: number,
  ): number;
  blood_simplify_grid(
    vCount: number, idxCount: number, cell: number,
    posPtr: number, posLen: number,
    normPtr: number, normLen: number,
    uvPtr: number, uvLen: number,
    idxPtr: number, idxLen: number,
    outPosPtr: number, outPosLen: number,
    outNormPtr: number, outNormLen: number,
    outUvPtr: number, outUvLen: number,
    outIdxPtr: number, outIdxLen: number,
    outCountsPtr: number, outCountsLen: number,
  ): number;
  blood_build_terrain_mesh(
    gridN: number, halfExtentMeters: number,
    outPosPtr: number, outPosLen: number,
    outNormPtr: number, outNormLen: number,
    outUvPtr: number, outUvLen: number,
    outIdxPtr: number, outIdxLen: number,
    outCountsPtr: number, outCountsLen: number,
  ): number;
}

const REQUIRED_GEOMETRY_EXPORTS = [
  'blood_alloc',
  'blood_free',
  'blood_verify_blueprint',
  'blood_build_bayis_shlishi_counts',
  'blood_build_bayis_shlishi',
  'blood_weld_indexed',
  'blood_simplify_grid',
  'blood_build_terrain_mesh',
] as const satisfies readonly (keyof BloodGeometryWasmExports)[];

export type BloodGeometryMaterials = Readonly<Record<(typeof BLOOD_BUCKETS)[number]['material'], THREE.Material>>;
export type BloodGeometrySource = string | URL | BufferSource | BloodGeometryWasmExports;

export interface BloodDetailedBuildOptions extends BloodBuildOptions {
  /** Override the default `BLOOD_FLAG_DETAILED_MASONRY` (512) bit if needed. Defaults to `true`. */
  readonly detailedMasonry?: boolean;
}

export interface BloodGeometryRuntime {
  readonly raw: BloodGeometryWasmExports;
  weldIndexed(geo: THREE.BufferGeometry): THREE.BufferGeometry;
  simplifyGrid(geo: THREE.BufferGeometry, cell: number): THREE.BufferGeometry;
  buildTerrainMesh(gridN: number, halfExtentMeters: number): THREE.BufferGeometry;
  buildDetailedBayisShlishi(library: BloodGeometryMaterials, options: BloodDetailedBuildOptions): BloodBuildResult;
}

const fail = (reason: string): never => {
  throw new Error(`Blood Geometry WASM: ${reason}`);
};

const defaultKernelUrl = (): string => new URL('wasm/mikdash-blood.wasm', document.baseURI).href;

const isExports = (source: BloodGeometrySource): source is BloodGeometryWasmExports =>
  typeof source === 'object' && source !== null && 'blood_alloc' in source;

async function instantiate(source: Exclude<BloodGeometrySource, BloodGeometryWasmExports>): Promise<BloodGeometryWasmExports> {
  let bytes: BufferSource;
  if (typeof source === 'string' || source instanceof URL) {
    const response = await fetch(source);
    if (!response.ok) fail(`kernel fetch returned ${response.status}`);
    bytes = await response.arrayBuffer();
  } else {
    bytes = source;
  }
  const { instance } = await WebAssembly.instantiate(bytes, {});
  return instance.exports as unknown as BloodGeometryWasmExports;
}

/** Extract a contiguous Float32Array from a BufferAttribute without modifying the original. */
function extractFloat32(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  vertexCount: number,
): Float32Array {
  const { itemSize } = attr;
  const interleaved = (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  if (!interleaved && !attr.normalized && attr.array instanceof Float32Array && attr.array.length >= vertexCount * itemSize) {
    return attr.array;
  }
  const out = new Float32Array(vertexCount * itemSize);
  for (let i = 0; i < vertexCount; i++) {
    const base = i * itemSize;
    for (let k = 0; k < itemSize; k++) out[base + k] = attr.getComponent(i, k);
  }
  return out;
}

/** Extract a contiguous Uint32Array from a BufferGeometry index attribute. */
function extractIndexUint32(indexAttr: THREE.BufferAttribute): Uint32Array {
  if (indexAttr.array instanceof Uint32Array && indexAttr.array.length >= indexAttr.count) {
    return indexAttr.array;
  }
  const out = new Uint32Array(indexAttr.count);
  for (let i = 0; i < indexAttr.count; i++) out[i] = indexAttr.getX(i);
  return out;
}

function hasOnlyStandardAttributes(geo: THREE.BufferGeometry, requireNormal: boolean): boolean {
  if (Object.keys(geo.morphAttributes).length > 0) return false;
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') return false;
  }
  if (!geo.getAttribute('position')) return false;
  if (requireNormal && !geo.getAttribute('normal')) return false;
  return true;
}

function copyCommonGeometryMetadata(src: THREE.BufferGeometry, dst: THREE.BufferGeometry): void {
  dst.name = src.name;
  dst.userData = { ...src.userData };
  dst.morphTargetsRelative = src.morphTargetsRelative;
  for (const grp of src.groups) dst.addGroup(grp.start, grp.count, grp.materialIndex);
  dst.setDrawRange(src.drawRange.start, src.drawRange.count);
}

/** Load and verify the Phase 2 Blood Geometry WASM runtime. */
export async function loadBloodGeometryRuntime(
  source: BloodGeometrySource = defaultKernelUrl(),
): Promise<BloodGeometryRuntime> {
  const kernel = isExports(source) ? source : await instantiate(source);
  for (const name of REQUIRED_GEOMETRY_EXPORTS) {
    if (typeof kernel[name] !== 'function') fail(`${name} is missing`);
  }
  if (!kernel.memory?.buffer) fail('linear memory is missing');
  kernel.__wasm_call_ctors?.();
  if (kernel.blood_verify_blueprint() !== 0) fail('blueprint verification failed');
  return createBloodGeometryRuntime(kernel);
}

/** Wrap already-instantiated Blood Geometry WASM exports. */
export function createBloodGeometryRuntime(kernel: BloodGeometryWasmExports): BloodGeometryRuntime {
  const allocate = (bytes: number, align = 16): number => {
    if (bytes === 0) return 0;
    const ptr = kernel.blood_alloc(bytes, align) >>> 0;
    return ptr || fail(`failed to allocate ${bytes} bytes in WASM linear memory`);
  };

  const withScratch = <T>(sizes: readonly number[], run: (ptrs: readonly number[]) => T): T => {
    const ptrs: number[] = [];
    try {
      for (const size of sizes) ptrs.push(allocate(size, 16));
      return run(ptrs);
    } finally {
      for (let i = ptrs.length - 1; i >= 0; i--) {
        const ptr = ptrs[i]!;
        const size = sizes[i]!;
        if (ptr !== 0 && size > 0) kernel.blood_free(ptr, size);
      }
    }
  };

  // Always re-read kernel.memory.buffer before reading/copying because any WASM call may grow memory.
  const copyFloat32 = (ptr: number, length: number): Float32Array<ArrayBuffer> =>
    new Float32Array(kernel.memory.buffer, ptr, length).slice();
  const copyUint32 = (ptr: number, length: number): Uint32Array<ArrayBuffer> =>
    new Uint32Array(kernel.memory.buffer, ptr, length).slice();
  const copyIndex = (ptr: number, length: number, maxVertexExclusive: number): Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> => {
    const view = new Uint32Array(kernel.memory.buffer, ptr, length);
    // 65535 is reserved for primitive restart in WebGL2.
    if (maxVertexExclusive < 65535) {
      const out = new Uint16Array(length);
      out.set(view);
      return out;
    }
    return view.slice();
  };

  const runtime: BloodGeometryRuntime = {
    raw: kernel,

    weldIndexed(geo) {
      const posAttr = geo.getAttribute('position');
      if (!posAttr || posAttr.count === 0) {
        const empty = geo.clone();
        if (!empty.index) empty.setIndex(new THREE.BufferAttribute(new Uint16Array(0), 1));
        return empty;
      }
      if (geo.index && geo.index.count === 0) return weldIndexedGeometry(geo);
      if (!hasOnlyStandardAttributes(geo, false)) return weldIndexedGeometry(geo);

      const vCount = posAttr.count;
      const srcIdxAttr = geo.index;
      const idxCount = srcIdxAttr ? srcIdxAttr.count : 0;
      const totalIdx = idxCount > 0 ? idxCount : vCount;
      const normAttr = geo.getAttribute('normal');
      const uvAttr = geo.getAttribute('uv');
      const hasNorm = normAttr !== undefined;
      const hasUv = uvAttr !== undefined;

      const posArr = extractFloat32(posAttr, vCount);
      const normArr = hasNorm ? extractFloat32(normAttr, vCount) : null;
      const uvArr = hasUv ? extractFloat32(uvAttr, vCount) : null;
      const idxArr = srcIdxAttr ? extractIndexUint32(srcIdxAttr) : null;

      const posBytes = vCount * 12;
      const normBytes = hasNorm ? vCount * 12 : 0;
      const uvBytes = hasUv ? vCount * 8 : 0;
      const inIdxBytes = idxCount * 4;
      const outIdxBytes = totalIdx * 4;

      return withScratch(
        [posBytes, normBytes, uvBytes, inIdxBytes, posBytes, normBytes, uvBytes, outIdxBytes, 8],
        ([inP, inN, inU, inI, outP, outN, outU, outI, outC]) => {
          // Re-read memory.buffer after all allocations have settled.
          const buf = kernel.memory.buffer;
          new Float32Array(buf, inP!, vCount * 3).set(posArr.length === vCount * 3 ? posArr : posArr.subarray(0, vCount * 3));
          if (hasNorm && normArr) {
            new Float32Array(buf, inN!, vCount * 3).set(normArr.length === vCount * 3 ? normArr : normArr.subarray(0, vCount * 3));
          }
          if (hasUv && uvArr) {
            new Float32Array(buf, inU!, vCount * 2).set(uvArr.length === vCount * 2 ? uvArr : uvArr.subarray(0, vCount * 2));
          }
          if (idxCount > 0 && idxArr) {
            new Uint32Array(buf, inI!, idxCount).set(idxArr.length === idxCount ? idxArr : idxArr.subarray(0, idxCount));
          }

          const rc = kernel.blood_weld_indexed(
            vCount, idxCount,
            inP!, vCount * 3,
            inN!, hasNorm ? vCount * 3 : 0,
            inU!, hasUv ? vCount * 2 : 0,
            inI!, idxCount,
            outP!, vCount * 3,
            outN!, hasNorm ? vCount * 3 : 0,
            outU!, hasUv ? vCount * 2 : 0,
            outI!, totalIdx,
            outC!, 2,
          );
          if (rc !== 0) fail(`blood_weld_indexed failed with code ${rc}`);

          // Re-read memory.buffer after WASM execution.
          const counts = copyUint32(outC!, 2);
          const uniqueVerts = counts[0]!;
          const outIdxCount = counts[1]!;

          const out = new THREE.BufferGeometry();
          out.setAttribute('position', new THREE.BufferAttribute(copyFloat32(outP!, uniqueVerts * 3), 3));
          if (hasNorm) {
            out.setAttribute('normal', new THREE.BufferAttribute(copyFloat32(outN!, uniqueVerts * 3), 3));
          }
          if (hasUv) {
            out.setAttribute('uv', new THREE.BufferAttribute(copyFloat32(outU!, uniqueVerts * 2), 2));
          }
          const finalIdx = copyIndex(outI!, outIdxCount, uniqueVerts < 65536 ? 0 : 65536);
          out.setIndex(new THREE.BufferAttribute(finalIdx, 1));
          copyCommonGeometryMetadata(geo, out);
          if (geo.boundingBox) out.boundingBox = geo.boundingBox.clone();
          else out.computeBoundingBox();
          if (geo.boundingSphere) out.boundingSphere = geo.boundingSphere.clone();
          else out.computeBoundingSphere();
          return out;
        },
      );
    },

    simplifyGrid(geo, cell) {
      if (!(cell > 0) || !Number.isFinite(cell)) fail(`invalid simplify cell size: ${cell}`);
      const posAttr = geo.getAttribute('position');
      if (!posAttr || posAttr.count === 0) return simplifyGeometry(geo, cell);
      if (geo.index && geo.index.count === 0) return simplifyGeometry(geo, cell);
      if (!hasOnlyStandardAttributes(geo, true)) return simplifyGeometry(geo, cell);

      const vCount = posAttr.count;
      const srcIdxAttr = geo.index;
      const idxCount = srcIdxAttr ? srcIdxAttr.count : 0;
      const totalIdx = idxCount > 0 ? idxCount : vCount;
      const normAttr = geo.getAttribute('normal')!;
      const uvAttr = geo.getAttribute('uv');
      const hasUv = uvAttr !== undefined;

      const posArr = extractFloat32(posAttr, vCount);
      const normArr = extractFloat32(normAttr, vCount);
      const uvArr = hasUv ? extractFloat32(uvAttr, vCount) : null;
      const idxArr = srcIdxAttr ? extractIndexUint32(srcIdxAttr) : null;

      const posBytes = vCount * 12;
      const uvBytes = hasUv ? vCount * 8 : 0;
      const inIdxBytes = idxCount * 4;
      const outIdxBytes = totalIdx * 4;

      return withScratch(
        [posBytes, posBytes, uvBytes, inIdxBytes, posBytes, posBytes, uvBytes, outIdxBytes, 8],
        ([inP, inN, inU, inI, outP, outN, outU, outI, outC]) => {
          const buf = kernel.memory.buffer;
          new Float32Array(buf, inP!, vCount * 3).set(posArr.length === vCount * 3 ? posArr : posArr.subarray(0, vCount * 3));
          new Float32Array(buf, inN!, vCount * 3).set(normArr.length === vCount * 3 ? normArr : normArr.subarray(0, vCount * 3));
          if (hasUv && uvArr) {
            new Float32Array(buf, inU!, vCount * 2).set(uvArr.length === vCount * 2 ? uvArr : uvArr.subarray(0, vCount * 2));
          }
          if (idxCount > 0 && idxArr) {
            new Uint32Array(buf, inI!, idxCount).set(idxArr.length === idxCount ? idxArr : idxArr.subarray(0, idxCount));
          }

          const rc = kernel.blood_simplify_grid(
            vCount, idxCount, cell,
            inP!, vCount * 3,
            inN!, vCount * 3,
            inU!, hasUv ? vCount * 2 : 0,
            inI!, idxCount,
            outP!, vCount * 3,
            outN!, vCount * 3,
            outU!, hasUv ? vCount * 2 : 0,
            outI!, totalIdx,
            outC!, 2,
          );
          if (rc !== 0) fail(`blood_simplify_grid failed with code ${rc}`);

          const counts = copyUint32(outC!, 2);
          const outVerts = counts[0]!;
          const outIdxCount = counts[1]!;

          const out = new THREE.BufferGeometry();
          out.setAttribute('position', new THREE.BufferAttribute(copyFloat32(outP!, outVerts * 3), 3));
          out.setAttribute('normal', new THREE.BufferAttribute(copyFloat32(outN!, outVerts * 3), 3));
          if (hasUv) {
            out.setAttribute('uv', new THREE.BufferAttribute(copyFloat32(outU!, outVerts * 2), 2));
          }
          out.setIndex(new THREE.BufferAttribute(copyIndex(outI!, outIdxCount, outVerts), 1));
          out.morphTargetsRelative = geo.morphTargetsRelative;
          out.computeBoundingBox();
          out.computeBoundingSphere();
          return out;
        },
      );
    },

    buildTerrainMesh(gridN, halfExtentMeters) {
      if (!Number.isInteger(gridN) || gridN <= 0 || gridN > 2048) {
        fail(`invalid terrain grid resolution: ${gridN}`);
      }
      if (!(halfExtentMeters > 0) || !Number.isFinite(halfExtentMeters)) {
        fail(`invalid terrain halfExtentMeters: ${halfExtentMeters}`);
      }
      const side = gridN + 1;
      const vCount = side * side;
      const iCount = gridN * gridN * 6;

      return withScratch(
        [vCount * 12, vCount * 12, vCount * 8, iCount * 4, 8],
        ([outP, outN, outU, outI, outC]) => {
          const rc = kernel.blood_build_terrain_mesh(
            gridN, halfExtentMeters,
            outP!, vCount * 3,
            outN!, vCount * 3,
            outU!, vCount * 2,
            outI!, iCount,
            outC!, 2,
          );
          if (rc !== 0) fail(`blood_build_terrain_mesh failed with code ${rc}`);

          const counts = copyUint32(outC!, 2);
          const actualV = counts[0]!;
          const actualI = counts[1]!;
          if (actualV !== vCount || actualI !== iCount) {
            fail(`unexpected terrain counts (${actualV}, ${actualI})`);
          }

          const geo = new THREE.BufferGeometry();
          geo.name = `blood-terrain-${gridN}x${gridN}`;
          geo.setAttribute('position', new THREE.BufferAttribute(copyFloat32(outP!, actualV * 3), 3));
          geo.setAttribute('normal', new THREE.BufferAttribute(copyFloat32(outN!, actualV * 3), 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(copyFloat32(outU!, actualV * 2), 2));
          geo.setIndex(new THREE.BufferAttribute(copyIndex(outI!, actualI, actualV), 1));
          geo.computeBoundingBox();
          geo.computeBoundingSphere();
          return geo;
        },
      );
    },

    buildDetailedBayisShlishi(library, options) {
      const started = performance.now();
      const { amahMeters, detailedMasonry = true } = options;
      if (!(amahMeters > 0) || !Number.isFinite(amahMeters)) fail(`invalid amahMeters: ${amahMeters}`);

      const baseFlags = bloodFlags({ omitAltar: true, ...options });
      const flags = detailedMasonry ? (baseFlags | BLOOD_FLAG_DETAILED_MASONRY) : baseFlags;

      const [vertices, indices] = withScratch([8], ([outC]) => {
        const buckets = kernel.blood_build_bayis_shlishi_counts(flags, outC!, 2);
        if (buckets !== BLOOD_BUCKETS.length) fail(`${buckets} buckets instead of ${BLOOD_BUCKETS.length}`);
        return copyUint32(outC!, 2);
      }) as unknown as [number, number];
      if (!vertices || !indices) fail('empty detailed Bayis Shlishi plan');

      const parts = withScratch(
        [vertices * 12, vertices * 12, vertices * 8, indices * 4, 96],
        ([posP, normP, uvP, idxP, metaP]) => {
          const written = kernel.blood_build_bayis_shlishi(
            flags, amahMeters,
            posP!, vertices * 3,
            normP!, vertices * 3,
            uvP!, vertices * 2,
            idxP!, indices,
            metaP!, 24,
          ) >>> 0;
          if (written !== vertices) fail(`wrote ${written} of ${vertices} vertices`);
          const table = copyUint32(metaP!, 24);
          return BLOOD_BUCKETS.map((bucket, b) => {
            const firstVertex = table[b * 4]!;
            const vertexCount = table[b * 4 + 1]!;
            const firstIndex = table[b * 4 + 2]!;
            const indexCount = table[b * 4 + 3]!;
            if (firstVertex + vertexCount > vertices || firstIndex + indexCount > indices) {
              fail(`${bucket.name} lies outside the plan`);
            }
            return {
              bucket,
              firstVertex,
              vertexCount,
              position: copyFloat32(posP! + firstVertex * 12, vertexCount * 3),
              normal: copyFloat32(normP! + firstVertex * 12, vertexCount * 3),
              uv: copyFloat32(uvP! + firstVertex * 8, vertexCount * 2),
              index: copyUint32(idxP! + firstIndex * 4, indexCount),
            };
          });
        },
      );

      const group = new THREE.Group();
      group.name = BLOOD_GROUP_NAME;
      const geometries: THREE.BufferGeometry[] = [];
      const dispose = (): void => {
        group.removeFromParent();
        for (const geometry of geometries) geometry.dispose();
        geometries.length = 0;
      };
      try {
        for (const { bucket, firstVertex, vertexCount, position, normal, uv, index } of parts) {
          if (!index.length) continue;
          for (let i = 0; i < index.length; i++) {
            const local = index[i]! - firstVertex;
            if (local < 0 || local >= vertexCount) fail(`${bucket.name} references out-of-bucket vertex`);
            index[i] = local;
          }
          const material = library[bucket.material];
          const [tileU, tileV] = (material.userData.tileMeters as readonly [number, number] | undefined) ?? [1, 1];
          for (let i = 0; i < uv.length; i += 2) {
            uv[i] = uv[i]! / tileU;
            uv[i + 1] = uv[i + 1]! / tileV;
          }
          const geometry = new THREE.BufferGeometry();
          geometries.push(geometry);
          geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
          geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
          geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          const finalIndex = vertexCount < 65535 ? (() => { const out = new Uint16Array(index.length); out.set(index); return out; })() : index;
          geometry.setIndex(new THREE.BufferAttribute(finalIndex, 1));
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
          if (!Number.isFinite(geometry.boundingSphere!.radius)) fail(`${bucket.name} has non-finite bounds`);
          const mesh = new THREE.Mesh(geometry, material);
          mesh.name = `blood: ${bucket.name}`;
          mesh.castShadow = mesh.receiveShadow = true;
          group.add(mesh);
        }
      } catch (error) {
        dispose();
        throw error;
      }

      return {
        group,
        stats: {
          vertices,
          triangles: indices / 3,
          meshes: geometries.length,
          buildMs: performance.now() - started,
          flags,
        },
        dispose,
      };
    },
  };

  return runtime;
}

/** Exact bit-identical Float32 spatial-hash vertex welding via Blood WASM. */
export function weldIndexedWithBlood(
  runtime: BloodGeometryRuntime,
  geo: THREE.BufferGeometry,
): THREE.BufferGeometry {
  return runtime.weldIndexed(geo);
}

/** Normal-preserving spatial cell LOD simplification via Blood WASM. */
export function simplifyGridWithBlood(
  runtime: BloodGeometryRuntime,
  geo: THREE.BufferGeometry,
  cell: number,
): THREE.BufferGeometry {
  return runtime.simplifyGrid(geo, cell);
}

/** Indexed Jerusalem terrain heightfield generation via Blood WASM. */
export function buildTerrainMeshWithBlood(
  runtime: BloodGeometryRuntime,
  gridN: number,
  halfExtentMeters: number,
): THREE.BufferGeometry {
  return runtime.buildTerrainMesh(gridN, halfExtentMeters);
}

/** Detailed Parametric Bayis Shlishi masonry builder (flag 512) via Blood WASM. */
export function buildDetailedBayisShlishiWithBlood(
  runtime: BloodGeometryRuntime,
  library: BloodGeometryMaterials,
  options: BloodDetailedBuildOptions,
): BloodBuildResult {
  return runtime.buildDetailedBayisShlishi(library, options);
}

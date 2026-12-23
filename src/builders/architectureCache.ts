/**
 * The finished masonry of the Third Temple as one file in the package of the Android app. A phone then reads it at the
 * first start and does not have to build it. `scripts/bake-native-architecture.mjs` writes the file during
 * `npm run build:native`, with the worker of that same build. The website has neither the file nor this module.
 *
 * The file is one gzip stream, whose checksum finds any damage. In it: the letters `MKARCH1\n`, the length of the header
 * (32 bits, little-endian), the header as JSON, and every buffer in the order of `sizes`. Buffers are read one by one into
 * memory of their own, so that the file and its contents never stand in memory side by side.
 *
 * Only types are imported here, so that Node can run this file as it is.
 */
import type { SerializedAttribute, SerializedGeometry, SerializedIndex } from '../engine/geometryWorkerPool';
import type { SavedMasonry } from './templeArchitecture';

/** Not `.gz`: the Android tools unpack such a file and change its name. */
export const ARCHITECTURE_FILE = 'data/third-house-arch-cache.bin';
const MAGIC = 'MKARCH1\n';
/** Milliseconds. The file is on the device; building the masonry takes a phone several seconds. */
const LOAD_LIMIT = 20_000;

/** In the header a number stands in the place of each buffer. */
type Stored<T extends { buffer: ArrayBuffer }> = Omit<T, 'buffer'> & { buffer: number };
type StoredGeometry = Omit<SerializedGeometry, 'attributes' | 'index'> & {
  attributes: Stored<SerializedAttribute>[];
  index: Stored<SerializedIndex> | null;
};
export interface ArchitectureHeader {
  /** `formatGeometryCacheKey(masonryKey(...))` of the build that the file belongs to. The same key as in IndexedDB. */
  key: string;
  sizes: number[];
  stages: SavedMasonry['stages'];
  geometries: StoredGeometry[];
}

/** The contents of the file before gzip. */
export function packMasonry(key: string, { stages, geometries }: SavedMasonry): Uint8Array[] {
  const numbers = new Map<ArrayBuffer, number>();
  const numbered = <T extends { buffer: ArrayBuffer }>(part: T): Stored<T> => {
    if (!numbers.has(part.buffer)) numbers.set(part.buffer, numbers.size);
    return { ...part, buffer: numbers.get(part.buffer)! };
  };
  const header: ArchitectureHeader = {
    key,
    geometries: geometries.map((geometry) => ({
      ...geometry, attributes: geometry.attributes.map(numbered), index: geometry.index && numbered(geometry.index),
    })),
    stages,
    sizes: [...numbers.keys()].map(({ byteLength }) => byteLength),
  };
  const json = new TextEncoder().encode(JSON.stringify(header));
  const start = new Uint8Array(MAGIC.length + 4);
  new TextEncoder().encodeInto(MAGIC, start);
  new DataView(start.buffer).setUint32(MAGIC.length, json.length, true);
  return [start, json, ...[...numbers.keys()].map((buffer) => new Uint8Array(buffer))];
}

/** Reads the file. Rejects when it is damaged or belongs to another build. */
export async function unpackMasonry(gzip: ReadableStream<Uint8Array>, key: string): Promise<SavedMasonry> {
  const reader = gzip.pipeThrough(new DecompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  let piece: Uint8Array = new Uint8Array(0);
  const take = async (length: number): Promise<ArrayBuffer> => {
    const target = new Uint8Array(length);
    for (let filled = 0; filled < length;) {
      if (!piece.length) {
        const { done, value } = await reader.read();
        if (done) throw new Error('The masonry file is too short');
        piece = value;
      }
      const part = piece.subarray(0, length - filled);
      target.set(part, filled);
      filled += part.length;
      piece = piece.subarray(part.length);
    }
    return target.buffer;
  };
  try {
    const start = await take(MAGIC.length + 4);
    if (new TextDecoder().decode(start.slice(0, MAGIC.length)) !== MAGIC) throw new Error('Not a masonry file');
    const header = JSON.parse(new TextDecoder().decode(await take(new DataView(start).getUint32(MAGIC.length, true)))) as ArchitectureHeader;
    if (header.key !== key) throw new Error(`The masonry file is of ${header.key}, wanted ${key}`);
    const buffers: ArrayBuffer[] = [];
    for (const size of header.sizes) buffers.push(await take(size));
    // The checksum of gzip comes last. A wrong one makes this read fail.
    if (piece.length || !(await reader.read()).done) throw new Error('The masonry file is too long');
    const filled = <T extends { buffer: ArrayBuffer }>(part: Stored<T>): T => {
      const buffer = buffers[part.buffer];
      if (!buffer) throw new Error('A buffer is missing in the masonry file');
      return { ...part, buffer } as unknown as T;
    };
    return {
      stages: header.stages,
      geometries: header.geometries.map((geometry) => ({
        ...geometry,
        attributes: geometry.attributes.map((attribute) => filled<SerializedAttribute>(attribute)),
        index: geometry.index && filled<SerializedIndex>(geometry.index),
      })),
    };
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  }
}

/** The masonry out of the package of the app. Rejects when the file is missing, damaged, of another build or too slow. */
export async function loadPackagedMasonry(key: string): Promise<SavedMasonry> {
  const stop = new AbortController();
  const limit = setTimeout(() => stop.abort(new Error('The masonry file took too long')), LOAD_LIMIT);
  try {
    const response = await fetch(new URL(ARCHITECTURE_FILE, document.baseURI), { signal: stop.signal });
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status} loading ${ARCHITECTURE_FILE}`);
    return await unpackMasonry(response.body, key);
  } finally {
    clearTimeout(limit);
  }
}

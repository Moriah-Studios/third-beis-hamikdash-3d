/**
 * Off-Main-Thread Web Worker Geometry Pool & IndexedDB LRU Cache (`three@0.188.0`).
 *
 * Features:
 *  - Zero-copy Transferable `ArrayBuffer` serialization/deserialization for
 *    `THREE.BufferGeometry` attributes, indices, groups, and bounding volumes.
 *  - Async IndexedDB compiled geometry cache keyed by
 *    `(appVersion, era, shittahHash, amahCm, quality, bucket?)` with LRU eviction
 *    under a configurable byte budget (default 128 MB).
 *  - `CancellationTokenSource` / `CancellationToken` for clean cancellation during
 *    rapid era / Shittah / Amah switching.
 *  - Automatic graceful fallback when `indexedDB`, `Worker`, `Blob`, or `URL.createObjectURL`
 *    are unavailable (Node headless export, restricted iframes, private browsing).
 */
import * as THREE from 'three';

export type GeometryArrayType =
  | 'float32'
  | 'uint16'
  | 'uint32'
  | 'int16'
  | 'int32'
  | 'uint8'
  | 'int8';

type TypedArray =
  | Float32Array
  | Uint16Array
  | Uint32Array
  | Int16Array
  | Int32Array
  | Uint8Array
  | Int8Array;

export interface SerializedAttribute {
  readonly name: string;
  readonly buffer: ArrayBuffer;
  readonly itemSize: number;
  readonly arrayType: GeometryArrayType;
  readonly normalized: boolean;
}

export interface SerializedIndex {
  readonly buffer: ArrayBuffer;
  readonly arrayType: 'uint16' | 'uint32';
}

export interface SerializedGroup {
  readonly start: number;
  readonly count: number;
  readonly materialIndex?: number;
}

export interface SerializedGeometry {
  readonly id: string;
  readonly attributes: readonly SerializedAttribute[];
  readonly index: SerializedIndex | null;
  readonly groups: readonly SerializedGroup[];
  readonly boundingBox?: readonly [number, number, number, number, number, number];
  readonly boundingSphere?: readonly [number, number, number, number];
}

export interface GeometryCacheKey {
  readonly appVersion: string;
  readonly era: string;
  readonly shittahHash: string;
  readonly amahCm: number;
  readonly quality: string;
  readonly bucket?: string;
}

export interface CachedGeometryEntry {
  readonly key: string;
  readonly meta: GeometryCacheKey;
  readonly geometries: readonly SerializedGeometry[];
  /** Plain data that says how the caller puts the geometries together again. */
  readonly manifest?: unknown;
  readonly byteLength: number;
  readonly lastAccess: number;
  readonly createdAt: number;
}

export interface GeometryCacheStats {
  readonly available: boolean;
  readonly entryCount: number;
  readonly totalBytes: number;
  readonly budgetBytes: number;
  readonly hits: number;
  readonly misses: number;
  readonly evictions: number;
}

/**
 * Deterministic 64-bit FNV-1a hex hash of a Shittah option object (key-order independent).
 */
export function hashShittahOptions(options: Readonly<Record<string, unknown>>): string {
  const keys = Object.keys(options).sort();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    const v = options[k];
    const segment = `${k}=${v === undefined ? '' : String(v)};`;
    for (let j = 0; j < segment.length; j++) {
      const c = segment.charCodeAt(j);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + j), 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function formatGeometryCacheKey(key: GeometryCacheKey): string {
  const base = `${key.appVersion}|${key.era}|${key.shittahHash}|${key.amahCm}|${key.quality}`;
  return key.bucket ? `${base}|${key.bucket}` : base;
}

function detectArrayType(arr: ArrayLike<number>): GeometryArrayType {
  if (arr instanceof Float32Array) return 'float32';
  if (arr instanceof Uint16Array) return 'uint16';
  if (arr instanceof Uint32Array) return 'uint32';
  if (arr instanceof Int16Array) return 'int16';
  if (arr instanceof Int32Array) return 'int32';
  if (arr instanceof Uint8Array) return 'uint8';
  if (arr instanceof Int8Array) return 'int8';
  return 'float32';
}

function createTypedView(buffer: ArrayBuffer, arrayType: GeometryArrayType): TypedArray {
  switch (arrayType) {
    case 'float32': return new Float32Array(buffer);
    case 'uint16': return new Uint16Array(buffer);
    case 'uint32': return new Uint32Array(buffer);
    case 'int16': return new Int16Array(buffer);
    case 'int32': return new Int32Array(buffer);
    case 'uint8': return new Uint8Array(buffer);
    case 'int8': return new Int8Array(buffer);
  }
}

function extractOwnedBuffer(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  cloneBuffers: boolean,
): { buffer: ArrayBuffer; arrayType: GeometryArrayType } {
  const isInterleaved = (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  if (isInterleaved) {
    const out = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++) {
      for (let k = 0; k < attr.itemSize; k++) {
        out[i * attr.itemSize + k] = attr.getComponent(i, k);
      }
    }
    return { buffer: out.buffer, arrayType: 'float32' };
  }

  const arr = attr.array as TypedArray;
  const arrayType = detectArrayType(arr);
  const fullView = arr.byteOffset === 0 && arr.byteLength === arr.buffer.byteLength;
  if (!cloneBuffers && fullView && arr.buffer instanceof ArrayBuffer) {
    return { buffer: arr.buffer, arrayType };
  }
  const copy = new Uint8Array(arr.byteLength);
  copy.set(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  return { buffer: copy.buffer, arrayType };
}

export function computeSerializedByteLength(payload: SerializedGeometry): number {
  let bytes = payload.index ? payload.index.buffer.byteLength : 0;
  for (const attr of payload.attributes) bytes += attr.buffer.byteLength;
  return bytes;
}

export function collectTransferables(geometries: readonly SerializedGeometry[]): ArrayBuffer[] {
  const set = new Set<ArrayBuffer>();
  for (const geo of geometries) {
    for (const attr of geo.attributes) set.add(attr.buffer);
    if (geo.index) set.add(geo.index.buffer);
  }
  return [...set];
}

/**
 * Serialize a `THREE.BufferGeometry` into a zero-copy Transferable payload.
 * Set `cloneBuffers: true` (default) when the caller keeps reading the source geometry;
 * set `cloneBuffers: false` to transfer owned `ArrayBuffer`s with zero copy.
 */
export function serializeBufferGeometry(
  geo: THREE.BufferGeometry,
  id = '',
  options: { readonly cloneBuffers?: boolean } = {},
): { payload: SerializedGeometry; transfer: ArrayBuffer[]; byteLength: number } {
  const cloneBuffers = options.cloneBuffers ?? true;
  const transferSet = new Set<ArrayBuffer>();
  const attributes: SerializedAttribute[] = [];
  let byteLength = 0;

  for (const name of Object.keys(geo.attributes)) {
    const attr = geo.attributes[name];
    if (!attr) continue;
    const { buffer, arrayType } = extractOwnedBuffer(attr, cloneBuffers);
    transferSet.add(buffer);
    byteLength += buffer.byteLength;
    attributes.push({
      name,
      buffer,
      itemSize: attr.itemSize,
      arrayType,
      normalized: attr.normalized,
    });
  }

  let index: SerializedIndex | null = null;
  if (geo.index) {
    const idxAttr = geo.index;
    const { buffer, arrayType } = extractOwnedBuffer(idxAttr, cloneBuffers);
    let finalBuffer = buffer;
    let finalType: 'uint16' | 'uint32';
    if (arrayType === 'uint16' || arrayType === 'uint32') {
      finalType = arrayType;
    } else {
      const converted = new Uint32Array(idxAttr.count);
      for (let i = 0; i < idxAttr.count; i++) converted[i] = idxAttr.getX(i);
      finalBuffer = converted.buffer;
      finalType = 'uint32';
    }
    transferSet.add(finalBuffer);
    byteLength += finalBuffer.byteLength;
    index = { buffer: finalBuffer, arrayType: finalType };
  }

  const groups: SerializedGroup[] = geo.groups.map((g) => ({
    start: g.start,
    count: g.count,
    materialIndex: g.materialIndex,
  }));

  const boundingBox = geo.boundingBox
    ? ([
        geo.boundingBox.min.x,
        geo.boundingBox.min.y,
        geo.boundingBox.min.z,
        geo.boundingBox.max.x,
        geo.boundingBox.max.y,
        geo.boundingBox.max.z,
      ] as const)
    : undefined;

  const boundingSphere = geo.boundingSphere
    ? ([
        geo.boundingSphere.center.x,
        geo.boundingSphere.center.y,
        geo.boundingSphere.center.z,
        geo.boundingSphere.radius,
      ] as const)
    : undefined;

  return {
    payload: { id, attributes, index, groups, boundingBox, boundingSphere },
    transfer: [...transferSet],
    byteLength,
  };
}

/**
 * Reconstruct a `THREE.BufferGeometry` directly from a transferred or cached `SerializedGeometry`.
 */
export function deserializeBufferGeometry(payload: SerializedGeometry): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.name = payload.id;

  for (const attr of payload.attributes) {
    const view = createTypedView(attr.buffer, attr.arrayType);
    geo.setAttribute(attr.name, new THREE.BufferAttribute(view, attr.itemSize, attr.normalized));
  }

  if (payload.index) {
    const idxView = payload.index.arrayType === 'uint16'
      ? new Uint16Array(payload.index.buffer)
      : new Uint32Array(payload.index.buffer);
    geo.setIndex(new THREE.BufferAttribute(idxView, 1));
  }

  for (const g of payload.groups) {
    geo.addGroup(g.start, g.count, g.materialIndex);
  }

  if (payload.boundingBox) {
    const [minX, minY, minZ, maxX, maxY, maxZ] = payload.boundingBox;
    geo.boundingBox = new THREE.Box3(
      new THREE.Vector3(minX, minY, minZ),
      new THREE.Vector3(maxX, maxY, maxZ),
    );
  }
  if (payload.boundingSphere) {
    const [cx, cy, cz, r] = payload.boundingSphere;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
  }

  return geo;
}

// ---------------------------------------------------------------------------
// Cancellation Tokens
// ---------------------------------------------------------------------------

export class CancellationError extends Error {
  constructor(reason = 'Operation cancelled') {
    super(reason);
    this.name = 'CancellationError';
  }
}

export interface CancellationToken {
  readonly cancelled: boolean;
  readonly reason: string | undefined;
  onCancel(listener: () => void): () => void;
  throwIfCancelled(): void;
}

export class CancellationTokenSource {
  private _cancelled = false;
  private _reason: string | undefined;
  private readonly listeners = new Set<() => void>();
  readonly token: CancellationToken;

  constructor() {
    const source = this;
    this.token = {
      get cancelled(): boolean {
        return source._cancelled;
      },
      get reason(): string | undefined {
        return source._reason;
      },
      onCancel(listener: () => void): () => void {
        if (source._cancelled) {
          listener();
          return () => undefined;
        }
        source.listeners.add(listener);
        return () => {
          source.listeners.delete(listener);
        };
      },
      throwIfCancelled(): void {
        if (source._cancelled) {
          throw new CancellationError(source._reason);
        }
      },
    };
  }

  cancel(reason = 'Superseded by era/Shittah switch'): void {
    if (this._cancelled) return;
    this._cancelled = true;
    this._reason = reason;
    for (const cb of this.listeners) {
      try {
        cb();
      } catch {
        // Ignore listener errors during cleanup
      }
    }
    this.listeners.clear();
  }
}

// ---------------------------------------------------------------------------
// Async IndexedDB LRU Cache
// ---------------------------------------------------------------------------

const DEFAULT_DB_NAME = 'mikdash-compiled-geometry-v1';
const STORE_NAME = 'geometries';
// LRU bookkeeping must never deserialize/rewrite the whole 128 MB of vertex data.
const META_STORE = 'metadata';
type GeometryMeta = Omit<CachedGeometryEntry, 'geometries' | 'manifest'>;
const LAST_ACCESS_INDEX = 'byLastAccess';
const DEFAULT_BYTE_BUDGET = 128 * 1024 * 1024; // 128 MB

export interface IndexedDbGeometryCacheOptions {
  readonly dbName?: string;
  readonly byteBudgetBytes?: number;
}

function getSafeIndexedDb(): IDBFactory | null {
  try {
    if (typeof globalThis === 'undefined') return null;
    const idb = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    return idb && typeof idb.open === 'function' ? idb : null;
  } catch {
    return null;
  }
}

function reqPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Async IndexedDB LRU cache for compiled `SerializedGeometry` bundles.
 * Automatically degrades to safe no-op misses when `indexedDB` is unavailable
 * (Node headless export, Safari private mode, restricted contexts).
 */
export class IndexedDbGeometryCache {
  private readonly dbName: string;
  private readonly budgetBytes: number;
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private disabled = false;

  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: IndexedDbGeometryCacheOptions = {}) {
    this.dbName = options.dbName ?? DEFAULT_DB_NAME;
    this.budgetBytes = Math.max(1024 * 1024, options.byteBudgetBytes ?? DEFAULT_BYTE_BUDGET);
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (this.disabled) return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;

    const idb = getSafeIndexedDb();
    if (!idb) {
      this.disabled = true;
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = idb.open(this.dbName, 2);
        req.onupgradeneeded = () => {
          const db = req.result;
          const meta = db.createObjectStore(META_STORE, { keyPath: 'key' });
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          } else {
            // Preserve v1 bundles on upgrade, one record at a time.
            const store = req.transaction!.objectStore(STORE_NAME);
            if (store.indexNames.contains(LAST_ACCESS_INDEX)) store.deleteIndex(LAST_ACCESS_INDEX);
            const records = store.openCursor();
            records.onsuccess = () => {
              const cursor = records.result;
              if (!cursor) return;
              const { geometries: _buffers, manifest: _manifest, ...info } = cursor.value as CachedGeometryEntry;
              meta.put(info);
              cursor.continue();
            };
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          if (this.disabled) { db.close(); return; } // late success following onblocked
          db.onversionchange = () => { db.close(); this.dbPromise = null; };
          resolve(db);
        };
        req.onerror = () => {
          this.disabled = true;
          resolve(null);
        };
        req.onblocked = () => {
          this.disabled = true;
          resolve(null);
        };
      } catch {
        this.disabled = true;
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  async isAvailable(): Promise<boolean> {
    const db = await this.openDb();
    return db !== null;
  }

  /** Most recently used matching bundle, without reading any geometry. */
  async latestKey(matches: (key: GeometryCacheKey) => boolean): Promise<GeometryCacheKey | undefined> {
    const db = await this.openDb();
    if (!db) return;
    try {
      const store = db.transaction(META_STORE, 'readonly').objectStore(META_STORE);
      const entries = await reqPromise(store.getAll()) as GeometryMeta[];
      return entries.sort((a, b) => b.lastAccess - a.lastAccess).find(entry => matches(entry.meta))?.meta;
    } catch {
      return;
    }
  }

  async get(
    cacheKey: GeometryCacheKey | string,
    token?: CancellationToken,
  ): Promise<readonly SerializedGeometry[] | null> {
    return (await this.getEntry(cacheKey, token))?.geometries ?? null;
  }

  /** The whole record, with the manifest that `put` stored beside the geometries. */
  async getEntry(
    cacheKey: GeometryCacheKey | string,
    token?: CancellationToken,
  ): Promise<CachedGeometryEntry | null> {
    token?.throwIfCancelled();
    const db = await this.openDb();
    token?.throwIfCancelled();
    if (!db) {
      this.misses++;
      return null;
    }

    const key = typeof cacheKey === 'string' ? cacheKey : formatGeometryCacheKey(cacheKey);
    try {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      const record = (await reqPromise(tx.objectStore(STORE_NAME).get(key))) as CachedGeometryEntry | undefined;
      if (!record || !Array.isArray(record.geometries)) {
        this.misses++;
        return null;
      }
      const { geometries: _buffers, manifest: _manifest, ...info } = record;
      tx.objectStore(META_STORE).put({ ...info, lastAccess: Date.now() });
      await txDone(tx);
      token?.throwIfCancelled();
      this.hits++;
      return record;
    } catch (err) {
      if (err instanceof CancellationError) throw err;
      this.misses++;
      return null;
    }
  }

  async put(
    cacheKey: GeometryCacheKey,
    geometries: readonly SerializedGeometry[],
    token?: CancellationToken,
    manifest?: unknown,
  ): Promise<boolean> {
    token?.throwIfCancelled();
    const db = await this.openDb();
    token?.throwIfCancelled();
    if (!db) return false;

    const key = formatGeometryCacheKey(cacheKey);
    let newBytes = 0;
    for (const g of geometries) newBytes += computeSerializedByteLength(g);
    if (newBytes > this.budgetBytes) return false;

    try {
      const inspectTx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      const store = inspectTx.objectStore(STORE_NAME);
      const meta = inspectTx.objectStore(META_STORE);
      const all = (await reqPromise(meta.getAll())) as GeometryMeta[];
      token?.throwIfCancelled();
      const candidates = all.filter(item => item.key !== key);
      let totalBytes = candidates.reduce((sum, item) => sum + item.byteLength, newBytes);
      let evicted = 0;
      if (totalBytes > this.budgetBytes) {
        for (const victim of candidates.sort((a, b) => a.lastAccess - b.lastAccess)) {
          if (totalBytes <= this.budgetBytes) break;
          store.delete(victim.key);
          meta.delete(victim.key);
          totalBytes -= victim.byteLength;
          evicted++;
        }
      }
      const now = Date.now();
      const info: GeometryMeta = { key, meta: cacheKey, byteLength: newBytes, lastAccess: now, createdAt: now };
      store.put(manifest === undefined ? { ...info, geometries } : { ...info, geometries, manifest });
      meta.put(info);
      await txDone(inspectTx);
      this.evictions += evicted;
      return true;
    } catch (err) {
      if (err instanceof CancellationError) throw err;
      return false;
    }
  }

  async delete(cacheKey: GeometryCacheKey | string): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    const key = typeof cacheKey === 'string' ? cacheKey : formatGeometryCacheKey(cacheKey);
    try {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.objectStore(META_STORE).delete(key);
      await txDone(tx);
      return true;
    } catch {
      return false;
    }
  }

  /** Delete every bundle whose key is not wanted, without reading any geometry. */
  async prune(keep: (key: GeometryCacheKey) => boolean): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    try {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      const meta = tx.objectStore(META_STORE);
      for (const entry of (await reqPromise(meta.getAll())) as GeometryMeta[]) {
        if (keep(entry.meta)) continue;
        tx.objectStore(STORE_NAME).delete(entry.key);
        meta.delete(entry.key);
      }
      await txDone(tx);
    } catch {
      // Old bundles stay until the next successful write.
    }
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    try {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.objectStore(META_STORE).clear();
      await txDone(tx);
    } catch {
      // Ignore storage errors during clear
    }
  }

  async getStats(): Promise<GeometryCacheStats> {
    const db = await this.openDb();
    if (!db) {
      return {
        available: false,
        entryCount: 0,
        totalBytes: 0,
        budgetBytes: this.budgetBytes,
        hits: this.hits,
        misses: this.misses,
        evictions: this.evictions,
      };
    }
    try {
      const tx = db.transaction(META_STORE, 'readonly');
      const entries = (await reqPromise(tx.objectStore(META_STORE).getAll())) as GeometryMeta[];
      let totalBytes = 0;
      for (const e of entries) totalBytes += e.byteLength;
      return {
        available: true,
        entryCount: entries.length,
        totalBytes,
        budgetBytes: this.budgetBytes,
        hits: this.hits,
        misses: this.misses,
        evictions: this.evictions,
      };
    } catch {
      return {
        available: false,
        entryCount: 0,
        totalBytes: 0,
        budgetBytes: this.budgetBytes,
        hits: this.hits,
        misses: this.misses,
        evictions: this.evictions,
      };
    }
  }

  async close(): Promise<void> {
    if (!this.dbPromise) return;
    const db = await this.dbPromise;
    db?.close();
    this.dbPromise = null;
  }
}

/** Bump when the static Kit compiler or its buffer schema changes. */
const kitVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const kitCommit = typeof __APP_COMMIT__ === 'string' ? __APP_COMMIT__ : 'local';
export const ERA_BUILDER_VERSION = `kit-1/${kitVersion}/${kitCommit}`;

/**
 * Bump when the record of the Third Temple's masonry changes shape (see `prefetchArchitectureGeometry`). The code and
 * the measures behind the masonry need no bump: the content hash of the built model chunk is part of the key too.
 */
export const ARCH_BUILDER_VERSION = 'arch-1';
/** The key of that masonry, on the disk and in the package of the Android app. `buildId` is the name of the built model chunk. */
export const masonryKey = (amah: number, buildId: string): GeometryCacheKey => ({
  appVersion: ARCH_BUILDER_VERSION, era: 'bayis_shlishi', shittahHash: 'all', amahCm: Math.round(amah * 1000) / 10, quality: 'all', bucket: buildId,
});
/** Apart from the earlier eras, so that neither pushes the other out of its byte budget. */
export const ARCH_DB_NAME = 'mikdash-architecture-geometry-v1';

// One speculative read per Temple root. Never keep a scene, mesh, or material
// alive via the cache. A synchronous build consumes only an already-ready hit.
interface EraRead {
  key?: string;
  buffers?: readonly SerializedGeometry[];
  expiry?: ReturnType<typeof setTimeout>;
}
const eraReads = new WeakMap<THREE.Object3D, EraRead>();

export function cancelEraPrefetch(root: THREE.Object3D): void {
  clearTimeout(eraReads.get(root)?.expiry);
  eraReads.delete(root);
}

export async function prefetchEraGeometry(
  root: THREE.Object3D,
  matches: (key: GeometryCacheKey) => boolean = () => true,
): Promise<void> {
  if (!getSafeIndexedDb()) return;
  cancelEraPrefetch(root);
  const read: EraRead = {};
  eraReads.set(root, read);
  const cache = new IndexedDbGeometryCache();
  try {
    const key = await cache.latestKey(k => k.appVersion === ERA_BUILDER_VERSION && matches(k));
    if (!key || eraReads.get(root) !== read) return;
    read.key = formatGeometryCacheKey(key);
    const buffers = await cache.get(key);
    if (buffers && eraReads.get(root) === read) {
      read.buffers = buffers;
      // A visitor may never switch eras. Release the speculative payload
      // without retaining a reference to the scene in the timer.
      read.expiry = setTimeout(() => { read.buffers = undefined; }, 60_000);
    }
  } catch {
    // Storage can become unavailable while a browser is restoring a tab.
  } finally {
    await cache.close();
  }
}

export function takeEraGeometry(root: THREE.Object3D, key: GeometryCacheKey): readonly SerializedGeometry[] | undefined {
  const read = eraReads.get(root);
  cancelEraPrefetch(root);
  return read?.key === formatGeometryCacheKey(key) ? read.buffers : undefined;
}

export function canCacheGeometry(): boolean {
  return getSafeIndexedDb() !== null;
}

// ---------------------------------------------------------------------------
// Off-Main-Thread Worker Pool + Main-Thread Fallback
// ---------------------------------------------------------------------------

export type GeometryWorkerOp = 'weld' | 'merge' | 'transform';

export interface GeometryWorkerRequest {
  readonly op: GeometryWorkerOp;
  readonly geometries: readonly SerializedGeometry[];
  readonly matrix?: readonly number[];
}

interface WorkerWireMessage {
  readonly requestId: number;
  readonly op: GeometryWorkerOp;
  readonly geometries: readonly SerializedGeometry[];
  readonly matrix?: readonly number[];
}

interface WorkerWireResponse {
  readonly requestId: number;
  readonly ok: boolean;
  readonly geometries?: readonly SerializedGeometry[];
  readonly error?: string;
}

function makeTypedCopyFromView(buffer: ArrayBuffer, arrayType: GeometryArrayType): TypedArray {
  return createTypedView(buffer, arrayType);
}

function executeGeometryOpLocally(req: GeometryWorkerRequest): SerializedGeometry[] {
  if (req.op === 'transform') {
    const m = req.matrix;
    return req.geometries.map((src) => {
      const geo = deserializeBufferGeometry(src);
      if (m && m.length === 16) {
        const mat = new THREE.Matrix4().fromArray(m);
        geo.applyMatrix4(mat);
      }
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const { payload } = serializeBufferGeometry(geo, src.id, { cloneBuffers: false });
      geo.dispose();
      return payload;
    });
  }

  if (req.op === 'merge') {
    const valid = req.geometries.filter((g) => g.attributes.some((a) => a.name === 'position'));
    if (valid.length === 0) return [];
    const first = valid[0]!;
    const attrDefs = first.attributes.map((a) => ({
      name: a.name,
      itemSize: a.itemSize,
      arrayType: a.arrayType,
      normalized: a.normalized,
    }));

    let totalVerts = 0;
    let totalIndices = 0;
    for (const g of valid) {
      const posAttr = g.attributes.find((a) => a.name === 'position')!;
      const vCount = makeTypedCopyFromView(posAttr.buffer, posAttr.arrayType).length / posAttr.itemSize;
      totalVerts += vCount;
      totalIndices += g.index
        ? makeTypedCopyFromView(g.index.buffer, g.index.arrayType).length
        : vCount;
    }

    const outAttrs: SerializedAttribute[] = [];
    for (const def of attrDefs) {
      const outBuf = new Float32Array(totalVerts * def.itemSize);
      let vOff = 0;
      for (const g of valid) {
        const attr = g.attributes.find((a) => a.name === def.name);
        const pos = g.attributes.find((a) => a.name === 'position')!;
        const vCount = makeTypedCopyFromView(pos.buffer, pos.arrayType).length / pos.itemSize;
        if (attr) {
          const view = makeTypedCopyFromView(attr.buffer, attr.arrayType);
          outBuf.set(view, vOff * def.itemSize);
        }
        vOff += vCount;
      }
      outAttrs.push({
        name: def.name,
        buffer: outBuf.buffer,
        itemSize: def.itemSize,
        arrayType: 'float32',
        normalized: def.normalized,
      });
    }

    const outIdx32 = new Uint32Array(totalIndices);
    let vBase = 0;
    let iOff = 0;
    for (const g of valid) {
      const pos = g.attributes.find((a) => a.name === 'position')!;
      const vCount = makeTypedCopyFromView(pos.buffer, pos.arrayType).length / pos.itemSize;
      if (g.index) {
        const idxView = makeTypedCopyFromView(g.index.buffer, g.index.arrayType);
        for (let k = 0; k < idxView.length; k++) outIdx32[iOff + k] = idxView[k]! + vBase;
        iOff += idxView.length;
      } else {
        for (let k = 0; k < vCount; k++) outIdx32[iOff + k] = vBase + k;
        iOff += vCount;
      }
      vBase += vCount;
    }

    const finalIdxBuf = totalVerts < 65536
      ? new Uint16Array(outIdx32).buffer
      : outIdx32.buffer;

    return [{
      id: first.id || 'merged',
      attributes: outAttrs,
      index: {
        buffer: finalIdxBuf,
        arrayType: totalVerts < 65536 ? 'uint16' : 'uint32',
      },
      groups: [],
    }];
  }

  // 'weld': exact bit-identical Float32 attribute-aware deduplication
  return req.geometries.map((src) => weldSerializedGeometry(src));
}

function weldSerializedGeometry(src: SerializedGeometry): SerializedGeometry {
  const posMeta = src.attributes.find((a) => a.name === 'position');
  if (!posMeta) return src;
  const posView = makeTypedCopyFromView(posMeta.buffer, posMeta.arrayType);
  const vCount = Math.floor(posView.length / posMeta.itemSize);
  if (vCount === 0) return src;

  const srcIdx = src.index ? makeTypedCopyFromView(src.index.buffer, src.index.arrayType) : null;
  const iCount = srcIdx ? srcIdx.length : vCount;

  const wordViews = src.attributes.map((a) => {
    const view = makeTypedCopyFromView(a.buffer, a.arrayType);
    let f32: Float32Array;
    if (view instanceof Float32Array) {
      f32 = view;
    } else {
      f32 = new Float32Array(view.length);
      for (let i = 0; i < view.length; i++) f32[i] = view[i]!;
    }
    return {
      meta: a,
      raw: view,
      words: new Uint32Array(f32.buffer, f32.byteOffset, f32.length),
    };
  });

  let mask = 8;
  while (mask < Math.max(8, vCount * 2)) mask <<= 1;
  mask -= 1;

  const table = new Int32Array(mask + 1).fill(-1);
  const firstSrc = new Uint32Array(vCount);
  const outIdx32 = new Uint32Array(iCount);
  let unique = 0;

  for (let t = 0; t < iCount; t++) {
    const sv = srcIdx ? srcIdx[t]! : t;
    let h = 0x811c9dc5;
    for (let a = 0; a < wordViews.length; a++) {
      const wv = wordViews[a]!;
      const base = sv * wv.meta.itemSize;
      for (let k = 0; k < wv.meta.itemSize; k++) {
        h = Math.imul(h ^ wv.words[base + k]!, 0x01000193);
        h ^= h >>> 15;
      }
    }
    let slot = h & mask;
    let found = -1;
    while (true) {
      const cand = table[slot]!;
      if (cand === -1) break;
      const cv = firstSrc[cand]!;
      let eq = true;
      for (let a = 0; a < wordViews.length; a++) {
        const wv = wordViews[a]!;
        const cBase = cv * wv.meta.itemSize;
        const sBase = sv * wv.meta.itemSize;
        for (let k = 0; k < wv.meta.itemSize; k++) {
          if (wv.words[cBase + k] !== wv.words[sBase + k]) {
            eq = false;
            break;
          }
        }
        if (!eq) break;
      }
      if (eq) {
        found = cand;
        break;
      }
      slot = (slot + 1) & mask;
    }
    if (found === -1) {
      found = unique++;
      firstSrc[found] = sv;
      table[slot] = found;
    }
    outIdx32[t] = found;
  }

  const outAttrs: SerializedAttribute[] = wordViews.map(({ meta, raw }) => {
    const f32 = new Float32Array(unique * meta.itemSize);
    for (let u = 0; u < unique; u++) {
      const sBase = firstSrc[u]! * meta.itemSize;
      const dBase = u * meta.itemSize;
      for (let k = 0; k < meta.itemSize; k++) f32[dBase + k] = raw[sBase + k]!;
    }
    return {
      name: meta.name,
      buffer: f32.buffer,
      itemSize: meta.itemSize,
      arrayType: 'float32',
      normalized: meta.normalized,
    };
  });

  const idxType: 'uint16' | 'uint32' = unique < 65536 ? 'uint16' : 'uint32';
  const idxBuf = idxType === 'uint16' ? new Uint16Array(outIdx32).buffer : outIdx32.buffer;

  return {
    id: src.id,
    attributes: outAttrs,
    index: { buffer: idxBuf, arrayType: idxType },
    groups: src.groups,
    boundingBox: src.boundingBox,
    boundingSphere: src.boundingSphere,
  };
}

/**
 * Self-contained ES5/ES6 plain JS Worker script executed off the main thread.
 */
const INLINE_WORKER_SCRIPT = /* js */ `
'use strict';
function viewOf(buf, t) {
  switch (t) {
    case 'float32': return new Float32Array(buf);
    case 'uint16': return new Uint16Array(buf);
    case 'uint32': return new Uint32Array(buf);
    case 'int16': return new Int16Array(buf);
    case 'int32': return new Int32Array(buf);
    case 'uint8': return new Uint8Array(buf);
    case 'int8': return new Int8Array(buf);
    default: return new Float32Array(buf);
  }
}
function collectTransfers(geos) {
  var set = new Set();
  for (var i = 0; i < geos.length; i++) {
    var g = geos[i];
    for (var j = 0; j < g.attributes.length; j++) set.add(g.attributes[j].buffer);
    if (g.index) set.add(g.index.buffer);
  }
  return Array.from(set);
}
function weldOne(src) {
  var posMeta = null;
  for (var i = 0; i < src.attributes.length; i++) {
    if (src.attributes[i].name === 'position') { posMeta = src.attributes[i]; break; }
  }
  if (!posMeta) return src;
  var posView = viewOf(posMeta.buffer, posMeta.arrayType);
  var vCount = Math.floor(posView.length / posMeta.itemSize);
  if (!vCount) return src;
  var srcIdx = src.index ? viewOf(src.index.buffer, src.index.arrayType) : null;
  var iCount = srcIdx ? srcIdx.length : vCount;
  var wv = src.attributes.map(function (a) {
    var raw = viewOf(a.buffer, a.arrayType);
    var f32 = raw instanceof Float32Array ? raw : new Float32Array(raw);
    return { meta: a, raw: raw, words: new Uint32Array(f32.buffer, f32.byteOffset, f32.length) };
  });
  var mask = 8;
  while (mask < Math.max(8, vCount * 2)) mask <<= 1;
  mask -= 1;
  var table = new Int32Array(mask + 1).fill(-1);
  var firstSrc = new Uint32Array(vCount);
  var outIdx = new Uint32Array(iCount);
  var unique = 0;
  for (var t = 0; t < iCount; t++) {
    var sv = srcIdx ? srcIdx[t] : t;
    var h = 0x811c9dc5;
    for (var a = 0; a < wv.length; a++) {
      var item = wv[a];
      var base = sv * item.meta.itemSize;
      for (var k = 0; k < item.meta.itemSize; k++) {
        h = Math.imul(h ^ item.words[base + k], 0x01000193);
        h ^= h >>> 15;
      }
    }
    var slot = h & mask;
    var found = -1;
    while (true) {
      var cand = table[slot];
      if (cand === -1) break;
      var cv = firstSrc[cand];
      var eq = true;
      for (var a2 = 0; a2 < wv.length; a2++) {
        var it = wv[a2];
        var cb = cv * it.meta.itemSize;
        var sb = sv * it.meta.itemSize;
        for (var k2 = 0; k2 < it.meta.itemSize; k2++) {
          if (it.words[cb + k2] !== it.words[sb + k2]) { eq = false; break; }
        }
        if (!eq) break;
      }
      if (eq) { found = cand; break; }
      slot = (slot + 1) & mask;
    }
    if (found === -1) { found = unique++; firstSrc[found] = sv; table[slot] = found; }
    outIdx[t] = found;
  }
  var outAttrs = wv.map(function (entry) {
    var sz = entry.meta.itemSize;
    var f32 = new Float32Array(unique * sz);
    for (var u = 0; u < unique; u++) {
      var sb = firstSrc[u] * sz;
      var db = u * sz;
      for (var k = 0; k < sz; k++) f32[db + k] = entry.raw[sb + k];
    }
    return { name: entry.meta.name, buffer: f32.buffer, itemSize: sz, arrayType: 'float32', normalized: entry.meta.normalized };
  });
  var idxType = unique < 65536 ? 'uint16' : 'uint32';
  var idxBuf = idxType === 'uint16' ? new Uint16Array(outIdx).buffer : outIdx.buffer;
  return { id: src.id, attributes: outAttrs, index: { buffer: idxBuf, arrayType: idxType }, groups: src.groups, boundingBox: src.boundingBox, boundingSphere: src.boundingSphere };
}
function mergeAll(geos) {
  var valid = geos.filter(function (g) { return g.attributes.some(function (a) { return a.name === 'position'; }); });
  if (!valid.length) return [];
  var first = valid[0];
  var totalV = 0, totalI = 0;
  for (var i = 0; i < valid.length; i++) {
    var g = valid[i];
    var pos = g.attributes.find(function (a) { return a.name === 'position'; });
    var vc = viewOf(pos.buffer, pos.arrayType).length / pos.itemSize;
    totalV += vc;
    totalI += g.index ? viewOf(g.index.buffer, g.index.arrayType).length : vc;
  }
  var outAttrs = first.attributes.map(function (def) {
    var out = new Float32Array(totalV * def.itemSize);
    var vOff = 0;
    for (var i = 0; i < valid.length; i++) {
      var g = valid[i];
      var pos = g.attributes.find(function (a) { return a.name === 'position'; });
      var vc = viewOf(pos.buffer, pos.arrayType).length / pos.itemSize;
      var attr = g.attributes.find(function (a) { return a.name === def.name; });
      if (attr) out.set(viewOf(attr.buffer, attr.arrayType), vOff * def.itemSize);
      vOff += vc;
    }
    return { name: def.name, buffer: out.buffer, itemSize: def.itemSize, arrayType: 'float32', normalized: def.normalized };
  });
  var outIdx = new Uint32Array(totalI);
  var vb = 0, io = 0;
  for (var i2 = 0; i2 < valid.length; i2++) {
    var g2 = valid[i2];
    var pos2 = g2.attributes.find(function (a) { return a.name === 'position'; });
    var vc2 = viewOf(pos2.buffer, pos2.arrayType).length / pos2.itemSize;
    if (g2.index) {
      var iv = viewOf(g2.index.buffer, g2.index.arrayType);
      for (var k = 0; k < iv.length; k++) outIdx[io + k] = iv[k] + vb;
      io += iv.length;
    } else {
      for (var k2 = 0; k2 < vc2; k2++) outIdx[io + k2] = vb + k2;
      io += vc2;
    }
    vb += vc2;
  }
  var idxType = totalV < 65536 ? 'uint16' : 'uint32';
  return [{ id: first.id || 'merged', attributes: outAttrs, index: { buffer: idxType === 'uint16' ? new Uint16Array(outIdx).buffer : outIdx.buffer, arrayType: idxType }, groups: [] }];
}
function transformOne(src, m) {
  if (!m || m.length !== 16) return src;
  var outAttrs = src.attributes.map(function (a) {
    var raw = viewOf(a.buffer, a.arrayType);
    if (a.name !== 'position' && a.name !== 'normal') return a;
    var f32 = new Float32Array(raw.length);
    var isPos = a.name === 'position';
    for (var i = 0; i < raw.length; i += 3) {
      var x = raw[i], y = raw[i + 1], z = raw[i + 2];
      if (isPos) {
        f32[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
        f32[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        f32[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      } else {
        var nx = m[0] * x + m[4] * y + m[8] * z;
        var ny = m[1] * x + m[5] * y + m[9] * z;
        var nz = m[2] * x + m[6] * y + m[10] * z;
        var len = Math.hypot(nx, ny, nz) || 1;
        f32[i] = nx / len; f32[i + 1] = ny / len; f32[i + 2] = nz / len;
      }
    }
    return { name: a.name, buffer: f32.buffer, itemSize: a.itemSize, arrayType: 'float32', normalized: a.normalized };
  });
  return { id: src.id, attributes: outAttrs, index: src.index, groups: src.groups };
}
self.onmessage = function (ev) {
  var msg = ev.data;
  try {
    var res;
    if (msg.op === 'weld') res = msg.geometries.map(weldOne);
    else if (msg.op === 'merge') res = mergeAll(msg.geometries);
    else if (msg.op === 'transform') res = msg.geometries.map(function (g) { return transformOne(g, msg.matrix); });
    else throw new Error('Unknown geometry op: ' + msg.op);
    self.postMessage({ requestId: msg.requestId, ok: true, geometries: res }, collectTransfers(res));
  } catch (err) {
    self.postMessage({ requestId: msg.requestId, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
`;

interface QueuedTask {
  readonly requestId: number;
  readonly request: GeometryWorkerRequest;
  readonly token?: CancellationToken;
  readonly resolve: (geometries: SerializedGeometry[]) => void;
  readonly reject: (err: unknown) => void;
  unlisten?: () => void;
}

interface WorkerSlot {
  readonly worker: Worker;
  busy: boolean;
  activeTask: QueuedTask | null;
}

export interface GeometryWorkerPoolOptions {
  readonly maxWorkers?: number;
  readonly cache?: IndexedDbGeometryCache;
  readonly workerFactory?: () => Worker;
}

function canCreateInlineWorker(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof Blob !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  );
}

/**
 * Off-main-thread Web Worker geometry pool with zero-copy Transferable buffers,
 * cancellation tokens for rapid era/Shittah switching, and automatic main-thread
 * fallback when Web Workers are unavailable.
 */
export class GeometryWorkerPool {
  private readonly maxWorkers: number;
  private readonly cache: IndexedDbGeometryCache;
  private readonly workerFactory?: () => Worker;

  private readonly slots: WorkerSlot[] = [];
  private readonly queue: QueuedTask[] = [];
  private blobUrl: string | null = null;
  private nextRequestId = 1;
  private disposed = false;
  private workersDisabled = false;

  constructor(options: GeometryWorkerPoolOptions = {}) {
    const hw = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 2;
    this.maxWorkers = Math.max(1, Math.min(8, options.maxWorkers ?? Math.min(4, hw)));
    this.cache = options.cache ?? new IndexedDbGeometryCache();
    this.workerFactory = options.workerFactory;
  }

  get cacheStore(): IndexedDbGeometryCache {
    return this.cache;
  }

  get isWorkerBacked(): boolean {
    return !this.workersDisabled && (this.workerFactory !== undefined || canCreateInlineWorker());
  }

  get pendingCount(): number {
    return this.queue.length;
  }

  private getOrSpawnSlot(): WorkerSlot | null {
    for (const slot of this.slots) {
      if (!slot.busy) return slot;
    }
    if (this.slots.length >= this.maxWorkers || this.workersDisabled) return null;

    try {
      let worker: Worker;
      if (this.workerFactory) {
        worker = this.workerFactory();
      } else if (canCreateInlineWorker()) {
        if (!this.blobUrl) {
          const blob = new Blob([INLINE_WORKER_SCRIPT], { type: 'application/javascript' });
          this.blobUrl = URL.createObjectURL(blob);
        }
        worker = new Worker(this.blobUrl);
      } else {
        this.workersDisabled = true;
        return null;
      }

      const slot: WorkerSlot = { worker, busy: false, activeTask: null };
      worker.onmessage = (ev: MessageEvent<WorkerWireResponse>) => {
        const msg = ev.data;
        const task = slot.activeTask;
        slot.busy = false;
        slot.activeTask = null;
        if (task) {
          task.unlisten?.();
          if (task.token?.cancelled) {
            task.reject(new CancellationError(task.token.reason));
          } else if (msg.ok && msg.geometries) {
            task.resolve([...msg.geometries]);
          } else {
            task.reject(new Error(msg.error ?? 'Worker geometry task failed'));
          }
        }
        this.pumpQueue();
      };
      worker.onerror = (ev) => {
        const task = slot.activeTask;
        slot.busy = false;
        slot.activeTask = null;
        if (task) {
          task.unlisten?.();
          task.reject(new Error(ev.message || 'Worker runtime error'));
        }
        this.pumpQueue();
      };
      this.slots.push(slot);
      return slot;
    } catch {
      this.workersDisabled = true;
      return null;
    }
  }

  private pumpQueue(): void {
    if (this.disposed) return;

    while (this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.token?.cancelled) {
        this.queue.shift();
        next.unlisten?.();
        next.reject(new CancellationError(next.token.reason));
        continue;
      }

      if (this.workersDisabled || (!this.workerFactory && !canCreateInlineWorker())) {
        this.queue.shift();
        next.unlisten?.();
        void Promise.resolve().then(() => {
          if (next.token?.cancelled) {
            next.reject(new CancellationError(next.token.reason));
            return;
          }
          try {
            next.resolve(executeGeometryOpLocally(next.request));
          } catch (err) {
            next.reject(err);
          }
        });
        continue;
      }

      const slot = this.getOrSpawnSlot();
      if (!slot) break;

      this.queue.shift();
      slot.busy = true;
      slot.activeTask = next;

      const wire: WorkerWireMessage = {
        requestId: next.requestId,
        op: next.request.op,
        geometries: next.request.geometries,
        matrix: next.request.matrix,
      };
      const transfer = collectTransferables(next.request.geometries);
      slot.worker.postMessage(wire, transfer);
    }
  }

  /**
   * Dispatch a geometry operation (`'weld' | 'merge' | 'transform'`) to an off-thread
   * worker (or main-thread microtask fallback in Node), using zero-copy Transferables.
   */
  runSerialized(
    request: GeometryWorkerRequest,
    token?: CancellationToken,
  ): Promise<SerializedGeometry[]> {
    if (this.disposed) {
      return Promise.reject(new Error('GeometryWorkerPool has been disposed'));
    }
    if (token?.cancelled) {
      return Promise.reject(new CancellationError(token.reason));
    }

    return new Promise<SerializedGeometry[]>((resolve, reject) => {
      const task: QueuedTask = {
        requestId: this.nextRequestId++,
        request,
        token,
        resolve,
        reject,
      };

      if (token) {
        task.unlisten = token.onCancel(() => {
          const idx = this.queue.indexOf(task);
          if (idx >= 0) {
            this.queue.splice(idx, 1);
            reject(new CancellationError(token.reason));
          }
        });
      }

      this.queue.push(task);
      this.pumpQueue();
    });
  }

  /**
   * Weld & index a `THREE.BufferGeometry` off the main thread, optionally checking
   * and populating the IndexedDB LRU cache keyed by `(appVersion, era, shittahHash, amahCm, quality)`.
   */
  async weldGeometry(
    geo: THREE.BufferGeometry,
    options: {
      readonly id?: string;
      readonly cacheKey?: GeometryCacheKey;
      readonly cloneBuffers?: boolean;
      readonly token?: CancellationToken;
    } = {},
  ): Promise<THREE.BufferGeometry> {
    const { id = geo.name, cacheKey, cloneBuffers = true, token } = options;
    token?.throwIfCancelled();

    if (cacheKey) {
      const cached = await this.cache.get(cacheKey, token);
      if (cached && cached.length > 0) {
        return deserializeBufferGeometry(cached[0]!);
      }
    }

    const { payload } = serializeBufferGeometry(geo, id, { cloneBuffers });
    const result = await this.runSerialized({ op: 'weld', geometries: [payload] }, token);
    token?.throwIfCancelled();

    if (cacheKey && result.length > 0) {
      await this.cache.put(cacheKey, result, token);
    }
    return deserializeBufferGeometry(result[0] ?? payload);
  }

  /**
   * Resolve a compiled batch of geometries from the IndexedDB LRU cache, or run `compile`
   * (with off-thread transfer support) on cache miss and persist the compiled buffers.
   */
  async getOrCompileBatch(
    cacheKey: GeometryCacheKey,
    compile: (token?: CancellationToken) => Promise<THREE.BufferGeometry[]>,
    token?: CancellationToken,
  ): Promise<THREE.BufferGeometry[]> {
    token?.throwIfCancelled();
    const cached = await this.cache.get(cacheKey, token);
    if (cached && cached.length > 0) {
      return cached.map(deserializeBufferGeometry);
    }

    const built = await compile(token);
    token?.throwIfCancelled();

    const payloads = built.map((g, i) => serializeBufferGeometry(g, g.name || `part-${i}`, { cloneBuffers: true }).payload);
    await this.cache.put(cacheKey, payloads, token);
    token?.throwIfCancelled();
    return built;
  }

  cancelPending(reason = 'Superseded by era/Shittah switch'): void {
    while (this.queue.length > 0) {
      const task = this.queue.shift()!;
      task.unlisten?.();
      task.reject(new CancellationError(reason));
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelPending('GeometryWorkerPool disposed');
    for (const slot of this.slots) {
      if (slot.activeTask) {
        slot.activeTask.unlisten?.();
        slot.activeTask.reject(new CancellationError('GeometryWorkerPool disposed'));
        slot.activeTask = null;
      }
      slot.worker.terminate();
    }
    this.slots.length = 0;
    if (this.blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
    await this.cache.close();
  }
}

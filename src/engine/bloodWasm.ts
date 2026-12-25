/**
 * Experimental Blood mode: a small WebAssembly kernel, written in the Blood language (`experimental/blood`), that can
 * push a walker out of walls, name the level of kedushah of a place and build the masonry of Bayis Shlishi.
 *
 * Nothing imports this module at the start. main.ts loads it only for `?blood=…`, for a saved choice, or when the viewer
 * picks a mode in Settings. Every failure ends in the standard TypeScript model.
 *
 * Memory rules of the ABI:
 * - A slice is two arguments, the address and the number of elements (not of bytes).
 * - Any export can grow the memory, which detaches every view of it. So views are made again after each call.
 * - What goes to Three.js is an independent copy of its exact size, never a view into the memory of the kernel.
 */
import * as THREE from 'three';
import type { Lang } from '../data/i18n';
import type { ShittahOptions } from '../data/shittahDefaults';
import type { TempleEraId } from '../data/eras';
import { kedushahZoneAt } from '../data/kedushahZones';
import { BASE_AMAH_METERS } from '../data/units';
import { LEVELS } from '../data/dimensions';
import type { MaterialLibrary } from '../materials/textures';
import { SHARED_DETAIL_MAPS } from '../materials/shaders';
import { HEICHAL_DOOR_GROUPS, registerInteriorEnvMaterial } from '../builders/templeArchitecture';
import { ironPlates } from '../builders/kolehOrev';

export type BloodMode = 'off' | 'kernel' | 'full';

export const BLOOD_STORAGE_KEY = 'mikdash-experimental-blood';

const URL_MODES: Readonly<Record<string, BloodMode>> = {
  '1': 'full', full: 'full', builder: 'full', kernel: 'kernel', '0': 'off', off: 'off',
};
const isMode = (value: string | null | undefined): value is BloodMode => value === 'off' || value === 'kernel' || value === 'full';

/** The mode that the address asks for, or else the saved one. A value that nobody knows counts as absent. */
export function parseBloodMode(search: string | URLSearchParams, storage?: Pick<Storage, 'getItem'> | null): BloodMode {
  const query = typeof search === 'string' ? new URLSearchParams(search) : search;
  const asked = query.get('blood')?.trim().toLowerCase();
  if (asked !== undefined && Object.hasOwn(URL_MODES, asked)) return URL_MODES[asked]!;
  try {
    const saved = storage?.getItem(BLOOD_STORAGE_KEY);
    if (isMode(saved)) return saved;
  } catch {
    // Storage can be closed to the page.
  }
  return 'off';
}

// ---------------------------------------------------------------------------
// The kernel
// ---------------------------------------------------------------------------

/** The frozen v1 ABI of `public/wasm/mikdash-blood.wasm`. */
export interface BloodWasmExports {
  readonly memory: { readonly buffer: ArrayBufferLike };
  __wasm_call_ctors?(): void;
  blood_alloc(byteLength: number, align: number): number;
  blood_free(pointer: number, byteLength: number): void;
  blood_verify_blueprint(): number;
  blood_kedushah_level(eraId: number, xAmos: number, zAmos: number, flags: number): number;
  blood_terrain_height(xMeters: number, zMeters: number): number;
  blood_terrain_normal(xMeters: number, zMeters: number, outPointer: number, outLength: number): number;
  blood_walk_step(
    x: number, y: number, z: number, dx: number, dz: number, radius: number,
    wallsPointer: number, wallsLength: number, outPointer: number, outLength: number,
  ): number;
  blood_build_bayis_shlishi_counts(flags: number, outPointer: number, outLength: number): number;
  blood_build_bayis_shlishi(
    flags: number, amahMeters: number,
    positionPointer: number, positionLength: number, normalPointer: number, normalLength: number,
    uvPointer: number, uvLength: number, indexPointer: number, indexLength: number,
    metaPointer: number, metaLength: number,
  ): number;
}

const REQUIRED_EXPORTS = [
  'blood_alloc', 'blood_free', 'blood_verify_blueprint', 'blood_kedushah_level', 'blood_terrain_height', 'blood_terrain_normal',
  'blood_walk_step', 'blood_build_bayis_shlishi_counts', 'blood_build_bayis_shlishi',
] as const satisfies readonly (keyof BloodWasmExports)[];

/** Optional parts of the plan. Bit 0 alone is the `0`/`1` argument of the first ABI. */
export const BLOOD_FLAGS = {
  ezrasNashimThird: 1,
  soregChel: 2,
  openYard: 4,
  /** The live scene has its own Mizbeach and Kevesh, in sacredVessels.ts. */
  omitAltar: 8,
  /** Only for the level of kedushah. The builder does not read it. */
  kanim500: 16,
  eastRamp: 32,
  ulamPortal20: 64,
  gateEilim60: 128,
  evenHashtiyahWest: 256,
  /** Rich architectural detail: fluted colonnades, pilasters, 38 Tza'os, flat parapets, iron Koleh Orev, Heichal Golden Vine & flat Sanctuary UV. */
  detailedMasonry: 512,
  // Bits 10–18 come from src/specs through scripts/sync-blood-specs.mjs, in shittos_gen.blood.
  /** The upper half of the Kodesh HaKodashim, open to the ceiling at 40 amos. */
  devirCeiling40: 1 << 10,
  /** Ramchal's Lishkos HaKodesh: one block on pillars on each side. */
  lishkosRamchal: 1 << 11,
  /** The 334 × 329 plan of Mishkanei Elyon in place of the Outer Court. The kernel then ignores the other readings of that court. */
  masterRamchal: 1 << 12,
  /** Wooden slats in the Soreg. Its posts and rail stay stone. */
  soregCedar: 1 << 13,
  /** Tiferes Yisrael: straight steps on both sides of the half round, which stays. */
  straightNikanorSteps: 1 << 14,
  ritzpahOnColumns: 1 << 15,
  /** Rashi: iron plates with nails on the roof. The kernel leaves out the blade, and `layRoofPlates` lays the plates. */
  kolehOrevPlates: 1 << 16,
  /** A roof without either. No reading asks for it. */
  kolehOrevNone: 1 << 17,
  /** Malbim's Lishkos stand in shittahVisuals.ts. The kernel only leaves their place free. */
  lishkosMalbim: 1 << 18,
  /** Middos 4:1, Rabbi Yehudah. Both pairs fold into the six-amah wall. */
  heichalDoorsRabbiYehudah: 1 << 19,
} as const;
export type BloodFlag = keyof typeof BLOOD_FLAGS;

export function bloodFlags(on: Partial<Record<BloodFlag, boolean>>): number {
  let bits = 0;
  for (const name of Object.keys(BLOOD_FLAGS) as BloodFlag[]) if (on[name]) bits |= BLOOD_FLAGS[name];
  return bits;
}

const ERA_IDS: Readonly<Record<Exclude<TempleEraId, 'givon'>, number>> = {
  bayis_shlishi: 0, bayis_sheni: 1, bayis_sheni_ezra: 2, bayis_rishon: 3, shiloh: 4, mishkan: 5,
};

/** What each bucket of the builder is made of, in the order of the ABI, with the material of the library that shows it. */
export const BLOOD_BUCKETS = [
  { name: 'limestone', material: 'jerusalemLimestone' },
  { name: 'jerusalemMarble', material: 'avneiShish' },
  { name: 'pureGold', material: 'pureGold' },
  { name: 'pavement', material: 'courtyardPavement' },
  { name: 'bronze', material: 'corinthianBronze' },
  { name: 'cedar', material: 'lebanonCedar' },
] as const satisfies readonly { readonly name: string; readonly material: keyof MaterialLibrary }[];
type BloodMaterials = Readonly<Record<(typeof BLOOD_BUCKETS)[number]['material'], THREE.Material>> & {
  readonly goldCheruvimRelief?: THREE.Material;
  readonly marbleWaveWall?: THREE.Material;
  readonly linkClone?: MaterialLibrary['linkClone'];
};

const SANCTUARY_LEVEL = LEVELS.sanctuary;
const RELIEF_TILE_AMOS = 12;
const FLOOR_MICRO_TILE_METERS = 0.6;

export const BLOOD_GROUP_NAME = 'blood-bayis-shlishi-arch';

export interface BloodBuildOptions extends Partial<Record<BloodFlag, boolean>> {
  readonly ezrasNashimThird: boolean;
  readonly amahMeters: number;
}

export interface BloodBuildStats {
  readonly vertices: number;
  readonly triangles: number;
  readonly meshes: number;
  readonly buildMs: number;
  readonly flags: number;
}

export interface BloodBuildResult {
  readonly group: THREE.Group;
  readonly stats: BloodBuildStats;
  /** Take the masonry out of the scene and free its geometries and any cloned Sanctuary materials. */
  dispose(): void;
  /** Keep cloned interior materials synced when deferred detail maps finish loading. */
  syncMaterials?(): void;
}

export interface BloodWalkResult {
  /** The place after the step. The same array every time: copy it to keep it. */
  readonly position: [x: number, y: number, z: number];
  /** How many times a wall stood in the way. */
  readonly contacts: number;
}

export interface BloodRuntime {
  /** True when every closure of the plan (Yechezkel 40–42, Middos) holds inside the kernel. */
  verifyBlueprint(): boolean;
  /** `options` is whether the Ezras Nashim of the Third House stands, or the bits of `BLOOD_FLAGS`. */
  kedushahLevel(era: TempleEraId, xAmos: number, zAmos: number, options?: boolean | number): number;
  terrainHeight(xMeters: number, zMeters: number): number;
  terrainNormal(xMeters: number, zMeters: number): [x: number, y: number, z: number];
  /**
   * One step of a walker between walls packed as `[x0, z0, x1, z1, yMin, yMax]`. The kernel keeps the walls until another
   * array comes, so a frame allocates nothing. Do not change an array after it was given: give a new one.
   */
  walkStep(at: ArrayLike<number>, dx: number, dz: number, radius: number, walls: Float64Array): BloodWalkResult;
  buildBayisShlishi(library: BloodMaterials, options: BloodBuildOptions): BloodBuildResult;
  /** Free what the kernel holds for walking. */
  dispose(): void;
}

export type BloodSource = string | URL | BufferSource | BloodWasmExports;

const fail = (reason: string): never => { throw new Error(`Blood WASM: ${reason}`); };

/** The kernel beside the page. The path is made at run time, so the bundler neither needs the file nor copies it. */
const kernelUrl = (): string => new URL('wasm/mikdash-blood.wasm', document.baseURI).href;

async function instantiate(source: string | URL | BufferSource): Promise<BloodWasmExports> {
  if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') {
    fail('WebAssembly is disabled or unsupported in this browser');
  }
  let bytes: BufferSource;
  if (typeof source === 'string' || source instanceof URL) {
    const response = await fetch(source);
    if (!response.ok) fail(`the kernel answered ${response.status}`);
    bytes = await response.arrayBuffer();
  } else bytes = source;
  // From bytes, so a server that names another type for the file does no harm. A page of HTML in its place fails here.
  const { instance } = await WebAssembly.instantiate(bytes, {});
  return instance.exports as unknown as BloodWasmExports;
}

function diagnoseBloodError(error: unknown): string {
  if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') {
    return 'WebAssembly is disabled or unsupported in this browser';
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (/WebAssembly.*(?:disabled|disallowed|unsupported|not supported|blocked|undefined)/i.test(raw)) {
    return `WebAssembly disabled: ${raw}`;
  }
  if (/answered \d{3}|Failed to fetch|NetworkError|fetch/i.test(raw)) {
    return `HTTP fetch failed: ${raw}`;
  }
  if ((typeof WebAssembly.RuntimeError === 'function' && error instanceof WebAssembly.RuntimeError)
    || /unreachable|out of bounds|memory access|trap|divide by zero/i.test(raw)) {
    return `WASM trap: ${raw}`;
  }
  if (typeof WebAssembly.CompileError === 'function' && error instanceof WebAssembly.CompileError) {
    return `WASM compile failed: ${raw}`;
  }
  if (typeof WebAssembly.LinkError === 'function' && error instanceof WebAssembly.LinkError) {
    return `WASM link failed: ${raw}`;
  }
  return raw || 'Unknown Blood WASM error';
}

interface SubBucketSpec {
  readonly name: string;
  readonly material: THREE.Material;
  readonly uvMode: 'tile' | 'relief' | 'floor' | 'wave';
  readonly tileMeters: readonly [number, number];
}

function makeSanctuaryFloorMaterial(
  source: THREE.MeshStandardMaterial,
  linkClone: MaterialLibrary['linkClone'] | undefined,
  cleanups: (() => void)[],
): THREE.MeshStandardMaterial {
  const copy = source.clone();
  copy.name = 'blood: sanctuaryFloor';
  copy.vertexColors = false;
  copy.normalMap = SHARED_DETAIL_MAPS.beatenGoldNormal.value;
  copy.map = null;
  if (copy.normalScale) copy.normalScale.set(0.05, 0.05);
  copy.aoMap = null;
  copy.roughnessMap = null;
  copy.metalnessMap = null;
  copy.roughness = 0.32;
  copy.metalness = 0.96;
  copy.color.set('#e2b150').multiplyScalar(0.92).multiply(new THREE.Color(1, 0.95, 0.84));
  copy.envMapIntensity = 1.18;
  copy.defines = { ...copy.defines, TB_INDOOR_SURFACE: '', TB_NO_SHEET_WAVE: '' };
  copy.onBeforeCompile = THREE.Material.prototype.onBeforeCompile;
  copy.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
  if (copy.userData && 'tsl' in copy.userData) delete copy.userData.tsl;
  registerInteriorEnvMaterial(copy, 'heichal');
  if (typeof linkClone === 'function') {
    cleanups.push(linkClone('pureGold', copy, {
      skipMaps: true,
      preserveColor: true,
      preserveRoughness: true,
      preserveMetalness: true,
      preserveNormalScale: true,
      onSync: (c) => {
        if (c.normalMap !== SHARED_DETAIL_MAPS.beatenGoldNormal.value) {
          c.normalMap = SHARED_DETAIL_MAPS.beatenGoldNormal.value;
          c.needsUpdate = true;
        }
      },
    }));
  }
  copy.needsUpdate = true;
  return copy;
}

function makeSanctuaryReliefMaterial(
  source: THREE.MeshStandardMaterial,
  linkClone: MaterialLibrary['linkClone'] | undefined,
  cleanups: (() => void)[],
): THREE.MeshStandardMaterial {
  const copy = source.clone();
  copy.name = 'blood: sanctuaryRelief';
  copy.vertexColors = false;
  copy.roughness = 0.4;
  copy.envMapIntensity = 1.04;
  copy.defines = { ...copy.defines, TB_INDOOR_SURFACE: '' };
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.customProgramCacheKey = source.customProgramCacheKey;
  registerInteriorEnvMaterial(copy, 'heichal');
  if (typeof linkClone === 'function') {
    cleanups.push(linkClone('goldCheruvimRelief', copy, { preserveRoughness: true }));
  }
  copy.needsUpdate = true;
  return copy;
}

function makeSanctuaryGoldMaterial(
  source: THREE.MeshStandardMaterial,
  linkClone: MaterialLibrary['linkClone'] | undefined,
  cleanups: (() => void)[],
): THREE.MeshStandardMaterial {
  const copy = source.clone();
  copy.name = 'blood: sanctuaryGold';
  copy.vertexColors = false;
  copy.roughness = 0.46;
  if (copy.normalScale) copy.normalScale.set(0.28, 0.28);
  copy.envMapIntensity = 0.90;
  copy.defines = { ...copy.defines, TB_INDOOR_SURFACE: '' };
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.customProgramCacheKey = source.customProgramCacheKey;
  registerInteriorEnvMaterial(copy, 'heichal');
  if (typeof linkClone === 'function') {
    cleanups.push(linkClone('pureGold', copy, { preserveRoughness: true, preserveNormalScale: true }));
  }
  copy.needsUpdate = true;
  return copy;
}

function makeForgedIronMaterial(): THREE.MeshStandardMaterial {
  const iron = new THREE.MeshStandardMaterial({
    name: 'blood: kolehOrevIron',
    color: '#6b696a',
    metalness: 0.55,
    roughness: 0.5,
  });
  iron.defines = { ...iron.defines, TB_NO_POINT_LIGHTS: '' };
  return iron;
}

/** Rashi's nail plates, as kolehOrev.ts makes them, on the two roofs of the kernel: inside the parapet, from U+100 up. */
function layRoofPlates(iron: THREE.Material, amahMeters: number): THREE.InstancedMesh[] {
  const roof = SANCTUARY_LEVEL + 100;
  // The parapet is 1.2 amos thick. The front roof is as wide as the Ulam, and the one behind it as wide as the storey over the Heichal.
  return [ironPlates(iron, roof, -65, -51, () => 48.8), ironPlates(iron, roof, -139, -63, () => 12.8)].map((plates) => {
    plates.scale.setScalar(amahMeters);
    plates.updateMatrix();
    plates.computeBoundingSphere();
    return plates;
  });
}

function emitSplitMeshes(
  bucketName: string,
  vertexCount: number,
  position: Float32Array,
  normal: Float32Array,
  uv: Float32Array,
  index: Uint32Array,
  specs: readonly SubBucketSpec[],
  classify: (cx: number, cy: number, cz: number, nx: number, ny: number, nz: number) => number,
  amahMeters: number,
  geometries: THREE.BufferGeometry[],
  group: THREE.Group,
): void {
  const triCount = index.length / 3;
  const assign = new Uint8Array(triCount);
  const triCounts = new Uint32Array(specs.length);
  for (let t = 0; t < triCount; t++) {
    const i0 = index[t * 3]!;
    const i1 = index[t * 3 + 1]!;
    const i2 = index[t * 3 + 2]!;
    const cx = (position[i0 * 3]! + position[i1 * 3]! + position[i2 * 3]!) / 3;
    const cy = (position[i0 * 3 + 1]! + position[i1 * 3 + 1]! + position[i2 * 3 + 1]!) / 3;
    const cz = (position[i0 * 3 + 2]! + position[i1 * 3 + 2]! + position[i2 * 3 + 2]!) / 3;
    const nx = normal[i0 * 3]!;
    const ny = normal[i0 * 3 + 1]!;
    const nz = normal[i0 * 3 + 2]!;
    const s = classify(cx, cy, cz, nx, ny, nz);
    assign[t] = s;
    triCounts[s] = triCounts[s]! + 1;
  }

  const floorMeters = (SANCTUARY_LEVEL + 0.08) * amahMeters;
  const ulamFloorMeters = SANCTUARY_LEVEL * amahMeters;
  const reliefTile = RELIEF_TILE_AMOS * amahMeters;

  for (let s = 0; s < specs.length; s++) {
    const count = triCounts[s]!;
    if (!count) continue;
    const spec = specs[s]!;
    const remap = new Int32Array(vertexCount).fill(-1);
    let unique = 0;
    for (let t = 0; t < triCount; t++) {
      if (assign[t] !== s) continue;
      for (let k = 0; k < 3; k++) {
        const v = index[t * 3 + k]!;
        if (remap[v] === -1) remap[v] = unique++;
      }
    }
    const subPos = new Float32Array(unique * 3);
    const subNorm = new Float32Array(unique * 3);
    const subUv = new Float32Array(unique * 2);
    const subIdx = new Uint32Array(count * 3);
    const [tileU, tileV] = spec.tileMeters;
    const written = new Uint8Array(unique);
    let outI = 0;
    for (let t = 0; t < triCount; t++) {
      if (assign[t] !== s) continue;
      for (let k = 0; k < 3; k++) {
        const srcV = index[t * 3 + k]!;
        const dstV = remap[srcV]!;
        subIdx[outI++] = dstV;
        if (written[dstV]) continue;
        written[dstV] = 1;
        const px = position[srcV * 3]!;
        const py = position[srcV * 3 + 1]!;
        const pz = position[srcV * 3 + 2]!;
        const nx = normal[srcV * 3]!;
        const ny = normal[srcV * 3 + 1]!;
        const nz = normal[srcV * 3 + 2]!;
        subPos[dstV * 3] = px;
        subPos[dstV * 3 + 1] = py;
        subPos[dstV * 3 + 2] = pz;
        subNorm[dstV * 3] = nx;
        subNorm[dstV * 3 + 1] = ny;
        subNorm[dstV * 3 + 2] = nz;
        if (spec.uvMode === 'relief') {
          subUv[dstV * 2] = Math.abs(nx) >= Math.abs(nz)
            ? (-pz * Math.sign(nx || 1)) / reliefTile
            : (px * Math.sign(nz || 1)) / reliefTile;
          subUv[dstV * 2 + 1] = (py - floorMeters) / reliefTile;
        } else if (spec.uvMode === 'floor') {
          subUv[dstV * 2] = px / FLOOR_MICRO_TILE_METERS;
          subUv[dstV * 2 + 1] = -pz / FLOOR_MICRO_TILE_METERS;
        } else if (spec.uvMode === 'wave') {
          subUv[dstV * 2] = -pz / tileU;
          subUv[dstV * 2 + 1] = (py - ulamFloorMeters) / tileV;
        } else {
          subUv[dstV * 2] = uv[srcV * 2]! / tileU;
          subUv[dstV * 2 + 1] = uv[srcV * 2 + 1]! / tileV;
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometries.push(geometry);
    geometry.setAttribute('position', new THREE.BufferAttribute(subPos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(subNorm, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(subUv, 2));
    geometry.setIndex(new THREE.BufferAttribute(subIdx, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    if (!Number.isFinite(geometry.boundingSphere!.radius)) fail(`${bucketName}/${spec.name} has no size`);
    const mesh = new THREE.Mesh(geometry, spec.material);
    mesh.name = spec.name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}

const isExports = (source: BloodSource): source is BloodWasmExports => 'blood_alloc' in (source as object);

/** Load the kernel from its address, from bytes, or from ready exports (a test double). Rejects when it does not hold. */
export async function loadBloodRuntime(source: BloodSource = kernelUrl()): Promise<BloodRuntime> {
  const kernel = typeof source === 'object' && isExports(source) ? source : await instantiate(source as Exclude<BloodSource, BloodWasmExports>);
  for (const name of REQUIRED_EXPORTS) if (typeof kernel[name] !== 'function') fail(`${name} is missing`);
  if (!kernel.memory?.buffer) fail('the memory is missing');
  kernel.__wasm_call_ctors?.();
  const runtime = createRuntime(kernel);
  if (!runtime.verifyBlueprint()) fail('the plan does not close');
  return runtime;
}

function createRuntime(kernel: BloodWasmExports): BloodRuntime {
  const allocate = (bytes: number, align: number): number => {
    const pointer = kernel.blood_alloc(bytes, align) >>> 0;
    return pointer || fail(`no room for ${bytes} bytes`);
  };
  /** Lend out buffers of these sizes in bytes, and take them back whatever happens. */
  const lend = <T>(sizes: readonly number[], align: number, run: (pointers: readonly number[]) => T): T => {
    const pointers: number[] = [];
    try {
      for (const bytes of sizes) pointers.push(allocate(bytes, align));
      return run(pointers);
    } finally {
      pointers.forEach((pointer, i) => kernel.blood_free(pointer, sizes[i]!));
    }
  };
  // The memory is read again at every copy: the call before it may have grown it.
  const floats = (pointer: number, length: number): Float32Array<ArrayBuffer> => new Float32Array(kernel.memory.buffer, pointer, length).slice();
  const words = (pointer: number, length: number): Uint32Array<ArrayBuffer> => new Uint32Array(kernel.memory.buffer, pointer, length).slice();

  // Walking happens in every frame, so its two buffers stay.
  const step: { position: [number, number, number]; contacts: number } = { position: [0, 0, 0], contacts: 0 };
  let outPointer = 0;
  let outView: Float64Array | undefined;
  let walls: Float64Array | undefined;
  let wallsPointer = 0;
  let wallsBytes = 0;
  const freeWalls = (): void => {
    if (wallsPointer) kernel.blood_free(wallsPointer, wallsBytes);
    wallsPointer = wallsBytes = 0;
    walls = undefined;
  };
  const uploadWalls = (next: Float64Array): void => {
    freeWalls();
    if (next.length) {
      wallsPointer = allocate(next.byteLength, 8);
      wallsBytes = next.byteLength;
      new Float64Array(kernel.memory.buffer, wallsPointer, next.length).set(next);
    }
    walls = next;
  };

  return {
    verifyBlueprint: () => kernel.blood_verify_blueprint() === 0,
    // The six-era kernel predates Givon's narrower Levite camp. Use the same zones as the minimap.
    kedushahLevel: (era, xAmos, zAmos, options = 0) => era === 'givon'
      ? kedushahZoneAt(era, xAmos, zAmos).level
      : kernel.blood_kedushah_level(ERA_IDS[era], xAmos, zAmos, Number(options)),
    terrainHeight: (xMeters, zMeters) => kernel.blood_terrain_height(xMeters, zMeters),
    terrainNormal: (xMeters, zMeters) => lend([24], 8, ([out]) => {
      if (kernel.blood_terrain_normal(xMeters, zMeters, out!, 3) !== 1) fail('no normal of the ground');
      const [x, y, z] = new Float64Array(kernel.memory.buffer, out!, 3);
      return [x!, y!, z!];
    }),
    walkStep(at, dx, dz, radius, next) {
      if (next.length % 6) fail('a wall is six numbers');
      if (!outPointer) outPointer = allocate(24, 8);
      if (next !== walls) uploadWalls(next);
      step.contacts = kernel.blood_walk_step(
        at[0]!, at[1]!, at[2]!, dx, dz, radius, wallsPointer || outPointer, next.length, outPointer, 3);
      const { buffer } = kernel.memory;
      if (outView?.buffer !== buffer) outView = new Float64Array(buffer, outPointer, 3);
      step.position[0] = outView[0]!;
      step.position[1] = outView[1]!;
      step.position[2] = outView[2]!;
      return step;
    },
    buildBayisShlishi(library, options) {
      const started = performance.now();
      const { amahMeters } = options;
      if (!(amahMeters > 0) || !Number.isFinite(amahMeters)) fail(`an amah of ${amahMeters} m`);
      const flags = bloodFlags({ omitAltar: true, ...options });
      const [vertices, indices] = lend([8], 4, ([out]) => {
        const buckets = kernel.blood_build_bayis_shlishi_counts(flags, out!, 2);
        if (buckets !== BLOOD_BUCKETS.length) fail(`${buckets} buckets instead of ${BLOOD_BUCKETS.length}`);
        return words(out!, 2);
      }) as unknown as [number, number];
      if (!vertices || !indices) fail('an empty plan');
      const parts = lend([vertices * 12, vertices * 12, vertices * 8, indices * 4, 96], 4, ([position, normal, uv, index, meta]) => {
        const written = kernel.blood_build_bayis_shlishi(
          flags, amahMeters, position!, vertices * 3, normal!, vertices * 3, uv!, vertices * 2, index!, indices, meta!, 24) >>> 0;
        if (written !== vertices) fail(`${written} of ${vertices} vertices`);
        const table = words(meta!, 24);
        return BLOOD_BUCKETS.map((bucket, b) => {
          const [firstVertex, vertexCount, firstIndex, indexCount] = table.slice(b * 4, b * 4 + 4) as unknown as [number, number, number, number];
          if (firstVertex + vertexCount > vertices || firstIndex + indexCount > indices) fail(`${bucket.name} lies outside the plan`);
          return {
            bucket, firstVertex, vertexCount,
            position: floats(position! + firstVertex * 12, vertexCount * 3),
            normal: floats(normal! + firstVertex * 12, vertexCount * 3),
            uv: floats(uv! + firstVertex * 8, vertexCount * 2),
            index: words(index! + firstIndex * 4, indexCount),
          };
        });
      });

      const group = new THREE.Group();
      group.name = BLOOD_GROUP_NAME;
      const geometries: THREE.BufferGeometry[] = [];
      const ownedMaterials: THREE.Material[] = [];
      const cleanups: (() => void)[] = [];
      const roofPlates: THREE.InstancedMesh[] = [];
      let sanctuaryFloorMat: THREE.MeshStandardMaterial | undefined;
      const dispose = (): void => {
        group.removeFromParent();
        for (const plates of roofPlates) plates.dispose();
        roofPlates.length = 0;
        for (const cleanup of cleanups) cleanup();
        cleanups.length = 0;
        for (const geometry of geometries) geometry.dispose();
        geometries.length = 0;
        for (const owned of ownedMaterials) owned.dispose();
        ownedMaterials.length = 0;
        sanctuaryFloorMat = undefined;
      };
      const syncMaterials = (): void => {
        if (sanctuaryFloorMat && sanctuaryFloorMat.normalMap !== SHARED_DETAIL_MAPS.beatenGoldNormal.value) {
          sanctuaryFloorMat.normalMap = SHARED_DETAIL_MAPS.beatenGoldNormal.value;
          sanctuaryFloorMat.needsUpdate = true;
        }
      };
      try {
        const a = amahMeters;
        const canSplitGold = library.goldCheruvimRelief instanceof THREE.MeshStandardMaterial
          && library.pureGold instanceof THREE.MeshStandardMaterial;
        const canSplitWave = library.marbleWaveWall instanceof THREE.MeshStandardMaterial;
        const minSanctX = -134.5 * a;
        const maxSanctX = -54.9 * a;
        const maxSanctZ = 10.5 * a;
        const maxClerestoryZ = 14.1 * a;
        const minSanctY = (SANCTUARY_LEVEL - 0.1) * a;
        const maxSanctY = (SANCTUARY_LEVEL + 40.5) * a;
        const floorMaxY = (SANCTUARY_LEVEL + 0.35) * a;
        const ironMinY = (SANCTUARY_LEVEL + 102.95) * a;

        for (const { bucket, firstVertex, vertexCount, position, normal, uv, index } of parts) {
          if (!index.length) continue;
          // The kernel counts vertices over all buckets. A geometry counts its own.
          for (let i = 0; i < index.length; i++) {
            const local = index[i]! - firstVertex;
            if (local < 0 || local >= vertexCount) fail(`${bucket.name} uses a vertex of another bucket`);
            index[i] = local;
          }
          if (bucket.name === 'pureGold' && canSplitGold) {
            const pureGold = library.pureGold as THREE.MeshStandardMaterial;
            const reliefSrc = library.goldCheruvimRelief as THREE.MeshStandardMaterial;
            const floorMat = makeSanctuaryFloorMaterial(pureGold, library.linkClone, cleanups);
            const reliefMat = makeSanctuaryReliefMaterial(reliefSrc, library.linkClone, cleanups);
            const inGoldMat = makeSanctuaryGoldMaterial(pureGold, library.linkClone, cleanups);
            ownedMaterials.push(floorMat, reliefMat, inGoldMat);
            sanctuaryFloorMat = floorMat;
            const goldTile = (pureGold.userData.tileMeters as readonly [number, number] | undefined) ?? [1, 1];
            const specs: readonly SubBucketSpec[] = [
              { name: 'blood: sanctuaryFloor', material: floorMat, uvMode: 'floor', tileMeters: [FLOOR_MICRO_TILE_METERS, FLOOR_MICRO_TILE_METERS] },
              { name: 'blood: sanctuaryRelief', material: reliefMat, uvMode: 'relief', tileMeters: [RELIEF_TILE_AMOS * a, RELIEF_TILE_AMOS * a] },
              { name: 'blood: sanctuaryGold', material: inGoldMat, uvMode: 'tile', tileMeters: goldTile },
              { name: 'blood: pureGold', material: pureGold, uvMode: 'tile', tileMeters: goldTile },
            ];
            emitSplitMeshes(
              bucket.name, vertexCount, position, normal, uv, index, specs,
              (cx, cy, cz, nx, ny, nz) => {
                const absZ = Math.abs(cz);
                const inClerestory = cy >= (SANCTUARY_LEVEL + 20.8) * a && absZ <= maxClerestoryZ;
                const inSanctuary = cx >= minSanctX && cx <= maxSanctX
                  && cy >= minSanctY && cy <= maxSanctY
                  && (absZ <= maxSanctZ || inClerestory);
                if (!inSanctuary) return 3;
                if (ny > 0.85 && cy <= floorMaxY && absZ <= maxSanctZ && cx <= -65.95 * a) return 0;
                if (Math.abs(ny) < 0.25 && absZ <= maxSanctZ) {
                  const onNsWall = Math.abs(nz) > 0.85 && absZ >= 9.90 * a && cx >= -134.25 * a && cx <= -71.90 * a;
                  const onEwWall = Math.abs(nx) > 0.85 && absZ <= 10.25 * a && (
                    cx <= -133.90 * a
                    || Math.abs(cx + 114 * a) <= 0.12 * a
                    || Math.abs(cx + 112 * a) <= 0.12 * a
                    || Math.abs(cx + 72 * a) <= 0.12 * a
                    || Math.abs(cx + 66 * a) <= 0.12 * a
                  );
                  if (onNsWall || onEwWall) return 1;
                }
                return 2;
              },
              a, geometries, group,
            );
            continue;
          }
          if (bucket.name === 'jerusalemMarble' && canSplitWave) {
            const shish = library.avneiShish;
            const wave = library.marbleWaveWall as THREE.MeshStandardMaterial;
            const shishTile = (shish.userData.tileMeters as readonly [number, number] | undefined) ?? [1, 1];
            const waveTile = (wave.userData.tileMeters as readonly [number, number] | undefined) ?? [12.0, 5.76];
            const specs: readonly SubBucketSpec[] = [
              { name: 'blood: jerusalemMarble', material: shish, uvMode: 'tile', tileMeters: shishTile },
              { name: 'blood: ulamWaveWall', material: wave, uvMode: 'wave', tileMeters: waveTile },
            ];
            const waveMinY = (SANCTUARY_LEVEL + 5) * a;
            const waveMaxY = (SANCTUARY_LEVEL + 50) * a;
            emitSplitMeshes(
              bucket.name, vertexCount, position, normal, uv, index, specs,
              (cx, cy, _cz, nx) => {
                if (nx > 0.85 && cx >= -51 * a && cx <= -48.5 * a && Math.abs(cx + 50 * a) <= 0.12 * a
                  && cy >= waveMinY && cy <= waveMaxY) {
                  return 1;
                }
                return 0;
              },
              a, geometries, group,
            );
            continue;
          }
          if (bucket.name === 'bronze' && canSplitGold) {
            let hasIron = false;
            for (let i = 1; i < position.length; i += 3) {
              if (position[i]! >= ironMinY) { hasIron = true; break; }
            }
            if (hasIron) {
              const bronze = library.corinthianBronze;
              const bronzeTile = (bronze.userData.tileMeters as readonly [number, number] | undefined) ?? [1, 1];
              const ironMat = makeForgedIronMaterial();
              ownedMaterials.push(ironMat);
              const specs: readonly SubBucketSpec[] = [
                { name: 'blood: bronze', material: bronze, uvMode: 'tile', tileMeters: bronzeTile },
                { name: 'blood: kolehOrevIron', material: ironMat, uvMode: 'tile', tileMeters: [1, 1] },
              ];
              emitSplitMeshes(
                bucket.name, vertexCount, position, normal, uv, index, specs,
                (_cx, cy) => (cy >= ironMinY ? 1 : 0),
                a, geometries, group,
              );
              continue;
            }
          }
          // The kernel lays the pattern out in metres. One unit of the materials is one tile.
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
          geometry.setIndex(new THREE.BufferAttribute(index, 1));
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
          if (!Number.isFinite(geometry.boundingSphere!.radius)) fail(`${bucket.name} has no size`);
          const mesh = new THREE.Mesh(geometry, material);
          mesh.name = `blood: ${bucket.name}`;
          mesh.castShadow = mesh.receiveShadow = true;
          group.add(mesh);
        }
        if (flags & BLOOD_FLAGS.kolehOrevPlates) {
          const iron = makeForgedIronMaterial();
          ownedMaterials.push(iron);
          for (const plates of layRoofPlates(iron, a)) {
            geometries.push(plates.geometry);
            roofPlates.push(plates);
            group.add(plates);
          }
        }
      } catch (error) {
        dispose();
        throw error;
      }
      const stats = { vertices, triangles: indices / 3, meshes: geometries.length, buildMs: performance.now() - started, flags };
      return { group, stats, dispose, syncMaterials };
    },
    dispose() {
      freeWalls();
      if (outPointer) kernel.blood_free(outPointer, 24);
      outPointer = 0;
      outView = undefined;
    },
  };
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

interface BloodText {
  readonly title: string;
  readonly kernel: string;
  /** Full mode, while the standard House stands: another era, the cutaway, or a choice of reading that the kernel does not know. */
  readonly waiting: string;
  readonly loading: string;
  readonly exit: string;
  readonly exitHint: string;
  readonly failed: string;
  readonly stats: (triangles: string, milliseconds: string) => string;
}

/** Hebrew and Yiddish have no Latin letter, not even in the name. */
export const BLOOD_TEXT: Readonly<Record<Lang, BloodText>> = {
  en: {
    title: 'Blood WASM', kernel: 'Kernel active', waiting: 'Standard model in this view', loading: 'Loading…',
    exit: 'Turn off', exitHint: 'Turn off the experimental Blood engine',
    failed: 'The experimental Blood engine could not start. The standard model is in use.',
    stats: (triangles, ms) => `${triangles} triangles · ${ms} ms`,
  },
  he: {
    title: 'מנוע בלאד', kernel: 'הליבה פעילה', waiting: 'בתצוגה זו מוצג המודל הרגיל', loading: 'טוען…',
    exit: 'כיבוי', exitHint: 'כיבוי מנוע בלאד הניסיוני',
    failed: 'מנוע בלאד הניסיוני לא הופעל. המודל הרגיל מוצג.',
    stats: (triangles, ms) => `${triangles} משולשים · ${ms} אלפיות שנייה`,
  },
  yi: {
    title: 'בלאָד מאָטאָר', kernel: 'דער קערן איז אַקטיוו', waiting: 'דאָ זעט מען דעם געוויינטלעכן מאָדעל', loading: 'לאָדט…',
    exit: 'אויסלעשן', exitHint: 'אויסלעשן דעם עקספּערימענטאַלן בלאָד מאָטאָר',
    failed: 'דער עקספּערימענטאַלער בלאָד מאָטאָר האָט זיך נישט אָנגעהויבן. מען זעט דעם געוויינטלעכן מאָדעל.',
    stats: (triangles, ms) => `${triangles} דרײַעקן · ${ms} מיליסעקונדעס`,
  },
  fr: {
    title: 'Blood WASM', kernel: 'Noyau actif', waiting: 'Modèle standard dans cette vue', loading: 'Chargement…',
    exit: 'Désactiver', exitHint: 'Désactiver le moteur expérimental Blood',
    failed: 'Le moteur expérimental Blood n’a pas pu démarrer. Le modèle standard est affiché.',
    stats: (triangles, ms) => `${triangles} triangles · ${ms} ms`,
  },
  es: {
    title: 'Blood WASM', kernel: 'Núcleo activo', waiting: 'Modelo estándar en esta vista', loading: 'Cargando…',
    exit: 'Desactivar', exitHint: 'Desactivar el motor experimental Blood',
    failed: 'El motor experimental Blood no pudo iniciarse. Se muestra el modelo estándar.',
    stats: (triangles, ms) => `${triangles} triángulos · ${ms} ms`,
  },
  ru: {
    title: 'Blood WASM', kernel: 'Ядро активно', waiting: 'В этом виде показана обычная модель', loading: 'Загрузка…',
    exit: 'Выключить', exitHint: 'Выключить экспериментальный движок Blood',
    failed: 'Экспериментальный движок Blood не запустился. Показана обычная модель.',
    stats: (triangles, ms) => `${triangles} треугольников · ${ms} мс`,
  },
};

export type BloodPhase = 'loading' | 'kernel' | 'standing' | 'waiting';

/** The line of the status chip. */
export function bloodStatusLine(lang: Lang, phase: BloodPhase, stats?: Pick<BloodBuildStats, 'triangles' | 'buildMs'>): string {
  const text = BLOOD_TEXT[lang];
  if (phase === 'standing' && stats) {
    return text.stats(stats.triangles.toLocaleString(lang), stats.buildMs < 10 ? stats.buildMs.toFixed(1) : String(Math.round(stats.buildMs)));
  }
  return phase === 'loading' ? text.loading : phase === 'kernel' ? text.kernel : text.waiting;
}

// ---------------------------------------------------------------------------
// The live scene
// ---------------------------------------------------------------------------

/**
 * Every reading that changes the masonry of Bayis Shlishi, with the bits that each choice asks for. The type demands an
 * entry for every choice, so a new opinion cannot be added to `ShittahOptions` without a decision here.
 */
const READING_BITS = {
  masterLayout: { yechezkel_500: 0, ramchal_334x329: BLOOD_FLAGS.masterRamchal },
  lishkosHakodesh: { two_rows: 0, ramchal_pillars: BLOOD_FLAGS.lishkosRamchal, malbim_stepped_setbacks: BLOOD_FLAGS.lishkosMalbim },
  heichalDoors: { tanna_kamma: 0, rabbi_yehudah: BLOOD_FLAGS.heichalDoorsRabbiYehudah },
  devirCeiling: { amos_20: 0, amos_40: BLOOD_FLAGS.devirCeiling40 },
  westernBuilding: { binyan: 0, open_yard: BLOOD_FLAGS.openYard },
  ritzpah: { on_ground: 0, on_columns: BLOOD_FLAGS.ritzpahOnColumns },
  gateEilim: { gatehouse: 0, sixty_amos: BLOOD_FLAGS.gateEilim60 },
  outerCourt: { yechezkel_open: 0, soreg_chel: BLOOD_FLAGS.soregChel },
  soregMaterial: { limestone_lattice: 0, wooden_slats: BLOOD_FLAGS.soregCedar },
  ezrasNashim: { omitted: 0, included: BLOOD_FLAGS.ezrasNashimThird },
  nikanorStepsCurve: { convex_drum: 0, tiferes_full_width: BLOOD_FLAGS.straightNikanorSteps },
  keveshDirection: { south: 0, east: BLOOD_FLAGS.eastRamp },
  shlishiUlamPortalWidth: { radak_14_amos: 0, rambam_20_amos: BLOOD_FLAGS.ulamPortal20 },
  evenHashtiyah: { center: 0, rambam_west: BLOOD_FLAGS.evenHashtiyahWest },
  kolehOrev: { rambam_blade: 0, rashi_plates: BLOOD_FLAGS.kolehOrevPlates },
} as const satisfies { readonly [K in keyof ShittahOptions]?: Readonly<Record<ShittahOptions[K], number>> };

/** The readings of the Outer Court that the plan of Mishkanei Elyon replaces, here as in shittahVisuals.ts. */
const OUTER_COURT_BITS = BLOOD_FLAGS.openYard | BLOOD_FLAGS.ritzpahOnColumns | BLOOD_FLAGS.gateEilim60 | BLOOD_FLAGS.soregChel | BLOOD_FLAGS.soregCedar;

/**
 * What the readings in view ask of the kernel. The kernel builds every reading of Bayis Shlishi. Null is only for a choice
 * that nobody knows, such as one from a newer version: then the standard House stays, not a wrong opinion.
 */
export function bloodPlan(shittah: Readonly<ShittahOptions>): number | null {
  let bits = BLOOD_FLAGS.omitAltar | BLOOD_FLAGS.detailedMasonry;
  for (const [name, choices] of Object.entries(READING_BITS) as [keyof typeof READING_BITS, Readonly<Record<string, number>>][]) {
    const choice = shittah[name];
    if (!Object.hasOwn(choices, choice)) return null;
    bits |= choices[choice]!;
  }
  if (bits & BLOOD_FLAGS.masterRamchal) bits &= ~OUTER_COURT_BITS;
  // The material of a Soreg that is not there, and the steps of a court that is not there.
  if (!(bits & BLOOD_FLAGS.soregChel)) bits &= ~BLOOD_FLAGS.soregCedar;
  if (!(bits & BLOOD_FLAGS.ezrasNashimThird)) bits &= ~BLOOD_FLAGS.straightNikanorSteps;
  return bits;
}

/** The readings that move a boundary of kedushah. */
export const kedushahFlags = (shittah: Readonly<ShittahOptions>): number => bloodFlags({
  ezrasNashimThird: shittah.ezrasNashim === 'included',
  soregChel: shittah.outerCourt === 'soreg_chel',
  openYard: shittah.westernBuilding === 'open_yard',
  kanim500: shittah.harHaBayisScale === 'kanim_500',
  eastRamp: shittah.keveshDirection === 'east',
});

type PartsOf = (readings: THREE.Object3D) => readonly THREE.Object3D[];
/** All that stands in these areas. The areas stay visible, because the culling reads from one whether the Ezras Nashim stands. */
const inAreas = (...names: readonly string[]): PartsOf => (readings) => names.flatMap((name) => readings.getObjectByName(name)?.children ?? []);

/** Parts of shittahVisuals.ts that the kernel builds itself, by the flags that ask for them. */
const READING_PARTS: readonly (readonly [flags: number, parts: PartsOf])[] = [
  [BLOOD_FLAGS.ezrasNashimThird, inAreas('ezras_nashim_third', 'ezras_nashim_steps_convex')],
  [BLOOD_FLAGS.straightNikanorSteps, inAreas('ezras_nashim_steps_full_width')],
  [BLOOD_FLAGS.soregChel, inAreas('soreg_chel', 'soreg_chel_nashim', 'soreg_chel_rear')],
  [BLOOD_FLAGS.openYard, inAreas('open_yard')],
  [BLOOD_FLAGS.ulamPortal20, inAreas('ulam_portal_20')],
  [BLOOD_FLAGS.gateEilim60, inAreas('gate_eilim_60')],
  [BLOOD_FLAGS.ritzpahOnColumns, inAreas('ritzpah_on_columns')],
  [BLOOD_FLAGS.heichalDoorsRabbiYehudah, inAreas(HEICHAL_DOOR_GROUPS.rabbi_yehudah)],
  [BLOOD_FLAGS.devirCeiling40, inAreas('devir_40')],
  [BLOOD_FLAGS.lishkosRamchal, inAreas('lishkos_ramchal', 'lishkos_ramchal_compact')],
  // Not the inner group: it has the arches, reeds, palms and braces that dress the masonry of either engine.
  [BLOOD_FLAGS.masterRamchal, (readings) => inAreas('ramchal_master_plan_334')(readings).filter((part) => part instanceof THREE.Mesh)],
  // The nameless floors under the outer gates of the other plan. The paving of the kernel has no holes there.
  [BLOOD_FLAGS.masterRamchal, (readings) => readings.children.filter((part) => part instanceof THREE.Mesh && !part.name && part.userData.sourceId === 'har_habayis')],
  [BLOOD_FLAGS.kolehOrevPlates, (readings) => readings.getObjectByName('koleh-orev-nail-plates')?.parent?.children ?? []],
];

/**
 * What the group of the standard House holds besides masonry. The lights must stay above all: three.js compiles every
 * material anew when their number changes. The Paroches hides the Kodesh HaKodashim, and the kernel weaves no cloth.
 */
const LIVE_PART = /^(?:water: |stream-bed|spring|sunbeams$|fill light|chazon-ish-|[a-z-]+-night-fire-glow$)|: paroches$/;
const PAROCHES = 'Kodesh HaKodashim: paroches';

/** The masonry of the standard House that is in view: all its parts but the live ones. */
export function standardMasonry(house: THREE.Object3D): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  const walk = (parent: THREE.Object3D): void => {
    for (const part of parent.children) {
      if (!part.visible || (part as THREE.Light).isLight || LIVE_PART.test(part.name)) continue;
      if (part.getObjectByName(PAROCHES)) walk(part);
      else found.push(part);
    }
  };
  walk(house);
  return found;
}

/** What the mode needs of the app. main.ts gives getters, so every read is of the present moment. */
export interface BloodHost {
  readonly materials: MaterialLibrary;
  /** The group that carries the length of the amah. */
  readonly temples: THREE.Group;
  /** The roots of what an export and the lenses read. */
  readonly modelRoots: THREE.Object3D[];
  readonly ui: HTMLElement;
  readonly engine: {
    readonly visibility: { add(root: THREE.Object3D): void; remove(root: THREE.Object3D): void; invalidateShadows(): void };
    addAnimated(item: { update(elapsed: number): void }): unknown;
    invalidateInteriorReflection?(): void;
  };
  readonly film: {
    setExternalWallStepper(stepper: ((at: ArrayLike<number>, dx: number, dz: number, radius: number, walls: Float64Array) => ArrayLike<number>) | null): void;
  };
  readonly lang: Lang;
  readonly era: TempleEraId;
  readonly shittah: Readonly<ShittahOptions>;
  readonly house: THREE.Object3D;
  readonly readings: THREE.Object3D | undefined;
  /** The standard House must stay: it is not built yet, or a tool cuts it open or hides the Temple. */
  readonly held: boolean;
  toast(message: string): void;
  /** Draw the scene and the HUD again. */
  refresh(): void;
}

export interface BloodController {
  /** The mode that was asked for. It is `off` again when the kernel fails. */
  readonly mode: BloodMode;
  /** Diagnostic description of the most recent kernel load or runtime failure, or null when healthy. */
  readonly lastError: string | null;
  /** Without a mode: what the address or the saved choice says. Settles when the scene shows it, and never rejects. */
  setMode(mode?: BloodMode): Promise<void>;
  /** Bring the scene in step with the era, the readings and the amah. The engine calls it before every frame. */
  sync(): void;
  /** Run a builder that copies or changes parts of the standard House, with every part as its owner left it. */
  lend(run: () => void): void;
  /** Keep the standard House in place until `hold(false)`, for an export. */
  hold(on: boolean): void;
  /**
   * Compare the kernel with kedushahZones.ts at a place, while the lens of the Ten Levels is on. The lens always shows
   * what kedushahZones.ts says. A difference only goes to the console. True when they agree or the mode is off.
   */
  checkKedushah(xAmos: number, zAmos: number): boolean;
}

export function createBloodController(host: BloodHost, load: () => Promise<BloodRuntime> = loadBloodRuntime): BloodController {
  let mode: BloodMode = 'off';
  let wanted: BloodMode = 'off';
  let lastError: string | null = null;
  let ticket = 0;
  let onHold = false;
  let runtime: BloodRuntime | undefined;
  let runtimeTask: Promise<BloodRuntime> | undefined;
  let built: { readonly result: BloodBuildResult; readonly flags: number; readonly amahMeters: number } | undefined;
  const hidden: THREE.Object3D[] = [];
  let hiding = false;
  let reading: Readonly<ShittahOptions> | undefined;
  let plan: number | null = null;

  const giveBack = (): void => {
    for (const part of hidden) part.visible = true;
    hidden.length = 0;
    hiding = false;
  };
  const hideStandard = (flags: number): void => {
    hidden.push(...standardMasonry(host.house));
    for (const [flag, partsOf] of READING_PARTS) {
      if (flags & flag && host.readings) hidden.push(...partsOf(host.readings).filter((part) => part.visible));
    }
    for (const part of hidden) part.visible = false;
    hiding = true;
    host.engine.visibility.invalidateShadows();
  };
  const unmount = (): void => {
    if (!built) return;
    const { group } = built.result;
    host.engine.visibility.remove(group);
    const at = host.modelRoots.indexOf(group);
    if (at >= 0) host.modelRoots.splice(at, 1);
    built.result.dispose();
    built = undefined;
    host.engine.visibility.invalidateShadows();
  };
  const mount = (flags: number, amahMeters: number): void => {
    const on = Object.fromEntries((Object.keys(BLOOD_FLAGS) as BloodFlag[]).map((name) => [name, (flags & BLOOD_FLAGS[name]) !== 0]));
    const result = runtime!.buildBayisShlishi(host.materials, { ...(on as Record<BloodFlag, boolean>), amahMeters });
    unmount();
    // The kernel built at this length of the amah, and so did not stretch the pattern of the stone. `temples` would
    // apply the length a second time, so the group takes it out again.
    result.group.scale.setScalar(BASE_AMAH_METERS / amahMeters);
    host.temples.add(result.group);
    host.engine.visibility.add(result.group);
    host.modelRoots.push(result.group);
    result.group.traverse((part) => { part.updateMatrix(); part.matrixAutoUpdate = false; });
    built = { result, flags, amahMeters };
  };

  /** Back to the standard model, and forget a kernel that failed. */
  const stop = (error: unknown, tell: boolean): void => {
    console.warn('Experimental Blood mode is off:', error);
    lastError = diagnoseBloodError(error);
    ticket++;
    mode = wanted = 'off';
    runtime = runtimeTask = undefined;
    host.film.setExternalWallStepper(null);
    const stood = built;
    unmount();
    giveBack();
    if (stood) host.engine.invalidateInteriorReflection?.();
    renderChip();
    if (tell) host.toast(BLOOD_TEXT[host.lang].failed);
    // Settings must show "Off" again. Later, because a frame may be under way.
    queueMicrotask(() => host.refresh());
  };

  const sync = (): void => {
    if (host.shittah !== reading) {
      reading = host.shittah;
      plan = bloodPlan(reading);
    }
    const stands = mode === 'full' && runtime !== undefined && plan !== null && host.era === 'bayis_shlishi' && !host.held && !onHold;
    if (stands) {
      const amahMeters = BASE_AMAH_METERS * host.temples.scale.x;
      if (built?.flags !== plan || built.amahMeters !== amahMeters) {
        // Another length of the amah changes nothing that the gold mirrors.
        const mirrored = built?.flags !== plan;
        try {
          mount(plan!, amahMeters);
        } catch (error) {
          stop(error, true);
          return;
        }
        if (hiding) giveBack();
        if (mirrored) host.engine.invalidateInteriorReflection?.();
      }
      built?.result.syncMaterials?.();
      if (!hiding) hideStandard(plan!);
    } else {
      if (hiding) giveBack();
      if (built) {
        unmount();
        host.engine.invalidateInteriorReflection?.();
      }
    }
    renderChip();
  };

  // ---- the status chip ----
  let chip: { readonly root: HTMLElement; readonly title: HTMLElement; readonly line: HTMLElement; readonly off: HTMLButtonElement } | undefined;
  let chipKey = '';
  /** A change of language draws the HUD anew, without the chip. This puts it back before the next paint. */
  let redraws: MutationObserver | undefined;
  const makeChip = (): NonNullable<typeof chip> => {
    const root = document.createElement('div');
    const words = document.createElement('span');
    const title = document.createElement('b');
    const line = document.createElement('span');
    const off = document.createElement('button');
    root.className = 'hud-blood';
    root.setAttribute('role', 'group');
    words.className = 'hud-blood-text';
    words.setAttribute('role', 'status');
    off.className = 'hud-blood-off';
    off.type = 'button';
    off.addEventListener('click', () => { void setMode('off'); });
    words.append(title, ' ', line);
    root.append(words, off);
    const hud = host.ui.querySelector('.hud');
    if (hud) (redraws = new MutationObserver(renderChip)).observe(hud, { childList: true });
    return { root, title, line, off };
  };
  function renderChip(): void {
    if (wanted === 'off' && mode === 'off') {
      redraws?.disconnect();
      redraws = undefined;
      chip?.root.remove();
      chip = undefined;
      chipKey = '';
      return;
    }
    const phase: BloodPhase = wanted !== mode ? 'loading' : mode === 'kernel' ? 'kernel' : built ? 'standing' : 'waiting';
    const key = `${host.lang}|${phase}|${built?.result.stats.buildMs ?? ''}`;
    const { root, title, line, off } = (chip ??= makeChip());
    if (!root.isConnected) host.ui.querySelector('.hud-live-row')?.append(root);
    if (key === chipKey) return;
    chipKey = key;
    const text = BLOOD_TEXT[host.lang];
    root.setAttribute('aria-label', text.title);
    title.textContent = text.title;
    line.textContent = bloodStatusLine(host.lang, phase, built?.result.stats);
    off.textContent = text.exit;
    off.title = text.exitHint;
    off.setAttribute('aria-label', text.exitHint);
  }

  let zoneX = NaN;
  let zoneZ = NaN;
  let zoneAgrees = true;
  const checkKedushah = (xAmos: number, zAmos: number): boolean => {
    if (mode === 'off' || !runtime) return true;
    // Once for each amah that the viewer moves.
    const x = Math.round(xAmos);
    const z = Math.round(zAmos);
    if (x === zoneX && z === zoneZ) return zoneAgrees;
    zoneX = x;
    zoneZ = z;
    try {
      const { era, shittah } = host;
      const level = runtime.kedushahLevel(era, x, z, kedushahFlags(shittah));
      const expected = kedushahZoneAt(era, x, z, shittah).level;
      zoneAgrees = level === expected;
      if (!zoneAgrees) console.warn(`Blood WASM: level ${level} of kedushah at ${x}, ${z} in ${era}, and ${expected} in kedushahZones.ts`);
    } catch (error) {
      stop(error, true);
    }
    return zoneAgrees;
  };

  const save = (next: BloodMode): void => {
    try {
      if (next === 'off') window.localStorage.removeItem(BLOOD_STORAGE_KEY);
      else window.localStorage.setItem(BLOOD_STORAGE_KEY, next);
    } catch {
      // Without storage the choice lasts until the page is closed.
    }
    // Otherwise the address would undo the choice at the next reload.
    const here = new URL(window.location.href);
    if (!here.searchParams.has('blood')) return;
    if (next === 'off') here.searchParams.delete('blood');
    else here.searchParams.set('blood', next);
    window.history.replaceState(window.history.state, '', here);
  };

  const walk = (at: ArrayLike<number>, dx: number, dz: number, radius: number, walls: Float64Array): ArrayLike<number> => {
    try {
      return runtime!.walkStep(at, dx, dz, radius, walls).position;
    } catch (error) {
      stop(error, true);
      return at;
    }
  };

  async function setMode(asked?: BloodMode): Promise<void> {
    const chosen = asked !== undefined;
    const fromAddress = !chosen && new URLSearchParams(window.location.search).has('blood');
    let storage: Storage | null = null;
    try { storage = window.localStorage; } catch { /* Storage can be closed to the page. */ }
    const next = asked ?? parseBloodMode(window.location.search, storage);
    const mine = ++ticket;
    wanted = next;
    lastError = null;
    if (next !== 'off' && !runtime) {
      renderChip();
      try {
        const loaded = await (runtimeTask ??= load());
        if (mine !== ticket) return;
        runtime = loaded;
      } catch (error) {
        runtimeTask = undefined;
        // A saved choice that fails at the start says nothing. The viewer did not ask for it now.
        if (mine === ticket) stop(error, chosen || fromAddress);
        return;
      }
    }
    mode = next;
    host.film.setExternalWallStepper(next === 'off' ? null : walk);
    if (next === 'off') {
      runtime?.dispose();
      // The button leaves with the chip. Someone at the keyboard goes on at the door of Settings.
      if (chip?.off.matches(':focus-visible')) host.ui.querySelector<HTMLElement>('[data-rail="settings"]')?.focus({ preventScroll: true });
    }
    if (chosen) save(next);
    sync();
    host.refresh();
  }

  host.engine.addAnimated({ updateForCamera: sync, update: sync } as { update(elapsed: number): void });
  return {
    get mode() { return wanted; },
    get lastError() { return lastError; },
    setMode,
    sync,
    lend(run) {
      if (!hiding) return run();
      giveBack();
      try {
        run();
      } finally {
        sync();
      }
    },
    hold(on) {
      onHold = on;
      sync();
    },
    checkKedushah,
  };
}

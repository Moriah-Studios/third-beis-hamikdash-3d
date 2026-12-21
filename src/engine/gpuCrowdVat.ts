/**
 * GPU Matrix-Texture Crowd Transform Patch (`three@0.188.0`).
 *
 * Replaces CPU per-vertex matrix transforms in `FarBatch` / distant crowds with
 * a compact `RGBA32F` `THREE.DataTexture` storing 3×4 affine transform rows
 * (12 floats = 3 `RGBA32F` texels per person; e.g., 2,000 people = 96 KB total
 * vs. ~2.5 MB/frame of CPU-transformed vertex streams).
 *
 * Zero extra `ShaderMaterial`s: patches `THREE.MeshStandardMaterial` cleanly via
 * `onBeforeCompile` (chaining with any existing `onBeforeCompile` / `customProgramCacheKey`,
 * such as `har-habayis-far-cloth`) and exposes a TSL-compatible hook for WebGPU.
 *
 * Optional per-instance tints (`createCrowdTintTexture`, 2 texels per instance) move the
 * `mix(1, instanceColor, dye)` / alternate-colour blend of `FarBatch` to the vertex shader as well,
 * so the merged vertex buffers stay untouched while people come and go.
 *
 * Node-headless safe (pure `three` + `Float32Array`, zero DOM/WebGL globals).
 */
import * as THREE from 'three';

export const CROWD_TEXELS_PER_INSTANCE = 3;
export const CROWD_FLOATS_PER_INSTANCE = 12;
export const DEFAULT_CROWD_TEX_WIDTH = 192; // 64 instances per row (multiple of 3)
export const CROWD_TINT_TEXELS_PER_INSTANCE = 2;
export const CROWD_TINT_FLOATS_PER_INSTANCE = 8;
export const DEFAULT_CROWD_TINT_TEX_WIDTH = 128; // 64 instances per row (multiple of 2)

interface CrowdRowRange { start: number; count: number }

export interface CrowdTransformBuffer {
  readonly data: Float32Array;
  readonly texture: THREE.DataTexture;
  readonly texWidth: number;
  readonly texHeight: number;
  readonly maxInstances: number;
  /** `3` for transforms, `2` for tints. */
  readonly texelsPerInstance: number;
  /** One reusable upload range for each row of the texture. See `markCrowdTextureRows`. */
  readonly rowRanges: readonly CrowdRowRange[];
  dispose(): void;
}

/** Two texels for each instance: its colour (`instanceColor`) and its alternate colour (trim or hair). */
export type CrowdTintBuffer = CrowdTransformBuffer;

export interface GpuCrowdTintOptions {
  readonly texture: THREE.DataTexture;
  readonly texWidth: number;
  /** A `vec2` for each vertex: how much of the instance colour it takes (dye), and how much of the alternate colour (mask). Default `'aCrowdTint'`. */
  readonly attributeName?: string;
}

export interface GpuCrowdPatchOptions {
  /** Use `gl_InstanceID` (`InstancedMesh`) instead of vertex attribute `aCrowdId` (default `false`). */
  readonly useInstanceId?: boolean;
  /** Custom vertex attribute name when `useInstanceId` is `false` (default `'aCrowdId'`). */
  readonly attributeName?: string;
  /** Initial enabled state (`1.0` = GPU transform active, `0.0` = pass-through). */
  readonly enabled?: boolean;
  /**
   * How a normal is turned. `'cofactor'` (default) is right under any scale. `'linear'` is `normalize(M * n)`, the same
   * numbers as the CPU path of `FarBatch`, so that live frames and exact captures are shaded alike.
   */
  readonly normalMode?: 'cofactor' | 'linear';
  /** With it, the colour of each vertex is multiplied by `(1 + (tint - 1) * dye) * (1 - mask) + alt * mask` (WebGL2 only). */
  readonly tint?: GpuCrowdTintOptions;
}

export interface GpuCrowdPatchHandle {
  readonly uCrowdXformTex: { value: THREE.DataTexture };
  readonly uCrowdTexWidth: { value: number };
  readonly uCrowdEnabled: { value: number };
  setTexture(tex: THREE.DataTexture, texWidth: number): void;
  /** No effect on a material that was patched without `tint`. */
  setTintTexture(tex: THREE.DataTexture, texWidth: number): void;
  setEnabled(enabled: boolean): void;
}

function createCrowdDataTexture(
  name: string,
  maxInstances: number,
  texelsPerInstance: number,
  requestedTexWidth: number,
  fill: (data: Float32Array, instances: number) => void,
): CrowdTransformBuffer {
  const cap = Math.max(1, Math.ceil(maxInstances));
  // Align the width to whole instances, so that the texels of one instance stay in one row.
  const alignedWidth = Math.max(
    texelsPerInstance,
    Math.ceil(Math.max(texelsPerInstance, requestedTexWidth) / texelsPerInstance) * texelsPerInstance,
  );
  const totalTexels = cap * texelsPerInstance;
  const texHeight = Math.max(1, Math.ceil(totalTexels / alignedWidth));
  const data = new Float32Array(alignedWidth * texHeight * 4);
  fill(data, cap);

  const texture = new THREE.DataTexture(
    data,
    alignedWidth,
    texHeight,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.name = name;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;

  const rowRanges: CrowdRowRange[] = [];
  for (let row = 0; row < texHeight; row++) rowRanges.push({ start: row * alignedWidth * 4, count: alignedWidth * 4 });

  return {
    data,
    texture,
    texWidth: alignedWidth,
    texHeight,
    maxInstances: cap,
    texelsPerInstance,
    rowRanges,
    dispose(): void {
      texture.dispose();
    },
  };
}

/**
 * Allocate a `FloatType` `RGBAFormat` `DataTexture` sized to hold up to
 * `maxInstances` 3×4 affine transform matrices (3 texels per instance).
 */
export function createCrowdTransformTexture(
  maxInstances: number,
  requestedTexWidth = DEFAULT_CROWD_TEX_WIDTH,
): CrowdTransformBuffer {
  return createCrowdDataTexture(
    'GpuCrowdTransformTexture',
    maxInstances,
    CROWD_TEXELS_PER_INSTANCE,
    requestedTexWidth,
    (data, instances) => {
      // Initialize identity 3×4 transforms so out-of-range fetches stay well-behaved
      for (let i = 0; i < instances; i++) {
        const base = i * CROWD_FLOATS_PER_INSTANCE;
        data[base] = 1;
        data[base + 5] = 1;
        data[base + 10] = 1;
      }
    },
  );
}

/**
 * Allocate the `DataTexture` of the tints: for each instance its colour in one texel and its alternate colour in
 * the next (`8` floats). Everything starts white, which leaves the colours of the vertices as they are.
 */
export function createCrowdTintTexture(
  maxInstances: number,
  requestedTexWidth = DEFAULT_CROWD_TINT_TEX_WIDTH,
): CrowdTintBuffer {
  return createCrowdDataTexture(
    'GpuCrowdTintTexture',
    maxInstances,
    CROWD_TINT_TEXELS_PER_INSTANCE,
    requestedTexWidth,
    (data) => data.fill(1),
  );
}

/**
 * Ask for an upload of only the rows that hold the first `usedInstances` instances (all of them when omitted).
 * The rows that follow are left as they are on the GPU. Makes no garbage: the ranges belong to the buffer.
 */
export function markCrowdTextureRows(buffer: CrowdTransformBuffer, usedInstances = buffer.maxInstances): void {
  const { texture, texWidth, texHeight, rowRanges, texelsPerInstance } = buffer;
  const rows = Math.min(texHeight, Math.max(1, Math.ceil((Math.max(0, usedInstances) * texelsPerInstance) / texWidth)));
  const ranges = texture.updateRanges as CrowdRowRange[];
  ranges.length = 0;
  if (rows < texHeight) {
    for (let row = 0; row < rows; row++) {
      const range = rowRanges[row]!;
      range.start = row * texWidth * 4;
      range.count = texWidth * 4;
      ranges.push(range);
    }
  }
  texture.needsUpdate = true;
}

/**
 * Pack `count` 4×4 column-major affine matrices (either a flat `Float32Array`
 * like `InstancedMesh.instanceMatrix.array` or an array of `THREE.Matrix4`)
 * into `outData` as 3×4 row-major texel triplets (`12` floats per instance).
 *
 * Layout per instance `i`:
 *  - Texel `3i + 0`: `(m[0], m[4], m[8],  m[12])` — X row + tx
 *  - Texel `3i + 1`: `(m[1], m[5], m[9],  m[13])` — Y row + ty
 *  - Texel `3i + 2`: `(m[2], m[6], m[10], m[14])` — Z row + tz
 */
export function packCrowdInstanceTransforms(
  matrices: ArrayLike<number> | readonly THREE.Matrix4[],
  count: number,
  outData: Float32Array,
  instanceOffset = 0,
): number {
  const maxFit = Math.floor(outData.length / CROWD_FLOATS_PER_INSTANCE) - instanceOffset;
  const n = Math.max(0, Math.min(count, maxFit));
  if (n === 0) return 0;

  const isMatrixArray = Array.isArray(matrices) || (matrices.length > 0 && typeof (matrices as readonly THREE.Matrix4[])[0] === 'object');

  if (isMatrixArray) {
    const arr = matrices as readonly THREE.Matrix4[];
    for (let i = 0; i < n; i++) {
      const m = arr[i]!.elements;
      const o = (instanceOffset + i) * CROWD_FLOATS_PER_INSTANCE;
      outData[o] = m[0]!;
      outData[o + 1] = m[4]!;
      outData[o + 2] = m[8]!;
      outData[o + 3] = m[12]!;

      outData[o + 4] = m[1]!;
      outData[o + 5] = m[5]!;
      outData[o + 6] = m[9]!;
      outData[o + 7] = m[13]!;

      outData[o + 8] = m[2]!;
      outData[o + 9] = m[6]!;
      outData[o + 10] = m[10]!;
      outData[o + 11] = m[14]!;
    }
    return n;
  }

  const flat = matrices as ArrayLike<number>;
  const available = Math.floor(flat.length / 16);
  const actual = Math.min(n, available);

  for (let i = 0; i < actual; i++) {
    const mo = i * 16;
    const o = (instanceOffset + i) * CROWD_FLOATS_PER_INSTANCE;

    outData[o] = flat[mo]!;
    outData[o + 1] = flat[mo + 4]!;
    outData[o + 2] = flat[mo + 8]!;
    outData[o + 3] = flat[mo + 12]!;

    outData[o + 4] = flat[mo + 1]!;
    outData[o + 5] = flat[mo + 5]!;
    outData[o + 6] = flat[mo + 9]!;
    outData[o + 7] = flat[mo + 13]!;

    outData[o + 8] = flat[mo + 2]!;
    outData[o + 9] = flat[mo + 6]!;
    outData[o + 10] = flat[mo + 10]!;
    outData[o + 11] = flat[mo + 14]!;
  }

  return actual;
}

/**
 * Convenience helper: pack transforms into `buffer.data` and mark `buffer.texture.needsUpdate = true`.
 */
export function updateCrowdTransformTexture(
  buffer: CrowdTransformBuffer,
  matrices: ArrayLike<number> | readonly THREE.Matrix4[],
  count: number,
  instanceOffset = 0,
): number {
  const packed = packCrowdInstanceTransforms(matrices, count, buffer.data, instanceOffset);
  buffer.texture.needsUpdate = true;
  return packed;
}

/**
 * Patch a `THREE.MeshStandardMaterial` so vertices and normals are transformed
 * on the GPU from the packed `RGBA32F` `DataTexture` (`dataTex`, `texWidth`),
 * eliminating CPU per-vertex transforms for distant crowds (`FarBatch`).
 *
 * Chains cleanly onto any pre-existing `onBeforeCompile` and `customProgramCacheKey`
 * and stores uniform metadata on `mat.userData.tslCrowd` for WebGPU TSL bridging.
 */
export function applyGpuCrowdTransformPatch(
  mat: THREE.MeshStandardMaterial,
  dataTex: THREE.DataTexture,
  texWidth: number,
  options: GpuCrowdPatchOptions = {},
): GpuCrowdPatchHandle {
  const useInstanceId = options.useInstanceId ?? false;
  const attributeName = options.attributeName ?? 'aCrowdId';
  const linearNormals = options.normalMode === 'linear';
  const tint = options.tint;
  const tintAttributeName = tint?.attributeName ?? 'aCrowdTint';

  const uCrowdXformTex = { value: dataTex };
  const uCrowdTexWidth = { value: Math.max(3, Math.round(texWidth)) };
  const uCrowdEnabled = { value: (options.enabled ?? true) ? 1.0 : 0.0 };
  const uCrowdTintTex = { value: tint ? tint.texture : dataTex };
  const uCrowdTintWidth = { value: Math.max(2, Math.round(tint ? tint.texWidth : 2)) };

  const prevOnBeforeCompile = mat.onBeforeCompile;
  const prevCacheKey = typeof mat.customProgramCacheKey === 'function'
    ? mat.customProgramCacheKey.bind(mat)
    : (): string => '';

  const patchTag = `tb-crowd-vat:${useInstanceId ? 'inst' : attributeName}${linearNormals ? ':lin' : ''}${tint ? `:tint-${tintAttributeName}` : ''}`;
  mat.customProgramCacheKey = () => {
    const base = prevCacheKey();
    return base ? `${base}/${patchTag}` : patchTag;
  };

  const idDecl = useInstanceId ? '' : `attribute float ${attributeName};\n`;
  const idExpr = useInstanceId ? 'float( gl_InstanceID )' : attributeName;

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile && prevOnBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
      prevOnBeforeCompile.call(mat, shader, renderer);
    }

    shader.uniforms.uCrowdXformTex = uCrowdXformTex;
    shader.uniforms.uCrowdTexWidth = uCrowdTexWidth;
    shader.uniforms.uCrowdEnabled = uCrowdEnabled;

    if (tint) {
      shader.uniforms.uCrowdTintTex = uCrowdTintTex;
      shader.uniforms.uCrowdTintWidth = uCrowdTintWidth;
    }
    const tintDecl = tint
      ? `uniform highp sampler2D uCrowdTintTex;\nuniform float uCrowdTintWidth;\nattribute vec2 ${tintAttributeName};\n`
      : '';

    const commonHeader = /* glsl */ `#include <common>
uniform highp sampler2D uCrowdXformTex;
uniform float uCrowdTexWidth;
uniform float uCrowdEnabled;
${tintDecl}${idDecl}void tbFetchCrowdRows( float id, out vec4 r0, out vec4 r1, out vec4 r2 ) {
  int base = int( id + 0.5 ) * 3;
  int w = max( 1, int( uCrowdTexWidth + 0.5 ) );
  int i0 = base;
  int i1 = base + 1;
  int i2 = base + 2;
  r0 = texelFetch( uCrowdXformTex, ivec2( i0 % w, i0 / w ), 0 );
  r1 = texelFetch( uCrowdXformTex, ivec2( i1 % w, i1 / w ), 0 );
  r2 = texelFetch( uCrowdXformTex, ivec2( i2 % w, i2 / w ), 0 );
}`;

    shader.vertexShader = shader.vertexShader.replace('#include <common>', commonHeader);

    if (tint) {
      // Same numbers as the CPU bake of `FarBatch`: `base * ((1 + (tint - 1) * dye) * (1 - mask) + alt * mask)`.
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        /* glsl */ `#include <color_vertex>
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
if ( uCrowdEnabled > 0.5 ) {
  int tbTintBase = int( ${idExpr} + 0.5 ) * 2;
  int tbTintW = max( 1, int( uCrowdTintWidth + 0.5 ) );
  vec3 tbTintA = texelFetch( uCrowdTintTex, ivec2( tbTintBase % tbTintW, tbTintBase / tbTintW ), 0 ).rgb;
  vec3 tbTintB = texelFetch( uCrowdTintTex, ivec2( ( tbTintBase + 1 ) % tbTintW, ( tbTintBase + 1 ) / tbTintW ), 0 ).rgb;
  vColor.rgb *= ( vec3( 1.0 ) + ( tbTintA - vec3( 1.0 ) ) * ${tintAttributeName}.x ) * ( 1.0 - ${tintAttributeName}.y ) + tbTintB * ${tintAttributeName}.y;
}
#endif`,
      );
    }

    const hasBeginNormal = shader.vertexShader.includes('#include <beginnormal_vertex>');
    if (hasBeginNormal) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
vec4 tbCrowdR0 = vec4( 1.0, 0.0, 0.0, 0.0 );
vec4 tbCrowdR1 = vec4( 0.0, 1.0, 0.0, 0.0 );
vec4 tbCrowdR2 = vec4( 0.0, 0.0, 1.0, 0.0 );
if ( uCrowdEnabled > 0.5 ) {
  tbFetchCrowdRows( ${idExpr}, tbCrowdR0, tbCrowdR1, tbCrowdR2 );
${linearNormals
    ? `  vec3 tbN = vec3( dot( tbCrowdR0.xyz, objectNormal ), dot( tbCrowdR1.xyz, objectNormal ), dot( tbCrowdR2.xyz, objectNormal ) );`
    : `  vec3 tbC0 = cross( tbCrowdR1.xyz, tbCrowdR2.xyz );
  vec3 tbC1 = cross( tbCrowdR2.xyz, tbCrowdR0.xyz );
  vec3 tbC2 = cross( tbCrowdR0.xyz, tbCrowdR1.xyz );
  float tbDet = dot( tbCrowdR0.xyz, tbC0 );
  float tbSign = tbDet < 0.0 ? -1.0 : 1.0;
  vec3 tbN = vec3( dot( tbC0, objectNormal ), dot( tbC1, objectNormal ), dot( tbC2, objectNormal ) ) * tbSign;`}
  float tbNLen = length( tbN );
  if ( tbNLen > 0.0 ) objectNormal = tbN / tbNLen;
}`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
if ( uCrowdEnabled > 0.5 ) {
  vec4 tbP4 = vec4( transformed, 1.0 );
  transformed = vec3( dot( tbCrowdR0, tbP4 ), dot( tbCrowdR1, tbP4 ), dot( tbCrowdR2, tbP4 ) );
}`,
      );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
if ( uCrowdEnabled > 0.5 ) {
  vec4 tbCrowdR0;
  vec4 tbCrowdR1;
  vec4 tbCrowdR2;
  tbFetchCrowdRows( ${idExpr}, tbCrowdR0, tbCrowdR1, tbCrowdR2 );
  vec4 tbP4 = vec4( transformed, 1.0 );
  transformed = vec3( dot( tbCrowdR0, tbP4 ), dot( tbCrowdR1, tbP4 ), dot( tbCrowdR2, tbP4 ) );
}`,
      );
    }
  };

  mat.userData.tslCrowd = {
    uCrowdXformTex,
    uCrowdTexWidth,
    uCrowdEnabled,
    useInstanceId,
    attributeName,
    normalMode: linearNormals ? 'linear' : 'cofactor',
  };
  mat.needsUpdate = true;

  return {
    uCrowdXformTex,
    uCrowdTexWidth,
    uCrowdEnabled,
    setTexture(tex: THREE.DataTexture, nextWidth: number): void {
      uCrowdXformTex.value = tex;
      uCrowdTexWidth.value = Math.max(3, Math.round(nextWidth));
    },
    setTintTexture(tex: THREE.DataTexture, nextWidth: number): void {
      if (!tint) return;
      uCrowdTintTex.value = tex;
      uCrowdTintWidth.value = Math.max(2, Math.round(nextWidth));
    },
    setEnabled(enabled: boolean): void {
      uCrowdEnabled.value = enabled ? 1.0 : 0.0;
    },
  };
}

/**
 * Minimal subset of `three/tsl` node constructors required by `applyTslCrowdTransformPatch`.
 * Accepting `tsl` as a parameter keeps this module 100% free of static `three/tsl` imports
 * so WebGL2 startup bundle size and Node headless execution incur zero overhead.
 */
export interface TslCrowdNodeHelpers {
  readonly attribute: (name: string, type?: string) => unknown;
  readonly instanceIndex: unknown;
  readonly uniform: (value: unknown) => { value: unknown };
  readonly textureLoad: (tex: unknown, coord: unknown) => unknown;
  readonly positionLocal: unknown;
  readonly normalLocal: unknown;
  readonly int: (v: unknown) => unknown;
  readonly float: (v: unknown) => unknown;
  readonly ivec2: (x: unknown, y: unknown) => unknown;
  readonly vec3: (x: unknown, y?: unknown, z?: unknown) => unknown;
  readonly vec4: (x: unknown, y?: unknown, z?: unknown, w?: unknown) => unknown;
  readonly dot: (a: unknown, b: unknown) => unknown;
  readonly cross: (a: unknown, b: unknown) => unknown;
  readonly normalize: (v: unknown) => unknown;
  readonly select: (cond: unknown, a: unknown, b: unknown) => unknown;
}

export interface TslNodeMaterialLike extends THREE.Material {
  positionNode: unknown;
  normalNode: unknown;
}

/**
 * WebGPU TSL equivalent of `applyGpuCrowdTransformPatch` for `MeshStandardNodeMaterial`.
 * Uses `textureLoad` over the exact same `RGBA32F` `DataTexture` layout (`3` texels per person).
 */
export function applyTslCrowdTransformPatch(
  nodeMat: TslNodeMaterialLike,
  tsl: TslCrowdNodeHelpers,
  dataTex: THREE.DataTexture,
  texWidth: number,
  options: GpuCrowdPatchOptions = {},
): GpuCrowdPatchHandle {
  const useInstanceId = options.useInstanceId ?? false;
  const attributeName = options.attributeName ?? 'aCrowdId';

  const uCrowdXformTex = { value: dataTex };
  const uCrowdTexWidth = { value: Math.max(3, Math.round(texWidth)) };
  const uCrowdEnabled = { value: (options.enabled ?? true) ? 1.0 : 0.0 };

  const uWidthNode = tsl.uniform(uCrowdTexWidth.value);
  const uEnabledNode = tsl.uniform(uCrowdEnabled.value);

  type Expr = {
    readonly add: (v: unknown) => Expr;
    readonly mul: (v: unknown) => Expr;
    readonly mod: (v: unknown) => Expr;
    readonly div: (v: unknown) => Expr;
    readonly greaterThan: (v: unknown) => Expr;
    readonly lessThan: (v: unknown) => Expr;
    readonly xyz: unknown;
  };

  const idNode = (useInstanceId
    ? tsl.instanceIndex
    : tsl.int((tsl.attribute(attributeName, 'float') as Expr).add(0.5))) as Expr;
  const widthInt = tsl.int(uWidthNode) as Expr;
  const base = idNode.mul(3) as Expr;

  const fetchRow = (offset: number): Expr => {
    const idx = offset === 0 ? base : (base.add(offset) as Expr);
    return tsl.textureLoad(dataTex, tsl.ivec2(idx.mod(widthInt), idx.div(widthInt))) as Expr;
  };

  const r0 = fetchRow(0);
  const r1 = fetchRow(1);
  const r2 = fetchRow(2);

  const p4 = tsl.vec4(tsl.positionLocal, tsl.float(1));
  const xformedPos = tsl.vec3(tsl.dot(r0, p4), tsl.dot(r1, p4), tsl.dot(r2, p4));

  const c0 = tsl.cross(r1.xyz, r2.xyz);
  const c1 = tsl.cross(r2.xyz, r0.xyz);
  const c2 = tsl.cross(r0.xyz, r1.xyz);
  const det = tsl.dot(r0.xyz, c0) as Expr;
  const sign = tsl.select(det.lessThan(0), tsl.float(-1), tsl.float(1));
  // `'linear'` gives the same normals as the CPU path of `FarBatch`. Tints stay on the CPU path under WebGPU.
  const xformedNrm = options.normalMode === 'linear'
    ? tsl.normalize(tsl.vec3(tsl.dot(r0.xyz, tsl.normalLocal), tsl.dot(r1.xyz, tsl.normalLocal), tsl.dot(r2.xyz, tsl.normalLocal)))
    : tsl.normalize(
      (tsl.vec3(tsl.dot(c0, tsl.normalLocal), tsl.dot(c1, tsl.normalLocal), tsl.dot(c2, tsl.normalLocal)) as Expr).mul(sign),
    );

  const active = (uEnabledNode as unknown as Expr).greaterThan(0.5);
  nodeMat.positionNode = tsl.select(active, xformedPos, tsl.positionLocal);
  nodeMat.normalNode = tsl.select(active, xformedNrm, tsl.normalLocal);

  return {
    uCrowdXformTex,
    uCrowdTexWidth,
    uCrowdEnabled,
    setTexture(tex: THREE.DataTexture, nextWidth: number): void {
      uCrowdXformTex.value = tex;
      uCrowdTexWidth.value = Math.max(3, Math.round(nextWidth));
      uWidthNode.value = uCrowdTexWidth.value;
    },
    setTintTexture(): void {
      // No tints under TSL: a WebGPU crowd keeps the colours that the CPU baked into its vertices.
    },
    setEnabled(enabled: boolean): void {
      uCrowdEnabled.value = enabled ? 1.0 : 0.0;
      uEnabledNode.value = uCrowdEnabled.value;
    },
  };
}

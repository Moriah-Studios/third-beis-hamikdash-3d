/**
 * Static vs. moving far sun shadow cache (`three@0.188.0`, WebGL2).
 *
 * The far sun shadow map is drawn again every fourth frame while people walk
 * within 25 m of the camera (`VisibilitySet.update`), even when only they moved.
 * This cache keeps the depth of everything that stands still, and on such a
 * redraw it copies that depth into the shadow map with one
 * `gl.blitFramebuffer(..., DEPTH_BUFFER_BIT, NEAREST)` and draws only the
 * moving casters on top of it.
 *
 * The result is the same map, texel for texel, as a full draw: a depth map holds
 * the nearest of all casters whatever order they come in, the copy is exact
 * (same size, same `DEPTH_COMPONENT24` format, nearest filter), and the moving
 * casters go through three's own shadow pass (its depth materials, sides, alpha
 * test, skinning, instancing and frustum test). The cache is used only when the
 * static part is provably the same as when it was taken:
 *
 *  - the light: world position, target, orthographic box, zoom, map size, depth mode;
 *  - the caller's revision string (era, quality tier);
 *  - a 64-bit signature of every static caster that three would draw: id,
 *    world matrix, geometry, index and draw range (the compacted shadow batches),
 *    instance count and matrices, and material (id, version, side, alpha test).
 *
 * A caster is "moving" when it or a parent is a figure (`userData.worldBounds`),
 * a skinned or morphed mesh, a bone, a posed or animated part, or a BatchedMesh.
 * Anything else counts as static, so a static part that does move changes the
 * signature and rebuilds the cache: never a stale shadow.
 *
 * The hook sits *under* `VisibilitySet.bindShadowMap`'s wrapper, so it sees the
 * caster layers that the set has just switched on. Install it before the set
 * binds the same `WebGLShadowMap` (and again, before the set, after a context
 * restore, when three makes a new one).
 *
 * Every other case runs three's own draw unchanged: a deterministic capture, XR,
 * VSM, another light, a resize, a first map, or a light or crop that changed
 * since the last redraw. The cache is (re)built only once the light and the
 * static set have stayed the same for two redraws in a row, so a moving camera
 * pays no extra pass.
 *
 * Node-headless safe (never touches `WebGL2RenderingContext` or DOM at import time).
 */
import * as THREE from 'three';

/** Layer bit that marks moving casters during the split passes. Nothing else in the app uses it. */
export const MOVING_SHADOW_LAYER = 30;
const MOVING_BIT = 1 << MOVING_SHADOW_LAYER;

/** The parts of the light and its map that decide where every static caster lands in the map. */
export interface StaticShadowKey {
  lightX: number; lightY: number; lightZ: number;
  targetX: number; targetY: number; targetZ: number;
  left: number; right: number; top: number; bottom: number; near: number; far: number; zoom: number;
  mapWidth: number; mapHeight: number;
  reversedDepth: boolean;
  revision: string;
}

export function emptyStaticShadowKey(): StaticShadowKey {
  return {
    lightX: NaN, lightY: NaN, lightZ: NaN, targetX: NaN, targetY: NaN, targetZ: NaN,
    left: NaN, right: NaN, top: NaN, bottom: NaN, near: NaN, far: NaN, zoom: NaN,
    mapWidth: 0, mapHeight: 0, reversedDepth: false, revision: '',
  };
}

/** Fill `out` from the light as it is now. World matrices must be current. */
export function buildStaticShadowKey(
  light: THREE.DirectionalLight,
  revision: string,
  reversedDepth: boolean,
  out: StaticShadowKey = emptyStaticShadowKey(),
): StaticShadowKey {
  const l = light.matrixWorld.elements;
  const t = light.target.matrixWorld.elements;
  const cam = light.shadow.camera;
  out.lightX = l[12]!; out.lightY = l[13]!; out.lightZ = l[14]!;
  out.targetX = t[12]!; out.targetY = t[13]!; out.targetZ = t[14]!;
  out.left = cam.left; out.right = cam.right; out.top = cam.top; out.bottom = cam.bottom;
  out.near = cam.near; out.far = cam.far; out.zoom = cam.zoom;
  out.mapWidth = light.shadow.map?.width ?? 0;
  out.mapHeight = light.shadow.map?.height ?? 0;
  out.reversedDepth = reversedDepth;
  out.revision = revision;
  return out;
}

/** Exact comparison: any change at all moves texels, so no tolerance. */
export function staticShadowKeysEqual(a: StaticShadowKey, b: StaticShadowKey): boolean {
  return a.lightX === b.lightX && a.lightY === b.lightY && a.lightZ === b.lightZ
    && a.targetX === b.targetX && a.targetY === b.targetY && a.targetZ === b.targetZ
    && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom
    && a.near === b.near && a.far === b.far && a.zoom === b.zoom
    && a.mapWidth === b.mapWidth && a.mapHeight === b.mapHeight
    && a.reversedDepth === b.reversedDepth && a.revision === b.revision;
}

function copyKey(from: StaticShadowKey, to: StaticShadowKey): void {
  Object.assign(to, from);
}

// ---------------------------------------------------------------------------
// 64-bit signature of the static casters (two independent 32-bit lanes)
// ---------------------------------------------------------------------------

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
let laneA = 0;
let laneB = 0;

function hashReset(): void {
  laneA = 0x811c9dc5;
  laneB = 0x9747b28c;
}

function hashInt(v: number): void {
  laneA = Math.imul(laneA ^ v, 0x01000193);
  laneB = Math.imul(laneB ^ v, 0x5bd1e995);
  laneB ^= laneB >>> 13;
}

/** Hash the float32 bits: three uploads matrices as float32, so a smaller change draws nothing different. */
function hashFloat(v: number): void {
  f32[0] = v;
  hashInt(u32[0]!);
}

interface VersionedAttribute { version?: number; data?: { version?: number }; count?: number }

function attributeVersion(attribute: VersionedAttribute | null | undefined): number {
  if (!attribute) return -1;
  return attribute.version ?? attribute.data?.version ?? -2;
}

function hashTexture(texture: THREE.Texture | null | undefined): void {
  hashInt(texture ? texture.id : -1);
  hashInt(texture ? texture.version : -1);
}

/** Everything of a material that three's depth material copies for the shadow pass (`getDepthMaterial`, r188). */
function hashMaterial(material: THREE.Material | null | undefined): void {
  if (!material) { hashInt(-1); return; }
  hashInt(material.id);
  hashInt(material.version);
  hashInt(material.side);
  hashInt(material.shadowSide ?? -1);
  hashFloat(material.alphaTest);
  const m = material as THREE.Material & {
    wireframe?: boolean;
    map?: THREE.Texture | null;
    alphaMap?: THREE.Texture | null;
    displacementMap?: THREE.Texture | null;
    displacementScale?: number;
    displacementBias?: number;
  };
  hashInt((material.visible ? 1 : 0) | (material.alphaToCoverage ? 2 : 0) | (m.wireframe ? 4 : 0) | (material.clipShadows ? 8 : 0));
  hashTexture(m.map);
  hashTexture(m.alphaMap);
  hashTexture(m.displacementMap);
  hashFloat(m.displacementScale ?? 0);
  hashFloat(m.displacementBias ?? 0);
  // Keilim Studio cuts its vessels with planes that also cut their shadows.
  const planes = material.clipShadows ? material.clippingPlanes : null;
  if (planes) {
    hashInt(planes.length);
    for (let i = 0; i < planes.length; i++) {
      const { normal, constant } = planes[i]!;
      hashFloat(normal.x);
      hashFloat(normal.y);
      hashFloat(normal.z);
      hashFloat(constant);
    }
  }
}

function hashCaster(object: THREE.Object3D): void {
  hashInt(object.id);
  const e = object.matrixWorld.elements;
  for (let i = 0; i < 16; i++) hashFloat(e[i]!);
  hashInt(object.frustumCulled ? 1 : 0);
  const geometry = (object as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  if (geometry) {
    hashInt(geometry.id);
    const index = geometry.index as VersionedAttribute | null;
    hashInt(attributeVersion(index));
    hashInt(index?.count ?? -1);
    hashFloat(geometry.drawRange.start);
    hashFloat(geometry.drawRange.count);
    hashInt(attributeVersion(geometry.attributes.position as VersionedAttribute | undefined));
    hashInt(geometry.groups.length);
  }
  const instanced = object as THREE.InstancedMesh;
  if (instanced.isInstancedMesh) {
    hashInt(instanced.count);
    hashInt(instanced.instanceMatrix.version);
  }
  const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
  if (Array.isArray(material)) for (let i = 0; i < material.length; i++) hashMaterial(material[i]);
  else hashMaterial(material);
}

/** A part that may change from one redraw to the next without anything else changing. */
function isMovingNode(object: THREE.Object3D): boolean {
  const data = object.userData as { worldBounds?: unknown; poseSource?: unknown };
  const mesh = object as THREE.SkinnedMesh & THREE.BatchedMesh;
  return data.worldBounds !== undefined
    || data.poseSource !== undefined
    || mesh.isSkinnedMesh === true
    || (object as THREE.Bone).isBone === true
    || mesh.isBatchedMesh === true
    || (mesh.morphTargetInfluences !== undefined && mesh.morphTargetInfluences.length > 0)
    || object.animations.length > 0;
}

// ---------------------------------------------------------------------------
// Depth copy
// ---------------------------------------------------------------------------

interface InternalRenderTargetProps {
  __webglFramebuffer?: WebGLFramebuffer | WebGLFramebuffer[] | null;
}

function framebufferOf(renderer: THREE.WebGLRenderer, target: THREE.RenderTarget): WebGLFramebuffer | null {
  const fbo = (renderer.properties.get(target) as InternalRenderTargetProps | undefined)?.__webglFramebuffer;
  if (!fbo) return null;
  return Array.isArray(fbo) ? fbo[0] ?? null : fbo;
}

/**
 * Copy the depth of `src` into `dst` (same size) with `gl.blitFramebuffer`. Leaves the renderer bound to its
 * current target again. Returns false when either framebuffer does not exist yet or the sizes differ.
 */
export function blitDepthFramebuffer(
  renderer: THREE.WebGLRenderer,
  src: THREE.RenderTarget,
  dst: THREE.RenderTarget,
): boolean {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (typeof gl.blitFramebuffer !== 'function') return false;
  if (src.width !== dst.width || src.height !== dst.height || src.width <= 0 || src.height <= 0) return false;
  const srcFbo = framebufferOf(renderer, src);
  const dstFbo = framebufferOf(renderer, dst);
  if (!srcFbo || !dstFbo) return false;
  const current = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace();
  const mip = renderer.getActiveMipmapLevel();
  const { state } = renderer;
  // A blit is clipped by the scissor test and, on some drivers, held back by the depth write mask.
  state.setScissorTest(false);
  state.buffers.depth.setMask(true);
  state.bindFramebuffer(gl.READ_FRAMEBUFFER, srcFbo);
  state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstFbo);
  gl.blitFramebuffer(0, 0, src.width, src.height, 0, 0, dst.width, dst.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  // Rebind the target three believes is bound, with its own viewport and scissor.
  renderer.setRenderTarget(current, face, mip);
  return true;
}

// ---------------------------------------------------------------------------
// The cache
// ---------------------------------------------------------------------------

export interface StaticShadowCacheContext {
  /** The scene whose own shadow pass the cache serves. */
  readonly scene: THREE.Scene;
  /** The only light the cache serves: the far sun. */
  readonly light: THREE.DirectionalLight;
  /** False when this redraw must be three's own: deterministic capture, XR, a paused or lost context. */
  usable(): boolean;
  /** State the signature cannot see. Changing it rebuilds the cache. */
  revision(): string;
}

export type StaticShadowResultMode = 'full' | 'static_rebuild' | 'cached_blit';

export interface StaticShadowStats {
  /** What the last redraw did. */
  readonly mode: StaticShadowResultMode;
  /** Redraws that copied the cached static depth and drew only the moving casters. */
  readonly cachedBlits: number;
  /** Redraws that drew the static casters into the cache, then the moving casters. */
  readonly staticRebuilds: number;
  /** Redraws left to three's own full draw. */
  readonly fullDraws: number;
  /** Moving casters in the last redraw that scanned the scene. */
  readonly movingCasters: number;
  /** Side of the cached depth map, 0 when none is held. */
  readonly mapSize: number;
  /** True once a depth copy failed: the cache then stays off for the rest of the context. */
  readonly disabled: boolean;
}

type ShadowRender = THREE.WebGLShadowMap['render'];

const noClear = (): void => {};

export class StaticShadowCache {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly hooked = new WeakSet<object>();
  private target: THREE.WebGLRenderTarget | null = null;
  /** The copy into a new cache target has been checked once with `gl.getError`. */
  private verified = false;
  private queueEnd: WebGLSync | null = null;
  private broken = false;
  private disposed = false;

  private readonly key = emptyStaticShadowKey();
  private readonly lastKey = emptyStaticShadowKey();
  private readonly cachedKey = emptyStaticShadowKey();
  private lastKeyValid = false;
  private lastSigA = 0;
  private lastSigB = 0;
  private lastSigValid = false;
  private cachedSigA = 0;
  private cachedSigB = 0;
  private cacheValid = false;

  private readonly moving: THREE.Object3D[] = [];
  private readonly movingMasks: number[] = [];
  private readonly movingRoots = new Set<THREE.Object3D>();
  private readonly hidden: THREE.Object3D[] = [];

  private mode: StaticShadowResultMode = 'full';
  private cachedBlits = 0;
  private staticRebuilds = 0;
  private fullDraws = 0;

  constructor(private readonly context: StaticShadowCacheContext) {}

  /**
   * Hook `renderer.shadowMap.render`. Call it before `VisibilitySet` binds the same shadow map, so that the set's
   * caster layers are on when the hook runs. Installing twice on one shadow map does nothing.
   */
  install(renderer: THREE.WebGLRenderer): void {
    if (this.disposed) return;
    if (this.renderer !== renderer) this.release();
    this.renderer = renderer;
    const shadowMap = renderer.shadowMap as THREE.WebGLShadowMap | undefined;
    if (!shadowMap || typeof shadowMap.render !== 'function' || this.hooked.has(shadowMap)) return;
    this.hooked.add(shadowMap);
    const raw: ShadowRender = shadowMap.render;
    shadowMap.render = (lights, scene, camera) => this.draw(raw, shadowMap, lights, scene, camera);
  }

  /** Forget the cached depth. The next stable redraw takes it again. */
  invalidate(): void {
    this.cacheValid = false;
    this.lastKeyValid = false;
    this.lastSigValid = false;
  }

  /** Free the GPU copy (hidden tab, lost context). The hook stays and takes a new copy when it can. */
  release(): void {
    this.invalidate();
    // A new context, or a new renderer, gets another chance at the copy.
    this.broken = false;
    this.freeTarget();
  }

  private freeQueueEnd(): void {
    if (this.queueEnd) (this.renderer!.getContext() as WebGL2RenderingContext).deleteSync(this.queueEnd);
    this.queueEnd = null;
  }

  private freeTarget(): void {
    this.verified = false;
    this.freeQueueEnd();
    if (!this.target) return;
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.target = null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.release();
    this.disposed = true;
    this.moving.length = 0;
    this.movingMasks.length = 0;
    this.movingRoots.clear();
  }

  getStats(): StaticShadowStats {
    return {
      mode: this.mode,
      cachedBlits: this.cachedBlits,
      staticRebuilds: this.staticRebuilds,
      fullDraws: this.fullDraws,
      movingCasters: this.moving.length,
      mapSize: this.target?.width ?? 0,
      disabled: this.broken,
    };
  }

  private draw(raw: ShadowRender, shadowMap: THREE.WebGLShadowMap, lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void {
    const { renderer, context } = this;
    const { light } = context;
    const shadow = light.shadow;
    const map = shadow.map as THREE.WebGLRenderTarget | null;
    if (
      this.disposed || this.broken || !renderer
      || !shadowMap.enabled || (!shadowMap.autoUpdate && !shadowMap.needsUpdate)
      || shadowMap.type === THREE.VSMShadowMap
      || scene !== context.scene || lights.length !== 1 || lights[0] !== light
      || (!shadow.autoUpdate && !shadow.needsUpdate)
      || !map || (map as THREE.RenderTarget & { isWebGLCubeRenderTarget?: boolean }).isWebGLCubeRenderTarget === true
      || map.width !== shadow.mapSize.x || map.height !== shadow.mapSize.y
      || !context.usable()
    ) {
      this.lastKeyValid = false;
      this.full(raw, shadowMap, lights, scene, camera);
      return;
    }

    const key = buildStaticShadowKey(light, context.revision(), renderer.state.buffers.depth.getReversed(), this.key);
    if (!this.lastKeyValid || !staticShadowKeysEqual(key, this.lastKey)) {
      // The light or its crop just changed. Wait for it to settle before paying for a split draw.
      copyKey(key, this.lastKey);
      this.lastKeyValid = true;
      this.lastSigValid = false;
      this.full(raw, shadowMap, lights, scene, camera);
      return;
    }

    // Three tests these layers in its own shadow pass (WebGLShadowMap, r188).
    const layers = (shadow.camera.layers.mask & 0xfffffffe) !== 0 ? shadow.camera.layers : camera.layers;
    this.scan(scene, layers);
    // Local planes cut shadows only while the renderer has local clipping on.
    hashInt(renderer.localClippingEnabled ? 1 : 0);
    const sigA = laneA;
    const sigB = laneB;

    if (this.cacheValid && this.target && sigA === this.cachedSigA && sigB === this.cachedSigB
      && staticShadowKeysEqual(key, this.cachedKey)) {
      if (blitDepthFramebuffer(renderer, this.target, map)) {
        this.drawMoving(raw, shadowMap, lights, scene, camera);
        this.cachedBlits++;
        this.mode = 'cached_blit';
        return;
      }
      this.cacheValid = false;
      this.full(raw, shadowMap, lights, scene, camera);
      return;
    }

    if (!this.lastSigValid || sigA !== this.lastSigA || sigB !== this.lastSigB) {
      // The static set changed in this redraw (detail levels, a shittah, a gate). Take the cache once it holds still.
      this.lastSigA = sigA;
      this.lastSigB = sigB;
      this.lastSigValid = true;
      this.full(raw, shadowMap, lights, scene, camera);
      return;
    }

    // Static casters into the live map, copy them aside, then the moving casters on top: a full map either way.
    this.drawStatic(raw, shadowMap, lights, scene, camera);
    if (this.storeStatic(renderer, map)) {
      copyKey(key, this.cachedKey);
      this.cachedSigA = sigA;
      this.cachedSigB = sigB;
      this.cacheValid = true;
      this.staticRebuilds++;
      this.mode = 'static_rebuild';
    } else {
      this.cacheValid = false;
      this.fullDraws++;
      this.mode = 'full';
    }
    this.drawMoving(raw, shadowMap, lights, scene, camera);
  }

  private full(raw: ShadowRender, shadowMap: THREE.WebGLShadowMap, lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void {
    this.fullDraws++;
    this.mode = 'full';
    raw.call(shadowMap, lights, scene, camera);
  }

  /** Collect the moving casters and leave the static signature in `laneA`/`laneB`. Mirrors three's `renderObject`. */
  private scan(scene: THREE.Object3D, layers: THREE.Layers): void {
    this.moving.length = 0;
    this.movingRoots.clear();
    hashReset();
    if (!scene.visible) return;
    if (this.caster(scene, layers)) hashCaster(scene);
    const { children } = scene;
    for (let i = 0; i < children.length; i++) this.visit(children[i]!, layers, false, children[i]!);
  }

  private visit(object: THREE.Object3D, layers: THREE.Layers, movingParent: boolean, top: THREE.Object3D): void {
    if (!object.visible) return;
    const moving = movingParent || isMovingNode(object);
    if (this.caster(object, layers)) {
      if (moving) {
        this.moving.push(object);
        this.movingRoots.add(top);
      } else hashCaster(object);
    }
    const { children } = object;
    for (let i = 0; i < children.length; i++) this.visit(children[i]!, layers, moving, top);
  }

  private caster(object: THREE.Object3D, layers: THREE.Layers): boolean {
    const o = object as THREE.Mesh & THREE.Line & THREE.Points;
    return object.castShadow && (o.isMesh === true || o.isLine === true || o.isPoints === true) && object.layers.test(layers);
  }

  /** Three's pass with the moving casters moved to a layer that it does not test. */
  private drawStatic(raw: ShadowRender, shadowMap: THREE.WebGLShadowMap, lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void {
    const { moving, movingMasks } = this;
    movingMasks.length = moving.length;
    for (let i = 0; i < moving.length; i++) {
      movingMasks[i] = moving[i]!.layers.mask;
      moving[i]!.layers.mask = MOVING_BIT;
    }
    try {
      shadowMap.needsUpdate = true;
      raw.call(shadowMap, lights, scene, camera);
    } finally {
      for (let i = 0; i < moving.length; i++) moving[i]!.layers.mask = movingMasks[i]!;
    }
  }

  /**
   * Three's pass over the depth already in the map: no clear, only the moving casters (the shadow camera tests
   * their layer alone), and the parts of the scene without any moving caster switched off for the walk.
   */
  private drawMoving(raw: ShadowRender, shadowMap: THREE.WebGLShadowMap, lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void {
    const renderer = this.renderer!;
    const shadowLayers = this.context.light.shadow.camera.layers;
    const { moving, movingMasks, movingRoots, hidden } = this;
    const prevShadowMask = shadowLayers.mask;
    const clear = renderer.clear;
    hidden.length = 0;
    movingMasks.length = moving.length;
    for (let i = 0; i < moving.length; i++) {
      movingMasks[i] = moving[i]!.layers.mask;
      moving[i]!.layers.mask = MOVING_BIT;
    }
    const { children } = scene;
    for (let i = 0; i < children.length; i++) {
      const child = children[i]!;
      if (child.visible && !movingRoots.has(child)) {
        child.visible = false;
        hidden.push(child);
      }
    }
    try {
      shadowLayers.mask = MOVING_BIT;
      renderer.clear = noClear;
      shadowMap.needsUpdate = true;
      raw.call(shadowMap, lights, scene, camera);
    } finally {
      renderer.clear = clear;
      shadowLayers.mask = prevShadowMask;
      for (let i = 0; i < hidden.length; i++) hidden[i]!.visible = true;
      hidden.length = 0;
      for (let i = 0; i < moving.length; i++) moving[i]!.layers.mask = movingMasks[i]!;
    }
  }

  /**
   * Whether the GPU has done all that it had to do when this was first asked. `gl.getError` waits for that, and right after
   * the start there are shaders to link, so the one check of the copy waits for it between the frames.
   */
  private queueIsEmpty(gl: WebGL2RenderingContext): boolean {
    // A lost context gives a fence too, but nobody passes it.
    if (gl.isContextLost?.()) return false;
    if (this.queueEnd) return gl.getSyncParameter(this.queueEnd, gl.SYNC_STATUS) === gl.SIGNALED;
    this.queueEnd = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? null;
    if (!this.queueEnd) return true;
    gl.flush();
    return false;
  }

  /** Copy the static depth now in `map` into the cache target (made to match on first use). */
  private storeStatic(renderer: THREE.WebGLRenderer, map: THREE.WebGLRenderTarget): boolean {
    const target = this.ensureTarget(renderer, map.width, map.height);
    if (!target) return false;
    const gl = renderer.getContext();
    const check = !this.verified;
    if (check) {
      if (!this.queueIsEmpty(gl as WebGL2RenderingContext)) return false;
      // Drop errors raised elsewhere, so that the test below sees only the copy.
      for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++);
    }
    if (!blitDepthFramebuffer(renderer, map, target)) return false;
    if (check) {
      if (gl.getError() !== gl.NO_ERROR) {
        // The two depth formats differ on this driver. Leave the shadows to three for this context.
        this.invalidate();
        this.freeTarget();
        this.broken = true;
        return false;
      }
      this.verified = true;
      this.freeQueueEnd();
    }
    return true;
  }

  private ensureTarget(renderer: THREE.WebGLRenderer, width: number, height: number): THREE.WebGLRenderTarget | null {
    if (this.target && this.target.width === width && this.target.height === height) return this.target;
    this.freeTarget();
    // The same depth texture three makes for a PCF sun map (UnsignedIntType → DEPTH_COMPONENT24), so the formats
    // match for the copy. Only the depth is used. r188 render targets always carry a colour texture: keep it R8.
    const depth = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    depth.name = 'StaticShadowCache.depth';
    depth.format = THREE.DepthFormat;
    depth.minFilter = THREE.NearestFilter;
    depth.magFilter = THREE.NearestFilter;
    depth.generateMipmaps = false;
    const target = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RedFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depth,
    });
    target.texture.name = 'StaticShadowCache.unused';
    // Make the framebuffer now, then give the renderer back its own target.
    const current = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const mip = renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(target);
    renderer.setRenderTarget(current, face, mip);
    if (!framebufferOf(renderer, target)) {
      depth.dispose();
      target.dispose();
      return null;
    }
    this.target = target;
    return target;
  }
}

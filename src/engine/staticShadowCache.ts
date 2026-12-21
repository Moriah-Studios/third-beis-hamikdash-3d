/**
 * Static vs. Dynamic Far Shadow Depth-Blit Cache (`three@0.188.0`, WebGL2).
 *
 * Splits the far directional sun shadow pass into:
 *  1. **Static Architectural Pass**: cached in a matching `WebGLRenderTarget`
 *     depth buffer (`1024²–4096²`) and rebuilt ONLY when
 *     `(lightDir, orthoBounds, casterVersion, amahScale, era, mapSize)` changes.
 *  2. **Dynamic Mover Pass** (Kohanim / pilgrims at 5–15 Hz): executes a fast
 *     GPU `gl.blitFramebuffer(..., gl.DEPTH_BUFFER_BIT, gl.NEAREST)` from the
 *     cached static depth FBO into the live directional light shadow map FBO,
 *     then renders ONLY dynamic mover casters on top with `autoClear = false`.
 *
 * Gracefully falls back to a full `renderer.shadowMap.render` whenever WebGL2
 * FBO handles are unavailable, `VSMShadowMap` is active, or `exact` capture mode
 * requests a deterministic full redraw.
 *
 * Node-headless safe (never touches `WebGL2RenderingContext` or DOM at import time).
 */
import * as THREE from 'three';

export interface StaticShadowKey {
  readonly lightDirX: number;
  readonly lightDirY: number;
  readonly lightDirZ: number;
  readonly orthoLeft: number;
  readonly orthoRight: number;
  readonly orthoTop: number;
  readonly orthoBottom: number;
  readonly orthoNear: number;
  readonly orthoFar: number;
  readonly casterVersion: number;
  readonly amahScale: number;
  readonly era: string;
  readonly mapSize: number;
}

export type ShadowPassMode = 'static_only' | 'dynamic_only' | 'all';

export interface StaticShadowUpdateParams {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly light: THREE.DirectionalLight;
  readonly key: StaticShadowKey;
  /** Deterministic capture mode forces a full redraw without using cached depth. */
  readonly exact?: boolean;
  /** Whether dynamic movers changed and need to be drawn onto the cached static depth. */
  readonly dynamicDirty?: boolean;
  /**
   * Callback that configures scene visibility/layers for `'static_only'`,
   * `'dynamic_only'`, or `'all'` and optionally returns a restore function.
   */
  readonly preparePass?: (mode: ShadowPassMode) => (() => void) | void;
  /**
   * Optional explicit list of dynamic mover objects when `preparePass` is not supplied.
   */
  readonly dynamicCasters?: readonly THREE.Object3D[];
}

export type StaticShadowResultMode =
  | 'skipped'
  | 'static_rebuild'
  | 'dynamic_blit'
  | 'full_fallback';

export interface StaticShadowStats {
  readonly mode: StaticShadowResultMode;
  readonly staticHits: number;
  readonly staticRebuilds: number;
  readonly dynamicBlits: number;
  readonly fallbacks: number;
  readonly mapSize: number;
}

interface InternalRenderTargetProps {
  __webglFramebuffer?: WebGLFramebuffer | WebGLFramebuffer[] | null;
}

interface InternalWebGLState {
  bindFramebuffer?: (target: number, framebuffer: WebGLFramebuffer | null) => boolean;
}

const KEY_EPS = 1e-5;
const _tmpDir = new THREE.Vector3();
const _tmpTargetPos = new THREE.Vector3();
const _prevViewport = new THREE.Vector4();

/**
 * Construct a `StaticShadowKey` from a `DirectionalLight` and current scene parameters.
 */
export function buildStaticShadowKey(
  light: THREE.DirectionalLight,
  casterVersion: number,
  amahScale: number,
  era: string,
): StaticShadowKey {
  light.getWorldPosition(_tmpDir);
  light.target.getWorldPosition(_tmpTargetPos);
  _tmpDir.sub(_tmpTargetPos);
  if (_tmpDir.lengthSq() > 1e-12) _tmpDir.normalize();
  else _tmpDir.set(0, 1, 0);

  const cam = light.shadow.camera;
  const mapSize = Math.max(1, Math.round(light.shadow.mapSize.x));

  return {
    lightDirX: _tmpDir.x,
    lightDirY: _tmpDir.y,
    lightDirZ: _tmpDir.z,
    orthoLeft: cam.left,
    orthoRight: cam.right,
    orthoTop: cam.top,
    orthoBottom: cam.bottom,
    orthoNear: cam.near,
    orthoFar: cam.far,
    casterVersion,
    amahScale,
    era,
    mapSize,
  };
}

export function staticShadowKeysEqual(a: StaticShadowKey | null, b: StaticShadowKey): boolean {
  if (!a) return false;
  return (
    a.casterVersion === b.casterVersion &&
    a.era === b.era &&
    a.mapSize === b.mapSize &&
    Math.abs(a.amahScale - b.amahScale) <= KEY_EPS &&
    Math.abs(a.lightDirX - b.lightDirX) <= KEY_EPS &&
    Math.abs(a.lightDirY - b.lightDirY) <= KEY_EPS &&
    Math.abs(a.lightDirZ - b.lightDirZ) <= KEY_EPS &&
    Math.abs(a.orthoLeft - b.orthoLeft) <= KEY_EPS &&
    Math.abs(a.orthoRight - b.orthoRight) <= KEY_EPS &&
    Math.abs(a.orthoTop - b.orthoTop) <= KEY_EPS &&
    Math.abs(a.orthoBottom - b.orthoBottom) <= KEY_EPS &&
    Math.abs(a.orthoNear - b.orthoNear) <= KEY_EPS &&
    Math.abs(a.orthoFar - b.orthoFar) <= KEY_EPS
  );
}

function getFramebufferHandle(
  renderer: THREE.WebGLRenderer,
  target: THREE.RenderTarget | null | undefined,
): WebGLFramebuffer | null {
  if (!target) return null;
  const props = renderer.properties.get(target) as InternalRenderTargetProps | undefined;
  const fbo = props?.__webglFramebuffer;
  if (!fbo) return null;
  if (Array.isArray(fbo)) return fbo[0] ?? null;
  return fbo;
}

function isWebGL2Context(gl: WebGLRenderingContext | WebGL2RenderingContext): gl is WebGL2RenderingContext {
  return typeof (gl as WebGL2RenderingContext).blitFramebuffer === 'function' &&
    typeof (gl as WebGL2RenderingContext).READ_FRAMEBUFFER === 'number' &&
    typeof (gl as WebGL2RenderingContext).DRAW_FRAMEBUFFER === 'number';
}

/**
 * Copy the depth attachment from `srcTarget` into `dstTarget` using WebGL2
 * `gl.blitFramebuffer(..., gl.DEPTH_BUFFER_BIT, gl.NEAREST)`.
 * Returns `false` if WebGL2 or either FBO handle is not ready yet.
 */
export function blitDepthFramebuffer(
  renderer: THREE.WebGLRenderer,
  srcTarget: THREE.RenderTarget,
  dstTarget: THREE.RenderTarget,
): boolean {
  if (!renderer.capabilities.isWebGL2) return false;
  const gl = renderer.getContext();
  if (!isWebGL2Context(gl)) return false;

  const srcFbo = getFramebufferHandle(renderer, srcTarget);
  const dstFbo = getFramebufferHandle(renderer, dstTarget);
  if (!srcFbo || !dstFbo) return false;

  const w = Math.min(srcTarget.width, dstTarget.width);
  const h = Math.min(srcTarget.height, dstTarget.height);
  if (w <= 0 || h <= 0) return false;

  const prevScissor = renderer.getScissorTest();
  if (prevScissor) renderer.setScissorTest(false);

  const state = renderer.state as unknown as InternalWebGLState;
  const bindFb = (target: number, fbo: WebGLFramebuffer | null): void => {
    if (typeof state.bindFramebuffer === 'function') state.bindFramebuffer(target, fbo);
    else gl.bindFramebuffer(target, fbo);
  };

  bindFb(gl.READ_FRAMEBUFFER, srcFbo);
  bindFb(gl.DRAW_FRAMEBUFFER, dstFbo);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  bindFb(gl.READ_FRAMEBUFFER, null);
  bindFb(gl.DRAW_FRAMEBUFFER, null);

  if (prevScissor) renderer.setScissorTest(true);
  return true;
}

/**
 * Static vs. Dynamic far directional shadow depth cache.
 */
export class StaticShadowCache {
  private staticTarget: THREE.WebGLRenderTarget | null = null;
  private depthMaterial: THREE.MeshDepthMaterial | null = null;
  private lastKey: StaticShadowKey | null = null;
  private hasValidCache = false;
  private disposed = false;

  private staticHits = 0;
  private staticRebuilds = 0;
  private dynamicBlits = 0;
  private fallbacks = 0;

  get isValid(): boolean {
    return this.hasValidCache && this.staticTarget !== null;
  }

  get cachedTarget(): THREE.WebGLRenderTarget | null {
    return this.staticTarget;
  }

  isStaticDirty(key: StaticShadowKey): boolean {
    return !this.hasValidCache || !staticShadowKeysEqual(this.lastKey, key);
  }

  invalidate(): void {
    this.hasValidCache = false;
    this.lastKey = null;
  }

  private ensureTarget(size: number): THREE.WebGLRenderTarget {
    const clamped = Math.max(64, Math.round(size));
    if (
      this.staticTarget &&
      this.staticTarget.width === clamped &&
      this.staticTarget.height === clamped &&
      this.staticTarget.depthTexture
    ) {
      return this.staticTarget;
    }

    this.disposeTargets();

    const target = new THREE.WebGLRenderTarget(clamped, clamped, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
    });
    target.texture.name = 'StaticShadowCache.colorDummy';

    const depthTex = new THREE.DepthTexture(clamped, clamped, THREE.UnsignedIntType);
    depthTex.name = 'StaticShadowCache.depth';
    depthTex.format = THREE.DepthFormat;
    depthTex.compareFunction = null;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;
    target.depthTexture = depthTex;

    this.staticTarget = target;
    this.hasValidCache = false;
    return target;
  }

  private getDepthMaterial(): THREE.MeshDepthMaterial {
    if (!this.depthMaterial) {
      this.depthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.BasicDepthPacking,
        side: THREE.BackSide,
      });
    }
    return this.depthMaterial;
  }

  private renderDynamicOverlay(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    light: THREE.DirectionalLight,
    preparePass?: StaticShadowUpdateParams['preparePass'],
    dynamicCasters?: readonly THREE.Object3D[],
  ): boolean {
    const shadowMap = light.shadow.map;
    if (!shadowMap) return false;

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    const prevShadowEnabled = renderer.shadowMap.enabled;
    const prevOverride = scene.overrideMaterial;
    const prevScissor = renderer.getScissorTest();
    renderer.getViewport(_prevViewport);

    if (!preparePass && dynamicCasters && dynamicCasters.length === 0) {
      return true;
    }

    let restorePass: (() => void) | void = undefined;
    const hiddenStatic: THREE.Object3D[] = [];

    if (preparePass) {
      restorePass = preparePass('dynamic_only');
    } else if (dynamicCasters) {
      const keepSet = new Set<THREE.Object3D>();
      for (const obj of dynamicCasters) {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          keepSet.add(cur);
          cur = cur.parent;
        }
        obj.traverse((child) => keepSet.add(child));
      }
      for (const child of scene.children) {
        if (child.visible && !keepSet.has(child)) {
          child.visible = false;
          hiddenStatic.push(child);
        }
      }
    } else {
      return false;
    }

    const depthMat = this.getDepthMaterial();
    light.shadow.updateMatrices(light);

    try {
      renderer.shadowMap.enabled = false;
      renderer.autoClear = false;
      if (prevScissor) renderer.setScissorTest(false);
      renderer.setRenderTarget(shadowMap as THREE.WebGLRenderTarget);
      renderer.setViewport(0, 0, shadowMap.width, shadowMap.height);
      scene.overrideMaterial = depthMat;
      renderer.render(scene, light.shadow.camera);
      return true;
    } finally {
      scene.overrideMaterial = prevOverride;
      renderer.shadowMap.enabled = prevShadowEnabled;
      renderer.autoClear = prevAutoClear;
      if (prevScissor) renderer.setScissorTest(true);
      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(_prevViewport);
      for (const obj of hiddenStatic) obj.visible = true;
      restorePass?.();
    }
  }

  private renderFullShadowMap(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    light: THREE.DirectionalLight,
    preparePass?: StaticShadowUpdateParams['preparePass'],
  ): void {
    const prevAuto = renderer.shadowMap.autoUpdate;
    const prevNeeds = renderer.shadowMap.needsUpdate;
    const restorePass = preparePass ? preparePass('all') : undefined;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.shadowMap.render([light], scene, camera);
    } finally {
      renderer.shadowMap.autoUpdate = prevAuto;
      renderer.shadowMap.needsUpdate = prevNeeds;
      restorePass?.();
    }
  }

  /**
   * Update `light.shadow.map` using the static depth cache when valid, or rebuild
   * the static cache when `(lightDir, orthoBounds, casterVersion, amahScale, era)` changes.
   */
  update(params: StaticShadowUpdateParams): StaticShadowStats {
    if (this.disposed) {
      throw new Error('StaticShadowCache has been disposed');
    }

    const { renderer, scene, camera, light, key, exact = false, dynamicDirty = true, preparePass, dynamicCasters } = params;
    const canBlit =
      !exact &&
      renderer.shadowMap.enabled &&
      renderer.shadowMap.type !== THREE.VSMShadowMap &&
      renderer.capabilities.isWebGL2;

    if (!canBlit) {
      this.hasValidCache = false;
      this.lastKey = null;
      this.renderFullShadowMap(renderer, scene, camera, light, preparePass);
      this.fallbacks++;
      return this.stats('full_fallback', key.mapSize);
    }

    const staticDirty = this.isStaticDirty(key);

    if (!staticDirty && !dynamicDirty) {
      this.staticHits++;
      return this.stats('skipped', key.mapSize);
    }

    if (!staticDirty && dynamicDirty) {
      const shadowMap = light.shadow.map;
      const target = this.staticTarget;
      if (target && shadowMap && blitDepthFramebuffer(renderer, target, shadowMap)) {
        const drewDynamic = this.renderDynamicOverlay(renderer, scene, light, preparePass, dynamicCasters);
        if (drewDynamic || (!preparePass && !dynamicCasters)) {
          this.staticHits++;
          this.dynamicBlits++;
          return this.stats('dynamic_blit', key.mapSize);
        }
      }
      // Graceful fallback if FBO handles aren't ready yet or overlay failed
      this.hasValidCache = false;
      this.renderFullShadowMap(renderer, scene, camera, light, preparePass);
      this.fallbacks++;
      return this.stats('full_fallback', key.mapSize);
    }

    // Static rebuild path
    const target = this.ensureTarget(key.mapSize);
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.shadowMap.autoUpdate;
    const prevNeeds = renderer.shadowMap.needsUpdate;
    const restoreStatic = preparePass ? preparePass('static_only') : undefined;

    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.shadowMap.render([light], scene, camera);
    } finally {
      renderer.shadowMap.autoUpdate = prevAuto;
      renderer.shadowMap.needsUpdate = prevNeeds;
      restoreStatic?.();
    }

    const shadowMap = light.shadow.map;
    if (!shadowMap) {
      this.hasValidCache = false;
      this.fallbacks++;
      return this.stats('full_fallback', key.mapSize);
    }

    // Ensure `staticTarget` FBO is allocated before blitting static depth into it
    if (!getFramebufferHandle(renderer, target)) {
      renderer.setRenderTarget(target);
      renderer.clearDepth();
      renderer.setRenderTarget(prevTarget);
    }

    const copied = blitDepthFramebuffer(renderer, shadowMap, target);
    if (!copied) {
      this.hasValidCache = false;
      this.renderFullShadowMap(renderer, scene, camera, light, preparePass);
      this.fallbacks++;
      return this.stats('full_fallback', key.mapSize);
    }

    this.lastKey = { ...key };
    this.hasValidCache = true;
    this.staticRebuilds++;

    if (dynamicDirty && (preparePass || dynamicCasters)) {
      this.renderDynamicOverlay(renderer, scene, light, preparePass, dynamicCasters);
    }

    return this.stats('static_rebuild', key.mapSize);
  }

  getStats(mapSize = this.lastKey?.mapSize ?? 0): StaticShadowStats {
    return this.stats('skipped', mapSize);
  }

  private stats(mode: StaticShadowResultMode, mapSize: number): StaticShadowStats {
    return {
      mode,
      staticHits: this.staticHits,
      staticRebuilds: this.staticRebuilds,
      dynamicBlits: this.dynamicBlits,
      fallbacks: this.fallbacks,
      mapSize,
    };
  }

  private disposeTargets(): void {
    if (this.staticTarget) {
      this.staticTarget.depthTexture?.dispose();
      this.staticTarget.dispose();
      this.staticTarget = null;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hasValidCache = false;
    this.lastKey = null;
    this.disposeTargets();
    if (this.depthMaterial) {
      this.depthMaterial.dispose();
      this.depthMaterial = null;
    }
  }
}

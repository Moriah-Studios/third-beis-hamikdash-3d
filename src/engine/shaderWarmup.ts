import * as THREE from 'three';
import { REST } from './pacer';
import type { Steps } from './steps';

/** A shader that is still not linked after this long is left to the frame that needs it, in ms. */
const PATIENCE = 60000;
/** Where no one says when a link is done they go one by one, but not for longer than this. Then more go at a time, in ms. */
const ONE_BY_ONE = 10000;

interface Program {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
}

export interface ShaderHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly activeBackend: string;
  /** The page asks this before it draws a frame, and tells it about each one that it drew. */
  frames?: FrameQueue;
  /** Start the link of each shader of `scope`, in the variant that the frame draws. */
  linkShaders(scope: THREE.Object3D): Promise<unknown> | undefined;
  /** Send one texture to the GPU. */
  uploadTexture(texture: THREE.Texture): void;
}

/**
 * The frames that the GPU has not finished. Without the extension that tells when a link is done, a shader waits behind all of them,
 * and a slow GPU can have many. So there no more than two frames are on their way, and the picture still moves.
 */
export class FrameQueue {
  private still = 0;
  private last = 0;
  private readonly sent: WebGLSync[] = [];

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** A frame has been drawn. */
  note(): void {
    const fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    this.gl.flush();
    this.sent.push(fence);
    this.last = performance.now();
  }

  /** How many frames are on their way. */
  get waiting(): number {
    const { gl, sent } = this;
    while (sent.length && (gl.isContextLost() || gl.getSyncParameter(sent[0]!, gl.SYNC_STATUS) === gl.SIGNALED)) gl.deleteSync(sent.shift()!);
    return sent.length;
  }

  /** Send no frame for a moment. Who needs longer asks again, so that the picture never stands still for a part that is held back. */
  pause(ms = 100): void {
    this.still = performance.now() + ms;
  }

  get full(): boolean {
    const now = performance.now();
    // After five seconds another frame goes, so that a fence which never comes back cannot stop the picture for good.
    return now < this.still || (this.waiting > 1 && now - this.last < 5000);
  }
}

type Drawn = THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown; morphTexture?: unknown };

/** What three.js puts into the program of a mesh beside its material. */
function variantOf(part: Drawn, material: THREE.Material): string {
  const { attributes, morphAttributes } = part.geometry;
  return [material.uuid, part.type, part.isInstancedMesh, !!part.instanceColor, !!part.morphTexture, part.isSkinnedMesh, part.receiveShadow,
    Object.keys(attributes).sort(), attributes.color?.itemSize, Object.keys(morphAttributes)].join();
}

function* texturesOf(material: THREE.Material): Generator<THREE.Texture> {
  for (const value of Object.values(material)) if (value instanceof THREE.Texture) yield value;
  for (const uniform of Object.values((material as THREE.ShaderMaterial).uniforms ?? {})) {
    if (uniform?.value instanceof THREE.Texture) yield uniform.value;
  }
}

/** Whether the pixels of a texture are here. One that still loads is sent when it arrives. */
function loaded(texture: THREE.Texture): boolean {
  if (texture.isRenderTargetTexture || !texture.version) return false;
  const image = texture.image as { width?: number; complete?: boolean; data?: unknown } | null | undefined;
  return !!image && image.complete !== false && !!image.width;
}

/** Programs that have been asked for their uniforms. That call waits for the link, and it is free from the second time on. */
const met = new WeakSet<object>();

/**
 * Prepare parts that are in the scene but not drawn yet. Their shaders are linked and their textures are sent to the GPU one at
 * a time, so that the frame that shows them has nothing left to wait for. Before the first frame nobody needs the GPU for
 * anything else: `together` then links all the shaders side by side.
 */
export function* warmUp(host: ShaderHost, roots: readonly THREE.Object3D[], together = false): Steps<void> {
  const start = performance.now();
  const until = start + PATIENCE;
  const parts: [Drawn, THREE.Material[]][] = [];
  const seen = new Set<string>();
  const textures = new Set<THREE.Texture>();
  for (const root of roots) root.traverse((node) => {
    const part = node as Drawn;
    if (!part.geometry || !part.material) return;
    const materials = (Array.isArray(part.material) ? part.material : [part.material]).filter((material) => {
      const variant = variantOf(part, material);
      return !seen.has(variant) && seen.add(variant);
    });
    if (materials.length) parts.push([part, materials]);
  });
  yield;
  const gl = host.activeBackend === 'webgl2' ? host.renderer.getContext() as WebGL2RenderingContext : undefined;
  const parallel = !gl || !!gl.getExtension('KHR_parallel_shader_compile');
  const frames = gl && !parallel ? host.frames ??= new FrameQueue(gl) : undefined;
  const programs = (): readonly Program[] => (gl ? host.renderer.info.programs ?? [] : []) as unknown as readonly Program[];
  /** Ask the finished programs for their uniforms. */
  const meet = function* (): Steps<void> {
    for (const program of [...programs()]) {
      if (met.has(program)) continue;
      while (!program.isReady()) {
        if (performance.now() > until || gl!.isContextLost()) return;
        yield REST;
      }
      met.add(program);
      frames?.pause();
      program.getUniforms();
      program.getAttributes();
      yield;
    }
  };
  /**
   * Without the extension no one says when a link is done. A fence that comes after it in the queue does. The call that meets a
   * program also waits for links that came later, such as those of another part, so this goes on until there are none.
   */
  const finish = function* (): Steps<void> {
    if (!gl || parallel) return;
    for (let known = -1; known !== programs().length;) {
      known = programs().length;
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      while (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until && !gl.isContextLost()) yield REST;
      gl.deleteSync(fence);
    }
  };
  let linked = 0, waiting = 0, atOnce = 1;
  for (const [index, [part, materials]] of parts.entries()) {
    if (performance.now() > until) return;
    const before = programs().length;
    let linking = true;
    const link = host.linkShaders(part);
    if (link) void link.then(() => { linking = false; }, () => { linking = false; });
    for (const material of materials) for (const texture of texturesOf(material)) textures.add(texture);
    yield;
    if (!gl) {
      while (link && linking && performance.now() < until) yield REST;
    } else if (!parallel && !together && programs().length > before) {
      linked++;
      if (++waiting < atOnce) continue;
      const from = performance.now();
      yield* finish();
      waiting = 0;
      const now = performance.now(), left = (parts.length - index - 1) * linked / (index + 1);
      atOnce = Math.ceil(left * (now - from) / Math.max(1, start + ONE_BY_ONE - now));
    }
  }
  yield* finish();
  // The call that meets a program waits for the frames before it as well. There are two at most, and they are let through first.
  while (frames?.waiting && performance.now() < until) {
    frames.pause();
    yield REST;
  }
  yield* meet();
  frames?.pause(0);
  for (const texture of textures) {
    if (!loaded(texture)) continue;
    host.uploadTexture(texture);
    yield;
  }
}

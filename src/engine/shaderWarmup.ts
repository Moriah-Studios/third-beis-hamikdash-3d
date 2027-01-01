import type * as THREE from 'three';
import { REST } from './pacer';
import type { Steps } from './steps';

/** A shader that is still not linked after this long is left to the frame that needs it, in ms. */
const PATIENCE = 60000;
/** Where no one says when a link is done they go one by one, but not for longer than this. Then more go at a time, in ms. */
const ONE_BY_ONE = 10000;
/** A frame behind this many others is not worth a fence of its own: the picture waits from the second on. */
const MOST_FENCES = 8;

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

  /** A frame has been drawn. A headset and an exact capture draw without a look at `full`, so the finished ones go here as well. */
  note(): void {
    const { gl, sent } = this;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    if (this.waiting >= MOST_FENCES) gl.deleteSync(sent.shift()!);
    sent.push(fence);
    this.last = performance.now();
  }

  /** Forget all frames. */
  dispose(): void {
    for (const fence of this.sent.splice(0)) this.gl.deleteSync(fence);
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

const materialsOf = ({ material }: Drawn): THREE.Material[] => (Array.isArray(material) ? material : [material]);

const isTexture = (value: unknown): value is THREE.Texture => !!(value as THREE.Texture | null)?.isTexture;

function* texturesOf(material: THREE.Material): Generator<THREE.Texture> {
  for (const value of Object.values(material)) if (isTexture(value)) yield value;
  for (const uniform of Object.values((material as THREE.ShaderMaterial).uniforms ?? {})) {
    if (isTexture(uniform?.value)) yield uniform.value;
  }
}

/** Whether the pixels of a texture are here. One that still loads is sent when it arrives. */
function loaded(texture: THREE.Texture): boolean {
  if (texture.isRenderTargetTexture || !texture.version) return false;
  const image = texture.image as { width?: number; complete?: boolean; data?: unknown } | null | undefined;
  return !!image && image.complete !== false && !!image.width;
}

type Resource = THREE.Texture | THREE.Material;

/** Notes what is disposed while the warm-up waits. A texture that gets new pixels after that is in use again. */
function watchDisposals() {
  /** Each resource, and the version that was disposed. */
  const seen = new Map<Resource, number | undefined>();
  const note = ({ target }: { target: Resource }): void => { seen.set(target, target.version); };
  const watch = (resource: Resource): void => {
    if (seen.has(resource)) return;
    seen.set(resource, undefined);
    resource.addEventListener('dispose', note as never);
  };
  return {
    /** Watch what the parts are made of at this moment. */
    watch(parts: readonly Drawn[]): void {
      for (const part of parts) for (const material of materialsOf(part)) {
        watch(material);
        for (const texture of texturesOf(material)) watch(texture);
      }
    },
    isGone: (resource: Resource): boolean => seen.get(resource) === resource.version,
    stop(): void { for (const resource of seen.keys()) resource.removeEventListener('dispose', note as never); },
  };
}

/** Programs that have been asked for their uniforms. That call waits for the link, and it is free from the second time on. */
const met = new WeakSet<object>();

/**
 * Prepare parts that are in the scene but not drawn yet. Their shaders are linked and their textures are sent to the GPU one at
 * a time, so that the frame that shows them has nothing left to wait for. Before the first frame nobody needs the GPU for
 * anything else: `together` then links all the shaders side by side. A shader that fails does not keep the others back. It is
 * reported at the end.
 */
export function* warmUp(host: ShaderHost, roots: readonly THREE.Object3D[], together = false): Steps<void> {
  const disposals = watchDisposals();
  const failures: unknown[] = [];
  const parts = partsOf(roots);
  const steps = prepare(host, parts, together, disposals.isGone, failures);
  try {
    // A part can get another material between two steps, and a material another texture. That is watched from the next step on.
    for (let step; disposals.watch(parts), !(step = steps.next()).done;) {
      disposals.watch(parts);
      yield step.value;
    }
  } finally {
    steps.return();
    disposals.stop();
  }
  if (failures.length) throw new Error(`${failures.length} shaders could not be linked`, { cause: failures[0] });
}

/** One part for each shader variant below `roots`. */
function partsOf(roots: readonly THREE.Object3D[]): Drawn[] {
  const parts: Drawn[] = [];
  const seen = new Set<string>();
  for (const root of roots) root.traverse((node) => {
    const part = node as Drawn;
    if (!part.geometry || !part.material) return;
    const before = seen.size;
    for (const material of materialsOf(part)) seen.add(variantOf(part, material));
    if (seen.size > before) parts.push(part);
  });
  return parts;
}

function* prepare(
  host: ShaderHost, parts: readonly Drawn[], together: boolean, isGone: (resource: Resource) => boolean, failures: unknown[],
): Steps<void> {
  const start = performance.now();
  const until = start + PATIENCE;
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
      try {
        while (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until && !gl.isContextLost()) yield REST;
      } finally {
        gl.deleteSync(fence);
      }
    }
  };
  let linked = 0, waiting = 0, atOnce = 1;
  for (const [index, part] of parts.entries()) {
    if (performance.now() > until) return;
    if (materialsOf(part).every(isGone)) continue;
    const before = programs().length;
    let linking = true;
    const link = host.linkShaders(part);
    if (link) void link.catch((error: unknown) => { failures.push(error); }).then(() => { linking = false; });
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
  const sent = new Set<THREE.Texture>();
  /** What a part still waits for. This is read again after each turn, because a material can have other textures by then. */
  const nextOf = (part: Drawn): THREE.Texture | undefined => {
    for (const material of materialsOf(part)) {
      if (isGone(material)) continue;
      for (const texture of texturesOf(material)) if (!sent.has(texture) && loaded(texture) && !isGone(texture)) return texture;
    }
    return undefined;
  };
  for (const part of parts) for (let texture; (texture = nextOf(part));) {
    sent.add(texture);
    host.uploadTexture(texture);
    yield;
  }
}

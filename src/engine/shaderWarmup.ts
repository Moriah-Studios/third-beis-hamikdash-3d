import * as THREE from 'three';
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
  private lost = false;
  private readonly sent: WebGLSync[] = [];

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** A frame has been drawn. A headset and an exact capture draw without a look at `full`, so the finished ones go here as well. */
  note(): void {
    const { gl, sent } = this;
    // A lost context gives a fence too, and the context that follows it never says that this one is passed.
    if (this.lost || gl.isContextLost()) return;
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

  /** The context went away, or the next one came. Neither has anything to say about the frames before it. */
  setLost(lost: boolean): void {
    this.lost = lost;
    this.dispose();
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

/** Each value is read when its turn comes, because it can be another one by then. */
function* texturesOf(material: THREE.Material): Generator<THREE.Texture> {
  for (const key of Object.keys(material)) {
    const value = material[key as keyof THREE.Material] as unknown;
    if (isTexture(value)) yield value;
  }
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

/** What has been freed: which version of it, and how many were freed before. */
interface Freed {
  count: number;
  readonly marks: WeakMap<Resource, { version: number; order: number }>;
}

const FREED = Symbol.for('temple.freed');

/**
 * Three keeps no note of what was freed. A listener can come too late for a texture that arrives and is freed between two steps, so
 * `dispose` itself keeps the note. It is wrapped once, also when this module is loaded twice.
 */
const freed = ((): Freed => {
  const owner = THREE.Texture.prototype as THREE.Texture & { [FREED]?: Freed };
  if (owner[FREED]) return owner[FREED];
  const made: Freed = { count: 0, marks: new WeakMap() };
  for (const prototype of [THREE.Texture.prototype, THREE.Material.prototype] as Resource[]) {
    const { dispose } = prototype;
    prototype.dispose = function (this: Resource): void {
      made.marks.set(this, { version: this.version, order: made.count++ });
      dispose.call(this);
    };
  }
  return (owner[FREED] = made);
})();

/** Programs that have been asked for their uniforms. That call waits for the link, and it is free from the second time on. */
const met = new WeakSet<object>();

/**
 * Prepare parts that are in the scene but not drawn yet. Their shaders are linked and their textures are sent to the GPU one at
 * a time, so that the frame that shows them has nothing left to wait for. Before the first frame nobody needs the GPU for
 * anything else: `together` then links all the shaders side by side. A shader that fails does not keep the others back. It is
 * reported at the end. `first` is read at the call, so that what is freed before the first step counts too.
 */
export function* warmUp(host: ShaderHost, roots: readonly THREE.Object3D[], together = false, first = freed.count): Steps<void> {
  const failures: unknown[] = [];
  yield* prepare(host, roots, together, first, failures);
  if (failures.length) throw new Error(`${failures.length} shaders could not be linked`, { cause: failures[0] });
}

function* prepare(host: ShaderHost, roots: readonly THREE.Object3D[], together: boolean, first: number, failures: unknown[]): Steps<void> {
  const start = performance.now();
  const until = start + PATIENCE;
  /** Freed since the warm-up was asked for. What was freed before and is still here is in use, and so is what got new pixels since. */
  const isGone = (resource: Resource): boolean => {
    const mark = freed.marks.get(resource);
    return !!mark && mark.order >= first && mark.version === resource.version;
  };
  const parts: Drawn[] = [];
  const seen = new Set<string>();
  for (const root of roots) root.traverse((node) => {
    const part = node as Drawn;
    if (!part.geometry || !part.material) return;
    const before = seen.size;
    for (const material of materialsOf(part)) seen.add(variantOf(part, material));
    if (seen.size > before) parts.push(part);
  });
  yield;
  const gl = host.activeBackend === 'webgl2' ? host.renderer.getContext() as WebGL2RenderingContext : undefined;
  const list = host.renderer.info?.programs;
  /**
   * The context that this began with is gone. Its programs and fences are of no use then, and the next context takes each call with one of
   * them for an error, so the rest is left to the first draw. Three starts a new list of programs for the next context.
   */
  const isLost = (): boolean => !!gl && (gl.isContextLost() || host.renderer.info.programs !== list);
  if (isLost()) return;
  const parallel = !gl || !!gl.getExtension('KHR_parallel_shader_compile');
  const frames = gl && !parallel ? host.frames ??= new FrameQueue(gl) : undefined;
  const programs = (): readonly Program[] => (gl ? host.renderer.info.programs ?? [] : []) as unknown as readonly Program[];
  /** Ask the finished programs for their uniforms. */
  const meet = function* (): Steps<void> {
    for (const program of [...programs()]) {
      if (met.has(program)) continue;
      while (!isLost() && !program.isReady()) {
        if (performance.now() > until) return;
        yield REST;
      }
      if (isLost()) return;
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
    for (let known = -1; !isLost() && known !== programs().length;) {
      known = programs().length;
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      try {
        while (fence && !isLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until) yield REST;
      } finally {
        if (fence && !isLost()) gl.deleteSync(fence);
      }
    }
  };
  let linked = 0, waiting = 0, atOnce = 1;
  for (const [index, part] of parts.entries()) {
    if (isLost() || performance.now() > until) return;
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
  while (!isLost() && frames?.waiting && performance.now() < until) {
    frames.pause();
    yield REST;
  }
  yield* meet();
  frames?.pause(0);
  const sent = new Set<THREE.Texture>();
  // The second pass is for what came meanwhile to a place that was done: another photo, or another material.
  for (let pass = 0; pass < 2; pass++) for (const part of parts) for (let slot = 0; slot < materialsOf(part).length; slot++) {
    const material = materialsOf(part)[slot]!;
    for (const texture of texturesOf(material)) {
      if (isLost()) return;
      if (isGone(material) || materialsOf(part)[slot] !== material) break;
      if (sent.has(texture) || !loaded(texture) || isGone(texture)) continue;
      sent.add(texture);
      host.uploadTexture(texture);
      yield;
    }
  }
}

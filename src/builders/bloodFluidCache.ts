/**
 * The flowing blood of the Korbanos as a real liquid: it plays the surfaces that Blender's Mantaflow FLIP solver made
 * (`scripts/baku/bake-mantaflow-blood-fluid.mjs`), and draws them as blood.
 *
 * `korbanosStage.ts` loads this module and a cache only when a rite is in view that needs it, at every quality. Until then, and without a network, the
 * strands of blood that the stage draws itself stay in view.
 *
 * A cache (`public/models/fluid/korbanos_<rite>_flip.bin`) is one gzip file, with its licence as plain text in the gzip header. Each frame has its own
 * triangles, because a liquid parts and joins: no frame can be bent into the next one. The solver worked before one altar and with one bowl, so the frame of
 * the cache is laid over the place of the rite: rigid at the stone and at the lip, and along the arc of the throw between them. Between two frames the blood
 * goes on with its own speed.
 *
 * The meshes are named `<feature>:fluid-<rite>`, never `:blood-`, which is the name of the strands.
 */
import * as THREE from 'three'

export type FluidRite = 'zerikah' | 'shefichah' | 'hazaah'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const MAGIC = 'MKFLIP01'

// ---------------------------------------------------------------------------
// The cache
// ---------------------------------------------------------------------------

/** One surface of the liquid. `place` counts steps of the grid of the cache, `turn` is an octahedral normal, `deep` the blood behind it, `speed` its motion. */
export interface FluidFrame {
  readonly time: number
  readonly verts: number
  readonly place: Uint16Array<ArrayBuffer>
  readonly turn: Int8Array<ArrayBuffer>
  readonly deep: Uint8Array<ArrayBuffer>
  readonly speed: Int8Array<ArrayBuffer>
  readonly index: Uint16Array<ArrayBuffer>
}
/** When the blood first touched each place of the wall: `cols` places along it and `rows` upward, in steps of `cell` metres from `x`, `y`. 255 = never. */
export interface FluidWet { readonly cols: number; readonly rows: number; readonly x: number; readonly y: number; readonly cell: number; readonly first: Uint8Array<ArrayBuffer> }
export interface FluidClip {
  readonly name: string
  readonly frames: readonly FluidFrame[]
  readonly maxVerts: number
  readonly maxIndex: number
  /** Where the blood leaves the vessel, how far its arc rises above the straight line to the origin, when it strikes, and when the clip ends. */
  readonly from: readonly [number, number, number]
  readonly rise: number
  readonly impact: number
  readonly end: number
  readonly loop: boolean
  /** What the blood falls on in the bake: the edge between two walls (`x < 0` and `z < 0` is stone), a wall (`x < 0`) with a floor below, or a floor (`y < 0`). */
  readonly stone: 'edge' | 'wall' | 'floor' | null
  readonly wet: FluidWet | null
}
export interface FluidCache {
  readonly rite: FluidRite
  readonly header: Readonly<Record<string, unknown>> & { readonly license: string }
  readonly origin: readonly [number, number, number]
  readonly step: number
  readonly deepStep: number
  readonly speedStep: number
  readonly clips: readonly FluidClip[]
}

interface ClipHeader {
  name: string; from: [number, number, number]; rise: number; impact: number; end: number; loop: boolean; stone: FluidClip['stone']
  times: number[]; verts: number[]; tris: number[]
  wet: { cols: number; rows: number; x: number; y: number; cell: number } | null
}

/** Read a cache that is unpacked already. It throws when the bytes are not what the header says. */
export function parseFluidCache(buffer: ArrayBuffer): FluidCache {
  const bytes = new Uint8Array(buffer)
  const text = new TextDecoder()
  if (text.decode(bytes.slice(0, MAGIC.length)) !== MAGIC) throw new Error('Fluid cache: this is not a FLIP cache')
  const length = new DataView(buffer).getUint32(MAGIC.length, true)
  const header = JSON.parse(text.decode(bytes.slice(MAGIC.length + 4, MAGIC.length + 4 + length))) as {
    rite: FluidRite; license: string; origin: [number, number, number]; step: number; deepStep: number; speedStep: number; clips: ClipHeader[]
  }
  let at = MAGIC.length + 4 + length
  const take = (count: number): Uint8Array<ArrayBuffer> => {
    if (at + count > bytes.length) throw new Error('Fluid cache: it ends too early')
    at += count
    return bytes.slice(at - count, at)
  }
  const clips = header.clips.map((clip): FluidClip => {
    const verts = clip.verts.reduce((a, b) => a + b, 0)
    const corners = clip.tris.reduce((a, b) => a + b, 0) * 3
    // Each quantity is a stream of its own, as the difference from the corner before, with the low bytes before the high ones.
    const wide = (): Int32Array => {
      const [low, high] = [take(verts), take(verts)]
      const out = new Int32Array(verts)
      for (let i = 0, value = 0; i < verts; i++) {
        const z = low[i]! | (high[i]! << 8)
        value = (value + ((z >>> 1) ^ -(z & 1))) & 0xffff
        out[i] = value
      }
      return out
    }
    const narrow = (): Uint8Array => {
      const out = take(verts)
      for (let i = 1; i < verts; i++) out[i] = (out[i]! + out[i - 1]!) & 255
      return out
    }
    const [x, y, z] = [wide(), wide(), wide()]
    const [u, v] = [narrow(), narrow()]
    const deep = narrow()
    const [vx, vy, vz] = [narrow(), narrow(), narrow()]
    const [low, high] = [take(corners), take(corners)]
    let [v0, c0] = [0, 0]
    const frames = clip.times.map((time, k): FluidFrame => {
      const [n, m] = [clip.verts[k]!, clip.tris[k]! * 3]
      const frame = { time, verts: n, place: new Uint16Array(n * 3), turn: new Int8Array(n * 2), deep: new Uint8Array(n), speed: new Int8Array(n * 3), index: new Uint16Array(m) }
      for (let i = 0; i < n; i++) {
        const j = v0 + i
        frame.place[i * 3] = x[j]!; frame.place[i * 3 + 1] = y[j]!; frame.place[i * 3 + 2] = z[j]!
        frame.turn[i * 2] = u[j]!; frame.turn[i * 2 + 1] = v[j]!
        frame.deep[i] = deep[j]!
        frame.speed[i * 3] = vx[j]!; frame.speed[i * 3 + 1] = vy[j]!; frame.speed[i * 3 + 2] = vz[j]!
      }
      // A corner is written as how far it lies behind the newest one: 0 is one that no triangle had yet.
      for (let i = 0, next = 0; i < m; i++) {
        const back = low[c0 + i]! | (high[c0 + i]! << 8)
        const corner = next - back
        if (back === 0) next++
        if (corner < 0 || corner >= n) throw new Error('Fluid cache: a triangle has a corner that does not exist')
        frame.index[i] = corner
      }
      v0 += n
      c0 += m
      return frame
    })
    const wet = clip.wet && { ...clip.wet, first: take(clip.wet.cols * clip.wet.rows) }
    return {
      name: clip.name, frames, from: clip.from, rise: clip.rise, impact: clip.impact, end: clip.end, loop: clip.loop, stone: clip.stone, wet,
      maxVerts: Math.max(...clip.verts), maxIndex: Math.max(...clip.tris) * 3,
    }
  })
  if (at !== bytes.length) throw new Error(`Fluid cache: ${bytes.length - at} bytes too many`)
  return { rite: header.rite, header, origin: header.origin, step: header.step, deepStep: header.deepStep, speedStep: header.speedStep, clips }
}

export const fluidUrl = (rite: FluidRite): string => `${import.meta.env.BASE_URL}models/fluid/korbanos_${rite}_flip.bin`

interface FluidEntry { users: number; readonly cache: Promise<FluidCache> }
const held = new Map<FluidRite, FluidEntry>()

/** One use of a cache. `release` belongs to the cache that was taken, and not to its name: after a file has failed, the same rite may hold a newer one. */
export interface FluidHold { readonly cache: Promise<FluidCache>; readonly release: () => void }

/** Load a cache, or take the one that is loaded. Whoever takes it releases it once, also when it fails. A second release does nothing. */
export function acquireFluidCache(rite: FluidRite): FluidHold {
  let entry = held.get(rite)
  if (!entry) {
    const cache = (async () => {
      const response = await fetch(fluidUrl(rite))
      if (!response.ok || !response.body) throw new Error(`Fluid cache ${rite}: ${response.status}`)
      return parseFluidCache(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    })()
    entry = { users: 0, cache }
    held.set(rite, entry)
    // One that failed is not kept: the next rite asks again.
    const failed = entry
    cache.catch(() => { if (held.get(rite) === failed) held.delete(rite) })
  }
  const mine = entry
  mine.users++
  let mineStill = true
  return {
    cache: mine.cache,
    release: () => {
      if (!mineStill) return
      mineStill = false
      if (--mine.users <= 0 && held.get(rite) === mine) held.delete(rite)
    },
  }
}
/** For tests: what is in memory now. */
export const fluidStats = (): { caches: number; users: number; materials: number } => ({ caches: held.size, users: [...held.values()].reduce((n, e) => n + e.users, 0), materials: paint ? 2 : 0 })

// ---------------------------------------------------------------------------
// The material
// ---------------------------------------------------------------------------

/**
 * How blood takes up light, in one place for WebGL2 (below) and WebGPU (`korban-blood-fluid` in tslShaders.ts reads it from `userData.tsl`).
 * `uSigma` is the share of red, green and blue that a metre of blood takes up. Blood lets a little red through for some millimetres, and no green or blue.
 */
export const BLOOD_OPTICS = {
  uSigma: { value: new THREE.Vector3(210, 1900, 1700) },
  /** What deep blood sends back, and the ruby of the light that comes through a thin sheet of it. */
  uCore: { value: new THREE.Color(0.064, 0.0018, 0.0026) },
  uRuby: { value: new THREE.Color(0.33, 0.028, 0.03) },
  /** How much of the light from behind comes through, and how much rougher fast spray is than a calm surface. */
  uThrough: { value: 0.85 },
  uFoam: { value: 0.1 },
} as const

function fluidMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name: 'korban blood, liquid', color: 0xffffff, roughness: 0.08, metalness: 0, ior: 1.38, clearcoat: 0.6, clearcoatRoughness: 0.04, side: THREE.FrontSide,
  })
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, BLOOD_OPTICS)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fluid;\nvarying vec2 vFluid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFluid = fluid;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec2 vFluid;
        uniform vec3 uSigma, uCore, uRuby;
        uniform float uThrough, uFoam;
        vec3 tbRuby;`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
        // The sun behind a thin sheet shines through it.
        reflectedLight.directDiffuse += directLight.color * tbRuby * ( saturate( - dot( geometryNormal, directLight.direction ) ) * uThrough * RECIPROCAL_PI );`,
      ))
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // Beer and Lambert: the longer the way through the blood, the less light is left, and of the red the most.
        float tbWay = max( vFluid.x, 0.0 ) / max( abs( dot( normal, normalize( vViewPosition ) ) ), 0.35 );
        tbRuby = uRuby * exp( - uSigma * tbWay );
        diffuseColor.rgb *= uCore + tbRuby;
        roughnessFactor += uFoam * vFluid.y * exp( - 260.0 * vFluid.x );`)
  }
  mat.customProgramCacheKey = () => 'korban-blood-fluid'
  mat.userData.tsl = BLOOD_OPTICS
  return mat
}

/** The wet stone: a dark, shining skin on it that is as strong as the alpha of its corners. */
const wetMaterial = (): THREE.MeshStandardMaterial => {
  const mat = new THREE.MeshStandardMaterial({
    name: 'korban blood, wet stone', color: 0xffffff, vertexColors: true, roughness: 0.14, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' }
  return mat
}

let paint: { users: number; blood: THREE.MeshPhysicalMaterial; wet: THREE.MeshStandardMaterial } | null = null
const takePaint = (): NonNullable<typeof paint> => {
  paint ??= { users: 0, blood: fluidMaterial(), wet: wetMaterial() }
  paint.users++
  return paint
}
const leavePaint = (): void => {
  if (!paint || --paint.users > 0) return
  paint.blood.dispose()
  paint.wet.dispose()
  paint = null
}

// ---------------------------------------------------------------------------
// From the frame of the solver to the place of the rite
// ---------------------------------------------------------------------------

/**
 * Lays a place `p` of the cache (metres) into the group of the rite. `n` is its normal, and turns with it. `nearX` and `nearZ` tell how close to the edge
 * of the stone, along the wall `z = 0` and along the wall `x = 0`, the triangles about this place come. It returns how thick the blood is there against the
 * cache.
 */
export interface FluidWarp {
  (p: THREE.Vector3, n: THREE.Vector3, nearX: number, nearZ: number): number
  /** Whether it needs `nearX` and `nearZ` now. */
  near?: () => boolean
}
/** Presses a place of the cache onto the stone, before it is laid. */
export type FluidPress = (p: THREE.Vector3, nearX: number, nearZ: number) => void

/** What stands proud of the corner of an altar: a square post, `out` metres before both walls and `wide` metres broad on each of its two faces. */
export interface FluidPost { readonly out: number; readonly wide: number }
export interface FluidThrow {
  /** Where the blood strikes: the edge of the altar, or a place on a wall. `out` is the level direction away from the stone there. */
  readonly apex: THREE.Vector3
  readonly out: THREE.Vector3
  /** The stone is a flat wall, and not the edge between two walls. */
  readonly flat: boolean
  readonly from: THREE.Vector3
  readonly rise: number
  /** Size of the stream, and of what lies on the wall, against the cache. */
  readonly stream: number
  readonly spread: number
  /** How far the blood may go up and down from where it strikes, in metres. It slows down toward that place. Infinity = as far as the solver took it. */
  readonly up: number
  readonly down: number
  readonly post: () => FluidPost | null
  /** A ledge about the altar that stands `far` metres before both walls and `high` metres above the place that the blood strikes. The throw passes below it. */
  readonly ledge: { readonly far: number; readonly high: number } | null
  /** Moves a place that lies in what stands beside the stone, such as the bank of earth, out to its skin. */
  readonly clear: ((p: THREE.Vector3) => void) | null
}

const UP = new THREE.Vector3(0, 1, 0)
const HALF = Math.SQRT1_2
/** How far before the stone blood lies at least, in metres. */
const SKIN = 0.0004
/** `value` itself up to 0.6 of `limit`. From there on it grows more and more slowly, and never beyond `limit`. */
const ease = (value: number, limit: number): number => {
  const free = 0.6 * limit
  return value <= free ? value : free + (limit - free) * (1 - Math.exp((free - value) / (limit - free)))
}
const turned = (n: THREE.Vector3, sin: number, cos: number): void => { n.set(n.x * cos + n.z * sin, n.y, n.z * cos - n.x * sin) }

/**
 * The throw. In the cache the blood strikes the edge of an altar whose walls are `x = 0` (for `z < 0`) and `z = 0` (for `x < 0`), and it comes from the
 * side of `+x +z`. At the stone nothing is bent: the two walls of the cache lie on the two walls of the altar.
 */
export function throwWarp(clip: Pick<FluidClip, 'from' | 'rise'>, o: FluidThrow): FluidWarp {
  const reach0 = (clip.from[0] + clip.from[2]) * HALF
  const [y0, rise0] = [clip.from[1], clip.rise]
  const way = o.from.clone().sub(o.apex)
  const y1 = way.y
  way.y = 0
  const reach1 = way.length()
  way.divideScalar(reach1)
  const wayLeft = new THREE.Vector3().crossVectors(UP, way)
  const left = new THREE.Vector3().crossVectors(UP, o.out)
  // The turn from the frame of the cache, whose throw comes from +x +z, to that of the altar, and to that of the throw.
  const outAngle = Math.atan2(o.out.x, o.out.z) - Math.PI / 4
  const wayAngle = outAngle + Math.atan2(way.clone().cross(o.out).y * -1, way.dot(o.out))
  const [air, stone] = [new THREE.Vector3(), new THREE.Vector3()]
  const { ledge } = o
  /** How high above the stone the blood may be `far` metres before it. */
  const roof = (far: number): number => {
    if (!ledge) return o.up + 1.2 * Math.max(0, far - 0.1)
    // The corner of the ledge is the farthest part of it. Before that the way up is free.
    const end = ledge.far * Math.SQRT2 + 0.05
    return o.up + (ledge.high - o.up) * smoothstep(far, 0.1, end) + 3 * Math.max(0, far - end)
  }
  const warp: FluidWarp = (p, n, nearX, nearZ) => {
    const post = o.post()
    let [x, z] = [p.x, p.z]
    // In the air: along the arc from the lip to the stone.
    const s = (x + z) * HALF
    const l = (x - z) * HALF
    // Behind the lip the blood is still in the bowl, and no arc bends it there: carried on backward, the arc of a throw that goes down would lift it out.
    const u = Math.max(0, 1 - s / reach0)
    const arc0 = y0 * (1 - u) + rise0 * 4 * u * (1 - u)
    const arc1 = y1 * (1 - u) + o.rise * 4 * u * (1 - u)
    air.copy(o.apex).addScaledVector(way, (s * reach1) / reach0).addScaledVector(wayLeft, l * o.stream)
    const fly = smoothstep(s, 0.05, 0.42)
    const flying = arc1 + (p.y - arc0) * o.stream
    // On the stone.
    x *= o.spread
    z *= o.spread
    if (post) {
      // Beside the post the wall lies farther back. The step begins behind the last triangle that lies on the post, so that none cuts its edge.
      if (z < 0 && x > z) x -= post.out * smoothstep(nearZ * o.spread, post.wide + 0.001, post.wide + 0.03) * (1 - smoothstep(x, 0.05, 0.3))
      else if (x < 0 && z > x) z -= post.out * smoothstep(nearX * o.spread, post.wide + 0.001, post.wide + 0.03) * (1 - smoothstep(z, 0.05, 0.3))
    }
    let [out, aside] = [(x + z) * HALF, (x - z) * HALF]
    let bend = 0
    if (o.flat) {
      // The room before a flat wall is a half circle, and that before an edge is three quarters of one.
      const angle = Math.atan2(aside, out)
      const far = Math.hypot(aside, out)
      bend = -angle / 3
      out = far * Math.cos(angle + bend)
      aside = far * Math.sin(angle + bend)
    }
    stone.copy(o.apex).addScaledVector(o.out, out).addScaledVector(left, aside)
    const near = p.y * o.spread
    const lying = near > 0 ? ease(near, o.up) : -ease(-near, o.down)
    p.lerpVectors(stone, air, fly)
    let height = lerp(lying, flying, fly)
    // Under a ledge the arc stays under it as well.
    if (o.up !== Infinity && height > 0) height = ease(height, roof((s * reach1) / reach0))
    p.y = o.apex.y + height
    o.clear?.(p)
    const angle = lerp(outAngle + bend, wayAngle, fly)
    turned(n.normalize(), Math.sin(angle), Math.cos(angle))
    return lerp(1, o.stream / o.spread, fly)
  }
  warp.near = () => o.post() !== null
  return warp
}

/** A pour that falls to a level place: from the lip of the vessel to `to`. In the cache it comes from `+x` and lands on `y = 0`. */
export function fallWarp(clip: Pick<FluidClip, 'from'>, o: { from: THREE.Vector3; to: THREE.Vector3 }): FluidWarp {
  const [x0, y0] = clip.from
  const way = o.from.clone().sub(o.to)
  const y1 = way.y
  way.y = 0
  const x1 = way.length()
  if (x1 > 1e-5) way.divideScalar(x1)
  else way.set(1, 0, 0)
  const left = new THREE.Vector3().crossVectors(UP, way)
  const angle = Math.atan2(way.x, way.z) - Math.PI / 2
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  // Up to here nothing is stretched, so that the blood lies on the stone as it did in the solver.
  const calm = 0.05
  return (p, n) => {
    const high = Math.max(0, p.y - calm)
    const y = p.y - high + (high * (y1 - calm)) / (y0 - calm)
    // What falls goes aside as the square root of how far it has fallen.
    const fallen = Math.sqrt(clamp(1 - p.y / y0, 0, 1))
    const [x, z] = [p.x + (x1 - x0) * (1 - fallen), p.z]
    p.copy(o.to).addScaledVector(way, x).addScaledVector(left, -z)
    p.y = o.to.y + y
    turned(n, sin, cos)
    return 1
  }
}

/**
 * A pour onto a wall that looks to `out`: from the lip to `to`. In the cache it comes from `+x` and strikes `x = 0`, and the floor lies `FLOOR` metres
 * lower. In the live rite the floor is `down` metres below.
 */
export function pourWarp(clip: Pick<FluidClip, 'from'>, o: { from: THREE.Vector3; to: THREE.Vector3; out: THREE.Vector3; down: number }): FluidWarp {
  const [x0, y0] = clip.from
  const way = o.from.clone().sub(o.to)
  const x1 = way.dot(o.out)
  const y1 = way.y
  const left = new THREE.Vector3().crossVectors(UP, o.out)
  const angle = Math.atan2(o.out.x, o.out.z) - Math.PI / 2
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const lower = o.down / FLUID_FLOOR
  return (p, n) => {
    // The blood leaves the lip level, and falls as the square of its way.
    const u = 1 - p.x / x0
    const fly = smoothstep(p.x, 0.03, 0.14) * smoothstep(p.y, -0.04, 0.02)
    const x = lerp(p.x, (p.x * x1) / x0, fly)
    const lying = p.y < 0 ? p.y * lower : p.y
    const y = lerp(lying, p.y + (y1 - y0) * (1 - u * u), fly)
    const z = p.z
    p.copy(o.to).addScaledVector(o.out, x).addScaledVector(left, -z)
    p.y += y
    turned(n, sin, cos)
    return 1
  }
}
/** How far the floor lies below the place that the pour on the wall strikes, in the bake. */
export const FLUID_FLOOR = 0.36

/** Drops off a finger, that fly along `path` (0 to 1). In the cache they fly along `+x`, and `reach` metres of it are the whole path. */
export function flickWarp(o: { path: (u: number, out: THREE.Vector3) => void; now: number; reach: number; size: number }): FluidWarp {
  const [here, next, along, up, side] = Array.from({ length: 5 }, () => new THREE.Vector3())
  const m = new THREE.Vector3()
  return (p, n) => {
    // What has not left the finger yet, and what has arrived, is drawn together there into nothing.
    const u = clamp(o.now + (p.x * o.size) / o.reach, 0, 1)
    o.path(u, here)
    o.path(u + 0.01, next)
    along.subVectors(next, here).normalize()
    side.crossVectors(along, UP).normalize()
    up.crossVectors(side, along)
    const size = o.size * smoothstep(u, 0, 0.03) * (1 - smoothstep(u, 0.93, 1))
    p.set(here.x + up.x * p.y * size + side.x * p.z * size, here.y + up.y * p.y * size + side.y * p.z * size, here.z + up.z * p.y * size + side.z * p.z * size)
    m.copy(along).multiplyScalar(n.x).addScaledVector(up, n.y).addScaledVector(side, n.z)
    n.copy(m)
    return 1
  }
}

// ---------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------

/** A skin of wet stone. `lay` gives the place of the stone at `x` along it and `y` up from the apex, a little before its surface. */
export interface FluidWall { readonly lay: (x: number, y: number, out: THREE.Vector3) => THREE.Vector3; readonly folds: () => number[]; readonly spread: number; readonly up: number; readonly down: number }

/** The surface of one clip, drawn at the moment that `show` is given. It keeps two buffers for each quantity: that of the cache and that of the GPU. */
export class FluidSurface {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly fluid: THREE.BufferAttribute
  private readonly index: THREE.BufferAttribute
  private drawn: FluidFrame | null = null
  /** For each corner, how close to the edge of the stone its triangles come, along the wall `z = 0` and along the wall `x = 0`, in metres. */
  private near: Float32Array | null = null
  private readonly p = new THREE.Vector3()
  private readonly n = new THREE.Vector3()

  constructor(private readonly cache: FluidCache, readonly clip: FluidClip, material: THREE.Material, name: string) {
    // The GPU takes an index only in whole groups of four bytes.
    const corners = clip.maxIndex + (clip.maxIndex % 2)
    const buffer = (size: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(clip.maxVerts * size), size).setUsage(THREE.DynamicDrawUsage)
    this.position = buffer(3)
    this.normal = buffer(3)
    this.fluid = buffer(2)
    this.index = new THREE.BufferAttribute(new Uint16Array(corners), 1).setUsage(THREE.DynamicDrawUsage)
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(this.index)
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('normal', this.normal)
    geometry.setAttribute('fluid', this.fluid)
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.name = name
    // It is never where it was a moment ago, and it is only drawn while its rite is shown.
    this.mesh.frustumCulled = false
  }

  /** The frame that is nearest to `time`. */
  frameAt(time: number): FluidFrame {
    const { frames } = this.clip
    let k = 0
    while (k + 1 < frames.length && Math.abs(frames[k + 1]!.time - time) <= Math.abs(frames[k]!.time - time)) k++
    return frames[k]!
  }

  private measure({ index, place, speed, verts }: FluidFrame, dt: number): Float32Array {
    const near = (this.near ??= new Float32Array(this.clip.maxVerts * 2))
    const { origin, step, speedStep } = this.cache
    near.fill(Infinity, 0, verts * 2)
    for (const side of [0, 1]) {
      const axis = side * 2
      const at = (v: number): number => -(origin[axis]! + place[v * 3 + axis]! * step + speed[v * 3 + axis]! * speedStep * dt)
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!]
        const least = Math.min(at(a), at(b), at(c))
        for (let k = 0; k < 3; k++) { const v = index[i + k]! * 2 + side; if (least < near[v]!) near[v] = least }
      }
    }
    return near
  }

  /**
   * Draw the blood at `time` of the clip. `flat` (0 to 1) presses what clings to the stone onto it, as when the last of it has run off: `press` tells how
   * far a place of the cache lies before the stone and in which direction.
   */
  show(time: number, warp: FluidWarp, size = 1, press: FluidPress | null = null): void {
    const { cache, p, n } = this
    const frame = this.frameAt(time)
    const { origin: [ox, oy, oz], step, deepStep, speedStep } = cache
    const { stone } = this.clip
    // Each frame serves until the middle between it and the next one. There the two are the same way off from what the weight adds, so nothing jumps.
    const dt = clamp(time - frame.time, -0.05, 0.05)
    const near = press || warp.near?.() ? this.measure(frame, dt) : null
    const [position, normal, fluid] = [this.position.array, this.normal.array, this.fluid.array] as [Float32Array, Float32Array, Float32Array]
    for (let i = 0; i < frame.verts; i++) {
      const [a, b] = [i * 3, i * 2]
      const [vx, vy, vz] = [frame.speed[a]! * speedStep, frame.speed[a + 1]! * speedStep, frame.speed[a + 2]! * speedStep]
      p.set(ox + frame.place[a]! * step + vx * dt, oy + frame.place[a + 1]! * step + vy * dt, oz + frame.place[a + 2]! * step + vz * dt)
      // Its speed carries no corner into the stone.
      if (stone === 'edge') { if (p.x < SKIN && p.z < SKIN) { if (p.x > p.z) p.x = SKIN; else p.z = SKIN } }
      else if (stone === 'wall') { p.x = Math.max(p.x, SKIN); p.y = Math.max(p.y, SKIN - FLUID_FLOOR) } else if (stone) p.y = Math.max(p.y, SKIN)
      // Octahedral normal.
      let [nx, ny] = [frame.turn[b]! / 127, frame.turn[b + 1]! / 127]
      const nz = 1 - Math.abs(nx) - Math.abs(ny)
      if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1)]
      n.set(nx, ny, nz).normalize()
      if (near) press?.(p, near[b]!, near[b + 1]!)
      const thick = warp(p, n, near ? near[b]! : 0, near ? near[b + 1]! : 0)
      position[a] = p.x; position[a + 1] = p.y; position[a + 2] = p.z
      normal[a] = n.x; normal[a + 1] = n.y; normal[a + 2] = n.z
      fluid[b] = frame.deep[i]! * deepStep * size * thick
      fluid[b + 1] = Math.min(1, Math.hypot(vx, vy, vz) / 4)
    }
    // Corners that this frame does not use lie on its first one, so that nothing measures a surface that is gone.
    for (let i = frame.verts * 3; i < position.length; i += 3) { position[i] = position[0]!; position[i + 1] = position[1]!; position[i + 2] = position[2]! }
    if (frame !== this.drawn) {
      ;(this.index.array as Uint16Array).set(frame.index)
      this.index.needsUpdate = true
      this.mesh.geometry.setDrawRange(0, frame.index.length)
      this.drawn = frame
    }
    this.position.needsUpdate = this.normal.needsUpdate = this.fluid.needsUpdate = true
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
  }
}

/** The wet stone about the place that the blood strikes. Each place grows dark at the moment at which the solver brought blood there, and dries slowly. */
export class FluidWetStone {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  private readonly color: THREE.BufferAttribute
  private readonly position: THREE.BufferAttribute
  private readonly columns: number
  private lines: number[] = []
  /** The folds for which the skin was laid. null = it was not laid yet, which is not the same as a wall without any fold (''). */
  private folds: string | null = null
  /** How wet each place is, before and after it is made soft. */
  private readonly damp: readonly [Float32Array, Float32Array]

  constructor(private readonly clip: FluidClip, private readonly wet: FluidWet, private readonly wall: FluidWall, material: THREE.Material, name: string) {
    // Some columns are kept for the edges of the stone, so that the skin bends where the stone does.
    this.columns = wet.cols + 8
    this.damp = [new Float32Array(wet.first.length), new Float32Array(wet.first.length)]
    const count = this.columns * wet.rows
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.color = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
    const index: number[] = []
    for (let i = 0; i + 1 < this.columns; i++) for (let j = 0; j + 1 < wet.rows; j++) { const a = i * wet.rows + j; index.push(a, a + wet.rows, a + 1, a + 1, a + wet.rows, a + wet.rows + 1) }
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(new THREE.Uint16BufferAttribute(index, 1))
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('color', this.color)
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.name = name
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
  }

  private build(): void {
    const { wall, wet } = this
    const folds = wall.folds().sort((a, b) => a - b)
    const key = folds.map((x) => x.toFixed(4)).join()
    if (key === this.folds) return
    this.folds = key
    const whole = Array.from({ length: wet.cols }, (_, i) => (wet.x + i * wet.cell) * wall.spread)
    this.lines = [...whole, ...folds.filter((x) => x > whole[0]! && x < whole.at(-1)!)].sort((a, b) => a - b)
    while (this.lines.length < this.columns) this.lines.push(this.lines.at(-1)!)
    this.lines.length = this.columns
    const p = new THREE.Vector3()
    for (const [i, x] of this.lines.entries()) for (let j = 0; j < wet.rows; j++) {
      const y = (wet.y + j * wet.cell) * wall.spread
      wall.lay(x, y > 0 ? ease(y, wall.up) : -ease(-y, wall.down), p)
      this.position.setXYZ(i * wet.rows + j, p.x, p.y, p.z)
    }
    this.position.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }

  /** How long ago each place was struck: `time` is that of the clip, and `before` how long ago the blood of the throw before this one came. */
  show(time: number, before: number, dry: number): void {
    this.build()
    const { wet, wall, clip } = this
    const span = clip.end - clip.impact
    const strength = (first: number, now: number): number => {
      if (first === 255) return 0
      const age = now - (clip.impact - 0.05 + (first / 254) * (span + 0.05))
      return age <= 0 ? 0 : Math.min(1, age / 0.05) * Math.exp(-age / dry)
    }
    const { cols, rows, first } = wet
    const [raw, soft] = this.damp
    for (let k = 0; k < raw.length; k++) raw[k] = Math.max(strength(first[k]!, time), strength(first[k]!, before))
    // Water creeps on in stone, so the edge of what is wet is soft: each place takes part of what its eight neighbours have.
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      let sum = 0
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) sum += (2 - Math.abs(a)) * (2 - Math.abs(b)) * raw[clamp(i + a, 0, cols - 1) * rows + clamp(j + b, 0, rows - 1)]!
      soft[i * rows + j] = sum / 16
    }
    for (const [i, x] of this.lines.entries()) {
      const c = clamp((x / wall.spread - wet.x) / wet.cell, 0, wet.cols - 1)
      const [c0, c1] = [Math.floor(c), Math.min(wet.cols - 1, Math.floor(c) + 1)]
      for (let j = 0; j < wet.rows; j++) {
        // Toward the ends of the skin it fades out, so that no line shows where it ends.
        const a = lerp(soft[c0 * rows + j]!, soft[c1 * rows + j]!, c - c0) * smoothstep(Math.min(c, cols - 1 - c, j, rows - 1 - j), 0, 5)
        // Fresh blood is dark crimson, and what is left of it on the stone is a darker brown.
        this.color.setXYZW(i * wet.rows + j, lerp(0.028, 0.09, a), lerp(0.006, 0.0035, a), lerp(0.005, 0.0045, a), 0.82 * a)
      }
    }
    this.color.needsUpdate = true
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
  }
}

/** What stands in the scene for one rite. `update` draws the moment `t` of the stage. */
export interface FluidPlay { update: (t: number) => void; dispose: () => void }

/**
 * A clip of a cache that is loaded, with its materials. `at` draws one moment of it. `within` is a box about every place to which the blood of the rite may
 * come: the app measures a mesh once and then draws it only where that box is in view, so the box of one moment would hide the blood of the next.
 */
export function playFluid(cache: FluidCache, name: string, clipName: string, into: THREE.Object3D, wall: FluidWall | null, within: THREE.Box3, at: (surface: FluidSurface, wet: FluidWetStone | null, t: number) => void): FluidPlay {
  const clip = cache.clips.find((c) => c.name === clipName)
  if (!clip) throw new Error(`Fluid cache ${cache.rite}: there is no clip "${clipName}"`)
  const mats = takePaint()
  const surface = new FluidSurface(cache, clip, mats.blood, name)
  const wet = wall && clip.wet ? new FluidWetStone(clip, clip.wet, wall, mats.wet, name.replace(':fluid-', ':wet-')) : null
  for (const mesh of wet ? [surface.mesh, wet.mesh] : [surface.mesh]) {
    mesh.geometry.boundingBox = within.clone()
    mesh.geometry.boundingSphere = within.getBoundingSphere(new THREE.Sphere())
    into.add(mesh)
  }
  return {
    update: (t) => at(surface, wet, t),
    dispose() {
      surface.dispose()
      wet?.dispose()
      leavePaint()
    },
  }
}

/**
 * Presses what clings to the two walls of the cache onto them: `flat` 0 leaves it as it is, and 1 leaves nothing of it. A triangle that goes round the edge
 * shrinks toward the edge as a whole, or else it would cut the edge off.
 */
export const pressOnCorner = (flat: number): FluidPress => (p, nearX, nearZ) => {
  const keep = 1 - flat
  if (p.x > 0 || (nearX <= 0 && p.z > 0)) p.x *= keep
  if (p.z > 0 || (nearZ <= 0 && p.x > 0)) p.z *= keep
}

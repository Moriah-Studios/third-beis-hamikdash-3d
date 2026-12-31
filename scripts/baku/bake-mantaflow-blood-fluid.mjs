#!/usr/bin/env node
/**
 * Bakes the flowing blood of the Korbanos: real FLIP liquid, solved by Mantaflow in Blender 5.3, packed for the browser.
 *
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs                 bake the three rites and write public/models/fluid/*.bin
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs --only=hazaah   one rite
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs --pack          pack the frames of the last bake again, without Blender
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs --calibrate     four small scenes whose outcome is known: a throw, a wet wall, a film and a thread
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs --out=<dir>     write somewhere else, e.g. to compare two bakes
 *   node scripts/baku/bake-mantaflow-blood-fluid.mjs --threads=0     on all cores
 *
 * On one thread, as is the default, two bakes with the same Blender on the same machine give the same files, byte for byte. On more threads the order of the
 * sums changes: the blood moves by some micrometres, and the triangles are cut in another way.
 *
 * Blender is `BLENDER_BIN`, or `blender` on the PATH. The solver keeps its files in `--work` (default: a folder in the temporary directory of the system).
 * `mantaflow-blood-fluid.py` holds the scenes and the solver, this file their numbers and the format. `src/builders/bloodFluidCache.ts` reads what is written.
 *
 * The three rites:
 *   zerikah    the blood leaves the lip of the Mizrak as a sheet, strikes the very edge of the altar and goes round it on both walls, below the red
 *              line: "two gifts that are four", like the letter Gam (Zevachim 53b).
 *   shefichah  `wall`: the one gift of the Bechor, the Ma'aser and the Pesach, poured on the wall above the Yesod (Zevachim 56b-57a).
 *              `floor`: the rest of the blood, poured on the top of the Yesod (Zevachim 47a, 53a). Both run without an end.
 *   hazaah     one drop-shaped jet that leaves a finger and comes apart (Vayikra 4:6, 16:14), in the frame that falls with it.
 *
 * Copyright (C) the authors of this repository. Licensed under GPL-3.0-or-later. The same is written in each .bin file.
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import zlib from 'node:zlib'
import { MeshoptEncoder } from 'meshoptimizer'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const { values: args } = parseArgs({ options: {
  only: { type: 'string' }, pack: { type: 'boolean', default: false }, calibrate: { type: 'boolean', default: false },
  work: { type: 'string', default: path.join(os.tmpdir(), 'mikdash-blood-fluid') }, out: { type: 'string', default: path.join(ROOT, 'public/models/fluid') },
  threads: { type: 'string', default: '1' }, voxel: { type: 'string' },
} })

/** Blood of a lamb at 38 degrees: density kg/m^3, dynamic viscosity Pa s, surface tension N/m. */
const BLOOD = { density: 1060, viscosity: 0.004, surfaceTension: 0.058 }
const SOLVER = {
  ...BLOOD, fps: 30, cfl: 4, substeps: [2, 12], particleRadius: 0.85, particleMin: 4, meshScale: 1, meshRadius: 1.5, meshSmooth: [1, 1],
  // Blender hands 24/25 of an initial velocity to the solver (`--calibrate`).
  velocityGain: 25 / 24,
  laplacian: 2, smallest: 4e-8, mostParts: 60, triangles: 3000, areaPerTriangle: 0.00012, clip: null, solid: [], first: 1,
}
const H = Math.SQRT1_2

/** `turn` takes a place from the solver (x along the throw, z up) to the frame of the cache (y up). */
const RITES = {
  zerikah: [{
    name: 'corner', scene: 'zerikah', voxel: 0.011, frames: 77, substeps: [1, 12], solid: 'wedge', domain: [[-1.8, -0.42, -0.72], [0.42, 0.42, 0.42]],
    turn: ([x, y, z]) => [-H * (x + y), z, -H * (x - y)],
    from: [-1.627, 0, -0.24], impact: 0.585, calm: 1, stone: 'edge',
    film: {
      from: 0.66, to: 0.84, thick: 0.00045, reach: 0.025, box: [[-0.12, -1, -1], [1, 1, 1]], slip: 0.4,
      runs: [[-0.292, -0.272], [-0.208, -0.19], [-0.137, -0.112], [-0.062, -0.043], [0.026, 0.05], [0.1, 0.118], [0.166, 0.192], [0.246, 0.264]],
    },
    params: { lip: [-1.627, 0, -0.24], lasts: 0.3, width: 0.088, thick: 0.024, back: 0.03, over: 0.014, aim: [0, 0, 0], flights: [0.57, 0.6], emit: 0.14, strips: 9, fan: 0.1, lag: 0.012, rough: 0.025, cling: 16, skin: 0.03 },
    wet: { from: [-0.46, -0.72], to: [0.46, 0.3], cell: 0.02, wall: 'corner' },
  }],
  shefichah: [{
    name: 'wall', scene: 'shefichah', voxel: 0.006, frames: 38, solid: [['x', 0], ['z', -0.36]], domain: [[-0.33, -0.19, -0.39], [0.03, 0.19, 0.37]],
    turn: ([x, y, z]) => [-x, z, y],
    from: [-0.286, 0, 0.32], impact: 0.255, smallest: 2e-8, areaPerTriangle: 0.00005, loop: { after: 0.65, frames: 16 }, rim: { y: -0.36, radius: 0.15 }, stone: 'wall',
    film: { from: 0, to: 0, thick: 0.001, reach: 0.01, box: [[-0.15, -1, -1], [1, 1, 1]] },
    params: { lip: [-0.286, 0, 0.32], tilt: 0.7, floor: -0.36, wall: 0, basin: 0.15, source: [0.05, 0.015, 0.02], over: 0.006, launch: [1.12, 0, 0], round: 16, waver: 0.12, sway: 0.09 },
    wet: { from: [-0.18, -0.36], to: [0.18, 0.14], cell: 0.02, wall: 'flat' },
  }, {
    name: 'floor', scene: 'shefichah', voxel: 0.006, frames: 38, solid: [['z', 0]], domain: [[-0.24, -0.16, -0.03], [0.16, 0.16, 0.78]],
    turn: ([x, y, z]) => [-x, z, y],
    from: [-0.17, 0, 0.7], impact: 0.378, smallest: 2e-8, areaPerTriangle: 0.00005, loop: { after: 0.65, frames: 16 }, rim: { y: 0, radius: 0.125 }, stone: 'floor',
    film: { from: 0, to: 0, thick: 0.001, reach: 0.01, box: [[-1, -1, -1], [1, 1, 0.1]] },
    params: { lip: [-0.17, 0, 0.7], tilt: 0.7, floor: 0, wall: null, basin: 0.125, source: [0.06, 0.016, 0.02], over: 0.006, launch: [0.45, 0, 0], round: 16, waver: 0.12, sway: 0.05 },
  }],
  hazaah: [{
    name: 'flick', scene: 'hazaah', voxel: 0.002, frames: 24, domain: [[-0.32, -0.034, -0.034], [0.03, 0.034, 0.034]],
    turn: ([x, y, z]) => [x, z, -y],
    from: [0, 0, 0], impact: 0, substeps: [8, 24], particleRadius: 0.95, smallest: 2e-9, areaPerTriangle: 0.000006,
    params: { long: 0.12, head: 0.0085, neck: 0.0039, slices: 11, slower: 0.3, sway: 0.003, swing: 0.03 },
  }],
}

const LICENSE = 'GPL-3.0-or-later'
const comment = (rite) => `SPDX-License-Identifier: ${LICENSE}\nKorbanos ${rite}: Mantaflow FLIP liquid simulation, made with Blender by scripts/baku/bake-mantaflow-blood-fluid.mjs of this repository.`

// ---------------------------------------------------------------------------
// Blender
// ---------------------------------------------------------------------------

function blender() {
  if (process.env.BLENDER_BIN) return process.env.BLENDER_BIN
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    const file = path.join(dir, 'blender')
    if (dir && fs.existsSync(file)) return file
  }
  throw new Error('Blender 5.3 is needed: set BLENDER_BIN to its program, or put it on the PATH')
}

function simulate(job) {
  fs.rmSync(job.out, { recursive: true, force: true })
  fs.mkdirSync(job.out, { recursive: true })
  const file = path.join(job.out, 'job.json')
  fs.writeFileSync(file, JSON.stringify(job, null, 1))
  const began = Date.now()
  return new Promise((resolve, reject) => {
    const child = execFile(blender(), ['-b', '-t', args.threads, '--factory-startup', '-P', path.join(HERE, 'mantaflow-blood-fluid.py'), '--', file], { maxBuffer: 1 << 28 }, (error, stdout, stderr) => {
      fs.writeFileSync(path.join(job.out, 'blender.log'), stdout + stderr)
      // Blender ends well even when its script did not.
      if (error || !/^done$/m.test(stdout)) return reject(new Error(`${job.name}: the bake failed, see ${path.join(job.out, 'blender.log')}\n${(stdout + stderr).slice(-1500)}`))
      console.log(`${job.name}: solved in ${((Date.now() - began) / 1000).toFixed(0)} s`)
      resolve()
    })
    child.stdin?.end()
  })
}

const jobOf = (rite, clip) => ({ ...SOLVER, ...clip, turn: undefined, name: `${rite}-${clip.name}`, voxel: args.voxel ? Number(args.voxel) : clip.voxel, out: path.join(args.work, `${rite}-${clip.name}`) })

// ---------------------------------------------------------------------------
// The frames of a clip
// ---------------------------------------------------------------------------

/** The frames that Blender wrote, turned into the frame of the cache. */
function readClip(rite, clip) {
  const dir = path.join(args.work, `${rite}-${clip.name}`)
  const record = JSON.parse(fs.readFileSync(path.join(dir, 'frames.json'), 'utf8'))
  const frames = record.frames.map((f) => {
    const data = fs.readFileSync(path.join(dir, f.file))
    const at = (offset, count, Type) => new Type(data.buffer.slice(data.byteOffset + offset, data.byteOffset + offset + count * 4))
    const [p, v] = [at(0, f.verts * 3, Float32Array), at(f.verts * 12, f.verts * 3, Float32Array)]
    const [place, speed] = [new Float64Array(f.verts * 3), new Float64Array(f.verts * 3)]
    for (let i = 0; i < f.verts * 3; i += 3) {
      place.set(clip.turn([p[i], p[i + 1], p[i + 2]]), i)
      speed.set(clip.turn([v[i], v[i + 1], v[i + 2]]), i)
    }
    return { time: f.time, place, speed, deep: at(f.verts * 24, f.verts, Float32Array), index: at(f.verts * 28, f.tris * 3, Uint32Array) }
  })
  return { frames: clip.loop ? rimmed(clip, loopOf(clip, frames)) : clip.solid === 'wedge' ? steered(settled(clip, thinned(clip, frames))) : frames, blender: record.blender, hash: record.hash }
}

const volumeOf = ({ place: p, index }) => {
  let sum = 0
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])
  }
  return sum / 6
}

/**
 * The surface that the solver draws about its particles is never thinner than a cell, but blood that spreads on a wall is. So what lies on the two walls of
 * the corner is pressed onto them until there is as much blood as was thrown. What is more than 9 cm before them is left as it is.
 */
function settled(clip, frames) {
  const thrown = Math.max(...frames.filter((f) => f.time < clip.impact).map(volumeOf))
  const ease = (x) => { const t = Math.min(1, Math.max(0, (x - 0.03) / 0.06)); return t * t * (3 - 2 * t) }
  let least = 1
  for (const f of frames) {
    if (f.time < clip.impact) continue
    // What has run out of the space of the solver is no reason to let the rest grow again.
    const whole = { place: f.place }
    f.place = pressed(whole.place, least, ease)
    for (let k = 0; k < 8 && volumeOf(f) > thrown * 1.02; k++) {
      least *= Math.max(0.7, thrown / volumeOf(f))
      f.place = pressed(whole.place, least, ease)
    }
    before(f.place, f.index)
    f.deep = f.deep.map((deep, i) => { const far = ease(Math.max(whole.place[i * 3], whole.place[i * 3 + 2])); return deep * (least + (1 - least) * far) })
  }
  return frames
}
const pressed = (place, share, ease) => {
  const out = place.slice()
  const near = (x) => x * (share + (1 - share) * ease(x))
  for (let i = 0; i < out.length; i += 3) {
    if (out[i] > 0) out[i] = near(out[i])
    if (out[i + 2] > 0) out[i + 2] = near(out[i + 2])
  }
  return out
}

/**
 * Where the blood runs on over the floor the bake does not follow it. There its edge is made to thin out to nothing, as that of a pool does. In the corner
 * between the wall and the floor the solver leaves one cell empty, so the lower edge of what runs down the wall is drawn down into the pool.
 */
function rimmed({ rim, wet }, frames) {
  for (const f of frames) for (let i = 0; i < f.place.length; i += 3) {
    if (wet && f.place[i] < 0.016) {
      const above = f.place[i + 1] - rim.y
      if (above > 0.0125 && above < 0.05) f.place[i + 1] = rim.y + 0.002 + ((above - 0.0125) * 0.048) / 0.0375
    }
    const [high, far] = [f.place[i + 1] - rim.y, Math.hypot(f.place[i], f.place[i + 2])]
    if (high <= 0 || high > 0.05) continue
    const t = Math.min(1, Math.max(0, (rim.radius - far) / 0.045))
    const keep = 1 - (1 - Math.sqrt(t * (2 - t))) * (1 - Math.min(1, Math.max(0, high - 0.03) / 0.02))
    f.place[i + 1] = rim.y + Math.max(0.0004, high * keep)
    f.deep[i / 3] *= Math.max(0.1, keep)
  }
  return frames
}

/** Moves each side of a triangle that would cut through the edge of the stone (x < 0 and z < 0) out until it goes round it. */
function before(place, index) {
  const gap = 0.0016
  for (let round = 0, moved = 1; round < 60 && moved; round++) {
    moved = 0
    for (let i = 0; i < index.length; i++) {
      const [a, b] = [index[i] * 3, index[i % 3 === 2 ? i - 2 : i + 1] * 3]
      const [da, db] = [place[a] - place[a + 2], place[b] - place[b + 2]]
      if (da * db >= 0) continue
      const t = da / (da - db)
      const inside = gap - (place[a] + (place[b] - place[a]) * t)
      if (inside <= 1e-7) continue
      moved++
      for (const at of [a, a + 2, b, b + 2]) place[at] += inside
    }
  }
  return place
}

/**
 * Between two frames the player moves each corner on with its speed. What is just about to strike would then go into the stone. So the speeds are changed
 * until every triangle stays before the edge as far as it is moved: half the way to the next frame, and half the way back to the last one.
 */
function steered(frames) {
  frames.forEach((f, k) => {
    const [on, back] = [((frames[k + 1]?.time ?? f.time) - f.time) / 2, ((frames[k - 1]?.time ?? f.time) - f.time) / 2]
    for (let round = 0; round < 4; round++) for (const dt of [on, back]) {
      if (!dt) continue
      const moved = f.place.map((x, i) => x + f.speed[i] * dt)
      for (let i = 0; i < moved.length; i += 3) if (moved[i] < 0.0006 && moved[i + 2] < 0.0006) moved[moved[i] > moved[i + 2] ? i : i + 2] = 0.0006
      before(moved, f.index)
      f.speed = f.speed.map((_, i) => (moved[i] - f.place[i]) / dt)
    }
    // Where a triangle would still cut the edge on its way, its corners are slowed down until it does not. Standing still it never does.
    for (let round = 0; round < 40; round++) {
      const slow = new Set()
      for (const dt of [on, on / 2, back / 2, back]) {
        const at = (v, k) => f.place[v * 3 + k] + f.speed[v * 3 + k] * dt
        for (let t = 0; t < f.index.length; t++) {
          const [a, b] = [f.index[t], f.index[t % 3 === 2 ? t - 2 : t + 1]]
          if (Math.max(at(a, 0), at(a, 2)) < 0) slow.add(a)
          // The place of the side of a triangle that lies on the plane between the two walls.
          const [p, q] = [at(a, 0) - at(a, 2), at(b, 0) - at(b, 2)]
          if (p * q < 0 && at(a, 0) + ((at(b, 0) - at(a, 0)) * p) / (p - q) < Math.min(0, edgeOf(f, a, b)) + 0.0002) slow.add(a).add(b)
        }
      }
      if (!slow.size) break
      for (const v of slow) for (const k of [0, 2]) f.speed[v * 3 + k] *= round < 39 ? 0.75 : 0
    }
  })
  return frames
}
/** How far before the edge the side from `a` to `b` passes in the frame itself, in metres. */
const edgeOf = (f, a, b) => {
  const [p, q] = [a, b].map((v) => f.place[v * 3] - f.place[v * 3 + 2])
  return p * q < 0 ? f.place[a * 3] + ((f.place[b * 3] - f.place[a * 3]) * p) / (p - q) : 0
}

/** The frames that are kept: all of them, or from `clip.calm` seconds on only each second one, when the blood runs so slowly that its own speed fills the gap. */
const thinned = (clip, frames) => frames.filter((f, k) => clip.calm === undefined || f.time < clip.calm || k % 2 === 0)

/** For blood that runs without an end: `loop.frames` frames, whose last one goes over into the first one with the least change. */
function loopOf(clip, frames) {
  const { after, frames: long } = clip.loop
  // How much blood there is in each cube of 3 cm.
  const cells = frames.map((f) => {
    const map = new Map()
    for (let t = 0; t < f.index.length; t += 3) {
      const [a, b, c] = [f.index[t] * 3, f.index[t + 1] * 3, f.index[t + 2] * 3]
      const at = (k) => (f.place[a + k] + f.place[b + k] + f.place[c + k]) / 3
      const [u, v] = [0, 1].map((e) => [0, 1, 2].map((k) => f.place[(e ? c : b) + k] - f.place[a + k]))
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
      const key = [0, 1, 2].map((k) => Math.floor(at(k) / 0.03)).join()
      map.set(key, (map.get(key) ?? 0) + area)
    }
    return map
  })
  const unlike = (a, b) => { let sum = 0; for (const key of new Set([...a.keys(), ...b.keys()])) sum += Math.abs((a.get(key) ?? 0) - (b.get(key) ?? 0)); return sum }
  let best = null
  for (let i = frames.findIndex((f) => f.time >= after); i + long < frames.length; i++) {
    // The frame after the last one is what the first one stands for.
    const score = unlike(cells[i], cells[i + long])
    if (!best || score < best.score) best = { score, i, j: i + long }
  }
  console.log(`  ${clip.name}: goes round from ${frames[best.j].time.toFixed(2)} s to ${frames[best.i].time.toFixed(2)} s, ${best.j - best.i} frames`)
  const start = frames[best.i].time
  return frames.slice(best.i, best.j).map((f) => ({ ...f, time: f.time - start }))
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Normals that are the mean of the faces about a corner, each as heavy as its angle there. */
function normalsOf(place, index) {
  const out = new Float64Array(place.length)
  const at = (i) => [place[i * 3], place[i * 3 + 1], place[i * 3 + 2]]
  for (let t = 0; t < index.length; t += 3) {
    const p = [0, 1, 2].map((k) => at(index[t + k]))
    const n = cross(p[1].map((x, k) => x - p[0][k]), p[2].map((x, k) => x - p[0][k]))
    const long = Math.hypot(...n) || 1
    for (let k = 0; k < 3; k++) {
      const [u, v] = [p[(k + 1) % 3], p[(k + 2) % 3]].map((q) => q.map((x, m) => x - p[k][m]))
      const angle = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1))))
      for (let m = 0; m < 3; m++) out[index[t + k] * 3 + m] += (n[m] / long) * angle
    }
  }
  return out
}

const octahedral = (x, y, z) => {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1
  let [u, v] = [x / sum, y / sum]
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]
  return [Math.round(u * 127), Math.round(v * 127)]
}

/** When the blood first came to each place of the wall. The place along the corner is `x - z`: to the right of him who looks at it. */
function wetOf(clip, frames) {
  if (!clip.wet) return null
  const { from, to, cell, wall } = clip.wet
  const [cols, rows] = [0, 1].map((k) => Math.round((to[k] - from[k]) / cell) + 1)
  const first = new Uint8Array(cols * rows).fill(255)
  const [began, end] = [clip.impact - 0.05, frames.at(-1).time]
  const near = 0.011
  for (const f of frames) {
    const value = Math.max(0, Math.min(254, Math.round(((f.time - began) / (end - began)) * 254)))
    const mark = (x, y, z) => {
      const [before, along] = wall === 'corner' ? [Math.max(x, z), x - z] : [x, -z]
      if (before > near) return
      const [c, r] = [Math.round((along - from[0]) / cell), Math.round((y - from[1]) / cell)]
      if (c >= 0 && c < cols && r >= 0 && r < rows) first[c * rows + r] = Math.min(first[c * rows + r], value)
    }
    for (let t = 0; t < f.index.length; t += 3) {
      const p = [0, 1, 2].map((k) => f.index[t + k] * 3)
      for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) mark(...[0, 1, 2].map((k) => (f.place[p[0] + k] * a + f.place[p[1] + k] * b + f.place[p[2] + k] * (4 - a - b)) / 4))
    }
  }
  // A place that was skipped between wet ones is wet too.
  const round = first.slice()
  for (let c = 1; c + 1 < cols; c++) for (let r = 1; r + 1 < rows; r++) {
    const about = [first[(c - 1) * rows + r], first[(c + 1) * rows + r], first[c * rows + r - 1], first[c * rows + r + 1]].filter((x) => x < 255).sort((a, b) => a - b)
    if (first[c * rows + r] === 255 && about.length > 1) round[c * rows + r] = about[1]
  }
  return { cols, rows, x: from[0], y: from[1], cell, first: round }
}

// ---------------------------------------------------------------------------
// The file
// ---------------------------------------------------------------------------

const zigzag = (d) => ((d << 1) ^ (d >> 31)) & 0xffff
const [STEP, DEEP, SPEED] = [0.0002, 0.0002, 0.05]

/** Pack the clips of a rite. `parseFluidCache` in src/builders/bloodFluidCache.ts reads just this. */
export function packFluid(rite, clips, about) {
  let low = [Infinity, Infinity, Infinity]
  for (const { frames } of clips) for (const f of frames) for (let i = 0; i < f.place.length; i++) low[i % 3] = Math.min(low[i % 3], f.place[i])
  low = low.map((x) => Math.floor(x / STEP) * STEP)
  const [heads, blocks] = [[], []]
  for (const { clip, frames } of clips) {
    const verts = frames.reduce((n, f) => n + f.deep.length, 0)
    const corners = frames.reduce((n, f) => n + f.index.length, 0)
    const wide = [0, 1, 2].map(() => new Uint8Array(verts * 2))
    const narrow = Array.from({ length: 6 }, () => new Uint8Array(verts))
    const index = new Uint8Array(corners * 2)
    let [v0, c0] = [0, 0]
    const [last3, last6] = [[0, 0, 0], [0, 0, 0, 0, 0, 0]]
    for (const f of frames) {
      const n = f.deep.length
      if (n > 65535) throw new Error(`${rite}: a frame has more corners than an index of 16 bits can name`)
      const normal = normalsOf(f.place, f.index)
      // Triangles in an order in which each uses the corners of the one before it, and corners in the order in which they are first used.
      const order = Uint32Array.from(f.index)
      const [remap, used] = MeshoptEncoder.reorderMesh(order, true, true)
      if (used !== n) throw new Error(`${rite}: ${n - used} corners belong to no triangle`)
      for (let i = 0; i < n; i++) {
        const j = v0 + remap[i]
        for (let k = 0; k < 3; k++) {
          const q = Math.round((f.place[i * 3 + k] - low[k]) / STEP)
          if (q < 0 || q > 65535) throw new Error(`${rite}: a corner lies outside the grid`)
          wide[k][j] = q & 255
          wide[k][verts + j] = q >> 8
        }
        const [u, v] = octahedral(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2])
        const small = [u, v, Math.min(255, Math.max(1, Math.round(f.deep[i] / DEEP))), ...[0, 1, 2].map((k) => Math.max(-127, Math.min(127, Math.round(f.speed[i * 3 + k] / SPEED))))]
        small.forEach((x, k) => { narrow[k][j] = x & 255 })
      }
      let next = 0
      order.forEach((corner, i) => {
        const back = next - corner
        if (back < 0) throw new Error(`${rite}: a corner is used before its turn`)
        if (back === 0) next++
        index[c0 + i] = back & 255
        index[corners + c0 + i] = back >> 8
      })
      v0 += n
      c0 += f.index.length
    }
    // Differences from the corner before.
    for (const [k, stream] of wide.entries()) for (let j = 0; j < verts; j++) {
      const q = stream[j] | (stream[verts + j] << 8)
      const z = zigzag(((q - last3[k] + 32768) & 0xffff) - 32768)
      last3[k] = q
      stream[j] = z & 255
      stream[verts + j] = z >> 8
    }
    for (const [k, stream] of narrow.entries()) for (let j = 0; j < verts; j++) { const q = stream[j]; stream[j] = (q - last6[k]) & 255; last6[k] = q }
    const wet = wetOf(clip, frames)
    heads.push({
      name: clip.name, from: clip.turn(clip.from).map((x) => +x.toFixed(5)), rise: clip.rise ?? (9.81 * clip.impact ** 2) / 8, impact: clip.impact, end: clip.loop ? frames.at(-1).time + 1 / (clip.fps ?? SOLVER.fps) : frames.at(-1).time, loop: !!clip.loop, stone: clip.stone ?? null,
      times: frames.map((f) => +f.time.toFixed(5)), verts: frames.map((f) => f.deep.length), tris: frames.map((f) => f.index.length / 3),
      wet: wet && { cols: wet.cols, rows: wet.rows, x: wet.x, y: wet.y, cell: wet.cell },
    })
    blocks.push(...wide, ...narrow, index, ...(wet ? [wet.first] : []))
  }
  const header = {
    rite, license: LICENSE, generator: 'scripts/baku/bake-mantaflow-blood-fluid.mjs', solver: 'Mantaflow FLIP', blender: about.blender, blenderHash: about.hash,
    physics: { ...BLOOD, flipRatio: 0.97, gravity: rite === 'hazaah' ? 0 : 9.81, voxels: clips.map((c) => c.voxel), fps: clips.map((c) => c.clip.fps ?? SOLVER.fps) },
    origin: low.map((x) => +x.toFixed(4)), step: STEP, deepStep: DEEP, speedStep: SPEED, clips: heads,
  }
  const text = Buffer.from(JSON.stringify(header))
  const size = Buffer.alloc(4)
  size.writeUInt32LE(text.length)
  return gzip(Buffer.concat([Buffer.from('MKFLIP01'), size, text, ...blocks]), comment(rite))
}

/** One gzip member whose header says in plain text what this file is and under which licence it stands. It holds no date, so the same frames give the same file. */
function gzip(data, note) {
  const head = Buffer.from([0x1f, 0x8b, 8, 16, 0, 0, 0, 0, 2, 255])
  const tail = Buffer.alloc(8)
  tail.writeUInt32LE(zlib.crc32(data), 0)
  tail.writeUInt32LE(data.length, 4)
  return Buffer.concat([head, Buffer.from(`${note}\0`, 'latin1'), zlib.deflateRawSync(data, { level: 9, memLevel: 9 }), tail])
}

// ---------------------------------------------------------------------------

/** Four small scenes whose outcome is known, to see that the solver still does what the scenes of the rites count on. */
async function calibrate() {
  const wall = { film: { from: 0, to: 0, thick: 0.0005, reach: 0.025, box: [[-0.1, -1, -1], [0.1, 1, 1]] } }
  const scenes = {
    fall: { scene: 'fall', voxel: 0.01, frames: 14, domain: [[-0.1, -0.15, -0.55], [1.1, 0.15, 0.25]], params: { at: [0, 0, 0], launch: [2, 0, 1] } },
    pull: { scene: 'fall', voxel: 0.01, frames: 4, domain: [[-0.5, -0.15, -0.55], [0.2, 0.15, 0.15]], params: { at: [0, 0, 0], launch: [0, 0, 0], cling: 16 } },
    film: { scene: 'fall', voxel: 0.01, frames: 16, domain: [[-0.12, -0.12, -0.4], [0.05, 0.12, 0.1]], ...wall, params: { at: [-0.01, 0, 0], half: [0.01, 0.03, 0.03], launch: [0, 0, 0], wall: 0 } },
    thread: { scene: 'hazaah', voxel: 0.0025, frames: 10, substeps: [6, 20], domain: [[-0.12, -0.03, -0.03], [0.04, 0.03, 0.03]], params: { long: 0.08, head: 0.006, neck: 0.006, slices: 4, slower: 0, sway: 0, swing: 0 } },
  }
  const way = Object.fromEntries(await Promise.all(Object.entries(scenes).map(async ([name, scene]) => {
    const job = { ...SOLVER, ...scene, name, calibrate: true, out: path.join(args.work, `calibrate-${name}`) }
    await simulate(job)
    return [name, JSON.parse(fs.readFileSync(path.join(job.out, 'fall.json'), 'utf8')).map((p, k) => p && { t: k / job.fps, x: p[0], z: p[2], low: p[4], high: p[5] }).filter(Boolean)]
  })))
  /** The mean acceleration (or, with `once`, the speed) of a quantity between two frames. */
  const change = (list, key, from, to) => (list[to][key] - list[from][key]) / (list[to].t - list[from].t)
  const twice = (list, key, from, to) => { const m = (from + to) >> 1; return (change(list, key, m, to) - change(list, key, from, m)) / ((list[to].t - list[from].t) / 2) }
  const { density, viscosity, surfaceTension } = BLOOD
  console.log(`thrown at 2 m/s it goes ${change(way.fall, 'x', 2, 10).toFixed(2)} m/s across, and falls with ${(-twice(way.fall, 'z', 2, 10)).toFixed(2)} m/s^2 (9.81)`)
  console.log(`a wet wall that shall draw with 16 m/s^2 draws with ${(-twice(way.pull, 'x', 0, 2)).toFixed(2)}`)
  console.log(`a film of 0.5 mm runs down with ${(-change(way.film, 'z', 6, 14)).toFixed(2)} m/s (${((9.81 * density * 0.0005 ** 2) / (3 * viscosity)).toFixed(2)})`)
  console.log(`an end of a thread of 6 mm draws in with ${(-(change(way.thread, 'high', 2, 8) - change(way.thread, 'low', 2, 8)) / 2).toFixed(3)} m/s (${Math.sqrt((2 * surfaceTension) / (density * 0.006)).toFixed(3)} at last)`)
}

async function main() {
  if (args.calibrate) return calibrate()
  await MeshoptEncoder.ready
  fs.mkdirSync(args.out, { recursive: true })
  let total = 0
  for (const [rite, clips] of Object.entries(RITES)) {
    const file = path.join(args.out, `korbanos_${rite}_flip.bin`)
    if (!args.only || args.only.split(',').includes(rite)) {
      if (!args.pack) for (const clip of clips) await simulate(jobOf(rite, clip))
      const read = clips.map((clip) => ({ clip, voxel: args.voxel ? Number(args.voxel) : clip.voxel, ...readClip(rite, clip) }))
      fs.writeFileSync(file, packFluid(rite, read, read[0]))
      for (const { clip, frames } of read) console.log(`  ${rite}/${clip.name}: ${frames.length} frames, ${Math.max(...frames.map((f) => f.index.length / 3))} triangles at most, ${frames.reduce((n, f) => n + f.index.length / 3, 0)} in all`)
    }
    if (fs.existsSync(file)) { const { size } = fs.statSync(file); total += size; console.log(`${path.basename(file)}: ${(size / 1024).toFixed(0)} KB`) }
  }
  console.log(`together ${(total / 1024).toFixed(0)} KB`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()

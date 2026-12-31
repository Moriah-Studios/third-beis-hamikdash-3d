#!/usr/bin/env node
/**
 * Mikdash Organic Forge v2 — Cycle 21 Track 21A (Batch 3A): the bull, the lamb and the ram that are brought as korbanos.
 *   - `assets-src/models/korban_bull_sculpt.glb`  an ox of the Land: hump, dewlap, level horns, cloven hooves, a tail with a tuft
 *   - `assets-src/models/korban_lamb_sculpt.glb`  a yearling Awassi lamb: locks of wool, tan face, the broad fat tail of Vayikra 3:9
 *   - `assets-src/models/korban_ram_sculpt.glb`   a grown Awassi ram: thick fleece, ribbed horns wound like a shofar, the same broad tail
 *
 * Clean-room GPL-3.0-or-later pipeline in Blender 5.3.1, shaped after the reference sheets `korban_bull_45.jpg`, `korban_lamb_45.jpg` and
 * `korban_ram_45.jpg`. Every animal is tamim (Vayikra 22:20-24): both sides alike, clear eyes, whole ears, horns and toes, no scar or mark. No wreath,
 * no gold and no collar is part of the files; the app adds the wreath and the gold of Bikkurim 3:3.
 *
 * How an animal is made:
 *   1. Shape. Bones, muscles, folds, lids, nostrils and lips are bodies and furrows in one field of distances, joined smoothly.
 *   2. Cage. One closed net of quads runs from the rump to the muzzle. Legs, ears, tail, eyes and horns grow out of openings in it, so nothing is stuck on
 *      and nothing can come loose. The net lies on the field and is evened out along it. Eyes, hooves and horns are cut out of the same net at the end, for
 *      they need a material of their own, and share every corner of the cut with the coat.
 *   3. Fine skin. The cage is subdivided four times (about 1.4 million corners) and laid on the field again. Thousands of single locks of wool, short hair along
 *      its growth, folds of the neck, the ribs of the ram's horn and the growth rings of the hooves are raised on it, and it is painted.
 *   4. Pictures. Cycles bakes colour, relief, roughness and shade of the fine skin at 2048 points. The relief is told in the axes that three.js finds for each
 *      triangle. The face has more than 2.5 times as many points to a centimetre as the body.
 *   5. Bones. The twenty joints of the files before this one, at the same places: sixteen, and a hoof on each leg, without which `createAnimalGait` moves nothing.
 *      Both legs of a pair share the skin between them evenly, so the belly does not fold when they pass each other.
 *   6. Joinery. The files for the web keep places on a grid of 14 bits for each mesh. Corners that coat and horn share move by less than a millimetre to places that are
 *      on both grids. A few hidden faces of half a millimetre keep the corners that must stay through the simplifier of the small file.
 *
 * Blender is found by the variable BLENDER, or as `blender` in the PATH. All three take about a quarter of an hour on eight cores, and the same source gives the same bytes.
 *
 *   node scripts/baku/author-forge-v2-batch3a-bull-lamb-ram.mjs [--only=bull,lamb,ram] [--out=assets-src/models] [--draft] [--look=folder for pictures of the fine skin]
 *   node scripts/compile-hero-assets.mjs --only=korban_bull_sculpt,korban_lamb_sculpt,korban_ram_sculpt
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Document, NodeIO } from '@gltf-transform/core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GENERATOR = 'scripts/baku/author-forge-v2-batch3a-bull-lamb-ram.mjs (Blender 5.3)';
const COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const KINDS = ['bull', 'lamb', 'ram'];

/** Each joint: its parent, its place in the parent, its turn (a quaternion), and where it stands in the world at rest. */
const JOINTS = {
  bull: [
    ['root', 'bull_rig', [0, 0, 0], [0, 0, 0, 1], [0, 0, 0]],
    ['spine', 'root', [0, 1.02, -0.74], [0.746172, 0, 0, 0.665753], [0, 1.02, -0.74]],
    ['chest', 'spine', [0, 0.704557, 0], [-0.125548, 0, 0, 0.992088], [0, 0.94, -0.04]],
    ['leg_FL_upper', 'chest', [0.12, 0.57999, 0.040149], [0.713332, 0.083111, 0.005742, 0.695858], [0.12, 0.98, 0.54]],
    ['leg_FL_lower', 'leg_FL_upper', [0, 0.587814, 0], [0.094526, -0.062428, 0.066328, 0.991347], [0.185, 0.4, 0.61]],
    ['leg_FL_hoof', 'leg_FL_lower', [0, 0.260785, 0], [-0.153547, 0.006146, -0.004866, 0.98811], [0.182, 0.14, 0.59]],
    ['leg_FR_upper', 'chest', [-0.12, 0.57999, 0.040149], [0.713332, -0.083111, -0.005742, 0.695858], [-0.12, 0.98, 0.54]],
    ['leg_FR_lower', 'leg_FR_upper', [0, 0.587814, 0], [0.094526, 0.062428, -0.066328, 0.991347], [-0.185, 0.4, 0.61]],
    ['leg_FR_hoof', 'leg_FR_lower', [0, 0.260785, 0], [-0.153547, -0.006146, 0.004866, 0.98811], [-0.182, 0.14, 0.59]],
    ['neck', 'chest', [0, 0.747099, 0], [-0.118483, 0, 0, 0.992956], [0, 1.04275, 0.7]],
    ['head', 'neck', [0, 0.343508, 0], [0.632664, -0.254361, -0.048324, 0.729864], [0, 1.16873, 1.01957]],
    ['ear_L', 'head', [0.040058, -0.035621, -0.085406], [0.623102, 0.576437, -0.528167, 0.022457], [0.08057, 1.214, 1.0599]],
    ['ear_R', 'head', [-0.056439, -0.040607, 0.030511], [0.830857, -0.29982, -0.083352, 0.461343], [-0.05186, 1.214, 0.98755]],
    ['leg_BL_upper', 'spine', [0.08, 0, 0], [0.757967, 0.119232, -0.006791, 0.641267], [0.08, 1.02, -0.74]],
    ['leg_BL_lower', 'leg_BL_upper', [0, 0.580603, 0], [-0.212026, -0.097399, 0.086977, 0.968501], [0.19, 0.47, -0.89]],
    ['leg_BL_hoof', 'leg_BL_lower', [0, 0.333804, 0], [-0.04061, 0.009006, -0.00713, 0.999109], [0.185, 0.14, -0.84]],
    ['leg_BR_upper', 'spine', [-0.08, 0, 0], [0.757967, -0.119232, 0.006791, 0.641267], [-0.08, 1.02, -0.74]],
    ['leg_BR_lower', 'leg_BR_upper', [0, 0.580603, 0], [-0.212026, 0.097399, -0.086977, 0.968501], [-0.19, 0.47, -0.89]],
    ['leg_BR_hoof', 'leg_BR_lower', [0, 0.333804, 0], [-0.04061, -0.009006, 0.00713, 0.999109], [-0.185, 0.14, -0.84]],
    ['tail', 'spine', [0, -0.307427, -0.135972], [0.702694, 0.02041, -0.001163, 0.711198], [0, 1.19, -1.03]],
  ],
  lamb: [
    ['root', 'lamb_rig', [0, 0, 0], [0, 0, 0, 1], [0, 0, 0]],
    ['spine', 'root', [0, 0.48, -0.27], [0.741452, 0, 0, 0.671005], [0, 0.48, -0.27]],
    ['chest', 'spine', [0, 0.231147, 0], [-0.200497, 0, 0, 0.979694], [0, 0.457, -0.04]],
    ['leg_FL_upper', 'chest', [0.05, 0.204259, 0.05047], [0.775713, 0.071588, 0.010968, 0.626916], [0.05, 0.47, 0.17]],
    ['leg_FL_lower', 'leg_FL_upper', [0, 0.287738, 0], [0.066952, -0.054384, 0.056141, 0.99469], [0.078, 0.185, 0.198]],
    ['leg_FL_hoof', 'leg_FL_lower', [0, 0.120108, 0], [-0.119249, 0.004461, -0.003657, 0.992848], [0.077, 0.065, 0.193]],
    ['leg_FR_upper', 'chest', [-0.05, 0.204259, 0.05047], [0.775713, -0.071588, -0.010968, 0.626916], [-0.05, 0.47, 0.17]],
    ['leg_FR_lower', 'leg_FR_upper', [0, 0.287738, 0], [0.066952, 0.054384, -0.056141, 0.99469], [-0.078, 0.185, 0.198]],
    ['leg_FR_hoof', 'leg_FR_lower', [0, 0.120108, 0], [-0.119249, -0.004461, 0.003657, 0.992848], [-0.077, 0.065, 0.193]],
    ['neck', 'chest', [0, 0.303942, 0], [-0.309279, 0, 0, 0.950971], [0, 0.548, 0.25]],
    ['head', 'neck', [0, 0.221754, 0], [0.710704, 0.233199, 0.117422, 0.653246], [0, 0.72615, 0.38205]],
    ['ear_L', 'head', [0.03276, -0.007343, 0.004619], [0.794137, 0.359783, 0.093747, 0.480744], [0.02916, 0.74321, 0.3794]],
    ['ear_R', 'head', [-0.018161, -0.006229, -0.034517], [0.671367, -0.588207, 0.416199, 0.173369], [-0.03307, 0.74321, 0.39529]],
    ['leg_BL_upper', 'spine', [0.035, 0, 0], [0.774611, 0.103038, -0.005139, 0.623967], [0.035, 0.48, -0.27]],
    ['leg_BL_lower', 'leg_BL_upper', [0, 0.271017, 0], [-0.216344, -0.082813, 0.075816, 0.96984], [0.08, 0.225, -0.35]],
    ['leg_BL_hoof', 'leg_BL_lower', [0, 0.161258, 0], [-0.036554, 0.007246, -0.005941, 0.999288], [0.078, 0.065, -0.33]],
    ['leg_BR_upper', 'spine', [-0.035, 0, 0], [0.774611, -0.103038, 0.005139, 0.623967], [-0.035, 0.48, -0.27]],
    ['leg_BR_lower', 'leg_BR_upper', [0, 0.271017, 0], [-0.216344, 0.082813, -0.075816, 0.96984], [-0.08, 0.225, -0.35]],
    ['leg_BR_hoof', 'leg_BR_lower', [0, 0.161258, 0], [-0.036554, -0.007246, 0.005941, 0.999288], [-0.078, 0.065, -0.33]],
    ['tail', 'spine', [0, -0.13831, -0.026368], [0.766438, 0, 0, 0.642318], [0, 0.52, -0.405]],
  ],
  ram: [
    ['root', 'ram_rig', [0, 0, 0], [0, 0, 0, 1], [0, 0, 0]],
    ['spine', 'root', [0, 0.624, -0.351], [0.741453, 0, 0, 0.671005], [0, 0.624, -0.351]],
    ['chest', 'spine', [0, 0.300491, 0], [-0.210928, 0, 0, 0.977502], [0, 0.5941, -0.052]],
    ['leg_FL_upper', 'chest', [0.068, 0.264078, 0.071256], [0.782311, 0.07473, 0.012266, 0.618267], [0.068, 0.611, 0.221]],
    ['leg_FL_lower', 'leg_FL_upper', [0, 0.374226, 0], [0.066692, -0.056867, 0.058707, 0.99442], [0.10608, 0.2405, 0.2574]],
    ['leg_FL_hoof', 'leg_FL_lower', [0, 0.156141, 0], [-0.122635, 0.00468, -0.00381, 0.992434], [0.10472, 0.0845, 0.2509]],
    ['leg_FR_upper', 'chest', [-0.068, 0.264078, 0.071256], [0.782311, -0.07473, -0.012266, 0.618267], [-0.068, 0.611, 0.221]],
    ['leg_FR_lower', 'leg_FR_upper', [0, 0.374226, 0], [0.066692, 0.056867, -0.058707, 0.99442], [-0.10608, 0.2405, 0.2574]],
    ['leg_FR_hoof', 'leg_FR_lower', [0, 0.156141, 0], [-0.122635, -0.00468, 0.00381, 0.992434], [-0.10472, 0.0845, 0.2509]],
    ['neck', 'chest', [0, 0.409486, 0], [-0.260509, 0, 0, 0.965471], [0, 0.725, 0.336]],
    ['head', 'neck', [0, 0.298009, 0], [0.655559, 0, 0, 0.755144], [0, 0.94937, 0.53213]],
    ['ear_L', 'head', [0.04185, -0.00423, -0.022858], [0.672917, 0.477299, -0.141748, 0.547061], [0.04185, 0.97084, 0.54106]],
    ['ear_R', 'head', [-0.04185, -0.00423, -0.022858], [0.672917, -0.477299, 0.141748, 0.547061], [-0.04185, 0.97084, 0.54106]],
    ['leg_BL_upper', 'spine', [0.0476, 0, 0], [0.774525, 0.107669, -0.00537, 0.623289], [0.0476, 0.624, -0.351]],
    ['leg_BL_lower', 'leg_BL_upper', [0, 0.35278, 0], [-0.216695, -0.086534, 0.079232, 0.969163], [0.1088, 0.2925, -0.455]],
    ['leg_BL_hoof', 'leg_BL_lower', [0, 0.209636, 0], [-0.039964, 0.007602, -0.006189, 0.999153], [0.10608, 0.0845, -0.429]],
    ['leg_BR_upper', 'spine', [-0.0476, 0, 0], [0.774525, -0.107669, 0.00537, 0.623289], [-0.0476, 0.624, -0.351]],
    ['leg_BR_lower', 'leg_BR_upper', [0, 0.35278, 0], [-0.216695, 0.086534, -0.079232, 0.969163], [-0.1088, 0.2925, -0.455]],
    ['leg_BR_hoof', 'leg_BR_lower', [0, 0.209636, 0], [-0.039964, -0.007602, 0.006189, 0.999153], [-0.10608, 0.0845, -0.429]],
    ['tail', 'spine', [0, -0.178332, -0.034643], [0.767953, 0, 0, 0.640507], [0, 0.67622, -0.525]],
  ],
};

// ---------------------------------------------------------------------------
// Blender
// ---------------------------------------------------------------------------
const PYTHON = String.raw`
# ---------------------------------------------------------------------------
# Kernel: noise, distance fields, quad cage
# ---------------------------------------------------------------------------

import bpy, json, math, os, sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor

F = np.float32
POOL = ThreadPoolExecutor(8)
T0 = time.time()

def lap(name): print(f'[{time.time() - T0:6.1f}s] {name}', flush=True)

def chunks(fn, P, *more, size=24000):
    """fn over pieces of the rows of P at the same time."""
    n = len(P)
    if n <= size: return fn(P, *more)
    cut = [slice(a, min(n, a + size)) for a in range(0, n, size)]
    return np.concatenate(list(POOL.map(lambda s: fn(P[s], *[m[s] if isinstance(m, np.ndarray) and len(m) == n else m for m in more]), cut)))

_rng = np.random.default_rng(2101)
_TAB = _rng.random(4096).astype(F)
_PERM = _rng.permutation(4096).astype(np.int32)

def _noise(P):
    f = np.floor(P)
    i = f.astype(np.int32)
    f = (P - f).astype(F)
    f = f * f * (3 - 2 * f)
    x0, y0, z0 = i[:, 0], i[:, 1], i[:, 2]
    a = _PERM[x0 & 4095]
    b = _PERM[(x0 + 1) & 4095]
    aa = _PERM[(a + y0) & 4095]
    ab = _PERM[(a + y0 + 1) & 4095]
    ba = _PERM[(b + y0) & 4095]
    bb = _PERM[(b + y0 + 1) & 4095]
    g = lambda h, d: _TAB[(h + z0 + d) & 4095]
    u, v, w = f[:, 0], f[:, 1], f[:, 2]
    lo = (g(aa, 0) * (1 - u) + g(ba, 0) * u) * (1 - v) + (g(ab, 0) * (1 - u) + g(bb, 0) * u) * v
    hi = (g(aa, 1) * (1 - u) + g(ba, 1) * u) * (1 - v) + (g(ab, 1) * (1 - u) + g(bb, 1) * u) * v
    return lo * (1 - w) + hi * w

def noise(P, f=1.0, off=0.0):
    """Value noise from 0 to 1. 'f': cells for each metre, one number or three."""
    return chunks(_noise, (P * np.asarray(f, F) + F(off)).astype(F))

def fbm(P, f, octaves=3, off=0.0):
    s = 0
    a = 1
    t = 0
    for o in range(octaves):
        s = s + a * noise(P, np.asarray(f) * 2.03 ** o, off + 17.3 * o)
        t += a
        a *= 0.5
    return s / t

clip01 = lambda x: np.clip(x, 0, 1)

def ramp(x, a, b):
    t = clip01((x - a) / (b - a))
    return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * t

def unit(v, axis=-1): return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-12)
gauss = lambda x: np.exp(-x * x)

def hermite(xs, ys):
    """Interpolates without overshoot (Fritsch-Carlson). 'ys' may have several columns."""
    xs = np.asarray(xs, float)
    ys = np.asarray(ys, float)
    ys = ys.reshape(len(xs), -1)
    d = np.diff(ys, axis=0) / np.diff(xs)[:, None]
    m = np.zeros_like(ys)
    m[0] = d[0]
    m[-1] = d[-1]
    for i in range(1, len(xs) - 1):
        with np.errstate(divide='ignore', invalid='ignore'):
            m[i] = np.where(d[i - 1] * d[i] <= 0, 0, 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))
    def at(x):
        x = np.clip(np.asarray(x, float), xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x, 'right') - 1, 0, len(xs) - 2)
        h = xs[i + 1] - xs[i]
        t = ((x - xs[i]) / h)[..., None]
        h = h[..., None]
        return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1)
    return at

def catmull(P, n):
    """n + 1 points along a centripetal curve through P (rows may carry more columns than a place), even in the number of the station."""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for t in np.linspace(0, len(P) - 1, n + 1):
        i = min(int(t), len(P) - 2)
        u = t - i
        p0, p1, p2, p3 = Q[i:i + 4]
        k = lambda a, b: max(np.linalg.norm((b - a)[:3]) ** 0.5, 1e-6)
        t0 = 0
        t1 = k(p0, p1)
        t2 = t1 + k(p1, p2)
        t3 = t2 + k(p2, p3)
        s = t1 + u * (t2 - t1)
        a1 = (t1 - s) / (t1 - t0) * p0 + (s - t0) / (t1 - t0) * p1
        a2 = (t2 - s) / (t2 - t1) * p1 + (s - t1) / (t2 - t1) * p2
        a3 = (t3 - s) / (t3 - t2) * p2 + (s - t2) / (t3 - t2) * p3
        b1 = (t2 - s) / (t2 - t0) * a1 + (s - t0) / (t2 - t0) * a2
        b2 = (t3 - s) / (t3 - t1) * a2 + (s - t1) / (t3 - t1) * a3
        out.append((t2 - s) / (t2 - t1) * b1 + (s - t1) / (t2 - t1) * b2)
    return np.array(out)

def euler(yaw=0, pitch=0, roll=0):
    """Turn about Y, then about X (positive looks down), then about Z."""
    cy, sy, cx, sx, cz, sz = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0],
        [0, 0, 1]])

class Frame:
    """A place with axes: 'out' takes local places to the animal, 'into' brings them back."""
    def __init__(s, at, R):
        s.at = np.asarray(at, float)
        s.R = np.asarray(R, float)
    def out(s, p): return np.asarray(p, float) @ s.R.T + s.at
    def into(s, p): return (np.asarray(p) - s.at.astype(F)) @ s.R.astype(F)
    def way(s, v): return np.asarray(v, float) @ s.R.T
WORLD = Frame([0, 0, 0], np.eye(3))

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25

class Field:
    """A body of soft joined shapes. Shapes with 'side' stand on both sides of the middle (x = 0)."""
    def __init__(s, soft):
        s.ops = []
        s.soft = soft
        s.tag = ''
    def _add(s, kind, fn, lo, hi, k, side, **more):
        s.ops.append(dict(kind=kind, fn=fn, lo=np.asarray(lo, F), hi=np.asarray(hi, F), k=k, side=side, tag=s.tag, **more))
    def egg(s, at, r, turn=(0, 0, 0), k=0.03, side=False, frame=WORLD, cut=False):
        """An ellipsoid. 'turn': yaw, pitch, roll."""
        R = frame.R @ euler(*turn)
        c = frame.out(at)
        r = np.asarray(r, float)
        reach = np.sqrt(((R * r) ** 2).sum(1))
        Rf, cf, rf = R.astype(F), c.astype(F), r.astype(F)
        def fn(P):
            q = (P - cf) @ Rf / rf
            k0 = np.sqrt((q * q).sum(1))
            q /= rf
            return k0 * (k0 - 1) / np.maximum(np.sqrt((q * q).sum(1)), 1e-6)
        s._add('cut' if cut else 'add', fn, c - reach, c + reach, k, side)
    def tube(s, line, k=0.03, side=False, frame=WORLD, across=(1, 0, 0), n=18, dome=1.0, narrow=0.0, belly=0.0, smooth=True, cut=False):
        """Elliptic rings along a curve. Stations: x, y, z, half width along 'across', reach up and reach down (for a leg: forward and back)."""
        st = np.array([list(q) + [q[3]] * (6 - len(q)) if len(q) < 6 else q for q in line], float)
        st[:, :3] = frame.out(st[:, :3])
        A = frame.way(across)
        L = catmull(st, n) if smooth and len(st) > 2 else st
        C, w = L[:, :3], np.maximum(L[:, 3:6], 1e-4)
        d = np.diff(C, axis=0)
        long = np.linalg.norm(d, axis=1)
        d = d / long[:, None]
        Cf, wf, df, lf, Af = C.astype(F), w.astype(F), d.astype(F), long.astype(F), A.astype(F)
        # Ups at the stations, square to the curve

        T = np.vstack([d[:1], d[:-1] + d[1:], d[-1:]])
        T = unit(T)
        S = unit(A - (T @ A)[:, None] * T)
        U = np.cross(T, S)
        Sf, Uf = S.astype(F), U.astype(F)
        def fn(P):
            best = np.full(len(P), 1e9, F)
            seg = np.zeros(len(P), np.int32)
            tt = np.zeros(len(P), F)
            for i in range(len(d)):
                q = P - Cf[i]
                t = q @ df[i] / lf[i]
                tc = np.clip(t, 0, 1)
                e = q - (tc * lf[i])[:, None] * df[i]
                dd = (e * e).sum(1)
                m = dd < best
                best[m] = dd[m]
                seg[m] = i
                tt[m] = t[m]
            tc = np.clip(tt, 0, 1)[:, None]
            W = wf[seg] * (1 - tc) + wf[seg + 1] * tc
            S_ = Sf[seg] * (1 - tc) + Sf[seg + 1] * tc
            U_ = Uf[seg] * (1 - tc) + Uf[seg + 1] * tc
            q = P - (Cf[seg] * (1 - tc) + Cf[seg + 1] * tc)
            a = (q * S_).sum(1)
            b = (q * U_).sum(1)
            over = np.where((seg == 0) & (tt < 0), -tt, np.where((seg == len(d) - 1) & (tt > 1), tt - 1, 0)) * lf[seg]
            h = np.where(b > 0, W[:, 1], W[:, 2])
            wide = W[:, 0]
            if narrow or belly:
                v = np.clip(b / h, -1.2, 1.2)
                wide = wide * (1 - narrow * np.maximum(v, 0) ** 2 - belly * np.maximum(-v, 0) ** 2)
            c = np.maximum((W[:, 0] + (W[:, 1] + W[:, 2]) * 0.5) * 0.5 * dome, 1e-4)
            k0 = np.sqrt((a / wide) ** 2 + (b / h) ** 2 + (over / c) ** 2)
            k1 = np.sqrt((a / wide ** 2) ** 2 + (b / h ** 2) ** 2 + (over / c ** 2) ** 2)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        r = w.max(1)[:, None] * max(1, dome)
        s._add('cut' if cut else 'add', fn, (C - r).min(0), (C + r).max(0), k, side)
    def bump(s, at, r, high, turn=(0, 0, 0), side=False, frame=WORLD):
        """Lifts the skin by 'high' metres round a place (or sinks it)."""
        R = frame.R @ euler(*turn)
        c = frame.out(at)
        r = np.asarray(r, float) * np.ones(3)
        reach = np.sqrt(((R * r) ** 2).sum(1)) * 2.3
        Rf, cf, rf = R.astype(F), c.astype(F), r.astype(F)
        def fn(P):
            q = (P - cf) @ Rf / rf
            return F(high) * np.exp(-(q * q).sum(1))
        s._add('lift', fn, c - reach, c + reach, 0, side)
    def line(s, pts, wide, high, side=False, frame=WORLD, fade=0.25, smooth=True, high_only=False):
        """A ridge (high > 0) or a groove along a curve through 'pts'."""
        C = frame.out(np.array(pts, float))
        C = catmull(C, 6 * (len(C) - 1)) if smooth and len(C) > 2 else C
        d = np.diff(C, axis=0)
        l2 = (d * d).sum(1)
        run = np.r_[0, np.cumsum(np.sqrt(l2))]
        Cf, df = C.astype(F), d.astype(F)
        def fn(P):
            best = np.full(len(P), 1e9, F)
            at = np.zeros(len(P), F)
            for i in range(len(d)):
                q = P - Cf[i]
                t = np.clip(q @ df[i] / F(l2[i]), 0, 1)
                e = q - t[:, None] * df[i]
                dd = (e * e).sum(1)
                m = dd < best
                best[m] = dd[m]
                at[m] = run[i] + t[m] * (run[i + 1] - run[i])
            u = at / run[-1]
            return F(high) * np.exp(-best / F(wide) ** 2) * (ramp(u, 0, fade) * ramp(1 - u, 0, fade) if fade else 1)
        s._add('lift', fn, C.min(0) - 2.3 * wide, C.max(0) + 2.3 * wide, 0, side, fine=high_only)
    def eval(s, P, pad=0.03, only=None, fine=True):
        """About the distance to the skin: exact near it. Shapes farther away than 'pad' do not count."""
        def run(P):
            P = P.astype(F)
            M = P.copy()
            M[:, 0] = np.sqrt(P[:, 0] ** 2 + F(s.soft) ** 2)
            d = np.full(len(P), 1e3, F)
            for o in s.ops:
                if only and not only(o['tag']): continue
                if o.get('fine') and not fine: continue
                Q = M if o['side'] else P
                reach = o['k'] + pad
                i = np.flatnonzero(((Q > o['lo'] - reach) & (Q < o['hi'] + reach)).all(1))
                if not len(i): continue
                v = o['fn'](Q[i])
                if o['kind'] == 'add':
                    d[i] = np.where(d[i] > 500, v, smin(d[i], v, o['k'])) if o['k'] else np.minimum(d[i], v)
                elif o['kind'] == 'cut': d[i] = -smin(-d[i], v, o['k'])
                else: d[i] -= v
            return d
        return chunks(run, P)
    def grad(s, P, e, **kw):
        d = [s.eval(P + np.eye(3, dtype=F)[k] * F(e), **kw) - s.eval(P - np.eye(3, dtype=F)[k] * F(e), **kw) for k in range(3)]
        return unit(np.stack(d, 1))
    def settle(s, P, rounds=4, N=None, e=0.002, most=0.02, **kw):
        """Moves places onto the skin, along the slope of the field or along given normals."""
        P = P.astype(F).copy()
        for _ in range(rounds):
            d = s.eval(P, **kw)
            n = s.grad(P, e, **kw) if N is None else N
            P -= n * np.clip(d, -most, most)[:, None]
        return P
    def shoot(s, O, D, far, rounds=40, **kw):
        """The outermost place of the skin on each ray from O along D."""
        steps = np.linspace(0, far, rounds, dtype=F)
        inside = np.zeros((rounds, len(O)), bool)
        for i, t in enumerate(steps): inside[i] = s.eval(O + D * t, **kw) < 0
        last = np.where(inside.any(0), rounds - 1 - inside[::-1].argmax(0), 0)
        lo = steps[last]
        hi = steps[np.minimum(last + 1, rounds - 1)]
        for _ in range(14):
            mid = (lo + hi) / 2
            m = s.eval(O + D * mid[:, None], **kw) < 0
            lo = np.where(m, mid, lo)
            hi = np.where(m, hi, mid)
        return O + D * ((lo + hi) / 2)[:, None]

class Cage:
    """The mesh for the viewer: quads, built of rings. 'fix' keeps a corner where it was put, 'free' ones settle on the skin."""
    def __init__(s):
        s.V = []
        s.Q = {}
        s.nq = 0
        s.fix = []
        s.tag = []
        s.A = {}
    def add(s, P, tag, fix=False):
        at = len(s.V)
        P = np.asarray(P, float).reshape(-1, 3)
        s.V.extend(P)
        s.fix.extend([fix] * len(P))
        s.tag.extend([tag] * len(P))
        return np.arange(at, at + len(P))
    def quad(s, a, b, c, d, part):
        s.Q[s.nq] = ([a, b, c, d] if d is not None else [a, b, c], part)
        s.nq += 1
        return s.nq - 1
    def grid(s, I, part, wrap=False):
        """Quads between rows of corners. Seen from outside, the rows go on to the ... of the columns so that (row, column) turns to the left."""
        n = I.shape[1]
        K = np.full((I.shape[0] - 1, n if wrap else n - 1), -1)
        for i in range(K.shape[0]):
            for j in range(K.shape[1]):
                K[i, j] = s.quad(I[i, j], I[i + 1, j], I[i + 1, (j + 1) % n], I[i, (j + 1) % n], part)
        return K
    def open(s, I, K, r0, r1, c0, c1):
        """Takes out the quads of rows r0..r1 and columns c0..c1 and gives the loop round the hole."""
        n = I.shape[1]
        wrap = K.shape[1] == n
        m = lambda c: c % n if wrap else c
        for i in range(r0, r1):
            for j in range(c0, c1):
                del s.Q[K[i, m(j)]]
                K[i, m(j)] = -1
        for i in range(r0 + 1, r1):
            for j in range(c0 + 1, c1): s.tag[I[i, m(j)]] = None
        return np.array([I[i, m(c0)] for i in range(r0, r1)] + [I[r1, m(j)] for j in range(c0, c1)] + [I[i, m(c1)] for i in range(r1, r0, -1)]
            + [I[r0, m(j)] for j in range(c1, c0, -1)])
    def ring(s, loop, P, tag, part, fix=False, turn=None):
        """One more ring, sewn to 'loop'. 'turn': shifts the ring by so many corners, by default so that the seams are shortest."""
        P = np.asarray(P, float)
        n = len(loop)
        L = np.array([s.V[i] for i in loop])
        if turn is None: turn = int(np.argmin([((np.roll(P, -t, 0) - L) ** 2).sum() for t in range(n)]))
        I = s.add(np.roll(P, -turn, 0), tag, fix)
        for k in range(n): s.quad(loop[k], loop[(k + 1) % n], I[(k + 1) % n], I[k], part)
        return I
    def lid(s, loop, a, b, tag, part, fix=False, bulge=None):
        """Closes a loop of 2 (a + b) corners with a grid. The loop begins at a corner and runs a steps along the first side."""
        n = len(loop)
        assert n == 2 * (a + b)
        L = [np.array(s.V[i]) for i in loop]
        I = np.empty((a + 1, b + 1), int)
        G = {}
        for i in range(a + 1):
            G[i, 0] = i
            G[i, b] = 2 * a + b - i
        for j in range(b + 1):
            G[a, j] = a + j
            G[0, j] = (n - j) % n
        for (i, j), k in G.items(): I[i, j] = loop[k]
        for i in range(1, a):
            for j in range(1, b):
                u, v = i / a, j / b
                q = lambda i, j: L[G[i, j]]
                p = (1 - u) * q(0, j) + u * q(a, j) + (1 - v) * q(i, 0) + v * q(i, b) - (1 - u) * (1 - v) * q(0, 0) - u * (1 - v) * q(a,
                    0) - (1 - u) * v * q(0, b) - u * v * q(a, b)
                if bulge is not None: p = p + np.asarray(bulge) * 16 * u * (1 - u) * v * (1 - v)
                I[i, j] = s.add([p], tag, fix)[0]
        K = np.array([[s.quad(I[i, j], I[i + 1, j], I[i + 1, j + 1], I[i, j + 1], part) for j in range(b)] for i in range(a)])
        return I, K
    def done(s):
        """Leaves out the corners that no quad uses."""
        used = sorted({v for q, _ in s.Q.values() for v in q})
        new = {v: i for i, v in enumerate(used)}
        keys = sorted(s.Q)
        V = np.array(s.V)[used]
        return V.astype(F), [[new[v] for v in s.Q[k][0]] for k in keys], [s.Q[k][1] for k in keys], np.array(s.fix)[used], [s.tag[v]
            for v in used], new

def edges_of(faces):
    E = np.array([(f[k], f[(k + 1) % len(f)]) for f in faces for k in range(len(f))])
    return E
NO_TAIL, TAIL = (lambda tag: tag != 'tail'), (lambda tag: tag == 'tail')

def groups_of(tags, fix):
    """How far each corner keeps to the skin of the body, and to that of the tail. Between the two the first rings of the tail are free, so the crease below its root stays open."""
    body = np.array([1. if t == ('lid', 0) or t[0] in ('rim', 'skirt') else 0. if fx or t[0] in ('tail', 'ear', 'lid', 'ball', 'hoof', 'horn') else 1.
        for t, fx in zip(tags, fix)])
    tail = np.array([float(ramp(min(t[1], 9), .7, 1.7)) if t[0] == 'tail' else 0. for t in tags])
    out = np.array([.0022 * min(t[1], 4) if t[0] == 'tail' else 0. for t in tags])
    return body, tail, out

def settle_groups(field, P, body, tail, out, rounds, **kw):
    P = P.astype(F).copy()
    i = np.flatnonzero(body > .01)
    P[i] += (field.settle(P[i], rounds, only=NO_TAIL, **kw) - P[i]) * body[i].astype(F)[:, None]
    i = np.flatnonzero(tail > .01)
    if len(i): P[i] += (field.settle(P[i], rounds, only=TAIL, **kw) - P[i]) * tail[i].astype(F)[:, None]
    i = np.flatnonzero(out > 1e-5)  # the tail keeps off the rump
    for _ in range(2 if len(i) else 0):
        d = field.eval(P[i], only=NO_TAIL)
        j = i[d < out[i]]
        P[j] += field.grad(P[j], .002, only=NO_TAIL) * (out[j].astype(F) - d[d < out[i]])[:, None] if len(j) else 0
    return P

def relax(V, faces, move, field, rounds, body, tail, out, pull=0.5, e=0.002, **kw):
    """Spreads the corners evenly over the skin: a step to the middle of the neighbours, then back to the skin."""
    E = edges_of(faces)
    E = np.unique(np.sort(E, 1), axis=0)
    n = len(V)
    deg = np.bincount(E.ravel(), minlength=n).astype(F)
    V = V.astype(F).copy()
    w = np.asarray(move, F)[:, None]
    for r in range(rounds):
        S = np.stack([np.bincount(E[:, 0], V[E[:, 1], c], n) + np.bincount(E[:, 1], V[E[:, 0], c], n) for c in range(3)], 1) / np.maximum(deg, 1)[:,
            None]
        V += (S.astype(F) - V) * w * F(pull)
        V = settle_groups(field, V, body, tail, out, 1 if r < rounds - 1 else 4, e=e, **kw)
    return V

def normals_of(V, faces):
    N = np.zeros_like(V)
    arr = {}
    for f in faces: arr.setdefault(len(f), []).append(f)
    for k, L in arr.items():
        L = np.array(L)
        if k == 4: n = np.cross(V[L[:, 2]] - V[L[:, 0]], V[L[:, 3]] - V[L[:, 1]])
        else: n = np.cross(V[L[:, 1]] - V[L[:, 0]], V[L[:, 2]] - V[L[:, 0]])
        for c in range(k):
            for a in range(3): N[:, a] += np.bincount(L[:, c], n[:, a], len(V)).astype(F)
    return unit(N)

def check_mesh(V, faces, name):
    """Every inner edge has two faces that agree about the outside. Gives the open loops."""
    from collections import Counter
    E = edges_of(faces)
    d = Counter(map(tuple, E))
    bad = [e for e, c in d.items() if c > 1]
    open_ = [e for e in d if (e[1], e[0]) not in d]
    vol = sum(np.dot(V[f[0]].astype(float), np.cross(V[f[i]].astype(float), V[f[i + 1]].astype(float))) for f in faces
        for i in range(1, len(f) - 1)) / 6
    print(f'{name}: {len(V)} corners, {len(faces)} faces, {sum(len(f) - 2 for f in faces)} triangles, {len(bad)} doubled edges, {len(open_)} open edges, {vol * 1000:.1f} litres',
        flush=True)
    return open_
# ---- Blender ----------------------------------------------------------------

to_b = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(F)
from_b = lambda P: np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).astype(F)

def make_object(name, V, faces, attrs=None, uv=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', to_b(V).ravel())
    if isinstance(faces, np.ndarray):
        sizes = np.full(len(faces), faces.shape[1])
        flat = faces.ravel()
    else:
        sizes = np.array([len(f) for f in faces])
        flat = np.array([v for f in faces for v in f])
    me.loops.add(len(flat))
    me.loops.foreach_set('vertex_index', flat.astype(np.int32))
    me.polygons.add(len(sizes))
    me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(sizes)[:-1]].astype(np.int32))
    me.polygons.foreach_set('use_smooth', np.full(len(sizes), smooth))
    me.update(calc_edges=True)
    me.validate()
    for k, a in (attrs or {}).items():
        a = np.asarray(a, F)
        t = 'FLOAT' if a.ndim == 1 else 'FLOAT_VECTOR' if a.shape[1] == 3 else 'FLOAT_COLOR'
        at = me.attributes.new(k, t, 'POINT')
        at.data.foreach_set('value' if a.ndim == 1 else 'vector' if a.shape[1] == 3 else 'color', a.ravel())
    if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, F).ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o

def places(me):
    a = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', a)
    return from_b(a.reshape(-1, 3))

def put_places(me, V):
    me.vertices.foreach_set('co', to_b(V).ravel())
    me.update()

def vert_normals(me):
    a = np.empty(len(me.vertices) * 3, F)
    me.vertex_normals.foreach_get('vector', a)
    return from_b(a.reshape(-1, 3))

def attr_of(me, k):
    a = me.attributes[k]
    n = {'FLOAT': 1, 'FLOAT_VECTOR': 3, 'FLOAT_COLOR': 4}[a.data_type]
    v = np.empty(len(a.data) * n, F)
    a.data.foreach_get({1: 'value', 3: 'vector', 4: 'color'}[n], v)
    return v if n == 1 else v.reshape(-1, n)

def set_attr(me, k, a):
    a = np.asarray(a, F)
    t = 'FLOAT' if a.ndim == 1 else 'FLOAT_VECTOR' if a.shape[1] == 3 else 'FLOAT_COLOR'
    if k in me.attributes: me.attributes.remove(me.attributes[k])
    me.attributes.new(k, t, 'POINT').data.foreach_set({'FLOAT': 'value', 'FLOAT_VECTOR': 'vector', 'FLOAT_COLOR': 'color'}[t], a.ravel())

def quads_of(me):
    a = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', a)
    return a.reshape(-1, 4)
# ---- A look at it -------------------------------------------------------------

def studio(rows, path, length, height, size=(1500, 520), samples=16, turns=(0, 38, 90, 180), middle=None, sun=1.0, lengths=None):
    """'rows': lists of objects. Orthographic views side by side, in the light of the reference sheets."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.render.resolution_x, sc.render.resolution_y = size[0], size[1] * len(rows)
    sc.view_settings.view_transform = 'Standard'
    sc.render.film_transparent = False
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.55, 0.58, 0.62, 1)
    bg.inputs[1].default_value = 0.42
    made = []
    from mathutils import Vector, Matrix
    for way, e, a in (((-0.55, -0.72, 0.72), 2.6, 9), ((0.8, -0.75, 0.2), 0.6, 40), ((0.7, 0.72, 0.5), 1.3, 14)):
        l = bpy.data.lights.new('l', 'SUN')
        l.energy = e * sun
        l.angle = math.radians(a)
        o = bpy.data.objects.new('l', l)
        o.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(o)
        made.append(o)
    spans = lengths or [abs(math.sin(math.radians(t))) * length + abs(math.cos(math.radians(t))) * length * 0.36 for t in turns]
    total = sum(spans) * 1.06
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.clip_end = 100
    o = bpy.data.objects.new('c', cam)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.location = (0, -30, 0)
    sc.collection.objects.link(o)
    sc.camera = o
    made.append(o)
    aspect = size[0] / size[1]
    wide = max(total, height * 1.08 * aspect)
    cam.ortho_scale = wide if size[0] >= size[1] * len(rows) else wide * size[1] * len(rows) / size[0]
    tall = wide / aspect
    hide = [q for q in bpy.data.objects if q.type == 'MESH' and not q.hide_render]
    for q in hide: q.hide_render = True
    for r, objs in enumerate(rows):
        x = -total / 2
        for t, sp in zip(turns, spans):
            x += sp * 1.06 / 2
            M = Matrix.Translation((x, 0, ((len(rows) - 1) / 2 - r) * tall)) @ Matrix.Rotation(-math.radians(t), 4,
                'Z') @ Matrix.Translation((0, 0 if middle is None else middle[2], -(height / 2 if middle is None else middle[1])))
            x += sp * 1.06 / 2
            for q in objs:
                c = bpy.data.objects.new('v', q.data)
                c.matrix_world = M
                sc.collection.objects.link(c)
                made.append(c)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for q in made: bpy.data.objects.remove(q, do_unlink=True)
    for q in hide: q.hide_render = False
    lap('picture ' + os.path.basename(path))

def clay(rgb=(0.32, 0.32, 0.33), rough=0.75, name='clay'):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    return m

# ---------------------------------------------------------------------------
# The cage of a cloven-hoofed beast: one closed skin of quads. The parts 'eye', 'hoof' and 'horn' are cut off along their loops only when the file is written,
# so both meshes have the same corners there.
# ---------------------------------------------------------------------------

class Spec:
    def __init__(s, kind):
        s.kind = kind
        s.horn = None
        s.scale = 1.0
        s.rump_out = [0, 0, -.03]
        s.muzzle_out = [0, -.008, .01]
        s.tail_hole = (1, 3, 2, 8)
        s.fore_hole = (4, 4, 1)
        s.hind_hole = (5, 3, 1)
        s.size = 1.0

only = lambda *t: (lambda tag: tag in t)

def on_face(s, pts, lift=0.0):
    """Places of a line, given beside the face, moved to the skin of the head. In the axes of the head."""
    P = catmull(np.array(pts, float), 4 * (len(pts) - 1))
    Q = s.field.settle(s.head.out(P), 12, e=.001 * s.size, pad=.05 * s.size, only=only('head', 'cap'), fine=False)
    return s.head.into(Q)

def face_lines(s, lines):
    """Grooves of the face: name -> (places, width, depth, share of the ends that fades). They are cut in the fine skin and painted at the same places."""
    s.lines = {}
    for name, (pts, wide, deep, fade) in lines.items(): s.lines[name] = on_face(s, pts)
    s.field.tag = 'head'
    for name, (pts, wide, deep, fade) in lines.items():
        if deep: s.field.line(s.lines[name], wide, deep, True, s.head, fade, smooth=False, high_only=True)
X = np.array([1., 0, 0])

def even_ring(P, n, tight=0.0):
    """'n' places round a closed line of places, evenly apart, the first at the first. 'tight': metres that a turn of one radian counts for, so that narrow edges get more places."""
    Q = np.vstack([P, P[:1]])
    D = np.diff(Q, axis=0)
    d = np.linalg.norm(D, axis=1)
    T = D / np.maximum(d, 1e-9)[:, None]
    bend = np.arccos(np.clip((T * np.roll(T, 1, 0)).sum(1), -1, 1))
    bend = (bend + np.roll(bend, -1)) / 2
    for _ in range(3): bend = (np.roll(bend, 1) + 2 * bend + np.roll(bend, -1)) / 4
    run = np.r_[0, np.cumsum(d + tight * bend)]
    at = np.linspace(0, run[-1], n + 1)[:-1]
    return np.stack([np.interp(at, run, Q[:, k]) for k in range(3)], 1)

def ring_on(field, C, across, up, n, far, which, tight=0.0):
    """A ring of 'n' corners round C on the skin, from -'up' on over -'across', 'up' and 'across'."""
    a = -math.pi / 2 - np.arange(120) / 120 * 2 * math.pi
    D = (np.cos(a)[:, None] * across + np.sin(a)[:, None] * up).astype(F)
    return even_ring(field.shoot(np.tile(np.asarray(C, F), (120, 1)), D, far, only=which).astype(float), n, tight)

def along(stations, t, across=X):
    """Middle, up and sizes at station number 't' (a fraction lies between two) of a tube."""
    st = np.array(stations, float)
    k = 8
    L = catmull(st, k * (len(st) - 1))
    i = min(int(round(t * k)), len(L) - 1)
    a, b = max(i - 2, 0), min(i + 2, len(L) - 1)
    T = unit(L[b, :3] - L[a, :3])
    S = unit(across - (across @ T) * T)
    return L[i, :3], np.cross(T, S), L[i, 3:]

def build(s):
    f = s.field
    c = Cage()
    n = s.columns
    h = n // 2
    H = s.head
    g = s.g = {'loops': [], 'seams': []}
    k = s.size
    # The long tube: trunk, neck, head. Column 0 is the middle below, h the middle above; columns grow over the right side (x < 0)

    ring = []
    st = hermite(np.arange(len(s.rings)), s.rings)
    no = list(s.ring_at) if hasattr(s, 'ring_at') else list(range(len(s.rings)))
    numbers = no + [len(s.rings) + i for i in range(len(s.face))]
    for ty, tz, by, bz in [st(q)[0] if np.ndim(st(q)) > 1 else st(q) for q in no]:
        T, B = np.array([0, ty, tz]), np.array([0, by, bz])
        ring.append(ring_on(f, (T + B) / 2, X, unit(T - B), n, .75 * np.linalg.norm(T - B) + .06 * k, only('trunk', 'neck', 'head', 'cap')))
    s.head_row = len(ring)
    s.cut_row = s.head_row + s.cut
    for top, low, y in s.face:  # places on the axis of the face, at the bridge and at the jaw, and the depth of the axis
        T, B = np.array([0, 0, top]), np.array([0, 2 * y, low])
        ring.append(ring_on(f, H.out((T + B) / 2), X, H.way(unit(T - B)), n, .13 * k, only('head', 'cap')))
    I = np.array([c.add(R, ('tube', numbers[i])) for i, R in enumerate(ring)])
    K = c.grid(I, 'coat', True)
    g['tube'] = I
    s.K = K
    b = 2 * (h // 4) if not hasattr(s, 'lid') else s.lid
    a = h - b
    # Rows of both lids go from the top down. Behind, column 0 is on the left of the beast (x > 0), before on its right

    R, KR = c.lid(I[0][(h + b // 2 + np.arange(n)) % n], a, b, ('rump',), 'coat', bulge=s.rump_out)
    g['rump'] = R
    g['muzzle'], _ = c.lid(I[-1][(h - b // 2 - np.arange(n)) % n], a, b, ('muzzle',), 'coat', bulge=s.muzzle_out)
    # Tail

    loop = c.open(R, KR, *s.tail_hole)
    nt = len(loop)
    L = loop
    g['loops'].append(loop)
    line = []
    for t in s.tail_rows:
        C, up, r = along(s.tail, t)
        L = c.ring(L, ring_on(f, C, -X, up, nt, 1.5 * r.max() + .01, only('tail'), getattr(s, 'tail_tight', 0.0)), ('tail', t), 'coat')
        line.append(L)
    j = int(np.argmax([c.V[i][2] for i in line[2]]))
    g['seams'].append([loop[j]] + [q[j] for q in line])
    q = nt // 4
    e = [nt // 2 - q, q]
    at = L
    st = np.argmax([c.V[i][0] for i in at])
    c.lid(np.roll(at, -(st - (e[0] // 2))), e[0], e[1], ('tail', 99), 'coat', bulge=np.array([0, -s.tail[-1][3] * .5, 0]))
    g['tail'] = loop
    # Legs

    s.coronets = {}
    for leg, st, (nr, nc, c0) in (('fore', s.fore, s.fore_hole), ('hind', s.hind, s.hind_hole)):
        mid = st[0][2]
        low = np.array([c.V[I[i, 2]][2] for i in range(s.head_row)])
        r0 = int(np.argmin([abs((low[i] + low[i + nr]) / 2 - mid) for i in range(s.head_row - nr)]))
        for side in (1, -1):
            c0_, c1_ = (n - c0 - nc, n - c0) if side > 0 else (c0, c0 + nc)
            L = loop = c.open(I, K, r0, r0 + nr, c0_, c1_)
            line = [loop]
            g['loops'].append(loop)
            name = ('F' if leg == 'fore' else 'B') + ('L' if side > 0 else 'R')
            g[name] = loop
            for t in getattr(s, leg + '_rows'):
                C, up, r = along(st, t)
                P = ring_on(f, C, -X, up, len(loop), 2.2 * r.max(), only(leg))
                if side < 0: P = P[(-np.arange(len(P))) % len(P)] * [-1, 1, 1]
                L = c.ring(L, P, (name, t), 'coat')
                line.append(L)
            j = int(np.argmin([c.V[i][0] * side for i in line[8]]))
            g['seams'].append([q[j] for q in line])
            hoof(c, s, L, st[-1], side, name)
    # Eyes, ears, horns

    for side in (1, -1):
        eye(c, s, side)
        ear(c, s, side)
    if s.horn:
        for side in (1, -1): horn(c, s, side)
    return c

def hole_at(c, s, p, rows, cols, r_from=0, name=''):
    """Opens rows x cols quads of the long tube about place 'p'."""
    I = s.g['tube']
    V = np.array(c.V)[I]
    n = s.columns
    best = None
    for i in range(r_from, len(I) - rows):
        for j in range(n):
            js = [(j + x) % n for x in range(cols + 1)]
            if any(s.K[i + a, js[b]] < 0 for a in range(rows) for b in range(cols)): continue
            d = np.linalg.norm(V[i:i + rows + 1][:, js].mean((0, 1)) - p)
            if best is None or d < best[0]: best = (d, i, j)
    _, i, j = best
    return c.open(I, s.K, i, i + rows, j, j + cols)

def fitted(loop_places, P):
    """The ring P, begun at the corner and gone round in the direction that fit the loop best."""
    n = len(P)
    A = [np.roll(Q, -t, 0) for Q in (P, P[::-1]) for t in range(n)]
    L = loop_places - loop_places.mean(0)
    return A[int(np.argmin([((q - q.mean(0) - L) ** 2).sum() for q in A]))]

SKIN = only('head', 'cap', 'neck')

def onto(s, P, way, deep):
    """Places moved along 'way' to where they leave the skin of the head."""
    P = np.asarray(P, float)
    way = unit(np.asarray(way, float))
    return s.field.shoot((P - way * deep).astype(F), np.tile(way.astype(F), (len(P), 1)), 2 * deep, only=SKIN, fine=False).astype(float)

def rounded(c, s, loop, P):
    """Moves the corners of a hole to a round line on the skin, so that the rings in it lie evenly."""
    for i, p in zip(loop, fitted(np.array([c.V[i] for i in loop]), P)):
        c.V[i] = p
        c.tag[i] = ('rim', *(c.tag[i][1:] if c.tag[i][0] == 'rim' else c.tag[i]))

def eye(c, s, side):
    e = s.eye
    H = s.head
    at = H.out(np.array(e['at']) * [side, 1, 1])
    E = Frame(at, H.R @ euler(e['yaw'] * side, e['pitch'], e['roll'] * side))
    s.g['eye' + ('L' if side > 0 else 'R')] = E
    r = e['r']
    loop = hole_at(c, s, at + E.way([0, 0, r]), *e['box'], r_from=s.head_row)
    n = len(loop)
    a = 2 * math.pi * (np.arange(n)) / n
    def almond(k, tall=1.0):
        x = np.cos(a) * k
        y = np.sin(a) * np.abs(np.sin(a)) ** .12 * tall * k * np.where(np.sin(a) > 0, 1.08, .92) - .10 * np.cos(a) * k
        return np.stack([x * e['wide'], y * e['high'], np.zeros(n)], 1)
    def ball(p, lift=0.0): return np.c_[p[:, :2], np.sqrt((r + lift) ** 2 - (p[:, :2] ** 2).sum(1))]
    skin = lambda k, tall: onto(s, E.out(almond(k, tall) + [0, 0, r * .6]), E.way([0, 0, 1]), 2.2 * r)
    rim = skin(e.get('rim', 2.0), 1.25)
    rounded(c, s, loop, rim)
    L = np.array([c.V[i] for i in loop])
    pick = [int(np.argmin(np.linalg.norm(rim - p, axis=1))) for p in L]
    edge = ball(almond(1.0), .012 * r)
    lid = E.out(edge * [1.15, 1.15, 1] + [0, 0, .15 * r])
    out = skin(1.62, 1.12)
    J = c.ring(loop, out[pick], ('lid', 0), 'coat', turn=0)
    J = c.ring(J, (mix(out, lid, .55) + E.way([0, 0, .07 * r]))[pick], ('lid', 1), 'coat', True, 0)
    J = c.ring(J, lid[pick], ('lid', 2), 'coat', True, 0)
    J = c.ring(J, E.out(edge)[pick], ('lid', 3), 'coat', True, 0)
    s.g.setdefault('joins', []).append(('eye', J))
    J = c.ring(J, E.out(ball(almond(.66)))[pick], ('ball', 0), 'eye', True, 0)
    q = n // 4
    i0 = int(np.argmax([E.into(np.array(c.V[i])[None])[0][0] for i in J]))
    I2, _ = c.lid(np.roll(J, -(i0 - q // 2)), q, n // 2 - q, ('ball', 1), 'eye', True)
    for i in I2[1:-1, 1:-1].ravel():
        p = E.into(np.array(c.V[i])[None])[0]
        c.V[i] = E.out([p[0], p[1], math.sqrt(r * r - p[0] ** 2 - p[1] ** 2)])

def ear(c, s, side):
    e = s.ear
    H = s.head
    m = np.array([side, 1, 1.])
    root = H.out(np.array(e['root']) * m)
    loop = hole_at(c, s, root, *e['box'], r_from=s.head_row - 3)
    n = len(loop)
    L = np.array([c.V[i] for i in loop])
    rows = e.get('rows', 9)
    k = len(e['line'])
    q = np.linspace(0, 1, k)
    line = catmull(np.array(e['line'], float), 40)
    wide, thick, cup = (hermite(q, e[w]) for w in ('wide', 'thick', 'cup'))
    face = unit(np.array(e['face'], float))
    s.g['loops'].append(loop)
    line_ = [loop]
    a = 2 * math.pi * np.arange(n) / n
    J = loop
    pick = None
    s.g['ear' + ('L' if side > 0 else 'R')] = []
    for i in range(1, rows + 1):
        t = i / rows
        t = t ** .85
        x = t * 40
        u = min(int(x), 39)
        C = line[u] + (line[u + 1] - line[u]) * (x - u)
        T = unit(line[min(u + 2, 40)] - line[max(u - 1, 0)])
        A = unit(np.cross(face, T))
        B = np.cross(T, A)
        w, th, cu = float(wide(t)[0]), float(thick(t)[0]), float(cup(t)[0])
        y = np.cos(a)
        z = np.sin(a)
        z = np.sign(z) * np.abs(z) ** .8
        P = (C + (w * y)[:, None] * A + (th * z - cu * (1 - y * y))[:, None] * B) * m
        P = H.out(P + np.array(e['root']) * m)
        if pick is None:
            A0 = unit(np.cross(face, unit(line[2] - line[0])))
            B0 = np.cross(unit(line[2] - line[0]), A0)
            R0 = H.out((np.array(e['root']) + (np.cos(a) * e['wide'][0] * e.get('rim', 1.35))[:, None] * A0
                + (np.sin(a) * max(e['thick'][0], .5 * e['wide'][0]) * e.get('rim', 1.35) * 1.1)[:, None] * B0) * m)
            rounded(c, s, loop, onto(s, R0, H.way(unit(line[2] - line[0]) * m), .03 * s.size))
            L = np.array([c.V[i] for i in loop])
            o = fitted(L, P)
            pick = [int(np.argmin(np.linalg.norm(P - p, axis=1))) for p in o]
        J = c.ring(J, P[pick], ('ear', i), 'coat', True, 0)
        line_.append(J)
        s.g['ear' + ('L' if side > 0 else 'R')].append(J)
    q = n // 4
    j = pick.index(n // 2)
    s.g['seams'].append([r[j] for r in line_])
    c.lid(np.roll(J, -(j - q // 2)), q, n // 2 - q, ('ear', 99), 'coat', True)

def horn(c, s, side):
    """A closed tube along a curve, sewn to the skin of the head. Its line is told in the axes of the beast."""
    e = s.horn
    m = np.array([side, 1, 1.])
    st = np.c_[np.array(e['line'], float), e['wide'], e['deep']]
    rows = e['rows']
    L = catmull(st, 240)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L[:, :3], axis=0), axis=1))]
    at = np.interp(np.linspace(0, run[-1], rows + 1), run, np.arange(241))
    T = unit(np.gradient(L[:, :3], axis=0))
    root = L[0, :3] * m
    loop = hole_at(c, s, root, *e['box'], r_from=s.head_row - 4)
    n = len(loop)
    a = 2 * math.pi * np.arange(n) / n
    Q = np.array([c.V[i] for i in loop])
    U = unit(np.cross(T[0], np.array(e.get('front', (0, 0, 1.)))))
    pick = None
    J = loop
    s.g['loops'].append(loop)
    last = T[0]
    s.g['hornrun'] = run[-1]
    for i, x in enumerate(at):
        k = min(int(x), 239)
        C = mix(L[k], L[k + 1], x - k)
        t_ = unit(mix(T[k], T[k + 1], x - k))
        U = unit(U - (U @ t_) * t_)
        W = np.cross(t_, U)
        r1, r2 = C[3], C[4]
        y, z = np.cos(a), np.sin(a)
        z = z * (1 - .16 * np.maximum(y, 0))
        P = (C[:3] + (r2 * y)[:, None] * U + (r1 * z)[:, None] * W) * m
        if pick is None:
            dip = lambda k: onto(s, root + (P - root) * k, T[0] * m, 2.4 * C[3])
            rounded(c, s, loop, dip(e.get('rim', 1.5)))
            Q = np.array([c.V[i] for i in loop])
            o = fitted(Q, P)
            pick = [int(np.argmin(np.linalg.norm(P - p, axis=1))) for p in o]
            skirt = dip(mix(1, e.get('rim', 1.5), .42))[pick]
            J = c.ring(J, skirt, ('skirt', 0), 'coat', False, 0)
            base = dip(1.0)[pick]
            J = c.ring(J, base, ('horn', 0), 'coat', True, 0)
            s.g.setdefault('joins', []).append(('horn', J))
            line = [J]
            continue
        if i < 4: P = mix(base[np.argsort(pick)] + (C[:3] - L[0, :3]) * m, P, i / 4)
        J = c.ring(J, P[pick], ('horn', i), 'horn', True, 0)
        line.append(J)
    j = pick.index(e.get('seam', n // 2))
    s.g['seams'].append([r[j] for r in line])
    q = n // 4
    c.lid(np.roll(J, -(j - q // 2)), q, n // 2 - q, ('horn', rows + .4), 'horn', True, bulge=T[-1] * m * st[-1, 3] * .5)

def ear_colours(s, tan, inner, rim):
    """Outside, inside and rim of the ears, from how each place looks along the front of the ear."""
    e = s.ear
    H = s.head
    def at(P, N):
        q = H.into(P)
        m = np.where(q[:, :1] > 0, 1, -1)
        q = q * np.c_[m, np.ones_like(m), np.ones_like(m)] - np.array(e['root'], F)
        nn = (N @ H.R.astype(F)) * np.c_[m, np.ones_like(m), np.ones_like(m)]
        f = unit(np.array(e['face'], float)).astype(F)
        front = nn @ f
        line = catmull(np.array(e['line'], float), 90).astype(F)
        d = np.stack([((q - l) ** 2).sum(1) for l in line])
        i = d.argmin(0)
        u = i / 90
        w = np.maximum(hermite(np.linspace(0, 1, len(e['wide'])), e['wide'])(u)[:, 0], 1e-4)
        edge = np.sqrt(d.min(0)) / w
        c = np.tile(np.asarray(tan, F), (len(P), 1))
        k = ramp(front, .05, .55) * (1 - ramp(edge, .72, .95))
        lay_ = lambda c, rgb, a: c + (np.asarray(rgb, F) - c) * np.asarray(a, F)[:, None]
        c = lay_(c, inner, .85 * k * (1 - .55 * ramp(u, .55, 1)))
        c = lay_(c, rim, .6 * ramp(edge, .80, 1.0) * ramp(u, .12, .35))
        return dict(colour=c, front=front, u=u)
    return at

def sinews(s, bones):
    """The furrows between the cannon bone and the sinew behind it, on both sides of each leg. Only the fine skin has them."""
    k = s.size
    for a, b, out, back in bones:
        a, b = np.array(a, float), np.array(b, float)
        s.field.tag = 'fore' if a[2] > 0 else 'hind'
        for sx in (1, -1):
            s.field.line([mix(a, b, u) + [sx * out * (1 - .12 * math.sin(math.pi * u)), 0, back] for u in (0, .33, .66, 1)], .0052 * k, -.0022 * k,
                True, WORLD, .3, high_only=True)

def hoof(c, s, L, st, side, name):
    """Two claws below the coronet, which meet over the cleft between the toes."""
    h = s.hoof
    n = len(L)
    P = np.array([c.V[i] for i in L])
    x0, y0, z0 = st[:3]
    x0 *= side
    s.g.setdefault('joins', []).append(('hoof', L))
    s.coronets[name] = L
    m = n // 4 + (n // 2 + n // 4) % 2
    for i in L:
        c.fix[i] = True
        c.V[i] = np.array([c.V[i][0], y0 + (h.get('slope', .16)) * (c.V[i][2] - z0), c.V[i][2]])
    f_, b_ = int(np.argmax(P[:, 2])), int(np.argmin(P[:, 2]))
    f_ = (b_ + n // 2) % n
    # The top of the cleft: from the front to the back, over the middle, a little below the coronet

    F_, B_ = np.array(c.V[L[f_]]), np.array(c.V[L[b_]])
    mid = [mix(F_, B_, j / m) + [0, -h['high'] * h.get('arch', .22) * math.sin(math.pi * j / m), 0] for j in range(1, m)]
    M = np.r_[L[f_], c.add(mid, ('hoof', 0), True), L[b_]]
    way = 1 if np.array(c.V[L[(f_ + 1) % n]])[0] > x0 else -1  # the loop leaves the front towards +x?
    for sx in (1, -1):
        # front, round the outside, back, home over the cleft
        d = way * sx
        outer = [L[(f_ + d * j) % n] for j in range(n // 2 + 1)]
        J = np.array(outer + list(M[1:-1][::-1]))
        N = len(J)
        no = n // 2
        heel = [J[no]]
        if sx > 0: s.g['seams'].append(list(M))
        def claw(t):
            """The outline at depth t, from 0 at the coronet to 1 on the ground."""
            long, wide, gap = h['long'], h['wide'] / 2, h['gap'] / 2
            toe = z0 + long * mix(.40, h.get('toe', .56), t)
            heel = z0 - long * mix(.36, .385, t)
            out = []
            for j in range(no + 1):
                u = j / no
                a = math.pi * u
                z = mix((toe + heel) / 2, 0, 0) + (toe - heel) / 2 * math.cos(a)
                w = math.sin(a) ** .72
                w *= mix(1.0, .90, (1 - u) if u < .5 else 0)
                x = gap + (wide * mix(.92, 1.0, t)) * w * (1 - .16 * (math.cos(a) > 0) * math.cos(a) ** 2)
                x = max(x, gap + wide * .16 * (1 if j in (0, no) else 0))
                out.append([x0 + sx * x, 0, z])
            for j in range(1, m):
                u = j / m
                z = mix(heel, toe, u)
                out.append([x0 + sx * (gap + .12 * wide * math.sin(math.pi * u) * (1 - .3 * t)), 0, z])
            out = np.array(out)
            out[:, 1] = y0 * (1 - t) - 0
            return out
        top = np.array([c.V[i] for i in J])
        for q, (t, y) in enumerate(((.12, .93), (.45, .60), (.80, .22), (.97, .035), (1.0, .0))):
            C = claw(t if t < 1 else .97)
            C[:, 1] = top[:, 1] * y if y else 0
            if t <= .12: C[:, [0, 2]] = mix(top[:, [0, 2]], C[:, [0, 2]], .35)
            elif t <= .45: C[:, [0, 2]] = mix(top[:, [0, 2]], C[:, [0, 2]], .85)
            if t >= 1:
                e = C.mean(0)
                C = e + (C - e) * .90
            # The gait turns the hoof over a line on the ground, by up to 0.34 rad while it still stands. The tip of the toe lies in front of
            # that line and curves up as steeply, so that no part of it goes into the ground.
            # The leg leans a little to the side, too: the sole rises by a third of a millimetre to its outer edge.
            C[:, 1] = np.maximum(C[:, 1], np.maximum(.37 * (C[:, 2] - s.pivot[name]), .015 * np.abs(C[:, 0] - x0)))
            P2 = C if d > 0 else C
            J = np.array(J)
            I2 = c.add(P2, ('hoof', q + 1), True)
            for k in range(N):
                a, b = J[k], J[(k + 1) % N]
                a2, b2 = I2[k], I2[(k + 1) % N]
                c.quad(*((a, b, b2, a2) if d > 0 else (b, a, a2, b2)), 'hoof')
            J = I2
            heel.append(J[no])
        s.g['seams'].append(heel); s.g['loops'].append(J)
        o = J if d > 0 else J[::-1]
        w = 2 if N // 2 > 4 else 1
        o = np.roll(o, 1 if d > 0 else 2)
        c.lid(o, w, N // 2 - w, ('hoof', 9), 'hoof', True)

# ---------------------------------------------------------------------------
# Bones, seams of the picture, and the way out of Blender
# ---------------------------------------------------------------------------

def smooth_weights(W, E, n, rounds, hold):
    deg = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    for _ in range(rounds):
        S = np.stack([np.bincount(E[:, 0], W[E[:, 1], b], n) + np.bincount(E[:, 1], W[E[:, 0], b], n) for b in range(W.shape[1])], 1) / deg
        W = np.where(hold[:, None], W, (W + S) / 2)
    return W
BONES = ['root', 'spine', 'chest', 'leg_FL_upper', 'leg_FL_lower', 'leg_FL_hoof', 'leg_FR_upper', 'leg_FR_lower', 'leg_FR_hoof', 'neck', 'head',
    'ear_L', 'ear_R', 'leg_BL_upper', 'leg_BL_lower', 'leg_BL_hoof', 'leg_BR_upper', 'leg_BR_lower', 'leg_BR_hoof', 'tail']

def weigh(s, V, faces, tags, at):
    """The weight of each bone on each corner, from the ring it stands in and its place. 'at': the joints at rest."""
    n = len(V)
    W = np.zeros((n, 20))
    b = {k: i for i, k in enumerate(BONES)}
    hold = np.zeros(n, bool)
    hr = s.head_row
    w = s.weights
    tags = [t[1:] if t[0] == 'rim' else t for t in tags]
    J = {k: np.array(p) for k, p in at.items()}
    ringno = np.zeros(n)
    # How far a corner lies along the body: the number of its ring; corners that moved off their ring keep it

    for i, t in enumerate(tags): ringno[i] = t[1] if t[0] == 'tube' else -1 if t[0] == 'rump' else 1e3
    lin = lambda x, a, b_: clip01((x - a) / (b_ - a))
    soft = lambda x, a, b_: mix(lin(x, a, b_), ramp(x, a, b_), .6)
    z = V[:, 2]
    chest = ramp(z, *w['chest'])
    # The lower edge of a neck, with the dewlap, hangs on the breast: it counts as a place further back, and turns less than the crest does.
    for i in {t[1] for t in tags if t[0] == 'tube'}:
        ring = np.array([t[0] == 'tube' and t[1] == i for t in tags])
        middle = (V[ring, 1].max() + V[ring, 1].min()) / 2
        ringno[ring] -= w.get('sag', 0) * clip01((middle - V[ring, 1]) / max(middle - V[ring, 1].min(), 1e-6))
    neck = soft(ringno, *w['neck'])
    head = soft(ringno, *w['head'])
    W[:, b['head']] = head
    W[:, b['neck']] = (1 - head) * neck
    rest = (1 - head) * (1 - neck)
    W[:, b['chest']] = rest * chest
    W[:, b['spine']] = rest * (1 - chest)
    part = {}
    for leg in ('FL', 'FR', 'BL', 'BR'):
        up, low, ho = (J[f'leg_{leg}_{p}'] for p in ('upper', 'lower', 'hoof'))
        q = w['fore' if leg[0] == 'F' else 'hind']
        mine = np.array([t[0] == leg for t in tags])
        trunk = np.array([t[0] in ('tube', 'rump') for t in tags])
        y = V[:, 1]
        t = clip01((up[1] - y) / (up[1] - low[1]))
        axis = up[None] + (low - up)[None] * t[:, None]
        axis[:, 0] = mix(q['x'] * np.sign(up[0]), low[0], t)
        x = V[:, 0] * np.sign(up[0])
        d = np.sqrt(((V[:, 0] - axis[:, 0]) / q['r'][0]) ** 2 + ((z - axis[:, 2] - q.get('dz', 0)) / q['r'][1]) ** 2)
        u = (1 - ramp(d, *q['fall'])) * (1 - ramp(y, *q['top'])) * mix(lin(x, -q['across'][0], q['across'][1]),
            ramp(x, -q['across'][0], q['across'][1]), .4)
        own = np.array([float(ramp(t[1], *q.get('own', (-1., .5)))) if t[0] == leg else 0. for t in tags])
        u = np.where(mine, u + (1 - u) * own, np.where(trunk, u, 0))
        part[leg] = (u, mine, low, q)
    for pair in (('FL', 'FR'), ('BL', 'BR')):
        (ua, *_), (ub, *_) = part[pair[0]], part[pair[1]]
        both = 1 - (1 - ua) * (1 - ub)
        W *= (1 - both)[:, None]
        k = both / np.maximum(ua + ub, 1e-9)
        for leg, u in zip(pair, (ua * k, ub * k)):
            _, mine, low, q = part[leg]
            mid = low[1] + q.get('lift', 0)
            lower = np.where(mine, 1 - mix(lin(y, mid - q['knee'], mid + q['knee']), ramp(y, mid - q['knee'], mid + q['knee']), .25), 0)
            toe = np.where(mine, 1 - mix(lin(y, *q['fetlock']), ramp(y, *q['fetlock']), .25), 0)
            W[:, b[f'leg_{leg}_upper']] = u * (1 - lower)
            W[:, b[f'leg_{leg}_lower']] = u * lower * (1 - toe)
            W[:, b[f'leg_{leg}_hoof']] = u * lower * toe
            hold |= mine & (y < low[1] + q['knee'])
    for i, t in enumerate(tags):
        if t[0] == 'ear':
            e = b['ear_L' if V[i, 0] > 0 else 'ear_R']
            k = ramp(t[1], *w.get('ear', (.2, 4.6))) if t[1] < 99 else 1
            W[i] = 0
            W[i, e] = k
            W[i, b['head']] = 1 - k
            hold[i] = True
        elif t[0] == 'tail':
            k = (ramp(t[1], *w['tail']) if t[1] < 99 else 1) * (1 - w.get('lag', 0) * ramp(t[1], w['tail'][1] - 1.5, 9))
            W[i] = 0
            W[i, b['tail']] = k
            W[i, b['spine']] = 1 - k
            hold[i] = t[1] > w['tail'][1]
        elif t[0] in ('lid', 'ball', 'horn', 'skirt', 'muzzle'):
            W[i] = 0
            W[i, b['head']] = 1
            hold[i] = True
        elif t[0] == 'hoof':
            leg = ('F' if z[i] > 0 else 'B') + ('L' if V[i, 0] > 0 else 'R')
            W[i] = 0
            W[i, b[f'leg_{leg}_hoof']] = 1
            hold[i] = True
        elif t[0] == 'tube' and t[1] >= w['head'][1]: hold[i] = True
    for L in s.coronets.values():
        for i in L:
            k = s.new[i]
            leg = ('F' if z[k] > 0 else 'B') + ('L' if V[k, 0] > 0 else 'R')
            W[k] = 0
            W[k, b[f'leg_{leg}_hoof']] = 1
            hold[k] = True
    E = np.unique(np.sort(edges_of(faces), 1), axis=0)
    W = smooth_weights(W, E, n, w.get('smooth', 6), hold)
    order = np.argsort(-W, 1)[:, :4]
    top = np.take_along_axis(W, order, 1)
    top[top < .004] = 0
    top /= top.sum(1, keepdims=True)
    return order, top

def seams_of(s, new, faces, parts, tags):
    """Edges where the picture is cut, as pairs of corners."""
    cut = set()
    I = np.vectorize(lambda i: new.get(i, -1))(s.g['tube'])
    n = s.columns
    def add(*L):
        for a, b in zip(L[:-1], L[1:]):
            if a >= 0 and b >= 0: cut.add((min(a, b), max(a, b)))
    add(*I[:, 0])
    ring = I[s.cut_row]
    add(*ring, ring[0])
    R = np.vectorize(lambda i: new.get(i, -1))(s.g['rump'])
    m = R.shape[1] // 2
    add(*R[s.tail_hole[1]:, m])
    M = np.vectorize(lambda i: new.get(i, -1))(s.g['muzzle'])
    add(*M[M.shape[0] // 2:, M.shape[1] // 2])
    for L in s.g['loops']:
        L = [new[i] for i in L]
        add(*L, L[0])
    for L in s.g['seams']: add(*[new[i] for i in L])
    E = {}
    for f, p in zip(faces, parts):
        for a, b in zip(f, f[1:] + f[:1]): E.setdefault((min(a, b), max(a, b)), set()).add(p)
    cut |= {e for e, p in E.items() if len(p) > 1}
    return cut

def pack(uv, faces, start, ids, hard, size, apart=56):
    """
    Packs the islands. What is wet or polished stays 'apart' points of the picture from all coat, because the small pictures and WebP mix points up to
    a dozen apart, and one point of an eye would make the wool beside it shine. For that, each hard island is packed with copies of itself all round.
    """
    # Blender takes islands that lie over each other for one. So each island starts in a cell of its own, and touches none but its copies.
    own = {k: n for n, k in enumerate(dict.fromkeys(ids))}
    low = np.full((len(own), 2), np.inf)
    high = -low
    for i in range(len(faces)):
        q = uv[start[i]:start[i + 1]]
        low[own[ids[i]]] = np.minimum(low[own[ids[i]]], q.min(0))
        high[own[ids[i]]] = np.maximum(high[own[ids[i]]], q.max(0))
    wide = (high - low).max()
    row = math.ceil(math.sqrt(len(own)))

    def go(step):
        cell = 1.1 * wide + 2.5 * step
        home = {k: np.array([n % row, n // row]) * cell - low[n] for k, n in own.items()}
        corner = {}
        at = []
        shape = []
        flat = []
        for i, f in enumerate(faces):
            q = uv[start[i]:start[i + 1]] + home[ids[i]]
            for ring in range(4 if hard[i] and step else 1):
                for way in range(8 if ring else 1):
                    d = np.array([math.cos(way * math.pi / 4), math.sin(way * math.pi / 4)]) * step * ring / 3
                    face = []
                    for v, p in zip(f, q + d):
                        k = (ids[i], v, round(float(p[0]) * 1e7), round(float(p[1]) * 1e7), ring, way)
                        if k not in corner:
                            corner[k] = len(at)
                            at.append((p[0], p[1], 0))
                        face.append(corner[k])
                        flat.append(p)
                    shape.append((face, i if not ring else -1))
        me = bpy.data.meshes.new('islands')
        me.from_pydata(at, [], [q for q, _ in shape])
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(flat, F).ravel())
        o = bpy.data.objects.new('islands', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, merge_overlap=bool(step), margin_method='FRACTION', margin=10 / size, shape_method='CONCAVE')
        bpy.ops.object.mode_set(mode='OBJECT')
        got = np.empty(len(me.loops) * 2, F)
        me.uv_layers['UVMap'].data.foreach_get('uv', got)
        got = got.reshape(-1, 2)
        mine = np.repeat([i >= 0 for _, i in shape], [len(q) for q, _ in shape])
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        return got[mine]
    # How much the packing shrinks everything is known only afterwards

    step = 0
    for _ in range(3):
        out = go(step)
        big = lambda q: sum(abs((q[a + 1] - q[a])[0] * (q[a + 2] - q[a])[1] - (q[a + 1] - q[a])[1] * (q[a + 2] - q[a])[0]) for a in start[:-1])
        step = apart / size / math.sqrt(big(out) / big(uv))
    return go(step)

def unwrap(o, cut, faces, tags, parts, s, size=2048):
    """Flattens the skin along its seams, gives each island its share of the picture, and packs them."""
    me = o.data
    key = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', key)
    key = np.sort(key.reshape(-1, 2), 1)
    me.edges.foreach_set('use_seam', np.array([tuple(e) in cut for e in key]))
    if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=.002, iterations=60, no_flip=True) if s.kind else None
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, F)
    me.uv_layers['UVMap'].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    # Islands: faces that share an edge without a seam

    parent = list(range(len(faces)))
    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    seen = {}
    for i, f in enumerate(faces):
        for a, b in zip(f, f[1:] + f[:1]):
            e = (min(a, b), max(a, b))
            if e in cut: continue
            if e in seen: parent[root(i)] = root(seen[e])
            else: seen[e] = i
    ids = np.array([root(i) for i in range(len(faces))])
    start = np.r_[0, np.cumsum([len(f) for f in faces])]
    V = places(me)
    info = []
    for r in np.unique(ids):
        fs = np.flatnonzero(ids == r)
        A = U = 0
        for i in fs:
            f = faces[i]
            q = uv[start[i]:start[i + 1]]
            for k in range(1, len(f) - 1):
                A += np.linalg.norm(np.cross(V[f[k]] - V[f[0]], V[f[k + 1]] - V[f[0]])) / 2
                a, b = q[k] - q[0], q[k + 1] - q[0]
                U += abs(a[0] * b[1] - a[1] * b[0]) / 2
        from collections import Counter
        names = Counter(tags[v][0] for i in fs for v in faces[i])
        kind = parts[fs[0]] if parts[fs[0]] != 'coat' else 'face' if any(tags[v][0] in ('muzzle', 'lid') for i in fs
            for v in faces[i]) else names.most_common(1)[0][0]
        kind = 'leg' if kind in ('FL', 'FR', 'BL', 'BR') else kind
        k = math.sqrt(A / max(U, 1e-12)) * s.share.get(kind, 1)
        L = np.concatenate([np.arange(start[i], start[i + 1]) for i in fs])
        c = uv[L].mean(0)
        uv[L] = (uv[L] - c) * k * .1
        info.append((kind, len(fs), round(A * 1e4, 1)))
    uv = pack(uv, faces, start, ids, np.array([p != 'coat' for p in parts]), size)
    me.uv_layers['UVMap'].data.foreach_set('uv', uv.astype(F).ravel())
    U = 0
    for i, f in enumerate(faces):
        q = uv[start[i]:start[i + 1]]
        for k in range(1, len(f) - 1):
            a, b = q[k] - q[0], q[k + 1] - q[0]
            U += abs(a[0] * b[1] - a[1] * b[0]) / 2
    print('islands:', sorted(info, key=lambda x: -x[2])[:12], len(info), f'{100 * U:.0f}% of the picture', flush=True)
    return uv

def triangles(V, faces):
    """Two triangles for each quad, along the diagonal that bends least. Gives corners of faces, not of the mesh."""
    T = []
    k = 0
    for f in faces:
        if len(f) == 3: T.append((k, k + 1, k + 2))
        else:
            p = V[f].astype(float)
            nn = lambda a, b, c: unit(np.cross(p[b] - p[a], p[c] - p[a]))
            d1 = nn(0, 1, 2) @ nn(0, 2, 3)
            d2 = nn(0, 1, 3) @ nn(1, 2, 3)
            l1, l2 = np.linalg.norm(p[2] - p[0]), np.linalg.norm(p[3] - p[1])
            T += [(k, k + 1, k + 2), (k, k + 2, k + 3)] if d1 - .05 * l1 / (l1 + l2) >= d2 - .05 * l2 / (l1 + l2) else [(k, k + 1, k + 3),
                (k + 1, k + 2, k + 3)]
        k += len(f)
    return np.array(T)

def ship(s, V, N, faces, parts, uv, order, top, path):
    """Two meshes as plain numbers: the coat, and what is horn: horns, hooves and eyes."""
    T = triangles(V, faces)
    L = np.array([v for f in faces for v in f])
    owner = np.repeat(np.arange(len(faces)), [len(f) for f in faces])
    out = {}
    for name, mine in (('coat', lambda p: p == 'coat'), ('horns_hooves', lambda p: p != 'coat')):
        keep = np.array([mine(p) for p in parts])[owner]
        t = T[keep[T[:, 0]]]
        used = np.unique(t)
        key = {}
        back = {}
        at = []
        for c in used:
            k = (int(L[c]), round(float(uv[c, 0]) * 1e5), round(float(uv[c, 1]) * 1e5))
            if k not in key:
                key[k] = len(at)
                at.append(c)
            back[c] = key[k]
        at = np.array(at)
        v = L[at]
        out[name] = dict(position=V[v].astype(float).ravel().tolist(), normal=N[v].astype(float).ravel().tolist(),
            uv=np.stack([uv[at, 0], 1 - uv[at, 1]], 1).astype(float).ravel().tolist(), joints=order[v].ravel().tolist(),
            weights=top[v].astype(float).ravel().tolist(), index=[back[c] for c in t.ravel()],
            hold=[j for j, c in enumerate(v) if c in getattr(s, 'held', ())])
        print(name, len(at), 'corners', len(t), 'triangles', flush=True)
    json.dump(out, open(path, 'w'))

def twist(s, P):
    """Turns the head to the side about the upright line through the poll, the neck in part. The beast is shaped looking straight on."""
    if not s.yaw: return P
    z0 = s.head.at[2]
    q = P.astype(float).copy()
    a = s.yaw * s.turned(P)
    dx, dz = q[:, 0].copy(), q[:, 2] - z0
    q[:, 0] = dx * np.cos(a) + dz * np.sin(a)
    q[:, 2] = z0 - dx * np.sin(a) + dz * np.cos(a)
    return q.astype(P.dtype)

# ---------------------------------------------------------------------------
# The fine skin and its pictures
# ---------------------------------------------------------------------------

import zlib, struct

def write_png(path, A):
    A = np.ascontiguousarray(A.astype(np.uint8))
    h, w, c = A.shape
    raw = np.concatenate([np.zeros((h, 1), np.uint8), A.reshape(h, -1)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6))
        + ch(b'IEND', b''))
to_srgb = lambda x: np.where(x <= .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
from_srgb = lambda c: np.where(np.asarray(c, float) <= .04045, np.asarray(c, float) / 12.92, ((np.asarray(c, float) + .055) / 1.055) ** 2.4)
hexa = lambda h: from_srgb(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.)

PARTS = ['coat', 'eye', 'hoof', 'horn']
# No hair, skin or wool shines more than this. The compression takes up to 0.03 of it (see pictures() for what more it could take), and 0.85 is asked for.
MATTE = .905

def fine_skin(s, V, faces, parts, tags, fix, uv, levels):
    """The cage, subdivided and drawn onto the field, with the relief and the paint of the kind. Not yet turned to the side."""
    n = len(V)
    body, tail_, out_ = groups_of(tags, fix)
    part = np.zeros((n, 3))
    E = {}
    for f, p in zip(faces, parts):
        for v in f: E.setdefault(v, set()).add(p)
    for v, ps in E.items(): part[v] = [float('eye' in ps), float('hoof' in ps), float('horn' in ps)]
    leg = np.array([1.0 if t[0] in ('FL', 'FR', 'BL', 'BR') else 0.0 for t in tags])
    ear = np.array([1.0 if t[0] == 'ear' else 0.0 for t in tags])
    tail = np.array([1.0 if t[0] == 'tail' else 0.0 for t in tags])
    lid = np.array([(0, .12, .5, 1.0)[t[1]] if t[0] == 'lid' else 0.0 for t in tags])
    hornrun = np.array([t[1] if t[0] == 'horn' else 0.0 for t in tags])
    o = make_object('cage_', V, faces, dict(hornrun=hornrun, body=body, tail_=tail_, out_=out_, part=part, leg=leg, ear=ear, tail=tail, lid=lid), uv)
    pm = o.data.attributes.new('kind', 'INT', 'FACE')
    pm.data.foreach_set('value', np.array([PARTS.index(p) for p in parts], np.int32))
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = levels
    m.uv_smooth = 'NONE'
    m.use_limit_surface = True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    bpy.data.objects.remove(o, do_unlink=True)
    P = places(me)
    lap(f'subdivided: {len(P)} corners')
    P = settle_groups(s.field, P, attr_of(me, 'body'), attr_of(me, 'tail_'), attr_of(me, 'out_'), 3, e=.0015 * s.size, pad=.02 * s.size)
    # The kind of each corner: a corner on a border counts for what is not coat

    kf = np.empty(len(me.polygons), np.int32)
    me.attributes['kind'].data.foreach_get('value', kf)
    Q = quads_of(me)
    kind = np.zeros(len(P), np.int32)
    for k in (1, 2, 3): kind[np.unique(Q[kf == k])] = k
    put_places(me, P)
    lap('on the field')
    return me, P, kind, {k: attr_of(me, k) for k in ('leg', 'ear', 'tail', 'lid', 'body', 'hornrun')}

def finish(me, P, N, lift, colour, rough, name='fine'):
    """Relief along the light, then colour and roughness as they are baked."""
    put_places(me, P + N * lift[:, None])
    set_attr(me, 'paint', np.c_[colour, np.ones(len(P))])
    set_attr(me, 'rough', rough)
    me.materials.clear()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.update()
    h = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(h)
    return h

def bake(h, size, ao=.12, samples=48):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    out = {}
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.light_settings.distance = ao
    m = bpy.data.materials.new('bake')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new('ShaderNodeTexImage')
    em = nt.nodes.new('ShaderNodeEmission')
    to = nt.nodes.new('ShaderNodeOutputMaterial')
    a = nt.nodes.new('ShaderNodeAttribute')
    nt.links.new(em.outputs[0], to.inputs[0])
    nt.links.new(a.outputs['Color'], em.inputs[0])
    h.data.materials.clear()
    h.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    h.select_set(True)
    bpy.context.view_layer.objects.active = h
    hidden = [o for o in bpy.data.objects if o is not h and o.type == 'MESH' and not o.hide_render]
    for o in hidden: o.hide_render = True
    for what, attr, kind, spp in (('paint', 'paint', 'EMIT', 4), ('rough', 'rough', 'EMIT', 4), ('light', None, 'NORMAL', 4),
            ('ao', None, 'AO', samples)):
        im = bpy.data.images.new(what, size, size, alpha=True, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        im.generated_color = (0, 0, 0, 0)
        tex.image = im
        nt.nodes.active = tex
        tex.select = True
        if attr: a.attribute_name = attr
        sc.cycles.samples = spp
        sc.render.bake.use_clear = True
        sc.render.bake.margin = 0
        sc.render.bake.normal_space = 'OBJECT'
        bpy.ops.object.bake(type=kind, use_clear=True, margin=0, use_selected_to_active=False,
            **({'normal_space': 'OBJECT', 'normal_r': 'POS_X', 'normal_g': 'POS_Y', 'normal_b': 'POS_Z'} if kind == 'NORMAL' else {}))
        A = np.empty(size * size * 4, F)
        im.pixels.foreach_get(A)
        out[what] = A.reshape(size, size, 4)[::-1]
        bpy.data.images.remove(im)
        lap('baked ' + what)
    for o in hidden: o.hide_render = False
    n = out['light'][..., :3] * 2 - 1
    out['light'] = np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1)
    return out

def raster(tri_uv, size, visit):
    """Calls visit(rows, columns, weights of the three corners, triangle) for every texel whose middle is in a triangle, and a hair beyond."""
    P = tri_uv * [size, -size] + [0, size]  # columns, rows from the top
    for k, (a, b, c) in enumerate(P):
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c) - .5).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c) + .5).astype(int), size - 1)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9: continue
        X_, Y_ = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        wb = ((X_ - a[0]) * (c[1] - a[1]) - (Y_ - a[1]) * (c[0] - a[0])) / d
        wc = ((b[0] - a[0]) * (Y_ - a[1]) - (b[1] - a[1]) * (X_ - a[0])) / d
        wa = 1 - wb - wc
        e = .75 * max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(c - b)) / abs(d)
        m = (wa > -e) & (wb > -e) & (wc > -e)
        if m.any(): visit((Y_[m] - .5).astype(int), (X_[m] - .5).astype(int), np.stack([wa[m], wb[m], wc[m]], 1), k)

def spread(A, have, rounds):
    """Fills texels without a picture from their neighbours, ring by ring."""
    A = A.copy()
    have = have.copy()
    for _ in range(rounds):
        S = np.zeros_like(A)
        C = np.zeros(have.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            q = np.roll(have, (dy, dx), (0, 1))
            S += np.roll(A, (dy, dx), (0, 1)) * q[..., None]
            C += q
        new = ~have & (C > 0)
        if not new.any(): break
        A[new] = S[new] / C[new][:, None]
        have |= new
    return A, have

def calm(A, wide):
    """A little less sharp, by 'wide' points of the picture."""
    R = math.ceil(3 * wide)
    w = np.exp(-np.arange(-R, R + 1) ** 2 / (2 * wide ** 2))
    w /= w.sum()
    for axis in (0, 1): A = sum(np.roll(A, i, axis) * F(q) for i, q in zip(range(-R, R + 1), w))
    return A

def around(A, reach):
    """The lightest and the darkest point within 'reach' points to each side."""
    out = []
    for pick in (np.maximum, np.minimum):
        B = A
        for axis in (0, 1):
            C = B
            for i in range(1, reach + 1): C = pick(C, pick(np.roll(B, i, axis), np.roll(B, -i, axis)))
            B = C
        out.append(B)
    return out

def pictures(maps, V, N, faces, uv, size, path, kinds):
    """The pictures of the model for the viewer. The relief is told in the axes that three.js finds for each triangle of the low mesh."""
    T = triangles(V, faces)
    L = np.array([v for f in faces for v in f])
    light = np.zeros((size, size, 3), F)
    light[..., 2] = 1
    have = np.zeros((size, size), bool)
    base = maps['paint'][..., 3] > .5
    world = maps['light']
    owner = np.repeat(np.arange(len(faces)), [len(f) for f in faces])
    region = np.zeros((size, size), np.uint8)
    def visit(r, c, w, k):
        t = T[k]
        p = V[L[t]].astype(float)
        q = uv[t].astype(float)
        n = unit(w @ N[L[t]].astype(float))
        e1, e2 = p[1] - p[0], p[2] - p[0]
        u1, u2 = q[1] - q[0], q[2] - q[0]
        # As getTangentFrame() does, for two steps along the triangle

        q1p = np.cross(e2, n)
        q0p = np.cross(n, e1)
        Tn = q1p * u1[0] + q0p * u2[0]
        B = q1p * u1[1] + q0p * u2[1]
        det = np.maximum((Tn * Tn).sum(1), (B * B).sum(1))
        k_ = 1 / np.sqrt(np.maximum(det, 1e-30))
        Tn *= k_[:, None]
        B *= k_[:, None]
        g = world[r, c].astype(float)
        ok = base[r, c]
        # n = a T + b B + d N, solved

        M = np.stack([Tn, B, n], 2)
        d = np.abs(np.linalg.det(M))
        ok &= d > 1e-6
        if not ok.any(): return
        x = np.linalg.solve(M[ok], g[ok][..., None])[..., 0]
        x = unit(x)
        x[:, 2] = np.maximum(x[:, 2], .12)
        light[r[ok], c[ok]] = unit(x)
        have[r[ok], c[ok]] = True
        region[r[ok], c[ok]] = kinds[owner[t[0]]]
    raster(uv[T], size, visit)
    lap('turned the light')
    miss = base & ~have
    print(f'texels: {base.mean():.3f} of the picture, {miss.sum()} without a triangle', flush=True)
    n, _ = spread(light, have, 14)
    c, _ = spread(maps['paint'][..., :3], base, 14)
    # Beside the coat the picture is as matte as the coat. Only a narrow edge round the wet and the polished islands is as smooth as they are.
    hard = np.isin(region, [PARTS.index(p) for p in PARTS if p != 'coat']) & have
    wool = base & ~spread(hard[..., None].astype(F), hard, 3)[1]
    r = np.where(wool[..., None], np.maximum(maps['rough'][..., :1], MATTE), maps['rough'][..., :1][wool].mean(0))
    shine, edge = spread(maps['rough'][..., :1], hard, 14)
    r = np.where((edge & ~wool)[..., None], shine, r)
    a, _ = spread(maps['ao'][..., :1], base, 14)
    g, _ = spread(region[..., None].astype(F), have, 14)
    far = lambda A, h: np.where(h[..., None], A, A[h].mean(0))
    _, near = spread(light, have, 14)
    n = unit(np.where(near[..., None], n, [0, 0, 1]))
    c, a = (far(q, near) for q in (c, a))
    byte = lambda x: np.clip(np.round(x * 255), 0, 255)
    # Grain finer than two points of the picture is noise of the light rays, and makes the files large

    n, c, a = unit(calm(n, .50)), calm(c, .45), calm(a, 1.3)
    # WebP keeps colours at half the size, so a sharp step of the shade (red) leaks into the roughness (green), up to 0.12 in the small picture.
    # So the shade has no step of more than a half, and on the dark side of a steep step, where the roughness would drop, the coat is rougher by
    # as much. That is one or two points in a hundred. All others stay between 0.85 and 0.95: wool that is rougher everywhere looks like chalk.
    a = np.maximum(a, around(a, 16)[0] - .5)
    dark = around(a, 16)[0] - a
    r = np.where((wool | ~edge)[..., None], np.minimum(r + .5 * np.maximum(dark - .25, 0), 1), r)
    write_png(path + '-colour.png', byte(to_srgb(np.clip(c, 0, 1))))
    write_png(path + '-normal.png', byte(n * .5 + .5))
    write_png(path + '-orm.png', byte(np.concatenate([a, r, np.zeros_like(r)], -1)))
    lap('pictures')

# ---------------------------------------------------------------------------
# Hair, wool and colour
# ---------------------------------------------------------------------------

def lay(c, rgb, w):
    c += (np.asarray(rgb, F) - c) * np.asarray(w, F)[:, None]
    return c

def near(P, pts, wide):
    """1 on a line through places, falling to 0 beside it."""
    C = catmull(np.array(pts, float), 8 * (len(pts) - 1)).astype(F)
    best = np.full(len(P), 1e9, F)
    for a, b in zip(C[:-1], C[1:]):
        d = b - a
        q = P - a
        t = np.clip(q @ d / (d @ d), 0, 1)
        best = np.minimum(best, ((q - t[:, None] * d) ** 2).sum(1))
    return np.exp(-best / wide ** 2)

def mirrored(P):
    Q = P.copy()
    Q[:, 0] = abs(Q[:, 0])
    return Q

def stretched(P, way, long, short, off=0.0):
    """Noise that is 'long' cells for each metre along the unit vectors 'way', and 'short' across: hair that lies that way."""
    a = (P * way).sum(1, keepdims=True)
    return noise(P * F(short) + way * a * F(long - short), 1.0, off)

def tangent(N, way):
    w = way - (way * N).sum(1, keepdims=True) * N
    return unit(w).astype(F)

def tufts(P, N, where, flow, gap, long, wide, high, curl, seed=5, spread_=.6):
    """Locks of wool: thousands of short curved strands that lie over each other like shingles. Gives for each place the height of the strand on top,
    how far it is towards its tip, a number of its own from 0 to 1, and how near its middle one is. 'flow': the way they lie; 'gap': about how far apart they stand."""
    rng = np.random.default_rng(seed)
    i = np.flatnonzero(where > .15)
    rng.shuffle(i)
    g = np.floor(P[i] / gap + rng.random(3)).astype(np.int64)
    _, one = np.unique(g @ np.array([1, 4096, 4096 * 4096]), return_index=True)
    i = i[one]
    n = len(i)
    print(n, 'locks', flush=True)
    p, nn = P[i], N[i]
    turn = (rng.random(n).astype(F) - .5) * 2 * spread_ + (noise(p, 38 / (gap / .006), 5.) - .5) * 2.6 * spread_ * 1.6
    t = tangent(nn, flow[i])
    b = np.cross(nn, t)
    c, s_ = np.cos(turn)[:, None], np.sin(turn)[:, None]
    t, b = t * c + b * s_, b * c - t * s_
    L = long * (.7 + .6 * rng.random(n)).astype(F)
    W = wide * (.7 + .6 * rng.random(n)).astype(F)
    own = rng.random(n).astype(F)
    up = high * (.75 + .5 * own)
    k = (curl * np.sign(noise(p, 60 / (gap / .006), 9.) - .5 + .25 * (rng.random(n) - .5)) * (.5 + rng.random(n))).astype(F)
    size = where[i].astype(F)
    cell = long * 1.0
    key = lambda c: c @ np.array([1, 2048, 2048 * 2048])
    G = np.floor(p / cell).astype(np.int64) + 512
    o = np.argsort(key(G), kind='stable')
    p, nn, t, b, L, W, own, up, k, size = (a[o] for a in (p, nn, t, b, L, W, own, up, k, size))
    K = key(G)[o]
    starts = {}
    uk, first, count = np.unique(K, return_index=True, return_counts=True)
    def run(Q, M):
        C = np.floor(Q / cell).astype(np.int64) + 512
        best = np.zeros(len(Q), F)
        tip = np.zeros(len(Q), F)
        who = np.zeros(len(Q), F)
        mid = np.zeros(len(Q), F)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    q = key(C + [dx, dy, dz])
                    at = np.searchsorted(uk, q)
                    at = np.minimum(at, len(uk) - 1)
                    have = uk[at] == q
                    if not have.any(): continue
                    for slot in range(int(count[at[have]].max())):
                        j = np.flatnonzero(have & (count[at] > slot))
                        a = first[at[j]] + slot
                        r = Q[j] - p[a]
                        u = (r * t[a]).sum(1) / L[a]
                        m = abs(u) < .5
                        if not m.any(): continue
                        j, a, r, u = j[m], a[m], r[m], u[m]
                        v = (r * b[a]).sum(1) - k[a] * (u * L[a]) ** 2 + .10 * W[a] * np.sin(u * 19 + own[a] * 40)
                        w = W[a] * (1 - .55 * ramp(u, .1, .5))
                        x = v / w
                        m = (abs(x) < 1) & (abs((r * nn[a]).sum(1)) < 1.2 * wide) & ((M[j] * nn[a]).sum(1) > .2)
                        if not m.any(): continue
                        j, a, u, x = j[m], a[m], u[m], x[m]
                        h = up[a] * size[a] * ((.30 + .70 * (u + .5)) * np.sqrt(1 - x * x) * (1 - ramp(u, .36, .5) * .8) + .055
                            * np.cos(x * 9 + own[a] * 30))
                        m = h > best[j]
                        j = j[m]
                        best[j] = h[m]
                        tip[j] = u[m] + .5
                        who[j] = own[a[m]]
                        mid[j] = 1 - abs(x[m])
        return np.stack([best / high, tip, who, mid], 1)
    return chunks(run, P.astype(F), N.astype(F), size=20000).T

def eye_paint(s, P, c, r, lift, kind, ring, white, slit=(.52, .20), dark=(.010, .006, .004)):
    """A clear, wet eye: iris with rays, a level pupil, a dark edge. Not a mark or a cloud in it."""
    for side in 'LR':
        E = s.g['eye' + side]
        i = np.flatnonzero((kind == 1) & (P[:, 0] * E.at[0] > 0))
        q = E.into(P[i])
        e = s.eye
        x, y = q[:, 0] / e['wide'], q[:, 1] / e['wide']
        d = np.hypot(x, y)
        a = np.arctan2(y, x)
        rays = noise(np.c_[np.cos(a) * 9, np.sin(a) * 9, d * 1.6], 1.0, 3.0) * .5 + noise(np.c_[np.cos(a) * 22, np.sin(a) * 22, d * 2], 1.0, 9.0) * .5
        k = np.tile(np.asarray(white, F), (len(i), 1))
        iris = np.asarray(ring, F)[None] * (.45 + 1.1 * rays[:, None]) * (1.15 - .5 * ramp(d, .35, .75))[:, None]
        k = k + (iris - k) * (1 - ramp(d, .74, .80))[:, None]
        k = lay(k, dark, np.exp(-((d - .77) / .07) ** 2) * .9)
        pupil = 1 - ramp(np.maximum(abs(x) / slit[0], np.hypot(np.maximum(abs(x) - slit[0] + slit[1], 0), y) / slit[1]), .90, 1.06)
        k = lay(k, dark, pupil)
        k = lay(k, dark, .75 * ramp(y * e['wide'] / e['high'], .35, 1.0))
        k = lay(k, (.09, .035, .03), .8 * ramp(np.hypot(x, y * e['wide'] / e['high']), .90, 1.02))
        c[i] = k
        r[i] = .16
        lift[i] = 0

def hoof_paint(s, P, N, c, r, lift, kind, base, pale):
    i = np.flatnonzero(kind == 2)
    p = P[i]
    h = s.hoof['high']
    y = p[:, 1] / h
    grow = noise(np.c_[p[:, 0] * 25, (p[:, 1] - .16 * p[:, 2]) * 330 / s.size, p[:, 2] * 25], 1.0, 5.)
    rings = .5 + .5 * np.sin((p[:, 1] * 1.0 - .10 * p[:, 2]) * 2 * np.pi / (.0042 * s.size) + 5 * noise(p, 60 / s.size))
    up = stretched(p, np.tile(np.array([0, 1, .0], F), (len(p), 1)), 45 / s.size, 900 / s.size)
    k = np.tile(np.asarray(base, F), (len(i), 1)) * (.62 + .5 * grow + .32 * up)[:, None]
    k = lay(k, pale, .45 * ramp(y, .72, 1.0) + .22 * (1 - ramp(y, .02, .16)))
    sole = ramp(-N[i, 1], .7, .95)
    k = lay(k, np.asarray(base) * .75, sole)
    c[i] = k
    r[i] = np.clip(.80 + .10 * up - .04 * rings, .70, .93)
    lift[i] = ((rings - .5) * .00022 + (up - .5) * .00016) * s.size * (1 - sole)

def horn_paint(s, P, N, c, r, lift, kind, at):
    """The horn of a ram: close ribs round it, each a little higher than the last, and a smooth tip."""
    i = np.flatnonzero(kind == 3)
    e = s.horn
    f = 1 / s.size
    x = at['hornrun'][i] / e['rows']
    u = x * s.g['hornrun'] * f
    p = P[i]
    wave = u * 1.0 + .0045 * (noise(p, 24 * f, 3.) - .5) + .0018 * (noise(p, 90 * f, 5.) - .5)
    step = .0058 * (1 - .25 * x)
    q = wave / step
    k = np.floor(q)
    t = q - k
    own = _TAB[(k.astype(int) * 7 + 13) & 4095]
    saw = ramp(t, 0, .62) * (1 - ramp(t, .80, 1.0))
    deep_ = (.55 + .75 * own) * (1 - ramp(x, .72, .97))
    fine = noise(np.c_[p * 60 * f, u * 900][:, [0, 1, 3]], 1.0, 8.)
    pores = noise(p, 420 * f, 12.)
    lift[i] = s.size * (.0014 * deep_ * (saw - .5) + .0005 * (fine - .5) * (1 - .6 * x) + .00018 * (pores - .5))
    base, high, low, tip = (hexa(h) for h in e.get('tones', ('8f7454', 'bba07a', '513c29', '6f5840')))
    g = np.tile(base.astype(F), (len(i), 1))
    g = lay(g, high, .70 * ramp(saw, .45, 1.0))
    g = lay(g, low, .62 * (1 - ramp(saw, .0, .40)) * np.minimum(1, deep_ * 1.2))
    g = lay(g, tip, .55 * ramp(x, .80, 1.0))
    g = lay(g, low, .30 * (1 - ramp(x, .0, .05)))
    g *= (.80 + .22 * fine + .20 * noise(p, 45 * f, 21.))[:, None]
    c[i] = g
    r[i] = np.clip(.82 - .06 * saw + .05 * (fine - .5) - .05 * ramp(x, .8, 1), .70, .92)

def sheep_paint(s, me, P, N, kind, at):
    w = s.wool
    H = s.head
    z_ = s.size
    q = mirrored(H.into(P)) / z_
    n = len(P)
    c = np.zeros((n, 3), F)
    lift = np.zeros(n, F)
    coat = kind == 0
    leg, ear, tail, lid = (at[k] for k in ('leg', 'ear', 'tail', 'lid'))
    M = mirrored(P)
    fray = fbm(P, 55 / z_, 3, 2.) - .5
    # Where there is wool: not on the face, the ears and the lower legs

    x, y, z = q.T
    face = 1 - ramp(z + 1.0 * np.maximum(-y - .055, 0) * -.55 + .018 * fray, w['cap'] - .014, w['cap'] + .010)
    jaw = ramp(-y - .55 * z + .03 * fray, .080, .098)
    inhead = ramp((P - H.at.astype(F)) @ np.array([0, .30, 1.0], F) + .0 * z_, -.075 * z_, -.035 * z_)
    inhead = 1 - ramp(-(z * 1.0) + .30 * np.maximum(-y - .05, 0), .012, .040)
    bare_face = np.clip(ramp(z + .012 * fray * 2, w['cap'] - .016 - .75 * np.maximum(-y - .045, 0) * 0, w['cap'] + .006), 0, 1)
    side = ramp(z + .02 * fray, .000, .020) * ramp(-y, .022, .040)
    bare_face = np.maximum(bare_face, side) * (1 - ramp(-y - .60 * z + .02 * fray, .070, .092))
    bare_face *= (np.linalg.norm(q, axis=1) < .30) & (z > -.02)
    fore = P[:, 2] > 0
    low, high = np.where(fore, w['low']['F'][0], w['low']['B'][0]) , np.where(fore, w['low']['F'][1], w['low']['B'][1])
    bare_leg = np.where(P[:, 1] < high + .05 * z_, 1 - ramp(P[:, 1] + .05 * z_ * fray, low, high), 0) * ramp(leg, .0, .3)
    wool = np.clip((1 - bare_face) * (1 - bare_leg) * (1 - ramp(ear, .15, .45)), 0, 1) * coat
    # The crevices of the fleece run round the body, and round the neck

    (o, d, (a0, a1)) = w['axis']
    o, d = np.array(o, F), np.array(d, F)
    along_ = (P - o) @ d
    t = ramp(along_, a0 * z_, a1 * z_)
    axis = P[:, 2] * (1 - t) + (along_ + o[2]) * t
    f = 1 / (w['size'] * z_)
    way = np.where((along_ > a0 * z_)[:, None], np.cross(np.cross(N, d[None] * 1.0), d[None]), np.array([[0, 0, 0]], F))
    axis_ = unit(np.array([[0, 0, 1.]], F) * (1 - t)[:, None] + d[None] * t[:, None]).astype(F)
    # They lie down the flanks and a little back, on the head to the front

    down = np.array([[0, -1., 0]], F) - .55 * axis_ + np.array([[0, .9, 1.6]],
        F) * (inhead_ := ramp(P @ np.array([0, .3, 1.], F), *(np.array(w['front']) * z_)))[:, None]
    down += np.stack([noise(P, 14 * f, 80. + 9 * k) - .5 for k in range(3)], 1) * 1.3
    g_ = w['size'] * z_
    big = fbm(np.c_[P[:, :2], axis].astype(F), np.array([9, 9, 26]) * f, 2, 51.)
    warp = np.stack([noise(P, 40 * f, 7. + 31 * k) - .5 for k in range(3)], 1) * .012 / f
    part = abs(2 * noise(np.c_[P[:, :2] + warp[:, :2], axis + warp[:, 2]].astype(F), np.array([22, 22, 66]) * f, 11.) - 1)
    fold = (1 - ramp(part, 0, .30)) * ramp(fbm(P, 12 * f, 2, 71.), .30, .62)
    soft_, _, _, _ = tufts(P, N, wool.astype(F), down.astype(F), .0170 * g_, .046 * g_, .0125 * g_, .0060 * g_, 13 / g_, seed=3, spread_=.45)
    top, tip, who, middle = tufts(P, N, wool.astype(F), down.astype(F), .0058 * g_, .0190 * g_, .0042 * g_, .0032 * g_, 42 / g_)
    fine = noise(P, 900 * f, 41.)
    # the skin is narrow at the tip of the tail: shallow locks only
    end = 1 - ramp(np.linalg.norm(P - np.array(s.tail[-1][:3], F), axis=1), .010 * z_, .040 * z_)
    thick = (1 - .55 * ramp(leg, 0, .4)) * (1 - .85 * end)
    lift += wool * thick * w['deep'] * z_ * w['size'] * (.0034 * (top - .55) + .0056 * (soft_ - .55) + .0040 * (big - .5) - .0016 * fold + .0003
        * (fine - .5))
    lock = np.clip(.02 + .52 * top + .62 * soft_ - .22 * fold, 0, 1)
    lock += (np.maximum(lock, .55) - lock) * end
    cream, mid, deep = hexa(w.get('cream', 'f0e6d3')), hexa(w.get('mid', 'dccdb0')), hexa(w.get('dark', '86694a'))
    dirt = fbm(P, 9 * f, 3, 60.)
    k = mix(deep[None], mid[None], ramp(lock, .12, .58)[:, None])
    k = k + (cream[None] - k) * (ramp(lock, .50, .98) * (.55 + .45 * tip))[:, None]
    k *= ((.84 + .28 * dirt) * (.92 + .16 * who))[:, None]
    k = lay(k, hexa('bf9e70'), .22 * ramp(-N[:, 1], -.1, .9) + .30 * ramp(leg, 0, .5) * (1 - ramp(P[:, 1], high, high + .10 * z_)))
    c = k
    # Short hair on the face, the ears and the legs

    Hd = np.where(P[:, 1:2] > .5 * H.at[1], (H.R @ np.array([0, .10, -1.0])).astype(F)[None], np.array([[0, -1, 0]], F))
    hair = tangent(N, np.broadcast_to(Hd, P.shape))
    g = stretched(P, hair, 130 * f, 1150 * f, 3.)
    g2 = stretched(P, hair, 60 * f, 420 * f, 13.)
    short = coat * (1 - wool) * (1 - ramp(lid, .3, .7))
    lift += short * (1 - .7 * ear) * z_ * (.00034 * (g - .5) + .00036 * (g2 - .5))
    tan, light, rust, white = hexa(s.tan[0]), hexa(s.tan[1]), hexa(s.tan[2]), hexa('e4d6c2')
    f1 = np.tile(tan.astype(F), (n, 1))
    f1 = lay(f1, light, .75 * ramp(.030 - y * 0 - z, -.045, .02) + .0)
    f1 = lay(f1, rust, .60 * gauss((z - .100) / .042) * ramp(-y, .018, .055) * ramp(-(-y - .085), -.0, .025))
    f1 = lay(f1, light, .55 * gauss(x / .013) * ramp(z, .03, .09) * ramp(y, -.030, -.012))
    f1 = lay(f1, white, ramp(z - .55 * (y + .062) * 1.0 * (y > -.062) + .30 * np.maximum(-y - .070, 0) + .006 * (g2 - .5) * 2,   .138, .184))
    f1 = lay(f1, light, .55 * gauss(np.linalg.norm((q - np.array([.055, -.043, .074])) / [.03, .017, .026], axis=1) ** 1.0) )
    lt = s.lines
    dig = np.zeros(n, F)
    hd = np.flatnonzero((np.linalg.norm(q, axis=1) < .26) & coat & (z > .1))
    dig[hd] = -s.field.eval(P[hd], fine=False) / z_
    nn = near(q, lt['nostril'], .0100) * ramp(dig, .0008, .0030)
    nose = ramp(z, .186, .200) * np.maximum((1 - ramp(x, .010, .017)) * ramp(-y, .040, .050) * (1 - ramp(-y, .068, .076)),
        .9 * near(q, lt['nostril'], .0085))
    f1 = lay(f1, hexa('9c7d72'), .85 * nose)
    f1 = lay(f1, hexa('6b4a3b'), np.clip(1.3 * near(q, lt['mouth'], .0050) * ramp(dig, .0004, .0024), 0, .80))
    f1 = lay(f1, hexa('1b0f0c'), np.clip(1.5 * nn, 0, .98))
    f1 = lay(f1, hexa('7a5642'), .38 * near(q, lt['tear'], .0050))
    f1 = lay(f1, hexa('7d5648'), .6 * near(q, lt['furrow'], .0020))
    e = s.g['earlocal'](P, N)
    f1 = f1 + (e['colour'] - f1) * ramp(ear, .05, .5)[:, None]
    yl = P[:, 1] / z_
    kn = np.where(fore, .187, .235)
    lg = np.tile(hexa(s.tan[3]).astype(F), (n, 1))
    lg = lay(lg, hexa(s.tan[4]), .75 * gauss((yl - kn) / .032) * ramp(np.where(fore, N[:, 2], -N[:, 2]), -.3, .6) + .45 * (1 - ramp(yl, .035, .075)))
    lg = lay(lg, light, .45 * ramp(-N[:, 0] * np.sign(P[:, 0]), .1, .9))
    f1 = np.where((leg > .02)[:, None] | (P[:, 1] < .45 * H.at[1])[:, None], lg, f1)
    f1 = f1 * (1 + .34 * (g - .5) + .30 * (g2 - .5))[:, None]
    f1 = lay(f1, hexa('3a2620'), .92 * ramp(lid, .62, .95))
    c = c + (f1 - c) * ((1 - wool) * coat)[:, None]
    r = np.where(wool > .5, .935, .92).astype(F)
    r += .02 * (g - .5)
    r = r - .055 * nose * (1 - wool) - .10 * ramp(lid, .7, 1) * coat
    r = np.clip(r, .70, .955)
    r[coat] = np.maximum(r[coat], MATTE)
    eye_paint(s, P, c, r, lift, kind, hexa('7d5022') * .70, (.16, .11, .085))
    hoof_paint(s, P, N, c, r, lift, kind, hexa('51443b'), hexa('8b7762'))
    if s.horn: horn_paint(s, P, N, c, r, lift, kind, at)
    # Nothing moves on the borders between the coat and what is horn, nor in the lids

    lift *= 1 - ramp(lid, .2, .6) * coat
    return lift, np.clip(c, .004, .92), r

# ---------------------------------------------------------------------------
# The sheep: a yearling Awassi lamb, and a grown Awassi ram. The ram is shaped in the same units and grows 1.3 times at the end: so do its bones.
# ---------------------------------------------------------------------------

def sheep(kind):
    ram = kind == 'ram'
    s = Spec(kind)
    f = s.field = Field(0.006)
    H = s.head = Frame([0, .7692, .4223], euler(0, .62, 0)) if ram else Frame([0, .765, .395], euler(0, .70, 0))
    s.yaw = 0 if ram else .25
    s.scale = 1.3 if ram else 1.0
    pick = lambda a, b: b if ram else a
    s.size = 1.0
    s.columns = 48
    s.ring_at = [*np.arange(0, 13, .5), *range(13, 23)]
    s.fore_hole = (5, 4, 2)
    s.hind_hole = (5, 4, 2)
    f.tag = 'trunk'
    f.tube(pick([[0, .478, -.385, .062, .078, .085], [0, .480, -.34, .118, .128, .145], [0, .478, -.22, .146, .150, .158],
        [0, .466, -.05, .152, .160, .162], [0, .470, .10, .146, .166, .166], [0, .482, .20, .128, .158, .150], [0, .490, .275, .080, .105, .105]],
        [[0, .485, -.385, .076, .086, .095], [0, .487, -.34, .140, .142, .158], [0, .484, -.22, .172, .166, .172], [0, .474, -.05, .178, .176, .178],
        [0, .477, .10, .170, .180, .182], [0, .486, .205, .148, .170, .168], [0, .494, .285, .092, .115, .120]]), k=.05, narrow=.10, dome=.62)
    f.egg([pick(.082, .096), .445, .165], [.062, .135, .085], (0, .25, .10), .07, True)  # shoulder
    f.egg([pick(.080, .094), .430, -.285], [pick(.068, .072), .150, .110], (0, -.25, .06), .07, True)  # thigh
    f.egg([0, .425, .235], [.075, .090, .070], k=.06)  # brisket
    f.tag = 'neck'
    f.tube(pick([[0, .530, .100, .105, .110, .130], [0, .600, .235, .104, .104, .128], [0, .668, .308, .088, .086, .108],
        [0, .716, .348, .070, .062, .086], [0, .736, .366, .052, .046, .060]],
        [[0, .535, .100, .120, .125, .145], [0, .606, .240, .117, .112, .140], [0, .676, .322, .097, .090, .118], [0, .722, .370, .072, .062, .090],
        [0, .740, .390, .052, .046, .060]]), k=.07)
    f.tag = 'head'
    f.tube([[0, -.046, -.014, .046, .038, .048], [0, -.050, .026, .0570, .048, .064], [0, -.050, .066, .0555, .048, .062],
        [0, -.052, .104, .0440, .0465, .048], [0, -.056, .142, .0350, .0415, .0385], [0, -.060, .174, .0310, .0350, .0330],
        [0, -.062, .192, .0255, .0270, .0265]], k=.024, frame=H, belly=.16, narrow=.12)
    f.egg([.029, -.077, .048], [.0265, .036, .044], (0, .12, 0), .024, True, H)  # cheek
    f.egg([.0400, -.0240, .066], [.0165, .0125, .027], (.15, .1, 0), .022, True, H)  # brow
    f.egg([.0385, -.0600, .092], [.0105, .0085, .030], (-.25, -.12, 0), .016, True, H)  # cheek bone
    f.egg([0, -.0080, .100], [.0180, .0115, .066], (0, .05, 0), .028, False, H)  # bridge of the nose
    f.egg([0, -.0860, .164], [.0225, .0110, .028], (0, 0, 0), .014, False, H)  # chin
    f.egg([.0150, -.0490, .188], [.0120, .0130, .0130], (0, 0, 0), .012, True, H)  # wing of the nose
    f.egg([.0170, -.0690, .172], [.0150, .0110, .025], (.16, 0, 0), .012, True, H)  # upper lip
    f.tag = 'cap'
    f.egg([0, -.004, -.004], [.050, .024, .040], (0, -.15, 0), .026, False, H)  # wool on the poll
    face_lines(s, dict(nostril=([[.0225, -.0465, .1985], [.0190, -.0450, .2040], [.0140, -.0490, .2090], [.0095, -.0565, .2130]], .0036, -.0066, .50),
        mouth=([[0, -.0800, .2110], [.0110, -.0790, .2080], [.0220, -.0780, .1950], [.0290, -.0768, .1760], [.0335, -.0745, .1590]], .0018, -.0030,
        .22), furrow=([[0, -.0580, .2160], [0, -.0680, .2140], [0, -.0790, .2100]], .0016, -.0020, .10),
        tear=([[.0560, -.0400, .0850], [.0520, -.0500, .0990], [.0460, -.0560, .1130]], .0034, -.0012, .30)))
    # Fore leg

    f.tag = 'fore'
    s.fore = [[0.076, 0.42, 0.172, 0.0536, 0.0618, 0.0659], [0.077, 0.345, 0.176, 0.0417, 0.0433, 0.0484],
        [0.078, 0.27, 0.187, 0.0314, 0.033, 0.0347], [0.078, 0.215, 0.1955, 0.0259, 0.027, 0.0259], [0.078, 0.186, 0.1995, 0.027, 0.0281, 0.0242],
        [0.0778, 0.158, 0.1975, 0.0222, 0.0226, 0.022], [0.077, 0.118, 0.1945, 0.0176, 0.0187, 0.0193], [0.077, 0.084, 0.193, 0.0185, 0.0196, 0.0204],
        [0.077, 0.062, 0.1945, 0.022, 0.0215, 0.0237], [0.077, 0.045, 0.1995, 0.02, 0.0198, 0.0209], [0.077, 0.03, 0.205, 0.0226, 0.0226, 0.0215]]
    if ram: s.fore = [[q[0] + .0036, *q[1:3], *[v * 1.06 for v in q[3:]]] for q in s.fore]
    f.tube(s.fore, k=.035, side=True, n=30)
    f.egg([pick(.078, .0816), .188, .216], [.0165, .0175, .0085], (0, 0, 0), .010, True)  # knee cap
    f.tag = 'hind'
    s.hind = [[0.088, 0.4, -0.28, 0.0556, 0.1009, 0.0948], [0.087, 0.335, -0.288, 0.0464, 0.0711, 0.0659],
        [0.083, 0.282, -0.311, 0.0358, 0.0451, 0.044], [0.081, 0.245, -0.334, 0.0262, 0.0292, 0.033], [0.08, 0.22, -0.3445, 0.0242, 0.0259, 0.0292],
        [0.0795, 0.185, -0.3435, 0.0209, 0.0226, 0.0226], [0.0785, 0.13, -0.337, 0.0182, 0.0196, 0.0198],
        [0.078, 0.086, -0.332, 0.0189, 0.0198, 0.0207], [0.078, 0.063, -0.33, 0.0224, 0.0218, 0.024], [0.078, 0.045, -0.3245, 0.0204, 0.02, 0.0211],
        [0.078, 0.03, -0.319, 0.0229, 0.0229, 0.0218]]
    if ram: s.hind = [[q[0] + .0036, *q[1:3], *[v * 1.05 for v in q[3:]]] for q in s.hind]
    f.tube(s.hind, k=.035, side=True, n=30)
    f.egg([pick(.080, .0836), .243, -.3665], [.0098, .0250, .0105], (0, .22, 0), .014, True)  # point of the hock
    x = pick(0, .0036)
    sinews(s, [([.0775 + x, .165, .1990], [.077 + x, .085, .1930], .0185, -.0035),
        ([.0793 + x, .195, -.3440], [.078 + x, .088, -.3320], .0185, -.0035)])
    for leg, x, z in (('fore', pick(.077, .0806), .1945), ('hind', pick(.078, .0816), -.330)):
        f.tag = leg
        f.egg([x - .0095, .056, z - .0215], [.0052, .0082, .0052], (0, -.4, 0), .004, True)
        f.egg([x + .0095, .056, z - .0215], [.0052, .0082, .0052], (0, -.4, 0), .004, True)
    # the tail of a fat-tailed sheep: Vayikra 3:9
    s.tail_tight = .035
    s.fat = pick(1.20, 1.42)
    s.tail = [[0, .545, -.390, .048, .030, .034], [0, .524, -.434, .072, .031, .028], [0, .475, -.4690, .092, .045, .0235],
        [0, .420, -.4815, .098, .050, .0235], [0, .369, -.4840, .080, .045, .0225], [0, .326, -.4800, .052, .034, .0190],
        [0, .295, -.4750, .028, .021, .014], [0, .277, -.4720, .014, .012, .010]]
    s.tail = [[q[0], q[1], q[2] - pick(.021, .040) * min(1, max(0, (.50 - q[1]) / .10)),
        q[3] * (1.0 + (s.fat - 1.0) * min(1, max(0, (.555 - q[1]) / .070), max(0, (q[1] - .315) / .085))), *q[4:]] for q in s.tail]
    f.tag = 'tail'
    f.tube(s.tail, k=.016, n=24)
    f.bump([0, .44, pick(-.530, -.535)], [.012, .07, .03], -.007)  # furrow between the lobes
    # Rings of the trunk and the neck: top (y, z), bottom (y, z)

    s.rings = [[.590, -.402, .400, -.402], [.614, -.372, .350, -.378], [.625, -.340, .330, -.348], [.629, -.305, .320, -.312],
        [.629, -.270, .314, -.275], [.628, -.235, .311, -.238], [.628, -.200, .308, -.202], [.627, -.150, .305, -.150], [.627, -.095, .304, -.090],
        [.627, -.040, .304, -.032], [.628, .012, .304, .025], [.630, .055, .306, .075], [.633, .088, .308, .115], [.638, .116, .312, .150],
        [.645, .140, .320, .185], [.654, .163, .333, .220], [.667, .186, .356, .254], [.685, .209, .392, .285], [.706, .230, .436, .308],
        [.728, .254, .484, .328], [.747, .276, .530, .344], [.762, .298, .572, .356], [.774, .318, .606, .366]]
    if ram:
        s.rings = [[0.606, -0.402, 0.388, -0.402], [0.63, -0.372, 0.338, -0.378], [0.641, -0.34, 0.318, -0.348], [0.645, -0.305, 0.308, -0.312],
            [0.645, -0.27, 0.302, -0.275], [0.644, -0.235, 0.299, -0.238], [0.644, -0.2, 0.296, -0.202], [0.643, -0.15, 0.293, -0.15],
            [0.643, -0.095, 0.292, -0.09], [0.643, -0.04, 0.292, -0.032], [0.644, 0.012, 0.292, 0.025], [0.646, 0.055, 0.294, 0.075],
            [0.649, 0.088, 0.296, 0.115], [0.653, 0.1163, 0.3016, 0.1503], [0.659, 0.1412, 0.3112, 0.1862], [0.667, 0.1657, 0.3258, 0.2227],
            [0.679, 0.1908, 0.3504, 0.2588], [0.696, 0.2165, 0.388, 0.2925], [0.716, 0.2408, 0.4336, 0.3188], [0.737, 0.2687, 0.4832, 0.3427],
            [0.755, 0.2952, 0.5308, 0.3632], [0.769, 0.3223, 0.5744, 0.3803], [0.78, 0.348, 0.61, 0.396]]
    s.face = [[-.022, .066, -.055], [-.006, .070, -.055], [.010, .075, -.054], [.025, .080, -.053], [.039, .086, -.052], [.052, .092, -.052],
        [.065, .099, -.052], [.079, .107, -.052], [.094, .117, -.053], [.109, .127, -.054], [.124, .138, -.056], [.138, .149, -.058],
        [.151, .159, -.060], [.163, .169, -.061], [.173, .178, -.062], [.183, .186, -.062], [.191, .193, -.062]]
    s.eye = dict(at=[.0460, -.0355, .0690], r=.0172, wide=.0143, high=.0092, yaw=1.08, pitch=-.10, roll=-.40, box=(3, 4))
    s.ring_at = [*np.arange(0, 6, .5), *np.arange(6, 10.9, 1 / 4), *np.arange(11, 13, .5), *range(13, 20),
        *pick([20, 20.5, 21, 21.5, 22], [20, 21, 22])]
    s.ear = dict(root=[.0490, -.0260, .0100], line=[[0, 0, 0], [.024, .004, .004], [.055, .003, .017], [.086, -.012, .030], [.110, -.030, .042]],
        wide=[.0120, .0165, .0265, .0235, .0045], thick=[.0075, .0056, .0046, .0038, .0022], cup=[.002, .0095, .0100, .0065, .0010],
        face=(.10, -.35, 1), box=(3, 4), rows=10) if not ram else dict(rim=1.15, root=[.0530, -.0650, .0020],
        line=[[0, 0, 0], [.020, .007, .008], [.040, .016, .023], [.058, .017, .039], [.074, .014, .053]], wide=[.0100, .0145, .0215, .0175, .0038],
        thick=[.0080, .0056, .0046, .0038, .0022], cup=[.002, .0070, .0072, .0045, .0008], face=(.10, -.35, 1), box=(3, 3), rows=8)
    if ram:
        s.horn = dict(rim=1.32, line=[[.0480, .7490, .4110], [.0745, .7740, .4040], [.1060, .7890, .3860], [.1330, .7860, .3620],
            [.1500, .7560, .3430], [.1570, .7100, .3360], [.1590, .6650, .3510], [.1570, .6320, .3860], [.1570, .6240, .4310], [.1680, .6420, .4690],
            [.1870, .6720, .4880], [.2040, .7020, .4930]], wide=[.0245, .0295, .0315, .0305, .0288, .0264, .0236, .0206, .0174, .0138, .0100, .0052],
            deep=[.0205, .0240, .0252, .0246, .0234, .0216, .0195, .0170, .0144, .0115, .0084, .0044], rows=38, box=(4, 4))
    s.tail_rows = [.55, .85, 1.2, 1.7, 2.2, 2.7, 3.2, 3.7, 4.2, 4.7, 5.2, 5.7, 6.2, 6.7]
    s.fore_rows = [.8, 1.3, 1.8, 2.3, 2.8, 3.25, 3.65, 4, 4.35, 4.75, 5.3, 6, 6.6, 7.1, 7.6, 8, 8.5, 9, 9.5, 10]
    s.hind_rows = [.8, 1.3, 1.8, 2.3, 2.8, 3.25, 3.65, 4, 4.4, 4.8, 5.4, 6, 6.6, 7.1, 7.6, 8, 8.5, 9, 9.5, 10]
    s.fore_rows = [.8, 1.3, 1.8, 2.3, 2.8, 3.25, 3.65, 4, 4.35, 4.75, 5.2, 5.7, 6.1, 6.5, 6.9, 7.3, 7.7, 8.1, 8.5, 9, 9.5, 10]
    s.hind_rows = [.8, 1.3, 1.8, 2.3, 2.8, 3.25, 3.65, 4, 4.4, 4.8, 5.3, 5.8, 6.2, 6.6, 7, 7.4, 7.8, 8.2, 8.6, 9, 9.5, 10]
    s.folds = pick([(.005, .73, .265, .04)], [(.125, .92, .515, .03), (-.125, .92, .515, .03)])
    s.hoof = dict(high=.030, long=.062, wide=.050, gap=.0050)
    s.cut = -1
    s.turned = lambda P: ramp((P[:, 1] - .548) * .803 + (P[:, 2] - .25) * .595, -.03, .155)
    # Found by trial: with these no part goes through another one in any gait, with the head turned
    # by up to 1.3 to either side (while it grazes, by up to 1.15 from straight ahead).
    s.weights = pick(dict(chest=(-.2, .0537), neck=(12.5114, 22.2419), head=(18.1026, 22.8905), tail=(.8, 5),
        fore=dict(across=(.0503, .0723), x=.0937, r=(.0824, .0953), fall=(.5, 1.072), top=(.3012, .4897), knee=.042, fetlock=(.02, .128), dz=.0038),
        hind=dict(across=(.07, .085), x=.08, r=(.08, .115), fall=(.45, 2.1), top=(.34, .57), knee=.055, fetlock=(.022, .128), dz=-.005),
        smooth=9, ear=(.2, 5.6), sag=1.0465),
        dict(chest=(-.2, .123), neck=(12.3061, 22), head=(17.5, 23.8878), tail=(.8, 5),
        fore=dict(across=(.0429, .0779), x=.0698, r=(.0912, .1266), fall=(.5, 2), top=(.3131, .56), knee=.042, fetlock=(.02, .128)),
        hind=dict(across=(.06, .075), x=.08, r=(.08, .115), fall=(.45, 2.1), top=(.34, .57), knee=.055, fetlock=(.022, .128), dz=-.005),
        smooth=8, ear=(.6122, 6.381)))
    s.share = dict(face=2.9, eye=3.4, ear=2.0, hoof=1.7, leg=1.25, tail=1.0, horn=2.0)
    s.ao = .05
    s.long = 1.05
    s.tall = .82
    s.middle = (0, .41, .03)
    s.wool = dict(axis=[(0, .548, .25), (0, .803, .595), (-.02, .16)], size=pick(1.0, .92), deep=pick(1.0, 1.15),
        low=dict(F=(.17, .27), B=(.21, .31)), cap=pick(.034, .040), front=pick((.545, .60), (.570, .625)), cream=pick('f0e6d3', 'ebdfc8'),
        mid=pick('dccdb0', 'd2c1a0'), dark=pick('86694a', '745a3e'))
    s.tan = pick(['bd8a5c', 'd6b38a', 'a96a3b', 'bb9468', '8d6440'], ['ab7a4e', 'd3b08a', '95602f', 'b48c62', '86603c'])
    s.after = lambda: s.g.update(earlocal=ear_colours(s, hexa('c79a69'), hexa('8a5b41'), hexa('dcc3a0')))
    s.paint = lambda *a: sheep_paint(s, *a)
    return s

def lamb(): return sheep('lamb')

def ram(): return sheep('ram')

# ---------------------------------------------------------------------------
# The bull: a grown ox of the Land, with a hump at the shoulder, a dewlap and level horns that bend to the front.
# The gold goes on everything of the horny mesh above 1.175 m. So the horns stay between 1.21 and 1.295 m, and the eyes below 1.134 m.
# ---------------------------------------------------------------------------

def bull():
    s = Spec('bull')
    f = s.field = Field(0.012)
    H = s.head = Frame([0, 1.26, 1.05], euler(0, .90, 0))
    s.yaw = -.5
    s.scale = 1.0
    s.size = 2.0
    s.columns = 48
    s.tail_hole = (1, 4, 4, 8)
    s.muzzle_out = [0, -.022, .022]
    s.rump_out = [0, 0, -.06]
    f.tag = 'trunk'
    f.egg([0, 1.030, -.740], [.235, .245, .270], (0, 0, 0), .12)  # rump
    f.tube([[0, 1.015, -.76, .235, .270, .280], [0, .995, -.58, .285, .310, .325], [0, .985, -.35, .305, .318, .345],
        [0, .980, -.08, .325, .322, .362], [0, .980, .18, .318, .340, .372], [0, .980, .38, .285, .370, .372], [0, .985, .54, .235, .370, .350],
        [0, .985, .67, .165, .280, .280]], k=.09, narrow=.22, dome=.62)
    f.egg([.215, .985, .435], [.085, .270, .150], (0, .28, .10), .12, True)  # shoulder blade
    f.egg([.225, .820, .400], [.070, .125, .120], (0, .3, 0), .09, True)  # the thick of the upper arm
    f.egg([.155, .960, -.760], [.128, .230, .205], (0, -.12, .05), .12, True)  # thigh
    f.egg([.175, .800, -.700], [.085, .120, .120], (0, .35, 0), .10, True)  # stifle
    f.egg([.188, 1.215, -.600], [.075, .050, .100], (0, 0, -.3), .14, True)  # hip bone
    f.egg([.090, 1.145, -.950], [.048, .050, .050], (0, 0, 0), .09, True)  # pin bone
    f.egg([0, 1.272, .430], [.100, .098, .290], (0, .06, 0), .15)  # hump
    f.egg([0, .720, .560], [.105, .125, .170], (0, -.25, 0), .11)  # brisket
    f.egg([0, .640, -.255], [.034, .046, .120], (0, .16, 0), .06)  # sheath
    f.egg([0, .662, -.600], [.056, .078, .062], (0, .1, 0), .06)  # a whole male: Vayikra 22:24
    f.tag = 'neck'
    f.tube([[0, 1.090, .400, .215, .260, .310], [0, 1.095, .580, .180, .245, .295], [0, 1.115, .730, .148, .215, .245],
        [0, 1.140, .860, .122, .165, .185], [0, 1.155, .950, .102, .125, .140]], k=.13, dome=.95)
    # dewlap
    for y, z, a, b in ((1.020, .900, .055, .105), (.930, .800, .075, .120), (.850, .720, .085, .130), (.765, .645, .095, .130)):
        f.egg([0, y, z], [.036, a, b], (0, .85, 0), .10)
    f.tag = 'head'
    f.tube([[0, -.086, -.030, .108, .084, .098], [0, -.090, 0.0450, .1330, .090, .124], [0, -.094, 0.1200, .1340, .092, .136],
        [0, -.100, 0.1800, .1100, .088, .124], [0, -.108, 0.2400, .0920, .082, .100], [0, -.116, 0.3050, .0860, .074, .084],
        [0, -.120, 0.3550, .0870, .064, .074], [0, -.122, 0.3850, .0720, .048, .058]], k=.05, frame=H, belly=.14, narrow=.10)
    f.egg([.076, -.150, 0.0700], [.056, .086, .104], (0, .14, 0), .055, True, H)  # cheek
    f.egg([.1080, -.0420, 0.1120], [.036, .028, .060], (.15, .1, 0), .045, True, H)  # brow
    f.egg([.0980, -.1080, 0.1838], [.024, .020, .075], (-.25, -.10, 0), .040, True, H)  # cheek bone
    f.egg([0, -.0180, 0.0700], [.100, .026, .090], (0, .05, 0), .05, False, H)  # the broad forehead
    f.egg([0, -.0360, 0.2146], [.050, .024, .115], (0, .10, 0), .05, False, H)  # bridge of the nose
    f.egg([0, -.1080, 0.3750], [.080, .050, .038], (0, 0, 0), .028, False, H)  # wet nose
    f.egg([.0560, -.0960, 0.3720], [.034, .031, .034], (0, 0, 0), .024, True, H)  # wing of the nose
    f.egg([.0460, -.1440, 0.3560], [.044, .028, .054], (.16, 0, 0), .028, True, H)  # upper lip
    f.egg([0, -.1740, 0.3360], [.058, .027, .056], (0, .05, 0), .030, False, H)  # chin
    f.tag = 'cap'
    f.egg([0, -.024, -.014], [.092, .046, .054], (0, 0, 0), .04, False, H)  # poll
    f.egg([.0780, -.0260, 0.0080], [.036, .034, .038], (0, 0, 0), .035, True, H)  # where the horn grows
    face_lines(s, dict(nostril=([[.0800, -.0980, 0.3780], [.0720, -.0860, 0.3960], [.0560, -.0890, 0.4100], [.0440, -.1040, 0.4160],
        [.0390, -.1160, 0.4160]], .0098, -.0190, .30), mouth=([[0, -.1580, .3930], [.0340, -.1590, .3870], [.0640, -.1640, .3640],
        [.0790, -.1710, .3320], [.0850, -.1760, .3000]], .0046, -.0060, .50),
        furrow=([[0, -.1080, 0.4180], [0, -.1300, 0.4140], [0, -.1560, 0.4030]], .0034, -.0040, .12),
        tear=([[.1350, -.0750, 0.1569], [.1260, -.0900, 0.1800], [.1130, -.1000, 0.2031]], .0075, -.0024, .30)))
    f.tag = 'trunk'
    for pts, wide, deep in (([[.30, 1.22, .24], [.33, 1.04, .19], [.32, .86, .19], [.27, .72, .24]], .034, -.011),
            ([[.20, 1.27, .50], [.25, 1.11, .58], [.24, .94, .62], [.17, .80, .63]], .030, -.009),
            ([[.28, 1.02, .44], [.31, .90, .36], [.26, .76, .37]], .024, -.007),
            ([[.25, 1.17, -.47], [.30, 1.00, -.43], [.29, .84, -.43], [.21, .69, -.40]], .036, -.012),
            ([[.24, 1.17, -.72], [.28, 1.00, -.79], [.25, .82, -.84]], .026, -.007),
            ([[.23, .80, -.52], [.28, .90, -.60], [.29, 1.00, -.62]], .030, -.006)):
        f.line(f.settle(catmull(np.array(pts), 6).astype(F), 14, e=.004, pad=.1, only=only('trunk', 'neck', 'hind', 'fore'), fine=False), wide, deep,
            True, WORLD, .35, smooth=False, high_only=True)
    # Fore leg

    f.tag = 'fore'
    s.fore = [[.150, .860, .450, .085, .130, .140], [.165, .740, .490, .078, .105, .115], [.176, .640, .540, .067, .076, .088],
        [.182, .530, .582, .054, .060, .062], [.185, .455, .602, .051, .053, .048], [.185, .405, .608, .055, .057, .046],
        [.185, .350, .604, .046, .046, .043], [.184, .270, .598, .037, .037, .039], [.183, .190, .593, .039, .040, .043],
        [.182, .145, .595, .048, .046, .052], [.182, .100, .607, .043, .042, .045], [.182, .068, .618, .049, .049, .046]]
    # knee cap
    f.tube(s.fore, k=.07, side=True, n=30)
    f.egg([.186, .408, .646], [.036, .042, .020], (0, 0, 0), .022, True)
    f.egg([.150, .590, .545], [.036, .110, .050], (0, .3, 0), .05, True)  # the muscle of the fore arm
    f.tag = 'hind'
    s.hind = [[.145, .980, -.700, .105, .190, .190], [.162, .840, -.725, .098, .160, .150], [.175, .700, -.780, .076, .105, .105],
        [.184, .590, -.848, .056, .066, .075], [.189, .505, -.897, .050, .053, .062], [.190, .455, -.906, .048, .050, .055],
        [.189, .375, -.897, .040, .044, .045], [.187, .270, -.875, .037, .040, .040], [.186, .190, -.857, .040, .042, .045],
        [.185, .145, -.845, .049, .046, .053], [.185, .100, -.830, .043, .042, .045], [.185, .068, -.818, .049, .049, .046]]
    # point of the hock
    f.tube(s.hind, k=.07, side=True, n=30)
    f.egg([.188, .520, -.952], [.020, .058, .022], (0, .22, 0), .030, True)
    sinews(s, [([.1850, .350, .6030], [.183, .195, .5930], .0390, -.0070), ([.1890, .420, -.9030], [.186, .195, -.8570], .0390, -.0070)])
    for leg, x, z in (('fore', .182, .596), ('hind', .185, -.844)):
        f.tag = leg
        f.egg([x - .022, .128, z - .050], [.0120, .0190, .0125], (0, -.4, 0), .010, True)
        f.egg([x + .022, .128, z - .050], [.0120, .0190, .0125], (0, -.4, 0), .010, True)
    s.tail = [[0, 1.225, -.965, .050, .036, .042], [0, 1.208, -1.035, .040, .031, .034], [0, 1.140, -1.090, .031, .027, .027],
        [0, 1.020, -1.110, .024, .022, .022], [0, .880, -1.128, .020, .019, .019], [0, .740, -1.142, .018, .017, .017],
        [0, .640, -1.150, .021, .020, .020], [0, .555, -1.155, .034, .031, .031], [0, .470, -1.157, .036, .033, .033],
        [0, .390, -1.156, .024, .022, .022], [0, .335, -1.154, .009, .008, .008]]
    f.tag = 'tail'
    f.tube(s.tail, k=.03, n=24)
    s.rings = [[1.225, -.985, .860, -.975], [1.262, -.940, .770, -.945], [1.285, -.880, .720, -.885], [1.296, -.800, .695, -.805],
        [1.303, -.710, .680, -.715], [1.306, -.610, .668, -.615], [1.306, -.510, .660, -.510], [1.304, -.400, .650, -.400],
        [1.302, -.290, .642, -.285], [1.300, -.170, .632, -.160], [1.302, -.050, .622, -.025], [1.312, .070, .615, .110], [1.332, .180, .610, .245],
        [1.356, .280, .608, .370], [1.374, .370, .612, .475], [1.380, .450, .625, .565], [1.374, .525, .655, .640], [1.360, .600, .700, .705],
        [1.345, .670, .755, .765], [1.332, .735, .815, .820], [1.320, .800, .870, .868], [1.308, .860, .918, .908], [1.298, .915, .958, .942]]
    s.face = [[-0.056, 0.138, -0.092], [-0.024, 0.145, -0.093], [0.008, 0.153, -0.094], [0.038, 0.162, -0.095], [0.068, 0.171, -0.096],
        [0.097, 0.181, -0.098], [0.126, 0.192, -0.1], [0.149, 0.205, -0.103], [0.172, 0.218, -0.106], [0.195, 0.234, -0.109], [0.218, 0.254, -0.112],
        [0.245, 0.274, -0.115], [0.273, 0.294, -0.117], [0.299, 0.314, -0.119], [0.323, 0.333, -0.121], [0.344, 0.348, -0.122],
        [0.362, 0.362, -0.122], [0.378, 0.374, -0.122]]
    s.ring_at = [*np.arange(0, 6, .5), *np.arange(6, 11, .2), *np.arange(11, 14, .5), *range(14, 23)]
    s.fore_hole = (5, 4, 2)
    s.hind_hole = (5, 4, 2)
    s.eye = dict(at=[.1130, -.0650, .1380], r=.0310, wide=.0250, high=.0170, yaw=1.12, pitch=-.08, roll=-.34, box=(3, 4), rim=1.9)
    s.ear = dict(root=[.1040, -.0800, .0000], line=[[0, 0, 0], [.042, .008, -.004], [.090, .006, .000], [.140, -.004, .012], [.182, -.018, .030]],
        wide=[.0210, .0300, .0520, .0470, .0090], thick=[.0140, .0100, .0080, .0064, .0036], cup=[.004, .0190, .0210, .0120, .0016],
        face=(.10, .50, .82), box=(3, 4), rows=10, rim=1.3)
    s.horn = dict(rim=1.32, front=(0, 0, 1.), line=[[.0920, 1.2450, 1.0540], [.1200, 1.2450, 1.0560], [.1520, 1.2420, 1.0620],
        [.1840, 1.2395, 1.0740], [.2190, 1.2420, 1.0930], [.2470, 1.2500, 1.1190], [.2640, 1.2640, 1.1480], [.2700, 1.2830, 1.1760]],
        wide=[.0330, .0325, .0312, .0290, .0255, .0205, .0145, .0070], deep=[.0310, .0305, .0295, .0275, .0243, .0196, .0138, .0066], rows=16,
        box=(4, 4))
    s.tail_rows = [.45, .8, 1.15, 1.5, 1.9, 2.3, 2.7, 3.2, 3.8, 4.4, 5, 5.6, 6.1, 6.6, 7.1, 7.7, 8.3, 8.9, 9.4, 9.8]
    s.fore_rows = [2.25, 2.6, 3, 3.4, 3.8, 4.2, 4.6, 5, 5.4, 5.8, 6.3, 6.8, 7.2, 7.6, 8, 8.4, 8.8, 9.2, 9.6, 10, 11]
    s.hind_rows = [2.3, 2.55, 2.8, 3.05, 3.3, 3.6, 3.9, 4.2, 4.5, 4.9, 5.3, 5.8, 6.3, 6.8, 7.2, 7.6, 8, 8.4, 8.8, 9.2, 9.6, 10, 11]
    s.hoof = dict(slope=.13, high=.068, long=.135, wide=.108, gap=.0100)
    s.cut = -1
    s.turned = lambda P: ramp((P[:, 1] - .90) * .35 + (P[:, 2] - .58) * .94, .00, .43)
    s.weights = dict(chest=(-.4545, .1797), neck=(11.0276, 17.0145), head=(15.3836, 24.0165), tail=(.8, 4),
        fore=dict(across=(.1417, .1312), x=.111, r=(.2578, .3062), fall=(.8291, 2.4269), top=(.6171, .9752), knee=.095, fetlock=(.045, .285), dz=.1244),
        hind=dict(across=(.13, .1942), x=.17, r=(.18, .25), fall=(.45, 2.1), top=(.698, 1.3792), knee=.17, fetlock=(.05, .29), dz=-.01),
        smooth=18, ear=(.2, 6.8), lag=.72, sag=.2419)
    # The throat behind the jaw, the ears, a horn, the sides of the neck, the breast, the knees and the hocks
    s.folds = [(-.10, .87, 1.10, .07), (-.03, .855, 1.14, .10), (.02, .87, 1.19, .06), (-.021, .907, 1.064, .035), (-.149, 1.258, .919, .025),
        (.190, 1.258, 1.105, .025), (.188, 1.273, 1.245, .02), *((x * way, y, z, r) for way in (1, -1)
        for x, y, z, r in ((.26, 1.17, .55, .11), (.06, .75, .78, .12), (.235, .44, .60, .05), (.146, .421, -.913, .045)))]
    s.hold = dict(BL=[3.3, 3.9, 4.5, 5.3, 6.3], BR=[3.3, 3.9, 4.5, 5.3, 6.3], ear=[2, 4, 6], tail=[3.2, 4.4, 5.6])
    s.share = dict(face=2.9, eye=3.4, ear=2.0, hoof=1.7, leg=1.25, tail=1.0, horn=2.0)
    s.ao = .10
    s.long = 2.6
    s.tall = 1.80
    s.middle = (0, .72, .05)
    s.after = lambda: s.g.update(earlocal=ear_colours(s, hexa('8c4a26'), hexa('4a2a1c'), hexa('d9b48a')))
    s.paint = lambda *a: bull_paint(s, *a)
    return s

def bull_paint(s, me, P, N, kind, at):
    """Short hair that lies with its growth, folds on the neck, curls on the poll, a pale ring round the nose, a dark tuft on the tail."""
    H = s.head
    q = mirrored(H.into(P))
    n = len(P)
    c = np.zeros((n, 3), F)
    lift = np.zeros(n, F)
    coat = kind == 0
    leg, ear, tail, lid = (at[k] for k in ('leg', 'ear', 'tail', 'lid'))
    M = mirrored(P)
    x, y, z = q.T
    X_, Y_, Z_ = M.T
    head = ramp(z - .45 * np.maximum(-y - .10, 0), -.06, .03) * (1 - ramp(np.hypot(x, y + .10), .165, .255)) * (1 - ramp(leg, 0, .1))
    body = (1 - head) * (1 - leg) * (1 - tail)
    # The way the hair lies

    up = (H.R @ np.array([0, .05, -1.])).astype(F)
    low = np.array([0, -1., 0], F)
    back = np.array([0, -.55, -1.], F)
    whorl = ramp(z, .070, .110)[:, None]
    way = np.where(head[:, None] > .5, up[None] * whorl - up[None] * (1 - whorl), back[None])
    way = way * (1 - leg)[:, None] + low[None] * leg[:, None]
    way = way * (1 - tail)[:, None] + low[None] * tail[:, None]
    neck_axis = unit(np.array([0, .30, 1.], F))
    a = (P - np.array([0, 1.0, .45], F)) @ neck_axis
    inneck = ramp(a, -.10, .12) * (1 - ramp(head, .1, .7)) * (1 - leg)
    way = way * (1 - inneck)[:, None] + np.array([0, -1., -.35], F)[None] * inneck[:, None]
    way = way + .55 * np.stack([noise(P, 7., 80. + 9 * k) - .5 for k in range(3)], 1)
    hair = tangent(N, way)
    g = stretched(P, hair, 28., 270., 3.)
    g2 = stretched(P, hair, 11., 95., 13.)
    fine = noise(P, 420., 41.)
    bare = 1 - ramp(lid, .3, .7)
    lift += coat * bare * (.00055 * (g - .5) + .00085 * (g2 - .5) * (1 - .65 * head * ramp(z, .28, .33)) + .0002 * (fine - .5)) * (1 - .5 * ear)
    # The loose skin of the neck hangs in folds from the crest to the dewlap; the ribs show a little; the hide moves over the muscles

    warp = .050 * (fbm(P, 5., 2, 31.) - .5) + .012 * (noise(P, 22., 37.) - .5)
    turn_ = (a + .10 * (1.15 - Y_) + warp) * 2 * np.pi / .066
    fold = (.5 + .5 * np.cos(turn_)) ** 2.2 * ramp(noise(np.c_[a * 9, Y_ * 4, X_ * 3].astype(F), 1.0, 7.), .20, .80) * inneck * ramp(X_, .015,
        .07) * (1 - ramp(Y_, 1.20, 1.31)) * ramp(Y_, .72, .84)
    lift -= .0032 * fold * coat
    dew = inneck * (1 - ramp(X_, .020, .055)) * (1 - ramp(Y_, .85, 1.02))
    crease = (.5 + .5 * np.cos((X_ + .5 * warp) * 2 * np.pi / .036)) ** 2.5 * ramp(noise(P, 7., 17.), .3, .6) * ramp(X_, .006, .02)
    lift -= .0018 * dew * crease
    ribs = np.sin((Z_ + .22 * (Y_ - 1.0)) * 2 * np.pi / .092 + 2.2 * (noise(P, 4., 5.) - .5)) * ramp(Z_, -.46,
        -.34) * (1 - ramp(Z_, .02, .16)) * ramp(Y_, .76, .90) * (1 - ramp(Y_, 1.08, 1.20)) * body
    lift += .0007 * ribs
    hide = fbm(P, 6.5, 3, 23.) - .5
    lift += .0095 * hide * body * (1 - .5 * inneck) + .0025 * (fbm(P, 24., 2, 29.) - .5) * body
    # Colours: russet; darker over the neck and the shoulder, paler on the back, below, and behind the thighs

    C = {k: hexa(v).astype(F) for k, v in dict(base='a4663c', light='c08a5e', pale='cfa67e', dark='5e331d', red='8f4a27', deep='3c2115',
        cream='e2cdb2', nose='7a6b68').items()}
    f1 = np.tile(C['base'], (n, 1))
    patch = fbm(P, 3.2, 3, 60.)
    patch2 = fbm(P, 11., 3, 66.)
    f1 = lay(f1, C['light'], body * ramp(Y_ + .04 * (patch - .5), 1.04, 1.28) * ramp(-Z_, -.30, .05) * .75)
    f1 = lay(f1, C['light'], .16 * body * ramp(patch, .40, .80))
    f1 = lay(f1, C['red'], .55 * body * (1 - ramp(Y_ + .16 * (patch2 - .5), .72, .98)) * ramp(Y_, .64, .72))
    f1 = lay(f1, C['dark'], np.clip(.80 * ramp(Z_ + .16 * (patch - .5) + .10 * (Y_ - 1.0), .10, .66) * (1 - ramp(head, .0, .55)) * (1 - leg)
        * (1 - .18 * ramp(patch2, .35, .75)), 0, 1))
    f1 = lay(f1, C['red'], .30 * inneck * ramp(patch2, .35, .75))
    f1 = lay(f1, C['pale'], .75 * body * (1 - ramp(Y_, .655, .72)) * ramp(-Z_, .15, .40) + .72 * (1 - ramp(tail, 0, .3)) * ramp(-Z_, .90, 1.0)
        * ramp(-N[:, 2], .35, .85) * (1 - ramp(X_, .10, .20)) * (1 - ramp(Y_, 1.02, 1.16)) * ramp(Y_, .45, .6))
    f1 = lay(f1, hexa('b07f66'), .85 * gauss(np.linalg.norm((M - np.array([0, .63, -.60], F)) / np.array([.085, .060, .085], F), axis=1) ** 2 * 1.0))
    # Legs: pale behind and inside, dark on the knees and above the hooves

    fore = P[:, 2] > 0
    f2 = np.tile(hexa('9a673f').astype(F), (n, 1))
    ow = -N[:, 0] * np.sign(P[:, 0])
    f2 = lay(f2, C['pale'], .70 * ramp(ow, .0, .85) + .45 * ramp(-N[:, 2], .1, .9))
    kn = np.where(fore, .415, .47)
    f2 = lay(f2, C['dark'], .62 * gauss((Y_ - kn) / .075) * ramp(np.where(fore, N[:, 2], N[:, 2]), -.2, .7) + .50
        * (1 - ramp(Y_ + .03 * (g2 - .5), .085, .175)) + .22 * ramp(N[:, 2], .2, .9))
    f2 = lay(f2, C['base'], ramp(Y_ + .10 * (patch2 - .5), .46, .66))
    k = np.maximum(ramp(leg, .02, .5), 0)
    f1 = f1 + (f2 - f1) * k[:, None]
    # Face

    f3 = np.tile(hexa('a5673c').astype(F), (n, 1))
    f3 = lay(f3, C['light'], .75 * gauss(x / .045) * ramp(z, .10, .20) * ramp(y, -.085, -.045))
    f3 = lay(f3, C['red'], .60 * ramp(-y, .09, .15) * (1 - ramp(z, .20, .32)) + .45 * (1 - ramp(z, .03, .12)))
    ring = np.linalg.norm((q - np.array([.128, -.078, .138], F)) / np.array([.050, .046, .062], F), axis=1)
    f3 = lay(f3, C['pale'], .85 * (1 - ramp(ring + .25 * (g2 - .5), .62, 1.25)))
    f3 = lay(f3, C['cream'], np.clip(ramp(z - .60 * (y + .10) * (y > -.10) + .030 * (g2 - .5) - .25 * np.maximum(-y - .15, 0), .312, .352) * .92, 0,
        1))
    lt = s.lines
    dig = np.zeros(n, F)
    hd = np.flatnonzero((np.linalg.norm(q, axis=1) < .56) & coat & (z > .2))
    dig[hd] = -s.field.eval(P[hd], fine=False)
    pad = ramp(z, .352, .374) * ramp(.090 - x, .0, .014) * ramp(-y, .056, .072) * (1 - ramp(-y, .128, .144))
    pad = np.maximum(pad, .95 * near(q, lt['nostril'], .0230) * ramp(z, .340, .368))
    f3 = lay(f3, C['nose'], .95 * pad)
    cells = noise(P, 230., 19.)
    f3 = lay(f3, C['nose'] * .55, .45 * pad * (1 - ramp(abs(2 * cells - 1), 0, .3)))
    lift -= .0007 * pad * (1 - ramp(abs(2 * cells - 1), 0, .3)) * (dig < .002)
    f3 = lay(f3, hexa('5f4438'), np.clip(1.3 * near(q, lt['mouth'], .0110) * ramp(dig, .0006, .0050), 0, .66))
    f3 = lay(f3, hexa('160d0b'), np.clip(1.6 * near(q, lt['nostril'], .0270) * ramp(dig, .0028, .0100), 0, .98))
    f3 = lay(f3, C['dark'], .35 * near(q, lt['tear'], .0110))
    f3 = lay(f3, C['nose'] * .5, .6 * near(q, lt['furrow'], .0045))
    f1 = f1 + (f3 - f1) * head[:, None]
    # Curls between the horns

    crown = (np.clip(head + ramp(z, -.10, -.06), 0, 1) * (1 - ramp(z + .35 * x + .02 * (g2 - .5), .045, .105)) * ramp(z, -.115, -.070)
        * ramp(y, -.085, -.050) * (1 - ramp(ear, 0, .2)) * coat * (np.linalg.norm(q, axis=1) < .2)).astype(F)
    down = np.broadcast_to(-up, P.shape) + np.c_[np.sign(P[:, 0]) * x * 5, np.zeros(n), np.zeros(n)].astype(F)
    top, tip, who, mid_ = tufts(P, N, crown, down.astype(F), .0130, .062, .0115, .0070, 16., seed=8, spread_=.42)
    lift += crown * .0085 * (top - .45)
    curl = np.tile(C['red'], (n, 1)) * (.55 + .75 * top)[:, None] * (.85 + .3 * who)[:, None]
    curl = lay(curl, C['light'], .40 * ramp(top, .55, 1.0) * tip)
    f1 = f1 + (curl - f1) * (.92 * crown)[:, None]
    # Ears, tail and the tuft of the sheath

    e = s.g['earlocal'](P, N)
    f1 = f1 + (e['colour'] * (.72 + .56 * g2)[:, None] - f1) * ramp(ear, .05, .5)[:, None]
    lift += ear * .0016 * (g2 - .5) * ramp(e['front'], 0, .6)
    strand = stretched(P, hair, 5., 150., 23.)
    strand2 = stretched(P, hair, 9., 60., 27.)
    brush = ramp(tail, .3, .8) * (1 - ramp(Y_, .60, .74))
    lift += ramp(tail, .2, .7) * (.0022 + .0085 * brush) * (.5 * strand + .5 * strand2 - .5)
    tl = np.tile(C['base'], (n, 1))
    tl = lay(tl, C['dark'], .45 + .5 * brush)
    tl = lay(tl, C['deep'], .75 * brush)
    tl *= (.60 + .80 * (.5 * strand + .5 * strand2))[:, None]
    f1 = f1 + (tl - f1) * ramp(tail, .05, .5)[:, None]
    tuft = gauss(np.linalg.norm((M - np.array([0, .592, -.17], F)) / np.array([.030, .030, .050], F), axis=1) ** 2)
    lift += tuft * .010 * (strand2 - .4)
    f1 = lay(f1, C['deep'], .8 * tuft)
    f1 = f1 * (1 + .30 * (g - .5) + .34 * (g2 - .5) - .07 * fold - .08 * dew * crease + .10 * hide)[:, None]
    f1 = lay(f1, hexa('2a1a14'), .94 * ramp(lid, .55, .92))
    c = f1
    r = np.full(n, .925, F) + .03 * (g - .5) - .02 * pad
    r[coat] = np.clip(r[coat], MATTE, .955)
    eye_paint(s, P, c, r, lift, kind, hexa('6b4120') * .62, (.13, .09, .07), slit=(.52, .34))
    hoof_paint(s, P, N, c, r, lift, kind, hexa('4a3e37'), hexa('8a7666'))
    # Horns: ivory, rough and ringed near the skin, polished and dark at the tips

    i = np.flatnonzero(kind == 3)
    u = at['hornrun'][i] / s.horn['rows']
    p = P[i]
    run = u * s.g['hornrun']
    fib = noise(np.c_[run * 14, p[:, 1] * 420, p[:, 2] * 420 - p[:, 0] * 200].astype(F), 1.0, 3.)
    wave = run + .006 * (noise(p, 30., 5.) - .5)
    rings = .5 + .5 * np.sin(wave * 2 * np.pi / .0125)
    near_ = 1 - ramp(u, .04, .38)
    b = np.tile(hexa('dac29c').astype(F), (len(i), 1))
    b = lay(b, hexa('a28a69'), .75 * near_ * (.45 + .55 * rings))
    b = lay(b, hexa('8c7555'), .32 * ramp(fib, .5, .85))
    b = lay(b, hexa('33271f'), .95 * ramp(u + .05 * (fib - .5), .58, .90))
    b = lay(b, hexa('6b553f'), .7 * (1 - ramp(u, 0, .05)))
    c[i] = b
    r[i] = np.clip(.80 + .10 * near_ - .06 * ramp(u, .6, 1) + .05 * (fib - .5), .70, .93)
    lift[i] = (.0011 * near_ * (rings - .5) + .0005 * (fib - .5)) * ramp(u, 0, .06)
    lift *= 1 - ramp(lid, .2, .6) * coat
    return lift, np.clip(c, .004, .92), r

# ---------------------------------------------------------------------------
# The whole way: shape, bones, places in the picture, fine skin, pictures
# ---------------------------------------------------------------------------

def forge(kind, out, joints, level, size, samples, look):
    s = dict(bull=bull, lamb=lamb, ram=ram)[kind]()
    # Where each hoof turns over its toe: in front of the fetlock by 0.6 of the height of the fetlock ('TOE' in animalGait.ts)
    s.pivot = {leg: (joints[f'leg_{leg}_hoof'][2] + .6 * joints[f'leg_{leg}_hoof'][1]) / s.scale for leg in ('FL', 'FR', 'BL', 'BR')}
    c = build(s)
    V, faces, parts, fix, tags, new = c.done()
    s.new = new
    # The cage goes onto the field and its corners spread evenly. Rims round horns, ears and eyes move less.

    move = np.where(fix, 0, 1.0) * [getattr(s, 'firm', .3) if t[0] in ('rim', 'skirt') else 1 for t in tags]
    body, tail, others = groups_of(tags, fix)
    V = settle_groups(s.field, V, body, tail, others, 3)
    V = relax(V, faces, move, s.field, 12, body, tail, others)
    check_mesh(V, faces, kind)
    order, top = weigh(s, V, faces, tags, {name: [v / s.scale for v in at] for name, at in joints.items()})
    lap('weights')
    turned = twist(s, V) * F(s.scale)
    N = normals_of(turned, faces)
    cut = seams_of(s, new, faces, parts, tags)
    o = make_object(kind, turned, faces)
    uv = unwrap(o, cut, faces, tags, parts, s, 2048)
    lap('unwrapped')
    # Rings that a limb needs to bend stay in the small file, and so do all corners round some places (x, y, z and how far, in metres) where the skin folds
    s.held = {i for i, t in enumerate(tags) if any(abs(t[1] - q) < 1e-6 for q in getattr(s, 'hold', {}).get(t[0], ()))}
    for *p, far in getattr(s, 'folds', ()): s.held |= set(np.flatnonzero(np.linalg.norm(turned - np.array(p), axis=1) < far).tolist())
    ship(s, turned, N, faces, parts, uv, order, top, f'{out}/{kind}.json')
    me, P, what, at = fine_skin(s, V, faces, parts, tags, fix, uv, level)
    s.after()
    lift, colour, rough = s.paint(me, P, vert_normals(me), what, at)
    lap('painted')
    n = vert_normals(me)
    fine = finish(me, twist(s, P + n * lift[:, None]) * F(s.scale), n, np.zeros(len(P), F), colour, rough)
    maps = bake(fine, size, s.ao * s.scale, samples)
    pictures(maps, turned, N, faces, uv, size, f'{out}/{kind}', np.array([PARTS.index(p) for p in parts]))
    if look: portrait(s, fine, o, f'{out}/{kind}')

def portrait(s, fine, cage, path):
    """The fine skin in colour: the whole animal from four sides, and its head from three."""
    m = bpy.data.materials.new('look')
    m.use_nodes = True
    skin = m.node_tree.nodes['Principled BSDF']
    for name, value, into in (('paint', 'Color', 'Base Color'), ('rough', 'Fac', 'Roughness')):
        a = m.node_tree.nodes.new('ShaderNodeAttribute')
        a.attribute_name = name
        m.node_tree.links.new(a.outputs[value], skin.inputs[into])
    fine.data.materials.clear()
    fine.data.materials.append(m)
    cage.hide_render = True
    e = s.head.at * s.scale
    k = s.size * s.scale
    studio([[fine]], path + '-body.png', s.long * s.scale, s.tall * s.scale, size=(1900, 700), middle=[v * s.scale for v in s.middle])
    studio([[fine]], path + '-head.png', .36 * k, .36 * k, size=(2000, 640), middle=(0, e[1] - .065 * k, e[2] + .03 * k), turns=(0, 45, 90),
        lengths=(.36 * k,) * 3, samples=20)

given = json.load(open(sys.argv[sys.argv.index('--') + 1]))
bpy.ops.wm.read_factory_settings(use_empty=True)
forge(**given)
`;

// ---------------------------------------------------------------------------
// The master file
// ---------------------------------------------------------------------------
const f32 = Math.fround;
const placeOf = (mesh, i) => mesh.position.slice(i * 3, i * 3 + 3);
const nameOf = (place) => place.map(f32).join();

/**
 * The places that the files for the web can hold in this mesh: whole steps of a grid laid over its box (14 bits, KHR_mesh_quantization as glTF-Transform
 * writes it). The coat and the horny parts have two such grids, up to 0.1 mm apart.
 */
function gridOf(position) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  position.forEach((x, i) => { low[i % 3] = Math.min(low[i % 3], f32(x)); high[i % 3] = Math.max(high[i % 3], f32(x)); });
  const half = Math.max(...high.map((x, k) => (x - low[k]) / 2)), middle = low.map((x, k) => x + (high[k] - x) / 2);
  const on = (x, k) => {
    const at = (f32(x) - middle[k]) / half, n = Math.round(Math.abs(at) * 8191);
    return middle[k] + (Math.sign(at) * half * ((n << 2) | (n >> 11))) / 32767;
  };
  return { half, middle, on };
}

const less = (a, b) => a.map((x, k) => x - b[k]), plus = (a, b, by = 1) => a.map((x, k) => x + b[k] * by), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], one = (a) => { const long = Math.hypot(...a) || 1; return a.map((x) => x / long); };

/** The skin of the whole animal, to ask whether a place lies inside it, and how far from the nearest face. */
function skinOf(meshes) {
  const faces = meshes.flatMap((mesh) => Array.from({ length: mesh.index.length / 3 }, (_, t) => [0, 1, 2].map((k) => placeOf(mesh, mesh.index[t * 3 + k]))));
  const near = (p, far) => faces.filter((f) => [0, 1, 2].every((k) => Math.min(f[0][k], f[1][k], f[2][k]) < p[k] + far && Math.max(f[0][k], f[1][k], f[2][k]) > p[k] - far));
  const from = (p, [a, b, c]) => {
    const n = one(cross(less(b, a), less(c, a))), high = dot(less(p, a), n), q = plus(p, n, -high), sides = [[a, b], [b, c], [c, a]];
    if (sides.every(([u, v]) => dot(cross(less(v, u), less(q, u)), n) >= 0)) return Math.abs(high);
    return Math.min(...sides.map(([u, v]) => { const e = less(v, u), t = Math.max(0, Math.min(1, dot(less(p, u), e) / (dot(e, e) || 1))); return Math.hypot(...less(p, plus(u, e, t))); }));
  };
  // A line to the outside meets the skin an odd number of times. Two of three lines decide.
  const inside = (p) => [[0.31, 0.9, 0.29], [-0.52, -0.21, 0.83], [0.77, 0.36, -0.53]].filter((way) => faces.reduce((n, [a, b, c]) => {
    const u = less(b, a), v = less(c, a), h = cross(way, v), det = dot(u, h), s = less(p, a), x = dot(s, h) / det, q = cross(s, u), y = dot(way, q) / det;
    return n + (Math.abs(det) > 1e-16 && x >= 0 && y >= 0 && x + y <= 1 && dot(v, q) / det > 0);
  }, 0) % 2).length > 1;
  return { near, from, inside };
}

/** Ways to all sides, evenly spread. */
const AROUND = Array.from({ length: 64 }, (_, i) => { const y = 1 - (2 * i + 1) / 64, a = i * 2.399963, flat = Math.sqrt(1 - y * y); return [flat * Math.cos(a), y, flat * Math.sin(a)]; });

/**
 * Hidden faces of half a millimetre below the outermost corner on each side of the mesh, and below the rings that a limb needs to bend. Their open edges make the
 * simplifier of the small file leave those corners where they are. So the small file has the same grid as the large one, and its joints bend as well.
 * Each lies where there is most room below its corner. In a fold that is not straight below. A corner without room, in a sharp crease, stays free.
 */
function tack(mesh, other, skin) {
  const count = mesh.position.length / 3, ends = new Map();
  for (let k = 0; k < 3; k++) for (const way of [1, -1]) {
    let best = 0;
    for (let i = 1; i < count; i++) if (f32(mesh.position[i * 3 + k]) * way > f32(mesh.position[best * 3 + k]) * way) best = i;
    if (!ends.has(best)) ends.set(best, [k, way]);
  }
  const outermost = new Set(ends.keys()), seen = new Set([...ends.keys()].map((i) => nameOf(placeOf(mesh, i))));
  for (const i of mesh.hold ?? []) {
    const name = nameOf(placeOf(mesh, i));
    if (!seen.has(name) && !other.has(name)) { seen.add(name); ends.set(i, [1, 1]); }
  }
  const add = (place, from) => {
    mesh.position.push(...place); mesh.normal.push(...mesh.normal.slice(from * 3, from * 3 + 3)); mesh.uv.push(mesh.uv[from * 2], mesh.uv[from * 2 + 1]);
    mesh.joints.push(...mesh.joints.slice(from * 4, from * 4 + 4)); mesh.weights.push(...mesh.weights.slice(from * 4, from * 4 + 4));
  };
  let without = 0;
  for (const [i, [k, way]] of ends) {
    const corner = placeOf(mesh, i), straight = mesh.normal.slice(i * 3, i * 3 + 3).map((x) => -x);
    // A corner on the border to the other mesh will still move. Its face hangs free, well inside, and a millimetre further out than all else on that side.
    const free = other.has(nameOf(corner)), flat = one(straight.map((x, j) => (j === k ? 0 : x)));
    const starts = free
      ? [0.006, 0.01, 0.015, 0.02].flatMap((far) => Array.from({ length: 24 }, (_, n) => { const a = (n * Math.PI) / 12, side = [0, 1, 2].map((j) => (j === k ? 0 : flat[(j + 1) % 3 === k ? (j + 2) % 3 : (j + 1) % 3] * ((j + 1) % 3 === k ? 1 : -1))); return [plus(plus(corner, plus(flat.map((x) => x * Math.cos(a)), side, Math.sin(a)), far * mesh.scale), [0, 1, 2].map((j) => (j === k ? way * 0.001 : 0))), [0, 1, 2].map((j) => (j === k ? -way : 0))]; }))
      : [straight, ...AROUND].flatMap((down) => [[corner, down], [corner, down, true]]);
    // The small file has larger faces round the corner. They follow the skin round about, so it is best to go in there as well.
    const wide = skin.near(corner, 0.02).map(([a, b, c]) => cross(less(b, a), less(c, a))), into = wide.reduce((sum, n) => plus(sum, n, -1), [0, 0, 0]).map((x) => x / wide.reduce((sum, n) => sum + Math.hypot(...n), 0));
    const near = skin.near(corner, free ? 0.03 : 0.002), tries = starts.map(([place, down, across], order) => {
      const flat = one(cross(down, Math.abs(down[0]) < 0.7 ? [1, 0, 0] : [0, 0, 1])), beside = across ? cross(down, flat) : flat, deep = [0.0002, -0.0002].map((side) => plus(plus(place, down, 0.0006), beside, side));
      const all = free ? [place, ...deep] : deep;
      const room = Math.min(0.0006, ...all.flatMap((p) => near.map((f) => skin.from(p, f))));
      return { place, deep, all, order, room, good: room / 0.0006 + (free ? 0 : 0.8 * dot(down, into)) };
    }).sort((a, b) => b.good - a.good || a.order - b.order);
    // The outermost corners must be held, though some stand on a sharp edge.
    const must = outermost.has(i), best = tries.find(({ all, room }) => room > (must ? 0.00004 : 0.00015) && all.every(skin.inside));
    if (!best && must) throw new Error(`no room below the outermost corner ${corner}`);
    if (!best) { without++; continue; }
    const base = mesh.position.length / 3;
    if (free) add(best.place, i);
    for (const p of best.deep) add(p, i);
    if (free) mesh.index.push(base, base + 1, base + 2);
    // On a seam of the picture the corner is there twice, and each of the two is held.
    else for (let v = 0; v < count; v++) if (placeOf(mesh, v).every((x, j) => f32(x) === f32(corner[j]))) mesh.index.push(v, base, base + 1);
  }
  return [ends.size - without, without];
}

/** Moves the corners that both meshes share, by a part of a millimetre, to places that are on both grids. So no gap opens there in any file. */
function join(coat, horny) {
  const all = (mesh) => Array.from({ length: mesh.position.length / 3 }, (_, i) => nameOf(placeOf(mesh, i))), [ofCoat, ofHorny] = [coat, horny].map((mesh) => new Set(all(mesh)));
  coat.scale = horny.scale = Math.max(...coat.position);
  const skin = skinOf([coat, horny]), [[held, without]] = [tack(coat, ofHorny, skin), tack(horny, ofCoat, skin)];
  const grids = [coat, horny].map((mesh) => gridOf(mesh.position)), [a, b] = grids, shared = new Map();
  all(horny).forEach((name, i) => { if (!shared.has(name)) shared.set(name, [[], []]); shared.get(name)[1].push(i); });
  all(coat).forEach((name, i) => shared.get(name)?.[0].push(i));
  /** The nearest place along one axis where both grids have a step, within 1.5 mm. */
  const agree = (x, axis) => {
    let [least, best] = [Infinity, x];
    for (let step = 0; step <= 150; step++) for (const way of step ? [1, -1] : [1]) {
      const y = x + way * step * 1e-5, gap = Math.abs(a.on(y, axis) - b.on(y, axis));
      if (gap < least - 1e-9) { least = gap; best = a.on(y, axis); }
      if (gap < 1.2e-5) return best;
    }
    return best;
  };
  let [most, count] = [0, 0];
  for (const [name, lists] of shared) {
    if (!lists[0].length) continue;
    const from = name.split(',').map(Number), to = from.map(agree);
    [coat, horny].forEach((mesh, m) => { for (const i of lists[m]) to.forEach((x, axis) => { mesh.position[i * 3 + axis] = x; }); });
    most = Math.max(most, Math.hypot(...to.map((x, axis) => x - from[axis]))); count++;
  }
  [coat, horny].forEach((mesh, m) => { const { half, middle } = gridOf(mesh.position); if (half !== grids[m].half || middle.join() !== grids[m].middle.join()) throw new Error('the box of a mesh changed'); });
  return `${count} shared corners, moved up to ${(most * 1000).toFixed(2)} mm; ${held} corners held, ${without} without room`;
}

/** Writes plain numbers: two skinned meshes on one skeleton, and three pictures that both use. */
async function writeMaster(kind, from, file) {
  const raw = JSON.parse(fs.readFileSync(`${from}/${kind}.json`, 'utf8')), doc = new Document(), root = doc.getRoot(), buffer = doc.createBuffer(), note = join(raw.coat, raw.horns_hooves);
  Object.assign(root.getAsset(), { generator: GENERATOR, copyright: COPYRIGHT });
  const scene = doc.createScene(kind), rig = doc.createNode(`${kind}_rig`), nodes = {};
  root.setDefaultScene(scene.addChild(rig));
  for (const [name, , place, turn] of JOINTS[kind]) nodes[name] = doc.createNode(name).setTranslation(place).setRotation(turn);
  for (const [name, parent] of JOINTS[kind]) (nodes[parent] ?? rig).addChild(nodes[name]);
  // The joints are turned and moved, but not scaled. So the way back is the turned-over rotation.
  const back = (m) => { const at = (i, j) => m[j * 4 + i], out = new Array(16).fill(0); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) out[j * 4 + i] = at(j, i); out[12 + i] = -(at(0, i) * m[12] + at(1, i) * m[13] + at(2, i) * m[14]); } out[15] = 1; return out; };
  const bind = new Float32Array(JOINTS[kind].flatMap(([name]) => back(nodes[name].getWorldMatrix())));
  const skin = doc.createSkin(`${kind}_skin`).setInverseBindMatrices(doc.createAccessor('bind').setType('MAT4').setArray(bind).setBuffer(buffer));
  for (const [name] of JOINTS[kind]) skin.addJoint(nodes[name]);
  const [colour, normal, orm] = ['colour', 'normal', 'orm'].map((what) => doc.createTexture(`${kind}_${what}`).setMimeType('image/png').setImage(fs.readFileSync(`${from}/${kind}-${what}.png`)));
  const CLAMP = 33071;
  for (const [part, rough, shade] of [['coat', 1, 1], ['horns_hooves', 0.6, 0.9]]) {
    const name = `${kind}_${part}`, g = raw[part], long = g.position.length / 3, numbers = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const material = doc.createMaterial(name).setBaseColorTexture(colour).setNormalTexture(normal).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(0).setRoughnessFactor(rough).setNormalScale(1).setOcclusionStrength(shade);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) info.setWrapS(CLAMP).setWrapT(CLAMP);
    const surface = doc.createPrimitive().setMaterial(material).setIndices(numbers('SCALAR', new (long > 65535 ? Uint32Array : Uint16Array)(g.index)))
      .setAttribute('POSITION', numbers('VEC3', new Float32Array(g.position))).setAttribute('NORMAL', numbers('VEC3', new Float32Array(g.normal))).setAttribute('TEXCOORD_0', numbers('VEC2', new Float32Array(g.uv)))
      .setAttribute('JOINTS_0', numbers('VEC4', new Uint8Array(g.joints))).setAttribute('WEIGHTS_0', numbers('VEC4', new Float32Array(g.weights)));
    rig.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(surface)).setSkin(skin));
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, await new NodeIO().writeBinary(doc));
  return note;
}

// ---------------------------------------------------------------------------
const { values: options } = parseArgs({ options: { only: { type: 'string', default: KINDS.join() }, out: { type: 'string', default: 'assets-src/models' }, draft: { type: 'boolean', default: false }, look: { type: 'string' } } });
const wanted = options.only.split(','), work = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-21a-'));
for (const kind of wanted) if (!KINDS.includes(kind)) throw new Error(`--only takes ${KINDS.join(', ')}, not ${kind}`);
try {
  fs.writeFileSync(`${work}/forge.py`, PYTHON);
  // One after the other: each of them uses all cores, and 3 to 4 GB of memory.
  for (const kind of wanted) {
    const joints = Object.fromEntries(JOINTS[kind].map(([name, , , , world]) => [name, world]));
    fs.writeFileSync(`${work}/${kind}-job.json`, JSON.stringify({ kind, out: work, joints, level: options.draft ? 3 : 4, size: options.draft ? 1024 : 2048, samples: options.draft ? 12 : 48, look: Boolean(options.look) }));
    const { stdout } = await promisify(execFile)(process.env.BLENDER || 'blender', ['--background', '--factory-startup', '--python-exit-code', '1', '--python', `${work}/forge.py`, '--', `${work}/${kind}-job.json`], { maxBuffer: 1 << 28 });
    console.log(stdout.split('\n').filter((line) => /triangles|texels|litres/.test(line)).join('\n'));
    const file = path.resolve(ROOT, options.out, `korban_${kind}_sculpt.glb`), note = await writeMaster(kind, work, file);
    console.log(`${path.relative(ROOT, file)}: ${note}`);
    if (options.look) { fs.mkdirSync(options.look, { recursive: true }); for (const view of ['body', 'head']) fs.copyFileSync(`${work}/${kind}-${view}.png`, path.join(options.look, `${kind}-${view}.png`)); }
  }
} finally { fs.rmSync(work, { recursive: true, force: true }); }

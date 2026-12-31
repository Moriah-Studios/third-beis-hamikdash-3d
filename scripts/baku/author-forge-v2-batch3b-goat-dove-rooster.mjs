#!/usr/bin/env node
/**
 * Organic Forge v2, batch 3B: the goat (Se'ir), the dove (Tor / Ben Yonah) and the rooster.
 *
 * It writes three master models, which `scripts/compile-hero-assets.mjs` turns into the web tiers:
 *
 *   assets-src/models/korban_goat_sculpt.glb    a dark, unblemished goat of the Mamber kind, without the crimson wool: the loader ties it
 *   assets-src/models/korban_dove_sculpt.glb    a pale turtledove
 *   assets-src/models/city_rooster_sculpt.glb   a rooster of the old Mediterranean kind, for the streets outside the walls
 *
 * All shapes, hair, feathers and colours are made here from numbers. No scan, photo or model of others is used.
 *
 * How each of them is made, inside Blender:
 *   1. The anatomy is a smooth union of tubes and balls: a signed distance (goat_parts, dove_parts, cock_parts).
 *   2. A dense sculpt of millions of faces is taken from it. It carries the hair or the feathers, with colour and roughness on each point.
 *   3. A light skin of rings and loops is laid over the same anatomy (Cage). All its faces have four corners, its two halves are mirror images,
 *      and its rings lie where the animal bends. Horns, claws, ears, wings and feathers are closed solids of their own (loft).
 *   4. Each region is flattened, and all islands are packed into one square. The head gets the most pixels.
 *   5. Cycles bakes the dense sculpt onto the light skin: colour, normal, roughness and occlusion.
 *   6. The skin is bound to the bones that `src/builders/animalGait.ts` moves.
 * After that this script packs the pixels into WebP images and writes the GLB.
 *
 * Needs Blender 5.3.1: the program `blender`, or the one that BLENDER_BIN names. The work takes about five minutes for each animal.
 *
 * Usage:
 *   node scripts/baku/author-forge-v2-batch3b-goat-dove-rooster.mjs [--only=goat,dove,rooster] [--draft] [--mesh=<folder>]
 *     --draft   half the pixels, for a quick look
 *     --mesh    only the light meshes on their bones, in plain grey, into this folder: enough to measure how they move
 *   node scripts/compile-hero-assets.mjs --only=korban_goat_sculpt,korban_dove_sculpt,city_rooster_sculpt
 *
 * To look at a result:
 *   blender --background --python scripts/baku/render-clay-turntable.py -- assets-src/models/korban_goat_sculpt.glb full.png bust.png
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';

const SELF = fileURLToPath(import.meta.url);
const MODELS = path.resolve(path.dirname(SELF), '../../assets-src/models');
const BLENDER = process.env.BLENDER_BIN || 'blender';
const VERSION = '5.3.1';
const COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const GENERATOR = `scripts/baku/author-forge-v2-batch3b-goat-dove-rooster.mjs (Blender ${VERSION})`;
/** `shade`: how dark the occlusion may get, from 0 to 255. The wings are folded in the bake and open in the scenes, so below them the shade stays light. */
const ANIMALS = {
  goat: { asset: 'korban_goat_sculpt', shade: 56 },
  dove: { asset: 'korban_dove_sculpt', shade: 128 },
  rooster: { asset: 'city_rooster_sculpt', shade: 128 },
};

// ---------------------------------------------------------------------------
// The part that runs inside Blender
// ---------------------------------------------------------------------------

const SCULPT = String.raw`# ---- lib: signed distances, dense meshes, hair, renders. Metres in the frame of the viewer: +Y up, +Z forward, +X the left side. ----
import math, sys, time
import bpy
import numpy as np
import openvdb as vdb
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree

RIG_ONLY = "rig-only" in sys.argv  # Only the light mesh, without the bake.
T0 = time.time()


def lap(name):
    print(f"[{time.time() - T0:6.1f} s] {name}", flush=True)


F4 = np.float32


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def rot(x=0.0, y=0.0, z=0.0):
    """Yaw about Y, then pitch about X, then roll about Z."""
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def pchip(x, y):
    """Interpolates without overshoot (Fritsch-Carlson)."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    h = np.diff(x)
    d = np.diff(y) / h
    m = np.empty(len(x))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])

    def f(q):
        q = np.clip(q, x[0], x[-1])
        i = np.clip(np.searchsorted(x, q, "right") - 1, 0, len(x) - 2)
        t = (q - x[i]) / h[i]
        u = 1 - t
        return y[i] * (1 + 2 * t) * u * u + m[i] * h[i] * t * u * u + y[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h[i] * t * t * (t - 1)

    return f


def spline(P, M):
    """A smooth curve through the points, in even steps of the chord length. Gives the points and where on the list (0..n-1) each lies."""
    P = np.asarray(P, float)
    n = len(P)
    s = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-9))])
    T = np.empty_like(P)
    T[0], T[-1] = (P[1] - P[0]) / (s[1] - s[0]), (P[-1] - P[-2]) / (s[-1] - s[-2])
    for i in range(1, n - 1):
        a, b = s[i] - s[i - 1], s[i + 1] - s[i]
        T[i] = (b * (P[i] - P[i - 1]) / a + a * (P[i + 1] - P[i]) / b) / (a + b)
    q = np.linspace(0, s[-1], M + 1)
    i = np.clip(np.searchsorted(s, q, "right") - 1, 0, n - 2)
    h = (s[i + 1] - s[i])[:, None]
    t = ((q - s[i]) / h[:, 0])[:, None]
    u = 1 - t
    C = P[i] * (1 + 2 * t) * u * u + T[i] * h * t * u * u + P[i + 1] * t * t * (3 - 2 * t) + T[i + 1] * h * t * t * (t - 1)
    return C, s, q


class Tube:
    """Rings along a curve. Each station: x, y, z, half width along 'side', reach up, reach down. "Up" is square to the curve and the width. 'n' above 2 squares the ring."""

    def __init__(self, stations, side=(1, 0, 0), n=2.0, dome=0.7, M=None):
        S = [list(s) + [s[3]] * (6 - len(s)) if len(s) == 4 else (list(s) + [s[4]] if len(s) == 5 else list(s)) for s in stations]
        S = np.asarray(S, float)
        M = M or max(24, 9 * (len(S) - 1))
        self.C, s, q = spline(S[:, :3], M)
        self.R = np.stack([pchip(s, S[:, k])(q) for k in (3, 4, 5)], 1)
        T = unit(np.gradient(self.C, axis=0))
        A = np.asarray(side, float) - T * (T @ np.asarray(side, float))[:, None]
        self.A = unit(A)
        self.T = T
        self.U = np.cross(T, self.A)
        self.n, self.dome, self.long = n, dome, s[-1]
        r = self.R.max(1)[:, None]
        self.lo, self.hi = (self.C - r).min(0), (self.C + r).max(0)

    def frame(self, P):
        """For each point: its place on the curve (0..1), and its offsets along the width, up, and beyond the ends."""
        M = len(self.C) - 1
        near = np.empty(len(P), int)
        part = np.empty(len(P))
        C32 = self.C.astype(F4)
        cc = (C32**2).sum(1)
        for a in range(0, len(P), 150000):
            p = P[a : a + 150000]
            q = p.astype(F4)
            i = np.argmin(cc - 2 * (q @ C32.T), 1)
            best = None
            for j in (np.clip(i - 1, 0, M - 1), np.clip(i, 0, M - 1)):
                e = self.C[j + 1] - self.C[j]
                t = ((p - self.C[j]) * e).sum(1) / (e * e).sum(1)
                c = np.clip(t, 0, 1)
                d = ((p - self.C[j] - e * c[:, None]) ** 2).sum(1)
                if best is None:
                    best = [d, j, c]
                else:
                    m = d < best[0]
                    best = [np.where(m, d, best[0]), np.where(m, j, best[1]), np.where(m, c, best[2])]
            near[a : a + 150000], part[a : a + 150000] = best[1], best[2]
        j, t = near, part[:, None]
        L = lambda X: X[j] * (1 - t) + X[j + 1] * t
        c, A, U, T = L(self.C), L(self.A), L(self.U), L(self.T)
        d = P - c
        return (j + part) / M, (d * A).sum(1), (d * U).sum(1), (d * T).sum(1), L(self.R)

    def __call__(self, P):
        t, a, u, e, R = self.frame(P)
        w = R[:, 0]
        h = np.where(u > 0, R[:, 1], R[:, 2])
        e = np.where((t <= 0) | (t >= 1), e, 0)
        cap = np.maximum(self.dome * np.minimum(w, R[:, 1:].mean(1)), 1e-4)
        k = (np.abs(a / w) ** self.n + np.abs(u / h) ** self.n) ** (1 / self.n)
        k = np.sqrt(k * k + (e / cap) ** 2)
        rho = np.sqrt(a * a + u * u + e * e)
        return np.where(k > 1e-6, rho * (1 - 1 / np.maximum(k, 1e-6)), -np.minimum(w, h))


class Ball:
    def __init__(self, c, r, R=None):
        self.c, self.r, self.R = np.asarray(c, float), np.asarray(r, float) * np.ones(3), np.eye(3) if R is None else np.asarray(R)
        e = np.sqrt((self.R**2) @ (self.r**2))
        self.lo, self.hi = self.c - e, self.c + e

    def __call__(self, P):
        q = (P - self.c) @ self.R
        a = np.linalg.norm(q / self.r, axis=1)
        b = np.linalg.norm(q / self.r**2, axis=1)
        return np.where(b > 1e-9, a * (a - 1) / np.maximum(b, 1e-9), -self.r.min())


class Part:
    def __init__(self, tag, shape, k=0.0, cut=False):
        self.tag, self.shape, self.k, self.cut = tag, shape, k, cut


def field(parts, P, extra=None, far=1.0):
    """The smooth union of the parts, in their order. A part with 'cut' is taken away."""
    d = np.full(len(P), far)
    for q in parts:
        m = q.k * 1.8 + 0.016
        i = np.flatnonzero(((P > q.shape.lo - m) & (P < q.shape.hi + m)).all(1))
        if not len(i):
            continue
        x = q.shape(P[i])
        d[i] = -smin(-d[i], x, q.k) if q.cut else smin(d[i], x, q.k)
    return extra(P, d) if extra else d


def gradient(f, P, e=4e-4):
    G = np.zeros_like(P)
    for s in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)):
        s = np.asarray(s, float)
        G += s * f(P + s * e)[:, None]
    return G / (4 * e)


def project(f, P, rounds=3, most=0.004):
    P = P.astype(float).copy()
    for _ in range(rounds):
        d = f(P)
        G = gradient(f, P)
        g = (G * G).sum(1)
        P -= G * np.clip(d / np.maximum(g, 0.05), -most, most)[:, None]
    return P


def fair(V, Q, rounds=6, a=0.5, b=-0.53):
    """Takes out small steps and keeps the volume (Taubin)."""
    E = edges_of(Q, len(V))
    for _ in range(rounds):
        V = relax(relax(V, E, a, 1), E, b, 1)
    return V


def on_skin(parts, P, extra=None):
    """Moves the points of a groove to the skin of what is there so far."""
    P = np.asarray(P, float)
    return project(lambda X: field(parts, X, extra), P, 8, 0.02)


def dense(f, lo, hi, voxel):
    """The surface where 'f' is zero, as quads. First a coarse grid, then a fine one where the surface is."""
    B = 5
    lo, hi = np.asarray(lo, float) - 3 * voxel, np.asarray(hi, float) + 3 * voxel
    n = np.ceil((hi - lo) / (voxel * B)).astype(int)
    big = voxel * B
    ax = [lo[a] + (np.arange(n[a]) + 0.5 - 0.5 / B) * big for a in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    c = f(G).reshape(n)
    A = np.repeat(np.repeat(np.repeat(np.sign(c) * 3 * voxel, B, 0), B, 1), B, 2).astype(F4)
    hot = np.argwhere(np.abs(c) < big * 2.0)
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3)
    I = (hot[:, None] * B + o[None]).reshape(-1, 3)
    for a in range(0, len(I), 600000):
        j = I[a : a + 600000]
        A[j[:, 0], j[:, 1], j[:, 2]] = np.clip(f(lo + j * voxel), -3 * voxel, 3 * voxel)
    g = vdb.FloatGrid(3 * voxel)
    g.copyFromArray(A)
    V, Q = g.convertToQuads(isovalue=0.0)
    V = V.astype(float) * voxel + lo
    Q = Q.astype(np.int64)
    a, b, c_, d = (V[Q[:, k]] for k in range(4))
    vol = (np.cross(b - a, c_ - a) * a).sum() + (np.cross(c_ - a, d - a) * a).sum()
    if vol < 0:
        Q = Q[:, ::-1]
    return biggest(V, Q)


def biggest(V, Q):
    """Only the largest connected piece: no bubbles inside."""
    root = np.arange(len(V))
    while True:
        low = np.min(root[Q], 1)
        new = root.copy()
        for k in range(4):
            np.minimum.at(new, Q[:, k], low)
        new = new[new]
        if (new == root).all():
            break
        root = new
    ids, count = np.unique(root, return_counts=True)
    keep = root == ids[count.argmax()]
    re = np.cumsum(keep) - 1
    return V[keep], re[Q[keep[Q[:, 0]]]]


def refine(V, Q):
    """Each quad becomes four."""
    n = len(V)
    E = np.sort(np.stack([Q, np.roll(Q, -1, 1)], -1).reshape(-1, 2), 1)
    key, inv = np.unique(E[:, 0] * n + E[:, 1], return_inverse=True)
    ends = np.stack([key // n, key % n], 1)
    mid = n + inv.reshape(-1, 4)
    cen = n + len(key) + np.arange(len(Q))
    W = np.concatenate([V, V[ends].mean(1), V[Q].mean(1)])
    return W, np.concatenate([np.stack([Q[:, k], mid[:, k], cen, mid[:, (k + 3) % 4]], 1) for k in range(4)])


def normals(V, F):
    n = np.zeros_like(V)
    if F.shape[1] == 4:
        f = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    else:
        f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for a in range(3):
        for k in range(F.shape[1]):
            n[:, a] += np.bincount(F[:, k], f[:, a], len(V))
    return unit(n)


def edges_of(F, n):
    E = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1)
    key = np.unique(E[:, 0] * n + E[:, 1])
    return np.stack([key // n, key % n], 1)


def relax(V, E, amount, rounds):
    """Moves each point toward the middle of its neighbours."""
    n = len(V)
    deg = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    X = V if V.ndim > 1 else V[:, None]
    w = amount if np.isscalar(amount) else amount[:, None]
    for _ in range(rounds):
        s = np.stack([np.bincount(E[:, 0], X[E[:, 1], a], n) + np.bincount(E[:, 1], X[E[:, 0], a], n) for a in range(X.shape[1])], 1)
        X = X + (s / deg - X) * w
    return X if V.ndim > 1 else X[:, 0]


# ---- noise and hair ----
_rng = np.random.default_rng(20261230)
_N = 64
_tab = _rng.random((_N, _N, _N)).astype(F4)


def noise(P):
    """Smooth random numbers from 0 to 1 on a lattice of cells of size one."""
    q = np.floor(P)
    t = (P - q).astype(F4)
    t = t * t * (3 - 2 * t)
    i = q.astype(np.int64) & (_N - 1)
    j = (i + 1) & (_N - 1)
    x, y, z = t[:, 0], t[:, 1], t[:, 2]
    T = _tab
    a = T[i[:, 0], i[:, 1], i[:, 2]] * (1 - z) + T[i[:, 0], i[:, 1], j[:, 2]] * z
    b = T[i[:, 0], j[:, 1], i[:, 2]] * (1 - z) + T[i[:, 0], j[:, 1], j[:, 2]] * z
    c = T[j[:, 0], i[:, 1], i[:, 2]] * (1 - z) + T[j[:, 0], i[:, 1], j[:, 2]] * z
    d = T[j[:, 0], j[:, 1], i[:, 2]] * (1 - z) + T[j[:, 0], j[:, 1], j[:, 2]] * z
    return (a * (1 - y) + b * y) * (1 - x) + (c * (1 - y) + d * y) * x


def cloud(P, size, octaves=3, seed=0.0):
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        s = s + a * noise(P / size * 2**o + seed + 17.3 * o)
        tot += a
        a *= 0.5
    return s / tot


def bend_of(V, E, W):
    """How the direction 'W' turns as one walks along it: the second derivative of the line of a hair on the skin."""
    n = len(V)
    e = V[E[:, 1]] - V[E[:, 0]]
    l = np.maximum(np.linalg.norm(e, axis=1), 1e-9)
    e = e / l[:, None]
    K = np.zeros_like(V)
    S = np.zeros(n)
    for i, j, s in ((0, 1, 1.0), (1, 0, -1.0)):
        c = (e * W[E[:, i]]).sum(1) * s
        w = c * np.abs(c)
        D = (W[E[:, j]] - W[E[:, i]]) / l[:, None]
        for a in range(3):
            K[:, a] += np.bincount(E[:, i], w * D[:, a], n)
        S += np.bincount(E[:, i], np.abs(w), n)
    return K / np.maximum(S, 1e-9)[:, None]


def strands(V, W, K, cell, steps=13, seed=0.0):
    """Hair: random numbers smeared along the line of each hair, 'cell' wide. From about -1 to 1."""
    h = np.zeros(len(V), F4)
    tot = 0
    # The steps are one cell long. With longer steps the same numbers would come back as ripples across the hair.
    long = np.max(cell) * (steps - 1) / 2
    for s in np.linspace(-1, 1, steps):
        w = math.cos(s * math.pi / 2) ** 1.2 + 0.02
        x = s * long
        x = x[:, None] if np.ndim(x) else x
        c = cell[:, None] if np.ndim(cell) else cell
        h += w * noise((V + W * x + K * (x * x / 2)) / c + seed)
        tot += w
    h = h / tot - 0.5
    return h / (h.std() * 2.2 + 1e-9)


# ---- Blender ----
def to_b(P):
    return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)


def upload(name, V, F, colour=None, smooth=True, uv=None):
    """F: an array of quads or triangles, or (corners, sizes) for a mixture."""
    me = bpy.data.meshes.new(name)
    P = to_b(np.asarray(V, float)).astype(F4)
    corners, sizes = F if isinstance(F, tuple) else (F.ravel(), np.full(len(F), F.shape[1]))
    me.vertices.add(len(P))
    me.vertices.foreach_set("co", P.ravel())
    me.loops.add(len(corners))
    me.loops.foreach_set("vertex_index", np.asarray(corners, np.int32))
    me.polygons.add(len(sizes))
    start = np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32)
    me.polygons.foreach_set("loop_start", start)
    me.polygons.foreach_set("use_smooth", np.full(len(sizes), smooth))
    if uv is not None:
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, F4).ravel())
    me.update(calc_edges=True)
    me.validate()
    if colour is not None:
        for key, c in colour.items():
            c = np.asarray(c, F4)
            c = np.repeat(c[:, None], 3, 1) if c.ndim == 1 else c
            me.attributes.new(key, "FLOAT_COLOR", "POINT").data.foreach_set("color", np.concatenate([c, np.ones((len(c), 1), F4)], 1).ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def only(*objs):
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        if o:
            o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


# ---- the goat: a he-goat of the Mamber kind, 0.80 m at the withers ----
POLL, PITCH = np.array([0, 0.965, 0.515]), 0.62
HR = rot(x=PITCH)  # head frame: x to the left, y up from the brow, z along the face


def hw(p):
    return HR @ np.asarray(p, float) + POLL


def hl(P):
    return (P - POLL) @ HR


NECK0, NECK1 = np.array([0, 0.723, 0.33]), np.array([0, 0.922, 0.501])
NAX = (NECK1 - NECK0) / np.linalg.norm(NECK1 - NECK0)
NLEN = np.linalg.norm(NECK1 - NECK0)
NAPE = np.array([0, NAX[2], -NAX[1]])
# The crimson wool of the runtime lies on these radii, from the nape round a side to the throat, at 40 % and at 50 % of the neck.
WOOL = np.array([[0.093, 0.084], [0.091, 0.082], [0.08, 0.074], [0.072, 0.068], [0.067, 0.066], [0.071, 0.069], [0.084, 0.08], [0.097, 0.093], [0.101, 0.097]])
EYE_C, EYE_R, TILT = np.array([0.0492, -0.0005, 0.0885]), 0.0122, -0.42  # the slit of the eye lies nearly level when the face points down


def hstations(rows, **o):
    """Rings of the head: along z, with the upper and the lower edge in the frame of the head."""
    out = []
    for z, w, top, low in rows:
        m = (top + low) / 2
        out.append([*hw((0, m, z)), w, (top - low) / 2, (top - low) / 2])
    return Tube(out, **o)


def goat_parts():
    L = []
    add = lambda tag, shape, k=0.0, cut=False: L.append(Part(tag, shape, k, cut))
    # The barrel: deep chest, sprung ribs, a belly that rises to the flank.
    trunk = [
        [-0.405, 0.665, 0.035, 0.035, 0.04],
        [-0.385, 0.668, 0.078, 0.072, 0.085],
        [-0.335, 0.655, 0.112, 0.122, 0.135],
        [-0.25, 0.632, 0.137, 0.163, 0.178],
        [-0.14, 0.610, 0.157, 0.184, 0.196],
        [-0.02, 0.598, 0.168, 0.190, 0.208],
        [0.09, 0.600, 0.164, 0.192, 0.204],
        [0.19, 0.615, 0.141, 0.193, 0.196],
        [0.275, 0.640, 0.112, 0.162, 0.180],
        [0.338, 0.668, 0.088, 0.114, 0.140],
        [0.374, 0.680, 0.046, 0.058, 0.075],
    ]
    add("trunk", Tube([[0, y, z, w, u, d] for z, y, w, u, d in trunk], n=2.15, dome=0.5), 0.03)
    add(
        "neck",
        Tube(
            [
                [0, 0.665, 0.245, 0.088, 0.125, 0.150],
                [0, 0.735, 0.325, 0.078, 0.108, 0.125],
                [0, 0.806, 0.402, 0.068, 0.093, 0.102],
                [0, 0.862, 0.450, 0.064, 0.080, 0.092],
                [0, 0.912, 0.490, 0.058, 0.062, 0.078],
            ],
            n=2.25,
        ),
        0.045,
    )
    for s in (1, -1):
        n = "L" if s > 0 else "R"
        F, B = "leg_F" + n, "leg_B" + n
        # Shoulder blade, point of the shoulder, triceps; hip bone, rump, thigh.
        add("trunk", Ball((s * 0.086, 0.662, 0.198), (0.047, 0.133, 0.076), rot(-0.28, 0, s * 0.16)), 0.055)
        add("trunk", Ball((s * 0.092, 0.562, 0.272), (0.043, 0.060, 0.054), rot(0.3)), 0.05)
        add("trunk", Ball((s * 0.110, 0.520, 0.205), (0.040, 0.085, 0.070), rot(0.35)), 0.05)
        add("trunk", Ball((s * 0.078, 0.765, -0.245), (0.036, 0.026, 0.046)), 0.06)
        add("trunk", Ball((s * 0.072, 0.672, -0.325), (0.066, 0.112, 0.092), rot(0.35)), 0.06)
        add(B, Ball((s * 0.092, 0.560, -0.292), (0.056, 0.135, 0.098), rot(0.32)), 0.05)
        add(B, Ball((s * 0.100, 0.470, -0.235), (0.043, 0.066, 0.060), rot(-0.3)), 0.05)
        fore = [
            [0.066, 0.575, 0.222, 0.044, 0.058, 0.062],
            [0.082, 0.470, 0.214, 0.044, 0.052, 0.056],
            [0.087, 0.395, 0.221, 0.038, 0.042, 0.046],
            [0.088, 0.318, 0.236, 0.031, 0.033, 0.036],
            [0.088, 0.262, 0.2475, 0.0285, 0.031, 0.030],
            [0.0875, 0.222, 0.248, 0.0245, 0.026, 0.025],
            [0.087, 0.165, 0.2445, 0.0205, 0.022, 0.025],
            [0.0865, 0.115, 0.243, 0.0215, 0.023, 0.028],
            [0.0865, 0.086, 0.2455, 0.0245, 0.0245, 0.030],
            [0.087, 0.058, 0.2545, 0.0225, 0.022, 0.024],
            [0.0875, 0.034, 0.262, 0.0215, 0.021, 0.022],
        ]
        hind = [
            [0.072, 0.560, -0.285, 0.050, 0.075, 0.080],
            [0.092, 0.475, -0.258, 0.046, 0.064, 0.072],
            [0.095, 0.400, -0.285, 0.036, 0.048, 0.054],
            [0.090, 0.335, -0.332, 0.028, 0.033, 0.040],
            [0.0875, 0.285, -0.366, 0.0265, 0.028, 0.034],
            [0.0865, 0.240, -0.374, 0.0245, 0.026, 0.030],
            [0.0865, 0.175, -0.366, 0.021, 0.0225, 0.027],
            [0.0865, 0.118, -0.354, 0.022, 0.0235, 0.0265],
            [0.0865, 0.086, -0.350, 0.0245, 0.0245, 0.0255],
            [0.087, 0.058, -0.345, 0.0225, 0.022, 0.0225],
            [0.0875, 0.034, -0.341, 0.0215, 0.021, 0.022],
        ]
        # A leg runs down, so "up" of its rings is forward.
        add(F, Tube([[s * x, y, z, w, f, b] for x, y, z, w, f, b in fore], n=2.2, dome=0.35), 0.034)
        add(B, Tube([[s * x, y, z, w, f, b] for x, y, z, w, f, b in hind], n=2.2, dome=0.35), 0.034)
        add(F, Ball((s * 0.0885, 0.268, 0.2535), (0.0265, 0.034, 0.0285)), 0.018)  # knee
        add(F, Ball((s * 0.083, 0.452, 0.176), (0.022, 0.034, 0.026), rot(0.4)), 0.035)  # point of the elbow
        add(B, Ball((s * 0.087, 0.318, -0.392), (0.0135, 0.034, 0.0165), rot(0.25)), 0.026)  # point of the hock
        add(B, Ball((s * 0.0875, 0.276, -0.360), (0.0275, 0.031, 0.028)), 0.02)
        add(
            B, Tube([[s * 0.092, 0.43, -0.355, 0.016, 0.018], [s * 0.089, 0.355, -0.392, 0.010, 0.011], [s * 0.087, 0.31, -0.402, 0.009, 0.010]]), 0.022
        )  # tendon of the heel
        add(B, Ball((s * 0.0905, 0.388, -0.338), (0.0150, 0.060, 0.030), rot(0.45)), 0.03)  # no gap between the tendon and the shin
        for tag, z, r in ((F, 0.2395, 0.030), (B, -0.3525, 0.0265)):
            add(tag, Ball((s * 0.0865, 0.088, z), (0.0255, 0.023, r)), 0.014)
    add("trunk", Ball((0, 0.550, 0.298), (0.054, 0.098, 0.052), rot(0.30)), 0.07)  # brisket
    add("trunk", Ball((0, 0.645, 0.338), (0.056, 0.075, 0.048), rot(0.35)), 0.06)  # from the throat to the brisket
    add("trunk", Ball((0, 0.560, -0.300), (0.060, 0.120, 0.060), rot(-0.2)), 0.07)  # between the thighs
    for y, z in ((0.500, -0.331), (0.552, -0.348), (0.605, -0.354)):
        add("trunk", Ball((0, y, z), (0.052, 0.050, 0.036)), 0.045)  # an even hollow below the tail
    add("trunk", Ball((0, 0.418, -0.05), (0.026, 0.020, 0.150)), 0.05)  # keel of the belly
    add("trunk", Ball((0, 0.405, -0.135), (0.015, 0.017, 0.050), rot(0.1)), 0.03)
    # Hollow of the flank, behind the ribs and before the hip.
    for s in (1, -1):
        add("trunk", Ball((s * 0.190, 0.665, -0.185), (0.042, 0.070, 0.050)), 0.07, True)
    # Tail: carried up, with a brush of long hair.
    add(
        "tail",
        Tube(
            [
                [0, 0.735, -0.365, 0.036, 0.030],
                [0, 0.778, -0.402, 0.030, 0.022],
                [0, 0.818, -0.430, 0.027, 0.018],
                [0, 0.846, -0.444, 0.020, 0.014],
                [0, 0.864, -0.449, 0.010, 0.008],
            ],
            n=2.0,
            dome=1.2,
        ),
        0.03,
    )
    # ---- head ----
    face = [
        (-0.030, 0.040, 0.009, -0.072),
        (0.0, 0.051, 0.027, -0.088),
        (0.030, 0.0555, 0.0434, -0.096),
        (0.060, 0.0560, 0.0457, -0.097),
        (0.090, 0.0525, 0.0424, -0.092),
        (0.120, 0.0445, 0.0362, -0.083),
        (0.150, 0.0375, 0.0276, -0.0745),
        (0.180, 0.0335, 0.0200, -0.0690),
        (0.205, 0.0325, 0.0130, -0.0660),
        (0.227, 0.0305, 0.0060, -0.0610),
        (0.243, 0.0225, -0.0040, -0.0540),
    ]
    add("head", hstations(face, n=2.35, dome=0.55), 0.035)
    for s in (1, -1):
        H = lambda p: hw((s * p[0], p[1], p[2]))
        R = lambda x=0, y=0, z=0: HR @ rot(x, s * y, s * z)
        add("head", Ball(H((0.034, -0.058, 0.062)), (0.024, 0.036, 0.044), R(0.15)), 0.022)  # jaw muscle
        add("head", Ball(H((0.0425, 0.0165, 0.083)), (0.0125, 0.0085, 0.0235), R(-0.1, 0.1, -0.5)), 0.014)  # brow
        add("head", Ball(H((0.0445, -0.0200, 0.100)), (0.0095, 0.0070, 0.0280), R(0.10, -0.1)), 0.014)  # cheek bone
        add("head", Ball(H((0.0175, -0.0245, 0.228)), (0.0150, 0.0175, 0.0170), R(0, 0.2)), 0.012)  # wing of the nostril
        add("head", Ball(H((0.0170, -0.0440, 0.220)), (0.0145, 0.0110, 0.0200), R(0, 0.25)), 0.010)  # upper lip
    add("head", Ball(hw((0, -0.0610, 0.207)), (0.0200, 0.0105, 0.0230), HR), 0.010)  # chin
    add("head", Ball(hw((0, 0.0238, 0.137)), (0.0190, 0.0103, 0.0560), HR @ rot(0.16)), 0.016)  # bridge of the nose
    groove = lambda P, r, k, **o: add("head", Tube([[*p, *q] for p, q in zip(on_skin(L, P), r)], dome=1, **o), k, True)
    for s in (1, -1):
        H = lambda p: hw((s * p[0], p[1], p[2]))
        R = lambda x=0, y=0, z=0: HR @ rot(x, s * y, s * z)
        add("lid", Ball(H(EYE_C), EYE_R * np.array([1.17, 1.16, 1.30]), R(TILT)), 0.012)  # the lids lie round the eyeball
        # Nostril: a comma that opens to the side, with a raised wing.
        groove(
            [H((0.0080, -0.0205, 0.2500)), H((0.0125, -0.0245, 0.2480)), H((0.0195, -0.0215, 0.2420)), H((0.0250, -0.0120, 0.2330)), H((0.0262, -0.0040, 0.2260))],
            [(0.0022, 0.0024), (0.0040, 0.0036), (0.0040, 0.0034), (0.0024, 0.0022), (0.0010, 0.0010)],
            0.0022,
            side=(0, 1, 0.3),
        )
        # The line of the mouth, which rises to its corner.
        groove(
            [H((0.0, -0.0500, 0.2450)), H((0.0140, -0.0510, 0.2370)), H((0.0270, -0.0500, 0.2150)), H((0.0330, -0.0465, 0.1900)), H((0.0350, -0.0425, 0.1700))],
            [(0.0016, 0.0016), (0.0018, 0.0018), (0.0018, 0.0018), (0.0016, 0.0016), (0.0009, 0.0009)],
            0.0016,
            side=(0, 1, 0.3),
        )
        # The opening between the lids: an almond, level when the goat looks ahead, with a tear corner in front.
        add("lid", Ball(H(EYE_C + np.array([0.0128, 0.0002, -0.0004])), (0.0092, 0.0078, 0.0118), R(TILT)), 0.0016, True)
        add("lid", Ball(H(EYE_C + np.array([0.0100, 0.0012, 0.0122])), (0.0040, 0.0014, 0.0050), R(TILT - 0.1)), 0.0016, True)
        add("lid", Ball(H(EYE_C + np.array([0.0010, 0.0128, -0.0045])), (0.0085, 0.0034, 0.0165), R(TILT, 0, -0.5)), 0.010)  # weight of the upper lid
        groove(
            [H((0.0580, 0.0070, 0.0720)), H((0.0600, 0.0130, 0.0850)), H((0.0560, 0.0140, 0.1010))], [(0.0006, 0.0006), (0.0009, 0.0009), (0.0006, 0.0006)], 0.0014
        )  # fold above the lid
    groove([hw((0, -0.026, 0.2510)), hw((0, -0.038, 0.2490)), hw((0, -0.050, 0.2450))], [(0.0014, 0.0014), (0.0014, 0.0014), (0.0014, 0.0014)], 0.0014)  # philtrum
    # The root of the beard. Its locks, those of the tail, and the ears are solids of their own.
    add(
        "beard",
        Tube(
            [
                [*hw((0, -0.060, 0.186)), 0.0185, 0.022, 0.026],
                [0, 0.790, 0.627, 0.0175, 0.018, 0.024],
                [0, 0.764, 0.623, 0.0120, 0.012, 0.017],
                [0, 0.744, 0.618, 0.006, 0.006, 0.008],
            ],
            dome=1.0,
        ),
        0.014,
    )
    return L


def ear_parts():
    """The root of each ear, from which the leaf grows."""
    return [
        Part(
            "head",
            Tube(
                [[s * 0.034, 0.953, 0.512, 0.014, 0.013, 0.013], [s * 0.052, 0.9475, 0.513, 0.0165, 0.0125, 0.0125], [s * 0.0625, 0.934, 0.5135, 0.0150, 0.0085, 0.0085]],
                side=(s * 0.3, 0.05, 1.0),
                dome=0.6,
            ),
            0.014,
        )
        for s in (1, -1)
    ]


EAR = np.array(
    [
        [-0.014, 0.0120, 0.0100, 0.0100],
        [0.0, 0.0165, 0.0110, 0.0110],
        [0.018, 0.0205, 0.0085, 0.0110],
        [0.042, 0.0285, 0.0058, 0.0095],
        [0.074, 0.0358, 0.0046, 0.0070],
        [0.106, 0.0366, 0.0040, 0.0055],
        [0.132, 0.0308, 0.0036, 0.0045],
        [0.153, 0.0200, 0.0032, 0.0030],
        [0.163, 0.0098, 0.0026, 0.0010],
        [0.168, 0.0030, 0.0014, 0.0],
    ]
)


def ear(s):
    """A long hanging ear: a leaf that is rolled at its root and wide in the middle, with its hollow side to the cheek."""
    d = np.linspace(EAR[0, 0], EAR[-1, 0], 200)
    q = d / 0.168
    k = np.maximum(q, 0)
    C = np.stack(
        [
            s * (0.052 + 0.067 * k**0.8 - 0.020 * k * k + 0.9 * np.minimum(d, 0)),
            0.9475 - 0.150 * k - 0.010 * k * k - 0.35 * np.minimum(d, 0),
            0.513 + 0.004 * k + 0.010 * k * k,
        ],
        1,
    )
    T = unit(np.gradient(C, axis=0))
    S = np.array([s * 0.12, 0.05, 1.0])
    S = unit(S - T * (T @ S)[:, None])
    O = np.cross(S, T)
    O *= np.sign(O[:, :1] * s)
    wtc = [pchip(EAR[:, 0], EAR[:, j]) for j in (1, 2, 3)]

    def f(u, v):
        x = v * (len(d) - 1)
        at = lambda X: np.stack([np.interp(x, np.arange(len(d)), X[:, j]) for j in range(3)], 1)
        e = np.interp(x, np.arange(len(d)), d)
        w, t, c = (g(e) for g in wtc)
        th = u * 2 * math.pi
        a = np.cos(th)
        b = np.sign(np.sin(th)) * np.abs(np.sin(th)) ** 0.8
        wave = 0.0022 * np.sin(e * 46 + 1.1) * a * ramp(e, 0.05, 0.10)
        return at(C) + at(S) * (a * w)[:, None] + at(O) * (b * t - c * a * a * 1.15 + c * 0.4 + wave)[:, None]

    return f


def lock(P, r, flat=1.0, side=(1, 0, 0)):
    """A lock of long hair that ends in a point."""
    t = Tube([[*p, x] for p, x in zip(P, r)], side=side, M=60)
    M = len(t.C) - 1

    def f(u, v):
        x = v * M
        at = lambda X: np.stack([np.interp(x, np.arange(M + 1), X[:, j]) for j in range(X.shape[1])], 1)
        th = u * 2 * math.pi
        w = at(t.R)[:, 0]
        return at(t.C) + at(t.A) * (np.cos(th) * w)[:, None] + at(t.U) * (np.sin(th) * w * flat)[:, None]

    return f


def goat_extra(P, d):
    """On the neck, where the wool lies, the skin has the radius that the wool expects."""
    q = P - NECK0
    s = q @ NAX / NLEN
    w = ramp(s, 0.16, 0.30) * ramp(s, 0.70, 0.52)
    i = np.flatnonzero((w > 0) & (np.abs(d) < 0.06))
    if len(i):
        r = q[i] - (s[i] * NLEN)[:, None] * NAX
        u = r @ NAPE
        x = r[:, 0]
        a = np.arctan2(np.abs(x), u) / math.pi * 8
        k = np.clip(a.astype(int), 0, 7)
        t = a - k
        t = t * t * (3 - 2 * t) * 0.3 + t * 0.7
        R = lambda j: WOOL[j, 0] + (WOOL[j, 1] - WOOL[j, 0]) * (s[i] - 0.4) * 10
        want = R(k) * (1 - t) + R(k + 1) * t + 0.0027
        d = d.copy()
        d[i] = mix(d[i], np.hypot(x, u) - want, w[i])
    return d


def horn_path():
    return [
        [0.0255, 0.968, 0.5185],
        [0.0289, 0.9985, 0.5283],
        [0.0306, 1.0095, 0.5319],
        [0.0327, 1.0205, 0.5358],
        [0.0395, 1.050, 0.5385],
        [0.053, 1.083, 0.523],
        [0.076, 1.112, 0.482],
        [0.105, 1.1235, 0.427],
        [0.136, 1.113, 0.371],
        [0.163, 1.088, 0.325],
    ], [0.0238, 0.0231, 0.0216, 0.0196, 0.0194, 0.0198, 0.0172, 0.0136, 0.0090, 0.0034]


# ---- the dense goat: skin, hair and colours ----
UMBER, COAL, RUST = np.array([0.044, 0.0265, 0.0180]), np.array([0.0165, 0.0122, 0.0105]), np.array([0.078, 0.038, 0.0215])
HEADISH = ("head", "lid", "beard")


def tag_fields(parts, P, tags):
    return {t: field([q for q in parts if q.tag == t and not q.cut], P) for t in tags}


def lines(P, tag, n):
    """The lie of the hair."""
    x = np.abs(P[:, 0])
    Z = np.zeros(len(P))
    O = Z + 1
    if tag == "trunk":
        rear = ramp(P[:, 2], -0.24, -0.35) * ramp(P[:, 1], 0.74, 0.66)
        return np.stack([Z, mix(-0.30 - 0.9 * ramp(x, 0.05, 0.16) * ramp(P[:, 1], 0.84, 0.52), -1.0, rear), mix(-1.0, 0.25, rear)], 1)
    if tag == "neck":
        return np.stack([Z, -0.85 * O, -0.42 * O], 1)
    if tag.startswith("leg"):
        return np.stack([Z, -O, -0.16 * O], 1)
    if tag == "beard":
        return np.stack([Z, -O, -0.12 * O], 1)
    if tag == "tail":
        return np.stack([Z, O, -0.42 * O + 0.5 * ramp(P[:, 1], 0.84, 0.88)], 1)
    q = hl(P)
    back = ramp(q[:, 2], 0.07, -0.01)
    side = ramp(np.abs(q[:, 0]), 0.02, 0.045)
    # From the whorl on the brow the hair goes down to the nose, over the cheeks to the jaw, and behind the horns into the neck.
    return (np.stack([Z, -0.55 * side * (1 - back), 1 - 1.7 * back - 0.55 * side], 1)) @ HR.T


def goat_high(which, parts, f, voxel, cell, levels=2):
    head = which == "head"
    lo, hi = ((-0.2, 0.63, 0.30), (0.2, 1.03, 0.76)) if head else ((-0.2, 0.02, -0.5), (0.2, 1.03, 0.62))
    V, Q = dense(f, lo, hi, voxel)
    V = project(f, V, 2)
    V = fair(V, Q, 3 if head else 12)
    tags = sorted({q.tag for q in parts})
    D = tag_fields(parts, V, tags)
    dh, db = np.min([D[t] for t in tags if t in HEADISH], 0), np.min([D[t] for t in tags if t not in HEADISH], 0)
    keep = (dh < db + 0.016) & (V[:, 1] > 0.645) if head else db < dh + 0.012
    F = keep[Q].any(1) if not head else keep[Q].all(1)
    ids = np.unique(Q[F])
    re = np.zeros(len(V), int)
    re[ids] = np.arange(len(ids))
    V, Q = V[ids], re[Q[F]]
    lap(f"{which}: {len(V)} points at {voxel * 1000:.1f} mm")
    for _ in range(levels):
        V, Q = refine(V, Q)
        E = edges_of(Q, len(V))
        V = relax(relax(V, E, 0.5, 1), E, -0.3, 1)
    N = normals(V, Q)
    D = tag_fields(parts, V, tags)
    lap(f"{which}: {len(V)} points")
    W = {t: np.exp(-np.clip(D[t], 0, 1) / 0.010) for t in tags}
    tot = np.sum(list(W.values()), 0) + 1e-12
    W = {t: w / tot for t, w in W.items()}
    fl = np.sum([W[t][:, None] * unit(lines(V, t, N)) for t in tags], 0)
    swirl = (cloud(V, 0.055, 2, 3.0) - 0.5) * 1.5 + (cloud(V, 0.014, 1, 9.0) - 0.5) * 0.7
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    fl = fl + np.cross(N, fl) * swirl[:, None]
    fl = unit(relax(fl, E, 0.5, 6))
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    K = bend_of(V, E, fl)
    K = relax(K, E, 0.5, 5)
    K *= np.minimum(1, 60 / np.maximum(np.linalg.norm(K, axis=1), 1e-6))[:, None]
    q = hl(V)
    leg = sum(W[t] for t in tags if t.startswith("leg"))
    hd = W["head"] + W["lid"]
    tf = W["beard"] + W["tail"]
    eye = np.min([np.linalg.norm((q - EYE_C * [s, 1, 1]) / [1, 1, 1.25], axis=1) for s in (1, -1)], 0) / EYE_R
    lock, mid = strands(V, fl, K, cell * 3.4, 13, 5.0), strands(V, fl, K, cell * 1.7, 13, 21.0)
    thin = strands(V, fl, K, cell, 13, 41.0)
    lap(f"{which}: hair")
    groove = 1 - np.clip(np.abs(lock) * 1.5, 0, 1) ** 0.55  # 1 in the parting between two locks
    shin = ramp(V[:, 1], 0.36, 0.20) * leg
    muzzle = ramp(q[:, 2], 0.175, 0.225) * hd
    # How long the hair stands: long on the neck, the breast, the belly and the thighs, short on the face, the shins and the ears.
    long = (
        W["trunk"] * (0.85 + 0.5 * ramp(V[:, 1], 0.50, 0.42) + 0.5 * ramp(V[:, 2], 0.26, 0.36))
        + W["neck"] * 1.15
        + leg * (0.75 * (1 - shin) + 0.22 * shin)
        + tf * 0.9
        + hd * (0.22 + 0.75 * ramp(q[:, 2], 0.05, 0.0) * ramp(q[:, 1], -0.03, 0.02)) * (1 - 0.8 * muzzle)
    ) * ramp(eye, 1.25, 2.4)
    h = long * (-0.00085 * groove + 0.00052 * mid + 0.00038 * thin)
    # ---- colours ----
    wide, small = cloud(V, 0.16, 3, 31.0) - 0.5, cloud(V, 0.035, 2, 57.0) - 0.5
    ridge = np.exp(-((V[:, 0] / 0.030) ** 2)) * ramp(N[:, 1], 0.2, 0.8) * (W["trunk"] + W["neck"])
    dark = (
        0.52
        + 1.5 * wide
        + 0.5 * small
        + 0.55 * ridge
        + 0.35 * W["neck"]
        + 0.45 * shin
        + 0.7 * tf
        - 0.30 * ramp(V[:, 1], 0.60, 0.45) * (W["trunk"] + leg * (1 - shin))
        + 0.22 * hd
    )
    c = UMBER + (COAL - UMBER) * np.clip(dark, 0, 1)[:, None]
    warm = np.clip(0.30 + 1.7 * (cloud(V, 0.11, 3, 77.0) - 0.5) + 0.35 * leg * (1 - shin) - 0.5 * ridge - 0.5 * tf, 0, 0.8)
    c = mix(c, RUST, (warm * (1 - np.clip(dark, 0, 1) * 0.6))[:, None])
    # Face: darker down the bridge of the nose, warmer round the eyes, on the cheeks and on the muzzle.
    pale = np.array([0.128, 0.072, 0.044])
    c = mix(
        c, pale, (hd * (0.55 * np.exp(-(((eye - 2.0) / 0.75) ** 2)) + 0.34 * ramp(np.abs(q[:, 0]), 0.018, 0.040) * ramp(q[:, 1], 0.005, -0.04) + 0.30 * muzzle))[:, None]
    )
    rim = ramp(eye, 1.62, 1.30)
    nose = ramp(q[:, 2], 0.222, 0.240) * ramp(q[:, 1], -0.047, -0.036) * hd
    leather = np.maximum(rim, nose)
    c = mix(c, np.array([0.026, 0.018, 0.016]), rim[:, None])
    c = mix(c, np.array([0.040, 0.027, 0.024]), (nose * 0.9)[:, None])
    streak = np.exp(np.clip(0.34 * thin + 0.22 * mid - 0.55 * np.maximum(groove - 0.35, 0), -1.1, 0.9) * np.clip(long * 1.3 + 0.30, 0, 1))
    c = c * mix(streak, 1, leather)[:, None]
    # The skin of the nose has fine cells.
    if head:
        h = h * (1 - leather) - nose * 0.00022 * (1 - np.clip(np.abs(cloud(V, 0.0032, 1, 3.0) - 0.5) * 5, 0, 1))
    rough = mix(0.955 + 0.012 * np.clip(thin, -1, 1), 0.932, leather)
    # Head and body overlap on the neck. Past the line between them each one dips below the other, so that only one is seen at every place.
    dh, db = np.min([D[t] for t in tags if t in HEADISH], 0), np.min([D[t] for t in tags if t not in HEADISH], 0)
    h = h - 0.0022 * ramp((dh - db) if head else (db - dh), 0, 0.005)
    V = V + N * h[:, None]
    return V, Q, np.clip(c, 0.004, 1), rough


# ---- from the dense sculpt to a rigged model ----
class Low:
    """Collects the light mesh. Faces have four corners; the last is -1 in a triangle. 'isle' numbers the UV islands, 'dens' says how fine each is painted."""

    def __init__(self):
        self.V, self.F, self.isle, self.uv, self.dens, self.W, self.mesh, self.group, self.n, self.k = [], [], [], [], [], [], [], [], 0, 0

    def add(self, V, F, isle, uv, dens, W, mesh, group):
        self.V.append(V)
        self.F.append(np.where(F < 0, -1, F + self.n))
        self.isle.append(isle + self.k)
        self.uv.append(uv)
        self.dens.append(np.broadcast_to(dens, len(F)).astype(float))
        self.W.append(W)
        self.mesh.append(np.full(len(F), mesh))
        self.group.append(np.full(len(F), group, dtype="U24"))
        self.n += len(V)
        self.k += int(isle.max()) + 1

    def done(self):
        for k in ("V", "F", "isle", "uv", "dens", "W", "mesh", "group"):
            setattr(self, k, np.concatenate(getattr(self, k)))
        return self


def loft(fn, nu, nv, us=None, vs=None, poles=(True, True), sink=(0.0, 0.0), even=False):
    """A closed solid from rings: 'fn(u, v)' gives the point at the turn 'u' and the length 'v', both 0..1. The faces look outward, whichever way the rings run.
    even: a straight seam on the map, so that the simpler mesh of the lite tier does not cut across a bend in it."""
    u = np.arange(nu) / nu if us is None else np.asarray(us)
    v = np.linspace(0, 1, nv + 1) if vs is None else np.asarray(vs)
    nu, nv = len(u), len(v) - 1
    g = fn(np.tile(u, nv + 1), np.repeat(v, nu))
    V = [g]
    F = []
    at = lambda i, j: j * nu + i % nu
    i = np.tile(np.arange(nu), nv)
    j = np.repeat(np.arange(nv), nu)
    F.append(np.stack([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], 1))
    r = g.reshape(nv + 1, nu, 3)
    side = np.linalg.norm(np.roll(r, -1, 1) - r, axis=2)
    per = side.sum(1)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=2).mean(1))])
    a = np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(side, 1)], 1) - per[:, None] / 2
    k = np.arange(nu)
    if even:
        a *= (np.polyval(np.polyfit(run, per, 1), run) / per)[:, None]
    uv = np.stack(
        [np.stack([a[j, i], run[j]], 1), np.stack([a[j, i + 1], run[j]], 1), np.stack([a[j + 1, i + 1], run[j + 1]], 1), np.stack([a[j + 1, i], run[j + 1]], 1)], 1
    )
    UV, isle = [uv], [np.zeros(len(uv), int)]
    n = len(g)
    kinds = [np.zeros(len(uv), int)]
    for e, (on, ring) in enumerate(zip(poles, (0, nv))):
        if not on:
            continue
        if on == "flat":
            # A thin end: faces between the upper and the lower points, with no point in the middle.
            q = np.arange(1, nu // 2 - 1)
            f = np.concatenate([[[1, 0, nu - 1, -1]], np.stack([q + 1, q, nu - q, nu - q - 1], 1), [[nu // 2, nu // 2 - 1, nu // 2 + 1, -1]]])
            c = r[ring].mean(0)
            x = unit(r[ring][0] - r[ring][nu // 2])
            y = unit(r[ring][nu // 4] - r[ring][3 * nu // 4])
            L = np.stack([(r[ring] - c) @ x, (r[ring] - c) @ y], 1)
            if e:
                t = f[:, 3] < 0
                f = np.where(t[:, None], f[:, [2, 1, 0, 3]], f[:, ::-1])
            UV.append(L[np.where(f < 0, 0, f)])
            isle.append(np.full(len(f), 1 + e))
            F.append(np.where(f < 0, -1, f + ring * nu))
            kinds.append(np.full(len(f), 1 + e))
            continue
        if on == "tip":
            # A pointed or a hidden end: its faces stay joined to the strip on the map, so that the light tier may drop its points.
            c = r[ring].mean(0)
            V.append(c[None])
            f = np.stack([at(k + 1, ring), at(k, ring), np.full(nu, n), np.full(nu, -1)], 1)
            w = np.linalg.norm(r[ring] - c, axis=1).mean() * (1 if e else -1)
            y = run[ring]
            q = np.stack(
                [
                    np.stack([a[ring, k + 1], np.full(nu, y)], 1),
                    np.stack([a[ring, k], np.full(nu, y)], 1),
                    np.stack([(a[ring, k] + a[ring, k + 1]) / 2, np.full(nu, y + w)], 1),
                    np.zeros((nu, 2)),
                ],
                1,
            )
            if e:
                f, q = f[:, [1, 0, 2, 3]], q[:, [1, 0, 2, 3]]
            UV.append(q)
            isle.append(np.zeros(nu, int))
            F.append(f)
            kinds.append(np.zeros(nu, int))
            n += 1
            continue
        c = r[ring].mean(0)
        other = r[1 if ring == 0 else nv - 1].mean(0)
        c = c + unit(c - other) * sink[e]
        V.append(c[None])
        f = np.stack([at(k + 1, ring), at(k, ring), np.full(nu, n), np.full(nu, -1)], 1)
        if e:
            f = f[:, [1, 0, 2, 3]]
        ax = unit(c - other)
        x = unit(np.cross(ax, [0.31, 0.86, 0.41]))
        y = np.cross(ax, x)
        P = np.concatenate([r[ring], c[None]]) - c
        L = np.stack([P @ x, P @ y], 1)
        idx = np.where(f == n, nu, f - ring * nu)
        idx[:, 3] = 0
        UV.append(L[idx])
        isle.append(np.full(nu, 1 + e))
        F.append(f)
        kinds.append(np.full(nu, 1 + e))
        n += 1
    V, F, UV, isle = np.concatenate(V), np.concatenate(F), np.concatenate(UV), np.concatenate(isle)
    T = tris_of(F)[0]
    vol = np.einsum("ij,ij->i", V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])).sum()
    if vol < 0:
        t = F[:, 3] < 0
        F2 = F[:, [3, 2, 1, 0]].copy()
        U2 = UV[:, [3, 2, 1, 0]].copy()
        F2[t] = F[t][:, [2, 1, 0, 3]]
        U2[t] = UV[t][:, [2, 1, 0, 3]]
        F, UV = F2, U2
    return V, F, UV, np.unique(isle, return_inverse=True)[1], np.concatenate(kinds)


def tris_of(F, V=None):
    """Triangles of a list of quads and triangles, and the corners they use. A quad is cut along its shorter diagonal."""
    q = np.flatnonzero(F[:, 3] >= 0)
    t = np.flatnonzero(F[:, 3] < 0)
    cut = np.zeros(len(q), bool)
    if V is not None:
        cut = np.linalg.norm(V[F[q, 0]] - V[F[q, 2]], axis=1) > np.linalg.norm(V[F[q, 1]] - V[F[q, 3]], axis=1) * 1.0001
    a = np.where(cut[:, None], [0, 1, 3], [0, 1, 2])
    b = np.where(cut[:, None], [1, 2, 3], [0, 2, 3])
    face = np.concatenate([q, q, t])
    cor = np.concatenate([a, b, np.tile([0, 1, 2], (len(t), 1))])
    o = np.argsort(face, kind="stable")
    face, cor = face[o], cor[o]
    return F[face[:, None], cor], face, cor


def unfold(V, F, label, cuts, rounds=40):
    """Flattens each region of 'label'. 'cuts' are more edges to open. Returns the corners in metres and the number of the island of each face."""
    o = upload("low", V, F)
    me = o.data
    n = len(V)
    nf = len(F)
    e = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1)
    key = e[:, 0] * n + e[:, 1]
    face = np.repeat(np.arange(nf), 4)
    s = np.argsort(key, kind="stable")
    k2, f2 = key[s], face[s]
    a, b, k = f2[0::2], f2[1::2], k2[0::2]
    assert (k2[0::2] == k2[1::2]).all() and len(np.unique(k)) == len(k), "closed skin"
    open_ = (label[a] != label[b]) | cuts(a, b, V[k // n], V[k % n])
    seam = set(k[open_].tolist())
    ev = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", ev)
    ev = np.sort(ev.reshape(-1, 2), 1).astype(np.int64)
    me.edges.foreach_set("use_seam", [int(x) in seam for x in ev[:, 0] * n + ev[:, 1]])
    me.uv_layers.new(name="UVMap")
    only(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", fill_holes=True, correct_aspect=False, iterations=rounds, no_flip=True, margin=0)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.empty(len(me.loops) * 2, F4)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 4, 2).astype(float)
    bpy.data.objects.remove(o)
    root = np.arange(nf)
    a, b = a[~open_], b[~open_]
    while True:
        lo = np.minimum(root[a], root[b])
        new = root.copy()
        np.minimum.at(new, a, lo)
        np.minimum.at(new, b, lo)
        new = new[new]
        if (new == root).all():
            break
        root = new
    isle = np.unique(root, return_inverse=True)[1]
    A3 = 0.5 * np.linalg.norm(np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]), axis=1)
    d1, d2 = uv[:, 2] - uv[:, 0], uv[:, 3] - uv[:, 1]
    A2 = 0.5 * np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
    uv *= np.sqrt(np.bincount(isle, A3) / np.maximum(np.bincount(isle, A2), 1e-12))[isle][:, None, None]
    return uv, isle


def pack(L, margin=0.0028):
    """Places all islands in the square, each as large as its area times its density."""
    dens = np.bincount(L.isle, L.dens) / np.bincount(L.isle)
    uv = L.uv * dens[L.isle][:, None, None]
    q = L.F[:, 3] >= 0
    sizes = np.where(q, 4, 3)
    keep = np.ones((len(L.F), 4), bool)
    keep[~q, 3] = False
    uv = uv / 4 + (L.isle[:, None, None] % 13)
    o = upload("pack", L.V, (L.F[keep], sizes), uv=uv[keep])
    only(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(
        udim_source="CLOSEST_UDIM", rotate=True, rotate_method="ANY", scale=True, merge_overlap=False, margin_method="FRACTION", margin=margin, shape_method="CONCAVE"
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    me = o.data
    assert len(me.loops) == keep.sum()
    out = np.empty(len(me.loops) * 2, F4)
    me.uv_layers[0].data.foreach_get("uv", out)
    r = np.zeros((len(L.F), 4, 2))
    r[keep] = out.reshape(-1, 2)
    L.uv = r
    bpy.data.objects.remove(o)
    lo, hi = r[keep].min(0), r[keep].max(0)
    assert lo.min() > -1e-4 and hi.max() < 1.0001, (lo, hi)
    T, f, c = tris_of(L.F)
    t = r[f[:, None], c]
    e1, e2 = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
    lap(f"packed {len(dens)} islands, {np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2 * 100:.0f} % of the square")


def dilate(img, mask, rounds):
    """Carries the colour at the rim of each island outward."""
    img, mask = img.copy(), mask.copy()
    for _ in range(rounds):
        s = np.zeros_like(img)
        n = np.zeros(mask.shape, F4)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            m = np.roll(mask, (dy, dx), (0, 1))
            s += np.roll(img, (dy, dx), (0, 1)) * m[..., None]
            n += m
        new = ~mask & (n > 0)
        img[new] = s[new] / n[new][:, None]
        mask |= new
        if mask.all():
            break
    img[~mask] = img[mask].mean(0)
    return img


def bake(L, highs, reach, size, orm, ao_reach, ao_samples=6):
    """Cycles looks from each point of the light mesh at the dense one of the same group: colour, normal, roughness and shade."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = False
    sc.cycles.use_adaptive_sampling = False
    sc.render.bake.use_selected_to_active = True
    w = bpy.data.worlds.get("w") or bpy.data.worlds.new("w")
    sc.world = w
    w.light_settings.distance = ao_reach

    def shader(name, attribute):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        nt.nodes.clear()
        a = nt.nodes.new("ShaderNodeAttribute")
        a.attribute_name = attribute
        e = nt.nodes.new("ShaderNodeEmission")
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(a.outputs[0], e.inputs[0])
        nt.links.new(e.outputs[0], out.inputs[0])
        return m

    shaders = {"albedo": shader("paint", "Paint"), "rough": shader("gloss", "Rough"), "ao": shader("shade", "Shade")}
    paint = shaders["albedo"]
    objs = {}
    main = next(iter(highs))
    rest = [g for g in highs if g != main]
    highs = {**highs, "*": [x for g in rest for x in highs[g]]}
    for g, items in highs.items():
        # One object for each group: Cycles loads the whole scene again for each object that it looks at.
        n = np.cumsum([0] + [len(x[0]) for x in items])
        T = [np.where(tris_of(x[1])[0] >= 0, tris_of(x[1])[0] + k, 0) if x[1].shape[1] == 4 else x[1] + k for x, k in zip(items, n)]
        o = upload(
            "high_" + g,
            np.concatenate([x[0] for x in items]),
            np.concatenate(T),
            {"Paint": np.concatenate([x[2] for x in items]), "Rough": np.concatenate([x[3] for x in items])},
        )
        o.data.materials.append(paint)
        objs[g] = o
    # The shade is found on the points of the sculpt itself. Only the sculpt may throw shade: the light mesh lies above it in places.
    sc.render.bake.use_selected_to_active = False
    sc.cycles.samples = ao_samples
    shade = {}
    for q in bpy.data.objects:
        q.hide_render = q not in (objs[main], objs["*"])
    for g in (main, "*"):
        me = objs[g].data
        a = me.color_attributes.new("Shade", "FLOAT_COLOR", "POINT")
        me.color_attributes.active_color = a
        only(objs[g])
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        v = np.empty(len(me.vertices) * 4, F4)
        me.color_attributes["Shade"].data.foreach_get("color", v)
        shade[g] = v.reshape(-1, 4)
    for g, k in zip(rest, np.cumsum([0] + [sum(len(x[0]) for x in highs[g]) for g in rest])):
        me = objs[g].data
        me.color_attributes.new("Shade", "FLOAT_COLOR", "POINT").data.foreach_set("color", shade["*"][k : k + len(me.vertices)].ravel())
    sc.render.bake.use_selected_to_active = True
    lap(f"shade of the sculpt: {shade[main][:, 0].mean():.2f} on average")
    lows = {}

    def light(name, f):
        F = L.F[f]
        T, face, cor = tris_of(F, L.V)
        ids = np.unique(T)
        re = np.full(len(L.V), -1)
        re[ids] = np.arange(len(ids))
        uv = L.uv[f][face[:, None], cor]
        o = upload("low_" + name, L.V[ids], re[T], uv=uv.reshape(-1, 2))
        o.data.normals_split_custom_set_from_vertices(to_b(L.N[ids]).tolist())
        m = bpy.data.materials.new("t_" + name)
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        m.node_tree.nodes.active = n
        n.select = True
        o.data.materials.append(m)
        return o, n

    for g in (main, *rest):
        lows[g] = light(g, L.group == g)
    # The faces that can be seen: the root of a tail or a beard goes deep into the body, where no ray needs to meet anything.
    bare = {g: light(g + "_bare", (L.group == g) & ~L.deep) for g in (main, *rest)} if hasattr(L, "deep") else lows
    lap("ready to bake")
    maps, seen = {}, {}
    everything = list(objs.values())
    for name, kind, px, samples in (("albedo", "EMIT", size, 6), ("normal", "NORMAL", size, 6), ("rough", "EMIT", orm, 4), ("ao", "EMIT", orm, 4)):
        img = bpy.data.images.new(name, px, px, alpha=True, float_buffer=True, is_data=True)
        img.generated_color = (0, 0, 0, 0)
        total = np.zeros((px, px, 4), F4)
        sc.cycles.samples = samples
        missed = 0
        for o in everything:
            o.data.materials[0] = shaders.get(name, paint)
        for g in (main, *rest):
            o, n = lows[g]
            n.image = img
            o2, n2 = bare[g]
            n2.image = img
            for q, _ in (*lows.values(), *bare.values()):
                q.hide_render = q is not o and q is not o2
            for h, q in objs.items():
                q.hide_render = h != g
            if name in ("albedo", "rough"):
                # The places of this mesh on the map that can be seen: a plain bake of it, without the sculpt.
                sc.render.bake.use_selected_to_active = False
                sc.cycles.samples = 1
                only(o2)
                bpy.ops.object.bake(type="EMIT", margin=0, use_clear=True)
                a = np.empty(px * px * 4, F4)
                img.pixels.foreach_get(a)
                whole = a[3::4].reshape(px, px) > 0.5
                sc.render.bake.use_selected_to_active = True
                sc.cycles.samples = samples
            only(o, objs[g])
            bpy.ops.object.bake(type=kind, cage_extrusion=reach[g], max_ray_distance=reach[g] + max(reach[g] * 1.4, 0.0025), margin=0, use_clear=True)
            a = np.empty(px * px * 4, F4)
            img.pixels.foreach_get(a)
            a = a.reshape(px, px, 4)
            m = a[..., 3] > 0.5
            # A ray that meets nothing leaves black, and the normal pass fills the whole picture. Only colour and roughness, which are never quite black, tell where the sculpt was met.
            if name in ("albedo", "rough"):
                m = m & (a[..., :3].max(-1) >= 0.0012)
                seen[g, px] = m
                holes = whole & ~m
                missed += holes.sum()
                holes.any() and print(f"   {g}: {holes.sum()} places met nothing")
            else:
                m = seen[g, px]
            total[m] = a[m]
            total[m, 3] = 1
        m = total[..., 3] > 0.5
        maps[name] = dilate(total[..., :3], m, max(6, px // 160))
        bpy.data.images.remove(img)
        lap(f"baked {name}: {m.mean() * 100:.0f} %" + (f", {missed / m.sum() * 100:.3f} % met nothing" if name in ("albedo", "rough") else ""))
        # A small gap takes the colour round it, but a wide one would show.
        assert missed < 0.003 * m.sum(), "the bake misses the sculpt in too many places: begin the rays farther out (reach)"
    return maps


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def store(maps, out, kind):
    """Writes the pixels, the first row on top, for the script that makes the images."""
    for k, a in maps.items():
        a = srgb(a) if k == "albedo" else np.clip(a, 0, 1)
        a = a if k in ("albedo", "normal") else a[..., :1]
        np.round(a[::-1] * 255).astype(np.uint8).tofile(f"{out}/{kind}_{k}_{a.shape[0]}.raw")


def rig(L, kind, names, bones, out):
    """bones: name -> (parent, head, tail). Writes the two skinned meshes with their skeleton."""
    order = list(bones)
    a = bpy.data.armatures.new(kind + "_rig")
    r = bpy.data.objects.new(kind + "_rig", a)
    bpy.context.scene.collection.objects.link(r)
    only(r)
    bpy.ops.object.mode_set(mode="EDIT")
    for b, (parent, head, tail) in bones.items():
        e = a.edit_bones.new(b)
        e.head, e.tail = to_b(np.array([head, tail], float))
        e.roll = 0
        if parent:
            e.parent = a.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    objs = [r]
    W = L.W.copy()
    W[W < 0.015] = 0
    W[W < np.sort(W, 1)[:, -4:-3]] = 0
    W /= W.sum(1, keepdims=True)
    for m, name in enumerate(names):
        f = L.mesh == m
        T, face, cor = tris_of(L.F[f], L.V)
        ids = np.unique(T)
        re = np.full(len(L.V), -1)
        re[ids] = np.arange(len(ids))
        uv = L.uv[f][face[:, None], cor]
        o = upload(name, L.V[ids], re[T], uv=uv.reshape(-1, 2))
        o.data.normals_split_custom_set_from_vertices(to_b(L.N[ids]).tolist())
        mat = bpy.data.materials.new(name)
        mat.use_backface_culling = True
        o.data.materials.append(mat)
        for k, b in enumerate(order):
            g = o.vertex_groups.new(name=b)
            for i in np.flatnonzero(W[ids, k] > 0):
                g.add([int(i)], float(W[ids[i], k]), "REPLACE")
        o.parent = r
        o.modifiers.new("Armature", "ARMATURE").object = r
        objs.append(o)
        lap(f"{name}: {len(T)} triangles, {len(ids)} points")
    only(*objs)
    bpy.ops.export_scene.gltf(
        filepath=f"{out}/{kind}.glb",
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_animations=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_all_influences=False,
    )
    lap("exported")


def smooth_normals(L):
    """The normal of each point, weighted by the angle of each face there."""
    T = tris_of(L.F, L.V)[0]
    N = np.zeros_like(L.V)
    for k in range(3):
        a, b, c = L.V[T[:, k]], L.V[T[:, (k + 1) % 3]], L.V[T[:, (k + 2) % 3]]
        u, v = unit(b - a), unit(c - a)
        w = np.arccos(np.clip((u * v).sum(1), -1, 1))[:, None] * unit(np.cross(u, v))
        np.add.at(N, T[:, k], w)
    L.N = unit(N)


# ---- the light skin: rings round the body, branches for the legs, loops round the eyes. All faces have four corners and both halves are mirror images. ----
def ray_rings(f, C, T, side, n, reach, half=True, steps=70):
    """Where rays from each centre 'C', square to 'T', leave the body 'f'. Gives rings of 'n' points, evenly spaced along the skin. Turn 0 is up (or forward, for a leg), a quarter turn is 'side'."""
    m = 240
    th = np.arange(m) / m * 2 * math.pi
    A = unit(side - T * (T @ side)[:, None])
    U = np.cross(T, A)
    k = len(C)
    way = np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * A[:, None]
    r = np.linspace(0, 1, steps + 1)[1:]
    reach = np.broadcast_to(reach, k)
    P = C[:, None, None] + way[:, :, None] * (r[None, None, :, None] * reach[:, None, None, None])
    d = f(P.reshape(-1, 3)).reshape(k, m, steps)
    out = d > 0
    first = np.where(out.any(2), out.argmax(2), steps - 1)
    lo, hi = first / steps * reach[:, None], (first + 1) / steps * reach[:, None]
    for _ in range(12):
        mid = (lo + hi) / 2
        x = f((C[:, None] + way * mid[..., None]).reshape(-1, 3)).reshape(k, m) > 0
        hi = np.where(x, mid, hi)
        lo = np.where(x, lo, mid)
    R = C[:, None] + way * lo[..., None]
    rings = np.empty((k, n, 3))
    for j in range(k):
        q = np.concatenate([R[j], R[j, :1]])
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        # The rows begin at the middle line above and meet the middle line below, so each half is spaced on its own.
        g = np.concatenate([np.linspace(0, s[m // 2], n // 2 + 1)[:-1], np.linspace(s[m // 2], s[-1], n // 2 + 1)[:-1]]) if half else np.linspace(0, s[-1], n + 1)[:-1]
        rings[j] = np.stack([np.interp(g, s, q[:, a]) for a in range(3)], 1)
    return rings


class Cage:
    def __init__(self, rings):
        k, n = rings.shape[:2]
        self.n, self.k = n, k
        self.V = rings.reshape(-1, 3).copy()
        i, j = np.meshgrid(np.arange(n), np.arange(k - 1))
        i, j = i.ravel(), j.ravel()
        at = lambda a, b: b * n + a % n
        self.F = np.stack([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], 1)
        self.M = np.concatenate([b * n + (n - np.arange(n)) % n for b in range(k)])
        self.pin = np.zeros(len(self.V))
        self.tag = np.zeros(len(self.V), int)
        self.ring = np.zeros(len(self.V), int)
        self.close(np.arange(n), None)
        self.close((k - 1) * n + np.arange(n), None)

    def faces(self, F, loop):
        """Adds faces, turned so that they agree with their neighbours along 'loop'."""
        a, b = loop[0], loop[1]
        G = self.F
        there = any(((G[:, k] == a) & (G[:, (k + 1) % 4] == b)).any() for k in range(4))
        mine = any(((F[:, k] == a) & (F[:, (k + 1) % 4] == b)).any() for k in range(4))
        return F[:, ::-1] if there == mine else F

    def points(self, P, pin=0.0, tag=0, ring=0):
        a = len(self.V)
        self.ring = np.concatenate([self.ring, np.full(len(P), ring)])
        self.V = np.concatenate([self.V, P])
        self.pin = np.concatenate([self.pin, np.full(len(P), pin)])
        self.tag = np.concatenate([self.tag, np.full(len(P), tag)])
        return np.arange(a, a + len(P))

    def fill(self, R):
        """The points and faces that close a ring: two columns with a line of points between them."""
        n = len(R)
        h = n // 2
        k = np.arange(1, h)
        mid = (self.V[R[k]] + self.V[R[n - k]]) / 2
        a = len(self.V)
        m = lambda q: a + q - 1
        q = np.arange(1, h - 1)
        return mid, np.concatenate(
            [
                [[R[0], R[1], m(1), R[n - 1]]],
                np.stack([R[q], R[q + 1], m(q + 1), m(q)], 1),
                np.stack([R[n - q], m(q), m(q + 1), R[n - q - 1]], 1),
                [[R[h - 1], R[h], R[h + 1], m(h - 1)]],
            ]
        )

    def close(self, R, pin):
        mid, F = self.fill(R)
        ids = self.points(mid, pin or 0)
        self.M = np.concatenate([self.M, ids])
        self.F = np.concatenate([self.F, self.faces(F, R)])

    def hole(self, centre, di, dj, shift=(0, 0)):
        """Opens the block of di x dj faces that lies nearest to a place on the left side. Gives its rim in order."""
        n, k = self.n, self.k
        G = self.V[: n * k].reshape(k, n, 3)
        best = None
        for j in range(0, k - dj):
            for i in range(1, n // 2 - di):
                c = G[j : j + dj + 1, i : i + di + 1].mean((0, 1))
                d = np.linalg.norm(c - centre)
                if best is None or d < best[0]:
                    best = (d, i, j)
        _, i, j = best
        i += shift[0]
        j += shift[1]
        at = lambda a, b: b * n + a
        rim = (
            [at(i + a, j) for a in range(di)]
            + [at(i + di, j + b) for b in range(dj)]
            + [at(i + di - a, j + dj) for a in range(di)]
            + [at(i, j + dj - b) for b in range(dj)]
        )
        gone = {frozenset((at(i + a, j + b), at(i + a, j + b + 1), at(i + a + 1, j + b + 1), at(i + a + 1, j + b))) for a in range(di) for b in range(dj)}
        both = gone | {frozenset(int(self.M[x]) for x in g) for g in gone}
        self.F = self.F[[frozenset(map(int, q)) not in both for q in self.F]]
        return np.array(rim)

    def grow(self, rim, rings, pins, tag, cap=True):
        """Joins rings to a rim, on both sides of the body."""
        old = rim
        n = len(rim)
        start = len(self.V)
        first = len(self.F)
        for j, (ring, pin) in enumerate(zip(rings, pins)):
            A = self.V[old]
            best = min(((np.linalg.norm(A - r[(np.arange(n) + s) % n], axis=1) ** 2).sum(), s, z) for z, r in enumerate((ring, ring[::-1])) for s in range(n))
            r = (ring, ring[::-1])[best[2]][(np.arange(n) + best[1]) % n]
            ids = self.points(r, pin, tag, j + 1)
            F = self.faces(np.stack([old, ids, np.roll(ids, -1), np.roll(old, -1)], 1), old)
            self.F = np.concatenate([self.F, F])
            old = ids
        if cap:
            mid, F = self.fill(old)
            self.points(mid, 1.0, tag, len(rings) + 1)
            self.F = np.concatenate([self.F, self.faces(F, old)])
        k = len(self.V) - start
        mine = self.F[first:]
        to = np.concatenate([self.M, np.arange(k) + start + k])
        self.V = np.concatenate([self.V, self.V[start:] * [-1, 1, 1]])
        self.pin = np.concatenate([self.pin, self.pin[start:]])
        self.tag = np.concatenate([self.tag, -self.tag[start:]])
        self.ring = np.concatenate([self.ring, self.ring[start:]])
        self.F = np.concatenate([self.F, to[mine][:, ::-1]])
        self.M = np.concatenate([to, np.arange(k) + start])
        return np.arange(start, start + k)

    def eye(self, f, smooth, E, R, X, A, block, tag, lid=1.155, outer=((0.85, 1.25, 0.35), (0.42, 1.19, 0.8))):
        """Loops round an eye. The rim of the lids is found on the sculpt; behind it the skin closes inside the eyeball. X: the way the eye looks, A: along the slit."""
        X = unit(np.asarray(X, float))
        A = unit(A - X * (A @ X))
        B = np.cross(X, A)
        rim = self.hole(E + X * R, *block)
        n = len(rim)
        th = np.arange(n) / n * 2 * math.pi
        al = np.linspace(0.05, 1.9, 200)
        way = np.cos(al)[None, :, None] * X + np.sin(al)[None, :, None] * (np.cos(th)[:, None, None] * A + np.sin(th)[:, None, None] * B)
        d = np.min([f((E + way * R * k).reshape(-1, 3)).reshape(n, -1) for k in (1.05, 1.10)], 0)
        a = al[np.argmax(d < 0, 1)]
        a = (np.roll(a, 1) + 2 * a + np.roll(a, -1)) / 4
        ring = lambda a, r: E + (np.cos(a)[:, None] * X + np.sin(a)[:, None] * (np.cos(th)[:, None] * A + np.sin(th)[:, None] * B)) * (R * np.broadcast_to(r, n))[:, None]
        lap(f"eye: the lids open to {a.min():.2f}..{a.max():.2f} rad")
        self.grow(rim, [project(smooth, ring(a + p, q), 4) for p, q, _ in outer] + [ring(a + 0.10, lid), ring(a + 0.02, 0.91)], [w for _, _, w in outer] + [1.0] * 2, tag)

    def tidy(self):
        """Drops the points that no face uses."""
        ids = np.unique(self.F)
        re = np.full(len(self.V), -1)
        re[ids] = np.arange(len(ids))
        self.V, self.pin, self.tag, self.ring, self.M, self.F = self.V[ids], self.pin[ids], self.tag[ids], self.ring[ids], re[self.M[ids]], re[self.F]
        e = np.sort(np.stack([self.F, np.roll(self.F, -1, 1)], -1).reshape(-1, 2), 1)
        assert (np.unique(e[:, 0] * len(ids) + e[:, 1], return_counts=True)[1] == 2).all(), "open skin"

    def settle(self, f, rounds, amount=0.5, most=0.02):
        """Slides the points over the sculpt until they lie evenly. 'amount' may differ from point to point."""
        E = edges_of(self.F, len(self.V))
        w = (amount * (1 - self.pin))[:, None]
        free = self.pin < 1
        for _ in range(rounds):
            N = normals(self.V, self.F)
            X = relax(self.V, E, 1.0, 1) - self.V
            X -= N * (X * N).sum(1)[:, None] * 0.85
            self.V = self.V + X * w
            self.V[free] = project(f, self.V[free], 1, most)
            self.V = (self.V + self.V[self.M] * [-1, 1, 1]) / 2
        self.V[free] = project(f, self.V[free], 3, most)
        self.V = (self.V + self.V[self.M] * [-1, 1, 1]) / 2
        return E


def along(points, steps):
    """Places on a curve. 'steps': the wanted distance between rings at each point of the curve. Gives the centres and the smoothed direction."""
    P = np.asarray(points, float)
    C, s, q = spline(P, 600)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    dens = 1 / np.interp(far, np.interp(s, q, far), steps)
    run = np.concatenate([[0], np.cumsum((dens[1:] + dens[:-1]) / 2 * np.diff(far))])
    n = int(round(run[-1]))
    g = np.interp(np.linspace(0, run[-1], n + 1), run, far)
    return np.stack([np.interp(g, far, C[:, k]) for k in range(3)], 1), g


def flaws(V, Q, P, F, seen=6000):
    """How far the light mesh strays from the dense one: the greatest distances of dense points from it, and its faces that look the wrong way."""
    N = normals(V, Q)
    T = tris_of(F, P)[0]
    low = BVHTree.FromPolygons(P.tolist(), T.tolist())
    pick = np.random.default_rng(1).permutation(len(V))[:seen]
    gap = np.array([low.find_nearest(V[i])[3] for i in pick])
    o = np.argsort(-gap)
    high = KDTree(len(V))
    [high.insert(p, i) for i, p in enumerate(V)]
    high.balance()
    n = unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]))
    near = np.array([high.find(c)[1] for c in P[T].mean(1)])
    bad = np.flatnonzero((n * N[near]).sum(1) < 0.25)
    lap(
        f"light skin: {len(F)} quads; the sculpt lies at most {gap.max() * 1000:.1f} mm away (one in a hundred: {np.quantile(gap, .99) * 1000:.1f}); {len(bad)} triangles turned"
    )
    print("   far", [(np.round(V[pick[i]], 3).tolist(), round(gap[i] * 1000, 1)) for i in o[:200:40]], "turned", np.round(P[T[bad[:8]]].mean(1), 3).tolist())
    return gap.max(), len(bad)


# ---- feathers ----
def plumage(V, N, fl, base, long, wide, seed=5):
    """Small feathers that lie over each other like tiles. 'base': spacing, 'long', 'wide': size of a feather at each point. Gives, for each point, the feather that is seen there:
    its number, how far along it (0 root, 1 tip), how far across (-1..1), the height, and the place of its root."""
    rng = np.random.default_rng(seed)
    order = rng.permutation(len(V))
    kept = []
    cell = {}
    big = float(np.max(base))
    grid = np.floor(V / big).astype(int)
    for i in order[: min(len(order), 260000)]:
        g = tuple(grid[i])
        p = V[i]
        r = base[i]
        ok = True
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for c in (-1, 0, 1):
                    for j in cell.get((g[0] + a, g[1] + b, g[2] + c), ()):
                        q = V[j]
                        dx, dy, dz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
                        if dx * dx + dy * dy + dz * dz < r * r:
                            ok = False
                            break
                    if not ok:
                        break
                if not ok:
                    break
            if not ok:
                break
        if ok:
            kept.append(i)
            cell.setdefault(g, []).append(i)
    S = np.array(kept)
    lap(f"{len(S)} small feathers")
    n = len(V)
    best = np.full(n, -1.0)
    who = np.zeros(n, int)
    across = np.zeros(n)
    # Each feather paints the points that it covers. The one whose tip is nearest lies on top.
    big = float(np.max(long)) * 0.75
    gv = np.floor(V / big).astype(np.int64)
    key = (gv[:, 0] + 512) * 1048576 + (gv[:, 1] + 512) * 1024 + gv[:, 2] + 512
    o = np.argsort(key, kind="stable")
    ks = key[o]
    uk, at = np.unique(ks, return_index=True)
    at = np.append(at, n)
    where = {int(k): (at[i], at[i + 1]) for i, k in enumerate(uk)}
    for s, i in enumerate(S):
        L, wd = long[i], wide[i]
        f = fl[i]
        m = V[i] + f * L * 0.5
        g = np.floor((m - L * 0.62) / big).astype(int)
        h = np.floor((m + L * 0.62) / big).astype(int)
        ids = []
        for a in range(g[0], h[0] + 1):
            for b in range(g[1], h[1] + 1):
                for c in range(g[2], h[2] + 1):
                    r = where.get((a + 512) * 1048576 + (b + 512) * 1024 + c + 512)
                    if r:
                        ids.append(o[r[0] : r[1]])
        if not ids:
            continue
        ids = np.concatenate(ids)
        d = V[ids] - V[i]
        a = (d @ f) / L
        near = (a > 0) & (a < 1) & (N[ids] @ N[i] > 0.2)
        ids, d, a = ids[near], d[near], a[near]
        side = np.cross(N[i], f)
        w = np.minimum(1, 0.35 + 1.5 * a) * np.sqrt(np.maximum(1 - np.maximum((a - 0.55) / 0.45, 0) ** 2.2, 0))
        c = (d @ side) / (wd * np.maximum(w, 1e-3))
        hit = (np.abs(c) < 1) & (a > best[ids])
        j = ids[hit]
        best[j] = a[hit]
        who[j] = s + 1
        across[j] = c[hit]
    a = np.maximum(best, 0)
    return who, a, across, a * (1 - 0.35 * across**2) - 0.12, np.where((who > 0)[:, None], V[S[who - 1]], V)


def rng_of(who, seed=0):
    return (np.sin(who * 127.1 + seed * 311.7) * 43758.5453) % 1


def sheet(X, feathers):
    """Large feathers on a surface that is seen from one side. X: places on the drawing. feathers, from the lowest to the topmost: (root, tip, half width, shape, height)."""
    n = len(X)
    who = np.zeros(n, int)
    a_, c_, h_ = np.zeros(n), np.zeros(n), np.zeros(n)
    rim = np.ones(n)
    for k, (root, tip, wide, kind, lift) in enumerate(feathers):
        root, tip = np.asarray(root, float), np.asarray(tip, float)
        d = tip - root
        L = np.linalg.norm(d)
        d = d / L
        q = X - root
        a = q @ d / L
        c = (q @ np.array([-d[1], d[0]])) / wide
        if kind == "flight":
            w = np.minimum(1, 0.7 + a) * np.sqrt(np.maximum(1 - np.maximum((a - 0.80) / 0.20, 0) ** 2, 0))
        elif kind == "sickle":
            w = np.minimum(1, 0.6 + 2 * a) * np.maximum(1 - np.maximum((a - 0.35) / 0.65, 0) ** 1.6, 0) ** 0.8
        else:
            w = np.minimum(1, 0.55 + a) * np.sqrt(np.maximum(1 - np.maximum((a - 0.62) / 0.38, 0) ** 2.3, 0))
        x = c / np.maximum(w, 1e-3)
        m = (a > 0) & (a < 1) & (np.abs(x) < 1)
        who[m] = k + 1
        a_[m], c_[m] = a[m], x[m]
        h_[m] = lift * (1 + 0.35 * a[m]) - lift * 0.5 * np.abs(x[m]) ** 3
        rim[m] = np.minimum((1 - np.abs(x[m])) * wide * w[m], (1 - a[m]) * L)
        near = (np.abs(x) >= 1) & (np.abs(c) < w + 0.35) & (a > 0) & (a < 1.05)
        rim[near] = np.minimum(rim[near], (np.abs(c[near]) - w[near]) * wide * 0.8)  # shade beside its edge
    return who, a_, c_, h_, rim


def vanes(a, c, L, wide, who):
    """The shaft and the fine barbs of a feather, as a height from -1 to 1 and the ridge of the shaft."""
    barb = noise(np.stack([(a * L + np.abs(c) * wide * 0.9) / 0.00055, who * 7.3, np.sign(c) * 3.1 + 9], 1)) - 0.5
    split = noise(np.stack([(a * L + np.abs(c) * wide * 0.9) / 0.006, who * 3.7 + 11, np.sign(c) * 2 + 5], 1))
    return barb * 2, np.exp(-((c / 0.07) ** 2)) * (1 - 0.6 * a), split


def rows(n, r0, r1, t0, t1, w0, w1, kind, lift, bow=0.0):
    """A row of feathers between a first and a last one."""
    out = []
    for i in range(n):
        t = i / max(n - 1, 1)
        m = lambda a, b: np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
        out.append((m(r0, r1), m(t0, t1) + np.array([bow * math.sin(math.pi * t), 0]), w0 + (w1 - w0) * t, kind, lift))
    return out


class Wing:
    """One closed shell for a folded wing. Stations: z, upper edge (x, y), lower edge (x, y), thickness, distance from the body. It is laid over the body, whatever shape that has."""

    def __init__(self, body, stations, bulge, samples=(41, 161)):
        S = np.asarray(stations, float)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff((S[:, [1, 0, 2]] + S[:, [3, 0, 4]]) / 2, axis=0), axis=1))])
        v = s / s[-1]
        self.long = s[-1]
        nb, na = samples
        g = np.linspace(0, 1, na)
        q = [pchip(v, S[:, k])(g) for k in range(S.shape[1])]
        a = np.linspace(-1, 1, nb)
        U = np.stack([q[1], q[2], q[0]], 1)
        L = np.stack([q[3], q[4], q[0]], 1)
        mid = (U + L)[:, None] / 2 + (U - L)[:, None] / 2 * a[None, :, None]
        self.th, room = q[5], q[6]
        T = unit(np.gradient((U + L) / 2, axis=0))
        C = unit(U - L)
        O = unit(np.cross(C, T))
        O *= np.sign(O[:, :1])
        mid = mid + O[:, None] * (pchip(v, bulge)(g)[:, None] * (1 - a[None] ** 2))[..., None]
        for _ in range(6):
            P = mid.reshape(-1, 3)
            d = body(P).reshape(na, nb)
            need = (room[:, None] + self.th[:, None] / 2 - d) * np.where(room[:, None] > 0, 1, 0)
            push = np.maximum(need, 0)
            mid = mid + O[:, None] * push[..., None]
            for _ in range(3):
                m = mid.copy()
                m[1:-1] = (mid[:-2] + 2 * mid[1:-1] + mid[2:]) / 4
                m[:, 1:-1] = (m[:, :-2] + 2 * m[:, 1:-1] + m[:, 2:]) / 4
                mid = np.where((room > 0)[:, None, None], m, mid)
        self.mid = mid
        du, dv = np.gradient(mid, axis=1), np.gradient(mid, axis=0)
        n = unit(np.cross(du, dv))
        self.n = n * np.sign((n * O[:, None]).sum(2).mean())
        self.na, self.nb = na, nb

    def at(self, X, a, v):
        i, j = np.clip(v, 0, 1) * (self.na - 1), (np.clip(a, -1, 1) + 1) / 2 * (self.nb - 1)
        i0, j0 = np.minimum(i.astype(int), self.na - 2), np.minimum(j.astype(int), self.nb - 2)
        s, t = (i - i0)[:, None], (j - j0)[:, None]
        return (X[i0, j0] * (1 - s) + X[i0 + 1, j0] * s) * (1 - t) + (X[i0, j0 + 1] * (1 - s) + X[i0 + 1, j0 + 1] * s) * t

    def __call__(self, side):
        def f(u, v):
            th = u * 2 * math.pi
            a, b = np.cos(th), np.sin(th)
            t = np.interp(v, np.linspace(0, 1, self.na), self.th) / 2 * np.sign(b) * np.abs(b) ** 0.75
            return (self.at(self.mid, a, v) + unit(self.at(self.n, a, v)) * t[:, None]) * [side, 1, 1]

        return f


def solid(L, highs, group, fn, low, high, colour, W, dens, poles=(True, True), sink=(0.0, 0.0), mesh=1, us=None, vs=None, even=False):
    """One solid from rings: a light one for the model, and a dense one with detail and colours for the bake."""
    V, F, uv, isle, kind = loft(fn, *low, us=us, vs=vs, poles=poles, sink=sink, even=even)
    d = np.broadcast_to(np.asarray(dens, float), 3)[kind]
    L.add(V, F, isle, uv, d, W(V) if callable(W) else np.tile(W, (len(V), 1)), mesh, group)
    nu, nv = high
    V, F, _, _, _ = loft(fn, nu, nv, poles=poles, sink=sink)
    T = tris_of(F)[0]
    N = normals(V, T)
    u = np.concatenate([np.tile(np.arange(nu) / nu, nv + 1), np.zeros(len(V) - nu * (nv + 1))])
    v = np.concatenate([np.repeat(np.linspace(0, 1, nv + 1), nu), [0, 1][: len(V) - nu * (nv + 1)]])
    c, r, h = colour(V, N, u, v)
    highs.setdefault(group, []).append((V + N * np.broadcast_to(h, len(V))[:, None], T, np.clip(c, 0.003, 1), np.broadcast_to(r, len(V))))


def path(P, r, side=(1, 0, 0), flat=1.0, n=2.0):
    """A solid along a curve. r: (half width, half height above, below) at each point."""
    t = Tube([[*p, *np.broadcast_to(x, 3)] if np.ndim(x) else [*p, x] for p, x in zip(P, r)], side=side, M=90, n=n)
    M = len(t.C) - 1
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(t.C, axis=0), axis=1))])
    far /= far[-1]

    def f(u, v):
        i = np.interp(v, far, np.arange(M + 1))
        at = lambda X: np.stack([np.interp(i, np.arange(M + 1), X[:, k]) for k in range(X.shape[1])], 1)
        th = u * 2 * math.pi
        R = at(t.R)
        co, si = np.cos(th), np.sin(th)
        e = 2 / n
        return (
            at(t.C)
            + at(t.A) * (np.sign(co) * np.abs(co) ** e * R[:, 0])[:, None]
            + at(t.U) * (np.sign(si) * np.abs(si) ** e * np.where(si > 0, R[:, 1], R[:, 2]) * flat)[:, None]
        )

    f.long = t.long
    return f


def goat_skin(parts, f):
    """The light skin of the goat."""
    whole = [q for q in parts if not q.cut or q.tag == "trunk"]
    smooth = lambda P: field(whole, P, goat_extra)  # without the grooves and the openings of the eyes, which the bake shows
    trunk = [q for q in whole if q.tag not in ("beard", "tail") and not (q.tag[:3] == "leg" and (isinstance(q.shape, Tube) or q.shape.c[1] < 0.44))]
    body = lambda P: field(trunk, P, goat_extra)
    C, g = along(
        [
            [0, 0.722, -0.374],
            [0, 0.700, -0.335],
            [0, 0.665, -0.270],
            [0, 0.632, -0.170],
            [0, 0.620, -0.02],
            [0, 0.650, 0.160],
            [0, 0.725, 0.305],
            [0, 0.815, 0.400],
            [0, 0.885, 0.462],
            [0, 0.922, 0.530],
            [0, 0.890, 0.610],
            [0, 0.845, 0.690],
            [0, 0.824, 0.7245],
        ],
        [0.022, 0.028, 0.032, 0.034, 0.034, 0.032, 0.023, 0.0160, 0.0140, 0.0098, 0.0092, 0.0098, 0.0075],
    )
    T = np.gradient(C, axis=0)
    T[:, 0] = 0
    T = unit(T)
    bend = ramp(g, 0.55, 0.75)[:, None]
    for i in range(70):
        X = unit(np.concatenate([T[:1], T[:-2] + 2 * T[1:-1] + T[2:], T[-1:]]))
        T = X if i < 8 else unit(mix(T, X, bend))
    c = Cage(ray_rings(body, C, T, np.array([1.0, 0, 0]), 44, 0.34))
    c.pin[: 3 * c.n] = np.repeat([0.4, 0.1, 0.0], c.n)
    c.pin[c.k * c.n : c.k * c.n + c.n // 2 - 1] = 0.4
    lap(f"{c.k} rings round the body")
    # Legs: rings of sixteen, closer together at the joints.
    for t, J, at, Y in (
        (
            "leg_FL",
            [
                [0.082, 0.47, 0.214],
                [0.087, 0.395, 0.221],
                [0.088, 0.318, 0.236],
                [0.088, 0.262, 0.2475],
                [0.0875, 0.222, 0.248],
                [0.087, 0.165, 0.2445],
                [0.0865, 0.115, 0.243],
                [0.0865, 0.086, 0.2455],
                [0.087, 0.058, 0.2545],
                [0.0875, 0.030, 0.262],
            ],
            (0.105, 0.455, 0.205),
            (0.405, 0.372, 0.342, 0.316, 0.294, 0.275, 0.257, 0.239, 0.218, 0.190, 0.160, 0.134, 0.116, 0.102, 0.089, 0.075, 0.060, 0.045, 0.033),
        ),
        (
            "leg_BL",
            [
                [0.092, 0.475, -0.258],
                [0.095, 0.400, -0.290],
                [0.090, 0.335, -0.345],
                [0.0875, 0.285, -0.370],
                [0.0865, 0.240, -0.374],
                [0.0865, 0.175, -0.366],
                [0.0865, 0.118, -0.354],
                [0.0865, 0.086, -0.350],
                [0.087, 0.058, -0.345],
                [0.0875, 0.030, -0.341],
            ],
            (0.110, 0.455, -0.275),
            (0.420, 0.392, 0.366, 0.344, 0.324, 0.305, 0.287, 0.269, 0.248, 0.218, 0.182, 0.150, 0.124, 0.106, 0.091, 0.076, 0.060, 0.045, 0.033),
        ),
    ):
        J = np.array(J)[::-1]
        Y = np.array(Y)
        q = np.stack([pchip(J[:, 1], J[:, 0])(Y), Y, pchip(J[:, 1], J[:, 2])(Y)], 1)
        d = unit(np.gradient(q, axis=0))
        d = unit(d + np.array([0, -1.2, 0]))
        own = [p for p in whole if p.tag == t]
        rim = c.hole(np.array(at), 4, 4)
        c.grow(rim, ray_rings(lambda P: field(own, P), q, d, np.array([1.0, 0, 0]), 16, 0.12, half=False), [0.0] * (len(Y) - 1) + [1.0], 1 if t == "leg_FL" else 2)
    # Eyes: the rim of the lids, found on the sculpt, with a pocket behind the eyeball.
    X = HR @ np.array([math.cos(0.22), 0.03, math.sin(0.22)])
    c.eye(f, smooth, hw(EYE_C), EYE_R, X, HR @ rot(TILT) @ np.array([0, 0, 1.0]), (4, 4), 3)
    c.tidy()
    near = (1 - ramp(np.linalg.norm(c.V - POLL, axis=1), 0.10, 0.32)) * ramp(hl(c.V)[:, 1], -0.115, -0.075)
    c.settle(lambda P: field([q for q in whole if q.tag not in ("beard", "tail")], P, goat_extra), 30, 0.5 * (1 - 0.8 * near))
    return c


# ---- the light goat, its hard parts and its bones ----
GOAT_BONES = {
    "root": (None, (0, 0, 0), (0, 0.20, 0)),
    "spine": ("root", (0, 0.650, -0.290), (0, 0.630, -0.080)),
    "chest": ("spine", (0, 0.617, -0.060), (0, 0.690, 0.260)),
    "neck": ("chest", (0, 0.7100, 0.3650), (0, 0.922, 0.5007)),
    "head": ("neck", (0, 0.922, 0.5007), (0, 0.860, 0.700)),
    "tail": ("spine", (0, 0.748, -0.378), (0, 0.860, -0.448)),
    "ear_L": ("head", (0.0530, 0.9445, 0.5130), (0.110, 0.775, 0.527)),
    "ear_R": ("head", (-0.0530, 0.9445, 0.5130), (-0.110, 0.775, 0.527)),
}
# Each joint lies at the side to which it folds: the knee and the fetlock behind, the hock in front. So the skin there does not fold into itself.
FORE, HIND = [(0.055, 0.640, 0.215), (0.088, 0.260, 0.2270), (0.0865, 0.1015, 0.2385)], [(0.040, 0.650, -0.290), (0.0875, 0.289, -0.3340), (0.0865, 0.1045, -0.3728)]
for s, n in ((1, "L"), (-1, "R")):
    for f, J, up in (("F", FORE, "chest"), ("B", HIND, "spine")):
        P = [(s * x, y, z) for x, y, z in J] + [(s * 0.0872, 0.012, 0.285 if f == "F" else -0.320)]
        for i, part in enumerate(("upper", "lower", "hoof")):
            GOAT_BONES[f"leg_{f}{n}_{part}"] = (f'leg_{f}{n}_{("", "upper", "lower")[i]}' if i else up, P[i], P[i + 1])
GB = list(GOAT_BONES)
WR = 40


def goat_weights(parts, V, E):
    tags = sorted({q.tag for q in parts})
    D = tag_fields(parts, V, tags)
    W = np.zeros((len(V), len(GB)))
    y, z = V[:, 1], V[:, 2]
    near = {t: np.exp(-np.maximum(D[t], -0.004) / (0.008 if t in ("head", "lid", "beard") else 0.030 if t[:3] == "leg" or t == "trunk" else 0.014)) for t in tags}
    tot = np.sum(list(near.values()), 0)

    def give(b, x):
        W[:, GB.index(b)] += x

    a = (V - NECK0) @ NAX / NLEN
    c = ramp(z, -0.24, 0.10)
    for t in tags:
        x = near[t] / tot
        if t in ("neck", "trunk"):
            n = ramp(a, -0.45, 0.29) if t == "neck" else ramp(a, -0.25, 0.32)
            give("neck", x * n)
            give("chest", x * (1 - n) * c)
            give("spine", x * (1 - n) * (1 - c))
        elif t in ("head", "lid", "beard"):
            give("head", x)
        elif t == "tail":
            k = ramp(y, 0.742, 0.795)
            give("tail", x * k)
            give("spine", x * (1 - k))
        else:
            J = FORE if t[4] == "F" else HIND
            u = ramp(y, J[0][1] + 0.01, J[0][1] - 0.19)
            l = ramp(y, J[1][1] + 0.040, J[1][1] - 0.040)
            h = ramp(y, J[2][1] + (0.028 if t[4] == "F" else 0.010), J[2][1] - 0.036)
            give(t + "_upper", x * u * (1 - l))
            give(t + "_lower", x * u * l * (1 - h))
            give(t + "_hoof", x * u * l * h)
            give("chest" if t[4] == "F" else "spine", x * (1 - u))
    W = relax(W, E, 0.5 * ramp(y, 0.34, 0.44) * ramp(D["head"], 0.02, 0.06), WR)
    W = relax(W, E, 0.5 * ramp(a, 0.52, 0.62) * ramp(D["head"], 0.055, 0.035) * ramp(D["head"], -0.030, -0.008), 12)
    W = relax(W, E, 0.45, 2)
    # The wool on the neck moves with the neck bone alone, so the skin below it does too.
    k = (ramp(a, 0.10, 0.29) * ramp(a, 0.60, 0.475) * ramp(D["neck"], 0.030, 0.012))[:, None]
    W = W * (1 - k)
    W[:, GB.index("neck")] += k[:, 0]
    W = relax(W, E, 0.5 * (1 - ramp(a, 0.20, 0.28) * ramp(a, 0.54, 0.475)) * ramp(D["neck"], 0.06, 0.03), 4)
    # The skin just behind the root of the ear goes with the head, as the ear does. So the ear does not wander over the neck when he grazes and flicks it.
    k = ramp(np.linalg.norm(np.stack([np.abs(V[:, 0]), y, z], 1) - [0.058, 0.9131, 0.4970], axis=1), 0.0444, 0.0240)[:, None]
    W = W * (1 - k)
    W[:, GB.index("head")] += k[:, 0]
    return W / W.sum(1, keepdims=True)


def goat_labels(parts, V, F, N):
    C = V[F].mean(1)
    tags = sorted({q.tag for q in parts})
    D = tag_fields(parts, C, tags)
    best = np.array(tags)[np.argmin([D[t] for t in tags], 0)]
    fn = unit(N[F].mean(1))
    lab = np.zeros(len(F), int)
    lab[(best == "neck") | (best == "trunk")] = 1
    lab[best == "beard"] = 6
    lab[best == "tail"] = 7
    for k, t in enumerate(("leg_FL", "leg_FR", "leg_BL", "leg_BR")):
        lab[(best == t) & (C[:, 1] < 0.50)] = 8 + k
        lab[(best == t) & (C[:, 1] >= 0.50)] = 1
    n = len(V)
    e = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1)
    key = e[:, 0] * n + e[:, 1]
    face = np.repeat(np.arange(len(F)), 4)[np.argsort(key, kind="stable")]
    a, b = face[0::2], face[1::2]
    for _ in range(4):
        votes = np.zeros((len(F), 12))
        np.add.at(votes, (a, lab[b]), 1)
        np.add.at(votes, (b, lab[a]), 1)
        votes[np.arange(len(F)), lab] += 1.5
        lab = votes.argmax(1)
    axis = {
        8: pchip([0.03, 0.086, 0.248, 0.47, 0.6], [0.262, 0.2455, 0.248, 0.214, 0.222]),
        10: pchip([0.03, 0.086, 0.285, 0.335, 0.40, 0.475, 0.6], [-0.341, -0.350, -0.366, -0.332, -0.285, -0.258, -0.285]),
    }

    def cuts(a, b, p, q):
        m = (p + q) / 2
        k = lab[a]
        both = C[a, 0] * C[b, 0] < 0
        nn = unit(fn[a] + fn[b])
        out = np.zeros(len(a), bool)
        out |= (k == 0) & both & ((nn @ HR)[:, 1] < -0.2)
        out |= (k == 1) & both & ~((nn[:, 1] > 0.15) | ((nn[:, 1] > -0.3) & (nn[:, 2] < 0) & (m[:, 1] > 0.76)))
        out |= (k == 6) & both & (nn[:, 2] < 0)
        out |= (k == 7) & both & (nn[:, 2] > 0)
        for j in range(4):
            z = axis[8 if j < 2 else 10]
            s = 1 if j % 2 == 0 else -1
            out |= (k == 8 + j) & ((C[a, 2] - z(C[a, 1])) * (C[b, 2] - z(C[b, 1])) < 0) & (nn[:, 0] * s < 0)
        return out

    return lab, cuts


def goat_joints(c, lab):
    """Seams of the map round the hocks: the compiler keeps the points of a seam, so the light tier keeps whole rings where the leg folds most."""
    ring = c.ring[c.F].min(1)
    lab = lab.copy()
    for k, tag in ((10, 2), (11, -2)):
        own = (c.tag[c.F] == tag).any(1) & (lab == k)
        lab[own] += 2 * np.searchsorted([4, 6, 7, 15], ring[own], side="right")
    return lab


GOAT_DENS = np.array([2.75, 1.0, 1, 1, 1, 1, 1.5, 1.1, *[1.05] * 16])


def give_solid(L, highs, group, fn, low, high, colour, W, dens, poles=(True, True), sink=(0.0, 0.0), mesh=1):
    """One solid from rings: a light one for the model, and a dense one with detail and colours for the bake."""
    V, F, uv, isle, kind = loft(fn, *low, poles=poles, sink=sink)
    d = np.broadcast_to(np.asarray(dens, float), 3)[kind]
    L.add(V, F, isle, uv, d, W(V) if callable(W) else np.tile(W, (len(V), 1)), mesh, group)
    nu, nv = high
    V, F, _, _, _ = loft(fn, nu, nv, poles=poles, sink=sink)
    T = tris_of(F)[0]
    N = normals(V, T)
    u = np.concatenate([np.tile(np.arange(nu) / nu, nv + 1), np.zeros(len(V) - nu * (nv + 1))])
    v = np.concatenate([np.repeat(np.linspace(0, 1, nv + 1), nu), [0, 1][: len(V) - nu * (nv + 1)]])
    c, r, h = colour(V, N, u, v)
    highs.setdefault(group, []).append((V + N * np.broadcast_to(h, len(V))[:, None], T, np.clip(c, 0.003, 1), np.broadcast_to(r, len(V))))


def eyeball(L, highs, c, R, axis, level, W, colour, group="eye", nu=16, rings=(0.22, 0.48, 0.76, 1.06, 1.42, 1.95, 2.6), dens=6.0):
    """An eye: a ball with its pole at the pupil, flat on the map in front, with a small cap behind. colour(a, b) takes the angles from the pupil along the slit and across it."""
    X = unit(np.asarray(axis, float))
    A = unit(np.asarray(level, float) - X * (X @ np.asarray(level, float)))
    B = np.cross(X, A)

    def ball(nu, ph):
        th = np.arange(nu) / nu * 2 * math.pi
        ph = np.asarray(ph)
        V = [c + X * R * 1.035]
        ang = [np.zeros((1, 2))]
        for p in ph:
            r = R * (1 + 0.035 * math.exp(-((p / 0.55) ** 2)))
            V.append(c + r * (math.cos(p) * X + math.sin(p) * (np.cos(th)[:, None] * A + np.sin(th)[:, None] * B)))
            ang.append(np.stack([np.cos(th), np.sin(th)], 1) * p)
        V = np.vstack([*V, c - X * R])
        ang = np.vstack([*ang, [[0, 0]]])
        i = np.arange(nu)
        j = (i + 1) % nu
        m = len(ph)
        F = [np.stack([np.zeros(nu, int), 1 + i, 1 + j, np.full(nu, -1)], 1)]
        for k in range(m - 1):
            a = 1 + k * nu
            F.append(np.stack([a + i, a + nu + i, a + nu + j, a + j], 1))
        a = 1 + (m - 1) * nu
        F.append(np.stack([a + i, np.full(nu, len(V) - 1), a + j, np.full(nu, -1)], 1))
        return V, np.concatenate(F), ang

    V, F, ang = ball(nu, rings)
    front = F.max(1) < 1 + (len(rings) - 1) * nu
    uv = np.where((F >= 0)[..., None], ang[F] * R, 0)
    b = V[F] - c
    uv[~front] = np.stack([b @ A, b @ B], -1)[~front]
    L.add(V, F, (~front).astype(int), uv, np.where(front, dens, 0.8), np.tile(W, (len(V), 1)), 1, group)
    V, F, ang = ball(128, np.linspace(0.012, 3.1, 110))
    T = tris_of(F)[0]
    col, rough = colour(ang[:, 0], ang[:, 1])
    highs.setdefault(group, []).append((V, T, np.clip(col, 0.002, 1), rough))


def goat_eye(a, b):
    r = np.hypot(a, b)
    th = np.arctan2(b, a)
    rays = noise(np.stack([np.cos(th) * 9 + 20, np.sin(th) * 9 + 20, r * 2.2 + 4], 1)) - 0.5
    fine = noise(np.stack([np.cos(th) * 26 + 40, np.sin(th) * 26 + 40, r * 3 + 9], 1)) - 0.5
    slit = (np.abs(a / 0.60) ** 3.2 + np.abs(b / 0.215) ** 3.2) ** (1 / 3.2)  # a level bar with round corners
    iris = mix(np.array([0.60, 0.335, 0.070]), np.array([0.36, 0.150, 0.022]), ramp(r, 0.35, 0.98)[:, None]) * np.exp(0.55 * rays + 0.4 * fine)[:, None]
    c = mix(iris, np.array([0.030, 0.014, 0.006]), (np.maximum(ramp(r, 0.98, 1.16), 0.8 * ramp(slit, 1.30, 1.04)))[:, None])
    c = mix(c, np.array([0.0035, 0.0032, 0.004]), ramp(slit, 1.06, 0.97)[:, None])
    c = mix(c, np.array([0.085, 0.045, 0.030]), ramp(r, 1.22, 1.5)[:, None])
    return c, np.full(len(a), 0.085)


def goat_hard(L, highs, coat_V, coat_W):
    one = lambda b: np.eye(len(GB))[GB.index(b)]
    C, R = horn_path()
    for s in (1, -1):
        t = Tube([[s * p[0], p[1], p[2], r] for p, r in zip(C, R)], M=240)
        ribs = 17
        long = t.long
        M = len(t.C) - 1
        far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(t.C, axis=0), axis=1))])
        far /= far[-1]

        def horn(u, v):
            i = np.interp(v, far, np.arange(M + 1))
            at = lambda X: np.stack([np.interp(i, np.arange(M + 1), X[:, k]) for k in range(X.shape[1])], 1)
            c, A, U, r = at(t.C), at(t.A), at(t.U), at(t.R)[:, 0]
            th = u * 2 * math.pi
            flat = ramp(v, 0.16, 0.36)
            w = r * (1 - 0.13 * flat)
            up = r * (1 + 0.10 * flat * np.maximum(np.sin(th), 0) ** 3)  # farther out it is a blade with a keel in front
            q = (v * ribs) % 1
            wave = (1 - np.abs(2 * q - 1)) ** 1.3
            a = 0.0016 * ramp(v, 0.02, 0.10) * ramp(v, 0.93, 0.72) * (0.45 + 0.55 * ramp(v, 0.20, 0.32))
            k = 1 + (wave - 0.62) * a / np.maximum(r, 0.004)
            return c + A * (np.cos(th) * w * k)[:, None] + U * (np.sin(th) * up * k)[:, None]

        def paint(V, N, u, v):
            th = u * 2 * math.pi
            q = (v * ribs) % 1
            wave = 1 - np.abs(2 * q - 1)
            lines = noise(np.stack([np.cos(th) * 7 + 9, np.sin(th) * 7 + 9, v * 6], 1)) - 0.5
            ring = noise(np.stack([np.cos(th) * 1.5 + 5, np.sin(th) * 1.5 + 5, v * long / 0.0011], 1)) - 0.5
            soft = cloud(V, 0.03, 3, 5.0) - 0.5
            c = mix(np.array([0.058, 0.039, 0.027]), np.array([0.128, 0.090, 0.060]), np.clip(0.22 + 0.6 * wave**1.4 + 0.8 * soft, 0, 1)[:, None])
            c = mix(c, np.array([0.032, 0.024, 0.020]), ramp(v, 0.62, 0.97)[:, None] * 0.85)
            c = mix(c, np.array([0.042, 0.029, 0.021]), ramp(v, 0.16, 0.05)[:, None] * 0.7)
            return (
                c * np.exp(0.40 * lines + 0.35 * ring)[:, None],
                0.936 - 0.010 * wave,
                0.00016 * ring + 0.00022 * lines - 0.00030 * np.exp(-(((q - 0.0) / 0.07) ** 2)) - 0.00030 * np.exp(-(((q - 1.0) / 0.07) ** 2)),
            )

        give_solid(L, highs, "horn", horn, (12, 2 * ribs), (128, 850), paint, one("head"), (1.7, 0.4, 1.7), sink=(0, 0.0016))
        axis = HR @ np.array([s * math.cos(0.22), 0.03, math.sin(0.22)])
        eyeball(L, highs, hw((s * EYE_C[0], EYE_C[1], EYE_C[2])), EYE_R, axis, HR @ rot(TILT) @ np.array([0, 0, 1.0]), one("head"), goat_eye)
        # The ear: hair that runs to its tip, thin and warm inside.
        n = "ear_L" if s > 0 else "ear_R"
        root = np.array(GOAT_BONES[n][1])

        def velvet(V, N, u, v, s=s):
            th = u * 2 * math.pi
            run = v * 0.2
            q = np.stack([np.cos(th) * 14 + 20, np.sin(th) * 14 + 20, run / 0.016], 1)
            a = noise(q * [1.7, 1.7, 1]) - 0.5
            b = noise(q * [4.1, 4.1, 1.6] + 7) - 0.5
            inner = ramp(-(N[:, 0] * s), 0.1, 0.7) * ramp(run, 0.02, 0.05)
            veins = np.abs(cloud(V, 0.024, 2, 3.0) - 0.5)
            c = mix(
                np.array([0.060, 0.034, 0.0225]),
                np.array([0.029, 0.020, 0.0155]),
                np.clip(ramp(run, 0.06, 0.0) + ramp(run, 0.15, 0.2) * 0.6 + 1.2 * (cloud(V, 0.03, 2, 8.0) - 0.5), 0, 1)[:, None],
            )
            c = mix(c, np.array([0.112, 0.060, 0.046]), (inner * 0.8)[:, None])
            return (
                c * np.exp((0.8 * a + 0.7 * b) * (1 - 0.45 * inner))[:, None],
                0.952,
                (0.00042 * a + 0.00030 * b) * (1 - 0.4 * inner) + inner * 0.0004 * np.exp(-((veins / 0.03) ** 2)),
            )

        hang = lambda P: (lambda k: k[:, None] * one(n) + (1 - k)[:, None] * one("head"))(ramp(root[1] - P[:, 1], 0.000, 0.036))
        give_solid(L, highs, "ear", ear(s), (12, 10), (200, 300), velvet, hang, (1.5, 0.3, 0.8), mesh=0)
        for f, z0 in (("F", 0.262), ("B", -0.343)):
            bone = one(f'leg_{f}{"L" if s > 0 else "R"}_hoof')
            for i in (1, -1):
                # When a leg pushes off, the gait turns the hoof over a point 0.6 times as far in front of the fetlock as that is high. So the sole ends there, and the toe is
                # rounded up before it, as a hoof that walks on stone is: no part of it goes into the ground.
                # Heights: the sole, its rounded rim, the wall, the band of hair, and the top inside the leg.
                Y = [0, 0.0016, 0.012, 0.026, 0.038, 0.050]
                at = [0, 0.06, 0.30, 0.58, 0.80, 1.0]
                wide, toe, heel = (
                    pchip(at, [0.0106, 0.0116, 0.0117, 0.0110, 0.0098, 0.0066]),
                    pchip(at, [0.0362, 0.0408, 0.0402, 0.0312, 0.0205, 0.0110]),
                    pchip(at, [0.0235, 0.0250, 0.0262, 0.0250, 0.0215, 0.0150]),
                )
                high = pchip(at, Y)

                def claw(u, v, i=i, z0=z0, f=f):
                    th = u * 2 * math.pi
                    co, si = np.cos(th), np.sin(th)
                    e = 2 / 2.5
                    x = np.sign(co) * np.abs(co) ** e
                    z = np.sign(si) * np.abs(si) ** e
                    tip = np.maximum(z, 0)
                    w = wide(v) * (1 - 0.50 * tip**1.8) * np.where(x < 0, 0.90, 1.0)
                    gap = 0.0024 + 0.0011 * ramp(z, 0.1, 1) - 0.0018 * ramp(v, 0.55, 0.85)
                    X = gap + wide(v) * 0.90 + x * w - 0.0022 * tip**2
                    return np.stack(
                        [
                            s * 0.0873 + i * X,
                            high(v) + 0.0010 * np.maximum(-z, 0) * (v < 0.001) * 0,
                            z0 + np.where(z > 0, z * toe(v) * (1 if f == "F" else 0.92), z * heel(v)),
                        ],
                        1,
                    )

                def horny(V, N, u, v):
                    y = V[:, 1]
                    ring = cloud(np.stack([V[:, 0] * 0.15, y, V[:, 2] * 0.15], 1), 0.0034, 2, 7.0) - 0.5
                    grain = noise(np.stack([V[:, 0] / 0.0016, y / 0.02, V[:, 2] / 0.0016], 1)) - 0.5
                    c = (
                        mix(np.array([0.030, 0.0225, 0.0185]), np.array([0.066, 0.049, 0.038]), np.clip(0.35 + 1.2 * ring + 0.5 * ramp(y, 0.024, 0.040), 0, 1)[:, None])
                        * np.exp(0.35 * grain)[:, None]
                    )
                    return c, 0.934 + 0.010 * ring, (0.00055 * ring + 0.00012 * grain) * ramp(y, 0.0004, 0.004)

                give_solid(L, highs, "claw_out" if i * s > 0 else "claw_in", claw, (12, 5), (96, 90), horny, bone, (1.3, 0.35, 0.2))
                # The dew claw, high behind the foot.
                fz = 0.2162 if f == "F" else -0.3762

                def dew(u, v, i=i, fz=fz):
                    th = u * 2 * math.pi
                    r = 0.0072 * np.sqrt(np.maximum(1 - (2 * v - 1) ** 2, 0.02))
                    c = np.stack([s * 0.0868 + i * (0.0110 + 0.0025 * v), 0.1130 - 0.0150 * v, fz + 0.0045 - 0.0080 * v], 1)
                    return c + np.stack([np.cos(th) * r * 0.85, np.sin(th) * r * 0.35, np.sin(th) * r], 1)

                give_solid(
                    L,
                    highs,
                    "dew",
                    dew,
                    (7, 3),
                    (48, 40),
                    horny,
                    lambda P: coat_W[[np.argmin(((coat_V - p) ** 2).sum(1)) for p in np.tile(P.mean(0) + [0, 0.008, 0.006], (len(P), 1))]],
                    (1.2, 0.8, 0.8),
                )


def goat_locks(L, highs):
    """The beard and the brush of the tail."""
    one = lambda b: np.eye(len(GB))[GB.index(b)]

    def hair(V, N, u, v):
        th = u * 2 * math.pi
        a = noise(np.stack([np.cos(th) * 3 + 20 + V[:, 0] * 90, np.sin(th) * 3 + 20, v * 1.6], 1)) - 0.5
        b = noise(np.stack([np.cos(th) * 9 + 40, np.sin(th) * 9 + 40, v * 3 + V[:, 0] * 200], 1)) - 0.5
        return (
            mix(np.array([0.030, 0.0205, 0.0155]), np.array([0.0145, 0.0112, 0.0100]), np.clip(0.5 + 1.4 * a, 0, 1)[:, None]) * np.exp(0.9 * b)[:, None],
            0.950,
            (0.0016 * a + 0.0007 * b) * (1 - 0.6 * v),
        )

    # x, z at the root, where the tip hangs, thickness.
    for x, z, low, r in (
        (0, 0.012, 0.686, 0.0112),
        (0.0085, 0.005, 0.700, 0.0100),
        (-0.0085, 0.007, 0.706, 0.0100),
        (0.0035, -0.007, 0.700, 0.0102),
        (-0.0050, -0.008, 0.714, 0.0094),
        (0.0120, -0.005, 0.728, 0.0084),
        (-0.0125, -0.001, 0.732, 0.0084),
        (0, 0.019, 0.716, 0.0078),
    ):
        give_solid(
            L,
            highs,
            "lock",
            lock(
                [
                    [x * 0.6, 0.800, 0.626 + z * 0.6],
                    [x * 0.95, 0.768, 0.625 + z * 0.9],
                    [x * 1.25, 0.738, 0.621 + z],
                    [x * 1.1, (0.738 + low) / 2, 0.620 + z * 0.9],
                    [x * 0.6 + 0.002, low, 0.617 + z * 0.4],
                ],
                [r * 0.7, r, r * 0.98, r * 0.66, 0.0012],
            ),
            (7, 5),
            (90, 120),
            hair,
            one("head"),
            (1.3, 0.2, 0.4),
            mesh=0,
        )
    for x, z, top, r in (
        (0, -0.007, 0.912, 0.0125),
        (0.0095, -0.002, 0.892, 0.0110),
        (-0.0095, 0.000, 0.897, 0.0110),
        (0.005, 0.009, 0.900, 0.0105),
        (-0.006, 0.008, 0.884, 0.0105),
        (0.013, -0.010, 0.868, 0.0092),
        (-0.013, -0.009, 0.872, 0.0092),
    ):
        give_solid(
            L,
            highs,
            "lock",
            lock(
                [
                    [x * 0.5, 0.796, -0.416 + z * 0.4],
                    [x * 0.9, 0.824, -0.432 + z * 0.8],
                    [x * 1.2, 0.848, -0.445 + z],
                    [x * 1.15, (0.848 + top) / 2, -0.453 + z * 1.05],
                    [x * 0.9, top, -0.449 + z * 0.8],
                ],
                [r * 0.7, r, r * 0.95, r * 0.62, 0.0012],
            ),
            (7, 5),
            (90, 120),
            hair,
            one("tail"),
            (1.2, 0.2, 0.4),
            mesh=0,
        )


def goat_stumps(L):
    """The tail and the root of the beard: solids of their own that take their colours from the dense skin."""
    one = lambda b: np.eye(len(GB))[GB.index(b)]
    dock = path(
        [[0, 0.728, -0.352], [0, 0.752, -0.380], [0, 0.780, -0.4025], [0, 0.806, -0.4220], [0, 0.832, -0.4375], [0, 0.852, -0.4460], [0, 0.868, -0.4500]],
        [
            (0.0330, 0.0280, 0.0280),
            (0.0325, 0.0265, 0.0265),
            (0.0298, 0.0220, 0.0220),
            (0.0278, 0.0190, 0.0190),
            (0.0232, 0.0160, 0.0160),
            (0.0170, 0.0120, 0.0120),
            (0.0060, 0.0050, 0.0050),
        ],
    )
    root = path(
        [[*hw((0, -0.052, 0.186))], [0, 0.800, 0.628], [0, 0.782, 0.6255], [0, 0.764, 0.623], [0, 0.749, 0.6195], [0, 0.7385, 0.6165]],
        [(0.0170, 0.0200, 0.0240), (0.0178, 0.0185, 0.0245), (0.0160, 0.0160, 0.0210), (0.0122, 0.0120, 0.0170), (0.0078, 0.0078, 0.0105), (0.0025, 0.0025, 0.0030)],
    )
    for fn, W, dens in (
        (dock, lambda P: (lambda k: k[:, None] * one("tail") + (1 - k)[:, None] * one("spine"))(ramp(P[:, 1], 0.752, 0.800)), 1.1),
        (root, lambda P: np.tile(one("head"), (len(P), 1)), 1.6),
    ):
        V, F, uv, isle, kind = loft(fn, 12, 8)
        L.add(V, F, isle, uv, np.array([dens, 0.3, 0.5])[kind], W(V), 0, "coat")


def build_goat(out, highs, size=2048, orm=1024):
    parts = goat_parts() + ear_parts()
    f = lambda P: field(parts, P, goat_extra)
    skin = goat_skin(parts, f)
    P, F = skin.V, skin.F
    E = edges_of(F, len(P))
    own = [q for q in parts if q.tag not in ("tail", "beard")]
    N = normals(P, F)
    lab, cuts = goat_labels(own, P, F, N)
    lab = goat_joints(skin, lab)
    uv, isle = unfold(P, F, lab, cuts)
    dens = GOAT_DENS[lab]
    lap(f"{isle.max() + 1} islands of skin")
    L = Low()
    W = goat_weights(own, P, E)
    L.add(P, F, isle, uv, dens, W, 0, "coat")
    goat_stumps(L)
    goat_locks(L, highs)
    goat_hard(L, highs, P, W)
    L.done()
    smooth_normals(L)
    RIG_ONLY or pack(L)
    L.deep = (field(parts, L.V, goat_extra) < -0.0025)[np.where(L.F < 0, L.F[:, :1], L.F)].all(1)
    reach = {"coat": 0.0090, "ear": 0.0030, "lock": 0.0032, "horn": 0.003, "eye": 0.0012, "claw_out": 0.0030, "claw_in": 0.0030, "dew": 0.0026}
    rig(L, "goat", ("goat_coat", "goat_horns_hooves"), GOAT_BONES, out)
    if not RIG_ONLY:
        store(bake(L, highs, reach, size, orm, 0.16), out, "goat")


# ---- the dove: a turtledove (Tor), 0.24 m high. The Kohen's fingers lie 1 to 2 mm from its breast, throat, legs and far wing. ----
DOVE_BONES = {
    "root": (None, (0, 0, 0), (0, 0.03, 0)),
    "spine": ("root", (0, 0.100, 0.0), (0, 0.136, 0.055)),
    "neck": ("spine", (0, 0.1253, 0.0812), (0, 0.204, 0.096)),
    "head": ("neck", (0, 0.204, 0.096), (0, 0.205, 0.150)),
    "wing_L": ("spine", (0.0405, 0.1475, 0.0462), (0.030, 0.122, -0.100)),
    "wing_R": ("spine", (-0.0405, 0.1475, 0.0462), (-0.030, 0.122, -0.100)),
    "tail": ("spine", (0, 0.112, -0.096), (0, 0.092, -0.215)),
}
DOVE_EYE, DOVE_EYE_R = np.array([0.0152, 0.2150, 0.1098]), 0.0044


def dove_parts():
    L = []
    add = lambda tag, shape, k=0.0, cut=False: L.append(Part(tag, shape, k, cut))
    add(
        "trunk",
        Tube(
            [
                [0, 0.1075, -0.112, 0.0125, 0.0085, 0.0085],
                [0, 0.113, -0.078, 0.0320, 0.0250, 0.0270],
                [0, 0.117, -0.024, 0.0465, 0.0400, 0.0450],
                [0, 0.123, 0.026, 0.0516, 0.0450, 0.0530],
                [0, 0.136, 0.058, 0.0432, 0.0420, 0.0480],
                [0, 0.152, 0.077, 0.0320, 0.0360, 0.0390],
            ],
            n=2.05,
        ),
        0.012,
    )
    add(
        "neck",
        Tube(
            [
                [0, 0.140, 0.056, 0.0360, 0.0360, 0.0400],
                [0, 0.163, 0.080, 0.0285, 0.0310, 0.0340],
                [0, 0.186, 0.092, 0.0212, 0.0230, 0.0246],
                [0, 0.204, 0.098, 0.0178, 0.0190, 0.0200],
            ]
        ),
        0.014,
    )
    add("head", Ball((0, 0.2115, 0.1030), (0.0174, 0.0185, 0.0222), rot(0.10)), 0.010)
    add("head", Ball((0, 0.2200, 0.1080), (0.0116, 0.0078, 0.0155), rot(0.25)), 0.008)  # the brow
    add("head", Ball((0, 0.2105, 0.1205), (0.0092, 0.0090, 0.0105), rot(0.15)), 0.009)
    for s in (1, -1):
        add("head", Ball((s * 0.0125, 0.2060, 0.1080), (0.0050, 0.0068, 0.0108), rot(0.1, s * -0.2)), 0.007)  # the cheek
        add("head", Ball((s * DOVE_EYE[0], *DOVE_EYE[1:]), np.array([1.16, 1.18, 1.22]) * DOVE_EYE_R), 0.0030)  # lids
        add("head", Ball((s * (DOVE_EYE[0] + 0.0048), *DOVE_EYE[1:]), (0.0044, 0.0036, 0.0041)), 0.0005, True)
        add("thigh", Ball((s * 0.0210, 0.083, 0.004), (0.0135, 0.0260, 0.0180), rot(-0.25)), 0.012)
    return L


WING_V = [0, 0.014, 0.036, 0.068, 0.112, 0.168, 0.235, 0.31, 0.39, 0.475, 0.56, 0.645, 0.73, 0.82, 0.91, 1]
DOVE_WING = [  # z, upper edge x y, lower edge x y, thickness, distance from the body
    [0.0530, 0.0335, 0.1475, 0.0355, 0.1420, 0.0030, -0.0050],
    [0.0440, 0.0360, 0.1500, 0.0410, 0.1372, 0.0036, 0.0004],
    [0.0300, 0.0345, 0.1535, 0.0480, 0.1165, 0.0052, 0.0010],
    [0.0100, 0.0325, 0.1555, 0.0510, 0.1030, 0.0056, 0.0014],
    [-0.0150, 0.0305, 0.1550, 0.0505, 0.1005, 0.0052, 0.0012],
    [-0.0400, 0.0295, 0.1525, 0.0460, 0.1040, 0.0046, 0.0012],
    [-0.0700, 0.0270, 0.1455, 0.0385, 0.1065, 0.0038, 0.0016],
    [-0.0980, 0.0235, 0.1380, 0.0300, 0.1095, 0.0032, 0.0025],
    [-0.1240, 0.0198, 0.1315, 0.0222, 0.1120, 0.0027, 0.0036],
    [-0.1480, 0.0165, 0.1258, 0.0174, 0.1132, 0.0022, 0.0048],
    [-0.1640, 0.0142, 0.1215, 0.0144, 0.1145, 0.0016, 0.0060],
]


def dove_flow(P, W):
    O = np.ones(len(P))
    Z = 0 * O
    t = {
        "trunk": np.stack([Z, -0.22 * O, -O], 1),
        "neck": np.stack([Z, -O, -0.42 * O], 1),
        "head": np.stack([0.4 * np.sign(P[:, 0]), -0.45 * O, -O], 1),
        "thigh": np.stack([Z, -O, -0.1 * O], 1),
    }
    return sum(W[k][:, None] * unit(v) for k, v in t.items())


IVORY, ROSE, DUSK, CORE, RUST_, BUFF, SMOKE = (
    np.array(x)
    for x in ([0.62, 0.575, 0.52], [0.565, 0.430, 0.375], [0.47, 0.445, 0.42], [0.080, 0.062, 0.050], [0.46, 0.275, 0.140], [0.60, 0.46, 0.31], [0.185, 0.150, 0.125])
)


def dove_body(parts, f, voxel, levels):
    V, Q = dense(f, (-0.06, 0.05, -0.14), (0.06, 0.245, 0.14), voxel)
    V = fair(V, Q, 3)
    for _ in range(levels):
        V, Q = refine(V, Q)
        E = edges_of(Q, len(V))
        V = relax(relax(V, E, 0.5, 1), E, -0.3, 1)
    N = normals(V, Q)
    tags = ["trunk", "neck", "head", "thigh"]
    D = tag_fields(parts, V, tags)
    W = {t: np.exp(-np.clip(D[t], 0, 1) / 0.008) for t in tags}
    tot = sum(W.values()) + 1e-9
    W = {t: w / tot for t, w in W.items()}
    fl = dove_flow(V, W)
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    fl = unit(relax(fl, E, 0.5, 8))
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    y, z, x = V[:, 1], V[:, 2], np.abs(V[:, 0])
    up = N[:, 1]
    eye = np.linalg.norm((np.stack([x, y, z], 1) - DOVE_EYE) / [1, 1, 1.1], axis=1) / DOVE_EYE_R
    small = ramp(y, 0.185, 0.130)
    size = mix(0.0024, 0.0062, small) * mix(1, 1.25, ramp(up, 0.2, 0.8) * small)
    lap(f"dove body: {len(V)} points")
    quiet = 1 - 0.62 * ramp(y, 0.165, 0.195)
    who, a, c, h, root = plumage(V, N, fl, size, size * 2.3, size * 0.72)
    fine = strands(V, fl, bend_of(V, E, fl), 0.0009, 11, 3.0)
    r = rng_of(who)
    tip = ramp(a, 0.62, 0.98)
    soft = cloud(V, 0.03, 3, 4.0) - 0.5
    back = ramp(up, -0.05, 0.55) * ramp(y, 0.175, 0.150) * ramp(z, 0.085, 0.045)
    col = mix(IVORY, ROSE, (ramp(y, 0.108, 0.140) * ramp(y, 0.196, 0.170) * ramp(z, -0.02, 0.05) * (1 - back))[:, None] * 0.85)
    col = mix(col, DUSK, ramp(y, 0.176, 0.206)[:, None] * 0.75)
    col = mix(col, np.array([0.60, 0.52, 0.46]), (ramp(y, 0.214, 0.204) * ramp(z, 0.095, 0.115) * ramp(y, 0.180, 0.196))[:, None] * 0.6)  # pale throat
    col = mix(col, np.array([0.33, 0.265, 0.215]), back[:, None] * 0.85)
    col = mix(col, np.array([0.70, 0.68, 0.65]), (ramp(z, -0.045, -0.095) * ramp(up, 0.3, -0.2))[:, None] * 0.8)
    col = col * (1 + 0.30 * soft + 0.10 * (r - 0.5) * quiet)[:, None]
    pale = mix(col, np.minimum(col * 1.22, 0.78), (tip * quiet)[:, None] * 0.7)
    col = pale * (1 - 0.16 * quiet * np.exp(-(((a - 0.25) / 0.2) ** 2)))[:, None]
    # The feathers over the shoulders look like those of the wing: a dark heart in a rust edge.
    rx, ry, rz = np.abs(root[:, 0]), root[:, 1], root[:, 2]
    own = ramp(rz, 0.034, 0.022) * ramp(rz, -0.066, -0.050) * ramp(rx + 0.25 * (r - 0.5) * 0.01, 0.0125, 0.0165) * (up > 0.05)
    rim = np.maximum(ramp(a, 0.74, 0.90), ramp(np.abs(c), 0.62, 0.86) * ramp(a, 0.3, 0.6))
    col = mix(col, mix(mix(CORE, np.array([0.13, 0.10, 0.08]), r[:, None]), mix(RUST_, BUFF, (0.35 + 0.4 * r)[:, None]), rim[:, None]), (own * 0.94)[:, None])
    # The mark of the turtledove, at the side of the neck: black feathers with pale tips, which draw the bars.
    mark = (np.hypot((rz - 0.0725) / 0.0135, (ry - 0.1755) / 0.0150) < 1) & (rx > 0.010)
    col = np.where(mark[:, None], mix(np.array([0.030, 0.029, 0.034]), np.array([0.62, 0.63, 0.66]), (ramp(a, 0.66, 0.80) * ramp(np.abs(c), 1.05, 0.8))[:, None]), col)
    skin = ramp(eye, 1.40, 1.12)
    col = mix(col, np.array([0.27, 0.125, 0.105]), (ramp(eye, 1.62, 1.35))[:, None] * 0.75)
    col = mix(col, np.array([0.060, 0.035, 0.030]), skin[:, None])
    h = (h * size * 0.085 * quiet + fine * 0.000045) * (1 - 0.8 * skin) * ramp(eye, 1.0, 1.6)
    return V + N * h[:, None], Q, np.clip(col, 0.004, 0.82), 0.946 + 0.008 * fine


def dove_wing_feathers():
    F = []  # on a drawing with z to the right and y up, from the lowest layer to the topmost
    F += rows(8, (-0.030, 0.1075), (-0.045, 0.1280), (-0.128, 0.1110), (-0.1660, 0.1175), 0.0055, 0.0062, "flight", 0.00055)
    F += rows(7, (-0.004, 0.1070), (-0.030, 0.1420), (-0.094, 0.1075), (-0.1080, 0.1330), 0.0068, 0.0076, "flight", 0.00065)
    F += rows(4, (-0.012, 0.1500), (-0.020, 0.1440), (-0.088, 0.1415), (-0.0960, 0.1350), 0.0072, 0.0076, "covert", 0.00075)  # tertials
    F += rows(8, (0.018, 0.1070), (0.002, 0.1500), (-0.046, 0.1035), (-0.0560, 0.1500), 0.0060, 0.0070, "covert", 0.00070)
    F += rows(8, (0.028, 0.1080), (0.016, 0.1530), (-0.013, 0.1035), (-0.0240, 0.1530), 0.0058, 0.0062, "covert", 0.00065)
    F += rows(7, (0.036, 0.1130), (0.026, 0.1545), (0.008, 0.1060), (0.0020, 0.1550), 0.0056, 0.0058, "covert", 0.00060)
    F += rows(6, (0.043, 0.1210), (0.036, 0.1530), (0.024, 0.1130), (0.0190, 0.1540), 0.0052, 0.0055, "covert", 0.00055)
    F += rows(4, (0.050, 0.1310), (0.046, 0.1490), (0.037, 0.1230), (0.0340, 0.1515), 0.0050, 0.0052, "covert", 0.00050)
    return F


def dove_wing_paint(V, N, u, v):
    F = dove_wing_feathers()
    X = V[:, [2, 1]]
    who, a, c, h, rim = sheet(X, F)
    wide = np.array([0.006] + [f[2] for f in F])[who]
    L = np.array([0.05] + [np.linalg.norm(np.subtract(f[1], f[0])) for f in F])[who]
    flight = np.array([1] + [f[3] == "flight" for f in F])[who] > 0
    barb, shaft, split = vanes(a, c, L, wide, who)
    r = rng_of(who, 2.0)
    inner = N[:, 0] * np.sign(V[:, 0]) < -0.55
    edge = np.minimum((1 - np.abs(c)) * wide, (1 - a) * L) / 0.0016
    dark = mix(CORE, np.array([0.115, 0.088, 0.070]), r[:, None])
    heart = ramp(edge, 0.75, 2.0) * ramp(a, 0.22, 0.50)
    rust = mix(RUST_, BUFF, (ramp(a, 0.55, 1.0) * 0.55 + 0.25 * r)[:, None])
    cov = mix(rust, dark, heart[:, None] * 0.93)
    grey = mix(SMOKE, np.array([0.125, 0.100, 0.086]), r[:, None])
    fly = mix(grey, np.array([0.50, 0.43, 0.35]), ramp(edge, 0.85, 0.25)[:, None] * 0.85)
    ash = ramp(V[:, 1], 0.1115, 0.1065) * ramp(V[:, 2], -0.03, 0.0) * (~flight)
    cov = mix(cov, mix(np.array([0.40, 0.40, 0.42]), np.array([0.55, 0.55, 0.56]), ramp(edge, 1.2, 0.3)[:, None]), ash[:, None] * 0.7)  # the grey edge of the wing
    col = np.where(flight[:, None], fly, cov) * (1 + 0.16 * barb + 0.10 * (split - 0.5))[:, None]
    col = mix(col, col * 0.55, shaft[:, None] * 0.5)
    col = col * mix(0.62, 1, ramp(rim, 0.0, 0.0011))[:, None]
    under = np.array([0.46, 0.43, 0.40]) * (1 + 0.12 * barb)[:, None]
    col = np.where(inner[:, None], under, col)
    return col, 0.946 + 0.006 * barb, np.where(inner, 0, 1) * (h * 0.62 + 0.000085 * shaft + 0.000030 * barb - 0.00018 * ramp(rim, 0.0009, 0))


def dove_tail(u, v):
    """A fan of twelve feathers, one closed shell. It hangs a little, so that the tips of the wings lie free above it."""
    th = u * 2 * math.pi
    a, b = np.cos(th), np.sin(th)
    r = np.interp(v, [0, 1], [0, 0.136]) * (1 - 0.055 * ramp(np.abs(a), 0.35, 1.0) * v**3)
    ang = a * np.interp(v, [0, 0.30, 1], [0.10, 0.26, 0.325])
    w = 0.0060
    x = a * w * (1 - 0.15 * v) + np.sin(ang) * r
    z = -0.086 - np.cos(ang) * r
    top = 0.1080 - 0.175 * r - 0.04 * r * r / 0.136 - 0.0055 * a * a * (0.4 + v)
    t = np.interp(v, [0, 0.2, 0.8, 1], [0.0068, 0.0050, 0.0036, 0.0026])
    return np.stack([x, top + np.sign(b) * np.abs(b) ** 0.75 * t / 2, z], 1)


def dove_tail_paint(V, N, u, v):
    F = []
    order = [5, -5, 4, -4, 3, -3, 2, -2, 1, -1, 0.4, -0.4]
    for k in order:
        ang = k / 5.4 * 0.325
        F.append(
            (
                np.array([0.0070 * k / 5.4, 0.084]),
                np.array([0.0072 * k / 5.4 + math.sin(ang) * 0.1365, 0.086 + math.cos(ang) * 0.1362]) * [1, 1],
                0.0096,
                "flight",
                0.0006,
            )
        )
    who, a, c, h, rim = sheet(V[:, [0, 2]] * [1, -1], F)
    barb, shaft, split = vanes(a, c, np.full(len(V), 0.136), np.full(len(V), 0.0096), who)
    k = np.abs(np.array([0] + order))[who]
    outer = ramp(k, 0.5, 2.5)
    c0 = mix(np.array([0.235, 0.190, 0.160]), np.array([0.120, 0.102, 0.094]), outer[:, None])
    white = ramp(a, 0.80, 0.84) * outer
    col = mix(c0, np.array([0.70, 0.68, 0.65]), white[:, None]) * (1 + 0.15 * barb + 0.1 * (split - 0.5))[:, None]
    col = mix(col, col * 0.6, shaft[:, None] * 0.5) * mix(0.6, 1, ramp(rim, 0, 0.0012))[:, None]
    below = N[:, 1] < -0.1
    under = (
        mix(np.array([0.30, 0.27, 0.25]), np.array([0.70, 0.68, 0.66]), ramp(a, 0.70, 0.76)[:, None])
        * (1 + 0.12 * barb)[:, None]
        * mix(0.70, 1, ramp(rim, 0, 0.0012))[:, None]
    )
    under = mix(under, under * 0.7, shaft[:, None] * 0.5)
    col = np.where(below[:, None], under, col)
    return col, 0.946 + 0.006 * barb, h * 0.55 + 0.00009 * shaft + 0.00003 * barb - 0.00018 * ramp(rim, 0.0009, 0)


def bird_eye(iris, ring):
    def f(a, b):
        r = np.hypot(a, b)
        th = np.arctan2(b, a)
        ray = noise(np.stack([np.cos(th) * 11 + 20, np.sin(th) * 11 + 20, r * 3], 1)) - 0.5
        c = mix(np.array(iris) * np.exp(0.5 * ray)[:, None], np.array([0.0030, 0.0028, 0.0032]), ramp(r, 0.62, 0.54)[:, None])
        return mix(c, np.array(ring), ramp(r, 0.92, 1.12)[:, None]), np.full(len(a), 0.085)

    return f


def scales(V, col, dark, size):
    """The plates on the legs and toes of a bird: rings in front, small ones behind."""

    def f(t, u):
        q = t / size
        k = np.floor(q)
        e = np.abs(q - k - 0.5) * 2
        row = np.floor(u * 3 + 0.5 * (k % 2))
        g = np.abs((u * 3 + 0.5 * (k % 2)) % 1 - 0.5) * 2
        line = np.maximum(ramp(e, 0.80, 1.0), 0.6 * ramp(g, 0.90, 1.0))
        return mix(np.array(col) * (1 + 0.22 * (rng_of(k * 7 + row, 3.0) - 0.5))[:, None], np.array(dark), line[:, None] * 0.7), line

    return f


def dove_hard(L, highs):
    one = lambda b: np.eye(len(DOVE_BONES))[list(DOVE_BONES).index(b)]
    for s in (1, -1):
        eyeball(
            L,
            highs,
            DOVE_EYE * [s, 1, 1],
            DOVE_EYE_R,
            [s * 0.96, 0.10, 0.22],
            [0, 0, 1.0],
            one("head"),
            bird_eye([0.075, 0.030, 0.012], [0.018, 0.012, 0.011]),
            nu=10,
            rings=(0.30, 0.72, 1.15, 1.75, 2.5),
            dens=3.2,
        )
        x = s * 0.0225
        leg = path([[x, 0.068, 0.0035], [x, 0.052, -0.0015], [x, 0.034, -0.0058], [x, 0.014, 0.0002], [x, 0.0050, 0.0040]], [0.0044, 0.0036, 0.0029, 0.0030, 0.0038])
        plate = scales(None, [0.44, 0.155, 0.135], [0.20, 0.060, 0.055], 0.0032)

        def shin(V, N, u, v):
            c, line = plate(v * leg.long, u)
            return c, 0.936 + 0 * v, 0.00016 * (1 - line) - 0.00016

        solid(L, highs, "shin", leg, (7, 5), (64, 160), shin, one("root"), (1.4, 0.3, 0.3))
        for i, (ang, far) in enumerate(((-0.50, 0.026), (0.02, 0.032), (0.52, 0.026), (math.pi, 0.020))):
            dx, dz = math.sin(ang * (s if i < 3 else 1)), math.cos(ang)
            at = lambda t, y: [x + dx * far * t, y, 0.004 + dz * far * t]
            toe = path(
                [at(-0.05, 0.0046), at(0.18, 0.0040), at(0.50, 0.0033), at(0.78, 0.0029), at(0.90, 0.0024), at(1.06, 0.0010)],
                [
                    (0.0030, 0.0030, 0.0036),
                    (0.0027, 0.0027, 0.0040),
                    (0.0024, 0.0024, 0.0033),
                    (0.0022, 0.0022, 0.0029),
                    (0.0014, 0.0016, 0.0020),
                    (0.0004, 0.0005, 0.0008),
                ],
                side=(dz, 0, -dx),
            )

            def ground(u, v, toe=toe):
                P = toe(u, v)
                P[:, 1] = np.maximum(P[:, 1] - 0.0006, 0)
                return P  # each sole rests flat on the ground

            def skin(V, N, u, v, toe=toe):
                c, line = plate(v * toe.long * 0.8, u)
                nail = ramp(v, 0.80, 0.84)
                return (
                    mix(c, np.array([0.050, 0.038, 0.034]), nail[:, None]),
                    0.936 + 0 * v,
                    (0.00014 * (1 - line) - 0.00014) * (1 - nail) * ramp(V[:, 1], 0.0002, 0.0012),
                )

            solid(L, highs, f"toe{i}", ground, (6, 5), (56, 120), skin, one("root"), (1.4, 0.3, 0.3))
    beak = path(
        [[0, 0.2110, 0.1175], [0, 0.2106, 0.1250], [0, 0.2100, 0.1320], [0, 0.2092, 0.1385], [0, 0.2068, 0.1446]],
        [(0.0030, 0.0030, 0.0030), (0.0037, 0.0039, 0.0036), (0.0032, 0.0035, 0.0032), (0.0026, 0.0029, 0.0028), (0.0007, 0.0009, 0.0009)],
    )

    def horn(V, N, u, v):
        si = np.sin(u * 2 * math.pi)
        line = np.exp(-(((si + 0.12) / 0.10) ** 2)) * ramp(v, 0.10, 0.2) * ramp(v, 0.97, 0.85)
        cere = np.exp(-(((V[:, 2] - 0.1262) / 0.0052) ** 2 + ((V[:, 1] - 0.2136) / 0.0024) ** 2))
        slit = np.exp(-(((V[:, 2] - 0.1290) / 0.0022) ** 2 + ((V[:, 1] - 0.2122) / 0.0006) ** 2)) * ramp(np.abs(V[:, 0]), 0.0012, 0.0022)
        c = mix(np.array([0.085, 0.066, 0.060]), np.array([0.33, 0.27, 0.25]), cere[:, None] * 0.8)
        c = mix(c, np.array([0.020, 0.015, 0.014]), np.maximum(line * 0.9, slit)[:, None])
        return c, 0.936 - 0 * v, 0.00045 * cere - 0.00022 * line - 0.0002 * slit

    solid(L, highs, "beak", beak, (8, 8), (96, 160), horn, one("head"), (2.6, 0.3, 2.6))


def bird_labels(parts, P, F, N, head_y, legs):
    C = P[F].mean(1)
    fn = unit(N[F].mean(1))
    tags = sorted({q.tag for q in parts})
    D = tag_fields(parts, C, tags)
    best = np.array(tags)[np.argmin([D[t] for t in tags], 0)]
    lab = np.where(head_y(C), 0, 1)
    lab[(best == "thigh") & (C[:, 1] < legs)] = 2
    lab[(lab == 2) & (C[:, 0] < 0)] = 3

    def cuts(a, b, p, q):
        k = lab[a]
        both = C[a, 0] * C[b, 0] < 0
        nn = unit(fn[a] + fn[b])
        out = (k == 0) & both & (nn[:, 1] < -0.05)
        out |= (k == 1) & both & ((nn[:, 1] < 0.0) | (nn[:, 2] < -0.9))
        out |= (k > 1) & ((C[a, 2] - 0.002) * (C[b, 2] - 0.002) < 0) & (nn[:, 0] * C[a, 0] < 0)
        return out

    return lab, cuts


def bend_neck(B, W, V, shape, face):
    """Weights of a neck that turns and bows. It takes over slowly from the body to the skull, and in front it begins lower. The numbers in 'shape' were searched on the light meshes:
    with them the skin does not fold through itself in any pose of the gait. Where the wings are joined, all skin belongs to the body: so the wings stay seated when the head turns.
    """
    y0, long, front, back, zc, n1, n2, h0, h_long, h_front, h_back = shape
    y, z = V[:, 1], V[:, 2]
    one = lambda b: np.eye(len(B))[B.index(b)]
    k = (y + front * np.maximum(z - zc, 0) - back * np.maximum(zc - z, 0) - y0) / long
    n = np.interp(k, [0, 1 / 3, 2 / 3, 1], [0, n1, n2, 1])[:, None]
    h = ramp(y + np.where(z > face, h_front, h_back) * (z - face), h0, h0 + h_long)[:, None]
    W = (1 - h) * ((1 - n) * W + n * one("neck")) + h * one("head")
    return W / W.sum(1, keepdims=True)


DOVE_BEND = (0.1537, 0.0896, 0.9333, 0.9289, 0.0721, 0.4237, 0.7251, 0.1786, 0.0426, 1.0807, 0.4483)


def dove_weights(V, E):
    B = list(DOVE_BONES)
    W = np.zeros((len(V), len(B)))
    y = V[:, 1]
    low = ramp(y, 0.092, 0.064)
    W[:, B.index("root")], W[:, B.index("spine")] = low, 1 - low
    return bend_neck(B, relax(W, E, 0.5 * ramp(y, 0.125, 0.110), 14), V, DOVE_BEND, 0.096)


def bird_skin(parts, f, axis, steps, n, reach, thigh, eye, block, amount):
    """The light skin of a bird: rings from the tail to the beak, a short branch for each thigh, loops round the eyes."""
    whole = [q for q in parts if not q.cut]
    smooth = lambda P: field(whole, P)
    body = lambda P: field([q for q in whole if q.tag != "thigh"], P)
    C, g = along(axis, steps)
    T = np.gradient(C, axis=0)
    T[:, 0] = 0
    T = unit(T)
    for _ in range(26):
        T = unit(np.concatenate([T[:1], T[:-2] + 2 * T[1:-1] + T[2:], T[-1:]]))
    c = Cage(ray_rings(body, C, T, np.array([1.0, 0, 0]), n, reach))
    lap(f"{c.k} rings round the body")
    at, Y, z, hole, m = thigh
    q = np.stack([np.full(len(Y), at[0]), np.array(Y), np.broadcast_to(z, len(Y))], 1)
    own = [p for p in whole if p.tag == "thigh"]
    rim = c.hole(np.array(at), *hole)
    c.grow(rim, ray_rings(lambda P: field(own, P), q, np.tile([0, -1.0, 0], (len(Y), 1)), np.array([1.0, 0, 0]), m, 0.06, half=False), [0.0] * (len(Y) - 1) + [0.9], 1)
    E, R, X = eye
    c.eye(f, smooth, E, R, X, np.array([0, 0, 1.0]), block, 3, 1.12, ((0.62, 1.2, 0.5),))
    c.tidy()
    c.settle(smooth, 25, amount(c.V))
    return c


def build_dove(out, size=2048, orm=1024):
    parts = dove_parts()
    f = lambda P: field(parts, P)
    skin = bird_skin(
        parts,
        f,
        [
            [0, 0.1078, -0.115],
            [0, 0.1115, -0.090],
            [0, 0.116, -0.040],
            [0, 0.122, 0.020],
            [0, 0.140, 0.058],
            [0, 0.168, 0.082],
            [0, 0.192, 0.095],
            [0, 0.2085, 0.1040],
            [0, 0.2108, 0.1160],
            [0, 0.2103, 0.1295],
        ],
        [0.0065, 0.0085, 0.0112, 0.0112, 0.0092, 0.0078, 0.0064, 0.0050, 0.0045, 0.0035],
        28,
        0.075,
        ((0.0215, 0.078, 0.004), (0.0760, 0.0700, 0.0645, 0.0600), 0.004, (3, 3), 12),
        (DOVE_EYE, DOVE_EYE_R, [0.96, 0.10, 0.22]),
        (3, 3),
        lambda V: 0.5 - 0.4 * ramp(V[:, 1], 0.185, 0.200),
    )
    P, F = skin.V, skin.F
    E = edges_of(F, len(P))
    V, Q = dense(f, (-0.06, 0.05, -0.14), (0.06, 0.245, 0.14), 0.0013)
    flaws(V, Q, P, F)
    N = normals(P, F)
    lab, cuts = bird_labels(parts, P, F, N, lambda C: C[:, 1] + 0.35 * C[:, 2] > 0.2235, 0.083)
    uv, isle = unfold(P, F, lab, cuts)
    lap(f"{isle.max() + 1} islands of skin")
    L = Low()
    L.add(P, F, isle, uv, np.array([3.0, 1.0, 0.9, 0.9])[lab], dove_weights(P, E), 0, "body")
    highs = {"body": []}
    draft = RIG_ONLY
    one = lambda b: np.eye(len(DOVE_BONES))[list(DOVE_BONES).index(b)]
    if not draft:
        highs["body"].append(dove_body(parts, f, 0.0013, 2))
    wing = Wing(f, DOVE_WING, [0.001, 0.0095, 0.0156, 0.0148, 0.0116, 0.0085, 0.0060, 0.0040, 0.0025, 0.0015, 0.0005])
    for s, n in ((1, "L"), (-1, "R")):
        solid(L, highs, "wing_" + n, wing(s), (14, 15), (150, 120) if draft else (560, 900), dove_wing_paint, one("wing_" + n), (1.25, 0.3, 0.5), mesh=0, vs=WING_V)
    solid(L, highs, "tail", dove_tail, (16, 6), (120, 60) if draft else (760, 520), dove_tail_paint, one("tail"), (1.0, 0.3, 1.0), mesh=0, poles=(True, "flat"))
    dove_hard(L, highs)
    L.done()
    smooth_normals(L)
    draft or pack(L)
    reach = {g: 0.0014 for g in highs}
    reach.update({"body": 0.0036, "eye": 0.0006, "beak": 0.0008, "wing_L": 0.0032, "wing_R": 0.0032, "tail": 0.0024})
    rig(L, "dove", ("dove_plumage", "dove_beak_feet"), DOVE_BONES, out)
    if not draft:
        store(bake(L, highs, reach, size, orm, 0.035), out, "dove")


# ---- the rooster of the farmsteads outside the walls: a Levantine cock, 0.53 m to the top of its comb ----
COCK_BONES = {
    "root": (None, (0, 0, 0), (0, 0.05, 0)),
    "spine": ("root", (0, 0.245, -0.010), (0, 0.285, 0.080)),
    "neck": ("spine", (0, 0.2556, 0.0913), (0, 0.4480, 0.1120)),
    "head": ("neck", (0, 0.4480, 0.1120), (0, 0.4530, 0.1740)),
    "wing_L": ("spine", (0.0755, 0.2900, 0.0690), (0.060, 0.250, -0.100)),
    "wing_R": ("spine", (-0.0755, 0.2900, 0.0690), (-0.060, 0.250, -0.100)),
    "tail": ("spine", (0, 0.2920, -0.0920), (0, 0.400, -0.170)),
    "leg_L": ("root", (0.0400, 0.235, -0.002), (0.0385, 0.011, 0.006)),
    "leg_R": ("root", (-0.0400, 0.235, -0.002), (-0.0385, 0.011, 0.006)),
}
COCK_EYE, COCK_EYE_R = np.array([0.0170, 0.4620, 0.1330]), 0.0052


def cock_parts():
    L = []
    add = lambda tag, shape, k=0.0, cut=False: L.append(Part(tag, shape, k, cut))
    add(
        "trunk",
        Tube(
            [
                [0, 0.270, -0.096, 0.022, 0.025, 0.034],
                [0, 0.264, -0.070, 0.050, 0.047, 0.062],
                [0, 0.254, -0.024, 0.076, 0.070, 0.080],
                [0, 0.252, 0.028, 0.083, 0.080, 0.087],
                [0, 0.262, 0.068, 0.0725, 0.082, 0.090],
            ],
            n=2.05,
            dome=0.8,
        ),
        0.02,
    )
    add("trunk", Ball((0, 0.272, 0.088), (0.0560, 0.0800, 0.0740), rot(0.35)), 0.034)
    add(
        "neck",
        Tube(
            [
                [0, 0.292, 0.056, 0.070, 0.066, 0.074],
                [0, 0.318, 0.064, 0.0705, 0.069, 0.073],
                [0, 0.348, 0.076, 0.0580, 0.060, 0.0580],
                [0, 0.388, 0.090, 0.0425, 0.0440, 0.0395],
                [0, 0.424, 0.101, 0.0300, 0.0325, 0.0265],
                [0, 0.450, 0.110, 0.0215, 0.0240, 0.0205],
            ],
            dome=0.5,
        ),
        0.030,
    )
    add("head", Ball((0, 0.4560, 0.1215), (0.0185, 0.0205, 0.0270), rot(0.12)), 0.012)
    add("head", Ball((0, 0.4545, 0.1410), (0.0115, 0.0125, 0.0130)), 0.010)
    for s in (1, -1):
        add("head", Ball((s * 0.0125, 0.4485, 0.1270), (0.0070, 0.0085, 0.0130)), 0.008)  # cheek
        add("head", Ball((s * 0.0190, 0.4450, 0.1090), (0.0050, 0.0095, 0.0070), rot(0.2)), 0.005)  # lobe of the ear
        add("head", Ball((s * COCK_EYE[0], *COCK_EYE[1:]), np.array([1.15, 1.18, 1.24]) * COCK_EYE_R), 0.0035)  # lids
        add("head", Ball((s * (COCK_EYE[0] + 0.0056), *COCK_EYE[1:]), (0.0052, 0.0042, 0.0050)), 0.0006, True)
        add("thigh", Ball((s * 0.0420, 0.168, -0.002), (0.0330, 0.0620, 0.0440), rot(-0.12)), 0.030)
        add(
            "thigh",
            Tube(
                [
                    [s * 0.0420, 0.145, -0.002, 0.0255, 0.0300, 0.0300],
                    [s * 0.0415, 0.112, -0.004, 0.0165, 0.0185, 0.0190],
                    [s * 0.0412, 0.096, -0.005, 0.0120, 0.0130, 0.0135],
                ],
                dome=0.6,
            ),
            0.018,
        )
    return L


COCK_WING = [
    [0.0780, 0.0690, 0.2940, 0.0700, 0.2855, 0.0050, -0.0095],
    [0.0690, 0.0708, 0.2975, 0.0733, 0.2810, 0.0060, -0.0030],
    [0.0480, 0.0695, 0.3085, 0.0835, 0.2580, 0.0080, 0.0048],
    [0.0200, 0.0640, 0.3180, 0.0890, 0.2150, 0.0090, 0.0048],
    [-0.0120, 0.0610, 0.3160, 0.0870, 0.1995, 0.0085, 0.0035],
    [-0.0440, 0.0570, 0.3090, 0.0780, 0.1965, 0.0075, 0.0035],
    [-0.0740, 0.0520, 0.2970, 0.0640, 0.2030, 0.0065, 0.0045],
    [-0.1000, 0.0460, 0.2800, 0.0520, 0.2190, 0.0050, 0.0060],
    [-0.1180, 0.0410, 0.2650, 0.0440, 0.2380, 0.0032, 0.0080],
]
CWING_V = [0, 0.022, 0.060, 0.115, 0.185, 0.27, 0.365, 0.465, 0.57, 0.68, 0.79, 0.90, 1]
AMBER, GOLD, CLARET, NIGHT, BEETLE, BAY_, DOWN, FLESH = (
    np.array(x)
    for x in (
        [0.46, 0.125, 0.018],
        [0.62, 0.285, 0.055],
        [0.175, 0.028, 0.012],
        [0.0125, 0.0150, 0.0150],
        [0.0130, 0.0560, 0.0420],
        [0.330, 0.125, 0.042],
        [0.052, 0.042, 0.035],
        [0.440, 0.026, 0.026],
    )
)


def cock_body(parts, f, voxel, levels):
    V, Q = dense(f, (-0.11, 0.07, -0.14), (0.11, 0.50, 0.18), voxel)
    V = fair(V, Q, 3)
    for _ in range(levels):
        V, Q = refine(V, Q)
        E = edges_of(Q, len(V))
        V = relax(relax(V, E, 0.5, 1), E, -0.3, 1)
    N = normals(V, Q)
    tags = ["trunk", "neck", "head", "thigh"]
    D = tag_fields(parts, V, tags)
    W = {t: np.exp(-np.clip(D[t], 0, 1) / 0.012) for t in tags}
    tot = sum(W.values()) + 1e-9
    W = {t: w / tot for t, w in W.items()}
    O = np.ones(len(V))
    Z = 0 * O
    x, y, z = V.T
    sx = np.sign(x) * ramp(np.abs(x), 0.004, 0.03)
    back = ramp(z, 0.01, -0.05)
    way = {
        "trunk": np.stack([0.35 * sx * back, -0.30 - 0.75 * back * ramp(np.abs(x), 0.01, 0.05), -O], 1),
        "neck": np.stack([0.10 * sx, -O, -0.10 * O - 0.55 * ramp(z, 0.07, 0.02) * ramp(y, 0.37, 0.32)], 1),
        "head": np.stack([Z, -0.5 * O, -O], 1),
        "thigh": np.stack([Z, -O, -0.25 * O], 1),
    }
    fl = sum(W[k][:, None] * unit(v) for k, v in way.items())
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    fl = unit(relax(fl, E, 0.5, 8))
    fl = unit(fl - N * (fl * N).sum(1)[:, None])
    lap(f"rooster body: {len(V)} points")
    # The edge of the cape of the hackle: lower at the sides than at the breast.
    edge = pchip([-0.05, 0.015, 0.070, 0.110, 0.140], [0.334, 0.327, 0.318, 0.342, 0.364])
    cape = ramp(y - edge(z), 0.006, 0.034)
    saddle = ramp(z, 0.006, -0.022) * ramp(y, 0.262, 0.290) * (1 - cape)
    small = ramp(y, 0.400, 0.440)
    long = mix(mix(0.0165, 0.0440, np.maximum(cape, saddle)), 0.0120, small)
    wide = mix(mix(0.0066, 0.0042, np.maximum(cape, saddle)), 0.0024, small)
    base = mix(mix(0.0068, 0.0060, np.maximum(cape, saddle)), 0.0032, small)
    who, a, c, h, root = plumage(V, N, fl, base, long, wide)
    r, r2 = rng_of(who), rng_of(who, 5.0)
    ry, rz = root[:, 1], root[:, 2]
    fine = strands(V, fl, bend_of(V, E, fl), 0.0013, 11, 3.0)
    thin = strands(V, fl, bend_of(V, E, fl), 0.0034, 11, 9.0)
    inner = ramp(np.abs(c), 0.75, 0.15)
    of_cape = ramp(ry - edge(rz), 0.012, 0.036) > 0.5
    of_saddle = (rz < -0.004) & (ry > 0.274) & ~of_cape
    of_back = ~of_cape & ~of_saddle & (ry > 0.285) & (rz < 0.062)
    soft = cloud(V, 0.05, 3, 4.0) - 0.5
    high = ramp(ry, 0.33, 0.435)
    lit = np.clip(0.62 - 1.0 * np.abs(high - 0.46) + 0.5 * (r - 0.5) + 0.5 * ramp(-z, -0.10, -0.03), 0, 1)
    hack = mix(mix(CLARET * 1.6, AMBER, ramp(high + 0.35 * (r2 - 0.5) + 0.4 * ramp(-z, -0.10, -0.05), 0.0, 0.35)[:, None]), GOLD, (lit * ramp(a, 0.15, 0.7))[:, None])
    hack = mix(hack, np.array([0.05, 0.018, 0.010]), (inner * ramp(a, 0.55, 0.85) * ramp(high, 0.55, 0.1) * 0.75)[:, None])
    sad = mix(mix(AMBER, CLARET * 1.7, r[:, None] * 0.6), GOLD, (ramp(a, 0.25, 0.8) * (0.35 + 0.6 * r2))[:, None])
    sad = mix(sad, np.array([0.045, 0.016, 0.010]), (inner * ramp(a, 0.5, 0.8) * 0.45)[:, None])
    red = mix(CLARET, CLARET * 2.0, (0.5 * r + 0.5 * np.abs(c))[:, None])
    lace = np.maximum(ramp(np.abs(c), 0.70, 0.95), ramp(a, 0.86, 0.97))
    low = ramp(y, 0.235, 0.165)
    breast = mix(
        mix(NIGHT, BEETLE, (0.30 + 0.6 * r)[:, None] * (1 - 0.8 * low)[:, None]),
        np.array([0.105, 0.042, 0.020]),
        (lace * (0.42 + 0.55 * (r2 > 0.62)) * ramp(y, 0.205, 0.240))[:, None],
    )
    breast = mix(breast, DOWN, (np.maximum(low * 0.75, ramp(z, -0.045, -0.085) * 0.85))[:, None])
    col = np.where(of_cape[:, None], hack, np.where(of_saddle[:, None], sad, np.where(of_back[:, None], red, breast)))
    # Below the root of the tail the white fluff fades into the dark down of the belly.
    under = y + 0.010 * soft + 0.004 * (r - 0.5)
    vent = ramp(z + 0.008 * soft, -0.066, -0.090) * ramp(under, 0.326, 0.312)
    col = mix(col, mix(DOWN * 1.15, np.array([0.50, 0.47, 0.44]), ramp(under, 0.250, 0.298)[:, None]), (vent * 0.94)[:, None])
    col = col * np.exp(0.30 * soft + 0.34 * np.clip(fine, -1.2, 1.2) + 0.16 * np.clip(thin, -1, 1))[:, None] * (1 - 0.30 * np.exp(-(((a - 0.12) / 0.14) ** 2)))[:, None]
    # The bare face, the lobe of the ear.
    eye = np.linalg.norm((np.stack([np.abs(x), y, z], 1) - COCK_EYE) / [1, 1, 1.1], axis=1) / COCK_EYE_R
    q = np.hypot((z - 0.1330) / 0.0265, (y - 0.4545) / 0.0215)
    bare = ramp(q + 0.20 * (r - 0.5), 1.06, 0.92) * (W["head"] + W["neck"] > 0.5)
    pebble = np.clip(np.abs(cloud(V, 0.0020, 2, 7.0) - 0.5) * 4.5, 0, 1)
    lobe = ramp(np.linalg.norm((np.stack([np.abs(x), y, z], 1) - [0.0205, 0.4445, 0.1088]) / [1, 1.35, 1], axis=1), 0.0082, 0.0062)
    face = FLESH * (0.74 + 0.36 * pebble)[:, None]
    face = mix(face, np.array([0.20, 0.012, 0.014]), (ramp(eye, 2.1, 1.7) * 0.30)[:, None])
    col = mix(col, face, bare[:, None])
    col = mix(col, np.array([0.52, 0.33, 0.25]) * (0.75 + 0.35 * pebble)[:, None], (lobe * 0.9)[:, None])
    skin = np.maximum(bare, lobe)
    col = mix(col, np.array([0.33, 0.060, 0.045]), ramp(eye, 1.62, 1.40)[:, None])
    col = mix(col, np.array([0.055, 0.014, 0.012]), ramp(eye, 1.25, 1.12)[:, None])
    size = np.minimum(long * 0.045, 0.00105)
    h = (h * size + fine * 0.00010 + thin * 0.00012) * (1 - skin) + skin * (pebble - 0.5) * 0.00045 * ramp(eye, 1.25, 1.7)
    return V + N * h[:, None], Q, np.clip(col, 0.004, 0.8), 0.950 + 0.006 * np.clip(fine, -1, 1)


def cock_wing_feathers():
    F = []
    F += rows(7, (-0.020, 0.2080), (-0.040, 0.2560), (-0.098, 0.2110), (-0.1200, 0.2520), 0.0098, 0.0105, "flight", 0.0010)  # the bay triangle of the secondaries
    F += rows(6, (-0.030, 0.2620), (-0.040, 0.3020), (-0.100, 0.2580), (-0.1080, 0.2790), 0.0090, 0.0095, "flight", 0.0011)
    F += rows(8, (0.018, 0.2090), (0.000, 0.3130), (-0.030, 0.2000), (-0.0480, 0.3070), 0.0100, 0.0108, "covert", 0.0011)  # the blue-green bar
    F += rows(8, (0.034, 0.2180), (0.022, 0.3140), (-0.006, 0.2080), (-0.0200, 0.3120), 0.0095, 0.0100, "covert", 0.0010)
    F += rows(7, (0.048, 0.2300), (0.040, 0.3140), (0.014, 0.2230), (0.0040, 0.3130), 0.0090, 0.0092, "covert", 0.0010)  # the red shoulder
    F += rows(7, (0.060, 0.2420), (0.054, 0.3100), (0.030, 0.2330), (0.0240, 0.3120), 0.0080, 0.0082, "covert", 0.0009)
    F += rows(6, (0.072, 0.2580), (0.068, 0.3040), (0.045, 0.2480), (0.0420, 0.3090), 0.0072, 0.0074, "covert", 0.0008)
    F += rows(4, (0.082, 0.2720), (0.080, 0.2960), (0.061, 0.2640), (0.0590, 0.3010), 0.0068, 0.0068, "covert", 0.0007)
    return F


def cock_wing_paint(V, N, u, v):
    F = cock_wing_feathers()
    X = V[:, [2, 1]]
    who, a, c, h, rim = sheet(X, F)
    wide = np.array([0.009] + [f[2] for f in F])[who]
    L = np.array([0.05] + [np.linalg.norm(np.subtract(f[1], f[0])) for f in F])[who]
    group = np.concatenate([[3], np.repeat([0, 0, 1, 2, 3, 3, 3, 3], [7, 6, 8, 8, 7, 7, 6, 4])])[who]
    group = np.where((who == 0) & (V[:, 2] < -0.02), 0, group)  # the bare rim at the end of the wing is bay
    barb, shaft, split = vanes(a, c, L, wide, who)
    r = rng_of(who, 2.0)
    inner = N[:, 0] * np.sign(V[:, 0]) < -0.55
    bay = mix(BAY_, BAY_ * 0.55, r[:, None])
    bay = mix(bay, NIGHT * 1.5, (ramp(a, 0.86, 0.97) * 0.6)[:, None])
    steel = mix(np.array([0.016, 0.040, 0.058]), np.array([0.014, 0.058, 0.046]), r[:, None])
    steel = mix(steel, NIGHT, (ramp(a, 0.72, 0.95) * 0.8)[:, None])
    red = mix(CLARET, CLARET * 2.1, (0.35 * r + 0.65 * np.abs(c))[:, None])
    mid = mix(steel, red, (ramp(V[:, 1], 0.262, 0.292))[:, None])
    col = np.select([(group == k)[:, None] for k in (0, 1, 2, 3)], [bay, steel, mid, red]) * np.exp(0.22 * barb + 0.25 * (split - 0.5))[:, None]
    col = mix(col, col * 0.5, shaft[:, None] * 0.5) * mix(0.5, 1, ramp(rim, 0, 0.0016))[:, None]
    col = np.where(inner[:, None], np.array([0.050, 0.043, 0.038]) * (1 + 0.15 * barb)[:, None], col)
    return col, 0.948 + 0.006 * barb, np.where(inner, 0, 1) * (h * 0.62 + 0.00013 * shaft + 0.000045 * barb - 0.00025 * ramp(rim, 0.0013, 0))


def cock_fan(u, v):
    """The straight feathers of the tail: one closed fan that stands upright."""
    th = u * 2 * math.pi
    a, b = np.cos(th), np.sin(th)
    ang = 0.84 + a * np.interp(v, [0, 0.3, 1], [0.40, 0.48, 0.52])
    r = v * 0.128 * (1 - 0.26 * ramp(np.abs(a), 0.25, 1.0) * v**1.5) - 0.012
    w = 0.019 * (1 - 0.4 * v)
    t = np.interp(v, [0, 0.3, 0.8, 1], [0.0260, 0.0150, 0.0060, 0.0032])
    return np.stack([np.sign(b) * np.abs(b) ** 0.8 * t / 2, 0.2950 + np.sin(ang) * r + a * w * np.cos(0.84), -0.0890 - np.cos(ang) * r + a * w * np.sin(0.84)], 1)


def green(a, c, who, L, wide, rim):
    barb, shaft, split = vanes(a, c, np.full(len(a), L), np.full(len(a), wide), who)
    r = rng_of(who, 4.0)
    sheen = np.exp(-(((np.abs(c) - 0.45) / 0.28) ** 2)) * (0.55 + 0.45 * np.sin(a * 7 + who * 2.1))
    col = mix(NIGHT, BEETLE * 1.55, np.clip(0.30 + 0.75 * sheen + 0.2 * (r - 0.5), 0, 1)[:, None])
    col = mix(col, np.array([0.085, 0.046, 0.020]), (0.34 * np.exp(-(((np.abs(c) - 0.80) / 0.14) ** 2)) * ramp(a, 0.1, 0.5))[:, None])
    return mix(col * np.exp(0.30 * barb + 0.3 * (split - 0.5))[:, None], NIGHT * 0.6, shaft[:, None] * 0.5) * mix(0.5, 1, ramp(rim, 0, 0.0016))[:, None], barb, shaft


def cock_fan_paint(V, N, u, v):
    F = []
    base = np.array([-0.0890, 0.2950])
    for k in (6, 5, 4, 3, 2, 1, 0):
        ang = 0.84 + (k - 3) / 3.3 * 0.52
        F.append(
            (
                base + np.array([-math.cos(ang), math.sin(ang)]) * 0.008,
                base + np.array([-math.cos(ang), math.sin(ang)]) * (0.117 - 0.028 * (abs(k - 3) / 3) ** 1.5),
                0.0125,
                "flight",
                0.0010,
            )
        )
    who, a, c, h, rim = sheet(V[:, [2, 1]], F)
    col, barb, shaft = green(a, c, who, 0.11, 0.0125, rim)
    return col, 0.946 + 0.006 * barb, h * 0.6 + 0.00013 * shaft + 0.00005 * barb - 0.00025 * ramp(rim, 0.0013, 0)


SICKLES = [  # where each runs on the left side, half width
    (
        [
            [0.0055, 0.2960, -0.0780],
            [0.0100, 0.3570, -0.0990],
            [0.0135, 0.3900, -0.1300],
            [0.0165, 0.3920, -0.1680],
            [0.0195, 0.3580, -0.2010],
            [0.0220, 0.3060, -0.2180],
        ],
        0.0185,
    ),
    (
        [
            [0.0080, 0.2945, -0.0775],
            [0.0145, 0.3450, -0.0990],
            [0.0185, 0.3690, -0.1280],
            [0.0215, 0.3650, -0.1610],
            [0.0245, 0.3300, -0.1880],
            [0.0260, 0.2860, -0.2000],
        ],
        0.0178,
    ),
    (
        [
            [0.0105, 0.2905, -0.0755],
            [0.0180, 0.3320, -0.1010],
            [0.0222, 0.3440, -0.1270],
            [0.0255, 0.3340, -0.1550],
            [0.0282, 0.3020, -0.1770],
            [0.0295, 0.2660, -0.1850],
        ],
        0.0168,
    ),
    (
        [
            [0.0130, 0.2860, -0.0735],
            [0.0220, 0.3170, -0.1020],
            [0.0262, 0.3180, -0.1250],
            [0.0295, 0.3010, -0.1460],
            [0.0320, 0.2700, -0.1600],
            [0.0330, 0.2420, -0.1630],
        ],
        0.0152,
    ),
    (
        [
            [0.0145, 0.2820, -0.0715],
            [0.0250, 0.3020, -0.1010],
            [0.0295, 0.2960, -0.1190],
            [0.0325, 0.2760, -0.1340],
            [0.0345, 0.2490, -0.1420],
            [0.0350, 0.2290, -0.1450],
        ],
        0.0098,
    ),
    (
        [
            [0.0160, 0.2765, -0.0690],
            [0.0275, 0.2870, -0.0980],
            [0.0318, 0.2770, -0.1110],
            [0.0345, 0.2580, -0.1210],
            [0.0358, 0.2360, -0.1250],
            [0.0360, 0.2200, -0.1280],
        ],
        0.0082,
    ),
]


def sickle(P, w):
    P = np.asarray(P) + np.array([0, -0.004, -0.007]) * np.linspace(1, 0.4, len(P))[:, None]
    k = np.array([0.26, 0.66, 1.0, 0.96, 0.70, 0.16]) * w
    return path(P, [(t, q, q) for t, q in zip((0.0044, 0.0040, 0.0035, 0.0030, 0.0024, 0.0016), k)], side=(1, 0, 0))


def sickle_paint(V, N, u, v, who=1, L=0.2, wide=0.01):
    c = np.sin(u * 2 * math.pi)
    out = np.full(len(V), float(who))
    col, barb, shaft = green(v, c, out, L, wide, (1 - np.abs(c)) * wide)
    col = mix(np.array([0.20, 0.18, 0.165]), col, ramp(v, 0.02, 0.12)[:, None])
    return col, 0.946 + 0.006 * barb, 0.00018 * shaft + 0.00006 * barb - 0.00016 * np.abs(c) ** 3


COMB = dict(
    z=[0.160, 0.151, 0.1415, 0.1325, 0.1235, 0.1145, 0.1055, 0.0965, 0.0880, 0.0800, 0.0730, 0.0665, 0.0610],
    tip=[0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    top=[0.4660, 0.5030, 0.4930, 0.5210, 0.5040, 0.5330, 0.5070, 0.5320, 0.5055, 0.5220, 0.5000, 0.5080, 0.4880],
    low=[0.4555, 0.4600, 0.4660, 0.4690, 0.4705, 0.4705, 0.4690, 0.4680, 0.4690, 0.4720, 0.4760, 0.4800, 0.4825],
)


def comb(u, v):
    """An upright comb with six points that lean back, thick at its root."""
    n = len(COMB["z"]) - 1
    q = np.clip(v * n, 0, n)
    i = np.arange(n + 1)
    z, low = np.interp(q, i, COMB["z"]), np.interp(q, i, COMB["low"])
    k = np.clip(q.astype(int), 0, n - 1)
    t = q - k
    T = np.array(COMB["top"])
    P = np.array(COMB["tip"])
    up = P[k + 1] > P[k]
    e = np.where(up, t**1.05, 1 - (1 - t) ** 1.05)
    top = T[k] + (T[k + 1] - T[k]) * e
    lean = np.where(up, e, 1 - e) * 0.0085 * np.interp(v, [0, 0.2, 1], [0.3, 1, 1])
    th = u * 2 * math.pi
    s, c = np.sin(th), np.cos(th)
    y = (1 - s) / 2
    h = 1 - y
    wide = np.interp(h, [0, 0.30, 0.75, 1], [0.0064, 0.0044, 0.0028, 0.0011]) * np.interp(v, [0, 0.1, 0.85, 1], [0.6, 1, 1, 0.5])
    x = c * wide * np.where(np.abs(s) > 0.95, 0.4, 1.15)
    return np.stack([x + 0.0008 * np.sin(v * 9) * h, low + (top - low) * h, z - lean * h**1.5], 1)


def comb_paint(V, N, u, v):
    p = np.clip(np.abs(cloud(V, 0.0019, 2, 5.0) - 0.5) * 4.5, 0, 1)
    f = cloud(V, 0.016, 2, 2.0) - 0.5
    h = (1 + np.sin(u * 2 * math.pi)) / 2
    return FLESH * (np.exp(0.45 * f) * (0.74 + 0.34 * p) * mix(0.82, 1.12, h))[:, None], 0.938 + 0 * v, (p - 0.5) * 0.00034


def wattle(s):
    P = [
        [s * 0.0085, 0.4470, 0.1410],
        [s * 0.0100, 0.4380, 0.1455],
        [s * 0.0108, 0.4270, 0.1480],
        [s * 0.0112, 0.4160, 0.1485],
        [s * 0.0110, 0.4075, 0.1475],
        [s * 0.0106, 0.4030, 0.1462],
    ]
    return path(
        P, [(0.0042, 0.0075, 0.0065), (0.0038, 0.0098, 0.0085), (0.0036, 0.0118, 0.0100), (0.0034, 0.0115, 0.0100), (0.0028, 0.0080, 0.0074), (0.0012, 0.0028, 0.0028)]
    )


T2 = ("tip", "tip")


def cock_hard(L, highs):
    B = list(COCK_BONES)
    one = lambda b: np.eye(len(B))[B.index(b)]
    solid(L, highs, "comb", comb, (8, 24), (72, 720), comb_paint, one("head"), 1.7, poles=(True, "tip"))
    beak = path(
        [[0, 0.4555, 0.1400], [0, 0.4560, 0.1480], [0, 0.4560, 0.1560], [0, 0.4545, 0.1635], [0, 0.4515, 0.1695], [0, 0.4465, 0.1735]],
        [(0.0074, 0.0070, 0.0070), (0.0078, 0.0082, 0.0078), (0.0062, 0.0068, 0.0060), (0.0044, 0.0052, 0.0040), (0.0028, 0.0034, 0.0026), (0.0008, 0.0010, 0.0010)],
    )

    def horn(V, N, u, v):
        si = np.sin(u * 2 * math.pi)
        line = np.exp(-(((si + 0.22) / 0.10) ** 2)) * ramp(v, 0.22, 0.34) * ramp(v, 0.97, 0.85)
        slit = np.exp(-(((V[:, 2] - 0.1535) / 0.0028) ** 2 + ((V[:, 1] - 0.4592) / 0.0009) ** 2)) * ramp(np.abs(V[:, 0]), 0.0015, 0.003)
        g = cloud(V * [1, 1, 0.25], 0.003, 2, 3.0) - 0.5
        c = mix(np.array([0.46, 0.27, 0.095]), np.array([0.17, 0.085, 0.035]), np.clip(ramp(si, 0.1, 1) * 0.55 + 0.7 * g, 0, 1)[:, None])
        return mix(c, np.array([0.05, 0.020, 0.014]), np.maximum(line * 0.85, slit)[:, None]), 0.936 - 0 * v, -0.00035 * line - 0.0003 * slit + 0.0001 * g

    solid(L, highs, "beak", beak, (8, 5), (96, 170), horn, one("head"), 2.4, poles=T2)
    for s, n in ((1, "L"), (-1, "R")):
        leg = one("leg_" + n)
        eyeball(
            L,
            highs,
            COCK_EYE * [s, 1, 1],
            COCK_EYE_R,
            [s * 0.95, 0.10, 0.28],
            [0, 0, 1.0],
            one("head"),
            bird_eye([0.50, 0.155, 0.020], [0.05, 0.012, 0.010]),
            nu=10,
            rings=(0.30, 0.72, 1.15, 1.75, 2.5),
            dens=3.2,
        )
        solid(L, highs, "wattle", wattle(s), (8, 6), (90, 170), comb_paint, one("head"), 1.5, poles=T2)
        x = s * 0.0412
        shin = path(
            [
                [x, 0.1120, -0.0050],
                [x, 0.0900, -0.0070],
                [x * 0.985, 0.0600, -0.0090],
                [x * 0.955, 0.0300, -0.0060],
                [x * 0.94, 0.0120, 0.0010],
                [x * 0.935, 0.0065, 0.0045],
            ],
            [(0.0096, 0.0104, 0.0104), (0.0088, 0.0100, 0.0102), (0.0078, 0.0090, 0.0094), (0.0078, 0.0088, 0.0088), (0.0088, 0.0094, 0.0092), (0.0064, 0.0064, 0.0064)],
        )
        plate = scales(None, [0.56, 0.345, 0.135], [0.23, 0.105, 0.045], 0.0058)

        def hide(V, N, u, v, fn=shin):
            c, line = plate(v * fn.long, u)
            g = cloud(V, 0.012, 2, 6.0) - 0.5
            return c * np.exp(0.5 * g)[:, None], 0.936 + 0 * v, 0.00034 * (1 - line) - 0.00034

        solid(L, highs, "shin", shin, (8, 9), (80, 200), hide, leg, 1.3, poles=T2)
        spur = path(
            [[x * 0.93, 0.0440, -0.0120], [x * 0.86, 0.0445, -0.0190], [x * 0.80, 0.0470, -0.0265], [x * 0.77, 0.0520, -0.0330]], [0.0046, 0.0038, 0.0025, 0.0006]
        )
        solid(
            L,
            highs,
            "spur",
            spur,
            (5, 2),
            (48, 80),
            lambda V, N, u, v: (mix(np.array([0.40, 0.24, 0.10]), np.array([0.13, 0.075, 0.045]), ramp(v, 0.35, 1.0)[:, None]), 0.936 + 0 * v, 0 * v),
            leg,
            1.2,
            poles=T2,
        )
        fx = x * 0.94
        for i, (ang, far) in enumerate(((-0.52, 0.050), (0.03, 0.061), (0.56, 0.049), (math.pi - 0.25, 0.029))):
            dx, dz = math.sin(ang * s), math.cos(ang)
            at = lambda t, y: [fx + dx * far * t, y, 0.0040 + dz * far * t]
            toe = path(
                [at(-0.04, 0.0082), at(0.20, 0.0074), at(0.48, 0.0062), at(0.74, 0.0056), at(0.86, 0.0050), at(1.06, 0.0016)],
                [
                    (0.0062, 0.0066, 0.0082),
                    (0.0054, 0.0056, 0.0074),
                    (0.0048, 0.0050, 0.0062),
                    (0.0046, 0.0048, 0.0056),
                    (0.0028, 0.0034, 0.0042),
                    (0.0006, 0.0008, 0.0014),
                ],
                side=(dz, 0, -dx),
            )

            def ground(u, v, toe=toe):
                P = toe(u, v)
                P[:, 1] = np.maximum(P[:, 1] - 0.0008, 0)
                return P  # each sole rests flat on the ground

            def skin(V, N, u, v, toe=toe):
                c, line = plate(v * toe.long * 0.85, u)
                nail = ramp(v, 0.765, 0.80)
                return mix(c, np.array([0.20, 0.125, 0.075]), nail[:, None]), 0.936 + 0 * v, (0.00030 * (1 - line) - 0.00030) * (1 - nail) * ramp(V[:, 1], 0.0003, 0.002)

            solid(L, highs, f"toe{i}", ground, (5, 4), (60, 150), skin, leg, 1.2, poles=T2)


COCK_BEND = (0.3198, 0.1938, 1.0294, 0.579, 0.0878, 0.3959, 0.9552, 0.3964, 0.053, 1.5605, 0.9884)


def cock_weights(V, E):
    B = list(COCK_BONES)
    W = np.zeros((len(V), len(B)))
    x, y, z = V.T
    one_of = lambda b: np.eye(len(B))[B.index(b)]

    def give(b, w):
        W[:, B.index(b)] += w

    # When it pecks, the body turns far over legs that stand still. So all skin gives way from the same height down, not only the thighs.
    low, left = ramp(y, 0.225, 0.106), ramp(x, -0.028, 0.028)
    give("leg_L", low * left)
    give("leg_R", low * (1 - left))
    W = relax(W + np.outer(1 - low, one_of("spine")), E, 0.5 * ramp(y, 0.300, 0.260) * ramp(y, 0.118, 0.165), 14)
    return bend_neck(B, W, V, COCK_BEND, 0.112)


def build_rooster(out, size=2048, orm=1024):
    parts = cock_parts()
    f = lambda P: field(parts, P)
    skin = bird_skin(
        parts,
        f,
        [
            [0, 0.270, -0.104],
            [0, 0.264, -0.074],
            [0, 0.254, -0.020],
            [0, 0.254, 0.035],
            [0, 0.284, 0.066],
            [0, 0.330, 0.076],
            [0, 0.385, 0.090],
            [0, 0.425, 0.1015],
            [0, 0.450, 0.1120],
            [0, 0.4555, 0.1300],
            [0, 0.4545, 0.1500],
        ],
        [0.013, 0.017, 0.0205, 0.0200, 0.0180, 0.0170, 0.0143, 0.0098, 0.0062, 0.0062, 0.0055],
        28,
        0.13,
        ((0.0420, 0.165, -0.002), (0.1450, 0.1300, 0.1160, 0.1030, 0.0930), -0.003, (3, 3), 12),
        (COCK_EYE, COCK_EYE_R, [0.95, 0.10, 0.28]),
        (3, 3),
        lambda V: 0.5 - 0.4 * ramp(V[:, 1], 0.425, 0.445),
    )
    P, F = skin.V, skin.F
    E = edges_of(F, len(P))
    V, Q = dense(f, (-0.11, 0.07, -0.14), (0.11, 0.50, 0.18), 0.0024)
    flaws(V, Q, P, F, 4000)
    N = normals(P, F)
    lab, cuts = bird_labels(parts, P, F, N, lambda C: C[:, 1] + 0.30 * C[:, 2] > 0.4620, 0.150)
    uv, isle = unfold(P, F, lab, cuts)
    lap(f"{isle.max() + 1} islands of skin")
    B = list(COCK_BONES)
    one = lambda b: np.eye(len(B))[B.index(b)]
    L = Low()
    L.add(P, F, isle, uv, np.array([3.25, 1.0, 0.9, 0.9])[lab], cock_weights(P, E), 0, "body")
    highs = {"body": []}
    draft = RIG_ONLY
    if not draft:
        highs["body"].append(cock_body(parts, f, 0.0024, 2))
    wing = Wing(f, COCK_WING, [0.002, 0.008, 0.013, 0.0145, 0.013, 0.010, 0.007, 0.004, 0.001])
    for s, n in ((1, "L"), (-1, "R")):
        solid(L, highs, "wing_" + n, wing(s), (14, 12), (150, 120) if draft else (560, 800), cock_wing_paint, one("wing_" + n), (1.1, 0.3, 0.5), mesh=0, vs=CWING_V)
    solid(L, highs, "fan", cock_fan, (14, 6), (120, 60) if draft else (640, 420), cock_fan_paint, one("tail"), (0.9, 0.3, 0.8), mesh=0, poles=(True, "flat"), even=True)
    for s in (1, -1):
        for i, (P_, w) in enumerate(SICKLES):
            fn = sickle(np.array(P_) * [s, 1, 1], w)
            solid(
                L,
                highs,
                f'sickle{i}{"LR"[s < 0]}',
                fn,
                (4, 12),
                (120, 300),
                lambda V, N, u, v, i=i, s=s, fn=fn, w=w: sickle_paint(V, N, u, v, 2 * i + (s > 0) + 1, fn.long, w),
                one("tail"),
                0.95,
                mesh=0,
                poles=(True, "tip") if i > 3 else T2,
            )
    cock_hard(L, highs)
    L.done()
    smooth_normals(L)
    draft or pack(L, 0.0022)
    reach = {g: 0.0050 if g[:6] == "sickle" else 0.0028 for g in highs}
    reach.update({"body": 0.0058, "eye": 0.0006, "beak": 0.0012, "wing_L": 0.0042, "wing_R": 0.0042, "fan": 0.0060, "spur": 0.0022})
    rig(L, "rooster", ("rooster_plumage", "rooster_beak_feet"), COCK_BONES, out)
    if not draft:
        store(bake(L, highs, reach, size, orm, 0.06), out, "rooster")


# ---- one job in one run of Blender: the dense head or the dense body of the goat, or a whole animal ----
def main():
    job, folder, size = sys.argv[sys.argv.index("--") + 1 :][:3]
    size = int(size)
    clear()
    if job in ("goat-head", "goat-body"):
        which = job[5:]
        parts = goat_parts() + ear_parts()
        # The head has finer hair, so its grid is finer too: the distance of the points, and the width of a hair.
        grid, hair = (0.0021, 0.0010) if which == "head" else (0.0052, 0.0024)
        V, Q, c, r = goat_high(which, parts, lambda P: field(parts, P, goat_extra), grid, hair)
        np.savez(f"{folder}/{job}.npz", V=V.astype(F4), Q=Q.astype(np.int32), c=c.astype(F4), r=r.astype(F4))
    elif job == "goat":
        highs = {"coat": []}
        for which in () if RIG_ONLY else ("head", "body"):
            q = np.load(f"{folder}/goat-{which}.npz")
            highs["coat"].append((q["V"].astype(float), q["Q"].astype(np.int64), q["c"], q["r"]))
        build_goat(folder, highs, size, size // 2)
    else:
        {"dove": build_dove, "rooster": build_rooster}[job](folder, size, size // 2)


# Blender ends with 0 even when a script fails, so the last line tells that the work is done.
main()
print("FORGED", flush=True)
`;

// ---------------------------------------------------------------------------
// The part that runs in Node
// ---------------------------------------------------------------------------

const running = new Set();

/** Runs Blender without its window and gives what it wrote. */
function blender(args, { show = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(BLENDER, ['--background', '--factory-startup', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(child);
    let text = '';
    const read = (chunk) => {
      text += chunk;
      if (show) for (const line of String(chunk).split('\n')) if (/^\[ *[\d.]+ s\]/.test(line)) console.log(`  ${line}`);
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (error) => reject(new Error(`Cannot start Blender (${BLENDER}). Set BLENDER_BIN to the program of Blender ${VERSION}. ${error.message}`)));
    child.on('close', (code) => {
      running.delete(child);
      if (code === 0) resolve(text);
      else reject(new Error(`Blender ended with ${code}:\n${text.slice(-4000)}`));
    });
  });
}

async function forge(script, job, dir, size, threads, extra = []) {
  const text = await blender(['--threads', String(threads), '--python', script, '--', job, dir, String(size), ...extra], { show: true });
  if (!text.includes('\nFORGED')) throw new Error(`${job}: the sculpt was not finished:\n${text.slice(-4000)}`);
}

/** The three images that both materials share: colour, normal, and one with occlusion in red and roughness in green. */
async function develop(kind, dir) {
  const files = await fs.readdir(dir);
  const baked = async (map) => {
    const name = files.find((file) => file.startsWith(`${kind}_${map}_`));
    const size = Number(/_(\d+)\.raw$/.exec(name)[1]);
    const data = await fs.readFile(path.join(dir, name));
    return { data, size, channels: data.length / size / size };
  };
  const open = ({ data, size, channels }) => sharp(data, { raw: { width: size, height: size, channels } });
  const [albedo, normal, rough, shade] = await Promise.all(['albedo', 'normal', 'rough', 'ao'].map(baked));
  const soft = await open(shade).blur(0.8).extractChannel(0).raw().toBuffer();
  const { shade: floor } = ANIMALS[kind];
  // The coat of every animal of the site has a roughness of 0.85 to 0.95. Compression makes single pixels lighter or darker beside a strong contrast. So the coat
  // stays a little below the upper limit, and it is rougher only where pixels lose most: beside the wet eyes, and in clefts that are much darker than what is round them.
  const wet = (value) => value < 128;
  const eyes = { ...rough, data: Buffer.from(rough.data.map((value) => (wet(value) ? 255 : 0))) };
  const [beside, wide] = await Promise.all([[eyes, 3], [shade, 3]].map(([image, reach]) => open(image).blur(reach).extractChannel(0).raw().toBuffer()));
  const orm = Buffer.alloc(soft.length * 3);
  for (let i = 0; i < soft.length; i++) {
    const [value, depth] = [rough.data[i], ((wide[i] - soft[i]) * (255 - floor)) / 255];
    orm[i * 3] = floor + (soft[i] * (255 - floor)) / 255;
    orm[i * 3 + 1] = wet(value) ? value : beside[i] > 2 ? 250 : Math.min(value, 236) + Math.min(14, 0.6 * Math.max(0, depth - 14));
  }
  const webp = { quality: 96, smartSubsample: true, effort: 5 };
  return Promise.all([
    open(albedo).webp(webp).toBuffer(),
    open(normal).webp({ nearLossless: true, quality: 60, effort: 5 }).toBuffer(),
    open({ data: orm, size: shade.size, channels: 3 }).webp(webp).toBuffer(),
  ]);
}

/** Plain images in place of the bake. They have a faint grid, because the compiler drops a texture of one colour, and the map with it. */
const grey = () => Promise.all([[150, 150, 150], [128, 128, 240], [240, 225, 0]].map((colour) => {
  const data = Buffer.from(Array.from({ length: 64 * 64 }, (_, i) => colour.map((x) => ((i >> 2) + (i >> 8)) % 2 ? x : Math.max(0, x - 14))).flat());
  return sharp(data, { raw: { width: 64, height: 64, channels: 3 } }).webp({ lossless: true }).toBuffer();
}));

/** Puts the images, the licence and the settings of the materials into the GLB of Blender. */
async function writeMaster(kind, dir, images, file) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(path.join(dir, `${kind}.glb`));
  document.createExtension(EXTTextureWebP).setRequired(true);
  const [albedo, normal, orm] = ['albedo', 'normal', 'orm'].map((map, i) => document.createTexture(`${kind}_${map}`).setMimeType('image/webp').setURI(`${kind}_${map}.webp`).setImage(images[i]));
  for (const material of document.getRoot().listMaterials()) {
    // The compiler joins two materials that are equal, so horns, claws and beaks differ a little from the coat.
    const hard = /horn|beak/.test(material.getName());
    material.setDoubleSided(false).setMetallicFactor(0).setRoughnessFactor(1).setBaseColorFactor([1, 1, 1, 1]);
    material.setBaseColorTexture(albedo).setNormalTexture(normal).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm);
    material.setNormalScale(hard ? 0.9 : 1).setOcclusionStrength(hard ? 0.8 : 0.9);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) {
      info.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
    }
  }
  Object.assign(document.getRoot().getAsset(), { copyright: COPYRIGHT, generator: GENERATOR });
  const glb = await io.writeBinary(document);
  // The finished file takes the place of the old one in a single step.
  await fs.writeFile(`${file}.part`, glb);
  await fs.rename(`${file}.part`, file);
  const triangles = document.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives()).reduce((n, prim) => n + prim.getIndices().getCount() / 3, 0);
  console.log(`${path.basename(file)}: ${triangles} triangles, ${(glb.length / 1048576).toFixed(2)} MB`);
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: 'string' }, draft: { type: 'boolean' }, mesh: { type: 'string' } } });
  const wanted = values.only ? values.only.split(',').map((kind) => kind.trim()) : Object.keys(ANIMALS);
  const unknown = wanted.filter((kind) => !ANIMALS[kind]);
  if (unknown.length) throw new Error(`Unknown animal: ${unknown.join(', ')}. Known are: ${Object.keys(ANIMALS).join(', ')}`);
  const version = /^Blender (\S+)/m.exec(await blender(['--version']))?.[1];
  if (version !== VERSION) throw new Error(`This is Blender ${version}. The models are made with Blender ${VERSION}: set BLENDER_BIN to that program.`);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-'));
  const stop = () => {
    for (const child of running) child.kill();
    return fs.rm(dir, { recursive: true, force: true });
  };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void stop().finally(() => process.exit(130)));
  try {
    const script = path.join(dir, 'sculpt.py');
    await fs.writeFile(script, SCULPT);
    const size = values.draft ? 1024 : 2048;
    const threads = Math.max(1, os.availableParallelism() - 1);
    if (values.mesh) await fs.mkdir(values.mesh, { recursive: true });
    for (const kind of wanted) {
      const started = Date.now();
      const file = path.join(values.mesh ?? MODELS, `${ANIMALS[kind].asset}.glb`);
      console.log(`${kind}:`);
      if (kind === 'goat' && !values.mesh) await Promise.all(['goat-head', 'goat-body'].map((job) => forge(script, job, dir, size, Math.ceil(threads / 2))));
      await forge(script, kind, dir, size, threads, values.mesh ? ['rig-only'] : []);
      await writeMaster(kind, dir, values.mesh ? await grey() : await develop(kind, dir), file);
      console.log(`  done in ${((Date.now() - started) / 1000).toFixed(0)} s`);
    }
  } finally {
    await stop();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

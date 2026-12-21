#!/usr/bin/env node
/**
 * Bake true 3D Cycles-rendered tangent-space Normal + RGBA ORM+Height maps for
 * parametric masonry textures using Baku (headless Blender 5.3 daemon, CPU Cycles).
 *
 * Reads exact pixel-measured block grids from scripts/baku/masonry-grids.json
 * (produced by scripts/baku/measure-masonry-grid.mjs), constructs seamless
 * wrapped 3D sculpted stone geometry in Blender, bakes raw 16-bit linear passes,
 * and composites final 1024x1024 WebPs into public/textures/.
 *
 * Outputs:
 *   public/textures/jerusalem-limestone-ashlar-normal.webp
 *   public/textures/jerusalem-limestone-ashlar-ormh.webp
 *   public/textures/courtyard-pavement-normal.webp
 *   public/textures/courtyard-pavement-ormh.webp
 *   <tmpdir>/baku-qa/ (2x2 contact sheets, alignment overlays, Cycles raking previews)
 *
 * Usage:
 *   node scripts/baku/bake-masonry-pbr.mjs [--only=limestone|pavement] [--size=1024] [--keep-tmp]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GRIDS_PATH = path.join(ROOT, 'scripts/baku/masonry-grids.json');
const TEX_DIR = path.join(ROOT, 'public/textures');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'baku-qa');
const SESSION = 'bake-masonry';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    size: { type: 'string', default: '1024' },
    'keep-tmp': { type: 'boolean', default: false },
  },
  strict: true,
});
const BAKE_SIZE = Number(opts.size);
if (!Number.isInteger(BAKE_SIZE) || BAKE_SIZE < 64 || BAKE_SIZE > 2048) {
  throw new Error(`Invalid --size=${opts.size}`);
}

/** Deterministic PRNG (Mulberry32) so bakes are 100% reproducible. */
function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Wrap-safe subtle periodic chisel/weather wave (meters), identical across tile seams. */
function periodicWave(x, y, W, H, amp) {
  const u = (x / W) * Math.PI * 2;
  const v = (y / H) * Math.PI * 2;
  return amp * (
    0.45 * Math.sin(u * 5 + v * 3) * Math.cos(u * 2 - v * 4) +
    0.35 * Math.sin(u * 11 - v * 7) +
    0.20 * Math.cos(u * 17 + v * 13)
  );
}

/**
 * Helper to accumulate triangles/quads with per-vertex roughness attribute and explicit
 * split normals per bevel ring so flat planes and chamfered edges stay crisp.
 */
function createMeshBuilder() {
  const verts = [];
  const faces = [];
  const roughs = [];
  const smooth = [];

  const addVert = (x, y, z, r) => {
    const idx = verts.length;
    verts.push([+x.toFixed(6), +y.toFixed(6), +z.toFixed(6)]);
    roughs.push(+r.toFixed(4));
    return idx;
  };

  /** Add a flat-shaded quad (duplicated corners so face normals never bleed across bevels). */
  const addFlatQuad = (p0, p1, p2, p3, r) => {
    const a = addVert(p0[0], p0[1], p0[2], r);
    const b = addVert(p1[0], p1[1], p1[2], r);
    const c = addVert(p2[0], p2[1], p2[2], r);
    const d = addVert(p3[0], p3[1], p3[2], r);
    faces.push([a, b, c, d]);
    smooth.push(false);
  };

  const addFlatTri = (p0, p1, p2, r) => {
    const a = addVert(p0[0], p0[1], p0[2], r);
    const b = addVert(p1[0], p1[1], p1[2], r);
    const c = addVert(p2[0], p2[1], p2[2], r);
    faces.push([a, b, c]);
    smooth.push(false);
  };

  /** Add a smooth-shaded quad referencing already-created welded vertex indices. */
  const addSmoothQuadIdx = (a, b, c, d) => {
    faces.push([a, b, c, d]);
    smooth.push(true);
  };

  /** Add a smooth-shaded triangle referencing already-created welded vertex indices. */
  const addSmoothTriIdx = (a, b, c) => {
    faces.push([a, b, c]);
    smooth.push(true);
  };

  /** Connect two equal-length CCW 3D rings with flat-shaded bevel quads. */
  const addRingBand = (outerRing, innerRing, r) => {
    const n = outerRing.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      addFlatQuad(outerRing[i], outerRing[j], innerRing[j], innerRing[i], r);
    }
  };

  return { verts, faces, roughs, smooth, addVert, addFlatQuad, addFlatTri, addSmoothQuadIdx, addSmoothTriIdx, addRingBand };
}

/** Build 3D Herodian drafted ashlar blocks with exact grid alignment + seamless edge wrap. */
function buildLimestoneMesh(grid) {
  const [W, H] = grid.worldSizeM;
  const maxZ = 0.040;
  const padX = 0.45;
  const padY = 0.45;
  const mb = createMeshBuilder();

  // Recessed mortar bed plane covering tile + padding
  mb.addFlatQuad([-padX * 2, -padY * 2, 0], [W + padX * 2, -padY * 2, 0], [W + padX * 2, H + padY * 2, 0], [-padX * 2, H + padY * 2, 0], 0.98);

  const halfMW = grid.mortarHalfU * W;
  const halfMH = grid.mortarHalfV * H;
  const marginW = grid.draftMarginU * W;
  const marginH = grid.draftMarginV * H;

  const rectRing = (x0, y0, x1, y1, zFn) => [
    [x0, y0, zFn(x0, y0)],
    [x1, y0, zFn(x1, y0)],
    [x1, y1, zFn(x1, y1)],
    [x0, y1, zFn(x0, y1)],
  ];

  let blockCount = 0;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      for (const b of grid.blocks) {
        // Map image Y (0 top -> 1 bottom) into Blender world Y (H top -> 0 bottom)
        const bx0 = (b.x0 + ox) * W + halfMW;
        const bx1 = (b.x1 + ox) * W - halfMW;
        const byBot = (1 - (b.y1 + oy)) * H + halfMH;
        const byTop = (1 - (b.y0 + oy)) * H - halfMH;

        if (bx1 < -padX || bx0 > W + padX || byTop < -padY || byBot > H + padY) continue;
        blockCount++;

        // Canonical block seed modulo tile repeats so wrapped copies have identical height & roughness!
        const jH = hash2(b.row, b.col);
        const jR = hash2(b.row + 97, b.col + 53);
        const jT = hash2(b.row + 19, b.col + 131);

        const baseZ = 0.0;
        const lipZ = 0.0115 + (jH - 0.5) * 0.0014;
        const creaseZ = 0.0125 + (jH - 0.5) * 0.0016;
        const bossZ = 0.0315 + (jH - 0.5) * 0.0042;
        const tiltX = (jT - 0.5) * 0.0020;
        const tiltY = (hash2(b.row + 41, b.col + 17) - 0.5) * 0.0018;
        const cx = (bx0 + bx1) * 0.5;
        const cy = (byBot + byTop) * 0.5;

        const rMargin = 0.91 + (jR - 0.5) * 0.04;
        const rBevel = 0.88 + (jR - 0.5) * 0.04;
        const rBoss = 0.81 + (jR - 0.5) * 0.07;

        // Ring coordinates:
        // r0 = outer mortar base
        // r1 = outer chamfer lip (slight 10mm chamfer rising out of mortar)
        // r2 = inner drafted border crease (exact measured draftMargin from seam center)
        // r3 = boss inner bevel top (38mm inward bevel rising cleanly to Herodian boss)
        const lipInX = Math.min(0.016, (marginW - halfMW) * 0.25);
        const lipInY = Math.min(0.016, (marginH - halfMH) * 0.25);
        const creaseInX = Math.max(lipInX + 0.010, marginW - halfMW);
        const creaseInY = Math.max(lipInY + 0.010, marginH - halfMH);
        const bossInX = creaseInX + 0.042;
        const bossInY = creaseInY + 0.042;

        const waveBoss = (x, y) =>
          bossZ + tiltX * (x - cx) / Math.max(0.1, bx1 - bx0) + tiltY * (y - cy) / Math.max(0.1, byTop - byBot) + periodicWave(x, y, W, H, 0.0016);
        const waveMargin = (x, y, z) => z + periodicWave(x, y, W, H, 0.0008);

        const r0 = rectRing(bx0, byBot, bx1, byTop, () => baseZ);
        const r1 = rectRing(bx0 + lipInX, byBot + lipInY, bx1 - lipInX, byTop - lipInY, (x, y) => waveMargin(x, y, lipZ));
        const r2 = rectRing(bx0 + creaseInX, byBot + creaseInY, bx1 - creaseInX, byTop - creaseInY, (x, y) => waveMargin(x, y, creaseZ));
        const r3 = rectRing(bx0 + bossInX, byBot + bossInY, bx1 - bossInX, byTop - bossInY, waveBoss);

        // Outer mortar-to-margin chamfer
        mb.addRingBand(r0, r1, rMargin);
        // Flat chiselled drafted border margin
        mb.addRingBand(r1, r2, rMargin);
        // Crisp Herodian inner bevel (~25-30 deg slope catching raking sun)
        mb.addRingBand(r2, r3, rBevel);

        // Subdivided 3x2 welded smooth boss face so crowning rolls smoothly without facet creases
        const sx0 = bx0 + bossInX;
        const sx1 = bx1 - bossInX;
        const sy0 = byBot + bossInY;
        const sy1 = byTop - bossInY;
        const nx = 3;
        const ny = 2;
        const vGrid = [];
        for (let iy = 0; iy <= ny; iy++) {
          const row = [];
          for (let ix = 0; ix <= nx; ix++) {
            const tx = ix / nx;
            const ty = iy / ny;
            const x = sx0 + (sx1 - sx0) * tx;
            const y = sy0 + (sy1 - sy0) * ty;
            const crown = 0.0022 * Math.sin(tx * Math.PI) * Math.sin(ty * Math.PI);
            const rVert = Math.min(0.96, Math.max(0.78, rBoss + (hash2(b.row * 10 + iy, b.col * 10 + ix) - 0.5) * 0.03));
            row.push(mb.addVert(x, y, waveBoss(x, y) + crown, rVert));
          }
          vGrid.push(row);
        }
        for (let iy = 0; iy < ny; iy++) {
          for (let ix = 0; ix < nx; ix++) {
            mb.addSmoothQuadIdx(vGrid[iy][ix], vGrid[iy][ix + 1], vGrid[iy + 1][ix + 1], vGrid[iy + 1][ix]);
          }
        }
      }
    }
  }

  return {
    name: 'limestone',
    fileBase: 'jerusalem-limestone-ashlar',
    worldSizeM: [W, H],
    maxZ,
    aoDistance: 0.08,
    aoMin: 0.48,
    verts: mb.verts,
    faces: mb.faces,
    roughs: mb.roughs,
    smooth: mb.smooth,
    stats: { blockCount, vertCount: mb.verts.length, faceCount: mb.faces.length },
  };
}

/** Build a CCW notched flagstone polygon in Blender world (X, Y) meters. */
function buildNotchedPoly(bx0, bx1, byBot, byTop, notches, W, H, ox, oy) {
  const toY = (imgY) => (1 - (imgY + oy)) * H;
  const toX = (imgX) => (imgX + ox) * W;

  const tl = notches.tl ? { nx: toX(notches.tl.notchX1), ny: toY(notches.tl.notchY1) } : null;
  const tr = notches.tr ? { nx: toX(notches.tr.notchX0), ny: toY(notches.tr.notchY1) } : null;
  const br = notches.br ? { nx: toX(notches.br.notchX0), ny: toY(notches.br.notchY0) } : null;
  const bl = notches.bl ? { nx: toX(notches.bl.notchX1), ny: toY(notches.bl.notchY0) } : null;

  const pts = [];
  // Bottom edge (left -> right)
  if (bl) pts.push([bl.nx, byBot]);
  else pts.push([bx0, byBot]);
  if (br) pts.push([br.nx, byBot], [br.nx, br.ny], [bx1, br.ny]);
  else pts.push([bx1, byBot]);

  // Right edge (bottom -> top)
  if (tr) pts.push([bx1, tr.ny], [tr.nx, tr.ny], [tr.nx, byTop]);
  else pts.push([bx1, byTop]);

  // Top edge (right -> left)
  if (tl) pts.push([tl.nx, byTop], [tl.nx, tl.ny], [bx0, tl.ny]);
  else pts.push([bx0, byTop]);

  // Left edge (top -> bottom)
  if (bl) pts.push([bx0, bl.ny], [bl.nx, bl.ny]);

  // Remove any accidental collinear duplicates
  const clean = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) clean.push(p);
  }
  return clean;
}

/** Exact miter-inset of an orthogonal CCW polygon by distance d (inward). */
function insetOrthoPoly(poly, d) {
  const n = poly.length;
  const normals = [];
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    // Left-hand inward normal for CCW winding
    normals.push([-dy / len, dx / len]);
  }
  return poly.map((p, i) => {
    const nPrev = normals[(i - 1 + n) % n];
    const nNext = normals[i];
    return [p[0] + (nPrev[0] + nNext[0]) * d, p[1] + (nPrev[1] + nNext[1]) * d];
  });
}

/** Build 3D Temple courtyard notched flagstones + recessed grey corner inlays. */
function buildPavementMesh(grid) {
  const [W, H] = grid.worldSizeM;
  const maxZ = 0.028;
  const padX = 0.40;
  const padY = 0.40;
  const mb = createMeshBuilder();

  // Recessed mortar bed plane
  mb.addFlatQuad([-padX * 2, -padY * 2, 0], [W + padX * 2, -padY * 2, 0], [W + padX * 2, H + padY * 2, 0], [-padX * 2, H + padY * 2, 0], 0.98);

  const halfMW = grid.mortarHalfU * W;
  const halfMH = grid.mortarHalfV * H;

  // Index corner notches by (row, col)
  const notchMap = new Map();
  for (const inl of grid.inlays) {
    const key = `${inl.row}:${inl.col}`;
    if (!notchMap.has(key)) notchMap.set(key, {});
    notchMap.get(key)[inl.corner] = inl;
  }

  let blockCount = 0;
  let inlayCount = 0;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      for (const b of grid.blocks) {
        const bx0 = (b.x0 + ox) * W + halfMW;
        const bx1 = (b.x1 + ox) * W - halfMW;
        const byBot = (1 - (b.y1 + oy)) * H + halfMH;
        const byTop = (1 - (b.y0 + oy)) * H - halfMH;
        if (bx1 < -padX || bx0 > W + padX || byTop < -padY || byBot > H + padY) continue;
        blockCount++;

        const notches = notchMap.get(`${b.row}:${b.col}`) || {};
        const poly0 = buildNotchedPoly(bx0, bx1, byBot, byTop, notches, W, H, ox, oy);
        const poly1 = insetOrthoPoly(poly0, 0.008);
        const poly2 = insetOrthoPoly(poly0, 0.022);

        const jH = hash2(b.row + 11, b.col + 23);
        const jR = hash2(b.row + 73, b.col + 41);
        const lipZ = 0.0155 + (jH - 0.5) * 0.0014;
        const topZ = 0.0225 + (jH - 0.5) * 0.0028;
        const rEdge = 0.80 + (jR - 0.5) * 0.04;
        const rFace = 0.69 + (jR - 0.5) * 0.06;

        const zTopFn = (x, y) => topZ + periodicWave(x, y, W, H, 0.0009);
        const ring0 = poly0.map(([x, y]) => [x, y, 0.0]);
        const ring1 = poly1.map(([x, y]) => [x, y, lipZ + periodicWave(x, y, W, H, 0.0005)]);
        const ring2 = poly2.map(([x, y]) => [x, y, zTopFn(x, y)]);

        // Crisp worn chamfered side walls
        mb.addRingBand(ring0, ring1, rEdge);
        mb.addRingBand(ring1, ring2, rEdge);

        // Welded smooth star-shaped top triangulation from center (eliminates pie-slice facet creases)
        const cx = (bx0 + bx1) * 0.5;
        const cy = (byBot + byTop) * 0.5;
        const centerIdx = mb.addVert(cx, cy, zTopFn(cx, cy) + 0.0004, rFace);
        const topRingIdx = ring2.map(([x, y, z]) => mb.addVert(x, y, z, rFace));
        for (let i = 0; i < topRingIdx.length; i++) {
          const j = (i + 1) % topRingIdx.length;
          mb.addSmoothTriIdx(topRingIdx[i], topRingIdx[j], centerIdx);
        }
      }

      // Recessed chamfered grey marble square corner inlays
      for (const inl of grid.inlays) {
        const ix0 = (inl.x0 + ox) * W;
        const ix1 = (inl.x1 + ox) * W;
        const iyBot = (1 - (inl.y1 + oy)) * H;
        const iyTop = (1 - (inl.y0 + oy)) * H;
        if (ix1 < -padX || ix0 > W + padX || iyTop < -padY || iyBot > H + padY) continue;
        inlayCount++;

        const jInl = hash2(inl.row * 7 + inl.col, inl.corner.charCodeAt(0) + inl.corner.charCodeAt(1));
        const topZ = 0.0175 + (jInl - 0.5) * 0.0016;
        const lipZ = topZ - 0.0045;
        const rInl = 0.74 + (jInl - 0.5) * 0.04;

        const q0 = [[ix0, iyBot, 0], [ix1, iyBot, 0], [ix1, iyTop, 0], [ix0, iyTop, 0]];
        const q1 = [[ix0 + 0.004, iyBot + 0.004, lipZ], [ix1 - 0.004, iyBot + 0.004, lipZ], [ix1 - 0.004, iyTop - 0.004, lipZ], [ix0 + 0.004, iyTop - 0.004, lipZ]];
        const q2 = [[ix0 + 0.011, iyBot + 0.011, topZ], [ix1 - 0.011, iyBot + 0.011, topZ], [ix1 - 0.011, iyTop - 0.011, topZ], [ix0 + 0.011, iyTop - 0.011, topZ]];
        mb.addRingBand(q0, q1, rInl + 0.08);
        mb.addRingBand(q1, q2, rInl + 0.06);
        mb.addFlatQuad(q2[0], q2[1], q2[2], q2[3], rInl);
      }
    }
  }

  return {
    name: 'pavement',
    fileBase: 'courtyard-pavement',
    worldSizeM: [W, H],
    maxZ,
    aoDistance: 0.06,
    aoMin: 0.50,
    verts: mb.verts,
    faces: mb.faces,
    roughs: mb.roughs,
    smooth: mb.smooth,
    stats: { blockCount, inlayCount, vertCount: mb.verts.length, faceCount: mb.faces.length },
  };
}

function runBa(args) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.trim() ? JSON.parse(out) : {};
}

async function bakeDataset(spec) {
  const [W, H] = spec.worldSizeM;
  const geomPath = path.join(TMP_DIR, `${spec.name}-geom.json`);
  await fs.writeFile(geomPath, JSON.stringify({
    name: spec.name,
    fileBase: spec.fileBase,
    W,
    H,
    maxZ: spec.maxZ,
    aoDistance: spec.aoDistance,
    size: BAKE_SIZE,
    verts: spec.verts,
    faces: spec.faces,
    roughs: spec.roughs,
    smooth: spec.smooth,
  }));

  console.log(`\nBaking ${spec.name}: ${spec.stats.blockCount} blocks (${spec.stats.vertCount} verts, ${spec.stats.faceCount} faces) @ ${BAKE_SIZE}x${BAKE_SIZE}...`);
  const scriptPath = path.join(TMP_DIR, `bake-${spec.name}.js`);
  const scriptSrc = `
const data = JSON.parse(await fs.read('${spec.name}-geom.json'));
const { name, W, H, maxZ, aoDistance, size, verts, faces, roughs, smooth } = data;

const scene = C.scene;
scene.render.engine = 'CYCLES';
scene.cycles.device = 'CPU';
scene.cycles.use_denoising = false;
scene.view_settings.view_transform = 'Raw';
scene.view_settings.look = 'None';
scene.display_settings.display_device = 'sRGB';

// High-poly sculpted masonry mesh (flat-shaded bevels, smooth-shaded welded stone faces)
const hiMesh = D.meshes.new(name + '_HighMesh');
hiMesh.from_pydata(verts, [], faces);
hiMesh.polygons.foreach_set('use_smooth', smooth);
hiMesh.update();

// Attach per-vertex roughness multiplier attribute as FLOAT point color attribute
const rAttr = hiMesh.color_attributes.new({ name: 'rough_val', type: 'FLOAT_COLOR', domain: 'POINT' });
const flatRough = new Float32Array(verts.length * 4);
for (let i = 0; i < verts.length; i++) {
  const v = roughs[i];
  const o = i * 4;
  flatRough[o] = v;
  flatRough[o + 1] = v;
  flatRough[o + 2] = v;
  flatRough[o + 3] = 1.0;
}
rAttr.data.foreach_set('color', flatRough);

const hiObj = D.objects.new(name + '_High', hiMesh);
scene.collection.objects.link(hiObj);

// Low-poly target bake plane at z = 0.015 facing +Z (cage starts at +0.085 = 0.10 m and shoots straight -Z)
const loMesh = D.meshes.new(name + '_LowMesh');
loMesh.from_pydata([[0, 0, 0.015], [W, 0, 0.015], [W, H, 0.015], [0, H, 0.015]], [], [[0, 1, 2, 3]]);
loMesh.update();
const uvLayer = loMesh.uv_layers.new({ name: 'UVMap' });
uvLayer.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]);
const loObj = D.objects.new(name + '_Low', loMesh);
scene.collection.objects.link(loObj);

function makeBakeImage(label, floatBuf) {
  const img = D.images.new(name + '_' + label, { width: size, height: size, alpha: false, float_buffer: floatBuf });
  img.colorspace_settings.name = 'Non-Color';
  return img;
}

const hiMat = D.materials.new(name + '_HighMat');
hiMat.use_nodes = true;
hiMesh.materials.append(hiMat);

const loMat = D.materials.new(name + '_LowMat');
loMat.use_nodes = true;
loMesh.materials.append(loMat);

const loNodes = loMat.node_tree.nodes;
const loTex = loNodes.new('ShaderNodeTexImage');
loNodes.active = loTex;

scene.render.bake.use_selected_to_active = true;
scene.render.bake.cage_extrusion = 0.085;
scene.render.bake.max_ray_distance = 0.16;
scene.render.bake.margin = 2;
scene.render.bake.margin_type = 'EXTEND';
scene.render.bake.use_clear = true;
scene.render.bake.normal_space = 'TANGENT';
scene.render.bake.normal_r = 'POS_X';
scene.render.bake.normal_g = 'POS_Y';
scene.render.bake.normal_b = 'POS_Z';

bpy.ops.object.select_all({ action: 'DESELECT' });
hiObj.select_set(true);
loObj.select_set(true);
C.view_layer.objects.active = loObj;

function setHiShader(buildFn) {
  const nt = hiMat.node_tree;
  nt.nodes.clear();
  const out = nt.nodes.new('ShaderNodeOutputMaterial');
  buildFn(nt.nodes, nt.links, out);
}

// 1. Tangent-space Normal bake (OpenGL +X +Y +Z)
const imgNormal = makeBakeImage('normal', true);
loTex.image = imgNormal;
loNodes.active = loTex;
scene.cycles.samples = 8;
setHiShader((nodes, links, out) => {
  const bsdf = nodes.new('ShaderNodeBsdfPrincipled');
  links.new(bsdf.outputs.get('BSDF'), out.inputs.get('Surface'));
});
const t0 = Date.now();
bpy.ops.object.bake({ type: 'NORMAL', normal_space: 'TANGENT' });
await ba.image.save({ image: imgNormal.name, path: '${path.join(TMP_DIR, `${spec.name}_normal.png`)}', raw: true, bit_depth: 16 });
const tNormal = Date.now() - t0;

// 2. Ray-traced Ambient Occlusion bake via ShaderNodeAmbientOcclusion -> Emission (exact world distance)
const imgAO = makeBakeImage('ao', true);
loTex.image = imgAO;
loNodes.active = loTex;
scene.cycles.samples = 4;
setHiShader((nodes, links, out) => {
  const ao = nodes.new('ShaderNodeAmbientOcclusion');
  ao.samples = 16;
  ao.inputs.get('Distance').default_value = aoDistance;
  const em = nodes.new('ShaderNodeEmission');
  links.new(ao.outputs.get('AO'), em.inputs.get('Color'));
  links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
});
const t1 = Date.now();
bpy.ops.object.bake({ type: 'EMIT' });
await ba.image.save({ image: imgAO.name, path: '${path.join(TMP_DIR, `${spec.name}_ao.png`)}', raw: true, bit_depth: 16 });
const tAO = Date.now() - t1;

// 3. Exact 3D Height bake (Position.Z / maxZ)
const imgHeight = makeBakeImage('height', true);
loTex.image = imgHeight;
loNodes.active = loTex;
scene.cycles.samples = 2;
setHiShader((nodes, links, out) => {
  const geo = nodes.new('ShaderNodeNewGeometry');
  const sep = nodes.new('ShaderNodeSeparateXYZ');
  const div = nodes.new('ShaderNodeMath');
  div.operation = 'DIVIDE';
  div.use_clamp = true;
  div.inputs.get(1).default_value = maxZ;
  const em = nodes.new('ShaderNodeEmission');
  links.new(geo.outputs.get('Position'), sep.inputs.get('Vector'));
  links.new(sep.outputs.get('Z'), div.inputs.get(0));
  links.new(div.outputs.get('Value'), em.inputs.get('Color'));
  links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
});
const t2 = Date.now();
bpy.ops.object.bake({ type: 'EMIT' });
await ba.image.save({ image: imgHeight.name, path: '${path.join(TMP_DIR, `${spec.name}_height.png`)}', raw: true, bit_depth: 16 });
const tHeight = Date.now() - t2;

// 4. Zone Roughness multiplier bake (from vertex color attribute rough_val)
const imgRough = makeBakeImage('rough', true);
loTex.image = imgRough;
loNodes.active = loTex;
scene.cycles.samples = 2;
setHiShader((nodes, links, out) => {
  const attr = nodes.new('ShaderNodeAttribute');
  attr.attribute_name = 'rough_val';
  const em = nodes.new('ShaderNodeEmission');
  links.new(attr.outputs.get('Color'), em.inputs.get('Color'));
  links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
});
const t3 = Date.now();
bpy.ops.object.bake({ type: 'EMIT' });
await ba.image.save({ image: imgRough.name, path: '${path.join(TMP_DIR, `${spec.name}_rough.png`)}', raw: true, bit_depth: 16 });
const tRough = Date.now() - t3;

return { name, ms: { normal: tNormal, ao: tAO, height: tHeight, rough: tRough } };
`;
  await fs.writeFile(scriptPath, scriptSrc);
  runBa(['session.reset']);
  const res = runBa(['script.run', '--root', TMP_DIR, '--path', scriptPath, '--timeout_ms', '300000']);
  console.log('  Baked timings (ms):', res.result?.ms);

  // Composite final 1024x1024 WebP maps via sharp
  const normalPng = path.join(TMP_DIR, `${spec.name}_normal.png`);
  const aoPng = path.join(TMP_DIR, `${spec.name}_ao.png`);
  const heightPng = path.join(TMP_DIR, `${spec.name}_height.png`);
  const roughPng = path.join(TMP_DIR, `${spec.name}_rough.png`);

  const nRaw = await sharp(normalPng).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const aRaw = await sharp(aoPng).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const hRaw = await sharp(heightPng).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const rRaw = await sharp(roughPng).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });

  const w = nRaw.info.width;
  const h = nRaw.info.height;
  const nC = nRaw.info.channels;
  const aC = aRaw.info.channels;
  const hC = hRaw.info.channels;
  const rC = rRaw.info.channels;

  // Build clean 3-channel RGB normal (normalized) + 4-channel RGBA ORM+Height
  const normalBuf = Buffer.alloc(w * h * 3);
  const ormhBuf = Buffer.alloc(w * h * 4);
  let hMin = 255;
  let hMax = 0;
  let aMin = 255;
  let aMax = 0;
  for (let i = 0; i < w * h; i++) {
    const hv = hRaw.data[i * hC];
    const av = aRaw.data[i * aC];
    if (hv < hMin) hMin = hv;
    if (hv > hMax) hMax = hv;
    if (av < aMin) aMin = av;
    if (av > aMax) aMax = av;
  }
  const hSpan = Math.max(1, hMax - hMin);
  const aSpan = Math.max(1, aMax - aMin);
  for (let i = 0; i < w * h; i++) {
    // Normal
    const nx = nRaw.data[i * nC] / 127.5 - 1;
    const ny = nRaw.data[i * nC + 1] / 127.5 - 1;
    const nz = nRaw.data[i * nC + 2] / 127.5 - 1;
    const len = Math.hypot(nx, ny, nz) || 1;
    normalBuf[i * 3] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
    normalBuf[i * 3 + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
    normalBuf[i * 3 + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);

    // AO stretched cleanly across its actual ray-traced range into [aoMin..1.0] so mortar crevices ground crisply
    const aoNorm = (aRaw.data[i * aC] - aMin) / aSpan;
    const ao = Math.round((spec.aoMin + (1 - spec.aoMin) * Math.min(1, aoNorm * 1.06)) * 255);
    // Roughness multiplier (already calibrated in [0.65..0.98])
    const rough = rRaw.data[i * rC];
    // Height normalized [0..255] for POM shader
    const ht = Math.round(((hRaw.data[i * hC] - hMin) / hSpan) * 255);

    ormhBuf[i * 4] = ao;
    ormhBuf[i * 4 + 1] = rough;
    ormhBuf[i * 4 + 2] = 0;
    ormhBuf[i * 4 + 3] = ht;
  }

  const normalOut = path.join(TEX_DIR, `${spec.fileBase}-normal.webp`);
  const ormhOut = path.join(TEX_DIR, `${spec.fileBase}-ormh.webp`);

  await sharp(normalBuf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 96, smartSubsample: false, effort: 6 })
    .toFile(normalOut);
  await sharp(ormhBuf, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 80, smartSubsample: false, effort: 6 })
    .toFile(ormhOut);

  const [nStat, oStat] = await Promise.all([fs.stat(normalOut), fs.stat(ormhOut)]);
  console.log(`  Wrote ${path.basename(normalOut)} (${(nStat.size / 1024).toFixed(1)} kB) & ${path.basename(ormhOut)} (${(oStat.size / 1024).toFixed(1)} kB)`);

  // --- QA Contact Sheets & Alignment Overlays ---
  const half = Math.floor(w / 2);
  const make2x2 = async (buf, channels, outFile) => {
    const tile = await sharp(buf, { raw: { width: w, height: h, channels } })
      .resize(half, half)
      .png()
      .toBuffer();
    await sharp({
      create: { width: half * 2, height: half * 2, channels, background: { r: 0, g: 0, b: 0, alpha: 1 } },
    })
      .composite([
        { input: tile, left: 0, top: 0 },
        { input: tile, left: half, top: 0 },
        { input: tile, left: 0, top: half },
        { input: tile, left: half, top: half },
      ])
      .png()
      .toFile(outFile);
  };

  await make2x2(normalBuf, 3, path.join(QA_DIR, `tile2x2-${spec.name}-normal.png`));
  const aoVis = Buffer.alloc(w * h * 3);
  const hVis = Buffer.alloc(w * h * 3);
  const rVis = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    aoVis[i * 3] = aoVis[i * 3 + 1] = aoVis[i * 3 + 2] = ormhBuf[i * 4];
    rVis[i * 3] = rVis[i * 3 + 1] = rVis[i * 3 + 2] = ormhBuf[i * 4 + 1];
    hVis[i * 3] = hVis[i * 3 + 1] = hVis[i * 3 + 2] = ormhBuf[i * 4 + 3];
  }
  await make2x2(hVis, 3, path.join(QA_DIR, `tile2x2-${spec.name}-height.png`));
  await make2x2(aoVis, 3, path.join(QA_DIR, `tile2x2-${spec.name}-ao.png`));

  // Alignment overlay: blend baked height edge gradient (cyan) on top of the original 2K albedo
  const albedoPath = path.join(TEX_DIR, `${spec.fileBase}.webp`);
  const albedoResized = await sharp(albedoPath).resize(w, h).raw().toBuffer({ resolveWithObject: true });
  const alignBuf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const ai = i * albedoResized.info.channels;
      const hL = ormhBuf[(y * w + ((x - 1 + w) % w)) * 4 + 3];
      const hR = ormhBuf[(y * w + ((x + 1) % w)) * 4 + 3];
      const hU = ormhBuf[(((y - 1 + h) % h) * w + x) * 4 + 3];
      const hD = ormhBuf[(((y + 1) % h) * w + x) * 4 + 3];
      const edge = Math.min(1, Math.hypot(hR - hL, hD - hU) / 55);
      alignBuf[i * 3] = Math.round(albedoResized.data[ai] * (1 - edge * 0.65));
      alignBuf[i * 3 + 1] = Math.round(albedoResized.data[ai + 1] * (1 - edge * 0.25) + edge * 255 * 0.55);
      alignBuf[i * 3 + 2] = Math.round(albedoResized.data[ai + 2] * (1 - edge * 0.15) + edge * 255 * 0.65);
    }
  }
  await sharp(alignBuf, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toFile(path.join(QA_DIR, `align-${spec.name}.png`));

  // Cycles raking-light preview render using the baked normal + albedo on a flat plane
  const albedoTmp = path.join(TMP_DIR, `${spec.name}_albedo.png`);
  await sharp(albedoPath).resize(w, h).png().toFile(albedoTmp);
  const previewTmp = path.join(TMP_DIR, `${spec.name}_preview.png`);
  const previewOut = path.join(QA_DIR, `cycles-preview-${spec.name}.png`);
  const previewScript = `
const scene = C.scene;
scene.render.engine = 'CYCLES';
scene.cycles.device = 'CPU';
scene.cycles.samples = 16;
scene.cycles.use_denoising = false;
scene.render.resolution_x = 960;
scene.render.resolution_y = 640;
scene.view_settings.view_transform = 'AgX';
scene.view_settings.exposure = 0.0;

const planeMesh = D.meshes.new('PreviewPlane');
planeMesh.from_pydata([[0,0,0],[${W},0,0],[${W},${H},0],[0,${H},0]], [], [[0,1,2,3]]);
planeMesh.update();
const uv = planeMesh.uv_layers.new({name:'UVMap'});
uv.data.foreach_set('uv', [0,0, 1,0, 1,1, 0,1]);
const plane = D.objects.new('PreviewPlane', planeMesh);
scene.collection.objects.link(plane);

const mat = D.materials.new('PreviewMat');
mat.use_nodes = true;
const nt = mat.node_tree;
const nodes = nt.nodes;
const links = nt.links;
const bsdf = nodes.get('Principled BSDF');
const imgA = D.images.load('${albedoTmp}', {check_existing: false});
const imgN = D.images.load('${normalPng}', {check_existing: false});
imgN.colorspace_settings.name = 'Non-Color';
const texA = nodes.new('ShaderNodeTexImage');
texA.image = imgA;
const texN = nodes.new('ShaderNodeTexImage');
texN.image = imgN;
const nmap = nodes.new('ShaderNodeNormalMap');
nmap.inputs.get('Strength').default_value = 1.0;
links.new(texA.outputs.get('Color'), bsdf.inputs.get('Base Color'));
links.new(texN.outputs.get('Color'), nmap.inputs.get('Color'));
links.new(nmap.outputs.get('Normal'), bsdf.inputs.get('Normal'));
bsdf.inputs.get('Roughness').default_value = ${spec.name === 'limestone' ? 0.78 : 0.58};
planeMesh.materials.append(mat);

const sunData = D.lights.new('Sun', {type:'SUN'});
sunData.energy = 3.2;
sunData.angle = 0.04;
const sun = D.objects.new('Sun', sunData);
sun.rotation_euler = [1.22, 0.25, -0.55];
scene.collection.objects.link(sun);

const world = scene.world ?? (scene.world = D.worlds.new('World'));
world.use_nodes = true;
world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.22, 0.28, 0.38, 1];
world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.35;

await ba.render.frame({
  path: '${previewTmp}',
  view: { location: [${W * 0.5}, ${H * 0.14}, ${Math.min(W, H) * 0.28}], target: [${W * 0.5}, ${H * 0.55}, 0], fov_v: 42 },
  attach: 'none',
});
return { preview: '${previewTmp}' };
`;
  const pScriptPath = path.join(TMP_DIR, `preview-${spec.name}.js`);
  await fs.writeFile(pScriptPath, previewScript);
  runBa(['session.reset']);
  runBa(['script.run', '--root', TMP_DIR, '--path', pScriptPath, '--timeout_ms', '180000']);
  await fs.copyFile(previewTmp, previewOut);
  console.log(`  Rendered ${previewOut}`);
}

async function main() {
  const grids = JSON.parse(await fs.readFile(GRIDS_PATH, 'utf8'));
  await fs.mkdir(QA_DIR, { recursive: true });
  await fs.mkdir(TEX_DIR, { recursive: true });

  const specs = [];
  if (!opts.only || opts.only === 'limestone') specs.push(buildLimestoneMesh(grids.limestone));
  if (!opts.only || opts.only === 'pavement') specs.push(buildPavementMesh(grids.pavement));
  if (!specs.length) throw new Error(`Unknown --only=${opts.only}`);

  try {
    for (const spec of specs) {
      await bakeDataset(spec);
    }
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { stdio: 'pipe' });
    } catch {
      // session may already be closed
    }
  }
  console.log('\nDone. QA previews in', QA_DIR);
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
  try {
    await main();
  } finally {
    if (opts['keep-tmp']) console.log(`Kept the work files in ${TMP_DIR}`);
    else fsSync.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

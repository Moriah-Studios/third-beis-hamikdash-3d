#!/usr/bin/env node
/**
 * Clean-room offline 8×8 hemi-octahedral impostor atlas baker.
 *
 * Reads our Cycle 14B GPL-3.0 sculpted GLBs (`public/models/hd/<asset>.glb`) and rasterizes
 * an 8×8 upper-hemisphere view grid into compact WebP atlases under `public/textures/impostors/`:
 *   - `<archetype>-albedo.webp` (sRGB albedo + smooth alpha cutout, 1024×1024)
 *   - `<archetype>-normal.webp` (linear object-space normal XYZ in RGB + normalized depth in A, 1024×1024)
 *
 * Uses exact hemi-octahedral mapping (`hemiOctToDir` / `dirToHemiOct`) matching `shaders.ts` and
 * `tslShaders.ts`, with 2×2 supersampled software rasterization and morphological edge dilation
 * so bilinear/mipmap sampling across the 3-cell barycentric blend has zero dark/white halos.
 *
 * Usage:
 *   node scripts/bake-hemi-impostors.mjs [--only=judean_olive,judean_cypress] [--size=1024] [--dry-run]
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS_DIR = path.join(ROOT, 'public/models/hd');
const OUT_DIR = path.join(ROOT, 'public/textures/impostors');

/**
 * Palettes match `src/engine/scene.ts` so impostor color & brightness match LOD-0/mid-LOD seamlessly.
 * Textured leaf-card trees (olive, gnarled olive, cypress, date palm) multiply their embedded GLB
 * texture by the grove palette normalized by `meanColor`, matching `sculptedLeafCards.ts`.
 */
export const IMPOSTOR_ARCHETYPES = [
  {
    id: 'judean_olive',
    asset: 'judean_olive_sculpt',
    palette: {
      canopyLow: [0.15, 0.19, 0.11],
      canopyHigh: [0.34, 0.40, 0.25],
      barkLow: [0.16, 0.12, 0.08],
      barkHigh: [0.24, 0.19, 0.13],
    },
  },
  {
    id: 'judean_olive_gnarled',
    asset: 'judean_olive_gnarled_sculpt',
    palette: {
      canopyLow: [0.15, 0.19, 0.11],
      canopyHigh: [0.34, 0.40, 0.25],
      barkLow: [0.16, 0.12, 0.08],
      barkHigh: [0.24, 0.19, 0.13],
    },
  },
  {
    id: 'judean_cypress',
    asset: 'judean_cypress_sculpt',
    palette: {
      canopyLow: [0.042, 0.055, 0.032],
      canopyHigh: [0.118, 0.148, 0.080],
      barkLow: [0.12, 0.085, 0.06],
      barkHigh: [0.16, 0.12, 0.085],
    },
  },
  {
    id: 'judean_date_palm',
    asset: 'judean_date_palm_sculpt',
    palette: {
      canopyLow: [0.11, 0.18, 0.075],
      canopyHigh: [0.24, 0.34, 0.14],
      barkLow: [0.20, 0.14, 0.09],
      barkHigh: [0.30, 0.22, 0.14],
    },
  },
  {
    id: 'judean_karst_scarp',
    asset: 'judean_karst_scarp_sculpt',
    // Textured Cycles limestone GLB carries full P5-compliant Meleke/Mizzy albedo; keep neutral AO multiplier matching extractRockGeometry.
    // 6 px per-cell SDF alpha ramp + visual-centroid (0, 0.45, 0) pivot gives < 12% cov delta & <= 1.5 px shift across all 64+49 views.
    centerXZZero: true,
    centerYOverride: 0.30,
    sdfRadiusPx: 6,
    palette: {
      canopyLow: [0.95, 0.95, 0.95],
      canopyHigh: [1.05, 1.05, 1.05],
      barkLow: [0.95, 0.95, 0.95],
      barkHigh: [1.05, 1.05, 1.05],
    },
  },
  {
    id: 'judean_maquis_scrub',
    asset: 'judean_maquis_scrub_sculpt',
    centerXZZero: true,
    sdfRadiusPx: 2.0,
    runtimeAlphaCutoff: 0.34,
    palette: {
      canopyLow: [0.12, 0.14, 0.075],
      canopyHigh: [0.25, 0.27, 0.15],
      barkLow: [0.17, 0.13, 0.09],
      barkHigh: [0.23, 0.18, 0.13],
    },
  },
  {
    id: 'judean_outcrop_crag',
    asset: 'judean_outcrop_crag_sculpt',
    // Textured Cycles limestone GLB carries full P5-compliant Meleke/Mizzy albedo; keep neutral AO multiplier matching extractRockGeometry.
    centerXZZero: true,
    centerYOverride: 0.12,
    sdfRadiusPx: 6,
    palette: {
      canopyLow: [0.95, 0.95, 0.95],
      canopyHigh: [1.05, 1.05, 1.05],
      barkLow: [0.95, 0.95, 0.95],
      barkHigh: [1.05, 1.05, 1.05],
    },
  },
];

const SOLID_MESH_RE = /bark|bedrock|rock|crag|scarp|ledge|boulder|talus/i;
const GRID = 8;

/** Exact inverse hemi-octahedral map: grid UV in [0, 1]^2 -> upper hemisphere unit direction (y >= 0). */
export function hemiOctToDir(u, v) {
  const ox = u * 2 - 1;
  const oy = v * 2 - 1;
  const x = (ox - oy) * 0.5;
  const z = (ox + oy) * 0.5;
  const y = Math.max(0, 1 - Math.abs(x) - Math.abs(z));
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/** Exact forward hemi-octahedral map: upper hemisphere unit direction -> UV in [0, 1]^2. */
export function dirToHemiOct(dx, dy, dz) {
  const y = Math.max(0, dy);
  const sum = Math.abs(dx) + y + Math.abs(dz) || 1;
  const px = dx / sum;
  const pz = dz / sum;
  return [(px + pz) * 0.5 + 0.5, (pz - px) * 0.5 + 0.5];
}

function linearToSrgb(c) {
  const v = Math.max(0, Math.min(1, c));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Compose column-major 4x4 matrix from glTF node TRS or matrix. */
function nodeLocalMatrix(node) {
  const m = node.getMatrix();
  if (m && m.length === 16) return Float64Array.from(m);
  const [tx, ty, tz] = node.getTranslation();
  const [qx, qy, qz, qw] = node.getRotation();
  const [sx, sy, sz] = node.getScale();
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  return new Float64Array([
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ]);
}

function mulMat4(a, b) {
  const out = new Float64Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function transformPos(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

function transformNormal(m, x, y, z) {
  const nx = m[0] * x + m[4] * y + m[8] * z;
  const ny = m[1] * x + m[5] * y + m[9] * z;
  const nz = m[2] * x + m[6] * y + m[10] * z;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

async function decodeTextureRgba(tex) {
  if (!tex) return null;
  const img = tex.getImage();
  if (!img) return null;
  const { data, info } = await sharp(Buffer.from(img)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

function sampleTex(tex, u, v, isSrgb) {
  if (!tex) return [1, 1, 1, 1];
  const fu = ((u % 1) + 1) % 1;
  const fv = ((v % 1) + 1) % 1;
  const x = Math.min(tex.width - 1, Math.floor(fu * tex.width));
  const y = Math.min(tex.height - 1, Math.floor(fv * tex.height));
  const idx = (y * tex.width + x) * 4;
  let r = tex.data[idx] / 255;
  let g = tex.data[idx + 1] / 255;
  let b = tex.data[idx + 2] / 255;
  const a = tex.data[idx + 3] / 255;
  if (isSrgb) {
    r = srgbToLinear(r);
    g = srgbToLinear(g);
    b = srgbToLinear(b);
  }
  return [r, g, b, a];
}

/** Extract all triangles with world-unit positions, normals, UVs, linear vertex colors, and textures from a GLB. */
async function loadGlbGeometry(io, glbPath, palette, centerXZZero = false, runtimeAlphaCutoff = null, centerYOverride = null) {
  const doc = await io.read(glbPath);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const texCache = new Map();
  const getTex = async (t) => {
    if (!t) return null;
    if (!texCache.has(t)) texCache.set(t, await decodeTextureRgba(t));
    return texCache.get(t);
  };

  const parts = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const visit = async (node, parentMat) => {
    const world = mulMat4(parentMat, nodeLocalMatrix(node));
    const mesh = node.getMesh();
    if (mesh) {
      const meshName = mesh.getName() || node.getName() || '';
      for (const prim of mesh.listPrimitives()) {
        const posAcc = prim.getAttribute('POSITION');
        if (!posAcc) continue;
        const nrmAcc = prim.getAttribute('NORMAL');
        const uvAcc = prim.getAttribute('TEXCOORD_0');
        const colAcc = prim.getAttribute('COLOR_0');
        const idxAcc = prim.getIndices();
        const mat = prim.getMaterial();
        const baseTex = await getTex(mat?.getBaseColorTexture?.() ?? null);
        const mrTex = await getTex(mat?.getMetallicRoughnessTexture?.() ?? null);
        const alphaMode = mat?.getAlphaMode?.() ?? 'OPAQUE';
        const alphaCutoff = runtimeAlphaCutoff ?? (mat?.getAlphaCutoff?.() ?? 0.34);
        const doubleSided = Boolean(mat?.getDoubleSided?.()) || alphaMode === 'MASK';
        const extras = mat?.getExtras?.() ?? {};
        const meanColor = Array.isArray(extras.meanColor) && extras.meanColor.length === 3 ? extras.meanColor : [1, 1, 1];
        const isBark = SOLID_MESH_RE.test(meshName) && alphaMode !== 'MASK';
        const leafy = alphaMode === 'MASK' && Boolean(baseTex) && Boolean(mrTex);

        const vCount = posAcc.getCount();
        const pos = new Float32Array(vCount * 3);
        const nrm = new Float32Array(vCount * 3);
        const uv = new Float32Array(vCount * 2);
        const shade = new Float32Array(vCount);
        let pMinY = Infinity, pMaxY = -Infinity;
        const tmp = [0, 0, 0];
        for (let i = 0; i < vCount; i++) {
          posAcc.getElement(i, tmp);
          const [wx, wy, wz] = transformPos(world, tmp[0], tmp[1], tmp[2]);
          pos[i * 3] = wx; pos[i * 3 + 1] = wy; pos[i * 3 + 2] = wz;
          if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
          if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz;
          if (wy < pMinY) pMinY = wy; if (wy > pMaxY) pMaxY = wy;
          if (nrmAcc) {
            nrmAcc.getElement(i, tmp);
            const [nx, ny, nz] = transformNormal(world, tmp[0], tmp[1], tmp[2]);
            nrm[i * 3] = nx; nrm[i * 3 + 1] = ny; nrm[i * 3 + 2] = nz;
          } else {
            nrm[i * 3 + 1] = 1;
          }
          if (uvAcc) {
            uvAcc.getElement(i, tmp);
            uv[i * 2] = tmp[0]; uv[i * 2 + 1] = tmp[1];
          }
          if (colAcc) {
            colAcc.getElement(i, tmp);
            shade[i] = tmp[0];
          } else {
            shade[i] = 1;
          }
        }
        const indices = idxAcc ? idxAcc.getArray() : Uint32Array.from({ length: vCount }, (_, i) => i);
        // Compute flat face normals if authored normals were absent
        if (!nrmAcc) {
          for (let t = 0; t + 2 < indices.length; t += 3) {
            const ia = indices[t] * 3, ib = indices[t + 1] * 3, ic = indices[t + 2] * 3;
            const e1x = pos[ib] - pos[ia], e1y = pos[ib + 1] - pos[ia + 1], e1z = pos[ib + 2] - pos[ia + 2];
            const e2x = pos[ic] - pos[ia], e2y = pos[ic + 1] - pos[ia + 1], e2z = pos[ic + 2] - pos[ia + 2];
            let fnx = e1y * e2z - e1z * e2y;
            let fny = e1z * e2x - e1x * e2z;
            let fnz = e1x * e2y - e1y * e2x;
            const fl = Math.hypot(fnx, fny, fnz) || 1;
            fnx /= fl; fny /= fl; fnz /= fl;
            for (const vi of [ia, ib, ic]) { nrm[vi] = fnx; nrm[vi + 1] = fny; nrm[vi + 2] = fnz; }
          }
        }
        const low = isBark ? palette.barkLow : palette.canopyLow;
        const high = isBark ? palette.canopyHigh : palette.canopyHigh;
        const colLow = isBark ? palette.barkLow : palette.canopyLow;
        const colHigh = isBark ? palette.barkHigh : palette.canopyHigh;
        const col = new Float32Array(vCount * 3);
        const span = Math.max(1e-5, pMaxY - pMinY);
        for (let i = 0; i < vCount; i++) {
          const ty = (pos[i * 3 + 1] - pMinY) / span;
          const s = shade[i];
          const div = baseTex ? meanColor : [1, 1, 1];
          for (let k = 0; k < 3; k++) {
            col[i * 3 + k] = (s * (colLow[k] + (colHigh[k] - colLow[k]) * ty)) / Math.max(0.08, div[k]);
          }
        }
        void low; void high;
        parts.push({ pos, nrm, uv, col, indices, baseTex, mrTex, leafy, alphaCutoff, doubleSided });
      }
    }
    for (const child of node.listChildren()) await visit(child, world);
  };

  const ident = new Float64Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  for (const child of scene.listChildren()) await visit(child, ident);

  const cx = centerXZZero ? 0 : (minX + maxX) * 0.5;
  const cy = centerYOverride ?? (minY + maxY) * 0.5;
  const cz = centerXZZero ? 0 : (minZ + maxZ) * 0.5;
  let radius = 0;
  for (const part of parts) {
    for (let i = 0; i < part.pos.length; i += 3) {
      const d = Math.hypot(part.pos[i] - cx, part.pos[i + 1] - cy, part.pos[i + 2] - cz);
      if (d > radius) radius = d;
    }
  }
  radius = Math.max(radius, 0.25) * 1.04;
  return { parts, center: [cx, cy, cz], radius, minY, maxY };
}

/** Morphological dilation: fill transparent texels from nearest opaque neighbors so bilinear filtering has 0 halos. */
function dilateAtlas(albedo, normal, size, passes = 4) {
  const aCopy = new Uint8Array(albedo.length);
  const nCopy = new Uint8Array(normal.length);
  const mask = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++) mask[i] = albedo[i * 4 + 3] > 0 ? 1 : 0;
  const nextMask = new Uint8Array(size * size);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  const cellPx = size / GRID;
  for (let pass = 0; pass < passes; pass++) {
    aCopy.set(albedo);
    nCopy.set(normal);
    nextMask.set(mask);
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / cellPx);
      for (let x = 0; x < size; x++) {
        const pi = y * size + x;
        if (mask[pi]) continue;
        const cx = Math.floor(x / cellPx);
        let r = 0, g = 0, b = 0, nr = 0, ng = 0, nb = 0, na = 0, cnt = 0;
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
          // Never bleed across cell borders!
          if (Math.floor(nx / cellPx) !== cx || Math.floor(ny / cellPx) !== cy) continue;
          const ni = ny * size + nx;
          if (!mask[ni]) continue;
          const n4 = ni * 4;
          r += aCopy[n4]; g += aCopy[n4 + 1]; b += aCopy[n4 + 2];
          nr += nCopy[n4]; ng += nCopy[n4 + 1]; nb += nCopy[n4 + 2]; na += nCopy[n4 + 3];
          cnt++;
        }
        if (cnt > 0) {
          const p4 = pi * 4;
          albedo[p4] = Math.round(r / cnt);
          albedo[p4 + 1] = Math.round(g / cnt);
          albedo[p4 + 2] = Math.round(b / cnt);
          // Keep alpha = 0 on dilated halo texels!
          normal[p4] = Math.round(nr / cnt);
          normal[p4 + 1] = Math.round(ng / cnt);
          normal[p4 + 2] = Math.round(nb / cnt);
          normal[p4 + 3] = Math.round(na / cnt);
          nextMask[pi] = 1;
        }
      }
    }
    mask.set(nextMask);
  }
}

/** Encode per-cell signed distance field into alpha (0.5 on exact silhouette edge) so 3-cell linear blend morphs cleanly. */
function applyPerCellSdfAlpha(albedo, size, radiusPx) {
  if (!radiusPx || radiusPx <= 0) return;
  const cellPx = size / GRID;
  const R = Math.ceil(radiusPx) + 1;
  const mask = new Uint8Array(cellPx * cellPx);
  for (let cy = 0; cy < GRID; cy++) {
    for (let cx = 0; cx < GRID; cx++) {
      const ox = cx * cellPx;
      const oy = cy * cellPx;
      for (let y = 0; y < cellPx; y++) {
        for (let x = 0; x < cellPx; x++) {
          mask[y * cellPx + x] = albedo[((oy + y) * size + (ox + x)) * 4 + 3] >= 128 ? 1 : 0;
        }
      }
      for (let y = 0; y < cellPx; y++) {
        for (let x = 0; x < cellPx; x++) {
          const inside = mask[y * cellPx + x] > 0;
          let bestD2 = R * R;
          for (let dy = -R; dy <= R; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= cellPx) continue;
            for (let dx = -R; dx <= R; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= cellPx) continue;
              if ((mask[ny * cellPx + nx] > 0) !== inside) {
                const d2 = dx * dx + dy * dy;
                if (d2 < bestD2) bestD2 = d2;
              }
            }
          }
          const sd = (inside ? 1 : -1) * (Math.sqrt(bestD2) - 0.5);
          // Clamp strictly to [0, 1] with exact 0.50 zero-crossing on silhouette boundary; preserve clean 1px border = 0.
          const edgeClear = x === 0 || y === 0 || x === cellPx - 1 || y === cellPx - 1;
          const a = edgeClear ? 0 : Math.max(0, Math.min(1, 0.5 + sd / (2 * radiusPx)));
          albedo[((oy + y) * size + (ox + x)) * 4 + 3] = Math.round(a * 255);
        }
      }
    }
  }
}

/** Bake one 8×8 hemi-octahedral archetype into RGBA albedo & normal/depth buffers. */
export async function bakeArchetype(io, spec, atlasSize = 1024) {
  const glbPath = path.join(MODELS_DIR, `${spec.asset}.glb`);
  const model = await loadGlbGeometry(
    io, glbPath, spec.palette, Boolean(spec.centerXZZero), spec.runtimeAlphaCutoff ?? null, spec.centerYOverride ?? null,
  );
  const { parts, center, radius } = model;
  const [cx, cy, cz] = center;

  const cellPx = atlasSize / GRID;
  const ss = 2; // 2x2 supersampling per texel
  const hiPx = cellPx * ss;
  const albedoOut = new Uint8Array(atlasSize * atlasSize * 4);
  const normalOut = new Uint8Array(atlasSize * atlasSize * 4);

  // Per-cell supersampled framebuffers
  const zBuf = new Float32Array(hiPx * hiPx);
  const rBuf = new Float32Array(hiPx * hiPx);
  const gBuf = new Float32Array(hiPx * hiPx);
  const bBuf = new Float32Array(hiPx * hiPx);
  const aBuf = new Float32Array(hiPx * hiPx);
  const nxBuf = new Float32Array(hiPx * hiPx);
  const nyBuf = new Float32Array(hiPx * hiPx);
  const nzBuf = new Float32Array(hiPx * hiPx);
  const dBuf = new Float32Array(hiPx * hiPx);

  for (let iy = 0; iy < GRID; iy++) {
    for (let ix = 0; ix < GRID; ix++) {
      const uCell = ix / (GRID - 1);
      const vCell = iy / (GRID - 1);
      const [vx, vy, vz] = hemiOctToDir(uCell, vCell);
      // Camera looks from `center + v * 2*radius` toward `center`.
      // Basis: `right = normalize(cross(worldUp, v))`, `up = cross(v, right)`.
      // Note: because GRID=8 (7 intervals), `v` is never strictly (0, 1, 0), so `cross(up, v)` is always non-zero.
      let rx = vz, ry = 0, rz = -vx;
      const rl = Math.hypot(rx, ry, rz);
      if (rl > 1e-5) { rx /= rl; rz /= rl; } else { rx = 1; ry = 0; rz = 0; }
      const ux = vy * rz - vz * ry;
      const uy = vz * rx - vx * rz;
      const uz = vx * ry - vy * rx;

      zBuf.fill(-Infinity);
      aBuf.fill(0);
      rBuf.fill(0); gBuf.fill(0); bBuf.fill(0);
      nxBuf.fill(0); nyBuf.fill(1); nzBuf.fill(0); dBuf.fill(0.5);

      const scaleToPx = (hiPx * 0.5) / radius;
      const halfHi = hiPx * 0.5;

      for (const part of parts) {
        const { pos, nrm, uv, col, indices, baseTex, mrTex, leafy, alphaCutoff, doubleSided } = part;
        for (let t = 0; t + 2 < indices.length; t += 3) {
          const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
          const p0x = pos[i0 * 3] - cx, p0y = pos[i0 * 3 + 1] - cy, p0z = pos[i0 * 3 + 2] - cz;
          const p1x = pos[i1 * 3] - cx, p1y = pos[i1 * 3 + 1] - cy, p1z = pos[i1 * 3 + 2] - cz;
          const p2x = pos[i2 * 3] - cx, p2y = pos[i2 * 3 + 1] - cy, p2z = pos[i2 * 3 + 2] - cz;

          // Project into orthographic camera space (x=right, y=up, z=toward viewer)
          const sx0 = halfHi + (p0x * rx + p0y * ry + p0z * rz) * scaleToPx;
          const sy0 = halfHi - (p0x * ux + p0y * uy + p0z * uz) * scaleToPx;
          const sz0 = p0x * vx + p0y * vy + p0z * vz;

          const sx1 = halfHi + (p1x * rx + p1y * ry + p1z * rz) * scaleToPx;
          const sy1 = halfHi - (p1x * ux + p1y * uy + p1z * uz) * scaleToPx;
          const sz1 = p1x * vx + p1y * vy + p1z * vz;

          const sx2 = halfHi + (p2x * rx + p2y * ry + p2z * rz) * scaleToPx;
          const sy2 = halfHi - (p2x * ux + p2y * uy + p2z * uz) * scaleToPx;
          const sz2 = p2x * vx + p2y * vy + p2z * vz;

          const area = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
          if (Math.abs(area) < 1e-4) continue;
          const backfacing = area > 0; // screen Y is flipped (downward), so CCW in 3D has area < 0
          if (backfacing && !doubleSided) continue;

          const minPx = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
          const maxPx = Math.min(hiPx - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
          const minPy = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
          const maxPy = Math.min(hiPx - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
          const invArea = 1 / area;
          const nFlip = backfacing ? -1 : 1;

          for (let py = minPy; py <= maxPy; py++) {
            const pcy = py + 0.5;
            for (let px = minPx; px <= maxPx; px++) {
              const pcx = px + 0.5;
              const w0 = ((sx1 - pcx) * (sy2 - pcy) - (sy1 - pcy) * (sx2 - pcx)) * invArea;
              const w1 = ((sx2 - pcx) * (sy0 - pcy) - (sy2 - pcy) * (sx0 - pcx)) * invArea;
              const w2 = 1 - w0 - w1;
              if (w0 < -1e-5 || w1 < -1e-5 || w2 < -1e-5) continue;

              const z = w0 * sz0 + w1 * sz1 + w2 * sz2;
              const fi = py * hiPx + px;
              if (z <= zBuf[fi]) continue;

              let cr = w0 * col[i0 * 3] + w1 * col[i1 * 3] + w2 * col[i2 * 3];
              let cg = w0 * col[i0 * 3 + 1] + w1 * col[i1 * 3 + 1] + w2 * col[i2 * 3 + 1];
              let cb = w0 * col[i0 * 3 + 2] + w1 * col[i1 * 3 + 2] + w2 * col[i2 * 3 + 2];

              if (baseTex) {
                const tu = w0 * uv[i0 * 2] + w1 * uv[i1 * 2] + w2 * uv[i2 * 2];
                const tv = w0 * uv[i0 * 2 + 1] + w1 * uv[i1 * 2 + 1] + w2 * uv[i2 * 2 + 1];
                if (leafy && mrTex) {
                  // Cycle 14B leaf cards encode alpha cutout in red channel of roughnessMap (`CUT = 0.34`).
                  const maskSample = sampleTex(mrTex, tu, tv, false);
                  if (maskSample[0] < alphaCutoff) continue;
                }
                const tc = sampleTex(baseTex, tu, tv, true);
                if (!leafy && tc[3] < alphaCutoff) continue;
                cr *= tc[0]; cg *= tc[1]; cb *= tc[2];
              }

              let fnx = (w0 * nrm[i0 * 3] + w1 * nrm[i1 * 3] + w2 * nrm[i2 * 3]) * nFlip;
              let fny = (w0 * nrm[i0 * 3 + 1] + w1 * nrm[i1 * 3 + 1] + w2 * nrm[i2 * 3 + 1]) * nFlip;
              let fnz = (w0 * nrm[i0 * 3 + 2] + w1 * nrm[i1 * 3 + 2] + w2 * nrm[i2 * 3 + 2]) * nFlip;
              const nl = Math.hypot(fnx, fny, fnz) || 1;
              fnx /= nl; fny /= nl; fnz /= nl;

              zBuf[fi] = z;
              rBuf[fi] = Math.max(0, Math.min(1, cr));
              gBuf[fi] = Math.max(0, Math.min(1, cg));
              bBuf[fi] = Math.max(0, Math.min(1, cb));
              aBuf[fi] = 1;
              nxBuf[fi] = fnx; nyBuf[fi] = fny; nzBuf[fi] = fnz;
              dBuf[fi] = Math.max(0, Math.min(1, (z / radius) * 0.5 + 0.5));
            }
          }
        }
      }

      // Downsample 2x2 SSAA cell into output atlas (row iy=0 is bottom v=0 in OpenGL UVs -> write at atlas bottom-up so flipY=true matches!)
      const dstCellX = ix * cellPx;
      const dstCellY = (GRID - 1 - iy) * cellPx;
      for (let ty = 0; ty < cellPx; ty++) {
        for (let tx = 0; tx < cellPx; tx++) {
          let sr = 0, sg = 0, sb = 0, sa = 0, snx = 0, sny = 0, snz = 0, sd = 0;
          for (let sy = 0; sy < ss; sy++) {
            for (let sx = 0; sx < ss; sx++) {
              const fi = (ty * ss + sy) * hiPx + (tx * ss + sx);
              const a = aBuf[fi];
              if (a > 0) {
                sr += rBuf[fi]; sg += gBuf[fi]; sb += bBuf[fi]; sa += a;
                snx += nxBuf[fi]; sny += nyBuf[fi]; snz += nzBuf[fi]; sd += dBuf[fi];
              }
            }
          }
          const outIdx = ((dstCellY + ty) * atlasSize + (dstCellX + tx)) * 4;
          if (sa > 0) {
            albedoOut[outIdx] = Math.round(linearToSrgb(sr / sa) * 255);
            albedoOut[outIdx + 1] = Math.round(linearToSrgb(sg / sa) * 255);
            albedoOut[outIdx + 2] = Math.round(linearToSrgb(sb / sa) * 255);
            albedoOut[outIdx + 3] = Math.round((sa / (ss * ss)) * 255);
            const nl = Math.hypot(snx, sny, snz) || 1;
            normalOut[outIdx] = Math.round(((snx / nl) * 0.5 + 0.5) * 255);
            normalOut[outIdx + 1] = Math.round(((sny / nl) * 0.5 + 0.5) * 255);
            normalOut[outIdx + 2] = Math.round(((snz / nl) * 0.5 + 0.5) * 255);
            normalOut[outIdx + 3] = Math.round((sd / sa) * 255);
          } else {
            normalOut[outIdx] = 128;
            normalOut[outIdx + 1] = 255;
            normalOut[outIdx + 2] = 128;
            normalOut[outIdx + 3] = 128;
          }
        }
      }
    }
  }

  const sdfRadius = spec.sdfRadiusPx ?? 0;
  dilateAtlas(albedoOut, normalOut, atlasSize, sdfRadius > 0 ? Math.max(4, Math.ceil(sdfRadius) + 2) : 2);
  if (sdfRadius > 0) applyPerCellSdfAlpha(albedoOut, atlasSize, sdfRadius);
  return {
    id: spec.id,
    asset: spec.asset,
    center: [Number(cx.toFixed(4)), Number(cy.toFixed(4)), Number(cz.toFixed(4))],
    radius: Number(radius.toFixed(4)),
    minY: Number(model.minY.toFixed(4)),
    maxY: Number(model.maxY.toFixed(4)),
    albedo: albedoOut,
    normal: normalOut,
  };
}

export async function runImpostorBaker(options = {}) {
  const onlySet = options.only ? new Set(options.only) : null;
  const atlasSize = options.size ?? 512;
  const dryRun = Boolean(options.dryRun);

  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  if (!dryRun) await fsp.mkdir(OUT_DIR, { recursive: true });

  const selected = IMPOSTOR_ARCHETYPES.filter((a) => !onlySet || onlySet.has(a.id) || onlySet.has(a.asset));
  const manifest = {};
  let totalBytes = 0;

  for (const spec of selected) {
    const glbPath = path.join(MODELS_DIR, `${spec.asset}.glb`);
    if (!fs.existsSync(glbPath)) {
      throw new Error(`Missing sculpted GLB for impostor bake: ${glbPath}`);
    }
    const baked = await bakeArchetype(io, spec, atlasSize);
    const normalSize = Math.max(256, Math.floor(atlasSize / 2));
    const albedoBuf = await sharp(Buffer.from(baked.albedo), {
      raw: { width: atlasSize, height: atlasSize, channels: 4 },
    }).webp({ quality: 72, alphaQuality: spec.sdfRadiusPx ? 96 : 82, effort: 6 }).toBuffer();
    const normalBuf = await sharp(Buffer.from(baked.normal), {
      raw: { width: atlasSize, height: atlasSize, channels: 4 },
    })
      .resize(normalSize, normalSize, { fit: 'fill', kernel: 'mitchell' })
      .webp({ quality: 64, alphaQuality: 68, smartSubsample: false, effort: 6 })
      .toBuffer();

    manifest[spec.id] = {
      center: baked.center,
      radius: baked.radius,
      minY: baked.minY,
      maxY: baked.maxY,
      grid: GRID,
      size: atlasSize,
    };

    if (!dryRun) {
      await fsp.writeFile(path.join(OUT_DIR, `${spec.id}-albedo.webp`), albedoBuf);
      await fsp.writeFile(path.join(OUT_DIR, `${spec.id}-normal.webp`), normalBuf);
    }
    totalBytes += albedoBuf.byteLength + normalBuf.byteLength;
    console.log(
      `  ${spec.id.padEnd(24)} r=${baked.radius.toFixed(2)}m cy=${baked.center[1].toFixed(2)}m | `
      + `albedo=${(albedoBuf.byteLength / 1024).toFixed(1)} KB, normal=${(normalBuf.byteLength / 1024).toFixed(1)} KB`,
    );
  }
  console.log(`Baked ${selected.length} 8x8 hemi-octahedral impostor archetypes (${(totalBytes / 1024).toFixed(1)} KB total WebP).`);
  return { manifest, totalBytes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      size: { type: 'string', default: '512' },
      'dry-run': { type: 'boolean', default: false },
    },
    strict: true,
  });
  const only = values.only ? values.only.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
  const size = Number(values.size);
  if (!Number.isInteger(size) || size < 256 || size % GRID !== 0) {
    throw new Error(`--size must be a multiple of ${GRID} >= 256, got ${values.size}`);
  }
  await runImpostorBaker({ only, size, dryRun: values['dry-run'] });
}

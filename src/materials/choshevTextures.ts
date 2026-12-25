/**
 * Lazy procedural four-yarn woven tapestry textures for the Ma'aseh Choshev Shittos
 * (`maasehChoshevWeave`) on the Paroches (all Sanctuary eras) and Yerios HaMishkan
 * (Mishkan, Shiloh, Givon).
 *
 * Strictly primary-source four matte dyed yarns (Shemos 26:1, 31; Yoma 71b–72b):
 *   - Techeiles    #28548a
 *   - Argaman      #6e2c52
 *   - Tola'as Shani #9a2626
 *   - Shesh linen  #dfd4be
 * Zero gold thread, zero metallic sheen, and zero Avodah Zarah / non-Torah iconography.
 *
 * Zero-cost on default boot: nothing is allocated while `mode === 'rashi_lion_eagle'`.
 */
import * as THREE from 'three';
import type { MaasehChoshevWeaveOption } from '../data/shittahDefaults';
import type { MaterialLibrary } from './textures';

/** Authentic four-yarn matte palette (zero gold / zero metallic). */
export const FOUR_YARN_PALETTE = {
  techeiles: '#28548a',
  techeilesDeep: '#1b3a62',
  techeilesLight: '#3c6da8',
  argaman: '#6e2c52',
  argamanDeep: '#4c1d38',
  argamanLight: '#8e426e',
  shani: '#9a2626',
  shaniDeep: '#6c1818',
  shaniLight: '#bc3f3f',
  shesh: '#dfd4be',
  sheshDeep: '#beb196',
  sheshLight: '#efe7d6',
} as const;

interface SavedMaterialSlots {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  normalScaleX: number;
  normalScaleY: number;
  aoMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  metalnessMap: THREE.Texture | null;
  roughness: number;
  metalness: number;
}

interface WeaveTextureCache {
  rambamFront?: THREE.Texture;
  rambamBack?: THREE.Texture;
  rambamYerios?: THREE.Texture;
  rambanMatched?: THREE.Texture;
  rambanYerios?: THREE.Texture;
  twillNormal?: THREE.Texture;
}

const cache: WeaveTextureCache = {};
const ownedTextures = new Set<THREE.Texture>();
const savedOriginals = new WeakMap<THREE.MeshStandardMaterial, SavedMaterialSlots>();
const overriddenMaterials = new Set<THREE.MeshStandardMaterial>();
const disposeCleanups = new WeakMap<THREE.MeshStandardMaterial, () => void>();
let activeMode: MaasehChoshevWeaveOption = 'rashi_lion_eagle';

function isOwned(tex: THREE.Texture | null | undefined): boolean {
  return Boolean(tex && ownedTextures.has(tex));
}

function registerTexture<T extends THREE.Texture>(
  tex: T,
  name: string,
  slot?: keyof WeaveTextureCache,
): T {
  tex.name = name;
  ownedTextures.add(tex);
  const onDispose = (): void => {
    ownedTextures.delete(tex);
    if (slot && cache[slot] === tex) cache[slot] = undefined;
    tex.removeEventListener('dispose', onDispose);
  };
  tex.addEventListener('dispose', onDispose);
  return tex;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Node/headless fallback DataTexture so unit tests run cleanly without DOM canvas. */
function makeNodeColorTexture(
  width: number,
  height: number,
  seed: number,
  wrap: THREE.Wrapping,
  name: string,
  slot: keyof WeaveTextureCache,
): THREE.DataTexture {
  const palette: readonly (readonly [number, number, number])[] = [
    [0x28, 0x54, 0x8a], // techeiles
    [0x6e, 0x2c, 0x52], // argaman
    [0x9a, 0x26, 0x26], // tola'as shani
    [0xdf, 0xd4, 0xbe], // shesh
  ];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = ((x >> 1) + (y >> 1) + seed) & 3;
      const [r, g, b] = palette[idx]!;
      const k = (y * width + x) * 4;
      data[k] = r;
      data[k + 1] = g;
      data[k + 2] = b;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = wrap;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return registerTexture(tex, name, slot);
}

/** Subtle 128×128 seamless woven warp/weft twill normal map (zero animal embossing bleed-through). */
function getTwillNormal(): THREE.Texture {
  if (cache.twillNormal) return cache.twillNormal;
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x / n) * Math.PI * 2;
      const v = (y / n) * Math.PI * 2;
      // 24-ply warp/weft interlacing twill ridges
      const warp = Math.cos(u * 32) * 0.28 + Math.cos((u + v) * 16) * 0.14;
      const weft = Math.cos(v * 32) * 0.28 - Math.cos((u + v) * 16) * 0.14;
      const nx = Math.max(-1, Math.min(1, warp * 0.36));
      const ny = Math.max(-1, Math.min(1, weft * 0.36));
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const k = (y * n + x) * 4;
      data[k] = Math.round((nx * 0.5 + 0.5) * 255);
      data[k + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[k + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cache.twillNormal = registerTexture(tex, 'choshev-twill-normal', 'twillNormal');
  return tex;
}

/** Overlay fine linen-and-wool warp/weft thread grain over a completed 2D canvas drawing. */
function overlayWovenGrain(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  // Horizontal weft ribs
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255, 250, 240, 0.065)' : 'rgba(18, 12, 10, 0.08)';
    ctx.fillRect(0, y, w, 2);
  }
  // Vertical warp threads with subtle twill offset
  for (let x = 0; x < w; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255, 248, 236, 0.055)' : 'rgba(15, 10, 14, 0.07)';
    ctx.fillRect(x, 0, 2, h);
  }
  // Diagonal 2/2 twill micro-hatch
  ctx.strokeStyle = 'rgba(24, 16, 20, 0.045)';
  ctx.lineWidth = 1;
  const step = 12;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += step) {
    ctx.moveTo(d, 0);
    ctx.lineTo(d + h, h);
  }
  ctx.stroke();
  ctx.restore();
}

function finishCanvasTexture(
  canvas: HTMLCanvasElement,
  wrap: THREE.Wrapping,
  name: string,
  slot: keyof WeaveTextureCache,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = wrap;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return registerTexture(tex, name, slot);
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inset: number,
  thickness: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineJoin = 'miter';
  const off = inset + thickness * 0.5;
  ctx.strokeRect(off, off, w - off * 2, h - off * 2);
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Eight-petal woven rosette (pure geometric floral medallion, zero iconography). */
function drawWovenRosette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  outerColor: string,
  petalColor: string,
  innerColor: string,
  ringColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Scalloped woven outer disc
  ctx.fillStyle = outerColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = Math.max(2, radius * 0.065);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
  ctx.stroke();

  // 8 woven petals
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = i % 2 === 0 ? petalColor : innerColor;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.16);
    ctx.quadraticCurveTo(radius * 0.24, -radius * 0.48, 0, -radius * 0.78);
    ctx.quadraticCurveTo(-radius * 0.24, -radius * 0.48, 0, -radius * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Central woven knot
  ctx.fillStyle = ringColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = outerColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Eight-pointed loom-woven star-lozenge (stepped textile motif for matched faces). */
function drawWovenStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fillA: string,
  fillB: string,
  outline: string,
  core: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const drawOctagram = (rOuter: number, rInner: number, fill: string, stroke?: string) => {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? rOuter : rInner;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(2, radius * 0.05);
      ctx.stroke();
    }
  };
  drawOctagram(radius, radius * 0.56, fillA, outline);
  drawOctagram(radius * 0.66, radius * 0.36, fillB, outline);
  drawDiamond(ctx, 0, 0, radius * 0.26, radius * 0.26, core, outline, Math.max(1.5, radius * 0.035));
  ctx.restore();
}

/** Stylized woven botanical pomegranate/blossom bud (pure 4-yarn textile geometry). */
function drawWovenBlossom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  bodyColor: string,
  crownColor: string,
  accentColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Stylized crown calyx at top
  ctx.fillStyle = crownColor;
  ctx.beginPath();
  ctx.moveTo(-r * 0.35, -r * 0.58);
  ctx.lineTo(-r * 0.2, -r * 1.0);
  ctx.lineTo(0, -r * 0.75);
  ctx.lineTo(r * 0.2, -r * 1.0);
  ctx.lineTo(r * 0.35, -r * 0.58);
  ctx.closePath();
  ctx.fill();
  // Rounded woven body
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, r * 0.06, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = crownColor;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.stroke();
  // Inner diamond seed-mark
  drawDiamond(ctx, 0, r * 0.06, r * 0.28, r * 0.28, accentColor);
  ctx.restore();
}

/**
 * Rambam / Gur Aryeh / Mizrachi — FRONT face (Pattern A):
 * Deep Techeiles woven field with bold round eight-petal medallions in Tola'as Shani & Shesh,
 * flanked by Argaman braided frames.
 */
function buildRambamFrontTexture(anisotropy: number): THREE.Texture {
  if (cache.rambamFront) return cache.rambamFront;
  const w = 512;
  const h = 1024;
  const canvas = makeCanvas(w, h);
  if (!canvas) {
    cache.rambamFront = makeNodeColorTexture(16, 32, 1, THREE.ClampToEdgeWrapping, 'choshev-rambam-front', 'rambamFront');
    return cache.rambamFront;
  }
  const ctx = canvas.getContext('2d')!;
  const C = FOUR_YARN_PALETTE;

  // Deep Techeiles woven ground
  ctx.fillStyle = C.techeiles;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal woven bands across the Techeiles ground
  for (let y = 70; y < h - 70; y += 36) {
    ctx.fillStyle = y % 72 === 0 ? C.techeilesDeep : C.techeilesLight;
    ctx.globalAlpha = 0.24;
    ctx.fillRect(58, y, w - 116, 12);
  }
  ctx.globalAlpha = 1;

  // Nested 4-yarn borders
  drawFrame(ctx, w, h, 0, 12, C.shesh);
  drawFrame(ctx, w, h, 12, 8, C.argaman);
  drawFrame(ctx, w, h, 20, 26, C.shani);
  drawFrame(ctx, w, h, 46, 6, C.shesh);
  drawFrame(ctx, w, h, 52, 12, C.argaman);
  drawFrame(ctx, w, h, 64, 5, C.shesh);

  // Woven Shesh & Techeiles bead-chain along the scarlet border
  for (let x = 44; x <= w - 44; x += 28) {
    drawDiamond(ctx, x, 33, 8, 8, C.shesh, C.techeilesDeep, 1.5);
    drawDiamond(ctx, x, h - 33, 8, 8, C.shesh, C.techeilesDeep, 1.5);
  }
  for (let y = 62; y <= h - 62; y += 28) {
    drawDiamond(ctx, 33, y, 8, 8, C.shesh, C.techeilesDeep, 1.5);
    drawDiamond(ctx, w - 33, y, 8, 8, C.shesh, C.techeilesDeep, 1.5);
  }

  // Inner medallion field: 4 tall tiers of bold circular woven rosettes
  const fieldTop = 92;
  const fieldBot = h - 92;
  const rows = 4;
  const stepY = (fieldBot - fieldTop) / rows;
  for (let r = 0; r < rows; r++) {
    const cy = fieldTop + (r + 0.5) * stepY;
    // Framed woven band divider between tiers
    if (r > 0) {
      const by = fieldTop + r * stepY;
      ctx.fillStyle = C.argaman;
      ctx.fillRect(72, by - 9, w - 144, 18);
      ctx.fillStyle = C.shesh;
      ctx.fillRect(72, by - 11, w - 144, 3);
      ctx.fillRect(72, by + 8, w - 144, 3);
      for (let x = 96; x <= w - 96; x += 32) {
        drawDiamond(ctx, x, by, 6, 5, C.shesh);
      }
    }
    // Large central circular medallion
    drawWovenRosette(ctx, w * 0.5, cy, 74, C.shani, C.shesh, C.argamanLight, C.sheshLight);
    // Flanking corner woven buds inside each tier
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        drawDiamond(ctx, w * 0.5 + sx * 130, cy + sy * 62, 22, 22, C.argaman, C.shesh, 2.5);
        drawDiamond(ctx, w * 0.5 + sx * 130, cy + sy * 62, 10, 10, C.shaniLight);
      }
    }
  }

  overlayWovenGrain(ctx, w, h);
  cache.rambamFront = finishCanvasTexture(canvas, THREE.ClampToEdgeWrapping, 'choshev-rambam-front', 'rambamFront', anisotropy);
  return cache.rambamFront;
}

/**
 * Rambam / Gur Aryeh / Mizrachi — BACK face (Pattern B, visibly contrasting!):
 * Rich Argaman-and-Shani field with a bold diagonal stepped-diamond lattice in Shesh linen
 * holding woven Techeiles & Tola'as Shani botanical pomegranate/blossom motifs.
 */
function buildRambamBackTexture(anisotropy: number): THREE.Texture {
  if (cache.rambamBack) return cache.rambamBack;
  const w = 512;
  const h = 1024;
  const canvas = makeCanvas(w, h);
  if (!canvas) {
    cache.rambamBack = makeNodeColorTexture(16, 32, 2, THREE.ClampToEdgeWrapping, 'choshev-rambam-back', 'rambamBack');
    return cache.rambamBack;
  }
  const ctx = canvas.getContext('2d')!;
  const C = FOUR_YARN_PALETTE;

  // Rich Argaman ground (distinct from Front's Techeiles ground!)
  ctx.fillStyle = C.argaman;
  ctx.fillRect(0, 0, w, h);

  // Diagonal stepped-diamond lattice across the entire inner field
  ctx.save();
  ctx.beginPath();
  ctx.rect(68, 68, w - 136, h - 136);
  ctx.clip();

  const cellW = 124;
  const cellH = 148;
  const rowStep = cellH * 0.5;
  for (let row = -1; row <= Math.ceil(h / rowStep) + 2; row++) {
    for (let col = -1; col <= Math.ceil(w / cellW) + 1; col++) {
      const cx = 68 + col * cellW + (row % 2 === 0 ? cellW * 0.5 : 0);
      const cy = 68 + row * rowStep;
      const alt = (row + col) % 2 === 0;
      // Alternating Shani / Argaman-deep diamond lozenge cells
      drawDiamond(
        ctx,
        cx,
        cy,
        cellW * 0.48,
        cellH * 0.48,
        alt ? C.shaniDeep : C.argamanDeep,
        C.shesh,
        5,
      );
      drawDiamond(
        ctx,
        cx,
        cy,
        cellW * 0.39,
        cellH * 0.39,
        alt ? C.shani : C.argaman,
        C.techeilesLight,
        2,
      );
      // Alternating woven pomegranate blossom and stepped Techeiles-Shesh lozenge
      if (alt) {
        drawWovenBlossom(ctx, cx, cy, 24, C.techeiles, C.shesh, C.shaniLight);
      } else {
        drawDiamond(ctx, cx, cy, 22, 26, C.shesh, C.techeilesDeep, 2.5);
        drawDiamond(ctx, cx, cy, 11, 13, C.techeiles);
      }
    }
  }
  ctx.restore();

  // Contrasting outer borders: Techeiles main frame instead of Shani!
  drawFrame(ctx, w, h, 0, 12, C.shesh);
  drawFrame(ctx, w, h, 12, 8, C.shani);
  drawFrame(ctx, w, h, 20, 26, C.techeiles);
  drawFrame(ctx, w, h, 46, 6, C.shesh);
  drawFrame(ctx, w, h, 52, 12, C.shani);
  drawFrame(ctx, w, h, 64, 5, C.shesh);

  // Woven chevron bars along the Techeiles border
  for (let x = 40; x <= w - 40; x += 24) {
    ctx.fillStyle = x % 48 === 0 ? C.shesh : C.argamanLight;
    ctx.fillRect(x - 4, 24, 8, 18);
    ctx.fillRect(x - 4, h - 42, 8, 18);
  }
  for (let y = 56; y <= h - 56; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? C.shesh : C.argamanLight;
    ctx.fillRect(24, y - 4, 18, 8);
    ctx.fillRect(w - 42, y - 4, 18, 8);
  }

  overlayWovenGrain(ctx, w, h);
  cache.rambamBack = finishCanvasTexture(canvas, THREE.ClampToEdgeWrapping, 'choshev-rambam-back', 'rambamBack', anisotropy);
  return cache.rambamBack;
}

/**
 * Rambam / Gur Aryeh / Mizrachi — Seamless tiling Yerios HaMishkan tapestry (512×512).
 * Contrasting alternating woven bands of Techeiles circular rosettes and Argaman-Shani
 * pomegranate-and-lozenge lattice across each 4-amah yeri'ah panel.
 */
function buildRambamYeriosTexture(anisotropy: number): THREE.Texture {
  if (cache.rambamYerios) return cache.rambamYerios;
  const n = 512;
  const canvas = makeCanvas(n, n);
  if (!canvas) {
    cache.rambamYerios = makeNodeColorTexture(16, 16, 3, THREE.RepeatWrapping, 'choshev-rambam-yerios', 'rambamYerios');
    return cache.rambamYerios;
  }
  const ctx = canvas.getContext('2d')!;
  const C = FOUR_YARN_PALETTE;

  // Upper half: Techeiles medallion band; lower half: Argaman/Shani diamond trellis band
  ctx.fillStyle = C.techeiles;
  ctx.fillRect(0, 0, n, n * 0.5);
  ctx.fillStyle = C.argaman;
  ctx.fillRect(0, n * 0.5, n, n * 0.5);

  // Horizontal Shesh & Shani woven seam dividers (seamless at y = 0, n/2, n)
  const drawSeamBand = (y: number) => {
    ctx.fillStyle = C.shani;
    ctx.fillRect(0, y - 14, n, 28);
    ctx.fillStyle = C.shesh;
    ctx.fillRect(0, y - 16, n, 4);
    ctx.fillRect(0, y + 12, n, 4);
    for (let x = 16; x < n; x += 32) {
      drawDiamond(ctx, x, y, 7, 7, C.shesh, C.techeilesDeep, 1.5);
    }
  };
  drawSeamBand(0);
  drawSeamBand(n);
  drawSeamBand(n * 0.5);

  // Top band: two circular woven rosettes + corner diamonds
  for (const cx of [n * 0.25, n * 0.75]) {
    drawWovenRosette(ctx, cx, n * 0.25, 72, C.shani, C.shesh, C.argamanLight, C.sheshLight);
  }
  for (const cx of [0, n * 0.5, n]) {
    drawDiamond(ctx, cx, n * 0.25, 30, 44, C.argaman, C.shesh, 3);
    drawDiamond(ctx, cx, n * 0.25, 14, 20, C.shaniLight);
  }

  // Bottom band: stepped Shesh diamond lattice with woven blossoms
  for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * (n / 4);
    drawDiamond(ctx, cx, n * 0.75, 58, 72, i % 2 === 0 ? C.shani : C.argamanDeep, C.shesh, 4);
    if (i % 2 === 0) {
      drawWovenBlossom(ctx, cx, n * 0.75, 24, C.techeiles, C.shesh, C.shaniLight);
    } else {
      drawDiamond(ctx, cx, n * 0.75, 22, 28, C.shesh, C.techeilesDeep, 2.5);
      drawDiamond(ctx, cx, n * 0.75, 10, 14, C.techeiles);
    }
  }

  overlayWovenGrain(ctx, n, n);
  cache.rambamYerios = finishCanvasTexture(canvas, THREE.RepeatWrapping, 'choshev-rambam-yerios', 'rambamYerios', anisotropy);
  return cache.rambamYerios;
}

/**
 * Ramban on Shemos 26:1 — MATCHED symmetrical four-yarn tapestry shared identically on BOTH
 * front (`parochesTapestry`) and back (`parochesBackTapestry`) faces.
 * Luminous Shesh-and-Techeiles woven linen field with symmetrical eight-pointed loom-woven
 * star medallions in Tola'as Shani, Argaman, and Techeiles — clearly distinct from both
 * Rashi (lion/eagle) and Rambam (contrasting front/back designs).
 */
function buildRambanMatchedTexture(anisotropy: number): THREE.Texture {
  if (cache.rambanMatched) return cache.rambanMatched;
  const w = 512;
  const h = 1024;
  const canvas = makeCanvas(w, h);
  if (!canvas) {
    cache.rambanMatched = makeNodeColorTexture(16, 32, 0, THREE.ClampToEdgeWrapping, 'choshev-ramban-matched', 'rambanMatched');
    return cache.rambanMatched;
  }
  const ctx = canvas.getContext('2d')!;
  const C = FOUR_YARN_PALETTE;

  // Warm twisted Shesh linen ground — immediately distinct and luminous on both matched faces
  ctx.fillStyle = C.shesh;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven linen damask grid across the inner field
  ctx.save();
  ctx.beginPath();
  ctx.rect(68, 68, w - 136, h - 136);
  ctx.clip();
  ctx.strokeStyle = C.sheshDeep;
  ctx.lineWidth = 2;
  for (let d = -h; d < w + h; d += 36) {
    ctx.beginPath();
    ctx.moveTo(d, 68);
    ctx.lineTo(d + h, h + 68);
    ctx.moveTo(d + h, 68);
    ctx.lineTo(d, h + 68);
    ctx.stroke();
  }
  ctx.restore();

  // Balanced bilateral four-yarn nested borders
  drawFrame(ctx, w, h, 0, 12, C.techeiles);
  drawFrame(ctx, w, h, 12, 8, C.shesh);
  drawFrame(ctx, w, h, 20, 24, C.argaman);
  drawFrame(ctx, w, h, 44, 6, C.shesh);
  drawFrame(ctx, w, h, 50, 14, C.shani);
  drawFrame(ctx, w, h, 64, 6, C.techeiles);

  // Alternating four-yarn squares along the Argaman border
  for (let x = 40; x <= w - 40; x += 28) {
    drawDiamond(ctx, x, 32, 7, 7, x % 56 === 0 ? C.shesh : C.techeilesLight, C.shaniDeep, 1.2);
    drawDiamond(ctx, x, h - 32, 7, 7, x % 56 === 0 ? C.shesh : C.techeilesLight, C.shaniDeep, 1.2);
  }
  for (let y = 56; y <= h - 56; y += 28) {
    drawDiamond(ctx, 32, y, 7, 7, y % 56 === 0 ? C.shesh : C.techeilesLight, C.shaniDeep, 1.2);
    drawDiamond(ctx, w - 32, y, 7, 7, y % 56 === 0 ? C.shesh : C.techeilesLight, C.shaniDeep, 1.2);
  }

  // Symmetrical vertical loom-woven axis: 3 grand matched 8-pointed star medallions + linking blossoms
  const centers = [240, 512, 784];
  for (const cy of centers) {
    // Framed Techeiles & Argaman lozenge halo behind each woven star
    drawDiamond(ctx, w * 0.5, cy, 138, 120, C.techeiles, C.argaman, 5);
    drawDiamond(ctx, w * 0.5, cy, 124, 106, C.techeilesDeep, C.sheshLight, 2.5);
    drawWovenStar(ctx, w * 0.5, cy, 86, C.shani, C.argamanLight, C.sheshLight, C.shesh);
  }
  // Linking symmetrical blossoms between medallions & at top/bottom
  for (const cy of [124, 376, 648, 900]) {
    drawWovenBlossom(ctx, w * 0.5, cy, 24, C.shani, C.techeiles, C.sheshLight);
    for (const sx of [-1, 1]) {
      drawWovenStar(ctx, w * 0.5 + sx * 124, cy, 32, C.techeiles, C.argaman, C.sheshLight, C.shaniLight);
    }
  }

  overlayWovenGrain(ctx, w, h);
  cache.rambanMatched = finishCanvasTexture(canvas, THREE.ClampToEdgeWrapping, 'choshev-ramban-matched', 'rambanMatched', anisotropy);
  return cache.rambanMatched;
}

/**
 * Ramban on Shemos 26:1 — Seamless tiling matched Yerios HaMishkan weave (512×512).
 * Clean symmetrical four-yarn woven stars & blossoms on a twisted Shesh-and-Techeiles ground.
 */
function buildRambanYeriosTexture(anisotropy: number): THREE.Texture {
  if (cache.rambanYerios) return cache.rambanYerios;
  const n = 512;
  const canvas = makeCanvas(n, n);
  if (!canvas) {
    cache.rambanYerios = makeNodeColorTexture(16, 16, 4, THREE.RepeatWrapping, 'choshev-ramban-yerios', 'rambanYerios');
    return cache.rambanYerios;
  }
  const ctx = canvas.getContext('2d')!;
  const C = FOUR_YARN_PALETTE;

  // Warm twisted Shesh linen ground with subtle woven trellis
  ctx.fillStyle = C.shesh;
  ctx.fillRect(0, 0, n, n);
  ctx.strokeStyle = C.sheshDeep;
  ctx.lineWidth = 2;
  for (let d = -n; d <= n * 2; d += 32) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + n, n);
    ctx.moveTo(d + n, 0);
    ctx.lineTo(d, n);
    ctx.stroke();
  }

  // Seamless four-yarn edge stripes at y = 0 and y = n
  for (const y of [0, n]) {
    ctx.fillStyle = C.techeiles;
    ctx.fillRect(0, y - 16, n, 32);
    ctx.fillStyle = C.argaman;
    ctx.fillRect(0, y - 10, n, 20);
    ctx.fillStyle = C.shani;
    ctx.fillRect(0, y - 4, n, 8);
  }

  // Two symmetrical loom-woven medallions per 4-amah tile + tiled corner stars
  for (const cx of [n * 0.25, n * 0.75]) {
    drawDiamond(ctx, cx, n * 0.5, 108, 128, C.techeiles, C.argaman, 4);
    drawWovenStar(ctx, cx, n * 0.5, 74, C.shani, C.argamanLight, C.sheshLight, C.shesh);
  }
  for (const cx of [0, n * 0.5, n]) {
    drawWovenBlossom(ctx, cx, n * 0.24, 24, C.argaman, C.techeiles, C.sheshLight);
    drawWovenBlossom(ctx, cx, n * 0.76, 24, C.shani, C.techeiles, C.sheshLight);
  }

  overlayWovenGrain(ctx, n, n);
  cache.rambanYerios = finishCanvasTexture(canvas, THREE.RepeatWrapping, 'choshev-ramban-yerios', 'rambanYerios', anisotropy);
  return cache.rambanYerios;
}

function trackMaterialDisposal(mat: THREE.MeshStandardMaterial): void {
  if (disposeCleanups.has(mat)) return;
  const onDispose = (): void => {
    overriddenMaterials.delete(mat);
    mat.removeEventListener('dispose', onDispose);
    disposeCleanups.delete(mat);
  };
  mat.addEventListener('dispose', onDispose);
  disposeCleanups.set(mat, () => {
    mat.removeEventListener('dispose', onDispose);
    disposeCleanups.delete(mat);
  });
}

function captureOriginal(
  mat: THREE.MeshStandardMaterial,
  fallbackSource?: THREE.MeshStandardMaterial,
): void {
  // Always refresh the saved original if the material currently carries a non-owned texture
  // (for example after loadInteriorPhotos / loadEraTextures / reloadPhotorealisticTextures upgraded it).
  if (!isOwned(mat.map)) {
    savedOriginals.set(mat, {
      map: mat.map,
      normalMap: mat.normalMap,
      normalScaleX: mat.normalScale.x,
      normalScaleY: mat.normalScale.y,
      aoMap: mat.aoMap,
      roughnessMap: mat.roughnessMap,
      metalnessMap: mat.metalnessMap,
      roughness: mat.roughness,
      metalness: mat.metalness,
    });
  } else if (!savedOriginals.has(mat) && fallbackSource) {
    const inherited = savedOriginals.get(fallbackSource);
    if (inherited) savedOriginals.set(mat, { ...inherited });
  }
}

function applyOverride(
  mat: THREE.MeshStandardMaterial,
  map: THREE.Texture,
  normalMap: THREE.Texture,
  fallbackSource?: THREE.MeshStandardMaterial,
): void {
  captureOriginal(mat, fallbackSource);
  mat.map = map;
  mat.normalMap = normalMap;
  mat.normalScale.set(0.55, 0.55);
  // Clear baked lion/eagle AO/roughness/metalness maps so no old silhouette bleeds through.
  mat.aoMap = null;
  mat.roughnessMap = null;
  mat.metalnessMap = null;
  mat.roughness = 0.88;
  mat.metalness = 0;
  mat.needsUpdate = true;
  overriddenMaterials.add(mat);
  trackMaterialDisposal(mat);
}

function restoreMaterial(mat: THREE.MeshStandardMaterial): void {
  const saved = savedOriginals.get(mat);
  if (!saved) {
    overriddenMaterials.delete(mat);
    disposeCleanups.get(mat)?.();
    return;
  }
  // Only overwrite slots that still hold our generated textures (preserve any fresh photo upgrade).
  if (isOwned(mat.map)) mat.map = saved.map;
  if (isOwned(mat.normalMap)) {
    mat.normalMap = saved.normalMap;
    mat.normalScale.set(saved.normalScaleX, saved.normalScaleY);
  }
  if (mat.aoMap === null && saved.aoMap) mat.aoMap = saved.aoMap;
  if (mat.roughnessMap === null && saved.roughnessMap) mat.roughnessMap = saved.roughnessMap;
  if (mat.metalnessMap === null && saved.metalnessMap) mat.metalnessMap = saved.metalnessMap;
  mat.roughness = saved.roughness;
  mat.metalness = saved.metalness;
  mat.needsUpdate = true;
  overriddenMaterials.delete(mat);
  disposeCleanups.get(mat)?.();
}

function collectYeriosMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const found = new Set<THREE.MeshStandardMaterial>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!mat) return;
    const list = Array.isArray(mat) ? mat : [mat];
    for (const item of list) {
      if (item instanceof THREE.MeshStandardMaterial && item.name === 'era-yerios') {
        found.add(item);
      }
    }
  });
  return [...found];
}

/**
 * Temporarily restore original library textures before `photoTextures.ts` runs
 * `loadInteriorPhotos()` / `reloadPhotorealisticTextures()` so `disposeMaps()`
 * never disposes our cached procedural weave textures. Call `applyMaasehChoshevWeave`
 * again immediately after the upgrade resolves.
 */
export function restoreMaasehChoshevOriginals(
  root: THREE.Object3D,
  materials: MaterialLibrary,
): void {
  if (overriddenMaterials.size === 0) return;
  restoreMaterial(materials.parochesTapestry);
  restoreMaterial(materials.parochesBackTapestry);
  for (const yerios of collectYeriosMaterials(root)) restoreMaterial(yerios);
  for (const mat of [...overriddenMaterials]) restoreMaterial(mat);
}

/**
 * Apply the selected Ma'aseh Choshev Shittah across the Paroches (`parochesTapestry`,
 * `parochesBackTapestry`) and any `era-yerios` ceiling/curtain materials under `root`.
 *
 * On the default `'rashi_lion_eagle'` with no active overrides, returns immediately at 0 cost.
 */
export function applyMaasehChoshevWeave(
  root: THREE.Object3D,
  materials: MaterialLibrary,
  mode: MaasehChoshevWeaveOption,
): void {
  activeMode = mode;

  if (mode === 'rashi_lion_eagle') {
    if (overriddenMaterials.size === 0) return;
    restoreMaasehChoshevOriginals(root, materials);
    return;
  }

  const anisotropy = Math.min(
    8,
    Math.max(1, materials.parochesTapestry.map?.anisotropy ?? materials.jerusalemLimestone.map?.anisotropy ?? 4),
  );
  const twillNormal = getTwillNormal();

  if (mode === 'rambam_unspecified_two_faces') {
    const front = buildRambamFrontTexture(anisotropy);
    const back = buildRambamBackTexture(anisotropy);
    const yeriosTex = buildRambamYeriosTexture(anisotropy);
    applyOverride(materials.parochesTapestry, front, twillNormal);
    applyOverride(materials.parochesBackTapestry, back, twillNormal);
    for (const yerios of collectYeriosMaterials(root)) {
      applyOverride(yerios, yeriosTex, twillNormal, materials.parochesTapestry);
    }
    return;
  }

  // mode === 'ramban_matched_faces': identical matched four-yarn weave on both front and back faces!
  const matched = buildRambanMatchedTexture(anisotropy);
  const yeriosMatched = buildRambanYeriosTexture(anisotropy);
  applyOverride(materials.parochesTapestry, matched, twillNormal);
  applyOverride(materials.parochesBackTapestry, matched, twillNormal);
  for (const yerios of collectYeriosMaterials(root)) {
    applyOverride(yerios, yeriosMatched, twillNormal, materials.parochesTapestry);
  }
}

/** Current applied Ma'aseh Choshev weave mode. */
export function getActiveMaasehChoshevWeave(): MaasehChoshevWeaveOption {
  return activeMode;
}

/**
 * Restore any still-overridden materials to their originals and dispose all generated
 * CanvasTexture / DataTexture GPU resources cleanly (zero leaks on teardown).
 */
export function disposeMaasehChoshevTextures(): void {
  for (const mat of [...overriddenMaterials]) restoreMaterial(mat);
  overriddenMaterials.clear();
  for (const tex of ownedTextures) tex.dispose();
  ownedTextures.clear();
  cache.rambamFront = undefined;
  cache.rambamBack = undefined;
  cache.rambamYerios = undefined;
  cache.rambanMatched = undefined;
  cache.rambanYerios = undefined;
  cache.twillNormal = undefined;
  activeMode = 'rashi_lion_eagle';
}

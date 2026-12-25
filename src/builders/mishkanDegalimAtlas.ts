/**
 * Procedural tapestry banner atlas and exact pole/crossbar specifications for the
 * 12 tribal Degalim (Bamidbar 2:1–34) plus Levi's Barekes standard in campOfLevi.
 *
 * Primary sources:
 * - Bamidbar 2:2 & Rashi: solid dyed cloths matching each tribe's Choshen stone.
 * - Bamidbar Rabbah 2:7: stone colors, Binyamin's 12-color Yashfeh, Levi's tri-color
 *   Barekes (⅓ white, ⅓ black, ⅓ red), and woven tribal emblems.
 *
 * Node-safe: returns a small DataTexture when `document` is unavailable (SSR / Node exporters).
 */
import * as THREE from 'three';

const [SOUTH, EAST, NORTH, WEST] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const MISHKAN_CAMP_CX = -89;

export interface TribalDegelSpec {
  readonly id:
    | 'yehudah'
    | 'yissachar'
    | 'zevulun'
    | 'reuven'
    | 'shimon'
    | 'gad'
    | 'ephraim'
    | 'binyamin'
    | 'menasheh'
    | 'dan'
    | 'naftali'
    | 'asher'
    | 'levi';
  readonly atlasIndex: number;
  readonly lead: boolean;
  readonly isLevi: boolean;
  readonly stoneHex: string;
  readonly flagX: number;
  readonly flagZ: number;
  readonly facing: number;
  readonly poleH: number;
  readonly bW: number;
  readonly bH: number;
  readonly crossW: number;
  readonly crossY: number;
  readonly campBounds?: {
    readonly x0: number;
    readonly x1: number;
    readonly z0: number;
    readonly z1: number;
  };
}

/** All 12 Choshen tribal stone colors combined in Binyamin's Yashfeh banner (Bamidbar Rabbah 2:7). */
export const BINYAMIN_YASHFEH_COLORS: readonly string[] = [
  '#a8322c', // Reuven — Odem
  '#3d7a47', // Shimon — Pitdah
  '#e8e3d6', // Zevulun — Yahalom (white)
  '#2e689c', // Yehudah — Nofech
  '#1f2b5c', // Yissachar — Sappir
  '#8c8a84', // Gad — Shevo (grey blend)
  '#325fa8', // Dan — Leshem
  '#8f3b58', // Naftali — Achlamah
  '#9c8a48', // Asher — Tarshish
  '#22242a', // Ephraim — Shoham
  '#3b4252', // Menasheh — Shoham
  '#a62c28', // Levi accent — Barekes (red third)
];

/** Levi's Barekes tri-color division: ⅓ white, ⅓ black, ⅓ red (Bamidbar Rabbah 2:7). */
export const LEVI_BAREKES_COLORS: readonly [string, string, string] = [
  '#eee9dc',
  '#202228',
  '#a62c28',
];

const LEAD_DIM = { poleH: 18, bW: 9.0, bH: 6.5, crossW: 10.4, crossY: 17.4 } as const;
const FLANK_DIM = { poleH: 14, bW: 7.0, bH: 5.0, crossW: 8.2, crossY: 13.45 } as const;
const LEVI_DIM = { poleH: 11, bW: 5.6, bH: 4.2, crossW: 6.6, crossY: 10.5 } as const;

export const TRIBAL_DEGALIM_SPECS: readonly TribalDegelSpec[] = [
  // East — Degel Yehudah (Yehudah center, Yissachar north, Zevulun south)
  {
    id: 'yehudah', atlasIndex: 0, lead: true, isLevi: false, stoneHex: '#2e689c',
    flagX: MISHKAN_CAMP_CX + 1982, flagZ: 0, facing: WEST, ...LEAD_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX + 2000, x1: MISHKAN_CAMP_CX + 2660, z0: -175, z1: 175 },
  },
  {
    id: 'yissachar', atlasIndex: 1, lead: false, isLevi: false, stoneHex: '#1f2b5c',
    flagX: MISHKAN_CAMP_CX + 1982, flagZ: -422, facing: WEST, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX + 2000, x1: MISHKAN_CAMP_CX + 2660, z0: -600, z1: -245 },
  },
  {
    id: 'zevulun', atlasIndex: 2, lead: false, isLevi: false, stoneHex: '#e8e3d6',
    flagX: MISHKAN_CAMP_CX + 1982, flagZ: 422, facing: WEST, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX + 2000, x1: MISHKAN_CAMP_CX + 2660, z0: 245, z1: 600 },
  },
  // South — Degel Reuven (Reuven center, Shimon east, Gad west)
  {
    id: 'reuven', atlasIndex: 3, lead: true, isLevi: false, stoneHex: '#a8322c',
    flagX: MISHKAN_CAMP_CX, flagZ: 1982, facing: NORTH, ...LEAD_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 175, x1: MISHKAN_CAMP_CX + 175, z0: 2000, z1: 2660 },
  },
  {
    id: 'shimon', atlasIndex: 4, lead: false, isLevi: false, stoneHex: '#3d7a47',
    flagX: MISHKAN_CAMP_CX + 422, flagZ: 1982, facing: NORTH, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX + 245, x1: MISHKAN_CAMP_CX + 600, z0: 2000, z1: 2660 },
  },
  {
    id: 'gad', atlasIndex: 5, lead: false, isLevi: false, stoneHex: '#8c8a84',
    flagX: MISHKAN_CAMP_CX - 422, flagZ: 1982, facing: NORTH, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 600, x1: MISHKAN_CAMP_CX - 245, z0: 2000, z1: 2660 },
  },
  // West — Degel Ephraim (Ephraim center, Binyamin north, Menasheh south)
  {
    id: 'ephraim', atlasIndex: 6, lead: true, isLevi: false, stoneHex: '#22242a',
    flagX: MISHKAN_CAMP_CX - 1982, flagZ: 0, facing: EAST, ...LEAD_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 2660, x1: MISHKAN_CAMP_CX - 2000, z0: -175, z1: 175 },
  },
  {
    id: 'binyamin', atlasIndex: 7, lead: false, isLevi: false, stoneHex: BINYAMIN_YASHFEH_COLORS[0]!,
    flagX: MISHKAN_CAMP_CX - 1982, flagZ: -422, facing: EAST, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 2660, x1: MISHKAN_CAMP_CX - 2000, z0: -600, z1: -245 },
  },
  {
    id: 'menasheh', atlasIndex: 8, lead: false, isLevi: false, stoneHex: '#2a2d34',
    flagX: MISHKAN_CAMP_CX - 1982, flagZ: 422, facing: EAST, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 2660, x1: MISHKAN_CAMP_CX - 2000, z0: 245, z1: 600 },
  },
  // North — Degel Dan (Dan center, Naftali east, Asher west)
  {
    id: 'dan', atlasIndex: 9, lead: true, isLevi: false, stoneHex: '#325fa8',
    flagX: MISHKAN_CAMP_CX, flagZ: -1982, facing: SOUTH, ...LEAD_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 175, x1: MISHKAN_CAMP_CX + 175, z0: -2660, z1: -2000 },
  },
  {
    id: 'naftali', atlasIndex: 10, lead: false, isLevi: false, stoneHex: '#8f3b58',
    flagX: MISHKAN_CAMP_CX + 422, flagZ: -1982, facing: SOUTH, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX + 245, x1: MISHKAN_CAMP_CX + 600, z0: -2660, z1: -2000 },
  },
  {
    id: 'asher', atlasIndex: 11, lead: false, isLevi: false, stoneHex: '#9c8a48',
    flagX: MISHKAN_CAMP_CX - 422, flagZ: -1982, facing: SOUTH, ...FLANK_DIM,
    campBounds: { x0: MISHKAN_CAMP_CX - 600, x1: MISHKAN_CAMP_CX - 245, z0: -2660, z1: -2000 },
  },
  // Levi — Barekes tri-color standard at campOfLevi east perimeter (clear of |z|<22 approach & Moshe/Aharon tent at [22,-32])
  {
    id: 'levi', atlasIndex: 12, lead: false, isLevi: true, stoneHex: LEVI_BAREKES_COLORS[0],
    flagX: 12, flagZ: -23, facing: WEST, ...LEVI_DIM,
  },
];

/** Maps a banner's normalized (u, v) in [0, 1] into its padded 4×4 atlas cell (flipY = true). */
export function degelAtlasUV(atlasIndex: number, u: number, v: number): [number, number] {
  const col = atlasIndex % 4;
  const row = Math.floor(atlasIndex / 4);
  const pad = 0.008;
  const span = 1 - 2 * pad;
  const uAtlas = (col + pad + u * span) / 4;
  const vAtlas = 1 - (row + pad + (1 - v) * span) / 4;
  return [uAtlas, vAtlas];
}

function drawWovenGrainAndFolds(ctx: CanvasRenderingContext2D, x0: number, y0: number, size: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.clip();

  // Gentle vertical cloth fold shading
  for (let i = 0; i < 6; i++) {
    const fx = x0 + (i / 6) * size;
    const w = size / 6;
    const grad = ctx.createLinearGradient(fx, y0, fx + w, y0);
    grad.addColorStop(0, 'rgba(0,0,0,0.08)');
    grad.addColorStop(0.45, 'rgba(255,248,230,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0.09)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx, y0, w + 1, size);
  }

  // Subtle woven linen/wool warp-and-weft texture
  const step = Math.max(2, Math.floor(size / 64));
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < size; x += step * 2) ctx.fillRect(x0 + x, y0, Math.max(1, Math.floor(step * 0.5)), size);
  ctx.fillStyle = 'rgba(255,250,235,0.035)';
  for (let y = 0; y < size; y += step * 2) ctx.fillRect(x0, y0 + y, size, Math.max(1, Math.floor(step * 0.5)));
  ctx.restore();
}

function drawGoldBorder(ctx: CanvasRenderingContext2D, x0: number, y0: number, size: number): void {
  const inset = size * 0.065;
  const line = Math.max(2, size * 0.018);
  ctx.save();
  // Outer hem shadow
  ctx.strokeStyle = 'rgba(25,18,8,0.45)';
  ctx.lineWidth = line * 1.45;
  ctx.strokeRect(x0 + inset, y0 + inset, size - inset * 2, size - inset * 2);
  // Woven gold border
  ctx.strokeStyle = '#d7b56a';
  ctx.lineWidth = line;
  ctx.strokeRect(x0 + inset, y0 + inset, size - inset * 2, size - inset * 2);
  // Fine inner cream stitch line
  const inner = inset + size * 0.025;
  ctx.strokeStyle = '#efe0b4';
  ctx.lineWidth = Math.max(1, line * 0.34);
  ctx.setLineDash([size * 0.018, size * 0.012]);
  ctx.strokeRect(x0 + inner, y0 + inner, size - inner * 2, size - inner * 2);
  ctx.restore();
}

function drawBinyaminMosaic(ctx: CanvasRenderingContext2D, x0: number, y0: number, size: number): void {
  // 12 vertical tapestry bands alternating with staggered woven chevron blocks so all 12 colors shine clearly.
  const n = BINYAMIN_YASHFEH_COLORS.length;
  const bandW = size / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = BINYAMIN_YASHFEH_COLORS[i]!;
    ctx.fillRect(x0 + i * bandW, y0, bandW + 1, size);
  }
  const rows = 6;
  const rowH = size / rows;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.clip();
  for (let r = 0; r < rows; r++) {
    const ry = y0 + r * rowH;
    for (let i = 0; i < n; i++) {
      const rx = x0 + i * bandW;
      const color = BINYAMIN_YASHFEH_COLORS[(i + r * 3) % n]!;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(rx, ry + rowH * 0.5);
      ctx.lineTo(rx + bandW * 0.5, ry);
      ctx.lineTo(rx + bandW, ry + rowH * 0.5);
      ctx.lineTo(rx + bandW * 0.5, ry + rowH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,192,126,0.28)';
      ctx.lineWidth = Math.max(1, size * 0.004);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLeviStripes(ctx: CanvasRenderingContext2D, x0: number, y0: number, size: number): void {
  const third = size / 3;
  ctx.fillStyle = LEVI_BAREKES_COLORS[0];
  ctx.fillRect(x0, y0, size, third + 1);
  ctx.fillStyle = LEVI_BAREKES_COLORS[1];
  ctx.fillRect(x0, y0 + third, size, third + 1);
  ctx.fillStyle = LEVI_BAREKES_COLORS[2];
  ctx.fillRect(x0, y0 + third * 2, size, third + 1);
  // Thin woven gold seam lines separating the three equal bands
  ctx.fillStyle = '#c8a656';
  const lineH = Math.max(2, size * 0.012);
  ctx.fillRect(x0, y0 + third - lineH / 2, size, lineH);
  ctx.fillRect(x0, y0 + third * 2 - lineH / 2, size, lineH);
}

/** Draw a Torah-pure flat woven tapestry emblem strictly per Bamidbar Rabbah 2:7 (zero pagan/Christian motifs). */
function drawEmblem(ctx: CanvasRenderingContext2D, id: TribalDegelSpec['id'], cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s); // Normalized coordinate space: [-0.5, 0.5] per axis
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const gold = '#e7c56e';
  const goldDeep = '#b98f3a';
  const ivory = '#f3ebd4';
  const darkInk = '#1d160c';
  const navy = '#1b2c4c';

  const outlineFill = (fill: string, stroke = darkInk, lw = 0.018): void => {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  switch (id) {
    case 'yehudah': {
      // Regal stylized golden Lion (aryeh) facing viewer-left: lifted head, layered mane, muscular body, distinct legs & tufted tail
      // Tail drawn first behind haunch
      ctx.beginPath();
      ctx.moveTo(0.22, 0.00);
      ctx.bezierCurveTo(0.36, -0.06, 0.36, -0.25, 0.23, -0.27);
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 0.044;
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.024;
      ctx.stroke();
      // Tail tuft flame
      ctx.beginPath();
      ctx.moveTo(0.25, -0.27);
      ctx.quadraticCurveTo(0.18, -0.32, 0.14, -0.24);
      ctx.quadraticCurveTo(0.20, -0.21, 0.25, -0.27);
      ctx.closePath();
      outlineFill(goldDeep, darkInk, 0.014);

      // Lion body & four distinct legs
      ctx.beginPath();
      // Back & rump
      ctx.moveTo(-0.08, -0.08);
      ctx.quadraticCurveTo(0.06, -0.10, 0.18, -0.06);
      ctx.quadraticCurveTo(0.26, -0.02, 0.26, 0.08);
      // Far-right hind leg (set back slightly)
      ctx.lineTo(0.28, 0.24);
      ctx.lineTo(0.22, 0.24);
      ctx.lineTo(0.19, 0.12);
      // Inner hind leg
      ctx.lineTo(0.15, 0.24);
      ctx.lineTo(0.09, 0.24);
      ctx.lineTo(0.11, 0.11);
      // Tucked waist & chest
      ctx.quadraticCurveTo(0.01, 0.13, -0.07, 0.09);
      // Standing front leg
      ctx.lineTo(-0.06, 0.24);
      ctx.lineTo(-0.12, 0.24);
      ctx.lineTo(-0.13, 0.09);
      // Proud lifted forepaw
      ctx.lineTo(-0.22, 0.15);
      ctx.lineTo(-0.26, 0.11);
      ctx.lineTo(-0.18, 0.03);
      ctx.quadraticCurveTo(-0.16, -0.04, -0.08, -0.08);
      ctx.closePath();
      outlineFill(gold, darkInk, 0.018);

      // Bold shaggy mane framing lifted head
      ctx.beginPath();
      ctx.moveTo(-0.10, -0.27);
      ctx.lineTo(-0.02, -0.21);
      ctx.lineTo(0.01, -0.12);
      ctx.lineTo(0.00, -0.01);
      ctx.lineTo(-0.06, 0.04);
      ctx.lineTo(-0.12, 0.07);
      ctx.lineTo(-0.17, 0.02);
      ctx.lineTo(-0.23, -0.03);
      ctx.lineTo(-0.24, -0.12);
      ctx.lineTo(-0.21, -0.22);
      ctx.lineTo(-0.15, -0.28);
      ctx.closePath();
      outlineFill(goldDeep, darkInk, 0.016);

      // Proud lion head, muzzle & ear
      ctx.beginPath();
      ctx.moveTo(-0.16, -0.23);
      ctx.lineTo(-0.13, -0.29); // pointed rounded ear
      ctx.lineTo(-0.10, -0.23);
      ctx.quadraticCurveTo(-0.07, -0.16, -0.11, -0.09);
      ctx.lineTo(-0.20, -0.07); // lower jaw
      ctx.lineTo(-0.24, -0.10);
      ctx.lineTo(-0.21, -0.12); // slight open mouth notch
      ctx.lineTo(-0.28, -0.14); // nose bridge/snout
      ctx.lineTo(-0.28, -0.19);
      ctx.lineTo(-0.21, -0.22);
      ctx.closePath();
      outlineFill(gold, darkInk, 0.015);
      // Eye & nose detail
      ctx.fillStyle = darkInk;
      ctx.beginPath();
      ctx.arc(-0.19, -0.18, 0.014, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-0.275, -0.17, 0.012, 0, Math.PI * 2);
      ctx.fill();

      // Ground bar
      ctx.fillStyle = goldDeep;
      ctx.fillRect(-0.30, 0.255, 0.61, 0.026);
      break;
    }
    case 'yissachar': {
      // Sun (shemesh) and Crescent Moon (yareach)
      ctx.save();
      ctx.translate(-0.14, -0.03);
      // 12 woven rays
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * 0.12, Math.sin(a - 0.14) * 0.12);
        ctx.lineTo(Math.cos(a) * 0.205, Math.sin(a) * 0.205);
        ctx.lineTo(Math.cos(a + 0.14) * 0.12, Math.sin(a + 0.14) * 0.12);
        ctx.closePath();
        outlineFill(goldDeep, darkInk, 0.01);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 0.115, 0, Math.PI * 2);
      outlineFill(gold);
      ctx.restore();
      // Silver-ivory crescent moon on viewer-right
      ctx.save();
      ctx.translate(0.18, 0.04);
      ctx.beginPath();
      ctx.arc(0, 0, 0.145, 0, Math.PI * 2);
      ctx.fillStyle = ivory;
      ctx.fill();
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 0.014;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.055, -0.035, 0.125, 0, Math.PI * 2);
      ctx.fillStyle = '#1f2b5c';
      ctx.fill();
      ctx.restore();
      // Subtle stylized star points (6-pointed geometric diamonds, not crosses)
      for (const [sx, sy] of [[0.03, -0.22], [0.24, -0.19], [0.02, 0.20]] as const) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - 0.032);
        ctx.lineTo(sx + 0.022, sy);
        ctx.lineTo(sx, sy + 0.032);
        ctx.lineTo(sx - 0.022, sy);
        ctx.closePath();
        ctx.fillStyle = ivory;
        ctx.fill();
      }
      break;
    }
    case 'zevulun': {
      // Sailing ship (sefinah) over stylized waves on white Yahalom field
      // Waves
      ctx.strokeStyle = '#2e689c';
      ctx.lineWidth = 0.026;
      for (const wy of [0.19, 0.255]) {
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.105;
          if (i === -3) ctx.moveTo(x - 0.02, wy);
          ctx.quadraticCurveTo(x + 0.025, wy - 0.032, x + 0.085, wy);
        }
        ctx.stroke();
      }
      // Mast & rigging
      ctx.fillStyle = '#6c4924';
      ctx.fillRect(-0.016, -0.26, 0.032, 0.40);
      ctx.strokeStyle = '#6c4924';
      ctx.lineWidth = 0.014;
      ctx.beginPath();
      ctx.moveTo(0, -0.23);
      ctx.lineTo(-0.22, 0.08);
      ctx.moveTo(0, -0.23);
      ctx.lineTo(0.22, 0.08);
      ctx.stroke();
      // Billowing square sail
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.20);
      ctx.lineTo(0.18, -0.20);
      ctx.quadraticCurveTo(0.24, -0.06, 0.15, 0.05);
      ctx.quadraticCurveTo(0.02, 0.02, -0.15, 0.05);
      ctx.quadraticCurveTo(-0.10, -0.07, -0.18, -0.20);
      ctx.closePath();
      outlineFill('#2e689c', navy, 0.016);
      // Woven gold horizontal stripe on sail
      ctx.fillStyle = gold;
      ctx.fillRect(-0.145, -0.09, 0.31, 0.026);
      // Wooden hull
      ctx.beginPath();
      ctx.moveTo(-0.28, 0.07);
      ctx.lineTo(0.28, 0.07);
      ctx.quadraticCurveTo(0.24, 0.18, 0.14, 0.20);
      ctx.lineTo(-0.14, 0.20);
      ctx.quadraticCurveTo(-0.24, 0.18, -0.28, 0.07);
      ctx.closePath();
      outlineFill('#7e5227', darkInk, 0.018);
      // Pennant at masthead
      ctx.beginPath();
      ctx.moveTo(0, -0.26);
      ctx.lineTo(-0.12, -0.235);
      ctx.lineTo(0, -0.21);
      ctx.closePath();
      ctx.fillStyle = '#a8322c';
      ctx.fill();
      break;
    }
    case 'reuven': {
      // Botanical Mandrakes (duda'im): rooted forked bulb, rosette of green leaves, golden blossoms/fruit
      // Forked root
      ctx.beginPath();
      ctx.moveTo(-0.04, 0.08);
      ctx.quadraticCurveTo(-0.10, 0.19, -0.07, 0.28);
      ctx.lineTo(-0.02, 0.26);
      ctx.quadraticCurveTo(0.0, 0.19, 0.02, 0.26);
      ctx.lineTo(0.08, 0.28);
      ctx.quadraticCurveTo(0.10, 0.18, 0.04, 0.08);
      ctx.closePath();
      outlineFill('#c9a870', darkInk, 0.016);
      // Spreading botanical leaves
      for (const ang of [-1.05, -0.6, 0.6, 1.05, -0.2, 0.2]) {
        ctx.save();
        ctx.translate(0, 0.06);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-0.065, -0.14, 0, -0.26);
        ctx.quadraticCurveTo(0.065, -0.14, 0, 0);
        ctx.closePath();
        outlineFill(Math.abs(ang) > 0.5 ? '#3d7442' : '#4f8c50', darkInk, 0.014);
        ctx.restore();
      }
      // Three golden mandrake fruits at center
      for (const [fx, fy, fr] of [[0, -0.06, 0.065], [-0.085, -0.01, 0.052], [0.085, -0.01, 0.052]] as const) {
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        outlineFill(gold, darkInk, 0.015);
      }
      break;
    }
    case 'shimon': {
      // Walled City of Shechem (ir Shechem) with twin corner towers, arched gate, and battlements
      ctx.fillStyle = goldDeep;
      ctx.fillRect(-0.33, 0.22, 0.66, 0.036);
      // Main wall
      ctx.beginPath();
      ctx.rect(-0.26, -0.03, 0.52, 0.25);
      outlineFill(ivory, darkInk, 0.016);
      // Left & right corner towers
      for (const tx of [-0.28, 0.14]) {
        ctx.beginPath();
        ctx.rect(tx, -0.18, 0.14, 0.40);
        outlineFill(ivory, darkInk, 0.016);
        // Crenellations
        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          ctx.rect(tx + b * 0.05, -0.24, 0.038, 0.065);
          outlineFill(ivory, darkInk, 0.012);
        }
        // Arrow slits
        ctx.fillStyle = '#33291d';
        ctx.fillRect(tx + 0.06, -0.11, 0.022, 0.085);
      }
      // Wall battlements
      for (let b = 0; b < 5; b++) {
        ctx.beginPath();
        ctx.rect(-0.125 + b * 0.052, -0.085, 0.036, 0.06);
        outlineFill(ivory, darkInk, 0.012);
      }
      // Central arched gateway
      ctx.beginPath();
      ctx.moveTo(-0.07, 0.22);
      ctx.lineTo(-0.07, 0.08);
      ctx.arc(0, 0.08, 0.07, Math.PI, 0);
      ctx.lineTo(0.07, 0.22);
      ctx.closePath();
      outlineFill('#3a2a1c', darkInk, 0.014);
      // Subtle ashlar masonry courses
      ctx.strokeStyle = 'rgba(70,55,35,0.28)';
      ctx.lineWidth = 0.008;
      for (const y of [0.04, 0.10, 0.16]) {
        ctx.beginPath();
        ctx.moveTo(-0.26, y);
        ctx.lineTo(0.26, y);
        ctx.stroke();
      }
      break;
    }
    case 'gad': {
      // Desert Camp / Troop (machaneh / gedud): pitched encampment tents & banners (no weapons/humanoids)
      const drawTent = (tx: number, ty: number, tw: number, th: number, fill: string): void => {
        ctx.beginPath();
        ctx.moveTo(tx - tw, ty);
        ctx.lineTo(tx, ty - th);
        ctx.lineTo(tx + tw, ty);
        ctx.closePath();
        outlineFill(fill, darkInk, 0.015);
        // Dark doorway triangle
        ctx.beginPath();
        ctx.moveTo(tx - tw * 0.24, ty);
        ctx.lineTo(tx, ty - th * 0.48);
        ctx.lineTo(tx + tw * 0.24, ty);
        ctx.closePath();
        ctx.fillStyle = '#241c14';
        ctx.fill();
      };
      drawTent(-0.18, 0.10, 0.13, 0.16, '#262930');
      drawTent(0.18, 0.10, 0.13, 0.16, '#262930');
      drawTent(0, 0.21, 0.175, 0.22, ivory);
      // Central camp standard rising above main tent
      ctx.fillStyle = '#3b2c1a';
      ctx.fillRect(-0.012, -0.26, 0.024, 0.28);
      ctx.beginPath();
      ctx.moveTo(0.012, -0.25);
      ctx.lineTo(0.18, -0.205);
      ctx.lineTo(0.012, -0.155);
      ctx.closePath();
      outlineFill(gold, darkInk, 0.013);
      // Encampment earth strip
      ctx.fillStyle = '#342c20';
      ctx.fillRect(-0.33, 0.21, 0.66, 0.032);
      break;
    }
    case 'ephraim': {
      // Strong horned Ox (shor) in golden-bronze tapestry profile on jet-black Shoham
      ctx.beginPath();
      ctx.moveTo(-0.28, -0.02);
      // Neck hump & heavy shoulders
      ctx.quadraticCurveTo(-0.24, -0.14, -0.10, -0.17);
      ctx.quadraticCurveTo(0.02, -0.13, 0.18, -0.10);
      ctx.quadraticCurveTo(0.26, -0.07, 0.25, 0.08);
      // Hind legs
      ctx.lineTo(0.24, 0.24);
      ctx.lineTo(0.17, 0.24);
      ctx.lineTo(0.15, 0.09);
      // Belly
      ctx.quadraticCurveTo(0.02, 0.07, -0.09, 0.10);
      // Front legs
      ctx.lineTo(-0.10, 0.24);
      ctx.lineTo(-0.17, 0.24);
      ctx.lineTo(-0.18, 0.09);
      ctx.quadraticCurveTo(-0.26, 0.07, -0.32, 0.04);
      ctx.closePath();
      outlineFill(gold, '#0a0806', 0.018);
      // Curved ox horn
      ctx.beginPath();
      ctx.moveTo(-0.21, -0.12);
      ctx.quadraticCurveTo(-0.28, -0.25, -0.17, -0.27);
      ctx.strokeStyle = ivory;
      ctx.lineWidth = 0.026;
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(0.24, -0.03);
      ctx.quadraticCurveTo(0.32, 0.04, 0.29, 0.16);
      ctx.strokeStyle = goldDeep;
      ctx.lineWidth = 0.02;
      ctx.stroke();
      ctx.fillStyle = goldDeep;
      ctx.fillRect(-0.31, 0.25, 0.62, 0.025);
      break;
    }
    case 'binyamin': {
      // Rich dark-charcoal woven medallion with double gold rim so the prowling Wolf (ze'ev) stands out cleanly over Yashfeh
      ctx.beginPath();
      ctx.arc(0, 0, 0.315, 0, Math.PI * 2);
      outlineFill('#1d191c', gold, 0.024);
      ctx.beginPath();
      ctx.arc(0, 0, 0.285, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(231,197,110,0.45)';
      ctx.lineWidth = 0.008;
      ctx.stroke();

      // Bushy angled wolf tail behind haunch
      ctx.beginPath();
      ctx.moveTo(0.14, -0.02);
      ctx.quadraticCurveTo(0.25, -0.08, 0.26, 0.05);
      ctx.quadraticCurveTo(0.20, 0.09, 0.14, 0.04);
      ctx.closePath();
      outlineFill('#d9cfb6', darkInk, 0.013);

      // Prowling Wolf (ze'ev) silhouette: alert neck, twin pointed ears, long muzzle, deep chest & articulated legs
      ctx.beginPath();
      ctx.moveTo(-0.24, -0.07); // tip of snout
      ctx.lineTo(-0.17, -0.12); // nose bridge
      ctx.lineTo(-0.14, -0.20); // front pointed ear
      ctx.lineTo(-0.11, -0.14);
      ctx.lineTo(-0.08, -0.19); // back pointed ear
      ctx.lineTo(-0.06, -0.11); // ruffed neck
      ctx.quadraticCurveTo(0.04, -0.07, 0.14, -0.04); // straight wolf back
      ctx.quadraticCurveTo(0.18, -0.01, 0.15, 0.06); // rump
      // Far hind leg
      ctx.lineTo(0.19, 0.16);
      ctx.lineTo(0.14, 0.17);
      ctx.lineTo(0.10, 0.06);
      // Near hind leg
      ctx.lineTo(0.08, 0.17);
      ctx.lineTo(0.03, 0.17);
      ctx.lineTo(0.06, 0.05);
      // Narrow waist & deep chest
      ctx.quadraticCurveTo(-0.02, 0.06, -0.08, 0.03);
      // Front leg
      ctx.lineTo(-0.08, 0.17);
      ctx.lineTo(-0.13, 0.17);
      ctx.lineTo(-0.13, 0.02);
      // Forward striding foreleg
      ctx.lineTo(-0.20, 0.12);
      ctx.lineTo(-0.23, 0.09);
      ctx.lineTo(-0.17, -0.01);
      // Throat & jaw
      ctx.lineTo(-0.23, -0.04);
      ctx.closePath();
      outlineFill(ivory, darkInk, 0.014);
      // Subtle eye & chest ruff lines
      ctx.fillStyle = darkInk;
      ctx.beginPath();
      ctx.arc(-0.16, -0.10, 0.011, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-0.13, -0.02);
      ctx.lineTo(-0.10, -0.06);
      ctx.strokeStyle = 'rgba(29,22,12,0.35)';
      ctx.lineWidth = 0.01;
      ctx.stroke();
      // Ground mark inside medallion
      ctx.fillStyle = goldDeep;
      ctx.fillRect(-0.22, 0.175, 0.44, 0.02);
      break;
    }
    case 'menasheh': {
      // Wild Ox (re'em) with sweeping tall twin horns on dark Shoham
      ctx.beginPath();
      ctx.moveTo(-0.27, 0.02);
      ctx.quadraticCurveTo(-0.22, -0.12, -0.08, -0.16);
      ctx.lineTo(0.16, -0.08);
      ctx.quadraticCurveTo(0.26, -0.03, 0.23, 0.09);
      ctx.lineTo(0.22, 0.24);
      ctx.lineTo(0.15, 0.24);
      ctx.lineTo(0.13, 0.09);
      ctx.lineTo(-0.08, 0.09);
      ctx.lineTo(-0.10, 0.24);
      ctx.lineTo(-0.17, 0.24);
      ctx.lineTo(-0.17, 0.08);
      ctx.quadraticCurveTo(-0.25, 0.08, -0.31, 0.05);
      ctx.closePath();
      outlineFill('#d6cbb2', '#0a0806', 0.018);
      // Tall sweeping twin horns distinguishing the re'em from the ox
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.024;
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.10);
      ctx.bezierCurveTo(-0.24, -0.27, -0.10, -0.32, -0.04, -0.24);
      ctx.moveTo(-0.15, -0.09);
      ctx.bezierCurveTo(-0.30, -0.20, -0.28, -0.31, -0.18, -0.30);
      ctx.stroke();
      ctx.fillStyle = goldDeep;
      ctx.fillRect(-0.31, 0.25, 0.62, 0.025);
      break;
    }
    case 'dan': {
      // Undulating golden-ochre Serpent (nachash)
      ctx.beginPath();
      ctx.moveTo(-0.24, -0.16);
      ctx.bezierCurveTo(-0.06, -0.26, 0.06, 0.02, 0.22, -0.08);
      ctx.bezierCurveTo(0.29, -0.12, 0.29, 0.08, 0.14, 0.13);
      ctx.bezierCurveTo(-0.04, 0.18, -0.14, -0.01, -0.24, 0.18);
      ctx.bezierCurveTo(-0.28, 0.24, -0.12, 0.27, 0.04, 0.24);
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 0.072;
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.046;
      ctx.stroke();
      // Raised serpent head
      ctx.beginPath();
      ctx.ellipse(-0.24, -0.16, 0.062, 0.036, -0.35, 0, Math.PI * 2);
      outlineFill(gold, darkInk, 0.014);
      ctx.beginPath();
      ctx.arc(-0.26, -0.17, 0.01, 0, Math.PI * 2);
      ctx.fillStyle = darkInk;
      ctx.fill();
      break;
    }
    case 'naftali': {
      // Graceful leaping Deer / Hind (ayalah)
      ctx.beginPath();
      ctx.moveTo(-0.26, -0.04);
      ctx.lineTo(-0.18, -0.10);
      ctx.lineTo(-0.12, -0.17); // neck
      ctx.lineTo(-0.04, -0.06);
      ctx.quadraticCurveTo(0.08, -0.07, 0.17, -0.03);
      ctx.lineTo(0.29, 0.06); // extended rear leg
      ctx.lineTo(0.25, 0.10);
      ctx.lineTo(0.14, 0.04);
      ctx.lineTo(0.16, 0.20); // second rear leg
      ctx.lineTo(0.11, 0.20);
      ctx.lineTo(0.07, 0.05);
      ctx.quadraticCurveTo(-0.02, 0.05, -0.09, 0.04);
      ctx.lineTo(-0.22, 0.16); // leaping foreleg
      ctx.lineTo(-0.27, 0.13);
      ctx.lineTo(-0.17, 0.02);
      ctx.closePath();
      outlineFill(ivory, darkInk, 0.016);
      // Naftali’s ayalah (Bereishis 49:21) is a hind. Taper the muzzle and ears.
      ctx.beginPath();
      ctx.moveTo(-0.21, -0.09);
      ctx.quadraticCurveTo(-0.33, -0.12, -0.30, -0.16);
      ctx.lineTo(-0.20, -0.19);
      ctx.quadraticCurveTo(-0.18, -0.24, -0.19, -0.27);
      ctx.quadraticCurveTo(-0.13, -0.24, -0.14, -0.19);
      ctx.quadraticCurveTo(-0.10, -0.23, -0.055, -0.22);
      ctx.quadraticCurveTo(-0.07, -0.17, -0.12, -0.16);
      ctx.lineTo(-0.10, -0.13);
      outlineFill(ivory, darkInk, 0.012);
      ctx.beginPath();
      ctx.arc(-0.21, -0.155, 0.011, 0, Math.PI * 2);
      ctx.fillStyle = darkInk;
      ctx.fill();
      break;
    }
    case 'asher': {
      // Olive Tree (ilan zayis) with gnarled trunk and lush leafy canopy
      ctx.fillStyle = '#5c4120';
      ctx.fillRect(-0.30, 0.24, 0.60, 0.032);
      ctx.beginPath();
      ctx.moveTo(-0.08, 0.24);
      ctx.quadraticCurveTo(-0.04, 0.08, -0.035, -0.02);
      ctx.lineTo(0.035, -0.02);
      ctx.quadraticCurveTo(0.04, 0.08, 0.09, 0.24);
      ctx.closePath();
      outlineFill('#6b4d26', darkInk, 0.016);
      // Canopy clusters
      for (const [lx, ly, lr, col] of [
        [0, -0.14, 0.16, '#36582a'],
        [-0.14, -0.07, 0.115, '#426a33'],
        [0.14, -0.07, 0.115, '#426a33'],
        [-0.08, -0.18, 0.105, '#4e7b3c'],
        [0.09, -0.17, 0.10, '#4e7b3c'],
      ] as const) {
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        outlineFill(col, darkInk, 0.014);
      }
      // Subtle golden olives scattered in the canopy
      ctx.fillStyle = ivory;
      for (const [ox, oy] of [[-0.12, -0.06], [0.02, -0.12], [0.13, -0.08], [-0.04, -0.20], [0.08, -0.18]] as const) {
        ctx.beginPath();
        ctx.ellipse(ox, oy, 0.018, 0.026, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'levi': {
      // Urim v'Tumim (Choshen breastplate) — woven gold frame holding the 4×3 grid of 12 luminous stone squares
      ctx.beginPath();
      ctx.rect(-0.20, -0.22, 0.40, 0.44);
      outlineFill('#c9a24b', darkInk, 0.022);
      // Corner chains
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.22);
      ctx.lineTo(-0.18, -0.30);
      ctx.moveTo(0.18, -0.22);
      ctx.lineTo(0.18, -0.30);
      ctx.stroke();
      // 4 rows × 3 cols of Choshen jewels
      const cw = 0.098;
      const ch = 0.082;
      const gapX = 0.018;
      const gapY = 0.016;
      const startX = -(3 * cw + 2 * gapX) / 2;
      const startY = -(4 * ch + 3 * gapY) / 2;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const sx = startX + c * (cw + gapX);
          const sy = startY + r * (ch + gapY);
          ctx.fillStyle = BINYAMIN_YASHFEH_COLORS[r * 3 + c]!;
          ctx.fillRect(sx, sy, cw, ch);
          ctx.strokeStyle = '#efe2b6';
          ctx.lineWidth = 0.01;
          ctx.strokeRect(sx, sy, cw, ch);
        }
      }
      break;
    }
  }
  ctx.restore();
}

/**
 * Generates a single 4×4 tapestry atlas texture containing all 13 standards.
 * `'emblems'` renders Bamidbar Rabbah 2:7 motifs; `'solid'` renders pure Rashi stone-dyed cloths.
 * Safe in Node/SSR where `document` is undefined.
 */
export function createDegalimBannerAtlas(mode: 'emblems' | 'solid'): THREE.Texture {
  if (typeof document === 'undefined') {
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 180;
      data[i + 1] = 150;
      data[i + 2] = 95;
      data[i + 3] = 255;
    }
    const fallback = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    return fallback;
  }

  const atlasPx = mode === 'emblems' ? 2048 : 1024;
  const tilePx = atlasPx / 4;
  const canvas = document.createElement('canvas');
  canvas.width = atlasPx;
  canvas.height = atlasPx;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c4b2e';
  ctx.fillRect(0, 0, atlasPx, atlasPx);

  for (const spec of TRIBAL_DEGALIM_SPECS) {
    const col = spec.atlasIndex % 4;
    const row = Math.floor(spec.atlasIndex / 4);
    const x0 = col * tilePx;
    const y0 = row * tilePx;

    if (spec.id === 'binyamin') {
      drawBinyaminMosaic(ctx, x0, y0, tilePx);
    } else if (spec.id === 'levi') {
      drawLeviStripes(ctx, x0, y0, tilePx);
    } else {
      ctx.fillStyle = spec.stoneHex;
      ctx.fillRect(x0, y0, tilePx, tilePx);
    }

    drawWovenGrainAndFolds(ctx, x0, y0, tilePx);
    drawGoldBorder(ctx, x0, y0, tilePx);

    if (mode === 'emblems') {
      drawEmblem(ctx, spec.id, x0 + tilePx * 0.5, y0 + tilePx * 0.5, tilePx * 0.74);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.name = mode === 'emblems' ? 'mishkan-degalim-emblems-atlas' : 'mishkan-degalim-solid-atlas';
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

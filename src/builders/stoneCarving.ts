import * as THREE from 'three';
import { drain, type Steps } from '../engine/steps';

export type RGB = readonly [number, number, number];

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/** A 256 × 256 table of random values, filled once, for fast 2D noise in texture bakes. */
let lattice: Float32Array | null = null;
function lattice2(): Float32Array {
  if (lattice) return lattice;
  lattice = new Float32Array(256 * 256);
  let seed = 1234567;
  for (let i = 0; i < lattice.length; i++) {
    seed = (seed * 16807) % 2147483647;
    lattice[i] = (2 * seed) / 2147483647 - 1;
  }
  return lattice;
}
/** Smooth value noise in [-1, 1] from the table; `seed` shifts to an unrelated region. */
export function noise2(x: number, y: number, seed: number): number {
  const t = lattice2();
  x += seed * 37.1;
  y += seed * 17.3;
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ix & 255;
  const x1 = (ix + 1) & 255;
  const y0 = (iy & 255) << 8;
  const y1 = ((iy + 1) & 255) << 8;
  const a = t[y0 + x0]! + (t[y0 + x1]! - t[y0 + x0]!) * ux;
  const b = t[y1 + x0]! + (t[y1 + x1]! - t[y1 + x0]!) * ux;
  return a + (b - a) * uy;
}
export function fbm2(x: number, y: number, seed: number): number {
  return 0.6 * noise2(x, y, seed) + 0.3 * noise2(x * 2.1, y * 2.1, seed + 3) + 0.1 * noise2(x * 4.3, y * 4.3, seed + 7);
}

/** A slow field sampled on a coarse grid over u, v in 0..1 and read back bilinearly: a texture bake calls it per texel. */
export function gridded(n: number, field: (u: number, v: number) => number): (u: number, v: number) => number {
  const grid = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) grid[j * (n + 1) + i] = field(i / n, j / n);
  return (u, v) => {
    const x = clamp01(u) * n;
    const y = clamp01(v) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const j = Math.min(n - 1, Math.floor(y));
    const [fx, fy] = [x - i, y - j];
    const k = j * (n + 1) + i;
    const a = grid[k]! + (grid[k + 1]! - grid[k]!) * fx;
    const b = grid[k + n + 1]! + (grid[k + n + 2]! - grid[k + n + 1]!) * fx;
    return a + (b - a) * fy;
  };
}

/**
 * Letters as a mason cuts them: strokes on a field 4 wide and 6 high (y up), joined by spaces
 * between points and by `|` between strokes. Tails may run below 0 and heads above 6.
 */
export type GlyphTable = Readonly<Record<string, string>>;

/** Ktav Ivri letters in the forms of the eighth- and seventh-century Judean inscriptions, facing left. */
export const KTAV_IVRI: GlyphTable = {
  א: '1.2 -0.4 2.9 6.2|4 5.4 0.3 3.9 4 2.4',
  ב: '3.4 6 0.8 5 3.4 3.8 3.4 6|3.4 3.8 3.2 0.6 1.4 -1',
  ג: '3.6 -0.6 1.4 6 0.4 3.2',
  ד: '3.4 6 0.4 4.2 3.2 2.6 3.4 6|3.2 2.6 3.5 0.4',
  ה: '3.4 -0.8 3.4 6|3.4 6 0.2 6|3.4 4.2 0.4 4.2|3.4 2.4 0.6 2.4',
  ו: '2.2 -1 2.2 3.8|2.2 3.8 0.6 6|2.2 3.8 3.3 4.4 3.6 6',
  ז: '0.4 5.4 3.6 6|3.4 6 0.6 0|0.4 0 3.6 0.6',
  ח: '0.6 -0.4 0.6 6|3.4 -0.4 3.4 6|0.6 4.6 3.4 4.6|0.6 2.6 3.4 2.6|0.6 0.8 3.4 0.8',
  י: '3.4 6.2 0.8 4.8 3.4 3.4 0.8 2.2|3.4 4.8 3.8 3.4',
  כ: '3 -0.8 3 3.6|3 3.6 0.4 6|3 3.6 1.9 6.2|3 3.6 3.8 6',
  ל: '1.2 6.4 1 1.4 1.8 0 3.4 0.6',
  מ: '0.2 4.2 1 6 1.8 4.4 2.6 6 3.4 4.6 3.2 -1',
  נ: '0.6 4.6 1.6 6 2.4 4.4 3.2 -1',
  ס: '2 -0.6 2 6|0.4 5 3.6 5.4|0.4 3.2 3.6 3.6|0.4 1.4 3.6 1.8',
  ע: '2 4.6 3 4.2 3.4 3.2 3 2.2 2 1.8 1 2.2 0.6 3.2 1 4.2 2 4.6',
  פ: '3.4 -0.8 3.4 4.6 2.2 6 0.8 5.2',
  צ: '3.4 -0.8 3.4 4.4 0.8 6|3.4 4.4 1.4 3',
  ק: '2 -1 2 6.2|2 6 0.6 5.2 0.6 3.8 2 3 3.4 3.8 3.4 5.2 2 6',
  ר: '3.2 6 0.6 5 3.2 3.6|3.2 6 3.2 -0.8',
  ש: '0 6 1 2.8 2 4.8 3 2.8 4 6',
  ת: '0.4 5.4 3.6 0.8|0.6 1.2 3.4 5.8',
};

/** Paleo-Hebrew has no final forms. */
export const FINALS: Readonly<Record<string, string>> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * The six lines of the Shiloach inscription after the transcription on Hebrew Wikisource
 * (“כתובת השילוח”, section “הכתובת בציטוט מדויק, כצורתו”), with `#` for every letter that page
 * marks as lost or restored, so only letters it prints as preserved are cut. Pass #4 compared every
 * line, word division and lacuna against that page's “exact shape” block (line 2 ends in a qof, line 3
 * opens with an alef, and each `#` run sits where the page prints `[----?]`, `[..?]`, `[מ .ו]`,
 * `[---?]` or `[-?]`), and the reading against its prose editions and the Hebrew Wikipedia
 * article (line 3 divided as “ובים / הנקבה”; line 6 ends `החצב`, the mem lost). No letter changed.
 * The archaeology audit of December 2026 then corrected two marks and no letters: the point that
 * divides ובים from ה at the end of line 3, and the lost alef of ומאת at the end of line 5 (`#`).
 * Neither mark has been checked against a photograph of the stone.
 * The edition itself (KAI 189, Ahituv, Echoes from the Past) was not readable from here, so confirm
 * the lacunae there before treating them as final.
 * Line 3 opens with a lost letter: the page prints only the alef of what is usually read קרא, with
 * the resh restored in brackets, so the resh stays a cell of broken stone (`#`) and is not cut.
 */
export const SHILOACH_LINES: readonly string[] = [
  '##הנקבה.וזה.היה.דבר.הנקבה.בעוד##',
  'הגרזנ.אש.אל.רעו.ובעוד.שלש.אמת.להנ####ע.קל.אש.ק',
  '#א.אל.רעו.כי.הית.זדה.בצר.מימנ.ו###.ובימ.ה',
  'נקבה.הכו.החצבמ.אש.לקרת.רעו.גרזנ.על #רזנ.וילכו.',
  'המימ.מנ.המוצא.אל.הברכה.במאתי###אלפ.אמה.ומ#',
  'ת.אמה.היה.גבה.הצר.על.ראש.החצב',
];

export interface Look {
  /** Stone colour at a texel (u, v in 0..1) before shading, written into `out`. */
  readonly tone: (u: number, v: number, out: [number, number, number]) => void;
  /** Colour left in the bottom of the cuts (paint, grime), mixed by depth. */
  readonly groove: RGB;
  /** Colour of spalled, broken surface. */
  readonly loss?: RGB;
  readonly roughness?: number;
  readonly metalness?: number;
  /** Softly feather outer border alpha so decal matches surrounding stone with zero visible seam. */
  readonly feather?: boolean;
  /** The strokes stand up from the surface, as on a struck coin or a seal impression in clay. */
  readonly raised?: boolean;
  /** Paint that survives in patches at the bottom of the cuts, over the `groove` colour. */
  readonly paint?: RGB;
}

/** A rectangle of the field in texels, measured from its lower left corner. */
export interface Area { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** One letter that was cut, with the box it fills in texels. */
export interface PlacedGlyph { readonly row: number; readonly char: string; readonly box: Area }

interface TextOptions {
  readonly glyphs: GlyphTable;
  readonly rtl: boolean;
  /** Draw each letter reversed, as on a seal or a mirror-script weight. */
  readonly mirror?: boolean;
  /** Margin in texels around the text block. */
  readonly margin: number;
  /** Height of one glyph unit over its width. */
  readonly aspect: number;
  /** Half-width of the chisel cut, in glyph units. */
  readonly pen: number;
  /** Space between letters, in glyph units. */
  readonly tracking?: number;
  readonly ascent?: number;
  readonly descent?: number;
  readonly leading?: number;
  readonly seed?: number;
  /** Fit the block into this part of the field instead of the whole of it, and centre it there. */
  readonly area?: Area;
}

interface LegendOptions {
  readonly glyphs: GlyphTable;
  readonly rtl: boolean;
  /** Radius of the circle that the feet of the letters stand on, in texels. */
  readonly radius: number;
  /** Texels to one glyph unit. */
  readonly size: number;
  readonly aspect: number;
  readonly pen: number;
  /** The angle that the whole legend fills, centred on the top of the circle. */
  readonly sweep: number;
}

/** A field of chisel cuts and spalls that becomes a colour map and a bump map. */
export class Carving {
  readonly cut: Float32Array;
  readonly loss: Float32Array;
  /** Every line of text in the field, in the order it was cut. */
  readonly inscription: string[] = [];

  constructor(readonly w: number, readonly h: number) {
    this.cut = new Float32Array(w * h);
    this.loss = new Float32Array(w * h);
  }

  /** One V-shaped chisel cut from a to b, in texels (y up). */
  stroke(ax: number, ay: number, bx: number, by: number, radius: number): void {
    const { w, h, cut } = this;
    const [dx, dy] = [bx - ax, by - ay];
    const square = Math.max(1e-6, dx * dx + dy * dy);
    const pad = radius + 2;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - pad)); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by) + pad)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - pad)); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx) + pad)); x++) {
        const t = clamp01(((x - ax) * dx + (y - ay) * dy) / square);
        const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
        const depth = clamp01(1 - d / radius);
        if (depth > cut[y * w + x]!) cut[y * w + x] = depth;
      }
    }
  }

  glyph(strokes: string, ox: number, oy: number, sx: number, sy: number, radius: number, mirror: boolean): void {
    this.trace(strokes, (x, y) => [ox + (mirror ? 4 - x : x) * sx, oy + y * sy], radius);
  }

  /** Cut the strokes of one letter, each point moved into the field by `place`. */
  private trace(strokes: string, place: (x: number, y: number) => [number, number], radius: number): void {
    for (const stroke of strokes.split('|')) {
      const p = stroke.trim().split(/\s+/).map(Number);
      const point = (k: number) => place(p[k]!, p[k + 1]!);
      if (p.length === 2) {
        const [x, y] = point(0);
        this.stroke(x, y, x, y, radius);
      }
      for (let k = 0; k + 3 < p.length; k += 2) {
        const [[ax, ay], [bx, by]] = [point(k), point(k + 2)];
        this.stroke(ax, ay, bx, by, radius);
      }
    }
  }

  /** A word divider: a small drilled point. */
  dot(x: number, y: number, radius: number): void {
    this.stroke(x, y, x, y, radius * 1.25);
  }

  /** Broken, spalled stone where letters are lost, with a ragged edge. */
  spall(x0: number, y0: number, x1: number, y1: number, seed: number): void {
    const { w, h, loss } = this;
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [rx, ry] = [Math.max(4, (x1 - x0) / 2), Math.max(4, (y1 - y0) / 2)];
    for (let y = Math.max(0, Math.floor(cy - ry * 1.4)); y <= Math.min(h - 1, Math.ceil(cy + ry * 1.4)); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx * 1.4)); x <= Math.min(w - 1, Math.ceil(cx + rx * 1.4)); x++) {
        const r = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const ragged = 1 + 0.28 * fbm2(x * 0.06, y * 0.06, seed);
        const v = 1 - smooth(0.82, 1.0, r / ragged);
        if (v > loss[y * w + x]!) loss[y * w + x] = v;
      }
    }
  }

  /** Broken surface that runs from the last surviving letter of each row out past one side of the field. */
  breakAway(letters: readonly PlacedGlyph[], side: 'left' | 'right', rows: readonly number[], seed: number): void {
    const middle = side === 'right' ? this.w : 0;
    let above: { reach: number; y: number } | null = null;
    for (const row of rows) {
      const boxes = letters.filter((letter) => letter.row === row).map((letter) => letter.box);
      const reach = 0.96 * (side === 'right' ? this.w - Math.max(...boxes.map((box) => box.x + box.w)) : Math.min(...boxes.map((box) => box.x)));
      const { y, h } = boxes[0]!;
      this.spall(middle - reach, y - h * 0.42, middle + reach, y + h * 1.42, seed + row);
      // The break does not stop between two rows.
      if (above) {
        const between = 0.9 * Math.min(reach, above.reach);
        this.spall(middle - between, y, middle + between, above.y + h, seed + row + 0.5);
      }
      above = { reach, y };
    }
  }

  /** A line through many points, open or closed. */
  path(points: readonly (readonly [number, number])[], radius: number): void {
    for (let i = 0; i + 1 < points.length; i++) this.stroke(...points[i]!, ...points[i + 1]!, radius);
  }

  /** The six-petalled rosette that a mason draws with a compass: six arcs of the circle's own radius. */
  rosette(cx: number, cy: number, radius: number, pen: number): void {
    const arc = (x: number, y: number, from: number, to: number, steps: number) => this.path(Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / steps;
      return [x + Math.cos(a) * radius, y + Math.sin(a) * radius] as const;
    }), pen);
    arc(cx, cy, 0, 2 * Math.PI, 48);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, a + (Math.PI * 2) / 3, a + (Math.PI * 4) / 3, 14);
    }
  }

  /** Letters around a circle with their heads outward. Hebrew then runs anticlockwise and Greek clockwise. */
  legend(line: string, o: LegendOptions): void {
    this.inscription.push(line);
    const letters = [...line].map((raw) => {
      const ch = FINALS[raw] ?? raw;
      if (ch === ' ') return { strokes: '', lo: 0, width: 2.2 };
      const strokes = o.glyphs[ch];
      if (!strokes) throw new Error(`Missing glyph ${ch}`);
      const xs = strokes.split('|').flatMap((stroke) => stroke.trim().split(/\s+/).map(Number).filter((_, k) => k % 2 === 0));
      return { strokes, lo: Math.min(...xs), width: Math.max(1.4, Math.max(...xs) - Math.min(...xs)) };
    });
    const filled = letters.reduce((sum, letter) => sum + letter.width, 0);
    const middle = (o.radius + 3 * o.size * o.aspect) / o.size;
    const gap = (o.sweep * middle - filled) / (letters.length - 1);
    const turn = o.rtl ? 1 : -1;
    let run = (-o.sweep * middle) / 2;
    for (const { strokes, lo, width } of letters) {
      const a = Math.PI / 2 + (turn * (run + width / 2)) / middle;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      if (strokes) {
        this.trace(strokes, (x, y) => {
          const along = (x - lo - width / 2) * o.size;
          const out = o.radius + y * o.size * o.aspect;
          return [this.w / 2 + ux * out + uy * along, this.h / 2 + uy * out - ux * along];
        }, o.pen * o.size);
      }
      run += width + gap;
    }
  }

  /** Rub the strokes down in patches, but never below `floor` of their depth, so a worn text can still be read. */
  wear(floor: number, seed: number): void {
    const { w, h, cut } = this;
    const rubbed = gridded(48, (u, v) => fbm2(u * 6, v * 6, seed));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cut[y * w + x]! *= floor + (1 - floor) * smooth(-0.3, 0.3, rubbed(x / w, y / h));
  }

  /** Cut lines of text, fitted into the field. `.` is a word divider and `#` a lost letter. */
  text(lines: readonly string[], o: TextOptions): PlacedGlyph[] {
    this.inscription.push(...lines);
    const placed: PlacedGlyph[] = [];
    const area = o.area ?? { x: 0, y: 0, w: this.w, h: this.h };
    const tracking = o.tracking ?? 1.3;
    const ascent = o.ascent ?? 6.6;
    const descent = o.descent ?? 1.4;
    const leading = o.leading ?? 1.6;
    const extent = (ch: string): readonly [number, number] => {
      const strokes = o.glyphs[ch];
      if (!strokes) return [0, 4];
      const xs = strokes.split('|').flatMap((stroke) => stroke.trim().split(/\s+/).map(Number).filter((_, k) => k % 2 === 0));
      const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
      return o.mirror ? [4 - hi, 4 - lo] : [lo, hi];
    };
    // Narrow letters such as yod and iota take less room, as a mason would space them.
    const advance = (raw: string) => {
      const ch = FINALS[raw] ?? raw;
      if (ch === '.') return 2.2;
      if (ch === ' ') return 2.6;
      if (ch === '#') return 3.6 + tracking;
      const [lo, hi] = extent(ch);
      return Math.max(1.4, hi - lo) + tracking;
    };
    const widths = lines.map((line) => [...line].reduce((sum, ch) => sum + advance(ch), 0) - tracking);
    const rowUnits = ascent + descent + leading;
    const sx = Math.min(
      (area.w - 2 * o.margin) / Math.max(...widths),
      (area.h - 2 * o.margin) / ((lines.length * rowUnits - leading) * o.aspect),
    );
    const sy = sx * o.aspect;
    const radius = o.pen * sx;
    const blockHeight = (lines.length * rowUnits - leading) * sy;
    const top = area.y + (area.h + blockHeight) / 2;
    const inset = o.margin + (o.area ? (area.w - 2 * o.margin - Math.max(...widths) * sx) / 2 : 0);
    lines.forEach((line, row) => {
      const baseline = top - (row * rowUnits + ascent) * sy;
      let cursor = o.rtl ? area.x + area.w - inset : area.x + inset;
      let lostFrom: number | null = null;
      const flushLoss = (to: number) => {
        if (lostFrom === null) return;
        const [a, b] = [Math.min(lostFrom, to), Math.max(lostFrom, to)];
        this.spall(a, baseline - descent * 0.6 * sy, b, baseline + ascent * 0.95 * sy, (o.seed ?? 1) + row * 3.7 + a * 0.01);
        lostFrom = null;
      };
      for (const raw of line) {
        const ch = FINALS[raw] ?? raw;
        const step = advance(ch) * sx;
        const left = o.rtl ? cursor - step : cursor;
        if (ch === '#') {
          lostFrom ??= o.rtl ? cursor : left;
        } else {
          flushLoss(o.rtl ? cursor : left);
          if (ch === '.') this.dot(left + step / 2 - (o.rtl ? -0.3 : 0.3) * sx, baseline + 2.2 * sy, radius);
          else if (ch !== ' ') {
            const strokes = o.glyphs[ch];
            if (!strokes) throw new Error(`Missing glyph ${ch}`);
            const [lo, hi] = extent(ch);
            const shift = (Math.max(1.4, hi - lo) - (hi - lo)) / 2 - lo;
            const ox = (o.rtl ? left + tracking * sx : left) + shift * sx;
            this.glyph(strokes, ox, baseline, sx, sy, radius, o.mirror ?? false);
            placed.push({ row, char: raw, box: { x: ox + lo * sx, y: baseline, w: (hi - lo) * sx, h: 6 * sy } });
          }
        }
        cursor = o.rtl ? cursor - step : cursor + step;
      }
      flushLoss(cursor);
    });
    return placed;
  }

  /** Bake colour and height. Light falls from the upper left, as in a museum case. */
  textures(look: Look): { map: THREE.DataTexture; bump: THREE.DataTexture } {
    return drain(this.texturesSteps(look));
  }

  /** The same bake, some rows at a time. */
  *texturesSteps(look: Look): Steps<{ map: THREE.DataTexture; bump: THREE.DataTexture }> {
    const { w, h, cut, loss } = this;
    const height = new Float32Array(w * h);
    const table = lattice2();
    // The broad undulation varies over about ten texels, so a grid every four texels holds it.
    const cells = Math.ceil(Math.max(w, h) / 4);
    const swell = gridded(cells, (u, v) => fbm2(u * cells * 0.36, v * cells * 0.36, 4));
    const side = cells * 4;
    for (let y = 0; y < h; y++) {
      if (y % 32 === 0) yield;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        // Broad undulation plus a per-texel speck for the crystalline grain of the stone.
        const grain = 0.05 * swell(x / side, y / side) + 0.018 * table[(x * 31 + y * 1031) & 65535]!;
        const l = loss[i]!;
        const pits = l > 0 ? l * (0.55 + 0.35 * fbm2(x * 0.2, y * 0.2, 6)) : 0;
        height[i] = (look.raised ? cut[i]! * (1 - l) : -cut[i]!) * 0.9 - pits + grain;
      }
    }
    const colour = new Uint8Array(w * h * 4);
    const bump = new Uint8Array(w * h * 4);
    const tone: [number, number, number] = [0, 0, 0];
    const len = Math.hypot(-0.55, 0.65, 0.52);
    const [lx, ly, lz] = [-0.55 / len, 0.65 / len, 0.52 / len];
    const [lr, lg, lb] = look.loss ?? [0.62, 0.58, 0.5];
    let [gr, gg, gb] = look.groove;
    const [pr, pg, pb] = look.paint ?? look.groove;
    const painted = look.paint ? gridded(96, (u, v) => smooth(-0.15, 0.3, fbm2(u * 9, v * 9, 13))) : null;
    // Raised strokes start from a lower ground, so that they do not run out of the top of the bump map.
    const ground = look.raised ? 0.35 : 0.7;
    for (let y = 0; y < h; y++) {
      if (y % 32 === 0) yield;
      const up = y < h - 1 ? w : 0;
      const down = y > 0 ? -w : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        look.tone(x / (w - 1), y / (h - 1), tone);
        const [r0, g0, b0] = tone;
        const c = cut[i]!;
        const l = loss[i]!;
        const nx = -(height[x < w - 1 ? i + 1 : i]! - height[x > 0 ? i - 1 : i]!) * 2.2;
        const ny = -(height[i + up]! - height[i + down]!) * 2.2;
        const nl = Math.sqrt(nx * nx + ny * ny + 1);
        const lambert = 0.55 + (0.45 * Math.max(0, (nx * lx + ny * ly + lz) / nl)) / lz;
        const inCut = smooth(0.05, 0.6, c);
        if (painted) {
          const p = painted(x / side, y / side);
          gr = look.groove[0] + (pr - look.groove[0]) * p;
          gg = look.groove[1] + (pg - look.groove[1]) * p;
          gb = look.groove[2] + (pb - look.groove[2]) * p;
        }
        const shade = lambert * (1 - (look.raised ? 0 : 0.35) * inCut - 0.15 * l);
        const keep = (1 - inCut * 0.85) * (1 - l * 0.6);
        const k = i * 4;
        colour[k] = Math.round(255 * clamp01((r0 * keep + gr * inCut * 0.85 * (1 - l * 0.6) + lr * l * 0.6) * shade));
        colour[k + 1] = Math.round(255 * clamp01((g0 * keep + gg * inCut * 0.85 * (1 - l * 0.6) + lg * l * 0.6) * shade));
        colour[k + 2] = Math.round(255 * clamp01((b0 * keep + gb * inCut * 0.85 * (1 - l * 0.6) + lb * l * 0.6) * shade));
        if (look.feather) {
          const u = x / (w - 1);
          const v = y / (h - 1);
          const edge = smooth(0, 0.04, Math.min(u, 1 - u)) * smooth(0, 0.14, Math.min(v, 1 - v));
          colour[k + 3] = Math.round(255 * clamp01(Math.max(edge, inCut, l)));
        } else {
          colour[k + 3] = 255;
        }
        const hb = Math.round(255 * clamp01(ground + height[i]! * 0.6));
        bump[k] = hb;
        bump[k + 1] = hb;
        bump[k + 2] = hb;
        bump[k + 3] = 255;
      }
    }
    const make = (data: Uint8Array, srgb: boolean) => {
      const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return texture;
    };
    return { map: make(colour, true), bump: make(bump, false) };
  }
}

/** Warm Jerusalem limestone with soft clouding and the faint tooling of a claw chisel. */
export function limestoneTone(base: RGB, seed: number, claw = 0): Look['tone'] {
  const clouds = gridded(96, (u, v) => fbm2(u * 5, v * 5, seed));
  const wobble = gridded(128, (u, v) => noise2(u * 9, v * 9, seed));
  return (u, v, out) => {
    const cloud = 0.92 + 0.1 * clouds(u, v);
    const tool = claw ? 1 - claw * Math.max(0, Math.sin((u * 0.8 + v) * 260 + 3 * wobble(u, v))) ** 6 : 1;
    const k = cloud * tool;
    out[0] = base[0] * k;
    out[1] = base[1] * k;
    out[2] = base[2] * k;
  };
}

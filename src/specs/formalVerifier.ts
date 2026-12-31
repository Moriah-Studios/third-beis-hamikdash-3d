/**
 * Exact-rational formal verifier for the blueprints and the Shittos.
 *
 * Every number taken from the live data (dimensions.ts, units.ts, shittos.ts, specs/eras.ts, specs/shittos.ts) is turned
 * into an exact BigInt fraction before it is compared, so no check depends on a floating-point epsilon.
 *
 * Two ways in from a float:
 * - `ratFromFloat(x, maxDen)` finds the fraction with the smallest denominator (at most `maxDen`) whose nearest double is
 *   `x`, the fraction the author wrote (`10 / 6` gives 5/3). It throws if there is none, so an inexact value is never
 *   rounded silently.
 * - `ratFromDouble(x)` gives the exact binary value of the double. It always succeeds and is used where the data holds
 *   computed values with no short fraction (square roots, long divisions).
 *
 * Numbers that appear only in prose or in the sources (334 × 329, 317 × 312, the 11 amos behind the House, Middos 5:1–2
 * parts, Rambam's 6 + 6 + 5 + 3 + 5) are marked "source literal" in the detail of the theorem that uses them.
 *
 * Zero dependencies beyond the repo's own data modules. No DOM, no THREE.
 */
import {
  ARON, BUDGET_EW, BUDGET_NS, GATE, GATE_EILIM, GIZRAH, HAR_HABAYIS, HEICHAL, KODESH_HAKODASHIM, LEVELS, LISHKOS_RAMCHAL,
  MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, SANCTUARY, SHULCHAN, TAIM, ULAM, ULAM_STEP_TREADS, EVEN_HASHTIYAH_WEST_DX,
} from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS } from '../data/shittos';
import type { ShittahOptions } from '../data/shittos';
import { AMAH_STANDARDS, toCanonicalAmos } from '../data/units';
import type { Measure } from '../data/units';
import { ERA_SPECS } from './eras';
import { RAMCHAL_334_SPEC, RAMCHAL_MASTER_DIMS } from './ramchalMasterPlan';
import type { MeasureBounds, SpecPrimitive } from './schema';
import { CEDAR_ALTAR, SHITTAH_SPECS, vesselTurns } from './shittos';

// ───────────────────────────── Exact rational arithmetic ─────────────────────────────

export interface Rat { readonly n: bigint; readonly d: bigint }

const babs = (a: bigint): bigint => (a < 0n ? -a : a);
function gcd(a: bigint, b: bigint): bigint {
  a = babs(a);
  b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
const toBig = (v: bigint | number): bigint => {
  if (typeof v === 'bigint') return v;
  if (!Number.isSafeInteger(v)) throw new RangeError(`rat: ${v} is not a safe integer; use ratFromFloat or ratFromDouble`);
  return BigInt(v);
};

/** n / d, normalized: d > 0 and gcd(|n|, d) = 1. */
export function rat(n: bigint | number, d: bigint | number = 1n): Rat {
  let nn = toBig(n);
  let dd = toBig(d);
  if (dd === 0n) throw new RangeError('rat: zero denominator');
  if (dd < 0n) [nn, dd] = [-nn, -dd];
  const g = gcd(nn, dd) || 1n;
  return { n: nn / g, d: dd / g };
}

/** The exact binary value of a finite double. Always exact; the denominator is a power of two. */
export function ratFromDouble(x: number): Rat {
  if (!Number.isFinite(x)) throw new RangeError(`ratFromDouble: ${x} is not finite`);
  let y = x;
  let k = 0n;
  while (!Number.isInteger(y)) {
    y *= 2; // exact for every double well inside the range used here
    k += 1n;
  }
  return rat(BigInt(y), 1n << k);
}

/**
 * The fraction with the smallest denominator, at most `maxDen`, whose nearest double is exactly `x` (best rational
 * approximations from the continued fraction of the exact binary value). Throws if no such fraction exists.
 */
export function ratFromFloat(x: number, maxDen = 1_000_000): Rat {
  if (!Number.isFinite(x)) throw new RangeError(`ratFromFloat: ${x} is not finite`);
  if (Number.isInteger(x)) return rat(BigInt(x));
  const exact = ratFromDouble(x);
  const limit = BigInt(maxDen);
  const roundTrips = (p: bigint, q: bigint): boolean => Number(p) / Number(q) === x;
  // Continued fraction convergents of exact.n / exact.d.
  let [h0, h1] = [0n, 1n];
  let [k0, k1] = [1n, 0n];
  let [num, den] = [exact.n, exact.d];
  while (den !== 0n) {
    // Floor division for negatives.
    let a = num / den;
    if ((num % den !== 0n) && ((num < 0n) !== (den < 0n))) a -= 1n;
    // Semiconvergents between the previous and this convergent, smallest denominator first.
    for (let t = (a + 1n) / 2n; t <= a; t++) {
      const p = t * h1 + h0;
      const q = t * k1 + k0;
      if (q > limit) break;
      if (roundTrips(p, q)) return rat(p, q);
    }
    [h0, h1] = [h1, a * h1 + h0];
    [k0, k1] = [k1, a * k1 + k0];
    if (k1 > limit) break;
    if (roundTrips(h1, k1)) return rat(h1, k1);
    [num, den] = [den, num - a * den];
  }
  throw new RangeError(`ratFromFloat: no fraction with denominator <= ${maxDen} round-trips ${x}`);
}

export const ratAdd = (a: Rat, b: Rat): Rat => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const ratSub = (a: Rat, b: Rat): Rat => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const ratMul = (a: Rat, b: Rat): Rat => rat(a.n * b.n, a.d * b.d);
export const ratDiv = (a: Rat, b: Rat): Rat => {
  if (b.n === 0n) throw new RangeError('ratDiv: division by zero');
  return rat(a.n * b.d, a.d * b.n);
};
const cmp = (a: Rat, b: Rat): number => {
  const l = a.n * b.d;
  const r = b.n * a.d;
  return l < r ? -1 : l > r ? 1 : 0;
};
export const ratEq = (a: Rat, b: Rat): boolean => a.n === b.n && a.d === b.d;
export const ratLt = (a: Rat, b: Rat): boolean => cmp(a, b) < 0;
export const ratLte = (a: Rat, b: Rat): boolean => cmp(a, b) <= 0;
export const ratGt = (a: Rat, b: Rat): boolean => cmp(a, b) > 0;
export const ratGte = (a: Rat, b: Rat): boolean => cmp(a, b) >= 0;
export const ratAbs = (a: Rat): Rat => (a.n < 0n ? { n: -a.n, d: a.d } : a);
export const ratToNumber = (a: Rat): number => Number(a.n) / Number(a.d);
export const formatRat = (r: Rat): string => `${r.n}/${r.d}`;

const ratMin = (a: Rat, b: Rat): Rat => (ratLte(a, b) ? a : b);
const ratMax = (a: Rat, b: Rat): Rat => (ratGte(a, b) ? a : b);
const ratSum = (xs: readonly Rat[]): Rat => xs.reduce(ratAdd, rat(0n));

// Exact Torah units.
/** n / d amos. */
export const amos = (n: bigint | number, d: bigint | number = 1n): Rat => rat(n, d);
/** t tefachim = t / 6 amos. */
export const tefachim = (t: bigint | number): Rat => rat(t, 6n);
/** k kanim = 6k amos (Yechezkel 40:5). */
export const kanim = (k: bigint | number): Rat => ratMul(rat(k), rat(6n));

/** The authored fraction of a live float (throws if it has no short exact fraction). */
const q = (x: number): Rat => ratFromFloat(x);
/** A live `Measure` (number or { v, unit }) in canonical amos, as its authored fraction or else its exact binary value. */
function qm(m: Measure): Rat {
  const x = toCanonicalAmos(m);
  try {
    return ratFromFloat(x);
  } catch {
    return ratFromDouble(x);
  }
}

// ───────────────────────────── Exact boxes ─────────────────────────────

export interface RatBox {
  readonly id: string;
  readonly x: readonly [Rat, Rat];
  readonly y: readonly [Rat, Rat];
  readonly z: readonly [Rat, Rat];
}
const AXES3 = ['x', 'y', 'z'] as const;

/** True when the interiors meet in all three axes. Boxes that only share a face, an edge or a corner do not overlap. */
export function boxesStrictlyOverlap(a: RatBox, b: RatBox): boolean {
  return AXES3.every((k) => ratLt(a[k][0], b[k][1]) && ratLt(b[k][0], a[k][1]));
}
/** `inner` lies within `outer`; with `strict`, it also keeps clear of every face. */
function boxInside(inner: RatBox, outer: RatBox, strict: boolean, axes: readonly ('x' | 'y' | 'z')[] = AXES3): boolean {
  const lt = strict ? ratLt : ratLte;
  return axes.every((k) => lt(outer[k][0], inner[k][0]) && lt(inner[k][1], outer[k][1]));
}
const fmtBox = (b: RatBox): string =>
  `${b.id} x[${formatRat(b.x[0])}, ${formatRat(b.x[1])}] y[${formatRat(b.y[0])}, ${formatRat(b.y[1])}] z[${formatRat(b.z[0])}, ${formatRat(b.z[1])}]`;

const rbox = (id: string, x0: Rat, x1: Rat, y0: Rat, y1: Rat, z0: Rat, z1: Rat): RatBox => ({ id, x: [x0, x1], y: [y0, y1], z: [z0, z1] });
/** A live `Bounds` / `MeasureBounds` as an exact box. */
const fromBounds = (id: string, b: MeasureBounds): RatBox =>
  rbox(id, qm(b.x[0]), qm(b.x[1]), qm(b.y[0]), qm(b.y[1]), qm(b.z[0]), qm(b.z[1]));
/** An `Item` (feet centre, full size, measured up) as an exact box, moved east by `dx`. */
function standing(id: string, position: Vec3, size: Vec3, dx: Rat = rat(0n)): RatBox {
  const [px, py, pz] = position.map(q) as [Rat, Rat, Rat];
  const [sx, sy, sz] = size.map(q) as [Rat, Rat, Rat];
  const half = rat(1n, 2n);
  const cx = ratAdd(px, dx);
  return rbox(id,
    ratSub(cx, ratMul(sx, half)), ratAdd(cx, ratMul(sx, half)),
    py, ratAdd(py, sy),
    ratSub(pz, ratMul(sz, half)), ratAdd(pz, ratMul(sz, half)));
}
const shiftBox = (b: RatBox, dx: Rat): RatBox => ({ ...b, x: [ratAdd(b.x[0], dx), ratAdd(b.x[1], dx)] });
const extent = (b: RatBox, k: 'x' | 'y' | 'z'): Rat => ratSub(b[k][1], b[k][0]);

// ───────────────────────────── Theorem bookkeeping ─────────────────────────────

export interface FormalTheoremResult {
  readonly id: number;
  readonly name: string;
  readonly source: string;
  readonly passed: boolean;
  /** Number of exact comparisons made. */
  readonly checks: number;
  readonly detail: string;
  readonly counterexamples: readonly string[];
}

export interface FormalVerificationReport {
  readonly passed: boolean;
  readonly theoremCount: number;
  readonly coveringConfigsTested: number;
  readonly presetsTested: number;
  readonly theorems: readonly FormalTheoremResult[];
  readonly failures: readonly string[];
}

class Proof {
  checks = 0;
  readonly counterexamples: string[] = [];
  detail = '';
  /** Records one exact check; the message is the counterexample if it fails. */
  that(ok: boolean, message: string | (() => string)): boolean {
    this.checks++;
    if (!ok) this.counterexamples.push(typeof message === 'string' ? message : message());
    return ok;
  }
  eq(actual: Rat, expected: Rat, what: string): boolean {
    return this.that(ratEq(actual, expected), () => `${what}: got ${formatRat(actual)}, expected ${formatRat(expected)}`);
  }
}

function theorem(id: number, name: string, source: string, body: (p: Proof) => void): FormalTheoremResult {
  const p = new Proof();
  try {
    body(p);
  } catch (error) {
    p.counterexamples.push(`threw: ${error instanceof Error ? error.message : String(error)}`);
  }
  const passed = p.counterexamples.length === 0 && p.checks > 0;
  if (p.checks === 0) p.counterexamples.push('no checks ran');
  return { id, name, source, passed, checks: p.checks, detail: p.detail, counterexamples: p.counterexamples };
}

// ───────────────────────────── Theorems 1–3: Bayis Shlishi plan ─────────────────────────────

function budgetClosure(p: Proof, label: string, rows: readonly (readonly [string, number, number])[]): void {
  const spans = rows.map(([name, from, to]) => ({ name, from: q(from), to: q(to) }));
  p.eq(spans[0]!.from, amos(250), `${label} first row starts`);
  p.eq(spans[spans.length - 1]!.to, amos(-250), `${label} last row ends`);
  for (const [i, s] of spans.entries()) {
    p.that(ratGt(s.from, s.to), () => `${label}.${s.name} is empty or reversed: ${formatRat(s.from)} → ${formatRat(s.to)}`);
    const next = spans[i + 1];
    if (next) p.that(ratEq(s.to, next.from), () => `${label}: gap or overlap between ${s.name} (${formatRat(s.to)}) and ${next.name} (${formatRat(next.from)})`);
  }
  const total = ratSum(spans.map((s) => ratSub(s.from, s.to)));
  p.eq(total, amos(500), `${label} total`);
  p.eq(rat(BigInt(HAR_HABAYIS.size)), total, `${label} vs HAR_HABAYIS.size`);
  p.detail = `${spans.length} contiguous spans, Σ = ${formatRat(total)} amos over [-250, +250]`;
}

// ───────────────────────────── Theorem 15: geometry per configuration ─────────────────────────────

type Options = Readonly<ShittahOptions>;
const ZERO = rat(0n);
const HEICHAL_ROOM = fromBounds('heichal-interior', HEICHAL.interior);
const DEVIR_ROOM = fromBounds('devir-interior', KODESH_HAKODASHIM.interior);
/**
 * East shift of the Heichal vessels for Ra'avad's inner half: from the Menorah's line (inner third) to the middle of the
 * Heichal. Derived here from HEICHAL.interior and MENORAH.position; it mirrors `HEICHAL_HALF_DX = 7` in shittahVisuals.ts
 * and `HALF_DEPTH_DX` in shittahCompareOverlay.ts, which are not exported.
 */
const HALF_DEPTH_DX = ratSub(ratMul(ratAdd(HEICHAL_ROOM.x[0], HEICHAL_ROOM.x[1]), rat(1n, 2n)), q(MENORAH.position[0]));

function heichalVessels(o: Options): RatBox[] {
  const dx = o.heichalVesselDepth === 'raavad_half' ? HALF_DEPTH_DX : ZERO;
  const turns = vesselTurns(o.vesselOrientation);
  const turned = ([w, h, d]: Vec3, turn: boolean): Vec3 => (turn ? [d, h, w] : [w, h, d]);
  const stack = SHULCHAN.senifim[0]!.size[1];
  const incense: Vec3 = o.incenseAltar === 'yechezkel_2x2x3'
    ? [CEDAR_ALTAR.size, CEDAR_ALTAR.height, CEDAR_ALTAR.size]
    : MIZBEACH_HAZAHAV.size;
  return [
    standing('menorah', MENORAH.position, turned(MENORAH.size, turns.menorah), dx),
    standing('shulchan', SHULCHAN.position, turned([SHULCHAN.size[0], stack, SHULCHAN.size[2]], turns.shulchan), dx),
    standing(o.incenseAltar === 'yechezkel_2x2x3' ? 'cedar-altar' : 'mizbeach-hazahav', MIZBEACH_HAZAHAV.position, incense, dx),
  ];
}

/** The ledge of Rabbi Yehudah (Bava Basra 14a), as `LEDGE` in shittahVisuals.ts: relative to the Aron's feet centre. */
const LEDGE = { gap: 0.03, deep: 0.5, long: 1.5, top: 0.92, thick: 0.06 } as const;
/** Ramban's short poles, as `ark()` in sacredVessels.ts: north–south rods beside the short sides. */
const SHORT_POLES = { gap: 0.07, len: 5.4, r: 0.05 } as const;
/** Half the Aron's east–west size plus `gap`, composed exactly (the float sum would not be a short fraction). */
const pastAronFace = (gap: number): Rat => ratAdd(ratMul(q(ARON.size[0]), rat(1n, 2n)), q(gap));

interface DevirLayout { solids: RatBox[]; scrollInside?: RatBox; aron: RatBox; envelopes: RatBox[] }
function devirVessels(o: Options): DevirLayout {
  const dx = o.evenHashtiyah === 'rambam_west' ? q(EVEN_HASHTIYAH_WEST_DX) : ZERO;
  const [ax, ay, az] = ARON.position.map(q) as [Rat, Rat, Rat];
  const cx = ratAdd(ax, dx);
  const stone = shiftBox(fromBounds('even-hashtiyah', KODESH_HAKODASHIM.evenHashtiyah), dx);
  const aron = standing('aron', ARON.position, ARON.size, dx);
  const solids: RatBox[] = [stone, aron];
  const pole = ARON.poles[0]!;
  const poleY0 = q(pole.position[1]);
  const poleY1 = ratAdd(poleY0, q(pole.size[1]));
  if (o.aronPoles === 'rashi_long') {
    // The west end moves with the Aron; the east end stays pressed against the Paroches (shiftEvenHashtiyah).
    const [west, east] = [ratSub(q(pole.position[0]), ratMul(q(pole.size[0]), rat(1n, 2n))), ratAdd(q(pole.position[0]), ratMul(q(pole.size[0]), rat(1n, 2n)))];
    for (const p of ARON.poles) {
      const pz = q(p.position[2]);
      const hz = ratMul(q(p.size[2]), rat(1n, 2n));
      solids.push(rbox(`pole-long-${p.position[2] < 0 ? 'n' : 's'}`, ratAdd(west, dx), east, poleY0, poleY1, ratSub(pz, hz), ratAdd(pz, hz)));
    }
  } else {
    const r = q(SHORT_POLES.r);
    const half = ratMul(q(SHORT_POLES.len), rat(1n, 2n));
    for (const s of [-1n, 1n]) {
      const px = ratAdd(cx, ratMul(rat(s), pastAronFace(SHORT_POLES.gap)));
      solids.push(rbox(`pole-short-${s < 0n ? 'w' : 'e'}`, ratSub(px, r), ratAdd(px, r), poleY0, poleY1, ratSub(az, half), ratAdd(az, half)));
    }
  }
  let scrollInside: RatBox | undefined;
  if (o.seferTorahPosition === 'inside_rmeir') {
    scrollInside = standing('sefer-torah-inside', ARON.seferTorah.position, ARON.seferTorah.size, dx);
  } else {
    const x0 = ratAdd(cx, pastAronFace(LEDGE.gap));
    const x1 = ratAdd(x0, q(LEDGE.deep));
    const top = ratAdd(ay, q(LEDGE.top));
    const halfLong = ratMul(q(LEDGE.long), rat(1n, 2n));
    solids.push(rbox('ledge', x0, x1, ratSub(top, q(LEDGE.thick)), top, ratSub(az, halfLong), ratAdd(az, halfLong)));
    const mid = ratMul(ratAdd(x0, x1), rat(1n, 2n));
    const [sx, sy, sz] = ARON.seferTorah.size.map(q) as [Rat, Rat, Rat];
    const h = rat(1n, 2n);
    solids.push(rbox('sefer-torah-ledge', ratSub(mid, ratMul(sx, h)), ratAdd(mid, ratMul(sx, h)), top, ratAdd(top, sy), ratSub(az, ratMul(sz, h)), ratAdd(az, ratMul(sz, h))));
  }
  // Shlomo's Cheruvim: `size` is the envelope of the outspread wings (I Melachim 6:27: the wings touch the walls), not a solid.
  const envelopes = o.thirdTempleCheruvim === 'included'
    ? ARON.solomonCheruvim.map((c, i) => standing(`solomon-cheruv-${i ? 's' : 'n'}`, c.position, c.size, dx))
    : [];
  return { solids, scrollInside, aron, envelopes };
}

function checkHeichal(p: Proof, label: string, o: Options): void {
  const vessels = heichalVessels(o);
  for (const v of vessels) {
    p.that(boxInside(v, HEICHAL_ROOM, true, ['x', 'z']), () => `${label}: ${fmtBox(v)} not strictly inside Heichal x(-112, -72) z(-10, 10)`);
  }
  for (let i = 0; i < vessels.length; i++) for (let j = i + 1; j < vessels.length; j++) {
    p.that(!boxesStrictlyOverlap(vessels[i]!, vessels[j]!), () => `${label}: collision ${fmtBox(vessels[i]!)} ∩ ${fmtBox(vessels[j]!)}`);
  }
}

function checkDevir(p: Proof, label: string, o: Options): void {
  const { solids, scrollInside, aron, envelopes } = devirVessels(o);
  for (const v of solids) {
    p.that(boxInside(v, DEVIR_ROOM, true, ['x', 'z']), () => `${label}: ${fmtBox(v)} not strictly inside Devir x(-134, -114) z(-10, 10)`);
  }
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    p.that(!boxesStrictlyOverlap(solids[i]!, solids[j]!), () => `${label}: collision ${fmtBox(solids[i]!)} ∩ ${fmtBox(solids[j]!)}`);
  }
  if (scrollInside) p.that(boxInside(scrollInside, aron, false), () => `${label}: ${fmtBox(scrollInside)} not inside the Aron ${fmtBox(aron)}`);
  for (const e of envelopes) {
    // Wing tips may touch the walls, so containment is not strict here.
    p.that(boxInside(e, DEVIR_ROOM, false, ['x', 'z']), () => `${label}: wing envelope ${fmtBox(e)} leaves the Devir`);
    for (const s of solids) {
      if (s.id === 'even-hashtiyah') continue; // the cheruvim stand on the floor beside the stone; see report notes
      p.that(!boxesStrictlyOverlap(e, s), () => `${label}: wing envelope ${fmtBox(e)} ∩ ${fmtBox(s)}`);
    }
  }
}

// ───────────────────────────── Pairwise covering array ─────────────────────────────

type Key = keyof ShittahOptions;
interface Param { readonly key: Key; readonly values: readonly string[] }
const PARAMS: readonly Param[] = SHITTAH_CONTROLS.map((c) => ({ key: c.key, values: c.values as readonly string[] }));

/** Semantic coupling rules. A partial assignment is invalid if any rule is already broken by the values it holds. */
const COUPLINGS: readonly { readonly name: string; readonly broken: (o: Partial<Record<Key, string>>) => boolean }[] = [
  {
    name: "taimPlan = 'rambam_nested' ⇒ lionFootprint = 'rambam_taper'",
    broken: (o) => o.taimPlan === 'rambam_nested' && o.lionFootprint !== undefined && o.lionFootprint !== 'rambam_taper',
  },
  {
    name: "sheniAliyahProfile = 'stepped_taim_roof' ⇒ lionFootprint = 'stepped' ∧ taimPlan = 'row_cells'",
    broken: (o) => o.sheniAliyahProfile === 'stepped_taim_roof'
      && ((o.lionFootprint !== undefined && o.lionFootprint !== 'stepped') || (o.taimPlan !== undefined && o.taimPlan !== 'row_cells')),
  },
];
const brokenRules = (o: Partial<Record<Key, string>>): string[] => COUPLINGS.filter((r) => r.broken(o)).map((r) => r.name);
const pairKey = (i: number, a: number, j: number, b: number): string => `${i}:${a}|${j}:${b}`;
function pairValid(i: number, a: number, j: number, b: number): boolean {
  return brokenRules({ [PARAMS[i]!.key]: PARAMS[i]!.values[a], [PARAMS[j]!.key]: PARAMS[j]!.values[b] }).length === 0;
}

/** Every valid pair of values of two different controls, in a fixed order. */
function validPairs(): string[] {
  const out: string[] = [];
  for (let i = 0; i < PARAMS.length; i++) for (let j = i + 1; j < PARAMS.length; j++) {
    for (let a = 0; a < PARAMS[i]!.values.length; a++) for (let b = 0; b < PARAMS[j]!.values.length; b++) {
      if (pairValid(i, a, j, b)) out.push(pairKey(i, a, j, b));
    }
  }
  return out;
}

/**
 * A deterministic greedy pairwise covering array (AETG-style with fixed tie-breaks): each row starts from the first
 * uncovered pair, then fills the other controls in order, each with the valid value that covers the most uncovered
 * pairs with the values already set (lowest index on a tie).
 */
export function buildPairwiseCoveringArray(): { rows: ShittahOptions[]; pairs: number } {
  const order = validPairs();
  const uncovered = new Set(order);
  const rows: number[][] = [];
  let cursor = 0;
  while (uncovered.size) {
    while (!uncovered.has(order[cursor]!)) cursor++;
    const [[i, a], [j, b]] = order[cursor]!.split('|').map((s) => s.split(':').map(Number)) as [[number, number], [number, number]];
    const row: (number | undefined)[] = PARAMS.map(() => undefined);
    row[i] = a;
    row[j] = b;
    for (let k = 0; k < PARAMS.length; k++) {
      if (row[k] !== undefined) continue;
      let best = -1;
      let bestScore = -1;
      for (let v = 0; v < PARAMS[k]!.values.length; v++) {
        const partial: Partial<Record<Key, string>> = {};
        row.forEach((val, m) => { if (val !== undefined) partial[PARAMS[m]!.key] = PARAMS[m]!.values[val]; });
        partial[PARAMS[k]!.key] = PARAMS[k]!.values[v];
        if (brokenRules(partial).length) continue;
        let score = 0;
        row.forEach((val, m) => {
          if (val === undefined) return;
          if (uncovered.has(m < k ? pairKey(m, val, k, v) : pairKey(k, v, m, val))) score++;
        });
        if (score > bestScore) [best, bestScore] = [v, score];
      }
      if (best < 0) throw new Error(`covering array: no valid value for ${PARAMS[k]!.key}`);
      row[k] = best;
    }
    const full = row as number[];
    for (let m = 0; m < full.length; m++) for (let n = m + 1; n < full.length; n++) uncovered.delete(pairKey(m, full[m]!, n, full[n]!));
    rows.push(full);
    if (rows.length > order.length) throw new Error('covering array: did not converge');
  }
  const configs = rows.map((r) => Object.fromEntries(r.map((v, k) => [PARAMS[k]!.key, PARAMS[k]!.values[v]])) as unknown as ShittahOptions);
  return { rows: configs, pairs: order.length };
}

/** The pairs of `rows` (recounted from scratch) that are missing from the valid-pair universe. */
function uncoveredPairs(rows: readonly ShittahOptions[]): string[] {
  const covered = new Set<string>();
  for (const r of rows) {
    const idx = PARAMS.map((p) => p.values.indexOf(r[p.key] as string));
    for (let m = 0; m < idx.length; m++) for (let n = m + 1; n < idx.length; n++) covered.add(pairKey(m, idx[m]!, n, idx[n]!));
  }
  return validPairs().filter((k) => !covered.has(k)).map((k) => {
    const [[i, a], [j, b]] = k.split('|').map((s) => s.split(':').map(Number)) as [[number, number], [number, number]];
    return `(${PARAMS[i]!.key} = ${PARAMS[i]!.values[a]}, ${PARAMS[j]!.key} = ${PARAMS[j]!.values[b]})`;
  });
}

function cartesian<T extends Record<string, readonly string[]>>(axes: T): { [K in keyof T]: T[K][number] }[] {
  return Object.entries(axes).reduce<Record<string, string>[]>(
    (acc, [k, vs]) => acc.flatMap((o) => vs.map((v) => ({ ...o, [k]: v }))),
    [{}],
  ) as { [K in keyof T]: T[K][number] }[];
}
const controlValues = <K extends Key>(key: K): readonly ShittahOptions[K][] =>
  SHITTAH_CONTROLS.find((c) => c.key === key)!.values as unknown as readonly ShittahOptions[K][];

// ───────────────────────────── Theorem 13 helpers ─────────────────────────────

function primitiveBoxes(prim: SpecPrimitive): { id: string; box?: RatBox; scalars: [string, Rat][] } {
  const scalars: [string, Rat][] = [];
  const span = (name: string, [a, b]: readonly [Measure, Measure]) => scalars.push([name, ratSub(qm(b), qm(a))]);
  let box: RatBox | undefined;
  switch (prim.kind) {
    case 'slab': case 'wall': case 'drape': case 'vfx':
      box = fromBounds(prim.id, prim.bounds);
      if ('collisionBounds' in prim && prim.collisionBounds) {
        const c = fromBounds(`${prim.id}#collision`, prim.collisionBounds);
        for (const k of AXES3) scalars.push([`collision.${k}`, extent(c, k)]);
      }
      break;
    case 'colonnade':
      scalars.push(['radius', qm(prim.radius)]);
      span('y', prim.y);
      if (prim.collision) { scalars.push(['collision.radius', qm(prim.collision.radius)]); span('collision.y', prim.collision.y); }
      scalars.push(['columns', rat(prim.centers.length)]);
      break;
    case 'ramp':
      scalars.push(['run', ratAbs(ratSub(qm(prim.to), qm(prim.from)))]);
      span('across', prim.across);
      break;
    case 'branchRamp':
      scalars.push(['width', qm(prim.width)]);
      break;
    case 'stairs': {
      const l = prim.layout;
      if (l.shape === 'straight') {
        scalars.push(['run', ratAbs(ratSub(qm(l.to), qm(l.from)))], ['treads', rat(l.tops.length)]);
        span('across', l.across);
      } else if (l.shape === 'apron') {
        span('inner.x', l.inner.x); span('inner.z', l.inner.z);
        scalars.push(['depth', qm(l.depth)], ['treads', rat(l.treads)], ['rise', ratSub(qm(l.top), qm(l.bottom))]);
      } else {
        scalars.push(['treads', rat(l.treads.length)]);
        for (const [i, t] of l.treads.entries()) scalars.push([`radius${i}`, qm(t.radius)]);
      }
      break;
    }
    case 'anchor':
      break;
  }
  return { id: prim.id, box, scalars };
}

// ───────────────────────────── The suite ─────────────────────────────

export function runFormalVerification(): FormalVerificationReport {
  const theorems: FormalTheoremResult[] = [];
  let coveringConfigsTested = 0;
  let presetsTested = 0;

  theorems.push(theorem(1, 'Bayis Shlishi E–W exact closure', 'Middos 2:1 • Yechezkel 45:2', (p) => budgetClosure(p, 'BUDGET_EW', BUDGET_EW)));
  theorems.push(theorem(2, 'Bayis Shlishi N–S exact closure', 'Middos 2:1 • Yechezkel 45:2', (p) => budgetClosure(p, 'BUDGET_NS', BUDGET_NS)));

  theorems.push(theorem(3, 'House elevation and twelve Ulam steps', 'Middos 3:6 • Yechezkel 41:8', (p) => {
    const rise = ratSub(q(LEVELS.sanctuary), q(LEVELS.inner));
    p.eq(rise, amos(6), 'LEVELS.sanctuary − LEVELS.inner');
    p.eq(rat(ULAM_STEP_TREADS.length), rat(12), 'ULAM_STEP_TREADS.length');
    p.eq(ratMul(rat(ULAM_STEP_TREADS.length), rat(1n, 2n)), rise, '12 × ½ amah');
    p.eq(rat(ULAM.stairs.length), rat(12), 'ULAM.stairs.length');
    for (const [i, s] of ULAM.stairs.entries()) {
      p.eq(ratSub(q(s.y[1]), q(LEVELS.inner)), rat(i + 1, 2), `ULAM.stairs[${i}] riser height`);
    }
    p.eq(q(ULAM.stairs[ULAM.stairs.length - 1]!.y[1]), q(LEVELS.sanctuary), 'top step meets the House floor');
    const run = ratSum(ULAM_STEP_TREADS.map((t) => q(t)));
    p.eq(run, amos(19), 'Σ treads');
    p.detail = `rise ${formatRat(rise)} = 12 × 1/2, run Σ treads = ${formatRat(run)}`;
  }));

  theorems.push(theorem(4, 'Yechezkel reeds scale of Har HaBayis', 'Yechezkel 42:16–20, 45:2', (p) => {
    const reedSide = qm({ v: HAR_HABAYIS.size, unit: 'kaneh' });
    p.eq(reedSide, kanim(500), '500 kanim via toCanonicalAmos');
    p.eq(reedSide, amos(3000), '500 kanim in amos');
    const ratio = ratDiv(reedSide, q(HAR_HABAYIS.size));
    p.eq(ratio, rat(6), 'reeds side / amos side');
    p.detail = `500 kanim = ${formatRat(reedSide)} amos; ratio to ${HAR_HABAYIS.size} amos = ${formatRat(ratio)}`;
  }));

  theorems.push(theorem(5, 'Amah standards exact ratio', 'Rav Chaim Naeh • Rav Moshe Feinstein • Chazon Ish', (p) => {
    const naeh = q(AMAH_STANDARDS.rav_chaim_naeh.meters);
    const moshe = q(AMAH_STANDARDS.rav_moshe_54.meters);
    const ish = q(AMAH_STANDARDS.chazon_ish.meters);
    p.eq(naeh, rat(12, 25), 'Rav Chaim Naeh (m)');
    p.eq(moshe, rat(27, 50), 'Rav Moshe Feinstein (m)');
    p.eq(ish, rat(72, 125), 'Chazon Ish (m)');
    p.eq(ratDiv(moshe, naeh), rat(9, 8), 'Rav Moshe / Rav Chaim Naeh');
    p.eq(ratDiv(ish, naeh), rat(6, 5), 'Chazon Ish / Rav Chaim Naeh');
    p.detail = `${formatRat(moshe)} ÷ ${formatRat(naeh)} = ${formatRat(ratDiv(moshe, naeh))}; ${formatRat(ish)} ÷ ${formatRat(naeh)} = ${formatRat(ratDiv(ish, naeh))}`;
  }));

  theorems.push(theorem(6, 'Outer altar height: Rambam vs Rashi / R\' Yehudah', 'Beis HaBechirah 2:5–8 • Menachos 97b • Middos 3:1', (p) => {
    const hearth = ratSub(q(MIZBEACH_HAOLAH.topY), q(MIZBEACH_HAOLAH.position[1]));
    const horn = q(MIZBEACH_HAOLAH.karnos[0]!.size[1]);
    p.eq(hearth, tefachim(53), 'Rambam to the hearth (live)');
    p.eq(horn, tefachim(5), 'Rambam horn (live)');
    const rambam = ratAdd(hearth, horn);
    p.eq(rambam, rat(29, 3), 'Rambam total');
    // R' Yehudah: every amah of 6 tefachim (source literal).
    const yehudahHearth = tefachim(54);
    const yehudah = ratAdd(yehudahHearth, tefachim(6));
    p.eq(yehudahHearth, amos(9), 'R\' Yehudah to the hearth');
    p.eq(yehudah, amos(10), 'R\' Yehudah total');
    p.eq(ratSub(yehudahHearth, hearth), tefachim(1), 'hearth delta');
    p.eq(ratSub(yehudah, rambam), rat(1, 3), 'total delta');
    p.detail = `Rambam ${formatRat(hearth)} + ${formatRat(horn)} = ${formatRat(rambam)}; R' Yehudah 9 + 1 = 10; Δ = 1/6 and 1/3 (R' Yehudah side: source literal)`;
  }));

  theorems.push(theorem(7, 'Sacred vessel exact dimensions', 'Menachos 28b • Sukkah 5b • Yoma 53b • I Melachim 6:23–27', (p) => {
    p.eq(tefachim(MENORAH.heightTefachim), amos(3), 'Menorah 18 tefachim');
    p.eq(q(MENORAH.height), amos(3), 'MENORAH.height');
    p.eq(q(MENORAH.size[1]), amos(3), 'MENORAH.size[1]');
    for (const c of ARON.cheruvim) p.eq(q(c.size[1]), rat(5, 3), 'Kapores Keruv height');
    const shtiyah = fromBounds('even-hashtiyah', KODESH_HAKODASHIM.evenHashtiyah);
    p.eq(extent(shtiyah, 'y'), rat(1, 8), 'Even HaShtiyah height (3 etzbaos)');
    p.eq(extent(shtiyah, 'y'), qm({ v: 3, unit: 'etzba' }), '3 etzbaos via toCanonicalAmos');
    const wings = ratSum(ARON.solomonCheruvim.flatMap((c) => [q(c.wingLength), q(c.wingLength)]));
    p.eq(wings, amos(20), 'Shlomo\'s Keruvim 5 + 5 + 5 + 5');
    p.eq(wings, extent(DEVIR_ROOM, 'z'), 'wingspan = Devir width');
    for (const c of ARON.solomonCheruvim) p.eq(q(c.size[2]), ratMul(rat(2), q(c.wingLength)), 'each Keruv spans two wings');
    p.detail = `Menorah 18/6 = 3, Keruv 10/6 = 5/3, Even HaShtiyah ${formatRat(extent(shtiyah, 'y'))}, wings Σ = ${formatRat(wings)} = Devir width`;
  }));

  theorems.push(theorem(8, 'Bayis Sheni Middos 5:1–2 closure and the double Parochos', 'Middos 5:1–2 • Yoma 5:1', (p) => {
    const sheni = ERA_LAYOUT.bayis_sheni;
    const ew = ratSub(q(sheni.azarah.x1), q(sheni.azarah.x0));
    const ns = ratMul(rat(2), q(sheni.azarah.halfWidth));
    // Middos 5:1–2 parts: source literals.
    const ewParts = [11, 11, 32, 22, 100, 11].map((n) => amos(n));
    const nsParts = [8, 30, 32, 8, 24, 4, 4, 4, 8, 13].map((n) => amos(n));
    p.eq(ratSum(ewParts), amos(187), 'Σ E–W parts');
    p.eq(ratSum(nsParts), amos(135), 'Σ N–S parts');
    p.eq(ew, ratSum(ewParts), 'ERA_LAYOUT.bayis_sheni.azarah E–W');
    p.eq(ns, ratSum(nsParts), 'ERA_LAYOUT.bayis_sheni.azarah N–S');
    p.eq(ratSub(q(sheni.nashim.x1), q(sheni.nashim.x0)), amos(135), 'Ezras Nashim E–W');
    p.eq(ratMul(rat(2), q(sheni.nashim.halfWidth)), amos(135), 'Ezras Nashim N–S');
    for (const era of ['bayis_sheni', 'bayis_sheni_ezra'] as const) {
      const spec = ERA_SPECS[era];
      const part = spec.partition;
      if (!p.that(part.kind === 'double-paroches', `${era}: partition is ${part.kind}, not double-paroches`) || part.kind !== 'double-paroches') continue;
      p.eq(ratSub(qm(part.outer.x), qm(part.inner.x)), amos(1), `${era}: Amah Traksin (outer.x − inner.x)`);
      p.that(part.outer.open === 1 && part.inner.open === -1, `${era}: outer must open south (+1) and inner north (−1)`);
      const heichal = fromBounds('heichal', spec.house.heichal.bounds);
      for (const [which, ids, open] of [['outer', part.outer.primitiveIds, part.outer.open], ['inner', part.inner.primitiveIds, part.inner.open]] as const) {
        for (const id of ids) {
          const prim = spec.primitives.find((x) => x.id === id);
          if (!p.that(!!prim && 'bounds' in prim, `${era}: ${which} Paroches primitive ${id} is missing`) || !prim || !('bounds' in prim)) continue;
          const b = fromBounds(id, prim.bounds);
          // The clear passage is the side the curtain leaves open, up to the Heichal wall on that side.
          const gap = open === 1 ? ratSub(heichal.z[1], b.z[1]) : ratSub(b.z[0], heichal.z[0]);
          p.that(ratGt(gap, ZERO), () => `${era}: ${which} Paroches leaves no passage (${formatRat(gap)})`);
        }
      }
    }
    p.detail = `E–W ${formatRat(ew)}, N–S ${formatRat(ns)}, Nashim 135 × 135, Traksin 1 amah, both curtains leave a positive passage (parts: source literals)`;
  }));

  theorems.push(theorem(9, 'Rambam Beis HaBechirah 4:4–5, 4:10: thirty-eight Ta\'im', 'Middos 4:3–4 • Beis HaBechirah 4:4–5, 4:10', (p) => {
    const taim = ERA_SPECS.bayis_sheni.taim;
    if (!p.that(!!taim, 'BAYIS_SHENI_SPEC.taim is missing') || !taim) return;
    const side = [6, 6, 5, 3, 5].map((n) => amos(n)); // source literal
    p.eq(ratSum(side), amos(25), 'side wall + cell Σ');
    const west = ratSum(taim.west.map((n) => rat(n)));
    p.eq(west, amos(8), 'western cells Σ (live)');
    const count = ratSum([...taim.north, ...taim.south, ...taim.west].map((n) => rat(n)));
    p.eq(count, rat(38), 'cells north + south + west (live)');
    p.eq(ratSum(taim.north.map((n) => rat(n))), rat(15), 'north cells');
    p.eq(ratSum(taim.south.map((n) => rat(n))), rat(15), 'south cells');
    const yetziim = [5, 6, 7].map((n) => amos(n)); // source literal
    for (let i = 1; i < yetziim.length; i++) p.that(ratLt(yetziim[i - 1]!, yetziim[i]!), 'Yetzi\'im must widen upwards');
    // The Third House's Ta'im (Yechezkel 41:6) widen by one amah each storey too.
    for (let i = 1; i < TAIM.length; i++) p.eq(ratSub(rat(TAIM[i]!.width), rat(TAIM[i - 1]!.width)), amos(1), `TAIM[${i}] widens by 1`);
    p.detail = `Σ side 25, west ${formatRat(west)}, cells ${formatRat(count)}, Yetzi'im 5 < 6 < 7 (side parts and Yetzi'im: source literals)`;
  }));

  theorems.push(theorem(10, 'Bayis Rishon dimensions and Rabbi Yose\'s altar', 'I Melachim 6:2–20 • Middos 3:1 • II Divrei HaYamim 4:1', (p) => {
    const spec = ERA_SPECS.bayis_rishon;
    const devir = fromBounds('devir', spec.house.devir.bounds);
    const heichal = fromBounds('heichal', spec.house.heichal.bounds);
    const ulam = fromBounds('ulam', spec.house.ulam.bounds);
    const traksin = spec.primitives.find((x) => x.id === 'amah-traksin');
    if (!p.that(!!traksin && 'bounds' in traksin, 'amah-traksin wall is missing') || !traksin || !('bounds' in traksin)) return;
    const wall = fromBounds('amah-traksin', traksin.bounds);
    p.eq(extent(devir, 'x'), amos(20), 'Devir');
    p.eq(extent(wall, 'x'), amos(1), 'Amah Traksin wall');
    p.eq(ratAdd(extent(heichal, 'x'), extent(wall, 'x')), amos(40), 'Heichal with the Traksin amah');
    p.that(ratEq(devir.x[1], wall.x[0]) && ratEq(wall.x[1], heichal.x[0]), 'Devir | Traksin | Heichal must be contiguous');
    const house = ratAdd(ratAdd(extent(devir, 'x'), extent(heichal, 'x')), extent(wall, 'x'));
    p.eq(house, amos(60), 'House 40 + 20');
    p.eq(extent(ulam, 'x'), amos(10), 'Ulam');
    p.eq(ratAdd(house, extent(ulam, 'x')), amos(70), 'House + Ulam');
    const widths = ['yesod', 'sovev', 'keranos', 'maarachah'].map((id) => {
      const prim = spec.primitives.find((x) => x.id === `altar-${id}`);
      if (!prim || !('bounds' in prim)) throw new Error(`altar-${id} is missing`);
      const b = fromBounds(id, prim.bounds);
      p.eq(extent(b, 'x'), extent(b, 'z'), `altar-${id} is square`);
      return extent(b, 'x');
    });
    [28, 26, 24, 20].forEach((w, i) => p.eq(widths[i]!, amos(w), `altar step ${i}`));
    p.eq(ratSub(widths[0]!, widths[3]!), amos(8), '28 − 20');
    p.eq(ratMul(ratSub(widths[0]!, widths[3]!), rat(1n, 2n)), amos(4), 'stepping per side');
    p.detail = `Devir 20 + Heichal 39 + Traksin 1 = ${formatRat(house)}, + Ulam 10 = 70; altar ${widths.map(formatRat).join(' → ')}`;
  }));

  theorems.push(theorem(11, 'Mishkan, Shiloh and Givon dimensions', 'Shemos 26–27', (p) => {
    for (const era of ['mishkan', 'shiloh', 'givon'] as const) {
      const L = ERA_LAYOUT[era];
      const ew = ratSub(q(L.courtyard.x1), q(L.courtyard.x0));
      const ns = ratSub(q(L.courtyard.z1), q(L.courtyard.z0));
      p.eq(ew, amos(100), `${era} court E–W`);
      p.eq(ns, amos(50), `${era} court N–S`);
      p.eq(ratDiv(ew, ns), rat(2), `${era} court ratio`);
      p.eq(ratSub(q(L.tent.x1), q(L.tent.x0)), amos(30), `${era} tent length`);
      p.eq(ratMul(rat(2), q(L.tent.halfWidth)), amos(10), `${era} tent width`);
      p.eq(q(L.tent.height), amos(10), `${era} tent height`);
      p.eq(ratSub(q(L.tent.x1), q(L.parochesX)), amos(20), `${era} Kodesh`);
      p.eq(ratSub(q(L.parochesX), q(L.tent.x0)), amos(10), `${era} Kodesh HaKodashim`);
      const spec = ERA_SPECS[era];
      if (era === 'givon') p.that(!spec.vessels.aron && !spec.primitives.some(v => v.id === 'aron'), 'Givon: empty Devir');
      const [ax, ay, az] = spec.altar.size.map(qm) as [Rat, Rat, Rat];
      p.eq(ax, amos(5), `${era} altar length`);
      p.eq(az, amos(5), `${era} altar width`);
      p.eq(ay, amos(3), `${era} altar height`);
      const kodesh = fromBounds('kodesh', spec.kodesh.bounds);
      const devir = fromBounds('devir', spec.devir.bounds);
      p.that(!boxesStrictlyOverlap(kodesh, devir), `${era}: Kodesh and Devir overlap`);
    }
    p.detail = 'court 100 × 50 (2:1), Tent 30 × 10 × 10 = 20 + 10, altar 5 × 5 × 3, in all three early eras';
  }));

  theorems.push(theorem(12, 'Ramchal Mishkanei Elyon master layout', 'Mishkanei Elyon 1:4–10, 2:2 • Yechezkel 40–42', (p) => {
    // Live constants from specs/ramchalMasterPlan.ts.
    const d = RAMCHAL_MASTER_DIMS;
    p.eq(q(d.outerEW), amos(334), 'RAMCHAL_MASTER_DIMS.outerEW');
    p.eq(q(d.outerNS), amos(329), 'RAMCHAL_MASTER_DIMS.outerNS');
    p.eq(q(d.courtEW), amos(317), 'RAMCHAL_MASTER_DIMS.courtEW');
    p.eq(q(d.courtNS), amos(312), 'RAMCHAL_MASTER_DIMS.courtNS');
    p.eq(q(d.rearMargin), amos(11), 'RAMCHAL_MASTER_DIMS.rearMargin');
    p.eq(ratSub(q(d.outerEW), q(d.courtEW)), amos(17), '334 − 317');
    p.eq(ratSub(q(d.outerNS), q(d.courtNS)), amos(17), '329 − 312');
    p.eq(ratSub(q(d.outerEW), q(d.outerNS)), ratSub(q(d.courtEW), q(d.courtNS)), 'outer and inner courts differ alike');
    p.that(ratLt(q(d.rearMargin), amos(17)), '11-amah rear margin fits in the 17-amah perimeter');
    p.eq(ratSub(q(d.x1), q(d.x0)), q(d.courtEW), 'court x1 − x0 = 317');
    p.eq(ratSub(q(d.z1), q(d.z0)), q(d.courtNS), 'court z1 − z0 = 312');
    p.eq(ratSub(q(d.houseWest), q(d.x0)), q(d.rearMargin), 'houseWest − x0 = 11');
    p.eq(ratSub(q(d.outer.x[1]), q(d.outer.x[0])), q(d.outerEW), 'outer E–W span = 334');
    p.eq(ratSub(q(d.outer.z[1]), q(d.outer.z[0])), q(d.outerNS), 'outer N–S span = 329');
    p.eq(q(d.gateHeight), amos(50), 'gateHeight = 50');
    p.eq(q(d.eilimHeight), amos(60), 'eilimHeight = 60');
    p.eq(q(d.ritzpahHeight), amos(25), 'ritzpahHeight = 25');
    const ramchalIds = new Set<string>();
    for (const prim of RAMCHAL_334_SPEC.primitives) {
      p.that(!ramchalIds.has(prim.id), `RAMCHAL_334_SPEC: duplicate primitive id ${prim.id}`);
      ramchalIds.add(prim.id);
      const { box, scalars } = primitiveBoxes(prim);
      if (box) for (const k of AXES3) p.that(ratGt(extent(box, k), ZERO), () => `RAMCHAL_334_SPEC: ${fmtBox(box)} has no extent in ${k}`);
      for (const [name, v] of scalars) p.that(ratGt(v, ZERO), () => `RAMCHAL_334_SPEC: ${prim.id}.${name} = ${formatRat(v)} is not positive`);
    }
    // Live dimensions.ts constants.
    for (const b of GATE_EILIM) p.eq(ratSub(q(b.y[1]), q(b.y[0])), amos(60), 'Eilim pillar height');
    p.eq(rat(GATE_EILIM.length), rat(12), 'twelve Eilim pillars');
    p.eq(q(GATE.depth), amos(50), 'gatehouse depth');
    for (const l of LISHKOS_RAMCHAL) {
      const plot = fromBounds(`lishkos-${l.side}`, l.plot);
      const lane = fromBounds(`lane-${l.side}`, l.lane);
      p.eq(extent(plot, 'x'), amos(100), `${l.side} Lishkos length`);
      p.eq(extent(plot, 'z'), amos(50), `${l.side} Lishkos width`);
      p.eq(extent(lane, 'z'), amos(5), `${l.side} lane beside Beis HaChalifos`);
      p.that(ratEq(lane.z[1], plot.z[0]) || ratEq(lane.z[0], plot.z[1]), `${l.side}: lane must abut the Lishkos`);
      p.that(!boxesStrictlyOverlap(plot, fromBounds('sanctuary', SANCTUARY.bounds)), `${l.side}: Lishkos overlap the House`);
    }
    p.eq(ratSub(q(GIZRAH.x[1]), q(GIZRAH.x[0])), amos(20), 'Gizrah: the 20-amah gap behind the Building');
    p.detail = `live 334 × 329 vs 317 × 312 (+17 each), 11 behind House, ${RAMCHAL_334_SPEC.primitives.length} valid primitives; Eilim 60, gatehouse 50, Lishkos 100 × 50, lane 5, Gizrah 20`;
  }));

  theorems.push(theorem(13, 'All ERA_SPECS: valid, non-degenerate extents', 'specs/eras.ts', (p) => {
    const eras = Object.entries(ERA_SPECS);
    p.eq(rat(eras.length), rat(7), 'era count');
    let prims = 0;
    for (const [era, spec] of eras) {
      const ids = new Set<string>();
      for (const prim of spec.primitives) {
        prims++;
        p.that(!ids.has(prim.id), `${era}: duplicate primitive id ${prim.id}`);
        ids.add(prim.id);
        const { box, scalars } = primitiveBoxes(prim);
        if (box) for (const k of AXES3) p.that(ratGt(extent(box, k), ZERO), () => `${era}: ${fmtBox(box)} has no extent in ${k}`);
        for (const [name, v] of scalars) p.that(ratGt(v, ZERO), () => `${era}: ${prim.id}.${name} = ${formatRat(v)} is not positive`);
      }
      for (const c of spec.clearances ?? []) {
        const b = fromBounds(c.id, c.bounds);
        for (const k of AXES3) p.that(ratGt(extent(b, k), ZERO), () => `${era}: clearance ${fmtBox(b)} has no extent in ${k}`);
      }
      if ('house' in spec) {
        const rooms = (['ulam', 'heichal', 'devir'] as const).map((k) => fromBounds(k, spec.house[k].bounds));
        for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
          p.that(!boxesStrictlyOverlap(rooms[i]!, rooms[j]!), () => `${era}: rooms overlap ${fmtBox(rooms[i]!)} ∩ ${fmtBox(rooms[j]!)}`);
        }
      }
    }
    p.detail = `${eras.length} eras, ${prims} primitives with positive extents; Ulam / Heichal / Devir pairwise disjoint in every House`;
  }));

  theorems.push(theorem(14, 'All SHITTAH_PRESETS: domain and coupling soundness', 'data/shittos.ts', (p) => {
    p.eq(rat(SHITTAH_PRESETS.length), rat(15), 'preset count');
    const keys = new Set(PARAMS.map((c) => c.key));
    p.eq(rat(keys.size), rat(PARAMS.length), 'control keys are unique');
    p.eq(rat(keys.size), rat(144), 'documented control count');
    p.that(!('ezrasNashimChambersRoof' in DEFAULT_SHITTAH), 'the corner courts must remain unroofed');
    p.that(DEFAULT_SHITTAH.kolehOrev === 'rambam_blade', 'default Koleh Orev');
    p.that(DEFAULT_SHITTAH.herodianMarblePalette === 'rashi', 'default marble colours');
    p.that(Object.keys(DEFAULT_SHITTAH).every((k) => keys.has(k as Key)), 'DEFAULT_SHITTAH has a key with no control');
    for (const preset of [{ id: 'DEFAULT_SHITTAH', options: DEFAULT_SHITTAH }, ...SHITTAH_PRESETS]) {
      // No named preset here represents Meleches Shlomo on Middos 4:7.
      p.that(preset.options.beisHaChalifosMode === 'active_niches', `${preset.id}: do not infer a Genizah from ordinary knife storage`);
      for (const c of PARAMS) {
        const v = preset.options[c.key] as string;
        p.that(c.values.includes(v), () => `${preset.id}: ${c.key} = ${String(v)} is not one of ${c.values.join(' | ')}`);
      }
      for (const k of Object.keys(preset.options)) p.that(keys.has(k as Key), `${preset.id}: ${k} has no control`);
      for (const rule of brokenRules(preset.options)) p.that(false, `${preset.id}: breaks ${rule}`);
      p.checks += COUPLINGS.length;
    }
    for (const preset of SHITTAH_PRESETS) {
      if (preset.parent) p.that(SHITTAH_PRESETS.some((x) => x.id === preset.parent), `${preset.id}: parent ${preset.parent} is missing`);
    }
    presetsTested = SHITTAH_PRESETS.length;
    p.detail = `${SHITTAH_PRESETS.length} presets + default × ${PARAMS.length} controls in domain; ${COUPLINGS.length} coupling rule(s) hold`;
  }));

  theorems.push(theorem(15, 'Pairwise covering array: vessels and portals', 'Shemos 25–30 • Yoma 5:1, 52b–54a • Bava Basra 14a • Menachos 99a', (p) => {
    const { rows, pairs } = buildPairwiseCoveringArray();
    coveringConfigsTested = rows.length;
    for (const [a, b] of [
      ['herodianMarblePalette', 'herodianMarbleCourses'],
      ['kolehOrev', 'roofMaakehHeight'],
      ['kolehOrev', 'lionFootprint'],
      ['kolehOrev', 'sheniAliyahProfile'],
      ['roofMaakehHeight', 'sheniAliyahProfile'],
    ] as const) {
      for (const av of controlValues(a)) for (const bv of controlValues(b)) {
        p.that(rows.some((r) => r[a] === av && r[b] === bv), () => `missing ${a}=${av} × ${b}=${bv}`);
      }
    }
    const missing = uncoveredPairs(rows);
    p.that(missing.length === 0, () => `${missing.length} valid pairs uncovered, e.g. ${missing.slice(0, 3).join('; ')}`);
    for (const [i, r] of rows.entries()) {
      for (const rule of brokenRules(r)) p.that(false, `covering row ${i}: breaks ${rule}`);
      p.checks += COUPLINGS.length;
    }
    const runs: [string, Options][] = [
      ...rows.map((r, i): [string, Options] => [`row ${i}`, r]),
      ...SHITTAH_PRESETS.map((x): [string, Options] => [`preset ${x.id}`, x.options]),
    ];
    // Every tuple of the readings that move the vessels, exhaustively.
    for (const t of cartesian({ vesselOrientation: controlValues('vesselOrientation'), incenseAltar: controlValues('incenseAltar'), heichalVesselDepth: controlValues('heichalVesselDepth') })) {
      runs.push([`heichal tuple ${t.vesselOrientation}/${t.incenseAltar}/${t.heichalVesselDepth}`, { ...DEFAULT_SHITTAH, ...t }]);
    }
    for (const t of cartesian({ seferTorahPosition: controlValues('seferTorahPosition'), evenHashtiyah: controlValues('evenHashtiyah'), aronPoles: controlValues('aronPoles'), thirdTempleCheruvim: controlValues('thirdTempleCheruvim') })) {
      runs.push([`devir tuple ${t.seferTorahPosition}/${t.evenHashtiyah}/${t.aronPoles}/${t.thirdTempleCheruvim}`, { ...DEFAULT_SHITTAH, ...t }]);
    }
    for (const [label, o] of runs) {
      checkHeichal(p, label, o);
      checkDevir(p, label, o);
    }
    // Portal clearances of every Shittah spec and every era.
    let portals = 0;
    const clearances = [
      ...Object.values(SHITTAH_SPECS).flatMap((s) => (s.clearances ?? []).map((c) => [s.id, c] as const)),
      ...Object.entries(ERA_SPECS).flatMap(([era, s]) => (s.clearances ?? []).map((c) => [era, c] as const)),
    ];
    for (const [owner, c] of clearances) {
      portals++;
      const b = fromBounds(c.id, c.bounds);
      const width = ratMax(extent(b, 'x'), extent(b, 'z'));
      const height = extent(b, 'y');
      p.that(ratGte(width, amos(2)), () => `${owner}/${c.id}: clear width ${formatRat(width)} < 2 amos`);
      p.that(ratGte(height, amos(7, 2)), () => `${owner}/${c.id}: clear height ${formatRat(height)} < 7/2 amos`);
      p.that(ratGt(ratMin(extent(b, 'x'), extent(b, 'z')), ZERO), () => `${owner}/${c.id}: zero-depth portal`);
    }
    p.detail = `${rows.length} covering rows for ${pairs} valid pairs over ${PARAMS.length} controls; ` +
      `${runs.length} layouts (rows + ${SHITTAH_PRESETS.length} presets + 12 Heichal + 16 Devir tuples); ${portals} portal clearances ≥ 2 × 3½`;
  }));

  const failures = theorems.flatMap((t) => t.counterexamples.map((c) => `T${t.id} ${t.name}: ${c}`));
  return {
    passed: failures.length === 0 && theorems.every((t) => t.passed),
    theoremCount: theorems.length,
    coveringConfigsTested,
    presetsTested,
    theorems,
    failures,
  };
}

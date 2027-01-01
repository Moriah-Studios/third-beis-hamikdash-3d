/** World coordinates in standard amos, never metres. See docs/TORAH_SPEC.md for attribution.
 * Positions are feet/base centres unless explicitly a point, endpoints or a bounds object.
 * Bounds are face coordinates. A clear room or a site reservation is NOT a solid mesh.
 */
export const AMAH = 0.48
export const TEFACH = 0.08
export const ETZBA = 0.02
export const amah = (n: number): number => n * AMAH
export type Vec3 = readonly [x: number, y: number, z: number]
export type Span = readonly [min: number, max: number]
export interface Bounds {
  readonly x: Span
  readonly y: Span
  readonly z: Span
}
const pt = (x: number, y: number, z: number): Vec3 => [x, y, z]
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Bounds => ({
  x: [x0, x1],
  y: [y0, y1],
  z: [z0, z1],
})
const series = <T>(count: number, fn: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => fn(i))
const signs = [-1, 1] as const
const reflected = (s: number, a: number, b: number): Span => (s < 0 ? [-b, -a] : [a, b])
export const meters = ([x, y, z]: Vec3): Vec3 => pt(amah(x), amah(y), amah(z))
export const AXES = { east: '+X', west: '-X', north: '-Z', south: '+Z', up: '+Y' } as const
// The House stands 6 amos above the Azarah: a foundation of a full reed (Yechezkel 41:8), twelve steps of ½ amah (Middos 3:6).
export const LEVELS = { approach: -3.5, outer: 0, inner: 4, sanctuary: 10, rear: 6 } as const
/** Floor of the House (Ulam, Heichal, Devir). Every height in the House is measured from it. */
const F = LEVELS.sanctuary
// Centre of the Parah Adumah terrace in the clearing on Har HaMishchah.
export const MOUNTAIN_PYRE: Vec3 = [1006, 2, 0]
export const HAR_HABAYIS = {
  size: 500,
  half: 250,
  wallThickness: 6,
  wallHeight: 6,
  innerEdge: 244,
  origin: pt(0, 0, 0),
  source: 'Middos 2:1 • Yechezkel 40:5, 45:2',
} as const
export const AZARAH = {
  size: 100,
  center: pt(0, 4, 0),
  floor: box(-50, 50, 0, 4, -50, 50),
  source: 'Yechezkel 40:47',
} as const
// Facing inwards, from the positive end of each axis. Shared faces have zero volume.
export const BUDGET_EW = [
  ['outerEast', 250, 200],
  ['courtEast', 200, 100],
  ['innerEast', 100, 50],
  ['azarah', 50, -50],
  ['house', -50, -150],
  ['gizrah', -150, -170],
  ['rear', -170, -250],
] as const
export const BUDGET_NS = [
  ['outerSouth', 250, 200],
  ['courtSouth', 200, 100],
  ['innerSouth', 100, 50],
  ['azarah', 50, -50],
  ['innerNorth', -50, -100],
  ['courtNorth', -100, -200],
  ['outerNorth', -200, -250],
] as const
export const OUTER_WALLS = [
  box(-250, -244, 0, 6, -250, 250),
  ...signs.flatMap((s) => [
    box(244, 250, 0, 6, ...reflected(s, 12.5, 250)),
    box(-244, -12.5, 0, 6, ...reflected(s, 244, 250)),
    box(12.5, 244, 0, 6, ...reflected(s, 244, 250)),
  ]),
]
export const OUTER_FOUNDATIONS = OUTER_WALLS.map(({ x, z }) => box(...x, -3.5, 0, ...z))
export const INNER_WALLS = signs.flatMap((s) => [
  box(50, 54, 0, 16, ...reflected(s, 12.5, 54)),
  box(-50, -12.5, 0, 16, ...reflected(s, 50, 54)),
  box(12.5, 50, 0, 16, ...reflected(s, 50, 54)),
])
export type GateSide = 'east' | 'north' | 'south'
export const GATE = {
  depth: 50,
  width: 25,
  opening: 10,
  clearHeight: 20,
  height: 25,
  guardSize: 6,
  source: 'Yechezkel 40:6–37 • Middos 2:3',
} as const
function gate(side: GateSide, inner: boolean) {
  const face = inner ? 100 : 250
  const floor = inner ? 4 : 0
  const count = inner ? 8 : 7
  // d grows inward. q runs south on E gates and east on N/S gates.
  const local = (d0: number, d1: number, h0: number, h1: number, q0: number, q1: number): Bounds => {
    const [a, b] = reflected(side === 'north' ? -1 : 1, face - d1, face - d0)
    return side === 'east'
      ? box(a, b, floor + h0, floor + h1, q0, q1)
      : box(q0, q1, floor + h0, floor + h1, a, b)
  }
  return {
    id: (inner ? 'inner-' : 'outer-') + side,
    side,
    inner,
    floor,
    face,
    center: side === 'east' ? pt(face - 25, floor, 0) : pt(0, floor, side === 'north' ? 25 - face : face - 25),
    bounds: local(0, 50, 0, 25, -12.5, 12.5),
    passage: local(0, 50, 0, 20, -5, 5),
    plinth: inner ? local(0, 50, -4, 0, -12.5, 12.5) : undefined,
    roof: local(0, 50, 20, 25, -12.5, 12.5),
    cheeks: signs.map((s) => local(0, 50, 0, 20, ...reflected(s, 5, 12.5))),
    // Yechezkel 40:15, 22, 26: outer gate Ulam sits at the inner end (d = 34..50, guardrooms d = 6..34).
    // Yechezkel 40:31, 34, 37 ("ואלמו אל חצר החיצונה"): inner gate Ulam faces outward to the Outer Court (d = 0..16, guardrooms d = 16..44).
    guardrooms: signs.flatMap((s) =>
      series(3, (i) => {
        const d0 = (inner ? 16 : 6) + 11 * i
        return local(d0, d0 + 6, 0, 10, ...reflected(s, 5, 11))
      }),
    ),
    steps: series(count, (i) => local(i - count, i - count + 1, -count / 2, (i + 1 - count) / 2, -5, 5)),
    material: side === 'east' ? 'bronze' : 'gold',
    source: GATE.source,
  }
}
export const OUTER_GATES = [gate('east', false), gate('north', false), gate('south', false)]
export const INNER_GATES = [gate('east', true), gate('north', true), gate('south', true)]
export const GATES = [...OUTER_GATES, ...INNER_GATES]
export const GATE_FOUNDATIONS = OUTER_GATES.map(({ bounds: { x, z } }) => box(...x, -3.5, 0, ...z))
/**
 * The two pillars at the ends of the Ulam of each gate in the reading of Ramchal: sixty amos high, two amos thick, palms
 * on them (Yechezkel 40:9, 14, 16; Mishkanei Elyon 1:4, 2:2). The Ulam of an outer gate is on its inner end and that of
 * an inner gate on its outer end, so the pairs face each other across the court. Their faces stand 6½ amos from the axis,
 * half the thirteen amos that he gives the Ulam. Model choice: each stands in the mass of the gatehouse, 0.7 amah proud
 * of its front, and all twelve rise from the Outer Court.
 */
export const GATE_EILIM = GATES.flatMap((g) => {
  const ulamEnd = g.inner ? g.face : g.face - GATE.depth
  const [d0, d1] = g.inner ? [ulamEnd - 1.3, ulamEnd + 0.7] : [ulamEnd - 0.7, ulamEnd + 1.3]
  const depth = reflected(g.side === 'north' ? -1 : 1, d0, d1)
  return signs.map((s) => {
    const width = reflected(s, 6.5, 8.5)
    return g.side === 'east' ? box(...depth, 0, 60, ...width) : box(...width, 0, 60, ...depth)
  })
})
// Service building reservations, including walls. Long dimension of kitchen runs N–S.
export const CORNER_KITCHENS = signs.flatMap((i) =>
  signs.map((j) => {
    const [a, b] = reflected(i, 214, 244)
    return box(a, b, 0, 12, ...reflected(j, 204, 244))
  }),
)
export const RITZPAH = [
  box(200, 244, 0, 0.1, -200, -12.5),
  box(200, 244, 0, 0.1, 12.5, 200),
  ...signs.flatMap((s) => [
    box(-214, -12.5, 0, 0.1, ...reflected(s, 200, 244)),
    box(12.5, 214, 0, 0.1, ...reflected(s, 200, 244)),
  ]),
]
export const OUTER_CHAMBERS = signs.flatMap((s) =>
  series(5, (i) => {
    const [a, b] = reflected(s, 27 + 35 * i, 55 + 35 * i)
    return [box(218, 244, 0.1, 14, a, b), ...signs.map((t) => box(a, b, 0.1, 14, ...reflected(t, 218, 244)))]
  }).flat(),
)
// Yechezkel 40:44–46: one chamber beside the North Gate shoulder facing south (+Z), one beside the East Gate shoulder facing north (-Z).
export const KOHANIM_CHAMBERS = [box(-37, -13, 4, 16, -50, -41), box(30, 48, 4, 16, 41, 50)]
export const LISHKOS_HAKODESH = signs.map((s) => ({
  side: s === -1 ? 'north' : 'south',
  plot: box(-150, -50, 0, 24, ...reflected(s, 50, 100)),
  walk: box(-150, -50, 0, 0.1, ...reflected(s, 70, 80)),
  stories: series(3, (i) => [
    box(-150, -50, 8 * i, 8 * i + 8, ...reflected(s, 50, 70 - i * 2)),
    box(-125, -75, 8 * i, 8 * i + 8, ...reflected(s, 80 + i * 2, 100)),
  ]),
  kitchen: box(-190, -150, 0, 14, ...reflected(s, 55, 85)),
  source: 'Yechezkel 42:1–14, 46:19–20',
}))
/**
 * Lishkos HaKodesh in the reading of Ramchal (Mishkanei Elyon 1:8–10): on each side one block of 100 × 50 amos, five amos
 * from Beis HaChalifos, with three pillars in each long wall and a narrower top storey resting on them. `wall`, `setback`
 * and the size of a pillar are choices of this model. The 50 amos are measured over the pillars.
 */
export const LISHKOS_RAMCHAL = signs.map((s) => ({
  side: s === -1 ? 'north' : 'south',
  plot: box(-150, -50, 0, 24, ...reflected(s, 55, 105)),
  lower: box(-150, -50, 0, 16, ...reflected(s, 56, 104)),
  upper: box(-150, -50, 16, 24, ...reflected(s, 58, 102)),
  pillars: [-148, -100, -52].flatMap((x) => [box(x - 2, x + 2, 0, 16, ...reflected(s, 55, 59)), box(x - 2, x + 2, 0, 16, ...reflected(s, 101, 105))]),
  lane: box(-150, -50, 0, 0.1, ...reflected(s, 50, 55)),
  source: 'Yechezkel 42:1–13 • Mishkanei Elyon 1:8–9',
}))
/**
 * The line of the Soreg round the Inner Court, in amos (Middos 2:3), and the Chel inside it. Shared by the picture
 * (`soregAndChel` in shittahVisuals.ts) and by the walkers' ground, so the two cannot drift apart.
 * Behind the House the Soreg ends against the Binyan Achorai.
 */
export const SOREG_LINE = { east: 121, nashimEast: 197, side: 121, west: -202, rear: 51.5, opening: 12.5, thickness: 0.5 } as const
/**
 * The Chel of the Third House (the Soreg and Chel reading): a level promenade ten amos wide inside the Soreg, the width
 * of Middos 2:3. It stands on the Outer Court, which is at y = 0 on both of its sides, so it is one low kerb that a walker
 * steps onto and off. No source gives the height of the kerb: ¼ amah is the choice of this model.
 * The twelve steps of Middos 2:3 belong to the plan of the Second House. There they climb to a real terrace at 6 amos,
 * and templeEras.ts and specs/eras.ts build them. Yechezkel's plan has no terrace here: the court rises only at the eight
 * steps of each inner gate (x = 108 to 100 in the east), so a flight here would end in a drop on its inner side.
 */
export const CHEL = { width: 10, height: 0.25, margin: SOREG_LINE.thickness / 2 + 0.09 } as const
export type SoregKind = 'ring' | 'nashim' | 'rear'
export interface SoregRun {
  readonly axis: 'x' | 'z'
  readonly from: number
  readonly to: number
  readonly at: number
  /** Direction away from the House: +1 or -1 along the other axis. */
  readonly out: 1 | -1
}
/** Straight lengths of the Soreg at `inset` amos inside its line. 'ring' is the plain line, 'nashim' the one with the wider east side, and 'rear' the length behind the House. */
export function soregRuns(kind: SoregKind, inset: number): SoregRun[] {
  const { west, rear, opening, side: lineSide } = SOREG_LINE
  if (kind === 'rear') return [{ axis: 'z', from: -rear, to: rear, at: west + inset, out: -1 }]
  const east = (kind === 'nashim' ? SOREG_LINE.nashimEast : SOREG_LINE.east) - inset
  const side = lineSide - inset
  return signs.flatMap((s): SoregRun[] => [
    { axis: 'x', from: west + inset, to: -opening, at: s * side, out: s },
    { axis: 'x', from: opening, to: east, at: s * side, out: s },
    { axis: 'z', from: s < 0 ? -side : opening, to: s < 0 ? -opening : side, at: east, out: 1 },
    { axis: 'z', from: s < 0 ? -side : rear, to: s < 0 ? -rear : side, at: west + inset, out: -1 },
  ])
}
/** One strip of the Chel: along `axis` from `a` to `b`, its inner edge at `inner`, and the Soreg `out` of it. */
export interface ChelStrip {
  readonly axis: 'x' | 'z'
  readonly a: number
  readonly b: number
  readonly inner: number
  readonly out: 1 | -1
}
/**
 * The strips of the Chel, or of a band of it: `width` amos wide, from `inset` amos inside the line of the Soreg.
 * At the corners the strips along x run through and those along z stop against them.
 */
export function chelStrips(kind: SoregKind, inset: number = CHEL.margin, width: number = CHEL.width): ChelStrip[] {
  const corner = Math.abs(SOREG_LINE.side - inset)
  return soregRuns(kind, inset).map(({ axis, from, to, at, out }) => {
    const cut = (v: number) => (axis === 'z' && Math.abs(Math.abs(v) - corner) < 0.01 ? v - Math.sign(v) * width : v)
    return { axis, a: cut(from), b: cut(to), inner: at - out * width, out }
  })
}
export const GIZRAH = box(-170, -150, 0, 0.1, -50, 50)
export const BINYAN_ACHORAI = {
  bounds: box(-250, -170, 6, 36, -50, 50),
  interior: box(-245, -175, 6, 35, -45, 45),
  plinth: box(-244, -170, 0, 6, -50, 50),
  wall: 5,
  source: 'Yechezkel 41:12–15',
} as const

// East to west. West cell foundation is 6, its above-ground wall 5 (Rashi 41:13).
export const HOUSE_EW = [
  ['facade', -50, -55],
  ['ulam', -55, -66],
  ['jambs', -66, -72],
  ['heichal', -72, -112],
  ['partition', -112, -114],
  ['devir', -114, -134],
  ['westWall', -134, -140],
  ['westCell', -140, -144],
  ['foundation', -144, -150],
] as const
/**
 * Treads of the twelve Ulam steps from the bottom up, in amos (Middos 3:6 with Bartenura): nine steps of 1 amah with three
 * landings (rovadim), the fourth (3), the seventh (3) and the twelfth (4). They add up to 19 amos, and each step rises ½ amah,
 * 6 amos in all. The run is the full 19 amos, from the front of the Ulam at x = -50 down to x = -31, so every tread
 * is one amah for one amah. The Kiyor stands clear of it, between the Ulam steps and the altar. See docs/TORAH_SPEC.md.
 */
export const ULAM_STEP_TREADS = [1, 1, 1, 3, 1, 1, 3, 1, 1, 1, 1, 4] as const
const ULAM_STAIR_RUN = { foot: -31, head: -50 } as const
const treadEdge = (i: number): number => {
  const total = ULAM_STEP_TREADS.reduce((a, b) => a + b, 0)
  const before = ULAM_STEP_TREADS.slice(0, i).reduce((a, b) => a + b, 0)
  return ULAM_STAIR_RUN.foot + ((ULAM_STAIR_RUN.head - ULAM_STAIR_RUN.foot) * before) / total
}
export const ULAM = {
  interior: box(-66, -55, F, F + 40, -10, 10),
  facade: box(-55, -50, F, F + 100, -50, 50),
  opening: box(-55, -50, F, F + 40, -7, 7),
  stairs: series(12, (i) => box(treadEdge(i + 1), treadEdge(i), LEVELS.inner, LEVELS.inner + (i + 1) / 2, -12, 12)),
  pillars: signs.map((s) => ({
    name: s < 0 ? 'Boaz' : 'Yachin',
    position: pt(-57.25, F, s * 7.6),
    radius: 6 / Math.PI,
    shaft: 18,
    capital: 5,
    source: 'I Melachim 7:15–22 • II Divrei HaYamim 3:17',
  })),
  source: 'Yechezkel 40:48–49 • Middos 4:6',
} as const
/**
 * Beis HaChalifos (Middos 4:7): the wings of the Ulam that reach past the body of the House, where the knives of the
 * service were stored. From each side of the Ulam a passage runs through the thick wall to a vaulted room in its wing.
 */
export const BEIS_HACHALIFOS = signs.map((s) => ({
  side: s < 0 ? 'north' : 'south',
  door: box(-62.5, -59.5, F, F + 7, ...reflected(s, 10, 10.3)),
  passage: box(-62.5, -59.5, F, F + 7, ...reflected(s, 10, 36)),
  room: box(-64, -57, F, F + 12, ...reflected(s, 36, 48)),
  source: 'Middos 4:7',
}))
/** `b` less the parts that lie in `holes`, as boxes. Faces only touching a hole are kept whole. */
export function carve(b: Bounds, holes: readonly Bounds[]): Bounds[] {
  const hole = holes.find((h) => (['x', 'y', 'z'] as const).every((k) => h[k][0] < b[k][1] - 1e-8 && h[k][1] > b[k][0] + 1e-8))
  if (!hole) return [b]
  const rest = holes.filter((h) => h !== hole)
  const out: Bounds[] = []
  let left: Bounds = b
  for (const k of ['y', 'x', 'z'] as const) {
    const [a0, a1] = left[k]
    const [h0, h1] = hole[k]
    if (h0 > a0) out.push({ ...left, [k]: [a0, h0] })
    if (h1 < a1) out.push({ ...left, [k]: [h1, a1] })
    left = { ...left, [k]: [Math.max(a0, h0), Math.min(a1, h1)] }
  }
  return out.flatMap((piece) => carve(piece, rest))
}
export const HEICHAL = {
  interior: box(-112, -72, F, F + 40, -10, 10),
  doorway: box(-72, -66, F, F + 20, -5, 5),
  doors: signs.flatMap((s) => [
    box(-71, -66, F, F + 20, ...reflected(s, 4.75, 5)),
    box(-72.25, -72, F, F + 20, ...reflected(s, 5, 10)),
  ]),
  /**
   * The same four doors as Rabbi Yehudah reads them: each folds in two like an Artzmita, and all of them lie within the
   * 6 amos of the wall (Middos 4:1; Beis HaBechirah 4:7 rules like the Tanna Kamma, whose doors are `doors`). On each jamb from
   * the east: half an amah of post, the outer door (two leaves of 2½, one on the other), the inner door, and half an amah of post.
   * All of it keeps to |z| = 4.75 to 5, so that the way between the doors stays 9.5 amos wide.
   */
  doorsArtzmita: signs.flatMap((s) => {
    const part = (kind: 'mezuzah' | 'leaf', door: 'outer' | 'inner', x0: number, x1: number, z0: number, z1: number) => ({
      ...box(x0, x1, F, F + 20, ...reflected(s, z0, z1)), kind, door, side: s,
    })
    return [
      part('mezuzah', 'outer', -66.5, -66, 4.75, 5),
      part('leaf', 'outer', -69, -66.5, 4.75, 4.875),
      part('leaf', 'outer', -69, -66.5, 4.875, 5),
      part('leaf', 'inner', -71.5, -69, 4.75, 4.875),
      part('leaf', 'inner', -71.5, -69, 4.875, 5),
      part('mezuzah', 'inner', -72, -71.5, 4.75, 5),
    ]
  }),
  doorFinish: 'gold over cedar • cheruvim and palms',
  windows: signs.flatMap((s) =>
    series(5, (i) => box(-110 + 8 * i, -107 + 8 * i, F + 28, F + 36, ...reflected(s, 10, 14))),
  ),
  source: 'Yechezkel 41:1–2,16–26 • Middos 4:1,6 • I Melachim 6:4',
} as const
export const PARTITION = {
  bounds: box(-114, -112, F, F + 40, -10, 10),
  opening: box(-114, -112, F, F + 20, -3, 3),
  // Film configuration only. Folded panels leave the central 4 amos open.
  paroches: signs.map((s) => box(-113.2, -112.8, F, F + 20, ...reflected(s, 2, 3))),
  colors: ['techeles', 'argaman', 'tolaasShani', 'linen'],
  source: 'Yechezkel 41:3 • Shemos 26:31–33',
} as const
/** The Foundation Stone stands three etzba'os above the floor: 3/24 of an amah (Yoma 53b). */
const shtiyahTop = F + 3 / 24
/**
 * Western shift (amos) for the Rambam reading of Even HaShtiyah (Hilchos Beis HaBechirah 4:1:
 * "in its western part", without a numeric distance). Centers the stone at x = -129 inside the
 * 20-amah Devir [-134, -114]. Reconstructed offset; never moves ERA_LAYOUT.sacredPoint or SCALE_PIVOT_AMOS.
 */
export const EVEN_HASHTIYAH_WEST_DX = -5 as const
/** How far the gold posts and the plinth before three walls of the Kodesh HaKodashim stand out from them. Reconstructed. */
const devirTrim = { post: 0.38, plinth: 0.34 } as const
/** A walker stops a centimetre before the posts. */
const devirStop = 10 - devirTrim.post - 0.02
export const KODESH_HAKODASHIM = {
  center: pt(-124, F, 0),
  interior: box(-134, -114, F, F + 20, -10, 10),
  trim: devirTrim,
  trimColliders: [
    box(-134, -124 - devirStop, F, F + 20, -10, 10),
    ...signs.map((s) => box(-134, -114, F, F + 20, ...reflected(s, devirStop, 10))),
  ],
  evenHashtiyah: box(-125.25, -122.75, F, shtiyahTop, -2, 2),
  source: 'Yechezkel 41:4 • I Melachim 6:20 • Yoma 5:2, 53b',
} as const
export const TAIM = series(3, (i) => {
  const y = F + i * 7
  const width = 4 + i
  return {
    story: i + 1,
    width,
    wall: 6 - i,
    rooms: [
      ...signs.flatMap((s) =>
        series(5, (j) => box(-138 + j * 14, -126 + j * 14, y, y + 6, ...reflected(s, 16 - i, 20))),
      ),
      box(-144, -144 + width, y, y + 6, -10, 10),
    ],
    sideWalls: signs.map((s) => box(-140 + i, -66, y, y + 7, ...reflected(s, 10, 16 - i))),
    backWall: box(-140 + i, -134, y, y + 7, -10, 10),
    source: 'Yechezkel 41:5–11 • Rashi 41:6 • I Melachim 6:6',
  }
})
/** Top of the House: a parapet of 3 amos and spikes of 1 amah above it (Middos 4:6). */
export const ROOF = { parapet: 3, spikes: 1, source: 'Middos 4:6' } as const
export const SANCTUARY = {
  bounds: box(-150, -50, F, F + 100, -50, 50),
  // Conservative full AABB floor collider kept for flythrough.ts FLOOR_COLLIDERS (which serves both Devir and Beis HaChalifos at |z| <= 48).
  // Built 3D masonry uses the exact T-shaped lion footprint below (`bodyPlinth` + `ulamPlinth`) so the 20-amah N/S Gizrah stays open at y = 0.
  plinth: box(-150, -50, 0, F, -50, 50),
  bodyPlinth: box(-150, -50, 0, F, -30, 30),
  ulamPlinth: signs.map((s) => box(-66, -50, 0, F, ...reflected(s, 30, 50))),
  munach: signs.map((s) => box(-150, -66, F, F + 0.1, ...reflected(s, 25, 30))),
  cellSkins: [
    box(-149, -144, F, F + 21, -25, 25),
    ...signs.map((s) => box(-144, -66, F, F + 21, ...reflected(s, 20, 25))),
  ],
  ulam: ULAM,
  heichal: HEICHAL,
  partition: PARTITION,
  devir: KODESH_HAKODASHIM,
  taim: TAIM,
} as const

// Hex values are design targets in sRGB. They are not historical measurements.
export const COLORS = {
  shish: '#A9BFB6',
  kachal: '#587D98',
  marmora: '#FAF5E9',
  gold: '#F4C458',
  silver: '#CED8DF',
  bronze: '#B87943',
  cedar: '#905234',
  olivewood: '#BD9157',
  acacia: '#985B37',
  limestone: '#E7DCC5',
  linen: '#FFF8E8',
  techeles: '#234CA4',
  argaman: '#783474',
  tolaasShani: '#B42238',
  water: '#86D9DD',
  ash: '#A4998B',
  coal: '#492C27',
  fire: '#FF9B28',
  bread: '#D49B54',
} as const
export type MaterialKey = keyof typeof COLORS
export const MARBLE_COURSES = {
  sequence: ['shish', 'kachal', 'marmora'],
  relief: 0.08,
  source: 'Sukkah 51b • Bava Basra 4a',
} as const
export interface Item {
  readonly position: Vec3
  /** Full dimensions along X,Y,Z in amos, measured up from position. */
  readonly size: Vec3
  readonly material: MaterialKey
  readonly source: string
}
const item = (position: Vec3, size: Vec3, material: MaterialKey, source: string): Item => ({
  position,
  size,
  material,
  source,
})
const t = (tefachim: number) => tefachim / 6
const arkSource = 'Shemos 25:10–22, 37:1–9 • Beis HaBechirah 3:12, 4:1'
export const ARON = {
  ...item(pt(-124, shtiyahTop, 0), pt(1.5, 1.5, 2.5), 'gold', arkSource),
  core: 'acacia',
  kapores: item(pt(-124, shtiyahTop + 1.5, 0), pt(1.5, t(1), 2.5), 'gold', 'Shemos 25:17 • Sukkah 5a'),
  cheruvim: signs.map((s) => item(pt(-124, shtiyahTop + 1.5 + t(1), s * 0.93), pt(0.8, t(10), 0.55), 'gold', 'Shemos 25:18–20 • Sukkah 5b • Bava Basra 99a')),
  // The poles reach east from behind the Aron until they press on the Paroches, clear of the Cheruvim and the jars. Yoma 54a.
  poles: signs.map((s) => item(pt(-119.75, shtiyahTop + 0.5, s * 1.32), pt(10.5, 0.1, 0.1), 'gold', 'Shemos 25:13–15 • Yoma 54a • Beis HaBechirah 4:1')),
  luchos: signs.map((s) => item(pt(-124.12, shtiyahTop + 0.12, s * 0.5), pt(1, 0.5, 1), 'limestone', 'Bava Basra 14a')),
  seferTorah: item(pt(-123.45, shtiyahTop + 0.12, 0), pt(0.3, 0.3, 1.15), 'linen', 'Devarim 31:26 • Bava Basra 14a'),
  // "And before it the jar of the manna and the staff of Aharon" (Beis HaBechirah 4:1): both on the floor east of the Aron. They lie
  // outside the two poles (|z| = 1.32), so that the way between the poles stays free for the Kohen Gadol and his fire-pan (Yoma 5:1).
  // The staff lies north to south.
  tzintzenesHaMan: item(pt(-121.6, F, 2), pt(0.6, 0.95, 0.6), 'gold', 'Shemos 16:33 • Yoma 52b • Beis HaBechirah 4:1'),
  matehAharon: item(pt(-121.6, F, -3.2), pt(0.1, 0.1, 3.4), 'olivewood', 'Bamidbar 17:25 • Yoma 52b • Beis HaBechirah 4:1'),
  solomonCheruvim: signs.map((s) => ({
    ...item(pt(-126, F, s * 5), pt(1.75, 10, 10), 'gold', 'I Melachim 6:23–28 • 8:6–7'),
    core: 'olivewood',
    wingLength: 5,
    wingTips: [pt(-124, F + 8, 0), pt(-124, F + 8, s * 10)],
  })),
} as const
const lampSource = 'Shemos 25:31–40, 37:17–24 • Menachos 28b–29a • Beis HaBechirah 3:1–12'
const lampPos = pt(-99, F, 6.5)
const lampPitch = 0.3
const onLamp = (height: number, offset = 0) => pt(lampPos[0], F + t(height), lampPos[2] + offset)
const branches = signs.flatMap((s) =>
  series(3, (i) => ({
    start: onLamp(8.5 + 2 * i),
    end: onLamp(18, s * (3 - i) * lampPitch),
  })),
)
const onBranches = (f: number) =>
  branches.map(({ start, end }) =>
    pt(start[0], start[1] + (end[1] - start[1]) * f, start[2] + (end[2] - start[2]) * f),
  )
/**
 * The stone with three steps before the Menorah, on which the Kohen stands to tend the lamps (Beis HaBechirah 3:11), from the top
 * step down. The top step is one amah deep and its middle is one amah east of the lamps, within reach of his hands. The stone is as
 * wide as the 2-amah (12-tefach) Menorah, preserving 2½ amos clear to the south wall (Yoma 33b, Menachos 99a). Its measures are
 * the choice of this model, as no source gives them.
 */
const lampStone = [[-98.5, -97.5], [-97.5, -97], [-97, -96.5]].map(([x0, x1], i) => box(x0!, x1!, F, F + (3 - i) * 0.3, 5.5, 7.5))
const [lampStep, toolStep] = [lampStone[0]!, lampStone[1]!]
const onToolStep = (z: number, dx = 0) => pt((toolStep.x[0] + toolStep.x[1]) / 2 + dx, toolStep.y[1], z)
export const MENORAH = {
  ...item(lampPos, pt(0.8, 3, 2), 'gold', lampSource),
  height: 3,
  heightTefachim: 18,
  lampScale: 0.72,
  wickOut: 0.13,
  wickY: 0.128,
  branches,
  lamps: series(7, (i) => onLamp(18, (i - 3) * lampPitch)),
  goblets: [...[5.2, 15.2, 15.8, 16.4].map((h) => onLamp(h)), ...[0.44, 0.56, 0.68].flatMap(onBranches)],
  knops: [...[5.5, 8.5, 10.5, 12.5, 17].map((h) => onLamp(h)), ...onBranches(0.8)],
  flowers: [...[2.75, 5.8, 17.65].map((h) => onLamp(h)), ...onBranches(0.92)],
  evenHamaalos: lampStone,
  // On the second step he sets down the vessel of oil, the tongs and the pans (Beis HaBechirah 3:11). From north to south:
  kuz: onToolStep(5.74),
  oilMeasure: onToolStep(6.13),
  teni: onToolStep(6.49),
  scoop: item(onToolStep(7.08, -0.11), pt(0.22, 0.09, 0.55), 'gold', 'Shemos 25:38 • Tamid 3:9 • Beis HaBechirah 3:11'),
  tongs: item(onToolStep(7.12, 0.12), pt(0.15, 0.08, 0.65), 'gold', 'Shemos 25:38 • Tamid 3:9 • Beis HaBechirah 3:11'),
} as const
const tableSource = 'Shemos 25:23–30 • Vayikra 24:5–9 • Menachos 11 • Beis HaBechirah 3:12–16'
/** The floor of the Heichal under the Shulchan, and the height of its top above it. */
const [shulchanFloor, shulchanHeight, shulchanZ] = [F, 1.5, -7]
const shulchanTop = shulchanFloor + shulchanHeight
/**
 * The stacks on the table. Each loaf takes 5 tefachim of its length of 12 and stands 7 fingers high (Temidin UMusafin 5:9). The outer
 * edges of the two stacks are flush with the ends of the table, and 2 tefachim stay free between them. The reeds between the
 * loaves are drawn 1/15 of an amah high.
 */
const loaf = pt(t(5), 7 / 24, 1)
const reed = 1 / 15
const coursePitch = loaf[1] + reed
/** From the middle of the table to the middle of each stack: 1 - 5/12 = 7/12 of an amah. */
const stackAt = 1 - loaf[0] / 2
export const SHULCHAN = {
  ...item(pt(-99, shulchanFloor, shulchanZ), pt(2, shulchanHeight, 1), 'gold', tableSource),
  core: 'acacia',
  stackOffset: stackAt,
  /** Height above the table top at which each of the five courses of reeds lies. */
  courses: series(5, (i) => loaf[1] + i * coursePitch),
  // The Senifim stand on the floor beside the long sides of the table and rise past its top to hold the stacks (Menachos 94b, 97a).
  senifim: signs.flatMap((i) =>
    signs.map((j) =>
      item(pt(-99 + i * stackAt, shulchanFloor, shulchanZ + j * 0.55), pt(0.08, shulchanHeight + 5 * coursePitch + loaf[1] + 0.03, 0.08), 'gold', 'Menachos 94b, 97a • Beis HaBechirah 3:13'),
    ),
  ),
  loaves: signs.flatMap((s) =>
    series(6, (i) => ({
      ...item(pt(-99 + s * stackAt, shulchanTop + i * coursePitch, shulchanZ), loaf, 'bread', tableSource + ' • Temidin UMusafin 5:9'),
      profile: 'U',
    })),
  ),
  kanim: signs.flatMap((s) =>
    series(5, (i) =>
      series(i === 4 ? 2 : 3, (j) =>
        item(
          pt(-99 + s * stackAt + (j - (i === 4 ? 0.5 : 1)) * 0.28, shulchanTop + loaf[1] + i * coursePitch, shulchanZ),
          pt(0.06, reed, 1),
          'gold',
          tableSource,
        ),
      ),
    ).flat(),
  ),
  // Two bowls of frankincense, beside the stacks (Beis HaBechirah 3:14, Temidin UMusafin 5:2): they stand on the table on flat bases, in
  // the 2 tefachim between the stacks. Menachos 11:5 also discusses the reading that puts them on top of the loaves.
  bazichim: signs.map((s) => item(pt(-99, shulchanTop, shulchanZ + s * 0.25), pt(0.18, 0.25, 0.18), 'gold', 'Vayikra 24:7 • Menachos 11:5 • Beis HaBechirah 3:14 • Temidin UMusafin 5:2, 5:9')),
} as const
export const MIZBEACH_HAZAHAV = {
  ...item(pt(-95, F, 0), pt(1, 2, 1), 'gold', 'Shemos 30:1–10 • Yoma 33b • Beis HaBechirah 3:17'),
  core: 'acacia',
  horns: signs.flatMap((i) => signs.map((j) => pt(-95 + i * 0.42, F + 2, j * 0.42))),
  hornSize: pt(0.16, 0.25, 0.16),
  zerZahav: { y: F + 2, height: 0.08 },
  coals: pt(-95, F + 2, 0),
  smoke: pt(-95, F + 2.15, 0),
} as const
const altarSource = 'Yechezkel 43:13–17 • Middos 3:1–3 • Beis HaBechirah 2:5–15'
const altarTop = 4 + t(53)
const rampGap = 0.04
// Exact 5-tefach altar setbacks (Beis HaBechirah 2:5–8, Peirush HaMishnah Middos 3:1, Zevachim 54a):
// Yesod 32 (192t) -> Sovev 30⅓ (182t, half 15⅙) -> Top 28⅔ (172t, half 14⅓) -> Fire area 24⅔ (148t, half 12⅓).
const altarYesodHalf = 16
const altarSovevHalf = 15 + t(1)
const altarTopHalf = 14 + t(2)
const altarKerenCenter = altarTopHalf - 0.5
const altarFireHalf = 12 + t(2)
const rampHeadZ = altarTopHalf + rampGap
const rampFootZ = rampHeadZ + 32
export const rampY = (z: number): number => 4 + ((rampFootZ - z) * t(53)) / 32
export const KEVESH = {
  length: 32,
  width: 16,
  foot: pt(0, 4, rampFootZ),
  head: pt(0, altarTop, rampHeadZ),
  gap: rampGap,
  material: 'limestone',
  source: altarSource,
  // Side profile (z,y). The ramp meets the pavement for 30⅓ amos, from z = 46⅓ to 16. From there it reaches 5/6 amah over the line of the
  // Yesod and 5/6 more over the Sovev, to its exact length of 32 (Beis HaBechirah 2:6–8, 2:13, Peirush HaMishnayos Middos 3:1, 3:3).
  profile: [
    [rampFootZ, 4],
    [rampHeadZ, altarTop],
    [altarSovevHalf + rampGap, 4 + t(35)],
    [altarSovevHalf + rampGap, 4 + t(5)],
    [altarYesodHalf + rampGap, 4 + t(5)],
    [altarYesodHalf + rampGap, 4],
  ],
  sideRamps: [
    // Two 1-amah-wide auxiliary masonry ramps (Zevachim 62b; Rambam Beis HaBechirah 2:14):
    // west ramp branches near Yesod level to the SW Yesod; east ramp branches higher to the SE Sovev.
    { to: 'yesod', foot: pt(-8.5, rampY(43.2 + t(2)), 43.2 + t(2)), head: pt(-15.5, 4 + t(5), altarYesodHalf + rampGap), width: 1 },
    { to: 'sovev', foot: pt(8.5, rampY(30), 30), head: pt(12.5, 4 + t(35), altarSovevHalf + rampGap), width: 1 },
  ],
  tables: [
    item(pt(-18, 4, 24), pt(2, 1.5, 1), 'marmora', altarSource),
    item(pt(-18, 4, 28), pt(2, 1.5, 1), 'silver', altarSource),
  ],
} as const
export const MIZBEACH_HAOLAH = {
  position: pt(0, 4, 0),
  material: 'limestone',
  source: altarSource,
  // Exact 5-tefach setbacks (Beis HaBechirah 2:5–8; Middos 3:1 rounds 30⅓ and 28⅔ to 30 and 28).
  widths: [32, 30 + t(2), 28 + t(4)],
  rambamWidths: [32, 30 + t(2), 28 + t(4)],
  topY: altarTop,
  // Yesod runs full along North and West, eating 1 full amah along the East wall and 1 full amah along the South wall (Middos 3:1; Zevachim 54a; BHB 2:10).
  // The SW return remains last because `sacredVessels.ts` cuts the twin Shitin drains into `yesod[yesod.length - 1]`.
  yesod: [
    box(-altarYesodHalf, altarYesodHalf, 4, 4 + t(5), -altarYesodHalf, -altarSovevHalf),
    box(altarSovevHalf, altarYesodHalf, 4, 4 + t(5), -altarSovevHalf, -altarSovevHalf + 1),
    box(-altarYesodHalf, altarSovevHalf, 4, 4 + t(5), -altarSovevHalf, altarSovevHalf),
    box(-altarYesodHalf, -altarSovevHalf + 1, 4, 4 + t(5), altarSovevHalf, altarYesodHalf),
  ],
  sovev: box(-altarSovevHalf, altarSovevHalf, 4 + t(5), 4 + t(35), -altarSovevHalf, altarSovevHalf),
  top: box(-altarTopHalf, altarTopHalf, 4 + t(35), altarTop, -altarTopHalf, altarTopHalf),
  karnos: signs.flatMap((i) =>
    signs.map((j) => ({
      ...item(pt(i * altarKerenCenter, altarTop, j * altarKerenCenter), pt(1, t(5), 1), 'limestone', altarSource),
      hollow: true,
    })),
  ),
  chutHasikra: { y: 4 + t(29), height: 0.1, material: 'tolaasShani' },
  // Within the horns, one amah all round for the walk of the Kohanim; the 24⅔ × 24⅔ inside it is the place of the fires (BHB 2:7, Middos 3:1).
  makomHamaarachah: { x: [-altarFireHalf, altarFireHalf] as Span, z: [-altarFireHalf, altarFireHalf] as Span, walkway: 1, source: 'Middos 3:1 • Beis HaBechirah 2:7' },
  maarachos: [
    { position: pt(7, altarTop, 0), radius: 4 },
    { position: pt(-8, altarTop, 8), radius: 2 },
    { position: pt(-7, altarTop, -7), radius: 1.6 },
  ],
  smoke: { origin: pt(7, altarTop + 2, 0), direction: pt(0, 1, 0), source: 'Avos 5:5 • Yoma 21b' },
  tapuach: item(pt(0, altarTop, 0), pt(5, 1.8, 5), 'ash', 'Tamid 2:2'),
  // Seated inside the 5/6-amah SW Yesod ledge (z ∈ [15⅙, 16]).
  shitin: [pt(-15.5, 4 + t(5), 15.38), pt(-15.5, 4 + t(5), 15.78)],
  kevesh: KEVESH,
} as const
export const KIYOR = {
  // Between the Ulam and the altar, drawn south (Middos 3:6, Zevachim 58b–59a). It stands clear of the Ulam steps
  // (x = -31 to -50, |z| ≤ 12) and of the altar (x ≥ -16), south of both, beside the south-west corner of the altar.
  ...item(pt(-24, 5, 16), pt(4, 2, 4), 'bronze', 'Shemos 30:18–21 • Yoma 3:10, 37a • Middos 3:6'),
  kano: item(pt(-24, 4, 16), pt(3, 1, 3), 'bronze', 'Shemos 38:8'),
  // Outlets sit 1.25 amos above the court, with the fittings on the lower bowl.
  spigots: series(12, (i) =>
    pt(-24 + 2.08 * Math.cos((i * Math.PI) / 6), LEVELS.inner + 1.25, 16 + 2.08 * Math.sin((i * Math.PI) / 6)),
  ),
  muchni: item(pt(-27, 4, 16), pt(0.5, 3.5, 3.5), 'bronze', 'Yoma 37a • Tamid 1:4 • Beis HaBechirah 3:18'),
} as const
const serviceSource = 'Middos 3:5 • Tamid 3:5 • Shekalim 6:4'
/** The line of the Nanasin and the tables, and the middle of each of their four bays. */
const SLAUGHTER_ROW = -34
const slaughterBay = (j: number): number => -12.6 + 8.4 * j
export const BEIS_HAMITBACHAYIM = {
  rings: series(24, (i) =>
    item(pt(-12.5 + 5 * (i % 6), 4, -19 - 3 * Math.floor(i / 6)), pt(1, 0.15, 1), 'bronze', serviceSource),
  ),
  // One row north of the rings: four bays, each a pair of marble tables between two Nanasin (Middos 3:5: "marble tables between
  // the Nanasin"). Half an amah stays open between a table and the base of its Nanas, and about 1½ amos between one bay and the next.
  tables: series(8, (i) => item(pt(slaughterBay(i >> 1) + (i % 2 ? 1.1 : -1.1), 4, SLAUGHTER_ROW), pt(2, 1.5, 1.5), 'marmora', serviceSource)),
  nanasim: series(8, (i) => {
    const x = slaughterBay(i >> 1) + (i % 2 ? 3 : -3)
    return {
      ...item(pt(x, 4, SLAUGHTER_ROW), pt(0.7, 4, 0.7), 'limestone', serviceSource),
      cap: 'cedar',
      // On the south face, towards the rings and the altar.
      hooks: [5.5, 6.5, 7.5].map((y) => pt(x, y, SLAUGHTER_ROW + 0.4)),
    }
  }),
  source: serviceSource,
} as const
export const NORTH_GATE_SERVICE = {
  // Yechezkel 40:38: wash chamber beside the North Inner Gate Ulam/Eilim, opening west (-X) toward the gate entrance.
  washRoom: box(15.5, 27, 0, 15, -108, -96),
  // Yechezkel 40:39–42: 4 tables inside the North Gate Ulam (2 per side, y = 4) and 4 outside on the entrance shoulders (2 per side, y = 0).
  tables: [
    ...signs.flatMap((s) =>
      [-96, -90].map((z) => item(pt(s * 3.8, 4, z), pt(1.5, 1, 1.5), 'limestone', 'Yechezkel 40:39, 41–42')),
    ),
    ...signs.flatMap((s) =>
      [-102.5, -105.5].map((z) => item(pt(s * 8.5, 0, z), pt(1.5, 1, 1.5), 'limestone', 'Yechezkel 40:40–42')),
    ),
  ],
  // Yechezkel 40:43: hooks mounted along the solid piers of the North Inner Gate (4 in the Ulam above the interior tables).
  hooks: signs.flatMap((s) => [-96, -89, -75.5, -64.5].map((z) => pt(s * 4.9, 7, z))),
  hookLength: t(1),
} as const
export const ULAM_TABLES = [
  item(pt(-63, F, -7), pt(2, 1.5, 1), 'marmora', 'Menachos 11:7 • Shekalim 6:4 • Beis HaBechirah 3:16'),
  item(pt(-61, F, 7), pt(2, 1.5, 1), 'gold', 'Menachos 11:7 • Shekalim 6:4 • Beis HaBechirah 3:16'),
]
export const GOLDEN_VINE = item(pt(-65.6, F + 20.25, 0), pt(0.8, 3, 13), 'gold', 'Middos 3:8')
export const DUCHAN = {
  wings: signs.map((s) => box(32, 38, 4, 5.5, ...reflected(s, 6, 20))),
  steps: signs.flatMap((s) => series(3, (i) => box(38 + i, 39 + i, 4, 5.5 - i * 0.5, ...reflected(s, 6, 20)))),
  source: 'Middos 2:6 • Arachin 2:6 • Klei HaMikdash 3',
} as const
export const INSTRUMENTS = {
  kinoros: series(6, (i) =>
    item(pt(34, 6.3, (i < 3 ? -1 : 1) * (8 + 3 * (i % 3))), pt(0.5, 1.8, 1.1), 'cedar', DUCHAN.source),
  ),
  nevalim: signs.map((s) => item(pt(34, 6.3, s * 17), pt(0.65, 2.2, 1.3), 'cedar', DUCHAN.source)),
  chatzotzros: signs.map((s) =>
    item(pt(30, 6.65, s * 10), pt(2, 0.35, 0.35), 'silver', 'Bamidbar 10:2–10 • Tamid 7:3'),
  ),
  mizrakim: signs.map((s) =>
    item(pt(-18 + s * 0.5, 5.5, 28), pt(0.75, 0.4, 0.75), 'silver', 'Shemos 27:3 • Pesachim 5:5'),
  ),
  magrefah: item(pt(-24, 4, -10), pt(2, 0.6, 1), 'bronze', 'Tamid 5:6'),
} as const
export const KEILIM = {
  aron: ARON,
  menorah: MENORAH,
  shulchan: SHULCHAN,
  mizbeachHazahav: MIZBEACH_HAZAHAV,
  mizbeachHaolah: MIZBEACH_HAOLAH,
  kiyor: KIYOR,
  beisHamitbachayim: BEIS_HAMITBACHAYIM,
  northGate: NORTH_GATE_SERVICE,
  ulamTables: ULAM_TABLES,
  goldenVine: GOLDEN_VINE,
  duchan: DUCHAN,
  ...INSTRUMENTS,
} as const

// Cut a narrow channel in pavement and stair solids. Culvert goes UNDER the ramp.
export const WATER_PATH: readonly Vec3[] = [
  pt(-69, F - 0.1, 3),
  pt(-56, F - 0.15, 3),
  pt(-50, F - 0.2, 3),
  pt(-31, 3.98, 3),
  pt(-30, 3.97, 12),
  // Round the south-west of the Kiyor, its Muchni (-27, 16) and the washing place at (-24, 19.1), then on to the culvert under the Kevesh.
  pt(-28.5, 3.96, 19),
  pt(-25.5, 3.955, 22),
  pt(-19, 3.95, 22.5),
  pt(-12, 3.9, 20.5),
  pt(-9, 3.8, 20),
  pt(9, 3.8, 20),
  pt(18, 3.8, 20),
  pt(25, 3.8, 4),
  pt(50, 3.8, 3),
  pt(100, 3.8, 3),
  pt(108, -0.1, 3),
  pt(200, -0.1, 3),
  pt(250, -0.1, 3),
  pt(257, -3.6, 3),
  pt(265.5, -3.6, 10.2),
  pt(295, -10, 10.6),
  pt(350, -30, 13),
  pt(425, -52, 26),
]
/** Top of the Ulam stair at (x, z) in amos, or null where no tread stands (max over `ULAM.stairs` boxes holding the point). */
export function ulamTopAt(x: number, z: number): number | null {
  let top: number | null = null
  for (const { x: [x0, x1], y: [, y1], z: [z0, z1] } of ULAM.stairs) {
    if (x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && z >= z0 && z <= z1 && (top === null || y1 > top)) top = y1
  }
  return top
}

/**
 * Distance in amos from (x, y, z) to the nearest point of the stream `WATER_PATH` (closest point on each segment, 3D).
 * Footsteps and spatial audio use this, so that water is only heard where the water runs.
 */
export function distanceToWaterPath(x: number, y: number, z: number): number {
  let best = Infinity
  for (let i = 1; i < WATER_PATH.length; i++) {
    const [ax, ay, az] = WATER_PATH[i - 1]!
    const [bx, by, bz] = WATER_PATH[i]!
    const dx = bx - ax, dy = by - ay, dz = bz - az
    const len = dx * dx + dy * dy + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len))
    const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t), z - (az + dz * t))
    if (d < best) best = d
  }
  return best
}
export const SPRING = { points: WATER_PATH, width: 0.6, bedDepth: 0.3, source: 'Yechezkel 47:1–12' } as const

export type Garment = 'kohen_gadol' | 'kohen_hedyot' | 'levi'
export type Activity =
  | 'incense_offering'
  | 'menorah_tending'
  | 'shulchan_service'
  | 'altar_fire'
  | 'ascending_ramp'
  | 'kiyor_washing'
  | 'trumpet_blowing'
  | 'gate_guard'
  | 'carrying_mizrak'
  | 'levite_harp'
  | 'birchas_kohanim'
export interface Station {
  readonly id: string
  readonly position: Vec3
  /** Three.js rotation.y, radians, local forward +Z. */
  readonly facing: number
  readonly garment: Garment
  readonly activity: Activity
}
const west = -Math.PI / 2,
  east = Math.PI / 2,
  north = Math.PI,
  south = 0
function station(
  id: string,
  position: Vec3,
  facing: number,
  activity: Activity,
  garment: Garment = 'kohen_hedyot',
): Station {
  return { id, position, facing, activity, garment }
}
export const KOHANIM_STATIONS: readonly Station[] = [
  station('gadol', pt(-93.5, F, 0), west, 'incense_offering', 'kohen_gadol'),
  // On the top step of the stone, as he tends the lamps (Beis HaBechirah 3:11).
  station('lights', pt((lampStep.x[0] + lampStep.x[1]) / 2, lampStep.y[1], lampPos[2]), west, 'menorah_tending'),
  station('bread', pt(-99, F, -5.3), north, 'shulchan_service'),
  // North of the Kiyor (mirroring bayis_sheni) to clear the SW zerikah lane and rc_musaf trumpeter sightline.
  station('wash-east', pt(-24, 4, 12.9), south, 'kiyor_washing'),
  station('wash-south', pt(-24, 4, 19.1), north, 'kiyor_washing'),
  station('wood', pt(7, altarTop, 5.5), north, 'altar_fire'),
  station('embers', pt(-5, altarTop, 8), west, 'altar_fire'),
  station('watch-fire', pt(-7, altarTop, -10), south, 'altar_fire'),
  ...series(4, (i) =>
    // They go up on the east side and come down on the west, so those on the east face north and those on the west face south. Zevachim 62b.
    station('ramp-' + i, pt(i % 2 ? 3 : -3, rampY(19 + i * 7), 19 + i * 7), i % 2 ? north : south, 'ascending_ramp'),
  ),
  ...signs.flatMap((s) => [
    station('silver-' + s, pt(31.5, 4, s * 10), west, 'trumpet_blowing'),
    // On the top landing of the Ulam steps (Tamid 7:2), clear of the front of the House.
    station('blessing-' + s, pt((ULAM.stairs[11]!.x[0] + ULAM.stairs[11]!.x[1]) / 2, ULAM.stairs[11]!.y[1], s * 6), east, 'birchas_kohanim'),
    station('entry-' + s, pt(48, 4, s * 7), east, 'gate_guard'),
    station('usher-' + s, pt(56 * s, 0, -124), south, 'gate_guard', 'levi'),
    station('service-' + s, pt(8.4 * s, 4, -31.4), south, 'carrying_mizrak'),
    station('north-' + s, pt(2 * s, 4, -87), south, 'carrying_mizrak'),
    station('court-' + s, pt(21, 4, s * 10), west, 'carrying_mizrak'),
    station('vessels-' + s, pt(-20, 4, 26 + 2 * s), east, 'carrying_mizrak'),
    ...series(4, (i) =>
      station('music-' + s + '-' + i, pt(35, 5.5, s * (8 + i * 3)), west, 'levite_harp', 'levi'),
    ),
  ]),
]
export const GARMENTS = {
  kohen_hedyot: ['ketones', 'michnasayim', 'migbaas', 'avnet'],
  kohen_gadol: ['ketones', 'michnasayim', 'mitznefes', 'avnet', 'meil', 'ephod', 'choshen', 'tzitz'],
  levi: ['tunic', 'sash'],
} as const

export interface PointOfInterest {
  readonly id: string
  readonly title: string
  readonly hebrew: string
  readonly position: Vec3
  readonly caption: string
  readonly source: string
}
const poi = (
  id: string,
  title: string,
  hebrew: string,
  position: Vec3,
  caption: string,
  source: string,
): PointOfInterest => ({ id, title, hebrew, position, caption, source })
export const POI_LIST: readonly PointOfInterest[] = [
  poi(
    'mount',
    'The Temple Mount',
    'הר הבית',
    pt(220, 30, 45),
    'A square of five hundred amos on each side spans 240 metres.',
    HAR_HABAYIS.source,
  ),
  poi(
    'outer',
    'The Eastern Gate',
    'שער הקדים',
    pt(250, 15, 0),
    'Seven steps lead to the pavement. The open view is a cinematic cutaway.',
    'Yechezkel 40:6–16,22 • 44:1–3',
  ),
  poi(
    'court',
    'The Outer Court',
    'החצר החיצונה',
    pt(174, 7, 0),
    'Thirty chambers line the pavement. The four corner courts contain hearths.',
    'Yechezkel 40:17–19 • 46:21–24',
  ),
  poi(
    'inner',
    'The Inner Court',
    'העזרה',
    pt(48, 12, 0),
    'Eight more steps rise to the square court in front of the House.',
    AZARAH.source,
  ),
  poi(
    'altar',
    'The altar of offerings',
    'מזבח העולה',
    pt(0, altarTop + 2, 0),
    'Three fires burn above the scarlet line. The main column of smoke rises straight up.',
    altarSource + ' • Avos 5:5',
  ),
  poi(
    'ramp',
    'The southern ramp',
    'הכבש',
    pt(0, rampY(30), 30),
    'The ramp rises northward to the hearth without steps.',
    KEVESH.source,
  ),
  poi(
    'basin',
    'The copper basin',
    'הכיור',
    pt(-24, 6, 16),
    'Twelve spouts serve the priests between the porch and the altar.',
    KIYOR.source,
  ),
  poi(
    'rings',
    'The northern service area',
    'בית המטבחיים',
    pt(0, 5, -29),
    'Twenty-four rings, eight tables and eight posts stand north of the altar.',
    serviceSource,
  ),
  poi(
    'ulam',
    'The entrance hall',
    'האולם',
    pt(-52, 21, 0),
    'Two bronze columns flank the approach to the doors of the sanctuary.',
    ULAM.source + ' • I Melachim 7:21',
  ),
  poi(
    'heichal',
    'The Holy Place',
    'ההיכל',
    pt(-78, F + 8, 0),
    'Carved palms and cherubim ornament the doors. High windows light the room.',
    HEICHAL.source,
  ),
  poi(
    'menorah',
    'The golden lampstand',
    'המנורה',
    pt(-99, F + 2, 6.5),
    'Six straight branches rise from a central shaft. The seven lights run north to south.',
    lampSource,
  ),
  poi(
    'table',
    'The table of showbread',
    'שולחן לחם הפנים',
    pt(-99, F + 2, -7),
    'Two stacks of six loaves rest on the northern table.',
    tableSource,
  ),
  poi(
    'incense',
    'The incense altar',
    'מזבח הקטורת',
    pt(-95, F + 2.5, 0),
    'The golden altar stands east of the lampstand and table.',
    MIZBEACH_HAZAHAV.source,
  ),
  poi(
    'curtain',
    'The curtain',
    'הפרוכת',
    pt(-113, F + 6, 0),
    'Four colours mark the threshold. The parted cloth is a viewing convention.',
    PARTITION.source,
  ),
  poi(
    'ark',
    'The Holy of Holies',
    'קודש הקודשים',
    pt(-124, F + 3, 0),
    'The Ark rests on the Foundation Stone in this reconstruction of the innermost room.',
    arkSource + ' • Yoma 5:2',
  ),
  poi(
    'water',
    'Water from the threshold',
    'מים מן המפתן',
    pt(30, 4, 4),
    'Water passes south of the altar and flows east toward the valley.',
    SPRING.source,
  ),
  poi(
    'west',
    'The western building',
    'הבניין המערבי',
    pt(-210, 37, 0),
    'A clear yard separates the House from the western building.',
    BINYAN_ACHORAI.source,
  ),
  poi(
    'chambers',
    'Sacred chambers',
    'לשכות הקודש',
    pt(-100, 25, -65),
    'Three levels of chambers flank the House. Priests eat sacred portions here.',
    LISHKOS_HAKODESH[0]!.source,
  ),
]
export interface CameraKey {
  readonly time: number
  readonly position: Vec3
  readonly lookAt: Vec3
}
const key = (time: number, x: number, y: number, z: number, tx: number, ty: number, tz: number): CameraKey => ({
  time,
  position: pt(x, y, z),
  lookAt: pt(tx, ty, tz),
})
export const FLYTHROUGH_SECONDS = 90
export const CAMERA_KEYS: readonly CameraKey[] = [
  key(0, 860, 255, 125, -47, 58, 0),
  key(4, 560, 187, -60, -45, 41, 0),
  key(8, 355, 82, -31, 80, 15, 0),
  key(11, 278, 18, 0, 190, 9, 0),
  key(12.5, 248, 10, 0, 180, 9, 0),
  key(15, 197, 9, 0, 90, 11, 0),
  key(18, 132, 12, 1, 66, 13, 0),
  key(20, 96, 13, 0, 35, 11, 0),
  // Rise south-east of the altar and circle it, over the Kevesh, to the steps of the Ulam.
  key(22.6, 47, 15, 1, 4, 14, 2),
  key(25, 41, 22, 22, 0, 11, 6),
  key(27, 20, 31, 41, -1, 9, 8),
  key(28.6, -10, 33, 47.5, -5, 6.5, 9),
  key(30, -33, 30, 43, -11, 5, 9),
  key(31.4, -43, 25, 33, -17, 5, 7),
  // Down to the Kiyor, then over the rings and tables to the north.
  key(33.4, -38, 12.5, 26, -24, 6.2, 16),
  key(35.2, -39.5, 13.5, 2, -17, 5.5, -13),
  key(36.6, -38, 14.5, -6, -15, 6, -31),
  key(37.8, -37.5, 14.2, -8.5, -38, 10.5, -31),
  key(39.1, -38.2, 13.2, -6.5, -48.6, 14.5, -16),
  key(40.1, -40, 12, -3.4, -49.3, 16.5, -4),
  key(41, -42, 11, 0, -62, 17, 0),
  key(43, -54, 14, 0, -72.8, 14, 0),
  key(45, -65, 14, 0, -87, 13, 0),
  key(47, -76, 14, -0.5, -95, 12.5, 0),
  key(50, -90, 13, 3, -96.5, 12.5, 2.2),
  // One sweep through the Heichal: south to the Menorah, east to the Kohen Gadol, who faces west
  // with the doors and the altar fire behind him, north to the Shulchan, and west to the curtains.
  key(51, -93.9, 13.1, 4.1, -97.2, 12.6, 5.4),
  key(52.1, -98.7, 13.3, 0.7, -98.5, 13.1, 6.5),
  key(54.2, -100, 13.3, 0.6, -98.6, 13.1, 6.5),
  key(55.9, -100.8, 13.4, 2.9, -95.9, 12.3, 4),
  key(57.3, -100.4, 13.4, 2.7, -94.2, 12.4, -0.2),
  key(59.2, -98.9, 13.2, 2.3, -93.7, 12.85, 0.1),
  key(60.3, -98.2, 13.15, 1.9, -93.6, 12.95, 0.05),
  key(61.1, -99.8, 13.3, 0.2, -95.8, 12.8, -4.6),
  key(61.9, -102.1, 13.5, -1.9, -98.9, 12.4, -6.5),
  key(62.5, -102.9, 13.6, -1.8, -100.9, 12.6, -6.6),
  key(63.3, -104.2, 13.8, -1.2, -105.75, 13.2, -6.5),
  key(64, -106.2, 13.95, -0.4, -109.5, 13.5, -2.7),
  key(64.8, -107.2, 14.2, 0, -121, 14.2, 0),
  key(66, -108.5, 14.3, 0, -125, 14.6, 0),
  key(67.5, -118.8, 13.3, 0, -124, 12.6, 0),
  key(68.4, -119.3, 13.8, 0.3, -122.3, 13.7, 3.6),
  key(69.2, -118.9, 14.3, 0.5, -118.5, 14.3, 5),
  key(70.1, -117.6, 14.8, 0.4, -115.5, 14.6, 2.2),
  key(70.9, -115, 15.2, 0.2, -109, 14.5, 0.7),
  key(71.5, -107.5, 16, 0, -89, 14, 1),
  key(72.5, -94, 16, 2, -72.5, 14, 1),
  key(74, -70, 15, 1, -46, 12, 3),
  key(75, -52, 13, 1, -31, 8, 12),
  key(76.5, -24, 12, 19, 0, 14, 25),
  key(78, 0, 19, 24, 25, 7, 5),
  key(79.5, 34, 12, 4, 81, 6, 3),
  key(81.5, 104, 10, 2, 154, 3, 3),
  key(83.5, 210, 10, 2, 274, 1, 4),
  key(84.5, 266, 12, 2, 323, -9, 7),
  key(85.5, 343, 44, 18, 395, 13, 83),
  key(87, 418, 139, 194, 42, 30, 20),
  key(88.5, 183, 240, 468, -49, 34, 0),
  key(90, -157, 280, 547, -48, 38, 0),
]
export interface FlythroughChapter extends PointOfInterest {
  readonly start: number
  readonly end: number
  readonly duration: number
  readonly lookAt: Vec3
  readonly keyframes: readonly CameraKey[]
}
const chapterStarts = [
  ['mount', 0],
  ['outer', 8],
  ['court', 15],
  ['inner', 18],
  ['altar', 23],
  ['basin', 32],
  ['rings', 34.7],
  ['ulam', 39],
  ['heichal', 45],
  ['menorah', 50.8],
  ['incense', 55.7],
  ['table', 60.8],
  ['ark', 63.4],
  ['doors', 70.2],
  ['water', 73.4],
  ['skyline', 85.5],
] as const
const chapterLabels: Record<string, readonly [string, string, string, string]> = {
  mount: [
    'Dawn over the Mount of Olives',
    'שחר מעל הר הזיתים',
    'Across the Kidron Valley, morning light reaches the five-hundred-amah square.',
    'Yechezkel 43:1–5 • Middos 2:1',
  ],
  altar: [
    'Fire and ascent',
    'אש וכבש',
    'Priests ascend from the south as smoke rises above the altar.',
    'Middos 3:1–3 • Tamid 2 • Avos 5:5',
  ],
  basin: [
    'Water and service',
    'כיור ועבודה',
    'Priests wash hands and feet at the basin before they approach the altar.',
    'Middos 3:5–6 • Yoma 37a',
  ],
  incense: [
    'Incense in the Holy Place',
    'קטורת בהיכל',
    'The High Priest in eight garments tends the incense before the curtain.',
    'Shemos 30:1–10 • Klei HaMikdash 8',
  ],
  ark: [
    'Beyond the curtain',
    'לפנים מן הפרוכת',
    'An imagined view into the twenty-amah cube reveals the Ark beneath outstretched wings.',
    'Yechezkel 41:3–4 • I Melachim 6:20–28',
  ],
  doors: [
    'Through the doors',
    'דלתות ההיכל',
    'The four leaves are five amos each. Two lie open in the six-amah thickness of the wall and two against the wall inside. Rabbi Yehudah reads that each door folded in two, like an Artzmita.',
    'Yechezkel 41:23–25 • Middos 4:1 • Beis HaBechirah 4:7',
  ],
  skyline: [
    'The House at twilight',
    'הבית בין הערביים',
    'The whole precinct comes into view as the light fades over Jerusalem.',
    'Yechezkel 43:10–12 • 48:35',
  ],
}
export const FLYTHROUGH_CHAPTERS: readonly FlythroughChapter[] = chapterStarts.map(([id, start], i) => {
  const end = chapterStarts[i + 1]?.[1] ?? FLYTHROUGH_SECONDS
  const keyframes = CAMERA_KEYS.filter((k) => k.time >= start && k.time <= end)
  const p = POI_LIST.find((o) => o.id === id)
  const [title, hebrew, caption, source] = chapterLabels[id] ?? [p!.title, p!.hebrew, p!.caption, p!.source]
  return {
    id,
    start,
    end,
    duration: end - start,
    title,
    hebrew,
    caption,
    source,
    position: keyframes[0]!.position,
    lookAt: keyframes[0]!.lookAt,
    keyframes,
  }
})

/** Monotone cubic Hermite per component. Global keys give C1 joins even at chapter boundaries.
 * Time in seconds. Convert result once with meters() if your Three scene uses metres. */
export function sampleFlythrough(seconds: number): CameraKey {
  const time = Math.max(0, Math.min(seconds, FLYTHROUGH_SECONDS))
  const keys = CAMERA_KEYS
  const i = Math.max(0, keys.findIndex((k) => k.time >= time) - 1)
  const a = keys[i]!,
    b = keys[i + 1]!,
    dt = b.time - a.time,
    u = (time - a.time) / dt
  function interpolate(field: 'position' | 'lookAt'): Vec3 {
    function component(axis: 0 | 1 | 2) {
      const slope = (j: number) =>
        (keys[j + 1]![field][axis] - keys[j]![field][axis]) / (keys[j + 1]!.time - keys[j]!.time)
      function tangent(j: number) {
        if (j === 0 || j === keys.length - 1) return slope(j === 0 ? 0 : j - 1)
        const l = slope(j - 1),
          r = slope(j)
        return l * r <= 0 ? 0 : (2 * l * r) / (l + r)
      }
      return (
        a[field][axis] +
        u * u * (3 - 2 * u) * (b[field][axis] - a[field][axis]) +
        dt * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1))
      )
    }
    return pt(component(0), component(1), component(2))
  }
  return { time, position: interpolate('position'), lookAt: interpolate('lookAt') }
}

// Conservative solids for route testing. Rooms away from the route can be tested as whole blocks.
const portal = (opening: Bounds, halfWidth: number, top: number): Bounds[] => [
  ...signs.map((s) => box(...opening.x, opening.y[0], opening.y[1], ...reflected(s, opening.z[1], halfWidth))),
  box(...opening.x, opening.y[1], top, -halfWidth, halfWidth),
]
/**
 * The three amos of wall on each side of the opening of the Ulam (Yechezkel 40:48, "the breadth of the gate"). They narrow
 * its twenty amos to fourteen (Rashi, Radak), the default. For Rambam (Beis HaBechirah 4:8) they are not there.
 */
export const ULAM_PORTAL_CHEEKS: readonly Bounds[] = signs.map((s) =>
  box(...ULAM.opening.x, ...ULAM.opening.y, ...reflected(s, ULAM.opening.z[1], ULAM.interior.z[1])))
const itemBounds = ({ position: [x, y, z], size: [w, h, d] }: Item) =>
  box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2)
export const WALL_COLLIDERS: readonly Bounds[] = [
  ...GATE_FOUNDATIONS,
  ...OUTER_FOUNDATIONS,
  ...OUTER_WALLS,
  ...INNER_WALLS,
  ...OUTER_CHAMBERS,
  ...CORNER_KITCHENS,
  ...KOHANIM_CHAMBERS,
  ...GATES.flatMap((g) => [g.roof, ...g.cheeks, ...g.steps, ...(g.plinth ? [g.plinth] : [])]),
  ...LISHKOS_HAKODESH.flatMap((l) => [l.plot, l.kitchen]),
  NORTH_GATE_SERVICE.washRoom,
  AZARAH.floor,
  SANCTUARY.plinth,
  BINYAN_ACHORAI.bounds,
  BINYAN_ACHORAI.plinth,
  ...ULAM.stairs,
  ...portal({ ...ULAM.opening, z: ULAM.interior.z }, 50, F + 100),
  ...ULAM_PORTAL_CHEEKS,
  ...portal(HEICHAL.doorway, 10, F + 100),
  ...portal(PARTITION.opening, 10, F + 100),
  ...HEICHAL.doors,
  ...PARTITION.paroches,
  ...ULAM.pillars.map(({ position: [x, y, z] }) => box(x - 2.2, x + 2.2, y, y + 23, z - 2.2, z + 2.2)),
  ...signs.flatMap((s) =>
    carve(box(-150, -55, F, F + 100, ...reflected(s, 10, 50)), BEIS_HACHALIFOS.flatMap((c) => [c.passage, c.room])),
  ),
  box(-150, -134, F, F + 100, -10, 10),
  box(-134, -114, F + 20, F + 100, -10, 10),
  box(-112, -55, F + 40, F + 100, -10, 10),
]
// A conservative bounding prism for each narrow branch. Keep the west tables beyond it.
const branchesOfRamp = KEVESH.sideRamps.map(({ foot, head, width }) =>
  box(
    Math.min(foot[0], head[0]) - width / 2,
    Math.max(foot[0], head[0]) + width / 2,
    4,
    Math.max(foot[1], head[1]),
    head[2],
    foot[2],
  ),
)
const rampEnvelope = box(-8, 8, 4, altarTop, rampHeadZ, rampFootZ)
const equipment: Bounds[] = [
  ...MIZBEACH_HAOLAH.yesod,
  MIZBEACH_HAOLAH.sovev,
  MIZBEACH_HAOLAH.top,
  ...DUCHAN.steps,
  ...DUCHAN.wings,
  ...MENORAH.evenHamaalos,
  KODESH_HAKODASHIM.evenHashtiyah,
  ...[
    ...MIZBEACH_HAOLAH.karnos,
    MIZBEACH_HAOLAH.tapuach,
    ...KEVESH.tables,
    ...BEIS_HAMITBACHAYIM.tables,
    ...BEIS_HAMITBACHAYIM.nanasim,
    ...BEIS_HAMITBACHAYIM.rings,
    ...NORTH_GATE_SERVICE.tables,
    KIYOR,
    KIYOR.kano,
    KIYOR.muchni,
    GOLDEN_VINE,
    ...ULAM_TABLES,
    MENORAH,
    SHULCHAN,
    ...SHULCHAN.senifim,
    ...SHULCHAN.loaves,
    MIZBEACH_HAZAHAV,
    ARON,
    ARON.kapores,
    ...ARON.solomonCheruvim,
    ...ARON.cheruvim,
    ARON.matehAharon,
    ARON.tzintzenesHaMan,
    INSTRUMENTS.magrefah,
  ].map(itemBounds),
]
const axes = ['x', 'y', 'z'] as const
const intersects = (a: Bounds, b: Bounds) =>
  axes.every((k) => a[k][0] < b[k][1] - 1e-8 && a[k][1] > b[k][0] + 1e-8)
function envelope([x, y, z]: Vec3, r: number, height: number, below: number): Bounds {
  return box(x - r, x + r, y - below, y + height, z - r, z + r)
}
/** Opt-in geometry checks. No scene imports or checks on the render loop. */
export function validateBlueprint(hz = 120): string[] {
  if (!Number.isFinite(hz) || hz <= 0) throw new RangeError('Use a positive sampling frequency')
  const issues = new Set<string>()
  for (const budget of [BUDGET_EW, BUDGET_NS, HOUSE_EW]) {
    let edge: number = budget[0][1]
    for (const [name, from, to] of budget) {
      if (from !== edge || to >= from) issues.add('Invalid boundary at ' + name)
      edge = to
    }
    if (edge !== (budget === HOUSE_EW ? -150 : -250)) issues.add('Invalid final boundary')
  }
  const plots = [
    ...GATE_FOUNDATIONS,
    ...OUTER_FOUNDATIONS,
    ...OUTER_WALLS,
    ...INNER_WALLS,
    ...OUTER_CHAMBERS,
    ...CORNER_KITCHENS,
    ...GATES.flatMap((g) => [g.bounds, ...g.steps]),
    ...RITZPAH,
    AZARAH.floor,
    ...KOHANIM_CHAMBERS,
    ...LISHKOS_HAKODESH.flatMap((l) => [l.plot, l.kitchen]),
    NORTH_GATE_SERVICE.washRoom,
    BINYAN_ACHORAI.bounds,
    BINYAN_ACHORAI.plinth,
    SANCTUARY.bounds,
    SANCTUARY.plinth,
    GIZRAH,
  ]
  plots.forEach((a, i) =>
    plots.slice(i + 1).forEach((b, j) => {
      if (intersects(a, b)) issues.add('Plot overlap ' + i + ' / ' + (i + j + 1))
    }),
  )
  for (const table of KEVESH.tables) {
    if (branchesOfRamp.some((r) => intersects(r, itemBounds(table)))) issues.add('Side ramp crosses table')
  }
  const people: Bounds[] = []
  const solids = [...WALL_COLLIDERS, ...equipment, ...branchesOfRamp]
  for (const s of KOHANIM_STATIONS) {
    const body = envelope(s.position, 0.44, 3.7, 0)
    if (people.some((b) => intersects(b, body))) issues.add('Station overlap ' + s.id)
    const hit = solids.findIndex((b) => intersects(b, body))
    if (hit >= 0) issues.add('Station ' + s.id + ' intersects ' + JSON.stringify(solids[hit]))
    if (s.activity === 'ascending_ramp') {
      const [x, y, z] = s.position
      if (Math.abs(y - rampY(z)) > 1e-8 || Math.abs(x) > 7.56 || z < KEVESH.head[2] || z > KEVESH.foot[2])
        issues.add('Off ramp ' + s.id)
    } else if (intersects(body, rampEnvelope)) issues.add('Station in main ramp ' + s.id)
    people.push(body)
  }
  const obstacles = [...solids, ...people, rampEnvelope]
  const steps = Math.ceil(FLYTHROUGH_SECONDS * hz)
  for (let i = 0; i <= steps; i++) {
    const { time, position, lookAt } = sampleFlythrough((FLYTHROUGH_SECONDS * i) / steps)
    for (const [kind, p, blocks] of [
      ['camera', position, obstacles],
      ['target', lookAt, WALL_COLLIDERS],
    ] as const) {
      const eye = envelope(p, 0.25, 0.25, 0.25)
      const hit = blocks.find((b) => intersects(b, eye))
      if (hit) {
        issues.add(kind + ' at ' + time.toFixed(3) + 's intersects ' + JSON.stringify(hit))
        if (issues.size >= 12) return [...issues]
      }
    }
    if (Math.hypot(position[0] - lookAt[0], position[2] - lookAt[2]) < 1)
      issues.add('Degenerate view at ' + time)
  }
  return [...issues]
}

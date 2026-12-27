/**
 * 3D architectural & urban demonstrations of the Ten Gezeiros (Special Halachic Enactments)
 * of Jerusalem (Bavli Bava Kamma 82b; Rambam, Hilchos Beis HaBechirah 7:14; Tosefta Bava Basra 1:11).
 *
 * Emits indexed, batched, FrontSide, zero-PointLight geometry into an era's `CityExpansion`
 * (reusing `CityMaterials` so all geometries & resources dispose cleanly on era switch):
 *   1. Ginas Veradim (Rose Garden — the sole permitted intra-mural garden, Ir David ridge)
 *   2. Extra-mural Potter's Kiln Quarter (strictly outside the city walls in Hinnom valley)
 *   3. Extra-mural Refuse Chute & Collection Terrace (strictly outside Sha'ar HaAshpos)
 *   4. Kivrei Beis David & Kever Chuldah HaNeviah (Tosefta Bava Basra 1:11; Rambam 7:14; Radvaz 7:14) +
 *      Extra-mural Rock-Cut Family Tombs (strictly outside across Kidron, Hinnom & north)
 *   5. Extra-mural Rural Poultry Farmstead (strictly outside the western walls)
 *   6. Olei Regel Pilgrim Hospitality Courtyards (free festival guest courts inside the walls)
 */
import * as THREE from 'three';
import type { TempleEraId } from '../data/eras';
import { TEN_GEZEIROS_SITES, type GezeirahSiteSpec } from '../data/tenGezeiros';
import {
  CellSolids, CityExpansion, Solids, TINT, seatOn,
  type CityMaterials, type Ground, type Rgb,
} from './cityErasKit';
import { tagSource } from '../engine/sourceTags';
import type { SculptedAnimalManager } from './sculptedAnimalLoader';

/**
 * What lives in a city and moves. Whoever holds the city calls this before a frame is drawn, never while one is drawn: animals may come
 * and go here, and that frees geometries and textures. The city itself frees it for good, with all else that it owns.
 */
export interface CityLife {
  /** `eye`: where the viewer stands, in the world. The same `elapsed` gives the same pose. */
  update(eye: THREE.Vector3, elapsed: number): void;
  /** Whether the city is in view on a quality that has sculpts. Without that, the sculpts go at once. */
  setShown(shown: boolean): void;
}

const SOURCE_INFO = { source: 'ten_laws_jerusalem', layer: 'estimated', tier: 1 } as const;
const DETAIL_INFO = { source: 'ten_laws_jerusalem', layer: 'estimated', tier: 2 } as const;

const PALETTE = {
  foliageDark: [0.16, 0.30, 0.12] as Rgb,
  foliageMid: [0.22, 0.39, 0.16] as Rgb,
  roseCrimson: [0.76, 0.16, 0.24] as Rgb,
  roseBlush: [0.88, 0.44, 0.50] as Rgb,
  kilnDome: [0.74, 0.63, 0.50] as Rgb,
  kilnSoot: [0.26, 0.23, 0.20] as Rgb,
  emberGlow: [0.86, 0.36, 0.12] as Rgb,
  terracotta: [0.70, 0.37, 0.22] as Rgb,
  terracottaPale: [0.78, 0.50, 0.32] as Rgb,
  smokeLight: [0.76, 0.75, 0.73] as Rgb,
  smokeMid: [0.68, 0.67, 0.65] as Rgb,
  reedMat: [0.74, 0.62, 0.38] as Rgb,
  henWhite: [0.92, 0.88, 0.80] as Rgb,
  henOchre: [0.72, 0.48, 0.24] as Rgb,
  henLegs: [0.76, 0.52, 0.20] as Rgb,
  refuseSoil: [0.46, 0.38, 0.28] as Rgb,
} as const;

/** Extra foundation embed depth (m) below the lowest fine/coarse ground corner. */
const BASE_EMBED_M = 3.2;

/**
 * Adds grounded exterior stone entry steps descending from a threshold at `(doorLocalX, 0, doorLocalZ)`
 * along local `+Z` until the bottom step meets the actual terrain outside the opening (`drop <= 0.22 m`).
 * Each tread extends cleanly into `-foot` so zero step corners ever float on fine or coarse terrain.
 */
function emitEntrySteps(
  s: Solids,
  ground: Ground,
  site: GezeirahSiteSpec,
  floorY: number,
  doorLocalX: number,
  doorLocalZ: number,
  doorHalfW: number,
  foot: number,
): void {
  const cos = Math.cos(site.yaw);
  const sin = Math.sin(site.yaw);
  const toWorld = (u: number, v: number): readonly [number, number] => [
    site.x + u * cos + v * sin,
    site.z - u * sin + v * cos,
  ];
  // Sample the lowest of analytic, fine, and coarse rendered terrain across the threshold width so
  // coarse/fine dips never leave an unstepped vertical drop (e.g. northern Tyropoeon court).
  const minGroundSpan = (localZ: number): number => {
    let lo = Infinity;
    for (const du of [-doorHalfW * 0.75, 0, doorHalfW * 0.75]) {
      const [wx, wz] = toWorld(doorLocalX + du, localZ);
      lo = Math.min(lo, ground.top(wx, wz), ground.low(wx, wz));
    }
    return lo;
  };
  const drop0 = floorY - minGroundSpan(doorLocalZ + 0.35);
  if (drop0 <= 0.18) return;

  const treadRun = 0.38;
  const maxRiser = 0.22;
  let steps = Math.min(12, Math.max(1, Math.ceil(drop0 / maxRiser)));
  // Re-sample ground at the projected bottom landing so sloping terrain outward is also met cleanly.
  const dropEnd = floorY - minGroundSpan(doorLocalZ + steps * treadRun + 0.25);
  if (dropEnd > drop0 + 0.12) {
    steps = Math.min(12, Math.max(steps, Math.ceil(dropEnd / maxRiser)));
  }
  const riser = Math.max(0.16, Math.min(0.24, Math.max(drop0, dropEnd) / steps));
  const stepBottom = -Math.max(foot, dropEnd + BASE_EMBED_M);

  for (let i = 0; i < steps; i++) {
    const top = -(i + 1) * riser;
    const z0 = doorLocalZ + i * treadRun;
    const z1 = z0 + treadRun;
    // Omit north face of step 0 where it meets the podium, and inner shared faces between adjacent risers.
    s.box(doorLocalX - doorHalfW, doorLocalX + doorHalfW, stepBottom, top, z0, z1, TINT.paving, 'dn');
  }
}

/**
 * 1. Ginas Veradim — Historic Rose Garden ("חוץ מגנת ורדים שהיתה מימות נביאים הראשונים").
 * Modest terraced stone-walled enclosure with irrigation channel, cistern basin, raised soil beds,
 * and clustered rose bushes (zero trees, strictly low rose shrubs).
 */
function emitGinasVeradim(
  city: CityExpansion,
  ground: Ground,
  { stone, plain }: CityMaterials,
  site: GezeirahSiteSpec,
): void {
  const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.16);
  const foot = seat.fall + BASE_EMBED_M;
  const hw = site.w / 2;
  const hd = site.d / 2;
  const wt = 0.55;
  const wh = 1.25;

  const masonry = new Solids([2.8, 2.2]).at(site.x, seat.floor, site.z, site.yaw);
  const garden = new Solids([2.4, 2.0]).at(site.x, seat.floor, site.z, site.yaw);

  // Grounded stone terrace podium + perimeter coping (non-overlapping segments around central soil court).
  masonry.box(-hw, hw, -foot, 0, -hd, hd, TINT.fieldstone, 'd', TINT.paving);

  // Perimeter low enclosure walls (south side has a 2.2 m pedestrian doorway opening with flush jamb piers — 0 duplicate faces).
  masonry.box(-hw, hw, 0, wh, -hd, -hd + wt, TINT.ashlar, 'd'); // north wall
  masonry.box(-hw, -hw + wt, 0, wh, -hd + wt, hd - wt, TINT.ashlar, 'dns'); // west wall
  masonry.box(hw - wt, hw, 0, wh, -hd + wt, hd - wt, TINT.ashlar, 'dns'); // east wall
  masonry.box(-hw, -1.35, 0, wh, hd - wt, hd, TINT.ashlar, 'de'); // south-west wall ending cleanly at jamb
  masonry.box(1.35, hw, 0, wh, hd - wt, hd, TINT.ashlar, 'dw'); // south-east wall starting cleanly at jamb
  // Door jamb piers flanking the south entrance (strictly disjoint from the south walls, zero coplanar overlap).
  masonry.box(-1.35, -1.1, 0, wh + 0.35, hd - wt - 0.06, hd, TINT.ashlar, 'd');
  masonry.box(1.1, 1.35, 0, wh + 0.35, hd - wt - 0.06, hd, TINT.ashlar, 'd');
  emitEntrySteps(masonry, ground, site, seat.floor, 0, hd, 1.15, foot);

  // Stone irrigation catch-basin against north wall feeding a central stone water channel.
  masonry.box(-1.5, 1.5, 0, 0.65, -hd + wt + 0.02, -hd + wt + 1.35, TINT.ashlar, 'dn');
  garden.box(-1.15, 1.15, 0.65, 0.72, -hd + wt + 0.25, -hd + wt + 1.1, TINT.water, 'd');
  // Central north-south stone irrigation rill curbing + water surface (strictly separated along X, zero coplanar overlap).
  const chanZ0 = -hd + wt + 1.37;
  const chanZ1 = hd - wt - 0.8;
  masonry.box(-0.62, -0.38, 0, 0.22, chanZ0, chanZ1, TINT.paving, 'd');
  masonry.box(0.38, 0.62, 0, 0.22, chanZ0, chanZ1, TINT.paving, 'd');
  garden.box(-0.36, 0.36, 0.02, 0.14, chanZ0 + 0.02, chanZ1 - 0.02, TINT.water, 'd');

  // Four raised planted soil beds flanking the water channel with clustered low rose bushes & blossoms.
  const beds: readonly [number, number, number, number][] = [
    [-hw + wt + 0.45, -0.82, -hd + wt + 1.65, -0.25],
    [0.82, hw - wt - 0.45, -hd + wt + 1.65, -0.25],
    [-hw + wt + 0.45, -0.82, 0.45, hd - wt - 0.75],
    [0.82, hw - wt - 0.45, 0.45, hd - wt - 0.75],
  ];
  for (let bi = 0; bi < beds.length; bi++) {
    const [bx0, bx1, bz0, bz1] = beds[bi]!;
    // Low dressed-stone planter curb framing soil bed.
    masonry.box(bx0, bx1, 0, 0.26, bz0, bz0 + 0.18, TINT.fieldstone, 'd');
    masonry.box(bx0, bx1, 0, 0.26, bz1 - 0.18, bz1, TINT.fieldstone, 'd');
    masonry.box(bx0, bx0 + 0.18, 0, 0.26, bz0 + 0.18, bz1 - 0.18, TINT.fieldstone, 'dns');
    masonry.box(bx1 - 0.18, bx1, 0, 0.26, bz0 + 0.18, bz1 - 0.18, TINT.fieldstone, 'dns');
    garden.box(bx0 + 0.20, bx1 - 0.20, 0.02, 0.22, bz0 + 0.20, bz1 - 0.20, TINT.packedEarth, 'd');

    // Two rows of low rounded rose shrubs (height 0.55..0.95 m, strictly low bushes — never trees!).
    const nx = 3;
    const nz = 2;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const sx = bx0 + 0.55 + ((bx1 - bx0 - 1.1) * ix) / (nx - 1);
        const sz = bz0 + 0.55 + ((bz1 - bz0 - 1.1) * iz) / (nz - 1);
        const h = 0.62 + ((bi + ix * 3 + iz * 5) % 3) * 0.12;
        const r = 0.34 + ((ix + iz) % 2) * 0.06;
        garden.drum(sx, sz, 0.22, 0.22 + h * 0.52, r * 0.72, r, 5, PALETTE.foliageDark, false);
        garden.drum(sx, sz, 0.22 + h * 0.52, 0.22 + h, r, r * 0.45, 5, PALETTE.foliageMid, true);
        // Rose blossom clusters perched cleanly on the shrub crown.
        const blossom = (bi + ix + iz) % 2 === 0 ? PALETTE.roseCrimson : PALETTE.roseBlush;
        for (let f = 0; f < 3; f++) {
          const ang = (f * 2.1) + ix + bi;
          const fx = sx + Math.cos(ang) * r * 0.56;
          const fz = sz + Math.sin(ang) * r * 0.56;
          const fy = 0.22 + h * (0.76 + (f % 2) * 0.18);
          garden.box(fx - 0.09, fx + 0.09, fy, fy + 0.13, fz - 0.09, fz + 0.09, blossom, 'd');
        }
      }
    }
  }

  city.solid('ten-gezeiros-ginas-veradim-stone', masonry, stone, SOURCE_INFO);
  city.solid('ten-gezeiros-ginas-veradim-roses', garden, plain, SOURCE_INFO);
}

/**
 * 2. Extra-mural Potter's Kiln Quarter ("אין עושין בה כבשונות מפני העשן").
 * Strictly outside the city walls: 3 domed stone kilns, drying benches with stacked terracotta
 * vessels, clay settling trough, and faint vertical smoke wisps directly above the chimneys.
 */
function emitPottersKilns(
  city: CityExpansion,
  ground: Ground,
  { stone, plain }: CityMaterials,
  sites: readonly GezeirahSiteSpec[],
): void {
  const kilnStone = new CellSolids([2.6, 2.2]);
  const kilnProps = new CellSolids([2.2, 2.0]);

  sites.forEach((site, idx) => {
    const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.14);
    const foot = seat.fall + BASE_EMBED_M;
    const ms = kilnStone.at(site.x, seat.floor, site.z, site.yaw);
    const ps = kilnProps.at(site.x, seat.floor, site.z, site.yaw);

    // Grounded fieldstone work yard terrace.
    ms.box(-4.6, 4.6, -foot, 0, -4.4, 4.4, TINT.rubble, 'd', TINT.packedEarth);

    // Tiered beehive domed stone potter's kiln at (-1.2, -0.6).
    const kx = -1.2;
    const kz = -0.6;
    ms.drum(kx, kz, 0, 1.35, 2.05, 1.88, 8, PALETTE.kilnDome, false);
    ms.drum(kx, kz, 1.35, 2.55, 1.88, 1.32, 8, PALETTE.kilnDome, false);
    ms.drum(kx, kz, 2.55, 3.25, 1.32, 0.62, 8, PALETTE.kilnSoot, true);
    // Stone chimney flue collar at crown.
    ms.drum(kx, kz, 3.25, 3.85, 0.56, 0.46, 8, PALETTE.kilnSoot, true);

    // Projecting arched firebox stoking mouth on +Z front of the kiln.
    ms.box(kx - 0.85, kx + 0.85, 0, 1.15, kz + 1.55, kz + 2.55, TINT.fieldstone, 'dn');
    ps.box(kx - 0.42, kx + 0.42, 0.04, 0.72, kz + 2.56, kz + 2.66, PALETTE.emberGlow, 'dn');

    // Faint stylized rising smoke wisps centered directly over the grounded kiln chimney (within 1.2 m of base).
    for (let s = 0; s < 3; s++) {
      const y0 = 4.15 + s * 1.35;
      const r0 = 0.36 + s * 0.16;
      const driftX = kx + s * 0.24 * (idx % 2 === 0 ? 1 : -1);
      const driftZ = kz - s * 0.18;
      ps.drum(driftX, driftZ, y0, y0 + 0.95, r0, r0 * 1.28, 6, s === 0 ? PALETTE.smokeMid : PALETTE.smokeLight, true);
    }

    // Stone drying bench with stacked terracotta amphorae & bowls on the east side (+X).
    ms.box(1.75, 4.05, 0, 0.78, -2.6, 2.4, TINT.fieldstone, 'd', TINT.paving);
    for (let j = 0; j < 4; j++) {
      const jz = -1.9 + j * 1.25;
      const col = (j + idx) % 2 === 0 ? PALETTE.terracotta : PALETTE.terracottaPale;
      ps.drum(2.45, jz, 0.78, 1.48, 0.24, 0.17, 6, col, true);
      ps.drum(3.35, jz + 0.2, 0.78, 1.34, 0.21, 0.15, 6, PALETTE.terracotta, true);
    }
    // Clay-soaking trough + stacked fired jars beside the yard entrance.
    ms.box(-3.9, -1.8, 0, 0.55, 2.45, 3.85, TINT.fieldstone, 'd');
    ps.box(-3.65, -2.05, 0.55, 0.62, 2.7, 3.6, TINT.water, 'd');
    for (let j = 0; j < 3; j++) {
      ps.drum(0.35 + j * 0.68, 3.15, 0, 0.78, 0.24, 0.16, 6, PALETTE.terracottaPale, true);
    }
  });

  kilnStone.emit(city, 'ten-gezeiros-potters-kilns-stone', stone, SOURCE_INFO);
  kilnProps.emit(city, 'ten-gezeiros-potters-kilns-props', plain, DETAIL_INFO);
}

/**
 * 3. Extra-mural Refuse Chute & Collection Terrace outside Sha'ar HaAshpos (Dung Gate)
 * ("אין עושין בה אשפות מפני השרצים").
 */
function emitRefuseTerrace(
  city: CityExpansion,
  ground: Ground,
  { stone, plain }: CityMaterials,
  site: GezeirahSiteSpec,
): void {
  const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.14);
  const foot = seat.fall + BASE_EMBED_M;
  const hw = site.w / 2;
  const hd = site.d / 2;

  const ms = new Solids([2.8, 2.2]).at(site.x, seat.floor, site.z, site.yaw);
  const ps = new Solids([2.4, 2.0]).at(site.x, seat.floor, site.z, site.yaw);

  // Stepped fieldstone retaining terrace & outflow chute strictly outside the southern gate.
  ms.box(-hw, hw, -foot, 0, -hd, hd, TINT.rubble, 'd', TINT.paving);
  // Retaining cheek walls channeling outflow down the southern valley slope.
  ms.box(-hw, -hw + 0.9, 0, 1.35, -hd, hd, TINT.fieldstone, 'd');
  ms.box(hw - 0.9, hw, 0, 1.35, -hd, hd, TINT.fieldstone, 'd');
  ms.box(-hw + 0.9, hw - 0.9, 0, 0.85, -hd, -hd + 0.85, TINT.fieldstone, 'dew');
  // Stepped masonry chute & modest earthen collection mound strictly outside the city wall.
  ms.box(-2.4, 2.4, 0.02, 0.45, -hd + 0.9, -0.4, TINT.paving, 'd');
  ps.drum(-1.4, 1.5, 0.02, 0.95, 1.9, 0.85, 6, PALETTE.refuseSoil, true);
  ps.drum(1.7, 1.8, 0.02, 0.78, 1.55, 0.65, 6, TINT.packedEarth, true);
  // Broken terracotta shards / discarded jars on the terrace apron.
  ps.drum(0.2, 2.2, 0.02, 0.55, 0.25, 0.18, 6, PALETTE.terracotta, true);

  city.solid('ten-gezeiros-refuse-terrace-stone', ms, stone, DETAIL_INFO);
  city.solid('ten-gezeiros-refuse-terrace-earth', ps, plain, DETAIL_INFO);
}

/**
 * 4a. Kivrei Beis David & Kever Chuldah HaNeviah — the ONLY two permitted historical tombs
 * ("אין מקיימין בה קברות חוץ מקברי בית דוד וקבר חולדה הנביאה", Tosefta Bava Basra 1:11;
 * Rambam, Hilchos Beis HaBechirah 7:14; Radvaz 7:14).
 * Dignified, austere Judean ashlar tomb monuments with zero non-Torah iconography.
 */
function emitPermittedIntraMuralTombs(
  city: CityExpansion,
  ground: Ground,
  { stone }: CityMaterials,
  david: GezeirahSiteSpec,
  chuldah: GezeirahSiteSpec,
): void {
  // Kivrei Beis David — Royal stepped ashlar sepulchre facade & forecourt on southern Ir David ridge.
  {
    const seat = seatOn(ground, david.x, david.z, david.w, david.d, david.yaw, 0.16);
    const foot = seat.fall + BASE_EMBED_M;
    const hw = david.w / 2;
    const hd = david.d / 2;
    const s = new Solids([3.0, 2.4]).at(david.x, seat.floor, david.z, david.yaw);

    // Deep grounded ashlar terrace podium.
    s.box(-hw, hw, -foot, 0, -hd, hd, TINT.fieldstone, 'd', TINT.paving);
    // Low perimeter enclosure curb framing the quiet forecourt (open south entrance with grounded exterior steps).
    s.box(-hw, -hw + 0.55, 0, 1.15, -hd, hd, TINT.ashlar, 'd');
    s.box(hw - 0.55, hw, 0, 1.15, -hd, hd, TINT.ashlar, 'd');
    s.box(-hw + 0.55, -1.4, 0, 1.15, hd - 0.55, hd, TINT.ashlar, 'dw');
    s.box(1.4, hw - 0.55, 0, 1.15, hd - 0.55, hd, TINT.ashlar, 'de');
    emitEntrySteps(s, ground, david, seat.floor, 0, hd, 1.4, foot);

    // Monumental ashlar sepulchre facade along north side of forecourt.
    s.box(-4.8, 4.8, 0, 3.4, -hd + 0.55, -0.8, TINT.ashlar, 'd');
    // Stepped monumental frieze / cornice + modest twin nefesh stone cap markers (zero figurative motifs).
    s.box(-5.0, 5.0, 3.4, 3.85, -hd + 0.4, -0.65, TINT.plaster, 'd');
    s.box(-3.6, 3.6, 3.85, 4.35, -hd + 1.0, -1.25, TINT.ashlar, 'd');
    // Recessed dark tomb-chamber portal + carved flanking pilasters (flush, zero overhang).
    s.opening('s', -0.8, 0, 0.05, 1.5, 2.15);
    s.box(-1.55, -0.95, 0, 2.8, -0.8, -0.58, TINT.plaster, 'dn');
    s.box(0.95, 1.55, 0, 2.8, -0.8, -0.58, TINT.plaster, 'dn');
    s.box(-1.75, 1.75, 2.8, 3.25, -0.8, -0.52, TINT.plaster, 'dn');
    // Three ceremonial stone steps ascending to the facade threshold (strictly south of pilasters at z = -0.56).
    for (let i = 0; i < 3; i++) {
      s.box(-2.4, 2.4, 0, 0.22 * (3 - i), -0.56 + i * 0.45, -0.11 + i * 0.45, TINT.paving, 'dn');
    }
    city.solid('ten-gezeiros-kivrei-beis-david', s, stone, SOURCE_INFO);
  }

  // Kever Chuldah HaNeviah — Modest limestone tomb enclosure & memorial nefesh marker with grounded entry stairs.
  {
    const seat = seatOn(ground, chuldah.x, chuldah.z, chuldah.w, chuldah.d, chuldah.yaw, 0.16);
    const foot = seat.fall + BASE_EMBED_M;
    const hw = chuldah.w / 2;
    const hd = chuldah.d / 2;
    const s = new Solids([2.8, 2.2]).at(chuldah.x, seat.floor, chuldah.z, chuldah.yaw);

    s.box(-hw, hw, -foot, 0, -hd, hd, TINT.fieldstone, 'd', TINT.paving);
    // Low stone courtyard enclosure wall (disjoint corners, zero coplanar overlaps).
    s.box(-hw, hw, 0, 1.05, -hd, -hd + 0.5, TINT.ashlar, 'd');
    s.box(-hw, -hw + 0.5, 0, 1.05, -hd + 0.5, hd - 0.5, TINT.ashlar, 'dns');
    s.box(hw - 0.5, hw, 0, 1.05, -hd + 0.5, hd - 0.5, TINT.ashlar, 'dns');
    s.box(-hw, -1.0, 0, 1.05, hd - 0.5, hd, TINT.ashlar, 'd');
    s.box(1.0, hw, 0, 1.05, hd - 0.5, hd, TINT.ashlar, 'd');
    emitEntrySteps(s, ground, chuldah, seat.floor, 0, hd, 1.0, foot);

    // Stepped stone tomb monument & austere pyramidal nefesh cap.
    s.box(-2.3, 2.3, 0, 0.65, -2.0, 1.2, TINT.ashlar, 'd');
    s.box(-1.8, 1.8, 0.65, 2.15, -1.65, 0.85, TINT.plaster, 'd');
    s.hipRoof(-1.9, 1.9, 2.15, -1.75, 0.95, 1.15, TINT.ashlar);
    s.opening('s', 0.85, 0, 0.65, 0.95, 1.2);
    city.solid('ten-gezeiros-kever-chuldah', s, stone, SOURCE_INFO);
  }
}

/**
 * 4b. Extra-mural Rock-Cut Family Tombs (strictly OUTSIDE all city walls across Kidron, Hinnom & north).
 */
function emitExtraMuralTombs(
  city: CityExpansion,
  ground: Ground,
  { stone }: CityMaterials,
  sites: readonly GezeirahSiteSpec[],
): void {
  const cells = new CellSolids([3.0, 2.4]);
  for (const site of sites) {
    const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.14);
    const foot = seat.fall + BASE_EMBED_M;
    const s = cells.at(site.x, seat.floor, site.z, site.yaw);

    // Rock-cut limestone ledge terrace with three side-by-side Second Temple family tomb facades.
    s.box(-6.5, 6.5, -foot, 0, -4.4, 4.4, TINT.rubble, 'd', TINT.paving);
    for (const tx of [-4.0, 0, 4.0]) {
      const h = tx === 0 ? 3.5 : 2.95;
      s.box(tx - 1.65, tx + 1.65, 0, h, -3.6, -0.5, TINT.ashlar, 'd');
      s.box(tx - 1.8, tx + 1.8, h, h + 0.38, -3.7, -0.35, TINT.plaster, 'd');
      if (tx === 0) s.hipRoof(tx - 1.65, tx + 1.65, h + 0.38, -3.55, -0.5, 1.25, TINT.ashlar);
      // Small square burial entrance (golel sealing stone beside doorway).
      s.opening('s', -0.5, tx, 0.05, 0.9, 1.25);
      s.box(tx + 0.55, tx + 1.25, 0.02, 0.95, -0.45, -0.15, TINT.fieldstone, 'd');
    }
  }
  cells.emit(city, 'ten-gezeiros-outer-tombs', stone, DETAIL_INFO);
}

/** The sculpted birds come when the viewer is nearer than the first distance (m), and go when the viewer is farther than the second. */
const POULTRY_NEAR_M = 70;
const POULTRY_FAR_M = 110;
/** Place of each sculpted bird in the pen, the way it looks, and its size. */
const SCULPTED_BIRDS: readonly (readonly [x: number, z: number, yaw: number, scale: number])[] = [
  [2.9, -0.7, 2.7, 1], [1.1, 1.5, -0.9, 0.84], [3.9, 1.2, 0.8, 0.9], [-1.4, 1.7, 1.9, 0.8],
];

/**
 * On high and ultra, sculpted birds that peck and look about take the place of the simple ones, once a viewer comes near. Nothing loads
 * before that. The simple birds are the last triangles of `props`, from the index `birdsFrom`, and are not drawn while the sculpts stand.
 * All four have the lite tier on ultra as well: a city has at most 180,000 triangles.
 */
function keepSculptedPoultry(city: CityExpansion, props: THREE.Mesh, birdsFrom: number, x: number, y: number, z: number, yaw: number): CityLife {
  // Tier 3 shows on high and ultra only.
  const yard = new THREE.Group();
  yard.name = 'ten-gezeiros-outer-poultry-sculpts';
  yard.position.set(x, y, z);
  yard.rotation.y = yaw;
  const birds = SCULPTED_BIRDS.map(([bx, bz, turn], i) => {
    const bird = new THREE.Group();
    bird.name = `tarnegol-${i}`;
    bird.position.set(bx, 0, bz);
    bird.rotation.y = turn;
    yard.add(bird);
    return bird;
  });
  city.group.children.find((tier) => tier.userData.cityTier === 3)!.add(yard);

  let animals: SculptedAnimalManager | null = null;
  let asked = false;
  let gone = false;
  let shown = false;
  let near = false;
  const place = new THREE.Vector3();
  /** Take the simple birds out of view when all four sculpts stand, and put them back when one is missing. */
  const makeWay = (): void => {
    const ready = near && birds.every((bird) => animals?.isRigged(bird));
    props.geometry.setDrawRange(0, ready ? birdsFrom : Infinity);
  };
  /** A sculpt that comes into the city becomes a part of it, with the marks of `mark` in cityErasKit.ts: no part casts a shadow of the sun. */
  const onSwap = (_bird: THREE.Group, sculpt: THREE.Group | null): void => {
    sculpt?.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.castShadow = false;
      part.userData.cityLayer = props.userData.cityLayer;
      part.userData.neverCastsShadow = props.userData.neverCastsShadow;
      tagSource(part, DETAIL_INFO.source);
    });
    makeWay();
  };
  const setNear = (next: boolean): void => {
    if (next === near) return;
    near = next;
    animals?.setQuality(near ? 'high' : 'low');
    if (!near || asked) return;
    asked = true;
    void import('./sculptedAnimalLoader').then(({ createSculptedAnimalManager }) => {
      if (gone) return;
      animals = createSculptedAnimalManager({ onSwap });
      birds.forEach((root, i) => animals!.register({ root, asset: 'city_rooster_sculpt', scale: SCULPTED_BIRDS[i]![3], mode: i === 1 ? 'idle' : 'peck' }));
      animals.setQuality(near ? 'high' : 'low');
    }).catch(() => { asked = false; });
  };
  city.own({ dispose: () => { gone = true; near = false; animals?.dispose(); animals = null; } });
  return {
    setShown(next) {
      shown = next;
      if (!shown) setNear(false);
    },
    update(eye, elapsed) {
      if (!shown || gone) return;
      setNear(eye.distanceTo(place.setFromMatrixPosition(yard.matrixWorld)) < (near ? POULTRY_FAR_M : POULTRY_NEAR_M));
      if (!near || !animals) return;
      animals.update(elapsed);
      // The engine takes the city for static, so nobody else moves the bones.
      yard.updateMatrixWorld(true);
    },
  };
}

/**
 * 5. Extra-mural Rural Poultry Farmstead ("אין מגדלין בה תרנגולין מפני הקדשים").
 * Strictly outside the western Hinnom city walls: low fieldstone pen, timber-roofed shelter,
 * grain trough, and tiny grounded stylized white/ochre chickens outside Jerusalem.
 */
function emitOuterPoultryFarmstead(
  city: CityExpansion,
  ground: Ground,
  { stone, plain }: CityMaterials,
  site: GezeirahSiteSpec,
): CityLife {
  const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.14);
  const foot = seat.fall + BASE_EMBED_M;
  const hw = site.w / 2;
  const hd = site.d / 2;
  const ms = new Solids([2.6, 2.2]).at(site.x, seat.floor, site.z, site.yaw);
  const ps = new Solids([2.0, 2.0]).at(site.x, seat.floor, site.z, site.yaw);

  // Grounded stone yard & low dry-stone pen walls.
  ms.box(-hw, hw, -foot, 0, -hd, hd, TINT.rubble, 'd', TINT.packedEarth);
  ms.box(-hw, hw, 0, 1.1, -hd, -hd + 0.5, TINT.fieldstone, 'd');
  ms.box(-hw, -hw + 0.5, 0, 1.1, -hd + 0.5, hd - 0.5, TINT.fieldstone, 'dns');
  ms.box(hw - 0.5, hw, 0, 1.1, -hd + 0.5, hd - 0.5, TINT.fieldstone, 'dns');
  ms.box(-hw, -1.2, 0, 1.1, hd - 0.5, hd, TINT.fieldstone, 'd');
  ms.box(1.2, hw, 0, 1.1, hd - 0.5, hd, TINT.fieldstone, 'd');

  // Timber-roofed poultry shelter & feed coop along north-west corner.
  ms.box(-hw + 0.55, -0.5, 0, 2.2, -hd + 0.55, -0.6, TINT.fieldstone, 'd');
  ps.box(-hw + 0.45, -0.4, 2.2, 2.45, -hd + 0.45, -0.45, TINT.timber, 'd', TINT.straw);
  ms.opening('s', -0.6, -3.5, 0.05, 1.1, 1.65);

  // Grain & water troughs + tiny grounded stylized poultry figures inside the extra-mural pen.
  ms.box(1.6, 4.6, 0, 0.38, -3.2, -2.3, TINT.fieldstone, 'd');
  ps.box(1.85, 4.35, 0.38, 0.44, -3.0, -2.5, TINT.straw, 'd');
  const birds: readonly [number, number, boolean][] = [
    [1.8, -0.8, true], [2.9, -0.3, false], [3.7, -1.2, true],
    [1.2, 1.4, false], [2.5, 1.9, true], [3.9, 1.1, false],
    [-1.4, 1.6, true], [-2.8, 2.2, false],
  ];
  const birdsFrom = ps.triangles * 3;
  for (const [bx, bz, white] of birds) {
    const col = white ? PALETTE.henWhite : PALETTE.henOchre;
    // Grounded legs/feet seated cleanly at y = 0 on the stone yard floor (zero floating birds).
    ps.box(bx - 0.07, bx - 0.02, 0, 0.14, bz - 0.04, bz + 0.04, PALETTE.henLegs, 'du');
    ps.box(bx + 0.02, bx + 0.07, 0, 0.14, bz - 0.04, bz + 0.04, PALETTE.henLegs, 'du');
    ps.box(bx - 0.16, bx + 0.16, 0.14, 0.36, bz - 0.12, bz + 0.12, col, 'd');
    ps.box(bx + 0.12, bx + 0.24, 0.32, 0.46, bz - 0.06, bz + 0.06, col, 'd');
  }

  city.solid('ten-gezeiros-outer-poultry-stone', ms, stone, DETAIL_INFO);
  city.solid('ten-gezeiros-outer-poultry-props', ps, plain, DETAIL_INFO);
  const props = city.group.getObjectByName('ten-gezeiros-outer-poultry-props') as THREE.Mesh;
  return keepSculptedPoultry(city, props, birdsFrom, site.x, seat.floor, site.z, site.yaw);
}

/**
 * 6. Olei Regel Pilgrim Hospitality Courtyards ("אין הבית חלוט בה ואין משכירין בה בתים", Yoma 12a).
 * Recognizable open guest courtyards inside the walls with shaded stone colonnade porches
 * (flush exterior street walls, zero overhang), grounded threshold entry stairs facing the uphill
 * lane, stone hospitality tables, water amphorae, and woven reed-mat resting alcoves.
 */
function emitPilgrimHospitalityCourts(
  city: CityExpansion,
  ground: Ground,
  { stone, plain }: CityMaterials,
  sites: readonly GezeirahSiteSpec[],
): void {
  const courtStone = new CellSolids([3.0, 2.4]);
  const courtProps = new CellSolids([2.2, 2.0]);

  for (const site of sites) {
    const seat = seatOn(ground, site.x, site.z, site.w, site.d, site.yaw, 0.16);
    const foot = seat.fall + BASE_EMBED_M;
    const hw = site.w / 2;
    const hd = site.d / 2;
    const ms = courtStone.at(site.x, seat.floor, site.z, site.yaw);
    const ps = courtProps.at(site.x, seat.floor, site.z, site.yaw);

    // Deep grounded ashlar terrace podium (flush outer walls — zero overhang!).
    ms.box(-hw, hw, -foot, 0, -hd, hd, TINT.ashlar, 'd', TINT.paving);

    // Rear covered colonnade guest wing + shaded open colonnade porch.
    ms.room(-hw, hw, 0, 3.4, -hd, -hd + 3.4, TINT.plaster, TINT.earthRoof, 0.85, 0.36);
    for (const dx of [-4.6, 0, 4.6]) ms.opening('s', -hd + 3.4, dx, 0.04, 1.15, 2.15, TINT.timber);
    for (const cx of [-6.4, -3.2, 0, 3.2, 6.4]) {
      ms.box(cx - 0.28, cx + 0.28, 0, 3.05, -hd + 5.1, -hd + 5.66, TINT.ashlar, 'du');
    }
    ms.box(-hw + 0.4, hw - 0.4, 3.05, 3.45, -hd + 3.42, -hd + 5.7, TINT.ashlar, 'n', TINT.earthRoof);

    // Side shaded resting colonnade alcove.
    ms.box(-hw, -hw + 0.55, 0, 3.3, -hd + 5.72, hd, TINT.plaster, 'dn');
    for (const cz of [-0.2, 2.6, 5.4]) {
      ms.box(-hw + 2.3, -hw + 2.82, 0, 2.95, cz - 0.26, cz + 0.26, TINT.ashlar, 'du');
    }
    ms.box(-hw + 0.55, -hw + 2.86, 2.95, 3.35, -hd + 5.74, hd - 0.45, TINT.ashlar, 'w', TINT.earthRoof);

    // Perimeter courtyard walls framing the welcoming open hospitality entry (+Z, rotated uphill) + grounded entry steps.
    ms.box(hw - 0.55, hw, 0, 2.35, -hd + 3.42, hd, TINT.plaster, 'dn');
    ms.box(-hw + 0.55, -2.0, 0, 2.35, hd - 0.55, hd, TINT.plaster, 'dw');
    ms.box(2.0, hw - 0.55, 0, 2.35, hd - 0.55, hd, TINT.plaster, 'de');
    emitEntrySteps(ms, ground, site, seat.floor, 0, hd, 2.0, foot);

    // Central open-air stone hospitality tables + stone benches for Olei Regel meals.
    for (const tz of [0.6, 3.4]) {
      ms.box(-0.6, 3.8, 0, 0.78, tz - 0.52, tz + 0.52, TINT.ashlar, 'd', TINT.plaster);
      ms.box(-0.4, 3.6, 0, 0.44, tz - 1.12, tz - 0.72, TINT.paving, 'd');
      ms.box(-0.4, 3.6, 0, 0.44, tz + 0.72, tz + 1.12, TINT.paving, 'd');
      // Stone pitcher & fruit/bread bowls set cleanly atop the hospitality table.
      ps.drum(0.4, tz, 0.78, 1.24, 0.16, 0.12, 6, PALETTE.terracottaPale, true);
      ps.drum(2.6, tz, 0.78, 1.22, 0.16, 0.12, 6, PALETTE.terracotta, true);
    }

    // Clustered terracotta water amphorae standing along the east courtyard wall for dusty pilgrims.
    for (let j = 0; j < 5; j++) {
      const az = -1.2 + j * 1.45;
      ps.drum(hw - 1.15, az, 0.02, 0.92, 0.27, 0.18, 6, j % 2 === 0 ? PALETTE.terracotta : PALETTE.terracottaPale, true);
    }

    // Woven reed-mat resting alcoves laid neatly under the shaded colonnades.
    for (const mz of [0.4, 2.2, 4.0]) {
      ps.box(-hw + 0.85, -hw + 2.15, 0.02, 0.09, mz - 0.65, mz + 0.65, PALETTE.reedMat, 'd');
    }
    for (const mx of [-4.6, -1.6, 1.6, 4.6]) {
      ps.box(mx - 0.9, mx + 0.9, 0.02, 0.09, -hd + 3.75, -hd + 4.95, PALETTE.reedMat, 'd');
    }
  }

  courtStone.emit(city, 'ten-gezeiros-pilgrim-courts-stone', stone, SOURCE_INFO);
  courtProps.emit(city, 'ten-gezeiros-pilgrim-courts-props', plain, DETAIL_INFO);
}

/**
 * Emits all era-appropriate 3D demonstrations of the Ten Gezeiros of Jerusalem into `city`.
 * All resources are owned by `city` (`CityExpansion`) and disposed automatically on era change.
 * Returns what moves in them, for the controller of the city to drive, or null when nothing does.
 */
export function buildTenGezeirosCityFeatures(
  era: TempleEraId,
  city: CityExpansion,
  ground: Ground,
  mats: CityMaterials,
): CityLife | null {
  if (era !== 'bayis_rishon' && era !== 'bayis_sheni_ezra' && era !== 'bayis_sheni') return null;
  let life: CityLife | null = null;

  // 1. Ginas Veradim (Rose Garden from the days of the early prophets) — inside walls in all walled eras.
  emitGinasVeradim(city, ground, mats, TEN_GEZEIROS_SITES.ginasVeradim);

  // 4a. Kivrei Beis David & Kever Chuldah HaNeviah (Tosefta Bava Basra 1:11; Rambam 7:14) — all walled eras.
  emitPermittedIntraMuralTombs(
    city,
    ground,
    mats,
    TEN_GEZEIROS_SITES.kivreiBeisDavid,
    TEN_GEZEIROS_SITES.keverChuldah,
  );

  if (era === 'bayis_rishon' || era === 'bayis_sheni') {
    // 2. Extra-mural Potter's Kiln Quarter strictly outside the walls.
    emitPottersKilns(city, ground, mats, [
      TEN_GEZEIROS_SITES.pottersKilnWest,
      TEN_GEZEIROS_SITES.pottersKilnCenter,
      TEN_GEZEIROS_SITES.pottersKilnEast,
    ]);

    // 3. Extra-mural Refuse Chute & Collection Terrace strictly outside Sha'ar HaAshpos.
    emitRefuseTerrace(
      city,
      ground,
      mats,
      era === 'bayis_sheni' ? TEN_GEZEIROS_SITES.refuseTerraceSheni : TEN_GEZEIROS_SITES.refuseTerraceRishon,
    );

    // 4b. Extra-mural Rock-Cut Family Tombs strictly outside the walls across Kidron, Hinnom & north.
    const outerTombs = era === 'bayis_sheni'
      ? [TEN_GEZEIROS_SITES.outerTombsKidron, TEN_GEZEIROS_SITES.outerTombsHinnom, TEN_GEZEIROS_SITES.outerTombsNorth]
      : [TEN_GEZEIROS_SITES.outerTombsKidron, TEN_GEZEIROS_SITES.outerTombsHinnom];
    emitExtraMuralTombs(city, ground, mats, outerTombs);
  }

  if (era === 'bayis_sheni') {
    // 5. Extra-mural rural poultry farmstead strictly outside the western Hinnom walls.
    life = emitOuterPoultryFarmstead(city, ground, mats, TEN_GEZEIROS_SITES.outerPoultryFarmstead);

    // 6. Olei Regel Pilgrim Hospitality Courtyards inside the Western Valley & Tyropoeon quarters.
    emitPilgrimHospitalityCourts(city, ground, mats, [
      TEN_GEZEIROS_SITES.pilgrimCourtWestValley,
      TEN_GEZEIROS_SITES.pilgrimCourtTyropoeonNorth,
      TEN_GEZEIROS_SITES.pilgrimCourtWestQuarter,
    ]);
  }
  return life;
}

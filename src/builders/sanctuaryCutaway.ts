/**
 * Lazy-loaded Sanctuary Cutaway & Architectural Schematic controller.
 *
 * When toggled on:
 *  1. Lifts/hides meshes tagged `userData.sanctuaryRoof === true` in the active sanctuary.
 *  2. Displays a lightweight (3 draw-call, zero PointLight) animated golden path of the Kohen Gadol, derived per era
 *     from the era's own floor and curtain geometry: a straight central route to the Aron in the Mishkan, Shiloh,
 *     Bayis Rishon and Bayis Shlishi, and the Mishnah Yoma 5:1 Z-route through the 1-amah Amah Traksin corridor
 *     (south outer opening -> north along the corridor -> north inner opening -> Even HaShtiyah) in the Second Temple.
 *  3. Mounts a compact bilingual (EN / pure Hebrew RTL) architectural schematic card with:
 *     - Plan view comparing Single Veil (Josephus) vs. Two Offset Curtains (Yoma 5:1)
 *     - Interactive 4 Yom Kippur Entries tracker (click any entry to jump directly to its stage)
 *     - The 100-amah elevation, with a freestanding section beside the Second Temple
 *     - Huldah Gates subterranean tunnel schematic beneath the Royal Stoa, labelled with the modeled vertical rise
 *       (18.8 m at the existing entrances, about 34 m at the reconstructed Double and Triple Gates).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, LEVELS, MIZBEACH_HAZAHAV } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, TEMPLE_ERA_MAP, type TempleEraId } from '../data/eras';
import { evenHashtiyahDxFor } from '../data/sequencesMeta';
import type { ShittahOptions } from '../data/shittos';
import { AMAH_STANDARDS, type AmahStandardId } from '../data/units';
import { AMAH_TRAKSIN } from '../cinematic/flythrough';
import { baseLang, getLocaleContent, type Lang } from '../data/i18n';

export type CutawayTab = 'traksin' | 'entries' | 'huldah' | 'stack' | 'layers';

export interface SanctuaryCutawayCallbacks {
  onJumpYomKippurStage(stageId: string): void;
  onClose(): void;
  onRedraw?(): void;
}

export interface SanctuaryCutawayController {
  readonly group: THREE.Group;
  setActive(on: boolean, era: TempleEraId, roots: readonly THREE.Object3D[], evenHashtiyah?: ShittahOptions['evenHashtiyah'], initialTab?: CutawayTab): void;
  setEra(era: TempleEraId, roots: readonly THREE.Object3D[], evenHashtiyah?: ShittahOptions['evenHashtiyah']): void;
  setEvenHashtiyah?(reading: ShittahOptions['evenHashtiyah']): void;
  getTab?(): CutawayTab;
  setTab?(tab: CutawayTab): void;
  setHudHidden?(hidden: boolean): void;
  setLanguage(lang: Lang): void;
  setAmahStandard(id: AmahStandardId): void;
  getCutawayCamera(era: TempleEraId): { pos: Vec3; target: Vec3; fov: number };
  update(elapsed: number): void;
  dispose(): void;
}

/** Where the Kohen Gadol's guide ribbon runs in one era, all in amos and all read from the era's own geometry. */
interface EraCutawayGeom {
  /** Finished floor the route is lifted from (the walking surface, not the platform below it). */
  floorAmos: number;
  /** Where the route begins, east of the door that leads into the House (or Tent). */
  startX: number;
  /** Lateral lane (z) the route holds on entering; 0 unless a pillar of the Masach stands on the axis. */
  enterZ: number;
  /** Golden Incense Altar on the axis. The route steps round its north side. */
  altarX: number;
  /** The curtain (or the folding Devir doors) that the route crosses on its way to the Aron. */
  curtainX: number;
  /** Final point east of the Aron, or on the Even HaShtiyah when no Aron stands in the era. */
  endX: number;
  /** Opposite-folded double Paroches (Amah Traksin, Yoma 5:1); null where a single curtain hangs on the axis. */
  traksin: { outerX: number; innerX: number; southZ: number; northZ: number } | null;
  /** Camera pose, as offsets above the floor so the pose follows the era's own floor height. */
  cam: { pos: Vec3; target: Vec3; fov: number };
}

/** The Aron stands on the Even HaShtiyah at the sacred point (-124, 0). It is 1.5 amos in x and 2.5 in z. */
const ARK_X = ERA_LAYOUT.sacredPoint[0];
/** The route stops this far east of the Aron's centre: its east face is 0.75 amah away, and the tube needs room. */
const ARK_STOP = 2.4;
/** The Sanctuary of the Second and Third Temples: the Ulam is the room east of the Heichal door. */
const ULAM_START_X = -64;
/** The route bends this far (amos) north of the axis to pass the Incense Altar, which is 1 amah square. */
const ALTAR_LANE_Z = -1.15;
/** Radius of the guide tube in metres. The Amah Traksin corridor is one amah (0.48 m) wide, so the tube stays slim. */
const TUBE_RADIUS = 0.055;
/** Height of the route above the floor, in amos. */
const ROUTE_LIFT = 0.55;

/** The Mishkan and Shiloh share a closer overhead view with the coverings lifted. */
const TENT_CAM = { pos: [-100, 40, 22], target: [-112, 3, 0], fov: 50 } as const;

/**
 * Seen from high above the roof-less Heichal, the guide route lies on the floor. A pose at 34 amos or lower sits inside
 * the side rooms and the Ulam tower of the Third model, and inside the Aliyah storey of the Second (Pass #14 renders).
 */
const STONE_HOUSE_CAM = { pos: [-85, 95, 12], target: [-112, 2, 0], fov: 55 } as const;

function eraGeom(era: TempleEraId, evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center'): EraCutawayGeom {
  const tent = ERA_LAYOUT.mishkan.tent;
  const dx = evenHashtiyahDxFor(era, evenHashtiyah);
  if (era === 'mishkan' || era === 'givon') {
    // Floor 0.04. Five pillars of the Masach stand on z = -4, -2, 0, 2, 4, so the route enters between two of them.
    return {
      floorAmos: 0.04,
      startX: tent.x1 + 4,
      enterZ: ALTAR_LANE_Z,
      altarX: ERA_LAYOUT.mishkan.incenseX,
      curtainX: ERA_LAYOUT.mishkan.parochesX + 0.36,
      endX: ERA_LAYOUT.mishkan.aron[0] + ARK_STOP,
      traksin: null,
      cam: TENT_CAM,
    };
  }
  if (era === 'shiloh') {
    // The slab inside the House is 0.02 above the court floor of 0.04.
    return {
      floorAmos: 0.06,
      startX: ERA_LAYOUT.shiloh.doorpostX + 4,
      enterZ: 0,
      altarX: ERA_LAYOUT.shiloh.incenseX,
      curtainX: ERA_LAYOUT.shiloh.parochesX + 0.36,
      endX: ERA_LAYOUT.shiloh.aron[0] + ARK_STOP,
      traksin: null,
      cam: TENT_CAM,
    };
  }
  if (era === 'bayis_rishon') {
    // Solomon's Heichal doorway and the gilded Devir doors with their single curtain on x = -113.1 (templeEras.ts, Rishon Devir).
    return {
      floorAmos: 0.08,
      startX: -66,
      enterZ: 0,
      altarX: ERA_LAYOUT.bayis_rishon.incenseX,
      curtainX: -113.1,
      endX: ARK_X + dx + ARK_STOP,
      traksin: null,
      cam: STONE_HOUSE_CAM,
    };
  }
  if (era === 'bayis_shlishi') {
    // The Third model: floor LEVELS.sanctuary + 0.08, through the centre of the folding Devir doors (templeArchitecture.ts devirDoors).
    return {
      floorAmos: LEVELS.sanctuary + 0.08,
      startX: ULAM_START_X,
      enterZ: 0,
      altarX: MIZBEACH_HAZAHAV.position[0],
      curtainX: -113,
      endX: ARK_X + dx + ARK_STOP,
      traksin: null,
      cam: STONE_HOUSE_CAM,
    };
  }
  // Bayis Sheni and its Ezra form: the two opposite-folded curtains of the Amah Traksin, floor U + 0.08.
  return {
    floorAmos: ERA_LAYOUT.bayis_sheni.levels.ulam + 0.08,
    startX: ULAM_START_X,
    enterZ: 0,
    altarX: -95,
    curtainX: (AMAH_TRAKSIN.outerX + AMAH_TRAKSIN.innerX) * 0.5,
    endX: ARK_X + dx,
    traksin: { outerX: AMAH_TRAKSIN.outerX, innerX: AMAH_TRAKSIN.innerX, southZ: 7.7, northZ: -7.7 },
    cam: STONE_HOUSE_CAM,
  };
}

/** The pure route of one era: the curve, its tube radius, and the points that carry a ring on the floor. */
export interface CutawayRoute {
  curve: THREE.CatmullRomCurve3;
  tubeRadius: number;
  floorAmos: number;
  /** Key stations: start, the curtain or door crossing, and the end. Metres. */
  stops: THREE.Vector3[];
}

/** Build the guide route of an era from its own geometry. The scene is in metres. */
export function buildCutawayRoute(
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center',
): CutawayRoute {
  const g = eraGeom(era, evenHashtiyah);
  const y = (g.floorAmos + ROUTE_LIFT) * AMAH;
  const at = (x: number, z: number, lift = 0): THREE.Vector3 => new THREE.Vector3(x * AMAH, y + lift * AMAH, z * AMAH);

  // Walk the axis from the door, step round the north side of the Incense Altar, and return to the axis.
  const pts: THREE.Vector3[] = [at(g.startX, g.enterZ)];
  if (g.enterZ === 0) pts.push(at(g.altarX + 3, 0));
  pts.push(at(g.altarX + 1.2, ALTAR_LANE_Z), at(g.altarX - 1.2, ALTAR_LANE_Z));
  pts.push(at(g.altarX - 3, 0));
  const stops: THREE.Vector3[] = [pts[0]!];

  if (g.traksin) {
    // Yoma 5:1. In by the south opening of the outer curtain, north along the one-amah corridor, out by the north
    // opening of the inner curtain, then west to the Even HaShtiyah. The corridor stretch is exactly straight.
    const { outerX, innerX, southZ, northZ } = g.traksin;
    const mid = (outerX + innerX) * 0.5;
    const edge = 0.9;
    pts.push(
      at(-103, 0.8),
      at(outerX + 2.8, southZ),
      at(outerX + 0.7, southZ),
      at(mid, southZ - 0.5),
      at(mid, southZ - edge * 2),
      at(mid, 0),
      at(mid, northZ + edge * 2),
      at(mid, northZ + 0.5),
      at(innerX - 0.4, northZ),
      at(innerX - 2.8, northZ),
      at(g.endX + 3, northZ * 0.5),
      at(g.endX, 0, 0.08),
    );
    stops.push(at(outerX + 2.8, southZ), at(mid, 0), at(innerX - 2.8, northZ));
  } else {
    pts.push(at(g.endX, 0));
    stops.push(at(g.curtainX, 0));
  }
  stops.push(pts[pts.length - 1]!);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return { curve, tubeRadius: TUBE_RADIUS, floorAmos: g.floorAmos, stops };
}

/**
 * Modeled vertical rise of the Huldah tunnels, from the hall floor to the exit floor, in metres at base scale.
 * Existing entrances: huldahLayout(true, …) gives exitY - hallY = -1.68 - (-20.48) = 18.80 for both gates.
 * Reconstructed Double and Triple Gates: 33.69 and 34.26 (terrain dependent, see cinematic/flythrough.ts specs).
 * Plan run (start to exit along the axis): 84.8 existing, 38.5 reconstructed. Rise is not tunnel length.
 */
const HULDAH_RISE_EXISTING_M = 18.8;
const HULDAH_RISE_RECONSTRUCTED_M = 34;
const HULDAH_RUN_EXISTING_M = 85;
const HULDAH_RUN_RECONSTRUCTED_M = 38;

const ENTRIES: readonly {
  stageId: string;
  num: string;
  enTitle: string;
  enSub: string;
  heTitle: string;
  heSub: string;
}[] = [
  {
    stageId: 'inner_ketores',
    num: '1 / 4',
    enTitle: 'Entry 1 · Ketores & Glowing Coals',
    enSub: 'Carries pan of coals & ladle of incense; places pan on Even HaShtiyah (Yoma 5:1)',
    heTitle: 'כניסה ראשונה · קטורת וגחלים',
    heSub: 'נכנס עם מחתה וכף ומניח את המחתה על אבן השתייה (יומא ה, א)',
  },
  {
    stageId: 'short_prayer',
    num: '<svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.2l2.06 4.18 4.61.67-3.34 3.25.79 4.59L8 11.72l-4.12 2.17.79-4.59-3.34-3.25 4.61-.67z"/></svg>',
    enTitle: 'Outside · Tefillah Ketzarah',
    enSub: 'Brief prayer in outer Heichal so the nation will not fear he died inside (Yoma 5:1, 53b)',
    heTitle: 'בהיכל · תפילה קצרה',
    heSub: 'מתפלל תפילה קצרה בבית החיצון שלא להבעית את ישראל (יומא ה, א)',
  },
  {
    stageId: 'hazaos_par',
    num: '2 / 4',
    enTitle: 'Entry 2 · Bull’s Blood Sprinkling',
    enSub: 'One sprinkling upward and seven downward toward Even HaShtiyah (Yoma 5:3)',
    heTitle: 'כניסה שנייה · הזאות מדם הפר',
    heSub: 'אחת למעלה ושבע למטה כנגד אבן השתייה (יומא ה, ג)',
  },
  {
    stageId: 'hazaos_sair',
    num: '3 / 4',
    enTitle: 'Entry 3 · Goat’s Blood Sprinkling',
    enSub: 'Same 1 + 7 pattern inside the Devir, then on the Paroches and Golden Altar (Yoma 5:4)',
    heTitle: 'כניסה שלישית · הזאות מדם השעיר',
    heSub: 'אחת למעלה ושבע למטה בדביר, ואחר כך על הפרוכת ומזבח הזהב (יומא ה, ד)',
  },
  {
    stageId: 'retrieve_vessels',
    num: '4 / 4',
    enTitle: 'Entry 4 · Retrieving Kaf & Machtah',
    enSub: 'Final entry in white linen after evening offerings to remove ladle and pan (Yoma 7:4)',
    heTitle: 'כניסה רביעית · הוצאת כף ומחתה',
    heSub: 'כניסה אחרונה בבגדי לבן להוצאת הכף והמחתה (יומא ז, ד)',
  },
];

const fmtCm = (v: number): string => String(Math.round(v * 10) / 10);
const fmtYi = (tpl: string, ...args: readonly (string | number)[]): string =>
  tpl.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? ''));

function svgAmahTraksin(lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {
  const isHe = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  const amahCm = fmtCm(AMAH_STANDARDS[amahStandard].meters * 100);
  const etzba3Cm = fmtCm((AMAH_STANDARDS[amahStandard].meters * 100 * 3) / 24);
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${yi?.traksinAria ?? (isHe ? 'תרשים אמה טרקסין מול פרוכת אחת' : 'Amah Traksin plan comparison')}">
    <defs>
      <marker id="tbGoldArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <!-- Left panel: Josephus Single Veil -->
    <rect x="6" y="8" width="178" height="168" rx="8" fill="rgba(22,19,16,0.75)" stroke="rgba(214,179,106,0.28)"/>
    <text x="95" y="25" text-anchor="middle" fill="#e8d7b2" font-size="10.5" font-weight="600">${yi?.singleVeilTitle ?? (isHe ? 'פרוכת אחת (יוספוס)' : 'Single Veil (Josephus)')}</text>
    <rect x="20" y="38" width="150" height="114" fill="rgba(214,179,106,0.08)" stroke="#9a835a" stroke-width="1.5"/>
    <line x1="95" y1="38" x2="95" y2="152" stroke="#5378b5" stroke-width="3.5" stroke-dasharray="6 3"/>
    <circle cx="52" cy="95" r="7" fill="rgba(228,195,120,0.35)" stroke="#f3c96b" stroke-width="1.2"/>
    <text x="52" y="114" text-anchor="middle" fill="#e6dac2" font-size="10">${yi?.holyOfHolies ?? (isHe ? 'קודש הקודשים' : 'Holy of Holies')}</text>
    <text x="135" y="98" text-anchor="middle" fill="#e6dac2" font-size="10">${yi?.heichal ?? (isHe ? 'היכל' : 'Heichal')}</text>
    <text x="95" y="168" text-anchor="middle" fill="#c9bca4" font-size="9.5">${yi?.singleVeilSub ?? (isHe ? 'מחיצה אחת (מלחמות ה, ה)' : 'Single curtain (War 5.5.5)')}</text>

    <!-- Right panel: Mishnah Yoma 5:1 Two Offset Curtains -->
    <rect x="194" y="8" width="220" height="168" rx="8" fill="rgba(28,22,15,0.88)" stroke="rgba(243,201,107,0.55)"/>
    <text x="304" y="25" text-anchor="middle" fill="#f3c96b" font-size="9.6" font-weight="600">${yi?.amahTraksinTitle ?? (isHe ? 'אמה טרקסין · שתי פרוכות (יומא ה, א)' : 'Amah Traksin · 2 Curtains (Yoma 5:1)')}</text>
    <rect x="208" y="38" width="192" height="114" fill="rgba(243,201,107,0.09)" stroke="#c7a562" stroke-width="1.5"/>
    <!-- 1-amah corridor shading -->
    <rect x="292" y="39" width="24" height="112" fill="rgba(243,201,107,0.14)"/>
    <!-- Inner (West) Paroches: open at North (top) -->
    <line x1="292" y1="68" x2="292" y2="152" stroke="#4f74b3" stroke-width="4"/>
    <circle cx="292" cy="68" r="3.2" fill="#f3c96b"/>
    <!-- Outer (East) Paroches: open at South (bottom) -->
    <line x1="316" y1="38" x2="316" y2="122" stroke="#8e3b46" stroke-width="4"/>
    <circle cx="316" cy="122" r="3.2" fill="#f3c96b"/>
    <!-- Even HaShtiyah (3 etzbaos / 6 cm) -->
    <rect x="236" y="84" width="20" height="22" rx="4" fill="rgba(220,204,175,0.42)" stroke="#f3c96b" stroke-width="1.3"/>
    <!-- Glowing Z-Path -->
    <path d="M 384 95 L 334 136 L 304 136 L 304 54 L 274 54 L 258 88" fill="none" stroke="#f3c96b" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#tbGoldArr)"/>
    <text x="246" y="120" text-anchor="middle" fill="#f0e4cc" font-size="9.2">${yi
      ? `<tspan x="246" dy="0">${yi.evenHaShtiyah}</tspan><tspan x="246" dy="11.5">${fmtYi(yi.evenHaShtiyahCm, `<tspan direction="ltr">${etzba3Cm}</tspan>`)}</tspan>`
      : isHe
        ? `<tspan x="246" dy="0">אבן השתייה</tspan><tspan x="246" dy="11.5">(<tspan direction="ltr">${etzba3Cm}</tspan> ס״מ)</tspan>`
        : `<tspan x="246" dy="0">Even HaShtiyah</tspan><tspan x="246" dy="11.5">(${etzba3Cm} cm)</tspan>`}</text>
    <text x="364" y="68" text-anchor="middle" fill="#e6dac2" font-size="10">${yi?.heichal ?? (isHe ? 'היכל' : 'Heichal')}</text>
    <text x="304" y="168" text-anchor="middle" fill="#f3c96b" font-size="9.5">${yi
      ? fmtYi(yi.traksinFooter, `<tspan direction="ltr">${amahCm}</tspan>`)
      : isHe ? `דרום ← אמה (<tspan direction="ltr">${amahCm}</tspan> ס״מ) ← צפון` : `South → 1 amah (${amahCm} cm) → North`}</text>
  </svg>`;
}

function svgBayisRishon(lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {
  const isHe = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  const amahCm = fmtCm(AMAH_STANDARDS[amahStandard].meters * 100);
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${yi?.rishonAria ?? (isHe ? 'תרשים בית ראשון · קיר אמה טרקסין, ארון וכרובים' : 'First Temple plan · solid Amah Traksin wall, Aron and Cheruvim')}">
    <defs>
      <marker id="tbRishonArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <rect x="6" y="8" width="408" height="168" rx="8" fill="rgba(26,21,15,0.86)" stroke="rgba(243,201,107,0.48)"/>
    <text x="210" y="25" text-anchor="middle" fill="#f3c96b" font-size="10.4" font-weight="600">${yi?.rishonTitle ?? (isHe ? 'בית ראשון · קיר אמה טרקסין וגובה שלושים אמה (מלכים א ו, ב–טז)' : 'First Temple · Solid 1-Amah Partition Wall · 30 Amos Tall (Melachim I 6:2–16)')}</text>
    <!-- Sanctuary shell: Devir (20×20) west, Heichal (40×20) east -->
    <rect x="34" y="42" width="352" height="106" fill="rgba(243,201,107,0.08)" stroke="#c7a562" stroke-width="2"/>
    <!-- Solid 1-amah cedar-and-gold partition wall (Amah Traksin) with central folding doorway -->
    <rect x="150" y="42" width="12" height="40" fill="#a86d3f" stroke="#f3c96b" stroke-width="1"/>
    <rect x="150" y="108" width="12" height="40" fill="#a86d3f" stroke="#f3c96b" stroke-width="1"/>
    <line x1="156" y1="82" x2="156" y2="108" stroke="#f3c96b" stroke-width="2" stroke-dasharray="4 3"/>
    <!-- Olivewood Cheruvim wings spanning 20 amos (schematic plan bars) -->
    <rect x="60" y="54" width="66" height="10" rx="3" fill="rgba(222,184,92,0.52)" stroke="#f3c96b" stroke-width="1"/>
    <rect x="60" y="126" width="66" height="10" rx="3" fill="rgba(222,184,92,0.52)" stroke="#f3c96b" stroke-width="1"/>
    <!-- Aron HaBris centered in the Devir -->
    <rect x="78" y="80" width="30" height="30" rx="2" fill="rgba(243,201,107,0.45)" stroke="#f3c96b" stroke-width="1.6"/>
    <text x="93" y="98" text-anchor="middle" fill="#fff2cf" font-size="8.6" font-weight="600">${yi?.aron ?? (isHe ? 'ארון' : 'Aron')}</text>
    <text x="93" y="73" text-anchor="middle" fill="#e8d7b2" font-size="8.6">${yi?.olivewoodCheruvim ?? (isHe ? 'כרובים מעץ שמן' : 'Olivewood Cheruvim')}</text>
    <text x="93" y="144" text-anchor="middle" fill="#e6dac2" font-size="8.8">${yi?.devirSize ?? (isHe ? 'דביר · כ׳ × כ׳ אמה' : 'Devir · 20 × 20 amos')}</text>
    <!-- Golden path entering straight along the central axis -->
    <path d="M 358 95 L 120 95" fill="none" stroke="#f3c96b" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#tbRishonArr)"/>
    <!-- Golden Altar in the Heichal -->
    <rect x="242" y="88" width="14" height="14" rx="2" fill="rgba(214,179,106,0.42)" stroke="#f3c96b" stroke-width="1"/>
    <text x="275" y="72" text-anchor="middle" fill="#e6dac2" font-size="10">${yi?.heichalSize ?? (isHe ? 'היכל · מ׳ × כ׳ אמה' : 'Heichal · 40 × 20 amos')}</text>
    <text x="249" y="118" text-anchor="middle" fill="#d8c8a8" font-size="8.5">${yi?.incenseAltar ?? (isHe ? 'מזבח הזהב' : 'Incense Altar')}</text>
    <text x="210" y="166" text-anchor="middle" fill="#f3c96b" font-size="9.4">${yi
      ? fmtYi(yi.rishonFooter, `<tspan direction="ltr">${amahCm}</tspan>`)
      : isHe ? `קיר ארז מצופה זהב בעובי אמה אחת (<tspan direction="ltr">${amahCm}</tspan> ס״מ) · דלתות דביר במרכז` : `Cedar & gold partition wall, 1 amah (${amahCm} cm) thick · central Devir doorway`}</text>
  </svg>`;
}

export function svgTentCutaway(lang: Lang, era: 'mishkan' | 'shiloh' | 'givon', amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {
  const isHe = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  const isShiloh = era === 'shiloh';
  const amahCm = fmtCm(AMAH_STANDARDS[amahStandard].meters * 100);
  const title = era === 'givon' ? (getLocaleContent(lang)?.eras.givon?.name ?? TEMPLE_ERA_MAP.givon[baseLang(lang)].name) : isShiloh
    ? (yi?.shilohSvgTitle ?? (isHe ? 'משכן שילה · בית אבנים ויריעות · פרוכת אחת' : 'Shiloh · Stone Enclosure & Woven Roof · Single Paroches'))
    : (yi?.mishkanSvgTitle ?? (isHe ? 'המשכן · קרשי שיטים ופרוכת אחת (שמות כו)' : 'Mishkan · Acacia Kerashim & Single Paroches (Shemos 26)'));
  const footer = isShiloh
    ? (yi ? fmtYi(yi.shilohSvgFooter, `<tspan direction="ltr">${amahCm}</tspan>`) : isHe ? `קיר אבנים נמוך ללא תקרה קשיחה · יריעות מלמעלה · אמה = <tspan direction="ltr">${amahCm}</tspan> ס״מ` : `Low stone walls covered by woven Yerios · 1 amah = ${amahCm} cm`)
    : (yi ? fmtYi(yi.mishkanSvgFooter, `<tspan direction="ltr">${amahCm}</tspan>`) : isHe ? `קרשי שיטים מצופי זהב בגובה עשר אמות · פרוכת אחת · אמה = <tspan direction="ltr">${amahCm}</tspan> ס״מ` : `Gold-overlaid acacia Kerashim, 10 amos high · single Paroches · 1 amah = ${amahCm} cm`);
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${title}">
    <defs>
      <marker id="tbTentArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <rect x="6" y="8" width="408" height="168" rx="8" fill="rgba(26,21,15,0.86)" stroke="rgba(243,201,107,0.45)"/>
    <text x="210" y="25" text-anchor="middle" fill="#f3c96b" font-size="10.2" font-weight="600">${title}</text>
    <!-- Enclosure: stone in Shiloh, gilded acacia Kerashim in Mishkan -->
    <rect x="40" y="46" width="340" height="98" fill="${isShiloh ? 'rgba(190,174,144,0.12)' : 'rgba(243,201,107,0.09)'}" stroke="${isShiloh ? '#b6a382' : '#d6b36a'}" stroke-width="${isShiloh ? '5' : '3.5'}"/>
    <!-- Single woven Paroches on 4 acacia pillars -->
    <line x1="154" y1="46" x2="154" y2="144" stroke="#4f74b3" stroke-width="4" stroke-dasharray="7 3"/>
    ${[56, 82, 108, 134].map((cy) => `<circle cx="154" cy="${cy}" r="3.4" fill="#f3c96b"/>`).join('')}
    <!-- Eastern entrance: 5 Masach pillars (Mishkan) or stone doorway (Shiloh) -->
    ${isShiloh
      ? '<line x1="380" y1="74" x2="380" y2="116" stroke="#221c15" stroke-width="6"/>'
      : [56, 75.5, 95, 114.5, 134].map((cy) => `<circle cx="380" cy="${cy}" r="3.1" fill="#d6b36a"/>`).join('')}
    ${era === 'givon' ? '' : `<!-- Aron HaBris + Kapores -->
    <rect x="78" y="80" width="34" height="30" rx="2" fill="rgba(243,201,107,0.44)" stroke="#f3c96b" stroke-width="1.6"/>
    <text x="95" y="98" text-anchor="middle" fill="#fff2cf" font-size="8.6" font-weight="600">${yi?.aron ?? (isHe ? 'ארון' : 'Aron')}</text>`}
    <text x="95" y="128" text-anchor="middle" fill="#e6dac2" font-size="8.6">${yi?.holyOfHolies ?? (isHe ? 'קודש הקודשים' : 'Kodesh HaKodashim')}</text>
    ${era === 'givon' ? '' : `<text x="95" y="69" text-anchor="middle" fill="#d8c8a8" font-size="8.4">${yi?.kaporesCheruvim ?? (isHe ? 'כפורת וכרובים' : 'Kapores & Cheruvim')}</text>`}
    <!-- Golden route passing straight around Incense Altar -->
    <path d="M 358 84 L 250 84 L 122 95" fill="none" stroke="#f3c96b" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#tbTentArr)"/>
    <rect x="242" y="96" width="14" height="14" rx="2" fill="rgba(214,179,106,0.42)" stroke="#f3c96b" stroke-width="1"/>
    <text x="275" y="69" text-anchor="middle" fill="#e6dac2" font-size="10">${yi?.kodeshSize ?? (isHe ? 'קודש · כ׳ × י׳ אמה' : 'Kodesh · 20 × 10 amos')}</text>
    <text x="249" y="124" text-anchor="middle" fill="#d8c8a8" font-size="8.5">${yi?.incenseAltar ?? (isHe ? 'מזבח הזהב' : 'Incense Altar')}</text>
    <text x="210" y="166" text-anchor="middle" fill="#f3c96b" font-size="9.2">${footer}</text>
  </svg>`;
}

function svgMishkanLayers(lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {
  const isHe = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  const amahCm = fmtCm(AMAH_STANDARDS[amahStandard].meters * 100);
  const title = yi?.layersSvgTitle ?? (isHe ? 'ארבעת כיסויי המשכן · חתך רוחב (שמות כו, א–יד)' : 'Mishkan Four Coverings · Cross-Section (Shemos 26:1–14)');
  const aria = yi?.layersAria ?? (isHe ? 'חתך רוחב של ארבע שכבות הכיסוי על קרשי המשכן והאדנים' : 'Cross-section of the four stacked Mishkan coverings over the boards and sockets');
  const layer4 = yi?.layer4Label ?? (isHe ? '4 · עורות תחשים (גג)' : '4 · Tachash skins (roof)');
  const layer3 = yi?.layer3Label ?? (isHe ? '3 · עורות אילים מאדמים (גג)' : '3 · Red ram skins (roof)');
  const layer2 = yi?.layer2Label ?? (isHe ? '2 · יריעות עזים · אמה למטה מכל צד' : '2 · Goat hair · 1 amah lower');
  const layer1 = yi?.layer1Label ?? (isHe ? '1 · יריעות המשכן · 2 אמות מעל הארץ' : '1 · Yeri’os · 2 amos above ground');
  const sockets = yi?.layerSocketsLabel ?? (isHe ? 'קרשי זהב (10 אמות) באדני כסף (אמה)' : 'Gilded boards (10 amos) in silver sockets (1 amah)');
  const footer = yi
    ? fmtYi(yi.layersSvgFooter, `<tspan direction="ltr">${amahCm}</tspan>`)
    : isHe
      ? `בתצוגה הרגילה כל ארבע השכבות פרושות בסימטריה · אמה = <tspan direction="ltr">${amahCm}</tspan> ס״מ`
      : `Normal view drapes all 4 layers symmetrically · 1 amah = ${amahCm} cm`;
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${aria}">
    <rect x="6" y="8" width="408" height="168" rx="8" fill="rgba(26,21,15,0.86)" stroke="rgba(243,201,107,0.45)"/>
    <text x="210" y="25" text-anchor="middle" fill="#f3c96b" font-size="10.2" font-weight="600">${title}</text>
    <!-- Left cross-section frame (center x = 115) -->
    <rect x="18" y="34" width="194" height="118" rx="5" fill="rgba(16,13,9,0.55)" stroke="rgba(214,179,106,0.22)"/>
    <!-- Ground line -->
    <line x1="34" y1="130" x2="196" y2="130" stroke="#8f7854" stroke-width="1.5"/>
    <!-- Left & Right gilded Kerashim + silver Adonim -->
    <rect x="58" y="64" width="10" height="58" fill="#d9ad4d" stroke="#f3c96b" stroke-width="1"/>
    <rect x="162" y="64" width="10" height="58" fill="#d9ad4d" stroke="#f3c96b" stroke-width="1"/>
    <rect x="56" y="122" width="14" height="8" fill="#cfd3d9" stroke="#f2f4f7" stroke-width="0.9"/>
    <rect x="160" y="122" width="14" height="8" fill="#cfd3d9" stroke="#f2f4f7" stroke-width="0.9"/>
    <!-- Layer 1: Yeri'os HaMishkan (stops 2 amos above ground -> y=114) -->
    <path d="M 50 114 L 50 58 L 180 58 L 180 114" fill="none" stroke="#5378b5" stroke-width="3.8"/>
    <!-- Layer 2: Goat hair (stops 1 amah above ground at socket tops -> y=122) -->
    <path d="M 41 122 L 41 51 L 189 51 L 189 122" fill="none" stroke="#8b6f4e" stroke-width="3.8"/>
    <!-- Layer 3: Red ram skins (roof) -->
    <path d="M 35 45 L 195 45" stroke="#a63c32" stroke-width="4.2" stroke-linecap="round"/>
    <!-- Layer 4: Tachash skins (roof top) -->
    <path d="M 35 39 L 195 39" stroke="#6f7e91" stroke-width="4.2" stroke-linecap="round"/>
    <!-- Interior height ticks -->
    <line x1="78" y1="114" x2="78" y2="130" stroke="#8fb0e0" stroke-width="1" stroke-dasharray="2 2"/>
    <line x1="152" y1="122" x2="152" y2="130" stroke="#cfd3d9" stroke-width="1" stroke-dasharray="2 2"/>
    <text x="115" y="144" text-anchor="middle" fill="#f3e1b6" font-size="6.8">${sockets}</text>
    <!-- Right 4-row color-coded legend (all labels centered at x = 316 for RTL/LTR parity) -->
    <rect x="220" y="39" width="184" height="22" rx="4" fill="rgba(111,126,145,0.16)" stroke="rgba(111,126,145,0.55)" stroke-width="0.9"/>
    <circle cx="229" cy="50" r="3.4" fill="#6f7e91"/>
    <text x="316" y="53" text-anchor="middle" fill="#dce3ed" font-size="7.6">${layer4}</text>
    <rect x="220" y="67" width="184" height="22" rx="4" fill="rgba(166,60,50,0.16)" stroke="rgba(166,60,50,0.55)" stroke-width="0.9"/>
    <circle cx="229" cy="78" r="3.4" fill="#a63c32"/>
    <text x="316" y="81" text-anchor="middle" fill="#f0b6af" font-size="7.6">${layer3}</text>
    <rect x="220" y="95" width="184" height="22" rx="4" fill="rgba(139,111,78,0.18)" stroke="rgba(139,111,78,0.62)" stroke-width="0.9"/>
    <circle cx="229" cy="106" r="3.4" fill="#8b6f4e"/>
    <text x="316" y="109" text-anchor="middle" fill="#e6cfa9" font-size="7.4">${layer2}</text>
    <rect x="220" y="123" width="184" height="22" rx="4" fill="rgba(83,120,181,0.18)" stroke="rgba(83,120,181,0.62)" stroke-width="0.9"/>
    <circle cx="229" cy="134" r="3.4" fill="#5378b5"/>
    <text x="316" y="137" text-anchor="middle" fill="#c3d7f5" font-size="7.4">${layer1}</text>
    <text x="210" y="166" text-anchor="middle" fill="#f3c96b" font-size="9.0">${footer}</text>
  </svg>`;
}

function svgHuldahSection(lang: Lang): string {
  const isHe = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${yi
    ? fmtYi(yi.huldahAria, HULDAH_RISE_EXISTING_M, HULDAH_RISE_RECONSTRUCTED_M)
    : isHe ? `חתך סכמטי של מנהרות שערי חולדה · עלייה אנכית מודלית של ${HULDAH_RISE_EXISTING_M} עד ${HULDAH_RISE_RECONSTRUCTED_M} מטר` : `Schematic Huldah Gates tunnel section, ${HULDAH_RISE_EXISTING_M} to ${HULDAH_RISE_RECONSTRUCTED_M} m modeled vertical rise`}">
    <defs>
      <marker id="tbClimbArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <rect x="6" y="8" width="408" height="168" rx="8" fill="rgba(22,19,16,0.82)" stroke="rgba(214,179,106,0.35)"/>
    <text x="210" y="25" text-anchor="middle" fill="#f3c96b" font-size="10.5" font-weight="600">${yi
      ? fmtYi(yi.huldahTitle, HULDAH_RISE_EXISTING_M, HULDAH_RISE_RECONSTRUCTED_M)
      : isHe ? `חתך שערי חולדה · עלייה של ${HULDAH_RISE_EXISTING_M} עד ${HULDAH_RISE_RECONSTRUCTED_M} מ׳ תחת הסטיו המלכותי` : `Huldah Gates Tunnel Section · ${HULDAH_RISE_EXISTING_M}–${HULDAH_RISE_RECONSTRUCTED_M} m Rise Beneath the Royal Stoa`}</text>
    <!-- Royal Stoa columns on top of Southern Wall -->
    <rect x="132" y="38" width="128" height="22" fill="rgba(214,179,106,0.18)" stroke="#c7a562" stroke-width="1.2"/>
    <line x1="150" y1="38" x2="150" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="176" y1="38" x2="176" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="202" y1="38" x2="202" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="228" y1="38" x2="228" y2="60" stroke="#c7a562" stroke-width="2"/>
    <text x="196" y="53" text-anchor="middle" fill="#f5e9ce" font-size="10">${yi?.royalStoa ?? (isHe ? 'הסטיו המלכותי' : 'Royal Stoa')}</text>
    <!-- Herodian retaining platform fill -->
    <path d="M 132 60 L 360 60 L 360 152 L 132 152 Z" fill="rgba(166,143,108,0.22)" stroke="#9a835a" stroke-width="1.3"/>
    <!-- Vaulted ascending subterranean tunnel carved through platform -->
    <path d="M 132 132 L 265 110 L 330 60 L 352 60 L 278 128 L 132 148 Z" fill="rgba(18,14,10,0.92)" stroke="#f3c96b" stroke-width="1.3"/>
    <!-- Pilgrim climb arrow -->
    <path d="M 105 142 L 148 139 L 268 119 L 336 67" fill="none" stroke="#f3c96b" stroke-width="2.1" stroke-dasharray="5 3" marker-end="url(#tbClimbArr)"/>
    <!-- Southern Steps + Stepped Mikvaos at left -->
    <path d="M 22 152 L 56 152 L 56 144 L 84 144 L 84 136 L 132 136 L 132 152 Z" fill="rgba(185,165,130,0.34)" stroke="#b39a70"/>
    <rect x="28" y="143" width="22" height="9" fill="rgba(78,150,185,0.55)" stroke="#7cc2e0" stroke-width="1"/>
    <!-- Dimension callout: vertical rise (not tunnel length), existing and reconstructed -->
    <line x1="366" y1="60" x2="366" y2="146" stroke="#d8c8a8" stroke-width="1" stroke-dasharray="2 2"/>
    <text x="390" y="88" text-anchor="middle" fill="#f3c96b" font-size="10.2" font-weight="600">${isHe ? `${HULDAH_RISE_EXISTING_M} מ׳` : `${HULDAH_RISE_EXISTING_M} m`}</text>
    <text x="390" y="99" text-anchor="middle" fill="#e6dac2" font-size="8.2">${yi?.existingLabel ?? (isHe ? 'קיים' : 'existing')}</text>
    <text x="390" y="116" text-anchor="middle" fill="#f3c96b" font-size="10.2" font-weight="600">${isHe ? `כ־${HULDAH_RISE_RECONSTRUCTED_M} מ׳` : `≈${HULDAH_RISE_RECONSTRUCTED_M} m`}</text>
    <text x="390" y="127" text-anchor="middle" fill="#e6dac2" font-size="8">${yi?.reconstructedLabel ?? (isHe ? 'משוחזר' : 'reconstructed')}</text>
    <text x="390" y="139" text-anchor="middle" fill="#c9bca4" font-size="7.8">${yi?.verticalRiseLabel ?? (isHe ? 'גובה אנכי' : 'vertical rise')}</text>
    <text x="58" y="128" text-anchor="middle" fill="#e6dac2" font-size="9.5">${yi?.mikvaosAndSteps ?? (isHe ? 'מקוואות ומעלות' : 'Mikva’os & Steps')}</text>
    <text x="236" y="147" text-anchor="middle" fill="#f0e4cc" font-size="9">${yi?.vaultedTunnel ?? (isHe ? 'מנהרה מקומרת' : 'Vaulted Tunnel')}</text>
    <text x="338" y="53" text-anchor="middle" fill="#f0e4cc" font-size="10">${yi?.templePlaza ?? (isHe ? 'רחבת הר הבית' : 'Temple Plaza')}</text>
    <text x="210" y="169" text-anchor="middle" fill="#c9bca4" font-size="9.5">${yi?.huldahFooter ?? (isHe ? 'מקוואות ← שער חולדה ← מנהרה עולה ← רחבת הר הבית (סכמטי)' : 'Mikva’os → Huldah Gate → rising tunnel → Temple Plaza (schematic)')}</text>
  </svg>`;
}

// Middos 4:6, Rambam's Peirush HaMishnah (fol. 294r) and Hilchos Beis HaBechirah 4:3.
// Read downwards from the blade. The schematic and the section share the same heights.
const DILFA = { kind: 'void', height: 2, en: 'Beis Dilfa · hollow drainage space', he: 'בית דלפה · חלל לניקוז מים' } as const;
const TIKRAH = { kind: 'beams', height: 1, en: 'Tikrah · cedar beams', he: 'תקרה · קורות ארז' } as const;
const STACK = [
  { kind: 'blade', height: 1, en: 'Koleh Orev · iron blade sharp as a sword', he: 'כלה עורב · להב ברזל חד כחרב' },
  { kind: 'parapet', height: 3, en: 'Ma’akeh · parapet', he: 'מעקה · גדר הגג' },
  { kind: 'lime', height: 1, en: 'Ma’azivah · plaster and stone roof', he: 'מעזיבה · גג של טיח ואבן' },
  TIKRAH,
  DILFA,
  { kind: 'cornice', height: 1, en: 'Kiyor · carved cornice', he: 'כיור · כרכוב מגולף' },
  { kind: 'upper', height: 40, en: 'Aliyah · upper chamber', he: 'עלייה · החדר העליון' },
  { kind: 'lime', height: 1, en: 'Ma’azivah · upper floor plaster', he: 'מעזיבה · טיח רצפת העלייה' },
  TIKRAH,
  DILFA,
  { kind: 'cornice', height: 1, en: 'Kiyor · frieze above the gilded ceiling', he: 'כיור · עיטור מגולף מעל תקרת הזהב' },
  { kind: 'hall', height: 40, en: 'Heichal · Sanctuary hall', he: 'היכל · הקודש' },
  { kind: 'base', height: 6, en: 'Otem · solid stone podium', he: 'אוטם · מסד אבן מלא' },
] as const;
const STACK_BASE = ERA_LAYOUT.bayis_sheni.levels.kohanim;
const STACK_HEIGHT = STACK.reduce((total, layer) => total + layer.height, 0);

const STACK_YI_KEYS = [
  'stack_blade', 'stack_parapet', 'stack_lime_roof', 'stack_beams', 'stack_void',
  'stack_cornice_upper', 'stack_upper', 'stack_lime_upper', 'stack_beams', 'stack_void',
  'stack_cornice_lower', 'stack_hall', 'stack_base',
] as const;

function stackPanel(lang: Lang, era: TempleEraId | null): string {
  const he = baseLang(lang) === 'he';
  const yi = getLocaleContent(lang)?.cutaway;
  // A true-scale elevation beside expanded rows keeps the one-amah details legible.
  const colors = {
    blade: '#aab4c1', parapet: '#dbc9a8', lime: '#fff3d8', beams: '#bc7855', void: '#72d9fa',
    cornice: '#eeb957', upper: '#927f68', hall: '#b48939', base: '#d1be9a',
  };
  let top = 0;
  const rows = STACK.map((layer, i) => {
    const y = i * 18;
    const gap = layer.kind === 'void';
    const color = gap ? colors.void : '#f0e4cc';
    const band = top;
    top += layer.height;
    const text = yi?.[STACK_YI_KEYS[i]!] ?? layer[baseLang(lang)];
    return `<g>
      <rect x="${he ? 361 : 1}" y="${band * 2.34}" width="28" height="${layer.height * 2.34}" fill="${colors[layer.kind]}" stroke="#231e19" stroke-width=".5"/>
      <rect x="${he ? 0 : 35}" y="${y}" width="355" height="17" rx="2" fill="${gap ? '#153e4e' : '#241f19'}"/>
      <text x="${he ? 348 : 42}" y="${y + 13}" fill="${color}" font-weight="${gap ? 700 : 500}">${text}</text>
      <text x="${he ? 17 : 373}" y="${y + 13}" fill="${gap ? color : '#f3c96b'}" text-anchor="middle" font-weight="700">${layer.height}</text>
    </g>`;
  }).join('');
  const source = yi?.stackSource ?? (he
    ? 'מידות ד, ו · פירוש המשנה לרמב״ם שם · הלכות בית הבחירה ד, ג'
    : 'Middos 4:6 · Rambam, Peirush HaMishnah (294r) · Hilchos Beis HaBechirah 4:3');
  const explanation = yi?.stackExplanation ?? (he
    ? 'בכל קומה הותירו בין שתי התקרות חלל בגובה שתי אמות. מי גשמים שחדרו מלמעלה נאספו בבית דלפה כדי שלא יטפטפו להיכל.'
    : 'Each two-amah gap between ceilings caught rainwater seeping through from above, keeping it from dripping into the Sanctuary.');
  const third = yi?.stackThirdNote ?? (he
    ? 'יחזקאל אינו מפרט את גובה ההיכל. מאה האמות כאן הן לפי מידות ד, ו והלכות בית הבחירה ד, ג (ראו שם א, ד).'
    : 'Yechezkel does not specify the Sanctuary’s height. The 100 amos here follow Middos 4:6 and Hilchos Beis HaBechirah 4:3 (see 1:4).');
  return `<svg class="cutaway-svg" viewBox="0 0 390 234" role="img" font-size="12.5" direction="${he ? 'rtl' : 'ltr'}"
    aria-label="${STACK.map((l, i) => (yi?.[STACK_YI_KEYS[i]!] ?? l[baseLang(lang)]) + ' · ' + l.height).join(', ')}">${rows}</svg>
    <p class="cutaway-note">${explanation}</p>
    ${era === 'bayis_shlishi' ? `<p class="cutaway-note">${third}</p>` : ''}
    <p class="cutaway-note">${source}</p>`;
}

// Pull the section just beyond the south wall (z = 35) so the intact lower
// rooms cannot mask it. The elevated sightline clears the Azarah wall at z = 67.5.
const SECTION_X = -100;
const SECTION_Z = 38;
function buildStackSection(): THREE.Group {
  const section = new THREE.Group();
  section.name = 'bayis-sheni-100-amos';
  section.position.set(SECTION_X * AMAH, 0, SECTION_Z * AMAH);
  section.scale.setScalar(AMAH);
  type Finish = 'limestone' | 'gold' | 'cedar' | 'lime' | 'iron' | 'water';
  const parts: Record<Finish, THREE.BufferGeometry[]> = {
    limestone: [], gold: [], cedar: [], lime: [], iron: [], water: [],
  };
  const block = (finish: Finish, x0: number, x1: number, y0: number, y1: number, z0 = -1, z1 = 1): void => {
    const box = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    parts[finish].push(box.toNonIndexed().translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    box.dispose();
  };
  let y = STACK_BASE + STACK_HEIGHT;
  for (const { kind, height } of STACK) {
    const top = y;
    y -= height;
    switch (kind) {
      case 'blade': {
        // Continuous wrought-iron strip with a triangular, sword-sharp edge.
        const edge = new THREE.Shape().moveTo(-0.14, y).lineTo(0.14, y).lineTo(0, top).closePath();
        parts.iron.push(new THREE.ExtrudeGeometry(edge, { depth: 24, bevelEnabled: false })
          .rotateY(Math.PI / 2).translate(-12, 0, 0));
        break;
      }
      case 'parapet':
        block('limestone', -12, 12, y, top - 0.4, -0.65, 0.65);
        block('limestone', -12, 12, top - 0.4, top);
        break;
      case 'lime':
        block('lime', -12, 12, y, top);
        break;
      case 'beams':
        for (let x = -12; x < 12; x += 2) block('cedar', x, x + 1.94, y, top);
        break;
      case 'void':
        // Only the end bearers carry the joists. Leave the centre open right through.
        block('limestone', -12, -10, y, top);
        block('limestone', 10, 12, y, top);
        // 0.02 amah vertical clearance prevents z-fighting against the cornice top directly below.
        block('water', -10, 10, y + 0.02, y + 0.075);
        break;
      case 'cornice':
        block('gold', -12, 12, y, y + 0.22);
        block('limestone', -12, 12, y + 0.22, top, -1, 0.68);
        for (let x = -12; x < 12; x++) block('gold', x + 0.15, x + 0.85, y + 0.22, top - 0.12, 0.68, 1);
        break;
      case 'hall':
      case 'upper': {
        // The section cuts across the full 20-amah opening. Turn the gold
        // lining round the exposed edges of the lower hall.
        for (const side of [-1, 1]) {
          const mid = side * 11;
          block('limestone', mid - 1, mid + 1, y, top, -1, 0.82);
          for (let course = y; course < top; course += 2) {
            block(kind === 'hall' ? 'gold' : 'limestone', mid - 1, mid + 1, course, course + 1.96, 0.82, 1);
          }
          if (kind === 'hall') block('gold', side * 9.94 - 0.06, side * 9.94 + 0.06, y, top);
        }
        break;
      }
      case 'base':
        block('limestone', -12, 12, y, top, -1, 0.8);
        for (let row = 0; row < 3; row++) {
          for (let x = -12 - 3 * (row % 2); x < 12; x += 6) {
            block('limestone', Math.max(x, -12), Math.min(x + 5.94, 12), y + row * 2, y + row * 2 + 1.94, 0.8, 1);
          }
        }
        break;
    }
  }
  const batch = (finish: Finish, color: number, roughness: number, metalness = 0): void => {
    const capOffset = finish === 'water' || finish === 'gold' || finish === 'lime';
    const material = new THREE.MeshStandardMaterial({
      color, roughness, metalness, side: THREE.FrontSide,
      ...(capOffset ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } : {}),
    });
    material.name = 'section-' + finish;
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    const mesh = new THREE.Mesh(mergeGeometries(parts[finish], false)!, material);
    for (const part of parts[finish]) part.dispose();
    section.add(mesh);
  };
  batch('limestone', 0xd1b990, 0.86);
  batch('gold', 0xf3b538, 0.33, 0.72);
  batch('cedar', 0x8c4827, 0.8);
  batch('lime', 0xfff6df, 0.94);
  batch('iron', 0x444952, 0.32, 0.75);
  batch('water', 0x69b8ce, 0.12, 0.12);
  return section;
}

export function createSanctuaryCutaway(
  uiContainer: HTMLElement,
  callbacks: SanctuaryCutawayCallbacks,
): SanctuaryCutawayController {
  const group = new THREE.Group();
  group.name = 'sanctuary-cutaway-path';
  group.visible = false;

  const pathMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-path',
    color: 0xf6cf6b,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const nodeMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-nodes',
    color: 0xffe59a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const pulseMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-pulse',
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });

  const nodeGeo = new THREE.RingGeometry(0.18, 0.34, 20);
  nodeGeo.rotateX(-Math.PI / 2);
  const pulseGeo = new THREE.SphereGeometry(0.13, 12, 10);
  const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
  pulseMesh.renderOrder = 6;
  group.add(pulseMesh);

  let curve: THREE.CatmullRomCurve3 | null = null;
  let tubeMesh: THREE.Mesh | null = null;
  let nodesMesh: THREE.InstancedMesh | null = null;
  let builtEra: TempleEraId | null = null;
  let builtEvenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center';

  const hiddenRoofs: { object: THREE.Object3D; prev: boolean }[] = [];
  const cutawayLayers: THREE.Object3D[] = [];
  const defaultTabForEra = (era: TempleEraId): CutawayTab =>
    era === 'bayis_shlishi' ? 'stack' : 'traksin';

  let active = false;
  let hudHidden = false;
  let currentLang: Lang = 'en';
  let currentAmah: AmahStandardId = 'rav_chaim_naeh';
  let currentTab: CutawayTab = 'traksin';
  let returnFocus: HTMLElement | null = null;
  let disposed = false;
  let section: THREE.Group | undefined;

  const isVisibleFocusable = (el: HTMLElement | null): el is HTMLElement =>
    !!el && el.isConnected && el !== document.body && el.getClientRects().length > 0
    && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';

  const restoreFocus = (): void => {
    const back = returnFocus;
    returnFocus = null;
    if (isVisibleFocusable(back)) {
      back.focus({ preventScroll: true });
      return;
    }
    for (const sel of ['[data-open="study"]', '[data-ref="guide"]', '[data-ref="more"]']) {
      const candidate = document.querySelector<HTMLElement>(sel);
      if (isVisibleFocusable(candidate)) {
        candidate.focus({ preventScroll: true });
        return;
      }
    }
  };

  const syncSection = (): void => {
    const showStack = active && builtEra === 'bayis_sheni' && currentTab === 'stack';
    const showLayers = active && (builtEra === 'mishkan' || builtEra === 'givon') && currentTab === 'layers';
    if (showStack && !section) {
      section = buildStackSection();
      group.add(section);
    }
    if (section) section.visible = showStack;
    for (const layerObj of cutawayLayers) layerObj.visible = showLayers;
    const hidePath = showStack || showLayers;
    pulseMesh.visible = !hidePath;
    if (tubeMesh) tubeMesh.visible = !hidePath;
    if (nodesMesh) nodesMesh.visible = !hidePath;
  };

  const restoreRoofs = (): void => {
    for (const entry of hiddenRoofs) entry.object.visible = entry.prev;
    hiddenRoofs.length = 0;
    for (const layerObj of cutawayLayers) layerObj.visible = false;
    cutawayLayers.length = 0;
  };

  const hideRoofs = (roots: readonly THREE.Object3D[]): void => {
    restoreRoofs();
    for (const root of roots) {
      root.traverse((obj) => {
        if (obj.userData?.sanctuaryRoof) {
          hiddenRoofs.push({ object: obj, prev: obj.visible });
          obj.visible = false;
        }
        if (obj.userData?.sanctuaryCutawayLayers) {
          cutawayLayers.push(obj);
          obj.visible = false;
        }
      });
    }
  };

  const rebuildPath = (era: TempleEraId, reading: ShittahOptions['evenHashtiyah'] = builtEvenHashtiyah): void => {
    if (builtEra === era && builtEvenHashtiyah === reading && tubeMesh) return;
    builtEra = era;
    builtEvenHashtiyah = reading;
    if (tubeMesh) {
      tubeMesh.removeFromParent();
      tubeMesh.geometry.dispose();
      tubeMesh = null;
    }
    if (nodesMesh) {
      nodesMesh.removeFromParent();
      nodesMesh.dispose();
      nodesMesh = null;
    }
    const route = buildCutawayRoute(era, reading);
    curve = route.curve;
    const tubeGeo = new THREE.TubeGeometry(curve, 144, route.tubeRadius, 6, false);
    tubeMesh = new THREE.Mesh(tubeGeo, pathMat);
    tubeMesh.renderOrder = 5;
    group.add(tubeMesh);

    const stops = route.stops;
    nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, stops.length);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < stops.length; i++) {
      const p = stops[i]!;
      m4.makeTranslation(p.x, (route.floorAmos + 0.12) * AMAH, p.z);
      nodesMesh.setMatrixAt(i, m4);
    }
    nodesMesh.instanceMatrix.needsUpdate = true;
    nodesMesh.renderOrder = 5;
    group.add(nodesMesh);
  };

  // Floating schematic overlay panel
  const card = document.createElement('aside');
  card.className = 'cutaway-card';
  card.hidden = true;
  card.inert = true;
  uiContainer.appendChild(card);
  let minimized = false;

  const renderCard = (): void => {
    const isHe = baseLang(currentLang) === 'he';
    const yi = getLocaleContent(currentLang)?.cutaway;
    const isFirstTemple = builtEra === 'bayis_rishon';
    const isMishkan = (builtEra === 'mishkan' || builtEra === 'givon');
    const isShiloh = builtEra === 'shiloh';
    const isEarlyEra = isFirstTemple || isMishkan || isShiloh;
    const stack = !isEarlyEra && currentTab === 'stack';
    const effectiveTab: CutawayTab = isEarlyEra && (currentTab === 'huldah' || currentTab === 'stack') ? 'traksin' : currentTab;
    const activeTab: CutawayTab = !isMishkan && effectiveTab === 'layers' ? 'traksin' : effectiveTab;
    card.style.maxHeight = stack && builtEra === 'bayis_sheni' && window.innerWidth < 960
      ? 'min(36dvh, 430px)' : '';
    card.dir = isHe ? 'rtl' : 'ltr';
    card.lang = currentLang;
    card.classList.toggle('is-minimized', minimized);
    document.body.classList.toggle('has-cutaway-expanded', active && !minimized && !hudHidden);
    const tabBtn = (id: CutawayTab, en: string, he: string, yiText?: string) =>
      `<button type="button" class="cutaway-tab" role="tab" tabindex="${activeTab === id ? 0 : -1}" data-cutaway-tab="${id}" aria-selected="${activeTab === id}">${yiText ?? (isHe ? he : en)}</button>`;
    let body = '';
    if (activeTab === 'layers' && isMishkan) {
      const amahCm = fmtCm(AMAH_STANDARDS[currentAmah].meters * 100);
      body = `
        ${svgMishkanLayers(currentLang, currentAmah)}
        <p class="cutaway-note">${yi
          ? fmtYi(yi.noteMishkanLayers, `<span dir="ltr">${amahCm}</span>`)
          : isHe
            ? `במבט חתך זה היריעות הדרומיות גלולות ועורות הגג מוסטים במדרגות כדי לחשוף את ארבע השכבות ואת הקרשים, הבריחים והאדנים. בתצוגה הרגילה כל ארבעת הכיסויים תלויים בסימטריה מלאה משני הצדדים ומגיעים מאחור עד הארץ (שמות כו, א–יד; שבת צ״ח ע״ב · אמה = <span dir="ltr">${amahCm}</span> ס״מ).`
            : `In this cutaway view the south curtains are rolled and the roof skins stepped back solely to inspect all four layers and the boards, bars, and sockets beneath. Outside cutaway view, every layer drapes symmetrically at full length on both sides and trails to the ground at the west (Shemos 26:1–14; Shabbos 98b · 1 amah = ${amahCm} cm).`}</p>`;
    } else if (currentTab === 'traksin' || activeTab === 'traksin') {
      const amahCm = fmtCm(AMAH_STANDARDS[currentAmah].meters * 100);
      const etzba3Cm = fmtCm((AMAH_STANDARDS[currentAmah].meters * 100 * 3) / 24);
      if (!isEarlyEra) {
        body = `
          ${svgAmahTraksin(currentLang, currentAmah)}
          <p class="cutaway-note">${yi
            ? fmtYi(yi.noteTraksin, `<span dir="ltr">${amahCm}</span>`, `<span dir="ltr">${etzba3Cm}</span>`)
            : isHe
              ? `בבית שני עמדו שתי פרוכות במרחק אמה אחת (<span dir="ltr">${amahCm}</span> ס״מ — אמה טרקסין): החיצונה פרופה בדרום והפנימית בצפון. הכהן הגדול צעד ביניהן צפונה עד אבן השתייה (<span dir="ltr">3</span> אצבעות — <span dir="ltr">${etzba3Cm}</span> ס״מ).`
              : `In Bayis Sheni, two curtains stood 1 amah (${amahCm} cm — Amah Traksin) apart: the outer folded back at the south and the inner at the north. The Kohen Gadol walked north along the narrow stone corridor to the 3-etzba (${etzba3Cm} cm) Even HaShtiyah.`}</p>`;
      } else if (isFirstTemple) {
        body = `
          ${svgBayisRishon(currentLang, currentAmah)}
          <p class="cutaway-note">${yi
            ? fmtYi(yi.noteRishon, `<span dir="ltr">${amahCm}</span>`)
            : isHe
              ? `בבית ראשון הפרידה מחיצת ארז מצופה זהב בעובי אמה אחת (<span dir="ltr">${amahCm}</span> ס״מ — אמה טרקסין, בבא בתרא ג׳ ע״א; מלכים א ו, טז) בין ההיכל לדביר, בגובה שלושים אמה. בדביר עמד ארון הברית בין שני כרובים מעץ שמן שכנפיהם פרושות עשרים אמה (מלכים א ו, כג–כח).`
              : `In the First Temple, a solid 1-amah (${amahCm} cm) cedar-and-gold partition wall (Amah Traksin — Bava Basra 3a; Melachim I 6:16) separated the 30-amah-tall Heichal from the Devir, where the Aron stood beneath two olivewood Cheruvim whose wings spanned the room (Melachim I 6:23–28).`}</p>`;
      } else if (isShiloh) {
        body = `
          ${svgTentCutaway(currentLang, 'shiloh', currentAmah)}
          <p class="cutaway-note">${yi
            ? fmtYi(yi.noteShiloh, `<span dir="ltr">${amahCm}</span>`)
            : isHe
              ? `במשכן שילה נבנה בית אבנים למטה ללא תקרה קשיחה, ומעליו נפרסו היריעות (זבחים קי״ח ע״א). פרוכת אחת מארבעה מינים ללא חוט זהב (שמות כו, לא) הבדילה בין הקודש לקודש הקודשים ובו ארון הברית והכפורת (לפי אמה בת <span dir="ltr">${amahCm}</span> ס״מ).`
              : `At Shiloh, low stone walls supported woven Yerios roof coverings above (Zevachim 118a). A single woven Paroches of four yarns without gold thread (Shemos 26:31) divided the Kodesh from the Kodesh HaKodashim housing the Aron and Kapores (scaled at ${amahCm} cm per amah).`}</p>`;
      } else if (builtEra === 'givon') {
        const copy = getLocaleContent(currentLang)?.eras.givon ?? TEMPLE_ERA_MAP.givon[baseLang(currentLang)];
        body = `${svgTentCutaway(currentLang, 'givon', currentAmah)}
          <p class="cutaway-note">${copy.aronStatus} ${copy.courtyardLayout}</p>`;
      } else {
        body = `
          ${svgTentCutaway(currentLang, 'mishkan', currentAmah)}
          <p class="cutaway-note">${yi
            ? fmtYi(yi.noteMishkan, `<span dir="ltr">${amahCm}</span>`)
            : isHe
              ? `במשכן הקיפו קרשי שיטים מצופי זהב בגובה עשר אמות (שמות כו, טו–כט), ופרוכת אחת מארבעה מינים ללא חוט זהב (שמות כו, לא) הבדילה בין הקודש לקודש הקודשים ובו ארון הברית והכפורת (לפי אמה בת <span dir="ltr">${amahCm}</span> ס״מ).`
              : `In the Mishkan, gold-overlaid acacia Kerashim stood 10 amos high (Shemos 26:15–29), and a single woven Paroches of four yarns without gold thread (Shemos 26:31) separated the Kodesh from the Kodesh HaKodashim housing the Aron and Kapores (scaled at ${amahCm} cm per amah).`}</p>`;
      }
    } else if (effectiveTab === 'entries') {
      body = `<div class="cutaway-entries">
        ${ENTRIES.map((e) => `
          <button type="button" class="cutaway-entry" data-yk-stage="${e.stageId}">
            <span class="cutaway-entry-num" dir="ltr">${e.num}</span>
            <span class="cutaway-entry-text">
              <strong>${yi?.[`entry_${e.stageId}_title`] ?? (isHe ? e.heTitle : e.enTitle)}</strong>
              <small>${yi?.[`entry_${e.stageId}_sub`] ?? (isHe ? e.heSub : e.enSub)}</small>
            </span>
          </button>`).join('')}
      </div>`;
    } else if (stack) {
      body = stackPanel(currentLang, builtEra);
    } else {
      body = `
        ${svgHuldahSection(currentLang)}
        <p class="cutaway-note">${yi
          ? fmtYi(
              yi.noteHuldah,
              `<span dir="ltr">${HULDAH_RISE_EXISTING_M}</span>`,
              `<span dir="ltr">${HULDAH_RISE_RECONSTRUCTED_M}</span>`,
              `<span dir="ltr">${HULDAH_RUN_EXISTING_M}</span>`,
              `<span dir="ltr">${HULDAH_RUN_RECONSTRUCTED_M}</span>`,
            )
          : isHe
            ? `עולי הרגל טבלו במקוואות החצובים לרגלי המדרגות הדרומיות, נכנסו בשערי חולדה הכפול והמשולש, ועלו במנהרות מקומרות מתחת לסטיו המלכותי אל רחבת הר הבית. במודל העלייה האנכית מרצפת האולם עד היציאה היא <span dir="ltr">${HULDAH_RISE_EXISTING_M}</span> מ׳ בכניסות הקיימות וכ־<span dir="ltr">${HULDAH_RISE_RECONSTRUCTED_M}</span> מ׳ בשער הכפול ובשער המשולש המשוחזרים. זו עלייה אנכית ולא אורך המנהרה: אורכה במבט מלמעלה כ־<span dir="ltr">${HULDAH_RUN_EXISTING_M}</span> מ׳ בקיימות וכ־<span dir="ltr">${HULDAH_RUN_RECONSTRUCTED_M}</span> מ׳ במשוחזרות.`
            : `Pilgrims immersed in the rock-cut mikva’os with central stair dividers beneath the Southern Steps, entered the Double and Triple Huldah Gates, and climbed through vaulted tunnels beneath the Royal Stoa onto the Temple Mount plaza. In this model the vertical rise from the hall floor to the exit is ${HULDAH_RISE_EXISTING_M} m at the existing entrances and about ${HULDAH_RISE_RECONSTRUCTED_M} m at the reconstructed Double and Triple Gates. That is rise, not tunnel length: the plan length is about ${HULDAH_RUN_EXISTING_M} m existing and ${HULDAH_RUN_RECONSTRUCTED_M} m reconstructed.`}</p>`;
    }
    const kicker = isFirstTemple
      ? (yi?.kickerRishon ?? (isHe ? 'חתך אדריכלי · בית ראשון' : 'Architectural Cutaway · First Temple'))
      : isShiloh
        ? (yi?.kickerShiloh ?? (isHe ? 'חתך אדריכלי · משכן שילה' : 'Architectural Cutaway · Shiloh'))
        : isMishkan
          ? (yi?.kickerMishkan ?? (isHe ? 'חתך אדריכלי · המשכן' : 'Architectural Cutaway · Mishkan'))
          : (yi?.kickerDefault ?? (isHe ? 'חתך אדריכלי · בית המקדש' : 'Architectural Cutaway & Schematic'));
    const heading = isFirstTemple
      ? (yi?.headingRishon ?? (isHe ? 'קיר אמה טרקסין · גובה שלושים אמה · ארון וכרובים' : 'Solid Partition Wall · 30 Amos · Aron & Cheruvim'))
      : isShiloh
        ? (yi?.headingShiloh ?? (isHe ? 'משכן שילה · בית אבנים ויריעות · פרוכת אחת' : 'Shiloh · Stone Enclosure & Woven Roof · Single Paroches'))
        : isMishkan
          ? (activeTab === 'layers'
            ? (yi?.headingMishkanLayers ?? (isHe ? 'המשכן · ארבע שכבות הכיסוי · חשיפה להדגמה' : 'Mishkan · Four Coverings · Layered Inspection'))
            : (yi?.headingMishkan ?? (isHe ? 'המשכן · קרשים בגובה עשר אמות · פרוכת אחת' : 'Mishkan · 10-Amah Kerashim · Single Paroches')))
          : stack
            ? (builtEra === 'bayis_shlishi'
              ? (yi?.headingStackShlishi ?? (isHe ? 'גובה ההיכל בבית שלישי · מאה אמה' : `Bayis Shlishi · ${STACK_HEIGHT} amos in height`))
              : (yi?.headingStackSheni ?? (isHe ? 'גובה ההיכל בבית שני · מאה אמה' : `Bayis Sheni · ${STACK_HEIGHT} amos in height`)))
            : (yi?.headingDefault ?? (isHe ? 'אמה טרקסין · 4 כניסות · שערי חולדה' : 'Amah Traksin · 4 Entries · Huldah Section'));
    const firstTabEn = isFirstTemple ? 'Amah Traksin Wall' : isShiloh ? 'Paroches & Enclosure' : isMishkan ? 'Single Paroches' : 'Amah Traksin';
    const firstTabHe = isFirstTemple ? 'קיר אמה טרקסין' : isShiloh ? 'פרוכת ובית אבנים' : isMishkan ? 'פרוכת אחת' : 'אמה טרקסין';
    const firstTabYi = yi ? (isFirstTemple ? yi.tabRishon : isShiloh ? yi.tabShiloh : isMishkan ? yi.tabMishkan : yi.tabTraksin) : undefined;
    const minLabel = yi ? (minimized ? yi.expand : yi.minimize) : (isHe ? (minimized ? 'הרחב' : 'מזער') : (minimized ? 'Expand' : 'Minimize'));
    const closeLabel = yi?.close ?? (isHe ? 'סגירה' : 'Close');
    card.innerHTML = `
      <div class="cutaway-head">
        <div>
          <span class="cutaway-kicker">${kicker}</span>
          <h4>${heading}</h4>
        </div>
        <div class="cutaway-head-actions">
          <button type="button" class="cutaway-min" data-cutaway-min aria-expanded="${!minimized}" aria-label="${minLabel}">${minimized ? '+' : '−'}</button>
          <button type="button" class="cutaway-close" data-cutaway-close aria-label="${closeLabel}">×</button>
        </div>
      </div>
      ${minimized ? '' : `
      <div class="cutaway-tabs" role="tablist">
        ${tabBtn('traksin', firstTabEn, firstTabHe, firstTabYi)}
        ${tabBtn('entries', '4 Entries', '4 כניסות', yi?.tabEntries)}
        ${isMishkan ? tabBtn('layers', '4 Coverings', '4 הכיסויים', yi?.tabLayers) : ''}
        ${isEarlyEra ? '' : `${tabBtn('huldah', 'Huldah Rise', 'שערי חולדה', yi?.tabHuldah)}
        ${tabBtn('stack', '100 Amos', 'מאה אמה', yi?.tabStack)}`}
      </div>
      <div class="cutaway-body">${body}</div>`}
    `;
  };

  const onClick = (ev: MouseEvent): void => {
    const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('button');
    if (!target) return;
    if ('cutawayClose' in target.dataset) {
      callbacks.onClose();
      return;
    }
    if ('cutawayMin' in target.dataset) {
      minimized = !minimized;
      renderCard();
      return;
    }
    const tab = target.dataset.cutawayTab as CutawayTab | undefined;
    if (tab && (tab !== currentTab || tab === 'stack' || tab === 'layers')) {
      const changeView = (builtEra === 'bayis_sheni' && (tab === 'stack' || currentTab === 'stack'))
        || ((builtEra === 'mishkan' || builtEra === 'givon') && (tab === 'layers' || currentTab === 'layers'));
      currentTab = tab;
      syncSection();
      renderCard();
      // Reuse the host's cutaway flight (including amah scaling, VR and deterministic modes).
      if (changeView) void window.__TEMPLE_APP__?.setSanctuaryCutaway(true);
      callbacks.onRedraw?.();
      card.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
      return;
    }
    const stageId = target.dataset.ykStage;
    if (stageId) {
      callbacks.onJumpYomKippurStage(stageId);
    }
  };
  card.addEventListener('click', onClick);

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!active || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (card.contains(ev.target as Node) && (ev.target as Element | null)?.closest?.('[role="tablist"]')) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) {
        const tabs = [...card.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
        const cur = tabs.indexOf(ev.target as HTMLButtonElement);
        if (cur >= 0 && tabs.length > 0) {
          ev.preventDefault();
          ev.stopPropagation();
          const dir = baseLang(currentLang) === 'he' ? -1 : 1;
          const next = ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1
            : (cur + (ev.key === 'ArrowRight' ? dir : -dir) + tabs.length) % tabs.length;
          tabs[next]!.click();
          return;
        }
      }
    }
    if (ev.code !== 'Escape') return;
    if (
      document.querySelector('.hud.has-drawer, .hud.has-era-menu')
      || document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden]):not([inert])')
      || document.body.classList.contains('has-search')
      || document.body.classList.contains('has-inline-review')
      || document.body.classList.contains('story-active')
      || document.body.classList.contains('pt-active')
      || document.body.classList.contains('keilim-studio-active')
    ) return;
    ev.preventDefault();
    ev.stopPropagation();
    callbacks.onClose();
  };
  document.addEventListener('keydown', onKeyDown);

  const pulsePos = new THREE.Vector3();

  return {
    group,
    setActive(on, era, roots, reading, initialTab) {
      if (disposed) return;
      const wasActive = active;
      if (on && !active) {
        minimized = window.matchMedia('(max-height: 500px)').matches;
        currentTab = initialTab ?? defaultTabForEra(era);
        const focused = document.activeElement;
        returnFocus = focused instanceof HTMLElement && focused !== document.body && !card.contains(focused) ? focused : null;
      } else if (on && initialTab) {
        currentTab = initialTab;
      }
      active = on;
      group.visible = on;
      card.hidden = card.inert = !on || hudHidden;
      if (on) {
        rebuildPath(era, reading ?? builtEvenHashtiyah);
        hideRoofs(roots);
        renderCard();
      } else {
        document.body.classList.remove('has-cutaway-expanded');
        restoreRoofs();
        if (wasActive) restoreFocus();
      }
      syncSection();
    },
    setEra(era, roots, reading) {
      if (disposed) return;
      if (!active) return;
      if (era !== builtEra && (currentTab === 'traksin' || currentTab === 'stack' || currentTab === 'layers')) {
        currentTab = defaultTabForEra(era);
      }
      rebuildPath(era, reading ?? builtEvenHashtiyah);
      hideRoofs(roots);
      syncSection();
      renderCard();
    },
    setHudHidden(hidden) {
      if (disposed) return;
      hudHidden = hidden;
      card.hidden = card.inert = !active || hudHidden;
      document.body.classList.toggle('has-cutaway-expanded', active && !minimized && !hudHidden);
    },
    setEvenHashtiyah(reading) {
      if (disposed || reading === builtEvenHashtiyah) return;
      if (!active || !builtEra) { builtEvenHashtiyah = reading; return; }
      rebuildPath(builtEra, reading);
      syncSection();
    },
    getTab() {
      return currentTab;
    },
    setTab(tab) {
      if (disposed) return;
      currentTab = tab;
      if (active) {
        syncSection();
        renderCard();
      }
    },
    setLanguage(lang) {
      if (currentLang === lang) return;
      currentLang = lang;
      if (active) renderCard();
    },
    setAmahStandard(id) {
      if (currentAmah === id) return;
      currentAmah = id;
      if (active) renderCard();
    },
    getCutawayCamera(era) {
      if (currentTab === 'layers' && (era === 'mishkan' || era === 'givon')) {
        return { pos: [-144, 12.5, 22], target: [-118, 5.8, 3], fov: 52 };
      }
      if (currentTab === 'stack' && era === 'bayis_sheni') {
        // On narrow screens frame the section above the card.
        if (window.innerWidth < 960) {
          // The cinematic camera already widens its vertical lens in portrait.
          const fov = window.innerWidth < window.innerHeight ? 51 : 74;
          return { pos: [SECTION_X, 146, 152], target: [SECTION_X, 26, SECTION_Z], fov };
        }
        // Pull back so the full 100-amah vertical column clears the top HUD and hint bar.
        return { pos: [SECTION_X, 128, 148], target: [SECTION_X, 72, SECTION_Z], fov: 62 };
      }
      const { floorAmos, cam } = eraGeom(era);
      return {
        pos: [cam.pos[0], floorAmos + cam.pos[1], cam.pos[2]],
        target: [cam.target[0], floorAmos + cam.target[1], cam.target[2]],
        fov: cam.fov,
      };
    },
    update(elapsed) {
      if (disposed || !active || !curve || section?.visible || ((builtEra === 'mishkan' || builtEra === 'givon') && currentTab === 'layers')) return;
      const u = (elapsed * 0.14) % 1;
      curve.getPointAt(u, pulsePos);
      pulseMesh.position.copy(pulsePos);
      pulseMesh.scale.setScalar(0.88 + 0.22 * Math.sin(elapsed * 5.2));
      pathMat.opacity = 0.78 + 0.16 * Math.sin(elapsed * 2.4);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      document.body.classList.remove('has-cutaway-expanded');
      restoreRoofs();
      document.removeEventListener('keydown', onKeyDown);
      card.removeEventListener('click', onClick);
      card.remove();
      if (section) {
        for (const mesh of section.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]) {
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
        section.removeFromParent();
        section = undefined;
      }
      if (tubeMesh) {
        tubeMesh.geometry.dispose();
        tubeMesh = null;
      }
      if (nodesMesh) {
        nodesMesh.dispose();
        nodesMesh = null;
      }
      curve = null;
      nodeGeo.dispose();
      pulseGeo.dispose();
      pathMat.dispose();
      nodeMat.dispose();
      pulseMat.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
}

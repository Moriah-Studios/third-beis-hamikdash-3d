/**
 * Interactive 3D World Layout, Era Relevance, Halachic/Period Dress & NPCs for Playthroughs.
 *
 * Lazy-loaded strictly on demand alongside `playthroughs.ts` and `playthroughWorld.ts`
 * so zero bytes are added to initial startup.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import { HERODIAN_AMOS } from './herodianMount';
import { PILGRIM_EYE } from './grandeur';
import type { BilingualText, PlaythroughId } from './playthroughs';

export type PlayerRole = 'pilgrim' | 'kohen' | 'kohen_gadol' | 'levi';

export type PlayerPropId =
  | 'lamb'
  | 'seal'
  | 'bikkurim_basket'
  | 'machtah'
  | 'ketores_bazach'
  | 'shiloach_flask'
  | 'bigdei_lavan'
  | 'wool_whitened';

export type StationActorKind =
  | 'shepherd_pen'
  | 'chuldah_gatekeeper'
  | 'chosamos_treasurer'
  | 'azarah_kohen'
  | 'chaburah_elder'
  | 'kiyor_basin'
  | 'payis_memuneh'
  | 'gate_watch_kohen'
  /** The Ish Har HaBayis on his round of the night, with torches before him. */
  | 'gate_watch_officer'
  | 'ketores_altar'
  | 'ulam_birkas'
  | 'bikkurim_stand'
  | 'gilded_ox_artisan'
  | 'bikkurim_nikanor'
  | 'bikkurim_kohen'
  | 'yk_segan_goats'
  | 'yk_lavan_screen'
  | 'yk_devir_stone'
  | 'yk_crimson_wool'
  | 'shiloach_spring'
  | 'water_gate_trumpets'
  | 'nisuch_sefalim'
  | 'torch_dancer'
  /** Two Kohanim who serve together at the Parah Adumah. */
  | 'kohen_pair'
  /** Two Kohanim, each with a loaf of the Lechem HaPanim. */
  | 'lechem_kohanim';

export type BystanderKind = 'pilgrim' | 'woman' | 'kohen' | 'levi' | 'artisan' | 'tablet' | 'shofar_chest' | 'mikveh_pool';

export type TactileEffectKind = 'water' | 'coin' | 'trumpet' | 'incense' | 'embers' | 'sparkle';

export interface PlaythroughMeta {
  readonly role: PlayerRole;
  readonly defaultEra: TempleEraId;
  /** Strictly the eras where this mitzvah / storyline historically & halachically applies. */
  readonly availableEras: readonly TempleEraId[];
}

export interface StepInteractionMeta {
  readonly actorKind: StationActorKind;
  readonly actorName: BilingualText;
  readonly actionVerb: BilingualText;
  readonly greeting: BilingualText;
  readonly grantProp?: PlayerPropId;
}

/**
 * A point of a route in amos (x, z). The third number, when given, is how near the walker must come before he turns to the next
 * point. A narrow turn, such as the one between the two curtains, needs less than the usual WAYPOINT_REACH.
 */
export type Waypoint = readonly [x: number, z: number, reach?: number];

export interface StepWorldLayout {
  /** Walkable starting point in amos (used for step 0 and when switching eras/modes). */
  readonly spawnAmos: readonly [number, number];
  /** Walkable point in amos where the interactive NPC or sacred object stands. */
  readonly stationAmos: readonly [number, number];
  /** Intermediate walkable waypoints (amos) guiding Auto-Walk cleanly through gates & steps. */
  readonly autoWalkVia: readonly Waypoint[];
  /** Distance in amos within which the player can interact directly. */
  readonly interactRadius: number;
  /** Optional fallback Story-mode camera adapted to the chosen era. */
  readonly storyCamera: { readonly pos: Vec3; readonly target: Vec3; readonly fov: number };
  /** Which way the people of the station face, as a rotation about y. Without it they face south. */
  readonly actorYaw?: number;
}

/** A walker this near to a waypoint, in amos, goes on to the next one. */
const WAYPOINT_REACH = 3.2;

/**
 * What is left of the way to the station for a walker at (x, z): the waypoints still ahead, and the station last. The route goes
 * through the gates, so the golden dots, the compass and "Walk There" follow it and not a straight line through the walls.
 */
export function routeToStation({ autoWalkVia, stationAmos }: Pick<StepWorldLayout, 'autoWalkVia' | 'stationAmos'>, x: number, z: number): Waypoint[] {
  const end = autoWalkVia[autoWalkVia.length - 1];
  const points: readonly Waypoint[] = end && end[0] === stationAmos[0] && end[1] === stationAmos[1] ? autoWalkVia : [...autoWalkVia, stationAmos];
  // The nearest leg shows how far he has come. He goes to its end only when he is on the way along it, else to its start.
  let next = 0;
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!;
    const [bx, bz] = points[i]!;
    const length2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const reach = points[i - 1]![2] ?? WAYPOINT_REACH;
    const t = length2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length2)) : 0;
    const distance = Math.hypot(ax + t * (bx - ax) - x, az + t * (bz - az) - z);
    if (distance < nearest - 1e-6) {
      nearest = distance;
      next = t * Math.sqrt(length2) > reach ? i : i - 1;
    }
  }
  while (next < points.length - 1 && Math.hypot(points[next]![0] - x, points[next]![1] - z) < (points[next]![2] ?? WAYPOINT_REACH)) next++;
  return points.slice(next);
}

/** One uninterrupted auto-walk: its points, and how near the walker comes to the last of them. */
export interface AutoWalkLeg {
  readonly points: readonly (readonly [number, number])[];
  readonly stopRadius: number;
}

/**
 * Splits a route at its narrow turns. The walker goes round a usual waypoint from WAYPOINT_REACH away, but he stops exactly at the
 * end of a leg. So a leg ends at each point that has its own reach, and the next leg starts there.
 */
export function autoWalkLegs(route: readonly Waypoint[], stopRadius: number): AutoWalkLeg[] {
  const legs: AutoWalkLeg[] = [];
  let points: (readonly [number, number])[] = [];
  route.forEach(([x, z, reach], i) => {
    points.push([x, z]);
    const last = i === route.length - 1;
    if (!last && reach === undefined) return;
    legs.push({ points, stopRadius: last ? stopRadius : reach! });
    points = [];
  });
  return legs;
}

export interface JourneyBystander {
  readonly id: string;
  readonly kind: BystanderKind;
  readonly name: BilingualText;
  readonly role: BilingualText;
  readonly posAmos: readonly [number, number];
  readonly facingYaw?: number;
  readonly speech: BilingualText;
  /** Short floating callout shown above their head when the player walks near! */
  readonly ambientCallout?: BilingualText;
  /** Optional tactile action verb (e.g. "Drop half-shekel", "Splash water", "Sound trumpet"). */
  readonly tactileAction?: {
    readonly label: BilingualText;
    readonly result: BilingualText;
    readonly effect: TactileEffectKind;
  };
  readonly citation: BilingualText;
  readonly sourceId?: string;
}

/** Hands-on Sheep Inspection Mini-Game candidate (Bedikas Mumim — Bechoros 6, Parah 1:3, Shemos 12:5). */
export interface SheepCheckArea {
  readonly id: 'age' | 'eyes' | 'ears' | 'legs';
  readonly label: BilingualText;
  readonly ok: boolean;
  readonly finding: BilingualText;
}

export interface SheepCandidate {
  readonly id: string;
  readonly name: BilingualText;
  readonly visualTag: 'ram' | 'eye_blemish' | 'ear_blemish' | 'kosher_lamb';
  readonly valid: boolean;
  readonly summary: BilingualText;
  readonly checks: readonly SheepCheckArea[];
  readonly rejectReason: BilingualText;
  readonly citation: BilingualText;
}

export const SHEEP_INSPECTION_GUIDE: readonly BilingualText[] = [
  { en: 'Age: Male sheep or goat within its 1st year (no full adult ram horns)', he: 'גיל: שה זכר בן שנתו בלבד (בלא קרני איל בוגר)' },
  { en: 'Eyes: Clear eyes & intact eyelids (even a tiny eyelid split disqualifies)', he: 'עיניים: עיניים צלולות וריסים שלמים (פגימה קלה פוסלת)' },
  { en: 'Ears: Smooth ear cartilage with zero notches or slits', he: 'אוזניים: אוזניים שלמות בלא חתך או פגימה בסחוס' },
  { en: 'Legs: Sound, even stance on all four legs without limp', he: 'רגליים: עמידה יציבה ובריאה על כל ארבע הרגליים' },
];

export const SHEEP_CANDIDATES: readonly SheepCandidate[] = [
  {
    id: 'cand_ram',
    name: { en: '1. Broad-Shouldered Ram', he: '1. איל רחב כתפיים' },
    visualTag: 'ram',
    valid: false,
    summary: { en: 'Large cream-fleeced sheep with thick sweeping horns.', he: 'כבש גדול ומרשים בעל קרניים מעוקלות.' },
    checks: [
      { id: 'age', label: { en: 'Age & Horns', he: 'גיל וקרניים' }, ok: false, finding: { en: 'Full curved adult horns — ~2 years old (Ayil). Too old for Korban Pesach!', he: 'קרניים בוגרות מלאות — בן כשנתיים (איל). עברה עליו שנתו ופסול לפסח!' } },
      { id: 'eyes', label: { en: 'Eyes & Eyelids', he: 'עיניים וריסים' }, ok: true, finding: { en: 'Eyes and eyelids are completely clear and intact.', he: 'העיניים והריסים שלמים וצלולים.' } },
      { id: 'ears', label: { en: 'Ears', he: 'אוזניים' }, ok: true, finding: { en: 'Both ears are smooth and unnotched.', he: 'שתי האוזניים שלמות ללא פגימה.' } },
      { id: 'legs', label: { en: 'Legs & Gait', he: 'רגליים והליכה' }, ok: true, finding: { en: 'Stands strong and steady on all four legs.', he: 'עומד ביציבות על ארבע רגליו.' } },
    ],
    rejectReason: { en: 'Disqualified: Passed its first year (Parah 1:3; Shemos 12:5).', he: 'פסול לפסח: עברה עליו שנתו הראשונה (פרה א׳, ג׳; שמות י״ב, ה׳).' },
    citation: { en: 'Shemos 12:5 · Parah 1:3', he: 'שמות י״ב, ה׳ · משנה פרה א׳, ג׳' },
  },
  {
    id: 'cand_eye',
    name: { en: '2. Cream Young Lamb', he: '2. כבש צעיר בהיר' },
    visualTag: 'eye_blemish',
    valid: false,
    summary: { en: 'Lively young male lamb in its first year — check its face closely!', he: 'כבש זכר צעיר בן שנתו — בדוק את פניו מקרוב!' },
    checks: [
      { id: 'age', label: { en: 'Age & Horns', he: 'גיל וקרניים' }, ok: true, finding: { en: 'Male lamb in its first year — valid age!', he: 'כבש זכר בתוך שנתו הראשונה — גיל כשר!' } },
      { id: 'eyes', label: { en: 'Eyes & Eyelids', he: 'עיניים וריסים' }, ok: false, finding: { en: 'Blemish found! Tiny nick in the right eyelid (Ris ha’ayin) — Ba’al Mum!', he: 'נמצא מום! חתך זעיר בריס העין הימנית — בעל מום ופסול למזבח!' } },
      { id: 'ears', label: { en: 'Ears', he: 'אוזניים' }, ok: true, finding: { en: 'Ears are whole and clean.', he: 'האוזניים שלמות ונקיות.' } },
      { id: 'legs', label: { en: 'Legs & Gait', he: 'רגליים והליכה' }, ok: true, finding: { en: 'Moves briskly with sound limbs.', he: 'נע בזריזות ברגליים בריאות.' } },
    ],
    rejectReason: { en: 'Disqualified (Ba’al Mum): Split eyelid disqualifies a korban (Bechoros 6:2).', he: 'פסול (בעל מום): פגימה בריס העין פוסלת לקרבן (בכורות ו׳, ב׳).' },
    citation: { en: 'Bechoros 6:2 · Arachin 2:5', he: 'משנה בכורות ו׳, ב׳ · ערכין ב׳, ה׳' },
  },
  {
    id: 'cand_ear',
    name: { en: '3. Spotted-Wool Lamb', he: '3. כבש צעיר מנוקד' },
    visualTag: 'ear_blemish',
    valid: false,
    summary: { en: 'First-year male lamb with bright eyes — check its ears!', he: 'כבש זכר בן שנה בעל עיניים צלולות — בדוק את אוזניו!' },
    checks: [
      { id: 'age', label: { en: 'Age & Horns', he: 'גיל וקרניים' }, ok: true, finding: { en: 'Young male within its first year — valid age!', he: 'זכר צעיר בתוך שנתו — גיל כשר!' } },
      { id: 'eyes', label: { en: 'Eyes & Eyelids', he: 'עיניים וריסים' }, ok: true, finding: { en: 'Both eyes and eyelids are completely sound.', he: 'שתי העיניים והריסים שלמים לחלוטין.' } },
      { id: 'ears', label: { en: 'Ears', he: 'אוזניים' }, ok: false, finding: { en: 'Blemish found! Small cartilage notch on the left ear — Ba’al Mum!', he: 'נמצא מום! פגימה קטנה בסחוס האוזן השמאלית — בעל מום!' } },
      { id: 'legs', label: { en: 'Legs & Gait', he: 'רגליים והליכה' }, ok: true, finding: { en: 'All four legs are strong and even.', he: 'ארבע הרגליים יציבות ובריאות.' } },
    ],
    rejectReason: { en: 'Disqualified (Ba’al Mum): Even a tiny notch in the ear cartilage disqualifies (Bechoros 6:1).', he: 'פסול (בעל מום): אפילו פגימה קלה בסחוס האוזן פוסלת (בכורות ו׳, א׳).' },
    citation: { en: 'Bechoros 6:1 · Rambam, Bias HaMikdash 7:1', he: 'משנה בכורות ו׳, א׳ · רמב״ם ביאת המקדש ז׳, א׳' },
  },
  {
    id: 'cand_kosher',
    name: { en: '4. Pure White Young Lamb', he: '4. כבש לבן צעיר ותמים' },
    visualTag: 'kosher_lamb',
    valid: true,
    summary: { en: 'Gentle pure-white first-year lamb — run all 4 halachic checks to verify!', he: 'כבש לבן צעיר בן שנתו — בצע את ארבע הבדיקות ההלכתיות לאישור!' },
    checks: [
      { id: 'age', label: { en: 'Age & Horns', he: 'גיל וקרניים' }, ok: true, finding: { en: 'Verified: Male lamb in its first year (Ben Shanah)!', he: 'אושר: כבש זכר בן שנתו!' } },
      { id: 'eyes', label: { en: 'Eyes & Eyelids', he: 'עיניים וריסים' }, ok: true, finding: { en: 'Verified: Bright, clear eyes and wholly intact eyelids!', he: 'אושר: עיניים צלולות וריסים שלמים!' } },
      { id: 'ears', label: { en: 'Ears', he: 'אוזניים' }, ok: true, finding: { en: 'Verified: Both ears completely smooth with zero notches!', he: 'אושר: שתי האוזניים שלמות ללא שמץ פגימה!' } },
      { id: 'legs', label: { en: 'Legs & Gait', he: 'רגליים והליכה' }, ok: true, finding: { en: 'Verified: Stands balanced and healthy on all four legs!', he: 'אושר: עומד בריא ויציב על כל ארבע רגליו!' } },
    ],
    rejectReason: { en: 'Tamim — 100% Kosher for Korban Pesach!', he: 'תמים וכשר למהדרין לקרבן פסח!' },
    citation: { en: 'Shemos 12:5 · Rambam, Korban Pesach 1:1', he: 'שמות י״ב, ה׳ · רמב״ם קרבן פסח א׳, א׳' },
  },
];

/** Hands-on Seven Species Bikkurim Basket Builder items (Devarim 8:8; Bikkurim 1:3). */
export interface BikkurimFruitItem {
  readonly id: string;
  readonly label: BilingualText;
  readonly valid: boolean;
  readonly note: BilingualText;
}

export const BIKKURIM_ORCHARD_ITEMS: readonly BikkurimFruitItem[] = [
  { id: 'grapes', label: { en: 'Fresh Grapes', he: 'ענבים טריים' }, valid: true, note: { en: 'One of the Seven Species — crowns the top of the basket!', he: 'משבעת המינים — מעטר את ראש הטנא!' } },
  { id: 'figs', label: { en: 'Ripe Figs', he: 'תאנים בשלות' }, valid: true, note: { en: 'One of the Seven Species — sweet first fruits of the orchard!', he: 'משבעת המינים — פרי ביכורים מתוק!' } },
  { id: 'apples', label: { en: 'Valley Apples', he: 'תפוחי העמק' }, valid: false, note: { en: 'Not from the Seven Species — apples are exempt from Bikkurim (Bikkurim 1:3).', he: 'אינם משבעת המינים — תפוחים פטורים מביכורים (ביכורים א׳, ג׳).' } },
  { id: 'pomegranates', label: { en: 'Ruby Pomegranates', he: 'רימונים אדומים' }, valid: true, note: { en: 'One of the Seven Species — packed carefully with reed dividers!', he: 'משבעת המינים — מונח בשכבה בין עלי גמי!' } },
  { id: 'olives', label: { en: 'Galilee Olives', he: 'זיתים מן הגליל' }, valid: true, note: { en: 'One of the Seven Species — Eretz Zeis Shemen!', he: 'משבעת המינים — ארץ זית שמן!' } },
  { id: 'almonds', label: { en: 'Mountain Almonds', he: 'שקדי ההר' }, valid: false, note: { en: 'Not from the Seven Species — only the 7 enumerated in Devarim 8:8 qualify.', he: 'אינם משבעת המינים — מביאים רק משבעת המינים שבדברים ח׳, ח׳.' } },
  { id: 'dates', label: { en: 'Jordan Honey Dates', he: 'תמרי דבש מהירדן' }, valid: true, note: { en: 'One of the Seven Species — "U’Devash" (date honey)!', he: 'משבעת המינים — ״ודבש״ אלו תמרים!' } },
  { id: 'wheat', label: { en: 'Golden Wheat Sheaves', he: 'שיבולי חיטה זהובות' }, valid: true, note: { en: 'One of the Seven Species — layered right above the barley!', he: 'משבעת המינים — מונחת בשכבה שמעל השעורים!' } },
  { id: 'barley', label: { en: 'Barley Ears', he: 'שיבולי שעורה' }, valid: true, note: { en: 'One of the Seven Species — it goes in first, at the bottom of the basket!', he: 'משבעת המינים — נותנים אותה ראשונה, בתחתית הטנא!' } },
];

// ---------------------------------------------------------------------------
// Era Relevance & Period / Halachic Attire
// ---------------------------------------------------------------------------

export const PLAYTHROUGH_META: Record<PlaythroughId, PlaythroughMeta> = {
  oleh_regel_pesach: {
    role: 'pilgrim',
    defaultEra: 'bayis_sheni',
    // Pesach was brought in the Sinai Wilderness (Bamidbar 9), Shiloh, First Temple (Chizkiyahu/Yoshiyahu),
    // Ezra's Return (Ezra 6), Herodian Second Temple, and the Future Third Temple (Yechezkel 45).
    availableEras: ['bayis_sheni', 'bayis_shlishi', 'bayis_rishon', 'bayis_sheni_ezra', 'givon', 'shiloh', 'mishkan'],
  },
  kohen_morning_payis: {
    role: 'kohen',
    defaultEra: 'bayis_shlishi',
    // Daily Tamid, Kiyor, Terumas HaDeshen, Ketores & Birkas Kohanim belong to every Sanctuary era.
    availableEras: ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
  },
  bikkurim_shavuos: {
    role: 'pilgrim',
    defaultEra: 'bayis_sheni',
    // Halachah (Bikkurim 1:1, Devarim 26:1): Bikkurim applies only after entering Eretz Yisrael — excludes Sinai Mishkan!
    availableEras: ['bayis_sheni', 'bayis_shlishi', 'bayis_rishon', 'bayis_sheni_ezra', 'shiloh'],
  },
  yom_kippur_kohen_gadol: {
    role: 'kohen_gadol',
    defaultEra: 'bayis_sheni',
    // Yom Kippur Avodah (Vayikra 16; Mishnah Yoma) defaults to Bayis Sheni and applies across all seven Sanctuary eras.
    availableEras: ['bayis_sheni', 'bayis_sheni_ezra', 'bayis_shlishi', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
  },
  sukkos_simchas_beis_hashoevah: {
    role: 'pilgrim',
    defaultEra: 'bayis_sheni',
    // Drawing water from the Shiloach spring in Jerusalem & Sha'ar HaMayim belong to the four Jerusalem Temple eras.
    availableEras: ['bayis_sheni', 'bayis_shlishi', 'bayis_rishon', 'bayis_sheni_ezra'],
  },
  levi_duchan_watch: {
    role: 'levi',
    defaultEra: 'bayis_sheni',
    // The Levi'im guarded the Sanctuary and sang in every era (Bamidbar 1:53, Divrei HaYamim I 25, Middos 1:1, Tamid 7:3).
    availableEras: ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
  },
  shabbos_watch_lechem: {
    role: 'kohen',
    defaultEra: 'bayis_sheni',
    // Lechem HaPanim every Shabbos (Vayikra 24:5-9); the Mishnah (Menachos 11:7) describes the Second Temple order.
    availableEras: ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
  },
  parah_adumah_kohen: {
    role: 'kohen',
    defaultEra: 'bayis_sheni',
    // Bamidbar 19 and Mishnah Parah 3. The events table marks Shiloh and the First Temple as study, not practice.
    availableEras: ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
  },
};

/** The clothes of the player change on the way: Bigdei Kehunah are worn for the service in the Mikdash and not in the city (Yoma 69a). */
const ROLE_BY_STEP: Partial<Record<PlaythroughId, readonly PlayerRole[]>> = {
  sukkos_simchas_beis_hashoevah: ['pilgrim', 'kohen', 'kohen', 'pilgrim'],
};
export const playerRoleForStep = (id: PlaythroughId, stepIdx: number): PlayerRole => ROLE_BY_STEP[id]?.[stepIdx] ?? PLAYTHROUGH_META[id].role;

/** What the player no longer carries after a step, by the id of the step: the lamb is offered, the water is poured. */
export const PROPS_LAID_DOWN: Readonly<Record<string, readonly PlayerPropId[]>> = {
  pesach_azarah: ['lamb', 'seal'],
  kohen_tamid: ['machtah'],
  kohen_ketores: ['ketores_bazach'],
  bikkurim_tenufah: ['bikkurim_basket'],
  sukkos_nisuch: ['shiloach_flask'],
};

export const ERA_SHORT_LABELS: Record<TempleEraId, BilingualText> = {
  mishkan: { en: 'Mishkan (Sinai)', he: 'המשכן במדבר' },
  givon: { en: 'Bamah Gedolah · Givon', he: 'הבמה הגדולה · גבעון' },
  shiloh: { en: 'Mishkan Shiloh', he: 'משכן שילה' },
  bayis_rishon: { en: 'First Temple', he: 'בית ראשון' },
  bayis_sheni_ezra: { en: 'Second Temple (Ezra)', he: 'בית שני — עזרא' },
  bayis_sheni: { en: 'Second Temple (Herod)', he: 'בית שני — הורדוס' },
  bayis_shlishi: { en: 'Third Temple', he: 'בית שלישי' },
};

/** Halachic or period-appropriate attire note shown in the playthrough HUD. */
export function getDressNote(role: PlayerRole, era: TempleEraId, inBigdeiLavan = false): BilingualText {
  if (role === 'kohen') {
    return {
      en: 'Attire (Halachah): 4 white linen Bigdei Kehunah — Kesones, Michnasayim, Avnet, Migba’as, barefoot',
      he: 'לבוש כהלכה: ארבעה בגדי לבן — כתונת, מכנסיים, אבנט ומגבעת, יחף בעבודה',
    };
  }
  if (role === 'levi') {
    return {
      en: 'Attire (Divrei HaYamim II 5:12): white linen Levite robe for the song and the watch, barefoot on the sacred ground',
      he: 'לבוש כהלכה: בגד בוץ לבן ללוויים בשיר ובמשמר, יחף על קרקע הקודש (דברי הימים ב׳ ה׳, י״ב)',
    };
  }
  if (role === 'kohen_gadol') {
    if (inBigdeiLavan) {
      return {
        en: 'Attire (Halachah): 4 pure white Bigdei Lavan for Kodesh HaKodashim (zero gold), barefoot',
        he: 'לבוש כהלכה: ארבעה בגדי לבן טהורים לפני ולפנים (ללא זהב), יחף בעבודה',
      };
    }
    return {
      en: 'Attire (Halachah): 8 Bigdei Zahav — blue Me’il with bells, Ephod, 12-gem Choshen, golden Tzitz, barefoot',
      he: 'לבוש כהלכה: שמונה בגדי זהב — מעיל תכלת ופעמונים, אפוד, חושן המשפט וציץ הזהב, יחף',
    };
  }
  // Civilian / Pilgrim attire: period-appropriate + halachic barefoot reverence & tzitzis
  switch (era) {
    case 'mishkan':
      return {
        en: 'Period Attire (Sinai): Woven desert linen Simlah with tekheles tzitzis & headcloth, barefoot in court',
        he: 'לבוש התקופה (המדבר): שמלת פשתן ארוגה עם ציציות תכלת וכיסוי ראש, יחף בחצר',
      };
    case 'givon':
      return { en: 'Givon · Biblical tunic, woven sash and mantle, barefoot in the court', he: 'גבעון · כתונת, אזור ארוג ושמלה, יחף בחצר' };
    case 'shiloh':
      return {
        en: 'Period Attire (Shiloh): Homespun hill-country wool tunic & fringed mantle, barefoot in the sanctuary',
        he: 'לבוש התקופה (שילה): כתונת צמר הרי אפרים וטלית מצויצת, יחף במקדש',
      };
    case 'bayis_rishon':
      return {
        en: 'Period Attire (First Temple): Dyed Judean Ketonet, fringed Tallit & Tzanif wrap, barefoot on the Mount',
        he: 'לבוש התקופה (בית ראשון): כתונת יהודה צבועה, טלית עם ציצית וצניף, יחף בהר הבית',
      };
    case 'bayis_sheni_ezra':
      return {
        en: 'Period Attire (Ezra): Persian-era belted Chaluk, striped Glima cloak & Sudar, barefoot on Har HaBayis',
        he: 'לבוש התקופה (עזרא): חלוק חגור, גלימה מפוספסת וסודר, יחף בהר הבית',
      };
    case 'bayis_sheni':
      return {
        en: 'Period Attire (Herodian): Mishnaic Chaluk with woven clavi, white Tallit & Sudar, barefoot (Berachos 9:5)',
        he: 'לבוש התקופה (בית שני): חלוק וטלית לבנה עם ציצית וסודר, יחף בלא מנעל ופונדא (ברכות ט׳, ה׳)',
      };
    case 'bayis_shlishi':
      return {
        en: 'Modern Frum Yom Tov Attire: Crisp white shirt, black suit jacket & slacks, black hat/kipah, tzitzis, barefoot on Har HaBayis',
        he: 'לבוש חרדי בן־זמננו ליום טוב: חולצה לבנה, חליפה וכובע שחור, ציציות גלויות, יחף במורא מקדש',
      };
  }
}

// ---------------------------------------------------------------------------
// Per-Step Interactive NPCs & Actions
// ---------------------------------------------------------------------------

export const STEP_INTERACTIONS: Record<PlaythroughId, readonly StepInteractionMeta[]> = {
  oleh_regel_pesach: [
    {
      actorKind: 'shepherd_pen',
      actorName: { en: 'Shepherd of the Flock', he: 'רועה הצאן' },
      actionVerb: { en: 'Inspect the lambs', he: 'בדוק את הכבשים' },
      greeting: {
        en: '“Shalom aleichem, Oleh Regel! Look closely at the flock before you choose your chaburah’s Korban Pesach.”',
        he: '״שלום עליכם עולה רגל! הבט היטב בצאן לפני שתבחר את קרבן הפסח של חבורתך.״',
      },
      grantProp: 'lamb',
    },
    {
      actorKind: 'chuldah_gatekeeper',
      actorName: { en: 'Gatekeeper at the Entrance', he: 'שוער שער העלייה' },
      actionVerb: { en: 'Speak with Gatekeeper', he: 'שוחח עם השוער' },
      greeting: {
        en: '“Welcome to the ascent of Har HaBayis! Check your feet and belongings before stepping onto holy ground.”',
        he: '״ברוך הבא במעלה הר הבית! בדוק את רגליך וכליך לפני שתיכנס אל אדמת הקודש.״',
      },
    },
    {
      actorKind: 'chosamos_treasurer',
      actorName: { en: 'Yochanan — Officer of Seals', he: 'יוחנן הממונה על החותמות' },
      actionVerb: { en: 'Acquire Nesachim seal', he: 'רכוש חותם נסכים' },
      greeting: {
        en: '“Egel, Zachar, Gedi, or Chotei — state which seal you need for your accompanying festival libations!”',
        he: '״עגל, זכר, גדי או חוטא — איזה חותם תבקש עבור נסכי החגיגה שלך?״',
      },
      grantProp: 'seal',
    },
    {
      actorKind: 'azarah_kohen',
      actorName: { en: 'Kohen of the Blood-Line', he: 'כהן בשורת המזרקים' },
      actionVerb: { en: 'Stand with the Kohanim', he: 'הצטרף לשורת הכהנים' },
      greeting: {
        en: '“Halleluyah! The gates are closed and our rows of silver and gold mizrakim stretch straight to the Altar!”',
        he: '״הללויה! השערים ננעלו ושורות מזרקי הכסף והזהב שלנו ערוכות עד המזבח!״',
      },
    },
    {
      actorKind: 'chaburah_elder',
      actorName: { en: 'Elder of Your Chaburah', he: 'זקן החבורה שלך' },
      actionVerb: { en: 'Meet your Chaburah', he: 'פגוש את חבורתך' },
      greeting: {
        en: '“Baruch Hashem, our Korban Pesach is ready! Come — tell the younger members how we prepare it tonight.”',
        he: '״ברוך ה׳, קרבן הפסח בידינו! בוא ואמור לבני החבורה כיצד נכין אותו הלילה.״',
      },
    },
  ],
  kohen_morning_payis: [
    {
      actorKind: 'payis_memuneh',
      actorName: { en: 'The Memuneh (Officer of Lots)', he: 'הממונה על הפיסות' },
      actionVerb: { en: 'Join the Payis circle', he: 'הצטרף למעגל הפיס' },
      greeting: {
        en: '“Brothers who have immersed, form the circle for the first Payis! Watch my hand and prepare your count!”',
        he: '״אחיי הכהנים שטבלו, עמדו במעגל לפיס הראשון! הביטו בידי והתכוננו למניין!״',
      },
    },
    {
      actorKind: 'kiyor_basin',
      actorName: { en: 'The Copper Kiyor', he: 'כיור הנחושת' },
      actionVerb: { en: 'Sanctify hands & feet', he: 'קדש ידיים ורגליים' },
      greeting: {
        en: 'The Payis is yours. Cool water glints in the copper spouts raised by Ben Katin’s wheel. Stand barefoot and sanctify before you take the Machtah.',
        he: 'הפיס עלה בידך. מים צוננים נוצצים בדדי הכיור שהועלה במוכני של בן קטין. עמוד יחף וקדש לפני שתיטול את המחתה.',
      },
      grantProp: 'machtah',
    },
    {
      actorKind: 'gate_watch_kohen',
      actorName: { en: 'Watchman of the Great Gate', he: 'שומר השער הגדול' },
      actionVerb: { en: 'Check the dawn signal', he: 'קבל את אות השחר' },
      greeting: {
        en: '“Barkai! The eastern sky shines all the way to Chevron! Listen closely for the signal to the shochet.”',
        he: '״ברקאי! האיר פני כל המזרח עד שבחברון! הקשב לאות המדויק לשוחט.״',
      },
    },
    {
      actorKind: 'ketores_altar',
      actorName: { en: 'Golden Altar of Incense', he: 'מזבח הזהב לקטורת' },
      actionVerb: { en: 'Offer the Ketores', he: 'הקטר את הקטורת' },
      greeting: {
        en: 'Glowing coals shimmer upon the golden Mizbeach HaZahav in hushed silence. Your golden bazach brims with eleven spices.',
        he: 'גחלים לוחשות על מזבח הזהב בדממת קודש. בידך בזך הזהב המלא באחד עשר סממני הקטורת.',
      },
      grantProp: 'ketores_bazach',
    },
    {
      actorKind: 'ulam_birkas',
      actorName: { en: 'Brother Kohanim on the Steps', he: 'אחיך הכהנים על המעלות' },
      actionVerb: { en: 'Recite Birkas Kohanim', he: 'שא כפיך לברכת כהנים' },
      greeting: {
        en: '“Stand beside us facing the congregation, brother — it is time to bless the Nation of Israel!”',
        he: '״עמוד לצידנו מול הקהל, אחינו — הגיעה השעה לברך את עם ישראל!״',
      },
    },
  ],
  bikkurim_shavuos: [
    {
      actorKind: 'bikkurim_stand',
      actorName: { en: 'Orchard Basket Stand', he: 'דוכן סלי הביכורים' },
      actionVerb: { en: 'Pack your Bikkurim basket', he: 'סדר את טנא הביכורים' },
      greeting: {
        en: 'Freshly ripened first fruits of Eretz Yisrael lie ready before you. Choose only what the Torah commands for Bikkurim.',
        he: 'פירות הביכורים של ארץ ישראל פרוסים לפניך. בחר רק את המינים שנצטווינו עליהם בתורה.',
      },
      grantProp: 'bikkurim_basket',
    },
    {
      actorKind: 'gilded_ox_artisan',
      actorName: { en: 'Jerusalem Artisan & Gilded Ox', he: 'אומן ירושלמי והשור המוזהב' },
      actionVerb: { en: 'Greet the artisan', he: 'שוחח עם האומן' },
      greeting: {
        en: 'The flute plays ahead of the gilded-horn ox crowned with olive leaves as the Jerusalem craftsmen notice your procession!',
        he: 'החליל מכה לפני השור שקרניו מצופות זהב ועטרת זית בראשו, ובעלי האומנויות מביטים בתהלוכה!',
      },
    },
    {
      actorKind: 'bikkurim_nikanor',
      actorName: { en: 'Entrance to the Azarah', he: 'שער הכניסה לעזרה' },
      actionVerb: { en: 'Step onto Har HaBayis', he: 'עלה אל העזרה עם הטנא' },
      greeting: {
        en: '“Here begins the inner ascent! Decide how your basket will be carried before the singing Leviim.”',
        he: '״כאן מתחילה העלייה אל הפנים! החלט מי יישא את סל הביכורים לפני שירת הלוויים.״',
      },
    },
    {
      actorKind: 'bikkurim_kohen',
      actorName: { en: 'Kohen at the Southwest Horn', he: 'כהן בקרן המזבח' },
      actionVerb: { en: 'Wave & recite Arami Oved Avi', he: 'הנף וקרא מקרא ביכורים' },
      greeting: {
        en: '“Hold the rim of your basket while I place my hands beneath yours — now wave it before Hashem!”',
        he: '״אחוז בשפת הטנא בעוד אני מניח ידיי תחת ידיך — ונניף יחד לפני ה׳!״',
      },
    },
  ],
  yom_kippur_kohen_gadol: [
    {
      actorKind: 'yk_lavan_screen',
      actorName: { en: 'Linen Immersion Screen', he: 'סדין הבוץ לטבילה' },
      actionVerb: { en: 'Change into Bigdei Lavan', he: 'לבש בגדי לבן' },
      greeting: {
        en: 'The Kohanim hold up the pure white linen screen as you prepare to remove your eight Bigdei Zahav.',
        he: 'הכהנים פורסים את סדין הבוץ הלבן בעודך פושט את שמונת בגדי הזהב.',
      },
      grantProp: 'bigdei_lavan',
    },
    {
      actorKind: 'yk_segan_goats',
      actorName: { en: 'Segan & Two Goats', he: 'הסגן ושני השעירים' },
      actionVerb: { en: 'Draw the golden Goralos', he: 'הטל את הגורלות בקלפי' },
      greeting: {
        en: '“My master Kohen Gadol, the wooden Kalpi and both goats stand ready to your right and left.”',
        he: '״אישי כהן גדול, הקלפי ושני השעירים השווים עומדים לימינך ולשמאלך.״',
      },
    },
    {
      actorKind: 'yk_devir_stone',
      actorName: { en: 'Inside Kodesh HaKodashim', he: 'לפני ולפנים — קודש הקודשים' },
      actionVerb: { en: 'Offer the Yom Kippur Ketores', he: 'הקטר קטורת לפני ולפנים' },
      greeting: {
        en: 'Utter awe fills the Holy of Holies. Fragrant incense billows upward as all Israel waits breathlessly outside.',
        he: 'יראת רוממות ממלאת את קודש הקודשים. ענן הקטורת עולה בעוד כל ישראל ממתינים בחוץ בדממה.',
      },
    },
    {
      actorKind: 'yk_crimson_wool',
      actorName: { en: 'Crimson Wool at the Ulam', he: 'לשון של זהורית בפתח האולם' },
      actionVerb: { en: 'Behold the crimson thread', he: 'הבט בלשון הזהורית' },
      greeting: {
        en: 'A hush sweeps the packed Azarah as every eye lifts toward the crimson strip tied at the towering doorway!',
        he: 'דממת התרגשות אופפת את העזרה כשכל העיניים נשואות אל לשון הזהורית שבפתח האולם!',
      },
      grantProp: 'wool_whitened',
    },
  ],
  sukkos_simchas_beis_hashoevah: [
    {
      actorKind: 'shiloach_spring',
      actorName: { en: 'Water-Drawing Kohen at Shiloach', he: 'הכהן השואב במעיין השילוח' },
      actionVerb: { en: 'Fill the golden flask', he: 'מלא את צלוחית הזהב' },
      greeting: {
        en: '“Chag Sameach! Hear the joyful crowd singing as we dip the golden tzelochis into the living Shiloach spring!”',
        he: '״חג שמח! שמע את שירת ההמונים כשאנו טובלים את צלוחית הזהב במי מעיין השילוח החיים!״',
      },
      grantProp: 'shiloach_flask',
    },
    {
      actorKind: 'water_gate_trumpets',
      actorName: { en: 'Trumpeters of Sha’ar HaMayim', he: 'תוקעי החצוצרות בשער המים' },
      actionVerb: { en: 'Enter Sha’ar HaMayim', he: 'היכנס בשער המים' },
      greeting: {
        en: '“Tekiah — Teruah — Tekiah! Welcome with the living spring water at Sha’ar HaMayim!”',
        he: '״תקיעה — תרועה — תקיעה! ברוך הבא עם המים החיים בשער המים!״',
      },
    },
    {
      actorKind: 'nisuch_sefalim',
      actorName: { en: 'Silver Sefalim on the Mizbeach', he: 'ספלי הכסף בראש המזבח' },
      actionVerb: { en: 'Pour Nisuch HaMayim', he: 'נסך את המים בספל הכסף' },
      greeting: {
        en: 'Standing atop the towering Altar at the southwest corner, two gleaming silver bowls await the water and wine!',
        he: 'בראש המזבח בקרן דרומית־מערבית ממתינים שני ספלי הכסף לניסוך המים והיין!',
      },
    },
    {
      actorKind: 'torch_dancer',
      actorName: { en: 'Chasidim & 50-Amah Golden Lamps', he: 'חסידים ואנשי מעשה תחת המנורות' },
      actionVerb: { en: 'Join the Torch Dance', he: 'הצטרף לשמחת בית השואבה' },
      greeting: {
        // Mishnah Sukkah 5:2 counts four bowls and four ladders for each lampstand; it gives no number of lampstands.
        en: '“Come dance beneath the 50-amah golden lampstands, each with its four golden bowls and four ladders! All Jerusalem shines like midday!”',
        he: '״בוא ורקוד תחת מנורות הזהב בנות חמישים האמה, ארבעה ספלים של זהב וארבעה סולמות לכל אחת ואחת! כל חצר בירושלים מאירה כאור היום!״',
      },
    },
  ],
  levi_duchan_watch: [
    {
      actorKind: 'gate_watch_officer',
      // One name for every era. playthroughs.ts names the Ish Har HaBayis in the later Houses, where there is a Har HaBayis.
      actorName: { en: 'Officer of the night watch', he: 'ממונה על משמר הלילה' },
      actionVerb: { en: 'Greet the officer', he: 'קבל את פני הממונה' },
      greeting: {
        en: '“Are you awake, Levi? Stand firm at your post. The whole night belongs to the watch!”',
        he: '״ער אתה, לוי? עמוד איתן במשמרתך. כל הלילה שייך למשמר!״',
      },
    },
    {
      actorKind: 'bikkurim_nikanor',
      actorName: { en: 'Levite keeper of the instruments', he: 'לוי הממונה על כלי השיר' },
      actionVerb: { en: 'Take the instruments', he: 'קח את כלי השיר' },
      greeting: {
        en: '“Take the kinnor and the nevel, and carry the cymbals with care. At least twelve Levi’im must stand on the Duchan today!”',
        he: '״קח את הכינור והנבל, ושא את המצלתיים בזהירות. לא פחות משנים עשר לוויים יעמדו היום על הדוכן!״',
      },
    },
    {
      actorKind: 'gate_watch_kohen',
      actorName: { en: 'The Segan with the cloths', he: 'הסגן והסודרים' },
      actionVerb: { en: 'Watch for the signal', he: 'המתן לאות' },
      greeting: {
        en: '“Stay on the Duchan. When my cloths rise, the cymbal sounds. Only then does your song begin!”',
        he: '״עמוד על הדוכן. כשהסודרים עולים הצלצל מצלצל, ורק אז מתחיל שירכם!״',
      },
    },
    {
      actorKind: 'bikkurim_nikanor',
      actorName: { en: 'Choir of the Levi’im', he: 'מקהלת הלוויים' },
      actionVerb: { en: 'Join the song', he: 'הצטרף לשיר' },
      greeting: {
        en: '“Lift your voice with the choir! At each pause the silver trumpets sound and the people bow down.”',
        he: '״הרם קולך עם המקהלה! בכל הפסקה תוקעים בחצוצרות הכסף והעם משתחוים.״',
      },
    },
  ],
  shabbos_watch_lechem: [
    {
      actorKind: 'ulam_birkas',
      actorName: { en: 'The leaving watch', he: 'המשמר היוצא' },
      actionVerb: { en: 'Receive the blessing', he: 'קבל את הברכה' },
      greeting: {
        en: '“Shabbos shalom! Our week is done and yours begins. Hear the blessing that we give you.”',
        he: '״שבת שלום! שבוענו תם ושלכם מתחיל. שמעו את הברכה שאנו מברכים אתכם.״',
      },
    },
    {
      actorKind: 'lechem_kohanim',
      actorName: { en: 'Eight Kohanim at the table', he: 'שמונה כהנים ליד השולחן' },
      actionVerb: { en: 'Change the loaves', he: 'החלף את הלחם' },
      greeting: {
        en: '“Four lift, four set down. Hand beside hand, and the table never stands bare!”',
        he: '״ארבעה נוטלים וארבעה מניחים. יד אצל יד, והשולחן אינו נשאר ריק לרגע!״',
      },
    },
    {
      actorKind: 'lechem_kohanim',
      actorName: { en: 'Kohanim at the two tables', he: 'הכהנים ליד שני השולחנות' },
      actionVerb: { en: 'Set down the old loaves', he: 'הנח את החלות הישנות' },
      greeting: {
        en: '“We raise in holiness and never lower. The old loaves go out on the golden table, and the frankincense goes up on the altar.”',
        he: '״מעלין בקודש ואין מורידין. החלות הישנות יוצאות על שולחן הזהב והלבונה עולה על המזבח.״',
      },
    },
    {
      actorKind: 'lechem_kohanim',
      actorName: { en: 'Both watches', he: 'שני המשמרות' },
      actionVerb: { en: 'Share the loaves', he: 'חלק את הלחם' },
      greeting: {
        en: '“Take and eat! A week old, and still as warm as the hour they were baked.”',
        he: '״טלו ואכלו! בני שבוע, וחמים כבשעה שנאפו.״',
      },
    },
  ],
  parah_adumah_kohen: [
    {
      actorKind: 'kohen_pair',
      actorName: { en: 'Attendants of Lishkas Beis HaEven', he: 'משרתי לשכת בית האבן' },
      actionVerb: { en: 'Prepare for the burning', he: 'התכונן לשריפה' },
      greeting: {
        en: '“For seven days you stay apart, and the water of purification is sprinkled on you. Keep yourself pure for the burning.”',
        he: '״שבעה ימים תהיה פרוש ויזו עליך ממי החטאת. שמור על טהרתך לקראת השריפה.״',
      },
    },
    {
      actorKind: 'kohen_pair',
      actorName: { en: 'Kohanim leading the heifer', he: 'הכהנים המוליכים את הפרה' },
      actionVerb: { en: 'Lead the heifer', he: 'הוצא את הפרה' },
      greeting: {
        en: '“A heifer that is wholly red and has never borne a yoke! Walk before her to the east and keep to the path of purity.”',
        he: '״פרה אדומה תמימה אשר לא עלה עליה עול! לך לפניה מזרחה ושמור על דרך הטהרה.״',
      },
    },
    {
      actorKind: 'kohen_pair',
      actorName: { en: 'Fellow Kohanim at the pyre', he: 'הכהנים אצל המדורה' },
      actionVerb: { en: 'Sprinkle seven times', he: 'הזה שבע פעמים' },
      greeting: {
        en: '“Face the doorway of the Heichal. Dip, sprinkle and count, seven times, in silence and in purity.”',
        he: '״פנה אל פתח ההיכל. טבול, הזה וספור, שבע פעמים, בדממה ובטהרה.״',
      },
    },
    {
      actorKind: 'kohen_pair',
      actorName: { en: 'Kohanim at the burning', he: 'הכהנים בשריפת הפרה' },
      actionVerb: { en: 'Cast the cedar and hyssop', he: 'השלך את הארז והאזוב' },
      greeting: {
        en: '“Cedar wood, hyssop and crimson wool. Cast them into the fire, then wait for the ashes.”',
        he: '״עץ ארז, אזוב ושני תולעת. השלך אותם אל תוך השריפה והמתן לאפר.״',
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Era-Adapted Walkable Coordinates (verified against WalkGround in flythrough.ts)
// ---------------------------------------------------------------------------

const DG = HERODIAN_AMOS.doubleGate; // Approx [-99, 491]
type Pt = readonly [number, number];
/**
 * Up through the Double Gate by the eastern lane of its tunnel. A row of piers stands on the middle line (x = DG[0]), and the walls
 * of the tunnel go on to the end of the balustrade at DG[1] - 149, so he turns off only after it. The tunnel stands square to the
 * wall, so the lane drifts a little to the west.
 */
const DOUBLE_GATE_LANE: readonly Waypoint[] = [[DG[0] + 4.5, DG[1] + 6], [DG[0] + 3, DG[1] - 86], [DG[0] + 1.5, DG[1] - 153]];

function camAt(sx: number, sz: number, tx: number, tz: number, floorY: number, fov = 58): { pos: Vec3; target: Vec3; fov: number } {
  return {
    pos: [sx, floorY + PILGRIM_EYE, sz],
    target: [tx, floorY + 2.8, tz],
    fov,
  };
}

/**
 * Waypoints (amos x,z) that skirt the golden incense altar standing on the Heichal axis (about 1.1 square, |z| <= 0.55):
 * they pass 1.35 off the axis at incenseX ± 2 and rejoin the axis after it. `inward` walks west toward the Kodesh Kodashim,
 * `outward` reverses the same points on the way out. (Checked against the walker's girth and the Rishon menorahs and tables.)
 */
function aroundIncense(incenseX: number, dir: 'inward' | 'outward', side: 1 | -1 = 1): readonly Waypoint[] {
  const z = side < 0 ? -1.45 : 1.35;
  const east: Waypoint = [incenseX + 2, z];
  const west: Waypoint = [incenseX - 2, z];
  return dir === 'inward' ? [east, west] : [west, east];
}

/**
 * Mishkan and Shiloh. Inside the tent the Menorah (south, z 0.45..2.55) and the Shulchan (north, z -2.58..-1.42) stand
 * at x -112 and the incense altar at x -110 (|z| <= 0.55), so the lane past the altar runs at z = -0.99. The entrance post of
 * the Mishkan stands on the axis at x = -98.5, so the walk enters off-axis on the same lane, then rejoins the axis.
 */
const TENT_TO_INCENSE: readonly Waypoint[] = [[-91, -1.9, 1.2], [-111, -0.99], [-111, 0]];
const TENT_FROM_INCENSE: readonly Waypoint[] = [[-111, -0.99], [-96, -0.99]];
/** On foot before the incense altar, in the lane, east of the altar: the start of the way out. */
const TENT_INCENSE_LANE: Pt = [-107, -0.99];
/** Past the altar to the Paroches and back. The narrow turn waits until he has passed the altar and the Shulchan. */
const TENT_TO_PAROCHES: readonly Waypoint[] = [[-91, -1.9, 1.2], [-114.5, -0.95, 1.2]];
const TENT_FROM_PAROCHES: readonly Waypoint[] = [[-114.5, -1.05, 1.2], [-96, -0.99]];

/**
 * Between the two curtains (Yoma 5:1): the outer Paroches is open at its south end and the inner one at its north end, and the
 * passage between them is one amah. Each turn is a narrow one, so the walk never cuts through a curtain.
 */
const AMAH_TRAKSIN_IN: readonly Waypoint[] = [[-106, 0], [-110.8, 8.6, 1.2], [-114.2, 8.7, 1.2], [-113.9, -8.6, 1.2], [-117.4, -8.6, 1.2]];
const AMAH_TRAKSIN_OUT: readonly Waypoint[] = [[-118, 0], [-117.4, -8.6, 1.2], [-112.5, -8.7, 1.2], [-113.3, 8.6, 1.2], [-109.6, 8.6, 1.2], [-106, 0]];

/**
 * Second Temple Kohen morning, from the Kiyor back to the Ulam: it must not cross the Kevesh ramp (x -21..-5), its
 * low side ramp, the altar's southwest horn or the Kiyor, so it keeps to the lane between the Ulam foot and the altar
 * base (x -30.5) and goes up the flight.
 */
const KIYOR_TO_ULAM: readonly Waypoint[] = [[-30.5, 8], [-30.5, 0]];
/**
 * Second Temple Bikkurim: the basket is set down at the south-western corner of the altar, on its south side (Rambam, Bikkurim 3:12).
 * The Kohen stands south of that corner and the Yisrael comes to him from the south, between the low side ramp and the marble tables.
 * The altar begins at x = -29, so both of them stay out of the place between the Ulam and the altar, where no Yisrael may be.
 */
const BIKKURIM_AT_ALTAR: Pt = [-28.3, 23.2];
const BIKKURIM_TO_ALTAR: readonly Waypoint[] = [[24, 0], [18, 0], [16, 10], [6, 47.5], [-27, 48], [-28.2, 36], BIKKURIM_AT_ALTAR];
/** What the Yisrael sees as he comes from the south. The view is not west of the altar either: a visitor in VR stands where it is. */
const BIKKURIM_VIEW = camAt(-26, 34, -29, 19, 16);
/**
 * Second Temple, from the court east of the Kevesh to the foot of the Ulam flight: round the south end of the ramp (z 45), west of
 * its low side ramp and of the marble tables, then between the Kiyor and the altar's base.
 */
const KEVESH_TO_ULAM: readonly Waypoint[] = [[0, 47.5], [-24, 47.5], [-35.5, 38], [-35.5, 24.5], [-31, 19], [-31, 10], [-30.5, 0]];
/** Second Temple: from the head of the ramp to the two silver bowls at the south-west corner, with the Ulam behind them. */
const NISUCH_VIEW: StepWorldLayout['storyCamera'] = { pos: [-13, 28.6, 20], target: [-21, 26.4, 12], fov: 58 };
/** First Temple: the whole Yam Shel Shlomo on its twelve oxen (Melachim I 7:23-26). */
const YAM_VIEW: StepWorldLayout['storyCamera'] = { pos: [-21, 5.6, 39.5], target: [-37, 3.6, 46.5], fov: 58 };
/** Second Temple: the goats and the lots from the west, clear of the Levi'im on the Duchan. */
const LOTS_VIEW: StepWorldLayout['storyCamera'] = { pos: [-1.5, 20.3, -16.8], target: [7, 17.9, -22.8], fov: 58 };
type NewJourneyId = 'levi_duchan_watch' | 'shabbos_watch_lechem' | 'parah_adumah_kohen';
type NewJourneyEraGroup = 'tent' | 'bayis_rishon' | 'bayis_sheni_ezra' | 'bayis_sheni' | 'bayis_shlishi';

function lay(spawn: Pt, station: Pt, via: readonly Waypoint[], interactRadius: number, storyCamera: StepWorldLayout['storyCamera'], actorYaw?: number): StepWorldLayout {
  return { spawnAmos: spawn, stationAmos: station, autoWalkVia: via, interactRadius, storyCamera, actorYaw };
}

const FACE_EAST = Math.PI / 2;
const FACE_WEST = -Math.PI / 2;

/**
 * Where twelve Levi'im stand on the Duchan of the Second Temple while the player waits for the signal and sings. The builder of the
 * era places its singers on the fifteen steps instead, and the other Houses have a choir on the Duchan already (Arachin 2:3-6, Middos 2:6).
 */
export const DUCHAN_SINGERS: Partial<Record<TempleEraId, readonly Pt[]>> = {
  bayis_sheni: [-1, 1].flatMap((side) => Array.from({ length: 6 }, (_, i): Pt => [12.35, side * (4.8 + 1.9 * i)])),
};

/**
 * Layouts of the three later journeys (Levi on the Duchan, the Shabbos change of the watches, the Parah Adumah Kohen).
 * Every spawn, station and camera is checked against WalkGround in every era, with and without Ezras Nashim.
 * Most points are taken from layouts that the older journeys already use. Mishkan and Shiloh share one group.
 * The Parah stations stop at the head of the causeway (x about 270): WalkGround has no ground for Har HaMishchah itself.
 */
const NEW_JOURNEY_LAYOUTS: Record<NewJourneyId, Record<NewJourneyEraGroup, readonly StepWorldLayout[]>> = {
  levi_duchan_watch: {
    tent: [
      lay([-13, 12], [-33, -6], [[-25, 12.5], [-34, 9], [-33, -6]], 10, camAt(-32, -16, -33, -6, 0.04)),
      lay([-33, -6], [-52, -8], [[-39, 0], [-48, -4], [-52, -8]], 10, camAt(-44, -2, -52, -8, 0.04)),
      lay([-52, -8], [-45, 4], [[-48, -4], [-45, 4]], 10, { pos: [-57, 4.6, 9], target: [-44, 2.2, 2], fov: 58 }),
      lay([-45, 4], [-44, -4], [[-44, -4]], 10, { pos: [-52, 4.2, 5], target: [-44, 2.4, -4], fov: 58 }),
    ],
    bayis_rishon: [
      lay([116, 13], [92, 0], [[108, 10], [92, 0]], 12, camAt(104, 4, 85, 0, 0)),
      lay([92, 0], [60, -18], [[85, 0], [60, -18]], 11, { pos: [46.5, 3.8, -20], target: [61, 2.7, -17.5], fov: 58 }),
      lay([60, -18], [24, 3], [[56, 0], [34, 0], [24, 3]], 10, { pos: [8, 5, 12], target: [21, 2.6, -3], fov: 58 }),
      lay([24, 3], [22, -3], [[22, -3]], 10, { pos: [7.5, 5.6, 10], target: [20.5, 2.6, -5], fov: 58 }),
    ],
    bayis_sheni_ezra: [
      lay([212, 13], [176, 0], [[204, 10], [176, 0]], 12, camAt(190, 4, 166, 0, 0.04)),
      lay([176, 0], [106, 22], [[164, 0], [130, 8], [106, 22]], 11, camAt(126, 26, 76, 0, 6)),
      lay([106, 22], [10.4, 2.4], [[40, 0], [26, 0], [18, 0], [10.4, 2.4]], 10, { pos: [7, 20, -4], target: [15, 16.4, 4], fov: 58 }, FACE_EAST),
      lay([15.5, 0], [12.35, -2.6], [[12.35, -2.6]], 10, { pos: [7, 20, 4], target: [15, 16.4, -4], fov: 58 }, FACE_WEST),
    ],
    bayis_sheni: [
      lay([212, 6], [188, -12], [[200, 0], [188, -12]], 12, camAt(202, -26, 184, -8, 0, 58)),
      lay([188, -12], [106, 22], [[186, 0], [164, 0], [130, 8], [106, 22]], 11, camAt(126, 26, 76, 0, 6)),
      // The Segan stands west of the Duchan and faces the Levi'im. The views are from the altar side: from the gate its doors hide the Duchan.
      lay([106, 22], [10.4, 2.4], [[40, 0], [26, 0], [18, 0], [10.4, 2.4]], 10, { pos: [3.8, 19.8, -7], target: [13, 16.4, 4], fov: 58 }, FACE_EAST),
      lay([15.5, 0], [12.35, -2.6], [[12.35, -2.6]], 10, { pos: [3.8, 19.8, 7], target: [13, 16.4, -4.5], fov: 58 }, FACE_WEST),
    ],
    bayis_shlishi: [
      lay([262, 28], [260, 18], [[260, 18]], 12, camAt(264, 30, 258, 16, -3.5)),
      lay([260, 18], [152, 24], [[256, 0], [220, 0], [165, 0], [165, 24], [152, 24]], 12, camAt(172, 28, 130, 0, 0)),
      lay([152, 24], [42, 6], [[165, 24], [165, 0], [110, 0], [60, 0], [42, 6]], 10, camAt(46, 8, 35, 0, 4)),
      lay([42, 6], [42, -6], [[42, -6]], 10, camAt(46, -8, 35, 0, 4)),
    ],
  },
  shabbos_watch_lechem: {
    tent: [
      lay([-72, 9], [-52, 11], [[-66, 10], [-52, 11]], 10, { pos: [-44, 6.4, 13.5], target: [-56, 2, 4], fov: 58 }),
      lay([-52, 11], [-111, 0], [[-66, 10], [-80, 10], ...TENT_TO_INCENSE], 8, { pos: [-105, 3.4, -3.6], target: [-112, 2, -1.5], fov: 58 }),
      lay(TENT_INCENSE_LANE, [-91, 2], [...TENT_FROM_INCENSE, [-91, 2]], 10, { pos: [-84, 3.8, -4], target: [-94, 2.4, 3], fov: 58 }),
      lay([-91, 2], [-52, 11], [[-80, 10], [-66, 10], [-52, 11]], 10, { pos: [-60, 5.4, 14], target: [-51, 2.4, 8], fov: 58 }),
    ],
    bayis_rishon: [
      lay([16, 36], [6, 28], [[6, 28]], 10, camAt(16, 30, -13, 0, 0.06)),
      // From the east, along the lane between the tables of Shlomo, where the eight stand at the table of Moshe.
      lay([-50, 0], [-103, 0], [[6, 28], [-5, 45], [-21, 45], [-50, 0], [-68, 0], [-85, 0], ...aroundIncense(-96, 'inward'), [-103, 0]], 8, { pos: [-97.8, 5.6, -5], target: [-103.6, 1.6, -4.4], fov: 58 }),
      lay([-103, 0], [-58, 0], [...aroundIncense(-96, 'outward'), [-85, 0], [-70, 0], [-58, 0]], 10, { pos: [-66, 4.8, 2.5], target: [-40, 2.8, -1], fov: 58 }),
      lay([-58, 0], [-31, 46], [[-50, 0], [-36, 12], [-31, 46]], 10, YAM_VIEW),
    ],
    bayis_sheni_ezra: [
      // Over the heads of the people in Ezras Yisrael.
      lay([16, 44], [9, 34], [[9, 34]], 10, { pos: [17, 20.8, 41], target: [3, 17.4, 30], fov: 58 }),
      // East of the Shulchan, clear of the golden altar and of the Kohen Gadol in front of it.
      lay([-30.5, 0], [-97, -5.8], [[9, 34], ...KEVESH_TO_ULAM, [-45, 0], [-68, 0], [-88, -5], [-97, -5.8]], 8, { pos: [-87, 25.8, -7.5], target: [-103.5, 23.6, -4.5], fov: 58 }, FACE_WEST),
      // In the Ulam, between the golden table in the south and the marble one in the north (Shekalim 6:4).
      lay([-97, -5.8], [-57.5, 0], [[-88, -5], [-68, 0], [-57.5, 0]], 10, { pos: [-49, 26, 0], target: [-64, 23.8, 0], fov: 58 }, FACE_EAST),
      lay([-57.5, 0], [-31.5, 19.5], [[-46, 0], [-30.5, 2, 1.2], [-31, 12], [-31.5, 19.5]], 10, camAt(-26, 23, -35, 16.5, 16)),
    ],
    bayis_sheni: [
      // Over the heads of the people in Ezras Yisrael.
      lay([16, 44], [9, 34], [[9, 34]], 10, { pos: [17, 20.8, 41], target: [3, 17.4, 30], fov: 58 }),
      // East of the Shulchan, clear of the golden altar and of the Kohen Gadol in front of it.
      lay([-30.5, 0], [-97, -5.8], [[9, 34], ...KEVESH_TO_ULAM, [-45, 0], [-68, 0], [-88, -5], [-97, -5.8]], 8, { pos: [-87, 25.8, -7.5], target: [-103.5, 23.6, -4.5], fov: 58 }, FACE_WEST),
      // In the Ulam, between the golden table in the south and the marble one in the north (Shekalim 6:4).
      lay([-97, -5.8], [-57.5, 0], [[-88, -5], [-68, 0], [-57.5, 0]], 10, { pos: [-49, 26, 0], target: [-64, 23.8, 0], fov: 58 }, FACE_EAST),
      lay([-57.5, 0], [-31.5, 19.5], [[-46, 0], [-30.5, 2, 1.2], [-31, 12], [-31.5, 19.5]], 10, camAt(-26, 23, -35, 16.5, 16)),
    ],
    bayis_shlishi: [
      lay([34, 38], [27, 30], [[27, 30]], 10, { pos: [33, 9.4, 23], target: [25, 5, 32], fov: 58 }),
      // East of the Shulchan, as in the Second Temple.
      lay([-26, 2], [-97, -5.8], [[27, 30], [10, 47.5], [-14, 47.5], [-21, 43], [-21, 12], [-26, 2], [-44, 0], [-66, 0], [-88, -5], [-97, -5.8]], 8, { pos: [-87, 13.8, -7.5], target: [-103.5, 11.6, -4.5], fov: 58 }, FACE_WEST),
      lay([-97, -5.8], [-58, 0], [[-88, -5], [-66, 0], [-58, 0]], 10, { pos: [-52, 14, 0], target: [-64, 11.6, 0], fov: 60 }, FACE_EAST),
      lay([-58, 0], [-20, 26.5], [[-42, 0], [-26, 2], [-20.8, 7, 1.2], [-21, 24], [-20, 26.5]], 10, camAt(-14, 30, -22, 24, 4)),
    ],
  },
  parah_adumah_kohen: {
    tent: [
      lay([-44, -8], [-50.75, -10], [[-50.75, -10]], 10, camAt(-44, -8, -55, -10, 0.04)),
      lay([-50.75, -10], [20, 0], [[-46, -1], [-40, 0], [-35, -1], [-32, -14.5], [-20, -12.5], [20, 0]], 10, camAt(6, 6, 24, 0, 0.04)),
      lay([20, 0], [110, 0], [[60, 0], [110, 0]], 12, { pos: [98, 8.4, 7], target: [118, 2.8, -1], fov: 58 }),
      lay([110, 0], [122, 6], [[122, 6]], 12, { pos: [112, 7.8, -7], target: [128, 2.2, 1], fov: 58 }),
    ],
    bayis_rishon: [
      lay([16, -16], [7.25, -18], [[7.25, -18]], 10, camAt(16, -14, 7.25, -18, 0.06)),
      lay([7.25, -18], [272, 0], [[12, -4], [20, -2], [26, 0], [80, 0], [164, 0], [240, 0], [272, 0]], 12, camAt(262, 6, 330, 0, -3.5)),
      lay([272, 0], [270, -4], [[270, -4]], 12, camAt(1000, -3, 20, 0, 2)),
      lay([270, -4], [270, 4], [[270, 4]], 12, camAt(988, 6, 1006, 0, 2)),
    ],
    bayis_sheni_ezra: [
      lay([16, -16], [6.25, -22], [[6.25, -22]], 12, LOTS_VIEW),
      lay([6.25, -22], [272, 0], [[16, -6], [18, 0], [26, 0], [80, 0], [164, 0], [240, 0], [272, 0]], 12, camAt(262, 6, 330, 0, -3.5)),
      lay([272, 0], [270, -4], [[270, -4]], 12, camAt(1000, -3, 20, 0, 2)),
      lay([270, -4], [270, 4], [[270, 4]], 12, camAt(988, 6, 1006, 0, 2)),
    ],
    bayis_sheni: [
      lay([16, -16], [6.25, -22], [[6.25, -22]], 12, camAt(14.5, -14, 6.25, -22, 13.54, 56)),
      lay([6.25, -22], [272, 0], [[16, -6], [18, 0], [26, 0], [80, 0], [164, 0], [240, 0], [272, 0]], 12, { pos: [262, 3.44, 3], target: [330, 2.8, 0], fov: 58 }),
      lay([272, 0], [270, -4], [[270, -4]], 12, camAt(1000, -3, 20, 0, 2)),
      lay([270, -4], [268, 2], [[268, 2]], 12, camAt(988, 6, 1006, 0, 2)),
    ],
    bayis_shlishi: [
      lay([18.5, -21], [24.3, -26], [[24.3, -26]], 12, camAt(18.6, -21.6, 25, -25.9, 4)),
      lay([24.3, -26], [272, 0], [[24.3, -6], [27, 0], [40, 0], [60, 0], [164, 0], [240, 0], [272, 0]], 12, camAt(262, 6, 330, 0, -3.5)),
      lay([272, 0], [270, -4], [[270, -4]], 12, camAt(1000, -3, 20, 0, 2)),
      lay([270, -4], [270, 4], [[270, 4]], 12, camAt(988, 6, 1006, 0, 2)),
    ],
  },
};

/** The last two steps of the Parah Adumah on the summit of Givon. */
const GIVON_PARAH: readonly StepWorldLayout[] = [
  lay([20, 0], [46, 0], [[46, 0]], 12, { pos: [34, 8.4, 7], target: [54, 2.8, -1], fov: 58 }),
  lay([46, 0], [58, 6], [[58, 6]], 12, { pos: [48, 7.8, -7], target: [64, 2.2, 1], fov: 58 }),
];

export function resolveStepLayout(id: PlaythroughId, stepIdx: number, era: TempleEraId): StepWorldLayout {
  // --- 1. OLEH REGEL ON EREV PESACH (5 steps) ---
  if (id === 'oleh_regel_pesach') {
    if (era === 'mishkan' || era === 'shiloh' || era === 'givon') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [-13, 12], stationAmos: [-20, 8], autoWalkVia: [[-20, 8]], interactRadius: 12, storyCamera: camAt(-10, 14, -20, 8, 0.04) },
        { spawnAmos: [-20, 8], stationAmos: [-35, 0], autoWalkVia: [[-26, 12.5], [-35, 11], [-35, 0]], interactRadius: 10, storyCamera: camAt(-32, 7, -39, 0, 0.04) },
        { spawnAmos: [-35, 0], stationAmos: [-46, 8], autoWalkVia: [[-39, 0], [-46, 8]], interactRadius: 10, storyCamera: camAt(-42, 1, -46, 8, 0.04) },
        { spawnAmos: [-46, 8], stationAmos: [-52, -8], autoWalkVia: [[-48, -4], [-52, -8]], interactRadius: 10, storyCamera: camAt(-44, -8, -59, 0, 0.04) },
        { spawnAmos: [-52, -8], stationAmos: [-32, -8], autoWalkVia: [[-46, 0], [-39, 0], [-34, 0], [-32, -8]], interactRadius: 10, storyCamera: camAt(-34, -3, -32, -8, 0.04) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_rishon') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [116, 13], stationAmos: [108, 10], autoWalkVia: [[108, 10]], interactRadius: 12, storyCamera: camAt(122, 16, 108, 10, 0) },
        { spawnAmos: [108, 10], stationAmos: [92, 0], autoWalkVia: [[92, 0]], interactRadius: 10, storyCamera: camAt(104, 4, 85, 0, 0) },
        { spawnAmos: [92, 0], stationAmos: [54, 14], autoWalkVia: [[85, 0], [54, 14]], interactRadius: 11, storyCamera: camAt(68, 12, 54, 14, 0) },
        { spawnAmos: [54, 14], stationAmos: [8, 14], autoWalkVia: [[32, 0], [20, 0], [8, 14]], interactRadius: 11, storyCamera: { pos: [18, 6.6, 15], target: [-4, 2.8, 4], fov: 58 } },
        { spawnAmos: [8, 14], stationAmos: [60, -18], autoWalkVia: [[25, 0], [60, -18]], interactRadius: 11, storyCamera: { pos: [46.5, 3.8, -20], target: [61, 2.7, -17.5], fov: 58 } },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_sheni_ezra') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [212, 13], stationAmos: [204, 10], autoWalkVia: [[204, 10]], interactRadius: 12, storyCamera: camAt(222, 16, 204, 10, 0.04) },
        { spawnAmos: [204, 10], stationAmos: [176, 0], autoWalkVia: [[176, 0]], interactRadius: 10, storyCamera: camAt(190, 4, 166, 0, 0.04) },
        { spawnAmos: [176, 0], stationAmos: [110, 14], autoWalkVia: [[164, 0], [110, 14]], interactRadius: 11, storyCamera: camAt(130, 10, 110, 14, 6) },
        { spawnAmos: [110, 14], stationAmos: [8, 16], autoWalkVia: [[40, 0], [24, 0], [8, 16]], interactRadius: 11, storyCamera: camAt(18, 16, -13, 0, 16) },
        { spawnAmos: [8, 16], stationAmos: [120, -18], autoWalkVia: [[26, 0], [120, -18]], interactRadius: 11, storyCamera: camAt(95, -14, 120, -18, 6) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_shlishi') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [262, 28], stationAmos: [260, 18], autoWalkVia: [[260, 18]], interactRadius: 12, storyCamera: camAt(264, 30, 258, 16, -3.5) },
        { spawnAmos: [240, 0], stationAmos: [220, 0], autoWalkVia: [[258, 0], [228, 0], [220, 0]], interactRadius: 10, storyCamera: camAt(236, 4, 210, 0, 0) },
        { spawnAmos: [220, 0], stationAmos: [152, 16], autoWalkVia: [[195, 0], [152, 16]], interactRadius: 11, storyCamera: camAt(172, 12, 152, 16, 0) },
        { spawnAmos: [152, 16], stationAmos: [26, 26], autoWalkVia: [[110, 0], [60, 0], [26, 0], [26, 26]], interactRadius: 12, storyCamera: camAt(36, 32, 22, 20, 9.5, 58) },
        { spawnAmos: [26, 26], stationAmos: [165, -20], autoWalkVia: [[26, 0], [75, 0], [165, 0], [165, -20]], interactRadius: 12, storyCamera: camAt(140, -16, 165, -20, 0) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    // Default: Herodian bayis_sheni (Southern Steps -> Chuldah -> Herodian Esplanade -> Azarah -> Exit)
    // Stage 1 sits on the flat open southern plaza at DG[0] + 5, clear of both Ophel mikva'os (u = -10 ends at
    // DG[0] - 3.8; u = +18 starts at DG[0] + 14.3) and HULDAH_APPROACH (DG[0] - 22.9 ± 3.1).
    // Terrain height verified via terrainHeightAt (~ -45.9 to -48.4 amos).
    const steps: StepWorldLayout[] = [
      {
        spawnAmos: [DG[0] + 5, DG[1] + 64],
        stationAmos: [DG[0] + 5, DG[1] + 50],
        autoWalkVia: [[DG[0] + 5, DG[1] + 50]],
        interactRadius: 12,
        // Grounded Bayis Sheni Ophel terrain: station y ≈ -45.9, spawn y ≈ -48.4.
        storyCamera: { pos: [DG[0] + 5, -42.3, DG[1] + 68], target: [DG[0] + 5, -44.2, DG[1] + 50], fov: 58 },
      },
      {
        spawnAmos: [DG[0] + 5, DG[1] + 50],
        stationAmos: [DG[0], DG[1] + 10],
        autoWalkVia: [[DG[0] + 5, DG[1] + 34], [DG[0], DG[1] + 34], [DG[0], DG[1] + 10]],
        interactRadius: 10,
        // Verified Southern Steps heights: landing = -25.4, d=10 step = -29.5, d=28 step = -38.8, portal top = -9.0.
        storyCamera: { pos: [DG[0] - 6, -33.4, DG[1] + 28], target: [DG[0] - 2, -25.7, DG[1] + 8], fov: 60 },
      },
      {
        // On the open part of the stairs, north of the hood.
        spawnAmos: [DG[0] + 2.5, DG[1] - 108],
        stationAmos: [DG[0] + 16, DG[1] - 152],
        // Up the eastern lane of the double tunnel, then round the end of the balustrade.
        autoWalkVia: [...DOUBLE_GATE_LANE, [DG[0] + 16, DG[1] - 152]],
        interactRadius: 11,
        // Clear of the Double Gate exit hood & east balustrade/pier (|u| <= 12.46, d = -148.4..-85.1).
        storyCamera: camAt(DG[0] + 26, DG[1] - 138, DG[0] + 14, DG[1] - 152, 0.04, 58),
      },
      {
        spawnAmos: [15.5, 11.5],
        stationAmos: [6, 18],
        // Through the southern entrance of the Soreg, up the twelve steps to the south gate of Ezras Nashim, then west up the
        // fifteen steps and through Sha'ar Nikanor. The waypoint after the gate keeps him clear of its open leaves.
        autoWalkVia: [[95.5, 90], [95.5, 0], [26, 0], [17, 1], [6, 18]],
        interactRadius: 12,
        // Clear Azarah sightline framing azarah_kohen ([6, 18]) and Mizbeach HaOlah ([-13, 0]).
        storyCamera: { pos: [16, 16 + 3.6, 28], target: [2, 16 + 2.8, 13], fov: 58 },
      },
      {
        spawnAmos: [168, -4],
        stationAmos: [188, -12],
        // Straight out through the eastern entrance of the Soreg, which ends at x = 176.
        autoWalkVia: [[17, 1], [26, 0], [80, 0], [164, 0], [184, 0], [188, -12]],
        interactRadius: 12,
        // Outside Ezras Nashim (x1 = 163) and Soreg (x1 = 176) on the outer Har HaBayis court (level 0), looking back west at twilight.
        storyCamera: camAt(202, -26, 184, -8, 0, 58),
      },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }

  // --- 2. KOHEN ON WATCH: MORNING PAYIS (5 steps) ---
  if (id === 'kohen_morning_payis') {
    if (era === 'mishkan' || era === 'shiloh' || era === 'givon') {
      const steps: StepWorldLayout[] = [
        // Order (Tamid 1:2–4): first Payis, then the Kiyor, then Terumas HaDeshen and the dawn signal.
        { spawnAmos: [-72, 9], stationAmos: [-52, 11], autoWalkVia: [[-66, 10], [-52, 11]], interactRadius: 10, storyCamera: camAt(-46, 12, -59, 0, 0.04) },
        { spawnAmos: [-52, 11], stationAmos: [-75.6, 4.2], autoWalkVia: [[-66, 10], [-75.6, 4.2]], interactRadius: 11, storyCamera: camAt(-70, 9, -80, 0, 0.04) },
        { spawnAmos: [-75.6, 4.2], stationAmos: [-92, 0], autoWalkVia: [[-75.4, 9.5, 1.2], [-81, 9.5], [-92, 0]], interactRadius: 9, storyCamera: camAt(-86, 2, -99, 0, 0.04) },
        { spawnAmos: [-92, 0], stationAmos: [-111, 0], autoWalkVia: TENT_TO_INCENSE, interactRadius: 8, storyCamera: camAt(-105, 1, -115, 0, 0.04) },
        { spawnAmos: TENT_INCENSE_LANE, stationAmos: [-91, 2], autoWalkVia: [...TENT_FROM_INCENSE, [-91, 2]], interactRadius: 10, storyCamera: camAt(-94, 2, -65, 0, 0.04) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_rishon') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [-20, 26], stationAmos: [6, 28], autoWalkVia: [[-23, 43], [-13, 46], [4, 43], [6, 28]], interactRadius: 10, storyCamera: camAt(16, 30, -13, 0, 0.06) },
        { spawnAmos: [6, 28], stationAmos: [-31, 46], autoWalkVia: [[4, 43], [-13, 46], [-31, 46]], interactRadius: 11, storyCamera: YAM_VIEW },
        { spawnAmos: [-31, 46], stationAmos: [-50, 0], autoWalkVia: [[-36, 12], [-50, 0]], interactRadius: 10, storyCamera: camAt(-42, 4, -68, 0, 0.06) },
        { spawnAmos: [-50, 0], stationAmos: [-103, 0], autoWalkVia: [[-68, 0], [-85, 0], ...aroundIncense(-96, 'inward'), [-103, 0]], interactRadius: 8, storyCamera: camAt(-94, 2, -110, 0, 0.08) },
        { spawnAmos: [-103, 0], stationAmos: [-58, 0], autoWalkVia: [...aroundIncense(-96, 'outward'), [-85, 0], [-70, 0], [-58, 0]], interactRadius: 10, storyCamera: camAt(-60, 0, -10, 0, 0.12) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      const steps: StepWorldLayout[] = [
        // The Kiyor stands at (-35, 16.5), south of the full-width Ulam flight (|z| ≤ 12). The station is south-east of it, off its footprint.
        // He starts south of the Kevesh. The strip between the Kevesh and its low side ramp (x -27..-22) is closed on every side.
        { spawnAmos: [-24, 47], stationAmos: [6, 34], autoWalkVia: [[-24, 47.5], [0, 47.5], [6, 34]], interactRadius: 10, storyCamera: camAt(18, 44, 2, 36, 13.54, 58) },
        { spawnAmos: [6, 34], stationAmos: [-31.5, 19.5], autoWalkVia: [[0, 47.5], [-33, 47.5], [-34.5, 25], [-31.5, 19.5]], interactRadius: 12, storyCamera: { pos: [-26, 21, 24], target: [-31.5, 18.5, 19.5], fov: 58 } },
        { spawnAmos: [-31.5, 19.5], stationAmos: [-30.5, 0], autoWalkVia: KIYOR_TO_ULAM, interactRadius: 10, storyCamera: { pos: [-31.0, 16 + 4.5, 12.5], target: [-32.5, 16 + 4.0, -1], fov: 56 } },
        { spawnAmos: [-30.5, 0], stationAmos: [-93.5, 0], autoWalkVia: [[-45, 0], [-68, 0], [-93.5, 0]], interactRadius: 8, storyCamera: { pos: [-85, 22 + PILGRIM_EYE, 4.5], target: [-95.5, 24.5, -0.5], fov: 58 } },
        { spawnAmos: [-93.5, 0], stationAmos: [-46, 0], autoWalkVia: [[-68, 0], [-46, 0]], interactRadius: 10, storyCamera: camAt(-48, 0, 10, 0, 22) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    // Default: bayis_shlishi
    const steps: StepWorldLayout[] = [
      { spawnAmos: [-16, 25], stationAmos: [24, 30], autoWalkVia: [[-16, 25], [-15.5, 47], [0, 49], [24, 49], [24, 30]], interactRadius: 10, storyCamera: camAt(34, 38, 22, 29, 4, 56) },
      { spawnAmos: [24, 30], stationAmos: [-16.55, 28.65], autoWalkVia: [[24, 49], [0, 49], [-21, 49], [-21, 31], [-16.55, 28.65]], interactRadius: 12, storyCamera: camAt(-14, 30, -22, 24, 4) },
      { spawnAmos: [-16.55, 28.65], stationAmos: [-26, 2], autoWalkVia: [[-16.55, 32, 1.2], [-21.8, 32, 1.2], [-21, 12], [-26, 2]], interactRadius: 10, storyCamera: camAt(-20, 6, -34, 2, 4) },
      { spawnAmos: [-26, 2], stationAmos: [-84, 0], autoWalkVia: [[-44, 0], [-66, 0], [-84, 0]], interactRadius: 8, storyCamera: camAt(-76, 2, -94, 0, 10) },
      { spawnAmos: [-84, 0], stationAmos: [-42, 0], autoWalkVia: [[-64, 0], [-42, 0]], interactRadius: 10, storyCamera: { pos: [-52, 13.6, 0], target: [-20, 11, 0], fov: 58 } },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }

  // --- 3. BRINGING BIKKURIM ON SHAVUOS (4 steps) ---
  if (id === 'bikkurim_shavuos') {
    if (era === 'shiloh') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [-11, 10], stationAmos: [-18, 6], autoWalkVia: [[-18, 6]], interactRadius: 12, storyCamera: camAt(-8, 12, -18, 6, 0.04) },
        { spawnAmos: [-18, 6], stationAmos: [-32, 0], autoWalkVia: [[-32, 0]], interactRadius: 10, storyCamera: camAt(-24, 4, -39, 0, 0.04) },
        { spawnAmos: [-32, 0], stationAmos: [-46, 6], autoWalkVia: [[-39, 0], [-46, 6]], interactRadius: 10, storyCamera: camAt(-39, 4, -59, 0, 0.04) },
        { spawnAmos: [-46, 6], stationAmos: [-66, 8], autoWalkVia: [[-50, 12.5], [-62, 12.5], [-66, 8]], interactRadius: 10, storyCamera: camAt(-70, 10, -59, 0, 0.04) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_rishon') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [118, 12], stationAmos: [110, 8], autoWalkVia: [[110, 8]], interactRadius: 12, storyCamera: camAt(126, 16, 110, 8, 0) },
        { spawnAmos: [110, 8], stationAmos: [72, 10], autoWalkVia: [[85, 0], [72, 10]], interactRadius: 10, storyCamera: { pos: [62, 4.4, 3], target: [73, 2.6, 11], fov: 58 } },
        { spawnAmos: [72, 10], stationAmos: [30, 0], autoWalkVia: [[30, 0]], interactRadius: 10, storyCamera: camAt(42, 4, 25, 0, 0) },
        { spawnAmos: [30, 0], stationAmos: [-23, 17.5], autoWalkVia: [[20, 0], [8, 14], [-2, 46], [-21, 47.5], [-23, 24]], interactRadius: 11, storyCamera: camAt(-33, 27, -21, 13, 0) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_sheni_ezra') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [212, 12], stationAmos: [204, 8], autoWalkVia: [[204, 8]], interactRadius: 12, storyCamera: camAt(224, 16, 204, 8, 0.04) },
        { spawnAmos: [204, 8], stationAmos: [140, 10], autoWalkVia: [[164, 0], [140, 10]], interactRadius: 10, storyCamera: camAt(156, 8, 140, 10, 6) },
        { spawnAmos: [140, 10], stationAmos: [36, 0], autoWalkVia: [[36, 0]], interactRadius: 10, storyCamera: camAt(52, 4, 24, 0, 6) },
        { spawnAmos: [36, 0], stationAmos: BIKKURIM_AT_ALTAR, autoWalkVia: BIKKURIM_TO_ALTAR, interactRadius: 11, storyCamera: BIKKURIM_VIEW },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_shlishi') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [262, 24], stationAmos: [258, 16], autoWalkVia: [[258, 16]], interactRadius: 12, storyCamera: camAt(262, 24, 258, 16, -3.5) },
        { spawnAmos: [258, 16], stationAmos: [174, 12], autoWalkVia: [[258, 0], [224, 0], [174, 0], [174, 12]], interactRadius: 11, storyCamera: camAt(177, 18, 173, 12, 0) },
        { spawnAmos: [174, 12], stationAmos: [82, 0], autoWalkVia: [[174, 0], [82, 0]], interactRadius: 11, storyCamera: camAt(96, 4, 70, 0, 4) },
        // On the south side of the south-western corner of the altar, not west of it (Rambam, Bikkurim 3:12).
        { spawnAmos: [82, 0], stationAmos: [-15.3, 23.2], autoWalkVia: [[60, 0], [28, 0], [28, 49], [-14, 49], [-15.2, 36], [-15.3, 23.2]], interactRadius: 11, storyCamera: camAt(-12.5, 34, -16.5, 19, 4) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    // Default: bayis_sheni
    // Clear plaza corridor between the Ophel rock-cut mikva'os at u = -10 (width 6.6) and u = +18 (width 6.2),
    // south of the Southern Steps foot (d ≈ 39.9), so spawn eye height has an unobstructed view of bikkurim_stand.
    const steps: StepWorldLayout[] = [
      {
        spawnAmos: [DG[0] + 2, DG[1] + 62],
        stationAmos: [DG[0] + 2, DG[1] + 46],
        autoWalkVia: [[DG[0] + 2, DG[1] + 46]],
        interactRadius: 12,
        storyCamera: { pos: [DG[0] + 2, -40.5, DG[1] + 63], target: [DG[0] + 2, -41.7, DG[1] + 46], fov: 58 },
      },
      {
        spawnAmos: [DG[0] + 2, DG[1] + 58],
        stationAmos: [DG[0] + 2, DG[1] + 46],
        autoWalkVia: [[DG[0] + 2, DG[1] + 46]],
        interactRadius: 10,
        // Gentle open Southern Plaza south of the steps foot (d ≈ 39.9), clear of both Ophel mikva'os.
        storyCamera: { pos: [DG[0] + 2, -43.1, DG[1] + 59], target: [DG[0] + 2, -42.4, DG[1] + 46], fov: 58 },
      },
      {
        spawnAmos: [54, 4],
        stationAmos: [38, 0],
        autoWalkVia: [...DOUBLE_GATE_LANE, [186, 100], [186, 0], [164, 0], [38, 0]],
        interactRadius: 11,
        // Looking west toward Nikanor Gate & the monumental Sanctuary, offset slightly north/right to clear .pt-card.
        storyCamera: { pos: [54, 15, -2.5], target: [16, 15.5, 2.2], fov: 60 },
      },
      {
        spawnAmos: [38, 0],
        stationAmos: BIKKURIM_AT_ALTAR,
        autoWalkVia: BIKKURIM_TO_ALTAR,
        interactRadius: 11,
        storyCamera: BIKKURIM_VIEW,
      },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }

  // --- 4. YOM KIPPUR: IN THE KOHEN GADOL'S FOOTSTEPS (4 steps) ---
  if (id === 'yom_kippur_kohen_gadol') {
    if (era === 'mishkan' || era === 'shiloh' || era === 'givon') {
      const steps: StepWorldLayout[] = [
        // Order (Vayikra 16:4–10 · Yoma 3:6–4:1): Bigdei Lavan and the first Viduy, then the lots, then the inner service.
        { spawnAmos: [-44, -8], stationAmos: [-88, 6], autoWalkVia: [[-60, -12], [-80, -6], [-88, 6]], interactRadius: 9, storyCamera: camAt(-80, 6, -96, 0, 0.04) },
        { spawnAmos: [-88, 6], stationAmos: [-50.75, -10], autoWalkVia: [[-80, 10], [-70, 10], [-52, 10], [-50.75, -10]], interactRadius: 11, storyCamera: { pos: [-43.5, 5.6, -4], target: [-52, 1.8, -11.5], fov: 58 } },
        { spawnAmos: [-50.75, -10], stationAmos: [-121, 0], autoWalkVia: [[-49, -11], [-49, 12.5], [-62, 12.5], [-80, 10], [-88, 6], ...TENT_TO_PAROCHES, [-121, 0]], interactRadius: 7, storyCamera: { pos: [-120, 3.4, 3.6], target: [-125.5, 2, -0.6], fov: 58 } },
        { spawnAmos: [-121, 0], stationAmos: [-92, 0], autoWalkVia: [...TENT_FROM_PAROCHES, [-92, 0]], interactRadius: 9, storyCamera: camAt(-84, 4, -99, 0, 0.04) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_rishon') {
      const steps: StepWorldLayout[] = [
        { spawnAmos: [16, -16], stationAmos: [-44, 6], autoWalkVia: [[7.25, -18], [-27, -18.5], [-44, 6]], interactRadius: 10, storyCamera: camAt(-36, 8, -68, 0, 0.06) },
        { spawnAmos: [-44, 6], stationAmos: [7.25, -18], autoWalkVia: [[-32, -13], [-27, -18.5], [7.25, -18]], interactRadius: 12, storyCamera: camAt(16, -14, 7.25, -18, 0.06) },
        { spawnAmos: [7.25, -18], stationAmos: [-118, 0], autoWalkVia: [[-27, -18.5], [-44, 0], [-66, 0], ...aroundIncense(-96, 'inward', -1), [-104, 0], [-113, 0], [-118, 0]], interactRadius: 7, storyCamera: camAt(-116, 0, -124, 0, 0.08) },
        { spawnAmos: [-118, 0], stationAmos: [-50, 4], autoWalkVia: [[-113, 0], [-104, 0], ...aroundIncense(-96, 'outward', -1), [-70, 0], [-50, 4]], interactRadius: 10, storyCamera: camAt(-42, 6, -68, 0, 0.06) },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      const steps: StepWorldLayout[] = [
        {
          // Bigdei Lavan first (Vayikra 16:4, Yoma 3:6). South of Mizbeach (z <= 16), Kiyor (z <= 18.8), and clear west of the sunken N-S amah ha'mayim channel (x = -29.6..-28.6).
          spawnAmos: [16, -16],
          stationAmos: [-35.5, 24],
          autoWalkVia: [[6.25, -22], [-28.5, -21.5], [-32.4, -17], [-31, 22.5], [-35.5, 24]],
          interactRadius: 10,
          // Level view looking north straight onto the linen screen & both Kohanim; clears Mizbeach, Kevesh ramp, Kiyor & channel.
          storyCamera: { pos: [-35.5, 16 + 3.8, 36], target: [-35.5, 16 + 2.4, 24], fov: 56 },
        },
        {
          // Then the lots (Yoma 4:1), aligned directly with the yom_kippur sequence (stage 4) sculpted Kalpi table & goats at `lots` [6.25, -22].
          spawnAmos: [-35.5, 24],
          stationAmos: [6.25, -22],
          autoWalkVia: [[-31.2, 21, 1.2], [-31.5, -17], [-28, -21.5], [6.25, -22]],
          interactRadius: 12,
          storyCamera: era === 'bayis_sheni_ezra' ? LOTS_VIEW : { pos: [14.5, 16 + PILGRIM_EYE, -14], target: [6.25, 16 + 2.5, -22], fov: 56 },
        },
        {
          spawnAmos: [6.25, -22],
          stationAmos: [-118, 0],
          // Authentic Amah Traksin path: outer Paroches open at south (+Z), inner Paroches open at north (-Z).
          autoWalkVia: [[-28.5, -21.5], [-32.4, -17], [-30.5, 0], [-45, 0], [-70, 0], ...aroundIncense(-95, 'inward'), ...AMAH_TRAKSIN_IN, [-118, 0]],
          interactRadius: 7,
          storyCamera: { pos: [-115.6, 22.08 + 3.8, 3.6], target: [-122.5, 23.8, 0], fov: 62 },
        },
        {
          spawnAmos: [-118, 0],
          // South-east of the Kiyor (centre (-35, 16.5), x = -37.3 to -32.7, z = 14.2 to 18.8 in the Second Temple), beside it and
          // south of the full-width Ulam flight (x = -51 to -31, |z| ≤ 12) and 2.5 amos west of the altar's base (x = -29).
          // The walk leaves the flight at its east foot and goes south, so it never crosses the Kiyor.
          stationAmos: [-31.5, 19.5],
          autoWalkVia: [...AMAH_TRAKSIN_OUT, ...aroundIncense(-95, 'outward'), [-70, 0], [-45, 0], [-30.5, 2, 1.2], [-31, 12], [-31.5, 19.5]],
          interactRadius: 10,
          // Matches sequences.ts azazel camera (clear west-south-west of Kiyor looking up at sculpted lashon_shel_zehoris).
          storyCamera: { pos: [-39.5, 21.0, 29.0], target: [-45.8, 22.0, 8.5], fov: 60 },
        },
      ];
      return steps[stepIdx] ?? steps[0]!;
    }
    // Default: bayis_shlishi
    const steps: StepWorldLayout[] = [
      { spawnAmos: [18.5, -21], stationAmos: [-26, 6], autoWalkVia: [[24.3, -38], [-26, -38], [-26, 6]], interactRadius: 10, storyCamera: camAt(-18, 6, -34, 0, 4) },
      { spawnAmos: [-26, 6], stationAmos: [24.3, -26], autoWalkVia: [[-26, -38], [24.3, -38], [24.3, -26]], interactRadius: 12, storyCamera: camAt(18.6, -21.6, 25, -25.9, 4) },
      { spawnAmos: [24.3, -26], stationAmos: [-116, 0], autoWalkVia: [[24.3, -26], [24.3, -38], [-26, -38], [-26, 0], [-44, 0], [-68, 0], ...aroundIncense(-95, 'inward'), [-102, 0], [-109, 0], [-116, 0]], interactRadius: 7, storyCamera: camAt(-113, 0, -124, 0, 10) },
      { spawnAmos: [-116, 0], stationAmos: [-28, -1], autoWalkVia: [[-109, 0], [-102, 0], ...aroundIncense(-95, 'outward'), [-68, 0], [-44, 0], [-28, -1]], interactRadius: 10, storyCamera: camAt(-22, 4, -34, 0, 4) },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }

  // --- 5. LEVI ON THE DUCHAN, THE SHABBOS WATCHES, THE PARAH ADUMAH KOHEN (4 steps each) ---
  if (id === 'levi_duchan_watch' || id === 'shabbos_watch_lechem' || id === 'parah_adumah_kohen') {
    const group: NewJourneyEraGroup = era === 'mishkan' || era === 'shiloh' || era === 'givon' ? 'tent' : era;
    const steps = NEW_JOURNEY_LAYOUTS[id][group];
    const step = steps[stepIdx] ?? steps[0]!;
    // At Givon the pyre stands on the summit, 64 amos nearer to the court than in the open plain.
    return id === 'parah_adumah_kohen' && era === 'givon' && stepIdx >= 2 ? GIVON_PARAH[stepIdx - 2] ?? step : step;
  }

  // --- 6. SUKKOS: WATER DRAWING & TORCH DANCE (4 steps) ---
  if (era === 'bayis_rishon') {
    const steps: StepWorldLayout[] = [
      { spawnAmos: [112, 22], stationAmos: [104, 18], autoWalkVia: [[104, 18]], interactRadius: 12, storyCamera: camAt(120, 26, 104, 18, 0) },
      { spawnAmos: [104, 18], stationAmos: [20, 26], autoWalkVia: [[85, 0], [23.2, 0, 1.2], [23, 24], [20, 26]], interactRadius: 11, storyCamera: camAt(22, 28, -10, 14, 0) },
      { spawnAmos: [20, 26], stationAmos: [-18, 9], autoWalkVia: [[-5, 43], [-13, 43], [-13, 18], [-13, 9], [-18, 9]], interactRadius: 9, storyCamera: { pos: [-24, 14, 16], target: [-16, 11, 6], fov: 58 } },
      // The people rejoice in the great court, where the women see from their place (Sukkah 5:2, 51b), and not in the Azarah beside the altar.
      { spawnAmos: [-18, 9], stationAmos: [54, 14], autoWalkVia: [[-13, 9], [-13, 18], [-13, 43], [-5, 43], [14, 30], [20, 26], [23, 24], [23.2, 0, 1.2], [34, 0], [54, 14]], interactRadius: 12, storyCamera: camAt(42, 22, 56, 12, 0) },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }
  if (era === 'bayis_shlishi') {
    const steps: StepWorldLayout[] = [
      { spawnAmos: [264, 18], stationAmos: [256, 14], autoWalkVia: [[256, 14]], interactRadius: 12, storyCamera: camAt(261, 20, 255, 13, -3.5, 58) },
      { spawnAmos: [256, 14], stationAmos: [16, 48], autoWalkVia: [[256, 14], [258, 0], [220, 0], [75, 0], [28, 0], [28, 48], [16, 48]], interactRadius: 11, storyCamera: camAt(28, 40, 16, 48, 4, 58) },
      { spawnAmos: [16, 48], stationAmos: [-18, 26.5], autoWalkVia: [[0, 49], [-21, 49], [-21, 28], [-18, 26.5]], interactRadius: 9, storyCamera: camAt(-22, 31, -15.5, 22, 4) },
      { spawnAmos: [-18, 26.5], stationAmos: [152, 24], autoWalkVia: [[-21, 28], [-21, 49], [0, 49], [28, 49], [28, 0], [75, 0], [165, 0], [165, 24], [152, 24]], interactRadius: 12, storyCamera: camAt(172, 28, 130, 0, 0) },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }
  if (era === 'bayis_sheni_ezra') {
    const steps: StepWorldLayout[] = [
      { spawnAmos: [212, 18], stationAmos: [204, 14], autoWalkVia: [[204, 14]], interactRadius: 12, storyCamera: camAt(224, 24, 204, 14, 0.04) },
      { spawnAmos: [204, 14], stationAmos: [8, 48], autoWalkVia: [[186, 0], [164, 0], [26, 0], [18, 0], [16, 10], [8, 48]], interactRadius: 11, storyCamera: camAt(18, 52, -13, 20, 16) },
      { spawnAmos: [8, 48], stationAmos: [-20, 12.5], autoWalkVia: [[8, 48], [-13, 48], [-13, 24], [-13, 12.5], [-20, 12.5]], interactRadius: 9, storyCamera: NISUCH_VIEW },
      { spawnAmos: [-20, 12.5], stationAmos: [106, 22], autoWalkVia: [[-20, 12.5], [-13, 12.5], [-13, 24], [-13, 46.5], [8, 48], [8, 30], [8, 0], [26, 0], [106, 22]], interactRadius: 12, storyCamera: { pos: [102, 22, 10], target: [68, 22, 0], fov: 62 } },
    ];
    return steps[stepIdx] ?? steps[0]!;
  }
  // Default: bayis_sheni
  const steps: StepWorldLayout[] = [
    {
      // Centered on the open Ophel plaza between the western (u = -10) and eastern (u = +18) mikva'os,
      // well clear of the Southern Steps foot (d = 39.9) and framed so the Kohen's flask clears .pt-compass.
      spawnAmos: [DG[0] + 4, DG[1] + 54],
      stationAmos: [DG[0] + 4, DG[1] + 46],
      autoWalkVia: [[DG[0] + 4, DG[1] + 46]],
      interactRadius: 12,
      storyCamera: { pos: [DG[0] + 4, -38.6, DG[1] + 64], target: [DG[0] + 4, -41.1, DG[1] + 46], fov: 58 },
    },
    {
      spawnAmos: [-4, 42],
      stationAmos: [-16, 53.5],
      autoWalkVia: [...DOUBLE_GATE_LANE, [186, 100], [186, 0], [164, 0], [26, 0], [18, 0], [16, 10], [6, 50], [-16, 53.5]],
      interactRadius: 11,
      // Unobstructed daytime Azarah view (clear of Kevesh ramp, E-W channel & wall) toward both outward-facing silver-trumpet Kohanim.
      storyCamera: camAt(-4, 42, -16, 53.5, 16, 58),
    },
    {
      spawnAmos: [-16, 53.5],
      stationAmos: [-20, 12.5],
      autoWalkVia: [[-13, 46], [-13, 24], [-13, 12.5], [-20, 12.5]],
      interactRadius: 9,
      storyCamera: NISUCH_VIEW,
    },
    {
      spawnAmos: [-20, 12.5],
      stationAmos: [106, 24],
      autoWalkVia: [[-20, 12.5], [-13, 12.5], [-13, 24], [-13, 46.5], [8, 48], [8, 30], [8, 0], [26, 0], [106, 24]],
      interactRadius: 12,
      // Clear open Ezras Nashim vantage between the 4 modelled lampstands at x={75.5, 115.5}, z=±20.
      storyCamera: { pos: [102, 22, 10], target: [68, 22, 0], fov: 62 },
    },
  ];
  return steps[stepIdx] ?? steps[0]!;
}

// ---------------------------------------------------------------------------
// Ambient Interactive Bystanders & Surroundings (clickable & talkable!)
// ---------------------------------------------------------------------------

export function getJourneyBystanders(id: PlaythroughId, era: TempleEraId): readonly JourneyBystander[] {
  if (era === 'mishkan' || era === 'shiloh' || era === 'givon') {
    return [
      {
        id: 'bystander_levi_camp',
        kind: 'levi',
        name: { en: 'Levite of Kehas', he: 'לוי מבני קהת' },
        role: { en: 'Sanctuary Guard', he: 'שומר המשכן' },
        posAmos: [-31, -11],
        speech: era !== 'mishkan' ? {
          en: 'Our ancestors carried the holy vessels on their shoulders through the wilderness.',
          he: 'אבותינו נשאו את כלי הקודש בכתף במדבר.',
        } : {
          en: '“We camp right beside the Courtyard to guard the sacred vessels and lift them on our shoulders whenever the Cloud rises!”',
          he: '״אנו חונים סביב החצר לשמור את כלי הקודש ולשאתם בכתף בכל עת שיתעלה הענן!״',
        },
        citation: { en: 'Bamidbar 3:29–31 · 7:9', he: 'במדבר ג׳, כ״ט–ל״א · ז׳, ט׳' },
        sourceId: era === 'givon' ? 'givon_tzadok_and_musicians' : 'aron_habris',
      },
      {
        id: 'bystander_pilgrim_camp',
        kind: 'pilgrim',
        name: { en: 'Family from Yehudah', he: 'משפחה משבט יהודה' },
        role: { en: 'Camp Worshipper', he: 'עולה לרגל' },
        posAmos: [-26, 14],
        speech: {
          en: '“Look toward the eastern screen of tekheles, argaman, and crimson — you can smell the Ketores drifting all the way out here!”',
          he: '״הבט אל מסך שער החצר מתכלת ארגמן ותולעת שני — ריח הקטורת מגיע עד לכאן!״',
        },
        citation: { en: 'Shemos 27:16', he: 'שמות כ״ז, ט״ז' },
      },
      {
        id: 'bystander_woman_shiloh_camp',
        kind: 'woman',
        name: { en: 'Woman of Ephraim at the Entrance', he: 'אישה משבט אפרים בפתח החצר' },
        role: { en: 'Pilgrim Mother in the Outer Camp', he: 'עולה לרגל במחנה החיצון' },
        posAmos: [-24, -14],
        ambientCallout: era !== 'shiloh' ? undefined : { en: '“Pray from the heart, like Chanah at Shiloh.”', he: '״תפילה מן הלב, כחנה בשילה.״' },
        speech: era === 'givon' ? {
          en: 'Moshe’s Tent and Betzalel’s bronze altar are here at Givon. The Aron is in David’s tent.',
          he: 'אוהל משה ומזבח הנחושת של בצלאל כאן בגבעון. הארון באוהל דוד.',
        } : era === 'mishkan' ? {
          en: 'Each family camps under its banner around the Ohel Moed.',
          he: 'כל משפחה חונה על דגלה סביב אוהל מועד.',
        } : {
          en: '“Here by the outer entrance we pour out our hearts in quiet prayer — just as Chanah’s lips moved silently at Shiloh and her prayer became the guide for every generation of Israel.”',
          he: '״כאן בפתח המחנה אנו שופכות את ליבנו בתפילה חרישית — כשם ששפתיה של חנה נעות וקולה לא יישמע בשילה, ותפילתה הפכה למופת לכל הדורות בישראל.״',
        },
        citation: era === 'givon' ? { en: 'II Divrei HaYamim 1:3–5', he: 'דברי הימים ב׳ א׳, ג׳–ה׳' } : era === 'mishkan' ? { en: 'Bamidbar 2:2', he: 'במדבר ב׳, ב׳' } : { en: 'Shmuel I 1:13 · Berachos 31a', he: 'שמואל א׳ א׳, י״ג · ברכות ל״א ע״א' },
        sourceId: era === 'givon' ? 'givon_bamah_gedolah' : era === 'shiloh' ? 'shiloh_stone_walls_curtains' : 'mishkan_courtyard_pillars',
      },
    ];
  }

  if (era === 'bayis_shlishi') {
    return [
      {
        id: 'bystander_shlishi_pilgrim',
        kind: 'pilgrim',
        name: { en: 'Fellow Oleh Regel', he: 'עולה רגל מירושלים' },
        role: { en: 'Pilgrim in Yom Tov Attire', he: 'עולה לרגל בלבוש חג' },
        posAmos: id === 'kohen_morning_payis' || id === 'yom_kippur_kohen_gadol' ? [48, -10] : [256, -8],
        ambientCallout: { en: '“Chag Sameach! Look at the East Gate!”', he: '״חג שמח! הבט בשער המזרחי!״' },
        speech: {
          en: '“Bimheirah b’yameinu! To finally walk barefoot across the Mount we learned about in Yechezkel and Middos!”',
          he: '״במהרה בימינו! סוף סוף לצעוד יחפים בהר הבית שלמדנו ביחזקאל ובמידות!״',
        },
        citation: { en: 'Yechezkel 42:15–20 · Middos 2:1', he: 'יחזקאל מ״ב, ט״ו–כ׳ · משנה מידות ב׳, א׳' },
        sourceId: 'har_habayis',
      },
      {
        id: 'bystander_shlishi_woman',
        kind: 'woman',
        name: { en: 'Jewish Pilgrim on the Outer Plaza', he: 'עולת רגל ברחבה החיצונה' },
        role: { en: 'Pilgrim in Modest Yom Tov Dress', he: 'עולה לרגל בלבוש חג צנוע' },
        posAmos: [176, 14],
        ambientCallout: { en: '“Look at Yechezkel’s living spring!”', he: '״הבט במעיין החי של יחזקאל!״' },
        speech: {
          en: '“Standing barefoot on the rebuilt Outer Ritzpah, watching the living waters flow eastward from beneath the Sanctuary threshold just as Yechezkel prophesied — our mothers’ prayers for two thousand years have been answered!”',
          he: '״לעמוד יחפות על הרצפה החיצונה של הבית הבנוי, ולראות את המים החיים נובעים מזרחה מתחת מפתן הבית כנבואת יחזקאל — תפילות האימהות מאלפיים שנות גלות נענו!״',
        },
        citation: { en: 'Yechezkel 40:17–19 · 47:1–12', he: 'יחזקאל מ׳, י״ז–י״ט · מ״ז, א׳–י״ב' },
        sourceId: 'outer_court_ritzpah',
      },
      {
        id: 'bystander_shlishi_shofar',
        kind: 'shofar_chest',
        name: { en: 'The Thirteen Shofar Chests', he: 'שלושה עשר השופרות לתרומה' },
        role: { en: 'Temple Donation Chests', he: 'קופות המקדש' },
        posAmos: id === 'kohen_morning_payis' || id === 'yom_kippur_kohen_gadol' ? [31.5, 14.3] : [182, -14],
        ambientCallout: { en: 'Give Machatzis HaShekel', he: 'תרום מחצית השקל' },
        speech: {
          en: 'Thirteen trumpet-shaped donation chests (Shofaros) labeled for Shekalim, bird offerings, wood, frankincense, and voluntary offerings.',
          he: 'שלושה עשר שופרות עקומים היו במקדש לתקלין חדתין, קינין, עצים, לבונה ונדבה.',
        },
        tactileAction: {
          label: { en: 'Drop Silver Half-Shekel', he: 'הטל מחצית השקל' },
          result: { en: 'Clink! Your silver half-shekel drops cleanly into the curved Shofar chest — your share in the communal Tamid!', he: 'צלצול כסף! מחצית השקל שלך ירדה לשופר — חלקך בקרבנות הציבור!' },
          effect: 'coin',
        },
        citation: { en: 'Shekalim 6:5', he: 'משנה שקלים ו׳, ה׳' },
        sourceId: 'har_habayis',
      },
      {
        id: 'bystander_shlishi_levi',
        kind: 'levi',
        name: { en: 'Levite Singer on the Duchan', he: 'לוי מן המשוררים בדוכן' },
        role: { en: 'Levite Musician', he: 'משורר בלוויים' },
        posAmos: [44, 16],
        ambientCallout: { en: '“Hear the Levitical harps!”', he: '״שמע את כינורות הלוויים!״' },
        speech: {
          en: '“Wait until the wine libation begins — twelve Levitical instruments join together in Shir Shel Yom!”',
          he: '״המתן לרגע ניסוך היין — שנים עשר כלי נגינה מצטרפים יחד לשיר של יום!״',
        },
        tactileAction: {
          label: { en: 'Listen to the Trumpet & Harp Cue', he: 'האזן לתרועה ולשיר הלוויים' },
          result: { en: 'Silver trumpets sound Tekiah–Teruah–Tekiah across the Azarah as the Leviim lift their voices in Shir Shel Yom!', he: 'חצוצרות הכסף מריעות תקיעה–תרועה–תקיעה בעזרה והלוויים פוצחים בשיר של יום!' },
          effect: 'trumpet',
        },
        citation: { en: 'Arachin 2:3–6 · Tamid 7:3', he: 'משנה ערכין ב׳, ג׳–ו׳ · תמיד ז׳, ג׳' },
        sourceId: 'duchan',
      },
      {
        id: 'bystander_shlishi_kohen',
        kind: 'kohen',
        name: { en: 'Kohen at the Slaughter Rings', he: 'כהן בבית המטבחיים' },
        role: { en: 'Priestly Watch', he: 'כהן מן המשמר' },
        posAmos: [6, -24],
        ambientCallout: { en: '“Shalom, step carefully near the rings.”', he: '״שלום, כאן בית המטבחיים.״' },
        speech: {
          en: '“Twenty-four rings fixed in the northern stone pavement, marble tables, and cedar beams — everything stays spotless here.”',
          he: '״עשרים וארבע טבעות קבועות ברצפת הצפון, שולחנות שיש ועמודי ננסין — הכול ערוך בטהרה.״',
        },
        citation: { en: 'Middos 3:5 · Tamid 3:5', he: 'משנה מידות ג׳, ה׳ · תמיד ג׳, ה׳' },
        sourceId: 'beis_hamitbachayim',
      },
    ];
  }

  if (era === 'bayis_rishon') {
    return [
      {
        id: 'bystander_rishon_levi',
        kind: 'levi',
        name: { en: 'Levite of Asaf’s Choir', he: 'לוי ממקהלת אסף' },
        role: { en: 'Temple Musician', he: 'משורר במקדש' },
        posAmos: [46, -12],
        speech: {
          en: '“King David arranged our twenty-four watches of song — listen to the bronze cymbals echo off the Lebanon cedar!”',
          he: '״דוד המלך תיקן עשרים וארבע משמרות שיר — שמע את מצלתיים הנחושת מהדהדות בארזי הלבנון!״',
        },
        citation: { en: 'Divrei HaYamim I 25:1–8', he: 'דברי הימים א׳ כ״ה, א׳–ח׳' },
      },
      {
        id: 'bystander_rishon_kohen',
        kind: 'kohen',
        name: { en: 'Kohen by the Molten Sea', he: 'כהן ליד ים שלמה' },
        role: { en: 'Watch of Yehoyariv', he: 'משמר יהויריב' },
        posAmos: [-20, 20],
        speech: {
          en: '“Look at the twelve bronze oxen bearing King Shlomo’s Yam — two thousand bas of pure water for the Kohanim!”',
          he: '״הבט בשנים עשר הבקר מנחושת הנושאים את ים שלמה — אלפיים בת מים טהורים לכהנים!״',
        },
        citation: { en: 'Melachim I 7:23–26', he: 'מלכים א׳ ז׳, כ״ג–כ״ו' },
      },
    ];
  }

  // Bayis Sheni (Herodian & Ezra)
  const isHerod = era === 'bayis_sheni';
  const azarahKohanim: JourneyBystander[] = (id === 'yom_kippur_kohen_gadol' || id === 'kohen_morning_payis')
    ? [
      {
        id: 'bystander_sheni_azarah_kohen',
        kind: 'kohen',
        name: { en: 'Kohen of the Azarah Watch', he: 'כהן ממשמר העזרה' },
        role: { en: 'Ezras Kohanim', he: 'עזרת הכהנים' },
        // Ezras Kohanim begins west of the Duchan, whose lowest step is at x = 14. Middos 2:6.
        posAmos: [8.5, 10],
        ambientCallout: { en: '“All Israel awaits your Avodah!”', he: '״כל ישראל מצפים לעבודתך!״' },
        speech: {
          en: '“Here in the Azarah, the Kohanim keep the bull’s blood stirred and watch the Ulam entrance in hushed awe.”',
          he: '״כאן בעזרת הכהנים ממרסים הכהנים את דם הפר ומביטים אל פתח האולם ביראת קודש.״',
        },
        citation: { en: 'Yoma 4:3 · Middos 2:6', he: 'משנה יומא ד׳, ג׳ · מידות ב׳, ו׳' },
        sourceId: 'azarah',
      },
      {
        id: 'bystander_sheni_rings_kohen',
        kind: 'kohen',
        name: { en: 'Kohen at the Northern Rings', he: 'כהן בבית המטבחיים שבצפון' },
        role: { en: 'Beis HaMitbachayim', he: 'בית המטבחיים' },
        posAmos: [-12, -26],
        ambientCallout: { en: '“The northern rings stand ready.”', he: '״טבעות הצפון ערוכות לשחיטה.״' },
        speech: {
          en: '“Twenty-four rings north of the 32×32-amah Mizbeach, eight marble tables, and the cedar pillars of Beis HaMitbachayim.”',
          he: '״עשרים וארבע טבעות מצפון למזבח שמידותיו 32 על 32 אמה, שמונה שולחנות שיש ועמודי הננסין של בית המטבחיים.״',
        },
        citation: { en: 'Middos 3:5 · Yoma 4:3', he: 'משנה מידות ג׳, ה׳ · יומא ד׳, ג׳' },
        sourceId: 'beis_hamitbachayim',
      },
    ]
    : [];
  return [
    ...azarahKohanim,
    {
      id: 'bystander_galil_pilgrim',
      kind: 'pilgrim',
      name: { en: 'Pilgrim from the Galil', he: 'עולה רגל מן הגליל' },
      role: { en: 'Fellow Pilgrim', he: 'עולה לרגל' },
      posAmos: isHerod ? [DG[0] + 10, DG[1] + 34.94] : [188, -10],
      ambientCallout: { en: '“Shalom aleichem! From Tzippori!”', he: '״שלום עליכם! עלינו מציפורי!״' },
      speech: !isHerod ? { en: 'The returnees celebrated Pesach with joy after rebuilding the House.', he: 'שבי ציון חגגו את הפסח בשמחה לאחר בניין הבית.' } : {
        en: '“We walked four days from Tzippori! Look up at those massive ashlar stones — who has ever seen a building like this?”',
        he: '״צעדנו ארבעה ימים מציפורי! הבט למעלה באבני הגזית העצומות — מי שלא ראה בניין הורדוס לא ראה בניין נאה מימיו!״',
      },
      citation: !isHerod ? { en: 'Ezra 6:19–22', he: 'עזרא ו׳, י״ט–כ״ב' } : { en: 'Bava Basra 4a', he: 'בבא בתרא ד׳ ע״א' },
      sourceId: 'har_habayis',
    },
    {
      id: 'bystander_sheni_huldah_mother',
      kind: 'woman',
      name: !isHerod ? { en: 'Pilgrim mother', he: 'אם עולה לרגל' } : { en: 'Galil Mother on the Southern Steps', he: 'אם מן הגליל במעלות הדרומיות' },
      role: !isHerod ? { en: 'Pilgrim family', he: 'משפחת עולים לרגל' } : { en: 'Pilgrim Family at Sha’arei Chuldah', he: 'משפחת עולי רגל בשערי חולדה' },
      posAmos: isHerod ? [DG[0] - 8, DG[1] + 23.56] : [186.5, 14],
      ambientCallout: { en: '“Ascending with our whole family for the Regel!”', he: '״עולים עם כל המשפחה לשלוש רגלים!״' },
      speech: !isHerod ? { en: 'We bring our family to celebrate before Hashem.', he: 'באנו עם משפחתנו לשמוח לפני ה׳.' } : {
        en: '“Three times a year our whole family ascends from the Galil up these broad Southern Steps toward the Double Chuldah Gate — parents and children rejoicing together before Hashem on the Shalosh Regalim!”',
        he: '״שלוש פעמים בשנה עולה משפחתנו מן הגליל במעלות הדרומיות הרחבות אל שער חולדה הכפול — הורים וילדים שמחים יחד לפני ה׳ בשלוש הרגלים!״',
      },
      citation: { en: 'Devarim 16:16 · Pesachim 64b', he: 'דברים ט״ז, ט״ז · פסחים ס״ד ע״ב' },
      sourceId: 'har_habayis',
    },
    {
      id: 'bystander_mikveh_pool',
      kind: 'mikveh_pool',
      name: { en: 'Pilgrim Mikveh Steps', he: 'מקווה טהרה לעולי הרגל' },
      role: { en: 'Purification Basin', he: 'מקווה טהרה' },
      posAmos: isHerod ? [DG[0] - 18, DG[1] + 38] : [192, 16],
      ambientCallout: { en: 'Purify before ascending', he: 'טבול לפני העלייה' },
      speech: !isHerod ? { en: 'Pilgrims prepare to approach the Sanctuary in purity.', he: 'עולי הרגל מתכוננים לבוא למקדש בטהרה.' } : {
        en: 'Dozens of rock-cut mikva’os lined the Southern Steps so tens of thousands of pilgrims could immerse in taharah before entering Har HaBayis.',
        he: 'עשרות מקוואות טהרה חצובים באבן ניצבו למרגלות המעלות הדרומיות לטבילת עולי הרגל קודם הכניסה להר הבית.',
      },
      tactileAction: {
        label: { en: 'Wash & Immerse in Taharah', he: 'טבול והיטהר לקודש' },
        result: { en: 'Cool living rainwater refreshes you — you step out in taharah, ready to ascend barefoot onto Har HaBayis!', he: 'מי המקווה הצוננים מטהרים אותך — אתה יוצא בטהרה ומוכן לעלות יחף להר הבית!' },
        effect: 'water',
      },
      citation: { en: 'Chagigah 3:6 · Berachos 9:5', he: 'משנה חגיגה ג׳, ו׳ · ברכות ט׳, ה׳' },
      sourceId: 'har_habayis',
    },
    {
      id: 'bystander_sheni_shofar',
      kind: 'shofar_chest',
      name: { en: 'The Thirteen Shofar Chests', he: 'שלושה עשר השופרות' },
      role: { en: 'Ezras Nashim Donation Chests', he: 'קופות עזרת הנשים' },
      posAmos: [128, 20],
      ambientCallout: { en: 'Give Machatzis HaShekel', he: 'תרום מחצית השקל' },
      speech: {
        en: 'Thirteen trumpet-shaped chests stood in the Sanctuary so pilgrims could contribute their annual half-shekel and voluntary offerings.',
        he: 'שלושה עשר שופרות עמדו במקדש לתרומת מחצית השקל ונדבות עולי הרגל.',
      },
      tactileAction: {
        label: { en: 'Drop Silver Half-Shekel', he: 'הטל מחצית השקל' },
        result: { en: 'Clink! Your silver half-shekel rings inside the curved Shofar chest — your portion in every daily Tamid!', he: 'צלצול כסף! מחצית השקל שלך ירדה לשופר — חלקך בכל תמידי הציבור!' },
        effect: 'coin',
      },
      citation: { en: 'Shekalim 6:5', he: 'משנה שקלים ו׳, ה׳' },
      sourceId: 'sheni_ezras_nashim',
    },
    {
      id: 'bystander_sheni_ezras_nashim_woman',
      kind: 'woman',
      name: { en: 'Jerusalem Mother in Ezras Nashim', he: 'אם מירושלים בעזרת הנשים' },
      role: { en: 'Worshipper by the Shofar Chests', he: 'מתפללת ליד שלושה עשר השופרות' },
      posAmos: [120, 14],
      ambientCallout: { en: '“Here we bring Kinnim & watch from the balconies!”', he: '״כאן מביאות קינים וצופות מן הגזוזטרה!״' },
      speech: {
        en: '“Here in Ezras Nashim new mothers drop coins into the Kinnim Shofar chest for their bird offerings, and on Sukkos nights we fill the surrounding wooden balconies (Gezuztrah) to watch the torch-dance of Simchas Beis HaShoevah!”',
        he: '״כאן בעזרת הנשים נותנות היולדות את מעות הקינים בשופר המיועד לכך, ובלילות סוכות אנו ממלאות את הגזוזטרה הסובבת כדי לצפות בשמחת בית השואבה ובריקוד האבוקות!״',
      },
      citation: { en: 'Middos 2:5 · Shekalim 6:5 · Sukkah 51b', he: 'משנה מידות ב׳, ה׳ · שקלים ו׳, ה׳ · סוכה נ״א ע״ב' },
      sourceId: 'sheni_ezras_nashim',
    },
    {
      id: 'bystander_soreg_tablet',
      kind: 'tablet',
      name: { en: 'The Soreg Lattice & Inscription', he: 'הסורג וכתובת האזהרה' },
      role: { en: 'Ten-Tefach Fence', he: 'מחיצת עשרה טפחים' },
      posAmos: [174, 14],
      ambientCallout: { en: 'Read Soreg Inscription', he: 'קרא את כתובת הסורג' },
      speech: !isHerod ? { en: 'The Soreg marks the boundary of the Chel.', he: 'הסורג מציין את גבול החיל.' } : {
        en: 'Carved stone warning along the 10-tefach Soreg lattice marking the boundary of the Chel (13 breaches repaired after the Greeks).',
        he: 'כתובת אבן לאורך הסורג שגובהו עשרה טפחים, המציין את גבול החיל ואת שלוש עשרה הפרצות שפרצו מלכי יוון.',
      },
      citation: { en: 'Middos 2:3 · Kelim 1:8', he: 'משנה מידות ב׳, ג׳ · כלים א׳, ח׳' },
      sourceId: 'sheni_soreg_chel',
    },
    {
      id: 'bystander_sheni_levi',
      kind: 'levi',
      name: { en: 'Levite on the 15 Steps', he: 'לוי על חמש עשרה המעלות' },
      role: { en: 'Singer of Shir HaMa’alos', he: 'משורר שירי המעלות' },
      posAmos: [36, 12],
      ambientCallout: { en: '“Shir HaMa’alos begins!”', he: '״שיר המעלות מתחיל!״' },
      speech: {
        en: '“Fifteen semi-circular steps corresponding to the fifteen Songs of Ascent in Tehillim — here our harps and lyres ring out!”',
        he: '״חמש עשרה מעלות כחצי גורן עגולה כנגד חמש עשרה שיר המעלות שבתהילים — כאן מנגנים הלוויים!״',
      },
      tactileAction: {
        label: { en: 'Hear the Levitical Choir & Trumpets', he: 'האזן לשירת הלוויים והחצוצרות' },
        result: { en: 'Harps, lyres, and silver trumpets resound across Ezras Nashim!', he: 'כינורות, נבלים וחצוצרות כסף מהדהדים ברחבי עזרת הנשים!' },
        effect: 'trumpet',
      },
      citation: { en: 'Middos 2:5 · Sukkah 5:4', he: 'משנה מידות ב׳, ה׳ · סוכה ה׳, ד׳' },
      sourceId: 'sheni_nikanor_fifteen_steps',
    },
  ];
}

export type BystanderCompass =
  | 'east' | 'west' | 'south' | 'north'
  | 'southeast' | 'southwest' | 'northeast' | 'northwest';

export type BystanderTip =
  | 'kohen_gadol_alone' | 'kohen_gadol_azarah' | 'levi' | 'kohen' | 'mishkan' | 'har_habayis_circuit' | 'pilgrim_path';

/** The English and Hebrew directions, and the parts from which a locale pack builds its own sentence. */
export interface BystanderDirection extends BilingualText {
  readonly compass: BystanderCompass;
  readonly distM: number;
  readonly tip: BystanderTip;
}

const COMPASS_TEXT: Readonly<Record<BystanderCompass, BilingualText>> = {
  east: { en: 'east (Mizrach)', he: 'מזרחה' },
  west: { en: 'west (Ma’arav)', he: 'מערבה' },
  south: { en: 'south (Darom)', he: 'דרומה' },
  north: { en: 'north (Tzafon)', he: 'צפונה' },
  southeast: { en: 'south-east', he: 'דרום־מזרחה' },
  southwest: { en: 'south-west', he: 'דרום־מערבה' },
  northeast: { en: 'north-east', he: 'צפון־מזרחה' },
  northwest: { en: 'north-west', he: 'צפון־מערבה' },
};

const DIRECTION_TIPS: Readonly<Record<BystanderTip, BilingualText>> = {
  kohen_gadol_alone: {
    en: 'All Kohanim have withdrawn from the Sanctuary so you may enter in utter awe.',
    he: 'כל הכהנים פרשו מן הקודש כדי שתיכנס בקדושה ובדממה.',
  },
  kohen_gadol_azarah: {
    en: 'The Segan and your brother Kohanim await your step in the Azarah.',
    he: 'הסגן ואחיך הכהנים ממתינים לך בעזרה.',
  },
  levi: {
    en: 'Remember: the Levi’im keep the watch and sing from the Duchan, and never step into the Kohanim’s court.',
    he: 'זכור: הלוויים שומרים במשמרתם ושרים מן הדוכן, ואינם נכנסים לעזרת הכהנים.',
  },
  kohen: {
    en: 'Remember: serve barefoot on the sacred pavement and proceed directly with your watch.',
    he: 'זכור: עבודת הקודש נעשית יחף על הרצפה — המשך ישירות עם אנשי המשמר.',
  },
  mishkan: {
    en: 'Enter through the eastern Courtyard screen; only Kohanim approach the Tent of Meeting itself.',
    he: 'היכנס דרך מסך שער החצר שבמזרח; אל אוהל מועד עצמו נכנסים הכהנים בלבד.',
  },
  har_habayis_circuit: {
    en: 'Keep to the right as you circle Har HaBayis (Middos 2:2); Yisraelim enter up to Ezras Yisrael while Kohanim serve inside by the Mizbeach.',
    he: 'היכנס דרך ימין בהר הבית (מידות ב׳, ב׳); ישראלים נכנסים עד עזרת ישראל והכהנים משרתים לפנים ליד המזבח.',
  },
  pilgrim_path: {
    en: 'Follow the golden path ahead and keep to the right with the stream of pilgrims (Middos 2:2).',
    he: 'לך בעקבות סימני הזהב והקף דרך ימין עם קהל עולי הרגל (מידות ב׳, ב׳).',
  },
};

/**
 * Compute halachically & historically appropriate live directions spoken by any Kohen, Levite,
 * artisan, or fellow pilgrim guiding the player toward their current objective!
 */
export function getBystanderDirection(
  bystander: JourneyBystander,
  specId: PlaythroughId,
  stepIdx: number,
  era: TempleEraId,
  playerAmos: readonly [number, number, number],
  stationAmos: readonly [number, number, number] | null,
  interact = STEP_INTERACTIONS[specId][stepIdx],
): BystanderDirection | null {
  if (bystander.kind === 'tablet' || !stationAmos) return null;

  if (!interact) return null;

  const dx = stationAmos[0] - playerAmos[0];
  const dz = stationAmos[2] - playerAmos[2];
  const distM = Math.max(1, Math.round(Math.hypot(dx, dz) * 0.48));

  // Temple compass direction (+X = East/Mizrach, -X = West/Ma'arav, -Z = North/Tzafon, +Z = South/Darom)
  const compass: BystanderCompass = Math.abs(dx) > Math.abs(dz) * 1.4
    ? (dx > 0 ? 'east' : 'west')
    : Math.abs(dz) > Math.abs(dx) * 1.4
      ? (dz > 0 ? 'south' : 'north')
      : `${dz > 0 ? 'south' : 'north'}${dx > 0 ? 'east' : 'west'}`;

  const { role } = PLAYTHROUGH_META[specId];
  const tip: BystanderTip = role === 'kohen_gadol' ? (stepIdx >= 2 ? 'kohen_gadol_alone' : 'kohen_gadol_azarah')
    : role === 'levi' ? 'levi'
      : role === 'kohen' ? 'kohen'
        : era === 'mishkan' || era === 'shiloh' || era === 'givon' ? 'mishkan'
          : bystander.kind === 'kohen' || bystander.kind === 'levi' ? 'har_habayis_circuit'
            : 'pilgrim_path';
  const to = COMPASS_TEXT[compass];
  const advice = DIRECTION_TIPS[tip];

  return {
    compass,
    distM,
    tip,
    en: `Directions: Head ${to.en} (~${distM} m) to ${interact.actorName.en} (${interact.actionVerb.en}). ${advice.en}`,
    he: `הכוונה: פנה ${to.he} (כ־${distM} מ׳) אל ${interact.actorName.he} (${interact.actionVerb.he}). ${advice.he}`,
  };
}


/** Era notes of the three later journeys. The Mishnah describes the Second Temple, so the other houses say what the sources give. */
const NEW_JOURNEY_NOTES: Partial<Record<PlaythroughId, Partial<Record<TempleEraId, Partial<Record<number, BilingualText>>>>>> = {
  levi_duchan_watch: {
    mishkan: {
      0: { en: 'Sinai: the Levi’im camped around the Mishkan and kept its watch so that no stranger came near (Bamidbar 1:53; 3:7–8). The count of posts in the Mishnah describes the Second Temple.', he: 'מדבר סיני: הלוויים חנו סביב המשכן ושמרו עליו שלא יקרב זר (במדבר א׳, נ״ג; ג׳, ז׳–ח׳). מניין המשמרות במשנה מתאר את בית שני.' },
      1: { en: 'Sinai: the Levi’im carried the vessels on their shoulders, and two silver trumpets served the camp (Bamidbar 4:15; 10:1–10). The full set of kinnor, nevel and cymbals was arranged later by Dovid (Divrei HaYamim I 25:1–7).', he: 'מדבר סיני: הלוויים נשאו את הכלים על הכתף, ושתי חצוצרות כסף שימשו את המחנה (במדבר ד׳, ט״ו; י׳, א׳–י׳). סדר הכינור, הנבל והמצלתיים נקבע אחר כך בידי דוד (דברי הימים א׳ כ״ה, א׳–ז׳).' },
      2: { en: 'Sinai: two silver trumpets gave the signals to Israel (Bamidbar 10:2). The order of the Segan’s cloths and the cymbal is the Mishnah’s record of the Second Temple (Tamid 7:3).', he: 'מדבר סיני: שתי חצוצרות כסף נתנו את האותות לישראל (במדבר י׳, ב׳). סדר הסודרים והצלצל הוא תיאור המשנה לבית שני (תמיד ז׳, ג׳).' },
      3: { en: 'Sinai: Moshe and Israel sang at the Sea (Shemos 15:1). The psalm for each day of the week is the Mishnah’s order for the Second Temple (Tamid 7:4).', he: 'מדבר סיני: משה ובני ישראל שרו על הים (שמות ט״ו, א׳). שיר היום לכל יום בשבוע הוא סדר המשנה לבית שני (תמיד ז׳, ד׳).' },
    },
    shiloh: {
      0: { en: 'Shiloh: the Levi’im kept the watch of the House, and young Shmuel opened its doors each morning (Shmuel I 3:15). The count of posts in the Mishnah describes the Second Temple.', he: 'שילה: הלוויים שמרו את משמרת הבית, ושמואל הנער פתח את דלתות הבית בכל בוקר (שמואל א׳ ג׳, ט״ו). מניין המשמרות במשנה מתאר את בית שני.' },
      1: { en: 'Shiloh: the Levi’im served the House as in the wilderness. The full set of kinnor, nevel and cymbals was arranged later by Dovid and the heads of the service (Divrei HaYamim I 25:1–7).', he: 'שילה: הלוויים שירתו בבית כבמדבר. סדר הכינור, הנבל והמצלתיים נקבע אחר כך בידי דוד ושרי העבודה (דברי הימים א׳ כ״ה, א׳–ז׳).' },
      2: { en: 'Shiloh: the song at the offerings is shown here by the Mishnah’s order for the Second Temple (Tamid 7:3).', he: 'שילה: השיר בשעת הקרבנות מוצג כאן לפי סדר המשנה לבית שני (תמיד ז׳, ג׳).' },
      3: { en: 'Shiloh: Chanah prayed and sang there (Shmuel I 2:1). The psalm for each day is the Mishnah’s order (Tamid 7:4).', he: 'שילה: חנה התפללה ושרה שם (שמואל א׳ ב׳, א׳). שיר היום לכל יום הוא סדר המשנה (תמיד ז׳, ד׳).' },
    },
    bayis_rishon: {
      0: { en: 'First Temple: Dovid appointed the gatekeepers and the watches of the Levi’im, and Shlomo set them in their divisions (Divrei HaYamim II 8:14). The count of twenty-one posts is the Mishnah’s record of the Second Temple.', he: 'בית ראשון: דוד סידר את שומרי השערים ואת משמרות הלוויים, ושלמה העמידם על מחלקותיהם (דברי הימים ב׳ ח׳, י״ד). מניין עשרים ואחד המקומות הוא תיאור המשנה לבית שני.' },
      1: { en: 'First Temple: Shlomo made kinnoros and nevalim for the singers, and at the dedication the Levi’im stood with cymbals, nevalim and kinnoros (Melachim I 10:12; Divrei HaYamim II 5:12).', he: 'בית ראשון: שלמה עשה כינורות ונבלים לשרים, ובחנוכת הבית עמדו הלוויים במצלתיים, בנבלים ובכינורות (מלכים א׳ י׳, י״ב; דברי הימים ב׳ ה׳, י״ב).' },
      2: { en: 'First Temple: at the dedication the trumpeters and the singers sounded as one voice (Divrei HaYamim II 5:13). The Segan and the cymbal of Ben Arza are the record of the Second Temple.', he: 'בית ראשון: בחנוכת הבית היו המחצצרים והמשוררים כאחד להשמיע קול אחד (דברי הימים ב׳ ה׳, י״ג). הסגן וצלצולו של בן ארזא הם תיאור בית שני.' },
      3: { en: 'First Temple: Dovid arranged the singers and the instruments, and the song of Asaf was sung (Divrei HaYamim I 16:7; 25:1).', he: 'בית ראשון: דוד סידר את המשוררים ואת כלי השיר, ושירת אסף נאמרה (דברי הימים א׳ ט״ז, ז׳; כ״ה, א׳).' },
    },
    bayis_sheni_ezra: {
      3: { en: 'Ezra’s days: the sons of Asaf sang with cymbals at the founding of the House (Ezra 3:10–11).', he: 'ימי עזרא: בני אסף שרו במצלתיים ביסוד הבית (עזרא ג׳, י׳–י״א).' },
    },
  },
  shabbos_watch_lechem: {
    mishkan: {
      0: { en: 'Sinai: the Gemara says that Moshe set eight watches of Kohanim. How they changed places in the Mishkan is not described, so the change is shown by the later custom (Taanis 27a).', he: 'מדבר סיני: בגמרא נאמר שמשה תיקן שמונה משמרות כהונה. כיצד התחלפו המשמרות במשכן לא נתפרש, והחילוף מוצג כאן כמנהג המאוחר (תענית כ״ז ע״א).' },
      1: { en: 'Sinai: Moshe laid the bread on the table, and Aharon was commanded to set it out every Shabbos (Shemos 40:22–23; Vayikra 24:5–9). The eight Kohanim of the Mishnah describe the Second Temple.', he: 'מדבר סיני: משה ערך את הלחם על השולחן, ואהרן נצטווה לערוך אותו בכל שבת (שמות מ׳, כ״ב–כ״ג; ויקרא כ״ד, ה׳–ט׳). שמונת הכהנים שבמשנה הם תיאור בית שני.' },
      2: { en: 'Sinai: pure frankincense was set upon the two rows (Vayikra 24:7). The golden and marble tables of the Mishnah belong to the Second Temple.', he: 'מדבר סיני: לבונה זכה ניתנה על שתי המערכות (ויקרא כ״ד, ז׳). שולחן הזהב ושולחן השיש שבמשנה הם של בית שני.' },
    },
    shiloh: {
      0: { en: 'Shiloh: the table stood in the House and the bread was commanded for every Shabbos (Vayikra 24:8). The blessing of the watches is the Gemara’s record.', he: 'שילה: השולחן עמד בבית והלחם נצטווה לכל שבת (ויקרא כ״ד, ח׳). ברכת המשמרות היא תיאור הגמרא.' },
      1: { en: 'Shiloh: the bread was set before Hashem every Shabbos (Vayikra 24:8). The eight Kohanim of the Mishnah describe the Second Temple.', he: 'שילה: הלחם נערך לפני ה׳ בכל שבת (ויקרא כ״ד, ח׳). שמונה הכהנים שבמשנה הם תיאור בית שני.' },
      2: { en: 'Shiloh: pure frankincense was set upon the two rows (Vayikra 24:7). The golden and marble tables of the Mishnah belong to the Second Temple.', he: 'שילה: לבונה זכה ניתנה על שתי המערכות (ויקרא כ״ד, ז׳). שולחן הזהב ושולחן השיש שבמשנה הם של בית שני.' },
      3: { en: 'Shiloh: later, in Nov, the Kohanim gave Dovid the loaves that were taken from before Hashem “to put hot bread on the day that it was taken away” (Shmuel I 21:7).', he: 'שילה: אחר כך, בנוב, נתנו הכהנים לדוד את הלחם ״המוסרים מלפני ה׳ לשום לחם חם ביום הלקחו״ (שמואל א׳ כ״א, ז׳).' },
    },
    bayis_rishon: {
      0: { en: 'First Temple: the Kohanim changed on Shabbos, “those who come in on Shabbos with those who go out on Shabbos” (Melachim II 11:9).', he: 'בית ראשון: הכהנים התחלפו בשבת, ״באי השבת עם יוצאי השבת״ (מלכים ב׳ י״א, ט׳).' },
      1: { en: 'First Temple: Shlomo made ten tables beside the table of Moshe, and the Gemara disputes on which of them the bread was set (Divrei HaYamim II 4:8; Menachos 99a).', he: 'בית ראשון: שלמה עשה עשרה שולחנות נוסף על שולחנו של משה, ובגמרא נחלקו על אילו מהם סידרו את הלחם (דברי הימים ב׳ ד׳, ח׳; מנחות צ״ט ע״א).' },
    },
    bayis_sheni_ezra: {
      0: { en: 'Ezra’s days: four watches of Kohanim came up from Bavel and were divided again into twenty-four (Taanis 27a–b).', he: 'ימי עזרא: ארבע משמרות כהונה עלו מבבל ונחלקו שוב לעשרים וארבע (תענית כ״ז ע״א–ע״ב).' },
    },
    bayis_sheni: {
      3: { en: 'Second Temple: the Gemara tells that the bread was as hot when it was taken away as when it was set down, and that the table was lifted to show it to the pilgrims (Menachos 96b; Yoma 21a).', he: 'בית שני: בגמרא מסופר שהלחם היה חם בעת סילוקו כבעת סידורו, והיו מגביהים את השולחן ומראים אותו לעולי הרגל (מנחות צ״ו ע״ב; יומא כ״א ע״א).' },
    },
    bayis_shlishi: {
      3: { en: 'Third Temple: Yechezkel saw the table that is before Hashem (Yechezkel 41:22). The order of the Mishnah is shown here.', he: 'בית שלישי: יחזקאל ראה את השולחן אשר לפני ה׳ (יחזקאל מ״א, כ״ב). כאן מוצג הסדר שבמשנה.' },
    },
  },
  parah_adumah_kohen: {
    mishkan: {
      0: { en: 'Sinai: Moshe commanded Elazar the Kohen to take the heifer out of the camp and burn it before his eyes (Bamidbar 19:3–5). This is the first heifer.', he: 'מדבר סיני: משה צווה את אלעזר הכהן להוציא את הפרה אל מחוץ למחנה ולשרוף אותה לעיניו (במדבר י״ט, ג׳–ה׳). זו הפרה הראשונה.' },
      1: { en: 'There was no causeway at Sinai. The Torah says only to take the heifer outside the camp (Bamidbar 19:3).', he: 'במדבר סיני לא היה כבש. התורה אומרת רק להוציא את הפרה אל מחוץ למחנה (במדבר י״ט, ג׳).' },
      2: { en: 'Elazar sprinkled from her blood seven times toward the front of the Ohel Moed (Bamidbar 19:4).', he: 'אלעזר מזה מדמה שבע פעמים אל נכח פני אוהל מועד (במדבר י״ט, ד׳).' },
      3: { en: 'In the wilderness a pure man gathered the ashes and laid them outside the camp in a clean place (Bamidbar 19:9). The three portions are the Mishnah’s order (Parah 3:11).', he: 'במדבר איש טהור אסף את אפר הפרה והניחו מחוץ למחנה במקום טהור (במדבר י״ט, ט׳). שלושת החלקים הם סדר המשנה (פרה ג׳, י״א).' },
    },
    shiloh: {
      0: { en: 'No heifer was prepared while the Mishkan stood at Shiloh. The Mishnah says that Moshe made the first and Ezra the second, so the ashes of the first served all those years. The scene shows the mitzvah for study (Parah 3:5).', he: 'בימי שילה לא נעשתה פרה. במשנה נאמר שאת הראשונה עשה משה ואת השנייה עזרא, ואפרה של הראשונה שימש בכל השנים ההן. המעמד מוצג לשם לימוד (פרה ג׳, ה׳).' },
      1: { en: 'There was no causeway at Shiloh. The Torah says only to take the heifer outside the camp (Bamidbar 19:3).', he: 'בשילה לא היה כבש. התורה אומרת רק להוציא את הפרה אל מחוץ למחנה (במדבר י״ט, ג׳).' },
      2: { en: 'The verse says that the blood is sprinkled toward the front of the Ohel Moed (Bamidbar 19:4).', he: 'הפסוק אומר שמזים מדמה אל נכח פני אוהל מועד (במדבר י״ט, ד׳).' },
      3: { en: 'The ashes are gathered by a pure man and laid outside the camp in a clean place (Bamidbar 19:9). The three portions are the Mishnah’s order (Parah 3:11).', he: 'איש טהור אוסף את האפר ומניחו מחוץ למחנה במקום טהור (במדבר י״ט, ט׳). שלושת החלקים הם סדר המשנה (פרה ג׳, י״א).' },
    },
    bayis_rishon: {
      0: { en: 'No heifer was prepared in the First Temple. The Mishnah says that Moshe made the first and Ezra the second. The scene shows the order of the Second Temple for study (Parah 3:5).', he: 'בימי הבית הראשון לא נעשתה פרה. במשנה נאמר שאת הראשונה עשה משה ואת השנייה עזרא. המעמד מציג את סדר הבית השני לשם לימוד (פרה ג׳, ה׳).' },
      1: { en: 'The causeway on arches is described by the Mishnah for the Second Temple (Parah 3:6). It is shown here for study.', he: 'הכבש הבנוי קשתות מתואר במשנה לבית שני (פרה ג׳, ו׳). הוא מוצג כאן לשם לימוד.' },
    },
    bayis_sheni_ezra: {
      0: { en: 'Ezra prepared the second heifer, the first since Moshe (Parah 3:5).', he: 'עזרא עשה את הפרה השנייה, הראשונה מאז ימי משה (פרה ג׳, ה׳).' },
    },
    bayis_sheni: {
      0: { en: 'From Ezra until the destruction seven more heifers were prepared (Parah 3:5).', he: 'מעזרא ועד החורבן נעשו עוד שבע פרות (פרה ג׳, ה׳).' },
    },
    bayis_shlishi: {
      0: { en: 'The Rambam writes that nine heifers were prepared until the destruction of the Second Temple, and that the tenth will be prepared by the king Mashiach (Rambam, Parah Adumah 3:4).', he: 'כתב הרמב״ם שתשע פרות אדומות נעשו עד שחרב הבית בשנייה, ואת העשירית יעשה המלך המשיח (רמב״ם הל׳ פרה אדומה ג׳, ד׳).' },
    },
  },
};

/**
 * Era-accurate halachic & historical nuance shown whenever a step has notable architectural
 * or halachic differences in the chosen era (e.g., Aron HaBris vs Even HaShtiyah, Yam Shel Shlomo vs Kiyor).
 */
export function getEraStepContext(specId: PlaythroughId, stepIdx: number, era: TempleEraId): BilingualText | null {
  if (specId === 'yom_kippur_kohen_gadol' && stepIdx === 2) {
    if (era === 'givon') return {
      en: 'David brought the Aron to his tent in Ir David. The Ohel Moed stood at Givon (II Divrei HaYamim 1:3–4).',
      he: 'דוד העלה את הארון לאוהלו בעיר דוד. אוהל מועד עמד בגבעון (דברי הימים ב׳ א׳, ג׳–ד׳).',
    };
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') return {
      en: 'The Even HaShtiyah rose three fingerbreadths above the floor (Yoma 5:2).',
      he: 'אבן השתייה הייתה גבוהה שלוש אצבעות מן הרצפה (יומא ה׳, ב׳).',
    };
    return {
      en: 'The incense cloud covers the Kapores above the Aron HaBris (Vayikra 16:12–13).',
      he: 'ענן הקטורת מכסה את הכפורת שעל ארון הברית (ויקרא ט״ז, י״ב–י״ג).',
    };
  }
  if (specId === 'kohen_morning_payis' && stepIdx === 1 && era === 'bayis_rishon') return {
    en: 'Yam Shel Shlomo measured ten amos across and five amos high (Melachim I 7:23–26).',
    he: 'קוטר ים שלמה עשר אמות וגובהו חמש אמות (מלכים א׳ ז׳, כ״ג–כ״ו).',
  };
  if (specId === 'kohen_morning_payis' && stepIdx === 1 && (era === 'mishkan' || era === 'shiloh' || era === 'givon')) {
    return {
      en: 'The copper Kiyor was made from the women’s mirrors (Shemos 38:8). It stood between the Ohel Moed and the altar (Shemos 30:18–21).',
      he: 'כיור הנחושת נעשה ממראות הצובאות (שמות ל״ח, ח׳) ועמד בין אוהל מועד למזבח (שמות ל׳, י״ח–כ״א).',
    };
  }
  if (specId === 'oleh_regel_pesach' && stepIdx === 0 && era !== 'bayis_sheni') {
    const notes: Partial<Record<TempleEraId, BilingualText>> = {
      mishkan: {
        en: 'Sinai Wilderness (14 Nissan, Year 2): Bringing the Korban Pesach from the Israelite Camp to the Mishkan Courtyard (Bamidbar 9:1–5).',
        he: 'מדבר סיני (י״ד בניסן שנה שנייה): הבאת קרבן הפסח מן המחנה אל חצר המשכן (במדבר ט׳, א׳–ה׳).',
      },
      shiloh: {
        en: 'Mishkan Shiloh: Annual pilgrimage up to Shiloh in the hills of Ephraim (Shmuel I 1:3).',
        he: 'משכן שילה: עלייה לרגל אל משכן שילה שבהרי אפרים (שמואל א׳ א׳, ג׳).',
      },
      bayis_rishon: {
        en: 'First Temple: The great Pesach gatherings of Kings Chizkiyahu and Yoshiyahu in Shlomo’s Temple (Divrei HaYamim II 30, 35).',
        he: 'בית ראשון: חגיגות הפסח האדירות של חזקיהו ויאשיהו במקדש שלמה (דברי הימים ב׳ ל׳, ל״ה).',
      },
      bayis_sheni_ezra: {
        en: 'Ezra’s Return: The joyful Pesach of the Returnees from Babylon upon dedicating the rebuilt Temple (Ezra 6:19–22).',
        he: 'שיבת ציון: הפסח השמח של עולי בבל עם חנוכת בית שני בימי עזרא וזרובבל (עזרא ו׳, י״ט–כ״ב).',
      },
      bayis_shlishi: {
        en: 'Third Temple (Yechezkel 45:21–24): Modern-day pilgrims ascending barefoot onto Har HaBayis.',
        he: 'בית שלישי (יחזקאל מ״ה, כ״א–כ״ד): עולי רגל בני־זמננו עולים יחפים אל הר הבית.',
      },
    };
    return notes[era] ?? null;
  }
  const later = NEW_JOURNEY_NOTES[specId]?.[era]?.[stepIdx];
  if (later) return later;
  if (specId === 'bikkurim_shavuos' && era === 'shiloh' && stepIdx <= 1) {
    return {
      en: 'Shiloh note: Bikkurim began once Israel conquered and apportioned the Land, ascending to the stone-walled sanctuary of Shiloh (Zevachim 118b).',
      he: 'תקופת שילה: מצוות ביכורים נהגה משעה שכבשו וחילקו את הארץ ועלו אל משכן שילה (זבחים קי״ח ע״ב).',
    };
  }
  return null;
}

export interface ConversationTopic {
  readonly id: string;
  readonly ask: BilingualText;
  readonly reply: BilingualText;
  readonly citation?: BilingualText;
}


/** One conversation topic for each step of the three later journeys. The words fit every era, the tent included. */
const NEW_JOURNEY_TOPICS: Partial<Record<PlaythroughId, readonly ConversationTopic[]>> = {
  levi_duchan_watch: [
    {
      id: 'why_watch',
      ask: { en: '“Why do the Levi’im keep watch when nothing is wrong?”', he: '״מדוע הלוויים שומרים כשהכול שקט?״' },
      reply: {
        en: '“The guard is for honor, not for fear. A House with a watch around it is treated like a palace, and the Levi’im who keep it are the sign of that honor.”',
        he: '״השמירה היא משום כבוד ולא משום פחד. בית שיש סביבו משמר דומה לארמון, והלוויים השומרים עליו הם סימן לכבוד הזה.״',
      },
      citation: { en: 'Tamid 1:1 · Rambam, Beis HaBechirah 8:1', he: 'משנה תמיד א׳, א׳ · רמב״ם הל׳ בית הבחירה ח׳, א׳' },
    },
    {
      id: 'how_many',
      ask: { en: '“How many Levi’im sing, and how many instruments play?”', he: '״כמה לוויים שרים, וכמה כלי נגינה מנגנים?״' },
      reply: {
        en: '“No fewer than twelve Levi’im stand on the Duchan, with no fewer than two nevalim and nine kinnoros, and one cymbal.”',
        he: '״לא פחות משנים עשר לוויים עומדים על הדוכן, ועמהם לא פחות משני נבלים ותשעה כינורות, וצלצל אחד.״',
      },
      citation: { en: 'Arachin 2:3–6', he: 'משנה ערכין ב׳, ג׳–ו׳' },
    },
    {
      id: 'why_cymbal',
      ask: { en: '“Why does the song wait for the cymbal?”', he: '״מדוע השיר ממתין לצלצל?״' },
      reply: {
        en: '“The song goes with the offering. When the wine is poured on the altar the Segan lifts the cloths, the cymbal sounds and the Levi’im sing. They do not begin by themselves.”',
        he: '״השיר בא עם הקרבן. כשמנסכים את היין על המזבח מניף הסגן בסודרים, הצלצל מצלצל והלוויים שרים. הם אינם פותחים מעצמם.״',
      },
      citation: { en: 'Tamid 7:3 · Arachin 11a', he: 'משנה תמיד ז׳, ג׳ · ערכין י״א ע״א' },
    },
    {
      id: 'why_trumpets',
      ask: { en: '“Why do the Kohanim blow the trumpets at each pause?”', he: '״מדוע הכהנים תוקעים בחצוצרות בכל הפסקה?״' },
      reply: {
        en: '“At each pause the Kohanim blow the silver trumpets and the people bow down. So the song of the Levi’im is joined to the prayer of all Israel.”',
        he: '״בכל הפסקה תוקעים הכהנים בחצוצרות הכסף והעם משתחוים. כך מתחבר שיר הלוויים לתפילת כל ישראל.״',
      },
      citation: { en: 'Tamid 7:3', he: 'משנה תמיד ז׳, ג׳' },
    },
  ],
  shabbos_watch_lechem: [
    {
      id: 'why_bless',
      ask: { en: '“Why do the watches bless one another?”', he: '״מדוע המשמרות מברכות זו את זו?״' },
      reply: {
        en: '“Each watch serves for a week and then goes home. The blessing asks that love and friendship rest among all the Kohanim who share the service.”',
        he: '״כל משמר משרת שבוע ואחר כך הולך לביתו. הברכה מבקשת שישכנו אהבה ורעות בין כל הכהנים השותפים לעבודה.״',
      },
      citation: { en: 'Sukkah 56b', he: 'סוכה נ״ו ע״ב' },
    },
    {
      id: 'never_bare',
      ask: { en: '“Why must the table never stand bare?”', he: '״מדוע אסור שהשולחן יעמוד ריק?״' },
      reply: {
        en: '“The verse says, “before Me always”. So one hand lifts the old loaf as the other sets down the new, and the table is never left empty.”',
        he: '״הפסוק אומר ״לפני תמיד״. לכן יד אחת נוטלת את הלחם הישן בעת שהאחרת מניחה את החדש, והשולחן אינו נשאר ריק.״',
      },
      citation: { en: 'Vayikra 24:8 · Menachos 11:7', he: 'ויקרא כ״ד, ח׳ · משנה מנחות י״א, ז׳' },
    },
    {
      id: 'why_golden',
      ask: { en: '“Why do the old loaves leave on a golden table?”', he: '״מדוע הלחם הישן יוצא על שולחן של זהב?״' },
      reply: {
        en: '“Because we raise in holiness and never lower. The new bread waits on the marble table and the old bread is set on the golden one.”',
        he: '״מפני שמעלין בקודש ואין מורידין. הלחם החדש ממתין על שולחן השיש והלחם הישן מונח על שולחן הזהב.״',
      },
      citation: { en: 'Shekalim 6:4 · Menachos 99b', he: 'משנה שקלים ו׳, ד׳ · מנחות צ״ט ע״ב' },
    },
    {
      id: 'warm_bread',
      ask: { en: '“How can the bread still be warm after a week?”', he: '״איך הלחם עדיין חם אחרי שבוע?״' },
      reply: {
        en: '“It is one of the open miracles of the House. The loaves were as warm and fresh when they were taken away as on the day they were set down.”',
        he: '״זה אחד מניסי המקדש הגלויים. הלחם היה חם וטרי בשעת סילוקו כבשעת סידורו.״',
      },
      citation: { en: 'Yoma 21a · Menachos 96b', he: 'יומא כ״א ע״א · מנחות צ״ו ע״ב' },
    },
  ],
  parah_adumah_kohen: [
    {
      id: 'why_apart',
      ask: { en: '“Why is the Kohen kept apart for seven days?”', he: '״מדוע הכהן פרוש שבעה ימים?״' },
      reply: {
        en: '“So that he comes to the burning in the greatest purity. He is kept apart from his house, and the water of purification is sprinkled on him.”',
        he: '״כדי שיגיע לשריפה בטהרה גמורה. מפרישים אותו מביתו ומזים עליו ממי החטאת.״',
      },
      citation: { en: 'Parah 3:1', he: 'משנה פרה ג׳, א׳' },
    },
    {
      id: 'why_arches',
      ask: { en: '“Why was the road built on arches?”', he: '״מדוע נבנה הכבש על קשתות?״' },
      reply: {
        en: '“A grave that lies hidden in the depths would make the Kohanim and the heifer impure. The arches leave open space under the road, so that no hidden grave can lie beneath it.”',
        he: '״קבר התהום עלול לטמא את הכהנים ואת הפרה. הקשתות משאירות חלל פתוח תחת הדרך, ואין שם קבר סתום.״',
      },
      citation: { en: 'Parah 3:6', he: 'משנה פרה ג׳, ו׳' },
    },
    {
      id: 'why_face',
      ask: { en: '“Why must he see the doorway of the Heichal?”', he: '״מדוע עליו לראות את פתח ההיכל?״' },
      reply: {
        en: '“The verse says “toward the front of the Ohel Moed”. He sprinkles seven times in the direction of the Sanctuary, so his eyes are on its entrance.”',
        he: '״הפסוק אומר ״אל נכח פני אוהל מועד״. הוא מזה שבע פעמים לעבר המקדש, ועיניו אל פתחו.״',
      },
      citation: { en: 'Bamidbar 19:4 · Parah 3:9', he: 'במדבר י״ט, ד׳ · משנה פרה ג׳, ט׳' },
    },
    {
      id: 'what_ashes',
      ask: { en: '“What is done with the ashes?”', he: '״מה עושים באפר?״' },
      reply: {
        en: '“They are gathered in purity and kept for the water of purification, which cleanses Israel from the impurity of the dead.”',
        he: '״אוספים אותו בטהרה ושומרים אותו למי נדה, המטהרים את ישראל מטומאת מת.״',
      },
      citation: { en: 'Bamidbar 19:9 · Parah 3:11', he: 'במדבר י״ט, ט׳ · משנה פרה ג׳, י״א' },
    },
  ],
};

/** The same conversation topics for the Mishkan and Shiloh. They use only what the Torah and the Prophets say. */
const NEW_JOURNEY_TENT_TOPICS: Partial<Record<PlaythroughId, readonly ConversationTopic[]>> = {
  levi_duchan_watch: [
    {
      id: 'why_watch',
      ask: { en: '“Why do the Levi’im camp around the Sanctuary at night?”', he: '״מדוע הלוויים חונים סביב המקדש בלילה?״' },
      reply: {
        en: '“The Torah says, “The Levi’im shall camp around the Mishkan of the testimony, so that there be no wrath upon the congregation of Israel.” We keep the watch so that no stranger comes near.”',
        he: '״התורה אומרת: ״והלוים יחנו סביב למשכן העדות ולא יהיה קצף על עדת בני ישראל״. אנו שומרים את המשמרת שלא יקרב זר.״',
      },
      citation: { en: 'Bamidbar 1:53', he: 'במדבר א׳, נ״ג' },
    },
    {
      id: 'how_song',
      ask: { en: '“Did the Levi’im sing before the Sanctuary?”', he: '״האם הלוויים שרו לפני המקדש?״' },
      reply: {
        en: '“Yes. The verses tell that the Levi’im ministered with song before the Tent of Meeting. The instruments and the choir were arranged by Dovid, as the verses record.”',
        he: '״כן. הפסוקים מספרים שהלוויים שירתו בשיר לפני משכן אוהל מועד. את כלי השיר ואת המקהלה סידר דוד, כמסופר בפסוקים.״',
      },
      citation: { en: 'Divrei HaYamim I 6:16–17 · 25:1', he: 'דברי הימים א׳ ו׳, ט״ז–י״ז · כ״ה, א׳' },
    },
    {
      id: 'why_cymbal',
      ask: { en: '“When does the song begin?”', he: '״מתי מתחיל השיר?״' },
      reply: {
        en: '“The song goes with the offering. The Mishnah describes the cloths, the cymbal and the song as they were in the Temple. The Torah does not tell the order here, so this is shown for teaching.”',
        he: '״השיר בא עם הקרבן. המשנה מתארת את הסודרים, הצלצל והשיר כפי שהיו במקדש. התורה אינה מפרטת את הסדר כאן, ולכן המעמד מוצג לשם לימוד.״',
      },
      citation: { en: 'Tamid 7:3', he: 'משנה תמיד ז׳, ג׳' },
    },
    {
      id: 'why_trumpets',
      ask: { en: '“Why do the Kohanim blow the silver trumpets?”', he: '״מדוע הכהנים תוקעים בחצוצרות הכסף?״' },
      reply: {
        en: '“The Torah says, “On the day of your gladness you shall blow the trumpets over your burnt offerings and over your peace offerings, and they shall be for you a remembrance.””',
        he: '״התורה אומרת: ״וביום שמחתכם ובמועדיכם ובראשי חדשיכם ותקעתם בחצצרת על עלתיכם ועל זבחי שלמיכם והיו לכם לזכרון״.״',
      },
      citation: { en: 'Bamidbar 10:10', he: 'במדבר י׳, י׳' },
    },
  ],
  shabbos_watch_lechem: [
    {
      id: 'why_bless',
      ask: { en: '“Do the watches bless one another here?”', he: '״האם המשמרות מברכות זו את זו כאן?״' },
      reply: {
        en: '“The Gemara records the blessing that the watches gave one another in the Temple. No source tells how the watches changed places here, so this is shown for teaching.”',
        he: '״הגמרא מוסרת את הברכה שנתנו המשמרות זו לזו במקדש. אין מקור המספר כיצד התחלפו המשמרות כאן, ולכן המעמד מוצג לשם לימוד.״',
      },
      citation: { en: 'Berachos 12a', he: 'ברכות י״ב ע״א' },
    },
    {
      id: 'never_bare',
      ask: { en: '“Why must the table never stand bare?”', he: '״מדוע אסור שהשולחן יעמוד ריק?״' },
      reply: {
        en: '“The Torah says, “And you shall set upon the table the bread of the Presence before Me always.” The Mishnah explains that one hand lifts the old loaf as the other sets down the new.”',
        he: '״התורה אומרת: ״ונתת על השלחן לחם פנים לפני תמיד״. המשנה מסבירה שיד אחת נוטלת את הלחם הישן בעת שהאחרת מניחה את החדש.״',
      },
      citation: { en: 'Shemos 25:30 · Menachos 11:7', he: 'שמות כ״ה, ל׳ · משנה מנחות י״א, ז׳' },
    },
    {
      id: 'old_loaves',
      ask: { en: '“What is done with the old loaves?”', he: '״מה עושים בלחם הישן?״' },
      reply: {
        en: '“They are laid on a pure table, and the frankincense is burned on the altar. Then the bread is for Aharon and his sons, and they eat it in a holy place.”',
        he: '״מניחים אותו על שולחן טהור, ומקטירים את הלבונה על המזבח. אחר כך הלחם לאהרן ולבניו, והם אוכלים אותו במקום קדוש.״',
      },
      citation: { en: 'Vayikra 24:7–9', he: 'ויקרא כ״ד, ז׳–ט׳' },
    },
    {
      id: 'warm_bread',
      ask: { en: '“Is it true that the bread stays warm?”', he: '״האם נכון שהלחם נשאר חם?״' },
      reply: {
        en: '“The Gemara tells this of the Temple, as one of its open miracles. The Torah gives the bread to Aharon and his sons.”',
        he: '״הגמרא מספרת זאת על המקדש, כאחד מניסיו הגלויים. התורה נותנת את הלחם לאהרן ולבניו.״',
      },
      citation: { en: 'Vayikra 24:9 · Yoma 21a', he: 'ויקרא כ״ד, ט׳ · יומא כ״א ע״א' },
    },
  ],
  parah_adumah_kohen: [
    {
      id: 'why_apart',
      ask: { en: '“How does the Kohen keep himself pure for the heifer?”', he: '״כיצד הכהן שומר על טהרתו לפרה?״' },
      reply: {
        en: '“After the work he washes his clothes and bathes his flesh in water, and he is unclean until evening. The seven days apart are the Mishnah’s order for the Temple.”',
        he: '״אחר העבודה הוא מכבס את בגדיו ורוחץ את בשרו במים, והוא טמא עד הערב. שבעת ימי ההפרשה הם סדר המשנה למקדש.״',
      },
      citation: { en: 'Bamidbar 19:7–8', he: 'במדבר י״ט, ז׳–ח׳' },
    },
    {
      id: 'where_led',
      ask: { en: '“Where is the red heifer led?”', he: '״לאן מוליכים את הפרה האדומה?״' },
      reply: {
        en: '“Out of the camp, to a clean place. There is no causeway here. The Torah says only to take her outside the camp.”',
        he: '״אל מחוץ למחנה, אל מקום טהור. אין כאן כבש. התורה אומרת רק להוציא אותה אל מחוץ למחנה.״',
      },
      citation: { en: 'Bamidbar 19:3, 19:9', he: 'במדבר י״ט, ג׳, ט׳' },
    },
    {
      id: 'why_face',
      ask: { en: '“Why does he face the Sanctuary as he sprinkles?”', he: '״מדוע הוא פונה אל המקדש בשעת ההזאה?״' },
      reply: {
        en: '“The verse says, “toward the front of the Ohel Moed”. He sprinkles from the blood seven times in that direction.”',
        he: '״הפסוק אומר ״אל נכח פני אהל מועד״. הוא מזה מדמה שבע פעמים לעבר המקדש.״',
      },
      citation: { en: 'Bamidbar 19:4', he: 'במדבר י״ט, ד׳' },
    },
    {
      id: 'what_ashes',
      ask: { en: '“What is done with the ashes?”', he: '״מה עושים באפר?״' },
      reply: {
        en: '“A pure man gathers them and lays them outside the camp in a clean place. They are kept for the congregation of Israel as water of purification.”',
        he: '״איש טהור אוסף אותם ומניחם מחוץ למחנה במקום טהור. הם נשמרים לעדת בני ישראל למי נדה.״',
      },
      citation: { en: 'Bamidbar 19:9', he: 'במדבר י״ט, ט׳' },
    },
  ],
};

/** Natural, warm conversational prompts for every playthrough NPC so encounters feel like real conversations, not just quizzes. */
export function getStationConversation(
  kind: StationActorKind,
  era: TempleEraId = 'bayis_sheni',
  journey?: { readonly specId: PlaythroughId; readonly stepIdx: number },
): readonly ConversationTopic[] {
  const tentEra = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  const own = journey ? (tentEra ? NEW_JOURNEY_TENT_TOPICS : NEW_JOURNEY_TOPICS)[journey.specId]?.[journey.stepIdx] : undefined;
  if (own) return [own];
  if (era !== 'bayis_sheni') {
    const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
    const lesson = (en: string, he: string, citeEn: string, citeHe: string) => [{
      id: 'learn_more', ask: { en: 'Tell me more about this mitzvah.', he: 'ספר לי עוד על המצווה.' },
      reply: { en, he }, citation: { en: citeEn, he: citeHe },
    }];
    switch (kind) {
      case 'kiyor_basin':
        if (era === 'bayis_rishon') return lesson('The Sea rested on twelve oxen, three facing each direction.', 'הים עמד על שנים עשר בקר, שלושה לכל רוח.', 'Melachim I 7:25', 'מלכים א׳ ז׳, כ״ה');
        return lesson('The Kohanim wash before entering the Sanctuary or approaching the altar to serve.', 'הכהנים רוחצים לפני הכניסה אל הקודש או הגישה למזבח לעבודה.', 'Shemos 30:19–21', 'שמות ל׳, י״ט–כ״א');
      case 'torch_dancer':
        if (era === 'bayis_rishon') return lesson('At the dedication the singers praised Hashem with one voice.', 'בחנוכת הבית היללו המשוררים את ה׳ בקול אחד.', 'Divrei HaYamim II 5:12–13', 'דברי הימים ב׳ ה׳, י״ב–י״ג');
        break;
      case 'shepherd_pen':
        return stationTopics(kind, era).slice(1);
      case 'chuldah_gatekeeper':
        if (tent) return lesson('The courtyard opens to the east through a woven screen.', 'בחצר פתח במזרח ובו מסך מעשה רוקם.', 'Shemos 27:16', 'שמות כ״ז, ט״ז');
        break;
      case 'chosamos_treasurer':
        return lesson('Shekalim describes four seals, each for a different measure of libations.', 'במסכת שקלים מתוארים ארבעה חותמות לסוגי הנסכים השונים.', 'Shekalim 5:3–4', 'שקלים ה׳, ג׳–ד׳');
      case 'azarah_kohen':
        return lesson('The Mishnah describes rows of Kohanim passing full basins toward the altar.', 'המשנה מתארת שורות כהנים המעבירים מזרקים מלאים לעבר המזבח.', 'Pesachim 5:5–6', 'פסחים ה׳, ה׳–ו׳');
      case 'gilded_ox_artisan':
        return lesson('The artisans honor a mitzvah at the moment it is performed.', 'בעלי המלאכה מכבדים מצווה בשעתה.', 'Kiddushin 33a', 'קידושין ל״ג ע״א');
      case 'shiloach_spring':
        return lesson('The Mishnah describes filling a golden flask at the Shiloach.', 'המשנה מתארת מילוי צלוחית זהב מן השילוח.', 'Sukkah 4:9', 'סוכה ד׳, ט׳');
      case 'payis_memuneh':
        return lesson('Yoma explains how a lottery prevented dangerous races up the ramp.', 'במסכת יומא מוסבר כיצד מנע הפיס תחרות מסוכנת בעלייה בכבש.', 'Yoma 2:1–2', 'יומא ב׳, א׳–ב׳');
    }
  }
  return stationTopics(kind, era);
}

/** One topic of a moment: what a visitor asks, what is answered, and where it is written. */
const about = (id: string, ask: BilingualText, reply: BilingualText, citation: BilingualText): readonly ConversationTopic[] => [{ id, ask, reply, citation }];

function stationTopics(kind: StationActorKind, era: TempleEraId = 'bayis_sheni'): readonly ConversationTopic[] {
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  switch (kind) {
    case 'chaburah_elder':
      return about('who_eats',
        { en: '“Who may eat from our Pesach tonight?”', he: '״מי רשאי לאכול מן הפסח שלנו הלילה?״' },
        {
          en: '“Only those who were counted on this lamb before it was offered. We eat it at night, roasted, and we finish it before midnight.”',
          he: '״רק מי שנמנה על השה הזה לפני שנשחט. אוכלים אותו בלילה, צלי, ומסיימים אותו לפני חצות.״',
        },
        { en: 'Shemos 12:4, 12:8 · Zevachim 5:8', he: 'שמות י״ב, ד׳, ח׳ · משנה זבחים ה׳, ח׳' });
    case 'kiyor_basin':
      return about('twelve_spouts',
        { en: 'Why does the Kiyor have twelve spouts?', he: 'מדוע יש לכיור שנים עשר דד?' },
        {
          en: 'At first it had two. Ben Katin made twelve, so that many Kohanim could sanctify hands and feet together. He also made the wheel that lowers the Kiyor into the well, so that its water does not become unfit overnight.',
          he: 'בתחילה היו לו שני דדים. בן קטין עשה לו שנים עשר, כדי שכהנים רבים יקדשו ידיים ורגליים יחד. הוא עשה גם את המוכני המשקיע את הכיור בבור, כדי שלא יהיו מימיו נפסלים בלינה.',
        },
        { en: 'Yoma 3:10', he: 'משנה יומא ג׳, י׳' });
    case 'gate_watch_officer':
    case 'gate_watch_kohen':
      if (tent || era === 'bayis_rishon') {
        return about('tamid_times',
          { en: '“When is the Tamid offered?”', he: '״מתי מקריבים את התמיד?״' },
          {
            en: '“Every day of the year, Shabbos too. One lamb is offered in the morning and the other in the afternoon.”',
            he: '״בכל יום ויום, וגם בשבת. כבש אחד מקריבים בבוקר ואת הכבש השני בין הערביים.״',
          },
          { en: 'Bamidbar 28:3–4, 28:10', he: 'במדבר כ״ח, ג׳–ד׳, י׳' });
      }
      return about('why_chevron',
        { en: '“Why do you ask about Chevron?”', he: '״מדוע שואלים דווקא על חברון?״' },
        {
          en: '“The light must reach as far as Chevron before we begin. And when we name Chevron we recall the merit of the Avos who rest there.”',
          he: '״האור צריך להגיע עד חברון לפני שמתחילים. וכשמזכירים את חברון מזכירים את זכות האבות הישנים שם.״',
        },
        { en: 'Tamid 3:2 · Yerushalmi Yoma 3:1', he: 'משנה תמיד ג׳, ב׳ · ירושלמי יומא ג׳, א׳' });
    case 'ketores_altar':
      if (tent || era === 'bayis_rishon') {
        return about('ketores_times',
          { en: 'When is the Ketores offered?', he: 'מתי מקטירים את הקטורת?' },
          {
            en: 'Twice each day: in the morning when the lamps are tended, and in the afternoon when they are lit.',
            he: 'פעמיים בכל יום: בבוקר בשעת הטבת הנרות, ובין הערביים בשעת הדלקתם.',
          },
          { en: 'Shemos 30:7–8', he: 'שמות ל׳, ז׳–ח׳' });
      }
      return about('new_to_ketores',
        { en: 'Who receives the Ketores?', he: 'מי זוכה בקטורת?' },
        {
          en: 'A Kohen who has never offered it. For the third Payis the Memuneh calls, “New to the Ketores, come and cast lots!” It brings blessing to the one who offers it, so each Kohen gives way to one who has not done it yet.',
          he: 'כהן שלא הקטיר מימיו. לפיס השלישי מכריז הממונה: ״חדשים לקטורת בואו והפיסו!״ הקטורת מעשרת את המקטיר, ולכן כל אחד מניח אותה למי שעוד לא זכה בה.',
        },
        { en: 'Yoma 2:4 · Yoma 26a', he: 'משנה יומא ב׳, ד׳ · יומא כ״ו ע״א' });
    case 'ulam_birkas':
      if (tent) {
        return about('whose_blessing',
          { en: '“Whose blessing is it?”', he: '״ברכתו של מי היא?״' },
          {
            en: '“The blessing is from Hashem. We say the three verses, and He says, ‘I will bless them.’”',
            he: '״הברכה באה מאת ה׳. אנו אומרים את שלושת הפסוקים, והוא אומר: ״ואני אברכם״.״',
          },
          { en: 'Bamidbar 6:23–27', he: 'במדבר ו׳, כ״ג–כ״ז' });
      }
      return about('blessing_here',
        { en: '“How is the blessing here different from the one at home?”', he: '״במה שונה הברכה כאן מן הברכה בעירנו?״' },
        {
          en: '“In the towns it is said as three blessings, and here as one. Here the Name is said as it is written, and we raise our hands above our heads.”',
          he: '״במדינה אומרים אותה שלוש ברכות, וכאן ברכה אחת. כאן אומרים את השם ככתבו, ומגביהים את הידיים למעלה מן הראש.״',
        },
        { en: 'Tamid 7:2 · Sotah 7:6', he: 'משנה תמיד ז׳, ב׳ · סוטה ז׳, ו׳' });
    case 'bikkurim_nikanor':
      if (tent) {
        return about('since_when',
          { en: '“Since when do we bring Bikkurim?”', he: '״ממתי מביאים ביכורים?״' },
          {
            en: '“Since we came into the Land and settled in it. We bring the first fruits to the place that Hashem chooses to rest His Name there.”',
            he: '״מאז באנו אל הארץ וישבנו בה. מביאים את ראשית הפרי אל המקום אשר יבחר ה׳ לשכן שמו שם.״',
          },
          { en: 'Devarim 26:1–2', he: 'דברים כ״ו, א׳–ב׳' });
      }
      return about('what_song',
        { en: '“What do the Levi’im sing for us?”', he: '״מה שרים לנו הלוויים?״' },
        {
          en: '“When the baskets reach the Azarah they sing, ‘Aromimcha Hashem ki dilisani’, I will exalt You, Hashem, for You have raised me up.”',
          he: '״כשהסלים מגיעים לעזרה הם שרים: ״ארוממך ה׳ כי דליתני ולא שמחת אויבי לי״.״',
        },
        { en: 'Bikkurim 3:4 · Tehillim 30:2', he: 'משנה ביכורים ג׳, ד׳ · תהילים ל׳, ב׳' });
    case 'bikkurim_kohen':
      if (tent) {
        return about('after_reading',
          { en: '“What do I do after I have read the verses?”', he: '״מה עושים לאחר קריאת הפסוקים?״' },
          {
            en: '“Set the basket down before Hashem and bow. Then rejoice in all the good that Hashem has given you.”',
            he: '״מניחים את הטנא לפני ה׳ ומשתחווים. אחר כך שמחים בכל הטוב אשר נתן ה׳.״',
          },
          { en: 'Devarim 26:10–11', he: 'דברים כ״ו, י׳–י״א' });
      }
      return about('who_eats_bikkurim',
        { en: '“Who eats the first fruits?”', he: '״מי אוכל את הביכורים?״' },
        {
          en: '“The Kohanim of the watch share them. A silver or gold basket goes back to its owner, and a willow basket stays with us together with the fruits.”',
          he: '״אנשי המשמר מחלקים אותם ביניהם. סל של כסף או זהב חוזר לבעליו, וסל של ערבה נשאר אצלנו עם הביכורים.״',
        },
        { en: 'Bikkurim 3:8, 3:12', he: 'משנה ביכורים ג׳, ח׳, י״ב' });
    case 'yk_lavan_screen':
      return about('why_no_gold',
        { en: 'Why does the Kohen Gadol wear no gold inside?', he: 'מדוע אין הכהן הגדול נכנס לפני ולפנים בבגדי זהב?' },
        {
          en: 'Gold recalls the golden calf, and an accuser cannot become a defender. So he goes in to ask for atonement in four garments of white linen.',
          he: 'הזהב מזכיר את עגל הזהב, ואין קטגור נעשה סנגור. לכן הוא נכנס לבקש כפרה בארבעה בגדי בד לבנים.',
        },
        { en: 'Vayikra 16:4 · Rosh Hashanah 26a', he: 'ויקרא ט״ז, ד׳ · ראש השנה כ״ו ע״א' });
    case 'yk_devir_stone':
      if (era === 'givon' || era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
        return about('short_prayer',
          { en: 'What does the Kohen Gadol pray when he comes out?', he: 'מה מתפלל הכהן הגדול ביציאתו?' },
          {
            en: 'A short prayer in the outer chamber: for a year with rain and dew, for food for his people, and that they need not depend on one another. He keeps it short so that Israel does not fear for him.',
            he: 'תפילה קצרה בבית החיצון: שתהא השנה גשומה וטלולה, ושלא יהיו עמך ישראל צריכים לפרנסה זה מזה. אינו מאריך, כדי שלא להבעית את ישראל.',
          },
          { en: 'Yoma 5:1 · Yoma 53b', he: 'משנה יומא ה׳, א׳ · יומא נ״ג ע״ב' });
      }
      return about('cloud',
        { en: 'Why does the cloud of Ketores come first?', he: 'מדוע ענן הקטורת בא ראשון?' },
        {
          en: 'The cloud covers the Kapores that is upon the Edus. Only then does the Kohen Gadol bring in the blood of the bull and of the goat.',
          he: 'הענן מכסה את הכפורת אשר על העדות. רק אחר כך מכניס הכהן הגדול את דם הפר ואת דם השעיר.',
        },
        { en: 'Vayikra 16:13–15', he: 'ויקרא ט״ז, י״ג–ט״ו' });
    case 'yk_crimson_wool':
      if (tent) {
        return about('goat_away',
          { en: '“Where is the second goat led?”', he: '״לאן מוליכים את השעיר השני?״' },
          {
            en: '“A man appointed for it leads it into the wilderness. The goat carries all their sins to a land that is cut off.”',
            he: '״איש עתי מוליך אותו המדברה. השעיר נושא עליו את כל עוונותם אל ארץ גזירה.״',
          },
          { en: 'Vayikra 16:21–22', he: 'ויקרא ט״ז, כ״א–כ״ב' });
      }
      return about('how_known',
        { en: '“How do we know here that the goat has reached the wilderness?”', he: '״כיצד יודעים כאן שהשעיר הגיע למדבר?״' },
        {
          en: '“Lookouts stand on high posts all along the way and wave cloths from one to the next. Rabbi Yishmael gives another sign, the crimson wool.”',
          he: '״דירכאות עומדות לאורך הדרך, ומניפים בסודרים מזו לזו. רבי ישמעאל מוסר סימן אחר, לשון של זהורית.״',
        },
        { en: 'Yoma 6:8', he: 'משנה יומא ו׳, ח׳' });
    case 'water_gate_trumpets':
      return about('gate_name',
        { en: '“Why is this gate called Sha’ar HaMayim?”', he: '״מדוע נקרא השער הזה שער המים?״' },
        {
          en: '“Through it we bring the flask of water for the Nisuch on the festival. Rabbi Eliezer ben Yaakov adds that one day waters will flow out here from beneath the threshold of the House.”',
          he: '״בו מכניסים את צלוחית המים לניסוך בחג. רבי אליעזר בן יעקב מוסיף שבו עתידים המים להיות מפכים ויוצאים מתחת מפתן הבית.״',
        },
        { en: 'Shekalim 6:3 · Middos 2:6', he: 'משנה שקלים ו׳, ג׳ · מידות ב׳, ו׳' });
    case 'nisuch_sefalim':
      return about('why_water',
        { en: 'Why is water poured on Sukkos?', he: 'מדוע מנסכים מים בחג הסוכות?' },
        {
          en: 'On the festival the world is judged for water. The Holy One said, “Pour water before Me on the festival, so that the rains of the year may be blessed for you.”',
          he: 'בחג נידונים על המים. אמר הקדוש ברוך הוא: ״נסכו לפני מים בחג, כדי שיתברכו לכם גשמי שנה״.',
        },
        { en: 'Rosh Hashanah 1:2 · Rosh Hashanah 16a', he: 'משנה ראש השנה א׳, ב׳ · ראש השנה ט״ז ע״א' });
    case 'torch_dancer':
      return about('what_wicks',
        { en: '“What burns in lamps as high as these?”', he: '״מה דולק במנורות גבוהות כאלה?״' },
        {
          en: '“Oil that young Kohanim carry up the ladders, and wicks torn from the worn trousers and belts of the Kohanim. No courtyard in Jerusalem is without this light.”',
          he: '״שמן שפרחי הכהונה מעלים בסולמות, ופתילות מבלאי מכנסי הכהנים ומהמייניהם. אין חצר בירושלים שאינה מאירה מאור בית השואבה.״',
        },
        { en: 'Sukkah 5:2–3', he: 'משנה סוכה ה׳, ב׳–ג׳' });
    case 'shepherd_pen':
      return [
        {
          id: 'flock_origin',
          ask: { en: '“Where did you bring this flock from?”', he: '״מהיכן הבאת את העדר הזה?״' },
          reply: {
            en: '“From the pastures near Beis Lechem and Migdal Eder! Flocks raised along the road south of Jerusalem are tended especially for pilgrims’ Korbanos — you can hear them bleating all morning on Erev Pesach!”',
            he: '״מן המרעה שבין בית לחם למגדל עדר! העדרים הגדלים מדרום לירושלים נשמרים במיוחד לקרבנות עולי הרגל — כל בוקר ערב פסח שומעים אותם כאן!״',
          },
          citation: { en: 'Shekalim 7:4', he: 'משנה שקלים ז׳, ד׳' },
        },
        {
          id: 'how_to_check',
          ask: { en: '“What should I look for when inspecting a lamb?”', he: '״מה בדיוק צריך לבדוק לפני שבוחרים שה?״' },
          reply: {
            en: '“Check four things carefully: first, make sure it is a young male in its first year — no full adult ram horns! Then inspect its eyelids for even the tiniest split, feel both ears for any cartilage notch, and check all four legs. Try inspecting the four candidates in front!”',
            he: '״בדוק ארבעה דברים: ראשית, שהוא זכר בן שנתו ללא קרני איל בוגר; אחר כך הבט בריסי העיניים שאין בהם חתך זעיר, בדוק שאין פגימה באוזניים, וודא שכל ארבע רגליו בריאות. בדוק כעת את ארבעת המועמדים שלפניך!״',
          },
          citation: { en: 'Bechoros 6:1–2 · Parah 1:3', he: 'משנה בכורות ו׳, א׳–ב׳ · פרה א׳, ג׳' },
        },
      ];
    case 'chuldah_gatekeeper':
      return [
        {
          id: 'why_right',
          ask: { en: '“Why is everyone turning to the right?”', he: '״מדוע כל עולי הרגל פונים דווקא ימינה?״' },
          reply: {
            en: '“Everyone who enters Har HaBayis circles to the right and exits on the left — except someone who is mourning, who walks to the left so every single passerby asks what troubles him and blesses him: ‘May He Who dwells in this House comfort you!’”',
            he: '״כל הנכנסים להר הבית מקיפים דרך ימין ויוצאים דרך שמאל — חוץ ממי שאירעו דבר כאבל, שמקיף לשמאל כדי שכל פוגע ישאל לשלומו ויברך אותו: השוכן בבית הזה ינחמך!״',
          },
          citation: { en: 'Middos 2:2', he: 'משנה מידות ב׳, ב׳' },
        },
      ];
    case 'chosamos_treasurer':
      return [
        {
          id: 'four_seals',
          ask: { en: '“What is written on these four clay seals?”', he: '״מה חקוק על ארבעת החותמות האלה?״' },
          reply: {
            en: '“Egel (calf), Zachar (ram), Gedi (kid/lamb), and Chotei (sinner’s offering). Each seal matches the exact Torah measure of fine flour, olive oil, and wine — so you never have to carry heavy jugs across the crowded courtyard!”',
            he: '״עגל, זכר, גדי וחוטא. כל חותם מכוון בדיוק לשיעור הסולת, השמן והיין של הקרבן — כך שאינך צריך לסחוב כדים כבדים בהמון!״',
          },
          citation: { en: 'Shekalim 5:3–4', he: 'משנה שקלים ה׳, ג׳–ד׳' },
        },
      ];
    case 'azarah_kohen':
      return [
        {
          id: 'three_shifts',
          ask: { en: '“How do so many pilgrims fit inside the Azarah?”', he: '״איך נכנסים רבבות עולי רגל אל תוך העזרה?״' },
          reply: {
            en: '“We divide the entire nation into three great shifts (Shalosh Kitos)! When the courtyard fills, the bronze gates lock, silver trumpets blow, and the Leviim sing Hallel — sometimes twice or three times — until every single family finishes!”',
            he: '״מחלקים את כל הקהל לשלוש כיתות גדולות! כשהעזרה מתמלאת נועלים את השערים, תוקעים בחצוצרות והלוויים שרים הלל שוב ושוב עד שכל חבורה מסיימת!״',
          },
          citation: { en: 'Pesachim 5:5–7', he: 'משנה פסחים ה׳, ה׳–ז׳' },
        },
      ];
    case 'payis_memuneh':
      return [
        {
          id: 'why_lottery',
          ask: { en: '“Why do we cast a Payis instead of running up the ramp?”', he: '״מדוע עורכים פיס ולא רצים אל הכבש?״' },
          reply: {
            en: '“In earlier days, Kohanim raced up the Kevesh in their eagerness for the mitzvah, and once two ran side by side and one fell and broke his leg! Since that day, Beis Din instituted four peaceful Payis lotteries every morning.”',
            he: '״בראשונה היו הכהנים רצים ועולים בכבש מרוב חיבת המצווה, ופעם אחת נדחף אחד ונשברה רגלו — מאז תיקנו בית דין לערוך ארבע פיסות בשלום מדי בוקר!״',
          },
          citation: { en: 'Yoma 2:1–2', he: 'משנה יומא ב׳, א׳–ב׳' },
        },
      ];
    case 'bikkurim_stand':
      return [
        {
          id: 'how_pack',
          ask: { en: '“How do farmers arrange the fruits inside the basket?”', he: '״כיצד מסדרים החקלאים את הפירות בתוך הטנא?״' },
          reply: {
            en: '“Barley goes on the bottom, then reed dividers, then wheat, olives, dates, pomegranates, and figs — with clusters of fresh grapes draped like a crown over the rim! Remember: only the Seven Species of Eretz Yisrael belong in a Bikkurim basket.”',
            he: '״שעורים למטה, עלי גמי מפרידים, מעליהם חיטים, זיתים, תמרים, רימונים ותאנים — ואשכולות ענבים מעטרים את השפה מלמעלה! זכור: מביאים רק משבעת המינים.״',
          },
          citation: { en: 'Bikkurim 1:3 · Tosefta Bikkurim 2:8', he: 'משנה ביכורים א׳, ג׳ · תוספתא ביכורים ב׳, ח׳' },
        },
      ];
    case 'gilded_ox_artisan':
      return [
        {
          id: 'why_stand',
          ask: { en: '“Why did all the craftsmen stop their work to greet us?”', he: '״מדוע הפסקתם את מלאכתכם כדי לעמוד מפנינו?״' },
          reply: {
            en: '“All year we stay at our workbenches, even when great sages pass by, so we never steal a moment from our employers. Yet when you arrive from afar with your first fruits, all Jerusalem rises to welcome you in peace — how beloved is a mitzvah in its hour!”',
            he: '״כל השנה אנו נשארים במלאכתנו אפילו לפני תלמידי חכמים — אבל כשאתם באים ממרחקים עם ביכוריכם, כל ירושלים קמה לברך אתכם לשלום: חביבה מצווה בשעתה!״',
          },
          citation: { en: 'Bikkurim 3:3 · Kiddushin 33a', he: 'משנה ביכורים ג׳, ג׳ · קידושין ל״ג ע״א' },
        },
      ];
    case 'yk_segan_goats':
      return [
        {
          id: 'why_identical',
          ask: { en: '“Tell me about these two goats beside the Kalpi.”', he: '״ספר לי על שני השעירים שלצד הקלפי.״' },
          reply: {
            en: '“They were chosen to be alike in appearance, height, and value, bought together as one pair. Look closely at the crimson wool ribbon — we tie it around the horns of the Azazel goat and around the throat of the goat for Hashem so they can never be confused.”',
            he: '״נבחרו להיות שווים במראה, בקומה ובדמים ונלקחו כאחד. הבט בלשון הזהורית — קושרים בראש השעיר המשתלח ובבית שחיטתו של שעיר לה׳ שלא יתערבו לעולם.״',
          },
          citation: { en: 'Yoma 4:2, 6:1', he: 'משנה יומא ד׳, ב׳; ו׳, א׳' },
        },
      ];
    case 'shiloach_spring':
      return [
        {
          id: 'why_shiloach',
          ask: { en: '“Why do we descend all the way to the Shiloach?”', he: '״מדוע יורדים עד מעיין השילוח בשביל שלשה לוגים?״' },
          reply: {
            en: '“The Shiloach is Jerusalem’s living spring! Drawing this golden flask in song and carrying it up to Sha’ar HaMayim brings such pure spiritual joy that the Sages said one who never saw Simchas Beis HaShoevah never saw true joy in his life!”',
            he: '״השילוח הוא המעיין החי של ירושלים! השאיבה בצלוחית הזהב והעלייה בשירה אל שער המים מעוררות שמחה כה עצומה שאמרו חכמים: מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו!״',
          },
          citation: { en: 'Sukkah 4:9, 5:1', he: 'משנה סוכה ד׳, ט׳; ה׳, א׳' },
        },
      ];
    default:
      return [
        {
          id: 'whats_happening',
          ask: { en: '“Tell me more about this moment.”', he: '״ספר לי עוד על הרגע הזה.״' },
          reply: {
            en: '“Look at the vessels and the people around you. Which part of the service takes place here?”',
            he: '״הבט בכלים ובאנשים סביבך. איזה חלק מן העבודה נעשה כאן?״',
          },
        },
      ];
  }
}


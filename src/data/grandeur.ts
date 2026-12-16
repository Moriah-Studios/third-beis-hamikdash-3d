/**
 * Curated "Awe & Scale" moments and Pilgrim's Ascent eye-level camera glides,
 * designed to convey the colossal human-scale grandeur of the Beis HaMikdash.
 *
 * Every coordinate is in amos (+X east, -Z north, +Y up, 1 amah = 0.48 m).
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import type { TimeOfDay } from '../engine/scene';
import type { GuideId } from '../ui/hud';

export type AweMomentId =
  | 'pilgrims_ascent'
  | 'southern_wall_scale'
  | 'ulam_doorway_awe'
  | 'sunrise_shushan'
  | 'yom_kippur_prostration'
  | 'simchas_torchlight';

export interface GlideWaypointAmos {
  /** Elapsed seconds from start of the glide. */
  readonly t: number;
  readonly pos: Vec3;
  readonly target: Vec3;
  readonly fov: number;
}

export interface AweMomentSpec {
  readonly id: AweMomentId;
  readonly en: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
  };
  readonly he: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
  };
  /** Optional era switch if the current era cannot display this moment meaningfully. */
  readonly preferredEra?: TempleEraId;
  /** Era switch only when current era is one of these (e.g. tent eras for stone walls). */
  readonly switchFromEras?: readonly TempleEraId[];
  readonly lighting: TimeOfDay;
  /** Static dramatic eye-level camera (for single-shot awe views). */
  readonly cameraByEra?: (era: TempleEraId) => { pos: Vec3; target: Vec3; fov: number };
  /** Animated multi-waypoint eye-level glide (Pilgrim's Ascent). */
  readonly glideByEra?: (era: TempleEraId) => readonly GlideWaypointAmos[];
  /** Optional guided Avodah / Festival sequence to launch at a specific stage. */
  readonly sequence?: { readonly id: GuideId; readonly stage: number };
}

/** Human eye height in amos (1.65 m / 0.48 = 3.44 amos). */
export const PILGRIM_EYE = 3.44;

const pilgrimsAscentWaypoints = (era: TempleEraId): readonly GlideWaypointAmos[] => {
  if (era === 'bayis_sheni') {
    // 18-second pilgrim's ascent: foot of Herod's Southern Steps → rising past the towering 45 m retaining wall
    // → emerging from the Huldah Tunnel onto Har HaBayis → stepping across the 500×500 sacred boundary
    // → stopping at human eye level looking straight up the 100-amah (48 m) marble-and-gold Heichal!
    return [
      { t: 0, pos: [-99, -81.5 + PILGRIM_EYE, 558], target: [-99, -15, 505], fov: 62 },
      { t: 4.5, pos: [-99, -71 + PILGRIM_EYE, 518], target: [-99, -38, 495], fov: 60 },
      { t: 8.5, pos: [-99, PILGRIM_EYE, 412], target: [-60, 42, 0], fov: 58 },
      { t: 13.5, pos: [65, 6 + PILGRIM_EYE, 18], target: [-52, 54, 0], fov: 58 },
      { t: 18, pos: [-32, 16 + PILGRIM_EYE, 5], target: [-51, 66, 0], fov: 62 },
    ];
  }
  if (era === 'bayis_rishon') {
    return [
      { t: 0, pos: [380, -76 + PILGRIM_EYE, -37], target: [250, -10, -20], fov: 60 },
      { t: 5, pos: [264, -3.5 + PILGRIM_EYE, 0], target: [85, 16, 0], fov: 58 },
      { t: 11, pos: [110, PILGRIM_EYE, 8], target: [-55, 22, 0], fov: 56 },
      { t: 16, pos: [-34, PILGRIM_EYE, 8], target: [-68, 22, 0], fov: 58 },
    ];
  }
  if (era === 'bayis_sheni_ezra') {
    return [
      { t: 0, pos: [375, -76 + PILGRIM_EYE, -37], target: [250, -8, -18], fov: 60 },
      { t: 5, pos: [238, PILGRIM_EYE, 0], target: [160, 14, 0], fov: 58 },
      { t: 11, pos: [85, 6 + PILGRIM_EYE, 4], target: [-51, 38, 0], fov: 56 },
      { t: 16, pos: [-32, 16 + PILGRIM_EYE, 5], target: [-51, 48, 0], fov: 60 },
    ];
  }
  // Bayis Shlishi: climb the South Pilgrim Staircase → across the 240 m plateau → through the East Gate → Bein HaUlam VeLaMizbeach gaze up 100 amos!
  return [
    { t: 0, pos: [0, -72.5 + PILGRIM_EYE, 442], target: [0, -6, 250], fov: 62 },
    { t: 5, pos: [0, -3.5 + PILGRIM_EYE, 290], target: [-25, 42, 0], fov: 58 },
    { t: 10.5, pos: [220, PILGRIM_EYE, 0], target: [-50, 48, 0], fov: 56 },
    { t: 14.5, pos: [90, PILGRIM_EYE, 4], target: [-50, 56, 0], fov: 58 },
    { t: 18, pos: [-23, 4 + PILGRIM_EYE, 5], target: [-50, 58, 0], fov: 64 },
  ];
};

export const AWE_MOMENTS: readonly AweMomentSpec[] = [
  {
    id: 'pilgrims_ascent',
    en: {
      title: 'Pilgrim’s Ascent',
      subtitle: '18s eye-level climb from the valley floor up into the shadow of the 100-amah Heichal',
      badge: '1.65 m Eye Level',
    },
    he: {
      title: 'עליית עולה הרגל',
      subtitle: 'עלייה בגובה העין מן הגיא אל תוך הר הבית ומבט מעלה אל ההיכל שגובהו מאה אמה',
      badge: 'בגובה העין',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_afternoon',
    glideByEra: pilgrimsAscentWaypoints,
  },
  {
    id: 'southern_wall_scale',
    en: {
      title: 'Foot of the 15-Story Southern Wall',
      subtitle: 'Stand at human height beneath Herod’s 45 m retaining wall, Chuldah Gates and Royal Stoa',
      badge: '45 m Sheer Stone',
    },
    he: {
      title: 'למרגלות הכותל הדרומי',
      subtitle: 'מבט בגובה אדם למרגלות קיר התמך בן ארבעים וחמישה המטרים, שערי חולדה והסטיו המלכותי',
      badge: 'גובה 45 מ׳',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_shlishi'],
    lighting: 'tamid_afternoon',
    cameraByEra: () => ({
      pos: [-182, -78 + PILGRIM_EYE, 616],
      target: [-76, 12, 495],
      fov: 62,
    }),
  },
  {
    id: 'ulam_doorway_awe',
    en: {
      title: 'Before the 40-Amah Ulam Doorway',
      subtitle: 'Human eye level on the Azarah pavement looking straight up the 48 m marble-and-gold facade',
      badge: '100 Amos High',
    },
    he: {
      title: 'לפני פתח האולם',
      subtitle: 'בגובה העין מרצפת העזרה כלפי חזית השיש והזהב המתנשאת לגובה מאה אמה',
      badge: 'גובה 100 אמה',
    },
    preferredEra: 'bayis_shlishi',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_afternoon',
    cameraByEra: (era) => {
      if (era === 'bayis_sheni') {
        // Bein HaUlam VeLaMizbeach: clear of the altar, looking straight up the 12 steps & 100-amah marble facade
        return { pos: [-31, 16 + PILGRIM_EYE, 6], target: [-51, 68, 0], fov: 64 };
      }
      if (era === 'bayis_sheni_ezra') {
        return { pos: [-31, 16 + PILGRIM_EYE, 6], target: [-51, 50, 0], fov: 62 };
      }
      if (era === 'bayis_rishon') {
        return { pos: [-34, PILGRIM_EYE, 8], target: [-68, 22, 0], fov: 60 };
      }
      // Bayis Shlishi: standing in Bein HaUlam VeLaMizbeach past the Mizbeach (x < -16), gazing straight up the 100-amah Ulam!
      return { pos: [-22, 4 + PILGRIM_EYE, 5], target: [-50, 56, 0], fov: 66 };
    },
  },
  {
    id: 'sunrise_shushan',
    en: {
      title: 'Dawn Through the Eastern Gates',
      subtitle: 'Morning sun slicing from Har HaZeisim straight through the eastern gates into the Heichal',
      badge: 'Sunrise Axis',
    },
    he: {
      title: 'שחר מבעד לשערי המזרח',
      subtitle: 'קרני שחרית מהר הזיתים החודרות בקו ישר מבעד לשערי המזרח אל פתח ההיכל',
      badge: 'ציר הזריחה',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_morning',
    cameraByEra: (era) => {
      if (era === 'bayis_sheni') {
        return { pos: [288, 16, 6], target: [-54, 42, 0], fov: 50 };
      }
      if (era === 'bayis_rishon') {
        return { pos: [118, 10, 5], target: [-68, 18, 0], fov: 52 };
      }
      return { pos: [228, 14, 5], target: [-52, 44, 0], fov: 50 };
    },
  },
  {
    id: 'yom_kippur_prostration',
    en: {
      title: 'Yom Kippur · Thousands Prostrating',
      subtitle: 'The entire congregation falls upon their faces at the Name of Hashem in the Azarah',
      badge: 'Yom Kippur',
    },
    he: {
      title: 'יום הכיפורים · כורעים ומשתחווים',
      subtitle: 'המוני העם והכהנים כורעים ומשתחווים בעזרה בשמיעת השם המפורש',
      badge: 'יום הכיפורים',
    },
    lighting: 'midday',
    sequence: { id: 'yom_kippur', stage: 2 },
  },
  {
    id: 'simchas_torchlight',
    en: {
      title: 'Simchas Beis HaSho’evah by Torchlight',
      subtitle: 'Four 50-amah golden lampstands illuminating every courtyard in Jerusalem at night',
      badge: 'Night Splendor',
    },
    he: {
      title: 'שמחת בית השואבה לאור המנורות',
      subtitle: 'ארבע מנורות זהב בגובה חמישים אמה המאירות כל חצר וחצר בירושלים בלילה',
      badge: 'אור הלילה',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'twilight',
    sequence: { id: 'sukkos', stage: 1 },
  },
];

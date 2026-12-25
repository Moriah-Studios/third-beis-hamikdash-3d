import {
  AMAH, AZARAH, BINYAN_ACHORAI, HAR_HABAYIS, HEICHAL, KEVESH, KODESH_HAKODASHIM,
  LEVELS, MIZBEACH_HAOLAH, SANCTUARY, ULAM,
} from './dimensions'
import { ERA_LAYOUT, type TempleEraId } from './eras'
import { CHAMBERS, chamberMirrored, chamberStands, type Chamber, type ChamberRoom } from './chamberCatalog'
import { DEFAULT_SHITTAH, type ShittahOptions } from './shittahDefaults'

export type KedushahAccess = 'permitted' | 'conditional' | 'restricted'
export const KEDUSHAH_ROLES = {
  all: { en: 'Overview', he: 'כל הדרגות' },
  nochri: { en: 'Nochri / Ben Noach', he: 'נכרי / בן נח' },
  yisrael: { en: 'Yisrael Tahor', he: 'ישראל טהור' },
  tamei_meis: { en: 'Tamei Meis', he: 'טמא מת' },
  tevul_yom: { en: 'Tevul Yom', he: 'טבול יום' },
  mechusar_kippurim: { en: 'Mechusar Kippurim', he: 'מחוסר כיפורים' },
  levi: { en: 'Levi on duty', he: 'לוי בתפקידו' },
  kohen_baal_mum: { en: 'Kohen Ba’al Mum', he: 'כהן בעל מום' },
  kohen: { en: 'Kohen Tahor', he: 'כהן טהור' },
  kohen_gadol_yk: { en: 'Kohen Gadol on Yom Kippur', he: 'כהן גדול ביום הכיפורים' },
} as const
export type KedushahRoleId = keyof typeof KEDUSHAH_ROLES

// Rambam, Hilchos Beis HaBechirah 7:11–23 (with full Levels 1–10 catalogued in
// TEN_KEDUSHAH_LEVELS below, including Eretz Yisrael 7:12, Walled Cities 7:13,
// and the ten special laws of Jerusalem 7:14).
const rules = {
  0: { en: 'Approach the Mount to explore its entry rules.', he: 'התקרבו להר הבית כדי ללמוד את דיני הכניסה.' },
  2: { en: 'The tribes camp beyond the Levi’im.', he: 'השבטים חונים מסביב למחנה הלויים.' },
  3: {
    en: 'Enter for a mitzvah in reverence for the One who commanded it. No staff, shoes, money belt, coins tied in clothing, dusty feet, spitting or shortcuts (kapandarya). A tamei meis may enter. A zav, zavah, niddah or yoledes may not (Beis HaBechirah 7:1–2, 15).',
    he: 'נכנסים לדבר מצווה ביראת מי שציווה על מורא המקדש. אין נכנסים במקל, במנעלים, באפונדה, במעות צרורות בבגד או באבק שעל הרגליים. אין יורקים ואין עושים את ההר קפנדריא. טמא מת רשאי להיכנס, אך זב, זבה, נידה ויולדת אסורים בכניסה (בית הבחירה ז, א–ב, טו).',
  },
  4: {
    en: 'Non-Jews, a tamei meis and a boel niddah may not enter the Cheil (Beis HaBechirah 7:16).',
    he: 'גויים, טמא מת ובועל נידה אינם נכנסים לחיל (בית הבחירה ז, טז).',
  },
  5: {
    en: 'By rabbinic law a tevul yom waits until sunset. Impure entry here carries no liability for a Chatas (Beis HaBechirah 7:17).',
    he: 'מדברי חכמים טבול יום ממתין עד הערב שמש. טמא שנכנס לכאן אינו חייב חטאת (בית הבחירה ז, יז).',
  },
  6: {
    en: 'A mechusar kippurim must first bring the purification offerings. Liability for a Chatas for inadvertent impure entry begins here (Beis HaBechirah 7:18).',
    he: 'מחוסר כיפורים אינו נכנס עד שיביא את קרבנותיו. מכאן ואילך הנכנס בטומאה בשוגג חייב חטאת (בית הבחירה ז, יח).',
  },
  7: { en: 'A Yisrael enters when needed for an offering, such as semichah, shechitah or tenufah.', he: 'ישראל נכנס לצורך קרבנו, כגון לסמיכה, לשחיטה או לתנופה.' },
  8: { en: 'Kohanim with a blemish, overgrown hair or torn garments may not enter.', he: 'כהנים בעלי מום, פרועי ראש או קרועי בגדים אינם נכנסים.' },
  9: { en: 'Kohanim enter for the avodah after sanctifying their hands and feet.', he: 'כהנים נכנסים לעבודה לאחר קידוש ידיים ורגליים.' },
  10: { en: 'Only the Kohen Gadol may enter, for four entries on Yom Kippur alone, to offer incense, sprinkle the bull’s blood, sprinkle the goat’s blood and retrieve the spoon and firepan.', he: 'רק הכהן הגדול נכנס ביום הכיפורים בארבע הכניסות שנקבעו לעבודה — להקטרת הקטורת, להזאת דם הפר, להזאת דם השעיר ולהוצאת הכף והמחתה.' },
} as const

type Level = keyof typeof rules
interface Text { en: string; he: string }
export interface KedushahZone extends Text {
  id: string
  level: Level
  rule: Text
  sourceId: string
  camp?: boolean
}

function zone(id: string, level: Level, en: string, he: string, sourceId = id, rule: Text = rules[level]): KedushahZone {
  return { id, level, en, he, sourceId, rule }
}

export const OUTSIDE = zone('outside', 0, 'Outside Jerusalem', 'מחוץ לירושלים', 'har_habayis')
const mount = zone('har_habayis', 3, 'Har HaBayis', 'הר הבית')
const cheil = zone('cheil', 4, 'Cheil', 'החיל', 'sheni_soreg_chel')
const nashim = zone('ezras_nashim', 5, 'Ezras Nashim', 'עזרת נשים', 'sheni_ezras_nashim')
const yisrael = zone('ezras_yisrael', 6, 'Ezras Yisrael', 'עזרת ישראל', 'duchan')
const kohanim = zone('ezras_kohanim', 7, 'Ezras Kohanim', 'עזרת כהנים', 'azarah')
const between = zone('bein_haulam_lamizbeach', 8, 'Bein HaUlam LaMizbeach', 'בין האולם ולמזבח', 'ulam_steps')
const porch = zone('ulam', 8, 'Ulam', 'האולם')
const hall = zone('heichal', 9, 'Heichal', 'היכל')
const devir = zone('kodesh_hakodashim', 10, 'Kodesh HaKodashim', 'קודש הקדשים')

const eastWall = zone('azarah_east_wall', 6, 'Eastern wall of the Azarah', 'כותל העזרה המזרחי', 'sheni_nikanor_fifteen_steps', {
  en: 'Windows and wall thickness count as inside the Azarah for eating Kodshei Kodashim and for impurity (Beis HaBechirah 6:9).',
  he: 'החלונות ועובי החומה כלפנים לאכילת קדשי קדשים ולטומאה (בית הבחירה ו, ט).',
})
const nikanor = zone('ezras_nashim', 5, 'Sha’ar Nikanor · threshold', 'סף שער ניקנור', 'sheni_nikanor_fifteen_steps', {
  en: 'The passage remains outside Azarah sanctity so a metzora can stand here for purification (Beis HaBechirah 7:11, 18 · Pesachim 85b).',
  he: 'מעבר השער לא נתקדש בקדושת העזרה כדי שהמצורע יוכל לעמוד כאן לטהרתו (בית הבחירה ז, יא, יח · פסחים פה ע״ב).',
})
const leviteVaults = zone('sheni_levite_vaults', 5, 'Levi’im’s instrument chambers', 'לשכות כלי השיר', 'sheni_levite_vaults', {
  en: 'Built in Kodesh but opening to Ezras Nashim, these chambers are Chol. Their level roofs are Kodesh. In a chamber built in Chol opening to Kodesh, one may eat Kodshei Kodashim but may not slaughter Kodashim Kalim. Impure entry remains forbidden even though it carries no liability. Its roof is Chol. Passages follow their openings (Middos 2:6 · Beis HaBechirah 6:6–9).',
  he: 'הלשכות בנויות בקודש ופתוחות לעזרת נשים, לכן תוכן חול. גגותיהן שווים לקרקע העזרה והם קודש. בלשכה הבנויה בחול ופתוחה לקודש אוכלים קדשי קדשים אך אין שוחטים קדשים קלים. הנכנס בטומאה פטור אף שהכניסה אסורה. גגה חול. דין המחילות לפי פתחיהן (מדות ב, ו · בית הבחירה ו, ו–ט).',
})
const roofRule = {
  en: 'A roof above the level of the Azarah is Chol. No eating Kodshei Kodashim or slaughtering Kodashim Kalim here (Beis HaBechirah 6:7).',
  he: 'גג הגבוה מקרקע העזרה הוא חול. אין אוכלים בו קדשי קדשים ואין שוחטים בו קדשים קלים (בית הבחירה ו, ז).',
}
const parvahRoof = zone('parvah_roof', 5, 'Lishkas HaParvah · rooftop mikveh', 'מקווה שעל גג לשכת הפרווה', 'sheni_beis_hatevilah', {
  en: 'The model applies the non-level roof rule (Chol) to this raised roof (Beis HaBechirah 6:7). Yoma 3:3 places the four later immersions at HaParvah in Kodesh.',
  he: 'בדגם הגג מוגבה וחל עליו דין גג שאינו שווה לקרקע העזרה, שהוא חול (בית הבחירה ו, ז). במשנה ארבע הטבילות האחרונות בבית הפרווה היו בקודש (יומא ג, ג).',
})
const waterGateRoof = zone('water_gate_roof', 5, 'Above Sha’ar HaMayim', 'על גבי שער המים', 'sheni_beis_hatevilah', roofRule)
const upperRooms = zone('azarah_upper_rooms', 5, 'Upper room over a gate of the Azarah', 'עלייה שעל שער העזרה', 'avodah_guards', {
  en: 'The young Kohanim keep watch in Beis Avtinas and Beis HaNitzotz (Tamid 1:1). The upper stories were not sanctified, so this room is Chol. No eating Kodshei Kodashim or slaughtering Kodashim Kalim here (Pesachim 85b · Beis HaBechirah 6:7).',
  he: 'הרובים שומרים בבית אבטינס ובבית הניצוץ (תמיד א, א). העליות לא נתקדשו, ולכן החדר חול. אין אוכלים בו קדשי קדשים ואין שוחטים בו קדשים קלים (פסחים פה ע״ב · בית הבחירה ו, ז).',
})
const parhedrin = zone('lishkas_parhedrin', 5, 'Lishkas Parhedrin', 'לשכת פרהדרין', 'sheni_azarah_six_chambers', {
  en: 'The Kohen Gadol lives here for seven days before Yom Kippur (Yoma 1:1). By Tosafos the chamber was built in Kodesh and open to Chol, so its inside is Chol. Otherwise he could not sit or sleep in it (Tosafos, Yoma 8b).',
  he: 'כאן מתגורר הכהן הגדול שבעת ימים קודם יום הכיפורים (יומא א, א). לדעת התוספות הלשכה בנויה בקודש ופתוחה לחול, ולכן תוכה חול. אילולא כן לא היה יכול לשבת או לישון בה (תוספות יומא ח ע״ב).',
})
const lishkosHakodesh = zone('lishkos_hakodesh', 7, 'Lishkos HaKodesh', 'לשכות הקודש', 'lishkos_hakodesh', {
  en: 'Holy chambers. Here the Kohanim eat the Kodshei Kodashim, and here they leave the garments of their service before they go out to the people (Yechezkel 42:13–14).',
  he: 'לשכות הקודש. כאן אוכלים הכהנים את קדשי הקדשים, וכאן הם מניחים את בגדי השירות קודם שייצאו אל העם (יחזקאל מב, יג–יד).',
})
const aliyah = zone('aliyah_above_devir', 10, 'Aliyah above the Devir', 'העלייה שמעל הדביר', 'sheni_lion_sanctuary', {
  en: 'Inspectors enter above the Devir once in seven years to check for needed repairs. Where possible, workmen descend in crates through openings in the floor (Beis HaBechirah 7:23 · Middos 4:5).',
  he: 'נכנסים לעלייה שמעל הדביר פעם אחת בשבע שנים לבדוק מה טעון תיקון. ככל האפשר משלשלים את האומנים בתיבות דרך הלולין שברצפה (בית הבחירה ז, כג · מדות ד, ה).',
})

const lastLevel: Record<KedushahRoleId, Level> = {
  all: 10, nochri: 3, yisrael: 7, levi: 7, tamei_meis: 3, tevul_yom: 4, mechusar_kippurim: 5,
  kohen_baal_mum: 7, kohen: 9, kohen_gadol_yk: 10,
}

export function kedushahAccess({ level, id }: KedushahZone, role: KedushahRoleId): KedushahAccess {
  if (id === aliyah.id && role !== 'all') return 'restricted'
  if (level > lastLevel[role]) return 'restricted'
  if (level === 7 && (role === 'yisrael' || role === 'levi')) return 'conditional'
  if (level === 9 && (role === 'kohen' || role === 'kohen_gadol_yk')) return 'conditional'
  if (level === 10 && role === 'kohen_gadol_yk') return 'conditional'
  return 'permitted'
}

export function kedushahRule(zone: KedushahZone, role: KedushahRoleId): Text {
  const entry = entryRule(zone, role)
  if (zone.id !== yisrael.id && zone.id !== kohanim.id && zone.id !== between.id && zone.id !== 'bein_haulam') return entry
  return {
    en: `${entry.en} No sitting in the Azarah except kings of the House of David (Yoma 25a; Rambam, Beis HaBechirah 7:6).`,
    he: `${entry.he} אין ישיבה בעזרה אלא למלכי בית דוד בלבד (יומא כ״ה ע״א; רמב״ם בית הבחירה ז׳, ו׳).`,
  }
}

/** Explain the first applicable restriction even when the viewer has moved far beyond it. */
function entryRule(zone: KedushahZone, role: KedushahRoleId): Text {
  if (zone.id === aliyah.id) return zone.rule
  if (role === 'levi' && zone.level >= 7) return zone.camp ? {
    en: 'A Levi serves at his assigned post. His duties do not permit entry into the Kodesh.',
    he: 'הלוי עובד במקום שנקבע לו. תפקידו אינו מתיר לו להיכנס לקודש.',
  } : {
    en: 'A Levi serves at his assigned gate or on the Duchan for song. He may enter Ezras Kohanim only when needed for his duties or an offering, and may go no farther.',
    he: 'הלוי משרת בשער שנקבע לו או על הדוכן לשירה. הוא נכנס לעזרת כהנים רק לצורך תפקידו או קרבנו ואינו נכנס לפנים ממנה.',
  }
  if (kedushahAccess(zone, role) !== 'restricted') return zone.rule
  if (role === 'nochri') return zone.camp ? {
    en: 'Entry to the Mishkan courtyard is not permitted here (Keilim 1:8; Beis HaBechirah 7:16).',
    he: 'אין כניסה לכאן לחצר המשכן (כלים א, ח; בית הבחירה ז, טז).',
  } : {
    en: 'A non-Jew (Ben Noach) may enter Har HaBayis up to the Soreg, but may not enter the Cheil or the inner courts (Keilim 1:8; Middos 2:3; Beis HaBechirah 7:16).',
    he: 'נכרי (בן נח) רשאי להיכנס להר הבית עד הסורג, אך אסור לו להיכנס לחיל ולעזרות הפנימיות (כלים א, ח; מדות ב, ג; בית הבחירה ז, טז).',
  }
  if (zone.camp) {
    if (lastLevel[role] < 6) return role === 'mechusar_kippurim' ? rules[6] : {
      en: 'Entry to the courtyard requires completed purification.', he: 'הכניסה לחצר המשכן דורשת טהרה שלמה.',
    }
    if (role === 'yisrael' || role === 'kohen_baal_mum') return rules[9]
  }
  if (role === 'tamei_meis') return { en: 'A tamei meis may enter the Mount but must stay outside the Cheil and the inner courts.', he: 'טמא מת מותר בהר הבית ואסור בחיל ובעזרות הפנימיות.' }
  if (role === 'tevul_yom') return rules[5]
  if (role === 'mechusar_kippurim') return rules[6]
  if (role === 'yisrael') return { en: 'A Yisrael may approach the altar for an offering, but may go no farther.', he: 'ישראל רשאי לגשת למזבח לצורך קרבנו ואינו נכנס לפנים ממנו.' }
  if (role === 'kohen_baal_mum') return rules[8]
  return rules[10]
}

/** Plan coordinates and finished paving heights in amos. The last matching
 * rectangle takes precedence. Adjacent sections may share a single zone. */
export interface KedushahArea {
  zone: KedushahZone
  x0: number
  x1: number
  z0: number
  z1: number
  floor: number
  inset: number
  slope?: number
}

function rect(zone: KedushahZone, x0: number, x1: number, half: number, floor: number, inset = 0): KedushahArea {
  return { zone, x0, x1, z0: -half, z1: half, floor, inset }
}

function camps(era: 'mishkan' | 'shiloh' | 'givon'): KedushahArea[] {
  const { courtyard: c, tent: t, parochesX } = ERA_LAYOUT[era]
  const shiloh = era === 'shiloh'
  const source = era === 'givon' ? 'givon_bamah_gedolah' : shiloh ? 'shiloh_kodashim_kalim' : 'mishkan_courtyard_pillars'
  const people = zone('machaneh_yisrael', 2, 'Machaneh Yisrael', 'מחנה ישראל', source,
    shiloh ? { en: 'The surroundings of Shiloh correspond to the outer camp in this study.', he: 'סביבות שילה מוצגות כאן כנגד המחנה החיצון.' } : rules[2])
  const levi = zone('machaneh_leviyah', 3, 'Machaneh Leviyah', 'מחנה לויה', source, {
    en: 'This approximate camp boundary includes the approach to the court. A tamei meis may enter.',
    he: 'גבול המחנה המשוער כולל את הגישה לחצר. טמא מת רשאי להיכנס.',
  })
  const court = zone('chatzer', 7, 'Chatzer HaMishkan', 'חצר המשכן', source, {
    en: 'Machaneh Shechinah begins here. A Yisrael approaches in purity for an offering.',
    he: 'כאן מתחיל מחנה שכינה. ישראל ניגש בטהרה לצורך קרבנו.',
  })
  const tent = zone('ohel_moed', 9, 'Ohel Mo’ed · Kodesh', 'אוהל מועד · הקודש',
    shiloh ? 'shiloh_stone_walls_curtains' : 'mishkan_kerashim_coverings')
  const floor = shiloh ? 0.06 : 0.04
  // Only the enclosure and tent have measured limits. Use the envelope of
  // campOfLevi's tent fields, or the cleared ground around Shiloh (hillsOfEfrayim).
  const clearing = era === 'givon' ? rect(levi, -148, -29, 34, 0.04) : shiloh ? rect(levi, (-42.7 - 38) / AMAH, (-42.7 + 38) / AMAH, 26 / AMAH, 0.04)
    : { ...rect(levi, -278, 76, 172, 0.04), z0: -166 }
  const areas = [
    rect(people, -Infinity, Infinity, Infinity, 0.04), clearing,
    rect(court, c.x0, c.x1, c.z1, shiloh ? 0.05 : 0.04),
    rect(tent, parochesX, t.x1, t.halfWidth, floor),
    ...(shiloh ? [rect(tent, t.x1, t.x1 + 2, 2.7, floor)] : []),
    rect({ ...devir, sourceId: era === 'givon' ? 'givon_empty_devir' : 'aron_habris' }, t.x0, parochesX, t.halfWidth, floor),
  ]
  for (const area of areas) area.zone.camp = true
  return areas
}

export function kedushahAreas(era: TempleEraId, shittah: ShittahOptions): KedushahArea[] {
  if (era === 'mishkan' || era === 'shiloh' || era === 'givon') return camps(era)
  const third = era === 'bayis_shlishi'
  const first = era === 'bayis_rishon'
  const ezra = era === 'bayis_sheni_ezra'
  const half = HAR_HABAYIS.half * (third && shittah.harHaBayisScale === 'kanim_500' ? 6 : 1)
  // Follow the inlaid gold line in Herod's court, and the inside face
  // of the perimeter walls in the other 500-amah plans.
  const mountFloor = first ? 0.02 : ezra ? 0.04 : third ? 0 : 0.165
  const mountInset = third && half === HAR_HABAYIS.half ? HAR_HABAYIS.wallThickness : first ? 6.5 : ezra ? 4 : 0
  const areas = [rect(mount, -half, half, half, mountFloor, mountInset)]
  const altarHalf = MIZBEACH_HAOLAH.widths[0] / 2
  const inner = KODESH_HAKODASHIM.interior
  const floor = third ? LEVELS.sanctuary : first ? 0.08 : ERA_LAYOUT.bayis_sheni.levels.ulam + 0.08
  if (third) {
    const included = shittah.ezrasNashim === 'included'
    // shittahVisuals.fenceRuns: the western building interrupts the rear fence.
    if (shittah.outerCourt === 'soreg_chel') {
      areas.push(rect(cheil, -202, included ? 197 : 121, 121, 0.25, 0.4))
      if (shittah.westernBuilding === 'binyan') areas.push(rect(mount, -202, BINYAN_ACHORAI.bounds.x[1], 51.5, 0))
    }
    if (included) areas.push(rect(nashim, 100, 186, 67.5, 0.07, 2.5))
    const { x, z } = AZARAH.floor
    const split = x[1] - 11
    areas.push(rect(yisrael, split, x[1], z[1], LEVELS.inner),
      rect(kohanim, x[0], split, z[1], LEVELS.inner),
      rect(kohanim, SANCTUARY.bounds.x[0], x[0], z[1], floor))
    if (shittah.keveshDirection === 'east') {
      // East ramp passes through the otherwise public strip (shittahVisuals.eastRamp).
      const ramp = rect(kohanim, KEVESH.head[2], KEVESH.foot[2], 11.6 / 2, KEVESH.head[1])
      ramp.slope = (KEVESH.foot[1] - KEVESH.head[1]) / KEVESH.length
      areas.push(ramp)
    }
    // Yechezkel's centred altar leaves 34 amos here, unlike Middos' 22.
    areas.push(rect(between, ULAM.facade.x[1], -altarHalf, z[1], LEVELS.inner),
      rect(porch, HEICHAL.interior.x[1], ULAM.facade.x[1], ULAM.interior.z[1], floor))
  } else if (first) {
    const { innerCourt: c, outerCourt: outer, altar, house } = ERA_LAYOUT.bayis_rishon
    // The Great Court has no separately modelled Soreg or Ezras Nashim.
    const great = zone('great_court', 3, 'Great Court', 'החצר הגדולה', 'outer_wall')
    areas.push(rect(great, outer.x0, outer.x1, outer.z1, 0.03),
      rect(yisrael, c.x1 - 11, c.x1, c.z1, 0.06),
      rect(kohanim, c.x0, c.x1 - 11, c.z1, 0.06),
      rect(between, house.x1 + 10, altar[0] - 14, house.halfWidth, 0.06),
      rect(porch, -74, house.x1 + 10, 10, 0.06))
  } else {
    const { levels: lv, nashim: n, azarah: a, heichalEast, altar } = ERA_LAYOUT[era]
    const s = ERA_LAYOUT.bayis_sheni.soreg
    // buildEzra's wood lattice is 9 amos beyond the 3-amah wall (14 east).
    areas.push(ezra ? rect(cheil, a.x0 - 12, n.x1 + 17, a.halfWidth + 12, 0.05)
      : rect(cheil, s.x0, s.x1, s.halfWidth, 0.05),
      // Wall thickness counts inward, except for the passage including its west edge (Pesachim 85b).
      rect(eastWall, a.x1, n.x0, a.halfWidth, lv.yisrael + 0.04),
      rect(nashim, n.x0, n.x1, n.halfWidth, lv.nashim + 0.04),
      rect({ ...yisrael, sourceId: 'sheni_nikanor_fifteen_steps' }, a.x1 - 11, a.x1, a.halfWidth, lv.yisrael + 0.04),
      rect(nikanor, a.x1, n.x0, 5, lv.yisrael + (ezra ? 0.04 : 0.02)),
      rect(kohanim, a.x0, 10, a.halfWidth, lv.kohanim + 0.04))
    for (let i = 0; i < 4; i++) areas.push(rect(kohanim, 10 + i, 11 + i, a.halfWidth, lv.kohanim - i * 0.5))
    areas.push(rect(between, heichalEast, altar[0] - altarHalf, ezra ? ERA_LAYOUT.bayis_sheni_ezra.house.halfWidth : 50, lv.kohanim + 0.04),
      rect(porch, -73, -56, ezra ? 22 : 45, lv.ulam + 0.05),
      rect(porch, -56, heichalEast, ezra ? 7 : 10, lv.ulam + (ezra ? 0.03 : 0.02)))
  }
  const hallEast = third ? HEICHAL.interior.x[1] : first ? -74 : -73
  const sanctuary = first ? 'rishon_sanctuary_yatzia' : ezra ? 'ezra_sixty_sanctuary' : third ? 'heichal' : 'sheni_lion_sanctuary'
  areas.push(rect({ ...hall, sourceId: sanctuary }, inner.x[1], hallEast, HEICHAL.interior.z[1], floor),
    rect({ ...devir, sourceId: era === 'bayis_sheni' ? 'sheni_empty_devir' : first ? sanctuary : devir.sourceId },
      ...inner.x, inner.z[1], floor))
  return areas
}

export function areaAt(areas: readonly KedushahArea[], x: number, z: number): KedushahArea | undefined {
  for (let i = areas.length - 1; i >= 0; i--) {
    const a = areas[i]
    if (x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1) return a
  }
}

/** The zones that belong to a chamber and not to the ground it stands on. */
const CHAMBER_ZONES = new Map([leviteVaults, parvahRoof, waterGateRoof, upperRooms, parhedrin, lishkosHakodesh, aliyah].map((z) => [z.id, z]))
interface OwnRoom { row: Chamber; room: ChamberRoom; zone: KedushahZone }
const ownRooms: Partial<Record<TempleEraId, OwnRoom[]>> = {}
for (const row of CHAMBERS) for (const room of row.rooms) {
  const own = CHAMBER_ZONES.get(room.zone ?? row.kedushahZone)
  if (!own) continue
  // The roof over the gate is Chol in the days of Ezra as well.
  for (const era of own === waterGateRoof ? [row.era, 'bayis_sheni_ezra'] as const : [row.era]) (ownRooms[era] ??= []).push({ row, room, zone: own })
}

/** The zone of the chamber that holds this point, or undefined outside the chambers that have a zone of their own. */
function chamberZoneAt(era: TempleEraId, x: number, y: number, z: number, options: ShittahOptions): KedushahZone | undefined {
  return ownRooms[era]?.find(({ row, room }) => {
    const { box, zoneY = box.y } = room
    const side = chamberMirrored(row, options) ? -z : z
    return y >= zoneY[0] && y < zoneY[1] && x >= box.x[0] && x <= box.x[1] && side >= box.z[0] && side <= box.z[1] && chamberStands(row, options) && chamberStands(room, options)
  })?.zone
}

/**
 * Omitting height gives the paving plan. Height is measured from the Mount in amos. With a height, a chamber that has a status of
 * its own (chamberCatalog.ts) comes before the ground on which it stands.
 */
export function kedushahZoneAt(era: TempleEraId, xAmos: number, zAmos: number,
  options: ShittahOptions = DEFAULT_SHITTAH, yAmos?: number): KedushahZone {
  return (yAmos === undefined ? undefined : chamberZoneAt(era, xAmos, yAmos, zAmos, options))
    ?? zoneAt(kedushahAreas(era, options), xAmos, zAmos)
}

/** Pass a fifth argument for the selected role. Overview imposes no role filter. */
export function resolveKedushahZone(xAmos: number, zAmos: number, era: TempleEraId,
  shittah: ShittahOptions = DEFAULT_SHITTAH, role: KedushahRoleId = 'all', yAmos?: number) {
  const zone = kedushahZoneAt(era, xAmos, zAmos, shittah, yAmos)
  return { zone, access: kedushahAccess(zone, role) }
}

// The city builder draws disconnected wall runs in metres. Join their endpoints
// for orientation only. This is not a surveyed boundary of consecrated land.
const cityOutline = [
  [-210, 520], [-490, 440], [-680, 140], [-620, -210], [-340, -430], [115, -490],
  [134, 245], [138, 305], [96, 380], [58, 440], [39, 476], [33, 552], [33, 692.7], [-88, 725],
]
/** Complete Ten Levels of Kedushah (Mishnah Keilim 1:6–9 · Rambam Beis HaBechirah 7:12–23),
 * including Level 1 (Eretz Yisrael) and Level 2 (Walled Cities), which lie beyond the measured courts. */
export interface KedushahLevelEntry {
  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
  readonly id: string
  readonly en: string
  readonly he: string
  readonly sourceRef: string
  readonly sourceId: string
  readonly rule: Text
}

export const TEN_KEDUSHAH_LEVELS: readonly KedushahLevelEntry[] = [
  {
    level: 1, id: 'eretz_yisrael', en: 'Eretz Yisrael', he: 'ארץ ישראל',
    sourceRef: 'Beis HaBechirah 7:12', sourceId: 'kedushah_rishonah_eternal',
    rule: {
      en: 'Holier than all other lands: the Omer, the Shtei HaLechem (Two Loaves), and Bikkurim (First Fruits) are brought solely from Eretz Yisrael (Keilim 1:6; Rash mi’Shantz & Bartenura on Keilim 1:6; Beis HaBechirah 7:12; Aruch HaShulchan Ha’Asid, Siman 12–14).',
      he: 'מקודשת מכל הארצות: ממנה מביאים את העומר, את שתי הלחם ואת הביכורים (כלים א, ו; ר״ש משאנץ ורע״ב על כלים א, ו; בית הבחירה ז, יב; ערוך השולחן העתיד, סימן י״ב–י״ד).',
    },
  },
  {
    level: 2, id: 'walled_cities', en: 'Walled Cities of Eretz Yisrael', he: 'עיירות המוקפות חומה',
    sourceRef: 'Beis HaBechirah 7:13', sourceId: 'ten_laws_jerusalem',
    rule: {
      en: 'Holier than the rest of the land: a Metzora is sent outside their walls, and once a corpse has been carried out it may not be returned (nor a corpse brought inside unless it dies within; Keilim 1:7; Bartenura on Keilim 1:7; Beis HaBechirah 7:13; Aruch HaShulchan Ha’Asid, Siman 14).',
      he: 'מקודשות ממנה: משלחים מתוכן את המצורעים, ואין מחזירים לתוכן מת שהוצא מהן ואין מביאים מת לתוכן (כלים א, ז; רע״ב על כלים א, ז; בית הבחירה ז, יג; ערוך השולחן העתיד, סימן י״ד).',
    },
  },
  {
    level: 3, id: 'har_habayis', en: 'Har HaBayis', he: 'הר הבית',
    sourceRef: 'Beis HaBechirah 7:15', sourceId: 'mora_mikdash_laws',
    rule: {
      en: `${rules[3].en} Open margins around the court are uneven: largest on the south, then east, then north, and smallest on the west (Middos 2:1; Bartenura on Middos 2:1; Aruch HaShulchan Ha’Asid, Siman 10–11, 14).`,
      he: `${rules[3].he} הפנוי שסביב העזרה אינו שווה: מרובה מן הדרום, שני לו מן המזרח, שלישי לו מן הצפון ומעוט מן המערב (מדות ב, א; רע״ב על מדות ב, א; ערוך השולחן העתיד, סימן י׳–י״א, י״ד).`,
    },
  },
  {
    level: 4, id: 'cheil', en: 'Cheil', he: 'החיל',
    sourceRef: 'Beis HaBechirah 7:16', sourceId: 'sheni_soreg_chel',
    rule: rules[4],
  },
  {
    level: 5, id: 'ezras_nashim', en: 'Ezras Nashim', he: 'עזרת נשים',
    sourceRef: 'Beis HaBechirah 7:17', sourceId: 'sheni_ezras_nashim',
    rule: rules[5],
  },
  {
    level: 6, id: 'ezras_yisrael', en: 'Ezras Yisrael', he: 'עזרת ישראל',
    sourceRef: 'Beis HaBechirah 7:18', sourceId: 'duchan',
    rule: rules[6],
  },
  {
    level: 7, id: 'ezras_kohanim', en: 'Ezras Kohanim', he: 'עזרת כהנים',
    sourceRef: 'Beis HaBechirah 7:19', sourceId: 'azarah',
    rule: rules[7],
  },
  {
    level: 8, id: 'bein_haulam_lamizbeach', en: 'Bein HaUlam LaMizbeach', he: 'בין האולם ולמזבח',
    sourceRef: 'Beis HaBechirah 7:20', sourceId: 'ulam_steps',
    rule: rules[8],
  },
  {
    level: 9, id: 'heichal', en: 'Heichal', he: 'היכל',
    sourceRef: 'Beis HaBechirah 7:21', sourceId: 'heichal',
    rule: rules[9],
  },
  {
    level: 10, id: 'kodesh_hakodashim', en: 'Kodesh HaKodashim', he: 'קודש הקדשים',
    sourceRef: 'Beis HaBechirah 7:22–23', sourceId: 'devir_repair_hierarchy',
    rule: {
      en: `${rules[10].en} (Keilim 1:9; Rash mi’Shantz on Keilim 1; Aruch HaShulchan Ha’Asid, Siman 12–14).`,
      he: `${rules[10].he} (כלים א, ט; ר״ש משאנץ על כלים א; ערוך השולחן העתיד, סימן י״ב–י״ד).`,
    },
  },
] as const

/** Ten special enactments unique to Jerusalem (Bava Kamma 82b · Beis HaBechirah 7:14 · Aruch HaShulchan Ha’Asid, Siman 12–14). */
export const JERUSALEM_TEN_LAWS: readonly Text[] = [
  { en: 'No corpse may remain overnight in Jerusalem.', he: 'אין מלינים בה את המת.' },
  { en: 'Human bones may not be carried through Jerusalem.', he: 'אין מעבירים בה עצמות אדם.' },
  { en: 'Houses are never permanently leased to private owners.', he: 'אין משכירים בה בתים.' },
  { en: 'A Ger Toshav may not take up residence there.', he: 'אין מושיבים בה גר תושב.' },
  { en: 'No graves remain except the Tombs of the House of David and Chuldah.', he: 'אין מקיימים בה קברות חוץ מקברי בית דוד וקבר חולדה.' },
  { en: 'No gardens or orchards are planted except the ancient Rose Garden (Ginnas Veradim).', he: 'אין נוטעים בה גנות ופרדסים חוץ מגינת הוורדים.' },
  { en: 'No dunghills are kept inside the city.', he: 'אין עושים בה אשפות.' },
  { en: 'No kilns or furnaces are operated inside the city.', he: 'אין עושים בה כבשונים.' },
  { en: 'No chickens are raised in the city.', he: 'אין מגדלים בה תרנגולים.' },
  { en: 'No balconies or projections overhang the public street.', he: 'אין מוציאים בה זיזים וגזוזטראות לרשות הרבים.' },
] as const

const jerusalem = zone('jerusalem', 2, 'Jerusalem · approximate city limits', 'ירושלים · גבול העיר המשוער', 'ten_laws_jerusalem', {
  en: 'Walled cities exclude a metzora and restrict burial (7:13). Jerusalem, Machaneh Yisrael, adds eating Kodashim Kalim and Ma’aser Sheni along with ten special laws — no overnight corpse, transported bones, leased houses, Ger Toshav, graves (save David and Chuldah), gardens (save Ginnas Veradim), dunghills, kilns, chickens, or overhanging balconies (Beis HaBechirah 7:14; Aruch HaShulchan Ha’Asid, Siman 14). Jerusalem and the Azarah retain eternal sanctity because the Shechinah never departed (6:14–16; Siman 12–13; Bartenura & Rash mi’Shantz on Keilim 1).',
  he: 'מעיירות מוקפות חומה משלחים מצורעים ואין מכניסים מת (ז, יג). בירושלים, מחנה ישראל, אוכלים קדשים קלים ומעשר שני ונוהגים בה עשרה דברים מיוחדים: אין מלינים מת, אין מעבירים עצמות, אין משכירים בתים, אין מושיבים גר תושב, אין מקיימים קברות חוץ מקברי בית דוד וחולדה, אין נוטעים גנות חוץ מגינת הוורדים, ואין עושים בה אשפות, כבשונים, תרנגולים או זיזים וגזוזטראות לרשות הרבים (בית הבחירה ז, יד; ערוך השולחן העתיד, סימן י״ד). קדושת ירושלים והעזרה עומדת גם בחורבנן כי השכינה אינה בטלה (ו, יד–טז; סימן י״ב–י״ג; רע״ב ור״ש משאנץ על כלים א).',
})

export function zoneAt(areas: readonly KedushahArea[], x: number, z: number): KedushahZone {
  const area = areaAt(areas, x, z)
  if (area) return area.zone
  const east = x * AMAH, south = z * AMAH
  let inside = false
  let [a, b] = cityOutline[cityOutline.length - 1]
  for (const [c, d] of cityOutline) {
    if ((b > south) !== (d > south) && east < a + (south - b) * (c - a) / (d - b)) inside = !inside
    a = c
    b = d
  }
  return inside ? jerusalem : OUTSIDE
}

export interface KorbanosZoneLaw {
  badge: Text
  slaughter: Text
  eating: Text
  source: Text
  tzafon?: boolean
}

const kalim = { en: 'Kodashim Kalim', he: 'קדשים קלים' }
const outsideLaw: KorbanosZoneLaw = {
  badge: { en: 'Outside Camp', he: 'מחוץ למחנה' },
  slaughter: {
    en: 'No altar offerings are slaughtered here. Outside the camps the Parah Adumah is slaughtered and burned. The bulls and goats designated for burning are brought out after slaughter.',
    he: 'אין שוחטים כאן קרבנות מזבח. מחוץ למחנות שוחטים ושורפים את הפרה האדומה. את הפרים והשעירים הנשרפים מוציאים לכאן לאחר שחיטתם.',
  },
  eating: { en: 'No Kodashim may be eaten here.', he: 'אין אוכלים כאן קדשים.' },
  source: { en: 'Bamidbar 19:3 · Parah 3:6 · Vayikra 4:12 · Zevachim 5:1–2', he: 'במדבר יט, ג · פרה ג, ו · ויקרא ד, יב · זבחים ה, א–ב' },
}
const cityLaw: KorbanosZoneLaw = {
  badge: kalim,
  slaughter: { en: 'Slaughter takes place in the Azarah.', he: 'השחיטה בעזרה.' },
  eating: {
    en: 'Within Jerusalem’s walls, those who are tahor may eat Ma’aser Sheni and Kodashim Kalim. Shelamim, Ma’aser and Bechor last two days and one night. Bechor is for Kohanim. Todah is eaten that day and night until midnight. Pesach is eaten roasted by its registered group only at night until midnight.',
    he: 'לפנים מחומת ירושלים אוכלים בטהרה מעשר שני וקדשים קלים. שלמים, מעשר בהמה ובכור נאכלים לשני ימים ולילה אחד. הבכור לכהנים בלבד. תודה ליום ולילה עד חצות. הפסח נאכל צלי למנוייו בלבד בלילה עד חצות.',
  },
  source: { en: 'Keilim 1:8 · Zevachim 5:6–8, 14:8', he: 'כלים א, ח · זבחים ה, ו–ח, יד, ח' },
}
const cholLaw: KorbanosZoneLaw = {
  badge: { en: 'Chol · outside Azarah sanctity', he: 'חול · מחוץ לקדושת העזרה' },
  slaughter: { en: 'No offerings may be slaughtered here.', he: 'אין שוחטים כאן קרבנות.' },
  eating: { en: 'Kodshei Kodashim may not be eaten here.', he: 'אין אוכלים כאן קדשי קדשים.' },
  source: { en: 'Beis HaBechirah 6:6–9', he: 'בית הבחירה ו, ו–ט' },
}
const mountLaw: KorbanosZoneLaw = {
  ...cityLaw,
  badge: { en: 'Kodashim Kalim · Leviyah', he: 'קדשים קלים · מחנה לויה' },
  slaughter: { en: 'Machaneh Leviyah. Slaughter is inside the Azarah only.', he: 'מחנה לויה. השחיטה בעזרה בלבד.' },
}
const campLaw: KorbanosZoneLaw = {
  badge: kalim,
  slaughter: { en: 'Slaughter is inside the courtyard curtains.', he: 'השחיטה לפנים מן הקלעים.' },
  eating: { en: 'Kodashim Kalim may be eaten in purity throughout the camp of Israel, including the Levi’im’s camp.', he: 'קדשים קלים נאכלים בטהרה בכל מחנה ישראל ובמחנה לויה.' },
  source: { en: 'Zevachim 14:4 · Beis HaBechirah 7:11', he: 'זבחים יד, ד · בית הבחירה ז, יא' },
}
const givonLaw: KorbanosZoneLaw = {
  ...campLaw,
  eating: { en: 'In the years of Nov and Givon, Kodashim Kalim could be eaten in all the towns of Israel.', he: 'בימי נוב וגבעון נאכלו קודשים קלים בכל ערי ישראל.' },
  source: { en: 'Mishnah Zevachim 14:7', he: 'משנה זבחים י״ד, ז׳' },
}
const shilohLaw: KorbanosZoneLaw = {
  ...campLaw,
  eating: { en: 'Kodashim Kalim and Ma’aser Sheni may be eaten in purity wherever Shiloh is visible.', he: 'קדשים קלים ומעשר שני נאכלים בטהרה בכל הרואה את שילה.' },
  source: { en: 'Zevachim 14:6, 118a', he: 'זבחים יד, ו · קיח ע״א' },
}
const courtLaw: KorbanosZoneLaw = {
  badge: { en: 'Kodshei Kodashim · eating', he: 'קדשי קדשים · אכילה' },
  slaughter: {
    en: 'Kodashim Kalim may be slaughtered anywhere in the Azarah. Olah, Chatas, Asham and Zivchei Shalmei Tzibbur require Tzafon, north of the altar.',
    he: 'קדשים קלים נשחטים בכל העזרה. עולה, חטאת, אשם וזבחי שלמי ציבור טעונים שחיטה בצפון המזבח.',
  },
  eating: {
    en: 'Male Kohanim eat the edible portions of Kodshei Kodashim within the courtyard walls or curtains on the day of slaughter and that night until midnight. The Olah is entirely burned.',
    he: 'זכרי כהונה אוכלים את חלקי קדשי הקדשים המותרים באכילה לפנים מחומת העזרה או מן הקלעים ביום השחיטה ובלילה עד חצות. העולה כולה כליל.',
  },
  source: { en: 'Vayikra 1:11 · Zevachim 5:3–8 · Keilim 1:8–9', he: 'ויקרא א, יא · זבחים ה, ג–ח · כלים א, ח–ט' },
}
const holyRoomLaw: KorbanosZoneLaw = {
  badge: courtLaw.badge,
  slaughter: { en: 'Slaughter takes place in the Azarah.', he: 'השחיטה בעזרה.' },
  eating: {
    en: 'The Kohanim eat the Kodshei Kodashim here: the Minchah, the Chatas and the Asham.',
    he: 'כאן אוכלים הכהנים את קדשי הקדשים: המנחה, החטאת והאשם.',
  },
  source: { en: 'Yechezkel 42:13', he: 'יחזקאל מב, יג' },
}
const wallLaw: KorbanosZoneLaw = {
  ...courtLaw,
  slaughter: cholLaw.slaughter,
  source: { en: 'Beis HaBechirah 6:9', he: 'בית הבחירה ו, ט' },
}
const northLaw: KorbanosZoneLaw = {
  ...courtLaw,
  tzafon: true,
  badge: { en: 'Tzafon · Kodshei Kodashim', he: 'צפון · קדשי קדשים' },
  slaughter: {
    en: 'North of the Altar (Tzafon) — Kodshei Kodashim Slaughter Zone (Zevachim 5:3–5). ' + courtLaw.slaughter.en,
    he: 'צפון המזבח — מקום שחיטת קדשי קדשים (זבחים ה, ג–ה). ' + courtLaw.slaughter.he,
  },
}
const secondTempleNorthLaw: KorbanosZoneLaw = {
  ...northLaw,
  slaughter: {
    en: 'Tzafon extends 76 amos from the Ulam wall to the east gate and 60½ amos from the north wall to the altar. ' + courtLaw.slaughter.en,
    he: 'הצפון משתרע מכותל האולם עד שער המזרח לאורך שבעים ושש אמות ומכותל הצפון עד המזבח לרוחב שישים אמה ומחצה. ' + courtLaw.slaughter.he,
  },
  source: { en: 'Beis HaBechirah 5:15–16 · Peirush HaMishnayos, Middos 5:1–2', he: 'בית הבחירה ה, טו–טז · פירוש המשנה למדות ה, א–ב' },
}
const aliyahLaw: KorbanosZoneLaw = {
  ...cholLaw,
  badge: { en: 'Inspection and repairs', he: 'בדיקה ותיקון' },
  source: { en: 'Beis HaBechirah 7:23 · Middos 4:5', he: 'בית הבחירה ז, כג · מדות ד, ה' },
}
const hallLaw: KorbanosZoneLaw = {
  badge: { en: 'Inner service', he: 'עבודת פנים' },
  slaughter: {
    en: 'After washing hands and feet at the Kiyor, Kohanim tend the Menorah, Shulchan and Ketores. For the anointed Kohen’s Chatas, blood is sprinkled seven times toward the Paroches and applied to the four horns of the golden altar.',
    he: 'לאחר קידוש ידיים ורגליים בכיור עובדים הכהנים במנורה, בשולחן ובקטורת. מדם פר כהן משיח מזים שבע פעמים כנגד הפרוכת ונותנים על ארבע קרנות מזבח הזהב.',
  },
  eating: { en: 'The usual place for slaughter and eating is the courtyard.', he: 'מקום השחיטה והאכילה לכתחילה בחצר.' },
  source: { en: 'Keilim 1:9 · Vayikra 4:6–7 · Zevachim 5:2', he: 'כלים א, ט · ויקרא ד, ו–ז · זבחים ה, ב' },
}
const devirLaw: KorbanosZoneLaw = {
  badge: { en: 'Yom Kippur', he: 'יום הכיפורים' },
  slaughter: { en: 'Only the Kohen Gadol enters on Yom Kippur for Ketores and sprinkling the blood of the bull and goat slaughtered in the courtyard.', he: 'רק הכהן הגדול נכנס ביום הכיפורים להקטרת הקטורת ולהזאת דם הפר והשעיר שנשחטו בעזרה.' },
  eating: { en: 'Neither offering is eaten.', he: 'הפר והשעיר אינם נאכלים.' },
  source: { en: 'Keilim 1:9 · Yoma 5:1–4 · Zevachim 5:1', he: 'כלים א, ט · יומא ה, א–ד · זבחים ה, א' },
}

function isTzafon(x: number, z: number, era: TempleEraId) {
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
    // Beis HaBechirah 5:15–16 measures 76 × 60½ from the north wall.
    // The halachic line is independent of the displayed altar's center.
    const { heichalEast, azarah } = ERA_LAYOUT[era]
    return x >= heichalEast && x <= azarah.x1 && z >= -azarah.halfWidth && z <= -azarah.halfWidth + 60.5
  }
  // The other eras show the narrowest view in Zevachim 20a, that of R' Yose b'R' Yehudah: from the north wall of the altar to
  // the north wall of the Azarah, along the width of the altar only. R' Elazar b'R' Shimon adds the space between the Ulam and
  // the altar, and Rabbi adds the places where Kohanim and Yisraelim tread. All agree that this marked area is north.
  const layout = ERA_LAYOUT[era]
  const camp = era === 'mishkan' || era === 'shiloh' || era === 'givon'
  const half = camp ? 2.5 : era === 'bayis_rishon' ? 14 : MIZBEACH_HAOLAH.widths[0] / 2
  const limit = 'courtyard' in layout ? layout.courtyard.z0
    : 'innerCourt' in layout ? layout.innerCourt.z0
    : AZARAH.floor.z[0]
  return Math.abs(x - layout.altar[0]) <= half && z < layout.altar[2] - half && z >= limit
}

export function korbanosLawForZone(zone: KedushahZone, xAmos?: number, zAmos?: number,
  era: TempleEraId = 'bayis_shlishi'): KorbanosZoneLaw {
  switch (zone.id) {
    case 'outside': return outsideLaw
    case 'jerusalem': return cityLaw
    case 'walled_city': return outsideLaw
    case 'azarah_east_wall': return wallLaw
    case 'sheni_levite_vaults':
    case 'parvah_roof':
    case 'water_gate_roof':
    case 'azarah_upper_rooms':
    case 'lishkas_parhedrin': return cholLaw
    case 'lishkos_hakodesh': return holyRoomLaw
    case 'aliyah_above_devir': return aliyahLaw
    case 'machaneh_yisrael':
    case 'machaneh_leviyah': return era === 'givon' ? givonLaw : era === 'shiloh' ? shilohLaw : campLaw
    case 'ezras_yisrael':
    case 'bein_haulam':
    case 'bein_haulam_lamizbeach':
    case 'ulam':
    case 'chatzer':
    case 'ezras_kohanim': {
      const second = era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
      if (!second && zone.id !== 'chatzer' && zone.id !== 'ezras_kohanim') return courtLaw
      if (xAmos === undefined || zAmos === undefined || !isTzafon(xAmos, zAmos, era)) return courtLaw
      return second ? secondTempleNorthLaw : northLaw
    }
    case 'ohel_moed':
    case 'heichal': return hallLaw
    case 'kodesh_hakodashim': return devirLaw
    default: return mountLaw
  }
}

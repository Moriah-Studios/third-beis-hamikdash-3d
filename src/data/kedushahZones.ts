import {
  AMAH, AZARAH, BINYAN_ACHORAI, HAR_HABAYIS, HEICHAL, KEVESH, KODESH_HAKODASHIM,
  LEVELS, MIZBEACH_HAOLAH, SANCTUARY, ULAM,
} from './dimensions'
import { ERA_LAYOUT, type TempleEraId } from './eras'
import { DEFAULT_SHITTAH, type ShittahOptions } from './shittos'

export type KedushahAccess = 'permitted' | 'conditional' | 'restricted'
export const KEDUSHAH_ROLES = {
  all: { en: 'Overview', he: 'כל הדרגות' },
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

// Rambam, Hilchos Beis HaBechirah 7:11–23. The two levels preceding the
// Mount are walled cities and Jerusalem. Neither is a measured court here.
const rules = {
  0: { en: 'Approach the Mount to explore its entry rules.', he: 'התקרבו להר הבית כדי ללמוד את דיני הכניסה.' },
  2: { en: 'The tribes camp beyond the Levi’im.', he: 'השבטים חונים מסביב למחנה הלויים.' },
  3: { en: 'A tamei meis may enter. A zav, zavah, niddah or yoledes may not.', he: 'טמא מת רשאי להיכנס. זבים, זבות, נידות ויולדות אינם נכנסים.' },
  4: { en: 'Non-Jews and those impure through contact with the dead stop at the Soreg.', he: 'גויים וטמאי מת אינם עוברים את הסורג.' },
  5: { en: 'A tevul yom must wait until sunset to enter.', he: 'טבול יום ממתין עד הערב שמש לפני הכניסה.' },
  6: { en: 'Anyone who still owes a purification offering must bring it before entering.', he: 'מחוסר כיפורים אינו נכנס עד שיביא את קרבנותיו.' },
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

export const OUTSIDE = zone('outside', 0, 'Outside Har HaBayis', 'מחוץ להר הבית', 'har_habayis')
const mount = zone('har_habayis', 3, 'Har HaBayis', 'הר הבית')
const cheil = zone('cheil', 4, 'Cheil', 'החיל', 'sheni_soreg_chel')
const nashim = zone('ezras_nashim', 5, 'Ezras Nashim', 'עזרת נשים', 'sheni_ezras_nashim')
const yisrael = zone('ezras_yisrael', 6, 'Ezras Yisrael', 'עזרת ישראל', 'duchan')
const kohanim = zone('ezras_kohanim', 7, 'Ezras Kohanim', 'עזרת כהנים', 'azarah')
const between = zone('bein_haulam_lamizbeach', 8, 'Bein HaUlam LaMizbeach', 'בין האולם ולמזבח', 'ulam_steps')
const porch = zone('ulam', 8, 'Ulam', 'האולם')
const hall = zone('heichal', 9, 'Heichal', 'היכל')
const devir = zone('kodesh_hakodashim', 10, 'Kodesh HaKodashim', 'קודש הקדשים')

const lastLevel: Record<KedushahRoleId, Level> = {
  all: 10, yisrael: 7, levi: 7, tamei_meis: 3, tevul_yom: 4, mechusar_kippurim: 5,
  kohen_baal_mum: 7, kohen: 9, kohen_gadol_yk: 10,
}

export function kedushahAccess({ level }: KedushahZone, role: KedushahRoleId): KedushahAccess {
  if (level > lastLevel[role]) return 'restricted'
  if (level === 7 && (role === 'yisrael' || role === 'levi')) return 'conditional'
  if (level === 9 && (role === 'kohen' || role === 'kohen_gadol_yk')) return 'conditional'
  if (level === 10 && role === 'kohen_gadol_yk') return 'conditional'
  return 'permitted'
}

/** Explain the first applicable restriction even when the viewer has moved far beyond it. */
export function kedushahRule(zone: KedushahZone, role: KedushahRoleId): Text {
  if (role === 'levi' && zone.level >= 7) return zone.camp ? {
    en: 'A Levi serves at his assigned post. His duties do not permit entry into the Kodesh.',
    he: 'הלוי עובד במקום שנקבע לו. תפקידו אינו מתיר לו להיכנס לקודש.',
  } : {
    en: 'A Levi serves at his assigned gate or on the Duchan for song. He may enter Ezras Kohanim only when needed for his duties or an offering, and may go no farther.',
    he: 'הלוי משרת בשער שנקבע לו או על הדוכן לשירה. הוא נכנס לעזרת כהנים רק לצורך תפקידו או קרבנו ואינו נכנס לפנים ממנה.',
  }
  if (kedushahAccess(zone, role) !== 'restricted') return zone.rule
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

function camps(era: 'mishkan' | 'shiloh'): KedushahArea[] {
  const { courtyard: c, tent: t, parochesX } = ERA_LAYOUT[era]
  const shiloh = era === 'shiloh'
  const source = shiloh ? 'shiloh_kodashim_kalim' : 'mishkan_courtyard_pillars'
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
  const clearing = shiloh ? rect(levi, (-42.7 - 38) / AMAH, (-42.7 + 38) / AMAH, 26 / AMAH, 0.04)
    : { ...rect(levi, -278, 76, 172, 0.04), z0: -166 }
  const areas = [
    rect(people, -Infinity, Infinity, Infinity, 0.04), clearing,
    rect(court, c.x0, c.x1, c.z1, shiloh ? 0.05 : 0.04),
    rect(tent, parochesX, t.x1, t.halfWidth, floor),
    ...(shiloh ? [rect(tent, t.x1, t.x1 + 2, 2.7, floor)] : []),
    rect({ ...devir, sourceId: 'aron_habris' }, t.x0, parochesX, t.halfWidth, floor),
  ]
  for (const area of areas) area.zone.camp = true
  return areas
}

export function kedushahAreas(era: TempleEraId, shittah: ShittahOptions): KedushahArea[] {
  if (era === 'mishkan' || era === 'shiloh') return camps(era)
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
      rect(between, house.x1 + 10, altar[0] - 10, house.halfWidth, 0.06),
      rect(porch, -74, house.x1 + 10, 10, 0.06))
  } else {
    const { levels: lv, nashim: n, azarah: a, heichalEast, altar } = ERA_LAYOUT[era]
    const s = ERA_LAYOUT.bayis_sheni.soreg
    // buildEzra's wood lattice is 9 amos beyond the 3-amah wall (14 east).
    areas.push(ezra ? rect(cheil, a.x0 - 12, n.x1 + 17, a.halfWidth + 12, 0.05)
      : rect(cheil, s.x0, s.x1, s.halfWidth, 0.05),
      rect(nashim, n.x0, n.x1, n.halfWidth, lv.nashim + 0.04),
      // The threshold of Nikanor remains outside the Azarah (Pesachim 85b).
      rect({ ...nashim, sourceId: 'sheni_nikanor_fifteen_steps' }, a.x1, n.x0, 5, lv.yisrael + (ezra ? 0.04 : 0.02)),
      rect({ ...yisrael, sourceId: 'sheni_nikanor_fifteen_steps' }, a.x1 - 11, a.x1, a.halfWidth, lv.yisrael + 0.04),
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

/** Pass a fifth argument for the selected role. Overview imposes no role filter. */
export function resolveKedushahZone(xAmos: number, zAmos: number, era: TempleEraId,
  shittah: ShittahOptions = DEFAULT_SHITTAH, role: KedushahRoleId = 'all') {
  const zone = areaAt(kedushahAreas(era, shittah), xAmos, zAmos)?.zone ?? OUTSIDE
  return { zone, access: kedushahAccess(zone, role) }
}

import {
  AZARAH, BINYAN_ACHORAI, CORNER_KITCHENS, DUCHAN, GATES, HAR_HABAYIS, HEICHAL,
  KEVESH, KIYOR, KODESH_HAKODASHIM, LISHKOS_HAKODESH, MIZBEACH_HAOLAH, RITZPAH, SANCTUARY, ULAM, WATER_PATH,
  type Bounds,
} from '../data/dimensions'
import { ERA_LAYOUT, type TempleEraId } from '../data/eras'
import { HERODIAN_AMOS, pointInPolygon } from '../data/herodianMount'
import { baseLang, getLocaleContent } from '../data/i18n'
import type { Lang } from '../data/i18n'
import { worldMetersToTempleAmos } from '../data/units'

/** Live maps, so that the owner of the amah standard can reach a map that another UI part holds. */
const liveMaps = new Set<TempleMinimap>()
let sharedAmahScale = 1
let sharedStoryHidden = false
let sharedStorySceneId: string | null = null

/** Set the length of the amah (as `temples.scale`) for every map now open and every map made later. */
export function setMinimapAmahScale(scale: number): void {
  sharedAmahScale = scale
  for (const map of liveMaps) map.setAmahScale(scale)
}

/** Update minimap zone readout when a story hides the standing Temple (e.g. Aravnah's threshing floor or Churban). */
export function setMinimapTempleHidden(hidden: boolean, sceneId: string | null = null): void {
  sharedStoryHidden = hidden
  sharedStorySceneId = hidden ? sceneId : null
  for (const map of liveMaps) map.setStoryTempleHidden(hidden, sharedStorySceneId)
}

export interface KedushahZone {
  id: string
  level: number
  en: { name: string; entryRule: string; source: string }
  he: { name: string; entryRule: string; source: string }
}

// The eight display levels group some precincts. The text gives the distinct
// restriction for each area, for study of the model rather than practical use.
function zone(id: string, level: number, en: string, he: string, rule: string, hebrewRule: string,
  source: string, hebrewSource: string): KedushahZone {
  return { id, level, en: { name: en, entryRule: rule, source }, he: { name: he, entryRule: hebrewRule, source: hebrewSource } }
}

const outside = zone('outside', 0, 'Outside Har HaBayis', 'מחוץ להר הבית',
  'Beyond the Mount, its entry rules do not apply.', 'מחוץ להר אין חלים דיני הכניסה להר הבית.',
  'Keilim 1:6–8', 'כלים א, ו–ח')
const presentInside = zone('present_har_habayis', 1, 'Har HaBayis Today', 'הר הבית היום',
  'Inside the Herodian retaining wall — showing the 500 × 500 amah sacred boundary.',
  'בתוך החומה ההרודיאנית — סימון גבול חמש מאות על חמש מאות אמה.',
  'Middos 2:1', 'מידות ב, א')
const presentOutside = zone('present_outside', 0, 'Outside Har HaBayis', 'מחוץ להר הבית',
  'Beyond the Mount.',
  'מחוץ לתחום הר הבית.',
  'Middos 2:1', 'מידות ב, א')
const herodianExpansion = zone('herodian_expansion', 0, 'Herodian Expansion', 'התוספת ההורדוסית',
  'Within Herod’s retaining enclosure (~488 × 280 m), outside the sacred 500 × 500 amah Har HaBayis boundary.',
  'בתוך כתלי התמך של הורדוס, מחוץ לגבול 500 על 500 אמה של הר הבית המקודש.',
  'Middos 2:1 · Antiquities 15.11.3', 'מידות ב, א · קדמוניות ט״ו, י״א, ג׳')
const mount = zone('har_habayis', 1, 'Har HaBayis', 'הר הבית',
  'A zav, zavah, niddah or yoledes may not enter.', 'זבים, זבות, נידות ויולדות אינם נכנסים.',
  'Keilim 1:8 · Rambam 7:15', 'כלים א, ח · בית הבחירה ז, טו')
const outer = zone('outer_court', 2, 'Ezras HaChitzonah', 'החצר החיצונה',
  'The people enter to worship on the appointed days.', 'העם נכנס להשתחוות במועדים.',
  'Yechezkel 46:2–3, 9', 'יחזקאל מו, ב–ג, ט')
const greatCourt = zone('great_court', 2, 'Great Court', 'החצר הגדולה',
  'The assembly gathers before the House for worship.', 'הקהל נאסף לפני הבית לתפילה.',
  'I Melachim 7:12, 8:14–22', 'מלכים א ז, יב · ח, יד–כב')
const chel = zone('chel', 2, 'Chel', 'החיל',
  'Non-Jews and those impure through the dead may not enter.', 'גויים וטמאי מת אינם נכנסים לחיל.',
  'Keilim 1:8 · Rambam 7:16', 'כלים א, ח · בית הבחירה ז, טז')
const nashim = zone('ezras_nashim', 2, 'Ezras Nashim', 'עזרת נשים',
  'After immersion, a tevul yom must wait until sunset.', 'טבול יום ממתין עד שקיעת החמה.',
  'Keilim 1:8 · Rambam 7:17', 'כלים א, ח · בית הבחירה ז, יז')
const yisrael = zone('ezras_yisrael', 3, 'Ezras Yisrael', 'עזרת ישראל',
  'Purification must include any required offerings.', 'אין מחוסר כיפורים נכנס עד שיביא את קרבנותיו.',
  'Keilim 1:8 · Rambam 7:18', 'כלים א, ח · בית הבחירה ז, יח')
const azarah = zone('azarah', 4, 'Azarah', 'העזרה',
  'Kohanim, and Israelites when needed for their offerings.', 'כהנים וישראל לצורך עבודת קרבנותיהם.',
  'Keilim 1:8 · Rambam 7:19', 'כלים א, ח · בית הבחירה ז, יט')
const between = zone('bein_haulam_velamizbeach', 5, 'Bein HaUlam VeLaMizbeach', 'בין האולם ולמזבח',
  'Fit Kohanim with trimmed hair and untorn garments.', 'כהנים ללא מום, שאינם פרועי ראש או קרועי בגדים.',
  'Keilim 1:9 · Rambam 7:20', 'כלים א, ט · בית הבחירה ז, כ')
const porch = zone('ulam', 5, 'Ulam', 'אולם',
  between.en.entryRule, between.he.entryRule, between.en.source, between.he.source)
const heichal = zone('heichal', 6, 'Heichal', 'היכל',
  'Serving Kohanim after sanctifying hands and feet.', 'כהנים לעבודה לאחר קידוש ידיים ורגליים.',
  'Keilim 1:9 · Rambam 7:21', 'כלים א, ט · בית הבחירה ז, כא')
const devir = zone('kodesh_hakodashim', 7, 'Kodesh HaKodashim', 'קודש הקדשים',
  'Only the Kohen Gadol during the Yom Kippur service.', 'הכהן הגדול בלבד ביום הכיפורים בשעת העבודה.',
  'Keilim 1:9 · Rambam BHB 7:22', 'כלים א, ט · בית הבחירה ז, כב')
const roof = zone('sanctuary_roof', 6, 'Sanctuary Roof', 'גג ההיכל',
  'Elevated above the Sanctuary courts; entered only for essential repair and upkeep.',
  'מעל ההיכל והאולם; נכנסים אליו לצורך בדק הבית בלבד.',
  'Middos 4:5–6', 'מידות ד, ה–ו')
const preTempleFloor = zone('pre_temple_threshing_floor', 1, 'Mount Moriah · Threshing Floor', 'הר המוריה · גורן ארוונה',
  'Before the Temple stood, David bought the threshing floor of Aravnah to build the altar.',
  'קודם בניית הבית קנה דוד את גורן ארוונה להקים שם מזבח.',
  'Shmuel II 24:18–25 · Zevachim 116b', 'שמואל ב כד, יח–כה · זבחים קטז ע״ב')
const templeRuins = zone('temple_ruins', 1, 'Har HaBayis · Site of the Temple', 'הר הבית · מקום המקדש',
  'The sanctity of the sacred ground endures even when the House does not stand.',
  'קדושת מקום המקדש קיימת גם בשעה שאין הבית עומד.',
  'Rambam BHB 6:16 · Makkos 24b', 'בית הבחירה ו, טז · מכות כד ע״ב')
const camp = zone('camp', 0, 'Outside the Mishkan', 'מחוץ למשכן',
  'The courtyard begins at the entrance to the enclosure.', 'מחנה שכינה מתחיל בפתח חצר אוהל מועד.',
  'Rambam 7:11', 'בית הבחירה ז, יא')
const courtyard = zone('mishkan_courtyard', 4, 'Mishkan courtyard', 'חצר המשכן',
  'Kohanim serve here. Those bringing offerings approach in purity.', 'הכהנים עובדים בחצר ומביאי הקרבנות ניגשים בטהרה.',
  'Vayikra 1:3–5 · Rambam 7:11', 'ויקרא א, ג–ה · בית הבחירה ז, יא')
const tent = zone('ohel_moed', 6, 'Ohel Moed', 'אוהל מועד',
  'Kohanim enter for service after washing hands and feet.', 'הכהנים נכנסים לעבודה לאחר רחיצת ידיים ורגליים.',
  'Shemos 30:19–21', 'שמות ל, יט–כא')

const shilohCourt = zone('shiloh_courtyard', 4, 'Courtyard of Shiloh', 'חצר משכן שילה',
  'Kodshei Kodashim are eaten within the court. Kodashim Kalim may be eaten wherever Shiloh can be seen.',
  'קודשי קודשים נאכלים לפנים מן הקלעים. קודשים קלים ומעשר שני נאכלים בכל הרואה.',
  'Zevachim 14:6', 'זבחים יד, ו')
const shilohHouse = zone('shiloh_heichal', 6, 'Heichal of Shiloh', 'היכל שילה',
  tent.en.entryRule, tent.he.entryRule, 'Shemos 30:19–21 · Shmuel I 1:9', 'שמות ל, יט–כא · שמואל א א, ט')
const shilohTown = zone('shiloh_surroundings', 0, 'Around Shiloh', 'סביבות שילה',
  'While the Mishkan stood here, offerings on private altars were forbidden.', 'כל ימי משכן שילה נאסרו הבמות.',
  'Zevachim 14:6', 'זבחים יד, ו')

const { mishkan, shiloh, bayis_rishon: first, bayis_sheni_ezra: early, bayis_sheni: second } = ERA_LAYOUT
const half = HAR_HABAYIS.half
const altarHalf = MIZBEACH_HAOLAH.widths[0] / 2
type Plot = { x0: number; x1: number } & ({ z0: number; z1: number } | { halfWidth: number })

function contains(area: Plot, x: number, z: number): boolean {
  return x >= area.x0 && x <= area.x1 && ('halfWidth' in area
    ? Math.abs(z) <= area.halfWidth : z >= area.z0 && z <= area.z1)
}

type NikanorPlan = Pick<typeof second, 'azarah' | 'nashim'>
/** The gateway of Nikanor was left without the sanctity of the Azarah, for the sake of the metzora'im. Pesachim 85b. */
const inNikanor = (plan: NikanorPlan, x: number, z: number): boolean => x > plan.azarah.x1 && x < plan.nashim.x0 && z <= plan.nashim.halfWidth

export function getKedushahZone(xAmos: number, zAmos: number, era: TempleEraId = 'bayis_shlishi', yAmos = 0): KedushahZone {
  const x = xAmos
  const z = Math.abs(zAmos)
  if ((era === 'bayis_sheni' || era === 'bayis_shlishi') && yAmos >= (era === 'bayis_sheni' ? 102 : 95)
    && x >= -151 && x <= (era === 'bayis_sheni' ? second.altar[0] - altarHalf : -altarHalf) && z <= 50) {
    return roof
  }
  if (era === 'mishkan' || era === 'givon') {
    if (contains(mishkan.tent, x, z)) return x <= mishkan.parochesX ? devir : tent
    return contains(mishkan.courtyard, x, zAmos) ? courtyard : camp
  }
  if (era === 'shiloh') {
    // The walls stand outside the 30 × 10 amos, so the doorway belongs to the House.
    if (x >= shiloh.tent.x0 && x <= shiloh.doorpostX + 2 && z <= shiloh.tent.halfWidth) return x <= shiloh.parochesX ? devir : shilohHouse
    return contains(shiloh.courtyard, x, zAmos) ? shilohCourt : shilohTown
  }
  if (Math.max(Math.abs(x), z) > half) {
    if (era === 'bayis_sheni' && pointInPolygon(xAmos, zAmos, HERODIAN_AMOS.perimeter)) return herodianExpansion
    return outside
  }
  const inner = KODESH_HAKODASHIM.interior
  if (x >= inner.x[0] && x <= inner.x[1] && z <= inner.z[1]) return devir
  const hallEast = era === 'bayis_rishon' ? -74 : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? -73 : HEICHAL.interior.x[1]
  if (x > inner.x[1] && x <= hallEast && z <= HEICHAL.interior.z[1]) return heichal

  if (era === 'bayis_sheni_ezra') {
    // No Soreg and no Chel are known from these days, so the mount reaches to the walls.
    if (x > hallEast && x <= early.heichalEast && z <= 22) return porch
    if (contains(early.nashim, x, z) || inNikanor(early, x, z)) return nashim
    if (!contains(early.azarah, x, z)) return mount
    if (x >= early.azarah.x1 - 11) return yisrael
    if (x >= early.heichalEast && x < early.altar[0] - altarHalf && z <= early.house.halfWidth) return between
    return azarah
  }
  if (era === 'bayis_sheni') {
    if (x > hallEast && x <= second.heichalEast && z <= 45) return porch
    if (contains(second.nashim, x, z) || inNikanor(second, x, z)) return nashim
    if (!contains(second.azarah, x, z)) return contains(second.soreg, x, z) ? chel : mount
    if (x >= second.azarah.x1 - 11) return yisrael
    if (x >= second.heichalEast && x < second.altar[0] - altarHalf && z <= 50) return between
    return azarah
  }
  if (era === 'bayis_rishon') {
    if (!contains(first.outerCourt, x, zAmos)) return mount
    if (!contains(first.innerCourt, x, zAmos)) return greatCourt
    if (x > hallEast && x <= first.house.x1 + 10 && z <= 10) return porch
    if (x >= first.house.x1 + 10 && x < first.altar[0] - 10 && z <= first.house.halfWidth) return between
    return azarah
  }
  if (x > hallEast && x <= ULAM.facade.x[1] && z <= ULAM.interior.z[1]) return porch
  if (Math.max(Math.abs(x), z) <= AZARAH.size / 2) {
    if (x < -altarHalf) return between
    // For the prophetic plan the model uses the Duchan as the visual divider.
    return x > DUCHAN.wings[0].x[1] ? yisrael : azarah
  }
  if (x >= SANCTUARY.bounds.x[0] && x < ULAM.facade.x[1] && z <= SANCTUARY.bounds.z[1]) return azarah
  return Math.max(Math.abs(x), z) <= RITZPAH[0].x[0] ? outer : mount
}

const size = 168
const center = size / 2
/** The part of the ground that the map shows: its middle in amos, and pixels for each amah. */
interface Frame { x: number; z: number; scale: number }
const mountFrame: Frame = { x: 0, z: 0, scale: (size - 32) / HAR_HABAYIS.size }
/** Full Herodian retaining enclosure (~488 × 280 m = ~1017 × 584 amos) with the 500×500 sacred square inside. */
const herodianFrame: Frame = { x: -36, z: 10, scale: (size - 28) / 1080 }
/** The courts of the Mishkan and of Shiloh are only 100 × 50 amos, so their map shows them alone. */
const courtFrame: Frame = { x: -86, z: 0, scale: (size - 32) / 124 }
/** At Givon the map also reaches down to the Great Pool and the lower town. */
const givonFrame: Frame = { x: -86, z: 45, scale: (size - 32) / 176 }
/** From the western wall of the Azarah to the steps of Nikanor, for the Jerusalem eras: two and a half times as large. */
const closeFrame: Frame = { x: -61, z: 0, scale: (size - 32) / 210 }
const isTent = (era: TempleEraId): boolean => era === 'mishkan' || era === 'shiloh' || era === 'givon'
const frameOf = (era: TempleEraId, close: boolean, presentOnly = false): Frame =>
  presentOnly ? herodianFrame : era === 'givon' ? givonFrame : isTent(era) ? courtFrame : close ? closeFrame : era === 'bayis_sheni' ? herodianFrame : mountFrame

/**
 * A place with a name on the map, in amos. A gate has an opening of `width` amos, which one passes along `along`.
 * The centres and widths are those of the builders in src/builders. Most come from ERA_LAYOUT and dimensions.ts.
 */
interface Place { en: string; he: string; x: number; z: number; gate?: { along: 'x' | 'z'; width: number } }
const place = (en: string, he: string, x: number, z: number): Place => ({ en, he, x, z })
const gate = (en: string, he: string, along: 'x' | 'z', x: number, z: number, width = 10): Place => ({ en, he, x, z, gate: { along, width } })
const courtWall = second.azarah.halfWidth + 1.5
const nikanorX = (second.azarah.x1 + second.nashim.x0) / 2
const nashimEast = second.nashim.x1 + 1.5
const nashimX = (second.nashim.x0 + second.nashim.x1) / 2
const vessels = (era: Exclude<TempleEraId, 'bayis_shlishi' | 'bayis_rishon'>): Place[] => [
  place('Mizbeach', 'המזבח', ERA_LAYOUT[era].altar[0], ERA_LAYOUT[era].altar[2]),
  place('Kiyor', 'הכיור', ERA_LAYOUT[era].kiyor[0], ERA_LAYOUT[era].kiyor[2]),
]
const gateNames: Readonly<Record<string, readonly [string, string]>> = {
  'outer-east': ['Outer east gate', 'שער החצר החיצונה במזרח'], 'outer-north': ['Outer north gate', 'שער החצר החיצונה בצפון'],
  'outer-south': ['Outer south gate', 'שער החצר החיצונה בדרום'], 'inner-east': ['Inner east gate', 'שער החצר הפנימית במזרח'],
  'inner-north': ['Inner north gate', 'שער החצר הפנימית בצפון'], 'inner-south': ['Inner south gate', 'שער החצר הפנימית בדרום'],
}
/** The ten Mechonos stand in two rows of five. */
const mechonos = [-1, 1].flatMap((side) => [-100, -85, -70, -55, -40].map((x) => [x, side * 28] as const))
const moked = { x0: -92, x1: -68, z0: -79.4, z1: -57 }

const gazisSouth = place('Lishkas HaGazis', 'לשכת הגזית', 13, second.azarah.halfWidth)
const gazisNorth = { ...gazisSouth, z: -gazisSouth.z }
const YI_PLACE_KEY: Readonly<Record<string, string>> = {
  'Outer east gate': 'gateOuterEast',
  'Outer north gate': 'gateOuterNorth',
  'Outer south gate': 'gateOuterSouth',
  'Inner east gate': 'gateInnerEast',
  'Inner north gate': 'gateInnerNorth',
  'Inner south gate': 'gateInnerSouth',
  Mizbeach: 'placeMizbeach',
  Kiyor: 'placeKiyor',
  'Gate of the courtyard': 'gateCourtyard',
  'Entrance of the Ohel Moed': 'gateOhelMoed',
  'Doorway of the House': 'gateShilohDoorway',
  'Gate of the great court': 'gateGreatCourt',
  'Gate of the inner court': 'gateInnerCourt',
  'Yam Shel Shlomo': 'placeYamShelShlomo',
  Yachin: 'placeYachin',
  Boaz: 'placeBoaz',
  'Mechonos · north': 'placeMechonosNorth',
  'Mechonos · south': 'placeMechonosSouth',
  'East gate of the Azarah': 'gateEzraAzarahEast',
  'East gate of Ezras Nashim': 'gateNashimEast',
  'North gate of the Azarah': 'gateAzarahNorth',
  'South gate of the Azarah': 'gateAzarahSouth',
  'Sha’arei Chuldah · Double Gate': 'gateDouble',
  'Sha’arei Chuldah · Triple Gate': 'gateTriple',
  'Robinson’s Arch': 'placeRobinson',
  'Sha’ar Kiponus · Wilson’s Arch': 'gateWilson',
  'Sha’ar Tadi': 'gateTadi',
  'Sha’ar Shushan': 'gateShushan',
  'Antonia Fortress': 'placeAntonia',
  'North gate of Ezras Nashim': 'gateNashimNorth',
  'South gate of Ezras Nashim': 'gateNashimSouth',
  'Sha’ar Nikanor': 'gateNikanor',
  'Sha’ar HaNitzotz': 'gateNitzotz',
  'Sha’ar HaKorban': 'gateKorban',
  'Sha’ar HaMayim': 'gateMayim',
  'Sha’ar HaBechoros': 'gateBechoros',
  'Sha’ar HaDelek': 'gateDelek',
  'Beis HaMoked': 'placeBeisHaMoked',
  'Lishkas HaGazis': 'placeLishkasHaGazis',
  'Lishkas Pinchas HaMalbish': 'placeLishkasPinchas',
  'Lishkas Osei Chavitin': 'placeLishkasOseiChavitin',
}
export const MAP_PLACES: Readonly<Record<TempleEraId, readonly Place[]>> = {
  mishkan: [
    gate('Gate of the courtyard', 'שער החצר', 'x', mishkan.courtyard.x1, 0, 20),
    gate('Entrance of the Ohel Moed', 'פתח אוהל מועד', 'x', mishkan.tent.x1, 0),
    ...vessels('mishkan'),
  ],
  givon: [
    gate('Gate of the courtyard', 'שער החצר', 'x', mishkan.courtyard.x1, 0, 20),
    gate('Entrance of the Ohel Moed', 'פתח אוהל מועד', 'x', mishkan.tent.x1, 0),
    ...vessels('givon'),
    place('Great Pool', 'הבריכה הגדולה', -115, 118),
  ],
  shiloh: [
    gate('Gate of the courtyard', 'שער החצר', 'x', shiloh.courtyard.x1, 0),
    gate('Doorway of the House', 'פתח הבית', 'x', shiloh.doorpostX + 1, 0, 5.4),
    ...vessels('shiloh'),
  ],
  bayis_rishon: [
    gate('Gate of the great court', 'שער החצר הגדולה', 'x', first.outerCourt.x1, 0, 16),
    gate('Gate of the inner court', 'שער החצר הפנימית', 'x', first.innerCourt.x1, 0),
    place('Mizbeach', 'המזבח', first.altar[0], first.altar[2]),
    place('Yam Shel Shlomo', 'ים של שלמה', first.sea[0], first.sea[2]),
    place('Yachin', 'יכין', first.pillarX, 7.6), place('Boaz', 'בועז', first.pillarX, -7.6),
    place('Mechonos · north', 'המכונות בצפון', -70, -28), place('Mechonos · south', 'המכונות בדרום', -70, 28),
  ],
  bayis_sheni_ezra: [
    gate('East gate of the Azarah', 'שער המזרח של העזרה', 'x', nikanorX, 0),
    gate('East gate of Ezras Nashim', 'השער המזרחי של עזרת נשים', 'x', nashimEast, 0),
    ...[-1, 1].flatMap((side) => [-64, -14].map((x) =>
      gate(side < 0 ? 'North gate of the Azarah' : 'South gate of the Azarah', side < 0 ? 'שער צפוני בעזרה' : 'שער דרומי בעזרה', 'z', x, side * courtWall))),
    ...vessels('bayis_sheni_ezra'),
  ],
  bayis_sheni: [
    gate('Sha’arei Chuldah · Double Gate', 'שערי חולדה · השער הכפול', 'z', HERODIAN_AMOS.doubleGate[0], HERODIAN_AMOS.doubleGate[1], 24),
    gate('Sha’arei Chuldah · Triple Gate', 'שערי חולדה · השער המשולש', 'z', HERODIAN_AMOS.tripleGate[0], HERODIAN_AMOS.tripleGate[1], 32),
    gate('Robinson’s Arch', 'קשת רובינסון', 'x', HERODIAN_AMOS.robinson[0], HERODIAN_AMOS.robinson[1], 24),
    gate('Sha’ar Kiponus · Wilson’s Arch', 'שער קיפונוס · קשת וילסון', 'x', HERODIAN_AMOS.wilson[0], HERODIAN_AMOS.wilson[1], 22),
    gate('Sha’ar Tadi', 'שער טדי', 'z', HERODIAN_AMOS.tadi[0], HERODIAN_AMOS.tadi[1], 14),
    gate('Sha’ar Shushan', 'שער שושן', 'x', HERODIAN_AMOS.shushan[0], HERODIAN_AMOS.shushan[1], 14),
    place('Antonia Fortress', 'מצודת אנטוניה', -318, -536),
    gate('East gate of Ezras Nashim', 'השער המזרחי של עזרת נשים', 'x', nashimEast, 0),
    gate('North gate of Ezras Nashim', 'השער הצפוני של עזרת נשים', 'z', nashimX, -courtWall),
    gate('South gate of Ezras Nashim', 'השער הדרומי של עזרת נשים', 'z', nashimX, courtWall),
    gate('Sha’ar Nikanor', 'שער ניקנור', 'x', nikanorX, 0),
    gate('Sha’ar HaNitzotz', 'שער הניצוץ', 'z', -20, -courtWall), gate('Sha’ar HaKorban', 'שער הקרבן', 'z', -50, -courtWall),
    gate('Sha’ar HaMayim', 'שער המים', 'z', -20, courtWall), gate('Sha’ar HaBechoros', 'שער הבכורות', 'z', -50, courtWall),
    gate('Sha’ar HaDelek', 'שער הדלק', 'z', -80, courtWall),
    place('Beis HaMoked', 'בית המוקד', (moked.x0 + moked.x1) / 2, (moked.z0 + moked.z1) / 2),
    gazisSouth,
    place('Lishkas Pinchas HaMalbish', 'לשכת פנחס המלביש', 21, -19), place('Lishkas Osei Chavitin', 'לשכת עושי חביתין', 21, 19),
    ...vessels('bayis_sheni'),
  ],
  bayis_shlishi: [
    ...GATES.map(({ id, side, center: [x, , z] }) => gate(...gateNames[id]!, side === 'east' ? 'x' : 'z', x, z)),
    place('Mizbeach', 'המזבח', 0, 0),
    place('Kiyor', 'הכיור', KIYOR.position[0], KIYOR.position[2]),
  ],
}

/** The great ramp south of each altar: half its width, and where it runs along Z. */
const RAMPS: Readonly<Record<TempleEraId, readonly [halfWidth: number, head: number, foot: number]>> = {
  mishkan: [2, 2.5, 11.5], shiloh: [2, 2.5, 11.5], givon: [2, 2.5, 11.5], bayis_rishon: [5, 14, 44],
  bayis_sheni_ezra: [8, 14, 46], bayis_sheni: [8, 14, 46], bayis_shlishi: [8, 14, 46],
}
const snapPixels = 4
const gold = '#e7bf75'
const water = '#74c6cb'

// Cache the static plan separately so the animation loop only paints the camera.
function drawPlan(ctx: CanvasRenderingContext2D, era: TempleEraId, lang: Lang, close: boolean, gazis: Place, presentOnly = false) {
  const frame = frameOf(era, close, presentOnly)
  // Anything of an amah or two is thinner than a pixel on the map of the whole mount.
  const detailed = frame !== mountFrame && frame !== herodianFrame
  const { scale } = frame
  const pixelX = (x: number) => center + (x - frame.x) * scale
  const pixelZ = (z: number) => center + (z - frame.z) * scale
  const rect = (x0: number, x1: number, z0: number, z1: number, fill = '#3b3123', line = '#b49965') => {
    const x = pixelX(x0), y = pixelZ(z0), w = (x1 - x0) * scale, h = (z1 - z0) * scale
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = line
    ctx.strokeRect(x, y, w, h)
  }
  const building = ({ x, z }: Bounds, fill?: string) => rect(x[0], x[1], z[0], z[1], fill)
  const plot = (p: Plot, fill?: string) => {
    if ('halfWidth' in p) rect(p.x0, p.x1, -p.halfWidth, p.halfWidth, fill)
    else rect(p.x0, p.x1, p.z0, p.z1, fill)
  }
  /** A plain block, wide enough to be seen at any scale. */
  const mark = (x0: number, x1: number, z0: number, z1: number, fill: string, least = 1) => {
    const w = Math.max((x1 - x0) * scale, least), h = Math.max((z1 - z0) * scale, least)
    ctx.fillStyle = fill
    ctx.fillRect(pixelX((x0 + x1) / 2) - w / 2, pixelZ((z0 + z1) / 2) - h / 2, w, h)
  }
  const disc = (x: number, z: number, r: number, fill: string, least = 1.5) => {
    ctx.beginPath()
    ctx.arc(pixelX(x), pixelZ(z), Math.max(r * scale, least), 0, 2 * Math.PI)
    ctx.fillStyle = fill
    ctx.fill()
  }
  const line = (points: readonly (readonly [x: number, z: number])[], color: string, width: number) => {
    ctx.beginPath()
    for (const [x, z] of points) ctx.lineTo(pixelX(x), pixelZ(z))
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.fillStyle = '#0c0b0ff5'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  if (frame === closeFrame) {
    // The margin stays free for the four letters.
    ctx.beginPath()
    ctx.rect(15, 15, size - 30, size - 30)
    ctx.clip()
  }
  ctx.lineWidth = era === 'bayis_shlishi' ? HAR_HABAYIS.wallThickness * scale : 0.8
  if (presentOnly || era === 'bayis_sheni') {
    // Draw Herod's full ~488 × 280 m retaining enclosure, with the sacred 500 × 500 amah square clearly delineated inside.
    ctx.beginPath()
    HERODIAN_AMOS.perimeter.forEach(([px, pz], i) => {
      if (i === 0) ctx.moveTo(pixelX(px), pixelZ(pz))
      else ctx.lineTo(pixelX(px), pixelZ(pz))
    })
    ctx.closePath()
    ctx.fillStyle = '#1f1b16'
    ctx.fill()
    ctx.strokeStyle = '#c4a672'
    ctx.lineWidth = 1.15
    ctx.stroke()
    // Delineated 500 × 500 sacred Har HaBayis square in crisp dashed gold
    ctx.save()
    ctx.fillStyle = '#171616'
    ctx.fillRect(pixelX(-half), pixelZ(-half), HAR_HABAYIS.size * scale, HAR_HABAYIS.size * scale)
    ctx.setLineDash([3, 2])
    ctx.strokeStyle = '#f2c86b'
    ctx.lineWidth = 1.05
    ctx.strokeRect(pixelX(-half), pixelZ(-half), HAR_HABAYIS.size * scale, HAR_HABAYIS.size * scale)
    ctx.restore()
  } else if (!isTent(era)) {
    rect(-half, half, -half, half, '#171616', '#9d8559')
  }
  if (!presentOnly) {
  ctx.lineWidth = 0.85
  const sanctuary = '#82663c'
  if (era === 'mishkan' || era === 'givon') {
    plot(mishkan.courtyard)
    plot(mishkan.tent, sanctuary)
    rect(mishkan.tent.x0, mishkan.parochesX, -5, 5, gold)
  } else if (era === 'shiloh') {
    // The thick stone walls of the House, with the doorway in the east.
    const { tent: rooms, doorpostX } = shiloh
    plot(shiloh.courtyard)
    rect(rooms.x0 - 2, doorpostX + 2, -rooms.halfWidth - 2, rooms.halfWidth + 2, '#c9b48a')
    plot(rooms, sanctuary)
    rect(doorpostX, doorpostX + 2, -2.7, 2.7, sanctuary, sanctuary)
    rect(rooms.x0, shiloh.parochesX, -rooms.halfWidth, rooms.halfWidth, gold)
  } else if (era === 'bayis_rishon') {
    plot(first.outerCourt, '#27231e')
    plot(first.innerCourt)
    plot(first.house, sanctuary)
    rect(first.house.x1, first.house.x1 + 10, -16, 16, sanctuary)
    disc(first.sea[0], first.sea[2], 5, water)
    for (const [x, z] of mechonos) disc(x, z, 2, '#b87943', 0.8)
    if (detailed) for (const side of [-1, 1]) disc(first.pillarX, side * 7.6, 1.9, '#d99a5b')
  } else if (era === 'bayis_sheni_ezra') {
    plot(early.nashim)
    plot(early.azarah)
    if (detailed) line([[early.azarah.x1 - 11, -67.5], [early.azarah.x1 - 11, 67.5]], '#8d7850', 0.8)
    plot(early.house, '#8f7a55')
    rect(-67, -56, -22, 22, sanctuary)
    rect(-113, -73, -10, 10, sanctuary)
  } else if (era === 'bayis_sheni') {
    // Royal Stoa along the true Southern Retaining Wall, Antonia at NW, Wilson's Bridge & Robinson's Arch, and Huldah steps
    rect(-310, 224, 468, 504, '#4c3e2a', '#b49965')
    rect(-368, -270, -574, -498, '#5a4a33', '#b49965')
    mark(HERODIAN_AMOS.doubleGate[0] - 64, HERODIAN_AMOS.doubleGate[0] + 64, HERODIAN_AMOS.doubleGate[1], HERODIAN_AMOS.doubleGate[1] + 40, '#6a583b')
    mark(HERODIAN_AMOS.tripleGate[0] - 25, HERODIAN_AMOS.tripleGate[0] + 25, HERODIAN_AMOS.tripleGate[1], HERODIAN_AMOS.tripleGate[1] + 40, '#6a583b')
    mark(HERODIAN_AMOS.wilson[0] - 110, HERODIAN_AMOS.wilson[0], HERODIAN_AMOS.wilson[1] - 14, HERODIAN_AMOS.wilson[1] + 14, '#6a583b')
    mark(HERODIAN_AMOS.robinson[0] - 48, HERODIAN_AMOS.robinson[0], HERODIAN_AMOS.robinson[1] - 16, HERODIAN_AMOS.robinson[1] + 16, '#6a583b')
    plot(second.soreg, '#28231c')
    plot(second.nashim)
    plot(second.azarah)
    for (const x of [second.nashim.x0, second.nashim.x1 - 40]) for (const z of [-67.5, 27.5]) rect(x, x + 40, z, z + 40, '#463a28')
    rect(moked.x0, moked.x1, moked.z0, moked.z1, '#8a6a3c')
    if (detailed) {
      disc((moked.x0 + moked.x1) / 2, (moked.z0 + moked.z1) / 2, 9, '#b08a4c')
      for (const z of [-second.azarah.halfWidth, second.azarah.halfWidth]) {
        const inner = z - Math.sign(z) * 12
        const room = (west: number, east: number) => rect(west, east, Math.min(z, inner), Math.max(z, inner), '#54452d')
        room(-42, -26)
        room(-13, 3)
        if (z === gazis.z) rect(3, 23, z - 9, z + 9, '#54452d')
        else room(3, 23)
      }
      // Ezras Yisrael ends at the Duchan. Beside the gate of Nikanor are the two chambers and the two Pishpeshin.
      line([[second.azarah.x1 - 11, -67.5], [second.azarah.x1 - 11, 67.5]], '#8d7850', 0.8)
      for (const side of [-1, 1]) {
        rect(17, 25, side < 0 ? -25 : 13, side < 0 ? -13 : 25, '#6d5a3a')
        mark(25, 28, side * 10.1 - 1.5, side * 10.1 + 1.5, '#f3dfae', 1.6)
      }
    }
    // The fifteen steps are half a circle, with the round side to the east.
    ctx.beginPath()
    ctx.arc(pixelX(second.nashim.x0), pixelZ(0), 13 * scale, -Math.PI / 2, Math.PI / 2)
    ctx.fillStyle = '#a58d5f'
    ctx.fill()
    rect(-151, -73, -35, 35, sanctuary)
    rect(-73, second.heichalEast, -50, 50, sanctuary)
  } else {
    for (const yard of CORNER_KITCHENS) building(yard)
    for (const gate of GATES) {
      building(gate.bounds, '#675337')
      building(gate.passage, '#201b16')
    }
    building(AZARAH.floor)
    building(BINYAN_ACHORAI.bounds)
    for (const rooms of LISHKOS_HAKODESH) {
      for (const room of rooms.stories[0]) building(room)
    }
    building(SANCTUARY.bounds, '#29231c')
    rect(-150, -66, -25, 25, sanctuary)
    rect(-66, -50, -50, 50, sanctuary)
    ctx.save()
    ctx.beginPath()
    ctx.rect(pixelX(-half), pixelZ(-half), HAR_HABAYIS.size * scale, HAR_HABAYIS.size * scale)
    ctx.clip()
    ctx.beginPath()
    for (const [x, , z] of WATER_PATH) ctx.lineTo(pixelX(x), pixelZ(z))
    ctx.strokeStyle = water
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }
  if (era !== 'mishkan' && era !== 'shiloh' && era !== 'givon') building(KODESH_HAKODASHIM.interior, gold)
  const [x, , z] = ERA_LAYOUT[era].altar
  const radius = isTent(era) ? 2.5 : era === 'bayis_rishon' ? 14 : altarHalf
  const [rampHalf, head, foot] = RAMPS[era]
  mark(x - rampHalf, x + rampHalf, z + head, z + foot, '#b9a27a')
  rect(x - radius, x + radius, z - radius, z + radius, '#cb834a', '#f5d698')
  if (detailed && radius === altarHalf) {
    for (const { foot: [fx, , fz], head: [hx, , hz] } of KEVESH.sideRamps) line([[x + fx, z + fz], [x + hx, z + hz]], '#f3dfae', 1)
  }
  if (era !== 'bayis_rishon') {
    const [kx, kz] = era === 'bayis_shlishi' ? [KIYOR.position[0], KIYOR.position[2]] : [ERA_LAYOUT[era].kiyor[0], ERA_LAYOUT[era].kiyor[2]]
    disc(kx, kz, isTent(era) ? 1.6 : 2, water)
  }
  for (const { x: gx, z: gz, gate: opening } of MAP_PLACES[era]) {
    if (!opening) continue
    const [w, depth] = [opening.width / 2, 1.5]
    if (opening.along === 'x') mark(gx - depth, gx + depth, gz - w, gz + w, '#f3dfae', 2.2)
    else mark(gx - w, gx + w, gz - depth, gz + depth, '#f3dfae', 2.2)
  }
  }
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 10px system-ui'
  ctx.fillStyle = gold
  const yiUi = getLocaleContent(lang)?.minimapUi
  const [n, e, s, w] = yiUi
    ? [yiUi.compassN ?? 'צ', yiUi.compassE ?? 'מז', yiUi.compassS ?? 'ד', yiUi.compassW ?? 'מע']
    : baseLang(lang) === 'he' ? ['צ', 'מז', 'ד', 'מע'] : ['N', 'E', 'S', 'W']
  ctx.fillText(n, center, 7)
  ctx.fillText(e, size - 7, center, 12)
  ctx.fillText(s, center, size - 7)
  ctx.fillText(w, 7, center, 12)
}

/** Colour of the dot on the badge, by level of kedushah. Level 0 is outside every precinct. */
const levelColors = ['#8d9199', '#6fb0d4', '#6fcf97', '#b9d968', '#e7c35c', '#f0a04b', '#e8704f', '#d9588f']
const compassGlyph = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="m12.9 7.1-1.7 4.1-4.1 1.7 1.7-4.1z"/></svg>'

/** A magnifying glass, with a plus to come closer or a minus to see all. */
const magnifier = (close: boolean): string => `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.7 12.7 4 4M6.2 8.5h4.6${close ? '' : 'M8.5 6.2v4.6'}"/></svg>`

export class TempleMinimap {
  readonly element = document.createElement('aside')
  private readonly canvas = document.createElement('canvas')
  private readonly plan = document.createElement('canvas')
  private readonly toggle = document.createElement('button')
  private readonly label = document.createElement('span')
  private readonly toggleIcon = document.createElement('span')
  private readonly zoom = document.createElement('button')
  private readonly dot = document.createElement('i')
  private readonly pill = document.createElement('div')
  private readonly name = document.createElement('strong')
  private readonly rule = document.createElement('div')
  private readonly source = document.createElement('small')
  private lang: Lang = 'en'
  private era: TempleEraId = 'bayis_shlishi'
  private presentOnly = false
  private storyHidden = sharedStoryHidden
  private storySceneId: string | null = sharedStorySceneId
  private gazis = gazisSouth
  private rambamChoice?: Element | null
  private collapsed = false
  private close = false
  /** The place under the pointer, or the gate that was just chosen. */
  private named?: { at: Place; until: number }
  private current?: KedushahZone
  private x = 0
  private y = 0
  private z = 0
  private yaw = 0
  /** The viewer in world metres, kept so that a new amah standard moves the dot of a viewer who stands still. */
  private worldX = 0
  private worldY = 0
  private worldZ = 0
  /** `temples.scale`: 1 at 48 cm, 1.2 at 57.6 cm. */
  private amahScale = sharedAmahScale
  private lastDrawnX = NaN
  private lastDrawnZ = NaN
  private lastDrawnYaw = NaN
  private lastDrawnEra: TempleEraId | null = null
  private lastZoneX = NaN
  private lastZoneY = NaN
  private lastZoneZ = NaN
  private lastZoneEra: TempleEraId | null = null
  private lastZonePresentOnly = false
  private lastZoneStoryHidden = false
  private lastZoneStorySceneId: string | null = null
  private paintDirty = true

  constructor(private readonly onTeleport: (xAmos: number, zAmos: number) => void) {
    liveMaps.add(this)
    const style = document.createElement('style')
    style.textContent = `
      .temple-minimap { position:absolute; left:var(--hud-edge,12px); bottom:112px; width:190px;
        color:#f3ead6; background:#0b0a0de8; border:1px solid #d8b37166; border-radius:12px;
        box-shadow:0 6px 24px #0004; overflow:hidden; pointer-events:auto; font:12px/1.4 var(--font-ui,system-ui) }
      .temple-minimap:lang(he), .temple-minimap:lang(yi) { font:14px/1.35 var(--font-hebrew,serif) }
      .temple-minimap button { border:0; background:#d8b3710d; color:#e7bf75; width:100%; min-height:30px;
        cursor:pointer; font:inherit; font-weight:600; letter-spacing:.02em }
      .temple-minimap button:hover { background:#d8b37120 }
      .temple-minimap :focus-visible { outline:2px solid #e7bf75; outline-offset:-2px }
      .temple-minimap canvas:not([hidden]) { display:block; width:188px; height:188px; cursor:crosshair }
      .temple-minimap .kedushah-zone { border-top:1px solid #d8b37155; padding:8px 9px; text-align:center; text-wrap:pretty }
      .temple-minimap strong { display:block; color:#f0cb88; line-height:1.3; margin-bottom:4px; overflow-wrap:anywhere }
      .temple-minimap small { display:block; color:#c7b797; margin-top:4px; font-size:max(11px,.88em) }
      .temple-minimap[data-collapsed=true] { width:fit-content }
      .temple-minimap[data-collapsed=true] button { padding:4px 12px }
      .temple-minimap button { display:flex; align-items:center; justify-content:center; gap:5px }
      .temple-minimap [hidden] { display:none !important }
      .temple-minimap .mm-bar { display:flex }
      .temple-minimap .mm-toggle { flex:1; min-width:0; padding-inline:6px }
      .temple-minimap .mm-label { overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
      .temple-minimap .mm-toggle-icon { display:inline-grid; place-items:center; flex:none; width:18px; height:18px;
        margin-inline-start:auto; border:1px solid #d8b37155; border-radius:4px; background:#d8b37114;
        font:600 13px/1 system-ui,sans-serif; color:#f0cb88 }
      .temple-minimap[data-collapsed=true] .mm-toggle-icon { margin-inline-start:0 }
      .temple-minimap[data-compact=true] .mm-toggle { padding-inline:6px; gap:5px }
      .temple-minimap[data-compact=true][data-collapsed=true] .mm-toggle-icon { display:none }
      .temple-minimap .mm-zoom { flex:none; width:36px; padding:0; border-inline-start:1px solid #d8b37133 }
      .temple-minimap .mm-glyph { display:none; line-height:0 }
      .temple-minimap .mm-dot { display:none; flex:none; width:9px; height:9px; border-radius:50%; background:var(--zone-color,#8d9199);
        box-shadow:0 0 0 1.5px #0b0a0d, 0 0 0 2.5px #d8b37166 }
      .temple-minimap[data-collapsed=true] .mm-dot { display:inline-block }
      /* A phone folds the map into a round badge: a compass, and a dot in the colour of the precinct. */
      .temple-minimap[data-compact=true] { max-height:calc(100dvh - 24px); overflow:auto; overscroll-behavior:contain }
      .temple-minimap[data-compact=true] button { min-height:44px }
      .temple-minimap[data-compact=true] .mm-zoom { width:44px; min-width:44px; min-height:44px }
      .temple-minimap[data-compact=true][data-collapsed=true] { width:44px; height:44px; border-radius:50%; overflow:visible;
        background:#0b0a0dcc; backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px) }
      .temple-minimap[data-compact=true][data-collapsed=true] button { position:relative; width:44px; height:44px; min-width:44px; min-height:44px;
        padding:0; border-radius:50%; background:transparent }
      .temple-minimap[data-compact=true][data-collapsed=true] .mm-glyph { display:block }
      .temple-minimap[data-compact=true][data-collapsed=true] .mm-label { display:none }
      .temple-minimap[data-compact=true][data-collapsed=true] .mm-dot { position:absolute; inset-block-end:5px; inset-inline-end:5px }
    `
    this.element.className = 'temple-minimap'
    this.toggle.type = 'button'
    const glyph = document.createElement('span')
    glyph.className = 'mm-glyph'
    glyph.innerHTML = compassGlyph
    this.label.className = 'mm-label'
    this.toggleIcon.className = 'mm-toggle-icon'
    this.toggleIcon.setAttribute('aria-hidden', 'true')
    this.dot.className = 'mm-dot'
    this.toggle.className = 'mm-toggle'
    this.toggle.append(glyph, this.label, this.toggleIcon, this.dot)
    this.zoom.type = 'button'
    this.zoom.className = 'mm-zoom'
    const bar = document.createElement('div')
    bar.className = 'mm-bar'
    bar.append(this.toggle, this.zoom)
    this.pill.className = 'kedushah-zone'
    this.pill.setAttribute('role', 'status')
    this.pill.append(this.name, this.rule, this.source)
    this.canvas.tabIndex = 0
    this.canvas.setAttribute('role', 'button')
    this.element.append(style, bar, this.canvas, this.pill)
    this.toggle.addEventListener('click', this.collapse)
    this.zoom.addEventListener('click', this.magnify)
    this.canvas.addEventListener('click', this.teleport)
    this.canvas.addEventListener('pointermove', this.point)
    this.canvas.addEventListener('pointerleave', this.unpoint)
    this.canvas.addEventListener('keydown', this.move)
    this.setLanguage('en')
  }

  private readonly collapse = () => this.setCollapsed(!this.collapsed)

  /** Fold the map into its title bar, or open it. On a phone the folded map is a small round badge. */
  setCollapsed(collapsed: boolean) {
    this.collapsed = collapsed
    this.canvas.hidden = this.pill.hidden = collapsed
    this.canvas.inert = this.pill.inert = collapsed
    this.element.dataset.collapsed = String(collapsed)
    this.paintDirty = true
    this.caption()
    this.paint()
  }

  /** On a phone or small tablet the map starts folded to a badge. A larger screen gets it open. */
  setCompact(compact: boolean) {
    this.element.dataset.compact = String(compact)
    this.setCollapsed(compact)
  }

  /** Show the courts alone, or all of Har HaBayis. */
  private readonly magnify = () => {
    this.close = !this.close
    this.named = undefined
    this.plan.width = 0
    this.paintDirty = true
    this.caption()
    this.paint()
  }

  /** The place in amos under the pointer, and the named place that it points at. */
  private locate(event: MouseEvent): { x: number; z: number; near?: Place } | undefined {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return undefined
    const { x: middleX, z: middleZ, scale } = frameOf(this.era, this.close, this.presentOnly)
    const x = middleX + (event.offsetX * size / width - center) / scale
    const z = middleZ + (event.offsetY * size / height - center) / scale
    if (this.presentOnly) return { x, z }
    let near: Place | undefined
    let least = snapPixels / scale
    for (const point of MAP_PLACES[this.era]) {
      const at = point === gazisSouth ? this.gazis : point
      const away = Math.hypot(at.x - x, at.z - z)
      if (away <= least) [near, least] = [at, away]
    }
    return { x, z, near }
  }

  private readonly point = (event: PointerEvent) => {
    const near = this.locate(event)?.near
    if (near === this.named?.at && this.named?.until === Infinity) return
    this.named = near && { at: near, until: Infinity }
    this.paintDirty = true
    this.paint()
  }

  private readonly unpoint = () => {
    this.named = undefined
    this.paintDirty = true
    this.paint()
  }

  /** A click goes to the place under it. One pixel covers several amos, so a click beside a gate goes to the middle of its opening. */
  private readonly teleport = (event: MouseEvent) => {
    const spot = this.locate(event)
    if (!spot) return
    const { near } = spot
    // The arrows move the place on the map only for a viewer who came here by keyboard. After a click they go back to the walker.
    if (event.detail > 0) this.canvas.blur()
    // A finger does not hover, so the name stays for a moment after the tap.
    if (near) this.named = { at: near, until: performance.now() + 2500 }
    const { x, z } = near?.gate ? near : spot
    this.onTeleport(x, z)
  }

  private readonly move = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      if (!this.presentOnly && !isTent(this.era)) this.magnify()
      else this.onTeleport(this.named?.at.x ?? this.x, this.named?.at.z ?? this.z)
      return
    }
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft')
    const dz = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')
    if (!dx && !dz) return
    event.preventDefault()
    event.stopPropagation()
    this.onTeleport(this.x + dx * 5, this.z + dz * 5)
  }

  private caption() {
    const hebrew = baseLang(this.lang) === 'he'
    const yi = getLocaleContent(this.lang)?.minimapUi
    const name = yi
      ? (this.presentOnly ? yi.presentMapName : yi.mapName)
      : hebrew
        ? (this.presentOnly ? 'הר הבית' : 'מפת המקדש')
        : (this.presentOnly ? 'Har HaBayis' : 'Temple map')
    this.label.textContent = name
    this.toggleIcon.textContent = this.collapsed ? '+' : '−'
    // The badge has no words, so its name says where the viewer stands.
    const yiZone = this.current ? getLocaleContent(this.lang)?.minimapZones[this.current.id] : undefined
    const place = yiZone?.name ?? (this.current ? this.current[baseLang(this.lang)].name : '')
    const action = yi
      ? (this.collapsed ? yi.tapOpen : yi.tapFold)
      : hebrew ? (this.collapsed ? 'הרחבת המפה' : 'כיווץ המפה') : (this.collapsed ? 'Expand map' : 'Collapse map')
    this.toggle.setAttribute('aria-label', [name, place, action].filter(Boolean).join(' · '))
    this.toggle.title = this.toggle.getAttribute('aria-label')!
    this.toggle.setAttribute('aria-expanded', String(!this.collapsed))
    this.zoom.hidden = this.collapsed || this.presentOnly || isTent(this.era)
    this.zoom.innerHTML = magnifier(this.close)
    this.zoom.title = this.close
      ? (yi?.zoomOut ?? (hebrew ? 'הצגת כל הר הבית' : 'Show all of Har HaBayis'))
      : (yi?.zoomIn ?? (hebrew ? 'הצגת העזרה מקרוב' : 'Show the Azarah up close'))
    this.zoom.setAttribute('aria-label', this.zoom.title)
    this.canvas.setAttribute('aria-label', yi?.canvasAria ?? (hebrew ? 'בחרו נקודה במפה או השתמשו בחצים כדי לנוע' : 'Choose a point on the map or use arrow keys to travel'))
  }

  setLanguage(lang: Lang) {
    this.lang = this.element.lang = lang
    this.element.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr'
    this.caption()
    this.current = undefined
    this.plan.width = 0
    this.paintDirty = true
    this.paint()
  }

  setEra(era: TempleEraId) {
    if (this.era === era) return
    this.era = era
    this.named = undefined
    this.plan.width = 0
    this.paintDirty = true
    this.caption()
    this.paint()
  }

  /** Show only the present-day Herodian retaining enclosure and 500 × 500 amah sacred boundary. */
  setPresentOnly(on: boolean) {
    if (this.presentOnly === on) return
    this.presentOnly = on
    this.named = undefined
    this.current = undefined
    this.plan.width = 0
    this.paintDirty = true
    this.caption()
    this.paint()
  }

  setVisible(visible: boolean) {
    this.element.hidden = !visible
    if (visible) {
      this.paintDirty = true
      this.paint()
    }
  }

  /** Reflect a story that temporarily hides the standing Temple (e.g. Aravnah's threshing floor or Churban). */
  setStoryTempleHidden(hidden: boolean, sceneId: string | null = null) {
    if (this.storyHidden === hidden && this.storySceneId === sceneId) return
    this.storyHidden = hidden
    this.storySceneId = hidden ? sceneId : null
    this.current = undefined
    this.paintDirty = true
    this.caption()
    this.paint()
  }

  /** Three.js camera yaw about +Y, with zero facing north (−Z). */
  update(cameraMeters: { x: number; y: number; z: number }, yawRad: number) {
    this.worldX = cameraMeters.x
    this.worldY = cameraMeters.y
    this.worldZ = cameraMeters.z
    this.yaw = yawRad
    this.place()
    this.paint()
  }

  /** The scale of the drawn Temple (`temples.scale`). The dot reads the viewer in canonical Temple amos. */
  setAmahScale(scale: number) {
    if (!(scale > 0) || scale === this.amahScale) return
    this.amahScale = scale
    this.paintDirty = true
    this.place()
    this.paint()
  }

  private place() {
    const [x, y, z] = worldMetersToTempleAmos(this.worldX, this.worldY, this.worldZ, this.amahScale)
    this.x = x
    this.y = y
    this.z = z
  }

  private paint() {
    if (this.element.hidden) return
    const frame = frameOf(this.era, this.close, this.presentOnly)
    const [x, z] = [this.x - frame.x, this.z - frame.z]
    const fit = Math.min(frame.scale, (center - 19) / Math.max(Math.abs(x), Math.abs(z), 1))
    const eraChanged = this.era !== this.lastDrawnEra
    const posYawDirty = eraChanged
      || !Number.isFinite(this.lastDrawnX)
      || Math.hypot(x - this.lastDrawnX, z - this.lastDrawnZ) * fit >= 0.35
      || Math.abs(Math.atan2(Math.sin(this.yaw - this.lastDrawnYaw), Math.cos(this.yaw - this.lastDrawnYaw))) >= 0.025
    const namedExpired = Boolean(!this.presentOnly && this.named && performance.now() > this.named.until)
    const zoneMoved = this.paintDirty
      || this.era !== this.lastZoneEra
      || this.presentOnly !== this.lastZonePresentOnly
      || this.storyHidden !== this.lastZoneStoryHidden
      || this.storySceneId !== this.lastZoneStorySceneId
      || !Number.isFinite(this.lastZoneX)
      || Math.hypot(this.x - this.lastZoneX, this.z - this.lastZoneZ) >= 0.1
      || Math.abs(this.y - this.lastZoneY) >= 0.1
    if (!this.paintDirty && !zoneMoved && !posYawDirty && !namedExpired) return
    if (zoneMoved) {
      this.lastZoneX = this.x
      this.lastZoneY = this.y
      this.lastZoneZ = this.z
      this.lastZoneEra = this.era
      this.lastZonePresentOnly = this.presentOnly
      this.lastZoneStoryHidden = this.storyHidden
      this.lastZoneStorySceneId = this.storySceneId
      const zone = this.storyHidden
        ? (this.storySceneId?.startsWith('aravnah_') ? preTempleFloor : templeRuins)
        : this.presentOnly
          ? (pointInPolygon(this.x, this.z, HERODIAN_AMOS.perimeter) ? presentInside : presentOutside)
          : getKedushahZone(this.x, this.z, this.era, this.y)
      // The dot of the badge follows the viewer even while the map is folded.
      if (zone !== this.current) {
        this.current = zone
        this.paintDirty = true
        const display = zone[baseLang(this.lang)]
        const yiZone = getLocaleContent(this.lang)?.minimapZones[zone.id]
        const yiEntry = getLocaleContent(this.lang)?.minimapUi.entryPrefix
        this.pill.dataset.zone = zone.id
        this.pill.dataset.level = String(zone.level)
        this.element.style.setProperty('--zone-color', levelColors[zone.level] ?? levelColors[0]!)
        this.name.textContent = yiZone?.name ?? display.name
        const ruleText = yiZone?.entryRule ?? display.entryRule
        this.rule.textContent = this.presentOnly
          ? ruleText
          : (yiEntry ?? (baseLang(this.lang) === 'he' ? 'כניסה · ' : 'Entry · ')) + ruleText
        this.source.textContent = display.source
        this.caption()
      }
    }
    if (this.collapsed) return
    if (namedExpired) {
      this.named = undefined
      this.paintDirty = true
    }
    if (!this.paintDirty && !posYawDirty) return
    if (!this.presentOnly && this.era === 'bayis_sheni') {
      // The HUD replaces its choice buttons when the language changes.
      if (!this.rambamChoice?.isConnected) {
        this.rambamChoice = this.element.parentElement?.querySelector('[data-shittah="sheniChambersOrder"][data-option="1"]')
      }
      const gazis = this.rambamChoice?.getAttribute('aria-pressed') === 'true' ? gazisNorth : gazisSouth
      if (gazis !== this.gazis) {
        this.gazis = gazis
        this.named = undefined
        this.plan.width = 0
        this.paintDirty = true
      }
    }
    const pixels = Math.round(size * (window.devicePixelRatio || 1))
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    if (this.plan.width !== pixels) {
      this.canvas.width = this.canvas.height = this.plan.width = this.plan.height = pixels
      const plan = this.plan.getContext('2d')
      if (!plan) return
      plan.scale(pixels / size, pixels / size)
      drawPlan(plan, this.era, this.lang, this.close, this.gazis, this.presentOnly)
      ctx.scale(pixels / size, pixels / size)
      this.paintDirty = true
    }
    this.lastDrawnX = x
    this.lastDrawnZ = z
    this.lastDrawnYaw = this.yaw
    this.lastDrawnEra = this.era
    this.paintDirty = false
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(this.plan, 0, 0, size, size)
    ctx.save()
    ctx.translate(center + x * fit, center + z * fit)
    ctx.rotate(-this.yaw - Math.PI / 2)
    const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 25)
    cone.addColorStop(0, '#ffe09bc9')
    cone.addColorStop(1, '#e2b65a10')
    ctx.fillStyle = cone
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 25, -0.5, 0.5)
    ctx.fill()
    const halo = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 8.5)
    halo.addColorStop(0, '#d8b37199')
    halo.addColorStop(1, '#d8b37100')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2)
    ctx.fillStyle = '#fff1b0'
    ctx.fill()
    ctx.lineWidth = 1.3
    ctx.strokeStyle = '#59370d'
    ctx.stroke()
    ctx.restore()
    if (!this.presentOnly && this.named) this.nameTag(ctx, this.named.at, frame)
  }

  /** A ring round the place, and its name at the foot of the map, or at the head when the place is at the foot. */
  private nameTag(ctx: CanvasRenderingContext2D, at: Place, frame: Frame) {
    const [x, y] = [center + (at.x - frame.x) * frame.scale, center + (at.z - frame.z) * frame.scale]
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, 2 * Math.PI)
    ctx.strokeStyle = '#fff1b0'
    ctx.lineWidth = 1.2
    ctx.stroke()
    const top = y > size - 34 ? 0 : size - 17
    ctx.fillStyle = '#0b0a0df0'
    ctx.fillRect(0, top, size, 17)
    ctx.font = baseLang(this.lang) === 'he' ? '600 12px system-ui' : '600 11px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f0cb88'
    const yiKey = YI_PLACE_KEY[at.en]
    const label = (yiKey ? getLocaleContent(this.lang)?.minimapUi[yiKey] : undefined) ?? at[baseLang(this.lang)]
    ctx.fillText(label, center, top + 9, size - 8)
  }

  dispose() {
    liveMaps.delete(this)
    this.toggle.removeEventListener('click', this.collapse)
    this.zoom.removeEventListener('click', this.magnify)
    this.canvas.removeEventListener('click', this.teleport)
    this.canvas.removeEventListener('pointermove', this.point)
    this.canvas.removeEventListener('pointerleave', this.unpoint)
    this.canvas.removeEventListener('keydown', this.move)
    this.element.remove()
    this.canvas.width = this.plan.width = 0
  }
}

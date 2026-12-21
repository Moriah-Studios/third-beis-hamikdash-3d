import type { CertaintyLevel } from './certainty'
import type { TempleEraId } from './eras'
import { HAR_HABAYIS_SOURCE_ENTRIES } from './harHabayisLife'
import { ARCHAEOLOGY_EXPANSION_ENTRIES } from './archaeologyExpansion'
import {
  ARCHAEOLOGY_CATEGORY,
  CHAPTER_SOURCES,
  SOURCE_CATEGORIES,
  SOURCE_INDEX,
  SOURCE_INDEX_MAP,
  TORAH_SOURCE_CATEGORIES,
  isArchaeologySource,
  registerFullSources,
} from './sourcesIndex'
import type {
  SourceCategory,
  SourceEntry,
  SourceFocusAmos,
  SourceHebrew,
  SourceSubDetail,
  TorahCitation,
} from './sourcesIndex'

export {
  ARCHAEOLOGY_CATEGORY,
  CHAPTER_SOURCES,
  SOURCE_CATEGORIES,
  TORAH_SOURCE_CATEGORIES,
  isArchaeologySource,
}
export type {
  SourceCategory,
  SourceEntry,
  SourceFocusAmos,
  SourceHebrew,
  SourceSubDetail,
  TorahCitation,
}

const cite = (work: string, ref: string, note: string): TorahCitation => ({ work, ref, note })
const book = (work: string) => (ref: string, note: string) => cite(work, ref, note)
const vision = book('Yechezkel')
const ex = book('Shmos')
const kings = book('Melachim I')
const chronicles = book('Divrei HaYamim II')
const yoma = book('Mishnah Yoma')
const middos = book('Mishnah Middos')
const tamid = book('Mishnah Tamid')
const house = book('Rambam, Hilchos Beis HaBechirah')
const peirushMiddos = book('Rambam, Peirush HaMishnayos, Middos')
const vessels = book('Rambam, Hilchos Klei HaMikdash')
const daily = book('Rambam, Hilchos Temidin UMusafin')
const bavli = (tractate: string, ref: string, note: string) => cite('Bavli ' + tractate, ref, note)
const detail = (label: string, citations: readonly TorahCitation[], dimension?: string, hebrew?: string): SourceSubDetail =>
  ({ label, citations, dimension, hebrew })

type Focus = NonNullable<SourceEntry['focusAmos']>
const view = (pos: Focus['pos'], target: Focus['target'], fov = 50): Focus => ({ pos, target, fov })

// Compare the STONES array in kohanim.ts. Keep mineral guesses separate from the tribal tradition.
const stones = [
  ['Odem', 'אודם', 'ruby', 'Reuven', 'ראובן'],
  ['Pitdah', 'פטדה', 'topaz', 'Shimon', 'שמעון'],
  ['Bareket', 'ברקת', 'emerald', 'Levi', 'לוי'],
  ['Nofech', 'נופך', 'carbuncle', 'Yehudah', 'יהודה'],
  ['Sapir', 'ספיר', 'sapphire', 'Yissachar', 'יששכר'],
  ['Yahalom', 'יהלום', 'diamond', 'Zevulun', 'זבולון'],
  ['Leshem', 'לשם', 'jacinth', 'Dan', 'דן'],
  ['Shevo', 'שבו', 'agate', 'Naftali', 'נפתלי'],
  ['Achlamah', 'אחלמה', 'amethyst', 'Gad', 'גד'],
  ['Tarshish', 'תרשיש', 'beryl', 'Asher', 'אשר'],
  ['Shoham', 'שהם', 'onyx', 'Yosef', 'יוסף'],
  ['Yashfeh', 'ישפה', 'jasper', 'Binyamin', 'בנימין'],
] as const

const stoneDetails = stones.map(([name, hebrew, mineral, tribe, tribeHe], i) => {
  const row = Math.floor(i / 3)
  const column = i % 3 + 1
  return detail(`Row ${row + 1}, stone ${column} · ${name} (${mineral}?) · ${tribe}`, [
    ex(`28:${17 + row}`, `Names ${name} in position ${column} of this row.`),
    cite('Rabbeinu Bachya on Shmos', '28:15:1', `Pairs ${name} with ${tribe} in the engraving sequence.`),
  ], undefined, hebrew + ' · ' + tribeHe)
})

const breeches = detail('Michnasayim · linen breeches', [
  ex('28:42–43', 'Cover the body from the waist to the thighs under the outer garments.'),
  vessels('8:18', 'Describes the cut for both ranks. The scene lists this hidden layer in the wardrobe.'),
])
const tunic = detail('Kesones Tashbetz · patterned tunic', [
  ex('28:39–40', 'Specifies fine linen for the patterned tunic and tunics for the sons of Aharon.'),
  vessels('8:16–17', 'Describes the check weave, ankle length and sleeves to the wrists for both ranks.'),
])
const sash = detail('Avnet · embroidered sash', [
  ex('39:29', 'Combines fine linen with techeiles, argaman and scarlet in embroidery.'),
  vessels('8:1–2', 'Describes the ordinary sash and the corresponding sash among the gold garments.'),
])

const archaeologicalContext = {
  level: 'reconstruction',
  en: 'Archaeological Context. The finds illustrate the period. Torah and Chazal govern the measures of the Mikdash.',
  he: 'הקשר ארכאולוגי. הממצאים ממחישים את התקופה. מידות המקדש נקבעות על פי התורה וחז״ל.',
} as const

/** The entries whose Hebrew is in i18n.ts. Their ids, citations and details must match it one for one. */
export const SOURCE_ENTRIES: readonly SourceEntry[] = [
  {
    id: 'siloam_first_temple_dam', era: 'bayis_rishon', category: 'archaeology',
    titleEn: 'First Temple Siloam Dam · Archaeological Context',
    titleHe: 'סכר השילוח מימי הבית הראשון · רקע ארכיאולוגי',
    dimension: 'About 12 m high, over 8 m thick, at least 21 m exposed',
    summary: 'A monumental masonry dam impounded water at the southern end of the Tyropoeon Valley. Radiocarbon analysis places construction around 805–795 BCE, in the time of Yoash or Amatzyah. The dam collected runoff and redirected spring water. The Givati channel may have fed this reservoir. In Bayis Rishon the 3D scene displays both this excavated lower Siloam Dam at the southern valley mouth and an inner walled City of David reservoir (Berechah HaElyonah / HaYeshanah, Yeshayahu 22:9–11) higher up the ridge.',
    citations: [
      cite('Regev et al., Proceedings of the National Academy of Sciences', '2025', 'Article e2510396122. Radiocarbon dates derive from short-lived plant material embedded in construction mortar.'),
      cite('Yeshayahu', '22:9–11', 'The lower pool and a reservoir between two walls provide thematic context for Jerusalem’s waterworks.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The excavated dam and its dating are documented. The full span, masonry profile, sluice and basin shown here are interpretive.',
      he: 'הקשר ארכאולוגי. הסכר שנחשף ותיארוכו מתועדים. האורך המלא, צורת הבנייה, המגלש והמאגר מוצגים כשחזור משוער.',
    },
  },
  {
    id: 'pilgrimage_road_measures', era: 'bayis_sheni', category: 'archaeology',
    titleEn: 'Pilgrimage Road Measuring Table and Drain · Archaeological Context',
    titleHe: 'שולחן המידות ותעלת הניקוז בדרך עולי הרגל · רקע ארכיאולוגי',
    summary: 'Two deep conical cavities in a limestone table drained through small holes to check liquid volume. These measures are distinct from First Temple beka weights. Ronny Reich suggested a market inspector worked nearby. The Lower Plaza measured about 15 × 30.7 m, with a 3.5 m side street from the northwest. Stone covers with two lifting holes gave access to the drain beneath the street.',
    citations: [
      cite('Israel Antiquities Authority measuring-table announcement', '2020', 'Plugging a cavity outlet allowed it to be filled, then drained into a vessel to check its volume.'),
      cite('Israel Antiquities Authority drainage excavations', '2011', 'The excavators suggested that the gold bell belonged to a high official’s garment. Its association with a Kohen Gadol remains unverified.'),
      cite('IAA, Stepped Street', '25046, 26183', 'The excavators recorded a 0.53 × 0.60 m cover, the Lower Plaza and its side street.'),
      cite('City of David wet-sifting report', '2018', 'The First Temple stone weight came from wet-sifted excavation fill from beneath Robinson’s Arch.'),
      cite('Vayikra', '19:35–36', 'Torah requires honest weights and measures.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The cutaway, table supports and placement are interpretive. The display illustrates the drainage system and does not locate the exact findspots.',
      he: 'הקשר ארכאולוגי. החתך, רגלי השולחן ומיקומם משוערים. התצוגה ממחישה את מערכת הניקוז, ומקומות הגילוי המדויקים אינם מסומנים.',
    },
  },
  {
    id: 'pilgrimage_road_podium', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Stepped Podium on the Pilgrimage Road · Archaeological Context', titleHe: 'הבימה המדורגת בדרך עולי הרגל · רקע ארכיאולוגי',
    summary: 'Against the eastern retaining wall stood a podium of hard pink limestone (mizzi ahmar). Its top slab measured 0.25 × 0.90 × 1.35 m. Two steps descended north, three west and four south. Its function is unknown.',
    citations: [
      cite('IAA, Stepped Street', '25046', 'The steps rise 0.25–0.30 m and run 0.31–0.38 m. The model shifts the podium along the street to clear the stalls.'),
    ],
  },
  {
    id: 'palatial_mansion', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Palatial Mansion and the Burnt House · Archaeological Context', titleHe: 'בית המידות והבית השרוף · רקע ארכיאולוגי',
    summary: 'Nahman Avigad uncovered a mansion of about 600 m² in the Herodian Quarter. A rosette mosaic adorned the vestibule beside a stuccoed reception room. The cutaway shows a reconstructed courtyard and one of four mikva’os. The owner is unknown.',
    citations: [
      cite('Nahman Avigad, Jewish Quarter excavations', '1969–1983', 'A weight reading “Bar Kathros” came from the separate Burnt House. A movable weight alone cannot establish who lived there.'),
      bavli('Pesachim', '57a', 'Background on the priestly house of Kathros. The passage identifies neither building.'),
    ],
  },
  {
    id: 'upper_city_houses', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Upper City Mansions and Xystus Terrace · Archaeological Context', titleHe: 'בתי העיר העליונה ורחבת הקסיסטוס · רקע ארכיאולוגי',
    summary: 'On the Western Hill, rooms opened onto courtyards in large stone houses. The model reconstructs colonnaded courts and the Xystus terrace near the crossing to Har HaBayis. The roofs and street plan are illustrative.',
    citations: [
      cite('Nahman Avigad, Jewish Quarter excavations', '1969–1983', 'Excavated residences inform the courtyard plans.'),
      cite('Josephus, Wars', '2.16.3', 'Describes the Xystus and the Hasmonean palace.'),
    ],
  },
  {
    id: 'kidron_tombs', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Kidron Monuments and Bnei Chezir · Archaeological Context', titleHe: 'מצבות הקדרון וקבר בני חזיר · רקע ארכיאולוגי',
    summary: 'Yad Avshalom and the Tomb of Zechariah bear traditional names that do not establish who was buried there. Between them, a three-line Hebrew inscription identifies the Bnei Chezir family as כהנים מבני חזיר, priests of the sons of Chezir.',
    citations: [
      cite('Nahman Avigad, Kidron monuments', '1954', 'Two 3 m columns stand about 6 m above the cliff base. The lettering and line breaks are reconstructed for legibility.'),
      cite('Divrei HaYamim I', '24:15', 'Chezir is the seventeenth priestly division. The verse gives background to the family name.'),
    ],
  },
  {
    id: 'jerusalem_citadel_reservoirs', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Western Citadel, Breichas Yisrael and Har HaZeisim · Archaeological Context', titleHe: 'המצודה המערבית, בריכת ישראל והר הזיתים · רקע ארכיאולוגי',
    summary: 'Hippicus, Phasael and Mariamne guarded Herod’s western citadel. Breichas Yisrael was a large reservoir north of Har HaBayis. The olive presses and pilgrim tents on Har HaZeisim illustrate hillside activity. Their sites are conjectural.',
    citations: [
      cite('Josephus, Wars', '5.4.3', 'Describes the three towers and their massive bases. The model reconstructs their upper storeys.'),
    ],
  },
  {
    id: 'eitam_lower_aqueduct', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Ein Eitam and the Lower Aqueduct · Archaeological Context', titleHe: 'עין עיטם ואמת המים התחתונה · רקע ארכיאולוגי',
    summary: 'The Lower Aqueduct brought water from the region of Ein Eitam towards Har HaBayis. Its excavated channel was 0.40–0.58 m wide. The final approach across the bridge is reconstructed.',
    citations: [
      cite('IAA, Lower Aqueduct', '8547', 'The excavated channel descended gradually towards Jerusalem.'),
      bavli('Yoma', '31a', 'The discussion of the elevation of Ein Eitam gives background to the water supply.'),
    ],
  },
  {
    id: 'broad_wall', era: 'bayis_rishon', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Chizkiyahu’s Broad Wall and the Mishneh · Archaeological Context', titleHe: 'החומה הרחבה של חזקיהו ורובע המשנה · רקע ארכיאולוגי',
    summary: 'Nahman Avigad exposed 65 m of a 7 m thick Iron Age wall on the Western Hill, preserved up to 3.3 m high. Traditionally attributed to Chizkiyahu, it is shown with a reconstructed circuit and a late-monarchy quarter identified here with the Mishneh.',
    citations: [
      cite('Nahman Avigad, Jewish Quarter excavations', '1969–1983', 'The excavated stretch anchors the model. Its original height, the connecting walls and the houses are illustrative.'),
      cite('Regev and colleagues, Jerusalem radiocarbon study', '2024', 'Evidence for earlier expansion westward, possibly under Uziyahu, leaves the date of this wall open.'),
      cite('Yeshayahu', '22:10', 'Houses in Jerusalem are dismantled to fortify the wall.'),
      chronicles('32:5', 'Chizkiyahu strengthens the fortifications and builds another wall outside.'),
      cite('Nechemyah', '3:8', 'The account of repairs names the broad wall. These verses do not date the excavated section.'),
      cite('Melachim II', '22:14', 'Chuldah lived in the Mishneh in Jerusalem. The verse gives no boundaries.'),
    ],
  },
  {
    id: 'soreg_warning_stone', era: 'bayis_sheni', category: 'archaeology',
    titleEn: 'Soreg Warning Inscription in Greek · Archaeological Context',
    titleHe: 'כתובת האזהרה של הסורג ביוונית · רקע ארכיאולוגי',
    summary: 'Stones set along the balustrade warned in Greek that no foreigner may pass the fence and enclosure around the Sanctuary, and that whoever is caught bears the blame for the death that follows. One complete stone and one fragment survive, both in Greek. Josephus also mentions stones in Latin letters; none has been found.',
    citations: [
      middos('2:3', 'The Soreg, ten tefachim high, stood inside the Temple Mount. The Greek kings breached it in thirteen places.'),
      cite('Mishnah Keilim', '1:8', 'The Chel is holier than the Temple Mount, for non-Jews and those impure through the dead may not enter it.'),
      cite('Josephus, Wars', '5.5.2', 'Pillars along the balustrade gave the law of purity, some in Greek and some in Latin letters.'),
      cite('Temple Warning inscription, complete stone', '1871', 'Found by Clermont-Ganneau; now in the Istanbul Archaeology Museums.'),
      cite('Temple Warning inscription, fragment', '1935–36', 'Found by J. H. Iliffe outside the Lions’ Gate; now in the Israel Museum.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The Greek text is documented. The block’s proportions, drafting and the fragment’s outline in the studio are illustrative.',
      he: 'הקשר ארכאולוגי. הנוסח היווני מתועד. היחסים של הגוש, הסיתות וקווי המתאר של השבר בסטודיו להמחשה.',
    },
  },
  {
    id: 'shiloach_inscription', era: 'bayis_rishon', category: 'archaeology',
    titleEn: 'Shiloach Tunnel Inscription · Archaeological Context',
    titleHe: 'כתובת נקבת השילוח · רקע ארכיאולוגי',
    summary: 'Six lines in Ktav Ivri on the wall of the tunnel that brings the Gichon spring to the Shiloach pool tell how two teams of hewers cut toward each other, heard each other’s voices through the rock and met axe upon axe. The water then flowed 1,200 amos from the spring to the pool, under 100 amos of rock. The verses tell that Chizkiyahu brought the water into the city.',
    citations: [
      cite('Melachim II', '20:20', 'Chizkiyahu made the pool and the conduit and brought the water into the city.'),
      chronicles('32:30', 'Chizkiyahu stopped the upper outlet of the waters of Gichon and brought them straight down to the west of the City of David.'),
      cite('Shiloach tunnel inscription', '1880', 'Found on the tunnel wall and cut out in 1890; now in the Istanbul Archaeology Museums. The text is read from casts made before it was removed.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The six lines are documented; letters lost at the breaks are left blank. The panel size, frame and pickaxes in the studio are illustrative.',
      he: 'הקשר ארכאולוגי. שש השורות מתועדות; אותיות שאבדו בשברים נשארו ריקות. מידות המשטח, המסגרת והמכושים בסטודיו להמחשה.',
    },
  },
  {
    id: 'beqa_weight', era: 'bayis_rishon', category: 'archaeology',
    titleEn: 'Beqa Stone Weight · Archaeological Context',
    titleHe: 'משקולת בקע · רקע ארכיאולוגי',
    summary: 'A small domed First Temple weight is inscribed בקע in mirror-image Ktav Ivri. It was found in wet-sifted fill from the drainage channel beneath Robinson’s Arch, so it has no stratigraphic context. Its measured weight is not given here. Half of a shekel of 11.33 g is about 5.7 g, which is arithmetic, not a measurement.',
    citations: [
      ex('38:26', 'A beqa a head, half a shekel by the holy shekel, for everyone who was counted.'),
      ex('30:13', 'Each person counted gives half a shekel by the holy shekel.'),
      cite('City of David wet-sifting report', '2018', 'Announced in 2018: a volunteer found the weight while wet-sifting fill from beneath Robinson’s Arch. The announcement gives the shekel as 11.33 g.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The inscription and the findspot of the fill are documented. Size, stone colour and form in the studio are illustrative, and the weight in grams is derived by arithmetic.',
      he: 'הקשר ארכאולוגי. הכתובת ומקום העפר שבו נמצאה מתועדים. הגודל, גוון האבן והצורה בסטודיו להמחשה, והמשקל בגרמים נגזר בחשבון.',
    },
  },
  {
    id: 'tyropoeon_gold_bell', era: 'bayis_sheni', category: 'archaeology',
    titleEn: 'Gold Bell from the Drainage Channel · Archaeological Context',
    titleHe: 'פעמון הזהב מתעלת הניקוז · רקע ארכיאולוגי',
    summary: 'A small gold bell with a loop, announced in 2011, was found in the drainage channel beneath the main street at the foot of the Temple Mount. The excavators suggest it was sewn on the garment of a high Jerusalem official. They state that it cannot be known whether it belonged to a Kohen Gadol, though the possibility is not ruled out.',
    citations: [
      ex('28:33–35', 'Gold bells between the pomegranates on the hem of the Me’il, so that its sound is heard when Aharon enters the Sanctuary.'),
      cite('Israel Antiquities Authority drainage excavations', '2011', 'Eli Shukron and Ronny Reich report the bell and suggest a high official’s garment. A link to the Kohen Gadol is possible but not proven.'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Archaeological Context. The find and its findspot are documented. Size, alloy, wall thickness and clapper in the studio are illustrative.',
      he: 'הקשר ארכאולוגי. הממצא ומקום מציאתו מתועדים. הגודל, ההרכב, עובי הדופן והעינבל בסטודיו להמחשה.',
    },
  },
  {
    id: 'shiloh_archaeology', era: 'shiloh', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Tel Shiloh · Archaeological Context', titleHe: 'תל שילה · רקע ארכיאולוגי',
    summary: 'The Danish expedition led by Hans Kjær (1926–32) and Israel Finkelstein’s team (1981–84) explored Tel Shiloh. A Middle Bronze Age wall with a sloping glacis survived to a height of about 7.3 m and a width of up to 5.5 m. Later finds include an Iron Age I pillared building, collar-rim storage jars, more than twenty rock-cut silos and an eleventh-century BCE destruction layer.',
    citations: [
      cite('Finkelstein, Bunimovitz and Lederman, Shiloh', '1993', 'Storage jars and silos help us picture how the settlement kept its provisions.'),
      cite('Shmuel I', '1–4', 'Elkanah’s family went up to Shiloh each year. Shmuel served there under Eli.'),
      bavli('Zevachim', '118a–b', 'At Shiloh the Mishkan curtains covered a house of stone, the Beis Avanim.'),
    ],
    reconciliation: 'These finds give context for the Beis Avanim. Erosion has exposed bedrock on the summit, leaving the exact footprint of the Mishkan unconfirmed.',
  },
  {
    id: 'shiloh_tel_archaeology', era: 'shiloh', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Tel Shiloh (Khirbet Seilun) · Site & Excavated Perimeter', titleHe: 'תל שילה (חירבת סילון) · האתר והביצורים החפורים',
    dimension: '32.0558° N, 35.2896° E · ~22–28 m above valleys',
    summary: 'Situated at Khirbet Seilun (32.0558° N, 35.2896° E), Tel Shiloh occupies a prominent oval tell rising roughly 18–26 m above Wadi Seilun on the east, the broad Shiloh Valley on the south, and the western slope toward the Beis-El–Shechem highway, linked northward by a narrow saddle to the Efrayim / Levonah ridge. Excavations by the Danish expedition (1926–32), Israel Finkelstein (1981–84), and ABR / Scott Stripling (2017–25) exposed the massive Middle Bronze IIIB / Iron Age I cyclopean perimeter retaining wall with battered glacis, Area C pillared storage rooms (Buildings 335 and 312) packed with collared-rim pithoi, and Iron Age I kosher sacrificial bone deposits.',
    citations: [
      cite('Shoftim', '21:19–21', 'Shiloh sits north of Beis El, east of the highway ascending to Shechem, and south of Levonah, bordered by vineyards.'),
      cite('Kjær & Holm-Nielsen, Danish Excavations at Shiloh', '1926–1932', 'Documented the perimeter fortifications and northern summit plateau of Khirbet Seilun.'),
      cite('Finkelstein, Bunimovitz and Lederman, Shiloh', '1993', 'Excavated the massive cyclopean retaining wall, glacis, and Area C Iron Age I pillared storage buildings (335 / 312) holding collared-rim pithoi.'),
      bavli('Zevachim', '118a–b', 'At Shiloh the Mishkan curtains covered a stone-walled Sanctuary without a wood or stone roof, visible from surrounding slopes.'),
    ],
    reconciliation: 'Archaeological findings inform the real-world topography and excavated perimeter context of Tel Shiloh; per repository policy, they complement and never override primary Torah and Chazal accounts of the Beis Avanim.',
  },
  {
    id: 'house_of_bullae', era: 'bayis_rishon', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'House of Bullae · Archaeological Context', titleHe: 'בית הבולות · רקע ארכיאולוגי',
    summary: 'The fire that destroyed Jerusalem in 586 BCE hardened 51 clay sealings in the House of Bullae, excavated by Yigal Shiloh in Area G of the City of David. One names Gemaryahu ben Shafan, most probably the official mentioned by Yirmiyahu.',
    citations: [
      cite('Yigal Shiloh, City of David', '1978–1985', 'Clay impressions once secured documents that have since perished.'),
      cite('Yirmiyahu', '36:10–12', 'Baruch read the scroll in the chamber of Gemaryahu son of Shafan.'),
      cite('Yirmiyahu', '38:1', 'Two sealings found nearby bear names matching Yehuchal and Gedalyahu.'),
      cite('Melachim II', '23:11', 'A sealing found at Givati in 2018 and announced in 2019 names Nathan-Melech, servant of the king, possibly the official of Yoshiyahu.'),
      cite('Hebrew University Ophel excavations', '2009', 'Eilat Mazar’s team found a sealing naming Chizkiyahu son of Achaz, king of Judah. Announced in 2015, it is presented here in text alone.'),
    ],
  },
  {
    id: 'jerusalem_stone_vessels', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Chalk Vessels of Jerusalem · Archaeological Context', titleHe: 'כלי אבן הקירטון בירושלים · רקע ארכיאולוגי',
    summary: 'From the first century BCE through 70 CE, workshops around Jerusalem, including Mount Scopus and Hizma, produced chalk vessels. In February 2026 the Israel Antiquities Authority documented a massive 4,000–5,000 m² pillared underground chalk vessel and ossuary workshop cave at Ras Tamim on Mount Scopus along the Jericho pilgrimage road. The abundance of these kelei even in homes suggests widespread observance of the laws of taharah.',
    citations: [
      cite('Yitzhak Magen, The Stone Vessel Industry', '2002', 'Workshops near Jerusalem supplied locally worked chalk vessels.'),
      cite('Israel Antiquities Authority, Mount Scopus Ras Tamim Survey', '2026', 'Documents the 4,000–5,000 m² underground chalk vessel and unfinished ossuary workshop cave along the ancient eastern pilgrimage route.'),
      cite('Mishnah Keilim', '10:1', 'Stone vessels with a tight seal protect their contents from impurity in a tent with a corpse.'),
      cite('Rambam, Hilchos Keilim', '1:6', 'Stone vessels themselves do not contract ritual impurity.'),
    ],
  },
  {
    id: 'western_stone_tunnel', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Western Stone · Archaeological Context', titleHe: 'האבן המערבית · רקע ארכיאולוגי',
    summary: 'The Western Stone in the great course of the Western Wall Tunnel has an exposed face of 13.55 × 3.3 m. Radar measurements in 2006 suggested a mass of 250–300 tonnes. Earlier estimates of about 550–600 tonnes assumed a deeper block.',
    citations: [
      cite('Dan Bahat, The Jerusalem Western Wall Tunnel', '2013', 'Bahat excavated and documented the masonry exposed along the tunnel.'),
      bavli('Bava Basra', '4a', 'The account of Herod’s rebuilding describes courses of fine stone.'),
      bavli('Sukkah', '51b', 'The Sages recall the exceptional beauty of Herod’s building.'),
    ],
  },
  {
    id: 'magdala_stone', era: 'bayis_sheni', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'Magdala Stone · Archaeological Context', titleHe: 'אבן מגדל · רקע ארכיאולוגי',
    dimension: 'About 0.6 × 0.5 × 0.4 m',
    summary: 'In 2009 an Israel Antiquities Authority team including Dina Avshalom-Gorni uncovered this limestone block at Migdal in the Galilee. Dated before 70 CE, it bears a seven-branched Menorah beneath an arch between two amphorae. A six-petal rosette crowns the top and arcades line the sides.',
    citations: [
      cite('Mordechai Aviam, The Decorated Stone from the Synagogue at Migdal', '2013', 'Aviam reads the motif beneath the Menorah as the Golden Altar.'),
      ex('25:31–40', 'Six branches emerge from the central shaft, three on each side.'),
      bavli('Menachos', '28b', 'The discussion sets out the arrangement of the branches and ornaments.'),
      house('3:1–10', 'The Rambam describes the Menorah and its construction.'),
    ],
    reconciliation: 'The suggestion that the carver saw the Temple firsthand is a scholarly hypothesis. This relief cannot settle the machlokes over straight or curved Menorah branches.',
  },
  {
    id: 'givati_first_temple_channel', era: 'bayis_rishon', category: 'archaeology',
    titleEn: 'Givati Royal Water Channel · Archaeological Context',
    titleHe: 'תעלת המים המלכותית בחניון גבעתי · רקע ארכיאולוגי',
    dimension: 'About 1.1 m high × 1.2 m wide · 156 m documented',
    summary: 'Excavations at Givati Parking Lot traced a covered stone rainwater channel down the Tyropoeon Valley. Plastered side drains served buildings in a wealthy quarter. The channel dates to the early eighth century BCE or earlier, around the reigns of Yoash and Amatzyah. A reservoir near Shiloach, whose dam was dated to 805–795 BCE, is a proposed destination.',
    citations: [
      cite('Israel Antiquities Authority and Tel Aviv University', '2026', 'Nearby elite buildings yielded the bullae of Nathan-Melech and Ikar son of Matanyahu, fire-charred ivory furniture inlays, arrowheads and storage jars with traces of vanilla-flavored wine.'),
      cite('Melachim II', '12', 'Yoash oversees repairs to the House of Hashem.'),
      cite('Melachim II', '23:11', 'The verse names Nathan-Melech, a royal official in Yoshiyahu’s day. The nearby bulla reads “Nathan-Melech, servant of the king.”'),
    ],
    certainty: {
      level: 'reconstruction',
      en: 'Excavation documents the channel and finds. The shortened route, exposed section and courtyard house are interpretive reconstructions.',
      he: 'החפירה מתעדת את התעלה ואת הממצאים. התוואי המקוצר, הקטע החשוף ומבנה החצר הם שחזור להמחשה.',
    },
    focusAmos: view([-55, -38, 353], [-77, -49, 333]),
  },
  {
    id: 'givati_first_temple_moat', era: 'bayis_rishon', category: 'archaeology',
    certainty: archaeologicalContext,
    titleEn: 'First Temple Rock-Cut Defensive Moat (Givati) · Archaeological Context',
    titleHe: 'החפיר החצוב מימי בית ראשון (חניון גבעתי) · רקע ארכיאולוגי',
    dimension: 'At least 9 m deep × 30 m wide · 70 m east–west documented',
    focusAmos: view([-75, -71, 808], [8, -119, 712], 50),
    summary: 'Published by Yuval Gadot, Efrat Bocher, Liora Freud and Yiftah Shalev (Tel Aviv 50:2, 2023; IAA & TAU announcement July 2024), a monumental dry rock-cut defensive chasm (at least 9 m deep, ~30 m wide, and ≥70 m east–west linking Givati Parking Lot with Kathleen Kenyon’s 1960s cut) cuts across the ridge separating the southern City of David from the northern Ophel and Temple Mount acropolis. Originally shielding the vulnerable northern neck of the early city, it remained open throughout the Iron Age / First Temple period—separating the lower residential city from the royal and sacred acropolis—until it was deliberately backfilled in the Hasmonean (Late Hellenistic) period. No stone bridge has been excavated; the guarded cedar-timber trestle crossing and north gatehouse in the 3D scene are an interpretive Iron Age reconstruction. Archaeological finds supply terrain context alongside Tanach and Chazal without overriding primary Torah sources.',
    citations: [
      cite('Israel Antiquities Authority and Tel Aviv University', '2023–2024', 'Gadot, Bocher, Freud & Shalev (Tel Aviv 50:2; July 2024 report) exposed the dry rock-cut moat (at least 9 m deep, ~30 m wide, and ≥70 m east–west joining Kathleen Kenyon’s 1960s cut) separating the southern City of David ridge from the northern Ophel/Temple Mount acropolis, kept open through the Iron Age and backfilled in the Hasmonean period; no stone bridge has been found (modeled timber crossing and gatehouse are an Iron Age reconstruction).'),
      cite('Shmuel II', '5:9', 'Dovid HaMelech builds around from HaMillo inward — primary Tanach context for the northern seam of the City of David.'),
      cite('Melachim I', '9:15; 11:27', 'Shlomo builds HaMillo and “sagar et peretz Ir David aviv” (“closed the breach of the City of David his father”).'),
      bavli('Sanhedrin', '101b', 'Together with Rashi on Melachim I 11:27, Yerovam ben Nevat rebukes Shlomo for sealing the access breaches Dovid had left open for olei regel pilgrims, echoing the tension over restricted access between the lower city and the elevated royal and Temple acropolis.'),
      cite('Melachim II', '12:21', 'Mentions “Beis Millo ha-yored Silla” — a stepped causeway or embankment descent at the Millo seam.'),
      cite('Divrei HaYamim II', '32:5', 'Records Chizkiyahu fortifying HaMillo of the City of David ahead of Sancheriv’s siege.'),
      cite('Josephus, Wars', '5.4.1 (§138–139)', 'Records a “broad valley” originally dividing the Temple hill from the adjacent Akra / Lower City hill until the Hasmoneans filled it in with earth to join the city to the Temple—matching the Hasmonean backfill uncovered in excavation.'),
    ],
  },
  {
    id: 'givati_babylonian_destruction', category: 'archaeology', era: 'bayis_rishon',
    titleEn: 'Givati Parking Lot · Babylonian Destruction · Archaeological Context',
    titleHe: 'חורבן ירושלים בחניון גבעתי · רקע ארכיאולוגי',
    summary: 'Charred sycamore beams mark the Babylonian destruction of Jerusalem in 586 BCE. In a public building, excavators found a seal impression naming Nathan-Melech, servant of the king, and a stone seal naming Ikar son of Matanyahu.',
    citations: [
      cite('City of David', '2019, 2026', 'Seals and burnt timbers from the end of the First Temple period.'),
    ],
  },
  {
    id: 'area_g_house_of_bullae', category: 'archaeology', era: 'bayis_rishon',
    titleEn: 'City of David · House of Bullae · Archaeological Context',
    titleHe: 'בית הבולות בעיר דוד · רקע ארכיאולוגי',
    focusAmos: view([225, -80, 835], [156, -112, 780], 48),
    summary: 'Area G includes the House of Ahiel, the Burnt Room and the House of Bullae, whose terraced stone-pillar houses and Stepped Stone retaining slope sit immediately south/southeast of the Givati defensive moat overlooking the Gihon Spring. Among 51 clay seal impressions, one bears the name Gemaryahu son of Shaphan.',
    citations: [
      cite('Yirmiyahu', '36:10', 'Baruch read the scroll in the chamber of Gemaryahu son of Shaphan.'),
      cite('City of David', 'Area G, 1982', 'The seal impressions shed light on royal administration.'),
    ],
  },
  {
    id: 'warrens_shaft_gihon', category: 'archaeology', era: 'bayis_rishon',
    titleEn: 'Warren’s Shaft and the Gihon Spring · Archaeological Context',
    titleHe: 'פיר וורן ומעיין הגיחון · רקע ארכיאולוגי',
    summary: 'Rock-cut passages descend from the City of David toward the Gihon Spring. Warren’s Shaft is a natural vertical opening within this water system.',
    citations: [
      cite('City of David', '1867', 'Charles Warren explored the passages from the spring.'),
    ],
  },
  {
    id: 'wilsons_arch_public_building', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'Public Building West of Wilson’s Arch · Archaeological Context',
    titleHe: 'מבנה הציבור ממערב לקשת וילסון · רקע ארכיאולוגי',
    focusAmos: view([-442, -2, 294], [-402, -30, 256], 52),
    summary: 'In the 2021 Israel Antiquities Authority excavation west of Wilson’s Arch, builders around 20–30 CE constructed two Herodian dressed-ashlar reception halls flanking a central courtyard fountain framed by Corinthian pilasters. In a later phase before 70 CE, a stepped rock-cut mikveh was installed inside one of the rooms. This complex provides archaeological context only and does not override primary Torah or Chazal sources.',
    citations: [
      cite('Israel Antiquities Authority, Western Wall excavations', '2021', 'Documents the two Herodian dressed-ashlar reception halls (20–30 CE) flanking a central courtyard fountain with Corinthian pilasters, plus the pre-70 CE stepped rock-cut mikveh installed in one room.'),
      cite('Mishnah Keilim', '1:8', 'Lists impurity restrictions governing entry to Har HaBayis, offering primary halachic context for pre-70 CE ritual baths near the western approach.'),
    ],
  },
  {
    id: 'western_wall_tunnels_gates', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Western Wall Tunnels · Gates and Waterworks · Archaeological Context',
    titleHe: 'שערים ומפעלי מים במנהרות הכותל · רקע ארכיאולוגי',
    summary: 'Barclay’s Gate lies about 82 m north of the southwest corner. Warren’s Gate is about 46 m into the tunnels. Farther north, a Hasmonean rock-cut conduit leads toward the Struthion Pool, an open-air reservoir beside Antonia measuring roughly 52 × 14 m.',
    citations: [
      cite('Western Wall Heritage Foundation', 'Western Wall Tunnels Guide', 'The tunnel route follows the western wall north to the waterworks.'),
    ],
  },
  {
    id: 'barclays_gate', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Barclay’s Gate · Archaeological Context',
    titleHe: 'שער ברקלי · הקשר ארכאולוגי',
    dimension: '5.06 × 8.80 m opening · 7.2 × 2.1 m Herodian lintel',
    summary: 'Located about 82 m north of the southwest corner of the Herodian platform, Barclay’s Gate survives as a monumental blocked western entrance (5.06 × 8.80 m opening) beneath a single 7.2 × 2.1 m drafted lintel. Scholars have cautiously proposed identifying it with the Kiponos Gate named in Mishnah Middos 1:3; this remains a scholarly proposal rather than an established halachic fact.',
    citations: [
      cite('Western Wall Heritage Foundation', 'Western Wall Tunnels Guide', 'Documents the surviving Herodian jambs and monumental lintel roughly 82 m north of the southwest corner.'),
      cite('Mishnah Middos', '1:3', 'Names Kiponos as the sole western gate of Har HaBayis; linking it to Barclay’s Gate is a cautious scholarly proposal, not a halachic ruling.'),
    ],
  },
  {
    id: 'warrens_gate', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Warren’s Gate · Archaeological Context',
    titleHe: 'שער וורן · הקשר ארכאולוגי',
    dimension: '46 m north of Wilson’s Arch · Western Wall Tunnels',
    summary: 'Situated in the Western Wall Tunnels roughly 46 m north of Wilson’s Arch, Warren’s Gate is a sealed Herodian western portal lying nearly opposite the Kodesh HaKodashim axis.',
    citations: [
      cite('Dan Bahat, The Jerusalem Western Wall Tunnel', '2013', 'Records the sealed Herodian portal roughly 46 m north of Wilson’s Arch inside the Western Wall Tunnels.'),
    ],
  },
  {
    id: 'struthion_pool', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Open-Sky Struthion Pool · Archaeological Context',
    titleHe: 'בריכת סטרותיון הפתוחה · הקשר ארכאולוגי',
    dimension: '52 × 14 m · Open to the sky in Second Temple times',
    summary: 'Northwest of the Antonia Fortress lies the rock-cut Struthion Pool (about 52 × 14 m), fed by a northern Hasmonean aqueduct. In Second Temple times the reservoir stood open to the sky; the twin barrel vaults visible today were built by Hadrian only in the 2nd century CE.',
    citations: [
      cite('Josephus, Wars', '5.11.4', 'Mentions the Struthion Pool adjacent to the Antonia earthworks during the Roman siege.'),
      cite('Western Wall Heritage Foundation', 'Western Wall Tunnels Guide', 'Notes the Hasmonean conduit and the later 2nd-century CE vaulting added over the earlier open-air basin.'),
    ],
  },
  {
    id: 'jerusalem_city_walls_circuit', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'Second Temple City Walls Circuit · Archaeological Context',
    titleHe: 'מערך חומות ירושלים בימי הבית השני · הקשר ארכאולוגי',
    dimension: 'Solid warm ashlar (8.5–9 m) = excavated · Lower pale stepped trace (5.5 m) = estimated',
    summary: 'To keep excavated masonry visually distinct from conjectural closure lines, the model renders Jerusalem’s walls in two tiers. Solid warm dressed limestone (8.5–9 m with watchtowers) marks archaeologically excavated stretches — the Citadel and Mount Zion First Wall, plus the Ophel and eastern City of David ridge down to the Siloam Dam. The lower pale chalk-limestone stepped-ashlar trace (5.5 m, without watchtowers) marks estimated courses reconstructed from ridge topography and Josephus (Wars 5.4.2): the southern closure passing south of the Shiloach Pool, the northern Second Wall tying into the northeast corner of Har HaBayis, and the projected inner First Wall cross-line.',
    citations: [
      cite('Josephus, Wars', '5.4.2', 'Describes the First Wall from Hippicus east toward the Temple and around Mount Zion and Shiloach, and the Second Wall curving north from the Gate of Gennath to Antonia.'),
      cite('Nahman Avigad, Jewish Quarter excavations', '1969–1983', 'Documents excavated First Wall stretches on the Western Hill and near the Citadel towers.'),
      cite('City of David', '2004–2025', 'Documents eastern ridge fortifications descending above the Kidron Valley toward the Shiloach reservoir and dam.'),
    ],
  },
  {
    id: 'menorah_graffito', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Upper City Menorah Plaster Graffito · Archaeological Context',
    titleHe: 'חריטת המנורה בטיח מן הרובע היהודי · הקשר ארכאולוגי',
    dimension: '32 × 32 cm lime-plaster fragment',
    summary: 'Excavated by Nahman Avigad in the Herodian Quarter of Jerusalem’s Jewish Quarter, this 32 × 32 cm lime-plaster fragment preserves an incised ancient wall sketch of a seven-branched Menorah alongside rough outlines of the Shulchan and Mizbeach HaZahav. It is strictly an ancient sketch and archaeological witness, NOT a halachic ruling.',
    citations: [
      cite('Nahman Avigad, Jewish Quarter excavations', '1969–1982', 'Documents the incised 32 × 32 cm lime-plaster Menorah sketch recovered in the Upper City.'),
      cite('Rambam, Hilchos Beis HaBechirah', '3:1–10', 'Primary halachic formulation of the Menorah’s form with straight diagonal branches (aligned with Rashi on Shmos 25:32); ancient sketches do not decide halachah.'),
      cite('Ibn Ezra on Shmos', 'Short Commentary, 25:38', 'Classic commentary describing curved semicircular Menorah branches, contrasted with the straight diagonal branches of Rashi (Shmos 25:32) and the Rambam.'),
    ],
  },
  {
    id: 'ketef_hinnom_scrolls', category: 'archaeology', era: 'bayis_rishon',
    titleEn: 'Ketef Hinnom Silver Scrolls · Archaeological Context',
    titleHe: 'גלילי הכסף מכתף הינום · הקשר ארכאולוגי',
    dimension: '27 × 11 mm and 11 × 5 mm · Rolled pure silver',
    summary: 'Excavated in 1979 at Ketef Hinnom in Jerusalem (late First Temple period, curated by the Israel Antiquities Authority), two tiny rolled silver amulets preserve the earliest known archaeological witness to the verses of Birkas Kohanim. Out of reverence for the sacred Name, the model presents both scrolls strictly rolled and sealed with zero exposed Divine Name.',
    citations: [
      cite('Gabriel Barkay, Ketef Hinnom excavations', '1979', 'Discovered the two late First Temple rolled silver amulets in a burial chamber overlooking the Hinnom Valley.'),
      cite('Israel Antiquities Authority, Ketef Hinnom', '1986–2004', 'Curates the amulets and published the epigraphic study confirming their link to Birkas Kohanim.'),
      cite('Bamidbar', '6:24–26', 'The Torah text of Birkas Kohanim echoed on the rolled silver amulets.'),
    ],
  },
  {
    id: 'ophel_beis_hamikvaos', category: 'archaeology', era: 'bayis_sheni',
    titleEn: "Ophel Pilgrim Purification Complex (Beis HaMikva'os) · Archaeological Context", titleHe: 'בית המקוואות בעופל שלמרגלות שער חולדה המשולש · רקע ארכיאולוגי',
    summary: 'Excavations directed by Uzi Leibner and Orit Peleg-Barkat revealed a public complex of ritual baths, including a large stepped pool and a vaulted bath. The layout shown is an interpretation.',
    citations: [
      cite('Mishnah Keilim', '1:8', 'The sanctity of the Temple Mount excludes those with certain impurities.'),
      cite('Rambam, Hilchos Bi’as HaMikdash', '3:1', 'The laws of entry into the Sanctuary in a state of impurity.'),
      cite('Hebrew University Ophel excavations', '2026', 'Leibner and Peleg-Barkat report a public complex of ritual baths south of the Temple Mount.'),
    ],
  },
  {
    id: 'royal_stoa_opus_sectile', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Royal Stoa Polychrome Opus Sectile Floors · Archaeological Context', titleHe: 'רצפות האבנים הצבעוניות בסטיו המלכותי · רקע ארכיאולוגי',
    summary: 'The Temple Mount Sifting Project reconstructed geometric paving patterns from coloured stone fragments using a 29.6 cm square module. Their arrangement in the Royal Stoa is conjectural.',
    citations: [
      bavli('Sukkah', '51b', 'Herod’s building is praised for its beauty.'),
      cite('Josephus, Wars', '5.5.2', 'Describes the Temple courts and their stone paving.'),
      cite('Temple Mount Sifting Project', '2016, 2026', 'Geometric reconstructions based on recovered stone fragments.'),
    ],
  },
  {
    id: 'robinsons_arch_excavations', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Robinson’s Arch, Great Herodian Street & 70 CE Destruction Heap · Archaeological Context', titleHe: 'קשת רובינסון, הרחוב ההרודיאני הגדול ומפולת החורבן · רקע ארכיאולוגי',
    focusAmos: view([-389, -8, 409], [-354, -32, 480], 58),
    summary: 'Near the southwest corner, a pedestrian bridge sprang from the Western Wall to a massive stone pier. A broad stairway descended south into the Tyropoeon Valley. Below, raised kerbs and vaulted shops (tabernae) lined the Great Herodian Street. Fallen wall blocks and arch stones (voussoirs) crushed the paving during the Roman destruction in 70 CE.',
    citations: [
      cite('Edward Robinson', '1838', 'Robinson identified the projecting stones as the springing of an arch.'),
      cite('Benjamin Mazar excavation', '1968–1978', 'Excavations around the southwest corner exposed the pier and remains of the staircase.'),
      cite('Ronny Reich and Eli Shukron', '1994–2013', 'Excavations along the valley traced the paved street and the Second Temple drainage channel beneath its flagstones.'),
      cite('Israel Antiquities Authority drainage excavations', '2011, 2018', 'The channel yielded a gold bell. Sifting soil from the channel near the arch also revealed a First Temple beqa weight.'),
      cite('Josephus, Antiquities', '15.11.5', 'Describes the western approaches to the Temple, including a crossing over the valley.'),
      cite('Josephus, Wars', '6.6.2', 'Describes the burning of parts of Jerusalem after the fall of the Temple.'),
      bavli('Yoma', '54a', 'Discusses what happened to the Aron at the time of the First Temple’s destruction.'),
      bavli('Gittin', '56a–b', 'Recounts the siege of Jerusalem and the desecration of the Sanctuary.'),
    ],
  },
  {
    id: 'western_wall_mikvaos', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Western Wall & Davidson Park Pilgrim Mikva’os · Archaeological Context', titleHe: 'מקוואות הטהרה למרגלות הכותל המערבי · רקע ארכיאולוגי',
    focusAmos: view([-412, -17, 406], [-375, -57, 433], 52),
    summary: 'Pilgrims preparing to enter Har HaBayis could immerse in rock-cut baths lined with gray plaster. In some baths a low ridge divides the steps. Excavators suggest that those descending while tamei used one side and those returning tahor used the other. The placement of individual baths is illustrative.',
    citations: [
      cite('Benjamin Mazar excavation', '1968–1978', 'Stepped baths survive around the foot of the Mount, including the area below Robinson’s Arch in Davidson Archaeological Park.'),
      cite('Ronny Reich, Miqwa’ot', '2013', 'Reich examines Second Temple ritual baths and the interpretation of divided stairways.'),
      cite('Israel Antiquities Authority, Western Wall excavations', '2025', 'The IAA reported a rock-cut bath beneath the Western Wall Plaza. The wider area includes Barclay’s Gate and the Western Wall Tunnels.'),
      cite('Mishnah Keilim', '1:8', 'Lists the forms of impurity that bar entry to Har HaBayis.'),
      cite('Rambam, Hilchos Bi’as HaMikdash', '3:1', 'Explains the duty to exclude ritual impurity from the sacred camps.'),
      cite('Mishnah Yoma', '3:3', 'Describes immersion before entering the Azarah for service.'),
    ],
  },
  {
    id: 'western_wall_plaza_70ce_mikveh', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'Western Wall Plaza 70 CE Destruction-Sealed Mikveh · Archaeological Context',
    titleHe: 'מקווה טהרה מרחבת הכותל החתום בשכבת החורבן · רקע ארכיאולוגי',
    dimension: '3.05 × 1.35 × 1.85 m · 4 descending south steps',
    focusAmos: view([-446, -8, 362], [-410, -34, 329], 50),
    summary: 'Excavated in December 2025 by the Israel Antiquities Authority and the Western Wall Heritage Foundation (directed by Ari Levy), this rectangular rock-cut plastered mikveh measures 3.05 × 1.35 × 1.85 m with four descending rock-cut steps from the south. Sealed beneath a thick 70 CE charcoal-and-ash destruction layer containing chalk stone vessels near the Great Bridge and Western Wall Plaza approach, it complements the broader Western Wall and Davidson Park pilgrim baths (see Western Wall Mikva’os) as archaeological context and does not override primary Torah or Chazal sources.',
    citations: [
      cite('Israel Antiquities Authority, Western Wall excavations', '2025', 'December 2025 excavation directed by Ari Levy exposing the 3.05 × 1.35 × 1.85 m rectangular plastered rock-cut mikveh with four descending southern steps, sealed under a thick 70 CE charcoal-and-ash destruction layer containing chalk stone vessels.'),
      cite('Western Wall Heritage Foundation', '2025', 'Documents the discovery near the Great Bridge and Western Wall Plaza approach, cross-referenced with the Western Wall Mikva’os.'),
      cite('Mishnah Keilim', '1:8', 'Lists the forms of impurity barring entry to Har HaBayis, providing primary halachic context for pre-70 CE ritual baths.'),
      cite('Rambam, Hilchos Bi’as HaMikdash', '3:1', 'States the obligation to exclude ritual impurity from the sacred camps.'),
    ],
  },
  {
    id: 'wilsons_arch_excavations', category: 'archaeology', era: 'bayis_sheni',
    titleEn: 'Wilson’s Arch, Great Causeway & Western Wall Tunnels · Archaeological Context', titleHe: 'קשת וילסון, הגשר הגדול ומנהרות הכותל · רקע ארכיאולוגי',
    focusAmos: view([-388, 6, 158], [-354, -12, 217], 54),
    summary: 'The Great Causeway crossed the Tyropoeon Valley from the Upper City to a western entrance of Har HaBayis. Its easternmost stone arch, about 13 metres across, was built in stages beginning in Herod’s time. Radiocarbon, pottery, and Legio X Fretensis stamped roof tiles date the small unfinished theatre-like odeon beneath it (2017 excavation) squarely to the 2nd century CE Hadrianic period after the destruction, so it is intentionally excluded from the pre-70 CE Bayis Sheni 3D scene.',
    citations: [
      cite('Charles Wilson, Ordnance Survey of Jerusalem', '1864–1865', 'Wilson documented the arch that now bears his name.'),
      cite('Dan Bahat, The Jerusalem Western Wall Tunnel', '2013', 'Excavations traced the courses of Herodian masonry northward along the wall and recorded an ancient aqueduct.'),
      cite('Regev and colleagues, Wilson’s Arch', '2020', 'Israel Antiquities Authority excavators Joe Uziel, Tehillah Lieberman and Avi Solomon began work in 2015. Radiocarbon dating distinguishes the bridge phases from the later structure below.'),
      cite('Mishnah Middos', '1:3', 'Names Kiponos as the western gate. Its precise identification with the excavated approach remains uncertain.'),
      bavli('Bava Basra', '4a', 'Describes the beauty of Herod’s masonry.'),
    ],
  },
  {
    id: 'trumpeting_place_stone', category: 'archaeology', era: 'bayis_sheni',
    titleEn: '“To the Place of Trumpeting” SW Pinnacle Stone · Archaeological Context', titleHe: 'אבן ״לבית התקיעה לה[…]״ בפינה הדרומית־מערבית · רקע ארכיאולוגי',
    summary: 'The inscription breaks off after לבית התקיעה לה[…] and a disputed letter. Reading it as kaf suggests להכריז, “to announce”. Prof. Aaron Demsky reads a beth and proposes להבדיל, “to distinguish” between sacred and ordinary time.',
    citations: [
      bavli('Shabbos', '35b', 'Blasts announce the approach of Shabbos.'),
      bavli('Sukkah', '53b', 'Blasts announce the beginning and end of Shabbos.'),
      cite('Aaron Demsky, Biblical Archaeology Review', '12:6, 1986', 'Demsky discusses the damaged letter and the two readings.'),
      cite('Benjamin Mazar excavation', '1968', 'The inscribed stone was found below the southwestern corner of the Temple Mount.'),
    ],
  },
  {
    id: 'eastern_wall_straight_joint', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'Eastern Wall “Straight Joint” (The Seam) & Masonry Bend · Archaeological Context',
    titleHe: 'התפר האנכי בכותל המזרחי וכיפוף הנדבכים · רקע ארכיאולוגי',
    dimension: '~32 m north of SE corner · vertical masonry seam & bend',
    focusAmos: view([330, 12, 465], [253, -10, 437], 52),
    summary: 'Roughly 32 m north of the southeastern corner along the Eastern Wall, a sharp vertical masonry seam (“the Straight Joint”) and subtle alignment bend mark where Herod’s flat-drafted southern extension abuts earlier pre-Herodian (Hasmonean or earlier) bossed courses. Provided strictly as archaeological context alongside the 500 × 500 amah Har HaBayis of Mishnah Middos 2:1; it does not override primary Torah or Chazal sources.',
    citations: [
      cite('Charles Warren, The Recovery of Jerusalem', '1871', 'Documents the sharp vertical masonry seam and shift in stone dressing roughly 32 m north of the southeastern corner along the Eastern Wall.'),
      cite('Leen Ritmeyer, The Quest', '2006', 'Examines the subtle alignment bend where Herodian drafted southern courses abut earlier pre-Herodian (Hasmonean or earlier) bossed masonry.'),
      middos('2:1', 'States the primary halachic 500 × 500 amah measure of Har HaBayis, providing Torah and Chazal context that the masonry seam does not override.'),
      house('5:1', 'Records the 500 × 500 amah Temple Mount enclosure and surrounding wall as primary halachic specification.'),
    ],
  },
  {
    id: 'se_herodian_vaults_stables', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'SE Herodian Subterranean Vaults (“Solomon’s Stables”) · Archaeological Context',
    titleHe: 'קמרונות התמיכה הדרום-מזרחיים (״אורוות שלמה״) · רקע ארכיאולוגי',
    dimension: '~5,000 m² · 12 vaulted aisles · ~88 piers · ~9 m vault height',
    focusAmos: view([228, 8, 488], [168, -14, 412], 54),
    summary: 'Monumental ~5,000 m² subterranean pier-and-vault substructure (12 vaulted aisles, ~88 drafted-ashlar piers, floor ~12.5 m below the esplanade, ~9 m vault height) supporting the southeastern corner of the Herodian esplanade above the steep Kidron slope. Complements the halachic kipin al gabei kipin double-vaulted undercroft (Rambam, Hilchos Beis HaBechirah 5:1; Mishnah Parah 3:3). Note that the sealed exterior Single Gate (~32 m west of the SE corner) is post-Herodian/medieval, not Herodian. Provided strictly as archaeological context and does not override primary Torah or Chazal sources.',
    citations: [
      cite('Charles Warren & Claude Conder, Survey of Western Palestine', '1884', 'Surveys the ~5,000 m² subterranean vaulted substructure (12 aisles, ~88 piers, floor ~12.5 m below the esplanade, ~9 m vault height) above the steep Kidron slope.'),
      cite('Leen Ritmeyer, The Quest', '2006', 'Distinguishes the Herodian lower ashlar piers from later medieval rebuilding, and notes that the sealed exterior Single Gate (~32 m west of the SE corner) is post-Herodian/medieval, not Herodian.'),
      house('5:1', 'Records the halachic double-vaulted undercroft (kipin al gabei kipin) beneath the Temple Mount courts as primary source.'),
      cite('Mishnah Parah', '3:3', 'States that Har HaBayis and its courts rested upon vaults over vaults to prevent impurity from a hidden grave (kever ha’tehom).'),
    ],
  },
  {
    id: 'cistern_8_great_sea', category: 'archaeology', era: 'bayis_sheni',
    certainty: archaeologicalContext,
    titleEn: 'Subterranean Cistern No. 8 (“The Great Sea”) · Archaeological Context',
    titleHe: 'בור המים התת-קרקעי מס׳ 8 (״הים הגדול״) · רקע ארכיאולוגי',
    dimension: '~10,000–12,000 m³ rock-cut cavern · native-rock support piers',
    focusAmos: view([32, 6, 462], [-23, -14, 392], 54),
    summary: 'Largest rock-cut bedrock cistern surveyed beneath the southern Temple Mount by Charles Wilson and Charles Warren (Palestine Exploration Fund, 19th c.): ~10,000–12,000 m³ capacity carved directly from bedrock with massive native-rock pillars supporting the ceiling, historically fed by the Lower Aqueduct from Ein Eitam alongside the Temple water cisterns (Bor HaGolah & Bor HaGadol; Mishnah Eruvin 10:14; Bavli Yoma 31a). Provided strictly as archaeological context and does not override primary Torah or Chazal sources.',
    citations: [
      cite('Charles Wilson, Ordnance Survey of Jerusalem', '1864–1865', 'First systematically surveyed Cistern No. 8 beneath the southern platform between the Double and Triple Huldah approaches.'),
      cite('Charles Warren & Claude Conder, Survey of Western Palestine', '1884', 'Records the ~10,000–12,000 m³ rock-cut cavern, massive native-rock support piers, and hydraulic tie to the Lower Aqueduct from Ein Eitam.'),
      cite('Mishnah Eruvin', '10:14', 'Provides primary halachic context for drawing water from Temple water cisterns alongside Bor HaGolah & Bor HaGadol.'),
      bavli('Yoma', '31a', 'Identifies Ein Eitam as the elevated source supplying the Temple water system through the aqueduct.'),
    ],
  },
  {
    id: 'har_habayis', category: 'architecture', titleEn: 'Har HaBayis · Temple Mount', titleHe: 'הר הבית',
    poiId: 'mount', focusAmos: view([470, 435, 325], [0, 8, 0], 58),
    dimension: '500 × 500 amos · 240 × 240 m',
    summary: 'The walled square frames the whole complex. Follow the east–west line through both gates to the altar and the House.',
    citations: [
      vision('42:15–20', 'The four-sided survey separates sacred and common space. The repeated reed unit complicates the scale.'),
      vision('45:2', 'Assigns a square of five hundred per side with a surrounding open strip.'),
      middos('2:1', 'Gives the Temple Mount as five hundred amos square.'),
      house('5:1', 'Records the square, its wall and the underlying vaults of the earlier Mount.'),
      cite('Likkutei Sichos', '11:181, 18, 39', 'Reconciles Rashi (Sukkah 41a, Heavenly Temple descending complete) with Rambam (Melachim 11:1, King Moshiach builds and anchors it, e.g. setting its gates), and cites Megillah 29a & Kuntres Beis Rabbeinu (5752) on Diaspora synagogues (Mikdash Me’at) uniting with Eretz Yisrael and the eternal Shechinah at the Kotel.'),
      cite('Bartenura on Middos', '2:1', 'Explains the uneven open margins of the 500×500 mount: largest on the south, next on the east, then north, smallest on the west.'),
      cite('Rash mi’Shantz on Keilim', '1:6–9', 'Defines the ascending sanctity boundaries across Har HaBayis, Cheil, and the Azarah courts.'),
    ],
    reconciliation: 'The default scene follows the 500 × 500 amos measure of Middos 2:1, Rashi, and Radak. The alternative 500-reed (3,000-amah) reading of Metzudas David (Yechezkel 42:16), Malbim (42:20), and Ramchal (Mishkanei Elyon 1:1) is selectable in the Shittah panel. The open strip and subsurface vaults are outside the modeled survey.',
  },
  {
    id: 'outer_wall', category: 'architecture', titleEn: 'Perimeter wall', titleHe: 'החומה החיצונה',
    focusAmos: view([275, 18, 92], [247, 3, 75]),
    dimension: '6 thick × 6 high amos · 2.88 × 2.88 m',
    summary: 'One measuring reed sets both thickness and height above the outer pavement.',
    citations: [
      vision('40:5', 'Defines the measuring reed and the two one-reed dimensions.'),
      cite('Rashi on Yechezkel', '40:5', 'Reads the breadth as wall thickness and the unit as six handbreadths per amah.'),
      cite('Radak on Yechezkel', '40:5', 'Explains the low wall surrounding the Mount.'),
    ],
    reconciliation: 'Retaining courses below pavement, buttresses, corner towers, capstones and battlements complete the rendered silhouette.',
  },
  {
    id: 'outer_gates', category: 'architecture', titleEn: 'Outer gates · east, north and south', titleHe: 'שערי החצר החיצונה',
    poiId: 'outer', focusAmos: view([286, 15, 12], [248, 10, 0]),
    dimension: 'Each 50 × 25 amos · 24 × 12 m',
    summary: 'The three gatehouses have seven approach steps, a central passage and three guardrooms on each flank.',
    citations: [
      vision('40:6–16', 'Surveys the eastern gate from threshold to vestibule.'),
      vision('40:20–27', 'Repeats the plan north and south and counts seven steps at each.'),
      cite('Tosefos Yom Tov on Mishnah Shekalim', '6:3', 'Discusses the gate plan and cites Tzuras HaBayis §12 in the discussion of the west.'),
    ],
    subDetails: [
      detail('Ta’im · six guardrooms per gate', [vision('40:7, 10–12', 'Three on either side, a reed square, with five amos between cells.')], '6 × 6 amos · 2.88 × 2.88 m'),
      detail('Eilim, timorim and windows', [vision('40:16, 21–22, 26', 'Pier faces bear palms. Narrow windows open in the gate complex.')]),
      detail('Passage and roof', [vision('40:11–15', 'The entrance is ten amos wide. The model leaves the sixty-amah reading of v. 14 unresolved.'), middos('2:3', 'Supplies the common twenty-amah opening height as precedent.')], '10 × 20 amos · 4.8 × 9.6 m'),
      detail('Closed eastern gate and the Nasi', [vision('44:1–3', 'The gate remains shut after divine entry. The prince may sit and eat there, approaching and returning by the porch.'), cite('Radak on Yechezkel', '44:3', 'Identifies the prince as the future messianic king.'), cite('Rashi on Yechezkel', '44:3', 'Discusses a side entrance and records a High Priest reading of Nasi.')]),
    ],
    reconciliation: 'Seven steps at the east are inferred by symmetry. The camera passes through an open cutaway. Arches, rosettes, blind niches, coffered roofs and the 25-amah roof envelope are design choices.',
  },
  {
    id: 'east_gate_bronze_doors', category: 'architecture', titleEn: 'Bronze doors of the eastern gates', titleHe: 'דלתות נחושת',
    focusAmos: view([255, 7, -1], [247, 7, 5], 62),
    summary: 'Bronze leaves with bosses and ring pulls stand open along both eastern passages. The north and south leaves have a gold finish.',
    citations: [
      middos('2:3', 'Singles out the doors of Nicanor when recounting the gilding of gates.'),
      bavli('Yoma', '38a', 'Relates the voyage from Alexandria and traditions about the exceptional lustre of the copper.'),
      house('5:4–5', 'Identifies the earlier eastern court gate and its copper exception.'),
    ],
    reconciliation: 'Nicanor supplies a Second Temple precedent. Extending its finish to both east gates is a visual analogy.',
  },
  {
    id: 'outer_court_ritzpah', category: 'architecture', titleEn: 'Outer court and Ritzpah', titleHe: 'החצר החיצונה והרצפה',
    poiId: 'court', focusAmos: view([174, 32, 36], [144, 0, 1]),
    dimension: 'Between gate faces 100 amos · 48 m',
    summary: 'Stone paving spans the space between aligned gates. A slightly raised perimeter pavement carries the chambers.',
    citations: [
      vision('40:17–19', 'Describes the lower pavement beside the gatehouses and the hundred-amah interval.'),
      vision('40:23, 27', 'Measures between facing gates on the north, east and south.'),
      house('1:10', 'Provides a precedent for a stone-paved court.'),
    ],
    reconciliation: 'The 0.1-amah rise (4.8 cm), blue-grey borders and crossbands guide the eye along the approaches.',
  },
  {
    id: 'outer_lishkos', category: 'architecture', titleEn: 'Thirty outer chambers', titleHe: 'שלשים לשכות',
    focusAmos: view([179, 24, 104], [223, 7, 83], 55),
    dimension: 'Each plot 28 × 26 amos · 13.44 × 12.48 m',
    summary: 'Five porticoes on either side of each outer gate give ten chambers per gated side.',
    citations: [
      vision('40:17–18', 'Counts thirty chambers on the pavement beside the gates.'),
      cite('Rashi on Yechezkel', '40:17', 'Understands the Ritzpah as a raised gallery carrying the chambers.'),
      cite('Radak on Yechezkel', '40:17', 'Considers both ground paving and an upper gallery on columns.'),
    ],
    reconciliation: 'The scene uses a low paved strip. Plots, six-column fronts, cedar porch beams, door bays and roof trim are a reconstruction.',
  },
  {
    id: 'corner_kitchens', category: 'architecture', titleEn: 'Four corner cooking courts', titleHe: 'חצרות קטורות',
    focusAmos: view([199, 46, 193], [229, 3, 224], 55),
    dimension: 'Each 40 × 30 amos · 19.2 × 14.4 m',
    summary: 'Each corner encloses an open cooking yard. Look for hearth recesses beneath the benches and vessels above.',
    citations: [
      vision('46:21–24', 'Measures four equal enclosures with cooking places for the offerings of the people.'),
      cite('Rashi on Yechezkel', '46:24', 'Identifies portions of shelamim that may leave the inner court.'),
      cite('Vayikra', '7:11–17', 'Provides the shelamim context for meals from offerings of lesser sanctity.'),
    ],
    reconciliation: 'The pot shapes, occupancy, arched entrances and orientation of the long side are illustrative.',
  },
  {
    id: 'inner_gates', category: 'architecture', titleEn: 'Inner gates and eight steps', titleHe: 'שערי החצר הפנימית',
    focusAmos: view([139, 18, -15], [100, 13, 0]),
    dimension: '50 × 25 amos · 24 × 12 m each. Rise 4 amos · 1.92 m',
    summary: 'Eight half-amah risers ascend from the pavement to each inner gate. The vestibules face the outer court.',
    citations: [
      vision('40:28–31', 'Measures the southern gate, cells, windows, palm piers and eight steps.'),
      vision('40:32–37', 'Repeats the measures and eight-step ascent on the east and north.'),
      middos('2:3', 'Gives the half-amah rise used here as a precedent.'),
    ],
    reconciliation: 'One-amah treads and the solid lower storey are choices. The east passage accommodates the spring.',
  },
  {
    id: 'north_inner_gate_porch', category: 'architecture', titleEn: 'Northern gate · washing and tables', titleHe: 'אולם השער הצפוני',
    focusAmos: view([0, 9, -52], [0, 5.8, -68], 60),
    dimension: 'Table module 1½ × 1½ × 1 amos · 0.72 × 0.72 × 0.48 m',
    summary: 'Two groups of four stone tables line the northern passage, separate from the marble tables near the altar.',
    citations: [
      vision('40:38–41', 'Locates a washing chamber and counts four tables in the vestibule and four outside it.'),
      vision('40:42–43', 'Measures four hewn tables for implements and describes handbreadth fittings.'),
    ],
    subDetails: [
      detail('Washing room', [vision('40:38', 'The olah is rinsed here. Its room is staged east of the northern passage.')]),
      detail('Eight hooks and rails', [vision('40:43', 'The model interprets shefatayim as hooks and repeats four per wall.')], 'Hook length ⅙ amah · 0.08 m'),
    ],
    reconciliation: 'The builder groups all eight along the covered passage and repeats the four-table module. The relation of the two counts remains open.',
  },
  {
    id: 'azarah', category: 'architecture', titleEn: 'Azarah · inner court', titleHe: 'העזרה',
    poiId: 'inner', focusAmos: view([43, 76, 37], [-3, 4, 0], 68),
    dimension: '100 × 100 amos · 48 × 48 m',
    summary: 'The square court places the altar before the House. Its centre at pavement level directly below the altar defines the scene origin.',
    citations: [
      vision('40:47', 'Gives the square and places the altar before the House.'),
      house('5:12–15', 'Records the earlier 187 × 135 court and the service areas north of its altar.'),
    ],
    reconciliation: 'The scene adopts the prophetic square. The centred altar, arcaded enclosure, palm panels, battlements and inlaid paving bands complete this plan.',
  },
  {
    id: 'kohanim_chambers', category: 'architecture', titleEn: 'Priests’ duty chambers', titleHe: 'לשכות הכהנים',
    focusAmos: view([-20, 19, -23], [-32, 9, -45]),
    dimension: 'Each plot 24 × 9 amos · 11.52 × 4.32 m',
    summary: 'Two rooms beside the north and east gates recall the separate responsibilities for the House and the altar.',
    citations: [
      vision('40:44–45', 'Names the south-facing chamber for the keepers of the House, shomrei mishmeres habayis.'),
      vision('40:46', 'Names the north-facing room for the sons of Tzadok who keep the altar charge, shomrei mishmeres hamizbeach.'),
    ],
    reconciliation: 'The east block faces west into the square in this layout. This departs from the north-facing description. The vessel rack is staged beside the northern room.',
  },
  {
    id: 'lishkos_hakodesh', category: 'architecture', titleEn: 'Sacred chambers and galleries', titleHe: 'לשכות הקודש',
    poiId: 'chambers', focusAmos: view([-36, 46, -117], [-102, 12, -71], 58),
    dimension: 'Each plot 100 × 50 amos · 48 × 24 m',
    summary: 'Three storeys step back beside a ten-amah walk on both sides of the House. The upper galleries have no freestanding columns.',
    citations: [
      vision('42:1–5', 'Gives the plot, facing galleries, ten-amah walk and shortened upper chambers.'),
      vision('42:6', 'Explicitly distinguishes these three levels from courts with pillars.'),
      vision('42:7–14', 'Compares the ranges and assigns eating, storage of holy portions and changing garments.'),
    ],
    reconciliation: 'Eight-amah storeys, two-amah setbacks, window rhythms and mirrored door positions implement the stepped outline.',
  },
  {
    id: 'priestly_kitchens', category: 'architecture', titleEn: 'Priestly cooking houses', titleHe: 'מקום הבישול לכהנים',
    focusAmos: view([-193, 32, -111], [-170, 9, -70]),
    dimension: 'Each model plot 40 × 30 amos · 19.2 × 14.4 m',
    summary: 'Behind the sacred chambers are cooking blocks for the priests, separate from the four public corner kitchens.',
    citations: [
      vision('46:19–20', 'Locates a western place to boil guilt and sin offerings and bake meal offerings away from the outer court.'),
      vision('42:13', 'Identifies the northern and southern chambers as sacred eating and storage spaces.'),
    ],
    reconciliation: 'The second kitchen, matching footprints and chimney stacks are inferred by symmetry or added for legibility.',
  },
  {
    id: 'duchan', category: 'architecture', titleEn: 'Duchan · platform of the Levi’im', titleHe: 'דוכן הלויים',
    focusAmos: view([17, 12, -25], [35, 6, -13]),
    dimension: 'Each wing 14 × 6 × 1½ amos · 6.72 × 2.88 × 0.72 m',
    summary: 'Two stone platforms flank the east aisle, each reached by three half-amah steps.',
    citations: [
      middos('2:6', 'R. Eliezer ben Yaakov describes the Duchan and its three steps above a further rise.'),
      tamid('7:3', 'Connects the Levites’ song with the signal at the libation.'),
      vessels('3:3', 'Describes the singers standing on the platform.'),
    ],
    reconciliation: 'The wings and open central aisle accommodate the camera. The separate one-amah rise in Middos is omitted.',
  },
  {
    id: 'ulam_steps', category: 'architecture', titleEn: 'Ascent to the Ulam', titleHe: 'מעלות האולם',
    focusAmos: view([-25, 12, -6], [-46, 7, 0], 58),
    dimension: '12 risers of ½ amah · 6 amos or 2.88 m total',
    summary: 'Twelve broad steps, each half an amah high, lift the floor of the House 6 amos above the Azarah and continue the graduated ascent along Mount Moriah. The Mishnah sets them in flights with landings of 3, 3 and 4 amos.',
    citations: [
      vision('40:49', 'The Hebrew verse mentions steps without giving their number.'),
      vision('41:8', 'Gives the foundation of the House as a full reed, six amos, above the court.'),
      middos('3:6', 'Counts twelve steps with half-amah risers in the Second Temple approach, with landings of three, three and four amos between the flights.'),
      house('6:4', 'Gives twelve steps up to the Ulam, each half an amah high and one amah deep.'),
      cite('Rashi on Yechezkel', '40:49', 'Supplies twelve steps in his explanation of the ascent.'),
      cite('Likkutei Sichos', '29', 'Explains the ascending levels of Mount Moriah in Hilchos Beis HaBechirah (Parshas Re’eh) as rising concentric degrees of holiness.'),
    ],
    reconciliation: 'In Bayis Shlishi, twelve half-amah rises reach the six-amah foundation of Yechezkel 41:8. Nine one-amah treads and three full-size rovadim of 3, 3 and 4 amos give a 19-amah run (Middos 3:6). The Kiyor stands to the south between the Mizbeach and the foot of the stairs.',
  },
  {
    id: 'sanctuary_facade', category: 'architecture', titleEn: 'Sanctuary façade and five lintels', titleHe: 'חזית האולם והאמלתראות',
    focusAmos: view([82, 79, 43], [-52, 57, 0], 52),
    dimension: '100 × 100 amos · 48 × 48 m',
    summary: 'A broad front rises above the narrower House. Five projecting beams step out over the tall gilded entrance.',
    citations: [
      vision('41:13–14', 'Gives hundred-amah measurements of the House and eastern frontage.'),
      middos('4:6–7', 'Describes the earlier height and the broad front tapering toward the rear.'),
      house('4:3–5', 'Breaks down the hundred-amah envelope of the Second Temple.'),
    ],
    subDetails: [
      detail('Amaltara · five projecting beams', [middos('3:7', 'Each overhangs its predecessor by an amah at either end.'), house('4:8', 'Describes stone courses between the beams above a twenty-amah opening.')], 'Model spans 16–24 amos · 7.68–11.52 m'),
      detail('Gilded jambs, pilasters and upper façade', [vision('41:25–26', 'Describes woodwork, palms and windows at the porch. The blind arches, lattices and rosette pattern are artistic additions.')]),
    ],
    reconciliation: 'The model narrows the opening to fourteen amos and adapts the lintels to fit. The cedar finish, gold edging and upper window pattern are illustrative.',
  },
  {
    id: 'yachin_boaz', category: 'architecture', titleEn: 'Yachin and Boaz', titleHe: 'יכין ובועז',
    focusAmos: view([-38, 19, 0], [-57.25, 20, 0], 70),
    dimension: 'Shaft 18, circumference 12, capital 5 amos · 8.64, 5.76, 2.4 m',
    summary: 'Two bronze columns flank the entrance. Facing east from inside, Yachin stands on the right (south) and Boaz on the left (north).',
    citations: [
      vision('40:49', 'Places a column beside each porch pier.'),
      cite('Rashi on Yechezkel', '40:49', 'Connects these columns to Yachin and Boaz of the First Temple.'),
      cite('Radak on Yechezkel', '40:49', 'Distinguishes the two columns from the porch piers.'),
      kings('7:15–22', 'Supplies bronze, shaft and capital measures, lattice chains, pomegranates, lily forms and names.'),
      cite('Divrei HaYamim II', '3:17', 'Names the right and left columns.'),
    ],
    reconciliation: 'The scene borrows Solomon’s names and ornament. Fluting, pedestals and exact centres are modeled.',
  },
  {
    id: 'golden_vine', category: 'architecture', titleEn: 'Gefen Shel Zahav · golden vine', titleHe: 'גפן של זהב',
    focusAmos: view([-55.8, 28, 0], [-65.6, 31.5, 0], 54),
    dimension: 'Model spread 13 × 0.8 × 3 amos · 6.24 × 0.384 × 1.44 m',
    summary: 'Gold stems climb posts and spread leaves and grape clusters above the Heichal doorway.',
    citations: [
      middos('3:8', 'Records a gold vine trained on supports and gifts of individual leaves, grapes or clusters.'),
      bavli('Chullin', '90b', 'Discusses the account of the many priests needed to handle the vine.'),
    ],
    reconciliation: 'The earlier vine supplies the motif. The trellis, winding pattern and cluster count belong to the model.',
  },
  {
    id: 'roof_kalai_orev', category: 'architecture', titleEn: 'Ma’akeh and Koleh Orev', titleHe: 'מעקה וכלה עורב',
    focusAmos: view([-37, 117, 32], [-51, 108, 27], 38),
    dimension: 'Parapet 3 amos · 1.44 m. Iron strip 1 amah · 0.48 m',
    summary: 'A continuous strip of wrought iron, one amah high and sharp as a sword, runs around the top of the parapet on all four sides. The parapet itself rises three amos.',
    citations: [
      middos('4:6', 'R. Yehudah counts a parapet of four amos and excludes the Koleh Orev from the height of the House.'),
      house('4:3', 'The iron strip keeps birds from settling on the roof.'),
      peirushMiddos('4:6', 'The sword edge runs around all four sides of the parapet.'),
      bavli('Menachos', '107a', 'Connects the roof fitting with donations of iron.'),
    ],
    reconciliation: 'The model follows the first opinion in Middos, counting three amos for the parapet and one for the Koleh Orev.',
  },
  {
    id: 'ulam', category: 'architecture', titleEn: 'Ulam · entrance hall', titleHe: 'האולם',
    poiId: 'ulam', focusAmos: view([-48, 15, 0], [-64, 20, 0], 70),
    dimension: '20 wide × 11 deep amos · 9.6 × 5.28 m',
    summary: 'The porch lies between the columns and the Heichal doors. Two bread tables flank its open approach.',
    citations: [
      vision('40:48–49', 'Gives the pier and shoulder measures and the Hebrew twenty-by-eleven porch.'),
      middos('4:7', 'Includes an eleven-amah Ulam in the earlier longitudinal section.'),
      house('4:5', 'Includes the porch and its walls in the earlier transverse section.'),
      house('4:8', 'Gives a forty-amah entrance height and describes the open front.'),
    ],
    reconciliation: 'Bayis Sheni has the twenty-amah opening of Middos 3:7. In Bayis Shlishi, two three-amah shoulders leave fourteen amos clear. Both models show the five lintels, cedar ties, gold chains and crowns.',
  },
  {
    id: 'heichal_doors', category: 'architecture', titleEn: 'Folding doors of the Heichal', titleHe: 'דלתות ההיכל',
    focusAmos: view([-60, 18, -1], [-69, 19, 4], 64),
    dimension: 'Opening 10 × 20 amos · 4.8 × 9.6 m',
    summary: 'Four gold-faced leaves stand open in the jambs and against the inner wall. Look for cheruvim, palms, bosses and ring pulls.',
    citations: [
      vision('41:1–2, 23–25', 'Gives the entrance width, folding leaves and motifs shared with the walls.'),
      kings('6:31–35', 'Describes earlier olivewood and cypress doors with gilded relief.'),
      middos('4:1', 'R. Yehudah says all four doors fold back on themselves like an Artzmita within the opening.'),
      peirushMiddos('4:1', 'In his reading of R. Yehudah, each five-amah door folds in half. The outer and inner doors each take up 2½ amos, leaving a half-amah jamb at either end.'),
      house('4:7', 'The Rambam rules like the first opinion. The outer doors cover the thickness of the opening and the inner doors open against the walls of the hall.'),
    ],
    reconciliation: 'Cedar frames, the embossed surface, pulls and the open viewing position are choices. Bayis Rishon (I Melachim 6:31–32: gilded olivewood folding doors, with the Paroches and the golden chains of 6:21) and Bayis Shlishi (Yechezkel 41:23–25: two doors of two folding leaves each) both model folding Devir doors alongside the Paroches. The parted curtains in Shlishi and Rishon are a viewing convention. The Opposite-Folded Parochos (Amah Traksin) Shittah shows the opposite-folded arrangement of Yoma 5:1.',
  },
  {
    id: 'heichal', category: 'architecture', titleEn: 'Heichal · Holy Place', titleHe: 'היכל הקודש',
    poiId: 'heichal', focusAmos: view([-75, 15, 1], [-101, 16, 0], 64),
    dimension: '40 × 20 × 40 amos · 19.2 × 9.6 × 19.2 m',
    summary: 'The gold-lined hall holds the Menorah to the south, the Shulchan to the north and the incense altar farther east.',
    citations: [
      vision('41:1–2, 16–20', 'Gives the forty-by-twenty floor and the patterned walls.'),
      kings('6:17, 29–30', 'Gives an earlier forty-amah hall, carved walls and gold-covered flooring.'),
      house('4:3', 'Supplies forty amos of lower wall height in the earlier House.'),
      house('1:7', 'Locates the three sanctuary vessels in relation to one another.'),
      middos('4:2', 'Records two small wickets (pishpeshin) flanking the sides of the Great Gate, one on the north and one on the south. The Mishnah cites Yechezkel 44:2 for the south wicket, which no one entered.'),
      house('4:6', 'Places the wickets on either side of the Great Gate.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 8–9', 'Synthesizes the dimensions, elevations, and wall structure of the Ulam, Heichal, and Devir.'),
      cite('Rosh on Middos', '4:1–2', 'Explains the Great Gate of the Heichal, its wickets, and the sealing of the southern wicket.'),
      cite('Tzuras HaBayis', '4:1–7', 'Maps the plan of the Sanctuary halls, thickness of the walls, and the surrounding Ta’im.'),
    ],
    reconciliation: 'The gilded cornices and coffered ceiling divide the surfaces for the film. Yoma 33b and Menachos 98b place the Shulchan and the Menorah 2½ amos from the north and south walls; the model measures to the centerline of each vessel. I Melachim 6:18 names peka’im (gourds) and p’turi tzitzim (open flowers) in the carved walls. They accompany the dual-profile Keruvim and palms of Yechezkel 41:18–19 in the wall motif.',
  },
  {
    id: 'clerestory_windows', category: 'architecture', titleEn: 'High, outward-splayed windows', titleHe: 'חלוני שקופים אטומים',
    focusAmos: view([-88, 30, 2], [-93, 42, -10], 56),
    dimension: 'Ten inner openings 3 × 8 amos · 1.44 × 3.84 m',
    summary: 'Five high openings on each side widen toward the outside. The rays visible in the hall are a lighting effect.',
    citations: [
      vision('41:16, 26', 'Describes windows in the House and at the porch.'),
      kings('6:4', 'Calls Solomon’s windows shekufim atumim.'),
      bavli('Menachos', '86b', 'Reads the splay as narrow inside and broad outside, signifying light going forth.'),
      cite('Vayikra Rabbah', '31:7', 'Contrasts the light of the sanctuary with the needs of an ordinary house.'),
    ],
    reconciliation: 'The number and heights at Y = 37–45 amos, buttresses and illuminated shafts are cinematic choices.',
  },
  {
    id: 'paroches', category: 'architecture', titleEn: 'Paroches · woven partition', titleHe: 'פרוכת',
    poiId: 'curtain', focusAmos: view([-103, 16, 1], [-113, 17, 0], 67),
    dimension: 'Partition 2 amos · 0.96 m. Doorway 6 amos · 2.88 m wide',
    summary: 'Gathered panels on both faces of the partition frame a central view into the Devir.',
    citations: [
      ex('26:1, 31–33', 'Prescribes patterned cheruvim in three coloured yarns and linen. Rashi describes a lion on one side and an eagle on the other; Yoma 71b–72b distinguishes these four yarns from textiles containing gold thread. These woven figures differ from the child-faced Kapores cheruvim and Yechezkel’s wall reliefs.'),
      vision('41:3', 'Supplies the two-amah pier and the six-amah opening used here.'),
      bavli('Yoma', '52b', 'Describes offset openings in the outer and inner curtains and the passage between them.'),
      house('4:2', 'Explains the earlier wall, the one-amah uncertainty and use of two curtains.'),
      vessels('7:16–17', 'Discusses curtain production and the earlier Temple curtains.'),
      vessels('8:15', 'Explains the textile term ma’aseh choshev.'),
      cite('Rabbeinu Chananel on Yoma', '52b', 'Explains the opposite-end openings of the two Amah Traksin curtains in Bayis Sheni.'),
      cite('Ritva on Yoma', '51b–52b', 'Analyzes the doubt over the Amah Traksin thickness and the Kohen Gadol’s path between the curtains.'),
    ],
    reconciliation: 'The four-amah central gap, tiebacks, ring spacing and cedar supports serve the camera. The historical perutzah openings were at opposite ends. Shmos 26:32 specifies acacia posts.',
  },
  {
    id: 'kodesh_hakodashim', category: 'architecture', titleEn: 'Kodesh HaKodashim · Devir', titleHe: 'קודש הקודשים',
    focusAmos: view([-115, 15, 0], [-125, 16, 0], 76),
    dimension: '20 × 20 × 20 amos · 9.6 × 9.6 × 9.6 m',
    summary: 'The innermost room combines a square floor with the earlier cubical height and gold lining.',
    citations: [
      vision('41:4', 'Names the Holy of Holies and gives twenty amos in each horizontal direction.'),
      kings('6:20–22', 'Gives all three dimensions and the gold covering of Solomon’s Devir.'),
      house('4:1', 'Relates the Ark, its stone and concealment.'),
    ],
    reconciliation: 'The ceiling grid and wall registers are illustrative. Only the camera enters the room.',
  },
  {
    id: 'even_hashtiyah', category: 'architecture', titleEn: 'Even HaShtiyah · Foundation Stone', titleHe: 'אבן השתייה',
    focusAmos: view([-120, 11.25, 2.9], [-123.6, 10.1, 1.35], 38),
    dimension: '3 etzbaos · ⅛ amah · 0.06 m above the floor',
    summary: 'A low outcrop supports the Ark at Y = 10.125 amos. Its model footprint is 2½ × 4 amos (1.2 × 1.92 m).',
    citations: [
      cite('Mishnah Yoma', '5:2', 'Measures the stone’s projection after removal of the Ark as three fingerbreadths.'),
      bavli('Yoma', '53b–54b', 'Discusses the stone and the tradition behind its name.'),
      house('4:1', 'Locates the Ark on a stone in the west of the inner room.'),
    ],
    reconciliation: 'The builder centres the rock and Ark at X = −124 by default. An optional toggle shifts both west by five amos to X = −129 (see Even HaShtiyah · Rambam western placement) to depict Rambam’s western placement. Exact outline and offset are interpretive. The subterranean Matmoniyos cutaway also depicts the eastern winding branch toward Lishkas Dir HaEitzim, reconciling the two Chazal traditions on the Aron’s concealment: beneath the Devir (Yoma 53b) and beneath Dir HaEitzim (Shekalim 6:1–2, Yoma 54a).',
  },
  {
    id: 'even_hashtiyah_west', category: 'architecture', titleEn: 'Even HaShtiyah · Rambam western placement', titleHe: 'אבן השתייה במערב קודש הקודשים',
    focusAmos: view([-118.8, 13.6, 2.8], [-126.5, 11.4, 0], 58),
    dimension: 'Model reconstruction: 5 amos west of centre (X = −129)',
    summary: 'Rambam places the Foundation Stone and the Ark in the western part of the Kodesh HaKodashim without specifying a numeric distance. The toggle shifts the stone, Ark, cheruvim and relics five amos west while stretching the Ark poles to press the Paroches.',
    citations: [
      house('4:1', 'States that the stone stood in the western part of the Kodesh HaKodashim with the Ark upon it and the jar of manna and staff of Aharon before it.'),
      bavli('Yoma', '54a', 'Describes the poles of the Ark pressing forward against the Paroches.'),
    ],
    reconciliation: 'Because Rambam writes only “in its west” without an exact measure, the five-amah shift to X = −129 is explicitly a model reconstruction.',
  },
  {
    id: 'rambam_nested_taim', era: 'bayis_sheni', category: 'architecture', titleEn: 'Rambam Nested Ta’im and Yetzi’im', titleHe: 'התאים המקבילים והיציעים לרמב״ם',
    focusAmos: view([-78, 92, -62], [-106, 36, -24], 56),
    dimension: '5 nested spaces (6/6/5/3/5 = 25 a) · Yetzi’im 5/6/7 a',
    summary: 'Following Rambam’s autograph drawing, five nested parallel hollow spaces enclose each side of the House across three storeys (15 north, 15 south, 8 west = 38 Ta’im), with the five-door room on the middle storey above the Mesibah and exterior Yetzi’im galleries inside the tapered flanks.',
    citations: [
      house('4:5', 'Lists the cumulative widths of the walls, chamber, Mesibah and outer wall across twenty-five amos on each flank.'),
      house('4:6', 'Describes entering the northern pishpesh and walking westward into the Heichal.'),
      house('4:9–11', 'Details the stepped Yetzi’im galleries and the middle-storey five-door chamber above the Mesibah.'),
      peirushMiddos('4:3', 'Illustrates the nested parallel chambers and western cells.'),
    ],
    reconciliation: 'Coupled to the tapered lion footprint so the 5, 6 and 7-amah Yetzi’im stay strictly inside the outer flank wall (42 amos). The 0.8-amah wall skins and the X = −100 pishpesh entry are reconstructions.',
  },
  {
    id: 'azarah_amah_channel', era: 'bayis_sheni', category: 'architecture', titleEn: 'Azarah Amah · blood drainage channel', titleHe: 'אמת המים בעזרה',
    focusAmos: view([-20, 32, 62], [-18, 16, 42], 54),
    dimension: '1 amah wide · 0.48 m · south Azarah to Kidron',
    summary: 'A recessed one-amah stone channel runs across the southern Ezras Kohanim floor from a western inlet to a grated culvert at the Duchan, joining a northern tributary from the altar’s southwest Shitin drains on its way toward the Kidron Valley.',
    citations: [
      middos('3:2', 'States that the water channel ran through the Azarah and exited to the Kidron Valley.'),
      house('2:11–12', 'Traces the blood pouring from the twin southwest Shitin openings into the water channel leading out to the Kidron.'),
      bavli('Pesachim', '64a', 'Describes washing the Azarah floor with water from the channel.'),
    ],
    reconciliation: 'The northern Shitin tributary (X = −29.6 to −28.6) emerges at Z = 19.5 to clear the Kiyor, Kevesh tables and west side ramp, merging into the east–west channel at Z = 49.5 to 50.5. Exact alignment is a reconstruction.',
  },
  {
    id: 'moked_mikveh_tunnel', era: 'bayis_sheni', category: 'architecture', titleEn: 'Beis HaMoked · underground passage and mikveh', titleHe: 'המסיבה ובית הטבילה שתחת הבירה',
    focusAmos: view([-86, 22, -69], [-88, 10, -78], 56),
    dimension: '3-flight stair to Y = −8.55 a · vaulted mikveh chamber',
    summary: 'From the northwest chamber of Beis HaMoked, a three-flight winding descent passes beneath the northern podium and Herodian esplanade into a lamp-lit subterranean corridor leading to the vaulted Beis HaTevilah, complete with immersion basin, warming hearth and private alcove.',
    citations: [
      middos('1:6', 'Identifies the northwest chamber of Beis HaMoked as the way down to Beis HaTevilah.'),
      middos('1:9', 'Describes going through a lit passage below the Birah to the immersion bath and private facility.'),
      tamid('1:1', 'Adds that a fire burned there where the Kohen warmed himself after immersing.'),
    ],
    reconciliation: 'The Mishnah specifies the sequence of passage, lamps, bath and hearth without giving stair flights, depths or vault dimensions. All subterranean coordinates are reconstructions kept below the esplanade deck.',
  },
  {
    id: 'shitin_vault', era: 'bayis_sheni', category: 'architecture', titleEn: 'Shitin · subterranean libation vault', titleHe: 'חלל השיתין התת־קרקעי',
    focusAmos: view([-25, 19, 22], [-28.5, 13, 15.5], 50),
    dimension: '5 × 4.8 amos vaulted cavity · twin drain shafts · 1 × 1 a access',
    summary: 'Directly beneath the southwest corner of the altar and its 1 × 1 amah marble ring-slab lies a vaulted subterranean stone cavity. Twin vertical drain shafts descend from the nostril openings into the wine-dampened basin floor, alongside a stepped stone access shaft used to descend and clean the Shitin.',
    citations: [
      middos('3:2', 'Describes two openings like thin nostrils at the southwest corner of the altar draining into the channel and the Kidron.'),
      middos('3:3', 'Records the 1 × 1 amah marble tablet with its fixed ring through which they descended to clean the Shis.'),
      bavli('Sukkah', '49a', 'Teaches that the Shitin were hollowed down to the deep from the six days of Creation.'),
      house('2:11–12', 'Names the twin southwest openings Shitin and describes the marble tablet set into the floor below them.'),
    ],
    reconciliation: 'Primary sources establish the nostril drains, 1 × 1 amah ring-slab and deep cavity beneath them without giving exact vault dimensions. The chamber width, arch profile, foothold niches and outflow conduit are architectural reconstructions.',
  },
  {
    id: 'kipin_undercroft', era: 'bayis_sheni', category: 'architecture', titleEn: 'Kipin al Gabei Kipin · double-tier arches', titleHe: 'כיפין על גבי כיפין',
    focusAmos: view([-46, 12, 46], [-45, 8, 33], 52),
    dimension: 'Double-tier staggered vaults · pier over crown',
    summary: 'A hollow subterranean undercroft built as staggered arches atop arches beneath the Azarah floor. Each upper pier springs directly above the crown of a lower arch void, interrupting any unbroken vertical path so a hidden grave below (kever ha’tehom) could never transmit tumah upward.',
    citations: [
      cite('Mishnah Parah', '3:3', 'States that the Temple Mount and its courts stood upon vaults over vaults out of concern for a grave in the deep.'),
      bavli('Zevachim', '88a', 'Explains the double-vaulted foundation construction preventing tumah from ascending through solid stone.'),
      house('5:1', 'Records the structure of hollow arches resting upon staggered lower arches beneath the Temple precinct.'),
    ],
    reconciliation: 'Chazal establish the staggered arch-over-arch engineering principle without giving bay widths or vault heights. The cutaway bay spacing and under-floor depth shown beneath the Azarah are reconstructions kept strictly below the paving slab.',
  },
  {
    id: 'bor_hagolah_cisterns', era: 'bayis_sheni', category: 'architecture', titleEn: 'Bor HaGolah & Bor HaGadol · water cisterns', titleHe: 'בור הגולה ובור הגדול',
    focusAmos: view([-5, 22, 68], [-5, 10, 56], 52),
    dimension: 'Vaulted cisterns · draw-wheel shaft · Amas HaMayim inlet',
    summary: 'Directly beneath Lishkas HaGolah sits the subterranean Bor HaGolah stone cistern, connected by its circular masonry shaft to the wooden draw-wheel above. Nearby beneath the southern Azarah lies the twin-vaulted Bor HaGadol reservoir, fed by the Amas HaMayim aqueduct from Ein Eitam.',
    citations: [
      middos('5:4', 'Describes Lishkas HaGolah with its fixed wheel over the well supplying water to the entire Azarah.'),
      bavli('Eruvin', '104b', 'Rules on drawing water from Bor HaGolah using the permanently mounted wheel on Shabbos.'),
      bavli('Yoma', '31a', 'Identifies Ein Eitam as the elevated source feeding the Temple water system through the Amas HaMayim.'),
      house('5:17', 'Locates Lishkas HaGolah among the six chambers of the Azarah containing the well that supplied the courtyard.'),
    ],
    reconciliation: 'The sources attest the well curb, mounted wheel and water supply to the Azarah without recording subterranean cistern dimensions or pier counts. Chamber footprints, barrel vaults and aqueduct stubs are reconstructions below the Azarah slab.',
  },
  {
    id: 'moked_tadi_tunnel', era: 'bayis_sheni', category: 'architecture', titleEn: 'Beis HaKisei alcove & Sha’ar Tadi tunnel', titleHe: 'בית הכיסא ומסיבת יציאה לשער טדי',
    focusAmos: view([-98, 6, -98], [-90, -5, -140], 56),
    dimension: 'Subterranean vaulted exit · leaning-stone Tadi motif',
    summary: 'Beyond Beis HaTevilah sits the dignified recessed Beis HaKisei chamber behind its closed cedar privacy door, while the vaulted Mesibah corridor extends northward beneath the esplanade toward the northern Sha’ar Tadi exit, crowned by leaning twin stones echoing the gate above.',
    citations: [
      middos('1:9', 'Describes walking through the lit Mesibah beneath the Birah to immerse, warm by the fire and exit northward via Sha’ar Tadi.'),
      middos('2:3', 'Describes Sha’ar Tadi in the north as having no flat lintel, formed instead by two great stones leaning against each other.'),
      tamid('1:1', 'Records the privacy custom of the closed door: finding it locked indicated someone was inside, and open indicated it was vacant.'),
    ],
    reconciliation: 'The Mishnah provides the ritual sequence and Tadi gate form without giving exact tunnel coordinates or length. The subterranean corridor alignment, lamp spacing and stepped northern exit toward the Herodian wall are reconstructions kept beneath the esplanade deck.',
  },
  {
    id: 'leviim_instrument_vaults', era: 'bayis_sheni', category: 'architecture', titleEn: 'Levi’im vaults · walkable instrument stores', titleHe: 'לשכות כלי השיר הפתוחות לעזרת נשים',
    focusAmos: view([47, 12, 21], [28, 9, 20.5], 50),
    dimension: '2 vaults · 9 × 11 a each · 4 arched doorways',
    summary: 'Chambers hollowed directly beneath Ezras Yisrael open eastward at floor level into Ezras Nashim through four arched doorways. Within lie marble paving, cedar shelves, harps, lyres and stacked bronze cymbals lit by wall oil-lamps.',
    citations: [
      middos('2:6', 'Locates the chambers beneath Ezras Yisrael opening into Ezras Nashim for harps, lyres, cymbals and all musical instruments.'),
      bavli('Arachin', '11a', 'Discusses the instruments and song of the Levi’im in the Temple.'),
    ],
    reconciliation: 'The vault interiors, doorway count (two per side) and lamp sconces are reconstructions scaled to fit below the 7½-amah height difference between Ezras Nashim and Ezras Yisrael.',
  },
  {
    id: 'taim_side_chambers', category: 'architecture', titleEn: 'Ta’im · side chambers and Munach', titleHe: 'תאים ומונח',
    focusAmos: view([-161, 44, 66], [-113, 19, 23], 60),
    dimension: 'Clear widths 4 / 5 / 6 amos · 1.92 / 2.4 / 2.88 m',
    summary: 'Five cells north, five south and one west on each of three tiers give 33 rooms. The inner wall recedes as each tier widens.',
    citations: [
      vision('41:5–11', 'Begins with a six-amah wall and four-amah cell, then describes widening, supports and a five-amah clear strip.'),
      cite('Rashi on Yechezkel', '41:6', 'Counts eleven cells on each level and contrasts the earlier thirty-eight.'),
      cite('Metzudas David on Yechezkel', '41:6', 'Explains the three levels and how beams rest at the wall.'),
      middos('4:3–5', 'Counts thirty-eight earlier chambers and describes access between levels.'),
    ],
    subDetails: [
      detail('Ledges and upper terraces', [kings('6:5–6', 'Solomon’s five-, six- and seven-amah rooms give the precedent for widening by one amah per floor.')]),
      detail('Lulim · access precedent', [kings('6:8', 'Records winding access between storeys. The builder models floors and walls without an internal spiral stair.')]),
      detail('Munach · margin beside the cells', [vision('41:9–11', 'Describes the open space and entrances north and south.')], '5 amos · 2.4 m'),
    ],
    reconciliation: 'The scene uses seven-amah tiers and twelve-amah side bays. Five-amah partitions in Rashi’s longer calculation become two here.',
  },
  {
    id: 'gizrah', category: 'architecture', titleEn: 'Gizrah · western yard in this plan', titleHe: 'הגזרה',
    focusAmos: view([-160, 48, 47], [-160, 0, 6], 48),
    dimension: '20 amos · 9.6 m clear',
    summary: 'A paved gap separates the rear foundation of the House from the western building.',
    citations: [
      vision('41:10, 12–15', 'Mentions a twenty-amah space and grouped hundred-amah measures at the west.'),
      cite('Rashi on Yechezkel', '41:12', 'Identifies the Gizrah with the lofty House and the lower building with surrounding cells.'),
    ],
    reconciliation: 'Here the yard takes the remaining twenty of a hundred amos after the western block. Calling this space Gizrah is an interpretive label.',
  },
  {
    id: 'binyan_achorai', category: 'architecture', titleEn: 'Binyan Achorai · western building', titleHe: 'הבניין המערבי',
    poiId: 'west', focusAmos: view([-304, 106, -100], [-210, 20, 0], 58),
    dimension: '80 × 100 amos · 38.4 × 48 m outside. 70 × 90 amos · 33.6 × 43.2 m inside',
    summary: 'Five-amah walls complete the footprint. The western edge shares the perimeter foundation to close the 500-amah plan.',
    citations: [
      vision('41:12–15', 'Gives seventy and ninety amos and a five-amah wall, followed by measurements of a hundred.'),
      cite('Gra on Yechezkel', '41:12–15', 'Explains the 70 × 90 amos Binyan (80 × 100 exterior with five-amah walls) as a distinct building standing west of the Gizrah.'),
      cite('Tzuras HaBayis', '§§20–21', 'Tosefos Yom Tov maps the western Binyan as a separate 70 × 90 amos interior hall with five-amah walls beyond the twenty-amah Gizrah.'),
      cite('Abarbanel on Yechezkel', '41:12–15', 'Reads the western Binyan as a standalone rear structure completing the hundred-amah western span.'),
      cite('Rashi on Yechezkel', '41:12', 'Reads the Binyan together with the Sanctuary and its surrounding Ta’im chambers rather than as a separate rear block.'),
      cite('Radak on Yechezkel', '41:12', 'Considers whether these are measurements of the upper parts of the House.'),
      cite('Malbim on Yechezkel', '41:12', 'Analyses the House, cells and enclosure as distinct components in this calculation.'),
      middos('5:1', 'Records the eleven amos behind the House of Atonement in the Second Temple, framing the comparison with Yechezkel’s western space.'),
    ],
    reconciliation: 'An independent western structure follows the Vilna Gaon (Biur HaGra), Tosefos Yom Tov (Tzuras HaBayis §§20–21), and Abarbanel, whereas Rashi, Radak, and Malbim integrate these measures into the Sanctuary and its cells (selectable via the Shittah panel). The plinth, east door, two stair flights, upper windows and roof at Y = 36 are model choices.',
  },
  {
    id: 'prophetic_spring', category: 'architecture', titleEn: 'Water from the threshold', titleHe: 'מים מתחת מפתן הבית',
    poiId: 'water', focusAmos: view([-30, 21, 30], [-24, 4, 18], 68),
    dimension: 'Nominal source width 0.6 amah · 0.288 m',
    summary: 'Water emerges beneath the southern side of the threshold, passes south of the altar and flows east toward the valley.',
    citations: [
      vision('47:1–2', 'Fixes the source, direction, southern course and appearance outside the east gate.'),
      vision('47:3–12', 'Describes deepening waters and their distant effects beyond this local view.'),
      bavli('Yoma', '77b–78a', 'Discusses the flow from the House and its increasing depth.'),
    ],
    reconciliation: 'The channel, stepped crossings, hidden run under the ramp, Kidron terrain and turquoise colour are staged. Altar drains are separate.',
  },

  // Materials. These are art-direction swatches from COLORS, independent of lighting.
  {
    id: 'marble_wave_wall', category: 'materials', titleEn: 'Wave-like marble courses', titleHe: 'אבני שיש כוחלא ומרמרא',
    focusAmos: view([-25, 46, 37], [-50, 48, 37], 42),
    dimension: 'Nominal relief 0.08 amah · 0.0384 m',
    summary: 'Alternating courses catch highlights like waves. The palette uses green-grey Shish, blue-grey Kachal and pale Marmora.',
    citations: [
      bavli('Sukkah', '51b', 'Preserves descriptions of Herod’s stonework and its resemblance to waves.'),
      bavli('Bava Basra', '4a', 'Records variant materials, projecting and recessed rows, and the decision to leave the effect visible.'),
    ],
    reconciliation: 'The façade steps back 0.16 amah between alternate courses. The three-stone reading inspires #A9BFB6, #587D98 and #FAF5E9. The mineral identifications and colour values are uncertain.',
  },
  {
    id: 'jerusalem_limestone', category: 'materials', titleEn: 'Dressed limestone masonry', titleHe: 'אבני גזית',
    focusAmos: view([267, 7, 51], [248, 2, 41], 40),
    summary: 'Large pale blocks form the retaining base, enclosure and gate walls. The joints and dressed edges evoke Jerusalem ashlar.',
    citations: [
      kings('5:31', 'Names large, costly hewn foundation stones.'),
      kings('6:7', 'Describes stone prepared before it reached the building site.'),
      house('1:8–10', 'Discusses large stones, dressing outside the site and court paving.'),
    ],
    reconciliation: 'The local limestone appearance (#E7DCC5), Herodian-style margins and courses are visual choices. The altar has separate stone requirements.',
  },
  {
    id: 'pure_gold_relief', category: 'materials', titleEn: 'Gold covering and carved relief', titleHe: 'ציפוי זהב וכרובים ותמרים',
    focusAmos: view([-84, 18, 2], [-87, 19, 10], 43),
    summary: 'Cheruvim and palms repeat across the gilded interior and doors. Gold also picks out mouldings, floors and coffers.',
    citations: [
      vision('41:18–20, 25', 'Alternates palms with cheruvim and describes human and lion faces on the wall figures.'),
      kings('6:20–22, 29–35', 'Provides the precedent for gold overlay, carved wood, flowers and gilded floors.'),
      cite('Divrei HaYamim II', '3:5–7', 'Names gold of Parvayim in the earlier House.'),
      bavli('Yoma', '44b–45a', 'Distinguishes varieties of gold and associates Parvayim with a reddish shade.'),
    ],
    reconciliation: 'Warm #F4C458 represents gold. The names zahav tahor and Parvayim do not establish one modern karat grade or a measured hue.',
  },
  {
    id: 'corinthian_bronze', category: 'materials', titleEn: 'Burnished copper and bronze', titleHe: 'נחושת מוצהבת',
    focusAmos: view([-53, 16, 2], [-57.25, 16, 7.6], 50),
    summary: 'The same warm bronze finish appears on the eastern doors, porch columns and Kiyor.',
    citations: [
      bavli('Yoma', '38a', 'Compares the exceptional shine of Nicanor’s copper to gold.'),
      cite('Ezra', '8:27', 'Describes two fine shining copper vessels as precious as gold.'),
      ex('38:8', 'Names the copper mirrors used for the laver and its stand.'),
      kings('7:15', 'Specifies copper or bronze for Solomon’s two columns.'),
    ],
    reconciliation: '“Corinthian bronze” is a renderer name for #B87943. The texts do not establish a common alloy for these objects.',
  },
  {
    id: 'lebanon_cedar', category: 'materials', titleEn: 'Lebanon cedar and other woods', titleHe: 'ארזי הלבנון',
    focusAmos: view([-61, 26, 0], [-61, 49, 1], 48),
    summary: 'Cedar-coloured beams and panels frame the porch ceiling. The vessel tradition distinguishes acacia from the olivewood of the great cheruvim.',
    citations: [
      kings('5:20, 28', 'Places the cedar supply in Lebanon.'),
      kings('6:9–10, 15–18', 'Describes cedar beams, internal panelling and carved designs.'),
      vision('41:16', 'Describes wood covering near the windows without identifying a species.'),
    ],
    subDetails: [
      detail('Acacia · shittim', [ex('25:10, 23', 'Names acacia for the Ark and table.'), ex('30:1', 'Names it for the incense altar.')]),
      detail('Olivewood · atzei shemen', [kings('6:23, 28', 'Provides the wood and gold covering for the great cheruvim.')]),
    ],
    reconciliation: 'Cedar #905234, olivewood #BD9157 and acacia #985B37 are palette targets. Several overlaid cores are recorded only in the design data.',
  },
  {
    id: 'altar_whitewash_sid', category: 'materials', titleEn: 'Whole stones and lime wash', titleHe: 'אבנים שלמות וסיד',
    focusAmos: view([24, 7, -6], [15, 7, -5], 42),
    summary: 'A pale, continuous surface covers altar and ramp. The red dividing line stands out against it.',
    citations: [
      ex('20:22', 'Prohibits hewn altar stones and profaning them with a cutting tool.'),
      cite('Devarim', '27:5–6', 'Requires whole stones untouched by iron for the altar at Mount Eival.'),
      middos('3:4', 'Describes whole stones for altar and ramp and whitening before Pesach and Sukkos.'),
      house('1:14–16', 'Details disqualifying damage, iron contact and the twice-yearly whitening.'),
      house('2:16', 'Includes lime in the bonded masonry.'),
      middos('3:4', 'The Heichal was whitened once a year, on Pesach.'),
    ],
    reconciliation: 'The plaster texture and its brightness under changing light are model choices.',
  },
  {
    id: 'four_sacred_dyes', category: 'materials', titleEn: 'Three coloured yarns and fine linen', titleHe: 'תכלת ארגמן תולעת שני ושש',
    focusAmos: view([-107, 15, -2], [-112.4, 16, -5], 44),
    summary: 'The curtain and embroidery combine blue, purple, scarlet and pale linen. Shesh names a fibre and thread construction.',
    citations: [
      ex('25:4', 'Lists the three coloured materials and fine linen among the gifts.'),
      ex('26:1, 31', 'Combines them in figured curtains.'),
      vessels('8:13–15', 'Discusses the fibres, dyes, sixfold thread and weaving techniques.'),
    ],
    subDetails: [
      detail('Techeiles · blue #234CA4', [bavli('Menachos', '43b', 'Links techeiles with sea and sky.'), cite('Rambam, Hilchos Tzitzis', '2:1', 'Compares the colour to a clear sky.')], undefined, 'תכלת'),
      detail('Argaman · purple #783474', [vessels('8:13', 'Describes red-dyed wool. The scene selects a purple interpretation.')], undefined, 'ארגמן'),
      detail('Tolaas Shani · scarlet #B42238', [vessels('8:13', 'Describes wool coloured with the insect dye.')], undefined, 'תולעת שני'),
      detail('Shesh · linen #FFF8E8', [vessels('8:13–14', 'Identifies flax and specifies a sixfold thread where shesh is used.')], undefined, 'שש'),
    ],
    reconciliation: 'These are design swatches. Clothing textures, shadows and the rendered thread colours vary.',
  },
  {
    id: 'silver', category: 'materials', titleEn: 'Silver fittings and instruments', titleHe: 'כסף',
    focusAmos: view([-15, 7.4, 31], [-18, 5.5, 28], 40),
    summary: 'The west ramp table, bowls and priests’ trumpets reflect a cool silver tone.',
    citations: [
      cite('Bamidbar', '10:2', 'Specifies two hammered silver trumpets.'),
      cite('Mishnah Shekalim', '6:4', 'Names the silver table for service vessels.'),
      tamid('3:4', 'Lists gold and silver among the daily vessels.'),
    ],
    reconciliation: 'The silver target #CED8DF and the polish of the surfaces are illustrative.',
  },

  // Keilim and their fittings.
  {
    id: 'aron_habris', category: 'vessels', titleEn: 'Aron HaBris · Ark of the Covenant', titleHe: 'ארון הברית',
    poiId: 'ark', focusAmos: view([-118.6, 13, 3.3], [-124, 11.6, 0], 46),
    dimension: '2½ × 1½ × 1½ amos · 1.2 × 0.72 × 0.72 m',
    summary: 'The Ark rests on the stone beneath two sets of wings. Its long axis runs north–south and its poles extend east–west.',
    citations: [
      ex('25:10–22', 'Gives the chest, cover, fittings, testimony and paired cheruvim.'),
      ex('37:1–9', 'Describes their execution by Betzalel.'),
      house('3:12', 'Places the length of the Ark across the width of the House.'),
      house('4:1', 'Describes the Ark on the stone, associated relics and King Solomon’s deep winding subterranean Matmoniyos chamber where King Yoshiyahu concealed them.'),
      bavli('Yoma', '21a', 'Makom HaAron eino min hamidah (see also Megillah 10b): the Ark miraculously occupied zero measured space — ten amos remained to each wall inside the 20-amah Devir.'),
      cite('Likkutei Sichos', '16, 21', 'Expounds Makom HaAron eino min hamidah and Solomon’s Matmoniyos chamber (Parshas Terumah) as proof that the Ark’s sanctity was never broken and will re-emerge intact for the Third Temple.'),
      cite('Rabbeinu Gershom on Menachos', '98b', 'Explains the orientation of the Aron and its poles inside the Devir and how the staves reached the Paroches.'),
      cite('Shitah Mekubetzes on Menachos', '98b', 'Preserves Rishonim readings comparing the lengthwise and widthwise placement of the Ark’s carrying poles.'),
    ],
    subDetails: [
      detail('Gold-lined acacia chest', [ex('25:10–11', 'Gives the measurements and specifies gold inside and outside the wood.')]),
      detail('Zer Zahav · surrounding crown', [ex('25:11', 'Calls for a gold rim around the chest.')]),
      detail('Four rings and two Badim', [ex('25:12–15', 'Cast gold rings receive gold-clad poles that remain in place.'), bavli('Yoma', '54a', 'Discusses the House poles reaching and pressing against the curtain; the House poles are understood as ten amos, distinct from the Mishkan poles.')], 'House poles: 10 amos · 4.8 m; Mishkan poles distinct'),
      detail('Kapores · gold cover', [ex('25:17', 'Gives the length and breadth.'), bavli('Sukkah', '5a', 'Derives a thickness of one handbreadth.')], '2½ × 1½ × ⅙ amos · 1.2 × 0.72 × 0.08 m'),
      detail('Two integral Cheruvim', [ex('25:18–20', 'Hammered from the ends of the cover, facing one another with wings spread over it.')]),
      detail('Two Luchos inside', [cite('Devarim', '10:1–5', 'Describes placing the tablets in the Ark.'), bavli('Bava Basra', '14a', 'Gives six by six by three handbreadths per tablet.')], 'Each 1 × 1 × ½ amah · 0.48 × 0.48 × 0.24 m'),
      detail('Sefer Torah beside the tablets', [cite('Devarim', '31:26', 'Places the scroll beside the Ark.'), bavli('Bava Basra', '14a–b', 'Debates placement inside or on an external ledge. This model takes the inside reading.')]),
      detail('Tzintzenes HaMan · jar alongside', [ex('16:32–34', 'Reserves an omer of manna for later generations.'), bavli('Yoma', '52b', 'Lists the jar among the items hidden with the Ark.')]),
      detail('Mateh Aharon · staff alongside', [cite('Bamidbar', '17:23–25', 'The flowering staff is kept before the testimony.'), bavli('Yoma', '52b', 'Includes the staff among the concealed relics.')]),
    ],
    reconciliation: 'The restored display combines periods. Contents are inside the closed chest. The jar and staff stand outside, and the exact finishes, poses and display positions are illustrative.',
  },
  {
    id: 'solomon_cheruvim', category: 'vessels', titleEn: 'Solomon’s great Cheruvim', titleHe: 'כרובי שלמה',
    focusAmos: view([-115.5, 15.4, 0], [-126, 15, 0], 67),
    dimension: 'Each 10 amos high and across · 4.8 m. Each wing 5 amos · 2.4 m',
    summary: 'Two great gold-covered olivewood figures span the Devir. The inner wings meet while the outer tips reach opposite walls.',
    citations: [
      kings('6:23–28', 'Gives the figures’ wood, overlay, height, wings and wall-to-wall arrangement.'),
      kings('8:6–7', 'Places the Ark under their wings.'),
      bavli('Bava Basra', '99a', 'Discusses the problem of fitting bodies and wings into the room.'),
    ],
    reconciliation: 'I Melachim 6:23–28 describes Solomon’s ten-amah olivewood pair in the First Temple, whereas Yechezkel 41 does not mention them in the Third Temple (they are included in the Third Temple model as a study choice). Their curved feathers, youthful faces (ma’aseh tza’atzu’im, II Divrei HaYamim 3:10; Rashbam, Bava Basra 99a) and garments are illustrative.',
  },
  {
    id: 'menorah', category: 'vessels', titleEn: 'Menorah · seven lamps', titleHe: 'המנורה',
    poiId: 'menorah', focusAmos: view([-94.6, 12.8, 4.5], [-99, 11.7, 7.5], 48),
    dimension: '18 tefachim · 3 amos · 1.44 m to seats. Model span 3.9 amos · 1.872 m',
    summary: 'Six straight branches rise in pairs from a central shaft on the south side. The seven lamps run north–south.',
    citations: [
      ex('25:31–40', 'Specifies one hammered work of gold, branches, ornaments, lamps and tools.'),
      ex('37:17–24', 'Recounts the making of the lampstand and its fittings.'),
      bavli('Menachos', '98b', 'Presents the debate over north–south and east–west alignment.'),
      bavli('Menachos', '28b–29a', 'Details the height, ornament sequence and totals.'),
      house('3:1–12', 'Sets out fittings, heights, lamp directions and north–south alignment.'),
      cite('Likkutei Sichos', '21:164–171, 26', 'Demonstrates from Rambam’s handwritten Menachos 3:7 drawing and Rashi (Parshas Terumah) that the Menorah had straight diagonal branches, sharply inverted conical goblets radiating light outward, and a three-legged tripod base.'),
      cite('Ramban on Shmos', '25:31–36', 'Discusses the pure gold hammered work (mikshah) and the arrangement of the six branches rising symmetrically from the central shaft.'),
      cite('Sforno on Shmos', '25:31–37', 'Explains the light directed toward the central lamp symbolizing Torah wisdom illuminating the world.'),
    ],
    subDetails: [
      detail('Tripod and shaft', [house('3:2, 10', 'Gives three feet and an eighteen-handbreadth vertical sequence.')]),
      detail('Six diagonal branches', [cite('Rambam, Peirush HaMishnayos, Menachos', '3:7', 'The drawing tradition depicts straight diagonals. Exact slopes and spread are chosen here.')]),
      detail('22 Gevi’im · almond cups', [ex('25:33–34', 'Three on each branch and four on the stem give twenty-two.'), house('3:9', 'Describes a wide mouth and a narrow base.')]),
      detail('11 Kaftorim · knops', [house('3:1–3', 'Five on the shaft including the branch junctions, and one on each branch.')]),
      detail('9 Perachim · flowers', [house('3:1–3', 'Three on the stem including the base flower, and six on the branches.')]),
      detail('Seven Neiros and the Ner Ma’aravi', [house('3:7–8, 12', 'Six lamps face the middle one. The central lamp faces west in this arrangement.')]),
      detail('Even HaMa’alos · three steps', [tamid('3:9', 'Describes the stone used while tending the lamps.'), house('3:11', 'Places the three steps and tools in front of the Menorah.')]),
      detail('Melkachayim and Machtah · tongs and scoop', [ex('25:38', 'Specifies gold tools.'), house('3:6', 'Distinguishes these accessories from the gold weight of the lampstand.')]),
      detail('Kuz · gold cleaning vessel', [tamid('3:6, 9', 'Describes the jug-like vessel and its place during lamp tending.')]),
      detail('Bazach · half-log oil measure', [bavli('Menachos', '88b', 'Gives the half-log measure of oil for each lamp, poured with a measuring cup.')]),
      detail('Teni · gold ash basket', [tamid('3:9', 'Places the basket for the cleared wicks and ash beside the Kuz on the Even HaMa’alos.')]),
    ],
    reconciliation: 'The sculpted feet, ornament profiles, tool lengths and flame animation are illustrative.',
  },
  {
    id: 'shulchan', category: 'vessels', titleEn: 'Shulchan and Lechem HaPanim', titleHe: 'שולחן ולחם הפנים',
    poiId: 'table', focusAmos: view([-95, 13.3, -4], [-99, 12, -7.5], 49),
    dimension: '2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m',
    summary: 'Two stacks of six loaves stand on the northern table. Its long axis runs east–west.',
    citations: [
      ex('25:23–30', 'Gives dimensions, acacia, gold overlay, frame, rings, carrying poles and utensils.'),
      cite('Vayikra', '24:5–9', 'Prescribes twelve loaves, two arrangements, frankincense and weekly renewal.'),
      house('3:12–16', 'Describes orientation, supports, tubes and the entrance tables.'),
      cite('Ba’al HaTurim on Shmos', '25:24–25', 'Notes the three Zer Zahav crowns of the Aron, Shulchan, and Mizbeach HaZahav representing Torah, Kingship, and Priesthood.'),
      cite('Ramban on Vayikra', '24:5–9', 'Explains the enduring weekly miracle and covenantal symbolism of the Lechem HaPanim.'),
    ],
    subDetails: [
      detail('Misgeres and Zer Zahav', [ex('25:24–28', 'Prescribes a handbreadth frame with gold edging, rings and poles.')]),
      detail('Four Senifim', [cite('Mishnah Menachos', '11:6', 'Specifies forked gold supports, two for each stack.'), bavli('Menachos', '97a', 'They stand on the ground beside the table. The model stands them on the floor.')]),
      detail('28 Kanim · hollow half-tubes', [house('3:14–15', 'Fourteen per stack, distributed 3 + 3 + 3 + 3 + 2 across the five gaps.')]),
      detail('Twelve folded loaves', [cite('Mishnah Menachos', '11:5', 'Gives the ten-by-five-handbreadth measure before folding.'), bavli('Menachos', '94b', 'Debates box-like and boat-like forms. This model selects the open U profile.'), daily('5:9', 'Describes folding the projecting ends.')], 'Flat 0.8 × 0.4 m. Model folded envelope 0.432 × 0.48 × 0.16 m'),
      detail('Two Bazichei Levonah', [daily('5:2–3', 'Requires paired frankincense cups with the two arrangements.')]),
    ],
    reconciliation: 'The film approximates folded bread thickness, colour and texture. The tubes show the assembled display. Their removal and replacement are separate operations (Temidin UMusafin 5:11).',
  },
  {
    id: 'mizbeach_hazahav', category: 'vessels', titleEn: 'Mizbeach HaZahav · incense altar', titleHe: 'מזבח הזהב',
    poiId: 'incense', focusAmos: view([-91, 13.5, -3.5], [-95, 11.7, 0], 43),
    dimension: '1 × 1 × 2 amos · 0.48 × 0.48 × 0.96 m',
    summary: 'A square gold altar stands between the lampstand and table, four amos farther east in this scene.',
    citations: [
      ex('30:1–10', 'Gives the acacia core, gold covering, horns, rim, rings, poles and incense service.'),
      bavli('Yoma', '33b', 'Locates the incense altar farther out than the flanking vessels.'),
      house('3:17', 'Places the square altar between the other vessels and toward the entrance.'),
      vision('41:22', 'Describes a 2 × 2 × 3 amos wooden-core altar called a table; Chazal and the commentators explain it is wholly overlaid with pure gold, never bare exposed wood.'),
      bavli('Chagigah', '27a', 'Explicitly refutes bare exposed wood inside the Heichal (“Was it of wood? Was it not overlaid with gold?”), explaining why the verse refers to the gold-overlaid incense altar’s wooden core.'),
      cite('Radak on Yechezkel', '41:22', 'Identifies the 2 × 2 × 3 amos altar as the inner incense altar whose wooden core is wholly overlaid with pure gold.'),
      cite('Malbim on Yechezkel', '41:22', 'Explains the future 2 × 2 × 3 amos incense altar as a wooden core wholly overlaid with pure gold.'),
      house('1:12', 'Codifies that the inner golden altar is overlaid in gold, leaving no exposed wood inside the Sanctuary.'),
    ],
    subDetails: [
      detail('Four horns and Zer Zahav', [ex('30:2–5', 'The horns are integral to the altar. A gold rim surrounds it, with rings below for poles.')]),
      detail('Coals and rising Ketores', [tamid('6:2–3', 'Distinguishes spreading the coals from offering the incense.')]),
    ],
    reconciliation: 'The default scene follows the 1 × 1 × 2 amos measure of Shmos (Beis HaBechirah 3:17). The Shittah option renders Yechezkel 41:22’s 2 × 2 × 3 amos incense altar as a wooden core wholly overlaid with pure gold per Chagigah 27a, Radak, and Malbim — never bare exposed wood.',
  },
  {
    id: 'mizbeach_haolah', category: 'vessels', titleEn: 'Mizbeach HaOlah · outer altar', titleHe: 'מזבח העולה',
    poiId: 'altar', focusAmos: view([37, 30, 29], [0, 10, 0], 58),
    dimension: 'Tier widths 32 / 30⅓ / 28⅔ amos · 15.36 / 14.56 / 13.76 m',
    summary: 'Two five-tefach setbacks narrow the altar toward the 24⅔-amah fire area. The deck rises 53 handbreadths above the court and the horn tops reach 58.',
    citations: [
      house('2:1–3', 'Emphasizes the fixed site and relates the returning exiles’ altar to the future one.'),
      vision('43:13–17', 'Describes the stepped altar, hearth, horns and measuring units.'),
      middos('3:1', 'Gives the nominal square widths, ledges, walking space and twenty-four-amah fire area.'),
      house('2:5–10', 'Distinguishes five- and six-handbreadth units and measures the altar vertically.'),
      bavli('Yoma', '21b', 'Describes the Heavenly fire crouching like a lion (ari ravutz) atop Solomon’s altar (expounded in Likkutei Sichos, Tzav), and the absolute immutability of the Mizbeach’s site across every generation (Beis HaBechirah 2:1–2).'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 3–5', 'Reconciles the five- and six-tefach amah measures, altar setbacks, and the prophetic dimensions in Yechezkel 43.'),
      cite('Ra’avad on Eduyos', '8:6', 'Addresses the fixed site of the Mizbeach and bringing sacrifices even without a standing House.'),
      cite('Chazon Ish, Kodashim', 'Middos 3:1', 'Analyzes the exact setbacks, Sovev ledge, and hearth dimensions of the outer altar.'),
    ],
    subDetails: [
      detail('Yesod · projecting foundation', [house('2:10', 'Runs across north and west with one-amah returns on east and south. Most of the east and south projection is absent.')], 'Top 5 tefachim · 0.4 m'),
      detail('Sovev · encircling ledge', [house('2:7', 'Measures the climb and second setback.')], 'Top 35 tefachim · 2.8 m'),
      detail('Chut HaSikra · scarlet line', [house('2:9', 'Separates the upper and lower applications of blood at mid-height.')], 'Centre 29 tefachim · 2.32 m'),
      detail('Hearth deck and walking strip', [middos('3:1', 'Horn and footway allowances reduce the nominal 28-amah deck to a 24-amah fire area.')], 'Deck 53 tefachim · 4.24 m'),
      detail('Four hollow Karnos', [house('2:8', 'Each horn has a one-amah square plan and five-handbreadth height.')], 'Each 0.48 × 0.48 × 0.4 m'),
      detail('Three Ma’arachos', [bavli('Yoma', '45a', 'Records competing counts.'), daily('2:4, 7–9', 'Distinguishes the main fire, incense coals and fire maintained in reserve.')]),
      detail('Tapuach · mound of ash', [tamid('2:2', 'Describes collecting ashes in a mound near the middle.')], 'Model 5 × 5 × 1.8 amos · 2.4 × 2.4 × 0.864 m'),
      detail('Vertical smoke', [cite('Mishnah Avos', '5:5', 'Lists the resistance of the smoke pillar to wind.'), bavli('Yoma', '21b', 'Discusses how the column could incline without dispersing.')]),
      detail('Shitin · southwest drains', [middos('3:2–3', 'Describes two openings, drainage and access below.'), house('2:11–12', 'Names the openings and traces the drainage toward the Kidron. In Bayis Sheni and Ezra both openings feed the 1-amah Azarah water channel (see Azarah Amah · blood drainage channel).')]),
    ],
    reconciliation: 'Uses Rambam’s exact five-tefach setbacks (32, 30⅓ and 28⅔ amos; fire area 24⅔ amos) and handbreadth heights. Middos 3:1 rounds the upper widths to 30, 28 and 24 amos.',
  },
  {
    id: 'kevesh', category: 'vessels', titleEn: 'Kevesh · southern ramp', titleHe: 'כבש המזבח',
    poiId: 'ramp', focusAmos: view([-29, 23, 46], [0, 8.5, 29], 58),
    dimension: 'Model horizontal run 32 × 16 amos · 15.36 × 7.68 m',
    summary: 'A continuous incline leads north to the hearth. Two narrow branches reach the foundation and ledge.',
    citations: [
      ex('20:23', 'Prohibits ascending the altar by steps.'),
      middos('3:3', 'Locates the ramp to the south, gives its dimensions and names the western niche.'),
      house('2:13–15', 'Describes the approach, projecting portion, side ramps, recess and tables.'),
    ],
    subDetails: [
      detail('Kevesh HaYesod and Kevesh HaSovev', [bavli('Zevachim', '62b', 'Discusses the two smaller ramps and separation from the altar.'), house('2:14', 'Specifies the destinations of the side branches.')]),
      detail('Ravuvah · western recess', [middos('3:3', 'Identifies the recess for disqualified bird sin offerings.')]),
      detail('Two tables west of the incline', [cite('Mishnah Shekalim', '6:4', 'Marble receives portions and silver receives service vessels.')], 'Each model table 2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m'),
    ],
    reconciliation: 'The design assigns 32 amos to the full projection. Rambam distinguishes thirty on the ground. The 0.04-amah gap (19.2 mm), slope and branch angles are drawn for clearance.',
  },
  {
    id: 'kiyor', category: 'vessels', titleEn: 'Kiyor and Kano · laver and stand', titleHe: 'כיור וכנו',
    poiId: 'basin', focusAmos: view([-16, 10, 23], [-24, 5.7, 16], 46),
    dimension: 'Basin diameter 4, height 2 amos · 1.92 × 0.96 m',
    summary: 'A copper basin stands south of the line from the altar to the porch. Twelve spouts surround its bowl.',
    citations: [
      ex('30:18–21', 'Prescribes a copper basin, stand, water and washing before service.'),
      ex('38:8', 'Relates basin and base to the donated mirrors.'),
      middos('3:6', 'Places the laver between porch and altar, offset south.'),
      house('3:18', 'Describes simultaneous use of the twelve taps and provision against overnight invalidation.'),
    ],
    subDetails: [
      detail('Kano · stand', [ex('30:18', 'Specifies a copper base. The turned profile is decorative.')], 'Model 3 across × 1 high amos · 1.44 × 0.48 m'),
      detail('Twelve Dadim', [cite('Mishnah Yoma', '3:10', 'Credits Ben Katin with replacing two taps with twelve. Lion fittings and even spacing are artistic.')]),
      detail('Muchni · lifting mechanism', [bavli('Yoma', '37a', 'Describes the wheel associated with lowering the basin.'), cite('Rambam, Hilchos Bi’as HaMikdash', '5:14', 'Explains immersion or a water supply to address overnight water.')], 'Model wheel diameter 3½ amos · 1.68 m'),
    ],
    reconciliation: 'Basin dimensions, stone catchment, moving wheel and visible streams illustrate the service without reconstructing a complete hydraulic system.',
  },
  {
    id: 'beis_hamitbachayim', category: 'vessels', titleEn: 'Beis HaMitbachayim · northern service area', titleHe: 'בית המטבחיים',
    poiId: 'rings', focusAmos: view([19, 23, -18], [0, 5, -29], 61),
    summary: 'North of the altar, four rows of six floor rings lie beside eight low cedar-capped posts, and the eight marble tables stand between those posts.',
    citations: [
      middos('3:5', 'Describes rings, posts, cedar caps, iron hooks and marble tables.'),
      tamid('3:5', 'Places these fittings in the daily offering narrative.'),
      house('5:13–14', 'Sets out the northern service spaces and eight tables.'),
      tamid('4:1', 'For the daily lamb one Kohen receives the blood in a Mizrak and goes straight to the altar corners. No row of Kohanim hands the bowls on.'),
    ],
    subDetails: [
      detail('24 Taba’os · floor rings', [middos('3:5', 'Gives both six rows of four and four of six. The model uses the second reading.')]),
      detail('Eight Nanasim and Ankalios', [tamid('3:5', 'Describes short posts capped with cedar and three levels of hooks.')], 'Model posts 4 amos · 1.92 m high'),
      detail('Eight marble tables between the posts', [middos('3:5', 'Says the marble tables stood between the posts.'), cite('Mishnah Shekalim', '6:4', 'Counts eight marble tables for washing in this area.')], 'Each model table 2 × 1½ × 1½ amos · 0.96 × 0.72 × 0.72 m'),
    ],
    reconciliation: 'The spacing, orientation and bronze ring finish fit this court. Each marble table stands in the gap between two neighbouring posts, as Middos 3:5 says. The shuros of Kohanim who pass bowls from hand to hand were only for the Korban Pesach, so the Tamid and the ordinary offerings here show one Kohen who carries his Mizrak himself.',
  },
  {
    id: 'ulam_tables', category: 'vessels', titleEn: 'Bread tables of the Ulam', titleHe: 'שולחנות האולם',
    focusAmos: view([-59.8, 13.7, -1.4], [-63, 11.3, -7], 45),
    dimension: 'Each 2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m',
    summary: 'The incoming bread has a marble table and the outgoing bread a gold one, preserving its level of sanctity.',
    citations: [
      cite('Mishnah Menachos', '11:7', 'Explains why the bread leaves the gold table for another gold surface.'),
      cite('Mishnah Shekalim', '6:4', 'Includes the pair in the inventory of thirteen tables.'),
      house('3:16', 'Places both in the Ulam at the entrance.'),
      daily('5:4–5', 'Describes exchange and removal to the gold table.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 6–7', 'Codifies the Ulam and Azarah tables, including the marble and gold bread tables and the rule of ma’alin b’kodesh.'),
      cite('Tosafos on Menachos', '99a', 'Analyzes the simultaneous entry and departure of the two teams carrying the Lechem HaPanim.'),
    ],
    reconciliation: 'This view faces the northwest marble table. The southeast gold table, diagonal spacing and matching dimensions are staged.',
  },
  {
    id: 'service_vessels_93', category: 'vessels', titleEn: 'The 93 daily service vessels', titleHe: 'תשעים ושלושה כלי שרת',
    focusAmos: view([-33, 8, -29], [-32, 6, -40.5], 55),
    summary: 'Four cedar shelves hold 88 pieces. Two silver bowls, a smaller gold bowl and two gold scoops on the silver ramp table complete the display of 93.',
    citations: [
      tamid('3:4', 'Counts ninety-three gold and silver vessels brought out of Lishkas HaKeilim. It speaks only of fetching the vessels, and does not describe a row that passes bowls.'),
      house('1:18–19', 'Discusses metals used for service vessels and upgrading them to gold.'),
    ],
    subDetails: [
      detail('Mizrakim · pointed bowls', [cite('Mishnah Pesachim', '5:5', 'Describes gold and silver bowls without flat bases in the Pesach service. The display adds cradles.')]),
      detail('Machtos and cups', [tamid('5:4–5', 'Distinguishes the incense implements and the silver and gold coal pans. The shelf assortment is illustrative.')]),
      detail('Magrefah and music', [tamid('5:6', 'Describes a signal between the porch and altar.'), vessels('3:4', 'Lists instruments including kinor, nevel and trumpets. The instruments and shofaros are outside the displayed count.')]),
    ],
    reconciliation: 'The 88 + 5 allocation, shelf location, vessel types and proportions are a display convention. Handheld props illustrate other moments. Tamid 3:4 refers only to bringing out the vessels; the passing of bowls along a shurah is not part of it.',
  },
  {
    id: 'magrefah', category: 'vessels', titleEn: 'Magrefah · signal by the porch', titleHe: 'מגרפה',
    focusAmos: view([-30, 7, -5], [-34, 4.4, -8], 33),
    dimension: 'Nominal 2 × 1 × 0.6 amos · 0.96 × 0.48 × 0.288 m',
    summary: 'A bronze-coloured implement with ten pipes and a wooden handle lies between the altar and porch.',
    citations: [
      tamid('5:6', 'Describes a loud signal calling priests and Levites to their duties.'),
      bavli('Arachin', '10b–11a', 'Preserves traditions of a many-voiced instrument with ten openings.'),
    ],
    reconciliation: 'The model combines the signal and musical traditions in a speculative shape. The rake held at the fire illustrates a separate task.',
  },
  {
    id: 'kalpi_goralos', category: 'vessels', titleEn: 'Kalpi and Goralos · the Yom Kippur lots', titleHe: 'הקלפי ושני הגורלות',
    dimension: 'Opening fits two hands · two equal lots',
    summary: 'The Kohen Gadol drew two lots from a wooden box, one in each hand, and so chose between the two goats. The lots were of boxwood until Ben Gamla made them of gold.',
    citations: [
      cite('Vayikra', '16:7–10', 'Aharon places lots on the two goats, one lot for Hashem and one for Azazel.'),
      yoma('3:9', 'The kalpi held two lots. They were of boxwood, and Ben Gamla made them of gold and was praised for it.'),
      yoma('4:1–2', 'He stirs the kalpi and brings up the two lots. Then he ties a tongue of crimson wool to the head of the goat that is sent away.'),
      bavli('Yoma', '37a', 'The two lots must match. One may not be of gold and the other of silver, or one large and the other small.'),
      bavli('Yoma', '39a', 'Rava teaches that the kalpi was of wood, was not a sacred vessel and held only two hands, so that he could not choose a lot by touch.'),
      cite('Rambam, Hilchos Avodas Yom HaKippurim', '3:1–3', 'Rules that the lots were of wood and in the Second Temple of gold, and that the kalpi was a non-sacred wooden vessel.'),
    ],
    subDetails: [
      detail('Why the kalpi was not of gold', [bavli('Yoma', '39a', 'A sacred vessel is not made of wood. The Gemara asks why they did not use silver or gold and answers that the Torah spares the money of Yisrael.')]),
      detail('Crimson wool', [yoma('4:2', 'One crimson strip marks the goat that is sent away. Another marks the goat for slaughter, at the place of its slaughter.')]),
    ],
    reconciliation: 'The sources give the material of the kalpi and the size of its opening. Its turned outline, the inner chamber and the rectangular form of the lots are choices of the model.',
    certainty: {
      level: 'explicit',
      en: 'The Mishnah, the Gemara and the Rambam state the materials and the opening for two hands. The shapes are illustrative.',
      he: 'במשנה, בגמרא וברמב״ם מפורשים החומרים ושיעור הפתח לשתי ידיים. הצורות בדגם משוערות.',
    },
  },
  {
    id: 'shohevah_lampstands', category: 'vessels', titleEn: 'Golden lampstands of Simchas Beis HaSho’evah', titleHe: 'מנורות שמחת בית השואבה',
    dimension: '50 amos high · 24 m',
    summary: 'Golden lampstands stood in the Ezras Nashim on the nights of Sukkos. Each had four golden bowls and four ladders, and four young Kohanim filled the bowls with 120 log of oil.',
    citations: [
      cite('Mishnah Sukkah', '5:2', 'Counts four golden bowls and four ladders for each lampstand, and four young Kohanim with jugs of oil.'),
      cite('Mishnah Sukkah', '5:3', 'The wicks were torn from worn trousers and sashes of the Kohanim. Every courtyard in Yerushalayim was lit.'),
      bavli('Sukkah', '52b', 'Gives the height as fifty amos, and explains that each jug held thirty log, 120 log in all.'),
      bavli('Sukkah', '53a', 'A woman could sort wheat by the light of the Beis HaSho’evah.'),
    ],
    reconciliation: 'The sources do not describe the shaft and the arms, and do not say of what the ladders and the jugs were made. The bowls and the jug are enlarged so that they can be seen on a lampstand of this height.',
    certainty: {
      level: 'explicit',
      en: 'The Mishnah and the Gemara state the height, the four golden bowls, the ladders and the oil. The form of the shaft is illustrative.',
      he: 'במשנה ובגמרא מפורשים הגובה, ארבעת ספלי הזהב, הסולמות ומידת השמן. צורת הקנה בדגם משוערת.',
    },
  },
  {
    id: 'sacred_measures', category: 'vessels', titleEn: 'Sacred measures · Issaron, Hin and Log', titleHe: 'כלי המידות · עשרון, לוג והין',
    dimension: '2 dry measures · 7 liquid measures',
    summary: 'The Issaron and half Issaron measured flour. Following Tanna Kamma (Mishnah Menachos 9:2) and the Rambam (Klei HaMikdash 1:16–19), seven separate unmarked liquid vessels — from the whole Hin (preserved from Moshe’s Shemen HaMishchah) down to a quarter Log — measured wine, oil, and water for the service.',
    citations: [
      cite('Mishnah Menachos', '9:1', 'Lists two dry measures. The Issaron served all the meal offerings and the half Issaron divided the Chavitin of the Kohen Gadol.'),
      cite('Mishnah Menachos', '9:2', 'Tanna Kamma lists seven separate unmarked liquid vessels (Hin, ½, ⅓, ¼ Hin, Log, ½, ¼ Log); Rabbi Elazar bar Tzadok holds the alternative view that internal marks inside a single Hin measured the portions for a bull, a ram, and a lamb instead of separate fractional Hin vessels.'),
      cite('Mishnah Menachos', '9:3', 'Gives the use of the quarter, half and whole Log, with six Log for a bull, four for a ram and three for a lamb.'),
      cite('Bamidbar', '15:4–10', 'Gives a quarter Hin for a lamb, a third for a ram and half a Hin for a bull.'),
      vessels('1:16–19', 'Codifies Tanna Kamma’s seven separate unmarked liquid vessels (with Moshe’s whole Hin preserved for the Shemen HaMishchah) and two dry measures; liquid measures were anointed inside and outside and dry measures only inside.'),
    ],
    subDetails: [
      detail('Alternative view · Rabbi Elazar bar Tzadok’s marked Hin', [cite('Mishnah Menachos', '9:2', 'Rabbi Elazar bar Tzadok holds that graduation marks inside a single Hin replaced the separate ½, ⅓, and ¼ Hin vessels; this alternative view is noted here without blending it into Tanna Kamma and Rambam’s seven separate unmarked vessels.')], '½, ⅓ and ¼ Hin marks (alternative view)'),
    ],
    reconciliation: 'The model follows Tanna Kamma and the Rambam (Klei HaMikdash 1:16–19), rendering seven separate unmarked liquid vessels (including the whole Hin preserved from Moshe’s Shemen HaMishchah) alongside the two dry measures. Rabbi Elazar bar Tzadok’s alternative view of marks inside a single Hin (Mishnah Menachos 9:2) is documented in the citations without blending the two opinions. Volumes follow a Revi’is of 86.4 cm³; vessel profiles and metals are illustrative.',
    certainty: {
      level: 'locked',
      en: 'The Mishnah and the Rambam codify the seven separate unmarked liquid measures and two dry measures (with Rabbi Elazar bar Tzadok’s marked-Hin view noted in the citations). Vessel profiles are illustrative.',
      he: 'המשנה והרמב״ם מונים את שבע מידות הלח הנפרדות בלא שנתות ואת שתי מידות היבש (ושיטת רבי אלעזר בר צדוק בדבר השנתות שבהין מצוינת במקורות). צורות הכלים משוערות.',
    },
  },
  {
    id: 'musical_instruments', category: 'vessels', titleEn: 'Kinor, Nevel, Shofar and trumpets', titleHe: 'כינור נבל שופר וחצוצרות',
    focusAmos: view([27, 9, 21], [35, 7, 16.7], 48),
    summary: 'Six kinoros and two nevalim accompany two silver trumpets. One curved shofar rests at the end of each platform.',
    citations: [
      cite('Divrei HaYamim I', '15:16–22', 'Associates Levites with singing and string instruments at the Ark procession.'),
      vessels('3:3–5', 'Distinguishes song, accompaniment and priestly trumpet playing.'),
    ],
    subDetails: [
      detail('Kinor and Nevel', [cite('Mishnah Arachin', '2:5–6', 'Discusses numbers of instruments and Levites. This ensemble is a sample.')]),
      detail('Two resting shofaros', [cite('Mishnah Rosh Hashanah', '3:3–4', 'Distinguishes the horns and trumpets of special occasions. Their resting places are invented for display.')]),
      detail('Two Chatzotzros', [cite('Bamidbar', '10:2, 8–10', 'Calls for hammered silver trumpets played by priests.')]),
    ],
    reconciliation: 'The ten- and twelve-string designs and gold bands on the curved shofaros are illustrative. The film score is contemporary.',
  },

  // People and vestments. All figure views use the standing station, before animated offsets.
  {
    id: 'kohen_gadol', category: 'garments', titleEn: 'Kohen Gadol · eight Bigdei Zahav', titleHe: 'כהן גדול בבגדי זהב',
    focusAmos: view([-97.2, 12.5, 3.2], [-93.6, 11.95, 0], 49),
    summary: 'The High Priest faces west at the golden altar in the eight garments for ordinary service.',
    citations: [
      ex('28:2–5', 'Introduces the garments of honour and beauty, their craftsmanship and materials.'),
      ex('39:1–31', 'Recounts the making of the priestly garments.'),
      bavli('Yoma', '71b–72a', 'Discusses the four and eight garments and the construction of their threads.'),
      vessels('8:1–3', 'Distinguishes ordinary garments, gold garments and the white garments of Yom Kippur.'),
    ],
    subDetails: [
      breeches, tunic, sash,
      detail('Mitznefes · wrapped turban', [ex('28:39', 'Specifies fine linen for the turban.'), vessels('10:3', 'Places the turban with the other upper garments.')]),
      detail('Me’il · robe', [ex('28:31–35', 'Prescribes blue wool with gold bells and coloured pomegranates.')]),
      detail('Ephod · back garment', [ex('28:6–14', 'Sets two shoham stones on the shoulders, with six tribal names on each.')]),
      detail('Choshen Mishpat · breastplate', [ex('28:15–30', 'Specifies the folded square, stones and fastenings over the heart.')]),
      detail('Tzitz · forehead plate', [ex('28:36–38', 'Specifies pure gold, an engraved dedication and a blue cord. The display reads קדש לה׳, written without the vav as in the verse.')]),
      detail('Avnet · thirty-two amos long', [vessels('8:19', 'Gives the sash a length of thirty-two amos, wound around the body.')]),
      detail('Thread construction · six-ply yarns and a twenty-eight-ply thread', [bavli('Yoma', '71b–72a', 'For the Choshen and Ephod, each yarn is six-ply: techeles, argaman, scarlet wool and fine linen. One gold strand is added to each yarn, making a combined thread of twenty-eight strands.')]),
      detail('Me’il · seamless woven neck opening', [ex('28:32', 'Specifies a neck opening with a woven binding, so that it does not tear.'), bavli('Yoma', '72b', 'Teaches that the robe is woven whole, without a seam.')]),
      detail('Choshen · folded pocket for the Urim VeTumim', [ex('28:16, 30', 'Specifies a folded square, and places the Urim VeTumim inside the Choshen.')]),
      detail('Shamir · engraving the twelve tribal names', [bavli('Sotah', '48b', 'Teaches that the Shamir engraved the names on the stones of the Ephod and Choshen.')]),
    ],
    reconciliation: 'Vayikra 16:4 describes the separate linen service. Here the tunic shows above and below the robe, and the breeches are a wardrobe designation under the tunic.',
  },
  {
    id: 'choshen_mishpat', category: 'garments', titleEn: 'Choshen Mishpat · twelve stones', titleHe: 'חושן המשפט',
    focusAmos: view([-95.65, 12.98, 0.18], [-93.97, 12.7, 0], 24),
    dimension: 'One span square · ½ × ½ amah · 0.24 × 0.24 m nominal',
    summary: 'The folded breastplate holds four rows of three gold settings. Read each row in the order of the stone names in Shmos.',
    citations: [
      ex('28:15–30', 'Prescribes the folded span, four rows, seal engravings, chains, rings and blue cords.'),
      vessels('9:5–8', 'Explains the gold threads, settings, names and suspension. Reuven and Binyamin mark the ends.'),
      cite('Rashi on Shmos', '28:21', 'Explains the names engraved on individual stones.'),
      cite('Shmos Rabbah', '38:9', 'Lists the tribal associations used here in four rows.'),
      cite('Rabbeinu Bachya on Shmos', '28:15:1', 'Gives the sequence and discusses additional letters engraved on the stones.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 31', 'Codifies the Tzitz, Me’il, Choshen, and Ephod construction, gemstones, and halachic attachments.'),
      cite('Ba’al HaTurim on Shmos', '28:17–21', 'Highlights the tribal stone counts and the gematria links across the four rows of the Choshen.'),
    ],
    subDetails: stoneDetails,
    reconciliation: 'The Hebrew names and order follow the verses. English mineral labels are tentative glosses. Cuts, colours and reflections are illustrative. Tribe labels explain the tradition without claiming legible engravings on the mesh.',
  },
  {
    id: 'ephod', category: 'garments', titleEn: 'Ephod and shoulder stones', titleHe: 'אפוד ואבני שוהם',
    focusAmos: view([-91, 13.7, -1.6], [-93.45, 12.65, 0], 47),
    summary: 'A woven back piece and shoulder straps carry paired shoham settings. Gold chains and blue ties connect the breastplate.',
    citations: [
      ex('28:6–14, 22–28', 'Describes patterned cloth, shoulder stones bearing six names each and attachment of the Choshen.'),
      ex('39:2–7', 'Describes cutting beaten gold into threads to work among the fibres.'),
      vessels('9:5, 8–11', 'Describes weaving, shoulder arrangements, rings, cords and placement on the body.'),
    ],
    reconciliation: 'The dark onyx-like appearance and the visible weave are illustrative. The shoulder stones have a different inscription scheme from the twelve breastplate stones.',
  },
  {
    id: 'tzitz', category: 'garments', titleEn: 'Tzitz · gold forehead plate', titleHe: 'ציץ נזר הקודש',
    focusAmos: view([-95.6, 13.65, 0.1], [-93.97, 13.53, 0], 21),
    dimension: '2 etzbaos · 1/12 amah · 0.04 m nominal width',
    summary: 'Blue ties secure a curved gold plate. Its one-line inscription reads קדש לה׳ (spelled without the vav, Shmos 28:36; Rambam, Hilchos Klei HaMikdash 9:1) using an abbreviated Divine Name.',
    citations: [
      ex('28:36–38', 'Specifies gold, the dedication, forehead placement and techeiles fastening.'),
      bavli('Shabbos', '63b', 'Records two fingerbreadths, a two-line layout and an eyewitness account of one line.'),
      vessels('9:1–2', 'Describes raised lettering and cords and accepts a single line.'),
    ],
    reconciliation: 'The abbreviated spelling, typeface, border and relief map are modern display choices.',
  },
  {
    id: 'meil', category: 'garments', titleEn: 'Me’il · robe, bells and pomegranates', titleHe: 'מעיל פעמונים ורימונים',
    focusAmos: view([-94.6, 11.1, 2.4], [-93.6, 11, 0], 37),
    summary: 'A deep blue woven robe carries 72 gold bells (36 in front and 36 in back) alternating with woven pomegranates in blue, purple and scarlet per the default Rambam 72-bell ruling. The alternate opinion records 36 bells, and Ra’avad holds the robe was woven as a single unsplit piece with the bells placed inside the pomegranates.',
    citations: [
      ex('28:31–35', 'Describes the robe, woven opening, three-colour fruit and sounding bells.'),
      ex('39:22–26', 'Describes the alternation around the hem.'),
      bavli('Zevachim', '88b', 'Records both seventy-two bells and R. Dosa’s report in the name of R. Yehudah of thirty-six.'),
      vessels('9:3–4', 'Describes the sleeveless robe and seventy-two bells, thirty-six on each side.'),
      cite('Ra’avad, Hasagos on Klei HaMikdash', '9:3–4', 'Holds the robe was unsplit at the sides and notes the view placing the gold bells inside the woven pomegranates.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 31', 'Reviews the 72 vs. 36 bell tradition, the woven pomegranates, and the Tzitz, Choshen, and Ephod laws.'),
      cite('Tosafos on Zevachim', '88b', 'Discusses the 36 versus 72 bells on the hem of the Me’il and their atonement function.'),
    ],
    reconciliation: 'The default Rambam 72-bell Shittah models 72 gold bells (36 front + 36 back) alternating with pomegranates, while the alternate option shows 36 bells. Ra’avad’s unsplit robe and enclosed bells are noted here for study.',
  },
  {
    id: 'kohen_hedyot', category: 'garments', titleEn: 'Kohen Hedyot · four garments', titleHe: 'כהן הדיוט',
    focusAmos: view([16, 6.5, 13], [21, 5.9, 10], 44),
    summary: 'The ordinary priests serve barefoot in linen garments with a coloured embroidered sash. The scene includes 25 ordinary Kohanim.',
    citations: [
      ex('28:40–43', 'Specifies tunics, sashes, head coverings and linen breeches for the sons of Aharon.'),
      vessels('8:1, 10:4', 'Enumerates the four pieces and requires the proper garments during service.'),
      bavli('Zevachim', '24a', 'Discusses direct contact between the serving priest’s feet and the sanctified pavement.'),
    ],
    subDetails: [
      breeches, tunic,
      detail('Migbaas · wrapped linen head covering', [ex('39:27–28', 'Names the fine-linen caps.'), vessels('8:2', 'Distinguishes the way the ordinary priest wraps his head covering.')]),
      sash,
    ],
    reconciliation: 'Heights, individual faces, beard and side-lock styles, pleats, knots and hand poses are artistic. The hidden breeches are included in the garment list.',
  },
  {
    id: 'leviim_choir', category: 'garments', titleEn: 'Levi’im · singers and musicians', titleHe: 'הלויים המשוררים',
    focusAmos: view([24, 8, -14], [35, 7.5, -13], 52),
    summary: 'Eight Levites play strings on the two platforms. Two further Levites stand watch in the outer court.',
    citations: [
      cite('Divrei HaYamim I', '15:16–22', 'Names Levites serving through song and instruments.'),
      bavli('Arachin', '11a', 'Discusses the scriptural basis of song as Temple service.'),
      tamid('7:3–4', 'Describes the signal to sing and the psalms for the days of the week.'),
      vessels('3:2–4', 'Distinguishes gatekeepers, singers and instrumental accompaniment and specifies at least twelve singers.'),
    ],
    reconciliation: 'The eight players illustrate accompaniment. A full singing complement is outside this scene. Tunics, wraps, borders and sashes are costume choices.',
  },

  // The eleven station activities combine different points in the service.
  {
    id: 'avodah_ketores', category: 'avodah', titleEn: 'Ketores · incense service', titleHe: 'הקטרת הקטורת',
    focusAmos: view([-95.8, 13.6, -3.6], [-94.5, 12.4, 0], 45),
    summary: 'The Kohen Gadol holds a pan above the golden altar. Wisps rising from the coals mark the incense service.',
    citations: [
      ex('30:7–8', 'Connects the morning and afternoon incense with tending the lamps.'),
      tamid('6:2–3', 'Separates spreading the coals from offering incense and describes withdrawal of the people.'),
      bavli('Kerisos', '6a', 'Discusses the incense mixture and its daily division.'),
      daily('3:1–9', 'Describes twice-daily service, clearing the area, utensils, coals and the instruction to the High Priest.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 19–20', 'Codifies the eleven Ketores spices, compounding quantities, Kipas HaYarden, and the Aron’s transport laws.'),
      cite('Ra’avad on Tamid', '6:2–3', 'Explains the spreading of the coals (ridud), the prostration, and the exit from the Heichal during the incense service.'),
    ],
    reconciliation: 'The combined pan gesture compresses successive tasks. The nearby lamp and bread attendants represent other moments.',
  },
  {
    id: 'avodah_menorah', category: 'avodah', titleEn: 'Hatavas HaNeiros · tending the lamps', titleHe: 'הטבת הנרות',
    focusAmos: view([-96, 13, 3.5], [-98.6, 12.7, 7.3], 44),
    summary: 'A priest reaches toward a lamp with wick tongs and holds a small oil jug in his other hand.',
    citations: [
      ex('27:20–21', 'Requires clear beaten olive oil and assigns the lamps to Aharon and his sons.'),
      ex('30:7–8', 'Links morning tending and lighting toward evening with the incense.'),
      tamid('3:9, 6:1', 'Describes the staged tending of the lamps.'),
      daily('3:10–12', 'Discusses oil, replacement wicks, cleaning and rekindling.'),
    ],
    reconciliation: 'The simultaneous flames and continuous motion illustrate the task. The figure stands at floor level beside the stepped stone.',
  },
  {
    id: 'avodah_shulchan', category: 'avodah', titleEn: 'Shabbos · renewal of the bread', titleHe: 'סידור לחם הפנים',
    focusAmos: view([-95.4, 13.4, -4.5], [-99, 12.2, -6.6], 49),
    summary: 'A priest holds a frankincense cup by the northern table, recalling the weekly change of bread.',
    citations: [
      cite('Vayikra', '24:5–9', 'Commands a fresh arrangement every Shabbos with pure frankincense.'),
      cite('Mishnah Menachos', '11:7', 'Describes the teams bringing in and removing the bread and cups.'),
      daily('5:1–6', 'Describes the coordinated exchange and distribution.'),
    ],
    reconciliation: 'One attendant represents a larger team. The cup in his hands is a teaching prop alongside the assembled display.',
  },
  {
    id: 'avodah_mizbeach', category: 'avodah', titleEn: 'Three fires and the daily Tamid', titleHe: 'מערכות האש וקרבן התמיד',
    focusAmos: view([17, 25, 16], [1, 14, 2], 64),
    summary: 'Three priests tend the wood and embers with billets and a rake. The largest fire burns on the east, with incense coals southwest and a reserve fire northwest.',
    citations: [
      cite('Bamidbar', '28:3–8', 'Prescribes morning and afternoon daily offerings.'),
      cite('Vayikra', '6:5–6', 'Requires fresh wood and a continuous fire.'),
      tamid('2:1–5', 'Describes raking ashes, preparing wood and arranging the fires.'),
      bavli('Yoma', '45a', 'Records differing counts of daily arrangements.'),
      daily('2:1–9', 'Gives three daily arrangements and leaves the third location open.'),
      tamid('4:1', 'One Kohen receives the blood of the daily lamb in a Mizrak and dashes it at the corners of the altar.'),
      daily('1:9, 6:4', 'Rules the same for the morning and the afternoon Tamid: one Kohen receives the blood and brings it to the altar himself.'),
    ],
    reconciliation: 'Fire sizes, the northwest position, moving sparks, colours and the three simultaneous work poses belong to the film. For the Tamid a single Kohen walks the blood to the altar; the row of Kohanim who pass bowls is only for the Korban Pesach.',
  },
  {
    id: 'avodah_ramp', category: 'avodah', titleEn: 'Ascending the ramp', titleHe: 'עלייה בכבש',
    focusAmos: view([15, 16, 39], [0, 10.3, 29], 52),
    summary: 'Four priests face uphill on the southern incline. Two carry gold bowls and two have their hands free.',
    citations: [
      middos('3:3', 'Places the incline on the southern side.'),
      tamid('5:5, 7:3', 'Describes ascents in the course of service.'),
      house('1:17', 'Describes the step-free ascent from the south.'),
    ],
    reconciliation: 'The four positions, alternating props and stride cycles demonstrate travel along the slope without specifying a procession.',
  },
  {
    id: 'avodah_mizrak', category: 'avodah', titleEn: 'Carrying the Mizrak', titleHe: 'הולכת המזרק',
    focusAmos: view([16, 6.7, -7], [20.8, 6.1, -10], 39),
    summary: 'Pairs of Kohanim carry bowls at the northern tables, inside the north gate, in the court and beside the ramp tables. Each Kohen carries his own Mizrak. The shuros that passed bowls from hand to hand were only for the Korban Pesach.',
    citations: [
      ex('27:3', 'Includes basins in the altar equipment.'),
      cite('Mishnah Pesachim', '5:5–6', 'Describes rows of Kohanim in the Pesach service, in separate rows of silver and gold, who receive the full bowl and hand back the empty one.'),
      house('1:19', 'Discusses provision of gold bowls.'),
      bavli('Pesachim', '64a–64b', 'Discusses the Pesach service in which the bowls pass along the rows.'),
      bavli('Zevachim', '14b', 'Mentions the bowl that is passed from Kohen to Kohen in the Pesach service (nayid purta).'),
      cite('Rambam, Hilchos Korban Pesach', '1:13–14', 'Describes the rows of Kohanim who receive the full bowl and hand back the empty one, in the Pesach service.'),
      tamid('4:1', 'In the daily Tamid one Kohen receives the blood in a Mizrak and walks it to the altar.'),
      daily('1:9, 6:4', 'The same law for the daily offerings: the Kohen who receives the blood brings it to the altar himself.'),
    ],
    reconciliation: 'The eight two-handed carrying poses illustrate vessel transport by one Kohen at a time. For the Tamid and the ordinary offerings of an individual a single Kohen receives the blood in a Mizrak and walks it straight to the Mizbeach; passing it down a shurah (the full bowl forward, the empty one back, silver and gold in separate rows) was unique to the Korban Pesach. Tamid 3:4 refers only to bringing out the 93 vessels from Lishkas HaKeilim. The stations do not reenact the entire Pesach sequence.',
  },
  {
    id: 'avodah_kiyor', category: 'avodah', titleEn: 'Kiddush Yadayim VeRaglayim', titleHe: 'קידוש ידיים ורגליים',
    focusAmos: view([-17.5, 8, 22.5], [-20.9, 4, 16], 55),
    summary: 'Two Kohanim bend beside the laver. Each places his right hand over his right foot and his left hand over his left foot to wash together.',
    citations: [
      ex('30:19–21', 'Requires washing hands and feet before entering or approaching for service.'),
      bavli('Zevachim', '19b', 'Discusses the same-side hand and foot position and standing posture.'),
      cite('Rambam, Hilchos Bi’as HaMikdash', '5:16', 'Describes bending while standing and sanctifying both sides together.'),
    ],
  },
  {
    id: 'avodah_birchas_kohanim', category: 'avodah', titleEn: 'Birchas Kohanim · priestly blessing', titleHe: 'ברכת כהנים',
    focusAmos: view([-41, 11.9, -4], [-48.95, 12, -6], 41),
    summary: 'Two priests face east from the Ulam steps with hands raised above their heads.',
    citations: [
      cite('Bamidbar', '6:22–27', 'Gives the blessing entrusted to Aharon and his sons.'),
      tamid('7:2', 'Places the blessing on the Ulam stairs and describes the height of the hands.'),
      bavli('Sotah', '38a', 'Distinguishes the Temple manner of blessing from practice elsewhere.'),
      cite('Rambam, Hilchos Tefillah UNesias Kapayim', '14:9, 14', 'Places the Temple blessing after the morning Tamid and describes the raised hands.'),
    ],
    reconciliation: 'The pair stands for the assembled priests. Finger spacing and small movements are animation choices.',
  },
  {
    id: 'avodah_chatzotzros', category: 'avodah', titleEn: 'Chatzotzros · priestly trumpet signals', titleHe: 'תקיעת חצוצרות',
    focusAmos: view([25, 7.7, 13.7], [31, 6.9, 10], 37),
    summary: 'Two Kohanim hold silver trumpets in front of the Levites. They recall the signals at the libation.',
    citations: [
      cite('Bamidbar', '10:2, 8–10', 'Assigns the silver trumpets to the priests and connects them with offerings.'),
      tamid('7:3', 'Describes the two trumpeters, pouring, signal and song.'),
      bavli('Sukkah', '53b', 'Counts the daily blasts associated with the morning and afternoon offerings.'),
      vessels('3:5', 'Discusses priestly trumpets and Levitical song on festivals and new moons.'),
    ],
    reconciliation: 'The positions beside the Duchan and west-facing poses stage the relationship to the musicians.',
  },
  {
    id: 'avodah_guards', category: 'avodah', titleEn: 'Shomrei HaMikdash · watch and gates', titleHe: 'שמירת המקדש',
    focusAmos: view([43, 8.5, 1], [48, 6, 7], 44),
    summary: 'Two Kohanim stand inside the eastern entry and two Levi’im in the northern outer court. Their watchful poses recall the honour due the House.',
    citations: [
      middos('1:1', 'Lists three priestly and twenty-one Levitical watch locations.'),
      middos('1:2', 'Describes the Ish Har HaBayis patrolling with torches; if a Levite fell asleep on watch, he tapped him with his staff and could singe his cloak, prompting the cry: “What is that sound in the Courtyard? The voice of a Levite being struck and his garment singed because he fell asleep on his watch!”'),
      tamid('1:1', 'Describes the priestly night watches.'),
      house('8:1–5', 'Explains the purpose, night duty and twenty-four positions.'),
      vessels('3:2', 'Also assigns gate duties to Levites.'),
      cite('Mishnah Yoma', '1:5', 'The elders of the Beis Din hand the Kohen Gadol over to the elders of the Kehunah (the Mishmar) and adjure him not to alter anything instructed; both sides turn aside and weep.'),
      cite('Rambam, Hilchos Avodas Yom HaKippurim', '1:7', 'Records the full text of the Erev Yom Kippur oath and why both the Kohen Gadol and the elders turn aside and weep.'),
      bavli('Berachos', '12a', 'Records the Shabbos Mishmar handover blessing: “May He Who caused His Name to dwell in this House cause love, brotherhood, peace and friendship to dwell among you.”'),
      bavli('Sukkah', '56b', 'Details the Shabbos handover between the outgoing and incoming Mishmaros.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 15', 'Codifies Beis HaMoked, the 24 nightly watch stations (3 Kohanim and 21 Levi’im), and the pre-dawn inspection with torches.'),
      cite('Rabbeinu Gershom on Tamid', '1:1–2', 'Explains the priestly night watch in Beis Avtinas, Beis HaNitzotz, and Beis HaMoked and the morning opening.'),
      cite('R’ Shemayah on Middos', '1:1–2', 'Clarifies the watch locations at the upper chambers and the patrol of the Ish Har HaBayis.'),
    ],
    reconciliation: 'Four daytime figures illustrate the roles. They do not reproduce all twenty-four night stations.',
  },
  {
    id: 'mishkan_courtyard_pillars', era: 'mishkan', category: 'architecture',
    titleEn: 'Chatzer HaMishkan · pillars and hangings', titleHe: 'עמודי חצר המשכן וקלעיה',
    dimension: '100 × 50 amos · 60 pillars · 20-amah Masach', focusAmos: view([-19, 13, 13], [-49, 3, 0], 55),
    summary: 'Fine linen Kela’im hang from pillars set in bronze sockets, with silver hooks and bands. On the east, two fifteen-amah wings frame the embroidered Masach.',
    citations: [
      ex('27:9–19', 'Twenty pillars line each long side and ten stand at the west.'),
      ex('38:9–20', 'At the east end, three pillars on either side flank the four of the gate.'),
    ],
  },
  {
    id: 'mishkan_kerashim_coverings', era: 'mishkan', category: 'materials',
    titleEn: 'Ohel Moed · Kerashim and coverings', titleHe: 'קרשי המשכן ויריעותיו',
    dimension: '30 × 10 × 10 amos · 48 boards · 96 silver sockets', focusAmos: view([-93, 16, 22], [-113, 7, 5], 55),
    summary: 'Gold covers both the acacia boards and their Berichim. Above them lie the woven Cheruvim, goat-hair Yeri’os Izim, red-dyed ram skins and the outer Tachash covering.',
    citations: [
      ex('26:1–14', 'Fifty gold Kersim join the two sets of inner curtains and fifty copper clasps join the goat-hair curtains.'),
      ex('26:15–30', 'Twenty boards on each long side and eight at the west each have two silver sockets. The middle bar runs end to end.'),
      cite('Ibn Ezra on Shmos', '26:1–15', 'Analyzes the construction of the inner Yerios, goat-hair curtains, and the fitting of the gold-plated acacia boards.'),
      cite('Chizkuni on Shmos', '26:15–28', 'Explains the corner kerashim, rings, and the insertion of the middle bar (Beriach HaTichon).'),
      cite('Baraisa d’Meleches HaMishkan', 'Ch. 1–4', 'Provides the Tannaitic blueprint of the 48 boards, 96 sockets, curtains, clasps, and courtyard pillars.'),
    ],
  },
  {
    id: 'mishkan_bronze_altar', era: 'mishkan', category: 'vessels',
    titleEn: 'Mizbeach HaNechoshes · the portable altar', titleHe: 'מזבח הנחושת במשכן',
    dimension: '5 × 5 × 3 amos · four horns', focusAmos: view([-50, 6, 8], [-59, 2, 0], 55),
    summary: 'Four horns rise from the bronze-clad acacia frame. The frame is hollow and, where the camp stood, was filled with packed earth. The copper Machbar forms a lattice beneath the ledge. Copper rings receive the copper-clad carrying poles.',
    citations: [
      ex('27:1–8', 'The hollow altar travels on two poles. The grating reaches halfway up.'),
      cite('Rashi on Shmos', '20:21', 'On the altar of earth, he explains that the hollow of the wooden altar was filled with earth wherever the camp stopped.'),
      bavli('Zevachim', '59b', 'Rabbi Yehudah reads three amos as the full height. Rabbi Yose counts them above the ledge.'),
      bavli('Zevachim', '62b', 'The ascent to the altar is on its southern side.'),
    ],
    reconciliation: 'The model fills the hollow frame with packed earth and does not cap it with a solid bronze plate. The Shiloh altar differs: it is filled with stones. The earthen ramp shows how a priest could ascend without steps. The source specifies the direction of ascent and leaves the surface unspecified.',
  },
  {
    id: 'shiloh_stone_walls_curtains', era: 'shiloh', category: 'materials',
    titleEn: 'Mishkan Shiloh · stone walls and Yeri’os', titleHe: 'משכן שילה · בית אבנים ויריעות',
    dimension: '30 × 10 amos in the model', focusAmos: view([-88, 17, 27], [-113, 6, 3], 53),
    summary: 'At Shiloh stone walls took the place of the portable Kerashim. The Mishkan’s woven curtains and goat-hair covering stretched overhead without a ceiling.',
    citations: [
      cite('Mishnah Zevachim', '14:6', 'Stone below and curtains above, with no ceiling.'),
      bavli('Zevachim', '118a–118b', 'The combination explains why Scripture calls Shiloh both a house and a Mishkan.'),
      house('1:2', 'The curtains of the Mishkan were spread over the stone house at Shiloh.'),
      ex('26:1–13', 'The woven and goat-hair layers of the Mishkan.'),
    ],
    reconciliation: 'The dressed finish and wall proportions follow the artist’s reconstruction of the Mishkan plan.',
  },
  {
    id: 'shiloh_doorpost_eli', era: 'shiloh', category: 'architecture',
    titleEn: 'Mezuzas Heichal · Eli at the doorpost of Shiloh', titleHe: 'עלי הכהן ומזוזת ההיכל בשילה',
    dimension: '369 years at Shiloh', focusAmos: view([-87, 5, 5], [-99, 4, 1], 58),
    summary: 'Eli sat beside the doorpost while Channah prayed. The story of Shmuel’s call places the Aron in the sanctuary and later describes Shmuel opening its doors.',
    citations: [
      cite('Shmuel I', '1:9–13', 'Eli’s seat and Channah’s silent prayer.'),
      cite('Shmuel I', '3:3, 3:15', 'The lamp, the Aron and the doors at daybreak.'),
      bavli('Zevachim', '118b', 'The reckoning assigns 369 years to Shiloh.'),
    ],
    reconciliation: 'The doorway is attested. Stone jambs and a wood lintel illustrate one possible construction.',
  },
  {
    id: 'shiloh_kodashim_kalim', era: 'shiloh', category: 'avodah',
    titleEn: 'Shiloh’s courtyard · Kodashim Kalim within sight', titleHe: 'חצר שילה · קודשים קלים בכל הרואה',
    dimension: 'Court shown at 100 × 50 amos', focusAmos: view([-28, 24, -35], [-80, 0, 0], 59),
    summary: 'Kodshei Kodashim were eaten within the court. Kodashim Kalim and Maaser Sheni could be eaten beyond it wherever Shiloh could be seen.',
    citations: [
      cite('Mishnah Zevachim', '14:6', 'The two boundaries for eating sacred food.'),
      bavli('Zevachim', '112b, 118a', 'The Mishnah and the discussion of a partial view of Shiloh.'),
      bavli('Megillah', '10a', 'Shiloh’s line of sight and Jerusalem’s walls.'),
      ex('27:18', 'The dimensions of the wilderness courtyard.'),
    ],
    reconciliation: 'The stone enclosure and its dimensions illustrate the court. The view from this camera does not establish a halachic boundary.',
  },
  {
    id: 'rishon_sanctuary_yatzia', era: 'bayis_rishon', category: 'architecture',
    titleEn: 'Shlomo’s House · Ulam and Yatzi’a', titleHe: 'בית שלמה המלך והיציע',
    dimension: '60 × 20 × 30 amos · Ulam 10 deep × 20 wide', focusAmos: view([-42, 39, -59], [-92, 13, -11], 55),
    summary: 'The side chambers widen from five to six to seven amos as the wall steps back. The ledges carry the cedar beams of three storeys without cutting into the wall of the House. Melachim I 6:2 gives a 30-amah ceiling height, whereas Divrei HaYamim II 3:4 gives the Ulam a height of 120 amos — both selectable via the Shittah panel.',
    citations: [
      kings('6:2–10', 'The Ulam spans the width of the House. Each storey of the Yatzi’a rises five amos.'),
      chronicles('3:4', 'Gives the Ulam a monumental height of one hundred and twenty amos (selectable via the Bayis Rishon Ulam height Shittah control).'),
      kings('6:36', 'Three courses of hewn stone and one course of cedar beams form the inner court wall.'),
      cite('Ralbag on Melachim I', '6:2–10', 'Explains the progressive setbacks of the three-tier Yatzi’a chambers, the beams resting on ledges, and the Ulam proportions.'),
      cite('Abarbanel on Melachim I', '6:2–3', 'Compares the 30-amah ceiling height in Melachim with the 120-amah Ulam height in Divrei HaYamim.'),
    ],
  },
  {
    id: 'rishon_ten_menoros_shulchanos', era: 'bayis_rishon', category: 'vessels',
    titleEn: 'Ten golden Menoros and ten Shulchanos', titleHe: 'עשר מנורות זהב ועשרה שולחנות',
    dimension: '10 Menoros · 10 tables · groups of five', focusAmos: view([-76, 7, 0], [-98, 2, 0], 55),
    summary: 'Shlomo added ten golden lampstands and ten golden tables to the Heichal. Divrei HaYamim describes five to the right and five to the left of each kind.',
    citations: [
      kings('7:48–49', 'The account names the golden table for the showbread and the lampstands before the Devir.'),
      chronicles('4:7–8, 19', 'The text counts both sets of ten and names the golden tables for the bread.'),
      bavli('Menachos', '98b–99a', 'The Gemara measures right and left from Moshe’s vessels, keeping the tables north and the lamps south.'),
    ],
    reconciliation: 'The model illustrates the two groups of five. The Sages also disagree about which lamps were lit and which tables bore the bread.',
  },
  {
    id: 'rishon_yam_shel_shlomo', era: 'bayis_rishon', category: 'vessels',
    titleEn: 'Yam Shel Shlomo · the molten Sea', titleHe: 'ים של שלמה',
    dimension: '10 amos across · 5 high · 12 bronze oxen', focusAmos: view([-23, 9, 56], [-38, 5, 46], 55),
    summary: 'The bronze basin stands square for its lower three amos and round for its upper two (Bavli Eruvin 14b), flaring like a lily at its rim. Beneath it, four groups of three oxen face outward toward the four directions, their hindquarters turned inward.',
    citations: [
      kings('7:23–26', 'A line of thirty amos encircles the Sea. Its wall is a handbreadth thick.'),
      bavli('Eruvin', '14a–14b', 'The discussion relates the circumference to the diameter and examines how the basin held its stated volume.'),
      chronicles('4:6', 'The Sea serves the priests for washing.'),
    ],
  },
  {
    id: 'rishon_ten_mechonot', era: 'bayis_rishon', category: 'vessels',
    titleEn: 'Ten wheeled Mechonot', titleHe: 'עשר המכונות לכיורות',
    dimension: '4 × 4 × 3 amos each · four wheels per stand', focusAmos: view([-28, 9, 34], [-48, 3, 28], 55),
    summary: 'Each bronze stand carries a laver on four cast wheels. Lions, oxen and Cheruvim adorn the panels between the uprights. Five stands flank the House on the north and five on the south.',
    citations: [
      kings('7:27–37', 'The wheel hubs, spokes and rims were cast. The ten stands shared one pattern.'),
      kings('7:38–39', 'Each basin held forty bath. The Sea stood to the southeast.'),
    ],
  },
  {
    id: 'rishon_bronze_altar', era: 'bayis_rishon', category: 'vessels',
    titleEn: 'Shlomo’s great bronze altar', titleHe: 'מזבח הנחושת של שלמה',
    dimension: '28 × 28 base · 20 × 20 hearth · 10 high', focusAmos: view([12, 21, 22], [-13, 7, 0], 55),
    summary: 'Divrei HaYamim II 4:1 records a twenty-by-twenty amah altar ten amos high before the House. Following Rabbi Yose (Middos 3:1; Zevachim 59a, 61b), Rashi, and the Rambam, Shlomo’s altar was built of whole unhewn stones on a twenty-eight by twenty-eight amah stepped base (Yesod), stepping inward via the Sovev (26 × 26) and Keranos (24 × 24) to the twenty-by-twenty amah Mekom HaMa’arachah (pyre hearth).',
    citations: [
      chronicles('4:1', 'States twenty amos long, twenty wide, and ten high — explained by Chazal as the twenty-by-twenty Mekom HaMa’arachah (pyre hearth) and ten-amah height.'),
      middos('3:1', 'Opens with the Second Temple’s thirty-two by thirty-two amah base, and preserves Rabbi Yose’s tradition that Shlomo’s original altar stood on a twenty-eight by twenty-eight amah base stepping inward to a twenty-by-twenty pyre before Bnei HaGolah added four amos on the south and west in a gamma shape.'),
      bavli('Zevachim', '59a, 61b', 'Explains that Shlomo’s altar was built of whole unhewn stones on a twenty-eight by twenty-eight Yesod, stepping via the Sovev (26 × 26) and Keranos (24 × 24) to the twenty-by-twenty pyre hearth, before Bnei HaGolah enlarged it by four amos on the south and west.'),
      cite('Rashi on Divrei HaYamim II', '4:1', 'Reconciles the verse’s twenty-by-twenty measure as the upper pyre hearth (Mekom HaMa’arachah) atop the twenty-eight by twenty-eight stepped stone base.'),
      house('1:13–14', 'Codifies that the outer altar is built solely of whole unhewn stones (Avnei Shleimos), never of hewn stone or bare metal.'),
    ],
    reconciliation: 'Following Rabbi Yose’s reconciliation (Middos 3:1; Zevachim 59a, 61b; Rashi on Divrei HaYamim II 4:1; Rambam, Beis HaBechirah 1:13–14), Shlomo’s altar of whole unhewn stones rose ten amos from a twenty-eight by twenty-eight amah Yesod, stepping inward via the Sovev (26 × 26) and Keranos (24 × 24) to the twenty-by-twenty amah Mekom HaMa’arachah stated in Divrei HaYamim II 4:1. The Second Temple’s later four-amah gamma enlargement to thirty-two by thirty-two is kept distinct and not merged into the First Temple altar.',
  },
  {
    id: 'ezra_sixty_sanctuary', era: 'bayis_sheni_ezra', category: 'architecture',
    titleEn: 'Zerubavel and Ezra · the pre-Herod sanctuary', titleHe: 'היכל עולי בבל בימי זרובבל ועזרא',
    dimension: '60 × 60 amos · height and breadth', focusAmos: view([35, 52, -26], [-51, 49, 0], 54),
    summary: 'The decree of Koresh preserved in Ezra specifies sixty amos for height and sixty for breadth. Chaggai asks the surviving witnesses how the House looks beside the glory they remember.',
    citations: [
      cite('Ezra', '6:3', 'The decree gives height and breadth.'),
      cite('Chaggai', '2:3', 'The prophet addresses those who saw the former House.'),
      house('1:4', 'The returnees combined Shlomo’s design with features from Yechezkel.'),
      bavli('Bava Basra', '3b–4a', 'The later rebuilding under Herod.'),
      yoma('5:2', 'With the Aron absent, the incense pan rested on the Even HaShtiyah.'),
    ],
    reconciliation: 'The model uses the decree for its elevation. The two measures do not establish a square floor plan or the precise outline of the earlier courts.',
  },
  {
    id: 'ezra_stone_timber_courses', era: 'bayis_sheni_ezra', category: 'materials',
    titleEn: 'Three courses of great stones and one of new timber', titleHe: 'שלושה נדבכי אבנים גדולות ונדבך עץ חדש',
    dimension: '3 stone courses · 1 interior timber course', focusAmos: view([-31, 40, 53], [-72, 42, 30], 51),
    summary: 'Ezra 6:4 records Koresh’s decree of three courses of great stones and a course of new timber, arranged from Lebanon via Yafo (Ezra 3:7). Following Rashi on Ezra 6:4 and honoring Rambam’s ruling (Beis HaBechirah 1:9) forbidding protruding wood in the Azarah, the exterior walls present unbroken courses of dressed stone while the cedar timber serves strictly as interior paneling and wall framing.',
    citations: [
      cite('Ezra', '6:4', 'Three courses of great stone (even gelal) and a course of new wood.'),
      cite('Rashi on Ezra', '6:4', 'Identifies the stone as marble and explains that the course of new timber served strictly as interior paneling/framing rather than exposed exterior bands.'),
      house('1:9', 'Codifies that no tree or protruding timber may stand in the Azarah walls.'),
      cite('Ezra', '3:7', 'The builders arranged for cedar from Lebanon by sea to Yafo.'),
    ],
    reconciliation: 'Following Rashi on Ezra 6:4 and Rambam (Beis HaBechirah 1:9), the exterior Azarah masonry presents continuous stone courses while cedar timber is restricted to interior paneling and framing.',
  },
  {
    id: 'ezra_altar_expansion', era: 'bayis_sheni_ezra', category: 'architecture',
    titleEn: 'The Olei Bavel rebuild and enlarge the Mizbeach', titleHe: 'בניין המזבח והרחבתו בידי עולי בבל',
    dimension: '28 × 28 to 32 × 32 amos', focusAmos: view([13, 48, 38], [-13, 16, 0], 59),
    summary: 'The returnees restored offerings on the altar before the House was founded. Rabbi Yose describes a four-amah addition along the south and west. A ramp rises on the south of the whitewashed stone altar.',
    citations: [
      cite('Ezra', '3:2–3, 3:6', 'Yeshua and Zerubavel restored the morning and afternoon offerings.'),
      middos('3:1, 3:4', 'Rabbi Yose distinguishes the earlier base from its fire area. The Mishnah also describes whitewashing.'),
      bavli('Zevachim', '61b', 'The returnees added an L-shaped strip along two sides.'),
      house('2:3–4', 'The dimensions and site of the altar were preserved by tradition.'),
    ],
    reconciliation: 'In Rabbi Yose’s account the earlier twenty-amah square is the fire area. The enlarged base measures thirty-two amos on a side.',
  },
  {
    id: 'ezra_hasmonean_menorah', era: 'bayis_sheni_ezra', category: 'vessels',
    titleEn: 'The Hasmonean Menorah · from iron to gold', titleHe: 'מנורת החשמונאים · מברזל לזהב',
    dimension: 'Seven lamps · three successive materials', focusAmos: view([-94, 26, 1], [-100, 24, 7.5], 50),
    summary: 'The Sages describe iron spits coated with tin. When the Hasmoneans could afford it they made a silver Menorah, then one of pure gold.',
    citations: [
      bavli('Menachos', '28b', 'The debate over materials suitable for a Menorah.'),
      bavli('Rosh Hashanah', '24b', 'The Sages describe tin over iron, then silver and gold.'),
      bavli('Avodah Zarah', '43a', 'A parallel account in the discussion of copying sacred vessels.'),
      ex('25:31, 25:37', 'The Torah specifies pure gold and seven lamps.'),
      house('1:18–19', 'Service vessels must be metal. A poor community may use iron or even tin. When it prospers, it makes them of gold.'),
    ],
    reconciliation: 'This restoration belongs to the Hasmoneans, generations after Zerubavel. Tin was a coating on the iron.',
  },
  {
    id: 'herod_vs_ezra_renovation', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Binyan Olei Bavel and Herod’s rebuilding', titleHe: 'בניין עולי בבל וחידוש הבית בידי הורדוס',
    dimension: 'Height and breadth · 60 × 60 to 100 × 100 amos', focusAmos: view([35, 79, -69], [-51, 62, 0], 62),
    summary: 'Herod’s builders replaced the earlier stone and timber facade. Projecting and recessed bands of Shish, Kachal and Marmora resembled waves. The Royal Stoa lined the southern edge of the enlarged precinct.',
    citations: [
      cite('Ezra', '6:3–4', 'The earlier decree gives sixty amos in both height and breadth. The Ezra model follows these dimensions.'),
      house('1:4', 'In Ezra’s day the builders followed Shlomo’s plan and incorporated features from Yechezkel’s vision.'),
      house('4:3', 'The Rambam describes the House built by the returnees from exile as 100 amos long, 100 wide and 100 high.'),
      middos('4:6–7', 'The later House rises one hundred amos and spans one hundred across its front.'),
      bavli('Bava Basra', '3b–4a', 'Herod’s rebuilding and the advice of Bava ben Buta.'),
      bavli('Sukkah', '51b', 'One account names three stones and compares the courses to waves.'),
      cite('Josephus, Antiquities', '15.11.2, 15.11.5–6', 'Advance preparation, trained priests and the Royal Stoa.'),
      house('6:15', 'Sacrifices may be offered even when the House is unbuilt.'),
    ],
    reconciliation: 'The reconstruction assumes the Avodah continued during renovation. The halachic permission alone cannot establish an uninterrupted daily record.',
  },
  {
    id: 'sheni_soreg_chel', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Soreg and Chel', titleHe: 'הסורג והחיל',
    dimension: '10 tefachim high · Chel 10 amos wide · 12 steps', focusAmos: view([193, 10, 22], [172, 2, 10], 55),
    summary: 'Inside the Soreg, twelve steps lead up across the Chel. The steps rise half an amah and run half an amah. The pierced stone lattice is a reconstruction. In the era of Ezra the Soreg is whole. The Greek kings later made thirteen breaches in it, and Herod’s Second Temple shows them repaired.',
    citations: [
      middos('2:3', 'The Greek kings breached the Soreg in thirteen places. When the breaches were repaired, thirteen bows were instituted facing them.'),
      house('5:3', 'The Rambam describes the Chel as a rampart ten amos high.'),
    ],
    reconciliation: 'In Bayis Sheni the twelve steps of the Chel rise half an amah each to the Ezras Nashim terrace, six amos above the pavement (Middos 2:3). The Herodian view marks the thirteen repaired breaches for the bows. The Soreg was still whole in Ezra’s time. In Bayis Shlishi the Inner Court gates have their own eight steps (Yechezkel 40:31, 34, 37), so the optional Soreg & Chel view shows a level marble promenade ten amos wide inside the Soreg, with a quarter-amah kerb.',
  },
  {
    id: 'sheni_ezras_nashim', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Ezras Nashim · four open chambers', titleHe: 'עזרת נשים וארבע לשכותיה',
    dimension: '135 × 135 amos · four chambers of 40 × 40', focusAmos: view([147, 114, 35], [95, 6, 0], 55),
    summary: 'The four unroofed corner chambers, each forty by forty, are HaNezirim in the southeast, HaEtzim in the northeast, HaMetzora’im in the northwest and Beis Shemanim in the southwest. Women watched the festivities from a raised gallery, the Gezuztra.',
    citations: [
      middos('2:5', 'The Mishnah gives the dimensions and uses of the four corners, open to the sky, and the gallery on three sides. Abba Shaul names the chamber of wine and oil.'),
      bavli('Sukkah', '51b', 'The Tikkun Gadol placed women above and men below during Simchas Beis HaShoevah.'),
      cite('Rabbeinu Chananel on Sukkah', '51b', 'Describes the raised balcony (Gezuztra) built around Ezras Nashim for the Tikkun Gadol during Simchas Beis HaShoevah.'),
      cite('Ritva on Sukkah', '51b', 'Explains how the balcony maintained clear separation and reverence during the night-long celebrations.'),
      cite('Ra’avad on Kinnim', '1:1', 'Notes the administration of bird offerings brought near the eastern entrance of the courts.'),
    ],
    reconciliation: 'In the Bayis Shlishi toggle (Ezras Nashim per Middos 2:5) the court is scaled to fit inside the outer court of Yechezkel without overlapping the inner east gate, so the Mishnah’s layout is reduced to fit. The model states this openly.',
  },
  {
    id: 'sheni_nikanor_fifteen_steps', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Fifteen steps to Shaar Nikanor', titleHe: 'חמש עשרה המעלות ושער ניקנור',
    dimension: '15 curved steps · gate 10 wide × 20 high', focusAmos: view([60, 17, 9], [29, 15, 0], 55),
    summary: 'Fifteen steps shaped like half a threshing floor rise to the bronze gate. The Levi’im played here at Simchas Beis HaShoevah, recalling the fifteen psalms of Shir HaMa’alos.',
    citations: [
      middos('2:5–6', 'The steps join Ezras Nashim to Ezras Yisrael. Instruments were kept below the latter court.'),
      bavli('Yoma', '38a', 'The doors survived a storm on their voyage from Alexandria. One account praises their gleaming bronze.'),
      bavli('Sukkah', '51b', 'The Levi’im stood with their instruments on the fifteen steps.'),
      house('5:5', 'The gate measured ten by twenty amos and its bronze resembled gold.'),
      house('6:9', 'The thickness of the wall counts inward for eating Kodshei Kodashim and for impurity.'),
      bavli('Pesachim', '85b', 'The Nikanor passage remained outside Azarah sanctity so a metzora could stand there for purification.'),
      cite('Meiri on Pesachim', '85b', 'Explains why the Nikanor threshold remained unconsecrated with Azarah sanctity for the metzora’s purification rite.'),
      cite('Shitah Mekubetzes on Zevachim', '32b', 'Records Rishonim analysis of the Nikanor gate standing requirements for the metzora and sotah.'),
    ],
  },
  {
    id: 'sheni_azarah_six_chambers', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Six chambers of the Azarah · Lishkas HaGazis (Chamber of Hewn Stone)', titleHe: 'שש לשכות העזרה',
    dimension: 'Three north · three south', focusAmos: view([-90, 46, 52], [-116, 22, 61], 55),
    summary: 'HaMelach, HaParvah and HaMedichin served for salt, salting hides and washing entrails on the north. HaEtz, HaGolah and HaGazis stood on the south. The Great Sanhedrin sat in Lishkas HaGazis.',
    citations: [
      middos('5:3–4', 'The Kohen Gadol immersed on the roof of HaParvah. Water was drawn from the well in HaGolah.'),
      house('5:17', 'The Rambam reverses the sides and seats the Sanhedrin in the unsanctified half of HaGazis.'),
      bavli('Yoma', '25a', 'Says that half of Lishkas HaGazis was in the holy area and half in the unconsecrated area.'),
    ],
    reconciliation: 'The model places the Sanhedrin chamber across the boundary of the Azarah, half in the kodesh and half in the chol, to show its two parts.',
  },
  {
    id: 'sheni_lion_sanctuary', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Herod’s marble sanctuary · the lion of Middos', titleHe: 'היכל הורדוס בדמות ארי',
    dimension: '100 amos high · front 100 wide · rear 70 wide', focusAmos: view([-1, 147, 144], [-96, 60, 0], 55),
    summary: 'The Ulam extends fifteen amos beyond the body of the House on either side, north and south. This extension is called Beis HaChalifos, where the knives were kept. Seen from above, the broad front and narrower rear suggest the shoulders and flanks of a lion.',
    citations: [
      middos('4:6–7', 'The Mishnah totals the height and compares the plan to a lion. It says the Ulam extended fifteen amos north and fifteen south, and names that space Beis HaChalifos, where the knives were stored.'),
      house('4:5, 4:9', 'The House spans 100 amos across the front and narrows toward the rear like a lion.'),
      peirushMiddos('4:7', 'The Rambam describes a gradual taper toward the west. He gives no number for the rear width.'),
      bavli('Sukkah', '51b', 'The projecting and recessed courses of marble gave the appearance of waves.'),
    ],
    subDetails: [
      detail('The 100-amah height and the hollow Beis Dilfa', [
        middos('4:6', 'Above the six-amah foundation stand two forty-amah storeys, each with a five-amah ceiling assembly. The parapet and Koleh Orev complete the hundred.'),
        house('4:3', 'Each assembly has one amah of carving, two of open space, one of beams and one of roof plaster.'),
        peirushMiddos('4:6', 'The hollow Beis Dilfa between the ceilings catches water leaking through the upper one.'),
      ]),
      detail('Beis Horadas HaMayim', [
        middos('4:7', 'The three-amah space for draining water on the south corresponds to the Mesibah on the north.'),
        peirushMiddos('4:3', 'Identifies the southern space as Beis Horadas HaMayim.'),
      ]),
    ],
    reconciliation: 'The 70-amah rear width belongs to the stepped plan, where the Ulam projects on both sides. The Rambam’s plan narrows gradually.',
  },
  {
    id: 'sheni_empty_devir', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'The empty Devir · Even HaShtiyah', titleHe: 'הדביר הריק ואבן השתייה',
    dimension: '20 × 20 amos · stone raised 3 etzba’os', focusAmos: view([-118, 25, 2], [-124, 22.125, 0], 55),
    summary: 'Beyond the double Paroches the Aron was absent. On Yom Kippur the Kohen Gadol set the golden pan of coals directly on the Even HaShtiyah, three fingerbreadths above the floor.',
    citations: [
      yoma('4:4, 5:1', 'He carries the coals in the same golden pan with which he scooped them.'),
      yoma('5:2', 'After the Aron was removed, he set the pan on the stone.'),
      bavli('Yoma', '52b', 'A tradition attributes the concealment of the Aron to King Yoshiyahu.'),
      house('4:1–2', 'The Rambam records the hiding place and explains the two curtains a cubit apart.'),
    ],
  },
  {
    id: 'parah_adumah_causeway', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Kevesh HaParah · causeway to Har HaMishchah', titleHe: 'כבש הפרה · הדרך להר המשחה',
    focusAmos: view([345, 34, -58], [430, 2, 0], 55),
    summary: 'A raised causeway led from Har HaBayis across the valley to Har HaMishchah. It stood on arches above arches, with each arch set over a solid pier, so that impurity from a hidden grave below could not rise through it.',
    citations: [
      cite('Mishnah Parah', '3:6', 'Describes the arches above arches. The Kohen, the heifer and all who helped went out over them to Har HaMishchah.'),
      cite('Mishnah Parah', '3:7', 'The elders of Israel went ahead on foot to Har HaMishchah.'),
      middos('1:3', 'The heifer and those who went with it left Har HaBayis by the eastern gate.'),
      middos('2:4', 'The eastern wall was low, so that the Kohen on the mountain could see the doorway of the Heichal when he sprinkled.'),
      cite('Mishnah Shekalim', '4:2', 'Discusses who paid for the causeway. Abba Shaul says that the Kohanim Gedolim built it at their own expense.'),
      cite('Rambam, Hilchos Parah Adumah', '3:1', 'Records the causeway and explains that the space under the arches guards against a grave in the depths.'),
      cite('Meiri on Yoma', '2a', 'Reviews the strict quarantine of the Kohen burning the Parah Adumah to ensure total purity from any hidden impurity.'),
    ],
    reconciliation: 'The model draws the causeway during the Parah Adumah scenes. The Mishnah gives its form and gives no measurements, so its width, its height and the number of arches are reconstructed.',
    certainty: {
      level: 'explicit',
      en: 'The Mishnah describes the two tiers of arches and their purpose. The measurements and the stonework are reconstructed.',
      he: 'במשנה מפורשים הכיפין שעל גבי כיפין וטעמם. המידות ומלאכת האבן משוחזרות.',
    },
  },
  {
    id: 'hakhel_bimah', era: 'bayis_sheni', category: 'avodah',
    titleEn: 'Bimas Hakhel · the king’s wooden platform', titleHe: 'בימת ההקהל',
    focusAmos: view([119.5, 19, 20], [93.5, 8, -1], 52),
    summary: 'After the first day of Sukkos in the year following Shemittah, a wooden platform was set up in the Azarah for the king. Men, women and children gathered round it to hear him read from the book of Devarim.',
    citations: [
      cite('Devarim', '31:10–12', 'Commands the gathering of men, women, children and strangers on Sukkos, after every seven years.'),
      cite('Mishnah Sotah', '7:8', 'Describes the wooden platform, how the Torah scroll was passed to the king, the passages he read and the eight blessings.'),
      bavli('Sotah', '41b', 'Places the reading in Ezras Nashim, because only kings of the House of David may sit in the Azarah itself.'),
      cite('Rambam, Hilchos Chagigah', '3:3–4', 'Trumpets call the people together, and the large wooden platform stands in the middle of Ezras Nashim.'),
    ],
    reconciliation: 'The sources do not give the size of the platform. The model shows it 10 amos wide and 3½ amos high during the Hakhel scenes.',
    certainty: {
      level: 'explicit',
      en: 'The Mishnah states that the platform was of wood, and the Rambam gives its place. Its size and railing are reconstructed.',
      he: 'במשנה מפורש שהבימה של עץ, והרמב״ם כותב היכן עמדה. גודלה והמעקה שלה משוחזרים.',
    },
  },
  {
    id: 'mishkan_nesiim_wagons', era: 'mishkan', category: 'avodah',
    titleEn: 'The Nesi’im’s six covered wagons', titleHe: 'עגלות הצב של הנשיאים',
    dimension: '6 wagons · 12 oxen', focusAmos: view([-2, 10, 25], [-28, 2, 0], 55),
    summary: 'When the Mishkan was set up, the twelve Nesi’im brought six covered wagons and twelve oxen. Moshe gave two wagons to the family of Gershon and four to the family of Merari. The family of Kehas received none, because they carried the holiest vessels on their shoulders.',
    citations: [
      cite('Bamidbar', '7:1–3', 'The Nesi’im bring one wagon for every two of them and one ox for each.'),
      cite('Bamidbar', '7:4–9', 'Two wagons and four oxen go to Gershon, four wagons and eight oxen go to Merari, and Kehas carries on the shoulder.'),
      cite('Bamidbar', '7:10–89', 'Records the offerings of the twelve days and the Voice that spoke to Moshe from above the Kapores.'),
      cite('Rashi on Bamidbar', '7:3', 'The Nesi’im had waited too long to give to the building of the Mishkan, so now they came first.'),
      bavli('Shabbos', '99a', 'Discusses the length, width and spacing of the wagons that carried the boards.'),
    ],
    reconciliation: 'The wagons appear only in the story of the Nesi’im. Their cloth covers, wheels and yokes are reconstructed.',
    certainty: {
      level: 'explicit',
      en: 'The Torah gives the number of wagons and oxen and how they were divided. Their appearance is reconstructed.',
      he: 'בתורה מפורשים מניין העגלות והבקר וחלוקתם. מראה העגלות משוחזר.',
    },
  },
  {
    id: 'goren_aravnah', era: 'bayis_rishon', category: 'architecture',
    titleEn: 'Goren Aravnah · the place of the Mizbeach', titleHe: 'גורן ארוונה היבוסי',
    dimension: '50 silver shekels · 600 gold shekels', focusAmos: view([18, 18, 28], [-13, 6, 2], 55),
    summary: 'King David bought the threshing floor of Aravnah the Yevusi, built an altar there and was answered with fire from Heaven. Shlomo built the Beis HaMikdash on that site, and the place of its altar may never be changed.',
    citations: [
      cite('Shmuel II', '24:18–25', 'Gad sends David to the threshing floor. David refuses it as a gift and buys the floor and the oxen for fifty silver shekels.'),
      cite('Divrei HaYamim I', '21:18–22:1', 'Gives six hundred gold shekels for the place and records the fire from Heaven. David declares that this is the House of Hashem.'),
      chronicles('3:1', 'Shlomo builds the House on Har HaMoriah, on the threshing floor that David had prepared.'),
      bavli('Zevachim', '116b', 'Reconciles the two prices. One answer is that David collected fifty shekels from each of the twelve tribes.'),
      house('2:1–2', 'The place of the altar is exact and never changes. Here Avraham bound Yitzchak, and Noach, Kayin, Hevel and Adam brought offerings.'),
    ],
    reconciliation: 'Scripture calls him Aravnah in Shmuel and Ornan in Divrei HaYamim. The view shows Shlomo’s altar, which stands on the site of the threshing floor.',
    certainty: {
      level: 'explicit',
      en: 'Scripture records the purchase, the altar and the place. The look of the threshing floor in the story is reconstructed.',
      he: 'הקנייה, המזבח והמקום מפורשים בכתובים. מראה הגורן בסיפור משוחזר.',
    },
  },
  // Seder HaKorbanos (src/data/korbanos.ts). The Hebrew is in sourcesHe.ts.
  {
    id: 'korbanos_seder', category: 'avodah', titleEn: 'Seder HaKorbanos · the order of the offerings', titleHe: 'סדר הקרבנות',
    focusAmos: view([30, 22, 40], [0, 8, 0], 55),
    summary: 'The Torah sets out the offerings in the first chapters of Vayikra: Olah, Minchah, Shelamim, Chatas and Asham. The Mishnah in Zevachim gives the place of each: Kodshei Kodashim are slaughtered north of the altar and eaten by male Kohanim within the Azarah, while Kodashim Kalim are slaughtered anywhere in the Azarah and eaten in all of Yerushalayim. It also gives how the blood of each is given on the altar.',
    citations: [
      cite('Vayikra', '1:1–7:38', 'The laws of the Olah, Minchah, Shelamim, Chatas and Asham.'),
      cite('Mishnah Zevachim', '5:1–8', 'The place of slaughter, the giving of the blood and the eating of every offering.'),
      middos('3:1–5', 'The altar, its red line, the drain holes at its corner, the rings and Beis HaMitbachayim.'),
    ],
    reconciliation: 'The eight scenes show one example of each kind of rite. The animals, the Kohanim and the order of the camera views are a choice of this model.',
    certainty: {
      level: 'explicit',
      en: 'The places and the order of the rites are stated in the Torah and the Mishnah. The figures and their poses are reconstructed.',
      he: 'מקומות העבודות וסדרן מפורשים בתורה ובמשנה. הדמויות ותנוחותיהן משוחזרות.',
    },
  },
  {
    id: 'korban_chatas_karnos', category: 'avodah', titleEn: 'The Chatas on the four horns', titleHe: 'מתן דם החטאת על ארבע הקרנות',
    focusAmos: view([25, 18.5, 25], [13.5, 12.4, 13.5], 50),
    summary: 'The blood of an outer Chatas is put with the finger on the four horns of the altar, above the red line. The Kohen goes up the Kevesh, turns onto the Sovev and gives at the south-eastern, north-eastern, north-western and south-western horns, turning always to his right. The remnant is poured on the southern Yesod. Inner offerings are sprinkled toward the Paroches and on the golden altar instead.',
    citations: [
      cite('Vayikra', '4:27–31', 'The Chatas of an individual: blood on the horns with the finger, and the rest at the base.'),
      cite('Mishnah Zevachim', '5:1–3', 'The inner offerings, and the order of the four horns for the outer Chatas.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The Mishnah gives the path and the order of the horns. The marking of the blood in the model is schematic.',
      he: 'המשנה מפרשת את הדרך ואת סדר הקרנות. סימון הדם בדגם הוא סכמטי.',
    },
  },
  {
    id: 'korban_shelamim_todah', category: 'avodah', titleEn: 'Shelamim and Todah', titleHe: 'שלמים ותודה',
    focusAmos: view([17.13, 8.6, -44.61], [4.9, 5.7, -43.28], 48),
    summary: 'Shelamim and Todah are Kodashim Kalim. They are slaughtered anywhere in the Azarah and their blood is given as two gifts that are four. The fats, the breast and the right thigh are waved by the owner with the Kohen’s hands beneath his. The fats are burned, the breast and thigh go to the Kohanim, and the owner eats the rest in Yerushalayim. A Todah comes with forty loaves, ten of each of four kinds, and the Kohen takes one of each.',
    citations: [
      cite('Vayikra', '7:11–34', 'The Todah and its loaves, the waving of the breast, and the right thigh for the Kohen.'),
      cite('Mishnah Zevachim', '5:6–7', 'Where they are slaughtered, how the blood is given, and when and where they are eaten.'),
      cite('Mishnah Menachos', '5:6, 7:1', 'The waving of the parts of Shelamim, and the forty loaves of the Todah.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The laws of the waving and the loaves are stated in the Torah and the Mishnah. The figures are reconstructed.',
      he: 'דיני התנופה והחלות מפורשים בתורה ובמשנה. הדמויות משוחזרות.',
    },
  },
  {
    id: 'korban_menachos_haof', category: 'avodah', titleEn: 'Menachos and bird offerings', titleHe: 'מנחות וקרבנות העוף',
    focusAmos: view([-22, 9.4, 23.5], [-15.4, 5.2, 15.4], 48),
    summary: 'A Minchah of fine flour, oil and frankincense is brought near to the south-western corner of the altar. The Kohen takes a handful with his three middle fingers and burns it with all the frankincense, and the Kohanim eat the rest. Bird offerings are nipped with the thumbnail. The Olas HaOf is done above the red line at the south-eastern corner and the Chatas HaOf below it at the south-western corner.',
    citations: [
      cite('Vayikra', '1:14–17', 'The Olah of a bird.'),
      cite('Vayikra', '2:1–13', 'The Minchah of fine flour, its handful, and salt on every offering.'),
      cite('Mishnah Menachos', '1:2', 'The Kometz.'),
      cite('Mishnah Zevachim', '6:2, 6:4–5', 'The south-western corner for the Chatas HaOf and the Hagashos, and the Melikah of each bird.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The corners and the order of the rites are stated in the Mishnah. The vessels and figures are reconstructed.',
      he: 'הקרנות וסדר העבודות מפורשים במשנה. הכלים והדמויות משוחזרים.',
    },
  },
  {
    id: 'arba_tzomos_zechariah', category: 'avodah', titleEn: 'The Four Fasts Turned to Joy (Arba Tzomos)', titleHe: 'ארבעת הצומות נהפכים לששון ולשמחה',
    summary: 'Zecharyah names four fasts by month and promises joy and gladness to the house of Yehudah. His prophecy ends with a charge to love truth and peace. The Rambam teaches that remembering the causes of our troubles moves us to teshuvah.',
    citations: [
      cite('Zecharyah', '8:19', 'The fasts of the fourth, fifth, seventh and tenth months become festivals.'),
      cite('Bavli Rosh Hashanah', '18b', 'The meaning of each fast and the role of peace.'),
      cite('Rambam, Hilchos Ta’aniyos', '5:1–5', 'The purpose of fasting, the dates and postponement after Shabbos.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The promise is explicit. The Gemara distinguishes times of peace from times of persecution.',
      he: 'ההבטחה מפורשת בנבואה. הגמרא מבחינה בין שעת שלום לשעת גזרה.',
    },
  },
  {
    id: 'asarah_beteves_siege', category: 'avodah', titleEn: 'Tenth of Teves: The Siege of Jerusalem', titleHe: 'עשרה בטבת · המצור על ירושלים',
    summary: 'On the tenth of Teves, Nevuchadnetzar encamped against Jerusalem and built siegeworks around her. At the gate of the House of Hashem, Yirmiyahu called the people to teshuvah, while in exile Yechezkel was told to record “this very day.” The fast awakens our hearts toward teshuvah until it transforms into joy.',
    citations: [
      cite('Melachim II', '25:1–3', 'The army surrounds Jerusalem in Tzidkiyahu’s ninth year, and famine tightens.'),
      cite('Yirmiyahu', '7:2–4; 21:1–2', 'Yirmiyahu calls to teshuvah at the gate and answers Tzidkiyahu’s emissaries.'),
      cite('Yechezkel', '24:1–2', 'The prophet records the exact date of the siege.'),
      cite('Divrei HaYamim II', '32:5, 30', 'King Chizkiyahu fortifies Jerusalem’s wall and directs the waters of Gichon inside the city.'),
      cite('Melachim II', '20:20', 'The pool and conduit built to bring water into the city.'),
      cite('Bavli Rosh Hashanah', '18b', 'Rabbi Akiva identifies the tenth fast with the siege.'),
      cite('Rambam, Hilchos Ta’aniyos', '5:1–2, 19', 'Purpose of fasting, fixing 10 Teves, and future transformation to joy.'),
      cite('Avudraham', 'Laws of the Fasts', 'Parallel phrase “b’etzem hayom hazeh” to Yom Kippur.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The date marks the beginning of the siege. The wall was breached later.',
      he: 'היום מציין את ראשית המצור. החומה הובקעה לאחר מכן.',
    },
  },
  {
    id: 'shivah_asar_betammuz_breach', category: 'avodah', titleEn: 'Seventeenth of Tammuz: The Five Tragedies & Breach of the Wall', titleHe: 'שבעה עשר בתמוז · חמש הפורענויות והבקעת החומה',
    summary: 'The Luchos were broken, the Tamid ceased, the city was breached, Apostomos burned the Torah and an idol was set up in the Heichal. The Mishnah gathers these events from different generations on one date.',
    citations: [
      cite('Mishnah Taanis', '4:6', 'The five calamities of the seventeenth.'),
      cite('Yerushalmi Taanis', '4:5', 'Confusion over the count of days during the calamity.'),
      cite('Yirmiyahu', '39:2', 'The ninth of the fourth month in Tzidkiyahu’s reign.'),
      cite('Bavli Taanis', '28b', 'The breaches in the two eras are distinguished.'),
      cite('Bavli Sotah', '49b', 'A separate siege account tells how lambs for the Tamid were raised up the wall.'),
      cite('Bavli Berachos', '8b', 'Both the whole and broken Luchos lay in the Aron.'),
      cite('Rambam, Hilchos Ta’aniyos', '5:2', 'The breach during the second Churban and the other four calamities.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The Bavli distinguishes the first breach on the ninth from the second on the seventeenth. The Yerushalmi explains the difference through confusion in reckoning.',
      he: 'הבבלי מבחין בין הבקעת העיר בתשעה בחודש בבית ראשון להבקעתה בשבעה עשר בבית שני. הירושלמי מסביר את ההבדל בקלקול החשבונות.',
    },
  },
  {
    id: 'tishah_beav_churban', category: 'avodah', titleEn: 'Tishah BeAv: The Two Destructions & Eternal Presence', titleHe: 'תשעה באב · חורבן שני הבתים והשראת השכינה',
    summary: 'On the ninth of Av we mourn both Batei Mikdash. Chazal trace the burning of the first Bayis from late on the ninth into the tenth and teach that whoever mourns Jerusalem will merit to see her joy.',
    citations: [
      cite('Melachim II', '25:8–9', 'The account of the burning opens with the seventh of Av.'),
      cite('Yirmiyahu', '52:12–13', 'The parallel account gives the tenth.'),
      cite('Mishnah Taanis', '4:6', 'Both destructions are commemorated on the ninth.'),
      cite('Bavli Taanis', '29a', 'Entry on the seventh, fire on the ninth and burning through the tenth.'),
      cite('Bavli Taanis', '30b', 'Those who mourn Jerusalem will see her joy.'),
      cite('Shmos Rabbah', '2:2', 'The Shechinah remains at the western wall.'),
      cite('Rambam, Hilchos Ta’aniyos', '5:3', 'The five calamities of Tishah BeAv.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'The Midrash speaks of the enduring Shechinah at the western wall without identifying a particular surviving course of stones.',
      he: 'המדרש מלמד שהשכינה אינה זזה מן הכותל המערבי ואינו מזהה נדבך מסוים של אבנים שנותר לפנינו.',
    },
  },
  {
    id: 'tzom_gedalyah_remnant', category: 'avodah', titleEn: 'Tzom Gedalyah (3 Tishrei): The Remnant & Return', titleHe: 'צום גדליה בג׳ בתשרי · השארית והשיבה',
    summary: 'Gedalyah ben Achikam urged the remnant to gather wine, summer fruit and oil. After his murder at Mitzpah, fear drove the people to Egypt. Generations later the returning exiles gathered in Jerusalem and restored the Tamid.',
    citations: [
      cite('Melachim II', '25:22–26', 'Appointment, murder and flight to Egypt.'),
      cite('Yirmiyahu', '40:10–41:5', 'The harvest, the warning and the murder at Mitzpah.'),
      cite('Bavli Rosh Hashanah', '18b', 'The death of the righteous is weighed like the burning of the House.'),
      cite('Ezra', '3:1–6', 'Morning and evening offerings resume before the foundations are laid.'),
      cite('Rambam, Hilchos Ta’aniyos', '5:2', 'The fast recalls the loss of the remnant on the third of Tishrei.'),
    ],
    certainty: {
      level: 'explicit',
      en: 'Tanach names the seventh month. Chazal specify the third of Tishrei. Ezra describes a later return.',
      he: 'המקרא מציין את החודש השביעי וחז״ל מפרשים שהיה זה בשלושה בתשרי. ספר עזרא מתאר שיבה מאוחרת יותר.',
    },
  },
  {
    id: 'adar_shulchanim', category: 'avodah', titleEn: 'The tables of Adar · the half-shekel', titleHe: 'השולחנות של אדר · מחצית השקל',
    summary: 'On the first of Adar the call goes out for the half-shekel, which pays for the offerings of the community. On the fifteenth the money changers set up their tables in the towns, and on the twenty-fifth in the Mikdash. In the Mikdash one who needs libations pays the officer of the tokens (Chosamos) and receives his drink-offering for the token.',
    citations: [
      cite('Shmos', '30:11–16', 'The half-shekel for the service of the Ohel Moed.'),
      cite('Mishnah Shekalim', '1:1, 1:3', 'The call on the first of Adar, and the tables in the towns and in the Mikdash.'),
      cite('Mishnah Shekalim', '5:3–4', 'The four tokens and the officer who sells the libations for them.'),
    ],
    reconciliation: 'The Mishnah does not say where in the Mikdash the tables stood, so the model does not place them.',
    certainty: {
      level: 'explicit',
      en: 'The dates and the tables are stated in the Mishnah. Their place in the Mikdash is not recorded.',
      he: 'הזמנים והשולחנות מפורשים במשנה. מקומם במקדש אינו מפורש.',
    },
  },
  // Pass #84 Track 84C — Complete Beis HaBechirah (Ch. 1, 6, 7) & Klei HaMikdash (Ch. 1–10) primary sources + Nosei Keilim
  {
    id: 'thirteen_parochos', category: 'vessels', titleEn: 'The Thirteen Parochos of Bayis Sheni', titleHe: 'שלוש עשרה הפרוכות שבבית שני',
    dimension: '1 tefach thick · 72 strands · 82 weavers · 2 new yearly',
    summary: 'In the Second Temple thirteen curtains (Parochos) hung across the Sanctuary: seven at the Azarah gates, one at the Ulam entrance, one at the Heichal entrance, two forming the Amah Traksin between Heichal and Devir, and two above them separating the Aliyah. Each was woven by 82 artisans from 72-strand four-color yarn (no gold thread) to a thickness of one tefach; two new curtains were made annually, and immersing a soiled one required 300 Kohanim.',
    citations: [
      vessels('7:16–19', 'Lists the thirteen curtains, their locations, two newly woven each year, 82 weavers, one-tefach thickness, 72 twisted strands, and 300 Kohanim to immerse a soiled curtain.'),
      cite('Mishnah Shekalim', '8:4–5', 'Records the thirteen Parochos, their one-tefach thickness, 82 girls weaving them, and the annual replacement and immersion protocol.'),
      bavli('Yoma', '71b–72b', 'Explains the four-color yarn twisted into 24-fold strands (six per yarn) without gold thread for the Paroches.'),
      cite('Kesef Mishneh on Klei HaMikdash', '7:16–17', 'Reconciles the count of seven Azarah gates with the curtain placements and the annual weaving requirement.'),
      cite('Mishneh LaMelech on Klei HaMikdash', '7:17–19', 'Analyzes the thread count, immersion logistics, and whether the 300 Kohanim figure is exact or illustrative hyperbole.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 27–28', 'Details the fifteen standing Memunim, the 21–48 daily trumpet blasts, and all thirteen Parochos curtains.'),
      cite('Tosefos Yom Tov on Mishnah Middos', '1:4–5', 'Coordinates the gate counts in Middos with the thirteen curtains recorded in Shekalim.'),
    ],
    reconciliation: 'Rambam follows Mishnah Shekalim 8:4–5 on the count of thirteen curtains and the annual renewal of two. The 300 Kohanim account is discussed by Chazal and the commentators as conveying the immense weight of a wet tefach-thick curtain.',
  },
  {
    id: 'pinchas_96_niches', category: 'garments', titleEn: 'Ninety-Six Garment Niches · Pinchas’s Chamber', titleHe: 'תשעים ושישה חלונות בגדי כהונה · לשכת פנחס',
    dimension: '4 walls × 24 Mishmaros = 96 labeled niches',
    summary: 'Pinchas the wardrobe officer oversaw 96 cubbies (Chalonas) arranged along the four walls of his chamber — four rows of 24 compartments matching the 24 priestly watches (Mishmaros) and the four ordinary priestly garments (tunics, breeches, sashes, and migbaos). Each watch’s garments were folded into its labeled niche after service. The Kohen Gadol’s golden vestments were never kept among them, but stored in a separate dedicated place.',
    citations: [
      vessels('8:8–10', 'Describes the 96 niches (4 × 24) labeled for each Mishmar and garment type, and notes the separate storage of the Kohen Gadol’s vestments.'),
      tamid('5:3', 'Mentions Pinchas the wardrobe master (Malbish) dressing and undressing the Kohanim before and after service.'),
      cite('Mishnah Shekalim', '5:1', 'Names Pinchas as the permanent officer appointed over the priestly vestments.'),
      cite('Kesef Mishneh on Klei HaMikdash', '8:8–9', 'Clarifies the division of four garments across the 24 watches yielding 96 distinct cubbies.'),
      cite('Radvaz on Klei HaMikdash', '8:10', 'Explains the honor and security distinguishing the Kohen Gadol’s golden vestments from the ordinary garments.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 29–30', 'Codifies the storage of ordinary Bigdei Kehunah in Pinchas’s 96 labeled niches and the separate vault for golden vestments.'),
    ],
    reconciliation: 'The 96 niches organize ordinary priestly linen garments by Mishmar and garment type; the exact room dimensions and shelf heights are not stated in the sources.',
  },
  {
    id: 'shemen_hamishchah', category: 'materials', titleEn: 'Shemen HaMishchah & the Argaz of the Plishtim', titleHe: 'שמן המשחה וארגז הפלשתים',
    dimension: '500 Mor · 500 Kinamon · 250 Kaneh Bosem · 500 Kiddah · 1 Hin oil',
    summary: 'Moshe compounded the anointing oil (Shemen HaMishchah) from 500 shekels of Mor, 500 of Kinamon (split in two halves), 250 of Kaneh Bosem, and 500 of Kiddah steeped and boiled into one Hin (12 log) of pure olive oil. By miracle the entire flask remained intact for future generations and was later hidden with the Ark. A Kohen Gadol was anointed with a Chi shape between his brows and on his lids; a Davidic king was anointed in a crown around his head beside a spring. The golden vessels sent in the Philistine coffer (Argaz) were stored beside the Ark inside the Devir.',
    citations: [
      vessels('1:1–11', 'Details the spice weights, boiling process, single-batch miracle, prohibition on private compounding, Chi anointing of the Kohen Gadol, and crown anointing of a Davidic king beside a spring.'),
      house('4:1', 'Records that the golden gifts in the Philistine Argaz were placed alongside the Aron in the Kodesh HaKodashim.'),
      ex('30:22–33', 'Commands the exact formula for Shemen HaMishchah and restricts it solely to consecrated vessels, Aharon, and his sons.'),
      bavli('Kerisos', '5b', 'Explains the boiling method with water before oil absorption and the miraculous endurance of the twelve log.'),
      cite('Kesef Mishneh on Klei HaMikdash', '1:4–7', 'Reviews the halachic distinction between the anointing of priests and kings and the status of the oil in the Second Temple.'),
      cite('Yeri’os Shlomo', '1:1–11', 'Summarizes the weight conversions and the conditions under which a king requires anointing.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 16–17', 'Codifies the compounding of Shemen HaMishchah, addressing the debate over whether Mor refers to pure myrrh or musk.'),
    ],
  },
  {
    id: 'lo_taasun_iti', category: 'architecture', titleEn: 'Lo Ta’asun Iti · Prohibition of Exact Sanctuary Replicas', titleHe: 'איסור לא תעשון אתי · תבנית המקדש וכליו',
    summary: 'Rambam rules that one may not construct a physical house modeled on the exact structure of the Heichal, an exedra matching the Ulam, a courtyard matching the Azarah, a table matching the Shulchan, or a Menorah of seven branches matching the Temple Menorah. This prohibition underscores the halachic distinction between a physical three-dimensional building and a virtual digital study model used strictly for Torah learning, which creates no consecrated likeness.',
    citations: [
      house('7:10', 'States the prohibition against replicating the exact pattern of the Heichal, Ulam, Azarah, Shulchan, or seven-branched Menorah.'),
      ex('20:20', 'Scriptural source: “Lo ta’asun iti” — do not make alongside Me replicas of My sacred house and ministers.'),
      bavli('Avodah Zarah', '43a', 'Records the prohibition on copying the Temple’s dimensions, Menorah (even of other metals), and Shulchan.'),
      cite('Ra’avad, Hasagos on Beis HaBechirah', '7:10', 'Notes nuances regarding materials and dimensions when determining what constitutes a prohibited likeness.'),
      cite('Kesef Mishneh on Beis HaBechirah', '7:10', 'Reconciles the Gemara in Avodah Zarah and Rosh Hashanah on non-gold replicas and seven-branched lamps.'),
      cite('Minchas Chinuch', '39', 'Analyzes the scope of the biblical prohibition, including wood/metal variations and study diagrams versus functional physical replicas.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 14', 'Explicitly codifies the ban against exact-scale physical sanctuary replicas or seven-branch metal menorahs while distinguishing permitted educational diagrams and models.'),
    ],
    reconciliation: 'This entry serves as a foundational halachic note for the 3D study tool: viewing digital geometry on a screen for Torah education differs fundamentally from erecting a physical structure or casting a seven-branched physical Menorah.',
  },
  {
    id: 'ten_laws_jerusalem', category: 'architecture', titleEn: 'The Ten Special Laws of Jerusalem', titleHe: 'עשרת הדברים המיוחדים בירושלים',
    dimension: '10 unique halachic enactments · Beis HaBechirah 7:14',
    summary: 'Beyond its status as a walled city (Machaneh Yisrael), Jerusalem carries ten distinct halachic safeguards protecting its sanctity, purity, and pilgrimage hospitality: no corpse may remain overnight, bones may not be transported through it, houses are never permanently leased to private owners, a Ger Toshav may not settle there, no graves may remain except the Tombs of the House of David and Chuldah, no gardens or orchards are planted except the Rose Garden (Ginnas Veradim), no dunghills, kilns, or chickens are kept, and no balconies or projections may overhang the public street.',
    citations: [
      house('7:14', 'Enumerates all ten special enactments unique to the holy city of Jerusalem.'),
      bavli('Bava Kamma', '82b', 'Records the ten things stated concerning Jerusalem and their purity and aesthetic rationales.'),
      cite('Radvaz on Beis HaBechirah', '7:14', 'Explains the exemption of the Tombs of the House of David and Chuldah and the ancient Rose Garden (Ginnas Veradim).'),
      cite('Kesef Mishneh on Beis HaBechirah', '7:14', 'Clarifies why overhanging balconies interfere with impurity containment (ohel) above pilgrims in the public domain.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 14', 'Reviews each of the ten enactments and their practical application to the consecrated city limits.'),
    ],
    reconciliation: 'The 3D model depicts Jerusalem with gardens and terraces kept outside these prohibitions where sources are silent, and marks the city boundary as approximate for orientation only.',
  },
  {
    id: 'mora_mikdash_laws', category: 'avodah', titleEn: 'Mora Mikdash & Post-Churban Reverence', titleHe: 'מורא מקדש וקדושת המקום לאחר החורבן',
    summary: 'Reverence for the Temple is awe for the One who commanded its sanctity, enduring even after destruction (Beis HaBechirah 7:7). One enters the Mount only for a mitzvah — never with a staff, shoes, money belt, coins tied in garments, dusty feet, spitting, or taking a shortcut (kapandarya). On departure one walks backward slowly with bowing sideways so as not to turn one’s back to the Sanctuary, oriented away from the East Gate rather than carelessly facing the West. Even those looking from afar (Tzofim) observe reverence for the site.',
    citations: [
      house('7:1–9', 'Codifies the full laws of Mora Mikdash: entry etiquette, bowing sideways and backing out, orientation relative to the East Gate, enduring sanctity post-Churban (7:7), and Tzofim (7:8–9).'),
      cite('Vayikra', '19:30', '“Et Shabtosai tishmoru u’Mikdashi tirau” — keep My Sabbaths and revere My Sanctuary.'),
      bavli('Berachos', '54a', 'Defines the prohibitions on staff, shoes, money belt, dusty feet, spitting, and kapandarya.'),
      bavli('Yoma', '53a', 'Describes how priests and disciples take leave by backing out and bowing to the sides.'),
      cite('Ra’avad, Hasagos on Beis HaBechirah', '7:7–9', 'Examines the exact obligations of reverence at the Temple site in exile and the orientation of Tzofim.'),
      cite('Mishneh LaMelech on Beis HaBechirah', '7:1–7', 'Compares prohibitions applying to the outer Mount versus the Azarah and discusses entry via non-East gates.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 14', 'Synthesizes the Ten Special Laws of Jerusalem, Mora Mikdash post-Churban obligations, and the escalating Kedushah boundaries.'),
      cite('Bartenura on Keilim', '1:6–9', 'Explains the ten ascending levels of holiness from Eretz Yisrael to Kodesh HaKodashim.'),
    ],
  },
  {
    id: 'building_mikdash_laws', category: 'architecture', titleEn: 'Laws of Building the Beis HaMikdash', titleHe: 'הלכות בניין בית המקדש',
    summary: 'The positive commandment to build a permanent House progresses historically from Gilgal (14 years) to Shiloh (369), Nov and Givon (57), and finally Jerusalem. Rambam forbids any tree or protruding wooden beam in the Azarah (save the temporary wooden Hakhel bimah), mandates daytime-only construction (no building at night, on Shabbos, or on Yom Tov), rules that Torah study by schoolchildren is never suspended even to build the Mikdash (ein mevatlin tinokos shel beis rabban), and forbids dismantling any consecrated stone without intent to rebuild.',
    citations: [
      house('1:1–3', 'Traces the sanctuary progression: Gilgal, Shiloh, Nov and Givon, and the permanent chosen house in Jerusalem.'),
      house('1:9', 'Forbids planting trees or setting protruding timber in the Azarah, explaining the temporary wooden bimah erected for Hakhel.'),
      house('1:11–13', 'Mandates daytime-only construction, forbids building on Shabbos and Yom Tov, and teaches that children’s Torah study is never paused for Temple work.'),
      house('1:17', 'Prohibits demolishing or removing even a single stone from the Sanctuary unless to rebuild or improve it.'),
      bavli('Shabbos', '119b', 'Establishes that schoolchildren’s learning is not interrupted even for building the Beis HaMikdash.'),
      cite('Kiryas Sefer on Beis HaBechirah', '1:9–17', 'Connects each construction rule to its scriptural derivation and rabbinic safeguard.'),
      cite('Minchas Chinuch', '95', 'Analyzes the mitzvah of building the House, the daytime restriction, and who is obligated in construction.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 1–2', 'Opens the halachic code of the Mikdash with the eternal mitzvah of building the House, its required vessels, and stone sanctity.'),
      cite('Sefer HaChinuch', '#95–109, #132, #254, #388', 'Enumerates the biblical mitzvos of constructing the Sanctuary, crafting its vessels, reverence, and maintaining the perpetual fire.'),
      cite('Ramban on Devarim', '12:5–14', 'Explains the permanent centralization of the chosen place (Makom Asher Yivchar) in Jerusalem.'),
    ],
  },
  {
    id: 'kedushah_rishonah_eternal', category: 'architecture', titleEn: 'Eternal Sanctity · Kedushah Rishonah vs. Ra’avad', titleHe: 'קדושה ראשונה קידשה לשעתה ולעתיד לבוא',
    summary: 'Rambam rules that Shlomo’s sanctification of the Temple Mount, the Azarah, and Jerusalem consecrated them both for his own generation and for all eternity — because the Shechinah never departs from the site. Therefore the sanctity endures even in ruin and sacrifices may be offered on the exact altar site without rebuilding the walls. Ra’avad strongly objects in his Hasagah, maintaining that the original sanctity lapsed upon destruction and was renewed by Ezra, though all agree on the practical awe owed to the site today.',
    citations: [
      house('6:14–16', 'Rules that Kedushah Rishonah endured forever because it rested upon the Shechinah, unlike the conquest sanctity of Eretz Yisrael at large.'),
      bavli('Megillah', '10a', 'Debates whether the initial sanctification of the Temple site lasted forever.'),
      bavli('Zevachim', '62a', 'Records the principle that sacrifices may be brought even without a standing House.'),
      cite('Ra’avad, Hasagos on Beis HaBechirah', '6:14', 'Disputes Rambam’s ruling that Kedushah Rishonah never lapsed, citing the need for Ezra’s renewal and warning against drawing lenient conclusions.'),
      cite('Kesef Mishneh on Beis HaBechirah', '6:14–16', 'Defends Rambam’s synthesis of the Talmudic passages distinguishing Shechinah sanctity from land conquest sanctity.'),
      cite('Radvaz on Beis HaBechirah', '6:14–16', 'Resolves the practical halachic implications for approaching the Mount and the permanence of the altar site.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 12–13', 'Reviews the full Rishonim debate over eternal Kedushah versus Ra’avad’s position.'),
    ],
    reconciliation: 'The model highlights the eternal status of Har HaBayis and the Azarah in the Kedushah zone notes, while preserving Ra’avad’s classic Hasagah alongside Rambam’s ruling.',
  },
  {
    id: 'devir_repair_hierarchy', category: 'avodah', titleEn: 'Kodesh HaKodashim Five-Tier Repair Hierarchy', titleHe: 'סדר הכניסה לתיקון קודש הקדשים',
    summary: 'Because only the Kohen Gadol may enter the Kodesh HaKodashim for Yom Kippur service, repairs are governed by a strict five-tier fallback hierarchy: first ritually pure unblemished Kohanim; if none can perform the work, pure blemished Kohanim; then impure Kohanim; then Levi’im; then Yisraelim. Whenever feasible, workers are lowered from the upper chamber (Aliyah) inside three-walled enclosed crates (Teivos) through ceiling hatches so their eyes see only the exact patch needing repair and never gaze at the interior walls.',
    citations: [
      house('7:23', 'Defines the strict five-tier repair priority order — pure unblemished Kohanim, pure blemished Kohanim, impure Kohanim, Levi’im, Yisraelim — and enclosed crates lowered from the Aliyah.'),
      middos('4:5', 'Describes the hatches (Lulin) in the Aliyah floor above the Devir and the enclosed crates lowered for workmen.'),
      bavli('Pesachim', '26a', 'Discusses the rule permitting minimal necessary entry for structural repair when higher tiers are unavailable.'),
      cite('Ezras Kohanim', '4:5', 'Explains the carpentry of the enclosed crates and the practical sequence of inspection once in seven years.'),
      cite('Beis HaMiddos', '4:5', 'Maps the Aliyah openings above the Devir ceiling and compares the Mishnah and Rambam accounts.'),
    ],
  },
  {
    id: 'fifteen_memunim', category: 'avodah', titleEn: 'The Fifteen Permanent Temple Officers (Memunim)', titleHe: 'חמשה עשר הממונים הקבועים במקדש',
    dimension: '15 permanent standing appointments · Klei HaMikdash 7:1–20',
    summary: 'Rambam enumerates fifteen permanent officers who directed the daily infrastructure of the Second Temple: Gevini the herald (call to dawn service), Ben Gevar (locking the gates), Ish Har HaBayis (torch-bearing night inspector), Ben Arza / Hygros (cymbal and vocal masters), the trumpet officer, the lotteries officer (Piyusos), Petachyah (bird offerings and seventy tongues), Yochanan (dated libation tokens / Chosamos), Achiyah (price-locked libation supplies), Ben Achiyah (physician treating barefoot Kohanim), Nechunyah (cistern digger), Ben Bebai (Menorah wicks), the Paroches overseer, Pinchas (vestments), and the Chavitin baker.',
    citations: [
      vessels('7:1–20', 'Lists all fifteen permanent Temple officers, their titles, duties, and operational safeguards (including Yochanan’s dated tokens, Achiyah’s fixed-price libations, and Ben Achiyah’s medical care).'),
      cite('Mishnah Shekalim', '5:1–4', 'Records the named standing officers of the Second Temple and the four libation tokens (Chosamos).'),
      tamid('3:2', 'Recounts the herald’s dawn call and the gate-opening duties across the Azarah.'),
      cite('Kesef Mishneh on Klei HaMikdash', '7:1–15', 'Clarifies variations in officer names between the Mishnah in Shekalim and Rambam’s list.'),
      cite('Radvaz on Klei HaMikdash', '7:10–15', 'Discusses the institutional stability of these fifteen offices and the financial safeguards against loss or fraud.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 27–28', 'Reviews the 15 Memunim, the 21 to 48 daily trumpet blasts, and the operational hierarchy of the 13 Parochos.'),
    ],
  },
  {
    id: 'mishmaros_hierarchy', category: 'avodah', titleEn: 'The 24 Mishmaros, Batei Avos & 8-Tier Priestly Hierarchy', titleHe: 'עשרים וארבעה משמרות, בתי אבות ושמונה דרגות הכהונה',
    dimension: '24 weekly watches · 6–7 Batei Avos per watch · 8 priestly ranks',
    summary: 'King David and Shmuel divided the Kohanim into 24 weekly watches (Mishmaros), each rotating daily among its family houses (Batei Avos) and gathering all together on the three pilgrimage festivals. Above them stood an eight-tier administrative hierarchy: Kohen Gadol, Mashuach Milchamah (anointed for battle), Sgan (deputy), two Katholikim (chief treasurers), seven Amarkalim (holding the seven Azarah keys and opening gates together), three Gizbarim (under-treasurers), Rosh Mishmar, and Rosh Beis Av. Rambam distinguishes a Kohen Gadol anointed with oil (Mashuach) from one elevated solely by wearing the eight garments (Merubeh Begadim), and codifies hereditary succession where fit.',
    citations: [
      vessels('4:3–22', 'Codifies the 24 Mishmaros, daily Batei Avos, festival unity, the eight-tier priestly hierarchy (incl. seven Amarkalim holding seven keys), Mashuach vs. Merubeh Begadim, and hereditary succession.'),
      cite('Divrei HaYamim I', '24:1–19', 'Records the 24 priestly watches established by lot in the days of David.'),
      bavli('Taanis', '27a', 'Describes the weekly rotation of Mishmaros and the daily division into Batei Avos.'),
      bavli('Berachos', '12a', 'Records the Shabbos Mishmar handover blessing: “love, brotherhood, peace and friendship.”'),
      bavli('Sukkah', '56b', 'Assigns the morning Tamid and Musaf to the outgoing watch and the afternoon Tamid to the incoming watch on Shabbos.'),
      cite('Mishnah Yoma', '1:5', 'Records the elders of the Beis Din handing the Kohen Gadol over to the elders of the Kehunah (the Mishmar) under solemn oath on Erev Yom Kippur.'),
      cite('Rambam, Hilchos Avodas Yom HaKippurim', '1:7', 'Records the text of the Erev Yom Kippur oath administered by the elders of Beis Din and the Kehunah.'),
      bavli('Horayos', '12a', 'Distinguishes the anointed Kohen Gadol (Mashuach) from one invested through the eight garments (Merubeh Begadim).'),
      cite('Kesef Mishneh on Klei HaMikdash', '4:13–20', 'Examines the exact responsibilities of the Sgan, Katholikim, Amarkalim, and Gizbarim and their chain of authority.'),
      cite('Mishneh LaMelech on Klei HaMikdash', '4:16–22', 'Reviews the law of hereditary succession (yerushah) for Temple offices and qualifications for replacing a parent.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 23–24', 'Codifies the 24 weekly Mishmaros, daily Batei Avos, the 8-tier priestly hierarchy, and hereditary office succession.'),
    ],
  },
  {
    id: 'maamados_delegations', category: 'avodah', titleEn: 'The Twenty-Four Ma’amados National Lay Delegations', titleHe: 'עשרים וארבעה מעמדות העם',
    dimension: '24 lay delegations · Mon–Thu fasts · Ma’aseh Bereishis · fast-day trumpets & Ark',
    summary: 'Because a person’s offering cannot be brought while they do not stand beside it, the prophets established 24 national lay delegations (Ma’amados) corresponding to the 24 priestly and Levitical watches. Representatives stood in the Azarah during service while their hometown townsfolk gathered in local synagogues: they fasted Monday through Thursday (sparing Friday for Shabbos honor and Sunday for post-Shabbos frailty), read the daily portion of Ma’aseh Bereishis (Genesis 1), prayed four daily prayers including Ne’ilah, and refrained from haircuts and laundering during their week. Chapters 6:9–10 connect these rotations to the wood-offering families (Korban HaEitzim). On communal fast days decreed in times of drought or distress, the people brought the wooden Ark out to the open town square, placed ashes upon the Ark and the heads of the Nasi and Av Beis Din, recited six additional fast-day blessings answering “Mi she’anah…”, and sounded the acoustic mirror-image of Rosh Hashanah: two long silver trumpets in the middle flanked by curved rams’ horns (shofaros) on the sides (Mishnah Rosh Hashanah 3:4; Mishnah Taanis 2:1–5).',
    citations: [
      vessels('6:1–11', 'Codifies the 24 Ma’amados, Mon–Thu fasts, Genesis 1 Torah readings, four daily prayers including Ne’ilah, haircut and laundry restrictions, and the wood-offering (Korban HaEitzim) schedule (6:9–10).'),
      cite('Mishnah Taanis', '4:2–5', 'Records the weekly Ma’amad schedule, Genesis readings, daily fast intentions, and the nine fixed wood-offering dates.'),
      bavli('Taanis', '27b', 'Explains why the delegates refrain from fasting on Friday, Shabbos, and Sunday.'),
      cite('Mishnah Rosh Hashanah', '3:4', 'Contrasts Rosh Hashanah with public fast days: on a fast day, the acoustic ensemble forms the mirror-image of Rosh Hashanah — two long silver trumpets in the middle flanked by curved rams’ horns (shofaros) on the sides, with the trumpets prolonging their blast because the primary mitzvah of the day is the trumpets.'),
      cite('Mishnah Taanis', '2:1–5', 'Details the public fast-day assembly: bringing the wooden Ark into the open square covered in ashes, elder admonitions, six added fast-day blessings, and the “Mi she’anah” liturgical responses accompanied by priestly trumpet blasts.'),
      cite('Derech HaKodesh', '6:1–11', 'Clarifies the interplay between the local synagogue gatherings and the Azarah delegation.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 26', 'Summarizes the liturgical structure of the four daily Ma’amad prayers and the Korban HaEitzim link.'),
    ],
  },
  {
    id: 'kohen_gadol_special_laws', category: 'garments', titleEn: 'Special Laws of the Kohen Gadol', titleHe: 'דינים מיוחדים לכהן גדול',
    summary: 'A Kohen Gadol must surpass his brothers in four qualities (strength, wisdom, beauty, and wealth — endowed by the community if needed), sequester himself in Lishkas Parhedrin seven days before Yom Kippur, and observe unique mourning rules: he may still serve as an Onein (though he does not eat the meat) and tears his garment only at the bottom hem rather than the neck. He must marry a virgin (never a widow), is exempt from ordinary testimony and testifies only for a King before the Great Sanhedrin of 71, is attended by the Sgan who lifts the Paroches when his bells chime (5:11), and brings the daily Minchas Chinuch / Chavitin griddle offering half at dawn and half at dusk (5:16).',
    citations: [
      vessels('5:1–16', 'Codifies the four qualifications, Lishkas Parhedrin, Onein service and bottom-hem tearing, marriage laws, testifying only for a king before the Great Sanhedrin, Sgan lifting the Paroches at the bell chime (5:11), and daily Chavitin (5:16).'),
      cite('Vayikra', '21:10–15', 'Sets out the Kohen Gadol’s distinct holiness, prohibition on baring his head or tearing garments from above, and marriage law.'),
      bavli('Yoma', '18a', 'Details the four qualifications and the duty of the Kohanim to enrich a poor Kohen Gadol.'),
      bavli('Sanhedrin', '18b–19a', 'Records the rule regarding testifying for a King before the Sanhedrin of 71.'),
      cite('Radvaz on Klei HaMikdash', '5:1–12', 'Explains the decorum of lifting the Paroches when the Me’il bells announce the Kohen Gadol’s approach.'),
      cite('Ma’aseh LaMelech', '5:4–16', 'Harmonizes the laws of Onein service with the daily half-Chavitin obligation.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 25', 'Codifies the Kohen Gadol’s special qualifications, mourning exemptions, marriage laws, and daily Chavitin offering.'),
    ],
  },
  {
    id: 'leviim_roles_training', category: 'avodah', titleEn: 'Levi’im Training, Voice/Age & Role Separation', titleHe: 'הכשרת הלויים, קולם והפרדת תפקידיהם',
    dimension: 'Age 25–30 apprenticeship · minimum 12 singers · strict role separation',
    summary: 'In the Permanent House, Levites entered five years of apprenticeship from age 25 to 30 before standing on the Duchan. Unlike the wilderness Mishkan where age 50 ended physical carriage of beams, in the Beis HaMikdash a singer is disqualified only when his voice breaks — at which point he serves instead as a gatekeeper. Vocal song is the primary service (ikkar shirah b’peh), accompanied by string and percussion instruments. Strict role barriers prevent a singer from taking over a gatekeeper’s post or vice versa, and a Kohen may never perform Levitical duties nor a Levi priestly rites.',
    citations: [
      vessels('3:1–11', 'Codifies the 25–30 apprenticeship, voice-based rather than age-50 disqualification in the Permanent House, transition to gatekeeping, ikkar shirah b’peh, and strict separation of singer, gatekeeper, and priestly roles.'),
      cite('Bamidbar', '8:24–26', 'Sets age 25 to start Levitical training and age 50 to retire from heavy physical Mishkan transport.'),
      bavli('Chullin', '24a', 'Teaches that in the Permanent House, only a failing voice — not reaching age 50 — ends a Levi’s vocal service.'),
      bavli('Arachin', '11a–b', 'Establishes that the essence of Levitical song is vocal (b’peh) and enforces strict role boundaries between singers and gatekeepers.'),
      cite('Kesef Mishneh on Klei HaMikdash', '3:3–11', 'Resolves the apparent contradiction between Bamidbar 4 and 8 regarding ages 25, 30, and 50.'),
      cite('Mishneh LaMelech on Klei HaMikdash', '3:7–11', 'Analyzes the liability and restriction when a singer attempts gatekeeping or a gatekeeper joins the choir.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 21–22', 'Codifies Levitical vocal song, orchestral accompaniment, the 5-year apprenticeship (ages 25–30), and role separation.'),
    ],
  },
  {
    id: 'klei_shareis_ketores_aron', category: 'vessels', titleEn: 'Klei Shareis, Ketores Halachos & Carrying the Aron', titleHe: 'כלי שרת, הלכות הקטורת ונשיאת הארון',
    summary: 'Service vessels (Klei Shareis) are consecrated by their very first use (avodasan mechanachtan); out of abundance (ein aniyus b’makom ashirus), punctured or cracked gold or silver vessels are melted down and recast rather than patched (Klei HaMikdash 1:14), while worn sacrificial knives are placed in genizah. Heaped overflow on the rims of measuring vessels (birutzei middos, 1:19) is sacred on liquid measures (anointed inside and out) but non-sacred on dry measures (anointed only inside). For the Ketores, a full annual batch (368 maneh) is compounded; twice yearly it is re-ground to enhance its fragrance; on Yom Kippur three extra maneh are ground ultra-fine; and the Kohen Gadol fills his cupped hands using Kipas HaYarden. Compounding for private scent is forbidden. Finally, the Aron must always be carried on priestly shoulders — never on a wagon — with its staves locked in place (lo yasuru).',
    citations: [
      vessels('1:12–19', 'Codifies avodasan mechanachtan, melting and recasting punctured or cracked vessels rather than patching (1:14), knife genizah (1:15), and birutzei middos — rim overflow sacred on liquid measures anointed inside and out, non-sacred on dry measures anointed only inside (1:19).'),
      vessels('2:1–13', 'Details the annual Ketores batch, twice-yearly re-grinding, the three extra maneh for Yom Kippur, Kipas HaYarden, the private compounding ban, and carrying the Aron on shoulders with permanent staves (lo yasuru).'),
      bavli('Kerisos', '6a–b', 'Enumerates the eleven incense spices, the 368-maneh annual quantity, and the re-grinding procedure.'),
      bavli('Sotah', '35a', 'Rebukes placing the Aron on a cart, confirming it is carried solely on the shoulders of the Levites and Kohanim.'),
      cite('Yeri’os Shlomo', '1:12–2:13', 'Reviews the distinctions between vessel repair, melting, and the halachic status of the Aron’s staves.'),
      cite('Radvaz on Klei HaMikdash', '1:14–19', 'Clarifies melting and recasting punctured or cracked vessels (1:14), knife genizah, and the rim-overflow rule (birutzei middos, 1:19) distinguishing liquid from dry measures.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 18', 'Codifies consecration of Klei Shareis, the principle of ein aniyus b’makom ashirus, and vessel repair versus recasting.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 20', 'Codifies the prohibition on removing the Aron’s staves and the obligation to carry the Ark solely on priestly shoulders.'),
    ],
  },
  {
    id: 'bigdei_kehunah_maintenance', category: 'garments', titleEn: 'Bigdei Kehunah Maintenance, Genizah, Dressing Order & Chatzitzah', titleHe: 'שמירת בגדי כהונה, גניזתם, סדר הלבישה וחציצה',
    summary: 'Priestly vestments must be fitted accurately — never dragging on the ground or lifted high off the ankles — and may not be washed in ordinary fashion when worn beyond repair. Ordinary Kohanim’s worn-out linen trousers and tunics are unraveled into wicks for the Menorah and the Simchas Beis HaSho’evah lamps, whereas the Kohen Gadol’s Yom Kippur white linen garments (Pelusin in the morning worth 18 maneh, Hinduin in the afternoon worth 12 — 30 maneh total) are permanently hidden away (genizah) and never worn again. Serving while missing a garment (Mechusar Begadim), adding an extra garment (Yitur Begadim), or with any interposing substance (Chatzitzah) between skin and vestment or foot and pavement invalidates the service.',
    citations: [
      vessels('8:4–12', 'Codifies accurate garment sizing, tearing worn ordinary garments into Menorah and Sho’evah wicks, and permanent genizah of the Kohen Gadol’s white linen.'),
      vessels('8:3', 'Details the Yom Kippur Pelusin (18 maneh) and Hinduin (12 maneh) garments totaling 30 maneh, while Ch. 10:1–9 codifies dressing order, Mechusar/Yitur Begadim, and Chatzitzah disqualifications.'),
      cite('Mishnah Yoma', '3:7', 'Records the morning Pelusin linen (18 maneh) and afternoon Hinduin linen (12 maneh) of the Kohen Gadol on Yom Kippur.'),
      bavli('Zevachim', '18b–19a', 'Defines exact garment fitting and the disqualification of interposition (Chatzitzah) between feet and floor or garment and skin.'),
      cite('Ra’avad, Hasagos on Klei HaMikdash', '8:4–10', 'Notes nuances on unraveling worn belts and linen for lamp wicks and laundering rules.'),
      cite('Mishneh LaMelech on Klei HaMikdash', '10:1–9', 'Analyzes the legal difference between Yitur Begadim and Chatzitzah during the avodah.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 29–30', 'Codifies garment fitting, unraveling ordinary linen for wicks, Yom Kippur white linen genizah, and Pinchas’s 96 niches.'),
    ],
  },
  {
    id: 'urim_vetumim_protocol', category: 'garments', titleEn: 'Urim veTumim Inquiry Protocol & the 72/50 Letters', titleHe: 'סדר השאלה באורים ותומים ושבעים ושתיים האותיות',
    summary: 'The twelve stones of the Choshen carried the twelve tribal names, the three Patriarchs, and concluding words completing the full Hebrew alphabet — “Shivtei Yeshurun” (72 engraved letters, six per stone, per Bavli Yoma 73b) or “Shivtei Yah” (per Rambam, Hilchos Klei HaMikdash 9:7) — while the two Shoham shoulder stones of the Ephod carried 50 letters (25 on each). To inquire of G-d via the Urim veTumim, the Kohen Gadol dressed in all eight vestments and stood facing the Aron; the King, Av Beis Din, or one needed by the community stood behind him and asked quietly (neither aloud nor solely in thought). Only one question was asked at a time. The answer emerged through specific letters on the Choshen stones — bulging outward (boltos) or joining together (mitztarfos) per Yoma 73b, or glowing brilliantly per Ramban — joined by divine inspiration.',
    citations: [
      vessels('9:7–9', 'Details the engraving across the twelve Choshen stones — concluding with “Shivtei Yah” (contrasted with “Shivtei Yeshurun” in Yoma 73b) — and the 50 letters split 25/25 on the two Shoham stones of the Ephod.'),
      vessels('10:10–13', 'Codifies the Urim veTumim inquiry protocol: Kohen Gadol facing the Aron, inquirer behind asking softly, one question at a time, and communal eligibility.'),
      bavli('Yoma', '73a–b', 'Records the 72-letter Choshen engraving concluding with “Shivtei Yeshurun” (six letters per stone), the quiet voice of inquiry, and the debate between bulging (boltos) and joining (mitztarfos) letters.'),
      cite('Ra’avad, Hasagos on Klei HaMikdash', '10:10–12', 'Clarifies the role of Ruach HaKodesh in combining the lit letters into an unambiguous answer.'),
      cite('Kesef Mishneh on Klei HaMikdash', '9:7–9', 'Reconciles Rambam’s “Shivtei Yah” reading with the Talmud’s 72-letter “Shivtei Yeshurun” count in Yoma 73b and the 50 Ephod letters in Sotah.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 32', 'Codifies the exact dressing order of the eight vestments, Tefillin shel Rosh compatibility, and the Urim veTumim inquiry protocol.'),
    ],
  },
  {
    id: 'jerusalem_expansion_rite', category: 'architecture', titleEn: 'Ceremonial Expansion of Jerusalem & the Azarah', titleHe: 'קידוש תוספת ירושלים והעזרה',
    summary: 'Neither the consecrated limits of Jerusalem nor the perimeter of the Azarah may be extended except by a solemn national ceremony requiring: a King, a Prophet, the Urim veTumim, the Great Sanhedrin of 71, two thanksgiving bread loaves (Todah), and Levitical song. The court walks in procession bearing the loaves with harps, lyres, and cymbals, singing Tehillim 30 (“Aromimcha Hashem ki dilitani”) at every corner of the new boundary. Only land consecrated through this full rite attains the halachic status of the city or court.',
    citations: [
      house('6:10–13', 'Codifies all requirements for expanding Jerusalem or the Azarah: King, Prophet, Urim veTumim, Sanhedrin of 71, two Todah loaves, and Levitical choir singing at each corner.'),
      cite('Bavli Shevuos', '14a–16a', 'Establishes the scriptural basis for the two Todah loaves, song, Sanhedrin of 71, King, Prophet, and Urim veTumim.'),
      cite('Tehillim', '30:1–13', 'The thanksgiving psalm recited by the Levites at the corners during the consecration procession.'),
      cite('Kesef Mishneh on Beis HaBechirah', '6:10–13', 'Distinguishes between the interior consecrated areas and the ceremonial requirements for the two loaves.'),
      cite('Radvaz on Beis HaBechirah', '6:10–12', 'Explains the sequence of carrying the two loaves and why Ezra’s consecration lacked Urim veTumim yet relied on Ezra’s prophetic authority.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 12–13', 'Synthesizes the ceremonial expansion of Jerusalem and the Azarah alongside the eternal Kedushah Rishonah ruling.'),
    ],
  },
  // Pass #85 Track 85C — 11 New Bilingual Primary Source Entries (Rishonim, Mishnah Commentaries & Aruch HaShulchan Ha’Asid)
  {
    id: 'shushan_amah_rods', category: 'architecture', titleEn: 'Two Master Amah Rods Above Sha’ar Shushan', titleHe: 'שתי אמות המידה בעליית שושן הבירה',
    dimension: '1 standard 6-tefach amah + ½ etzba · + 1 etzba',
    summary: 'In a chamber built over the eastern Shushan Gate lay two master measuring rods: one in the northeast corner exceeding the Moses standard amah by half a fingerbreadth (used for fine metalwork, gold, and silver vessels), and one in the southeast corner exceeding it by a full fingerbreadth (used for building masonry and bulk work). Artisans received slightly larger measures to guarantee zero shortfall in consecrated donations.',
    citations: [
      cite('Mishnah Keilim', '17:9–10', 'Describes the two master amah rods laid in Shushan HaBirah — half a fingerbreadth and a full fingerbreadth beyond Moshe’s measure — and the difference between five- and six-tefach amos.'),
      cite('Rash mi’Shantz on Keilim', '17:9', 'Explains why the northwest/northeast and southeast rods added half- and full-fingerbreadth margins to prevent inadvertent under-delivery by workmen.'),
      cite('Bartenura on Keilim', '17:9–10', 'Distinguishes the rods used for gold and silver vessels from those used for masonry walls and notes the five-tefach vessel amah.'),
      cite('Tiferes Yisrael on Keilim', '17:9–10', 'Clarifies the exact geometry of the two rods and why the artisans worked with the slightly larger Temple standard.'),
      cite('Gra, Eliyahu Rabbah on Keilim', '17:9–10', 'Reconciles the five- and six-tefach cubit applications across the golden altar, base, horns, and building walls.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 3–5', 'Codifies the two standard cubits in Shushan HaBirah and applies them to the Mizbeach and Sanctuary measurements.'),
    ],
  },
  {
    id: 'silver_kevesh_table', category: 'vessels', titleEn: 'Silver Service-Vessel Table West of the Kevesh & All 13 Tables', titleHe: 'שולחן הכסף במערב הכבש ושלושה עשר שולחנות',
    dimension: '13 Temple tables total · 8 marble, 2 Ulam, 2 Kevesh, 1 gold Shulchan',
    summary: 'Mishnah Shekalim enumerates thirteen standing tables in the Second Temple: eight marble tables in Beis HaMitbachayim for rinsing sacrificial flesh, two west of the southern Kevesh (one of marble for sacrificial limbs and one of silver for golden/silver service vessels, Klei Shareis), two in the Ulam (one of marble for incoming Lechem HaPanim and one of gold for outgoing loaves), and the one inner golden Shulchan inside the Heichal.',
    citations: [
      cite('Mishnah Shekalim', '6:4', 'Enumerates all thirteen tables of the Sanctuary, including the marble and silver pair standing west of the Kevesh.'),
      cite('Meleches Shlomo on Shekalim', '6:4', 'Explains the distinction between the marble limb table and the silver Klei Shareis table west of the altar ramp.'),
      cite('R’ Shlomo Sirilio on Shekalim', '6:4', 'Maps the placement of all thirteen tables across the Azarah, Kevesh, Ulam, and Heichal.'),
      cite('Tiferes Yisrael on Shekalim', '6:4', 'Notes why silver was chosen for holding Klei Shareis without heating sacrificial flesh, whereas marble cooled the limbs.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 6–7', 'Codifies the inventory, materials, and halachic function of all thirteen Temple tables.'),
    ],
  },
  {
    id: 'yechezkel_altar_tiers', category: 'architecture', titleEn: 'Yechezkel 43:13–17 Prophetic Altar Tiers', titleHe: 'מדרגות מזבח העולה בחזון יחזקאל',
    dimension: 'Cheik HaAretz · Azarah Ketanah · Azarah Gedolah · Harel · Ariel (24×24)',
    summary: 'Yechezkel measures the future outer altar tier by tier from the ground up: the Cheik HaAretz base (one amah tall by one amah broad), Azarah Ketanah (two amos tall by one setback), Azarah Gedolah (four amos tall by one setback), Harel (four amos tall), and the top Ariel hearth measured 12×12 amos per quadrant — yielding a 24×24-amah square hearth crowned by four one-amah horns.',
    citations: [
      vision('43:13–17', 'Gives the exact tier-by-tier prophecy of Cheik HaAretz, Azarah Ketanah, Azarah Gedolah, Harel, and the four-quadrant 12×12 Ariel hearth.'),
      cite('Rashi on Yechezkel', '43:13–17', 'Harmonizes Yechezkel’s tier names and 12-amah quadrant measure with the 32-amah base and 24-amah hearth in Middos 3:1.'),
      cite('Radak on Yechezkel', '43:13–17', 'Explains the four-quadrant symmetry yielding a 24×24 Ariel hearth and traces the eastward steps facing the gate.'),
      cite('Abarbanel on Yechezkel', '43:13–17', 'Analyzes the symbolic ascent from earthbound foundation (Cheik HaAretz) to the upper hearth (Ariel).'),
      cite('Gra on Yechezkel', '43:13–17', 'Reconciles the vertical heights of each setback in six-tefach versus five-tefach amos.'),
      cite('Malbim on Yechezkel', '43:13–17', 'Distinguishes the measuring rod’s cubit-plus-handbreadth and maps the exact perimeter ledges of the prophetic altar.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 3–5', 'Integrates Yechezkel 43:13–17 with Mishnah Middos and Rambam’s altar codification.'),
    ],
  },
  {
    id: 'mishkan_kerashim_taper', category: 'architecture', titleEn: 'Mishkan Kerashim · Uniform vs. Tapered Thickness', titleHe: 'עובי קרשי המשכן · שווים או הולכים ודקים',
    dimension: '10 amos high × 1½ wide × 1 amah base (uniform vs. tapered to 1 etzba)',
    summary: 'The Talmud and Rishonim record a classic architectural dispute over the 48 gold-plated acacia boards (Kerashim) of the Mishkan: Rabbi Yehudah (followed by Ramban) holds that each board tapered upward from a full amah thick at the base to a single fingerbreadth (etzba) at the top, whereas Rabbi Nechemyah (followed by Rashi) maintains the boards remained a uniform full amah thick from base to crown. Rashbam explains how the miraculous middle bar (Beriach HaTichon) spanned all three walls.',
    citations: [
      ex('26:16', 'Commands each acacia board of the Mishkan to stand ten amos tall and one and a half amos wide.'),
      bavli('Shabbos', '98b', 'Records the dispute between R’ Yehudah (tapered to one etzba) and R’ Nechemyah (uniform amah thickness) and the length of the corner locks.'),
      cite('Baraisa d’Meleches HaMishkan', 'Ch. 1', 'Details the dimensions, tenons, silver sockets, and assembly of the 48 boards and five bars.'),
      cite('Rashi on Shmos', '26:17–28', 'Adopts R’ Nechemyah’s reading of uniform one-amah thickness and explains how the middle bar spanned end to end by miracle.'),
      cite('Ramban on Shmos', '26:15–16', 'Examines R’ Yehudah’s tapered profile and how the thickness affected the interior span and roof curtains.'),
      cite('Rashbam on Shmos', '26:28', 'Explains the plain engineering of the Beriach HaTichon running through the concealed central bore of the boards.'),
    ],
  },
  {
    id: 'mishkan_tent_roof', category: 'architecture', titleEn: 'Mishkan Flat Roof vs. Pitched Shipei Ohel', titleHe: 'גג המשכן · שטוח או משופע כשפוי אוהל',
    dimension: 'Inner Yerios 28×4 · Goat-hair 30×4 · Ram & Tachash skins',
    summary: 'Was the Mishkan crowned by a flat horizontal ceiling across the top of the boards, or did the upper goat-hair and skin coverings slope outward like a pitched tent (Shipei Ohel)? Rashi explains the overhanging curtains draping vertically over the walls from a flat top, while Ibn Ezra and Abarbanel analyze the sloped tent silhouette designed to shed desert rain and wind. Baraisa d’Meleches HaMishkan and Chizkuni reconcile the drape measurements across the 30-amah span.',
    citations: [
      ex('26:1–14', 'Prescribes the ten inner Yerios, eleven goat-hair curtains, red-dyed ram skins, and Tachash outer cover.'),
      cite('Rashi on Shmos', '26:1–14', 'Calculates the exact overhang of the linen and goat-hair curtains draping evenly across the top and sides of the 10-amah-wide structure.'),
      cite('Ibn Ezra on Shmos', '26:1–14', 'Discusses the pitched tent configuration (Shipei Ohel) and the joinery of the loops and clasps.'),
      cite('Abarbanel on Shmos', '26:1–14', 'Compares the flat-roof and sloped-tent models in terms of rain shedding and the dignified interior appearance of the Cheruvim tapestry.'),
      cite('Baraisa d’Meleches HaMishkan', 'Ch. 2–4', 'Records the Tannaitic dimensions, fifty gold and copper clasps, and exact sequence of all four coverings.'),
      cite('Chizkuni on Shmos', '26:7–14', 'Reconciles the extra half-curtain folded at the front and back with the outer Tachash covering.'),
    ],
  },
  {
    id: 'aron_badim_orientation', category: 'vessels', titleEn: 'Aron Carrying Poles (Badim) · Long-Side vs. Short-End', titleHe: 'כיוון בדי הארון · באורכו או ברוחבו',
    dimension: '2½ × 1½ amos · Rashi (1½-amah ends) vs. Ramban (2½-amah sides)',
    summary: 'Classic commentaries debate which face of the Aron carried the rings and permanent golden poles (Badim): Rashi (citing Menachos 98b) places them on the two narrower 1½-amah short ends (leaving 2½ amos between the staves), while Ramban places them on the two wider 2½-amah long sides. Tosafos and Rashbam harmonize the pole geometry with the Ark’s east–west staves pressing the Paroches and the wings of Solomon’s ten-amah Cheruvim spanning the 20-amah Devir.',
    citations: [
      ex('25:12–15', 'Commands four cast gold rings mounted on the four corners (pa’amosav) and permanent gold-clad poles that never leave the rings.'),
      bavli('Menachos', '98b', 'Records the geometric reckoning placing 2½ amos between the Badim staves so two Kohanim walk abreast bearing the Aron.'),
      cite('Rashi on Shmos', '25:12–14', 'Follows the view aligning the rings with the Ark’s corners so the Ark carried cleanly between the poles.'),
      cite('Ramban on Shmos', '25:12–14', 'Explains the view placing the staves along the two 2½-amah broad sides and addresses the verse in Melachim I 8:8.'),
      cite('Tosafos on Menachos', '98b', 'Reconciles the two pole positions with the miraculous space of the Ark and the distance to the Paroches.'),
      cite('Rashbam on Bava Basra', '99a', 'Works out the exact geometric math of Solomon’s two 10-amah Cheruvim wings across the 20-amah Devir alongside the Ark.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 8–9', 'Synthesizes the placement of the Aron and its poles inside the Kodesh HaKodashim of the House.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Klei HaMikdash', 'Siman 20', 'Codifies the halachic prohibition against removing the Badim and the duty to bear the Ark on priestly shoulders.'),
    ],
  },
  {
    id: 'rishon_ulam_120', category: 'architecture', titleEn: 'Bayis Rishon Ulam · 30-Amah vs. 120-Amah Tower Facade', titleHe: 'אולם בית ראשון · שלושים אמה לעומת מאה ועשרים',
    dimension: '20 wide × 10 deep × 30 or 120 amos tall · Yachin & Boaz · 10 Mechonot',
    summary: 'Melachim I records the height of Solomon’s Sanctuary as thirty amos without separately specifying the Ulam’s height, whereas Divrei HaYamim II 3:4 describes the Ulam rising one hundred and twenty amos high — a monumental tower facade. Radak, Ralbag, Metzudos, and Abarbanel analyze this divergence alongside the complete Solomonic architectural suite: the bronze pillars Yachin and Boaz, the ten wheeled Mechonot stands, the three-tier Yatzi’a ledges, and the outward-splayed Shkufim Atumim windows.',
    citations: [
      kings('6:2–3', 'States the First Temple’s 60×20×30-amah body and the Ulam spanning 20 amos wide by 10 amos deep.'),
      chronicles('3:4', 'Explicitly gives the Ulam of Solomon’s House a towering height of 120 amos.'),
      cite('Radak on Melachim I', '6:2–3', 'Reconciles the 30-amah nave height with the 120-amah Ulam tower noted in Divrei HaYamim.'),
      cite('Ralbag on Melachim I', '6–7', 'Synthesizes Solomon’s full Temple design: the 120-amah Ulam question, Yachin and Boaz, the ten wheeled Mechonot, Yatzi’a ledges, and Shkufim Atumim windows.'),
      cite('Metzudas David on Melachim I', '6:2–4', 'Clarifies the plain readings of the Ulam span, the outward-splayed windows, and the three-tier side chambers.'),
      cite('Abarbanel on Melachim I', '6:2–3', 'Explains the architectural and majestic rationale behind the towering 120-amah eastern facade versus the 30-amah Heichal.'),
    ],
  },
  {
    id: 'thirteen_azarah_gates', category: 'architecture', titleEn: '7 vs. 13 Azarah Gates & 13 Prostrations, Shofaros & Tables', titleHe: 'שבעה ושלושה עשר שערי העזרה ושלוש עשרה השתחוויות',
    dimension: '7 standard gates (Middos 1:4–5) vs. 13 gates/prostrations/shofaros/tables',
    summary: 'Mishnah Middos lists seven primary gates to the Azarah (three south, three north, one east — Nikanor), while Shekalim 6:3 records thirteen gates alongside thirteen prostrations (matching the thirteen breaches repaired in the Soreg), thirteen shofar-shaped donation chests, and thirteen Temple tables. Rosh, R’ Shemayah, Tosefos Yom Tov / Tzuras HaBayis, R’ Shlomo Sirilio, and Meleches Shlomo harmonize both enumerations across the courtyard perimeter.',
    citations: [
      middos('1:4–5', 'Lists the seven primary gates surrounding the Azarah: three in the north, three in the south, and the great eastern gate.'),
      middos('2:6', 'Recounts the thirteen gates and the thirteen prostration points facing the breaches of the Soreg.'),
      cite('Mishnah Shekalim', '6:3', 'Links the thirteen gates, thirteen prostrations, and thirteen Temple tables in one structural tradition.'),
      cite('Rosh on Middos', '1:4–5', 'Reconciles the seven main Azarah gates in Middos with the thirteen listed in Shekalim.'),
      cite('R’ Shemayah on Middos', '1:4–5', 'Explains the names and functions of the northern and southern gates including HaMoked and HaBekor.'),
      cite('Tosefos Yom Tov on Mishnah Middos', '2:6', 'Harmonizes the Mishnah’s thirteen gates with the thirteen prostrations established after the Hasmonean restoration.'),
      cite('Tzuras HaBayis', '1:4–5', 'Maps the exact perimeter alignment of the seven and thirteen gate traditions.'),
      cite('R’ Shlomo Sirilio on Shekalim', '6:3', 'Compares Yerushalmi and Bavli traditions identifying every gate among the thirteen.'),
      cite('Meleches Shlomo on Middos', '2:6', 'Details the textual variants and reconciliations between the seven-gate and thirteen-gate lists.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 10–11', 'Synthesizes the Azarah gate inventory, the thirteen prostrations, and their architectural continuity.'),
    ],
  },
  {
    id: 'parah_beis_haeven', category: 'avodah', titleEn: 'Lishkas Beis HaEven Quarantine & Children Riding Oxen to Shiloach', titleHe: 'לשכת בית האבן והתינוקות הרוכבים על שוורים לשילוח',
    dimension: '7-day pre-Parah quarantine · oxen-borne stone vessels · double-arched causeway',
    summary: 'To safeguard absolute ritual purity for burning the Parah Adumah, the officiating Kohen was separated seven days earlier into Lishkas Beis HaEven (Parhedrin). Pure children raised from birth inside walled courts built on rock over empty cavities rode upon oxen bearing heavy stone water jars to the Shiloach Spring so no hidden grave impurity could affect them or their vessels — returning over the double-arched causeway to Har HaMishchah.',
    citations: [
      cite('Mishnah Parah', '3:1–3', 'Describes the seven-day separation in Lishkas Beis HaEven, the pure children raised over stone vaults, and drawing water from Shiloach atop oxen.'),
      cite('Rash mi’Shantz on Parah', '3:1–3', 'Explains the stone-vessel purity laws protecting the children and the exact sequence of sprinkling on days three and seven.'),
      cite('Rash mi’Shantz on Negaim', '14:8–10', 'Links the Nikanor Gate purity threshold with the ash purification procedure required for the Kohen and participants.'),
      cite('Rash mi’Shantz on Bikkurim', '3:2–6', 'Notes the Jerusalem hospitality and purity choreography shared by public Temple processions.'),
      cite('Bartenura on Parah', '3:1–3', 'Clarifies why the children rode on wooden planks strapped across the backs of oxen to interpose against hidden graves.'),
      cite('Tiferes Yisrael on Parah', '3:1–3', 'Maps the protective rock cavities, stone doors, and the route from the Jerusalem courts to Shiloach.'),
      cite('Tosafos on Yoma', '2a', 'Analyzes the distinction between the seven-day separation before Yom Kippur and before the Parah Adumah burning.'),
      cite('Meiri on Yoma', '2a', 'Explains the heightened rabbinic safeguards ensuring the Parah Adumah Kohen remained pure from any possible contamination.'),
    ],
  },
  {
    id: 'kaftor_vaferach_har_habayis', category: 'architecture', titleEn: 'Kaftor VaFerach · 14th-Century Har HaBayis & Even HaShtiyah Topography', titleHe: 'כפתור ופרח · עדות על הר הבית ואבן השתייה',
    dimension: '14th-century eyewitness survey · Jerusalem & Har HaBayis boundaries',
    summary: 'Rabbi Ishtori HaParchi (Kaftor VaFerach), the pioneering 14th-century scholar who spent seven years surveying Eretz Yisrael, documents the exact topography of Har HaBayis, the surviving perimeter retaining walls, the siting of the Even HaShtiyah, and the halachic boundaries of Jerusalem. Radvaz and Aruch HaShulchan Ha’Asid invoke his eyewitness observations alongside primary Talmudic rules when evaluating eternal sanctity and site continuity.',
    citations: [
      cite('Kaftor VaFerach', 'Ch. 6 & 10', 'Documents 14th-century eyewitness measurements of Jerusalem’s walls, Har HaBayis perimeter, and the exposed bedrock summit associated with Even HaShtiyah.'),
      cite('Radvaz on Beis HaBechirah', '6:14–16', 'Synthesizes topographic traditions regarding the site of the Altar and sanctuary axis with Rambam’s eternal sanctity ruling.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 12–13', 'Applies eyewitness topography and Mishnah measures to the eternal Kedushah of Har HaBayis and Jerusalem.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 14', 'Codifies the halachic boundaries of the sacred precincts and the enduring sanctity of the Temple site and its likeness ban.'),
    ],
  },
  {
    id: 'chinuch_mikdash_mitzvos', category: 'avodah', titleEn: '613-Mitzvos Architecture of the Beis HaMikdash', titleHe: 'תרי״ג מצוות במקדש · ספר החינוך והסמ״ג',
    dimension: 'Sefer HaChinuch #95–109, #132, #254, #388 · Semag Positive #163–175',
    summary: 'The classic medieval mitzvah enumerations organize the entire Sanctuary into living commandments: building the House, reverence (Mora Mikdash), guarding the precincts, crafting the sacred vessels and three golden crowns (Zer Zahav), lighting the Menorah, arranging the Lechem HaPanim, maintaining the perpetual fire, and carrying the Aron properly. Sefer HaChinuch, Semag, Rabbeinu Bachya, Sforno, and Ba’al HaTurim illuminate the spiritual purpose of each architectural commandment.',
    citations: [
      cite('Sefer HaChinuch', '#95–109, #132, #254, #388', 'Enumerates the core biblical mitzvos of constructing the Sanctuary, caring for its vessels, Mora Mikdash, nightly guarding, and maintaining the altar fire.'),
      cite('Semag, Positive', '#163–175', 'Codifies the positive commandments governing building the Beis HaMikdash, its vessels, priestly service, and Temple reverence.'),
      cite('Rabbeinu Bachya on Shmos', '25:8–22', 'Unfolds the harmony between the earthly Mikdash structure and the celestial dwelling of the Shechinah.'),
      cite('Sforno on Vayikra', '19:30', 'Connects keeping Shabbos with revering the Sanctuary as twin anchors of holiness in time and space.'),
      cite('Ba’al HaTurim on Shmos', '25:11–25', 'Highlights the three Zer Zahav crowns of the Aron, Shulchan, and Mizbeach HaZahav alongside the Choshen symbolism.'),
      cite('Aruch HaShulchan Ha’Asid, Hilchos Beis HaBechirah', 'Siman 1–9', 'Opens the halachic treatise on the Mikdash by uniting the 613 mitzvos of building, vessels, and Sanctuary layout.'),
    ],
  },
  // Pass #85 Track 85C — end
  // Pass #113 Track 113D — Avodah Expansion Wave A
  {
    id: 'shalosh_regalim_reiyah', category: 'avodah', titleEn: 'Shalosh Regalim · Re’iyah, Chagigah & Displaying the Shulchan', titleHe: 'שלוש רגלים · עולת ראייה, חגיגה והגבהת השולחן',
    dimension: 'Pesach, Shavuos & Sukkos · Olas Re’iyah (1 ma’ah), Shalmei Chagigah (2 ma’os) & Simchah',
    summary: 'Three times each year — on Pesach, Shavuos, and Sukkos — Israel ascended to Jerusalem to appear before Hashem in the Azarah, bringing the Olas Re’iyah (minimum one ma’ah of silver per Beis Hillel), Shalmei Chagigah (minimum two ma’os of silver), and Shalmei Simchah so none appeared empty-handed. On the pilgrimage festivals all twenty-four priestly watches shared the festival offerings and Lechem HaPanim equally, and the Kohanim lifted the golden Shulchan bearing the miraculously warm Lechem HaPanim before the assembled pilgrims, declaring: “Re’u chibaschem lifnei HaMakom!” (“Behold your love before the Omnipresent — its removal is as warm as its arrangement!”; Bavli Chagigah 26b; Yoma 54a also records rolling back the Paroches to show the intertwined Cheruvim).',
    citations: [
      ex('23:14–17', 'Commands the three annual pilgrimage festivals — Pesach, Shavuos, and Sukkos — when all Israelite males appear before Hashem and do not come empty-handed.'),
      cite('Devarim', '16:16–17', 'Repeats the commandment of appearing in the chosen place on Pesach, Shavuos, and Sukkos, each bringing gifts according to the blessing Hashem has bestowed.'),
      cite('Mishnah Chagigah', '1:1–4, 3:7–8', 'Defines eligibility for Re’iyah, the minimum silver values of Olas Re’iyah and Shalmei Chagigah (Beis Shammai vs. Beis Hillel), and how festival purity laws safeguarded the Azarah vessels — including warning pilgrims not to touch the Shulchan or Menorah.'),
      bavli('Chagigah', '26b', 'Recounts that on the festivals the Kohanim lifted the golden Shulchan before the pilgrims and proclaimed: “Re’u chibaschem lifnei HaMakom!” — showing the Lechem HaPanim still as warm upon removal as when arranged.'),
      bavli('Yoma', '54a', 'Records that during the pilgrimage festivals the Kohanim rolled back the Paroches to show the pilgrims the Cheruvim embracing above the Aron, proclaiming: “Behold your love before the Omnipresent.”'),
      cite('Rambam, Hilchos Chagigah', '1:1–2:14', 'Codifies the three festival mitzvos of Re’iyah, Chagigah, and Simchah, their halachic minimums per Beis Hillel, the seven days of Tashlumin, and the order of offerings.'),
    ],
  },
  {
    id: 'pesach_sheni_rite', category: 'avodah', titleEn: 'Pesach Sheni · The Fourteenth of Iyar', titleHe: 'פסח שני · י״ד באייר',
    dimension: '14 Iyar afternoon · 1 night only · chametz permitted at home · Hallel at offering, not at eating',
    summary: 'When men who were ritually impure from a corpse cried out before Moshe and Aharon, “Lamah nigara!” (“Why should we be diminished from bringing Hashem’s offering in its season?”), the Torah revealed the mitzvah of Pesach Sheni on the fourteenth of Iyar for anyone who was impure or on a distant road on 14 Nisan. Unlike Pesach Rishon, Pesach Sheni lasts a single night, requires no Chagigah, permits chametz and matzah together in the home, and omits Hallel when eaten at night — while both Pesach Rishon and Pesach Sheni require Hallel during their afternoon offering in the Azarah (Mishnah Pesachim 9:3; Bavli Pesachim 95b).',
    citations: [
      cite('Bamidbar', '9:1–14', 'Records the plea “Lamah nigara!” of those impure for a corpse and establishes the 14 Iyar Pesach Sheni offering, eaten at night with matzah and maror without breaking any bone or leaving leftovers.'),
      cite('Mishnah Pesachim', '9:1–4', 'Defines eligibility for Pesach Sheni (impurity, distant road, or inadvertent omission) and contrasts it with Pesach Rishon: one night only, chametz permitted in the home, and both Pesachim require Hallel during their offering while Pesach Sheni does not require Hallel when eaten.'),
      bavli('Pesachim', '95b', 'Derives from Scripture why Pesach Sheni requires Hallel during its afternoon offering in the Azarah yet does not require Hallel during its nighttime eating.'),
      cite('Rambam, Hilchos Korban Pesach', '5:1–9, 10:15', 'Codifies the laws of Pesach Sheni, who is obligated or deferred to 14 Iyar, the full list of differences from Pesach Rishon, and the rule that Hallel is recited during its offering but not when eaten.'),
    ],
  },
  {
    id: 'shemini_atzeres_musaf', category: 'avodah', titleEn: 'Shemini Atzeres · The Single Bull & Winter Rain Prayers', titleHe: 'שמיני עצרת · פר אחד ותפילת גשם',
    dimension: '22 Tishrei · 1 bull, 1 ram, 7 lambs · PaZaR KeSheV · Payis of all 24 watches · Mashiv HaRuach',
    summary: 'Shemini Atzeres stands as an independent festival (regel bifnei atzmo), summarized by the mnemonic PaZaR KeSheV (Payis lottery, Zeman Shehecheyanu, independent Regel, unique Korban, distinct Levitical Shirah, and Berachah). Instead of the seventy declining bulls offered over the seven days of Sukkos on behalf of the seventy nations, Shemini Atzeres brings just one bull, one ram, and seven lambs — like a King detaining His beloved children for one extra day of intimate banquet (Bavli Sukkah 55b). All twenty-four priestly watches cast lots (Payis) together for the single bull, and at the Musaf service Israel begins proclaiming Gevuros Geshamim (“Who causes the wind to blow and the rain to fall”).',
    citations: [
      cite('Bamidbar', '29:35–38', 'Prescribes the eighth-day solemn assembly (Atzeres) with its distinct Musaf offering of one bull, one ram, and seven yearling lambs with their meal-offerings and wine libations.'),
      cite('Mishnah Sukkah', '4:8, 5:6–7', 'Establishes Shemini Atzeres as a separate festival with its own lottery (Payis) among all twenty-four priestly watches for the single bull, and its distinct Levitical song and blessing (PaZaR KeSheV).'),
      bavli('Sukkah', '55b', 'Explains that the seventy bulls of Sukkos atone for the seventy nations of the world, while the solitary bull of Shemini Atzeres celebrates the singular bond between Hashem and Israel.'),
      cite('Mishnah Taanis', '1:1', 'Records the Tannaitic rulings on initiating Gevuros Geshamim (mentioning the power of winter rains) on Shemini Atzeres, with the Halachah following the Musaf transition.'),
      daily('10:10–13', 'Codifies the Musaf of Shemini Atzeres (one bull, one ram, seven lambs, and one he-goat), the shared Payis across all twenty-four watches, and its six independent festival distinctions.'),
    ],
  },
  // Pass #114 Track 114C — Avodah Expansion Wave B
  {
    id: 'taharas_hametzora_rite', category: 'avodah', titleEn: 'Taharas HaMetzora · Eight-Day Purification & Sha’ar Nikanor', titleHe: 'טהרת המצורע · שמונה ימי טהרה ושער ניקנור',
    dimension: 'Day 1 two birds, cedar, hyssop & crimson · Day 7 shaving & mikveh · Day 8 Asham, Log Shemen & Behonos at Sha’ar Nikanor',
    summary: 'When a metzora’s affliction healed, the Torah prescribed an eight-day purification sequence culminating at the Temple’s eastern threshold. On Day 1 outside the city, a Kohen slaughtered one of two pure living birds over an earthen vessel of spring water, dipped the live bird together with cedar wood, hyssop, and crimson wool into the blood-and-water mixture, sprinkled seven times upon the metzora, and sent the live bird free toward the open field, followed by complete shaving, laundering, and immersion (Vayikra 14:1–9; Mishnah Negaim 14:1–2). After dwelling seven days outside his tent, on Day 7 he shaved and immersed again; on Day 8 he immersed in the mikveh of Lishkas HaMetzora’im in the northwest corner of Ezras Nashim (Mishnah Middos 2:5) and stood at Sha’ar Nikanor — whose threshold remained unconsecrated with Azarah sanctity so a Mechusar Kapparah could reach his hands in for Semichah and then place his head, right hand, and right foot inside the gate (Bavli Yoma 30b; Sotah 7a). The Kohen applied the Asham blood to the metzora’s right earlobe, right thumb, and right big toe (Behonos), sprinkled oil seven times from his left palm toward Kodesh HaKodashim, applied oil upon those same three Behonos, and placed the remaining oil upon the metzora’s head, completing his atonement and restoring him to sanctity (Mishnah Negaim 14:8–10; Rambam, Hilchos Tumas Tzaraas 11:1–11 & Mechusrei Kapparah 4:1–4).',
    citations: [
      cite('Vayikra', '14:1–32', 'Prescribes the full eight-day purification of the metzora: two pure birds over spring water with cedar wood, hyssop, and crimson wool on Day 1, shaving and immersion on Day 7, and the Day 8 Asham, Log Shemen, and Behonos rite (including the reduced offerings for a poor metzora).'),
      cite('Mishnah Negaim', '14:1–10', 'Details the exact choreography of Day 1, Day 7, and Day 8 — including standing at Sha’ar Nikanor, waving the Asham and Log Shemen, seven oil sprinklings from the Kohen’s left palm toward Kodesh HaKodashim, and applying blood and oil to the right ear, thumb, and big toe.'),
      middos('2:5', 'Locates Lishkas HaMetzora’im in the northwest corner of Ezras Nashim, where healed metzora’im immersed on Day 8 before proceeding to Sha’ar Nikanor.'),
      bavli('Yoma', '30b & Sotah 7a', 'Explains why the healed metzora stands in the unconsecrated threshold of Sha’ar Nikanor and extends his head, right hand, and right foot inward for the Behonos application, because a Mechusar Kapparah may not enter the Azarah before his offerings.'),
      cite('Rambam, Hilchos Tumas Tzaraas', '11:1–11 & Mechusrei Kapparah 4:1–4', 'Codifies the Day 1 bird-and-spring-water ceremony, Day 7 shaving and immersion, Day 8 Lishkas HaMetzora’im immersion, Sha’ar Nikanor stance, Asham slaughter, seven oil sprinklings toward Kodesh HaKodashim, and Behonos application.'),
    ],
  },
  {
    id: 'tiglachas_hanazir_rite', category: 'avodah', titleEn: 'Tiglachas HaNazir · Lishkas HaNezirim & Concluding Offerings', titleHe: 'תגלחת הנזיר · לשכת הנזירים וקרבנותיו',
    dimension: 'Chatas, Olah & Shelamim ram · 20 unleavened loaves · Lishkas HaNezirim (SE Ezras Nashim) · hair under cauldron & joint Tenufah',
    summary: 'Upon completing the days of Nezirus in ritual purity, the Nazir came to the Beis HaMikdash with three animal offerings — a female yearling lamb for a Chatas, a male yearling lamb for an Olah, and a ram for a Shelamim — accompanied by a basket of twenty unleavened loaves (ten Challos mixed with oil and ten Rekikin wafers anointed with oil) and their meal-offerings and wine libations (Bamidbar 6:13–20; Mishnah Menachos 5:6, 7:2). In the southeast corner of Ezras Nashim stood the unroofed Lishkas HaNezirim, where Nezirim cooked their Shelamim meat in boiling cauldrons, shaved the consecrated hair of their head, dipped it into the broth of the pot (Bavli Nazir 45b; Rambam, Hilchos Nezirus 8:2), and cast it into the fire burning beneath the Shelamim cauldron (Mishnah Middos 2:5; Mishnah Nazir 6:8). The Kohen then took the cooked right foreleg (Zeroa Besheilah) of the ram together with one Challah and one Rakik from the basket, placed them upon the Nazir’s palms, and laid his own hands beneath the Nazir’s to perform the joint Tenufah waving before Hashem — after which the Nazir was once again permitted to drink wine (Mishnah Nazir 6:7–9; Rambam, Hilchos Nezirus 8:1–5).',
    citations: [
      cite('Bamidbar', '6:13–21', 'Prescribes the Nazir’s concluding offerings (Chatas, Olah, and Shelamim ram with a basket of twenty unleavened loaves), shaving the consecrated hair and casting it into the fire under the Shelamim, and the joint Tenufah of the cooked foreleg (Zeroa Besheilah).'),
      cite('Mishnah Nazir', '6:7–9', 'Details the order of the Nazir’s offerings, cooking the Shelamim in Lishkas HaNezirim, casting the shaved hair into the fire beneath the cauldron, and the Kohen placing his hands under the Nazir’s for the joint Tenufah (with Bavli Nazir 45b adding the Baraisa of dipping the hair in the broth).'),
      middos('2:5', 'Locates the unroofed Lishkas HaNezirim in the southeast corner of Ezras Nashim, where Nezirim boiled their Shelamim and cast their shaved hair beneath the cauldron.'),
      cite('Mishnah Menachos', '5:6, 7:2', 'Specifies the Nazir’s bread offering of twenty unleavened loaves — ten oil-mixed Challos and ten oil-anointed Rekikin — brought alongside the Shelamim ram.'),
      cite('Rambam, Hilchos Nezirus', '8:1–5', 'Codifies the full ritual of Tiglachas HaNazir in purity: the order of slaughtering the Chatas, Olah, and Shelamim, boiling and shaving in Lishkas HaNezirim, casting the hair beneath the pot, and performing the joint Tenufah.'),
    ],
  },
  {
    id: 'seder_hasotah_rite', category: 'avodah', titleEn: 'Seder HaSotah · Sanctuary Water, Earth & Shalom Bayis', titleHe: 'סדר השקאת הסוטה · מי הכיור, עפר המשכן ושלום בית',
    dimension: 'Lishkas HaGazis & Sha’ar Nikanor · ½ log Kiyor water + Heichal floor earth · 1/10 ephah barley Minchas Kena’os · Shalom Bayis',
    summary: 'To restore marital harmony (Shalom Bayis) when formal legal warnings and seclusion (Kinui u’Sesirah) left unresolved suspicion between husband and wife, the Torah established the Sotah procedure — an extraordinary rite in which Hashem permitted His own Sacred Name to be erased into water solely to make peace between a husband and his wife (Bavli Shabbos 116a). The woman first appeared before the Great Sanhedrin in Lishkas HaGazis, who exhorted her gently and with solemn reverence to speak truth before the Name was blotted out, and then stood at Sha’ar Nikanor (Mishnah Sotah 1:4–5). A Kohen drew half a log of sanctified water from the Kiyor into a new earthen vessel, entered the Heichal to lift a square-amah marble floor tile to the right of the entrance and take earth from the Sanctuary floor, and wrote Parashas Sotah on parchment — copied in Bayis Sheni from the golden tablet donated by Queen Helene of Adiabene (Mishnah Yoma 3:10) — erasing the ink into the water. Her coarse barley-flour Minchas Kena’os (without oil or frankincense) was placed in a palm-fiber basket (Kefifah Mitzris), waved jointly, and brought to the southwest corner of the Altar (Hagashah); when she was vindicated, the Torah promised her blessing and children (Bamidbar 5:11–31; Mishnah Sotah 1:4–3:5). Late in Bayis Sheni, Rabban Yochanan ben Zakkai halted the rite once the conditions for its effectiveness ceased (Mishnah Sotah 9:9; Rambam, Hilchos Sotah 3:1–4:19).',
    citations: [
      cite('Bamidbar', '5:11–31', 'Sets forth the Sotah law: the earthen vessel of sanctified water and Sanctuary earth, writing and erasing the scroll, the coarse barley Minchas Kena’os without oil or frankincense, and the Torah’s promise of blessing upon vindication.'),
      cite('Mishnah Sotah', '1:4–3:5', 'Details the full Temple choreography: Sanhedrin exhortation in Lishkas HaGazis, standing at Sha’ar Nikanor, lifting the square-amah marble tile inside the Heichal for Sanctuary earth, the Kefifah Mitzris basket, joint Tenufah, and southwest altar Hagashah.'),
      cite('Mishnah Sotah', '9:9', 'Records that late in Bayis Sheni, Rabban Yochanan ben Zakkai formally halted the Sotah water rite once the spiritual prerequisites for its operation ceased.'),
      yoma('3:10', 'Recalls Queen Helene of Adiabene’s golden tablet engraved with Parashas Sotah, from which Kohanim copied the scroll accurately without bringing out an entire Torah scroll.'),
      bavli('Shabbos', '116a', 'Teaches “Gadol haShalom” — how great is peace, that Hashem permitted His own Sacred Name written in holiness to be erased into water solely to restore harmony between husband and wife.'),
      cite('Rambam, Hilchos Sotah', '3:1–4:19', 'Codifies the Sanhedrin warning, Sha’ar Nikanor ceremony, drawing Kiyor water and lifting the Heichal marble tile, writing and erasing the scroll, Minchas Kena’os waving and Hagashah, and the halachic conditions under which the rite operated.'),
    ],
  },
  // Pass #115 Track 115D — Avodah Expansion Wave C
  {
    id: 'shekalim_terumas_halishkah', category: 'avodah', titleEn: 'Machatzis HaShekel & Terumas HaLishkah · Thirteen Shofaros & Three Baskets', titleHe: 'מחצית השקל ותרומת הלשכה · שלוש־עשרה שופרות ושלוש קופות',
    dimension: '1, 15 & 25 Adar · 13 trumpet-shaped Shofaros · 3 Perakim · three 3-se’ah baskets (Alef, Beis, Gimel)',
    summary: 'Every year Israel fulfilled the mitzvah of Machatzis HaShekel — an equal half-shekel ransom from rich and poor alike — so every Jew held an equal share in the communal Tamid and Musaf offerings (Shmos 30:11–16; echoing King Yehoash and Yehoyada HaKohen placing a bored-lid collection chest beside the Altar in Bayis Rishon, Melachim II 12:10–17). On 1 Adar the court proclaimed the shekel levy; on 15 Adar moneychangers opened tables throughout the provinces; and on 25 Adar tables were set up inside the Beis HaMikdash itself (Mishnah Shekalim 1:1, 1:3). Thirteen trumpet-shaped Shofaros chests — narrow at the top and wide below to prevent theft — stood in the Temple for new and old shekalim, bird offerings (kinnim), young doves, wood, frankincense, gold for the Kapores, and six communal freewill chests (Mishnah Shekalim 6:5). At three fixed seasons (Perakim) — fifteen days before Pesach, Shavuos, and Sukkos (Pras HaPesach, Pras HaAtzeres, Pras HaChag) — a Kohen performed Terumas HaLishkah, entering the treasury chamber barefoot and in garments with no cuffs, pockets, shoes, or tefillin to remain above all suspicion, filling three three-se’ah baskets inscribed Alef, Beis, and Gimel and covering the remaining coins with katabliya leather mats (Mishnah Shekalim 3:1–4; Rambam, Hilchos Shekalim 1:9, 2:1–10).',
    citations: [
      ex('30:11–16', 'Commands the annual half-shekel ransom (Machatzis HaShekel) — equal for rich and poor alike — to fund the communal Sanctuary service and offerings.'),
      cite('Melachim II', '12:10–17', 'Recounts King Yehoash and Yehoyada HaKohen placing a chest with a hole bored in its lid beside the Altar in Bayis Rishon to collect consecrated Temple funds.'),
      cite('Mishnah Shekalim', '1:1, 1:3', 'Establishes the annual collection calendar: proclamation on 1 Adar, moneychangers’ tables in the provinces on 15 Adar, and tables inside the Beis HaMikdash on 25 Adar.'),
      cite('Mishnah Shekalim', '3:1–4', 'Details Terumas HaLishkah at the three Perakim (Pras HaPesach, Pras HaAtzeres, and Pras HaChag): pocketless barefoot vault entry, three three-se’ah baskets inscribed Alef, Beis, and Gimel, and covering the remainder with katabliya leather mats.'),
      cite('Mishnah Shekalim', '6:5', 'Describes the thirteen trumpet-shaped Shofaros chests — narrow at the top and wide below — for new and old shekalim, kinnim, young doves, wood, frankincense, gold for the Kapores, and six freewill chests.'),
      cite('Rambam, Hilchos Shekalim', '1:9, 2:1–10', 'Codifies Machatzis HaShekel, Terumas HaLishkah across the three Perakim, and the communal funding of all Tamid and Musaf offerings.'),
    ],
  },
  {
    id: 'sacred_craftsmen_avtinas_garmu', category: 'avodah', titleEn: 'Sacred Craftsmen · Beis Avtinas, Beis Garmu & Lishkas Osei Chavitin', titleHe: 'מלאכת הקודש · בית אבטינס, בית גרמו ולשכת עושי חביתין',
    dimension: '368 maneh (11 Sammanim) · Beis Avtinas Ketores · Beis Garmu 3 Defus molds · 12 daily Chavitin cakes',
    summary: 'Three specialized priestly guilds sustained the daily incense, weekly showbread, and High Priestly griddle-offering of the Beis HaMikdash (Shmos 30:34–38; Vayikra 6:12–16, 24:5–9). Beis Avtinas mastered Pitum HaKetores, compounding 368 maneh of the eleven Sammanim spices each year — 365 for the days of the solar year plus three extra maneh re-ground ultra-fine for Yom Kippur — while pounding rhythmically to the call “Hadek heitev, heitev hadek” (“Grind very finely, finely grind”) because the voice benefits the spices (Bavli Kerisos 6a–b). Beis Garmu baked the twelve weekly Lechem HaPanim loaves using three specialized Defus molds — an iron shaping mold, an iron oven mold, and a golden cooling mold — so the U-shaped loaves emerged intact without breaking (Mishnah Menachos 11:1–5; Bavli Menachos 94a–b). Beside Sha’ar Nikanor stood Lishkas Osei Chavitin, where the twelve daily griddle cakes of the Kohen Gadol’s Minchas Chavitin were prepared, half offered in the morning and half in the afternoon. Mishnah Yoma 3:11 records the unmatched mastery and scrupulousness of Beis Garmu and Beis Avtinas, whose families refrained from fine bread and perfume lest anyone suspect them of using sacred Temple ingredients (Rambam, Hilchos Klei HaMikdash 2:1–9 & Temidin UMusafin 3:18–22, 5:6–10).',
    citations: [
      ex('30:34–38', 'Commands compounding the sacred Ketores incense from its prescribed spices exclusively for the Sanctuary service.'),
      cite('Vayikra', '6:12–16, 24:5–9', 'Prescribes the Kohen Gadol’s daily Chavitin griddle-offering and the weekly twelve Lechem HaPanim loaves arranged upon the golden Shulchan.'),
      yoma('3:11', 'Remembers Beis Garmu and Beis Avtinas for their unmatched mastery of Lechem HaPanim and Ketores, and for their scrupulous avoidance of fine bread and perfume to remain above suspicion.'),
      bavli('Kerisos', '6a–b', 'Enumerates the 368 maneh of the eleven Sammanim spices — 365 for the solar year plus three for Yom Kippur — and the rhythmic pounding to “Hadek heitev, heitev hadek” because the voice benefits the spices.'),
      cite('Mishnah Menachos', '11:1–5 & Bavli Menachos 94a–b', 'Details Beis Garmu’s three Defus molds — an iron kneading mold, an iron oven mold, and a gold cooling mold — and preparing the twelve Chavitin cakes in Lishkas Osei Chavitin.'),
      vessels('2:1–9 & Temidin UMusafin 3:18–22, 5:6–10', 'Codifies Pitum HaKetores, the kneading and baking of the twelve Lechem HaPanim loaves, and the daily preparation of the Chavitin griddle cakes.'),
    ],
  },
  {
    id: 'kohen_gadol_investiture_rite', category: 'avodah', titleEn: 'Investiture of the Kohen Gadol · Shemen HaMishchah, Merubeh Begadim & Minchas Chinuch', titleHe: 'חינוך הכהן הגדול · שמן המשחה, מרובה בגדים ומנחת חינוך',
    dimension: '7 days Miluim · Shemen HaMishchah (Greek Chi) · Merubeh Begadim (8 Bigdei Zahav) · Minchas Chinuch (12 cakes Kalil)',
    summary: 'Inauguration into the High Priesthood followed the pattern of the seven days of Miluim in which Moshe vested and anointed Aharon and his sons alongside the inaugural bull and rams (Shmos 29:1–37; Vayikra 8:1–36). Whenever Moshe’s Shemen HaMishchah (anointing oil) was present during the Mishkan and Bayis Rishon, a new Kohen Gadol was inducted by pouring the oil upon his head and drawing it between his eyelids in the shape of a Greek Chi — distinct from the crown-shaped anointing of kings (Bavli Kerisos 5b; Horayos 12a). After King Yoshiyahu concealed the flask of anointing oil together with the Aron before the destruction of Bayis Rishon, Second Temple Kohanim Gedolim were inducted solely by wearing the eight Bigdei Zahav for seven consecutive days, a status termed Merubeh Begadim (Mishnah Horayos 3:4; Bavli Yoma 52b). Every Kohen inaugurated his service with the Minchas Chinuch — one issaron of fine flour baked into twelve griddle cakes and completely burned (Kalil) on the Altar — which the Kohen Gadol continued to offer daily as his Minchas Chavitin (Vayikra 6:13–15; Rambam, Hilchos Klei HaMikdash 4:12–16 & Ma’aseh HaKorbanos 13:4).',
    citations: [
      ex('29:1–37 & Vayikra 8:1–36', 'Establishes the seven days of Miluim investiture: donning the sacred vestments, anointing with Shemen HaMishchah, and offering the inaugural bull and rams.'),
      cite('Vayikra', '6:13–15', 'Commands the Minchas Chinuch — one issaron of fine flour in twelve griddle cakes, completely burned (Kalil) on the Altar — brought on a Kohen’s first day and daily by the Kohen Gadol.'),
      bavli('Kerisos', '5b & Horayos 12a', 'Describes anointing the Kohen Gadol with Moshe’s Shemen HaMishchah poured upon the head and drawn between the eyelids in the shape of a Greek Chi.'),
      cite('Mishnah Horayos', '3:4 & Bavli Yoma 52b', 'Records that after King Yoshiyahu concealed the flask of anointing oil, Second Temple Kohanim Gedolim were inducted solely through seven days wearing the eight Bigdei Zahav (Merubeh Begadim).'),
      vessels('4:12–16 & Ma’aseh HaKorbanos 13:4', 'Codifies both anointing with Shemen HaMishchah and seven-day Merubeh Begadim investiture alongside the laws of Minchas Chinuch.'),
    ],
  },
  {
    id: 'sanhedrin_lineage_urim_rite', category: 'avodah', titleEn: 'Sanhedrin Lineage Examination & Urim VeTumim Inquiry', titleHe: 'בדיקת יוחסין בלשכת הגזית ושאלת אורים ותומים',
    dimension: 'Lishkas HaGazis (Great Sanhedrin of 71) · Black vs. white linen (“Yom Tov hayu osim”) · 12 Choshen stones (22 letters) · Ruach HaKodesh',
    summary: 'Two supreme national institutions converged upon the sanctity of the priesthood and the Kohen Gadol’s office. Inside Lishkas HaGazis, the Great Sanhedrin of seventy-one sat in judgment examining priestly lineage and physical fitness: a Kohen found disqualified dressed in black, wrapped himself in black, and departed quietly, whereas one found unblemished and of pure lineage donned white linen garments, entered to serve alongside his fellow Kohanim, and celebrated a festive meal — “Yom Tov hayu osim” (“They would make a festival day”), praising Hashem that no blemish was found in the seed of Aharon (Mishnah Middos 5:4). In matters of national destiny, Yehoshua and Israel’s leaders stood before the Kohen Gadol to inquire by the judgment of the Urim VeTumim before Hashem (Bamidbar 27:21). Only a king, the Av Beis Din, or one needed by the public could inquire, speaking softly and asking one question at a time; the twelve stones of the Choshen contained all twenty-two Hebrew letters and answered through letters protruding/bulging outward (Rambam) or glowing brilliantly (Ramban), read by the Kohen Gadol through Ruach HaKodesh (Mishnah Yoma 7:5; Bavli Yoma 73a–b). Though the Urim VeTumim was among the five things absent in Bayis Sheni, the Kohen Gadol still wore the Choshen to complete his eight vestments (Bavli Yoma 21b; Rambam, Hilchos Klei HaMikdash 10:10–12 & Bi’as HaMikdash 6:11).',
    citations: [
      cite('Bamidbar', '27:21', 'Records Yehoshua and national leaders standing before the Kohen Gadol to inquire by the judgment of the Urim before Hashem.'),
      middos('5:4', 'Describes the Great Sanhedrin sitting in Lishkas HaGazis examining priestly lineage: the disqualified departs wrapped in black, while the qualified dons white linen, enters to serve, and celebrates a festive meal (“Yom Tov hayu osim”).'),
      yoma('7:5 & Bavli Yoma 73a–b', 'Establishes the Urim VeTumim protocol: only a king, Av Beis Din, or one needed by the public may inquire, spoken quietly and one question at a time; the twelve stones bear all twenty-two letters and answer via protruding/bulging (Rambam) or glowing (Ramban) read through Ruach HaKodesh.'),
      bavli('Yoma', '21b', 'Lists the Urim VeTumim among the five things absent in the Second Temple — the Choshen was still worn to complete the eight garments, though it no longer answered.'),
      vessels('10:10–12 & Bi’as HaMikdash 6:11', 'Codifies both the Sanhedrin’s priestly lineage court in Lishkas HaGazis and the halachic protocol of inquiring of the Urim VeTumim.'),
    ],
  },
  // Pass #119 Track 119C — Ramchal Mishkanei Elyon 334 × 329 Master Layout
  {
    id: 'ramchal_master_plan_334', era: 'bayis_shlishi', category: 'architecture',
    titleEn: 'Ramchal Master Layout · 334 × 329 Envelope & 317 × 312 Court',
    titleHe: 'מתאר־העל של הרמח״ל · מעטפת 334 × 329 וחצר 317 × 312',
    dimension: '334 × 329 amos outer envelope · 317 × 312 amos court · 11-amah rear margin · 50-amah gatehouses · 60-amah Eilim',
    summary: 'In Mishkanei Elyon, Rabbi Moshe Chaim Luzzatto (Ramchal) derives a compact, asymmetric master blueprint for the Third Beis HaMikdash that differs structurally from the standard 500 × 500 amos square of Mishnah Middos 2:1 and the classical commentators on Yechezkel 40–42. Measuring within the 500-reed (3,000-amah) Har HaBayis boundary (Yechezkel 42:15–20), Ramchal places the Soreg and Chel outside an outer court measuring 317 amos east–west by 312 amos north–south — yielding a 334 × 329 amos structural envelope once its perimeter wall thickness is included (Mishkanei Elyon 1:1–1:9). Along the eastern, northern, and southern walls stand fifty-amah-high gatehouses flanked by pairs of sixty-amah Eilim pillars carved with palms, with the raised Ritzpah gallery standing level with the gate porches and the three-storey Lishkos HaKodesh resting on wall-embedded Atikim pillars (Mishkanei Elyon 1:4–1:9, 2:2–2:5). Rather than placing a separate western Binyan Achorai behind the Sanctuary, Ramchal leaves an eleven-amah open margin directly behind the western wall of the House — echoing the eleven amos behind Beis HaKapores in Mishnah Middos 5:1.',
    citations: [
      cite('Ramchal, Mishkanei Elyon', '1:1–1:9', 'Sets forth the compact 317 × 312 amos outer court (334 × 329 amos with perimeter walls), external Soreg and Chel, raised Ritzpah gallery, 50-amah gates with 60-amah Eilim pillars, three-storey pillar-supported Lishkos HaKodesh, and the 11-amah rear margin behind the House.'),
      cite('Ramchal, Mishkanei Elyon', '2:2–2:5', 'Details the symmetry of the inner and outer 50-amah gatehouses (outer porches inward, inner porches outward) and the continuous spatial geometry uniting the Azarah, Sanctuary, and flanking chambers.'),
      vision('40:5–27', 'Records the measuring reed of six amos, the perimeter wall, the outer gatehouses, the sixty-amah Eilim, the thirty chambers on the Ritzpah, and the hundred-amah span between outer and inner gates.'),
      vision('42:15–20', 'Measures the outer boundary of Har HaBayis as five hundred reeds on each of the four sides (3,000 × 3,000 amos in Ramchal’s reading), separating the sacred enclosure from the unconsecrated perimeter.'),
      middos('2:1, 5:1', 'Provides the contrasting 500 × 500 amos Temple Mount square and the classic 11-amah measure behind Beis HaKapores that Ramchal harmonizes with Yechezkel’s rear boundary.'),
    ],
    focusAmos: view([220, 175, 220], [-20, 10, 0], 56),
  },
]

// ---------------------------------------------------------------------------
// Entries with their own Hebrew
// ---------------------------------------------------------------------------
// src/data/i18n.ts holds the Hebrew of SOURCE_ENTRIES, and it stops the app when an id, a citation or a detail has no
// match there. The entries below carry both languages side by side, so they stand in a list of their own.

type Two = readonly [en: string, he: string]
interface Passage { readonly en: TorahCitation; readonly he: TorahCitation }
interface TwoDetail { readonly en: SourceSubDetail; readonly he: SourceSubDetail }

/** A sefer by its name in both languages. The Hebrew reference says ע״א and ע״ב. The drawer turns the numbers into letters. */
const sefer = (...[work, workHe]: Two) => (ref: string, note: string, noteHe: string): Passage => ({
  en: { work, ref, note },
  he: { work: workHe, ref: ref.replace(/(\d)a/g, '$1 ע״א').replace(/(\d)b/g, '$1 ע״ב'), note: noteHe },
})
const shemos = sefer('Shmos', 'שמות')
const melachim = sefer('Melachim I', 'מלכים א׳')
const divrei = sefer('Divrei HaYamim II', 'דברי הימים ב׳')
const yechezkel = sefer('Yechezkel', 'יחזקאל')
const ezra = sefer('Ezra', 'עזרא')
const chaggai = sefer('Chaggai', 'חגי')
const mMiddos = sefer('Mishnah Middos', 'משנה מדות')
const mTamid = sefer('Mishnah Tamid', 'משנה תמיד')
const mYoma = sefer('Mishnah Yoma', 'משנה יומא')
const mShekalim = sefer('Mishnah Shekalim', 'משנה שקלים')
const mMenachos = sefer('Mishnah Menachos', 'משנה מנחות')
const vayikra = sefer('Vayikra', 'ויקרא')
const mKeilim = sefer('Mishnah Keilim', 'משנה כלים')
const gYoma = sefer('Bavli Yoma', 'בבלי יומא')
const gMenachos = sefer('Bavli Menachos', 'בבלי מנחות')
const gZevachim = sefer('Bavli Zevachim', 'בבלי זבחים')
const gSukkah = sefer('Bavli Sukkah', 'בבלי סוכה')
const mNegaim = sefer('Mishnah Negaim', 'משנה נגעים')
const mSotah = sefer('Mishnah Sotah', 'משנה סוטה')
const gPesachim = sefer('Bavli Pesachim', 'בבלי פסחים')
const mechusrei = sefer('Rambam, Hilchos Mechusrei Kapparah', 'רמב״ם הלכות מחוסרי כפרה')
const maaseh = sefer('Rambam, Hilchos Ma’aseh HaKorbanos', 'רמב״ם הלכות מעשה הקרבנות')
const habechirah = sefer('Rambam, Hilchos Beis HaBechirah', 'רמב״ם הלכות בית הבחירה')
const temidin = sefer('Rambam, Hilchos Temidin UMusafin', 'רמב״ם הלכות תמידין ומוספין')
const antiquities = sefer('Josephus, Antiquities', 'יוסף בן מתתיהו, קדמוניות היהודים')

const point = (label: Two, passages: readonly Passage[], dimension?: Two): TwoDetail => ({
  en: { label: label[0], dimension: dimension?.[0], citations: passages.map(({ en }) => en) },
  he: { label: label[1], dimension: dimension?.[1], citations: passages.map(({ he }) => he) },
})

interface TwoEntry {
  id: string
  era?: TempleEraId
  category: SourceCategory
  title: Two
  dimension?: Two
  summary: Two
  passages: readonly Passage[]
  details?: readonly TwoDetail[]
  reconciliation?: Two
  /** How certain it is, and why. The entries of i18n.ts have theirs in certainty.ts. */
  certainty: readonly [level: CertaintyLevel, en: string, he: string]
  focusAmos: Focus
}
const inBoth = ({ id, era, category, title, dimension, summary, passages, details, reconciliation, certainty, focusAmos }: TwoEntry): SourceEntry => ({
  ...(era ? { era } : {}), id, category, titleEn: title[0], titleHe: title[1], focusAmos,
  dimension: dimension?.[0], summary: summary[0], reconciliation: reconciliation?.[0],
  citations: passages.map(({ en }) => en), subDetails: details?.map(({ en }) => en),
  certainty: { level: certainty[0], en: certainty[1], he: certainty[2] },
  hebrew: {
    dimension: dimension?.[1], summary: summary[1], reconciliation: reconciliation?.[1],
    citations: passages.map(({ he }) => he), subDetails: details?.map(({ he }) => he),
  },
})

const ramchal = sefer('Ramchal, Mishkanei Elyon', 'רמח״ל, משכני עליון')

const BILINGUAL_ENTRIES: readonly SourceEntry[] = ([
  // The reading of Ramchal in Bayis Shlishi.
  {
    id: 'ramchal_gate_eilim', era: 'bayis_shlishi', category: 'architecture',
    title: ['Sixty-amah pillars of the gates · Ramchal', 'עמודי השערים בני שישים אמה · רמח״ל'],
    dimension: ['12 pillars · 2 amos thick · 60 amos high · 0.96 × 28.8 m', '12 עמודים · עובי 2 אמות · גובה 60 אמה · 0.96 על 28.8 מ׳'],
    summary: [
      'Yechezkel says that the man “made posts of sixty amos”. Ramchal reads them as two pillars at the ends of the Ulam of each gate, with palms on them. He counts the same at the three gates of the outer court and the three of the inner court.',
      'ביחזקאל נאמר ״ויעש את אילים ששים אמה״. הרמח״ל מפרש שהם שני עמודים בסוף כותלי האולם של כל שער, ועליהם כמין דקלים, וכן בשלושת שערי החצר החיצונה ובשלושת שערי הפנימית.',
    ],
    passages: [
      yechezkel('40:9, 14, 16', 'Gives the posts two amos, then sixty amos, and places palms on each post.', 'האילים שתי אמות, ״ויעש את אילים ששים אמה״, ואל כל איל תמרים.'),
      yechezkel('40:31, 34, 37', 'The Ulam of each inner gate faces the outer court.', 'אולמות השערים הפנימיים פונים אל החצר החיצונה.'),
      ramchal('1:4', 'Two pillars stand at the ends of the walls of the Ulam, sixty amos high and two amos thick, with the likeness of palms.', '״ושתי עמודים עומדים לסוף כתליו, א׳ לימינו וא׳ לשמאלו, ועליהם עשוי כמין דקלים. גבהן של עמודים שישים אמה, ועביים שתים אמות.״'),
      ramchal('2:2', 'The inner gates are like the outer gates, except that the outer gates have their Ulam inside and the inner gates outside.', '״כשעריה של תחתונה שעריה של עליונה, אלא שאולמות התחתונה מבפנים, ואולמות העליונה מבחוץ.״'),
    ],
    reconciliation: [
      'He makes the gates themselves fifty amos high. The gatehouses of the model stay at 25. The pillars stand within the front of the gatehouse, rise from the level of the outer court, and have four palms on a face. Those are choices of the model.',
      'לפי הרמח״ל גובה השערים עצמם חמישים אמה, ובדגם נשארו בתי השער בגובה עשרים וחמש. העמודים משולבים בחזית בית השער, עולים ממפלס החצר החיצונה, ועל כל פאה ארבעה דקלים. אלה בחירות הדגם.',
    ],
    certainty: ['explicit', 'The height, the thickness, the palms and the place at the ends of the Ulam are stated. The form of the capital is reconstructed.',
      'הגובה, העובי, הדקלים והמקום בקצות האולם מפורשים. צורת הכותרת משוחזרת.'],
    focusAmos: view([150, 10, 22], [104, 26, 0], 70),
  },
  {
    id: 'ramchal_lishkos_hakodesh', era: 'bayis_shlishi', category: 'architecture',
    title: ['Chambers on pillars beside the House · Ramchal', 'הלשכות הנסמכות על עמודים · רמח״ל'],
    dimension: ['Each block 100 × 50 amos · three storeys · 48 × 24 m', 'כל בניין 100 על 50 אמה · שלוש קומות · 48 על 24 מ׳'],
    summary: [
      'Ramchal describes one block on each side of the House, as long as the House and fifty amos wide. Pillars within the long walls reach from the top storey to the ground. The top storey rests on them and is narrower. Kodshei Kodashim are eaten here, with the holiness of the inner court.',
      'הרמח״ל מתאר בניין אחד בכל צד, אורכו כאורך הבית ורוחבו חמישים אמה. עמודים שבעובי הכתלים הארוכים יורדים מן הקומה העליונה עד הארץ, והיא נסמכת עליהם וצרה מן התחתונות. כאן אוכלים קודשי קודשים, וקדושת הלשכות כלפנים.',
    ],
    passages: [
      yechezkel('42:3, 5–6', 'Speaks of Atik facing Atik in three storeys, of shorter upper chambers, and of no pillars like those of the courts.', '״אתיק אל פני אתיק בשלשים״, ״והלשכות העליונת קצרות״, ״ואין להן עמודים כעמודי החצרות״.'),
      ramchal('1:8', 'Three pillars enter the thickness of the wall, one at each end and one in the middle, and three stand in the wall opposite. The walls of the upper chambers rest on them.', '״וג׳ עמודים נכנסים בתוך עביו של כותל, א׳ מכאן וא׳ מכאן וא׳ באמצע, ובולטים לשני הצדדים, וג׳ בכותל שכנגדם.״'),
      ramchal('1:9', 'Five amos lie between the chambers and Beis HaChalifos, and twenty between them and the building. One door opens to the court and one to the space beside the House.', '״מן הלשכות עד בית החליפות חמש אמות. מן הלשכות עד הבנין כ׳ אמה.״'),
      ramchal('1:10', 'Places the baking of the Minchah and the cooking of Kodshei Kodashim in the north, at the end of the chambers.', '״ומקום יהיה במערבה של עזרה – לצפון, בסופן של לשכות מבפנים, ששם הכהנים אופים את המנחה, ושם מבשלים את קדשי הקדשים.״'),
    ],
    reconciliation: [
      'He explains that these pillars differ from those of the courts because they enter the wall and hold up the building. Storeys of eight amos, a setback of two, pillars of four amos, and the windows and doors are choices of the model. The fifty amos are measured over the pillars.',
      'הרמח״ל מבאר שאין אלה כעמודי החצרות, שהרי הם נכנסים בעובי הכותל ומחזיקים את הבניין. קומות של שמונה אמות, נסיגה של שתי אמות, עמודים בני ארבע אמות, החלונות והפתחים הם בחירות הדגם. חמישים האמה נמדדות עם העמודים.',
    ],
    certainty: ['explicit', 'The length, the width, the three storeys and the places of the pillars are stated. Heights and thicknesses are reconstructed.',
      'האורך, הרוחב, שלוש הקומות ומקומות העמודים מפורשים. הגבהים והעוביים משוחזרים.'],
    focusAmos: view([-18, 46, -152], [-100, 9, -80], 56),
  },
  // The one Yisrael who stands in Beis HaMitbachayim with his lamb.
  {
    id: 'semichah_yisrael', category: 'avodah',
    title: ['Semichah · Israelite Entering for His Offering', 'סמיכה · כניסת ישראל לעזרת כהנים לצורך קרבנו'],
    summary: [
      'Ezras Kohanim is closed to a Yisrael except at the moment his offering needs him: for Semichah, for Shechitah and for Tenufah. He leans both hands on the head of his animal, and the slaughter follows at once. Then he goes out to Ezras Yisrael. Only Kohanim stay in Beis HaMitbachayim. One who may not enter the Azarah at all stands outside, in the unsanctified Sha’ar Nikanor, and reaches his hands in: a Mechusar Kapparah, such as a healed Metzora on the eighth day, or a Tamei (after the fact).',
      'עזרת כהנים סגורה לפני ישראל, אלא בשעת צורכיהם: לסמיכה, לשחיטה ולתנופה. הבעלים סומך שתי ידיו על ראש קרבנו, והשחיטה באה מיד אחר הסמיכה. אחר כך הוא יוצא לעזרת ישראל. בבית המטבחיים נשארים הכהנים בלבד. מי שאסור לו להיכנס לעזרה כלל עומד בחוץ בשער ניקנור שאינו מקודש ומושיט ידיו פנימה: מחוסר כפרה, כגון מצורע מטוהר ביום השמיני, או טמא בדיעבד.',
    ],
    passages: [
      vayikra('1:4', 'The owner leans his hand on the head of the Olah, and it is accepted for him as an atonement.',
        'וסמך ידו על ראש העולה, ונרצה לו לכפר עליו.'),
      mKeilim('1:8', 'Ezras Kohanim is holier than Ezras Yisrael, because Israelites do not enter it except when they need to: for Semichah, for Shechitah and for Tenufah.',
        'עזרת כהנים מקודשת מעזרת ישראל, שאין ישראל נכנסין לשם אלא בשעת צורכיהן לסמיכה, לשחיטה ולתנופה.'),
      habechirah('7:19', 'Gives the same law: a Yisrael may enter Ezras Kohanim only when his offering requires it.',
        'ישראל אינו נכנס לעזרת כהנים אלא בשעת צורך קרבנו.'),
      gMenachos('93a', 'The slaughter follows the Semichah at once, without delay.',
        'שחיטה באה תכף לסמיכה.'),
      mMenachos('5:6', 'The owner joins in the waving of the Tenufah.', 'הבעלים משתתף בתנופה.'),
      mKeilim('1:9', 'The space between the Ulam and the altar is holier than Ezras Kohanim. A Yisrael who enters Ezras Kohanim for his offering does not go beyond the altar into it.',
        'בין האולם ולמזבח מקודש מעזרת כהנים. ישראל הנכנס לעזרת כהנים לצורך קרבנו אינו עובר מן המזבח ולפנים אל בין האולם ולמזבח.'),
      habechirah('7:20', 'Gives the same law: a Yisrael does not pass beyond the altar into the space between the Ulam and the altar.',
        'ישראל אינו עובר מן המזבח ולפנים אל בין האולם ולמזבח.'),
      mNegaim('14:8–9', 'On the eighth day the healed Metzora stands in Sha’ar Nikanor, which is not sanctified, and puts in his hands for Semichah, and later his right ear, thumb and great toe for the blood and the oil.',
        'ביום השמיני המצורע המטוהר עומד בשער ניקנור, שאינו מקודש, ומכניס את ידיו לסמיכה, ואחר כך את אוזנו הימנית, בהונו ובוהן רגלו לדם ולשמן.'),
      mSotah('1:5', 'The Sotah, and the Metzora, are made to stand in Sha’ar Nikanor.',
        'את הסוטה ואת המצורע מעמידים בשער ניקנור.'),
      gPesachim('85b', 'The gateway was not sanctified, because those who still lacked atonement stood there and put in their hands.',
        'השער עצמו לא נתקדש, שהרי מחוסרי כפרה עומדים שם ומכניסים ידיהם.'),
      gZevachim('32b–33a', 'Discusses the Mechusar Kapparah who stands outside and puts in his hands, since he may not enter the Azarah.',
        'דנה במחוסר כפרה העומד בחוץ ומכניס ידיו, שהרי אינו נכנס לעזרה.'),
      mechusrei('4:2', 'The Metzora stands in Sha’ar Nikanor and puts in his hands for Semichah, and the Kohen applies the blood and the oil to his ear, thumb and toe.',
        'המצורע עומד בשער ניקנור ומכניס ידיו לסמיכה, והכהן נותן את הדם והשמן על אוזנו, בהונו ובוהן רגלו.'),
      gZevachim('31b–32b', 'Discusses the Tamei, who may not enter. After the fact he slaughters from outside, since one can make a long knife and slaughter (efshar d’avid sakin aruchah v’shachit), or he puts his hands in for Semichah.',
        'דנה בטמא שאינו נכנס. בדיעבד שוחט מבחוץ, שהרי אפשר דעביד סכין ארוכה ושחיט, או מכניס ידיו לסמיכה.'),
      maaseh('3:11', 'The Tamei who is barred from entering the Azarah may, after the fact, slaughter from outside with a long knife, or put in his hands for Semichah, a partial entry.',
        'טמא שאינו נכנס לעזרה שוחט בדיעבד מבחוץ בסכין ארוכה, או מכניס ידיו לסמיכה, ביאה במקצת.'),
    ],
    reconciliation: [
      'The model shows one owner at the moment of Semichah, with a Kohen standing ready with a Mizrak. The others who bring offerings wait in Ezras Yisrael and are not drawn. His dress, his stance and the lamb are artistic. A clean Yisrael does enter Ezras Kohanim for his offering; standing outside and reaching in is only for those who may not enter the Azarah at all: the Mechusar Kapparah (the Metzora of the eighth day at Sha’ar Nikanor) and the Tamei.',
      'הדגם מציג בעלים אחד ברגע הסמיכה, וכהן עומד מוכן עם מזרק. שאר המביאים קרבנות ממתינים בעזרת ישראל ואינם מוצגים. לבושו, עמידתו והכבש משוערים. ישראל טהור נכנס לעזרת כהנים לצורך קרבנו. עמידה בחוץ והושטת ידיים פנימה היא רק למי שאסור לו להיכנס לעזרה כלל: מחוסר כפרה, הוא המצורע ביום השמיני בשער ניקנור, והטמא.',
    ],
    certainty: ['explicit', 'The Mishnah and the Rambam say when a Yisrael may enter Ezras Kohanim. His dress and posture are the artist’s.',
      'במשנה וברמב״ם מפורש מתי ישראל נכנס לעזרת כהנים. לבושו ועמידתו הם מעשה האמן.'],
    focusAmos: view([19, 23, -18], [0, 5, -29], 61),
  },
  // The altar and its ramps. They stand in the plan of the Third House and in both models of the Second.
  {
    id: 'keveshim_ktanim', category: 'vessels',
    title: ['Keveshim Ktanim · the two side ramps', 'שני הכבשים הקטנים'],
    dimension: ['Each 1 amah wide in the model · 0.48 m', 'בדגם רוחב כל כבש קטן אמה אחת'],
    summary: [
      'Two narrow ramps of solid stone leave the great Kevesh. The western one leads down to the Yesod and the eastern one rises to the Sovev. Neither touches the altar.',
      'שני כבשים צרים בנויים אבן יוצאים מן הכבש הגדול. המערבי מוביל אל היסוד והמזרחי עולה אל הסובב. אף אחד מהם אינו נוגע במזבח.',
    ],
    passages: [
      gZevachim('62b', 'Rav Yehudah describes two small ramps that turn to the Yesod and to the Sovev, a hair’s breadth away from the altar.',
        'רב יהודה מתאר שני כבשים קטנים שבהם פונים ליסוד ולסובב, והם מובדלים מן המזבח מלוא נימא.'),
      sefer('Rashi on Zevachim', 'רש״י על זבחים')('62b', 'Places the ramp of the Sovev on the east of the Kevesh and the ramp of the Yesod on its west.',
        'הכבש הפונה לסובב יוצא במזרחו של הכבש, והכבש הפונה ליסוד יוצא במערבו.'),
      mMiddos('3:3', 'Gives the great ramp on the south, thirty-two amos by sixteen.', 'הכבש הגדול בדרום המזבח, אורכו שלושים ושתיים אמה ורוחבו שש עשרה.'),
      habechirah('2:13–14', 'Describes the great ramp, the small gap before the altar and the two ramps that branch from it.',
        'מידות הכבש הגדול, האוויר המפסיק בינו למזבח ושני הכבשים הקטנים היוצאים ממנו.'),
    ],
    details: [
      point(['The way to the Yesod', 'הדרך אל היסוד'], [gZevachim('62b', 'This ramp leads to the base of the altar.', 'בכבש זה פונים אל יסוד המזבח.')]),
      point(['The way to the Sovev', 'הדרך אל הסובב'], [gZevachim('62b', 'This ramp leads to the ledge that runs round the altar.', 'בכבש זה פונים אל הסובב המקיף את המזבח.')]),
    ],
    reconciliation: [
      'The sources give no width for the small ramps and do not say where along the Kevesh they begin. The model makes them one amah wide and lets the western one leave the Kevesh lower down.',
      'במקורות לא נמסר רוחב הכבשים הקטנים ולא מקום יציאתם לאורך הכבש. בדגם רוחבם אמה, והמערבי יוצא ממקום נמוך יותר.',
    ],
    certainty: ['explicit', 'The Gemara and the Rambam state that there were two small ramps and where each one led. Their width is a model choice.',
      'הגמרא והרמב״ם כותבים במפורש שהיו שני כבשים קטנים ולאן הוביל כל אחד. רוחבם נבחר לדגם.'],
    focusAmos: view([0, 36, 43], [0, 5, 24], 58),
  },
  {
    id: 'shitin', category: 'vessels',
    title: ['Shitin · drains and the marble tablet', 'השיתין וטבלת השיש'],
    dimension: ['Marble tablet 1 × 1 amah · 0.48 × 0.48 m', 'טבלת השיש אמה על אמה'],
    summary: [
      'Two openings pierce the southwest corner of the Yesod. Blood poured on the western and southern base runs through them to the channel and out to the Kidron. On the floor below, a marble tablet with a ring covers the way down to the Shis.',
      'שני נקבים בקרן דרומית מערבית של היסוד. הדם הניתן על יסוד מערבי ועל יסוד דרומי יורד בהם אל האמה ויוצא לנחל קדרון. ברצפה שמתחתם טבלת שיש וטבעת קבועה בה, ושם יורדים לשית.',
    ],
    passages: [
      mMiddos('3:2', 'Compares the two openings to thin nostrils and follows the blood to the channel and the Kidron.',
        'שני נקבים כמין שני חוטמין דקין, והדמים מתערבים באמה ויוצאים לנחל קדרון.'),
      mMiddos('3:3', 'Describes the place of one amah by one amah, its marble tablet and its ring, where they went down to clean the Shis.',
        'מקום אמה על אמה וטבלה של שיש וטבעת קבועה בה, ובו יורדים לשית ומנקים אותו.'),
      gSukkah('49a', 'Rabbi Yochanan says that the Shitin were made in the six days of Creation and go down to the deep.',
        'לדברי רבי יוחנן השיתין נבראו מששת ימי בראשית והם מחוללים ויורדים עד התהום.'),
      gSukkah('49b', 'Reish Lakish says that the Shitin were stopped up while wine was poured on the altar.',
        'לדברי ריש לקיש פוקקים את השיתין בזמן שמנסכים יין על גבי המזבח.'),
      habechirah('2:11–12', 'Uses the name Shitin for the two openings and describes the tablet below them.',
        'הרמב״ם קורא לשני הנקבים שיתין ומתאר את הטבלה שברצפה.'),
    ],
    reconciliation: [
      'The Mishnah speaks of the blood and the Gemara of the wine. The openings, the tablet and the ring are in the model. The shaft and the channel below the floor are not.',
      'המשנה עוסקת בדמים והגמרא ביין הנסכים. בדגם נראים הנקבים, הטבלה והטבעת. החלל והאמה שמתחת לרצפה אינם מוצגים.',
    ],
    certainty: ['explicit', 'The Mishnah gives the corner, the two openings and the tablet. The marble plate round the openings is the artist’s addition.',
      'במשנה מפורשים מקום הקרן, שני הנקבים והטבלה. לוח השיש סביב הנקבים הוא תוספת האמן.'],
    focusAmos: view([-22.5, 8.6, 20.5], [-15.8, 4.7, 15.5], 42),
  },
  {
    id: 'ravuvah', category: 'vessels',
    title: ['Ravuvah · the niche in the Kevesh', 'הרבובה שבכבש'],
    dimension: ['1 × 1 amah in the Rambam · 0.48 × 0.48 m', 'לרמב״ם אמה על אמה'],
    summary: [
      'A niche opens in the western side of the Kevesh. Bird sin offerings that became unfit were put there.',
      'חלון פתוח בצדו המערבי של הכבש. שם היו נותנים את פסולי חטאת העוף.',
    ],
    passages: [
      mMiddos('3:3', 'Names the Ravuvah on the west of the ramp and gives its use.', 'רבובה הייתה לכבש במערבו, ושם נותנים פסולי חטאת העוף.'),
      habechirah('2:14', 'Gives an opening of one amah by one amah. The offerings stayed there until their form changed and were then taken to be burned.',
        'חלון אמה על אמה. הפסולים נשארים שם עד שתעבר צורתם ויוצאים לבית השריפה.'),
    ],
    reconciliation: [
      'The niche in the model is about two amos wide and high, so that it can be seen from the court.',
      'בדגם רוחב החלון וגובהו כשתי אמות, כדי שייראה מן העזרה.',
    ],
    certainty: ['explicit', 'The Mishnah gives its name, side and use, and the Rambam its size. The model enlarges it.',
      'במשנה מפורשים שמה, מקומה ושימושה, וברמב״ם מידתה. בדגם היא הוגדלה.'],
    focusAmos: view([-12.8, 7.6, 22.4], [-8, 6, 24], 46),
  },

  // The House.
  {
    id: 'two_faced_cheruvim', category: 'architecture',
    title: ['Two-faced Cheruvim and palms', 'כרובים בעלי שני פנים ותמורות'],
    summary: [
      'A palm tree with carved open blossoms (p’turi tzitzim) stands between every two Cheruvim. Each Cheruv turns the clean-shaven youthful face (ravyah, Bavli Sukkah 5b) to the palm on one side and the face of a young lion to the palm on the other.',
      'תימורה ופטורי ציצים עומדים בין כרוב לכרוב. לכל כרוב שני פנים: פני נער צעיר כרביא (בבלי סוכה ה ע״ב) אל התמורה מצד אחד, ופני כפיר אל התמורה מן הצד השני.',
    ],
    passages: [
      yechezkel('41:18', 'A palm is between one Cheruv and the next, and each Cheruv has two faces.', 'תמורה בין כרוב לכרוב, ושנים פנים לכרוב.'),
      yechezkel('41:19', 'The face of a man looks to the palm on one side and the face of a young lion to the palm on the other.',
        'פני אדם אל התמורה מפו ופני כפיר אל התמורה מפו.'),
      yechezkel('41:20, 25', 'The figures reach from the floor to above the doorway and appear on the doors as well.',
        'הכרובים והתמרים עשויים מהארץ עד מעל הפתח, וגם על דלתות ההיכל.'),
      gSukkah('5b', 'Explains the Hebrew term Keruv from the Aramaic ravyah — a clean-shaven youthful face.',
        'מבאר את השם כרוב מלשון כרביא — פני נער צעיר בלא זקן.'),
      yechezkel('1:10', 'The living creatures of the Chariot have four faces, among them a man and a lion.', 'לחיות המרכבה ארבעה פנים, ובהם פני אדם ופני אריה.'),
      melachim('6:29', 'Shlomo carved Cheruvim, palms and open flowers (p’turi tzitzim) round the walls of his House.', 'שלמה קלע על קירות הבית כרובים ותמרות ופטורי ציצים.'),
    ],
    reconciliation: [
      'The gold relief depicts strictly the Yechezkel 41:18–19 dual profiles — a clean-shaven youthful ravyah (Bavli Sukkah 5b) and a young lion facing the alternating palms with p’turi tzitzim — with zero non-Torah iconography. Relief depth and panel framing are modeled for readability.',
      'תבליט הזהב מציג אך ורק את שני הפנים שביחזקאל מא, יח–יט — פני נער צעיר כרביא (בבלי סוכה ה ע״ב) ופני כפיר הפונים אל התמורות ופטורי הציצים — בלא כל סממן זר. עומק התבליט וסידור הלוחות הותאמו להמחשה.',
    ],
    certainty: ['explicit', 'Yechezkel 41:18–19 specifies the alternating palms and dual faces (youthful ravyah per Sukkah 5b and young lion), and Melachim I 6:29 specifies p’turi tzitzim. Relief depth and panel layout are artistic.',
      'ביחזקאל מא, יח–יט מפורשים התמורות ושני הפנים (כרביא לפי סוכה ה ע״ב וכפיר), ובמלכים א׳ ו, כט מפורשים פטורי הציצים. עומק התבליט וסידור הלוחות הם עיצוב אמנותי.'],
    focusAmos: view([-91, 19.5, -3], [-92.5, 22, 10], 56),
  },
  {
    id: 'amaltraos_klonsaos', era: 'bayis_sheni', category: 'architecture',
    title: ['Amaltra’os and Klonsa’os · lintels and cedar ties', 'אמלתראות וכלונסות של ארז'],
    dimension: ['Five lintels · 22 to 30 amos long', 'חמש אמלתראות · מ־22 עד 30 אמה'],
    summary: [
      'Five beams lie over the doorway of the Ulam, with a course of stones between each two. Each beam passes the one below it by an amah at either end. Cedar ties joined the wall of the Heichal to the wall of the Ulam so that it would not lean.',
      'חמש קורות מונחות על פתח האולם, ונדבך של אבנים בין כל שתיים. כל קורה עודפת על זו שתחתיה אמה מכאן ואמה מכאן. כלונסות של ארז חיברו את כותל ההיכל לכותל האולם כדי שלא יבעט.',
    ],
    passages: [
      mMiddos('3:7', 'Gives a doorway forty amos high and twenty wide. The lowest beam passes it by an amah on each side and the highest measures thirty amos.',
        'גובה הפתח ארבעים אמה ורוחבו עשרים. התחתונה עודפת על הפתח אמה מזה ואמה מזה, והעליונה שלושים אמה.'),
      mMiddos('3:8', 'Describes cedar poles fixed from the wall of the Heichal to the wall of the Ulam, and gold chains by which young Kohanim climbed to see the crowns.',
        'כלונסות של ארז קבועות מכותלו של היכל לכותלו של אולם, ושרשרות של זהב שבהן פרחי כהונה עולים ורואים את העטרות.'),
      habechirah('4:8', 'Repeats the five lintels and adds that this doorway had no doors.', 'מביא את חמש הקורות ומוסיף שלא היו לפתח האולם שערים.'),
      sefer('Zecharyah', 'זכריה')('6:14', 'The crowns are kept as a memorial in the House.', 'העטרות נשמרות לזיכרון בהיכל.'),
    ],
    reconciliation: [
      'The Mishnah names the wood of the lintels “milas”. The model shows cedar. The Mishnah’s beams measure 22 to 30 amos (Beis HaBechirah 4:8) and are scaled to 16 to 24 amos for Yechezkel’s 14-amah opening in Bayis Shlishi. In both Bayis Sheni and Bayis Shlishi the model draws the cedar ties between the Heichal and the Ulam, the gold chains and the crowns of Middos 3:8.',
      'במשנה הקורות הן של מילת, ובדגם הן נראות כארז. אורך הקורות במשנה מ־22 עד 30 אמה (בית הבחירה ד, ח), ובדגם הבית השלישי הותאם אורכן ל־16 עד 24 אמה לפי הפתח של 14 אמה ביחזקאל. בדגמי הבית השני והבית השלישי מוצגים כלונסות הארז שבין ההיכל לאולם, שרשרות הזהב והעטרות שבמשנה מדות ג, ח.',
    ],
    certainty: ['explicit', 'The Mishnah gives the number of the beams and their overhang, and the purpose of the ties.',
      'במשנה מפורשים מניין הקורות ומידת העודף, וגם תפקיד הכלונסות.'],
    focusAmos: view([-12, 60, 17], [-51, 65, 0], 50),
  },
  {
    id: 'lechem_hapanim', category: 'vessels',
    title: ['Lechem HaPanim · folded loaves, Senifim and Kanim', 'לחם הפנים, סניפים וקנים'],
    dimension: ['12 loaves · 4 Senifim · 28 Kanim', '12 חלות · 4 סניפים · 28 קנים'],
    summary: [
      'Each loaf has a flat base and two upright walls, like the letter U. Forked golden Senifim hold the two stacks. Between the loaves lie golden Kanim, each half of a hollow reed, so that air can pass.',
      'לכל חלה תחתית שטוחה ושני דפנות זקופים, כמין תיבה פרוצה. סניפי זהב מפוצלים בראשיהם תומכים בשתי המערכות. בין החלות מונחים קני זהב, כל אחד כחצי קנה חלול, כדי שתהא הרוח מנשבת ביניהן.',
    ],
    passages: [
      shemos('25:29–30', 'Lists the vessels of the table and commands that the bread always be before Hashem.', 'כלי השולחן ומצוות לחם הפנים לפני ה׳ תמיד.'),
      mMenachos('11:4–5', 'Gives a loaf ten tefachim long and five wide, with horns of seven fingers, and a dispute over the size of the fold.',
        'אורך החלה עשרה טפחים ורוחבה חמישה, קרנותיה שבע אצבעות, ונחלקו בשיעור הכפל.'),
      mMenachos('11:6', 'Counts four Senifim and twenty-eight Kanim, half for each stack.', 'ארבעה סניפים ועשרים ושמונה קנים, מחצית לכל סדר.'),
      temidin('5:2, 9', 'Arranges six loaves in each stack and describes how both ends are folded up.', 'שש חלות בכל מערכה, וכופלים את היוצא מכאן ומכאן.'),
    ],
    details: [
      point(['The shape of the loaf', 'צורת החלה'], [
        gMenachos('94b', 'Rabbi Chanina compares the loaf to an open box and Rabbi Yochanan to a rocking ship. The model follows the open box.',
          'לרבי חנינא כמין תיבה פרוצה ולרבי יוחנן כמין ספינה רוקדת. בדגם נבחרה תיבה פרוצה.'),
      ]),
      point(['Four Senifim with forked heads', 'ארבעה סניפים מפוצלים בראשיהם'], [
        gMenachos('94b', 'The Senifim stand on the table if the loaf is like a ship and on the floor if it is like a box.',
          'לדברי האומר ספינה רוקדת הסניפים מונחים על השולחן, ולדברי האומר תיבה פרוצה על גבי קרקע.'),
        gMenachos('97a', 'The Senifim rest on the ground beside the table and rise past it to hold the stacks.',
          'הסניפים מונחים על גבי קרקע בצד השולחן ועולים למעלה ממנו לתמוך בסדרים.'),
        habechirah('3:13', 'Two Senifim support each stack.', 'שני סניפים לכל סדר.'),
      ], ['On the floor beside the table in the model', 'בדגם הם עומדים על גבי קרקע בצד השולחן']),
      point(['Twenty-eight split Kanim', 'עשרים ושמונה קנים'], [
        gMenachos('97a', 'Four loaves need three Kanim each. The top loaf needs two, and the lowest lies on the table itself.',
          'ארבע חלות צריכות שלושה שלושה קנים. העליונה צריכה שניים, והתחתונה מונחת על טהרו של שולחן.'),
        habechirah('3:14–15', 'Counts fourteen Kanim for each stack in the same way.', 'ארבעה עשר קנים לכל מערכה באותו סדר.'),
      ], ['3 + 3 + 3 + 3 + 2 in each stack', 'בכל מערכה שלושה, שלושה, שלושה, שלושה ושניים']),
      point(['Placing the Kanim', 'סידור הקנים ונטילתם'], [
        temidin('5:11', 'The Kanim are taken out before Shabbos and put back on Sunday, because this work does not override Shabbos.',
          'סידור הקנים ונטילתם אינם דוחים את השבת. מוציאים אותם מערב שבת ומחזירים אותם באחד בשבת.'),
      ]),
      point(['The exchange on Shabbos', 'החלפת הלחם בשבת'], [
        mMenachos('11:7', 'Four Kohanim bring in and four take out, so that the table is never without bread.',
          'ארבעה נכנסים וארבעה מוציאים, אלו מושכים ואלו מניחים, וטפחו של זה כנגד טפחו של זה.'),
      ]),
    ],
    reconciliation: [
      'The Gemara ties the place of the Senifim to the shape of the loaf. The model follows the open box, so its Senifim stand on the floor beside the table.',
      'בגמרא מקום הסניפים תלוי בצורת הלחם. הדגם הולך אחר תיבה פרוצה, ולכן הסניפים עומדים בו על גבי קרקע בצד השולחן.',
    ],
    certainty: ['locked', 'The number of the parts is explicit. The shape of the loaf follows Rabbi Chanina in a dispute with Rabbi Yochanan.',
      'מניין החלקים מפורש. צורת החלה הולכת אחר רבי חנינא במחלוקתו עם רבי יוחנן.'],
    focusAmos: view([-96, 13.3, -4.6], [-99, 12.4, -7.5], 42),
  },

  // The earlier eras.
  {
    id: 'mishkan_roof_drapery', era: 'mishkan', category: 'materials',
    title: ['The four layers over the Mishkan', 'ארבע שכבות הכיסוי של המשכן'],
    dimension: ['10 woven curtains of 28 × 4 amos · 11 of goat hair, 30 × 4', '10 יריעות של 28 על 4 אמות · 11 יריעות עזים של 30 על 4'],
    summary: [
      'The woven curtains with their Cheruvim lie innermost. Goat hair covers them and hangs lower at the sides. Red-dyed ram skins and Tachash skins lie on top.',
      'יריעות המשכן ובהן כרובים הן השכבה הפנימית. מעליהן יריעות עזים, והן יורדות מהן בצדדים. עורות אילים מאדמים ועורות תחשים מונחים מלמעלה.',
    ],
    passages: [
      shemos('26:1–6', 'Ten curtains of linen, techeiles, argaman and scarlet are joined by fifty gold clasps.', 'עשר יריעות שש משזר ותכלת וארגמן ותולעת שני, וחמישים קרסי זהב.'),
      shemos('26:7–13', 'Eleven curtains of goat hair are joined by fifty copper clasps. The sixth is doubled over the front and half a curtain hangs at the back.',
        'עשתי עשרה יריעות עזים וחמישים קרסי נחושת. השישית נכפלת אל מול פני האוהל, וחצי יריעה תלויה מאחור.'),
      shemos('26:14', 'A cover of red-dyed ram skins and a cover of Tachash skins lie above.', 'מכסה עורות אילים מאדמים ומכסה עורות תחשים מלמעלה.'),
      sefer('Rashi on Shmos', 'רש״י על שמות')('26:13–14', 'The goat hair protects the finer cloth. The upper covers lie on the roof alone, thirty amos by ten.',
        'יריעות העזים חסות על היריעות היפות. המכסאות העליונים מכסים את הגג בלבד, שלושים על עשר.'),
      sefer('Bavli Shabbos', 'בבלי שבת')('28a', 'The Sages dispute whether the ram and Tachash skins were two covers or one.', 'נחלקו אם עורות האילים ועורות התחשים היו שני מכסאות או מכסה אחד.'),
    ],
    details: [
      point(['Yeri’os HaMishkan · woven curtains', 'יריעות המשכן'], [shemos('26:1–6', 'The weave shows Cheruvim, the work of a skilled weaver.', 'כרובים מעשה חושב.')],
        ['Ten of 28 × 4 amos', 'עשר יריעות של 28 על 4 אמות']),
      point(['Yeri’os Izim · goat hair', 'יריעות עזים'], [shemos('26:7–13', 'They form the tent over the Mishkan and hang an amah lower on each side.', 'הן לאוהל על המשכן, ועודפות אמה מזה ואמה מזה.')],
        ['Eleven of 30 × 4 amos', 'אחת עשרה יריעות של 30 על 4 אמות']),
      point(['Oros Eilim Me’adamim · red-dyed ram skins', 'עורות אילים מאדמים'], [shemos('26:14', 'This is the cover of the tent.', 'מכסה לאוהל.')]),
      point(['Oros Techashim · Tachash skins', 'עורות תחשים'], [shemos('26:14', 'This cover lies above the others.', 'מכסה עורות תחשים מלמעלה.')]),
    ],
    reconciliation: [
      'The model shows four separate layers and draws them back in steps at the west, so that each can be seen.',
      'בדגם ארבע שכבות נפרדות, ובמערב הן מוסטות במדרגות כדי שכל אחת תיראה.',
    ],
    certainty: ['explicit', 'The Torah gives the materials, the order and the size of the curtains. Showing the skins as two covers follows one side of a dispute.',
      'בתורה מפורשים החומרים, הסדר ומידות היריעות. הצגת העורות כשני מכסאות הולכת אחר אחת הדעות.'],
    focusAmos: view([-150, 18, 14], [-131.6, 6.5, 1], 55),
  },
  {
    id: 'rishon_yachin_boaz', era: 'bayis_rishon', category: 'architecture',
    title: ['Yachin and Boaz before Shlomo’s House', 'יכין ובועז לפני בית שלמה'],
    dimension: ['Shaft 18 amos · circumference 12 · capital 5', 'גובה העמוד 18 אמה · היקפו 12 · גובה הכותרת 5'],
    summary: [
      'Two hollow bronze columns stand before the Ulam. Nets, chains and rows of pomegranates cover the capitals, which open like lilies. Yachin is on the right and Boaz on the left.',
      'שני עמודי נחושת נבובים עומדים לפני האולם. שבכות, שרשרות וטורי רימונים מכסים את הכותרות, והן פתוחות כמעשה שושן. יכין מימין ובועז משמאל.',
    ],
    passages: [
      melachim('7:15–22', 'Gives the height, the circumference, the capitals, the nets and the names.', 'קומת העמודים והיקפם, הכותרות, השבכות והשמות.'),
      melachim('7:41–42', 'Counts four hundred pomegranates for the two nets.', 'ארבע מאות רימונים לשתי השבכות.'),
      divrei('3:15–17', 'Gives thirty-five amos of length for the pillars and names the right and the left.', 'אורך העמודים שלושים וחמש אמות, ושמותיהם לימין ולשמאל.'),
      sefer('Yirmiyahu', 'ירמיהו')('52:21–23', 'Says that the columns were hollow, with metal four fingers thick.', 'העמודים נבובים ועוביים ארבע אצבעות.'),
    ],
    reconciliation: [
      'Melachim gives eighteen amos for each column and Divrei HaYamim gives thirty-five for “two columns”. The model uses eighteen.',
      'במלכים שמונה עשרה אמה לכל עמוד, ובדברי הימים שלושים וחמש אמות לשני העמודים. בדגם גובה כל עמוד שמונה עשרה.',
    ],
    certainty: ['explicit', 'Melachim gives the measures and the ornament. The exact weave of the nets is the artist’s design.',
      'המידות והעיטורים מפורשים במלכים. צורת השבכות המדויקת היא מעשה האמן.'],
    focusAmos: view([-20, 16, 38], [-55, 14, 0], 55),
  },
  {
    id: 'ezra_foundation_tears_joy', era: 'bayis_sheni_ezra', category: 'architecture',
    title: ['Tears and joy at the founding of the House', 'בכי ושמחה בייסוד הבית'],
    dimension: ['60 amos high and 60 wide by the decree', 'לפי הצו 60 אמה לגובה ו־60 לרוחב'],
    summary: [
      'When the builders laid the foundation, the Kohanim blew trumpets and the Levi’im sang. Old men who remembered the first House wept aloud. Chaggai later promised that the glory of this House would be greater than that of the first.',
      'כשיסדו הבונים את ההיכל עמדו הכהנים בחצוצרות והלויים במצלתיים. הזקנים שראו את הבית הראשון בכו בקול גדול. לימים ניבא חגי שכבוד הבית הזה יהיה גדול מן הראשון.',
    ],
    passages: [
      ezra('3:10–13', 'The sound of joy could not be told apart from the sound of weeping.', 'אין העם מכירים קול תרועת השמחה לקול בכי העם.'),
      ezra('6:3–4', 'Koresh allows a House sixty amos high and sixty wide, with three courses of great stones and one of timber.',
        'צו כורש על בית שרומו שישים אמה ורוחבו שישים, שלושה נדבכי אבן ונדבך עץ.'),
      chaggai('2:3–9', 'The prophet asks who remembers the first House and foretells the glory of the last.', 'מי בכם הנשאר אשר ראה את הבית הזה בכבודו הראשון, והבטחת כבוד הבית האחרון.'),
      sefer('Bavli Bava Basra', 'בבלי בבא בתרא')('3a–3b', 'One opinion explains the greater glory as the building and the other as the years it stood.', 'נחלקו אם גדולת הבית האחרון היא בבניין או בשנים.'),
      gYoma('21b', 'Lists five things that the second House lacked, among them the Aron and the fire from Heaven.', 'חמישה דברים חסרו במקדש שני, ובהם הארון והאש.'),
    ],
    reconciliation: [
      'The model shows the House when it was complete. Cedar logs and dressed stones south of it recall the years of building.',
      'בדגם מוצג הבית בבניינו הגמור. גזעי ארז ואבנים מסותתות מדרום לו מזכירים את שנות הבנייה.',
    ],
    certainty: ['explicit', 'Ezra and Chaggai record these events. The look of the House beyond its height and breadth is a reconstruction.',
      'המאורעות מפורשים בעזרא ובחגי. מראה הבית, מלבד גובהו ורוחבו, משוחזר.'],
    focusAmos: view([22, 37, 34], [-53, 44, 0], 55),
  },

  // The gates and chambers of the Second House after Herod.
  {
    id: 'herodian_retaining_enclosure', era: 'bayis_sheni', category: 'architecture',
    title: ['Herod’s retaining walls and the 500 × 500 boundary', 'כתלי התמך של הורדוס וגבול חמש מאות על חמש מאות'],
    dimension: ['Retaining enclosure ~488 × 280 m · Sacred Har HaBayis 500 × 500 amos (240 × 240 m)', 'מתחם התמך כ־488 על 280 מ׳ · הר הבית המקודש 500 על 500 אמה (240 על 240 מ׳)'],
    summary: [
      'King Herod doubled the plateau by erecting massive limestone retaining walls deep into the Kidron and Tyropoeon valleys — today’s Western Wall (Kotel), Southern Wall, Double and Triple Huldah Gates, Robinson’s Arch and Wilson’s Arch. Inside this expanded enclosure, the inlaid stone and gold boundary clearly delineates the sacred 500 × 500 amah Har HaBayis of Mishnah Middos.',
      'הורדוס הכפיל את שטח הרחבה בבניית כתלי תמך אדירים היורדים אל גיא בן הנום ונחל קדרון — הם הכותל המערבי, הכותל הדרומי, שערי חולדה הכפול והמשולש, קשת רובינסון וקשת וילסון שבימינו. בתוך המתחם המורחב מסומן בבירור גבול חמש מאות על חמש מאות אמה של הר הבית המקודש לפי משנה מידות.',
    ],
    passages: [
      mMiddos('2:1', 'Har HaBayis measured five hundred amos by five hundred amos.', 'הר הבית היה חמש מאות אמה על חמש מאות אמה.'),
      habechirah('5:1', 'Records the five hundred by five hundred amah measure of Har HaBayis and its wall.', 'הר הבית היה חמש מאות אמה על חמש מאות אמה, וחומה הייתה סביב לו.'),
      antiquities('15.11.3', 'Describes Herod doubling the area around the sanctuary with immense retaining walls raised from the valleys below.', 'מתאר כיצד הכפיל הורדוס את השטח סביב המקדש בכתלי תמך עצומים שנבנו מן הגיאיות שלמטה.'),
      sefer('Josephus, War', 'יוסף בן מתתיהו, מלחמת היהודים')('5.5.1', 'Notes the deep valley foundations, huge dressed blocks and the porticoes crowning the enlarged plateau.', 'מציין את היסודות העמוקים בגיא, אבני הגזית העצומות והסטווים המכתירים את הרחבה המורחבת.'),
    ],
    details: [
      point(['The sacred 500 × 500 amah delineation', 'סימון ריבוע חמש מאות על חמש מאות'], [
        mMiddos('2:1', 'Governs the sacred precinct boundaries and the Temple courts within.', 'קובע את גבולות מתחם הקדושה והעזרות שבתוכו.'),
      ], ['240 × 240 m inlaid border and corner markers', 'גבול משובץ וציוני פינה של 240 על 240 מ׳']),
      point(['One-to-one alignment with today’s Mount', 'חפיפה מלאה למתחם של ימינו'], [
        antiquities('15.11.5', 'Four western gates (including Wilson’s Arch and Robinson’s Arch) and the southern Huldah approaches.', 'ארבעה שערים במערב, ובהם קשת וילסון וקשת רובינסון, וגישות חולדה בדרום.'),
      ], ['Aligned with the Kotel and Huldah Gates', 'חופף לכותל המערבי ולשערי חולדה']),
    ],
    reconciliation: [
      'The outer retaining trapezoid (~488 × 280 m) follows the surviving Herodian walls directly so today’s Kotel, Robinson’s Arch, Wilson’s Arch and Double/Triple Huldah Gates align 1-to-1 with Post-Herod Bayis Sheni, while the inlaid pavement border preserves the Mishnah’s sacred 500 × 500 amah square inside.',
      'מתחם התמך החיצוני עוקב אחר הכתלים ההורדוסיים הקיימים כדי שהכותל המערבי, קשת רובינסון, קשת וילסון ושערי חולדה יחפפו אחד לאחד לבית שני שלאחר הורדוס, בעוד הגבול המשובץ ברצפה שומר על ריבוע חמש מאות על חמש מאות אמה של המשנה.',
    ],
    certainty: ['locked', 'Both the 500 × 500 amah Mishnah measure and the surviving ~488 × 280 m Herodian retaining walls are well attested; the exact siting of the square within the trapezoid follows the Even HaShtiyah anchor.',
      'מידת חמש מאות על חמש מאות במשנה וכתלי התמך ההורדוסיים הקיימים מפורשים וידועים; מיקום הריבוע בתוך הטרפז נקבע לפי עיגון אבן השתייה.'],
    focusAmos: view([320, 220, 490], [-40, 0, 80], 50),
  },
  {
    id: 'sheni_chuldah_gates', era: 'bayis_sheni', category: 'architecture',
    title: ['Sha’arei Chuldah and the southern steps', 'שערי חולדה והמעלות הדרומיות'],
    dimension: ['Two gates · Double (west) & Triple (east) in the Southern Retaining Wall', 'שני שערים · כפול במערב ומשולש במזרח בכותל התמך הדרומי'],
    summary: [
      'Two gates open in Herod’s southern retaining wall, for going in and for going out. Broad steps with alternating wide and narrow treads rise to the Double and Triple portals, from which vaulted tunnels ascend beneath the Royal Stoa to emerge onto Har HaBayis.',
      'שני שערים פתוחים בכותל התמך הדרומי של הורדוס ומשמשים לכניסה וליציאה. מעלות רחבות וצרות לסירוגין עולות אל השער הכפול והשער המשולש, ומהם עולים מעברים מקומרים תחת הסטיו המלכותי אל רחבת הר הבית.',
    ],
    passages: [
      mMiddos('1:3', 'Counts the two gates of Chuldah on the south among the five gates of Har HaBayis.', 'שני שערי חולדה מן הדרום נמנים עם חמשת שערי הר הבית.'),
      mMiddos('2:2', 'People came in on the right, went round and left on the left. A mourner went round the other way and was comforted.',
        'נכנסים דרך ימין ומקיפים ויוצאים דרך שמאל. אבל מקיף לשמאל, והרואים מנחמים אותו.'),
      habechirah('5:2', 'Gives every gate of Har HaBayis a width of ten amos, a height of twenty and doors.', 'רוחב כל שער עשר אמות וגובהו עשרים, ויש לו דלתות.'),
    ],
    details: [
      point(['The western, double gate', 'השער המערבי הכפול'], [mMiddos('1:3', 'The Mishnah calls both gates by one name and does not count their arches.', 'המשנה קוראת לשני השערים בשם אחד ואינה מונה את פתחיהם.')],
        ['Two arches · 62 m southern steps', 'שני פתחים מקומרים · מדרגות ברוחב 62 מ׳']),
      point(['The eastern, triple gate', 'השער המזרחי המשולש'], [mMiddos('1:3', 'Both gates served for going in and for going out.', 'שני השערים משמשים כניסה ויציאה.')],
        ['Three arches · 24 m southern steps', 'שלושה פתחים מקומרים · מדרגות ברוחב 24 מ׳']),
    ],
    reconciliation: [
      'The Double and Triple portals, their exact spacing along the ~280 m Southern Retaining Wall, and the alternating wide/narrow steps match the surviving Herodian remains 1-to-1.',
      'השער הכפול והשער המשולש, מרחקיהם בכותל התמך הדרומי והמעלות הרחבות והצרות לסירוגין תואמים אחד לאחד לשרידים ההורדוסיים במקום.',
    ],
    certainty: ['explicit', 'The Mishnah gives two gates in the south and their use. The arches, spacing and broad steps follow the surviving Herodian wall.',
      'במשנה מפורשים שני השערים בדרום ושימושם. הקשתות, המיקום והמעלות הרחבות נעשו לפי הכותל ההורדוסי הקיים.'],
    focusAmos: view([-25, -18, 695], [-25, -52, 510], 50),
  },
  {
    id: 'sheni_kiponus_gate', era: 'bayis_sheni', category: 'architecture',
    title: ['Sha’ar Kiponus · Wilson’s Arch and Robinson’s Arch', 'שער קיפונוס · קשת וילסון וקשת רובינסון'],
    dimension: ['Western Wall (Kotel) · ~488 m retaining wall', 'הכותל המערבי · כותל תמך באורך כ־488 מ׳'],
    summary: [
      'Kiponus is the western gate named in the Mishnah, aligned here with Wilson’s Arch where the Great Causeway spans the Tyropoeon Valley from the Upper City. Near the southwest corner, Robinson’s Arch carries a monumental stepped ascent straight to the Royal Stoa.',
      'קיפונוס הוא השער במערב שהמשנה מזכירה, המוצב כאן בקשת וילסון שממנה נמתח הגשר הגדול מעל הגיא מן העיר העליונה. סמוך לפינה הדרום־מערבית נושאת קשת רובינסון גרם מדרגות מונומנטלי אל הסטיו המלכותי.',
    ],
    passages: [
      mMiddos('1:3', 'Names Kiponus in the west, used for going in and for going out.', 'קיפונוס מן המערב, משמש כניסה ויציאה.'),
      mMiddos('1:1', 'Levi’im kept watch at night at each of the five gates of Har HaBayis.', 'הלויים שומרים בלילה על חמשת שערי הר הבית.'),
      habechirah('5:2', 'Counts one gate in the west.', 'אחד מן המערב.'),
      antiquities('15.11.5', 'Describes four western gates, one of them leading to the palace by a passage over the valley.', 'מתאר ארבעה שערים במערב, ומאחד מהם מעבר אל הארמון מעל הגיא.'),
    ],
    reconciliation: [
      'Kiponus and its great western viaduct align directly with Wilson’s Arch at the north end of today’s Kotel plaza, and Robinson’s Arch aligns with the projecting springing stones near the southwest corner.',
      'שער קיפונוס והגשר המערבי חופפים לקשת וילסון בקצה הצפוני של רחבת הכותל כיום, וקשת רובינסון חופפת לאבני הבסיס הבולטות בפינה הדרום־מערבית.',
    ],
    certainty: ['reconstruction', 'The Mishnah names Kiponus; Wilson’s Arch and Robinson’s Arch survive in the Herodian Western Wall today.',
      'במשנה נזכר שער קיפונוס; קשת וילסון וקשת רובינסון שרידות וקיימות בכותל המערבי ההורדוסי כיום.'],
    focusAmos: view([-465, 22, 315], [-336, -6, 217], 50),
  },
  {
    id: 'sheni_tadi_gate', era: 'bayis_sheni', category: 'architecture',
    title: ['Sha’ar Tadi · two leaning stones', 'שער טדי ושתי אבניו המוטות'],
    summary: [
      'The northern gate has no lintel. Two great stones lean on each other above the opening. The Mishnah says that this gate was not used.',
      'לשער הצפוני אין משקוף. שתי אבנים גדולות מוטות זו על גב זו מעל הפתח. לפי המשנה לא היה השער משמש כלום.',
    ],
    passages: [
      mMiddos('1:3', 'Names Tadi in the north and says that it had no use.', 'טדי מן הצפון, לא היה משמש כלום.'),
      mMiddos('2:3', 'Every gate had a lintel except Tadi, where two stones leaned one upon the other.', 'לכל השערים היו שקופות חוץ משער טדי, שהיו שם שתי אבנים מוטות זו על גב זו.'),
      mMiddos('1:9', 'Rabbi Eliezer ben Yaakov says that a Kohen who became impure at night went out through Tadi.', 'לדברי רבי אליעזר בן יעקב, כהן שאירע בו קרי יוצא והולך לו בטדי.'),
    ],
    reconciliation: [
      'The first statement and that of Rabbi Eliezer ben Yaakov differ over its use. The model sets Tadi in the northern Herodian retaining wall with its two leaning stones.',
      'דברי המשנה ודברי רבי אליעזר בן יעקב נבדלים בשאלת שימושו של השער. בדגם מוצב שער טדי בכותל התמך הצפוני ושתי אבניו המוטות מעליו.',
    ],
    certainty: ['explicit', 'The Mishnah describes the two leaning stones. Their size and angle are reconstructed.', 'שתי האבנים המוטות מפורשות במשנה. גודלן ושיפוען משוחזרים.'],
    focusAmos: view([22, 16, -545], [0, 8, -485], 46),
  },
  {
    id: 'sheni_shushan_gate', era: 'bayis_sheni', category: 'architecture',
    title: ['Sha’ar Shushan and the low eastern wall', 'שער שושן והכותל המזרחי הנמוך'],
    summary: [
      'A relief of the city of Shushan marks the eastern gate. The eastern wall is lower than the others. From Har HaMishchah the Kohen who burned the Parah Adumah looked over it to the doorway of the Heichal.',
      'צורת שושן הבירה נראית על השער המזרחי. הכותל המזרחי נמוך משאר הכתלים. הכהן השורף את הפרה עמד בהר המשחה וראה מעליו את פתחו של היכל.',
    ],
    passages: [
      mMiddos('1:3', 'Shushan was pictured on the eastern gate. The Kohen Gadol, the Parah and its helpers went out through it to Har HaMishchah.',
        'שער המזרחי, עליו שושן הבירה צורה, שבו כהן גדול השורף את הפרה ופרה וכל מסעדיה יוצאים להר המשחה.'),
      mMiddos('2:4', 'All the walls were high except the eastern one, so that the Kohen could see the doorway of the Heichal when he sprinkled the blood.',
        'כל הכתלים היו גבוהים חוץ מכותל המזרחי, כדי שיהא הכהן רואה בפתחו של היכל בשעת הזיית הדם.'),
      sefer('Mishnah Parah', 'משנה פרה')('3:6', 'A ramp of arches upon arches led from Har HaBayis to Har HaMishchah, to keep away the impurity of a hidden grave.',
        'כבש מהר הבית להר המשחה, כיפין על גבי כיפין, מפני קבר התהום.'),
      gMenachos('98a', 'One opinion says that the picture reminded people where they had come from. The other says that it kept the fear of the king upon them.',
        'חד אמר כדי שידעו מהיכן באו, וחד אמר כדי שתהא אימת מלכות עליהם.'),
      gYoma('16a', 'Uses the line of sight to learn the heights of the floor, the gates and the steps.', 'מקו הראייה לומדת הגמרא על גובה הרצפה, השערים והמעלות.'),
    ],
    reconciliation: [
      'The lower wall is from Middos 2:4. Its height in the model, 6.4 amos, sits along Herod’s eastern retaining wall on the Heichal axis.',
      'הכותל הנמוך מפורש במידות ב, ד. גובהו בדגם, 6.4 אמות, עומד בכותל התמך המזרחי של הורדוס מול ציר ההיכל.',
    ],
    certainty: ['explicit', 'The Mishnah states the picture, the low wall and the reason for it. The height and the drawing are reconstructed.',
      'במשנה מפורשים הצורה, הכותל הנמוך וטעמו. הגובה והציור משוחזרים.'],
    focusAmos: view([320, 18, 28], [270, 9, 0], 48),
  },
  {
    id: 'sheni_nikanor_doors', era: 'bayis_sheni', category: 'architecture',
    title: ['The doors of Nikanor and the two Pishpeshin', 'דלתות ניקנור ושני הפשפשין'],
    dimension: ['Gate 10 × 20 amos · two small doors beside it', 'השער 10 על 20 אמה · שני פשפשין בצדיו'],
    summary: [
      'The bronze doors kept their metal when the other gates were plated with gold, because a miracle was done with them. A small door opens in the wall on each side of the gate.',
      'דלתות הנחושת לא הוחלפו כששאר השערים צופו זהב, מפני שנעשו בהן נסים. בכותל שמשני צדי השער פתוח פשפש קטן מכאן ומכאן.',
    ],
    passages: [
      gYoma('38a', 'In a storm one door was thrown into the sea, and Nikanor held the other. The sea grew calm, and the lost door came up at the harbour of Akko.',
        'בשעת סערה הטילו דלת אחת לים וניקנור כרך את עצמו בחברתה. הים נח מזעפו, והדלת שבה ועלתה בנמלה של עכו.'),
      mYoma('3:10', 'Nikanor is remembered with praise for the miracles done with his doors.', 'ניקנור נעשו נסים לדלתותיו והיו מזכירים אותו לשבח.'),
      mMiddos('2:3', 'Gives two reasons for leaving these doors unplated, the miracle and the shine of their bronze.', 'מפני שנעשה בהן נס, ויש אומרים מפני שנחושתן מצהיב.'),
      mMiddos('2:6', 'Counts two small doors, one on its right and one on its left.', 'שני פשפשין היו לו, אחד מימינו ואחד משמאלו.'),
      habechirah('5:5', 'Says that the gate was plated with bronze that looked like gold, and calls it the Upper Gate.', 'השער מצופה נחושת דומה לזהב, והוא הנקרא שער העליון.'),
    ],
    details: [
      point(['The metal of the doors', 'מתכת הדלתות'], [
        gYoma('38a', 'Rabbi Eliezer ben Yaakov names a special bronze that shone like gold. “Corinthian” is a common reading of that name.',
          'לדברי רבי אליעזר בן יעקב הייתה נחושת קלוניתא ומאירה כשל זהב. יש המזהים אותה עם הנחושת הקורינתית.'),
      ]),
      point(['The sanctity of the gateway', 'קדושת חלל השער'], [
        sefer('Bavli Pesachim', 'בבלי פסחים')('85b', 'The gateway itself was not sanctified, because those healed of Tzara’as stood there and put in their thumbs.',
          'חלל השער לא נתקדש, מפני שמצורעים עומדים שם ומכניסים בהונות ידם.'),
      ]),
    ],
    reconciliation: [
      'The small doors are eight amos high and three wide in the model. The Mishnah gives no size.',
      'בדגם גובה הפשפשין שמונה אמות ורוחבם שלוש. במשנה לא נמסרה מידתם.',
    ],
    certainty: ['explicit', 'The Mishnah and the Gemara describe the doors, the miracle and the two small doors. The reliefs on them are artistic.',
      'הדלתות, הנס ושני הפשפשין מפורשים במשנה ובגמרא. התבליטים הם מעשה האמן.'],
    focusAmos: view([55, 19, 9], [28, 19, 0], 56),
  },
  {
    id: 'sheni_nikanor_chambers', era: 'bayis_sheni', category: 'architecture',
    title: ['The chambers of Pinchas and of the Chavitin', 'לשכת פנחס המלביש ולשכת עושי חביתין'],
    summary: [
      'Two chambers stand beside the gate of Nikanor. In one, Pinchas kept the garments of the Kohanim. In the other they made the Chavitin, the daily meal offering of the Kohen Gadol.',
      'שתי לשכות עומדות ליד שער ניקנור. באחת שמר פנחס המלביש את בגדי הכהונה. בשנייה עשו את החביתין, מנחת הכהן הגדול בכל יום.',
    ],
    passages: [
      mMiddos('1:4', 'Places one chamber on the right of the gate and one on its left, and names both.', 'שתי לשכות היו לו, אחת מימינו ואחת משמאלו, לשכת פנחס המלביש ולשכת עושי חביתין.'),
      mShekalim('5:1', 'Lists Pinchas among the officers, in charge of the clothing.', 'פנחס על המלבוש, אחד מן הממונים שבמקדש.'),
      mTamid('1:3', 'Before dawn the Kohanim met at this chamber and set the bakers of the Chavitin to work.', 'לפני אור הבוקר הגיעו הכהנים למקום בית עושי חביתין והעמידו אותם לעשות חביתין.'),
      sefer('Vayikra', 'ויקרא')('6:13–15', 'Commands the offering, half in the morning and half in the evening, made on a pan with oil.', 'מחציתה בבוקר ומחציתה בערב, על מחבת בשמן תיעשה.'),
      habechirah('5:17', 'Places Pinchas on the right of the eastern gate and the makers of the Chavitin on its left.', 'לשכת פנחס מימין שער המזרח ולשכת עושי חביתין משמאלו.'),
    ],
    reconciliation: [
      'The model reads right and left from the side of one who enters facing west. Pinchas is therefore on the north and the Chavitin are on the south.',
      'בדגם הימין והשמאל הם של הנכנס ופניו למערב. לכן לשכת פנחס בצפון ולשכת עושי חביתין בדרום.',
    ],
    certainty: ['locked', 'The Mishnah names both chambers. Which side is called right is a choice of the model.', 'שתי הלשכות מפורשות במשנה. קביעת צד ימין היא הכרעה בדגם.'],
    focusAmos: view([6, 24, 0], [21, 17, -13], 58),
  },
  {
    id: 'sheni_levite_vaults', era: 'bayis_sheni', category: 'architecture',
    title: ['The stores of the Levi’im below Ezras Yisrael', 'לשכות כלי השיר שתחת עזרת ישראל'],
    summary: [
      'Chambers lie under Ezras Yisrael and open into Ezras Nashim. The Levi’im kept their harps, lyres and cymbals there, close to the fifteen steps.',
      'לשכות היו תחת עזרת ישראל ופתוחות לעזרת הנשים. שם נתנו הלויים כינורות, נבלים ומצלתיים, סמוך לחמש עשרה המעלות.',
    ],
    passages: [
      mMiddos('2:6', 'Describes the chambers, their openings and the instruments kept in them.', 'לשכות תחת עזרת ישראל ופתוחות לעזרת הנשים, ששם הלויים נותנים כינורות ונבלים ומצלתיים וכל כלי שיר.'),
      sefer('Mishnah Sukkah', 'משנה סוכה')('5:4', 'At Simchas Beis HaSho’evah the Levi’im played on the fifteen steps with instruments beyond number.',
        'בשמחת בית השואבה עמדו הלויים בכלי שיר בלא מספר על חמש עשרה המעלות.'),
      sefer('Mishnah Arachin', 'משנה ערכין')('2:3, 5', 'Gives the least and the greatest number of instruments for the daily song.', 'המניין הפחות והמניין הגדול של כלי השיר.'),
    ],
    reconciliation: [
      'The floor of Ezras Yisrael is seven and a half amos above Ezras Nashim. Both vaults are walkable beneath Ezras Yisrael, paved in marble with harps, lyres, cymbals and wall sconces, entered through two arched doorways on each side of the steps. The Mishnah gives no doorway count.',
      'רצפת עזרת ישראל גבוהה מעזרת נשים שבע אמות ומחצה. שתי הלשכות פתוחות להליכה תחת עזרת ישראל, מרוצפות בשיש ובהן כינורות, נבלים, מצלתיים ונרות כותל, בכניסה דרך שני פתחים מקושתים מכל צד של המעלות. במשנה לא נמסר מניין הפתחים.',
    ],
    certainty: ['explicit', 'The Mishnah states where the chambers were and what they held. The number of the doorways is a reconstruction.',
      'מקום הלשכות ושימושן מפורשים במשנה. מניין הפתחים משוחזר.'],
    focusAmos: view([47, 12, 21], [28, 9, 20.5], 50),
  },
  {
    id: 'sheni_beis_hamoked', era: 'bayis_sheni', category: 'architecture',
    title: ['Beis HaMoked · the domed hall of the fire', 'בית המוקד'],
    dimension: ['24 amos wide in the model', 'בדגם רוחבו 24 אמה'],
    summary: [
      'A large domed hall stands at the northern wall, partly within the Azarah and partly outside it. A fire kept the Kohanim of the night watch warm. The elders slept on stone ledges with the keys of the Azarah in their hands.',
      'בית גדול בנוי כיפה עומד בכותל הצפוני, מקצתו בתוך העזרה ומקצתו מחוצה לה. אש המדורה חיממה את הכהנים השומרים בלילה. זקני בית אב ישנו על רובדי אבן ומפתחות העזרה בידם.',
    ],
    passages: [
      mMiddos('1:5', 'Names Beis HaMoked as the third of the northern gates.', 'בית המוקד הוא השלישי בשערי הצפון.'),
      mMiddos('1:7', 'Describes one gate to the Chel and one to the Azarah, with a small door in the second.', 'שני שערים, אחד פתוח לחיל ואחד לעזרה, ולזה שלעזרה פשפש קטן.'),
      mMiddos('1:8–9', 'Describes the dome, the stone ledges and the marble tablet under which the keys hung.', 'הכיפה, רובדי האבן וטבלת השיש שתחתיה תלויים המפתחות.'),
      mTamid('1:1–3', 'Follows the night watch until the Kohanim enter the Azarah with two torches.', 'משמר הלילה עד כניסת הכהנים לעזרה ושתי אבוקות בידם.'),
      habechirah('5:9–10', 'Places the hall on the north, between the Azarah and the Chel, and lists its four chambers.', 'מקומו בצפון בין העזרה לחיל, וארבע לשכותיו.'),
    ],
    details: [
      point(['Southwest · the lambs', 'מערבית דרומית · טלאי קרבן'], [mMiddos('1:6', 'Lambs for the offerings were kept here.', 'לשכת טלאי קרבן.')]),
      point(['Southeast · the showbread', 'דרומית מזרחית · לחם הפנים'], [mMiddos('1:6', 'The Lechem HaPanim was made here.', 'לשכת עושי לחם הפנים.')]),
      point(['Northeast · the hidden altar stones', 'מזרחית צפונית · אבני המזבח'], [mMiddos('1:6', 'The Chashmona’im hid the stones that the Greek kings had defiled.', 'שם גנזו בני חשמונאי את אבני המזבח ששקצום מלכי יוון.')]),
      point(['Northwest · the way to the bath', 'צפונית מערבית · הירידה לטבילה'], [mMiddos('1:6', 'Steps led down from here to Beis HaTevilah.', 'בה יורדים לבית הטבילה.')]),
    ],
    reconciliation: [
      'A row of stones marked where the holy part ended. The size of the hall, the drum and the windows of the dome are reconstructed.',
      'ראשי פספסין הבדילו בין קודש לחול. מידות הבית, התוף וחלונות הכיפה משוחזרים.',
    ],
    certainty: ['explicit', 'The Mishnah describes the dome, the ledges, both gates and the four chambers. It gives no measures.',
      'במשנה מפורשים הכיפה, הרובדים, שני השערים וארבע הלשכות. מידות הבית לא נמסרו.'],
    focusAmos: view([-34, 76, -126], [-80, 47, -68], 52),
  },
  {
    id: 'sheni_beis_hatevilah', era: 'bayis_sheni', category: 'architecture',
    title: ['The places of immersion', 'בתי הטבילה שבמקדש'],
    summary: [
      'On Yom Kippur the Kohen Gadol immersed five times. The first was above Sha’ar HaMayim, next to his chamber. The other four were on the roof of Beis HaParvah. The Kohanim of the watch had a bath below the Birah.',
      'ביום הכיפורים טבל הכהן הגדול חמש טבילות. הראשונה על גבי שער המים, בצד לשכתו. ארבע האחרות היו על גג בית הפרווה. לכהני המשמר היה בית טבילה שהגיעו אליו במסיבה תחת הבירה.',
    ],
    passages: [
      mYoma('3:3–4', 'Of the five immersions, the last four took place in Kodesh at Beis HaParvah. A linen sheet screened him from the people.', 'מתוך חמש הטבילות היו ארבע האחרונות בקודש בבית הפרווה. פרסו סדין של בוץ בינו לבין העם.'),
      gYoma('31a', 'Places the first immersion in the unsanctified area above Sha’ar HaMayim.', 'הראשונה הייתה בחול על גבי שער המים ובצד לשכתו.'),
      mMiddos('5:3', 'Places the bath of the Kohen Gadol on the roof of Lishkas HaParvah.', 'על גג לשכת הפרווה היה בית הטבילה לכהן גדול ביום הכיפורים.'),
      mMiddos('1:9', 'A Kohen who became impure at night went through a lit passage below the Birah to Beis HaTevilah.', 'כהן שאירע בו קרי הולך במסיבה תחת הבירה, והנרות דולקים מכאן ומכאן, עד בית הטבילה.'),
      mTamid('1:1', 'Adds that a fire burned there, where he warmed himself after immersing.', 'מדורה הייתה שם, ונתחמם כנגדה לאחר שטבל.'),
    ],
    details: [
      point(['Above Sha’ar HaMayim', 'על גבי שער המים'], [gYoma('31a', 'Abaye infers that the spring of Eitam rises twenty-three amos above the floor of the Azarah.', 'אביי לומד מכאן שעין עיטם גבוה מקרקע העזרה עשרים ושלוש אמות.')]),
      point(['On the roof of HaParvah', 'על גג בית הפרווה'], [mYoma('3:6', 'Here he changed from the gold garments to the white ones.', 'כאן החליף הכהן הגדול את בגדי הזהב בבגדי לבן.')]),
      point(['Below the Birah', 'תחת הבירה'], [mMiddos('1:6', 'The way down began in the northwest chamber of Beis HaMoked.', 'הירידה מן הלשכה הצפונית מערבית שבבית המוקד.')]),
    ],
    reconciliation: [
      'The model raises the roof of HaParvah above the Azarah. The general rule for such roofs (Beis HaBechirah 6:7) does not establish the status of the immersion site described in Yoma. The winding Mesibah passage beneath Beis HaMoked and the vaulted Beis HaTevilah below the Birah are now modelled and walkable (see Beis HaMoked · underground passage and mikveh).',
      'בדגם גג הפרווה גבוה מקרקע העזרה. מהדין הכללי של גגות אלו (בית הבחירה ו, ז) אין ללמוד על קדושת מקום הטבילה המתואר ביומא. המסיבה היורדת מבית המוקד ובית הטבילה המקומר שתחת הבירה בנויים וניתנים להליכה בדגם.',
    ],
    certainty: ['explicit', 'The Mishnah and the Gemara place all three baths. The small domed building over the gate is a reconstruction.',
      'מקום שלוש הטבילות מפורש במשנה ובגמרא. הבניין הקטן שעל השער משוחזר.'],
    focusAmos: view([-40, 63, 41], [-20, 50, 69], 46),
  },
  {
    id: 'ir_david', era: 'bayis_rishon', category: 'archaeology',
    title: ['City of David & Ha’Ophel · Archaeological Context', 'עיר דוד והעופל · רקע ארכיאולוגי'],
    dimension: ['Stepped Stone Structure · Ophel wall and gate · Gihon Spring', 'המבנה המדורג · חומת העופל והשער · מעיין הגיחון'],
    summary: [
      'South of Har HaBayis, Eilat Mazar dated the Ophel wall and gate to Shlomo’s time. Scholars debate that dating, the phases of the Stepped Stone Structure and its identification with the Millo. Ronny Reich and Eli Shukron excavated the fortifications around the Gihon Spring.',
      'מדרום להר הבית תיארכה אילת מזר את חומת העופל ושערה לימי שלמה. החוקרים חלוקים על תיארוך זה, על שלבי הבנייה של המבנה המדורג ועל זיהויו עם המלוא. רוני רייך ואלי שוקרון חפרו את הביצורים סביב מעיין הגיחון.',
    ],
    passages: [
      sefer('Shmuel II', 'שמואל ב׳')('5:7–9', 'David captured the stronghold of Tzion (the City of David) and built round about from the Millo inward.', 'וילכד דוד את מצודת ציון היא עיר דוד, ויבן דוד סביב מן המלוא וביתה.'),
      melachim('1:33–38', 'Shlomo is escorted down to the Gihon Spring in the Kidron Valley and anointed king.', 'הורדת שלמה אל הגיחון בנחל קדרון ומשיחתו למלך.'),
      melachim('3:1, 9:15', 'Shlomo builds the royal quarter (Ha’Ophel), the Millo, and the wall linking the City of David with Har HaBayis.', 'בניין המלוא, בית שלמה וחומת ירושלים המחברת את עיר דוד אל הר הבית.'),
      divrei('27:3', 'Yosam builds extensively upon the wall of Ha’Ophel.', 'יותם בנה לרוב בחומת העופל.'),
      sefer('Nechemyah', 'נחמיה')('3:15–27', 'Traces the rebuilt Second Temple eastern ridge wall from the Shiloach Pool past the steps of the City of David and the Water Gate along the Ophel.', 'תיאור תיקון החומה מן השילוח ומעלות עיר דוד ועד שער המים והעופל.'),
    ],
    details: [
      point(['Excavations on the eastern ridge', 'חפירות בשלוחה המזרחית'], [
        sefer('Yigal Shiloh, City of David', 'יגאל שילה, עיר דוד')('1978–1985', 'The Stepped Stone Structure supports the slope above the Gihon.', 'המבנה המדורג תומך במדרון מעל הגיחון.'),
        sefer('Eilat Mazar, Ophel', 'אילת מזר, העופל')('2010', 'The fortifications include a four-chambered gatehouse.', 'הביצורים כוללים בית שער בן ארבעה תאים.'),
      ]),
    ],
    reconciliation: [
      'The Solomonic view centres on the eastern ridge. The later First Temple view adds the Western Hill. The inner walled reservoir and the excavated lower Siloam Dam illustrate Jerusalem’s dual First Temple waterworks alongside the Ophel royal quarter and Area G terraces.',
      'המראה מימי שלמה מתמקד בשלוחה המזרחית. במראה משלהי בית ראשון מתווספת הגבעה המערבית. המאגר הפנימי התחום בחומה וסכר השילוח התחתון שנחשף ממחישים יחד את מפעלי המים הכפולים של ירושלים בימי בית ראשון, לצד הרובע המלכותי בעופל וטרסות שטח ג׳.',
    ],
    certainty: ['reconstruction', 'The buildings reconstruct several phases of occupation.', 'המבנים משחזרים כמה שלבים בתולדות היישוב.'],
    focusAmos: view([120, 40, 1020], [-250, -135, 1260], 50),
  },
  {
    id: 'shiloach_pilgrimage', era: 'bayis_sheni', category: 'archaeology',
    title: ['Shiloach Pool, Stepped Pilgrimage Road & Ophel Mikva’os · Archaeological Context', 'בריכת השילוח, דרך עולי הרגל ומקוואות העופל · רקע ארכיאולוגי'],
    dimension: ['Open-air 3×5-step pool · true 1-to-1 ~600 m stepped road · Lower Plaza & Podium', 'בריכה מדורגת פתוחה · דרך עולי הרגל באורך מלא (~600 מ׳) · רחבה תחתונה ובימה'],
    summary: [
      'Mishnah Sukkah describes drawing water from Shiloach for Nisuch HaMayim. The model lays out the true 1-to-1 ~600 m Stepped Pilgrimage Road descending from Robinson’s Arch past the Conical Measuring Table, Stepped Podium, and Lower Plaza to the open-air 3×5-step Shiloach Pool, alongside public immersion pools on the Ophel. Multi-year excavations launched in 2023–2025 are progressively exposing the full monumental multi-sided stepped flights of the ~5-dunam Herodian reservoir.',
      'משנה סוכה מתארת את שאיבת מי השילוח לניסוך המים. הדגם מציג ביחס אמת של אחד לאחד את דרך עולי הרגל המדורגת באורך כ־600 מטר, היורדת מקשת רובינסון על פני שולחן המידות החרוטי, הבימה המדורגת והרחבה התחתונה אל בריכת השילוח הפתוחה בת שלושה גרמי חמש מדרגות, לצד מקוואות הטהרה בעופל. חפירות נרחבות בשנים 2023–2025 חושפות בהדרגה את מלוא מדרגות האבן הרב־כיווניות של המאגר ההורדוסי ששטחו כחמישה דונם.',
    ],
    passages: [
      sefer('Mishnah Sukkah', 'משנה סוכה')('4:9', 'A golden flask was filled at Shiloach and brought through the Water Gate.', 'מילאו צלוחית זהב מן השילוח והביאוה דרך שער המים.'),
      mShekalim('8:2', 'Discusses vessels found on the descent to a mikveh and on the ascent.', 'דין כלים שנמצאו בדרך הירידה למקווה ובדרך העלייה ממנו.'),
      sefer('Yeshayahu', 'ישעיהו')('8:6', 'Recalls the gently flowing waters of the Shiloach.', 'מי השילוח ההולכים לאט.'),
    ],
    details: [
      point(['Excavation evidence', 'ממצאי החפירות'], [
        sefer('Ronny Reich and Eli Shukron', 'רוני רייך ואלי שוקרון')('2004', 'Excavations exposed steps descending to the pool and sections of the street.', 'בחפירות נחשפו מדרגות היורדות לבריכה וקטעים מן הרחוב.'),
        sefer('IAA, Joe Uziel and Nahshon Szanton', 'רשות העתיקות, ג׳ו עוזיאל ונחשון זנטון')('25046, 26183', 'Later excavations documented the paved street, Stepped Podium, Conical Measuring Table, and Lower Plaza.', 'בחפירות מאוחרות תועדו הרחוב המרוצף, הבימה המדורגת, שולחן המידות החרוטי והרחבה התחתונה.'),
      ]),
    ],
    reconciliation: [
      'The Stepped Pilgrimage Road, Lower Plaza, Stepped Podium, Conical Measuring Table, and open-air 3×5-step Shiloach Pool are modeled at true 1-to-1 scale (~600 m south from Robinson’s Arch).',
      'דרך עולי הרגל המדורגת, הרחבה התחתונה, הבימה המדורגת, שולחן המידות החרוטי ובריכת השילוח הפתוחה בת שלושה גרמי חמש מדרגות מוצגים ביחס אמת מלא (~600 מטר מדרום לקשת רובינסון).',
    ],
    certainty: ['reconstruction', archaeologicalContext.en, archaeologicalContext.he],
    focusAmos: view([-340, -120, 1620], [-177, -184, 1753], 50),
  },
  {
    id: 'sheni_beis_hatekiah', era: 'bayis_sheni', category: 'architecture',
    title: ['Place of Trumpeting · Southwest Corner', 'בית התקיעה · הפינה הדרום־מערבית'],
    dimension: ['Southwest Herodian pinnacle above Robinson’s Arch', 'מרומי הפינה הדרום־מערבית מעל קשת רובינסון'],
    summary: [
      'On the southwest corner pinnacle above Robinson’s Arch and the busy Tyropoeon market street stood the sheltered stone parapet niche where a Kohen sounded three blasts of the trumpet to mark the entry of Shabbos across Jerusalem. The carved ashlar “L’Beis HaTekiah” was excavated directly below this corner.',
      'במרומי הפינה הדרום־מערבית של מתחם הורדוס, מעל קשת רובינסון ושוק הגיא, עמדה נישת האבן של בית התקיעה שממנה הכריזו הכהנים בחצוצרות על כניסת השבת בכל ירושלים. אבן הכתובת לבית התקיעה נתגלתה למרגלות פינה זו ממש.',
    ],
    passages: [
      sefer('Bavli Shabbos', 'בבלי שבת')('35b', 'Six trumpet blasts were blown to call people in from the fields, close the shops, and announce the lighting of the Shabbos lamp.', 'שש תקיעות ערב שבת להפסקת המלאכה, סגירת החנויות והדלקת הנר.'),
      gSukkah('53b', 'Describes trumpet signals heard from the heights of the Temple enclosure.', 'תקיעות החצוצרות מן המקדש המבשרות לכל העיר.'),
      sefer('Josephus, War', 'יוסף בן מתתיהו, מלחמת היהודים')('4.9.12', 'Mentions the rooftop station on the Temple corner where the priest sounded the trumpet for every Seventh Day.', 'מתאר את המקום במרומי הזווית שממנו הכריז הכהן בחצוצרה על כניסת השבת ויציאתה.'),
    ],
    reconciliation: [
      'Sited at the exact southwest parapet corner directly above the surviving springers of Robinson’s Arch and the vaulted Tyropoeon street shops below.',
      'מוצב בראש הפינה הדרום־מערבית של כתלי הורדוס, בדיוק מעל שרידי קשת רובינסון והחנויות המקומרות שברחוב הגיא.',
    ],
    certainty: ['reconstruction', 'Shabbos trumpet signals and the corner station are attested in Chazal and Josephus and corroborated by B. Mazar’s southwest-corner inscription find; the shelter geometry is reconstructed.',
      'תקיעות ערב שבת והתחנה בפינת המקדש מתועדות בחז״ל ובכתובת לבית התקיעה שנמצאה בחפירות מזר; צורת הגומחה משוחזרת.'],
    focusAmos: view([-410, 44, 605], [-328, 15, 512], 44),
  },
] as const satisfies readonly TwoEntry[]).map(inBoth)

/** More details for entries of SOURCE_ENTRIES. The drawer shows them after the details that the entry has of its own. */
export const SOURCE_ADDENDA: Readonly<Record<string, readonly TwoDetail[]>> = {
  golden_vine: [
    point(['Three hundred Kohanim', 'שלוש מאות כהנים'], [
      mMiddos('3:8', 'Rabbi Elazar son of Rabbi Tzadok tells that three hundred Kohanim were once appointed for the vine.', 'רבי אלעזר ברבי צדוק מספר שנמנו עליה שלוש מאות כהנים.'),
      sefer('Bavli Chullin', 'בבלי חולין')('90b', 'Shmuel counts this among three sayings in which the Sages spoke in exaggeration.', 'שמואל מונה זאת בין שלושה מקומות שבהם דיברו חכמים לשון הוואי.'),
    ]),
  ],
  shiloh_stone_walls_curtains: [
    point(['Called a house and a Mishkan', 'נקראת בית ונקראת משכן'], [
      sefer('Shmuel I', 'שמואל א׳')('1:24', 'Calls the place “the House of Hashem at Shiloh”, for its walls of stone.', 'ותביאהו בית ה׳ שילו, על שם כותלי האבן.'),
      sefer('Tehillim', 'תהילים')('78:60', 'Calls it “the Mishkan of Shiloh”, for its curtains.', 'ויטוש משכן שילו, על שם היריעות.'),
      gZevachim('118a', 'Joins the two verses. There was no ceiling, but stones below and curtains above.', 'הגמרא מיישבת את שני הכתובים. לא הייתה שם תקרה, אלא אבנים מלמטה ויריעות מלמעלה.'),
    ]),
    point(['From Gilgal to Shiloh', 'מן הגלגל לשילה'], [
      habechirah('1:2', 'The Mishkan stood at Gilgal for fourteen years and at Shiloh for three hundred and sixty-nine.', 'המשכן עמד בגלגל ארבע עשרה שנה ובשילה שלוש מאות שישים ותשע.'),
    ], ['369 years', '369 שנה']),
  ],
  rishon_yam_shel_shlomo: [
    point(['Twelve oxen in four groups', 'שנים עשר בקר בארבע קבוצות'], [
      melachim('7:25', 'Three face north, three west, three south and three east, with their hindquarters inward.', 'שלושה פונים צפונה, שלושה ימה, שלושה נגבה ושלושה מזרחה, וכל אחוריהם ביתה.'),
    ]),
    point(['Two thousand bas or three thousand', 'אלפיים בת או שלושת אלפים'], [
      melachim('7:26', 'Gives two thousand bas.', 'אלפיים בת יכיל.'),
      divrei('4:5', 'Gives three thousand bas.', 'מחזיק בתים שלושת אלפים יכיל.'),
      sefer('Bavli Eruvin', 'בבלי עירובין')('14b', 'Explains the larger number as a dry measure that is heaped above the rim.', 'המניין הגדול הוא במידת היבש, הנמדדת בגודש.'),
    ]),
    point(['Square below and round above', 'מרובע מלמטה ועגול מלמעלה'], [
      sefer('Bavli Eruvin', 'בבלי עירובין')('14b', 'Rami bar Yechezkel taught that the lower three amos were square and the upper two round — matching the form built in the model.',
        'רמי בר יחזקאל שונה ששלוש אמות תחתונות היו מרובעות ושתיים עליונות עגולות — וכך מעוצב הים בדגם.'),
    ]),
  ],
  rishon_ten_mechonot: [
    point(['Lions, oxen and Cheruvim', 'אריות, בקר וכרובים'], [
      melachim('7:28–29, 36', 'Describes the panels between the frames and the palms on the plates above.', 'המסגרות שבין השלבים, והתמורות שעל הלוחות.'),
    ]),
    point(['Chariot wheels', 'אופני מרכבה'], [
      melachim('7:32–33', 'Each wheel is an amah and a half high and made like the wheel of a chariot.', 'קומת האופן אמה וחצי, ומעשהו כמעשה אופן המרכבה.'),
    ], ['1½ amos high', 'גובה כל אופן אמה וחצי']),
    point(['Ten lavers for rinsing', 'עשרה כיורות להדחה'], [
      divrei('4:6', 'The parts of the Olah were rinsed in the lavers, and the Kohanim washed in the Sea.', 'את מעשה העולה ידיחו בהם, והים לרחצה לכהנים.'),
    ], ['40 bas each', '40 בת לכל כיור']),
  ],
  ezra_sixty_sanctuary: [
    point(['Completion and dedication', 'השלמת הבית וחנוכתו'], [
      ezra('6:15–18', 'The House was finished on the third of Adar in the sixth year of Daryavesh, and all Yisrael dedicated it with joy.', 'הבית נשלם בשלושה באדר בשנת שש לדריוש, וישראל עשו את חנוכתו בשמחה.'),
    ]),
    point(['Built on the plan of Shlomo', 'בניין כבניין שלמה'], [
      habechirah('1:4', 'Those who built in the days of Ezra followed the House of Shlomo, with some of what is explained in Yechezkel.', 'בימי עזרא בנוהו כבניין שלמה ומעין הדברים המפורשים ביחזקאל.'),
    ]),
  ],
  avodah_guards: [
    point(['The three posts of the Kohanim', 'שלושה מקומות שמירה לכהנים'], [
      mMiddos('1:1', 'The Kohanim kept watch in Beis Avtinas, in Beis HaNitzotz and in Beis HaMoked.', 'הכהנים שומרים בבית אבטינס, בבית הניצוץ ובבית המוקד.'),
      mMiddos('1:2', 'The man of Har HaBayis went round with torches and struck a guard whom he found asleep.', 'איש הר הבית מחזר על המשמרות ואבוקות לפניו, וחובט במקלו את מי שנמצא ישן.'),
    ]),
  ],
}

/** Every source of the drawer: the entries with their Hebrew in i18n.ts, and those that carry it themselves. */
export const SOURCE_LIBRARY: readonly SourceEntry[] = [...SOURCE_ENTRIES, ...BILINGUAL_ENTRIES, ...HAR_HABAYIS_SOURCE_ENTRIES, ...ARCHAEOLOGY_EXPANSION_ENTRIES]

export const SOURCE_MAP: Readonly<Record<string, SourceEntry>> =
  Object.fromEntries(SOURCE_LIBRARY.map(entry => [entry.id, entry]))
if (Object.keys(SOURCE_MAP).length !== SOURCE_LIBRARY.length) throw new Error('Two sources share an id')
for (const id of Object.keys(SOURCE_ADDENDA)) if (!Object.hasOwn(SOURCE_MAP, id)) throw new Error(`No source "${id}"`)
if (SOURCE_INDEX.length !== SOURCE_LIBRARY.length) throw new Error('SOURCE_INDEX count does not match SOURCE_LIBRARY')
for (const entry of SOURCE_LIBRARY) if (!Object.hasOwn(SOURCE_INDEX_MAP, entry.id)) throw new Error(`SOURCE_INDEX missing "${entry.id}"`)

registerFullSources({ SOURCE_LIBRARY, SOURCE_MAP, SOURCE_ADDENDA })

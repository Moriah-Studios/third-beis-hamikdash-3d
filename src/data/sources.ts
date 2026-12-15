import type { TempleEraId } from './eras'

/** Textual evidence and model choices for the Explorer. Coordinates are in amos. */
export type SourceCategory = 'architecture' | 'materials' | 'vessels' | 'garments' | 'avodah'

export interface TorahCitation {
  work: string
  ref: string
  note: string
}

export interface SourceSubDetail {
  label: string
  hebrew?: string
  dimension?: string
  citations: readonly TorahCitation[]
}

export interface SourceEntry {
  era?: TempleEraId
  id: string
  category: SourceCategory
  titleHe: string
  titleEn: string
  dimension?: string
  summary: string
  citations: readonly TorahCitation[]
  subDetails?: readonly SourceSubDetail[]
  reconciliation?: string
  poiId?: string
  focusAmos?: {
    pos: readonly [number, number, number]
    target: readonly [number, number, number]
    fov?: number
  }
}

export const SOURCE_CATEGORIES: readonly { id: SourceCategory; label: string; hebrew: string }[] = [
  { id: 'architecture', label: 'Architecture', hebrew: 'מבנה הבית' },
  { id: 'materials', label: 'Materials and colours', hebrew: 'חומרים וגוונים' },
  { id: 'vessels', label: 'Sacred vessels', hebrew: 'כלי המקדש' },
  { id: 'garments', label: 'People and garments', hebrew: 'משרתי המקדש ובגדיהם' },
  { id: 'avodah', label: 'Avodah', hebrew: 'עבודת המקדש' },
]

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

export const SOURCE_ENTRIES: readonly SourceEntry[] = [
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
    ],
    reconciliation: 'The scene takes 500 amos from the earlier plan. A literal 500 reeds would span 3,000 standard amos here. The open strip and subsurface vaults are outside the modeled survey.',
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
    dimension: '10 risers × ½ amah · 5 amos or 2.4 m total',
    summary: 'The broad stair rises from court level at Y = 4 to the House floor at Y = 9.',
    citations: [
      vision('40:49', 'The Hebrew verse mentions steps without giving their number.'),
      cite('Septuagint, Ezekiel', '40:49', 'The Greek reading supplies ten steps.'),
      middos('3:6', 'Counts twelve steps with half-amah risers in the earlier approach.'),
      cite('Rashi on Yechezkel', '40:49', 'Supplies twelve steps in his explanation of the ascent.'),
    ],
    reconciliation: 'The model combines the Greek count with the Hebrew eleven-amah porch depth. A twelve-step flight would put the floor one amah higher.',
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
    focusAmos: view([-55.8, 27, 0], [-65.6, 30.5, 0], 54),
    dimension: 'Model spread 13 × 0.8 × 3 amos · 6.24 × 0.384 × 1.44 m',
    summary: 'Gold stems climb posts and spread leaves and grape clusters above the Heichal doorway.',
    citations: [
      middos('3:8', 'Records a gold vine trained on supports and gifts of individual leaves, grapes or clusters.'),
      bavli('Chullin', '90b', 'Discusses the account of the many priests needed to handle the vine.'),
    ],
    reconciliation: 'The earlier vine supplies the motif. The trellis, winding pattern and cluster count belong to the model.',
  },
  {
    id: 'roof_kalai_orev', category: 'architecture', titleEn: 'Ma’akeh and Kal’ei Orev', titleHe: 'מעקה וכלה עורב',
    focusAmos: view([-37, 116, 32], [-51, 107, 27], 38),
    dimension: 'Parapet 3 amos · 1.44 m. Points 1 amah · 0.48 m',
    summary: 'A capped parapet and two rows of gold-coloured points trace the roofline.',
    citations: [
      middos('4:6', 'Includes the parapet and bird deterrent in the height calculation and records a different reckoning by R. Yehudah.'),
      house('4:3', 'Describes an iron blade one amah high that keeps birds from settling.'),
      bavli('Menachos', '107a', 'Connects the roof fitting with donations of iron.'),
    ],
    reconciliation: 'The gilded double row is the artist’s treatment of a fitting described in iron.',
  },
  {
    id: 'ulam', category: 'architecture', titleEn: 'Ulam · entrance hall', titleHe: 'האולם',
    poiId: 'ulam', focusAmos: view([-48, 14, 0], [-64, 19, 0], 70),
    dimension: '20 wide × 11 deep amos · 9.6 × 5.28 m',
    summary: 'The porch lies between the columns and the Heichal doors. Two bread tables flank its open approach.',
    citations: [
      vision('40:48–49', 'Gives the pier and shoulder measures and the Hebrew twenty-by-eleven porch.'),
      middos('4:7', 'Includes an eleven-amah Ulam in the earlier longitudinal section.'),
      house('4:5', 'Includes the porch and its walls in the earlier transverse section.'),
      house('4:8', 'Gives a forty-amah entrance height and describes the open front.'),
    ],
    reconciliation: 'Subtracting two three-amah shoulders from twenty gives the chosen fourteen-amah opening. Middos 3:7 records twenty for the earlier opening.',
  },
  {
    id: 'heichal_doors', category: 'architecture', titleEn: 'Folding doors of the Heichal', titleHe: 'דלתות ההיכל',
    focusAmos: view([-60, 17, -1], [-69, 18, 4], 64),
    dimension: 'Opening 10 × 20 amos · 4.8 × 9.6 m',
    summary: 'Four gold-faced leaves stand open in the jambs and against the inner wall. Look for cheruvim, palms, bosses and ring pulls.',
    citations: [
      vision('41:1–2, 23–25', 'Gives the entrance width, folding leaves and motifs shared with the walls.'),
      kings('6:31–35', 'Describes earlier olivewood and cypress doors with gilded relief.'),
      middos('4:1', 'Describes the four leaves, their open positions and an alternative folding arrangement.'),
      house('4:7', 'Gives the ten-by-twenty portal with inner and outer pairs.'),
    ],
    reconciliation: 'Cedar frames, the embossed surface, pulls and the open viewing position are choices. The scene uses curtains at the Devir.',
  },
  {
    id: 'heichal', category: 'architecture', titleEn: 'Heichal · Holy Place', titleHe: 'היכל הקודש',
    poiId: 'heichal', focusAmos: view([-75, 14, 1], [-101, 15, 0], 64),
    dimension: '40 × 20 × 40 amos · 19.2 × 9.6 × 19.2 m',
    summary: 'The gold-lined hall holds the Menorah to the south, the Shulchan to the north and the incense altar farther east.',
    citations: [
      vision('41:1–2, 16–20', 'Gives the forty-by-twenty floor and the patterned walls.'),
      kings('6:17, 29–30', 'Gives an earlier forty-amah hall, carved walls and gold-covered flooring.'),
      house('4:3', 'Supplies forty amos of lower wall height in the earlier House.'),
      house('1:7', 'Locates the three sanctuary vessels in relation to one another.'),
    ],
    reconciliation: 'The floor grid, gilded cornices and coffered ceiling divide the surfaces for the film.',
  },
  {
    id: 'clerestory_windows', category: 'architecture', titleEn: 'High, outward-splayed windows', titleHe: 'חלוני שקופים אטומים',
    focusAmos: view([-88, 29, 2], [-93, 41, -10], 56),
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
    poiId: 'curtain', focusAmos: view([-103, 15, 1], [-113, 16, 0], 67),
    dimension: 'Partition 2 amos · 0.96 m. Doorway 6 amos · 2.88 m wide',
    summary: 'Gathered panels on both faces of the partition frame a central view into the Devir.',
    citations: [
      ex('26:31–33', 'Prescribes cheruvim in patterned weaving, three coloured yarns and linen, and a separation between holy spaces.'),
      vision('41:3', 'Supplies the two-amah pier and the six-amah opening used here.'),
      bavli('Yoma', '52b', 'Describes offset openings in the outer and inner curtains and the passage between them.'),
      house('4:2', 'Explains the earlier wall, the one-amah uncertainty and use of two curtains.'),
      vessels('7:16–17', 'Discusses curtain production and the earlier Temple curtains.'),
      vessels('8:15', 'Explains the textile term ma’aseh choshev.'),
    ],
    reconciliation: 'The four-amah central gap, tiebacks, ring spacing and cedar supports serve the camera. The historical perutzah openings were at opposite ends. Shmos 26:32 specifies acacia posts.',
  },
  {
    id: 'kodesh_hakodashim', category: 'architecture', titleEn: 'Kodesh HaKodashim · Devir', titleHe: 'קודש הקודשים',
    focusAmos: view([-115, 14, 0], [-125, 15, 0], 76),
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
    focusAmos: view([-120, 10.25, 2.9], [-123.6, 9.1, 1.35], 38),
    dimension: '3 etzbaos · ⅛ amah · 0.06 m above the floor',
    summary: 'A low outcrop supports the Ark at Y = 9.125 amos. Its model footprint is 2½ × 4 amos (1.2 × 1.92 m).',
    citations: [
      cite('Mishnah Yoma', '5:2', 'Measures the stone’s projection after removal of the Ark as three fingerbreadths.'),
      bavli('Yoma', '53b–54b', 'Discusses the stone and the tradition behind its name.'),
      house('4:1', 'Locates the Ark on a stone in the west of the inner room.'),
    ],
    reconciliation: 'The builder centres the rock and Ark at X = −124. Its outline and exact position are interpretive.',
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
      cite('Radak on Yechezkel', '41:12', 'Considers whether these are measurements of the upper parts of the House.'),
      cite('Malbim on Yechezkel', '41:12', 'Analyses the House, cells and enclosure as distinct components in this calculation.'),
    ],
    reconciliation: 'An independent rear block is one interpretation. The plinth, east door, two stair flights, upper windows and roof at Y = 36 are model choices.',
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
    focusAmos: view([-84, 17, 2], [-87, 18, 10], 43),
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
    focusAmos: view([-53, 15, 2], [-57.25, 15, 7.6], 50),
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
    focusAmos: view([-61, 25, 0], [-61, 48, 1], 48),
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
    ],
    reconciliation: 'The plaster texture and its brightness under changing light are model choices.',
  },
  {
    id: 'four_sacred_dyes', category: 'materials', titleEn: 'Three coloured yarns and fine linen', titleHe: 'תכלת ארגמן תולעת שני ושש',
    focusAmos: view([-107, 14, -2], [-112.4, 15, -5], 44),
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
    poiId: 'ark', focusAmos: view([-118.6, 12, 3.3], [-124, 10.6, 0], 46),
    dimension: '2½ × 1½ × 1½ amos · 1.2 × 0.72 × 0.72 m',
    summary: 'The Ark rests on the stone beneath two sets of wings. Its long axis runs north–south and its poles extend east–west.',
    citations: [
      ex('25:10–22', 'Gives the chest, cover, fittings, testimony and paired cheruvim.'),
      ex('37:1–9', 'Describes their execution by Betzalel.'),
      house('3:12', 'Places the length of the Ark across the width of the House.'),
      house('4:1', 'Describes the Ark on the stone, associated relics and their concealment.'),
    ],
    subDetails: [
      detail('Gold-lined acacia chest', [ex('25:10–11', 'Gives the measurements and specifies gold inside and outside the wood.')]),
      detail('Zer Zahav · surrounding crown', [ex('25:11', 'Calls for a gold rim around the chest.')]),
      detail('Four rings and two Badim', [ex('25:12–15', 'Cast gold rings receive gold-clad poles that remain in place.'), bavli('Yoma', '54a', 'Discusses the poles pressing against the curtain.')], 'Model poles 6 amos · 2.88 m each'),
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
    focusAmos: view([-115.5, 14.4, 0], [-126, 14, 0], 67),
    dimension: 'Each 10 amos high and across · 4.8 m. Each wing 5 amos · 2.4 m',
    summary: 'Two great gold-covered olivewood figures span the Devir. The inner wings meet while the outer tips reach opposite walls.',
    citations: [
      kings('6:23–28', 'Gives the figures’ wood, overlay, height, wings and wall-to-wall arrangement.'),
      kings('8:6–7', 'Places the Ark under their wings.'),
      bavli('Bava Basra', '99a', 'Discusses the problem of fitting bodies and wings into the room.'),
    ],
    reconciliation: 'The curved feathers, faces and posture are artistic. These freestanding figures are distinct from the pair on the Kapores.',
  },
  {
    id: 'menorah', category: 'vessels', titleEn: 'Menorah · seven lamps', titleHe: 'המנורה',
    poiId: 'menorah', focusAmos: view([-94.6, 11.8, 4.5], [-99, 10.7, 7.5], 48),
    dimension: '18 tefachim · 3 amos · 1.44 m to seats. Model span 3.9 amos · 1.872 m',
    summary: 'Six straight branches rise in pairs from a central shaft on the south side. The seven lamps run north–south.',
    citations: [
      ex('25:31–40', 'Specifies one hammered work of gold, branches, ornaments, lamps and tools.'),
      ex('37:17–24', 'Recounts the making of the lampstand and its fittings.'),
      bavli('Menachos', '98b', 'Presents the debate over north–south and east–west alignment.'),
      bavli('Menachos', '28b–29a', 'Details the height, ornament sequence and totals.'),
      house('3:1–12', 'Sets out fittings, heights, lamp directions and alignment.'),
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
    ],
    reconciliation: 'The sculpted feet, ornament profiles, tool lengths and flame animation are illustrative.',
  },
  {
    id: 'shulchan', category: 'vessels', titleEn: 'Shulchan and Lechem HaPanim', titleHe: 'שולחן ולחם הפנים',
    poiId: 'table', focusAmos: view([-95, 12.3, -4], [-99, 11, -7.5], 49),
    dimension: '2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m',
    summary: 'Two stacks of six loaves stand on the northern table. Its long axis runs east–west.',
    citations: [
      ex('25:23–30', 'Gives dimensions, acacia, gold overlay, frame, rings, carrying poles and utensils.'),
      cite('Vayikra', '24:5–9', 'Prescribes twelve loaves, two arrangements, frankincense and weekly renewal.'),
      house('3:12–16', 'Describes orientation, supports, tubes and the entrance tables.'),
    ],
    subDetails: [
      detail('Misgeres and Zer Zahav', [ex('25:24–28', 'Prescribes a handbreadth frame with gold edging, rings and poles.')]),
      detail('Four Senifim', [cite('Mishnah Menachos', '11:6', 'Specifies forked gold supports, two for each stack.')]),
      detail('28 Kanim · hollow half-tubes', [house('3:14–15', 'Fourteen per stack, distributed 3 + 3 + 3 + 3 + 2 across the five gaps.')]),
      detail('Twelve folded loaves', [cite('Mishnah Menachos', '11:5', 'Gives the ten-by-five-handbreadth measure before folding.'), bavli('Menachos', '94b', 'Debates box-like and boat-like forms. This model selects the open U profile.'), daily('5:9', 'Describes folding the projecting ends.')], 'Flat 0.8 × 0.4 m. Model folded envelope 0.432 × 0.48 × 0.16 m'),
      detail('Two Bazichei Levonah', [daily('5:2–3', 'Requires paired frankincense cups with the two arrangements.')]),
    ],
    reconciliation: 'The film approximates folded bread thickness, colour and texture. The tubes show the assembled display. Their removal and replacement are separate operations (Temidin UMusafin 5:11).',
  },
  {
    id: 'mizbeach_hazahav', category: 'vessels', titleEn: 'Mizbeach HaZahav · incense altar', titleHe: 'מזבח הזהב',
    poiId: 'incense', focusAmos: view([-91, 12.5, -3.5], [-95, 10.7, 0], 43),
    dimension: '1 × 1 × 2 amos · 0.48 × 0.48 × 0.96 m',
    summary: 'A square gold altar stands between the lampstand and table, four amos farther east in this scene.',
    citations: [
      ex('30:1–10', 'Gives the acacia core, gold covering, horns, rim, rings, poles and incense service.'),
      bavli('Yoma', '33b', 'Locates the incense altar farther out than the flanking vessels.'),
      house('3:17', 'Places the square altar between the other vessels and toward the entrance.'),
      vision('41:22', 'Describes a wooden altar called a table, three amos high and two long.'),
    ],
    subDetails: [
      detail('Four horns and Zer Zahav', [ex('30:2–5', 'The horns are integral to the altar. A gold rim surrounds it, with rings below for poles.')]),
      detail('Coals and rising Ketores', [tamid('6:2–3', 'Distinguishes spreading the coals from offering the incense.')]),
    ],
    reconciliation: 'The scene uses the familiar vessel of Shmos. It leaves the identity of Yechezkel’s larger wooden object open.',
  },
  {
    id: 'mizbeach_haolah', category: 'vessels', titleEn: 'Mizbeach HaOlah · outer altar', titleHe: 'מזבח העולה',
    poiId: 'altar', focusAmos: view([37, 30, 29], [0, 10, 0], 58),
    dimension: 'Tier widths 32 / 30 / 28 amos · 15.36 / 14.4 / 13.44 m',
    summary: 'Two setbacks narrow the altar toward the hearth. The deck rises 53 handbreadths above the court and the horn tops reach 58.',
    citations: [
      house('2:1–3', 'Emphasizes the fixed site and relates the returning exiles’ altar to the future one.'),
      vision('43:13–17', 'Describes the stepped altar, hearth, horns and measuring units.'),
      middos('3:1', 'Gives the nominal square widths, ledges, walking space and twenty-four-amah fire area.'),
      house('2:5–10', 'Distinguishes five- and six-handbreadth units and measures the altar vertically.'),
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
      detail('Shitin · southwest drains', [middos('3:2–3', 'Describes two openings, drainage and access below.'), house('2:11–12', 'Names the openings and traces the drainage toward the Kidron. Only the openings are cut here.')]),
    ],
    reconciliation: 'Widths use whole amos from Middos. Rambam’s precise widths above the base are 30 amos plus 2 tefachim and 28 plus 4 (14.56 and 13.76 m). Heights use his handbreadths.',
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
    poiId: 'basin', focusAmos: view([-22, 10, 14], [-29, 5.7, 7], 46),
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
    summary: 'North of the altar, four rows of six floor rings precede eight marble tables and eight low posts.',
    citations: [
      middos('3:5', 'Describes rings, posts, cedar caps, iron hooks and marble tables.'),
      tamid('3:5', 'Places these fittings in the daily offering narrative.'),
      house('5:13–14', 'Sets out the northern service spaces and eight tables.'),
    ],
    subDetails: [
      detail('24 Taba’os · floor rings', [middos('3:5', 'Gives both six rows of four and four of six. The model uses the second reading.')]),
      detail('Eight Nanasim and Ankalios', [tamid('3:5', 'Describes short posts capped with cedar and three levels of hooks.')], 'Model posts 4 amos · 1.92 m high'),
      detail('Eight rinsing tables', [cite('Mishnah Shekalim', '6:4', 'Counts eight marble tables for washing in this area.')], 'Each model table 2 × 1½ × 1½ amos · 0.96 × 0.72 × 0.72 m'),
    ],
    reconciliation: 'The spacing, orientation, bronze ring finish and separate lines of tables and posts fit this court.',
  },
  {
    id: 'ulam_tables', category: 'vessels', titleEn: 'Bread tables of the Ulam', titleHe: 'שולחנות האולם',
    focusAmos: view([-59.8, 12.7, -1.4], [-63, 10.3, -7], 45),
    dimension: 'Each 2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m',
    summary: 'The incoming bread has a marble table and the outgoing bread a gold one, preserving its level of sanctity.',
    citations: [
      cite('Mishnah Menachos', '11:7', 'Explains why the bread leaves the gold table for another gold surface.'),
      cite('Mishnah Shekalim', '6:4', 'Includes the pair in the inventory of thirteen tables.'),
      house('3:16', 'Places both in the Ulam at the entrance.'),
      daily('5:4–5', 'Describes exchange and removal to the gold table.'),
    ],
    reconciliation: 'This view faces the northwest marble table. The southeast gold table, diagonal spacing and matching dimensions are staged.',
  },
  {
    id: 'service_vessels_93', category: 'vessels', titleEn: 'The 93 daily service vessels', titleHe: 'תשעים ושלושה כלי שרת',
    focusAmos: view([-33, 8, -29], [-32, 6, -40.5], 55),
    summary: 'Four cedar shelves hold 88 pieces. Two silver bowls, a smaller gold bowl and two gold scoops on the silver ramp table complete the display of 93.',
    citations: [
      tamid('3:4', 'Counts ninety-three gold and silver vessels brought out of the chamber.'),
      house('1:18–19', 'Discusses metals used for service vessels and upgrading them to gold.'),
    ],
    subDetails: [
      detail('Mizrakim · pointed bowls', [cite('Mishnah Pesachim', '5:5', 'Describes gold and silver bowls without flat bases in the Pesach service. The display adds cradles.')]),
      detail('Machtos and cups', [tamid('5:4–5', 'Distinguishes the incense implements and the silver and gold coal pans. The shelf assortment is illustrative.')]),
      detail('Magrefah and music', [tamid('5:6', 'Describes a signal between the porch and altar.'), vessels('3:4', 'Lists instruments including kinor, nevel and trumpets. The instruments and shofaros are outside the displayed count.')]),
    ],
    reconciliation: 'The 88 + 5 allocation, shelf location, vessel types and proportions are a display convention. Handheld props illustrate other moments.',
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
    focusAmos: view([-97.2, 11.5, 3.2], [-93.6, 10.95, 0], 49),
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
      detail('Tzitz · forehead plate', [ex('28:36–38', 'Specifies pure gold, an engraved dedication and a blue cord. The display reads קודש לה׳.')]),
    ],
    reconciliation: 'Vayikra 16:4 describes the separate linen service. Here the tunic shows above and below the robe, and the breeches are a wardrobe designation under the tunic.',
  },
  {
    id: 'choshen_mishpat', category: 'garments', titleEn: 'Choshen Mishpat · twelve stones', titleHe: 'חושן המשפט',
    focusAmos: view([-95.65, 11.98, 0.18], [-93.97, 11.7, 0], 24),
    dimension: 'One span square · ½ × ½ amah · 0.24 × 0.24 m nominal',
    summary: 'The folded breastplate holds four rows of three gold settings. Read each row in the order of the stone names in Shmos.',
    citations: [
      ex('28:15–30', 'Prescribes the folded span, four rows, seal engravings, chains, rings and blue cords.'),
      vessels('9:5–8', 'Explains the gold threads, settings, names and suspension. Reuven and Binyamin mark the ends.'),
      cite('Rashi on Shmos', '28:21', 'Explains the names engraved on individual stones.'),
      cite('Shmos Rabbah', '38:9', 'Lists the tribal associations used here in four rows.'),
      cite('Rabbeinu Bachya on Shmos', '28:15:1', 'Gives the sequence and discusses additional letters engraved on the stones.'),
    ],
    subDetails: stoneDetails,
    reconciliation: 'The Hebrew names and order follow the verses. English mineral labels are tentative glosses. Cuts, colours and reflections are illustrative. Tribe labels explain the tradition without claiming legible engravings on the mesh.',
  },
  {
    id: 'ephod', category: 'garments', titleEn: 'Ephod and shoulder stones', titleHe: 'אפוד ואבני שוהם',
    focusAmos: view([-91, 12.7, -1.6], [-93.45, 11.65, 0], 47),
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
    focusAmos: view([-95.6, 12.65, 0.1], [-93.97, 12.53, 0], 21),
    dimension: '2 etzbaos · 1/12 amah · 0.04 m nominal width',
    summary: 'Blue ties secure a curved gold plate. Its one-line inscription reads קודש לה׳ using an abbreviated Divine Name.',
    citations: [
      ex('28:36–38', 'Specifies gold, the dedication, forehead placement and techeiles fastening.'),
      bavli('Shabbos', '63b', 'Records two fingerbreadths, a two-line layout and an eyewitness account of one line.'),
      vessels('9:1–2', 'Describes raised lettering and cords and accepts a single line.'),
    ],
    reconciliation: 'The abbreviated spelling, typeface, border and relief map are modern display choices.',
  },
  {
    id: 'meil', category: 'garments', titleEn: 'Me’il · robe, bells and pomegranates', titleHe: 'מעיל פעמונים ורימונים',
    focusAmos: view([-94.6, 10.1, 2.4], [-93.6, 10, 0], 37),
    summary: 'A deep blue robe carries 36 gold bells alternating with 36 woven pomegranates in blue, purple and scarlet.',
    citations: [
      ex('28:31–35', 'Describes the robe, woven opening, three-colour fruit and sounding bells.'),
      ex('39:22–26', 'Describes the alternation around the hem.'),
      bavli('Zevachim', '88b', 'Records both seventy-two bells and R. Dosa’s report in the name of R. Yehudah of thirty-six.'),
      vessels('9:3–4', 'Describes the sleeveless robe and seventy-two bells, thirty-six on each side.'),
    ],
    reconciliation: 'The builder makes 36 pairs around the entire hem. The seventy-two visible ornaments comprise 36 bells and 36 fruits.',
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
    focusAmos: view([-95.8, 12.6, -3.6], [-94.5, 11.4, 0], 45),
    summary: 'The Kohen Gadol holds a pan above the golden altar. Wisps rising from the coals mark the incense service.',
    citations: [
      ex('30:7–8', 'Connects the morning and afternoon incense with tending the lamps.'),
      tamid('6:2–3', 'Separates spreading the coals from offering incense and describes withdrawal of the people.'),
      bavli('Kerisos', '6a', 'Discusses the incense mixture and its daily division.'),
      daily('3:1–9', 'Describes twice-daily service, clearing the area, utensils, coals and the instruction to the High Priest.'),
    ],
    reconciliation: 'The combined pan gesture compresses successive tasks. The nearby lamp and bread attendants represent other moments.',
  },
  {
    id: 'avodah_menorah', category: 'avodah', titleEn: 'Hatavas HaNeiros · tending the lamps', titleHe: 'הטבת הנרות',
    focusAmos: view([-96, 12, 3.5], [-98.6, 11.7, 7.3], 44),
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
    focusAmos: view([-95.4, 12.4, -4.5], [-99, 11.2, -6.6], 49),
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
    ],
    reconciliation: 'Fire sizes, the northwest position, moving sparks, colours and the three simultaneous work poses belong to the film.',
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
    summary: 'Pairs of Kohanim carry bowls at the northern tables, inside the north gate, in the court and beside the ramp tables.',
    citations: [
      ex('27:3', 'Includes basins in the altar equipment.'),
      cite('Mishnah Pesachim', '5:5–6', 'Describes priests receiving and passing bowls of gold or silver in the Pesach service.'),
      house('1:19', 'Discusses provision of gold bowls.'),
    ],
    reconciliation: 'The eight two-handed carrying poses illustrate vessel transport. The stations do not reenact the entire Pesach sequence.',
  },
  {
    id: 'avodah_kiyor', category: 'avodah', titleEn: 'Kiddush Yadayim VeRaglayim', titleHe: 'קידוש ידיים ורגליים',
    focusAmos: view([-23.2, 7.4, 10.4], [-26.5, 5.2, 7], 45),
    summary: 'Two Kohanim bend beside the laver. Each places his right hand over his right foot and his left hand over his left foot to wash together.',
    citations: [
      ex('30:19–21', 'Requires washing hands and feet before entering or approaching for service.'),
      bavli('Zevachim', '19b', 'Discusses the same-side hand and foot position and standing posture.'),
      cite('Rambam, Hilchos Bi’as HaMikdash', '5:16', 'Describes bending while standing and sanctifying both sides together.'),
    ],
  },
  {
    id: 'avodah_birchas_kohanim', category: 'avodah', titleEn: 'Birchas Kohanim · priestly blessing', titleHe: 'ברכת כהנים',
    focusAmos: view([-41, 11.9, -4], [-48.5, 10.6, -6], 41),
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
      tamid('1:1', 'Describes the priestly night watches.'),
      house('8:1–5', 'Explains the purpose, night duty and twenty-four positions.'),
      vessels('3:2', 'Also assigns gate duties to Levites.'),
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
    ],
  },
  {
    id: 'mishkan_bronze_altar', era: 'mishkan', category: 'vessels',
    titleEn: 'Mizbeach HaNechoshes · the portable altar', titleHe: 'מזבח הנחושת במשכן',
    dimension: '5 × 5 × 3 amos · four horns', focusAmos: view([-50, 6, 8], [-59, 2, 0], 55),
    summary: 'Four horns rise from the bronze-clad acacia frame. The copper Machbar forms a lattice beneath the ledge. Copper rings receive the copper-clad carrying poles.',
    citations: [
      ex('27:1–8', 'The hollow altar travels on two poles. The grating reaches halfway up.'),
      bavli('Zevachim', '59b', 'Rabbi Yehudah reads three amos as the full height. Rabbi Yose counts them above the ledge.'),
      bavli('Zevachim', '62b', 'The ascent to the altar is on its southern side.'),
    ],
    reconciliation: 'The earthen ramp shows how a priest could ascend without steps. The source specifies the direction of ascent and leaves the surface unspecified.',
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
    summary: 'The side chambers widen from five to six to seven amos as the wall steps back. The ledges carry the cedar beams of three storeys without cutting into the wall of the House.',
    citations: [
      kings('6:2–10', 'The Ulam spans the width of the House. Each storey of the Yatzi’a rises five amos.'),
      kings('6:36', 'Three courses of hewn stone and one course of cedar beams form the inner court wall.'),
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
    summary: 'The bronze basin flares like a lily at its rim. Beneath it, four groups of three oxen face outward toward the four directions, their hindquarters turned inward.',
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
    dimension: '20 × 20 × 10 amos', focusAmos: view([12, 21, 22], [-13, 7, 0], 55),
    summary: 'Divrei HaYamim describes a square bronze altar in front of the House. Its stated width is twice its height.',
    citations: [
      chronicles('4:1', 'Twenty amos long, twenty wide and ten high.'),
      bavli('Zevachim', '61b', 'The Gemara discusses the fire in Shlomo’s time and the later enlargement to the south and west.'),
      middos('3:1', 'Rabbi Yose distinguishes the earlier twenty-amah fire area from the larger base.'),
    ],
    reconciliation: 'In the account of Rabbi Yose, adding four amos on the south and west extended a base of twenty-eight amos to thirty-two.',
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
    dimension: '3 stone courses · 1 timber course', focusAmos: view([-31, 40, 53], [-72, 42, 30], 51),
    summary: 'Horizontal cedar bands divide the warm Jerusalem limestone into groups of three courses. Ezra records arrangements to bring cedar from Lebanon by sea to Yafo.',
    citations: [
      cite('Ezra', '6:4', 'Three courses of stone and a course of new wood.'),
      cite('Rashi on Ezra', '6:4', 'Rashi identifies the stone as marble and places the new wood on the inside.'),
      cite('Ezra', '3:7', 'The builders arranged for cedar from Lebanon.'),
    ],
    reconciliation: 'The model uses limestone and exposed cedar bands to make the pattern visible. Rashi reads the timber as an interior wall.',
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
    ],
    reconciliation: 'This restoration belongs to the Hasmoneans, generations after Zerubavel. Tin was a coating on the iron.',
  },
  {
    id: 'herod_vs_ezra_renovation', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Binyan Olei Bavel and Herod’s rebuilding', titleHe: 'בניין עולי בבל וחידוש הבית בידי הורדוס',
    dimension: 'Height and breadth · 60 × 60 to 100 × 100 amos', focusAmos: view([35, 79, -69], [-51, 62, 0], 62),
    summary: 'Herod’s builders replaced the earlier stone and timber facade. Projecting and recessed bands of Shish, Kachal and Marmora resembled waves. The Royal Stoa lined the southern edge of the enlarged precinct.',
    citations: [
      cite('Ezra', '6:3–4', 'The earlier decree gives sixty amos in both height and breadth.'),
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
    summary: 'Inside the Soreg, twelve steps lead up across the Chel. The steps rise half an amah and run half an amah. The pierced stone lattice is a reconstruction.',
    citations: [
      middos('2:3', 'The Mishnah recalls thirteen breaches in the Soreg and the thirteen bows instituted when they were repaired.'),
      house('5:3', 'The Rambam describes the Chel as a rampart ten amos high.'),
    ],
    reconciliation: 'Here the twelve half-amah rises lift the court six amos above the surrounding pavement.',
  },
  {
    id: 'sheni_ezras_nashim', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Ezras Nashim · four open chambers', titleHe: 'עזרת נשים וארבע לשכותיה',
    dimension: '135 × 135 amos · four chambers of 40 × 40', focusAmos: view([147, 114, 35], [95, 6, 0], 55),
    summary: 'The unroofed chambers are HaNezirim in the southeast, HaEtzim in the northeast, HaMetzora’im in the northwest and Beis Shemanim in the southwest. Women watched the festivities from a raised gallery.',
    citations: [
      middos('2:5', 'The Mishnah gives the dimensions and uses of the four corners. Abba Shaul names the chamber of wine and oil.'),
      bavli('Sukkah', '51b', 'The Tikkun Gadol placed women above and men below during Simchas Beis HaShoevah.'),
    ],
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
    ],
  },
  {
    id: 'sheni_azarah_six_chambers', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Six chambers of the Azarah', titleHe: 'שש לשכות העזרה',
    dimension: 'Three north · three south', focusAmos: view([-90, 46, 52], [-116, 22, 61], 55),
    summary: 'HaMelach, HaParvah and HaMedichin served for salt, salting hides and washing entrails on the north. HaEtz, HaGolah and HaGazis stood on the south. The Great Sanhedrin sat in Lishkas HaGazis.',
    citations: [
      middos('5:3–4', 'The Kohen Gadol immersed on the roof of HaParvah. Water was drawn from the well in HaGolah.'),
      house('5:17', 'The Rambam reverses the sides and seats the Sanhedrin in the unsanctified half of HaGazis.'),
    ],
    reconciliation: 'The model places the Sanhedrin chamber across the boundary of the Azarah to show its two parts.',
  },
  {
    id: 'sheni_lion_sanctuary', era: 'bayis_sheni', category: 'architecture',
    titleEn: 'Herod’s marble sanctuary · the lion of Middos', titleHe: 'היכל הורדוס בדמות ארי',
    dimension: '100 amos high · front 100 wide · rear 70 wide', focusAmos: view([-1, 147, 144], [-96, 60, 0], 55),
    summary: 'The Ulam extends fifteen amos beyond the body of the House on either side. Seen from above, the broad front and narrower rear suggest the shoulders and flanks of a lion.',
    citations: [
      middos('4:6–7', 'The Mishnah totals the height and compares the plan to a lion.'),
      house('4:5–7', 'The measurements distinguish the main body from the wider Ulam.'),
      bavli('Sukkah', '51b', 'The projecting and recessed courses of marble gave the appearance of waves.'),
    ],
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
]

export const SOURCE_MAP: Readonly<Record<string, SourceEntry>> =
  Object.fromEntries(SOURCE_ENTRIES.map(entry => [entry.id, entry]))

// Keys mirror FLYTHROUGH_CHAPTERS. Keep lower thirds shorter than the Inspector notes.
export const CHAPTER_SOURCES: Readonly<Record<string, string>> = {
  mount: 'Yechezkel 43:1–5, 45:2 · Middos 2:1 · Beis HaBechirah 5:1',
  outer: 'Yechezkel 40:5–16, 22, 44:1–3 · Middos 2:3 · Yoma 38a',
  court: 'Yechezkel 40:17–19, 23, 27, 46:21–24 · Radak on 40:17',
  inner: 'Yechezkel 40:28–37, 44–47 · Middos 2:6 · Tamid 7:3',
  altar: 'Yechezkel 43:13–17 · Middos 3:1–4 · Tamid 2:1–5 · Avos 5:5',
  basin: 'Shmos 30:18–21, 38:8 · Middos 3:6 · Yoma 37a · Zevachim 19b',
  rings: 'Middos 3:5 · Tamid 3:5 · Shekalim 6:4 · Beis HaBechirah 5:14',
  ulam: 'Yechezkel 40:48–49 · Melachim I 7:15–22 · Middos 3:6–8 · Tamid 7:2',
  heichal: 'Yechezkel 41:1–2, 16–25 · Melachim I 6:4, 29–35 · Middos 4:1',
  menorah: 'Shmos 25:31–40 · Menachos 28b–29a · Tamid 3:9 · Beis HaBechirah 3:1–12',
  incense: 'Shmos 28:2–39, 30:1–10 · Tamid 6:2–3 · Klei HaMikdash 8:1–3',
  table: 'Shmos 25:23–30 · Vayikra 24:5–9 · Menachos 11:5–7',
  ark: 'Yechezkel 41:3–4 · Shmos 25:10–22 · Melachim I 6:20–28 · Yoma 53b',
  doors: 'Yechezkel 41:23–26 · Melachim I 6:31–35 · Middos 4:1',
  water: 'Yechezkel 47:1–12 · Yoma 77b–78a · Middos 2:6',
  skyline: 'Yechezkel 43:10–12, 45:2 · Middos 4:6–7 · Sukkah 51b',
}

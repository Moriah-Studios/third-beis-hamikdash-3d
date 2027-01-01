/**
 * The words of the English landing pages. `seoPages.ts` draws them.
 *
 * Every measure and citation here comes from `src/data/eras.ts`, `src/data/sources.ts` and `src/data/shittos.ts`. The Worker
 * does not import those files, because they hold the whole catalog. `scripts/test-seo-routes.mjs` compares the counts and the links.
 */

/** What the catalog holds. `scripts/test-seo-routes.mjs` fails when one of these is out of date. */
export const CATALOG_COUNTS = {
  sources: 327,
  opinions: 144,
  vessels: 55,
  tours: 6,
} as const;

export interface PageLink {
  readonly href: string;
  readonly label: string;
  readonly note?: string;
}
export interface PageFact {
  readonly label: string;
  readonly value: string;
  readonly source: string;
}
export interface PageQuestion {
  readonly question: string;
  readonly answer: string;
}
export type PageSection =
  | { readonly kind: 'text'; readonly heading: string; readonly paragraphs: readonly string[] }
  | { readonly kind: 'facts'; readonly heading: string; readonly facts: readonly PageFact[] }
  | { readonly kind: 'list'; readonly heading: string; readonly intro?: string; readonly items: readonly string[] }
  | { readonly kind: 'links'; readonly heading: string; readonly links: readonly PageLink[] };

export type PageLang = 'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es';
export interface SeoPage {
  readonly path: string;
  readonly lang: PageLang;
  /** The name of the page in the links of other pages and in the breadcrumb. */
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly lede: string;
  readonly action: PageLink;
  /** What the page is about, for structured data. */
  readonly about: readonly string[];
  readonly sections: readonly PageSection[];
  readonly questions: readonly PageQuestion[];
}

/** The measures of the verse as they stand. In Zevachim 59b Rabbi Yehudah has a wider altar and Rabbi Yose a taller one. */
const COPPER_ALTAR_SOURCE = 'Shemos 27:1; Rabbi Meir in Baraisa d’Meleches HaMishkan 11';
const opinionsLink: PageLink = { href: '/?tab=shittos', label: 'Compare the halachic opinions', note: `${CATALOG_COUNTS.opinions} disputed details, each with its sources. The model changes as you choose.` };

export const TOPIC_PAGES: readonly SeoPage[] = [
  {
    path: '/third-temple',
    lang: 'en',
    name: 'The Third Temple',
    title: 'Third Temple in 3D: Ezekiel’s Temple, Yechezkel 40–48',
    description: 'Walk through the Third Beis HaMikdash in 3D. Ezekiel’s Temple as described in Yechezkel 40–48, read with Rashi, Radak, Rambam, Malbim and Ramchal.',
    heading: 'The Third Temple in 3D',
    lede: 'The Third Beis HaMikdash is the House that the prophet Yechezkel (Ezekiel) saw in a vision, in chapters 40–48 of his book. This is its plan, with the sources for each measure and a full-scale model that opens in your browser.',
    action: { href: '/?era=bayis_shlishi', label: 'Open the Third Temple' },
    about: ['Third Temple', 'Ezekiel’s Temple', 'Beis HaMikdash', 'Yechezkel 40–48'],
    sections: [
      { kind: 'text', heading: 'What Yechezkel saw', paragraphs: [
        'In the vision, a man with a measuring reed leads the prophet through the gates, the courts and the chambers, and measures each of them. Chapters 40–42 describe the buildings. Chapter 43 gives the altar and the return of the Glory of Hashem, chapters 44–46 the gates and the service, and chapter 47 the stream that flows out from under the threshold of the House toward the east.',
        'Rambam writes that the future House, although it is written in Yechezkel, is not fully explained there (Hilchos Beis HaBechirah 1:4). The model is therefore one careful reading, and not a ruling on how to build. Where the prophet gives a measure, the model follows it. Where he does not, it draws on Maseches Middos and Rambam, and the source card of each part says so.',
        'Seven steps lead up to each outer gate and eight to each inner gate. Inside stand the altar and the front of the House, one hundred amos wide.',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'Har HaBayis', value: '500 × 500 amos (240 × 240 m)', source: 'Yechezkel 42:15–20; Middos 2:1' },
        { label: 'Outer gates', value: 'Three gatehouses of 50 × 25 amos', source: 'Yechezkel 40:6–27' },
        { label: 'Outer court', value: 'Thirty chambers along the pavement', source: 'Yechezkel 40:17' },
        { label: 'Inner court', value: '100 × 100 amos', source: 'Yechezkel 40:47' },
        { label: 'Heichal', value: '40 × 20 amos', source: 'Yechezkel 41:2' },
        { label: 'Kodesh HaKodashim', value: '20 × 20 amos', source: 'Yechezkel 41:4' },
        { label: 'Altar', value: '32 × 32 amos at the base, on the plan of Middos', source: 'Middos 3:1; Yechezkel 43:13–17' },
      ] },
      { kind: 'list', heading: 'Where the commentators differ', intro: 'You can switch each of these in the model.', items: [
        'The boundary of Har HaBayis: 500 amos on each side (Radak, with Middos), or 500 reeds of six amos (Metzudas David and Malbim).',
        'The whole plan: a square of 500 × 500 amos, or the smaller plan of 334 × 329 amos that Ramchal sets out in Mishkanei Elyon.',
        'The doorway of the Ulam: fourteen amos (Rashi, Radak and Malbim), or twenty as in the Second House.',
        'The Ritzpah before the thirty chambers: paving on the ground (Malbim), or a gallery on columns (Rashi and Metzudas David).',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=bayis_shlishi&walk=1', label: 'Walk the courts', note: 'On foot, at eye level.' },
        { href: '/?era=bayis_shlishi&tab=play', label: 'Guided tours', note: `Choose “Guided tour” in the panel. One of the ${CATALOG_COUNTS.tours} follows Yechezkel 40–48 with the six-amah reed.` },
        { href: '/?story=yechezkel_healing_river', label: 'The river that flows to the Dead Sea', note: 'An animated story from Yechezkel 47.' },
        opinionsLink,
      ] },
    ],
    questions: [
      { question: 'What is Ezekiel’s Temple?', answer: 'It is the Temple that the prophet Yechezkel (Ezekiel) describes in chapters 40–48 of his book, gate by gate and court by court. It is the source for the plan of the Third Beis HaMikdash.' },
      { question: 'How large is the Third Temple?', answer: 'In the reading shown first, Har HaBayis is 500 by 500 amos, which is 240 by 240 meters with an amah of 48 cm. You can also choose an amah of 54 cm or 57.6 cm.' },
      { question: 'Will the Third Temple look exactly like this model?', answer: 'No one can say. Rambam writes that the details in Yechezkel are not fully explained. The model shows a reading that has sources, and states where the sources are silent or disagree.' },
    ],
  },
  {
    path: '/second-temple',
    lang: 'en',
    name: 'The Second Temple',
    title: 'Second Temple in 3D: Bayis Sheni after Herod, by Middos',
    description: 'Explore the Second Temple (Bayis Sheni) in 3D, built from Maseches Middos, Tamid, Yoma and Rambam: the gates, Ezras Nashim, the Azarah, the altar and the Heichal.',
    heading: 'The Second Temple in 3D',
    lede: 'The Second Beis HaMikdash, as Herod rebuilt it, is the Temple of the Mishnah. Maseches Middos records its gates, courts and chambers with their measures. The model follows that record from the Soreg to the Kodesh HaKodashim.',
    action: { href: '/?era=bayis_sheni', label: 'Open the Second Temple' },
    about: ['Second Temple', 'Bayis Sheni', 'Herod’s Temple', 'Maseches Middos'],
    sections: [
      { kind: 'text', heading: 'The Temple of the Mishnah', paragraphs: [
        'A visitor comes up through a series of rising courts. First is the Soreg, a low lattice ten tefachim high. After it come the Chel with its twelve steps and then Ezras Nashim. Fifteen curved steps, where the Levi’im sang on Sukkos, lead to the Nikanor Gate and the Azarah.',
        'In the Azarah stand the whitewashed altar with its ramp on the south, the Kiyor, the place of slaughter on the north, and the chambers. The Heichal behind them is a hundred amos high, wide in front and narrow behind, like a lion (Middos 4:7).',
        'The Kodesh HaKodashim held no Aron. Only the Even HaShtiyah stood there, three fingerbreadths above the floor (Yoma 5:2). The Gemara counts 420 years for the Second House (Yoma 9a), until its destruction in the year 3828.',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'Har HaBayis', value: '500 × 500 amos (240 × 240 m)', source: 'Middos 2:1' },
        { label: 'Ezras Nashim', value: '135 × 135 amos', source: 'Middos 2:5' },
        { label: 'Azarah', value: '187 × 135 amos', source: 'Middos 5:1' },
        { label: 'Altar', value: '32 × 32 amos at the base', source: 'Middos 3:1' },
        { label: 'Ramp of the altar', value: '32 × 16 amos, on the south', source: 'Middos 3:3' },
        { label: 'Heichal building', value: '100 × 100 × 100 amos', source: 'Middos 4:6–7' },
        { label: 'Kodesh HaKodashim', value: '20 × 20 amos', source: 'Middos 4:7' },
      ] },
      { kind: 'list', heading: 'Where the sources differ', intro: 'You can switch each of these in the model.', items: [
        'The gates of the Azarah: seven (Middos 1:4), or thirteen according to Abba Yosi ben Chanan (Middos 2:6).',
        'The Paroches: two curtains an amah apart, or a single one according to Rabbi Yose (Yoma 5:1).',
        'The shape of the House: a step from 100 amos to 70 (Rosh and Tiferes Yisrael), or walls that narrow little by little (Rambam).',
        'Lishkas HaGazis, seat of the Sanhedrin: on the south in Middos 5:4, or on the north in Rambam.',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=bayis_sheni&walk=1', label: 'Walk up to the Azarah', note: 'On foot, at eye level.' },
        { href: '/?era=bayis_sheni&tab=play', label: 'Guided tours', note: `Choose “Guided tour” in the panel. One of the ${CATALOG_COUNTS.tours} follows Maseches Middos, gate by gate.` },
        { href: '/?era=bayis_sheni&seq=tamid', label: 'The daily Tamid', note: 'The morning service, step by step.' },
        { href: '/?story=hillel_simchas_hashoevah', label: 'Hillel at Simchas Beis HaSho’evah', note: 'An animated story from Maseches Sukkah.' },
      ] },
    ],
    questions: [
      { question: 'What are the main sources for the Second Temple?', answer: 'Maseches Middos gives the building, Tamid the daily service, Yoma the service of Yom Kippur and Shekalim the half-shekel and the officers. In Rambam each subject has its own section: the building and its vessels in Hilchos Beis HaBechirah, the officers, watches and garments of the Kohanim in Hilchos Klei HaMikdash, the daily and Musaf offerings in Hilchos Temidin uMusafin, Yom Kippur in Hilchos Avodas Yom HaKippurim, and the half-shekel in Hilchos Shekalim. Finds from excavations appear separately, marked as archaeological context.' },
      { question: 'Was the Ark of the Covenant in the Second Temple?', answer: 'No. The Gemara lists five things that the Second House lacked, and the Aron is among them (Yoma 21b). The model shows the Even HaShtiyah in the empty Kodesh HaKodashim.' },
      { question: 'How did the Temple change when Herod rebuilt it?', answer: 'The House was raised to a hundred amos and the enclosure around Har HaBayis was enlarged. The model has a separate view of the earlier building, from the days of Zerubavel and Ezra.' },
    ],
  },
  {
    path: '/ezras-temple',
    lang: 'en',
    name: 'Ezra’s Temple',
    title: 'Ezra’s Temple in 3D: the Second Temple before Herod',
    description: 'The Second Temple of Zerubavel and Ezra in 3D: the return to Zion, the first altar, the House of sixty amos and the Chanukah Menorah of the Chashmonaim.',
    heading: 'Ezra’s Temple in 3D',
    lede: 'Before Herod rebuilt it, the Second Beis HaMikdash was the plainer House raised by those who came back from Bavel. It stood through the days of Ezra, Shimon HaTzaddik and the Chashmonaim.',
    action: { href: '/?era=bayis_sheni_ezra', label: 'Open Ezra’s Temple' },
    about: ['Second Temple', 'Ezra', 'Zerubavel', 'Chanukah', 'Chashmonaim'],
    sections: [
      { kind: 'text', heading: 'The return to Zion', paragraphs: [
        'Koresh, king of Persia, allowed the exiles to return and build. Zerubavel and Yehoshua the Kohen Gadol first set up the altar and renewed the daily offerings, before the foundation of the House was laid (Ezra 3:2–6). When it was laid, many who had seen the First House wept aloud, while others shouted for joy (Ezra 3:12–13).',
        'The builders used the plan of Shlomo together with what was clear to them from Yechezkel (Rambam, Hilchos Beis HaBechirah 1:4). They enlarged the base of the altar from 28 × 28 amos to 32 × 32. The Aron was already gone, and the Even HaShtiyah stood alone in the Devir.',
        'Generations later the Chashmonaim purified the House. Their first Menorah was of iron plated with tin. When they could afford it they made one of silver, and then one of gold (Menachos 28b).',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'The House', value: '60 amos high and 60 wide', source: 'Ezra 6:3' },
        { label: 'Courses of the wall', value: 'Three of great stones to one of new wood', source: 'Ezra 6:4, with Rashi' },
        { label: 'Altar', value: 'Enlarged from 28 × 28 to 32 × 32 amos', source: 'Middos 3:1; Zevachim 61b' },
        { label: 'Even HaShtiyah', value: 'Three fingerbreadths above the floor', source: 'Yoma 5:2' },
        { label: 'Years before Herod’s dynasty', value: '317', source: 'Avodah Zarah 9a' },
      ] },
      { kind: 'text', heading: 'What is uncertain', paragraphs: [
        'The early boundaries of the courts are not known. The model borrows the court sizes that the Mishnah gives for the later building, and a plain wall around 500 × 500 amos. Herod’s retaining walls, the Royal Stoa and the marble colonnades are left out, because they did not exist yet.',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=bayis_sheni_ezra&walk=1', label: 'Walk through the early courts', note: 'On foot, at eye level.' },
        { href: '/?story=ezra_foundation', label: 'Weeping and shouting at the foundation', note: 'An animated story from Ezra 3.' },
        { href: '/?story=chanukah_menorah', label: 'The Chashmonaim and the Chanukah Menorah', note: 'An animated story of the purification of the House.' },
        { href: '/?story=ezra_water_gate_torah', label: 'Ezra reads the Torah at the Water Gate', note: 'An animated story from Nechemyah 8.' },
      ] },
    ],
    questions: [
      { question: 'Is Ezra’s Temple the same as the Second Temple?', answer: 'Yes. It is the first form of the Second Temple, from the return to Zion until Herod rebuilt it. The Gemara counts both together as 420 years (Yoma 9a).' },
      { question: 'Which Temple does the Chanukah story belong to?', answer: 'To this one. The Chashmonaim purified the Second Temple more than a century before Herod rebuilt it, so the model shows Chanukah here.' },
      { question: 'How tall was the Temple that the exiles built?', answer: 'The decree of Koresh in Ezra 6:3 gives sixty amos of height and sixty of width. That is 28.8 meters with an amah of 48 cm.' },
    ],
  },
  {
    path: '/first-temple',
    lang: 'en',
    name: 'The First Temple',
    title: 'First Temple in 3D: Solomon’s Temple, Bayis Rishon',
    description: 'Explore Solomon’s Temple in 3D from Melachim I 6–8 and Divrei HaYamim II: Yachin and Boaz, the Yam, the ten Menoros, the Devir and the great Cheruvim.',
    heading: 'The First Temple in 3D',
    lede: 'Shlomo HaMelech (King Solomon) began to build the First Beis HaMikdash in the year 2928. Melachim I 6–8 and Divrei HaYamim II 3–4 describe its stone, cedar and gold, and the model follows them measure by measure.',
    action: { href: '/?era=bayis_rishon', label: 'Open the First Temple' },
    about: ['First Temple', 'Solomon’s Temple', 'Bayis Rishon', 'King Solomon'],
    sections: [
      { kind: 'text', heading: 'The House that Shlomo built', paragraphs: [
        'The stones arrived already prepared, and no hammer or iron tool was heard in the House while it was built (Melachim I 6:7). How they were cut is disputed: with the Shamir, or with iron saws outside the site (Sotah 48b). Inside, cedar covered the stone and gold covered the cedar. Three storeys of side rooms, the Yatzi’a, wrapped the north, west and south.',
        'Two bronze pillars, Yachin and Boaz, were set up at the Ulam. In the court stood the Yam, a bronze basin ten amos across on twelve oxen, with ten wheeled stands for washing the offerings. Shlomo added ten Menoros and ten tables to the Menorah and the Shulchan of Moshe.',
        'In the Devir the Aron stood beneath two Cheruvim of olive wood covered with gold, each ten amos high. The House stood for 410 years (Yoma 9a).',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'The House', value: '60 × 20 × 30 amos', source: 'Melachim I 6:2' },
        { label: 'Ulam', value: '20 amos wide and 10 deep', source: 'Melachim I 6:3' },
        { label: 'Heichal', value: '40 amos long', source: 'Melachim I 6:17' },
        { label: 'Devir', value: '20 × 20 × 20 amos', source: 'Melachim I 6:20' },
        { label: 'Yachin and Boaz', value: '18 amos, with capitals of 5 amos', source: 'Melachim I 7:15–16' },
        { label: 'The Yam', value: '10 amos across and 5 high', source: 'Melachim I 7:23' },
        { label: 'Altar', value: '28 × 28 amos at the base, 10 high', source: 'Middos 3:1; Zevachim 59a, 61b' },
      ] },
      { kind: 'list', heading: 'Where the commentators differ', intro: 'You can switch each of these in the model.', items: [
        'Yachin and Boaz: in front of the Ulam (Malbim), or inside it (Rashi and Radak).',
        'The height of the Ulam: thirty amos like the House, or the 120 amos of Divrei HaYamim II 3:4.',
        'The ten tables and ten Menoros: all in use, or only those of Moshe (Menachos 98b–99a).',
        'The windows: open, narrow inside and wide outside, or closed with a clear pane (Metzudas David).',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=bayis_rishon&walk=1', label: 'Walk through the courts of Shlomo', note: 'On foot, at eye level.' },
        { href: '/?story=shlomo_dedication', label: 'The dedication of the First Temple', note: 'An animated story from Melachim I 8.' },
        { href: '/?story=yoshiyahu_aron', label: 'King Yoshiyahu hides the Aron', note: 'An animated story from Yoma 52b.' },
        { href: '/?source=broad_wall', label: 'Chizkiyahu’s Broad Wall', note: 'Archaeological context: a wall seven meters thick in the Jewish Quarter.' },
      ] },
    ],
    questions: [
      { question: 'How big was Solomon’s Temple?', answer: 'The House was sixty amos long, twenty wide and thirty high (Melachim I 6:2). With an amah of 48 cm that is 28.8 by 9.6 by 14.4 meters. The courts around it have no measure in Tanach.' },
      { question: 'What was inside the Holy of Holies?', answer: 'The Aron with the Luchos, beneath the wings of two great Cheruvim that Shlomo made. Each Cheruv had two wings of five amos, and together they reached from wall to wall (Melachim I 6:23–27).' },
      { question: 'What happened to the Ark of the Covenant?', answer: 'The Gemara brings that King Yoshiyahu hid it before the destruction (Yoma 52b). Another opinion there holds that it was taken to Bavel (Yoma 53b). The model can show both.' },
    ],
  },
  {
    path: '/mishkan',
    lang: 'en',
    name: 'The Mishkan',
    title: 'The Mishkan in 3D: the Tabernacle in the Wilderness',
    description: 'See the Mishkan (Tabernacle) in 3D, built from Terumah, Tetzaveh, Vayakhel and Pekudei with Rashi and Ramban: boards, curtains, Aron, Menorah and altar.',
    heading: 'The Mishkan in 3D',
    lede: 'The Mishkan is the Tabernacle that Moshe set up in the wilderness on the first of Nissan, in the second year after the Exodus. Terumah, Tetzaveh, Vayakhel and Pekudei give almost every part of it with its size and its material.',
    action: { href: '/?era=mishkan', label: 'Open the Mishkan' },
    about: ['Mishkan', 'Tabernacle', 'Shemos 25–40', 'Ohel Moed'],
    sections: [
      { kind: 'text', heading: 'A sanctuary that was carried', paragraphs: [
        'The Levi’im carried every board, socket, curtain and vessel from camp to camp. Forty-eight boards of acacia covered with gold stood in ninety-six silver sockets. Over them lay the woven curtains, the goat hair and the coverings of skins. The cloud rested above it by day, and fire by night (Shemos 40:38).',
        'Inside, the Paroches divided the Kodesh from the Kodesh HaKodashim. The Menorah stood on the south, the Shulchan on the north and the golden altar between them. The Aron stood behind the Paroches, beneath the Kapores and its two Cheruvim of beaten gold.',
        'The courtyard was enclosed by linen hangings five amos high. The copper altar and the Kiyor stood in it, open to the sky.',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'Courtyard', value: '100 × 50 amos (48 × 24 m)', source: 'Shemos 27:9–18' },
        { label: 'Ohel Moed', value: '30 × 10 × 10 amos', source: 'Shemos 26:15–30' },
        { label: 'Boards', value: '48, each 10 amos tall and 1½ wide', source: 'Shemos 26:16–25' },
        { label: 'Gate of the courtyard', value: 'A screen of 20 amos on the east', source: 'Shemos 27:16' },
        { label: 'Copper altar', value: '5 × 5 × 3 amos', source: COPPER_ALTAR_SOURCE },
        { label: 'Aron', value: '2½ × 1½ × 1½ amos', source: 'Shemos 25:10' },
        { label: 'Kiyor', value: 'The Torah gives no size', source: 'Shemos 30:18, with Rashi' },
      ] },
      { kind: 'list', heading: 'Where the sources differ', intro: 'You can switch each of these in the model.', items: [
        'The boards: one amah thick all the way up (Rabbi Nechemyah, Rashi), or narrowing to a fingerbreadth at the top (Rabbi Yehudah, Shabbos 98b).',
        'The height of the copper altar: three amos as written (Rabbi Yehudah), or ten (Rabbi Yose, Zevachim 59b). They differ on its base as well. Rabbi Yose takes the five amos as written. Rabbi Yehudah measures five from the middle to each side, which makes 10 × 10. The model keeps 5 × 5 for both heights.',
        'The Aron: one, or a second wooden one with the broken Luchos (Yerushalmi Shekalim 6:1).',
        'The screen of the courtyard: ten amos farther east, or in line with the hangings (Rashi).',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=mishkan&walk=1', label: 'Walk into the courtyard', note: 'On foot, at eye level.' },
        { href: '/?story=mishkan_betzalel', label: 'Betzalel builds the Mishkan', note: 'An animated story from Shemos.' },
        { href: '/?story=mishkan_eighth_day', label: 'The eighth day', note: 'Aharon’s blessing and the fire from Heaven, Vayikra 9.' },
        { href: '/?inspect=mishkan_bronze_altar', label: 'The copper altar up close', note: 'Turn it, and take it apart.' },
      ] },
    ],
    questions: [
      { question: 'What is the difference between the Mishkan and the Beis HaMikdash?', answer: 'The Mishkan was a sanctuary of boards and curtains that could be taken apart and carried. The Beis HaMikdash was a permanent building of stone in Jerusalem. Both had a courtyard with an altar, a Kodesh and a Kodesh HaKodashim.' },
      { question: 'How large was the Tabernacle?', answer: 'The tent was thirty amos long, ten wide and ten high. It stood in a courtyard of one hundred by fifty amos. With an amah of 48 cm the courtyard is 48 by 24 meters.' },
      { question: 'Can I use the model to teach the parshiyos of the Mishkan?', answer: 'Yes. It is free and needs no account. A classroom mode enlarges the text for a projector, and a source sheet can be printed for the lesson.' },
    ],
  },
  {
    path: '/shiloh',
    lang: 'en',
    name: 'Mishkan Shiloh',
    title: 'Mishkan Shiloh in 3D: the Stone House of the Tabernacle',
    description: 'Mishkan Shiloh in 3D, from Shmuel I and Zevachim 14: stone walls under the curtains of the Tabernacle, where Chanah prayed and Shmuel heard the call of Hashem.',
    heading: 'Mishkan Shiloh in 3D',
    lede: 'After the Jewish people entered the Land, the Mishkan came to rest in Shiloh, in the hills of Efraim. It stood there for 369 years, with walls of stone and the curtains of the wilderness as its roof.',
    action: { href: '/?era=shiloh', label: 'Open Mishkan Shiloh' },
    about: ['Mishkan Shiloh', 'Tabernacle at Shiloh', 'Shmuel I', 'Maseches Zevachim'],
    sections: [
      { kind: 'text', heading: 'A house and a tent', paragraphs: [
        'The verses call Shiloh both a house and a tent. The Mishnah explains that it had no ceiling: below was a house of stones, and above were the curtains (Zevachim 14:6). Rambam rules the same (Hilchos Beis HaBechirah 1:2).',
        'Yehoshua gathered the people there and divided the Land by lot (Yehoshua 18). In the days of Eli HaKohen, Chanah prayed at its doorway and was granted a son, Shmuel (Shmuel I 1). As a child he lay in Shiloh when Hashem first called him (Shmuel I 3).',
        'While Shiloh stood, offerings on private altars were forbidden. Kodshei kodashim were eaten inside the hangings, and kodashim kalim and maaser sheni wherever Shiloh could be seen (Zevachim 14:6). The period ended when the Aron was taken in battle and Eli died (Shmuel I 4).',
      ] },
      { kind: 'facts', heading: 'What the sources give', facts: [
        { label: 'Years', value: '369', source: 'Zevachim 118b' },
        { label: 'Walls', value: 'Stone below and curtains above', source: 'Zevachim 14:6' },
        { label: 'Plan in the model', value: '30 × 10 amos, as in the Mishkan', source: 'Shemos 26:15–30' },
        { label: 'Court in the model', value: '100 × 50 amos, inside a low stone wall', source: 'Shemos 27:9–18' },
        { label: 'Seat of Eli', value: 'By the doorpost', source: 'Shmuel I 1:9' },
      ] },
      { kind: 'text', heading: 'What is uncertain', paragraphs: [
        'No source gives the measures of the stone house, so the model keeps those of the Mishkan. The altar is disputed (Zevachim 61b). Rabbi Nasan says it was of copper, hollow and filled with stones, and Rabbi Eliezer ben Yaakov says it was of stone. Finds from the excavations at Tel Shiloh are shown separately, marked as archaeological context.',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=shiloh&walk=1', label: 'Walk up to the doorway', note: 'On foot, at eye level.' },
        { href: '/?story=chanah_shiloh', label: 'Chanah’s silent prayer', note: 'An animated story from Shmuel I 1.' },
        { href: '/?story=shmuel_shiloh_call', label: 'Shmuel hears the call of Hashem', note: 'An animated story from Shmuel I 3.' },
        { href: '/?story=yehoshua_shiloh_lots', label: 'Yehoshua divides the Land', note: 'An animated story from Yehoshua 18.' },
      ] },
    ],
    questions: [
      { question: 'How long did the Mishkan stand in Shiloh?', answer: 'For 369 years (Zevachim 118b). Before that it stood in Gilgal for fourteen years, while the Land was conquered and divided.' },
      { question: 'Was Shiloh a tent or a building?', answer: 'Both. Its walls were of stone and its roof was the curtains of the Mishkan, which is why the verses call it a house and also a tent.' },
      { question: 'Where is Shiloh?', answer: 'In the hills of Efraim, north of Beis El and east of the road that goes up to Shechem (Shoftim 21:19). The site is known today as Tel Shiloh.' },
    ],
  },
  {
    path: '/givon',
    lang: 'en',
    name: 'The Bamah at Givon',
    title: 'Givon in 3D: the Great Bamah before Solomon’s Temple',
    description: 'The Bamah Gedolah at Givon in 3D: the tent of Moshe and the altar of Betzalel, where King Solomon brought a thousand offerings and asked for wisdom.',
    heading: 'The Great Bamah at Givon in 3D',
    lede: 'Between Shiloh and the First Temple, the tent of Moshe and the copper altar of Betzalel stood at Givon, in the hills of Binyamin. It was called the Bamah Gedolah, the great altar of the people.',
    action: { href: '/?era=givon', label: 'Open Givon' },
    about: ['Givon', 'Bamah Gedolah', 'Gibeon', 'King Solomon'],
    sections: [
      { kind: 'text', heading: 'The altar without the Ark', paragraphs: [
        'After Shiloh the Mishkan stood at Nov, and after Nov it came to Givon. Together these lasted fifty-seven years (Zevachim 118b). The Yerushalmi divides them into thirteen and forty-four.',
        'The Aron was not there. In the first years of Givon it was still in Kiryat Ye’arim, where it had been brought after it came back from the Pelishtim (Shmuel I 7:1–2). It stayed there through the seven years that David reigned in Chevron (Zevachim 118b). David then moved it to the house of Oved Edom for three months, and from there to the tent that he pitched for it in Ir David, in Jerusalem (Shmuel II 6:2–17; Divrei HaYamim I 13:5–14).',
        'Tzadok and his fellow Kohanim offered the Tamid at Givon every morning and evening, and Heiman and Yedusun led the music (Divrei HaYamim I 16:39–42).',
        'Shlomo went to Givon at the start of his reign and brought a thousand offerings on its altar. Hashem appeared to him there in a dream at night, and he asked for an understanding heart to judge the people (Melachim I 3:4–15).',
      ] },
      { kind: 'facts', heading: 'What the sources give', facts: [
        { label: 'Nov and Givon together', value: '57 years', source: 'Zevachim 118b' },
        { label: 'Givon alone', value: '44 years', source: 'Yerushalmi Megillah, chapter 1' },
        { label: 'Tent', value: '30 × 10 × 10 amos, the tent of Moshe', source: 'Divrei HaYamim II 1:3; Shemos 26' },
        { label: 'Altar', value: '5 × 5 × 3 amos, made by Betzalel', source: `Divrei HaYamim II 1:5; ${COPPER_ALTAR_SOURCE}` },
        { label: 'Inner room', value: 'Empty', source: 'Divrei HaYamim II 1:4' },
      ] },
      { kind: 'text', heading: 'The law in those years', paragraphs: [
        'While the Mishkan stood at Nov and Givon, private altars were permitted again for certain offerings, and kodashim kalim could be eaten in all the towns of Israel (Zevachim 14:7). That permission ended for good when the House was built in Jerusalem (Zevachim 14:8).',
      ] },
      { kind: 'links', heading: 'See it in the model', links: [
        { href: '/?era=givon&walk=1', label: 'Walk around the great altar', note: 'On foot, at eye level.' },
        { href: '/?story=shlomo_givon_dream', label: 'Shlomo’s dream at Givon', note: 'An animated story from Melachim I 3.' },
        { href: '/?story=david_aron_jerusalem', label: 'David brings the Aron to Jerusalem', note: 'An animated story from Shmuel II 6.' },
        { href: '/?story=david_nov_lechem', label: 'David and the showbread at Nov', note: 'An animated story from Shmuel I 21.' },
      ] },
    ],
    questions: [
      { question: 'What was the Bamah Gedolah?', answer: 'The public altar of the whole people in the years when there was no permanent sanctuary. At Givon it was the copper altar that Betzalel made in the wilderness.' },
      { question: 'Why did King Solomon go to Givon?', answer: 'The Temple was not built yet, and the altar at Givon was the great one (Melachim I 3:4). He brought a thousand offerings on it, and that night asked Hashem for an understanding heart.' },
      { question: 'Where was the Ark while the altar was at Givon?', answer: 'It was never at Givon. In the first years, and while David reigned in Chevron, it was in Kiryat Ye’arim. It then stood for three months in the house of Oved Edom, until David brought it to the tent that he pitched for it in Ir David, in Jerusalem (Shmuel II 6). It stayed there until Shlomo brought it into the First Temple.' },
    ],
  },
  {
    path: '/vessels',
    lang: 'en',
    name: 'The sacred vessels',
    title: 'Temple Vessels in 3D: Ark, Menorah, Altar, Choshen',
    description: 'Turn and take apart the sacred vessels in 3D: the Ark of the Covenant, golden Menorah, Table of Showbread, altars, Paroches, Choshen and garments of the Kohen Gadol.',
    heading: 'The sacred vessels in 3D',
    lede: 'The Keilim are the vessels of the Mishkan and the Beis HaMikdash, and the Bigdei Kehunah are the garments of those who serve there. In the studio you can turn each one, take it apart and read its sources.',
    action: { href: '/?inspect=aron_habris', label: 'Open the vessels studio' },
    about: ['Ark of the Covenant', 'Menorah', 'Table of Showbread', 'Bigdei Kehunah', 'Temple vessels'],
    sections: [
      { kind: 'text', heading: 'From the Kodesh HaKodashim outward', paragraphs: [
        'The Aron stood alone in the innermost room, a chest of acacia between two of gold (Yoma 72b), with the Luchos inside and the Kapores above. In front of it hung the Paroches, woven from techeiles, argaman, tola’as shani and fine linen.',
        'In the Kodesh stood the Menorah on the south, beaten from a single piece of gold, and the Shulchan on the north with its twelve loaves. The golden altar for the Ketores stood between them, nearer to the entrance.',
        'Outside, in the court, were the Kiyor, where the Kohanim washed their hands and feet, and the Mizbeach HaOlah. The Kohen Gadol served in eight garments, and an ordinary Kohen in four.',
      ] },
      { kind: 'facts', heading: 'Measures', facts: [
        { label: 'Aron', value: '2½ × 1½ × 1½ amos', source: 'Shemos 25:10' },
        { label: 'Shulchan', value: '2 × 1 × 1½ amos', source: 'Shemos 25:23' },
        { label: 'Menorah', value: '18 tefachim high', source: 'Menachos 28b' },
        { label: 'Golden altar', value: '1 × 1 × 2 amos', source: 'Shemos 30:2' },
        { label: 'Altar of the Mishkan', value: '5 × 5 × 3 amos', source: COPPER_ALTAR_SOURCE },
        { label: 'Altar of the Second Temple', value: '32 × 32 amos at the base', source: 'Middos 3:1' },
        { label: 'Choshen', value: 'A span square, folded double, with twelve stones', source: 'Shemos 28:16–21' },
      ] },
      { kind: 'list', heading: 'Where the sources differ', intro: 'You can switch each of these in the studio or in the model.', items: [
        'The branches of the Menorah: straight (Rashi, and Rambam’s commentary on Menachos), or curved (Ibn Ezra, Maaseh Choshev).',
        'The showbread: like an open box (Rabbi Chanina), or like a rocking boat (Rabbi Yochanan, Menachos 94b).',
        'The poles of the Aron: along the short ends (Rashi), or along the long sides (Ramban).',
        'The bells of the Me’il: seventy-two, or thirty-six (Zevachim 88b).',
      ] },
      { kind: 'links', heading: 'Open a vessel', links: [
        { href: '/?inspect=menorah', label: 'Menorah' },
        { href: '/?inspect=shulchan', label: 'Shulchan and Lechem HaPanim' },
        { href: '/?inspect=mizbeach_hazahav', label: 'Mizbeach HaZahav, the golden altar' },
        { href: '/?inspect=mizbeach_haolah', label: 'Mizbeach HaOlah, the outer altar' },
        { href: '/?inspect=kiyor', label: 'Kiyor' },
        { href: '/?inspect=bigdei_kehunah', label: 'Bigdei Kehunah and the Choshen' },
        { href: '/?inspect=double_paroches', label: 'The two curtains of the Second Temple' },
      ] },
    ],
    questions: [
      { question: 'What did the Ark of the Covenant look like?', answer: 'A chest of acacia wood covered with gold inside and out, two and a half amos long and one and a half wide and high. On it lay the Kapores, with two Cheruvim of beaten gold whose wings spread above it (Shemos 25:10–20).' },
      { question: 'Were the branches of the Menorah straight or curved?', answer: 'There are two traditions. Rashi writes that the branches rose diagonally, and Rambam draws them straight in his commentary on Menachos. Ibn Ezra and Maaseh Choshev describe them as curved. The model shows both.' },
      { question: 'How many vessels can I open?', answer: `The studio holds ${CATALOG_COUNTS.vessels} items. Besides the vessels and the garments it has measures and instruments, and archaeological finds that are marked as such.` },
    ],
  },
  {
    path: '/avodah',
    lang: 'en',
    name: 'The Temple service',
    title: 'The Temple Service in 3D: Tamid, Yom Kippur, Festivals',
    description: 'Follow the Avodah of the Beis HaMikdash in 3D: the daily Tamid, the Yom Kippur service of the Kohen Gadol, Korban Pesach, Bikkurim and Simchas Beis HaSho’evah.',
    heading: 'The Temple service in 3D',
    lede: 'The Avodah is the service of the Kohanim, the Levi’im and the people in the Beis HaMikdash. The model plays it stage by stage, and each stage shows the passage in the Mishnah, the Gemara or Rambam that it follows.',
    action: { href: '/?seq=tamid', label: 'Watch the daily Tamid' },
    about: ['Avodah', 'Korban Tamid', 'Yom Kippur service', 'Pilgrimage festivals', 'Maseches Tamid'],
    sections: [
      { kind: 'text', heading: 'Every day', paragraphs: [
        'The day began before dawn. A Kohen chosen by lot cleared ashes from the altar, and the fires were built up again. Four lotteries each morning gave out the parts of the service (Yoma 2:1–4). Then came the morning Tamid, the cleaning of the Menorah, the Ketores on the golden altar, and Birchas Kohanim on the steps of the Ulam.',
        'When the wine was poured, the Levi’im sang the psalm of the day (Tamid 7:3–4). A second lamb was brought in the afternoon, and with it the service of the day closed (Bamidbar 28:3–8).',
      ] },
      { kind: 'text', heading: 'Yom Kippur', paragraphs: [
        'On Yom Kippur the whole service of the day was done by the Kohen Gadol. He immersed five times and washed his hands and feet ten times as he changed between the garments of gold and of white linen (Yoma 3:3). In white he entered the Kodesh HaKodashim, first with the Ketores and then for the sprinklings of the day (Yoma 5:1–4).',
      ] },
      { kind: 'list', heading: 'The year', items: [
        'Pesach: the Korban Pesach was brought in three groups while the Levi’im sang Hallel (Pesachim 5:5–7).',
        'Shavuos: the two loaves from the new wheat were waved (Vayikra 23:17), and the season of Bikkurim began (Bikkurim 1:3).',
        'Sukkos: water was poured on the altar, and the people rejoiced at Simchas Beis HaSho’evah (Sukkah 4:9, 5:1–4).',
        'Chanukah: the Chashmonaim purified the House and lit the Menorah again (Shabbos 21b).',
      ] },
      { kind: 'links', heading: 'Watch in the model', links: [
        { href: '/?seq=yom_kippur', label: 'The service of Yom Kippur' },
        { href: '/?event=pesach', label: 'Korban Pesach' },
        { href: '/?event=shavuos', label: 'Shavuos and Bikkurim' },
        { href: '/?event=sukkos', label: 'Sukkos and Simchas Beis HaSho’evah' },
        { href: '/?event=chanukah_kislev', label: 'Chanukah' },
        { href: '/?seq=korbanos', label: 'The offerings, one by one' },
        { href: '/?era=bayis_shlishi&live=1', label: 'The service at this hour' },
      ] },
    ],
    questions: [
      { question: 'What was the daily service in the Temple?', answer: 'The Korban Tamid, one lamb in the morning and one in the afternoon, together with the Ketores, the lighting of the Menorah, the blessing of the Kohanim and the song of the Levi’im. Maseches Tamid describes the morning in order.' },
      { question: 'What did the Kohen Gadol do on Yom Kippur?', answer: 'He performed the service of the day himself and entered the Kodesh HaKodashim. No one entered it for the Avodah at any other time (Keilim 1:9). When it needed repair, craftsmen were let down in boxes through openings in the upper floor, so that they would not feast their eyes on it (Middos 4:5). Maseches Yoma gives the order, and the model follows it stage by stage.' },
      { question: 'Is the model suitable for children and classrooms?', answer: 'Yes. The offerings are shown in a clean classroom view, unless you choose the realistic one. There are no advertisements and no account is needed.' },
    ],
  },
];

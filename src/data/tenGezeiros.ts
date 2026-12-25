/**
 * Primary-source catalog of the canonical Ten Special Enactments (עשרה דברים נאמרו בירושלים,
 * Bavli Bava Kamma 82b) and the closely related sanctity enactments of Jerusalem codified in
 * Rambam (Hilchos Beis HaBechirah 7:14), Tosefta (Bava Basra 1:11; Nega'im 6:2), Avos DeRabbi
 * Nasan 35, Bavli Yoma 12a, Mishnah Keilim 1:7, and Mishnah Shevuos 2:2.
 *
 * Shared by `src/builders/tenGezeiros.ts` and `src/builders/cityErasJerusalem.ts` so every
 * 3D urban & architectural demonstration stays synchronized with its primary Torah source
 * and era-appropriate world-metre coordinates.
 */
import type { TempleEraId } from './eras';

export type GezeirahLang = 'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es';
export type LocalizedText = Readonly<Record<GezeirahLang, string>>;

/** Canonical 10 items explicitly listed in Bavli Bava Kamma 82b ("עשרה דברים נאמרו בירושלים"). */
export type CanonicalGezeirahId =
  | 'no_permanent_sale'
  | 'no_eglah_arufah'
  | 'no_ir_hanidachas'
  | 'no_house_negaim'
  | 'no_overhanging_projections'
  | 'no_dunghills_inside_walls'
  | 'no_kilns_inside_walls'
  | 'no_gardens_except_ginas_veradim'
  | 'no_raising_chickens'
  | 'no_corpse_overnight';

/** Related Jerusalem sanctity enactments codified alongside them in Rambam 7:14, Tosefta & Avos DeRabbi Nasan 35. */
export type RelatedGezeirahId =
  | 'no_graves_except_david_chuldah'
  | 'no_transporting_bones'
  | 'no_metzora_ger_toshav_and_sanctity';

export type GezeirahId = CanonicalGezeirahId | RelatedGezeirahId;
export type GezeirahCategory = 'purity' | 'sanctity' | 'cleanliness' | 'hospitality';
export type GezeirahSourceList = 'bavli_bk_82b' | 'rambam_tosefta_arn';

export interface GezeirahCitation {
  readonly work: string;
  readonly ref: string;
}

export interface GezeirahSiteSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly yaw: number;
  readonly insideWalls: boolean;
  readonly eras: readonly TempleEraId[];
}

export interface TenGezeirahEntry {
  readonly id: GezeirahId;
  readonly order: number;
  readonly sourceList: GezeirahSourceList;
  readonly sourceId: 'ten_laws_jerusalem';
  readonly category: GezeirahCategory;
  readonly title: LocalizedText;
  readonly halachah: LocalizedText;
  readonly rationale: LocalizedText;
  readonly visualDemo: LocalizedText;
  readonly citations: readonly GezeirahCitation[];
  readonly eras: readonly TempleEraId[];
  /** Default world-metre anchor (Bayis Sheni when applicable). Use `gezeirahAnchorForEra()` for era-specific coordinates. */
  readonly worldPosM: readonly [x: number, z: number];
  /** Era-specific world-metre anchors so Bayis Rishon, Ezra, and Bayis Sheni each point to their own walled city/sites. */
  readonly eraAnchors: Readonly<Partial<Record<TempleEraId, readonly [x: number, z: number]>>>;
  readonly insideWalls: boolean;
  readonly siteIds: readonly string[];
}

/**
 * Exact world-metre anchors (matching `src/builders/tenGezeiros.ts` & `Plot` reservations
 * in `src/builders/cityErasJerusalem.ts`). Every intra-mural site lies strictly inside the
 * walled circuits of its active eras; every extra-mural site lies strictly outside all walls
 * and clear of historical siege lines.
 */
export const TEN_GEZEIROS_SITES = {
  ginasVeradim: {
    id: 'ginas_veradim',
    x: -36,
    z: 446,
    w: 13,
    d: 11,
    yaw: 0,
    insideWalls: true,
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
  },
  pottersKilnWest: {
    id: 'potters_kiln_west',
    x: -330,
    z: 558,
    w: 10,
    d: 10,
    yaw: 0.22,
    insideWalls: false,
    eras: ['bayis_rishon', 'bayis_sheni'],
  },
  pottersKilnCenter: {
    id: 'potters_kiln_center',
    x: -318,
    z: 552,
    w: 10,
    d: 10,
    yaw: -0.14,
    insideWalls: false,
    eras: ['bayis_rishon', 'bayis_sheni'],
  },
  pottersKilnEast: {
    id: 'potters_kiln_east',
    x: -308,
    z: 560,
    w: 10,
    d: 10,
    yaw: 0.35,
    insideWalls: false,
    eras: ['bayis_rishon', 'bayis_sheni'],
  },
  refuseTerraceSheni: {
    id: 'refuse_terrace_sheni',
    x: -82,
    z: 916,
    w: 14,
    d: 10,
    yaw: 0.12,
    insideWalls: false,
    eras: ['bayis_sheni'],
  },
  refuseTerraceRishon: {
    id: 'refuse_terrace_rishon',
    x: -26,
    z: 706,
    w: 12,
    d: 9,
    yaw: -0.1,
    insideWalls: false,
    eras: ['bayis_rishon'],
  },
  kivreiBeisDavid: {
    id: 'kivrei_beis_david',
    x: -30,
    z: 576,
    w: 12,
    d: 10,
    yaw: 0,
    insideWalls: true,
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
  },
  keverChuldah: {
    id: 'kever_chuldah',
    x: 18,
    z: 412,
    w: 10,
    d: 9,
    yaw: 0.18,
    insideWalls: true,
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
  },
  outerTombsKidron: {
    id: 'outer_tombs_kidron',
    x: 215,
    z: 355,
    w: 14,
    d: 10,
    yaw: -Math.PI / 2,
    insideWalls: false,
    eras: ['bayis_rishon', 'bayis_sheni'],
  },
  outerTombsHinnom: {
    id: 'outer_tombs_hinnom',
    x: -670,
    z: 330,
    w: 14,
    d: 10,
    yaw: 0.65,
    insideWalls: false,
    eras: ['bayis_rishon', 'bayis_sheni'],
  },
  outerTombsNorth: {
    id: 'outer_tombs_north',
    x: -110,
    z: -525,
    w: 14,
    d: 10,
    yaw: 0.1,
    insideWalls: false,
    eras: ['bayis_sheni'],
  },
  outerPoultryFarmstead: {
    id: 'outer_poultry_farmstead',
    x: -680,
    z: 285,
    w: 14,
    d: 12,
    yaw: 0.3,
    insideWalls: false,
    eras: ['bayis_sheni'],
  },
  // All three Olei Regel hospitality courtyards orient their open entrance (+Z) uphill westward (-PI/2)
  // with grounded threshold steps so pilgrims step directly off the lane with zero vertical drop.
  pilgrimCourtWestValley: {
    id: 'pilgrim_court_west_valley',
    x: -276,
    z: 44,
    w: 16,
    d: 14,
    yaw: -Math.PI / 2,
    insideWalls: true,
    eras: ['bayis_sheni'],
  },
  pilgrimCourtTyropoeonNorth: {
    id: 'pilgrim_court_tyropoeon_north',
    x: -336,
    z: -54,
    w: 16,
    d: 14,
    yaw: -Math.PI / 2,
    insideWalls: true,
    eras: ['bayis_sheni'],
  },
  pilgrimCourtWestQuarter: {
    id: 'pilgrim_court_west_quarter',
    x: -468,
    z: -68,
    w: 16,
    d: 14,
    yaw: -Math.PI / 2,
    insideWalls: true,
    eras: ['bayis_sheni'],
  },
} as const satisfies Record<string, GezeirahSiteSpec>;

/** Intra-mural sites whose footprints must be reserved before residential infill in an era. */
export function reservedIntraMuralGezeirosSites(era: TempleEraId): readonly GezeirahSiteSpec[] {
  return (Object.values(TEN_GEZEIROS_SITES) as readonly GezeirahSiteSpec[]).filter(
    (site) => site.insideWalls && site.eras.includes(era),
  );
}

/** Resolves the era-specific world-metre anchor for a Gezeirah entry. */
export function gezeirahAnchorForEra(
  entry: TenGezeirahEntry,
  era: TempleEraId,
): readonly [x: number, z: number] {
  return entry.eraAnchors[era] ?? entry.worldPosM;
}

/**
 * The canonical Ten Things stated concerning Jerusalem (עשרה דברים נאמרו בירושלים),
 * in the exact order of Bavli Bava Kamma 82b.
 */
export const TEN_GEZEIROS: readonly TenGezeirahEntry[] = [
  {
    id: 'no_permanent_sale',
    order: 1,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'hospitality',
    title: {
      en: 'Houses Are Not Sold in Perpetuity & Free Pilgrim Lodging',
      he: 'אין הבית חלוט בה ואין משכירין בה בתים לעולי רגל',
      yi: 'קיין הויז ווערט נישט חלוט אויף אייביק און מען פארדינגט נישט קיין דירות פאר עולי רגל',
      fr: 'Maisons jamais aliénées à perpétuité et accueil gratuit des pèlerins',
      ru: 'Дома не продаются навечно и паломников принимают бесплатно',
      es: 'Casas no vendidas a perpetuidad y alojamiento gratuito a los peregrinos',
    },
    halachah: {
      en: 'A house sold in Jerusalem does not become permanently alienated after one year (Vayikra 25:29–30; Bava Kamma 82b), and residents did not charge festival pilgrims (Olei Regel) rent for lodging (Yoma 12a).',
      he: 'אין הבית חלוט בירושלים לאחר שנה, ואין משכירין בה בתים ולא מיטות לעולי הרגל, לפי שלא נתחלקה ירושלים לשבטים והיא נחלת כל ישראל.',
      yi: 'א הויז אין ירושלים ווערט נישט חלוט נאך א יאר, און מען נעמט נישט קיין דירה געלט פון עולי רגל, ווייל ירושלים איז נישט צעטיילט געווארן צו קיין איין שבט.',
      fr: 'Une maison à Jérusalem n’est jamais aliénée définitivement après un an, et les habitants ne faisaient pas payer de loyer aux pèlerins des fêtes.',
      ru: 'Дом в Иерусалиме не переходит в вечное владение покупателя через год, а жители не брали платы за ночлег с паломников, приходивших на праздники.',
      es: 'Las casas en Jerusalén no pasan a propiedad perpetua al cabo de un año y los habitantes no cobraban alquiler a los peregrinos en las festividades.',
    },
    rationale: {
      en: 'Jerusalem was never apportioned to any single tribe; as the shared inheritance of all Israel, hosts welcomed Olei Regel freely into open courtyards, and pilgrims customarily left the hides of their festival offerings for their hosts (Yoma 12a).',
      he: 'לפי שלא נתחלקה ירושלים לשבטים והיא משותפת לכל ישראל; בעלי הבתים אירחו את עולי הרגל בחינם, ועולי הרגל הניחו להם את עורות קדשים.',
      yi: 'ווייל ירושלים איז נישט צעטיילט געווארן צו די שבטים און געהערט צו גאנץ כלל ישראל; בעלי בתים האבן אויפגענומען עולי רגל בחינם און די געסט האבן זיי איבערגעלאזט די עורות פון די קרבנות.',
      fr: 'Jérusalem n’appartenant à aucune tribu particulière, les habitants ouvraient leurs cours gratuitement aux pèlerins, qui leur laissaient les peaux de leurs offrandes (Yoma 12a).',
      ru: 'Иерусалим не был разделён между коленами и принадлежит всему Израилю; хозяева безвозмездно принимали паломников, а гости оставляли им шкуры праздничных жертв (Йома 12а).',
      es: 'Jerusalén no fue repartida entre las tribus y pertenece a todo Israel; los anfitriones acogían gratuitamente a los peregrinos, quienes les dejaban las pieles de sus ofrendas (Yomá 12a).',
    },
    visualDemo: {
      en: 'In Bayis Sheni, three open Olei Regel Pilgrim Hospitality Courtyards in the Tyropoeon and Western Quarters feature shaded stone colonnades, stone hospitality tables, water amphorae, and woven reed-mat resting alcoves.',
      he: 'בבית שני שלוש חצרות הכנסת אורחים לעולי רגל ברובעי הגיא והמערב מציגות אכסדראות אבן מוצלות, שולחנות אבן, כדי מים ומחצלות מנוחה.',
      yi: 'אין בית שני שטייען דריי עולי רגל הכנסת אורחים הויפן מיט שטיינערנע קאלאנאדן, שטיינערנע טישן, וואסער קריג און מאטעס צו רוען זיך.',
      fr: 'À l’époque du Second Temple, trois cours d’hospitalité dans les quartiers du Tyropœon et de l’Ouest offrent colonnades ombragées, tables de pierre, amphores d’eau et nattes tressées.',
      ru: 'В эпоху Второго Храма три гостевых двора для паломников в долине Тиропеон и Западном квартале оснащены тенистыми каменными колоннадами, столами, амфорами и циновками.',
      es: 'En el Segundo Templo, tres patios de hospitalidad en el valle de Tiropeón y el Barrio Occidental muestran columnatas sombreadas, mesas de piedra, ánforas de agua y esteras tejidas.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Bavli Yoma', ref: '12a' },
      { work: 'Vayikra', ref: '25:29–30' },
      { work: 'Avos DeRabbi Nasan', ref: '35' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.pilgrimCourtWestValley.x, TEN_GEZEIROS_SITES.pilgrimCourtWestValley.z],
    eraAnchors: {
      bayis_rishon: [-12, 430],
      bayis_sheni_ezra: [18, 300],
      bayis_sheni: [TEN_GEZEIROS_SITES.pilgrimCourtWestValley.x, TEN_GEZEIROS_SITES.pilgrimCourtWestValley.z],
    },
    insideWalls: true,
    siteIds: [
      TEN_GEZEIROS_SITES.pilgrimCourtWestValley.id,
      TEN_GEZEIROS_SITES.pilgrimCourtTyropoeonNorth.id,
      TEN_GEZEIROS_SITES.pilgrimCourtWestQuarter.id,
    ],
  },
  {
    id: 'no_eglah_arufah',
    order: 2,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'Jerusalem Does Not Bring an Eglah Arufah',
      he: 'אינה מביאה עגלה ערופה',
      yi: 'ירושלים ברענגט נישט קיין עגלה ערופה',
      fr: 'Jérusalem n’apporte pas la génisse à la nuque brisée (Eglah Arufah)',
      ru: 'Иерусалим не приносит эгла аруфа',
      es: 'Jerusalén no ofrece la becerra desnucada (Eglá Arufá)',
    },
    halachah: {
      en: 'Jerusalem is exempt from the law of the Eglah Arufah (the heifer whose neck is broken if a slain body is found outside a town, Devarim 21:1–9; Bava Kamma 82b; Sotah 45b).',
      he: 'ירושלים אינה מביאה עגלה ערופה ואינה נמדדת עם שאר ערי ארץ ישראל בדין חלל הנמצא באדמה.',
      yi: 'ירושלים ברענגט נישט קיין עגלה ערופה און מען מעסט נישט צו איר ווען מען געפינט א חלל אין פעלד.',
      fr: 'Jérusalem est exemptée du rite de la génisse à la nuque brisée (Devarim 21:1–9 ; Bava Kamma 82b ; Sotah 45b).',
      ru: 'На Иерусалим не распространяется закон об эгла аруфа (Дварим 21:1–9; Бава Кама 82б; Сота 45б).',
      es: 'Jerusalén está exenta de la ley de la Eglá Arufá (Devarim 21:1–9; Bavá Kamá 82b; Sotá 45b).',
    },
    rationale: {
      en: 'Scripture states "in the land which Hashem gives you to possess" (Devarim 21:1), applying only to cities apportioned to individual tribes; Jerusalem was never divided among the tribes (Bava Kamma 82b; Sotah 45b).',
      he: 'שנאמר "באדמה אשר ה׳ נתן לך לרשתה", וירושלים לא נתחלקה לשבטים אלא היא נחלת כלל ישראל.',
      yi: 'ווייל די תורה זאגט "לרשתה" אויף שטעט וואס זענען צעטיילט געווארן צו די שבטים, און ירושלים איז נישט צעטיילט געווארן צו קיין איין שבט.',
      fr: 'Le verset « pour la posséder en héritage » (Devarim 21:1) vise les cités partagées entre les tribus, ce qui exclut Jérusalem.',
      ru: 'Стих «во владение тебе» (Дварим 21:1) относится лишь к городам, распределённым по коленам, тогда как Иерусалим не был разделён.',
      es: 'El versículo «para poseerla» (Devarim 21:1) se refiere a las ciudades repartidas entre las tribus, excluyendo a Jerusalén.',
    },
    visualDemo: {
      en: 'The surrounding valleys outside the consecrated municipal boundary illustrate Jerusalem’s distinct non-tribal halachic status shared equally by all Israel.',
      he: 'הגיאיות המקיפים את גבול העיר המקודשת ממחישים את מעמדה המיוחד של ירושלים שאינה שייכת לשבט יחיד.',
      yi: 'די טאלן ארום דער מקודשדיקער שטאט צייגן דעם באזונדערן דין פון ירושלים וואס געהערט צו אלע שבטים צוזאמען.',
      fr: 'Les vallées entourant le périmètre consacré rappellent le statut unique de Jérusalem, bien commun de toutes les tribus.',
      ru: 'Окружающие долины за пределами освящённой черты города подчёркивают особый общеизраильский статус Иерусалима.',
      es: 'Los valles que rodean el perímetro consagrado ilustran el estatus singular de Jerusalén como herencia común de todo Israel.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Bavli Sotah', ref: '45b' },
      { work: 'Devarim', ref: '21:1–9' },
      { work: 'Rambam, Hilchos Rotzei’ach', ref: '9:4' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [120, 395],
    eraAnchors: {
      bayis_rishon: [95, 445],
      bayis_sheni_ezra: [88, 390],
      bayis_sheni: [120, 395],
    },
    insideWalls: false,
    siteIds: [],
  },
  {
    id: 'no_ir_hanidachas',
    order: 3,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'Jerusalem Cannot Become an Ir HaNidachas',
      he: 'אינה נעשית עיר הנדחת',
      yi: 'ירושלים ווערט נישט קיין עיר הנדחת',
      fr: 'Jérusalem ne peut devenir une ville subvertie (Ir HaNidachas)',
      ru: 'Иерусалим не может стать ир ха-нидахат',
      es: 'Jerusalén no puede convertirse en una Ir HaNidajat',
    },
    halachah: {
      en: 'Jerusalem can never be adjudicated or destroyed under the laws of an Ir HaNidachas (subverted city, Devarim 13:13–19; Bava Kamma 82b).',
      he: 'אין ירושלים נעשית עיר הנדחת לעולם, ואינה נידונת בדין שריפת העיר ורכוש יושביה.',
      yi: 'ירושלים קען קיינמאל נישט ווערן קיין עיר הנדחת און ווערט נישט געמשפט מיטן דין פון עיר הנדחת.',
      fr: 'Jérusalem ne peut jamais être condamnée selon les lois d’une ville subvertie (Devarim 13:13–19 ; Bava Kamma 82b).',
      ru: 'Иерусалим никогда не может быть осуждён по законам совращённого города (ир ха-нидахат; Дварим 13:13–19; Бава Кама 82б).',
      es: 'Jerusalén nunca puede ser juzgada ni destruida bajo las leyes de una ciudad subvertida (Devarim 13:13–19; Bavá Kamá 82b).',
    },
    rationale: {
      en: 'The verse specifies "in one of your cities" (Devarim 13:13), referring to cities divided among the tribes, whereas Jerusalem belongs collectively to all Israel and was chosen as the eternal site of the Beis HaMikdash (Bava Kamma 82b; Rambam, Avodas Kochavim 4:4).',
      he: 'שנאמר "באחת עריך" — ערים שנתחלקו לשבטים, וירושלים לא נתחלקה לשבטים ונבחרה למקום המקדש.',
      yi: 'ווייל די תורה זאגט "באחת עריך" אויף שטעט פון די שבטים, און ירושלים איז נישט צעטיילט געווארן צו קיין שבט.',
      fr: 'L’expression « dans l’une de tes villes » (Devarim 13:13) désigne les villes tribales, excluant Jérusalem, bien commun de tout Israël.',
      ru: 'Слова «в одном из городов твоих» (Дварим 13:13) относятся к уделам колен, но не к Иерусалиму, избранному для Храма.',
      es: 'La frase «en una de tus ciudades» (Devarim 13:13) alude a ciudades tribales y excluye a Jerusalén, sede del Santuario.',
    },
    visualDemo: {
      en: 'The civic quarters rising around Har HaBayis depict the enduring consecrated capital shared by all twelve tribes of Israel.',
      he: 'רובעי ירושלים המקיפים את הר הבית ממחישים את העיר המקודשת המשותפת לכל שבטי ישראל.',
      yi: 'די קווארטאלן פון ירושלים ארום הר הבית צייגן די הייליקע שטאט וואס געהערט צו אלע צוועלף שבטים.',
      fr: 'Les quartiers entourant le Mont du Temple figurent la capitale consacrée partagée par les douze tribus.',
      ru: 'Кварталы вокруг Храмовой горы воплощают освящённую столицу, общую для всех двенадцати колен Израиля.',
      es: 'Los barrios que rodean el Monte del Templo representan la capital consagrada compartida por las doce tribus.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Devarim', ref: '13:13–19' },
      { work: 'Rambam, Hilchos Avodas Kochavim', ref: '4:4' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-310, 180],
    eraAnchors: {
      bayis_rishon: [-22, 470],
      bayis_sheni_ezra: [14, 315],
      bayis_sheni: [-310, 180],
    },
    insideWalls: true,
    siteIds: [],
  },
  {
    id: 'no_house_negaim',
    order: 4,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'Houses in Jerusalem Do Not Contract Tzara’as HaBayis',
      he: 'אינה מטמאה בנגעי בתים',
      yi: 'הייזער אין ירושלים ווערן נישט טמא מיט נגעי בתים',
      fr: 'Les maisons de Jérusalem ne contractent pas la lèpre des murs (Nega’im)',
      ru: 'Дома в Иерусалиме не подвержены язве стен (негаим)',
      es: 'Las casas en Jerusalén no contraen tzaraat en sus muros',
    },
    halachah: {
      en: 'Residential stone houses within Jerusalem do not contract ritual impurity from house afflictions (tzara’as habayis, Vayikra 14:34; Bava Kamma 82b; Yoma 12a).',
      he: 'אין בתי ירושלים מטמאין בנגעי בתים ואין נותצין אותם משום נגע צרעת.',
      yi: 'די הייזער אין ירושלים ווערן נישט טמא מיט נגעי בתים און מען צעברעכט זיי נישט צוליב נגעים.',
      fr: 'Les maisons situées dans Jérusalem ne contractent pas l’impureté des taches murales (Vayikra 14:34 ; Bava Kamma 82b ; Yoma 12a).',
      ru: 'Жилые дома в Иерусалиме не становятся нечистыми от язв на стенах (Ваикра 14:34; Бава Кама 82б; Йома 12а).',
      es: 'Las casas de Jerusalén no contraen impureza ritual por aflicciones en sus muros (Vayikrá 14:34; Bavá Kamá 82b; Yomá 12a).',
    },
    rationale: {
      en: 'The Torah applies house nega’im to "a house in the land of your tribal possession" (Vayikra 14:34); because Jerusalem was not apportioned to any single tribe, its homes remain immune (Bava Kamma 82b; Rambam, Tumas Tzara’as 14:11).',
      he: 'שנאמר "בבית ארץ אחזתכם", וירושלים לא נתחלקה לשבטים ואין בה אחוזת שבט יחיד.',
      yi: 'ווייל די תורה זאגט "בבית ארץ אחזתכם" אויף א שבטס נחלה, און ירושלים איז נישט צעטיילט געווארן צו קיין איין שבט.',
      fr: 'La Torah limite cette loi à « une maison du pays de votre possession » (Vayikra 14:34), excluant Jérusalem non partagée entre les tribus.',
      ru: 'Тора связывает этот закон с «домом в земле вашего удела» (Ваикра 14:34), а Иерусалим не принадлежал отдельному колену.',
      es: 'La Torá restringe esta ley a «una casa en la tierra de vuestra posesión» (Vayikrá 14:34), excluyendo a Jerusalén.',
    },
    visualDemo: {
      en: 'The unbroken pale limestone residential quarters of Ir David, the Mishneh, and the Upper and Lower Cities reflect houses standing outside tribal property alienation.',
      he: 'בתי האבן של עיר דוד, המשנה והעיר העליונה והתחתונה מדגימים את שכונות המגורים של עיר הקודש.',
      yi: 'די שטיינערנע וווינונג קווארטאלן פון עיר דוד און ירושלים צייגן די הייזער פון דער הייליקער שטאט.',
      fr: 'Les quartiers de pierre calcaire de la Cité de David et des villes Haute et Basse illustrent cet habitat consacré.',
      ru: 'Жилые кварталы из светлого известняка в Граде Давида, Верхнем и Нижнем городе отражают особый статус жилищ столицы.',
      es: 'Los barrios residenciales de piedra caliza de la Ciudad de David y las ciudades Alta y Baja reflejan este estatus especial.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Bavli Yoma', ref: '12a' },
      { work: 'Vayikra', ref: '14:34' },
      { work: 'Rambam, Hilchos Tumas Tzara’as', ref: '14:11' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-320, 260],
    eraAnchors: {
      bayis_rishon: [-30, 505],
      bayis_sheni_ezra: [22, 330],
      bayis_sheni: [-320, 260],
    },
    insideWalls: true,
    siteIds: [],
  },
  {
    id: 'no_overhanging_projections',
    order: 5,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Overhanging Ledges or Projections Over Public Streets',
      he: 'אין מוציאין בה זיזין וגזוזטראות לרשות הרבים',
      yi: 'מען שטעקט נישט ארויס אין איר קיין זיזין און גזוזטראות איבער רשות הרבים',
      fr: 'Aucune corniche ni saillie en surplomb sur la voie publique',
      ru: 'Запрет выступающих карнизов и навесов над улицами',
      es: 'Sin cornisas ni voladizos sobresaliendo sobre la vía pública',
    },
    halachah: {
      en: 'No projecting beams, ledges, or upper-story projections (zizin u’gezuztra’os) could be extended outward over the public streets of Jerusalem (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14).',
      he: 'אין מוציאין בירושלים זיזין וגזוזטראות לרשות הרבים, לשמירת שלום העוברים וטהרת הדרך.',
      yi: 'מען שטעקט נישט ארויס אין ירושלים קיין זיזין און גזוזטראות איבער רשות הרבים, צוליב היזק און צוליב אהל הטומאה.',
      fr: 'Aucune poutre, corniche ni saillie (zizin ou gezuztra’os) ne pouvait être prolongée au-dessus de la voie publique à Jérusalem.',
      ru: 'В Иерусалиме запрещалось выводить балки, карнизы и выступающие галереи (зизин и гзузтраот) над общественной улицей.',
      es: 'No se permitía extender vigas, cornisas ni salientes (zizín y gezuztraot) sobre las calles públicas de Jerusalén.',
    },
    rationale: {
      en: 'Protects crowded festival pilgrims both from physical injury and obstruction in the street (Bava Kamma 82b) and from an overhang forming a roofed shelter (ohel) that transmits corpse impurity to pure passersby (Rambam, Beis HaBechirah 7:14).',
      he: 'מפני היזק הרבים ברחובות הצפופים בעולי הרגל (בבא קמא פב ע״ב), ומפני אהל הטומאה העלול להאהיל על העוברים בדרכם למקדש (רמב״ם בית הבחירה ז:יד).',
      yi: 'כדי נישט צו מאכן קיין היזק פאר די מענטשן אויף דער גאס (בבא קמא פב ע״ב), און צוליב אהל הטומאה וואס קען מאכן טמא די עולי רגל (רמב״ם בית הבחירה ז:יד).',
      fr: 'Protège les pèlerins à la fois contre les blessures et obstacles dans les rues encombrées (Bava Kamma 82b) et contre la propagation d’impureté sous un surplomb (Rambam 7:14).',
      ru: 'Оберегает паломников как от травм и помех на оживлённых улицах (Бава Кама 82б), так и от передачи нечистоты под навесом — оэль ха-тума (Рамбам 7:14).',
      es: 'Protege a los peregrinos tanto de lesiones u obstáculos en la vía pública (Bavá Kamá 82b) como de la transmisión de impureza bajo un techo saliente (Rambám 7:14).',
    },
    visualDemo: {
      en: 'Every modeled house, mansion, and courtyard facade across the ancient quarters keeps flush vertical limestone street fronts with zero street projections and roof trim kept strictly within 7 cm.',
      he: 'כל בתי המגורים והאחוזות במודל שומרים על חזיתות אבן ישרות לרחוב ללא גזוזטראות ובליטות מעל הדרך.',
      yi: 'אלע הייזער און חצרות אין מאדעל האבן גלייכע שטיינערנע ווענט צו דער גאס אן ארויסשטעקנדיקע זיזין און גזוזטראות.',
      fr: 'Chaque maison et demeure modélisée présente des façades verticales alignées sur la rue, sans aucune saillie ni balcon.',
      ru: 'Все дома и особняки в модели имеют отвесные известняковые фасады вдоль улиц, без выступающих галерей и навесов.',
      es: 'Todas las casas y mansiones del modelo mantienen fachadas verticales lisas hacia la calle, sin salientes ni voladizos.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-258, 0],
    eraAnchors: {
      bayis_rishon: [-10, 460],
      bayis_sheni_ezra: [12, 310],
      bayis_sheni: [-258, 0],
    },
    insideWalls: true,
    siteIds: [],
  },
  {
    id: 'no_dunghills_inside_walls',
    order: 6,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Dunghills or Refuse Heaps Inside Jerusalem',
      he: 'אין עושין בה אשפות מפני השרצים',
      yi: 'מען מאכט נישט אין איר קיין מיסט קופעס צוליב שרצים',
      fr: 'Aucun tas d’ordures ni fumier dans Jérusalem',
      ru: 'Запрет мусорных куч внутри Иерусалима',
      es: 'Sin muladares ni vertederos dentro de Jerusalén',
    },
    halachah: {
      en: 'No refuse heaps or dunghills were allowed inside Jerusalem; its public streets were swept daily and waste was carried out beyond the Dung Gate (Sha’ar HaAshpos).',
      he: 'אין עושין בירושלים אשפות; שווקי העיר היו מתכבדים בכל יום, והפסולת הוצאה אל מחוץ לשער האשפות.',
      yi: 'מען מאכט נישט אין ירושלים קיין מיסט קופעס; די גאסן זענען געקערט געווארן יעדן טאג און מען האט אלץ ארויסגעטראגן מחוץ שער האשפות.',
      fr: 'Aucun tas de détritus n’était toléré dans Jérusalem ; ses rues étaient balayées chaque jour et les déchets évacués hors de la Porte des Ordures.',
      ru: 'В Иерусалиме запрещалось устраивать мусорные кучи; улицы ежедневно подметали, а отходы выносили за пределы Мусорных ворот (Шаар ха-Ашпот).',
      es: 'No se permitían muladares dentro de Jerusalén; sus calles se barrían diariamente y los desechos se sacaban más allá de la Puerta del Muladar.',
    },
    rationale: {
      en: 'Refuse heaps harbor dead creeping creatures (sheratzim) that impart ritual impurity to consecrated Temple foods and terumah eaten across the city (Bava Kamma 82b).',
      he: 'מפני השרצים המצויים באשפות ומטמאים את הקדשים והתרומות הנאכלים בעיר.',
      yi: 'צוליב די שרצים וואס וואקסן אין מיסט קופעס און מאכן טמא די קדשים וואס מען עסט אין שטאט.',
      fr: 'Les détritus abritent des reptiles impurs susceptibles de rendre impurs les aliments sacrés consommés dans la ville.',
      ru: 'В мусорных кучах заводятся мелкие ползучие существа (шрацим), оскверняющие святые приношения, которые ели в городе.',
      es: 'Los vertederos albergan pequeños animales impuros que contaminan las ofrendas sagradas consumidas en la ciudad.',
    },
    visualDemo: {
      en: 'Clean stone-paved streets inside the city contrast with an interpretive extra-mural stone refuse chute and stepped collection terrace strictly outside the southern Dung Gate of each era.',
      he: 'רחובות אבן נקיים בתוך העיר עומדים מול מדרגת פינוי חיצונית משוערת מחוץ לשער האשפות בדרום העיר בכל תקופה.',
      yi: 'ריינע שטיינערנע גאסן אינעווייניק שטייען קעגן א משוערדיקן שטיינערנעם אראפגאנג מחוץ שער האשפות אויפן דרום טאל.',
      fr: 'Les rues pavées impeccables contrastent avec une terrasse de collecte reconstituée située strictement hors de la Porte des Ordures au sud de chaque époque.',
      ru: 'Чистые мощёные улицы внутри города контрастируют с реконструированной каменной террасой сброса, вынесенной строго за Мусорные ворота каждой эпохи.',
      es: 'Las calles empedradas limpias intramuros contrastan con una terraza de descarga reconstruida estrictamente fuera de la Puerta del Muladar de cada época.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Nechemyah', ref: '3:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.refuseTerraceSheni.x, TEN_GEZEIROS_SITES.refuseTerraceSheni.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.refuseTerraceRishon.x, TEN_GEZEIROS_SITES.refuseTerraceRishon.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.refuseTerraceSheni.x, TEN_GEZEIROS_SITES.refuseTerraceSheni.z],
    },
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.refuseTerraceSheni.id, TEN_GEZEIROS_SITES.refuseTerraceRishon.id],
  },
  {
    id: 'no_kilns_inside_walls',
    order: 7,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'cleanliness',
    title: {
      en: 'No Potter’s or Lime Kilns Inside Jerusalem',
      he: 'אין עושין בה כבשונות מפני העשן',
      yi: 'מען מאכט נישט אין איר קיין קאלך און טעפער אויוונס צוליב רויך',
      fr: 'Aucun four à poterie ni four à chaux dans la ville',
      ru: 'Запрет гончарных и известковых печей внутри города',
      es: 'Sin hornos de alfarería ni de cal dentro de Jerusalén',
    },
    halachah: {
      en: 'No pottery kilns or lime furnaces could be built inside Jerusalem; all firing workshops were situated outside the consecrated city boundary.',
      he: 'אין עושין בירושלים כבשונות של סיד או של כלי חרס, וכל בתי היוצר הורחקו מחוץ לעיר.',
      yi: 'מען מאכט נישט אין ירושלים קיין קאלך אדער טעפער אויוונס; אלע טעפער ווארשטאטן זענען געווען מחוץ דער שטאט.',
      fr: 'Aucun four de potier ni four à chaux ne pouvait être érigé dans Jérusalem ; tous les ateliers de cuisson se tenaient hors des remparts.',
      ru: 'Внутри Иерусалима нельзя было строить гончарные и известковые печи — все обжиговые мастерские выносились за пределы города.',
      es: 'No se podían construir hornos de cerámica ni de cal dentro de Jerusalén; todos los talleres de cocción se ubicaban fuera de la ciudad.',
    },
    rationale: {
      en: 'Thick kiln smoke blackens the pale white Jerusalem limestone walls and mars the dignity and splendor of the Holy City and the Sanctuary (Bava Kamma 82b).',
      he: 'מפני העשן המשחיר את חומות האבן הלבנות של ירושלים ופוגם בנוי העיר הקדושה והמקדש.',
      yi: 'צוליב דעם רויך וואס מאכט שווארץ די ווייסע שטיינערנע מויערן פון ירושלים און פארדארבט די שיינקייט פון דער הייליקער שטאט.',
      fr: 'La fumée épaisse noircit les murs de calcaire blanc de Jérusalem et ternit la splendeur de la Ville Sainte et du Sanctuaire.',
      ru: 'Густой дым коптит светлые известняковые стены Иерусалима и нарушает чистоту и величие Святого города и Храма.',
      es: 'El humo denso ennegrece los muros de piedra caliza blanca de Jerusalén y desmerece el esplendor de la Ciudad Santa y el Santuario.',
    },
    visualDemo: {
      en: 'Zero kilns stand inside the walls; an interpretive extra-mural Potter’s Kiln Quarter with domed stone furnaces, stacked terracotta jars, and faint smoke plumes sits outside in the southern Hinnom valley.',
      he: 'אין כבשונות בתוך החומות; רובע יוצרים חיצוני משוער ובו כבשוני אבן קמורים, כדי חרס ועשן קל ממוקם מחוץ לחומה בגיא בן הנם.',
      yi: 'קיין אויוונס שטייען נישט אינעווייניק פון די מויערן; א משוערדיקער טעפער פערטל מיט שטיינערנע אויוונס, טעפ און דינעם רויך שטייט מחוץ דער מויער אין גיא בן הנם.',
      fr: 'Aucun four n’existe dans la ville ; un quartier de potiers extra-muros reconstitué aux fours voûtés et jarres en terre cuite s’étend hors des remparts dans la vallée de Hinnom.',
      ru: 'Внутри стен печей нет; за южной стеной в долине Хинном показан реконструированный квартал гончаров с купольными каменными печами, глиняными сосудами и лёгкими струйками дыма.',
      es: 'No hay hornos intramuros; un barrio alfarero extramuros reconstruido con hornos abovedados de piedra, vasijas de barro y leves columnas de humo se sitúa fuera en el valle de Hinom.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.pottersKilnCenter.x, TEN_GEZEIROS_SITES.pottersKilnCenter.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.pottersKilnCenter.x, TEN_GEZEIROS_SITES.pottersKilnCenter.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.pottersKilnCenter.x, TEN_GEZEIROS_SITES.pottersKilnCenter.z],
    },
    insideWalls: false,
    siteIds: [
      TEN_GEZEIROS_SITES.pottersKilnWest.id,
      TEN_GEZEIROS_SITES.pottersKilnCenter.id,
      TEN_GEZEIROS_SITES.pottersKilnEast.id,
    ],
  },
  {
    id: 'no_gardens_except_ginas_veradim',
    order: 8,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'cleanliness',
    title: {
      en: 'No Gardens or Orchards Except the Rose Garden (Ginas Veradim)',
      he: 'אין עושין בה גנות ופרדסים חוץ מגנת ורדים',
      yi: 'מען מאכט נישט אין איר קיין גערטנער און פרדסים אחוץ גנת ורדים',
      fr: 'Aucun jardin ni verger sauf la Roseraie (Ginas Veradim)',
      ru: 'Запрет садов и рощ внутри стен, кроме Розового сада (Гинат Врадим)',
      es: 'Sin jardines ni huertos salvo el Jardín de Rosas (Ginas Veradim)',
    },
    halachah: {
      en: 'No gardens, orchards, or planted trees were permitted inside Jerusalem, except the historic Rose Garden (Ginas Veradim) established from the days of the early prophets.',
      he: 'אין עושין בירושלים גנות ופרדסים ואין נוטעין בה אילנות, חוץ מגנת ורדים שהיתה בה מימות נביאים הראשונים.',
      yi: 'מען מאכט נישט אין ירושלים קיין גערטנער און פרדסים און מען פלאנצט נישט קיין ביימער, אחוץ די גנת ורדים וואס איז געווען פון די צייטן פון די נביאים הראשונים.',
      fr: 'Aucun jardin, verger ni arbre planté n’était permis dans Jérusalem, hormis l’antique Roseraie (Ginas Veradim) datant des premiers prophètes.',
      ru: 'Внутри Иерусалима запрещалось разбивать сады и рощи и сажать деревья, за исключением исторического Розового сада (Гинат Врадим), существовавшего со времён первых пророков.',
      es: 'No se permitían jardines, huertos ni árboles plantados dentro de Jerusalén, salvo el antiguo Jardín de Rosas (Ginas Veradim) que existía desde los días de los primeros profetas.',
    },
    rationale: {
      en: 'Decaying vegetation, fertilizer, and fallen produce generate foul odors and attract impurity-bearing creeping creatures; the Rose Garden alone remained for its fragrance and incense preparation (Bava Kamma 82b; Radvaz on Beis HaBechirah 7:14).',
      he: 'מפני הסרחון שנוצר מעשבים נרקבים וזבל, ומפני חשש שרצים; גנת הורדים נשארה לריח טוב ולצורך הקטורת (רדב״ז בית הבחירה ז:יד).',
      yi: 'צוליב דעם שלעכטן ריח פון פארפוילטע גראזן און מיסט, און צוליב שרצים; נאר די גנת ורדים איז געבליבן פאר א גוטן ריח און פאר קטורת.',
      fr: 'La végétation en décomposition et le fumier provoquent des odeurs impures et attirent des reptiles ; seule la Roseraie fut conservée pour son parfum et l’encens.',
      ru: 'Гниющая зелень и удобрения вызывают зловоние и привлекают нечистых ползучих существ; лишь Розовый сад был сохранён ради благоухания и воскурений.',
      es: 'La vegetación en descomposición y el abono producen malos olores y atraen insectos impuros; solo el Jardín de Rosas permaneció por su fragancia y para el incienso.',
    },
    visualDemo: {
      en: 'Zero trees or orchards stand inside the walled quarters; a single modest terraced limestone enclosure (interpretive placement) with an irrigation channel and rose shrubs depicts Ginas Veradim on the Ir David ridge.',
      he: 'אין אילנות או גנות בתוך החומות; מתחם אבן מדורג וצנוע (מיקום משוער) עם תעלת השקיה ושיחי ורדים מדגים את גנת ורדים בעיר דוד.',
      yi: 'קיין ביימער אדער גערטנער שטייען נישט אינעווייניק פון די מויערן; א באשיידענער שטיינערנער גארטן (משוערדיקער פלאץ) מיט א וואסער קאנאל און רויזן צייגט גנת ורדים אין עיר דוד.',
      fr: 'Aucun arbre ne pousse intra-muros ; un modeste enclos de pierre en terrasses (emplacement estimé) avec rigole d’irrigation et rosiers figure Ginas Veradim sur la crête de la Cité de David.',
      ru: 'Внутри стен нет ни одного дерева или сада; скромный каменный террасный участок (предположительное расположение) с водным каналом и розовыми кустами в Граде Давида изображает Гинат Врадим.',
      es: 'No hay árboles ni huertos intramuros; un modesto recinto de piedra en terrazas (ubicación estimada) con canal de riego y rosales representa Ginas Veradim en la Ciudad de David.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Radvaz on Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.ginasVeradim.x, TEN_GEZEIROS_SITES.ginasVeradim.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.ginasVeradim.x, TEN_GEZEIROS_SITES.ginasVeradim.z],
      bayis_sheni_ezra: [TEN_GEZEIROS_SITES.ginasVeradim.x, TEN_GEZEIROS_SITES.ginasVeradim.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.ginasVeradim.x, TEN_GEZEIROS_SITES.ginasVeradim.z],
    },
    insideWalls: true,
    siteIds: [TEN_GEZEIROS_SITES.ginasVeradim.id],
  },
  {
    id: 'no_raising_chickens',
    order: 9,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Raising Chickens Inside Jerusalem',
      he: 'אין מגדלין בה תרנגולין מפני הקדשים',
      yi: 'מען האדעוועט נישט אין איר קיין הינער צוליב קדשים',
      fr: 'Interdiction d’élever des volailles dans Jérusalem',
      ru: 'Запрет разведения кур в Иерусалиме',
      es: 'Prohibición de criar gallinas dentro de Jerusalén',
    },
    halachah: {
      en: 'Poultry may not be raised inside Jerusalem because of sacred offerings (kodashim), and Kohanim may not raise chickens anywhere in the Land of Israel because of terumah and ritual purity (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14).',
      he: 'אין מגדלין תרנגולין בירושלים מפני הקדשים, וכן אין הכהנים מגדלין תרנגולין בכל ארץ ישראל מפני הטהרות והתרומה.',
      yi: 'מען האדעוועט נישט קיין הינער אין ירושלים צוליב די קדשים, און כהנים טארן נישט האדעווען קיין הינער אין גאנץ ארץ ישראל צוליב טהרות און תרומה.',
      fr: 'Il est interdit d’élever des poules dans Jérusalem à cause des offrandes consacrées, et aux Cohanim dans toute la Terre d’Israël pour préserver la pureté rituelle.',
      ru: 'В Иерусалиме запрещено разводить кур ради чистоты святых приношений (кодашим), а коэнам запрещено разводить их по всей Земле Израиля ради чистоты трумы и тахарот.',
      es: 'No se pueden criar gallinas dentro de Jerusalén por la pureza de las ofrendas sagradas (kodashim), y los Cohanim tampoco pueden criarlas en toda la Tierra de Israel por la pureza ritual y la terumá.',
    },
    rationale: {
      en: 'Chickens scratch through dirt and refuse and peck up dead creeping creatures (sheratzim), carrying impurity onto sacred sacrificial meat (kodashim) eaten in Jerusalem and onto Kohanim’s pure foods (Bava Kamma 82b).',
      he: 'מפני שהתרנגולין מנקרין באשפה ועלולים להביא שרץ ולטמא את בשר הקדשים הנאכל בירושלים ואת טהרות הכהנים.',
      yi: 'ווייל הינער גראבן אין מיסט און קענען אריינברענגען א שרץ און מאכן טמא די קדשים און די טהרות פון כהנים.',
      fr: 'Les poules grattent le sol et risquent d’apporter des impuretés au contact des viandes consacrées et des aliments purs des Cohanim.',
      ru: 'Куры роются в земле и могут занести мелкую нечисть (шрацим) на мясо жертвоприношений и чистую пищу коэнов.',
      es: 'Las gallinas escarban en el suelo y pueden arrastrar impurezas sobre la carne consagrada y los alimentos puros de los Cohanim.',
    },
    visualDemo: {
      en: 'Zero coops or poultry pens exist inside the city walls; in Bayis Sheni an interpretive rural stone-walled farmstead and covered coop stand strictly outside the western walls across the Hinnom valley.',
      he: 'אין לולי עופות בתוך החומות; בבית שני משק כפרי קטן וגדר אבן לעופות (מיקום משוער) ממוקמים אך ורק מחוץ לחומות מעבר לגיא בן הנם.',
      yi: 'קיין הינער שטאלן זענען נישט פאראן אינעווייניק פון די מויערן; אין בית שני שטייט א משוערדיקער דארפישער הויף מיט א שטאל נאר מחוץ די מויערן.',
      fr: 'Aucun poulailler n’existe dans la ville ; une ferme rurale reconstituée ceinte de pierre se situe strictement hors des remparts, au-delà de la vallée de Hinnom.',
      ru: 'Внутри стен птичников нет; в эпоху Второго Храма небольшое реконструированное хозяйство с каменным загоном расположено строго за западной стеной по ту сторону долины Хинном.',
      es: 'No existen gallineros dentro de la ciudad; en el Segundo Templo una granja rural amurallada reconstruida se ubica estrictamente fuera de las murallas occidentales.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerPoultryFarmstead.x, TEN_GEZEIROS_SITES.outerPoultryFarmstead.z],
    eraAnchors: {
      bayis_sheni: [TEN_GEZEIROS_SITES.outerPoultryFarmstead.x, TEN_GEZEIROS_SITES.outerPoultryFarmstead.z],
    },
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerPoultryFarmstead.id],
  },
  {
    id: 'no_corpse_overnight',
    order: 10,
    sourceList: 'bavli_bk_82b',
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'No Corpse May Remain Overnight in Jerusalem',
      he: 'אין מלינין בה את המת',
      yi: 'מען לאזט נישט איבערנעכטיקן א מת אין ירושלים',
      fr: 'Aucun défunt ne passe la nuit à Jérusalem',
      ru: 'Запрет оставлять умершего на ночь в Иерусалиме',
      es: 'Ningún difunto puede permanecer de noche en Jerusalén',
    },
    halachah: {
      en: 'A deceased person may not remain overnight within Jerusalem; burial takes place promptly outside the consecrated city before nightfall (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14).',
      he: 'אין מלינין את המת בירושלים, אלא מוציאין אותו לקבורה מחוץ לגבול העיר המקודשת בו ביום.',
      yi: 'מען לאזט נישט ליגן קיין מת איבער נאכט אין ירושלים, נאר מען ברענגט אים צו קבורה מחוץ דער שטאט דעם זעלבן טאג.',
      fr: 'Aucun défunt ne pouvait rester la nuit dans Jérusalem ; l’inhumation avait lieu le jour même hors de l’enceinte consacrée.',
      ru: 'Умершего запрещалось оставлять на ночь в Иерусалиме; погребение совершали в тот же день за пределами освящённого города.',
      es: 'No se dejaba pasar la noche a ningún difunto dentro de Jerusalén; se le daba sepultura el mismo día fuera de la ciudad consagrada.',
    },
    rationale: {
      en: 'Bava Kamma 82b and Rashi transmit this prohibition as a received tradition (gemara) without stating an explicit reason (Rambam, Beis HaBechirah 7:14 likewise codifies the law without specifying a rationale); later commentators connect it with maintaining the heightened sanctity and ritual purity of the city surrounding the Beis HaMikdash.',
      he: 'בבבא קמא פב ע״ב וברש״י מובא דין זה כגמרא מקובלת בלא טעם מפורש (וכן סתם הרמב״ם בית הבחירה ז:יד); המפרשים מקשרים זאת לשמירת קדושת העיר המקפת את בית המקדש וטהרתה.',
      yi: 'אין בבא קמא פב ע״ב און אין רש״י ווערט דער דין איבערגעגעבן אלס א מקובלע גמרא אן אן אויסגעשפראכענעם טעם (און אויך דער רמב״ם ברענגט עס סתם); מפרשים פארבינדן עס מיט דער קדושה און טהרה פון ירושלים ארום דעם בית המקדש.',
      fr: 'Bava Kamma 82b et Rashi transmettent cette règle comme une tradition reçue (guemara) sans énoncer de motif explicite (le Rambam, Beis HaBechirah 7:14, la codifie de même sans raison) ; des commentateurs la relient toutefois à la sainteté et à la pureté de la cité entourant le Sanctuaire.',
      ru: 'Бава Кама 82б и Раши передают этот запрет как принятую традицию (гемара) без указания отдельной причины (Рамбам, Бейт ха-Бхира 7:14, также приводит его без обоснования); позднейшие комментаторы связывают его с сохранением особой святости и чистоты города вокруг Храма.',
      es: 'Bavá Kamá 82b y Rashi transmiten esta norma como tradición recibida (guemará) sin enunciar un motivo explícito (el Rambám, Beit HaBejirá 7:14, también la codifica sin añadir razón); diversos comentaristas la vinculan con la santidad y pureza ritual de la ciudad que rodea al Santuario.',
    },
    visualDemo: {
      en: 'Extra-mural rock-cut burial caves on the Kidron and Hinnom slopes (plus northern cemeteries in Bayis Sheni) sit outside the city gates for same-day burial.',
      he: 'מערות הקבורה החצובות במורדות הקדרון וגיא בן הנם (ובבית שני גם מצפון לעיר) ממוקמות מחוץ לשערי העיר לקבורה בו ביום.',
      yi: 'די קבורה מערות פאר באערדיקונג ליגן מחוץ די שטאט טויערן אויף די בערג פון נחל קדרון און גיא בן הנם.',
      fr: 'Les grottes funéraires rupestres sur les versants du Cédron et de Hinnom (et au nord à l’époque du Second Temple) se situent hors des portes pour une inhumation le jour même.',
      ru: 'Внешние скальные погребальные пещеры на склонах Кедрона и Хиннома (а в эпоху Второго Храма и к северу от города) вынесены за ворота для погребения в тот же день.',
      es: 'Las cuevas funerarias excavadas en las laderas del Cedrón y Hinom (y al norte en el Segundo Templo) quedan fuera de las puertas para la sepultura en el mismo día.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerTombsKidron.x, TEN_GEZEIROS_SITES.outerTombsKidron.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.outerTombsKidron.x, TEN_GEZEIROS_SITES.outerTombsKidron.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.outerTombsKidron.x, TEN_GEZEIROS_SITES.outerTombsKidron.z],
    },
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerTombsKidron.id],
  },
];

/**
 * Additional Jerusalem sanctity enactments codified alongside the Bavli 82b list in
 * Rambam (Hilchos Beis HaBechirah 7:14), Tosefta (Bava Basra 1:11; Nega'im 6:2),
 * Mishnah Keilim 1:7, Mishnah Shevuos 2:2, and Avos DeRabbi Nasan 35.
 */
export const RELATED_JERUSALEM_ENACTMENTS: readonly TenGezeirahEntry[] = [
  {
    id: 'no_graves_except_david_chuldah',
    order: 11,
    sourceList: 'rambam_tosefta_arn',
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Graves Inside Jerusalem Except the House of David and Chuldah',
      he: 'אין מקיימין בה קברות חוץ מקברי בית דוד וקבר חולדה הנביאה',
      yi: 'מען האלט נישט אין איר קיין קברים אחוץ קברי בית דוד און קבר חולדה הנביאה',
      fr: 'Aucune tombe dans la ville sauf la Maison de David et Chuldah',
      ru: 'Запрет могил в городе, кроме гробниц Дома Давида и Хульды',
      es: 'Sin tumbas en la ciudad salvo la Casa de David y Juldá',
    },
    halachah: {
      en: 'No graves were maintained within Jerusalem except the Tombs of the House of David and the Tomb of the Prophetess Chuldah, which stood there from the days of the early prophets (Tosefta Bava Basra 1:11; Rambam, Beis HaBechirah 7:14).',
      he: 'אין מקיימין קברות בירושלים אלא מפנים אותם לחוץ, חוץ מקברי בית דוד וקבר חולדה הנביאה שהיו שם מימות נביאים הראשונים (תוספתא בבא בתרא א:יא; רמב״ם בית הבחירה ז:יד).',
      yi: 'מען האלט נישט קיין קברים אין ירושלים, אחוץ קברי בית דוד און קבר חולדה הנביאה וואס זענען דארט געווען פון די צייטן פון די נביאים הראשונים.',
      fr: 'Aucune sépulture n’était maintenue dans Jérusalem, excepté les tombeaux de la Maison de David et celui de la prophétesse Chuldah, établis dès l’époque des premiers prophètes (Tosefta Bava Basra 1:11 ; Rambam 7:14).',
      ru: 'Внутри Иерусалима не сохраняли захоронений, кроме гробниц Дома Давида и могилы пророчицы Хульды, существовавших со времён первых пророков (Тосефта Бава Батра 1:11; Рамбам 7:14).',
      es: 'No se mantenían sepulturas dentro de Jerusalén, salvo las Tumbas de la Casa de David y la Tumba de la profetisa Juldá, existentes desde los días de los primeros profetas (Tosefta Bavá Batrá 1:11; Rambám 7:14).',
    },
    rationale: {
      en: 'Graves convey corpse impurity (tumas meis and tumas ohel); Tosefta Bava Basra 1:11 relates that a subterranean conduit (mechilah) from the tombs of David and Chuldah vented impurity outward toward the Kidron, and Radvaz (on Beis HaBechirah 7:14) further explains they stood beside the core consecrated city rather than inside it.',
      he: 'מפני טומאת מת וטומאת אהל; בתוספתא בבא בתרא א:יא נאמר שמחילה הוציאה את הטומאה מקברי בית דוד וקבר חולדה לנחל קדרון, והרדב״ז (בית הבחירה ז:יד) מבאר שעמדו בצד העיר ולא בתוך גבול קדושתה הפנימי.',
      yi: 'צוליב טומאת מת און טומאת אהל; קברי בית דוד און קבר חולדה האבן געהאט א מחילה וואס האט ארויסגעפירט די טומאה צו נחל קדרון, און דער רדב״ז ערקלערט אז זיי זענען געשטאנען לעבן דער שטאט.',
      fr: 'Les sépultures transmettent l’impureté du défunt ; selon la Tosefta (Bava Basra 1:11), un conduit évacuait l’impureté des tombeaux de David et de Chuldah vers le Cédron, et le Radvaz (7:14) précise qu’ils se trouvaient en bordure de la cité consacrée.',
      ru: 'Могилы передают нечистоту умершего; согласно Тосефте (Бава Батра 1:11), подземный ход выводил нечистоту от гробниц Давида и Хульды в Кедрон, а Радваз (7:14) объясняет, что они располагались с краю освящённого города.',
      es: 'Las tumbas transmiten impureza ritual; la Tosefta (Bavá Batrá 1:11) relata un conducto desde las tumbas de David y Juldá hacia el Cedrón, y el Radvaz (7:14) explica que se hallaban junto a la ciudad y no en su núcleo consagrado.',
    },
    visualDemo: {
      en: 'Zero residential graves exist inside the quarters; interpretive ashlar monuments mark Kivrei Beis David and Kever Chuldah along the Ir David ridge, while rock-cut family tombs lie outside across the Kidron and Hinnom valleys (and north of the Third Wall in Bayis Sheni).',
      he: 'אין קברים ברובעי העיר; מצבות אבן משוערות מציינות את קברי בית דוד וקבר חולדה בעיר דוד, וקברי המשפחות חצובים מחוץ לחומות בקדרון ובגיא בן הנם (ובבית שני גם מצפון לעיר).',
      yi: 'קיין קברים זענען נישט פאראן אין די וווינונג קווארטאלן; מכובדע שטיינערנע מצבות צייכענען קברי בית דוד און קבר חולדה, בשעת משפחה קברים זענען חצוב מחוץ די מויערן.',
      fr: 'Aucune tombe ne figure dans les quartiers habités ; des monuments sobres (emplacements estimés) marquent Kivrei Beis David et Kever Chuldah, tandis que les caveaux familiaux s’ouvrent hors des murs dans le Cédron et Hinnom (et au nord au Second Temple).',
      ru: 'В жилых кварталах могил нет; строгие памятники (предположительное расположение) отмечают гробницы Дома Давида и Хульды, а семейные скальные усыпальницы вынесены за стены в Кедрон и Хинном (и на север во Втором Храме).',
      es: 'No hay tumbas en los barrios residenciales; monumentos sobrios (ubicación estimada) señalan las tumbas de la Casa de David y Juldá, mientras los sepulcros familiares quedan fuera en el Cedrón y Hinom (y al norte en el Segundo Templo).',
    },
    citations: [
      { work: 'Tosefta Bava Basra', ref: '1:11' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Kesef Mishneh on Beis HaBechirah', ref: '7:14' },
      { work: 'Radvaz on Beis HaBechirah', ref: '7:14' },
      { work: 'Nechemyah', ref: '3:16' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.kivreiBeisDavid.x, TEN_GEZEIROS_SITES.kivreiBeisDavid.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.kivreiBeisDavid.x, TEN_GEZEIROS_SITES.kivreiBeisDavid.z],
      bayis_sheni_ezra: [TEN_GEZEIROS_SITES.kivreiBeisDavid.x, TEN_GEZEIROS_SITES.kivreiBeisDavid.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.kivreiBeisDavid.x, TEN_GEZEIROS_SITES.kivreiBeisDavid.z],
    },
    insideWalls: true,
    siteIds: [
      TEN_GEZEIROS_SITES.kivreiBeisDavid.id,
      TEN_GEZEIROS_SITES.keverChuldah.id,
      TEN_GEZEIROS_SITES.outerTombsKidron.id,
      TEN_GEZEIROS_SITES.outerTombsHinnom.id,
      TEN_GEZEIROS_SITES.outerTombsNorth.id,
    ],
  },
  {
    id: 'no_transporting_bones',
    order: 12,
    sourceList: 'rambam_tosefta_arn',
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Transporting Human Bones Through Jerusalem',
      he: 'אין מעבירין בתוכה עצמות אדם',
      yi: 'מען פירט נישט אדורך קיין מענטשלעכע ביינער דורך ירושלים',
      fr: 'Interdiction de transporter des ossements à travers Jérusalem',
      ru: 'Запрет переноса человеческих костей через Иерусалим',
      es: 'Prohibición de transportar restos óseos a través de Jerusalén',
    },
    halachah: {
      en: 'Human bones may not be carried through the streets of Jerusalem; funeral processions and ossuary transfers skirted outside the consecrated city boundary (Tosefta Nega’im 6:2; Rambam, Beis HaBechirah 7:14).',
      he: 'אין מעבירין בתוך ירושלים עצמות אדם, אלא מקיפים את העיר מחוץ לגבולה המקודש.',
      yi: 'מען טראגט נישט אדורך קיין עצמות אדם דורך ירושלים, נאר מען גייט ארום מחוץ דער שטאט.',
      fr: 'Il est interdit de faire transiter des ossements humains dans Jérusalem ; les convois contournaient le périmètre consacré par l’extérieur.',
      ru: 'Через улицы Иерусалима запрещалось проносить человеческие кости; процессии шли по обходным путям за пределами освящённой черты города.',
      es: 'No se permitía trasladar restos humanos por las calles de Jerusalén; los cortejos rodeaban la ciudad por fuera de su perímetro consagrado.',
    },
    rationale: {
      en: 'Prevents inadvertent corpse impurity (tumas meis) from contacting pure pilgrims, vessels, and sacred offerings moving through the dense lanes of the city (Tosefta Nega’im 6:2; Kesef Mishneh 7:14).',
      he: 'שלא לטמא בטומאת מת את העוברים והשבים ואת הקדשים המצויים ברחובות העיר.',
      yi: 'כדי נישט צו מאכן טמא די מענטשן און קדשים וואס געפינען זיך אין די גאסן פון דער שטאט.',
      fr: 'Évite de contaminer involontairement les pèlerins purs et les offrandes circulant dans les ruelles de la cité.',
      ru: 'Предотвращает случайное осквернение чистых паломников и святых приношений на оживлённых улицах города.',
      es: 'Evita contaminar involuntariamente a los peregrinos puros y a las ofrendas que circulan por las calles de la ciudad.',
    },
    visualDemo: {
      en: 'Reconstructed extra-mural valley paths outside the city walls connect the Kidron and Hinnom tomb clusters (and the northern tombs in Bayis Sheni) without crossing through the city.',
      he: 'דרכי העמקים החיצוניות (תוואי משוער) מחוץ לחומות מחברות את ריכוזי הקברים בקדרון ובגיא בן הנם (ובבית שני גם בצפון) בלי לעבור בתוך העיר.',
      yi: 'די משוערדיקע וועגן מחוץ די מויערן פארבינדן די קברים אין קדרון און גיא בן הנם אן דורכצוגיין די שטאט.',
      fr: 'Les chemins extérieurs reconstitués dans les vallées relient les nécropoles du Cédron et de Hinnom (et du nord au Second Temple) sans traverser la ville.',
      ru: 'Реконструированные внешние долинные пути соединяют гробницы Кедрона и Хиннома (и севера в эпоху Второго Храма) в обход городских стен.',
      es: 'Los caminos exteriores reconstruidos en los valles conectan las tumbas del Cedrón y Hinom (y del norte en el Segundo Templo) sin cruzar la ciudad.',
    },
    citations: [
      { work: 'Tosefta Nega’im', ref: '6:2' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Kesef Mishneh on Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerTombsHinnom.x, TEN_GEZEIROS_SITES.outerTombsHinnom.z],
    eraAnchors: {
      bayis_rishon: [TEN_GEZEIROS_SITES.outerTombsHinnom.x, TEN_GEZEIROS_SITES.outerTombsHinnom.z],
      bayis_sheni: [TEN_GEZEIROS_SITES.outerTombsHinnom.x, TEN_GEZEIROS_SITES.outerTombsHinnom.z],
    },
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerTombsHinnom.id, TEN_GEZEIROS_SITES.outerTombsNorth.id],
  },
  {
    id: 'no_metzora_ger_toshav_and_sanctity',
    order: 13,
    sourceList: 'rambam_tosefta_arn',
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'Consecrated City Boundary: Metzora Exclusion & No Ger Toshav Residence',
      he: 'גבול קדושת העיר · שילוח מצורע ואין נותנין בה מקום לגר תושב',
      yi: 'קדושת ירושלים · קיין מצורע קומט נישט אריין און קיין גר תושב וווינט נישט אין איר',
      fr: 'Limite consacrée de la cité : exclusion du Metzora et du Ger Toshav',
      ru: 'Освящённая черта города: удаление мецоры и запрет поселения гер-тошава',
      es: 'Límite consagrado de la ciudad: exclusión del metzorá y del guer toshav',
    },
    halachah: {
      en: 'Within the consecrated limits of Jerusalem (Machaneh Yisrael), no Metzora may enter (Mishnah Keilim 1:7; Bamidbar 5:2) and no Ger Toshav is granted permanent residence (Rambam, Beis HaBechirah 7:14; Avos DeRabbi Nasan 35).',
      he: 'בתחום קדושת ירושלים (מחנה ישראל) אין מצורע נכנס לתוכה (כלים א:ז; במדבר ה:ב), ואין נותנין בה מקום לגר תושב (רמב״ם בית הבחירה ז:יד).',
      yi: 'אין תחום הקדושה פון ירושלים (מחנה ישראל) קומט נישט אריין קיין מצורע, און מען גיט נישט קיין פלאץ צו וווינען פאר א גר תושב.',
      fr: 'Dans les limites consacrées de Jérusalem (Camp d’Israël), aucun Metzora ne peut entrer (Keilim 1:7) et aucun Ger Toshav n’y réside (Rambam 7:14).',
      ru: 'В освящённых пределах Иерусалима (Стан Израиля) запрещено находиться мецоре (Келим 1:7) и селиться гер-тошаву (Рамбам 7:14).',
      es: 'Dentro de los límites consagrados de Jerusalén (Campamento de Israel), ningún metzorá puede entrar (Keilim 1:7) ni el guer toshav fijar residencia (Rambám 7:14).',
    },
    rationale: {
      en: 'Per Mishnah Shevuos 2:2, formal halachic consecration (kedushah) — by king, prophet, Urim veTumim, Sanhedrin, and two thanksgiving loaves — rather than physical fortification walls alone establishes Jerusalem’s sacred boundary in the ascending tiers of Mishnah Keilim 1:6–9.',
      he: 'על פי משנה שבועות ב:ב, קידוש העיר בקדושה (במלך, נביא, אורים ותומים, סנהדרין ושתי תודות) — ולא החומה הפיזית לבדה — הוא הקובע את גבול קדושת ירושלים במדרגות משנה כלים א:ו–ט.',
      yi: 'לויט משנה שבועות ב:ב, דער קידוש העיר (מיט קדושה, מלך, נביא, סנהדרין און שתי תודות) — נישט בלויז די פיזישע מויער — שטעלט פעסט דעם גבול פון קדושת ירושלים.',
      fr: 'Selon Michna Chevouot 2:2, c’est la consécration halakhique formelle (kedouchah) — et non la seule muraille physique — qui fixe la limite sacrée de Jérusalem (Keilim 1:6–9).',
      ru: 'Согласно Мишне Швуот 2:2, священную границу Иерусалима устанавливает именно формальное освящение (кдуша), а не одни лишь каменные стены (Келим 1:6–9).',
      es: 'Según Mishná Shevuot 2:2, es la consagración halájica formal (kedushá) — y no las murallas físicas por sí solas — la que establece el límite sagrado de Jerusalén (Keilim 1:6–9).',
    },
    visualDemo: {
      en: 'The reconstructed city gates of each era mark the approximate municipal threshold separating the residential city from extra-mural workshops, tombs, and farms (shown for visual orientation; exact halachic consecration follows Shevuos 2:2).',
      he: 'שערי העיר המשוערים בכל תקופה ממחישים להכוונה את המעבר שבין פנים העיר לבין הכבשונות, הקברים והמשקים שבחוץ (גבול הקדושה ההלכתי תלוי בקידוש העיר בשבועות ב:ב).',
      yi: 'די משוערדיקע שטאט טויערן אין יעדער תקופה צייגן דעם אריינגאנג צווישן דער שטאט אינעווייניק און די אויוונס, קברים און פארמס אינדרויסן.',
      fr: 'Les portes reconstituées de chaque époque illustrent à titre indicatif le seuil entre la ville habitée et les ateliers, tombeaux et fermes extérieurs.',
      ru: 'Реконструированные ворота каждой эпохи ориентировочно показывают границу между жилым городом и внешними печами, гробницами и хозяйствами.',
      es: 'Las puertas reconstruidas de cada época señalan de modo orientativo el umbral entre la ciudad habitada y los hornos, tumbas y granjas exteriores.',
    },
    citations: [
      { work: 'Mishnah Shevuos', ref: '2:2' },
      { work: 'Mishnah Keilim', ref: '1:6–9' },
      { work: 'Bamidbar', ref: '5:2' },
      { work: 'Avos DeRabbi Nasan', ref: '35' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-398, 0],
    eraAnchors: {
      bayis_rishon: [-3, 321],
      bayis_sheni_ezra: [-44, 194],
      bayis_sheni: [-398, 0],
    },
    insideWalls: true,
    siteIds: [],
  },
];

/** Combined catalog: the 10 canonical Bavli Bava Kamma 82b items followed by the 3 related Rambam/Tosefta enactments. */
export const ALL_JERUSALEM_ENACTMENTS: readonly TenGezeirahEntry[] = [
  ...TEN_GEZEIROS,
  ...RELATED_JERUSALEM_ENACTMENTS,
];

export const TEN_GEZEIROS_MAP: Readonly<Record<GezeirahId, TenGezeirahEntry>> = Object.fromEntries(
  ALL_JERUSALEM_ENACTMENTS.map((entry) => [entry.id, entry]),
) as Readonly<Record<GezeirahId, TenGezeirahEntry>>;

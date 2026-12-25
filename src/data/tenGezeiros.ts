/**
 * Primary-source catalog of the Ten Gezeiros (Special Halachic Enactments) of Jerusalem
 * (Bavli Bava Kamma 82b; Rambam, Hilchos Beis HaBechirah 7:14; Avos DeRabbi Nasan 35;
 * Bavli Yoma 12a; Tosefta Bava Basra 1:11; Tosefta Nega'im 6:2).
 *
 * Shared by `src/builders/tenGezeiros.ts` and `src/builders/cityErasJerusalem.ts` so every
 * 3D urban & architectural demonstration stays synchronized with its primary Torah source
 * and world-metre coordinates.
 */
import type { TempleEraId } from './eras';

export type GezeirahLang = 'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es';
export type LocalizedText = Readonly<Record<GezeirahLang, string>>;

export type GezeirahId =
  | 'no_gardens_except_ginas_veradim'
  | 'no_kilns_inside_walls'
  | 'no_dunghills_inside_walls'
  | 'no_graves_except_david_chuldah'
  | 'no_overhanging_balconies'
  | 'no_raising_chickens'
  | 'no_permanent_sale_or_rent'
  | 'no_corpse_overnight'
  | 'no_transporting_bones'
  | 'no_metzora_and_sanctity_gate';

export type GezeirahCategory = 'purity' | 'sanctity' | 'cleanliness' | 'hospitality';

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
  readonly sourceId: 'ten_laws_jerusalem';
  readonly category: GezeirahCategory;
  readonly title: LocalizedText;
  readonly halachah: LocalizedText;
  readonly rationale: LocalizedText;
  readonly visualDemo: LocalizedText;
  readonly citations: readonly GezeirahCitation[];
  readonly eras: readonly TempleEraId[];
  readonly worldPosM: readonly [x: number, z: number];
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
  pilgrimCourtWestValley: {
    id: 'pilgrim_court_west_valley',
    x: -276,
    z: 44,
    w: 16,
    d: 14,
    yaw: 0,
    insideWalls: true,
    eras: ['bayis_sheni'],
  },
  pilgrimCourtTyropoeonNorth: {
    id: 'pilgrim_court_tyropoeon_north',
    x: -336,
    z: -54,
    w: 16,
    d: 14,
    yaw: 0,
    insideWalls: true,
    eras: ['bayis_sheni'],
  },
  pilgrimCourtWestQuarter: {
    id: 'pilgrim_court_west_quarter',
    x: -468,
    z: -68,
    w: 16,
    d: 14,
    yaw: 0,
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

/**
 * All 10 special halachic enactments (Gezeiros) unique to Jerusalem
 * (Bavli Bava Kamma 82b; Rambam, Hilchos Beis HaBechirah 7:14).
 */
export const TEN_GEZEIROS: readonly TenGezeirahEntry[] = [
  {
    id: 'no_gardens_except_ginas_veradim',
    order: 1,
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
      en: 'No gardens, orchards, or planted trees were permitted inside the walls of Jerusalem, except the historic Rose Garden (Ginas Veradim) established from the days of the early prophets.',
      he: 'אין עושין בירושלים גנות ופרדסים ואין נוטעין בה אילנות, חוץ מגנת ורדים שהיתה בה מימות נביאים הראשונים.',
      yi: 'מען מאכט נישט אין ירושלים קיין גערטנער און פרדסים און מען פלאנצט נישט קיין ביימער, אחוץ די גנת ורדים וואס איז געווען פון די צייטן פון די נביאים הראשונים.',
      fr: 'Aucun jardin, verger ni arbre planté n’était permis à l’intérieur des murailles de Jérusalem, hormis l’antique Roseraie (Ginas Veradim) datant des premiers prophètes.',
      ru: 'Внутри стен Иерусалима запрещалось разбивать сады и рощи и сажать деревья, за исключением исторического Розового сада (Гинат Врадим), существовавшего со времён первых пророков.',
      es: 'No se permitían jardines, huertos ni árboles plantados dentro de las murallas de Jerusalén, salvo el antiguo Jardín de Rosas (Ginas Veradim) que existía desde los días de los primeros profetas.',
    },
    rationale: {
      en: 'Decaying vegetation, fertilizer, and fallen produce generate foul odors and attract impurity-bearing creeping creatures; the Rose Garden alone remained for its fragrance and incense preparation (Radvaz on Beis HaBechirah 7:14).',
      he: 'מפני הסרחון שנוצר מעשבים נרקבים וזבל, ומפני חשש שרצים; גנת הורדים נשארה לריח טוב ולצורך הקטורת.',
      yi: 'צוליב דעם שלעכטן ריח פון פארפוילטע גראזן און מיסט, און צוליב שרצים; נאר די גנת ורדים איז געבליבן פאר א גוטן ריח און פאר קטורת.',
      fr: 'La végétation en décomposition et le fumier provoquent des odeurs impures et attirent des reptiles ; seule la Roseraie fut conservée pour son parfum et l’encens.',
      ru: 'Гниющая зелень и удобрения вызывают зловоние и привлекают нечистых ползучих существ; лишь Розовый сад был сохранён ради благоухания и воскурений.',
      es: 'La vegetación en descomposición y el abono producen malos olores y atraen insectos impuros; solo el Jardín de Rosas permaneció por su fragancia y para el incienso.',
    },
    visualDemo: {
      en: 'Zero trees or orchards stand inside the walled quarters; a single modest terraced limestone enclosure with an irrigation channel and rose shrubs depicts Ginas Veradim on the Ir David ridge.',
      he: 'אין אילנות או גנות בתוך החומות; מתחם אבן מדורג וצנוע עם תעלת השקיה ושיחי ורדים מדגים את גנת ורדים בעיר דוד.',
      yi: 'קיין ביימער אדער גערטנער שטייען נישט אינעווייניק פון די מויערן; א באשיידענער שטיינערנער גארטן מיט א וואסער קאנאל און רויזן צייגט גנת ורדים אין עיר דוד.',
      fr: 'Aucun arbre ne pousse intra-muros ; un modeste enclos de pierre en terrasses avec rigole d’irrigation et rosiers figure Ginas Veradim sur la crête de la Cité de David.',
      ru: 'Внутри стен нет ни одного дерева или сада; скромный каменный террасный участок с водным каналом и розовыми кустами в Граде Давида изображает Гинат Врадим.',
      es: 'No hay árboles ni huertos intramuros; un modesto recinto de piedra en terrazas con canal de riego y rosales representa Ginas Veradim en la Ciudad de David.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Radvaz on Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.ginasVeradim.x, TEN_GEZEIROS_SITES.ginasVeradim.z],
    insideWalls: true,
    siteIds: [TEN_GEZEIROS_SITES.ginasVeradim.id],
  },
  {
    id: 'no_kilns_inside_walls',
    order: 2,
    sourceId: 'ten_laws_jerusalem',
    category: 'cleanliness',
    title: {
      en: 'No Potter’s or Lime Kilns Inside the Walls',
      he: 'אין עושין בה כבשונות מפני העשן',
      yi: 'מען מאכט נישט אין איר קיין קאלך און טעפער אויוונס צוליב רויך',
      fr: 'Aucun four à poterie ni four à chaux dans la ville',
      ru: 'Запрет гончарных и известковых печей внутри стен',
      es: 'Sin hornos de alfarería ni de cal dentro de las murallas',
    },
    halachah: {
      en: 'No pottery kilns or lime furnaces could be built inside Jerusalem; all firing workshops were situated outside the city walls.',
      he: 'אין עושין בירושלים כבשונות של סיד או של כלי חרס, וכל בתי היוצר הורחקו מחוץ לחומות העיר.',
      yi: 'מען מאכט נישט אין ירושלים קיין קאלך אדער טעפער אויוונס; אלע טעפער ווארשטאטן זענען געווען מחוץ די מויערן.',
      fr: 'Aucun four de potier ni four à chaux ne pouvait être érigé dans Jérusalem ; tous les ateliers de cuisson se tenaient hors des remparts.',
      ru: 'Внутри Иерусалима нельзя было строить гончарные и известковые печи — все обжиговые мастерские выносились за пределы городских стен.',
      es: 'No se podían construir hornos de cerámica ni de cal dentro de Jerusalén; todos los talleres de cocción se ubicaban fuera de las murallas.',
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
      en: 'Zero kilns stand inside the walls; an extra-mural Potter’s Kiln Quarter with domed stone furnaces, stacked terracotta jars, and faint smoke plumes sits outside in the southern Hinnom valley.',
      he: 'אין כבשונות בתוך החומות; רובע יוצרים חיצוני ובו כבשוני אבן קמורים, כדי חרס ועשן קל ממוקם מחוץ לחומה בגיא בן הנם.',
      yi: 'קיין אויוונס שטייען נישט אינעווייניק פון די מויערן; א טעפער פערטל מיט שטיינערנע אויוונס, טעפ און דינעם רויך שטייט מחוץ דער מויער אין גיא בן הנם.',
      fr: 'Aucun four n’existe dans la ville ; un quartier de potiers extra-muros aux fours voûtés, jarres en terre cuite et panaches légers s’étend hors des remparts dans la vallée de Hinnom.',
      ru: 'Внутри стен печей нет; за южной стеной в долине Хинном расположен квартал гончаров с купольными каменными печами, рядами глиняных сосудов и лёгкими струйками дыма.',
      es: 'No hay hornos intramuros; un barrio alfarero extramuros con hornos abovedados de piedra, vasijas de barro y leves columnas de humo se sitúa fuera en el valle de Hinom.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.pottersKilnCenter.x, TEN_GEZEIROS_SITES.pottersKilnCenter.z],
    insideWalls: false,
    siteIds: [
      TEN_GEZEIROS_SITES.pottersKilnWest.id,
      TEN_GEZEIROS_SITES.pottersKilnCenter.id,
      TEN_GEZEIROS_SITES.pottersKilnEast.id,
    ],
  },
  {
    id: 'no_dunghills_inside_walls',
    order: 3,
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Dunghills or Refuse Heaps Inside the Walls',
      he: 'אין עושין בה אשפות מפני השרצים',
      yi: 'מען מאכט נישט אין איר קיין מיסט קופעס צוליב שרצים',
      fr: 'Aucun tas d’ordures ni fumier dans l’enceinte',
      ru: 'Запрет мусорных куч внутри городских стен',
      es: 'Sin muladares ni vertederos dentro de las murallas',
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
      en: 'Clean stone-paved streets inside the walls contrast with an extra-mural stone refuse chute and stepped collection terrace strictly outside Sha’ar HaAshpos on the southern valley slope.',
      he: 'רחובות אבן נקיים בתוך העיר עומדים מול מדרגת פינוי חיצונית מחוץ לשער האשפות במורד הגיא הדרומי.',
      yi: 'ריינע שטיינערנע גאסן אינעווייניק שטייען קעגן א שטיינערנער אראפגאנג מחוץ שער האשפות אויפן דרום טאל.',
      fr: 'Les rues pavées impeccables contrastent avec une terrasse de collecte et une goulotte de pierre situées strictement hors de la Porte des Ordures au sud.',
      ru: 'Чистые мощёные улицы внутри города контрастируют с каменным жёлобом и террасой сброса, вынесенными строго за Мусорные ворота на южном склоне.',
      es: 'Las calles empedradas limpias intramuros contrastan con una terraza y canaleta de descarga situadas estrictamente fuera de la Puerta del Muladar en la ladera sur.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Nechemyah', ref: '3:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.refuseTerraceSheni.x, TEN_GEZEIROS_SITES.refuseTerraceSheni.z],
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.refuseTerraceSheni.id, TEN_GEZEIROS_SITES.refuseTerraceRishon.id],
  },
  {
    id: 'no_graves_except_david_chuldah',
    order: 4,
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Graves Inside the Walls Except the House of David and Chuldah',
      he: 'אין מקיימין בה קברות חוץ מקברי בית דוד וקבר חולדה הנביאה',
      yi: 'מען האלט נישט אין איר קיין קברים אחוץ קברי בית דוד און קבר חולדה הנביאה',
      fr: 'Aucune tombe intra-muros sauf la Maison de David et Chuldah',
      ru: 'Запрет могил внутри стен, кроме гробниц Дома Давида и Хульды',
      es: 'Sin tumbas intramuros salvo la Casa de David y Juldá',
    },
    halachah: {
      en: 'No burial plots were maintained inside the walls of Jerusalem except the Tombs of the House of David and the Tomb of the Prophetess Chuldah, which stood there from the era of the early prophets.',
      he: 'אין מקיימין קברות בירושלים אלא מפנים אותם לחוץ, חוץ מקברי בית דוד וקבר חולדה הנביאה שהיו שם מימות נביאים הראשונים.',
      yi: 'מען האלט נישט קיין קברים אין ירושלים, אחוץ קברי בית דוד און קבר חולדה הנביאה וואס זענען דארט געווען פון די צייטן פון די נביאים הראשונים.',
      fr: 'Aucune sépulture n’était maintenue dans Jérusalem, excepté les tombeaux de la Maison de David et celui de la prophétesse Chuldah, établis dès l’époque des premiers prophètes.',
      ru: 'Внутри Иерусалима не сохраняли захоронений, кроме гробниц Дома Давида и могилы пророчицы Хульды, находившихся там со времён первых пророков.',
      es: 'No se mantenían sepulturas dentro de Jerusalén, salvo las Tumbas de la Casa de David y la Tumba de la profetisa Juldá, existentes desde los días de los primeros profetas.',
    },
    rationale: {
      en: 'Graves convey the severest corpse impurity (tumas meis and tumas ohel), incompatible with the consecrated city where pilgrims and Kohanim eat kodashim; the two ancient tombs had rock-cut shafts directing impurity outward toward the Kidron (Tosefta Bava Basra 1:11).',
      he: 'מפני טומאת מת וטומאת אהל בעיר הקודש; לקברי בית דוד ולחולדה היתה מחילה המוציאה את הטומאה לנחל קדרון.',
      yi: 'צוליב טומאת מת און טומאת אהל אין דער הייליקער שטאט; קברי בית דוד האבן געהאט א טונעל וואס האט ארויסגעפירט די טומאה צו נחל קדרון.',
      fr: 'Les sépultures transmettent l’impureté majeure du défunt ; les deux tombeaux anciens disposaient d’un conduit ouvrant vers la vallée du Cédron.',
      ru: 'Могилы передают высшую степень ритуальной нечистоты; от древних гробниц шёл подземный ход, выводивший нечистоту в долину Кедрон.',
      es: 'Las tumbas transmiten la máxima impureza ritual; las dos tumbas antiguas contaban con un conducto hacia el valle de Cedrón.',
    },
    visualDemo: {
      en: 'Zero residential graves exist inside the walls; dignified stone monuments mark Kivrei Beis David and Kever Chuldah on the Ir David ridge, while rock-cut family tombs lie strictly outside across the Kidron and Hinnom valleys.',
      he: 'אין קברים ברובעי העיר; מצבות אבן מכובדות מציינות את קברי בית דוד וקבר חולדה בעיר דוד, וקברי המשפחות חצובים מחוץ לחומות בקדרון ובגיא בן הנם.',
      yi: 'קיין קברים זענען נישט פאראן אין די וווינונג קווארטאלן; מכובדע שטיינערנע מצבות צייכענען קברי בית דוד און קבר חולדה, בשעת משפחה קברים זענען חצוב מחוץ די מויערן.',
      fr: 'Aucune tombe ne figure dans les quartiers habités ; des monuments sobres marquent Kivrei Beis David et Kever Chuldah, tandis que les caveaux familiaux s’ouvrent hors des murs dans les vallées du Cédron et de Hinnom.',
      ru: 'В жилых кварталах могил нет; строгие каменные памятники отмечают гробницы Дома Давида и Хульды, а семейные скальные усыпальницы вынесены за стены в долины Кедрон и Хинном.',
      es: 'No hay tumbas en los barrios residenciales; monumentos sobrios de piedra señalan las tumbas de la Casa de David y Juldá, mientras los sepulcros familiares excavados quedan fuera de las murallas.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Tosefta Bava Basra', ref: '1:11' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Nechemyah', ref: '3:16' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.kivreiBeisDavid.x, TEN_GEZEIROS_SITES.kivreiBeisDavid.z],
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
    id: 'no_overhanging_balconies',
    order: 5,
    sourceId: 'ten_laws_jerusalem',
    category: 'purity',
    title: {
      en: 'No Overhanging Ledges or Balconies Over Public Streets',
      he: 'אין מוציאין בה זיזין וגזוזטראות לרשות הרבים',
      yi: 'מען שטעקט נישט ארויס קיין באלקאנען איבער דער עפנטלעכער גאס',
      fr: 'Aucune corniche ni balcon en surplomb sur la voie publique',
      ru: 'Запрет выступающих балконов и карнизов над улицами',
      es: 'Sin balcones ni voladizos sobresaliendo sobre la vía pública',
    },
    halachah: {
      en: 'No projecting beams, ledges, eaves, or upper-story balconies measuring a handbreadth (tefach) or more could extend over the public thoroughfare.',
      he: 'אין מוציאין בירושלים זיזין וגזוזטראות לרשות הרבים, שכל בליטה של טפח מביאה את הטומאה תחתיה.',
      yi: 'מען שטעקט נישט ארויס אין ירושלים קיין שטאנגען אדער באלקאנען פון א טפח אדער מער איבער רשות הרבים.',
      fr: 'Aucune poutre, corniche ni balcon d’une largeur d’un téfach ou plus ne pouvait surplomber la rue publique.',
      ru: 'Запрещалось выводить над общественной улицей балки, карнизы или балконы шириной в ладонь (тефах) и более.',
      es: 'No se permitía extender vigas, cornisas ni balcones de un palmo (tefaj) o más sobre la calle pública.',
    },
    rationale: {
      en: 'Any overhang of one tefach (8 cm) forms an enclosure (ohel) that transmits corpse impurity to pure pilgrims passing beneath it on their way to the Beis HaMikdash (Bava Kamma 82b).',
      he: 'מפני אהל הטומאה, שלא יאהיל זיז על טומאה ויטמא את עולי הרגל העוברים ברשות הרבים בדרכם למקדש.',
      yi: 'צוליב אהל הטומאה, כדי אן ארויסגעשטעקטער באלקאן זאל נישט מאכן טמא די עולי רגל וואס גייען אויף דער גאס.',
      fr: 'Tout surplomb d’un téfach forme un abri (ohel) susceptible de propager l’impureté aux pèlerins marchant dessous vers le Sanctuaire.',
      ru: 'Любой навес шириной в тефах образует шатёр (оэль), передающий ритуальную нечистоту паломникам, идущим по улице в Храм.',
      es: 'Cualquier voladizo de un tefaj forma una cubierta (ohel) que transmite impureza ritual a los peregrinos que caminan debajo hacia el Templo.',
    },
    visualDemo: {
      en: 'Every house, mansion, and courtyard facade across the ancient quarters keeps flush vertical limestone street fronts with roof eaves strictly under 1 tefach (at most 7 cm) and zero street balconies.',
      he: 'כל בתי המגורים והאחוזות שומרים על חזיתות אבן ישרות לרחוב עם בליטת גג קטנה מטפח (עד שבעה סנטימטרים) וללא גזוזטראות.',
      yi: 'אלע הייזער און פאלאצן האבן גלייכע שטיינערנע ווענט צו דער גאס אן ארויסשטעקנדיקע באלקאנען און מיט דאך ראנדן קלענער פון א טפח.',
      fr: 'Chaque maison et demeure présente des façades verticales alignées sur la rue, sans balcon et avec des débords de toit strictement inférieurs à 7 cm.',
      ru: 'Все дома и особняки имеют отвесные известняковые фасады вдоль улиц, без балконов и с выносом карниза строго менее 7 см.',
      es: 'Todas las casas y mansiones mantienen fachadas verticales lisas hacia la calle, sin balcones y con aleros inferiores a 7 cm.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-258, 0],
    insideWalls: true,
    siteIds: [],
  },
  {
    id: 'no_raising_chickens',
    order: 6,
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
      en: 'Poultry could not be raised inside Jerusalem, and Kohanim throughout the Land of Israel likewise abstained from keeping chickens near terumah.',
      he: 'אין מגדלין תרנגולין בירושלים מפני הקדשים, וכן הכהנים נמנעו מגידולם בסמוך לתרומה וטהרות.',
      yi: 'מען האדעוועט נישט קיין הינער אין ירושלים צוליב די קדשים, און כהנים היטן זיך אויך צוליב טהרות.',
      fr: 'Il était interdit d’élever des poules dans Jérusalem, et les Cohanim évitaient d’en garder près des offrandes pures.',
      ru: 'В Иерусалиме запрещалось разводить кур ради сохранения чистоты святых приношений, а коэны избегали этого ради чистоты трумы.',
      es: 'No se podían criar gallinas dentro de Jerusalén para resguardar la pureza de las ofrendas sagradas.',
    },
    rationale: {
      en: 'Chickens scratch through dirt and refuse and peck up dead creeping creatures (sheratzim), carrying impurity onto sacred sacrificial meat (kodashim) eaten in Jerusalem (Bava Kamma 82b).',
      he: 'מפני שהתרנגולין מנקרין באשפה ועלולים להביא שרץ ולטמא את בשר הקדשים הנאכל בירושלים.',
      yi: 'ווייל הינער גראבן אין מיסט און קענען אריינברענגען א שרץ און מאכן טמא די קדשים.',
      fr: 'Les poules grattent le sol et risquent d’apporter des impuretés au contact des viandes consacrées consommées dans la ville.',
      ru: 'Куры роются в земле и могут занести мелкую нечисть (шрацим) на мясо жертвоприношений, которое ели в городе.',
      es: 'Las gallinas escarban en el suelo y pueden arrastrar impurezas sobre la carne consagrada que se come en la ciudad.',
    },
    visualDemo: {
      en: 'Zero coops or poultry pens exist inside the city walls; a rural stone-walled farmstead and covered coop stand strictly outside the western walls across the Hinnom valley.',
      he: 'אין לולי עופות בתוך החומות; משק כפרי קטן וגדר אבן לעופות ממוקמים אך ורק מחוץ לחומות מעבר לגיא בן הנם.',
      yi: 'קיין הינער שטאלן זענען נישט פאראן אינעווייניק פון די מויערן; א דארפישער הויף מיט א שטאל שטייט נאר מחוץ די מויערן.',
      fr: 'Aucun poulailler n’existe dans la ville ; une ferme rurale ceinte de pierre se situe strictement hors des remparts, au-delà de la vallée de Hinnom.',
      ru: 'Внутри стен птичников нет; небольшое сельское хозяйство с каменным загоном расположено строго за западной стеной по ту сторону долины Хинном.',
      es: 'No existen gallineros dentro de la ciudad; una granja rural amurallada se ubica estrictamente fuera de las murallas occidentales.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerPoultryFarmstead.x, TEN_GEZEIROS_SITES.outerPoultryFarmstead.z],
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerPoultryFarmstead.id],
  },
  {
    id: 'no_permanent_sale_or_rent',
    order: 7,
    sourceId: 'ten_laws_jerusalem',
    category: 'hospitality',
    title: {
      en: 'Houses Are Never Sold in Perpetuity & Free Pilgrim Hospitality',
      he: 'אין הבית חלוט בה ואין משכירין בה בתים לעולי רגל',
      yi: 'קיין הויז ווערט נישט פארקויפט אויף אייביק און מען פארדינגט נישט קיין דירות פאר עולי רגל',
      fr: 'Maisons jamais aliénées à perpétuité et accueil gratuit des pèlerins',
      ru: 'Дома не продаются навечно и паломников принимают бесплатно',
      es: 'Casas no vendidas a perpetuidad y hospitalidad gratuita a los peregrinos',
    },
    halachah: {
      en: 'A house in Jerusalem does not become permanently alienated after one year (Vayikra 25:29–30), and residents never charged festival pilgrims (Olei Regel) rent for lodging.',
      he: 'אין הבית חלוט בירושלים ואין משכירין בה בתים ולא מיטות לעולי הרגל, לפי שלא נתחלקה ירושלים לשבטים והיא נחלת כל ישראל.',
      yi: 'א הויז אין ירושלים ווערט נישט חלוט אויף אייביק, און מען נעמט נישט קיין דירה געלט פון עולי רגל, ווייל ירושלים געהערט צו גאנץ כלל ישראל.',
      fr: 'Une maison à Jérusalem n’est jamais aliénée définitivement, et les habitants hébergeaient gratuitement les pèlerins des fêtes sans loyer.',
      ru: 'Дом в Иерусалиме не переходит в вечное владение покупателя, а жители не брали платы за ночлег с паломников, приходивших на праздники.',
      es: 'Las casas en Jerusalén no pasan a propiedad perpetua y los habitantes alojaban gratuitamente a los peregrinos en las festividades.',
    },
    rationale: {
      en: 'Jerusalem was never apportioned to any single tribe; it is the shared spiritual home of all Israel, so hosts welcomed Olei Regel freely into open courtyards and received only the skins of their festival offerings (Yoma 12a).',
      he: 'לפי שלא נתחלקה ירושלים לשבטים והיא משותפת לכל ישראל; בעלי הבתים אירחו את עולי הרגל בחינם בחצרותיהם.',
      yi: 'ווייל ירושלים איז נישט צעטיילט געווארן צו קיין איין שבט און זי איז די שטוב פון אלע אידן; די בעלי בתים האבן אויפגענומען געסט בחינם.',
      fr: 'Jérusalem ne fut attribuée à aucune tribu particulière ; foyer commun de tout Israël, ses cours s’ouvraient gratuitement aux pèlerins.',
      ru: 'Иерусалим не был разделён между коленами и принадлежит всему Израилю, поэтому хозяева радушно и безвозмездно принимали паломников в своих дворах.',
      es: 'Jerusalén no fue repartida entre las tribus y pertenece a todo Israel; los anfitriones acogían libremente a los peregrinos en sus patios.',
    },
    visualDemo: {
      en: 'Three open Olei Regel Pilgrim Hospitality Courtyards in the Tyropoeon and Western Quarters feature shaded stone colonnades, stone hospitality tables, water amphorae, and woven reed-mat resting alcoves.',
      he: 'שלוש חצרות הכנסת אורחים לעולי רגל ברובעי הגיא והמערב מציגות אכסדראות אבן מוצלות, שולחנות אבן, כדי מים ומחצלות מנוחה.',
      yi: 'דריי עולי רגל הכנסת אורחים הויפן מיט שטיינערנע קאלאנאדן, שטיינערנע טישן, וואסער קריג און מאטעס צו רוען זיך.',
      fr: 'Trois cours d’hospitalité pour les pèlerins dans les quartiers du Tyropœon et de l’Ouest offrent colonnades ombragées, tables de pierre, amphores d’eau et nattes tressées.',
      ru: 'Три просторных гостевых двора для паломников в долине Тиропеон и Западном квартале оснащены тенистыми каменными колоннадами, столами, амфорами с водой и циновками.',
      es: 'Tres patios de hospitalidad para peregrinos en el valle de Tiropeón y el Barrio Occidental muestran columnatas sombreadas, mesas de piedra, ánforas de agua y esteras tejidas.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Bavli Yoma', ref: '12a' },
      { work: 'Avos DeRabbi Nasan', ref: '35' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.pilgrimCourtWestValley.x, TEN_GEZEIROS_SITES.pilgrimCourtWestValley.z],
    insideWalls: true,
    siteIds: [
      TEN_GEZEIROS_SITES.pilgrimCourtWestValley.id,
      TEN_GEZEIROS_SITES.pilgrimCourtTyropoeonNorth.id,
      TEN_GEZEIROS_SITES.pilgrimCourtWestQuarter.id,
    ],
  },
  {
    id: 'no_corpse_overnight',
    order: 8,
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
      en: 'A deceased person may not remain overnight within the walls of Jerusalem; burial takes place promptly outside the city before nightfall.',
      he: 'אין מלינין את המת בירושלים, אלא מוציאין אותו לקבורה מחוץ לחומות העיר בו ביום.',
      yi: 'מען לאזט נישט ליגן קיין מת איבער נאכט אין ירושלים, נאר מען ברענגט אים צו קבורה מחוץ די מויערן דעם זעלבן טאג.',
      fr: 'Aucun défunt ne pouvait rester la nuit dans l’enceinte de Jérusalem ; l’inhumation avait lieu le jour même hors des murailles.',
      ru: 'Умершего запрещалось оставлять на ночь в стенах Иерусалима; погребение совершали в тот же день за пределами города.',
      es: 'No se dejaba pasar la noche a ningún difunto dentro de Jerusalén; se le daba sepultura el mismo día fuera de las murallas.',
    },
    rationale: {
      en: 'Preserves the heightened sanctity and ritual purity of the city surrounding the Beis HaMikdash and honors the Torah’s principle of prompt burial (Rambam, Beis HaBechirah 7:14; Bava Kamma 82b).',
      he: 'משום קדושת העיר המקפת את בית המקדש וטהרתה, וכבוד המת בקבורה מידית.',
      yi: 'צוליב דער קדושה און טהרה פון דער שטאט ארום דעם בית המקדש און כבוד המת.',
      fr: 'Préserve la sainteté et la pureté rituelle de la cité entourant le Sanctuaire tout en honorant le défunt.',
      ru: 'Оберегает особую святость и ритуальную чистоту города вокруг Храма и чтит предписание о незамедлительном погребении.',
      es: 'Preserva la santidad y pureza ritual de la ciudad que rodea al Santuario y honra la sepultura inmediata.',
    },
    visualDemo: {
      en: 'Rock-cut burial necropoleis sit strictly outside the eastern Kidron and southwestern Hinnom valleys, accessible directly beyond the city gates.',
      he: 'מערות הקבורה החצובות ממוקמות כולן מחוץ לשערי העיר במורדות הקדרון וגיא בן הנם.',
      yi: 'אלע קברים ליגן מחוץ די שטאט טויערן אויף די בערג פון נחל קדרון און גיא בן הנם.',
      fr: 'Les nécropoles rupestres s’étendent toutes au-delà des portes, sur les versants du Cédron et de Hinnom.',
      ru: 'Все скальные некрополи вынесены за городские ворота на склоны долин Кедрон и Хинном.',
      es: 'Todas las necrópolis excavadas en roca se ubican más allá de las puertas en las laderas del Cedrón y Hinom.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerTombsKidron.x, TEN_GEZEIROS_SITES.outerTombsKidron.z],
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerTombsKidron.id],
  },
  {
    id: 'no_transporting_bones',
    order: 9,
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
      en: 'Human bones may not be carried through the streets of Jerusalem; funeral processions and ossuary transfers skirted outside the city walls.',
      he: 'אין מעבירין בתוך ירושלים עצמות אדם, אלא מקיפים את העיר מחוץ לחומותיה.',
      yi: 'מען טראגט נישט אדורך קיין עצמות אדם דורך ירושלים, נאר מען גייט ארום מחוץ די מויערן.',
      fr: 'Il est interdit de faire transiter des ossements humains dans Jérusalem ; les convois contournaient l’enceinte par l’extérieur.',
      ru: 'Через улицы Иерусалима запрещалось проносить человеческие кости; процессии шли по обходным путям за пределами городских стен.',
      es: 'No se permitía trasladar restos humanos por las calles de Jerusalén; los cortejos rodeaban la ciudad por fuera de las murallas.',
    },
    rationale: {
      en: 'Prevents inadvertent corpse impurity (tumas meis) from touching pure pilgrims, vessels, and sacred offerings moving through the dense lanes of the city (Tosefta Nega’im 6:2; Rambam 7:14).',
      he: 'שלא לטמא בטומאת מת את העוברים והשבים ואת הקדשים המצויים ברחובות העיר.',
      yi: 'כדי נישט צו מאכן טמא די מענטשן און קדשים וואס געפינען זיך אין די גאסן פון דער שטאט.',
      fr: 'Évite de contaminer involontairement les pèlerins purs et les offrandes circulant dans les ruelles de la cité.',
      ru: 'Предотвращает случайное осквернение чистых паломников и святых приношений на оживлённых улицах города.',
      es: 'Evita contaminar involuntariamente a los peregrinos puros y a las ofrendas que circulan por las calles de la ciudad.',
    },
    visualDemo: {
      en: 'Extra-mural valley roads outside the First and Third Walls link the Kidron, Hinnom, and northern rock-cut tomb clusters without passing through the walled city.',
      he: 'דרכי העמקים מחוץ לחומות מחברות את ריכוזי הקברים בקדרון, בגיא בן הנם ובצפון בלי לעבור בתוך העיר.',
      yi: 'די וועגן מחוץ די מויערן פארבינדן די קברים אין קדרון, גיא בן הנם און צפון אן דורכצוגיין די שטאט.',
      fr: 'Les chemins des vallées hors des remparts relient les nécropoles du Cédron, de Hinnom et du nord sans traverser la ville.',
      ru: 'Внешние долинные дороги соединяют скальные гробницы Кедрона, Хиннома и севера в обход городских стен.',
      es: 'Los caminos exteriores de los valles conectan las tumbas del Cedrón, Hinom y el norte sin cruzar la ciudad amurallada.',
    },
    citations: [
      { work: 'Tosefta Nega’im', ref: '6:2' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
      { work: 'Kesef Mishneh on Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni'],
    worldPosM: [TEN_GEZEIROS_SITES.outerTombsHinnom.x, TEN_GEZEIROS_SITES.outerTombsHinnom.z],
    insideWalls: false,
    siteIds: [TEN_GEZEIROS_SITES.outerTombsHinnom.id, TEN_GEZEIROS_SITES.outerTombsNorth.id],
  },
  {
    id: 'no_metzora_and_sanctity_gate',
    order: 10,
    sourceId: 'ten_laws_jerusalem',
    category: 'sanctity',
    title: {
      en: 'Walled-City Sanctity: Metzora Exclusion & No Tzara’as HaBayis',
      he: 'קדושת העיר המוקפת חומה · שילוח מצורע ואין נגעי בתים',
      yi: 'קדושת ירושלים · קיין מצורע קומט נישט אריין און הייזער ווערן נישט טמא מיט נגעים',
      fr: 'Sainteté de la ville fortifiée : exclusion du Metzora et immunité des maisons',
      ru: 'Святость обнесённого стеной города: удаление мецоры и чистота домов',
      es: 'Santidad de la ciudad amurallada: exclusión del metzorá y pureza de las casas',
    },
    halachah: {
      en: 'As a walled city of Machaneh Yisrael, no Metzora may enter within the walls of Jerusalem (Keilim 1:7; Bamidbar 5:2), houses in Jerusalem do not contract tzara’as habayis (Bava Kamma 82b), and no Ger Toshav is granted permanent residence within its consecrated boundary (Rambam 7:14).',
      he: 'משום קדושת מחנה ישראל שבירושלים אין מצורע נכנס לתוך חומותיה, אין בתיה מטמאין בנגעים, ואין נותנין בה מקום לגר תושב.',
      yi: 'צוליב דער קדושה פון מחנה ישראל אין ירושלים קומט נישט אריין קיין מצורע אינעווייניק פון די מויערן, אירע הייזער ווערן נישט טמא מיט נגעים, און מען גיט נישט קיין פלאץ פאר א גר תושב.',
      fr: 'En tant que cité fortifiée du Camp d’Israël, aucun Metzora n’entre dans Jérusalem, ses maisons ne contractent pas la lèpre des murs, et aucun Ger Toshav n’y réside.',
      ru: 'Как укреплённый город Стана Израиля, Иерусалим закрыт для мецоры, его дома не подвержены язве стен, и гер-тошав не поселяется внутри его освящённых пределов.',
      es: 'Como ciudad amurallada del Campamento de Israel, ningún metzorá entra en Jerusalén, sus casas no contraen tzaraat y no se otorga residencia al guer toshav.',
    },
    rationale: {
      en: 'The fortified city walls mark the first consecrated threshold of Jerusalem’s ascending levels of Kedushah leading inward to Har HaBayis and the Kodesh HaKodashim (Mishnah Keilim 1:6–9).',
      he: 'חומות העיר ושעריה מסמנים את מדרגת הקדושה הראשונה של ירושלים העולה והולכת עד הר הבית וקודש הקודשים.',
      yi: 'די מויערן און טויערן פון דער שטאט צייכענען די ערשטע מדרגה פון קדושה וואס שטייגט ארויף ביז קודש הקודשים.',
      fr: 'Les murailles et portes marquent le premier seuil consacré des degrés croissants de sainteté menant jusqu’au Saint des Saints.',
      ru: 'Городские стены и ворота обозначают первую ступень восходящей святости, ведущей к Храмовой горе и Святая Святых.',
      es: 'Las murallas y puertas marcan el primer umbral consagrado de los grados ascendentes de santidad hacia el Lugar Santísimo.',
    },
    visualDemo: {
      en: 'The guarded city gates along the First, Second, and Third Walls define the sacred municipal boundary separating intra-mural Jerusalem from extra-mural workshops, tombs, and farms.',
      he: 'שערי החומה הראשונה, השנייה והשלישית תוחמים את גבול קדושת העיר שבין פנים ירושלים לבין הכבשונות, הקברים והמשקים שבחוץ.',
      yi: 'די טויערן פון די שטאט מויערן טיילן אפ די הייליקע שטאט אינעווייניק פון די אויוונס, קברים און פארמס אינדרויסן.',
      fr: 'Les portes gardées des trois murailles matérialisent la limite sacrée séparant la ville intérieure des fours, tombeaux et fermes extérieurs.',
      ru: 'Охраняемые ворота стен ясно очерчивают священную границу между внутренним городом и вынесенными наружу печами, гробницами и хозяйствами.',
      es: 'Las puertas de las murallas demarcan el límite sagrado que separa el interior de la ciudad de los hornos, tumbas y granjas exteriores.',
    },
    citations: [
      { work: 'Bavli Bava Kamma', ref: '82b' },
      { work: 'Mishnah Keilim', ref: '1:7' },
      { work: 'Bamidbar', ref: '5:2' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '7:14' },
    ],
    eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    worldPosM: [-398, 0],
    insideWalls: true,
    siteIds: [],
  },
];

export const TEN_GEZEIROS_MAP: Readonly<Record<GezeirahId, TenGezeirahEntry>> = Object.fromEntries(
  TEN_GEZEIROS.map((entry) => [entry.id, entry]),
) as Readonly<Record<GezeirahId, TenGezeirahEntry>>;

/**
 * Paquete de superposiciones en español (`es`): estudio inspector 3D de Keilim,
 * zonas y controles del minimapa, lente de certeza de las fuentes, marcadores
 * de hallazgos arqueológicos, brújula del horizonte, estratigrafía y recorrido
 * histórico, corte arquitectónico del Santuario, referencia de escala real y
 * tabla comparativa de las seis épocas.
 *
 * Módulo de datos puros — sin importaciones en tiempo de ejecución.
 * Convención reverente: se emplea siempre «Hashem», «Di-s» o «el Eterno».
 */
import type { LocaleEraComparisonRow, LocaleScaleRef } from './types';

// ---------------------------------------------------------------------------
// 1. Interfaz del Estudio Inspector 3D de Keilim (`src/ui/keilimInspectorUi.ts`)
// ---------------------------------------------------------------------------

export const ES_KEILIM_UI: Readonly<Record<string, string>> = {
  dialogLabel: 'Inspector 3D del Estudio de Vasos Sagrados',
  studioBadge: 'Estudio 3D de Keilim',
  categorySwitcher: 'Elija una categoría',
  vesselSwitcher: 'Elija un vaso sagrado',
  resetView: 'Restablecer vista',
  fullSource: 'Fuente completa de la Torá',
  exitStudio: 'Salir del estudio',
  controlsLabel: 'Controles de inspección',
  presetsLabel: 'Vistas rápidas predefinidas',
  presetAssembled: 'Ensamblado',
  presetExploded: 'Despiece',
  presetXray: 'Rayos X',
  presetCutaway: 'Corte',
  compareBtn: 'Comparar lado a lado',
  compareOffBtn: 'Salir de comparación',
  comparePrimary: 'Fuente primaria de la Torá',
  compareArch: 'Contexto arqueológico',
  explodeTitle: 'Vista en despiece',
  explodeBtn: 'Separar',
  assembleBtn: 'Ensamblar',
  cutawayTitle: 'Plano de corte',
  axisOff: 'No',
  axisX: 'X',
  axisY: 'Y',
  axisZ: 'Z',
  sliceDepth: 'Profundidad del corte',
  flipSlice: 'Invertir lado',
  xrayShell: 'Cubierta en rayos X',
  quickXray: 'Rayos X',
  turntable: 'Girar',
  partsHeading: 'Desglose halájico de piezas',
  partsCount: '{0} piezas',
  showAll: 'Mostrar todo',
  shellBadge: 'Cubierta',
  measureLabel: 'Dimensiones',
  sourceLabel: 'Fuente de la Torá',
  collapseParts: 'Mostrar u ocultar la lista de piezas',
  studioHint: 'Arrastre para orbitar · Desplace la rueda para acercar o alejar · Haga clic en cualquier pieza para inspeccionar',
  mobileHint: 'Arrastre para orbitar · Pellizque para acercar o alejar · Toque cualquier pieza 3D',
  tabControls: 'Controles',
  tabParts: 'Piezas ({0})',
  minimizeDock: 'Minimizar controles',
  partDetails: 'Detalles',
  clearSelection: 'Limpiar selección',
  shittosHeading: 'Shittot sobre este vaso',
  shittosCount: '{0} shittot',
  shittosCountOne: '1 shittah',
  archFullSource: 'Fuente de contexto arqueológico',
  archPartsHeading: 'Desglose arqueológico de piezas',
  archSourceLabel: 'Fuente arqueológica',
  scrollLeft: 'Desplazar a la izquierda',
  scrollRight: 'Desplazar a la derecha',
  amahAria: 'Estándar de amá activo: {0} cm',
  chazonIshTag: '{0} · Jazón Ish {1} cm',
};

// ---------------------------------------------------------------------------
// 2. Zonas de Kedushá e interfaz del minimapa (`src/ui/minimap.ts`)
// ---------------------------------------------------------------------------

export const ES_MINIMAP_ZONES: Readonly<Record<string, { readonly name: string; readonly entryRule: string }>> = {
  outside: {
    name: 'Fuera de Har HaBayit',
    entryRule: 'Más allá del Monte no rigen sus normas de entrada.',
  },
  present_har_habayis: {
    name: 'Har HaBayit hoy',
    entryRule: 'Dentro del muro de contención herodiano — mostrando el límite sagrado de 500 × 500 amot.',
  },
  present_outside: {
    name: 'Fuera de Har HaBayit',
    entryRule: 'Más allá de los límites del Monte.',
  },
  herodian_expansion: {
    name: 'Ampliación herodiana',
    entryRule: 'Dentro del recinto de contención de Herodes (~488 × 280 m), fuera del límite sagrado de 500 × 500 amot de Har HaBayit.',
  },
  har_habayis: {
    name: 'Har HaBayit',
    entryRule: 'No pueden entrar un zav, zavá, nidá ni yoledet.',
  },
  outer_court: {
    name: 'Ezrat HaJitzoná',
    entryRule: 'El pueblo entra para postrarse y adorar en los días señalados.',
  },
  great_court: {
    name: 'El Gran Patio',
    entryRule: 'La congregación se reúne ante la Casa para orar.',
  },
  chel: {
    name: 'Jeil',
    entryRule: 'No pueden entrar no judíos ni quienes hayan contraído impureza por un difunto.',
  },
  ezras_nashim: {
    name: 'Ezrat Nashim',
    entryRule: 'Tras la inmersión, quien está en estado de tevul yom debe aguardar hasta la puesta del sol.',
  },
  ezras_yisrael: {
    name: 'Ezrat Yisrael',
    entryRule: 'La purificación requiere haber presentado las ofrendas obligatorias correspondientes.',
  },
  azarah: {
    name: 'Azará',
    entryRule: 'Kohanim, e israelitas únicamente cuando es necesario para sus ofrendas.',
  },
  bein_haulam_velamizbeach: {
    name: 'Bein HaUlam VeLaMizbeaj',
    entryRule: 'Kohanim aptos, con el cabello recortado y vestiduras intactas.',
  },
  ulam: {
    name: 'Ulam',
    entryRule: 'Kohanim aptos, con el cabello recortado y vestiduras intactas.',
  },
  heichal: {
    name: 'Heijal',
    entryRule: 'Kohanim en servicio tras santificar sus manos y pies.',
  },
  kodesh_hakodashim: {
    name: 'Kodesh HaKodashim',
    entryRule: 'Únicamente el Kóhen Gadol durante el servicio de Yom Kipur.',
  },
  sanctuary_roof: {
    name: 'Techo del Santuario',
    entryRule: 'Elevado sobre los patios del Santuario; solo se accede para reparaciones y mantenimiento esenciales.',
  },
  pre_temple_threshing_floor: {
    name: 'Monte Moriá · Era de Aravná',
    entryRule: 'Antes de que existiera el Beit HaMikdash, David compró la era de Aravná para erigir allí el altar.',
  },
  temple_ruins: {
    name: 'Har HaBayit · Sitio del Templo',
    entryRule: 'La santidad del lugar sagrado perdura incluso cuando la Casa no está en pie.',
  },
  camp: {
    name: 'Fuera del Mishkán',
    entryRule: 'El patio comienza en la entrada del recinto.',
  },
  mishkan_courtyard: {
    name: 'Patio del Mishkán',
    entryRule: 'Aquí sirven los Kohanim. Quienes traen ofrendas se acercan en estado de pureza.',
  },
  ohel_moed: {
    name: 'Ohel Moed',
    entryRule: 'Los Kohanim entran para el servicio tras lavarse las manos y los pies.',
  },
  shiloh_courtyard: {
    name: 'Patio de Shiló',
    entryRule: 'Los Kodshei Kodashim se comen dentro del patio. Los Kodashim Kalim pueden comerse en cualquier lugar desde donde se vea Shiló.',
  },
  shiloh_heichal: {
    name: 'Heijal de Shiló',
    entryRule: 'Los Kohanim entran para el servicio tras lavarse las manos y los pies.',
  },
  shiloh_surroundings: {
    name: 'Alrededores de Shiló',
    entryRule: 'Mientras el Mishkán permaneció aquí, estaban prohibidas las ofrendas en altares privados.',
  },
};

export const ES_MINIMAP_UI: Readonly<Record<string, string>> = {
  mapName: 'Mapa del Templo',
  presentMapName: 'Har HaBayit',
  tapOpen: 'toque para abrir',
  tapFold: 'toque para plegar',
  zoomOut: 'Mostrar todo Har HaBayit',
  zoomIn: 'Mostrar la Azará de cerca',
  canvasAria: 'Haga clic en el mapa o use las flechas para desplazarse',
  entryPrefix: 'Entrada · ',
  compassN: 'N',
  compassE: 'E',
  compassS: 'S',
  compassW: 'O',
  gateOuterEast: 'Puerta exterior oriental',
  gateOuterNorth: 'Puerta exterior norte',
  gateOuterSouth: 'Puerta exterior sur',
  gateInnerEast: 'Puerta interior oriental',
  gateInnerNorth: 'Puerta interior norte',
  gateInnerSouth: 'Puerta interior sur',
  placeMizbeach: 'Mizbeaj',
  placeKiyor: 'Kiyor',
  gateCourtyard: 'Puerta del patio',
  gateOhelMoed: 'Entrada del Ohel Moed',
  gateShilohDoorway: 'Entrada de la Casa',
  gateGreatCourt: 'Puerta del Gran Patio',
  gateInnerCourt: 'Puerta del patio interior',
  placeYamShelShlomo: 'Yam Shel Shlomo',
  placeYachin: 'Yajín',
  placeBoaz: 'Boaz',
  placeMechonosNorth: 'Mejonot · norte',
  placeMechonosSouth: 'Mejonot · sur',
  gateEzraAzarahEast: 'Puerta oriental de la Azará',
  gateNashimEast: 'Puerta oriental de Ezrat Nashim',
  gateAzarahNorth: 'Puerta norte de la Azará',
  gateAzarahSouth: 'Puerta sur de la Azará',
  gateDouble: 'Sha’arei Juldá · Puerta Doble',
  gateTriple: 'Sha’arei Juldá · Puerta Triple',
  placeRobinson: 'Arco de Robinson',
  gateWilson: 'Sha’ar Kiponus · Arco de Wilson',
  gateTadi: 'Sha’ar Tadi',
  gateShushan: 'Sha’ar Shushán',
  placeAntonia: 'Fortaleza Antonia',
  gateNashimNorth: 'Puerta norte de Ezrat Nashim',
  gateNashimSouth: 'Puerta sur de Ezrat Nashim',
  gateNikanor: 'Sha’ar Nikanor',
  gateNitzotz: 'Sha’ar HaNitzotz',
  gateKorban: 'Sha’ar HaKorban',
  gateMayim: 'Sha’ar HaMayim',
  gateBechoros: 'Sha’ar HaBejorot',
  gateDelek: 'Sha’ar HaDelek',
  placeBeisHaMoked: 'Beit HaMoked',
  placeLishkasHaGazis: 'Lishkat HaGazit',
  placeLishkasPinchas: 'Lishkat Pinjas HaMalbish',
  placeLishkasOseiChavitin: 'Lishkat Osei Javitin',
};

// ---------------------------------------------------------------------------
// 3. Lente de certeza de las fuentes (`src/builders/certaintyLens.ts`)
// ---------------------------------------------------------------------------

export const ES_CERTAINTY_LENS: Readonly<Record<string, string>> = {
  title: 'Certeza de las fuentes',
  legendLabel: 'Leyenda de certeza de las fuentes',
  hintIdle: 'Haga clic en una categoría para aislarla',
  hintFiltered: 'Mostrando:',
  showAll: 'Todo',
  explicit: 'Explícito en la Torá y Jazal',
  derived: 'Calculado a partir de las medidas',
  locked: 'Elección halájica entre shittot',
  reconstruction: 'Reconstrucción arquitectónica',
  archaeology: 'Contexto arqueológico',
};

// ---------------------------------------------------------------------------
// 4. Marcadores de hallazgos arqueológicos, brújula, estratigrafía y recorrido
//    (`src/builders/contextPinsAndHorizon.ts`)
// ---------------------------------------------------------------------------

export const ES_CONTEXT_PINS: Readonly<Record<string, string>> = {
  // Interfaz
  flyTo: 'Volar allí',
  source: 'Fuente',
  studio: 'Estudio 3D',
  close: 'Cerrar',
  pinsAria: 'Marcadores de hallazgos arqueológicos',
  compassAria: 'Brújula del horizonte topográfico',
  stratTitle: 'Fases de mampostería',
  stratPreHerodian: 'Muro oriental preherodiano y jashmonai (al norte de la Junta Recta)',
  stratHerodian: 'Ampliación herodiana de margen labrado (SO, sur, Robinson y Wilson)',
  stratOphel: 'Línea del Ofel del Primer Templo y Nejemías',
  journeyTitle: 'Recorrido del Arón y el Mishkán',
  journeyJump: 'Ver época',
  journeyPrimary: 'Torá y sitio',
  journeyContext: 'Contexto',
  // Puntos cardinales
  cardinal_n: 'N',
  cardinal_ne: 'NE',
  cardinal_e: 'E',
  cardinal_se: 'SE',
  cardinal_s: 'S',
  cardinal_sw: 'SO',
  cardinal_w: 'O',
  cardinal_nw: 'NO',
  // Marcadores — Mishkán
  pin_mishkan_dyes_title: 'Contexto de los tintes sagrados',
  pin_mishkan_dyes_note: 'Paralelos de zonas áridas de púrpura real, escarlata de quermes y combustible de acacia que ilustran las cubiertas del Mishkán.',
  pin_mishkan_mirrors_title: 'Contexto de espejos de bronce',
  pin_mishkan_mirrors_note: 'Espejos de mano fundidos en cobre y bronce de la Edad del Bronce Tardío que ilustran el Kiyor forjado con mar’ot ha-tzov’ot.',
  pin_mishkan_tent_title: 'Paralelos de tiendas portátiles',
  pin_mishkan_tent_note: 'Paralelos textuales de santuarios modulares de madera y basas del antiguo Cercano Oriente comparables a la estructura de los Kerashim.',
  pin_mishkan_eival_horizon_title: 'Horizonte de Har Eival y Guilgal',
  pin_mishkan_eival_horizon_note: 'Horizonte oriental del pacto que vincula el Mizbeaj con los recintos en forma de huella del valle del Jordán y el debate sobre el altar de Har Eival.',
  // Marcadores — Shiló
  pin_shiloh_area_c_title: 'Área C · Tinajas de borde con collar',
  pin_shiloh_area_c_note: 'Almacenes con pilares de la Edad del Hierro I que albergaban siete tinajas grandes y grano carbonizado del incendio del Estrato V (1050–1000 a. e. c.).',
  pin_shiloh_area_d_title: 'Área D · Silos de grano',
  pin_shiloh_area_d_note: 'Silos de grano revestidos de piedra de la Edad del Hierro I en el flanco noreste, junto al perímetro excavado de Tel Shiló.',
  pin_shiloh_area_h1_title: 'Meseta norte del Área H1',
  pin_shiloh_area_h1_note: 'Terraza norte excavada en la roca por Wilson y muros monumentales preliminares del Área H1 (a la espera de revisión final por pares).',
  pin_shiloh_altar_horns_title: 'Contexto de cuernos de altar',
  pin_shiloh_altar_horns_note: 'Cuernos preliminares de altar de piedra caliza (2019) hallados en contextos secundarios; distintos del Mizbeaj revestido de cobre descrito en la Torá.',
  pin_shiloh_ein_seilun_title: 'Manantial de Ein Seilún',
  pin_shiloh_ein_seilun_note: 'Manantial situado a ~1 km al noreste por Wadi Seilún, acorde con las referencias regionales de Shoftim 21:19 y junto a mikva’ot de pureza posteriores.',
  // Marcadores — Primer Templo
  pin_rishon_ophel_gate_title: 'Puerta salomónica del Ofel',
  pin_rishon_ophel_gate_note: 'Puerta excavada de cuatro cámaras y línea de fortificación de la Edad del Hierro II a lo largo de la ladera sur del Ofel.',
  pin_rishon_gihon_title: 'Torre del manantial de Guijón',
  pin_rishon_gihon_note: 'Fortificación ciclópea que protege el manantial perenne de Jerusalén en el Kidrón y el conducto del Canal II.',
  pin_rishon_broad_wall_title: 'Muro Ancho y Torre Israelita',
  pin_rishon_broad_wall_note: 'Muralla defensiva de 7 m de ancho de fines del siglo VIII a. e. c., erigida por el rey Jizkiyahu para proteger el barrio Mishné en la colina occidental.',
  pin_rishon_bullae_title: 'Casa de las Bulas',
  pin_rishon_bullae_note: 'Archivo del Área G incendiado en el año 586 a. e. c. que preservó decenas de impresiones de sellos hebreos, incluido Guemaryahu ben Shafán.',
  pin_rishon_givati_moat_title: 'Foso defensivo de Guivatí',
  pin_rishon_givati_moat_note: 'Foso defensivo excavado en la roca del Primer Templo que separaba el acceso al Ofel de la cresta inferior de la Ciudad de David.',
  pin_rishon_givati_channel_title: 'Canal de agua de Guivatí',
  pin_rishon_givati_channel_note: 'Canal real revestido de estuco que flanquea la ladera occidental al norte de la cresta de la Ciudad de David.',
  pin_rishon_ketef_hinnom_title: 'Dirección de Ketef Hinom',
  pin_rishon_ketef_hinnom_note: 'Al suroeste, cruzando el valle de Hinom: amuletos de plata de fines del Primer Templo inscritos con Birkat Kohanim.',
  // Marcadores — Segundo Templo (Ezra)
  pin_ezra_nehemiah_tower_title: 'Torre norte de Nejemías',
  pin_ezra_nehemiah_tower_note: 'Línea de fortificación del período persa reparada sobre la cresta oriental de la Ciudad de David (Área G).',
  pin_ezra_acra_title: 'Acra seléucida',
  pin_ezra_acra_note: 'Torre fortificada, glacis y asas rodias selladas excavadas bajo el estacionamiento de Guivatí.',
  pin_ezra_baris_title: 'Baris jashmonai',
  pin_ezra_baris_note: 'Ciudadela jashmonai del noroeste (HaBirá) y acueducto septentrional de ~80 m cortado en la roca.',
  pin_ezra_kishle_title: 'Primer Muro en el Kishle',
  pin_ezra_kishle_note: 'Segmento de cimiento del Primer Muro jashmonai revelado en el recinto del Kishle (dic. 2025).',
  pin_ezra_yehud_title: 'Asas de tinajas Yehud',
  pin_ezra_yehud_note: 'Asas de tinajas de épocas persa y jashmonai selladas con «Yehud» y «Yrslm» procedentes del Ofel y la Ciudad de David.',
  // Marcadores — Segundo Templo (Herodiano)
  pin_sheni_robinson_title: 'Arco de Robinson',
  pin_sheni_robinson_note: 'Escalera monumental que arrancaba del muro de contención suroeste sobre la calle herodiana y los escombros del año 70 e. c.',
  pin_sheni_trumpeting_title: 'Piedra de las Trompetas',
  pin_sheni_trumpeting_note: 'Inscripción del pináculo suroeste «Al lugar del toque de trompeta», que señala los toques de shofar de Shabat.',
  pin_sheni_wilson_title: 'Arco de Wilson',
  pin_sheni_wilson_note: 'Amplia calzada abovedada que cruzaba el valle del Tiropeón desde la Ciudad Alta hasta el Muro Occidental.',
  pin_sheni_double_gate_title: 'Cúpulas de la Puerta Doble',
  pin_sheni_double_gate_note: 'Ornamentadas cúpulas rebajadas de piedra caliza tallada herodiana en el vestíbulo occidental de las Puertas de Juldá.',
  pin_sheni_soreg_title: 'Advertencia del Soreg',
  pin_sheni_soreg_note: 'Barrera baja en celosía con inscripciones de advertencia en griego que marcaba el límite del Jeil.',
  pin_sheni_shiloach_title: 'Estanque de Shiloaj',
  pin_sheni_shiloach_note: 'Estanque escalonado de inmersión del Segundo Templo que alimentaba la amplia Calle del Peregrinaje hasta el Monte.',
  pin_sheni_bethesda_title: 'Estanques de Betesda',
  pin_sheni_bethesda_note: 'Dos depósitos septentrionales excavados en la roca que abastecían al Monte y a los barrios orientales mediante acueductos elevados.',
  pin_sheni_western_stone_title: 'La Piedra Occidental',
  pin_sheni_western_stone_note: 'Monolito de 13.55 m en los túneles del Muro Occidental al norte del Arco de Wilson, con un peso aproximado de 570 toneladas métricas.',
  pin_sheni_straight_joint_title: 'Junta Recta Oriental',
  pin_sheni_straight_joint_note: 'Costura vertical a ~32 m al norte de la esquina sureste, donde la mampostería labrada herodiana colinda con hiladas anteriores.',
  // Marcadores — Tercer Templo
  pin_shlishi_cave_title: 'Cueva bajo la Even HaShtiyah',
  pin_shlishi_cave_note: 'Cámara natural excavada en la roca directamente debajo de la cima rocosa de la Piedra Fundacional.',
  pin_shlishi_cistern_8_title: 'Cisterna n.º 8 · El Gran Mar',
  pin_shlishi_cistern_8_note: 'Inmenso depósito excavado en la roca de ~10,000–12,000 m³ entre las Puertas de Juldá Doble y Triple.',
  pin_shlishi_ritmeyer_title: 'Escalón de 500 amot (Ritmeyer)',
  pin_shlishi_ritmeyer_note: 'Escarpe tallado en la roca en la explanada noroeste interpretado por Leen Ritmeyer como línea preherodiana del muro de 500 amot.',
  pin_shlishi_bedrock_title: 'Lecho rocoso de Har HaMoriá',
  pin_shlishi_bedrock_note: 'Curvas de nivel del lecho rocoso subterráneo que descienden abruptamente hacia el este rumbo al Kidrón y hacia el oeste rumbo al Tiropeón.',
  // Referencias de brújula — Jerusalén
  landmark_jerusalem_45: 'Monte Scopus',
  landmark_jerusalem_90: 'Har HaZeitim',
  landmark_jerusalem_180: 'Ir David / Silwán',
  landmark_jerusalem_225: 'Valle de Hinom',
  landmark_jerusalem_270: 'Ciudad Alta',
  landmark_jerusalem_315: 'Nebi Samuel',
  // Referencias de brújula — Shiló
  landmark_shiloh_0: 'Cresta de Levoná',
  landmark_shiloh_90: 'Wadi Seilún',
  landmark_shiloh_180: 'Emek Shiló',
  landmark_shiloh_270: 'Derej HaAvot',
  // Referencias de brújula — Mishkán
  landmark_mishkan_0: 'Dan',
  landmark_mishkan_90: 'Majané Yehudá',
  landmark_mishkan_180: 'Reuvén',
  landmark_mishkan_270: 'Efrayim',
  // Estaciones del recorrido (9)
  station_sinai_label: 'Sinaí',
  station_sinai_duration: '40 años en el desierto',
  station_sinai_detail: 'Mishkán portátil erigido el 1 de Nisán; recorrió los campamentos del desierto.',
  station_gilgal_label: 'Guilgal',
  station_gilgal_duration: '14 años',
  station_gilgal_detail: 'Primera estación en Eretz Yisrael durante la conquista y la repartición tribal (Zevajim 118b).',
  station_har_eival_label: 'Har Eival',
  station_har_eival_duration: 'Día del pacto',
  station_har_eival_detail: 'Asamblea nacional de bendiciones y maldiciones en torno al Arón y al Mizbeaj de piedra (Yehoshua 8).',
  station_shiloh_label: 'Shiló',
  station_shiloh_duration: '369 años',
  station_shiloh_detail: 'Casa de piedra (Beit Avanim) cubierta con Yeri’ot; santuario central de la época de los Jueces.',
  station_eben_ezer_label: 'Even HaÉzer',
  station_eben_ezer_duration: '7 meses de exilio',
  station_eben_ezer_detail: 'Destrucción de Shiló y captura temporal del Arón (Shmuel I 4–5).',
  station_beis_shemesh_label: 'Beit Shemesh',
  station_beis_shemesh_duration: 'Regreso en la cosecha',
  station_beis_shemesh_detail: 'Retorno del Arón en carreta al campo de Yehoshua de Beit Shemesh (Shmuel I 6).',
  station_kiryat_yearim_label: 'Kiryat Ye’arim',
  station_kiryat_yearim_duration: '20 años',
  station_kiryat_yearim_detail: 'Lugar de descanso del Arón en la casa de Avinadav, sobre la colina, hasta el rey David (Shmuel I 7).',
  station_nov_givon_label: 'Nov y Guivón',
  station_nov_givon_duration: '57 años',
  station_nov_givon_detail: 'Servicio sacerdotal combinado en Nov (13 años) y el gran Mizbeaj en Guivón (44 años).',
  station_jerusalem_label: 'Jerusalén / Har HaMoriá',
  station_jerusalem_duration: 'Casa eterna',
  station_jerusalem_detail: 'Emplazamiento permanente adquirido en Goren Aravná, donde el rey Shlomó construyó el Beit HaMikdash.',
};

// ---------------------------------------------------------------------------
// 5. Corte y esquema del Santuario (`src/builders/sanctuaryCutaway.ts`)
// ---------------------------------------------------------------------------

export const ES_CUTAWAY: Readonly<Record<string, string>> = {
  // 4 entradas al Devir en Yom Kipur (+ Tefilá Ketzará)
  entry_inner_ketores_title: 'Entrada 1 · Ketoret y brasas ardientes',
  entry_inner_ketores_sub: 'Lleva el brasero y el cucharón de incienso; coloca el brasero sobre la Even HaShtiyah (Yoma 5:1)',
  entry_short_prayer_title: 'Afuera · Tefilá Ketzará',
  entry_short_prayer_sub: 'Breve oración en el Heijal exterior para que el pueblo no tema que haya muerto dentro (Yoma 5:1, 53b)',
  entry_hazaos_par_title: 'Entrada 2 · Aspersión de la sangre del toro',
  entry_hazaos_par_sub: 'Una aspersión hacia arriba y siete hacia abajo frente a la Even HaShtiyah (Yoma 5:3)',
  entry_hazaos_sair_title: 'Entrada 3 · Aspersión de la sangre del macho cabrío',
  entry_hazaos_sair_sub: 'El mismo patrón 1 + 7 dentro del Devir, luego sobre la Parojet y el Altar de Oro (Yoma 5:4)',
  entry_retrieve_vessels_title: 'Entrada 4 · Retiro del Kaf y la Majtá',
  entry_retrieve_vessels_sub: 'Última entrada con vestiduras blancas de lino tras las ofrendas vespertinas para retirar el cucharón y el brasero (Yoma 7:4)',
  // SVG de Amah Traksin y comparación
  traksinAria: 'Comparación en planta de Amah Traksin',
  singleVeilTitle: 'Un solo velo (Josefo)',
  holyOfHolies: 'Kodesh HaKodashim',
  heichal: 'Heijal',
  singleVeilSub: 'Una sola cortina (Guerra 5.5.5)',
  amahTraksinTitle: 'Amah Traksin · 2 cortinas (Yoma 5:1)',
  evenHaShtiyah: 'Even HaShtiyah',
  evenHaShtiyahCm: '({0} cm)',
  traksinFooter: 'Sur → 1 amá ({0} cm) → Norte',
  // SVG del Primer Templo
  rishonAria: 'Planta del Primer Templo · muro macizo Amah Traksin, Arón y Keruvim',
  rishonTitle: 'Primer Templo · Muro divisorio macizo de 1 amá · 30 amot de alto (Melajim I 6:2–16)',
  aron: 'Arón',
  olivewoodCheruvim: 'Keruvim de madera de olivo',
  devirSize: 'Devir · 20 × 20 amot',
  heichalSize: 'Heijal · 40 × 20 amot',
  incenseAltar: 'Altar del Incienso',
  rishonFooter: 'Muro divisorio de cedro y oro, 1 amá ({0} cm) de espesor · puerta central al Devir',
  // SVG del Mishkán y Shiló
  shilohSvgTitle: 'Shiló · Recinto de piedra y techo tejido · Una sola Parojet',
  mishkanSvgTitle: 'Mishkán · Tablones Kerashim de acacia y una sola Parojet (Shemot 26)',
  shilohSvgFooter: 'Muros bajos de piedra cubiertos por Yeri’ot tejidas · 1 amá = {0} cm',
  mishkanSvgFooter: 'Kerashim de acacia revestidos de oro, 10 amot de alto · una sola Parojet · 1 amá = {0} cm',
  kaporesCheruvim: 'Kaporet y Keruvim',
  kodeshSize: 'Kodesh · 20 × 10 amot',
  // SVG de sección de túneles de las Puertas de Juldá
  huldahAria: 'Corte esquemático de los túneles de las Puertas de Juldá, ascenso vertical modelado de {0} a {1} m',
  huldahTitle: 'Corte de las Puertas de Juldá · Ascenso de {0}–{1} m bajo el Pórtico Real',
  royalStoa: 'Pórtico Real',
  existingLabel: 'existente',
  reconstructedLabel: 'reconstruido',
  verticalRiseLabel: 'ascenso vertical',
  mikvaosAndSteps: 'Mikva’ot y escaleras',
  vaultedTunnel: 'Túnel abovedado',
  templePlaza: 'Explanada del Templo',
  huldahFooter: 'Mikva’ot → Puerta de Juldá → túnel ascendente → Explanada del Templo (esquemático)',
  // Pila vertical de 100 amot
  stack_blade: 'Koleh Orev · hoja de hierro afilada como una espada',
  stack_parapet: 'Ma’akeh · parapeto',
  stack_lime_roof: 'Ma’azivah · techo de yeso y piedra',
  stack_beams: 'Tikrá · vigas de cedro',
  stack_void: 'Beit Dilfá · cámara hueca de drenaje',
  stack_cornice_upper: 'Kiyor · cornisa tallada',
  stack_upper: 'Aliyá · cámara superior',
  stack_lime_upper: 'Ma’azivah · yeso del suelo superior',
  stack_cornice_lower: 'Kiyor · friso sobre el cielorraso dorado',
  stack_hall: 'Heijal · sala del Santuario',
  stack_base: 'Otem · podio macizo de piedra',
  stackSource: 'Middot 4:6 · Rambam, Peirush HaMishnah (294r) · Hiljot Beit HaBejirá 4:3',
  stackExplanation: 'Cada hueco de dos amot entre cielorrasos recogía el agua de lluvia que se filtraba desde arriba, impidiendo que goteara dentro del Santuario.',
  stackThirdNote: 'Yejezkel no especifica la altura del Santuario. Las 100 amot mostradas aquí siguen Middot 4:6 e Hiljot Beit HaBejirá 4:3 (véase 1:4).',
  // Notas explicativas
  noteTraksin: 'En el Segundo Templo había dos cortinas separadas por 1 amá ({0} cm — Amah Traksin): la exterior recogida hacia el sur y la interior hacia el norte. El Kóhen Gadol caminaba hacia el norte por el estrecho corredor de piedra hasta la Even HaShtiyah de 3 etzbaot ({1} cm).',
  noteRishon: 'En el Primer Templo, un muro divisorio macizo de cedro y oro de 1 amá ({0} cm) de espesor (Amah Traksin — Bava Batra 3a; Melajim I 6:16) separaba el Heijal de 30 amot de altura del Devir, donde se hallaba el Arón bajo dos Keruvim de madera de olivo cuyas alas abarcaban la sala (Melajim I 6:23–28).',
  noteShiloh: 'En Shiló, muros bajos de piedra sostenían las cubiertas tejidas de Yeri’ot por encima (Zevajim 118a). Una sola Parojet tejida con cuatro hilos, sin hilo de oro (Shemot 26:31), dividía el Kodesh del Kodesh HaKodashim donde se hallaban el Arón y la Kaporet (a escala de {0} cm por amá).',
  noteMishkan: 'En el Mishkán, los Kerashim de acacia revestidos de oro se alzaban a 10 amot de altura (Shemot 26:15–29), y una sola Parojet tejida con cuatro hilos, sin hilo de oro (Shemot 26:31), separaba el Kodesh del Kodesh HaKodashim donde se hallaban el Arón y la Kaporet (a escala de {0} cm por amá).',
  noteHuldah: 'Los peregrinos se sumergían en los mikva’ot tallados en la roca, con divisores centrales en las escaleras, al pie de las Escaleras del Sur, entraban por las Puertas de Juldá Doble y Triple y ascendían por túneles abovedados bajo el Pórtico Real hasta la explanada de Har HaBayit. En este modelo, el ascenso vertical desde el suelo del vestíbulo hasta la salida es de {0} m en las entradas existentes y de unos {1} m en las Puertas Doble y Triple reconstruidas. Eso es ascenso, no longitud del túnel: la longitud en planta es de unos {2} m en las existentes y {3} m en las reconstruidas.',
  // Encabezado y pestañas de la tarjeta
  kickerRishon: 'Corte arquitectónico · Primer Templo',
  kickerShiloh: 'Corte arquitectónico · Shiló',
  kickerMishkan: 'Corte arquitectónico · Mishkán',
  kickerDefault: 'Corte y esquema arquitectónico',
  headingRishon: 'Muro divisorio macizo · 30 amot · Arón y Keruvim',
  headingShiloh: 'Shiló · Recinto de piedra y techo tejido · Una sola Parojet',
  headingMishkan: 'Mishkán · Kerashim de 10 amot · Una sola Parojet',
  headingStackShlishi: 'Tercer Templo · 100 amot de altura',
  headingStackSheni: 'Segundo Templo · 100 amot de altura',
  headingDefault: 'Amah Traksin · 4 entradas · Sección de Juldá',
  tabRishon: 'Muro Amah Traksin',
  tabShiloh: 'Parojet y recinto',
  tabMishkan: 'Una sola Parojet',
  tabTraksin: 'Amah Traksin',
  tabEntries: '4 entradas',
  tabHuldah: 'Ascenso Juldá',
  tabStack: '100 amot',
  expand: 'Expandir',
  minimize: 'Minimizar',
  close: 'Cerrar',
};

// ---------------------------------------------------------------------------
// 6. Referencia de escala real (`src/builders/scaleReference.ts`)
// ---------------------------------------------------------------------------

export const ES_SCALE_REF: LocaleScaleRef = {
  sanctuaryLabel: (amos: number, m: string, stories: number) => `${amos} amot · ${m} m (~${stories} pisos)`,
  tower15Label: 'Torre de 15 pisos · 46 m',
  towerBenchLabel: (stories: number, m: string) => `Torre de ${stories} pisos · ${m} m`,
  humanLabel: 'Persona · 1.75 m',
  fieldHerodian: 'Campo de fútbol (100 × 50 m) · Monte de Herodes: 488 m de largo',
  fieldMount: (m: number) => `Campo de fútbol (100 × 50 m) · Har HaBayit: ${m} × ${m} m`,
  stoneLabel: 'Una piedra herodiana · 13.6 m (~570 toneladas)',
};

// ---------------------------------------------------------------------------
// 7. Tabla comparativa de las seis épocas (`src/ui/sourcesView.ts` + `src/data/erasProse.ts`)
// ---------------------------------------------------------------------------

export const ES_ERA_COMPARISON: Readonly<Record<string, LocaleEraComparisonRow>> = {
  footprint: {
    label: 'Huella del recinto',
    values: {
      mishkan: 'Patio de 100 × 50 amot (48 × 24 m)',
      shiloh: 'Recinto de piedra mostrado a 100 × 50 amot',
      bayis_rishon: 'No se indica ninguna medida en el Tanaj. Un patio interior de piedra labrada y cedro, y un gran patio alrededor',
      bayis_sheni_ezra: 'Límites iniciales inciertos. El modelo utiliza las dimensiones posteriores de los patios y un muro sencillo alrededor de 500 × 500 amot',
      bayis_sheni: 'Har HaBayit 500 × 500 amot (240 m); Azará 187 × 135; Ezrat Nashim 135 × 135',
      bayis_shlishi: 'Har HaBayit 500 × 500 amot (240 m); patio interior 100 × 100',
    },
    source: 'Shemot 27:9–18 • Melajim I 6:36, 7:12 • Middot 2:1, 2:5, 5:1 • Yejezkel 42:20, 40:47 • Zevajim 14:6',
  },
  'sanctuary-size': {
    label: 'Santuario: interior y altura',
    values: {
      mishkan: '30 × 10 × 10 amot: Kodesh 20 × 10, Kodesh HaKodashim 10 × 10',
      shiloh: '30 × 10 × 10 amot según el plano del Mishkán, con muros de piedra',
      bayis_rishon: '60 × 20 × 30 amot: Heijal 40, Devir 20 × 20 × 20; Ulam de 20 de ancho y 10 de fondo',
      bayis_sheni_ezra: '60 × 60 amot de altura y anchura, conforme al decreto de Kóresh',
      bayis_sheni: '100 × 100 × 100 amot, ancho al frente (100) y estrecho atrás (70); interior del Heijal 40 × 20 × 40',
      bayis_shlishi: '100 amot de este a oeste y 100 de altura; Heijal 40 × 20; Kodesh HaKodashim 20 × 20 × 20',
    },
    source: 'Shemot 26:15–33 • Melajim I 6:2–3, 6:16–20 • Middot 4:6–7 • Yejezkel 41:1–4, 41:13 • Zevajim 118a • Ezra 6:3',
  },
  entrance: {
    label: 'Entrada y columnas',
    values: {
      mishkan: 'Masaj sobre cinco columnas de acacia en basas de bronce',
      shiloh: 'Elí se sentaba junto a la jamba de la puerta. En el modelo aparece un dintel de madera sobre jambas de piedra',
      bayis_rishon: 'Yajín y Boaz, de 18 amot de altura con capiteles de 5 amot, delante del Ulam',
      bayis_sheni_ezra: 'Entrada sencilla de piedra con armazón interior de cedro. Dimensiones desconocidas',
      bayis_sheni: 'Puerta del Ulam de 40 × 20 amot bajo cinco vigas (Maltarot); vid dorada',
      bayis_shlishi: 'Ulam con dos columnas a sus lados; en este modelo se representan Yajín y Boaz',
    },
    source: 'Shemot 26:36–37 • Melajim I 7:15–22 • Middot 3:7–8 • Yejezkel 40:48–49 • Shmuel I 1:9 • Ezra 6:4',
  },
  'outer-court': {
    label: 'Patio exterior y Ezrat Nashim',
    values: {
      mishkan: 'Sin patio separado. El atrio tiene una sola puerta: un Masaj de 20 amot al este',
      shiloh: 'Un solo patio. Los Kodashim Kalim podían comerse en cualquier punto desde donde se divisara Shiló',
      bayis_rishon: 'Patio interior y gran patio. No se describe un patio de las mujeres',
      bayis_sheni_ezra: 'Se muestra una Ezrat Nashim amurallada antes de añadirse el Pórtico Real',
      bayis_sheni: 'Ezrat Nashim 135 × 135 amot, cuatro cámaras descubiertas de 40 × 40 y quince escalones curvos hacia Nikanor; Ezrat Yisrael y Ezrat Kohanim de 11 amot cada una',
      bayis_shlishi: 'Patio exterior con treinta cámaras; cuatro patios en las esquinas de 40 × 30 amot',
    },
    source: 'Shemot 27:13–16 • Divrei HaYamim II 4:9 • Middot 2:5–6 • Yejezkel 40:17–19, 46:21–22 • Meguilá 10a • Josefo, Antigüedades 15.11.5',
  },
  altar: {
    label: 'Altar exterior (Mizbeaj)',
    values: {
      mishkan: '5 × 5 × 3 amot de acacia revestida de bronce; cuatro cuernos; rejilla Majbar; rampa de tierra',
      shiloh: '5 × 5 × 3 amot en el modelo. Bronce relleno de piedras según Rabí Natán',
      bayis_rishon: 'Piedras enteras sin labrar: Yesod de 28 × 28 ascendiendo por Sóvev de 26 × 26 y Keranot de 24 × 24 hasta un hogar de 20 × 20 y 10 amot de altura (Rabí Yose)',
      bayis_sheni_ezra: 'Piedra encalada, ampliada de 28 × 28 a 32 × 32 amot, con rampa al sur',
      bayis_sheni: '32 × 32 amot en la base, cerca de 10 amot de altura y pira de 24 × 24; piedra sin labrar encalada; Kévesh de 32 × 16',
      bayis_shlishi: '32 × 32 amot en la base, cerca de 8.8 amot de altura según el plano de Middot; Kévesh de 32 × 16',
    },
    source: 'Shemot 27:1–8 • Zevajim 59a, 61b, 62a • Divrei HaYamim II 4:1 (Rashi) • Middot 3:1–4 • Zevajim 54a • Beit HaBejirá 1:13–14 • Ezra 3:2–3',
  },
  laver: {
    label: 'Fuente de abluciones (Kiyor, Yam Shel Shlomo)',
    values: {
      mishkan: 'Kiyor de cobre y su base Kanó; no se indica medida',
      shiloh: 'Kiyor de cobre entre el altar y la entrada',
      bayis_rishon: 'Yam Shel Shlomo, de 10 amot de diámetro y 5 de altura, sobre 12 toros; diez Mejonot con ruedas de 4 × 4 × 3 amot',
      bayis_sheni_ezra: 'En el modelo aparece un Kiyor sencillo al sur de la línea central',
      bayis_sheni: 'Kiyor de doce caños hecho por Ben Katín; un Mujní lo hace descender al agua',
      bayis_shlishi: 'Kiyor de doce caños, situado entre el Ulam y el altar',
    },
    source: 'Shemot 30:18–21 • Melajim I 7:23–39 • Middot 3:6 • Yoma 3:10 • Beit HaBejirá 1:6',
  },
  'menoros-shulchanos': {
    label: 'Menorot y Shuljanot',
    values: {
      mishkan: 'Una Menorah de siete lámparas, un Shulján con doce panes y un altar de oro',
      shiloh: 'La Menorah, el Shulján y el altar de oro del Mishkán',
      bayis_rishon: 'Shlomó añadió diez menorot y diez shuljanot. La Menorah y el Shulján de Moshé ocupan el centro, con cinco a cada lado',
      bayis_sheni_ezra: 'Una mesa y un altar de oro. La Menorah de los Jashmonaim pasó de hierro estañado a plata y luego a oro',
      bayis_sheni: 'Una Menorah, un Shulján y un altar de oro',
      bayis_shlishi: 'Una Menorah de seis brazos rectos, un Shulján y un altar de oro',
    },
    source: 'Shemot 25:23–40, 30:1–10 • Melajim I 7:48–49 • Divrei HaYamim II 4:7–8 • Menajot 98b–99a • Middot 4:1 • Menajot 28b',
  },
  'kodesh-hakodashim': {
    label: 'Kodesh HaKodashim (Arón y Keruvim)',
    values: {
      mishkan: 'Arón de 2.5 × 1.5 × 1.5 amot con Kaporet y dos Keruvim de oro, detrás de una Parojet sobre cuatro columnas',
      shiloh: 'El Arón detrás de la Parojet dentro del santuario de piedra',
      bayis_rishon: '20 × 20 × 20 amot, revestido de oro. El Arón bajo dos Keruvim de madera de olivo de 10 amot',
      bayis_sheni_ezra: 'Sin Arón. La Even HaShtiyah sobresalía tres dedos por encima del suelo',
      bayis_sheni: 'Vacío. Solo la Even HaShtiyah, de tres dedos de altura; dos Parojet cuelgan delante de ella',
      bayis_shlishi: 'El Arón sobre la Even HaShtiyah en esta reconstrucción; 20 × 20 × 20 amot',
    },
    source: 'Shemot 25:10–22 • Melajim I 6:19–28, 8:6–7 • Yoma 5:2, 21b, 52b • Yejezkel 41:4 • Shmuel I 3:3',
  },
  'side-chambers': {
    label: 'Cámaras laterales (Ta’im, Yatzi’a)',
    values: {
      mishkan: 'Ninguna. El muro es una hilera de tablones',
      shiloh: 'No se especifican cámaras laterales para Shiló',
      bayis_rishon: 'Yatzi’a de tres pisos, cada uno de 5 amot de altura, y de 5, 6 y 7 amot de ancho, apoyados en rebajes del muro',
      bayis_sheni_ezra: 'Se desconoce la cantidad inicial de cámaras',
      bayis_sheni: '38 Ta’im: 15 al norte, 15 al sur y 8 al oeste, distribuidos en tres pisos',
      bayis_shlishi: '33 Ta’im: tres pisos de 11 habitaciones cada uno, de 4, 5 y 6 amot de ancho',
    },
    source: 'Melajim I 6:5–10 • Middot 4:3–4 • Yejezkel 41:5–11 • Beit HaBejirá 1:2, 1:4',
  },
  roof: {
    label: 'Techo y cubiertas',
    values: {
      mishkan: 'Cuatro cubiertas: Yeri’ot con Keruvim, pelo de cabra Izim, pieles de carnero teñidas de rojo y Tajash',
      shiloh: 'Yeri’ot tejidas y pelo de cabra sobre muros de piedra, sin techo rígido',
      bayis_rishon: 'Vigas y tablones de cedro sobre la Casa',
      bayis_sheni_ezra: 'Detalles del techo inciertos. Tres hiladas exteriores de piedra con cedro únicamente como revestimiento y armazón interior (Rashi sobre Ezra 6:4; Beit HaBejirá 1:9)',
      bayis_sheni: 'El Koleh Orev corona el parapeto de 3 amot con una franja continua de hierro forjado de una amá de altura, afilada como una espada',
      bayis_shlishi: 'El parapeto y el Koleh Orev continuo de hierro siguen el modelo del Segundo Templo',
    },
    source: 'Shemot 26:1–14 • Melajim I 6:9 • Middot 4:6 • Beit HaBejirá 1:9, 4:3 • Zevajim 118a • Ezra 6:4 (Rashi)',
  },
  sources: {
    label: 'Fuentes primarias de la Torá',
    values: {
      mishkan: 'Shemot 25–31, 35–40; Rashi; Rambán; Shabat 98',
      shiloh: 'Shmuel I 1–4, Zevajim 112b y 118a–b, Meguilá 10a',
      bayis_rishon: 'Melajim I 6–8; Divrei HaYamim II 3–4; Yirmiyahu 52',
      bayis_sheni_ezra: 'Ezra 3 y 6, Jagai 2:3, Zevajim 61b, Menajot 28b',
      bayis_sheni: 'Mishná Middot 1–5; Mishná Yoma 3 y 5; Rambam, Hiljot Beit HaBejirá',
      bayis_shlishi: 'Yejezkel 40–48; Middot 4:6–7; Rambam, Hiljot Beit HaBejirá',
    },
    source: 'Véanse las citas de cada época',
  },
};

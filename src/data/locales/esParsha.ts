/**
 * Spanish (`es`) overlay for the 72 weekly Parashá and Yom Tov spotlights.
 * Translated directly from canonical English `PARSHA_SPOTLIGHTS` (`src/data/parshaLinks.ts`).
 * Formal *usted*, Spanish typography (`¿…?`, `¡…!`, `«…»`), reverent Divine names only.
 */
import type { LocaleParshaOverlay } from './types';

export const ES_PARSHA: Readonly<Record<string, LocaleParshaOverlay>> = {
  // =========================================================================
  // Séfer Bereshit (12)
  // =========================================================================
  bereishis: {
    parshaName: 'Parashat Bereshit',
    shortName: 'Bereshit',
    title: 'Even HaShtiyah — La piedra fundacional de la Creación',
    summary: 'La Creación se desplegó hacia afuera desde la Even HaShtiyah en el Kodesh HaKodashim, y Adam HaRishón fue formado del polvo del sitio del Altar donde ofreció el primer sacrificio del mundo.',
    actionLabel: 'Contemple la Even HaShtiyah',
  },
  noach: {
    parshaName: 'Parashat Nóaj',
    shortName: 'Nóaj',
    title: 'Nóaj reconstruye el Altar primordial en Har HaMoriyah',
    summary: 'Al salir del Arca, Nóaj reconstruyó el Altar primordial en Har HaMoriyah — el mismo lugar exacto donde Adam había ofrecido antes del Diluvio y donde Yisrael ofrece por siempre.',
    actionLabel: 'Inspeccione el Mizbeaj en el Estudio 3D',
  },
  lech_lecha: {
    parshaName: 'Parashat Lej Lejá',
    shortName: 'Lej Lejá',
    title: 'Malki-Tzédek en Shalem — Los albores del sacerdocio en Jerusalén',
    summary: 'Malki-Tzédek, rey de Shalem, sacó pan y vino como sacerdote del Di-s Altísimo en Jerusalén — prefigurando el sacerdocio del Templo, el Lejem HaPanim y las libaciones de vino en Har HaBayit.',
    actionLabel: 'Explore Har HaBayit',
  },
  vayeira: {
    parshaName: 'Parashat Vayerá',
    shortName: 'Vayerá',
    title: 'Akedat Yitzjak — Queda fijado para siempre el sitio del Mizbeaj',
    summary: 'Avraham ató a Yitzjak en la cima de Har HaMoriyah y llamó a la cumbre Hashem Yir’é, fijando el lugar inmutable del Mizbeaj HaOlá para todas las generaciones del Templo.',
    actionLabel: 'Contemple el Mizbeaj en Moriyah',
  },
  chayei_sarah: {
    parshaName: 'Parashat Jayei Sará',
    shortName: 'Jayei Sará',
    title: 'La lámpara inextinguible y el pan bendito — De la tienda de Sará al Heijal',
    summary: 'La nube sobre la tienda de Sará, la lámpara que ardía de Shabat a Shabat y la bendición en la masa prefiguraron la Lámpara Occidental de la Menorah y el milagroso Lejem HaPanim en tiempos de Shimón HaTzadik.',
    actionLabel: 'Vea los milagros de Shimón HaTzadik',
  },
  toldos: {
    parshaName: 'Parashat Toldot',
    shortName: 'Toldot',
    title: 'La plegaria vespertina de Yitzjak y el Tamid shel Bein HaArbáyim',
    summary: 'Yitzjak instituyó Tefilat Minjá al atardecer en el monte de Hashem, en correspondencia directa con la ofrenda vespertina del Tamid y el encendido de la Menorah.',
    actionLabel: 'Experimente el Tamid de la tarde',
  },
  vayeitzei: {
    parshaName: 'Parashat Vayetzé',
    shortName: 'Vayetzé',
    title: 'La escalera de Yaakov — «¡Esta no es otra que la Casa de Di-s!»',
    summary: 'Al reclinar su cabeza sobre las piedras de Har HaMoriyah que se fundieron en la Even HaShtiyah, Yaakov contempló ángeles ascendiendo sobre el sitio del Santuario y lo llamó Beit Elokim y Puerta del Cielo.',
    actionLabel: 'Sitúese ante la Even HaShtiyah',
  },
  vayishlach: {
    parshaName: 'Parashat Vayishlaj',
    shortName: 'Vayishlaj',
    title: 'El altar de Yaakov en Beit El — Cumplimiento de votos sagrados para la Casa',
    summary: 'Al regresar íntegro en cuerpo, bienes y Torá, Yaakov subió a Beit El para erigir un altar y cumplir su voto — prefigurando los votos de peregrinación de sus descendientes ofrecidos sobre el gran Altar de bronce.',
    actionLabel: 'Vea el Altar de bronce de Shlomó',
  },
  vayeishev: {
    parshaName: 'Parashat Vayéshev',
    shortName: 'Vayéshev',
    title: 'Luz preparada antes de la oscuridad — Del descenso de Yosef a la Menorah asmonea',
    summary: 'Leída en el umbral de Janucá, Vayéshev muestra a Hashem sembrando la redención antes de que comience el exilio — correspondida en el Segundo Templo cuando una sola vasija sellada de aceite puro reencendió la Menorah.',
    actionLabel: 'Vea la historia de la Menorah de Janucá',
  },
  miketz: {
    parshaName: 'Parashat Miketz',
    shortName: 'Miketz',
    title: 'Shabat Janucá — Siete luminarias ardiendo en el Heijal rededicado',
    summary: 'Leída casi cada año en Shabat Janucá, Miketz muestra a Yosef elevado del calabozo a vestiduras reales de lino mientras los Kohanim asmoneos restauran la Menorah desde lanzas de hierro hasta oro puro.',
    actionLabel: 'Vea el milagro de Janucá',
  },
  vayigash: {
    parshaName: 'Parashat Vayigash',
    shortName: 'Vayigash',
    title: 'Yosef y Binyamín lloran por el Mishkán Shiló y los dos Templos',
    summary: 'Jazal enseñan que Yosef lloró sobre el cuello de Binyamín por los dos Templos destinados a alzarse en la heredad de Binyamín, mientras Binyamín lloró sobre el cuello de Yosef por el Mishkán Shiló en la porción de Yosef.',
    actionLabel: 'Visite el Mishkán Shiló',
  },
  vayechi: {
    parshaName: 'Parashat Vayejí',
    shortName: 'Vayejí',
    title: 'La bendición de Binyamín — El Tamid matutino y vespertino en su heredad',
    summary: 'La bendición de Yaakov a Binyamín — «por la mañana devora la presa y al atardecer reparte el despojo» — es interpretada por Onkelos como los Kohanim ofreciendo el Tamid matutino y vespertino en la porción del Santuario de Binyamín.',
    actionLabel: 'Presencie el Tamid de la mañana',
  },

  // =========================================================================
  // Séfer Shemot (11)
  // =========================================================================
  shemos: {
    parshaName: 'Parashat Shemot',
    shortName: 'Shemot',
    title: '«Quítate el calzado — es tierra santa»: Ascender a Har HaBayit con reverencia',
    summary: 'Cuando Moshé se quitó el calzado ante la zarza ardiente en Jorev, quedó establecida la reverencia perdurable de Morá Mikdash: ingresar a Har HaBayit descalzo más allá del Soreg y el Jeil.',
    actionLabel: 'Acérquese al Soreg y al Jeil',
  },
  vaera: {
    parshaName: 'Parashat Va’erá',
    shortName: 'Va’erá',
    title: '«Yo seré Di-s para ustedes» — La Nube de Gloria morando entre Yisrael',
    summary: 'La promesa culminante del Éxodo — «los tomaré para Mí como pueblo y seré Di-s para ustedes» — alcanza su cumplimiento cuando la Presencia Divina reposa visiblemente sobre el Mishkán.',
    actionLabel: 'Contemple la nube sobre el Mishkán',
  },
  bo: {
    parshaName: 'Parashat Bo',
    shortName: 'Bo',
    title: 'Korbán Pésaj — Tres asambleas entonando el Halel en la Azará',
    summary: 'Parashat Bo inaugura Kidush HaJódesh y el Korbán Pésaj — cumplidos en Jerusalén cuando tres grupos sucesivos colmaban la Azará, filas de Kohanim se pasaban cuencos de oro y resonaba el Halel.',
    actionLabel: 'Recorra el viaje del peregrino en Érev Pésaj',
  },
  beshalach: {
    parshaName: 'Parashat Beshalaj',
    shortName: 'Beshalaj',
    title: 'Shirat HaYam — «El Santuario, oh, Eterno, que establecieron Sus manos»',
    summary: 'Junto al Mar, Yisrael cantó mirando directamente hacia el futuro Santuario en Har HaMoriyah, y en el desierto Aharón guardó un frasco de maná junto al Arón HaBrit para que lo contemplaran todas las generaciones.',
    actionLabel: 'Vea la dedicación del Templo de Shlomó',
  },
  yisro: {
    parshaName: 'Parashat Yitró',
    shortName: 'Yitró',
    title: 'Piedras enteras y la rampa — Un Altar no tocado por el hierro',
    summary: 'Inmediatamente después de Matán Torá, Hashem ordena erigir un Altar de piedras enteras sin tocar por el hierro — pues el Altar alarga la vida humana mientras la espada la acorta — al que se asciende por una rampa lisa desde el sur.',
    actionLabel: 'Vea el Kévesh y el Altar de piedras enteras',
  },
  mishpatim: {
    parshaName: 'Parashat Mishpatim',
    shortName: 'Mishpatim',
    title: 'Lishkat HaGazit — El Gran Sanhedrín sentado junto al Altar',
    summary: 'Al yuxtaponer la justicia civil inmediatamente después de las leyes del Altar, la Torá enseña que el Sanhedrín se sienta junto al Santuario en la Cámara de la Piedra Tallada; Mishpatim también ordena las tres festividades anuales de los Regalim.',
    actionLabel: 'Vea Lishkat HaGazit',
  },
  terumah: {
    parshaName: 'Parashat Terumá',
    shortName: 'Terumá',
    title: '«Háganme un Santuario» — El Arón, la Kapóret, el Shulján y la Menorah',
    summary: 'Parashat Terumá desvela el plano divino del Santuario: el Arón HaBrit de triple caja coronado por dos Keruvim de oro labrado (con sus varas de porte debatidas por Rashi y Rambán), el Shulján con su corona Zer Zahav (Báal HaTurim) y la Menorah de oro de una sola pieza (Rabeinu Bajía; Séfer HaJinuj #95–109).',
    actionLabel: 'Inspeccione el Arón HaBrit en el Estudio 3D',
  },
  tetzaveh: {
    parshaName: 'Parashat Tetzavé',
    shortName: 'Tetzavé',
    title: 'Aceite de oliva puro, ocho vestiduras doradas y el Altar de oro del incienso',
    summary: 'Tetzavé ordena aceite puro de oliva prensada para el Ner Tamid, viste a Aharón con las ocho Bigdei Zahav portando el Joshen de doce piedras y corona el Heijal interior con el Mizbeaj HaZahav.',
    actionLabel: 'Inspeccione el Altar de oro en 3D',
  },
  ki_sisa: {
    parshaName: 'Parashat Ki Tisá',
    shortName: 'Ki Tisá',
    title: 'Majatzit HaShékel, el Kiyor de cobre y la Ketóret de once especias',
    summary: 'Ki Tisá establece el medio siclo que financia todo sacrificio comunitario, el Kiyor de cobre donde los Kohanim santifican manos y pies antes de servir, la fórmula de la Ketóret y las segundas Lujot.',
    actionLabel: 'Inspeccione el Kiyor en el Estudio 3D',
  },
  vayakhel: {
    parshaName: 'Parashat Vayakhel',
    shortName: 'Vayakhel',
    title: 'Betzalel construye el Mishkán — Tapices, Kerashim y vasos sagrados',
    summary: 'Comenzando con Shabat — enseñando que edificar el Santuario nunca prevalece sobre Shabat —, Betzalel labra los cuarenta y ocho Kerashim (de grosor uniforme según Rashi y R. Nejemiá frente a afinados según Rambán y R. Yehudá; Rashbam sobre el Beríaj HaTijón) y tiende las cuatro cubiertas (techo plano frente a Shipei Óhel inclinado según Ibn Ezra y Jizkuni).',
    actionLabel: 'Inspeccione el Shulján en el Estudio 3D',
  },
  pekudei: {
    parshaName: 'Parashat Pekudei',
    shortName: 'Pekudei',
    title: 'Rosh Jódesh Nisán — La erección del Mishkán y la Nube de Gloria',
    summary: 'Tras una rendición pública exacta de cada talento de oro, plata y cobre, Moshé erige el Mishkán el 1 de Nisán, enciende las luminarias y Kevod Hashem colma la Tienda del Encuentro.',
    actionLabel: 'Explore el Mishkán completado',
  },

  // =========================================================================
  // Séfer Vayikrá (10)
  // =========================================================================
  vayikra: {
    parshaName: 'Parashat Vayikrá',
    shortName: 'Vayikrá',
    title: 'Torat Kohanim — Ofrendas que acercan toda alma junto al Mizbeaj',
    summary: 'Llamando con amor a Moshé desde entre los Keruvim, Hashem enseña las leyes de Olá, Minjá, Shelamim y Jatat — mediante las cuales los Kohanim e Yisrael se acercan alrededor del Altar exterior.',
    actionLabel: 'Vea el orden de las ofrendas desde la Semijá',
  },
  tzav: {
    parshaName: 'Parashat Tzav',
    shortName: 'Tzav',
    title: 'Terumat HaDéshen y la llama eterna sobre el Altar',
    summary: 'Cada alba antes del amanecer, el Kóhen que ganaba el primer sorteo se lavaba en el Kiyor y ascendía al Altar a la luz del fuego para recoger una pala encendida de cenizas junto a la llama constante.',
    actionLabel: 'Experimente Terumat HaDéshen al alba',
  },
  shemini: {
    parshaName: 'Parashat Sheminí',
    shortName: 'Sheminí',
    title: 'El octavo día de Milu’im — Desciende fuego celestial sobre el Altar',
    summary: 'En el octavo día de consagración, Moshé y Aharón bendijeron al pueblo y un fuego celestial descendió para consumir las ofrendas sobre el Altar de bronce mientras todo Yisrael cantaba y se postraba con reverencia.',
    actionLabel: 'Vea el Altar de bronce del Mishkán',
  },
  tazria: {
    parshaName: 'Parashat Tazría',
    shortName: 'Tazría',
    title: 'En el umbral de Sháar Nikanor — Nueva vida y ofrendas de purificación',
    summary: 'Al completar sus días de purificación tras el parto, la madre ascendía los quince escalones semicirculares hasta Sháar Nikanor para que su Olá y su Jatat fueran ofrecidas sobre el Altar.',
    actionLabel: 'Vea los quince escalones hacia Nikanor',
  },
  metzora: {
    parshaName: 'Parashat Metzorá',
    shortName: 'Metzorá',
    title: 'Sháar Nikanor y Lishkat HaMetzora’im — El regreso al campamento sagrado',
    summary: 'Tras sumergirse en la cámara noroccidental de Ezrat Nashim, el metzorá sanado permanecía en el umbral sin consagrar de Sháar Nikanor extendiendo sus manos hacia la Azará para los ritos de la sangre y el aceite.',
    actionLabel: 'Explore Ezrat Nashim y Nikanor',
  },
  acharei_mos: {
    parshaName: 'Parashat Ajarei Mot',
    shortName: 'Ajarei Mot',
    title: 'Séder HaAvodá — El Kóhen Gadol ingresa al Kodesh HaKodashim',
    summary: 'Revestido con cuatro vestiduras de lino blanco puro, el Kóhen Gadol atraviesa las dobles Parojot de Amá Traksín hacia el Kodesh HaKodashim para depositar la Ketóret sobre la Even HaShtiyah.',
    actionLabel: 'Experimente la Ketóret interior de Yom Kipur',
  },
  kedoshim: {
    parshaName: 'Parashat Kedoshim',
    shortName: 'Kedoshim',
    title: '«Respetarán Mi Santuario» — Reverencia eterna ante las puertas del Templo',
    summary: 'Kedoshim vincula la observancia de Shabat con Morá Mikdash — enseñando que la reverencia por las puertas y patios del Templo sigue vigente para siempre porque la Shejiná nunca se aparta de Har HaBayit.',
    actionLabel: 'Acérquese a la puerta oriental exterior',
  },
  emor: {
    parshaName: 'Parashat Emor',
    shortName: 'Emor',
    title: 'Las festividades sagradas, la Menorah nocturna y los doce panes del Lejem HaPanim',
    summary: 'Emor establece la santidad sacerdotal, el ciclo festivo — incluyendo el Ómer, Shtei HaLejem y los siete días del Lulav en el Templo — y concluye con el encendido de la Menorah y el relevo semanal del tibio Lejem HaPanim cada Shabat.',
    actionLabel: 'Inspeccione el Shulján y el Lejem HaPanim en 3D',
  },
  behar: {
    parshaName: 'Parashat Behar',
    shortName: 'Behar',
    title: 'El Shofar de Yovel — Proclamando libertad desde los patios del Templo',
    summary: 'Cada quincuagésimo año en Yom Kipur, el Gran Sanhedrín hacía sonar el Shofar de cabra montés del Yovel flanqueado por trompetas de plata en el Mikdash, liberando siervos y restituyendo las tierras ancestrales.',
    actionLabel: 'Vea la Azará y los instrumentos sacerdotales',
  },
  bechukosai: {
    parshaName: 'Parashat Bejukotai',
    shortName: 'Bejukotai',
    title: '«Estableceré Mi Santuario entre ustedes» y votos para Bédek HaBayit',
    summary: 'Hashem promete que Su Santuario morará por siempre en medio de Yisrael, y el capítulo final de Vayikrá detalla las valuaciones de Arajín destinadas a Bédek HaBayit — evocadas cuando el rey Yoash y Yehoyadá restauraron el Primer Templo.',
    actionLabel: 'Vea a Yehoyadá y al rey Yoash en la Azará',
  },

  // =========================================================================
  // Séfer Bamidbar (10)
  // =========================================================================
  bamidbar: {
    parshaName: 'Parashat Bamidbar',
    shortName: 'Bamidbar',
    title: 'Cuatro campamentos con estandartes y la guardia levítica en torno al Santuario',
    summary: 'Acampados en anillos concéntricos alrededor de la Tienda del Encuentro, Moshé, Aharón y los tres linajes levíticos establecieron la guardia de honor eterna de veinticuatro puestos nocturnos en torno al Beit HaMikdash.',
    actionLabel: 'Observe el campamento en torno al Mishkán',
  },
  naso: {
    parshaName: 'Parashat Nasó',
    shortName: 'Nasó',
    title: 'Birkat Kohanim sobre los escalones del Ulam y la Voz entre los Keruvim',
    summary: 'Parashat Nasó otorga la triple Bendición Sacerdotal — recitada a diario como una bendición continua con el Nombre Inefable desde los escalones del Ulam — seguida de la dedicación del Altar por los doce Nesi’im.',
    actionLabel: 'Presencie Birkat Kohanim y Shir shel Yom',
  },
  behaaloscha: {
    parshaName: 'Parashat Beha’alotjá',
    shortName: 'Beha’alotjá',
    title: 'El encendido de la Menorah de oro labrado y las Jatzotzrot de plata martillada',
    summary: 'Aharón enciende las siete luminarias orientadas hacia el eje central de la Menorah de oro de una sola pieza, y Moshé forja dos trompetas de plata que los Kohanim hacen sonar sobre cada Olá comunitaria y ofrenda festiva.',
    actionLabel: 'Inspeccione la Menorah en el Estudio 3D',
  },
  shelach: {
    parshaName: 'Parashat Shelaj',
    shortName: 'Shelaj',
    title: 'Libaciones de vino en el Altar, Jalá y el hilo de Tejélet',
    summary: 'Asegurando a Yisrael tras el episodio de los espías que en verdad entrarán en la Tierra, Shelaj ordena las Menajot de harina y aceite y los Nesajim de vino vertidos en los cuencos de plata del Altar mientras cantan los Leviím.',
    actionLabel: 'Experimente la libación de vino y el canto levítico',
  },
  korach: {
    parshaName: 'Parashat Kóraj',
    shortName: 'Kóraj',
    title: 'La vara florecida de Aharón junto al Arón y la guardia sacerdotal',
    summary: 'Al brotar milagrosamente flores y almendras maduras durante una sola noche, la vara de Aharón fue depositada de manera permanente junto al Arón HaBrit, sellando el pacto de los Kohanim y Leviím que resguardan el Santuario.',
    actionLabel: 'Inspeccione el Arón y la vara de Aharón en 3D',
  },
  chukas: {
    parshaName: 'Parashat Jukat',
    shortName: 'Jukat',
    title: 'Pará Adumá — Línea de visión desde el Monte de los Olivos hacia el Heijal',
    summary: 'Cruzando una calzada de arcos dobles hacia el Monte de los Olivos, el Kóhen quemaba la Vaca Roja y rociaba su sangre mirando directamente por encima de la puerta oriental más baja hacia el pórtico abierto del Heijal.',
    actionLabel: 'Observe la fachada oriental del Heijal',
  },
  balak: {
    parshaName: 'Parashat Balak',
    shortName: 'Balak',
    title: '«¡Cuán buenas son tus tiendas, oh, Yaakov, tus Santuarios, oh, Yisrael!»',
    summary: 'Al contemplar las tiendas alineadas de Yisrael irradiando en torno al Mishkán, Bilam pronunció el versículo que abre la plegaria de cada mañana — alabando al Santuario tanto en su gloria erigida como en su santidad eterna.',
    actionLabel: 'Vea el patio del Mishkán y la Tienda',
  },
  pinchas: {
    parshaName: 'Parashat Pinjás',
    shortName: 'Pinjás',
    title: 'Parashat HaKorbanot — El calendario completo del Tamid diario y los Musaf festivos',
    summary: 'Parashat Pinjás traza el latido anual completo del Beit HaMikdash: los corderos del Tamid matutino y vespertino y las ofrendas comunitarias de Musaf en Shabat, Rosh Jódesh y cada Yom Tov.',
    actionLabel: 'Siga la Ketóret y el Tamid diarios',
  },
  matos: {
    parshaName: 'Parashat Matot',
    shortName: 'Matot',
    title: 'Votos sagrados y ofrendas preparadas en los patios del Templo',
    summary: 'Iniciando con la santidad de la palabra en votos y promesas de sacrificio, Matot concluye con los utensilios de oro traídos ante Hashem en la Tienda del Encuentro como recuerdo perdurable de gratitud.',
    actionLabel: 'Vea los patios exteriores de cocción',
  },
  masei: {
    parshaName: 'Parashat Masei',
    shortName: 'Masei',
    title: 'Cuarenta y dos travesías con el Mishkán y el Kóhen Gadol ungido',
    summary: 'Siguiendo las cuarenta y dos jornadas en que Yisrael cargó el Mishkán hasta el umbral de la Tierra, Masei vincula las Ciudades de Refugio directamente con la vida y la plegaria expiatoria del Kóhen Gadol ungido.',
    actionLabel: 'Contemple al Kóhen Gadol en Bigdei Zahav',
  },

  // =========================================================================
  // Séfer Devarim (11)
  // =========================================================================
  devarim: {
    parshaName: 'Parashat Devarim',
    shortName: 'Devarim',
    title: 'Shabat Jazón — Visión del Tercer Beit HaMikdash y la promesa de Rabí Akiva',
    summary: 'Leída siempre en Shabat Jazón antes de Tishá BeAv, Parashat Devarim une el duelo con una esperanza inquebrantable — como se enseñó en Har HaBayit cuando Rabí Akiva sonrió porque las profecías de reconstrucción son seguras.',
    actionLabel: 'Vea la promesa de Rabí Akiva en Har HaBayit',
  },
  vaeschanan: {
    parshaName: 'Parashat Va’etjanán',
    shortName: 'Va’etjanán',
    title: 'Shabat Najamú — «Aquel buen monte y el Levanón»',
    summary: 'Leída en Shabat Najamú justo después de Tishá BeAv, Va’etjanán se abre con el anhelo de Moshé de contemplar «aquel buen monte, Jerusalén, y el Levanón» — el Beit HaMikdash que blanquea las faltas de Yisrael.',
    actionLabel: 'Contemple el Tercer Beit HaMikdash',
  },
  eikev: {
    parshaName: 'Parashat Ékev',
    shortName: 'Ékev',
    title: 'Las segundas Lujot dentro del Arón y la Tierra bajo la mirada de Hashem',
    summary: 'Moshé relata cómo talló las segundas Lujot de piedra y las colocó dentro del Arón de madera, donde tanto las tablas enteras como los fragmentos quebrados reposaban juntos en el Kodesh HaKodashim.',
    actionLabel: 'Abra el estudio de rayos X del Arón',
  },
  reeh: {
    parshaName: 'Parashat Re’é',
    shortName: 'Re’é',
    title: '«El lugar que Hashem elegirá» — De Shiló a la Jerusalén eterna',
    summary: 'Repitiendo a lo largo de sus leyes «el lugar que Hashem su Di-s elegirá», Re’é conduce a Yisrael desde el período de descanso en Shiló hasta la heredad irrevocable del Primer Templo en Jerusalén.',
    actionLabel: 'Explore el Primer Templo de Shlomó',
  },
  shoftim: {
    parshaName: 'Parashat Shoftim',
    shortName: 'Shoftim',
    title: 'Ascender a Lishkat HaGazit — La enseñanza de la Torá desde el Santuario',
    summary: 'Cuando un juicio complejo superaba al tribunal de una ciudad, los jueces ascendían a Har HaBayit y finalmente ante los setenta y un sabios del Gran Sanhedrín sentados en Lishkat HaGazit junto a la Azará.',
    actionLabel: 'Visite Lishkat HaGazit en la Azará',
  },
  ki_seitzei: {
    parshaName: 'Parashat Ki Tetzé',
    shortName: 'Ki Tetzé',
    title: 'Los tres campamentos ascendentes de santidad y el cumplimiento de votos',
    summary: 'El mandato de Ki Tetzé «su campamento será santo» sustenta la santidad gradual de Jerusalén, Har HaBayit y la Azará, advirtiendo al mismo tiempo no demorar las ofrendas prometidas más de tres Regalim.',
    actionLabel: 'Inspeccione el Soreg y los límites sagrados',
  },
  ki_savo: {
    parshaName: 'Parashat Ki Tavó',
    shortName: 'Ki Tavó',
    title: 'Mikrá Bikurim — Procesiones de primicias hacia el Mizbeaj',
    summary: 'Ascendiendo al son de flautas detrás de un buey de cuernos dorados, cada agricultor — incluso el rey Agripas — cargaba sobre el hombro su cesta de las Siete Especies hacia Har HaBayit, la mecía junto al Kóhen y recitaba Mikrá Bikurim.',
    actionLabel: 'Recorra la travesía de los Bikurim',
  },
  nitzavim: {
    parshaName: 'Parashat Nitzavim',
    shortName: 'Nitzavim',
    title: '«De pie todos juntos ante Hashem» — Unidad milagrosa en los patios',
    summary: 'El pacto de Nitzavim que une a todo rango de Yisrael ante Hashem cobraba vida en los patios del Templo, donde multitudes estaban estrechamente congregadas pero hallaban amplio espacio al postrarse al unísono, anunciando el retorno final.',
    actionLabel: 'Observe los patios de congregación',
  },
  vayeilech: {
    parshaName: 'Parashat Vayélej',
    shortName: 'Vayélej',
    title: 'Mitzvat Hakhel — El rey lee la Torá en Ezrat Nashim',
    summary: 'Al cierre de cada año de Shemitá en Sukot, trompetas de oro convocaban a hombres, mujeres y niños en torno a una tribuna de madera en Ezrat Nashim mientras el Séfer Torá pasaba al rey, quien leía Devarim como en el Sinaí.',
    actionLabel: 'Vea el patio de Hakhel en Ezrat Nashim',
  },
  haazinu: {
    parshaName: 'Parashat Ha’azinu',
    shortName: 'Ha’azinu',
    title: 'Shirat Ha’azinu en el Duján — El canto de Musaf de Shabat en seis ciclos',
    summary: 'Dividida según la regla mnemotécnica HaZYV LaJ en seis ciclos semanales, Shirat Ha’azinu era entonada por el coro levítico desde el Duján durante la ofrenda de Musaf de Shabat al son de las trompetas sacerdotales.',
    actionLabel: 'Sitúese ante el Duján de los Leviím',
  },
  vezos_haberachah: {
    parshaName: 'Parashat Vezot HaBerajá',
    shortName: 'Vezot HaBerajá',
    title: 'La Ketóret de Leví y el Santuario de Binyamín — «Entre sus hombros mora»',
    summary: 'Moshé sella la Torá bendiciendo a Leví con el servicio de la Ketóret y las ofrendas quemadas, y bendiciendo a Binyamín para que la Presencia Divina habite por siempre «entre sus hombros» en el Kodesh HaKodashim.',
    actionLabel: 'Inspeccione los Keruvim de Shlomó en 3D',
  },

  // =========================================================================
  // Las 7 Parashiot Dobles (Óraj Jayim 428:4)
  // =========================================================================
  vayakhel_pekudei: {
    parshaName: 'Parashat Vayakhel–Pekudei',
    shortName: 'Vayakhel–Pekudei',
    title: 'Construcción, rendición y erección del Mishkán — La Gloria llena la Tienda',
    summary: 'Betzalel y los artesanos de corazón sabio labran cada tabla, cortina y vaso de oro (Vayakhel), presentan un recuento completo de los metales sagrados y erigen el Mishkán el 1 de Nisán cuando desciende la Nube de Gloria (Pekudei).',
    actionLabel: 'Inspeccione el Arón HaBrit en el Estudio 3D',
  },
  tazria_metzora: {
    parshaName: 'Parashat Tazría–Metzorá',
    shortName: 'Tazría–Metzorá',
    title: 'Las relucientes puertas de bronce de Sháar Nikanor — Umbral de purificación',
    summary: 'Dejadas sin recubrir de oro a causa de sus milagros y para que los metzora’im sanados y las madres tras el parto pudieran situarse en su portal no consagrado frente al Altar, las puertas de bronce de Nikanor acogían de vuelta a toda alma purificada.',
    actionLabel: 'Acérquese a Sháar Nikanor',
  },
  acharei_mos_kedoshim: {
    parshaName: 'Parashat Ajarei Mot–Kedoshim',
    shortName: 'Ajarei Mot–Kedoshim',
    title: 'Del Kodesh HaKodashim en Yom Kipur a Morá Mikdash cada día',
    summary: 'Al unir las cuatro entradas del Kóhen Gadol en lino blanco al Kodesh HaKodashim en Yom Kipur (Ajarei Mot) con la reverencia perdurable de todo judío por el Santuario (Kedoshim), ambas parashiot irradian santidad desde la Even HaShtiyah.',
    actionLabel: 'Ingrese a la secuencia de Avodá de Yom Kipur',
  },
  behar_bechukosai: {
    parshaName: 'Parashat Behar–Bejukotai',
    shortName: 'Behar–Bejukotai',
    title: 'El Shofar de Yovel, «Mi Santuario entre ustedes» y Bédek HaBayit',
    summary: 'Desde el Sanhedrín haciendo sonar el Shofar de Yovel en los patios del Templo (Behar) hasta el pacto «estableceré Mi Santuario entre ustedes» y las valuaciones para Bédek HaBayit (Bejukotai), ambas lecturas anclan la redención en la Casa.',
    actionLabel: 'Vea la historia del rey Yoash y Bédek HaBayit',
  },
  chukas_balak: {
    parshaName: 'Parashat Jukat–Balak',
    shortName: 'Jukat–Balak',
    title: 'Pureza frente al Heijal y «¡Cuán buenos son tus Santuarios!»',
    summary: 'Jukat establece el rito de la Vaca Roja avistado en línea recta desde el Monte de los Olivos hacia las puertas del Heijal para purificar a Yisrael ante el Templo, mientras Balak corona el Santuario con «¡Cuán buenas son tus tiendas, oh, Yaakov, tus Mishkanot, oh, Yisrael!».',
    actionLabel: 'Vea la línea de visión oriental al Heijal',
  },
  matos_masei: {
    parshaName: 'Parashat Matot–Masei',
    shortName: 'Matot–Masei',
    title: 'Votos sagrados del Templo, cuarenta y dos travesías y el Kóhen Gadol ungido',
    summary: 'Leída durante las Tres Semanas, Matot–Masei une los votos sacrificiales y los vasos conmemorativos de oro ofrecidos en el Santuario con las cuarenta y dos travesías del Mishkán hacia Éretz Yisrael y el oficio expiatorio del Kóhen Gadol.',
    actionLabel: 'Contemple al Kóhen Gadol en el Heijal',
  },
  nitzavim_vayeilech: {
    parshaName: 'Parashat Nitzavim–Vayélej',
    shortName: 'Nitzavim–Vayélej',
    title: 'Unidad del pacto y Hakhel — El rey lee la Torá en los patios del Templo',
    summary: 'De pie y unidos ante Hashem en el umbral de Rosh HaShaná (Nitzavim), todo Yisrael — hombres, mujeres y niños — se congrega en Ezrat Nashim para Hakhel y escucha al rey leer la Torá como en el día del Sinaí (Vayélej).',
    actionLabel: 'Explore el patio de Hakhel en Ezrat Nashim',
  },

  // =========================================================================
  // Lecturas de Yom Tov y Shabat Jol HaMoed
  // =========================================================================
  pesach: {
    parshaName: 'Pésaj (primer día)',
    shortName: 'Pésaj',
    title: 'Festividad de la libertad — Multitudes peregrinas y el Halel en la Azará',
    summary: 'Tras las tres asambleas cantoras de Érev Pésaj que ofrecían el Korbán Pésaj, los patios de Jerusalén rebosaban de peregrinos que ascendían por los escalones de Juldá para el Musaf festivo y las alegres ofrendas de la festividad.',
    actionLabel: 'Recorra la travesía del peregrino en Pésaj',
  },
  pesach_chol_hamoed: {
    parshaName: 'Shabat Jol HaMoed Pésaj',
    shortName: 'Jol HaMoed Pésaj',
    title: 'Las tres peregrinaciones y el mecimiento del nuevo Ómer de cebada',
    summary: 'Leyendo los Trece Atributos de Misericordia y el mandato de presentarse tres veces al año ante Hashem, Shabat Jol HaMoed Pésaj celebra el Ómer de cebada recién mecido que permitía la cosecha primaveral en todo Yisrael.',
    actionLabel: 'Recorra la travesía del peregrino en Pésaj',
  },
  pesach_seventh_day: {
    parshaName: 'Séptimo día de Pésaj',
    shortName: '7.º día de Pésaj',
    title: 'La partición del Mar — «¡Plántalos en el monte de Su heredad!»',
    summary: 'En Shevií shel Pésaj, Yisrael lee Shirat HaYam — donde la redención de Egipto apunta directamente hacia su cumbre: «¡El Santuario, oh, Eterno, que establecieron Sus manos!».',
    actionLabel: 'Vea la dedicación del Templo de Shlomó',
  },
  pesach_eighth_day: {
    parshaName: 'Octavo día de Pésaj',
    shortName: 'Ajarón shel Pésaj',
    title: 'Ajarón shel Pésaj — Alegría peregrina y visión naciente del Tercer Templo',
    summary: 'En la Diáspora, Ajarón shel Pésaj une el mandato de peregrinación de la Torá («nadie se presentará ante Hashem con las manos vacías») con la profecía mesiánica de Yeshayahu y las aguas vivas del futuro Santuario.',
    actionLabel: 'Explore el Tercer Beit HaMikdash',
  },
  shavuos: {
    parshaName: 'Shavuot',
    shortName: 'Shavuot',
    title: 'Shtei HaLejem y las primicias — La nueva cosecha de trigo en el Santuario',
    summary: 'Shavuot llevaba de forma única pan leudado al suelo de la Azará — los dos panes de trigo de Shtei HaLejem mecidos junto a dos corderos de ofrenda de paz — abriendo la alegre temporada en que las cestas de Bikurim ascendían a Jerusalén.',
    actionLabel: 'Vea la historia de los Bikurim del rey Agripas',
  },
  rosh_hashanah: {
    parshaName: 'Rosh HaShaná',
    shortName: 'Rosh HaShaná',
    title: 'El Shofar con boquilla de oro entre trompetas de plata en el Mikdash',
    summary: 'Incluso cuando Rosh HaShaná caía en Shabat, el Shofar se hacía sonar dentro del Beit HaMikdash: un cuerno recto de cabra montés recubierto de oro en la boquilla, flanqueado por dos trompetas de plata mientras el toque del Shofar se prolongaba más.',
    actionLabel: 'Contemple la Azará y las trompetas sacerdotales',
  },
  yom_kippur: {
    parshaName: 'Yom Kipur',
    shortName: 'Yom Kipur',
    title: 'Un día, una persona, una cámara interior — Avodat Yom HaKipurim',
    summary: 'Mediante cinco inmersiones, los Goralot de oro sobre los dos machos cabríos, cuatro entradas en lino blanco puro al Kodesh HaKodashim y diez pronunciaciones del Nombre de Hashem, el Kóhen Gadol obtenía expiación cuando la cinta carmesí se volvía blanca.',
    actionLabel: 'Siga los pasos del Kóhen Gadol',
  },
  sukkos: {
    parshaName: 'Sukot (primer día)',
    shortName: 'Sukot',
    title: 'Nisuj HaMáyim, sauces en torno al Altar y siete días del Lulav',
    summary: 'En el Beit HaMikdash se regocijaban con las Cuatro Especies ante Hashem durante los siete días, altos sauces se inclinaban sobre los cuernos del Altar y agua viva del Shilóaj se vertía junto a la libación matutina de vino.',
    actionLabel: 'Vea la historia de la libación de agua',
  },
  sukkos_chol_hamoed: {
    parshaName: 'Shabat Jol HaMoed Sukot',
    shortName: 'Jol HaMoed Sukot',
    title: 'El barril de oro con agua del Shilóaj y Simjat Beit HaShoevá',
    summary: 'Para el Shabat de Sukot, el viernes se extraía agua del Shilóaj en un barril de oro no consagrado y se vertía sobre el Altar mañana tras mañana junto a los setenta toros festivos, mientras las noches hábiles resplandecían con Simjat Beit HaShoevá.',
    actionLabel: 'Recorra el viaje del agua y las antorchas de Sukot',
  },
  shemini_atzeres: {
    parshaName: 'Sheminí Atzéret',
    shortName: 'Sheminí Atzéret',
    title: '«Difícil es para Mí su partida» — El único toro del amor íntimo',
    summary: 'Tras setenta toros ofrecidos durante Sukot por las setenta naciones, Sheminí Atzéret reúne a Yisrael a solas con Hashem alrededor de un único toro y un único carnero — como un Rey que pide a Sus hijos amados quedarse un día más.',
    actionLabel: 'Contemple el Mizbeaj de Sheminí Atzéret',
  },
  shemini_atzeres_simchas_torah: {
    parshaName: 'Sheminí Atzéret y Simjat Torá',
    shortName: 'Simjat Torá',
    title: 'Concluir y reiniciar la Torá sobre la Even HaShtiyah',
    summary: 'En Éretz Yisrael, Sheminí Atzéret y Simjat Torá unen la ofrenda festiva íntima del único toro con la conclusión de Vezot HaBerajá y el reinicio de Bereshit — enlazando el Arón HaBrit y la Even HaShtiyah desde donde comenzó la Creación.',
    actionLabel: 'Inspeccione el Arón HaBrit en el Estudio 3D',
  },
};

export const LOCALE_PARSHA = ES_PARSHA;

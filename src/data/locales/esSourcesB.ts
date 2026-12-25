/**
 * Traducciones al español formal (es) para SOURCE_LIBRARY (parte B, 165 entradas).
 * Traducción directa de las fuentes canónicas en inglés (`src/data/sources.ts`),
 * con los mismos campos opcionales que cada entrada en inglés.
 * Convención reverente: se emplea siempre «Hashem», «Di-s» o «el Eterno».
 */
import type { LocaleSourceEntry } from './types';

export const ES_SOURCES_B: Readonly<Record<string, LocaleSourceEntry>> = {
  kalpi_goralos: {
    title: 'Kalpi y Goralot · las suertes de Yom Kipur',
    dimension: 'Abertura para dos manos · dos suertes iguales',
    summary: 'El Kóhen Gadol extraía dos suertes de una caja de madera, una en cada mano, y así designaba los dos machos cabríos. Las suertes eran de madera de boj hasta que ben Gamlá las mandó hacer de oro.',
    subDetails: [
      { label: 'Por qué el kalpi no era de oro' },
      { label: 'Lana carmesí' },
    ],
    reconciliation: 'Las fuentes indican el material del kalpi y el tamaño de su abertura. Su contorno torneado, la cámara interior y la forma rectangular de las suertes son elecciones del modelo.',
  },
  shohevah_lampstands: {
    title: 'Candelabros dorados de Simjat Beit HaSho’evá',
    dimension: '50 amot de altura · 24 m',
    summary: 'Candelabros dorados se alzaban en la Ezrat Nashim durante las noches de Sukot. Cada uno tenía cuatro cuencos de oro y cuatro escaleras, y cuatro jóvenes Kohanim llenaban los cuencos con 120 log de aceite.',
    reconciliation: 'Las fuentes no describen el fuste ni los brazos, y no indican de qué material estaban hechas las escaleras ni las jarras. Los cuencos y la jarra se han ampliado para que sean visibles en un candelabro de tal altura.',
  },
  sacred_measures: {
    title: 'Medidas sagradas · Isarón, Hin y Log',
    dimension: '2 medidas de secos · 7 medidas de líquidos',
    summary: 'El Isarón y el medio Isarón medían la harina. Siguiendo al Taná Kamá (Mishná Menajot 9:2) y al Rambam (Klei HaMikdash 1:16–19), siete recipientes separados sin marcas para líquidos —desde el Hin entero (conservado del Shemen HaMishjá de Moshé) hasta un cuarto de Log— medían el vino, el aceite y el agua para el servicio.',
    subDetails: [
      {
        label: 'Opinión alternativa · el Hin marcado de Rabí Elazar bar Tzadok',
        dimension: 'Marcas de ½, ⅓ y ¼ de Hin (opinión alternativa)',
      },
    ],
    reconciliation: 'El modelo sigue al Taná Kamá y al Rambam (Klei HaMikdash 1:16–19), representando siete recipientes separados sin marcas para líquidos (incluido el Hin entero conservado del Shemen HaMishjá de Moshé) junto con las dos medidas de secos. La opinión alternativa de Rabí Elazar bar Tzadok sobre las marcas dentro de un único Hin (Mishná Menajot 9:2) queda documentada en las citas sin mezclar ambas opiniones. Los volúmenes siguen un Revi’it de 86.4 cm³; los perfiles y metales de los recipientes son ilustrativos.',
  },
  musical_instruments: {
    title: 'Kinor, Nevel, shofar y trompetas',
    summary: 'Seis kinorot y dos nevalim acompañan a dos trompetas de plata. Un shofar curvo reposa en el extremo de cada plataforma.',
    subDetails: [
      { label: 'Kinor y Nevel' },
      { label: 'Dos shofarot en reposo' },
      { label: 'Dos Jatzotzrot' },
    ],
    reconciliation: 'Los diseños de diez y doce cuerdas y las bandas de oro en los shofarot curvos son ilustrativos. La música del filme es contemporánea.',
  },
  kohen_gadol: {
    title: 'Kóhen Gadol · ocho Bigdei Zahav',
    summary: 'El Sumo Sacerdote mira hacia el oeste ante el altar de oro, revestido con las ocho vestiduras del servicio ordinario.',
    subDetails: [
      { label: 'Mijnesayim · calzones de lino' },
      { label: 'Ketónet Tashbetz · túnica labrada' },
      { label: 'Avnet · cinturón bordado' },
      { label: 'Mitznefet · turbante enrollado' },
      { label: 'Meíl · manto' },
      { label: 'Efod · vestidura posterior' },
      { label: 'Joshen Mishpat · pectoral' },
      { label: 'Tzitz · lámina frontal' },
      { label: 'Avnet · treinta y dos amot de longitud' },
      { label: 'Confección del hilo · hebras de seis cabos e hilo de veintiocho cabos' },
      { label: 'Meíl · abertura del cuello tejida sin costura' },
      { label: 'Joshen · bolsillo plegado para los Urim y Tumim' },
      { label: 'Shamir · grabado de los doce nombres tribales' },
    ],
    reconciliation: 'Vayikrá 16:4 describe el servicio aparte en vestiduras de lino blanco. Aquí la túnica asoma por encima y por debajo del manto, y los calzones figuran como una capa oculta en el vestuario bajo la túnica.',
  },
  choshen_mishpat: {
    title: 'Joshen Mishpat · doce piedras',
    dimension: 'Un palmo en cuadro · ½ × ½ amá · 0.24 × 0.24 m nominal',
    summary: 'El pectoral plegado contiene cuatro filas de tres engastes de oro. Lea cada fila en el orden de los nombres de las piedras en Shemot.',
    subDetails: [
      { label: 'Fila 1, piedra 1 · Odem (¿rubí?) · Reuvén' },
      { label: 'Fila 1, piedra 2 · Pitdá (¿topacio?) · Shimón' },
      { label: 'Fila 1, piedra 3 · Baréket (¿esmeralda?) · Leví' },
      { label: 'Fila 2, piedra 1 · Nófej (¿carbunclo?) · Yehudá' },
      { label: 'Fila 2, piedra 2 · Sapir (¿zafiro?) · Isajar' },
      { label: 'Fila 2, piedra 3 · Yahalom (¿diamante?) · Zevulún' },
      { label: 'Fila 3, piedra 1 · Léshem (¿jacinto?) · Dan' },
      { label: 'Fila 3, piedra 2 · Shevó (¿ágata?) · Naftalí' },
      { label: 'Fila 3, piedra 3 · Ajlamá (¿amatista?) · Gad' },
      { label: 'Fila 4, piedra 1 · Tarshish (¿berilo?) · Asher' },
      { label: 'Fila 4, piedra 2 · Shóham (¿ónix?) · Yosef' },
      { label: 'Fila 4, piedra 3 · Yashfé (¿jaspe?) · Binyamín' },
    ],
    reconciliation: 'Los nombres hebreos y su orden siguen los versículos. Las identificaciones minerales son glosas tentativas. Los tallados, colores y reflejos son ilustrativos. Los nombres tribales explican la tradición sin pretender que sean grabados legibles en la malla 3D.',
  },
  ephod: {
    title: 'Efod y piedras de los hombros',
    summary: 'Una pieza posterior tejida y dos hombreras sostienen sendos engastes de shóham. Cadenas de oro y cordones azules conectan el pectoral.',
    reconciliation: 'La apariencia oscura semejante al ónix y el tejido visible son ilustrativos. Las piedras de los hombros siguen un esquema de inscripción distinto al de las doce piedras del pectoral.',
  },
  tzitz: {
    title: 'Tzitz · lámina frontal de oro',
    dimension: '2 etzbaot · 1/12 de amá · 0.04 m de ancho nominal',
    summary: 'Cordones azules sujetan una lámina curva de oro grabada con קדש לה׳ (escrita sin vav, Shemot 28:36; Rambam, Hiljot Klei HaMikdash 9:1) empleando una forma abreviada del Nombre Divino. El Rambam dictamina dos líneas («LaHashem» sobre «Kodesh», predeterminado en el selector del Tzitz), mientras que Rabí Eliézer ben Rabí Yosi atestiguó haberla visto en una sola línea en Roma (Shabat 63b).',
    reconciliation: 'La grafía abreviada, la tipografía, el borde y el mapa de relieve son elecciones modernas de presentación.',
  },
  meil: {
    title: 'Meíl · manto, campanillas y granadas',
    summary: 'Un manto tejido de color azul profundo lleva 72 campanillas de oro (36 delante y 36 detrás) alternadas con granadas tejidas en azul, púrpura y escarlata, conforme al dictamen predeterminado del Rambam de 72 campanillas. La opinión alternativa registra 36 campanillas, y el Ra’avad sostiene que el manto estaba tejido en una sola pieza sin aberturas y que las campanillas iban colocadas dentro de las granadas.',
    reconciliation: 'La Shittá predeterminada del Rambam modela 72 campanillas de oro (36 delante + 36 detrás) alternadas con granadas, mientras que la opción alternativa muestra 36 campanillas. La opinión del Ra’avad sobre el manto entero sin aberturas y las campanillas encerradas se recoge aquí para el estudio.',
  },
  kohen_hedyot: {
    title: 'Kóhen Hediot · cuatro vestiduras',
    summary: 'Los sacerdotes ordinarios sirven descalzos en vestiduras de lino con un cinturón bordado de colores. La escena incluye 25 Kohanim ordinarios.',
    subDetails: [
      { label: 'Mijnesayim · calzones de lino' },
      { label: 'Ketónet Tashbetz · túnica labrada' },
      { label: 'Migbáat · gorro de lino enrollado' },
      { label: 'Avnet · cinturón bordado' },
    ],
    reconciliation: 'Las estaturas, rostros individuales, estilos de barba y peot, pliegues, nudos y posturas de las manos son artísticos. Los calzones ocultos se incluyen en la lista de vestiduras.',
  },
  leviim_choir: {
    title: 'Leviím · cantores y músicos',
    summary: 'Ocho levitas tocan instrumentos de cuerda sobre las dos plataformas. Otros dos levitas permanecen de guardia en el patio exterior.',
    reconciliation: 'Los ocho músicos ilustran el acompañamiento. El coro completo queda fuera de esta escena. Las túnicas, mantos, ribetes y fajas son elecciones de vestuario.',
  },
  avodah_ketores: {
    title: 'Ketóret · servicio del incienso',
    summary: 'El Kóhen Gadol sostiene una paleta sobre el altar de oro. Finas volutas de humo que se elevan de las brasas señalan el servicio del incienso.',
    reconciliation: 'El gesto combinado con la paleta condensa acciones sucesivas. Los asistentes cercanos de las lámparas y del pan representan otros momentos.',
  },
  avodah_menorah: {
    title: 'Hatavat HaNeirot · arreglo de las lámparas',
    summary: 'Un sacerdote se acerca a una lámpara con tenazas para mechas mientras sostiene una pequeña jarra de aceite en la otra mano.',
    reconciliation: 'Las llamas simultáneas y el movimiento continuo ilustran la labor. La figura se halla a nivel del suelo junto a la piedra escalonada.',
  },
  avodah_shulchan: {
    title: 'Shabat · renovación del pan',
    summary: 'Un sacerdote sostiene una copa de incienso junto a la mesa septentrional, recordando el cambio semanal del pan.',
    reconciliation: 'Un único asistente representa a un equipo más numeroso. La copa en sus manos es un elemento didáctico junto a la disposición montada.',
  },
  avodah_mizbeach: {
    title: 'Tres fuegos y el Tamid diario',
    summary: 'Tres sacerdotes atienden la leña y las brasas con maderos y un rastrillo. El fuego mayor arde al este, con brasas del incienso al suroeste y un fuego de reserva al noroeste.',
    reconciliation: 'El tamaño de los fuegos, la posición noroeste, las chispas móviles, los colores y las tres posturas de trabajo simultáneas pertenecen al filme. Para el Tamid, un único Kóhen lleva la sangre hasta el altar; la fila de Kohanim que se pasaban los cuencos de mano en mano existía únicamente para el Korbán Pésaj.',
  },
  avodah_ramp: {
    title: 'Subida por la rampa',
    summary: 'Cuatro sacerdotes ascienden mirando hacia arriba por la pendiente sur. Dos llevan cuencos de oro y dos tienen las manos libres.',
    reconciliation: 'Las cuatro posiciones, los objetos alternados y los ciclos de marcha muestran el desplazamiento por la rampa sin precisar una procesión.',
  },
  avodah_mizrak: {
    title: 'Transporte del Mizrak',
    summary: 'Parejas de Kohanim transportan cuencos junto a las mesas del norte, dentro de la puerta norte, en el patio y junto a las mesas de la rampa. Cada Kóhen porta su propio Mizrak. Las shurot que se pasaban los cuencos de mano en mano existían únicamente para el Korbán Pésaj.',
    reconciliation: 'Las ocho posturas con ambas manos ilustran el traslado de recipientes por un Kóhen cada vez. Para el Tamid y las ofrendas ordinarias de un individuo, un solo Kóhen recibe la sangre en un Mizrak y la lleva directamente hasta el Mizbéaj; pasarla por una shurá (el cuenco lleno hacia adelante y el vacío de vuelta, plata y oro en filas separadas) era exclusivo del Korbán Pésaj. Tamid 3:4 se refiere únicamente a sacar los 93 utensilios de Lishkat HaKeilim. Estas estaciones no recrean la secuencia completa de Pésaj.',
  },
  avodah_kiyor: {
    title: 'Kidush Yadayim VeRaglayim',
    summary: 'Dos Kohanim se inclinan junto al lavacro. Cada uno coloca su mano derecha sobre su pie derecho y su mano izquierda sobre su pie izquierdo para lavarlos simultáneamente.',
  },
  avodah_birchas_kohanim: {
    title: 'Birkat Kohanim · bendición sacerdotal',
    summary: 'Dos sacerdotes miran hacia el este desde los peldaños del Ulam con las manos alzadas por encima de la cabeza.',
    reconciliation: 'La pareja representa a los sacerdotes congregados. La separación de los dedos y los pequeños movimientos son decisiones de animación.',
  },
  avodah_chatzotzros: {
    title: 'Jatzotzrot · señales de trompeta sacerdotales',
    summary: 'Dos Kohanim sostienen trompetas de plata delante de los levitas, recordando las señales sonoras durante la libación.',
    reconciliation: 'Las posiciones junto al Duján y las posturas orientadas hacia el oeste escenifican la relación con los músicos.',
  },
  avodah_guards: {
    title: 'Shomrei HaMikdash · guardia y puertas',
    summary: 'Dos Kohanim permanecen dentro de la entrada oriental y dos Leviím en el patio exterior septentrional. Sus posturas vigilantes recuerdan el honor debido a la Casa.',
    reconciliation: 'Cuatro figuras diurnas ilustran las funciones. No reproducen la totalidad de los veinticuatro puestos de guardia nocturnos.',
  },
  mishkan_courtyard_pillars: {
    title: 'Jatzer HaMishkán · pilares y cortinajes',
    dimension: '100 × 50 amot · 60 pilares · Masaj de 20 amot',
    summary: 'Kela’im de lino fino cuelgan de pilares asentados sobre basas de bronce, con ganchos y bandas de plata. Al este, dos alas de quince amot enmarcan el Masaj bordado de veinte amot. La Baraita deMeléjet HaMishkán sitúa el Masaj diez amot al este de la línea del patio (derivado de Bamidbar 4:26), de modo que quienes entraban rodeaban cualquiera de sus extremos; Rashi y el Malbim también analizan su colocación alineada entre los cortinajes de lino, bajado o enrollado en lo alto.',
  },
  mishkan_kerashim_coverings: {
    title: 'Ohel Moed · Kerashim y cubiertas',
    dimension: '30 × 10 × 10 amot · 48 tablones · 96 basas de plata',
    summary: 'El oro recubre tanto los tablones de acacia como sus Berijim. Encima reposan las Yeri’ot HaMishkán tejidas como keruvim Ma’asé Joshev en cuatro hilos mates sin hilo de oro (Shemot 26:1; Yomá 71b–72b), bajo las Yeri’ot Izim de pelo de cabra, las pieles de carnero teñidas de rojo y la cubierta exterior de Tajash. Rashi (con Gur Arié, Mizraji y Siftei Jajamim) enseña dos figuras distintas en caras opuestas (león y águila), mientras que el Rambam (Klei HaMikdash 8:15, Késef Mishné, Mishné LaMélej y Malbim) enseña la misma figura tejida en ambas caras («león de un lado y león del otro»), mostrado en vivo en las dos caras de la Parojet 3D (mientras el dosel de las Yeri’ot se muestra como una sola tela de doble cara).',
  },
  mishkan_bronze_altar: {
    title: 'Mizbéaj HaNejoshet · el altar portátil',
    dimension: '5 × 5 × 3 amot · cuatro cuernos',
    summary: 'Cuatro cuernos se elevan desde el armazón de acacia revestido de bronce. El armazón es hueco y, donde se establecía el campamento, se rellenaba con tierra compactada. El Majbar de cobre forma un enrejado bajo el reborde. Anillas de cobre reciben las varas de transporte revestidas de cobre.',
    reconciliation: 'El modelo rellena el armazón hueco con tierra compactada y no lo cierra con una placa maciza de bronce. El altar de Shiló difiere: se rellena con piedras. La rampa de tierra muestra cómo un sacerdote podía ascender sin peldaños. La fuente especifica la dirección del ascenso pero no detalla la superficie.',
  },
  givon_bamah_gedolah: {
    title: 'Bamá Guedolá · Guivón',
    dimension: '13 años en Nov y 44 en Guivón',
    summary: 'Tablas doradas en basas de plata sostienen las cubiertas de la tienda de 30 × 10 codos y la Parojet de Shemot 26, tejidas como keruvim Ma’asé Joshev en cuatro hilos mates sin hilo de oro (Yomá 71b–72b). Véase la guía Ma’asé Joshev y el panel de Shitot que compara a Rashi (con Gur Arié, Mizraji y Siftei Jajamim: león y águila en caras opuestas) frente al Rambam (Klei HaMikdash 8:15, Késef Mishné, Mishné LaMélej y Malbim: la misma figura tejida en ambas caras, demostrada en vivo en las dos caras de la Parojet 3D mientras el dosel de las Yeri’ot es una sola tela de doble cara). El altar de bronce de Betzalel, hueco y relleno de tierra, mide 5 × 5 × 3 codos. Shlomó ofreció mil holocaustos en Guivón y en un sueño pidió un corazón que supiera escuchar.',
  },
  givon_empty_devir: {
    title: 'Guivón · ¿Por qué está vacía la cámara?',
    summary: 'David llevó el Arca a Jerusalén, a su tienda en la Ciudad de David. En Nov y Guivón se permitían altares privados para ciertas ofrendas.',
  },
  givon_tzadok_and_musicians: {
    title: 'Guivón · Tzadok y los músicos',
    summary: 'Tzadok y los cohanim ofrecen el Tamid. Hemán y Yedutún dirigen el canto. Los cohanim tocan las trompetas de plata.',
  },
  givon_and_nov_mishkan_stations: {
    title: 'La gran piscina · Contexto arqueológico',
    summary: 'Una escalera en espiral desciende por la roca caliza en el-Yib. Se desconoce la ubicación de la tienda.',
  },
  shiloh_stone_walls_curtains: {
    title: 'Mishkán de Shiló · muros de piedra y Yeriot',
    dimension: '30 × 10 amot en el modelo',
    summary: 'En Shiló, muros de piedra sustituyeron a los Kerashim portátiles. Las cortinas tejidas del Mishkán y la cubierta de pelo de cabra se tendían en lo alto sin techo rígido.',
    reconciliation: 'El acabado labrado y las proporciones de los muros siguen la reconstrucción artística del plano del Mishkán.',
  },
  shiloh_doorpost_eli: {
    title: 'Mezuzat Heijal · Elí en la jamba de Shiló',
    dimension: '369 años en Shiló',
    summary: 'Elí permanecía sentado junto a la jamba exterior (fuera del Santuario interior, conciliando Yomá 25a y Kidushín 78b) mientras Janá oraba, y más tarde aguardó junto a la puerta noticias del Arón. El relato del llamado de Shmuel sitúa el Arón en el Santuario y posteriormente describe a Shmuel abriendo sus puertas.',
    reconciliation: 'El acceso está atestiguado. Las jambas de piedra y el dintel de madera ilustran una construcción posible.',
  },
  shiloh_kodashim_kalim: {
    title: 'Patio de Shiló · Kodashim Kalim al alcance de la vista',
    dimension: 'Patio mostrado en 100 × 50 amot',
    summary: 'Los Kodshei Kodashim se comían dentro del patio. Los Kodashim Kalim y el Ma’aser Shení podían comerse más allá de él, en cualquier lugar desde donde fuera visible Shiló.',
    reconciliation: 'El cercado de piedra y sus dimensiones ilustran el patio. La vista desde esta cámara no establece un límite halájico.',
  },
  rishon_sanctuary_yatzia: {
    title: 'Casa de Shlomó · Ulam y Yatzi’a',
    dimension: '60 × 20 × 30 amot · Ulam de 10 de fondo × 20 de ancho',
    summary: 'Las cámaras laterales se ensanchan de cinco a seis y a siete amot a medida que el muro se retrae. Los salientes sostienen las vigas de cedro de tres pisos sin empotrarse en el muro de la Casa. Melajim I 6:2 indica una altura de techo de 30 amot, mientras que Divrei HaYamim II 3:4 asigna al Ulam una altura de 120 amot; ambas opciones pueden seleccionarse en el panel de Shittá.',
  },
  rishon_ten_menoros_shulchanos: {
    title: 'Diez Menorot de oro y diez Shuljanot',
    dimension: '10 Menorot · 10 mesas · grupos de cinco',
    summary: 'Shlomó añadió diez candelabros de oro y diez mesas de oro en el Heijal. Divrei HaYamim describe cinco a la derecha y cinco a la izquierda de cada clase.',
    reconciliation: 'El modelo ilustra los dos grupos de cinco. Los Sabios también discrepan acerca de qué lámparas se encendían y qué mesas sostenían el pan.',
  },
  rishon_yam_shel_shlomo: {
    title: 'Yam Shel Shlomó · el Mar de bronce fundido',
    dimension: '10 amot de diámetro · 5 de altura · 12 bueyes de bronce',
    summary: 'La pila de bronce es cuadrada en sus tres amot inferiores y circular en sus dos superiores (Bavli Eruvín 14b), ensanchándose como un lirio en su borde. Debajo, cuatro grupos de tres bueyes miran hacia los cuatro puntos cardinales con sus cuartos traseros vueltos hacia el interior.',
  },
  rishon_ten_mechonot: {
    title: 'Diez Mejonot con ruedas',
    dimension: '4 × 4 × 3 amot cada una · cuatro ruedas por base',
    summary: 'Cada base de bronce sostiene un lavacro sobre cuatro ruedas fundidas. Leones, bueyes y Keruvim adornan los paneles entre los montantes. Cinco bases flanquean la Casa al norte y cinco al sur.',
  },
  rishon_bronze_altar: {
    title: 'El gran altar de piedra entera de Shlomó («altar de bronce»)',
    dimension: 'Base de 28 × 28 · hogar de 20 × 20 · 10 de altura',
    summary: 'Divrei HaYamim II 4:1 registra un altar de veinte por veinte amot y diez amot de altura delante de la Casa. Siguiendo a Rabí Yosé (Middot 3:1; Zevajim 59a, 61b), a Rashi y al Rambam, el altar de Shlomó fue construido con piedras enteras sin tallar sobre una base escalonada de veintiocho por veintiocho amot (Yesod), retrayéndose por el Sóvev (26 × 26) y los Keranot (24 × 24) hasta el Mekom HaMa’arajá (hogar de la pira) de veinte por veinte amot.',
    reconciliation: 'Según la conciliación de Rabí Yosé (Middot 3:1; Zevajim 59a, 61b; Rashi sobre Divrei HaYamim II 4:1; Rambam, Beit HaBejirá 1:13–14), el altar de Shlomó de piedras enteras sin tallar se alzaba diez amot desde un Yesod de veintiocho por veintiocho amot, retrayéndose mediante el Sóvev (26 × 26) y los Keranot (24 × 24) hasta el Mekom HaMa’arajá de veinte por veinte amot indicado en Divrei HaYamim II 4:1. La ampliación posterior de cuatro amot en escuadra (gamma) del Segundo Templo hasta treinta y dos por treinta y dos se mantiene diferenciada y no se fusiona con el altar del Primer Templo.',
  },
  ezra_sixty_sanctuary: {
    title: 'Zerubavel y Ezra · el Santuario previo a Herodes',
    dimension: '60 × 60 amot · altura y anchura',
    summary: 'El decreto de Kóresh conservado en Ezra especifica sesenta amot de altura y sesenta de anchura. Jagai pregunta a los testigos sobrevivientes cómo luce la Casa comparada con la gloria que recuerdan. El Ulam de 14 amot y la puerta del Agua abierta de 10×10½ amot son reconstrucciones.',
    reconciliation: 'El modelo emplea el decreto para el alzado. Ambas medidas no determinan una planta cuadrada ni el trazado exacto de los patios anteriores.',
  },
  ezra_stone_timber_courses: {
    title: 'Tres hileras de grandes piedras y una de madera nueva',
    dimension: '3 hileras de piedra · 1 hilera interior de madera',
    summary: 'Ezra 6:4 recoge el decreto de Kóresh de tres hileras de grandes piedras y una hilera de madera nueva, traída desde el Líbano vía Yafo (Ezra 3:7). Siguiendo a Rashi sobre Ezra 6:4 y respetando el dictamen del Rambam (Beit HaBejirá 1:9) que prohíbe madera sobresaliente en la Azará, los muros exteriores presentan hileras continuas de piedra labrada mientras que la madera de cedro sirve estrictamente como revestimiento y entramado interior.',
    reconciliation: 'Siguiendo a Rashi sobre Ezra 6:4 y al Rambam (Beit HaBejirá 1:9), la mampostería exterior de la Azará presenta hileras continuas de piedra mientras que la madera de cedro queda restringida al revestimiento y entramado interior.',
  },
  ezra_altar_expansion: {
    title: 'Los Olei Bavel reconstruyen y amplían el Mizbéaj',
    dimension: 'De 28 × 28 a 32 × 32 amot',
    summary: 'Los exiliados que retornaron restablecieron las ofrendas en el altar antes de echar los cimientos de la Casa. Rabí Yosé describe una ampliación de cuatro amot a lo largo del sur y del oeste. Una rampa asciende por el lado sur del altar de piedra encalada.',
    reconciliation: 'En el relato de Rabí Yosé, el cuadrado anterior de veinte amot corresponde al área del fuego. La base ampliada mide treinta y dos amot por lado.',
  },
  ezra_hasmonean_menorah: {
    title: 'La Menorah jashmonaíta · del hierro al oro',
    dimension: 'Siete lámparas · tres materiales sucesivos',
    summary: 'Los Sabios describen espetones de hierro revestidos de estaño. Cuando los jashmonaítas dispusieron de medios, fabricaron una Menorah de plata y después una de oro puro.',
    reconciliation: 'Esta restauración corresponde a los jashmonaítas, generaciones después de Zerubavel. El estaño era un recubrimiento sobre el hierro.',
  },
  herod_vs_ezra_renovation: {
    title: 'Binyán Olei Bavel y la reconstrucción de Herodes',
    dimension: 'Altura y anchura · de 60 × 60 a 100 × 100 amot',
    summary: 'Los constructores de Herodes reemplazaron la antigua fachada de piedra y madera. Hileras salientes y entrantes de Shish, Kajal y Marmora recordaban las olas del mar. El Pórtico Real bordeaba el límite meridional del recinto ampliado.',
    reconciliation: 'La reconstrucción presupone que la Avodá continuó durante las obras. El permiso halájico por sí solo no basta para establecer un registro diario ininterrumpido.',
  },
  sheni_soreg_chel: {
    title: 'Soreg y Jeil',
    dimension: '10 tefajim de altura · Jeil de 10 amot de ancho · 12 peldaños',
    summary: 'Dentro del Soreg, doce peldaños ascienden a través del Jeil. Cada peldaño sube media amá y avanza media amá. La celosía calada de piedra es una reconstrucción. En la época de Ezra el Soreg estaba intacto; los reyes griegos abrieron luego trece brechas en él, y el Segundo Templo de Herodes las muestra reparadas. Josefo indica tres codos (Guerra 5.5.2). El modelo sigue los diez tefajim de Middot 2:3.',
    reconciliation: 'En Bayit Shení los doce peldaños del Jeil suben media amá cada uno hasta la terraza de la Ezrat Nashim, seis amot por encima del pavimento (Middot 2:3). La vista herodiana señala las trece brechas reparadas correspondientes a las postraciones. El Soreg aún estaba intacto en tiempos de Ezra. En Bayit Shlishí las puertas del Patio Interior tienen sus propios ocho peldaños (Yejezkel 40:31, 34, 37), por lo que la vista opcional de Soreg y Jeil muestra un paseo de mármol llano de diez amot de ancho dentro del Soreg, con un bordillo de un cuarto de amá.',
  },
  shlishi_ezras_nashim: {
    title: 'Tercer Templo · Ezrat Nashim',
    dimension: '100 amot entre patios · modelo de 86 × 135 · cámaras de 22 × 22',
    summary: 'Yejezkel 40–42 mide el patio exterior de puerta a puerta y no da medidas aparte para la Ezrat Nashim. La opción del Rambam y el Rebe de Lubavitch sigue la Mishná y al Rambam en los detalles que la visión deja abiertos. Al este de la Azará hay cuatro cámaras sin techo en las esquinas, para los nezirim, la leña, los metzoraím y los aceites. Desde la galería elevada (guezuztrá), las mujeres veían la celebración de Simjat Beit HaShoevá.',
    reconciliation: 'En el Segundo Templo, según Middot, el patio medía 135 × 135 amot. Aquí solo hay 100 amot entre las puertas orientales. Para dejar libre la puerta interior, el modelo reduce el largo a 86 amot de este a oeste, conserva 135 de norte a sur y reduce cada cámara de 40 × 40 a 22 × 22. Es una adaptación ilustrativa. La otra opción deja el patio abierto.',
  },
  sheni_ezras_nashim: {
    title: 'Ezrat Nashim · cuatro cámaras abiertas',
    dimension: '135 × 135 amot · cuatro cámaras de 40 × 40',
    summary: 'Las cuatro cámaras angulares sin techo, de cuarenta por cuarenta cada una, son HaNezirím al sureste, HaEtzim al noreste, HaMetzoraím al noroeste y Beit Shemanim al suroeste. Las mujeres contemplaban las festividades desde una galería elevada llamada Guizuztrá.',
    reconciliation: 'En la opción de Bayit Shlishí (Ezrat Nashim según Middot 2:5), el patio se reduce a escala para encajar dentro del patio exterior de Yejezkel sin superponerse a la puerta oriental interior, de modo que el plano de la Mishná se adapta al espacio. El modelo lo indica abiertamente.',
  },
  sheni_nikanor_fifteen_steps: {
    title: 'Quince peldaños hasta Sháar Nikanor',
    dimension: '15 peldaños curvos · puerta de 10 de ancho × 20 de alto',
    summary: 'Quince peldaños con forma de media era semicircular ascienden hasta la puerta de bronce. Los Leviím tocaban aquí durante Simjat Beit HaSho’evá, evocando los quince salmos de Shir HaMa’alot.',
  },
  sheni_azarah_six_chambers: {
    title: 'Seis cámaras de la Azará · Lishkat HaGazit (Cámara de Piedra Tallada)',
    dimension: 'Tres al norte · tres al sur',
    summary: 'HaMélaj, HaParvá y HaMedijín servían en el norte para la sal, el salado de pieles y el lavado de entrañas. HaEtz, HaGolá y HaGazit estaban situadas en el sur. El Gran Sanhedrín sesionaba en Lishkat HaGazit.',
    reconciliation: 'El modelo sitúa la cámara del Sanhedrín atravesando el límite de la Azará, mitad en kódesh y mitad en jol, para mostrar sus dos sectores.',
  },
  sheni_lion_sanctuary: {
    title: 'El Santuario de mármol de Herodes · el león de Middot',
    dimension: '100 amot de alto · frente de 100 de ancho · parte trasera de 70 de ancho',
    summary: 'El Ulam sobresale quince amot al norte y al sur del edificio del Templo. Vista desde arriba, la silueta de frente ancho y parte posterior estrecha recuerda a un león. En Beit HaJalifot, cada turno sacerdotal tenía un nicho en la pared para sus cuchillos de shejitá (jalafim). El modelo muestra 12 nichos por lado, con los cuchillos apilados horizontalmente en bandejas de cedro. Los 24 están abiertos en el Templo de Ezra y en el Tercer Templo. Solo en el Templo de Herodes está tapiado el nicho de Bilgá (15). La opción de Meléjet Shelomó añade bajo los nichos del sur un cofre cerrado que sirve de guenizá para los cuchillos mellados.',
    subDetails: [
      { label: 'La altura de 100 amot y el hueco Beit Dilfá' },
      { label: 'Beit Horadat HaMayim' },
    ],
    reconciliation: 'La anchura trasera de 70 amot pertenece al plano escalonado, en el que el Ulam sobresale a ambos lados. El plano del Rambam se estrecha de manera gradual.',
  },
  sheni_empty_devir: {
    title: 'El Devir vacío · Even HaShtiyah',
    dimension: '20 × 20 amot · piedra elevada 3 etzbaot',
    summary: 'Más allá de la doble Parojet el Arón estaba ausente. En Yom Kipur, el Kóhen Gadol depositaba la paleta de oro con brasas directamente sobre la Even HaShtiyah, que sobresalía tres dedos del suelo.',
  },
  parah_adumah_causeway: {
    title: 'Kévesh HaPará · calzada hacia Har HaMishjá',
    summary: 'Una calzada elevada conducía desde Har HaBayit cruzando el valle hasta Har HaMishjá. Se alzaba sobre arcos superpuestos a otros arcos, cada arco apoyado sobre un pilar macizo, para que la impureza de una tumba oculta debajo no pudiera ascender a través de ella.',
    reconciliation: 'El modelo dibuja la calzada durante las escenas de Pará Adumá. La Mishná describe su forma pero no ofrece medidas, por lo que su anchura, altura y número de arcos son reconstruidos.',
  },
  hakhel_bimah: {
    title: 'Bimat Hakhel · la plataforma de madera del rey',
    summary: 'Después del primer día de Sukot del año siguiente a Shemitá, se erigía una plataforma de madera en la Ezrat Nashim (el patio exterior de las mujeres) para el rey. Hombres, mujeres y niños se congregaban a su alrededor para oírlo leer el libro de Devarim.',
    reconciliation: 'Las fuentes no indican el tamaño de la plataforma. El modelo la representa de 10 amot de ancho y 3½ amot de alto durante las escenas de Hakhel.',
  },
  mishkan_nesiim_wagons: {
    title: 'Las seis carretas cubiertas de los Nesi’im',
    dimension: '6 carretas · 12 bueyes',
    summary: 'Cuando fue erigido el Mishkán, los doce Nesi’im trajeron seis carretas cubiertas y doce bueyes. Moshé entregó dos carretas a la familia de Guershón y cuatro a la familia de Merarí. La familia de Kehat no recibió ninguna, pues transportaba los utensilios más sagrados sobre sus hombros.',
    reconciliation: 'Las carretas aparecen únicamente en el relato de los Nesi’im. Sus toldos, ruedas y yugos han sido reconstruidos.',
  },
  goren_aravnah: {
    title: 'Goren Aravná · el emplazamiento del Mizbéaj',
    dimension: '50 shekalim de plata · 600 shekalim de oro',
    summary: 'El rey David compró la era de Aravná el yevusí, edificó allí un altar y fue respondido con fuego del Cielo. Shlomó construyó el Beit HaMikdash en ese lugar, y el emplazamiento de su altar no puede cambiarse jamás.',
    reconciliation: 'La Escritura lo llama Aravná en Shmuel y Ornán en Divrei HaYamim. La vista muestra el altar de Shlomó, emplazado en el lugar de la era.',
  },
  korbanos_seder: {
    title: 'Seder HaKorbanot · el orden de las ofrendas',
    summary: 'La Torá establece las ofrendas en los primeros capítulos de Vayikrá: Olá, Minjá, Shelamim, Jatat y Asham. La Mishná en Zevajim indica el lugar de cada una: los Kodshei Kodashim se degüellan al norte del altar y los comen los Kohanim varones dentro de la Azará, mientras que los Kodashim Kalim se degüellan en cualquier punto de la Azará y se comen en toda Jerusalén. También indica cómo se aplica la sangre de cada una sobre el altar.',
    reconciliation: 'Las ocho escenas muestran un ejemplo de cada tipo de rito. Los animales, los Kohanim y el orden de las vistas de cámara son elecciones de este modelo.',
  },
  korban_chatas_karnos: {
    title: 'La Jatat sobre los cuatro cuernos',
    summary: 'La sangre de una Jatat exterior se aplica con el dedo sobre los cuatro cuernos del altar, por encima de la línea roja. El Kóhen sube por el Kévesh, gira hacia el Sóvev y la aplica en los cuernos sureste, noreste, noroeste y suroeste, girando siempre hacia su derecha. El resto se vierte sobre el Yesod meridional. En cambio, las ofrendas interiores se rocían hacia la Parojet y sobre el altar de oro.',
  },
  korban_shelamim_todah: {
    title: 'Shelamim y Todá',
    summary: 'Shelamim y Todá son Kodashim Kalim. Se degüellan en cualquier lugar de la Azará y su sangre se aplica como dos aspersiones que equivalen a cuatro. Las grasas, el pecho y el muslo derecho son mecidos por el dueño con las manos del Kóhen debajo de las suyas. Las grasas se queman, el pecho y el muslo corresponden a los Kohanim y el dueño come el resto en Jerusalén. La Todá va acompañada de cuarenta panes, diez de cada una de cuatro clases, y el Kóhen toma uno de cada clase.',
  },
  korban_menachos_haof: {
    title: 'Menajot y ofrendas de aves',
    summary: 'Una Minjá de flor de harina, aceite e incienso se acerca a la esquina suroeste del altar. El Kóhen toma un puñado con sus tres dedos medios y lo quema junto con todo el incienso, y los Kohanim comen el resto. Las ofrendas de aves se sacrifican con la uña del pulgar (meliká). La Olat HaOf se realiza por encima de la línea roja en la esquina sureste y la Jatat HaOf por debajo en la esquina suroeste.',
  },
  arba_tzomos_zechariah: {
    title: 'Los cuatro ayunos convertidos en gozo (Arbá Tzomot)',
    summary: 'Zejariá nombra cuatro ayunos por mes y promete gozo y alegría a la casa de Yehudá. Su profecía concluye con el mandato de amar la verdad y la paz. El Rambam enseña que recordar las causas de nuestras tribulaciones nos mueve a la teshuvá.',
  },
  asarah_beteves_siege: {
    title: 'Diez de Tevet: el asedio de Jerusalén',
    summary: 'El diez de Tevet, Nevujadnetzar acampó contra Jerusalén y levantó obras de asedio a su alrededor. A la puerta de la Casa de Hashem, Yirmiyahu llamó al pueblo a la teshuvá, mientras que en el exilio se ordenó a Yejezkel registrar «este mismo día». El ayuno despierta nuestros corazones hacia la teshuvá hasta que se transforme en gozo.',
  },
  shivah_asar_betammuz_breach: {
    title: 'Diecisiete de Tamuz: las cinco tragedias y la brecha en la muralla',
    summary: 'Se rompieron las Lujot, cesó el Tamid, se abrió brecha en la ciudad, Apóstomos quemó la Torá y se colocó un ídolo en el Heijal. La Mishná reúne estos acontecimientos de distintas generaciones en una misma fecha.',
  },
  tishah_beav_churban: {
    title: 'Tishá BeAv: las dos destrucciones y la Presencia eterna',
    summary: 'El nueve de Av lloramos ambos Batei Mikdash. Jazal trazan el incendio del primer Bayit desde el atardecer del nueve hasta el diez y enseñan que todo aquel que hace duelo por Jerusalén merecerá contemplar su gozo.',
  },
  tzom_gedalyah_remnant: {
    title: 'Tzom Guedaliá (3 de Tishrei): el remanente y el retorno',
    summary: 'Guedaliá ben Ajikam exhortó al remanente a recoger vino, frutos de verano y aceite. Tras su asesinato en Mitzpá, el temor empujó al pueblo a Egipto. Generaciones después, los exiliados que regresaron se reunieron en Jerusalén y restablecieron el Tamid.',
  },
  tzidkiyahu_escape_cave: {
    title: 'Me’arat Tzidkiyahu y la Puerta entre las Dos Murallas',
    summary: 'En la noche del nueve de Tamuz (datación académica: hacia 586 a. e. c.), tras abrirse la brecha en la muralla, el rey Tzidkiyahu y sus hombres huyeron por Sháar Bein HaJomotayim, la Puerta entre las Dos Murallas junto al Jardín del Rey (junto a la Piscina de Siloé), hacia la Aravá. Rashi sobre Melajim II 25:4 explica que una cueva subterránea se extendía desde la casa de Tzidkiyahu hasta las llanuras de Jericó, y que Hashem envió un ciervo sobre la cueva para que los soldados babilonios lo persiguieran hasta su salida cuando el rey emergía. Esta tradición del Primer Templo (hacia Jericó) se distingue del túnel de agua de Jizkiyahu (datación académica: hacia 701 a. e. c.). Contexto arqueológico: la cantera situada bajo el norte de la Ciudad Vieja, llamada popularmente «Cueva de Sedequías», refleja múltiples períodos de extracción (Primer Templo, Segundo Templo/herodiano y épocas posteriores) y constituye un emplazamiento distinto.',
    reconciliation: 'El Tanaj menciona expresamente la Puerta entre las Dos Murallas junto al Jardín del Rey y las llanuras de Jericó; Rashi sobre Melajim II 25:4 transmite la tradición de la cueva y el ciervo sin detallar el interior de la cueva. Tanto el interior calizo seco de la escena 3 como el trazado subterráneo en rayos X son reconstrucciones 3D ilustrativas, separadas del túnel de Jizkiyahu y de la cantera de múltiples épocas del norte (contexto arqueológico).',
  },
  adar_shulchanim: {
    title: 'Las mesas de Adar · el medio shékel',
    summary: 'El primero de Adar se proclama el aporte del medio shékel, con el que se costean las ofrendas comunitarias. El quince los cambistas instalan sus mesas en las ciudades, y el veinticinco en el Mikdash. Allí, quien necesita libaciones paga al encargado de las fichas (Jotamot) y recibe su libación a cambio de la ficha.',
    reconciliation: 'La Mishná no indica en qué punto del Mikdash estaban colocadas las mesas, por lo que el modelo no las ubica.',
  },
  thirteen_parochos: {
    title: 'Las trece Parojet de Bayit Shení',
    dimension: '1 tefaj de grosor · 72 nimín × 24 hilos · 82 ribó · 2 cortinas nuevas al año',
    summary: 'De las trece cortinas, siete estaban en las puertas, una en el Ulam, una en el Heijal, dos ante el Devir y dos arriba. Cada cortina tenía un tefaj de espesor y se tejía sobre 72 nimín (cordones), con 24 hilos en cada nimá (cuatro clases de hilo de seis cabos cada una, sin hilo de oro; Shekalim 8:5; Yomá 71b–72b). La Mishná (Shekalim 8:5) dice que se hacía de 82 ribó (820.000), que Bartenura explica como el número de hilos o como dinares de oro, o, en algunos textos, 82 muchachas (rivot, Bartenura). Cada año se tejían dos nuevas, y sumergir una cortina tamé (ritualmente impura) requería 300 Kohanim.',
    reconciliation: 'Yomá 54a enumera las trece cortinas. Shekalim 8:5 describe cómo se hacían.',
  },
  pinchas_96_niches: {
    title: 'Noventa y seis nichos de vestiduras · cámara de Pinjás',
    dimension: '4 filas de prendas × 24 columnas de turnos = 96 nichos',
    summary: 'En la cámara de Pinjás HaMalbish, los nombres en hebreo de los 24 turnos sacerdotales encabezan las columnas. Cuatro rótulos junto a las filas indican las prendas dobladas en ellas, de abajo arriba — מכנסים (calzones), כתונת (túnica), אבנט (faja) y מגבעת (gorro). En el modelo, las vestiduras de oro del Kóhen Gadol se guardan aparte en un cofre bajo llave.',
    reconciliation: 'Los 96 nichos organizan las vestiduras ordinarias de lino por Mishmar y tipo de prenda; las dimensiones exactas de la sala y la altura de los estantes no se indican en las fuentes.',
  },
  shemen_hamishchah: {
    title: 'Shemen HaMishjá y el Argaz de los filisteos',
    dimension: '500 Mor · 500 Kinamón · 250 Kané Bósem · 500 Kidá · 1 Hin de aceite',
    summary: 'Moshé compuso el aceite de la unción (Shemen HaMishjá) con 500 shekalim de Mor, 500 de Kinamón (divididos en dos mitades), 250 de Kané Bósem y 500 de Kidá macerados y hervidos en un Hin (12 log) de aceite puro de oliva. Por milagro, toda la redoma permaneció intacta para generaciones futuras y luego fue ocultada junto con el Arón. Al Kóhen Gadol se lo ungía con forma de Ji griega (Χ) entre las cejas y sobre los párpados; al rey de la casa de David se lo ungía en forma de corona alrededor de la cabeza junto a un manantial. Los objetos de oro enviados en el cofre filisteo (Argaz) se guardaron junto al Arón dentro del Devir.',
  },
  lo_taasun_iti: {
    title: 'Lo Ta’asún Ití · prohibición de réplicas exactas del Santuario',
    summary: 'El Rambam dicta que no se puede edificar una casa física moldeada según la estructura exacta del Heijal, una exedra semejante al Ulam, un patio semejante a la Azará, una mesa semejante al Shulján ni una Menorah de siete brazos semejante a la Menorah del Templo. Esta prohibición subraya la distinción halájica entre una construcción física tridimensional y un modelo digital virtual empleado exclusivamente para el estudio de la Torá, que no crea ninguna semejanza consagrada.',
    reconciliation: 'Esta entrada sirve como nota halájica fundamental para la herramienta de estudio 3D: contemplar geometría digital en una pantalla con fines educativos de Torá difiere esencialmente de erigir un edificio físico o fundir una Menorah física de siete brazos.',
  },
  ten_laws_jerusalem: {
    title: 'Las diez leyes especiales de Jerusalén',
    dimension: '10 disposiciones halájicas únicas · Beit HaBejirá 7:14',
    summary: 'Más allá de su condición de ciudad amurallada (Majané Israel), Jerusalén conlleva diez salvaguardas halájicas distintas que protegen su santidad, pureza y hospitalidad hacia los peregrinos: ningún cadáver puede pernoctar en ella, no pueden trasladarse huesos a través de ella, las casas nunca se enajenan definitivamente a propietarios privados, un Guer Toshav no puede establecerse allí, no pueden permanecer tumbas salvo las de la Casa de David y Juldá, no se plantan huertos ni jardines salvo el Jardín de las Rosas (Guinat Veradim), no se mantienen estercoleros, hornos ni gallinas, y ningún balcón ni saledizo puede sobresalir sobre la vía pública.',
    reconciliation: 'El modelo 3D representa a Jerusalén manteniendo jardines y terrazas fuera de estas prohibiciones donde las fuentes guardan silencio, y traza el límite urbano de manera aproximada solo para orientación.',
  },
  mora_mikdash_laws: {
    title: 'Morá Mikdash y reverencia tras el Jurbán',
    summary: 'La reverencia por el Templo es temor reverente ante Aquel que ordenó su santidad, y perdura incluso después de la destrucción (Beit HaBejirá 7:7). Solo se ingresa al Monte para una mitzvá, jamás con bastón, calzado, cinturón de dinero, monedas atadas en las ropas, pies polvorientos, escupiendo ni tomándolo como atajo (kapandaria). Al retirarse, uno camina lentamente hacia atrás inclinándose de lado para no dar la espalda al Santuario, alejándose de la Puerta Oriental en lugar de mirar descuidadamente hacia el oeste. Incluso quienes contemplan el sitio desde lejos (Tzofim) observan reverencia por el lugar.',
  },
  building_mikdash_laws: {
    title: 'Leyes de construcción del Beit HaMikdash',
    summary: 'El mandamiento positivo de edificar una Casa permanente progresa históricamente de Guilgal (14 años) a Shiló (369), Nov y Guivón (57) y finalmente Jerusalén. El Rambam prohíbe todo árbol o viga de madera sobresaliente en la Azará (salvo la bima temporal de madera para Hakhel), exige construir únicamente de día (no de noche, en Shabat ni en Yom Tov), dicta que el estudio de la Torá de los escolares nunca se interrumpe ni siquiera para edificar el Mikdash (ein mevatlín tinokot shel beit rabán) y prohíbe desmontar cualquier piedra consagrada sin intención de reconstruir.',
  },
  kedushah_rishonah_eternal: {
    title: 'Santidad eterna · Kedushá Rishoná frente al Ra’avad',
    summary: 'El Rambam dicta que la consagración de Shlomó del Monte del Templo, la Azará y Jerusalén los santificó tanto para su propia generación como para toda la eternidad, porque la Shejiná jamás se aparta del lugar. Por consiguiente, la santidad perdura incluso en la ruina y pueden ofrecerse sacrificios en el sitio exacto del altar sin reconstruir los muros. El Ra’avad objeta firmemente en su Hasagá, sosteniendo que la santidad original cesó con la destrucción y fue renovada por Ezra, aunque todos coinciden en el temor reverente debido al lugar hoy en día.',
    reconciliation: 'El modelo destaca la condición eterna de Har HaBayit y la Azará en las notas de zonas de Kedushá, preservando a la vez la clásica Hasagá del Ra’avad junto al dictamen del Rambam.',
  },
  devir_repair_hierarchy: {
    title: 'Jerarquía de cinco niveles para reparar el Kodesh HaKodashim',
    summary: 'Dado que únicamente el Kóhen Gadol puede ingresar al Kodesh HaKodashim para el servicio de Yom Kipur, las reparaciones se rigen por una estricta jerarquía de cinco niveles: primero Kohanim ritualmente puros y sin defecto; si ninguno puede hacer el trabajo, Kohanim puros con defecto; luego Kohanim impuros; luego Leviím; luego Israelim. Siempre que sea factible, los obreros descienden desde la cámara superior (Aliyá) dentro de cajas cerradas de tres paredes (Teivot) a través de trampillas en el techo, de modo que sus ojos vean únicamente el tramo exacto que requiere reparación y jamás contemplen los muros interiores.',
  },
  fifteen_memunim: {
    title: 'Los quince funcionarios permanentes del Templo (Memunim)',
    dimension: '15 nombramientos permanentes · Klei HaMikdash 7:1–20',
    summary: 'El Rambam (Klei HaMikdash 7:1) enumera quince funcionarios permanentes en este orden: (1) los tiempos, Gueviní el heraldo; (2) el cierre de las puertas, ben Guéver; (3) los guardias, Ish Har HaBayit; (4) los cantores, Hugrás ben Leví; (5) el címbalo y los demás instrumentos, ben Arzá; (6) los sorteos, Matitiá ben Shmuel; (7) las ofrendas de aves, Petajiá; (8) los sellos (Jotamot), Yojanán ben Pinjás; (9) las libaciones, Ajiá; (10) los enfermos, ben Ajiá; (11) el agua, Nejunyá; (12) el Léjem HaPanim, Beit Garmu; (13) la Ketóret, Beit Avtinas; (14) la Parojet, Elazar; (15) las vestiduras, Pinjás. La mayoría de los nombres proceden de la Mishná Shekalim 5:1. Las trompetas no tienen un funcionario propio: dependen de los encargados de las puertas (7:3) y de los cantores (7:5). Ben Bevai, encargado del «pakía» en la Mishná, se explica de dos maneras. El Yerushalmi (Shekalim 5:1) dice que preparaba mechas. En Yomá 23a, Abayé retira esa lectura y explica que el pakía es un látigo.',
  },
  mishmaros_hierarchy: {
    title: 'Las 24 Mishmarot, Batei Avot y la jerarquía sacerdotal de 8 niveles',
    dimension: '24 turnos semanales · 6–7 Batei Avot por turno · 8 rangos sacerdotales',
    summary: 'El rey David y Shmuel dividieron a los Kohanim en 24 turnos semanales (Mishmarot), cada uno rotando diariamente entre sus casas familiares (Batei Avot) y reuniéndose todos juntos en las tres festividades de peregrinación. Sobre ellos regía una jerarquía administrativa de ocho niveles: Kóhen Gadol, Mashúaj Miljamá (ungido para la guerra), Sgan (adjunto), dos Katolikim (tesoreros principales), siete Amarkalim (poseedores de las siete llaves de la Azará, que abrían las puertas juntos), tres Guizbarim (subtesoreros), Rosh Mishmar y Rosh Beit Av. El Rambam distingue al Kóhen Gadol ungido con aceite (Mashúaj) del elevado únicamente por vestir las ocho vestiduras (Merubé Begadim), y codifica la sucesión hereditaria cuando el heredero es idóneo.',
  },
  maamados_delegations: {
    title: 'Las veinticuatro delegaciones laicas nacionales Ma’amadot',
    dimension: '24 delegaciones laicas · ayunos lun–jue · Ma’asé Bereshit · trompetas y Arca en ayunos',
    summary: 'Porque la ofrenda de una persona no puede ser presentada sin que ella esté presente junto a ella, los profetas establecieron 24 delegaciones laicas nacionales (Ma’amadot) correspondientes a los 24 turnos sacerdotales y levíticos. Sus representantes permanecían en la Azará durante el servicio mientras sus conciudadanos se reunían en las sinagogas locales: ayunaban de lunes a jueves (exceptuando el viernes en honor del Shabat y el domingo por la debilidad posterior al Shabat), leían la porción diaria de Ma’asé Bereshit (Bereshit 1), recitaban cuatro oraciones diarias incluida Neilá y se abstenían de cortarse el cabello y lavar ropa durante su semana. Los capítulos 6:9–10 vinculan estas rotaciones con las familias donantes de leña (Korbán HaEtzim). En los días de ayuno público decretados en tiempos de sequía o angustia, el pueblo sacaba el Arca de madera a la plaza abierta de la ciudad, colocaba ceniza sobre el Arca y sobre las cabezas del Nasí y del Av Beit Din, recitaba seis bendiciones adicionales de ayuno respondiendo «Mi she’aná…» y hacía sonar la imagen acústica especular de Rosh Hashaná: dos largas trompetas de plata en el centro flanqueadas por cuernos curvos de carnero (shofarot) a los lados (Mishná Rosh Hashaná 3:4; Mishná Ta’anit 2:1–5).',
  },
  kohen_gadol_special_laws: {
    title: 'Leyes especiales del Kóhen Gadol',
    summary: 'Un Kóhen Gadol debe superar a sus hermanos en cuatro cualidades (fortaleza, sabiduría, hermosura y riqueza, dotado por la comunidad si es necesario), retirarse a Lishkat Parhedrín siete días antes de Yom Kipur y observar normas singulares de duelo: puede seguir sirviendo siendo Onén (aunque no come la carne) y rasga su vestidura únicamente por el borde inferior y no por el cuello. Debe desposar a una virgen (nunca a una viuda), está exento de testimoniar ordinariamente y solo testifica para un rey ante el Gran Sanhedrín de 71, es asistido por el Sgan que levanta la Parojet cuando resuenan sus campanillas (5:11) y ofrece diariamente la Minjat Jinuj / Javitín en plancha, mitad al alba y mitad al atardecer (5:16).',
  },
  leviim_roles_training: {
    title: 'Formación de los Leviím, voz/edad y separación de funciones',
    dimension: 'Aprendizaje de 25 a 30 años · mínimo 12 cantores · estricta separación de funciones',
    summary: 'En la Casa Permanente, los levitas ingresaban a cinco años de aprendizaje de los 25 a los 30 años antes de subir al Duján. A diferencia del Mishkán del desierto, donde los 50 años ponían fin al acarreo físico de vigas, en el Beit HaMikdash un cantor queda descalificado solo cuando su voz se quiebra, momento en que pasa a servir como portero. El canto vocal es el servicio principal (ikar shirá befé), acompañado por instrumentos de cuerda y percusión. Estrictas barreras funcionales impiden que un cantor ocupe el puesto de un portero o viceversa, y un Kóhen nunca puede desempeñar funciones levíticas ni un levita ritos sacerdotales.',
  },
  klei_shareis_ketores_aron: {
    title: 'Klei Sharet, halajot del Ketóret y traslado del Arón',
    summary: 'Los utensilios de servicio (Klei Sharet) quedan consagrados desde su primer uso (avodatán mejanajtán); por abundancia (ein aniyut bemakom ashirut), los utensilios de oro o plata perforados o agrietados se funden y rehacen en lugar de repararse con parches (Klei HaMikdash 1:14), mientras que los cuchillos sacrificiales desgastados se depositan en guenizá. El rebose colmado sobre el borde de las medidas (birutzei middot, 1:19) es sagrado en las medidas líquidas (ungidas por dentro y por fuera) pero no sagrado en las medidas secas (ungidas solo por dentro). Para el Ketóret se prepara una tanda anual completa (368 mané); dos veces al año se vuelve a moler para realzar su fragancia; en Yom Kipur se muelen ultrafinos tres mané adicionales; y el Kóhen Gadol llena sus manos ahuecadas empleando Kipat HaYardén. Queda prohibido elaborarlo para perfume privado. Por último, el Arón debe transportarse siempre sobre hombros sacerdotales —jamás en carreta— con sus varas fijadas en su sitio (lo yasuru).',
  },
  bigdei_kehunah_maintenance: {
    title: 'Cuidado de las Bigdei Kehuná, Guenizá, orden al vestirse y Jatzitzá',
    summary: 'Las vestiduras sacerdotales deben ajustarse con exactitud —sin arrastrarse por el suelo ni quedar demasiado cortas sobre los tobillos—. El Rambam (Klei HaMikdash 8:5–6) da tres reglas distintas para las prendas usadas: (1) las prendas manchadas nunca se lavan, sino que se apartan para mechas y se sustituyen por otras nuevas; (2) los pantalones y los cinturones gastados se convierten en mechas para Simjat Beit HaSho’evá; (3) las túnicas gastadas se convierten en mechas para la Menorah. Las vestiduras blancas de lino del Kóhen Gadol en Yom Kipur (Pelusín por la mañana, valoradas en 18 mané, e Hinduin por la tarde, valoradas en 12 —30 mané en total—) se ocultan permanentemente (guenizá) y jamás vuelven a usarse. Servir faltando una vestidura (Mejusar Begadim), añadiendo una extra (Yitur Begadim) o con cualquier sustancia interpuesta (Jatzitzá) entre la piel y la prenda o entre el pie y el pavimento invalida el servicio.',
  },
  urim_vetumim_protocol: {
    title: 'Protocolo de consulta a los Urim y Tumim y las 72/50 letras',
    summary: 'Las doce piedras del Joshen contenían los nombres de las doce tribus, los tres Patriarcas y las palabras finales que completaban todo el alfabeto hebreo: «Shivtei Yeshurún» (72 letras grabadas, seis por piedra, según Bavli Yomá 73b) o «Shivtei Yah» (según Rambam, Hiljot Klei HaMikdash 9:7), mientras que las dos piedras Shóham de los hombros del Efod contenían 50 letras (25 cada una). Para consultar a Hashem mediante los Urim y Tumim, el Kóhen Gadol se revestía con las ocho vestiduras y se situaba mirando hacia el Arón; el Rey, el Beit Din (Sanhedrín) o quien fuera requerido por la comunidad se situaba detrás de él y preguntaba en voz baja (ni en voz alta ni solo en pensamiento). Solo se formulaba una pregunta por vez. La respuesta surgía mediante letras específicas en las piedras del Joshen —sobresaliendo hacia afuera (boltot) o reuniéndose (mitztarfot) según Yomá 73b, o resplandeciendo vivamente según el Rambán—, unidas mediante inspiración divina.',
  },
  jerusalem_expansion_rite: {
    title: 'Expansión ceremonial de Jerusalén y la Azará',
    summary: 'Ni los límites consagrados de Jerusalén ni el perímetro de la Azará pueden ampliarse sino mediante una solemne ceremonia nacional que exige: un Rey, un Profeta, los Urim y Tumim, el Gran Sanhedrín de 71 y canto levítico con arpas, liras y címbalos entonando Tehilim 30 («Aromimjá Hashem ki dilitani») en cada esquina. Ampliar Jerusalén requiere dos panes jametz de Todá llevados delante del tribunal (Beit HaBejirá 6:12; el Profeta determina cuál se come y cuál se quema), mientras que ampliar la Azará requiere restos de una ofrenda Minjá (sheyarei minjá, 6:13). Únicamente el terreno consagrado mediante este rito completo adquiere el estatus halájico de la ciudad o del patio.',
  },
  helene_nivreshes: {
    title: 'Lámpara de oro de la reina Helena',
    summary: 'Encima de la entrada del Heijal, el oro reflejaba el amanecer y señalaba la hora del Shemá matinal (Yomá 3:10, 37a–b). La forma es artística.',
  },
  shlomo_dedication: {
    title: 'Estrado de Shlomó y cubierta de Shabat',
    summary: 'En la dedicación Shlomó oró sobre un estrado de bronce de 5×5×3 amot (II Crónicas 6:13). El refugio de Shabat es posterior. Se muestran juntos para su estudio.',
  },
  shlomo_gold_work: {
    title: 'Árboles de oro de Shlomó',
    summary: 'Los árboles frutales de oro (Yomá 21b y 39b), las piedras preciosas y el oro de Parváyim se representan de forma artística.',
  },
  herodian_retaining_enclosure: {
    title: 'Recinto herodiano · contexto arqueológico',
    summary: 'El borde azul y dorado indica las 500×500 amot para el estudio. Las puertas de Barclay y Warren y el retranqueo de las hiladas son contexto arqueológico de nivel A.',
    dimension: 'Recinto de unos 488×280 m · límite sagrado de 500×500 amot',
    subDetails: [
      { label: 'Límite de las 500×500 amot', dimension: '240×240 m con marcadores en las esquinas' },
      { label: 'Correspondencia con los restos actuales', dimension: 'Muro occidental y puertas de Juldá' },
    ],
    reconciliation: 'La línea de color es una ayuda visual para la medida de Middot 2:1.',
  },
  amaltraos_klonsaos: {
    title: 'Dinteles y puntales del Ulam',
    summary: 'Los cinco dinteles son de roble milá (Middot 3:7) y los puntales de cedro (3:8).',
    dimension: 'Cinco dinteles de 22 a 30 amot',
    reconciliation: 'Cada dintel sobresale una amá por cada lado del inferior. La reconstrucción ajusta la longitud al ancho de la entrada.',
  },
  shushan_amah_rods: {
    title: 'Dos varas patrón de amá sobre Sháar Shushán',
    dimension: 'NE 24½ · SE 25 etzbaot',
    summary: 'Los artesanos recibían según la amá pequeña y devolvían según la grande para evitar la meilá (Kelim 17:9). En el noreste, 24½ dedos para oro y plata. En el sureste, 25 para construcción (Pesajim 86a).',
  },
  silver_kevesh_table: {
    title: 'Mesa de plata de utensilios al oeste del Kévesh y las 13 mesas',
    dimension: '13 mesas del Templo en total · 8 de mármol, 2 del Ulam, 2 del Kévesh, 1 Shulján de oro',
    summary: 'La Mishná Shekalim enumera trece mesas permanentes en el Segundo Templo: ocho mesas de mármol en Beit HaMitbajayim para lavar la carne sacrificial, dos al oeste del Kévesh meridional (una de mármol para los miembros sacrificiales y otra de plata para los utensilios de servicio de oro y plata, Klei Sharet), dos en el Ulam (una de mármol para el Léjem HaPanim entrante y otra de oro para los panes salientes) y el único Shulján interior de oro dentro del Heijal.',
  },
  yechezkel_altar_tiers: {
    title: 'Niveles del altar profético en Yejezkel 43:13–17',
    dimension: 'Jeik HaAretz · Azará Ketaná · Azará Guedolá · Harel · Ariel (24×24 Rashi / 12×12 Radak)',
    summary: 'Yejezkel mide el futuro altar exterior desde el suelo hacia arriba: Rashi cuenta diez amot de altura total (2 + 4 + 4 amot — desde Jeik HaAretz hasta Azará Ketaná 2 amot, hasta Azará Guedolá 4 amot, y el Harel 4 amot, sin añadir un nivel separado extra de 1 amá) e interpreta la medida 12×12 del Ariel por cuadrante, dando un hogar de 24×24 amot con cuatro cuernos. El Radak lee el Ariel mismo como un único cuadrado de 12×12 amot sobre el Harel de 4 amot de altura, con gradas/rampa orientadas al este.',
  },
  mishkan_kerashim_taper: {
    title: 'Kerashim del Mishkán · grosor uniforme frente a ahusado',
    dimension: '10 amot de alto × 1½ de ancho × 1 amá en la base (uniforme frente a ahusado a 1 etzba)',
    summary: 'Shabat 98b registra una disputa sobre los cuarenta y ocho tablones de acacia recubiertos de oro (Kerashim) del Mishkán. Según Rabí Yehudá, cada tablón tenía una amá de grosor en la base y se estrechaba hasta un dedo (etzba) arriba. Según Rabí Nejemiá, tenía una amá de grosor de abajo arriba, y Rashi explica así los versículos. La Guemará dice allí que la barra media (Beríaj HaTijón) se sostenía por milagro. El Rashbam da también una lectura literal: tres barras medias, una a lo largo de cada muro.',
  },
  mishkan_tent_roof: {
    title: 'Techo del Mishkán · pelo de cabra sobre el lino o un tefaj por encima',
    dimension: 'Yeriot interiores 28×4 · pelo de cabra 30×4 · pieles de carnero y Tajash',
    summary: 'El techo del Mishkán era plano. Las diez cortinas de lino cubrían la parte superior de los tablones, encima iban las de pelo de cabra y arriba las pieles de carnero teñidas de rojo y las de Tajash. Rashi calcula cómo las cortinas cubren el ancho de diez amot y cuelgan a los lados. El Netziv también describe un techo plano, pero sostiene que el pelo de cabra era una tienda propia y no una cubierta apoyada en el lino. Como ninguna tienda mide menos de un tefaj, propone varas de un tefaj de ancho entre las dos capas.',
  },
  aron_badim_orientation: {
    title: 'Varas de carga del Arón (Badim) · lado largo frente a extremo corto',
    dimension: '2½ × 1½ amot · Rashi (extremos de 1½ amot) frente a Rambán (lados de 2½ amot)',
    summary: 'Los comentarios clásicos debaten qué cara del Arón llevaba las anillas y las varas de oro permanentes (Badim): Rashi (citando Menajot 98b) las sitúa en los dos extremos cortos más estrechos de 1½ amot (dejando 2½ amot entre las varas), mientras que el Rambán las coloca en los dos lados largos más anchos de 2½ amot. Tosafot y el Rashbam armonizan la geometría de las varas con los extremos este-oeste que presionan la Parojet y las alas de los Keruvim de diez amot de Shlomó que cubren los 20 amot del Devir.',
  },
  rishon_ulam_120: {
    title: 'Ulam de Bayit Rishón · fachada de 30 amot frente a torre de 120 amot',
    dimension: '20 de ancho × 10 de fondo × 30 o 120 amot de alto · Yajín y Boaz · 10 Mejonot',
    summary: 'Melajim I registra la altura del Santuario de Shlomó como treinta amot sin especificar por separado la altura del Ulam, mientras que Divrei HaYamim II 3:4 describe el Ulam elevándose ciento veinte amot de alto, una fachada en forma de torre monumental. El Radak, el Ralbag, Metzudot y Abarbanel analizan esta divergencia junto con el conjunto arquitectónico salomónico completo: los pilares de bronce Yajín y Boaz, las diez bases con ruedas Mejonot, los salientes Yatzi’a de tres niveles y las ventanas Shkufim Atumim ensanchadas hacia afuera.',
  },
  thirteen_azarah_gates: {
    title: '7 frente a 13 puertas de la Azará y 13 postraciones, shofarot y mesas',
    dimension: '7 puertas estándar (Middot 1:4–5) frente a 13 puertas/postraciones/shofarot/mesas',
    summary: 'Middot 2:3 relaciona las trece postraciones con las brechas reparadas del Soreg. En 2:6 Abá Yosé ben Janán las relaciona con trece puertas, incluidas las dos portezuelas de Nikanor.',
  },
  parah_beis_haeven: {
    title: 'Cuarentena en Lishkat Beit HaEven y niños en puertas sobre bueyes hacia Shiloaj',
    dimension: 'Cuarentena de 7 días previa a Pará · puertas sobre bueyes · copas de piedra · calzada de doble arco',
    summary: 'Para salvaguardar la pureza ritual absoluta en la quema de la Pará Adumá, el Kóhen oficiante era separado siete días antes en Lishkat Beit HaEven. Niños puros criados desde su nacimiento dentro de patios amurallados construidos sobre roca sobre cavidades huecas se sentaban en puertas colocadas sobre bueyes, con copas de piedra en las manos, e iban al manantial de Shiloaj para que ninguna impureza oculta de tumba pudiera afectarlos a ellos ni a sus recipientes, regresando luego por la calzada de doble arco hacia Har HaMishjá.',
  },
  kaftor_vaferach_har_habayis: {
    title: 'Kaftor VaFeraj · topografía de Har HaBayit y Even HaShtiyah en el siglo XIV',
    dimension: 'Estudio testimonial del siglo XIV · límites de Jerusalén y Har HaBayit',
    summary: 'Rabí Ishtori HaParjí (Kaftor VaFeraj), el sabio pionero del siglo XIV que dedicó siete años a recorrer Eretz Israel, documenta la topografía exacta de Har HaBayit, los muros de contención perimetrales sobrevivientes, el emplazamiento de la Even HaShtiyah y los límites halájicos de Jerusalén. El Radbaz (II:691) escribe que la piedra bajo la cúpula es la Even HaShtiyah y mide la Azará a partir de ella.',
  },
  chinuch_mikdash_mitzvos: {
    title: 'Arquitectura de las 613 mitzvot del Beit HaMikdash',
    dimension: 'Séfer HaJinuj #95–109, #132, #254, #388 · Semag positivas #163–175',
    summary: 'Las enumeraciones medievales clásicas de las mitzvot organizan todo el Santuario en mandamientos vivos: edificar la Casa, la reverencia (Morá Mikdash), custodiar los recintos, fabricar los utensilios sagrados y las tres coronas de oro (Zer Zahav), encender la Menorah, disponer el Léjem HaPanim, mantener el fuego perpetuo y transportar debidamente el Arón. El Séfer HaJinuj, el Semag, Rabeinu Bajya, Sforno y el Báal HaTurim iluminan el propósito espiritual de cada mandamiento arquitectónico.',
  },
  shalosh_regalim_reiyah: {
    title: 'Shalosh Regalim · Re’iyá, Jaguigá y exhibición del Shulján',
    dimension: 'Pésaj, Shavuot y Sukot · Olat Re’iyá (1 ma’á), Shalmei Jaguigá (2 ma’ot) y Simjá',
    summary: 'Tres veces al año —en Pésaj, Shavuot y Sukot— Israel subía a Jerusalén para comparecer ante Hashem en la Azará, trayendo la Olat Re’iyá (mínimo una ma’á de plata según Beit Hilel), Shalmei Jaguigá (mínimo dos ma’ot de plata) y Shalmei Simjá para no presentarse con las manos vacías. En las festividades de peregrinación, los veinticuatro turnos sacerdotales compartían equitativamente las ofrendas festivas y el Léjem HaPanim, y los Kohanim elevaban el Shulján de oro con el Léjem HaPanim milagrosamente caliente ante los peregrinos congregados, declarando: «¡Re’ú jibátem lifnei HaMakom!» («¡Contemplen cuánto los ama el Omnipresente: al retirarlo está tan caliente como al colocarlo!»; Bavli Jaguigá 26b; Yomá 54a registra también el descorrido de la Parojet para mostrar los Keruvim entrelazados).',
  },
  pesach_sheni_rite: {
    title: 'Pésaj Shení · el catorce de Iyar',
    dimension: 'Tarde del 14 de Iyar · 1 sola noche · jametz permitido en casa · Halel en la ofrenda, no al comer',
    summary: 'Cuando unos hombres ritualmente impuros por un cadáver clamaron ante Moshé y Aharón: «¡Lamá nigará!» («¿Por qué hemos de quedar privados de presentar la ofrenda de Hashem en su tiempo?»), la Torá reveló la mitzvá de Pésaj Shení el catorce de Iyar para quien hubiera estado impuro o en un camino lejano el 14 de Nisán. A diferencia de Pésaj Rishón, Pésaj Shení dura una sola noche, no requiere Jaguigá, permite tener jametz y matzá juntos en el hogar y omite el Halel al comerse por la noche, mientras que tanto Pésaj Rishón como Pésaj Shení requieren Halel durante su ofrenda vespertina en la Azará (Mishná Pesajim 9:3; Bavli Pesajim 95b).',
  },
  shemini_atzeres_musaf: {
    title: 'Sheminí Atzéret · el toro único y las plegarias por la lluvia invernal',
    dimension: '22 de Tishrei · 1 toro, 1 carnero, 7 corderos · PaZaR KeSheV · Payis de los 24 turnos · Mashiv HaRúaj',
    summary: 'Sheminí Atzéret es una festividad independiente (réguel bifnei atzmó), resumida en la regla mnemotécnica PaZaR KeSheV (sorteo Payis, bendición Zeman Shehejeyanu, Réguel independiente, Korbán único, Shirá levítica distinta y Berajá). En lugar de los setenta toros decrecientes ofrecidos durante los siete días de Sukot por las setenta naciones, Sheminí Atzéret presenta un solo toro, un carnero y siete corderos, como un Rey que retiene a sus hijos amados un día extra para un banquete íntimo (Bavli Suká 55b). Los veinticuatro turnos sacerdotales echan suertes (Payis) juntos por ese toro único, y en el servicio de Musaf Israel comienza a proclamar Guevurot Gueshamim («Quien hace soplar el viento y descender la lluvia»).',
  },
  taharas_hametzora_rite: {
    title: 'Taharat HaMetzorá · purificación de ocho días y Sháar Nikanor',
    dimension: 'Día 1 dos aves, cedro, hisopo y carmesí · Día 7 rasurado y mikve · Día 8 Asham, Log Shemen y Behonot en Sháar Nikanor',
    summary: 'Cuando sanaba la afección de un metzorá, la Torá prescribía una secuencia de purificación de ocho días que culminaba en el umbral oriental del Templo. El Día 1, fuera de la ciudad, un Kóhen degollaba una de dos aves vivas puras sobre una vasija de barro con agua de manantial, sumergía el ave viva junto con madera de cedro, hisopo y lana carmesí en la mezcla de sangre y agua, rociaba siete veces sobre el metzorá y soltaba el ave viva hacia el campo abierto, tras lo cual seguían el rasurado completo, el lavado de ropas y la inmersión (Vayikrá 14:1–9; Mishná Negaím 14:1–2). Después de habitar siete días fuera de su tienda, el Día 7 volvía a rasurarse y sumergirse; el Día 8 se sumergía en la mikve de Lishkat HaMetzoraím en la esquina noroeste de la Ezrat Nashim (Mishná Middot 2:5) y se situaba en Sháar Nikanor, cuyo umbral no fue consagrado con santidad de Azará para que un Mejusar Kapará pudiera extender sus manos hacia adentro para la Semijá y luego introducir su cabeza, mano derecha y pie derecho dentro de la puerta (Bavli Yomá 30b; Sotá 7a). El Kóhen aplicaba la sangre del Asham al lóbulo derecho, al pulgar derecho y al dedo gordo del pie derecho (Behonot) del metzorá, rociaba aceite siete veces desde su palma izquierda hacia el Kodesh HaKodashim, aplicaba aceite sobre esos mismos tres Behonot y ponía el aceite restante sobre la cabeza del metzorá, completando su expiación y restituyéndolo a la santidad (Mishná Negaím 14:8–10; Rambam, Hiljot Tumat Tzaráat 11:1–10 y Mejusrei Kapará 4:1–3).',
  },
  tiglachas_hanazir_rite: {
    title: 'Tiglájat HaNazir · Lishkat HaNezirím y ofrendas finales',
    dimension: 'Jatat, Olá y carnero de Shelamim · 20 panes ácimos · Lishkat HaNezirím (SE Ezrat Nashim) · cabello bajo la caldera y Tenufá conjunta',
    summary: 'Al concluir los días de Nezirut en pureza ritual, el Nazir acudía al Beit HaMikdash con tres ofrendas animales —una cordera de un año para Jatat, un cordero de un año para Olá y un carnero para Shelamim—, acompañadas por una cesta de veinte panes sin levadura (diez Jalot mezcladas con aceite y diez obleas Rekikín untadas con aceite) y sus ofrendas de harina y libaciones de vino (Bamidbar 6:13–20; Mishná Menajot 5:6, 7:2). En la esquina sureste de la Ezrat Nashim se hallaba la cámara descubierta Lishkat HaNezirím, donde los Nezirím cocían la carne de sus Shelamim en calderas hirvientes, rasuraban el cabello consagrado de su cabeza, lo sumergían en el caldo de la olla (Bavli Nazir 45b; Rambam, Hiljot Nezirut 8:2) y lo arrojaban al fuego que ardía bajo la caldera de Shelamim (Mishná Middot 2:5; Mishná Nazir 6:8). Luego el Kóhen tomaba la pata delantera derecha cocida (Zeroa Besheilá) del carnero junto con una Jalá y un Rakik de la cesta, los depositaba sobre las palmas del Nazir y colocaba sus propias manos bajo las del Nazir para realizar la Tenufá (mecido conjunto) delante de Hashem, tras lo cual el Nazir volvía a tener permitido beber vino (Mishná Nazir 6:7–9; Rambam, Hiljot Nezirut 8:1–5).',
  },
  seder_hasotah_rite: {
    title: 'Séder HaSotá · agua del Santuario, tierra y Shalom Bayit',
    dimension: 'Lishkat HaGazit y Sháar Nikanor · ½ log de agua del Kiyor + tierra del piso del Heijal · 1/10 de efá de cebada Minjat Kenaot · Shalom Bayit',
    summary: 'Para restaurar la armonía conyugal (Shalom Bayit) cuando las advertencias legales formales y la reclusión (Kinui uSetirá) dejaban una sospecha sin resolver entre esposo y esposa, la Torá estableció el procedimiento de la Sotá: un rito extraordinario en el que Hashem permitió que Su propio Nombre Sagrado fuese borrado en el agua únicamente para hacer paz entre un esposo y su mujer (Bavli Shabat 116a). La mujer comparecía primero ante el Gran Sanhedrín en Lishkat HaGazit, que la exhortaba con suavidad y solemne reverencia a decir la verdad antes de borrar el Nombre, y luego se ubicaba en Sháar Nikanor (Mishná Sotá 1:4–5). Un Kóhen tomaba medio log de agua santificada del Kiyor en una vasija nueva de barro, entraba al Heijal para levantar una losa de mármol de una amá cuadrada a la derecha de la entrada y recoger tierra del piso del Santuario, y escribía Parashat Sotá sobre pergamino —copiada en Bayit Shení de la tablilla de oro donada por la reina Helena de Adiabene (Mishná Yomá 3:10)—, borrando la tinta dentro del agua. Su Minjat Kenaot de harina gruesa de cebada (sin aceite ni incienso) se colocaba en una cesta de fibra de palma (Kefifá Mitzrit), se mecía conjuntamente y se llevaba a la esquina suroeste del altar (Hagashá); cuando quedaba vindicada, la Torá le prometía bendición y descendencia (Bamidbar 5:11–31; Mishná Sotá 1:4–3:5). A finales de Bayit Shení, Rabán Yojanán ben Zakai detuvo el rito al cesar las condiciones de su eficacia (Mishná Sotá 9:9; Rambam, Hiljot Sotá 3:1–4:19).',
  },
  shekalim_terumas_halishkah: {
    title: 'Majatzit HaShékel y Terumat HaLishká · trece shofarot y tres cestas',
    dimension: '1, 15 y 25 de Adar · 13 Shofarot en forma de trompeta · 3 Perakim · tres cestas de 3 se’á (Álef, Beit, Guímel)',
    summary: 'Cada año Israel cumplía la mitzvá de Majatzit HaShékel —un rescate igual de medio shékel tanto del rico como del pobre— para que todo judío poseyera una parte equitativa en las ofrendas comunitarias Tamid y Musaf (Shemot 30:11–16; evocando al rey Yehoash y a Yehoyadá HaKóhen cuando colocaron un cofre con tapa perforada junto al altar en Bayit Rishón, Melajim II 12:10–17). El 1 de Adar el tribunal proclamaba la colecta del shékel; el 15 de Adar los cambistas abrían sus mesas por las provincias; y el 25 de Adar se instalaban mesas dentro del propio Beit HaMikdash (Mishná Shekalim 1:1, 1:3). Trece alcancías Shofarot con forma de trompeta —estrechas arriba y anchas abajo para impedir robos— se alzaban en el Templo para shekalim nuevos y antiguos, ofrendas de aves (kinim), pichones jóvenes, leña, incienso, oro para la Kapóret y seis alcancías para ofrendas voluntarias comunitarias (Mishná Shekalim 6:5). En tres épocas fijas (Perakim) —quince días antes de Pésaj, Shavuot y Sukot (Pras HaPésaj, Pras HaAtzéret y Pras HaJag)— un Kóhen ejecutaba Terumat HaLishká, entrando a la cámara del tesoro descalzo y con vestiduras sin dobladillos, bolsillos, calzado ni tefilín para permanecer por encima de toda sospecha, llenando tres cestas de tres se’á inscritas con Álef, Beit y Guímel y cubriendo las monedas restantes con esteras de cuero katabliyá (Mishná Shekalim 3:1–4; Rambam, Hiljot Shekalim 1:9, 2:1–10).',
  },
  sacred_craftsmen_avtinas_garmu: {
    title: 'Artesanos sagrados · Beit Avtinas, Beit Garmu y Lishkat Osei Javitín',
    dimension: '368 mané (11 Samanim) · Ketóret de Beit Avtinas · 3 moldes Defus de Beit Garmu · 12 tortas Javitín diarias',
    summary: 'Tres gremios sacerdotales especializados sostenían el incienso diario, el pan de la proposición semanal y la ofrenda de plancha del Sumo Sacerdote en el Beit HaMikdash (Shemot 30:34–38; Vayikrá 6:12–16, 24:5–9). Beit Avtinas dominaba Pitum HaKetóret, componiendo 368 mané de las once especias Samanim cada año —365 para los días del año solar más tres mané adicionales molidos ultrafinos para Yom Kipur— mientras machacaban rítmicamente al compás de «Hadek heitev, heitev hadek» («Muele muy fino, muy fino muele»), porque la voz beneficia a las especias (Bavli Keritot 6a–b). Beit Garmu horneaba los doce panes semanales de Léjem HaPanim empleando tres moldes Defus, para dar forma a la masa, para hornear y para enfriar, de modo que los panes en forma de U salieran intactos sin quebrarse (Mishná Menajot 11:1–5; Bavli Menajot 94a, que no nombra materiales). Rashi sobre Shemot 25:29 describe un molde de hierro para hornear y uno de oro para enfriar. El Rambam (Temidín UMusafín 5:8) sostiene que los tres moldes eran de oro. Junto a Sháar Nikanor se ubicaba Lishkat Osei Javitín, donde se preparaban las doce tortas diarias en plancha de la Minjat Javitín del Kóhen Gadol, ofreciéndose mitad por la mañana y mitad por la tarde. La Mishná Yomá 3:11 registra la maestría inigualable y la escrupulosidad de Beit Garmu y Beit Avtinas, cuyas familias se abstenían de pan fino y perfume para que nadie sospechara que usaban ingredientes sagrados del Templo (Rambam, Hiljot Klei HaMikdash 2:1–9 y Temidín UMusafín 3:18–22, 5:6–10).',
  },
  kohen_gadol_investiture_rite: {
    title: 'Investidura del Kóhen Gadol · Shemen HaMishjá, Merubé Begadim y Minjat Jinuj',
    dimension: '7 días de Miluim · Shemen HaMishjá (Ji griega) · Merubé Begadim (8 Bigdei Zahav) · Minjat Jinuj (12 tortas Kalil)',
    summary: 'La inauguración en el Sumo Sacerdocio seguía el patrón de los siete días de Miluim en que Moshé revistió y ungió a Aharón y a sus hijos junto con el toro y los carneros inaugurales (Shemot 29:1–37; Vayikrá 8:1–36). Mientras estuvo presente el Shemen HaMishjá (aceite de la unción) de Moshé durante el Mishkán y Bayit Rishón, un nuevo Kóhen Gadol era investido vertiendo el aceite sobre su cabeza y trazándolo entre sus párpados en forma de Ji griega (Χ), a diferencia de la unción en forma de corona propia de los reyes (Bavli Keritot 5b; Horayot 12a). Después de que el rey Yoshiyahu ocultara la redoma del aceite de la unción junto con el Arón antes de la destrucción de Bayit Rishón, los Kohanim Guedolim del Segundo Templo eran investidos únicamente vistiendo las ocho Bigdei Zahav durante siete días consecutivos, condición denominada Merubé Begadim (Mishná Horayot 3:4; Bavli Yomá 52b). Todo Kóhen inauguraba su servicio con la Minjat Jinuj —un isarón de flor de harina horneado en doce tortas de plancha y quemado por completo (Kalil) sobre el altar—, que el Kóhen Gadol continuaba ofreciendo cada día como su Minjat Javitín (Vayikrá 6:13–15; Rambam, Hiljot Klei HaMikdash 4:12–16 y Ma’asé HaKorbanot 13:4).',
  },
  sanhedrin_lineage_urim_rite: {
    title: 'Examen de linaje del Sanhedrín y consulta a los Urim y Tumim',
    dimension: 'Lishkat HaGazit (Gran Sanhedrín de 71) · Lino negro frente a blanco («Yom Tov hayú osim») · 12 piedras del Joshen (22 letras) · Rúaj HaKódesh',
    summary: 'Dos instituciones nacionales supremas convergían sobre la santidad del sacerdocio y del cargo del Kóhen Gadol. Dentro de Lishkat HaGazit, el Gran Sanhedrín de setenta y uno se sentaba en juicio examinando el linaje sacerdotal y la aptitud física: un Kóhen hallado descalificado se vestía de negro, se envolvía en negro y se retiraba en silencio, mientras que quien era hallado sin defecto y de linaje puro vestía prendas de lino blanco, entraba a servir junto a sus compañeros Kohanim y celebraba una comida festiva —«Yom Tov hayú osim» («Hacían un día festivo»)— alabando a Hashem porque no se había encontrado defecto en la descendencia de Aharón (Mishná Middot 5:4). En asuntos de destino nacional, Yehoshúa y los líderes de Israel se presentaban ante el Kóhen Gadol para consultar mediante el juicio de los Urim y Tumim delante de Hashem (Bamidbar 27:21). Solo un rey, el Av Beit Din o alguien necesario para el público podía consultar, hablando en voz baja y formulando una sola pregunta por vez; las doce piedras del Joshen contenían las veintidós letras hebreas y respondían mediante letras que sobresalían hacia afuera (Rambam) o resplandecían brillantemente (Rambán), interpretadas por el Kóhen Gadol mediante Rúaj HaKódesh (Mishná Yomá 7:5; Bavli Yomá 73a–b). Aunque los Urim y Tumim figuraban entre las cinco cosas ausentes en Bayit Shení, el Kóhen Gadol seguía llevando el Joshen para completar sus ocho vestiduras (Bavli Yomá 21b; Rambam, Hiljot Klei HaMikdash 10:10–12 y Bi’at HaMikdash 6:11).',
  },
  mechusrei_kapparah_rite: {
    title: 'Mejusrei Kapará y Korbán Olé VeYored',
    dimension: 'Yolédet (40/80 días) · Zav y Zavá (2 aves) · Olé VeYored de 3 niveles (cordera / 2 aves / harina sin aceite ni levoná) · Shofarot #3 y #4',
    summary: 'Tres categorías de personas anteriormente tamei, además del Metzorá, completaban su purificación en Sháar Nikanor como Mejusrei Kapará («quienes carecen de expiación»): la Yolédet (madre recién dada a luz), tras cuarenta días por un varón u ochenta por una niña, trae una cordera de un año como Olá y un ave como Jatat —o dos aves (kinim) si es de medios modestos— antes de entrar al Santuario o comer Kodashim (Vayikrá 12:1–8; Mishná Keritot 2:1). El Zav y la Zavá, tras siete días limpios e inmersión (en agua viva de manantial para el Zav), traen dos tórtolas o pichones: una Jatat HaOf abajo en la esquina suroeste y una Olat HaOf arriba en la esquina sureste (Vayikrá 15:13–15, 28–30; Rambam, Hiljot Mejusrei Kapará 1:3–5, 2:1–6). Por separado, el Korbán Olé VeYored ajusta la expiación por Tumat Mikdash VeKodashav, Shevuat HaEdut y Shevuat Bitui a los medios del oferente: una cordera o cabra para quien tiene recursos, dos aves para medios modestos, o una décima de efá de Minjat Joté de flor de harina sin aceite ni incienso para el indigente (Vayikrá 5:1–13; Mishná Keritot 2:4). Las donaciones para parejas de aves se depositaban en los Shofarot #3 (Kinim) y #4 (Gozelei Olá), supervisados por Petajiá, conforme a las leyes halájicas que mantienen separadas las aves de Jatat de las aves de Olá (Mishná Shekalim 5:1, 6:5; Mishná Kinim 1:1–4).',
  },
  nesachim_chosamos_rite: {
    title: 'Minjat Nesajim, Jotamot y Hotza’at HaDeshen',
    dimension: '4 sellos Jotamot (5 según ben Azai) · Toro 3/½ · Carnero 2/⅓ · Cordero 1/¼ Hin · retiro del Tapúaj y encalado con paño de lino',
    summary: 'Toda ofrenda animal de Olá y Shelamim va acompañada de su Minjat Nesajim —flor de harina mezclada con aceite de oliva quemada íntegramente sobre el altar, y vino vertido en el Sefel oriental de plata en el cuerno suroeste hacia los Shitín (Bamidbar 15:1–16; Bavli Suká 49a). Dos funcionarios designados administraban el sistema: Yojanán (Memuné al HaJotamot) vendía fichas selladas inscritas con Éguel (toro), Zajar (carnero), Guedí (cordero) y Joté (aceite del Metzorá) —o cinco fichas según ben Azai (Mishná Shekalim 5:3–4)—, y Ajiá (Memuné al HaNesajim) las canjeaba en Lishkat HaShemanim usando medidas calibradas para secos y líquidos: 3 isarón / ½ hin (toro), 2 / ⅓ (carnero) y 1 / ¼ (cordero), con la disputa tanaítica entre medidas colmadas (Gadush) y enrasadas (Majuk) (Mishná Menajot 9:1–5). Sobre el altar mismo, la ceniza acumulada en el montículo central Tapúaj era trasladada periódicamente fuera de Jerusalén a Beit HaDeshen por Kohanim vestidos con prendas sagradas de lino desgastadas (Vayikrá 6:4; Mishná Tamid 2:2; Bavli Yomá 23b, registrando la discrepancia entre Rashi y el Rambam respecto de dichas vestiduras), y el altar se encalaba dos veces al año antes de Pésaj y Sukot con un paño de lino en lugar de una llana de hierro (Mishná Middot 3:4).',
  },
  arachin_bedek_habayis_rite: {
    title: 'Arajín, Hekdesh y Bedek HaBayit',
    dimension: 'Tasaciones Érej según edad · avalúo por 3 o 10 jueces · Lishkat Jashaím y HaKeilim · cajas cerradas de reparación del Devir (Teivot)',
    summary: 'Más allá de las ofrendas diarias y festivas, la Torá instituyó votos sagrados y la administración del mantenimiento del Templo centrada en sus patios. Bajo Arajín (votos de tasación fija), el donante abonaba un monto en shekalim según edad y sexo fijado directamente en Vayikrá 27:1–8, con la evaluación Heseg Yad que permitía a un votante empobrecido pagar conforme a sus medios reales (Mishná Arajín 1:1, 4:1–2). Los bienes consagrados (Hekdesh) eran tasados para su rescate por tres jueces en el caso de bienes muebles o por diez jueces (incluido un Kóhen) para tierras o personas, añadiendo una quinta parte (Jómesh) cuando el propio dueño rescataba su bien (Vayikrá 27:13–19; Mishná Sanhedrín 1:3; Arajín 6:1). Dos salas humanitarias y de tesorería servían a Jerusalén: Lishkat Jashaím posibilitaba la caridad anónima para el sostén digno de familias empobrecidas, y Lishkat HaKeilim recibía utensilios donados que los Guizbarim clasificaban cada treinta días para uso del Templo o mantenimiento Bedek HaBayit (Mishná Shekalim 5:6). Cuando se requerían reparaciones dentro del Kodesh HaKodashim, se hacía descender a los obreros por las aberturas superiores Lulín dentro de cajas de madera cerradas (Teivot) abiertas únicamente hacia el muro en reparación, para que no miraran innecesariamente hacia el Santuario más recóndito (Melajim II 12:5–17; Mishná Middot 4:5; Rambam, Hiljot Beit HaBejirá 7:23).',
  },
  ramchal_master_plan_334: {
    title: 'Plano maestro del Ramjal · envolvente de 334 × 329 y patio de 317 × 312',
    dimension: 'Envolvente exterior de 334 × 329 amot · patio de 317 × 312 amot · margen trasero de 11 amot · puertas de 50 amot · Eilim de 60 amot',
    summary: 'En Mishkanei Elyón, Rabí Moshé Jaim Luzzatto (Ramjal) deduce un plano maestro compacto y asimétrico para el Tercer Beit HaMikdash que difiere estructuralmente del cuadrado estándar de 500 × 500 amot de la Mishná Middot 2:1 y de los comentaristas clásicos sobre Yejezkel 40–42. Midiendo dentro del límite de 500 cañas (3,000 amot) de Har HaBayit (Yejezkel 42:15–20), el Ramjal sitúa el Soreg y el Jeil fuera de un patio exterior de 317 amot de este a oeste por 312 amot de norte a sur, dando una envolvente estructural de 334 × 329 amot una vez incluido el espesor de sus muros perimetrales (Mishkanei Elyón 1:1–1:9). A lo largo de los muros oriental, septentrional y meridional se alzan casas de puertas de cincuenta amot de altura flanqueadas por pares de pilares Eilim de sesenta amot tallados con palmeras, con la galería elevada Ritzpá al mismo nivel que los pórticos de las puertas y las Lishkot HaKodesh de tres pisos apoyadas sobre pilares Atikim empotrados en el muro (Mishkanei Elyón 1:4–1:9, 2:2–2:5). En lugar de situar un Binyán Ajorai occidental independiente detrás del Santuario, el Ramjal deja un margen abierto de once amot directamente detrás del muro occidental de la Casa, haciendo eco de las once amot detrás de Beit HaKapóret en la Mishná Middot 5:1.',
  },
  machaneh_yisrael_degalim: {
    title: 'Majané Israel · doce tribus alrededor del Mishkán',
    dimension: '4 Degalim × 3 tribus · 603.550 hombres · a 2.000 amot del centro del patio',
    summary: 'La Torá asigna a cada tribu su lado: Yehudá, Yisajar y Zevulún al este; Reuvén, Shimón y Gad al sur; Efrayim, Menashé y Binyamín al oeste; Dan, Asher y Naftalí al norte. Rashi las sitúa a dos mil amot, para que pudieran llegar al Mishkán en Shabat. El modelo las mide desde el centro del patio del Mishkán. Por eso las tiendas más cercanas están a unas 1.950 a 1.975 amot del borde del patio, y a unas 1.965 a 2.035 amot del Arón (Yehoshúa 3:4). Los lados, los estandartes y la distancia proceden de las fuentes. El número de tiendas, las avenidas, los fogones y los corrales son una estimación. Detrás de las primeras tiendas, un patio familiar representa a unos 3.000 hombres del censo, de modo que una tribu mayor tiene más patios.',
  },
  machaneh_leviyah_clans: {
    title: 'Majané Leviyá · las familias alrededor del patio',
    dimension: 'Guershón 7.500 · Kehat 8.600 · Merarí 6.200',
    summary: 'Los Leviim acampaban entre el Mishkán y las tribus. Moshé, Aharón y sus hijos estaban al este, Kehat al sur, Guershón al oeste y Merarí al norte. La Torá nombra también sus familias: Livní y Shimí de Guershón; Amram, Yitzhar, Jevrón y Uziel de Kehat; Majlí y Mushí de Merarí. Los lados y los nombres son explícitos. Las tiendas añadidas siguen el censo, una tienda por cada 240 Leviim aproximadamente: 31 para Guershón, 36 para Kehat y 26 para Merarí (Bamidbar 3:22, 28, 34). Su número, su orden por familias, las sendas y los fogones son una estimación.',
  },
  shiloh_gate_eli_yad: {
    title: 'La puerta de Shiló · el asiento de Elí junto al camino',
    summary: 'Cuando el Arón salió a la guerra, Elí estaba sentado en su asiento junto al camino y vigilaba. Al oír que el Arón había sido tomado, cayó de espaldas del asiento, al lado de la puerta. El modelo muestra una puerta con dos cámaras a cada lado del camino, bancos para los ancianos y un asiento sin respaldo al borde del camino. La puerta, el camino y el asiento están en los versículos. Las cámaras, los bancos y el lugar exacto son una reconstrucción.',
  },
  shiloh_town_estimated: {
    title: 'Tel Shiló · casas, silos y prensas · Contexto arqueológico',
    summary: 'Las excavaciones de Tel Shiló hallaron la gran muralla con habitaciones de almacenaje a su lado, los edificios con pilares del Área C con sus grandes tinajas, y silos revestidos de piedra. Entre ellos, el modelo llena las laderas con casas de cuatro habitaciones, prensas de aceitunas y tiendas para quienes subían a las festividades. La casa de cuatro habitaciones es bien conocida en otras poblaciones israelitas de las montañas de aquella época. El número de casas, su lugar y las prensas son aquí una estimación, y son más sencillas en el modelo.',
  },
  rishon_beis_yaar_halevanon: {
    title: 'El barrio real de Shlomó · Beit Yaar HaLevanón y la sala del trono',
    dimension: 'Beit Yaar HaLevanón 100 × 50 × 30 amot · sala de los pilares 50 × 30',
    summary: 'Shlomó construyó su casa en trece años. El edificio más grande era Beit Yaar HaLevanón: cien amot de largo, cincuenta de ancho y treinta de alto, sobre cuatro hileras de pilares de cedro, con cuarenta y cinco vigas encima. El modelo lo muestra en su medida completa. Muestra también la sala de los pilares, la sala del trono donde juzgaba y su propia casa. La casa de la hija del Faraón se nombra en el versículo y no está dibujada. Los patios tienen tres hiladas de piedra labrada y una de cedro. Los edificios y las medidas de dos de ellos son explícitos. Su lugar al sur de Har HaBayit, su orden, el número de pilares por hilera y su forma son una reconstrucción.',
  },
  rishon_mishneh_makhtesh: {
    title: 'El Mishné y el Majtesh · barrios de finales de la monarquía',
    summary: 'Juldá la profetisa vivía en el Mishné, en Yerushaláyim, y Tzefaniá oye un lamento desde el Mishné y llama a los habitantes del Majtesh, el lugar de los mercaderes. Los comentaristas explican ambos nombres de más de una manera. El Majtesh: Rashi y el Targum Yonatán lo entienden como el valle de Kidrón (Najal Kidrón). Ibn Ezra lo entiende como una calle de mercaderes en Yerushaláyim, y el Radak como un lugar profundo en Yerushaláyim. El modelo sigue a estos dos y coloca una callejuela con puestos en el profundo valle central. El Mishné: el Targum, la primera lectura de Rashi y el Radak explican que Juldá se sentaba en una casa de estudio, y en Tzefaniá Rashi lo entiende como la Puerta de las Aves. La segunda lectura de Rashi es un lugar «entre las dos murallas». Es la que muestra el modelo, en la Colina Occidental, dentro del trazado de la Muralla Ancha. Los nombres están en los versículos. Las calles, las casas de cuatro habitaciones y los puestos son una estimación.',
  },
  ezra_nechemyah_gates: {
    title: 'La muralla de Nejemiá · sus puertas y torres en orden',
    dimension: 'Construida en 52 días',
    summary: 'Nejemiá enumera quiénes repararon cada parte de la muralla y nombra en orden sus puertas y torres: la Puerta de las Ovejas, las torres de Meá y Jananel, la Puerta de los Peces, la Puerta Vieja, la Torre de los Hornos (Migdal HaTanurim), la Puerta del Valle, la Puerta de la Basura, la Puerta de la Fuente, la Puerta de las Aguas, la Puerta de los Caballos y la Puerta del Mifkad. El modelo coloca una torre o una puerta para cada uno de estos doce nombres a lo largo de la estrecha muralla de los exiliados que regresaron. Desde la Puerta del Valle, los constructores repararon mil amot de muralla hasta la Puerta de la Basura (3:13); en el modelo, esa muralla mide 480 m, mil amot de 48 cm. Nejemiá nombra otros puntos, que no están dibujados: la torre saliente (HaMigdal HaYotzé, 3:25–27), la Puerta del Este (3:29), la Puerta de Efrayim (8:16, 12:39) y la Puerta de la Guardia (12:39). Los nombres y su orden son explícitos. Los lugares a lo largo de la línea y la forma de las torres son una estimación.',
  },
  ezra_city_wide_few_people: {
    title: 'Una ciudad amplia con poca gente · Yerushaláyim de los exiliados que regresaron',
    summary: 'Nejemiá dice que la ciudad era amplia y grande, que la gente en ella era poca y que no había casas construidas. Por eso el modelo muestra solo unas pocas casas pequeñas, juntas en Ir David y el Ofel, al lado de casas sin techo, muros rotos de la ciudad destruida y terreno abierto. Nejemiá todavía nombra la Muralla Ancha de la ciudad anterior, HaJomá HaRejavá, como punto de referencia (3:8, 12:38), y por eso su línea aparece en el modelo como una muralla rota en parte. La imagen procede del versículo. El número de casas y su lugar son una estimación. También son pocos los hallazgos de esta época en la colina oriental.',
  },
  sheni_yerushalayim_houses: {
    title: 'Yerushaláyim en su belleza · casas, calles y huéspedes',
    dimension: '394 tribunales, y otras tantas sinagogas y casas de estudio',
    summary: 'Los Sabios dicen que quien no vio Yerushaláyim en su belleza nunca vio una ciudad hermosa. Hablan de cientos de tribunales, sinagogas y casas de estudio, de mercados que se barrían cada día, y de casas que no se alquilaban a quienes subían a las festividades, porque Yerushaláyim pertenece a todas las tribus. El modelo llena los barrios entre las casas excavadas con casas de patio, mikvaot y puestos. Ningún techo, cornisa o balcón sobresale un tefaj sobre una calle, por la tumá que transmite una cubierta, y no hay árboles dentro de las murallas (Bava Kamá 82b; Rambam, Beit HaBejirá 7:14). El barrio norte, Bezeta, se añadió tarde a la ciudad. Los Sabios hablan de un terreno exterior que se añadió sin su santidad plena, shtei bitzín (Shevuot 16a). La Guemará lo sitúa en Har HaMishjá, y cualquier relación con Bezeta es objeto de debate. La vida de la ciudad procede de las fuentes. Los lugares, los planos y el número de estas casas son una estimación.',
  },
  city_estimated_infill: {
    title: 'Casas y muros estimados · cómo leer la ciudad · Contexto arqueológico',
    summary: 'Solo se ha excavado una pequeña parte de cada ciudad antigua. El modelo llena los espacios entre los lugares conocidos con casas, terrazas y líneas de muralla estimadas, para que se vea el tamaño de la ciudad. Estas partes son más pálidas y sencillas, con menos detalles que los lugares atestiguados por una fuente o una excavación. Sus calles siguen la pendiente del terreno. Ninguna de estas casas señala un hallazgo, y ninguna puede usarse como prueba.',
  },
  arad_ostracon_18_beis_hashem: {
    title: 'Tel Arad · óstracon 18 («Casa de Hashem») y nombres sacerdotales · Contexto arqueológico',
    dimension: 'IMJ 1972-121 · archivo de la fortaleza del Estrato VI (c. 600 a. e. c.)',
    summary: 'Excavado por Yohanan Aharoni (1962–1967) en la fortaleza judaíta del Estrato VI de Tel Arad y expuesto en el Museo de Israel (IMJ 1972-121), el óstracon 18 es una carta en tinta dirigida al intendente Eliashiv. Su última línea menciona a una persona que se encuentra en la «Casa de Hashem» (expresado aquí con reverencia, sin escribir el Nombre de Cuatro Letras). Se la reconoce ampliamente como la única mención epigráfica hebrea indiscutida del Beit HaMikdash de Jerusalén en la época del Primer Templo. Otros óstraca de Arad nombran también familias sacerdotales y levíticas (Pashjur, Meremot, Bnei Kóraj). En Tel Arad había además un pequeño santuario local, enterrado intencionadamente bajo tierra: una bamá provincial no autorizada, abolida con las reformas de Jizkiyahu (II Melajim 18:4), y nunca un modelo halájico del Templo.',
    reconciliation: 'Respeta estrictamente la distinción entre el Santuario central de Jerusalén y la bamá de Arad, desmantelada y enterrada, que está excluida de las imágenes 3D.',
  },
  jerusalem_assyrian_tribute_sherd_2025: {
    title: 'Ciudad de David · fragmento cuneiforme de tributo asirio (oct. 2025) · Contexto arqueológico',
    dimension: 'Fragmento de arcilla de ~2.5 cm importado de la cuenca del Tigris',
    summary: 'En octubre de 2025, la Autoridad de Antigüedades de Israel y la expedición de la Ciudad de David (Ayala Zilberstein, Filip Vukosavović y Peter Zilberg) anunciaron un diminuto fragmento de ~2.5 cm de una tablilla cuneiforme acadia, recuperado en relleno cribado con agua de la zona del Ófel y Har HaBayit. El análisis petrográfico situó el origen de su arcilla en la cuenca del Tigris, en Asiria, lo que confirma que se trata de auténtica correspondencia imperial. Las líneas conservadas reclaman un tributo real atrasado, pagadero para «el primero de Av», y mencionan a un oficial de carros. Recuerdan de forma notable las presiones tributarias asirias descritas en II Melajim 18:7 y 14–16.',
    reconciliation: 'Se anunció hace poco, en octubre de 2025. Como el nombre del rey de Judá está roto, la reclamación podría referirse a Jizkiyahu, a Menashé o a Amón.',
  },
  royal_steward_silwan_adoniyahu: {
    title: 'Dintel del «Mayordomo Real» en Silwán y bula de Adoniyahu · Contexto arqueológico',
    dimension: 'Dintel BM 125205: 132–160 × 52 cm · bula de 2019/2022',
    summary: 'Dos objetos inscritos ilustran el alto título cortesano del Primer Templo Asher Al HaBáyit (mayordomo real, encargado del palacio): (1) la monumental inscripción del dintel de una tumba monolítica de Silwán, en el Museo Británico (BM 125205; ~132–160 × 52 cm, siglos VIII–VII a. e. c.), que termina en […]yahu Asher Al HaBáyit y suele comentarse junto con Yeshayahu 22:15–16, donde se reprende a Shevná por su ostentosa tumba tallada en la roca; y (2) la bula de arcilla publicada en 2019/2022, procedente del cribado de la zona del Muro Occidental y el Arco de Robinson, que nombra a לאדניהו אשר על הבית.',
    reconciliation: 'Como las letras iniciales del dintel de Silwán están dañadas, identificar a su dueño con Shevná sigue siendo una propuesta atractiva y no una prueba epigráfica. Las tumbas de Silwán se citan solo como contexto histórico.',
  },
  first_temple_judean_weights_pack: {
    title: 'Pesas de piedra de Judá del Primer Templo · 2-shékel, pim, nésef y «2-guerá fraudulenta» · Contexto arqueológico',
    dimension: '2-shékel: 23.0 g · pim: 7.6–7.8 g · nésef: 9.4–10.5 g · 2-guerá fraudulenta: 3.61 g',
    summary: 'Las pesas abovedadas de piedra caliza recuperadas en Jerusalén ilustran tanto un comercio normalizado como infracciones reales de la ética de la Torá: la pesa de 2 shékels hallada en 2020 en la explanada del Muro Occidental (23.0 g, que fija ~11.5 g por shékel); el pim (2/3 de shékel, ~7.6–7.8 g), que aclara la oscura tarifa de I Shmuel 13:21; el nésef (5/6 de shékel, ~9.4–10.5 g); y la pesa «fraudulenta de 2 guerá» de Eli Shukron, de 2020–2021 (14 × 12 mm), marcada como 2 guerá (~0.94 g) pero con un peso real de 3.61 g. Es casi cuatro veces la masa indicada, y recuerda la estricta prohibición de la Torá de usar pesas engañosas (even vaáven, Devarim 25:13–16).',
    reconciliation: 'Muestra los patrones de peso históricos y sus abusos en el comercio de finales del Primer Templo. Las definiciones halájicas de peso para el medio shékel del Templo siguen a la Torá y a Jazal.',
  },
  givati_ivory_inlays_vanilla_wine: {
    title: 'Edificio 100 de Guivatí · incrustaciones de marfil de elefante y vino especiado con vainilla · Contexto arqueológico',
    dimension: '~1500 fragmentos de marfil (placas de 5 × 5 × 0.5 cm) · jarras de vino selladas con roseta',
    summary: 'Las excavaciones de la IAA y la Universidad de Tel Aviv (Yuval Gadot y Yiftah Shalev) en el Edificio 100 de Guivatí, destruido en 586 a. e. c., revelaron dos notables hallazgos de lujo: (1) en septiembre de 2022, unos 1500 diminutos fragmentos de incrustaciones de marfil de elefante para muebles, que formaban placas de ~5 × 5 × 0.5 cm talladas con rosetas, flores de loto y palmeras. Son los primeros descubiertos en Jerusalén y recuerdan el mobiliario real de marfil (I Melajim 10:18; Amós 6:4); y (2) en marzo de 2022 (PLOS ONE, Arie et al.), un análisis de residuos orgánicos que reveló marcadores de vainillina, propios de un vino especiado con vainilla, en jarras reales selladas con roseta. Esto apunta a un comercio de especias de lujo a larga distancia a finales de la Edad del Hierro.',
    reconciliation: 'El vino especiado con vainilla ilustra únicamente el lujo doméstico real. Las libaciones de vino halájicas del Templo (Nesajim) deben ser de vino puro de uva, sin especias añadidas.',
  },
  city_of_david_uzziah_earthquake: {
    title: 'Ciudad de David · destrucción sísmica del siglo VIII a. e. c. (Amós 1:1) · Contexto arqueológico',
    dimension: 'Cerámica aplastada in situ del siglo VIII a. e. c. · sin ceniza ni armas · PNAS 2024 ¹⁴C',
    summary: 'En agosto de 2021, Joe Uziel y Ortal Chalaf, de la IAA, dieron a conocer unos muros derrumbados en la ladera oriental de la Ciudad de David que sellaban cerámica doméstica del siglo VIII a. e. c., aplastada en su lugar, SIN ceniza de incendio y SIN armas. Son las señales clásicas de un derrumbe sísmico y concuerdan con el gran terremoto del reinado del rey Uziyahu (Amós 1:1; Zejariá 14:5). Un estudio de radiocarbono publicado en PNAS en 2024 (Boaretto, Regev et al.) precisó la cronología regional de los estratos del siglo VIII en toda Jerusalén.',
    reconciliation: 'Aporta sólidas pruebas materiales de un evento sísmico en Jerusalén en el siglo VIII, pero señala que no puede suponerse que todos los derrumbes localizados fueran simultáneos.',
  },
  babylonian_siege_586_synchronisms: {
    title: 'Asedio de 586 a. e. c., sincronismos reales y exclusiones del Art. II · Contexto arqueológico',
    dimension: 'Torre israelita 8.2 m · BM 21946 (2 de Adar, 597 a. e. c.) · VAT 16378 · BM 91032',
    summary: 'Varios testimonios excavados coinciden en enmarcar el último siglo del Primer Templo: la torre israelita de 8.2 m de Najmán Avigad (Barrio Judío), con su suelo quemado y sus puntas de flecha escitas, junto a la capa de ceniza hallada en 2019 en el monte Sión (II Melajim 25); las cartas III, IV y VI de Lakish (Yirmiyahu 34:7, 38:4); la Crónica Babilónica BM 21946, que fija la primera captura por Nebujadnetzar el 2 de Adar de 597 a. e. c.; la tablilla de raciones de Yehoyajín VAT 16378; el Prisma Taylor de Sanjeriv BM 91032 (701 a. e. c.); y la estela de Tel Dan, que nombra BYTDWD («Casa de David»). Según el Artículo II, la iconografía pagana o real alada se registra estrictamente en el texto y queda EXCLUIDA de las imágenes 3D: la bula de Jizkiyahu con sol alado y anj, las asas LMLK de dos o cuatro alas, el sello Sar HaIr con dos figuras, el sello de Yehoézer con genio alado de 2024 y la masebá/bamá de la Ciudad de David (‘Atiqot 116, enero de 2025). Las falsificaciones conocidas de procedencia desconocida —la «Granada de marfil», la «Inscripción de Yehoash», los óstraca Moussaieff, las bulas de Baruj/Yerajmeel sin procedencia y las supuestas lecturas de «Moshé» en Serabit el-Khadim— están estrictamente excluidas de este catálogo.',
    reconciliation: 'Separa estrictamente los sincronismos auténticos, excavados o de museo, de las exclusiones iconográficas del Artículo II, que constan solo en el texto (bula de Jizkiyahu, LMLK, Sar HaIr, sello alado de Yehoézer de 2024, bamá de la Ciudad de David de enero de 2025), y excluye del catálogo todas las falsificaciones de procedencia desconocida.',
  },
  cyrus_cylinder: {
    title: 'Cilindro de Ciro · Contexto arqueológico',
    dimension: 'Cilindro de arcilla cocida de ~22 × 10 cm · 539 a. e. c. (BM 90920)',
    summary: 'Descubierto en Babilonia en 1879 y conservado en el Museo Británico (BM 90920), este cilindro de fundación en cuneiforme acadio, emitido después de que Ciro II entrara en Babilonia en 539 a. e. c., declara una política real de repatriar a poblaciones desplazadas y restaurar sus santuarios regionales. Conviene ser honestos sobre su alcance: la inscripción invoca a Babilonia y a la deidad babilónica local Marduk, y NO nombra Judea, Jerusalén ni el Beit HaMikdash. Sirve únicamente como contexto comparativo de política imperial, junto al decreto recogido en Ezra 1:1–4 y 6:3–5.',
    reconciliation: 'El cilindro corrobora que los decretos aqueménidas de restauración son verosímiles, sin pretender ser una copia del edicto específico sobre Jerusalén conservado en Ezra 6.',
  },
  nehemiah_wall_northern_tower: {
    title: 'Muralla de Nejemiá y torre norte (área G) · Contexto arqueológico',
    dimension: 'Tramo de muralla de ~30 m · hasta ~5 m de ancho · Torre Norte',
    summary: 'En las excavaciones de 2007–2008 en el Área G de la Ciudad de David, Eilat Mazar descubrió un tramo de fortificación de ~30 m, de hasta ~5 m de grosor, adosado a la Torre Norte sobre la ladera del Cedrón. Lo identificó con la muralla de mediados del siglo V a. e. c. que reconstruyó Nejemiá (Nejemiá 3:15–27, 6:15). La datación académica sigue en activo debate: Israel Finkelstein (JSOT 2008) propuso una construcción jashmonaíta y defendió que el asentamiento de época persa era más pequeño. Nota solo de texto: el sello «Shlomit», descubierto cerca en 2008, lleva un motivo babilónico de altar lunar de Sin y está estrictamente excluido de las imágenes 3D por nuestra política anicónica y antipagana.',
    reconciliation: 'Como los excavadores y los estudiosos debaten entre una datación persa y una jashmonaíta, la atribución de la muralla se señala como contexto arqueológico tentativo. El sello Shlomit de 2008, hallado cerca y con iconografía de un altar pagano, se menciona solo en el texto.',
  },
  givati_persian_yehud: {
    title: 'Estratos persas de Yehud en Guivatí · Contexto arqueológico',
    dimension: 'Estratos administrativos de los siglos V–IV a. e. c. · cerámica ática y sellos de Yehud',
    summary: 'Las excavaciones dirigidas por Yiftah Shalev y Yuval Gadot (Autoridad de Antigüedades de Israel y Universidad de Tel Aviv, 2018–2025) en el estacionamiento de Guivatí revelaron estratos administrativos de Yehud de época persa, con cerámica fina ática importada, asas de jarra selladas con «Yehud» y arquitectura cívica en la ladera del Tiropeón. Ilustran la recuperación administrativa de Jerusalén tras el exilio (Ezra 2; Nejemiá 7:4, 11:1–2). Nota solo de texto: un pequeño fragmento de recipiente cerámico de 2019 que representa la figura extranjera de Bes se documenta estrictamente en el texto y está excluido de todas las imágenes 3D.',
    reconciliation: 'La cultura material ilustra una administración modesta pero activa en época persa. El fragmento cerámico de Bes de 2019 se omite estrictamente de las imágenes 3D.',
  },
  yehud_yrslm_stamp_impressions: {
    title: 'Impresiones de sello de Yehud y Yrslm · Contexto arqueológico',
    dimension: '582+ sellos de Yehud (corpus) · sellos jashmonaítas ירשלם con estrella de 5 puntas',
    summary: 'Oded Lipschits y David S. Vanderhooft catalogaron 582+ impresiones de sello de Yehud en asas de jarra, desde finales del siglo VI hasta el siglo II a. e. c., en toda la provincia persa de Yehud. Las excavaciones de la IAA en Mordot Arnona de 2020–2023 ampliaron considerablemente el corpus (más de 120 impresiones de Yehud y reales anteriores). Para la época jashmonaíta, en el siglo II a. e. c., Efrat Bocher y Oded Lipschits documentaron ~100 sellos con una estrella de cinco puntas y la inscripción ירשלם (Yrslm) entre los rayos, que marcan la transición a una fiscalidad soberana de Jerusalén y a la administración de la época del Templo.',
  },
  yehud_silver_coins: {
    title: 'Monedas fraccionarias de plata de Yehud (solo texto) · Contexto arqueológico',
    dimension: '7–9 mm · fracciones de plata de 0.17–0.58 g · siglos IV–III a. e. c.',
    summary: 'Catalogadas por Haim Gitler, Catharine Lorber y Jean-Philippe Fontanille (2023), las diminutas monedas fraccionarias de plata de Yehud, de época persa y comienzos de la helenística (7–9 mm, 0.17–0.58 g), llevan inscripciones paleohebreas como יהד (Yehud), יוחנן הכהן (Yojanán HaKohén) y יחזקיה הפחה (Yejizkiyá el Gobernador). SOLO TEXTO: no se representan modelos 3D ni imágenes de estas monedas, porque sus cuños imitan los búhos atenienses, cabezas humanas de frente y linces alados, que quedan estrictamente fuera de la iconografía visual permitida del Templo.',
    reconciliation: 'Aquí se documentan, solo en el texto, únicamente los títulos epigráficos (Yojanán HaKohén, Yejizkiyá HaPejá). Los motivos figurativos tomados del mundo helenístico y ateniense están estrictamente excluidos de las escenas visuales.',
  },
  ramat_rachel_persian_garden: {
    title: 'Jardín persa de Ramat Rajel y polen de etrog · Contexto arqueológico',
    dimension: '372 sellos de Yehud (~57.5% del corpus) · enlucido de jardín de los siglos V–IV a. e. c.',
    summary: 'Las excavaciones conjuntas de Oded Lipschits, Yuval Gadot y Manfred Oeming en Ramat Rajel (identificada comúnmente con Beit HaKérem, Nejemiá 3:14) recuperaron 372 impresiones de sello de Yehud (~57.5% del corpus clásico), lo que la señala como una finca administrativa principal de época persa. En 2013, Dafna Langgut, especialista en arqueobotánica, extrajo polen fosilizado del enlucido hidráulico de un jardín de los siglos V–IV a. e. c. e identificó el testimonio arqueológico más antiguo conocido del etrog (Citrus medica) en Eretz Yisrael, junto con cedro del Líbano y plantas ornamentales de huerto.',
  },
  elephantine_wadi_daliyeh_papyri: {
    title: 'Papiros de Elefantina y Wadi Daliyeh · Contexto arqueológico',
    dimension: 'AP 30–32 (25 de noviembre de 407 a. e. c.; P. Berlin 13495) · bula WD 22',
    summary: 'Las cartas arameas AP 30–32 de Elefantina, en Egipto (fechadas el 25 de noviembre de 407 a. e. c.; P. Berlin 13495), se dirigen a Bagohi, gobernador de Yehud. Informan de que una petición anterior, enviada a Yojanán, el Kóhen Gadol en Jerusalén, y a los hijos de Sanbalat (Delayá y Shelemyá), no recibió respuesta. Esto confirma un punto decisivo: Yojanán SE NEGÓ a respaldar el santuario no autorizado y contrario a la halajá en Egipto. Un testimonio epigráfico paralelo de Wadi Daliyeh es la bula WD 22, que dice [לדל]יהו בן [סנ]אבלט («[perteneciente a Dela]yahu hijo de [San]balat»). Nota solo de texto: las bulas de sellos figurativos de la mitología griega halladas en Wadi Daliyeh están estrictamente excluidas de las imágenes 3D.',
    reconciliation: 'La colonia de Elefantina no seguía la norma halájica (la ley del santuario central de Devarim 12). Sus cartas importan estrictamente como testimonio externo del nombre de Yojanán y de la negativa de Jerusalén a aprobar un altar rival.',
  },
  mattityahu_antigonus_menorah_coin: {
    title: 'Moneda de Matityahu Antígono con la Menorah y el Shulján · Contexto arqueológico',
    dimension: '14–17 mm · prutá de bronce de 1.1–2.04 g · 40–37 a. e. c. (TJC 41 / Hendin 1168)',
    summary: 'Acuñada por el último gobernante jashmonaíta y Kóhen Gadol, Matityahu Antígono (40–37 a. e. c.), esta rara prutá de bronce (TJC 41 / Hendin 1168; 14–17 mm, 1.1–2.04 g) ofrece la representación más antigua conocida que muestra JUNTOS la Menorah de siete brazos y el Shulján con las pilas del Lejem HaPanim, con la inscripción מתתיה כהן גדול y una leyenda real en griego. Es estrictamente un testimonio arqueológico y NO un dictamen halájico sobre la curvatura de los brazos de la Menorah (cf. los brazos rectos y diagonales de Rashi y el Rambam frente a los brazos curvos de Ibn Ezra).',
    reconciliation: 'Un diminuto cuño de bronce de 15 mm no puede servir como plano preciso de la geometría de los brazos, la base trípode o la posición de las copas. Jazal y los Rishonim rigen todas las formas halájicas de los utensilios.',
  },
  kishle_hasmonean_first_wall_2025: {
    title: 'Primera muralla jashmonaíta en el Kishle (dic. 2025) · Contexto arqueológico',
    dimension: '>40 m de longitud × ~5 m de grosor · sillería almohadillada',
    summary: 'En diciembre de 2025, Amit Re’em y Marion Zindel, a cargo de la excavación de la Autoridad de Antigüedades de Israel, anunciaron un descubrimiento de gran importancia bajo el recinto del Kishle, en la Torre de David: un tramo de >40 m de longitud y ~5 m de grosor de la Primera Muralla jashmonaíta, construido con sillares almohadillados y arrasado de forma sistemática hasta un nivel uniforme en la Antigüedad. Los estudiosos relacionan ese desmantelamiento deliberado con el acuerdo que puso fin al asedio entre Yojanán Hircano I y Antíoco VII Sidetes (Josefo, Antigüedades 13.236–247, c. 134 a. e. c.) o con una nivelación posterior de Herodes.',
  },
  givati_seleucid_acra_chanukah: {
    title: 'Acra seléucida y tejas de Guivatí (Jánuca) · Contexto arqueológico',
    dimension: 'Bastión y glacis de ~4 × 20 m · las tejas de cerámica griegas más antiguas de Eretz Yisrael',
    summary: 'En 2015, Doron Ben-Ami y Yana Tchekhanovets, de la IAA, descubrieron en el estacionamiento de Guivatí una enorme fortificación seléucida (base de torre de ~4 × 20 m, glacis, puntas de flecha de bronce, proyectiles de honda de plomo y asas rodias selladas). La identificaron con la fortaleza del Acra de Antíoco IV Epífanes, desmantelada por los Jashmonaim (Meguilat Taanit, 23 de Iyar). En diciembre de 2023 se dieron a conocer 16 fragmentos de tejas de cerámica de estilo griego, las más antiguas conocidas en Eretz Yisrael, asociadas a esa guarnición. Nota solo de texto: los proyectiles de honda con tridentes de Poseidón y las monedas seléucidas con deidades están excluidos de las imágenes 3D.',
  },
  hasmonean_mount_baris_aqueduct: {
    title: 'Monte jashmonaíta, Baris y acueducto septentrional · Contexto arqueológico',
    dimension: 'Acueducto tallado en la roca de ~80 m · fortaleza Baris al NO · costura de junta recta al SE',
    summary: 'Las fases arquitectónicas preherodianas muestran una ampliación jashmonaíta de la explanada de Har HaBayit hacia el sur, que se une a la sillería posterior de Herodes en la «Junta Recta» del muro oriental (véase también eastern_wall_straight_joint, ~32 m al norte de la esquina SE). En la cresta noroeste se alzaba la fortaleza jashmonaíta conocida como Baris / HaBirá (Nejemiá 2:8; Mishná Middot 1:9), predecesora de la Antonia de Herodes. Bajo el borde occidental y septentrional, Dan Bahat documentó un acueducto jashmonaíta de ~80 m tallado en la roca, que llevaba al recinto y quedó cortado cuando Herodes construyó su muro de contención norte ampliado.',
    reconciliation: 'Vinculado con eastern_wall_straight_joint. La ampliación jashmonaíta y la Baris son fases arqueológicas del recinto de contención y nunca prevalecen sobre el cuadrado halájico de 500 × 500 amot.',
  },
  hasmonean_jerusalem_jasons_mikvaos: {
    title: 'Torre jashmonaíta, tumba de Jasón, mikvaot y tesoro · Contexto arqueológico',
    dimension: '5 Menorot incisas · acueductos de ~300 m · ~160 monedas de Janeo (dic. 2024)',
    summary: 'Varios restos clave de la época jashmonaíta ilustran la Jerusalén del Segundo Templo: la torre jashmonaíta de Najmán Avigad en el Barrio Judío («Puerta del Medio»); la tumba de Jasón en Rejavia (c. 100–75 a. e. c.), con cinco esbozos incisos de la Menorah de siete brazos; los testimonios literarios y topográficos del palacio jashmonaíta que dominaba Har HaBayit; las mikvaot escalonadas y enlucidas más antiguas de Jerusalén (Área A) y Jericó, que documentan la difusión arquitectónica de los baños de piedra y enlucido, SIN afirmar que ese sea el origen de la tevilá de la Torá; los hallazgos de la IAA en Guivat HaMatos en 2023–2025 (~300 m de tramos de los acueductos Inferior y Superior); y el tesoro de ~160 monedas de Alejandro Janeo hallado en el valle del Jordán en diciembre de 2024.',
    reconciliation: 'Las primeras mikvaot enlucidas reflejan cuándo los judíos comenzaron a tallar en la roca piscinas de inmersión duraderas e impermeables, no el origen legal de la inmersión ritual. Los esbozos incisos de la tumba de Jasón son testimonios históricos, no dictámenes halájicos.',
  },
  qumran_temple_manuscript_witnesses: {
    title: 'Testimonios manuscritos no normativos de Qumrán · Contexto arqueológico',
    dimension: '4QMMT · 4Q320–330 Mishmarot · 11Q19 (~8.15 m) · 3Q15 (~2.4 m)',
    summary: 'Testimonios históricos estrictamente no normativos (nunca autoridades halájicas): 4QMMT confirma de forma independiente que los debates entre los Sabios y los saduceos que recogen Jazal ya existían en el Segundo Templo (Pará 3:7, sobre el tevul yom en la Pará Adumá; Yadayim 4:6–7, sobre los chorros vertidos, nitzok). Las listas de Mishmarot 4Q320–330 conservan los nombres de los turnos sacerdotales dentro de un calendario solar sectario de 364 días, que se aparta expresamente del Kidush HaJódesh halájico normativo. El Rollo del Templo (11Q19), de ~8.15 m, presenta un Templo ideal sectario, distinto del de Middot y del de Yejezkel. El Rollo de Cobre (3Q15), de ~2.4 m, enumera escondites subterráneos cuyo carácter histórico o legendario se debate.',
    reconciliation: 'Solo la Torá, Jazal y los Rishonim aceptados rigen el Santuario 3D, el calendario y la Avodá. Los rollos de Qumrán se citan únicamente como testimonios históricos que confirman la terminología y las disputas del Segundo Templo.',
  },
  mount_gerizim_hyrcanus_21_kislev: {
    title: 'Destrucción del monte Guerizim (21 de Kislev, solo texto) · Contexto arqueológico',
    dimension: 'Recinto de 96 × 98 m · 400+ inscripciones · arrasado c. 111–110 a. e. c.',
    summary: 'Las excavaciones de Yitzhak Magen en la cima del monte Guerizim, de 1982–2006, descubrieron un recinto sagrado samaritano de ~96 × 98 m, más de 400 inscripciones votivas en arameo, hebreo y griego, y una enorme capa de destrucción por fuego datada c. 111–110 a. e. c. Esto corrobora la campaña de Yojanán Hircano I que recoge Josefo (Antigüedades 13.254–256). Jazal conservan un «Día del monte Guerizim»: Meguilat Taanit lo sitúa el 21 de Kislev, mientras que la Baraitá de Bavli Yomá 69a lo sitúa el 25 de Tevet y lo explica por el encuentro de Shimón HaTzadik con Alejandro, no por Hircano. Los historiadores suelen relacionar ese día con la campaña de Hircano. SOLO TEXTO: no se representa ningún modelo arquitectónico ni imagen del lugar de culto rival.',
  },
  daka_leyah_seal: {
    title: 'Sello arameo de arcilla «Daká Le-Yah» · Contexto arqueológico',
    dimension: '~20 mm de diámetro · ficha o bula de arcilla · desagüe del Arco de Robinson',
    summary: 'Recuperado en diciembre de 2011 por Eli Shukron y Ronny Reich, de la IAA, en el canal principal de desagüe del Segundo Templo, cerca del Arco de Robinson, este sello o botón de arcilla arameo de ~20 mm lleva dos líneas que dicen דכא / ליה («Puro para Hashem»). Evoca con fuerza los cuatro Jotamot (sellos o fichas) del Templo, supervisados por Ajiyá y usados para retirar libaciones y ofrendas vegetales (Mishná Shekalim 5:1–4). Los estudiosos proponen con cautela dos lecturas: un sello que certificaba la pureza de los suministros para las ofrendas, o una ficha de compra del Templo pagada por adelantado.',
    reconciliation: 'Tanto si servía de sello de pureza como de ficha de libación pagada por adelantado, el objeto ilustra la administración del Templo, sin afirmar que sea uno de los cuatro sellos exactos nombrados en Shekalim 5:3.',
  },
  qorban_chalk_vessel: {
    title: 'Borde de recipiente de caliza con inscripción «Korbán» · Contexto arqueológico',
    dimension: 'Borde de piedra caliza blanda de 5.5 × 2.9 cm · IAA 1978-2323 (Museo de Israel)',
    summary: 'Hallado en la excavación de Benjamin Mazar de 1968 al sur de la esquina suroeste de Har HaBayit y expuesto en el Museo de Israel (IAA 1978-2323), este fragmento de borde de 5.5 × 2.9 cm pertenece a un recipiente de piedra caliza blanda torneado (que según Jazal no recibe tumá). Lleva incisa la palabra hebrea קרבן («ofrenda») sobre dos palomas invertidas. Ofrece un contexto vívido y tangible para las ofrendas de aves (Vayikrá 12; Mishná Kinim) y para la halajá de Jazal sobre los recipientes marcados expresamente como korbán (Tosefta Maaser Shení 5:1).',
  },
  nikanor_ossuary_inscription: {
    title: 'Inscripción del osario de Nikanor · Contexto arqueológico',
    dimension: 'Osario de piedra caliza de 78 × 28 × 31 cm · BM 126395 (monte Scopus, 1902)',
    summary: 'Descubierto en 1902 en una monumental tumba tallada en la roca en el monte Scopus y conservado hoy en el Museo Británico (BM 126395), este osario tallado de piedra caliza de 78 × 28 × 31 cm lleva una inscripción bilingüe: en griego recuerda «los huesos de los hijos de Nikanor el Alejandrino, que hizo las puertas», y en escritura hebrea cuadrada dice נקנר אלכסא («Nikanor Aleksa»). Ofrece un notable contexto epigráfico extrabíblico, junto a las famosas puertas de bronce de Sháar Nikanor traídas de Alejandría (Mishná Middot 2:3; Bavli Yomá 38a).',
  },
  givon_jar_handle: {
    title: 'Asa de tinaja de vino de Guivón · גבען גדר · Contexto arqueológico',
    dimension: 'Edad del Hierro II · siglos VIII–VII a. e. c. · fragmento del modelo de 7 × 3,4 cm',
    summary: 'La inscripción paleohebrea גבען גדר se lee de derecha a izquierda. La primera palabra nombra a Guivón. Las asas del relleno de la gran piscina que excavó James Pritchard en el-Yib (1956–1960) identifican el lugar con la Guivón bíblica. Se discute el sentido de גדר. Las tinajas son posteriores a la visita de Shlomó a la gran bamá. Se ha restituido la guímel inicial y se han tomado las medidas de otra asa del mismo relleno.',
  },
  first_temple_officials_bullae: {
    title: 'Dos funcionarios citados en Yirmiyahu · Contexto arqueológico',
    dimension: 'Impronta de Guemaryahu de 9,5 × 6,5 mm · bula de Yehujal de unos 10 mm de ancho',
    summary: 'Estas dos piezas de arcilla sellaban documentos en la Ciudad de David. Yigal Shiloh halló la impronta de Guemaryahu hijo de Shafán en la Casa de las Bulas en 1982. En 2005 Eilat Mazar halló la de Yehujal hijo de Shelemyahu hijo de Shoví. Los nombres y patronímicos coinciden con los de dos funcionarios de Yirmiyahu. El texto paleohebreo añade el nombre del abuelo de Yehujal.',
  },
  simon_builder_ossuary: {
    title: 'Osario de Shimón «Constructor del Santuario» · Contexto arqueológico',
    dimension: 'Osario de piedra caliza de 59 × 28 × 33 cm · IAA 1968-441 (Museo de Israel)',
    summary: 'Vassilios Tzaferis halló este osario de caliza en Guivat HaMivtar, Jerusalén, en 1968. Las inscripciones arameas en escritura cuadrada dicen סמונ בנה הכלה en la cara larga y סמונ / בנא הכלה en el extremo derecho. Ambas llaman a Shimón constructor del Santuario. Probablemente participó en las obras de Herodes. Se desconoce su función exacta.',
  },
  paris_akeson_pavement_stone: {
    title: 'Lápida de pavimento de Paris hijo de Akesón · Contexto arqueológico',
    dimension: 'Placa de piedra de 21 × 27 × 12 cm · 18/17 a. e. c. (Museo Hecht, IAA 1986-338)',
    summary: 'Recuperada en las excavaciones de Benjamin Mazar al sur de Har HaBayit y publicada por Benjamin Isaac (IEJ 1983; Museo Hecht, IAA 1986-338), esta placa de piedra caliza de 21 × 27 × 12 cm registra en griego la donación de un pavimento por «Paris hijo de Akesón, de Rodas». Está fechada expresamente en el vigésimo año de Herodes (18/17 a. e. c.), que coincide con el apogeo de la ampliación de Har HaBayit. Ilustra la filantropía de la diáspora en apoyo de los atrios y accesos (cf. Mishná Shekalim 4:2–4).',
  },
  theodotus_synagogue_inscription: {
    title: 'Inscripción de la sinagoga de Teódoto · Contexto arqueológico',
    dimension: 'Caliza de 75 × 41 cm · campo rebajado de 63 × 31 cm · Museo Rockefeller',
    summary: 'Raymond Weill encontró esta dedicatoria griega en la Ciudad de David en 1913–1914. Teódoto hijo de Vetenos, Kóhen y jefe de la sinagoga como su padre y su abuelo, la construyó para leer la Torá y enseñar las mitzvot. También dispuso un albergue, habitaciones e instalaciones de agua para viajeros del extranjero, entre ellos probablemente peregrinos. Es posible que hubiera mikvaot, aunque el griego no especifica su uso.',
  },
  caesarea_mishmaros_plaque: {
    title: 'Placa de mármol de las 24 Mishmarot en Cesarea · Contexto arqueológico',
    dimension: '3 fragmentos de mármol gris · ~2.4–2.5 cm de grosor · siglos III–IV e. c.',
    summary: 'Descubiertos por Michael Avi-Yonah en Cesarea Marítima en 1962 (Museo de Israel), tres fragmentos de mármol gris (~2.4–2.5 cm de grosor) pertenecen a una placa conmemorativa de sinagoga de los siglos III–IV e. c. Conserva la lista hebrea de los 24 turnos sacerdotales, las Mishmarot (Divrei HaYamim I 24; Bavli Taanit 27a), junto con las localidades de Galilea donde se asentaron tras el Jurbán y sus epítetos litúrgicos. Aunque se grabó después del 70 e. c., es un impresionante testimonio de la memoria perdurable de la rotación semanal del servicio en el Segundo Templo.',
  },
  great_revolt_shekels_2025_coin: {
    title: 'Shékels de la Gran Revuelta y moneda del Año Cuatro (2025) · Contexto arqueológico',
    dimension: 'Shékel 13.5–14.2 g · medio shékel 6.7–7.0 g · bronce del Año 4 (2025)',
    summary: 'Durante la Gran Revuelta (66–70 e. c.), la ceca de Jerusalén acuñó shékels de plata pura (שקל ישראל, 13.5–14.2 g, 22–22.5 mm) y medios shékels (חצי השקל, 6.7–7.0 g, 19–20 mm) con un cáliz, una rama con tres granadas y la leyenda «Jerusalén la Santa». En julio–agosto de 2025, la excavación del Centro Davidson de la IAA junto a Har HaBayit (Yuval Baruch, Filip Vukosavović y Esther Rakow-Mellet) publicó una moneda de bronce del Año Cuatro (69/70 e. c.) que dice לגאלת ציון («Por la redención de Sión»), con un lulav y dos etroguim. RESTRICCIÓN VISUAL: los medios shékels paganos de Tiro que representan a Melqart y un águila están estrictamente EXCLUIDOS de todos los modelos e imágenes 3D según el Art. II.',
    reconciliation: 'Visualmente solo se permite la acuñación anicónica de la revuelta judía (cáliz, granadas, lulav, etroguim). Los shékels de Tiro con la iconografía de Melqart y el águila están estrictamente excluidos.',
  },
  hananiah_jerusalem_column: {
    title: 'Tambor de columna de Jananiá «MiYerushalayim» · Contexto arqueológico',
    dimension: '~80 cm de alto × ~47.5 cm de diámetro · Binyanei HaUmá (IAA, 2018)',
    summary: 'Excavado en 2018 por Danit Levy, de la IAA, en Binyanei HaUmá (emplazamiento del barrio occidental de alfareros de Jerusalén), este tambor de columna de piedra caliza labrada de ~80 × 47.5 cm lleva una inscripción en escritura hebrea cuadrada aramea que dice חנניה בר דודלוס מירושלים («Jananiá hijo de Dodalos, de Jerusalén»). Es la inscripción en piedra más antigua conocida que conserva la grafía plena de Jerusalén, con yod. La zona de talleres extramuros concuerda de forma llamativa con la prohibición halájica de tener hornos de alfarero dentro de las murallas de Jerusalén (Bava Kamá 82b).',
  },
  ophel_herodian_sundial: {
    title: 'Reloj de sol herodiano en miniatura del Ófel · Contexto arqueológico',
    dimension: 'Reloj de bolsillo cóncavo de piedra caliza de ~5 × 5 cm · Museo Hecht (1972)',
    summary: 'Hallado en 1972 en las excavaciones de Benjamin Mazar en el Ófel, al sur de Har HaBayit, y conservado en el Museo Hecht, este reloj de sol de bolsillo en miniatura, cóncavo y de piedra caliza, de ~5 × 5 cm, presenta rosetas talladas, líneas horarias radiales y, en el reverso, una Menorah incisa de siete brazos. Ofrece un interesante contexto de la época para el seguimiento de las horas del servicio del Templo (Mishná Tamid 3:2; Yomá 3:1–2), pero sigue siendo estrictamente un testimonio arqueológico y no un instrumento halájico ni un dictamen sobre la Menorah.',
  },
  churban_70ce_siege_finds: {
    title: 'Hallazgos del asedio y desagüe del Jurbán del 70 e. c. · Contexto arqueológico',
    dimension: 'Gladius de ~60 cm · ~80 proyectiles de ballista · pesa de la Casa Quemada · recibo de 2023',
    summary: 'Varias excavaciones conservan el crudo horizonte material de la destrucción del 70 e. c.: (1) dentro del desagüe del Camino de Peregrinación (IAA 2011), un sencillo gladius romano de hierro de ~60 cm en su vaina de cuero, ollas intactas de refugiados y un grabado inciso de una Menorah de cinco brazos; (2) en la brecha de la Tercera Muralla en el Recinto Ruso (IAA 2016), ~80 proyectiles romanos de ballista, de piedra caliza; (3) en la Casa Quemada de Avigad, una lanza de hierro y una pesa de piedra con la inscripción דבר קתרס («[de] Bar Katros», cf. Bavli Pesajim 57a); y (4) a lo largo del Camino de Peregrinación (mayo de 2023, ’Atiqot 110), un fragmento de piedra caliza blanda, registro o recibo, con nombres y números. EXCLUSIÓN, SOLO TEXTO: la moneda de oro del monte Sión de 2016, con el retrato del emperador Nerón, está estrictamente EXCLUIDA de las imágenes 3D según el Art. II.',
    reconciliation: 'Solo se modelan objetos militares sencillos, cerámica, y pesas y recibos inscritos de piedra caliza. Las monedas con retratos (el áureo de Nerón del monte Sión, de 2016) están excluidas de todo el material visual.',
  },
  helene_caiaphas_bethphage_epigraphy: {
    title: 'Reina Helena, Caifás, Beit Fagui y pigmento del Arco de Tito · Contexto arqueológico',
    dimension: 'Louvre AO 5029 · osarios · registro de Beit Fagui · estudio de pigmentos de YU, 2012',
    summary: 'Cuatro notables testimonios epigráficos y materiales sirven de referencia para la historia de finales del Segundo Templo: (1) el sarcófago tallado de piedra caliza de la reina Helena de Adiabene (Louvre AO 5029), con la inscripción צדה מלכתה («Tzadá la Reina»), contexto de la Nivreshet de oro y de la tabla de la Sotá donadas en Yomá 3:10; (2) el ornamentado osario de la familia Caifás (יהוסף בר קיפא) y el osario de Miriam, que nombra el turno sacerdotal de Maaziá (Divrei HaYamim I 24:18); (3) el registro de trabajadores de Beit Fagui, en piedra caliza, que recuerda la administración sacerdotal de los suburbios (Menajot 78b; Sanhedrín 14b); y (4) NOTA SOLO DE TEXTO: el escaneo UV y colorimétrico del relieve del Arco de Tito, realizado por Yeshiva University en 2012, detectó restos de pigmento ocre amarillo en la Menorah tallada. La base romana pagana del pedestal, con monstruos marinos, está estrictamente excluida de todas las imágenes según el Art. II.',
    reconciliation: 'El relieve del Arco de Tito es propaganda triunfal romana. Ni sus brazos curvos ni su pedestal pagano octogonal con monstruos marinos rigen la geometría halájica de la Menorah.',
  },
  double_gate_herodian_domes: {
    title: 'Cúpulas rebajadas herodianas talladas de la Puerta Doble · Contexto arqueológico',
    dimension: 'Cúpulas rebajadas monolíticas de piedra · relieves de vid, estrella, roseta y venera',
    summary: 'En el vestíbulo de la Puerta Doble del sur (la occidental de Sha’arei Juldá) se conservan cúpulas rebajadas monolíticas originales de la época herodiana, talladas en piedra y documentadas por Shimon Gibson, David M. Jacobson (1996) y Leen Ritmeyer (2006). Su suntuoso repertorio de relieves —roleos de vid entrelazados, racimos de uvas, estrellas geométricas de ocho puntas, rosetas gigantes, veneras y hojas de acanto— es totalmente anicónico e ilustra la auténtica ornamentación arquitectónica del Segundo Templo en el ascenso de los peregrinos (Mishná Middot 1:3, 2:2).',
  },
  golden_gate_lower_arch: {
    title: 'Arco inferior enterrado de la Puerta Dorada · Contexto arqueológico',
    dimension: '5 enormes dovelas de sillería · bajo la Puerta Oriental/Dorada (1969)',
    summary: 'En abril de 1969, tras un hundimiento parcial del terreno fuera de la Puerta Oriental (Dorada), James Fleming fotografió cinco enormes dovelas de sillería, muy erosionadas, que formaban la clave de un arco de piedra anterior, enterrado justo debajo de la puerta actual. Los estudiosos consideran con cautela que este arco inferior podría ser la subestructura conservada de una puerta herodiana o anterior, alineada con el acceso oriental a Har HaBayit (cf. Mishná Middot 1:3, Sháar HaMizraj / Puerta de Shushán), aunque la puerta superior visible data de siglos después del 70 e. c.',
  },
  herodian_architectural_fragments: {
    title: 'Pórtico Real herodiano y fragmentos arquitectónicos · Contexto arqueológico',
    dimension: 'Basas de columna de ~1.45–1.6 m · capiteles corintios y jónicos · bloques con casetones',
    summary: 'Publicados por Orit Peleg-Barkat (Qedem 57, 2017) a partir de las excavaciones de Benjamin Mazar y complementados por el Proyecto de Cribado del Monte del Templo (TMSP), cientos de fragmentos caídos de piedra caliza tallada de época herodiana ilustran el esplendor del Pórtico Real y de las columnatas perimetrales (cf. Bavli Sucá 51b): enormes basas de columna de ~1.45–1.6 m, molduras áticas, capiteles corintios y jónicos, frisos de acanto y rosetas, dentículos y bloques de techo con casetones profundamente tallados. EXCLUSIÓN, SOLO TEXTO: la bula de arcilla del TMSP de finales de 2026 que representa a la Tyche helenística está estrictamente EXCLUIDA de todas las imágenes 3D según el Art. II.',
  },
  pools_of_bethesda_aqueducts: {
    title: 'Piscinas de Beit Jisdá, Acueducto Superior y estanques urbanos · Contexto arqueológico',
    dimension: 'N: ~53 × 40 m (~21\u00a0200 m³) · S: ~47 × 52 m · Mamila / Jizkiyahu / del Sultán',
    summary: 'Al norte de Har HaBayit se hallaban los dos embalses gemelos de Beit Jisdá, tallados en la roca: el norte (~53 × 40 m, ~21\u00a0200 m³) y el sur, escalonado (~47 × 52 m, >13 m de profundidad), que los arqueólogos interpretan como un inmenso sistema de purificación para peregrinos y de reserva de agua. Las ruinas cultuales del Asclepieion de Adriano, posteriores al 135 e. c., se omiten estrictamente de las imágenes anteriores al 70 e. c. Completaban el cinturón hidráulico de Jerusalén el Acueducto Superior de Wadi el-Biar y los grandes estanques exteriores: el de Mamila (~89 × 62 m), el de Jizkiyahu (~73 × 43 m) y el del Sultán (~169 × 67 m). Todo ello da contexto a la Mishná Shekalim 4:2, sobre el mantenimiento del suministro de agua de la ciudad.',
  },
  second_temple_ashlar_quarries_walls: {
    title: 'Canteras del Segundo Templo, Tercera Muralla y escarpe de la Antonia · Contexto arqueológico',
    dimension: 'Cantera de ~3500 m² (2024) · monolito de 12.15 m · escarpe de la Antonia de ~9.75 m',
    summary: 'La monumental ingeniería en piedra caliza de Jerusalén se conserva en cinco sitios de referencia: (1) la cantera de Har Hotzvim, de la IAA, en agosto de 2024 (~3500 m², dirigida por Michael Chernin y Lara Shilov), con losas gigantes de bordes labrados (~2.5 × 1.2 × 0.4 m) junto a recipientes intactos de piedra caliza blanda; (2) la cantera de Ramat Shlomo; (3) la columna monolítica inacabada de 12.15 m en el Recinto Ruso; (4) la Tercera Muralla de Agripa I (41–44 e. c.), con la brecha del asedio hallada en 2016; y (5) el escarpe del lecho rocoso tallado al NO de la fortaleza Antonia (cara vertical expuesta de ~9.75 m). Recuerda la labra de la piedra fuera del lugar de la obra (Melajim I 6:7; Rambam, Beit HaBejirá 1:13).',
  },
  mount_moriah_bedrock_contours: {
    title: 'Curvas de nivel del lecho rocoso del monte Moriá · Contexto arqueológico',
    dimension: 'Cima a +743.7 m · Cisterna n.º 1 a ~739.7 m · SO a ~695–705 m · desnivel SE de ~40 m',
    summary: 'Los levantamientos subterráneos de Charles Wilson, Charles Warren, Conrad Schick y Leen Ritmeyer, en los siglos XIX y XX, trazan el espinazo natural de piedra caliza del monte Moriá bajo la explanada nivelada. Alcanza su cima a +743.7 m sobre el nivel del mar en Even HaShtiyah, baja a ~739.7 m en torno a la Cisterna n.º 1, desciende con fuerza hasta ~695–705 m bajo la esquina suroeste, en el Tiropeón, y cae unos 40 m por debajo del nivel de la explanada hacia el barranco del Cedrón, al sureste. Ilustra la marcada topografía natural que subyace a Bereshit 22:2, a las terrazas ascendentes de Middot 2:3–6 y a Yejezkel 40.',
  },
  even_hashtiyah_cave: {
    title: 'Cueva bajo la Even HaShtiyah · Contexto arqueológico',
    dimension: 'Cámara en la roca de ~6 × 6 m · techo a ~1.5–2.5 m · pozo vertical de ~0.46 m',
    summary: 'Bajo la cima expuesta del lecho rocoso de Even HaShtiyah hay una pequeña cámara tallada en la roca (de unos 6 × 6 m, con el techo a ~1.5–2.5 m de altura), perforada en lo alto por un pozo vertical circular de ~0.46 m. Una distinción halájica y arqueológica importante: esta cueva medida bajo la Piedra Fundamental NO es el desagüe de las libaciones, los Shitín, que se encuentra bajo la esquina suroeste del Altar Exterior (Mishná Middot 3:2; Bavli Sucá 49a). Las leyendas posteriores vinculadas a la cueva se mantienen estrictamente separadas de los relatos auténticos de Jazal sobre Even HaShtiyah (Mishná Yomá 5:2).',
    reconciliation: 'Nunca debe confundirse la cueva bajo Even HaShtiyah con los Shitín del Altar. La fecha y la finalidad original de la cámara excavada no pueden demostrarse a partir de la observación superficial.',
  },
  temple_mount_subterranean_cisterns: {
    title: 'Relevamiento de ~49 cisternas subterráneas · Contexto arqueológico',
    dimension: '~49 cisternas talladas en la roca · n.º 1, 3, 5, 11, 19, 28, 30, 36',
    summary: 'Shimon Gibson y David M. Jacobson (Below the Temple Mount in Jerusalem, 1996) sintetizaron los levantamientos de Wilson, Warren y Schick de ~49 cisternas y cavidades subterráneas bajo la explanada (véase también cistern_8_great_sea). Entre las principales referencias están: la n.º 1 (12.2 m de profundidad, cerca del atrio superior); la n.º 3 (zona NO, asociada a las propuestas para el área de Beit HaMoked / Tadí); la n.º 5 (galería curva tallada en la roca de 54 × 4.5 × 15 m, candidata académica al Bor HaGolá); la n.º 11 (en forma de E, ~3200 m³); la n.º 19 (detrás de la Puerta de Barclay); la n.º 28 (a lo largo de la alineación norte de los trazados propuestos de 500 × 500); la n.º 30 (25.6 × 5.5 m, detrás de la Puerta de Warren); y la n.º 36 (depósito en forma de T).',
  },
  ritmeyer_500_amah_step: {
    title: 'Escalón noroeste preherodiano de Ritmeyer (~262.5 m) · Contexto arqueológico',
    dimension: '~262.5 m en paralelo al muro oriental · borde NO de la plataforma superior',
    summary: 'A lo largo del borde noroeste de la plataforma superior elevada, la hilada inferior visible de un escalón preherodiano, de enormes sillares y roca tallada, corre casi paralela al muro oriental, a una distancia este–oeste de aproximadamente 262.5 m. Leen Ritmeyer propuso que representa la línea occidental del recinto preherodiano de Har HaBayit de 500 × 500 codos (suponiendo un codo de ~52.5 cm). Se etiqueta expresamente como Contexto arqueológico: esta propuesta metrológica académica NO prevalece sobre las opciones halájicas de amá del proyecto (48 cm Rav Jaim Naé / 57.6 cm Jazón Ish) ni las sustituye.',
    reconciliation: 'Se conserva estrictamente como hipótesis metrológica para el estudio histórico. Nunca altera las opciones de escala halájica del modelo, de 48 cm (Rav Jaim Naé) o 57.6 cm (Jazón Ish).',
  },
};

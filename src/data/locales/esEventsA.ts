/**
 * Superposición en español (es) para las primeras 14 secuencias de festividades y
 * Avodá del Beit HaMikdash.
 *
 * Terminología halájica y académica respetuosa; trato formal («usted»),
 * comillas «…», signos ¿…? y ¡…!. Convención reverente: se emplea siempre
 * «Hashem» o «Di-s».
 */
import type { LocaleEventOverlay } from './types';

export const ES_EVENTS_A: Readonly<Record<string, LocaleEventOverlay>> = {
  sukkos: {
    title: 'Sucot · Simjat Beit HaShoevá',
    subtitle: 'Luz, canto y la libación del agua',
    badge: '15–21 de Tishrei',
    overview: 'Candelabros de oro iluminan toda la ciudad. Los Leviím tocan sobre los escalones y hombres piadosos danzan con antorchas. Por la mañana se vierte agua del Shiloaj junto al vino, y altas ramas de sauce se inclinan sobre el altar.',
    eraNote: 'Zejariá profetiza que las naciones subirán cada año para celebrar Sucot. El plano de Yejezkel no incluye Ezrat Nashim, por lo que los candelabros se alzan en el patio exterior. Su altura corresponde a la del Segundo Templo.',
    stages: {
      sukkos_lampstands: {
        title: 'Los candelabros de oro',
        subtitle: 'Cincuenta amot de altura',
        garmentBadge: 'Noche',
        narration: 'Al igual que en el Segundo Templo, jóvenes Kohanim suben por escaleras y vierten aceite en cuatro cuencos de oro en lo alto de cada candelabro. Las mechas se confeccionan con vestiduras gastadas de los Kohanim. Aquella luz llegaba en otro tiempo a cada patio de Jerusalén. Aquí los candelabros se encuentran en el patio exterior.',
      },
      sukkos_torch_dance: {
        title: 'La danza de las antorchas',
        subtitle: 'Arpas, liras y platillos',
        garmentBadge: 'Noche',
        narration: 'Como en el Segundo Templo, hombres piadosos y hombres de buenas obras danzan con antorchas encendidas en las manos. Los Leviím tocan arpas, liras, platillos e incontables instrumentos más (la Mishná impresa, Sucá 5:4, menciona también trompetas, pero el Rambam, Lulav 8:13, las omite entre los Leviím y reserva las trompetas para los Kohanim según Bamidbar 10:8). Aquí se sitúan sobre los ocho escalones de la puerta interior.',
      },
      sukkos_trumpets: {
        title: 'Trompetas al canto del gallo',
        subtitle: 'En la puerta que da hacia el oriente',
        garmentBadge: 'Antes del amanecer',
        narration: 'En el Segundo Templo, dos Kohanim hacían sonar tekiah, teruah y tekiah al canto del gallo: en la Puerta Superior, en el décimo escalón y en el patio. En la puerta oriental se volvían hacia el occidente y decían: «Y en cuanto a nosotros, nuestros ojos están puestos en Hashem». Aquí se detienen dentro de la puerta oriental del patio exterior.',
      },
      sukkos_shiloach_drawing: {
        title: 'Extracción del agua del Shiloaj',
        subtitle: '«Sacarán agua con alegría»',
        garmentBadge: 'Madrugada',
        narration: 'Yeshayahu promete: «Sacarán agua con alegría de las fuentes de la salvación». Como en el Segundo Templo, un Kóhen llena un frasco de oro con tres log de agua del Shiloaj y el pueblo sube con él. Al llegar a la Puerta del Agua, las trompetas hacen sonar tekiah, teruah y tekiah.',
      },
      sukkos_nisuch_hamayim: {
        title: 'La libación del agua',
        subtitle: 'Dos cuencos de plata en la esquina suroeste',
        garmentBadge: 'Mañana',
        narration: 'Yejezkel vio agua brotar bajo el umbral de la Casa, por el lado sur del altar. Aquí un Kóhen sube por el kévesh (la rampa), gira a la izquierda y vierte tres log de agua en el cuenco de plata occidental. El vino se vierte en el oriental. El pueblo exclama: «¡Levante la mano!».',
      },
      sukkos_hoshanos: {
        title: 'Sauces alrededor del altar',
        subtitle: 'Siete vueltas en el séptimo día',
        garmentBadge: 'Hoshaná Rabá',
        narration: 'Altas ramas de sauce traídas de Motzá se colocan a los lados del altar, con sus puntas curvadas sobre el borde. A lo largo de los siete días se ofrecen setenta toros de Musaf (disminuyendo de trece el primer día a siete el séptimo). Cada día los Kohanim rodean el altar una vez y dicen: «¡Por favor, Hashem, sálvanos!». En el séptimo día dan siete vueltas — con Lulavim según R’ Elazar y el Rambam, o con ramas de sauce (Aravot) según R’ Janiná y Rav Najmán (Sucá 43b; alternable en el panel de Shittot). Al retirarse dicen: «¡Qué hermoso eres, altar!».',
      },
      sukkos_shabbos_barrel: {
        title: 'El barril de oro de Shabat',
        subtitle: 'Agua guardada desde el viernes, sin extraer en Shabat',
        garmentBadge: 'Mañana de Shabat',
        narration: 'En Shabat no se extrae agua. Como en el Segundo Templo, un barril de oro no santificado se llena con agua del Shiloaj el viernes y se guarda en una cámara. El sábado por la mañana, un Kóhen llena de él el frasco de oro de tres log, sube por la rampa, gira a la izquierda y vierte el agua en el cuenco de plata occidental. Si el barril se derramó o quedó destapado, se llena del Kiyor.',
      },
      sukkos_water_gate: {
        title: 'Trompetas en la Puerta del Agua',
        subtitle: 'En la puerta sur del patio exterior',
        garmentBadge: 'Madrugada',
        narration: 'Al igual que en el Segundo Templo, los Kohanim reciben el frasco de agua en la puerta meridional con tekiah, teruah y tekiah.',
      },
    },
  },
  pesach: {
    title: 'Érev Pésaj · Korban Pésaj',
    subtitle: 'Toda una nación en tres grupos',
    badge: '14 de Nisán, tarde',
    overview: 'Toda la nación presenta el Korban Pésaj en una sola tarde. Tres grupos llenan la Azará por turnos. Filas de Kohanim se pasan cuencos de oro y plata hacia el altar, y los Leviím cantan Hallel durante cada grupo.',
    eraNote: 'Yejezkel escribe: «En el primer mes, a los catorce días del mes, tendrán Pésaj». En el Séder pedimos comer allí de los sacrificios y de los Pesajim cuya sangre alcance la pared del altar.',
    stages: {
      pesach_three_groups: {
        title: 'Tres grupos llenan la Azará',
        subtitle: 'Las puertas se cierran tras cada grupo',
        garmentBadge: '14 de Nisán, tarde',
        narration: 'Primero se ofrece el Tamid de la tarde. Luego entra el primer grupo, la Azará se llena y las puertas se cierran. Las trompetas hacen sonar tekiah, teruah y tekiah. Cuando sale el primer grupo, entra el segundo, y después el tercero: «toda la asamblea de la congregación de Israel».',
      },
      pesach_mizrakim: {
        title: 'Una fila de plata y una fila de oro',
        subtitle: 'Cuencos que no pueden apoyarse en el suelo',
        garmentBadge: '14 de Nisán, tarde',
        narration: 'Un israelita sacrifica el cordero y un Kóhen recoge la sangre. Los Kohanim forman filas desde allí hasta el altar. Una fila sostiene únicamente cuencos de plata y la siguiente únicamente de oro. Cada Kóhen toma un cuenco lleno y devuelve uno vacío. El Kóhen más cercano al altar arroja la sangre una sola vez, hacia el Yesod.',
      },
      pesach_hallel: {
        title: 'Hallel durante cada grupo',
        subtitle: 'Al terminarlo, vuelven a comenzar',
        garmentBadge: '14 de Nisán, tarde',
        narration: 'Mientras se presentan los sacrificios, los Leviím cantan el Hallel. Si lo terminan, comienzan de nuevo, y luego una tercera vez, aunque de hecho nunca llegaron a una tercera. Una flauta (jalil) suena delante del altar. En cada recitación las trompetas hacen sonar tekiah, teruah y tekiah.',
      },
      pesach_maklos: {
        title: 'Ganchos y varas',
        subtitle: 'Dos hombres comparten una misma vara',
        garmentBadge: '14 de Nisán, al atardecer',
        narration: 'Hay ganchos de hierro fijados en los muros y columnas, y de ellos se cuelgan las ofrendas para desollarlas. Quien no halla lugar toma una vara delgada y lisa apoyada sobre los hombros de dos hombres. Con el Pésaj, los peregrinos también pueden traer la ofrenda voluntaria Jaguigat Arbaá Asar cuando muchos comparten un mismo cordero y Érev Pésaj cae en día laborable. Cuando Érev Pésaj cae en Shabat, nadie lleva su ofrenda a casa hasta que oscurece: el primer grupo sale y se sienta en Har HaBayit, el segundo en el Jeil, y el tercero permanece en su lugar en la Azará. Al oscurecer salen y asan sus ofrendas (Pésajim 5:10). Según R’ Eliézer, en Shabat no se usan varas: cada uno pone la mano sobre el hombro del otro y allí se cuelga la ofrenda. La Azará se lava con agua.',
      },
    },
  },
  shavuos: {
    title: 'Shavuot · Bikurim y Shtei HaLejem',
    subtitle: 'Primeros frutos y pan del trigo nuevo',
    badge: '6 de Siván',
    overview: 'A partir de Shavuot, el pueblo trae los primeros frutos de su tierra al Beit HaMikdash con flauta y cántico. En la festividad misma se mecen dos panes del trigo nuevo delante de Hashem junto con dos corderos.',
    eraNote: 'Yejezkel destina lo primero de todos los primeros frutos a los Kohanim de la Casa futura. La procesión se muestra aquí tal como la describe la Mishná.',
    stages: {
      shavuos_procession: {
        title: 'La procesión de los Bikurim',
        subtitle: 'Un buey con cuernos dorados encabeza la marcha',
        garmentBadge: 'Desde Shavuot en adelante',
        narration: 'Un buey camina delante de ellos, con los cuernos recubiertos de oro y una corona de olivo sobre la cabeza. Una flauta toca hasta que llegan a Har HaBayit. Allí cada uno alza su cesta sobre su propio hombro. Los ricos traen cestas de plata y oro, y los pobres, cestas de sauce pelado.',
      },
      shavuos_mikra_bikkurim: {
        title: 'La declaración sobre los primeros frutos',
        subtitle: 'Mecido al lado del altar',
        garmentBadge: 'De Shavuot a Sucot',
        narration: 'Los Leviím cantan: «Te exaltaré, Hashem, porque me has levantado». El hombre baja la cesta del hombro y la sostiene por el borde. El Kóhen coloca su mano debajo y la mecen. Luego concluye el pasaje «Un arameo quiso destruir a mi padre», deposita la cesta junto al altar, se inclina y se retira.',
      },
      shavuos_shtei_halechem: {
        title: 'Los dos panes',
        subtitle: 'El primer pan del trigo nuevo',
        garmentBadge: 'Shavuot',
        narration: 'Se hornean dos panes del trigo nuevo como jametz. Cada uno mide siete tefajim de largo, cuatro de ancho y cuatro dedos de alto, con cuernos en sus esquinas. Se mecen dos veces: primero junto a los dos corderos vivos (Tenufá beJayim) y de nuevo tras el sacrificio con sus pechos y muslos, hacia adelante y hacia atrás, hacia arriba y hacia abajo. Estos Kivsei Atzeret (Zivjei Shalmei Tzibur) son los únicos Shelamim comunales y son Kodshei Kodashim, consumidos por Kohanim varones dentro de la Azará. Un pan corresponde al Kóhen Gadol, y los demás Kohanim comparten el segundo.',
      },
      shavuos_new_harvest: {
        title: 'Cereal nuevo en el Beit HaMikdash',
        subtitle: 'Los dos panes habilitan la nueva cosecha',
        garmentBadge: 'Shavuot',
        narration: 'En el segundo día de Pésaj, el Ómer permite el cereal nuevo en todo el país fuera del Templo. Los dos panes lo permiten en el Beit HaMikdash. A partir de entonces se traen ofrendas de harina del trigo nuevo y se aceptan primeros frutos. Quienes suben por la festividad presentan holocaustos, pues «no se presentarán delante de Hashem con las manos vacías».',
      },
    },
  },
  hakhel: {
    title: 'Hakhel · El rey lee la Torá',
    subtitle: 'Toda la nación, una vez cada siete años',
    badge: 'Jol HaMoed Sucot, después de Shemitá',
    overview: 'En el año posterior a Shemitá, una vez transcurrido el primer día de Sucot, hombres, mujeres y niños se congregan en el Beit HaMikdash. Desde una plataforma de madera, el rey lee el libro de Devarim para que todos escuchen y aprendan.',
    eraNote: '«De Tzión saldrá la Torá, y la palabra de Hashem desde Jerusalén». El plano de Yejezkel no tiene Ezrat Nashim, por lo que la plataforma se sitúa aquí en el patio exterior.',
    stages: {
      hakhel_bimah: {
        title: 'Una plataforma de madera',
        subtitle: 'Las trompetas convocan a la nación',
        garmentBadge: 'Tras el primer día de Sucot',
        narration: 'Suenan trompetas por toda Jerusalén para reunir al pueblo. Una gran plataforma de madera se levanta en el patio exterior. «Reúna al pueblo: los hombres, las mujeres, los niños y el forastero que está en sus puertas». También se lleva a los niños pequeños, para recompensar a quienes los traen.',
      },
      hakhel_passing_scroll: {
        title: 'El rollo pasa hasta el rey',
        subtitle: 'De mano en mano, para honrarlo',
        garmentBadge: 'Jol HaMoed Sucot',
        narration: 'El servidor de la sinagoga toma el Séfer Torá y lo entrega al jefe de la sinagoga. Este lo entrega al Segán, el Segán al Kóhen Gadol, y el Kóhen Gadol al rey. Pasa por muchas manos para rendirle honor. El rey permanece de pie al recibirlo.',
      },
      hakhel_king_reads: {
        title: 'El rey lee Devarim',
        subtitle: 'Desde «Eleh HaDevarim» hasta las bendiciones y maldiciones',
        garmentBadge: 'Jol HaMoed Sucot',
        narration: 'El rey lee desde el comienzo de Devarim hasta el Shemá, luego «Vehayá im shamoa», los diezmos, el pasaje del rey, las bendiciones y las maldiciones. Puede sentarse para leer. Si se mantiene de pie, recibe elogio, tal como el rey Agripa en el Segundo Templo.',
      },
      hakhel_as_at_sinai: {
        title: 'Como el día en que fue entregada',
        subtitle: 'Ocho bendiciones tras la lectura',
        garmentBadge: 'Jol HaMoed Sucot',
        narration: 'Después de la lectura se pronuncian ocho bendiciones: por la Torá, la Avodá, la acción de gracias, las festividades, el Beit HaMikdash, Israel, los Kohanim y la oración. El Rambam escribe que todos deben escuchar con reverencia y con temblorosa alegría, como el día en que la Torá fue entregada en el Sinaí, como si la escucharan directamente de Hashem.',
      },
    },
  },
  yovel: {
    title: 'Yovel · El año cincuenta',
    subtitle: 'Libertad por toda la Tierra',
    badge: '10 de Tishrei, año cincuenta',
    overview: 'El Beit Din cuenta siete veces siete años y santifica el año cincuenta. En Yom Kipur resuena el shofar por toda la Tierra. Los siervos hebreos regresan a sus hogares y los campos vuelven a sus familias.',
    eraNote: 'Yejezkel habla del «año de la libertad», cuando la tierra que el príncipe dio a uno de sus siervos vuelve al príncipe. El Rambam escribe que cuando Israel vuelva a entrar en la Tierra, comenzará de nuevo a contar los ciclos de Shemitá y Yovel.',
    stages: {
      yovel_sanhedrin: {
        title: 'El Sanhedrín santifica el año',
        subtitle: 'Setenta y uno en semicírculo',
        garmentBadge: 'Tishrei, el año cincuenta',
        narration: '«Restauraré a tus jueces como al principio». Setenta y un ancianos se sientan en semicírculo para que todos puedan verse entre sí, y dos escribas permanecen de pie frente a ellos. Solo el Gran Beit Din cuenta los años y santifica el quincuagésimo. Yejezkel no describe su cámara, por lo que aparecen aquí en el patio exterior.',
      },
      yovel_shofar: {
        title: 'El shofar del Yovel',
        subtitle: 'El Beit Din lo toca primero',
        garmentBadge: 'Yom Kipur',
        narration: 'Cuando se guarda el Yovel, el Beit Din hace sonar primero el shofar en Yom Kipur. Luego cada persona en Israel toca nueve sonidos. El Rambam dicta que este shofar es el cuerno curvo de un carnero, como en Rosh Hashaná. Rabí Yehudá sostiene que para el Yovel se usa el cuerno de una cabra montés. El oro en el lugar donde se apoyan los labios invalida el shofar.',
      },
      yovel_freedom: {
        title: 'Los siervos quedan libres',
        subtitle: 'Diez días con coronas sobre la cabeza',
        garmentBadge: 'De Rosh Hashaná a Yom Kipur',
        narration: 'Desde Rosh Hashaná del año del Yovel, los siervos hebreos ni regresan a casa ni trabajan para sus amos. Comen, beben y se regocijan con coronas sobre sus cabezas. Cuando llega Yom Kipur y el Beit Din hace sonar el shofar, los siervos vuelven a sus hogares y los campos regresan a sus dueños.',
      },
      yovel_proclamation: {
        title: 'Por toda su Tierra',
        subtitle: '«Proclamen libertad en la Tierra»',
        garmentBadge: 'Yom Kipur',
        narration: '«Harán pasar el sonido del shofar por toda su Tierra». Cuando se guarda el Yovel, el sonido se transmite desde el Beit Din hasta cada rincón dentro de las fronteras de Israel. El Yovel rige únicamente cuando todas las tribus habitan la Tierra, cada una en su propia porción. Los anillos de luz representan el sonido: son un recurso visual del modelo.',
      },
    },
  },
  rosh_chodesh: {
    title: 'Rosh Jódesh · La guardia nocturna y Birkat Kohanim',
    subtitle: 'Desde el fuego de la noche hasta la bendición matutina',
    badge: 'Rosh Jódesh',
    overview: 'Kohanim y Leviím custodian el Beit HaMikdash durante toda la noche. Antes del amanecer, dos grupos inspeccionan la Azará, utilizando lámparas encendidas previamente cuando la ronda cae en Shabat. Por la mañana suenan las trompetas sobre el Musaf de Rosh Jódesh y los Kohanim bendicen al pueblo.',
    eraNote: 'Yejezkel menciona una cámara para los Kohanim que mantienen la guardia de la Casa, y otra para quienes mantienen la guardia del altar. Afirma que la puerta oriental del patio interior se abre en Shabat y en Rosh Jódesh, y que el pueblo se inclina en su entrada.',
    stages: {
      rc_night_watch: {
        title: 'La guardia nocturna',
        subtitle: 'Centinelas en veinticuatro puestos',
        garmentBadge: 'Noche',
        narration: 'Yejezkel menciona una cámara para los Kohanim que cuidan la guardia de la Casa. Los puestos se muestran según la Mishná: tres para Kohanim y veintiuno para Leviím. El oficial recorre cada puesto con antorchas encendidas delante de él, y el centinela lo saluda: «¡La paz sea con usted!».',
      },
      rc_inspection: {
        title: 'La ronda antes del amanecer',
        subtitle: '«¡Paz! Todo está en paz».',
        garmentBadge: 'Antes del amanecer',
        narration: 'Como en el Segundo Templo, los Kohanim se dividen en dos grupos antes del alba. En Shabat utilizan lámparas encendidas de antemano. Los demás días portan dos antorchas. Un grupo recorre el lado oriental y el otro el occidental, revisando a medida que avanzan. Cuando se encuentran, dicen: «¡Paz! Todo está en paz».',
      },
      rc_musaf: {
        title: 'Trompetas sobre el Musaf',
        subtitle: 'Un toro, un carnero y seis corderos',
        garmentBadge: 'Rosh Jódesh, mañana',
        narration: 'Yejezkel describe la ofrenda de Rosh Jódesh como un toro, seis corderos y un carnero. La Torá indica dos toros y siete corderos. La Guemará explica que Yejezkel enseña qué hacer cuando no se halla la cantidad completa. Dos Kohanim tocan trompetas de plata sobre la ofrenda y los Leviím cantan.',
      },
      rc_birkas_kohanim: {
        title: 'Birkat Kohanim',
        subtitle: 'Desde los escalones del Ulam',
        garmentBadge: 'Mañana',
        narration: 'Después del incienso, los Kohanim se sitúan en los escalones del Ulam. Alzan las manos por encima de sus cabezas y pronuncian los tres versículos como una sola bendición. La Mishná describe el Nombre tal como está escrito. Después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban (Yomá 39b). El Kóhen Gadol no eleva las manos por encima del Tzitz. Más tarde, en cada pausa del canto de los Leviím, el pueblo se inclina.',
      },
    },
  },
  parah_adumah: {
    title: 'Pará Adumá · La vaca roja',
    subtitle: 'Desde Har HaBayit hasta Har HaMishjá',
    badge: 'Sin fecha fija',
    overview: 'Una vaca roja es llevada afuera hacia la montaña al oriente. Un Kóhen vestido de blanco se coloca allí, mira hacia la entrada del Heijal y asperja siete veces. Sus cenizas purifican a Israel por generaciones.',
    eraNote: 'El Rambam escribe que se prepararon nueve vacas rojas desde que se dio el precepto hasta la destrucción del Segundo Templo, y que la décima será preparada por el rey Mashíaj.',
    stages: {
      parah_causeway: {
        title: 'La calzada sobre el valle',
        subtitle: 'Arcos sobre arcos',
        garmentBadge: 'Sin fecha fija',
        narration: 'Siete días antes se recluía al Kóhen encargado en Beit HaEven, se lo rociaba con cenizas, y niños puros sentados sobre puertas colocadas sobre bueyes traían agua del Shiloaj en copas de piedra (Pará 3:2). Para refutar a los saduceos, se volvía deliberadamente impuro al Kóhen y se lo sumergía como Tevul Yom. Una calzada conduce desde Har HaBayit hasta Har HaMishjá sobre arcos apoyados en arcos, cada uno encima de un pilar macizo, para que la impureza de una tumba oculta no pueda ascender por ella. La vaca, el Kóhen y sus ayudantes cruzan aquí mientras los ancianos de Israel caminan adelante.',
      },
      parah_sightline: {
        title: 'Frente a la entrada del Heijal',
        subtitle: 'A través de las puertas hacia la Casa',
        garmentBadge: 'Vestiduras blancas',
        narration: 'El Kóhen se ubica en la cima de Har HaMishjá mirando al occidente. Mira a través de la puerta oriental del patio exterior y la puerta del patio interior directamente hacia la entrada del Heijal, y asperja la sangre hacia ella siete veces. En el Segundo Templo el muro oriental se construyó bajo por esta misma razón.',
      },
      parah_pyre: {
        title: 'Cedro, hisopo y lana carmesí',
        subtitle: 'La hoguera en Har HaMishjá',
        garmentBadge: 'Vestiduras blancas',
        narration: 'La leña se apila como una torre — de cedro, pino, ciprés e higuera lisa — con aberturas, y su frente orientado al occidente. Tras la aspersión, el Kóhen enciende el fuego. Pregunta tres veces por cada elemento: «¿Es esto madera de cedro? ¿Es esto hisopo? ¿Es esto lana carmesí?». Responden: «Sí». Los ata juntos y los arroja al fuego.',
      },
      parah_ashes: {
        title: 'Las cenizas en tres partes',
        subtitle: 'El Jeil, la montaña y las guardias',
        garmentBadge: 'Al atardecer',
        narration: 'Concluida la incineración, golpean lo que queda con varas y lo tamizan. Dividen las cenizas en tres partes. Una se guarda en el Jeil, reservada para las generaciones. Otra se mantiene en Har HaMishjá para asperjar sobre Israel. La tercera se reparte entre todas las guardias de los Kohanim, quienes santifican el agua con ella.',
      },
    },
  },
  shabbos_lechem: {
    title: 'Shabat · Lejem HaPanim y el relevo de las guardias',
    subtitle: 'La mesa nunca queda vacía',
    badge: 'Cada Shabat',
    overview: 'Cada Shabat, doce panes nuevos ocupan el lugar de los antiguos y la mesa nunca queda vacía. Una guardia de Kohanim concluye su semana y otra comienza. Se quema el incienso, se reparten los panes y los Leviím entonan el canto del día.',
    eraNote: 'Yejezkel vio una mesa de madera en la Casa y se le dijo: «Esta es la mesa que está delante de Hashem». Sobre los Kohanim, hijos de Tzadok, oyó: «Ellos se acercarán a Mi mesa». Aquí se muestra el orden establecido en la Mishná.',
    stages: {
      shabbos_entering_watch: {
        title: 'La bendición de las guardias',
        subtitle: 'Amor, hermandad, paz y amistad',
        garmentBadge: 'Mañana de Shabat',
        narration: 'Veinticuatro guardias de Kohanim sirven por turnos, una semana cada una, y se relevan en Shabat. La guardia saliente ofrece el Tamid matutino y el Musaf. La guardia entrante ofrece el Tamid de la tarde. Quienes salen bendicen a quienes entran: «Que Aquel que hizo morar Su Nombre en esta Casa haga morar entre ustedes amor, hermandad, paz y amistad».',
      },
      shabbos_lechem_exchange: {
        title: 'Se intercambian los panes',
        subtitle: 'Un palmo por otro palmo',
        garmentBadge: 'Dentro del Heijal',
        narration: 'Cuatro Kohanim entran al Heijal. Dos llevan los panes nuevos en dos hileras y dos llevan los bazijim, los cuencos de olíbano. Otros cuatro han entrado antes para retirar los antiguos. Quienes traen se colocan en el norte y quienes retiran en el sur. Al tiempo que unos deslizan hacia afuera, los otros depositan adentro, un téfaj frente a un téfaj, pues está escrito: «delante de Mí siempre».',
      },
      shabbos_bazichim_burning: {
        title: 'El olíbano y los panes',
        subtitle: 'Dos cuencos para el altar, doce panes para las guardias',
        garmentBadge: 'Después del Musaf',
        narration: 'Tras el Musaf de Shabat (dos corderos de un año y dos décimos de efa de harina fina), los dos bazijim de olíbano se queman en el fuego del altar. Solo entonces pueden comerse los panes. La guardia entrante recibe seis panes (al norte de la Azará) y la saliente seis (al sur); Rabí Yehudá dicta siete y cinco. Para la porción del Kóhen Gadol, los Sabios dicen cuatro o cinco panes y Rabí dice siempre cinco (Yomá 17b). El Rambam dictamina que toma la mitad de lo que recibe cada guardia.',
      },
      shabbos_musaf_song: {
        title: 'Los cánticos de Shabat',
        subtitle: '«Salmo, cántico para el día de Shabat»',
        garmentBadge: 'El vino del Musaf',
        narration: 'Las trompetas suenan sobre el vino de las ofrendas y los Leviím cantan. Con el Tamid matutino de Shabat entonan «Salmo, cántico para el día de Shabat». Con el Musaf cantan el cántico de Haazinu, una sección cada Shabat, completándolo en seis semanas. En Minjá entonan un pasaje cada Shabat en un ciclo de tres semanas: comienzan con «Az Yashir Moshé», continúan el Cántico del Mar desde «Mi Jamoja» la semana siguiente y cantan «Az Yashir Israel» (Shirat HaBe’er) la tercera semana.',
      },
    },
  },
  kiddush_hachodesh: {
    title: 'Kidush HaJódesh · Los testigos y las hogueras',
    subtitle: 'Desde el primer avistamiento de la luna hasta Bavel',
    badge: 'El día treinta del mes',
    overview: 'Dos testigos declaran ante el Beit Din haber visto la luna nueva. El Beit Din los interroga y santifica el mes. Al principio, fogatas en las cumbres de los montes llevaban la noticia hasta el exilio en Bavel.',
    eraNote: 'Yeshayahu dice que toda la humanidad acudirá «de mes en mes» para postrarse ante Hashem. Yejezkel ve abierta la puerta del patio interior en el día del mes nuevo. Aquí se muestra la práctica de la Mishná en el Segundo Templo.',
    stages: {
      kh_witnesses: {
        title: 'Los testigos de la luna nueva',
        subtitle: '«Diga cómo vio la luna»',
        garmentBadge: 'Beit Yaazek',
        narration: 'Quien ha visto la luna nueva se apresura hacia Jerusalén. Los testigos se reúnen en un gran patio llamado Beit Yaazek. Allí los interroga el Beit Din, comenzando por la pareja que llegó primero. Al mayor se le pregunta: «Diga cómo vio la luna: ¿delante del sol o detrás de él? ¿Al norte o al sur?». Se les preparan grandes banquetes para animarlos a regresar.',
      },
      kh_mekudash: {
        title: '«¡Mekudash!»',
        subtitle: 'Habla el jefe del Beit Din y todo el pueblo responde',
        garmentBadge: 'Antes del anochecer',
        narration: 'Las palabras de ambos testigos coinciden. El jefe del Beit Din proclama «¡Mekudash!» («¡Santificado!»), y todo el pueblo responde tras él: «¡Mekudash, mekudash!». Esto solo se realiza de día. Si cae la noche antes de pronunciar la palabra, el mes no se santifica ese día. A partir de aquí se cuentan las fechas de las festividades.',
      },
      kh_masuos_olives: {
        title: 'La hoguera en Har HaMishjá',
        subtitle: 'Pértigas de cedro, cañas, madera resinosa y estopa de lino',
        garmentBadge: 'La noche siguiente',
        narration: 'La noche posterior al día treinta, un hombre permanece en la cima de Har HaMishjá (el Monte de los Olivos). Lleva largas pértigas de cedro con cañas, madera resinosa y estopa de lino, atadas con una cuerda, y les prende fuego. Agita la llama de un lado a otro, arriba y abajo, hasta que ve a otro hombre repetir el gesto en la montaña siguiente.',
      },
      kh_beacon_chain: {
        title: 'De montaña en montaña',
        subtitle: 'Har HaMishjá, Sartavá, Grofiná, Javrán, Beit Biltín',
        garmentBadge: 'Hasta Bavel',
        narration: 'Desde Har HaMishjá el fuego pasa a Sartavá, de Sartavá a Grofiná, de Grofiná a Javrán y de Javrán a Beit Biltín. El centinela agita allí su antorcha hasta contemplar todo el exilio ante sí como una sola gran hoguera, pues cada persona sube al tejado con una antorcha. Más tarde, los Kutim encendieron señales falsas y se comenzaron a enviar mensajeros en su lugar.',
      },
    },
  },
  korban_haomer: {
    title: 'Korban HaÓmer · La primera cebada',
    subtitle: 'Segada de noche, mecida por la mañana',
    badge: '16 de Nisán',
    overview: 'La noche posterior al primer día de Pésaj, tres hombres siegan cebada ante una gran multitud. Se tuesta, se muele y se tamiza a través de trece cedazos. Por la mañana un Kóhen mece el Ómer, y desde ese instante todo Israel puede comer del cereal nuevo.',
    eraNote: 'Tras la destrucción del Templo, Rabán Yojanán ben Zakai decretó que el cereal nuevo permaneciera prohibido durante todo el día de la mecedura. La Guemará explica el motivo: pronto será reconstruida la Casa, y entonces el Ómer volverá a permitirlo.',
    stages: {
      omer_night_reaping: {
        title: 'Siega del Ómer durante la noche',
        subtitle: 'Tres hombres, tres cestas, tres hoces',
        garmentBadge: 'La noche del 16 de Nisán',
        narration: 'Los mensajeros del Beit Din ataron la cebada en haces antes de Yom Tov. Ahora acude gente de todas las poblaciones cercanas para que se siegue ante una gran multitud. El segador pregunta: «¿Se ha puesto el sol?» «¡Sí!». «¿Con esta hoz?» «¡Sí!». «¿En esta cesta?» «¡Sí!». Formula cada pregunta tres veces, porque los beitusim negaban que el Ómer debiera segarse aquella noche.',
      },
      omer_parching_sieves: {
        title: 'Fuego, viento y trece cedazos',
        subtitle: 'De tres seá de cebada a un isarón',
        garmentBadge: 'Esa misma noche',
        narration: 'Las cestas se llevan a la Azará. El grano se tuesta en un tubo perforado «para que el fuego alcance todo el grano». Se extiende en la Azará para que el viento sople sobre él. Se muele en un molino de sémola y se extrae un isarón de harina fina, tamizada a través de trece cedazos.',
      },
      omer_tenufah: {
        title: 'La mecedura del Ómer',
        subtitle: 'Hacia adelante y atrás, arriba y abajo',
        garmentBadge: 'Tras el Musaf del día',
        narration: 'Por la mañana se mezcla la harina con aceite y se coloca olíbano sobre ella. En el lado oriental, un Kóhen la mece hacia adelante y hacia atrás, hacia arriba y hacia abajo. La acerca a la esquina suroeste del altar, toma un puñado y lo quema sobre el altar. El resto lo comen los Kohanim. Junto con el Ómer se ofrece un cordero.',
      },
      omer_chadash_permitted: {
        title: 'El cereal nuevo queda permitido',
        subtitle: '«Lleno de harina y grano tostado»',
        garmentBadge: '16 de Nisán',
        narration: 'Ofrecido el Ómer, el cereal nuevo queda permitido de inmediato. Quienes salen de la Azará encuentran el mercado de Jerusalén lleno de harina y grano tostado. Los que habitan lejos pueden comer desde el mediodía, pues saben que el Beit Din no se demora en ello. Desde este día Israel cuenta siete semanas hasta Shavuot.',
      },
    },
  },
  rosh_hashanah: {
    title: 'Rosh Hashaná · El shofar y las trompetas',
    subtitle: '«Con trompetas y sonido de shofar»',
    badge: '1 de Tishrei',
    overview: 'En el Beit HaMikdash el shofar de Rosh Hashaná suena entre dos trompetas de plata. Su embocadura está revestida de oro. Las trompetas callan y el shofar continúa, porque el shofar es la mitzvá del día. Se ofrece el Musaf y el pueblo proclama a Hashem Rey sobre sí.',
    eraNote: '«En aquel día se tocará un gran shofar, y vendrán los perdidos en la tierra de Ashur y los desterrados en la tierra de Egipto, y se postrarán ante Hashem en el monte santo en Jerusalén». Aquí se muestra el orden de la Mishná.',
    stages: {
      rh_shofar_trumpets: {
        title: 'El shofar entre dos trompetas',
        subtitle: 'El shofar suena prolongado; las trompetas, breve',
        garmentBadge: 'En las puertas orientales',
        narration: 'Dos trompetas se sitúan junto al shofar. La Mishná (Rosh Hashaná 3:3) describe un cuerno recto de cabra montés chapado en oro lejos de los labios, mientras que el Rambam (Hiljot Shofar 1:1–2) y Rabí Yehudá dictaminan un cuerno curvo de carnero — alternable en vivo en el panel de Shittot. El shofar prolonga su toque y las trompetas lo acortan, pues la mitzvá del día es el shofar. Esto se realizaba únicamente en las puertas orientales y en Har HaBayit; en todo otro lugar suena solo el shofar.',
      },
      rh_musaf_offerings: {
        title: 'El Musaf del día',
        subtitle: '«¡Canten con alegría a Di-s, nuestra fortaleza!»',
        garmentBadge: 'Musaf',
        narration: 'El Musaf del día consta de un toro, un carnero y siete corderos, además de un macho cabrío como ofrenda por el pecado. También se ofrece el Musaf de Rosh Jódesh, porque la fecha coincide con ambos. Sobre el Musaf los Leviím cantan: «¡Canten con alegría a Di-s, nuestra fortaleza!». Con el Tamid de la tarde entonan: «La voz de Hashem hace temblar el desierto».',
      },
      rh_malchuyos: {
        title: 'El pueblo escucha de pie',
        subtitle: 'Maljuyot, Zijronot y Shofarot',
        garmentBadge: '«Tres de tres, tres veces»',
        narration: '«Digan delante de Mí en Rosh Hashaná Maljuyot, Zijronot y Shofarot: Maljuyot, para que Me proclamen Rey sobre ustedes; Zijronot, para que su recuerdo ascienda delante de Mí para bien. ¿Y con qué? Con el shofar». El pueblo permanece de pie con temor reverente y escucha los toques: tekiah, teruah y tekiah, tres veces.',
      },
    },
  },
  chanukas_habayis: {
    title: 'Janukat HaBayit · La dedicación del Santuario',
    subtitle: 'Cómo fue consagrada cada Casa',
    badge: 'Los días de la dedicación',
    overview: 'Moshé erigió el Mishkán y los príncipes trajeron carretas y presentes. Shlomó hizo subir el Arón y una nube llenó la Casa. Quienes regresaron de Bavel dedicaron la Segunda Casa con regocijo. Yejezkel relata siete días para el altar de la Casa futura. Elija una época para ver su propio relato.',
    eraNote: 'Yejezkel contempló en una visión cómo la gloria de Hashem entra en la Casa futura. Se le reveló cómo será consagrado su altar durante siete días.',
    stages: {
      chanukah_bayis_procession: {
        title: 'Los primeros días del altar',
        subtitle: '«Siete días expiarán el altar»',
        garmentBadge: 'Siete días',
        narration: 'A Yejezkel se le enseñan las leyes del altar para el día en que sea construido. Primero los Kohanim del linaje de Tzadok reciben un novillo como ofrenda por el pecado, y su sangre se aplica sobre los cuatro cuernos del altar. En el segundo día presentan un macho cabrío, y tras él un toro y un carnero. Así proceden durante siete días.',
      },
      chanukah_bayis_cloud: {
        title: 'La gloria viene del oriente',
        subtitle: '«Y la tierra resplandeció con Su gloria»',
        garmentBadge: 'La visión de Yejezkel',
        narration: 'Yejezkel es llevado a la puerta que mira al oriente. «La gloria del Di-s de Israel venía por el camino del oriente. Su voz era como el estruendo de muchas aguas, y la tierra resplandeció con Su gloria». La gloria ingresa a la Casa por aquella puerta. Un viento eleva a Yejezkel hasta el patio interior y la gloria de Hashem llena la Casa.',
      },
      chanukah_bayis_fire: {
        title: 'Un muro de fuego alrededor',
        subtitle: '«Y por gloria estaré en medio de ella»',
        garmentBadge: 'La promesa',
        narration: 'Hashem declara acerca de Jerusalén: «Yo seré para ella un muro de fuego alrededor, y por gloria estaré en medio de ella». La Guemará deduce de este versículo: «Encendí un fuego en Tzión y con fuego la reconstruiré». Aquí desciende fuego del cielo sobre el altar, como en el día de Shlomó. Esta representación es una elección del modelo.',
      },
      chanukah_bayis_feast: {
        title: 'Desde el octavo día en adelante',
        subtitle: '«Y los aceptaré»',
        garmentBadge: 'La promesa',
        narration: 'Concluidos los siete días, «desde el octavo día en adelante, los Kohanim ofrecerán sobre el altar sus holocaustos y sus ofrendas de paz, y los aceptaré». El pueblo se alegra frente a la Casa terminada. Sobre ella oye Yejezkel: «Estableceré Mi Santuario entre ellos para siempre». El banquete se muestra con fines didácticos.',
      },
    },
  },
  tu_bav_eitzim: {
    title: 'Tu BeAv · Korban Eitzim',
    subtitle: 'Las familias traen leña para el altar',
    badge: '15 de Av',
    overview: 'Nueve veces al año las familias llevan leña para el fuego del altar, y el más señalado de estos días es el 15 de Av. La leña se revisa en busca de gusanos en Lishkat HaEitzim y luego asciende al altar. Desde este día el sol pierde fuerza y ya no se corta más leña para el altar en ese año.',
    eraNote: 'Ninguna fuente consultada para este modelo describe la ofrenda de leña en la Casa futura. Yeshayahu anuncia que los árboles del Líbano vendrán para honrar el lugar del Santuario. Las escenas siguen el uso del Segundo Templo y se muestran en el patio exterior.',
    stages: {
      eitzim_procession: {
        title: 'La procesión de la leña',
        subtitle: 'Un día como Yom Tov para la familia',
        garmentBadge: 'Mañana',
        narration: 'En el Segundo Templo, los hijos de Zatú subían en esta fecha con leña sobre sus hombros. Los acompañaban Kohanim, Leviím y todo aquel que desconocía su tribu. Ofrecían holocaustos voluntarios y aquella jornada era para ellos como un Yom Tov. Aquí las familias recorren el patio exterior.',
      },
      eitzim_lishkah: {
        title: 'Inspección de la leña',
        subtitle: 'Un leño con gusanos no es apto para el altar',
        garmentBadge: 'Lishkat HaEitzim',
        narration: 'En el Segundo Templo esto se realizaba en la cámara nororiental de Ezrat Nashim. Los Kohanim que no podían servir por algún defecto físico buscaban gusanos en la madera. Todo leño en el que se hallaba un gusano quedaba descalificado para el altar. Yejezkel no menciona dicha cámara, por lo que la mesa se ubica al norte del patio exterior.',
      },
      eitzim_maarachah: {
        title: 'La leña sobre el altar',
        subtitle: '«El día de la rotura del hacha»',
        garmentBadge: 'Después del mediodía',
        narration: 'Los Kohanim llevan los nuevos troncos por la rampa y los acomodan ordenadamente sobre el fuego del altar. Entre los troncos dejan espacio para astillas delgadas con las que encenderlos. Desde el 15 de Av el sol declina y la madera recién cortada no seca bien; por ello en este día se deja de talar leña para el altar y se lo denomina «el día de la rotura del hacha».',
      },
    },
  },
  chanukah_kislev: {
    title: 'Jánuca · Restauración del altar y de la Menorah',
    subtitle: 'Una vasija de aceite, ocho días de luz',
    badge: 'Desde el 25 de Kislev',
    overview: 'Los griegos habían profanado el altar y todo el aceite del Heijal. Los Jashmonaim retiraron las piedras antiguas y erigieron un altar nuevo. Hallaron una única vasija de aceite con el sello del Kóhen Gadol; contenía aceite para un día y ardió durante ocho. Al año siguiente se instituyeron estos días para el Hallel y la acción de gracias.',
    eraNote: 'La haftará de Shabat Jánuca es la visión de Zejariá: una Menorah totalmente de oro con siete lámparas y las palabras «No con ejército ni con fuerza, sino con Mi espíritu». Las escenas relatan lo sucedido en el Segundo Templo y se muestran aquí con fines didácticos en la Casa futura.',
    stages: {
      chanukah_altar_stones: {
        title: 'Se retiran las piedras antiguas',
        subtitle: 'Un nuevo altar de piedras íntegras',
        garmentBadge: 'Antes del encendido',
        narration: 'Los reyes griegos habían empleado el altar para la idolatría. Los Jashmonaim no quebraron sus piedras, pues la Torá exige piedras enteras sobre las que no haya pasado hierro. Las depositaron en resguardo en la cámara nororiental de Beit HaMoked. Luego construyeron un nuevo altar de piedras enteras y lo recubrieron con cal blanca.',
      },
      chanukah_cruse_of_oil: {
        title: 'Una vasija de aceite',
        subtitle: 'Con el sello del Kóhen Gadol',
        garmentBadge: '25 de Kislev',
        narration: 'Cuando los griegos entraron en el Heijal, contaminaron todo el aceite que allí había. Los Jashmonaim buscaron y encontraron una sola vasija que aún conservaba el sello intacto del Kóhen Gadol. Tenía aceite suficiente para un día. Preparar aceite nuevo puro habría tomado ocho días, entre prensar las aceitunas y extraer su aceite.',
      },
      chanukah_menorah_miracle: {
        title: 'La Menorah arde ocho días',
        subtitle: 'Espetones de hierro recubiertos de estaño',
        garmentBadge: 'Las ocho noches',
        narration: 'En el Segundo Templo ya no estaba la Menorah de oro. Los Jashmonaim fabricaron una con espetones de hierro recubiertos de estaño, y sus siete lámparas ardieron durante ocho noches con el aceite de un solo día. Para esta escena, aquella Menorah ocupa el lugar de la de oro. Cuando prosperaron, la hicieron de plata, y más adelante de oro.',
      },
      chanukah_hallel: {
        title: 'Hallel y acción de gracias',
        subtitle: 'Instituidos para todos los años venideros',
        garmentBadge: 'Un año después',
        narration: '«Al año siguiente fijaron estos días como días festivos, con Hallel y acción de gracias». Los Leviím cantan sobre su plataforma y el pueblo les responde. El Hallel completo se recita cada uno de los ocho días. En Al HaNisim seguimos proclamando: «Y encendieron luces en Tus patios sagrados».',
      },
    },
  },
};

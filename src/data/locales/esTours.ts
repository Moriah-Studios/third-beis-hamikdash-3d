/**
 * Paquete de superposición en español (`es`) para los 6 recorridos guiados.
 *
 * Traducción directa de la fuente canónica en inglés `GUIDED_TOURS` (`src/data/guidedTours.ts`).
 * Convención reverente: se emplea siempre «Hashem», «Di-s» o «el Eterno».
 * Registro formal («usted»), tipografía española (`¿…?`, `¡…!`, `«…»`).
 */
import type { LocaleTourOverlay } from './types';

export const ES_TOURS: Readonly<Record<string, LocaleTourOverlay>> = {
  first_visit: {
    title: 'Primera visita: de Har HaBayit al Devir',
    subtitle: 'Recorra desde las puertas meridionales del Segundo Beit HaMikdash hasta el Kodesh HaKodashim.',
    stops: {
      visit_overview: {
        title: 'Har HaBayit',
        concise: '¡Bienvenido! Este es Har HaBayit, la montaña donde se alzó el Beit HaMikdash. El alto edificio blanco es la Casa de Hashem. Es ancho al frente y estrecho atrás, como un león. Comenzaremos en las puertas y llegaremos hasta la sala más sagrada. ¿Está usted listo?',
        full: 'Bienvenido a Har HaBayit, el Monte del Templo en Jerusalén. Este es el Segundo Beit HaMikdash tras la reconstrucción de Herodes, la Casa que la Mishná Middot describe amá por amá. En este modelo, una amá equivale a alrededor de cuarenta y ocho centímetros. El Monte sagrado es un cuadrado de quinientas amot por cada lado. La mayor parte de su espacio abierto se extiende hacia el sur. Le sigue en tamaño el este, luego el norte, y la parte más pequeña está en el oeste. Observe cómo la santidad asciende peldaño a peldaño. Primero viene el Monte mismo y luego el Jeil. Después siguen Ezrat Nashim, Ezrat Yisrael y Ezrat Kohanim. Por último se hallan el Heijal y el Kodesh HaKodashim. Recorreremos ese mismo camino, desde las puertas del sur hasta la sala más interior. El alto edificio blanco es la Casa. Es ancho al frente y estrecho en la parte posterior, y la Mishná lo compara con un león.',
      },
      visit_southern_gates: {
        title: 'Las escaleras meridionales y el patio exterior',
        concise: 'Personas de todos los rincones de la tierra llegaban hasta aquí. Subían por estas amplias escaleras y entraban por las puertas de Juldá. Se quitaban el calzado porque este es un lugar sagrado. Todos entraban por el lado derecho. Si alguien estaba afligido y caminaba en sentido contrario, la gente se detenía a consolarlo.',
        full: 'Los peregrinos subían estas amplias escaleras meridionales hasta las dos puertas de Juldá. Pasajes abovedados los conducían hacia arriba, por debajo del muro sur, y salían a Har HaBayit. Antes de entrar dejaban a un lado su bastón, su calzado y su cinturón para el dinero, y limpiaban el polvo de sus pies. Nadie puede usar esta montaña como atajo. Todos entraban por la derecha, recorrían el perímetro y salían por la izquierda. Solo quien atravesaba un duelo o aflicción iba en sentido contrario, y la gente le preguntaba el motivo. Si respondía: «Estoy de duelo», le contestaban: «Que Aquel que mora en esta Casa lo consuele». Ahora elévese con nosotros sobre el muro. Alrededor de los patios corre el Soreg, una verja enrejada de diez tefajim de altura. En su interior se halla el Jeil, de diez amot de ancho. Doce escalones bajos, de media amá de altura cada uno, suben hacia los patios.',
      },
      visit_ezras_nashim: {
        title: 'Ezrat Nashim y los escalones de Nikanor',
        concise: 'Este gran patio abierto es Ezrat Nashim. En Sukot había aquí una gran celebración nocturna, con música, danza y enormes lámparas doradas. Su luz iluminaba toda Jerusalén. ¿Puede contar los escalones? Hay quince, y los Leviím se detenían sobre ellos para cantar a Hashem.',
        full: 'Esta es Ezrat Nashim, un patio abierto de ciento treinta y cinco amot por cada lado. En cada esquina se levanta una cámara sin techo. Una servía a los nazireos, otra guardaba la madera para el altar, otra servía a quienes se habían curado de tzaraat y otra almacenaba vino y aceite. Alrededor del patio se construyó una galería para Simjat Beit HaShoevá en Sukot, con las mujeres arriba y los hombres abajo. En aquellas noches ardían aquí lámparas de oro, y la Mishná afirma que cada patio de Jerusalén quedaba iluminado por ellas. Ahora mire hacia el oeste. Quince escalones curvos, con la forma de la mitad de una era redonda, ascienden hasta la puerta de Nikanor. Corresponden a los quince cantos de Shir HaMaalot en Tehilim, y los Leviím se colocaban sobre ellos con sus instrumentos para cantar. Las demás puertas estaban revestidas de oro. Las puertas de Nikanor permanecieron de bronce porque se obró un milagro con ellas. Algunos dicen que fue porque su bronce brillaba como el oro.',
      },
      visit_mizbeach: {
        title: 'Mizbeaj HaOlá',
        concise: 'Este es el gran Mizbeaj, el altar. Es tan ancho como una casa grande. Los Kohanim suben por una rampa y no por escalones. Un fuego arde en lo alto todo el día y toda la noche. Ninguna herramienta de hierro tocó jamás estas piedras, porque el hierro se usa para herir, y el Mizbeaj trae paz y vida.',
        full: 'Por la puerta llegamos a la Azará y al gran altar exterior, el Mizbeaj HaOlá. Su base mide treinta y dos amot por cada lado, más de quince metros. Una rampa asciende hacia él desde el sur, porque la Torá prohíbe subir por escalones. Las piedras fueron excavadas enteras de tierra virgen, y ningún hierro se alzó sobre ellas. La Mishná explica la razón: el hierro fue creado para acortar la vida del hombre, y el altar fue creado para prolongarla; no es justo alzar aquello que acorta sobre aquello que prolonga. El altar se blanqueaba dos veces al año, una para Pésaj y otra para Sukot. Una línea roja rodea su mitad para separar el lugar de la sangre superior del lugar de la sangre inferior. El fuego en la cima nunca debe extinguirse. Entre el altar y la Casa se encuentra el Kiyor, donde los Kohanim se lavan las manos y los pies antes de servir. Desde allí, doce escalones suben al Ulam.',
      },
      visit_ulam_heichal: {
        title: 'El Ulam y el Heijal',
        concise: '¡Observe qué alta es la entrada! En el interior se encuentra el Heijal, una sala que resplandece en oro. A la izquierda está la Menorah. A la derecha está el Shulján con su pan especial. En el centro se halla el pequeño altar de oro para la fragante Ketoret. Solo los Kohanim pueden entrar para servir a Hashem.',
        full: 'La fachada de la Casa se eleva a cien amot de altura. El portal del Ulam, el vestíbulo de entrada, tiene cuarenta amot de alto y veinte de ancho. Cinco grandes vigas cruzan la parte superior, cada una más larga que la que está debajo de ella. Una vid de oro se erguía a la entrada del Heijal. Quien ofrecía una hoja, una uva o un racimo de oro lo traía y allí se colgaba. Cada mañana se abría la gran puerta, y la Mishná enseña que su sonido se escuchaba hasta Yerijó. Ahora miramos hacia el interior del Heijal. Mide cuarenta amot de largo, veinte de ancho y cuarenta de alto. A la izquierda, en el sur, se halla la Menorah de oro. A la derecha, en el norte, se halla el Shulján con el Lejem HaPanim. Entre ambos, un poco más cerca de la puerta, está el altar de oro para la Ketoret. Solo los Kohanim entran aquí, y únicamente para cumplir la Avodá. Al fondo cuelgan las cortinas, y detrás de ellas se encuentra el Kodesh HaKodashim.',
      },
      visit_kodesh_hakodashim: {
        title: 'Kodesh HaKodashim',
        concise: 'Este es el lugar más sagrado del mundo entero. Solo el Kóhen Gadol entraba aquí, y únicamente en Yom Kipur. Hace mucho tiempo el Arón reposaba sobre esta piedra. En el Segundo Beit HaMikdash había sido ocultado, y solo quedó la piedra. Rogamos que Hashem reconstruya el Beit HaMikdash muy pronto. ¡Gracias por acompañarnos!',
        full: 'Este es un lugar al que entraba una sola persona, un solo día del año. En el Segundo Beit HaMikdash colgaban aquí dos cortinas separadas por una amá. La cortina exterior se plegaba abierta hacia el sur, y la interior hacia el norte. En Yom Kipur, el Kóhen Gadol caminaba entre ambas con la Ketoret y penetraba en el Kodesh HaKodashim. La sala mide veinte amot de largo y veinte amot de ancho. No había Arón en esta Casa. Jazal enseñan que el rey Yoshiyahu lo había ocultado. Lo que permaneció fue la Even HaShtiyah, la Piedra de Fundación, a tres dedos de altura sobre el suelo. El Kóhen Gadol colocaba el incensario con brasas sobre la piedra y depositaba la Ketoret encima, y toda la sala se llenaba de humo. Luego salía y pronunciaba una oración. La hacía breve, para no atemorizar al pueblo que lo esperaba. Aquí concluye nuestro recorrido, en silencio. Que merezcamos ver la Casa reconstruida prontamente en nuestros días, con el Arón de vuelta en su lugar.',
      },
    },
  },
  sacred_vessels: {
    title: 'Conozca los recipientes sagrados',
    subtitle: 'Seis vasos sagrados, desde el Arón HaBrit hasta el gran altar exterior.',
    stops: {
      vessel_aron: {
        title: 'Arón HaBrit',
        concise: 'Este es el Arón, el vaso más sagrado de todos. Es una caja de madera revestida de oro por dentro y por fuera. Las Lujot que Hashem entregó a Moshé se guardan en su interior. Arriba hay dos Keruvim de oro con sus alas extendidas. Y aquí hay un prodigio: el Arón estaba en la sala, ¡pero no ocupaba ningún espacio!',
        full: 'Comenzamos en la sala más interior, con el Arón HaBrit. En este modelo reposa sobre la Even HaShtiyah, en su lugar dentro del Kodesh HaKodashim. La Torá indica sus medidas: dos amot y media de largo, una y media de ancho y una y media de alto. Betzalel construyó tres cajas, una dentro de otra. La caja intermedia es de madera de acacia, y las cajas exterior e interior son de oro puro. Dentro reposan las Lujot, las tablas enteras junto con las quebradas. Encima está la Kaporet, una cubierta de oro puro. De sus dos extremos se elevan los Keruvim, con las alas extendidas hacia arriba y los rostros vueltos el uno hacia el otro. De entre ellos hablaba Hashem con Moshé. Los varales permanecen en sus anillos y nunca se retiran. Jazal nos transmitieron una maravilla sobre este lugar: la sala mide veinte amot de ancho y desde cada costado del Arón hasta el muro se medían diez amot completas. El Arón no ocupaba lugar en absoluto.',
      },
      vessel_menorah: {
        title: 'La Menorah',
        concise: 'Aquí está la Menorah de oro. Fue forjada de una sola gran pieza de oro, y nada fue pegado ni añadido. ¡Cuente las lámparas: una, dos, tres, cuatro, cinco, seis, siete! El Kóhen sube tres pequeños escalones para alcanzarlas. Las llena con aceite puro de oliva, y brillan durante toda la noche.',
        full: 'En el lado sur del Heijal se levanta la Menorah. Tiene dieciocho tefajim de altura, que equivalen a tres amot, y toda ella fue batida de una sola pieza maciza de oro puro. No se le unió ninguna parte aparte. Seis brazos salen del tallo central, tres a cada lado. El modelo los muestra rectos e inclinados, tal como en el dibujo del Rambam. Si cuenta los adornos encontrará veintidós cálices, once botones y nueve flores. Jazal dicen que a Moshé le resultó difícil concebir la Menorah, hasta que Hashem le mostró una Menorah de fuego. Las siete lámparas arden con aceite puro de oliva. Cada lámpara recibe medio log, suficiente para durar la noche más larga del invierno. Las llamas de ambos lados se inclinan hacia la lámpara central. Frente a la Menorah hay una piedra con tres escalones. El Kóhen se para sobre ella para alcanzar las lámparas, y apoya allí el aceite y los utensilios mientras trabaja.',
      },
      vessel_shulchan: {
        title: 'El Shulján y el Lejem HaPanim',
        concise: 'Esta mesa dorada es el Shulján. Sobre ella reposan doce panes especiales, el mismo número que las tribus de Israel. Los Kohanim traen panes nuevos cada Shabat. Hashem realizó aquí un milagro: ¡después de una semana entera, el pan anterior seguía tan fresco como si acabara de ser horneado!',
        full: 'Frente a la Menorah, en el lado norte, se halla el Shulján. Es una mesa de madera de acacia revestida de oro puro, de dos amot de largo, una amá de ancho y una y media de alto, con un borde dorado alrededor. Sobre ella reposan los doce panes del Lejem HaPanim, en dos pilas de seis. Soportes dorados sostienen las pilas, y medias cañas de oro se colocan entre los panes para que circule el aire. Junto al pan hay dos copas de incienso puro (levoná). Cada Shabat, nuevos panes reemplazan a los anteriores. Un grupo de Kohanim retira el pan anterior mientras otro desliza el nuevo, de modo que la mesa nunca quede vacía ante Hashem. Cuando los peregrinos acudían en las festividades, los Kohanim levantaban la mesa y les mostraban el pan: «Miren cuán queridos son ustedes ante Hashem», decían. Tras una semana completa, los panes estaban tan frescos como el día en que se colocaron.',
      },
      vessel_mizbeach_hazahav: {
        title: 'Mizbeaj HaZahav',
        concise: 'Este pequeño altar de oro es únicamente para la Ketoret. La Ketoret es una mezcla de once especias de aroma maravilloso. Un Kóhen la coloca sobre brasas ardientes y un humo dulce sube en línea recta. Lo hace cada mañana y cada tarde. ¡Cada Kóhen anhelaba que llegara su turno!',
        full: 'Entre la Menorah y el Shulján, un poco más cerca de la entrada, se encuentra el Mizbeaj HaZahav, el altar de oro. Mide una amá de largo, una amá de ancho y dos amot de alto. Está hecho de madera de acacia y revestido de oro puro en su techo, sus lados y sus cuatro cuernos, con una moldura dorada alrededor. Aquí no se ofrece ningún animal. Este altar es para la Ketoret, una mezcla de once especias aromáticas. Se ofrece dos veces al día: por la mañana, cuando se preparan las lámparas, y por la tarde, cuando se encienden. Un Kóhen extiende brasas encendidas en la parte superior. Otro vierte la Ketoret sobre ellas y se eleva una columna recta de humo fragante. Esta Avodá era tan preciada que se celebraba un sorteo entre los Kohanim que nunca la habían realizado. Una vez al año, en Yom Kipur, el Kóhen Gadol aplica sangre en los cuatro cuernos para expiar por Israel. La Torá llama a este altar «santidad de santidades» para Hashem.',
      },
      vessel_kiyor: {
        title: 'El Kiyor',
        concise: 'Este es el Kiyor, una gran fuente de cobre. Los Kohanim se lavan aquí las manos y los pies antes de servir a Hashem. Tiene doce surtidores para que doce Kohanim puedan lavarse al mismo tiempo. El primer Kiyor fue hecho con los espejos de las mujeres judías en el desierto, y Hashem apreció mucho su ofrenda.',
        full: 'Salimos hacia la Azará. Entre el Ulam y el altar, algo desplazado hacia el sur, se halla el Kiyor. Es un depósito de cobre sobre una base de cobre. Antes de cada servicio, los Kohanim se lavan aquí las manos y los pies. La mano derecha se apoya sobre el pie derecho y la mano izquierda sobre el pie izquierdo, y se lavan juntos. La Torá advierte que un Kóhen que sirve sin lavarse pone en peligro su vida. El primer Kiyor fue elaborado con los espejos de las mujeres de Israel. Rashi nos cuenta que Moshé no quería aceptarlos. Hashem le dijo: «Acéptalos, pues estos son más queridos para Mí que todo lo demás». Con aquellos espejos, las mujeres habían dado esperanza a sus esposos en Mitzrayim. Más tarde, Ben Katín fabricó doce surtidores para que doce Kohanim pudieran lavarse simultáneamente. También construyó una rueda que sumergía el depósito en un pozo cada noche, para conservar el agua apta hasta la mañana.',
      },
      vessel_mizbeach_haolah: {
        title: 'Mizbeaj HaOlá',
        concise: 'Este es el vaso más grande de todos, el gran Mizbeaj. Se levanta al aire libre, bajo el cielo. Los Kohanim suben por la larga rampa hasta el fuego. Este lugar es muy especial: Avraham y Yitzjak estuvieron aquí mismo hace mucho tiempo. ¡Un día próximo, el Mizbeaj será reconstruido en este mismo sitio!',
        full: 'El último vaso de nuestro recorrido es también el mayor. El Mizbeaj HaOlá se alza bajo cielo abierto en el centro de la Azará. Su base mide treinta y dos amot por cada lado y, con sus cuatro cuernos, alcanza cincuenta y ocho tefajim de altura. Está construido en niveles. Abajo está el Yesod, el cimiento. Encima corre el Sóvev, la cornisa por donde caminan los Kohanim. La gran rampa, el Kévesh, asciende desde el sur. Dos rampas estrechas se bifurcan de ella, una hacia el cimiento y otra hacia la cornisa. Arriba se disponen tres hogueras: una es el gran fuego para las ofrendas, otra suministra brasas para la Ketoret y la tercera garantiza que la llama nunca se apague. El Rambam escribe que el lugar de este altar es exacto y jamás debe moverse. Aquí ató Avraham a Yitzjak. Aquí edificó Nóaj su altar al salir del arca, y aquí ofreció Adam su sacrificio. Cuando el altar se reconstruya, se erigirá en este mismo punto.',
      },
    },
  },
  day_in_mikdash: {
    title: 'Un día en el Beit HaMikdash',
    subtitle: 'Siga la Avodá desde antes del amanecer hasta la guardia nocturna.',
    stops: {
      day_terumas_hadeshen: {
        title: 'Antes del amanecer: Terumat HaDeshen',
        concise: '¡Silencio, aún es de noche! Los Kohanim ya están despiertos. Realizan un sorteo para decidir quién cumplirá la primera tarea. El ganador sube por la rampa completamente solo, a la luz del fuego. Recoge algo de ceniza con una pala de plata. Incluso limpiar es un gran honor en la Casa de Hashem.',
        full: 'Todavía está oscuro y el día en el Mikdash ya ha comenzado. Los Kohanim que desean retirar las cenizas se levantan temprano y se sumergen en la mikve antes de que llegue el encargado. Antiguamente corrían compitiendo rampa arriba por este honor. Después de que un Kóhen fue empujado y se fracturó una pierna, el tribunal instauró un sorteo en su lugar. El elegido se lava en el Kiyor y sube solo. No lleva lámpara; camina a la luz del fuego del altar. Con una pala de plata recoge brasas consumidas de la parte interior del fuego, desciende por la rampa y las deposita en el suelo junto a su lado oriental. Esto es Terumat HaDeshen, el primer servicio del día. Luego sus hermanos corren a lavarse y a disponer madera fresca. El día comienza con cenizas, y cada Kóhen anhela ese honor.',
      },
      day_morning_tamid: {
        title: 'Amanecer: el Tamid matutino',
        concise: 'Un Kóhen mira al cielo y grita: «¡Barkai! ¡Ya amanece!». Ahora comienza la primera ofrenda del día. Es un cordero llamado Tamid, que significa «siempre», porque se ofrece cada día. Pertenece a todo el pueblo de Israel en conjunto, y cada persona tiene una parte en él.',
        full: 'El encargado envía a un Kóhen a observar el cielo. Cuando aparece la luz, él exclama: «¡Barkai! ¡Ya brilla la mañana!». Matyá ben Shmuel enseñó que le preguntan si todo el oriente está iluminado hasta Jevrón, y él responde que sí. Ahora traen el cordero del Tamid matutino. Ha sido examinado para descartar cualquier defecto, y le dan agua en una copa de oro. Se abre la gran puerta del Heijal y solo al escuchar su sonido se degüella el cordero, en los anillos del lado norte del altar. Un Kóhen recoge la sangre en un vaso sagrado y la lleva al altar. La Torá ordena dos corderos diarios, uno por la mañana y otro por la tarde. Pertenecen a todo Israel, y el medio shekel de cada judío tiene parte en ellos. Hombres de Israel permanecen junto a la ofrenda en representación de toda la nación.',
      },
      day_menorah: {
        title: 'En el Heijal: el cuidado de la Menorah',
        concise: 'Dos Kohanim entran en la sala dorada. Uno limpia las cenizas del pequeño altar de oro. El otro atiende la Menorah: retira las mechas usadas, limpia cada lámpara y vierte aceite de oliva fresco. En una lámpara ocurrió un milagro: seguía ardiendo para mostrar que Hashem está con nosotros.',
        full: 'Mientras se prepara el Tamid, dos Kohanim ingresan en el Heijal. Uno retira las cenizas del altar de oro, recogiéndolas con las manos en una cesta dorada llamada Tení. El otro se acerca a la Menorah con una jarra de oro, el Kuz. Retira las mechas y el aceite anteriores, limpia cada lámpara y coloca mechas nuevas y aceite puro de oliva. No termina las siete a la vez: atiende cinco lámparas, y las dos últimas aguardan hasta que regresa por segunda vez. La Torá exige el aceite más puro, de aceitunas trituradas para la luz. Una lámpara fue una señal para el mundo entero: recibía la misma medida de aceite que las demás, pero con ella se encendían las otras y con ella se concluía. Jazal llaman a esto un testimonio de que la Shejiná reposa entre Israel.',
      },
      day_ketores: {
        title: 'La Ketoret',
        concise: '¡Un tañido resuena! Un Kóhen arroja la Magrefá, una gran pala, y su sonido llena toda Jerusalén. Ahora cada uno corre a su puesto. Un Kóhen entra completamente solo en la sala dorada. Coloca la Ketoret sobre las brasas y una nube aromática se eleva hacia Hashem.',
        full: 'Se ha celebrado el sorteo para la Ketoret, y el encargado ha proclamado: «¡Quienes nunca hayan ofrecido la Ketoret, vengan a echar suertes!». Camino al Heijal, un Kóhen arroja la Magrefá, una gran pala, entre el Ulam y el altar. La Mishná relata que sonaba tan fuerte que en Jerusalén las personas no podían oírse hablar unas a otras. Cada Kóhen que la oye sabe que sus hermanos entran a inclinarse, y corre a unirse a ellos. Cada Leví sabe que sus hermanos entran a cantar, y también corre. Adentro, un Kóhen extiende las brasas sobre el altar de oro, se inclina y sale. La gente se aparta del espacio entre el Ulam y el altar. Un solo Kóhen permanece adentro, a solas con la nube de Ketoret, esperando la señal del encargado. Entonces la ofrece, se inclina y sale.',
      },
      day_shir: {
        title: 'La bendición y el canto del día',
        concise: 'Los Kohanim alzan sus manos y bendicen a todo Israel. Luego suenan las trompetas y los Leviím cantan. Cada día de la semana tiene su propio canto de Tehilim. Cuando la música se detiene un instante, todos se inclinan ante Hashem. ¡Hoy aún recitamos estos cantos en nuestras oraciones!',
        full: 'Los Kohanim se sitúan en los escalones del Ulam y levantan sus manos por encima de sus cabezas. Bendicen al pueblo con los tres versículos de Birkát Kohanim, y en el Mikdash la recitan como una sola bendición. Luego llega la libación de vino. Dos Kohanim tocan trompetas de plata. Mientras se vierte el vino sobre el altar, el Segán agita un lienzo, Ben Arzá golpea el címbalo y los Leviím comienzan a cantar. En cada pausa del canto suenan las trompetas y todo el pueblo se postra. Cada día de la semana tiene su propio salmo. El domingo cantan: «De Hashem es la tierra y todo lo que la llena». En Shabat cantan: «Un salmo, un canto para el día de Shabat». La Mishná lo llama un canto para el tiempo venidero, para el día que será enteramente Shabat. Todavía recitamos estos mismos salmos al final de las oraciones matutinas.',
      },
      day_seder_hakorbanos: {
        title: 'Orden de las ofrendas (Seder HaKorbanot)',
        concise: 'Mire al norte del altar. El hombre que trae una Olá apoya ambas manos sobre la cabeza del animal. Esto se llama Semijá. ¿Puede ver el cuenco que sostiene el Kóhen? Se llama Mizrak.',
        full: 'Entre la ofrenda de la mañana y la de la tarde, observe cómo se ofrece una Olá. El dueño apoya ambas manos sobre la cabeza del animal y confiesa sus faltas. Inmediatamente después, el animal es sacrificado al norte del altar. Un Kóhen recibe la sangre en un Mizrak y la lleva al altar.',
      },
      day_evening_tamid: {
        title: 'Por la tarde: el segundo Tamid',
        concise: 'Ha llegado la tarde y los Kohanim traen el segundo cordero del día. Vuelven a ofrecer la Ketoret. Después, un Kóhen enciende las siete lámparas de la Menorah, que resplandecen hasta la mañana. Cuando rezamos Minjá por la tarde, recordamos este momento en el Beit HaMikdash.',
        full: 'Durante todo el día las personas han traído sus propias ofrendas. Ahora el sol desciende hacia el oeste y ha llegado la hora del segundo cordero, el Tamid de la tarde. En un día ordinario se sacrifica a las ocho horas y media del día y se ofrece a las nueve y media. Vuelve el orden de la mañana, con la sangre, la Ketoret, el vino y el canto. Por norma, solo el sacrificio de Pésaj puede seguir a este Tamid, de modo que cierra las ofrendas del día. Luego el Kóhen enciende las siete lámparas de la Menorah. La Torá dispone que ardan desde la tarde hasta la mañana. Nuestras oraciones preservan esos mismos horarios. Jazal establecieron Shajarit en correspondencia con el Tamid matutino y Minjá con el Tamid vespertino. Cuando nos ponemos de pie para rezar, ocupamos el lugar de aquel servicio.',
      },
      day_night_watch: {
        title: 'De noche: los guardias del Mikdash',
        concise: 'Ahora es de noche y las puertas están cerradas. Hay guardias apostados en veinticuatro lugares alrededor. No temen a ladrones: están aquí para honrar la Casa de Hashem, como guardias en el palacio de un rey. Cuando se encuentran dicen: «Shalom, todo está en paz». Buenas noches, Beit HaMikdash. ¡Esperamos verlo pronto!',
        full: 'Las puertas están cerradas con llave y los patios permanecen en silencio. Sobre el altar, las últimas partes de las ofrendas pueden arder hasta la mañana. Durante toda la noche el Beit HaMikdash es custodiado en veinticuatro puestos. Los Kohanim vigilan en tres de ellos y los Leviím en veintiuno. La Casa no necesita guardias para su seguridad; el Rambam explica que están allí por su honor, pues no se compara un palacio con guardias a uno que carece de ellos. El encargado de Har HaBayit recorre cada puesto precedido por antorchas, y cada guardia se pone de pie y lo saluda: «Shalom para usted». En Beit HaMoked una hoguera abriga a los Kohanim, y los ancianos duermen con las llaves de la Azará bajo su cuidado. Antes del amanecer, los Kohanim recorrerán el patio con dos antorchas; al encontrarse dirán: «Shalom, todo está en paz». Y el día del Mikdash comenzará otra vez. Que merezcamos verlo pronto, con nuestros propios ojos.',
      },
    },
  },
  maseches_middos: {
    title: 'Tratado Middot, capítulos 1–5 · Puerta por puerta',
    subtitle: 'El recorrido propio de la Mishná por el Segundo Templo, desde las guardias nocturnas hasta Lishkat HaGazit.',
    stops: {
      middos_watches_gates: {
        title: 'Las guardias nocturnas y las cinco puertas de Har HaBayit',
        concise: 'Durante toda la noche había guardias alrededor del Beit HaMikdash, en veinticuatro puestos. Un oficial pasaba con antorchas y cada guardia le decía: «¡Shalom para usted!». El monte tenía cinco puertas. La mayoría entraba por las dos grandes puertas del sur, llamadas puertas de Juldá. La puerta del este tenía una imagen de la ciudad de Shushán.',
        full: 'Masejet Middot significa el tratado de las medidas. Sin embargo, no comienza con un número, sino con personas que permanecen despiertas. Los Kohanim montaban guardia en tres lugares: en Beit Avtinas, en Beit HaNitzotz y en Beit HaMoked. Los Leviím vigilaban en otros veintiún puestos: en las puertas y esquinas del Monte, en las puertas y esquinas de la Azará, junto a dos de sus cámaras y detrás de la Casa. El oficial de Har HaBayit hacía sus rondas con antorchas delante de él, y cada guardia se levantaba y lo saludaba: «Shalom para usted». Ahora la primera luz toca los muros. La Mishná enumera cinco puertas de Har HaBayit. Las dos puertas de Juldá en el sur servían para entrar y salir. Kiponus estaba en el oeste. Tadí estaba en el norte, y la Mishná indica que no se utilizaba. Sobre la puerta oriental había una representación de Shushán, la capital. Por esa puerta salían el Kóhen que quemaba la vaca roja (Pará Adumá), la vaca misma y todos sus ayudantes, rumbo al Monte de los Olivos.',
      },
      middos_moked: {
        title: 'Beit HaMoked y las siete puertas de la Azará',
        concise: '¿Ve usted la cúpula redonda? Es Beit HaMoked, la casa del fuego cálido. Los Kohanim caminaban descalzos sobre fríos pisos de piedra, así que acudían allí a calentarse. Por la noche dormían en este lugar. Las llaves del Beit HaMikdash estaban guardadas en el suelo, bajo una losa de mármol con un anillo. Siete puertas conducían al patio sagrado.',
        full: 'Siete puertas daban acceso a la Azará: tres en el norte, tres en el sur y una en el este. En el sur estaban la Puerta del Encendido, la Puerta de los Primogénitos y la Puerta del Agua. En el este estaba la puerta de Nikanor. En el norte estaban la Puerta de la Chispa, la Puerta del Korbán y la puerta de Beit HaMoked. Aquí se halla Beit HaMoked mismo, la Casa del Hogar, una amplia sala abovedada. Cuatro pequeños recintos se abrían hacia ella: dos se asentaban sobre suelo sagrado y dos sobre suelo ordinario, y una línea de piedras indicaba dónde terminaba uno y comenzaba el otro. En una de las salas los Jashmonaim habían guardado las piedras del altar que los reyes griegos profanaron. Bancos de piedra rodeaban el salón. Los ancianos de la familia de turno dormían sobre ellos con las llaves de la Azará bajo su custodia. Los jóvenes Kohanim dormían en el suelo, cada uno sobre su propia estera. En el piso había una losa de mármol con un anillo. Al llegar la hora de cerrar, alzaban la losa por el anillo y tomaban las llaves de la cadena que colgaba debajo. Un Kóhen cerraba las puertas desde adentro y un Leví dormía afuera.',
      },
      middos_soreg_nashim: {
        title: 'El Soreg, el Jeil y las cuatro cámaras de las esquinas',
        concise: 'Esta cerca baja se llama el Soreg. En cierta ocasión, enemigos abrieron trece brechas en ella. El pueblo de Israel reparó cada brecha y se inclinó para agradecer a Hashem. Más allá de la cerca hay un patio enorme con una sala en cada esquina. En una sala, los Kohanim revisaban cada trozo de madera: si hallaban siquiera un pequeño gusano, la madera no podía subir al Mizbeaj.',
        full: 'En el interior del Monte se alzaba el Soreg, una verja enrejada de diez tefajim de altura. Los reyes griegos abrieron brechas en él en trece puntos. Las brechas fueron cerradas nuevamente y se instituyeron trece inclinaciones frente a ellas; así un lugar de daño se convirtió en un lugar de gratitud. Dentro del Soreg se extendía el Jeil, de diez amot de ancho, y doce escalones de media amá de alto por media amá de fondo cada uno. Encima está Ezrat Nashim, de ciento treinta y cinco amot por cada lado. Tiene una cámara descubierta en cada esquina, de cuarenta por cuarenta amot. En el sureste, los nazireos cocinaban sus ofrendas de paz, se cortaban el cabello y lo arrojaban bajo la olla. En el noreste, Kohanim con algún defecto físico inspeccionaban la leña para el altar; cualquier pieza con gusanos quedaba descalificada. En el noroeste estaba la cámara de los metzoraim. Acerca del suroeste, Rabí Eliézer ben Yaakov dijo: «He olvidado para qué servía». Aba Shaúl lo recordó: allí se almacenaban vino y aceite, y se llamaba la Casa de los Aceites. La Mishná conserva incluso aquel instante de olvido, pues solo quiere transmitirnos la verdad pura.',
      },
      middos_nikanor_levels: {
        title: 'Quince escalones, Sháar Nikanor y los niveles de la Azará',
        concise: 'Quince escalones curvos suben hasta la puerta de Nikanor. Los Leviím se detenían sobre ellos y cantaban alabanzas a Hashem. ¡Busque las pequeñas puertas junto a los escalones! Allí guardaban los Leviím sus arpas y címbalos. Cada parte del Beit HaMikdash es más alta que la anterior: acercarse a Hashem significa ascender.',
        full: 'Quince escalones suben desde Ezrat Nashim. La Mishná precisa que no eran rectos, sino circulares, como la mitad de una era. Corresponden a los quince cantos de ascensión en Tehilim, y sobre ellos se colocaban los Leviím para cantar. Junto a los escalones se abren puertas bajas hacia bóvedas bajo Ezrat Yisrael. Allí los Leviím guardaban sus arpas, liras, címbalos y todos sus instrumentos musicales. En lo alto se alza la puerta de Nikanor. Todas las puertas de aquel sector fueron revestidas de oro, salvo esta. A su lado había dos pequeñas cámaras: en una, Pinjás custodiaba las vestiduras de los Kohanim; en la otra se preparaba la ofrenda diaria de sartén del Kóhen Gadol. Tras la puerta se extiende Ezrat Yisrael, de ciento treinta y cinco amot de largo y apenas once de ancho. Luego viene Ezrat Kohanim, de idéntica medida. Rabí Eliézer ben Yaakov enseña que estaba dos amot y media más elevada, con la plataforma de los Leviím en el ascenso. Así quien caminaba hacia el oeste siempre ascendía: desde el pavimento del Monte hasta el piso de la Casa se elevaba veintidós amot.',
      },
      middos_altar_rings: {
        title: 'El altar escalonado, la rampa, los anillos y las mesas de mármol',
        concise: 'El gran Mizbeaj está construido como escalones gigantescos, y cada nivel es menor que el de abajo. Los Kohanim suben por una larga rampa. Las piedras fueron excavadas de lo profundo de la tierra y ninguna herramienta de hierro las tocó jamás. Al otro lado, ¿ve usted los anillos en el suelo y las mesas de mármol? Allí preparaban los Kohanim cada korbán para Hashem.',
        full: 'La Mishná edifica el altar ante nosotros desde el suelo hacia arriba. Mide treinta y dos amot por treinta y dos. Suba una amá y entre una amá: ese es el Yesod, la base. Suba cinco y entre una: ese es el Sóvev, la cornisa donde caminan los Kohanim. Los cuernos y el paso de los Kohanim ocupan una amá adicional por cada lado, de modo que el lugar del fuego mide veinticuatro por veinticuatro. La rampa en el sur mide treinta y dos amot de largo y dieciséis de ancho. Sus piedras y las del altar provenían del valle de Beit Kerem. Los trabajadores excavaban bajo tierra virgen y extraían piedras enteras que ningún hierro había tocado. En la esquina suroeste había dos pequeños orificios, como dos finas fosas nasales; por allí descendía la sangre hacia el canal y salía al torrente Kidrón. Mire ahora al norte del altar: anillos fijos en el suelo sujetaban los animales para el sacrificio. Junto a ellos hay ocho pilares bajos de piedra, cada uno con un bloque de cedro y hileras de ganchos de hierro. Entre los pilares se hallan mesas de mármol. Allí se colgaban, desollaban y lavaban las ofrendas. Todo tiene su lugar, y cada lugar tiene su medida.',
      },
      middos_ulam_taim: {
        title: 'El Ulam, las grandes puertas, las treinta y ocho Taim y la Mesibá',
        concise: '¡Qué entrada tan alta! Detrás de ella hay enormes puertas de oro. Cada mañana un Kóhen tomaba la llave, entraba por una pequeña puerta lateral y abría las grandes puertas desde adentro. Treinta y ocho pequeñas salas rodean la Casa en tres hileras superpuestas. Todo el edificio es ancho al frente y estrecho atrás, exactamente como un león.',
        full: 'Doce escalones ascienden al Ulam. Su portal tiene cuarenta amot de alto y veinte de ancho, bajo cinco vigas talladas. En su interior está el portal del Heijal, de veinte amot de alto y diez de ancho. Tenía cuatro puertas, dos interiores y dos exteriores, y toda la Casa estaba recubierta de oro salvo detrás de las puertas. A cada lado del gran portal había una portezuela. Nadie entraba jamás por la portezuela sur. Cada mañana un Kóhen tomaba la llave, entraba por la portezuela norte y atravesaba una celda para abrir la gran puerta desde adentro. Alrededor de la Casa había treinta y ocho pequeñas cámaras llamadas Taim: quince al norte, quince al sur y ocho al oeste, dispuestas en tres pisos. Un pasaje en ascenso llamado Mesibá subía por el flanco norte, continuaba por el oeste y luego por el sur hasta alcanzar el piso superior. Desde allí descendían a los artesanos al Kodesh HaKodashim en cajas cerradas, para que sus ojos no se recrearan en el lugar sagrado. La Casa medía cien amot de largo y cien de alto. La Mishná afirma que era estrecha atrás y ancha al frente, semejante a un león.',
      },
      middos_six_chambers: {
        title: 'Las seis cámaras de la Azará y Lishkat HaGazit',
        concise: 'Seis salas especiales rodean este patio. Una era para la sal, otra para la madera y otra tenía un pozo profundo con una gran rueda para sacar agua. En la Cámara de la Piedra Labrada se sentaba el Sanhedrín, los jueces más sabios del pueblo de Israel. Cuando un nuevo Kóhen resultaba apto para servir, vestía ropas blancas y todos se alegraban dando gracias a Hashem. ¡Yasher kóaj! ¡Ha completado todo un tratado!',
        full: 'Toda la Azará medía ciento ochenta y siete amot de largo y ciento treinta y cinco de ancho. En ella había seis cámaras, tres en el norte y tres en el sur. Ese es el orden de nuestra Mishná; el Rambam invierte ambos lados. En la Cámara de la Sal (Lishkat HaMelaj) guardaban sal para las ofrendas. En la Cámara de Parvá salaban las pieles, y en su techo se hallaba la mikve del Kóhen Gadol en Yom Kipur. En la Cámara de los Lavados (Lishkat HaMadijín) lavaban las entrañas de los sacrificios. Al otro lado del patio estaba la Cámara de la Madera (Lishkat HaEtz). Junto a ella se hallaba la Cámara de la Golá, con un pozo y una rueda que abastecía de agua a toda la Azará. Y allí se levantaba Lishkat HaGazit, la Cámara de la Piedra Labrada, donde sesionaba el Gran Sanhedrín y examinaba el linaje de los Kohanim. Si un Kóhen era hallado no apto, vestía de negro y se retiraba. Si era hallado apto, vestía de blanco y entraba a servir con sus hermanos. Ese día celebraban una fiesta y decían: «Bendito sea Aquel que escogió a Aharón y a sus hijos para estar de pie y servir ante Hashem». Con estas palabras de alegría concluye Masejet Middot.',
      },
    },
  },
  yechezkel_reed: {
    title: 'Yejezkel 40–48 · La caña de medir de seis amot',
    subtitle: 'Siga al profeta por el futuro Beit HaMikdash, desde la puerta oriental hasta el manantial vivo.',
    stops: {
      reed_east_gate: {
        title: 'La puerta oriental y el patio exterior',
        concise: 'El profeta Yejezkel vivía lejos, en Bavel, después de la destrucción del Primer Beit HaMikdash. ¡Hashem le mostró el Beit HaMikdash del futuro! Un hombre con una larga caña de medir lo guiaba de lugar en lugar y lo medía todo. Primero apareció esta gran puerta en el este. Dentro hay un amplio patio con treinta cámaras alrededor.',
        full: 'Es el decimocuarto año después de la caída de Jerusalén. Yejezkel se encuentra en el exilio en Bavel. En una visión, Hashem lo lleva a la Tierra de Israel y lo sitúa sobre una montaña muy alta. Un hombre está junto a la puerta, y su aspecto es semejante al cobre. En su mano sostiene un cordel de lino y una caña de medir. La caña mide seis amot, y cada una de esas amot tiene un tefaj adicional. Él le dice al profeta: «Mira con tus ojos, escucha con tus oídos y presta atención con tu corazón a todo cuanto yo te muestro». Primero mide el muro: una caña de espesor y una caña de altura. Después sube los escalones de la puerta oriental. Mide cincuenta amot de largo y veinticinco de ancho, con tres aposentos de guardia a cada lado y palmeras talladas en sus postes. Adentro se extiende el patio exterior, con treinta cámaras a lo largo de su pavimento. Las puertas del norte y del sur tienen la misma medida, y siete escalones suben hacia ellas. Desde cada puerta exterior hasta la puerta interior que la enfrenta hay cien amot. Una ciudad yacía en ruinas, y Hashem ya estaba mostrando su Casa, amá por amá.',
      },
      reed_inner_gates: {
        title: 'Las puertas interiores, las ocho mesas de piedra y los cuatro patios de esquina',
        concise: 'Ahora subimos ocho escalones hacia las puertas interiores. En la puerta del norte hay ocho mesas de piedra donde los Kohanim preparan los korbanot. Dentro hay un patio cuadrado con el Mizbeaj en el centro, frente a la Casa de Hashem. ¡Y en cada esquina del gran patio exterior hay una enorme cocina! Allí se prepara comida para las familias que llegan.',
        full: 'El hombre guía a Yejezkel hacia adentro, hasta las puertas del patio interior. Tienen la misma medida que las puertas exteriores, pero aquí suben ocho escalones, uno más que antes. En la puerta norte hay una cámara donde se lava el holocausto (Olá). Allí se encuentran mesas, cuatro de un lado y cuatro del otro, ocho mesas en total, y sobre ellas se sacrifican las ofrendas. El profeta ve también mesas de piedra labrada, de una amá y media de largo y ancho y una amá de alto, sobre las cuales se depositan los utensilios. Ganchos de un tefaj de largo están fijados alrededor. Junto a las puertas interiores hay cámaras para los Kohanim: unas para quienes custodian la Casa y otras para quienes custodian el altar. Luego el hombre mide el patio interior mismo: es un cuadrado perfecto de cien amot por cien, y el altar se alza ante la Casa. Más adelante en la visión se le muestran a Yejezkel otros cuatro patios, uno en cada esquina del patio exterior. Cada uno mide cuarenta amot por treinta, con hogares alrededor. Allí se cuecen las ofrendas del pueblo, para que todo aquel que venga tenga un lugar en el banquete.',
      },
      reed_ulam_heichal: {
        title: 'El Ulam, los doce escalones y los muros de oro',
        concise: 'Subimos doce amplios escalones hasta la Casa de Hashem. Dos grandes columnas se alzan al frente. Dentro, los muros resplandecen con oro. ¿Puede descubrir los relieves de palmeras? Entre las palmeras hay Keruvim, y cada uno tiene dos rostros: el rostro de un ser humano y el rostro de un león joven. Yejezkel vio todo esto hace mucho tiempo, y un día nosotros también lo veremos.',
        full: 'Ahora llegan a la Casa misma. El versículo dice que hay escalones que suben al Ulam, aunque no especifica cuántos. Rashi cuenta doce, como en la Mishná, y por eso en este modelo hay doce. Dos columnas se alzan junto a las jambas, tal como Yajín y Boaz se alzaban en la Casa de Shlomó. El Ulam mide veinte amot de largo y once de ancho. Más allá está el portal del Heijal, de diez amot de ancho, y luego el Heijal mismo, de cuarenta amot por veinte. Alrededor de la Casa se elevan las cámaras laterales en tres niveles; cada nivel es más ancho que el inferior porque el muro retrocede para sostener sus vigas. Observe los muros interiores: desde el suelo hasta encima del portal el profeta ve Keruvim y palmeras tallados, alternando una palmera entre cada Keruv y el siguiente. Cada Keruv posee dos rostros: el rostro de una persona vuelto hacia la palmera de un lado y el rostro de un león joven vuelto hacia la palmera del otro. En la Casa de Shlomó la madera estaba recubierta de oro sin dejar nada expuesto. El modelo sigue aquí ese criterio, y los relieves brillan en oro por cada lado.',
      },
      reed_incense_altar: {
        title: 'El altar de oro del incienso y el Kodesh HaKodashim',
        concise: 'Este altar es de madera por dentro, y oro puro lo recubre por completo. Aquí el Kóhen quema la fragante Ketoret. ¡Jazal enseñan que también la mesa de su hogar puede ser como un altar cuando usted comparte sus alimentos con invitados! Detrás de la cortina se halla la sala más sagrada del mundo, el Kodesh HaKodashim. Allí reposa el Arón.',
        full: 'Ante el Kodesh HaKodashim el profeta ve un altar. El versículo lo llama un altar de madera, de tres amot de altura y dos amot de longitud. ¿Hay acaso madera desnuda dentro del Heijal? La Guemará y los comentaristas nos enseñan cómo leer el versículo: el altar tiene un núcleo de madera y está íntegramente recubierto de oro puro. Es el altar de la Ketoret, el incienso. En este modelo puede elegir entre dos medidas: la medida de Yejezkel y la medida menor de la Torá, de una amá cuadrada y dos amot de altura. El mismo versículo comienza llamándolo altar y termina llamándolo mesa: «Esta es la mesa que está delante de Hashem», dice el hombre. Jazal preguntan por qué y responden: mientras el Beit HaMikdash permanece en pie, el altar expía por la persona; hoy, la mesa de una persona expía por ella cuando comparte su pan con los huéspedes. Más allá de la cortina se abre una sala de veinte amot por veinte. El hombre pronuncia apenas unas palabras sobre ella: «Este es el Kodesh HaKodashim». En nuestro modelo reposa allí el Arón, bajo las alas de los Keruvim. En toda la tierra no hay lugar más sagrado.',
      },
      reed_lishkos_hakodesh: {
        title: 'Lishkot HaKodesh y el edificio occidental',
        concise: 'Estos altos edificios son las cámaras sagradas de los Kohanim. Tienen tres pisos, y el piso superior es el más pequeño. Aquí comen los Kohanim las ofrendas sagradas y guardan sus vestiduras especiales. Cuando salen hacia el pueblo, se cambian por otras prendas. El hombre de la caña mide los cuatro lados: el muro muestra a todos dónde comienza el recinto sagrado.',
        full: 'El hombre saca de nuevo a Yejezkel hacia las cámaras sagradas junto a la Casa. Están situadas frente a frente, separadas por un corredor de diez amot de ancho. Se construyen en tres pisos, y las salas más altas son las más estrechas porque las galerías ocupan parte de su anchura. El versículo añade que no tienen columnas como las columnas de los patios. ¿Para qué sirven estas salas? Aquí los Kohanim que se acercan a Hashem comen las ofrendas santísimas. Aquí depositan la ofrenda de harina (Minjá), la ofrenda por pecado (Jatat) y la ofrenda por culpa (Asham). Y aquí dejan las vestiduras con las que sirvieron. Antes de salir hacia el pueblo se visten con otras ropas, porque las vestiduras del servicio son sagradas. Detrás de la Casa, al oeste, se levanta un gran edificio de setenta amot por noventa, con muros de cinco amot de espesor. Algunos comentaristas lo consideran una edificación separada, como figura en este modelo, mientras que otros lo cuentan junto con la Casa. Por último, el hombre mide los cuatro lados exteriores. El muro que rodea todo fue hecho para distinguir entre lo sagrado y lo profano, indicando a todo visitante dónde comienza el suelo sagrado.',
      },
      reed_kavod_altar: {
        title: 'El regreso de la Gloria de Hashem y el altar',
        concise: '¡Este es el momento más emocionante de toda la visión! La Gloria de Hashem regresa por la puerta del este. Su sonido es como el estruendo de aguas impetuosas y toda la tierra resplandece. Hashem dice: «Aquí moraré en medio de los Hijos de Israel para siempre». ¡Y cuando estudiamos el Beit HaMikdash, Hashem lo cuenta como si ayudáramos a construirlo!',
        full: 'Años antes, Yejezkel había visto la Gloria de Hashem abandonar la Primera Casa y detenerse sobre el monte al oriente. Ahora es conducido de regreso a la puerta que mira hacia el este. ¡La Gloria del Di-s de Israel viene por el camino del oriente! Su voz es como el estruendo de grandes aguas, y la tierra resplandece con su gloria. Entra por esa misma puerta y la Gloria de Hashem llena la Casa. Una voz declara: «Este es el lugar donde moraré entre los Hijos de Israel para siempre». Entonces Hashem ordena a Yejezkel enseñar al pueblo la forma de la Casa y todas sus leyes. Jazal enseñan que cuando estudiamos su plano, Hashem lo considera como si estuviéramos ocupados construyéndola. Ahora llega el altar. Asciende en niveles escalonados, cada uno más estrecho que el que está debajo. El lugar del fuego se llama Ariel. El versículo mide doce amot, y Jazal explican que es desde el centro hacia cada lado: veinticuatro en total. Durante siete días se consagra el altar. Y a partir del octavo día, dice Hashem, se presentarán las ofrendas y Yo los aceptaré con favor.',
      },
      reed_spring: {
        title: 'El manantial que fluye hacia el este rumbo al Mar Muerto',
        concise: 'Un pequeño arroyo brota por debajo del umbral de la puerta del Beit HaMikdash. Fluye junto al Mizbeaj, atraviesa la puerta y baja por el valle. Cuanto más avanza, más profundo se vuelve, ¡hasta convertirse en un gran río! Árboles frutales crecen en ambas orillas. Llega hasta el Mar Muerto, y entonces incluso ese mar salado se llena de peces. ¡Que podamos verlo pronto!',
        full: 'Lo último que seguimos no es un muro, sino agua. Yejezkel regresa a la puerta de la Casa, y un fino arroyo brota por debajo del umbral. Corre hacia el este y pasa al sur del altar. Sígalo a través del patio exterior y afuera junto a la puerta oriental. El hombre avanza con un cordel en la mano. Mide mil amot y el agua llega a los tobillos. Mide otras mil y llega a las rodillas. Otras mil y alcanza la cintura. Otras mil y ya es un río que nadie puede vadear a pie. Sin embargo, ningún otro afluente se le unió: creció por sí mismo, desde el lugar sagrado. Árboles brotan en ambas riberas; sus hojas no se marchitan y sus frutos no cesan. El agua desciende hacia la Aravá y llega al Mar Muerto, y el mar salado queda sanado. Los pescadores estarán desde Ein Guedi en adelante tendiendo sus redes. El fruto de los árboles servirá de alimento y sus hojas de remedio. Así, la visión que comenzó con una caña de medir concluye con una bendición inconmensurable. Que merezcamos verla pronto.',
      },
    },
  },
  six_eras_evolution: {
    title: 'Siete Santuarios a través de la historia · Del Mishkán al Tercer Templo',
    subtitle: 'Una sola promesa en siete edificios, desde la tienda en el desierto hasta la Casa que vio Yejezkel.',
    stops: {
      evolution_mishkan: {
        title: 'El Mishkán en el desierto',
        concise: '¡Nuestro viaje por el tiempo comienza en el desierto! Hashem pidió al pueblo de Israel que Le construyera una tienda especial: el Mishkán. Tenía muros dorados y hermosas cortinas tejidas. La nube de Hashem descansaba sobre él. Cuando la nube se elevaba, llegaba el momento de partir: los Leviím desmontaban todo el Mishkán y lo llevaban al siguiente lugar.',
        full: 'Nuestro viaje a través del tiempo comienza en la arena. Israel acaba de salir de Mitzrayim y Hashem dice: «Que Me hagan un Santuario y moraré entre ellos». El pueblo aporta tanto oro, plata, cobre y lana que Moshé debe pedirles que se detengan. Betzalel y Oholiav construyen una Casa que puede viajar. Cuarenta y ocho tablas altas, revestidas de oro, descansan sobre noventa y seis basas de plata. Sobre ellas se tienden cortinas tejidas, luego cubiertas de pelo de cabra y después de pieles. Una cerca de lino blanco rodea el patio, de cien amot por cincuenta. Adentro se encuentran la Menorah, el Shulján y el altar de oro. Detrás de la Parojet reposa el Arón con las Lujot. Todo quedó terminado y erigido el primero de Nisán, en el segundo año tras el Éxodo. Entonces la nube cubrió la tienda y la Gloria de Hashem llenó el Mishkán. Cuando la nube ascendía, los Leviím lo desmontaban todo y seguían adelante. Conserve en mente este plano: el patio, el Kodesh y el Kodesh HaKodashim. Lo reencontraremos en cada parada.',
      },
      evolution_shiloh: {
        title: 'Mishkán Shiló: muros de piedra y techo de cortinas',
        concise: 'Ahora estamos en la Tierra de Israel, en un lugar llamado Shiló. El Mishkán tiene ahora muros de piedra, mientras su techo sigue hecho de cortinas. ¡Permaneció aquí trescientos sesenta y nueve años! Janá acudió allí y rezó en silencio por un hijo. Hashem la escuchó y tuvo un niño: fue el profeta Shmuel.',
        full: 'Israel ha entrado en la Tierra. Durante catorce años el Mishkán permaneció en Guilgal, mientras se conquistaba y repartía el territorio. Luego llegó aquí, a Shiló, en los montes de Efrayim. Observe qué ha cambiado: las tablas desaparecieron y muros de piedra ocuparon su lugar. Pero no hay un techo sólido: las cortinas del Mishkán siguen extendidas en la parte superior. Por ello las Escrituras llaman a Shiló tanto «casa» como «tienda». Permaneció en pie durante trescientos sesenta y nueve años. Las familias subían hasta aquí en las festividades. Aquí se detuvo Janá y oró por un hijo; sus labios se movían y su voz no se oía, y de ella aprendieron Jazal cómo debemos rezar. Elí el Kóhen estaba sentado en su silla junto a la jamba y la bendijo. Su hijo Shmuel creció en este lugar y aquí, por la noche, Hashem lo llamó por su nombre. El tiempo de Shiló acabó en tristeza: llevaron el Arón a la batalla y los filisteos lo capturaron. Regresó a Israel, pero nunca más a Shiló. El pueblo seguía aguardando una morada permanente.',
      },
      evolution_givon: {
        title: 'Bamá Guedolá · Guivón',
        concise: 'La tienda de Moshé en las colinas de Biniamín. David llevó el Arca a Jerusalén, a su tienda en la Ciudad de David.',
        full: 'Tzadok y los cohanim ofrecen el Tamid. Hemán y Yedutún dirigen el canto. Los cohanim tocan las trompetas de plata. David llevó el Arca a Jerusalén, a su tienda en la Ciudad de David. Shlomó ofreció mil holocaustos en Guivón. En un sueño pidió un corazón que supiera escuchar.',
      },
      evolution_rishon: {
        title: 'Primer Templo: el Beit HaMikdash del rey Shlomó',
        concise: 'El rey Shlomó construyó el Primer Beit HaMikdash aquí, en Jerusalén. Tardó siete años. Las piedras se prepararon lejos, de modo que aquí reinaba el silencio, sin golpes de herramientas de hierro. ¿Puede ver las dos grandes columnas de cobre? Tienen nombre: ¡Yajín y Boaz! Shlomó pidió a Hashem que escuchara a todo aquel que ore hacia este lugar.',
        full: 'Por fin, una Casa que no viaja. David compró esta montaña, la era de Aravná, y lo preparó todo. Su hijo Shlomó comenzó a edificar en el cuarto año de su reinado, cuatrocientos ochenta años después de que Israel saliera de Mitzrayim. Las piedras llegaron listas de la cantera, y no se escuchó martillo ni herramienta de hierro en la Casa mientras se construía. Siete años después quedó terminada. Mide sesenta amot de largo, veinte de ancho y treinta de alto. Dos columnas de cobre, Yajín y Boaz, se alzan al frente. En el patio está el gran Mar, un enorme depósito sostenido por doce bueyes de cobre. Adentro se dispusieron diez Menorot de oro y diez mesas de oro junto a la Menorah y el Shulján de Moshé. Los muros están revestidos de oro sobre relieves de Keruvim, palmeras y flores. En el Devir, dos altos Keruvim extienden sus alas sobre el Arón. Cuando los Kohanim salieron, la nube llenó la Casa, como antaño en el Mishkán. Shlomó rogó que Hashem escuchara toda oración dirigida hacia este lugar, incluso la oración de un extranjero procedente de una tierra lejana. La Casa permaneció en pie durante cuatrocientos diez años.',
      },
      evolution_ezra: {
        title: 'Segundo Templo: el regreso de Bavel',
        concise: 'Tras setenta años tristes, el pueblo judío regresó a casa desde Bavel. Primero reconstruyeron el Mizbeaj. Luego comenzaron a levantar el Segundo Beit HaMikdash. Los jóvenes gritaban de alegría y los ancianos lloraban porque recordaban el primero. No era tan majestuoso como antes, ¡pero la Menorah volvió a brillar en Jerusalén!',
        full: 'La Primera Casa fue incendiada e Israel partió al exilio en Bavel. Pasaron setenta años de ruina. Entonces Koresh, rey de Persia, permitió que el pueblo regresara y reconstruyera. Quienes volvieron eran pocos y sus vecinos eran hostiles. Por ello hicieron primero lo más urgente: aun antes de que hubiera una Casa, levantaron el altar en su sitio y el fuego de la ofrenda diaria volvió a arder. Luego pusieron los cimientos de la Casa. Los jóvenes gritaban de júbilo; los ancianos, que habían visto la Primera Casa, lloraban en voz alta. El versículo relata que nadie podía distinguir el clamor de alegría del clamor del llanto. Los enemigos detuvieron la obra, y los profetas Jagái y Zejaryá exhortaron al pueblo a reanudarla. La Casa quedó concluida en Adar, en el sexto año del rey Daryavesh. El decreto de Koresh habla de sesenta amot de altura y menciona hiladas de grandes piedras con una hilada de madera. Adentro, el Devir estaba vacío: el Arón ya no se hallaba allí, únicamente la Even HaShtiyah, la piedra de fundación. Era una Casa más humilde, pero las lámparas estaban encendidas e Israel había vuelto a casa.',
      },
      evolution_herod: {
        title: 'Segundo Templo tras Herodes: la Casa de Masejet Middot',
        concise: 'El rey Herodes reconstruyó el Segundo Beit HaMikdash y lo hizo inmenso. Sus piedras de mármol parecían olas del mar. ¡Jazal afirmaron que era el edificio más hermoso que alguien podía contemplar! Acudía gente de todo el mundo. Pero fue destruido porque las personas no se amaban unas a otras. Cuando somos bondadosos entre nosotros, ayudamos a traer de vuelta el Beit HaMikdash.',
        full: 'Han pasado cientos de años y esa misma Casa ahora luce así. Herodes era un rey cruel y había dado muerte a muchos sabios. Posteriormente preguntó a Bavá ben Butá, un sabio sobreviviente, cómo podía reparar el daño. La respuesta fue que había extinguido la luz del mundo, así que debía consagrarse a trabajar por la luz del mundo. Y así reconstruyó el Beit HaMikdash. La fachada se eleva ahora a cien amot. Sus hiladas de mármol de colores entran y salen. El rey deseaba revestirlas de oro, pero los sabios le aconsejaron dejarlas así porque semejaban las olas del mar. Jazal afirman: «Quien no ha visto la construcción de Herodes nunca ha visto un edificio hermoso». Esta es la Casa que Masejet Middot mide para nosotros, con sus puertas, sus quince escalones y su gran altar. Desde todo el mundo subía el pueblo en las festividades. Y, sin embargo, el Devir continuaba vacío. En total, la Segunda Casa se mantuvo en pie durante cuatrocientos veinte años. Jazal enseñan que fue destruida a causa del odio gratuito; así sabemos qué puede ayudar a hacerla retornar.',
      },
      evolution_shlishi: {
        title: 'Tercer Templo: el futuro Beit HaMikdash',
        concise: '¡Este es el Beit HaMikdash del futuro! El profeta Yejezkel lo vio en una visión. Tiene algo de cada parada de nuestro viaje: un patio sagrado como el Mishkán, muros de piedra como Shiló y dos altas columnas como la Casa del rey Shlomó. Personas de todas las naciones vendrán aquí a orar. Cada día pedimos a Hashem: «¡Por favor, reconstrúyelo pronto!».',
        full: 'Nuestra última parada aún no ha sucedido. Esta es la Casa que Yejezkel contempló en Bavel mientras la Primera yacía en ruinas. Cada puerta y cada patio tienen su medida, y el hombre de la caña le indicó que lo diera a conocer a todo Israel. El Mishkán está presente aquí, en el mismo orden de patio, Kodesh y Kodesh HaKodashim. La piedra de Shiló está aquí, las dos columnas de Shlomó y las olas de mármol que tanto admiraban los sabios. ¡El Arón vuelve a estar en su lugar! El Rambam escribe que el Rey Mashíaj reconstruirá el Beit HaMikdash y reunirá a los dispersos de Israel. Rashi escribe que se revelará ya edificado y descenderá de los Cielos. Maestros posteriores explican cómo ambas palabras pueden ser verdaderas. El profeta Yeshayahu declara que esta Casa será llamada casa de oración para todas las naciones. Seis Santuarios, un camino, una promesa. En el desierto Hashem dijo: «Moraré entre ellos». A Yejezkel le dijo: «Allí moraré en medio de los Hijos de Israel para siempre». Que sea reconstruido prontamente, en nuestros días.',
      },
    },
  },
  movie_express: {
    title: 'Documental exprés',
    subtitle: 'Recorrido continuo desde Har HaBayit hasta el Kodesh HaKodashim con final panorámico.',
    stops: {
      mexp_har_habayis: {
        title: 'Har HaBayit y el Pórtico Real',
        concise: '¡Bienvenido a Har HaBayit en Jerusalén! Camine con nosotros desde el gran pórtico del sur hacia el Beit HaMikdash.',
        full: 'Bienvenido a Har HaBayit en Jerusalén. Sobre las escaleras meridionales se alza el Pórtico Real con sus filas de columnas corintias y artesonados de cedro tallado, abriéndose hacia la amplia explanada que rodea el Monte sagrado.',
      },
      mexp_ezras_nashim: {
        title: 'Ezrat Nashim',
        concise: 'Este gran patio abierto es Ezrat Nashim, rodeado por cuatro cámaras de esquina y galerías elevadas.',
        full: 'Más allá de la verja del Soreg y doce escalones se extiende Ezrat Nashim, de ciento treinta y cinco amot por lado, con cuatro cámaras abiertas en sus ángulos —incluida Lishkat HaEtzim, donde los Kohanim revisan cada leño del altar.',
      },
      mexp_nikanor: {
        title: 'Los quince escalones y la Puerta de Nikanor',
        concise: 'Quince escalones curvos conducen hasta las relucientes puertas de bronce de Nikanor, donde cantaban los Leviím.',
        full: 'Quince escalones semicirculares ascienden como la mitad de una era hacia las puertas de bronce corintio de la Puerta de Nikanor, donde los Leviím tocaban arpas y liras y entonaban los quince cánticos de Shir HaMaalot.',
      },
      mexp_mizbeach: {
        title: 'Mizbeaj HaOlá',
        concise: 'Aquí se yergue el gran Mizbeaj blanco de piedras enteras sin hierro, con su rampa y el fuego perpetuo.',
        full: 'En el corazón de la Azará se alza el gran altar exterior de piedras enteras encaladas, de treinta y dos amot por lado, con su rampa meridional lisa, el fuego perpetuo ardiendo hacia el cielo y el Kiyor de bronce junto a él.',
      },
      mexp_ulam: {
        title: 'El monumental Ulam',
        concise: 'Doce escalones suben hacia el grandioso portal de cuarenta amot coronado por vigas talladas y una vid de oro.',
        full: 'Doce amplios peldaños ascienden hasta la fachada de mármol de cien amot del Ulam. Cinco vigas escalonadas coronan su imponente portal de cuarenta amot, mientras racimos de uvas de oro relucen sobre la entrada del Santuario.',
      },
      mexp_heichal: {
        title: 'Dentro del Heijal dorado',
        concise: 'Entre en el resplandeciente Heijal dorado para contemplar la Menorah, el Shulján y el altar de oro del incienso.',
        full: 'La luz del sol entra inclinada por el portal hacia el Heijal revestido de oro. Al sur se alza la Menorah de siete brazos, al norte el Shulján con los doce panes de Lejem HaPanim, y entre ambos asciende la fragante Ketoret desde el altar de oro.',
      },
      mexp_devir: {
        title: 'Kodesh HaKodashim',
        concise: 'Tras las dos cortinas se halla la sala más sagrada, donde reposaba en silencio la Piedra de Fundación.',
        full: 'Más allá de las dos Parojot plegadas en sentidos opuestos de la Amá Traksín yace el silencioso Devir de veinte por veinte amot. En el Segundo Beit HaMikdash solo la Even HaShtiyah sobresalía tres dedos del suelo dorado, visitada una vez al año por el Kohen Gadol en Yom Kipur.',
      },
      mexp_finale: {
        title: 'Jerusalén al atardecer · Final panorámico',
        concise: 'Contemple Jerusalén bajo la cálida luz vespertina. ¡Oramos por ver el Beit HaMikdash reconstruido muy pronto!',
        full: 'Mientras el crepúsculo ilumina las colinas de Jerusalén, los patios de piedra caliza y la fachada dorada resplandecen sobre los valles del Kidrón y del Tiropeón. Que merezcamos ver la Casa reconstruida prontamente, en nuestros días.',
      },
    },
  },
  movie_seven_sanctuaries: {
    title: 'Siete santuarios a través de la historia',
    subtitle: 'Documental cronológico continuo por los siete santuarios, desde el Sinaí hasta el futuro profético.',
    stops: {
      m7_mishkan: {
        title: 'El Mishkán en el desierto',
        concise: 'Primero fue el Mishkán en el desierto: un santuario portátil de tablas doradas y tapices tejidos en el centro del campamento.',
        full: 'Nuestra historia comienza al pie del monte Sinaí con el Mishkán. Rodeado por un patio de lino de cien por cincuenta amot, cuarenta y ocho tablas de acacia bañadas en oro se alzaban bajo tapices de cuatro hilos y cortinas de pelo de cabra, viajando en el centro de las doce tribus guiado por la columna de nube y de fuego.',
      },
      m7_shiloh: {
        title: 'Mishkán Shiló',
        concise: 'En Shiló, muros de piedra sostuvieron las cortinas tejidas del Mishkán durante trescientos sesenta y nueve años, y allí oró Janá.',
        full: 'Al entrar en Eretz Israel, el Santuario descansó trescientos sesenta y nueve años en las colinas de Shiló. Muros de piedra sustituyeron las tablas abajo mientras las cortinas sagradas cubrían el techo arriba. Junto a su umbral se sentaba Elí el Kohen, y allí Janá elevó su oración silenciosa que enseñó a todas las generaciones cómo dirigirse a Hashem.',
      },
      m7_givon: {
        title: 'La Gran Bamá de Guivón',
        concise: 'En Guivón se alzaban la Tienda de Moshé y el altar de cobre. Allí el rey Shlomó pidió sabiduría a Hashem.',
        full: 'Entre Shiló y Jerusalén se alzó la Gran Bamá de Nov y Guivón. La Tienda de Moshé y el altar de cobre reposaban sobre la colina bajo Tzadok el Kohen mientras el Arón permanecía en la Ciudad de David. Allí el joven rey Shlomó ofreció mil ofrendas y pidió a Hashem un corazón sabio y atento.',
      },
      m7_rishon: {
        title: 'Primer Templo del rey Shlomó',
        concise: 'El rey Shlomó construyó el Primer Beit HaMikdash en Jerusalén con las columnas Yajín y Boaz, muros dorados y altos Keruvim.',
        full: 'En el monte Moriá, el rey Shlomó edificó la Casa permanente durante siete años silenciosos sin ruido de herramientas de hierro. Las columnas de bronce Yajín y Boaz flanqueaban el pórtico; diez Menorot y diez Shuljanot de oro acompañaban a los de Moshé en el Heijal iluminado por ventanas Shkufim Atumim, y dos Keruvim de olivo de diez amot cubrían el Arón en el Devir.',
      },
      m7_ezra: {
        title: 'Ezrá y el regreso de Bavel',
        concise: 'Al regresar de Bavel tras la proclama de Ciro, Israel reconstruyó primero el altar y completó un Segundo Templo más sencillo setenta años después de la destrucción, donde volvió a brillar la Menorah.',
        full: 'Cincuenta y dos años después de la destrucción, tras la proclama de Ciro, los exiliados que retornaban levantaron primero el altar y colocaron los cimientos de la Segunda Casa entre lágrimas de ancianos y clamores de jóvenes. Alentados por Jagái y Zejaryá, completaron setenta años tras la destrucción una Casa de sesenta amot con hiladas de piedra y cedro, encendiendo de nuevo la Menorah mientras el Devir guardaba solo la Even HaShtiyah.',
      },
      m7_sheni: {
        title: 'La reconstrucción de Herodes y Masejet Middot',
        concise: 'Herodes reconstruyó el Segundo Beit HaMikdash en mármol que brillaba como olas del mar y con imponentes columnatas.',
        full: 'Siguiendo el consejo de Bavá ben Butá, Herodes amplió el Monte y reconstruyó el Santuario hasta cien amot en hiladas de mármol coloreado semejantes a las olas del mar. Jazal afirmaron que quien no vio aquel edificio jamás vio verdadera belleza arquitectónica, rodeado por el Pórtico Real, Ezrat Nashim y las cortes medidas en Masejet Middot.',
      },
      m7_shlishi: {
        title: 'El Tercer Templo de Yejezkel',
        concise: 'Por último contemplamos el futuro Tercer Beit HaMikdash visto por Yejezkel, con el Arón de vuelta y una Casa de oración para el mundo.',
        full: 'Nuestro viaje culmina en el prometido Tercer Beit HaMikdash revelado a Yejezkel: puertas monumentales simétricas, patios elevados, el manantial vivo que brota bajo el umbral y el Arón HaBrit restituido al Kodesh HaKodashim: una Casa de oración para todas las naciones donde Hashem promete morar en medio de Israel para siempre.',
      },
    },
  },
  movie_avodah_yomtov: {
    title: 'Avodá diaria y festividades',
    subtitle: 'Del Tamid matutino y Birkat Kohanim hasta Simjat Beit HaShoevá y Yom Kipur.',
    stops: {
      may_tamid: {
        title: 'Amanecer · El Tamid matutino',
        concise: 'Al alba se abren las grandes puertas y los Kohanim ofrecen el cordero del Tamid matutino en nombre de todo Israel.',
        full: 'Cuando la luz del alba ilumina el horizonte oriental hacia Jevrón, el vigía exclama: «¡Barkái!». Las colosales puertas del Heijal se abren con un estruendo oído hasta Jericó, y el cordero del Tamid matutino es ofrecido al norte del altar en representación de todo Israel, sufragado por el medio shékel de cada persona.',
      },
      may_birkas: {
        title: 'Birkat Kohanim y el canto del día',
        concise: 'Los Kohanim alzan sus manos en las gradas para bendecir al pueblo, suenan las trompetas y cantan los Leviím.',
        full: 'Tras elevarse la nube de Ketoret en el Heijal, los Kohanim se reúnen en las doce gradas del Ulam y alzan las manos para bendecir a Israel como una sola bendición. Suenan las trompetas de plata, se vierte la libación de vino en el altar y los Leviím entonan el salmo del día mientras la congregación se prosterna con reverencia.',
      },
      may_simchas: {
        title: 'Noches de Sukot · Simjat Beit HaShoevá',
        concise: 'En las noches de Sukot enormes lámparas de oro iluminaban toda Jerusalén entre danzas con antorchas y música de los Leviím.',
        full: 'En las noches de Sukot, Ezrat Nashim resplandecía con cuatro gigantescos candelabros de oro cuya luz iluminaba cada patio de Jerusalén. Sabios y hombres piadosos danzaban con antorchas encendidas mientras innumerables Leviím tocaban arpas, flautas y címbalos en los quince escalones hasta el alba de la extracción del agua del Shiloaj.',
      },
      may_yom_kippur: {
        title: 'Yom Kipur · Entrada al Kodesh HaKodashim',
        concise: 'En Yom Kipur el Kohen Gadol viste lino blanco puro y entra solo en la sala más sagrada con la Ketoret para orar por todo Israel.',
        full: 'En el día más sagrado del año, vestido con puras vestiduras de lino blanco Bigdei Laván, el Kohen Gadol camina solo por el silencioso Heijal y entre las dos cortinas de la Amá Traksín. Llevando brasas encendidas y Ketoret finamente molida, llena el Kodesh HaKodashim de fragante humo sobre la Even HaShtiyah y sale con una breve oración de paz, abundancia y expiación para todo Israel.',
      },
    },
  },
};

export const LOCALE_TOURS = ES_TOURS;

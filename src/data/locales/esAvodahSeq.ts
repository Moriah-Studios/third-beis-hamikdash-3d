/**
 * Spanish (`es`) overlay for the three Avodah sequences:
 * `tamid` (11 stages), `yom_kippur` (13 stages, with `rashiAlt` overrides on
 * `morning_tamid` and `torah_musaf`), and `korbanos` (10 stages).
 * Translated directly from `src/data/sequences.ts` and `src/data/korbanos.ts`.
 */

import type { LocaleSeqOverlay } from './types';

export const ES_AVODAH_SEQUENCES: Readonly<Record<string, LocaleSeqOverlay>> = {
  tamid: {
    title: 'La Avodá diaria · veinticuatro horas',
    subtitle: 'Desde la guardia nocturna hasta el cierre de los portones',
    overview: 'Siga un día entero en el Beit HaMikdash en once escenas. Las fuentes nos transmiten el orden del servicio y algunas de sus horas. Las demás horas han sido elegidas para este modelo.',
    stages: {
      daily_night_watch: {
        title: 'La guardia nocturna',
        subtitle: 'Shemirat HaMikdash en veinticuatro puestos',
        narration: 'Los Kohanim hacen guardia en tres puestos en el interior y los Leviím en veintiún puestos fuera de la Azará. Un fuego mantiene cálido Beit HaMoked, donde duermen los ancianos del Beit Av con las llaves de la Azará bajo su custodia. Antes del alba, dos grupos inspeccionan la Azará. En los días laborables llevan dos antorchas; en Shabat utilizan lámparas encendidas en su lugar antes de Shabat. En la cámara de los Javitin dicen: «Shalom, hakol shalom» — todo está en paz. El Ish Har HaBayit recorre los veinticuatro puestos con antorchas delante de él; si un levita apostado fuera de los portones de la Azará se queda dormido en su guardia, le da un golpe con su vara y tiene autoridad para chamuscar su manto, y la gente pregunta: «¿Qué es ese sonido en el patio? ¡La voz de un levita que es golpeado y cuyas vestiduras son quemadas por haberse dormido durante su guardia!» (En Shabat el modelo muestra a los guardias sin antorchas, golpes ni quemaduras. La Mishná no dice cómo se hacía entonces la ronda.)',
      },
      daily_terumas_hadeshen: {
        title: 'El primer sorteo y Terumat HaDeshen',
        subtitle: 'Antes del alba, a la luz del fuego del altar',
        narration: 'Los Kohanim que se han sumergido echan suertes. El elegido se lava en el Kiyor y asciende por el Kévesh descalzo y a solas, llevando la Majtá de plata. Recoge las brasas consumidas de la parte interior del fuego, desciende y las deposita sobre el pavimento al este de la rampa.',
      },
      daily_maarachah_kiyor: {
        title: 'La Maarajá y el lavado en el Kiyor',
        subtitle: 'Tres fuegos, dos leños y doce grifos',
        narration: 'La rueda construida por Ben Katín eleva el Kiyor desde su cisterna. Los demás Kohanim se apresuran a lavarse, cada mano sobre el pie correspondiente. Apilan la ceniza sobre el Tapúaj y disponen tres fuegos: la pira grande, una para las brasas del Ketóret y otra que mantiene vivo el fuego. Un Kóhen añade dos leños.',
      },
      daily_morning_tamid_slaughter: {
        title: '«¡Barkai!» y el Tamid matutino',
        subtitle: 'Se abre el gran portón del Heijal',
        narration: 'El vigía exclama: «¡Barkai!». Según la versión de Matyá ben Shmuel, se pregunta si todo el oriente se ha iluminado hasta Jevrón. El segundo sorteo (Payis) asigna tareas a trece Kohanim: sacrificar, recibir la sangre, limpiar el altar, atender la Menorah y llevar los miembros. El cordero —ya inspeccionado durante cuatro días en Lishkat HaTelaím— vuelve a ser revisado y bebe de una copa de oro. Al oírse abrir el gran portón, se lo sacrifica en las argollas noroccidentales y un Kóhen arroja su sangre sobre el altar.',
      },
      daily_menorah_dishun: {
        title: 'Hatavat HaNerot y el altar de oro',
        subtitle: 'Cinco luminarias y después dos',
        narration: 'Un Kóhen recoge la ceniza del altar de oro en el Tení dorado. Otro pasa las mechas y el aceite viejos de las luminarias de la Menorah al Kuz de oro, y pone aceite y mechas nuevos. Atiende cinco luminarias antes de arrojar la sangre del Tamid y las otras dos después — dejando encendida la Ner HaMaaraví para encender las demás a partir de ella. Es la segunda desde el este si la Menorah está orientada de este a oeste (Rabí, y el Ra’avad), o la luminaria central si está orientada de norte a sur (R’ Elazar b’R’ Shimón, y el Rambam).',
      },
      daily_shema_ketores_payis: {
        title: 'El Shemá y el sorteo del Ketóret',
        subtitle: 'Celebrado en Lishkat HaGazit; mostrado aquí en el patio',
        narration: 'Los Kohanim recitan una bendición, los Diez Mandamientos y el Shemá. Para el sorteo se colocan en círculo. El supervisor retira el turbante de uno de ellos y la cuenta comienza desde él. Cada uno extiende uno o dos dedos para ser contado. El tercer sorteo corresponde al Ketóret y el cuarto a los miembros.',
      },
      daily_morning_ketores_eivarim: {
        title: 'El Ketóret matutino y los Eivarim',
        subtitle: 'Resuena la Magrefá y el pueblo se retira',
        narration: 'La Magrefá es arrojada entre el Ulam y el altar, y los Kohanim y Leviím corren a sus puestos. En el Heijal, un Kóhen extiende las brasas. El pueblo se retira y otro Kóhen ofrece el Ketóret. A continuación suben al fuego del altar los miembros salados sobre la rampa y el Javitin.',
      },
      daily_birkas_kohanim_shir: {
        title: 'Birkat Kohanim, el vino y el Shir Shel Yom',
        subtitle: 'Desde los escalones del Ulam hasta la esquina suroeste',
        narration: 'Los Kohanim alzan las manos sobre sus cabezas y pronuncian una sola bendición. La Mishná describe el Nombre tal como está escrito. Después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban (Yomá 39b). Resuenan las Jatzotzrot de plata. Cuando se vierte el vino sobre el altar, el Segán agita sus paños (Sudarim), Ben Arza golpea el címbalo y los Leviím cantan el salmo del día. Aquí se muestran uno junto al otro.',
      },
      daily_midday_korbanos: {
        title: 'Las ofrendas del pueblo',
        subtitle: 'Nedarim y Nedavot entre los dos Tamid',
        narration: 'Los peregrinos traen sus votos y donativos como Olot y Shelamim, y otros traen ofrendas de expiación. El propietario entra en Ezrat Kohanim únicamente para su Semijá, Shejitá y Tenufá: apoya ambas manos sobre la cabeza de su animal y el Kóhen aguarda listo con un Mizrak. Los demás que traen ofrendas esperan en Ezrat Israel. Los Kohanim llevan la sangre en Mizrakim y las mesas de mármol sirven para enjuagar la carne. El Gran Sanhedrín sesiona en Lishkat HaGazit.',
      },
      daily_afternoon_tamid_menorah: {
        title: 'El Tamid vespertino y el encendido de la Menorah',
        subtitle: 'Tamid shel Bein HaArbayim y Hadlakat HaNerot',
        narration: 'El segundo cordero se sacrifica a las ocho horas y media del día, en las argollas nororientales, y se ofrece a las nueve y media. El Ketóret vuelve a ofrecerse y se encienden las siete luminarias de la Menorah para que ardan hasta la mañana. La segunda mitad del Javitin y el vino ascienden acompañados de trompetas y cánticos.',
      },
      daily_evening_neilah: {
        title: 'Los Eivarim vespertinos y el cierre de los portones',
        subtitle: 'Neilat HaShearim',
        narration: 'Los miembros y las grasas del día pueden arder sobre el altar durante toda la noche. En Beit HaMoked, un Kóhen levanta la losa de mármol por su argolla y toma las llaves de su cadena. Cierra los portones desde adentro y vuelve a colgar las llaves en su sitio, bajo la custodia de los ancianos del Beit Av.',
      },
    },
  },
  yom_kippur: {
    title: 'Yom Kipur · Seder HaAvodá',
    subtitle: 'Cinco inmersiones, diez santificaciones y cuatro entradas interiores',
    overview: 'Siga al Kóhen Gadol mientras alterna entre las vestiduras doradas y las blancas. Trece escenas recorren el orden de Yomá y del Rambam — comenzando con el juramento de los ancianos y del Mishmar en Erev Yom Kipur, e incluyendo las cuatro entradas al Kodesh HaKodashim y la breve plegaria fuera de la Parojet — con el Arón mostrado tal como en el Primer Templo.',
    stages: {
      oath_of_kohen_gadol: {
        title: 'El juramento de los ancianos y del Mishmar',
        subtitle: 'Erev Yom Kipur · siete días de retiro en Palhedrin y juramento',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Durante los siete días previos a Yom Kipur, el Kóhen Gadol permanece apartado en Lishkat Palhedrin, es rociado con cenizas de Pará Adumá los días tercero y séptimo, y es mantenido despierto toda la noche leyendo Iyov, Ezrá, Divrei HaYamim y Daniel. En Erev Yom Kipur, los ancianos del Beit Din lo entregan a los ancianos de la Kehuná (el Mishmar), que lo suben a la cámara alta de Beit Avtinas y lo conjuran: «Mi señor, Kóhen Gadol: nosotros somos emisarios del Beit Din y usted es nuestro emisario y el emisario del Beit Din; lo conjuramos por Aquel que hizo morar Su Nombre en esta Casa a que no modifique nada de cuanto le hemos instruido». Él se aparta y llora, y ellos se apartan y lloran. (El modelo sitúa esta escena interior al aire libre, junto al Ulam, para que pueda verse.)',
      },
      morning_tamid: {
        title: 'El Tamid matutino',
        subtitle: 'Primera inmersión',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Después de sumergirse, el Kóhen Gadol se reviste con ocho vestiduras y santifica sus manos y sus pies. Inicia la ofrenda diaria, quema incienso y atiende las luminarias.',
        rashiAlt: {
          title: 'El Tamid matutino',
          subtitle: 'Primera inmersión · Rashi / Rabí Akiva: toro de Musaf y 7 corderos por la mañana',
          narration: 'Después de sumergirse, el Kóhen Gadol se reviste con ocho vestiduras y santifica sus manos y sus pies. Inicia la ofrenda diaria, quema incienso y atiende las luminarias. Siguiendo a Rabí Akiva (Yomá 70a) y a Rashi, el toro y los siete corderos de Musaf se ofrecen junto con el Tamid matutino.',
        },
      },
      white_linen: {
        title: 'Cuatro vestiduras de lino',
        subtitle: 'Segunda inmersión',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Santifica sus manos y sus pies, se quita las vestiduras doradas y se sumerge. Revestido ahora con túnica, calzones, faja y turbante de lino blanco, vuelve a santificar sus manos y sus pies.',
      },
      first_viduy: {
        title: 'El primer Viduy',
        subtitle: 'Entre el Ulam y el altar',
        garmentBadge: 'Bigdei Lavan',
        narration: 'El Kóhen Gadol apoya ambas manos sobre su toro y confiesa por sí mismo y por su casa. El pueblo responde con una bendición («Baruj shem kevod maljutó leolam vaed»).',
      },
      goat_lottery: {
        title: 'Las dos suertes',
        subtitle: 'Al este del altar, hacia el norte',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Extrae dos suertes de oro del Kalpi, una para Hashem y otra para Azazel. Ata una tira carmesí en la cabeza del macho cabrío que será enviado fuera y otra en el cuello del macho cabrío para Hashem, frente a su lugar de sacrificio. Regresa junto al toro para su segundo Viduy — confesando por sí mismo, por su casa y por todos los Kohanim — y lo sacrifica mientras un Kóhen remueve la sangre (memares) para que no se coagule. Del altar recoge brasas en una Majtá de oro de tres kavim y toma un puñado doble (Jofiná) de incienso finamente molido.',
      },
      inner_ketores: {
        title: 'Entrada 1 de 4 · Incienso tras la Parojet',
        subtitle: 'Primera entrada al Kodesh HaKodashim',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Refutando a los Tzedukim (quienes sostenían que el incienso debía encenderse afuera), lleva las brasas y el puñado doble de incienso finamente molido al Kodesh HaKodashim sin encender. Solo una vez dentro apoya la Majtá entre las varas del Arón y vierte el incienso sobre las brasas, llenando de humo la cámara.',
      },
      short_prayer: {
        title: 'Tefilá Ketzará · La breve plegaria',
        subtitle: 'En el Heijal exterior, al este de la Parojet',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Saliendo de espaldas del Kodesh HaKodashim, el Kóhen Gadol se detiene en el Heijal exterior, justo al este de la Parojet, para elevar una breve plegaria — pidiendo un año de rocío, lluvia y paz, y que las súplicas de los viajeros por caminos secos no interfieran. La abrevia para que el pueblo que aguarda afuera no tema que haya muerto en el interior.',
      },
      hazaos_par: {
        title: 'Entrada 2 de 4 · Aspersión de la sangre del toro',
        subtitle: 'Segunda entrada · 1 hacia arriba y 7 hacia abajo frente a la Kapóret',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Recibiendo el recipiente con la sangre de su toro de manos del Kóhen que la remueve afuera, el Kóhen Gadol entra por segunda vez al Kodesh HaKodashim. De pie entre las varas del Arón, asperja con movimiento de látigo (kematzlif) una vez hacia arriba y siete veces hacia abajo en dirección a la Kapóret, contando cada movimiento en voz alta: «Uno; uno y uno; uno y dos; uno y tres; uno y cuatro; uno y cinco; uno y seis; uno y siete».',
      },
      hazaos_sair: {
        title: 'Entrada 3 de 4 · La sangre del macho cabrío y el altar de oro',
        subtitle: 'Tercera entrada · En el Devir, frente a la Parojet y sobre el altar de oro',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Tras sacrificar el macho cabrío para Hashem, entra por tercera vez al Kodesh HaKodashim para asperjar su sangre una vez hacia arriba y siete veces hacia abajo. Al salir al Heijal repite ambas series frente a la Parojet, mezcla las sangres del toro y del macho cabrío, aplica la mezcla sobre los cuatro cuernos del altar de oro, despeja su superficie superior (teharó shel mizbéaj) para asperjar siete veces directamente sobre el oro y vierte el resto en el Yesod occidental del altar exterior.',
      },
      azazel: {
        title: 'El macho cabrío enviado a Azazel',
        subtitle: 'La tira carmesí se vuelve blanca',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Después de confesar por Israel, entrega el macho cabrío a su escolta (ish ití). Al mismo tiempo, los Emurim (grasas sacrificiales) del toro y del macho cabrío se colocan en una fuente para el altar exterior, mientras su carne es llevada fuera de los tres campamentos para ser quemada en Beit HaDeshen. Rabí Yishmael relata que una tira carmesí atada a la entrada del Santuario se volvió blanca cuando el macho cabrío llegó al desierto. Yomá 67a da el orden: primero se ataba por fuera de la puerta del Ulam, después por dentro, y al final la mitad en la roca y la mitad entre los cuernos del macho cabrío.',
      },
      torah_musaf: {
        title: 'Lectura de la Torá y Musaf',
        subtitle: 'Tercera inmersión',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Sosteniendo un rollo de la Torá, el Kóhen Gadol lee Ajarei Mot y Aj BeAsor en voz alta, recita BeAsor (Bamidbar 29:7–11) de memoria y pronuncia ocho bendiciones. Luego se sumerge y se reviste con las ocho vestiduras de oro. Según el orden del Rambam, ofrece el macho cabrío exterior de Musaf, su carnero, el carnero del pueblo, los Emurim y el Tamid vespertino.',
        rashiAlt: {
          title: 'Lectura de la Torá y Musaf',
          subtitle: 'Tercera inmersión · Rashi / Rabí Akiva: quedan el macho cabrío exterior y dos carneros',
          narration: 'Sosteniendo un rollo de la Torá, el Kóhen Gadol lee Ajarei Mot y Aj BeAsor en voz alta, recita BeAsor (Bamidbar 29:7–11) de memoria y pronuncia ocho bendiciones. Luego se sumerge y se reviste con las ocho vestiduras de oro. Según el orden de Rabí Akiva y Rashi (Yomá 70a), dado que el toro y los siete corderos de Musaf fueron ofrecidos por la mañana, ahora presenta su carnero, el carnero del pueblo, el macho cabrío exterior de Musaf, los Emurim y el Tamid vespertino.',
        },
      },
      retrieve_vessels: {
        title: 'Entrada 4 de 4 · Retiro del Kaf y la Majtá',
        subtitle: 'Cuarta inmersión · Entrada final al Kodesh HaKodashim',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Con vestiduras nuevas de lino blanco para la tarde (lino Hindí valuado en 800 zuz según Rabí Meir, o 12 mané según los Jajamim — más liviano que el lino Pelusín matutino de 12 o 18 mané), el Kóhen Gadol entra en la cámara más íntima por cuarta y última vez. Saca la cuchara del incienso (Kaf) y la Majtá de oro que sostuvo las brasas encendidas.',
      },
      evening_lamps: {
        title: 'Incienso y luminarias de la tarde',
        subtitle: 'Quinta inmersión y el jubiloso acompañamiento',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Nuevamente vestido de oro, quema el incienso vespertino y enciende la Menorah. Santifica sus manos y sus pies, se cambia a sus propias vestiduras y el pueblo lo acompaña a su casa con gran alegría.',
      },
    },
  },
  korbanos: {
    title: 'Seder HaKorbanot · El orden de las ofrendas',
    subtitle: 'Olá, Jatat, Shelamim, Menajot, aves, Asham, Bejor y Maaser',
    overview: 'Diez escenas presentan las ofrendas tal como las enseñan la Torá y la Mishná: dónde se sacrifica cada Korban, cómo se aplica su sangre y quién puede comerlo. Elija entre la vista de estudio y la vista realista sobre las mismas halajot.',
    stages: {
      korban_olah_semichah: {
        title: 'Olá · Semijá y sacrificio en el norte',
        subtitle: 'En las veinticuatro argollas, al norte del altar',
        narration: 'El propietario apoya ambas manos sobre la cabeza de su Olá y confiesa. El sacrificio sigue de inmediato al norte del altar, tal como exige la Torá para Kodshei Kodashim, junto a las argollas fijadas en el pavimento. Un Kóhen recibe la sangre en un Mizrak sagrado y la lleva él mismo hasta el altar.',
      },
      korban_olah_zerikah: {
        title: 'Olá y Shelamim · dos aplicaciones que son cuatro',
        subtitle: 'Esquinas noreste y suroeste, bajo la línea roja',
        narration: 'Desde el Mizrak, el Kóhen arroja la sangre hacia la esquina noreste y luego hacia la esquina suroeste, por debajo de la línea roja (Jut HaSikra) que rodea la mitad del altar. Cada lanzamiento alcanza las dos paredes que confluyen en su esquina, de modo que la sangre llega a los cuatro costados. El remanente se vierte sobre el Yesod meridional, en la esquina suroeste, y desciende por dos orificios hacia el canal (Amá) que lo conduce al torrente de Kidrón (Nájal Kidrón).',
      },
      korban_chatas_karnos: {
        title: 'Jatat exterior · cuatro cuernos sobre la línea roja',
        subtitle: 'Desde el Sovev, girando hacia la derecha',
        narration: 'En la Jatat de un individuo, el Kóhen asciende por el Kévesh y gira hacia el Sovev. Sumerge su dedo índice derecho en la sangre y la aplica en cada cuerno del altar, por encima de la línea roja: sureste, noreste, noroeste y suroeste, girando siempre hacia su derecha. Vierte el remanente sobre el Yesod meridional. La carne es consumida por los Kohanim varones dentro de las cortinas de la Azará.',
      },
      korban_chatas_pnimis: {
        title: 'Jatat interior · dentro del Heijal',
        subtitle: 'Par Kóhen Mashíaj, Par Heelem Davar y Seirei Avodá Zará',
        narration: 'El toro del Kóhen ungido, el toro por un fallo erróneo del Sanhedrín y los machos cabríos comunitarios por idolatría (Seirei Avodá Zará) son ofrendas interiores. El Kóhen Gadol lleva la sangre al Heijal, la asperja siete veces hacia la Parojet y la aplica sobre los cuatro cuernos del altar de oro. Vierte el remanente en el Yesod occidental del altar exterior. Su carne se lleva fuera de los tres campamentos y se quema en Beit HaDeshen.',
      },
      korban_hefsheit_tables: {
        title: 'Desuello, despiece y salazón',
        subtitle: 'Beit HaMitbajayim y las mesas de mármol',
        narration: 'La Olá se cuelga de los ganchos de hierro fijados en las vigas de cedro sobre los pilares bajos al norte del altar. Los Kohanim la desuellan y la dividen en sus miembros. Las entrañas se enjuagan sobre las ocho mesas de mármol situadas entre los pilares y se lavan las patas. Los miembros se colocan en la mesa de mármol al oeste del Kévesh, se salan en la mitad inferior de la rampa y se llevan arriba hacia la gran hoguera (Maarajá Guedolá).',
      },
      korban_shelamim_todah: {
        title: 'Shelamim y Todá · el mecimiento y los cuarenta panes',
        subtitle: 'Kodashim Kalim, sacrificados en cualquier lugar de la Azará',
        narration: 'Los Shelamim y la Todá son Kodashim Kalim. Pueden sacrificarse en cualquier punto de la Azará y su sangre se arroja en dos aplicaciones que son cuatro. El propietario sostiene las grasas junto con el pecho (Jazé) y el muslo derecho (Shok), el Kóhen coloca sus manos debajo y juntos los mecen (Tenufá). Las grasas se queman sobre el altar, mientras que el pecho y el muslo corresponden a los Kohanim. La Todá viene acompañada de cuarenta panes de cuatro clases, diez de cada una: tres clases de matzá y una de jametz. El Kóhen toma un pan de cada clase. El propietario y su familia comen el resto en cualquier lugar dentro de las murallas de Jerusalén: la Todá durante un día y una noche hasta la medianoche, y los Shelamim durante dos días y la noche intermedia. La Torá permite comer la Todá hasta el alba; Jazal fijaron el límite en la medianoche para resguardar de consumirla demasiado tarde. Observe la única excepción: los dos corderos de Shavuot (Zivjei Shalmei Tzibur) son los únicos Shelamim comunitarios y, a diferencia de los privados, son Kodshei Kodashim — se sacrifican en el norte y los comen los Kohanim varones dentro de la Azará.',
      },
      korban_menachos: {
        title: 'Menajot · acercamiento y puñado',
        subtitle: 'Hagashá en la esquina suroeste',
        narration: 'Una Minjá de harina fina de trigo se mezcla con aceite de oliva en una vasija sagrada y se coloca incienso (Levoná) sobre ella. El Kóhen acerca la vasija (Hagashá) a la esquina suroeste del altar, frente al borde del cuerno. Luego toma un puñado (Kómetz) con sus tres dedos medios, lo deposita en una vasija sagrada y lo quema sobre el fuego junto con toda la Levoná, y los Kohanim comen el resto dentro de la Azará. Las cinco Menajot voluntarias son: Sólet (harina cruda), Majavat (sartén plana), Marjeshet (sartén honda) y Maafé Tanur (Jalot o Rekikín horneados). Entre las ofrendas de harina obligatorias distintas se incluyen Minjat Jotei (sin aceite ni Levoná), Minjat Kohanim (quemada por completo) y Minjat Nesajim, que acompaña a las ofrendas animales.',
      },
      korban_haof: {
        title: 'Ofrendas de aves · Meliká y escurrido',
        subtitle: 'Olá en el sureste arriba, Jatat en el suroeste abajo',
        narration: 'Las ofrendas de aves no se sacrifican con cuchillo: el Kóhen corta la nuca con la uña del pulgar (Meliká). La Olat HaOf se ofrece arriba, en la esquina sureste. Separa la cabeza, escurre la sangre (Mitzui) sobre la pared del altar por encima de la línea roja y arroja el buche con sus plumas hacia el este, al lugar de la ceniza. La Jatat HaOf se ofrece abajo, en la esquina suroeste. No separa la cabeza, asperja parte de su sangre sobre la pared por debajo de la línea roja y escurre el resto sobre el Yesod. Su carne es consumida por los Kohanim.',
      },
      korban_asham: {
        title: 'Asham · Ofrenda por culpa',
        subtitle: 'Kodshei Kodashim · Sacrificio en el norte',
        narration: 'El carnero mostrado aquí es un Asham Guezeilot. El propietario restituye lo que tomó y añade una quinta parte (Jómesh). Los seis Ashamot son: Guezeilot, Meilot, Shifjá Jarufá, Nazir, Metzora y Taluy. El sacrificio y la recepción de la sangre se realizan en el norte. Dos aplicaciones alcanzan las cuatro paredes, por debajo del Jut HaSikra en Beit Shení. Los Kohanim varones comen la carne en la Azará ese día y la noche siguiente hasta la medianoche. El Kóhen vierte la sangre restante en el Yesod suroeste.',
      },
      korban_bechor_maaser: {
        title: 'Bejor y Maaser Beheimá · Mataná Ajat',
        subtitle: 'Kodashim Kalim · Un solo vertido frente al Yesod',
        narration: '«Haasirí yihyé kódesh» — el décimo será sagrado. El Bejor, el Maaser Beheimá y el Pésaj requieren cada uno un solo vertido contra la pared sobre el Yesod. La esquina sureste en Beit Shení carecía de Yesod. En el corral, el propietario marca cada décimo animal con una vara mojada en ocre rojo (sikra) y lo declara sagrado. El sacrificio puede realizarse en cualquier lugar de la Azará. Los Kohanim comen el Bejor, el propietario come el Maaser y únicamente el grupo inscrito come el Pésaj.',
      },
    },
  },
};

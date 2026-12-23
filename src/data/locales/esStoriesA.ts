/**
 * Paquete diferido en español (`es`) para Historias Parte A
 * (39 historias, 156 escenas — Mishkán, Shiló, Nov, Guivón, Primer Templo,
 * Retorno a Sion y Segundo Templo).
 *
 * Traducción directa de las historias canónicas en inglés (`TANACH_STORIES`).
 * Registro formal (`usted` en la voz narrativa y trato respetuoso hacia reyes),
 * comillas latinas `«…»`, signos `¿…?` y `¡…!`, terminología halájica y del
 * Mikdash consistente, cero referencias prohibidas y solo nombres Divinos
 * reverentes (`Hashem`, `Di-s`, `el Eterno`).
 */

import type { LocaleStoryOverlay } from './types';

export const ES_STORIES_A: Readonly<Record<string, LocaleStoryOverlay>> = {
  mishkan_betzalel: {
    title: 'La construcción del Mishkán y la sabiduría de Betzalel',
    sourceBadge: 'Shemot 35:30–36:38 · 40:17–38 · Berajot 55a',
    scenes: {
      betzalel_gifts: {
        title: '«¡Demasiado!» — Las ofrendas desbordan',
        narration:
          'Mañana tras mañana, el pueblo trae oro, tejélet, argamán, toláat shaní, lino fino y madera de acacia. Los artesanos acuden a Moshé y le dicen: «El pueblo está trayendo más de lo necesario». Moshé manda pregonar por todo el campamento que cesen las donaciones.',
      },
      betzalel_wisdom: {
        title: 'La sabiduría de Betzalel: primero la casa, después los utensilios',
        narration:
          'Moshé ordena a Betzalel hacer un Arón, los utensilios y un Mishkán. Betzalel pregunta: «Una persona construye una casa y luego introduce en ella los utensilios. ¿Dónde colocaré los utensilios que haga?». Junto con Oholiav muestra a Moshé las Yeriot, tejidas con maasé joshev (tejido artístico de tapicería) de tejélet, argamán, toláat shaní y lino, sin hilo de oro.',
      },
      betzalel_kerashim: {
        title: 'Los cuarenta y ocho Kerashim se alzan erguidos',
        narration:
          'Los constructores llevan a Moshé las basas de plata, las tablas revestidas de oro y sus travesaños, pero nadie logra erigir el Mishkán. Hashem dice a Moshé que ponga sus manos en la obra, y el Mishkán se levanta como por sí mismo. Los cuarenta y ocho Kerashim quedan en pie, cada uno sobre dos basas de plata.',
      },
      betzalel_cloud: {
        title: 'La Nube de Gloria llena el Mishkán',
        narration:
          'Moshé concluye la obra. La nube cubre el Ohel Moed y la gloria de Hashem llena el Mishkán, de modo que ni siquiera Moshé puede entrar. De día, la nube de Hashem reposa sobre el Mishkán, y de noche hay fuego en ella, ante los ojos de todo Israel.',
      },
    },
  },
  mishkan_eighth_day: {
    title: 'El octavo día del Mishkán',
    sourceBadge: 'Vayikrá 9:1–24 · Shemot 40:34–38',
    scenes: {
      eighth_tribes: {
        title: 'Toda la congregación comparece ante Hashem',
        narration:
          'Durante siete días Moshé ha desempeñado el servicio del Mishkán. Al octavo día, primero de Nisán, convoca a Aharón, a sus hijos y a los ancianos de Israel. Toda la congregación se acerca al Ohel Moed, pues Moshé les anuncia: «Hoy Hashem se aparecerá a ustedes».',
      },
      eighth_avodah: {
        title: '«Acércate al altar» — La primera Avodá de Aharón',
        narration:
          'Aharón es humilde y teme acercarse. Moshé le dice: «¿Por qué te avergüenzas? ¡Para esto fuiste elegido!». Entonces Aharón sube al altar de bronce. Presenta primero sus propias ofrendas y luego las del pueblo, mientras sus hijos le alcanzan la sangre.',
      },
      eighth_blessing: {
        title: 'Aharón alza sus manos y bendice al pueblo',
        narration:
          'Concluidas las ofrendas, Aharón alza sus manos hacia el pueblo y lo bendice. Luego él y Moshé entran en el Ohel Moed, salen y bendicen juntos a la congregación: «Que la Shejiná repose sobre la obra de vuestras manos».',
      },
      eighth_fire: {
        title: 'Sale fuego de delante de Hashem',
        narration:
          'Un fuego sale de delante de Hashem y consume las ofrendas sobre el altar. Todo el pueblo lo ve, prorrumpe en júbilo y cae sobre su rostro. La nube cubre el Ohel Moed y la gloria de Hashem llena el Mishkán.',
      },
    },
  },
  nadav_avihu_silence: {
    title: 'Nadav y Avihú y el silencio de Aharón',
    sourceBadge: 'Vayikrá 10:1–11 · Zevajim 115b',
    scenes: {
      nadav_pans: {
        title: 'Una ofrenda de Ketóret que no fue ordenada',
        narration:
          'Es todavía el octavo día, y el fuego de delante de Hashem acaba de consumir las ofrendas. Nadav y Avihú, hijos de Aharón, toman cada uno su incensario, ponen fuego y Ketóret en él y se acercan al Ohel Moed. Presentan ante Hashem un fuego extraño que Él no les había ordenado.',
      },
      nadav_fire: {
        title: '«En los que se acercan a Mí seré santificado»',
        narration:
          'Sale fuego de delante de Hashem, y Nadav y Avihú mueren ante Hashem. Moshé se vuelve hacia Aharón: «Esto es lo que habló Hashem: en los que se acercan a Mí seré santificado, y ante todo el pueblo seré honrado». Así consuela a su hermano explicándole que la Casa ha sido santificada mediante quienes estaban más cerca de Hashem.',
      },
      nadav_aharon_still: {
        title: 'Vayidom Aharón — «Y Aharón guardó silencio»',
        narration:
          'Aharón calla y acepta el juicio de Hashem. Jazal enseñan que fue recompensado por su silencio: Hashem le habló directamente a él solo y le transmitió el mandamiento de que los Kohanim no deben servir tras beber vino. Detrás de él permanecen Elazar e Itamar, los hijos que le quedan.',
      },
      nadav_mishael: {
        title: 'Mishael y Eltzafán sacan a sus primos',
        narration:
          'Moshé llama a Mishael y Eltzafán, hijos de Uziel, tío de Aharón. Estos Leviím sacan a Nadav y Avihú fuera del campamento envueltos en sus túnicas de lino, a las que el fuego no había dañado. Moshé declara: «Vuestros hermanos, toda la Casa de Israel, llorarán por el incendio que Hashem encendió».',
      },
    },
  },
  mishkan_nesiim: {
    title: 'Los doce Nesiím y los seis carros cubiertos',
    sourceBadge: 'Bamidbar 7:1–89',
    scenes: {
      nesiim_wagons: {
        title: 'Seis carros cubiertos llegan al Mishkán',
        narration:
          'Ese mismo primero de Nisán en que se erige el Mishkán —inicio de una dedicación de doce días hasta el 12 de Nisán—, los doce Nesiím traen seis carros cubiertos y doce bueyes: un carro por cada dos Nesiím y un buey por cada uno. Como habían tardado demasiado en aportar para la construcción del Mishkán, ahora se apresuran a ser los primeros.',
      },
      nesiim_leviyim: {
        title: 'Gershón, Merarí y Kehat reciben sus tareas',
        narration:
          'Moshé entrega dos carros a la familia de Gershón para las cortinas y cuatro a la familia de Merarí para las tablas, columnas y basas. La familia de Kehat no recibe ninguno: ellos llevan el Arón y los demás utensilios sagrados sobre sus hombros.',
      },
      nesiim_nachshon: {
        title: 'Najshón ben Aminadav trae la primera ofrenda',
        narration:
          'Durante doce días acude un Nasí cada día. El primer día, Najshón ben Aminadav, de Yehudá, trae una fuente de plata y una jofaina de plata, ambas llenas de harina fina mezclada con aceite, y una cuchara de oro llena de Ketóret. Cada Nasí después de él presenta exactamente la misma ofrenda.',
      },
      nesiim_voice: {
        title: 'La Voz entre los dos Keruvim',
        narration:
          'Tras las ofrendas de los Nesiím, la Torá relata cómo Moshé entraba al Ohel Moed, deteniéndose fuera de la Parojet, para hablar con Hashem. Oía entonces la Voz que le hablaba desde arriba de la Kapóret que cubre el Arón, de entre los dos Keruvim.',
      },
    },
  },
  eldad_meidad_elders: {
    title: 'Eldad, Meidad y los setenta ancianos en el Ohel Moed',
    sourceBadge: 'Bamidbar 11:16–30 · Sanhedrín 17a',
    scenes: {
      eldad_seventy_gather: {
        title: 'Setenta ancianos alrededor de la Tienda',
        narration:
          'Moshé ha expresado a Hashem que no puede sobrellevar solo la carga de todo el pueblo. Hashem le ordena reunir a setenta ancianos que la compartan con él. Moshé los lleva al Ohel Moed y los sitúa alrededor de la Tienda.',
      },
      eldad_cloud_prophecy: {
        title: 'Una lámpara enciende a otra',
        narration:
          'Hashem desciende en la nube y habla a Moshé. Toma parte del espíritu que reposa sobre Moshé y lo pone sobre los setenta ancianos, y ellos profetizan (veló yasafu). Rashi compara a Moshé con una lámpara de la que se encienden otras lámparas: su propia luz no disminuye en absoluto.',
      },
      eldad_camp_report: {
        title: 'Dos profetas dentro del campamento',
        narration:
          'Eldad y Meidad permanecieron en el campamento. La Guemará explica que se consideraban indignos de semejante grandeza. Ahora profetizan allí, y un joven corre a avisar a Moshé. Yehoshúa bin Nun, servidor de Moshé, dice: «Señor mío, Moshé, ¡detenlos!».',
      },
      eldad_moshe_humility: {
        title: '«¡Ojalá todo el pueblo fuera profeta!»',
        narration:
          'Moshé responde a Yehoshúa: «¿Acaso sientes celos por mí? ¡Ojalá todo el pueblo de Hashem fuera profeta y que Hashem pusiera Su espíritu sobre ellos!». Se alegra de que otros hayan recibido profecía. Luego Moshé y los ancianos regresan al campamento.',
      },
    },
  },
  miriam_ohel_moed: {
    title: 'Miriam, Aharón y Moshé convocados al Ohel Moed',
    sourceBadge: 'Bamidbar 12:1–15 · Sotá 9b',
    scenes: {
      miriam_sudden_call: {
        title: '«Salid los tres»',
        narration:
          'Miriam y Aharón han hablado acerca de Moshé, y Hashem lo ha oído. La Torá atestigua que Moshé era sumamente humilde, más que cualquier ser humano sobre la tierra. De pronto, Hashem ordena a los tres que salgan al Ohel Moed, y ellos acuden.',
      },
      miriam_pillar_cloud: {
        title: 'La columna de nube a la entrada',
        narration:
          'Hashem desciende en una columna de nube a la entrada de la Tienda y llama adelante a Aharón y a Miriam. Los demás profetas perciben visiones o sueños. «No es así Mi siervo Moshé —dice Hashem—. En toda Mi casa es fiel. Boca a boca hablo con él».',
      },
      miriam_keil_na: {
        title: '«Por favor, Keil, cúrala ahora»',
        narration:
          'La nube se retira de la Tienda y Miriam queda afectada de tzaráat. Aharón suplica a Moshé por su hermana. Moshé clama a Hashem en cinco breves palabras: «Keil na refa na lah», por favor cúrala ahora. De él aprende la Guemará que una plegaria puede ser muy breve.',
      },
      miriam_seven_days: {
        title: 'Todo Israel espera a Miriam',
        narration:
          'Miriam permanece fuera del campamento durante siete días, y el pueblo entero no emprende la marcha hasta su regreso. La Mishná explica por qué recibe este honor: antaño ella esperó junto al río vigilando a su hermanito Moshé, y ahora todo Israel la espera a ella.',
      },
    },
  },
  korach_censers: {
    title: 'Los 250 incensarios de Kóraj y Aharón deteniendo la plaga',
    sourceBadge: 'Bamidbar 16–17 · Sanhedrín 110a',
    scenes: {
      korach_250_censers: {
        title: '«Cada hombre su incensario» — 250 incensarios en el Ohel Moed',
        narration:
          'Kóraj ha reunido al pueblo contra Moshé y Aharón, disputando la Kehuná. Por la mañana, doscientos cincuenta hombres se presentan a la entrada del Ohel Moed, cada uno con fuego y Ketóret en su incensario de bronce, y Aharón comparece con el suyo. Hashem mostrará a quién ha elegido.',
      },
      korach_bronze_plating: {
        title: 'Los incensarios se convierten en revestimiento del altar',
        narration:
          'El fuego de Hashem consumió a los doscientos cincuenta hombres y sus incensarios quedaron santificados. Hashem ordenó que Elazar, hijo de Aharón, los recogiera. Fueron batidos en láminas delgadas para recubrir el Mizbeaj de bronce, como señal de que solo los hijos de Aharón pueden ofrecer Ketóret ante Hashem.',
      },
      korach_aharon_runs: {
        title: 'Aharón se interpone entre los vivos y los muertos',
        narration:
          'El pueblo vuelve a quejarse y estalla una plaga entre ellos. Moshé indica a Aharón que tome un incensario con fuego del Mizbeaj, ponga Ketóret en él y corra hacia la congregación. Aharón irrumpe en medio del pueblo y se sitúa entre los muertos y los vivos, y la plaga se detiene.',
      },
      korach_peace_returns: {
        title: 'Aharón regresa junto a Moshé',
        narration:
          'La plaga ha cesado y Aharón vuelve junto a Moshé a la entrada del Ohel Moed. El mismo Ketóret que el pueblo había temido acaba de salvarlo. Jazal enseñan: quien sostiene una disputa transgrede el mandato de «no será como Kóraj y su congregación».',
      },
    },
  },
  mateh_aharon: {
    title: 'La vara de almendro florecida de Aharón',
    sourceBadge: 'Bamidbar 17:16–26 · Yomá 52b',
    scenes: {
      mateh_twelve_staves: {
        title: 'Doce varas ante el Arón',
        narration:
          'Hashem ordena a Moshé tomar una vara del príncipe de cada tribu y escribir en cada una su nombre, inscribiendo el de Aharón en la vara de Leví. Moshé las deposita ante Hashem en el Ohel HaEidut. Coloca la vara de Aharón en el centro para que nadie diga que floreció por estar más cerca.',
      },
      mateh_blossoms: {
        title: 'Flores, brotes y almendras maduras',
        narration:
          'Al día siguiente Moshé entra en el Ohel HaEidut, y la vara de Aharón ha florecido: echó flores, produjo capullos y dio almendras maduras en una sola noche. Rashi explica por qué almendras: el almendro florece antes que cualquier otro árbol frutal, y Hashem responde con presteza a quien cuestiona la Kehuná.',
      },
      mateh_princes_behold: {
        title: 'Cada príncipe recoge su propia vara',
        narration:
          'Moshé saca todas las varas de delante de Hashem ante los hijos de Israel. Todos ven que once tribus tienen madera seca y que la vara de Aharón está cubierta de flores y almendras. Cada príncipe busca su propia vara y la toma de vuelta.',
      },
      mateh_eternal_keepsake: {
        title: 'Guardada como señal ante el Arón',
        narration:
          'Hashem indica a Moshé devolver la vara de Aharón a su sitio ante el Arón (HaEidut), para que quede guardada como señal. La Guemará enumera lo que reposaba junto al Arón: la vasija del maná, la redoma del Shemen HaMishjá y la vara de Aharón con sus almendras y flores. Todo ello fue ocultado más tarde junto con el Arón.',
      },
    },
  },
  tzelofchad_daughters: {
    title: 'Las hijas de Tzelofjad en el Ohel Moed',
    sourceBadge: 'Bamidbar 27:1–11 · Bava Batra 119a–b',
    scenes: {
      tzelofchad_five_sisters: {
        title: 'Cinco hermanas se adelantan',
        narration:
          'Transcurre el cuadragésimo año en el desierto y la Tierra está próxima a repartirse. Majlá, Noá, Joglá, Milká y Tirtzá, las hijas de Tzelofjad, se presentan con firmeza ante Moshé, Elazar HaKóhen, los Nesiím y toda la congregación.',
      },
      tzelofchad_plea: {
        title: '«Dadnos una heredad»',
        narration:
          'Las hermanas dicen: «¿Por qué ha de perderse el nombre de nuestro padre de su familia por no haber tenido hijo varón? Dadnos una posesión entre los hermanos de nuestro padre». La Guemará las llama sabias, eruditas y justas. Rashi añade que amaban la Tierra de Israel igual que su antepasado Yosef.',
      },
      tzelofchad_before_hashem: {
        title: '«Las hijas de Tzelofjad hablan con justicia»',
        narration:
          'Moshé no resuelve el caso por cuenta propia, sino que lo eleva ante Hashem en el Ohel Moed. Hashem responde: «Con justicia hablan las hijas de Tzelofjad. Dales posesión hereditaria entre los hermanos de su padre y transfiéreles la herencia de su padre».',
      },
      tzelofchad_eternal_law: {
        title: 'Una ley escrita por mérito suyo',
        narration:
          'Moshé enseña al pueblo la ley sucesoria: cuando un hombre no deja hijo varón, hereda su hija. La Guemará afirma que este pasaje merecía haberse escrito por medio de Moshé, pero las hijas de Tzelofjad tuvieron el mérito de que quedara escrito gracias a ellas.',
      },
    },
  },
  yehoshua_shiloh_lots: {
    title: 'Yehoshúa y Elazar reparten Eretz Yisrael en Shiló',
    sourceBadge: 'Yehoshúa 18:1–10 · Bava Batra 122a',
    scenes: {
      yehoshua_erects_shiloh: {
        title: 'El Ohel Moed se alza en Shiló',
        narration:
          'Todo Israel se congrega en Shiló y erige allí el Ohel Moed. Siete tribus aún no han recibido sus porciones. Yehoshúa les pregunta hasta cuándo seguirán postergando y les indica elegir tres hombres por cada tribu para recorrer la Tierra y describirla por escrito.',
      },
      yehoshua_survey_scrolls: {
        title: 'La Tierra descrita en un rollo',
        narration:
          'Los emisarios recorren la Tierra y consignan sus ciudades en un rollo, divididas en siete lotes. Siendo tres hombres por cada una de las siete tribus, son veintiuno en total. Regresan ante Yehoshúa al campamento de Shiló y depositan el rollo frente a él.',
      },
      yehoshua_urim_lots: {
        title: 'Las suertes y el Urim VeTumim',
        narration:
          'Yehoshúa echa suertes para las tribus ante Hashem. La Guemará describe el procedimiento: Elazar viste el Urim VeTumim y ante él hay dos urnas, una para las tribus y otra para los límites. Anuncia cada tribu y su territorio por Rúaj HaKodesh, y acto seguido esas mismas suertes salen en su mano.',
      },
      yehoshua_tribes_inherit: {
        title: 'Siete tribus reciben sus heredades',
        narration:
          'Binyamín, Shimón, Zevulún, Yisajar, Asher, Naftalí y Dan reciben sus heredades. Elazar HaKóhen, Yehoshúa y los jefes de las tribus concluyen el reparto por sorteo en Shiló, delante de Hashem, a la entrada del Ohel Moed.',
      },
    },
  },
  shmuel_shiloh_call: {
    title: 'Shmuel oye el llamado de Hashem en Shiló',
    sourceBadge: 'Shmuel I 3:1–21 · Kidushín 78b',
    scenes: {
      shmuel_lamp: {
        title: 'Antes de que se apague la lámpara de Di-s',
        narration:
          'La noche reposa sobre Shiló y la palabra de Hashem es escasa en aquellos días. Las luminarias de la Menorah aún arden en el Heijal, donde se halla el Arón. El joven Shmuel descansa en su propio sitio afuera, en el patio de los Leviím, pues no se sienta ni se recuesta uno dentro del Heijal.',
      },
      shmuel_three_calls: {
        title: '«Heme aquí, porque me llamaste»',
        narration:
          'Hashem llama a Shmuel. Él cree que es Elí, corre hacia él y dice: «Heme aquí, porque me llamaste». Elí responde: «Yo no te llamé; vuelve a acostarte». Esto sucede tres veces, hasta que Elí comprende que es Hashem quien llama al niño.',
      },
      shmuel_hineni: {
        title: '«Habla, Hashem, que Tu siervo escucha»',
        narration:
          'Elí instruye a Shmuel para que responda: «Habla, Hashem, que Tu siervo escucha». El llamado vuelve a resonar —«¡Shmuel, Shmuel!», repetido con afecto, señala Rashi— y él contesta: «Habla, que Tu siervo escucha». Recibe una dura profecía sobre la casa de Elí. Por la mañana le refiere todo, y Elí dice: «Él es Hashem; que haga lo que parezca bueno a Sus ojos».',
      },
      shmuel_prophet: {
        title: 'Desde Dan hasta Beer Sheva',
        narration:
          'Shmuel crece, Hashem está con él y ninguna de sus palabras cae en vano. Todo Israel, desde Dan hasta Beer Sheva, sabe que es un profeta fiel de Hashem. Hashem vuelve a manifestarse en Shiló, y la palabra de Shmuel llega a todo Israel.',
      },
    },
  },
  shiloh_aron_capture: {
    title: 'La captura del Arón y la caída de Elí en Shiló',
    sourceBadge: 'Shmuel I 4:1–18 · Zevajim 118b',
    scenes: {
      shiloh_aron_taken: {
        title: 'El Arón es sacado de Shiló',
        narration:
          'Tras una derrota en Even HaEzer, los ancianos de Israel dicen: «Tomemos el Arón del pacto de Hashem desde Shiló, para que venga entre nosotros y nos salve». El Arón cubierto es sacado sobre sus varas a través del patio. Jofní y Pinjás, hijos de Elí, lo acompañan.',
      },
      shiloh_eli_waits: {
        title: 'Elí aguarda junto al camino',
        narration:
          'Elí HaKóhen tiene noventa y ocho años y ya no ve. Permanece sentado en su silla junto al camino, fuera del portón, aguardando noticias de la batalla, «porque su corazón temblaba por el Arón de Hashem».',
      },
      shiloh_runner_news: {
        title: 'El mensajero llegado del frente',
        narration:
          'Un hombre de Binyamín corre desde el campo de batalla y llega a Shiló aquel mismo día, con las vestiduras rasgadas y tierra sobre la cabeza. Anuncia a Elí que Israel huyó, que Jofní y Pinjás murieron y que el Arón fue capturado. Al oír mencionar el Arón, Elí cae de su silla y fallece. Había juzgado a Israel durante cuarenta años.',
      },
      shiloh_quiet_stone: {
        title: 'Shiló queda en silencio',
        narration:
          'El Mishkán permaneció en Shiló durante 369 años, con muros de piedra cubiertos arriba por las Yeriot tejidas. Tras la muerte de Elí, Shiló fue destruida y el Mishkán se trasladó a Nov. Más tarde Yirmiyahu envía al pueblo a mirar Shiló y aprender: un lugar santo no protege a quien rehúsa enmendar su conducta. «Mejorad vuestros caminos y vuestras acciones».',
      },
    },
  },
  david_nov_lechem: {
    title: 'David y el Lejem HaPanim de Ajimélej en Nov',
    sourceBadge: 'Shmuel I 21:2–11 · Menajot 95b–96a',
    scenes: {
      nov_david_arrives: {
        title: 'David llega solo a Nov',
        narration:
          'Después de Shiló, el Mishkán se alzó como santuario de tienda en Nov, la ciudad de los Kohanim. David huye del rey Shaúl y arriba solo y hambriento. Ajimélej HaKóhen sale temblando a su encuentro: «¿Por qué vienes solo?».',
      },
      nov_warm_loaves: {
        title: 'Pan todavía tibio después de una semana',
        narration:
          'Cada Shabat se retiran los doce panes del Lejem HaPanim del Shulján de oro y se colocan de inmediato panes frescos. Milagrosamente, los panes anteriores siguen tan tibios como el día en que fueron dispuestos. Son santos y solo los Kohanim pueden comerlos.',
      },
      nov_pikuach_nefesh: {
        title: 'Cinco panes para salvar una vida',
        narration:
          'David solicita cinco panes, pero no hay más pan que el Lejem HaPanim. La Guemará explica que la vida de David corría peligro a causa del hambre. Pikuaj néfesh —preservar la vida— prevalece sobre la prohibición, de modo que Ajimélej le entrega el pan sagrado.',
      },
      nov_sword_ephod: {
        title: '«No hay otra igual; dámela»',
        narration:
          'David pregunta si hay una lanza o una espada a mano. Ajimélej responde que allí se guarda la espada de Goliat, a quien David abatió en el valle de Elá, envuelta en un manto detrás del Efod. David dice: «No hay otra igual; dámela». La toma y prosigue su huida aquel mismo día.',
      },
    },
  },
  shlomo_givon_dream: {
    title: 'El sueño de sabiduría de Shlomó en Guivón',
    sourceBadge: 'Melajim I 3:4–15 · Divrei HaYamim II 1:3–13',
    scenes: {
      givon_thousand_olos: {
        title: 'Mil Olot en la gran Bamá',
        narration:
          'El joven rey Shlomó sube a la gran Bamá de Guivón, en las colinas cercanas a Jerusalén. Allí se encuentran el Ohel Moed de Moshé y el altar de bronce de Betzalel. Shlomó ofrece mil Olot sobre aquel altar.',
      },
      givon_lev_shomea: {
        title: '«Pide lo que he de darte»',
        narration:
          'Aquella noche Hashem se aparece a Shlomó en sueños y le dice: «Pide lo que he de darte». Shlomó no solicita larga vida, ni riquezas, ni victoria sobre sus enemigos. Pide un «lev shomea», un corazón comprensivo, para juzgar al pueblo y discernir entre el bien y el mal.',
      },
      givon_wisdom_granted: {
        title: 'Sabiduría, y también lo que no pidió',
        narration:
          'La petición de Shlomó agrada a los ojos de Hashem. Él le concede un corazón sabio e inteligente, como nadie antes ni después de él. También le otorga aquello que no pidió: riqueza y honor. Y le promete larga vida si anda en los caminos de Hashem, como hizo David su padre.',
      },
      givon_dawn_builder: {
        title: 'Shlomó despierta dispuesto a construir',
        narration:
          'Shlomó despierta y comprende que el sueño era verdadero. Regresa a Jerusalén y comparece ante el Arón de Hashem, que David había subido allí. Ofrece Olot y Shelamim y celebra un banquete para todos sus servidores. En el cuarto año de su reinado comenzará a edificar la Casa de Hashem.',
      },
    },
  },
  david_aron_jerusalem: {
    title: 'El rey David lleva el Arón a Jerusalén',
    sourceBadge: 'Shmuel II 6:12–19 · Divrei HaYamim I 15–16 · Sotá 35a–b',
    scenes: {
      david_levite_shoulders: {
        title: 'Sobre sus hombros, con las varas',
        narration:
          'La primera vez, el Arón fue puesto en un carro tirado por bueyes, y Uzá murió al sujetarlo. Ahora David reúne a los Kohanim y Leviím y les ordena prepararse. Vestidos de lino blanco, los Leviím alzan el Arón por sus Badim y lo llevan sobre sus hombros, tal como ordenó Moshé.',
      },
      david_six_paces: {
        title: 'Una ofrenda cada seis pasos',
        narration:
          'Cuando los portadores han dado seis pasos, David sacrifica un buey y un ternero cebado. En la Guemará, Rav Jisdá explica que así se hacía cada seis pasos a lo largo del camino. Los Kohanim tocan las trompetas y los Leviím hacen sonar shofares y címbalos y tañen arpas y liras.',
      },
      david_linen_dance: {
        title: 'David danza con todas sus fuerzas',
        narration:
          'El rey David viste un sencillo efod de lino. Salta y danza ante Hashem con todas sus fuerzas, sin reparar en su propio honor. Todo Israel hace subir el Arón con aclamaciones de alegría y al son del shofar.',
      },
      david_tent_zion: {
        title: 'El Arón reposa en la tienda de David',
        narration:
          'El Arón queda instalado en su lugar dentro de la tienda que David le armó en la Ciudad de David. David presenta ofrendas y bendice al pueblo en el Nombre de Hashem. Reparte a cada hombre y a cada mujer una hogaza de pan, un eshpar y una ashishá, que la Guemará explica como una ración de carne y una torta de harina fina.',
      },
    },
  },
  david_aravnah: {
    title: 'El rey David compra Góren Aravná',
    sourceBadge: 'Shmuel II 24:18–25 · Divrei HaYamim I 21:18–22:1',
    scenes: {
      aravnah_floor: {
        title: 'El rey David sube a la era',
        narration:
          'Una plaga ha golpeado a Israel tras el censo del pueblo. Gad HaNaví ordena al rey David erigir un altar en la era de Aravná el yevusí. Aravná está trillando trigo en Har HaMoriah cuando ve acercarse al rey y se inclina hasta el suelo.',
      },
      aravnah_purchase: {
        title: '«No presentaré ofrendas que no me cuesten nada»',
        narration:
          'Aravná ofrece la era, los bueyes y la leña como regalo. David insiste en pagar el precio íntegro. Shmuel registra cincuenta shékels de plata y Divrei HaYamim seiscientos shékels de oro. La Guemará explica que recaudó cincuenta de cada una de las doce tribus.',
      },
      aravnah_fire: {
        title: 'Fuego del cielo responde a David',
        narration:
          'David construye un altar, ofrece sacrificios e invoca a Hashem. Fuego del cielo le responde sobre el altar y la plaga cesa. David proclama: «Esta es la Casa de Hashem, y este es el altar para las ofrendas de Israel».',
      },
      aravnah_temple: {
        title: 'En este lugar construye Shlomó la Casa',
        narration:
          'Shlomó edifica el Primer Beit HaMikdash en Har HaMoriah, en el sitio que preparó su padre David. El emplazamiento del altar jamás cambia. Aquí ató Avraham a Yitzjak, y aquí presentaron sus ofrendas Nóaj, Kayin, Hével y Adam.',
      },
    },
  },
  shmuel_david_blueprint: {
    title: 'Shmuel y David: el plano profético del Santuario',
    sourceBadge: 'Zevajim 54b · Divrei HaYamim I 28:11–19 · Rashi Zevajim 54b',
    scenes: {
      blueprint_ramah_survey: {
        title: 'Años antes, en Ramá: buscando el lugar',
        narration:
          'Años antes de reinar, David estudia con Shmuel HaNaví en Ramá y juntos indagan cuál es el lugar del Beit HaMikdash. La Torá dice: «subirás al lugar». En el libro de Yehoshúa observan que la frontera en la porción de Binyamín no hace más que ascender: «Este es su lugar». Aquí los mostramos en la cima que hallaron.',
      },
      blueprint_david_to_shlomo: {
        title: '«Todo por escrito, de la mano de Hashem»',
        narration:
          'El rey David entrega a su hijo Shlomó el plano escrito de la Casa: el Ulam, sus cámaras y tesorerías, los recintos interiores y el lugar de la Kapóret. El diseño incluye los Keruvim de oro, a los que el versículo llama la Merkavá. El Midrash habla de una Meguilat Beit HaMikdash transmitida de Moshé a Yehoshúa, a los ancianos y a los profetas, y de ellos a David, quien se la pasó a Shlomó.',
      },
      blueprint_golden_outline: {
        title: 'Las medidas de la Casa se alzan en oro',
        narration:
          'Líneas doradas se elevan sobre la roca desnuda para ilustrar cuanto describe el plano. La Casa mide sesenta amot de largo y veinte de ancho: cuarenta para el Heijal y veinte para el Devir. Delante se alza el Ulam y en el patio el Mizbeaj. David y Shlomó examinan cada medida. Estas líneas son una representación ilustrativa; nada se ha construido todavía.',
      },
      blueprint_chazak_vematz: {
        title: '«Sé fuerte y valiente, y ponlo por obra»',
        narration:
          'Ante los líderes de Israel, el rey David bendice a su joven hijo: «Sé fuerte y valiente, y ponlo por obra. No temas ni desmayes, pues Hashem está contigo». Hashem no lo abandonará hasta concluir toda la labor de la Casa de Hashem. El sol despunta sobre Har HaMoriah, donde Shlomó edificará.',
      },
    },
  },
  rishon_shamir_build: {
    title: 'La construcción del Primer Templo con el Shamir',
    sourceBadge: 'Melajim I 6:1–38 · Guitín 68a · Sotá 48b',
    scenes: {
      shamir_silence: {
        title: 'No se oye herramienta de hierro en la Casa',
        narration:
          'En el cuarto año de su reinado, el rey Shlomó comienza a edificar la Casa de Hashem. Llegan piedras enteras ya preparadas y los constructores las asientan con cuerdas y rodillos de madera. No se oye martillo, hacha ni herramienta alguna de hierro en la Casa mientras se construye.',
      },
      shamir_cleave: {
        title: 'El Shamir hiende las grandes piedras',
        narration:
          'Shlomó pregunta a Jazal cómo cortar la piedra sin hierro. Le hablan del Shamir, una criatura del tamaño de un grano de cebada que Moshé utilizó para las piedras del Efod. Se guarda envuelto en mechones de lana dentro de un tubo de plomo relleno de salvado de cebada. Rabí Yehudá enseña que las piedras de la Casa fueron cortadas con él; Rabí Nejemyá sostiene que se labraron afuera con sierras de hierro y luego se introdujeron.',
      },
      shamir_gold_cedar: {
        title: 'Cedro revestido de oro',
        narration:
          'En el interior del Heijal, los muros de piedra se panelan con cedro hasta que no se ve piedra alguna. Luego los artesanos cubren el cedro con láminas de oro para que no quede madera al descubierto. Aquí la sala dorada ya terminada ilustra la obra, con diez Menorot de oro y diez Shuljanot de oro junto a los que hizo Moshé.',
      },
      shamir_covenant: {
        title: '«Si sigues Mis estatutos»',
        narration:
          'Durante la edificación llega la palabra de Hashem a Shlomó: «Si sigues Mis estatutos, cumples Mis leyes y observas todos Mis mandamientos, moraré entre los hijos de Israel». Tras siete años, la Casa queda terminada: sesenta amot de largo, veinte de ancho y treinta de alto. En esta escena mostramos al rey dando gracias ante Yajín y Boaz al concluir la obra.',
      },
    },
  },
  parashas_hamelech_torah: {
    title: 'Parashat HaMelej y el Sefer Torá del rey',
    sourceBadge: 'Devarim 17:18–20 · Sanhedrín 21b–22a · Rambam, Melajim 3:1',
    scenes: {
      melech_copying_scroll: {
        title: 'El rey escribe su propia Torá',
        narration:
          '«Cuando se siente sobre el trono de su reino, escribirá para sí esta copia de la Torá». Un nuevo rey escribe un Sefer Torá propio, aunque sus antepasados le hayan legado uno. Escribas trabajan a su lado. Su rollo se corrige cotejándolo con el Sefer Torá de la Azará, bajo la autoridad del Beit Din de setenta y uno. Aquí se representa la escritura en Ezrat Yisrael.',
      },
      melech_arm_torah: {
        title: 'Un rollo pequeño en el brazo del rey',
        narration:
          'La Guemará deduce del versículo que el rey posee dos Sifrei Torá. Uno permanece en su tesorería; el otro entra y sale con él. Lo dispone como un amuleto y lo lleva sujeto al brazo, conforme al versículo: «He puesto a Hashem delante de mí siempre».',
      },
      melech_humble_reading: {
        title: '«Para que no se enaltezca su corazón»',
        narration:
          'Frente a las columnas Yajín y Boaz, el rey lee en voz baja de su rollo. Lo acompaña cuando va a la guerra, cuando se sienta a juzgar y cuando come, y lo lee todos los días de su vida. Así aprende a temer a Hashem y guardar Su Torá, «para que no se enaltezca su corazón sobre sus hermanos».',
      },
      melech_royal_pillar: {
        title: 'El rey de pie junto a la columna',
        narration:
          'En el Beit HaMikdash el rey tiene un sitio fijo para permanecer de pie, junto a la columna. Allí se alzan los reyes de Yehudá a lo largo de las generaciones: Yoash al ser coronado y Yoshiyahu al renovar el pacto. Aquí el rey se presenta con su rollo ante los ancianos y el pueblo. La Torá promete largos días al rey que la cumple, «él y sus hijos, en medio de Israel».',
      },
    },
  },
  yoshiyahu_sefer_torah: {
    title: 'Yoshiyahu halla el Sefer Torá en el Templo',
    sourceBadge: 'Melajim II 22–23 · Yomá 52b',
    scenes: {
      yoshiyahu_repairs: {
        title: 'Trabajan con plena fidelidad',
        narration:
          'En el decimoctavo año del rey Yoshiyahu se repara la Casa de Hashem. La plata que aportó el pueblo se entrega a carpinteros, constructores y albañiles para adquirir madera y piedra labrada. No se les exige rendir cuentas, pues trabajan con absoluta fidelidad.',
      },
      yoshiyahu_scroll_found: {
        title: '«He encontrado el Sefer Torá»',
        narration:
          'Mientras se saca la plata, Jilkiyá el Kóhen Gadol halla dentro de la Casa el Sefer Torá entregado por medio de Moshé y lo lleva al patio. En él resuena la advertencia: «Hashem te conducirá a ti y a tu rey al exilio». Jilkiyá dice al escriba Shafán: «He encontrado el Sefer Torá en la Casa de Hashem», y se lo entrega.',
      },
      yoshiyahu_rends_garment: {
        title: 'El rey rasga sus vestiduras',
        narration:
          'Shafán lee el rollo al rey Yoshiyahu, representado aquí en Ezrat Yisrael. Al oír las palabras de la Torá, el joven rey llora y rasga sus vestiduras. Después envía a Jilkiyá, a Shafán y a otros a consultar la palabra de Hashem ante la profetisa Juldá. Ella responde que, por ser su corazón tierno y humilde, la calamidad no sobrevendrá en sus días.',
      },
      yoshiyahu_covenant_pillar: {
        title: 'Todo el pueblo entra en el pacto',
        narration:
          'El rey sube a la Casa de Hashem acompañado de los ancianos, los Kohanim, los profetas y todo el pueblo, pequeños y grandes. De pie junto a la columna, les lee todas las palabras del Libro del Pacto. Se compromete a seguir a Hashem con todo su corazón y con toda su alma, y todo el pueblo entra en el pacto.',
      },
    },
  },
  yoshiyahu_aron: {
    title: 'El rey Yoshiyahu oculta el Arón HaBrit',
    sourceBadge: 'Divrei HaYamim II 35:3 · Yomá 52b–53b',
    scenes: {
      yoshiyahu_decree: {
        title: '«Colocad el Arón sagrado en la Casa que edificó Shlomó»',
        narration:
          'El rey Yoshiyahu lee en la Torá que Israel y su rey serán llevados al exilio. Teme que también el Arón sea deportado a Bavel. Ordena entonces a los Leviím: «Colocad el Arón sagrado en la Casa que edificó Shlomó; ya no tendréis que llevarlo sobre vuestros hombros».',
      },
      yoshiyahu_lift: {
        title: 'El Arón es alzado de debajo de los Keruvim',
        narration:
          'En el Devir, bajo las alas de los Keruvim de Shlomó, entran Kohanim puros para alzar el Arón por sus varas —que jamás se retiran— y sacarlo hasta los Leviím, conforme al orden de ingreso al Kodesh HaKodashim. La vasija del maná, el aceite de unción y la vara florecida de Aharón se ocultan junto con él.',
      },
      yoshiyahu_descent: {
        title: 'Hacia los pasadizos profundos y sinuosos',
        narration:
          'Cuando Shlomó construyó la Casa, sabía que algún día sería destruida. Profundamente bajo ella preparó un refugio secreto con pasadizos sinuosos. El Rambam escribe que Yoshiyahu ocultó allí el Arón. Otra opinión en la Guemará sostiene que fue exiliado a Bavel.',
      },
      yoshiyahu_stone: {
        title: 'La Even HaShtiyah en el Segundo Templo',
        narration:
          'En el Segundo Templo el Kodesh HaKodashim carece del Arón. Permanece allí la Even HaShtiyah desde los días de los primeros profetas, elevada tres dedos sobre el piso. En Yom Kipur, el Kóhen Gadol deposita sobre ella el incensario del Ketóret.',
      },
    },
  },
  yirmiyahu_gate_sermon: {
    title: 'El sermón de Yirmiyahu en el portón del Templo («¡Heijal Hashem!»)',
    sourceBadge: 'Yirmiyahu 7:1–15, 26:1–24',
    scenes: {
      yirmiyahu_gate_call: {
        title: '«No confiéis en palabras engañosas»',
        narration:
          'La gente cruza el portón para inclinarse ante Hashem. Yirmiyahu se planta en la entrada y exclama: «Mejorad vuestros caminos y vuestras obras. No confiéis en palabras engañosas diciendo: ¡El Heijal de Hashem, el Heijal de Hashem, el Heijal de Hashem son estos!».',
      },
      yirmiyahu_shiloh_warning: {
        title: '«Id ahora a Mi lugar que estuvo en Shiló»',
        narration:
          'Yirmiyahu clama por la justicia entre unos y otros, y por el extranjero, el huérfano y la viuda. Entonces Hashem hará morar al pueblo en este lugar. Señala hacia el norte: «Id ahora a Mi lugar que estuvo en Shiló, donde hice habitar Mi Nombre al principio, y ved lo que hice con él».',
      },
      yirmiyahu_confronted: {
        title: 'Aprehenden al profeta',
        narration:
          'Al comienzo del reinado de Yehoyakim, cuando Yirmiyahu concluye en el patio su advertencia de que esta Casa podría quedar como Shiló, los sacerdotes, los falsos profetas y la multitud lo apresan diciendo que debe morir. Él responde: «En vuestras manos estoy; mas sabed que en verdad Hashem me envió a vosotros».',
      },
      yirmiyahu_princes_shield: {
        title: 'Ajikam ben Shafán lo protege',
        narration:
          'Los príncipes de Yehudá suben a la entrada del Portón Nuevo, fuera del patio interior, y se sientan a juzgar el caso. Declaran: «Este hombre no merece sentencia de muerte, pues nos habló en nombre de Hashem». Los ancianos recuerdan que Mijá pronunció una advertencia semejante y el rey Jizkiyahu no le hizo daño, sino que oró a Hashem. Ajikam ben Shafán protege a Yirmiyahu.',
      },
    },
  },
  yechezkel_shechinah_ten_stages: {
    title: 'La visión de Yejezkel: la Shejiná se retira en diez etapas',
    sourceBadge: 'Rosh Hashaná 31a · Yejezkel 9–11 · Ejá Rabá',
    scenes: {
      shechinah_keruv_threshold: {
        title: 'De la Kapóret al umbral',
        narration:
          'En Bavel se le muestra a Yejezkel la Casa en visión profética, representada aquí con sus Keruvim. Jazal enseñan que la Shejiná se retiró de ella en diez etapas. La gloria de Hashem se eleva de sobre la Kapóret al Keruv, de un Keruv al segundo Keruv, y del Keruv al umbral de la Casa. Aquí se representa únicamente como luz dorada.',
      },
      shechinah_altar_court: {
        title: 'Del umbral al patio y al altar',
        narration:
          'Desde el umbral la luz sale al patio, «y el patio se llenó del resplandor de la gloria de Hashem». Del patio pasa al altar de piedra (llamado «el altar de bronce» en Yejezkel 9:2, heredando el nombre del altar de Moshé). En cada etapa se detiene, como aguardando el retorno de Israel.',
      },
      shechinah_east_gate_wall: {
        title: 'El tejado, la muralla y el portón oriental',
        narration:
          'La Guemará prosigue: del altar al tejado, del tejado a la muralla, y de la muralla a la ciudad. Yejezkel contempla asimismo la gloria detenida a la entrada del portón oriental de la Casa. Etapa tras etapa se marcha despacio, como quien no desea partir.',
      },
      shechinah_har_hazeisim: {
        title: '«¡Volved, hijos descarriados!»',
        narration:
          'La gloria de Hashem se detiene sobre la montaña al oriente de la ciudad, Har HaZeitim. Rabí Yonatán enseña que la Shejiná aguardó allí tres años y medio esperando el retorno de Israel, mientras una voz celestial clamaba: «¡Volved, hijos descarriados!». La décima partida continúa desde el monte hacia el desierto y asciende a su lugar. Más adelante Yejezkel ve la gloria regresar desde el oriente al Tercer Templo. ¡Que sea pronto y en nuestros días!',
      },
    },
  },
  tzidkiyahu_escape: {
    title: 'La huida nocturna del rey Tzidkiyahu y la Cueva de Tzidkiyahu',
    sourceBadge: 'Melajim II 25:3–5 · Yirmiyahu 39:2–5, 52:6–8 · Nejemyá 3:15 · Rashi 25:4',
    scenes: {
      tzidkiyahu_breach_night: {
        title: 'Noche del nueve de Tamuz — Se abre brecha en la muralla',
        narration:
          'El nueve de Tamuz, en el undécimo año del rey Tzidkiyahu, el hambre asola Jerusalén y se abre una brecha en la muralla exterior. Más allá de los muros orientales arden las hogueras babilonias sobre la cresta. En el patio del barrio real del Ofel, fuera de Har HaBayit, el rey Tzidkiyahu reúne a sus guardias al caer la noche para escapar hacia la Aravá.',
      },
      tzidkiyahu_two_walls_gate: {
        title: 'La Puerta entre las Dos Murallas junto al Jardín del Rey',
        narration:
          'Al amparo de la oscuridad, el rey Tzidkiyahu y su séquito se deslizan por Sháar Bein HaJomotayim — la Puerta entre las Dos Murallas junto a Gan HaMélej, el jardín real en terrazas junto al extremo sur de la Ciudad de David y la Piscina de Siloé. Cubriendo en silencio sus lámparas de aceite, dejan atrás la ciudad sitiada.',
      },
      tzidkiyahu_cave_passage: {
        title: 'Me’arat Tzidkiyahu — La cueva subterránea hacia Jericó',
        narration:
          'Rashi sobre Melajim II 25:4 enseña que una cueva subterránea se extendía desde la casa de Tzidkiyahu hasta las llanuras de Jericó. Como los versículos no describen su interior, este pasaje calizo seco iluminado con antorchas es una reconstrucción 3D ilustrativa — distinta del túnel de agua de Jizkiyahu (hacia 701 a. e. c.) y, en contexto arqueológico, de la cantera de múltiples épocas situada bajo el norte de la Ciudad Vieja.',
      },
      tzidkiyahu_arvos_yericho: {
        title: 'El ciervo sobre la boca de la cueva en las llanuras de Jericó',
        narration:
          'En el escarpado desierto de las llanuras de Jericó, Rashi explica que Hashem envió un ciervo que corrió sobre la colina justo encima de la cueva. Los soldados babilonios persiguieron al ciervo hasta la boca de la cueva justo cuando el rey Tzidkiyahu salía a la luz de la luna, cumpliéndose la profecía de Yejezkel — y recordando el lamento de Ejá aplicado a Tzidkiyahu en el segundo comentario de R. Yosef Kara: «El aliento de nuestras narices, el ungido de Hashem, fue apresado en sus fosas».',
      },
    },
  },
  zechariah_azarah: {
    title: 'Zejariá ben Yehoyadá en la Azará',
    sourceBadge: 'Divrei HaYamim II 24:17–22 · Guitín 57b · Yerushalmi Taanit 4:5',
    scenes: {
      zechariah_stands_high: {
        title: 'Un profeta se alza sobre el pueblo',
        narration:
          'Tras el fallecimiento de Yehoyadá HaKóhen, los oficiales de Yehudá convencen al rey Yoash y abandonan la Casa de Hashem por los ídolos. Un espíritu de profecía desciende sobre Zejariá, hijo de Yehoyadá —Kóhen, profeta y juez—. Se alza sobre el pueblo y clama: «¿Por qué transgredís los mandamientos de Hashem y no prosperáis?».',
      },
      zechariah_tense_court: {
        title: 'Se olvida la bondad de Yehoyadá',
        narration:
          'El patio guarda silencio. Los oficiales conspiran contra Zejariá y el rey cede a su palabra. Siendo niño, Yoash había sido ocultado en esta misma Casa y coronado en este patio por Yehoyadá, padre de Zejariá. Ahora el rey no recuerda aquella bondad.',
      },
      zechariah_solemn_dusk: {
        title: '«Que Hashem lo vea y lo reclame»',
        narration:
          'Por orden del rey, en un día que coincidió en Shabat y Yom Kipur, Zejariá es asesinado en el patio de la Casa de Hashem. Sus últimas palabras son: «Que Hashem lo vea y lo reclame». Cae el atardecer sobre las piedras silenciosas. Solo mostramos una túnica sacerdotal blanca doblada y un avnet.',
      },
      zechariah_teshuvah_lesson: {
        title: 'El patio no olvida',
        narration:
          'La Guemará enseña que la sangre de Zejariá no reposó en la Azará hasta la destrucción del Primer Templo. Incluso Nevuzaradán, su destructor, se estremeció ante el peso de la sangre inocente y fue movido a Teshuvá, huyendo y convirtiéndose. Esta historia llama al ser humano a escuchar la reprimenda, recordar el bien recibido y volver a Hashem.',
      },
    },
  },
  uziyahu_ketores: {
    title: 'El Ketóret de Uziyahu y la tzaráat en el Heijal',
    sourceBadge: 'Divrei HaYamim II 26:16–21 · Rashi Melajim II 15:5',
    scenes: {
      uziyahu_proud_approach: {
        title: 'Su corazón se enalteció con soberbia',
        narration:
          'El rey Uziyahu de Yehudá ha ganado guerras, erigido torres y alcanzado gran renombre. Al hacerse fuerte, su corazón se llena de orgullo para su ruina. Con un incensario en mano pasa junto a Yajín y Boaz para entrar al Heijal y quemar él mismo el Ketóret, servicio reservado exclusivamente a los Kohanim.',
      },
      uziyahu_eighty_kohanim: {
        title: 'Ochenta Kohanim se enfrentan al rey',
        narration:
          'Azaryahu, el Kóhen Gadol, entra detrás del rey acompañado por ochenta valientes Kohanim de Hashem. Se plantan frente a Uziyahu y declaran: «No te corresponde a ti, Uziyahu, quemar incienso a Hashem, sino a los Kohanim, hijos de Aharón, santificados para ello. ¡Sal del Mikdash, pues has transgredido!».',
      },
      uziyahu_forehead_sign: {
        title: 'Tzaráat en la frente del rey',
        narration:
          'Uziyahu se enfurece con los Kohanim, aún con el incensario en la mano. En ese instante, en la Casa de Hashem, junto al altar de oro del Ketóret, brota tzaráat en su frente. Azaryahu y todos los Kohanim se vuelven hacia él y ven la tzaráat en su frente.',
      },
      uziyahu_hasty_exit: {
        title: 'El rey se apresura a salir',
        narration:
          'Los Kohanim sacan de prisa al rey del Mikdash, y él mismo se apresura a salir porque Hashem lo ha herido. Permanece como metzorá hasta el día de su muerte y vive apartado en una casa separada (Beit HaJofshit), mientras su hijo Yotam dirige al pueblo. Incluso un rey debe respetar el límite de la Kehuná.',
      },
    },
  },
  yeshayahu_heichal_vision: {
    title: 'La visión de Yeshayahu en el Heijal',
    sourceBadge: 'Yeshayahu 6:1–8 · Yevamot 49b',
    scenes: {
      yeshayahu_year_uziyahu: {
        title: 'En el año de la muerte del rey Uziyahu',
        narration:
          'En el año de la muerte del rey Uziyahu se le muestra a Yeshayahu el Heijal en visión profética. Rashi explica que fue el año en que el rey quedó herido de tzaráat. La luz colma la sala dorada y Su resplandor llena el Santuario. Yeshayahu permanece sobrecogido frente al altar de oro y la Parojet.',
      },
      yeshayahu_kadosh_smoke: {
        title: '«Kadosh, Kadosh, Kadosh»',
        narration:
          'Yeshayahu escucha a los Serafim proclamarse unos a otros: «Kadosh, Kadosh, Kadosh es Hashem Tzevaot; toda la tierra está llena de Su gloria». «Los quicios del umbral se estremecieron a la voz del clamor, y la Casa se llenó de humo». Aquí lo mostramos únicamente mediante luz y humo.',
      },
      yeshayahu_glowing_coal: {
        title: 'La brasa ardiente del altar',
        narration:
          'Yeshayahu dice: «Soy un hombre de labios impuros y habito en medio de un pueblo de labios impuros». En la visión, una brasa encendida tomada con tenazas del altar exterior de la Azará (según Rashi) entra y toca su boca, y oye: «Tu iniquidad ha sido quitada y tu pecado expiado». Ahora está preparado para su misión.',
      },
      yeshayahu_hineni: {
        title: '«¡Heme aquí; envíame!»',
        narration:
          'Yeshayahu oye el llamado: «¿A quién enviaré y quién irá por nosotros?». Responde al instante: «¡Hineni, shlajeni!» — «¡Heme aquí; envíame!». A su alrededor se alzan las diez Menorot de oro y los diez Shuljanot de oro que hizo Shlomó, con los de Moshé entre ellos.',
      },
    },
  },
  chizkiyahu_sancheriv: {
    title: 'Jizkiyahu despliega la carta de Sanjeriv ante Hashem',
    sourceBadge: 'Melajim II 19 · Yeshayahu 37 · Sanhedrín 94a–95b · Pesajim 117a',
    scenes: {
      chizkiyahu_scroll: {
        title: 'El rey Jizkiyahu sube a la Casa de Hashem',
        narration:
          'Sanjeriv, rey de Ashur, ha conquistado las ciudades fortificadas de Yehudá y amenaza ahora Jerusalén. Sus mensajeros entregan al rey Jizkiyahu una carta burlona: «No te engañe tu Di-s, en quien confías». Jizkiyahu la lee, rasga sus vestiduras, se ciñe de cilicio y sube a la Casa de Hashem con la carta en las manos.',
      },
      chizkiyahu_spread_letter: {
        title: 'Despliega la carta ante Hashem',
        narration:
          'Jizkiyahu extiende la carta delante de Hashem y ora: «Inclina Tu oído, Hashem, y escucha. Abre Tus ojos, Hashem, y mira. Y ahora, Hashem nuestro Di-s, sálvanos de su mano, para que todos los reinos de la tierra conozcan que solo Tú eres Hashem».',
      },
      chizkiyahu_yeshayahu: {
        title: 'La respuesta por medio de Yeshayahu',
        narration:
          'La respuesta de Hashem llega a Jizkiyahu por boca del profeta Yeshayahu ben Amotz: el rey de Ashur «no entrará en esta ciudad ni disparará allí saeta. Protegeré esta ciudad para salvarla, por Mí mismo y por amor a David Mi siervo».',
      },
      chizkiyahu_deliverance: {
        title: 'Jerusalén es salvada en una sola noche',
        narration:
          'En la noche de Pesaj, «salió un ángel de Hashem e hirió al campamento de Ashur», y por la mañana el asedio ha terminado. Sanjeriv regresa a Nínive. La Guemará cuenta a Jizkiyahu y sus compañeros entre quienes recitaron el Halel cuando Sanjeriv se alzó contra ellos. El pueblo se reúne en Ezrat Yisrael y da gracias.',
      },
    },
  },
  chizkiyahu_great_pesach: {
    title: 'El gran Pesaj de Jizkiyahu y la purificación del Templo',
    sourceBadge: 'Divrei HaYamim II 29–30 · Sanhedrín 12a–b',
    scenes: {
      chizkiyahu_open_doors: {
        title: 'Las puertas vuelven a abrirse',
        narration:
          'El rey Ajaz había cerrado las puertas de la Casa de Hashem. En el primer mes del primer año de su reinado, su hijo Jizkiyahu las abre y las repara. Reúne a los Kohanim y Leviím y les dice: «Santificaos ahora y santificad la Casa de Hashem».',
      },
      chizkiyahu_cleanse_house: {
        title: 'Dieciséis días de purificación',
        narration:
          'La labor dura dieciséis días. Los Kohanim entran a la Casa para purificarla y sacan todo lo impuro al patio, y los Leviím lo llevan hasta Nájal Kidrón. Limpian el altar, el Shulján y todos sus utensilios, y restituyen los enseres que Ajaz había desechado. La escena se sitúa junto a Yam Shel Shlomó.',
      },
      chizkiyahu_runners_iyar: {
        title: 'Cartas enviadas a todo Israel',
        narration:
          'No suficientes Kohanim se han santificado y el pueblo aún no se ha reunido. Por ello, el rey y la asamblea resuelven celebrar Pesaj en el segundo mes. La Guemará analiza cómo ajustó Jizkiyahu el calendario ese año. Correos llevan sus cartas desde Beer Sheva hasta Dan: «¡Volved a Hashem!». Algunos se burlan, pero otros se humillan y acuden a Jerusalén.',
      },
      chizkiyahu_fourteen_days: {
        title: 'Siete días se convierten en catorce',
        narration:
          'Durante siete días el pueblo celebra la festividad con inmensa alegría. Los Leviím tocan arpas, liras y címbalos en el Duján, y los Kohanim hacen sonar las trompetas. Luego toda la asamblea decide festejar siete días más. «Hubo gran regocijo en Jerusalén, pues desde los días de Shlomó no había ocurrido algo semejante en Jerusalén».',
      },
    },
  },
  ezra_foundation: {
    title: 'Llanto y júbilo en los cimientos del Segundo Templo',
    sourceBadge: 'Ezra 3:1–13 · Jagai 2:1–9',
    scenes: {
      ezra_altar: {
        title: 'El altar se reconstruye sobre su sitio',
        narration:
          'En Tishrei, quienes regresaron de Bavel se congregan en Jerusalén como un solo hombre. Yehoshúa ben Yehotzadak el Kóhen Gadol —llamado Yeshúa en Ezra— y Zerubavel reedifican el altar sobre su emplazamiento exacto y reanudan los sacrificios diarios. El Heijal aún no tiene cimientos; la Casa detrás del altar muestra lo que pronto se alzará.',
      },
      ezra_trumpets: {
        title: 'Trompetas y címbalos en la colocación de los cimientos',
        narration:
          'En el segundo mes del segundo año, los constructores colocan los cimientos del Heijal. Los Kohanim se presentan revestidos con sus vestiduras y con trompetas, y los Leviím, hijos de Asaf, con címbalos. Cantan: «Porque Él es bueno, porque para siempre es Su bondad con Israel».',
      },
      ezra_tears_joy: {
        title: 'Llanto y alegría se funden en un solo clamor',
        narration:
          'Muchos ancianos que conocieron la Primera Casa lloran en voz alta al ponerse los cimientos de esta Casa. Muchos otros elevan la voz con gritos de júbilo. La gente no logra distinguir el sonido del clamor alegre del sonido del llanto, y el estruendo se escucha desde muy lejos.',
      },
      ezra_chaggai: {
        title: '«Mayor será la gloria de esta última Casa»',
        narration:
          'Años después, cuando la obra se ha reanudado, Jagai HaNaví pregunta: «¿Quién de vosotros vio esta Casa en su gloria primera?». Fortalece al pueblo y promete en nombre de Hashem: «Mayor será la gloria de esta última Casa que la de la primera, y en este lugar daré paz».',
      },
    },
  },
  shimon_alexander: {
    title: 'Shimón HaTzaddik y Alejandro Magno',
    sourceBadge: 'Yomá 69a (25 de Tevet) · Meguilat Taanit (21 de Kislev)',
    scenes: {
      shimon_alex_march: {
        title: 'Antorchas en la noche',
        narration:
          'Los kutim han pedido permiso a Alejandro de Macedonia para destruir la Casa de Hashem. Shimón HaTzaddik se reviste con las Bigdei Kehuná y sale a su encuentro junto a los dirigentes de Israel, «con antorchas encendidas en sus manos», marchando toda la noche hasta el alba. La Guemará sitúa este recorrido camino de Antípatris; aquí se muestra en el acceso oriental a Har HaBayit.',
      },
      shimon_alex_bows: {
        title: 'Alejandro desciende de su carro',
        narration:
          'Despunta el sol cuando ambas comitivas se encuentran. Al ver a Shimón HaTzaddik, Alejandro desciende de su carro y se inclina ante él. La Guemará ubica este encuentro en Antípatris; aquí se representa en el acceso oriental a Har HaBayit.',
      },
      shimon_alex_vision: {
        title: '«Su imagen vence en mis batallas delante de mí»',
        narration:
          'Sus oficiales le preguntan: «¿Acaso un gran rey como usted debe inclinarse ante este judío?». Alejandro responde que la imagen de este hombre marcha delante de él y le concede la victoria en sus batallas. Pregunta entonces a Shimón HaTzaddik por qué ha venido, y oye: «En la Casa que quieren destruir ora Israel por usted y por su reino para que no sean destruidos; ¿acaso lo engañarán para arrasarla?».',
      },
      shimon_alex_peace: {
        title: 'La Casa permanece en paz',
        narration:
          'El plan para destruir la Casa queda cancelado y el día se inscribe en Meguilat Taanit como jornada de regocijo. Séfer Yosipón refiere que Alejandro acudió a contemplar la Casa y pidió colocar allí una estatua suya. El Kóhen Gadol rehusó, pero prometió que todos los varones nacidos a los Kohanim aquel año llevarían el nombre de Alejandro.',
      },
    },
  },
  ezra_water_gate_torah: {
    title: 'La lectura pública de la Torá por Ezra HaSofer en el Portón del Agua',
    sourceBadge: 'Nejemyá 8:1–18 · Meguilá 3a, 31b · Bava Kamá 82a',
    scenes: {
      ezra_wooden_tower: {
        title: 'Ezra sobre la torre de madera',
        narration:
          'Es primero de Tishrei, Rosh Hashaná. Todo el pueblo se reúne como un solo hombre en la plaza frente al Portón del Agua y pide a Ezra que traiga la Torá de Moshé. Él se alza sobre una torre de madera construida para ese día. Hombres, mujeres y cuantos pueden entender lo escuchan desde la primera luz hasta el mediodía.',
      },
      ezra_amen_translation: {
        title: '«¡Amén, amén!»',
        narration:
          'Ezra abre el Sefer Torá ante la vista de todos y el pueblo entero se pone de pie. Bendice a Hashem y todos responden «¡Amén, amén!» alzando las manos e inclinándose hasta el suelo. Los Leviím ayudan al pueblo a comprender. La Guemará explica que la palabra «claramente» en este versículo alude al Targum, la traducción al arameo.',
      },
      ezra_chedvas_hashem: {
        title: '«El gozo de Hashem es vuestra fortaleza»',
        narration:
          'La gente llora al escuchar las palabras de la Torá. Nejemyá, Ezra y los Leviím la consuelan: «Este día es santo para Hashem; no os entristezcáis ni lloréis». Han de comer y beber bien, y enviar porciones a quienes nada tengan preparado, «porque el gozo de Hashem es vuestra fortaleza».',
      },
      ezra_sukkos_booths: {
        title: 'Sukot en cada patio',
        narration:
          'Al segundo día descubren en la Torá el precepto de Sukot. El pueblo sale a las colinas y recoge ramas de olivo, acebuche, mirto, palma y árboles frondosos. Al llegar Sukot levantan cabañas sobre sus azoteas, en sus patios, en los atrios de la Casa de Hashem y en la plaza del Portón del Agua. No se había visto algo así desde Yehoshúa bin Nun.',
      },
    },
  },
  chashmonaim_altar_stones: {
    title: 'Los Jashmonaím y las piedras guardadas del altar',
    sourceBadge: 'Mishná Midot 1:6 · Avodá Zará 52b · Rambam, Beit HaBejirá 1:14–16',
    scenes: {
      chashmonaim_stone_council: {
        title: '¿Qué hacer con las piedras?',
        narration:
          'Los reyes griegos han profanado las piedras del Mizbeaj. Los Jashmonaím se preguntan cómo proceder. Si las rompen, ya no serán piedras íntegras como exige la Torá para el Mizbeaj. Si las tallan, se alzará hierro sobre ellas, cosa que la Torá prohíbe. Y las piedras que sirvieron a Hashem tampoco deben destinarse a un uso profano.',
      },
      chashmonaim_moked_storage: {
        title: 'Guardadas en la cámara nororiental',
        narration:
          'Beit HaMoked cuenta con cuatro pequeñas cámaras. En la cámara nororiental depositan los Jashmonaím las piedras del Mizbeaj con honor y cuidado. Meguilat Taanit menciona asimismo piedras guardadas hasta que venga Eliyahu y testifique si son tamé o tahor. (El modelo de Ezra no construye Beit HaMoked, pues su lugar en aquella época no está registrado. La cámara que se ve aquí es un decorado.)',
      },
      chashmonaim_new_whole_stones: {
        title: 'Piedras íntegras, sin contacto con hierro',
        narration:
          'Se extraen nuevas piedras de tierra profunda e intacta. Los Kohanim revisan cada una, pues una mella o el roce del hierro la invalida. La Mishná explica: el hierro fue creado para acortar la vida humana y el Mizbeaj para alargarla; no debe alzarse lo que acorta sobre lo que alarga.',
      },
      chashmonaim_whitewash_tamid: {
        title: 'Blanqueado con cal y listo para el Tamid',
        narration:
          'Los Jashmonaím entran al patio del Santuario, edifican el Mizbeaj y lo blanquean con cal. La Mishná enseña que no se puede emplear llana de hierro para ello, a fin de que el hierro no toque ninguna piedra ni la invalide; se usa un paño en su lugar. Ahora el Mizbeaj está puro y el Tamid matutino vuelve a ofrecerse sobre él.',
      },
    },
  },
  nikanor_doors: {
    title: 'El milagro de las puertas de bronce de Nikanor',
    sourceBadge: 'Yomá 38a · Midot 2:3 · Beit HaBejirá 5:5',
    scenes: {
      nikanor_harbor: {
        title: 'De la tormenta de Alejandría al puerto de Ako',
        narration:
          'Nikanor trae de Alejandría dos puertas de bronce para el Beit HaMikdash. Se levanta una tormenta, y los marineros arrojan una puerta al mar. Cuando van por la segunda, él se aferra a ella: «¡Arrójenme con ella!». Al instante el mar se calma. En el puerto de Aco, la puerta perdida emerge de debajo del barco.',
      },
      nikanor_hoist: {
        title: 'Izando las puertas gemelas sobre los quince peldaños',
        narration:
          'Las dos puertas son subidas a Jerusalén, llevadas a través de Ezrat Nashim y erigidas en lo alto de los quince escalones redondeados. Allí cierran la puerta superior, de diez amot de ancho y veinte de alto, entre Ezrat Nashim y Ezrat Israel.',
      },
      nikanor_sages: {
        title: 'Por qué Jazal las dejaron en bronce sin revestir',
        narration:
          'Más tarde todas las puertas de la Azará se cambian por oro, excepto Sháar Nikanor. Sus puertas quedan como están, porque se hizo un milagro por ellas. Otros dicen que es porque su bronce brilla como el oro.',
      },
      nikanor_gleam: {
        title: '«Recordado con alabanza» — Un fulgor de bronce cual oro sobre los patios',
        narration:
          'El sol de la tarde cae sobre las puertas de bronce. A los lados del portal hay dos puertas pequeñas, y a través de él se ven la Azará, el Mizbéaj y el Heijal. La Mishná dice: «Se hicieron milagros por las puertas de Nikanor, y se lo recordaba con alabanza».',
      },
    },
  },
  yochanan_bas_kol: {
    title: 'Yojanán Kóhen Gadol y la Bat Kol del Kodesh HaKodashim',
    sourceBadge: 'Sotá 33a · Tosefta Sotá 13:5',
    scenes: {
      yochanan_enters_kodesh: {
        title: 'En lino blanco a través del Heijal',
        narration:
          'Yojanán Kóhen Gadol avanza hacia el oeste por el dorado Heijal vestido con sencillas ropas de lino blanco. Lleva el incensario con brasas ardientes en la mano derecha y la cuchara del Ketóret en la izquierda. Los jóvenes de Israel han salido a combatir en Antioquía y no ha llegado noticia alguna de ellos.',
      },
      yochanan_traksin_hush: {
        title: 'Ketóret en el silencio del Devir',
        narration:
          'Ha pasado entre las dos cortinas. El Arón fue ocultado hace mucho tiempo, y allí solo reposa la Even HaShtiyah, tres dedos sobre el piso. Yojanán vierte el Ketóret sobre las brasas y el humo fragante llena toda la cámara. No hay ninguna otra persona en la Casa.',
      },
      yochanan_bas_kol_voice: {
        title: '«¡Los jóvenes han vencido!»',
        narration:
          'En medio del silencio del Kodesh HaKodashim, Yojanán oye una Bat Kol. Habla en arameo, la lengua del pueblo: «Nitzjú talyaya d’azlú l’agajá kravá l’Antiojía» — ¡los jóvenes que fueron a entablar batalla en Antioquía han vencido! La luz dorada aquí representada es solo un signo de la voz que escuchó.',
      },
      yochanan_records_hour: {
        title: 'En esa misma hora',
        narration:
          'De vuelta en la Azará, Yojanán refiere a los Kohanim lo que oyó; marcan la posición del sol y memorizan el día y la hora sin escribir durante el santo ayuno. Concluido Yom Kipur, ponen el registro por escrito. Cuando llega la noticia desde la lejana Antioquía, cotejan ambos datos: la victoria aconteció en aquella misma hora.',
      },
    },
  },
  terumas_hadeshen_payis: {
    title: 'La carrera de Terumat HaDeshen y el origen del sorteo Payis',
    sourceBadge: 'Mishná Yomá 2:1–2 · Yomá 23a',
    scenes: {
      payis_predawn_race: {
        title: 'La carrera por el Kévesh',
        narration:
          'Aún no ha amanecido. Al principio, cualquier Kóhen que deseaba retirar las cenizas del Mizbeaj podía hacerlo. Cuando muchos acudían, corrían por el Kévesh, la rampa de treinta y dos amot de largo. El primero en llegar a cuatro amot de la cima ganaba el precepto.',
      },
      payis_ramp_slip: {
        title: 'Una caída en la rampa',
        narration:
          'Una mañana, dos Kohanim corren juntos por el Kévesh. Uno empuja al otro, que cae y se fractura la pierna. Los demás se detienen y acuden a socorrerlo. El Beit Din comprende que esa carrera pone en peligro a las personas y decide que el celo por la mitzvá requiere un orden establecido.',
      },
      payis_gazis_circle: {
        title: 'Un dedo cada uno, en círculo',
        narration:
          'Desde entonces solo el Payis decide quién retira las cenizas. Los Kohanim se forman en círculo en Lishkat HaGazit (representado justo fuera de su entrada en Ezrat Yisrael para mayor visibilidad) y cada uno extiende un dedo. El Memuné levanta el turbante de un Kóhen para marcar el inicio. Cuenta los dedos —pues no se cuenta directamente a los judíos— y el Kóhen en quien termina el número acordado resulta elegido.',
      },
      payis_peaceful_service: {
        title: 'Un solo Kóhen sube en paz',
        narration:
          'Ahora un solo Kóhen asciende por el Kévesh sin apresurarse. Con la Majtá de plata recoge de las brasas interiores ya consumidas del Mizbeaj. Desciende, camina hacia el oriente de la rampa y deposita las brasas en el suelo, a tres tefajim del Kévesh.',
      },
    },
  },
  helene_golden_nivreshes: {
    title: 'La Nivreshet de oro de Helene HaMalká y la tablilla de Sotá',
    sourceBadge: 'Mishná Yomá 3:10 · Yomá 37a–b · Tosefta Sotá 2:1',
    scenes: {
      helene_hoist_disc: {
        title: 'Un obsequio de oro de la reina Helena',
        narration:
          'La reina Helena de Adiabena y su hijo el rey Monbaz hacen generosas donaciones al Beit HaMikdash. Hoy los artesanos izan su presente con cuerdas y cadenas de oro: una Nivreshet dorada para suspender sobre la entrada del Heijal. Aquí se muestra en lo alto de la fachada oriental, orientada hacia el sol naciente.',
      },
      helene_sunrise_flash: {
        title: 'Los destellos que anuncian la hora del Shemá',
        narration:
          'Despunta el sol por el oriente y su luz hiere la Nivreshet de oro. Saltan destellos luminosos y todos saben que ha llegado el momento de Kriat Shemá. Abayé explica que esta señal servía para el resto de los habitantes de Jerusalén.',
      },
      helene_sotah_tablet: {
        title: 'La tablilla de oro de Parashat Sotá',
        narration:
          'El segundo obsequio de Helena es una tablilla de oro con Parashat Sotá inscrita en ella. Reish Lakish afirma que estaba escrita en álef-bet, lo cual Rashi explica como las letras iniciales de cada palabra. Así el Kóhen puede consultarla y escribir el rollo sin necesidad de traer un Sefer Torá cada vez.',
      },
      helene_remembered_good: {
        title: 'Recordados con alabanza',
        narration:
          'Aquí se muestra a la reina Helena en Ezrat Nashim. Contempla hacia el oeste, más allá de Sháar Nikanor, la Azará y la Nivreshet dorada en la fachada de la Casa. La Mishná menciona a Helena y Monbaz junto a Ben Katín y Nikanor: todos hicieron ofrendas al Beit HaMikdash y son recordados con alabanza.',
      },
    },
  },
  ben_katin_kiyor_wheel: {
    title: 'El Kiyor de doce grifos y la rueda de inmersión de Ben Katín',
    sourceBadge: 'Mishná Yomá 3:10 · Yomá 37a · Zevajim 20a',
    scenes: {
      katin_twelve_spigots: {
        title: 'Doce grifos en lugar de dos',
        narration:
          'El Kiyor de bronce tenía antes solo dos grifos; Ben Katín hizo doce. Ahora los doce Kohanim ocupados en el Tamid matutino pueden santificar simultáneamente sus manos y pies, mano derecha sobre pie derecho y mano izquierda sobre pie izquierdo.',
      },
      katin_linah_problem: {
        title: 'Agua que no puede permanecer toda la noche',
        narration:
          'El Kiyor es un utensilio sagrado y su agua queda santificada en él. Si permanece dentro del recipiente durante la noche, se vuelve inválida por liná. Los Kohanim lo analizan junto al Kiyor y Ben Katín les muestra su proyecto de una rueda de madera, la Mujní.',
      },
      katin_muchni_dusk: {
        title: 'La rueda hace descender el Kiyor',
        narration:
          'Al atardecer, los Kohanim giran la rueda y el Kiyor desciende despacio dentro de su cisterna. Esto sigue a Abayé, quien explica la Mujní como una rueda que sumergía el Kiyor. Así su agua se une con el agua inferior y no queda invalidada durante la noche.',
      },
      katin_dawn_raise: {
        title: 'Un sonido que se oía hasta Jericó',
        narration:
          'Antes de la Avodá matutina la rueda gira de nuevo y eleva el Kiyor hasta su lugar. Al oír el crujido de la madera, los Kohanim saben que ha llegado la hora. La Mishná relata que este sonido se escuchaba hasta Jericó.',
      },
    },
  },
  yehoshua_ben_gamla_kalpi: {
    title: 'Las suertes de oro de la Kalpi de Yehoshúa ben Gamla',
    sourceBadge: 'Mishná Yomá 3:9 · Yomá 37a · Bava Batra 21a',
    scenes: {
      gamla_boxwood_lots: {
        title: 'Dos suertes de madera de boj',
        narration:
          'En el oriente de la Azará, al norte del Mizbeaj, se halla una urna de madera llamada Kalpi. Dentro reposan las dos suertes de Yom Kipur. En tiempos de Shimón HaTzaddik, e incluso tras la reconstrucción del Templo en época de Herodes, eran de simple madera de boj, llamada eshkeroa.',
      },
      gamla_golden_lots: {
        title: 'Ben Gamla las hace de oro',
        narration:
          'Cuando Yehoshúa ben Gamla asume el cargo de Kóhen Gadol, manda fabricar dos nuevas suertes de oro para honrar la Avodá de Yom Kipur. Una dice «LaHashem» y la otra «LaAzazel». La Mishná enseña que fue recordado con alabanza.',
      },
      gamla_yom_kippur_draw: {
        title: 'Ambas manos dentro de la Kalpi',
        narration:
          'En Yom Kipur, el Kóhen Gadol, vestido en Bigdei Lavan, comparece ante los dos machos cabríos. El Segán se sitúa a su derecha y el Rosh Beit Av a su izquierda. Revuelve la Kalpi para no poder escoger y extrae rápidamente ambas suertes a la vez, una en cada mano.',
      },
      gamla_torah_schools: {
        title: 'Un maestro para cada niño',
        narration:
          'La Guemará alaba aún más a Yehoshúa ben Gamla por su obra a favor de los niños: dispuso maestros en cada provincia y cada ciudad para que comenzaran a estudiar a los seis o siete años. Sin él, la Torá se habría olvidado en Israel. Aquí se muestra a maestros y niños en Ezrat Nashim.',
      },
    },
  },
  beis_garmu_avtinas: {
    title: 'Beit Garmú y Beit Avtinás: el arte sagrado',
    sourceBadge: 'Mishná Yomá 3:11 · Yomá 38a',
    scenes: {
      garmu_lechem_bakery: {
        title: 'El pan de Beit Garmú',
        narration:
          'Beit Garmú hornean el Lejem HaPanim, representado aquí en el lado sur de la Azará. Cada hogaza posee una forma abierta con bordes elevados. Otros pueden hornearla, pero solo Beit Garmú saben retirarla del horno sin quebrarla, y su pan nunca se enmohece.',
      },
      avtinas_ketores_chamber: {
        title: 'Humo que asciende recto como una vara',
        narration:
          'En su cámara superior sobre el Portón del Agua, Beit Avtinás muelen y mezclan las once especias del Ketóret. Conocen además la hierba llamada maalé ashán, que hace subir el humo. Gracias a ella, la columna de humo asciende recta como una vara y no se dispersa hacia los lados.',
      },
      artisans_return_humility: {
        title: 'Por qué no quisieron enseñar el oficio',
        narration:
          'Jazal traen artesanos de Alejandría, pero no logran igualar su labor. Duplican entonces el salario y ambas familias retornan. Cuando les preguntan por qué rehúsan transmitir su secreto, un anciano de Beit Avtinás responde: «Nuestros padres sabían que esta Casa será destruida. Una persona indigna podría aprender el arte y emplearlo para avodá zará».',
      },
      artisans_pure_children: {
        title: 'Limpios ante Hashem e Israel',
        narration:
          'Por ello ambas familias son alabadas. Jamás se halló pan fino en manos de los hijos de Beit Garmú, para que nadie murmurara que comían del Lejem HaPanim. Ninguna novia de Beit Avtinás usaba perfume, para que nadie sospechara que se valía del Ketóret.',
      },
    },
  },
};

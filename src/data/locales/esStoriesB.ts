/**
 * Paquete de idioma español (`es`) para el lote B de relatos (38 relatos).
 * Traducido directamente de las fuentes canónicas en inglés (`src/data/stories*.ts`).
 * Tratamiento formal («usted»), terminología halájica consistente y convención
 * reverente: siempre «Hashem», «Di-s» o «el Eterno».
 */

import type { LocaleStoryOverlay } from './types';

export const ES_STORIES_B: Readonly<Record<string, LocaleStoryOverlay>> = {
  ben_kamtzar_yishmael_pabi: {
    title: 'Ben Kamtzar e Ishmael ben Pabi',
    sourceBadge: 'Mishná Yomá 3:11 · Yomá 35b, 38a–b · Pesajim 57a',
    scenes: {
      kamtzar_four_quills: {
        title: 'Cuatro plumas, una palabra',
        narration: 'Ben Kamtzar sostiene cuatro plumas de cálamo entre sus dedos y escribe una palabra de cuatro letras de un solo trazo. El Bartenura explica que de ese modo escribía el Nombre de cuatro letras. Sin embargo, se negaba a enseñar su destreza a otros. Cuando los Sabios le preguntaron por qué, no tuvo respuesta.',
      },
      pabi_avodah_integrity: {
        title: 'Una túnica entregada al público',
        narration: 'La madre de Ishmael ben Pabi le confeccionó una túnica valuada en cien mané. La vistió para su servicio individual (Avodat Yajid) y luego la entregó al público. La propia Azará clamó para que entrara y sirviera. Con todo, Abá Shaul ben Batnit se lamenta por su casa, cuyos sirvientes golpeaban al pueblo con varas.',
      },
      sages_measure_legacy: {
        title: 'Dos listas en la Mishná',
        narration: 'Aquí los Sabios se reúnen frente a Sháar Nikanor y estudian dos listas. Ben Gamla, Ben Katín, Monbaz, Helena y Nikanor honraron al Beit HaMikdash con sus donativos y son alabados. La segunda lista nombra a quienes se negaron a enseñar. La Guemará afirma que los demás hallaron una respuesta, pero Ben Kamtzar no.',
      },
      zecher_tzaddik_livrachah: {
        title: 'La memoria del justo',
        narration: 'La luz de la tarde penetra a través de Sháar Nikanor y cae sobre los quince escalones semicirculares. Acerca de quienes dieron para honrar al Beit HaMikdash, dice la Mishná: «Zéjer tzadik livrajá», la memoria del justo sea para bendición. Quien menciona a un tzadik debe bendecirlo.',
      },
    },
  },
  nakdimon_twelve_cisterns: {
    title: 'Nakdimón ben Gurión y las doce cisternas de agua',
    sourceBadge: 'Taanit 19b–20a · Avot deRabí Natán 6',
    scenes: {
      nakdimon_parched_pilgrims: {
        title: 'Agua para los Olei Régel',
        narration: 'Todo Israel asciende a Jerusalén para la festividad y no hay agua para beber. Nakdimón ben Gurión acude a un oficial romano (hegmón) y toma prestadas doce cisternas de agua para los peregrinos. Promete devolver doce cisternas de agua en un día fijado o pagar doce talentos de plata.',
      },
      nakdimon_creditor_deadline: {
        title: '«Todavía me queda tiempo hoy»',
        narration: 'Llega el día señalado y no ha caído lluvia alguna. Por la mañana, al mediodía y nuevamente por la tarde, el oficial romano exige su agua o su plata. Cada vez, Nakdimón responde que el día aún no ha terminado. El oficial se burla: «¿Todo el año no llovió, y ahora va a llover?»',
      },
      nakdimon_mikdash_prayer: {
        title: '«Por Su honor lo hice»',
        narration: 'Nakdimón entra al Beit HaMikdash lleno de aflicción, se envuelve y ora. Aquí se le muestra en Ezrat Nashim. «¡Amo del Universo! Es sabido ante Ti que no lo hice por mi propio honor ni por la casa de mi padre, sino por Tu honor, para que los peregrinos tuvieran agua.»',
      },
      nakdimon_rain_and_sun: {
        title: 'Lluvia, y después el sol',
        narration: 'De inmediato cae la lluvia y las doce cisternas se llenan hasta desbordarse. El oficial alega que el sol ya se ha puesto y que la lluvia le pertenece. Nakdimón regresa al Beit HaMikdash y vuelve a orar. Las nubes se disipan y brilla el sol: el día aún no ha terminado. Por ello es llamado Nakdimón, porque el sol se abrió paso por él.',
      },
    },
  },
  omer_night_harvest: {
    title: 'La cosecha nocturna del Ómer y Shtei HaLejem',
    sourceBadge: 'Mishná Menajot 10:3–4 · Menajot 65a–b, 76b · Avot 5:5',
    scenes: {
      omer_kidron_reaping: {
        title: '«¿Siego?» «¡Siega!»',
        narration: 'Es la noche posterior al primer día de Pésaj. Multitudes de los pueblos cercanos se reúnen en un campo de cebada en el valle del Kidrón, fuera de Jerusalén, para segar tres seá. «¿Se ha puesto el sol?» «¡Sí!» «¿Con esta hoz?» «¡Sí!» «¿En esta cesta?» «¡Sí!» En Shabat también pregunta: «¿En este Shabat?» «¡Sí!» «¿Siego?» «¡Siega!» Cada pregunta se repite tres veces.',
      },
      omer_thirteen_sieves: {
        title: 'Trece tamices, un isarón',
        narration: 'Esa misma noche la cebada se lleva a la Azará. Se tuesta en un recipiente lleno de perforaciones, para que el fuego alcance cada grano, y se extiende para que el viento la atraviese. Se muele de forma gruesa y luego se tamiza por trece tamices, hasta quedar un isarón de harina fina de cebada para el Ómer.',
      },
      omer_tenufah_waving: {
        title: 'El nuevo grano queda permitido',
        narration: 'El Kóhen mezcla la harina con aceite y añade levoná. Mece el Ómer al este del Mizbéaj, como se muestra aquí, hacia adelante y hacia atrás, hacia arriba y hacia abajo. Luego lo acerca hasta tocar la esquina suroeste (hagashá) y quema el kómetz sobre el Mizbéaj. A partir de ese instante, todo Israel puede comer del nuevo grano.',
      },
      omer_shtei_halechem: {
        title: 'Cincuenta días después, dos panes',
        narration: 'Israel cuenta siete semanas desde el Ómer, y al quincuagésimo día llega Shavuot. Dos panes de trigo nuevo, horneados como jametz, se mecen junto con dos corderos, ofrenda comunitaria de paz. La Mishná cuenta esto entre los diez milagros: jamás se halló descalificación alguna en el Ómer ni en los Shtei HaLejem.',
      },
    },
  },
  ten_miracles_mikdash: {
    title: 'Los diez milagros manifiestos del Beit HaMikdash',
    sourceBadge: 'Mishná Avot 5:5 · Yomá 21a–b',
    scenes: {
      miracle_straight_smoke: {
        title: 'El viento no prevaleció',
        narration: 'La Mishná enumera diez milagros realizados para nuestros padres en el Beit HaMikdash. Este es uno de ellos: el viento jamás venció la columna de humo que ascendía del Mizbéaj. La Guemará explica que podía oscilar como una palmera, pero nunca se dispersaba.',
      },
      miracle_rain_altar_fire: {
        title: 'La lluvia no apagó el fuego',
        narration: 'El Mizbéaj se alza bajo el cielo abierto. La lluvia cae sobre el patio, sobre los Kohanim y sobre la propia leña. Sin embargo, jamás extinguió el fuego de la madera sobre el Mizbéaj.',
      },
      miracle_standing_prostrating: {
        title: 'Estrechos al estar de pie, amplios al postrarse',
        narration: 'En las festividades el pueblo permanece apiñado. Pero cuando se postran, hay espacio para todos. Rashi explica que se abrían cuatro amot entre una persona y su prójimo, para que nadie oyera la confesión de su compañero ni pasara vergüenza. Aquí se muestra a la multitud en Ezrat Nashim.',
      },
      miracle_spotless_azarah: {
        title: 'Sin moscas ni carne echada a perder',
        narration: 'Al norte del Mizbéaj se encuentra Beit HaMitbajayim, donde se preparan los korbanot sobre mesas de mármol en pleno calor del día. Allí jamás se vio una sola mosca, y la carne sagrada nunca se echó a perder. Todo aquel que acudía a servir a Hashem en Su Casa podía contemplar estos milagros.',
      },
    },
  },
  choni_hameagel_rain: {
    title: 'Joni HaMeaguel y la plegaria por la lluvia',
    sourceBadge: 'Mishná Taanit 3:8 · Taanit 23a',
    scenes: {
      choni_adar_drought: {
        title: 'Adar, y aún no llueve',
        narration: 'Ha transcurrido la mayor parte de Adar y no ha caído lluvia alguna. El pueblo pide a Joni HaMeaguel que ore. Él está tan seguro de recibir respuesta que les dice que entren sus hornos de barro de Pésaj para que la lluvia no los arruine. Ora, pero la lluvia no llega. La plegaria se muestra al sur del Soreg en Har HaBayit.',
      },
      choni_chalk_circle: {
        title: 'Traza un círculo y se sitúa dentro',
        narration: 'Joni traza un círculo y se coloca en su interior. «Amo del Universo, Tus hijos se han vuelto hacia mí porque soy como un miembro de Tu casa. Juro por Tu gran Nombre que no me moveré de aquí hasta que tengas misericordia de Tus hijos.»',
      },
      choni_rain_of_blessing: {
        title: 'Lluvias de buena voluntad, bendición y generosidad',
        narration: 'Caen unas pocas gotas. «No es esto lo que pedí, sino lluvias que llenen cisternas, zanjas y cuevas.» Entonces cae un aguacero impetuoso. «No es esto lo que pedí, sino lluvias de buena voluntad, bendición y generosidad.» Solo entonces la lluvia desciende como es debido.',
      },
      choni_thanksgiving_mount: {
        title: 'Un toro de gratitud en Har HaBayit',
        narration: 'La lluvia no cesa, y por ella el pueblo sube a Har HaBayit. Joni pide un toro de gratitud. Apoya ambas manos sobre él y ora para que la lluvia termine. Las nubes se dispersan y brilla el sol. Shimón ben Shétaj le manda decir: «Si no fueras Joni, te impondría la excomunión. Pero ¿qué puedo hacer? Eres como un hijo que ruega a su padre, y su padre hace lo que le pide».',
      },
    },
  },
  nikanor_metzora_threshold: {
    title: 'Sháar Nikanor y el umbral de purificación',
    sourceBadge: 'Mishná Negaím 14:8–10 · Sotá 7a · Middot 2:5 · Rambam, Mejusrei Kapará 1:2–4',
    scenes: {
      metzora_chamber_exit: {
        title: 'Comienza el octavo día',
        narration: 'Ha contado siete días, se ha rasurado y se ha sumergido. En el octavo día se sumerge una vez más (su tercera inmersión en total), en Lishkat HaMetzoraím, la cámara descubierta en la esquina noroccidental de Ezrat Nashim. Ahora sale vestido con ropas limpias, camino a Sháar Nikanor.',
      },
      metzora_fifteen_steps: {
        title: 'Subiendo los quince escalones',
        narration: 'Quince escalones, curvados como media era semicircular, ascienden desde Ezrat Nashim hasta Sháar Nikanor. Él ya está sanado y puro, pero hasta que se presenten sus ofrendas su expiación está incompleta y no puede ingresar a la Azará. Permanece en este portón, donde los Kohanim también purifican a las mujeres después del parto.',
      },
      metzora_nikanor_rite: {
        title: 'Él permanece en el portón; el Kóhen, adentro',
        narration: 'A Sháar Nikanor no se le confirió la santidad de la Azará, para que pueda permanecer allí e introducir su mano. Introduce su cabeza y el Kóhen aplica sangre del Asham en el lóbulo de su oreja derecha. Introduce su mano para el pulgar derecho, y su pie para el dedo gordo derecho. Luego se aplica aceite del log en esos mismos lugares.',
      },
      metzora_restored_family: {
        title: 'De vuelta entre su pueblo',
        narration: 'Mientras fue metzorá tuvo que permanecer solo, fuera del campamento. Ahora sus ofrendas han sido presentadas, el Kóhen ha expiado por él y es puro. Desciende hacia Ezrat Nashim, donde lo aguardan su familia y sus amigos.',
      },
    },
  },
  tzitz_choshen_vestments: {
    title: 'El Tzitz y el Joshen: las ocho vestiduras doradas',
    sourceBadge: 'Shemot 28:1–39 · Yomá 71b–73b · Zevajim 88b · Rambam, Klei HaMikdash 8–10',
    scenes: {
      vestments_eight_garments: {
        title: 'Ocho vestiduras, y cada una expía',
        narration: 'Los Kohanim disponen las ocho vestiduras del Kóhen Gadol: túnica, calzones, cinto, turbante, Meíl, Efod, Joshen y Tzitz. La Torá sitúa las vestiduras junto a las ofrendas, y la Guemará explica el porqué: así como las ofrendas expían, también lo hacen las vestiduras. El turbante, que se lleva en lo alto, expía por la altivez.',
      },
      vestments_choshen_ephod: {
        title: 'Los nombres de las tribus sobre su corazón',
        narration: 'Doce piedras están engastadas en oro en el Joshen, en cuatro hileras de tres. Cada una lleva grabado el nombre de una tribu. Dos piedras Shoham en los hombros del Efod llevan nuevamente los nombres, seis en cada piedra. En el Segundo Templo, los Urim veTumim permanecieron dentro del Joshen para completar las ocho vestiduras, aunque ya no se los consultaba (Rambam, Klei HaMikdash 10:10).',
      },
      vestments_tzitz_forehead: {
        title: '«Kódesh LaHashem»',
        narration: 'El Tzitz es una lámina de oro puro, de dos dedos de ancho, que se extiende de oreja a oreja. Las palabras «Kódesh LaHashem» sobresalen en ella con letras en relieve. Tres cordones de tejélet la sujetan detrás de la cabeza y sobre el Mitznefet (Rashi). El Rambam describe un solo cordón a través de sus dos extremos. Descansa sobre la frente del Kóhen Gadol y expía por la desfachatez.',
      },
      vestments_meil_bells: {
        title: 'El sonido de las campanillas de oro',
        narration: 'El Kóhen Gadol asciende por los escalones del Ulam vistiendo el Meíl, que es enteramente de tejélet. Campanillas de oro y granadas de tejélet, argamán y lana carmesí penden a lo largo de su borde inferior. La Guemará cuenta setenta y dos campanillas, y Rabí Dosá dice treinta y seis. Su sonido se escucha cuando entra al Kódesh y expía por el sonido de lashón hará.',
      },
    },
  },
  sefiras_hashekel_vault: {
    title: 'Sefirat HaShékel y Terumat HaLishká',
    sourceBadge: 'Mishná Shekalim 1:1–3, 3:1–4, 6:5 · Rambam, Shekalim 1:9, 2:1–10',
    scenes: {
      shekel_adar_proclamation: {
        title: 'El llamado por el medio shékel',
        narration: 'El primero de Adar se proclama el llamado por el medio shékel. El día quince los cambistas se sientan a sus mesas en los pueblos, y el veinticinco se sientan en el Mikdash, mostrados aquí en Ezrat Nashim. Trece arcas con forma de shofar se alzan en el Mikdash. Una está marcada para los shekalim de este año y otra para los del año pasado.',
      },
      shekel_pocketless_entry: {
        title: 'Ningún sitio donde ocultar una moneda',
        narration: 'Tres veces al año se extraen monedas de la cámara de los shekalim. Quien ingresa no puede vestir una prenda con doblez, zapatos, sandalias, tefilín ni amuleto. Si luego empobreciera o enriqueciera, la gente podría decir que pecó contra la cámara o tomó de ella. La persona debe quedar limpia ante los ojos de la gente, tal como debe estarlo ante Hashem.',
      },
      shekel_alef_beis_gimmel: {
        title: 'Álef, Bet, Guímel',
        narration: '«¿Tomo?», pregunta, y le responden tres veces: «¡Toma!» Llena tres cestas de tres seá cada una, marcadas Álef, Bet y Guímel, cubriendo las dos primeras con mantas de cuero y dejando descubierta la tercera. La primera es para Éretz Israel, la segunda para las ciudades circundantes y la tercera para Bavel, Madai y las tierras lejanas. También tiene en mente las monedas que aún no han llegado.',
      },
      shekel_equal_tamid: {
        title: 'Todo judío tiene una parte igual',
        narration: 'Con las monedas de la cámara se compran el Tamid, las ofrendas Musaf y sus libaciones, ofrecidos cada mañana y cada tarde en nombre de todo Israel. «El rico no dará más, y el pobre no dará menos, de medio shékel.» Todo aquel que aporta tiene exactamente la misma participación en la ofrenda diaria (el cuenco de monedas que se muestra aquí es un emblema de ese fondo común).',
      },
    },
  },
  sanhedrin_gazis: {
    title: 'El Sanhedrín de setenta y uno en Lishkat HaGazit',
    sourceBadge: 'Sanhedrín 4:3–4, 11:2, 86b–88b · Middot 5:4',
    scenes: {
      gazis_ascent: {
        title: 'Tres tribunales ascendentes en Har HaBayit',
        narration: 'En una ciudad de Israel surge una difícil cuestión de halajá, y el tribunal local no logra resolverla. Sus sabios suben a Jerusalén. Preguntan al tribunal de la entrada de Har HaBayit y luego al de la entrada de la Azará. Si tampoco allí lo saben, todos acuden al Gran Sanhedrín, en Lishkat HaGazit.',
      },
      gazis_semicircle: {
        title: '«Como media era circular» en Lishkat HaGazit',
        narration: 'Lishkat HaGazit está mitad en suelo santo y mitad en suelo común. Solo los reyes de la Casa de David pueden sentarse en la Azará; por eso el Sanhedrín se sienta en la mitad común. Los setenta y un ancianos forman un semicírculo para verse unos a otros. Dos escribas están de pie ante ellos, y tres filas de discípulos se sientan enfrente.',
      },
      gazis_lineage: {
        title: 'Examinando al sacerdocio: vestido de blanco para la Avodá',
        narration: 'Aquí el Sanhedrín juzga también a los Kohanim. Aquel en quien se halla un impedimento se viste de negro y se marcha. Aquel que resulta apto se viste de blanco y entra a servir con sus hermanos. Hacían de ese día una fiesta y decían: «Bendito sea el Omnipresente, porque no se halló impedimento en la descendencia de Aharón».',
      },
      gazis_torah: {
        title: '«De Tzión saldrá la Torá»',
        narration: 'El Sanhedrín se sienta desde el Tamid de la mañana hasta el Tamid de la tarde, y la pregunta se plantea ante él. Si han recibido una tradición, responden. Si no, votan y siguen a la mayoría. Desde aquí la halajá sale a todo Israel: «Porque de Sión saldrá la Torá».',
      },
    },
  },
  parah_adumah: {
    title: 'La procesión de la Pará Adumá por la calzada oriental',
    sourceBadge: 'Bamidbar 19:1–10 · Pará 3:6–11 · Middot 1:3, 2:4',
    scenes: {
      parah_heifer: {
        title: 'La novilla roja sin defecto se acerca a Sháar Shushán',
        narration: 'El Kóhen que quemará la vaca roja fue apartado durante siete días y rociado con cenizas de las vacas anteriores. Ahora llega, vestido de lino blanco, al portón oriental, en el que está tallada Shushán HaBirá. La vaca es completamente roja, no tiene defecto y nunca ha llevado yugo.',
      },
      parah_causeway: {
        title: 'Arcos sobre arcos sobre el valle del Kidrón',
        narration: 'Una calzada lleva del portón oriental a Har HaMishjá. Está hecha de arcos sobre arcos, y cada arco se alza sobre un pilar macizo, para que la impureza de una tumba oculta abajo no alcance a quienes cruzan. Los ancianos de Israel van delante. Los siguen el Kóhen, la vaca y todos los que lo ayudan.',
      },
      parah_sightline: {
        title: 'Sobre el bajo muro oriental, directo al portal del Heijal',
        narration: 'Todos los muros de Har HaBayit son altos, excepto el oriental. Se construyó más bajo para que el Kóhen, de pie en Har HaMishjá, pudiera mirar por encima. De cara al oeste, ve la entrada del Heijal y rocía la sangre hacia ella siete veces con la palma de la mano.',
      },
      parah_ashes: {
        title: 'Cedro, hisopo y lana carmesí: cenizas divididas en tres',
        narration: 'Se arrojan al fuego madera de cedro, hisopo y lana escarlata. Después se machacan las cenizas, se tamizan y se dividen en tres partes: una para el Jeil, otra para Har HaMishjá y otra para todas las guardias de Kohanim. Desde Moshé hasta la destrucción se prepararon nueve vacas rojas. La décima la preparará el Rey Mashíaj.',
      },
    },
  },
  hakhel_king: {
    title: 'Hakhel: el rey lee la Torá en Ezrat Nashim',
    sourceBadge: 'Devarim 31:10–13 · Sotá 7:8, 41a–b · Rambam, Hiljot Jaguigá 3:1–6',
    scenes: {
      hakhel_galleries: {
        title: 'Hombres, mujeres y niños llenan Ezrat Nashim',
        narration: 'Ha terminado el primer día de Sucot posterior a un año de Shemitá, y las trompetas suenan por toda Jerusalén para reunir al pueblo. En medio de Ezrat Nashim se alza una plataforma de madera. Los hombres vienen a aprender y las mujeres a escuchar. ¿Y por qué traen a los niños pequeños? Para dar recompensa a quienes los traen.',
      },
      hakhel_relay: {
        title: 'El Séfer Torá pasa de mano en mano',
        narration: 'El Séfer Torá pasa de mano en mano, para honrarlo ante el pueblo. El asistente de la sinagoga lo entrega al jefe de la sinagoga. Este lo da al Segán, y el Segán al Kóhen Gadol. El Kóhen Gadol lo entrega al rey, que se pone de pie para recibirlo.',
      },
      hakhel_brother: {
        title: '«¡No tema, Agripas: usted es nuestro hermano!»',
        narration: 'El rey puede sentarse, pero Agripas lee de pie, y los Sabios lo elogian. Lee de Devarim hasta llegar a las palabras: «No podrás poner sobre ti a un extranjero». Las lágrimas corren de sus ojos. El pueblo exclama: «¡No temas, Agripas! ¡Tú eres nuestro hermano, tú eres nuestro hermano!». La Guemará condena con dureza esta adulación.',
      },
      hakhel_trumpets: {
        title: 'Ocho bendiciones y trompetas de plata, como en el Monte Sinaí',
        narration: 'Después de la lectura, el rey bendice la Torá y añade siete bendiciones: por la Avodá, por la gratitud, por las festividades, por el Mikdash, por Israel, por los Kohanim, y una plegaria final. Todos deben escuchar con temor y con alegría temblorosa, como en el día en que la Torá fue entregada en Sinaí.',
      },
    },
  },
  shechinah_return: {
    title: 'El retorno de la Shejiná y el Portón Oriental sellado',
    sourceBadge: 'Yejezkel 43:1–12 · 44:1–3 · Rambam, Melajim 11:1',
    scenes: {
      shechinah_east: {
        title: '«¡He aquí que la Gloria del Di-s de Israel venía del oriente!»',
        narration: 'Yejezkel es llevado al portón que mira al este. La Gloria del Di-s de Israel viene del este. Su voz es como el sonido de muchas aguas, y la tierra resplandece con Su Gloria.',
      },
      shechinah_enters: {
        title: 'La Gloria de Hashem llena el Tercer Beit HaMikdash',
        narration: 'La Gloria de Hashem entra en la Casa por el portón que mira al este y llena la Casa. Yejezkel oye una voz que le habla desde el interior: «Este es el lugar de Mi trono y el lugar de las plantas de Mis pies, donde moraré entre los hijos de Israel para siempre».',
      },
      shechinah_sealed: {
        title: '«Este portón permanecerá cerrado: no será abierto»',
        narration: 'Yejezkel es llevado de vuelta al portón exterior que mira al este, y está cerrado. Hashem dice: «Este portón permanecerá cerrado. Nadie entrará por él, porque Hashem, el Di-s de Israel, ha entrado por él». La escena sigue al Malbim: es el portón oriental del patio exterior. La Mishná, el Rambam y Rashi explican que es la pequeña puerta sur del Heijal.',
      },
      shechinah_nasi: {
        title: 'El Nasí en el vestíbulo del portón: «¡Hashem Shamá!» para siempre',
        narration: 'El Nasí, que según el Radak es el Rey Mashíaj, entra por el vestíbulo de ese portón y se sienta allí a comer pan ante Hashem. Esta comida festiva es fuera del Patio Interior, como el pan que se come con los Shelamim. Sale por el mismo camino. Desde aquel día el nombre de la ciudad es «Hashem Shamá»: Hashem está allí.',
      },
    },
  },
  asarah_beteves: {
    title: 'Diez de Tevet: el asedio de Jerusalén',
    sourceBadge: 'Melajim II 25:1–3 · Yirmiyahu 7:2 · Yejezkel 24:1–2 · Zejariá 8:19',
    scenes: {
      teves_siege_rings: {
        title: 'Las obras de asedio rodean Jerusalén',
        narration: 'El diez de Tevet, en el noveno año del rey Tzidkiyahu, Nevujadnetzar acampa contra Jerusalén y levanta un dayek —terraplenes y estacas de madera— todo alrededor. Yejezkel enseña el deber del centinela: al ver acercarse la espada, toca el shofar para advertir al pueblo. Al otro lado de Najal Kidrón brillan las hogueras de guardia mientras la alarma resuena desde la muralla, llamando a despertar a cada corazón.',
      },
      teves_yirmiyahu_teshuvah: {
        title: '«Ponte en el portón de la Casa de Hashem»',
        narration: 'Haciéndose eco del llamado que antaño proclamó en el portón oriental de la Casa de Hashem en los días de Yehoyakim, Yirmiyahu HaNaví se dirige a los emisarios del rey Tzidkiyahu y al pueblo de Yehudá: no confíen únicamente en las piedras, sino enmienden sus caminos y sus obras. El Rambam enseña que este es el corazón mismo de cada día de ayuno: despertar nuestros corazones y abrir los senderos de la teshuvá.',
      },
      teves_yechezkel_day: {
        title: '«Escribe el nombre del día, este mismo día»',
        narration: 'El diez de Tevet —«beétzem hayom hazé», la expresión exacta que la Torá emplea para Yom Kipur—, Hashem indica a Yejezkel en la lejana Bavel que registre el mismo día en que el rey de Bavel sitió Jerusalén. Más allá del muro oriental ya asciende el oscuro humo del asedio, pero dentro de la Azará los Kohanim siguen subiendo por el Kévesh y manteniendo encendido el Tamid.',
      },
      teves_water_ration: {
        title: 'Agua y pan bajo el asedio',
        narration: 'Al comenzar el asedio sobre Har HaBayit, por encima del Ofel y la Ciudad de David, cada cántaro extraído de la cisterna de lluvia (bor) sostiene la vida. En los meses siguientes, al estrecharse el cerco hacia Tamuz, los panes de cebada escasearon hasta que «no hubo pan para el pueblo de la tierra», pero los defensores compartían lo que quedaba y se mantenían en sus puestos.',
      },
      teves_broad_wall_watch: {
        title: 'Defendiendo la Muralla Ancha de Jizkiyahu',
        narration: 'A lo largo de la Colina Occidental, la Muralla Ancha de Jizkiyahu —siete metros de espesor de maciza piedra sin labrar— resguarda las casas del barrio de Mishné. Centinelas con shofares junto a braseros encendidos mantienen vigilia sobre los sillares mientras la línea de asedio babilónica arde en las lomas más allá del valle.',
      },
      teves_zechariah_joy: {
        title: 'El ayuno del décimo mes se convierte en alegría',
        narration: 'Un amanecer dorado corona el Tercer Beit HaMikdash. Trompetas de plata y liras de los Leviím dan la bienvenida a un mundo en el que se cumple la promesa de Zejariá: el ayuno del décimo mes «se convertirá en regocijo, alegría y festividades felices», concluyendo con el mandato eterno de «amar la verdad y la paz».',
      },
    },
  },
  shivah_asar_betammuz: {
    title: 'Diecisiete de Tamuz: se abren brechas en las murallas',
    sourceBadge: 'Taanit 4:6 · 28b · Yerushalmi Taanit 4:5 · Sotá 49b · Zejariá 8:19',
    scenes: {
      tammuz_luchos: {
        title: 'Las Lujot íntegras y las Lujot rotas, juntas',
        narration: 'El primer dolor del diecisiete de Tamuz es la ruptura de las primeras Lujot. Meses después, una vez erigido el Mishkán y entregadas las segundas Lujot, nada sagrado fue desechado: las segundas Lujot íntegras y los fragmentos de las primeras reposaron juntos dentro del Arón HaBrit, y la Guemará aprende de ello a honrar al anciano que ha olvidado su estudio. Aquí se representan junto al Arón para que usted pueda verlas; en realidad reposan en su interior.',
      },
      tammuz_wall_breach: {
        title: 'Se abre brecha en la muralla de la ciudad',
        narration: 'En los días del Primer Templo se abrió brecha en la ciudad el nueve de Tamuz. En los días del Segundo fue el diecisiete, y esa es la fecha que guardamos. El Yerushalmi explica que en medio de tanta tribulación hasta la cuenta de los días se confundió. En esta fecha recordamos también la quema de la Torá por Apóstomo y la profanación del Heijal, que no se representan. El humo se eleva tras la muralla norte y los defensores permanecen firmes alrededor de Har HaBayit.',
      },
      tammuz_tamid_ceases: {
        title: 'Cesa el Tamid diario',
        narration: 'Durante generaciones se ofreció un cordero cada mañana y cada tarde. Sotá 49b relata un asedio anterior de época jashmonaica (previo a la reconstrucción de Herodes), cuando se bajaban cestas desde la muralla para subir corderos para el Tamid. Ahora las cestas cuelgan vacías y no queda ningún cordero. Los Kohanim se inclinan en silencio junto al Mizbéaj. La Mishná no indica en qué época cesó el Tamid en este día, y el Rambam lo sitúa en el Primer Templo.',
      },
      tammuz_fourth_joy: {
        title: 'Portones abiertos y un Tamid que nunca cesa',
        narration: 'Los portones norte y sur del Tercer Beit HaMikdash se abren de par en par (y el portón oriental interior se abre en Shabat y Rosh Jódesh), mientras que el portón oriental exterior permanece sellado en honor de la Shejiná, según explica el Malbim en Yejezkel 44. Nadie vuelve a irrumpir. «El ayuno del cuarto mes se convertirá en regocijo y alegría.» Los Leviím y Kohanim proclaman el júbilo del Tamid restaurado.',
      },
    },
  },
  tishah_beav: {
    title: 'Tishá BeAv: dos destrucciones y una promesa intacta',
    sourceBadge: 'Melajim II 25:8–9 · Taanit 29a, 30b · Shemot Rabá 2:2 · Zejariá 8:19',
    scenes: {
      av_first_temple_dusk: {
        title: 'Al atardecer del nueve de Av',
        narration: 'El enemigo penetró en el Heijal el siete de Av. Al atardecer del nueve le prendió fuego, y ardió durante todo el diez. El humo se alza sobre la Casa que edificó Shlomó. El Arón HaBrit no fue tomado: según la opinión registrada en Yomá, el rey Yoshiyahu lo había ocultado en su sitio, en las profundidades inferiores.',
      },
      av_keys_heavenward: {
        title: 'Las llaves son devueltas al Cielo',
        narration: 'Jóvenes Kohanim ascienden al techo del Heijal con sus llaves en las manos. «¡Amo del Universo, ya que no merecimos ser administradores fieles, que las llaves Te sean devueltas!» Arrojan las llaves hacia el Cielo. Taanit 29a relata esto respecto del Primer Templo. Avot deRabí Natán cuenta de Kohanim que hicieron lo mismo al perderse el Segundo, y esa es la Casa que se muestra aquí.',
      },
      av_kotel_endures: {
        title: 'El Muro Occidental perdura',
        narration: '«La Shejiná jamás se ha apartado del Muro Occidental.» Esta vista cercana se centra en las duraderas hiladas inferiores herodianas de contención y reconstruye la calle empedrada al pie, donde yacen caídas las grandes piedras de la destrucción tal como las descubrieron más tarde las excavaciones. Judíos de todas las generaciones han acudido a orar frente a este muro.',
      },
      av_fifth_joy: {
        title: 'Quienes hicieron duelo por ella contemplan su alegría',
        narration: '«Quien hace duelo por Jerusalén merece contemplar su alegría.» Una luz dorada se extiende sobre el eterno Tercer Beit HaMikdash, y el ayuno del quinto mes se ha convertido en festividad. Los nietos de quienes lloraron danzan en sus patios.',
      },
    },
  },
  tzom_gedalyah: {
    title: 'Tzom Guedalyá: la última brasa y el retorno a Tzión',
    sourceBadge: 'Melajim II 25:22–26 · Yirmiyahu 40–41 · Rosh Hashaná 18b · Ezra 3:1–6',
    scenes: {
      gedalyah_pilgrims: {
        title: 'Se reúne un remanente y parten los peregrinos',
        narration: 'Tras la destrucción, Guedalyá ben Ajikam reúne al remanente de Yehudá en Mitzpá. «Habiten en la tierra», les dice, y recogen vino y frutos de verano en abundancia. Entretanto, ochenta dolientes parten de Shjem, Shiló y Shomrón con Minjá y Levoná en sus manos hacia la Casa de Hashem, ignorando la tragedia que está por golpear a Mitzpá. Esta vista muestra el monte en ruinas al que esperaban llegar.',
      },
      gedalyah_ember_out: {
        title: 'Se apaga la última brasa',
        narration: 'El tres de Tishrei, Guedalyá es asesinado en Mitzpá por Ishmael ben Netanyá, y el remanente huye a Egipto preso del temor. El Rambam dice que entonces se apagó la última brasa de Israel. Ayunamos por él porque «la muerte de los justos equivale al incendio de la Casa de nuestro Di-s». El asesinato ocurrió en Mitzpá; este hogar moribundo sobre el monte en ruinas ilustra la metáfora del Rambam.',
      },
      gedalyah_ezra_altar: {
        title: 'En el séptimo mes retorna el fuego',
        narration: 'Los setenta años del dominio de Bavel llegan a su fin y los exiliados regresan. En Tishrei, el mismo mes de la muerte de Guedalyá, se congregan en Jerusalén como un solo hombre. Yeshua ben Yotzadak y Zerubavel colocan el Mizbéaj sobre sus cimientos exactos, y el Tamid vuelve a ofrecerse por la mañana y por la tarde. La brasa arde nuevamente. La Casa aún no había sido fundada; aquí usted la ve tal como se alzaría después.',
      },
      gedalyah_seventh_joy: {
        title: '«Amen la verdad y la paz»',
        narration: '«El ayuno del séptimo mes se convertirá en regocijo y alegría.» Guedalyá procuró mantener unido en paz a un pueblo quebrantado. Zejariá concluye su promesa con el mismo mandato: «Amen la verdad y la paz.» Por el portón sur interior del Tercer Beit HaMikdash ingresa todo Israel unido.',
      },
    },
  },
  jerusalem_expansion: {
    title: 'Ampliación ceremonial de Jerusalén y de la Azará',
    sourceBadge: 'Shevuot 14a–15b · Rambam, Beit HaBejirá 6:10–13',
    scenes: {
      expansion_assembly: {
        title: 'Rey, profeta, Urim veTumim y Sanhedrín de setenta y uno',
        narration: 'Un rey no puede ampliar Jerusalén ni la Azará por su sola orden. Hacen falta un rey, un profeta, el Kóhen Gadol con los Urim veTumim y el Sanhedrín de setenta y uno. Para la ciudad se traen dos panes de Todá. Para la Azará se usa el resto de una Minjá.',
      },
      expansion_todah_procession: {
        title: 'Dos panes de Todá a lo largo del nuevo límite',
        narration: 'Dos panes jametz de Todá se llevan a lo largo del nuevo límite, uno detrás del otro, y el Sanhedrín camina tras ellos. Al final, el pan interior se come y el exterior se quema. La Guemará dice que ambas cosas se hacían por palabra de un profeta.',
      },
      expansion_tehillim_corner: {
        title: '«Mizmor Shir Janukat HaBayit» en cada esquina del nuevo muro',
        narration: 'Se detienen en cada esquina y en cada piedra grande. Los Leviim tocan liras, arpas y címbalos, y los Kohanim hacen sonar trompetas de plata. Recitan el Salmo 30, «Cántico para la inauguración de la Casa», y el Salmo 91. El límite se marca aquí dentro del Gran Patio solo para mostrar el orden de la procesión.',
      },
    },
  },
  urim_vetumim_inquiry: {
    title: 'La consulta a los Urim veTumim',
    sourceBadge: 'Yomá 73a–b · Rambam, Klei HaMikdash 10:10–12',
    scenes: {
      urim_approach: {
        title: 'Solo para el rey, el Beit Din (Sanhedrín) o la necesidad nacional',
        narration: 'En los días del Primer Templo nadie consulta los Urim veTumim por un asunto privado. Solo pueden preguntar el rey, el Beit Din o alguien de quien depende toda la comunidad. El rey se acerca con reverencia al Kóhen Gadol, que está de cara al Arón.',
      },
      urim_question: {
        title: 'Mirando al oeste: una pregunta silenciosa por vez',
        narration: 'El Kóhen Gadol lleva sus ocho vestiduras. El rey está detrás de él, de cara a su espalda. Se hace una sola pregunta a la vez. No la dice en voz alta, ni se limita a pensarla. Pregunta en voz baja, como quien reza a solas ante Hashem.',
      },
      urim_letters_answer: {
        title: 'Las piedras del Joshen sobresalen y brillan con la respuesta',
        narration: 'En las piedras del Joshen están los nombres de las doce tribus, junto con Avraham, Yitzjak, Yaakov y Shivtei Yeshurún, para que estén todas las letras del alfabeto hebreo. El Rambam escribe Shivtei Yah. Por medio de Rúaj HaKódesh, el Kóhen Gadol ve que las letras sobresalen de las piedras y las une para formar la respuesta.',
      },
    },
  },
  hillel_pesach_shabbos: {
    title: 'Hilel y el Korbán Pésaj en Shabat',
    sourceBadge: 'Pesajim 66a–b · Tosefta Pesajim 4:13–14',
    scenes: {
      hillel_shabbos_question: {
        title: 'Érev Pésaj cae en Shabat',
        narration: 'El catorce de Nisán cae en Shabat. Al pie de los quince escalones aguardan los peregrinos con sus corderos mientras los ancianos de Bnei Beteirá escudriñan su memoria. La halajá se les ha olvidado: ¿el Korbán Pésaj desplaza al Shabat o no? Alguien toma la palabra: «Hay un hombre que subió de Bavel, Hilel el Babilonio, que sirvió a los dos grandes de la generación, Shemayá y Avtalyón.»',
      },
      hillel_three_proofs: {
        title: '«En su tiempo fijado»: incluso en Shabat',
        narration: 'De pie ante los ancianos —pues solo los reyes de la Casa de David pueden sentarse en la Azará—, Hilel expone tres pruebas. Guezerá shavá: la Torá dice «en su tiempo fijado» tanto del Tamid como de Pésaj. Kal vajómer: el Tamid no conlleva pena de karet y sin embargo desplaza al Shabat; Pésaj, que sí la conlleva, ciertamente lo desplaza. Hekesh: ambas son ofrendas comunitarias. Con todo, refutan cada argumento hasta que él declara: «¡Así he escuchado de Shemayá y Avtalyón!»',
      },
      hillel_knife_fleece: {
        title: '«Son hijos de profetas»',
        narration: '¿Qué hay de quienes olvidaron traer el cuchillo antes de Shabat? Hilel responde que una vez escuchó esa halajá y la olvidó. «¡Déjenlo a Israel: si no son profetas, son hijos de profetas!» Y el pueblo sabe qué hacer: quien trae un cordero guarda el cuchillo entre su lana, y quien trae un cabrito lo coloca entre sus cuernos. Hilel lo contempla y recuerda lo que le enseñaron sus maestros.',
      },
      hillel_crowned_nasi: {
        title: 'Bnei Beteirá nombran Nasí a Hilel',
        narration: 'Los ancianos de Bnei Beteirá renuncian a su propio honor por la verdad de la Torá y nombran a Hilel Nasí sobre ellos. Resuenan las trompetas de plata, hileras de Kohanim se pasan de mano en mano los cuencos de plata y oro (bezijín) y los Leviím cantan el Halel mientras todo Israel presenta el Korbán Pésaj a su debido tiempo.',
      },
    },
  },
  hillel_simchas_hashoevah: {
    title: 'Simjat Beit HaShoevá de Hilel: «¡Si yo estoy aquí, todo está aquí!»',
    sourceBadge: 'Suká 53a · Avot 2:6',
    scenes: {
      hillel_lamps_glow: {
        title: 'Cada patio de Jerusalén está iluminado',
        narration: 'Es una noche de Sukot en Ezrat Nashim. Candelabros de oro, de cincuenta amot de altura cada uno, arden sobre el patio, y no hay patio en Jerusalén que no reciba su luz. Debajo de ellos, hombres piadosos y hombres de buenas obras danzan con antorchas en las manos.',
      },
      hillel_im_ani_kan: {
        title: '«Si yo estoy aquí, todos están aquí»',
        narration: 'Hilel HaZakén se regocija ante los quince escalones y dice: «Si yo estoy aquí, todos están aquí; y si yo no estoy aquí, ¿quién está aquí?» Rashi explica que habla en nombre de Hashem: mientras la Shejiná repose en esta Casa, su honor perdura y todos acuden a ella.',
      },
      hillel_heart_feet: {
        title: '«Allí me llevan mis pies»',
        narration: 'Los portadores de antorchas se detienen para escuchar mientras Hilel dice: «Al lugar que amo, allí me llevan mis pies.» Prosigue en nombre de Hashem: «Si vienes a Mi Casa, Yo iré a tu casa», tal como dice la Torá: «En todo lugar donde Yo haga mencionar Mi Nombre, vendré a ti y te bendeciré.»',
      },
      hillel_levite_songs: {
        title: 'Los Leviím cantan en los quince escalones',
        narration: 'Los Leviím se sitúan sobre los quince escalones, que corresponden a los quince Cantos de Ascensión de Tehilim. Tocan arpas, liras, címbalos e instrumentos sin número, y la flauta de Beit HaShoevá resuena con ellos. «Quien no ha visto la alegría de Beit HaShoevá nunca ha visto alegría en su vida.»',
      },
    },
  },
  bava_ben_buta_semichah: {
    title: 'Las 3.000 ovejas de Bava ben Butá y la Semijá en Yom Tov',
    sourceBadge: 'Beitzá 20a–b · Jaguigá 16b',
    scenes: {
      bava_debate_yom_tov: {
        title: '¿Se pueden apoyar las manos sobre la ofrenda en Yom Tov?',
        narration: 'Es Yom Tov en Ezrat Israel. Los discípulos de Beit Shamai y Beit Hilel permanecen de pie debatiendo: ¿puede una persona apoyar hoy las manos sobre su ofrenda festiva? Beit Shamai dicen que no, y Beit Hilel dicen que sí. Es una cuestión debatida por los líderes de cada generación desde el primero de los Zugot.',
      },
      bava_three_thousand: {
        title: 'Tres mil ovejas y cabras de Kedar',
        narration: 'Beit Shamai están a punto de establecer la ley según su criterio. Pero uno de sus propios ancianos, Bava ben Butá, sabe que la halajá sigue a Beit Hilel. Manda traer tres mil ovejas y cabras de Kedar, las inspecciona para asegurarse de que no tengan defectos y las sube a Har HaBayit. «¡Quien desee apoyar las manos», exclama, «que venga y las apoye!»',
      },
      bava_hillel_semichah: {
        title: 'Apoyando ambas manos sobre la ofrenda',
        narration: 'Uno tras otro, los propietarios avanzan hacia la parte norte del patio. Un israelita puede ingresar a Ezrat Kohanim para esta mitzvá. Cada uno apoya ambas manos sobre la cabeza de su ofrenda. Aquel día la halajá quedó fijada conforme a Beit Hilel y nadie allí formuló objeción alguna.',
      },
      bava_shalmei_simchah: {
        title: 'Alegrándose juntos ante Hashem',
        narration: 'Junto a los quince escalones debajo de Sháar Nikanor, familias, eruditos y Kohanim comparten el júbilo de Yom Tov y sus Shalmei Simjá. Bava ben Butá pertenecía a una escuela, pero defendió el fallo que sabía verdadero. Ambas escuelas continuaron tratándose con amor y amistad, como dice el versículo: «Amen la verdad y la paz.»',
      },
    },
  },
  rabbi_yishmael_lifnai: {
    title: 'Rabí Ishmael ben Elishá ingresa Lifnai VeLifnim',
    sourceBadge: 'Berajot 7a · Yomá 5:1',
    scenes: {
      yishmael_white_linen: {
        title: 'Lino blanco en Yom Kipur',
        narration: 'Es Yom Kipur. Rabí Ishmael ben Elishá camina por el Heijal dorado vestido de lino blanco sencillo, llevando las brasas encendidas y el Ketóret. Ante él cuelgan las dos cortinas, separadas por una amá. La exterior está plegada y abierta hacia el sur, y la interior hacia el norte.',
      },
      yishmael_ketores_devir: {
        title: 'El incensario de oro sobre la Even HaShtiyah',
        narration: '«Una vez entré a ofrecer Ketóret Lifnai VeLifnim», relata Rabí Ishmael. Deposita el incensario de oro sobre la Even HaShtiyah y apila el fragante Ketóret sobre sus brasas. Afuera, todo Israel aguarda y ora.',
      },
      yishmael_barcheni: {
        title: '«¡Ishmael, hijo Mío, bendíceme!»',
        narration: 'Una luz dorada y serena colma el Kodesh HaKodashim. Mostramos luz y nada más, pues ninguna imagen puede representar lo que es sagrado más allá de toda forma. Y a Rabí Ishmael se le dice: «¡Ishmael, hijo Mío, bendíceme!»',
      },
      yishmael_mercy_blessing: {
        title: '«Que Tu misericordia venza a Tu ira»',
        narration: 'Con la cabeza inclinada, Rabí Ishmael responde: «Sea Tu voluntad que Tu misericordia venza a Tu ira, que Tu misericordia prevalezca sobre Tus atributos, que trates a Tus hijos con la medida de la misericordia y que actúes con ellos más allá de la letra de la ley.» La Guemará aprende de aquí a jamás desestimar la bendición de ninguna persona.',
      },
    },
  },
  kamtza_bar_kamtza: {
    title: 'Kamtza y Bar Kamtza: la ofrenda con defecto',
    sourceBadge: 'Guitín 55b–56a · Yomá 9b',
    scenes: {
      kamtza_blemish_found: {
        title: 'Un defecto oculto en el ternero del emperador',
        narration: 'Humillado en un banquete mientras los Sabios presentes guardaban silencio, Bar Kamtza le asegura al emperador romano que los judíos se han rebelado. Para ponerlos a prueba, el emperador envía un excelente ternero como ofrenda, y en el camino Bar Kamtza le provoca una herida. Los Kohanim que lo inspeccionan se detienen alarmados: hay un pequeño defecto en el labio superior —y algunos dicen que en el ojo— que lo descalifica aquí, aunque Roma no lo consideraría falla.',
      },
      kamtza_sages_dilemma: {
        title: '¿Paz con Roma o la ley del Altar?',
        narration: 'Junto a Lishkat HaGazit los Sabios sopesan una dolorosa decisión. La mayoría está dispuesta a ofrecer el ternero en aras de la paz con el imperio. Rabí Zejariá ben Avkulas objeta: «La gente dirá que se pueden ofrecer animales con defecto sobre el Altar.»',
      },
      kamtza_zechariah_pause: {
        title: 'Rabí Zejariá ben Avkulas se contiene',
        narration: 'Algunos proponen detener al delator por la fuerza para que no pueda regresar a Roma. Rabí Zejariá vuelve a contenerse: «La gente dirá que quien provoca un defecto en una ofrenda es ejecutado.» No se ofrece el ternero, no se detiene al delator y las sombras se alargan. Rabí Yojanán diría más tarde que esa humildad de Rabí Zejariá ben Avkulas destruyó nuestra Casa, incendió nuestro Santuario y nos exilió de nuestra tierra.',
      },
      kamtza_ahavas_yisrael: {
        title: 'Lo que el odio quebró, el amor puede repararlo',
        narration: '¿Por qué fue destruida la Segunda Casa, cuando su pueblo estudiaba Torá, cumplía las mitzvot y practicaba actos de bondad? Porque reinaba entre ellos el odio gratuito, explica la Guemará. Eso nos enseña cómo repararlo. Junto al Soreg, bajo la última luz sobre la fachada dorada, los judíos permanecen unidos como uno solo, pues el amor por cada hermano judío acerca la Casa.',
      },
    },
  },
  dir_haeitzim_aron: {
    title: 'La losa elevada en Lishkat Dir HaEitzim',
    sourceBadge: 'Mishná Shekalim 6:1–2 · Yomá 53b–54a',
    scenes: {
      dir_sorting_wood: {
        title: 'Un servicio silencioso en la Cámara de la Madera',
        narration: 'En la cámara abierta del noreste de Ezrat Nashim, un Kóhen cuyo defecto le impide servir en el Altar conserva sin embargo su parte en su fuego. Se sienta a revisar uno por uno los leños de higuera, nogal y árbol de aceite, pues la madera con gusanos no puede subir al Altar.',
      },
      dir_raised_tile: {
        title: 'Una piedra distinta de las demás',
        narration: 'Mientras trabaja, la mirada del Kóhen recae sobre el piso. Una losa no es igual a sus vecinas. La familia de Rabán Gamliel y la familia de Rabí Jananyá, diputado de los Kohanim, solían hacer una inclinación adicional frente a esta cámara, pues tenían la tradición de sus padres de que el Arón se encuentra oculto allí.',
      },
      dir_silent_secret: {
        title: 'El secreto que no alcanzó a relatar',
        narration: 'Se vuelve para contar a su compañero Kóhen lo que ha visto. Antes de poder terminar la frase, su alma parte y la piedra guarda su secreto. Entonces supieron con certeza que el Arón estaba oculto allí. La juntura dorada que usted ve aquí es únicamente un signo de esa santidad oculta.',
      },
      dir_hidden_matmoniyos: {
        title: 'En bóvedas profundas y sinuosas',
        narration: '¿Dónde se halla el Arón? Una opinión en la Guemará afirma que fue llevado a Bavel; otra, que yace oculto en su propio sitio; y otra, que está debajo de esta cámara de la madera. El Rambam escribe que cuando Shlomó edificó la Casa, sabiendo que algún día sería destruida, preparó un sitio abajo para ocultar el Arón en bóvedas profundas y sinuosas. El rey Yoshiyahu lo hizo esconder allí. Aguardamos el día en que sea revelado.',
      },
    },
  },
  yochanan_ben_zakkai_doors: {
    title: 'Rabán Yojanán ben Zakai y las puertas que se abrían solas',
    sourceBadge: 'Yomá 39b · Zejariá 11:1 · Guitín 56a–b · Rosh Hashaná 31a–b',
    scenes: {
      rybz_doors_open: {
        title: 'Las puertas se abren por sí solas',
        narration: 'En los últimos cuarenta años antes de la destrucción cambian las señales. La suerte para Hashem ya no sale en la mano derecha y la luminaria occidental ya no permanece encendida. Las grandes puertas del Heijal se cierran con llave al anochecer, pero se abren de par en par sin que nadie las toque, y los Kohanim de guardia se estremecen.',
      },
      rybz_heichal_rebuke: {
        title: '«Heijal, Heijal, ¿por qué te atemorizas a ti mismo?»',
        narration: 'Rabán Yojanán ben Zakai se enfrenta al portal abierto y lo reprende: «Heijal, Heijal, ¿por qué te atemorizas a ti mismo? Sé que tu fin es ser destruido. Zejariá ben Idó ya profetizó sobre ti: “Abre tus puertas, Líbano, y consuma el fuego tus cedros”.»',
      },
      rybz_yavneh_request: {
        title: '«Dame a Yavne y a sus Sabios»',
        narration: 'Años después, Jerusalén está bajo asedio romano. Sacado de la ciudad en un féretro de madera por sus discípulos Rabí Eliezer y Rabí Yehoshúa, Rabán Yojanán ben Zakai llega al campamento de Vespasiano fuera de las murallas. El comandante romano le permite hacer una petición. Pide aquello que mantendrá con vida a Israel: «Dame a Yavne y a sus Sabios.»',
      },
      rybz_torah_rebuilds: {
        title: '«Porque de Tzión saldrá la Torá»',
        narration: 'La Torá preservada en Yavne acompañó a Israel en cada exilio. Aquí despunta la mañana sobre el Tercer Beit HaMikdash, y los Sabios vuelven a estudiar Torá ante la Casa. «Porque de Tzión saldrá la Torá, y de Jerusalén la palabra de Hashem.» ¡Que lo contemplemos pronto, en nuestros días!',
      },
    },
  },
  yechezkel_measuring_reed: {
    title: 'La visión de Yejezkel del guía y la caña de seis amot',
    sourceBadge: 'Yejezkel 40–43 · Tanjumá Tzav 14',
    scenes: {
      yechezkel_six_amah_reed: {
        title: 'Un cordel de lino y una caña de seis amot',
        narration: 'En el vigésimo quinto año del exilio, Yejezkel es llevado en visión a Éretz Israel y colocado sobre una montaña muy alta. En el portón ve a uno que resplandece como el bronce, con un cordel de lino y una caña de medir de seis amot, cada una de una amá y un téfaj. Lo mostramos únicamente como luz. Mide el muro: una caña de espesor y una caña de altura.',
      },
      yechezkel_gate_chambers: {
        title: 'Tres cámaras de este lado y tres del otro',
        narration: 'La medición prosigue a través de la casa del portón oriental, de cincuenta amot de largo y veinticinco de ancho. Tres cámaras de guardia se alzan a cada lado, todas de una sola medida, cada una de una caña de largo por una caña de ancho. Hay palmeras talladas en las pilastras. Cada detalle es transmitido a un profeta en el exilio, porque la Casa será edificada.',
      },
      yechezkel_inner_court: {
        title: 'Cien por cien, y el Altar ante la Casa',
        narration: 'Ocho escalones suben por el portón interior hasta el patio, de cien amot de largo y cien de ancho, un cuadrado perfecto, con el Altar erguido ante la Casa. Más allá, doce escalones de media amá cada uno ascienden al Ulam, tal como se muestra en este modelo.',
      },
      yechezkel_write_design: {
        title: '«Escríbelo ante sus ojos»',
        narration: '«Habla a la Casa de Israel acerca de la Casa… y escríbelo ante sus ojos.» Preguntó Yejezkel: están en el exilio, ¿acaso pueden edificarla? Hashem respondió: «¿Porque Mis hijos están en el exilio permanecerá ociosa la construcción de Mi Casa? Que estudien la forma de la Casa, y se lo contaré como si la estuvieran edificando.» El gran cuadrado ante usted es ese estudio, y aguardamos la Casa misma.',
      },
    },
  },
  yechezkel_healing_river: {
    title: 'El río de sanación que fluye hacia el Mar Muerto',
    sourceBadge: 'Yejezkel 47:1–12 · Yomá 77b–78a',
    scenes: {
      river_threshold_trickle: {
        title: 'Agua desde debajo del umbral',
        narration: 'Yejezkel es llevado de regreso a la entrada de la Casa y ve agua brotando desde debajo del umbral, hacia el este. La Guemará dice que sale del Kodesh HaKodashim tan delgada como los cuernos de una langosta, y en el Ulam aún tiene solo el grosor de un hilo (ensanchado ligeramente en el modelo para mayor visibilidad). Desde allí desciende por el lado sur de los escalones del Ulam.',
      },
      river_ankle_to_waist: {
        title: 'Tobillos, rodillas, cintura',
        narration: 'La corriente pasa al sur del Altar y fluye más allá del portón hacia el valle oriental. Allí el guía mide intervalos de mil amot (comprimidos aquí en cuatro estaciones): el agua llega a los tobillos de Yejezkel, luego a las rodillas, luego a la cintura y finalmente se convierte en un río que nadie puede cruzar.',
      },
      river_healing_orchards: {
        title: 'Fruto por alimento y hojas para sanación',
        narration: 'Fuera de Har HaBayit, en el valle al este, árboles de todo fruto crecen en ambas riberas. Ningún árbol se planta en el propio monte. Sus hojas no se marchitan y dan fruto nuevo cada mes, «porque sus aguas salen del Mikdash». El fruto es para alimento y las hojas para sanación.',
      },
      river_dead_sea_healed: {
        title: 'El Mar Salado queda sanado',
        narration: 'Ante nosotros se extiende el verde valle oriental donde el río inicia su recorrido, con destellos de vida a lo largo de su cauce. En la profecía de Yejezkel fluye más allá del horizonte hasta el Mar Salado, cuyas aguas son sanadas: rebosantes de peces, con pescadores tendiendo sus redes junto a Ein Guedi. ¡Que lo contemplemos pronto, en nuestros días!',
      },
    },
  },
  nasi_shabbos_gate_yechezkel: {
    title: 'La ofrenda del Nasí en el portón en Shabat y Rosh Jódesh',
    sourceBadge: 'Yejezkel 46:1–12 · Radak · Metzudot · Malbim sobre Yejezkel 46',
    scenes: {
      nasi_weekday_shut_gate: {
        title: 'Seis días el portón permanece cerrado',
        narration: 'Estamos dentro del portón oriental del patio interior, ante sus puertas cerradas. A Yejezkel se le indica que este portón permanecerá cerrado los seis días laborables y se abrirá en Shabat y en Rosh Jódesh. Si el Nasí trae una ofrenda voluntaria en un día laborable, se le abre el portón y vuelve a cerrarse al partir.',
      },
      nasi_shabbos_east_open: {
        title: 'En Shabat el portón se abre',
        narration: 'En Shabat y en Rosh Jódesh el portón permanece abierto y no se cierra hasta la tarde. El Nasí entra desde afuera por el vestíbulo del portón y se sitúa junto al dintel mientras los Kohanim presentan sus ofrendas. El pueblo también se postra ante Hashem en la entrada de este portón.',
      },
      nasi_threshold_offering: {
        title: 'El Nasí se postra en el umbral',
        narration: 'Miramos al oeste desde el portón hacia el Mizbéaj. En Shabat vemos la Olá del Nasí: seis corderos sin defecto y un carnero sin defecto (en Rosh Jódesh se añade un novillo). Los Kohanim presentan su Olá y sus Shelamim, y el Nasí se postra en el umbral del portón.',
      },
      nasi_north_south_pilgrims: {
        title: 'Entrada por el norte, salida por el sur',
        narration: 'En los Moadim el pueblo llega descalzo, con vestimenta de Yom Tov, para postrarse ante Hashem. Quien entra por el portón norte sale por el portón sur, y quien entra por el sur sale por el norte. Nadie regresa por el mismo portón por el cual entró. El Nasí camina entre ellos, entrando y saliendo junto al pueblo.',
      },
    },
  },
  kibbutz_galuyos_birkas_kohanim: {
    title: 'Kibutz Galuyot y la eterna Birkat Kohanim',
    sourceBadge: 'Bamidbar 6:22–27 · Yeshayahu 2:2–3, 56:7 · Tamid 7:2 · Rambam, Melajim 12',
    scenes: {
      kibbutz_global_arrival: {
        title: 'Desde cada rincón de la tierra',
        narration: 'Familias llegan desde todos los rincones de la tierra. Vienen descalzas y con vestimenta de Yom Tov, entrando por los portones norte y sur y cruzando el amplio patio oriental, con los niños junto a sus padres. El Mashíaj ha edificado el Mikdash y reúne a los dispersos de Israel, quienes dicen: «Vengan, subamos al monte de Hashem, a la Casa del Di-s de Yaakov.»',
      },
      kibbutz_kohanim_duchan: {
        title: 'Los Kohanim ascienden al Ulam',
        narration: 'La Avodá matutina ha concluido. Descalzos y vestidos de lino blanco, los Kohanim suben los doce escalones del Ulam. En el Mikdash estos escalones son su Duján, el sitio desde el cual bendicen al pueblo. Se colocan en hileras ante la entrada dorada, mirando hacia el pueblo.',
      },
      kibbutz_birkas_kohanim: {
        title: '«Que Hashem lo bendiga y lo guarde»',
        narration: 'Nos situamos detrás de los Kohanim mirando al este sobre la Azará. Elevan sus manos por encima de sus cabezas, tal como se hace en el Mikdash, y pronuncian los tres versículos como una sola bendición. El pueblo escucha con la cabeza inclinada. «Pondrán Mi Nombre sobre los hijos de Israel, y Yo los bendeciré.»',
      },
      kibbutz_house_of_prayer: {
        title: '«Una Casa de plegaria para todos los pueblos»',
        narration: 'La vista se eleva sobre los patios y la Casa resplandece dorada bajo la luz de la tarde. «Porque Mi Casa será llamada casa de plegaria para todos los pueblos.» El versículo siguiente llama a Hashem Aquel «Que reúne a los dispersos de Israel». Desde el Mishkán hasta el Tercer Beit HaMikdash, cada relato aquí conduce a esta Casa. ¡Que la contemplemos pronto, en nuestros días, amén!',
      },
    },
  },
  chanah_shiloh: {
    title: 'La plegaria silenciosa de Janá en Shiló',
    sourceBadge: 'Shmuel I 1 · Berajot 31a',
    scenes: {
      chanah_approach: {
        title: 'El ascenso anual a Shiló',
        narration: 'Año tras año, Elkaná sube desde Ramatáyim con su familia para postrarse ante Hashem en Shiló. El Santuario tiene allí muros de piedra, y los tapices tejidos del Mishkán son su techo. Janá no tiene hijos, y su corazón está afligido.',
      },
      chanah_doorpost: {
        title: '«Solo sus labios se movían»: enseñando al mundo cómo orar',
        narration: 'Janá está de pie y reza ante Hashem, mientras Elí HaKóhen permanece sentado en su silla junto a la jamba de la puerta. Sus labios se mueven, pero su voz no se oye. La Guemará aprende de ella cómo debe rezar todo judío: con el corazón, con los labios y en voz baja.',
      },
      chanah_blessing: {
        title: '«Vaya en paz: que el Di-s de Israel le conceda su petición»',
        narration: 'Elí cree que está ebria. Janá responde: «He derramado mi alma ante Hashem». Entonces Elí la bendice: «Ve en paz, y que el Di-s de Israel te conceda tu petición». Su rostro ya no está triste, y antes de que pase un año nace Shmuel.',
      },
      chanah_shmuel: {
        title: '«Por este niño oré»: el joven Shmuel en el Santuario',
        narration: 'Cuando el pequeño Shmuel es destetado, Janá y Elkaná regresan a Shiló con tres toros, un efá de harina y un odre de vino, consagrándolo para servir a Hashem en el Santuario: «Por este niño oré, y Hashem me ha concedido mi petición.»',
      },
    },
  },
  shlomo_dedication: {
    title: 'La inauguración del Primer Templo por el rey Shlomó',
    sourceBadge: 'Melajim I 8 · Moed Katán 9a',
    scenes: {
      shlomo_assemble: {
        title: 'Todo Israel se congrega en el mes de Tishrei',
        narration: 'La construcción de la Casa duró siete años. En Tishrei, once meses después de terminarla, el rey Shlomó reúne a todo Israel para inaugurarla. Los ancianos y las tribus llenan la Azará ante las dos columnas de bronce, Yajín y Bóaz.',
      },
      shlomo_aron: {
        title: 'El Arón entra bajo los Keruvim de diez amot',
        narration: 'Los Kohanim llevan el Arón HaBrit a través del Heijal dorado hasta el Devir. Lo colocan bajo las alas de los dos grandes Kruvim, de diez amot de altura cada uno. Cuando salen, una nube llena la Casa, porque la gloria de Hashem la llena.',
      },
      shlomo_prayer: {
        title: '«Ni los cielos pueden contenerte»',
        narration: 'Shlomó está de pie ante el gran Altar de piedra y extiende sus manos hacia el cielo: «Ni los cielos pueden contenerte, ¡cuánto menos esta Casa!». Pide que Hashem escuche toda plegaria dirigida a este lugar. El Yam de Shlomó descansa sobre sus doce bueyes, al suroeste del Altar.',
      },
      shlomo_fire: {
        title: 'Desciende fuego celestial y catorce días de alegría',
        narration: 'Un fuego desciende del Cielo sobre el Altar. Todo Israel lo ve, se postra sobre el suelo de piedra y da gracias: «¡Ki tov, ki leolam jasdó!». Se alegran siete días por la inauguración y siete días por Sucot. Aquel año comieron incluso en Yom Kipur, y una voz celestial les dijo: «Todos ustedes están destinados al Mundo Venidero».',
      },
    },
  },
  shimon_hatzaddik: {
    title: 'Los cuarenta años de milagros de Shimón HaTzadik',
    sourceBadge: 'Yomá 39a–b · Avot 1:2',
    scenes: {
      shimon_goral: {
        title: 'Milagro 1: La suerte «LaHashem» siempre en su mano derecha',
        narration: 'Durante los cuarenta años en que Shimón HaTzadik sirve como Kóhen Gadol, la suerte marcada «LaHashem» sube en su mano derecha cada Yom Kipur. Vestido con Bigdei Laván, está de pie ante los dos machos cabríos y saca ambas suertes de la urna. Son de simple madera de boj. Las de oro llegaron después, con Ben Gamla.',
      },
      shimon_wool: {
        title: 'Milagro 2: La cinta carmesí siempre se tornaba blanca como la nieve',
        narration: 'En Yom Kipur cuelga una tira de lana carmesí a la entrada del Ulam. En todos los años de Shimón HaTzadik se vuelve blanca, y el pueblo sabe que ha sido perdonado: «Si sus pecados son como el carmesí, quedarán blancos como la nieve».',
      },
      shimon_menorah: {
        title: 'Milagro 3: La luminaria occidental ardía sin cesar',
        narration: 'Cada lámpara de la Menorá recibe la misma medida de aceite, medio log. Sin embargo, la lámpara occidental sigue ardiendo cuando las demás ya se han apagado. De ella enciende el Kóhen las otras, y es la última que limpia. La Guemará lo llama un testimonio ante el mundo entero de que la Shejiná reside en Israel.',
      },
      shimon_fire: {
        title: 'Milagro 4: Dos leños sostenían el gran fuego del Altar',
        narration: 'Los Kohanim disponen el fuego sobre el Mizbéaj y añaden los dos leños que exige la mitzvá. El fuego se mantiene fuerte todo el día, y no hace falta más leña. También reposa una bendición sobre el Ómer, los Dos Panes y el Léjem HaPanim: un Kóhen come un trozo del tamaño de una aceituna y queda saciado.',
      },
    },
  },
  agrippas_bikkurim: {
    title: 'El rey Agripas cargando su cesta de Bikkurim',
    sourceBadge: 'Bikkurim 3:3–8 · Sotá 41a',
    scenes: {
      agrippas_steps: {
        title: 'La flauta y el buey dorado ascienden hacia Jerusalén',
        narration: 'Labradores de cada comarca suben a Jerusalén con sus primicias. Una flauta suena ante ellos, y un buey marcha delante, con los cuernos cubiertos de oro y una corona de olivo en la cabeza. Los artesanos de la ciudad se ponen de pie y los saludan: «¡Hermanos nuestros, han venido en paz!». Aquí llegan a la ancha escalinata del sur.',
      },
      agrippas_shoulder: {
        title: '¡Incluso el rey Agripas alza la cesta sobre su hombro!',
        narration: 'La flauta suena ante ellos hasta que llegan a Har HaBayit. Allí cada uno carga su propia canasta al hombro. La Mishná dice: «Incluso el rey Agripas toma la canasta sobre su hombro y entra hasta llegar a la Azará».',
      },
      agrippas_hallel: {
        title: '«¡Aromimjá Hashem Ki Dilitani!»',
        narration: 'El rey entra por Sháar Nikanor en la Azará con la canasta al hombro. En ese momento los Leviim, sobre el Duján, comienzan a cantar: «Te exaltaré, Hashem, porque me has levantado y no has dejado que mis enemigos se alegren de mí».',
      },
      agrippas_tenufah: {
        title: 'Tenufá y Mikrá Bikkurim en la esquina suroeste',
        narration: 'El rey comienza el pasaje de gratitud con la canasta aún al hombro. Al llegar a «Arami oved avi» la baja y la sostiene por el borde. El Kóhen pone sus manos debajo, y juntos la mecen. El rey termina, deja la canasta junto al Mizbéaj, en su esquina suroeste, se postra y sale.',
      },
    },
  },
  rabbi_akiva_promise: {
    title: 'La risa de Rabí Akiva y la promesa del Tercer Templo',
    sourceBadge: 'Makot 24b · Mijá 3:12 · Zejariá 8:4–5 · Yejezkel 40–47',
    scenes: {
      akiva_twilight: {
        title: 'Un zorro sale de las ruinas del Kodesh HaKodashim',
        narration: 'Rabán Gamliel, Rabí Elazar ben Azaryá, Rabí Yehoshúa y Rabí Akiva suben a Har HaBayit en ruinas. Un zorro sale entre las piedras del Kodesh HaKodashim: los tres Sabios lloran, mientras Rabí Akiva sonríe mirando al cielo del este. «¡Akiva, ¿por qué se ríe?!» «¿Por qué lloran ustedes?» «El lugar del cual está escrito “el extraño que se acerque morirá”, y ahora caminan zorros en él. ¿No hemos de llorar?»',
      },
      akiva_faith: {
        title: '«¡Así como se cumplió la profecía de Uriá, así se cumplirá la de Zejariá!»',
        narration: '«Por eso río», dice Rabí Akiva. Uriá profetizó la ruina (Mijá 3:12); Zejariá profetizó el consuelo (8:4–5). El Maharshá señala que Yeshayahu 8:2 los empareja como testigos, de modo que al cumplirse las palabras de Uriá, las de Zejariá son seguras. Pero los Sabios también creían eso, y aun así lloraron. El Rebe de Lubavitch (Likutei Sijot vol. 19, Shabat Najamú; vol. 9, Vaetjanán III) añade por qué rió Rabí Akiva en ese mismo instante. La Escritura hizo depender la profecía de Zejariá de la de Uriá: «Tzión será arada como un campo». Nadie ara un campo para destruirlo: arar es el primer paso activo para sembrar una cosecha mucho mayor. Así pues, el Jurbán no es solo señal de un consuelo futuro: forma parte de la preparación del eterno Tercer Beit HaMikdash. De ahí el doble consuelo de Shabat Najamú: «¡Akiva, nijamtanu! ¡Akiva, nijamtanu!»',
      },
      akiva_shlishi_dawn: {
        title: 'Zejariá 8:4–5 cumplido al alba en el Tercer Beit HaMikdash',
        narration: 'Despunta la mañana sobre el Santuario de 500 × 500 amot de Yejezkel, y la promesa de Zejariá se alza ante nosotros: «ancianos y ancianas se sientan en las plazas abiertas, cada uno con su bastón en la mano por la mucha edad, y las plazas se llenan de niños y niñas jugando». Las familias suben descalzas mientras dos Kohanim tocan las Jatzotzrot de plata para recibir el alba, bajo la Casa de cien amot resplandeciente en oro y mármol.',
      },
      akiva_spring: {
        title: 'El manantial vivo fluye más allá del Portón Oriental',
        narration: 'Originado en Kodesh HaKodashim (Yomá 77b), el manantial de Yejezkel 47 brota bajo el umbral de la Casa (Yejezkel 47:1) y fluye junto al Altar para salir por el portón oriental, como explica Metzudat David. Más allá del portón —fuera de Har HaBayit, donde no puede plantarse árbol alguno (Devarim 16:21)— la corriente se ensancha en un río de sanación, y árboles frutales bordean ambas riberas, dando fruto nuevo cada mes y con sus hojas para sanación (Yejezkel 47:12). ¡Bimheirá beyameinu!',
      },
    },
  },
  esrog_nisuch: {
    title: 'Los etroguim de Sukot: Nisuj HaMayim',
    sourceBadge: 'Mishná Suká 4:9 · Suká 48b · Tosefta Suká 3:16',
    scenes: {
      esrog_water_gate: {
        title: 'Tres toques en la Puerta del Agua',
        narration: 'Una mañana de Sucot, un kohén trae tres log de agua del Shilóaj en un frasco de oro. En Sháar HaMáyim suenan las trompetas de plata, tekiá, teruá, tekiá. En Ezrat Israel lo reciben los peregrinos con el lulav en la derecha y el etrog en la izquierda.',
      },
      esrog_kevesh_ascent: {
        title: 'A la izquierda al subir la rampa',
        narration: 'Al subir por el sur, los kohanim suelen girar a la derecha. El agua y el vino son dos de las tres excepciones. Giran a la izquierda, hacia las copas de plata. La del oeste recibe el agua. La del este tiene una salida más ancha para el vino, más espeso. Así ambas se vacían a la vez.',
      },
      esrog_feet_pour: {
        title: 'El agua cae sobre sus pies',
        narration: 'El vino está listo. El kohén que lleva el agua es un saduceo. Rechaza la tradición de la libación del agua que Moshé recibió en el Sinaí. Se aparta de la copa occidental, baja el frasco de oro y vierte el agua sobre sus propios pies.',
      },
      esrog_pelted: {
        title: 'Una lluvia de etroguim',
        narration: 'Todo el pueblo le arroja sus etroguim. Ese día se mella un cuerno del altar. Rashí explica que lo dañaron las piedras lanzadas contra el kohén. La Guemará no precisa cuál fue. Aquí mostramos el del suroeste, junto a las copas.',
      },
      esrog_salt_horn: {
        title: 'Un terrón de sal en honor al altar',
        narration: 'El servicio se detiene. Una mella en la piedra en la que se enganche la uña invalida el altar. Tapan la mella con sal para que el altar luzca entero. El servicio solo podrá reanudarse tras repararlo con piedras enteras sin labrar.',
      },
      esrog_hagbah_yadecha: {
        title: '«¡Hagbah yadeja!» — ¡Alza la mano!',
        narration: 'Otro Sucot. El altar vuelve a estar entero. Desde aquel día el pueblo le pide al kohén que lleva el agua que alce la mano. Todos ven cómo el agua entra en la copa. Agua y vino terminan de bajar juntos a los Shitín. «Con alegría sacaréis agua».',
      },
    },
  },
  yehoyada_yoash: {
    title: 'Coronación del rey Yoash de siete años en la Azará',
    sourceBadge: 'Melajim II 11–12 · Divrei HaYamim II 22–24',
    scenes: {
      yoash_hidden: {
        title: 'Seis años oculto dentro de la Casa de Hashem',
        narration: 'Atalia ha exterminado a la familia real de Yehudá. Yehosheva, la esposa de Yehoyadá el Kóhen, salva a un solo bebé, Yoash, hijo de su hermano. Durante seis años lo ocultan en la Casa de Hashem. Rashi explica: en la cámara superior de Kódesh HaKodashim. El niño es el último de la casa de David.',
      },
      yoash_guards: {
        title: 'Las lanzas y escudos del rey David rodean la Azará',
        narration: 'En el séptimo año, Yehoyadá muestra a los oficiales al hijo del rey. En Shabat les entrega las lanzas y los escudos del rey David que se guardan en la Casa de Hashem. Los Leviim están de pie con las armas en la mano, desde el lado derecho de la Casa hasta el izquierdo, junto al Altar y a la Casa, alrededor del rey.',
      },
      yoash_crowned: {
        title: '«¡Yejí HaMélej!»: la corona y la Torá sobre Yoash',
        narration: 'Yehoyadá saca al hijo del rey, pone sobre él la corona y el Edut, la Torá, y lo unge. El pueblo aplaude y exclama: «¡Viva el rey!». Con siete años, Yoash está de pie junto a la columna, según la costumbre de los reyes, mientras suenan las trompetas y todo el pueblo se alegra.',
      },
      yoash_chest: {
        title: 'El arca de madera perforada junto al Altar',
        narration: 'Yoash quiere reparar la Casa que lo amparó, pero en el año veintitrés de su reinado sus grietas siguen abiertas. Yehoyadá toma un cofre, perfora un agujero en su tapa y lo coloca junto al Altar, a la derecha de quien entra en la Casa. El pueblo trae su plata con alegría, y con ella se paga a los artesanos que reparan la Casa.',
      },
    },
  },
  rabban_gamliel_shohevah: {
    title: 'Rabán Shimón ben Gamliel y las ocho antorchas',
    sourceBadge: 'Mishná Suká 5:1–4 · Suká 51a–53a',
    scenes: {
      shohevah_lamps: {
        title: 'Cuatro candelabros de oro de cincuenta amot iluminan Jerusalén',
        narration: 'Al terminar el primer día de Sucot bajan a Ezrat Nashim. Cada candelabro de oro mide cincuenta amot de alto, con cuatro copas de oro en la cima y cuatro escaleras. Cuatro jóvenes Kohanim suben con jarras que contienen en total ciento veinte log de aceite. Ningún patio de Jerusalén queda sin su luz.',
      },
      shohevah_torches: {
        title: 'Ocho antorchas llameantes sin tocarse nunca entre sí',
        narration: 'Hombres piadosos y hombres de acción bailan con antorchas en las manos y cantan alabanzas a Hashem. Rabán Shimón ben Gamliel toma ocho antorchas encendidas. Lanza una y atrapa otra, y ninguna toca a las demás. Al postrarse apoya los dos pulgares en el suelo, se inclina, besa el piso y se levanta. Eso se llama kidá.',
      },
      shohevah_steps: {
        title: 'Los quince Shir HaMaalot en los escalones semicirculares',
        narration: 'Los Leviim están de pie sobre los quince escalones que bajan de Ezrat Israel a Ezrat Nashim. Corresponden a los quince Cánticos de las Subidas de Tehilim. Con arpas, liras, címbalos e instrumentos sin número cantan toda la noche, y entre ellos hay Kohanim con las trompetas.',
      },
      shohevah_dawn: {
        title: '«¡Nuestros ojos están puestos en Hashem!»: trompetas del alba en el Portón Oriental',
        narration: 'Cuando canta el gallo, dos Kohanim en la puerta superior tocan Tekiá, Teruá, Tekiá. Tocan de nuevo en el décimo escalón y otra vez en el patio, y siguen hasta la puerta que da al este. Allí se vuelven hacia el oeste y dicen: «Nuestros padres, en este lugar, daban la espalda al Heijal. Pero nosotros somos de Hashem, y hacia Hashem están nuestros ojos».',
      },
    },
  },
  chanukah_menorah: {
    title: 'Los Jashmonaim purifican el Templo y el milagro del aceite',
    sourceBadge: 'Midot 1:6, 3:4 · Avodá Zará 52b · Shabat 21b · Menajot 28b',
    scenes: {
      chashmonaim_stone_council: {
        title: '¿Qué hacer con las piedras?',
        narration: 'Los reyes griegos han profanado las piedras del Mizbeaj. Los Jashmonaím se preguntan cómo proceder. Si las rompen, ya no serán piedras íntegras como exige la Torá para el Mizbeaj. Si las tallan, se alzará hierro sobre ellas, cosa que la Torá prohíbe. Y las piedras que sirvieron a Hashem tampoco deben destinarse a un uso profano.',
      },
      chashmonaim_moked_storage: {
        title: 'Guardadas en la cámara nororiental',
        narration: 'Beit HaMoked cuenta con cuatro pequeñas cámaras. En la cámara nororiental depositan los Jashmonaím las piedras del Mizbeaj con honor y cuidado. Meguilat Taanit menciona asimismo piedras guardadas hasta que venga Eliyahu y testifique si son tamé o tahor. (El modelo de Ezra no construye Beit HaMoked, pues su lugar en aquella época no está registrado. La cámara que se ve aquí es un decorado.)',
      },
      chashmonaim_new_whole_stones: {
        title: 'Piedras íntegras, sin contacto con hierro',
        narration: 'Se extraen nuevas piedras de tierra profunda e intacta. Los Kohanim revisan cada una, pues una mella o el roce del hierro la invalida. La Mishná explica: el hierro fue creado para acortar la vida humana y el Mizbeaj para alargarla; no debe alzarse lo que acorta sobre lo que alarga.',
      },
      chashmonaim_whitewash_tamid: {
        title: 'Blanqueado con cal y listo para el Tamid',
        narration: 'Los Jashmonaím entran al patio del Santuario, edifican el Mizbeaj y lo blanquean con cal. La Mishná enseña que no se puede emplear llana de hierro para ello, a fin de que el hierro no toque ninguna piedra ni la invalide; se usa un paño en su lugar. Ahora el Mizbeaj está puro y el Tamid matutino vuelve a ofrecerse sobre él.',
      },
      chanukah_cruse: {
        title: 'Siete espetones de hierro y una vasija con el sello del Kóhen Gadol',
        narration: 'La Menorá de oro ya no está. Los Jashmonaim hacen una con siete varas de hierro recubiertas de estaño. Buscan aceite en el Heijal, y todo ha sido tocado por los griegos. Entonces encuentran una sola vasija que aún lleva el sello del Kóhen Gadol.',
      },
      chanukah_kindling: {
        title: 'Aceite para un día arde milagrosamente durante ocho',
        narration: 'La vasija tiene aceite para un solo día. Un Kóhen lo vierte en las siete lámparas y las enciende, y ocurre un milagro. Las lámparas arden durante ocho días.',
      },
      chanukah_hallel: {
        title: 'Ocho días de Halel y gratitud para todas las generaciones',
        narration: 'En esos ocho días se prensa aceite nuevo y puro. En la Azará, los Kohanim, los Leviim y todo Israel cantan Halel y dan gracias a Hashem. Al año siguiente los Sabios fijan esos ocho días como días de Halel y agradecimiento, para todas las generaciones.',
      },
    },
  },
};

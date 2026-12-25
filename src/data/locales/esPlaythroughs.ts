/**
 * Paquete de idioma español (es) para los 8 mini recorridos interactivos,
 * etiquetas breves de época, guía y candidatos de inspección del cordero,
 * artículos de la cesta de Bikkurim, interacciones por paso e interfaz.
 *
 * Tratamiento formal («usted»), terminología halájica consistente y convención
 * reverente: siempre «Hashem», «Di-s» o «el Eterno».
 */
import type { MinigameText } from '../playthroughMinigameText';
import type {
  LocaleBystanderDirections,
  LocaleBystanderEntry,
  LocalePlaythroughOverlay,
  LocalePlaythroughPack,
  LocalePlaythroughUi,
} from './types';

export const ES_PLAYTHROUGHS: Readonly<Record<string, LocalePlaythroughOverlay>> = {
  oleh_regel_pesach: {
    title: 'Olé Régel en Érev Pésaj',
    subtitle: 'Recorra desde las colinas de Jerusalén hasta la Azará colmada con el Korbán Pésaj de su jaburá',
    roleBadge: 'Olé Régel',
    completionTitle: '¡Jag Pésaj Kasher veSameaj!',
    completionSummary: 'Inspeccionó un cordero de Pésaj sin tacha, ascendió por las Puertas de Juldá, adquirió su sello de Nesajim, permaneció en la Azará mientras los Leviím cantaban el Halel y llevó su Korbán Pésaj asado de regreso a su jaburá en Jerusalén.',
    steps: {
      pesach_acquire: {
        location: 'Mercado de Ofel bajo el Muro Sur',
        title: 'Adquirir el Korbán Pésaj',
        narrative: 'Es 14 de Nisán. Decenas de miles de peregrinos llenan la calzada de Ofel al pie del Muro Sur de Herodes, de 45 metros de altura. Antes de ascender, debe seleccionar un Korbán Pésaj válido para su jaburá.',
        prompt: '¿Qué animal adquiere para su Korbán Pésaj?',
        choices: {
          lamb_valid: {
            label: 'Un cordero macho sin defecto en su primer año',
            feedback: '¡Kashrut confirmada! Un Korbán Pésaj debe ser un cordero o cabrito macho dentro de su primer año, libre de todo defecto (mum).',
            badge: 'Korbán Pésaj',
          },
          ram_two_years: {
            label: 'Un carnero adulto de dos años',
            feedback: '¡Inválido para Pésaj! Una vez que una oveja supera su primer año (365 días), se considera un ayil y no puede ofrecerse como Korbán Pésaj.',
          },
          eyelid_nick: {
            label: 'Un cordero de un año con un diminuto corte en el párpado',
            feedback: '¡Descalificado (Báal Mum)! Incluso una leve hendidura en el párpado invalida al animal para el Altar; los Kohanim inspeccionan cada korbán durante 4 días.',
          },
        },
      },
      pesach_chuldah: {
        location: 'Escalinatas del Sur y Puerta Doble de Juldá',
        title: 'Purificación y ascenso por Shaarei Juldá',
        narrative: 'Usted se encuentra en las escalinatas alternadas anchas y estrechas del Sur, frente a la imponente Puerta Doble. Varias mikvaot bordean la explanada inferior.',
        prompt: '¿Cómo se prepara e ingresa a Har HaBayit?',
        choices: {
          enter_right_clean: {
            label: 'Sumergirse en la mikvé, quitarse el calzado y la bolsa del dinero, e ingresar por la puerta derecha',
            feedback: '¡Exactamente según la halajá! No se puede ingresar a Har HaBayit con bastón, zapatos, bolsa de dinero ni polvo en los pies; y todo el que entra gira a la derecha (excepto los dolientes y los excomulgados, que rodean por la izquierda para que todos puedan consolarlos).',
            badge: 'Ingresó Tahor',
          },
          shortcut_left: {
            label: 'Mantener las sandalias de viaje y tomar el túnel izquierdo, más corto',
            feedback: '¡No está permitido! El calzado y los atajos (kapandaria) están prohibidos en Har HaBayit, y el camino izquierdo se reserva para los dolientes que reciben consuelo.',
          },
        },
      },
      pesach_chosamos: {
        location: 'Explanada de Har HaBayit y Pórtico Real',
        title: 'Majatzit HaShékel y fichas de Nesajim',
        narrative: 'Al emerger del pasaje abovedado de Juldá hacia la explanada soleada, pasa junto a los cambistas y se acerca al oficial encargado de los Josamot (sellos de Nesajim) para su ofrenda acompañante de Jaguigá.',
        prompt: '¿Cómo obtiene el vino, la harina y el aceite para sus Nesajim?',
        choices: {
          buy_seal: {
            label: 'Pagar al tesorero por un sello estampado (Josam) y luego canjearlo con el encargado de las libaciones',
            feedback: '¡Correcto! Yojanán ben Pinjás emitía cuatro sellos estampados (Éguel, Zajar, Guedí, Joté) que los peregrinos canjeaban con Ajiyah por harina, aceite y vino medidos con exactitud.',
            badge: 'Sello de Nesajim',
          },
          bring_jugs: {
            label: 'Traer cántaros de vino sin inspeccionar directamente desde su ciudad',
            feedback: '¡Arriesgado! Los Nesajim del Templo exigen estricta tahará y medidas exactas del Santuario; el sistema de Josamot garantizaba libaciones puras y validadas para cada peregrino.',
          },
        },
      },
      pesach_azarah: {
        location: 'Dentro de la Azará ante el Mizbéaj',
        title: 'Los tres turnos (Shalosh Kitot) y el Halel',
        narrative: '¡El Tamid de la tarde ya se ha ofrecido temprano! La Azará se llena con el primer turno, las grandes puertas de bronce se cierran con llave, las trompetas de plata suenan Tekiá–Teruá–Tekiá y los Leviím comienzan a cantar el Halel mientras filas de Kohanim se alinean sosteniendo mizrakim de plata y de oro.',
        prompt: '¿Por qué tienen fondo puntiagudo los mizrakim (cuencos de sangre) de los Kohanim?',
        choices: {
          pointed_bottom: {
            label: 'Para que ningún Kóhen pueda apoyar un cuenco y permitir que la sangre se coagule',
            feedback: '¡Precisamente! Los Kohanim se pasan cada mizrak puntiagudo de mano en mano directamente hasta el Altar, reciben uno vacío de vuelta y arrojan la sangre contra el Yesod en una cadena ininterrumpida.',
            badge: 'Halel en la Azará',
          },
          faster_stack: {
            label: 'Para poder apilarlos ordenadamente sobre las mesas de mármol',
            feedback: '¡Todo lo contrario! El fondo puntiagudo impide deliberadamente apoyarlos en mesas o en el pavimento para que la sangre permanezca líquida hasta ser arrojada sobre la base del Altar.',
          },
        },
      },
      pesach_chaburah: {
        location: 'Saliendo de Har HaBayit al crepúsculo',
        title: 'Llevar el Pésaj a su jaburá',
        narrative: 'El atardecer dorado desciende sobre Jerusalén mientras miles de peregrinos salen con sus corderos de Pésaj despellejados sobre los hombros, rumbo a los hornos de barro en los patios de la Ciudad Alta y la Ciudad Baja, para asar el Pésaj y comerlo con Matzá y Maror.',
        prompt: '¿Cómo debe prepararse el Korbán Pésaj esta noche?',
        choices: {
          roast_pomegranate: {
            label: 'Asado entero en un asador de madera de granado, sin quebrar ningún hueso',
            feedback: '¡Completado! Asado entero en un asador de granado (que no desprende humedad), comido dentro de los muros de Jerusalén con Matzá y Maror antes de la medianoche.',
            badge: 'Séder en Yerushalayim',
          },
          boil_pot: {
            label: 'Hervido suavemente en un caldero de cobre con hierbas',
            feedback: '¡Prohibido! «Al tojlu mimenu na u’vashel mevushal bamayim, ki im tzli esh»: solo puede asarse sobre fuego abierto, nunca hervirse en agua.',
          },
        },
      },
    },
  },

  kohen_morning_payis: {
    title: 'Kóhen de guardia: El Payis matutino',
    subtitle: 'Ingrese al turno del alba de los Kohanim, desde el primer Payis y el Kiyor hasta el Altar Dorado del Incienso',
    roleBadge: 'Kóhen de guardia',
    completionTitle: '¡Avodá matutina completada!',
    completionSummary: 'Usted ganó el primer Payis, santificó sus manos y sus pies en el Kiyor, tomó la Majtá de plata por la rampa para Terumat HaDeshen, ofreció el Ketoret único en la vida dentro del Heijal dorado y bendijo a Israel desde los escalones del Ulam.',
    steps: {
      kohen_payis: {
        location: 'Azará, junto a Lishkat HaGazit',
        title: 'El primer Payis en Lishkat HaGazit',
        narrative: 'Antes de que la primera luz toque Har HaZeitim, el Memuné llama a la puerta de la cámara e indica a los Kohanim que se sumerjan. Los Kohanim ya sumergidos se reúnen junto a Lishkat HaGazit formando un círculo para echar el primer Payis de Terumat HaDeshen. El Memuné retira el turbante de un Kóhen para marcar el inicio y anuncia un número elevado.',
        prompt: '¿Cómo participan los Kohanim en el conteo del Payis?',
        choices: {
          extend_one_finger: {
            label: 'Extender un dedo (nunca se cuenta a las personas directamente)',
            feedback: '¡Usted ganó el Payis! Como está prohibido contar directamente a los judíos, cada Kóhen extiende un dedo. Antes de tomar la pala de plata (majtá) y ascender la rampa, debe acudir primero al Kiyor y santificar sus manos y sus pies.',
            badge: 'Terumat HaDeshen',
          },
          two_fingers: {
            label: 'Extender dos dedos para duplicar sus posibilidades de ganar',
            feedback: '¡Solo un dedo! Aunque un Kóhen enfermo podría mostrar dos dedos, solo se cuenta uno para que nadie manipule el sorteo sagrado.',
          },
        },
      },
      kohen_kiyor: {
        location: 'Entre el Ulam y el Mizbéaj',
        title: 'Santificación de manos y pies en el Kiyor',
        narrative: 'El Payis recayó en usted. Vestido con sus cuatro Bigdei Kehuná blancos de lino, se apresura hacia el Kiyor de cobre elevado de su cisterna mediante la rueda de Ben Katín (Mujní). Solo después de santificar sus manos y sus pies podrá tomar la Majtá de plata y subir la rampa para Terumat HaDeshen.',
        prompt: '¿Cómo santifica un Kóhen sus manos y sus pies en el Kiyor?',
        choices: {
          right_hand_right_foot: {
            label: 'Colocar la mano derecha sobre el pie derecho y la mano izquierda sobre el pie izquierdo simultáneamente bajo el caño',
            feedback: '¡Exacto según la Mishná y la Guemará! Al lavar la mano derecha con el pie derecho y la mano izquierda con el pie izquierdo juntos bajo los caños que fluyen, manos y pies quedan santificados en un solo acto continuo. Ahora usted toma la pala de plata (majtá) y sube la rampa para Terumat HaDeshen.',
            badge: 'Kidush Yadayim',
          },
          sit_wash: {
            label: 'Sentarse en un banco de mármol y sumergir las manos directamente en la pileta',
            feedback: '¡Inválido! La Avodá y la santificación deben realizarse de pie, con el agua que fluye de los caños del Kiyor; nunca sentado ni sumergiendo directamente las manos en la pileta.',
          },
        },
      },
      kohen_tamid: {
        location: 'Bein HaUlam veLaMizbéaj',
        title: 'El sol matutino y la apertura de la Gran Puerta',
        narrative: 'El vigía exclama desde el techo: «¡Barkai!» («¡Ya resplandece el alba!»). «¿Ha llegado hasta Jevrón?» «¡Sí!» De inmediato, los Kohanim acuden a abrir la imponente Gran Puerta del Heijal, cuyo resonante chirrido puede oírse hasta Jericó.',
        prompt: '¿Qué momento exacto da la señal al shojet para degollar el Tamid matutino?',
        choices: {
          gate_sound: {
            label: 'El instante en que se abre la Gran Puerta del Heijal',
            feedback: '¡Exacto según la Mishná! El shojet aguarda listo junto a las argollas al norte del Mizbéaj y no degüella hasta oír abrirse la Gran Puerta del Heijal.',
            badge: 'Tamid shel Shajar',
          },
          midnight_slaughter: {
            label: 'A medianoche, antes de que el vigía revise el cielo oriental',
            feedback: '¡Demasiado pronto! Todo Tamid degollado antes del verdadero amanecer («Heír pnei kol hamizraj») queda invalidado.',
          },
        },
      },
      kohen_ketores: {
        location: 'Dentro del Heijal dorado ante el Mizbéaj HaZahav',
        title: 'Jadashim laKetoret: ¡una vez en la vida!',
        narrative: 'El Memuné proclama: «¡Jadashim laKetoret bo’u ve’hafisu!» Solo los Kohanim que nunca antes han ofrecido el Ketoret pueden entrar al tercer Payis, pues ofrecerlo trae bendición y prosperidad. ¡Usted gana! Ahora se encuentra dentro del Heijal dorado sosteniendo el rebosante bazaj de oro.',
        prompt: '¿Qué debe suceder justo antes de verter el Ketoret sobre las brasas doradas?',
        choices: {
          wait_haktiru: {
            label: 'Todos despejan Bein HaUlam veLaMizbéaj; esperar el llamado del Memuné: «¡Haktiru!»',
            feedback: '¡Sublime! De pie completamente a solas dentro del Heijal dorado mientras el silencio envuelve la Azará, escucha «¡Haktiru!», vierte las once especias fragantes sobre las brasas encendidas, se inclina y sale lentamente.',
            badge: 'Ketoret HaSamim',
          },
          offer_with_crowd: {
            label: 'Invitar a los demás Kohanim al Heijal para observar de cerca',
            feedback: '¡No está permitido! Durante el Ketoret, todos los Kohanim deben retirarse incluso de Bein HaUlam veLaMizbéaj («Vejol adam lo yihyé b’Óhel Moed»).',
          },
        },
      },
      kohen_birkas: {
        location: 'Los doce escalones del Ulam',
        title: 'Birkat Kohanim y Shir shel Yom',
        narrative: 'Al salir a los amplios escalones del Ulam junto a sus hermanos Kohanim, eleva sus manos sobre la congregación inclinada en la Azará mientras los Leviím preparan sus arpas, liras y platillos en el Duján.',
        prompt: '¿Cómo se pronuncia Birkat Kohanim en el Beit HaMikdash?',
        choices: {
          shem_meforash_one: {
            label: 'Como una sola bendición continua con el Nombre explícito (Shem HaMeforash) y las manos alzadas sobre la cabeza',
            feedback: '¡Sí! En el Mikdash los Kohanim alzan las manos sobre sus cabezas, y pronuncian una sola bendición. La Mishná describe el Nombre tal como está escrito. Después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban (Yomá 39b). El pueblo responde «Baruj Shem Kevod Maljutó leOlam vaEd» (Rashi, Sotá 40b), o «Baruj Hashem Elokim Elokei Yisrael min haolam vead haolam» (Rambam, Tefilá 14:9).',
            badge: 'Birkat Kohanim',
          },
          three_blessings_amen: {
            label: 'Dividida en tres versículos separados con Amén tras cada uno y las manos a la altura de los hombros',
            feedback: '¡Esa es la práctica fuera del Templo (b’mediná)! Dentro del Beit HaMikdash es una bendición ininterrumpida con las manos elevadas sobre la cabeza; la Mishná describe el Nombre tal como está escrito, aunque después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban (Yomá 39b).',
          },
        },
      },
    },
  },

  bikkurim_shavuos: {
    title: 'Ofrendar Bikkurim en Shavuot',
    subtitle: 'Marche detrás del buey dorado y las flautas hacia Jerusalén para presentar sus primicias en el Mizbéaj',
    roleBadge: 'Peregrino de Bikkurim',
    completionTitle: '¡Bikkurim aceptados con alegría!',
    completionSummary: 'Usted reunió las Siete Especies de Éretz Yisrael, marchó con música hacia Jerusalén, alzó su cesta sobre el hombro en Har HaBayit, la meció junto con el Kóhen y recitó Aramí Oved Aví ante Hashem.',
    steps: {
      bikkurim_species: {
        location: 'Acercándose a Jerusalén desde el sur',
        title: 'Preparar su cesta de Bikkurim',
        narrative: 'Cuando maduró el primer higo, racimo de uvas o granada en su huerto, usted ató un junco a su alrededor declarando: «¡Haré eilu bikkurim!» Ahora acomoda su cesta para el ascenso a Jerusalén.',
        prompt: '¿Qué frutos son válidos para la mitzvá de Bikkurim?',
        choices: {
          seven_species: {
            label: 'Estrictamente las Siete Especies de Éretz Yisrael (trigo, cebada, uvas, higos, granadas, aceitunas y dátiles)',
            feedback: '¡Correcto! Los Bikkurim se traen exclusivamente de las Siete Especies, y lo preferible es llevar cada especie en un recipiente separado. Cuando comparten una misma cesta, se disponen en capas: cebada abajo, luego trigo, aceitunas, dátiles, granadas e higos arriba, rodeados por racimos de uvas por fuera.',
            badge: 'Cesta de las Siete Especies',
          },
          apples_melons: {
            label: 'Manzanas dulces, melones y almendras del huerto del valle',
            feedback: '¡No son válidos para Bikkurim! Solo las Siete Especies enumeradas en Devarim 8:8 califican para la mitzvá de Bikkurim.',
          },
        },
      },
      bikkurim_procession: {
        location: 'Ingresando a Jerusalén bajo el Muro Sur',
        title: 'La procesión de la flauta y el buey dorado',
        narrative: 'El buey camina al frente de la procesión de su localidad con los cuernos recubiertos de oro y una corona de ramas de olivo sobre la cabeza, mientras una flauta toca todo el trayecto hasta Har HaBayit. Los artesanos de Jerusalén se detienen en sus puertas.',
        prompt: '¿Cómo saludan los artesanos de Jerusalén a los peregrinos de Bikkurim?',
        choices: {
          artisans_rise: {
            label: 'Interrumpen su labor, se ponen de pie en señal de honor y exclaman: «¡Hermanos nuestros, bienvenidos en paz!»',
            feedback: '¡Qué amada es una mitzvá en su hora! Aunque normalmente los artesanos están exentos de levantarse incluso ante sabios de la Torá mientras trabajan, se ponen de pie para honrar a quienes traen Bikkurim.',
            badge: 'Bienvenida en Jerusalén',
          },
          remain_seated: {
            label: 'Permanecen sentados en sus bancos para no interrumpir el trabajo',
            feedback: 'No: la Mishná se maravilla de que todos los artesanos de Jerusalén se levanten de su oficio para recibir con alegría la procesión de Bikkurim.',
          },
        },
      },
      bikkurim_shoulder: {
        location: 'Cruzando Har HaBayit hacia la Azará',
        title: 'Alzar la cesta sobre su hombro',
        narrative: 'Usted pisa Har HaBayit mismo, y el monumental Santuario de mármol de 100 amot se eleva frente a usted. La flauta sonó ante usted hasta llegar a Har HaBayit. Aquí se detiene (Bikurim 3:4), y cada persona lleva su propia cesta hasta la Azará.',
        prompt: '¿Quién lleva la cesta de Bikkurim a través de Har HaBayit?',
        choices: {
          own_shoulder: {
            label: 'Usted la alza sobre su propio hombro, tal como hizo incluso el rey Agripas',
            feedback: '¡Qué humildad y majestad! Incluso el rey Agripas levantaba la cesta sobre su propio hombro y entraba a la Azará mientras los Leviím cantaban: «¡Aromimjá Hashem ki dilisani!»',
            badge: 'Honor del rey Agripas',
          },
          hand_to_servant: {
            label: 'Entregársela a un porteador levita en la puerta exterior',
            feedback: '¡No! Todo israelita —desde el humilde agricultor hasta el propio rey— carga su propia cesta sobre el hombro desde Har HaBayit hasta el interior de la Azará.',
          },
        },
      },
      bikkurim_tenufah: {
        location: 'Esquina suroeste del Mizbéaj',
        title: 'Tenufá y recitación de Aramí Oved Aví',
        narrative: 'De pie junto al gran Mizbéaj, el Kóhen coloca sus manos debajo de las suyas mientras usted sostiene el borde de la cesta. Juntos la mecen (tenufá) en todas direcciones mientras recita el agradecimiento de la historia judía.',
        prompt: '¿Dónde deja su cesta después de terminar Mikrá Bikkurim?',
        choices: {
          place_beside_altar: {
            label: 'Dejarla junto al lado suroeste del Mizbéaj, inclinarse (hishtajavayá) y pernoctar en Jerusalén',
            feedback: '¡Completado! Usted apoya la cesta junto al Altar, se inclina ante Hashem y cumple la mitzvá de Liná (permanecer en Jerusalén esa noche antes de regresar a casa a la mañana siguiente).',
            badge: 'Mikrá Bikkurim',
          },
          leave_immediately: {
            label: 'Llevarse la fruta de regreso a casa de inmediato',
            feedback: 'No: los Bikkurim son uno de los 24 regalos sacerdotales que los Kohanim del turno comen en tahará en Jerusalén, y el peregrino debe pasar la noche allí (Liná).',
          },
        },
      },
    },
  },

  yom_kippur_kohen_gadol: {
    title: 'Yom Kipur: Tras los pasos del Kóhen Gadol',
    subtitle: 'Viva el temor reverente del día más sagrado en el lugar más sagrado de la tierra',
    roleBadge: 'Kóhen Gadol',
    completionTitle: 'Expiación sellada: «¡Dichoso el ojo que vio todo esto!»',
    completionSummary: 'Usted se sumergió y se vistió con los puros Bigdei Laván blancos, se confesó sobre su toro, extrajo los Goralot de oro, ingresó a solas al Kodesh HaKodashim con la nube del Ketoret sobre la Even HaShtiyah y salió para contemplar el hilo carmesí volverse blanco como la nieve.',
    steps: {
      yk_bigdei_lavan: {
        location: 'Bein HaUlam veLaMizbéaj',
        title: 'De los Bigdei Zahav al lino blanco puro',
        narrative: 'El Tamid matutino ha concluido. Antes de traer los dos machos cabríos, usted se sumerge tras una cortina de lino y se quita las ocho vestiduras reales de oro —incluso el Joshen y el Tzitz—, vistiéndose únicamente con los cuatro sencillos Bigdei Laván de lino blanco. Luego apoya ambas manos sobre su toro y pronuncia el primer Viduy por usted y su casa.',
        prompt: '¿Por qué el Kóhen Gadol NUNCA lleva oro dentro del Kodesh HaKodashim?',
        choices: {
          no_prosecutor: {
            label: '«Ein kateigor na’asé saneigor»: el oro recuerda el Becerro de Oro y no puede servir de defensor adentro',
            feedback: '¡Verdad profunda! Dentro del Kodesh HaKodashim el Kóhen Gadol comparece como un servidor humilde en puro lino blanco, sin portar jamás oro que pueda evocar el pecado del Becerro de Oro.',
            badge: 'Bigdei Laván',
          },
          too_heavy: {
            label: 'Simplemente porque las vestiduras de oro pesan demasiado para caminar',
            feedback: '¡El Kóhen Gadol viste los Bigdei Zahav todo el día en los servicios exteriores! Dentro del Lugar Santísimo la razón es específicamente que «un fiscal (el oro) no puede convertirse en defensor».',
          },
        },
      },
      yk_goralos: {
        location: 'Oriente de la Azará, cerca de Sháar Nikanor',
        title: 'Extraer las dos suertes de oro (Goralot)',
        narrative: 'Ahora, con su lino blanco y tras el primer Viduy, dos machos cabríos idénticos se encuentran frente a usted: uno a su derecha y otro a su izquierda. Agita la urna de madera (Kalpí) y sumerge ambas manos a la vez para extraer las dos suertes de oro: «LaHashem» y «LaAzazel».',
        prompt: 'Cuando la suerte «LaHashem» sale en su mano derecha, ¿qué anuncia el Segán?',
        choices: {
          raise_right_hand: {
            label: '«¡Mi señor Kóhen Gadol, alce en alto su mano derecha!»: un alegre augurio para Israel',
            feedback: '¡Un augurio prodigioso! Durante los 40 años de Shimón HaTzaddik, la suerte «LaHashem» salió milagrosamente en la mano derecha todos y cada uno de los años.',
            badge: 'Goral LaHashem',
          },
          whisper_silently: {
            label: 'Mantener el resultado en secreto hasta el atardecer',
            feedback: '¡No! El Kóhen Gadol coloca las suertes sobre las cabezas de los machos cabríos, proclama en voz alta «¡LaHashem Jatat!» y todos los Kohanim y el pueblo se postran.',
          },
        },
      },
      yk_devir: {
        location: 'Dentro del Kodesh HaKodashim ante la Even HaShtiyah',
        title: 'Ingresar al Kodesh HaKodashim',
        narrative: 'Sosteniendo la pala dorada de brasas encendidas en su mano derecha y el cucharón de Ketoret doblemente molido en la izquierda, cruza entre las dos cortinas Parojet hacia la silenciosa cámara donde reposa la Even HaShtiyah.',
        prompt: '¿Cómo sale del Kodesh HaKodashim una vez que la cámara se llena con la nube de incienso?',
        choices: {
          back_out_short_prayer: {
            label: 'Retroceder mirando hacia lo Santo y luego elevar una breve plegaria en el Heijal para que Israel no se atemorice',
            feedback: '¡Reverencia sobrecogedora! Retrocede sin dar la espalda a la Shejiná, se detiene brevemente en el Heijal exterior para rogar por un año de lluvia, rocío y paz, y sale sano y salvo.',
            badge: 'Lifnei veLifnim',
          },
          long_prayer_inside: {
            label: 'Permanecer dentro del Kodesh HaKodashim durante una hora orando extensamente',
            feedback: '¡Jamás! La Mishná advierte que NO debe prolongar su plegaria para que la nación expectante afuera no tema que haya fallecido dentro del Lugar Santísimo.',
          },
        },
      },
      yk_crimson_wool: {
        location: 'Ante el imponente portal del Ulam',
        title: 'El hilo carmesí se vuelve blanco como la nieve',
        narrative: 'Al llegar al Templo la noticia de que el macho cabrío de Azazel alcanzó el despeñadero del desierto, todas las miradas se elevan hacia la tira de lana carmesí atada a la entrada del Ulam: ¡y en un instante prodigioso se vuelve blanca pura!',
        prompt: '¿Qué versículo de Yeshayahu se cumple ante los ojos de la nación?',
        choices: {
          yeshayahu_white: {
            label: '«Aunque vuestros pecados fueren como la grana, como la nieve serán emblanquecidos» (Yeshayahu 1:18)',
            feedback: '¡Expiación sellada! Con su propia ropa sale usted en paz, y el pueblo lo acompaña a su casa. Hace una fiesta para sus amigos, porque salió en paz del Santuario.',
            badge: 'Kapará sellada',
          },
          no_sign: {
            label: 'El hilo permanece sin cambios como un estandarte puramente decorativo',
            feedback: 'No: su blanqueamiento milagroso era la señal abierta del perdón de Di-s descrita en Yomá 6:8.',
          },
        },
      },
    },
  },

  sukkos_simchas_beis_hashoevah: {
    title: 'Sucot: Extracción del agua y danza de las antorchas',
    subtitle: 'Extraiga agua viva del manantial de Shiloaj, vierta Nisuj HaMayim y celebre bajo lámparas doradas de 50 amot',
    roleBadge: 'Kóhen del agua de Sucot',
    completionTitle: '¡Auténtica Simjat Beit HaShoevá!',
    completionSummary: 'Usted extrajo tres luguín de agua del manantial de Shiloaj en el frasco dorado, entró por Sháar HaMayim entre triples toques de trompeta, presenció Nisuj HaMayim en la esquina suroeste y danzó bajo los resplandecientes candelabros dorados de Ezrat Nashim.',
    steps: {
      sukkos_shiloach: {
        location: 'Valle meridional descendiendo hacia Shiloaj',
        title: 'Extraer agua del manantial de Shiloaj',
        narrative: 'Al alba en Sucot, una alegre multitud desciende hacia el sur desde el Templo por la ladera de la Ciudad de David hasta el manantial vivo de Shiloaj, portando un brillante frasco dorado (tzelojit shel zahav).',
        prompt: '¿Cuánta agua viva contiene el frasco dorado?',
        choices: {
          three_luggin: {
            label: 'Tres luguín (aprox. 1 litro), extraídos directamente del manantial corriente de Shiloaj',
            feedback: '¡Exacto según la Mishná! Un frasco dorado con capacidad de tres luguín se llena en Shiloaj y se lleva en triunfo hasta el Templo.',
            badge: 'Frasco dorado de Shiloaj',
          },
          rainwater_cistern: {
            label: 'Agua de lluvia almacenada en una cisterna del patio',
            feedback: '¡No! La alegría especial de Nisuj HaMayim en Sucot extrae agua viva y fresca específicamente del manantial de Shiloaj bajo Jerusalén.',
          },
        },
      },
      sukkos_water_gate: {
        location: 'Muro Sur de la Azará — Sháar HaMayim',
        title: 'Ingresar a Sháar HaMayim al son de las trompetas',
        narrative: 'Cuando el frasco dorado llega a Sháar HaMayim en el lado sur de la Azará, los Kohanim alzan sus trompetas de plata y tocan: ¡Tekiá–Teruá–Tekiá!',
        prompt: '¿Qué versículo da nombre a Simjat Beit HaShoevá?',
        choices: {
          ushavtem_mayim: {
            label: '«Ush’avtem mayim besasón mi’ma’ainei hayeshuá»: ¡extraer Rúaj HaKodesh con alegría!',
            feedback: '¡Sí! El Yerushalmi explica que de la alegría trascendente de esta extracción del agua, los justos absorbían el propio Rúaj HaKodesh.',
            badge: 'Sháar HaMayim',
          },
          water_washing: {
            label: 'Se refiere únicamente a lavar el piso del patio',
            feedback: '¡Mucho más profundo! Recibe su nombre por extraer el agua de la libación de Sucot con suprema alegría: «¡Ush’avtem mayim besasón!»',
          },
        },
      },
      sukkos_nisuch: {
        location: 'Cima del gran Mizbéaj',
        title: 'Nisuj HaMayim en el cuerno suroeste',
        narrative: 'Usted sube la rampa y gira a la izquierda hacia la esquina suroeste del Mizbéaj, donde se encuentran dos relucientes cuencos de plata (sefalim): el oriental para el vino y el occidental (con un pico más estrecho para que ambos terminen al unísono) para el agua.',
        prompt: '¿Qué exclama la multitud en la Azará al Kóhen que vierte el agua?',
        choices: {
          hagbah_yadecha: {
            label: '«¡Hagbah yadejá!» («¡Alce bien la mano!»), para que todos vean que el agua entra en el cuenco de plata',
            feedback: '¡Exacto según la Mishná! En una ocasión un saduceo vertió el agua sobre sus pies y el pueblo le arrojó sus etroguim; desde entonces, todo Kóhen alza bien las manos a la vista de todos.',
            badge: 'Nisuj HaMayim',
          },
          pour_in_secret: {
            label: 'Verterla en silencio detrás de una cortina fuera de la vista',
            feedback: '¡Todo lo contrario! Porque Nisuj HaMayim es una tradición oral de la Torá (Halajá leMoshé miSinai), se vertía públicamente con las manos en alto.',
          },
        },
      },
      sukkos_torchlight: {
        location: 'Ezrat Nashim y los 15 escalones semicirculares',
        title: 'Vigilia nocturna de antorchas bajo las Menorot de 50 amot',
        narrative: 'Cae la noche, pero cada patio de Jerusalén brilla como el mediodía por los candelabros dorados de 50 amot que arden en la Ezrat Nashim. La Mishná da a cada candelabro cuatro cuencos de oro y cuatro escaleras. No dice cuántos candelabros había, y el modelo muestra cuatro. Jasidim hacen malabares con ocho antorchas encendidas mientras incontables instrumentos levíticos resuenan desde los 15 escalones.',
        prompt: '¿Qué declararon nuestros Sabios acerca de Simjat Beit HaShoevá?',
        choices: {
          never_saw_joy: {
            label: '«¡Quien nunca ha visto Simjat Beit HaShoevá, nunca ha visto verdadera alegría en su vida!»',
            feedback: '¡Jag Sameaj! Desde el anochecer hasta el alba continuaron las danzas, las antorchas y el Shir HaMaalot, hasta que los dos Kohanim tocaron las trompetas en la Puerta Superior al despuntar el día sobre Har HaZeitim.',
            badge: 'Simjat Beit HaShoevá',
          },
          ended_at_dusk: {
            label: 'Fue una breve ceremonia de 10 minutos justo después de la puesta del sol',
            feedback: '¡En absoluto! «Lo ra’inu sheiná b’eineinu»: celebraban con júbilo toda la noche sin dormir hasta el Tamid matutino.',
          },
        },
      },
    },
  },

  levi_duchan_watch: {
    title: 'Levita en el Duján y en la guardia nocturna',
    subtitle: 'Mantenga la guardia nocturna, tome su instrumento, aguarde el platillo y cante el salmo del día',
    roleBadge: 'Levita',
    completionTitle: '¡Jazak u’Baruj, Levita!',
    completionSummary: 'Usted cumplió la guardia nocturna y respondió en paz al oficial, tomó su instrumento de los depósitos de los Leviím, aguardó el platillo en el Duján sin adentrarse en el patio de los Kohanim y cantó el salmo del día.',
    steps: {
      levi_night_watch: {
        location: 'Puerta exterior de Har HaBayit',
        title: 'Guardia nocturna en la puerta exterior',
        narrative: 'Antes del amanecer usted permanece en su puesto, uno de los veintiún lugares donde los Leviím hacen guardia. Otros tres puestos corresponden a los Kohanim. El oficial del Monte recorre las guardias con antorchas encendidas delante de él y ahora llega hasta usted.',
        prompt: 'El oficial del Monte llega a su puesto. ¿Qué hace usted?',
        choices: {
          stand_shalom: {
            label: 'Permanecer de pie en su puesto y responder: «¡Shalom alejá!»',
            feedback: 'Correcto. El guardia que está firme en su puesto responde con paz y el oficial sigue adelante. Si el oficial halla dormido a un guardia, lo golpea con su bastón y puede prender fuego a sus vestiduras.',
            badge: 'Guardia nocturna levita',
          },
          sit_rest: {
            label: 'Sentarse en el escalón y saludarlo con un asentimiento',
            feedback: 'No. Un centinela de guardia ni se sienta ni se duerme. La Mishná señala que al guardia dormido se lo golpea y sus vestiduras pueden ser quemadas.',
          },
          leave_post: {
            label: 'Abandonar su puesto y entrar a calentarse junto al fuego',
            feedback: 'No. Los Leviím custodian desde el exterior y conservan su puesto designado. Las guardias interiores pertenecen a los Kohanim, y un levita no abandona su puesto.',
          },
        },
      },
      levi_instrument_vaults: {
        location: 'Bóvedas bajo Ezrat Yisrael, abiertas hacia Ezrat Nashim',
        title: 'Depósitos de instrumentos de los Leviím',
        narrative: 'Antes del servicio matutino, los Leviím retiran sus instrumentos de las cámaras situadas bajo Ezrat Yisrael, que se abren hacia Ezrat Nashim. Cada levita toma el kinor, el nevel o los platillos correspondientes a su lugar en el coro.',
        prompt: '¿Cuál es el número mínimo de Leviím que pueden estar en el Duján para cantar?',
        choices: {
          twelve: {
            label: 'Doce',
            feedback: 'Correcto. No menos de doce Leviím se sitúan en el Duján. Con ellos hay al menos dos nevalim, al menos nueve kinorot y un platillo.',
            badge: 'Guardián de los instrumentos',
          },
          three_families: {
            label: 'Tres, uno por cada familia de los Leviím',
            feedback: 'No. Los Leviím tienen tres familias, pero la Mishná fija en doce el número mínimo de cantores.',
          },
          twenty_four: {
            label: 'Veinticuatro, uno por cada turno de los Kohanim',
            feedback: 'No. Los veinticuatro turnos corresponden a los Kohanim. La Mishná establece el mínimo de Leviím en el Duján en doce.',
          },
        },
      },
      levi_segan_sudar: {
        location: 'El Duján, al borde del patio de los Kohanim',
        title: 'Los paños del Segán y el platillo',
        narrative: 'Hoy es lunes. El cordero del Tamid reposa sobre el Altar y el Kóhen aguarda en la esquina con el vino. Usted espera entre los Leviím. El Segán levanta los paños que sostiene en sus manos, Ben Arzá golpea el platillo y comienza el canto.',
        prompt: '¿Dónde permanece usted y cuándo comienza a cantar?',
        choices: {
          wait_cymbal: {
            label: 'Permanecer en el Duján, nunca entrar al patio de los Kohanim y comenzar solo al sonar el platillo',
            feedback: 'Correcto. El levita permanece en el Duján y no cruza hacia el lugar de los Kohanim. El canto comienza con el platillo, mientras se vierte el vino sobre el Altar.',
            badge: 'La señal del platillo',
          },
          step_to_altar: {
            label: 'Avanzar hacia el Altar para ver la libación más de cerca',
            feedback: 'No. El patio de los Kohanim es más sagrado que el lugar de los Leviím. El levita sirve desde el Duján y no se acerca al Altar.',
          },
          sing_early: {
            label: 'Comenzar a cantar tan pronto como suben el vino',
            feedback: 'No. El canto aguarda la señal. El Segán levanta los paños, resuena el platillo y solo entonces cantan los Leviím.',
          },
          help_gatekeepers: {
            label: 'Dejar a los cantores y ayudar a los porteros a cerrar las puertas',
            feedback: 'No. Un cantor no hace el trabajo de un portero. Rabí Yehoshúa ben Jananiá fue a ayudar a Rabí Yojanán ben Gudgueda a cerrar las puertas, y le dijeron: «Hijo mío, vuelve atrás. Eres de los cantores y no de los porteros» (Arajín 11b).',
          },
        },
      },
      levi_shir_shel_yom: {
        location: 'El Duján',
        title: 'Shir shel Yom en el Duján',
        narrative: 'Suena el platillo. Usted alza su voz y su kinor junto al coro en el salmo del día. En cada pausa, los Kohanim tocan las trompetas de plata y el pueblo se postra.',
        prompt: '¿Qué salmo cantan los Leviím durante el Tamid del lunes?',
        choices: {
          gadol_hashem: {
            label: 'Tehilim 48: «Gadol Hashem u’mehulal meod»',
            feedback: 'Correcto. El segundo día de la semana los Leviím cantaban «Grande es Hashem y muy alabado», pues en aquel día Él dividió Su mundo y reinó sobre él.',
            badge: 'Canto del día',
          },
          shir_shabbos: {
            label: 'Tehilim 92: «Mizmor shir le’yom ha’Shabat»',
            feedback: 'No. Ese salmo se canta en Shabat. El lunes los Leviím cantan Tehilim 48.',
          },
          lahashem_haaretz: {
            label: 'Tehilim 24: «LaHashem ha’aretz u’meloah»',
            feedback: 'No. Ese salmo se canta el primer día de la semana. El lunes los Leviím cantan Tehilim 48.',
          },
        },
      },
    },
  },

  shabbos_watch_lechem: {
    title: 'Relevo de guardia en Shabat y Lejem HaPanim',
    subtitle: 'Reciba la bendición del turno saliente, releve el pan sin pausa alguna, queme el incienso y comparta los panes tibios',
    roleBadge: 'Kóhen del turno entrante',
    completionTitle: '¡Shabat Shalom, Mishmar!',
    completionSummary: 'Usted recibió la bendición del turno saliente, ayudó a relevar los doce panes mano junto a mano, depositó los panes antiguos sobre la mesa de oro mientras el incienso ascendía en el Altar y compartió el pan tibio con sus hermanos.',
    steps: {
      shab_blessing: {
        location: 'Azará, mañana de Shabat',
        title: 'La bendición de los turnos',
        narrative: 'Es la mañana de Shabat y su turno de Kohanim entra para cumplir su semana. El turno saliente se reúne con ustedes antes del servicio y los bendice al relevarse los turnos.',
        prompt: '¿Qué se dicen mutuamente los turnos al relevarse?',
        choices: {
          blessing_watches: {
            label: 'Recibir la bendición: «Aquel que hizo morar Su nombre en esta Casa haga morar entre ustedes amor, hermandad, paz y amistad», y responder Amén',
            feedback: 'Correcto. Esta es la bendición que registra la Guemará para el relevo de los turnos. No pasan unos junto a otros en silencio.',
            badge: 'Bendición de los turnos',
          },
          birkas_kohanim: {
            label: 'Recitar Birkat Kohanim, «Yevarejejá Hashem», sobre el turno saliente',
            feedback: 'No. Birkat Kohanim la pronuncian los Kohanim sobre el pueblo. Los turnos tienen una bendición propia para el relevo.',
          },
          silent_pass: {
            label: 'Pasar junto al turno saliente en silencio para no retrasar el servicio',
            feedback: 'No. Los Sabios registran una bendición fija entre los turnos, dicha antes del servicio y nunca en su lugar.',
          },
        },
      },
      shab_swap: {
        location: 'Heijal, ante el Shulján',
        title: 'Una mano toma y una mano coloca',
        narrative: 'Los panes nuevos aguardan sobre la mesa de mármol en el Ulam. Ocho Kohanim ingresan al Heijal: cuatro para retirar los panes antiguos y cuatro para colocar los nuevos. El Shulján dorado nunca debe quedar vacío, de modo que los panes antiguos se levantan al mismo tiempo que se posan los nuevos.',
        prompt: '¿Cómo relevan los Kohanim los panes para que la mesa jamás quede vacía?',
        choices: {
          eight_hands: {
            label: 'Cuatro Kohanim levantan los panes antiguos mientras cuatro colocan los nuevos, mano junto a mano',
            feedback: 'Correcto. Los panes antiguos se retiran en el instante mismo en que se posan los nuevos, para cumplir «delante de Mí siempre» sin que la mesa quede jamás descubierta.',
            badge: 'Una mesa nunca vacía',
          },
          clear_table_first: {
            label: 'Despejar toda la mesa primero y luego acomodar los doce panes nuevos',
            feedback: 'No. El Shulján no se deja vacío ni siquiera un instante. En la Mishná los panes nuevos se colocan al mismo tiempo que se retiran los antiguos.',
          },
          one_kohen_alone: {
            label: 'Enviar a un solo Kóhen para cambiar los panes uno por uno',
            feedback: 'No. La Mishná describe a ocho Kohanim —cuatro que retiran y cuatro que colocan— trabajando juntos ante la mesa.',
          },
        },
      },
      shab_bazichim: {
        location: 'Ulam y Altar de la Olá',
        title: 'Incienso sobre el Altar y panes antiguos en la mesa de oro',
        narrative: 'Los panes antiguos salen del Heijal junto con los dos cuencos de incienso (levoná). En el Ulam se alzan dos mesas: una de mármol y otra de oro. El pan nuevo aguarda en la mesa de mármol y el antiguo se coloca sobre la de oro. Después, el incienso se quema sobre el Altar.',
        prompt: '¿Dónde coloca los panes antiguos al sacarlos?',
        choices: {
          golden_table: {
            label: 'Sobre la mesa de oro',
            feedback: 'Correcto. Elevamos en santidad y nunca descendemos. El pan nuevo entra por la mesa de mármol y el antiguo sale por la de oro. Luego se queman los dos cuencos de incienso y el pan puede comerse.',
            badge: 'Bazijei Levoná',
          },
          marble_table: {
            label: 'Sobre la mesa de mármol, junto a los panes nuevos',
            feedback: 'No. La mesa de mármol es para el pan nuevo que entra. La santidad asciende y nunca desciende, por lo que el pan antiguo sale sobre la mesa de oro.',
          },
          on_floor: {
            label: 'Directamente en el piso junto a la puerta, hasta quemar los cuencos',
            feedback: 'No. El pan sagrado no se deposita en el suelo. Los panes antiguos se colocan sobre la mesa de oro y solo se comen tras quemar el incienso.',
          },
        },
      },
      shab_share: {
        location: 'Azará, cerca del Heijal',
        title: 'El pan tibio',
        narrative: 'Tras quemar el incienso, los doce panes se reparten en el lugar sagrado. Fueron dispuestos hace una semana y, sin embargo, siguen tan tibios como el día en que se hornearon.',
        prompt: '¿Cómo se reparten los doce panes entre los dos turnos?',
        choices: {
          six_and_six: {
            label: 'Seis para el turno entrante y seis para el turno saliente',
            feedback: 'Correcto. Según la primera opinión de la Mishná, cada turno recibe seis panes. Rabí Yehudá los divide en siete para el turno que entra y cinco para el que sale. Y el pan sigue tan tibio como recién horneado: uno de los milagros de la Casa.',
            badge: 'El pan tibio',
          },
          all_to_kohen_gadol: {
            label: 'Los doce corresponden al Kóhen Gadol',
            feedback: 'No. Los panes se comparten entre los Kohanim de los dos turnos que participan en el servicio.',
          },
          ten_and_two: {
            label: 'Diez para el turno entrante y dos para el turno saliente',
            feedback: 'No. Ninguna opinión de la Mishná divide el pan así. La primera opinión da seis a cada turno y Rabí Yehudá da siete y cinco.',
          },
        },
      },
    },
  },

  parah_adumah_kohen: {
    title: 'Kóhen de la Pará Adumá',
    subtitle: 'Prepárese en Beit HaEven, conduzca la vaca roja por la calzada arqueada, rocíe siete veces hacia el Heijal y divida las cenizas',
    roleBadge: 'Kóhen de la Pará',
    completionTitle: '¡Las cenizas están listas!',
    completionSummary: 'Usted permaneció apartado durante siete días, condujo la vaca roja sobre los arcos, roció de su sangre siete veces hacia el Santuario, arrojó cedro, hisopo y lana carmesí al fuego y dispuso las cenizas para la purificación de Israel.',
    steps: {
      parah_beis_haeven: {
        location: 'Lishkat Beit HaEven, al noreste del Santuario',
        title: 'Siete días apartado en Beit HaEven',
        narrative: 'Durante siete días antes de la quema, el Kóhen que quemará la vaca permanece separado de su casa, en una cámara al noreste del Santuario. Es rociado con el agua de purificación. En la mañana de la quema, los Sabios disponen que actúe como tevul yom —alguien que ya se sumergió y aguarda el anochecer— para refutar a los saduceos.',
        prompt: '¿En qué condición acude el Kóhen a la quema la mañana del servicio?',
        choices: {
          tevul_yom: {
            label: 'Como tevul yom que ya se sumergió, para refutar a los saduceos',
            feedback: 'Correcto. Los Sabios permitieron que quien solo se había sumergido ese día quemara la vaca, en contra de los saduceos, que sostenían que únicamente alguien plenamente puro tras el anochecer podía realizarla.',
            badge: 'Siete días apartado',
          },
          wait_nightfall: {
            label: 'Únicamente tras el anochecer, para estar completamente puro',
            feedback: 'No. Esa era la opinión de los saduceos. Los Sabios dispusieron deliberadamente que un tevul yom cumpliera el servicio para refutarlos.',
          },
          skip_immersion: {
            label: 'Sin inmersión, porque la labor se realiza fuera del Santuario',
            feedback: 'No. Permanece apartado siete días, es rociado y se sumerge antes de la quema. La vaca se prepara en la máxima pureza.',
          },
        },
      },
      parah_causeway: {
        location: 'La calzada al este del Monte',
        title: 'La calzada de arcos',
        narrative: 'Usted conduce a la vaca roja, que jamás ha llevado yugo, fuera del Monte por la puerta oriental. Delante se extiende una calzada sobre el valle de Kidrón, construida sobre arcos que reposan sobre otros arcos. Los Sabios la edificaron para que ninguna tumba oculta pudiera yacer bajo el paso de la vaca y los Kohanim.',
        prompt: '¿Por qué la calzada está construida con arcos sobre arcos?',
        choices: {
          arches_hidden_grave: {
            label: 'Para que ninguna tumba oculta yaga bajo el camino de la vaca',
            feedback: 'Correcto. El espacio abierto bajo los arcos elimina el temor a una tumba en las profundidades, de modo que los Kohanim y la vaca permanecen puros rumbo a Har HaMishjá.',
            badge: 'Arcos sobre arcos',
          },
          flood_road: {
            label: 'Para elevar la calzada por encima de la crecida del arroyo',
            feedback: 'No. La Mishná indica otra razón: el temor a una tumba oculta en las profundidades.',
          },
          wide_road: {
            label: 'Para ensanchar el camino ante la multitud de peregrinos',
            feedback: 'No. No es por los peregrinos. Los arcos existen por la pureza ritual, para que ninguna tumba permanezca oculta debajo.',
          },
        },
      },
      parah_sightline: {
        location: 'Har HaMishjá, en la línea de la puerta oriental',
        title: 'Siete aspersiones hacia el Heijal',
        narrative: 'En Har HaMishjá se degüella la vaca. El Kóhen se ubica de forma que vea el umbral del Heijal directamente frente a sí por encima del bajo muro oriental. Moja su dedo en la sangre y rocía siete veces hacia el Kodesh HaKodashim.',
        prompt: '¿Hacia dónde se vuelve el Kóhen mientras rocía la sangre?',
        choices: {
          face_heichal: {
            label: 'Directamente hacia el portal del Heijal',
            feedback: 'Correcto. «Hacia el frente del Óhel Moed» significa que sus ojos miran a la entrada del Santuario mientras rocía siete veces.',
            badge: 'Siete aspersiones',
          },
          face_olives: {
            label: 'Hacia la ladera del Monte de los Olivos, dando la espalda al Santuario',
            feedback: 'No. Se vuelve hacia el Santuario, nunca en dirección opuesta. El versículo dice hacia el frente del Óhel Moed.',
          },
          face_altar: {
            label: 'Hacia el Altar exterior, como en las demás ofrendas por el pecado',
            feedback: 'No. La sangre de la vaca roja no se rocía sobre el Altar. Se rocía siete veces hacia la entrada del Santuario.',
          },
        },
      },
      parah_ashes: {
        location: 'La pira en Har HaMishjá',
        title: 'Cedro, hisopo, lana carmesí y las cenizas',
        narrative: 'La vaca arde entera ante los ojos del Kóhen. Él toma madera de cedro, hisopo y lana carmesí y los arroja al fuego. Cuando la quema concluye, las cenizas se baten, se tamizan y se dividen.',
        prompt: '¿Cómo se dividen las cenizas?',
        choices: {
          three_portions: {
            label: 'En tres porciones: en el Jeil, en Har HaMishjá y entre los turnos de los Kohanim',
            feedback: 'Correcto. Una porción se conserva en el Jeil para las generaciones, otra en Har HaMishjá para rociar sobre Israel y otra se distribuye entre los turnos, que santifican el agua con ella.',
            badge: 'Las cenizas de la pureza',
          },
          one_jar: {
            label: 'Todas en una sola vasija guardada dentro del Heijal',
            feedback: 'No. Las cenizas se conservan para el agua de purificación fuera del Santuario y no se almacenan dentro del Heijal.',
          },
          scatter_kidron: {
            label: 'Esparcirlas en el arroyo para que no quede nada',
            feedback: 'No. Las cenizas no se desechan. Se resguardan para la congregación de Israel como agua de purificación.',
          },
        },
      },
    },
  },
};

export const ES_ERA_SHORT_LABELS: Readonly<Record<string, string>> = {
  mishkan: 'Mishkán (Sinaí)',
  shiloh: 'Mishkán Shiló',
  givon: 'Bamá Guedolá · Guivón',
  bayis_rishon: 'Primer Templo',
  bayis_sheni_ezra: 'Segundo Templo (Ezra)',
  bayis_sheni: 'Segundo Templo (Herodes)',
  bayis_shlishi: 'Tercer Templo',
};

export const ES_SHEEP_GUIDE: readonly string[] = [
  'Edad: oveja o cabrito macho dentro de su 1.er año (sin cuernos completos de carnero adulto)',
  'Ojos: ojos limpios y párpados intactos (incluso una diminuta hendidura en el párpado descalifica)',
  'Orejas: cartílago de las orejas liso, sin muescas ni cortes',
  'Patas: postura firme y pareja sobre las cuatro patas, sin cojera',
];

export const ES_SHEEP_CANDIDATES: Readonly<Record<string, {
  readonly name: string;
  readonly summary: string;
  readonly checks: Readonly<Record<string, { readonly label: string; readonly finding: string }>>;
  readonly rejectReason?: string;
}>> = {
  cand_ram: {
    name: '1. Carnero de hombros anchos',
    summary: 'Oveja grande de vellón crema con cuernos gruesos y curvados.',
    checks: {
      age: {
        label: 'Edad y cuernos',
        finding: 'Cuernos adultos completamente curvados: ~2 años de edad (Ayil). ¡Demasiado mayor para Korbán Pésaj!',
      },
      eyes: {
        label: 'Ojos y párpados',
        finding: 'Los ojos y los párpados están completamente limpios e intactos.',
      },
      ears: {
        label: 'Orejas',
        finding: 'Ambas orejas están lisas y sin muescas.',
      },
      legs: {
        label: 'Patas y paso',
        finding: 'Se sostiene fuerte y estable sobre sus cuatro patas.',
      },
    },
    rejectReason: 'Descalificado: superó su primer año (Pará 1:3; Shemot 12:5).',
  },
  cand_eye: {
    name: '2. Cordero joven de color crema',
    summary: 'Cordero macho joven y vivaz en su primer año: ¡examine su rostro de cerca!',
    checks: {
      age: {
        label: 'Edad y cuernos',
        finding: 'Cordero macho en su primer año: ¡edad válida!',
      },
      eyes: {
        label: 'Ojos y párpados',
        finding: '¡Defecto hallado! Diminuto corte en el párpado derecho (Ris ha’ayin): ¡Báal Mum!',
      },
      ears: {
        label: 'Orejas',
        finding: 'Las orejas están íntegras y limpias.',
      },
      legs: {
        label: 'Patas y paso',
        finding: 'Se mueve con agilidad y extremidades sanas.',
      },
    },
    rejectReason: 'Descalificado (Báal Mum): un párpado hendido invalida un korbán (Bejorot 6:2).',
  },
  cand_ear: {
    name: '3. Cordero de lana manchada',
    summary: 'Cordero macho de primer año con ojos brillantes: ¡examine sus orejas!',
    checks: {
      age: {
        label: 'Edad y cuernos',
        finding: 'Macho joven dentro de su primer año: ¡edad válida!',
      },
      eyes: {
        label: 'Ojos y párpados',
        finding: 'Ambos ojos y párpados están completamente sanos.',
      },
      ears: {
        label: 'Orejas',
        finding: '¡Defecto hallado! Pequeña muesca en el cartílago de la oreja izquierda: ¡Báal Mum!',
      },
      legs: {
        label: 'Patas y paso',
        finding: 'Las cuatro patas son fuertes y parejas.',
      },
    },
    rejectReason: 'Descalificado (Báal Mum): incluso una diminuta muesca en el cartílago de la oreja descalifica (Bejorot 6:1).',
  },
  cand_kosher: {
    name: '4. Cordero joven blanco puro',
    summary: 'Dócil cordero blanco puro de primer año: ¡realice las 4 revisiones halájicas para verificarlo!',
    checks: {
      age: {
        label: 'Edad y cuernos',
        finding: 'Verificado: ¡cordero macho en su primer año (Ben Shaná)!',
      },
      eyes: {
        label: 'Ojos y párpados',
        finding: 'Verificado: ¡ojos limpios y brillantes y párpados totalmente intactos!',
      },
      ears: {
        label: 'Orejas',
        finding: 'Verificado: ¡ambas orejas completamente lisas y sin muescas!',
      },
      legs: {
        label: 'Patas y paso',
        finding: 'Verificado: ¡se sostiene equilibrado y sano sobre las cuatro patas!',
      },
    },
    rejectReason: 'Tamim: ¡100% Kasher para Korbán Pésaj!',
  },
};

export const ES_BIKKURIM_ITEMS: Readonly<Record<string, { readonly label: string; readonly note: string }>> = {
  grapes: {
    label: 'Uvas frescas',
    note: 'Una de las Siete Especies: ¡corona la parte superior de la cesta!',
  },
  figs: {
    label: 'Higos maduros',
    note: 'Una de las Siete Especies: ¡dulces primicias del huerto!',
  },
  apples: {
    label: 'Manzanas del valle',
    note: 'No pertenece a las Siete Especies: las manzanas están exentas de Bikkurim (Bikkurim 1:3).',
  },
  pomegranates: {
    label: 'Granadas rubí',
    note: 'Una de las Siete Especies: ¡colocadas con cuidado entre separadores de junco!',
  },
  olives: {
    label: 'Aceitunas de Galilea',
    note: 'Una de las Siete Especies: ¡Éretz Zeit Shemen!',
  },
  almonds: {
    label: 'Almendras de montaña',
    note: 'No pertenece a las Siete Especies: solo califican las 7 enumeradas en Devarim 8:8.',
  },
  dates: {
    label: 'Dátiles de miel del Jordán',
    note: 'Una de las Siete Especies: ¡«U’Devash» (miel de dátil)!',
  },
  wheat: {
    label: 'Gavillas de trigo dorado',
    note: 'Una de las Siete Especies: ¡dispuestas justo sobre la cebada!',
  },
  barley: {
    label: 'Espigas de cebada',
    note: 'Una de las Siete Especies: ¡va primero, en el fondo de la cesta!',
  },
};

export const ES_STEP_INTERACTIONS: Readonly<Record<string, readonly {
  readonly actorName: string;
  readonly actionVerb: string;
  readonly greeting: string;
}[]>> = {
  oleh_regel_pesach: [
    {
      actorName: 'Pastor del rebaño',
      actionVerb: 'Inspeccionar los corderos',
      greeting: '«¡Shalom aleijem, Olé Régel! Observe con atención el rebaño antes de elegir el Korbán Pésaj de su jaburá.»',
    },
    {
      actorName: 'Portero de la entrada',
      actionVerb: 'Hablar con el portero',
      greeting: '«¡Bienvenido al ascenso de Har HaBayit! Revise sus pies y sus pertenencias antes de pisar tierra sagrada.»',
    },
    {
      actorName: 'Yojanán — Oficial de los Sellos',
      actionVerb: 'Adquirir sello de Nesajim',
      greeting: '«Éguel, Zajar, Guedí o Joté: indique qué sello necesita para las libaciones de su festividad.»',
    },
    {
      actorName: 'Kóhen de la fila de la sangre',
      actionVerb: 'Ubicarse junto a los Kohanim',
      greeting: '«¡Haleluyá! ¡Las puertas están cerradas y nuestras filas de mizrakim de plata y oro llegan directamente hasta el Altar!»',
    },
    {
      actorName: 'Anciano de su jaburá',
      actionVerb: 'Reunirse con su jaburá',
      greeting: '«¡Baruj Hashem, nuestro Korbán Pésaj está listo! Venga y explique a los más jóvenes cómo lo prepararemos esta noche.»',
    },
  ],
  kohen_morning_payis: [
    {
      actorName: 'El Memuné (Oficial de los Sorteos)',
      actionVerb: 'Unirse al círculo del Payis',
      greeting: '«¡Hermanos que se han sumergido, formen el círculo para el primer Payis! ¡Observen mi mano y preparen su conteo!»',
    },
    {
      actorName: 'El Kiyor de cobre',
      actionVerb: 'Santificar manos y pies',
      greeting: 'El Payis es suyo. Agua fresca destella en los caños de cobre elevados por la rueda de Ben Katín. Permanezca descalzo y santifíquese antes de tomar la Majtá.',
    },
    {
      actorName: 'Vigía de la Gran Puerta',
      actionVerb: 'Comprobar la señal del alba',
      greeting: '«¡Barkai! ¡El cielo oriental resplandece hasta Jevrón! Preste atención a la señal para el shojet.»',
    },
    {
      actorName: 'Altar Dorado del Incienso',
      actionVerb: 'Ofrecer el Ketoret',
      greeting: 'Brasas encendidas fulguran sobre el Mizbéaj HaZahav dorado en un silencio reverente. Su bazaj dorado rebosa de once especias.',
    },
    {
      actorName: 'Hermanos Kohanim en los escalones',
      actionVerb: 'Recitar Birkat Kohanim',
      greeting: '«Póngase junto a nosotros mirando a la congregación, hermano: ¡ha llegado el momento de bendecir al pueblo de Israel!»',
    },
  ],
  bikkurim_shavuos: [
    {
      actorName: 'Puesto de cestas del huerto',
      actionVerb: 'Preparar su cesta de Bikkurim',
      greeting: 'Las primicias recién maduradas de Éretz Yisrael están listas ante usted. Elija únicamente lo que ordena la Torá para Bikkurim.',
    },
    {
      actorName: 'Artesano de Jerusalén y buey dorado',
      actionVerb: 'Saludar al artesano',
      greeting: '¡La flauta toca delante del buey de cuernos dorados coronado con hojas de olivo mientras los artesanos de Jerusalén observan su procesión!',
    },
    {
      actorName: 'Entrada a la Azará',
      actionVerb: 'Ingresar a Har HaBayit',
      greeting: '«¡Aquí comienza el ascenso interior! Decida cómo se llevará su cesta frente a los Leviím que cantan.»',
    },
    {
      actorName: 'Kóhen del cuerno suroeste',
      actionVerb: 'Mecer y recitar Aramí Oved Aví',
      greeting: '«Sostenga el borde de su cesta mientras coloco mis manos bajo las suyas: ¡ahora mézala ante Hashem!»',
    },
  ],
  yom_kippur_kohen_gadol: [
    {
      actorName: 'Cortina de lino para inmersión',
      actionVerb: 'Vestirse con los Bigdei Laván',
      greeting: 'Los Kohanim sostienen la cortina de lino blanco puro mientras usted se prepara para quitarse sus ocho Bigdei Zahav.',
    },
    {
      actorName: 'Segán y dos machos cabríos',
      actionVerb: 'Extraer los Goralot de oro',
      greeting: '«Mi señor Kóhen Gadol, el Kalpí de madera y ambos machos cabríos están listos a su derecha y a su izquierda.»',
    },
    {
      actorName: 'Dentro del Kodesh HaKodashim',
      actionVerb: 'Ofrecer el Ketoret de Yom Kipur',
      greeting: 'Un temor reverente absoluto llena el Lugar Santísimo. El incienso fragante asciende mientras todo Israel aguarda sin aliento afuera.',
    },
    {
      actorName: 'Lana carmesí en el Ulam',
      actionVerb: 'Contemplar el hilo carmesí',
      greeting: '¡Un silencio recorre la Azará colmada mientras todas las miradas se alzan hacia la tira carmesí atada al imponente umbral!',
    },
  ],
  sukkos_simchas_beis_hashoevah: [
    {
      actorName: 'Kóhen extractor en Shiloaj',
      actionVerb: 'Llenar el frasco dorado',
      greeting: '«¡Jag Sameaj! ¡Escuche a la multitud jubilosamente cantando mientras sumergimos el tzelojit dorado en el manantial vivo de Shiloaj!»',
    },
    {
      actorName: 'Trompeteros de Sháar HaMayim',
      actionVerb: 'Entrar por Sháar HaMayim',
      greeting: '«¡Tekiá — Teruá — Tekiá! ¡Bienvenido con el agua viva del manantial en Sháar HaMayim!»',
    },
    {
      actorName: 'Sefalim de plata sobre el Mizbéaj',
      actionVerb: 'Verter Nisuj HaMayim',
      greeting: '¡En lo alto del imponente Altar, en la esquina suroeste, dos relucientes cuencos de plata aguardan el agua y el vino!',
    },
    {
      actorName: 'Jasidim y lámparas doradas de 50 amot',
      actionVerb: 'Unirse a la danza de las antorchas',
      greeting: '«¡Venga a danzar bajo los candelabros dorados de 50 amot, cada uno con sus cuatro cuencos de oro y cuatro escaleras! ¡Toda Jerusalén resplandece como el mediodía!»',
    },
  ],
  levi_duchan_watch: [
    {
      actorName: 'Oficial de la guardia nocturna',
      actionVerb: 'Saludar al oficial',
      greeting: '«¿Está despierto, levita? Permanezca firme en su puesto. ¡Toda la noche pertenece a la guardia!»',
    },
    {
      actorName: 'Levita guardián de los instrumentos',
      actionVerb: 'Tomar los instrumentos',
      greeting: '«Tome el kinor y el nevel, y lleve los platillos con cuidado. ¡Al menos doce Leviím deben estar hoy en el Duján!»',
    },
    {
      actorName: 'El Segán con los paños',
      actionVerb: 'Aguardar la señal',
      greeting: '«Permanezca en el Duján. Cuando se alcen mis paños, sonará el platillo. ¡Solo entonces comenzará su canto!»',
    },
    {
      actorName: 'Coro de los Leviím',
      actionVerb: 'Unirse al canto',
      greeting: '«¡Alce su voz junto con el coro! En cada pausa suenan las trompetas de plata y el pueblo se postra.»',
    },
  ],
  shabbos_watch_lechem: [
    {
      actorName: 'El turno saliente',
      actionVerb: 'Recibir la bendición',
      greeting: '«¡Shabat Shalom! Nuestra semana ha concluido y comienza la suya. Escuche la bendición que les damos.»',
    },
    {
      actorName: 'Ocho Kohanim ante la mesa',
      actionVerb: 'Relevar los panes',
      greeting: '«Cuatro levantan, cuatro colocan. Mano junto a mano, ¡y la mesa nunca queda descubierta!»',
    },
    {
      actorName: 'Kohanim junto a las dos mesas',
      actionVerb: 'Depositar los panes antiguos',
      greeting: '«Elevamos en santidad y nunca descendemos. Los panes antiguos salen en la mesa de oro y el incienso sube al Altar.»',
    },
    {
      actorName: 'Ambos turnos',
      actionVerb: 'Compartir los panes',
      greeting: '«¡Tomen y coman! Tienen una semana y aún están tan tibios como en la hora en que se hornearon.»',
    },
  ],
  parah_adumah_kohen: [
    {
      actorName: 'Asistentes de Lishkat Beit HaEven',
      actionVerb: 'Prepararse para la quema',
      greeting: '«Durante siete días permanecerá apartado y se le rociará con agua de purificación. Manténgase puro para la quema.»',
    },
    {
      actorName: 'Kohanim que guían a la vaca',
      actionVerb: 'Conducir la vaca',
      greeting: '«¡Una vaca completamente roja que jamás llevó yugo! Camine delante de ella hacia el oriente y siga la senda de la pureza.»',
    },
    {
      actorName: 'Compañeros Kohanim en la pira',
      actionVerb: 'Rociar siete veces',
      greeting: '«Mire hacia el portal del Heijal. Moje, rocíe y cuente siete veces, en silencio y en pureza.»',
    },
    {
      actorName: 'Kohanim en la quema',
      actionVerb: 'Arrojar el cedro y el hisopo',
      greeting: '«Madera de cedro, hisopo y lana carmesí. Arrójelos al fuego y luego aguarde las cenizas.»',
    },
  ],
};

export const ES_BYSTANDERS: Readonly<Record<string, LocaleBystanderEntry>> = {
  bystander_levi_camp: {
    name: 'Leví de la familia de Kehat',
    role: 'Guardián del Mishkán',
    speech: '«Acampamos junto al patio para custodiar los objetos sagrados, ¡y los cargamos al hombro cada vez que se eleva la Nube!»',
    citation: 'Bamidbar 3:29–31 · 7:9',
    eras: {
      givon: { speech: 'Nuestros antepasados llevaron los objetos sagrados al hombro por el desierto.' },
      shiloh: { speech: 'Nuestros antepasados llevaron los objetos sagrados al hombro por el desierto.' },
    },
  },
  bystander_pilgrim_camp: {
    name: 'Familia de la tribu de Yehudá',
    role: 'Fieles del campamento',
    speech: '«Mire la cortina oriental de tejélet, argamán y carmesí: ¡el aroma de la Ketóret llega hasta aquí!»',
    citation: 'Shemot 27:16',
  },
  bystander_woman_shiloh_camp: {
    name: 'Mujer de Efraim en la entrada',
    role: 'Madre peregrina en el campamento exterior',
    ambientCallout: '«Rece con el corazón, como Janá en Shiló».',
    speech: '«Aquí, junto a la entrada exterior, abrimos el corazón en una plegaria silenciosa, como Janá en Shiló: sus labios se movían sin voz, y su plegaria quedó como modelo para todas las generaciones de Israel».',
    citation: 'Shmuel I 1:13 · Berajot 31a',
    eras: {
      givon: { speech: 'Aquí en Guivón están la Tienda de Moshé y el altar de bronce de Betzalel. El Arca está en la tienda de David.', citation: 'Divré Haiamim II 1:3–5' },
      mishkan: {
        speech: 'Cada familia acampa bajo su estandarte alrededor del Ohel Moed.',
        citation: 'Bamidbar 2:2',
      },
    },
  },
  bystander_shlishi_pilgrim: {
    name: 'Compañero de peregrinación',
    role: 'Peregrino con ropa de Yom Tov',
    ambientCallout: '«¡Jag Saméaj! ¡Mire la puerta oriental!»',
    speech: '«¡Bimherá beyameinu! ¡Por fin caminamos descalzos por el Monte que estudiamos en Yejezkel y en Middot!»',
    citation: 'Yejezkel 42:15–20 · Middot 2:1',
  },
  bystander_shlishi_woman: {
    name: 'Peregrina judía en la explanada exterior',
    role: 'Peregrina con ropa recatada de Yom Tov',
    ambientCallout: '«¡Mire el manantial vivo de Yejezkel!»',
    speech: '«Estar descalza sobre el pavimento exterior del Templo reconstruido y ver las aguas vivas fluir hacia el este desde el umbral del Santuario, tal como profetizó Yejezkel: ¡las plegarias de nuestras madres durante dos mil años han sido respondidas!»',
    citation: 'Yejezkel 40:17–19 · 47:1–12',
  },
  bystander_shlishi_shofar: {
    name: 'Las trece alcancías con forma de shofar',
    role: 'Alcancías del Templo',
    ambientCallout: 'Dé el Majatzit HaShékel',
    speech: 'Trece alcancías con forma de trompeta (Shofarot), cada una con su destino escrito: Shekalim, ofrendas de aves, leña, incienso y donaciones voluntarias.',
    tactileLabel: 'Depositar medio shékel de plata',
    tactileResult: '¡Clinc! Su medio shékel de plata cae en la alcancía curva: ¡ya tiene su parte en el Tamid de la comunidad!',
    citation: 'Shekalim 6:5',
  },
  bystander_shlishi_levi: {
    name: 'Leví cantor en el Duján',
    role: 'Músico leví',
    ambientCallout: '«¡Escuche las arpas de los Leviím!»',
    speech: '«Espere a que empiece la libación de vino: ¡doce instrumentos de los Leviím suenan juntos en el Shir Shel Yom!»',
    tactileLabel: 'Escuchar las trompetas y las arpas',
    tactileResult: '¡Las trompetas de plata tocan Tekiá–Teruá–Tekiá en la Azará y los Leviím entonan el Shir Shel Yom!',
    citation: 'Arajín 2:3–6 · Tamid 7:3',
  },
  bystander_shlishi_kohen: {
    name: 'Kóhen junto a las argollas de la shejitá',
    role: 'Kóhen de la guardia',
    ambientCallout: '«Shalom, camine con cuidado cerca de las argollas».',
    speech: '«Veinticuatro argollas fijas en el pavimento del norte, mesas de mármol y vigas de cedro: aquí todo se mantiene impecable».',
    citation: 'Middot 3:5 · Tamid 3:5',
  },
  bystander_rishon_levi: {
    name: 'Leví del coro de Asaf',
    role: 'Músico del Templo',
    speech: '«El rey David organizó a los cantores en veinticuatro guardias. ¡Escuche cómo resuenan los címbalos de bronce en el cedro del Líbano!»',
    citation: 'Divrei HaYamim I 25:1–8',
  },
  bystander_rishon_kohen: {
    name: 'Kóhen junto al Mar de bronce',
    role: 'Guardia de Yehoyariv',
    speech: '«Mire los doce bueyes de bronce que sostienen el Mar del rey Shlomó: ¡dos mil bat de agua pura para los Kohanim!»',
    citation: 'Melajim I 7:23–26',
  },
  bystander_sheni_azarah_kohen: {
    name: 'Kóhen de la guardia de la Azará',
    role: 'Ezrat Kohanim',
    ambientCallout: '«¡Todo Israel espera su Avodá!»',
    speech: '«Aquí, en la Azará, los Kohanim remueven la sangre del novillo para que no se coagule y miran la entrada del Ulam con temor reverente y en silencio».',
    citation: 'Yomá 4:3 · Middot 2:6',
  },
  bystander_sheni_rings_kohen: {
    name: 'Kóhen junto a las argollas del norte',
    role: 'Beit HaMitbajáyim',
    ambientCallout: '«Las argollas del norte están listas».',
    speech: '«Veinticuatro argollas al norte del Mizbéaj de 32 × 32 amot, ocho mesas de mármol y los pilares de cedro del Beit HaMitbajáyim».',
    citation: 'Middot 3:5 · Yomá 4:3',
  },
  bystander_galil_pilgrim: {
    name: 'Peregrino de la Galilea',
    role: 'Compañero de peregrinación',
    ambientCallout: '«¡Shalom aleijem! ¡Venimos de Tzipori!»',
    speech: '«¡Caminamos cuatro días desde Tzipori! Mire hacia arriba esas enormes piedras labradas: ¿quién ha visto jamás un edificio así?»',
    citation: 'Bava Batra 4a',
    eras: {
      bayis_sheni_ezra: {
        speech: 'Después de reconstruir el Templo, los que regresaron del exilio celebraron Pésaj con alegría.',
        citation: 'Ezra 6:19–22',
      },
    },
  },
  bystander_sheni_huldah_mother: {
    name: 'Madre de la Galilea en las escalinatas del sur',
    role: 'Familia peregrina en las puertas de Julda',
    ambientCallout: '«¡Subimos con toda la familia para la fiesta!»',
    speech: '«Tres veces al año toda nuestra familia sube desde la Galilea por estas amplias escalinatas del sur hasta la puerta doble de Julda: ¡padres e hijos se alegran juntos ante Hashem en los Shalosh Regalim!»',
    citation: 'Devarim 16:16 · Pesajim 64b',
    eras: {
      bayis_sheni_ezra: {
        name: 'Madre peregrina',
        role: 'Familia peregrina',
        speech: 'Traemos a nuestra familia para alegrarnos ante Hashem.',
      },
    },
  },
  bystander_mikveh_pool: {
    name: 'Escalones de la mikve de los peregrinos',
    role: 'Baño de purificación',
    ambientCallout: 'Purifíquese antes de subir',
    speech: 'Decenas de mikva’ot excavadas en la roca bordeaban las escalinatas del sur, para que decenas de miles de peregrinos pudieran sumergirse antes de entrar en Har HaBayit.',
    tactileLabel: 'Lavarse y sumergirse',
    tactileResult: 'El agua fresca de lluvia le reanima. ¡Sale en estado de pureza, en condiciones de subir descalzo a Har HaBayit!',
    citation: 'Jaguigá 3:6 · Berajot 9:5',
    eras: {
      bayis_sheni_ezra: { speech: 'Los peregrinos se preparan para acercarse al Santuario en estado de pureza.' },
    },
  },
  bystander_sheni_shofar: {
    name: 'Las trece alcancías con forma de shofar',
    role: 'Alcancías de la Ezrat Nashim',
    ambientCallout: 'Dé el Majatzit HaShékel',
    speech: 'En el Templo había trece alcancías con forma de trompeta. Los peregrinos depositaban en ellas su medio shékel anual y sus donaciones voluntarias.',
    tactileLabel: 'Depositar medio shékel de plata',
    tactileResult: '¡Clinc! Su medio shékel de plata resuena en la alcancía curva: ¡tiene su parte en cada Tamid diario!',
    citation: 'Shekalim 6:5',
  },
  bystander_sheni_ezras_nashim_woman: {
    name: 'Madre de Jerusalén en la Ezrat Nashim',
    role: 'Reza junto a las alcancías con forma de shofar',
    ambientCallout: '«¡Aquí traemos los Kinim y miramos desde los balcones!»',
    speech: '«Aquí, en la Ezrat Nashim, las madres que han dado a luz depositan monedas en la alcancía de los Kinim para sus ofrendas de aves. ¡Y en las noches de Sucot llenamos los balcones de madera (Guezuztrá) para ver la danza de las antorchas de Simjat Beit HaShoevá!»',
    citation: 'Middot 2:5 · Shekalim 6:5 · Sucá 51b',
  },
  bystander_soreg_tablet: {
    name: 'La celosía del Soreg y su inscripción',
    role: 'Cerca de diez tefajim',
    ambientCallout: 'Leer la inscripción del Soreg',
    speech: 'Advertencia grabada en piedra junto al Soreg, de diez tefajim de alto, que marca el límite del Jeil. Los reyes griegos abrieron en él trece brechas, que después fueron reparadas.',
    citation: 'Middot 2:3 · Keilim 1:8',
    eras: {
      bayis_sheni_ezra: { speech: 'El Soreg marca el límite del Jeil.' },
    },
  },
  bystander_sheni_levi: {
    name: 'Leví en los quince escalones',
    role: 'Cantor de los Shir HaMaalot',
    ambientCallout: '«¡Empieza el Shir HaMaalot!»',
    speech: '«Quince escalones semicirculares, como los quince Shir HaMaalot de Tehilim: ¡aquí suenan nuestras arpas y liras!»',
    tactileLabel: 'Escuchar el coro de los Leviím y las trompetas',
    tactileResult: '¡Arpas, liras y trompetas de plata resuenan en toda la Ezrat Nashim!',
    citation: 'Middot 2:5 · Sucá 5:4',
  },
};

export const ES_BYSTANDER_DIRECTIONS: LocaleBystanderDirections = {
  compass: {
    east: 'hacia el este (Mizraj)',
    west: 'hacia el oeste (Maarav)',
    south: 'hacia el sur (Darom)',
    north: 'hacia el norte (Tzafón)',
    southeast: 'hacia el sureste',
    southwest: 'hacia el suroeste',
    northeast: 'hacia el noreste',
    northwest: 'hacia el noroeste',
  },
  tips: {
    kohen_gadol_alone: 'Todos los Kohanim se han retirado del Santuario para que usted entre con temor reverente y en silencio.',
    kohen_gadol_azarah: 'El Segán y sus hermanos Kohanim le esperan en la Azará.',
    levi: 'Recuerde: los Leviím hacen guardia y cantan en el Duján, y nunca entran en el patio de los Kohanim.',
    kohen: 'Recuerde: se sirve descalzo sobre el pavimento sagrado. Avance directamente con su guardia.',
    mishkan: 'Entre por la cortina oriental del patio. Solo los Kohanim se acercan al Ohel Moed.',
    har_habayis_circuit: 'En Har HaBayit se circula por la derecha (Middot 2:2). Los Yisraelim llegan hasta la Ezrat Yisrael, y los Kohanim sirven más adentro, junto al Mizbéaj.',
    pilgrim_path: 'Siga los puntos dorados y manténgase a la derecha con los demás peregrinos (Middot 2:2).',
  },
  line: (compass, distM, name, verb, tip) => `Indicaciones: vaya ${compass}, unos ${distM} m, hasta la parada «${name}» (${verb}). ${tip}`,
};

export const ES_PT_UI: LocalePlaythroughUi = {
  listen: 'Escuchar',
  stop: 'Detener',
  walkThere: 'Caminar allá',
  hintOhTouch: 'Use el control táctil para caminar · Arrastre para girar la vista · Toque el suelo para caminar o a las personas para hablar',
  hintOhDesk: 'WASD caminar · Arrastre para orbitar · Desplace para acercar · Clic en el suelo para caminar · Shift+clic en monumentos para inspeccionar',
  hintFpTouch: 'Use el control táctil para caminar · Arrastre para mirar alrededor · Toque personas, animales o monumentos',
  hintFpDesk: 'WASD caminar · Arrastre para mirar alrededor · Pulse E o haga clic en personas, animales o monumentos del Templo',
  petLamb: 'Acariciar cordero',
  liftBasket: 'Alzar cesta',
  raiseFlask: 'Alzar frasco',
  liftShovel: 'Alzar pala',
  greet: 'Saludar',
  bow: 'Inclinarse',
  askWay: 'Pedir guía',
  rotLeft: 'Girar vista a la izquierda',
  rotRight: 'Girar vista a la derecha',
  shoulder: 'Baja',
  angled: 'Media',
  topdown: 'Cenital',
  chooseEra: 'Elegir época',
  completeBanner: '¡Recorrido completado!',
  playMode: 'Modo de juego',
  modeFp: '1.ª persona',
  modeOh: 'Vista aérea',
  modeStory: 'Relato',
  sfx: 'SFX',
  muted: 'Silencio',
  sfxTitle: 'Activar o silenciar sonidos del recorrido',
  detailsTitle: 'Vestimenta y halajá',
  exit: 'Salir',
  nearby: 'Cerca',
  arrived: '¡Llegó!',
  sheepGuideTitle: 'Guía halájica: ¿Qué buscar en el cordero?',
  sheepBlemishFound: 'Defecto hallado — Inspeccione otro cordero',
  sheepPickReady: '¡Elegir este cordero para Pésaj!',
  sheepPickPending: 'Seleccionar este cordero (revise primero los 4 puntos)',
  sheepCheckAll: '¡Sea minucioso! Inspeccione las 4 áreas (Edad, Ojos, Orejas y Patas) antes de certificar este cordero para el Altar.',
  bikkurimPrompt: (n: number) => `Coloque 4 frutos válidos de las Siete Especies en su cesta (${n}/4):`,
  payisPrompt: 'Círculo de Kohanim para Terumat HaDeshen: ¿cómo se une al conteo?',
  payisOne: 'Extender 1 dedo (nunca se cuenta a las personas directamente)',
  payisTwo: 'Extender 2 dedos para duplicar sus posibilidades',
  payisWrong: 'Un Kóhen sano extiende solo un dedo: extender dos cuenta como uno o se reserva únicamente para los enfermos (Yomá 23a). ¡Intente extender un dedo!',
  payisWon: 'El Memuné proclama «¡77!» y cuenta alrededor del círculo: 1… 24… 58… 77 — ¡su dedo ganó el Payis!',
  payisClaim: 'Tomar la pala Majtá de plata',
  goralPrompt: 'Extraer las dos suertes del Kalpí:',
  goralShake: 'Agitar el Kalpí',
  goralShaken: 'Las suertes están mezcladas dentro de la urna. ¡Sumerja ambas manos a la vez para extraerlas!',
  goralDraw: '¡Extraer ambas suertes!',
  goralDrawn: '¡La suerte «LaHashem» salió en su mano derecha! El Segán exclama jubilosamente: «¡Mi señor Kóhen Gadol, alce en alto su mano derecha!»',
  expand: 'Expandir',
  hide: 'Ocultar',
  complete: 'Completado',
  nextPrefix: 'Siguiente: ',
  replay: 'Repetir',
  templeSurroundings: 'Entorno del Templo',
  close: 'Cerrar',
  fullSources: 'Fuentes completas',
  keepWalking: 'Seguir caminando',
  followDir: 'Seguir indicaciones',
  sources: 'Fuentes',
  stepOf: (a: number, b: number) => `Paso ${a} / ${b}`,
  stepShort: (a: number, b: number) => `Paso ${a}/${b}`,
  continueStory: 'Continuar',
  continueWalk: 'Seguir caminando',
  completeJourney: 'Completar recorrido',
  toastGreet: '¡Saludó a los peregrinos y Kohanim cercanos!',
  toastBow: 'Se inclinó con reverencia mirando hacia el Santuario (Middot 2:3)',
  toastLamb: '¡Su cordero de Pésaj sin tacha brinca alegremente a su lado!',
  toastItem: '¡Alzó la ofrenda que lleva consigo!',
  toastHere: 'aquí mismo',
  toastDist: (m: number) => `a ~${m} m`,
  toastNext: (name: string, dir: string) => `Siguiente parada: ${name} (${dir}) — siga los puntos dorados o pulse «Caminar allá».`,
  vrDist: (m: number) => `A ${m} m`,
  vrNearby: 'Cerca: ',
  vrTeleport: 'Teletransportarse a la estación',
  vrOpenStation: 'Abrir diálogo de la estación',
  vrNextStep: 'Siguiente paso',
  vrPayisOne: 'Extender 1 dedo',
  vrPayisWon: '¡El Memuné proclamó «77» y su dedo ganó el sorteo del Payis!',
  vrGoralDraw: 'Extraer ambas suertes',
  vrSheepCert: 'Certificar este cordero',
  dirAhead: 'al frente',
  dirBehind: 'detrás',
  dirRight: 'a la derecha',
  dirBackRight: 'atrás a la derecha',
  dirLeft: 'a la izquierda',
  dirBackLeft: 'atrás a la izquierda',
  verbInspect: 'Leer la inscripción',
  verbSpeak: 'Hablar con',
  greetReplies: ['«¡Shalom aleijem!»', '«¡Brujim habaím!»', '«¡Jag Saméaj!»'],
  metersUnit: 'm',
  pressEToPrefix: '[E] ',
};

export const LOCALE_PLAYTHROUGHS: LocalePlaythroughPack = {
  playthroughs: ES_PLAYTHROUGHS,
  eraShortLabels: ES_ERA_SHORT_LABELS,
  sheepGuide: ES_SHEEP_GUIDE,
  sheepCandidates: ES_SHEEP_CANDIDATES,
  bikkurimItems: ES_BIKKURIM_ITEMS,
  stepInteractions: ES_STEP_INTERACTIONS,
  bystanders: ES_BYSTANDERS,
  bystanderDirections: ES_BYSTANDER_DIRECTIONS,
  ptUi: ES_PT_UI,
};

/** Las palabras de los minijuegos de los recorridos. La misma forma que en inglés en `playthroughMinigameText.ts`. */
export const MINIGAME_TEXT: MinigameText = {
  ui: {
    play: 'Jugar el minijuego',
    question: 'Mejor responder una pregunta',
    again: 'Jugar otra vez',
    calm: 'Sin reloj',
    calmHint: 'Juegue por turnos, a su ritmo. Nada se mueve por sí solo.',
    start: 'Empezar',
    keys: 'Las teclas del 1 al 9 pulsan los botones.',
    lesson: 'En este paso',
    about: 'Sobre este momento',
    perfect: '¡Perfecto!',
    good: '¡Muy bien hecho!',
    finished: '¡Ha terminado!',
    rating: '{0} de 3 granadas',
    streak: 'Seguidos: {0}',
  },
  lamb: {
    name: 'Examine los corderos',
    goal: 'Toque los cuernos, los ojos, las orejas o las patas para mirar con la lupa.',
    judge: 'Mire bien. ¿Está sano este lugar?',
    sound: 'Sano',
    blemish: 'No apto',
    again: 'Mire otra vez.',
    certify: 'Elegir este cordero',
    four: 'Revise los cuatro lugares antes de elegir.',
    other: 'Este no puede ofrecerse. Examine otro.',
    done: 'Un cordero macho sin defecto, en su primer año. Es apto para el Pésaj de su grupo.',
    fact: 'Un corte solo en la piel de la oreja no descalifica. Un corte en el cartílago, sí.',
  },
  seals: {
    name: 'Encuentre el sello',
    goal: '¿Qué sello compra la harina, el aceite y el vino de esta ofrenda?',
    ox: 'Un buey',
    ewe: 'Una oveja',
    ram: 'Un carnero',
    metzora: 'Los tres animales de un metzorá',
    pesach: 'Un Korbán Pésaj',
    egel: 'Ternero',
    zachar: 'Macho',
    gedi: 'Cabrito',
    chotei: 'Pecador',
    none: 'Ningún sello',
    egelFor: 'El sello «Ternero» sirve para todo el ganado vacuno, grande y pequeño.',
    zacharFor: 'El sello «Macho» sirve solo para carneros.',
    gediFor: 'El sello «Cabrito» sirve para ovejas y cabras, pero no para carneros.',
    choteiFor: 'El sello «Pecador» sirve para los tres animales de un metzorá.',
    noneFor: 'El Korbán Pésaj no lleva harina, aceite ni vino, así que no necesita sello.',
    redeem: 'Ahora usted es el encargado. Mida lo que vale el sello «{0}».',
    flour: 'Harina, décimos de efá',
    oil: 'Aceite, log',
    wine: 'Vino, log',
    more: 'Más: {0}',
    less: 'Menos: {0}',
    give: 'Entregar',
    tooMuch: 'Demasiado: {0}.',
    tooLittle: 'Muy poco: {0}.',
    done: '¡La medida exacta! Al anochecer los dos encargados se reúnen, y las monedas deben coincidir con los sellos.',
  },
  relay: {
    name: 'El relevo de los tazones',
    goal: 'Un tazón lleno sigue hacia el altar. Uno vacío regresa.',
    altar: 'Hacia el altar',
    back: 'De vuelta, a llenar',
    goldRow: 'A la fila de oro',
    full: 'Un tazón de plata lleno',
    empty: 'Un tazón de plata vacío',
    gold: 'Un tazón de oro',
    fullMsg: 'Este está lleno. Páselo hacia el altar.',
    emptyMsg: 'Este está vacío. Devuélvalo para que lo llenen.',
    goldMsg: 'Una fila es toda de plata o toda de oro. No se mezclan.',
    slow: '¡No se detenga! Los tazones no tienen base plana, para que nadie los deje en el suelo y la sangre no se cuaje.',
    done: 'Diez tazones sin parar, mientras los Leviím cantan el Halel. No tienen base plana, para que nadie los deje en el suelo.',
  },
  payis: {
    name: 'La cuenta del Payis',
    goal: 'Los Kohanim forman un círculo. ¿Qué extiende usted?',
    one: 'Un dedo',
    two: 'Dos dedos',
    thumb: 'El pulgar',
    twoMsg: 'Solo un Kohen débil o enfermo puede extender dos dedos, y aun así se le cuenta una sola vez. Extienda uno.',
    thumbMsg: 'En el Mikdash no se extiende el pulgar. Se aleja mucho de la mano, y un tramposo podría cambiar la cuenta.',
    follow: 'El Memuné levanta el turbante de un Kohen. La cuenta empieza en él, y el número es {0}. ¡Siga la luz!',
    where: 'La luz se apagó. Cuente {0} más. ¿Dónde termina la cuenta?',
    prev: 'Uno atrás',
    next: 'Uno adelante',
    here: 'Termina aquí',
    miss: 'Ahí no. Cuente {0} más desde la última luz.',
    trial: '¡Correcto! Eso fue para practicar. Ahora viene el Payis de verdad.',
    done: 'La cuenta termina en su dedo. ¡El Payis es suyo! Se cuentan dedos, porque a Israel no se le cuenta por cabezas.',
  },
  ketores: {
    name: 'Prepare la Ketóret',
    goal: 'Antes del servicio, Beit Avtinas preparaba la Ketóret en su cámara. Encuentre entre los frascos las once especias, la sal y la hierba del humo.',
    tzori: 'Bálsamo',
    tziporen: 'Uña aromática',
    chelbenah: 'Gálbano',
    levonah: 'Incienso',
    mor: 'Mirra',
    ketziah: 'Casia',
    nerd: 'Nardo',
    karkom: 'Azafrán',
    kosht: 'Costo',
    kilufah: 'Corteza aromática',
    kinamon: 'Canela',
    salt: 'Sal de Sodoma',
    smoke: 'Hierba del humo',
    honey: 'Miel',
    leaven: 'Levadura',
    maneh: 'Mané en la mezcla: {0}',
    chelbenahMsg: 'Su olor es áspero, y aun así debe estar. Un ayuno sin los pecadores de Israel no es ayuno.',
    honeyMsg: '¡Sin miel! Con una gota nadie podría resistir el aroma, pero la Torá prohíbe la miel sobre el altar.',
    leavenMsg: 'Ninguna levadura se quema sobre el altar.',
    saltMsg: 'Un cuarto de kav de sal de Sodoma se une a las especias.',
    smokeMsg: 'Un poco de esta hierba, y el humo sube recto como una vara.',
    grind: 'Ya están los 368 mané: uno por cada día del año y tres para Yom Kipur. Muela y diga: Hadek heitev, heitev hadek.',
    hadek: 'Hadek',
    heitev: 'Heitev',
    grindMsg: 'Mantenga el orden: Hadek heitev, heitev hadek.',
    done: 'Molido muy fino. Al moler se dice «Hadek heitev», porque la voz es buena para las especias.',
  },
  menorah: {
    name: 'Prepare la Menorá',
    goalFive: 'Dos lámparas quedan encendidas por ahora. Limpie las otras cinco.',
    lamp: 'Lámpara {0} desde el este',
    leave: 'Déjela. Las dos lámparas del este siguen encendidas en su lugar.',
    goalPause: 'Cinco lámparas están limpias. ¿Qué sigue?',
    wait: 'Esperar la sangre del Tamid',
    goOn: 'Limpiar enseguida las dos últimas',
    pauseMsg: 'Primero la sangre del Tamid. Va entre las cinco lámparas y las dos.',
    goalEast: 'La sangre del Tamid ya fue ofrecida. ¿Cuál de las dos limpia?',
    westMsg: '¡Déjela arder! Es el Ner HaMaaraví. Al atardecer la Menorá se enciende desde ella.',
    goalOil: '¿Cuánto aceite lleva cada lámpara?',
    quarter: 'Un cuarto de log',
    half: 'Medio log',
    whole: 'Un log entero',
    oilMsg: 'Medio log por lámpara, suficiente para la noche más larga del año.',
    goalEvening: 'Llega la tarde. ¿Desde qué lámpara enciende las demás?',
    eveningMsg: 'Desde el Ner HaMaaraví, la lámpara que siguió encendida.',
    done: 'Siete lámparas brillan, todas encendidas desde el Ner HaMaaraví. Según el Rambam, es la lámpara del medio.',
    east: 'Este',
    west: 'Oeste',
  },
  orchard: {
    name: 'Llene el Tene',
    goalTie: 'Los primeros frutos están maduros. Ate un junco a cada una de las Siete Especies.',
    goalPack: 'Llene la cesta de abajo hacia arriba. ¿Qué pone ahora?',
    packMsg: 'Todavía no. Desde abajo: cebada, trigo, aceitunas, dátiles, granadas e higos, con hojas entre ellos. Las uvas van por fuera, alrededor.',
    goalBasket: '¿Qué cesta trae?',
    gold: 'Oro',
    silver: 'Plata',
    willow: 'Sauce pelado',
    metalMsg: 'Los ricos traen oro y plata, y se les devuelve la cesta. La cesta de sauce del pobre queda para el Kohen.',
    willowMsg: 'Una cesta de sauce pelado queda para el Kohen junto con los frutos. A los ricos se les devuelven el oro y la plata.',
    done: 'Su Tene está lleno, cada especie en su lugar. ¡Ahora, a Yerushaláyim!',
  },
  tenufah: {
    name: 'La Tenufá de las primicias',
    goalLower: 'Usted dijo «Higadti hayom». La cesta sigue en su hombro. ¿Y ahora?',
    lower: 'Bajarla y tomarla del borde',
    early: 'Mecerla desde el hombro',
    earlyMsg: 'Primero se baja y se toma del borde. El Kohen pone la mano debajo, y entonces se hace la Tenufá.',
    goalWave: 'Llévela y tráigala hacia los cuatro lados. Arrastre la cesta o pulse un lado.',
    goalUp: 'Ahora súbala y bájela.',
    east: 'Este',
    south: 'Sur',
    west: 'Oeste',
    north: 'Norte',
    up: 'Arriba',
    down: 'Abajo',
    upMsg: 'Primero ida y vuelta hacia los cuatro lados. Después arriba y abajo.',
    againMsg: 'Hacia ese lado ya la llevó.',
    v1: '«Arami oved avi». Un arameo quiso destruir a mi padre.',
    v2: '«Los egipcios nos maltrataron».',
    v3: '«Clamamos a Hashem».',
    v4: '«Hashem nos sacó de Egipto».',
    v5: '«Nos dio esta tierra».',
    v6: '«Y ahora he traído las primicias de la tierra».',
    goalSet: 'La lectura terminó. ¿Dónde va la cesta?',
    set: 'Junto al altar',
    home: 'De vuelta a casa conmigo',
    setMsg: 'Se deja junto al altar. Después uno se inclina y sale.',
    bow: 'Inclinarse ante Hashem',
    done: 'Ida y vuelta para Aquel a quien pertenecen los cuatro lados, arriba y abajo para Aquel a quien pertenecen el cielo y la tierra.',
  },
  garments: {
    name: 'Cinco inmersiones, diez lavados',
    goal: '{0}. ¿Qué hace ahora?',
    s1: 'El Tamid de la mañana',
    s2: 'El servicio del día, adentro',
    s3: 'Los dos carneros',
    s4: 'Sacar la cuchara y la pala',
    s5: 'La Ketóret de la tarde y las lámparas',
    s6: 'El final del día',
    wash: 'Lavarse manos y pies',
    immerse: 'Desvestirse y sumergirse',
    gold: 'Ponerse el oro',
    white: 'Ponerse el lino blanco',
    own: 'Ponerse la ropa propia',
    garmentMsg: 'Lino blanco para el servicio de adentro, oro para el servicio de afuera.',
    orderMsg: 'En cada cambio se lava, se desviste, se sumerge y se viste. Ya vestido, se lava otra vez.',
    firstMsg: 'Llega con su propia ropa, así que antes de la primera inmersión no hay lavado.',
    lastMsg: 'Al final del día se lava manos y pies, se quita las vestiduras de oro y se pone su propia ropa. No hay una sexta inmersión.',
    immersions: 'Inmersiones: {0}',
    washings: 'Lavados: {0}',
    done: '¡Cinco inmersiones y diez lavados en un solo día!',
  },
  kalpi: {
    name: 'Saque las suertes',
    goalShake: 'Las dos suertes están en la Kalpí. Mézclelas.',
    shake: 'Agitar la Kalpí',
    goalDraw: 'Ahora saque con las dos manos a la vez.',
    left: 'Mano izquierda',
    right: 'Mano derecha',
    both: 'Las dos manos juntas',
    oneMsg: 'No una mano después de la otra. Las dos manos suben juntas.',
    callRight: 'La suerte «LaHashem» salió a la derecha. ¿Qué mano levanta?',
    callLeft: 'La suerte «LaHashem» salió a la izquierda. ¿Qué mano levanta?',
    raiseRight: 'Levantar la derecha',
    raiseLeft: 'Levantar la izquierda',
    raiseMsg: 'Levante la mano que tiene la suerte «LaHashem».',
    saidRight: 'El Segán dice: «¡Mi señor Kohen Gadol, levante su mano derecha!»',
    saidLeft: 'El jefe de la familia de turno dice: «¡Mi señor Kohen Gadol, levante su mano izquierda!»',
    goalPlace: 'Ahora ponga las suertes sobre los dos machos cabríos.',
    same: 'Cada una de su lado',
    cross: 'Cruzadas',
    placeMsg: 'La suerte de la derecha va sobre el macho cabrío de la derecha, y la de la izquierda sobre el de la izquierda.',
    doneRight: 'Proclama «¡LaHashem Jatat!» La derecha es una buena señal para Israel, y todos se alegran.',
    doneLeft: 'Proclama «¡LaHashem Jatat!» Unos años la suerte salía a la derecha, y otros a la izquierda.',
  },
  hazaos: {
    name: 'Una hacia arriba, siete hacia abajo',
    goalFirst: 'La primera aspersión. ¿Hacia dónde?',
    up: 'Hacia arriba',
    down: 'Hacia abajo',
    firstMsg: 'Primero una hacia arriba, y luego siete hacia abajo.',
    goalCount: 'Siga y lleve usted la cuenta. Después pulse «Terminado».',
    count: 'Ajat|Ajat veajat|Ajat ushtáyim|Ajat veshalosh|Ajat vearbá|Ajat vejamesh|Ajat vashesh|Ajat vasheva',
    heart: 'Guarde la cuenta en su corazón',
    finish: 'Terminado',
    beat: 'Espere a que la luz esté en el centro.',
    few: 'Todavía no. Ha contado {0} hacia abajo.',
    many: 'Son más de siete. Cuente de nuevo las de abajo.',
    done: 'Una hacia arriba y siete hacia abajo, k’matzlif (con movimiento de látigo), hacia el Kaporet y luego hacia el Parojet — apuntando hacia ellos, no sobre ellos. La primera se cuenta de nuevo con cada una de las demás, para no equivocarse.',
  },
  nisuch: {
    name: 'Vierta el agua y el vino',
    goalBowl: 'Dos tazones de plata están en el cuerno suroeste. ¿Cuál es para el agua?',
    west: 'El tazón del oeste',
    east: 'El tazón del este',
    bowlMsg: 'El agua va en el tazón del oeste y el vino en el del este. Si se cambiaron, el servicio igual es válido.',
    goalRaise: 'El pueblo le habla a usted. ¿Qué hace?',
    raise: 'Levantar la mano',
    low: 'Verter cerca del suelo',
    raiseMsg: '¡Levante la mano! Una vez un hombre vertió el agua sobre sus pies, y todo el pueblo le arrojó sus etroguim.',
    goalPour: 'Vierta los dos para que terminen juntos.',
    water: 'Agua',
    wine: 'Vino',
    waterMsg: 'El agua va adelantada. Vierta más vino.',
    wineMsg: 'El vino va adelantado. Vierta más agua.',
    done: '¡Terminaron juntos! La boquilla del vino es más ancha que la del agua, porque el vino fluye más despacio.',
  },
  trumpets: {
    name: 'Tekiá, Teruá, Tekiá',
    goal1: 'Tekiá: mantenga un sonido largo y parejo.',
    goal2: 'Teruá: toque tres sonidos cortos.',
    goal3: 'Tekiá: mantenga otra vez un sonido largo.',
    turn1: 'Primer sonido. ¿Qué toca?',
    turn2: 'Segundo sonido. ¿Qué toca?',
    turn3: 'Tercer sonido. ¿Qué toca?',
    sound: 'Trompeta',
    long: 'Un sonido largo',
    broken: 'Sonidos cortos y quebrados',
    shortMsg: 'Demasiado corto. Una Tekiá es larga y pareja.',
    longMsg: 'La Teruá se compone de sonidos cortos. Toque rápido.',
    orderMsg: 'El orden es Tekiá, Teruá, Tekiá.',
    done: 'Con Tekiá, Teruá y Tekiá el agua entra por Sháar HaMáyim.',
  },
  orchestra: {
    name: 'Forme el coro',
    goal: 'Dé un instrumento a cada Leví. ¿Cuál es el coro más pequeño permitido?',
    kinnor: 'Kinor',
    nevel: 'Nével',
    cymbal: 'Címbalo',
    add: 'Agregar: {0}',
    remove: 'Quitar uno',
    begin: 'Comenzar el canto',
    levi: 'Leviím: {0}',
    fewMsg: 'No menos de doce Leviím de pie cantan.',
    nevelFew: 'No menos de dos Nevalim.',
    nevelMany: 'No más de seis Nevalim.',
    kinnorFew: 'No menos de nueve Kinorot.',
    cymbalMsg: 'El címbalo es uno solo.',
    done: '¡El coro puede cantar! El más pequeño tiene nueve Kinorot, dos Nevalim y un címbalo, doce en total.',
  },
  signal: {
    name: 'Espere el címbalo',
    goal: 'El canto empieza solo cuando se han dado todas las señales.',
    e0: 'Todos en silencio',
    e1: 'Suenan las trompetas',
    e2: 'El Kohen se inclina para verter el vino',
    e3: 'El Segán agita el paño',
    e4: '¡Suena el címbalo!',
    sing: '¡Cantar!',
    wait: 'Esperar',
    early: 'Todavía no. Primero las trompetas, luego el vino, el paño y el címbalo.',
    late: 'El címbalo ya sonó. ¡Cante ahora!',
    round: '¡Bien cantado! Una vez más, y ahora cambia el ritmo.',
    done: 'Trompetas, vino, paño, címbalo, y luego el canto de los Leviím.',
  },
  lechem: {
    name: 'Nunca una mesa vacía',
    goal: 'Ellos retiran los panes viejos un palmo, y usted coloca los nuevos un palmo.',
    draw: 'Retirar los viejos',
    set: 'Colocar los nuevos',
    gapMsg: 'La mesa no debe quedar vacía. ¡Coloque los panes nuevos!',
    fullMsg: 'Aún no hay lugar. Espere a que se muevan los panes viejos.',
    second: 'La primera pila está cambiada. Ahora la segunda.',
    goalAfter: 'Los panes nuevos están en su lugar. ¿Qué va primero ahora?',
    burn: 'Quemar el incienso de los dos cuencos',
    share: 'Repartir los panes viejos',
    shareMsg: 'Primero el incienso sube sobre el altar. Después los panes se reparten entre los Kohanim.',
    done: '«Ante Mí, siempre». Una mano retiraba y la otra colocaba. Rabí Yosé dice que es «siempre» incluso con una pausa entre ambas.',
  },
  parah: {
    name: 'Siete hacia el Santuario',
    goal: 'Gire hacia la entrada del Santuario. Moje el dedo y luego rocíe.',
    left: 'Girar a la izquierda',
    right: 'Girar a la derecha',
    dip: 'Mojar',
    sprinkle: 'Rociar',
    dipMsg: 'Moje el dedo antes de cada aspersión.',
    aimMsg: 'Primero gire hasta quedar frente a la entrada del Santuario.',
    done: 'Siete aspersiones, y antes de cada una se moja el dedo.',
  },
};

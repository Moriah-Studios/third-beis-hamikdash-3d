/**
 * Spanish (`es`) overlay for Avodah Guide Part A (16 guides, 88 stages).
 * Translated directly from canonical English `src/data/avodahGuide.ts`
 * (and `sequences.ts` / `events.ts`). Mirrors `yiAvodahGuideA.ts` keys and
 * array lengths exactly. Reverent Divine Names only.
 */

import type { LocaleStageGuideOverlay } from './types';

export const ES_AVODAH_GUIDES_A: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  tamid: {
    daily_night_watch: {
      headline: '24 puestos de guardia nocturna protegen el Templo: Kohanim en 3 en el interior y Leviím en 21 fuera de la Azará.',
      facts: {
        who: 'Kohanim, Leviím y el Ish Har HaBayit',
        where: 'Beit HaMoked y el exterior de los portones de la Azará',
        rule: 'En Shabat las rondas se hacen con lámparas de aceite encendidas previamente, no con antorchas.',
      },
      steps: [
        'Los guardias se apostan en los 24 puestos distribuidos por Har HaBayit y la Azará.',
        'Dos patrullas sacerdotales recorren lados opuestos y se saludan: «Shalom, hakol shalom».',
      ],
      callouts: {
        tm_nw_guard: 'Puesto exterior de guardia levita',
        tm_nw_gate: 'Portón oriental de la Azará',
      },
    },
    daily_terumas_hadeshen: {
      headline: 'Primer Payis: un Kóhen descalzo retira las brasas consumidas en una Majtá de plata antes del alba.',
      facts: {
        who: 'El Kóhen que ganó el primer sorteo (Payis)',
        where: 'Parte superior del altar exterior → al este del pie del Kévesh',
        rule: 'Las cenizas permanecen junto a la rampa como señal milagrosa del servicio.',
      },
      steps: [
        'Se lavan las manos y los pies en el Kiyor y el Kóhen asciende descalzo y a solas.',
        'Se recogen brasas encendidas del interior y se apilan al este del pie de la rampa.',
      ],
      callouts: {
        tm_th_ash: 'Montón de ceniza (este del Kévesh)',
        tm_th_ramp: 'Majtá de plata y ascenso',
      },
    },
    daily_maarachah_kiyor: {
      headline: 'La rueda de Ben Katín eleva el Kiyor mientras los Kohanim se lavan manos y pies y disponen tres fuegos en el altar.',
      facts: {
        who: 'Kohanim del Mishmar matutino',
        where: 'Kiyor (entre el Ulam y el altar) y hogar del altar',
        rule: 'La mano derecha lava el pie derecho y la mano izquierda el pie izquierdo simultáneamente.',
      },
      steps: [
        'Se iza el Kiyor desde su cisterna nocturna mediante la rueda de Ben Katín.',
        'Se santifican manos y pies en sus doce grifos antes del servicio.',
        'Se disponen tres fuegos: la pira principal, las brasas para el Ketóret y la llama perpetua.',
      ],
      callouts: {
        tm_mk_kiyor: 'Kiyor · 12 grifos y rueda',
        tm_mk_fire: 'Tres Maarajot del altar',
      },
      shittos: [
        'Compare la rampa meridional estándar con el ascenso oriental según el Radak.',
      ],
    },
    daily_morning_tamid_slaughter: {
      headline: 'Al exclamar «¡Barkai!», el segundo Payis asigna a 13 Kohanim y se ofrece el cordero del Tamid inspeccionado 4 días.',
      facts: {
        who: 'El vigía y 13 Kohanim del segundo Payis',
        where: 'Argollas noroccidentales de la Azará',
        rule: 'El cordero se inspecciona 4 días en Lishkat HaTelaím; se sacrifica solo al abrirse el gran portón.',
      },
      steps: [
        'El vigía confirma que la luz del alba alcanza Jevrón («¡Barkai!»).',
        'Se inspecciona nuevamente el cordero y se le da de beber en una copa de oro.',
        'Se sacrifica al noroeste del altar y se recoge la sangre en un Mizrak.',
      ],
      callouts: {
        tm_ms_lamb: 'Cordero del Tamid matutino (argollas NO)',
        tm_ms_cup: 'Revisión de 4 días y copa de oro',
      },
    },
    daily_menorah_dishun: {
      headline: 'Se limpia el altar de oro en el Tení, se atienden 5 luminarias de la Menorah antes de arrojar la sangre y las últimas 2 después.',
      facts: {
        who: 'Dos Kohanim con las vasijas Tení y Kuz',
        where: 'Heijal (Menorah y altar de oro)',
        rule: 'La aspersión de la sangre del Tamid divide el cuidado de 5 luminarias y 2 luminarias.',
      },
      steps: [
        'Se retira la ceniza del altar de oro en el Tení dorado antes de quemar incienso.',
        'Se pasan las mechas y el aceite viejos al Kuz de oro, y se ponen aceite y mechas nuevos (5 luminarias, luego 2).',
        'La Ner HaMaaraví queda encendida para prender las demás al anochecer.',
      ],
      callouts: {
        tm_md_menorah: 'Menorah · 5 luminarias, luego 2',
        tm_md_altar: 'Tení de oro y limpieza del altar',
      },
      shittos: [
        'La Ner HaMaaraví depende de la orientación de la Menorah: segunda desde el este (E–O: Rabí, Ra’avad) o luminaria central (N–S: R’ Elazar b’R’ Shimón, Rambam).',
        'Alterne entre brazos diagonales rectos y brazos arqueados de la Menorah.',
      ],
    },
    daily_shema_ketores_payis: {
      headline: 'Tras el Shemá y los Diez Mandamientos, el tercer y cuarto Payis cuentan dedos para el Ketóret y los miembros.',
      facts: {
        who: 'Kohanim del Mishmar y el Memuné (supervisor)',
        where: 'Lishkat HaGazit (ilustrado aquí en el patio)',
        rule: 'Solo un Kóhen que nunca haya ofrecido Ketóret puede participar en el tercer Payis.',
      },
      steps: [
        'Se recitan una bendición, los Diez Mandamientos, el Shemá y las plegarias matutinas.',
        'El supervisor retira un turbante para marcar el inicio y cuenta los dedos extendidos.',
      ],
      callouts: {
        tm_sp_circle: 'Círculo de Kohanim (conteo de dedos)',
        tm_sp_memuneh: 'El Memuné levanta un turbante',
      },
    },
    daily_morning_ketores_eivarim: {
      headline: 'Resuena la Magrefá, la gente se retira del Heijal y asciende el fragante Ketóret matutino junto con los miembros.',
      facts: {
        who: 'Kóhen del Ketóret, Kóhen de las brasas y portadores de los miembros',
        where: 'Altar de oro (Heijal) y rampa del altar exterior',
        rule: 'Cada miembro se sala en la mitad occidental inferior del Kévesh antes de quemarse.',
      },
      steps: [
        'Se arroja la Magrefá como señal para que Kohanim y Leviím ocupen sus puestos.',
        'Se extienden las brasas y se quema el Ketóret adentro mientras todos se apartan.',
        'Se llevan los miembros salados del Tamid y la mitad del Javitin al fuego principal.',
      ],
      callouts: {
        tm_ke_incense: 'Nube matutina del Ketóret',
        tm_ke_altar: 'Altar de oro ante la Parojet',
      },
      shittos: [
        'Cambie entre el altar de Shemot (1×1×2) y el de Yejezkel (2×2×3 revestido de oro).',
      ],
    },
    daily_birkas_kohanim_shir: {
      headline: 'Los Kohanim bendicen a Israel con una sola bendición; suenan las trompetas, se vierte vino y los Leviím cantan el salmo del día.',
      facts: {
        who: 'Kohanim, Segán, Ben Arza y Leviím sobre el Duján',
        where: 'Peldaños del Ulam, Duján y esquina SO del altar',
        rule: 'Manos alzadas sobre las cabezas (el Kóhen Gadol no más arriba del Tzitz). La Mishná describe el Nombre tal como está escrito. Después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban (Yomá 39b).',
      },
      steps: [
        'Los Kohanim alzan sus manos y recitan los tres versículos como una sola bendición. El pueblo responde «Baruj Shem Kevod Maljutó» (Rashi, Sotá 40b) o «Baruj Hashem Elokim Elokei Yisrael» (Rambam, Tefilá 14:9).',
        'El Segán agita los paños, Ben Arza golpea el címbalo y las trompetas suenan sobre el vino.',
        'Los Leviím cantan el salmo designado de Shir Shel Yom.',
      ],
      callouts: {
        tm_bk_steps: 'Birkat Kohanim en los peldaños del Ulam',
        tm_bk_sig: 'Paños del Segán y címbalo de Ben Arza',
      },
      shittos: [
        'Compare la inscripción del Tzitz en 1 línea frente a 2 líneas en el Kóhen Gadol.',
      ],
    },
    daily_midday_korbanos: {
      headline: 'Entre los dos corderos del Tamid, los particulares traen Olot, Shelamim, Jatat y Asham.',
      facts: {
        who: 'Israelitas oferentes, Kohanim y Sanhedrín',
        where: 'Ezrat Kohanim (solo para Semijá, Shejitá y Tenufá)',
        rule: 'Ninguna ofrenda privada puede preceder al Tamid matutino ni seguir al Tamid vespertino.',
      },
      steps: [
        'El propietario apoya ambas manos sobre el animal y confiesa (Semijá).',
        'El Kóhen recibe la sangre en un Mizrak y la aplica según la ley de la ofrenda.',
      ],
      callouts: {
        tm_mk_mid: 'Semijá y recepción en el Mizrak',
        tm_mk_tables: 'Mesas de mármol y lavado',
      },
    },
    daily_afternoon_tamid_menorah: {
      headline: 'El segundo cordero se sacrifica a las 8½ horas y se ofrece a las 9½, con el Ketóret vespertino y el encendido de las 7 luminarias.',
      facts: {
        who: 'Kohanim y Leviím del Mishmar vespertino',
        where: 'Argollas nororientales y Menorah del Heijal',
        rule: 'Las luces arden de la tarde a la mañana; el vino y el Javitin restante acompañan al cordero.',
      },
      steps: [
        'Se sacrifica el segundo cordero en las argollas nororientales (8½ horas).',
        'Se ofrece el Ketóret vespertino y se encienden las siete luminarias de la Menorah.',
      ],
      callouts: {
        tm_at_menorah: 'Las 7 luminarias encendidas hasta el alba',
        tm_at_ketores: 'Ketóret vespertino',
      },
      shittos: [
        'Alterne entre brazos rectos y arqueados de la Menorah.',
      ],
    },
    daily_evening_neilah: {
      headline: 'Los miembros arden durante la noche mientras Ben Gever y los ancianos cierran los portones de la Azará desde adentro.',
      facts: {
        who: 'Ben Gever y los ancianos del Beit Av',
        where: 'Portón oriental de la Azará y losa de mármol de Beit HaMoked',
        rule: 'Las llaves permanecen bajo la losa del piso, encadenadas debajo de los ancianos que duermen.',
      },
      steps: [
        'Se levanta la losa de mármol por su argolla y se retiran las llaves de la Azará.',
        'Se cierran los portones desde adentro y se devuelven las llaves bajo la custodia de los ancianos.',
      ],
      callouts: {
        tm_en_gate: 'Portón de la Azará cerrado desde adentro',
        tm_en_keys: 'Llaves bajo custodia de los ancianos del Beit Av',
      },
    },
  },
  yom_kippur: {
    oath_of_kohen_gadol: {
      headline: 'Tras siete días apartado en Palhedrin, el Kóhen Gadol jura no alterar la Ley Oral.',
      facts: {
        who: 'Kóhen Gadol, ancianos del Beit Din y ancianos de la Kehuná',
        where: 'Cámara alta de Beit Avtinas (Yoma 1:5), mostrada aquí al aire libre, junto al Ulam',
        rule: 'Rociado con cenizas de Pará Adumá los días 3 y 7; permanece despierto toda la noche leyendo Iyov, Ezrá, Divrei HaYamim y Daniel.',
      },
      steps: [
        'Siete días de retiro preparan al Kóhen Gadol para la santidad interior.',
        'Los ancianos del Beit Din lo entregan al Mishmar y le toman el juramento.',
        'Ambas partes se apartan y lloran, por la pena de que alguna vez fuera necesaria la sospecha.',
      ],
      callouts: {
        yk_oath_kg: 'Kóhen Gadol en Bigdei Zahav',
        yk_oath_elders: 'Ancianos del Beit Din y Mishmar',
      },
    },
    morning_tamid: {
      headline: 'Inmersión #1: vestido con ocho prendas de oro, el Kóhen Gadol abre la jornada con el Tamid matutino.',
      facts: {
        who: 'Kóhen Gadol (con las ocho Bigdei Zahav)',
        where: 'Parte superior del altar exterior y Heijal',
        rule: 'Todo servicio de Yom Kipur es realizado estrictamente solo por el Kóhen Gadol.',
      },
      steps: [
        'Se sumerge, santifica manos y pies y viste las ocho prendas de oro.',
        'Ofrece el cordero del Tamid matutino, atiende la Menorah y quema el incienso matutino.',
      ],
      callouts: {
        yk_mt_altar: 'Fuego del altar y Tamid matutino',
        yk_mt_kg: 'Kóhen Gadol · Bigdei Zahav',
      },
      shittos: [
        '¿El toro y los siete corderos de Musaf acompañan al Tamid matutino (Rashi / Rabí Akiva) o siguen a la lectura de la Torá (Rambam)?',
        'Alterne entre las alturas del altar según Rabí Meir/Rambam (53/58 tefajim) y Rabí Yehudá (54/60 tefajim).',
      ],
    },
    white_linen: {
      headline: 'Inmersión #2: se despoja del oro y viste cuatro humildes prendas de lino blanco para la expiación interior.',
      facts: {
        who: 'Kóhen Gadol (cambio de oro → lino blanco)',
        where: 'Beit HaTevilá (techo de Parvá en el Segundo Templo)',
        rule: '«El acusador no puede volverse defensor»: no se lleva oro dentro del Kodesh HaKodashim.',
      },
      steps: [
        'Santifica manos y pies, se quita las vestiduras doradas y se sumerge por completo.',
        'Viste cuatro prendas de lino (lino Pelusín matutino) y vuelve a santificarse.',
      ],
      callouts: {
        yk_wl_kg: 'Cuatro prendas de lino (Bigdei Lavan)',
        yk_wl_screen: 'Cortina de lino para privacidad',
      },
    },
    first_viduy: {
      headline: 'Entre el Ulam y el altar, el Kóhen Gadol confiesa por sí mismo y por su familia sobre su toro.',
      facts: {
        who: 'Kóhen Gadol con su toro personal de Jatat',
        where: 'Entre los peldaños del Ulam y el altar exterior',
        rule: 'Al pronunciarse el Nombre explícito de Di-s, la multitud cae postrada y responde «Baruj Shem…».',
      },
      steps: [
        'Apoya firmemente ambas manos sobre la cabeza del toro mirando hacia el oeste.',
        'Recita el primer Viduy confesando pecados, iniquidades y rebeliones.',
      ],
      callouts: {
        yk_v1_bull: 'Toro del Kóhen Gadol',
        yk_v1_kg: 'Semijá y primer Viduy',
      },
    },
    goat_lottery: {
      headline: 'Dos suertes de oro eligen un macho cabrío para Hashem y otro para Azazel; lana carmesí marca a ambos antes del segundo Viduy.',
      facts: {
        who: 'Kóhen Gadol, Segán, Rosh Beit Av y el Kóhen que remueve la sangre',
        where: 'Al este del altar, lado norte (caja Kalpi)',
        rule: 'Tras el segundo Viduy y el sacrificio, se remueve la sangre del toro (memares) para que no se coagule.',
      },
      steps: [
        'Agita la caja Kalpi de madera y extrae ambas suertes doradas simultáneamente.',
        'Ata lana carmesí en la cabeza del macho cabrío para Azazel y en el cuello del destinado a Hashem.',
        'Recita el segundo Viduy sobre el toro, lo sacrifica, toma una Majtá de 3 kavim y recoge Jofiná.',
      ],
      callouts: {
        yk_lot_kalpi: 'Caja de suertes Kalpi y fichas de oro',
        yk_lot_goat: 'Macho cabrío para Azazel · tira carmesí',
        yk_lot_hashem: 'Macho cabrío para Hashem',
      },
    },
    inner_ketores: {
      headline: 'Entrada 1 de 4: llevando incienso sin encender —refutando a los Tzedukim— llena el Devir de nube.',
      facts: {
        who: 'Kóhen Gadol solo en lino blanco',
        where: 'Dentro del Kodesh HaKodashim (varas del Arón / Even HaShtiyah)',
        rule: 'El incienso debe verterse sobre las brasas estrictamente dentro del Devir, nunca afuera.',
      },
      steps: [
        'Lleva la Majtá de oro con brasas en su mano derecha y la cuchara con incienso en la izquierda.',
        'Coloca la Majtá entre las varas del Arón (o sobre la Even HaShtiyah) y vierte el incienso.',
      ],
      callouts: {
        yk_ik_pan: 'Majtá de oro y nube de humo',
        yk_ik_kg: 'Kóhen Gadol · Bigdei Lavan',
      },
      shittos: [
        'Cambie entre la Even HaShtiyah central y la ubicación occidental del Rambam.',
        'Compare las cortinas abiertas con las dos cortinas escalonadas de Amá Traksín.',
      ],
    },
    short_prayer: {
      headline: 'Saliendo de espaldas, se detiene en el Heijal para elevar una breve plegaria por lluvia, rocío y paz.',
      facts: {
        who: 'Kóhen Gadol solo',
        where: 'Heijal exterior, al este de la Parojet',
        rule: 'Se mantiene breve para que la nación que aguarda afuera no tema que haya perecido adentro.',
      },
      steps: [
        'Sale de espaldas del Kodesh HaKodashim manteniendo el rostro hacia el santuario.',
        'Eleva la breve plegaria pidiendo que no sean escuchadas las súplicas de los viajeros por clima seco.',
      ],
      callouts: {
        yk_sp_kg: 'Tefilá Ketzará',
        yk_sp_veil: 'Cara exterior de la Parojet',
      },
      shittos: [
        'Alterne entre cortinas abiertas y la doble Parojet plegada en sentidos opuestos.',
      ],
    },
    hazaos_par: {
      headline: 'Entrada 2 de 4: con movimiento de látigo (kematzlif), asperja la sangre del toro 1 hacia arriba y 7 hacia abajo, contando en voz alta.',
      facts: {
        who: 'Kóhen Gadol sosteniendo el Mizrak con sangre del toro',
        where: 'Kodesh HaKodashim, frente a la Kapóret y la Even HaShtiyah',
        rule: 'Cuenta en voz alta: «Uno; uno y uno; uno y dos…» hasta «uno y siete».',
      },
      steps: [
        'Recibe la sangre removida del toro de manos del Kóhen en el Heijal exterior.',
        'Asperja una vez hacia arriba y siete hacia abajo con movimiento kematzlif.',
      ],
      callouts: {
        yk_hp_target: '1 hacia arriba + 7 hacia abajo',
        yk_hp_kg: 'Conteo de cada aspersión en voz alta',
      },
      shittos: [
        'Compare la posición central frente a la occidental de la Even HaShtiyah y el Arón.',
      ],
    },
    hazaos_sair: {
      headline: 'Entrada 3 de 4: sangre del macho cabrío en el Devir, 8+8 ante la Parojet, cuernos del altar de oro y 7× sobre el oro despejado.',
      facts: {
        who: 'Kóhen Gadol con la sangre del toro y del macho cabrío',
        where: 'Devir → Parojet → Altar de oro → Yesod occidental',
        rule: 'Despeja las brasas de la superficie del altar de oro (teharó shel mizbéaj) antes de asperjar 7× directamente sobre el oro.',
      },
      steps: [
        'Asperja la sangre del macho cabrío 1 arriba + 7 abajo en el Devir, y luego 8+8 ante la Parojet.',
        'Mezcla ambas sangres, aplica en los 4 cuernos, asperja 7× sobre el oro despejado y vierte el resto en el Yesod occidental.',
      ],
      callouts: {
        yk_hs_veil: '8 + 8 hacia la Parojet',
        yk_hs_gold: 'Altar de oro · 4 cuernos y 7×',
      },
      shittos: [
        'Cambie entre el altar de oro de Shemot (1×1×2) y el de Yejezkel (2×2×3 revestido de oro).',
        'Alterne entre cortinas simples abiertas y la doble cortina escalonada de Amá Traksín.',
      ],
    },
    azazel: {
      headline: 'Los pecados de Israel se confiesan sobre el macho cabrío para Azazel; a la vez la carne del toro y del macho cabrío va a Beit HaDeshen.',
      facts: {
        who: 'Kóhen Gadol y el escolta designado (Ish Ití)',
        where: 'Peldaños y entrada del Ulam (tira carmesí) → desierto',
        rule: 'Los Emurim suben al altar exterior; la carne se quema fuera de los tres campamentos en Beit HaDeshen.',
      },
      steps: [
        'Confiesa los pecados de todo Israel sobre el macho cabrío vivo y lo entrega al Ish Ití.',
        'Prepara los Emurim en una fuente y saca los cuerpos del toro y del macho cabrío para quemarlos.',
        'Observa cómo la tira carmesí del Ulam se vuelve blanca al sellarse la expiación.',
      ],
      callouts: {
        yk_az_wool: 'La tira carmesí se vuelve blanca',
        yk_az_goat: 'Macho cabrío para Azazel e Ish Ití',
      },
    },
    torah_musaf: {
      headline: 'Inmersión #3: lee Ajarei Mot, Aj BeAsor y BeAsor de memoria con 8 bendiciones, y luego ofrece Musaf en oro.',
      facts: {
        who: 'Kóhen Gadol (cambio de blanco → Bigdei Zahav)',
        where: 'Ezrat Nashim (lectura) → Altar exterior (Musaf)',
        rule: 'No se enrolla el pergamino entre Ajarei Mot y Aj BeAsor; BeAsor (Bamidbar 29) se recita de memoria.',
      },
      steps: [
        'Lee la Torá en voz alta y pronuncia ocho bendiciones sobre el rollo.',
        'Se sumerge, vuelve a Bigdei Zahav y ofrece Musaf según el orden halájico elegido.',
      ],
      callouts: {
        yk_tm_altar: 'Musaf y Tamid vespertino',
        yk_tm_kg: 'Kóhen Gadol · 8 bendiciones',
      },
      shittos: [
        'Alterne entre el orden del Rambam (macho cabrío exterior y carneros tras la lectura) y Rashi / Rabí Akiva (toro y 7 corderos por la mañana).',
      ],
    },
    retrieve_vessels: {
      headline: 'Entrada 4 de 4: con el lino Hindí más liviano de la tarde, retira la cuchara dorada del incienso y la Majtá.',
      facts: {
        who: 'Kóhen Gadol (inmersión #4 · lino blanco Hindí)',
        where: 'Kodesh HaKodashim (última entrada del año)',
        rule: 'El lino matutino era Pelusín (12/18 mané); el vespertino es Hindí (800 zuz / 12 mané).',
      },
      steps: [
        'Se sumerge, viste lino blanco Hindí limpio y entra al Devir por cuarta vez.',
        'Toma tanto la Kaf vacía como la Majtá y las saca caminando de espaldas.',
      ],
      callouts: {
        yk_rv_vessels: 'Retiro de la Kaf y la Majtá',
        yk_rv_kg: 'Lino Hindí de la tarde',
      },
      shittos: [
        'Compare la ubicación central frente a la occidental de la Even HaShtiyah.',
      ],
    },
    evening_lamps: {
      headline: 'Inmersión #5: nuevamente de oro, quema el incienso vespertino, enciende la Menorah y es acompañado a casa con júbilo.',
      facts: {
        who: 'Kóhen Gadol y la multitud jubilosa de Jerusalén',
        where: 'Heijal (Menorah y altar de oro) → su hogar',
        rule: 'Marca la feliz conclusión de toda la Avodá de Yom Kipur.',
      },
      steps: [
        'Viste Bigdei Zahav, quema el Ketóret vespertino y enciende las siete luminarias de la Menorah.',
        'Se santifica, se quita las vestiduras sagradas y celebra el regreso a salvo con un banquete festivo.',
      ],
      callouts: {
        yk_el_menorah: 'Siete luminarias de la Menorah',
        yk_el_ketores: 'Ketóret vespertino',
      },
      shittos: [
        'Alterne entre los brazos rectos del Rambam y los brazos arqueados.',
        'Compare la base trípode del Rambam con la base de caja de Rashi.',
      ],
    },
  },
  korbanos: {
    korban_olah_semichah: {
      headline: 'Olá (Kodshei Kodashim): el dueño apoya ambas manos sobre el animal; sacrificio y recepción de sangre ocurren estrictamente al norte.',
      facts: {
        who: 'El dueño (Semijá) y el Kóhen (recepción)',
        where: 'Norte del altar (24 argollas en el pavimento)',
        rule: 'Se quema totalmente en el fuego: ni el dueño ni el Kóhen comen de su carne.',
      },
      steps: [
        'El dueño apoya firmemente ambas manos sobre la cabeza del animal y confiesa.',
        'Se sacrifica al norte del altar y se recoge toda la sangre directamente en un Mizrak.',
      ],
      callouts: {
        kb_os_ring: 'Argollas del norte (Kodshei Kodashim)',
        kb_os_bowl: 'El Mizrak recoge la sangre',
      },
    },
    korban_olah_zerikah: {
      headline: 'Dos lanzamientos en esquinas opuestas (NE y SO) bajo la línea roja alcanzan las cuatro paredes; el resto drena al Yesod.',
      facts: {
        who: 'El Kóhen que porta el Mizrak',
        where: 'Esquinas NE y SO bajo el Jut HaSikra → Yesod SO',
        rule: '«Dos aplicaciones que son cuatro»: cada lanzamiento moja dos paredes adyacentes.',
      },
      steps: [
        'Se arroja sangre del Mizrak a la esquina NE y luego a la esquina SO bajo la línea roja.',
        'Se vierte el resto de la sangre (Shirayim) por los dos orificios SO hacia Nájal Kidrón.',
      ],
      callouts: {
        kb_oz_sw: 'Esquina SO · bajo la línea roja y Yesod',
        kb_oz_line: 'Jut HaSikra (línea divisoria roja)',
      },
      shittos: [
        'Compare el Yesod parcial (norte y oeste) con el Yesod envolvente de Metzudat David.',
        'Compare 53/58 tefajim (Rabí Meir/Rambam) frente a 54/60 (Rabí Yehudá).',
      ],
    },
    korban_chatas_karnos: {
      headline: 'Jatat exterior: avanzando hacia la derecha sobre el Sovev, el Kóhen aplica sangre con el dedo en los cuatro cuernos superiores.',
      facts: {
        who: 'El Kóhen (comido por Kohanim varones dentro de la Azará)',
        where: 'Saliente del Sovev · cuernos SE → NE → NO → SO',
        rule: 'Se aplica directamente con el índice derecho sobre la línea roja, nunca arrojada desde un recipiente.',
      },
      steps: [
        'Se asciende por el Kévesh y se gira a la derecha hacia el saliente del Sovev.',
        'Se moja el índice derecho en el Mizrak antes de tocar cada uno de los cuatro cuernos.',
        'Se vierten los Shirayim en el Yesod meridional.',
      ],
      callouts: {
        kb_ck_horn: 'Cuerno sobre el Jut HaSikra',
        kb_ck_sovev: 'Saliente del Sovev (giro a la derecha)',
      },
      shittos: [
        'Alterne entre el Kévesh meridional y el ascenso oriental según el Radak.',
        'Compare la altura de los cuernos: 53/58 frente a 54/60 tefajim.',
      ],
    },
    korban_chatas_pnimis: {
      headline: 'Jatat interior (incluye Seirei Avodá Zará): 7× hacia la Parojet, cuernos del altar de oro y quema afuera.',
      facts: {
        who: 'Kóhen Gadol (toro o macho cabrío quemado fuera de 3 campamentos)',
        where: 'Heijal (Parojet y altar de oro) → Yesod occidental → Beit HaDeshen',
        rule: 'La carne nunca se come; se quema por completo en Beit HaDeshen.',
      },
      steps: [
        'Se asperja siete veces con el dedo hacia la Parojet.',
        'Se aplica sangre sobre los cuatro cuernos del altar de oro.',
        'Se vierte el resto en el Yesod occidental del altar exterior y la carne se quema en Beit HaDeshen.',
      ],
      callouts: {
        kb_cp_veil: '7× hacia la Parojet',
        kb_cp_altar: 'Altar de oro · 4 cuernos',
      },
      shittos: [
        'Alterne entre el altar de Shemot (1×1×2) y el de Yejezkel (2×2×3 revestido de oro).',
      ],
    },
    korban_hefsheit_tables: {
      headline: 'En Beit HaMitbajayim las ofrendas se desuellan en ganchos de hierro sobre vigas de cedro, se lavan en mesas de mármol y se salan.',
      facts: {
        who: 'Kohanim del Mishmar',
        where: '8 pilares bajos y 8 mesas de mármol (norte) → Kévesh',
        rule: 'Toda ofrenda requiere sal (Vayikrá 2:13).',
      },
      steps: [
        'Se cuelga la ofrenda en ganchos de hierro, se desuella y se divide en miembros.',
        'Se enjuagan las entrañas en las ocho mesas de mármol y se lavan las patas.',
        'Se salan todos los miembros en la mitad occidental inferior de la rampa.',
        'Se suben los miembros salados por el Kévesh y se disponen sobre el fuego de la Maarájá Guedolá.',
      ],
      callouts: {
        kb_ht_tables: 'Mesas de mármol para lavado',
        kb_ht_hooks: 'Pilares bajos y ganchos de hierro',
      },
    },
    korban_shelamim_todah: {
      headline: 'Los Shelamim privados y la Todá de 40 panes son Kodashim Kalim; solo los dos Shelamim comunitarios de Shavuot son Kodshei Kodashim.',
      facts: {
        who: 'Dueño y familia (Todá: 1 día y noche; Shelamim: 2 días y 1 noche)',
        where: 'Sacrificio en cualquier lugar de la Azará; consumo por toda Jerusalén',
        rule: 'La Todá incluye 40 panes (30 matzá, 10 jametz); 4 corresponden al Kóhen.',
      },
      steps: [
        'Se sacrifica en cualquier lugar de la Azará y se aplica la sangre (2 aplicaciones = 4).',
        'Se mecen juntas las grasas, el pecho y el muslo derecho (con las manos del Kóhen debajo).',
      ],
      callouts: {
        kb_st_wave: 'Tenufá (manos bajo manos)',
        kb_st_loaves: '40 panes de Todá (4 clases)',
      },
    },
    korban_menachos: {
      headline: 'Harina fina, aceite e incienso llegan a la esquina SO para Hagashá y el puñado Kómetz de 3 dedos.',
      facts: {
        who: 'El Kóhen (comido dentro de la Azará por Kohanim varones)',
        where: 'Cuerno suroccidental (esquina de Hagashá)',
        rule: '5 Menajot voluntarias (Sólet, Majavat, Marjeshet, Jalot/Rekikín) más Jotei, Kohanim y Nesajim.',
      },
      steps: [
        'Se acerca la vasija al borde del cuerno suroccidental (Hagashá).',
        'Se toma un puñado raso (Kómetz) con los tres dedos medios.',
        'Se queman el Kómetz y toda la Levoná; los Kohanim comen el resto.',
      ],
      callouts: {
        kb_mn_corner: 'Esquina SO de Hagashá',
        kb_mn_kometz: 'Kómetz de 3 dedos y Levoná',
      },
    },
    korban_haof: {
      headline: 'Las ofrendas de aves usan Meliká con la uña del pulgar: la Olá arriba en el SE y la Jatat abajo en el SO.',
      facts: {
        who: 'El Kóhen que realiza la Meliká (sin cuchillo)',
        where: 'Olá: SE sobre la línea roja · Jatat: SO bajo la línea roja',
        rule: 'La Olá separa la cabeza y arroja el buche al este; la Jatat deja la cabeza unida y se come.',
      },
      steps: [
        'Se corta la nuca desde atrás con la uña del pulgar derecho del Kóhen (Meliká).',
        'Se escurre la Olá arriba en el SE; se asperja y escurre la Jatat abajo en el SO.',
      ],
      callouts: {
        kb_hf_se: 'Esquina superior SE · Olát HaOf',
        kb_hf_line: 'Bajo la línea · Jatat HaOf SO',
      },
    },
    korban_asham: {
      headline: 'Seis Ashamot (se muestra Asham Guezeilot con capital más un quinto) se sacrifican al norte y se comen en la Azará.',
      facts: {
        who: 'El dueño (restitución más un quinto) y Kohanim varones',
        where: 'Sacrificio al norte → esquinas NE y SO bajo la línea',
        rule: 'Se come dentro de la Azará durante un día y una noche hasta la medianoche.',
      },
      steps: [
        'Se devuelve el capital sustraído más una quinta parte (Jómesh) antes de ofrecer.',
        'Se sacrifica al norte y se arroja la sangre en dos aplicaciones que son cuatro.',
      ],
      callouts: {
        kb_as_ram: 'Carnero del Asham (Kodshei Kodashim)',
        kb_as_silver: 'Capital + restitución de 1/5',
      },
    },
    korban_bechor_maaser: {
      headline: 'Bejor, Maaser Beheimá y Pésaj comparten un único vertido frente al Yesod (Mataná Ajat).',
      facts: {
        who: 'Kóhen (Bejor), dueño (Maaser), grupo inscrito (Pésaj)',
        where: 'Sacrificio en cualquier punto de la Azará; muro oeste sobre el Yesod',
        rule: 'Cada décimo animal que sale del corral se marca con ocre rojo (Sikra).',
      },
      steps: [
        'Se marca cada décimo animal que sale del corral con ocre rojo.',
        'Se vierte la sangre una sola vez limpiamente frente a un muro que tenga Yesod abajo.',
      ],
      callouts: {
        kb_bm_pour: 'Un solo vertido (Mataná Ajat)',
        kb_bm_pen: 'El décimo marcado con Sikra',
      },
    },
  },
  sukkos: {
    sukkos_lampstands: {
      headline: 'Como en el Segundo Templo, jóvenes Kohanim suben por escaleras y vierten aceite en cuatro cuencos de oro sobre cada candelabro.',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'Como en el Segundo Templo, jóvenes Kohanim suben por escaleras y vierten aceite en cuatro cuencos de oro en lo alto de cada candelabro.',
        'Las mechas se hacen con las prendas desgastadas de los Kohanim.',
        'Aquella luz iluminaba antaño cada patio de Jerusalén.',
        'Aquí las luminarias se alzan en el patio exterior.',
      ],
      callouts: {
        sukkos_lampstands_main: 'Los candelabros de oro',
        sukkos_lampstands_ctx: 'Cincuenta amot de altura',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
    sukkos_torch_dance: {
      headline: 'Como en el Segundo Templo, hombres piadosos y de buenas obras bailan con antorchas encendidas en las manos.',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'Como en el Segundo Templo, hombres piadosos y de buenas obras bailan con antorchas encendidas en las manos.',
        'Los Leviím tocan arpas, liras, címbalos e incontables instrumentos más (la Mishná Suká 5:4 menciona también trompetas; Rambam, Lulav 8:13 las omite, pues las trompetas corresponden a los Kohanim según Bamidbar 10:8).',
        'Aquí permanecen sobre los ocho peldaños del portón interior.',
      ],
      callouts: {
        sukkos_torch_dance_main: 'La danza de las antorchas',
        sukkos_torch_dance_ctx: 'Arpas, liras y címbalos',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
    sukkos_trumpets: {
      headline: 'En el Segundo Templo dos Kohanim tocaban tekiá, teruá y tekiá al cantar el gallo, en el Portón Superior, el décimo escalón y el patio.',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'En el Segundo Templo dos Kohanim tocaban tekiá, teruá y tekiá al cantar el gallo, en el Portón Superior, en el décimo escalón y en el patio.',
        'En el portón oriental se volvían hacia el oeste y decían: «En cuanto a nosotros, nuestros ojos están puestos en Hashem».',
        'Aquí se encuentran dentro del portón oriental del patio exterior.',
      ],
      callouts: {
        sukkos_trumpets_main: 'Trompetas al cantar el gallo',
        sukkos_trumpets_ctx: 'En el portón que sale hacia el oriente',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
    sukkos_shiloach_drawing: {
      headline: 'Yeshayahu promete: «Sacarán agua con alegría de los manantiales de la salvación».',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'Yeshayahu promete: «Sacarán agua con alegría de los manantiales de la salvación».',
        'Como en el Segundo Templo, un Kóhen llena un frasco dorado con tres log de agua del Shiloáj y el pueblo sube con él.',
        'Al llegar al Portón del Agua, las trompetas hacen sonar tekiá, teruá y tekiá.',
      ],
      callouts: {
        sukkos_shiloach_drawing_main: 'Sacando agua del Shiloáj',
        sukkos_shiloach_drawing_ctx: '«Sacarán agua con alegría»',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
    sukkos_nisuch_hamayim: {
      headline: 'El agua del Shiloáj se vierte en el Sefel occidental de plata junto al vino; «¡Alce su mano!» recuerda al Tzeduki.',
      facts: {
        who: 'El Kóhen que lleva el frasco dorado de 3 log',
        where: 'Cuerno SO del altar · Sefel occidental de plata',
        rule: 'Tras el incidente en que un Tzeduki vertió el agua sobre sus pies y fue apedreado con etrogim, la multitud observa atentamente.',
      },
      steps: [
        'Sube por la rampa y gira a la izquierda hacia la esquina SO.',
        'Vierte el agua en el cuenco occidental mientras el vino se vierte en el oriental.',
      ],
      callouts: {
        sk_nw_water: 'Sefel occidental · agua',
        sk_nw_wine: 'Sefel oriental · vino',
      },
    },
    sukkos_hoshanos: {
      headline: 'Durante los 70 toros de Musaf, los Kohanim rodean el altar adornado de sauces: con Lulavim (R’ Elazar, Rambam) o con Aravot (R’ Janiná, Rav Najmán).',
      facts: {
        who: 'Kohanim que rodean en sentido antihorario (por la derecha)',
        where: 'Alrededor del altar exterior bajo sauces de 11 amot',
        rule: '1 vuelta los días 1–6; 7 vueltas en Hoshaná Rabá (día 7).',
      },
      steps: [
        'Se yerguen altas ramas de sauce de Motzá de 11 amot curvadas sobre el borde del altar.',
        'Se rodea cantando «Aná Hashem hoshía na» (7× el día 7).',
      ],
      callouts: {
        sk_ho_circuit: 'Vuelta al altar (alterne Lulav / Aravá)',
        sk_ho_willow: '70 toros de Musaf en 7 días',
      },
      shittos: [
        'Intercambie en vivo a los Kohanim en 3D entre Lulav y Etrog (R’ Elazar / Rambam) y altas Aravot (R’ Janiná / Rav Najmán).',
      ],
    },
    sukkos_shabbos_barrel: {
      headline: 'En Shabat no se saca el agua.',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'En Shabat no se saca el agua.',
        'Como en el Segundo Templo, un tonel de oro no santificado se llena del Shiloáj el viernes y se guarda en una cámara.',
        'La mañana de Shabat un Kóhen llena de él el frasco dorado de tres log, sube la rampa, gira a la izquierda y vierte el agua en el cuenco occidental de plata.',
        'Si el tonel se derramaba o quedaba descubierto, se llenaba del Kiyor.',
      ],
      callouts: {
        sukkos_shabbos_barrel_main: 'El tonel dorado de Shabat',
        sukkos_shabbos_barrel_ctx: 'Agua guardada desde el viernes, no extraída en Shabat',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
    sukkos_water_gate: {
      headline: 'Como en el Segundo Templo, los Kohanim reciben el frasco de agua en el portón meridional con tekiá, teruá y tekiá.',
      facts: {
        who: 'Kohanim, Leviím, ancianos y alegres peregrinos',
        where: 'Ezrat Nashim, Portón del Agua y altar exterior',
        rule: '«Quien no ha visto Simjat Beit HaShoevá jamás ha visto alegría en su vida».',
      },
      steps: [
        'Como en el Segundo Templo, los Kohanim reciben el frasco de agua en el portón meridional con tekiá, teruá y tekiá.',
        'Siga las fuentes halájicas principales citadas abajo.',
      ],
      callouts: {
        sukkos_water_gate_main: 'Trompetas en el Portón del Agua',
        sukkos_water_gate_ctx: 'En el portón sur del patio exterior',
      },
      shittos: [
        'Alterne entre Lulav y Aravá para las rondas de Hoshanot alrededor del altar.',
      ],
    },
  },
  pesach: {
    pesach_three_groups: {
      headline: 'El Tamid vespertino se ofrece primero.',
      facts: {
        who: 'Todo Israel en tres grupos, Kohanim y Leviím',
        where: 'Patio de la Azará (hileras de Kohanim con Mizrakim de oro y plata)',
        rule: 'Sacrificado el 14 de Nisán por la tarde en tres turnos mientras los Leviím cantan el Hallel.',
      },
      steps: [
        'El Tamid vespertino se ofrece primero.',
        'Luego entra el primer grupo, la Azará se llena y se cierran los portones.',
        'Las trompetas hacen sonar tekiá, teruá y tekiá.',
        'Cuando sale el primer grupo entra el segundo, y después el tercero: «toda la asamblea de la congregación de Israel».',
      ],
      callouts: {
        pesach_three_groups_main: 'Tres grupos llenan la Azará',
        pesach_three_groups_ctx: 'Los portones se cierran tras cada grupo',
      },
    },
    pesach_mizrakim: {
      headline: 'Un israelita sacrifica el cordero y un Kóhen recoge la sangre.',
      facts: {
        who: 'Todo Israel en tres grupos, Kohanim y Leviím',
        where: 'Patio de la Azará (hileras de Kohanim con Mizrakim de oro y plata)',
        rule: 'Sacrificado el 14 de Nisán por la tarde en tres turnos mientras los Leviím cantan el Hallel.',
      },
      steps: [
        'Un israelita sacrifica el cordero y un Kóhen recoge la sangre.',
        'Los Kohanim forman hileras desde allí hasta el altar.',
        'Una hilera sostiene solo cuencos de plata y la siguiente solo de oro.',
        'Cada Kóhen toma un cuenco lleno y devuelve uno vacío.',
      ],
      callouts: {
        pesach_mizrakim_main: 'Una hilera de plata y otra de oro',
        pesach_mizrakim_ctx: 'Cuencos que no pueden apoyarse en el suelo',
      },
    },
    pesach_hallel: {
      headline: 'Mientras se presentan las ofrendas, los Leviím cantan el Hallel.',
      facts: {
        who: 'Todo Israel en tres grupos, Kohanim y Leviím',
        where: 'Patio de la Azará (hileras de Kohanim con Mizrakim de oro y plata)',
        rule: 'Sacrificado el 14 de Nisán por la tarde en tres turnos mientras los Leviím cantan el Hallel.',
      },
      steps: [
        'Mientras se presentan las ofrendas, los Leviím cantan el Hallel.',
        'Si lo concluyen lo recomienzan, y luego una tercera vez, aunque en realidad nunca llegaron a una tercera.',
        'Una flauta toca delante del altar.',
      ],
      callouts: {
        pesach_hallel_main: 'Hallel en cada grupo',
        pesach_hallel_ctx: 'Al terminar, vuelven a comenzar',
      },
    },
    pesach_maklos: {
      headline: 'Desuello en ganchos de hierro o varas compartidas al hombro; si Érev Pésaj cae en Shabat, los grupos aguardan hasta el anochecer.',
      facts: {
        who: 'Grupos de peregrinos (Jaburot) y Kohanim y Leviím asistentes',
        where: 'Ganchos de Beit HaMitbajayim y patio de la Azará',
        rule: 'Jaguigat Arbaá Asar en días hábiles cuando es preciso; la Azará se lava tras el tercer grupo.',
      },
      steps: [
        'Se cuelga cada cordero de Pésaj en ganchos de hierro o en una vara lisa apoyada en los hombros.',
        'Se lava a fondo el patio de la Azará al concluir el tercer grupo.',
      ],
      callouts: {
        ps_mk_staves: 'Ganchos de hierro y varas lisas',
        ps_mk_wash: 'Lavado del piso pétreo de la Azará',
      },
    },
  },
  shavuos: {
    shavuos_procession: {
      headline: 'Un buey camina delante de ellos, con sus cuernos revestidos de oro y una corona de olivo sobre su cabeza.',
      facts: {
        who: 'Peregrinos de Bikurim, Kohanim y Leviím',
        where: 'Camino de los peregrinos → Ezrat Kohanim y altar',
        rule: 'Los Bikurim inauguran la temporada; Shtei HaLejem permiten el trigo nuevo dentro del Mikdash.',
      },
      steps: [
        'Un buey camina delante de ellos, con sus cuernos revestidos de oro y una corona de olivo sobre su cabeza.',
        'Una flauta toca hasta que llegan a Har HaBayit.',
        'Allí cada uno alza su cesta sobre su propio hombro.',
      ],
      callouts: {
        shavuos_procession_main: 'La procesión de los Bikurim',
        shavuos_procession_ctx: 'Un buey de cuernos dorados abre la marcha',
      },
    },
    shavuos_mikra_bikkurim: {
      headline: 'Los Leviím cantan: «Te exaltaré, Hashem, porque me has levantado».',
      facts: {
        who: 'Peregrinos de Bikurim, Kohanim y Leviím',
        where: 'Camino de los peregrinos → Ezrat Kohanim y altar',
        rule: 'Los Bikurim inauguran la temporada; Shtei HaLejem permiten el trigo nuevo dentro del Mikdash.',
      },
      steps: [
        'Los Leviím cantan: «Te exaltaré, Hashem, porque me has levantado».',
        'El hombre baja la cesta del hombro y la sostiene por el borde.',
        'El Kóhen coloca su mano debajo de ella y la mecen juntos.',
      ],
      callouts: {
        shavuos_mikra_bikkurim_main: 'La declaración sobre las primicias',
        shavuos_mikra_bikkurim_ctx: 'Mecidas al costado del altar',
      },
    },
    shavuos_shtei_halechem: {
      headline: 'Dos panes de jametz se mecen dos veces con los dos corderos: los únicos Shelamim comunitarios (Kodshei Kodashim).',
      facts: {
        who: 'El Kóhen que mece los panes y los corderos',
        where: 'Al este del altar (mesa de los panes)',
        rule: 'Mecidos vivos (Tenufá beJayim) y de nuevo tras el sacrificio; comidos solo adentro por Kohanim varones.',
      },
      steps: [
        'Se mecen los dos panes de jametz junto a los dos corderos vivos.',
        'Se sacrifican al norte y se mecen nuevamente con pecho y muslo; un pan corresponde al Kóhen Gadol.',
      ],
      callouts: {
        sv_sl_loaves: 'Dos panes de jametz (7×4 tefajim)',
        sv_sl_lambs: 'Kivsei Atzéret (Kodshei Kodashim)',
      },
    },
    shavuos_new_harvest: {
      headline: 'El segundo día de Pésaj, el Ómer permite el grano nuevo en todo otro lugar.',
      facts: {
        who: 'Peregrinos de Bikurim, Kohanim y Leviím',
        where: 'Camino de los peregrinos → Ezrat Kohanim y altar',
        rule: 'Los Bikurim inauguran la temporada; Shtei HaLejem permiten el trigo nuevo dentro del Mikdash.',
      },
      steps: [
        'El segundo día de Pésaj, el Ómer permite el grano nuevo en todo otro lugar.',
        'Los dos panes lo permiten dentro del Mikdash.',
        'Desde entonces las ofrendas de harina se traen del trigo nuevo y se aceptan las primicias.',
      ],
      callouts: {
        shavuos_new_harvest_main: 'Grano nuevo en el Mikdash',
        shavuos_new_harvest_ctx: 'Los dos panes inauguran la nueva cosecha',
      },
    },
  },
  hakhel: {
    hakhel_bimah: {
      headline: 'Trompetas resuenan por toda Jerusalén para congregar al pueblo.',
      facts: {
        who: 'El rey de Israel, el Kóhen Gadol y cada hombre, mujer y niño',
        where: 'Bimá de madera en Ezrat Nashim (Ezrat Israel en el Segundo Templo)',
        rule: 'Se celebra al concluir la Shmitá en Sukot; el rey lee secciones selectas de Devarim.',
      },
      steps: [
        'Trompetas resuenan por toda Jerusalén para congregar al pueblo.',
        'Una gran plataforma de madera se levanta en el patio exterior.',
        '«Congreguen al pueblo: a los hombres, a las mujeres, a los niños y al extranjero que esté en sus puertas».',
        'También se trae a los niños pequeños, para dar recompensa a quienes los traen.',
      ],
      callouts: {
        hakhel_bimah_main: 'Una plataforma de madera',
        hakhel_bimah_ctx: 'Las trompetas convocan a la nación',
      },
    },
    hakhel_passing_scroll: {
      headline: 'El asistente de la sinagoga toma el Sefer Torá y lo entrega al jefe de la sinagoga.',
      facts: {
        who: 'El rey de Israel, el Kóhen Gadol y cada hombre, mujer y niño',
        where: 'Bimá de madera en Ezrat Nashim (Ezrat Israel en el Segundo Templo)',
        rule: 'Se celebra al concluir la Shmitá en Sukot; el rey lee secciones selectas de Devarim.',
      },
      steps: [
        'El asistente de la sinagoga toma el Sefer Torá y lo entrega al jefe de la sinagoga.',
        'Este lo pasa al Segán, el Segán al Kóhen Gadol y el Kóhen Gadol al rey.',
      ],
      callouts: {
        hakhel_passing_scroll_main: 'El rollo pasa de mano en mano hasta el rey',
        hakhel_passing_scroll_ctx: 'De mano en mano, para honrarla',
      },
    },
    hakhel_king_reads: {
      headline: 'El rey lee desde el inicio de Devarim hasta el Shemá, luego «Vehayá im shamoa», los diezmos, el pasaje del rey, las bendiciones y las maldiciones.',
      facts: {
        who: 'El rey de Israel, el Kóhen Gadol y cada hombre, mujer y niño',
        where: 'Bimá de madera en Ezrat Nashim (Ezrat Israel en el Segundo Templo)',
        rule: 'Se celebra al concluir la Shmitá en Sukot; el rey lee secciones selectas de Devarim.',
      },
      steps: [
        'El rey lee desde el inicio de Devarim hasta el Shemá, luego «Vehayá im shamoa», los diezmos, el pasaje del rey, las bendiciones y las maldiciones.',
        'Puede leer sentado.',
      ],
      callouts: {
        hakhel_king_reads_main: 'El rey lee Devarim',
        hakhel_king_reads_ctx: 'Desde «Eleh HaDevarim» hasta las bendiciones y maldiciones',
      },
    },
    hakhel_as_at_sinai: {
      headline: 'Tras la lectura se dicen ocho bendiciones: por la Torá, la Avodá, el agradecimiento, las festividades, el Mikdash, Israel, los Kohanim y la plegaria.',
      facts: {
        who: 'El rey de Israel, el Kóhen Gadol y cada hombre, mujer y niño',
        where: 'Bimá de madera en Ezrat Nashim (Ezrat Israel en el Segundo Templo)',
        rule: 'Se celebra al concluir la Shmitá en Sukot; el rey lee secciones selectas de Devarim.',
      },
      steps: [
        'Tras la lectura siguen ocho bendiciones: por la Torá, la Avodá, el agradecimiento, las festividades, el Mikdash, Israel, los Kohanim y la plegaria.',
        'El Rambam escribe que todos deben escuchar con reverencia y temblorosa alegría, como el día en que la Torá fue entregada en el Sinaí, como si la oyeran de Hashem.',
      ],
      callouts: {
        hakhel_as_at_sinai_main: 'Como el día en que fue entregada',
        hakhel_as_at_sinai_ctx: 'Ocho bendiciones tras la lectura',
      },
    },
  },
  yovel: {
    yovel_sanhedrin: {
      headline: '«Restauraré a sus jueces como al principio».',
      facts: {
        who: 'El Gran Sanhedrín y todo Israel',
        where: 'Lishkat HaGazit y toda la Tierra',
        rule: 'En Yom Kipur del año 50, el shofar proclama la libertad y el retorno ancestral.',
      },
      steps: [
        '«Restauraré a sus jueces como al principio».',
        'Setenta y un ancianos se sientan en semicírculo para que todos puedan verse entre sí, y dos escribas permanecen frente a ellos.',
        'Solo el Gran Beit Din cuenta los años y santifica el quincuagésimo.',
        'Yejezkel no describe su cámara, por lo que aquí se muestran en el patio exterior.',
      ],
      callouts: {
        yovel_sanhedrin_main: 'El Sanhedrín santifica el año',
        yovel_sanhedrin_ctx: 'Setenta y uno en semicírculo',
      },
    },
    yovel_shofar: {
      headline: 'Cuando rige el Yovel, el Beit Din hace sonar primero el shofar en Yom Kipur.',
      facts: {
        who: 'El Gran Sanhedrín y todo Israel',
        where: 'Lishkat HaGazit y toda la Tierra',
        rule: 'En Yom Kipur del año 50, el shofar proclama la libertad y el retorno ancestral.',
      },
      steps: [
        'Cuando rige el Yovel, el Beit Din hace sonar primero el shofar en Yom Kipur.',
        'Luego cada persona de Israel ejecuta nueve toques.',
        'El Rambam falla que este shofar es el cuerno curvo de carnero, igual que en Rosh Hashaná.',
        'Rabí Yehudá sostiene que para el Yovel es el cuerno de una cabra montés.',
      ],
      callouts: {
        yovel_shofar_main: 'El shofar de Yovel',
        yovel_shofar_ctx: 'El Beit Din lo hace sonar primero',
      },
    },
    yovel_freedom: {
      headline: 'Desde Rosh Hashaná del año de Yovel los siervos hebreos no regresan a casa ni trabajan para sus amos.',
      facts: {
        who: 'El Gran Sanhedrín y todo Israel',
        where: 'Lishkat HaGazit y toda la Tierra',
        rule: 'En Yom Kipur del año 50, el shofar proclama la libertad y el retorno ancestral.',
      },
      steps: [
        'Desde Rosh Hashaná del año de Yovel los siervos hebreos no regresan a casa ni trabajan para sus amos.',
        'Comen, beben y se alegran con coronas sobre sus cabezas.',
      ],
      callouts: {
        yovel_freedom_main: 'Los siervos quedan libres',
        yovel_freedom_ctx: 'Diez días con coronas sobre sus cabezas',
      },
    },
    yovel_proclamation: {
      headline: '«Harán sonar el shofar por toda su Tierra».',
      facts: {
        who: 'El Gran Sanhedrín y todo Israel',
        where: 'Lishkat HaGazit y toda la Tierra',
        rule: 'En Yom Kipur del año 50, el shofar proclama la libertad y el retorno ancestral.',
      },
      steps: [
        '«Harán sonar el shofar por toda su Tierra».',
        'Cuando rige el Yovel, el sonido se transmite desde el Beit Din hasta cada rincón dentro de los límites de Israel.',
        'El Yovel aplica únicamente mientras todas las tribus habitan la Tierra, cada una en su heredad.',
        'Los anillos de luz representan el sonido.',
      ],
      callouts: {
        yovel_proclamation_main: 'Por toda su Tierra',
        yovel_proclamation_ctx: '«Proclamen libertad en la Tierra»',
      },
    },
  },
  rosh_chodesh: {
    rc_night_watch: {
      headline: 'Yejezkel nombra una cámara para los Kohanim que mantienen la guardia de la Casa.',
      facts: {
        who: 'Kohanim de la guardia, trompeteros y Leviím',
        where: 'Azará, Duján y altar exterior',
        rule: 'Dos trompetas de plata suenan sobre el Musaf (incluyendo el Seír Jatat para Hashem).',
      },
      steps: [
        'Yejezkel nombra una cámara para los Kohanim que mantienen la guardia de la Casa.',
        'Los puestos se muestran como en la Mishná: tres para Kohanim y veintiuno para Leviím.',
        'El oficial recorre cada puesto precedido por antorchas encendidas y el guardia lo saluda: «La paz sea con usted».',
      ],
      callouts: {
        rc_night_watch_main: 'La guardia nocturna',
        rc_night_watch_ctx: 'Guardias en veinticuatro lugares',
      },
    },
    rc_inspection: {
      headline: 'Como en el Segundo Templo, los Kohanim se dividen en dos grupos antes del alba.',
      facts: {
        who: 'Kohanim de la guardia, trompeteros y Leviím',
        where: 'Azará, Duján y altar exterior',
        rule: 'Dos trompetas de plata suenan sobre el Musaf (incluyendo el Seír Jatat para Hashem).',
      },
      steps: [
        'Como en el Segundo Templo, los Kohanim se dividen en dos grupos antes del alba.',
        'En Shabat utilizan lámparas encendidas con anticipación.',
        'Los demás días llevan dos antorchas.',
        'Uno rodea por el este y el otro por el oeste, inspeccionando a su paso.',
      ],
      callouts: {
        rc_inspection_main: 'La ronda antes del alba',
        rc_inspection_ctx: '«¡Paz! Todo está en paz».',
      },
    },
    rc_musaf: {
      headline: 'Trompetas de plata anuncian el Musaf de Rosh Jódesh, incluido el singular Seír Jatat para Hashem.',
      facts: {
        who: 'Dos Kohanim trompeteros y el coro de Leviím',
        where: 'Costado del altar y plataforma del Duján',
        rule: '2 toros, 1 carnero, 7 corderos y 1 macho cabrío como ofrenda de pecado (expiación por disminuir la luna).',
      },
      steps: [
        'Se hacen sonar las trompetas de plata martillada sobre las Olot del Musaf.',
        'Se canta el salmo de Rosh Jódesh y se recita el Hallel según la costumbre.',
      ],
      callouts: {
        rc_ms_trumpets: 'Dos Jatzotzrot de plata',
        rc_ms_altar: 'Musaf + Seír Jatat para Hashem',
      },
    },
    rc_birkas_kohanim: {
      headline: 'Después del incienso los Kohanim se paran en los peldaños del Ulam.',
      facts: {
        who: 'Kohanim de la guardia, trompeteros y Leviím',
        where: 'Azará, Duján y altar exterior',
        rule: 'Dos trompetas de plata suenan sobre el Musaf (incluyendo el Seír Jatat para Hashem).',
      },
      steps: [
        'Después del incienso los Kohanim se paran en los peldaños del Ulam.',
        'Alzan las manos sobre sus cabezas y dicen los tres versículos como una sola bendición, con el Nombre tal como está escrito.',
        'El Kóhen Gadol no alza las manos por encima del Tzitz.',
        'Más tarde, en cada pausa del canto de los Leviím, el pueblo se inclina.',
      ],
      callouts: {
        rc_birkas_kohanim_main: 'Birkat Kohanim',
        rc_birkas_kohanim_ctx: 'Desde los peldaños del Ulam',
      },
    },
  },
  parah_adumah: {
    parah_causeway: {
      headline: 'Tras 7 días de retiro en Beit HaEven y la inmersión como Tevul Yom, el Kóhen cruza sobre arcos hacia Har HaMishjá.',
      facts: {
        who: 'El Kóhen incinerador, asistentes, ancianos y niños puros en puertas sobre bueyes',
        where: 'Calzada de arcos dobles sobre Nájal Kidrón',
        rule: 'Los arcos dobles bloquean la impureza de sepulturas ocultas; el estado de Tevul Yom refuta a los Tzedukim.',
      },
      steps: [
        'Niños pequeños van sentados en puertas colocadas sobre bueyes, con copas de piedra, para sacar agua del Shiloáj.',
        'Se cruza la calzada arqueada mientras los ancianos avanzan hacia el monte.',
      ],
      callouts: {
        pa_cw_bridge: 'Arcos sobre arcos',
        pa_cw_heifer: 'Pará Adumá y el Kóhen Tevul Yom',
      },
    },
    parah_sightline: {
      headline: 'El Kóhen se sitúa en la cima de Har HaMishjá mirando hacia el oeste.',
      facts: {
        who: 'El Kóhen incinerador (Tevul Yom), asistentes y ancianos',
        where: 'Calzada de arcos dobles → Har HaMishjá',
        rule: 'Preparada fuera del campamento frente a la puerta del Heijal, por encima del muro oriental bajo.',
      },
      steps: [
        'El Kóhen se sitúa en la cima de Har HaMishjá mirando hacia el oeste.',
        'Mira a través del portón oriental del patio exterior y del portón del patio interior hacia la puerta del Heijal, y asperja la sangre hacia ella siete veces.',
        'En el Segundo Templo el muro oriental se construyó bajo por este motivo.',
      ],
      callouts: {
        parah_sightline_main: 'Frente a la puerta del Heijal',
        parah_sightline_ctx: 'A través de los portones hacia la Casa',
      },
    },
    parah_pyre: {
      headline: 'La leña se apila como una torre de cedro, pino, ciprés e higuera lisa, con aberturas y el frente mirando al oeste.',
      facts: {
        who: 'El Kóhen incinerador (Tevul Yom), asistentes y ancianos',
        where: 'Calzada de arcos dobles → Har HaMishjá',
        rule: 'Preparada fuera del campamento frente a la puerta del Heijal, por encima del muro oriental bajo.',
      },
      steps: [
        'La leña se apila como una torre de cedro, pino, ciprés e higuera lisa, con aberturas y el frente mirando al oeste.',
        'Tras la aspersión, el Kóhen enciende el fuego.',
        'Pregunta tres veces por cada elemento: «¿Es esta madera de cedro?»',
        '«¿Es este hisopo? ¿Es esta lana carmesí?»',
      ],
      callouts: {
        parah_pyre_main: 'Cedro, hisopo y lana carmesí',
        parah_pyre_ctx: 'El fuego en Har HaMishjá',
      },
    },
    parah_ashes: {
      headline: 'Cuando termina la combustión golpean los restos con varas y los tamizan.',
      facts: {
        who: 'El Kóhen incinerador (Tevul Yom), asistentes y ancianos',
        where: 'Calzada de arcos dobles → Har HaMishjá',
        rule: 'Preparada fuera del campamento frente a la puerta del Heijal, por encima del muro oriental bajo.',
      },
      steps: [
        'Cuando termina la combustión golpean los restos con varas y los tamizan.',
        'Dividen las cenizas en tres partes.',
        'Una se guarda en el Jeil, resguardada para las generaciones.',
        'Otra se conserva en Har HaMishjá para rociar sobre Israel.',
      ],
      callouts: {
        parah_ashes_main: 'Las cenizas en tres partes',
        parah_ashes_ctx: 'El Jeil, el monte y las guardias',
      },
    },
  },
  shabbos_lechem: {
    shabbos_entering_watch: {
      headline: 'Veinticuatro guardias de Kohanim sirven por turnos de una semana y se relevan en Shabat.',
      facts: {
        who: 'Guardias entrante y saliente, Kóhen Gadol y Leviím',
        where: 'Shulján del Heijal y altar exterior',
        rule: '12 panes frescos reemplazan a los de la semana anterior simultáneamente sin dejar la mesa desnuda; ambos Bazijim se queman tras Musaf.',
      },
      steps: [
        'Veinticuatro guardias de Kohanim sirven por turnos de una semana y se relevan en Shabat.',
        'La guardia saliente ofrece el Tamid matutino y el Musaf.',
        'La guardia entrante ofrece el Tamid vespertino.',
      ],
      callouts: {
        shabbos_entering_watch_main: 'La bendición de las guardias',
        shabbos_entering_watch_ctx: 'Amor, hermandad, paz y amistad',
      },
      shittos: [
        'Alterne la forma del pan entre caja abierta (Rambam) y barca oscilante (Rabí Yojanán).',
        'Compare los Bazijim junto a los panes (Rambam) frente a sobre las pilas (Rashi).',
      ],
    },
    shabbos_lechem_exchange: {
      headline: 'Cuatro Kohanim entran en el Heijal.',
      facts: {
        who: 'Guardias entrante y saliente, Kóhen Gadol y Leviím',
        where: 'Shulján del Heijal y altar exterior',
        rule: '12 panes frescos reemplazan a los de la semana anterior simultáneamente sin dejar la mesa desnuda; ambos Bazijim se queman tras Musaf.',
      },
      steps: [
        'Cuatro Kohanim entran en el Heijal.',
        'Dos llevan los panes nuevos en dos hileras y dos llevan los Bazijim, los cuencos de incienso.',
        'Otros cuatro los han precedido para retirar los antiguos.',
      ],
      callouts: {
        shabbos_lechem_exchange_main: 'Se relevan los panes',
        shabbos_lechem_exchange_ctx: 'Un téfaj por un téfaj',
      },
      shittos: [
        'Alterne la forma del pan entre caja abierta (Rambam) y barca oscilante (Rabí Yojanán).',
        'Compare los Bazijim junto a los panes (Rambam) frente a sobre las pilas (Rashi).',
      ],
    },
    shabbos_bazichim_burning: {
      headline: 'Tras el Musaf de Shabat, ambos cuencos de incienso se queman y los 12 panes se reparten (el Kóhen Gadol 4 o 5, o la mitad).',
      facts: {
        who: 'Guardias entrante y saliente y Kóhen Gadol',
        where: 'Altar exterior (2.ª pira) y patios norte y sur',
        rule: '6/6 (o 7/5 según Rabí Yehudá); el Kóhen Gadol toma 4 o 5 (los Sabios), siempre 5 (Rabí), o la mitad de cada guardia (Rambam).',
      },
      steps: [
        'Se queman ambos Bazijim dorados de incienso tras el Musaf de Shabat.',
        'Se dividen los panes tibios milagrosos entre la guardia entrante y la saliente.',
      ],
      callouts: {
        sh_bb_bazich: 'Bazijim de incienso',
        sh_bb_loaves: 'Doce panes de Lejem HaPanim',
      },
      shittos: [
        'Compare los Bazijim apoyados junto a los panes (Rambam) frente a sobre las pilas (Rashi).',
        'Alterne la forma del pan entre caja abierta (Rambam) y barca oscilante (Rabí Yojanán).',
      ],
    },
    shabbos_musaf_song: {
      headline: 'Trompetas suenan sobre el vino de las ofrendas y los Leviím cantan.',
      facts: {
        who: 'Guardias entrante y saliente, Kóhen Gadol y Leviím',
        where: 'Shulján del Heijal y altar exterior',
        rule: '12 panes frescos reemplazan a los de la semana anterior simultáneamente sin dejar la mesa desnuda; ambos Bazijim se queman tras Musaf.',
      },
      steps: [
        'Trompetas suenan sobre el vino de las ofrendas y los Leviím cantan.',
        'Con el Tamid de la mañana de Shabat cantan «Un salmo, un cántico para el día de Shabat».',
        'Con el Musaf cantan el cántico de Haazinu, una parte cada Shabat, completándolo en seis semanas.',
        'En Minjá cantan un pasaje cada Shabat en un ciclo de tres semanas.',
      ],
      callouts: {
        shabbos_musaf_song_main: 'Los cánticos de Shabat',
        shabbos_musaf_song_ctx: '«Un salmo, un cántico para el día de Shabat»',
      },
      shittos: [
        'Alterne la forma del pan entre caja abierta (Rambam) y barca oscilante (Rabí Yojanán).',
        'Compare los Bazijim junto a los panes (Rambam) frente a sobre las pilas (Rashi).',
      ],
    },
  },
  kiddush_hachodesh: {
    kh_witnesses: {
      headline: 'Quien vio la luna nueva se apresura hacia Jerusalén.',
      facts: {
        who: 'Testigos, Sanhedrín y mensajeros de las hogueras de aviso',
        where: 'Beit Yaazek → cadena de señales en Har HaMishjá',
        rule: 'El Beit Din declara «¡Mekudash!»; hogueras de olivo y cedro anuncian el mes nuevo hasta Bavel.',
      },
      steps: [
        'Quien vio la luna nueva se apresura hacia Jerusalén.',
        'Los testigos se reúnen en un gran patio llamado Beit Yaazek.',
        'Allí el Beit Din los examina, y la pareja que llegó primero es interrogada primero.',
        'Al mayor se le pregunta: «Diga cómo vio la luna: ¿delante del sol o detrás de él?»',
      ],
      callouts: {
        kh_witnesses_main: 'Los testigos de la luna nueva',
        kh_witnesses_ctx: '«Diga cómo vio la luna»',
      },
    },
    kh_mekudash: {
      headline: 'Las palabras de los dos testigos concuerdan.',
      facts: {
        who: 'Testigos, Sanhedrín y mensajeros de las hogueras de aviso',
        where: 'Beit Yaazek → cadena de señales en Har HaMishjá',
        rule: 'El Beit Din declara «¡Mekudash!»; hogueras de olivo y cedro anuncian el mes nuevo hasta Bavel.',
      },
      steps: [
        'Las palabras de los dos testigos concuerdan.',
        'El jefe del Beit Din dice «Mekudash» («Santificado»), y todo el pueblo responde tras él: «¡Mekudash, mekudash!».',
        'Esto se hace únicamente de día.',
        'Si anochece antes de pronunciar la palabra, el mes no queda santificado ese día.',
      ],
      callouts: {
        kh_mekudash_main: '«¡Mekudash!»',
        kh_mekudash_ctx: 'Habla el jefe del Beit Din y todo el pueblo responde',
      },
    },
    kh_masuos_olives: {
      headline: 'La noche después del trigésimo día un hombre se para en la cima de Har HaMishjá, el Monte de los Olivos.',
      facts: {
        who: 'Testigos, Sanhedrín y mensajeros de las hogueras de aviso',
        where: 'Beit Yaazek → cadena de señales en Har HaMishjá',
        rule: 'El Beit Din declara «¡Mekudash!»; hogueras de olivo y cedro anuncian el mes nuevo hasta Bavel.',
      },
      steps: [
        'La noche después del trigésimo día un hombre se para en la cima de Har HaMishjá, el Monte de los Olivos.',
        'Tiene largos postes de cedro con cañas, madera aceitosa y estopa de lino atados con cuerda, y les prende fuego.',
        'Mueve el fuego de un lado a otro, arriba y abajo, hasta ver que otro hombre hace lo mismo en el monte siguiente.',
      ],
      callouts: {
        kh_masuos_olives_main: 'El fuego sobre Har HaMishjá',
        kh_masuos_olives_ctx: 'Postes de cedro, cañas, madera aceitosa y estopa de lino',
      },
    },
    kh_beacon_chain: {
      headline: 'Desde Har HaMishjá el fuego pasa a Sartavá, de Sartavá a Grofiná, de Grofiná a Javrán y de Javrán a Beit Biltín.',
      facts: {
        who: 'Testigos, Sanhedrín y mensajeros de las hogueras de aviso',
        where: 'Beit Yaazek → cadena de señales en Har HaMishjá',
        rule: 'El Beit Din declara «¡Mekudash!»; hogueras de olivo y cedro anuncian el mes nuevo hasta Bavel.',
      },
      steps: [
        'Desde Har HaMishjá el fuego pasa a Sartavá, de Sartavá a Grofiná, de Grofiná a Javrán y de Javrán a Beit Biltín.',
        'Allí el hombre agita su antorcha hasta ver toda la diáspora ante sí como una gran hoguera, porque cada persona sube a su azotea con una antorcha.',
        'Más adelante los Kusim encendieron fuegos falsos y en su lugar se enviaron mensajeros.',
      ],
      callouts: {
        kh_beacon_chain_main: 'De monte en monte',
        kh_beacon_chain_ctx: 'Har HaMishjá, Sartavá, Grofiná, Javrán, Beit Biltín',
      },
    },
  },
  korban_haomer: {
    omer_night_reaping: {
      headline: 'Los mensajeros del Beit Din ataron la cebada en haces antes de Yom Tov.',
      facts: {
        who: 'Segadores, testigos y Kóhen oficiante',
        where: 'Valle de la cebada → esquina SO del altar',
        rule: 'Segado con gran solemnidad la noche del 16 de Nisán; permite el grano nuevo en toda la tierra.',
      },
      steps: [
        'Los mensajeros del Beit Din ataron la cebada en haces antes de Yom Tov.',
        'Ahora se congrega gente de todas las poblaciones cercanas para que se siegue ante una gran multitud.',
        'El segador pregunta: «¿Se ha puesto el sol?»',
        '«¿Con esta hoz?»',
      ],
      callouts: {
        omer_night_reaping_main: 'Siega nocturna del Ómer',
        omer_night_reaping_ctx: 'Tres hombres, tres cestas, tres hoces',
      },
    },
    omer_parching_sieves: {
      headline: 'Las cestas se llevan a la Azará.',
      facts: {
        who: 'Segadores, testigos y Kóhen oficiante',
        where: 'Valle de la cebada → esquina SO del altar',
        rule: 'Segado con gran solemnidad la noche del 16 de Nisán; permite el grano nuevo en toda la tierra.',
      },
      steps: [
        'Las cestas se llevan a la Azará.',
        'El grano se tuesta en un tubo lleno de orificios «para que el fuego llegue a todo él».',
        'Se extiende en la Azará y el viento sopla sobre él.',
      ],
      callouts: {
        omer_parching_sieves_main: 'Fuego, viento y trece tamices',
        omer_parching_sieves_ctx: 'De tres seá de cebada a un isarón',
      },
    },
    omer_tenufah: {
      headline: 'Por la mañana la harina se mezcla con aceite y se coloca incienso sobre ella.',
      facts: {
        who: 'Segadores, testigos y Kóhen oficiante',
        where: 'Valle de la cebada → esquina SO del altar',
        rule: 'Segado con gran solemnidad la noche del 16 de Nisán; permite el grano nuevo en toda la tierra.',
      },
      steps: [
        'Por la mañana la harina se mezcla con aceite y se coloca incienso sobre ella.',
        'En el lado oriental un Kóhen la mece de un lado a otro, arriba y abajo.',
        'La acerca a la esquina suroccidental del altar, toma un puñado y lo quema sobre el altar.',
        'El resto lo comen los Kohanim.',
      ],
      callouts: {
        omer_tenufah_main: 'El mecimiento del Ómer',
        omer_tenufah_ctx: 'De un lado a otro, arriba y abajo',
      },
    },
    omer_chadash_permitted: {
      headline: 'El Ómer ha sido ofrecido y el grano nuevo queda permitido de inmediato.',
      facts: {
        who: 'Segadores, testigos y Kóhen oficiante',
        where: 'Valle de la cebada → esquina SO del altar',
        rule: 'Segado con gran solemnidad la noche del 16 de Nisán; permite el grano nuevo en toda la tierra.',
      },
      steps: [
        'El Ómer ha sido ofrecido y el grano nuevo queda permitido de inmediato.',
        'Quienes salen de la Azará encuentran el mercado de Jerusalén lleno de harina y grano tostado.',
        'Quienes viven lejos pueden comer desde el mediodía, pues saben que el Beit Din no demora en esto.',
        'Desde este día Israel cuenta siete semanas hasta Shavuot.',
      ],
      callouts: {
        omer_chadash_permitted_main: 'El grano nuevo queda permitido',
        omer_chadash_permitted_ctx: '«Lleno de harina y grano tostado»',
      },
    },
  },
  rosh_hashanah: {
    rh_shofar_trumpets: {
      headline: 'En los portones orientales el shofar suena largamente entre dos breves trompetas de plata: íbice (Mishná) o carnero (Rambam).',
      facts: {
        who: 'El ejecutante del shofar y dos Kohanim con trompetas',
        where: 'Portones orientales y solo en Har HaBayit',
        rule: 'El shofar dura más que las trompetas porque la mitzvá de Rosh Hashaná es el shofar.',
      },
      steps: [
        'Comienzan a sonar juntos el shofar y las trompetas de plata.',
        'Las trompetas se detienen antes mientras el shofar sostiene el toque.',
      ],
      callouts: {
        rh_st_shofar: 'Shofar (alterne íbice / carnero)',
        rh_st_trumpets: 'Jatzotzrot de plata',
      },
      shittos: [
        'Intercambie en vivo el shofar en 3D entre el cuerno recto de íbice de la Mishná y el cuerno curvo de carnero del Rambam/Rabí Yehudá.',
      ],
    },
    rh_musaf_offerings: {
      headline: 'El Musaf del día consiste en un toro, un carnero y siete corderos, y un macho cabrío como ofrenda de pecado.',
      facts: {
        who: 'Ejecutante del shofar, trompeteros, Leviím y congregación',
        where: 'Portones orientales y altar',
        rule: 'Shofar largo y trompetas cortas: únicamente en los portones orientales del Mikdash.',
      },
      steps: [
        'El Musaf del día consiste en un toro, un carnero y siete corderos, y un macho cabrío como ofrenda de pecado.',
        'También se ofrece el Musaf de Rosh Jódesh, porque el día reúne ambas celebraciones.',
        'Durante el Musaf los Leviím cantan: «Canten con alegría a Di-s, nuestra fortaleza».',
        'Con el Tamid vespertino cantan: «La voz de Hashem hace estremecer el desierto».',
      ],
      callouts: {
        rh_musaf_offerings_main: 'El Musaf del día',
        rh_musaf_offerings_ctx: '«Canten con alegría a Di-s, nuestra fortaleza»',
      },
      shittos: [
        'Alterne entre el cuerno recto de íbice (Mishná) y el cuerno curvo de carnero (Rambam).',
      ],
    },
    rh_malchuyos: {
      headline: 'La congregación permanece de pie con reverencia escuchando Maljuyot, Zijronot y Shofarot con tekiá, teruá y tekiá.',
      facts: {
        who: 'Kohanim y la nación congregada',
        where: 'Portones orientales y patios exteriores',
        rule: 'Tres series de tres toques acompañan las bendiciones de diez versículos.',
      },
      steps: [
        'Se recitan diez versículos por cada sección: Soberanía, Recuerdo y Shofar.',
        'Se escucha tekiá, teruá y tekiá después de cada bendición.',
      ],
      callouts: {
        rh_ml_crowd: 'La nación de pie con reverencia',
        rh_ml_blow: 'Shofar y trompetas',
      },
      shittos: [
        'Cambie entre el cuerno recto de íbice y el cuerno curvo de carnero.',
      ],
    },
  },
  chanukas_habayis: {
    chanukah_bayis_procession: {
      headline: 'A Yejezkel se le revelan las leyes del altar para el día en que sea construido.',
      facts: {
        who: 'Liderazgo, Kohanim, Leviím e Israel congregado',
        where: 'Patio, altar y dedicación del santuario',
        rule: 'Señala la consagración sagrada y las ofrendas inaugurales del Templo.',
      },
      steps: [
        'A Yejezkel se le revelan las leyes del altar para el día en que sea construido.',
        'Primero los Kohanim del linaje de Tzadok reciben un novillo como ofrenda de pecado y su sangre se coloca en los cuatro cuernos del altar.',
        'El segundo día traen un macho cabrío y luego un toro y un carnero.',
        'Así actúan durante siete días.',
      ],
      callouts: {
        chanukah_bayis_procession_main: 'Los primeros días del altar',
        chanukah_bayis_procession_ctx: '«Siete días expiarán el altar»',
      },
    },
    chanukah_bayis_cloud: {
      headline: 'Yejezkel es llevado al portón que mira hacia el oriente.',
      facts: {
        who: 'Liderazgo, Kohanim, Leviím e Israel congregado',
        where: 'Patio, altar y dedicación del santuario',
        rule: 'Señala la consagración sagrada y las ofrendas inaugurales del Templo.',
      },
      steps: [
        'Yejezkel es llevado al portón que mira hacia el oriente.',
        '«La gloria del Di-s de Israel venía por el camino del oriente».',
        '«Su voz era como el estruendo de muchas aguas, y la tierra resplandecía por Su gloria».',
        'La gloria entra en la Casa a través de ese portón.',
      ],
      callouts: {
        chanukah_bayis_cloud_main: 'La gloria viene del oriente',
        chanukah_bayis_cloud_ctx: '«Y la tierra resplandecía por Su gloria»',
      },
    },
    chanukah_bayis_fire: {
      headline: 'Hashem dice acerca de Jerusalén: «Yo seré para ella una muralla de fuego alrededor, y para gloria estaré en medio de ella».',
      facts: {
        who: 'Liderazgo, Kohanim, Leviím e Israel congregado',
        where: 'Patio, altar y dedicación del santuario',
        rule: 'Señala la consagración sagrada y las ofrendas inaugurales del Templo.',
      },
      steps: [
        'Hashem dice acerca de Jerusalén: «Yo seré para ella una muralla de fuego alrededor, y para gloria estaré en medio de ella».',
        'La Guemará aprende de este versículo: «Encendí un fuego en Tzión y con fuego la reconstruiré».',
        'Aquí el fuego desciende del cielo sobre el altar, como en el día de Shlomó.',
        'Es una elección de representación del modelo.',
      ],
      callouts: {
        chanukah_bayis_fire_main: 'Una muralla de fuego alrededor',
        chanukah_bayis_fire_ctx: '«Y para gloria estaré en medio de ella»',
      },
    },
    chanukah_bayis_feast: {
      headline: 'Al cumplirse los siete días, desde el octavo en adelante los Kohanim ofrecerán sobre el altar sus Olot y sus Shelamim.',
      facts: {
        who: 'Liderazgo, Kohanim, Leviím e Israel congregado',
        where: 'Patio, altar y dedicación del santuario',
        rule: 'Señala la consagración sagrada y las ofrendas inaugurales del Templo.',
      },
      steps: [
        'Al cumplirse los siete días: «Desde el octavo día en adelante los Kohanim ofrecerán sobre el altar sus Olot y sus Shelamim, y Yo los aceptaré».',
        'El pueblo se alegra ante la Casa que se alza terminada.',
        'Acerca de ella se le dice a Yejezkel: «Estableceré Mi Santuario en medio de ellos para siempre».',
        'El banquete se muestra con fines didácticos.',
      ],
      callouts: {
        chanukah_bayis_feast_main: 'Desde el octavo día en adelante',
        chanukah_bayis_feast_ctx: '«Y Yo los aceptaré»',
      },
    },
  },
  tu_bav_eitzim: {
    eitzim_procession: {
      headline: 'En el Segundo Templo los hijos de Zatú subían en este día con leña sobre sus hombros.',
      facts: {
        who: 'Familias que traen leña y Kohanim que revisan los troncos',
        where: 'Lishkat HaEtz (cámara de inspección de la leña)',
        rule: 'Los Kohanim seleccionan leña libre de gusanos para el fuego perpetuo del altar.',
      },
      steps: [
        'En el Segundo Templo los hijos de Zatú subían en este día con leña sobre sus hombros.',
        'Kohanim, Leviím y todo aquel que no conocía su tribu los acompañaban.',
        'Ofrecían Olot voluntarias, y el día era para ellos como un Yom Tov.',
      ],
      callouts: {
        eitzim_procession_main: 'La procesión de la leña',
        eitzim_procession_ctx: 'Un día como Yom Tov para la familia',
      },
    },
    eitzim_lishkah: {
      headline: 'En el Segundo Templo esto se realizaba en la cámara nororiental de Ezrat Nashim.',
      facts: {
        who: 'Familias que traen leña y Kohanim que revisan los troncos',
        where: 'Lishkat HaEtz (cámara de inspección de la leña)',
        rule: 'Los Kohanim seleccionan leña libre de gusanos para el fuego perpetuo del altar.',
      },
      steps: [
        'En el Segundo Templo esto se realizaba en la cámara nororiental de Ezrat Nashim.',
        'Los Kohanim que no podían servir por un defecto físico buscaban gusanos en la leña.',
        'Un tronco en el que se hallaba un gusano no era apto para el altar.',
      ],
      callouts: {
        eitzim_lishkah_main: 'Inspección de la leña',
        eitzim_lishkah_ctx: 'Un tronco con gusano no sirve para el altar',
      },
    },
    eitzim_maarachah: {
      headline: 'Los Kohanim suben los troncos nuevos por la rampa y los ordenan sobre el fuego del altar.',
      facts: {
        who: 'Familias que traen leña y Kohanim que revisan los troncos',
        where: 'Lishkat HaEtz (cámara de inspección de la leña)',
        rule: 'Los Kohanim seleccionan leña libre de gusanos para el fuego perpetuo del altar.',
      },
      steps: [
        'Los Kohanim suben los troncos nuevos por la rampa y los ordenan sobre el fuego del altar.',
        'Entre los troncos dejan espacio para leña menuda con la cual encenderlos.',
        'Desde el 15 de Av el sol pierde fuerza y la madera nueva ya no seca bien.',
        'Por eso ese día dejan de cortar leña para el altar y se denomina «el día de la rotura del hacha».',
      ],
      callouts: {
        eitzim_maarachah_main: 'La leña sobre el altar',
        eitzim_maarachah_ctx: '«El día de la rotura del hacha»',
      },
    },
  },
};

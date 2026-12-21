/**
 * Spanish (`es`) overlay for Avodah Guide Set B
 * (15 guides: Chanukah through Arachin & Bedek HaBayis).
 * Translated directly from canonical English `src/data/avodahGuide.ts`
 * and `src/data/events.ts`. Formal *usted*, `¿…?`, `¡…!`, `«…»`,
 * reverent Divine names only.
 */

import type { LocaleStageGuideOverlay } from './types';

export const ES_AVODAH_GUIDES_B: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  chanukah_kislev: {
    chanukah_altar_stones: {
      headline: 'Los reyes de Grecia habían profanado el altar para la idolatría.',
      facts: {
        who: 'Los Kohanim jashmoneos y los fieles que regresaron',
        where: 'El altar restaurado y la Menorah dentro del Heijal',
        rule: 'Ocho días de Halel, el Tamid restaurado y aceite puro sellado para la Menorah.',
      },
      steps: [
        'Los reyes de Grecia habían utilizado el altar para la idolatría.',
        'Los jashmoneos no rompieron sus piedras, porque la Torá exige piedras enteras que ningún hierro haya tocado.',
        'Las guardaron en la cámara nororiental de Beit HaMoked, construyeron un nuevo altar de piedras enteras y lo recubrieron con cal blanca.',
      ],
      callouts: {
        chanukah_altar_stones_main: 'Las piedras antiguas son guardadas',
        chanukah_altar_stones_ctx: 'Un nuevo altar de piedras enteras',
      },
      shittos: [
        'Compare la Menorah ideal de oro batido con la Menorah jashmonea de emergencia, no elaborada en oro.',
      ],
    },
    chanukah_cruse_of_oil: {
      headline: 'Cuando los griegos entraron en el Heijal, impurificaron todo el aceite que había allí.',
      facts: {
        who: 'Los Kohanim jashmoneos y los fieles que regresaron',
        where: 'El altar restaurado y la Menorah dentro del Heijal',
        rule: 'Ocho días de Halel, el Tamid restaurado y aceite puro sellado para la Menorah.',
      },
      steps: [
        'Cuando los griegos entraron en el Heijal, impurificaron todo el aceite que había en su interior.',
        'Los jashmoneos buscaron y encontraron una sola vasija que aún conservaba el sello del Kóhen Gadol.',
        'Tenía aceite para un solo día, y preparar aceite puro nuevo tomaría ocho días, hasta prensar las aceitunas y extraer su aceite.',
      ],
      callouts: {
        chanukah_cruse_of_oil_main: 'Una sola vasija de aceite',
        chanukah_cruse_of_oil_ctx: 'Con el sello del Kóhen Gadol',
      },
      shittos: [
        'Compare la Menorah ideal de oro batido con la Menorah jashmonea de emergencia, no elaborada en oro.',
      ],
    },
    chanukah_menorah_miracle: {
      headline: 'En el Segundo Templo faltaba la Menorah de oro.',
      facts: {
        who: 'Los Kohanim jashmoneos y los fieles que regresaron',
        where: 'El altar restaurado y la Menorah dentro del Heijal',
        rule: 'Ocho días de Halel, el Tamid restaurado y aceite puro sellado para la Menorah.',
      },
      steps: [
        'En el Segundo Templo había desaparecido la Menorah de oro.',
        'Los jashmoneos fabricaron una con espetones de hierro recubiertos de estaño, y sus siete luminarias ardieron durante ocho noches con el aceite de un solo día.',
        'Para esta escena, esa Menorah se ubica en el lugar de la Menorah de oro.',
        'Cuando dispusieron de mayores recursos, la hicieron de plata y, más adelante, de oro.',
      ],
      callouts: {
        chanukah_menorah_miracle_main: 'La Menorah arde durante ocho días',
        chanukah_menorah_miracle_ctx: 'Espetones de hierro recubiertos de estaño',
      },
      shittos: [
        'Compare la Menorah ideal de oro batido con la Menorah jashmonea de emergencia, no elaborada en oro.',
      ],
    },
    chanukah_hallel: {
      headline: '«Al año siguiente fijaron estos días como festividades, con Halel y acción de gracias».',
      facts: {
        who: 'Los Kohanim jashmoneos y los fieles que regresaron',
        where: 'El altar restaurado y la Menorah dentro del Heijal',
        rule: 'Ocho días de Halel, el Tamid restaurado y aceite puro sellado para la Menorah.',
      },
      steps: [
        '«Al año siguiente fijaron estos días como festividades, con Halel y acción de gracias».',
        'Los Leviím cantan en su plataforma (Duján) y el pueblo les responde.',
        'Se recita el Halel completo en cada uno de los ocho días.',
        'En «Al HaNisim» seguimos diciendo hoy: «Y encendieron luminarias en Tus patios sagrados».',
      ],
      callouts: {
        chanukah_hallel_main: 'Halel y acción de gracias',
        chanukah_hallel_ctx: 'Fijado para todas las generaciones venideras',
      },
      shittos: [
        'Compare la Menorah ideal de oro batido con la Menorah jashmonea de emergencia, no elaborada en oro.',
      ],
    },
  },
  shalosh_regalim: {
    regalim_aliya_reiyah: {
      headline: 'Los peregrinos colman la Azará.',
      facts: {
        who: 'Peregrinos que ascienden de todo Israel y Kohanim',
        where: 'Los portones de Har HaBayit, Ezrat Nashim y la Azará',
        rule: 'Diez milagros acompañaban a las multitudes: permanecían apiñados de pie y se postraban con holgura.',
      },
      steps: [
        'Los peregrinos colman la Azará.',
        'Cada hombre trae una Olá, llamada Olat Re’iyah, y una ofrenda de paz, llamada Jaguigá.',
        'Beit Hilel sostiene que la Olá debe valer al menos una maá de plata y la Jaguigá al menos dos.',
        'No hay límite máximo, pues la Torá declara: «Cada hombre conforme al don de su mano».',
      ],
      callouts: {
        regalim_aliya_reiyah_main: 'Ascender para ser visto ante Hashem',
        regalim_aliya_reiyah_ctx: 'Olat Re’iyah: nadie viene con las manos vacías',
      },
    },
    regalim_chagigah_peace: {
      headline: 'Una Olá se consume en el fuego, pero la carne de los Shelamim se reparte entre el altar, los Kohanim y los propietarios.',
      facts: {
        who: 'Peregrinos que ascienden de todo Israel y Kohanim',
        where: 'Los portones de Har HaBayit, Ezrat Nashim y la Azará',
        rule: 'Diez milagros acompañaban a las multitudes: permanecían apiñados de pie y se postraban con holgura.',
      },
      steps: [
        'La mayor parte de una Olá sube en el fuego, pero la carne de las ofrendas de paz se comparte entre el altar, los Kohanim y los propietarios.',
        'Los Shalmei Simjá proveen carne a la familia para la alegría de la festividad.',
        'La Torá incluye en esa alegría al levita, al converso, al huérfano y a la viuda.',
      ],
      callouts: {
        regalim_chagigah_peace_main: 'Jaguigá y Simjá',
        regalim_chagigah_peace_ctx: 'Carne para la familia y todos sus acompañantes',
      },
    },
    regalim_shulchan_lifted: {
      headline: 'Los Kohanim alzan el Shulján de oro y muestran a los peregrinos el Lejem HaPanim.',
      facts: {
        who: 'Peregrinos que ascienden de todo Israel y Kohanim',
        where: 'Los portones de Har HaBayit, Ezrat Nashim y la Azará',
        rule: 'Diez milagros acompañaban a las multitudes: permanecían apiñados de pie y se postraban con holgura.',
      },
      steps: [
        'Los Kohanim alzan el Shulján de oro y muestran a los peregrinos el Lejem HaPanim.',
        'Les dicen: «¡Miren cuán amados son ustedes ante el Omnipresente!».',
        'Un gran milagro ocurría con este pan: al retirarlo estaba tan fresco y tibio como cuando fue dispuesto una semana antes.',
      ],
      callouts: {
        regalim_shulchan_lifted_main: '«Miren cuán amados son»',
        regalim_shulchan_lifted_ctx: 'El Shulján se alza ante los peregrinos',
      },
    },
    regalim_simchas_chag: {
      headline: 'En la festividad se recita el Halel, y los Leviím tocan sobre las ofrendas comunitarias.',
      facts: {
        who: 'Peregrinos que ascienden de todo Israel y Kohanim',
        where: 'Los portones de Har HaBayit, Ezrat Nashim y la Azará',
        rule: 'Diez milagros acompañaban a las multitudes: permanecían apiñados de pie y se postraban con holgura.',
      },
      steps: [
        'Durante la festividad se recita el Halel, y los Leviím ejecutan música sobre las ofrendas de la comunidad.',
        'El primer día de Pésaj, en Shavuot y los ocho días de Sukot resuena la flauta delante del altar.',
        '«Y se alegrará delante de Hashem»: padres, hijos, siervos, Leviím y conversos permanecen juntos en Sus patios.',
      ],
      callouts: {
        regalim_simchas_chag_main: 'La alegría de la festividad',
        regalim_simchas_chag_ctx: 'Halel, la flauta y todo Israel',
      },
    },
    regalim_tevilas_keilim: {
      headline: 'Durante la festividad todo Israel goza de confianza en cuanto a pureza, como un solo grupo de compañeros.',
      facts: {
        who: 'Peregrinos que ascienden de todo Israel y Kohanim',
        where: 'Los portones de Har HaBayit, Ezrat Nashim y la Azará',
        rule: 'Diez milagros acompañaban a las multitudes: permanecían apiñados de pie y se postraban con holgura.',
      },
      steps: [
        'Durante la festividad todo Israel es considerado confiable respecto de la pureza, como un solo grupo de compañeros.',
        'Al concluir la fiesta se sumergen los utensilios que las multitudes pudieron haber tocado.',
        'Ni el altar de oro ni el altar de cobre requieren inmersión.',
        'Se advertía al pueblo de antemano que no tocara el Shulján, porque su pan debe permanecer siempre delante de Hashem.',
      ],
      callouts: {
        regalim_tevilas_keilim_main: 'Los utensilios son sumergidos',
        regalim_tevilas_keilim_ctx: '«Purifican la Azará»',
      },
    },
  },
  pesach_sheni: {
    psheni_lamah_nigara: {
      headline: 'Ha transcurrido un mes desde los tres grandes turnos de Nisán.',
      facts: {
        who: 'Quienes no pudieron ofrecer el Korbán Pésaj el 14 de Nisán',
        where: 'El patio de la Azará',
        rule: '14 de Iyar por la tarde: una segunda oportunidad con matzá y maror, sin prohibición de jametz en el hogar.',
      },
      steps: [
        'Ha transcurrido un mes desde los tres grandes turnos de Nisán.',
        'Ahora entra un grupo pequeño: algunos estaban impuros entonces y otros se hallaban en un camino lejano.',
        'Quien perdió el primer Pésaj por error o por fuerza mayor también presenta el segundo.',
        'Retoman las palabras pronunciadas originalmente en el desierto: «¿Por qué habríamos de quedar excluidos?».',
      ],
      callouts: {
        psheni_lamah_nigara_main: '«¿Por qué habríamos de quedar excluidos?»',
        psheni_lamah_nigara_ctx: 'Un pequeño grupo con sus corderos',
      },
    },
    psheni_quiet_slaughter: {
      headline: 'Una corta fila de Kohanim pasa los recipientes Mizrak hacia el altar.',
      facts: {
        who: 'Quienes no pudieron ofrecer el Korbán Pésaj el 14 de Nisán',
        where: 'El patio de la Azará',
        rule: '14 de Iyar por la tarde: una segunda oportunidad con matzá y maror, sin prohibición de jametz en el hogar.',
      },
      steps: [
        'Una corta fila de Kohanim pasa los recipientes Mizrak hacia el altar.',
        'El grupo es pequeño, pero el servicio es igual al de Nisán: también se recita el Halel al ofrecer el segundo Pésaj, y ese día suena la flauta delante del altar.',
        'Solo falta un detalle: no se trae Jaguigá junto con el segundo Pésaj.',
      ],
      callouts: {
        psheni_quiet_slaughter_main: 'Se ofrece el segundo Pésaj',
        psheni_quiet_slaughter_ctx: 'Corta fila de Mizrakim y Halel como en Nisán',
      },
    },
    psheni_matzah_maror: {
      headline: 'Por la noche comen la carne asada al fuego, con matzá y maror, sin dejar nada hasta la mañana.',
      facts: {
        who: 'Quienes no pudieron ofrecer el Korbán Pésaj el 14 de Nisán',
        where: 'El patio de la Azará',
        rule: '14 de Iyar por la tarde: una segunda oportunidad con matzá y maror, sin prohibición de jametz en el hogar.',
      },
      steps: [
        'Por la noche comen la carne asada al fuego, con matzá y maror, y no dejan resto alguno hasta la mañana.',
        'No quiebran ningún hueso.',
        'A diferencia de Nisán, no se recita Halel durante la comida, no siguen siete días de matzá y se permite tener jametz en casa.',
      ],
      callouts: {
        psheni_matzah_maror_main: 'Una noche con matzá y maror',
        psheni_matzah_maror_ctx: 'El jametz puede permanecer en casa',
      },
    },
  },
  shemini_atzeres: {
    shatzeres_seventy_to_one: {
      headline: 'Trece toros el primer día de Sukot, doce el segundo, hasta siete el último: setenta en total, por las setenta naciones.',
      facts: {
        who: 'Kohanim, Leviím y peregrinos que se despiden',
        where: 'El altar exterior y el acceso al Heijal',
        rule: 'Un solo toro simboliza la cercanía íntima con Israel; comienza la mención de la lluvia.',
      },
      steps: [
        'Trece toros el primer día de Sukot, doce el segundo, hasta siete el último: setenta en total, por las setenta naciones.',
        'Hoy hay un solo toro y un carnero, exclusivamente por Israel.',
        'La Guemará lo compara con un rey que ofreció un gran banquete y el último día dijo a quien ama: «Prepárame una pequeña comida para que disfrute de tu compañía».',
      ],
      callouts: {
        shatzeres_seventy_to_one_main: 'De setenta toros a uno solo',
        shatzeres_seventy_to_one_ctx: '«Prepárame una pequeña comida»',
      },
    },
    shatzeres_payis_watches: {
      headline: 'En Sukot había tantas ofrendas que los turnos las repartían según un orden fijo.',
      facts: {
        who: 'Kohanim, Leviím y peregrinos que se despiden',
        where: 'El altar exterior y el acceso al Heijal',
        rule: 'Un solo toro simboliza la cercanía íntima con Israel; comienza la mención de la lluvia.',
      },
      steps: [
        'Durante Sukot había tantas ofrendas que los turnos sacerdotales las compartían según un orden establecido.',
        'En el octavo día hay un único toro, y los veinticuatro turnos echan suertes por él, tal como en las demás festividades.',
        'Jazal dejaron una regla mnemotécnica para las seis maneras en que este día es independiente: el sorteo, la bendición estacional, el nombre de la festividad, la ofrenda, el cántico y la bendición.',
      ],
      callouts: {
        shatzeres_payis_watches_main: 'El sorteo de los 24 turnos',
        shatzeres_payis_watches_ctx: 'Una festividad propia',
      },
    },
    shatzeres_geshem_prayer: {
      headline: 'En Sukot el mundo es juzgado respecto del agua.',
      facts: {
        who: 'Kohanim, Leviím y peregrinos que se despiden',
        where: 'El altar exterior y el acceso al Heijal',
        rule: 'Un solo toro simboliza la cercanía íntima con Israel; comienza la mención de la lluvia.',
      },
      steps: [
        'En Sukot el mundo es juzgado por el agua.',
        'Sin embargo, la lluvia durante los siete días no es buena señal, porque la gente aún reside en la suká.',
        'Por eso Rabí Yehoshúa enseña que el poder de la lluvia se menciona por primera vez en el último día festivo.',
        'Quien dirige Musaf lo inicia solo como alabanza; la súplica por lluvia llegará más adelante en el invierno.',
      ],
      callouts: {
        shatzeres_geshem_prayer_main: 'La mención de la lluvia',
        shatzeres_geshem_prayer_ctx: 'Guevurot Gueshamim',
      },
    },
    shatzeres_farewell_blessing: {
      headline: 'La festividad concluye con una bendición, como en el octavo día de Shlomó: «Bendijeron al rey y fueron a sus tiendas alegres y contentos de corazón».',
      facts: {
        who: 'Kohanim, Leviím y peregrinos que se despiden',
        where: 'El altar exterior y el acceso al Heijal',
        rule: 'Un solo toro simboliza la cercanía íntima con Israel; comienza la mención de la lluvia.',
      },
      steps: [
        'La festividad concluye con una bendición, como en el octavo día de Shlomó: «Bendijeron al rey y fueron a sus tiendas alegres y contentos de corazón».',
        'Rashi cita el Midrash: como un rey que pide a sus hijos quedarse un día más, Hashem dice a Israel: «Me resulta difícil despedirme de ustedes».',
        'Los peregrinos pernoctan en la ciudad esa noche y parten hacia sus hogares por la mañana.',
      ],
      callouts: {
        shatzeres_farewell_blessing_main: 'Los peregrinos se despiden',
        shatzeres_farewell_blessing_ctx: '«Me resulta difícil despedirme de ustedes»',
      },
    },
  },
  maamad_taanis: {
    maamad_nikanor_stand: {
      headline: '«¿Cómo puede ofrecerse el sacrificio de una persona si ella no está presente junto a él?».',
      facts: {
        who: 'Delegados Anshei Maamad en representación de los 24 turnos',
        where: 'La plataforma del Maamad en el patio y las asambleas locales',
        rule: 'Israel lee Maaseh Bereshit y ora junto con la ofrenda diaria del Tamid.',
      },
      steps: [
        '«¿Cómo puede ofrecerse el sacrificio de una persona si ella no está presente junto a él?».',
        'El Tamid pertenece a todo Israel, de modo que los hombres del Maamad permanecen aquí en representación de todos.',
        'Al mismo tiempo, los demás integrantes de su grupo se reúnen en sus ciudades y leen el relato de la Creación.',
        'De lunes a jueves guardan ayuno.',
      ],
      callouts: {
        maamad_nikanor_stand_main: 'Presentes junto al Tamid',
        maamad_nikanor_stand_ctx: 'Los delegados de todo Israel',
      },
    },
    maamad_fast_trumpets: {
      headline: 'En Rosh Hashaná el shofar suena largo y las trompetas cortas.',
      facts: {
        who: 'Delegados Anshei Maamad en representación de los 24 turnos',
        where: 'La plataforma del Maamad en el patio y las asambleas locales',
        rule: 'Israel lee Maaseh Bereshit y ora junto con la ofrenda diaria del Tamid.',
      },
      steps: [
        'En Rosh Hashaná el shofar suena largo y las trompetas cortas.',
        'En un ayuno público ocurre lo contrario: el shofar suena corto y las trompetas largas, porque la mitzvá del día son las trompetas.',
        'El shofar es el cuerno curvo de un carnero, con su embocadura recubierta de plata.',
      ],
      callouts: {
        maamad_fast_trumpets_main: 'Las trompetas del ayuno',
        maamad_fast_trumpets_ctx: 'Trompetas largas, shofar corto',
      },
    },
    maamad_six_blessings: {
      headline: 'Se saca la Teivá a la plaza abierta y se coloca ceniza sobre ella y sobre las cabezas del pueblo.',
      facts: {
        who: 'Delegados Anshei Maamad en representación de los 24 turnos',
        where: 'La plataforma del Maamad en el patio y las asambleas locales',
        rule: 'Israel lee Maaseh Bereshit y ora junto con la ofrenda diaria del Tamid.',
      },
      steps: [
        'Se saca la Teivá a la plaza abierta y se coloca ceniza sobre ella y sobre las cabezas del pueblo.',
        'El anciano dice: «Hermanos míos, de los habitantes de Nínive no dice que Hashem vio su cilicio y su ayuno, sino que vio sus obras».',
        'Luego se añaden seis bendiciones a las dieciocho, y cada una concluye con «Quien respondió…»,',
        'terminando con «…Él les responderá».',
      ],
      callouts: {
        maamad_six_blessings_main: 'Seis bendiciones delante de la Teivá',
        maamad_six_blessings_ctx: '«Quien respondió a Abraham…»',
      },
    },
    maamad_neilah_hope: {
      headline: 'En los ayunos, los Maamadot y Yom Kipur el día tiene cuatro plegarias: Shajarit, Musaf, Minjá y Neilá.',
      facts: {
        who: 'Delegados Anshei Maamad en representación de los 24 turnos',
        where: 'La plataforma del Maamad en el patio y las asambleas locales',
        rule: 'Israel lee Maaseh Bereshit y ora junto con la ofrenda diaria del Tamid.',
      },
      steps: [
        'En los ayunos, los Maamadot y Yom Kipur el día tiene cuatro plegarias: Shajarit, Musaf, Minjá y Neilá, el cierre de los portones.',
        'En cada una de ellas los Kohanim pueden alzar sus manos para bendecir.',
        'El sol se pone, y el pueblo permanece aún ante Hashem lleno de esperanza.',
      ],
      callouts: {
        maamad_neilah_hope_main: 'Neilá al anochecer',
        maamad_neilah_hope_ctx: 'La cuarta plegaria del día',
      },
    },
  },
  taharas_hametzora: {
    metzora_tzipporim: {
      headline: 'El Kóhen sale al encuentro de la persona que ha sanado.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'El Kóhen sale al encuentro de quien ha sanado.',
        'Una de dos aves puras se sacrifica sobre agua de manantial en un recipiente de barro nuevo.',
        'Ata madera de cedro e hisopo con lana carmesí, sostiene el ave viva junto con ellos, los sumerge y rocía siete veces el dorso de la mano de la persona sanada.',
        'Luego suelta el ave viva sobre campo abierto.',
      ],
      callouts: {
        metzora_tzipporim_main: 'Dos aves y agua de manantial',
        metzora_tzipporim_ctx: 'El ave viva vuela libre sobre el campo',
      },
    },
    metzora_shaving_seven: {
      headline: 'Durante siete días cuenta dentro del campamento o de la ciudad, pero todavía no en su propia casa.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'Durante siete días cuenta dentro del campamento o de la ciudad, aunque aún no en su propio hogar.',
        'El séptimo día se lo rasura por segunda vez, lava sus vestiduras y se sumerge.',
        'En el Segundo Templo volvía a sumergirse el octavo día, en una cámara de Ezrat Nashim.',
        'La Mishná afirma que las cámaras esquineras también serán así en el futuro.',
      ],
      callouts: {
        metzora_shaving_seven_main: 'Segunda rasura e inmersión',
        metzora_shaving_seven_ctx: 'Los cuatro patios esquineros de Yejezkel',
      },
    },
    metzora_asham_tenufah: {
      headline: 'Presenta tres animales: un Jatat, un Asham y una Olá.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'Presenta tres animales: un Jatat, un Asham y una Olá.',
        'La persona pobre trae aves para el Jatat y la Olá, pero el cordero del Asham es el mismo para todos.',
        'Mientras el cordero aún vive, se lo mece junto con un log de aceite: hacia adelante y hacia atrás, arriba y abajo.',
        'Toda Tenufá se realiza en el lado oriental.',
      ],
      callouts: {
        metzora_asham_tenufah_main: 'El Asham y el log de aceite',
        metzora_asham_tenufah_ctx: 'Un cordero vivo se mece ante Hashem',
      },
    },
    metzora_nikanor_behonos: {
      headline: 'Está sanado, pero aún le falta expiación, por lo que no puede entrar en la Azará.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'Está sanado, pero todavía le falta expiación, por lo que no puede ingresar en la Azará.',
        'Permanece en el portón mientras el Kóhen está adentro.',
        'Introduce la cabeza y el Kóhen aplica sangre del Asham en su oreja derecha.',
        'Luego introduce la mano derecha, para el pulgar, y el pie derecho, para el dedo gordo.',
      ],
      callouts: {
        metzora_nikanor_behonos_main: 'En el portón oriental',
        metzora_nikanor_behonos_ctx: 'Oreja, pulgar y dedo gordo del pie',
      },
    },
    metzora_seven_oil: {
      headline: 'Se vierte aceite del log en la palma izquierda de un Kóhen.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'Se vierte aceite del log en la palma izquierda de un Kóhen.',
        'Sumerge el índice derecho y rocía siete veces en dirección al Kodesh HaKodashim, sumergiendo de nuevo para cada aspersión.',
        'Luego regresa al portón.',
        'Coloca aceite sobre la oreja, el pulgar y el dedo gordo donde había puesto la sangre, y el aceite restante en su palma lo aplica sobre la cabeza para expiar por él ante Hashem.',
      ],
      callouts: {
        metzora_seven_oil_main: 'Siete aspersiones de aceite',
        metzora_seven_oil_ctx: 'Hacia el Kodesh HaKodashim',
      },
    },
    metzora_restored_entry: {
      headline: 'Se ofrecen el Jatat y la Olá, y su expiación queda completa.',
      facts: {
        who: 'El metzorá en proceso de purificación y el Kóhen oficiante',
        where: 'Sha’ar Nikanor (ritos de oreja, pulgar y dedo del pie) y el altar',
        rule: 'Dos aves, cedro, hisopo y lana carmesí; luego sangre y siete aspersiones de aceite en el octavo día.',
      },
      steps: [
        'Se ofrecen el Jatat y la Olá, y su expiación queda consumada.',
        'Quien permaneció solo fuera del campamento puede ahora entrar en la Azará y comer de las ofrendas sagradas, como todo Israel.',
        'Su familia y su pueblo lo reciben con alegría.',
      ],
      callouts: {
        metzora_restored_entry_main: 'De regreso entre su pueblo',
        metzora_restored_entry_ctx: 'Entra en los patios de Hashem',
      },
    },
  },
  tiglachas_hanazir: {
    nazir_three_offerings: {
      headline: 'El nazir puro trae 3 animales y 20 panes; el nazir impuro reinicia su cuenta tras 2 aves y un Asham.',
      facts: {
        who: 'El nazir que completa su voto y el Kóhen receptor',
        where: 'El lugar de presentación en la Azará',
        rule: 'Orden: primero Jatat, luego Olá y después Shelamim (20 panes: 10 Jalot y 10 Rekikín).',
      },
      steps: [
        'Se presenta una cordera (Jatat), un cordero macho (Olá) y un carnero (Shelamim).',
        'Se lleva la cesta de 10 Jalot y 10 Rekikín junto con el carnero.',
      ],
      callouts: {
        nz_to_basket: 'Cesta del nazir con 20 panes',
        nz_to_ram: 'Jatat, Olá y Shelamim',
      },
    },
    nazir_shelamim_cauldron: {
      headline: 'Se cocina la carne del carnero.',
      facts: {
        who: 'El nazir que completa su voto y el Kóhen',
        where: 'Lishkat HaNezirim (esquina sureste de Ezrat Nashim)',
        rule: 'Tres ofrendas, 20 panes, el cabello quemado bajo la olla y luego la Tenufá del Zeroa mano bajo mano.',
      },
      steps: [
        'Se cocina la carne del carnero.',
        'Yejezkel vio un patio en cada esquina del atrio exterior, donde se cocinan las ofrendas del pueblo.',
        'La Mishná compara las cámaras de Ezrat Nashim con ellos, y Lishkat HaNezirim es una de ellas.',
        'Una pata delantera cocida (Zeroa) se retira de la olla como porción del Kóhen.',
      ],
      callouts: {
        nazir_shelamim_cauldron_main: 'Los Shelamim son cocinados',
        nazir_shelamim_cauldron_ctx: 'Los cuatro patios esquineros de Yejezkel',
      },
    },
    nazir_hair_beneath_pot: {
      headline: 'El cabello consagrado se rocía con caldo y se quema bajo la olla de Shelamim (Jajamim frente a Rabí Meir).',
      facts: {
        who: 'El nazir que concluye su voto',
        where: 'Lishkat HaNezirim (sureste de Ezrat Nashim)',
        rule: 'Jajamim: solo el nazir puro en el Mikdash; Rabí Meir: todos salvo el impuro fuera del Templo.',
      },
      steps: [
        'Se rasura el cabello tras el sacrificio de los Shelamim (Rabí Elazar: tras el Jatat).',
        'Se vierte caldo sobre el cabello y se arroja al fuego bajo la olla.',
      ],
      callouts: {
        nz_hp_pot: 'Caldero de Shelamim y fuego',
        nz_hp_hair: 'Cabello rasurado y caldo',
      },
    },
    nazir_zeroa_tenufah: {
      headline: 'El Kóhen toma la pata delantera cocida del carnero, una Jalá y un Rakik de la cesta.',
      facts: {
        who: 'El nazir que completa su voto y el Kóhen',
        where: 'Lishkat HaNezirim (sureste de Ezrat Nashim)',
        rule: 'Tres ofrendas, 20 panes, el cabello quemado bajo la olla y luego la Tenufá del Zeroa mano bajo mano.',
      },
      steps: [
        'El Kóhen toma la pata delantera cocida del carnero, una Jalá y un Rakik de la cesta.',
        'Los coloca sobre las palmas del nazir y sitúa sus propias manos debajo.',
        'Juntos los mecen delante de Hashem, hacia adelante y atrás, arriba y abajo.',
        'La pata delantera y los dos panes pasan entonces a pertenecer al Kóhen.',
      ],
      callouts: {
        nazir_zeroa_tenufah_main: 'Manos bajo manos',
        nazir_zeroa_tenufah_ctx: 'La Tenufá del Zeroa cocido',
      },
    },
    nazir_wine_permitted: {
      headline: 'Los días que fueron consagrados a Hashem han concluido.',
      facts: {
        who: 'El nazir que completa su voto y el Kóhen',
        where: 'Lishkat HaNezirim (sureste de Ezrat Nashim)',
        rule: 'Tres ofrendas, 20 panes, el cabello quemado bajo la olla y luego la Tenufá del Zeroa mano bajo mano.',
      },
      steps: [
        'Los días consagrados a Hashem han llegado a su término.',
        'La Torá todavía llama a esta persona «nazir», y ahora le permite beber vino.',
        'Regresa a su vida cotidiana llevando consigo lo aprendido durante aquellos días de santidad.',
      ],
      callouts: {
        nazir_wine_permitted_main: '«Y después el nazir podrá beber vino»',
        nazir_wine_permitted_ctx: 'El voto ha sido cumplido',
      },
    },
  },
  seder_hasotah: {
    sotah_sanhedrin_counsel: {
      headline: 'Solo el Gran Tribunal en Jerusalén puede juzgar este asunto.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Solo el Gran Tribunal en Jerusalén puede conocer de este caso.',
        'Los jueces la exhortan con palabras solemnes a decir la verdad y la llaman «hija mía».',
        'Le advierten que el vino, la burla, la juventud y las malas compañías desvían a muchas personas.',
        'Le ruegan: «Actúa por el gran Nombre escrito en santidad, para que no sea borrado en el agua».',
      ],
      callouts: {
        sotah_sanhedrin_counsel_main: 'Ante el Gran Sanhedrín',
        sotah_sanhedrin_counsel_ctx: '«Hija mía, mucho hace el vino»',
      },
    },
    sotah_nikanor_stand: {
      headline: 'Si ella declara «estoy pura», es llevada al portón oriental, a la entrada de Sha’ar Nikanor.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Si ella afirma «estoy pura», es conducida al portón oriental, a la entrada de Sha’ar Nikanor.',
        'Este se halla frente al Kodesh HaKodashim, de modo que ella permanece «delante de Hashem».',
        'El Kóhen le toma juramento en un idioma que ella comprenda, y responde «Amén, amén».',
        'La Mishná describe severos pasos destinados a sacar a la luz la verdad.',
      ],
      callouts: {
        sotah_nikanor_stand_main: 'Delante de Hashem, en el portón oriental',
        sotah_nikanor_stand_ctx: 'El portón oriental de la Azará',
      },
    },
    sotah_kiyor_and_earth: {
      headline: 'Un Kóhen toma una vasija de barro nueva y extrae medio log de agua del Kiyor.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Un Kóhen toma una vasija de barro nueva y recoge medio log de agua del Kiyor.',
        'Ingresa en el Heijal y gira hacia su derecha.',
        'Allí, en el pavimento, hay una losa de mármol de una amá por una amá con una argolla.',
        'Levanta la losa, toma tierra de debajo de ella y la coloca sobre el agua de manera que resulte visible.',
      ],
      callouts: {
        sotah_kiyor_and_earth_main: 'Agua del Kiyor y tierra del Santuario',
        sotah_kiyor_and_earth_ctx: 'Una vasija de barro nueva',
      },
    },
    sotah_megillah_erased: {
      headline: 'Un Kóhen escribe las palabras del juramento en pergamino, incluyendo el Nombre de Hashem tal como está escrito.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Un Kóhen escribe el juramento sobre pergamino, con el Nombre de Hashem tal como se escribe.',
        'Emplea tinta simple, sin goma ni vitriolo, para que pueda borrarse.',
        'Luego borra la escritura en el agua hasta que no quede rastro alguno.',
        'La Torá prohíbe borrar el Nombre de Hashem, pero aquí lo ordena en aras de la paz.',
      ],
      callouts: {
        sotah_megillah_erased_main: 'El Nombre se borra por la paz',
        sotah_megillah_erased_ctx: '«Hacer la paz entre el esposo y su esposa»',
      },
    },
    sotah_barley_minchah: {
      headline: 'Su ofrenda es harina simple de cebada, sin aceite ni incienso.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Su ofrenda es harina común de cebada, sin aceite ni olíbano.',
        'Su esposo la trae en una cesta de hojas de palmera, una Kefifá Mitzrit.',
        'Ella bebe el agua.',
        'Después la harina se traslada a un recipiente sagrado y se deposita sobre sus manos.',
      ],
      callouts: {
        sotah_barley_minchah_main: 'Minjat Kenaot',
        sotah_barley_minchah_ctx: 'Harina de cebada sin aceite',
      },
    },
    sotah_shalom_bayis: {
      headline: 'Si fue fiel, el agua no le causa daño y limpia su nombre ante todos.',
      facts: {
        who: 'La esposa bajo sospecha, su esposo, el Kóhen y los testigos',
        where: 'Sha’ar Nikanor y la fuente del Kiyor con agua y tierra',
        rule: 'El Nombre de Hashem se borra en las aguas amargas únicamente para restablecer la paz entre el esposo y su esposa.',
      },
      steps: [
        'Si fue fiel, el agua no le causa daño alguno y la vindica ante toda la congregación.',
        'La Torá le promete una bendición: «Quedará absuelta y concebirá descendencia».',
        'Regresa a casa junto a su esposo y la duda queda disipada.',
        'De aquí aprenden Jazal cuán grande es el valor de la paz.',
      ],
      callouts: {
        sotah_shalom_bayis_main: 'La paz regresa al hogar',
        sotah_shalom_bayis_ctx: '«Quedará absuelta y concebirá descendencia»',
      },
    },
  },
  shekalim_lishkah: {
    shekalim_adar: {
      headline: 'El primero de Adar, el Beit Din envía un pregón a todo Israel: preparen su medio shékel.',
      facts: {
        who: 'El heraldo, cambistas, Gizbarim y Kohanim',
        where: 'Lishkat HaTerumá y los 13 Shofarot',
        rule: 'El medio shékel recaudado desde el 1 de Adar financia por igual todas las ofrendas comunitarias.',
      },
      steps: [
        'El primero de Adar, el Beit Din envía un anuncio a todo Israel: preparen su medio shékel.',
        'El año nuevo para las ofrendas comienza el primero de Nisán, y a partir de entonces el Tamid se adquiere con monedas nuevas.',
        'El pregón sale con un mes de anticipación para que cada localidad disponga de tiempo suficiente.',
      ],
      callouts: {
        shekalim_adar_main: 'El llamado del medio shékel',
        shekalim_adar_ctx: '«El 1 de Adar se anuncian los Shekalim»',
      },
    },
    shekalim_tables: {
      headline: 'El quince de Adar los cambistas se sientan junto a sus mesas en las ciudades.',
      facts: {
        who: 'El heraldo, cambistas, Gizbarim y Kohanim',
        where: 'Lishkat HaTerumá y los 13 Shofarot',
        rule: 'El medio shékel recaudado desde el 1 de Adar financia por igual todas las ofrendas comunitarias.',
      },
      steps: [
        'El quince de Adar los cambistas disponen sus mesas en las ciudades.',
        'El veinticinco se instalan dentro del Beit HaMikdash.',
        'Cada hombre entrega medio shékel —tanto el rico como el pobre por igual—, y quien trae otras monedas las cambia allí.',
      ],
      callouts: {
        shekalim_tables_main: 'Las mesas de los cambistas',
        shekalim_tables_ctx: 'Primero en las ciudades, luego en el Mikdash',
      },
    },
    shekalim_vault: {
      headline: 'Tres veces al año se retiran fondos de la cámara: antes de Pésaj, antes de Shavuot y antes de Sukot.',
      facts: {
        who: 'El heraldo, cambistas, Gizbarim y Kohanim',
        where: 'Lishkat HaTerumá y los 13 Shofarot',
        rule: 'El medio shékel recaudado desde el 1 de Adar financia por igual todas las ofrendas comunitarias.',
      },
      steps: [
        'Tres veces al año se extrae la contribución de la cámara: antes de Pésaj, antes de Shavuot y antes de Sukot.',
        'Quien entra no viste manto con doblez, ni zapatos o sandalias, ni tefilín ni amuleto.',
        'Porque si algún día llegara a enriquecerse, alguien podría murmurar que tomó dinero de la cámara.',
        'Toda persona debe estar libre de sospecha ante los seres humanos tal como lo está ante Hashem.',
      ],
      callouts: {
        shekalim_vault_main: 'Limpio ante Hashem y ante Israel',
        shekalim_vault_ctx: 'Sin bolsillo, ni doblez, ni calzado',
      },
    },
    shekalim_baskets: {
      headline: 'Llena tres cestas de tres seá cada una, marcadas Álef, Beit y Guímel, para saber cuál se llenó primero y usarla primero.',
      facts: {
        who: 'El heraldo, cambistas, Gizbarim y Kohanim',
        where: 'Lishkat HaTerumá y los 13 Shofarot',
        rule: 'El medio shékel recaudado desde el 1 de Adar financia por igual todas las ofrendas comunitarias.',
      },
      steps: [
        'Llena tres cestas de tres seá cada una, marcadas Álef, Beit y Guímel, para identificar el orden y utilizar primero la primera.',
        'Pregunta: «¿Separaré?».',
        'Y le responden tres veces: «¡Separa!».',
        'Separa la contribución en nombre de todo Israel, tanto los cercanos como los lejanos.',
      ],
      callouts: {
        shekalim_baskets_main: 'Álef, Beit, Guímel',
        shekalim_baskets_ctx: '«¿Separaré?» «¡Separa, separa, separa!»',
      },
    },
    shekalim_shofaros: {
      headline: 'Trece cofres con forma de shofar permanecen en el Beit HaMikdash.',
      facts: {
        who: 'El heraldo, cambistas, Gizbarim y Kohanim',
        where: 'Lishkat HaTerumá y los 13 Shofarot',
        rule: 'El medio shékel recaudado desde el 1 de Adar financia por igual todas las ofrendas comunitarias.',
      },
      steps: [
        'Trece cofres con forma de shofar se ubican en el Beit HaMikdash.',
        'Son estrechos en la boca y anchos en la base, para que nadie pueda introducir la mano.',
        'Dos corresponden a los shekalim del año en curso y del año anterior.',
        'Los demás son para ofrendas de aves, pichones de Olá, leña, incienso, oro para la Kapóret y seis para donaciones voluntarias.',
      ],
      callouts: {
        shekalim_shofaros_main: 'Los trece Shofarot',
        shekalim_shofaros_ctx: 'Estrechos arriba y anchos abajo',
      },
    },
  },
  sacred_craftsmen: {
    crafts_spices: {
      headline: 'La familia Beit Avtinas pesa once especias para el Ketóret, entre ellas bálsamo, ónice, gálbano y olíbano.',
      facts: {
        who: 'Beit Avtinas, Beit Garmú, elaboradores del Javitin y Pinjás',
        where: 'Las respectivas cámaras artesanales del Templo',
        rule: 'Cada familia custodiaba un arte sagrado irreemplazable: el humo del Ketóret, el pan, el Javitin y las vestiduras.',
      },
      steps: [
        'Beit Avtinas pesa once especias para el Ketóret, entre ellas bálsamo, ónice, gálbano y olíbano.',
        'La cantidad anual es de 368 mané.',
        'Corresponde un mané a cada uno de los 365 días del año solar: medio por la mañana y medio por la tarde.',
        'De los tres mané restantes el Kóhen Gadol toma sus puñados en Yom Kipur.',
      ],
      callouts: {
        crafts_spices_main: 'Las once especias',
        crafts_spices_ctx: '368 mané para un año',
      },
    },
    crafts_mortar: {
      headline: 'Las especias se machacan en un mortero de bronce.',
      facts: {
        who: 'Beit Avtinas, Beit Garmú, elaboradores del Javitin y Pinjás',
        where: 'Las respectivas cámaras artesanales del Templo',
        rule: 'Cada familia custodiaba un arte sagrado irreemplazable: el humo del Ketóret, el pan, el Javitin y las vestiduras.',
      },
      steps: [
        'Las especias se muelen en un mortero de bronce.',
        'Mientras un hombre tritura, otro marca el compás exclamando: «¡Muélelo bien, bien muélelo!», porque la voz favorece a las especias.',
        'Beit Avtinas agrega además una hierba llamada ma’alé ashán, «la que eleva el humo».',
        'Gracias a ella, el humo del Ketóret asciende recto como una vara.',
      ],
      callouts: {
        crafts_mortar_main: '«Muélelo bien»',
        crafts_mortar_ctx: 'La voz favorece a las especias',
      },
    },
    crafts_garmu: {
      headline: 'El viernes, Beit Garmú hornea los doce panes del Lejem HaPanim.',
      facts: {
        who: 'Beit Avtinas, Beit Garmú, elaboradores del Javitin y Pinjás',
        where: 'Las respectivas cámaras artesanales del Templo',
        rule: 'Cada familia custodiaba un arte sagrado irreemplazable: el humo del Ketóret, el pan, el Javitin y las vestiduras.',
      },
      steps: [
        'Los viernes, Beit Garmú hornea los doce panes del Lejem HaPanim.',
        'Cada pan tiene paredes alzadas, como un cofre sin tapa o, según otra opinión, como una barca que se mece.',
        'Para conservar la forma emplean tres moldes: uno para la masa, otro en el horno y uno de oro al salir.',
        'Otros sabían hornearlo, pero solo Beit Garmú lograba retirarlo entero del horno.',
      ],
      callouts: {
        crafts_garmu_main: 'El pan de Beit Garmú',
        crafts_garmu_ctx: 'Doce panes y tres moldes',
      },
    },
    crafts_chavitin: {
      headline: 'Cada día el Kóhen Gadol ofrece una minjá propia: un isarón de sémola fina con tres log de aceite.',
      facts: {
        who: 'Beit Avtinas, Beit Garmú, elaboradores del Javitin y Pinjás',
        where: 'Las respectivas cámaras artesanales del Templo',
        rule: 'Cada familia custodiaba un arte sagrado irreemplazable: el humo del Ketóret, el pan, el Javitin y las vestiduras.',
      },
      steps: [
        'Cada día el Kóhen Gadol trae una ofrenda vegetal propia: un isarón de sémola fina con tres log de aceite.',
        'Con ella se forman doce tortas.',
        'La masa se escalda en agua hirviendo, se hornea ligeramente y luego se fríe en una plancha llana, la Majavat.',
        'La mitad se ofrece con el Tamid matutino y la otra mitad con el Tamid vespertino.',
      ],
      callouts: {
        crafts_chavitin_main: 'El Javitin del Kóhen Gadol',
        crafts_chavitin_ctx: 'Lishkat Osei Javitin',
      },
    },
    crafts_pinchas: {
      headline: 'Pinjás está encargado de las vestiduras de los Kohanim.',
      facts: {
        who: 'Beit Avtinas, Beit Garmú, elaboradores del Javitin y Pinjás',
        where: 'Las respectivas cámaras artesanales del Templo',
        rule: 'Cada familia custodiaba un arte sagrado irreemplazable: el humo del Ketóret, el pan, el Javitin y las vestiduras.',
      },
      steps: [
        'Pinjás custodia las vestiduras de los Kohanim.',
        'Hay noventa y seis compartimentos para ellas, cuatro por cada uno de los veinticuatro turnos: túnicas, calzones, fajas y turbantes.',
        'El nombre de cada prenda figura inscrito, y permanecen cerrados hasta la semana correspondiente a ese turno.',
        'Las vestiduras doradas del Kóhen Gadol se guardan en un cofre propio.',
      ],
      callouts: {
        crafts_pinchas_main: 'El guardián de las vestiduras',
        crafts_pinchas_ctx: 'Noventa y seis lugares para las vestiduras sagradas',
      },
    },
  },
  kohen_gadol_investiture: {
    kg_vestments: {
      headline: 'El nuevo Kóhen Gadol viste las ocho Bigdei Zahav llevando las doce tribus sobre su corazón.',
      facts: {
        who: 'El nuevo Kóhen Gadol y los Kohanim que lo asisten',
        where: 'Lishkat Pinjás HaMalbish',
        rule: 'El Kóhen común usa 4 vestiduras; el Kóhen Gadol añade Meíl, Efod, Jóshen y Tzitz.',
      },
      steps: [
        'Coloca túnica, calzones, faja y turbante.',
        'Añade el Meíl con sus campanillas, el Efod, el Jóshen y el Tzitz de oro.',
      ],
      callouts: {
        kg_v_robe: 'Ocho vestiduras doradas',
        kg_v_rack: 'Guardarropa de Lishkat Pinjás',
      },
      shittos: [
        'Compare 72 campanillas (Rambam) frente a 36 campanillas (Rabí Dosa).',
        'Compare el Meíl hendido (Rambam) frente a la túnica sin hendidura (Ra’avad).',
        'Compare la inscripción del Tzitz en 1 línea frente a 2 líneas.',
      ],
    },
    kg_anointing: {
      headline: 'El Shemen HaMishjá preparado por Moshé fue ocultado en tiempos del rey Yoshiyahu.',
      facts: {
        who: 'El nuevo Kóhen Gadol y los ancianos supervisores',
        where: 'Lishkat Pinjás, la Azará y el altar',
        rule: 'Siete días con ocho vestiduras; ungido mientras existió el Shemen HaMishjá, y luego Merubé Begadim.',
      },
      steps: [
        'El Shemen HaMishjá elaborado por Moshé fue escondido en los días del rey Yoshiyahu.',
        'La Guemará enseña que todo el aceite permanece guardado para el tiempo venidero.',
        'Entonces volverá a verterse sobre la cabeza del Kóhen Gadol y entre sus párpados en forma de la letra griega ji, y vestirá las ocho prendas durante siete días.',
      ],
      callouts: {
        kg_anointing_main: 'Shemen HaMishjá',
        kg_anointing_ctx: 'Aceite sobre la cabeza y entre los párpados',
      },
      shittos: [
        'Alterne entre 72 y 36 campanillas en el borde del Meíl.',
        'Alterne entre la inscripción del Tzitz en 1 línea y en 2 líneas.',
      ],
    },
    kg_chinuch: {
      headline: 'Todo Kóhen trae una ofrenda vegetal el primer día de su servicio: una décima de eifá de harina fina.',
      facts: {
        who: 'El nuevo Kóhen Gadol y los ancianos supervisores',
        where: 'Lishkat Pinjás, la Azará y el altar',
        rule: 'Siete días con ocho vestiduras; ungido mientras existió el Shemen HaMishjá, y luego Merubé Begadim.',
      },
      steps: [
        'Cada Kóhen trae una minjá el primer día en que sirve: una décima de eifá de sémola fina.',
        'El Kóhen Gadol la trae al ser investido y, a partir de entonces, ofrece Javitin cada día.',
        'Se lleva a la esquina suroeste del altar.',
        'Nadie come de la ofrenda vegetal de un Kóhen: arde por completo para Hashem.',
      ],
      callouts: {
        kg_chinuch_main: 'Minjat Jinuj',
        kg_chinuch_ctx: '«Será quemada por completo»',
      },
      shittos: [
        'Alterne entre 72 y 36 campanillas en el borde del Meíl.',
        'Alterne entre la inscripción del Tzitz en 1 línea y en 2 líneas.',
      ],
    },
    kg_blessing: {
      headline: 'El Kóhen Gadol permanece junto a sus hermanos y bendice al pueblo.',
      facts: {
        who: 'El nuevo Kóhen Gadol y los ancianos supervisores',
        where: 'Lishkat Pinjás, la Azará y el altar',
        rule: 'Siete días con ocho vestiduras; ungido mientras existió el Shemen HaMishjá, y luego Merubé Begadim.',
      },
      steps: [
        'El Kóhen Gadol permanece junto a sus hermanos y bendice al pueblo.',
        'Los demás Kohanim alzan las manos sobre sus cabezas, mientras él no las eleva más arriba del Tzitz.',
        'Un toro al norte del altar evoca los Miluím, los siete días en que Moshé ofreció un toro y dos carneros para consagrar a Aharón y sus hijos.',
        'Se muestra aquí con fines didácticos.',
      ],
      callouts: {
        kg_blessing_main: 'El nuevo Kóhen Gadol bendice a Israel',
        kg_blessing_ctx: '«Para bendecir a Su pueblo Israel con amor»',
      },
      shittos: [
        'Alterne entre 72 y 36 campanillas en el borde del Meíl.',
        'Alterne entre la inscripción del Tzitz en 1 línea y en 2 líneas.',
      ],
    },
  },
  sanhedrin_urim: {
    sanhedrin_lineage: {
      headline: 'Los setenta y un ancianos del Gran Sanhedrín se sientan en semicírculo para poder verse unos a otros.',
      facts: {
        who: '71 jueces del Sanhedrín, el Kóhen candidato y el rey',
        where: 'Lishkat HaGazit (mitad no consagrada) y el Heijal',
        rule: 'Solo reyes davídicos pueden sentarse en la Azará; los Urim VeTumim no respondían en el Segundo Templo.',
      },
      steps: [
        'Los setenta y un ancianos del Gran Sanhedrín se sientan en semicírculo para verse mutuamente.',
        'Ante ellos comparecen los Kohanim que desean servir.',
        'El tribunal examina el linaje de cada uno y verifica que no posea defecto físico alguno.',
        'Se sientan en la mitad de Lishkat HaGazit que no es sagrada, porque solo un rey de la casa de David puede sentarse en la Azará.',
      ],
      callouts: {
        sanhedrin_lineage_main: 'El tribunal examina a los Kohanim',
        sanhedrin_lineage_ctx: 'Setenta y un ancianos en semicírculo',
      },
      shittos: [
        'Alterne entre las letras sobresalientes (Rambam) y luminosas (Rambán) del Jóshen.',
      ],
    },
    sanhedrin_feast: {
      headline: 'Un Kóhen en quien se halla defecto viste de negro, se envuelve en negro y se retira en silencio.',
      facts: {
        who: '71 jueces del Sanhedrín, el Kóhen candidato y el rey',
        where: 'Lishkat HaGazit (mitad no consagrada) y el Heijal',
        rule: 'Solo reyes davídicos pueden sentarse en la Azará; los Urim VeTumim no respondían en el Segundo Templo.',
      },
      steps: [
        'El Kóhen en quien se encuentra una descalificación se viste de negro, se cubre de negro y sale en silencio.',
        'Aquel en quien no se halla defecto viste de blanco, se envuelve en blanco y entra a servir junto a sus hermanos.',
        'Celebran un día festivo cuando no se halla mácula alguna en la familia de Aharón.',
        'Declaran: «Bendito es Quien eligió a Aharón y a sus hijos para estar de pie y servir delante de Hashem».',
      ],
      callouts: {
        sanhedrin_feast_main: 'Vestido de blanco',
        sanhedrin_feast_ctx: '«E hicieron un día festivo»',
      },
      shittos: [
        'Alterne entre las letras sobresalientes (Rambam) y luminosas (Rambán) del Jóshen.',
      ],
    },
    urim_question: {
      headline: 'Se formula consulta únicamente para un rey, para el Beit Din o para alguien a quien necesita la comunidad.',
      facts: {
        who: '71 jueces del Sanhedrín, el Kóhen candidato y el rey',
        where: 'Lishkat HaGazit (mitad no consagrada) y el Heijal',
        rule: 'Solo reyes davídicos pueden sentarse en la Azará; los Urim VeTumim no respondían en el Segundo Templo.',
      },
      steps: [
        'Solo se consulta para un rey, para un Beit Din o para alguien necesario para el público.',
        'El Kóhen Gadol permanece con sus ocho vestiduras mirando hacia la Shejiná.',
        'Quien pregunta se sitúa detrás de él, mirando hacia el Kóhen.',
        'No alza la voz ni piensa la pregunta únicamente en su mente: habla en voz baja, como Janá en su plegaria.',
      ],
      callouts: {
        urim_question_main: 'El rey pregunta',
        urim_question_ctx: 'Una pregunta, en voz baja',
      },
      shittos: [
        'Alterne entre las letras sobresalientes (Rambam) y luminosas (Rambán) del Jóshen.',
      ],
    },
    urim_letters: {
      headline: 'Las 22 letras hebreas figuran en las 12 piedras del Jóshen: sobresalientes (Rambam) o resplandecientes (Rambán).',
      facts: {
        who: 'El Kóhen Gadol leyendo por Rúaj HaKódesh',
        where: 'Ante el Arón y la Shejiná (ausente en el Segundo Templo)',
        rule: '«Shivtei Yah» (Rambam, sobresalientes) frente a «Shivtei Yeshurún» (Guemará/Rambán, resplandecientes).',
      },
      steps: [
        'Formule en voz baja una sola pregunta nacional mirando hacia el Kóhen Gadol.',
        'Lea las letras destacadas y únalas para componer la respuesta.',
      ],
      callouts: {
        ur_l_grid: '12 piedras tribales · 22 letras',
        ur_l_kg: 'El Kóhen Gadol frente a la Shejiná',
      },
      shittos: [
        'Alterne en vivo el Jóshen ampliado entre las letras sobresalientes del Rambam y las letras resplandecientes del Rambán.',
      ],
    },
  },
  mechusrei_kapparah: {
    mk_yoledes: {
      headline: 'Una madre recién dada a luz trae un cordero y un ave (o dos aves si es pobre) a Sha’ar Nikanor para volver a comer Kodashim.',
      facts: {
        who: 'La yoledet (madre recién dada a luz) y el Kóhen receptor',
        where: 'Sha’ar Nikanor (portón oriental no consagrado)',
        rule: '40 días tras un varón y 80 días tras una niña; completa la purificación.',
      },
      steps: [
        'Permanece en el umbral de Nikanor tras la inmersión y el conteo de los días.',
        'Entrega el cordero de un año para Olá y el ave para Jatat (o dos aves).',
      ],
      callouts: {
        mk_y_gate: 'Umbral de Sha’ar Nikanor',
        mk_y_dish: 'Fuente del ave Jatat',
      },
    },
    mk_zav_zavah: {
      headline: 'El octavo día, tras siete días limpios, el zav y la zavá traen sendos pares de aves: Jatat abajo y Olá arriba.',
      facts: {
        who: 'El zav (inmersión en manantial) y la zavá (mikve)',
        where: 'Sha’ar Nikanor hacia las esquinas suroeste y sureste del altar',
        rule: 'El Jatat HaOf se ofrece bajo la línea roja; el Olat HaOf por encima de ella.',
      },
      steps: [
        'Cuenta siete días limpios y se sumerge antes de acudir el octavo día.',
        'Presenta dos tórtolas o pichones al Kóhen en el portón.',
      ],
      callouts: {
        mk_zz_gate: 'Dos aves para el zav y la zavá',
        mk_zz_kohen: 'El Kóhen recibe en el portón',
      },
    },
    mk_oleh_veyored: {
      headline: 'La expiación escalonada adapta la ofrenda a los recursos de cada persona: cordero o cabra, dos aves o harina sin aceite.',
      facts: {
        who: 'Quien está obligado (adinerado, modesto o indigente)',
        where: 'Mesas de presentación en la Azará',
        rule: 'Por Tumat Mikdash, Shevuat HaEdut y Bituy; la harina no lleva aceite ni olíbano.',
      },
      steps: [
        'Se evalúa si la persona puede costear un animal, dos aves o harina.',
        'Se inspecciona la harina seca en el cuenco: sin aceite de oliva y sin olíbano.',
      ],
      callouts: {
        mk_ov_1: 'Nivel 1 · Cordero o cabra',
        mk_ov_2: 'Nivel 2 · Dos aves',
        mk_ov_3: 'Nivel 3 · Harina (sin aceite)',
      },
    },
    mk_kinnim_chests: {
      headline: 'Los Shofarot 3 y 4 recaudan diariamente fondos para aves a fin de que ninguna purificación se retrase; Petajyá supervisa los Kinim.',
      facts: {
        who: 'Petajyá (Memuné) y donantes obligados',
        where: 'Shofar 3 (Kinim) y Shofar 4 (Gozelei Olá)',
        rule: 'Los Kohanim vacían ambos cofres a diario para separar los Jatat inferiores de las Olot superiores.',
      },
      steps: [
        'Deposita el importe exacto en monedas en el Shofar 3 (parejas) o el 4 (aves de Olá).',
        'Los Kohanim compran, separan y ofrecen cada par antes del anochecer.',
      ],
      callouts: {
        mk_kc_3: 'Shofar 3 · Kinim',
        mk_kc_4: 'Shofar 4 · Gozelei Olá',
      },
    },
  },
  nesachim_chosamos: {
    nc_chosamos: {
      headline: 'Los peregrinos pagan a Yojanán por sellos Jotamot estampados —Éguel, Zajar, Guedí o Joté— para retirar libaciones.',
      facts: {
        who: 'Yojanán (Memuné al HaJotamot) y los peregrinos',
        where: 'Mesa de sellos en el patio o cámara',
        rule: '4 sellos (5 según Ben Azai, diferenciando al metzorá pobre del rico); conciliados cada noche.',
      },
      steps: [
        'Abona la tarifa diaria fija según la clase de animal de la ofrenda.',
        'Recibe el sello estampado para canjearlo en Lishkat HaShemanim.',
      ],
      callouts: {
        nc_c_seals: 'Fichas estampadas Jotamot',
        nc_c_scale: 'Balanza del arqueo nocturno',
      },
    },
    nc_lishkas_shemanim: {
      headline: 'Ajiyá canjea cada sello empleando medidas secas y líquidas calibradas: toro 3/½, carnero 2/⅓ y cordero 1/¼ de hin.',
      facts: {
        who: 'Ajiyá (Memuné al HaNesajim)',
        where: 'Lishkat HaShemanim (esquina suroeste de Ezrat Nashim)',
        rule: 'Los tanaítas debaten si los recipientes de harina seca iban colmados (Gadush) o rasados (Majuk).',
      },
      steps: [
        'Entrega el sello Jotam a Ajiyá para su verificación.',
        'Mide con exactitud el isarón de harina, el aceite de oliva y los recipientes de vino.',
      ],
      callouts: {
        nc_ls_bull: 'Toro · 3 isarón / ½ hin',
        nc_ls_ram: 'Carnero · 2 isarón / ⅓ hin',
        nc_ls_lamb: 'Cordero · 1 isarón / ¼ hin',
      },
    },
    nc_minchas_nesachim: {
      headline: 'La harina mezclada con aceite se quema entera sobre el fuego mientras el vino fluye por el Séfel de plata oriental hacia los Shitin.',
      facts: {
        who: 'El Kóhen que ofrece los Nesajim',
        where: 'Esquina suroeste del altar · Séfel de plata oriental',
        rule: 'Toda Olá y Shelamim animal lleva obligatoriamente una Minjat Nesajim.',
      },
      steps: [
        'Quema completamente sobre el fuego del altar la harina fina mezclada con aceite.',
        'Vierte el vino en el Séfel oriental de plata que desagua hacia los Shitin subterráneos.',
      ],
      callouts: {
        nc_mn_sefel: 'Séfel oriental de plata (vino)',
        nc_mn_west: 'Séfel occidental (agua de Sukot)',
      },
    },
    nc_hotzaas_hadeshen: {
      headline: 'Kohanim en lino gastado retiran el montón de ceniza Tapúaj fuera de la ciudad; dos veces al año se encala con un paño.',
      facts: {
        who: 'Kohanim con vestiduras gastadas (Shittá de Rashi y Rambam)',
        where: 'Montículo central del Tapúaj hacia Beit HaDeshen fuera de la ciudad',
        rule: 'Encalado antes de Pésaj y Sukot con un paño de lino, jamás con herramientas de hierro.',
      },
      steps: [
        'Se cambia de las vestiduras sagradas de servicio a prendas de lino inferiores gastadas.',
        'Se traslada el cúmulo de cenizas hasta Beit HaDeshen fuera de Jerusalén.',
        'Dos veces al año se extiende cal fresca sobre las piedras con un paño.',
      ],
      callouts: {
        nc_hh_tapuach: 'Montículo de ceniza Tapúaj',
        nc_hh_wash: 'Encalado con paño (sin hierro)',
      },
    },
  },
  arachin_bedek_habayis: {
    ab_arachin_vow: {
      headline: 'Los votos de Arajín pagan montos fijos de la Torá según edad y sexo, o Heseig Yad si quien vota es pobre.',
      facts: {
        who: 'Quien realiza el voto y el Kóhen tasador',
        where: 'Mesa de tasaciones en la entrada de la Azará',
        rule: 'No es valor de mercado, sino escala fija en shékels; al pobre se le deja lo necesario para vivir.',
      },
      steps: [
        'Se consulta la tabla fija de tasaciones por edad y sexo dispuesta por la Torá.',
        'Se ajusta a la baja según Heseig Yad cuando el declarante no puede costear el monto.',
      ],
      callouts: {
        ab_av_plaques: 'Placas de tasación por edad',
        ab_av_scale: 'Balanza de shékels',
      },
    },
    ab_hekdesh_court: {
      headline: '3 jueces tasan bienes muebles consagrados; 10 jueces (incluido un Kóhen) tasan tierras; los dueños añaden un quinto.',
      facts: {
        who: '3 o 10 jueces (al menos 1 Kóhen) y el redentor',
        where: 'Tribunal de tasaciones (Lishkat HaGazit)',
        rule: 'Al redimir un bien consagrado propio se añade un Jómesh (25 % de la base = 1/5 del total).',
      },
      steps: [
        'Se reúnen tres jueces para bienes muebles o diez (con un Kóhen incluido) para tierras.',
        'Se añade el quinto Jómesh si el propietario original rescata la propiedad.',
      ],
      callouts: {
        ab_hc_court: '10 jueces (1 Kóhen en el centro)',
        ab_hc_chomesh: 'Redención + Jómesh (un quinto)',
      },
    },
    ab_chashaim_keilim: {
      headline: 'La caridad anónima ingresa en Lishkat Jashaím; en Lishkat HaKeilim se clasifican utensilios donados cada 30 días.',
      facts: {
        who: 'Donantes discretos, pobres de hogares honorables y Gizbarim',
        where: 'Lishkat Jashaím y Lishkat HaKeilim',
        rule: 'Los utensilios aptos entran al servicio; los demás se venden para financiar Bedek HaBayit.',
      },
      steps: [
        'Los donantes aportan en silencio y los beneficiarios recogen con discreción, sin encontrarse jamás.',
        'Los Gizbarim revisan las donaciones de Lishkat HaKeilim cada treinta días.',
      ],
      callouts: {
        ab_ck_secret: 'Ranura de Lishkat Jashaím',
        ab_ck_keilim: 'Lishkat HaKeilim (clasificación cada 30 días)',
      },
    },
    ab_bedek_teivos: {
      headline: 'Las reparaciones del Devir bajan a los artesanos dentro de Teivot cerradas de 3 lados para que no miren sin necesidad.',
      facts: {
        who: 'Kohanim artesanos (lejatchila según el Rambam) y el Gizbar',
        where: 'Aberturas superiores Lulín sobre el Kodesh HaKodashim',
        rule: 'Abiertas únicamente hacia el muro en reparación; remunerados con lealtad (Melajim II 12).',
      },
      steps: [
        'Se abren las compuertas superiores Lulín en el techo sobre la zona por reparar.',
        'Se hace descender a los artesanos en Teivot de madera de 3 lados orientadas estrictamente al muro.',
      ],
      callouts: {
        ab_bt_box1: 'Teivá suspendida de 3 lados',
        ab_bt_gizbar: 'Gizbar que supervisa las reparaciones',
      },
    },
  },
};

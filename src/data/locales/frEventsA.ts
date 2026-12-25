/**
 * French (`fr`) overlay for the first 14 festival & Avodah event sequences.
 * Translated directly from canonical English `FESTIVAL_EVENTS` (`bayis_shlishi`
 * default era) in `src/data/events.ts`, mirroring the exact structure of
 * `yiEventsA.ts`. Formal *vous*, typographic `’`, French guillemets `« … »`,
 * reverent Divine names only (`Hachem`, `D.ieu`, `l’Éternel`).
 */

import type { LocaleEventOverlay } from './types';

export const FR_EVENTS_A: Readonly<Record<string, LocaleEventOverlay>> = {
  sukkos: {
    title: 'Soukkoth · Sim’hat Beith HaChoéva',
    subtitle: 'Lumière, chant et libation de l’eau',
    badge: '15–21 Tichri',
    overview: 'Des lampadaires d’or illuminent toute la ville. Les Léviim jouent sur les marches, et des hommes pieux dansent avec des flambeaux. Le matin, l’eau puisée au Chiloa’h est versée à côté du vin, et de hautes branches de saule s’inclinent au-dessus de l’autel.',
    eraNote: 'Zekharia prophétise que les nations monteront chaque année pour célébrer Soukkoth. Le plan d’Ézéchiel ne comporte pas d’Ezrat Nachim ; les lampadaires se dressent donc dans le parvis extérieur. Leur hauteur est celle du Second Temple.',
    stages: {
      sukkos_lampstands: {
        title: 'Les lampadaires d’or',
        subtitle: 'Cinquante coudées de hauteur',
        garmentBadge: 'Nuit',
        narration: 'Comme au Second Temple, de jeunes Kohanim montent sur des échelles et versent de l’huile dans quatre coupes d’or au sommet de chaque lampadaire. Les mèches sont confectionnées à partir de vêtements usagés des Kohanim. Cette lumière atteignait autrefois chaque cour de Jérusalem. Ici, les lampadaires se dressent dans le parvis extérieur.',
      },
      sukkos_torch_dance: {
        title: 'La danse aux flambeaux',
        subtitle: 'Harpes, lyres et cymbales',
        garmentBadge: 'Nuit',
        narration: 'Comme à l’époque du Second Temple, des hommes pieux et des hommes de bonnes œuvres dansent avec des flambeaux enflammés dans les mains. Les Léviim jouent de la harpe, de la lyre, des cymbales et d’innombrables autres instruments (le texte imprimé de Soukka 5:4 cite aussi des trompettes, mais le Rambam, Loulav 8:13, les omet chez les Léviim et réserve les trompettes aux Kohanim selon Bamidbar 10:8). Ici, ils se tiennent sur les huit marches de la porte intérieure.',
      },
      sukkos_trumpets: {
        title: 'Les trompettes au chant du coq',
        subtitle: 'À la porte qui s’ouvre vers l’est',
        garmentBadge: 'Avant l’aube',
        narration: 'Au Second Temple, deux Kohanim sonnaient tékia, téroua et tékia au chant du coq : à la Porte supérieure, sur la dixième marche et dans le parvis. À la porte orientale, ils se tournaient vers l’ouest et déclaraient : « Quant à nous, nos yeux sont tournés vers Hachem. » Ici, ils se tiennent à l’intérieur de la porte orientale du parvis extérieur.',
      },
      sukkos_shiloach_drawing: {
        title: 'Le puisage de l’eau au Chiloa’h',
        subtitle: '« Vous puiserez de l’eau avec joie »',
        garmentBadge: 'Tôt le matin',
        narration: 'Yechayahou promet : « Vous puiserez de l’eau avec joie aux sources du salut. » Comme au Second Temple, un Kohen remplit une fiole d’or de trois log d’eau au Chiloa’h, et le peuple remonte avec lui. Lorsqu’ils atteignent la Porte des Eaux (Chaar HaMayim), les trompettes sonnent tékia, téroua et tékia.',
      },
      sukkos_nisuch_hamayim: {
        title: 'La libation de l’eau',
        subtitle: 'Deux coupes d’argent à l’angle sud-ouest',
        garmentBadge: 'Matin',
        narration: 'Ézéchiel a vu l’eau jaillir de sous le seuil du Sanctuaire, au sud de l’autel. Ici, un Kohen gravit le kévech, tourne à gauche et verse trois log d’eau dans la coupe d’argent occidentale. Le vin est versé dans la coupe orientale. Et la foule s’écrie : « Lève la main ! »',
      },
      sukkos_hoshanos: {
        title: 'Les saules autour de l’autel',
        subtitle: 'Sept circuits le septième jour',
        garmentBadge: 'Hochanah Rabba',
        narration: 'De hautes branches de saule venues de Motsa se dressent sur les côtés de l’autel, leurs cimes recourbées au-dessus de son rebord. Durant les sept jours, soixante-dix taureaux de Moussaf sont offerts (en décroissant de treize le premier jour à sept le septième jour). Chaque jour, les Kohanim font une fois le tour de l’autel en disant : « De grâce, Hachem, sauve-nous ! » Le septième jour, ils en font le tour sept fois — avec des Loulavim selon R’ Elazar et le Rambam, ou avec des branches de saule (Aravoth) selon R’ ‘Hanina et Rav Na‘hman (Soukka 43b ; commutable dans le panneau des Chittoth). En partant, ils disent : « Quelle beauté est la tienne, ô autel ! »',
      },
      sukkos_shabbos_barrel: {
        title: 'Le tonneau d’or du Chabbath',
        subtitle: 'Eau conservée depuis la veille, non puisée le Chabbath',
        garmentBadge: 'Chabbath matin',
        narration: 'Le Chabbath, on ne puise pas d’eau. Comme au Second Temple, un tonneau d’or non consacré est rempli au Chiloa’h le vendredi et conservé dans une chambre. Le matin du Chabbath, un Kohen y remplit la fiole d’or de trois log, gravit le kévech, tourne à gauche et verse l’eau dans la coupe d’argent occidentale. Si le tonneau s’est renversé ou est resté découvert, on puise au Kiyor.',
      },
      sukkos_water_gate: {
        title: 'Les trompettes à la Porte des Eaux',
        subtitle: 'À la porte sud du parvis extérieur',
        garmentBadge: 'Tôt le matin',
        narration: 'Comme au Second Temple, les Kohanim accueillent la fiole d’eau à la porte sud par une tékia, une téroua et une tékia.',
      },
    },
  },
  pesach: {
    title: 'Veille de Pessa’h · Korban Pessa’h',
    subtitle: 'Tout un peuple en trois groupes',
    badge: '14 Nissan, après-midi',
    overview: 'Tout le peuple apporte le Korban Pessa’h en un seul après-midi. Trois groupes remplissent l’Azara tour à tour. Des rangées de Kohanim se transmettent des bassins d’or et d’argent jusqu’à l’autel, et les Léviim chantent le Hallel pour chaque groupe.',
    eraNote: 'Ézéchiel écrit : « Au premier mois, le quatorzième jour du mois, vous aurez le Pessa’h. » Au Sédèr, nous demandons à y manger des sacrifices et des offrandes de Pessa’h, dont le sang atteindra la paroi de l’autel.',
    stages: {
      pesach_three_groups: {
        title: 'Trois groupes remplissent l’Azara',
        subtitle: 'Les portes se referment derrière chaque groupe',
        garmentBadge: '14 Nissan, après-midi',
        narration: 'Le Tamid de l’après-midi est offert en premier. Puis le premier groupe entre, l’Azara se remplit et les portes sont fermées. Les trompettes sonnent tékia, téroua et tékia. Lorsque le premier groupe sort, le deuxième entre, puis le troisième : « toute l’assemblée de la communauté d’Israël ».',
      },
      pesach_mizrakim: {
        title: 'Une rangée d’argent et une rangée d’or',
        subtitle: 'Des bassins qu’on ne peut pas poser',
        garmentBadge: '14 Nissan, après-midi',
        narration: 'Un Israélite abat l’agneau et un Kohen recueille le sang. Les Kohanim se tiennent en rangées depuis cet endroit jusqu’à l’autel. Une rangée ne tient que des bassins d’argent, et la suivante uniquement des bassins d’or. Chaque Kohen reçoit un bassin plein et rend un bassin vide. Le Kohen le plus proche de l’autel projette le sang d’un seul jet vers le Yessod.',
      },
      pesach_hallel: {
        title: 'Le Hallel pour chaque groupe',
        subtitle: 'Lorsqu’ils achèvent, ils recommencent',
        garmentBadge: '14 Nissan, après-midi',
        narration: 'Pendant toute la durée des offrandes, les Léviim chantent le Hallel. S’ils l’achèvent, ils le reprennent une deuxième fois, puis une troisième, bien qu’en fait ils ne soient jamais allés jusqu’à une troisième fois. Une flûte joue devant l’autel. À chaque lecture, les trompettes sonnent tékia, téroua et tékia.',
      },
      pesach_maklos: {
        title: 'Crochets et bâtons',
        subtitle: 'Deux hommes partagent un même bâton',
        garmentBadge: '14 Nissan, vers le soir',
        narration: 'Des crochets de fer sont fixés aux murs et aux piliers, et l’on y suspend les offrandes pour les dépouiller. Quiconque ne trouve pas de place prend un bâton fin et lisse reposant sur les épaules de deux hommes. Avec le Pessa’h, les pèlerins peuvent aussi apporter la ‘Haguiga volontaire du quatorzième jour lorsque beaucoup se partagent un même agneau et que la veille de Pessa’h tombe en semaine. Lorsque la veille de Pessa’h tombe un Chabbath, nul n’emporte son offrande chez lui avant la nuit : le premier groupe sort et s’assied sur Har HaBayith, le deuxième dans le ‘Heil, et le troisième reste à sa place dans l’Azara. La nuit tombée, ils sortent et rôtissent leur Pessa’h (Pessa’him 5:10). Selon R’ Eliézer, on n’utilise pas de bâtons le Chabbath : chacun pose la main sur l’épaule de l’autre et l’on y suspend l’offrande. L’Azara est lavée à grande eau.',
      },
    },
  },
  shavuos: {
    title: 'Chavouoth · Bikourim et Chtei HaLé’hem',
    subtitle: 'Premiers fruits et pain issu du blé nouveau',
    badge: '6 Sivan',
    overview: 'À partir de Chavouoth, le peuple apporte les premiers fruits de sa terre au Mikdach au son de la flûte et des chants. Le jour même, deux pains de blé nouveau sont balancés devant Hachem avec deux agneaux.',
    eraNote: 'Ézéchiel attribue les prémices de tous les premiers fruits aux Kohanim du Sanctuaire futur. La procession est représentée ici telle que la Michna la décrit.',
    stages: {
      shavuos_procession: {
        title: 'La procession des Bikourim',
        subtitle: 'Un bœuf aux cornes dorées marche en tête',
        garmentBadge: 'À partir de Chavouoth',
        narration: 'Un bœuf marche devant eux, ses cornes recouvertes d’or et une couronne d’olivier posée sur la tête. Une flûte joue jusqu’à ce qu’ils atteignent Har HaBayith. Là, chacun charge son panier sur sa propre épaule. Les riches apportent des paniers d’argent et d’or, et les pauvres des paniers de saule écorcé.',
      },
      shavuos_mikra_bikkurim: {
        title: 'La déclaration sur les premiers fruits',
        subtitle: 'Balancement au côté de l’autel',
        garmentBadge: 'De Chavouoth à Soukkoth',
        narration: 'Les Léviim chantent : « Je T’exalterai, Hachem, car Tu m’as relevé. » L’homme abaisse le panier de son épaule et le tient par le bord. Le Kohen place sa main dessous, et ils le balancent. Il achève la lecture de « Un Araméen chercha à faire périr mon père », pose le panier près de l’autel, se prosterne et sort.',
      },
      shavuos_shtei_halechem: {
        title: 'Les deux pains',
        subtitle: 'Le premier pain du blé nouveau',
        garmentBadge: 'Chavouoth',
        narration: 'Deux pains de blé nouveau sont cuits en pâte levée (‘hamets). Chacun mesure sept téfa’him de long, quatre de large et quatre doigts de haut, avec des cornes aux angles. Ils sont balancés deux fois — d’abord avec les deux agneaux vivants (Ténoufa Bé’Hayim), puis après l’abattage avec leur poitrine et leur cuisse — d’avant en arrière, de haut en bas. Ces Kivsei Atséret (Ziv’hei Chalmei Tsibour) sont les seuls sacrifices de paix communautaires et relèvent des Kodchei Kodachim, consommés par les Kohanim mâles dans l’Azara. Un pain revient au Kohen Gadol, et les autres Kohanim se partagent le second.',
      },
      shavuos_new_harvest: {
        title: 'La nouvelle récolte au Mikdach',
        subtitle: 'Les deux pains autorisent la récolte nouvelle',
        garmentBadge: 'Chavouoth',
        narration: 'Le deuxième jour de Pessa’h, l’Omer autorise le grain nouveau partout ailleurs. Les deux pains l’autorisent au Mikdach. Dès lors, les offrandes de farine sont prélevées sur le blé nouveau et les premiers fruits sont acceptés. Ceux qui montent pour la fête apportent des holocaustes, car « on ne paraîtra pas devant Hachem les mains vides ».',
      },
    },
  },
  hakhel: {
    title: 'Hakhel · Le roi lit la Torah',
    subtitle: 'Toute la nation, une fois tous les sept ans',
    badge: '‘Hol HaMoed Soukkoth, après la Chemitta',
    overview: 'L’année qui suit la Chemitta, une fois le premier jour de Soukkoth passé, hommes, femmes et enfants se rassemblent au Mikdach. Depuis une estrade de bois, le roi lit le livre de Dévarim afin que tous entendent et apprennent.',
    eraNote: '« Car de Sion sortira la Torah, et la parole de Hachem de Jérusalem. » Le plan d’Ézéchiel ne comporte pas d’Ezrat Nachim ; l’estrade se dresse donc ici dans le parvis extérieur.',
    stages: {
      hakhel_bimah: {
        title: 'Une estrade de bois',
        subtitle: 'Les trompettes convoquent la nation',
        garmentBadge: 'Après le premier jour de Soukkoth',
        narration: 'Les trompettes retentissent dans tout Jérusalem pour rassembler le peuple. Une grande estrade de bois se dresse dans le parvis extérieur. « Rassemble le peuple : les hommes, les femmes, les enfants et l’étranger dans tes portes. » Même les petits enfants sont amenés, afin de récompenser ceux qui les portent.',
      },
      hakhel_passing_scroll: {
        title: 'Le rouleau est transmis au roi',
        subtitle: 'De main en main, pour l’honorer',
        garmentBadge: '‘Hol HaMoed Soukkoth',
        narration: 'L’officiant de la synagogue prend le Séfer Torah et le remet au chef de la synagogue. Celui-ci le remet au Ségan, le Ségan le remet au Kohen Gadol, et le Kohen Gadol le remet au roi. Il passe par de nombreuses mains afin d’être honoré. Le roi se tient debout pour le recevoir.',
      },
      hakhel_king_reads: {
        title: 'Le roi lit Dévarim',
        subtitle: 'De « Éleh HaDévarim » jusqu’aux bénédictions et malédictions',
        garmentBadge: '‘Hol HaMoed Soukkoth',
        narration: 'Le roi lit du début de Dévarim jusqu’au Chéma, puis « Véhaya im chamoa », les dîmes, le passage consacré au roi, les bénédictions et les malédictions. Il peut rester assis pour lire. S’il se tient debout, on le loue, comme le fut le roi Agrippa au Second Temple.',
      },
      hakhel_as_at_sinai: {
        title: 'Comme au jour où elle fut donnée',
        subtitle: 'Huit bénédictions après la lecture',
        garmentBadge: '‘Hol HaMoed Soukkoth',
        narration: 'Après la lecture viennent huit bénédictions : pour la Torah, l’Avoda, l’action de grâce, les fêtes, le Mikdach, Israël, les Kohanim et la prière. Le Rambam écrit que chacun doit écouter avec crainte révérencielle et joie frémissante, comme au jour où la Torah fut donnée au Sinaï, comme s’il l’entendait directement de Hachem.',
      },
    },
  },
  yovel: {
    title: 'Yovel · La cinquantième année',
    subtitle: 'La liberté à travers tout le pays',
    badge: '10 Tichri, la cinquantième année',
    overview: 'Le Beith Din compte sept fois sept ans et sanctifie la cinquantième année. À Yom Kippour, le Chofar retentit dans tout le pays. Les serviteurs hébreux rentrent chez eux, et les champs retournent à leurs familles.',
    eraNote: 'Ézéchiel parle de « l’année de la liberté », lorsque la terre donnée par le prince à l’un de ses serviteurs lui fait retour. Le Rambam écrit que lorsque Israël reviendra s’établir dans le pays, il recommencera à compter les Chemittoth et les Yovloth.',
    stages: {
      yovel_sanhedrin: {
        title: 'Le Sanhédrin sanctifie l’année',
        subtitle: 'Soixante-et-onze en demi-cercle',
        garmentBadge: 'Tichri, la cinquantième année',
        narration: '« Je rétablirai tes juges comme autrefois. » Soixante-et-onze anciens siègent en demi-cercle, afin que tous puissent se voir les uns les autres, et deux scribes se tiennent devant eux. Seul le Grand Beith Din compte les années et sanctifie la cinquantième. Ézéchiel ne décrit pas leur chambre ; ils apparaissent donc ici dans le parvis extérieur.',
      },
      yovel_shofar: {
        title: 'Le Chofar du Yovel',
        subtitle: 'Le Beith Din sonne en premier',
        garmentBadge: 'Yom Kippour',
        narration: 'Lorsque le Yovel est observé, le Beith Din sonne du Chofar en premier à Yom Kippour. Ensuite, chaque personne en Israël fait entendre neuf sonneries. Le Rambam statue que ce Chofar est la corne recourbée d’un bélier, comme à Roch Hachana. Rabbi Yéhouda dit que pour le Yovel on emploie la corne d’un bouquetin. L’or posé à l’endroit des lèvres rend le Chofar invalide.',
      },
      yovel_freedom: {
        title: 'Les serviteurs partent libres',
        subtitle: 'Dix jours avec des couronnes sur la tête',
        garmentBadge: 'De Roch Hachana à Yom Kippour',
        narration: 'De Roch Hachana de l’année du Yovel jusqu’à Yom Kippour, les serviteurs hébreux ne rentrent pas encore chez eux, mais ne travaillent plus pour leurs maîtres. Ils mangent, boivent et se réjouissent, couronnés sur la tête. Lorsque vient Yom Kippour et que le Beith Din sonne du Chofar, les serviteurs rentrent chez eux et les champs retournent à leurs propriétaires.',
      },
      yovel_proclamation: {
        title: 'À travers tout votre pays',
        subtitle: '« Proclamez la liberté dans le pays »',
        garmentBadge: 'Yom Kippour',
        narration: '« Vous ferez retentir le Chofar dans tout votre pays. » Lorsque le Yovel est observé, le son se propage depuis le Beith Din jusqu’aux confins d’Israël. Le Yovel ne s’applique que lorsque toutes les tribus résident sur la terre, chacune dans sa part. Les anneaux de lumière représentent le son : il s’agit d’une illustration propre au modèle.',
      },
    },
  },
  rosh_chodesh: {
    title: 'Roch ‘Hodech · La garde de nuit et Birkat Kohanim',
    subtitle: 'Du feu de la nuit jusqu’à la bénédiction du matin',
    badge: 'Roch ‘Hodech',
    overview: 'Les Kohanim et les Léviim gardent le Mikdach durant toute la nuit. Avant l’aube, deux groupes inspectent l’Azara, à la lueur de lampes allumées d’avance lorsque la ronde tombe un Chabbath. Le matin, les trompettes sonnent pendant le Moussaf de Roch ‘Hodech, et les Kohanim bénissent le peuple.',
    eraNote: 'Ézéchiel mentionne une chambre pour les Kohanim qui assurent la garde du Sanctuaire et une autre pour ceux qui assurent la garde de l’autel. Il indique que la porte orientale du parvis intérieur s’ouvre le Chabbath et à Roch ‘Hodech, et que le peuple se prosterne à son entrée.',
    stages: {
      rc_night_watch: {
        title: 'La garde de nuit',
        subtitle: 'Des sentinelles à vingt-quatre postes',
        garmentBadge: 'Nuit',
        narration: 'Ézéchiel mentionne une chambre pour les Kohanim qui assurent la garde du Sanctuaire. Les postes sont disposés selon la Michna : trois pour les Kohanim et vingt-et-un pour les Léviim. L’officier de Har HaBayith fait le tour de chaque poste précédé de flambeaux allumés, et le garde le salue : « La paix soit sur vous. »',
      },
      rc_inspection: {
        title: 'La ronde avant l’aube',
        subtitle: '« Paix ! Tout est en paix. »',
        garmentBadge: 'Avant l’aube',
        narration: 'Comme au Second Temple, les Kohanim se divisent en deux groupes avant l’aube. Le Chabbath, ils utilisent des lampes allumées d’avance. Les autres jours, ils portent deux flambeaux. Un groupe contourne par l’est et l’autre par l’ouest en vérifiant tout au passage. Lorsqu’ils se retrouvent, ils disent : « Paix ! Tout est en paix. »',
      },
      rc_musaf: {
        title: 'Les trompettes pendant le Moussaf',
        subtitle: 'Un taureau, un bélier et six agneaux',
        garmentBadge: 'Roch ‘Hodech, matin',
        narration: 'Ézéchiel décrit l’offrande de Roch ‘Hodech comme comprenant un taureau, six agneaux et un bélier. La Torah prescrit deux taureaux et sept agneaux. La Guemara explique qu’Ézéchiel enseigne ce qu’il convient de faire lorsqu’on ne peut réunir le nombre complet. Deux Kohanim sonnent des trompettes d’argent pendant l’offrande, et les Léviim chantent.',
      },
      rc_birkas_kohanim: {
        title: 'Birkat Kohanim',
        subtitle: 'Depuis les marches de l’Oulam',
        garmentBadge: 'Matin',
        narration: 'Après l’encens (Ketoret), les Kohanim se tiennent sur les marches de l’Oulam. Ils élèvent les mains au-dessus de la tête et prononcent les trois versets en une seule bénédiction. La Michna décrit le Nom tel qu’il est écrit. Après Chimon HaTsadik, les Kohanim ne le prononçaient plus (Yoma 39b). Le Kohen Gadol n’élève pas ses mains plus haut que le Tsits. Plus tard, à chaque pause du chant des Léviim, le peuple se prosterne.',
      },
    },
  },
  parah_adumah: {
    title: 'Para Adouma · La vache rousse',
    subtitle: 'De Har HaBayith à Har HaMich’ha',
    badge: 'Sans date fixe',
    overview: 'Une vache rousse est conduite vers la montagne à l’est. Un Kohen vêtu de blanc s’y tient, regarde vers la porte du Héikhal et asperge sept fois. Ses cendres purifient Israël pour des générations.',
    eraNote: 'Le Rambam écrit que neuf vaches rousses ont été préparées depuis que le commandement fut donné jusqu’à la destruction du Second Temple, et que la dixième sera préparée par le roi Machia’h.',
    stages: {
      parah_causeway: {
        title: 'La chaussée sur arches au-dessus de la vallée',
        subtitle: 'Des arches sur des arches',
        garmentBadge: 'Sans date fixe',
        narration: 'Sept jours plus tôt, le Kohen chargé du brûlement a été isolé à Beith HaEven, aspergé de cendres, et des enfants purs assis sur des portes posées sur des bœufs ont apporté l’eau du Chiloa’h dans des coupes de pierre (Para 3:2). Pour réfuter les Sadducéens, le Kohen était délibérément rendu impur puis immergé afin d’être Tévoul Yom. Une chaussée relie Har HaBayith à Har HaMich’ha sur des arches superposées à des arches, chacune reposant sur un pilier plein, afin qu’aucune impureté venue d’une tombe cachée ne puisse remonter. La vache, le Kohen et ses aides la traversent tandis que les anciens d’Israël marchent devant.',
      },
      parah_sightline: {
        title: 'Face à la porte du Héikhal',
        subtitle: 'À travers les portes vers le Sanctuaire',
        garmentBadge: 'Vêtements blancs',
        narration: 'Le Kohen se tient au sommet de Har HaMich’ha, tourné vers l’ouest. Il regarde à travers la porte orientale du parvis extérieur et la porte du parvis intérieur vers l’entrée du Héikhal, et asperge le sang dans sa direction sept fois. Au Second Temple, le mur oriental était bâti bas pour cette même raison.',
      },
      parah_pyre: {
        title: 'Cèdre, hysope et laine écarlate',
        subtitle: 'Le bûcher sur Har HaMich’ha',
        garmentBadge: 'Vêtements blancs',
        narration: 'Le bois est empilé comme une tour — cèdre, pin, cyprès et figuier lisse — percée d’ouvertures, sa façade tournée vers l’ouest. Après l’aspersion, le Kohen allume le feu. Il pose trois fois la question au sujet de chaque élément : « Est-ce du bois de cèdre ? Est-ce de l’hysope ? Est-ce de la laine écarlate ? » Ils répondent : « Oui. » Il les attache ensemble et les jette dans les flammes.',
      },
      parah_ashes: {
        title: 'Les cendres en trois parts',
        subtitle: 'Le ‘Héil, la montagne et les gardes',
        garmentBadge: 'Vers le soir',
        narration: 'Une fois la combustion achevée, on bat ce qui reste avec des bâtons et on le tamise. On partage les cendres en trois parts. L’une est déposée dans le ‘Héil, conservée pour les générations. L’une est gardée sur Har HaMich’ha pour asperger Israël. L’une est répartie entre toutes les gardes des Kohanim, qui sanctifient l’eau avec elle.',
      },
    },
  },
  shabbos_lechem: {
    title: 'Chabbath · Lé’hem HaPanim et la relève des gardes',
    subtitle: 'La table n’est jamais vide',
    badge: 'Chaque Chabbath',
    overview: 'Chaque Chabbath, douze nouveaux pains prennent la place des anciens, et la table n’est jamais vide. Une garde de Kohanim achève sa semaine et une autre commence. L’encens est brûlé, les pains sont partagés et les Léviim chantent le psaume du jour.',
    eraNote: 'Ézéchiel vit une table de bois dans le Sanctuaire et entendit : « Voici la table qui est devant Hachem. » Au sujet des Kohanim, fils de Tsadok, il apprit : « Ils s’approcheront de Ma table. » L’ordre de la Michna est représenté ici.',
    stages: {
      shabbos_entering_watch: {
        title: 'La bénédiction des gardes',
        subtitle: 'Amour, fraternité, paix et amitié',
        garmentBadge: 'Chabbath matin',
        narration: 'Vingt-quatre gardes de Kohanim servent à tour de rôle, une semaine chacune, et se relèvent le Chabbath. La garde sortante apporte le Tamid du matin et le Moussaf. La garde entrante apporte le Tamid de l’après-midi. Ceux qui partent bénissent ceux qui arrivent : « Que Celui qui a fait résider Son Nom en cette Maison fasse résider parmi vous amour, fraternité, paix et amitié. »',
      },
      shabbos_lechem_exchange: {
        title: 'L’échange des pains',
        subtitle: 'Un téfa’h face à un téfa’h',
        garmentBadge: 'À l’intérieur du Héikhal',
        narration: 'Quatre Kohanim pénètrent dans le Héikhal. Deux portent les nouveaux pains disposés en deux rangées, et deux portent les bazikhim, les coupes d’encens. Quatre les ont précédés pour retirer les anciens. Ceux qui apportent se tiennent au nord, et ceux qui retirent se tiennent au sud. Tandis que ceux-ci retirent, ceux-là déposent, un téfa’h face à un téfa’h, car il est écrit : « devant Moi toujours ».',
      },
      shabbos_bazichim_burning: {
        title: 'L’encens et les pains',
        subtitle: 'Deux coupes pour l’autel, douze pains pour les gardes',
        garmentBadge: 'Après le Moussaf',
        narration: 'Après le Moussaf du Chabbath (deux agneaux d’un an et deux dixièmes d’éfa de fleur de farine), les deux bazikhim d’encens sont brûlés dans le feu de l’autel. C’est seulement ensuite que les pains peuvent être consommés. La garde entrante reçoit six pains (au nord de l’Azara) et la garde sortante six (au sud) ; Rabbi Yéhouda statue sept et cinq. Pour la part du Kohen Gadol, les Sages disent quatre ou cinq pains et Rabbi dit toujours cinq (Yoma 17b). Le Rambam tranche qu’il prend la moitié de ce que reçoit chaque garde.',
      },
      shabbos_musaf_song: {
        title: 'Les chants du Chabbath',
        subtitle: '« Psaume, chant pour le jour du Chabbath »',
        garmentBadge: 'Le vin du Moussaf',
        narration: 'Les trompettes sonnent pendant la libation du vin des offrandes, et les Léviim chantent. Au Tamid du matin de Chabbath, ils chantent « Psaume, chant pour le jour du Chabbath ». Pendant le Moussaf, ils chantent le cantique Haazinou, une partie chaque Chabbath, achevant le cycle en six semaines. À Min’ha, ils chantent un passage par Chabbath selon un cycle de trois semaines : ils commencent par « Az Yachir Moché », poursuivent le Cantique de la Mer à partir de « Mi Khamokha » la semaine suivante, et chantent « Az Yachir Israël » (Chirat HaBeër) la troisième semaine.',
      },
    },
  },
  kiddush_hachodesh: {
    title: 'Kiddouch Ha’Hodech · Les témoins et les signaux de feu',
    subtitle: 'De la première vision de la lune jusqu’en Babylonie',
    badge: 'Le trentième jour du mois',
    overview: 'Deux témoins annoncent au Beith Din qu’ils ont aperçu la nouvelle lune. Le Beith Din les interroge et sanctifie le mois. Au début, des feux allumés sur les montagnes portaient la nouvelle jusqu’à l’exil de Babylonie.',
    eraNote: 'Yechayahou annonce que toute l’humanité viendra « de mois en mois » se prosterner devant Hachem. Ézéchiel voit la porte du parvis intérieur ouverte le jour de la nouvelle lune. L’ordre de la Michna du Second Temple est montré ici.',
    stages: {
      kh_witnesses: {
        title: 'Les témoins de la nouvelle lune',
        subtitle: '« Dites comment vous avez vu la lune »',
        garmentBadge: 'Beith Yaazek',
        narration: 'Quiconque a aperçu la nouvelle lune se hâte vers Jérusalem. Les témoins se réunissent dans une vaste cour nommée Beith Yaazek. Le Beith Din les y interroge, en commençant par la paire arrivée la première. On demande à l’aîné : « Dites comment vous avez vu la lune : devant le soleil ou derrière lui ? Au nord ou au sud de celui-ci ? » On prépare de grands repas à leur intention afin de les encourager à revenir.',
      },
      kh_mekudash: {
        title: '« Mékoudach ! »',
        subtitle: 'Le chef du Beith Din prononce le mot, et tout le peuple répond',
        garmentBadge: 'Avant la tombée de la nuit',
        narration: 'Les dépositions des deux témoins concordent. Le chef du Beith Din déclare « Mékoudach » (« Sanctifié »), et tout le peuple répète après lui : « Mékoudach, mékoudach ! » Cela se fait uniquement de jour. Si la nuit tombe avant que la parole ne soit prononcée, le mois n’est pas sanctifié ce jour-là. C’est à partir de là que l’on compte les jours des fêtes.',
      },
      kh_masuos_olives: {
        title: 'Le feu sur Har HaMich’ha',
        subtitle: 'Perches de cèdre, roseaux, bois d’olivier et étoupe de lin',
        garmentBadge: 'La nuit suivante',
        narration: 'La nuit qui suit le trentième jour, un homme se tient au sommet de Har HaMich’ha (le mont des Oliviers). Il tient de longues perches de cèdre garnies de roseaux, de bois gras et d’étoupe de lin liés par une corde, et il les enflamme. Il agite le feu d’avant en arrière, de haut en bas, jusqu’à apercevoir un autre homme faire de même sur la montagne suivante.',
      },
      kh_beacon_chain: {
        title: 'De montagne en montagne',
        subtitle: 'Har HaMich’ha, Sartava, Grofina, ‘Havran, Beith Biltin',
        garmentBadge: 'Jusqu’en Babylonie',
        narration: 'De Har HaMich’ha, le feu passe à Sartava, de Sartava à Grofina, de Grofina à ‘Havran, puis de ‘Havran à Beith Biltin. L’homme qui s’y trouve agite son flambeau jusqu’à voir tout l’exil devant lui tel un immense brasier, car chacun y monte sur son toit un flambeau à la main. Plus tard, les Koutim allumèrent de faux feux, et l’on envoya désormais des messagers.',
      },
    },
  },
  korban_haomer: {
    title: 'Korban HaOmer · La première gerbe d’orge',
    subtitle: 'Moissonnée la nuit, balancée le matin',
    badge: '16 Nissan',
    overview: 'La nuit suivant le premier jour de Pessa’h, trois hommes moissonnent l’orge devant une grande foule. Elle est grillée, moulue et tamisée à travers treize tamis. Le matin, un Kohen balance l’Omer, et dès lors tout Israël peut consommer la nouvelle récolte.',
    eraNote: 'Après la destruction, Rabban Yo’hanan ben Zakkaï décréta que le grain nouveau est interdit toute la journée du balancement. La Guemara en donne la raison : bientôt le Sanctuaire sera rebâti, et l’Omer l’autorisera de nouveau.',
    stages: {
      omer_night_reaping: {
        title: 'La moisson nocturne de l’Omer',
        subtitle: 'Trois hommes, trois paniers, trois faucilles',
        garmentBadge: 'La nuit du 16 Nissan',
        narration: 'Les messagers du Beith Din ont lié l’orge en gerbes avant Yom Tov. Maintenant, les habitants de toutes les localités voisines se rassemblent afin que la moisson se fasse devant une grande foule. Le moissonneur demande : « Le soleil s’est-il couché ? » « Oui ! » « Avec cette faucille ? » « Oui ! » « Dans ce panier ? » « Oui ! » Il répète chaque question trois fois, car les Baytoussim niaient que l’Omer fût moissonné cette nuit-là.',
      },
      omer_parching_sieves: {
        title: 'Feu, vent et treize tamis',
        subtitle: 'De trois séa d’orge à un issaron',
        garmentBadge: 'La même nuit',
        narration: 'Les paniers sont apportés dans l’Azara. Le grain est grillé dans un cylindre perforé, « afin que le feu les atteigne tous ». Il est étalé dans l’Azara, où le vent souffle dessus. Il est moulu dans un moulin à gruau, et l’on en tire un issaron de farine tamisée à travers treize tamis.',
      },
      omer_tenufah: {
        title: 'Le balancement de l’Omer',
        subtitle: 'D’avant en arrière, de haut en bas',
        garmentBadge: 'Après le Moussaf du jour',
        narration: 'Le matin, la farine est mêlée d’huile et recouverte d’encens. Du côté est, un Kohen la balance d’avant en arrière et de haut en bas. Il l’approche de l’angle sud-ouest de l’autel, prélève une poignée et la fait brûler sur l’autel. Le reste est consommé par les Kohanim. Un agneau est offert avec l’Omer.',
      },
      omer_chadash_permitted: {
        title: 'Le grain nouveau est permis',
        subtitle: '« Plein de farine et de grain grillé »',
        garmentBadge: '16 Nissan',
        narration: 'L’Omer a été offert, et le grain nouveau est immédiatement permis. Ceux qui sortent de l’Azara trouvent le marché de Jérusalem rempli de farine et de grain grillé. Ceux qui habitent au loin peuvent en manger dès midi, car ils savent que le Beith Din ne tarde jamais. À compter de ce jour, Israël compte sept semaines jusqu’à Chavouoth.',
      },
    },
  },
  rosh_hashanah: {
    title: 'Roch Hachana · Le Chofar et les trompettes',
    subtitle: '« Avec des trompettes et la voix du Chofar »',
    badge: '1er Tichri',
    overview: 'Au Mikdach, le Chofar de Roch Hachana résonne entre deux trompettes d’argent. Son embouchure est ornée d’or. Les trompettes s’arrêtent tandis que le Chofar prolonge le son, car la mitsva du jour est le Chofar. Le Moussaf est offert, et le peuple proclame Hachem Roi sur lui.',
    eraNote: '« En ce jour-là, on sonnera d’un grand Chofar ; ceux qui étaient perdus au pays d’Achour et les exilés du pays d’Égypte viendront se prosterner devant Hachem sur la montagne sainte à Jérusalem. » L’ordre de la Michna est représenté ici.',
    stages: {
      rh_shofar_trumpets: {
        title: 'Le Chofar entre deux trompettes',
        subtitle: 'Le Chofar sonne longuement, les trompettes brièvement',
        garmentBadge: 'Aux portes orientales',
        narration: 'Deux trompettes se tiennent aux côtés du Chofar. La Michna (Roch Hachana 3:3) décrit une corne droite de bouquetin plaquée d’or à distance des lèvres, tandis que le Rambam (Hilkhot Chofar 1:1–2) et Rabbi Yéhouda statuent une corne recourbée de bélier — commutable en direct dans le panneau des Chittoth. Le Chofar sonne longuement et les trompettes brièvement, car la mitsva du jour est le Chofar. On ne procédait ainsi qu’aux portes orientales et sur Har HaBayith. Partout ailleurs, le Chofar retentit seul.',
      },
      rh_musaf_offerings: {
        title: 'Le Moussaf du jour',
        subtitle: '« Chantez avec allégresse à D.ieu, notre force »',
        garmentBadge: 'Moussaf',
        narration: 'Le Moussaf du jour comprend un taureau, un bélier, sept agneaux et un bouc en offrande expiatoire. Le Moussaf de Roch ‘Hodech est également offert, car le jour cumule les deux. Pendant le Moussaf, les Léviim chantent : « Chantez avec allégresse à D.ieu, notre force. » Avec le Tamid de l’après-midi, ils chantent : « La voix de Hachem fait trembler le désert. »',
      },
      rh_malchuyos: {
        title: 'Le peuple se tient debout et écoute',
        subtitle: 'Malkhouyoth, Zikhronoth et Chofaroth',
        garmentBadge: '« Trois séries de trois »',
        narration: '« Récitez devant Moi à Roch Hachana Malkhouyoth, Zikhronoth et Chofaroth : Malkhouyoth, afin que vous Me proclamiez Roi sur vous ; Zikhronoth, afin que votre souvenir monte devant Moi pour le bien. Et par quoi ? Par le Chofar. » Le peuple se tient saisi de révérence et écoute les sonneries : tékia, téroua et tékia, trois fois.',
      },
    },
  },
  chanukas_habayis: {
    title: '‘Hanoukat HaBayith · La dédicace du Sanctuaire',
    subtitle: 'Comment chaque Maison fut inaugurée',
    badge: 'Les jours de la dédicace',
    overview: 'Moché dressa le Michkan, et les princes apportèrent des chariots et des offrandes. Chélomo fit monter l’Aron, et une nuée remplit la Maison. Ceux qui revinrent de Babylonie inaugurèrent le Second Temple avec joie. Ézéchiel décrit sept jours pour l’autel du futur. Choisissez une époque pour découvrir son récit propre.',
    eraNote: 'Ézéchiel vit en vision comment la gloire de Hachem pénètre dans la Maison future. Il reçut les instructions pour la dédicace de son autel pendant sept jours.',
    stages: {
      chanukah_bayis_procession: {
        title: 'Les premiers jours de l’autel',
        subtitle: '« Sept jours, ils feront l’expiation pour l’autel »',
        garmentBadge: 'Sept jours',
        narration: 'Ézéchiel reçoit les lois de l’autel pour le jour où il sera achevé. D’abord, les Kohanim de la lignée de Tsadok reçoivent un jeune taureau en offrande expiatoire, et son sang est appliqué sur les quatre cornes de l’autel. Le deuxième jour, ils offrent un bouc, puis un taureau et un bélier. Ils procèdent ainsi pendant sept jours.',
      },
      chanukah_bayis_cloud: {
        title: 'La gloire vient de l’est',
        subtitle: '« Et la terre resplendit de Sa gloire »',
        garmentBadge: 'La vision d’Ézéchiel',
        narration: 'Ézéchiel est amené à la porte tournée vers l’orient. « La gloire du D.ieu d’Israël venait par le chemin de l’est. Sa voix était comme le grondement des grandes eaux, et la terre resplendit de Sa gloire. » La gloire entre dans la Maison par cette porte. Un esprit élève Ézéchiel dans le parvis intérieur, et la gloire de Hachem remplit la Maison.',
      },
      chanukah_bayis_fire: {
        title: 'Une muraille de feu alentour',
        subtitle: '« Et Je serai sa gloire en son sein »',
        garmentBadge: 'La promesse',
        narration: 'Hachem déclare au sujet de Jérusalem : « Je serai pour elle une muraille de feu tout autour, et Je serai sa gloire en son sein. » La Guemara tire de ce verset cet enseignement : « J’ai allumé un feu en Sion, et par le feu Je la rebâtirai. » Ici, le feu descend du ciel sur l’autel, comme au jour de Chélomo. Il s’agit d’un choix propre au modèle.',
      },
      chanukah_bayis_feast: {
        title: 'À partir du huitième jour',
        subtitle: '« Et Je vous agréerai »',
        garmentBadge: 'La promesse',
        narration: 'Lorsque les sept jours sont accomplis : « À partir du huitième jour, les Kohanim offriront sur l’autel vos holocaustes et vos offrandes de paix, et Je vous agréerai. » Le peuple se réjouit devant la Maison achevée. À son sujet, Ézéchiel entend : « J’établirai Mon Sanctuaire au milieu d’eux pour toujours. » Le festin est montré ici à des fins d’étude.',
      },
    },
  },
  tu_bav_eitzim: {
    title: 'Tou BeAv · Korban Etsim',
    subtitle: 'Les familles apportent du bois pour l’autel',
    badge: '15 Av',
    overview: 'Neuf fois par an, des familles apportent du bois pour le feu de l’autel, et le plus grand de ces jours est le 15 Av. Le bois est inspecté pour vérifier qu’il est exempt de vers dans Lichkat HaEtsim, puis il monte sur l’autel. À partir de ce jour, le soleil s’affaiblit et l’on ne coupe plus de bois pour l’autel cette année-là.',
    eraNote: 'Aucune source consultée pour ce modèle ne décrit l’offrande de bois dans la Maison future. Yechayahou annonce que les arbres du Liban viendront honorer le lieu du Sanctuaire. Les scènes suivent le Second Temple et sont représentées dans le parvis extérieur.',
    stages: {
      eitzim_procession: {
        title: 'La procession du bois',
        subtitle: 'Un jour semblable à Yom Tov pour la famille',
        garmentBadge: 'Matin',
        narration: 'Au Second Temple, les fils de Zatou montaient ce jour-là avec du bois sur leurs épaules. Des Kohanim, des Léviim et tous ceux qui ignoraient leur tribu les accompagnaient. Ils apportaient des holocaustes volontaires, et cette journée était pour eux comme un Yom Tov. Ici, les familles traversent le parvis extérieur.',
      },
      eitzim_lishkah: {
        title: 'L’inspection du bois',
        subtitle: 'Une bûche contenant un ver est impropre à l’autel',
        garmentBadge: 'Lichkat HaEtsim',
        narration: 'Au Second Temple, cela se faisait dans la chambre nord-est de l’Ezrat Nachim. Les Kohanim que leur infirmité empêchait de servir à l’autel recherchaient les vers dans le bois. Une bûche où l’on trouvait un ver devenait impropre à l’autel. Ézéchiel ne mentionne pas une telle chambre, et la table se trouve au nord du parvis extérieur.',
      },
      eitzim_maarachah: {
        title: 'Le bois sur l’autel',
        subtitle: '« Le jour où l’on brise la hache »',
        garmentBadge: 'Après midi',
        narration: 'Les Kohanim montent les nouvelles bûches par le kévech et les disposent avec ordre sur le feu de l’autel. Entre les bûches, ils laissent un espace pour le petit bois servant à les embraser. À partir du 15 Av, le soleil perd de sa vigueur et le bois fraîchement coupé sèche mal. C’est pourquoi on cesse ce jour-là d’abattre du bois pour l’autel, et on l’appelle « le jour où l’on brise la hache ».',
      },
    },
  },
  chanukah_kislev: {
    title: '‘Hanouka · L’autel et la Ménora rétablis',
    subtitle: 'Une fiole d’huile, huit jours de lumière',
    badge: 'À partir du 25 Kislev',
    overview: 'Les Grecs avaient souillé l’autel et toute l’huile du Héikhal. Les ‘Hachmonaïm mirent les anciennes pierres de côté et bâtirent un nouvel autel. Ils trouvèrent une seule fiole d’huile portant le sceau du Kohen Gadol. Elle contenait de l’huile pour un jour, et elle brûla pendant huit. L’année suivante, ces jours furent instaurés pour le Hallel et l’action de grâce.',
    eraNote: 'La haftarah du Chabbath de ‘Hanouka est la vision de Zekharia : une Ménora tout en or à sept lampes, et les paroles « Ni par la force ni par la puissance, mais par Mon esprit ». Les scènes racontent ce qui advint au Second Temple. Elles sont présentées ici à des fins d’étude, dans la Maison future.',
    stages: {
      chanukah_altar_stones: {
        title: 'Les anciennes pierres sont mises à l’abri',
        subtitle: 'Un nouvel autel en pierres entières',
        garmentBadge: 'Avant l’allumage',
        narration: 'Les rois de Grèce avaient utilisé l’autel pour des idoles. Les ‘Hachmonaïm ne brisèrent pas ses pierres, car la Torah exige des pierres entières que le fer n’a point touchées. Ils les déposèrent à l’abri dans la chambre nord-est de Beith HaMoked. Puis ils édifièrent un nouvel autel en pierres entières et le recouvrirent de chaux blanche.',
      },
      chanukah_cruse_of_oil: {
        title: 'Une seule fiole d’huile',
        subtitle: 'Portant le sceau du Kohen Gadol',
        garmentBadge: '25 Kislev',
        narration: 'Lorsque les Grecs pénétrèrent dans le Héikhal, ils rendirent impure toute l’huile qui s’y trouvait. Les ‘Hachmonaïm cherchèrent et ne trouvèrent qu’une seule fiole portant encore le sceau du Kohen Gadol. Elle contenait de l’huile pour un seul jour. Produire de l’huile pure nouvelle aurait demandé huit jours, le temps de broyer les olives et d’en extraire l’huile.',
      },
      chanukah_menorah_miracle: {
        title: 'La Ménora brûle huit jours',
        subtitle: 'Des broches de fer recouvertes d’étain',
        garmentBadge: 'Les huit nuits',
        narration: 'Au Second Temple, la Ménora d’or avait disparu. Les ‘Hachmonaïm en façonnèrent une en broches de fer recouvertes d’étain, et ses sept lampes brûlèrent pendant huit nuits avec l’huile prévue pour une seule journée. Pour cette étape, cette Ménora se dresse à la place de celle en or. Lorsque leurs moyens augmentèrent, ils la firent d’argent, puis enfin d’or.',
      },
      chanukah_hallel: {
        title: 'Hallel et action de grâce',
        subtitle: 'Établis pour toutes les générations à venir',
        garmentBadge: 'Un an plus tard',
        narration: '« L’année suivante, ils instituèrent ces jours comme jours de fête, avec Hallel et action de grâce. » Les Léviim chantent sur leur estrade et le peuple leur répond. Le Hallel complet est récité chacun des huit jours. Dans « Al HaNissim », nous proclamons encore aujourd’hui : « Et ils allumèrent des lumières dans Tes parvis saints. »',
      },
    },
  },
};

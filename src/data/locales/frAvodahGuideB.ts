import type { LocaleStageGuideOverlay } from './types';

/**
 * Pack de localisation français pour le Guide d’Avoda — série B
 * (15 guides : de ‘Hanouka à Arakhin et Bédek HaBayith).
 * Traduit directement des sources anglaises canoniques (`avodahGuide.ts` et `events.ts`).
 * Vouvoiement formel, apostrophe typographique `’`, guillemets `« … »`,
 * Noms divins respectueux (`Hachem`, `D.ieu`, `l’Éternel`).
 */
export const FR_AVODAH_GUIDES_B: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  chanukah_kislev: {
    chanukah_altar_stones: {
      headline: 'Les rois de Grèce avaient utilisé l’autel pour l’idolâtrie.',
      facts: {
        who: 'Les Kohanim ‘Hachmonaïm et les fidèles de retour',
        where: 'L’autel restauré et la Ménora dans le Héikhal',
        rule: 'Huit jours de Hallel, Tamid rétabli et huile pure scellée pour la Ménora.',
      },
      steps: [
        'Les rois de Grèce avaient utilisé l’autel pour l’idolâtrie.',
        'Les ‘Hachmonaïm ne brisèrent pas ses pierres, car la Torah exige des pierres entières que nul fer n’a touchées.',
        'Ils les mirent de côté dans la salle nord-est du Beith HaMokéd, puis bâtirent un nouvel autel de pierres entières qu’ils recouvrirent d’enduit blanc.',
      ],
      callouts: {
        chanukah_altar_stones_main: 'Les anciennes pierres mises de côté',
        chanukah_altar_stones_ctx: 'Un nouvel autel en pierres entières',
      },
      shittos: [
        'Comparez la Ménora idéale en or martelé avec la Ménora de secours des ‘Hachmonaïm qui n’était pas en or.',
      ],
    },
    chanukah_cruse_of_oil: {
      headline: 'Lorsque les Grecs pénétrèrent dans le Héikhal, ils rendirent impure toute l’huile qui s’y trouvait.',
      facts: {
        who: 'Les Kohanim ‘Hachmonaïm et les fidèles de retour',
        where: 'L’autel restauré et la Ménora dans le Héikhal',
        rule: 'Huit jours de Hallel, Tamid rétabli et huile pure scellée pour la Ménora.',
      },
      steps: [
        'Lorsque les Grecs pénétrèrent dans le Héikhal, ils rendirent impure toute l’huile qui s’y trouvait.',
        'Les ‘Hachmonaïm cherchèrent et ne trouvèrent qu’une seule fiole portant encore le sceau du Kohen Gadol.',
        'Elle contenait de l’huile pour une seule journée ; préparer une nouvelle huile pure prendrait huit jours, le temps de presser les olives et d’en extraire l’huile.',
      ],
      callouts: {
        chanukah_cruse_of_oil_main: 'Une seule fiole d’huile',
        chanukah_cruse_of_oil_ctx: 'Portant le sceau du Kohen Gadol',
      },
      shittos: [
        'Comparez la Ménora idéale en or martelé avec la Ménora de secours des ‘Hachmonaïm qui n’était pas en or.',
      ],
    },
    chanukah_menorah_miracle: {
      headline: 'Au Second Temple, la Ménora d’or avait disparu.',
      facts: {
        who: 'Les Kohanim ‘Hachmonaïm et les fidèles de retour',
        where: 'L’autel restauré et la Ménora dans le Héikhal',
        rule: 'Huit jours de Hallel, Tamid rétabli et huile pure scellée pour la Ménora.',
      },
      steps: [
        'Au Second Temple, la Ménora d’or avait disparu.',
        'Les ‘Hachmonaïm en fabriquèrent une en broches de fer recouvertes d’étain, et ses sept lampes brûlèrent pendant huit nuits grâce à l’huile d’une seule journée.',
        'Dans cette scène, cette Ménora se dresse à la place de celle en or.',
        'Lorsqu’ils eurent davantage de moyens, ils la firent en argent, puis plus tard en or.',
      ],
      callouts: {
        chanukah_menorah_miracle_main: 'La Ménora brûle huit jours',
        chanukah_menorah_miracle_ctx: 'Broches de fer recouvertes d’étain',
      },
      shittos: [
        'Comparez la Ménora idéale en or martelé avec la Ménora de secours des ‘Hachmonaïm qui n’était pas en or.',
      ],
    },
    chanukah_hallel: {
      headline: '« L’année suivante, ils fixèrent ces jours comme jours de fête, avec Hallel et actions de grâces. »',
      facts: {
        who: 'Les Kohanim ‘Hachmonaïm et les fidèles de retour',
        where: 'L’autel restauré et la Ménora dans le Héikhal',
        rule: 'Huit jours de Hallel, Tamid rétabli et huile pure scellée pour la Ménora.',
      },
      steps: [
        '« L’année suivante, ils fixèrent ces jours comme jours de fête, avec Hallel et actions de grâces. »',
        'Les Léviim chantent sur leur estrade et le peuple leur répond.',
        'Le Hallel complet est récité chacun des huit jours.',
        'Dans Al HaNissim, nous disons encore à leur sujet : « Ils allumèrent des lampes dans Vos saints parvis. »',
      ],
      callouts: {
        chanukah_hallel_main: 'Hallel et actions de grâces',
        chanukah_hallel_ctx: 'Fixés pour toutes les années à venir',
      },
      shittos: [
        'Comparez la Ménora idéale en or martelé avec la Ménora de secours des ‘Hachmonaïm qui n’était pas en or.',
      ],
    },
  },
  shalosh_regalim: {
    regalim_aliya_reiyah: {
      headline: 'Les pèlerins remplissent l’Azara.',
      facts: {
        who: 'Les pèlerins montant de tout Israël et les Kohanim',
        where: 'Les portes du Har HaBayith, l’Ezrat Nachim et l’Azara',
        rule: 'Dix miracles accompagnaient la foule : on se tenait serrés, mais l’on se prosternait au large.',
      },
      steps: [
        'Les pèlerins remplissent l’Azara.',
        'Chaque homme apporte une ‘Ola, appelée ‘Olath Réïya, et un sacrifice de paix, appelé ‘Haguiga.',
        'Beith Hillel enseignent que la ‘Ola vaut au moins un ma’a d’argent et la ‘Haguiga au moins deux.',
        'Il n’existe aucune limite supérieure, car la Torah dit : « Chacun selon le don de sa main. »',
      ],
      callouts: {
        regalim_aliya_reiyah_main: 'Monter pour paraître devant Hachem',
        regalim_aliya_reiyah_ctx: '‘Olath Réïya : nul ne vient les mains vides',
      },
    },
    regalim_chagigah_peace: {
      headline: 'La majeure partie d’une ‘Ola monte dans le feu, mais la viande des Chélamim est partagée entre l’autel, les Kohanim et les propriétaires.',
      facts: {
        who: 'Les pèlerins montant de tout Israël et les Kohanim',
        where: 'Les portes du Har HaBayith, l’Ezrat Nachim et l’Azara',
        rule: 'Dix miracles accompagnaient la foule : on se tenait serrés, mais l’on se prosternait au large.',
      },
      steps: [
        'La majeure partie d’une ‘Ola monte dans le feu, mais la viande des sacrifices de paix est partagée entre l’autel, les Kohanim et les propriétaires.',
        'Les Chalmei Sim’ha fournissent à la famille la viande destinée à la joie de la fête.',
        'La Torah associe à cette joie le Lévi, l’étranger, l’orphelin et la veuve.',
      ],
      callouts: {
        regalim_chagigah_peace_main: '‘Haguiga et Sim’ha',
        regalim_chagigah_peace_ctx: 'De la viande pour la famille et tous ceux qui l’accompagnent',
      },
    },
    regalim_shulchan_lifted: {
      headline: 'Les Kohanim soulèvent le Choul’han d’or et montrent aux pèlerins le Lé’hem HaPanim.',
      facts: {
        who: 'Les pèlerins montant de tout Israël et les Kohanim',
        where: 'Les portes du Har HaBayith, l’Ezrat Nachim et l’Azara',
        rule: 'Dix miracles accompagnaient la foule : on se tenait serrés, mais l’on se prosternait au large.',
      },
      steps: [
        'Les Kohanim soulèvent le Choul’han d’or et montrent aux pèlerins le Lé’hem HaPanim.',
        'Ils leur disent : « Voyez combien vous êtes aimés devant l’Omniprésent ! »',
        'Un grand miracle s’accomplissait avec ce pain : lorsqu’on le retirait, il était aussi frais et chaud que lorsqu’on l’avait déposé.',
      ],
      callouts: {
        regalim_shulchan_lifted_main: '« Voyez combien vous êtes aimés »',
        regalim_shulchan_lifted_ctx: 'Le Choul’han est levé devant les pèlerins',
      },
    },
    regalim_simchas_chag: {
      headline: 'On récite le Hallel lors de la fête, et les Léviim jouent durant les offrandes communautaires.',
      facts: {
        who: 'Les pèlerins montant de tout Israël et les Kohanim',
        where: 'Les portes du Har HaBayith, l’Ezrat Nachim et l’Azara',
        rule: 'Dix miracles accompagnaient la foule : on se tenait serrés, mais l’on se prosternait au large.',
      },
      steps: [
        'On récite le Hallel lors de la fête, et les Léviim jouent durant les offrandes communautaires.',
        'Le premier jour de Pessa’h, à Chavouoth et durant les huit jours de Soukkoth, la flûte résonne devant l’autel.',
        '« Vous vous réjouirez devant Hachem » : parents, enfants, serviteurs, Léviim et étrangers se tiennent ensemble dans Ses parvis.',
      ],
      callouts: {
        regalim_simchas_chag_main: 'La joie de la fête',
        regalim_simchas_chag_ctx: 'Le Hallel, la flûte et tout le peuple',
      },
    },
    regalim_tevilas_keilim: {
      headline: 'Durant la fête, tout Israël bénéficie de la confiance en matière de pureté, comme un seul groupe d’amis.',
      facts: {
        who: 'Les pèlerins montant de tout Israël et les Kohanim',
        where: 'Les portes du Har HaBayith, l’Ezrat Nachim et l’Azara',
        rule: 'Dix miracles accompagnaient la foule : on se tenait serrés, mais l’on se prosternait au large.',
      },
      steps: [
        'Durant la fête, tout Israël bénéficie de la confiance en matière de pureté, comme un seul groupe d’amis.',
        'Une fois la fête passée, on immerge les ustensiles que la foule a pu toucher.',
        'L’autel d’or et l’autel de cuivre n’en ont pas besoin.',
        'Le peuple avait été averti de ne pas toucher le Choul’han, car son pain doit demeurer continuellement devant Hachem.',
      ],
      callouts: {
        regalim_tevilas_keilim_main: 'Les ustensiles sont immergés',
        regalim_tevilas_keilim_ctx: '« Ils purifient l’Azara »',
      },
    },
  },
  pesach_sheni: {
    psheni_lamah_nigara: {
      headline: 'Un mois s’est écoulé depuis les trois grands groupes de Nissan.',
      facts: {
        who: 'Ceux qui n’ont pas pu offrir Pessa’h le 14 Nissan',
        where: 'Le parvis de l’Azara',
        rule: 'Après-midi du 14 Iyar : seconde occasion avec matsa et maror, sans interdiction du ‘hamets à la maison.',
      },
      steps: [
        'Un mois s’est écoulé depuis les trois grands groupes de Nissan.',
        'À présent entre un petit groupe : certains étaient alors en état d’impureté rituelle (tamé), d’autres se trouvaient en voyage lointain.',
        'Quiconque a manqué le premier Pessa’h par erreur ou par cas de force majeure apporte également le second.',
        'Ils reprennent les paroles prononcées jadis dans le désert : « Pourquoi serions-nous tenus à l’écart ? »',
      ],
      callouts: {
        psheni_lamah_nigara_main: '« Pourquoi serions-nous tenus à l’écart ? »',
        psheni_lamah_nigara_ctx: 'Un petit groupe avec ses agneaux',
      },
    },
    psheni_quiet_slaughter: {
      headline: 'Une courte rangée de Kohanim se passe les coupes vers l’autel.',
      facts: {
        who: 'Ceux qui n’ont pas pu offrir Pessa’h le 14 Nissan',
        where: 'Le parvis de l’Azara',
        rule: 'Après-midi du 14 Iyar : seconde occasion avec matsa et maror, sans interdiction du ‘hamets à la maison.',
      },
      steps: [
        'Une courte rangée de Kohanim se passe les coupes vers l’autel.',
        'Le groupe est restreint, mais le service reste celui de Nissan : on récite aussi le Hallel lors de l’offrande du second Pessa’h, et ce jour-là la flûte joue devant l’autel.',
        'Une seule chose manque : aucune offrande de ‘Haguiga n’accompagne le second Pessa’h.',
      ],
      callouts: {
        psheni_quiet_slaughter_main: 'Le second Pessa’h est offert',
        psheni_quiet_slaughter_ctx: 'Une courte rangée de coupes, et le Hallel comme en Nissan',
      },
    },
    psheni_matzah_maror: {
      headline: 'La nuit, ils mangent la viande rôtie au feu avec matsa et maror, sans rien laisser jusqu’au matin.',
      facts: {
        who: 'Ceux qui n’ont pas pu offrir Pessa’h le 14 Nissan',
        where: 'Le parvis de l’Azara',
        rule: 'Après-midi du 14 Iyar : seconde occasion avec matsa et maror, sans interdiction du ‘hamets à la maison.',
      },
      steps: [
        'La nuit, ils mangent la viande rôtie au feu avec matsa et maror, sans rien laisser jusqu’au matin.',
        'Ils ne brisent aucun os.',
        'Contrairement à Nissan, on ne récite pas le Hallel pendant le repas, sept jours de matsa ne suivent pas, et chacun peut conserver du ‘hamets chez soi.',
      ],
      callouts: {
        psheni_matzah_maror_main: 'Une seule nuit avec matsa et maror',
        psheni_matzah_maror_ctx: 'Le ‘hamets peut rester dans la maison',
      },
    },
  },
  shemini_atzeres: {
    shatzeres_seventy_to_one: {
      headline: 'Treize taureaux le premier jour de Soukkoth, douze le deuxième, jusqu’à sept le dernier : soixante-dix en tout, pour les soixante-dix nations.',
      facts: {
        who: 'Les Kohanim, les Léviim et les pèlerins sur le départ',
        where: 'L’autel extérieur et l’approche du Héikhal',
        rule: 'Un taureau unique symbolise la proximité intime avec Israël ; la mention de la pluie commence.',
      },
      steps: [
        'Treize taureaux le premier jour de Soukkoth, douze le deuxième, jusqu’à sept le dernier : soixante-dix en tout, pour les soixante-dix nations.',
        'Aujourd’hui, on n’offre qu’un seul taureau et un seul bélier, pour Israël seul.',
        'La Guémara compare cela à un roi qui organisa un grand festin et dit le dernier jour à celui qu’il aime : « Préparez-moi un petit repas, afin que je jouisse de votre compagnie. »',
      ],
      callouts: {
        shatzeres_seventy_to_one_main: 'De soixante-dix taureaux à un seul',
        shatzeres_seventy_to_one_ctx: '« Préparez-Moi un petit repas »',
      },
    },
    shatzeres_payis_watches: {
      headline: 'À Soukkoth, les offrandes étaient si nombreuses que les gardes les répartissaient selon un ordre fixe.',
      facts: {
        who: 'Les Kohanim, les Léviim et les pèlerins sur le départ',
        where: 'L’autel extérieur et l’approche du Héikhal',
        rule: 'Un taureau unique symbolise la proximité intime avec Israël ; la mention de la pluie commence.',
      },
      steps: [
        'À Soukkoth, les offrandes étaient si nombreuses que les gardes les répartissaient selon un ordre fixe.',
        'Le huitième jour, il n’y a qu’un seul taureau, et les vingt-quatre gardes tirent au sort pour lui, comme lors des autres fêtes.',
        'Les Sages ont donné un signe pour six aspects où ce jour se distingue : le tirage au sort, la bénédiction de la saison, le nom de la fête, l’offrande, le cantique et la bénédiction.',
      ],
      callouts: {
        shatzeres_payis_watches_main: 'Le tirage au sort des vingt-quatre gardes',
        shatzeres_payis_watches_ctx: 'Une fête à part entière',
      },
    },
    shatzeres_geshem_prayer: {
      headline: 'À Soukkoth, le monde est jugé concernant l’eau.',
      facts: {
        who: 'Les Kohanim, les Léviim et les pèlerins sur le départ',
        where: 'L’autel extérieur et l’approche du Héikhal',
        rule: 'Un taureau unique symbolise la proximité intime avec Israël ; la mention de la pluie commence.',
      },
      steps: [
        'À Soukkoth, le monde est jugé concernant l’eau.',
        'Pourtant, la pluie pendant les sept jours n’est pas un bon présage, car les fidèles demeurent encore dans la soukka.',
        'Rabbi Yéhochoua enseigne donc que la puissance de la pluie est mentionnée pour la première fois le dernier jour de la fête.',
        'Celui qui dirige la prière de Moussaf l’inaugure comme une louange ; la demande explicite de pluie vient plus tard en hiver.',
      ],
      callouts: {
        shatzeres_geshem_prayer_main: 'La mention de la pluie',
        shatzeres_geshem_prayer_ctx: 'Guévouroth Guéchamim',
      },
    },
    shatzeres_farewell_blessing: {
      headline: 'La fête s’achève par une bénédiction, comme au huitième jour du roi Chlomo : « Ils bénirent le roi et retournèrent dans leurs tentes, joyeux et le cœur heureux. »',
      facts: {
        who: 'Les Kohanim, les Léviim et les pèlerins sur le départ',
        where: 'L’autel extérieur et l’approche du Héikhal',
        rule: 'Un taureau unique symbolise la proximité intime avec Israël ; la mention de la pluie commence.',
      },
      steps: [
        'La fête s’achève par une bénédiction, comme au huitième jour de Chlomo : « Ils bénirent le roi et retournèrent dans leurs tentes, joyeux et le cœur heureux. »',
        'Rachi rapporte les paroles du Midrach : tel un roi qui prie ses enfants de rester encore un jour, Hachem dit à Israël : « Votre départ M’est pénible. »',
        'Les pèlerins passent cette nuit dans la ville et repartent chez eux au matin.',
      ],
      callouts: {
        shatzeres_farewell_blessing_main: 'Les pèlerins prennent congé',
        shatzeres_farewell_blessing_ctx: '« Votre départ M’est pénible »',
      },
    },
  },
  maamad_taanis: {
    maamad_nikanor_stand: {
      headline: '« Comment l’offrande d’un homme peut-elle être présentée sans qu’il se tienne près d’elle ? »',
      facts: {
        who: 'Les délégués Anchei Ma’amad représentant les 24 gardes',
        where: 'L’estrade d’observation du parvis et les rassemblements des villes',
        rule: 'Israël lit le récit de la Création (Ma’assé Béréchith) et prie parallèlement à l’offrande quotidienne du Tamid.',
      },
      steps: [
        '« Comment l’offrande d’un homme peut-elle être présentée sans qu’il se tienne près d’elle ? »',
        'Le Tamid appartient à tout Israël ; aussi les hommes du Ma’amad se tiennent-ils ici au nom de tous.',
        'Au même moment, les autres membres de leur groupe se réunissent dans leurs villes et lisent le récit de la Création.',
        'Du lundi au jeudi, ils jeûnent.',
      ],
      callouts: {
        maamad_nikanor_stand_main: 'Se tenir auprès du Tamid',
        maamad_nikanor_stand_ctx: 'Les délégués de tout Israël',
      },
    },
    maamad_fast_trumpets: {
      headline: 'À Roch HaChana, le chofar résonne longuement et les trompettes brièvement.',
      facts: {
        who: 'Les délégués Anchei Ma’amad représentant les 24 gardes',
        where: 'L’estrade d’observation du parvis et les rassemblements des villes',
        rule: 'Israël lit le récit de la Création (Ma’assé Béréchith) et prie parallèlement à l’offrande quotidienne du Tamid.',
      },
      steps: [
        'À Roch HaChana, le chofar résonne longuement et les trompettes brièvement.',
        'Lors d’un jeûne public, c’est l’inverse : le chofar sonne brièvement et les trompettes longuement, car la mitsva du jour réside dans les trompettes.',
        'Le chofar est la corne recourbée d’un bélier, dont l’embouchure est recouverte d’argent.',
      ],
      callouts: {
        maamad_fast_trumpets_main: 'Les trompettes du jeûne',
        maamad_fast_trumpets_ctx: 'Trompettes longues, chofar bref',
      },
    },
    maamad_six_blessings: {
      headline: 'On sort la Téiva (arche de bois) sur la place publique, et l’on place de la cendre dessus ainsi que sur la tête des fidèles.',
      facts: {
        who: 'Les délégués Anchei Ma’amad représentant les 24 gardes',
        where: 'L’estrade d’observation du parvis et les rassemblements des villes',
        rule: 'Israël lit le récit de la Création (Ma’assé Béréchith) et prie parallèlement à l’offrande quotidienne du Tamid.',
      },
      steps: [
        'On sort la Téiva sur la place publique, et l’on place de la cendre dessus ainsi que sur la tête des fidèles.',
        'Le plus ancien déclare : « Mes frères, au sujet des habitants de Ninive, il n’est pas écrit qu’Hachem vit leur sac et leur jeûne, mais qu’Il vit leurs actes. »',
        'Puis on ajoute six bénédictions aux dix-huit de la Amida.',
        'Chacune s’achève par la formule : « Celui qui a répondu aux anciens, Lui vous répondra. »',
      ],
      callouts: {
        maamad_six_blessings_main: 'Six bénédictions devant la Téiva',
        maamad_six_blessings_ctx: '« Celui qui a répondu à Avraham vous répondra »',
      },
    },
    maamad_neilah_hope: {
      headline: 'Les jours de jeûne, lors des Ma’amadoth et à Yom Kippour, la journée compte quatre prières : Cha’harith, Moussaf, Min’ha et Né’ila, la clôture des portes.',
      facts: {
        who: 'Les délégués Anchei Ma’amad représentant les 24 gardes',
        where: 'L’estrade d’observation du parvis et les rassemblements des villes',
        rule: 'Israël lit le récit de la Création (Ma’assé Béréchith) et prie parallèlement à l’offrande quotidienne du Tamid.',
      },
      steps: [
        'Les jours de jeûne, lors des Ma’amadoth et à Yom Kippour, la journée compte quatre prières : Cha’harith, Moussaf, Min’ha et Né’ila, la clôture des portes.',
        'À chacune d’elles, les Kohanim peuvent lever les mains pour bénir le peuple.',
        'Le soleil se couche, et le peuple se tient toujours devant Hachem dans l’espérance.',
      ],
      callouts: {
        maamad_neilah_hope_main: 'Né’ila au coucher du soleil',
        maamad_neilah_hope_ctx: 'La quatrième prière du jour',
      },
    },
  },
  taharas_hametzora: {
    metzora_tzipporim: {
      headline: 'Le Kohen sort vers la personne qui a été guérie.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'Le Kohen sort vers la personne qui a été guérie.',
        'L’un des deux oiseaux purs est égorgé au-dessus d’une eau de source contenue dans un récipient neuf en terre cuite.',
        'Il lie ensemble du bois de cèdre et de l’hysope avec de la laine écarlate, tient l’oiseau vivant avec eux, les trempe et asperge sept fois le dos de la main de la personne guérie.',
        'Puis il lâche l’oiseau vivant en liberté au-dessus des champs ouverts.',
      ],
      callouts: {
        metzora_tzipporim_main: 'Deux oiseaux et une eau de source',
        metzora_tzipporim_ctx: 'L’oiseau vivant s’envole au-dessus des champs',
      },
    },
    metzora_shaving_seven: {
      headline: 'Pendant sept jours, il compte à l’intérieur du camp ou de la ville, mais pas encore dans sa propre maison.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'Pendant sept jours, il compte à l’intérieur du camp ou de la ville, mais pas encore dans sa propre maison.',
        'Le septième jour, il est rasé une seconde fois, lave ses vêtements et s’immerge.',
        'Au Second Temple, il s’immergeait de nouveau le huitième jour, dans une salle de l’Ezrat Nachim.',
        'La Michna enseigne que les cours d’angle serviront ainsi également dans l’avenir.',
      ],
      callouts: {
        metzora_shaving_seven_main: 'La seconde tonte et l’immersion',
        metzora_shaving_seven_ctx: 'Les quatre cours d’angle de Yé’hezkel',
      },
    },
    metzora_asham_tenufah: {
      headline: 'Il apporte trois animaux : une ‘Hatath, un Acham et une ‘Ola.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'Il apporte trois animaux : une ‘Hatath, un Acham et une ‘Ola.',
        'Une personne démunie apporte des oiseaux pour la ‘Hatath et la ‘Ola, mais l’agneau de l’Acham est identique pour tous.',
        'Tandis que l’agneau est encore vivant, il est balancé avec un loug d’huile : d’avant en arrière, de haut en bas.',
        'Chaque Ténoufa s’effectue à l’est.',
      ],
      callouts: {
        metzora_asham_tenufah_main: 'L’Acham et le loug d’huile',
        metzora_asham_tenufah_ctx: 'Un agneau vivant est balancé devant Hachem',
      },
    },
    metzora_nikanor_behonos: {
      headline: 'Il est guéri, mais l’expiation lui manque encore, de sorte qu’il ne peut pas entrer dans l’Azara.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'Il est guéri, mais l’expiation lui manque encore, de sorte qu’il ne peut pas entrer dans l’Azara.',
        'Il se tient dans la porte et le Kohen se tient à l’intérieur.',
        'Il avance la tête, et le Kohen place du sang de l’Acham sur le lobe de son oreille droite.',
        'Puis il avance la main droite pour le pouce, et le pied droit pour le gros orteil.',
      ],
      callouts: {
        metzora_nikanor_behonos_main: 'À la porte orientale',
        metzora_nikanor_behonos_ctx: 'Oreille, pouce et gros orteil',
      },
    },
    metzora_seven_oil: {
      headline: 'De l’huile du loug est versée dans la paume gauche d’un Kohen.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'De l’huile du loug est versée dans la paume gauche d’un Kohen.',
        'Il trempe son index droit et asperge sept fois en direction du Kodesh HaKodachim, en retrempant son doigt à chaque fois.',
        'Puis il retourne vers la porte.',
        'Il dépose de l’huile sur l’oreille, le pouce et le gros orteil, à l’endroit où le sang fut appliqué, et place le reste sur la tête de la personne pour obtenir son expiation devant Hachem.',
      ],
      callouts: {
        metzora_seven_oil_main: 'Sept aspersions d’huile',
        metzora_seven_oil_ctx: 'En direction du Kodesh HaKodachim',
      },
    },
    metzora_restored_entry: {
      headline: 'La ‘Hatath et la ‘Ola sont offertes, et son expiation est accomplie.',
      facts: {
        who: 'Le Metsora en voie de guérison et le Kohen officiant',
        where: 'Cha’ar Nikanor (rites de l’oreille, du pouce et de l’orteil) et l’autel',
        rule: 'Deux oiseaux, cèdre, hysope et laine écarlate, puis sang et sept aspersions d’huile le huitième jour.',
      },
      steps: [
        'La ‘Hatath et la ‘Ola sont offertes, et son expiation est accomplie.',
        'Celui qui demeurait seul hors du camp peut désormais entrer dans l’Azara et consommer des offrandes saintes, comme tout Israël.',
        'Sa famille et son peuple l’accueillent dans la joie.',
      ],
      callouts: {
        metzora_restored_entry_main: 'De retour parmi son peuple',
        metzora_restored_entry_ctx: 'Il entre dans les parvis d’Hachem',
      },
    },
  },
  tiglachas_hanazir: {
    nazir_three_offerings: {
      headline: 'Le Nazir pur apporte 3 animaux et 20 pains ; un Nazir impur recommence après 2 oiseaux et un Acham.',
      facts: {
        who: 'Le Nazir achevant son vœu et le Kohen qui reçoit',
        where: 'L’emplacement de présentation dans l’Azara',
        rule: 'Ordre : ‘Hatath d’abord, puis ‘Ola, puis Chélamim (20 pains : 10 ‘Halloth, 10 Rékikin).',
      },
      steps: [
        'Présentez une agnelle (‘Hatath), un agneau mâle (‘Ola) et un bélier (Chélamim).',
        'Apportez la corbeille de 10 ‘Halloth et 10 Rékikin aux côtés du bélier.',
      ],
      callouts: {
        nz_to_basket: 'Corbeille de 20 pains du Nazir',
        nz_to_ram: '‘Hatath, ‘Ola et Chélamim',
      },
    },
    nazir_shelamim_cauldron: {
      headline: 'La viande du bélier est mise à cuire.',
      facts: {
        who: 'Le Nazir achevant son vœu et le Kohen',
        where: 'Lichkath HaNézirim (sud-est de l’Ezrat Nachim)',
        rule: 'Trois offrandes, 20 pains, cheveux brûlés sous la marmite, puis Ténoufa du Zéroa main sous main.',
      },
      steps: [
        'La viande du bélier est mise à cuire.',
        'Yé’hezkel vit une cour à chaque angle du parvis extérieur, où les offrandes du peuple sont cuites.',
        'La Michna y compare les chambres de l’Ezrat Nachim, dont fait partie la Lichkath HaNézirim.',
        'Une patte avant cuite sera retirée de la marmite comme présent réservé au Kohen.',
      ],
      callouts: {
        nazir_shelamim_cauldron_main: 'Les Chélamim sont cuits',
        nazir_shelamim_cauldron_ctx: 'Les quatre cours d’angle de Yé’hezkel',
      },
    },
    nazir_hair_beneath_pot: {
      headline: 'Les cheveux consacrés sont imbibés de bouillon et brûlés sous la marmite des Chélamim (‘Hakhamim contre Rabbi Méir).',
      facts: {
        who: 'Le Nazir achevant son vœu',
        where: 'Lichkath HaNézirim (sud-est de l’Ezrat Nachim)',
        rule: '‘Hakhamim : Nazir pur au Beith HaMikdach seulement ; Rabbi Méir : tous, sauf un Nazir impur à l’extérieur.',
      },
      steps: [
        'Rasez les cheveux après l’abattage des Chélamim (Rabbi Elazar : après la ‘Hatath).',
        'Versez du bouillon sur les cheveux et jetez-les dans le feu sous la marmite.',
      ],
      callouts: {
        nz_hp_pot: 'Marmite des Chélamim et feu',
        nz_hp_hair: 'Cheveux rasés du Nazir et bouillon',
      },
    },
    nazir_zeroa_tenufah: {
      headline: 'Le Kohen prend la patte avant cuite du bélier, une ‘Halla et un Rakik de la corbeille.',
      facts: {
        who: 'Le Nazir achevant son vœu et le Kohen',
        where: 'Lichkath HaNézirim (sud-est de l’Ezrat Nachim)',
        rule: 'Trois offrandes, 20 pains, cheveux brûlés sous la marmite, puis Ténoufa du Zéroa main sous main.',
      },
      steps: [
        'Le Kohen prend la patte avant cuite du bélier, une ‘Halla et un Rakik de la corbeille.',
        'Il les dépose sur les paumes du Nazir et place ses propres mains dessous.',
        'Ensemble, ils les balancent devant Hachem, d’avant en arrière et de haut en bas.',
        'La patte avant et les deux pains appartiennent alors au Kohen.',
      ],
      callouts: {
        nazir_zeroa_tenufah_main: 'Mains sous mains',
        nazir_zeroa_tenufah_ctx: 'La Ténoufa de la patte avant cuite',
      },
    },
    nazir_wine_permitted: {
      headline: 'Les jours consacrés à Hachem sont accomplis.',
      facts: {
        who: 'Le Nazir achevant son vœu et le Kohen',
        where: 'Lichkath HaNézirim (sud-est de l’Ezrat Nachim)',
        rule: 'Trois offrandes, 20 pains, cheveux brûlés sous la marmite, puis Ténoufa du Zéroa main sous main.',
      },
      steps: [
        'Les jours consacrés à Hachem sont accomplis.',
        'La Torah le nomme encore Nazir et lui permet désormais de boire du vin.',
        'Il retourne chez lui à la vie ordinaire en emportant ce qu’il a appris durant ces jours de sainteté.',
      ],
      callouts: {
        nazir_wine_permitted_main: '« Ensuite le Nazir boira du vin »',
        nazir_wine_permitted_ctx: 'Le vœu a été accompli',
      },
    },
  },
  seder_hasotah: {
    sotah_sanhedrin_counsel: {
      headline: 'Seul le Grand Tribunal de Jérusalem est habilité à examiner cette affaire.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Seul le Grand Tribunal de Jérusalem est habilité à examiner cette affaire.',
        'Les juges la pressent avec gravité de dire la vérité et l’appellent « ma fille ».',
        'Ils lui rappellent que le vin, les rires, la jeunesse et les mauvais voisins égarent bien des gens.',
        'Ils lui disent : « Agissez pour l’amour du grand Nom écrit dans la sainteté, afin qu’il ne soit pas effacé dans l’eau. »',
      ],
      callouts: {
        sotah_sanhedrin_counsel_main: 'Devant le Grand Sanhédrin',
        sotah_sanhedrin_counsel_ctx: '« Ma fille, le vin cause bien des maux »',
      },
    },
    sotah_nikanor_stand: {
      headline: 'Si elle affirme « Je suis pure », elle est conduite à la porte orientale, à l’entrée de Cha’ar Nikanor.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Si elle affirme « Je suis pure », elle est conduite à la porte orientale, à l’entrée de Cha’ar Nikanor.',
        'Celle-ci fait face au Kodesh HaKodachim, si bien qu’elle se tient « devant Hachem ».',
        'Le Kohen lui fait prêter serment dans une langue qu’elle comprend, et elle répond « Amen, amen ».',
        'La Michna relate les démarches sévères destinées à faire éclater la vérité.',
      ],
      callouts: {
        sotah_nikanor_stand_main: 'Devant Hachem, à la porte orientale',
        sotah_nikanor_stand_ctx: 'La porte orientale du parvis intérieur',
      },
    },
    sotah_kiyor_and_earth: {
      headline: 'Un Kohen prend un récipient neuf en terre cuite et puise un demi-loug d’eau au Kiyor.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Un Kohen prend un récipient neuf en terre cuite et puise un demi-loug d’eau au Kiyor.',
        'Il entre dans le Héikhal et tourne à sa droite.',
        'Là, dans le sol, se trouve une dalle de marbre d’une coudée sur une coudée munie d’un anneau.',
        'Il soulève la dalle, prélève de la terre au-dessous et la dépose sur l’eau de façon qu’elle demeure visible.',
      ],
      callouts: {
        sotah_kiyor_and_earth_main: 'Eau du Kiyor et terre du Sanctuaire',
        sotah_kiyor_and_earth_ctx: 'Un récipient neuf en terre cuite',
      },
    },
    sotah_megillah_erased: {
      headline: 'Un Kohen inscrit les paroles du serment sur du parchemin, avec le Nom d’Hachem tel qu’il s’écrit.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Un Kohen inscrit les paroles du serment sur du parchemin, avec le Nom d’Hachem tel qu’il s’écrit.',
        'Il utilise une encre simple, sans gomme ni vitriol, afin qu’elle puisse s’effacer.',
        'Puis il efface l’écriture dans l’eau jusqu’à ce qu’il n’en reste aucune trace.',
        'La Torah interdit d’effacer le Nom d’Hachem ; ici elle l’ordonne : afin de rétablir la paix entre un homme et sa femme, Hachem accepte que Son Nom soit effacé.',
      ],
      callouts: {
        sotah_megillah_erased_main: 'Le Nom est effacé pour la paix',
        sotah_megillah_erased_ctx: '« Pour faire la paix entre un homme et sa femme »',
      },
    },
    sotah_barley_minchah: {
      headline: 'Son offrande consiste en simple farine d’orge, sans huile ni encens.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Son offrande consiste en simple farine d’orge, sans huile ni encens.',
        'Son mari l’apporte dans un panier en feuilles de palmier, appelé Kéfifa Mitsrith.',
        'Elle boit l’eau.',
        'Puis la farine est transférée dans un ustensile consacré et placée dans ses mains.',
      ],
      callouts: {
        sotah_barley_minchah_main: 'Min’hath Kénaoth',
        sotah_barley_minchah_ctx: 'Farine d’orge, sans huile ni encens',
      },
    },
    sotah_shalom_bayis: {
      headline: 'Si elle était fidèle, l’eau ne lui cause aucun mal et l’innocente aux yeux de tous.',
      facts: {
        who: 'L’épouse soupçonnée, le mari, le Kohen et les témoins',
        where: 'Cha’ar Nikanor et le bassin d’eau et de terre du Kiyor',
        rule: 'Le Nom de D.ieu n’est effacé dans les eaux amères que pour rétablir la paix entre le mari et la femme.',
      },
      steps: [
        'Si elle était fidèle, l’eau ne lui cause aucun mal et l’innocente aux yeux de tous.',
        'La Torah lui promet une bénédiction : « Elle sera innocentée et concevra des enfants. »',
        'Elle retourne auprès de son mari, et tout soupçon est dissipé.',
        'Les Sages en déduisent combien la paix est précieuse.',
      ],
      callouts: {
        sotah_shalom_bayis_main: 'La paix revient au foyer',
        sotah_shalom_bayis_ctx: '« Elle sera innocentée et concevra des enfants »',
      },
    },
  },
  shekalim_lishkah: {
    shekalim_adar: {
      headline: 'Le premier Adar, le Beith Din proclame dans tout Israël : préparez votre demi-chékel.',
      facts: {
        who: 'Le héraut, les changeurs, les Guizbarim et les Kohanim',
        where: 'La Lichkath HaTérouma et les 13 Chofaroth',
        rule: 'Le demi-chékel recueilli dès le 1er Adar finance à parts égales toutes les offrandes communautaires.',
      },
      steps: [
        'Le premier Adar, le Beith Din proclame dans tout Israël : préparez votre demi-chékel.',
        'La nouvelle année des offrandes débute le premier Nissan, date à partir de laquelle le Tamid est acheté avec les nouvelles pièces.',
        'L’annonce est publiée un mois à l’avance afin que chaque ville dispose du temps nécessaire.',
      ],
      callouts: {
        shekalim_adar_main: 'L’appel au demi-chékel',
        shekalim_adar_ctx: '« Le 1er Adar, on proclame les Chékalim »',
      },
    },
    shekalim_tables: {
      headline: 'Le quinze Adar, les changeurs s’installent à leurs tables dans les villes.',
      facts: {
        who: 'Le héraut, les changeurs, les Guizbarim et les Kohanim',
        where: 'La Lichkath HaTérouma et les 13 Chofaroth',
        rule: 'Le demi-chékel recueilli dès le 1er Adar finance à parts égales toutes les offrandes communautaires.',
      },
      steps: [
        'Le quinze Adar, les changeurs s’installent à leurs tables dans les villes.',
        'Le vingt-cinq Adar, ils s’installent au Beith HaMikdach.',
        'Chaque homme apporte un demi-chékel, et ceux qui viennent avec d’autres monnaies les échangent ici.',
      ],
      callouts: {
        shekalim_tables_main: 'Les tables des changeurs',
        shekalim_tables_ctx: 'D’abord dans les villes, puis au Beith HaMikdach',
      },
    },
    shekalim_vault: {
      headline: 'Trois fois par an, on prélève dans la chambre du trésor : avant Pessa’h, avant Chavouoth et avant Soukkoth.',
      facts: {
        who: 'Le héraut, les changeurs, les Guizbarim et les Kohanim',
        where: 'La Lichkath HaTérouma et les 13 Chofaroth',
        rule: 'Le demi-chékel recueilli dès le 1er Adar finance à parts égales toutes les offrandes communautaires.',
      },
      steps: [
        'Trois fois par an, on prélève dans la chambre du trésor : avant Pessa’h, avant Chavouoth et avant Soukkoth.',
        'Celui qui y entre ne porte ni manteau à revers, ni chaussures ou sandales, ni téfilin, ni amulette.',
        'S’il venait à s’enrichir, les gens pourraient prétendre qu’il a puisé dans la chambre.',
        'L’homme doit être irréprochable aux yeux des créatures tout comme il doit l’être devant Hachem.',
      ],
      callouts: {
        shekalim_vault_main: 'Irréprochable devant Hachem et devant Israël',
        shekalim_vault_ctx: 'Ni poche, ni revers, ni chaussure',
      },
    },
    shekalim_baskets: {
      headline: 'Il remplit trois paniers de trois séas chacun, marqués Alef, Beith et Guimel, afin de savoir lequel a été rempli le premier et l’utiliser d’abord.',
      facts: {
        who: 'Le héraut, les changeurs, les Guizbarim et les Kohanim',
        where: 'La Lichkath HaTérouma et les 13 Chofaroth',
        rule: 'Le demi-chékel recueilli dès le 1er Adar finance à parts égales toutes les offrandes communautaires.',
      },
      steps: [
        'Il remplit trois paniers de trois séas chacun, marqués Alef, Beith et Guimel, afin de savoir lequel a été rempli le premier et l’utiliser d’abord.',
        'Il demande : « Dois-je prélever ? » et les responsables répondent trois fois : « Prélevez ! »',
        'Il prélève au nom de tout Israël, de près comme de loin.',
        'Son prélèvement achevé, il recouvre les pièces restantes de tapis de cuir afin de ne plus puiser dans les mêmes pièces.',
      ],
      callouts: {
        shekalim_baskets_main: 'Alef, Beith, Guimel',
        shekalim_baskets_ctx: '« Dois-je prélever ? » « Prélevez, prélevez, prélevez ! »',
      },
    },
    shekalim_shofaros: {
      headline: 'Treize troncs en forme de chofar se dressent dans le Beith HaMikdach.',
      facts: {
        who: 'Le héraut, les changeurs, les Guizbarim et les Kohanim',
        where: 'La Lichkath HaTérouma et les 13 Chofaroth',
        rule: 'Le demi-chékel recueilli dès le 1er Adar finance à parts égales toutes les offrandes communautaires.',
      },
      steps: [
        'Treize troncs en forme de chofar se dressent dans le Beith HaMikdach.',
        'Ils sont étroits en haut et larges en bas, de sorte que nul ne puisse y glisser la main.',
        'Deux sont destinés aux chékalim de l’année en cours et de l’année précédente.',
        'Les autres recueillent les offrandes d’oiseaux, les jeunes oiseaux pour ‘Ola, le bois, l’encens et l’or pour la Kaporèth.',
      ],
      callouts: {
        shekalim_shofaros_main: 'Les treize Chofaroth',
        shekalim_shofaros_ctx: 'Étroits à l’ouverture et larges à la base',
      },
    },
  },
  sacred_craftsmen: {
    crafts_spices: {
      headline: 'La famille Beith Avtinas pèse onze aromates pour la Kétoreth, parmi lesquels le baume, l’onycha, le galbanum et l’encens.',
      facts: {
        who: 'Beith Avtinas, Beith Garmou, les préparateurs des ‘Havitin et Pin’has',
        where: 'Les chambres artisanales respectives du Beith HaMikdach',
        rule: 'Chaque famille préservait un savoir-faire sacré irremplaçable : fumée de la Kétoreth, Lé’hem HaPanim, ‘Havitin et vêtements.',
      },
      steps: [
        'La famille Beith Avtinas pèse onze aromates pour la Kétoreth, parmi lesquels le baume, l’onycha, le galbanum et l’encens.',
        'La quantité annuelle s’élève à 368 manés.',
        'On compte un mané pour chacun des 365 jours de l’année solaire : une moitié le matin et l’autre l’après-midi.',
        'Des trois manés restants, le Kohen Gadol remplit ses mains le jour de Yom Kippour.',
      ],
      callouts: {
        crafts_spices_main: 'Les onze aromates',
        crafts_spices_ctx: '368 manés pour une année',
      },
    },
    crafts_mortar: {
      headline: 'Les aromates sont pilés dans un mortier de bronze.',
      facts: {
        who: 'Beith Avtinas, Beith Garmou, les préparateurs des ‘Havitin et Pin’has',
        where: 'Les chambres artisanales respectives du Beith HaMikdach',
        rule: 'Chaque famille préservait un savoir-faire sacré irremplaçable : fumée de la Kétoreth, Lé’hem HaPanim, ‘Havitin et vêtements.',
      },
      steps: [
        'Les aromates sont pilés dans un mortier de bronze.',
        'Pendant qu’un homme broie, un autre scande en rythme : « Pilez bien, bien pilez », car la voix est bénéfique pour les aromates.',
        'Beith Avtinas ajoutent également une herbe appelée ma’alé achan, « qui fait monter la fumée ».',
        'Grâce à elle, la fumée de la Kétoreth s’élève toute droite, comme un bâton.',
      ],
      callouts: {
        crafts_mortar_main: '« Pilez bien »',
        crafts_mortar_ctx: 'La voix est bénéfique pour les aromates',
      },
    },
    crafts_garmu: {
      headline: 'Le vendredi, Beith Garmou cuisent les douze pains du Lé’hem HaPanim.',
      facts: {
        who: 'Beith Avtinas, Beith Garmou, les préparateurs des ‘Havitin et Pin’has',
        where: 'Les chambres artisanales respectives du Beith HaMikdach',
        rule: 'Chaque famille préservait un savoir-faire sacré irremplaçable : fumée de la Kétoreth, Lé’hem HaPanim, ‘Havitin et vêtements.',
      },
      steps: [
        'Le vendredi, Beith Garmou cuisent les douze pains du Lé’hem HaPanim.',
        'Chaque pain possède des rebords relevés, telle une boîte ouverte, ou, selon un autre avis, telle une barque qui tangue.',
        'Pour préserver cette forme, ils emploient trois moules : un pour la pâte, un dans le four, et un en or pour le pain à sa sortie.',
        'D’autres pouvaient les cuire, mais seuls Beith Garmou savaient les retirer du four intacts.',
      ],
      callouts: {
        crafts_garmu_main: 'Le pain de Beith Garmou',
        crafts_garmu_ctx: 'Douze pains et trois moules',
      },
    },
    crafts_chavitin: {
      headline: 'Chaque jour, le Kohen Gadol apporte une offrande végétale personnelle : un issaron de farine fine avec trois lougs d’huile.',
      facts: {
        who: 'Beith Avtinas, Beith Garmou, les préparateurs des ‘Havitin et Pin’has',
        where: 'Les chambres artisanales respectives du Beith HaMikdach',
        rule: 'Chaque famille préservait un savoir-faire sacré irremplaçable : fumée de la Kétoreth, Lé’hem HaPanim, ‘Havitin et vêtements.',
      },
      steps: [
        'Chaque jour, le Kohen Gadol apporte une offrande végétale personnelle : un issaron de farine fine avec trois lougs d’huile.',
        'Elle est façonnée en douze galettes.',
        'La pâte est ébouillantée, légèrement cuite au four, puis frite sur une plaque plate appelée Ma’havath.',
        'La moitié est offerte avec le Tamid du matin, et l’autre moitié avec le Tamid de l’après-midi.',
      ],
      callouts: {
        crafts_chavitin_main: 'Les ‘Havitin du Kohen Gadol',
        crafts_chavitin_ctx: 'À côté de la porte orientale',
      },
    },
    crafts_pinchas: {
      headline: 'Pin’has est chargé des vêtements des Kohanim.',
      facts: {
        who: 'Beith Avtinas, Beith Garmou, les préparateurs des ‘Havitin et Pin’has',
        where: 'Les chambres artisanales respectives du Beith HaMikdach',
        rule: 'Chaque famille préservait un savoir-faire sacré irremplaçable : fumée de la Kétoreth, Lé’hem HaPanim, ‘Havitin et vêtements.',
      },
      steps: [
        'Pin’has est chargé des vêtements des Kohanim.',
        'Il existe quatre-vingt-seize casiers, quatre pour chacune des vingt-quatre gardes : un chacun pour les tuniques, les pantalons, les ceintures et les coiffes.',
        'Le nom du vêtement est inscrit sur chacun, et ils demeurent fermés jusqu’à la semaine de service de cette garde.',
        'Les vêtements d’or du Kohen Gadol sont présentés dans un coffre qui leur est réservé.',
      ],
      callouts: {
        crafts_pinchas_main: 'Le gardien des vêtements',
        crafts_pinchas_ctx: 'Quatre-vingt-seize casiers pour les vêtements sacrés',
      },
    },
  },
  kohen_gadol_investiture: {
    kg_vestments: {
      headline: 'Le nouveau Kohen Gadol revêt les huit Bigdei Zahav portant les douze tribus sur son cœur.',
      facts: {
        who: 'Le nouveau Kohen Gadol et les Kohanim qui l’assistent',
        where: 'La Lichkath Pin’has HaMalbich',
        rule: 'Le Kohen ordinaire porte 4 vêtements ; le Kohen Gadol y ajoute le Mé’il, l’Éfod, le ‘Hochen et le Tsits.',
      },
      steps: [
        'Revêtez la tunique, les braies, la ceinture et le turban.',
        'Ajoutez le Mé’il à clochettes, l’Éfod, le ‘Hochen et le Tsits en or.',
      ],
      callouts: {
        kg_v_robe: 'Les huit vêtements d’or',
        kg_v_rack: 'La garde-robe de Lichkath Pin’has',
      },
      shittos: [
        'Comparez 72 clochettes (Rambam) et 36 clochettes (Rabbi Dossa).',
        'Comparez le Mé’il fendu (Rambam) et la robe d’un seul tenant (Ra’avad).',
        'Comparez l’inscription du Tsits sur 1 ligne ou sur 2 lignes.',
      ],
    },
    kg_anointing: {
      headline: 'Le Chémen HaMich’ha préparé par Moché fut caché à l’époque du roi Yochiyahou.',
      facts: {
        who: 'Le nouveau Kohen Gadol et les anciens qui supervisent',
        where: 'Lichkath Pin’has, l’Azara et l’autel',
        rule: 'Sept jours dans les huit vêtements ; onction tant que le Chémen HaMich’ha existait, Méroubé Bégadim ensuite.',
      },
      steps: [
        'Le Chémen HaMich’ha préparé par Moché fut caché à l’époque du roi Yochiyahou.',
        'La Guémara enseigne qu’il demeure intégralement préservé pour les temps futurs.',
        'Alors il sera de nouveau versé sur la tête du Kohen Gadol et tracé entre ses paupières en forme de la lettre grecque chi, et il portera les huit vêtements pendant sept jours.',
      ],
      callouts: {
        kg_anointing_main: 'Chémen HaMich’ha',
        kg_anointing_ctx: 'L’huile sur sa tête et entre ses paupières',
      },
      shittos: [
        'Basculez entre 72 et 36 clochettes sur l’ourlet du Mé’il.',
        'Basculez entre l’inscription du Tsits sur 1 ligne ou sur 2 lignes.',
      ],
    },
    kg_chinuch: {
      headline: 'Chaque Kohen apporte une offrande végétale le premier jour de son service : un dixième d’éifa de farine fine.',
      facts: {
        who: 'Le nouveau Kohen Gadol et les anciens qui supervisent',
        where: 'Lichkath Pin’has, l’Azara et l’autel',
        rule: 'Sept jours dans les huit vêtements ; onction tant que le Chémen HaMich’ha existait, Méroubé Bégadim ensuite.',
      },
      steps: [
        'Chaque Kohen apporte une offrande végétale le premier jour de son service : un dixième d’éifa de farine fine.',
        'Le Kohen Gadol en apporte une lors de son investiture, puis offre chaque jour les ‘Havitin.',
        'Elle est présentée à l’angle sud-ouest de l’autel.',
        'Nul ne consomme l’offrande végétale d’un Kohen.',
      ],
      callouts: {
        kg_chinuch_main: 'Min’hath ‘Hinoukh',
        kg_chinuch_ctx: '« Elle sera entièrement consumée »',
      },
      shittos: [
        'Basculez entre 72 et 36 clochettes sur l’ourlet du Mé’il.',
        'Basculez entre l’inscription du Tsits sur 1 ligne ou sur 2 lignes.',
      ],
    },
    kg_blessing: {
      headline: 'Le Kohen Gadol se tient avec ses frères et bénit le peuple.',
      facts: {
        who: 'Le nouveau Kohen Gadol et les anciens qui supervisent',
        where: 'Lichkath Pin’has, l’Azara et l’autel',
        rule: 'Sept jours dans les huit vêtements ; onction tant que le Chémen HaMich’ha existait, Méroubé Bégadim ensuite.',
      },
      steps: [
        'Le Kohen Gadol se tient avec ses frères et bénit le peuple.',
        'Les autres Kohanim élèvent leurs mains au-dessus de leur tête, tandis qu’il n’élève pas les siennes plus haut que le Tsits.',
        'Un taureau au nord de l’autel rappelle les Milouïm, les sept jours durant lesquels Moché offrit un taureau et deux béliers pour investir Aharon et ses fils.',
        'Il est montré à titre pédagogique.',
      ],
      callouts: {
        kg_blessing_main: 'Le nouveau Kohen Gadol bénit Israël',
        kg_blessing_ctx: '« Pour bénir Son peuple Israël avec amour »',
      },
      shittos: [
        'Basculez entre 72 et 36 clochettes sur l’ourlet du Mé’il.',
        'Basculez entre l’inscription du Tsits sur 1 ligne ou sur 2 lignes.',
      ],
    },
  },
  sanhedrin_urim: {
    sanhedrin_lineage: {
      headline: 'Les soixante et onze anciens du Grand Sanhédrin siègent en demi-cercle afin de pouvoir se voir les uns les autres.',
      facts: {
        who: 'Les 71 juges du Sanhédrin, le candidat Kohen et le roi',
        where: 'La moitié profane de la Lichkath HaGazith et le Héikhal',
        rule: 'Seuls les rois de la maison de David peuvent s’asseoir dans l’Azara ; les Ourim VeToumim ne répondaient plus au Second Temple.',
      },
      steps: [
        'Les soixante et onze anciens du Grand Sanhédrin siègent en demi-cercle afin de pouvoir se voir les uns les autres.',
        'Les Kohanim qui souhaitent servir se présentent devant eux.',
        'Le tribunal examine la généalogie de chacun et vérifie qu’il ne présente aucune infirmité.',
        'Ils siègent dans la moitié de la Lichkath HaGazith qui n’est pas consacrée, car seul un roi de la maison de David a le droit de s’asseoir dans l’Azara.',
      ],
      callouts: {
        sanhedrin_lineage_main: 'Le tribunal examine les Kohanim',
        sanhedrin_lineage_ctx: 'Soixante et onze anciens en demi-cercle',
      },
      shittos: [
        'Basculez entre les lettres du ‘Hochen en relief (Rambam) et lumineuses (Ramban).',
      ],
    },
    sanhedrin_feast: {
      headline: 'Un Kohen chez qui l’on découvre un défaut revêt du noir, s’enveloppe de noir et s’en va discrètement.',
      facts: {
        who: 'Les 71 juges du Sanhédrin, le candidat Kohen et le roi',
        where: 'La moitié profane de la Lichkath HaGazith et le Héikhal',
        rule: 'Seuls les rois de la maison de David peuvent s’asseoir dans l’Azara ; les Ourim VeToumim ne répondaient plus au Second Temple.',
      },
      steps: [
        'Un Kohen chez qui l’on découvre un défaut revêt du noir, s’enveloppe de noir et s’en va discrètement.',
        'Celui chez qui l’on ne trouve aucun défaut revêt du blanc, s’enveloppe de blanc et entre servir avec ses frères.',
        'Ils célèbrent un jour de fête lorsqu’aucun défaut n’est trouvé dans la famille d’Aharon.',
        'Ils déclarent : « Béni soit Celui qui a choisi Aharon et ses fils pour se tenir et servir devant Hachem. »',
      ],
      callouts: {
        sanhedrin_feast_main: 'Vêtu de blanc',
        sanhedrin_feast_ctx: '« Et ils firent un jour de fête »',
      },
      shittos: [
        'Basculez entre les lettres du ‘Hochen en relief (Rambam) et lumineuses (Ramban).',
      ],
    },
    urim_question: {
      headline: 'Une question n’est posée que pour un roi, pour le Beith Din, ou pour quelqu’un dont la communauté a besoin.',
      facts: {
        who: 'Les 71 juges du Sanhédrin, le candidat Kohen et le roi',
        where: 'La moitié profane de la Lichkath HaGazith et le Héikhal',
        rule: 'Seuls les rois de la maison de David peuvent s’asseoir dans l’Azara ; les Ourim VeToumim ne répondaient plus au Second Temple.',
      },
      steps: [
        'Une question n’est posée que pour un roi, pour le Beith Din, ou pour quelqu’un dont la communauté a besoin.',
        'Le Kohen Gadol se tient dans ses huit vêtements, face à la Chékhina.',
        'Celui qui interroge se tient derrière lui, tourné vers lui.',
        'Il ne crie pas et ne se contente pas de penser la question : il parle à voix basse, comme ‘Hana dans sa prière, en ne posant qu’une seule question à la fois.',
      ],
      callouts: {
        urim_question_main: 'Le roi interroge',
        urim_question_ctx: 'Une seule question, à voix basse',
      },
      shittos: [
        'Basculez entre les lettres du ‘Hochen en relief (Rambam) et lumineuses (Ramban).',
      ],
    },
    urim_letters: {
      headline: 'Les 22 lettres hébraïques figurent sur les 12 pierres du ‘Hochen : en relief (Rambam) ou lumineuses (Ramban).',
      facts: {
        who: 'Le Kohen Gadol lisant par Roua’h HaKodesh',
        where: 'Devant l’Aron et la Chékhina (absents au Second Temple)',
        rule: '« Chivtei Yah » (Rambam, en relief) contre « Chivtei Yéchouroun » (Guémara / Ramban, lumineuses).',
      },
      steps: [
        'Posez à voix basse une unique question d’intérêt national en faisant face au Kohen Gadol.',
        'Lisez les lettres mises en évidence et assemblez-les pour former la réponse.',
      ],
      callouts: {
        ur_l_grid: '12 pierres des tribus · 22 lettres',
        ur_l_kg: 'Le Kohen Gadol face à la Chékhina',
      },
      shittos: [
        'Basculez en direct le ‘Hochen agrandi entre les lettres en relief du Rambam et les lettres lumineuses du Ramban.',
      ],
    },
  },
  mechusrei_kapparah: {
    mk_yoledes: {
      headline: 'Une jeune mère apporte un agneau et un oiseau (ou deux oiseaux si elle est pauvre) à Cha’ar Nikanor pour consommer de nouveau les Kodachim.',
      facts: {
        who: 'La Yolédèth (nouvelle mère) et le Kohen qui reçoit',
        where: 'Cha’ar Nikanor (portail oriental non consacré)',
        rule: '40 jours après un garçon, 80 jours après une fille ; achève la purification.',
      },
      steps: [
        'Tenez-vous au seuil de Nikanor après l’immersion et le décompte des jours.',
        'Remettez l’agneau d’un an pour la ‘Ola et l’oiseau pour la ‘Hatath (ou deux oiseaux).',
      ],
      callouts: {
        mk_y_gate: 'Seuil de Cha’ar Nikanor',
        mk_y_dish: 'Corbeille de l’oiseau ‘Hatath',
      },
    },
    mk_zav_zavah: {
      headline: 'Le huitième jour, après sept jours purs, le Zav et la Zava apportent chacun deux oiseaux : la ‘Hatath en bas, la ‘Ola en haut.',
      facts: {
        who: 'Le Zav (immersion en eau vive) et la Zava (mikvé)',
        where: 'Cha’ar Nikanor puis angles sud-ouest et sud-est de l’autel',
        rule: 'La ‘Hatath HaOf est offerte sous le fil rouge ; la ‘Olath HaOf au-dessus.',
      },
      steps: [
        'Comptez sept jours purs et immergez-vous avant de vous présenter le huitième jour.',
        'Présentez deux tourterelles ou deux colombes au Kohen à la porte.',
      ],
      callouts: {
        mk_zz_gate: 'Deux oiseaux pour le Zav et la Zava',
        mk_zz_kohen: 'Le Kohen reçoit à la porte',
      },
    },
    mk_oleh_veyored: {
      headline: 'L’offrande d’expiation variable s’adapte aux ressources de chacun : agneau ou chèvre, deux oiseaux, ou farine sans huile.',
      facts: {
        who: 'Le fidèle redevable (aisé, modeste ou démuni)',
        where: 'Les tables de présentation de l’Azara',
        rule: 'Pour Toumath Mikdach, Chévou’ath HaÉdouth et Bitouï ; la farine ne comporte NI huile NI encens.',
      },
      steps: [
        'Déterminez si la personne a les moyens d’offrir un animal, deux oiseaux ou de la farine.',
        'Examinez la coupe de farine sèche simple : sans huile d’olive ni encens.',
      ],
      callouts: {
        mk_ov_1: 'Palier 1 · Agneau ou chèvre',
        mk_ov_2: 'Palier 2 · Deux oiseaux',
        mk_ov_3: 'Palier 3 · Farine (sans huile)',
      },
    },
    mk_kinnim_chests: {
      headline: 'Les Chofaroth nº 3 et nº 4 recueillent chaque jour le prix des offrandes d’oiseaux afin qu’aucune purification ne soit retardée ; Pétahia supervise les Kinnim.',
      facts: {
        who: 'Pétahia (Mémouné) et les donateurs redevables',
        where: 'Chofar nº 3 (Kinnim) et Chofar nº 4 (Gozelei ‘Ola)',
        rule: 'Les Kohanim vident chaque jour les deux troncs pour séparer les oiseaux ‘Hatath (en bas) des oiseaux ‘Ola (en haut).',
      },
      steps: [
        'Déposez le montant exact dans le Chofar nº 3 (paires) ou nº 4 (oiseaux de ‘Ola).',
        'Les Kohanim achètent, séparent et offrent chaque paire avant la tombée de la nuit.',
      ],
      callouts: {
        mk_kc_3: 'Chofar nº 3 · Kinnim',
        mk_kc_4: 'Chofar nº 4 · Gozelei ‘Ola',
      },
    },
  },
  nesachim_chosamos: {
    nc_chosamos: {
      headline: 'Les pèlerins règlent à Yo’hanan des sceaux ‘Hossamoth estampillés — Éguel, Zakhar, Guédi ou ‘Hoté — pour obtenir leurs libations.',
      facts: {
        who: 'Yo’hanan (Mémouné al Ha’Hossamoth) et les pèlerins',
        where: 'Le bureau des sceaux dans le parvis / la chambre',
        rule: '4 sceaux (5 selon Ben Azzaï distinguant le Metsora pauvre du riche) ; comptes équilibrés chaque soir.',
      },
      steps: [
        'Payez le tarif journalier fixe correspondant au type d’animal offert.',
        'Recevez le jeton estampillé à échanger à la Lichkath HaChémanim.',
      ],
      callouts: {
        nc_c_seals: 'Jetons ‘Hossamoth estampillés',
        nc_c_scale: 'Balance d’équilibrage du soir',
      },
    },
    nc_lishkas_shemanim: {
      headline: 'A’hiya échange chaque sceau à l’aide de mesures sèches et liquides étalonnées : Taureau 3 / ½, Bélier 2 / ⅓, Agneau 1 / ¼ de hin.',
      facts: {
        who: 'A’hiya (Mémouné al HaNésa’him)',
        where: 'Lichkath HaChémanim (angle sud-ouest de l’Ezrat Nachim)',
        rule: 'Les Tannaïm débattent pour savoir si les mesures de farine sèche étaient combles (Gadouch) ou arasées (Ma’houk).',
      },
      steps: [
        'Remettez le sceau ‘Hossam à A’hiya pour vérification.',
        'Mesurez les quantités exactes d’issaron de farine, d’huile d’olive et de vin.',
      ],
      callouts: {
        nc_ls_bull: 'Taureau · 3 issaron / ½ hin',
        nc_ls_ram: 'Bélier · 2 issaron / ⅓ hin',
        nc_ls_lamb: 'Agneau · 1 issaron / ¼ hin',
      },
    },
    nc_minchas_nesachim: {
      headline: 'La farine mêlée d’huile brûle entièrement sur le feu tandis que le vin s’écoule par le Séfel en argent oriental vers les Chitin.',
      facts: {
        who: 'Le Kohen offrant les Nésa’him',
        where: 'Corne sud-ouest de l’autel · Séfel en argent oriental',
        rule: 'Toute ‘Ola et tout Chélamim animal s’accompagne d’une Min’hath Nésa’him obligatoire.',
      },
      steps: [
        'Faites brûler entièrement sur le feu de l’autel la farine fine mêlée d’huile.',
        'Versez le vin dans le Séfel en argent oriental qui s’écoule vers les Chitin souterrains.',
      ],
      callouts: {
        nc_mn_sefel: 'Séfel en argent oriental (vin)',
        nc_mn_west: 'Séfel occidental (eau de Soukkoth)',
      },
    },
    nc_hotzaas_hadeshen: {
      headline: 'Des Kohanim en lin usagé évacuent le tas de cendres Tapoua’h hors de la ville ; l’autel est blanchi à la chaux au chiffon deux fois par an.',
      facts: {
        who: 'Des Kohanim en vêtements usagés (Chitta de Rachi et du Rambam)',
        where: 'Le monticule central du Tapoua’h puis le Beith HaDéchen hors de la ville',
        rule: 'Blanchi à la chaux avant Pessa’h et Soukkoth avec un linge de lin, jamais avec des outils en fer.',
      },
      steps: [
        'Quittez les vêtements sacrés du service pour revêtir un lin usagé de moindre valeur.',
        'Transportez le tas de cendres accumulé jusqu’au Beith HaDéchen hors de Jérusalem.',
        'Appliquez deux fois par an un enduit de chaux fraîche sur les parois de pierre à l’aide d’un chiffon.',
      ],
      callouts: {
        nc_hh_tapuach: 'Monticule de cendres du Tapoua’h',
        nc_hh_wash: 'Blanchiment au chiffon (sans fer)',
      },
    },
  },
  arachin_bedek_habayis: {
    ab_arachin_vow: {
      headline: 'Les vœux d’Arakhin acquittent des montants fixes selon la Torah, d’après l’âge et le sexe, ou selon les moyens (Hésseg Yad) si le fidèle est pauvre.',
      facts: {
        who: 'L’auteur du vœu et le Kohen évaluateur',
        where: 'Le bureau d’évaluation à l’entrée de l’Azara',
        rule: 'Il ne s’agit pas de la valeur marchande, mais d’un barème fixe en chékels laissant au pauvre de quoi subsister.',
      },
      steps: [
        'Consultez le barème fixe des valeurs fixé par la Torah selon l’âge et le sexe.',
        'Ajustez à la baisse selon Hésseg Yad lorsque le fidèle ne peut s’acquitter de la somme.',
      ],
      callouts: {
        ab_av_plaques: 'Plaques d’évaluation par tranche d’âge',
        ab_av_scale: 'Balance à chékels',
      },
    },
    ab_hekdesh_court: {
      headline: '3 juges évaluent les biens meubles consacrés ; 10 juges (dont un Kohen) évaluent les terres ; le propriétaire ajoute un cinquième.',
      facts: {
        who: '3 ou 10 juges (au moins 1 Kohen) et celui qui rachète',
        where: 'Le tribunal d’estimation (Lichkath HaGazith / tribunal)',
        rule: 'Racheter son propre bien consacré entraîne un ‘Homèch (25 % de la base = 1/5 du total).',
      },
      steps: [
        'Réunissez trois juges pour les biens meubles ou dix (dont un Kohen) pour les terres.',
        'Ajoutez le cinquième (‘Homèch) si le propriétaire initial rachète le bien.',
      ],
      callouts: {
        ab_hc_court: '10 juges (1 Kohen au centre)',
        ab_hc_chomesh: 'Rachat et ‘Homèch (cinquième)',
      },
    },
    ab_chashaim_keilim: {
      headline: 'La charité anonyme entre dans la Lichkath ‘Hachaïm ; la Lichkath HaKeilim trie les objets donnés tous les 30 jours.',
      facts: {
        who: 'Donateurs discrets, pauvres de bonne famille et Guizbarim',
        where: 'Lichkath ‘Hachaïm et Lichkath HaKeilim',
        rule: 'Les objets aptes intègrent le service ; les autres sont vendus pour financer les réparations de Bédek HaBayith.',
      },
      steps: [
        'Les donateurs déposent discrètement et les bénéficiaires prélèvent sans se rencontrer.',
        'Les Guizbarim examinent tous les trente jours les dons de la Lichkath HaKeilim.',
      ],
      callouts: {
        ab_ck_secret: 'Fente de la Lichkath ‘Hachaïm',
        ab_ck_keilim: 'Lichkath HaKeilim (tri tous les 30 jours)',
      },
    },
    ab_bedek_teivos: {
      headline: 'Les réparations du Dévir font descendre des artisans dans des Téivoth en bois fermées sur trois côtés afin qu’ils ne regardent jamais inutilement.',
      facts: {
        who: 'Des artisans Kohanim (lé’hat’hila selon le Rambam) et le Guizbar',
        where: 'Les ouvertures supérieures (Loulin) du Kodesh HaKodachim',
        rule: 'Ouverte uniquement vers la paroi à réparer ; paiement fidèle (Mélakhim II 12).',
      },
      steps: [
        'Ouvrez les trappes supérieures (Loulin) du plafond au-dessus de la zone de réparation.',
        'Faites descendre les artisans dans des Téivoth en bois à trois parois tournées strictement vers le mur.',
      ],
      callouts: {
        ab_bt_box1: 'Téiva suspendue fermée sur trois côtés',
        ab_bt_gizbar: 'Le Guizbar supervisant les réparations',
      },
    },
  },
};

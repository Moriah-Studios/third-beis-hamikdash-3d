/**
 * French (`fr`) overlay for the 72 weekly Parsha and Yom Tov spotlights.
 * Translated directly from canonical English `PARSHA_SPOTLIGHTS` in `src/data/parshaLinks.ts`.
 * Formal *vous*, typographic apostrophe `’`, French guillemets `« … »`, French punctuation spacing,
 * reverent Divine names only (`Hachem`, `D.ieu`, `l’Éternel`).
 */
import type { LocaleParshaOverlay } from './types';

export const FR_PARSHA: Readonly<Record<string, LocaleParshaOverlay>> = {
  // =========================================================================
  // Sefer Bereishis (12)
  // =========================================================================
  bereishis: {
    parshaName: 'Parachat Béréchit',
    shortName: 'Béréchit',
    title: 'Even HaChtiya — La pierre de fondation de la Création',
    summary: 'La Création s’est déployée à partir d’Even HaChtiya, dans le Kodesh HaKodachim, et Adam HaRichon fut façonné de la terre même du site de l’Autel où il offrit le premier sacrifice du monde.',
    actionLabel: 'Voir Even HaChtiya',
  },
  noach: {
    parshaName: 'Parachat Noa’h',
    shortName: 'Noa’h',
    title: 'Noa’h rebâtit l’Autel primordial sur le mont Moria',
    summary: 'Au sortir de l’Arche, Noa’h rebâtit l’Autel primordial sur le Har HaMoria — à l’endroit exact où Adam avait offert avant le Déluge et où Israël offre à jamais.',
    actionLabel: 'Examiner le Mizbéa’h en 3D',
  },
  lech_lecha: {
    parshaName: 'Parachat Lekh Lekha',
    shortName: 'Lekh Lekha',
    title: 'Malki-Tsédek à Chalem — L’aube de la prêtrise à Jérusalem',
    summary: 'Malki-Tsédek, roi de Chalem, apporta du pain et du vin en tant que prêtre du D.ieu Très-Haut à Jérusalem — préfigurant la prêtrise du Temple, les pains de proposition et les libations de vin sur le Har HaBayith.',
    actionLabel: 'Explorer le Har HaBayith',
  },
  vayeira: {
    parshaName: 'Parachat Vayéra',
    shortName: 'Vayéra',
    title: 'La Akéda de Yits’hak — Fixer à jamais le site du Mizbéa’h',
    summary: 'Avraham lia Yits’hak au sommet du Har HaMoria et nomma ce lieu Hachem Yiré, fixant l’emplacement immuable du Mizbéa’h HaOla pour toutes les générations du Temple.',
    actionLabel: 'Contempler le Mizbéa’h sur le Moria',
  },
  chayei_sarah: {
    parshaName: 'Parachat ‘Hayé Sara',
    shortName: '‘Hayé Sara',
    title: 'La lampe inextinguible et le pain béni — De la tente de Sara au Héikhal',
    summary: 'La nuée au-dessus de la tente de Sara, la lampe brûlant d’un Chabbath à l’autre et la bénédiction dans la pâte préfiguraient la Lampe occidentale de la Ménora et le miracle du Lé’hem HaPanim sous Chimon HaTsadik.',
    actionLabel: 'Voir les miracles de Chimon HaTsadik',
  },
  toldos: {
    parshaName: 'Parachat Toldoth',
    shortName: 'Toldoth',
    title: 'La prière de l’après-midi de Yits’hak et le Tamid Chel Bein HaArbayim',
    summary: 'Yits’hak institua la Téfillat Min’ha vers le soir sur la montagne de Hachem, correspondant directement à l’offrande du Tamid de l’après-midi et à l’allumage de la Ménora.',
    actionLabel: 'Vivre le Tamid de l’après-midi',
  },
  vayeitzei: {
    parshaName: 'Parachat Vayétsé',
    shortName: 'Vayétsé',
    title: 'L’échelle de Yaakov — « Ce n’est autre que la maison de D.ieu ! »',
    summary: 'Posant sa tête sur les pierres du Har HaMoria qui fusionnèrent pour former Even HaChtiya, Yaakov vit des anges monter au-dessus du site du Sanctuaire et l’appela Beith Elokim et la Porte du Ciel.',
    actionLabel: 'Se tenir devant Even HaChtiya',
  },
  vayishlach: {
    parshaName: 'Parachat Vayichla’h',
    shortName: 'Vayichla’h',
    title: 'L’autel de Yaakov à Beith El — Accomplir les vœux sacrés envers la Maison',
    summary: 'Revenant intact dans son corps, ses biens et sa Torah, Yaakov monta à Beith El bâtir un autel et acquitter son vœu — préfigurant les vœux de pèlerinage de ses descendants offerts sur le grand Autel de bronze.',
    actionLabel: 'Voir l’Autel de bronze de Chélomo',
  },
  vayeishev: {
    parshaName: 'Parachat Vayéchev',
    shortName: 'Vayéchev',
    title: 'La lumière préparée avant les ténèbres — De la descente de Yossef à la Ménora des ‘Hachmonaïm',
    summary: 'Lue au seuil de ‘Hanouka, Vayéchev montre Hachem semant la délivrance avant même le début de l’exil — ce qui trouva sa réponse au Second Temple lorsqu’une seule fiole scellée d’huile pure ralluma la Ménora.',
    actionLabel: 'Voir le récit de la Ménora de ‘Hanouka',
  },
  miketz: {
    parshaName: 'Parachat Mikets',
    shortName: 'Mikets',
    title: 'Chabbath ‘Hanouka — Sept lampes brûlent dans le Héikhal reconsacré',
    summary: 'Lue presque chaque année le Chabbath ‘Hanouka, Mikets montre Yossef élevé du cachot vers le lin royal tandis que les Kohanim ‘Hachmonaïm rétablissent la Ménora d’or, passant de broches de fer à l’or pur.',
    actionLabel: 'Voir le miracle de ‘Hanouka',
  },
  vayigash: {
    parshaName: 'Parachat Vayigach',
    shortName: 'Vayigach',
    title: 'Yossef et Binyamin pleurent sur le Michkan de Chilo et les deux Temples',
    summary: '‘Hazal enseignent que Yossef pleura au cou de Binyamin sur les deux Temples destinés à se dresser dans la part de Binyamin, tandis que Binyamin pleura au cou de Yossef sur le Michkan de Chilo dans l’héritage de Yossef.',
    actionLabel: 'Visiter le Michkan de Chilo',
  },
  vayechi: {
    parshaName: 'Parachat Vaye’hi',
    shortName: 'Vaye’hi',
    title: 'La bénédiction de Binyamin — Le Tamid du matin et du soir dans sa part',
    summary: 'La bénédiction de Yaakov à Binyamin — « le matin il dévore sa proie et le soir il partage le butin » — est interprétée par Onkelos comme les Kohanim offrant le Tamid du matin et de l’après-midi dans la part du Sanctuaire attribuée à Binyamin.',
    actionLabel: 'Assister au Tamid du matin',
  },

  // =========================================================================
  // Sefer Shemos (11)
  // =========================================================================
  shemos: {
    parshaName: 'Parachat Chemoth',
    shortName: 'Chemoth',
    title: '« Ôtez vos sandales — cette terre est sainte » : monter sur le Har HaBayith avec crainte',
    summary: 'Moché retirant ses sandales devant le buisson ardent à ‘Horev fonde le respect durable de Mora Mikdach : on pénètre sur le Har HaBayith pieds nus au-delà du Soreg et du ‘Héil.',
    actionLabel: 'Approcher le Soreg et le ‘Héil',
  },
  vaera: {
    parshaName: 'Parachat Vaéra',
    shortName: 'Vaéra',
    title: '« Je serai pour vous D.ieu » — La nuée de gloire demeurant parmi Israël',
    summary: 'La promesse culminante de la sortie d’Égypte — « Je vous prendrai pour Mon peuple et Je serai pour vous D.ieu » — atteint son accomplissement lorsque la Présence divine repose visiblement sur le Michkan.',
    actionLabel: 'Contempler la nuée sur le Michkan',
  },
  bo: {
    parshaName: 'Parachat Bo',
    shortName: 'Bo',
    title: 'Le Korban Pessa’h — Trois assemblées chantantes dans l’Azara',
    summary: 'Parachat Bo inaugure le Kiddouch Ha’Hodech et le Korban Pessa’h — accomplis à Jérusalem lorsque trois groupes successifs emplissaient l’Azara, des rangées de Kohanim se transmettaient des coupes d’or et le Hallel résonnait.',
    actionLabel: 'Vivre le parcours de la veille de Pessa’h',
  },
  beshalach: {
    parshaName: 'Parachat Bechala’h',
    shortName: 'Bechala’h',
    title: 'Chirat HaYam — « Le Sanctuaire, ô Éternel, que Vos mains ont établi »',
    summary: 'Au bord de la mer, Israël chanta directement vers le futur Sanctuaire sur le mont Moria ; et dans le désert, Aharon déposa une fiole de manne auprès de l’Aron HaBrith pour toutes les générations.',
    actionLabel: 'Voir la dédicace du Temple de Chélomo',
  },
  yisro: {
    parshaName: 'Parachat Yitro',
    shortName: 'Yitro',
    title: 'Pierres intactes et rampe — Un Autel que le fer n’a pas touché',
    summary: 'Aussitôt après le don de la Torah, Hachem ordonne un Autel de pierres intactes que le fer n’a pas touchées — car l’Autel prolonge la vie humaine alors que l’épée l’abrège — auquel on accède par une rampe lisse au sud.',
    actionLabel: 'Voir le Kévech et l’Autel de pierres intactes',
  },
  mishpatim: {
    parshaName: 'Parachat Michpatim',
    shortName: 'Michpatim',
    title: 'Lichkat HaGazith — Le grand Sanhédrin siégeant près de l’Autel',
    summary: 'Placer la justice civile juste après les lois de l’Autel enseigne que le Sanhédrin siège à côté du Sanctuaire dans la Chambre des Pierres Taillées ; Michpatim ordonne également les trois Régalim annuels.',
    actionLabel: 'Voir Lichkat HaGazith',
  },
  terumah: {
    parshaName: 'Parachat Térouma',
    shortName: 'Térouma',
    title: '« Faites-Moi un Sanctuaire » — L’Aron, la Kaporet, le Choul’han et la Ménora',
    summary: 'Parachat Térouma dévoile le plan divin du Sanctuaire : l’Aron HaBrith aux trois coffres emboîtés, couronné de deux Kérouvim d’or martelé (l’orientation de ses barres étant débattue par Rachi et le Ramban), le Choul’han avec sa couronne Zer Zahav (Baal HaTourim) et la Ménora d’or d’une seule pièce (Rabbénou Ba’hya ; Séfer Ha’Hinoukh #95–109).',
    actionLabel: 'Examiner l’Aron HaBrith en 3D',
  },
  tetzaveh: {
    parshaName: 'Parachat Tetsavé',
    shortName: 'Tetsavé',
    title: 'Huile d’olive pure, huit vêtements d’or et Autel d’or de l’encens',
    summary: 'Tetsavé prescrit l’huile d’olive pure pressée pour le Ner Tamid, revêt Aharon des huit Bigdei Zahav portant le ‘Hochen aux douze pierres et couronne le Héikhal intérieur du Mizbéa’h HaZahav.',
    actionLabel: 'Examiner l’Autel d’or de l’encens en 3D',
  },
  ki_sisa: {
    parshaName: 'Parachat Ki Tissa',
    shortName: 'Ki Tissa',
    title: 'Ma’hatsit HaChékel, le Kiyor en cuivre et la Ketoret aux onze aromates',
    summary: 'Ki Tissa institue le demi-chékel finançant chaque sacrifice communautaire, le Kiyor en cuivre où les Kohanim se sanctifient les mains et les pieds avant le service, la composition de la Ketoret et les secondes Lou’hoth.',
    actionLabel: 'Examiner le Kiyor en 3D',
  },
  vayakhel: {
    parshaName: 'Parachat Vayakhel',
    shortName: 'Vayakhel',
    title: 'Betsalel façonne le Michkan — Tapisseries, Kérachim et ustensiles sacrés',
    summary: 'Commençant par le Chabbath — pour enseigner que la construction du Sanctuaire ne le supplante jamais — Betsalel réalise les quarante-huit Kérachim (épaisseur uniforme selon Rachi et R’ Né’hemya, ou effilés selon le Ramban et R’ Yéhouda ; Rachbam sur le Bériach HaTikhon) et déploie quatre couvertures (toit plat ou toit incliné Chipouï Ohel selon Ibn Ezra et ‘Hizkouni).',
    actionLabel: 'Examiner le Choul’han en 3D',
  },
  pekudei: {
    parshaName: 'Parachat Pekoudé',
    shortName: 'Pekoudé',
    title: 'Roch ‘Hodech Nissan — Érection du Michkan et nuée de gloire',
    summary: 'Après un décompte public rigoureux de chaque talent d’or, d’argent et de cuivre, Moché érige le Michkan le 1er Nissan, allume les lampes et le Kavod Hachem emplit la Tente d’Assignation.',
    actionLabel: 'Explorer le Michkan achevé',
  },

  // =========================================================================
  // Sefer Vayikra (10)
  // =========================================================================
  vayikra: {
    parshaName: 'Parachat Vayikra',
    shortName: 'Vayikra',
    title: 'Torat Kohanim — Les offrandes rapprochant chaque âme au Mizbéa’h',
    summary: 'Appelant Moché avec amour d’entre les Kérouvim, Hachem enseigne les lois de la Ola, de la Min’ha, des Chélamim et de la ‘Hatath — par lesquelles les Kohanim et Israël se rapprochent autour de l’Autel extérieur.',
    actionLabel: 'Voir l’ordre des offrandes dès la Sémikha',
  },
  tzav: {
    parshaName: 'Parachat Tsav',
    shortName: 'Tsav',
    title: 'Téroumat HaDéchen et la flamme éternelle sur l’Autel',
    summary: 'Chaque aube avant le lever du jour, le Kohen qui remportait le premier tirage au sort se lavait au Kiyor et montait sur l’Autel à la lueur du feu pour prélever une pelle de cendres ardentes près de la flamme perpétuelle.',
    actionLabel: 'Vivre Téroumat HaDéchen à l’aube',
  },
  shemini: {
    parshaName: 'Parachat Chemini',
    shortName: 'Chemini',
    title: 'Le huitième jour des Milouim — Le feu céleste descend sur l’Autel',
    summary: 'Au huitième jour de consécration, Moché et Aharon bénirent le peuple et un feu céleste descendit consumer les offrandes sur l’Autel de bronze, tandis que tout Israël chantait et se prosternait avec révérence.',
    actionLabel: 'Voir l’Autel de bronze du Michkan',
  },
  tazria: {
    parshaName: 'Parachat Tazria',
    shortName: 'Tazria',
    title: 'Au seuil de Chaar Nikanor — Vie nouvelle et offrandes de purification',
    summary: 'Au terme de ses jours de purification après un accouchement, la mère gravissait les quinze marches semi-circulaires jusqu’à Chaar Nikanor afin que sa Ola et sa ‘Hatath soient offertes sur l’Autel.',
    actionLabel: 'Voir les quinze marches vers Nikanor',
  },
  metzora: {
    parshaName: 'Parachat Metsora',
    shortName: 'Metsora',
    title: 'Chaar Nikanor et Lichkat HaMetsoraïm — Retour dans le camp sacré',
    summary: 'Après s’être immergé dans la chambre nord-ouest de l’Ezrat Nachim, le Metsora guéri se tenait dans le seuil ouvert de Chaar Nikanor, tendant ses mains vers l’Azara pour les rites du sang et de l’huile.',
    actionLabel: 'Explorer l’Ezrat Nachim et Nikanor',
  },
  acharei_mos: {
    parshaName: 'Parachat A’haré Moth',
    shortName: 'A’haré Moth',
    title: 'Séder HaAvoda — Le Kohen Gadol entre dans le Kodesh HaKodachim',
    summary: 'Vêtu de quatre habits de lin blanc pur, le Kohen Gadol traverse la double Parokheth d’Amah Traksin pour pénétrer dans le Kodesh HaKodachim et déposer la Ketoret sur Even HaChtiya.',
    actionLabel: 'Vivre la Ketoret intérieure de Yom Kippour',
  },
  kedoshim: {
    parshaName: 'Parachat Kédochim',
    shortName: 'Kédochim',
    title: '« Vous révérerez Mon Sanctuaire » — Crainte éternelle aux portes du Temple',
    summary: 'Kédochim associe l’observance du Chabbath à Mora Mikdach — enseignant que la révérence envers les portes et les parvis du Temple demeure impérative à jamais, car la Chékhina ne quitte jamais le Har HaBayith.',
    actionLabel: 'Approcher la Porte orientale extérieure',
  },
  emor: {
    parshaName: 'Parachat Émor',
    shortName: 'Émor',
    title: 'Les fêtes sacrées, la Ménora nocturne et les douze pains du Lé’hem HaPanim',
    summary: 'Émor expose la sainteté sacerdotale, le cycle des fêtes incluant l’Omer, les Chtei HaLé’hem et les sept jours du Loulav au Temple, puis s’achève sur l’allumage de la Ménora et le renouvellement des pains chauds du Lé’hem HaPanim chaque Chabbath.',
    actionLabel: 'Examiner le Choul’han et les pains en 3D',
  },
  behar: {
    parshaName: 'Parachat Béhar',
    shortName: 'Béhar',
    title: 'Le Chofar du Yovel — Proclamer la liberté depuis les parvis du Temple',
    summary: 'Tous les cinquante ans, à Yom Kippour, le grand Sanhédrin faisait retentir dans le Mikdach le Chofar de bouquetin du Yovel, encadré de trompettes d’argent, libérant les serviteurs et restituant les terres ancestrales.',
    actionLabel: 'Voir l’Azara et les instruments sacerdotaux',
  },
  bechukosai: {
    parshaName: 'Parachat Bé’houkotaï',
    shortName: 'Bé’houkotaï',
    title: '« J’établirai Mon Sanctuaire parmi vous » et les vœux pour Bédèk HaBayith',
    summary: 'Hachem promet que Son Sanctuaire demeurera à jamais au milieu d’Israël, et le chapitre final de Vayikra détaille les estimations d’Arakhin consacrées à Bédèk HaBayith — à l’écho de la restauration du Premier Temple par le roi Yoach et Yéhoyada.',
    actionLabel: 'Voir Yéhoyada et le roi Yoach dans l’Azara',
  },

  // =========================================================================
  // Sefer Bamidbar (10)
  // =========================================================================
  bamidbar: {
    parshaName: 'Parachat Bamidbar',
    shortName: 'Bamidbar',
    title: 'Les quatre camps à bannières et la garde lévitique autour du Sanctuaire',
    summary: 'Campés en cercles concentriques autour de la Tente d’Assignation, Moché, Aharon et les trois clans lévitiques instaurèrent la garde d’honneur perpétuelle de vingt-quatre postes nocturnes autour du Beith HaMikdach.',
    actionLabel: 'Observer le camp autour du Michkan',
  },
  naso: {
    parshaName: 'Parachat Nasso',
    shortName: 'Nasso',
    title: 'Birkat Kohanim sur les marches de l’Oulam et la Voix entre les Kérouvim',
    summary: 'Parachat Nasso confère la triple bénédiction sacerdotale — récitée chaque jour en une seule bénédiction continue avec le Nom ineffable depuis les marches de l’Oulam — suivie de la dédicace de l’Autel par les douze Nessiim.',
    actionLabel: 'Assister à Birkat Kohanim et Chir Chel Yom',
  },
  behaaloscha: {
    parshaName: 'Parachat Béhaalotkha',
    shortName: 'Béhaalotkha',
    title: 'Allumage de la Ménora d’or martelé et trompettes d’argent',
    summary: 'Aharon allume les sept lampes tournées vers le fût central de la Ménora d’or d’une seule pièce, et Moché martèle deux trompettes d’argent sonnées par les Kohanim à chaque Ola communautaire et chaque offrande de fête.',
    actionLabel: 'Examiner la Ménora en 3D',
  },
  shelach: {
    parshaName: 'Parachat Chela’h',
    shortName: 'Chela’h',
    title: 'Libations de vin sur l’Autel, ‘Halla et fil de Tékhélet',
    summary: 'Rassurant Israël après les explorateurs qu’il entrera bien en Terre d’Israël, Chela’h ordonne les Ména’hoth de farine et d’huile ainsi que les Nessa’him de vin versés dans les coupes d’argent de l’Autel tandis que les Léviim chantent.',
    actionLabel: 'Vivre la libation de vin et le chant lévitique',
  },
  korach: {
    parshaName: 'Parachat Kora’h',
    shortName: 'Kora’h',
    title: 'Le bâton fleuri d’Aharon auprès de l’Aron et la garde sacerdotale',
    summary: 'Bourgeonnant miraculeusement de fleurs et d’amandes mûres en une seule nuit, le bâton d’Aharon fut placé à demeure auprès de l’Aron HaBrith, scellant l’alliance des Kohanim et des Léviim gardant le Sanctuaire.',
    actionLabel: 'Examiner l’Aron et le bâton d’Aharon en 3D',
  },
  chukas: {
    parshaName: 'Parachat ‘Houkath',
    shortName: '‘Houkath',
    title: 'Para Adouma — Ligne de vue du mont des Oliviers jusqu’au Héikhal',
    summary: 'Traversant une chaussée à doubles arches jusqu’au mont des Oliviers, le Kohen brûlait la vache rousse et aspergeait son sang tout en regardant droit par-dessus la Porte d’Orient abaissée jusque dans l’entrée ouverte du Héikhal.',
    actionLabel: 'Viser la façade orientale du Héikhal',
  },
  balak: {
    parshaName: 'Parachat Balak',
    shortName: 'Balak',
    title: '« Que tes tentes sont belles, ô Yaakov, tes Sanctuaires, ô Israël ! »',
    summary: 'Contemplant les tentes d’Israël alignées autour du Michkan, Bilaam prononça le verset qui ouvre chaque prière du matin — louant le Sanctuaire tant dans sa gloire dressée que dans sa sainteté éternelle.',
    actionLabel: 'Voir le parvis et la tente du Michkan',
  },
  pinchas: {
    parshaName: 'Parachat Pin’has',
    shortName: 'Pin’has',
    title: 'Parachat HaKorbanoth — Le calendrier complet du Tamid quotidien et des Moussafim de fête',
    summary: 'Parachat Pin’has retrace tout le battement annuel du Beith HaMikdach : les agneaux du Tamid du matin et de l’après-midi et les offrandes communautaires du Moussaf de Chabbath, de Roch ‘Hodech et de chaque Yom Tov.',
    actionLabel: 'Suivre la Ketoret et le Tamid quotidiens',
  },
  matos: {
    parshaName: 'Parachat Matoth',
    shortName: 'Matoth',
    title: 'Vœux sacrés et offrandes préparées dans les parvis du Temple',
    summary: 'S’ouvrant sur la sainteté de la parole dans les vœux sacrificiels et les engagements, Matoth s’achève sur les vases d’or apportés devant Hachem dans la Tente d’Assignation en mémorial durable de gratitude.',
    actionLabel: 'Voir les cuisines des parvis extérieurs',
  },
  masei: {
    parshaName: 'Parachat Masséï',
    shortName: 'Masséï',
    title: 'Quarante-deux étapes avec le Michkan et le Kohen Gadol oint',
    summary: 'Retraçant les quarante-deux étapes d’Israël portant le Michkan jusqu’au seuil de la Terre, Masséï relie directement les villes de refuge à la vie et à la prière expiatoire du Kohen Gadol oint.',
    actionLabel: 'Contempler le Kohen Gadol en Bigdei Zahav',
  },

  // =========================================================================
  // Sefer Devarim (11)
  // =========================================================================
  devarim: {
    parshaName: 'Parachat Dévarim',
    shortName: 'Dévarim',
    title: 'Chabbath ‘Hazon — Vision du Troisième Beith HaMikdach et promesse de Rabbi Akiva',
    summary: 'Toujours lue lors du Chabbath ‘Hazon avant Ticha BeAv, Parachat Dévarim unit le deuil à un espoir inébranlable — tel que Rabbi Akiva l’enseigna sur le Har HaBayith en souriant, car les prophéties de reconstruction sont certaines.',
    actionLabel: 'Voir la promesse de Rabbi Akiva sur le Har HaBayith',
  },
  vaeschanan: {
    parshaName: 'Parachat Vaét’hanan',
    shortName: 'Vaét’hanan',
    title: 'Chabbath Na’hamou — « Cette belle montagne et le Levanon »',
    summary: 'Lue le Chabbath Na’hamou juste après Ticha BeAv, Vaét’hanan s’ouvre sur le désir ardent de Moché de contempler « cette belle montagne, Jérusalem, et le Levanon » — le Beith HaMikdach qui blanchit les fautes d’Israël.',
    actionLabel: 'Contempler le Troisième Beith HaMikdach',
  },
  eikev: {
    parshaName: 'Parachat Ékev',
    shortName: 'Ékev',
    title: 'Les secondes Lou’hoth dans l’Aron et la Terre sous le regard de Hachem',
    summary: 'Moché relate comment il tailla les secondes tables de pierre et les déposa dans l’Aron de bois, où les tables intactes et les fragments brisés reposaient ensemble dans le Kodesh HaKodachim.',
    actionLabel: 'Ouvrir l’Aron aux rayons X en 3D',
  },
  reeh: {
    parshaName: 'Parachat Réé',
    shortName: 'Réé',
    title: '« Le lieu que Hachem choisira » — De Chilo à la Jérusalem éternelle',
    summary: 'Répétant tout au long de ses lois « le lieu que Hachem votre D.ieu choisira », Réé conduit Israël de la halte de Chilo à l’héritage irrévocable du Premier Temple à Jérusalem.',
    actionLabel: 'Explorer le Premier Temple de Chélomo',
  },
  shoftim: {
    parshaName: 'Parachat Choftim',
    shortName: 'Choftim',
    title: 'Monter à Lichkat HaGazith — L’enseignement de la Torah depuis le Sanctuaire',
    summary: 'Lorsqu’un jugement complexe dépassait le tribunal d’une ville, les juges montaient au Har HaBayith, puis jusqu’aux soixante-et-onze anciens du grand Sanhédrin siégeant à Lichkat HaGazith près de l’Azara.',
    actionLabel: 'Visiter Lichkat HaGazith dans l’Azara',
  },
  ki_seitzei: {
    parshaName: 'Parachat Ki Tétsé',
    shortName: 'Ki Tétsé',
    title: 'Les trois camps ascendants de sainteté et l’accomplissement des vœux au Temple',
    summary: 'Le commandement de Ki Tétsé « ton camp sera saint » fonde la sainteté graduée de Jérusalem, du Har HaBayith et de l’Azara, tout en mettant en garde contre tout retard supérieur à trois Régalim pour apporter ses offrandes vouées.',
    actionLabel: 'Examiner le Soreg et les limites sacrées',
  },
  ki_savo: {
    parshaName: 'Parachat Ki Tavo',
    shortName: 'Ki Tavo',
    title: 'Mikra Bikourim — Les processions des prémices vers le Mizbéa’h',
    summary: 'Montant au son des flûtes derrière un bœuf aux cornes dorées, chaque cultivateur — même le roi Agrippas — chargeait son panier des Sept Espèces sur son épaule jusqu’au Har HaBayith, le balançait avec le Kohen et récitait Mikra Bikourim.',
    actionLabel: 'Vivre le parcours des Bikourim',
  },
  nitzavim: {
    parshaName: 'Parachat Nitsavim',
    shortName: 'Nitsavim',
    title: '« Tous debout ensemble devant Hachem » — Unité miraculeuse dans les parvis',
    summary: 'L’alliance de Nitsavim unissant chaque rang d’Israël devant Hachem prenait vie dans les parvis du Temple, où des multitudes se tenaient serrées mais trouvaient un large espace pour se prosterner ensemble, annonçant le rassemblement final.',
    actionLabel: 'Observer les parvis du rassemblement',
  },
  vayeilech: {
    parshaName: 'Parachat Vayélekh',
    shortName: 'Vayélekh',
    title: 'Mitsvat Hakhel — Le roi lit la Torah dans l’Ezrat Nachim',
    summary: 'À l’issue de chaque année de Chemitta, à Soukkoth, des trompettes d’or convoquaient hommes, femmes et enfants autour d’une estrade de bois dans l’Ezrat Nachim, tandis que le Séfer Torah passait au roi qui lisait Dévarim comme au Sinaï.',
    actionLabel: 'Voir l’Ezrat Nachim lors de Hakhel',
  },
  haazinu: {
    parshaName: 'Parachat Haazinou',
    shortName: 'Haazinou',
    title: 'Chirat Haazinou sur le Dou’han — Le chant du Moussaf de Chabbath en six cycles',
    summary: 'Divisée selon le mnémonique HaZYV LaKh en six cycles hebdomadaires, Chirat Haazinou était chantée par le chœur lévitique sur le Dou’han pendant l’offrande du Moussaf de Chabbath, au son des trompettes sacerdotales.',
    actionLabel: 'Se tenir devant le Dou’han lévitique',
  },
  vezos_haberachah: {
    parshaName: 'Parachat Vézoth HaBérakha',
    shortName: 'Vézoth HaBérakha',
    title: 'La Ketoret de Lévi et le Sanctuaire de Binyamin — « Il demeure entre ses épaules »',
    summary: 'Moché scelle la Torah en bénissant Lévi par le service de la Ketoret et des holocaustes, et en bénissant Binyamin afin que la Présence divine demeure à jamais « entre ses épaules », dans le Kodesh HaKodachim.',
    actionLabel: 'Examiner les Kérouvim de Chélomo en 3D',
  },

  // =========================================================================
  // The 7 Combined Double Parshios (Orach Chaim 428:4)
  // =========================================================================
  vayakhel_pekudei: {
    parshaName: 'Parachat Vayakhel–Pekoudé',
    shortName: 'Vayakhel–Pekoudé',
    title: 'Façonner, compter et ériger le Michkan — La gloire emplit la Tente',
    summary: 'Betsalel et les artisans au cœur sage réalisent chaque planche, tenture et ustensile d’or (Vayakhel), rendent un compte exact des métaux sacrés et érigent le Michkan le 1er Nissan lorsque descend la nuée de gloire (Pekoudé).',
    actionLabel: 'Examiner l’Aron HaBrith en 3D',
  },
  tazria_metzora: {
    parshaName: 'Parachat Tazria–Metsora',
    shortName: 'Tazria–Metsora',
    title: 'Les portes de bronze étincelantes de Chaar Nikanor — Seuil de la purification',
    summary: 'Laissées sans placage d’or en souvenir de leurs miracles, et afin que les Metsoraïm guéris et les mères après un accouchement puissent se tenir dans leur seuil non consacré face à l’Autel, les portes de bronze de Nikanor accueillaient chaque âme purifiée.',
    actionLabel: 'Approcher Chaar Nikanor',
  },
  acharei_mos_kedoshim: {
    parshaName: 'Parachat A’haré Moth–Kédochim',
    shortName: 'A’haré Moth–Kédochim',
    title: 'Du Kodesh HaKodachim à Yom Kippour jusqu’à Mora Mikdach au quotidien',
    summary: 'Unissant les quatre entrées du Kohen Gadol vêtu de lin blanc dans le Kodesh HaKodachim à Yom Kippour (A’haré Moth) à la révérence durable de chaque Juif envers le Sanctuaire (Kédochim), ces deux parachiot font rayonner la sainteté depuis Even HaChtiya.',
    actionLabel: 'Entrer dans la séquence de l’Avoda de Yom Kippour',
  },
  behar_bechukosai: {
    parshaName: 'Parachat Béhar–Bé’houkotaï',
    shortName: 'Béhar–Bé’houkotaï',
    title: 'Le Chofar du Yovel, « Mon Sanctuaire parmi vous » et Bédèk HaBayith',
    summary: 'Du Sanhédrin faisant sonner le Chofar du Yovel dans les parvis du Temple (Béhar) à l’alliance « J’établirai Mon Sanctuaire parmi vous » et aux estimations finançant Bédèk HaBayith (Bé’houkotaï), ces lectures ancrent la rédemption dans la Maison.',
    actionLabel: 'Voir le récit du roi Yoach et de Bédèk HaBayith',
  },
  chukas_balak: {
    parshaName: 'Parachat ‘Houkath–Balak',
    shortName: '‘Houkath–Balak',
    title: 'Pureté face au Héikhal et « Que tes Sanctuaires sont beaux ! »',
    summary: '‘Houkath institue le rite de la vache rousse aligné droit du mont des Oliviers jusqu’aux portes du Héikhal afin de purifier Israël pour le Temple, tandis que Balak couronne le Sanctuaire par : « Que tes tentes sont belles, ô Yaakov, tes Michkanoth, ô Israël ! »',
    actionLabel: 'Voir l’axe oriental vers le Héikhal',
  },
  matos_masei: {
    parshaName: 'Parachat Matoth–Masséï',
    shortName: 'Matoth–Masséï',
    title: 'Vœux sacrés du Temple, quarante-deux étapes et Kohen Gadol oint',
    summary: 'Lue durant les Trois Semaines, Matoth–Masséï unit les vœux sacrificiels et les vases d’or mémoriaux offerts au Sanctuaire aux quarante-deux étapes du Michkan menant en Erets Israël et au ministère expiatoire du Kohen Gadol.',
    actionLabel: 'Contempler le Kohen Gadol dans le Héikhal',
  },
  nitzavim_vayeilech: {
    parshaName: 'Parachat Nitsavim–Vayélekh',
    shortName: 'Nitsavim–Vayélekh',
    title: 'Unité de l’alliance et Hakhel — Le roi lit la Torah dans les parvis du Temple',
    summary: 'Se tenant unis devant Hachem au seuil de Roch Hachana (Nitsavim), tout Israël — hommes, femmes et enfants — se rassemble dans l’Ezrat Nachim pour Hakhel afin d’entendre le roi lire la Torah comme au jour du Sinaï (Vayélekh).',
    actionLabel: 'Explorer l’Ezrat Nachim lors de Hakhel',
  },

  // =========================================================================
  // Yom Tov & Shabbos Chol HaMoed Readings
  // =========================================================================
  pesach: {
    parshaName: 'Pessa’h (premier jour)',
    shortName: 'Pessa’h',
    title: 'Fête de la liberté — Foules de pèlerins et Hallel dans l’Azara',
    summary: 'Après les trois assemblées chantantes offrant le Korban Pessa’h la veille de Pessa’h, les parvis de Jérusalem débordaient de pèlerins gravissant les marches de ‘Houlda pour le Moussaf de fête et les offrandes joyeuses.',
    actionLabel: 'Suivre le parcours du pèlerin de Pessa’h',
  },
  pesach_chol_hamoed: {
    parshaName: 'Chabbath ‘Hol HaMoed Pessa’h',
    shortName: '‘Hol HaMoed Pessa’h',
    title: 'Les trois pèlerinages et le balancement du nouvel Omer d’orge',
    summary: 'Lisant les treize attributs de miséricorde et le commandement de paraître trois fois l’an devant Hachem, le Chabbath ‘Hol HaMoed Pessa’h célèbre le nouvel Omer d’orge balancé qui autorise la moisson de printemps à travers Israël.',
    actionLabel: 'Suivre le parcours du pèlerin de Pessa’h',
  },
  pesach_seventh_day: {
    parshaName: 'Septième jour de Pessa’h',
    shortName: '7e jour de Pessa’h',
    title: 'Ouverture de la mer — « Plantez-les sur la montagne de Votre héritage ! »',
    summary: 'Le septième jour de Pessa’h, Israël lit Chirat HaYam — où la rédemption d’Égypte tend directement vers son sommet : « Le Sanctuaire, ô Éternel, que Vos mains ont établi ! »',
    actionLabel: 'Voir la dédicace du Temple de Chélomo',
  },
  pesach_eighth_day: {
    parshaName: 'Huitième jour de Pessa’h',
    shortName: 'A’haron chel Pessa’h',
    title: 'A’haron chel Pessa’h — Joie du pèlerinage et vision naissante du Troisième Temple',
    summary: 'En diaspora, A’haron chel Pessa’h associe l’ordre de pèlerinage de la Torah (« nul ne paraîtra devant Hachem les mains vides ») à la prophétie messianique de Yechayahou et aux eaux vives du futur Sanctuaire.',
    actionLabel: 'Explorer le Troisième Beith HaMikdach',
  },
  shavuos: {
    parshaName: 'Chavouoth',
    shortName: 'Chavouoth',
    title: 'Chtei HaLé’hem et prémices — La moisson nouvelle du blé au Sanctuaire',
    summary: 'Chavouoth apportait de manière unique du pain levé sur le sol de l’Azara — les deux pains de blé de Chtei HaLé’hem balancés avec deux agneaux de paix — ouvrant la joyeuse saison des paniers de Bikourim montant vers Jérusalem.',
    actionLabel: 'Voir le récit des Bikourim du roi Agrippas',
  },
  rosh_hashanah: {
    parshaName: 'Roch Hachana',
    shortName: 'Roch Hachana',
    title: 'Le Chofar serti d’or entre les trompettes d’argent dans le Mikdach',
    summary: 'Même lorsque Roch Hachana tombait un Chabbath, le Chofar retentissait dans le Beith HaMikdach : une corne droite de bouquetin plaquée d’or à l’embouchure, flanquée de deux trompettes d’argent, tandis que le son du Chofar se prolongeait.',
    actionLabel: 'Contempler l’Azara et les trompettes sacerdotales',
  },
  yom_kippur: {
    parshaName: 'Yom Kippour',
    shortName: 'Yom Kippour',
    title: 'Un seul jour, un seul homme, une seule pièce — Avodat Yom HaKippourim',
    summary: 'Par cinq immersions, les lots d’or tirés sur les deux boucs, quatre entrées en lin blanc pur dans le Kodesh HaKodachim et dix prononciations du Nom de Hachem, le Kohen Gadol obtenait l’expiation lorsque la laine écarlate blanchissait.',
    actionLabel: 'Marcher sur les pas du Kohen Gadol',
  },
  sukkos: {
    parshaName: 'Soukkoth (premier jour)',
    shortName: 'Soukkoth',
    title: 'Nissoukh HaMayim, saules autour de l’Autel et Loulav pendant sept jours',
    summary: 'Au Beith HaMikdach, on se réjouissait devant Hachem avec les Quatre Espèces durant les sept jours, de grands saules se courbaient sur les cornes de l’Autel et l’eau vive du Chiloa’h était versée auprès de la libation de vin du matin.',
    actionLabel: 'Voir le récit de la libation d’eau',
  },
  sukkos_chol_hamoed: {
    parshaName: 'Chabbath ‘Hol HaMoed Soukkoth',
    shortName: '‘Hol HaMoed Soukkoth',
    title: 'Le tonneau d’or d’eau du Chiloa’h et Sim’hat Beith HaChoéva',
    summary: 'Pour le Chabbath de Soukkoth, l’eau était puisée dès le vendredi au Chiloa’h dans un tonneau d’or non consacré et versée sur l’Autel matin après matin avec les soixante-dix taureaux de fête, tandis que les nuits de semaine s’illuminaient de Sim’hat Beith HaChoéva.',
    actionLabel: 'Vivre le parcours de l’eau et des flambeaux de Soukkoth',
  },
  shemini_atzeres: {
    parshaName: 'Chemini Atséret',
    shortName: 'Chemini Atséret',
    title: '« Votre départ m’est pénible » — Le taureau unique d’amour intime',
    summary: 'Après soixante-dix taureaux offerts durant Soukkoth pour les soixante-dix nations, Chemini Atséret réunit Israël seul avec Hachem autour d’un unique taureau et d’un unique bélier — tel un Roi demandant à Ses enfants bien-aimés de rester un jour de plus.',
    actionLabel: 'Contempler le Mizbéa’h de Chemini Atséret',
  },
  shemini_atzeres_simchas_torah: {
    parshaName: 'Chemini Atséret et Sim’hat Torah',
    shortName: 'Sim’hat Torah',
    title: 'Achever et recommencer la Torah au-dessus d’Even HaChtiya',
    summary: 'En Erets Israël, Chemini Atséret et Sim’hat Torah unissent l’offrande intime du taureau unique à l’achèvement de Vézoth HaBérakha et au recommencement de Béréchit — reliant l’Aron HaBrith et Even HaChtiya d’où jaillit la Création.',
    actionLabel: 'Examiner l’Aron HaBrith en 3D',
  },
};

export const LOCALE_PARSHA = FR_PARSHA;

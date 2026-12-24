import type { LocaleSourceEntry } from './types';

/**
 * Idiomatic formal French translations for SOURCE_ENTRIES (part B, 100 entries).
 * Translated directly from canonical English SOURCE_ENTRIES in src/data/sources.ts,
 * mirroring the exact entry IDs and optional field shapes of YI_SOURCES_B.
 */
export const FR_SOURCES_B: Readonly<Record<string, LocaleSourceEntry>> = {
  kalpi_goralos: {
    title: 'Kalpi et Goraloth · tirage au sort de Yom Kippour',
    dimension: 'Ouverture pouvant accueillir deux mains · deux lots identiques',
    summary: 'Le Kohen Gadol tirait deux lots d’un coffret en bois, un dans chaque main, afin de désigner les deux boucs. Les lots étaient en bois de buis jusqu’à ce que Ben Gamla les fasse en or.',
    subDetails: [
      { label: 'Pourquoi la Kalpi n’était pas en or' },
      { label: 'Laine cramoisie (Lachon chel Zéhorith)' },
    ],
    reconciliation: 'Les sources indiquent le matériau de la Kalpi et la taille de son ouverture. Son profil tourné, sa cavité intérieure et la forme rectangulaire des lots sont des choix du modèle.',
  },
  shohevah_lampstands: {
    title: 'Lampadaires d’or de Sim’hath Beith HaChoéva',
    dimension: '50 coudées de haut · 24 m',
    summary: 'Des lampadaires d’or se dressaient dans l’Ezrat Nachim pendant les nuits de Soukkoth. Chacun portait quatre coupes d’or et quatre échelles, et quatre jeunes Kohanim remplissaient les coupes de 120 log d’huile.',
    reconciliation: 'Les sources ne décrivent ni le fût ni les bras, et ne précisent pas le matériau des échelles ni celui des cruches. Les coupes et la cruche sont agrandies afin d’être visibles sur un lampadaire d’une telle hauteur.',
  },
  sacred_measures: {
    title: 'Mesures sacrées · Issaron, Hin et Log',
    dimension: '2 mesures pour le sec · 7 mesures pour le liquide',
    summary: 'L’Issaron et le demi-Issaron servaient à mesurer la farine. Selon le Tanna Kama (Michna Ména’hoth 9:2) et le Rambam (Klei HaMikdach 1:16–19), sept récipients distincts sans graduations — du Hin entier (conservé du Chémen HaMich’ha de Moché) jusqu’au quart de Log — mesuraient le vin, l’huile et l’eau destinés au service.',
    subDetails: [
      {
        label: 'Avis alternatif · le Hin gradué selon Rabbi Éléazar bar Tsadok',
        dimension: 'Repères de ½, ⅓ et ¼ de Hin (avis alternatif)',
      },
    ],
    reconciliation: 'Le modèle suit le Tanna Kama et le Rambam (Klei HaMikdach 1:16–19) en représentant sept récipients à liquide distincts et sans graduations (dont le Hin entier conservé du Chémen HaMich’ha de Moché) aux côtés des deux mesures pour le sec. L’avis alternatif de Rabbi Éléazar bar Tsadok concernant les repères intérieurs d’un unique Hin (Michna Ména’hoth 9:2) est consigné dans les citations sans mêler les deux opinions. Les volumes suivent un Révi’ith de 86,4 cm³ ; la forme et le métal des récipients sont illustratifs.',
  },
  musical_instruments: {
    title: 'Kinor, Nével, Chofar et trompettes',
    summary: 'Six Kinoroth et deux Névalim accompagnent deux trompettes d’argent. Un chofar recourbé repose à l’extrémité de chaque estrade.',
    subDetails: [
      { label: 'Kinor et Nével' },
      { label: 'Deux chofaroth posés' },
      { label: 'Deux ‘Hatsotseroth' },
    ],
    reconciliation: 'Les modèles à dix et douze cordes ainsi que les bagues d’or des chofaroth recourbés sont illustratifs. La musique du film est contemporaine.',
  },
  kohen_gadol: {
    title: 'Kohen Gadol · huit Bigdei Zahav',
    summary: 'Le Grand Prêtre fait face à l’ouest devant l’autel d’or, revêtu des huit vêtements réservés au service ordinaire.',
    subDetails: [
      { label: 'Mikhnessaïm · braies de lin' },
      { label: 'Kétonèth Tachbèts · tunique tissée à motifs' },
      { label: 'Avnèth · ceinture brodée' },
      { label: 'Mitsnéfèth · turban enroulé' },
      { label: 'Mé’il · robe' },
      { label: 'Éfod · vêtement dorsal' },
      { label: 'Chochen Michpat · pectoral' },
      { label: 'Tsits · plaque frontale' },
      { label: 'Avnèth · trente-deux coudées de long' },
      { label: 'Structure des fils · fils à six brins et fil à vingt-huit brins' },
      { label: 'Mé’il · encolure tissée sans couture' },
      { label: 'Chochen · poche repliée destinée aux Ourim véToumim' },
      { label: 'Chamir · gravure des noms des douze tribus' },
    ],
    reconciliation: 'Vayikra 16:4 décrit le service distinct accompli en lin blanc. Ici, la tunique apparaît au-dessus et au-dessous de la robe, et les braies sont mentionnées dans l’inventaire sous la tunique.',
  },
  choshen_mishpat: {
    title: 'Chochen Michpat · douze pierres',
    dimension: 'Un empan carré · ½ × ½ coudée · 0,24 × 0,24 m nominal',
    summary: 'Le pectoral replié porte quatre rangées de trois chatons d’or. Lisez chaque rangée selon l’ordre des noms des pierres dans Chémoth.',
    subDetails: [
      { label: 'Rangée 1, pierre 1 · Odem (rubis ?) · Réouven' },
      { label: 'Rangée 1, pierre 2 · Pitda (topaze ?) · Chimon' },
      { label: 'Rangée 1, pierre 3 · Barékèth (émeraude ?) · Lévi' },
      { label: 'Rangée 2, pierre 1 · Nofèkh (escarboucle ?) · Yéhouda' },
      { label: 'Rangée 2, pierre 2 · Sapir (saphir ?) · Yissakhar' },
      { label: 'Rangée 2, pierre 3 · Yahalom (diamant ?) · Zévouloun' },
      { label: 'Rangée 3, pierre 1 · Léchem (hyacinthe ?) · Dan' },
      { label: 'Rangée 3, pierre 2 · Chévo (agate ?) · Naftali' },
      { label: 'Rangée 3, pierre 3 · A’hlama (améthyste ?) · Gad' },
      { label: 'Rangée 4, pierre 1 · Tarchich (béryl ?) · Acher' },
      { label: 'Rangée 4, pierre 2 · Choham (onyx ?) · Yossef' },
      { label: 'Rangée 4, pierre 3 · Yachfé (jaspe ?) · Binyamin' },
    ],
    reconciliation: 'Les noms hébreux et leur ordre suivent les versets. Les désignations françaises des minéraux sont des identifications hypothétiques. Les tailles, couleurs et reflets sont illustratifs. Les noms des tribus expliquent la tradition sans prétendre à des gravures lisibles sur le modèle.',
  },
  ephod: {
    title: 'Éfod et pierres d’épaule',
    summary: 'Une pièce dorsale tissée et des bretelles portent deux pierres Choham serties. Des chaînettes d’or et des cordons bleus relient le pectoral à l’Éfod.',
    reconciliation: 'L’aspect sombre rappelant l’onyx et le tissage visible sont illustratifs. Les pierres d’épaule suivent un schéma d’inscription différent de celui des douze pierres du pectoral.',
  },
  tzitz: {
    title: 'Tsits · plaque frontale en or',
    dimension: '2 ètsbaoth · 1/12 de coudée · 0,04 m de largeur nominale',
    summary: 'Des cordons bleus maintiennent une plaque d’or incurvée gravée קדש לה׳ (orthographié sans vav, Chémoth 28:36 ; Rambam, Hilkhoth Klei HaMikdach 9:1), avec le Nom sacré abrégé. Le Rambam statue qu’elle est gravée sur deux lignes (« LaHachem » au-dessus de « Kodech », par défaut dans le sélecteur du Tsits), tandis que Rabbi Éliézer ben Rabbi Yossi a témoigné l’avoir vue sur une seule ligne à Rome (Chabbath 63b).',
    reconciliation: 'La graphie abrégée, la typographie, la bordure et le relief sont des choix modernes de présentation.',
  },
  meil: {
    title: 'Mé’il · robe, clochettes et grenades',
    summary: 'Une robe tissée d’un bleu profond porte 72 clochettes d’or (36 devant et 36 derrière) alternant avec des grenades tissées en bleu azur, pourpre et écarlate, selon l’avis par défaut du Rambam à 72 clochettes. L’opinion alternative en compte 36, et le Raavad soutient que la robe était tissée d’une seule pièce sans fente et que les clochettes étaient placées à l’intérieur des grenades.',
    reconciliation: 'La Chitta par défaut du Rambam à 72 clochettes modélise 72 clochettes d’or (36 devant + 36 derrière) alternant avec des grenades, tandis que l’option alternative en affiche 36. La robe non fendue et les clochettes enfermées selon le Raavad sont mentionnées ici pour l’étude.',
  },
  kohen_hedyot: {
    title: 'Kohen Hédioth · quatre vêtements',
    summary: 'Les prêtres ordinaires servent pieds nus en vêtements de lin blanc avec une ceinture brodée colorée. La scène comprend 25 Kohanim ordinaires.',
    subDetails: [
      { label: 'Mikhnessaïm · braies de lin' },
      { label: 'Kétonèth Tachbèts · tunique tissée à motifs' },
      { label: 'Migba’ath · coiffe de lin enroulée' },
      { label: 'Avnèth · ceinture brodée' },
    ],
    reconciliation: 'Les tailles, visages individuels, coupes de barbe et de papillotes, plis, nœuds et postures des mains sont des choix artistiques. Les braies dissimulées figurent dans la liste des vêtements.',
  },
  leviim_choir: {
    title: 'Léviim · chantres et musiciens',
    summary: 'Huit Léviim jouent des instruments à cordes sur les deux estrades. Deux autres Léviim montent la garde dans le parvis extérieur.',
    reconciliation: 'Les huit musiciens illustrent l’accompagnement. Un chœur complet dépasse le cadre de cette scène. Les tuniques, châles, bordures et ceintures sont des choix de costume.',
  },
  avodah_ketores: {
    title: 'Kétoreth · service de l’encens',
    summary: 'Le Kohen Gadol tient une pelle au-dessus de l’autel d’or. Les volutes qui s’élèvent des braises marquent le service de l’encens.',
    reconciliation: 'Le geste combiné de la pelle rassemble des tâches successives. Les desservants voisins des lampes et du pain représentent d’autres moments.',
  },
  avodah_menorah: {
    title: 'Hatavath HaNéiroth · entretien des lampes',
    summary: 'Un prêtre s’approche d’une lampe avec des pincettes à mèche tout en tenant une petite cruche d’huile dans l’autre main.',
    reconciliation: 'Les flammes simultanées et le mouvement continu illustrent la tâche. Le personnage se tient au niveau du sol à côté de la pierre à degrés.',
  },
  avodah_shulchan: {
    title: 'Chabbath · renouvellement du pain',
    summary: 'Un prêtre tient une coupe d’encens près de la table septentrionale, évoquant le renouvellement hebdomadaire du pain.',
    reconciliation: 'Un seul desservant représente une équipe plus nombreuse. La coupe qu’il tient est un accessoire pédagogique aux côtés du dispositif assemblé.',
  },
  avodah_mizbeach: {
    title: 'Trois feux et le Tamid quotidien',
    summary: 'Trois prêtres entretiennent le bois et les braises avec des bûches et un râteau. Le plus grand feu brûle à l’est, avec les braises d’encens au sud-ouest et un feu de réserve au nord-ouest.',
    reconciliation: 'La taille des feux, la position nord-ouest, les étincelles mobiles, les couleurs et les trois gestes simultanés appartiennent au film. Pour le Tamid, un seul Kohen porte le sang à l’autel ; la file de Kohanim qui se passent les coupes n’est propre qu’au Korban Pessa’h.',
  },
  avodah_ramp: {
    title: 'Monter la rampe',
    summary: 'Quatre prêtres avancent vers le haut sur la pente méridionale. Deux portent des coupes d’or et deux ont les mains libres.',
    reconciliation: 'Les quatre positions, les accessoires alternés et les cycles de marche illustrent le déplacement sur la pente sans fixer une procession.',
  },
  avodah_mizrak: {
    title: 'Porter le Mizrak',
    summary: 'Des paires de Kohanim portent des coupes près des tables septentrionales, à l’intérieur de la porte nord, dans le parvis et près des tables de la rampe. Chaque Kohen porte son propre Mizrak. Les Chouroth se passant les coupes de main en main n’existaient que pour le Korban Pessa’h.',
    reconciliation: 'Les huit postures de transport à deux mains illustrent l’acheminement des récipients par un seul Kohen à la fois. Pour le Tamid et les offrandes ordinaires d’un particulier, un unique Kohen recueille le sang dans un Mizrak et le porte directement au Mizbéa’h ; le faire passer le long d’une Choura (la coupe pleine en avant, la vide en retour, l’argent et l’or sur des rangées séparées) était exclusif au Korban Pessa’h. Tamid 3:4 ne parle que de sortir les 93 ustensiles de Lichkath HaKélim. Ces postes ne reconstituent pas toute la séquence de Pessa’h.',
  },
  avodah_kiyor: {
    title: 'Kiddouch Yadaïm VéRaglaïm',
    summary: 'Deux Kohanim se penchent près du bassin. Chacun place sa main droite au-dessus de son pied droit et sa main gauche au-dessus de son pied gauche pour les laver ensemble.',
  },
  avodah_birchas_kohanim: {
    title: 'Birkath Kohanim · bénédiction sacerdotale',
    summary: 'Deux prêtres font face à l’est depuis les marches de l’Oulam, les mains levées au-dessus de la tête.',
    reconciliation: 'Ce couple représente l’ensemble des prêtres réunis. L’écartement des doigts et les légers mouvements sont des choix d’animation.',
  },
  avodah_chatzotzros: {
    title: '‘Hatsotseroth · signaux aux trompettes sacerdotales',
    summary: 'Deux Kohanim tiennent des trompettes d’argent devant les Léviim. Ils rappellent les signaux donnés lors de la libation.',
    reconciliation: 'Les positions près du Doukhan et l’orientation vers l’ouest mettent en scène le lien avec les musiciens.',
  },
  avodah_guards: {
    title: 'Chomrei HaMikdach · garde et portes',
    summary: 'Deux Kohanim se tiennent à l’intérieur de l’entrée orientale et deux Léviim dans le parvis extérieur septentrional. Leur attitude vigilante rappelle l’honneur dû à la Maison.',
    reconciliation: 'Quatre personnages de jour illustrent ces rôles. Ils ne reproduisent pas l’ensemble des vingt-quatre postes de garde nocturnes.',
  },
  mishkan_courtyard_pillars: {
    title: '‘Hatser HaMichkan · piliers et tentures',
    dimension: '100 × 50 coudées · 60 piliers · Massakh de 20 coudées',
    summary: 'Des tentures en lin fin (Kéla’im) pendent de piliers fichés dans des socles de bronze, avec des crochets et des tringles d’argent. À l’est, deux ailes de quinze coudées encadrent le Massakh brodé de vingt coudées. La Baraïta deMélékheth HaMichkan place le Massakh à dix coudées à l’est de l’alignement du parvis (déduit de Bamidbar 4:26), si bien que l’on entre en contournant l’une ou l’autre extrémité ; Rachi et le Malbim traitent également de son placement dans l’alignement entre les tentures de lin, abaissé ou enroulé en haut.',
  },
  mishkan_kerashim_coverings: {
    title: 'Ohel Moèd · Kérachim et couvertures',
    dimension: '30 × 10 × 10 coudées · 48 planches · 96 socles d’argent',
    summary: 'L’or recouvre à la fois les planches d’acacia et leurs barres transversales (Béri’him). Au-dessus reposent les tentures aux Kérouvim tissés, les Yérioth Izim en poil de chèvre, les peaux de bélier teintes en rouge et la couverture extérieure en peau de Ta’hach.',
  },
  mishkan_bronze_altar: {
    title: 'Mizbéa’h HaNé’hocheth · l’autel portatif',
    dimension: '5 × 5 × 3 coudées · quatre cornes',
    summary: 'Quatre cornes s’élèvent du cadre en acacia recouvert de bronze. Ce cadre est creux et, là où stationnait le camp, on le remplissait de terre tassée. Le Mikhbar de cuivre forme un treillis sous le rebord. Des anneaux de cuivre reçoivent les barres de portage recouvertes de cuivre.',
    reconciliation: 'Le modèle remplit le cadre creux de terre tassée sans le fermer par une plaque de bronze pleine. L’autel de Chilo diffère : il est rempli de pierres. La rampe de terre montre comment un prêtre pouvait monter sans marches. La source précise le sens de la montée sans en spécifier le revêtement.',
  },
  givon_bamah_gedolah: {
    title: 'Bama Guédola · Guivon',
    dimension: '13 ans à Nov et 44 à Guivon',
    summary: 'Des planches dorées dans des socles d’argent soutiennent les couvertures de la tente de 30 × 10 coudées. L’autel de bronze de Betsalel, creux et rempli de terre, mesure 5 × 5 × 3 coudées. Chélomo offrit mille holocaustes à Guivon. En rêve, il demanda un cœur attentif.',
  },
  givon_empty_devir: {
    title: 'Guivon · Pourquoi la chambre est-elle vide ?',
    summary: 'David a transporté l’Arche à Jérusalem, dans sa tente de la Cité de David. À Nov et à Guivon les autels privés étaient permis pour certaines offrandes.',
  },
  givon_tzadok_and_musicians: {
    title: 'Guivon · Tsadok et les musiciens',
    summary: 'Tsadok et les Cohanim offrent le Tamid. Héman et Yedoutoun dirigent le chant. Les Cohanim sonnent des trompettes d’argent.',
  },
  givon_and_nov_mishkan_stations: {
    title: 'Le grand bassin · Contexte archéologique',
    summary: 'Un escalier en spirale descend dans le calcaire à el-Djib. L’emplacement de la tente reste inconnu.',
  },
  shiloh_stone_walls_curtains: {
    title: 'Michkan de Chilo · murs de pierre et Yérioth',
    dimension: '30 × 10 coudées dans le modèle',
    summary: 'À Chilo, des murs de pierre remplacèrent les Kérachim portatifs. Les tentures tissées du Michkan et la couverture en poil de chèvre étaient tendues au-dessus sans plafond.',
    reconciliation: 'La finition taillée et les proportions des murs suivent la reconstitution artistique du plan du Michkan.',
  },
  shiloh_doorpost_eli: {
    title: 'Mézouzath Héikhal · Éli au montant de la porte de Chilo',
    dimension: '369 ans à Chilo',
    summary: 'Éli siégeait près du montant extérieur de la porte (à l’extérieur du Sanctuaire intérieur, conciliant Yoma 25a et Kiddouchin 78b) tandis que ‘Hanna priait, et attendit plus tard près de la porte des nouvelles de l’Aron. Le récit de l’appel de Chmouel situe l’Aron dans le sanctuaire et décrit ensuite Chmouel ouvrant ses portes.',
    reconciliation: 'L’embrasure est attestée. Les jambages en pierre et le linteau en bois illustrent une construction possible.',
  },
  shiloh_kodashim_kalim: {
    title: 'Parvis de Chilo · Kodachim Kalim à portée de vue',
    dimension: 'Parvis représenté en 100 × 50 coudées',
    summary: 'Les Kodchei Kodachim étaient consommés à l’intérieur du parvis. Les Kodachim Kalim et le Ma’asser Chéni pouvaient être consommés au-delà, partout d’où l’on apercevait Chilo.',
    reconciliation: 'L’enceinte de pierre et ses dimensions illustrent le parvis. Le point de vue de cette caméra ne définit pas une limite halakhique.',
  },
  rishon_sanctuary_yatzia: {
    title: 'Maison de Chélomo · Oulam et Yatsia',
    dimension: '60 × 20 × 30 coudées · Oulam 10 de profondeur × 20 de largeur',
    summary: 'Les chambres latérales s’élargissent de cinq à six puis sept coudées à mesure que le mur se retire en retrait. Ces ressauts supportent les poutres de cèdre des trois étages sans entamer le mur de la Maison. Mélakhim I 6:2 indique un plafond haut de 30 coudées, tandis que Divrei HaYamim II 3:4 attribue à l’Oulam une hauteur de 120 coudées — les deux options sont sélectionnables dans le panneau des Chittoth.',
  },
  rishon_ten_menoros_shulchanos: {
    title: 'Dix Ménoroth d’or et dix Choul’hanoth',
    dimension: '10 Ménoroth · 10 tables · groupes de cinq',
    summary: 'Chélomo ajouta dix candélabres d’or et dix tables d’or dans le Héikhal. Divrei HaYamim décrit cinq de chaque côté, à droite et à gauche.',
    reconciliation: 'Le modèle illustre les deux groupes de cinq. Les Sages divergent également sur les lampes qui étaient allumées et sur les tables qui portaient le pain.',
  },
  rishon_yam_shel_shlomo: {
    title: 'Yam Chel Chélomo · la Mer de fonte',
    dimension: '10 coudées de diamètre · 5 de haut · 12 bœufs de bronze',
    summary: 'Le bassin de bronze est carré sur ses trois coudées inférieures et rond sur ses deux coudées supérieures (Bavli Érouvin 14b), s’évasant en fleur de lis à son rebord. En dessous, quatre groupes de trois bœufs font face aux quatre points cardinaux, l’arrière-train tourné vers l’intérieur.',
  },
  rishon_ten_mechonot: {
    title: 'Dix Mékhonoth sur roues',
    dimension: '4 × 4 × 3 coudées chacune · quatre roues par socle',
    summary: 'Chaque socle de bronze porte un bassin sur quatre roues coulées. Des lions, des bœufs et des Kérouvim ornent les panneaux entre les montants. Cinq socles flanquent la Maison au nord et cinq au sud.',
  },
  rishon_bronze_altar: {
    title: 'Grand autel de pierres entières de Chélomo (« autel de bronze »)',
    dimension: 'Base 28 × 28 · foyer 20 × 20 · hauteur 10',
    summary: 'Divrei HaYamim II 4:1 mentionne un autel de vingt coudées sur vingt et haut de dix coudées devant la Maison. Selon Rabbi Yossé (Middoth 3:1 ; Zéva’him 59a, 61b), Rachi et le Rambam, l’autel de Chélomo fut bâti en pierres entières non taillées sur une base à degrés (Yessod) de vingt-huit coudées sur vingt-huit, se rétrécissant par le Sovev (26 × 26) et les Kéranoth (24 × 24) jusqu’au Mékom HaMa’arakha (foyer du bûcher) de vingt coudées sur vingt.',
    reconciliation: 'Selon la conciliation de Rabbi Yossé (Middoth 3:1 ; Zéva’him 59a, 61b ; Rachi sur Divrei HaYamim II 4:1 ; Rambam, Beith HaBé’hira 1:13–14), l’autel de Chélomo en pierres entières non taillées s’élevait à dix coudées depuis un Yessod de vingt-huit coudées sur vingt-huit, se rétrécissant par le Sovev (26 × 26) et les Kéranoth (24 × 24) jusqu’au Mékom HaMa’arakha de vingt sur vingt indiqué dans Divrei HaYamim II 4:1. L’agrandissement ultérieur en équerre de quatre coudées au Second Temple (portant la base à trente-deux sur trente-deux) reste distinct et n’est pas fusionné avec l’autel du Premier Temple.',
  },
  ezra_sixty_sanctuary: {
    title: 'Zéroubavel et Ezra · le sanctuaire d’avant Hérode',
    dimension: '60 × 60 coudées · hauteur et largeur',
    summary: 'Le décret de Korech conservé dans Ezra fixe soixante coudées en hauteur et soixante en largeur. ‘Hagaï demande aux témoins survivants comment leur paraît la Maison comparée à la gloire qu’ils gardent en mémoire. Le Oulam de 14 coudées et la porte de l’Eau ouverte de 10×10½ coudées sont reconstitués.',
    reconciliation: 'Le modèle utilise le décret pour son élévation. Ces deux mesures ne suffisent pas à établir un plan au sol carré ni le tracé exact des parvis antérieurs.',
  },
  ezra_stone_timber_courses: {
    title: 'Trois rangées de grandes pierres et une de bois neuf',
    dimension: '3 assises de pierre · 1 assise intérieure de bois',
    summary: 'Ezra 6:4 rapporte le décret de Korech prévoyant trois rangées de grandes pierres et une rangée de bois neuf, acheminé depuis le Liban via Yaffo (Ezra 3:7). Suivant Rachi sur Ezra 6:4 et respectant la décision du Rambam (Beith HaBé’hira 1:9) interdisant tout bois en saillie dans l’Azara, les murs extérieurs présentent des assises ininterrompues de pierre taillée tandis que le bois de cèdre sert exclusivement de lambris et d’ossature intérieurs.',
    reconciliation: 'Suivant Rachi sur Ezra 6:4 et le Rambam (Beith HaBé’hira 1:9), la maçonnerie extérieure de l’Azara offre des assises continues de pierre tandis que le cèdre demeure limité au lambris et à la charpente intérieurs.',
  },
  ezra_altar_expansion: {
    title: 'Les Olei Bavel rebâtissent et agrandissent le Mizbéa’h',
    dimension: 'De 28 × 28 à 32 × 32 coudées',
    summary: 'Les exilés revenus reprirent les offrandes sur l’autel avant même la fondation de la Maison. Rabbi Yossé décrit un agrandissement de quatre coudées au sud et à l’ouest. Une rampe s’élève au sud de l’autel de pierre blanchi à la chaux.',
    reconciliation: 'Selon le récit de Rabbi Yossé, l’ancien carré de vingt coudées correspond à l’aire du feu. La base agrandie mesure trente-deux coudées de côté.',
  },
  ezra_hasmonean_menorah: {
    title: 'La Ménora des ‘Hachmonaïm · du fer à l’or',
    dimension: 'Sept lampes · trois matériaux successifs',
    summary: 'Les Sages décrivent des broches de fer recouvertes d’étain. Lorsque les ‘Hachmonaïm en eurent les moyens, ils fabriquèrent une Ménora d’argent, puis une d’or pur.',
    reconciliation: 'Cette restauration appartient aux ‘Hachmonaïm, des générations après Zéroubavel. L’étain formait un revêtement sur le fer.',
  },
  herod_vs_ezra_renovation: {
    title: 'Binyan Olei Bavel et la reconstruction d’Hérode',
    dimension: 'Hauteur et largeur · de 60 × 60 à 100 × 100 coudées',
    summary: 'Les bâtisseurs d’Hérode remplacèrent l’ancienne façade de pierre et de bois. Des assises en saillie et en retrait de Chaïch, de Ka’hal et de Marmora évoquaient des vagues. Le Portique Royal longeait la bordure méridionale de l’esplanade agrandie.',
    reconciliation: 'La reconstitution suppose que l’Avoda se poursuivit durant la rénovation. La permission halakhique seule ne permet pas d’établir un registre quotidien ininterrompu.',
  },
  sheni_soreg_chel: {
    title: 'Soreg et ‘Héil',
    dimension: '10 téfa’him de haut · ‘Héil de 10 coudées de large · 12 marches',
    summary: 'À l’intérieur du Soreg, douze marches montent à travers le ‘Héil. Chaque marche a une demi-coudée de hauteur et une demi-coudée de giron. Le treillis de pierre ajouré est une reconstitution. À l’époque d’Ezra, le Soreg est intact. Les rois grecs y ouvrirent plus tard treize brèches, que le Second Temple d’Hérode montre réparées. Josèphe indique trois coudées (Guerre 5.5.2). Le modèle suit les dix téfa’him de Midoth 2:3.',
    reconciliation: 'Dans le Second Temple, les douze marches du ‘Héil s’élèvent chacune d’une demi-coudée vers la terrasse de l’Ezrat Nachim, six coudées au-dessus du dallage (Middoth 2:3). La vue hérodienne signale les treize brèches réparées pour lesquelles on se prosternait. Le Soreg était encore intact à l’époque d’Ezra. Dans le Troisième Temple, les portes du parvis intérieur ont leurs propres huit marches (Ézéchiel 40:31, 34, 37) ; la vue facultative Soreg et ‘Héil montre donc une promenade de marbre plane de dix coudées à l’intérieur du Soreg, bordée d’une margelle d’un quart de coudée.',
  },
  sheni_ezras_nashim: {
    title: 'Ezrat Nachim · quatre chambres ouvertes',
    dimension: '135 × 135 coudées · quatre chambres de 40 × 40',
    summary: 'Les quatre chambres d’angle sans toit, mesurant chacune quarante coudées sur quarante, sont HaNézirîm au sud-est, HaÉtsim au nord-est, HaMétsoraïm au nord-ouest et Beith Chémanim au sud-ouest. Les femmes assistaient aux réjouissances depuis une galerie surélevée, la Guézouztra.',
    reconciliation: 'Dans l’option du Troisième Temple (Ezrat Nachim selon Middoth 2:5), le parvis est réduit pour tenir dans la cour extérieure d’Ézéchiel sans chevaucher la porte orientale intérieure ; le plan de la Michna est donc adapté à l’échelle. Le modèle l’indique ouvertement.',
  },
  sheni_nikanor_fifteen_steps: {
    title: 'Quinze marches vers Chaar Nikanor',
    dimension: '15 marches courbes · porte 10 de large × 20 de haut',
    summary: 'Quinze marches en forme de demi-aire de battage montent vers la porte de bronze. Les Léviim y jouaient lors de Sim’hath Beith HaChoéva, en écho aux quinze psaumes de Chir HaMa’aloth.',
  },
  sheni_azarah_six_chambers: {
    title: 'Six chambres de l’Azara · Lichkath HaGazith (Chambre de la pierre taillée)',
    dimension: 'Trois au nord · trois au sud',
    summary: 'HaMéla’h, HaParva et HaMédi’hin servaient respectivement au sel, au salage des peaux et au lavage des entrailles au nord. HaÉts, HaGola et HaGazith se trouvaient au sud. Le Grand Sanhédrin siégeait dans Lichkath HaGazith.',
    reconciliation: 'Le modèle place la chambre du Sanhédrin à cheval sur la limite de l’Azara, moitié dans le sacré et moitié dans le profane, afin d’en montrer les deux parties.',
  },
  sheni_lion_sanctuary: {
    title: 'Sanctuaire de marbre d’Hérode · le lion de Middoth',
    dimension: '100 coudées de haut · façade 100 de large · arrière 70 de large',
    summary: 'L’Oulam dépasse le corps du Temple de quinze coudées au nord et au sud. Vue d’en haut, sa façade large et son arrière plus étroit évoquent un lion. À Beith Ha’Halifoth, chaque garde sacerdotale avait sa niche dans le mur pour ses couteaux d’abattage (’halafim). La maquette montre 12 niches de chaque côté, avec les couteaux empilés à plat sur des plateaux de cèdre. Les 24 sont ouvertes dans le Temple d’Ezra et le Troisième Temple. Seule la maquette du Temple d’Hérode montre la niche de Bilga (15) murée. Selon la lecture du Mélékheth Chelomo, on peut aussi voir sous les niches du sud un coffre fermé servant de gueniza aux couteaux ébréchés.',
    subDetails: [
      { label: 'La hauteur de 100 coudées et le creux de Beith Dilfa' },
      { label: 'Beith Horadath HaMaïm' },
    ],
    reconciliation: 'La largeur arrière de 70 coudées correspond au plan en retrait où l’Oulam déborde des deux côtés. Le plan du Rambam se rétrécit progressivement.',
  },
  sheni_empty_devir: {
    title: 'Le Dvir vide · Even HaChtiya',
    dimension: '20 × 20 coudées · pierre surélevée de 3 ètsbaoth',
    summary: 'Au-delà de la double Parokheth, l’Aron était absent. À Yom Kippour, le Kohen Gadol posait la pelle d’or remplie de braises directement sur l’Even HaChtiya, élevée de trois doigts au-dessus du sol.',
  },
  parah_adumah_causeway: {
    title: 'Kévech HaPara · chaussée vers Har HaMich’ha',
    summary: 'Une chaussée surélevée conduisait de Har HaBayith à travers la vallée jusqu’à Har HaMich’ha. Elle reposait sur des arches superposées à des arches, chaque arche prenant appui sur un pilier plein, afin que l’impureté d’une tombe dissimulée en dessous ne puisse pas s’y propager.',
    reconciliation: 'Le modèle affiche la chaussée pendant les scènes de la Para Adouma. La Michna en décrit la forme sans en donner de dimensions ; sa largeur, sa hauteur et le nombre d’arches sont donc reconstitués.',
  },
  hakhel_bimah: {
    title: 'Bimath Hakhel · estrade en bois du roi',
    summary: 'Après le premier jour de Soukkoth suivant l’année de Chémita, une estrade en bois était dressée dans l’Ezrat Nachim (le parvis extérieur des femmes) pour le roi. Hommes, femmes et enfants s’y rassemblaient pour l’entendre lire dans le livre de Dévarim.',
    reconciliation: 'Les sources n’indiquent pas la taille de l’estrade. Le modèle la représente large de 10 coudées et haute de 3½ coudées pendant les scènes de Hakhel.',
  },
  mishkan_nesiim_wagons: {
    title: 'Les six chariots couverts des Néssi’im',
    dimension: '6 chariots · 12 bœufs',
    summary: 'Lorsque le Michkan fut dressé, les douze Néssi’im apportèrent six chariots couverts et douze bœufs. Moché confia deux chariots à la famille de Guerchon et quatre à celle de Mérari. La famille de Kéhath n’en reçut aucun, car elle portait les ustensiles les plus saints sur ses épaules.',
    reconciliation: 'Les chariots n’apparaissent que dans le récit des Néssi’im. Leurs bâches, roues et jougs sont reconstitués.',
  },
  goren_aravnah: {
    title: 'Goren Aravna · l’emplacement du Mizbéa’h',
    dimension: '50 chékels d’argent · 600 chékels d’or',
    summary: 'Le roi David acheta l’aire de battage d’Aravna le Yévoussite, y bâtit un autel et fut exaucé par un feu descendu du Ciel. Chélomo construisit le Beith HaMikdach à cet endroit, et l’emplacement de son autel ne peut jamais être déplacé.',
    reconciliation: 'L’Écriture le nomme Aravna dans Chmouel et Ornan dans Divrei HaYamim. La vue présente l’autel de Chélomo, dressé à l’emplacement même de l’aire de battage.',
  },
  korbanos_seder: {
    title: 'Sédèr HaKorbanoth · l’ordre des offrandes',
    summary: 'La Torah expose les offrandes dans les premiers chapitres de Vayikra : Ola, Min’ha, Chélamim, ‘Hatath et Acham. La Michna dans Zéva’him fixe la place de chacune : les Kodchei Kodachim sont abattus au nord de l’autel et mangés par les Kohanim mâles dans l’Azara, tandis que les Kodachim Kalim sont abattus partout dans l’Azara et consommés dans tout Jérusalem. Elle précise également comment le sang de chacune est appliqué sur l’autel.',
    reconciliation: 'Les huit scènes montrent un exemple de chaque type de rite. Les animaux, les Kohanim et l’ordre des angles de vue relèvent d’un choix de ce modèle.',
  },
  korban_chatas_karnos: {
    title: 'Le ‘Hatath sur les quatre cornes',
    summary: 'Le sang d’un ‘Hatath extérieur est appliqué au doigt sur les quatre cornes de l’autel, au-dessus de la ligne rouge. Le Kohen monte le Kévech, tourne sur le Sovev et applique le sang aux cornes sud-est, nord-est, nord-ouest et sud-ouest, en tournant toujours vers sa droite. Le reste est versé sur le Yessod méridional. Les offrandes intérieures sont au contraire aspergées vers la Parokheth et sur l’autel d’or.',
  },
  korban_shelamim_todah: {
    title: 'Chélamim et Toda',
    summary: 'Les Chélamim et la Toda sont des Kodachim Kalim. Ils sont abattus partout dans l’Azara et leur sang est versé en deux applications qui valent quatre. Les graisses, la poitrine et la cuisse droite sont balancées par le propriétaire, les mains du Kohen placées sous les siennes. Les graisses sont brûlées, la poitrine et la cuisse reviennent aux Kohanim, et le propriétaire mange le reste à Jérusalem. Une Toda s’accompagne de quarante pains, dix de chacune de quatre sortes, et le Kohen en prélève un de chaque.',
  },
  korban_menachos_haof: {
    title: 'Ména’hoth et offrandes d’oiseaux',
    summary: 'Une Min’ha de farine fine, d’huile et d’encens est approchée de l’angle sud-ouest de l’autel. Le Kohen en prélève une poignée avec ses trois doigts centraux et la brûle avec tout l’encens, tandis que les Kohanim consomment le reste. Les offrandes d’oiseaux sont pincées avec l’ongle du pouce. L’Olath HaOf s’effectue au-dessus de la ligne rouge à l’angle sud-est et le ‘Hatath HaOf au-dessous à l’angle sud-ouest.',
  },
  arba_tzomos_zechariah: {
    title: 'Les quatre jeûnes changés en joie (Arba Tsomoth)',
    summary: 'Zékharia nomme quatre jeûnes selon leur mois et promet joie et allégresse à la maison de Yéhouda. Sa prophétie s’achève par l’appel à aimer la vérité et la paix. Le Rambam enseigne que se rappeler les causes de nos épreuves nous pousse à la téchouva.',
  },
  asarah_beteves_siege: {
    title: 'Dix Téveth : le siège de Jérusalem',
    summary: 'Le dix Téveth, Névoukhadnetsar campa contre Jérusalem et dressa des ouvrages de siège autour d’elle. À la porte de la Maison d’Hachem, Yirmiahou appela le peuple à la téchouva, tandis qu’en exil Ézéchiel reçut l’ordre de consigner « ce jour même ». Ce jeûne éveille nos cœurs à la téchouva jusqu’à ce qu’il se change en joie.',
  },
  shivah_asar_betammuz_breach: {
    title: 'Dix-sept Tammouz : les cinq tragédies et la brèche du mur',
    summary: 'Les Lou’hoth furent brisées, le Tamid cessa, la ville fut forcée par une brèche, Apostomos brûla la Torah et une idole fut dressée dans le Héikhal. La Michna réunit ces événements de différentes générations à une même date.',
  },
  tishah_beav_churban: {
    title: 'Ticha BéAv : les deux destructions et la présence éternelle',
    summary: 'Le neuf Av, nous pleurons les deux Batei Mikdach. ‘Hazal retracent l’incendie du Premier Temple depuis la fin du neuf jusqu’au dix et enseignent que quiconque porte le deuil de Jérusalem méritera de contempler sa joie.',
  },
  tzom_gedalyah_remnant: {
    title: 'Tsom Guédalya (3 Tichri) : le reste et le retour',
    summary: 'Guédalya ben A’hikam exhorta le reste demeuré dans le pays à récolter le vin, les fruits d’été et l’huile. Après son assassinat à Mitspa, la crainte poussa le peuple en Égypte. Des générations plus tard, les exilés de retour se rassemblèrent à Jérusalem et rétablirent le Tamid.',
  },
  tzidkiyahu_escape_cave: {
    title: 'Grotte de Tsidkiyahou et Porte entre les deux murailles',
    summary: 'Dans la nuit du neuf Tammouz (vers 586 av. n. è.), après la brèche dans la muraille, le roi Tsidkiyahou et ses hommes fuirent par Chaar Bein Ha’Homotayim, la Porte entre les deux murailles près du Jardin du Roi (à côté du bassin de Siloé), vers la Arava. Rachi sur Mélakhim II 25:4 explique qu’une grotte souterraine reliait la maison de Tsidkiyahou aux plaines de Jéricho, et qu’Hachem envoya un cerf courir au-dessus de la grotte afin que les soldats babyloniens le poursuivent jusqu’à sa sortie au moment où le roi émergeait. Cette tradition du Premier Temple (vers 586 av. n. è., vers Jéricho) se distingue du tunnel hydraulique de ‘Hizkiyahou (vers 701 av. n. è.). Contexte archéologique : la carrière située sous le nord de la Vieille Ville, surnommée « Grotte de Sédécias », témoigne de plusieurs périodes d’extraction (Premier Temple, Second Temple / époque hérodienne et périodes ultérieures) et constitue un site distinct.',
    reconciliation: 'Le Tanakh mentionne explicitement la Porte entre les deux murailles près du Jardin du Roi et les plaines de Jéricho ; Rachi sur Mélakhim II 25:4 transmet la tradition de la grotte et du cerf sans décrire l’aspect intérieur de la grotte. Tant l’intérieur calcaire sec de la scène 3 que le tracé souterrain en vue rayons X sont des reconstitutions 3D illustratives, séparées du tunnel de ‘Hizkiyahou et de la carrière multi-époques du nord (contexte archéologique).',
  },
  adar_shulchanim: {
    title: 'Les tables d’Adar · le demi-chékel',
    summary: 'Le premier Adar retentit l’appel pour le demi-chékel, qui finance les offrandes communautaires. Le quinze, les changeurs installent leurs tables dans les villes, et le vingt-cinq dans le Mikdach. Dans le Mikdach, celui qui a besoin de libations paie l’officier des jetons (‘Hossamoth) et reçoit sa libation en échange du jeton.',
    reconciliation: 'La Michna ne précise pas où se trouvaient les tables dans le Mikdach ; le modèle ne les place donc pas.',
  },
  thirteen_parochos: {
    title: 'Les treize Parokhoth du Second Temple',
    dimension: '82 jeunes filles · 72 brins · 2 rideaux neufs par an',
    summary: 'Sur treize rideaux, sept étaient aux portes, un au Oulam, un au Hékhal, deux devant le Devir et deux en haut. Quatre-vingt-deux jeunes filles tissaient le rideau épais d’un téfa’h (Chekalim 8:5).',
    reconciliation: 'Yoma 54a dénombre les treize rideaux. Chekalim 8:5 décrit le tissage.',
  },
  pinchas_96_niches: {
    title: 'Quatre-vingt-seize niches à vêtements · chambre de Pina’has',
    dimension: '4 rangées de vêtements × 24 colonnes de gardes = 96 niches',
    summary: 'Dans la chambre de Pina’has HaMalbich, les noms hébreux des 24 gardes sacerdotales surmontent les colonnes. Quatre inscriptions indiquent les vêtements pliés de chaque rangée, de bas en haut — מכנסים (braies), כתונת (tunique), אבנט (ceinture) et מגבעת (coiffe). La maquette réserve un coffre fermé à clé aux vêtements d’or du Kohen Gadol.',
    reconciliation: 'Les 96 niches organisent les vêtements de lin des prêtres ordinaires par Michmar et par pièce ; les dimensions exactes de la salle et la hauteur des étagères ne sont pas indiquées dans les sources.',
  },
  shemen_hamishchah: {
    title: 'Chémen HaMich’ha et l’Argaz des Philistins',
    dimension: '500 Mor · 500 Kinamon · 250 Kné Bossem · 500 Kida · 1 Hin d’huile',
    summary: 'Moché composa l’huile d’onction (Chémen HaMich’ha) avec 500 chékels de Mor, 500 de Kinamon (divisés en deux moitiés), 250 de Kné Bossem et 500 de Kida, macérés et bouillis dans un Hin (12 log) d’huile d’olive pure. Par miracle, la fiole entière demeura intacte pour les générations futures et fut ensuite dissimulée avec l’Arche. Le Kohen Gadol était oint en forme de chi entre les sourcils et sur les paupières ; un roi davidique était oint en couronne autour de la tête près d’une source. Les objets d’or envoyés dans le coffret des Philistins (Argaz) furent déposés à côté de l’Arche dans le Dvir.',
  },
  lo_taasun_iti: {
    title: 'Lo Ta’assoun Iti · interdiction des répliques exactes du Sanctuaire',
    summary: 'Le Rambam statue qu’il est interdit de construire un bâtiment physique reproduisant la structure exacte du Héikhal, une exèdre conforme à l’Oulam, un parvis conforme à l’Azara, une table conforme au Choul’han ou une Ménora à sept branches conforme à celle du Temple. Cette interdiction souligne la distinction halakhique entre une construction matérielle en trois dimensions et un modèle numérique virtuel destiné strictement à l’étude de la Torah, qui ne crée aucune réplique consacrée.',
    reconciliation: 'Cette notice constitue une mise au point halakhique fondamentale pour l’outil d’étude 3D : observer une géométrie numérique sur un écran à des fins d’enseignement de la Torah diffère essentiellement d’ériger un édifice matériel ou de fondre une Ménora physique à sept branches.',
  },
  ten_laws_jerusalem: {
    title: 'Les dix lois particulières de Jérusalem',
    dimension: '10 règles halakhiques propres · Beith HaBé’hira 7:14',
    summary: 'Au-delà de son statut de ville fortifiée (Ma’hané Israël), Jérusalem bénéficie de dix sauvegardes halakhiques particulières protégeant sa sainteté, sa pureté et l’accueil des pèlerins : aucun défunt ne peut y passer la nuit, on n’y transporte pas d’ossements, aucune maison n’y est cédée définitivement en propriété privée, un Guer Tochav ne s’y établit pas, aucune tombe n’y demeure hormis celles de la maison de David et de ‘Houlda, on n’y plante ni jardins ni vergers sauf le Jardin des Roses (Guinat Véradim), on n’y tient ni fumiers, ni fours à chaux, ni volailles, et aucun balcon ni saillie ne surplombe la voie publique.',
    reconciliation: 'Le modèle 3D représente Jérusalem avec des jardins et des terrasses maintenus hors de ces interdictions là où les sources restent silencieuses, et trace les limites de la ville de façon approximative à simple titre d’orientation.',
  },
  mora_mikdash_laws: {
    title: 'Mora Mikdach et révérence après la destruction',
    summary: 'La révérence envers le Temple est la crainte de Celui qui en ordonna la sainteté, et elle perdure même après la destruction (Beith HaBé’hira 7:7). On ne monte sur le Mont que pour une mitsva — jamais avec un bâton, des chaussures, une ceinture à bourse, des pièces nouées dans le vêtement, les pieds poussiéreux, en crachant ni en prenant un raccourci (kapandaria). En partant, on recule lentement en s’inclinant de côté afin de ne pas tourner le dos au Sanctuaire, en s’éloignant de la porte orientale plutôt que de se tourner négligemment vers l’ouest. Même ceux qui observent de loin (Tsofim) manifestent de la révérence pour le site.',
  },
  building_mikdash_laws: {
    title: 'Lois de la construction du Beith HaMikdach',
    summary: 'Le commandement positif d’édifier une Maison permanente progresse historiquement de Guilgal (14 ans) à Chilo (369), puis Nov et Guivon (57), et enfin Jérusalem. Le Rambam interdit tout arbre ou poutre de bois en saillie dans l’Azara (hormis l’estrade temporaire en bois de Hakhel), impose des travaux de jour uniquement (aucune construction la nuit, à Chabbath ou à Yom Tov), statue que l’étude de la Torah par les écoliers n’est jamais interrompue même pour rebâtir le Mikdach (ein mévatlin tinokoth chel beith raban), et interdit de démonter toute pierre consacrée sans intention de la rebâtir.',
  },
  kedushah_rishonah_eternal: {
    title: 'Sainteté éternelle · Kédoucha Richona contre le Raavad',
    summary: 'Le Rambam statue que la sanctification par Chélomo du Mont du Temple, de l’Azara et de Jérusalem les consacra à la fois pour son époque et pour l’éternité — car la Chékhina ne quitte jamais ce lieu. C’est pourquoi cette sainteté subsiste même dans la ruine et les sacrifices peuvent être offerts à l’emplacement exact de l’autel sans rebâtir les murs. Le Raavad s’y oppose vivement dans sa Hassaga, soutenant que la sainteté initiale cessa à la destruction et fut renouvelée par Ezra, bien que tous s’accordent sur la révérence pratique due au site aujourd’hui.',
    reconciliation: 'Le modèle met en relief le statut éternel de Har HaBayith et de l’Azara dans les notes des zones de Kédoucha, tout en présentant la Hassaga classique du Raavad aux côtés de la décision du Rambam.',
  },
  devir_repair_hierarchy: {
    title: 'Hiérarchie en cinq niveaux pour réparer le Kodesh HaKodachim',
    summary: 'Puisque seul le Kohen Gadol peut entrer dans le Kodesh HaKodachim pour le service de Yom Kippour, les réparations obéissent à une stricte hiérarchie de repli en cinq niveaux : d’abord des Kohanim purs sans défaut physique ; si aucun ne peut exécuter le travail, des Kohanim purs porteurs d’un défaut ; puis des Kohanim impurs ; ensuite des Léviim ; enfin des Israélites. Chaque fois que possible, les ouvriers sont descendus depuis la chambre supérieure (Aliya) à l’intérieur de caisses closes à trois parois (Tévoth) par des trappes de plafond, afin que leur regard ne se porte que sur l’endroit exact à réparer et jamais sur les murs intérieurs.',
  },
  fifteen_memunim: {
    title: 'Les quinze officiers permanents du Temple (Mémounim)',
    dimension: '15 fonctions permanentes · Klei HaMikdach 7:1–20',
    summary: 'Le Rambam énumère quinze officiers permanents qui dirigeaient l’organisation quotidienne du Second Temple : Guévini le héraut (appel au service de l’aube), Ben Guévar (verrouillage des portes), Ich Har HaBayith (inspecteur nocturne muni de torches), Ben Arza et Hougros (maîtres des cymbales et du chant), l’officier des trompettes, l’officier des tirages au sort (Pioussoth), Péta’hya (offrandes d’oiseaux et soixante-dix langues), Yo’hanan (jetons de libation datés / ‘Hossamoth), A’hiya (fournitures de libation à prix garanti), Ben A’hiya (médecin soignant les Kohanim pieds nus), Né’hounia (foreur de citernes), Ben Bébaï (mèches de la Ménora), l’intendant de la Parokheth, Pina’has (vêtements) et le boulanger des ‘Havitin.',
  },
  mishmaros_hierarchy: {
    title: 'Les 24 Michmaroth, Batei Avoth et la hiérarchie sacerdotale en 8 niveaux',
    dimension: '24 gardes hebdomadaires · 6 à 7 Batei Avoth par garde · 8 rangs sacerdotaux',
    summary: 'Le roi David et Chmouel répartirent les Kohanim en 24 gardes hebdomadaires (Michmaroth), chacune tournant chaque jour entre ses maisons familiales (Batei Avoth) et toutes se réunissant lors des trois fêtes de pèlerinage. Au-dessus d’elles se tenait une hiérarchie administrative en huit degrés : Kohen Gadol, Machoua’h Mil’hama (oint pour la guerre), Sgan (adjoint), deux Katholikim (trésoriers généraux), sept Amarkalim (détenteurs des sept clés de l’Azara ouvrant les portes ensemble), trois Guizbarim (sous-trésoriers), Roch Michmar et Roch Beith Av. Le Rambam distingue le Kohen Gadol oint d’huile (Machoua’h) de celui élevé uniquement par le port des huit vêtements (Méroubé Bégadim), et codifie la succession héréditaire lorsqu’elle est apte.',
  },
  maamados_delegations: {
    title: 'Les vingt-quatre délégations laïques nationales (Ma’amadoth)',
    dimension: '24 délégations laïques · jeûnes lun–jeu · Ma’assé Béréchith · trompettes et Arche de jeûne',
    summary: 'Parce que l’offrande d’un homme ne peut être présentée s’il ne se tient pas près d’elle, les prophètes instituèrent 24 délégations laïques nationales (Ma’amadoth) correspondant aux 24 gardes de Kohanim et de Léviim. Leurs représentants se tenaient dans l’Azara pendant le service tandis que les habitants de leur ville se réunissaient dans les synagogues locales : ils jeûnaient du lundi au jeudi (épargnant le vendredi par honneur du Chabbath et le dimanche par faiblesse au sortir de Chabbath), lisaient la section quotidienne de Ma’assé Béréchith (Béréchith 1), récitaient quatre prières quotidiennes incluant Né’ila, et s’abstenaient de se couper les cheveux et de laver leurs vêtements durant leur semaine. Les chapitres 6:9–10 relient ces rotations aux familles apportant l’offrande de bois (Korban HaÉtsim). Les jours de jeûne communautaire décrétés en période de sécheresse ou de détresse, le peuple sortait l’Arche en bois sur la place publique, déposait de la cendre sur l’Arche et sur la tête du Nassi et de l’Av Beith Din, récitait six bénédictions supplémentaires répondant « Mi ché’ana », et faisait retentir le miroir acoustique de Roch Hachana : deux longues trompettes d’argent au centre flanquées de cornes de bélier recourbées (chofaroth) sur les côtés (Michna Roch Hachana 3:4 ; Michna Taanith 2:1–5).',
  },
  kohen_gadol_special_laws: {
    title: 'Lois particulières du Kohen Gadol',
    summary: 'Un Kohen Gadol doit surpasser ses frères en quatre qualités (force, sagesse, beauté et richesse — doté par la communauté si nécessaire), se retirer dans Lichkath Parhédrin sept jours avant Yom Kippour, et observer des règles de deuil uniques : il peut encore officier en état d’Onen (bien qu’il ne mange pas la chair de l’offrande) et ne déchire son vêtement qu’au bas de l’ourlet plutôt qu’à l’encolure. Il doit épouser une vierge (jamais une veuve), est dispensé des témoignages ordinaires et ne témoigne que pour un roi devant le Grand Sanhédrin des 71 ; il est accompagné du Sgan qui soulève la Parokheth au tintement de ses clochettes (5:11), et apporte chaque jour l’offrande sur plaque Min’hath ‘Hinoukh / ‘Havitin, moitié à l’aube et moitié au crépuscule (5:16).',
  },
  leviim_roles_training: {
    title: 'Formation des Léviim, voix/âge et répartition des rôles',
    dimension: 'Apprentissage de 25 à 30 ans · minimum 12 chantres · stricte séparation des rôles',
    summary: 'Dans la Maison permanente, les Léviim accomplissaient cinq ans d’apprentissage, de vingt-cinq à trente ans, avant de se tenir sur le Doukhan. Contrairement au Michkan du désert où l’âge de cinquante ans mettait fin au port des poutres, dans le Beith HaMikdach un chantre n’est disqualifié que lorsque sa voix se brise — il sert alors comme portier. Le chant vocal constitue le service essentiel (ikar chira bépè), accompagné d’instruments à cordes et à percussion. Des barrières strictes empêchent un chantre d’occuper le poste d’un portier ou inversement, et un Kohen ne peut jamais accomplir les fonctions d’un Lévi ni un Lévi les rites sacerdotaux.',
  },
  klei_shareis_ketores_aron: {
    title: 'Klei Charèth, halakhoth de la Kétoreth et transport de l’Aron',
    summary: 'Les ustensiles du service (Klei Charèth) sont consacrés par leur tout premier usage (avodassan mé’hanakhtan) ; par grandeur (ein aniouth bimkom achirouth), les récipients d’or ou d’argent percés ou fissurés sont fondus et refondus plutôt que réparés (Klei HaMikdach 1:14), tandis que les couteaux d’abattage usés sont déposés en Guéniza. Le trop-plein débordant des bords des mesures (biroutsei middoth, 1:19) est consacré pour les mesures de liquide (ointes dedans et dehors), mais non consacré pour les mesures de sec (ointes uniquement à l’intérieur). Pour la Kétoreth, on compose chaque année une réserve complète de 368 manè ; deux fois par an on la pile à nouveau pour raviver son parfum ; à Yom Kippour, trois manè supplémentaires sont moulus ultra-fins ; et le Kohen Gadol en remplit ses paumes jointes à l’aide de la coupe Kipath HaYardèn. La composer pour un parfum privé est interdit. Enfin, l’Aron doit toujours être porté sur les épaules des prêtres — jamais sur un chariot — ses barres restant engagées en permanence (lo yassourou).',
  },
  bigdei_kehunah_maintenance: {
    title: 'Entretien des Bigdei Kéhouna, Guéniza, ordre d’habillage et ‘Hatsitsa',
    summary: 'Les vêtements sacerdotaux doivent être ajustés exactement — sans traîner par terre ni remonter au-dessus des chevilles — et ne sont pas lavés à la manière ordinaire lorsqu’ils sont trop usés. Les braies et tuniques de lin usées des Kohanim ordinaires sont effilées en mèches pour la Ménora et les lampadaires de Sim’hath Beith HaChoéva, tandis que les vêtements de lin blanc du Kohen Gadol à Yom Kippour (Péloussin le matin valant 18 manè, Hindouin l’après-midi valant 12 — soit 30 manè au total) sont définitivement cachés (Guéniza) et jamais reportés. Officier en manquant d’un vêtement (Mé’houssar Bégadim), en ajoutant un vêtement surnuméraire (Yitour Bégadim) ou avec toute substance faisant écran (‘Hatsitsa) entre la peau et le vêtement ou entre le pied et le dallage invalide le service.',
  },
  urim_vetumim_protocol: {
    title: 'Protocole de consultation des Ourim véToumim et les 72/50 lettres',
    summary: 'Les douze pierres du Chochen portaient les noms des douze tribus, ceux des trois Patriarches et des mots complétant tout l’alphabet hébraïque — « Chivtei Yéchouroun » (72 lettres gravées, six par pierre, selon Bavli Yoma 73b) ou « Chivtei Yah » (selon le Rambam, Hilkhoth Klei HaMikdach 9:7) — tandis que les deux pierres d’épaule Choham de l’Éfod portaient 50 lettres (25 sur chacune). Pour consulter Hachem par les Ourim véToumim, le Kohen Gadol revêtait ses huit vêtements et se tenait face à l’Aron ; le roi, le Beith Din (Sanhédrin) ou une personne requise par la communauté se tenait derrière lui et posait sa question à voix basse (ni à haute voix ni seulement en pensée). Une seule question était posée à la fois. La réponse apparaissait par des lettres précises des pierres du Chochen — ressortant en relief (boltoth) ou s’assemblant (mitstarefoth) selon Yoma 73b, ou brillant intensément selon le Ramban — réunies grâce à l’inspiration d’En-haut.',
  },
  jerusalem_expansion_rite: {
    title: 'Agrandissement cérémoniel de Jérusalem et de l’Azara',
    summary: 'Ni les limites consacrées de Jérusalem ni le périmètre de l’Azara ne peuvent être étendus sans une cérémonie nationale solennelle réunissant : un roi, un prophète, les Ourim véToumim, le Grand Sanhédrin des 71 et le chant des Léviim avec harpes, lyres et cymbales entonnant Téhilim 30 (« Aromimkha Hachem ki dilitani ») à chaque angle. Agrandir Jérusalem exige deux pains levés de Toda portés devant le tribunal (Beith HaBé’hira 6:12 ; le prophète détermine lequel est consommé et lequel est brûlé), tandis qu’agrandir l’Azara requiert les restes d’une offrande de Min’ha (chéyarei min’ha, 6:13). Seul le terrain consacré par ce rite complet acquiert le statut halakhique de la ville ou du parvis.',
  },
  helene_nivreshes: {
    title: 'Luminaire en or de la reine Hélène',
    summary: 'Au-dessus de la porte du Hékhal, le reflet de l’aurore annonçait l’heure du Chéma du matin (Yoma 3:10, 37a–b). Forme reconstituée.',
  },
  shlomo_dedication: {
    title: 'Estrade de Chlomo et abri du Chabbat',
    summary: 'Lors de la dédicace, Chlomo pria sur une estrade de bronze de 5×5×3 coudées (II Chroniques 6:13). L’abri du Chabbat, plus tardif, figure ici pour l’étude.',
  },
  shlomo_gold_work: {
    title: 'Arbres d’or de Chlomo',
    summary: 'Les arbres fruitiers en or (Yoma 21b et 39b), les pierres précieuses et l’or de Parvayim sont une évocation artistique.',
  },
  herodian_retaining_enclosure: {
    title: 'Enceinte d’Hérode · contexte archéologique',
    summary: 'Le filet bleu et or signale les 500×500 coudées pour l’étude. Les portes de Barclay et Warren et le retrait des assises relèvent du contexte archéologique de niveau A.',
    dimension: 'Enceinte d’environ 488×280 m · carré sacré de 500×500 coudées',
    subDetails: [
      { label: 'Limite des 500×500 coudées', dimension: '240×240 m avec repères aux angles' },
      { label: 'Correspondance avec les vestiges actuels', dimension: 'Mur occidental et portes de Houlda' },
    ],
    reconciliation: 'La ligne de couleur illustre la mesure de Midoth 2:1.',
  },
  amaltraos_klonsaos: {
    title: 'Linteaux et étais du Oulam',
    summary: 'Les cinq linteaux sont en chêne mila (Midoth 3:7) et les étais en cèdre (3:8).',
    dimension: 'Cinq linteaux de 22 à 30 coudées',
    reconciliation: 'Chaque linteau dépasse le précédent d’une coudée de chaque côté. La longueur est adaptée à la largeur de la porte.',
  },
  shushan_amah_rods: {
    title: 'Deux étalons de l’amah au-dessus de Chaar Chouchan',
    dimension: 'Nord-est 24½ · sud-est 25 doigts',
    summary: 'Les artisans recevaient selon la petite coudée et rendaient selon la grande pour éviter la méïla (Kélim 17:9). Au nord-est, 24½ doigts pour l’or et l’argent. Au sud-est, 25 pour le bâtiment (Pessa’him 86a).',
  },
  silver_kevesh_table: {
    title: 'Table d’argent des ustensiles à l’ouest du Kévech et les 13 tables',
    dimension: '13 tables du Temple au total · 8 en marbre, 2 dans l’Oulam, 2 près du Kévech, 1 Choul’han d’or',
    summary: 'La Michna Chékalim dénombre treize tables permanentes dans le Second Temple : huit tables de marbre dans Beith HaMitba’haïm pour rincer la chair sacrificielle, deux à l’ouest du Kévech méridional (l’une de marbre pour les membres offerts et l’autre d’argent pour les ustensiles d’or et d’argent du service, Klei Charèth), deux dans l’Oulam (l’une de marbre pour le Lé’hem HaPanim entrant et l’autre d’or pour les pains sortants), ainsi que l’unique Choul’han d’or intérieur dans le Héikhal.',
  },
  yechezkel_altar_tiers: {
    title: 'Degrés de l’autel prophétique d’Ézéchiel 43:13–17',
    dimension: '‘Héik HaArèts · Azara Kétana · Azara Guédola · Harel · Ariel (24 × 24)',
    summary: 'Ézéchiel mesure degré par degré le futur autel extérieur depuis le sol : la base ‘Héik HaArèts (une coudée de haut sur une de large), Azara Kétana (deux coudées de haut avec un retrait d’une coudée), Azara Guédola (quatre coudées de haut avec un retrait d’une coudée), Harel (quatre coudées de haut) et le foyer supérieur Ariel mesurant 12 × 12 coudées par quadrant — ce qui donne un foyer carré de 24 × 24 coudées couronné de quatre cornes d’une coudée.',
  },
  mishkan_kerashim_taper: {
    title: 'Kérachim du Michkan · épaisseur uniforme contre effilée',
    dimension: '10 coudées de haut × 1½ de large × 1 coudée à la base (uniforme contre effilée à 1 ètsba)',
    summary: 'Chabbath 98b rapporte une controverse sur les quarante-huit planches d’acacia recouvertes d’or (Kérachim) du Michkan. Selon Rabbi Yéhouda, chaque planche avait une coudée d’épaisseur à la base et s’amincissait jusqu’à un doigt (ètsba) au sommet. Selon Rabbi Né’hemia, elle gardait une coudée d’épaisseur de bas en haut, et Rachi explique les versets de cette façon. La Guémara y dit que la barre centrale (Béria’h HaTikhon) tenait par miracle. Le Rachbam donne aussi une lecture littérale : trois barres centrales, une le long de chaque paroi.',
  },
  mishkan_tent_roof: {
    title: 'Toit du Michkan · poil de chèvre sur le lin ou un téfa’h au-dessus',
    dimension: 'Yérioth intérieures 28 × 4 · poil de chèvre 30 × 4 · peaux de bélier et de Ta’hach',
    summary: 'Le toit du Michkan était plat. Les dix tentures de lin reposaient sur le haut des planches, les tentures en poil de chèvre par-dessus, puis les peaux de bélier teintes en rouge et les peaux de Ta’hach. Rachi calcule comment les tentures couvrent la largeur de dix coudées et retombent sur les côtés. Le Netsiv décrit lui aussi un toit plat, mais pour lui le poil de chèvre formait une tente à part entière et non une couverture posée sur le lin. Comme une tente ne mesure jamais moins d’un téfa’h, il propose des perches larges d’un téfa’h entre les deux couches.',
  },
  aron_badim_orientation: {
    title: 'Barres de portage de l’Aron (Badim) · grands côtés contre petits côtés',
    dimension: '2½ × 1½ coudées · Rachi (extrémités de 1½ coudée) contre Ramban (côtés de 2½ coudées)',
    summary: 'Les commentateurs classiques débattent de la face de l’Aron portant les anneaux et les barres d’or permanentes (Badim) : Rachi (citant Ména’hoth 98b) les place sur les deux petits côtés de 1½ coudée (laissant 2½ coudées entre les barres), tandis que le Ramban les place sur les deux grands côtés de 2½ coudées. Tossefoth et le Rachbam harmonisent la géométrie des barres avec leur orientation est-ouest pressant la Parokheth et avec les ailes des Kérouvim de dix coudées de Chélomo couvrant les 20 coudées du Dvir.',
  },
  rishon_ulam_120: {
    title: 'Oulam du Premier Temple · façade de 30 coudées contre tour de 120 coudées',
    dimension: '20 de large × 10 de profondeur × 30 ou 120 coudées de haut · Yakhin et Boaz · 10 Mékhonoth',
    summary: 'Mélakhim I donne au Sanctuaire de Chélomo une hauteur de trente coudées sans préciser séparément la hauteur de l’Oulam, tandis que Divrei HaYamim II 3:4 décrit l’Oulam s’élevant à cent vingt coudées — une monumentale façade en tour. Le Radak, le Ralbag, les Metsoudoth et Abarbanel analysent cet écart aux côtés de l’ensemble architectural salomonien : les piliers de bronze Yakhin et Boaz, les dix socles à roues Mékhonoth, les trois niveaux en retrait du Yatsia et les fenêtres évasées vers l’extérieur (Chkoufim Atoumim).',
  },
  thirteen_azarah_gates: {
    title: '7 contre 13 portes de l’Azara et 13 prosternations, chofaroth et tables',
    dimension: '7 portes standard (Middoth 1:4–5) contre 13 portes, prosternations, chofaroth et tables',
    summary: 'Midoth 2:3 relie les treize prosternations aux brèches réparées du Soreg. En 2:6, Abba Yossé ben ‘Hanan les relie aux treize portes, dont les deux guichets de Nikanor.',
  },
  parah_beis_haeven: {
    title: 'Quarantaine de Lichkath Beith HaÉven et enfants montant des bœufs vers le Chiloa’h',
    dimension: 'Isolement de 7 jours avant la Para · vases de pierre portés sur des bœufs · chaussée à double arche',
    summary: 'Afin de garantir une pureté rituelle absolue pour la combustion de la Para Adouma, le Kohen officiant était isolé sept jours auparavant dans Lichkath Beith HaÉven. Des enfants purs, élevés dès leur naissance dans des cours closes bâties sur la roche au-dessus de cavités vides, montaient des bœufs portant de lourdes jarres de pierre vers la source du Chiloa’h afin qu’aucune impureté funéraire dissimulée ne puisse les atteindre ni affecter leurs récipients — puis revenaient par la chaussée à double arche vers Har HaMich’ha.',
  },
  kaftor_vaferach_har_habayis: {
    title: 'Kaftor VaFéra’h · topographie de Har HaBayith et Even HaChtiya au XIVe siècle',
    dimension: 'Relevé oculaire du XIVe siècle · limites de Jérusalem et de Har HaBayith',
    summary: 'Rabbi Ichthori HaPar’hi (Kaftor VaFéra’h), pionnier du XIVe siècle qui consacra sept années à parcourir Erets Israël, documente la topographie exacte de Har HaBayith, les murs de soutènement périphériques subsistants, l’emplacement de l’Even HaChtiya et les limites halakhiques de Jérusalem. Le Radbaz (II:691) écrit que la pierre sous la coupole est l’Even HaChtiya et mesure l’Azara à partir d’elle.',
  },
  chinuch_mikdash_mitzvos: {
    title: 'Architecture des 613 mitsvoth du Beith HaMikdach',
    dimension: 'Sèfer Ha’Hinoukh #95–109, #132, #254, #388 · Sémag positif #163–175',
    summary: 'Les énumérations médiévales classiques des mitsvoth organisent l’ensemble du Sanctuaire en commandements vivants : bâtir la Maison, la révérer (Mora Mikdach), garder l’enceinte, façonner les ustensiles sacrés et les trois couronnes d’or (Zer Zahav), allumer la Ménora, disposer le Lé’hem HaPanim, entretenir le feu perpétuel et transporter convenablement l’Aron. Le Sèfer Ha’Hinoukh, le Sémag, Rabbeinou Ba’hya, le Sforno et le Ba’al HaTourim éclairent la portée spirituelle de chaque commandement architectural.',
  },
  shalosh_regalim_reiyah: {
    title: 'Chaloch Régalim · Réiya, ‘Haguiga et présentation du Choul’han',
    dimension: 'Pessa’h, Chavouoth et Soukkoth · Olath Réiya (1 ma’a), Chalmei ‘Haguiga (2 ma’oth) et Sim’ha',
    summary: 'Trois fois par an — à Pessa’h, Chavouoth et Soukkoth — Israël montait à Jérusalem pour paraître devant Hachem dans l’Azara, apportant l’Olath Réiya (au moins une ma’a d’argent selon Beith Hillel), les Chalmei ‘Haguiga (au moins deux ma’oth d’argent) et les Chalmei Sim’ha afin que nul ne se présente les mains vides. Lors des fêtes de pèlerinage, les vingt-quatre gardes sacerdotales partageaient à parts égales les offrandes festives et le Lé’hem HaPanim, et les Kohanim élevaient le Choul’han d’or portant le Lé’hem HaPanim miraculeusement chaud devant les pèlerins rassemblés en proclamant : « Ré’ou ‘hibatkhem lifnei HaMakom ! » (« Voyez combien vous êtes aimés devant l’Omniprésent : lorsqu’on le retire, il est aussi chaud que lorsqu’on l’a disposé ! » ; Bavli ‘Haguiga 26b ; Yoma 54a rapporte aussi que l’on repliait la Parokheth pour montrer les Kérouvim enlacés).',
  },
  pesach_sheni_rite: {
    title: 'Pessa’h Chéni · le quatorze Iyar',
    dimension: '14 Iyar après-midi · 1 seule nuit · ‘hamets permis à la maison · Hallel à l’offrande, non au repas',
    summary: 'Lorsque des hommes devenus impurs au contact d’un mort s’écrièrent devant Moché et Aharon : « Lama nigara ! » (« Pourquoi serions-nous privés d’apporter l’offrande d’Hachem en son temps ? »), la Torah révéla la mitsva de Pessa’h Chéni le quatorze Iyar pour quiconque était impur ou se trouvait en chemin lointain le 14 Nissan. Contrairement à Pessa’h Richon, Pessa’h Chéni ne dure qu’une seule nuit, n’exige aucune ‘Haguiga, autorise la présence conjointe de ‘hamets et de matsa dans la maison, et omet le Hallel lors du repas nocturne — tandis que Pessa’h Richon et Pessa’h Chéni exigent tous deux le Hallel durant leur offrande de l’après-midi dans l’Azara (Michna Pessa’him 9:3 ; Bavli Pessa’him 95b).',
  },
  shemini_atzeres_musaf: {
    title: 'Chémini Atséreth · le taureau unique et les prières pour la pluie d’hiver',
    dimension: '22 Tichri · 1 taureau, 1 bélier, 7 agneaux · PaZaR KéChéV · Payis des 24 gardes · Machiv HaRoua’h',
    summary: 'Chémini Atséreth constitue une fête autonome (réguel bifnei atsmo), résumée par le mnémonique PaZaR KéChéV (tirage au sort Payis, bénédiction Zéman Chéhé’héyanou, Réguel indépendant, Korban propre, Chira lévitique distincte et Bérakha). Au lieu des soixante-dix taureaux offerts en nombre décroissant durant les sept jours de Soukkoth pour les soixante-dix nations, Chémini Atséreth n’offre qu’un seul taureau, un bélier et sept agneaux — tel un roi retenant ses enfants bien-aimés pour un jour supplémentaire de banquet intime (Bavli Soukka 55b). Les vingt-quatre gardes sacerdotales tirent ensemble au sort (Payis) cet unique taureau, et à l’office de Moussaf Israël commence à proclamer Guévourouth Guéchamim (« Celui qui fait souffler le vent et tomber la pluie »).',
  },
  taharas_hametzora_rite: {
    title: 'Taharath HaMétsora · purification en huit jours et Chaar Nikanor',
    dimension: 'Jour 1 deux oiseaux, cèdre, hysope et cramoisi · Jour 7 rasage et mikvé · Jour 8 Acham, Log Chémen et Béhonoth à Chaar Nikanor',
    summary: 'Lorsque l’affection d’un Métsora guérissait, la Torah prescrivait une purification en huit jours culminant au seuil oriental du Temple. Le 1er jour, hors de la ville, un Kohen abattait l’un des deux oiseaux purs vivants au-dessus d’un récipient en terre contenant de l’eau de source, trempait l’oiseau vivant avec du bois de cèdre, de l’hysope et de la laine cramoisie dans le mélange de sang et d’eau, aspergeait sept fois le Métsora puis relâchait l’oiseau vivant vers la campagne ; suivaient le rasage intégral, le lavage des vêtements et l’immersion (Vayikra 14:1–9 ; Michna Négaïm 14:1–2). Après être demeuré sept jours hors de sa tente, il se rasait et s’immergeait à nouveau le 7e jour ; le 8e jour, il s’immergeait dans le mikvé de Lichkath HaMétsoraïm dans l’angle nord-ouest de l’Ezrat Nachim (Michna Middoth 2:5) et se présentait à Chaar Nikanor — dont le seuil ne reçut pas la sainteté de l’Azara afin qu’un Mé’houssar Kapara puisse tendre les mains à l’intérieur pour la Sémikha, puis introduire sa tête, sa main droite et son pied droit dans la porte (Bavli Yoma 30b ; Sota 7a). Le Kohen appliquait le sang de l’Acham sur le lobe de l’oreille droite, le pouce droit et le gros orteil droit (Béhonoth) du Métsora, aspergeait sept fois de l’huile depuis sa paume gauche vers le Kodesh HaKodachim, appliquait de l’huile sur ces trois mêmes Béhonoth et déposait l’huile restante sur la tête du Métsora, achevant ainsi son expiation et le rendant à la sainteté (Michna Négaïm 14:8–10 ; Rambam, Hilkhoth Toum’ath Tsara’ath 11:1–10 et Mé’housrei Kapara 4:1–3).',
  },
  tiglachas_hanazir_rite: {
    title: 'Tigla’hath HaNazir · Lichkath HaNézirîm et offrandes finales',
    dimension: '‘Hatath, Ola et bélier Chélamim · 20 pains azymes · Lichkath HaNézirîm (SE de l’Ezrat Nachim) · chevelure sous le chaudron et Ténoufa conjointe',
    summary: 'Au terme de ses jours de Nézirouth accomplis en état de pureté, le Nazir se présentait au Beith HaMikdach avec trois offrandes animales — une agnelle d’un an en ‘Hatath, un agneau d’un an en Ola et un bélier en Chélamim — accompagnées d’une corbeille de vingt pains azymes (dix ‘Halloth mêlées d’huile et dix galettes Rékikin ointes d’huile) ainsi que leurs offrandes végétales et libations de vin (Bamidbar 6:13–20 ; Michna Ména’hoth 5:6, 7:2). Dans l’angle sud-est de l’Ezrat Nachim se trouvait Lichkath HaNézirîm, pièce sans toit où les Nézirîm cuisaient la viande de leurs Chélamim dans des chaudrons bouillants, rasaient leur chevelure consacrée, la trempaient dans le bouillon de la marmite (Bavli Nazir 45b ; Rambam, Hilkhoth Nézirouth 8:2) et la jetaient dans le feu brûlant sous le chaudron des Chélamim (Michna Middoth 2:5 ; Michna Nazir 6:8). Le Kohen prenait alors l’épaule droite cuite (Zéro’a Béchéla) du bélier avec une ‘Halla et un Rakik de la corbeille, les posait dans les paumes du Nazir et plaçait ses propres mains dessous pour exécuter le balancement conjoint (Ténoufa) devant Hachem — après quoi il était de nouveau permis au Nazir de boire du vin (Michna Nazir 6:7–9 ; Rambam, Hilkhoth Nézirouth 8:1–5).',
  },
  seder_hasotah_rite: {
    title: 'Sédèr HaSota · eau du Sanctuaire, terre et Chalom Bayith',
    dimension: 'Lichkath HaGazith et Chaar Nikanor · ½ log d’eau du Kiyor + terre du sol du Héikhal · 1/10 d’éfa de farine d’orge Min’hath Kénaoth · Chalom Bayith',
    summary: 'Pour rétablir la paix du foyer (Chalom Bayith) lorsqu’un avertissement légal formel suivi d’un isolement (Kinouï ouStira) laissait subsister un soupçon entre époux, la Torah institua la procédure de la Sota — rite extraordinaire dans lequel Hachem permit que Son propre Nom sacré fût effacé dans l’eau uniquement pour rétablir la paix entre un mari et sa femme (Bavli Chabbath 116a). La femme comparaissait d’abord devant le Grand Sanhédrin dans Lichkath HaGazith, qui l’exhortait avec douceur et gravité à dire la vérité avant que le Nom ne fût effacé, puis se tenait à Chaar Nikanor (Michna Sota 1:4–5). Un Kohen puisait un demi-log d’eau consacrée dans le Kiyor avec un récipient d’argile neuf, pénétrait dans le Héikhal pour soulever une dalle de marbre d’une coudée carrée à droite de l’entrée et prélever de la terre du sol du Sanctuaire, puis écrivait Parachath Sota sur un parchemin — recopiée au Second Temple sur la tablette d’or offerte par la reine Hélène d’Adiabène (Michna Yoma 3:10) — avant d’en dissoudre l’encre dans l’eau. Sa Min’hath Kénaoth de farine d’orge grossière (sans huile ni encens) était placée dans un panier en fibres de palmier (Kéfifa Mitsrith), balancée conjointement et approchée de l’angle sud-ouest de l’autel (Hagacha) ; si elle était innocentée, la Torah lui promettait bénédiction et descendance (Bamidbar 5:11–31 ; Michna Sota 1:4–3:5). Vers la fin du Second Temple, Rabban Yo’hanan ben Zakkaï interrompit ce rite lorsque les conditions de son efficacité cessèrent d’être réunies (Michna Sota 9:9 ; Rambam, Hilkhoth Sota 3:1–4:19).',
  },
  shekalim_terumas_halishkah: {
    title: 'Ma’hatsith HaChékel et Téroumath HaLichka · treize chofaroth et trois corbeilles',
    dimension: '1, 15 et 25 Adar · 13 troncs Chofaroth en forme de trompette · 3 Pérakim · trois corbeilles de 3 sé’a (Alef, Beith, Guimel)',
    summary: 'Chaque année, Israël accomplissait la mitsva de Ma’hatsith HaChékel — une rançon égale d’un demi-chékel versée par le riche comme par le pauvre — afin que chaque Juif possède une part égale dans les offrandes communautaires du Tamid et du Moussaf (Chémoth 30:11–16 ; en écho au roi Yéhoach et à Yéhoyada HaKohen plaçant un coffre percé près de l’autel dans le Premier Temple, Mélakhim II 12:10–17). Le 1er Adar, le tribunal proclamait la levée du chékel ; le 15 Adar, les changeurs ouvraient leurs tables dans les provinces ; et le 25 Adar, les tables étaient installées à l’intérieur même du Beith HaMikdach (Michna Chékalim 1:1, 1:3). Treize troncs en forme de trompette (Chofaroth) — étroits en haut et larges en bas pour empêcher le vol — se dressaient dans le Temple pour les chékels neufs et anciens, les offrandes d’oiseaux (kinnim), les jeunes colombes, le bois, l’encens, l’or de la Kaporèth et six coffres d’offrandes volontaires communautaires (Michna Chékalim 6:5). À trois saisons fixes (Pérakim) — quinze jours avant Pessa’h, Chavouoth et Soukkoth (Pras HaPessa’h, Pras HaAtséreth, Pras Ha’Hag) — un Kohen accomplissait Téroumath HaLichka : il entrait dans la chambre du trésor pieds nus, dans des vêtements dépourvus de revers, de poches, de chaussures et de téfilines afin de demeurer au-dessus de tout soupçon, remplissait trois corbeilles de trois sé’a marquées Alef, Beith et Guimel, et recouvrait les pièces restantes de nattes de cuir katablia (Michna Chékalim 3:1–4 ; Rambam, Hilkhoth Chékalim 1:9, 2:1–10).',
  },
  sacred_craftsmen_avtinas_garmu: {
    title: 'Artisans sacrés · Beith Avtinas, Beith Garmou et Lichkath Ossei ‘Havitin',
    dimension: '368 manè (11 Sammanim) · Kétoreth de Beith Avtinas · 3 moules Défous de Beith Garmou · 12 galettes ‘Havitin quotidiennes',
    summary: 'Trois corps de métier sacerdotaux spécialisés assuraient l’encens quotidien, le pain hebdomadaire de proposition et l’offrande sur plaque du Grand Prêtre au Beith HaMikdach (Chémoth 30:34–38 ; Vayikra 6:12–16, 24:5–9). Beith Avtinas maîtrisait Pitoum HaKétoreth, composant chaque année 368 manè des onze épices (Sammanim) — 365 pour les jours de l’année solaire plus trois manè supplémentaires moulus ultra-fins pour Yom Kippour — tout en pilant en rythme à l’appel « Hadèk heitév, heitév hadèk » (« Pile très finement, finement pile »), car la voix profite aux épices (Bavli Kérithoth 6a–b). Beith Garmou cuisait les douze pains hebdomadaires du Lé’hem HaPanim à l’aide de trois moules Défous spécialisés — un moule en fer pour façonner, un moule en fer pour cuire et un moule en or pour refroidir — afin que les pains en U sortent intacts sans se briser (Michna Ména’hoth 11:1–5 ; Bavli Ména’hoth 94a–b). Près de Chaar Nikanor se trouvait Lichkath Ossei ‘Havitin, où l’on préparait les douze galettes quotidiennes de la Min’hath ‘Havitin du Kohen Gadol, moitié offerte le matin et moitié l’après-midi. La Michna Yoma 3:11 rapporte la maîtrise inégalée et l’intégrité scrupuleuse de Beith Garmou et de Beith Avtinas, dont les familles s’abstenaient de pain fin et de parfum de peur que l’on ne soupçonne l’usage d’ingrédients sacrés du Temple (Rambam, Hilkhoth Klei HaMikdach 2:1–9 et Témidin ouMoussafin 3:18–22, 5:6–10).',
  },
  kohen_gadol_investiture_rite: {
    title: 'Investiture du Kohen Gadol · Chémen HaMich’ha, Méroubé Bégadim et Min’hath ‘Hinoukh',
    dimension: '7 jours de Milouïm · Chémen HaMich’ha (chi grec) · Méroubé Bégadim (8 Bigdei Zahav) · Min’hath ‘Hinoukh (12 galettes Kalil)',
    summary: 'L’investiture au Grand Sacerdoce suivait le modèle des sept jours de Milouïm durant lesquels Moché revêtit et oignit Aharon et ses fils avec le taureau et les béliers inauguraux (Chémoth 29:1–37 ; Vayikra 8:1–36). Tant que le Chémen HaMich’ha (huile d’onction) de Moché fut disponible durant le Michkan et le Premier Temple, le nouveau Kohen Gadol était consacré en versant l’huile sur sa tête et en traçant un chi grec entre ses paupières — à la différence de l’onction en couronne des rois (Bavli Kérithoth 5b ; Horayoth 12a). Après que le roi Yochiahou eut dissimulé la fiole d’huile d’onction avec l’Aron avant la destruction du Premier Temple, les Kohanim Guédolim du Second Temple furent investis uniquement par le port des huit Bigdei Zahav pendant sept jours consécutifs, statut nommé Méroubé Bégadim (Michna Horayoth 3:4 ; Bavli Yoma 52b). Chaque Kohen inaugurait son ministère par la Min’hath ‘Hinoukh — un Issaron de farine fine cuit en douze galettes sur plaque et entièrement consumé (Kalil) sur l’autel — que le Kohen Gadol continuait d’offrir chaque jour sous le nom de Min’hath ‘Havitin (Vayikra 6:13–15 ; Rambam, Hilkhoth Klei HaMikdach 4:12–16 et Ma’assé HaKorbanoth 13:4).',
  },
  sanhedrin_lineage_urim_rite: {
    title: 'Enquête généalogique du Sanhédrin et consultation des Ourim véToumim',
    dimension: 'Lichkath HaGazith (Grand Sanhédrin de 71) · lin noir contre blanc (« Yom Tov hayou ossim ») · 12 pierres du Chochen (22 lettres) · Roua’h HaKodesh',
    summary: 'Deux institutions nationales suprêmes convergeaient sur la sainteté du sacerdoce et de la charge du Kohen Gadol. À l’intérieur de Lichkath HaGazith, le Grand Sanhédrin des soixante et onze siégeait pour examiner la généalogie et l’intégrité physique des prêtres : un Kohen déclaré inapte s’habillait de noir, s’enveloppait de noir et se retirait en silence, tandis que celui reconnu sans défaut et de pure lignée revêtait des vêtements de lin blanc, entrait servir avec ses frères Kohanim et célébrait un festin — « Yom Tov hayou ossim » (« Ils en faisaient un jour de fête »), louant Hachem qu’aucun défaut n’ait été trouvé dans la descendance d’Aharon (Michna Middoth 5:4). Dans les questions de destinée nationale, Yéhochoua et les chefs d’Israël se tenaient devant le Kohen Gadol pour consulter le jugement des Ourim véToumim devant Hachem (Bamidbar 27:21). Seuls un roi, l’Av Beith Din ou une personne nécessaire au public pouvaient consulter, en parlant doucement et en ne posant qu’une question à la fois ; les douze pierres du Chochen renfermaient les vingt-deux lettres hébraïques et répondaient par des lettres ressortant en relief (Rambam) ou brillant intensément (Ramban), lues par le Kohen Gadol grâce au Roua’h HaKodesh (Michna Yoma 7:5 ; Bavli Yoma 73a–b). Bien que les Ourim véToumim figurent parmi les cinq éléments absents du Second Temple, le Kohen Gadol portait tout de même le Chochen pour compléter ses huit vêtements (Bavli Yoma 21b ; Rambam, Hilkhoth Klei HaMikdach 10:10–12 et Biat HaMikdach 6:11).',
  },
  mechusrei_kapparah_rite: {
    title: 'Mé’housrei Kapara et Korban Olé VéYorèd',
    dimension: 'Yolèdèth (40/80 jours) · Zav et Zava (2 oiseaux) · Olé VéYorèd à 3 niveaux (agneau / 2 oiseaux / farine sans huile ni lévona) · Chofaroth n° 3 et n° 4',
    summary: 'Outre le Métsora, trois catégories de personnes autrefois impures achevaient leur purification à Chaar Nikanor en tant que Mé’housrei Kapara (« privés d’expiation ») : la Yolèdèth (nouvelle mère), après quarante jours pour un garçon ou quatre-vingts pour une fille, apporte un agneau d’un an en Ola et un oiseau en ‘Hatath — ou deux oiseaux (Kinnim) si ses moyens sont modestes — avant d’entrer dans le Sanctuaire ou de consommer des Kodachim (Vayikra 12:1–8 ; Michna Kérithoth 2:1). Le Zav et la Zava, après sept jours purs et l’immersion (dans une eau de source vive pour le Zav), apportent deux tourterelles ou deux jeunes colombes : un ‘Hatath HaOf en bas à l’angle sud-ouest et une Olath HaOf en haut à l’angle sud-est (Vayikra 15:13–15, 28–30 ; Rambam, Hilkhoth Mé’housrei Kapara 1:3–5, 2:1–6). Par ailleurs, le Korban Olé VéYorèd adapte l’expiation pour Toum’ath Mikdach VéKodachav, Chévou’ath HaÉdouth et Chévou’ath Bitouï aux moyens de celui qui offre : une agnelle ou une chèvre pour les aisés, deux oiseaux pour les moyens modestes, ou un dixième d’éfa de farine fine en Min’hath ‘Hoté sans huile ni encens pour les indigents (Vayikra 5:1–13 ; Michna Kérithoth 2:4). Les dons destinés aux paires d’oiseaux étaient déposés dans les Chofaroth n° 3 (Kinnim) et n° 4 (Gozlei Ola), supervisés par Péta’hya, selon les lois halakhiques séparant les oiseaux du ‘Hatath de ceux de l’Ola (Michna Chékalim 5:1, 6:5 ; Michna Kinnim 1:1–4).',
  },
  nesachim_chosamos_rite: {
    title: 'Min’hath Néssa’him, ‘Hossamoth et Hotsa’ath HaDéchen',
    dimension: '4 sceaux ‘Hossamoth (5 selon Ben Azzaï) · Taureau 3/½ · Bélier 2/⅓ · Agneau 1/¼ Hin · enlèvement du Tapoua’h et blanchiment au linge de lin',
    summary: 'Toute offrande animale d’Ola ou de Chélamim est accompagnée de sa Min’hath Néssa’him — farine fine mêlée d’huile d’olive entièrement consumée sur l’autel, et vin versé dans le Séfel d’argent oriental à la corne sud-ouest pour s’écouler dans les Chitin (Bamidbar 15:1–16 ; Bavli Soukka 49a). Deux officiers nommés géraient ce système : Yo’hanan (Mémouné al Ha’Hossamoth) vendait des jetons estampillés portant Éguel (taureau), Zakhar (bélier), Guédi (agneau) et ‘Hoté (huile du Métsora) — ou cinq jetons selon Ben Azzaï (Michna Chékalim 5:3–4) — et A’hiya (Mémouné al HaNéssa’him) les échangeait dans Lichkath HaChémanim à l’aide de mesures sèches et liquides étalonnées : 3 Issaron / ½ Hin (taureau), 2 / ⅓ (bélier) et 1 / ¼ (agneau), avec la controverse tannaïtique entre mesures combles (Gadouch) et mesures rases (Ma’houk) (Michna Ména’hoth 9:1–5). Sur l’autel même, la cendre accumulée sur le tertre central du Tapoua’h était périodiquement emportée hors de Jérusalem vers Beith HaDéchen par des Kohanim revêtus de vêtements de lin sacrés usagés (Vayikra 6:4 ; Michna Tamid 2:2 ; Bavli Yoma 23b — en notant la divergence entre Rachi et le Rambam sur ces vêtements), et l’autel était blanchi à la chaux deux fois par an, avant Pessa’h et Soukkoth, à l’aide d’un linge de lin et jamais d’une truelle de fer (Michna Middoth 3:4).',
  },
  arachin_bedek_habayis_rite: {
    title: 'Arakhin, Hekdech et Bédèk HaBayith',
    dimension: 'Évaluations Érèkh selon l’âge · estimation par 3 ou 10 juges · Lichkath ‘Hachaïm et HaKélim · caisses closes de réparation du Dvir (Tévoth)',
    summary: 'Outre les offrandes quotidiennes et festives, la Torah institua des vœux sacrés et une gestion de l’entretien du Temple centrée dans les parvis. Selon les lois d’Arakhin (vœux à évaluation fixe), le donateur versait une somme en chékels déterminée directement selon l’âge et le sexe dans Vayikra 27:1–8, l’estimation Hésseg Yad permettant à un promettant indigent de payer selon ses moyens réels (Michna Arakhin 1:1, 4:1–2). Les biens consacrés (Hekdech) étaient évalués en vue du rachat par trois juges pour les biens meubles ou dix juges (dont un Kohen) pour les terres ou les personnes, en ajoutant un cinquième (‘Homech) lorsque le propriétaire rachetait son propre bien (Vayikra 27:13–19 ; Michna Sanhédrin 1:3 ; Arakhin 6:1). Deux salles caritatives et de trésorerie desservaient Jérusalem : Lichkath ‘Hachaïm permettait la charité anonyme pour soutenir avec dignité les familles appauvries, et Lichkath HaKélim recevait les ustensiles offerts, triés tous les trente jours par les Guizbarim pour l’usage du Temple ou l’entretien de Bédèk HaBayith (Michna Chékalim 5:6). Lorsque des réparations étaient nécessaires dans le Kodesh HaKodachim, les ouvriers étaient descendus par les ouvertures supérieures (Loulin) dans des caisses en bois closes (Tévoth) ouvertes uniquement vers le mur à réparer, afin de ne pas contempler inutilement le Sanctuaire le plus saint (Mélakhim II 12:5–17 ; Michna Middoth 4:5 ; Rambam, Hilkhoth Beith HaBé’hira 7:23).',
  },
  ramchal_master_plan_334: {
    title: 'Plan directeur du Ram’hal · enceinte de 334 × 329 et parvis de 317 × 312',
    dimension: 'Enveloppe extérieure 334 × 329 coudées · parvis 317 × 312 coudées · marge arrière 11 coudées · portes de 50 coudées · Éilim de 60 coudées',
    summary: 'Dans Michkanei Elyon, Rabbi Moché ‘Haïm Luzzatto (Ram’hal) établit un plan directeur compact et asymétrique du Troisième Beith HaMikdach qui diffère structurellement du carré standard de 500 × 500 coudées de la Michna Middoth 2:1 et des commentateurs classiques d’Ézéchiel 40–42. Mesurant à l’intérieur de la limite de Har HaBayith de 500 roseaux (3 000 coudées, Ézéchiel 42:15–20), le Ram’hal place le Soreg et le ‘Héil à l’extérieur d’un parvis externe de 317 coudées d’est en ouest sur 312 coudées du nord au sud — donnant une enveloppe structurelle de 334 × 329 coudées une fois incluse l’épaisseur des murs d’enceinte (Michkanei Elyon 1:1–1:9). Le long des murs est, nord et sud s’élèvent des bâtiments de porte hauts de cinquante coudées flanqués de paires de piliers Éilim hauts de soixante coudées sculptés de palmiers, la galerie surélevée de la Ritspa étant de niveau avec les porches des portes et les Lichkoth HaKodesh à trois étages reposant sur des piliers Atikim encastrés dans le mur (Michkanei Elyon 1:4–1:9, 2:2–2:5). Au lieu de placer un Binyan A’horai occidental séparé derrière le Sanctuaire, le Ram’hal laisse une marge ouverte de onze coudées directement derrière le mur occidental de la Maison — faisant écho aux onze coudées situées derrière Beith HaKaporèth dans la Michna Middoth 5:1.',
  },
  machaneh_yisrael_degalim: {
    title: 'Ma’hané Israël · douze tribus autour du Michkan',
    dimension: '4 Degalim × 3 tribus · 603 550 hommes · 2 000 coudées du milieu du parvis',
    summary: 'La Torah fixe le côté de chaque tribu : Yéhouda, Issakhar et Zévouloun à l’est, Réouven, Chimon et Gad au sud, Éphraïm, Ménaché et Binyamin à l’ouest, Dan, Acher et Naftali au nord. Rachi les place à deux mille coudées, afin qu’ils puissent venir au Michkan le Chabbath. Le modèle les mesure depuis le milieu du parvis du Michkan. Les tentes les plus proches sont donc à environ 1 950 à 1 975 coudées du bord du parvis, et à environ 1 965 à 2 035 coudées de l’Aron (Yehochoua 3:4). Les côtés, les étendards et la distance viennent des sources. Le nombre de tentes, les avenues, les foyers et les enclos du bétail sont une estimation. Derrière les premières tentes, une cour familiale représente environ 3 000 hommes du recensement : une tribu plus nombreuse a donc plus de cours.',
  },
  machaneh_leviyah_clans: {
    title: 'Ma’hané Leviya · les familles autour du parvis',
    dimension: 'Guerchon 7 500 · Kehath 8 600 · Merari 6 200',
    summary: 'Les Léviim campaient entre le Michkan et les tribus. Moché, Aharon et ses fils se trouvaient à l’est, Kehath au sud, Guerchon à l’ouest et Merari au nord. La Torah nomme aussi leurs familles : Livni et Chim’i pour Guerchon, Amram, Yitshar, ‘Hevron et Ouziel pour Kehath, Ma’hli et Mouchi pour Merari. Les côtés et les noms sont explicites. Les tentes ajoutées suivent le recensement, une tente pour environ 240 Léviim : 31 pour Guerchon, 36 pour Kehath et 26 pour Merari (Bamidbar 3:22, 28, 34). Leur nombre, leur ordre par famille, les allées et les foyers sont une estimation.',
  },
  shiloh_gate_eli_yad: {
    title: 'La porte de Chilo · le siège d’Éli au bord du chemin',
    summary: 'Lorsque l’Aron partit à la guerre, Éli était assis sur son siège au bord du chemin et guettait. Quand il apprit que l’Aron avait été pris, il tomba à la renverse de son siège, à côté de la porte. Le modèle montre une porte avec deux chambres de chaque côté du chemin, des bancs pour les anciens et un siège sans dossier au bord du chemin. La porte, le chemin et le siège figurent dans les versets. Les chambres, les bancs et l’emplacement exact sont reconstitués.',
  },
  shiloh_town_estimated: {
    title: 'Tel Chilo · maisons, silos et pressoirs · Contexte archéologique',
    summary: 'Les fouilles de Tel Chilo ont mis au jour la grande muraille et des pièces de stockage à ses côtés, les bâtiments à piliers de la zone C avec leurs grandes jarres, et des silos garnis de pierre. Entre eux, le modèle remplit les pentes de maisons à quatre pièces, de pressoirs à olives et de tentes pour ceux qui montaient aux fêtes. La maison à quatre pièces est bien connue dans d’autres localités israélites des collines à cette époque. Le nombre de maisons, leur place et les pressoirs sont ici une estimation, et ils sont plus simples dans le modèle.',
  },
  rishon_beis_yaar_halevanon: {
    title: 'Le quartier royal de Chlomo · Beith Yaar HaLévanon et la salle du trône',
    dimension: 'Beith Yaar HaLévanon 100 × 50 × 30 coudées · salle des piliers 50 × 30',
    summary: 'Chlomo bâtit sa maison en treize ans. Le plus grand bâtiment était Beith Yaar HaLévanon : cent coudées de long, cinquante de large et trente de haut, sur quatre rangées de piliers de cèdre, avec quarante-cinq poutres au-dessus. Le modèle le montre à sa pleine mesure. Il montre aussi la salle des piliers, la salle du trône où il jugeait, et sa propre maison. La maison de la fille de Pharaon est nommée dans le verset et n’est pas dessinée. Les cours ont trois assises de pierre de taille et une de cèdre. Les bâtiments et les mesures de deux d’entre eux sont explicites. Leur place au sud de Har HaBayith, leur ordre, le nombre de piliers par rangée et leur forme sont reconstitués.',
  },
  rishon_mishneh_makhtesh: {
    title: 'La Michné et le Makhtèch · quartiers de la fin de la royauté',
    summary: '‘Houlda la prophétesse habitait dans la Michné à Yérouchalaïm, et Tséfania entend une lamentation venue de la Michné et interpelle les habitants du Makhtèch, le lieu des marchands. Les commentateurs expliquent ces deux noms de plusieurs façons. Le Makhtèch : Rachi et le Targoum Yonathan y voient la vallée du Cédron (Na’hal Kidron). Ibn Ezra y voit une rue de marchands à Yérouchalaïm, et le Radak un lieu profond à Yérouchalaïm. Le modèle suit ces deux derniers et place une ruelle d’étals dans la profonde vallée centrale. La Michné : le Targoum, la première lecture de Rachi et le Radak expliquent que ‘Houlda siégeait dans une maison d’étude, et dans Tséfania Rachi y voit la porte des Oiseaux. La deuxième lecture de Rachi est un lieu « entre les deux murs ». C’est elle que montre le modèle, sur la Colline occidentale, à l’intérieur du tracé du Mur large. Les noms figurent dans les versets. Les rues, les maisons à quatre pièces et les étals sont une estimation.',
  },
  ezra_nechemyah_gates: {
    title: 'La muraille de Né’hémia · ses portes et ses tours dans l’ordre',
    dimension: 'Bâtie en 52 jours',
    summary: 'Né’hémia énumère ceux qui réparèrent chaque partie de la muraille et nomme dans l’ordre ses portes et ses tours : la porte des Brebis, les tours Méa et ‘Hananel, la porte des Poissons, la Vieille porte, la tour des Fours (Migdal HaTanourim), la porte de la Vallée, la porte des Ordures, la porte de la Source, la porte des Eaux, la porte des Chevaux et la porte du Mifkad. Le modèle place une tour ou une porte pour chacun de ces douze noms le long de l’étroite muraille des exilés revenus. Depuis la porte de la Vallée, les bâtisseurs réparèrent mille coudées de muraille jusqu’à la porte des Ordures (3:13) ; dans le modèle, cette muraille mesure 480 m, soit mille coudées de 48 cm. Né’hémia nomme d’autres points, qui ne sont pas dessinés : la tour en saillie (HaMigdal HaYotsé, 3:25–27), la porte de l’Est (3:29), la porte d’Éphraïm (8:16, 12:39) et la porte de la Garde (12:39). Les noms et leur ordre sont explicites. Les emplacements le long du tracé et la forme des tours sont une estimation.',
  },
  ezra_city_wide_few_people: {
    title: 'Une ville vaste et peu d’habitants · Yérouchalaïm des exilés revenus',
    summary: 'Né’hémia dit que la ville était vaste et grande, que le peuple y était peu nombreux et que les maisons n’étaient pas bâties. Le modèle ne montre donc que quelques petites maisons serrées sur Ir David et l’Ophel, à côté de maisons sans toit, de murs brisés de la ville détruite et de terrains vides. Né’hémia nomme encore le Mur large de la ville précédente, Ha’Homa HaRe’hava, comme point de repère (3:8, 12:38) ; son tracé apparaît donc dans le modèle comme un mur en partie brisé. L’image vient du verset. Le nombre de maisons et leur place sont une estimation. Les découvertes de cette époque sur la colline orientale sont elles aussi peu nombreuses.',
  },
  sheni_yerushalayim_houses: {
    title: 'Yérouchalaïm dans sa beauté · maisons, rues et hôtes',
    dimension: '394 tribunaux, et autant de synagogues et de maisons d’étude',
    summary: 'Les Sages disent que celui qui n’a pas vu Yérouchalaïm dans sa beauté n’a jamais vu de belle ville. Ils parlent de centaines de tribunaux, de synagogues et de maisons d’étude, de marchés balayés chaque jour, et de maisons que l’on ne louait pas à ceux qui montaient aux fêtes, car Yérouchalaïm appartient à toutes les tribus. Le modèle remplit les quartiers entre les maisons fouillées avec des maisons à cour, des mikvaoth et des étals. Aucun toit, rebord ou balcon ne dépasse d’un téfa’h au-dessus d’une rue, à cause de la toum’a que transmet un couvert, et aucun arbre ne se trouve à l’intérieur des murs (Bava Kama 82b ; Rambam, Beith HaBe’hira 7:14). Le quartier nord, Bezetha, fut ajouté tardivement à la ville. Les Sages parlent d’un terrain extérieur ajouté sans sa pleine sainteté, chtei bitsin (Chévouoth 16a). La Guémara le place sur Har HaMich’ha, et tout lien avec Bezetha est débattu. La vie de la ville vient des sources. L’emplacement, le plan et le nombre de ces maisons sont une estimation.',
  },
  city_estimated_infill: {
    title: 'Maisons et murs estimés · comment lire la ville · Contexte archéologique',
    summary: 'Seule une petite partie de chaque ville ancienne a été fouillée. Le modèle remplit les espaces entre les lieux connus avec des maisons, des terrasses et des tracés de mur estimés, afin de montrer la taille de la ville. Ces parties sont plus pâles et plus simples, avec moins de détails que les lieux attestés par une source ou une fouille. Leurs rues suivent la pente du sol. Aucune de ces maisons ne signale une découverte, et aucune ne peut servir de preuve.',
  },
};

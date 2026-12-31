/**
 * Traductions françaises (`fr`) de `SOURCE_ENTRIES` partie A (152 entrées).
 * Registre soutenu (*vous*), apostrophes typographiques `’`, guillemets `« … »`,
 * espacement typographique français avant `:`, `;`, `?`, `!`, terminologie
 * halakhique et michnaïque fidèle aux sources de la Torah, et Noms divins révérés.
 * Traduction directe à partir des entrées anglaises canoniques de `src/data/sources.ts`.
 */

import type { LocaleSourceEntry } from './types';

export const FR_SOURCES_A: Readonly<Record<string, LocaleSourceEntry>> = {
  siloam_first_temple_dam: {
    title: 'Barrage du Chiloa’h du Premier Temple · Contexte archéologique',
    dimension: 'Environ 12 m de haut, plus de 8 m d’épaisseur, au moins 21 m dégagés',
    summary:
      'Un barrage monumental en maçonnerie retenait les eaux à l’extrémité sud de la vallée du Tyropœon. L’analyse au radiocarbone situe sa construction vers 805–795 av. è.c., à l’époque de Yoach ou d’Amatsia. Le barrage recueillait les eaux de ruissellement et détournait l’eau de source. Le canal de Guivati alimentait peut-être ce réservoir. Dans le Premier Temple (Bayith Richon), la scène en 3D présente à la fois ce barrage inférieur du Chiloa’h fouillé à l’embouchure sud de la vallée et un réservoir intérieur fortifié dans la Cité de David (Brékha HaElyona / HaYechana, Yechayahou 22:9–11), situé plus haut sur la crête.',
  },
  pilgrimage_road_measures: {
    title: 'Table de mesures et égout de la voie des pèlerins · Contexte archéologique',
    summary:
      'Deux cavités coniques profondes creusées dans une table en pierre calcaire s’évacuaient par de petits orifices afin de vérifier le volume des liquides. Ces mesures se distinguent des poids béka du Premier Temple. Ronny Reich a suggéré qu’un inspecteur du marché travaillait à proximité. La place inférieure mesurait environ 15 × 30,7 m, avec une rue latérale de 3,5 m venant du nord-ouest. Des dalles de couverture percées de deux trous de levage permettaient d’accéder à l’égout situé sous la chaussée.',
  },
  pilgrimage_road_podium: {
    title: 'Podium à degrés de la voie des pèlerins · Contexte archéologique',
    summary:
      'Contre le mur de soutènement oriental se dressait un podium en calcaire rose dur (mizzi ahmar). Sa dalle supérieure mesurait 0,25 × 0,90 × 1,35 m. Deux marches descendaient au nord, trois à l’ouest et quatre au sud. Sa fonction demeure inconnue.',
  },
  palatial_mansion: {
    title: 'Demeure palatiale et Maison brûlée · Contexte archéologique',
    summary:
      'Na’hman Avigad a mis au jour une demeure d’environ 600 m² dans le quartier hérodien. Une mosaïque à rosace ornait le vestibule voisin d’une salle de réception recouverte de stuc. La vue en coupe montre une cour reconstituée et l’un des quatre mikvaoth. L’identité du propriétaire demeure inconnue.',
  },
  upper_city_houses: {
    title: 'Maisons de la Ville haute et terrasse du Xyste · Contexte archéologique',
    summary:
      'Sur la Colline occidentale, les pièces de vastes maisons en pierre s’ouvraient sur des cours intérieures. Le modèle reconstitue des cours à colonnades et la terrasse du Xyste à proximité du passage menant vers Har HaBayith. Les toitures et le tracé des rues sont illustratifs.',
  },
  kidron_tombs: {
    title: 'Monuments du Cédron et Bnei ‘Hézir · Contexte archéologique',
    summary:
      'Yad Avchalom et le tombeau de Zekharia portent des noms traditionnels qui n’établissent pas qui y fut inhumé. Entre les deux, une inscription hébraïque de trois lignes identifie la famille des Bnei ‘Hézir comme כהנים מבני חזיר, prêtres issus des fils de ‘Hézir.',
  },
  jerusalem_citadel_reservoirs: {
    title: 'Citadelle occidentale, Bréikhat Israël et Har HaZeithim · Contexte archéologique',
    summary:
      'Les tours Hippicus, Phasaël et Mariamne protégeaient la citadelle occidentale d’Hérode. Bréikhat Israël était un vaste réservoir au nord de Har HaBayith. Les pressoirs à olives et les tentes de pèlerins sur Har HaZeithim illustrent la vie sur les versants de la colline ; leurs emplacements restent conjecturaux. À côté des tours se dressait le palais du roi, avec de grandes salles et des cours à colonnes (Josèphe, Guerre des Juifs 5.4.4). Le modèle montre deux salles et, entre elles, une cour pavée. Leur emplacement, leur plan et leur hauteur sont une estimation.',
  },
  eitam_lower_aqueduct: {
    title: 'Ein Éitam et aqueduc inférieur · Contexte archéologique',
    summary:
      'L’aqueduc inférieur acheminait l’eau de la région d’Ein Éitam par l’arche de Wilson (Chaar Kiponous) vers les citernes de Har HaBayith ; son canal fouillé mesurait 0,40 à 0,58 m de large. Comme le Talmud (Yoma 31a) indique qu’Ein Éitam s’élève à 23 coudées au-dessus du sol de l’Azara (permettant un écoulement gravitaire sans eau puisée jusqu’au Beit HaTevila sur le toit de Chaar HaMayim), le modèle reconstitue un siphon inversé en blocs de pierre scellés (silon avanim ; Mikvaoth 4:1 ; Rambam, Hilkhot Mikvaoth 6:1) plongeant depuis le castellum de la Colline occidentale par l’arche de Wilson puis remontant dans la tour d’angle sud-ouest de l’Azara vers le conduit du mur sud. Activez Vues → Rayons X souterrains pour suivre tout le trajet.',
    reconciliation:
      'Les sources primaires de nos Sages (Yoma 31a, Zeva’him 54b, Middoth 5:3–4) précisent la hauteur de 23 coudées d’Ein Éitam et le mikvé sur le toit de Chaar HaMayim, sans décrire de tour-siphon ni de castellum sur la Colline occidentale. Archéologiquement, l’aqueduc inférieur fouillé pénètre sur Har HaBayith au niveau bas de l’esplanade (~735 m) pour remplir les citernes souterraines, tandis que des siphons inversés en pierre sont attestés sur l’aqueduc supérieur près de Bethléem (datés de l’époque hérodienne ou romaine). Le siphon traversant l’arche de Wilson et la remontée sud-ouest de l’Azara constituent donc une restitution d’ingénierie conciliant Yoma 31a avec le relief de la vallée du Tyropéon.',
  },
  broad_wall: {
    title: 'Mur large d’Ézéchias et quartier de la Michné · Contexte archéologique',
    summary:
      'Na’hman Avigad a dégagé 65 m d’un rempart de l’âge du Fer épais de 7 m sur la Colline occidentale, conservé jusqu’à 3,3 m de hauteur. Traditionnellement attribué à ‘Hizkiyahou (Ézéchias), il est présenté avec un tracé reconstitué et un quartier de la fin de la monarchie identifié ici à la Michné. ‘Houlda habitait dans la Michné. Le Targoum, la première lecture de Rachi et le Radak y voient une maison d’étude. La deuxième lecture de Rachi, « entre les deux murs », est celle que ce quartier représente.',
  },
  soreg_warning_stone: {
    title: 'Inscription d’avertissement du Soreg en grec · Contexte archéologique',
    summary:
      'Des stèles placées le long de la balustrade avertissaient en grec qu’aucun non-Juif ne devait franchir la clôture et l’enceinte autour du Sanctuaire, et que quiconque serait pris devrait assumer la responsabilité de la mort qui s’ensuivrait. Une pierre complète et un fragment subsistent, tous deux en grec. Josèphe mentionne également des pierres gravées en lettres latines, mais aucune n’a été retrouvée.',
  },
  chizkiyahu_tunnel: {
    title: 'Tunnel de ‘Hizkiyahou (Siloé) · Contexte archéologique',
    summary: '‘Hizkiyahou a amené les eaux du Gui’hon dans la Cité de David. Remontez le courant depuis le bassin de Siloé. À droite, l’inscription raconte comment les deux équipes se sont entendues puis rejointes, pic contre pic. Le tracé de 533 m, les entrées et les lampes sont reconstitués.',
    citationNotes: [
      { work: 'Rois II', note: 'Le roi a fait aménager le bassin et le canal pour amener l’eau dans la ville.' },
      { work: 'Chroniques II', note: 'Il a détourné les eaux du Gui’hon supérieur vers l’ouest, dans la Cité de David.' },
      { work: 'Talmud de Babylone, Berakhot', note: 'Les Sages n’ont pas approuvé la fermeture du Gui’hon.' },
      { work: 'Talmud de Babylone, Pessa’him', note: 'La fermeture du Gui’hon supérieur figure parmi les trois actes désapprouvés par les Sages.' },
      { work: 'Inscription de Siloé', note: 'Six lignes en hébreu ancien décrivent la jonction et les 1 200 coudées parcourues par l’eau.' },
      { work: 'Michna Soukka', note: 'On puisait à Siloé l’eau de la libation.' },
    ],
  },
  shiloach_inscription: {
    title: 'Inscription du tunnel du Chiloa’h · Contexte archéologique',
    summary:
      'Six lignes en Ktav Ivri gravées sur la paroi du tunnel qui conduit la source du Gui’hon vers la piscine du Chiloa’h relatent comment deux équipes de tailleurs creusèrent l’une vers l’autre, entendirent leurs voix à travers la roche et se rejoignirent pic contre pic. L’eau coula alors sur 1 200 coudées depuis la source jusqu’au bassin, sous 100 coudées de roche. Les versets rapportent que ‘Hizkiyahou amena l’eau dans la ville.',
  },
  beqa_weight: {
    title: 'Poids en pierre béka · Contexte archéologique',
    summary:
      'Un petit poids en forme de dôme du Premier Temple porte l’inscription בקע en miroir en Ktav Ivri. Ayant été découvert dans le remblai tamisé à l’eau issu du canal de drainage sous l’arche de Robinson, il est dépourvu de contexte stratigraphique. Sa masse mesurée n’est pas indiquée ici. La moitié d’un chékel de 11,33 g équivaut à environ 5,7 g : il s’agit d’un calcul arithmétique et non d’une mesure.',
  },
  tyropoeon_gold_bell: {
    title: 'Clochette d’or du canal de drainage · Contexte archéologique',
    summary:
      'Une petite clochette en or munie d’un anneau, annoncée en 2011, a été découverte dans le canal de drainage situé sous la rue principale au pied du Mont du Temple. Les fouilleurs suggèrent qu’elle était cousue sur le vêtement d’un haut dignitaire de Jérusalem. Ils précisent qu’il est impossible d’établir si elle appartenait à un Kohen Gadol, bien que l’éventualité ne soit pas exclue.',
  },
  shiloh_archaeology: {
    title: 'Tel Chilo · Contexte archéologique',
    summary:
      'L’expédition danoise dirigée par Hans Kjær (1926–1932) et l’équipe d’Israël Finkelstein (1981–1984) ont exploré Tel Chilo. Un rempart du Bronze moyen muni d’un glacis incliné a subsisté sur environ 7,3 m de hauteur et jusqu’à 5,5 m de largeur. Les découvertes ultérieures comprennent un bâtiment à piliers du Fer I, des jarres de stockage à col renforcé, plus de vingt silos creusés dans le roc et une couche de destruction datée du XIe siècle av. è.c.',
    reconciliation:
      'Ces découvertes offrent un contexte pour le Beith Avanim. L’érosion ayant mis à nu la roche au sommet, l’emprise exacte du Michkan demeure non confirmée.',
  },
  shiloh_tel_archaeology: {
    title: 'Tel Chilo (Khirbet Seiloun) · Site et périmètre fouillé',
    dimension: '32,0558° N, 35,2896° E · ~22–28 m au-dessus des vallées',
    summary:
      'Situé à Khirbet Seiloun (32,0558° N, 35,2896° E), Tel Chilo occupe un tell ovale proéminent s’élevant d’environ 18 à 26 m au-dessus du oued Seiloun à l’est, de la large vallée de Chilo au sud et du versant occidental orienté vers la route de Beith-El à Chékhem ; au nord, un col étroit le relie à la crête d’Éfraïm et de Levona. Les fouilles de l’expédition danoise (1926–1932), d’Israël Finkelstein (1981–1984) et de l’équipe dirigée par Scott Stripling (2017–2025) ont mis au jour l’imposant mur de soutènement périmétrique cyclopéen du Bronze moyen IIIB / Fer I doté d’un glacis taluté, des magasins à piliers dans la zone C (bâtiments 335 et 312) remplis de pithoi à col renforcé, ainsi que des dépôts d’ossements d’animaux cachères issus de sacrifices du Fer I.',
    reconciliation:
      'Les données archéologiques éclairent la topographie réelle et le périmètre fouillé de Tel Chilo ; conformément aux principes de ce dépôt, elles complètent les récits primaires de la Torah et de ‘Hazal sur le Beith Avanim sans jamais les remplacer.',
  },
  house_of_bullae: {
    title: 'Maison des bulles · Contexte archéologique',
    summary:
      'L’incendie qui détruisit Jérusalem en 586 av. è.c. durcit 51 sceaux d’argile dans la Maison des bulles, fouillée par Yigal Shiloh dans la zone G de la Cité de David. L’un d’eux porte le nom de Guémaryahou ben Chafan, très probablement le haut fonctionnaire mentionné par Yirmeyahou.',
  },
  jerusalem_stone_vessels: {
    title: 'Récipients en craie de Jérusalem · Contexte archéologique',
    summary:
      'Du Ier siècle av. è.c. jusqu’à l’an 70 è.c., des ateliers établis autour de Jérusalem — notamment sur le mont Scopus et à ‘Hizma — façonnaient des récipients en craie. En février 2026, l’Autorité des antiquités d’Israël a documenté une vaste grotte-atelier souterraine à piliers de 4 000 à 5 000 m² consacrée aux vases en craie et aux ossuaires, à Ras Tamim sur le mont Scopus, le long de la voie des pèlerins venant de Jéricho. L’abondance de ces kélei éven dans les foyers atteste une observance répandue des lois de tahara.',
  },
  western_stone_tunnel: {
    title: 'Pierre occidentale · Contexte archéologique',
    summary:
      'La Pierre occidentale, située dans la grande assise des tunnels du Kotel, présente une face dégagée de 13,55 × 3,3 m. Des mesures radar réalisées en 2006 ont suggéré une masse de 250 à 300 tonnes. Les estimations antérieures d’environ 550 à 600 tonnes supposaient un bloc plus profond.',
  },
  magdala_stone: {
    title: 'Pierre de Magdala · Contexte archéologique',
    dimension: 'Environ 0,6 × 0,5 × 0,4 m',
    summary:
      'En 2009, une équipe de l’Autorité des antiquités d’Israël comprenant Dina Avshalom-Gorni a mis au jour ce bloc calcaire à Migdal en Galilée. Daté d’avant l’an 70 è.c., il porte une Ménora à sept branches sous un arc flanqué de deux amphores. Une rosace à six pétales couronne la face supérieure et des arcades ornent les côtés.',
    reconciliation:
      'L’idée selon laquelle le sculpteur aurait vu le Temple de ses propres yeux demeure une hypothèse académique. Ce relief ne peut trancher la ma’hloketh portant sur les branches droites ou courbes de la Ménora.',
  },
  givati_first_temple_channel: {
    title: 'Canal d’eau royal de Guivati · Contexte archéologique',
    dimension: 'Environ 1,1 m de haut × 1,2 m de large (intérieur) · 156 m documentés',
    summary:
      'Les fouilles du stationnement Guivati ont documenté 156 m du canal 4473, un conduit couvert en pierre destiné aux eaux pluviales descendant la vallée du Tyropœon avec des rigoles latérales enduites desservant un quartier aisé. Construit au plus tard au début du VIIIe siècle av. è.c. (vers les règnes de Yoach et d’Amatsia), il servit environ deux siècles jusqu’à la destruction babylonienne de 586 av. è.c. Sa redécouverte résolut une énigme de près de 160 ans en le reliant au passage souterrain relevé par Charles Warren en octobre 1867, marqué de flèches à la suie de bougie sur les dalles de couverture. Un réservoir proche du Chiloa’h (barrage daté de 805–795 av. è.c.) constitue un exutoire proposé.',
  },
  givati_first_temple_moat: {
    title: 'Fossé défensif taillé dans le roc du Premier Temple (Guivati) · Contexte archéologique',
    dimension: 'Au moins 9 m de profondeur × 30 m de largeur · 70 m est–ouest documentés',
    summary:
      'Publié par Yuval Gadot, Efrat Bocher, Liora Freud et Yiftah Shalev (Tel Aviv 50:2, 2023 ; communiqué de l’Autorité des antiquités d’Israël et de l’université de Tel-Aviv, juillet 2024), un fossé défensif sec monumental taillé dans le roc (au moins 9 m de profondeur, ~30 m de largeur et ≥ 70 m d’est en ouest reliant le stationnement Guivati à la tranchée de Kathleen Kenyon des années 1960) traverse la crête séparant la Cité de David au sud de l’Ophel et de l’acropole du Mont du Temple au nord. Conçu à l’origine pour protéger le flanc nord vulnérable de la ville ancienne, il demeura ouvert durant tout l’âge du Fer / Premier Temple — séparant la ville résidentielle basse de l’acropole royale et sacrée — jusqu’à son comblement volontaire à l’époque hasmonéenne (hellénistique tardive). Aucun pont en pierre n’a été fouillé ; le pont sur chevalets en bois de cèdre sous garde et la porterie nord visibles dans la scène 3D constituent une reconstitution interprétative de l’âge du Fer. Ces découvertes fournissent un contexte de terrain aux côtés du Tanakh et de ‘Hazal sans supplanter les sources primaires de la Torah.',
  },
  givati_babylonian_destruction: {
    title: 'Stationnement Guivati · Destruction babylonienne · Contexte archéologique',
    summary:
      'Des poutres de sycomore carbonisées témoignent de la destruction babylonienne de Jérusalem en 586 av. è.c. Dans un bâtiment public, les fouilleurs ont mis au jour une empreinte de sceau au nom de Natan-Mélekh, serviteur du roi, ainsi qu’un sceau en pierre au nom d’Ikar fils de Matanyahou.',
  },
  area_g_house_of_bullae: {
    title: 'Cité de David · Maison des bulles · Contexte archéologique',
    summary:
      'La zone G comprend la Maison d’A’hiël, la Pièce brûlée et la Maison des bulles, dont les maisons en terrasses à piliers de pierre et la structure de soutènement en gradins se trouvent immédiatement au sud/sud-est du fossé défensif de Guivati, dominant la source du Gui’hon. Parmi 51 empreintes de sceaux en argile, l’une porte le nom de Guémaryahou fils de Chafan.',
  },
  warrens_shaft_gihon: {
    title: 'Puits de Warren et source du Gui’hon · Contexte archéologique',
    summary:
      'Des galeries taillées dans le roc descendent de la Cité de David vers la source du Gui’hon. Le puits de Warren est une ouverture verticale naturelle au sein de ce système hydraulique.',
  },
  wilsons_arch_public_building: {
    title: 'Édifice public à l’ouest de l’arche de Wilson · Contexte archéologique',
    summary:
      'Lors des fouilles de l’Autorité des antiquités d’Israël menées en 2021 à l’ouest de l’arche de Wilson, des bâtisseurs érigèrent vers 20–30 è.c. deux salles de réception hérodiennes en pierre de taille encadrant une cour centrale à fontaine scandée de pilastres corinthiens. Dans une phase ultérieure antérieure à l’an 70 è.c., un mikvé à degrés taillé dans le roc fut aménagé à l’intérieur de l’une des pièces. Cet ensemble offre uniquement un contexte archéologique et ne prévaut pas sur les sources primaires de la Torah ni de ‘Hazal.',
  },
  western_wall_tunnels_gates: {
    title: 'Tunnels du Kotel · Portes et ouvrages hydrauliques · Contexte archéologique',
    summary:
      'La porte de Barclay se situe à environ 82 m au nord de l’angle sud-ouest. La porte de Warren s’ouvre à environ 46 m dans les tunnels. Plus au nord, un conduit hasmonéen taillé dans le roc mène vers la piscine du Struthion, un réservoir à ciel ouvert jouxtant la forteresse Antonia et mesurant environ 52 × 14 m.',
  },
  barclays_gate: {
    title: 'Porte de Barclay · Contexte archéologique',
    dimension: 'Ouverture de 5,06 × 8,80 m · linteau hérodien de 7,2 × 2,1 m',
    summary:
      'Contexte archéologique de niveau A. Située à environ 82 m au nord de l’angle sud-ouest de l’esplanade hérodienne, la porte de Barclay subsiste sous la forme d’une monumentale entrée occidentale murée (ouverture de 5,06 × 8,80 m) surmontée d’un linteau monolithe à feuillure de 7,2 × 2,1 m. Des chercheurs ont prudemment proposé de l’identifier à la porte de Kiponos mentionnée dans Michna Midoth 1:3 ; cela demeure une hypothèse académique plutôt qu’un fait halakhique établi.',
  },
  warrens_gate: {
    title: 'Porte de Warren · Contexte archéologique',
    dimension: '46 m au nord de l’arche de Wilson · Tunnels du Kotel',
    summary:
      'Contexte archéologique de niveau A. Située dans les tunnels du Kotel à environ 46 m au nord de l’arche de Wilson, la porte de Warren est un portail occidental hérodien muré se trouvant presque dans l’axe du Kodesh HaKodachim.',
  },
  struthion_pool: {
    title: 'Piscine à ciel ouvert du Struthion · Contexte archéologique',
    dimension: '52 × 14 m · À ciel ouvert à l’époque du Second Temple',
    summary:
      'Au nord-ouest de la forteresse Antonia s’étend la piscine du Struthion taillée dans le roc (environ 52 × 14 m), alimentée par un aqueduc hasmonéen venant du nord. À l’époque du Second Temple, le réservoir était à ciel ouvert ; les deux voûtes en berceau visibles aujourd’hui ne furent construites par Hadrien qu’au IIe siècle è.c.',
  },
  jerusalem_city_walls_circuit: {
    title: 'Enceinte des remparts de Jérusalem au Second Temple · Contexte archéologique',
    dimension: 'Pierre de taille chaude (8,5–9 m) = fouillée · Pierre pâle = estimée : Deuxième Mur 7,6 m avec tours de 12,5 m, Troisième Mur et lignes de fermeture 5,5 m',
    summary:
      'Josèphe (Guerre des Juifs 5.4.2) décrit trois murs. Le Premier Mur entourait le mont Sion, le Chiloa’h et l’Ophel, et sa ligne nord allait de la Citadelle tout droit jusqu’à Har HaBayith. Le Deuxième Mur était la boucle intérieure du nord, de la porte de Gennath, dans le Premier Mur, jusqu’à l’Antonia. Le Troisième Mur était le mur extérieur du nord, de la tour Hippicus vers le nord et autour de Bezetha jusqu’à la vallée du Cédron. Le roi Agrippa le commença dans la dernière génération du Beith HaMikdach. Le modèle distingue les tracés fouillés des tracés estimés. Une pierre calcaire taillée chaude et pleine (8,5–9 m avec tours de guet) marque les sections fouillées : le Premier Mur à la Citadelle et au mont Sion, ainsi que l’Ophel et la crête orientale de la Cité de David jusqu’au barrage du Chiloa’h. La pierre pâle marque les estimations : le Deuxième Mur (7,6 m, avec des tours de 12,5 m), et un tracé bas à degrés (5,5 m, sans tours de guet) pour le Troisième Mur autour de Bezetha, la fermeture méridionale au sud de la piscine du Chiloa’h et la ligne nord du Premier Mur. Le début du Troisième Mur, au nord de la Citadelle, est dessiné aussi haut que le Premier Mur, mais son tracé est lui aussi une estimation.',
  },
  menorah_graffito: {
    title: 'Graffiti de Ménora sur enduit de la Ville haute · Contexte archéologique',
    dimension: 'Fragment d’enduit de chaux de 32 × 32 cm',
    summary:
      'Mis au jour par Na’hman Avigad dans le quartier hérodien du quartier juif de Jérusalem, ce fragment d’enduit de chaux de 32 × 32 cm conserve un croquis mural ancien incisé figurant une Ménora à sept branches aux côtés des contours sommaires du Choul’han et du Mizbéa’h HaZahav. Il s’agit strictement d’une esquisse antique et d’un témoignage archéologique, et NON d’une décision halakhique.',
  },
  ketef_hinnom_scrolls: {
    title: 'Rouleaux d’argent de Kétef Hinnom · Contexte archéologique',
    dimension: '27 × 11 mm et 11 × 5 mm · Argent pur enroulé',
    summary:
      'Découvertes en 1979 à Kétef Hinnom à Jérusalem (fin de la période du Premier Temple, conservées par l’Autorité des antiquités d’Israël), deux minuscules amulettes en argent enroulées conservent le plus ancien témoignage archéologique connu des versets de Birkat Kohanim. Par respect pour le Nom sacré, le modèle présente les deux rouleaux strictement enroulés et scellés, sans exposer aucun Nom divin.',
  },
  ophel_beis_hamikvaos: {
    title: 'Complexe de purification des pèlerins de l’Ophel (Beith HaMikvaoth) · Contexte archéologique',
    summary:
      'Les fouilles dirigées par Ouzi Leibner et Orit Peleg-Barkat ont révélé un complexe public de bains rituels comprenant un grand bassin à degrés et un bain voûté. Le plan présenté ici constitue une interprétation.',
  },
  royal_stoa_opus_sectile: {
    title: 'Dallages du Portique royal et des cours',
    summary: 'Contexte archéologique de niveau A. Les fragments du projet de tamisage du mont du Temple inspirent les marqueteries du Portique royal et des cours extérieures ouvertes. Leur emplacement est conjectural. Les colonnes périphériques mesurent 18 coudées, 12 à l’est, contre 25 chez Josèphe (Guerre 5.5.2).',
  },
  robinsons_arch_excavations: {
    title: 'Arche de Robinson, grande voie hérodienne et amas de destruction de l’an 70 · Contexte archéologique',
    summary:
      'Près de l’angle sud-ouest, un pont piétonnier s’élançait du Mur occidental vers un massif pilier en pierre. Un large escalier descendait au sud dans la vallée du Tyropœon. En contrebas, des bordures surélevées et des boutiques voûtées (tabernae) longeaient la grande voie hérodienne. Lors de la destruction romaine en l’an 70 è.c., des blocs de mur effondrés et des claveaux d’arche (voussoirs) écrasèrent le dallage.',
  },
  western_wall_mikvaos: {
    title: 'Mikvaoth des pèlerins du Kotel et du parc Davidson · Contexte archéologique',
    summary:
      'Les pèlerins qui se préparaient à monter sur Har HaBayith pouvaient s’immerger dans des bains taillés dans le roc et enduits de plâtre gris. Dans certains bassins, une basse murette sépare les marches. Les fouilleurs suggèrent que ceux qui descendaient en état de touma empruntaient un côté et que ceux qui remontaient en état de tahara empruntaient l’autre. L’emplacement précis de chaque bain est illustratif.',
  },
  western_wall_plaza_70ce_mikveh: {
    title: 'Mikvé de l’esplanade du Kotel scellé par la destruction de l’an 70 · Contexte archéologique',
    dimension: '3,05 × 1,35 × 1,85 m · 4 marches descendantes au sud',
    summary:
      'Mis au jour en décembre 2025 par l’Autorité des antiquités d’Israël et la Fondation pour le patrimoine du Mur occidental (sous la direction d’Ari Levy), ce mikvé rectangulaire taillé dans le roc et enduit mesure 3,05 × 1,35 × 1,85 m, avec quatre marches taillées descendant depuis le sud. Scellé sous une épaisse couche de charbon et de cendres de la destruction de l’an 70 è.c. renfermant des récipients en craie près du Grand Pont et de l’esplanade du Kotel, il complète les autres bains de pèlerins du Mur occidental et du parc Davidson comme contexte archéologique et ne prévaut pas sur les sources primaires de la Torah ou de ‘Hazal.',
  },
  wilsons_arch_excavations: {
    title: 'Arche de Wilson, grande chaussée et tunnels du Kotel · Contexte archéologique',
    summary:
      'La grande chaussée franchissait la vallée du Tyropœon depuis la Ville haute jusqu’à une entrée occidentale de Har HaBayith. Son arche de pierre la plus orientale, large d’environ 13 mètres, fut bâtie par étapes à partir de l’époque d’Hérode. Le radiocarbone, la céramique et des tuiles estampillées par la Legio X Fretensis datent nettement le petit édifice inachevé de type odéon situé en dessous (fouille de 2017) du IIe siècle è.c., à l’époque hadrienne après la destruction ; il est donc volontairement exclu de la scène 3D du Second Temple antérieure à l’an 70 è.c.',
  },
  trumpeting_place_stone: {
    title: 'Pierre d’angle sud-ouest « Pour le lieu de la sonnerie » · Contexte archéologique',
    summary:
      'L’inscription s’interrompt après לבית התקיעה לה[…] et une lettre disputée. Y lire un kaf suggère להכריז, « pour proclamer ». Le prof. Aaron Demsky y lit un beth et propose להבדיל, « pour distinguer » entre le temps sacré et le temps profane.',
  },
  eastern_wall_straight_joint: {
    title: '« Joint droit » du mur oriental (la couture) et inflexion de maçonnerie · Contexte archéologique',
    dimension: 'Au nord de l’angle sud-est · joint droit à 32,2 m · inflexion à 79,2 m',
    summary:
      'À 32,2 m au nord de l’angle sud-est, le joint vertical du mur oriental (« la couture ») marque la jonction entre l’extension méridionale d’Hérode et les assises plus anciennes. Dans le modèle, le mur s’infléchit légèrement vers le nord-est à 79,2 m au nord du même angle. Ces observations archéologiques ne changent pas les dimensions du Har HaBayith données par la Michna Midoth 2:1, soit 500 × 500 coudées.',
    citationNotes: [
      { work: 'Charles Warren, The Recovery of Jerusalem', note: 'À 32,2 m au nord de l’angle sud-est, un joint vertical marque un changement dans la taille des pierres.' },
      { work: 'Charles Warren et Claude Conder, Survey of Western Palestine', note: 'Selon Warren et Conder (p. 146), sous terre, le mur suivait probablement une ligne droite sur 260 pieds (79,2 m) avant de s’infléchir vers le nord-est. Simons (p. 370) situe cette inflexion à 240 pieds.' },
      { work: 'Michna Midoth', note: 'Le Har HaBayith mesure 500 coudées sur 500.' },
      { work: 'Rambam, Hilkhoth Beith HaBe’hira', note: 'Donne les dimensions du Har HaBayith et décrit le mur qui l’entoure.' },
    ],
  },
  se_herodian_vaults_stables: {
    title: 'Voûtes souterraines hérodiennes sud-est (« Écuries de Salomon ») · Contexte archéologique',
    dimension: '~5 000 m² · 12 nefs voûtées · ~88 piliers · ~9 m de hauteur de voûte',
    summary:
      'Sous-structure souterraine monumentale d’environ 5 000 m² à piliers et voûtes (12 nefs voûtées, ~88 piliers en pierre de taille à feuillure, sol à ~12,5 m sous l’esplanade, hauteur de voûte de ~9 m) soutenant l’angle sud-est de l’esplanade hérodienne au-dessus de la pente escarpée du Cédron. Elle complète le principe halakhique de kipin al gabei kipin, double sous-sol voûté (Rambam, Hilkhoth Beith HaBé’hira 5:1 ; Michna Para 3:3). Notez que la Porte simple extérieure murée (~32 m à l’ouest de l’angle sud-est) est post-hérodienne/médiévale et non hérodienne. Présenté strictement comme contexte archéologique sans prévaloir sur les sources primaires de la Torah ni de ‘Hazal.',
  },
  cistern_8_great_sea: {
    title: 'Citerne souterraine n° 8 (« La Grande Mer ») · Contexte archéologique',
    dimension: 'Caverne taillée dans le roc de ~9 100 m³ · piliers en roche mère',
    summary:
      'Plus vaste citerne taillée dans la roche mère relevée sous la partie sud du Mont du Temple par Charles Wilson et Charles Warren (Fonds d’exploration de la Palestine, XIXe siècle) : d’une capacité d’environ 9 100 m³, creusée directement dans le socle rocheux avec de massifs piliers naturels soutenant la voûte, elle était historiquement alimentée par l’aqueduc inférieur depuis Ein Éitam aux côtés des citernes du Temple (Bor HaGola et Bor HaGadol ; Michna Érouvin 10:14 ; Bavli Yoma 31a). Présenté strictement comme contexte archéologique sans prévaloir sur les sources primaires de la Torah ni de ‘Hazal.',
  },
  har_habayis: {
    title: 'Har HaBayith · Mont du Temple',
    dimension: '500 × 500 coudées · 240 × 240 m',
    summary:
      'Le carré fortifié encadre l’ensemble du complexe. Suivez l’axe est–ouest à travers les deux portes jusqu’à l’autel et à la Maison.',
    reconciliation:
      'La scène par défaut adopte la mesure de 500 × 500 coudées de Midoth 2:1, Rachi et Radak. La lecture alternative de 500 roseaux (3 000 coudées) selon Metsoudat David (Yechezkel 42:16), Malbim (42:20) et Ram’hal (Michkanei Elyon 1:1) peut être sélectionnée dans le panneau des Chittoth. La bande dégagée et les voûtes souterraines ne relèvent pas du relevé modélisé.',
  },
  outer_wall: {
    title: 'Mur d’enceinte',
    dimension: '6 coudées d’épaisseur × 6 coudées de haut · 2,88 × 2,88 m',
    summary:
      'Un unique roseau de mesure fixe à la fois l’épaisseur et la hauteur au-dessus du dallage extérieur.',
    reconciliation:
      'Les assises de soutènement sous le dallage, les contreforts, les tours d’angle, les dalles de couronnement et les parapets continus lisses complètent la silhouette rendue.',
  },
  outer_gates: {
    title: 'Portes extérieures · est, nord et sud',
    dimension: 'Chacune 50 × 25 coudées · 24 × 12 m',
    summary:
      'Les trois pavillons de porte comportent sept marches d’accès, un passage central et trois corps de garde de chaque côté.',
    subDetails: [
      {
        label: 'Ta’im · six corps de garde par porte',
        dimension: '6 × 6 coudées · 2,88 × 2,88 m',
      },
      {
        label: 'Éilim, timorim et fenêtres',
      },
      {
        label: 'Passage et toiture',
        dimension: '10 × 20 coudées · 4,8 × 9,6 m',
      },
      {
        label: 'Porte orientale scellée et le Nassi',
      },
    ],
    reconciliation:
      'Sept marches à l’est sont déduites par symétrie. La caméra traverse une coupe ouverte. Les arcs, rosaces, niches aveugles, plafonds à caissons et l’enveloppe de toit de 25 coudées relèvent de choix graphiques.',
  },
  east_gate_bronze_doors: {
    title: 'Portes de bronze des portes orientales',
    summary:
      'Des vantaux de bronze ornés de bossettes et d’anneaux représentent les battants de la porte orientale dans la vue de visite par défaut (avant le retour de la Chékhina). Ézéchiel 44:1–3 parle d’une porte tournée vers l’orient qui reste fermée après l’entrée de la Gloire d’Hachem. Middoth 4:2, le Rambam, Rachi et le Metsoudat David y voient le guichet sud du Héikhal ; le Radak, selon le sens simple, la porte du Héikhal elle-même. Le Malbim y voit la Porte orientale extérieure, et la porte extérieure scellée des récits de ce modèle suit son avis. Les vantaux du nord et du sud présentent une finition dorée.',
    reconciliation:
      'Nikanor fournit un précédent du Second Temple pour le fini bronze. Les vantaux ouverts dans la vue par défaut servent à la visite. La porte extérieure scellée, montrée après le retour de la Chékhina, suit le Malbim sur Yechezkel 44:1–2 ; les autres commentateurs cités ici situent la porte fermée au Héikhal.',
  },
  outer_court_ritzpah: {
    title: 'Parvis extérieur et Ritspa',
    dimension: 'Entre les façades des portes : 100 coudées · 48 m',
    summary:
      'Un dallage en pierre couvre l’espace séparant les portes alignées. Un dallage périphérique légèrement surélevé porte les chambres.',
    reconciliation:
      'La surélévation de 0,1 coudée (4,8 cm), les bordures bleu-gris et les bandes transversales guident le regard le long des accès.',
  },
  outer_lishkos: {
    title: 'Trente chambres extérieures',
    dimension: 'Chaque parcelle 28 × 26 coudées · 13,44 × 12,48 m',
    summary:
      'Cinq portiques de chaque côté de chacune des portes extérieures forment dix chambres par flanc doté d’une porte.',
    reconciliation:
      'La scène utilise une bande dallée basse. Les parcelles, façades à six colonnes, poutres de porche en cèdre, travées de portes et corniches de toit constituent une reconstitution.',
  },
  corner_kitchens: {
    title: 'Quatre cuisines d’angle',
    dimension: 'Chacune 40 × 30 coudées · 19,2 × 14,4 m',
    summary:
      'Chaque angle renferme une cour de cuisson à ciel ouvert. Observez les niches de foyers sous les banquettes et les ustensiles au-dessus.',
    reconciliation:
      'La forme des marmites, le taux d’occupation, les entrées voûtées et l’orientation du grand côté sont illustratifs.',
  },
  inner_gates: {
    title: 'Portes intérieures et huit marches',
    dimension: '50 × 25 coudées · 24 × 12 m chacune. Élévation de 4 coudées · 1,92 m',
    summary:
      'Huit marches d’une demi-coudée montent du dallage jusqu’à chaque porte intérieure. Les vestibules font face au parvis extérieur.',
    reconciliation:
      'Les girons d’une coudée et le niveau inférieur massif sont des choix du modèle. Le passage oriental laisse place à la source.',
  },
  north_inner_gate_porch: {
    title: 'Porte nord · ablutions et tables',
    dimension: 'Module de table 1½ × 1½ × 1 coudée · 0,72 × 0,72 × 0,48 m',
    summary:
      'Deux groupes de quatre tables de pierre bordent le passage nord, distincts des tables de marbre voisines de l’autel.',
    subDetails: [
      {
        label: 'Salle d’ablution',
      },
      {
        label: 'Huit crochets et rails',
        dimension: 'Longueur d’un crochet ⅙ coudée · 0,08 m',
      },
    ],
    reconciliation:
      'Le constructeur regroupe les huit tables le long du passage couvert et répète le module de quatre tables. Le rapport entre les deux décomptes reste ouvert.',
  },
  azarah: {
    title: 'Azara · parvis intérieur',
    dimension: '100 × 100 coudées · 48 × 48 m',
    summary:
      'Le parvis carré place l’autel devant la Maison. Son centre, au niveau du dallage directement sous l’autel, définit l’origine de la scène.',
    reconciliation:
      'La scène adopte le carré prophétique. L’autel centré, l’enceinte à arcades, les panneaux de palmiers, les parapets continus lisses et les bandes incrustées dans le dallage complètent ce plan.',
  },
  kohanim_chambers: {
    title: 'Chambres de garde des Kohanim',
    dimension: 'Chaque parcelle 24 × 9 coudées · 11,52 × 4,32 m',
    summary:
      'Deux salles adjacentes aux portes nord et est rappellent les charges distinctes relatives à la Maison et à l’autel.',
    reconciliation:
      'Dans cette disposition, le bloc oriental s’ouvre vers l’ouest sur le parvis carré, ce qui s’écarte de la description orientée au nord. Le râtelier des ustensiles est disposé près de la salle nord.',
  },
  lishkos_hakodesh: {
    title: 'Chambres sacrées et galeries',
    dimension: 'Chaque parcelle 100 × 50 coudées · 48 × 24 m',
    summary:
      'Trois niveaux en retrait bordent un passage de dix coudées de chaque côté de la Maison. Les galeries supérieures sont dépourvues de colonnes isolées.',
    reconciliation:
      'Les niveaux de huit coudées, les retraits de deux coudées, le rythme des fenêtres et les portes en miroir matérialisent le profil en gradins.',
  },
  priestly_kitchens: {
    title: 'Cuisines sacerdotales',
    dimension: 'Chaque parcelle du modèle 40 × 30 coudées · 19,2 × 14,4 m',
    summary:
      'Derrière les chambres sacrées se trouvent des espaces de cuisson réservés aux Kohanim, distincts des quatre cuisines publiques situées aux angles.',
    reconciliation:
      'La seconde cuisine, les emprises identiques et les conduits de cheminée sont déduits par symétrie ou ajoutés pour la lisibilité.',
  },
  duchan: {
    title: 'Doukhan · estrade des Léviim',
    dimension: 'Chaque aile 14 × 6 × 1½ coudées · 6,72 × 2,88 × 0,72 m',
    summary:
      'Deux estrades en pierre flanquent l’allée orientale ; chacune est desservie par trois marches d’une demi-coudée.',
    reconciliation:
      'Les ailes et l’allée centrale dégagée facilitent le passage de la caméra. La marche supplémentaire d’une coudée mentionnée dans Midoth est omise.',
  },
  ulam_steps: {
    title: 'Montée vers l’Oulam',
    dimension: '12 marches de ½ coudée · 6 coudées soit 2,88 m au total',
    summary:
      'Douze larges marches, chacune haute d’une demi-coudée, élèvent le sol de la Maison à 6 coudées au-dessus de l’Azara et prolongent l’ascension progressive sur le mont Moria. La Michna les répartit en volées séparées par des paliers de 3, 3 et 4 coudées.',
    reconciliation:
      'Au Second Temple (Bayith Chéni), douze marches d’une demi-coudée couvrent l’espace de 22 coudées entre l’Oulam et le Mizbéa’h (Midoth 3:6) ; l’option Rovadim de l’Oulam bascule entre trois volées de 19 coudées (Bartenoura et Roch : 3, 3 et 4), les douze marches égales d’une coudée avec bandeaux muraux selon le Rambam (12 coudées), les quatre volées de Tossefoth Yom Tov et Tiféreth Israël (21 coudées : 3, 3, 3 et 4) et le palier supérieur de 5 coudées selon Rabbi Yéhouda (22 coudées complètes). Au Troisième Temple, douze marches d’une demi-coudée montent au soubassement de six coudées de Yechezkel 41:8. Le Kiyor se tient au sud entre le Mizbéa’h et le pied des marches.',
  },
  sanctuary_facade: {
    title: 'Façade du Sanctuaire et cinq linteaux',
    dimension: '100 × 100 coudées · 48 × 48 m',
    summary:
      'Une large façade s’élève au-dessus du corps plus étroit de la Maison. Cinq poutres saillantes s’étagent au-dessus de la haute entrée dorée.',
    subDetails: [
      {
        label: 'Amaltara · cinq poutres saillantes',
        dimension: 'Portées dans le modèle : 16–24 coudées · 7,68–11,52 m',
      },
      {
        label: 'Piédroits dorés, pilastres et façade supérieure',
      },
    ],
    reconciliation:
      'Le modèle ramène l’ouverture à quatorze coudées et adapte la portée des linteaux en conséquence. La finition en cèdre, les liserés dorés et l’ordonnancement des fenêtres supérieures sont illustratifs.',
  },
  yachin_boaz: {
    title: 'Yakhin et Boaz',
    dimension: 'Fût 18, circonférence 12, chapiteau 5 coudées · 8,64, 5,76, 2,4 m',
    summary:
      'Deux colonnes en bronze encadrent l’entrée. En regardant vers l’est depuis l’intérieur, Yakhin se dresse à droite (sud) et Boaz à gauche (nord).',
    reconciliation:
      'La scène reprend les noms et l’ornementation de l’œuvre de Chélomo. Les cannelures, socles et entraxes exacts sont modélisés.',
  },
  golden_vine: {
    title: 'Guéfen Chel Zahav · vigne d’or',
    dimension: 'Déploiement dans le modèle : 13 × 0,8 × 3 coudées · 6,24 × 0,384 × 1,44 m',
    summary:
      'Des sarments en or grimpent le long des supports et déploient feuilles et grappes de raisin au-dessus de l’entrée du Héikhal.',
    reconciliation:
      'La vigne antérieure fournit le motif. Le treillis, l’enroulement des tiges et le nombre de grappes appartiennent au modèle.',
  },
  roof_kalai_orev: {
    title: 'Ma’aké et Kolé Orev',
    dimension: 'Parapet 3 coudées · 1,44 m. Lame de fer 1 coudée · 0,48 m',
    summary: 'Rambam · lame continue de fer d’une coudée sur le parapet. Rachi · plaques de fer garnies de clous pointus.',
    reconciliation: 'Rambam, Beit HaBe’hira 4:3. Rachi sur Chabbat 90a et Arakhin 6a. L’espacement des clous est indicatif.',
  },
  ulam: {
    title: 'Oulam · vestibule d’entrée',
    dimension: '20 coudées de large × 11 de profondeur · 9,6 × 5,28 m',
    summary:
      'Le vestibule se situe entre les colonnes et les portes du Héikhal. Deux tables pour les pains encadrent son accès ouvert. À Beith Ha’Halifoth, chaque garde sacerdotale avait sa niche dans le mur pour ses couteaux d’abattage (’halafim). La maquette montre 12 niches de chaque côté, avec les couteaux empilés à plat sur des plateaux de cèdre. Les 24 sont ouvertes dans le Temple d’Ezra et le Troisième Temple. Seule la maquette du Temple d’Hérode montre la niche de Bilga (15) murée. Selon la lecture du Mélékheth Chelomo, on peut aussi voir sous les niches du sud un coffre fermé servant de gueniza aux couteaux ébréchés.',
    reconciliation:
      'Le Second Temple (Bayith Chéni) présente l’ouverture de vingt coudées de Midoth 3:7. Dans le Troisième Temple (Bayith Chlichi), deux épaulements de trois coudées dégagent quatorze coudées libres. Les deux modèles présentent les cinq linteaux, les tirants de cèdre, les chaînes d’or et les couronnes.',
  },
  heichal_doors: {
    title: 'Portes repliables du Héikhal',
    dimension: 'Ouverture 10 × 20 coudées · 4,8 × 9,6 m',
    summary:
      'Quatre vantaux plaqués d’or s’ouvrent dans l’embrasure et se replient contre le mur intérieur. Observez les kérouvim, les palmiers, les bossettes et les anneaux de tirage.',
    reconciliation:
      'Les châssis en cèdre, la surface repoussée, les poignées et la position ouverte pour la visite sont des choix du modèle. Le Premier Temple (Mélakhim I 6:31–32 : portes repliables en bois d’olivier doré, avec la Parokheth et les chaînes d’or de 6:21) et le Troisième Temple (Yechezkel 41:23–25 : deux portes composées chacune de deux vantaux repliables) modélisent tous deux des portes du Dvir repliables aux côtés de la Parokheth. Les rideaux écartés dans les Temples Chlichi et Richon constituent une convention de visualisation. La Chitta des doubles Parokhoth repliées en sens opposé (Amah Traksin) restitue la disposition de Yoma 5:1.',
  },
  heichal: {
    title: 'Héikhal · Lieu Saint',
    dimension: '40 × 20 × 40 coudées (Chéni/Chlichi ; hauteur du Richon : 30 coudées)',
    summary:
      'La salle revêtue d’or (haute de 40 coudées dans les Deuxième et Troisième Temples ; 30 coudées dans le Premier Temple selon Mélakhim I 6:2) abrite la Ménora au sud, le Choul’han au nord et l’autel de l’encens plus à l’est.',
    reconciliation:
      'Les corniches dorées et le plafond à caissons rythment les parois pour la présentation visuelle. Yoma 33b et Mena’hoth 99a placent le Choul’han et la Ménora à 2½ coudées libres des murs nord et sud ; le modèle mesure cet espace libre de 2½ coudées entre chaque mur et le bord extérieur de chaque ustensile. Mélakhim I 6:18 mentionne des péka’im (gourdes) et des p’touri tsitsim (fleurs épanouies) sculptés sur les parois ; ils accompagnent les kérouvim à double profil et les palmiers de Yechezkel 41:18–19 dans le motif mural.',
  },
  clerestory_windows: {
    title: 'Hautes fenêtres évasées vers l’extérieur',
    dimension: 'Dix ouvertures intérieures de 3 × 8 coudées · 1,44 × 3,84 m',
    summary:
      'Cinq ouvertures hautes sur chaque flanc s’évasent vers l’extérieur. Les rais de lumière visibles dans la salle résultent d’un effet d’éclairage.',
    reconciliation:
      'Le nombre d’ouvertures, leur hauteur à Y = 37–45 coudées, les contreforts et les faisceaux lumineux sont des choix cinématographiques.',
  },
  paroches: {
    title: 'Parokheth · cloison tissée',
    dimension: 'Cloison de 2 coudées · 0,96 m. Passage large de 6 coudées · 2,88 m',
    summary:
      'Des panneaux drapés sur les deux faces de la cloison encadrent une vue centrale vers le Dvir. La Parokheth est tissée en Maassé ‘Hochev à partir de quatre fils mats (tékhélèth, argaman, tolaath chani et chèch) sans fil d’or (Chémoth 26:31 ; Yoma 71b–72b). Le panneau des Chittoth fait basculer en direct la Parokheth 3D entre Rachi (avec Gour Aryé, Mizra’hi et Siftéi ‘Hakhamim : lion à l’est, aigle à l’ouest) et le Rambam (Hilkhot Kléi HaMikdach 8:15, sans nommer d’animal particulier ; Késsef Michné, Michné LaMélekh et Malbim : la même figure tissée sur les deux faces, représentée des deux côtés par le tissage illustratif du lion du modèle).',
    reconciliation:
      'L’ouverture centrale de quatre coudées, les embrasses, l’espacement des anneaux et les montants en cèdre facilitent le regard de la caméra. Historiquement, les passages (peroutsa) se trouvaient aux extrémités opposées. Chémoth 26:32 prescrit des colonnes en bois de chittim (acacia). Utilisez l’option Tissage Maassé ‘Hochev pour comparer le lion et l’aigle sur faces opposées selon Rachi avec la lecture à faces identiques du Rambam (illustrée par le tissage du lion du modèle sur les deux faces de la Parokheth 3D selon le Malbim et le Michné LaMélekh).',
  },
  maaseh_choshev_weave: {
    title: 'Maassé ‘Hochev · Tapisserie tissée aux Kérouvim (Parokheth et Yéri’oth)',
    dimension: '4 fils mats (tékhélèth, argaman, tolaath chani, chèch) · fil de 24 brins · sans or',
    summary:
      'La Torah ordonne de tisser tant les dix tentures intérieures du Michkan (Yéri’oth HaMichkan, au Michkan, à Chilo et à Guivon) que la Parokheth séparant le Kodesh du Kodesh HaKodachim à toutes les époques avec des kérouvim en Maassé ‘Hochev, strictement en quatre fils teints — tékhélèth, argaman, tolaath chani et lin blanc retors chèch — sans aucun fil d’or (Chémoth 26:1, 31 ; Yoma 71b–72b). Deux grandes opinions halakhiques expliquent Maassé ‘Hochev : (1) Rachi sur Chémoth 26:1 et Yoma 72b (commenté par les grands commentateurs de Rachi : Gour Aryé, Mizra’hi et Siftéi ‘Hakhamim) enseigne deux figures contrastées sur des faces opposées (chnéi partsoufim) — un lion d’un côté et un aigle de l’autre — contrairement à Maassé Rokem, broderie à l’aiguille qui montre la même figure des deux côtés (Rachi sur Chémoth 26:36 et Yoma 72b) ; parmi ses commentateurs, Mizra’hi traite lion et aigle comme des exemples non exclusifs (lav davka), Gour Aryé exige deux figures distinctes, et Siftéi ‘Hakhamim tient précisément ces formes de la Merkava (davka) ; (2) le Rambam (Hilkhot Kléi HaMikdach 8:15, sans nommer d’animal), dont le Késsef Michné précise qu’il lit la Guémara littéralement face à Rachi et qu’analysent le Michné LaMélekh (Yérouchalmi Chékalim 8:2) et le Malbim (Chémoth 26:1), tranche que Maassé Rokem et Maassé ‘Hochev sont tous deux faits par tissage au métier : Rokem est visible sur une seule face, tandis que Maassé ‘Hochev affiche la même figure tissée sur les deux faces, endroit et envers (illustrée par « lion d’un côté et lion de l’autre » chez le Malbim citant le Michné LaMélekh, avec forme de kérouvim là où le verset précise kérouvim).',
    reconciliation:
      'Par défaut, la Parokheth 3D affiche le lion tissé en quatre fils mats à l’est et l’aigle à l’ouest selon Rachi (sans or). Passer la chitta Tissage Maassé ‘Hochev au Rambam reflète symétriquement le tissage illustratif du lion du modèle sur la face ouest dans les sept époques (le Rambam 8:15 ne nommant aucun animal particulier, illustrant le Malbim et le Michné LaMélekh). Au Michkan, à Chilo et à Guivon, le dais des Yéri’oth est rendu comme une seule toile recto-verso ; la démonstration des deux faces se voit donc directement sur la Parokheth 3D.',
  },
  kodesh_hakodashim: {
    title: 'Kodesh HaKodachim · Dvir',
    dimension: '20 × 20 × 20 coudées · 9,6 × 9,6 × 9,6 m',
    summary:
      'La salle la plus intérieure associe un plan carré à la hauteur cubique antérieure et à un revêtement d’or.',
    reconciliation:
      'Le quadrillage du plafond et les registres muraux sont illustratifs. Seule la caméra pénètre dans la salle.',
  },
  even_hashtiyah: {
    title: 'Even HaChtiya · Pierre de Fondation',
    dimension: '3 etsbaoth · ⅛ coudée · 0,06 m au-dessus du sol',
    summary:
      'Un affleurement bas soutient l’Arche à Y = 10,125 coudées dans le Troisième Temple (Y = 22,205 dans le Second Temple ; Y = 0,205 dans le Premier Temple). Son emprise dans le modèle est de 2½ × 4 coudées (1,2 × 1,92 m).',
    reconciliation:
      'Par défaut, le constructeur centre le rocher et l’Arche en X = −124. Une option facultative déplace les deux de cinq coudées vers l’ouest, en X = −129 (voir Even HaChtiya · emplacement occidental selon le Rambam), afin de représenter la position occidentale retenue par le Rambam. Le contour exact et le décalage sont interprétatifs. La coupe souterraine des Matmoniyoth montre également la galerie sinueuse orientale menant vers Lichkat Dir HaEtsim, conciliant les deux traditions de ‘Hazal relatives à la dissimulation de l’Aron : sous le Dvir (Yoma 53b) et sous Dir HaEtsim (Chékalim 6:1–2, Yoma 54a).',
  },
  even_hashtiyah_west: {
    title: 'Even HaChtiya · emplacement occidental selon le Rambam',
    dimension: 'Reconstitution du modèle : 5 coudées à l’ouest du centre (X = −129)',
    summary:
      'Le Rambam situe la Pierre de Fondation et l’Arche dans la partie occidentale du Kodesh HaKodachim sans préciser de distance chiffrée. Cette option déplace la pierre, l’Arche, les kérouvim et les objets sacrés de cinq coudées vers l’ouest tout en prolongeant les barres de l’Arche jusqu’à presser la Parokheth.',
    reconciliation:
      'Parce que le Rambam écrit seulement « à son ouest » sans mentionner de mesure exacte, le décalage de cinq coudées vers X = −129 constitue explicitement une reconstitution du modèle.',
  },
  rambam_nested_taim: {
    title: 'Ta’im et Yétsi’im imbriqués selon le Rambam',
    dimension: '5 espaces imbriqués (6/6/5/3/5 = 25 coudées) · Yétsi’im 5/6/7 coudées',
    summary:
      'Suivant le dessin autographe du Rambam, cinq espaces creux parallèles imbriqués encadrent chaque flanc de la Maison sur trois niveaux (15 au nord, 15 au sud, 8 à l’ouest = 38 Ta’im), avec la salle aux cinq portes à l’étage médian au-dessus de la Méssiba et des galeries extérieures Yétsi’im comprises à l’intérieur des flancs effilés.',
    reconciliation:
      'Couplé à l’emprise effilée en silhouette de lion afin que les Yétsi’im de 5, 6 et 7 coudées demeurent strictement à l’intérieur du mur de flanc extérieur (42 coudées). Les cloisons de 0,8 coudée et l’entrée pichpech en X = −100 sont des reconstitutions.',
  },
  sheni_gag_hataim: {
    title: 'Toits des Ta’im et chemin vers l’Aliya',
    dimension: 'Aliya haute de 40 coudées · reconstitué : toits plats à 45 coudées au-dessus du sol, Aliya large de 32 coudées, parapet inférieur de 3 coudées',
    summary:
      'La Méssiba monte le long du nord jusqu’aux toits des Ta’im. De là, le chemin contourne l’ouest et le sud jusqu’à la porte de l’Aliya, qui s’ouvre au sud. Selon Rabbi Chémaya, il passe sur les toits des Ta’im jusqu’à une porte située entre le Kodesh HaKodachim et le Héikhal. Le modèle peut donc montrer l’Aliya seule au-dessus de toits à ciel ouvert. Le Rambam place tout le circuit dans les chambres qui entourent le Héikhal ; le modèle montre donc la Maison d’un seul bloc.',
    reconciliation:
      'La forme en gradins est une reconstitution à partir des paroles de Rabbi Chémaya. Les toits plats à 45 coudées au-dessus du sol, les murs de six coudées qui donnent à l’Aliya 32 coudées de large et le Maaké de 3 coudées des toits inférieurs appartiennent au modèle ; aucune source citée ici n’en donne la mesure. Les mâts suivent Rabbi Chémaya et non le Roch. La forme que décrit le Tiféreth Israël, avec des toits en pente et une seconde rampe, n’est pas modélisée. Dans l’autre forme aussi, des murs extérieurs montant sur toute la hauteur de la Maison sont une déduction tirée des paroles du Rambam. Le muret autour de l’escalier, l’encadrement de la porte et l’évacuation d’eau sont illustratifs.',
    citationNotes: [
      { work: 'Michna Midoth', note: 'Décrit le chemin : par la Méssiba jusqu’aux toits des Ta’im, le long de l’ouest et du sud, jusqu’à la porte de l’Aliya, qui s’ouvre au sud. Deux mâts de cèdre près de la porte mènent au toit.' },
      { work: 'Michna Midoth', note: 'Compte quarante coudées pour l’Aliya, cinq pour son plafond, trois pour le Maaké et une pour le Kaleh Orev.' },
      { work: 'Rabbi Chémaya sur Midoth', note: 'Explique que l’on marche au nord et au sud du Héikhal sur les toits des Ta’im, jusqu’à une porte située entre le Kodesh HaKodachim et le Héikhal. À l’intérieur de la porte se dressent deux mâts, épais en bas et minces en haut, reliés par des barreaux.' },
      { work: 'Roch sur Midoth', note: 'Fait aussi passer le chemin sur le toit du Ta, à l’ouest et au sud. Les deux mâts se trouvent à l’extérieur de la porte de l’Aliya, et des appuis pour le pied y sont creusés.' },
      { work: 'Tiféreth Israël sur Midoth', note: 'Décrit une autre forme. La rampe du nord atteint les toits des Ta’im de l’ouest, et une seconde rampe monte de l’angle sud-ouest, au-dessus des toits du sud, jusqu’à la porte. Les toits descendent vers le sud. Ils sont plus bas que les 40 coudées du Héikhal, pour laisser la place à ses fenêtres, et le mur au-dessus d’eux a quatre coudées d’épaisseur (Boaz).' },
      { work: 'Rambam, Commentaire de la Michna, Midoth', note: 'Indique que le circuit autour du Héikhal jusqu’à l’Aliya se trouve dans les chambres qui l’entourent.' },
    ],
  },
  azarah_amah_channel: {
    title: 'Amah de l’Azara · canal d’évacuation du sang',
    dimension: '1 coudée de large · 0,48 m · du sud de l’Azara au Cédron',
    summary:
      'Un canal d’eau encastré d’une coudée, alimenté depuis Ein Éitam, traverse le sol méridional d’Ezrat Kohanim jusqu’au dalot grillagé près du Doukhan, recueille l’affluent nord des drains sud-ouest (Chitin) de l’autel et s’écoule vers l’est dans la vallée du Cédron. Pour laver le dallage de marbre de l’Azara (même le Chabbat, p. ex. la veille de Pessa’h), les Kohanim bouchaient la sortie (pekak) afin que l’eau déborde et rince toute la cour, puis retiraient le bouchon vers le Cédron (Pessa’him 64a).',
    reconciliation:
      'L’affluent nord des Chitin (X = −29,6 à −28,6) émerge en Z = 19,5 afin de contourner le Kiyor, les tables du Kévech et la rampe latérale ouest, puis se jette dans le canal est–ouest ; les Rayons X souterrains suivent sa prolongation sous les parvis orientaux jusqu’au Cédron. Le tracé exact est une restitution.',
  },
  moked_mikveh_tunnel: {
    title: 'Beith HaMokèd · passage souterrain et mikvé',
    dimension: 'Escalier à 3 volées jusqu’à Y = −8,55 coudées · salle de mikvé voûtée',
    summary:
      'Depuis la chambre nord-ouest de Beith HaMokèd, une descente sinueuse à trois volées passe sous le podium nord et l’esplanade hérodienne dans un couloir souterrain éclairé à la lampe menant au Beith HaTévila voûté, doté d’un bassin d’immersion, d’un foyer de chauffage et d’une alcôve privée.',
    reconciliation:
      'La Michna précise la séquence du passage, des lampes, du bain et du foyer sans indiquer le nombre de volées d’escalier, les profondeurs ni les dimensions de la voûte. Toutes les coordonnées souterraines sont des reconstitutions maintenues sous le dallage de l’esplanade.',
  },
  shitin_vault: {
    title: 'Chitin · voûte souterraine des libations',
    dimension: 'Cavité voûtée de 5 × 4,8 coudées · deux puits de drainage · accès 1 × 1 coudée',
    summary:
      'Directement sous l’angle sud-ouest de l’autel et de sa dalle de marbre à anneau d’une coudée sur une coudée s’ouvre une cavité souterraine voûtée en pierre. Deux conduits verticaux descendent des orifices en « narines » jusqu’au fond du bassin humecté de vin, à côté d’un puits d’accès à degrés utilisé pour descendre nettoyer les Chitin.',
    reconciliation:
      'Les sources primaires établissent les drains en narines, la dalle à anneau de 1 × 1 coudée et la profonde cavité sous-jacente sans préciser les dimensions exactes de la voûte. La largeur de la chambre, le profil de l’arc, les prises pour les pieds et le conduit d’évacuation sont des reconstitutions architecturales.',
  },
  kipin_undercroft: {
    title: 'Kipin al Gabei Kipin · double étage d’arches',
    dimension: 'Voûtes décalées à double niveau · pilier sur clef de voûte',
    summary:
      'Sous-sol creux bâti d’arches décalées superposées sous le sol de l’Azara. Chaque pilier supérieur prend naissance directement au-dessus de la clef d’une voûte inférieure, interrompant toute trajectoire verticale continue afin qu’une tombe dissimulée en profondeur (kéver ha-téhom) ne puisse jamais transmettre de touma vers le haut.',
    reconciliation: 'Para 3:3 et 3:6 et le Rambam (Beit HaBe’hira 5:1) décrivent les voûtes. L’autel repose sur la terre ferme, sans arche ni tunnel dessous (Zeva’him 61b–62a).',
  },
  bor_hagolah_cisterns: {
    title: 'Bor HaGola et Bor HaGadol · citernes d’eau',
    dimension: 'Citernes voûtées · puits de la roue de puisage · entrée d’Amas HaMayim',
    summary:
      'Directement sous Lichkat HaGola s’étend la citerne souterraine en pierre de Bor HaGola, reliée par son puits circulaire maçonné à la roue de puisage en bois située au-dessus. À proximité, sous l’Azara sud, se trouve le réservoir à double voûte de Bor HaGadol, alimenté par l’aqueduc Amas HaMayim venant d’Ein Éitam.',
    reconciliation:
      'Les sources attestent la margelle du puits, la roue montée et l’alimentation en eau de l’Azara sans consigner les dimensions souterraines des citernes ni le nombre de piliers. L’emprise des chambres, les voûtes en berceau et les amorces d’aqueduc sont des reconstitutions placées sous la dalle de l’Azara.',
  },
  moked_tadi_tunnel: {
    title: 'Alcôve Beith HaKissè et tunnel de Chaar Tadi',
    dimension: 'Sortie voûtée souterraine · motif de Tadi à pierres inclinées',
    summary:
      'Au-delà de Beith HaTévila se trouve la digne alcôve en retrait de Beith HaKissè derrière sa porte d’intimité fermée en cèdre, tandis que le couloir voûté de la Méssiba se prolonge vers le nord sous l’esplanade jusqu’à la sortie septentrionale de Chaar Tadi, couronnée de deux pierres inclinées faisant écho à la porte supérieure.',
    reconciliation:
      'La Michna décrit la séquence rituelle et la forme de la porte de Tadi sans indiquer les coordonnées ni la longueur exacte du tunnel. L’alignement du couloir souterrain, l’espacement des lampes et la sortie nord en escalier vers le mur hérodien sont des reconstitutions maintenues sous la dalle de l’esplanade.',
  },
  leviim_instrument_vaults: {
    title: 'Voûtes des Léviim · réserves accessibles d’instruments',
    dimension: '2 voûtes · 9 × 11 coudées chacune · 4 portes voûtées',
    summary:
      'Des chambres creusées directement sous Ezrat Israël s’ouvrent vers l’est au niveau du sol sur Ezrat Nachim par quatre portes voûtées. À l’intérieur se trouvent un dallage de marbre, des rayonnages en cèdre, des harpes, des lyres et des cymbales en bronze empilées, éclairés par des lampes à huile murales.',
    reconciliation:
      'Les intérieurs des voûtes, le nombre de portes (deux par côté) et les appliques de lampes sont des reconstitutions calibrées pour s’inscrire sous la dénivellation de 7½ coudées entre Ezrat Nachim et Ezrat Israël.',
  },
  taim_side_chambers: {
    title: 'Ta’im · chambres latérales et Mouna’h',
    dimension: 'Largeurs intérieures : 4 / 5 / 6 coudées · 1,92 / 2,4 / 2,88 m',
    summary:
      'Cinq cellules au nord, cinq au sud et une à l’ouest sur chacun des trois niveaux donnent 33 salles. Le mur intérieur se retire à mesure que chaque étage s’élargit.',
    subDetails: [
      {
        label: 'Redans et terrasses supérieures',
      },
      {
        label: 'Loulim · précédent d’accès',
      },
      {
        label: 'Mouna’h · marge jouxtant les cellules',
        dimension: '5 coudées · 2,4 m',
      },
    ],
    reconciliation:
      'La scène utilise des niveaux de sept coudées et des travées latérales de douze coudées. Les cloisons de cinq coudées figurant dans le calcul plus long de Rachi en mesurent deux ici.',
  },
  gizrah: {
    title: 'Guizra · cour occidentale de ce plan',
    dimension: '20 coudées · 9,6 m dégagés',
    summary:
      'Un espace dallé sépare le soubassement arrière de la Maison de l’édifice occidental.',
    reconciliation:
      'Ici, la cour occupe les vingt coudées restantes sur cent après le bloc occidental. Appeler cet espace Guizra relève d’une désignation interprétative.',
  },
  binyan_achorai: {
    title: 'Binyan A’horai · édifice occidental',
    dimension: '80 × 100 coudées · 38,4 × 48 m extérieur. 70 × 90 coudées · 33,6 × 43,2 m intérieur',
    summary:
      'Des murs de cinq coudées achèvent l’emprise. Le bord occidental partage le soubassement périmétrique pour clore le plan de 500 coudées.',
    reconciliation:
      'Une structure occidentale indépendante suit le Gaon de Vilna (Biour HaGra), Tossefoth Yom Tov (Tsourat HaBayith §§20–21) et Abarbanel, tandis que Rachi, Radak et Malbim intègrent ces mesures dans le Sanctuaire et ses cellules (sélectionnable dans le panneau des Chittoth). Le socle, la porte est, les deux volées d’escalier, les fenêtres supérieures et le toit à Y = 36 sont des choix du modèle.',
  },
  prophetic_spring: {
    title: 'Source jaillissant du seuil',
    dimension: 'Largeur nominale à la source : 0,6 coudée · 0,288 m',
    summary:
      'L’eau jaillit sous le côté sud du seuil, passe au sud de l’autel et s’écoule vers l’est en direction de la vallée. Selon le Metsoudat David, suivi par le modèle, elle sort par la porte orientale ; d’autres commentateurs la font sortir au flanc sud du Har HaBayith ou par la Porte des Eaux.',
    reconciliation:
      'La sortie par la porte orientale suit le Metsoudat David sur 47:1. Le canal, les passages à degrés, le tronçon caché sous la rampe, le relief du Cédron et la teinte turquoise sont mis en scène. Les drains de l’autel en sont distincts.',
  },
  marble_wave_wall: {
    title: 'Assises de marbre en vagues',
    dimension: 'Relief nominal de 0,08 coudée · 0,0384 m',
    summary: 'Rachi · chich vert, marmora blanc et ka’hal bleu. Rabbénou Guerchom · chich blanc, marmora veiné et ka’hal noir.',
    reconciliation: 'Les assises ondulantes alternent deux ou trois pierres (Soucca 51b, Baba Batra 4a). Les teintes sont indicatives.',
  },
  jerusalem_limestone: {
    title: 'Maçonnerie en pierre calcaire taillée',
    summary:
      'De grands blocs pâles forment le soubassement de soutènement, l’enceinte et les murs des portes. Les joints et les arêtes taillées évoquent la pierre de taille de Jérusalem.',
    reconciliation:
      'L’apparence du calcaire local (#E7DCC5), les ciselures de style hérodien et les assises sont des choix visuels. L’autel obéit à des exigences lithiques distinctes.',
  },
  pure_gold_relief: {
    title: 'Revêtement d’or et reliefs sculptés',
    summary:
      'Kérouvim et palmiers se répètent sur les parois dorées intérieures et les portes. L’or souligne également les moulures, les sols et les caissons.',
    reconciliation:
      'La teinte chaude #F4C458 représente l’or. Les appellations zahav tahor et Parvayim ne définissent pas un titrage moderne en carats ni une nuance mesurée unique.',
  },
  corinthian_bronze: {
    title: 'Cuivre poli et bronze',
    summary:
      'La même finition bronze chaleureuse habille les portes orientales, les colonnes du porche et le Kiyor.',
    reconciliation:
      '« Bronze corinthien » est un nom de matériau utilisé par le moteur de rendu pour #B87943. Les textes n’établissent pas un alliage commun pour ces objets.',
  },
  lebanon_cedar: {
    title: 'Cèdre du Liban et autres bois',
    summary:
      'Des poutres et panneaux couleur cèdre encadrent le plafond du porche. La tradition relative aux ustensiles distingue l’acacia du bois d’olivier des grands kérouvim.',
    subDetails: [
      {
        label: 'Acacia · chittim',
      },
      {
        label: 'Bois d’olivier · atsei chémen',
      },
    ],
    reconciliation:
      'Les teintes cèdre #905234, bois d’olivier #BD9157 et acacia #985B37 sont des références de palette. Plusieurs âmes recouvertes ne sont consignées que dans les données de conception.',
  },
  altar_whitewash_sid: {
    title: 'Pierres entières et badigeon de chaux',
    summary:
      'Une surface pâle et continue recouvre l’autel et la rampe. La ligne rouge de séparation s’y détache nettement.',
    reconciliation:
      'La texture de l’enduit et sa luminosité sous une lumière changeante sont des choix du modèle.',
  },
  four_sacred_dyes: {
    title: 'Trois fils teints et lin fin',
    summary:
      'Le rideau et les broderies unissent bleu, pourpre, écarlate et lin pâle. Chèch désigne une fibre ainsi qu’un retordage de fil.',
    subDetails: [
      {
        label: 'Tékhéleth · bleu #234CA4',
      },
      {
        label: 'Argaman · pourpre #783474',
      },
      {
        label: 'Tolaat Chani · écarlate #B42238',
      },
      {
        label: 'Chèch · lin #FFF8E8',
      },
    ],
    reconciliation:
      'Il s’agit d’échantillons graphiques. Les textures textiles, les ombres et le rendu des fils varient.',
  },
  silver: {
    title: 'Garnitures et instruments en argent',
    summary:
      'La table à l’ouest de la rampe, les coupes et les trompettes des Kohanim renvoient un éclat argenté froid.',
    reconciliation:
      'La référence argent #CED8DF et le poli des surfaces sont illustratifs.',
  },
  aron_habris: {
    title: 'Aron HaBrith · Arche de l’Alliance',
    dimension: '2½ × 1½ × 1½ coudées · 1,2 × 0,72 × 0,72 m',
    summary:
      'L’Arche repose sur la pierre sous deux paires d’ailes. Son grand axe est orienté nord–sud et ses barres s’étendent d’est en ouest.',
    subDetails: [
      {
        label: 'Coffre d’acacia doublé d’or',
      },
      {
        label: 'Zer Zahav · couronne périphérique',
      },
      {
        label: 'Quatre anneaux et deux Badim',
        dimension: 'Barres de la Maison : 10 coudées · 4,8 m ; celles du Michkan sont distinctes',
      },
      {
        label: 'Kaporet · couvercle en or',
        dimension: '2½ × 1½ × ⅙ coudées · 1,2 × 0,72 × 0,08 m',
      },
      {
        label: 'Deux Kérouvim solidaires',
      },
      {
        label: 'Deux Lou’hoth à l’intérieur',
        dimension: 'Chacune 1 × 1 × ½ coudée · 0,48 × 0,48 × 0,24 m',
      },
      {
        label: 'Séfer Torah aux côtés des Tables',
      },
      {
        label: 'Tsintseneth HaMan · jarre placée à côté',
      },
      {
        label: 'Maté Aharon · bâton placé à côté',
      },
    ],
    reconciliation:
      'La présentation restaurée réunit plusieurs périodes. Le contenu se trouve à l’intérieur du coffre fermé. La jarre et le bâton se tiennent à l’extérieur ; les finitions exactes, attitudes et emplacements sont illustratifs.',
  },
  solomon_cheruvim: {
    title: 'Grands Kérouvim de Chélomo',
    dimension: 'Chacun 10 coudées de haut et d’envergure · 4,8 m. Chaque aile 5 coudées · 2,4 m',
    summary:
      'Deux grandes figures en bois d’olivier recouvert d’or traversent toute la largeur du Dvir. Les ailes intérieures se touchent tandis que les pointes extérieures atteignent les murs opposés.',
    reconciliation:
      'Mélakhim I 6:23–28 décrit la paire de dix coudées en bois d’olivier réalisée par Chélomo pour le Premier Temple, tandis que Yechezkel 41 n’en fait pas mention pour le Troisième Temple (elles figurent dans le modèle du Troisième Temple par choix pédagogique). Leurs plumes courbes, leurs visages juvéniles (maassé tsa’atsou’im, Divrei HaYamim II 3:10 ; Rachbam, Bava Batra 99a) et leurs vêtements sont illustratifs.',
  },
  menorah: {
    title: 'Ménora · sept lampes',
    dimension: '18 téfa’him · 3 coudées · 1,44 m jusqu’aux supports. Envergure du modèle : 2 coudées (12 téfa’him) · 0,96 m',
    summary:
      'Six branches droites s’élèvent par paires depuis un fût central placé côté sud. Les sept lampes s’alignent du nord au sud.',
    subDetails: [
      {
        label: 'Trépied et fût central',
      },
      {
        label: 'Six branches diagonales',
      },
      {
        label: '22 Guévi’im · coupes en amande',
      },
      {
        label: '11 Kaftorim · boutons',
      },
      {
        label: '9 Péra’him · fleurs',
      },
      {
        label: 'Sept Néiroth et le Ner Ma’aravi',
      },
      {
        label: 'Even HaMa’aloth · trois marches',
      },
      {
        label: 'Melka’hayim et Ma’hta · pincettes et pelle',
      },
      {
        label: 'Kouz · ustensile de nettoyage en or',
      },
      {
        label: 'Baza’h · mesure d’huile d’un demi-log',
      },
      {
        label: 'Téni · panier à cendres en or',
      },
    ],
    reconciliation:
      'Les pieds sculptés, les profils ornementaux, la longueur des outils et l’animation des flammes sont illustratifs.',
  },
  shulchan: {
    title: 'Choul’han et Lé’hem HaPanim',
    dimension: '2 × 1 × 1½ coudées · 0,96 × 0,48 × 0,72 m',
    summary:
      'Deux piles de six pains reposent sur la table placée au nord. Son grand axe est orienté est–ouest.',
    subDetails: [
      {
        label: 'Misguéret et Zer Zahav',
      },
      {
        label: 'Quatre Sénifim',
      },
      {
        label: '28 Kanim · demi-tubes creux',
      },
      {
        label: 'Douze pains pliés',
        dimension: 'À plat : 0,8 × 0,4 m. Enveloppe pliée du modèle : 0,432 × 0,48 × 0,16 m',
      },
      {
        label: 'Deux Bazikhei Levona',
      },
    ],
    reconciliation:
      'La scène restitue approximativement l’épaisseur, la couleur et la texture du pain plié. Les tubes illustrent la disposition assemblée ; leur retrait et leur remise en place relèvent d’opérations distinctes (Temidin OuMoussafin 5:11).',
  },
  mizbeach_hazahav: {
    title: 'Mizbéa’h HaZahav · autel de l’encens',
    dimension: '1 × 1 × 2 coudées · 0,48 × 0,48 × 0,96 m',
    summary:
      'Un autel carré en or se dresse entre le candélabre et la table, quatre coudées plus à l’est dans cette scène.',
    subDetails: [
      {
        label: 'Quatre cornes et Zer Zahav',
      },
      {
        label: 'Braises et Kétoreth s’élevant',
      },
    ],
    reconciliation:
      'La scène par défaut adopte la mesure de 1 × 1 × 2 coudées indiquée dans Chémoth (Beith HaBé’hira 3:17). L’option Chitta restitue l’autel à encens de 2 × 2 × 3 coudées de Yechezkel 41:22 sous forme d’une âme de bois intégralement recouverte d’or pur selon ‘Haguiga 27a, Radak et Malbim — jamais en bois nu exposé.',
  },
  mizbeach_haolah: {
    title: 'Mizbéa’h HaOla · autel extérieur',
    dimension: 'Largeurs des étages : 32 / 30⅓ / 28⅔ coudées · 15,36 / 14,56 / 13,76 m',
    summary:
      'Deux retraits de cinq téfa’him rétrécissent l’autel vers la surface de feu de 24⅔ coudées. La plate-forme s’élève à 53 téfa’him au-dessus du parvis et le sommet des cornes atteint 58 téfa’him.',
    subDetails: [
      {
        label: 'Yessod · socle saillant',
        dimension: 'Sommet à 5 téfa’him · 0,4 m',
      },
      {
        label: 'Sovev · corniche faisant le tour',
        dimension: 'Sommet à 35 téfa’him · 2,8 m',
      },
      {
        label: '‘Hout HaSikra · ligne écarlate',
        dimension: 'Axe à 29 téfa’him · 2,32 m',
      },
      {
        label: 'Plateau du foyer et bande de marche',
        dimension: 'Plate-forme à 53 téfa’him · 4,24 m',
      },
      {
        label: 'Quatre Karnot creuses',
        dimension: 'Chacune 0,48 × 0,48 × 0,4 m',
      },
      {
        label: 'Trois Ma’arakhoth',
      },
      {
        label: 'Tapoua’h · monticule de cendres',
        dimension: 'Modèle : 5 × 5 × 1,8 coudées · 2,4 × 2,4 × 0,864 m',
      },
      {
        label: 'Colonne de fumée verticale',
      },
      {
        label: 'Chitin · drains sud-ouest',
      },
    ],
    reconciliation:
      'Emploie les retraits exacts de cinq téfa’him selon le Rambam (32, 30⅓ et 28⅔ coudées ; aire de feu de 24⅔ coudées) ainsi que ses hauteurs en téfa’him. Midoth 3:1 arrondit les largeurs supérieures à 30, 28 et 24 coudées.',
  },
  kevesh: {
    title: 'Kévech · rampe sud',
    dimension: 'Développement horizontal du modèle : 32 × 16 coudées · 15,36 × 7,68 m',
    summary:
      'Une rampe continue monte vers le nord jusqu’au foyer. Deux étroites branches secondaires rejoignent le socle et la corniche.',
    subDetails: [
      {
        label: 'Kévech HaYessod et Kévech HaSovev',
      },
      {
        label: 'Ravouva · renfoncement occidental',
      },
      {
        label: 'Deux tables à l’ouest de la rampe',
        dimension: 'Chaque table du modèle : 2 × 1 × 1½ coudées · 0,96 × 0,48 × 0,72 m',
      },
    ],
    reconciliation:
      'Le tracé affecte 32 coudées à la projection complète. Le Rambam distingue trente coudées au sol. L’écart de 0,04 coudée (19,2 mm), la pente et l’angle des branches sont dessinés pour garantir le dégagement.',
  },
  kiyor: {
    title: 'Kiyor et Kano · bassin et socle',
    dimension: 'Diamètre du bassin : 4, hauteur : 2 coudées · 1,92 × 0,96 m',
    summary:
      'Un bassin en cuivre se tient au sud de la ligne reliant l’autel au porche. Douze becs entourent sa vasque.',
    subDetails: [
      {
        label: 'Kano · socle',
        dimension: 'Modèle : 3 de large × 1 de haut en coudées · 1,44 × 0,48 m',
      },
      {
        label: 'Douze Dadim',
      },
      {
        label: 'Moukhni · mécanisme de levage',
        dimension: 'Diamètre de la roue du modèle : 3½ coudées · 1,68 m',
      },
    ],
    reconciliation:
      'Les dimensions de la vasque, le bassin de récupération en pierre, la roue mobile et les filets d’eau visibles illustrent le service sans reconstituer un réseau hydraulique complet.',
  },
  beis_hamitbachayim: {
    title: 'Beith HaMitba’haïm · aire de service nord',
    summary: 'Au nord de l’autel, 24 anneaux au sol (Tabaoth), un par garde sacerdotale, côtoient huit poteaux bas coiffés de cèdre et huit tables de marbre disposées entre les poteaux (Midoth 3:5). Dans les modèles du Second Temple à l’époque d’Ezra et du Troisième Temple, les 24 anneaux forment des arcs de cercle verticaux. Chaque demi-anneau pivote à une extrémité et s’ouvre à l’autre pour laisser passer le cou de l’animal avant la che’hita (Rachi sur Soucca 56a, Bartenoura sur Soucca 5:8 et Tiféreth Israël sur Tamid 4:1). Yo’hanan Cohen Gadol installa les anneaux (Sota 48a).',
    subDetails: [
      {
        label: '24 Tabaoth · demi-anneaux semi-circulaires de sol',
      },
      {
        label: 'Anneau n° 15 · garde de Bilga',
      },
      {
        label: 'Huit Nanasim et Ankalioth',
        dimension: 'Poteaux du modèle : 4 coudées · 1,92 m de haut',
      },
      {
        label: 'Huit tables de marbre entre les poteaux',
        dimension: 'Chaque table du modèle : 2 × 1½ × 1½ coudées · 0,96 × 0,72 × 0,72 m',
      },
    ],
    reconciliation:
      'Seul le modèle du Second Temple à l’époque d’Hérode présente 23 anneaux mobiles et un anneau immobilisé par des brides en fer forgé. L’anneau n° 15 revient à Bilga, quinzième garde (I Chroniques 24:14). Ezra a vécu avant que les Sages n’imposent cette sanction à Bilga au temps du Second Temple, « taba’atah kevoua » (Michna Soucca 5:8, Talmud de Babylone, Soucca 56a–b). Yé’hezkel 40–48 ne précise pas que cette sanction se prolonge dans le Troisième Temple. Pour les offrandes ordinaires, un seul Kohen porte son Mizrak. Seul le Korban Pessa’h donne lieu à une chaîne de Kohanim.',
  },
  ulam_tables: {
    title: 'Tables des pains de l’Oulam',
    dimension: 'Chacune 2 × 1 × 1½ coudées · 0,96 × 0,48 × 0,72 m',
    summary:
      'Le pain entrant dispose d’une table de marbre et le pain sortant d’une table d’or, préservant ainsi son degré de sainteté.',
    reconciliation:
      'Cette vue fait face à la table de marbre nord-ouest. La table d’or sud-est, leur disposition diagonale et leurs dimensions identiques sont mises en scène.',
  },
  service_vessels_93: {
    title: 'Les 93 ustensiles de service quotidien',
    summary:
      'Quatre étagères en cèdre reçoivent 88 pièces. Deux coupes en argent, une coupe en or plus petite et deux pelles en or posées sur la table d’argent près de la rampe complètent l’ensemble de 93 ustensiles.',
    subDetails: [
      {
        label: 'Mizrakim · coupes pointues',
      },
      {
        label: 'Ma’htoth et coupes',
      },
      {
        label: 'Magréfa et musique',
      },
    ],
    reconciliation:
      'La répartition 88 + 5, l’emplacement des étagères, les types d’ustensiles et leurs proportions constituent une convention de présentation. Les accessoires tenus à la main illustrent d’autres moments. Tamid 3:4 ne traite que de la sortie des ustensiles ; la transmission des coupes le long d’une choura n’en fait pas partie.',
  },
  magrefah: {
    title: 'Magréfa · signal près du porche',
    dimension: 'Dimension nominale : 2 × 1 × 0,6 coudées · 0,96 × 0,48 × 0,288 m',
    summary:
      'Un instrument couleur bronze doté de dix tuyaux et d’un manche en bois repose entre l’autel et le porche.',
    reconciliation:
      'Le modèle combine les traditions relatives au signal sonore et à l’instrument musical sous une forme conjecturale. Le râteau tenu auprès du feu illustre une tâche distincte.',
  },
  ramchal_gate_eilim: {
    title: 'Piliers des portes hauts de soixante coudées · Ram’hal',
    dimension: '12 piliers · 2 coudées d’épaisseur · 60 coudées de haut · 0,96 × 28,8 m',
    summary:
      'Yé’hezkel dit que l’homme « fit des piliers de soixante coudées ». Le Ram’hal y voit deux piliers aux extrémités de l’Oulam de chaque porte, ornés de palmiers. Il en compte autant aux trois portes du parvis extérieur et aux trois portes du parvis intérieur.',
    reconciliation:
      'Il donne aux portes elles-mêmes cinquante coudées de haut. Les corps de porte du modèle restent à 25. Les piliers s’inscrivent dans la façade du corps de porte, s’élèvent depuis le niveau du parvis extérieur et portent quatre palmiers par face. Ce sont là des choix du modèle.',
  },
  ramchal_lishkos_hakodesh: {
    title: 'Chambres sur piliers à côté de la Maison · Ram’hal',
    dimension: 'Chaque bloc : 100 × 50 coudées · trois étages · 48 × 24 m',
    summary:
      'Le Ram’hal décrit un bloc de chaque côté de la Maison, aussi long qu’elle et large de cinquante coudées. Des piliers pris dans les longs murs vont de l’étage supérieur jusqu’au sol. L’étage supérieur repose sur eux et il est plus étroit. On y mange les Kodchei Kodachim, avec la sainteté du parvis intérieur.',
    reconciliation:
      'Il explique que ces piliers diffèrent de ceux des parvis, car ils entrent dans le mur et soutiennent le bâtiment. Les étages de huit coudées, le retrait de deux, les piliers de quatre coudées, ainsi que les fenêtres et les portes, sont des choix du modèle. Les cinquante coudées sont mesurées piliers compris.',
  },
  semichah_yisrael: {
    title: 'Sémikha · l’Israélite entrant pour son offrande',
    summary:
      'L’Ezrat Kohanim est fermée à un Israélite, sauf au moment où son offrande a besoin de lui : pour la Sémikha, pour la Che’hita et pour la Ténoufa. Il appuie ses deux mains sur la tête de son animal, et l’abattage suit aussitôt. Il ressort ensuite vers l’Ezrat Israël. Seuls les Kohanim restent dans le Beith HaMitba’haïm. Celui qui ne peut pas du tout entrer dans l’Azara se tient à l’extérieur, dans Chaar Nikanor, qui n’est pas sanctifié, et tend ses mains vers l’intérieur : c’est le cas d’un Me’houssar Kappara, comme un Métsora guéri au huitième jour, ou d’un Tamé (a posteriori).',
    reconciliation:
      'Le modèle montre un seul propriétaire au moment de la Sémikha, avec un Kohen qui se tient prêt, un Mizrak à la main. Les autres personnes qui apportent des offrandes attendent dans l’Ezrat Israël et ne sont pas dessinées. Son vêtement, sa posture et l’agneau relèvent de l’interprétation artistique. Un Israélite pur entre bien dans l’Ezrat Kohanim pour son offrande ; se tenir dehors et tendre les mains à l’intérieur ne concerne que ceux qui ne peuvent pas du tout entrer dans l’Azara : le Me’houssar Kappara (le Métsora du huitième jour à Chaar Nikanor) et le Tamé.',
  },
  keveshim_ktanim: {
    title: 'Kévachim Kétanim · les deux rampes latérales',
    dimension: 'Chacune large de 1 coudée dans le modèle · 0,48 m',
    summary:
      'Deux rampes étroites en pierre massive partent du grand Kévech. Celle de l’ouest descend vers le Yessod et celle de l’est monte vers le Sovev. Ni l’une ni l’autre ne touche l’autel.',
    subDetails: [
      { label: 'Le chemin vers le Yessod' },
      { label: 'Le chemin vers le Sovev' },
    ],
    reconciliation:
      'Les sources ne donnent aucune largeur pour les petites rampes et ne disent pas à quel endroit du Kévech elles commencent. Le modèle leur donne une coudée de large et fait partir celle de l’ouest d’un point plus bas du Kévech.',
  },
  shitin: {
    title: 'Chitin · conduits d’évacuation et dalle de marbre',
    dimension: 'Dalle de marbre : 1 × 1 coudée · 0,48 × 0,48 m',
    summary:
      'Deux ouvertures percent l’angle sud-ouest du Yessod. Le sang versé sur les bases ouest et sud s’y écoule vers le canal, puis jusqu’au Cédron. Sur le sol en contrebas, une dalle de marbre munie d’un anneau couvre la descente vers le Chith.',
    reconciliation:
      'La Michna parle du sang et la Guémara du vin. Les ouvertures, la dalle et l’anneau figurent dans le modèle. Le puits et le canal sous le sol n’y figurent pas.',
  },
  ravuvah: {
    title: 'Révouva · la niche du Kévech',
    dimension: '1 × 1 coudée selon le Rambam · 0,48 × 0,48 m',
    summary:
      'Une niche s’ouvre dans le côté ouest du Kévech. On y déposait les offrandes d’oiseaux pour la faute (‘Hatath HaOf) devenues impropres.',
    reconciliation:
      'La niche du modèle mesure environ deux coudées de large et de haut, afin d’être visible depuis le parvis.',
  },
  two_faced_cheruvim: {
    title: 'Kérouvim à double visage et palmiers',
    summary:
      'Un palmier aux fleurs écloses sculptées (p’touri tsitsim) se dresse entre deux Kérouvim. Chaque Kérouv tourne vers le palmier d’un côté un visage juvénile et imberbe (raviya, Bavli Soukka 5b), et vers le palmier de l’autre côté une face de jeune lion.',
    reconciliation:
      'Le relief doré représente strictement les deux profils de Yé’hezkel 41:18–19 — une raviya juvénile et imberbe (Bavli Soukka 5b) et un jeune lion tournés vers les palmiers qui alternent avec eux, avec des p’touri tsitsim — sans aucune iconographie étrangère à la Torah. La profondeur du relief et l’encadrement des panneaux sont modélisés pour rester lisibles.',
  },
  lechem_hapanim: {
    title: 'Lé’hem HaPanim · miches repliées, Sénifim et Kanim',
    dimension: '12 pains · 4 Sénifim · 28 Kanim',
    summary:
      'Chaque pain a une base plate et deux parois verticales, comme la lettre U. Des Sénifim d’or fourchus maintiennent les deux piles. Entre les pains reposent des Kanim d’or, chacun formé de la moitié d’un roseau creux, pour laisser passer l’air.',
    subDetails: [
      { label: 'La forme du pain' },
      {
        label: 'Quatre Sénifim à tête fourchue',
        dimension: 'Posés sur le sol à côté de la table dans le modèle',
      },
      {
        label: 'Vingt-huit Kanim fendus',
        dimension: '3 + 3 + 3 + 3 + 2 dans chaque pile',
      },
      { label: 'La mise en place des Kanim' },
      { label: 'Le remplacement des pains le Chabbath' },
    ],
    reconciliation:
      'La Guémara lie l’emplacement des Sénifim à la forme du pain. Le modèle suit l’avis de la boîte ouverte ; ses Sénifim reposent donc sur le sol à côté de la table.',
  },
  mishkan_roof_drapery: {
    title: 'Les quatre couches recouvrant le Michkan',
    dimension: '10 tentures tissées de 28 × 4 coudées · 11 en poil de chèvre, 30 × 4',
    summary:
      'Les tentures tissées (Yéri’oth HaMichkan), avec leurs Kérouvim Maassé ‘Hochev, forment la couche intérieure, tissées strictement en quatre fils mats (tékhélèth, argaman, tolaath chani, chèch) sans fil d’or (Chémoth 26:1 ; Yoma 71b–72b). Le poil de chèvre les recouvre et descend plus bas sur les côtés, avec les peaux de béliers teintes en rouge et les peaux de Ta’hach au-dessus. Rachi (avec Gour Aryé, Mizra’hi et Siftéi ‘Hakhamim) explique deux figures contrastées sur des faces opposées (lion et aigle), tandis que le Rambam (Kléi HaMikdach 8:15, Késsef Michné, Michné LaMélekh et Malbim) enseigne que la même figure tissée apparaît sur les deux faces (« lion d’un côté et lion de l’autre »). Le panneau des Chittoth illustre ces deux avis en direct sur les deux faces de la Parokheth 3D (le dais des Yéri’oth est rendu comme une seule toile recto-verso).',
    subDetails: [
      {
        label: 'Yéri’oth HaMichkan · tentures tissées',
        dimension: 'Dix de 28 × 4 coudées',
      },
      {
        label: 'Yéri’oth Izim · poil de chèvre',
        dimension: 'Onze de 30 × 4 coudées',
      },
      { label: '‘Oroth Élim Méadamim · peaux de béliers teintes en rouge' },
      { label: '‘Oroth Té’hachim · peaux de Ta’hach' },
    ],
    reconciliation:
      'En vue normale, les quatre couches distinctes retombent de façon symétrique sur toute leur longueur au-dessus du Michkan. La vue en coupe du Sanctuaire (4 couvertures) enroule les tentures du sud et décale les peaux supérieures à l’ouest, afin que chaque couche puisse être examinée.',
  },
  rishon_yachin_boaz: {
    title: 'Yakhin et Boaz devant la Maison de Chélomo',
    dimension: 'Fût de 18 coudées · circonférence 12 · chapiteau 5',
    summary:
      'Deux colonnes de bronze creuses se dressent devant l’Oulam. Des treillis, des chaînes et des rangées de grenades couvrent les chapiteaux, qui s’ouvrent comme des lys. Yakhin est à droite et Boaz à gauche.',
    reconciliation:
      'Mélakhim donne dix-huit coudées à chaque colonne et Divrei HaYamim en donne trente-cinq pour « deux colonnes ». Le modèle retient dix-huit.',
  },
  ezra_foundation_tears_joy: {
    title: 'Larmes et joie lors de la fondation de la Maison',
    dimension: '60 coudées de haut et 60 de large selon le décret',
    summary:
      'Lorsque les bâtisseurs posèrent les fondations, les Kohanim sonnèrent de la trompette et les Léviim chantèrent. Des anciens qui se souvenaient de la première Maison pleurèrent à haute voix. ‘Haggaï promit plus tard que la gloire de cette Maison serait plus grande que celle de la première.',
    reconciliation:
      'Le modèle montre la Maison une fois achevée. Au sud, des troncs de cèdre et des pierres taillées rappellent les années de construction.',
  },
  sheni_chuldah_gates: {
    title: 'Cha’arei ‘Houlda et marches sud',
    dimension: 'Deux portes · Double (ouest) et Triple (est) dans le mur de soutènement sud',
    summary:
      'Deux portes s’ouvrent dans le mur de soutènement sud d’Hérode, l’une pour entrer et l’autre pour sortir. De larges marches, où alternent girons larges et étroits, montent vers les Portes Double et Triple ; de là, des tunnels voûtés s’élèvent sous le Portique royal et débouchent sur Har HaBayith.',
    subDetails: [
      {
        label: 'La porte ouest, double',
        dimension: 'Deux arches · marches sud de 62 m',
      },
      {
        label: 'La porte est, triple',
        dimension: 'Trois arches · marches sud de 24 m',
      },
    ],
    reconciliation:
      'Les Portes Double et Triple, leur écartement exact le long du mur de soutènement sud d’environ 280 m et les marches alternativement larges et étroites correspondent à l’échelle 1:1 aux vestiges hérodiens conservés.',
  },
  sheni_kiponus_gate: {
    title: 'Chaar Kiponous · arche de Wilson et arche de Robinson',
    dimension: 'Mur occidental (Kotel) · mur de soutènement d’environ 488 m',
    summary:
      'Kiponous est la porte occidentale nommée dans la Michna. Elle est alignée ici sur l’arche de Wilson, là où la grande chaussée franchit la vallée du Tyropœon depuis la Ville haute. Près de l’angle sud-ouest, l’arche de Robinson porte un escalier monumental qui mène directement au Portique royal.',
    reconciliation:
      'Kiponous et son grand viaduc occidental sont alignés directement sur l’arche de Wilson, à l’extrémité nord de l’actuelle esplanade du Kotel. L’arche de Robinson est alignée sur les sommiers en saillie proches de l’angle sud-ouest.',
  },
  sheni_tadi_gate: {
    title: 'Chaar Tadi · deux pierres inclinées',
    summary:
      'La porte nord n’a pas de linteau. Deux grandes pierres s’appuient l’une contre l’autre au-dessus de l’ouverture. La Michna dit que cette porte ne servait pas.',
    reconciliation:
      'Le premier avis et celui de Rabbi Éliézer ben Yaakov diffèrent sur son usage. Le modèle place Tadi dans le mur de soutènement nord d’Hérode, avec ses deux pierres inclinées.',
  },
  sheni_shushan_gate: {
    title: 'Chaar Chouchan et mur oriental bas',
    summary:
      'Un relief représentant la ville de Chouchan distingue la porte orientale. Le mur oriental est plus bas que les autres. Depuis Har HaMich’ha, le Kohen qui brûlait la Para Adouma regardait par-dessus ce mur vers l’entrée du Héikhal.',
    reconciliation:
      'Le mur plus bas provient de Middoth 2:4. Sa hauteur dans le modèle, 6,4 coudées, est placée le long du mur de soutènement oriental d’Hérode, dans l’axe du Héikhal.',
  },
  sheni_nikanor_doors: {
    title: 'Les portes de Nikanor et les deux Pichpéchim',
    dimension: 'Porte de 10 × 20 coudées · deux petites portes à côté',
    summary:
      'Les portes de bronze gardèrent leur métal lorsque les autres portes furent plaquées d’or, car un miracle s’était produit avec elles. Une petite porte s’ouvre dans le mur de chaque côté de la grande.',
    subDetails: [
      { label: 'Le métal des portes' },
      { label: 'La sainteté de l’embrasure de la porte' },
    ],
    reconciliation:
      'Dans le modèle, les petites portes mesurent huit coudées de haut et trois de large. La Michna ne donne pas de dimensions.',
  },
  sheni_nikanor_chambers: {
    title: 'Les chambres de Pin’has et des ‘Havitin',
    summary:
      'Deux chambres se trouvent à côté de la porte de Nikanor. Dans l’une, Pin’has gardait les vêtements des Kohanim. Dans l’autre, on préparait les ‘Havitin, l’offrande de farine quotidienne du Kohen Gadol.',
    reconciliation:
      'Le modèle comprend la droite et la gauche du point de vue de celui qui entre en regardant vers l’ouest. La chambre de Pin’has est donc au nord et celle des ‘Havitin au sud.',
  },
  sheni_levite_vaults: {
    title: 'Réserves des Léviim sous l’Ezrat Israël',
    summary:
      'Des chambres se trouvent sous l’Ezrat Israël et s’ouvrent sur l’Ezrat Nachim. Les Léviim y gardaient leurs harpes, leurs lyres et leurs cymbales, tout près des quinze marches.',
    reconciliation:
      'Le sol de l’Ezrat Israël est à sept coudées et demie au-dessus de l’Ezrat Nachim. On peut parcourir les deux voûtes sous l’Ezrat Israël : elles sont pavées de marbre, avec des harpes, des lyres, des cymbales et des appliques murales, et l’on y entre par deux portes cintrées de chaque côté des marches. La Michna ne précise pas le nombre de portes.',
  },
  sheni_beis_hamoked: {
    title: 'Beith HaMokèd · salle voûtée du feu',
    dimension: '24 coudées de large dans le modèle',
    summary:
      'Une grande salle à coupole se dresse contre le mur nord, en partie dans l’Azara et en partie à l’extérieur. Un feu réchauffait les Kohanim de la garde de nuit. Les anciens dormaient sur des banquettes de pierre, les clés de l’Azara à la main.',
    subDetails: [
      { label: 'Sud-ouest · les agneaux' },
      { label: 'Sud-est · le Lé’hem HaPanim' },
      { label: 'Nord-est · les pierres d’autel mises à l’abri' },
      { label: 'Nord-ouest · le chemin du bain' },
    ],
    reconciliation:
      'Une rangée de pierres marquait la limite de la partie sainte. Les dimensions de la salle, le tambour et les fenêtres de la coupole sont reconstitués.',
  },
  sheni_beis_hatevilah: {
    title: 'Les lieux d’immersion',
    summary:
      'À Yom Kippour, le Kohen Gadol s’immergeait cinq fois. La première immersion avait lieu au-dessus de Chaar HaMayim, à côté de sa chambre. Les quatre autres se faisaient sur le toit du Beith HaParva. Les Kohanim de garde disposaient d’un bain sous la Bira.',
    subDetails: [
      { label: 'Au-dessus de Chaar HaMayim' },
      { label: 'Sur le toit du Beith HaParva' },
      { label: 'Sous la Bira' },
    ],
    reconciliation:
      'Le modèle élève le toit du Beith HaParva au-dessus de l’Azara. La règle générale concernant ces toits (Beith HaBe’hira 6:7) n’établit pas le statut du lieu d’immersion décrit dans Yoma. Pour montrer comment l’eau d’Ein Éitam (23 coudées au-dessus du sol de l’Azara, Yoma 31a) peut atteindre le Beith HaTévila sur le toit par simple gravité à travers la vallée du Tyropœon sans devenir che’ouvin, le modèle reconstitue un siphon inversé en blocs de pierre scellés (silon avanim ; Mikvaoth 4:1) qui plonge par l’arche de Wilson et remonte le mur sud-ouest de l’Azara jusqu’au conduit du mur sud. Activez Vues → Rayons X souterrains pour suivre tout le trajet (cette tour montante est une reconstitution technique, ni nommée directement par ‘Hazal ni fouillée). Le passage sinueux de la Messiba sous le Beith HaMokèd et le Beith HaTévila voûté sous la Bira sont eux aussi modélisés et praticables (voir Beith HaMokèd · passage souterrain et mikvé).',
  },
  ir_david: {
    title: 'Cité de David et Ha’Ophel · Contexte archéologique',
    dimension: 'Structure en pierre à degrés · mur et porte de l’Ophel · source du Gui’hon',
    summary:
      'Au sud de Har HaBayith, Eilat Mazar a daté le mur et la porte de l’Ophel de l’époque de Chélomo. Les chercheurs débattent de cette datation, des phases de la structure en pierre à degrés et de son identification avec le Millo. Ronny Reich et Eli Shukron ont fouillé les fortifications autour de la source du Gui’hon. Le modèle place aussi une porte dans le mur oriental au-dessus de la source, là où Né’hémia nomme la porte des Eaux (3:26, 12:37). Qu’une porte s’y soit dressée au temps du Premier Temple est une estimation.',
    subDetails: [
      { label: 'Fouilles sur la crête orientale' },
    ],
    reconciliation:
      'La vue de l’époque de Chélomo est centrée sur la crête orientale. La vue plus tardive du Premier Temple y ajoute la Colline occidentale. Le réservoir intérieur fortifié et le barrage inférieur du Chiloa’h mis au jour illustrent le double système hydraulique de Jérusalem au temps du Premier Temple, aux côtés du quartier royal de l’Ophel et des terrasses de la zone G.',
  },
  shiloach_pilgrimage: {
    title: 'Bassin du Chiloa’h, voie à degrés des pèlerins et mikvaoth de l’Ophel · Contexte archéologique',
    dimension: 'Bassin à ciel ouvert à 3 × 5 marches · voie à degrés d’environ 600 m à l’échelle 1:1 · place inférieure et podium',
    summary:
      'La Michna Soukka décrit comment on puisait l’eau du Chiloa’h pour le Nissoukh HaMayim. Le modèle déploie à l’échelle 1:1 la voie à degrés des pèlerins, longue d’environ 600 m, qui descend de l’arche de Robinson, passe devant la table de mesures conique, le podium à degrés et la place inférieure, puis rejoint le bassin du Chiloa’h à ciel ouvert à 3 × 5 marches ; des bassins d’immersion publics se trouvent aussi sur l’Ophel. Des fouilles pluriannuelles lancées en 2023–2025 dégagent peu à peu l’ensemble des volées de marches monumentales qui bordent sur plusieurs côtés ce réservoir hérodien d’environ 5 dounams.',
    subDetails: [
      { label: 'Données des fouilles' },
    ],
    reconciliation:
      'La voie à degrés des pèlerins, la place inférieure, le podium à degrés, la table de mesures conique et le bassin du Chiloa’h à ciel ouvert à 3 × 5 marches sont modélisés à l’échelle réelle 1:1 (environ 600 m vers le sud depuis l’arche de Robinson).',
  },
  sheni_beis_hatekiah: {
    title: 'Lieu de la sonnerie · angle sud-ouest',
    dimension: 'Pinacle hérodien sud-ouest au-dessus de l’arche de Robinson',
    summary:
      'Sur le pinacle de l’angle sud-ouest, au-dessus de l’arche de Robinson et de la rue marchande animée du Tyropœon, se trouvait la niche abritée du parapet de pierre où un Kohen faisait retentir trois sonneries de trompette pour annoncer l’entrée du Chabbath dans tout Jérusalem. La pierre de taille gravée « LeBeith HaTekia » a été mise au jour directement sous cet angle.',
    reconciliation:
      'Placé exactement à l’angle sud-ouest du parapet, directement au-dessus des sommiers conservés de l’arche de Robinson et des boutiques voûtées de la rue du Tyropœon en contrebas.',
  },
  har_hakafah_pilgrims: {
    title: 'Circuit autour de Har HaBayith et consolation des endeuillés',
    dimension: 'Allée du parvis extérieur · sens antihoraire (vers la droite)',
    summary:
      'Tous ceux qui entraient sur Har HaBayith marchaient vers la droite, dans le sens antihoraire, et sortaient par la gauche — sauf un endeuillé ou une personne mise au ban (Menoudé), qui marchait vers la gauche afin que les visiteurs croisés s’arrêtent et lui demandent ce qui lui était arrivé. À l’endeuillé, ils adressaient cette bénédiction : « Que Celui qui réside dans cette Maison te console. » Au Menoudé, ils disaient : « Que Celui qui réside dans cette Maison mette dans ton cœur d’écouter les paroles de tes compagnons, afin qu’ils te rapprochent. »',
  },
  har_sanhedrin_71: {
    title: 'Grand Sanhédrin de 71 dans Lichkath HaGazith (Chambre de la pierre taillée)',
    dimension: '71 juges · demi-cercle · 2 scribes · 3 rangées de disciples',
    summary:
      'La Cour suprême de soixante et onze anciens siégeait chaque jour en demi-cercle dans Lichkath HaGazith, du Tamid du matin au Tamid de l’après-midi. Deux scribes consignaient les arguments pour l’acquittement et pour la condamnation, et trois rangées de disciples faisaient face aux juges.',
  },
  har_courts_23: {
    title: 'Tribunaux de 23 aux portes du Mont et de l’Azara',
    dimension: '23 juges chacun · Péta’h Har HaBayith et Péta’h HaAzara',
    summary:
      'Deux Sanhédrins plus petits, de vingt-trois juges, siégeaient chaque jour de semaine — l’un à l’entrée de Har HaBayith et l’autre à l’entrée de l’Azara. Ils entendaient les questions halakhiques venues de tout le pays et transmettaient les questions non résolues à Lichkath HaGazith.',
  },
  har_thirteen_shofaros: {
    title: 'Treize troncs en forme de chofar, changeurs et jetons de Néssa’him',
    dimension: '13 troncs en forme de chofar · tables de change et de jetons',
    summary:
      'Treize troncs à col étroit se dressaient dans le parvis pour les demi-chékels, les offrandes d’oiseaux, le bois, l’encens (Levona), les ustensiles d’or et les offrandes volontaires. À proximité, les visiteurs changeaient leurs pièces contre des chékels de Tyr en argent pur et achetaient des jetons (‘Hotamoth) à échanger contre le vin, la fleur de farine et l’huile des libations.',
  },
  har_wood_chamber: {
    title: 'Inspection quotidienne du bois dans Lichkath HaÉtsim',
    dimension: 'Chambre nord-est du parvis · bûches de figuier, de noyer et d’arbre à huile',
    summary:
      'Chaque jour, des Kohanim inaptes au service en raison d’un défaut physique étaient assis dans la Chambre du bois ; ils retiraient l’écorce et examinaient chaque bûche à la recherche de vers. Tout morceau où l’on trouvait un ver était écarté du bûcher de l’autel, afin que seul un bois pur et sans défaut brûle sur le Mizbéa’h. On avait coutume d’employer du bois de figuier, de noyer et d’arbre à huile.',
  },
  har_nazir_chamber: {
    title: 'Chambre des Nazirs · cuisson des Chélamim et rasage',
    dimension: 'Chambre sud-est du parvis · foyer et chaudron',
    summary:
      'Au terme de leur vœu, les Nazirs se réunissaient dans Lichkath HaNézirim, cuisaient le bélier de leurs Chélamim dans des chaudrons posés sur des foyers ouverts, rasaient leur chevelure consacrée et la jetaient dans le feu sous le chaudron.',
  },
  har_metzora_nikanor: {
    title: 'Purification du Métsora à la porte orientale',
    dimension: 'Entrée orientale du parvis · Dam Acham et log d’huile d’olive',
    summary:
      'Au huitième jour de sa purification, le Métsora guéri se tenait à l’extérieur de l’entrée orientale du parvis du Sanctuaire — l’entrée du Ohel Moèd dans le Michkan et à Chilo, la porte orientale dans le Premier Temple et la porte de Nikanor dans le Second Temple. Il avançait vers l’intérieur l’oreille droite, le pouce droit et le gros orteil droit, afin qu’un Kohen debout à l’intérieur y applique le sang de l’Acham, puis l’huile d’olive qu’il tenait dans la paume gauche.',
  },
  har_sotah_kinnim: {
    title: 'Offrandes individuelles (Kinnim, Toda) et Sota à la porte',
    dimension: 'Marches orientales de l’Azara · offrandes d’oiseaux et pains de reconnaissance',
    summary:
      'Tout au long de chaque jour de semaine, des particuliers arrivaient à l’entrée de l’Azara avec des cages d’osier contenant des tourterelles et de jeunes pigeons (Kinnim), des corbeilles des quarante pains de la Toda et des offrandes de farine volontaires. La scène montre aussi un Kohen à la porte orientale avec le rouleau de la Sota et le récipient d’eau en terre cuite. Ce rite était rare et il cessa plus tard (Sota 9:9).',
  },
  har_torah_porticoes: {
    title: 'Cercles d’étude de la Torah sous les portiques',
    dimension: 'Colonnades du parvis extérieur · Sages et disciples',
    summary:
      'À l’ombre des colonnades qui bordaient Har HaBayith, les Sages étaient assis et enseignaient la Torah à des cercles de pèlerins et d’habitants de Jérusalem — comme Rabban Yo’hanan ben Zakkaï, qui enseignait à l’ombre du Héikhal. Les parvis extérieurs devenaient ainsi, tout au long du jour, une maison d’étude pleine de vie.',
  },
  har_watch_24_posts: {
    title: 'Garde du Sanctuaire · camp des Léviim et 24 postes de Har HaBayith',
    dimension: 'Garde du camp des Léviim (Michkan/Chilo) · 21 postes de Léviim et 3 de Kohanim (Temples)',
    summary:
      'Par honneur et par crainte révérencielle envers le Sanctuaire, les familles des Léviim et des Kohanim campaient autour du Michkan et de Chilo pour les garder (Bamidbar 3:23–38). Dans les Temples construits, les Kohanim veillaient à trois postes intérieurs et les Léviim montaient la garde à vingt et une portes et angles autour de Har HaBayith. Le jour, ils guidaient la foule à travers les portes ; la nuit, le responsable de Har HaBayith faisait sa ronde de poste en poste avec des torches enflammées.',
  },
  cave_of_skulls_tolaas_shani: {
    title: 'Grotte des Crânes · textile écarlate au kermès (Tola’ath Chani) · Contexte archéologique',
    dimension: 'Fragment de <2 cm · 1954–1767 av. è.c. (daté au ¹⁴C et calibré, 2σ)',
    summary:
      'En 2024, Naama Sukenik, Uri Davidovich, Zohar Amar et David Iluz ont publié un minuscule textile (<2 cm) du Bronze moyen provenant de la Grotte des Crânes dans le désert de Judée (Na’hal Tséélim), daté au radiocarbone de 1954–1767 av. è.c. (dates calibrées). Des fils de trame en laine teints en écarlate y sont tissés sur une chaîne de lin non teinte : cet assemblage de laine et de lin est comparable, par sa structure, au tissage de cha’atnez permis et prescrit pour les tentures du Michkan et les vêtements du Kohen Gadol. L’analyse chimique du colorant a identifié Kermes vermilio (la cochenille du chêne kermès), la plus ancienne attestation méditerranéenne confirmée de cette prestigieuse teinture cramoisie.',
    reconciliation:
      'Ce textile est antérieur de plusieurs siècles à l’époque du désert après la sortie d’Égypte. Il est présenté strictement comme un témoignage technique régional de laine teinte en écarlate à l’aide d’insectes et tissée avec du lin, sans se substituer aux définitions de la Tola’ath Chani données par la Torah.',
  },
  timna_purple_and_textiles: {
    title: 'Vallée de Timna · pourpre royale (Argaman), textiles et combustible d’acacia · Contexte archéologique',
    dimension: 'Échantillon 017 : 63,8 × 4,9 mm (1114–924 av. è.c., calibré) · Échantillon 018 : 12 × 4 mm',
    summary:
      'Les fouilles en zone aride des camps de fonte du cuivre de la vallée de Timna, dirigées par Erez Ben-Yosef (avec les spécialistes des textiles et des teintures Naama Sukenik et Mark Cavanagh, PLOS ONE 2021 et Scientific Reports 2022–2024), ont livré des laines du Fer I–IIA exceptionnellement conservées, teintes avec la véritable pourpre royale du murex méditerranéen (Argaman) : l’échantillon 017 (63,8 × 4,9 mm, daté au radiocarbone de 1114–924 av. è.c., dates calibrées) et l’échantillon 018 (12 × 4 mm). Avec ces laines teintes ont été retrouvés de la toile de tente en poil de chèvre, des fragments de lin, des scories et des creusets de fonte du cuivre, ainsi que du charbon d’acacia utilisé comme combustible, qui documente le choix du bois et l’épuisement des zones boisées dans l’Arava.',
    reconciliation:
      'Les camps de cuivre de Timna, du Fer I–IIA, sont postérieurs à la génération du désert. Ils offrent toutefois de rares parallèles, conservés par le désert, pour la toile de tente en poil de chèvre, le travail du cuivre, le combustible d’acacia et la laine teinte à la pourpre de murex.',
  },
  coastal_murex_dye_vats: {
    title: 'Industrie côtière de teinture au murex · Tel Chikmona et sites du Bronze récent–Fer I · Contexte archéologique',
    dimension: 'Cuves en céramique d’environ 350 L · >130–170 objets tachés de pourpre',
    summary:
      'À Tel Chikmona, au sud de Haïfa, Golan Shalvi et Ayelet Gilboa (PLOS ONE 2025 et 2026) ont documenté le plus grand atelier de teinture à la pourpre de l’âge du Fer connu en Méditerranée. Ils ont répertorié plus de 130 à 170 objets tachés de pourpre et de grandes cuves de teinture en céramique à parois épaisses, d’une contenance d’environ 350 litres chacune. Des témoignages côtiers plus anciens, du Bronze récent et du Fer I — coquilles de murex broyées et installations de teinture — sont également attestés à Dor, Kabri et Keisan. Ils éclairent l’économie de la côte nord, louée plus tard dans la bénédiction de Zévouloun.',
    reconciliation:
      'L’archéologie confirme une teinture au murex à grande échelle sur la côte nord. L’identification du ‘hilazon halakhique du Tékhélèth reste en revanche un sujet de discussion parmi les érudits de la Torah. Cette notice consigne des témoignages historiques sans rendre aucune décision halakhique.',
  },
  bronze_age_copper_mirrors: {
    title: 'Miroirs à main en cuivre-bronze coulé du Bronze récent · Contexte archéologique',
    dimension: 'Disque poli de 12–18 cm · manche simple en bois ou en os',
    summary:
      'Les miroirs à main en forme de disque, en cuivre-bronze coulé (généralement de 12 à 18 cm de diamètre, à soie fixée dans un manche simple en bois ou en os), sont bien attestés dans les niveaux du Bronze récent à Deir el-Balah, Lakhich, Méguiddo et Beth-Shean. Leur face polie, en cuivre ou en alliage riche en étain, offre un parallèle matériel direct avec les miroirs offerts pour le Kiyor du Michkan. À noter : les miroirs funéraires dont le manche figure la tête d’Hathor ou une divinité païenne sont mentionnés uniquement par écrit et strictement exclus de tous les modèles 3D.',
    reconciliation:
      'Seuls les disques en cuivre-bronze à manche simple offrent un parallèle visuel avec le récit du Michkan. Les miroirs égyptisants représentant Hathor ou des symboles païens sont exclus en vertu de l’Article II.',
  },
  bronze_age_portable_tent_engineering: {
    title: 'Ingénierie des sanctuaires sous tente portatifs · parallèles textuels du Proche-Orient ancien',
    dimension: 'Dais d’Hétephérès : 311,2 × 256,6 × 222,5 cm (vers 2550 av. è.c.)',
    summary:
      'Deux structures souvent citées à titre de comparaison montrent comment les tentes sacrées ou royales démontables étaient conçues dans le Proche-Orient ancien. La première est le dais doré démontable de la reine Hétephérès Ire (Musée égyptien du Caire, JE 57711 ; 311,2 × 256,6 × 222,5 cm, vers 2550 av. è.c.), dont les montants dorés emboîtables, les socles et les crochets pour tentures de lin permettent un montage et un démontage rapides. La seconde est le camp militaire de Ramsès II à Qadech (vers 1274 av. è.c.), organisé en un rectangle extérieur de 2:1 qui entoure un pavillon royal de 1:1 tourné vers l’est (analysé par Kenneth Kitchen et Michael Homan en parallèle avec le parvis du Michkan de 100 × 50 coudées). Présenté strictement sous forme de texte en vertu de l’Article II.',
    reconciliation:
      'Contexte strictement textuel : les reliefs de Qadech qui représentent Pharaon et des divinités, ainsi que l’ancien sanctuaire d’Hathor du site 200 de Timna, plus tard recouvert de toile de tente madianite, comportent une iconographie royale païenne et sont exclus de tous les visuels 3D.',
  },
  merneptah_stele_and_desert_context: {
    title: 'Stèle de Mernéptah et « biais architectural » en zone aride · contexte textuel uniquement',
    dimension: 'Ligne 27 de la stèle · vers 1208 av. è.c. · Le Caire, JE 31408',
    summary:
      'La ligne 27 de la stèle de victoire en granit du pharaon Mernéptah, provenant de Thèbes (vers 1208 av. è.c., Musée égyptien du Caire, JE 31408), contient la plus ancienne mention extrabiblique incontestée d’Israël. Le nom y est accompagné du déterminatif hiéroglyphique égyptien qui désigne un peuple, et non un territoire fortifié ou une cité-État. Texte seul en vertu de l’Article II, car le cintre de la stèle représente Amon-Rê couronnant Pharaon. Par ailleurs, le concept de « biais architectural » d’Erez Ben-Yosef (Vetus Testamentum 2019–2024) rappelle que les sociétés mobiles du désert laissent rarement des fondations en pierre et met en garde contre les arguments tirés du silence dans les prospections du Sinaï. Il faut aussi le dire honnêtement : la forteresse d’Ein el-Qudeirat date du Fer II et les vestiges du Bronze ancien de Har Karkom ne correspondent pas à l’époque de la sortie d’Égypte.',
    reconciliation:
      'Notice de texte seul : l’iconographie d’Amon-Rê sur le cintre de la stèle est exclue des visuels 3D. Ni Ein el-Qudeirat (principalement Fer II) ni Har Karkom (Bronze ancien) n’est présenté comme une étape confirmée de la sortie d’Égypte.',
  },
  gilgal_jordan_valley_enclosures: {
    title: 'Enclos « en empreinte de pied » de la vallée du Jourdain (sites candidats pour Guilgal) · Contexte archéologique',
    dimension: 'Bedhat esh-Sha’ab : 169 × 88 m (mur d’environ 370 m) · el-‘Unuq : 248 × 70 m',
    summary:
      'Les prospections et les fouilles dirigées par Adam Zertal et Shay Bar (Université de Haïfa) ont documenté, dans la vallée du Jourdain et l’est de la Samarie, de monumentaux enclos en pierres sèches du Fer I en forme d’empreintes de pied ou de sandales géantes : notamment Bedhat esh-Sha’ab (169 × 88 m, mur d’enceinte d’environ 370 m, circuit périphérique pavé d’environ 2 m de large pour les processions) et el-‘Unuq (248 × 70 m). Ils offrent un contexte intéressant de lieux de rassemblement du Fer I en regard des quatorze premières années d’Israël à Guilgal. Les chercheurs débattent toutefois de leur fonction : lieux d’assemblée cultuelle ou grands enclos pastoraux saisonniers.',
    reconciliation:
      'Aucune inscription ni aucun lien archéologique décisif n’identifie l’un ou l’autre site avec le Guilgal du Tanakh. Le débat entre lieu d’assemblée cultuelle et enclos pastoral reste ouvert.',
  },
  mount_eival_altar_archaeology: {
    title: 'Structure du Fer I du mont Éval et débat sur l’autel · Contexte archéologique',
    dimension: 'Structure en pierres non taillées de 9 × 7 m · rampe de 7 × 1,2 m (sans marches) · 942 os',
    summary:
      'Les fouilles d’Adam Zertal au mont Éval (1982–1989) ont mis au jour une structure rectangulaire en pierres des champs non taillées (9 × 7 m), à laquelle on accède par une rampe inclinée de 7 × 1,2 m SANS marches. Elle est entourée d’un rebord de pierre de 1,2 à 1,5 m (sovev), bâtie au-dessus d’un noyau circulaire plus ancien de 2 m (strate II) et porte des traces d’enduit de chaux d’environ 3 cm. Liora Kolska Horwitz a analysé 942 os identifiables : exclusivement des espèces cachères (moutons, chèvres, bovins, et environ 10 % de daims, un ruminant sauvage que l’on n’offrait pas sur l’autel ordinaire du Temple). Zertal a relié la structure à l’autel de Yéhochoua ; d’autres archéologues ont proposé une ferme ou une tour de guet. Par ailleurs, une affirmation publiée en 2023 dans Heritage Science au sujet d’une tablette de plomb pliée provenant des déblais de Zertal a suscité de vives réfutations évaluées par des pairs dans IEJ 73:2 (notamment Maeir, Rollston, Mazar et Yahalom-Mack), qui contestent à la fois sa lisibilité et sa datation.',
    reconciliation:
      'Présentation strictement neutre de l’hypothèse de l’autel de Zertal et des avis alternatifs ou critiques, y compris le débat non tranché de Sota 33b et les lectures contestées de l’objet en plomb de 2023. Les scarabées égyptiens mis au jour et l’objet en plomb contesté sont exclus de tous les visuels 3D.',
  },
  izbet_sartah_early_epigraphy: {
    title: 'Abécédaire d’Izbet Tsarta et épigraphie alphabétique ancienne · Contexte archéologique',
    dimension: 'Ostracon : 16 × 9 cm · abécédaire de 22 lettres (pé avant ayin)',
    summary:
      'Trois anciennes découvertes alphabétiques illustrent l’usage de l’écriture à l’époque des Juges et du début de la monarchie : (1) l’ostracon d’Izbet Tsarta, de 16 × 9 cm (site proposé pour Éven HaÉzer, XIIe–XIe siècle av. è.c.), dont la cinquième ligne conserve un abécédaire de 22 lettres qui place le pé avant le ayin — exactement l’ordre de l’acrostiche d’Eikha 2–4 ; (2) l’inscription à l’encre de Khirbet el-Ra‘i (2021), qui se lit Yéroubaal (vers 1100 av. è.c.) et confirme ce nom propre de l’époque des Juges (Choftim 6:32) ; et (3) le peigne en ivoire de Tel Lakhich (2022 ; ~1700 av. è.c.), qui porte la plus ancienne phrase alphabétique complète connue.',
    reconciliation:
      'L’inscription Yéroubaal confirme que ce nom est authentique pour l’époque ; elle ne prouve pas qu’il s’agisse de Guid’on. L’identification d’Izbet Tsarta avec Éven HaÉzer reste une proposition géographique plausible.',
  },
  ark_stations_beth_shemesh_kiryat_yearim: {
    title: 'Étapes de l’Arche · Tel Beith Chémech et Kiryath Yé’arim · Contexte archéologique',
    dimension: 'Beith Chémech : 8,5 × 8,5 m · podium de Kiryath Yé’arim : 150 × 110 m, murs de 3 m',
    summary:
      'À Tel Beith Chémech, Shlomo Bunimovitz et Zvi Lederman (2019) ont mis au jour un bâtiment carré surélevé de 8,5 × 8,5 m (Fer I) renfermant une grande dalle de pierre plate, rapprochée avec prudence de la « grande pierre » sur laquelle reposa l’Aron (Chémouel I 6:14–15) — alors que Chémouel situe cette pierre en plein air, dans le champ de Yéhochoua, et non dans un édifice muré. Plus à l’est, à Kiryath Yé’arim (Deir el-Azar), Israel Finkelstein, Thomas Römer et Christophe Nicolle (2017–2026) ont relevé au sommet de la colline un podium monumental de 150 × 110 m retenu par des murs de 3 m. La datation par luminescence stimulée optiquement (OSL) situe la construction principale au Fer IIB, ce qui alimente un débat scientifique actif avec Nadav Na’aman et Avraham Faust sur des origines plus anciennes, au Fer I.',
    reconciliation:
      'Réserves nécessaires : le Tanakh place la grande pierre de Beith Chémech dans un champ ouvert, et le podium massif de Kiryath Yé’arim est daté pour l’essentiel du Fer IIB ; une origine au Fer I n’est pas prouvée.',
  },
  khirbet_qeiyafa_shrine_and_ostracon: {
    title: 'Khirbet Qeiyafa · maquette de sanctuaire en calcaire et ostracon · Contexte archéologique',
    dimension: 'Maquette en calcaire : 35 × 21 × 26 cm (porte de 10 × 20 cm) · Ostracon : 15 × 16,5 cm',
    summary:
      'À Khirbet Qeiyafa, ville frontière fortifiée à une seule période d’occupation qui domine la vallée d’Éla (~1020–980 av. è.c. ; Musée d’Israël), Yosef Garfinkel et Saar Ganor (2007–2013) ont retrouvé une maquette de sanctuaire aniconique sculptée dans le calcaire (35 × 21 × 26 cm). Elle présente une porte de 10 × 20 cm (rapport 1:2) à triple encadrement en retrait et 7 groupes de 3 triglyphes de toiture, qui rappellent des termes d’architecture de Mélakhim I 6:31–33 et 7:4–5, sans aucune image de divinité. Les fouilles ont aussi livré un ostracon à l’encre de cinq lignes, de 15 × 16,5 cm, en écriture alphabétique ancienne (la traduction exacte reste débattue). En vertu de l’Article II, une seconde maquette de sanctuaire, en argile et ornée de lions et d’oiseaux sculptés, est mentionnée strictement par écrit et exclue des visuels 3D.',
    reconciliation:
      'La maquette en calcaire illustre les encadrements de l’architecture judéenne ancienne en pierre, sans représenter le Beith HaMikdach lui-même. La maquette en argile ornée de lions et d’oiseaux sculptés est exclue des visuels 3D en vertu de l’Article II.',
  },
  shiloh_ceramic_pomegranate: {
    title: 'Tel Chilo · pendentif grenade en céramique (2018) et trouvaille en faïence (2024) · Contexte archéologique',
    dimension: '43 × 29 mm · calice de 17 mm · trou de 3 mm · argile pleine (2.5YR 8/3)',
    summary:
      'En 2018, l’expédition de l’ABR a découvert à Tel Chilo, dans la zone H1, carré AH29, locus 7, un pendentif en céramique en forme de grenade, publié par Michael Lopez, Scott Stripling et David Ben-Shlomo dans un article évalué par des pairs (JSRS 28(1), 2019). La pièce mesure 43 × 29 mm, avec un calice de 17 mm. Elle est faite d’une argile PLEINE rose chamois clair (Munsell 2.5YR 8/3) et porte un trou de suspension de 3 mm percé après cuisson. En 2024, l’équipe a aussi annoncé, à titre préliminaire, un ornement plus petit en faïence en forme de grenade (publication finale évaluée par des pairs en attente). Ces découvertes rappellent le motif de la grenade du Me’il du Kohen Gadol, tout en se distinguant des rimonim de laine tissée décrits par la Torah. Elles n’ont aucun rapport avec la « grenade en ivoire » de provenance inconnue, exclue comme probable faux.',
    reconciliation:
      'Un pendentif en céramique pleine sert de contexte régional pour un motif cultuel ; ce n’est pas une grenade d’un vêtement du Michkan. La « grenade en ivoire », contestée et sans provenance, est entièrement exclue comme faux.',
  },
  shiloh_collared_rim_pithoi: {
    title: 'Tel Chilo · pithoi à col épaissi, grain carbonisé et destruction de 1050–1000 avant l’ère courante · Contexte archéologique',
    dimension: 'Pithoi d’environ 1,0–1,1 m (110–200 L) · ¹⁴C 2863 ± 16 BP (1050–1000 av. è.c., calibré)',
    summary:
      'Israel Finkelstein, Shlomo Bunimovitz et Zvi Lederman (1981–1984 ; Shiloh, 1993) ont fouillé dans la zone C des salles de stockage à piliers (bâtiments 335 et 312) qui abritaient sept grands pithoi à col épaissi du Fer I (~1,0–1,1 m de haut, 110–200 L chacun). Le silo 1462 a livré environ 74 L de grain carbonisé (du blé mêlé d’environ 28 % d’orge, presque sans dégâts d’insectes, ce qui suggère un stockage hermétique de courte durée interrompu par le feu), ainsi que des raisins secs carbonisés qui rappellent les vignes de Chilo (Choftim 21:20–21). La datation au radiocarbone de haute précision de Finkelstein et Piasetzky (2006/2009) situe le violent incendie de la strate V à 2863 ± 16 BP (1050–1000 av. è.c., dates calibrées), ce qui concorde dans les grandes lignes avec la destruction de Chilo dans Chémouel I 4, Yirmiyahou 7:12 et Téhilim 78:60.',
    reconciliation:
      'La datation au radiocarbone établit une grande destruction par le feu vers 1050–1000 av. è.c., conforme au cadre général du Tanakh, mais l’archéologie seule ne peut pas nommer l’armée qui attaqua.',
  },
  shiloh_altar_horns_context: {
    title: 'Tel Chilo · cornes d’autel en calcaire (trouvailles préliminaires de 2019) · Contexte archéologique',
    dimension: 'Trois cornes détachées : 38 × 23,5 cm · 18 × 12,5 cm · 38 × 20 cm',
    summary:
      'En 2019, l’expédition de l’ABR dirigée par Scott Stripling a signalé, à titre préliminaire, trois cornes sculptées en calcaire provenant de contextes secondaires de la zone H1 à Tel Chilo. Elles mesurent environ 38 × 23,5 cm, 18 × 12,5 cm et 38 × 20 cm. Ces découvertes restent préliminaires et attendent une publication complète évaluée par des pairs. Du point de vue halakhique, il faut distinguer nettement des cornes de pierre détachées du Mizbéa’h HaNé’hochet d’origine de Moché, qui était en bois d’acacia plaqué de cuivre (Chémoth 27:1–2), et de la loi de l’autel en pierres non taillées (Chémoth 20:22 ; Zéva’him 61b, 14:6).',
    reconciliation:
      'Strictement préliminaire : des cornes en calcaire issues de contextes secondaires ne peuvent pas être assimilées directement à l’autel d’origine du Michkan, plaqué de cuivre.',
  },
  shiloh_sacrificial_bones_favissa: {
    title: 'Tel Chilo · dépôts d’ossements sacrificiels et favissa (études revues par les pairs et rapports préliminaires) · Contexte archéologique',
    dimension: 'Zone D, L407 (évalué par des pairs) : ~150 m² × 1,5 m (~3 000 NISP du Bronze récent) · Prélim. : >100 000 fragments',
    summary:
      'Deux ensembles de données doivent rester clairement séparés. (1) Évalué par des pairs : Hellwing, Sadeh et Kishon (dans Finkelstein et al., Shiloh 1993) ont documenté le locus 407 de la zone D (favissa d’environ 150 m² × 1,5 m, ~3 000 spécimens identifiables du Bronze récent) et des dépôts du Fer I composés à 70–80 % ou plus de moutons et de chèvres et à 15–23 % de bovins, presque sans porc, avec 30–38 % d’animaux abattus jeunes, ce qui s’accorde avec des repas cultuels. (2) Préliminaire : l’ABR et Haskel Greenfield (rapports de terrain 2017–2025, en attente d’une évaluation complète par des pairs) signalent >100 000 os sur le versant nord, ~99 % d’espèces domestiques cachères et une prédominance apparente d’environ 60 % de membres du côté droit, qui rappelle le Chok HaYamin remis au Kohen (Vayikra 7:32).',
    reconciliation:
      'La notice distingue fermement le corpus faunique de 1993, évalué par des pairs, et les chiffres statistiques bien plus élevés de l’ABR, qui restent préliminaires jusqu’à leur publication complète évaluée par des pairs.',
  },
  shiloh_northern_plateau_area_h1: {
    title: 'Tel Chilo · plateau nord, édifice de la zone H1 et rapport de porte de 2025 · Contexte archéologique',
    dimension: 'Terrasse de Wilson : ~122–125 × 23,5 m · zone H1, murs 10, 27, 47, 49, 68, 97',
    summary:
      'Charles Wilson (1873) a relevé, sur la crête nord de Tel Chilo, une terrasse taillée dans le roc d’environ 122–125 × 23,5 m, étudiée plus tard par Ze’ev Yeivin, Hananya Hizmi et Ayala Livyatan Ben-Arie. Les affirmations populaires sur des « trous de poteaux du Michkan » restent toutefois non prouvées dans les publications évaluées par des pairs, en raison de la forte érosion de la roche. Depuis 2017, les rapports préliminaires de l’ABR (en attente d’une évaluation finale par des pairs) décrivent un ensemble de murs monumentaux orientés est–ouest dans la zone H1 (murs 10, 27, 47, 49, 68 et 97, ainsi qu’un tracé de mur sud signalé en 2026 et étudié selon une hypothèse de proportions 2:1). Un rapport préliminaire de 2025 signale aussi une porte nord à plusieurs chambres, qui rappelle le siège d’Éli près de la porte (Chémouel I 4:13, 18).',
    reconciliation:
      'Dans l’attente d’une évaluation par des pairs, ni l’hypothèse d’un édifice de proportions 2:1 dans la zone H1 ni l’identification de la porte nord en 2025 n’établissent l’emprise exacte du Beith Avanim. C’est Zéva’him 118a–b qui régit le modèle.',
  },
  shiloh_continuity_siloun_mikvaot: {
    title: 'Tel Chilo · mikvaoth du Second Temple, récipients en craie et géographie régionale · contexte textuel uniquement',
    dimension: 'Ein Seilun ~1 km au NE · Levona ~4 km au NO · Beith El ~14–16 km au S',
    summary:
      'Autour de Khirbet Seilun, les niveaux d’habitat plus tardifs confirment la continuité durable du nom du site et de l’observance juive de la pureté : mikvaoth à degrés de l’époque du Second Temple, récipients en craie (Kélim 10:1), pressoirs à vin taillés dans le roc et pressoirs à olives. Les repères régionaux correspondent directement à Choftim 21:19 : la source d’Ein Seilun (~1 km au nord-est), la route de crête Dérekh HaAvoth (~2–3 km à l’ouest), Levona (~4 km au nord-ouest) et Beith El (~14–16 km au sud). Une mosaïque grecque plus tardive conserve le toponyme Siloun ; elle est citée strictement comme témoin géographique textuel, et aucune église byzantine ni aucune croix n’est représentée en 3D.',
    reconciliation:
      'Témoignages de continuité sous forme de texte seul, qui confirment le toponyme de Tel Chilo et la vie juive à l’époque du Second Temple. Toutes les églises, mosaïques et croix byzantines sont exclues des visuels 3D en vertu de l’Article II.',
  },
};

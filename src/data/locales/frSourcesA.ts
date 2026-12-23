/**
 * Traductions françaises (`fr`) de `SOURCE_ENTRIES` partie A (101 entrées).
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
      'Située à environ 82 m au nord de l’angle sud-ouest de l’esplanade hérodienne, la porte de Barclay subsiste sous la forme d’une monumentale entrée occidentale murée (ouverture de 5,06 × 8,80 m) surmontée d’un linteau monolithe à feuillure de 7,2 × 2,1 m. Des chercheurs ont prudemment proposé de l’identifier à la porte de Kiponos mentionnée dans Michna Midoth 1:3 ; cela demeure une hypothèse académique plutôt qu’un fait halakhique établi.',
  },
  warrens_gate: {
    title: 'Porte de Warren · Contexte archéologique',
    dimension: '46 m au nord de l’arche de Wilson · Tunnels du Kotel',
    summary:
      'Située dans les tunnels du Kotel à environ 46 m au nord de l’arche de Wilson, la porte de Warren est un portail occidental hérodien muré se trouvant presque dans l’axe du Kodesh HaKodachim.',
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
    title: 'Dallages polychromes en opus sectile du Portique royal · Contexte archéologique',
    summary:
      'Le Projet de tamisage du Mont du Temple a reconstitué des motifs de dallage géométriques à partir de fragments de pierre colorée fondés sur un module carré de 29,6 cm. Leur agencement dans le Portique royal demeure conjectural.',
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
    dimension: '~32 m au nord de l’angle sud-est · joint vertical et inflexion',
    summary:
      'À environ 32 m au nord de l’angle sud-est le long du mur oriental, un joint vertical net (« le joint droit ») et une légère inflexion d’alignement marquent l’endroit où l’extension méridionale hérodienne à feuillure plate jouxte des assises à bossage antérieures à Hérode (hasmonéennes ou plus anciennes). Présenté strictement comme contexte archéologique aux côtés du Har HaBayith de 500 × 500 coudées de Michna Midoth 2:1 ; il ne prévaut pas sur les sources primaires de la Torah ni de ‘Hazal.',
  },
  se_herodian_vaults_stables: {
    title: 'Voûtes souterraines hérodiennes sud-est (« Écuries de Salomon ») · Contexte archéologique',
    dimension: '~5 000 m² · 12 nefs voûtées · ~88 piliers · ~9 m de hauteur de voûte',
    summary:
      'Sous-structure souterraine monumentale d’environ 5 000 m² à piliers et voûtes (12 nefs voûtées, ~88 piliers en pierre de taille à feuillure, sol à ~12,5 m sous l’esplanade, hauteur de voûte de ~9 m) soutenant l’angle sud-est de l’esplanade hérodienne au-dessus de la pente escarpée du Cédron. Elle complète le principe halakhique de kipin al gabei kipin, double sous-sol voûté (Rambam, Hilkhoth Beith HaBé’hira 5:1 ; Michna Para 3:3). Notez que la Porte simple extérieure murée (~32 m à l’ouest de l’angle sud-est) est post-hérodienne/médiévale et non hérodienne. Présenté strictement comme contexte archéologique sans prévaloir sur les sources primaires de la Torah ni de ‘Hazal.',
  },
  cistern_8_great_sea: {
    title: 'Citerne souterraine n° 8 (« La Grande Mer ») · Contexte archéologique',
    dimension: 'Caverne taillée dans le roc de ~10 000–12 000 m³ · piliers en roche mère',
    summary:
      'Plus vaste citerne taillée dans la roche mère relevée sous la partie sud du Mont du Temple par Charles Wilson et Charles Warren (Fonds d’exploration de la Palestine, XIXe siècle) : d’une capacité d’environ 10 000 à 12 000 m³, creusée directement dans le socle rocheux avec de massifs piliers naturels soutenant la voûte, elle était historiquement alimentée par l’aqueduc inférieur depuis Ein Éitam aux côtés des citernes du Temple (Bor HaGola et Bor HaGadol ; Michna Érouvin 10:14 ; Bavli Yoma 31a). Présenté strictement comme contexte archéologique sans prévaloir sur les sources primaires de la Torah ni de ‘Hazal.',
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
      'Les assises de soutènement sous le dallage, les contreforts, les tours d’angle, les dalles de couronnement et les créneaux complètent la silhouette rendue.',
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
      'La scène adopte le carré prophétique. L’autel centré, l’enceinte à arcades, les panneaux de palmiers, les créneaux et les bandes incrustées dans le dallage complètent ce plan.',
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
    summary:
      'Une bande continue de fer forgé, haute d’une coudée et tranchante comme une épée, court au sommet du parapet sur les quatre côtés. Le parapet lui-même s’élève de trois coudées.',
    reconciliation:
      'Le modèle suit le premier avis rapporté dans Midoth, comptant trois coudées pour le parapet et une coudée pour le Kolé Orev.',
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
      'Des panneaux drapés sur les deux faces de la cloison encadrent une vue centrale vers le Dvir.',
    reconciliation:
      'L’ouverture centrale de quatre coudées, les embrasses, l’espacement des anneaux et les montants en cèdre facilitent le regard de la caméra. Historiquement, les passages (peroutsa) se trouvaient aux extrémités opposées. Chémoth 26:32 prescrit des colonnes en bois de chittim (acacia).',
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
    reconciliation:
      '‘Hazal exposent le principe d’ingénierie d’arches superposées en quinconce sans fournir la largeur des travées ni la hauteur des voûtes. L’espacement des travées en coupe et la profondeur sous le sol de l’Azara sont des reconstitutions maintenues strictement sous la dalle de pavage.',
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
    summary:
      'Des assises alternées accrochent la lumière telles des vagues. La palette associe le Chich gris-vert, le Ka’hal gris-bleu et le Marmora pâle.',
    reconciliation:
      'La façade accuse un retrait de 0,16 coudée entre assises alternées. La lecture des trois pierres inspire les teintes #A9BFB6, #587D98 et #FAF5E9. Les identifications minéralogiques et les valeurs chromatiques demeurent incertaines.',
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
    summary:
      'Au nord de l’autel, 24 anneaux au sol (Tabaoth), un par garde sacerdotale, côtoient huit poteaux bas coiffés de cèdre et huit tables de marbre disposées entre les poteaux (Midoth 3:5). Dans les modèles du Second Temple à l’époque d’Ezra et du Troisième Temple, les 24 anneaux forment des arcs de cercle verticaux. Chaque demi-anneau pivote à une extrémité et s’ouvre à l’autre pour laisser passer le cou de l’animal avant la che’hita (Rachi sur Soucca 56a, Bartenoura sur Soucca 5:8 et Tiféreth Israël sur Tamid 4:1).',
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
};
